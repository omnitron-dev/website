---
sidebar_position: 2
id: "zh-tw/testing/testing-package"
slug: "/zh-tw/docs/testing/testing-package"
title: "@omnitron-dev/testing 測試套件"
description: "跨執行時期測試公用程式 — 非同步輔助函式、執行時期配接器、模擬型別。"
locale: "zh-tw"
canonicalId: "testing/testing-package"
canonicalSha256: "06c08da1d0dd730b"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

跨執行時期的測試輔助工具。同一份測試原始碼可在
**Vitest**（Node）、**`bun:test`**（Bun 上的 `bun test`）與 **Deno test** 上執行。
提供具型別的模擬（mock）基礎元件、非同步輔助函式、執行時期偵測以及
Titan 專用的測試銜接工具。

已依據 `packages/testing/src/` 驗證。

## 套件內容 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — 測試用的 Promise、計時器與事件輔助函式
- `docker/` — 在測試中啟動 Postgres / Redis 的輔助函式
- `helpers/` — 通用測試輔助函式
- `performance/` — 基準測試與延遲量測工具程式
- `runtime/` — 執行時期配接器（Node/Vitest、Bun、Deno）
- `titan/` — Titan 專用測試工具程式（Application、DI 覆寫）
- `env.ts` — 測試環境輔助函式
- `errors.ts` — 錯誤比對輔助函式
- `globals.d.ts` — Vitest / Jest 全域變數宣告（無需匯入）
:::

## 執行時期偵測 {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

針對 `describe`、`it`、`test`、`expect`、四個生命週期鉤子（hook）以及核心 `vi` 模擬功能（`fn`、`spyOn`、
`isMockFunction` 與計時器方法），同一套測試程式碼路徑無需修改即可在 Node（透過 Vitest）、Bun（透過
`bun:test`）與 Deno（透過 `Deno.test`）上執行——這由本套件跨三個執行時期的配接器介面測試加以確保。（進階的 Vitest 限定 API，例如模組模擬，則仍為 Node/Vitest 專用。）

**虛擬計時器注意事項：** `fakeTimers` 可在 Node/Vitest 與 Deno（`FakeTime`）上運作，但在 **Bun** 上，`fakeTimers` 會委派給 `timerUtils`，並在
`v0.4.48` 中以靜默無操作（no-op）的方式處理（請檢查 `supportsFakeTimers()` /
`skipIfNoFakeTimers()`）。根目錄的執行時期匯出亦包含 `isNode`、`isBun`、
`isDeno`、`isVitest`、`normalizeGlobalChecks`、`expectAsync`、`sleep`、
`timerUtils`、`setupFakeTimers`、`teardownFakeTimers`、`advanceTimersByTime`、
`clearAllTimers`，以及直接的配接器子路徑 `./runtime/vitest`、
`./runtime/node`、`./runtime/bun` 與 `./runtime/deno`。

## 具型別的模擬函式 {#typed-mock-function}

```typescript
import { vi } from 'vitest';

const fetchMock = vi.fn<typeof fetch>();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.calls.at(-1)).toEqual(['/api/foo']);
```

若要在 Node、Bun 與 Deno 之間進行可攜式的最後一次呼叫斷言，建議優先使用 `mock.calls.at(-1)`。請注意，匯出的 `MockFunction<T>` 介面將
`mock.lastCall` 型別定義為函式（`() => Parameters<T> | undefined`，與
Deno 配接器一致），而 Vitest 的 `vi.fn()` 則將 `mock.lastCall` 公開為陣列屬性（`Parameters<T> | undefined`），因此直接將 `vi.fn()` 指派給
`MockFunction<T>` 或呼叫 `mock.lastCall()` 在 Vitest 上將會失敗。

## 非同步輔助函式 — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

亦從套件根目錄重新匯出。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

輪詢直到條件述詞為真，或在逾時期限到達時擲出錯誤：

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

預設值：逾時 5 秒、間隔 50 毫秒、訊息為 `'Condition not met'`。
`waitForCondition(fn, timeout, interval)` 則是以位置參數傳遞的相同檢查函式。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

