---
sidebar_position: 2
id: "zh-tw/testing/testing-package"
slug: "/zh-tw/docs/testing/testing-package"
title: "@omnitron-dev/testing 測試套件"
description: "跨執行時期測試公用程式 — 非同步輔助函式、執行時期轉接器與模擬型別。"
locale: "zh-tw"
canonicalId: "testing/testing-package"
canonicalSha256: "fda1b588551c96f8"
---

# @omnitron-dev/testing 測試套件 {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

跨執行時期測試輔助工具。同一份測試程式碼可在 **Vitest**（Node）、**`bun:test`**（Bun 上的 `bun test`）以及 **Deno test** 上執行。提供型別化的模擬（mock）基礎元件、非同步輔助函式、執行時期偵測，以及 Titan 專用的測試銜接工具。

已依據 `packages/testing/src/` 驗證。

## 套件內容 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — 測試用的 Promise、計時器與事件輔助函式
- `docker/` — 在測試中啟動 Postgres / Redis 的輔助函式
- `helpers/` — 通用測試輔助函式
- `performance/` — 基準測試與延遲公用程式
- `runtime/` — 執行時期轉接器（Node/Vitest、Bun、Deno）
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

針對 `describe`、`it`、`test`、`expect`、四個生命週期掛鉤（hook）以及核心 `vi` 模擬功能（`fn`、`spyOn`、`isMockFunction` 與計時器方法），同一條測試程式碼路徑無需修改即可在 Node（透過 Vitest）、Bun（透過 `bun:test`）和 Deno（透過 `Deno.test`）上執行——這由本套件跨三個執行時期的轉接器介面測試來確保。（進階且僅限 Vitest 的 API，例如模組模擬，則仍為 Node/Vitest 專用。）

**模擬計時器（Fake timers）注意事項：** `adapter.fakeTimers` / `adapter.vi` 可在 Node/Vitest 和 Deno（`FakeTime`）上運作，但在 **Bun** 上會委派給 `timerUtils`，並在 `v0.4.51` 中作為靜默的無操作（no-op）處理。此外也請注意，`supportsFakeTimers()` / `skipIfNoFakeTimers()` 以及根目錄輔助函式 `timerUtils`、`setupFakeTimers`、`teardownFakeTimers`、`advanceTimersByTime` 和 `clearAllTimers` 僅會偵測／運作於 Node/Vitest（在 Bun 和 Deno 上皆會回傳 `false`/`true`/無操作）。根目錄的執行時期匯出亦包含 `isNode`、`isBun`、`isDeno`、`isVitest`、`normalizeGlobalChecks`、`expectAsync`、`sleep`，以及直接轉接器子路徑 `./runtime/vitest`、`./runtime/node`、`./runtime/bun` 和 `./runtime/deno`。

## 型別化模擬函式 {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

在跨 Node、Bun 與 Deno 進行可攜的最後一次呼叫斷言時，建議優先使用 `mock.calls.at(-1)`。請注意，匯出的 `MockFunction<T>` 介面將 `mock.lastCall` 型別定義為函式（`() => Parameters<T> | undefined`，以符合 Deno 轉接器），而 Vitest 的 `vi.fn()` 則將 `mock.lastCall` 公開為陣列屬性（`Parameters<T> | undefined`），因此直接將 `vi.fn()` 指派給 `MockFunction<T>` 或呼叫 `mock.lastCall()` 在 Vitest 上會失敗。

## 非同步輔助函式 — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

同時也會從套件根目錄重新匯出。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

輪詢直到條件述詞為真，或在逾時截止時拋出錯誤：

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

預設值：逾時 5 秒、間隔 50 毫秒、訊息為 `'Condition not met'`。`waitForCondition(fn, timeout, interval)` 是使用位置參數的相同檢查函式。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

