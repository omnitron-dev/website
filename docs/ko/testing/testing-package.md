---
sidebar_position: 2
id: "ko/testing/testing-package"
slug: "/ko/docs/testing/testing-package"
title: "@omnitron-dev/testing 패키지"
description: "크로스 런타임 테스팅 유틸리티 — 비동기 헬퍼, 런타임 어댑터, 목(mock) 타입."
locale: "ko"
canonicalId: "testing/testing-package"
canonicalSha256: "bec71e7a633bdbea"
---

# @omnitron-dev/testing 패키지 {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

크로스 런타임 테스팅 헬퍼입니다. 동일한 테스트 소스가 **Vitest**(Node), **`bun:test`**(Bun의 `bun test`), 그리고 **Deno test**에서 그대로 실행됩니다. 타입이 지정된 목(mock) 기본 요소, 비동기 헬퍼, 런타임 감지, 그리고 Titan 전용 테스트 유틸리티를 제공합니다.

`packages/testing/src/`를 기준으로 검증되었습니다.

## 구성 요소 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — 테스트용 Promise + 타이머 + 이벤트 헬퍼
- `docker/` — 테스트에서 Postgres / Redis를 구동하기 위한 헬퍼
- `helpers/` — 범용 테스트 헬퍼
- `performance/` — 벤치마크 및 지연 시간 유틸리티
- `runtime/` — 런타임 어댑터 (Node/Vitest, Bun, Deno)
- `titan/` — Titan 전용 테스트 유틸리티 (Application, DI 오버라이드)
- `env.ts` — 테스트 환경 헬퍼
- `errors.ts` — 오류 매칭 헬퍼
- `globals.d.ts` — Vitest / Jest 전역 타입 (import 불필요)
:::

## 런타임 감지 {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

동일한 테스트 코드 경로가 `describe`, `it`, `test`, `expect`, 네 가지 훅(hook), 그리고 핵심 `vi` 모킹(`fn`, `spyOn`, `isMockFunction` 및 타이머 메서드)에 대해 Node(Vitest 사용), Bun(`bun:test` 사용), Deno(`Deno.test` 사용)에서 변경 없이 실행됩니다. 이는 세 런타임 모두에 걸친 패키지의 어댑터 표면 테스트(adapter surface test)로 보장됩니다. (모듈 모킹과 같은 고급 Vitest 전용 API는 Node/Vitest 전용으로 유지됩니다.)

**가짜 타이머(Fake timers) 주의사항:** `fakeTimers`는 Node/Vitest 및 Deno(`FakeTime`)에서 동작하지만, **Bun**에서는 `fakeTimers`가 `timerUtils`에 위임되며 `v0.4.46`에서 아무 동작도 하지 않는 no-op으로 처리됩니다(`supportsFakeTimers()` / `skipIfNoFakeTimers()`로 확인하세요). 루트 런타임 내보내기(export)에는 `isNode`, `isBun`, `isDeno`, `isVitest`, `normalizeGlobalChecks`, `expectAsync`, `sleep`, `timerUtils`, `setupFakeTimers`, `teardownFakeTimers`, `advanceTimersByTime`, `clearAllTimers`와 직접 어댑터 하위 경로인 `./runtime/vitest`, `./runtime/node`, `./runtime/bun`, `./runtime/deno`도 포함됩니다.

## 타입이 지정된 목(mock) 함수 {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>`는 `T`의 타입을 보존하므로 `mock.calls[0]`이 `any[]`가 아니라 추론된 매개변수 튜플이 됩니다.

## 비동기 헬퍼 — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

패키지 루트에서도 다시 내보냅니다.

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

조건자(predicate)가 true가 될 때까지 폴링(poll)하거나, 제한 시간이 지나면 오류를 던집니다:

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

기본값: 타임아웃 5초, 간격 50 ms, 메시지 `'Condition not met'`. `waitForCondition(fn, timeout, interval)`은 위치 인자(positional arguments)를 사용하는 동일한 검사 함수입니다.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