同時在事件發射器上等待多個事件，並依請求順序解析為其酬載（payload）（且在逾時或註冊失敗時，透過 `finally` 中的 `EventListenerTracker` 清除所有計時器與剩餘的監聽器）：

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` 與 `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` 會記錄單一事件的每次酬載並回傳
`{ events, clear }`。`EventCollector` 則針對多個事件執行相同操作並提供斷言方法：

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

註冊監聽器並於單次呼叫中全部移除——測試套件發生資源洩漏的常見原因，就是有未解除掛載的監聽器：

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

`RetryOptions` 的型別為 `{ retries?, delay?, backoff?, onRetry? }`。`retries`
預設為 3，因此即使傳入了無法辨識的鍵值，呼叫仍會執行三次並看似正常運作——本文件先前曾記載
`{ attempts: 3 }`，但該屬性完全不會被讀取。

`onRetry(error, attempt)` 會在重試嘗試之間觸發；當不穩定的測試需要記錄「為何」重試，而不僅是呈現最終通過時，即可使用此鉤子。

### `createDeferred()` / `defer()` — 從外部解析的 Promise {#createdeferred--defer--a-promise-resolved-from-outside}

同一概念的兩種形式，差別在於回傳的物件型態：

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` 會回傳純粹的 `Deferred<T>`——僅包含 `{ promise, resolve, reject }`，不含類別包裝。`createDeferred()` 則回傳 `DeferredPromise<T>`，僅額外增加一個項目：
`isSettled` 讀取器（getter）。

這就是兩者全部的差異，而這一點值得直白說明，因為一般人直覺猜測的原因往往是錯的。重複呼叫第二次 `resolve` 時，「兩者」都會忽略它——這是標準的
Promise 語意，並非該類別新增的功能。這個類別真正新增的能力，是讓您無需等待即可「查詢」該 Promise 是否已底定（settled）；當測試必須斷言某件事「尚未」發生時，就需要這項功能。

除非您需要查詢該狀態，否則請使用 `defer()`。

當測試必須等待回呼（callback）發出訊號時，兩者都是正確的選擇；但當條件可以直接透過輪詢檢查時，兩者反而是錯誤的選擇——這時應使用 `waitFor`，即使事件始終未抵達，也不會留下懸置的 Promise。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

收集單一事件的觸發結果，直到 `condition(events)` 回傳 true 後將其解析回傳。上方的 `waitForEvents` 會等待「每個」指定事件各觸發一次；此函式則是等待「單一」事件觸發，直到次數滿足條件要求為止。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

以確定性的方式推進時間，取代實際等待休眠（提供 `install()`、
`restore()`、`tick(ms)`、`getCurrentTime()`、`getPendingCount()`、`clearAll()`、
`reset()`；請注意，`setInterval` 是透過遞迴呼叫 `setTimeout` 模擬實作）。

## 錯誤類別 — `errors.ts` {#errors--errorsts}

本套件匯出自有的錯誤類別：

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

`TimeoutError` 會由等待、逾時與事件輔助函式擲出；
`NotFoundError` 會由 `PerfTimer.measure` 擲出；而 `RetryError` 則是匯出供取用者使用的錯誤類別（`retry()` 會直接重新擲出 `fn` 最後擲出的原始錯誤，而非將其包裝為 `RetryError`）。

若要斷言呼叫會遭到拒絕（reject），請使用來自
`@omnitron-dev/testing/helpers` 的 `assertRejects`：

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

請務必傳入預期的字串、正規表示式（RegExp）或錯誤建構函式作為第二個參數（在 `v0.4.48` 中存在一個缺陷：若省略 `expectedError`，已解析 Promise 所產生的斷言錯誤會被攔截並靜默吞掉）。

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

針對窮舉式狀態機測試，`verifyFiniteTraces(model, subject, bounds)`
會依據 `FiniteTraceModel` 探索有界限的操作軌跡（`readTraceBounds()` 可讀取環境邊界設定），而 `recordTraceReceipt(report)` 則會寫入可驗證的軌跡回執。

## Titan 專用黏合層 — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

使用純粹的 Nexus `IModule` 物件、提供者與模擬物件建置 `TestContainer`，以進行快速的容器層級單元測試：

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

