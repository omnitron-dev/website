---
sidebar_position: 2
id: "zh-tw/testing/testing-package"
slug: "/zh-tw/docs/testing/testing-package"
title: "@omnitron-dev/testing 測試套件"
description: "跨執行時期測試公用程式——非同步輔助函式、執行時期配接器、模擬型別。"
locale: "zh-tw"
canonicalId: "testing/testing-package"
canonicalSha256: "56cfaefa4a026bd2"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

跨執行時期測試輔助工具。同一份測試原始碼可在 **Vitest**（Node）、**`bun:test`**（Bun 上的 `bun test`）與 **Deno test** 上執行。
提供具型別的模擬原語、非同步輔助函式、執行時期偵測以及 Titan 專用的測試整合工具。

已針對 `packages/testing/src/` 進行驗證。

## 套件內容 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — 測試用的 Promise、計時器與事件輔助函式
- `docker/` — 在測試中啟動 Postgres / Redis 的輔助函式
- `helpers/` — 通用測試輔助函式
- `performance/` — 基準測試與延遲量測公用程式
- `runtime/` — 執行時期配接器（Node/Vitest、Bun、Deno）
- `titan/` — Titan 專用測試公用程式（Application、DI 覆寫）
- `env.ts` — 測試環境輔助函式
- `errors.ts` — 錯誤比對輔助函式
- `globals.d.ts` — Vitest / Jest 全域型別（無需匯入）
:::

## 執行時期偵測 {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

針對 `describe`、`it`、`test`、`expect`、四個生命週期勾點，以及核心 `vi` 模擬功能（`fn`、`spyOn`、`isMockFunction` 與計時器方法），同一份測試程式碼路徑無需修改即可在 Node（透過 Vitest）、Bun（透過 `bun:test`）與 Deno（透過 `Deno.test`）上執行——這由本套件跨三個執行時期的配接器介面測試所保障。（進階且僅限 Vitest 的 API，例如模組模擬，仍為 Node/Vitest 專屬。）

**假計時器注意事項：** `fakeTimers` 可在 Node/Vitest 與 Deno（`FakeTime`）上運作，但在 **Bun** 上，`fakeTimers` 會委派給 `timerUtils`，並在 `v0.4.43` 中作為靜默的無操作（no-op）執行（請檢查 `supportsFakeTimers()` / `skipIfNoFakeTimers()`）。根目錄的執行時期匯出亦包含 `isNode`、`isBun`、`isDeno`、`isVitest`、`normalizeGlobalChecks`、`expectAsync`、`sleep`、`timerUtils`、`setupFakeTimers`、`teardownFakeTimers`、`advanceTimersByTime`、`clearAllTimers`，以及直接的配接器子路徑 `./runtime/vitest`、`./runtime/node`、`./runtime/bun` 與 `./runtime/deno`。

## 強型別模擬函式 {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` 會保留 `T` 的型別，因此 `mock.calls[0]` 會是推斷出來的參數元組，而非 `any[]`。

## 非同步輔助函式 — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

亦會從套件根目錄重新匯出。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

輪詢直到述詞條件為真，或在逾時時擲出錯誤：

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

預設值：逾時 5 秒、間隔 50 毫秒、訊息為 `'Condition not met'`。
`waitForCondition(fn, timeout, interval)` 使用位置參數進行相同的檢查。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

同時在事件發射器上等待多個事件，並依請求的順序解析並回傳其酬載：

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` 與 `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` 會記錄單一事件的每一次酬載，並回傳 `{ events, clear }`。`EventCollector` 則針對多個事件執行相同操作並加入斷言功能：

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

註冊監聽器並在單一呼叫中移除全部——測試套件發生洩漏的常見原因就是有未解除綁定的監聽器：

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

`RetryOptions` 為 `{ retries?, delay?, backoff?, onRetry? }`。`retries` 預設為 3，因此傳入未識別鍵值的呼叫仍會執行三次並看似正常運作——本頁面先前曾記錄 `{ attempts: 3 }`，但該屬性完全不會被讀取。

`onRetry(error, attempt)` 會在重試之間觸發；當不穩定的測試需要說明「為何」重試而不只是顯示通過時，這就是該使用的勾點。

### `createDeferred()` / `defer()` — 從外部解析的 Promise {#createdeferred--defer--a-promise-resolved-from-outside}

同一概念的兩種形式，差異在於回傳的物件：

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` 會回傳單純的 `Deferred<T>`——僅有 `{ promise, resolve, reject }`，沒有類別包裝。`createDeferred()` 則會回傳 `DeferredPromise<T>`，並額外提供一項功能：`isSettled` getter。

