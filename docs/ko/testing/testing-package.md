---
sidebar_position: 2
id: "ko/testing/testing-package"
slug: "/ko/docs/testing/testing-package"
title: "@omnitron-dev/testing 패키지"
description: "크로스 런타임 테스트 유틸리티 — 비동기 헬퍼, 런타임 어댑터, 모의(mock) 타입을 제공합니다."
locale: "ko"
canonicalId: "testing/testing-package"
canonicalSha256: "bc20335163ff29cf"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

크로스 런타임 테스트 헬퍼입니다. 동일한 테스트 소스 코드가
**Vitest**(Node + Bun)와 **Deno test**에서 모두 실행됩니다. 타입이 지정된
모의(mock) 프리미티브, 비동기 헬퍼, 런타임 감지, Titan 전용 테스트 연동 기능을 제공합니다.

`packages/testing/src/`를 기준으로 검증되었습니다.

## 패키지 구성 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — 테스트용 프로미스, 타이머, 이벤트 헬퍼
- `docker/` — 테스트에서 Postgres / Redis를 구동하기 위한 헬퍼
- `helpers/` — 범용 테스트 헬퍼
- `performance/` — 벤치마크 및 지연 시간 유틸리티
- `runtime/` — 런타임 어댑터 (vitest / jest / bun / deno)
- `titan/` — Titan 전용 테스트 유틸리티 (Application, DI 오버라이드)
- `env.ts` — 테스트 환경 헬퍼
- `errors.ts` — 오류 매칭 헬퍼
- `globals.d.ts` — Vitest / Jest 전역 타입 선언 (import 불필요)
:::

## 런타임 감지 {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

동일한 테스트 코드 경로가 `describe`, `it`, `test`, `expect`, 4가지 훅, `fakeTimers`에
대해 Node + Bun(Vitest 경유)과 Deno(Deno 네이티브 `Deno.test` 경유)에서 변경 없이
실행됩니다. 세 어댑터 간 동작이 어긋나면 패키지 내 표면(surface) 테스트가 실패합니다.

**모킹(mocking)은 예외입니다.** Node와 Bun에서는 `vi`를 사용하고, Deno에서는 `mockFn`을
사용합니다. 테스트에 모킹이 포함되어 있다면 해당 부분은 작성된 그대로 이식할 수 없습니다.

## 타입 지정 모의 함수 {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>`는 `T`의 타입을 유지하므로 `mock.calls[0]`이 `any[]`가 아니라
추론된 매개변수 튜플이 됩니다.

## 비동기 헬퍼 — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

패키지 루트에서도 다시 내보내집니다(re-export).

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

조건자(predicate)가 참이 될 때까지 폴링하거나, 제한 시간이 지나면 예외를 던집니다.

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

기본값은 타임아웃 5초, 폴링 간격 50ms, 메시지 `'Condition not met'`입니다.
`waitForCondition(fn, timeout, interval)`은 위치 인자(positional arguments)로
동일한 검사를 수행합니다.

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

이미터(emitter)에서 여러 이벤트를 한 번에 기다렸다가, 요청한 순서대로 각 페이로드와
함께 resolve됩니다.

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` 및 `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy`는 단일 이벤트의 모든 페이로드를 기록하고 `{ events, clear }`를
반환합니다. `EventCollector`는 여러 이벤트에 대해 동일한 작업을 수행하며
단언(assertion) 메서드를 추가로 제공합니다.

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

리스너를 등록하고 한 번의 호출로 모두 제거합니다. 테스트 스위트에서 누수가 발생하는
가장 흔한 원인은 해제하지 않은 리스너입니다.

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

### `withTimeout(promise, ms)` / `retry(fn, options?)` / `delay(ms)` / `nextTick()` {#withtimeoutpromise-ms--retryfn-options--delayms--nexttick}

```typescript
const result = await withTimeout(longRunning(), 3_000);  // throws TimeoutError
const value = await retry(() => flakyCall(), { retries: 3, delay: 100, backoff: 2 });
```

`RetryOptions`는 `{ retries?, delay?, backoff?, onRetry? }` 형태입니다. `retries`의
기본값은 3이므로, 인식되지 않는 키를 전달하더라도 3번 실행되어 마치 정상 동작한 것처럼
보일 수 있습니다. 이 페이지에서는 이전에 `{ attempts: 3 }`을 안내했으나 실제로는 전혀
읽히지 않습니다.

`onRetry(error, attempt)`는 시도 사이에 호출됩니다. 간헐적으로 실패하는 테스트가 단순히
통과했다는 사실만이 아니라 **왜** 재시도했는지 기록해야 할 때 이 훅을 사용합니다.

### `createDeferred()` / `defer()` — 외부에서 resolve되는 프로미스 {#createdeferred--defer--a-promise-resolved-from-outside}

같은 개념의 두 가지 형태이며, 차이는 반환값에 있습니다.

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()`는 클래스 없이 순수 `Deferred<T>` 객체(`{ promise, resolve, reject }`)를
반환합니다. `createDeferred()`는 여기에 `isSettled` getter 한 가지를 추가한
`DeferredPromise<T>`를 반환합니다.