同時等待事件發射器上的多個事件，並依請求的順序解析回傳其酬載（且在逾時或註冊失敗時，透過 `finally` 中的 `EventListenerTracker` 清除所有計時器與剩餘的監聽器）：

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` 與 `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` 會記錄單一事件的每一次酬載，並回傳 `{ events, clear }`。`EventCollector` 則對多個事件執行相同操作並額外提供斷言方法：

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

註冊監聽器並在單次呼叫中將其全部移除——測試套件發生記憶體洩漏的常見原因，往往就是無人解除掛載的監聽器：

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

`RetryOptions` 的型別為 `{ retries?, delay?, backoff?, onRetry? }`。`retries` 預設為 3，因此傳入未識別的鍵值仍會執行三次，看起來彷彿正常運作——本文件先前曾記載 `{ attempts: 3 }`，但該屬性完全不會被讀取。

`onRetry(error, attempt)` 會在每次重試之間觸發；當不穩定的測試需要說明「為何」重試、而不僅僅是顯示通過時，這正是該使用的掛鉤。

### `createDeferred()` / `defer()` — 從外部解析的 Promise {#createdeferred--defer--a-promise-resolved-from-outside}

同一概念的兩種形式，差異在於你所取得的回傳物件：

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` 回傳純粹的 `Deferred<T>`——即 `{ promise, resolve, reject }`，沒有類別包裝。`createDeferred()` 則回傳 `DeferredPromise<T>`，僅多了一項功能：`isSettled` 讀取器（getter）。

這就是全部的差異，而這點值得明確說明，因為直覺上的猜測往往是錯的。「兩者」都會忽略第二次的 `resolve`——這是標準的 Promise 語意，並非該類別額外增添的行為。該類別真正增加的能力，是在不 `await` 的情況下「詢問」該 Promise 是否已經定案（settled），這在測試必須斷言某件事「尚未」發生時非常有用。

除非你需要回答該問題，否則請使用 `defer()`。

當測試必須等待回呼發出訊號的某件事時，兩者都是正確的選擇；但當某個條件只需透過輪詢即可確認時，兩者都不適用——此時應使用為此而生的 `waitFor`，且若事件從未到達也不會留下懸而未決的 Promise。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

收集單一事件的發射紀錄，直到 `condition(events)` 回傳 true，接著將這些事件解析回傳。上方的 `waitForEvents` 是等待「每個」具名事件各發生一次；而此函式則是等待「單一」事件發生直到滿足條件為止。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

以確定性方式推進時間，取代實際等待休眠（提供 `install()`、`restore()`、`tick(ms)`、`getCurrentTime()`、`getPendingCount()`、`clearAll()`、`reset()`；請注意 `setInterval` 是透過遞迴呼叫 `setTimeout` 來模擬的）。

## 錯誤類別 — `errors.ts` {#errors--errorsts}

本套件匯出專屬的錯誤類別：

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` 由等待、逾時與事件輔助函式拋出；`NotFoundError` 由 `PerfTimer.measure` 拋出；而 `RetryError` 則是供使用端使用的匯出錯誤類別（`retry()` 會直接重新拋出 `fn` 最後一次拋出的原始錯誤，而非將其包裝成 `RetryError`）。

若要斷言某次呼叫會拒絕（reject），請使用 `@omnitron-dev/testing/helpers` 中的 `assertRejects`：

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), Error);
```

請務必傳入預期的字串、RegExp 或標準 `ErrorConstructor`（`typeof Error`，例如 `Error`、`TypeError`）作為第二個引數（省略 `expectedError` 在 `v0.4.51` 中存在一個錯誤，會導致已解析 Promise 的斷言錯誤被捕獲並吞沒；對於具備非標準建構函式參數的自訂 `Error` 子類別，例如 `NotFoundError`，請改用 `await expect(...).rejects.toBeInstanceOf(NotFoundError)`）。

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

針對窮舉式狀態機測試，`verifyFiniteTraces(model, subject, bounds)` 會依據 `FiniteTraceModel` 探索有界的操作軌跡（`readTraceBounds()` 會讀取環境邊界），而 `recordTraceReceipt(report)` 則會寫入一份可驗證的軌跡收據。

## Titan 專屬黏合工具 — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

使用純 Nexus `IModule` 物件、提供者（providers）及模擬物件建置 `TestContainer`，以進行快速的容器層級單元測試：