這就是全部的差異，而這值得明確說明，因為直覺的猜測往往是錯的。第二次呼叫 `resolve` 在**兩者**中都會被忽略——這是一般的 Promise 語意，並不是該類別額外添加的功能。該類別真正增加的是在不需 `await` 的情況下「詢問」Promise 是否已敲定（settled）的能力；當測試必須斷言某件事「尚未」發生時，就需要此功能。

除非您需要查詢這個狀態，否則請使用 `defer()`。

當測試必須等待回呼函式發出的訊號時，這兩者都是正確的選擇；但當條件可以直接透過輪詢檢查時，這兩者就是錯誤的選擇——`waitFor` 正是為此而存在，且在事件永遠不會到達時不會留下懸而未決的 Promise。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

收集單一事件的發射內容直到 `condition(events)` 回傳 true，接著將其解析回傳。上述的 `waitForEvents` 會等待每個指定事件各發生一次；此函式則會依條件要求收集單一事件的多次發生。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

以確定性的方式推進時間，取代實際等待休眠（`install()`、`restore()`、`tick(ms)`、`getCurrentTime()`、`getPendingCount()`、`clearAll()`、`reset()`；請注意 `setInterval` 是透過遞迴的 `setTimeout` 模擬的）。

## 錯誤類別 — `errors.ts` {#errors--errorsts}

本套件匯出其自身的錯誤類別：

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` 由等待、逾時與事件輔助函式擲出；`NotFoundError` 由 `PerfTimer.measure` 擲出；而 `RetryError` 則是匯出供取用者使用的錯誤類別（`retry()` 會直接重新擲出 `fn` 最後擲出的原始錯誤，而非將其包裝在 `RetryError` 中）。

若要斷言某次呼叫會拒絕（reject），請使用來自 `@omnitron-dev/testing/helpers` 的 `assertRejects`：

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

務必傳入預期的字串、RegExp 或錯誤建構函式作為第二個參數（在 `v0.4.43` 中有一個錯誤：省略 `expectedError` 會導致已解析 Promise 的斷言錯誤被捕獲並吞沒）。

## 通用輔助函式 — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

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

針對窮舉狀態機測試，`verifyFiniteTraces(model, subject, bounds)` 會依據 `FiniteTraceModel` 探索有界動作軌跡（`readTraceBounds()` 會讀取環境邊界），而 `recordTraceReceipt(report)` 則會寫入可驗證的軌跡收據。

## Titan 專用整合工具 — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

使用您的模組、提供者與模擬物件建立容器，並可從中建立 `Application`：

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

`TestModule` 亦公開了 `mock()`、`stub()`、`override(token).useValue / useClass / useFactory`、`spy()`、`get()`、`resetMocks()`、`clearMocks()` 與 `restore()`。

:::warning{title="在 `v0.4.43` 中的 `TestModule.createApplication()`"}
`createApplication()` **不會**啟動應用程式，且在 `v0.4.43` 中它會嘗試重新指派 `Application` 僅具 getter 的 `container` 屬性（在 ESM 嚴格模式下會擲出 `TypeError: Cannot set property container of #<Application> which has only a getter`）。請將 `createTestModule` 保留給透過 `mod.getContainer()` 進行的容器層級測試；當測試需要完整的 `Application` 生命週期時，請改用 `Application.create({ modules, providers, disableGracefulShutdown: true })`。
:::

`testModule()` 提供相同的功能，但採用流暢建構器（fluent builder）介面（`withModule`、`withProvider`、`withMock`、`withConfig`、`withAutoMock`）：

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

當您需要 Application 實例本身時，可使用較輕量的包裝器（亦公開了 `TestApplication.create(rootModule, options?)`、`has()`、`getApplication()`、`getContainer()`、`addCleanup()`、`spyOn()` 與 `mock()`）：

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

請注意 `TestApplication` 在 `v0.4.43` 中的兩個注意事項：`bootstrap()` 會傳入 `gracefulShutdown: false`（`Application` 會忽略此參數並改採 `disableGracefulShutdown` / `processHandlers`），而 `override()` 會存取不存在的 `container.bindings` 映射（`TypeError`）；請改透過 `Application.create({ modules, providers })` 傳入覆寫項目。