이것이 차이의 전부이며, 흔히 추측하는 것과 다르기 때문에 분명히 짚고 넘어갈 필요가
있습니다. 두 번째 `resolve` 호출은 **둘 다** 무시합니다. 이는 클래스가 추가한 기능이
아니라 일반적인 Promise 동작 방식입니다. 이 클래스가 추가하는 기능은 await하지 않고도
프로미스가 완료(settled)되었는지 **확인할 수 있는 능력**이며, 어떤 일이 **아직**
일어나지 않았음을 단언해야 하는 테스트에 필요합니다.

해당 여부를 확인할 필요가 없다면 `defer()`를 사용하세요.

둘 다 콜백이 신호를 보낼 때까지 테스트가 기다려야 할 때 적합한 도구이지만, 조건을
단순히 폴링할 수 있는 경우에는 잘못된 선택입니다. 그런 용도로는 `waitFor`가 있으며,
이벤트가 끝내 도착하지 않더라도 프로미스가 미완료 상태로 매달려 있지 않습니다.

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

`condition(events)`가 true를 반환할 때까지 단일 이벤트의 발생을 수집한 뒤, 해당
목록으로 resolve됩니다. 위의 `waitForEvents`가 지정된 **각** 이벤트마다 1개씩
기다리는 반면, 이 함수는 **하나의** 이벤트를 조건이 요구하는 만큼 기다립니다.

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

실제로 대기(sleep)하는 대신 시간을 결정론적으로(deterministically) 앞으로 진행시킵니다.

## 오류 — `errors.ts` {#errors--errorsts}

이 패키지는 위의 헬퍼들이 던지는 자체 오류 타입을 내보냅니다.

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

호출이 reject되는지 단언하려면 `@omnitron-dev/testing/helpers`의 `assertRejects`를
사용하세요.

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

문자열, 정규표현식(RegExp), 또는 오류 생성자를 인자로 받을 수 있습니다.

## 범용 헬퍼 — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import { createTempDir, cleanupTempDir, suppressConsole, withFixture } from '@omnitron-dev/testing/helpers';

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

## Titan 전용 연동 유틸리티 — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

모듈, 프로바이더, 모의 객체(mock)를 포함한 컨테이너를 구성하며, 여기에서
`Application`을 생성할 수도 있습니다.

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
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

`resetMocks()`, `clearMocks()`, `restore()`는 테스트 간 모의 상태를 관리하며,
테스트에 전체 수명 주기가 필요한 경우 `createApplication()`이 시작된 `Application`을
반환합니다.

`testModule()`은 동일한 기능을 플루언트 빌더(fluent builder) 형태로 제공합니다.

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

`Application` 자체를 직접 다루고 싶을 때 사용하는 더 얇은 래퍼입니다.

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### 픽스처 {#fixtures}

`TestSchemas`, `TestConfigs`, `TestRedisConfigs`, `TestModules`, `TestData`,
`TestTiming`은 자주 쓰이는 형태에 맞게 미리 준비된 픽스처입니다. 자세한 내용은
`packages/testing/src/titan/test-fixtures.ts`를 참고하세요.

