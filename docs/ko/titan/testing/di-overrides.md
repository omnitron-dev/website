---
sidebar_position: 2
id: "ko/titan/testing/di-overrides"
slug: "/ko/docs/titan/testing/di-overrides"
title: "DI 오버라이드"
description: "테스트를 위한 프로바이더 교체 — 페이크, 스텁, 인메모리 구현체."
locale: "ko"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# DI 오버라이드 {#di-overrides}

컨테이너의 중심적인 역할 덕분에 테스트가 매우 쉬워집니다. 어떤 프로바이더든 테스트 더블(test double)로 교체하면, 코드를 변경하지 않고도 모든 컨슈머가 해당 더블을 주입받게 됩니다. 이 문서는 Titan 테스트에서 컨테이너 수준, `Application.create` 수준, 그리고 `@omnitron-dev/testing/titan` 헬퍼를 사용하여 프로바이더를 교체하는 *방법*에 대한 레퍼런스입니다.

## 오버라이드 동작 방식 {#how-overriding-works}

Nexus 컨테이너는 토큰을 키로 사용하여 등록을 관리하며, **동일한 토큰에 대해 마지막으로 등록된 항목이 우선 적용됩니다**. 따라서 오버라이드란 기존 등록이 이루어진 뒤 동일한 토큰에 다른 프로바이더 정의를 다시 등록하는 것에 불과합니다.

프로바이더 정의는 표준 Nexus 형태(`useClass`, `useValue`, `useFactory`, `useToken`, 또는 일반 생성자 중 하나 — `packages/titan/src/nexus/types.ts`의 `Provider` 참고)를 따릅니다.

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

기존 등록 위에 강제로 재등록하려면 `{ override: true }`를 전달합니다.

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` 역시 `app.register(token, provider, { override: true })` 형태로 동일한 인터페이스를 제공합니다.

## `Application.create`를 통한 오버라이드 {#overriding-through-applicationcreate}

통합 테스트를 위해 전체 애플리케이션을 부팅할 때는 `providers` 옵션에 `[token, providerDefinition]` **튜플** 배열을 전달합니다.

```typescript
import { Application } from '@omnitron-dev/titan';

const app = await Application.create({
  modules:   [AppModule],
  providers: [
    [Database, { useClass: FakeDatabase }],
    [REDIS,    { useValue: fakeRedis     }],
  ],
  disableGracefulShutdown: true,
});
```

`providers`의 형태는 `packages/titan/src/application/application.ts`의 `IModuleOptions.imports`에 있는 `CreateOptions`로 정의되어 있습니다.

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()`는 모듈이 연결된 **이후**에 이 항목들을 컨테이너에 등록하므로(`Application.create`–288 — 269–274행에 모듈 등록, 바로 뒤에 `providers` 등록), 각 튜플의 정의가 동일한 토큰에 대해 모듈이 선언한 정의보다 우선합니다. 별도의 `overrides` 옵션은 없으며, `providers`가 바로 오버라이드 메커니즘입니다.

각 튜플의 프로바이더 정의는 표준 Nexus 형태를 사용합니다.

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

모든 모듈과 프로바이더가 등록된 후 `create()`는 `container.eagerlyInitialize()`(`Application.create`)를 호출하므로, 페이크를 포함한 싱글톤 프로바이더들은 `create()`가 완료(resolve)되기 전에 생성됩니다.

## 페이크(Fake) vs 목(Mock) vs 스텁(Stub) {#fake-vs-mock-vs-stub}

세 가지 방식 모두 유효합니다.

- **페이크(Fake)** — 더 단순한 저장소(인메모리 데이터베이스, 인메모리 캐시 등)를 기반으로 동작하는 실제 구현체입니다. 컴포넌트 간 연결을 검증하는 통합 테스트에 가장 적합합니다.
- **목(Mock)** — 호출 내역을 기록하고 설정된 응답을 반환하는 프로그래밍 가능한 더블(`vi.fn()`)입니다. 비즈니스 로직의 단위 테스트에 가장 적합합니다.
- **스텁(Stub)** — 별도의 프로그래밍 없이 고정된(하드코딩된) 응답을 반환합니다.