### 測試夾具 {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData` 與 `TestTiming` 是針對常見結構預先建立的夾具——請參閱 `packages/testing/src/titan/test-fixtures.ts`。

### 資料庫測試、模擬物件與測試框架 {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` 亦針對資料庫、核心服務模擬、行程管理員測試套件與 DI 容器檢查匯出較高階的輔助函式：

| 領域 | 匯出項目 |
| --- | --- |
| **資料庫測試** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **服務模擬** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis 測試夾具** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **行程管理員** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI 測試框架與斷言** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus DI 與容器公用程式** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="與 `@omnitron-dev/testing/async` 的名稱衝突"}
`@omnitron-dev/testing/titan` 會重新匯出 Nexus 自帶的 `waitFor(condition, timeout?, interval?)`（位置參數，擲出一般 `Error`）與 `createDeferred()`（單純的 `{ promise, resolve, reject }`，沒有 `isSettled`），這與 `@omnitron-dev/testing` 及 `@omnitron-dev/testing/async` 匯出的基於 `WaitOptions` 的 `waitFor` 及回傳 `DeferredPromise` 的 `createDeferred` 不同。
:::

具體的 `DatabaseTestingModule.forTest` 與 `withTestDatabase` 範例請參閱[整合模式](./integration.md#database-integration)。

## Docker 輔助工具 — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

當整合測試需要真實服務時，請使用資料庫與 Redis 輔助工具。每個工廠函式都會回傳一個帶有已配置連接埠與 `cleanup()` 方法的 `DockerContainer`。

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

使用 `port: 'auto'` 時，請從 `container.ports.get(6379)` 讀取配置的本機迴環（loopback）連接埠。PostgreSQL 與 MySQL 的就緒探測（readiness probe）使用 TCP，因此暫時性的初始化 socket 不會將資料庫標記為就緒。若自訂的 `waitFor` 同時指定了 `port` 與 `healthcheck`，則會等待兩項條件皆滿足。

請為並行測試選擇不同的名稱。名稱衝突會在輔助工具存取現有容器之前直接失敗。清理作業會針對管理員所建立的 Docker ID 進行處理。您可以依名稱將測試附加到現有網路，該網路仍歸其擁有者所有。

在 Omnitron 儲存庫中，`pnpm test:ci` 會啟動專用的 Compose 專案、執行工作區測試套件，並移除該專案的測試資源。若啟動、測試套件或清除作業失敗，則會回傳非零結束狀態。在同一部主機上同時執行兩個測試套件時，請依照根目錄 Compose 檔案中的說明配置不同的測試連接埠。

`RedisTestManager` 也能建置多節點拓撲 ——
`createRedisCluster()`、`createRedisSentinel()` 以及受管生命週期輔助函式
`withRedis`、`withRedisCluster`、`withRedisSentinel` —— 而
`DatabaseTestManager` 另外提供 `createMySQLContainer`、
`createMariaDBContainer`、`withPostgres` 與 `withMySQL`，
`DockerTestManager`（包含 `withContainer` 等）則是它們共用的底層驅動程式。

對於容器指令，請傳入陣列以保留字面引數（包含空字串）：`command: ['redis-server', '--save', '']`。傳入字串則會刻意透過 `sh -c` 執行；切勿將不受信任的值插值進該格式中。Docker 啟動以非同步方式執行，因此單一節點不會阻塞其他節點的就緒檢查。若叢集建立失敗，輔助工具會等待所有已嘗試建立的作業完成、清理所有回傳的節點，並移除其自身的網路。啟動失敗與清理失敗會一併保持可見。

## 效能輔助工具 — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

在此場景中，多次重複執行後的百分位數才是有效的指標：單次實際經過時間（wall-clock）測量值若與固定毫秒上限相比，測量的往往是機器效能而非程式碼本身。`MemoryLeakDetector`（提供 `measure()`、`hasLeak(threshold?)`、`getTrend()`、`reset()`）可追蹤多次迭代之間的堆積（heap）成長（請搭配 `--expose-gc` 執行 Node 以取得準確讀數）。

## 環境變數輔助工具 — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

測試堆疊的共用端點。連接埠刻意與預設值不同，避免測試執行時連到開發者本機自用的 Redis 或 Postgres：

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

每個值都可以透過對應的環境變數覆寫（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_HOST`、`TEST_POSTGRES_PORT`、`TEST_POSTGRES_USER`、`TEST_POSTGRES_PASSWORD`、`TEST_POSTGRES_DB` —— 各項目也都會作為常數從 `@omnitron-dev/testing/env` 匯出）。

在資料庫測試中請使用共用的 `TEST_POSTGRES_URL`，而非重複指定固定連接埠。明確設定的 `TEST_POSTGRES_URL` 具有優先權；共用解析器仍接受既有的 `TEST_DATABASE_URL` CI 變數。`testPostgresUrl(name)` 僅會變更資料庫名稱，並保留所選的伺服器、憑證與查詢選項。當該測試服務無法使用時，Omnitron 的 PostgreSQL 整合探測會使 CI 失敗；本機執行則會將受影響的測試套件回報為已略過，並說明如何啟動測試基礎設施。

工作區測試使用 Turbo 的嚴格環境模式。已宣告的 `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME` 與 `USE_MOCK_REDIS` 設定會傳遞至測試程序並影響其快取鍵值。Docker 連線設定與暫存目錄則會明確傳遞。因此，自訂測試連接埠在直接執行單一套件測試與執行完整工作區指令時，都會選取相同的端點。

## Vitest 設定基準 {#vitest-configuration-baseline}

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

> **`loadRuntimeAdapter()` 注意事項：** Node 執行時期轉接器會讀取
> `global.describe`、`global.test`、`global.it`、`global.expect` 與
> `global.vi`。呼叫 `loadRuntimeAdapter()` 的測試套件必須在
> Vitest 設定中啟用 `globals: true`（或在僅限 Node 的測試套件中明確匯入 Vitest）。

當測試啟用全域變數時，請在其 TypeScript 設定中宣告 `"types": ["node", "vitest/globals"]`。套件解析同時支援提升（hoisted）與隔離（isolated）的相依性配置；若明確引入 `node_modules/vitest/globals.d.ts` 則會假設採用單一特定配置。Omnitron 透過 `tsconfig.vitest.json` 共用這些選項。請將測試的 `tsBuildInfoFile` 與建置快取分開存放，使增量檢查不會重複使用來自不同檔案集合的診斷資訊。

## 跨執行時期測試 — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

執行方式：

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

同一份原始碼、三種執行時期、完全一致的斷言。

## 最佳實踐 {#best-practices}

- **對於任何涉及多個模組的測試，請使用 `createTestModule`（或 `TestApplication`）** —— 它會接線真實的 DI，並透過 `cleanup()` 乾淨地釋放資源。
- **在邊界處進行覆寫**，而非在中間層。應覆寫 mailer（外部邊界），不要覆寫內部服務。
- **選擇合適的資料庫輔助工具：** 若需要快速的 SQLite 測試，請使用 `createTestDatabase({ forceSqlite: true })` 或 `withTestDatabase`；當行為依賴真實 Postgres 語意（如 RLS、諮詢鎖（advisory lock）、jsonb）時，請搭配 `TEST_POSTGRES_URL` 使用 `DatabaseTestingModule.forTest`，或使用 `DatabaseTestManager.createPostgresContainer`。
- 使用 **`waitForEvents` / `createEventSpy`** 進行事件斷言；避免使用 `setTimeout`。
- **使用 `assertRejects`（`@omnitron-dev/testing/helpers`）或 `assertThrows`（`@omnitron-dev/testing/titan`）** 取代 `try/catch + expect.fail` —— 更具可讀性且能擷取更多資訊。

## 反模式 {#anti-patterns}

- **以休眠等待 Promise 解析。** 請使用 `flushPromises`、`waitFor` 或 `waitForCondition`。
- **跨測試共用 `Application`** 卻未妥善重設。這會導致變動過的 DI 狀態洩漏。
- **在單元測試中使用真實網路。** 請使用模擬物件（mock）；將真實網路保留給整合測試與 E2E 測試。
- **依賴執行順序的測試。** Vitest 會並行執行測試；依賴順序的測試日後必定會成為不穩定測試（flake）。

## 延伸閱讀 {#see-also}

- [測試概覽](./index.md) —— 測試金字塔與各工具的適用時機
- [整合模式](./integration.md) —— `createTestModule` 與資料庫實用範例
- [跨執行時期測試](./cross-runtime.md) —— Node + Bun + Deno
- [React 元件測試](./react.md) —— `TestNetronProvider` 使用模式
- [common — Promise 輔助工具](../utilities/common.md#promise-helpers) —— `testing` 所建構於其上的基礎元件