## Docker 헬퍼 — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

통합 테스트에서 실제 서비스가 필요할 때는 데이터베이스 및 Redis 헬퍼를 사용하세요. 각 팩토리는 할당된 포트와 `cleanup()` 메서드를 포함한 `DockerContainer`를 반환합니다.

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

`port: 'auto'`를 사용하면 `container.ports.get(6379)`에서 할당된 루프백 포트를 읽을 수 있습니다. PostgreSQL과 MySQL의 준비 상태(readiness) 프로브는 TCP를 사용하므로 임시 초기화 소켓 때문에 데이터베이스가 준비 완료로 표시되는 일을 방지합니다. `port`와 `healthcheck`를 모두 지정하는 커스텀 `waitFor`는 두 조건이 모두 충족될 때까지 기다립니다.

병렬 테스트에서는 서로 다른 이름을 지정하세요. 이름 충돌이 발생하면 헬퍼가 기존 컨테이너를 건드리기 전에 실패 처리됩니다. 정리(cleanup)는 매니저가 생성한 Docker ID를 대상으로 수행됩니다. 이름으로 기존 네트워크에 테스트를 연결할 수도 있으며, 해당 네트워크는 원래 소유자에게 그대로 유지됩니다.

Omnitron 저장소에서 `pnpm test:ci`를 실행하면 전용 Compose 프로젝트를 시작하고, 워크스페이스 스위트를 실행한 뒤, 해당 프로젝트의 테스트 리소스를 제거합니다. 시작, 스위트 실행, 또는 정리 중 하나라도 실패하면 0이 아닌 종료 상태를 반환합니다. 같은 호스트에서 두 스위트를 동시에 실행할 때는 루트 Compose 파일에 설명된 대로 서로 다른 테스트 포트를 지정하세요.

`RedisTestManager`는 `createRedisCluster()`와 `createRedisSentinel()`을 통해 다중 노드 토폴로지도 구축하며, `DockerTestManager`는 앞선 두 매니저가 내부적으로 사용하는 저수준 드라이버입니다.

컨테이너 커맨드를 지정할 때는 빈 문자열을 포함한 리터럴 인자를 그대로 보존하기 위해 배열로 전달하세요(예: `command: ['redis-server', '--save', '']`). 문자열 형태는 의도적으로 `sh -c`를 통해 실행되므로 신뢰할 수 없는 값을 절대 보간(interpolate)하지 마세요. Docker 시작은 비동기적으로 실행되어 한 노드가 다른 노드의 준비 상태 확인을 막지 않습니다. 클러스터 생성이 실패하면 헬퍼는 시도된 모든 생성 작업이 끝날 때까지 기다린 뒤, 반환된 모든 노드를 정리하고 자체 생성한 네트워크를 제거합니다. 시작 실패와 정리 실패는 함께 보고됩니다.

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

여기서는 반복 실행에 대한 백분위수(percentile) 측정이 유용합니다. 단일 벽시계(wall-clock) 측정값을 고정된 밀리초 상한과 비교하면 코드만큼이나 실행 머신의 성능까지 함께 측정하게 됩니다.

## 환경 변수 헬퍼 — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

테스트 스택을 위한 공용 엔드포인트입니다. 테스트 실행이 개발자의 로컬 Redis나 Postgres에 연결되지 않도록 포트가 의도적으로 기본값과 다르게 설정되어 있습니다.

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

모든 값은 대응하는 환경 변수(`TEST_REDIS_HOST`, `TEST_REDIS_PORT`, `TEST_POSTGRES_*`)로
재정의할 수 있습니다.

데이터베이스 테스트에서는 고정 포트를 반복해서 적지 말고 공용 `TEST_POSTGRES_URL`을 사용하세요. 명시적인 `TEST_POSTGRES_URL`이 최우선으로 적용되며, 기존의 `TEST_DATABASE_URL` CI 변수도 공용 리졸버에서 계속 허용됩니다. `testPostgresUrl(name)`은 데이터베이스 이름만 변경하고 선택된 서버, 자격 증명, 쿼리 옵션은 그대로 유지합니다. Omnitron의 PostgreSQL 통합 프로브는 해당 테스트 서비스를 사용할 수 없을 때 CI를 실패시킵니다. 로컬 실행에서는 영향받는 스위트를 건너뜀(skipped)으로 보고하고 테스트 인프라를 시작하는 방법을 안내합니다.