```typescript
import { createModule } from '@omnitron-dev/titan/nexus';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';

const UsersNexusModule = createModule({
  name: 'UsersModule',
  providers: [UsersService],
});

describe('users service', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `modules` expects plain Nexus `IModule` objects (with own `name` and
    // `providers` properties, such as `createModule(...)`), NOT `@Module`-decorated
    // class instances (`new AppModule()`) or `DynamicModule` objects without `.name`.
    mod = createTestModule({
      modules: [UsersNexusModule],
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

:::warning{title="`v0.4.51` 中的 `createTestModule` 與 `TestModule.createApplication()`"}
- `createTestModule({ modules })` 會直接呼叫 `Container.loadModule`，該方法僅讀取物件本身的 `module.name` / `module.providers` / `module.imports` 欄位，並會忽略 `@Module(...)` 裝飾器中繼資料。為受 `@Module` 裝飾的類別傳入 `new AppModule()` 將會註冊零個提供者；而傳入沒有 `.name` 的 `DynamicModule` 描述子（例如 `DatabaseTestingModule.forTest(...)` 或 `TitanDatabaseModule.forRoot(...)`）則會無法通過 TypeScript 檢查，並在執行時期擲出 `Circular module dependency detected: undefined -> undefined`。請透過 `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`（或 `new Application(...)` 搭配 `app.registerModule(...)` 與 `app.register(..., { override: true })`）來載入 `@Module` 類別與 `DynamicModule`。
- `TestModule.createApplication()` **不會**啟動應用程式，且在 `v0.4.51` 中它會嘗試重新指派 `Application` 僅具 getter 的 `container` 屬性（在 ESM 嚴格模式下會引發 `TypeError`）。請將 `createTestModule` 保留用於透過 `mod.getContainer()` 進行的容器層級測試。
:::

`testModule()` 提供相同的功能，並採用流暢建置器（fluent builder）介面（`withModule`、`withProvider`、`withMock`、`withConfig`、`withAutoMock`）：

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

當您需要存取 Application 本身時可用的較輕量包裝器（亦公開了 `TestApplication.create(rootModule, options?)`、`has()`、`getApplication()`、`getContainer()`、`addCleanup()`、`spyOn()` 與 `mock()`）：

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

請注意 `TestApplication` 在 `v0.4.51` 中的兩項注意事項：`bootstrap()` 會傳入 `gracefulShutdown: false`（`Application` 會忽略此選項並改用 `disableGracefulShutdown` / `processHandlers`），而 `override()` 會存取不存在的 `container.bindings` map（引發 `TypeError`）；若要乾淨地覆寫模組提供者，請在呼叫 `app.start()` 之前使用 `new Application({ processHandlers: false, disableGracefulShutdown: true })` 搭配 `app.registerModule(...)` 與 `app.register(token, def, { override: true })`。

### 測試資料（Fixtures） {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData` 與 `TestTiming` 是針對常見資料結構預先建置的測試資料 — 請參閱 `packages/testing/src/titan/test-fixtures.ts`。

### 資料庫測試、模擬物件與測試框架 {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` 亦匯出了用於資料庫、核心服務模擬物件、程序管理員測試套件及 DI 容器檢查的高階輔助工具：

| 領域 | 匯出項目 |
| --- | --- |
| **資料庫測試** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **服務模擬物件** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis 測試資料** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **程序管理員** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI 測試框架與斷言** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |
| **Nexus DI 與容器工具** | `createNexusTestContainer`, `createNexusTestModule`, `NexusTestModule`, `NexusTestModuleBuilder`, `MockProviderDI`, `createMockProvider`, `createAutoMockProvider`, `CallCountExpectation`, `CallArgumentsExpectation`, `NeverCalledExpectation`, `SnapshotContainer`, `IsolatedContainer`, `createTestProvider`, `createTestFactoryProvider`, `createTestClassProvider`, `createTestToken`, `verifyContainerState`, `cleanupTest`, `createTestSuite`, `registerModuleProviders`, `registerProvider`, `createSimpleTestContainer`, `resolveFromModule`, `hasProvider`, `getModuleTokens`, `MockContainer` |