이미터(emitter)에서 여러 이벤트를 동시에 기다렸다가 요청한 순서대로 페이로드(payload)를 반환하며, 타임아웃이나 등록 실패 시 `finally` 블록에서 `EventListenerTracker`를 통해 모든 타이머와 남은 리스너를 정리합니다:

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)`와 `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy`는 단일 이벤트의 모든 페이로드를 기록하고 `{ events, clear }`를 반환합니다. `EventCollector`는 여러 이벤트에 대해 동일한 작업을 수행하며 단언(assertion) 기능을 추가합니다:

```typescript
import { EventCollector, createEventSpy } from '@omnitron-dev/testing';

const spy = createEventSpy(bus, 'user.created');
await service.invite({ email: 'a@b.c' });
expect(spy.events).toHaveLength(1);

const collector = new EventCollector(bus);
collector.collect('user.created').collect('user.deleted');
// …
collector.assertEmitted('user.created', 1);
collector.assertNotEmitted('user.deleted');
collector.stop();
```

### `EventListenerTracker` {#eventlistenertracker}

리스너를 등록하고 한 번의 호출로 모두 제거합니다. 테스트 스위트에서 누수가 발생하는 일반적인 원인은 아무도 해제하지 않은 리스너입니다:

```typescript
const tracker = new EventListenerTracker();
tracker.on(emitter, 'data', handler);
afterEach(() => tracker.cleanup());
```

### `flushPromises()` {#flushpromises}

```typescript
import { flushPromises } from '@omnitron-dev/testing';

doSomethingThatScheduledMicrotasks();
await flushPromises();             // microtask queue drained
expect(someState).toBe(/* … */);
```

### `withTimeout(promise, ms, errorMessage?)` / `retry(fn, options?)` / `delay(ms)` / `nextTick()` {#withtimeoutpromise-ms--retryfn-options--delayms--nexttick}

```typescript
const result = await withTimeout(longRunning(), 3_000, 'timed out waiting for job'); // throws TimeoutError
const value = await retry(() => flakyCall(), { retries: 3, delay: 100, backoff: 2 });
```

`RetryOptions`는 `{ retries?, delay?, backoff?, onRetry? }`입니다. `retries`의 기본값은 3이므로, 인식되지 않는 키를 전달하는 호출도 여전히 3번 실행되어 마치 동작한 것처럼 보입니다. 이 문서에서는 이전에 전혀 읽히지 않는 `{ attempts: 3 }`을 잘못 안내하고 있었습니다.

`onRetry(error, attempt)`는 시도 사이에 실행되며, 불안정한(flaky) 테스트가 단순히 통과했다는 사실뿐만 아니라 재시도한 이유를 기록해야 할 때 사용하는 훅입니다.

### `createDeferred()` / `defer()` — 외부에서 해결되는 프로미스 {#createdeferred--defer--a-promise-resolved-from-outside}

동일한 개념의 두 가지 형태이며, 반환받는 객체에 차이가 있습니다:

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()`는 클래스 없이 순수한 `Deferred<T>`(`{ promise, resolve, reject }`)를 반환합니다. `createDeferred()`는 `DeferredPromise<T>`를 반환하며, 여기에 `isSettled` 게터(getter) 하나를 추가합니다.

그것이 차이의 전부이며, 겉보기에 떠올리기 쉬운 추측은 틀리기 때문에 명확히 짚고 넘어갈 필요가 있습니다. 두 번째 `resolve` 호출은 양쪽 모두에서 무시됩니다. 이는 클래스가 추가하는 기능이 아니라 일반적인 Promise의 동작 방식입니다. 클래스가 추가하는 기능은 프로미스를 await하지 않고도 처리(settled)되었는지 질의할 수 있는 능력이며, 이는 테스트에서 어떤 일이 아직 일어나지 않았음을 단언해야 할 때 필요합니다.

그 여부를 확인해야 하는 경우가 아니라면 `defer()`를 사용하세요.

두 함수 모두 콜백이 신호를 보내는 대상을 테스트가 기다려야 할 때 적합한 선택이며, 조건을 단순히 폴링할 수 있는 경우에는 잘못된 선택입니다. 그럴 때는 `waitFor`가 있으며, 이벤트가 절대 도착하지 않더라도 미결 프로미스를 남기지 않습니다.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