## 대표적인 페이크 구현 예시 {#a-canonical-fake}

```typescript
import type { Database, User, NewUser } from './types.js';

export class FakeDatabase implements Database {
  private readonly users = new Map<string, User>();

  async findUser(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: NewUser): Promise<User> {
    const user = { id: crypto.randomUUID(), ...input };
    this.users.set(user.id, user);
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    this.users.delete(id);
  }

  /** Test affordance: wipe between tests. */
  reset(): void {
    this.users.clear();
  }
}
```

`providers`를 통해 연결한 뒤 `beforeEach`에서 상태를 초기화합니다.

```typescript
const app = await Application.create({
  modules:   [AppModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

동일한 페이크를 단위, 통합, E2E 등 모든 테스트 수준에서 활용할 수 있습니다.

## `@omnitron-dev/testing/titan` 헬퍼 {#the-omnitron-devtestingtitan-helpers}

테스팅 패키지는 **`@omnitron-dev/testing/titan`** 서브패스(패키지 `exports` 맵의 `"./titan"` 엔트리) 아래에 컨테이너 수준의 테스트 헬퍼를 제공합니다. 이 헬퍼들은 패키지 루트에서는 내보내지 **않으므로**, 항상 서브패스에서 임포트해야 합니다.

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

이 헬퍼들은 부팅된 `Application`이 아니라 `TestContainer`(`Container`의 서브클래스)를 감싸고 있습니다. 전체 애플리케이션 수명 주기를 띄우지 않고도 세밀한 모킹, 스파이, 상호작용 기록이 필요할 때 사용하세요.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)`는 `TestModule`을 반환합니다(`packages/testing/src/titan/test-module.ts`의 `createTestModule`). 옵션(`TestModuleOptions`, 같은 파일 11–21행)은 다음과 같습니다.

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

여기서는 `mocks`가 오버라이드 채널 역할을 합니다. 각 항목은 해당 토큰에 대해 `{ useValue: mock }`으로 등록됩니다(선택적으로 스파이 래핑 가능). 또한 `TestModule`은 플루언트(fluent) API도 제공합니다.

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

메서드 레퍼런스(`TestModuleBuilder.mock`–159):

| 메서드 | 동작 |
| ------ | ------ |
| `mock(token, mock, spy?)` | 토큰의 값으로 `mock`을 등록합니다. 선택적으로 메서드들을 스파이로 감쌀 수 있습니다. |
| `stub(token, partial)` | 부분(partial) 구현체를 등록합니다. |
| `override(token)` | `{ useValue, useClass, useFactory }`를 반환하며, 이 중 하나를 선택해 사용합니다. |
| `spy(token, method)` | 이미 등록된 인스턴스의 메서드에 스파이를 붙입니다. |
| `get(token)` | 테스트 컨테이너에서 인스턴스를 조회(resolve)합니다. |
| `resetMocks()` / `clearMocks()` / `restore()` | 목의 수명 주기를 제어합니다. |
| `cleanup()` | 애플리케이션을 중지하고(`createApplication()`이 호출된 경우) 컨테이너를 복원합니다. |

> `TestModule.createApplication()`은 `Application`을 생성하고 테스트 컨테이너를 연결하지만, **`start()`를 호출하지는 않습니다.** 이는 수명 주기 테스트가 아니라 컨테이너 리졸브(resolution) 테스트를 위한 것입니다. 실제 수명 주기(`onStart`, 모듈 순서, 훅 등)를 테스트하려면 `Application.create({ ..., providers: [...] })`로 부팅하고 직접 `app.start()`를 호출하세요([통합 테스트](./integration.md) 문서를 참조하세요).

### `MockProvider`와 `createMockProvider` {#mockprovider-and-createmockprovider}