:::warning{title="`v0.4.48` 中的 `createTestModule` 與 `TestModule.createApplication()`"}
- `createTestModule({ modules })` 會直接呼叫 `Container.loadModule`，該方法僅讀取自身的 `module.name` / `module.providers` / `module.imports` 欄位，並忽略 `@Module(...)` 裝飾器中繼資料。為受 `@Module` 裝飾的類別傳入 `new AppModule()` 時會註冊零個提供者，而傳入不含 `.name` 的 `DynamicModule` 描述子（例如 `DatabaseTestingModule.forTest(...)` 或 `TitanDatabaseModule.forRoot(...)`）則會導致 TypeScript 檢查失敗，並在執行時期拋出 `Circular module dependency detected: undefined -> undefined`。請透過 `Application.create({ modules: [...], processHandlers: false, disableGracefulShutdown: true })`（或 `new Application(...)` + `app.registerModule(...)` + `app.register(..., { override: true })`）來載入 `@Module` 類別與 `DynamicModule`。
- `TestModule.createApplication()` **不會**啟動應用程式，且在 `v0.4.48` 中它會嘗試重新指派 `Application` 僅具 getter 的 `container` 屬性（在 ESM 嚴格模式下會引發 `TypeError`）。請將 `createTestModule` 保留用於透過 `mod.getContainer()` 進行的容器層級測試。
:::

`testModule()` 的作用相同，但提供流暢建置器（fluent builder）介面（`withModule`、`withProvider`、`withMock`、`withConfig`、`withAutoMock`）：

```typescript
const mod = testModule()
  .withModule(UsersNexusModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

當您需要直接操作 Application 本身時，這是一個更輕薄的包裝層（同時公開 `TestApplication.create(rootModule, options?)`、`has()`、`getApplication()`、`getContainer()`、`addCleanup()`、`spyOn()` 與 `mock()`）：

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

請注意 `TestApplication` 在 `v0.4.48` 中的兩個注意事項：`bootstrap()` 會傳遞 `gracefulShutdown: false`（`Application` 會忽略該參數，改採 `disableGracefulShutdown` / `processHandlers`），且 `override()` 會存取不存在的 `container.bindings` 映射（引發 `TypeError`）；若要乾淨地覆寫模組提供者，請在 `app.start()` 之前使用 `new Application({ processHandlers: false, disableGracefulShutdown: true })` 搭配 `app.registerModule(...)` 與 `app.register(token, def, { override: true })`。

### 測試固定資料（Fixtures） {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData` 與 `TestTiming` 是針對常見資料結構預先備妥的測試固定資料——請參閱 `packages/testing/src/titan/test-fixtures.ts`。

### 資料庫測試、模擬物件與測試架構 {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` 亦匯出適用於資料庫、核心服務模擬、程序管理器測試套件與 DI 容器檢查的高階輔助函式：

| 領域 | 匯出項目 |
| --- | --- |
| **資料庫測試** | `DatabaseTestingModule`（`forTest`、`createIsolatedModule`）、`DatabaseTestingService`、`DATABASE_TESTING_SERVICE`、`createTestDatabase`、`withTestDatabase`、`createTestDatabaseConfigs`、`cleanupTestDatabaseConfigs`、`getRecommendedTestDatabase`、`isDockerAvailable` |
| **服務模擬** | `createMockLogger`、`createMockConfigService`、`createMockRedisManager`、`createMockRedisClient`、`createMockSchedulerService`、`createMockEventBus` |
| **Redis 測試固定資料** | `createRedisTestFixture`、`cleanupRedisTestFixture`、`waitForRedis`、`createMockRedis`、`resolveTestRedisEndpoint`、`RedisPerformanceTester` |
| **程序管理器** | `TestProcessManager`、`createTestProcessManager`、`MockProcessSpawner`、`AdvancedMockProcessSpawner`、`SimpleMockProcessSpawner`、`MockWorker`、`MockNetronClient`、`MockWorkerHandle` |
| **DI 測試架構與斷言** | `TestContainer`、`createTestContainer`、`createIsolatedTestContainer`、`TestHarness`、`createTestHarness`、`MockProvider`、`SpyProvider`、`StubProvider`、`assertThrows`、`expectResolution`、`expectRejection`、`expectDependency`、`expectLifecycle` |
| **Nexus DI 與容器公用程式** | `createNexusTestContainer`、`createNexusTestModule`、`NexusTestModule`、`NexusTestModuleBuilder`、`MockProviderDI`、`createMockProvider`、`createAutoMockProvider`、`CallCountExpectation`、`CallArgumentsExpectation`、`NeverCalledExpectation`、`SnapshotContainer`、`IsolatedContainer`、`createTestProvider`、`createTestFactoryProvider`、`createTestClassProvider`、`createTestToken`、`verifyContainerState`、`cleanupTest`、`createTestSuite`、`registerModuleProviders`、`registerProvider`、`createSimpleTestContainer`、`resolveFromModule`、`hasProvider`、`getModuleTokens`、`MockContainer` |