:::note{title="與 `@omnitron-dev/testing/async` 的名稱衝突"}
`@omnitron-dev/testing/titan` 會重新匯出 Nexus 本身的 `waitFor(condition, timeout?, interval?)`（採用位置參數，擲出一般 `Error`）與 `createDeferred()`（不包含 `isSettled` 的一般 `{ promise, resolve, reject }`），這與從 `@omnitron-dev/testing` 及 `@omnitron-dev/testing/async` 匯出的基於 `WaitOptions` 的 `waitFor` 與傳回 `DeferredPromise` 的 `createDeferred` 不同。
:::

如需 `DatabaseTestingModule.forTest` 與 `withTestDatabase` 的具體範例，請參閱[整合模式](./integration.md#database-integration)。

## Docker 輔助工具 — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

當整合測試需要真實服務時，請使用資料庫與 Redis 輔助工具。每個工廠函式都會傳回一個包含其指派連接埠與 `cleanup()` 方法的 `DockerContainer`。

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

使用 `port: 'auto'` 時，可從 `container.ports.get(6379)` 讀取指派的 loopback 連接埠。PostgreSQL 與 MySQL 就緒探測會使用 TCP，因此暫時性的初始化 socket 不會將資料庫標記為就緒。若自訂 `waitFor` 同時指定了 `port` 與 `healthcheck`，則會等待兩項條件皆滿足。

請為平行測試選擇不同的名稱。名稱衝突會在輔助工具接觸到現有容器之前失敗。清理作業會針對管理員所建立的 Docker ID 執行。您可以依名稱將測試附加至現有網路，該網路仍歸其擁有者所有。

在 Omnitron 儲存庫中，`pnpm test:ci` 會啟動專用的 Compose 專案、執行工作區測試套件，並移除該專案的測試資源。啟動、測試套件執行或卸除（teardown）失敗都會傳回非零的結束狀態碼。在同一主機上執行兩個測試套件時，請依照根目錄 Compose 檔案中的說明指派不同的測試連接埠。

`RedisTestManager` 亦能建置多節點拓撲 — `createRedisCluster()`、`createRedisSentinel()`，以及受管生命週期輔助函式 `withRedis`、`withRedisCluster`、`withRedisSentinel` — 而 `DatabaseTestManager` 則額外提供 `createMySQLContainer`、`createMariaDBContainer`、`withPostgres` 與 `withMySQL`，`DockerTestManager`（`withContainer` 等）則是它們共用的底層驅動程式。

對於容器指令，請傳入陣列以保留字面引數，包含空字串：`command: ['redis-server', '--save', '']`。傳入字串將會刻意透過 `sh -c` 執行；切勿將不受信任的值插值至該形式中。Docker 啟動會以非同步方式執行，使單一節點不會阻塞其他節點的就緒檢查。若叢集建立失敗，輔助工具會等待所有已嘗試建立的節點完成、清理所有傳回的節點，並移除其自身的網路。啟動失敗與清理失敗會一併呈現。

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

在多次重複執行中計算百分位數才是這裡真正有用的評估方式：將單次的 wall-clock 測量結果與固定的毫秒上限比較，測量的往往是機器效能而非程式碼本身。`MemoryLeakDetector`（`measure()`、`hasLeak(threshold?)`、`getTrend()`、`reset()`）會追蹤多次迭代之間的堆積（heap）增長（請搭配 `--expose-gc` 執行 Node 以獲得準確讀數）。

## 環境變數輔助工具 — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

測試堆疊的共用端點。這些連接埠刻意與預設值不同，以防止測試執行連線到開發人員自己的 Redis 或 Postgres：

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

每個值皆可透過對應的環境變數覆寫（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_HOST`、`TEST_POSTGRES_PORT`、`TEST_POSTGRES_USER`、`TEST_POSTGRES_PASSWORD`、`TEST_POSTGRES_DB` — 每一項亦以常數形式從 `@omnitron-dev/testing/env` 匯出）。

請在資料庫測試中使用共用的 `TEST_POSTGRES_URL`，而非重複寫死固定連接埠。明確設定的 `TEST_POSTGRES_URL` 具有最高優先權；既有的 `TEST_DATABASE_URL` CI 變數仍受共用解析器支援。`testPostgresUrl(name)` 僅會變更資料庫名稱，並保留所選的伺服器、憑證與查詢選項。當該測試服務無法使用時，Omnitron 的 PostgreSQL 整合探測會使 CI 失敗；本機執行則會將受影響的測試套件回報為已略過，並說明如何啟動測試基礎設施。

工作區測試使用 Turbo 的嚴格環境模式。已宣告的 `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME` 與 `USE_MOCK_REDIS` 設定會傳遞至測試程序，並影響其快取鍵值。Docker 連線設定與暫存目錄則會明確傳遞。因此，自訂的測試連接埠在單一套件測試與完整工作區指令中都會選取相同的端點。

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

> **`loadRuntimeAdapter()` 注意事項：** Node 執行時期轉接器會讀取 `global.describe`、`global.test`、`global.it`、`global.expect` 與 `global.vi`。呼叫 `loadRuntimeAdapter()` 的測試套件必須在其 Vitest 設定中啟用 `globals: true`（或在僅限 Node 的測試套件中使用明確的 Vitest 匯入）。

當測試啟用 globals 時，請在 TypeScript 設定中宣告 `"types": ["node", "vitest/globals"]`。套件解析同時支援提升（hoisted）與隔離（isolated）的相依性配置；明確引用 `node_modules/vitest/globals.d.ts` 會假設單一的配置方式。Omnitron 透過 `tsconfig.vitest.json` 共用這些選項。請將測試的 `tsBuildInfoFile` 與建置快取分開，以免增量檢查重複使用來自不同檔案集合的診斷資訊。

## 跨執行時期測試 — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

使用以下指令執行：

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

同一份原始碼、三種執行時期、完全一致的斷言。

## 最佳實踐 {#best-practices}

- **對於任何涉及多個模組的測試，請使用 `createTestModule`（或 `TestApplication`）** — 它會連接真實的 DI 並透過 `cleanup()` 乾淨地卸除資源。
- **在邊界處進行覆寫**，而非在中間層。請覆寫郵件寄送器（外部邊界），不要覆寫內部服務。
- **選擇合適的資料庫輔助工具：** 需要快速的 SQLite 測試時使用 `createTestDatabase({ forceSqlite: true })` 或 `withTestDatabase`；當行為取決於真實的 Postgres 語意（RLS、諮詢鎖（advisory locks）、jsonb）時，請針對 `TEST_POSTGRES_URL` 使用 `DatabaseTestingModule.forTest` 或使用 `DatabaseTestManager.createPostgresContainer`。
- **使用 `waitForEvents` / `createEventSpy`** 進行事件斷言；避免使用 `setTimeout`。
- **使用 `assertRejects`（`@omnitron-dev/testing/helpers`）或 `assertThrows`（`@omnitron-dev/testing/titan`）**，而非 `try/catch + expect.fail` — 可讀性更高，且能擷取更多資訊。

## 反模式 {#anti-patterns}

- **使用休眠（sleep）等待 Promise 解析。** 請改用 `flushPromises`、`waitFor` 或 `waitForCondition`。
- **在測試之間共用 `Application`** 而未適當重設。受到變更的 DI 狀態將會洩漏。
- **在單元測試中使用真實網路。** 請使用模擬物件；將真實網路保留給整合測試與端對端（E2E）測試。
- **相依於執行順序的測試。** Vitest 會平行執行測試；相依於順序的測試將成為未來不穩定（flaky）的來源。

## 延伸閱讀 {#see-also}

- [測試概觀](./index.md) — 測試金字塔與各項工具的適用時機
- [整合模式](./integration.md) — `createTestModule` 與資料庫實作配方
- [跨執行時期測試](./cross-runtime.md) — Node + Bun + Deno
- [React 元件測試](./react.md) — `TestNetronProvider` 模式
- [common — Promise 輔助工具](../utilities/common.md#promise-helpers) — `testing` 所建構於其上的基礎元件