워크스페이스 테스트는 Turbo의 엄격한 환경(strict environment) 모드를 사용합니다. 선언된 `TEST_*`, `OMNITRON_TEST_*`, `OMNITRON_HOME`, `USE_MOCK_REDIS` 설정은 테스트 프로세스에 전달되며 캐시 키에도 영향을 줍니다. Docker 연결 설정과 임시 디렉터리는 명시적으로 전달됩니다. 따라서 커스텀 테스트 포트를 지정하면 개별 패키지 테스트를 직접 실행할 때와 전체 워크스페이스 명령을 실행할 때 모두 동일한 엔드포인트가 선택됩니다.

## Vitest 기본 설정 {#vitest-configuration-baseline}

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
    globals:       false,             // explicit imports
  },
});
```

테스트에서 전역(globals)을 활성화할 때는 TypeScript 설정에 `"types": ["node", "vitest/globals"]`를 선언하세요. 패키지 해석(resolution)은 호이스팅(hoisted) 및 격리(isolated) 의존성 레이아웃을 모두 지원하며, `node_modules/vitest/globals.d.ts`를 명시적으로 include하는 방식은 특정 레이아웃 하나만 가정합니다. Omnitron은 `tsconfig.vitest.json`을 통해 이러한 옵션을 공유합니다. 증분 검사에서 다른 파일 집합의 진단 결과를 재사용하지 않도록 테스트용 `tsBuildInfoFile`은 빌드 캐시와 분리해 두세요.

## 크로스 런타임 테스트 — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

다음 명령어로 실행합니다.

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

동일한 소스 코드, 세 가지 런타임, 동일한 단언(assertion) 결과를 보장합니다.

## 모범 사례 {#best-practices}

- 여러 모듈을 함께 다루는 테스트에는 **`createTestApp`을 사용하세요.**
  수명 주기를 올바르게 처리해 줍니다.
- 중간 계층이 아니라 **경계(boundary)에서 오버라이드하세요.** 내부 서비스가 아니라
  메일러(외부 경계)를 오버라이드하는 것이 좋습니다.
- 단위 테스트 성격의 모듈 테스트에는 **`database: 'memory'`를**, 동작이 실제 Postgres
  시맨틱(RLS, 어드바이저리 락, jsonb 쿼리)에 의존하는 경우에는 `'rollback'`을
  사용하세요.
- 비동기 단언에는 **`waitForEvent`를 사용하고** `setTimeout`은 피하세요.
- `try/catch + expect.fail` 대신 **`expectThrowsAsync`를 사용하세요.**
  가독성이 더 높고 더 많은 정보를 포착합니다.

## 안티패턴 {#anti-patterns}

- **프로미스가 resolve되기를 기다리며 sleep하는 패턴.** `flushPromises`나
  `eventually`를 사용하세요.
- 적절한 초기화 없이 **테스트 간에 `Application`을 공유하는 패턴.**
  변경된 DI 상태가 누수됩니다.
- **단위 테스트에서 실제 네트워크를 사용하는 패턴.** 모의 객체를 사용하고, 실제
  네트워크는 통합 / E2E 테스트에만 사용하세요.
- **실행 순서에 의존하는 테스트.** Vitest는 테스트를 병렬 실행하므로, 순서에
  의존하는 테스트는 향후 간헐적 실패(flake)의 원인이 됩니다.

## 참고 문서 {#see-also}

- [테스트 개요](./index.md) — 테스트 피라미드와 상황별 선택 기준
- [통합 테스트 패턴](./integration.md) — `Application.create` 레시피
- [크로스 런타임 테스트](./cross-runtime.md) — Node + Bun + Deno
- [React 컴포넌트 테스트](./react.md) — `TestNetronProvider` 패턴
- [common — 프로미스 헬퍼](../utilities/common.md#promise-helpers) — `testing` 패키지가 기반으로 삼는 구성 요소
