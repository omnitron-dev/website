---
sidebar_position: 2
id: "ko/titan/testing/di-overrides"
slug: "/ko/docs/titan/testing/di-overrides"
title: "DI 오버라이드"
description: "테스트를 위한 프로바이더 교체 — 페이크(fake), 스텁(stub), 인메모리 구현."
locale: "ko"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "5f35420691cd7f9b"
---

# DI 오버라이드 {#di-overrides}

컨테이너가 중심 역할을 담당하므로 테스트 작성이 수월합니다. 어떤 프로바이더든 테스트 더블(test double)로 교체하면, 모든 컨슈머는 코드를 변경하지 않고도 교체된 더블을 주입받습니다. 이 문서는 Titan 테스트에서 컨테이너 수준, `Application.create` 수준, 그리고 `@omnitron-dev/testing/titan` 헬퍼를 사용해 프로바이더를 교체하는 *방법*을 다루는 레퍼런스입니다.

## 오버라이드 동작 방식 {#how-overriding-works}

Nexus 컨테이너는 토큰을 키로 사용하여 등록을 관리하며, `{ override: true }`를 전달하지 않는 한 **기본적으로 중복 등록을 거부합니다**(`DuplicateRegistrationError`). 따라서 오버라이드를 수행하려면 의존하는 싱글톤이 해결(resolve)되기 전에 `{ override: true }`와 함께 등록하거나, 해당 토큰을 등록하는 모듈 자체를 교체해야 합니다.

프로바이더 정의는 표준 Nexus 형식(`useClass`, `useValue`, `useFactory`, `useToken` 중 하나 또는 생성자 자체 — `packages/titan/src/nexus/types.ts`의 `Provider` 참고)을 따릅니다.

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

컨테이너 또는 `Application`에 이미 등록된 항목을 교체하려면 `{ override: true }`를 전달합니다.

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` 역시 `app.register(token, provider, { override: true })` 형태로 동일한 인터페이스를 제공합니다.

## `Application`에서의 오버라이드 vs `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })`는 프로바이더를 추가할 뿐 모듈 토큰을 오버라이드하지 않습니다"}
`Application.create({ modules: [AppModule], providers: [...] })`는 각 `[token, providerDefinition]` 튜플을 **`{ override: true }` 없이** 등록합니다(`packages/titan/src/application/application.ts`). `AppModule`(또는 임포트된 다른 모듈)이 이미 `Database`를 등록한 경우, `providers: [[Database, { useClass: FakeDatabase }]]`를 전달하면 `DuplicateRegistrationError`가 발생합니다.
:::

통합 테스트에서 모듈이 이미 등록한 프로바이더를 오버라이드하려면 다음 세 가지 패턴 중 하나를 사용합니다.

1. **`new Application(...)`에서 시작 전 `app.container.register(..., { override: true })` 호출** (`Application.register` / `Application.resolve`는 `Token<T>`를 요구하므로 클래스 토큰을 직접 등록할 때는 `app.container`를 사용합니다):

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **모듈 단위 테스트 교체** (`DatabaseModule` 대신 `FakeDatabaseModule`을 임포트하는 `TestAppModule`을 구성해 `Application.create(TestAppModule, ...)`에 전달 — 아래 [모듈 단위 오버라이드](#module-level-overrides) 참고).
3. **`@omnitron-dev/testing/titan`의 `createTestModule(...)`** (`.override(token).useClass(...)` / `.mock(...)`를 사용하는 컨테이너 수준 테스트용 — 아래 내용 참고).

`Application.create({ modules: [UsersModule], providers: [[token, def]] })`는 `UsersModule`이 필요로 하지만 직접 등록하지는 않는 **미등록** 루트 수준 의존성을 공급할 때 사용합니다.

```typescript
// CreateOptions.providers shape:
// providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
const app = await Application.create({
  modules: [UsersModule], // expects Database, Clock, Cache — does not register them
  providers: [
    [Database, { useClass: FakeDatabase }],          // construct a fake
    [Clock,    { useValue: { now: () => 0 } }],       // pin a value
    [Cache,    { useFactory: () => new MapCache() }], // build per resolution
  ],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

모든 모듈과 프로바이더가 등록된 후 `Application.create()`는 `container.eagerlyInitialize()`를 호출하므로, 페이크(fake)를 포함한 모든 싱글톤 프로바이더는 `create()`가 완료되기 전에 생성됩니다.

## Fake vs Mock vs Stub {#fake-vs-mock-vs-stub}

세 가지 방식 모두 유효하게 사용할 수 있습니다.

- **Fake** — 더 단순한 저장소(인메모리 데이터베이스, 인메모리 캐시 등)를 기반으로 실제로 동작하는 구현체입니다. 의존성 연결(wiring)을 검증하는 통합 테스트에 가장 적합합니다.
- **Mock** — 호출 내역을 기록하고 설정된 응답을 반환하는 프로그래밍 가능한 테스트 더블입니다(`vi.fn()`). 비즈니스 로직의 단위 테스트에 가장 적합합니다.
- **Stub** — 별도의 동작 설정 없이 하드코딩된 응답만 반환합니다.

## 표준 Fake 구현 예제 {#a-canonical-fake}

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

`start()` 전에 `{ override: true }`로 연결하고, `beforeEach`에서 상태를 초기화합니다.

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.container.resolve(Database) as FakeDatabase).reset();
});
```

동일한 fake 구현체는 단위 테스트, 통합 테스트, E2E 테스트 등 모든 테스트 계층에서 활용할 수 있습니다.

## `@omnitron-dev/testing/titan` 헬퍼 {#the-omnitron-devtestingtitan-helpers}

테스트 패키지는 **`@omnitron-dev/testing/titan`** 서브패스(패키지 `exports` 맵의 `"./titan"` 엔트리) 아래에 컨테이너 수준의 테스트 헬퍼를 제공합니다. 이 헬퍼들은 패키지 루트에서는 내보내지 **않으므로** 항상 서브패스에서 임포트해야 합니다.

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

이 헬퍼들은 부팅된 `Application`이 아니라 `TestContainer`(`Container`의 서브클래스)를 래핑합니다. 전체 애플리케이션 생명주기를 띄우지 않고도 세밀한 모킹, 스파이 설정, 상호작용 기록이 필요할 때 사용합니다.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)`는 `TestModule`을 반환합니다(`packages/testing/src/titan/test-module.ts`의 `createTestModule`). 옵션 구조는 다음과 같습니다(`TestModuleOptions`, 같은 파일 11–21행):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

