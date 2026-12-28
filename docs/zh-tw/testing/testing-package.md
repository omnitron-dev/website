---
sidebar_position: 2
id: "zh-tw/testing/testing-package"
slug: "/zh-tw/docs/testing/testing-package"
title: "@omnitron-dev/testing 套件"
description: "跨執行時期測試公用程式 — 非同步輔助函式、執行時期配接器、模擬類型。"
locale: "zh-tw"
canonicalId: "testing/testing-package"
canonicalSha256: "55742b6b4e59350c"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

跨執行時期測試輔助工具。相同的測試原始碼可同時執行於 **Vitest**（Node + Bun）與 **Deno test**。提供具型別的模擬基礎元件、非同步輔助函式、執行時期偵測，以及 Titan 專用的測試銜接工具。

已根據 `packages/testing/src/` 驗證。

## 內部結構 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — 用於測試的 Promise、計時器與事件輔助函式
- `docker/` — 在測試中啟動 Postgres / Redis 的輔助函式
- `helpers/` — 通用測試輔助函式
- `performance/` — 基準測試與延遲公用程式
- `runtime/` — 執行時期配接器（Node/Vitest、Bun、Deno）
- `titan/` — Titan 專用測試公用程式（Application、DI 覆寫）
- `env.ts` — 測試環境輔助函式
- `errors.ts` — 錯誤比對輔助函式
- `globals.d.ts` — Vitest / Jest 全域變數（無需匯入）
:::

## 執行時期偵測 {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

針對 `describe`、`it`、`test`、`expect`、四個生命週期勾點以及 `fakeTimers`，同一份測試程式碼路徑無須修改即可在 Node + Bun（透過 Vitest）與 Deno（透過 Deno 原生的 `Deno.test`）上執行 —— 若三個配接器之間出現差異，套件中的介面測試就會失敗。

**模擬（Mocking）是唯一的例外**：在 Node 與 Bun 上是 `vi`，在 Deno 上則是 `mockFn`。如果你的測試使用了模擬，該部分就無法以現有寫法直接跨平台移植。

## 具型別的模擬函式 {#typed-mock-function}

```typescript
import type { MockFunction } from '@omnitron-dev/testing';

const fetchMock: MockFunction<typeof fetch> = vi.fn();

fetchMock.mockResolvedValue(new Response('hello'));
await someCode(fetchMock);

expect(fetchMock).toHaveBeenCalledWith('/api/foo');
expect(fetchMock.mock.calls).toHaveLength(1);
expect(fetchMock.mock.lastCall()).toEqual(['/api/foo']);
```

`MockFunction<T>` 會保留 `T` 的型別，因此 `mock.calls[0]` 會是推導出的參數元組（tuple），而不是 `any[]`。

## 非同步輔助函式 — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

亦從套件根目錄重新匯出。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

輪詢直到述詞（predicate）為真，或在超過期限時擲出錯誤：

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

預設值：5 秒逾時、50 毫秒間隔、訊息 `'Condition not met'`。`waitForCondition(fn, timeout, interval)` 則是使用位置參數的相同檢查函式。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

在事件發射器上同時等待多個事件，並依照請求的順序解析並回傳其酬載（payload）：

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` 與 `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` 會記錄單一事件的每一次酬載，並回傳 `{ events, clear }`。`EventCollector` 則對多個事件執行相同操作並提供斷言功能：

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

註冊監聽器並在單一呼叫中將其全部移除 —— 導致測試套件記憶體洩漏的常見原因，正是忘記解除掛載的監聽器：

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

`RetryOptions` 的型別為 `{ retries?, delay?, backoff?, onRetry? }`。`retries` 預設為 3，因此傳入未識別的鍵名時仍會執行三次並看似正常運作 —— 本頁面先前曾記載過 `{ attempts: 3 }`，該屬性實際上完全不會被讀取。

`onRetry(error, attempt)` 會在每次重試之間觸發；當不穩定的測試需要說明**為何**重試而不只是回報通過時，這就是該使用的勾點。

### `createDeferred()` / `defer()` — 從外部解析的 Promise {#createdeferred--defer--a-promise-resolved-from-outside}

相同概念的兩種形式，差別在於回傳的物件：

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` 會回傳純粹的 `Deferred<T>` —— 即 `{ promise, resolve, reject }`，不含類別包裝。`createDeferred()` 則會回傳 `DeferredPromise<T>`，僅多出一項功能：`isSettled` getter。

這就是全部的差異，值得明確說明，因為直覺的猜測往往是錯的。**兩者**都會忽略第二次呼叫 `resolve` —— 那是標準的 Promise 語意，並非該類別額外提供的功能。該類別真正增加的是**查詢** Promise 是否已確定（settled）而不必 await 它，這在測試需要斷言「某事**尚未**發生」時非常有用。

除非你需要查詢該狀態，否則請使用 `defer()`。

當測試必須等待由回呼函式發出的訊號時，這兩者都是正確的選擇；但若只是單純輪詢某個條件，它們則是錯誤的選擇 —— 這類情況應使用 `waitFor`，如此在事件永遠不會抵達時才不會留下懸空未決的 Promise。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

