---
sidebar_position: 3
id: "ko/titan/testing/integration"
slug: "/ko/docs/titan/testing/integration"
title: "통합 테스트"
description: "가짜 인프라와 함께 실제 Application을 부팅합니다."
locale: "ko"
canonicalId: "titan/testing/integration"
canonicalSha256: "564355d2937bd5e6"
---

# 통합 테스트 {#integration-tests}

통합 테스트는 선택적으로 가짜(fake) 인프라를 사용하여 실제 Titan `Application`을 부팅합니다. 이를 통해 순수 단위 테스트만으로는 잡아낼 수 없는 와이어링(wiring), 생명주기(lifecycle), 모듈 구성 버그를 포착합니다.

`app.start()` 전에 `new Application(...)` + `app.registerModule(AppModule)` + `app.register(token, def, { override: true })`를 사용하여 인프라 프로바이더를 교체합니다(또는 `TestAppModule`에서 인프라 모듈을 교체할 수 있습니다). 참고로 `Application.create({ providers })`는 `{ override: true }` **없이** 추가 루트 프로바이더를 등록하므로, 모듈이 이미 해당 토큰을 등록한 경우 `DuplicateRegistrationError`를 발생시킵니다. 전체 메커니즘은 [DI 오버라이드](./di-overrides.md)를 참조하세요.

## 기본 패턴 {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = new Application({
      processHandlers:         false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(Database, { useClass: FakeDatabase }, { override: true });
    app.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## 실제 Application으로 얻는 이점 {#what-you-get-from-a-real-application}

- **생명주기(Lifecycle)**가 실행됩니다: 프로바이더의 `onInit` / `onDestroy`와 `@Module`의 `onStart` / `onStop`이 동작합니다. "`connect()`를 `await`하는 것을 잊었다"와 같은 버그를 잡아냅니다.
- **와이어링(Wiring)**이 실제와 동일하게 동작합니다. 테스트 셋업이 아닌 모듈에서 컨테이너가 프로바이더를 해석(resolve)합니다. 누락되거나 잘못 지정된 export를 포착합니다.
- **데코레이터(Decorators)**가 적용됩니다: 래핑 인터셉터(`@Retry`, `@Timeout`, `@Memoize`)와 DI 메타데이터가 활성화됩니다(단, RPC 계층의 `@Auth` 및 `@Contract` 검사는 Netron 와이어 호출에서 실행되며, `@omnitron-dev/titan/decorators`의 `@RateLimit`/`@Cache`는 메타데이터 전용입니다).
- **이벤트(Events)**가 발생합니다. 구독자(subscriber)는 `module:registered`, `module:started`, `module:stopped` 및 생명주기 이벤트를 수신합니다. 구독 시점에 충돌하는 핸들러를 잡아냅니다.

건너뛰는 항목:

- 전송(transport) 계층. 호출은 네트워크(wire)를 거치지 않고 컨테이너를 통해 직접 전달됩니다.
- 실제 백엔드(데이터베이스, Redis, 서드파티 API). 이들은 `app.register(..., { override: true })` 또는 테스트 모듈을 통해 가짜 구현(fake)으로 교체합니다.

## 픽스처 수명 {#fixture-lifetime}

세 가지 패턴이 있습니다:

### 스위트별(Per-suite) — 가장 빠름 {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

대부분의 테스트가 동일한 설정을 공유할 때 적합합니다. 단, `beforeEach` 초기화를 잊으면 테스트 간에 상태가 누수될 위험이 있습니다.

### 테스트별(Per-test) — 가장 안전함 {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

속도는 느리지만(테스트마다 부팅) 상태 누수가 전혀 없습니다. 테스트마다 서로 다른 구성이 필요할 때 사용합니다.

### 하이브리드 {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

대부분의 테스트 스위트에서 가장 적절한 균형을 제공합니다.

## 헬퍼 {#helpers}

공통 테스트 설정은 `start()` 전에 `AppModule`을 등록하고 `{ override: true }`로 오버라이드를 적용하는 헬퍼로 분리하는 것이 좋습니다:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  overrides: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = new Application({
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

테스트 파일별 보일러플레이트를 줄일 수 있습니다:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

전체 생명주기를 부팅하지 않고 컨테이너 수준의 모킹(mocking), 스파잉(spying), 상호작용 기록이 필요한 경우 [DI 오버라이드](./di-overrides.md)에 문서화된 `@omnitron-dev/testing/titan` 헬퍼(`createTestModule`, `MockProvider`, `createMockProvider`)를 사용하세요.

## 생명주기 훅 테스트 {#testing-lifecycle-hooks}

```typescript
it('calls onInit in dependency order', async () => {
  const order: string[] = [];

  @Injectable()
  class A implements OnInit {
    async onInit() { order.push('A'); }
  }
  @Injectable()
  class B implements OnInit {
    constructor(private a: A) {}
    async onInit() { order.push('B'); }
  }

  @Module({ providers: [A, B] })
  class TestModule {}

  const app = await Application.create(TestModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## 비동기 시작 실패 테스트 {#testing-async-startup-failures}

`Application.create()`는 `container.eagerlyInitialize()`를 실행하므로, 즉시 초기화(eager) 프로바이더의 `onInit()`에서 예외가 발생하면 `Application.create()` 자체가 거부(reject)됩니다. `@Module`의 `onStart()`에서 예외가 발생하면 `app.start()`가 거부되며 `app.state === 'failed'` 상태가 됩니다:

```typescript
it('rejects Application.create when eager onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  await expect(
    Application.create(TestModule, {
      processHandlers:         false,
      disableGracefulShutdown: true,
    }),
  ).rejects.toThrow('boom');
});

it('aborts start and sets failed state when module onStart throws', async () => {
  @Module({})
  class BrokenStartModule {
    async onStart() { throw new Error('start boom'); }
  }

  const app = await Application.create(BrokenStartModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await expect(app.start()).rejects.toThrow('start boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## 안티패턴 {#anti-patterns}

- **모든 스위트에서 하나의 앱을 공유하는 것.** 테스트 격리가 깨집니다. 각 스위트마다 별도의 앱을 사용하거나, 하나만 사용한다면 매번 철저하게 초기화해야 합니다.
- **`processHandlers: false`를 누락하는 것.** `processHandlers: false`가 없으면 모든 테스트 앱이 `process`에 `SIGTERM`/`SIGINT`/`SIGHUP` 및 치명적 오류 핸들러를 바인딩하므로 여러 테스트 앱이 서로 충돌하게 됩니다. (기본 종료 작업까지 건너뛰고 싶다면 `disableGracefulShutdown: true`와 함께 사용하세요.)
- **실제 백엔드를 사용하는 것.** 테스트가 느리고 불안정해집니다. 가짜 구현을 사용하고, 실제 백엔드 테스트는 실행 빈도가 낮은 별도의 스위트로 분리하세요.
- **메서드 하나의 와이어링만 테스트하는 것.** 이는 단위 테스트의 역할입니다. 통합 테스트는 모듈 수준(module-level)의 상호작용을 다루어야 합니다.

→ [테스트 개요](./overview.md)로 돌아가기.