`condition(events)`가 true를 반환할 때까지 단일 이벤트의 발생을 수집한 다음, 수집된 이벤트들과 함께 resolve됩니다. 위의 `waitForEvents`는 지정된 각 이벤트 중 하나씩을 기다리는 반면, 이 함수는 조건이 요구하는 만큼 하나의 이벤트를 여러 번 기다립니다.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

실제로 대기(sleep)하는 대신 결정론적으로 시간을 앞으로 진행시킵니다(`install()`, `restore()`, `tick(ms)`, `getCurrentTime()`, `getPendingCount()`, `clearAll()`, `reset()`; 참고로 `setInterval`은 재귀적인 `setTimeout`을 통해 에뮬레이션됩니다).

## 오류 — `errors.ts` {#errors--errorsts}

이 패키지는 자체 오류 클래스를 내보냅니다:

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError`는 대기, 타임아웃 및 이벤트 헬퍼에서 던져지며, `NotFoundError`는 `PerfTimer.measure`에서 던져집니다. `RetryError`는 사용자가 활용할 수 있도록 내보낸 오류 클래스입니다(`retry()`는 `fn`이 던진 마지막 원본 오류를 `RetryError`로 감싸지 않고 그대로 다시 던집니다).

호출이 거부(reject)됨을 단언하려면 `@omnitron-dev/testing/helpers`의 `assertRejects`를 사용하세요:

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

두 번째 인자로 기대하는 문자열, 정규표현식(RegExp), 또는 오류 생성자를 항상 전달하세요(`expectedError`를 생략하면 resolve된 프로미스의 단언 오류가 포착되어 삼켜지는 `v0.4.46` 버그가 있습니다).

## 범용 헬퍼 — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import {
  createTempDir,
  cleanupTempDir,
  suppressConsole,
  withFixture,
  verifyFiniteTraces,
  readTraceBounds,
  recordTraceReceipt,
} from '@omnitron-dev/testing/helpers';

const dir = createTempDir();             // synchronous (returns path)
afterEach(() => cleanupTempDir(dir));    // synchronous

const restore = suppressConsole();       // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

철저한 상태 머신(state-machine) 테스트를 위해 `verifyFiniteTraces(model, subject, bounds)`는 `FiniteTraceModel`에 대해 제한된 액션 트레이스(bounded action traces)를 탐색하며(`readTraceBounds()`가 환경 경계를 읽음), `recordTraceReceipt(report)`는 검증 가능한 트레이스 영수증(trace receipt)을 기록합니다.

## Titan 전용 유틸리티 — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

모듈, 프로바이더(provider), 목으로 컨테이너를 구성하며, 이를 통해 `Application`을 생성할 수 있습니다:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `modules` expects `IModule` instances (e.g. `new AppModule()`), not bare
    // `@Module` class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
      providers: [[MAILER_TOKEN, { useClass: FakeMailer }]],
      mocks: [{ token: CLOCK_TOKEN, mock: fixedClock, spy: true }],
      config: { name: 'test-app' },
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('invites a user', async () => {
    const users = mod.getContainer().resolve(UsersService);
    await users.invite({ email: 'a@b.c' });
  });
});
```

`TestModule`은 `mock()`, `stub()`, `override(token).useValue / useClass / useFactory`, `spy()`, `get()`, `resetMocks()`, `clearMocks()`, 그리고 `restore()`도 제공합니다.

:::warning{title="`v0.4.46`에서의 `TestModule.createApplication()`"}
`createApplication()`은 애플리케이션을 시작하지 **않으며**, `v0.4.46`에서는 `Application`의 게터 전용 `container` 속성에 값을 다시 할당하려고 시도합니다(ESM strict 모드에서 `TypeError: Cannot set property container of #<Application> which has only a getter`를 발생시킵니다). `createTestModule`은 `mod.getContainer()`를 통한 컨테이너 수준 테스트용으로만 사용하고, 테스트에 전체 `Application` 생명주기가 필요한 경우 `Application.create({ modules, providers, disableGracefulShutdown: true })`를 사용하세요.
:::

`testModule()`은 플루언트 빌더(`withModule`, `withProvider`, `withMock`, `withConfig`, `withAutoMock`)를 사용하는 동일한 기능입니다:

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

Application 자체가 필요할 때 사용하는 더 얇은 래퍼입니다(`TestApplication.create(rootModule, options?)`, `has()`, `getApplication()`, `getContainer()`, `addCleanup()`, `spyOn()`, `mock()`도 제공합니다):

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