持續收集單一事件的發射，直到 `condition(events)` 回傳 true 為止，然後將收集到的結果解析回傳。上述的 `waitForEvents` 是等待每個具名事件各發生一次；此函式則是依照條件要求收集單一事件的多次觸發。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

以確定性的方式推進時間，而非實際休眠等待。

## 錯誤類型 — `errors.ts` {#errors--errorsts}

本套件匯出了自有錯誤類型，由上述輔助函式擲出：

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

若要斷言某次呼叫會遭到拒絕（reject），請使用 `@omnitron-dev/testing/helpers` 提供的 `assertRejects`：

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

它接受字串、RegExp 或錯誤建構函式。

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

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

針對詳盡的狀態機測試，`verifyFiniteTraces(model, subject, bounds)` 會依據 `FiniteTraceModel` 探索有界的操作軌跡（`readTraceBounds()` 會讀取環境邊界），而 `recordTraceReceipt(report)` 則會寫入可驗證的軌跡收據。

## Titan 專用銜接工具 — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

建立包含你的模組、提供者（provider）與模擬物件的容器，並可從中建立 `Application`：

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

`resetMocks()`、`clearMocks()` 與 `restore()` 用於在測試之間管理模擬狀態；當測試需要完整生命週期時，`createApplication()` 會回傳一個已啟動的 `Application`。

`testModule()` 提供相同的功能，並採用流暢介面（fluent builder）風格：

```typescript
const mod = testModule()
  .withModule(new AppModule())
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

當你只需要 Application 本身時，可使用較輕量的包裝器：

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### 測試夾具 {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData` 與 `TestTiming` 是針對常見結構預先準備好的測試夾具 —— 詳見 `packages/testing/src/titan/test-fixtures.ts`。

### 資料庫測試、模擬與測試架構 {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` 亦匯出用於資料庫、核心服務模擬、程序管理員測試套件與 DI 容器檢查的高階輔助工具：

| 領域 | 匯出項目 |
| --- | --- |
| **資料庫測試** | `DatabaseTestingModule` (`forTest`, `createIsolatedModule`), `DatabaseTestingService`, `DATABASE_TESTING_SERVICE`, `createTestDatabase`, `withTestDatabase`, `createTestDatabaseConfigs`, `cleanupTestDatabaseConfigs`, `getRecommendedTestDatabase`, `isDockerAvailable` |
| **服務模擬** | `createMockLogger`, `createMockConfigService`, `createMockRedisManager`, `createMockRedisClient`, `createMockSchedulerService`, `createMockEventBus` |
| **Redis 測試夾具** | `createRedisTestFixture`, `cleanupRedisTestFixture`, `waitForRedis`, `createMockRedis`, `resolveTestRedisEndpoint`, `RedisPerformanceTester` |
| **程序管理員** | `TestProcessManager`, `createTestProcessManager`, `MockProcessSpawner`, `AdvancedMockProcessSpawner`, `SimpleMockProcessSpawner`, `MockWorker`, `MockNetronClient`, `MockWorkerHandle` |
| **DI 測試架構與斷言** | `TestContainer`, `createTestContainer`, `createIsolatedTestContainer`, `TestHarness`, `createTestHarness`, `MockProvider`, `SpyProvider`, `StubProvider`, `assertThrows`, `expectResolution`, `expectRejection`, `expectDependency`, `expectLifecycle` |

