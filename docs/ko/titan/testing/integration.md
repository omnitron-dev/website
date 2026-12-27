---
sidebar_position: 3
id: "ko/titan/testing/integration"
slug: "/ko/docs/titan/testing/integration"
title: "통합 테스트"
description: "페이크 인프라와 함께 실제 Application을 부팅합니다."
locale: "ko"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# 통합 테스트 {#integration-tests}

통합 테스트는 선택적으로 페이크(fake) 처리된 인프라와 함께 실제 Titan `Application`을 부팅합니다. 순수 단위 테스트로는 잡아낼 수 없는 연결(wiring), 라이프사이클, 모듈 조합 버그를 찾아냅니다.

페이크는 `providers` 옵션을 통해 주입됩니다. 이는 `[token, providerDefinition]` 튜플의 배열로, `Application.create`가 모듈 이후에 등록하므로 모듈 자체의 프로바이더보다 우선 적용됩니다. 전체 메커니즘은 [DI 오버라이드](./di-overrides.md)를 참고하세요.

## 패턴 {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = await Application.create({
      modules:   [AppModule],
      providers: [
        [Database, { useClass: FakeDatabase }],
        [REDIS,    { useValue: fakeRedis     }],
      ],
      disableGracefulShutdown: true,
    });
    await app.start();
    users = await app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (await app.resolve(Database)).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## 실제 Application에서 얻을 수 있는 것 {#what-you-get-from-a-real-application}

- **라이프사이클**이 실행됩니다. 모든 프로바이더에 대해 `onInit`과 `onStart`가 호출됩니다. "`connect()`에 `await`를 빼먹었다"와 같은 버그를 잡아냅니다.
- **연결(Wiring)**이 실제로 동작합니다. 테스트 설정이 아니라 컨테이너가 모듈에서 프로바이더를 해석(resolve)합니다. 누락되었거나 타입이 잘못된 내보내기(export)를 잡아냅니다.
- **데코레이터**가 적용됩니다. `@Cache`, `@RateLimit`, `@Auth`, `@Validate`가 모두 실행됩니다. 데코레이터 순서 관련 버그를 잡아냅니다.
- **이벤트**가 발생합니다. 구독자가 `module:initialized` 및 라이프사이클 이벤트를 수신합니다. 구독 시 충돌하는 핸들러를 잡아냅니다.

생략되는 항목:

- 전송 계층(Transport). 호출은 네트워크를 거치지 않고 컨테이너를 통해 직접 전달됩니다.
- 실제 백엔드(데이터베이스, Redis, 서드파티 API). `providers` 튜플 배열을 통해 페이크로 대체하세요.

## 픽스처 수명 {#fixture-lifetime}

세 가지 패턴이 있습니다:

### 스위트별 — 가장 빠름 {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

대부분의 테스트가 동일한 설정을 공유할 때 적합합니다. 위험 요소: `beforeEach` 초기화를 잊으면 테스트 간에 상태가 누수될 수 있습니다.

### 테스트별 — 가장 안전함 {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

더 느리지만(테스트마다 부팅) 상태 누수가 없습니다. 테스트마다 서로 다른 구성이 필요할 때 사용하세요.

### 하이브리드 {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

대부분의 테스트 스위트에 가장 적합한 균형입니다.

## 헬퍼 {#helpers}

공통 테스트 설정에는 헬퍼를 만드는 것이 좋습니다. `providers` 옵션의 타입은 `Array<[InjectionToken<unknown>, Provider<unknown>]>` (`packages/titan/src/application/application.ts`의 `CreateOptions`, `IModuleOptions.imports`)이므로, 스위트별 부팅 헬퍼에 추가 튜플을 전개(spread)하기만 하면 됩니다.

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  extraProviders: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = await Application.create({
    modules:   [AppModule],
    providers: [
      [Database, { useClass: FakeDatabase }],
      ...extraProviders,
    ],
    disableGracefulShutdown: true,
  });
  await app.start();
  return app;
}
```

테스트 파일당 보일러플레이트를 줄여줍니다.

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

전체 라이프사이클을 부팅하지 않고 컨테이너 수준의 모킹(mocking), 스파잉(spying), 상호작용 기록이 필요한 경우, [DI 오버라이드](./di-overrides.md)에 문서화된 `@omnitron-dev/testing/titan` 헬퍼(`createTestModule`, `MockProvider`, `createMockProvider`)를 사용하세요.

## 라이프사이클 훅 테스트하기 {#testing-lifecycle-hooks}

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

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## 비동기 시작 실패 테스트하기 {#testing-async-startup-failures}

```typescript
it('aborts start when onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await expect(app.start()).rejects.toThrow('boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## 안티패턴 {#anti-patterns}

- **모든 스위트에서 하나의 앱 공유.** 테스트 격리가 깨집니다. 각 스위트마다 별도의 앱을 사용하거나, 하나를 사용할 때는 철저하게 초기화하세요.
- **`disableGracefulShutdown` 누락.** 이 옵션이 없으면 모든 테스트 앱이 SIGTERM 핸들러를 등록하여 여러 테스트 앱이 서로 충돌하게 됩니다.
- **실제 백엔드 사용.** 테스트가 느려지고 불안정(flaky)해집니다. 페이크를 사용하고, 실제 백엔드 테스트는 빈도가 낮은 별도의 스위트로 분리하세요.
- **단일 메서드의 연결 테스트.** 그것은 단위 테스트의 역할입니다. 통합 테스트는 모듈 수준의 상호작용을 다루어야 합니다.

→ [테스트 개요](./overview.md)로 돌아가기.