`TestApplication`에는 두 가지 `v0.4.46` 주의사항이 있습니다. `bootstrap()`은 `gracefulShutdown: false`를 전달하지만(`Application`은 이를 무시하고 `disableGracefulShutdown` / `processHandlers`를 사용함), `override()`는 존재하지 않는 `container.bindings` 맵에 접근합니다(`TypeError`). 대신 `Application.create({ modules, providers })`를 통해 오버라이드를 전달하세요.

### 픽스처 {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData`, `TestTiming`은 일반적인 형태를 위한 사전 제작된 픽스처입니다. 자세한 내용은 `packages/testing/src/titan/test-fixtures.ts`를 참고하세요.

### 데이터베이스 테스트, 목 및 하네스 {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan`은 데이터베이스, 핵심 서비스 목, 프로세스 매니저 스위트, DI 컨테이너 검사를 위한 고수준 헬퍼도 내보냅니다:

| 영역 | 내보내기 |
| --- | --- |
| **데이터베이스 테스트** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **서비스 목** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis 픽스처** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **프로세스 매니저** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI 하네스 및 단언** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus DI 및 컨테이너 유틸리티** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="`@omnitron-dev/testing/async`와의 이름 충돌"}
`@omnitron-dev/testing/titan`은 Nexus 자체의 `waitFor(condition, timeout?, interval?)`(위치 인자 사용, 일반 `Error`를 던짐)과 `createDeferred()`(`isSettled` 없는 순수 `{ promise, resolve, reject }`)를 다시 내보냅니다. 이는 `@omnitron-dev/testing` 및 `@omnitron-dev/testing/async`에서 내보내는 `WaitOptions` 기반의 `waitFor` 및 `DeferredPromise`를 반환하는 `createDeferred`와 다릅니다.
:::