關於 `DatabaseTestingModule.forTest` 與 `withTestDatabase` 的具體範例，請參閱[整合模式](./integration.md#database-integration)。

## Docker 輔助函式 — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

當整合測試需要真實服務時，請使用資料庫與 Redis 輔助函式。每個工廠函式都會回傳一個帶有指派連接埠與 `cleanup()` 方法的 `DockerContainer`。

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

使用 `port: 'auto'` 時，請從 `container.ports.get(6379)` 讀取指派的迴圈位址連接埠。PostgreSQL 與 MySQL 的就緒探測使用 TCP，以避免暫時性的初始化 socket 誤將資料庫標記為就緒。同時指定 `port` 與 `healthcheck` 的自訂 `waitFor` 會等待兩個條件皆滿足。

平行執行的測試請選擇不同的名稱。名稱衝突會在輔助函式操作現有容器之前就失敗。清理作業會針對管理員所建立的 Docker ID 進行。你可以依名稱將測試附加到現有網路，該網路仍歸原擁有者管理。

在 Omnitron 儲存庫中，`pnpm test:ci` 會啟動專用的 Compose 專案、執行工作區測試套件，並移除該專案的測試資源。啟動、測試套件或清理若任一失敗，皆會回傳非零的結束狀態碼。在同一主機上執行兩個測試套件時，請依照根目錄 Compose 檔案中的說明指派不同的測試連接埠。

`RedisTestManager` 亦可建置多節點拓撲 —— `createRedisCluster()` 與 `createRedisSentinel()` —— 而 `DockerTestManager` 則是另外兩者底層使用的驅動程式。

針對容器指令，請傳入陣列以保留字面參數（包含空字串）：`command: ['redis-server', '--save', '']`。傳入字串會刻意透過 `sh -c` 執行；切勿將不受信任的值插值寫入該形式中。Docker 啟動以非同步方式執行，因此單一節點不會阻塞其他節點的就緒檢查。若叢集建立失敗，輔助函式會等待所有已嘗試建立的節點完成、清理所有已回傳的節點，並移除自行建立的網路。啟動失敗與清理失敗的資訊會同時保留顯示。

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

多次重複執行所計算出的百分位數才是這裡有用的指標：將單次實際耗時（wall-clock）測量值與固定的毫秒上限做比較，測量的其實是機器效能而非程式碼本身。

## 環境變數輔助函式 — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

測試堆疊的共用端點。連接埠刻意與預設值錯開，避免測試執行時連到開發者本機的 Redis 或 Postgres：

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

每個值皆可透過對應的環境變數覆寫（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_*`）。

在資料庫測試中請使用共用的 `TEST_POSTGRES_URL`，而不要重複寫死固定連接埠。明確設定的 `TEST_POSTGRES_URL` 具有最高優先權；既有的 `TEST_DATABASE_URL` CI 變數仍會被共用解析器接受。`testPostgresUrl(name)` 僅會變更資料庫名稱，並保留所選的伺服器、認證資訊與查詢選項。當測試服務無法使用時，Omnitron 的 PostgreSQL 整合探測會讓 CI 失敗；本機執行則會將受影響的測試套件標記為略過，並說明如何啟動測試基礎設施。

工作區測試採用 Turbo 的嚴格環境模式。已宣告的 `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME` 與 `USE_MOCK_REDIS` 設定會傳遞至測試程序並影響其快取鍵值。Docker 連線設定與暫存目錄亦會明確傳遞。因此，自訂的測試連接埠無論在直接執行的套件測試還是完整工作區指令中，都會選取相同的端點。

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

> **`loadRuntimeAdapter()` 注意事項：** Node 執行時期配接器會讀取 `global.describe`、`global.test`、`global.it`、`global.expect` 與 `global.vi`。呼叫 `loadRuntimeAdapter()` 的測試套件必須在其 Vitest 設定中啟用 `globals: true`（或在僅限 Node 的測試套件中使用明確的 Vitest 匯入）。

當測試啟用全域變數時，請在其 TypeScript 設定中宣告 `"types": ["node", "vitest/globals"]`。套件解析同時支援提升（hoisted）與隔離（isolated）的相依性配置；明確包含 `node_modules/vitest/globals.d.ts` 則會假設單一配置方式。Omnitron 透過 `tsconfig.vitest.json` 共用這些選項。請將測試用的 `tsBuildInfoFile` 與建置快取分開存放，以免增量檢查重複使用來自不同檔案集合的診斷資訊。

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

同一份原始碼、三個執行時期、完全相同的斷言。

## 最佳實踐 {#best-practices}

- **針對跨越多個模組的測試使用 `createTestModule`（或 `TestApplication`）** — 它會連接真實的 DI，並透過 `cleanup()` 乾淨地拆解資源。
- **在邊界處進行覆寫**，而非在中間層覆寫。應覆寫郵件發送器（外部邊界），不要覆寫內部服務。
- **選擇合適的資料庫輔助函式：** 快速的 SQLite 測試請使用 `createTestDatabase({ forceSqlite: true })` 或 `withTestDatabase`；當行為依賴真實的 Postgres 語意（RLS、諮詢鎖、jsonb）時，請搭配 `TEST_POSTGRES_URL` 使用 `DatabaseTestingModule.forTest` 或 `DatabaseTestManager.createPostgresContainer`。
- **使用 `waitForEvents` / `createEventSpy`** 進行事件斷言；避免使用 `setTimeout`。
- **使用 `assertRejects`（`@omnitron-dev/testing/helpers`）或 `assertThrows`（`@omnitron-dev/testing/titan`）** 取代 `try/catch + expect.fail` — 可讀性更高，且能擷取更多資訊。

## 反模式 {#anti-patterns}

- **透過休眠等待 Promise 解析。** 請改用 `flushPromises`、`waitFor` 或 `waitForCondition`。
- **在測試之間共用 `Application`** 而未妥善重設。這會導致變動的 DI 狀態外洩。
- **在單元測試中使用真實網路。** 請使用 mock；將真實網路保留給整合測試與 E2E 測試。
- **依賴執行順序的測試。** Vitest 會平行執行測試；依賴順序的測試未來極易變得不穩定（flaky）。

## 延伸閱讀 {#see-also}

- [測試概覽](./index.md) — 測試金字塔與各項工具的使用時機
- [整合測試模式](./integration.md) — `createTestModule` 與資料庫測試配方
- [跨執行時期測試](./cross-runtime.md) — Node + Bun + Deno
- [React 元件測試](./react.md) — `TestNetronProvider` 模式
- [common — Promise 輔助函式](../utilities/common.md#promise-helpers) — `testing` 所建構的基礎組件