내부적으로 `{ override: true }`를 전달하는 것은 `.override(token).useValue/useClass/useFactory`뿐입니다. `options.mocks`, `.mock()`, `.stub()`은 `{ override: true }` **없이** 등록하므로 아직 등록되지 않은 토큰에 사용해야 합니다(이미 등록된 토큰을 전달하면 `DuplicateRegistrationError`가 발생하므로, 기존 등록을 교체하려면 `.override()`를 사용하세요). 또한 `.stub()`은 함수가 아닌 속성을 `vi.fn(() => value)`로 래핑한다는 점에 유의하세요.

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides & mocks (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: () => true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

메서드 레퍼런스 (`TestModule`):

| 메서드 | 동작 |
| ------ | ------ |
| `mock(token, mock, spy?)` | 등록되지 않은 토큰의 값으로 `mock`을 등록합니다(`{ override: true }` 없음). 선택적으로 메서드를 스파이로 래핑할 수 있습니다. |
| `stub(token, partial)` | 등록되지 않은 토큰에 부분 구현을 등록합니다(함수가 아닌 속성은 `vi.fn(() => value)`로 래핑됩니다). |
| `override(token)` | `{ override: true }`가 적용된 `{ useValue, useClass, useFactory }`를 반환하여 기존 등록을 교체합니다. |
| `spy(token, method)` | 이미 등록된 인스턴스의 메서드에 스파이를 설정합니다. |
| `get(token)` | 테스트 컨테이너에서 의존성을 해결(resolve)합니다. |
| `resetMocks()` / `clearMocks()` / `restore()` | 목(mock) 생명주기를 제어합니다. |
| `cleanup()` | 테스트 컨테이너를 정리하고 복원합니다. |

> **경고 (`v0.4.51`):** `TestModule.createApplication()`은 getter 전용인 `Application.container` 속성에 값을 할당하려 하기 때문에 `TypeError`를 발생시킵니다. 컨테이너 수준 테스트에는 `harness.get(token)`을 사용하고, 전체 생명주기 테스트에는 `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.container.register(..., { override: true })` + `await app.start()` 조합(또는 `Application.create`에 테스트 모듈 전달)을 사용하세요([통합 테스트](./integration.md) 참고).

### `MockProvider`와 `createMockProvider` {#mockprovider-and-createmockprovider}

서로 다른 두 가지 헬퍼가 제공됩니다(`packages/testing/src/titan/nexus/mock-provider.ts`).

**`MockProvider`**(112–126행) — 일반 객체를 래핑하여 모든 함수를 `vi.fn()`으로 변환합니다. 생성된 인스턴스를 `useValue` 프로바이더에 바로 전달할 수 있습니다.

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(MAILER, { useValue: mailer }, { override: true });
await app.start();

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`**(95–97행) — 설정 객체(`MockProviderConfig`, 9–15행: `{ token, value?, factory?, spy?, autoMock? }`)로부터 `MockProviderDI`를 생성합니다. `.getProvider()`를 호출하면 Nexus 프로바이더 정의를 얻을 수 있습니다.

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE, dbMock.getProvider(), { override: true }); // → { useValue: ... }
await app.start();
```

(`value`/`factory` 없이) `autoMock: true`를 지정하면 접근하는 모든 속성에 대해 지연 방식으로 `vi.fn()`을 반환하는 프록시가 생성됩니다. 의존성 충족을 위해 주입은 해야 하지만 실제로 호출할 일은 없는 객체에 유용합니다.

## 모듈 단위 오버라이드 {#module-level-overrides}

단일 프로바이더가 아니라 *모듈* 전체를 오버라이드하고 싶을 때도 있습니다. 이 경우 테스트용 변형 모듈을 정의해 실제 모듈 대신 임포트합니다.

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
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

데이터베이스, Redis, 파일 스토리지 같은 인프라 계층을 여러 테스트 전반에서 테스트 친화적인 구현으로 교체할 때 유용합니다. 이때는 `create({ providers: [[token, def]] })`의 튜플 형식이 아니라 모듈 데코레이터의 `{ provide, useClass }` 형식을 사용한다는 점에 유의하세요.

## 교체 없이 스파이(Spy) 적용하기 {#spying-without-replacing}

동작을 변경하지 않고 호출 여부만 관찰하고 싶을 때가 있습니다.

```typescript
import { vi } from 'vitest';
import { LOGGER_TOKEN } from '@omnitron-dev/titan/module/logger';

// Resolve LOGGER_TOKEN (`ILogger`) — LoggerModule does not register the
// LoggerService class token, and LoggerService itself has no `.info()` method.
const real = app.resolve(LOGGER_TOKEN);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith(expect.objectContaining({ port: 3000 }), 'ready');
```

스파이는 구현체를 교체하지 않고 기존 구현을 감싸서 동작합니다. `TestModule.spy(token, method)` 헬퍼 역시 테스트 컨테이너를 대상으로 동일하게 동작합니다.

## "실제 두 개, 가짜 하나(Two real, one fake)" 패턴 {#the-two-real-one-fake-pattern}

실제 로거, 실제 설정, 가짜 데이터베이스, 실제 서비스를 조합하는 흔한 통합 테스트 구성입니다(`UsersModule`이 `Database`를 직접 등록하지 않는 경우 `providers`로 직접 공급합니다).

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

실제 데이터베이스를 띄우는 비용을 들이지 않고도 의존성 연결 버그를 잡아낼 수 있습니다.

## 안티패턴 {#anti-patterns}

- **과도한 오버라이드.** 모든 프로바이더를 모킹한 테스트는 실제 코드가 아니라 테스트 자체를 테스트하는 셈이 됩니다. 제어가 필요한 대상만 오버라이드하세요.
- **테스트 간 가변(mutable) fake 인스턴스 공유.** 두 테스트가 하나의 `FakeDatabase` 인스턴스를 공유하면 서로의 데이터가 보이게 됩니다. 테스트마다 새 fake 인스턴스를 사용하거나 `beforeEach`에서 `reset()`을 호출하세요.
- **프레임워크 자체를 테스트하는 행위.** "컨테이너가 프로바이더를 제대로 해결하는가?"는 프레임워크의 책임입니다. 프레임워크를 신뢰하고 여러분의 코드를 테스트하세요.