구체적인 `DatabaseTestingModule.forTest` 및 `withTestDatabase` 예제는 [통합 패턴](./integration.md#database-integration)을 참고하세요.

## Docker 헬퍼 — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

통합 테스트에 실제 서비스가 필요할 때는 데이터베이스 및 Redis 헬퍼를 사용합니다. 각 팩토리는 할당된 포트와 `cleanup()` 메서드를 포함한 `DockerContainer`를 반환합니다.

```typescript
import { RedisTestManager, DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let redis: DockerContainer;
let postgres: DockerContainer;

beforeAll(async () => {
  redis = await RedisTestManager.createRedisContainer({ port: 'auto' });
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await redis.cleanup();
  await postgres.cleanup();
});
```

`port: 'auto'`를 사용할 때는 `container.ports.get(6379)`에서 할당된 루프백 포트를 읽습니다. PostgreSQL 및 MySQL 준비 상태(readiness) 프로브는 TCP를 사용하므로 임시 초기화 소켓이 데이터베이스를 준비 완료 상태로 표시할 수 없습니다. `port`와 `healthcheck`를 모두 지정하는 사용자 정의 `waitFor`는 두 조건이 모두 충족될 때까지 기다립니다.

병렬 테스트에는 서로 다른 이름을 선택합니다. 이름 충돌이 발생하면 헬퍼가 기존 컨테이너를 건드리기 전에 실패합니다. 정리는 매니저가 생성한 Docker ID를 대상으로 수행됩니다. 이름으로 기존 네트워크에 테스트를 연결할 수 있으며, 해당 네트워크는 소유자에게 유지됩니다.

Omnitron 저장소에서 `pnpm test:ci`는 전용 Compose 프로젝트를 시작하고, 워크스페이스 스위트를 실행한 뒤, 해당 프로젝트의 테스트 리소스를 제거합니다. 시작, 스위트 실행 또는 정리(teardown) 중 하나라도 실패하면 0이 아닌 종료 상태를 반환합니다. 동일한 호스트에서 두 개의 스위트를 실행할 때는 루트 Compose 파일에 설명된 대로 서로 다른 테스트 포트를 할당합니다.

`RedisTestManager`는 다중 노드 토폴로지(`createRedisCluster()`, `createRedisSentinel()`)와 수명 주기 관리 헬퍼(`withRedis`, `withRedisCluster`, `withRedisSentinel`)도 구성합니다. 한편 `DatabaseTestManager`는 `createMySQLContainer`, `createMariaDBContainer`, `withPostgres`, `withMySQL`을 추가로 제공하며, `DockerTestManager`(`withContainer` 등)는 이들이 공유하는 하위 수준 드라이버입니다.

컨테이너 명령에는 빈 문자열을 포함한 리터럴 인수를 보존하기 위해 배열을 전달합니다(`command: ['redis-server', '--save', '']`). 문자열 형태는 의도적으로 `sh -c`를 통해 실행되므로, 신뢰할 수 없는 값을 이 형태에 절대 보간하지 마세요. Docker 시작은 비동기적으로 실행되어 한 노드가 다른 노드의 준비 상태 확인을 차단하지 않습니다. 클러스터 생성에 실패하면 헬퍼는 시도된 모든 생성 작업이 끝날 때까지 기다린 후 반환된 모든 노드를 정리하고 자체 네트워크를 제거합니다. 시작 실패와 정리 실패는 함께 표시됩니다.

## 성능 헬퍼 — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

여기서는 반복 실행에 대한 백분위수가 유용한 지표입니다. 단일 월클록(wall-clock) 측정값을 고정된 밀리초 기준치와 비교하면 코드만큼이나 머신 성능을 측정하게 됩니다. `MemoryLeakDetector`(`measure()`, `hasLeak(threshold?)`, `getTrend()`, `reset()`)는 반복 실행 전반의 힙 증가량을 추적합니다(정확한 측정을 위해 `--expose-gc` 옵션으로 Node를 실행하세요).

## 환경 변수 헬퍼 — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

테스트 스택을 위한 공유 엔드포인트입니다. 테스트 실행이 개발자의 로컬 Redis나 Postgres에 연결되지 않도록 포트는 기본값과 의도적으로 다르게 설정되어 있습니다.

```typescript
import {
  TEST_REDIS_URL,      // redis://localhost:16379
  TEST_POSTGRES_URL,   // postgresql://test:test@localhost:15432/test
  testRedisUrl,
  testPostgresUrl,
} from '@omnitron-dev/testing/env';

const url = testRedisUrl(5);            // …:16379/5
const dbUrl = testPostgresUrl('other'); // …:15432/other
```

모든 값은 해당하는 환경 변수(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_HOST`, `TEST_POSTGRES_PORT`, `TEST_POSTGRES_USER`, `TEST_POSTGRES_PASSWORD`, `TEST_POSTGRES_DB` — 각각 `@omnitron-dev/testing/env`에서 상수로도 내보내짐)를 통해 재정의할 수 있습니다.

데이터베이스 테스트에서는 고정 포트를 반복 지정하는 대신 공유 `TEST_POSTGRES_URL`을 사용하세요. 명시적인 `TEST_POSTGRES_URL`이 우선 적용되며, 기존 `TEST_DATABASE_URL` CI 변수도 공유 리졸버에서 계속 허용됩니다. `testPostgresUrl(name)`은 데이터베이스 이름만 변경하고 선택된 서버, 자격 증명 및 쿼리 옵션은 그대로 유지합니다. Omnitron의 PostgreSQL 통합 프로브는 해당 테스트 서비스를 사용할 수 없을 때 CI를 실패 처리합니다. 로컬 실행에서는 영향을 받는 스위트를 건너뜀(skipped)으로 보고하고 테스트 인프라를 시작하는 방법을 안내합니다.

워크스페이스 테스트는 Turbo의 엄격한 환경 모드를 사용합니다. 선언된 `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME` 및 `USE_MOCK_REDIS` 설정은 테스트 프로세스에 전달되며 캐시 키에 영향을 줍니다. Docker 연결 설정과 임시 디렉터리는 명시적으로 전달됩니다. 따라서 사용자 정의 테스트 포트는 직접 실행하는 패키지 테스트와 전체 워크스페이스 명령에서 동일한 엔드포인트를 선택합니다.

## Vitest 구성 기준 {#vitest-configuration-baseline}

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment:   'node',
    setupFiles:    ['./test/setup.ts'],
    include:       ['src/**/*.test.ts', 'test/**/*.test.ts'],
    coverage:      { reporter: ['text', 'html', 'lcov'] },
    pool:          'forks',          // crash isolation
    maxWorkers:    2,               // bounded concurrency
    testTimeout:   10_000,
    hookTimeout:   30_000,
    globals:       false,             // explicit imports; set `true` in suites using `loadRuntimeAdapter()`
  },
});
```

> **`loadRuntimeAdapter()` 참고 사항:** Node 런타임 어댑터는
> `global.describe`, `global.test`, `global.it`, `global.expect`, `global.vi`를
> 읽습니다. `loadRuntimeAdapter()`를 호출하는 스위트는 Vitest 구성에서
> `globals: true`를 활성화해야 합니다(또는 Node 전용 스위트에서는 명시적인
> Vitest 임포트를 사용해야 합니다).

테스트에서 전역을 활성화할 때는 TypeScript 구성에 `"types": ["node", "vitest/globals"]`를 선언하세요. 패키지 해석은 호이스팅(hoisted) 및 격리(isolated) 종속성 레이아웃을 모두 지원하며, 명시적인 `node_modules/vitest/globals.d.ts` 포함은 한 가지 레이아웃을 전제로 합니다. Omnitron은 `tsconfig.vitest.json`을 통해 이러한 옵션을 공유합니다. 증분 검사가 다른 파일 집합의 진단을 재사용하지 않도록 테스트의 `tsBuildInfoFile`을 빌드 캐시와 분리해 두세요.

## 크로스 런타임 테스트 — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

실행 명령:

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

동일한 소스, 세 가지 런타임, 동일한 어설션입니다.

## 모범 사례 {#best-practices}

- 여러 모듈에 걸친 테스트에는 **`createTestModule` (또는 `TestApplication`)을 사용하세요** —
  실제 DI를 연결하고 `cleanup()`을 통해 깔끔하게 정리합니다.
- 중간 계층이 아닌 **경계에서 재정의(override)하세요**. 메일러(외부 경계)를
  재정의하고, 내부 서비스는 재정의하지 마세요.
- **적절한 데이터베이스 헬퍼를 선택하세요:** 빠른 SQLite 테스트에는
  `createTestDatabase({ forceSqlite: true })` 또는 `withTestDatabase`를 사용하고,
  실제 Postgres 시맨틱(RLS, 권고 잠금(advisory locks), jsonb)에 따라 동작이 달라지는 경우
  `TEST_POSTGRES_URL`에 연결한 `DatabaseTestingModule.forTest` 또는
  `DatabaseTestManager.createPostgresContainer`를 사용하세요.
- 이벤트 어설션에는 **`waitForEvents` / `createEventSpy`**를 사용하고, `setTimeout`은 피하세요.
- `try/catch + expect.fail` 대신 **`assertRejects`(`@omnitron-dev/testing/helpers`) 또는 `assertThrows`(`@omnitron-dev/testing/titan`)를 사용하세요** —
  가독성이 더 높고 더 많은 정보를 캡처합니다.

## 안티패턴 {#anti-patterns}

- **프로미스가 해결되기를 기다리며 sleep 호출하기.** `flushPromises`, `waitFor` 또는
  `waitForCondition`을 사용하세요.
- 적절한 초기화 없이 **테스트 간에 `Application` 공유하기.**
  변경된 DI 상태가 누수됩니다.
- **단위 테스트에서 실제 네트워크 사용하기.** 목(mock)을 사용하고, 실제 네트워크는
  통합 / E2E 테스트용으로 남겨두세요.
- **순서에 의존하는 테스트.** Vitest는 테스트를 병렬로 실행하므로,
  순서에 의존하는 테스트는 추후 불안정(flake)해집니다.

## 참고 항목 {#see-also}

- [테스트 개요](./index.md) — 테스트 피라미드 + 상황별 사용 가이드
- [통합 패턴](./integration.md) — `createTestModule` 및 데이터베이스 레시피
- [크로스 런타임 테스트](./cross-runtime.md) — Node + Bun + Deno
- [React 컴포넌트 테스트](./react.md) — `TestNetronProvider` 패턴
- [common — 프로미스 헬퍼](../utilities/common.md#promise-helpers) — `testing`의 기반이 되는 구성 요소