:::note{title="與 `@omnitron-dev/testing/async` 的名稱衝突"}
`@omnitron-dev/testing/titan` 重新匯出了 Nexus 自有的 `waitFor(condition, timeout?, interval?)`（位置引數，拋出一般 `Error`）與 `createDeferred()`（單純的 `{ promise, resolve, reject }`，不含 `isSettled`），這與從 `@omnitron-dev/testing` 及 `@omnitron-dev/testing/async` 匯出、基於 `WaitOptions` 的 `waitFor` 與回傳 `DeferredPromise` 的 `createDeferred` 有所不同。
:::

具體的 `DatabaseTestingModule.forTest` 與 `withTestDatabase` 範例請參閱[整合模式](./integration.md#database-integration)。

## Docker 輔助函式 — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

當整合測試需要真實服務時，請使用資料庫與 Redis 輔助函式。每個工廠函式都會回傳一個帶有已指派連接埠與 `cleanup()` 方法的 `DockerContainer`。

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

使用 `port: 'auto'` 時，請從 `container.ports.get(6379)` 讀取指派的迴路（loopback）連接埠。PostgreSQL 與 MySQL 的就緒探測會使用 TCP，因此暫時性的初始化 socket 不會誤將資料庫標記為就緒。同時指定 `port` 與 `healthcheck` 的自訂 `waitFor` 會等待兩項條件皆滿足。

平行測試請選用不同的名稱。名稱衝突會在輔助函式接觸到現有容器之前便失敗。清理作業會依管理器所建立的 Docker ID 執行。您可以依名稱將測試附加到現有網路，該網路仍由其擁有者管理。

在 Omnitron 儲存庫中，`pnpm test:ci` 會啟動專用的 Compose 專案、執行工作區測試套件，並移除該專案的測試資源。若啟動、測試套件或清除作業失敗，將回傳非零結束狀態。在同一主機上執行兩個測試套件時，請依照根目錄 Compose 檔案所述指派不同的測試連接埠。

`RedisTestManager` 亦能建置多節點拓撲——`createRedisCluster()`、`createRedisSentinel()`，以及具生命週期管理的輔助函式 `withRedis`、`withRedisCluster`、`withRedisSentinel`；而 `DatabaseTestManager` 另外提供 `createMySQLContainer`、`createMariaDBContainer`、`withPostgres` 與 `withMySQL`，`DockerTestManager`（`withContainer` 等）則是它們共用的底層驅動程式。

針對容器指令，請傳入陣列以保留字面引數（包含空字串）：`command: ['redis-server', '--save', '']`。傳入字串時會有意透過 `sh -c` 執行；切勿將未受信任的值插值代入該格式中。Docker 啟動會非同步執行，使單一節點不會阻塞另一節點的就緒檢查。若叢集建立失敗，輔助函式會等待所有嘗試建立的項目完成、清理所有回傳的節點，並移除其自身的網路。啟動與清理失敗會一併清楚呈現。

## 效能輔助函式 — `@omnitron-dev/testing/performance` {#performance-helpers--omnitron-devtestingperformance}

```typescript
import { PerfTimer, MemoryLeakDetector } from '@omnitron-dev/testing/performance';

const timer = new PerfTimer();
timer.mark('start');
await parse(LARGE_INPUT);
timer.mark('end');

expect(timer.measure('parse', 'start', 'end')).toBeLessThan(50);
// Repeated runs: timer.getAverage('parse'), timer.getPercentile('parse', 95)
```

此處較實用的指標是重複執行後的百分位數：將單次實際執行時間（wall-clock）測量值與固定毫秒上限比較，測出的往往是機器效能而非程式碼本身。`MemoryLeakDetector`（`measure()`、`hasLeak(threshold?)`、`getTrend()`、`reset()`）會追蹤跨疊代的堆積（heap）成長情形（請搭配 `--expose-gc` 執行 Node 以取得準確讀數）。

## 環境變數輔助函式 — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

測試堆疊的共用端點。連接埠刻意與預設值不同，避免測試執行連上開發人員自己的 Redis 或 Postgres：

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

每個值皆可透過對應的環境變數覆寫（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_HOST`、`TEST_POSTGRES_PORT`、`TEST_POSTGRES_USER`、`TEST_POSTGRES_PASSWORD`、`TEST_POSTGRES_DB`——每個名稱亦作為常數從 `@omnitron-dev/testing/env` 匯出）。

在資料庫測試中請使用共用的 `TEST_POSTGRES_URL`，而非重複寫死固定連接埠。明確指定的 `TEST_POSTGRES_URL` 具有優先權；共用的解析器仍支援既有的 `TEST_DATABASE_URL` CI 變數。`testPostgresUrl(name)` 僅變更資料庫名稱，並保留所選的伺服器、憑證與查詢選項。當該測試服務無法使用時，Omnitron 的 PostgreSQL 整合探測會讓 CI 失敗；本機執行則會將受影響的測試套件回報為略過，並說明如何啟動測試基礎設施。

工作區測試採用 Turbo 的嚴格環境模式。已宣告的 `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME` 與 `USE_MOCK_REDIS` 設定會傳遞至測試程序並影響其快取鍵（cache key）。Docker 連線設定與暫存目錄則會明確傳遞。因此，自訂測試連接埠在直接執行套件測試與執行完整工作區指令時，都會選用相同的端點。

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

> **`loadRuntimeAdapter()` 注意事項：** Node 執行時期轉接器會讀取 `global.describe`、`global.test`、`global.it`、`global.expect` 與 `global.vi`。呼叫 `loadRuntimeAdapter()` 的測試套件必須在 Vitest 設定中啟用 `globals: true`（或在僅限 Node 的測試套件中明確匯入 Vitest）。

當測試啟用 globals 時，請在 TypeScript 設定中宣告 `"types": ["node", "vitest/globals"]`。套件解析同時支援提升式（hoisted）與隔離式（isolated）相依套件配置；若明確引入 `node_modules/vitest/globals.d.ts` 則會假設僅有一種配置。Omnitron 透過 `tsconfig.vitest.json` 共用這些選項。請將測試的 `tsBuildInfoFile` 與建置快取分開存放，以免增量檢查重複使用來自不同檔案集合的診斷資訊。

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

同一份原始碼，三種執行時期，一致的斷言。

## 最佳實踐 {#best-practices}

- **任何涉及多個模組的測試，請使用 `createTestModule`（或 `TestApplication`）** — 它會接線真實的 DI 並透過 `cleanup()` 乾淨地清除資源。
- **在邊界處進行覆寫**，而非在中間層。應覆寫郵件寄送器（外部邊界），不要覆寫內部服務。
- **選擇合適的資料庫輔助函式：** 快速 SQLite 測試請使用 `createTestDatabase({ forceSqlite: true })` 或 `withTestDatabase`；當行為相依於真實 Postgres 語意（RLS、諮詢鎖、jsonb）時，請搭配 `TEST_POSTGRES_URL` 使用 `DatabaseTestingModule.forTest`，或使用 `DatabaseTestManager.createPostgresContainer`。
- **使用 `waitForEvents` / `createEventSpy`** 進行事件斷言；避免使用 `setTimeout`。
- **使用 `assertRejects`（`@omnitron-dev/testing/helpers`）或 `assertThrows`（`@omnitron-dev/testing/titan`）** 取代 `try/catch + expect.fail` — 具更佳可讀性並能擷取更多資訊。

## 反模式 {#anti-patterns}

- **以休眠等待 Promise 解析。** 請改用 `flushPromises`、`waitFor` 或 `waitForCondition`。
- **跨測試共用 `Application`** 卻未妥善重設。受變更的 DI 狀態會外洩。
- **在單元測試中使用真實網路。** 請使用模擬物件；真實網路應保留給整合測試與 E2E 測試。
- **相依於執行順序的測試。** Vitest 會平行執行測試；相依順序的測試未來必然成為不穩定測試（flake）。

## 延伸閱讀 {#see-also}

- [測試概覽](./index.md) — 測試金字塔與各項工具的適用時機
- [整合模式](./integration.md) — `createTestModule` 與資料庫測試配方
- [跨執行時期測試](./cross-runtime.md) — Node + Bun + Deno
- [React 元件測試](./react.md) — `TestNetronProvider` 模式
- [common — Promise 輔助函式](../utilities/common.md#promise-helpers) — `testing` 套件所建基於的基礎元件