두 개의 서로 다른 헬퍼가 제공됩니다(`packages/testing/src/titan/nexus/mock-provider.ts`).

**`MockProvider`** (112–126행) — 일반 객체를 감싸서 모든 함수를 `vi.fn()`으로 변환합니다. 생성된 인스턴스를 `useValue` 프로바이더에 바로 전달하면 됩니다.

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[MAILER, { useValue: mailer }]],
  disableGracefulShutdown: true,
});

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (95–97행) — 설정 객체(`MockProviderConfig`, 9–15행: `{ token, value?, factory?, spy?, autoMock? }`)로부터 `MockProviderDI`를 생성합니다. `.getProvider()`를 호출하면 Nexus 프로바이더 정의를 얻을 수 있습니다.

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[DATABASE, dbMock.getProvider()]],  // → { useValue: ... }
  disableGracefulShutdown: true,
});
```

(`value`/`factory` 없이) `autoMock: true`를 설정하면, 프로바이더는 접근하는 모든 프로퍼티에 대해 지연(lazy) 방식으로 `vi.fn()`을 반환하는 프록시가 됩니다. 의존성을 충족해야 하지만 실제로 호출할 일은 없을 때 유용합니다.

## 모듈 수준 오버라이드 {#module-level-overrides}

단일 프로바이더가 아니라 *모듈* 전체를 오버라이드하고 싶을 때도 있습니다. 테스트용 변형 모듈을 정의한 뒤 실제 모듈 대신 임포트하세요.

```typescript
@Module({
  providers: [{ provide: Database, useClass: FakeDatabase }],
  exports:   [Database],
})
class FakeDatabaseModule {}

@Module({
  imports: [
    FakeDatabaseModule,   // instead of DatabaseModule
    UsersModule,
    OrdersModule,
  ],
})
class TestAppModule {}

const app = await Application.create(TestAppModule, {
  disableGracefulShutdown: true,
});
```

여러 테스트에 걸쳐 인프라(데이터베이스, Redis, 파일 스토리지 등)를 테스트 친화적인 구현체로 교체할 때 유용합니다. 이 방식은 `create({ providers: [[token, def]] })`의 튜플 형태와 달리 모듈 데코레이터의 `{ provide, useClass }` 형태를 사용한다는 점에 유의하세요.

## 교체 없이 스파이(Spy) 적용하기 {#spying-without-replacing}

동작을 변경하지 않고 호출 여부만 관찰하고 싶을 때가 있습니다.

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

스파이는 구현체를 감쌀 뿐 교체하지 않습니다. `TestModule.spy(token, method)` 헬퍼 역시 테스트 컨테이너에 대해 동일하게 동작합니다.

## "실제 둘, 페이크 하나" 패턴 {#the-two-real-one-fake-pattern}

실제 로거, 실제 설정, 페이크 데이터베이스, 실제 서비스를 조합하는 흔한 통합 테스트 구성입니다.

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

실제 데이터베이스를 띄우는 비용을 들이지 않고도 연결(wiring) 버그를 잡아낼 수 있습니다.

## 안티패턴 {#anti-patterns}

- **지나치게 많은 오버라이드.** 모든 프로바이더가 목으로 대체된 테스트는 실제 코드가 아니라 테스트 자체를 테스트하는 셈이 됩니다. 제어가 필요한 부분만 오버라이드하세요.
- **테스트 간 변경 가능한(mutable) 페이크 공유.** 두 테스트가 하나의 `FakeDatabase`를 공유하면 서로의 데이터를 보게 됩니다. 테스트마다 새 페이크를 사용하거나 `beforeEach`에서 `reset()`을 호출하세요.
- **프레임워크 자체를 테스트하기.** "컨테이너가 프로바이더를 잘 리졸브하는가?"는 프레임워크의 역할입니다. 프레임워크를 신뢰하고 여러분의 코드를 테스트하세요.
