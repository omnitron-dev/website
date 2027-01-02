---
sidebar_position: 3
id: "ko/titan/testing/integration"
slug: "/ko/docs/titan/testing/integration"
title: "통합 테스트"
description: "가짜 인프라와 함께 실제 Application을 부팅하여 테스트합니다."
locale: "ko"
canonicalId: "titan/testing/integration"
canonicalSha256: "313574dcbdff8939"
---

# 통합 테스트 {#integration-tests}

통합 테스트는 선별적으로 모조(fake) 처리한 인프라와 함께 실제 Titan `Application`을 부팅합니다. 순수 단위 테스트로는 잡아낼 수 없는 와이어링, 생명주기, 모듈 구성 버그를 발견할 수 있습니다.

`app.start()` 호출 전에 `new Application(...)` + `app.registerModule(AppModule)` + `app.container.register(token, def, { override: true })`를 사용하여 인프라 프로바이더를 교체하세요(`Application.register` / `resolve`는 `Token<T>`를 요구하므로 클래스 생성자를 전달할 때는 `app.container`를 사용하거나, `TestAppModule`에서 인프라 모듈을 교체하세요). 참고로 `Application.create({ providers })`는 `{ override: true }` **없이** 추가 루트 프로바이더를 등록하므로, 모듈이 이미 해당 토큰을 등록했다면 `DuplicateRegistrationError`가 발생합니다. 전체 메커니즘은 [DI 재정의](./di-overrides.md)를 참조하세요.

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
    app.container.register(Database, { useClass: FakeDatabase }, { override: true });
    app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.container.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.container.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## 실제 Application으로 얻을 수 있는 것 {#what-you-get-from-a-real-application}

- **생명주기**가 실행됩니다: 프로바이더의 `onInit` / `onDestroy`와 `@Module`의 `onStart` / `onStop`이 동작합니다. "`connect()`에 `await`를 빼먹은" 버그를 잡아냅니다.
- **와이어링**이 실제로 동작합니다. 컨테이너가 테스트 설정이 아닌 실제 모듈에서 프로바이더를 해석(resolve)합니다. 누락되거나 잘못된 타입의 내보내기(export)를 잡아냅니다.
- **데코레이터**가 적용됩니다: 래핑 인터셉터(`@Retry`, `@Timeout`, `@Memoize`)와 DI 메타데이터가 활성화됩니다(단, RPC 계층의 `@Auth` 및 `@Contract` 검사는 Netron 유선(wire) 호출에서 실행되며, `@omnitron-dev/titan/decorators`의 `@RateLimit`/`@Cache`는 메타데이터 전용입니다).
- **이벤트**가 발생합니다. 구독자는 `module:registered`, `module:started`, `module:stopped` 및 생명주기 이벤트를 수신합니다. 구독 시 충돌하는 핸들러를 잡아냅니다.

생략되는 항목:

- 전송 계층(transport). 호출은 네트워크 유선(wire)이 아닌 컨테이너를 통해 직접 전달됩니다.
- 실제 백엔드(데이터베이스, Redis, 서드파티 API). 이들은 `app.register(..., { override: true })` 또는 테스트 모듈을 통해 가짜(fake) 구현으로 대체하세요.

## 픽스처 수명 {#fixture-lifetime}

세 가지 패턴이 있습니다:

### 스위트별(Per-suite) — 가장 빠름 {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

대부분의 테스트가 동일한 설정을 공유할 때 적합합니다. 위험 요소: `beforeEach`에서 초기화를 잊으면 테스트 간에 상태가 누수될 수 있습니다.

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

속도는 느리지만(테스트마다 부팅) 상태 누수가 전혀 없습니다. 테스트마다 서로 다른 구성이 필요할 때 사용하세요.

### 하이브리드 {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

대부분의 테스트 스위트에서 적절한 균형을 제공합니다.

## 헬퍼 {#helpers}

공통 테스트 설정은 `start()` 전에 `AppModule`을 등록하고 `{ override: true }`로 재정의를 적용하는 헬퍼로 분리하는 것이 좋습니다:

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
  app.container.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

테스트 파일당 보일러플레이트 코드를 줄여줍니다:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

전체 생명주기를 부팅하지 않고 컨테이너 수준의 모킹, 스파이, 상호작용 기록을 사용하려면 [DI 재정의](./di-overrides.md)에 문서화된 `@omnitron-dev/testing/titan` 헬퍼(`createTestModule`, `MockProvider`, `createMockProvider`)를 활용하세요.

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

`Application.create()`는 `container.eagerlyInitialize()`를 실행하므로, 즉시 초기화(eager) 프로바이더의 `onInit()`에서 예외가 발생하면 `Application.create()` 자체가 거부(reject)됩니다. `@Module`의 `onStart()`에서 예외가 발생하면 `app.start()`가 거부되고 `app.state === 'failed'` 상태가 됩니다:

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

- **모든 스위트에서 하나의 앱 공유.** 테스트 격리가 깨집니다. 각 스위트마다 자체 앱을 생성하거나, 하나만 사용할 경우 철저하게 초기화하세요.
- **`processHandlers: false` 누락.** `processHandlers: false`를 설정하지 않으면 모든 테스트 앱이 `process`에 `SIGTERM`/`SIGINT`/`SIGHUP` 및 치명적 오류 핸들러를 바인딩하여 여러 테스트 앱이 서로 충돌하게 됩니다. (기본 종료 작업도 건너뛰려면 `disableGracefulShutdown: true`와 함께 사용하세요.)
- **실제 백엔드 사용.** 테스트가 느려지고 불안정해집니다. 가짜(fake) 구현을 사용하고, 실제 백엔드 테스트는 별도의 덜 빈번히 실행하는 스위트로 분리하세요.
- **단일 메서드의 와이어링만 테스트.** 그것은 단위 테스트의 역할입니다. 통합 테스트는 모듈 수준의 상호작용을 다루어야 합니다.

→ [테스트 개요](./overview.md)로 돌아가기.
