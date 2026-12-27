---
sidebar_position: 2
id: "zh-tw/testing/testing-package"
slug: "/zh-tw/docs/testing/testing-package"
title: "@omnitron-dev/testing 測試套件"
description: "跨執行時期測試公用程式 — 非同步輔助函式、執行時期配接器、模擬型別。"
locale: "zh-tw"
canonicalId: "testing/testing-package"
canonicalSha256: "d212061cef2802e7"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

跨執行時期測試輔助程式。相同的測試原始碼可在
**Vitest**（Node + Bun）和 **Deno test** 上執行。提供具型別的模擬（mock）
基本元件、非同步輔助函式、執行時期偵測，以及 Titan 專用的
測試銜接工具。

已依據 `packages/testing/src/` 進行驗證。

## 套件內容 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — 測試用的 Promise、計時器與事件輔助函式
- `docker/` — 在測試中啟動 Postgres / Redis 的輔助函式
- `helpers/` — 通用測試輔助函式
- `performance/` — 效能基準測試與延遲測量公用程式
- `runtime/` — 執行時期配接器（vitest / jest / bun / deno）
- `titan/` — Titan 專用測試公用程式（Application、DI 覆寫）
- `env.ts` — 測試環境輔助函式
- `errors.ts` — 錯誤比對輔助函式
- `globals.d.ts` — Vitest / Jest 全域型別（無須匯入）
:::

## 執行時期偵測 {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

對於 `describe`、`it`、`test`、`expect`、四個生命週期勾點（hook）以及 `fakeTimers`，相同的測試程式碼路徑無須修改即可在 Node + Bun（透過 Vitest）與 Deno（透過 Deno 原生的 `Deno.test`）上執行——若這三個配接器出現不一致，套件中的介面測試（surface test）將會失敗。

**模擬（Mocking）是例外情況**：在 Node 和 Bun 上是 `vi`，在 Deno 上則是 `mockFn`。若您的測試使用到模擬功能，該部分無法直接跨執行時期移植。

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

`MockFunction<T>` 會保留 `T` 的型別，因此 `mock.calls[0]` 會是推斷出來的參數元組（tuple），而不是 `any[]`。

## 非同步輔助函式 — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

亦從套件根目錄重新匯出。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

輪詢直到述詞條件為真，或在逾時時限到達時擲出例外：

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

預設值：逾時 5 秒、輪詢間隔 50 毫秒、訊息為 `'Condition not met'`。
`waitForCondition(fn, timeout, interval)` 執行相同的檢查，但採用位置引數。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

同時等待事件發射器（emitter）上的多個事件，並依請求順序解析為各事件的酬載（payload）：

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` 與 `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` 會記錄單一事件的每次酬載，並傳回 `{ events, clear }`。`EventCollector` 則可針對多個事件執行相同操作並提供斷言功能：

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

註冊監聽器並在單一呼叫中移除所有監聽器——測試套件發生資源洩漏的常見原因，就是有未解除綁定的監聽器：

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

`RetryOptions` 為 `{ retries?, delay?, backoff?, onRetry? }`。`retries` 預設值為 3，因此若呼叫時傳入未識別的鍵名，函式仍會執行三次，看起來就像運作正常一樣——本頁面先前曾記載 `{ attempts: 3 }`，但實際上該鍵名完全不會被讀取。

`onRetry(error, attempt)` 會在各次重試之間觸發；當不穩定的測試（flaky test）需要說明「為何」重試，而不只是回報通過時，就適合使用這個勾點。

### `createDeferred()` / `defer()` — 從外部解析的 Promise {#createdeferred--defer--a-promise-resolved-from-outside}

同一概念的兩種形式，差異在於傳回的物件：

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` 傳回單純的 `Deferred<T>` —— 即 `{ promise, resolve, reject }`，不含類別包裝。`createDeferred()` 傳回 `DeferredPromise<T>`，僅多出一項功能：`isSettled` getter。

這就是全部的差異，而且值得明確說明，因為人們直覺的猜測往往是錯的。兩者都會忽略第二次呼叫的 `resolve`——這是標準的 Promise 語意，並非類別額外添加的功能。該類別真正增加的是「無須等待（await）即可詢問 Promise 是否已確定（settled）」的能力，當測試需要斷言某件事「尚未」發生時就會用到它。

除非您需要查詢該狀態，否則請使用 `defer()`。

當測試必須等待回呼發出訊號時，這兩者都是正確的選擇；但如果條件只需輪詢即可確認，就不應使用它們——此時應使用 `waitFor`，才不會在事件永遠未到達時留下懸置（dangling）的 Promise。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

收集單一事件的觸發次數，直到 `condition(events)` 傳回 true 為止，然後將這些事件一併解析傳回。上述的 `waitForEvents` 會等待「每個」具名事件各發生一次；此函式則是依條件要求等待「單一」事件發生多次。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

以確定性（deterministic）的方式推進時間，取代實際的休眠等待。

## 錯誤處理 — `errors.ts` {#errors--errorsts}

套件匯出了專屬的錯誤型別，並由上述輔助函式擲出：

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

若要斷言呼叫會遭到拒絕（reject），請使用 `@omnitron-dev/testing/helpers` 中的 `assertRejects`：

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

它可接受字串、RegExp 或錯誤建構函式。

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

針對窮舉式狀態機測試，`verifyFiniteTraces(model, subject, bounds)` 會依據 `FiniteTraceModel` 探索有界的操作軌跡（`readTraceBounds()` 會讀取環境邊界），而 `recordTraceReceipt(report)` 則會寫入可驗證的軌跡收據（trace receipt）。

## Titan 專用銜接工具 — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

建置包含您的模組、提供者（provider）與模擬物件的容器，並可從中建立 `Application`：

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

`resetMocks()`、`clearMocks()` 與 `restore()` 可在測試之間管理模擬狀態；當測試需要完整的生命週期時，`createApplication()` 會傳回一個已啟動的 `Application`。

`testModule()` 提供相同的功能，但採用流暢的建構器（fluent builder）介面：

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

當您需要操作 `Application` 本身時使用的輕量級包裝器：

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### 測試夾具（Fixtures） {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData` 與 `TestTiming` 是針對常見結構預先建置好的測試夾具——請參閱 `packages/testing/src/titan/test-fixtures.ts`。

### 資料庫測試、模擬物件與測試架構 {#database-testing-mocks-and-harnesses}

`@omnitron-dev/testing/titan` 亦匯出用於資料庫、核心服務模擬、程序管理員測試套件及 DI 容器檢測的高階輔助函式：

| 領域 | 匯出項目 |
| --- | --- |
| **資料庫測試** | `DatabaseTestingModule`（`forTest`、`createIsolatedModule`）、`DatabaseTestingService`、`DATABASE_TESTING_SERVICE`、`createTestDatabase`、`withTestDatabase`、`createTestDatabaseConfigs`、`cleanupTestDatabaseConfigs`、`getRecommendedTestDatabase`、`isDockerAvailable` |
| **服務模擬物件** | `createMockLogger`、`createMockConfigService`、`createMockRedisManager`、`createMockRedisClient`、`createMockSchedulerService`、`createMockEventBus` |
| **Redis 測試夾具** | `createRedisTestFixture`、`cleanupRedisTestFixture`、`waitForRedis`、`createMockRedis`、`resolveTestRedisEndpoint`、`RedisPerformanceTester` |
| **程序管理員** | `TestProcessManager`、`createTestProcessManager`、`MockProcessSpawner`、`AdvancedMockProcessSpawner`、`SimpleMockProcessSpawner`、`MockWorker`、`MockNetronClient`、`MockWorkerHandle` |
| **DI 測試架構與斷言** | `TestContainer`、`createTestContainer`、`createIsolatedTestContainer`、`TestHarness`、`createTestHarness`、`MockProvider`、`SpyProvider`、`StubProvider`、`assertThrows`、`expectResolution`、`expectRejection`、`expectDependency`、`expectLifecycle` |

如需 `DatabaseTestingModule.forTest` 與 `withTestDatabase` 的具體範例，請參閱[整合模式](./integration.md#database-integration)。

## Docker 輔助函式 — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

當整合測試需要真實服務時，請使用資料庫與 Redis 輔助函式。每個工廠函式都會傳回一個 `DockerContainer`，內含其指派的連接埠與 `cleanup()` 方法。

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

設定 `port: 'auto'` 時，可從 `container.ports.get(6379)` 讀取指派的迴路（loopback）連接埠。PostgreSQL 與 MySQL 的就緒探測會使用 TCP，因此暫時性的初始化 socket 不會誤將資料庫標記為就緒。同時指定 `port` 與 `healthcheck` 的自訂 `waitFor` 會等待兩項條件皆滿足。

請為平行執行的測試選擇不同的名稱。名稱衝突會在輔助函式接觸現有容器之前即失敗。清除作業會針對管理員建立的 Docker ID 進行處理。您可以依名稱將測試附加到現有網路，該網路仍歸其擁有者管理。

在 Omnitron 儲存庫中，`pnpm test:ci` 會啟動專屬的 Compose 專案、執行工作區測試套件，並移除該專案的測試資源。若啟動、測試套件或資源拆除失敗，將傳回非零的結束狀態碼。在同一主機上執行兩個測試套件時，請依根目錄 Compose 檔案的說明指派不同的測試連接埠。

`RedisTestManager` 亦可建置多節點拓撲——`createRedisCluster()` 與 `createRedisSentinel()`——而 `DockerTestManager` 則是另外兩者所使用的底層驅動程式。

對於容器命令，請傳入陣列以保留字面引數（包括空字串）：`command: ['redis-server', '--save', '']`。傳入字串時則會刻意透過 `sh -c` 執行；切勿將未經信任的值內插（interpolate）至此形式中。Docker 啟動會非同步執行，因此單一節點不會阻塞其他節點的就緒檢查。若叢集建立失敗，輔助函式會等待所有嘗試建立的作業完成、清除所有傳回的節點，並移除其自身的網路。啟動與清除失敗的訊息皆會一併保留顯示。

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

在重複執行中統計百分位數（percentile）才是這裡實用的測量方式：將單次時鐘經過時間與固定毫秒上限進行比較，測出的往往是機器效能而非程式碼表現。

## 環境輔助函式 — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

測試堆疊的共用端點。連接埠刻意與預設值錯開，以免測試執行時誤連開發者本機自用的 Redis 或 Postgres：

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

每個值都可透過對應的環境變數進行覆寫（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_*`）。

在資料庫測試中請使用共用的 `TEST_POSTGRES_URL`，而不要重複硬編碼固定連接埠。明確指定的 `TEST_POSTGRES_URL` 具有最高優先順序；現有的 `TEST_DATABASE_URL` CI 變數仍受共用解析器支援。`testPostgresUrl(name)` 只會變更資料庫名稱，並保留所選的伺服器、憑證與查詢選項。當該測試服務無法使用時，Omnitron 的 PostgreSQL 整合探測會讓 CI 失敗；本機執行時則會將受影響的測試套件標記為略過，並說明如何啟動測試基礎設施。

工作區測試使用 Turbo 的嚴格環境模式（strict environment mode）。宣告的 `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME` 與 `USE_MOCK_REDIS` 設定會傳遞至測試程序並影響其快取鍵值。Docker 連線設定與暫存目錄亦會明確傳遞。因此，自訂的測試連接埠在單一套件測試與完整工作區命令中會選取相同的端點。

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
    globals:       false,             // explicit imports
  },
});
```

當測試啟用全域變數（globals）時，請在其 TypeScript 設定中宣告 `"types": ["node", "vitest/globals"]`。套件解析支援提升式（hoisted）與隔離式（isolated）兩種相依性配置；明確引入 `node_modules/vitest/globals.d.ts` 則僅假設其中一種配置。Omnitron 透過 `tsconfig.vitest.json` 共用這些選項。請將測試用的 `tsBuildInfoFile` 與建置快取分開存放，以免增量檢查重複使用來自不同檔案集合的診斷資訊。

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

相同的原始碼、三種執行時期、一致的斷言。

## 最佳實務 {#best-practices}

- **對涉及多個模組的測試使用 `createTestModule`（或 `TestApplication`）** — 它會接線真實的 DI，並透過 `cleanup()` 乾淨地拆解環境。
- **在邊界進行覆寫**，而非在中間層。應覆寫郵件發送器（外部邊界），不要覆寫內部服務。
- **選擇合適的資料庫輔助函式：** 快速的 SQLite 測試可使用 `createTestDatabase({ forceSqlite: true })` 或 `withTestDatabase`；當行為依賴真實的 Postgres 語意（RLS、諮詢鎖、jsonb）時，則針對 `TEST_POSTGRES_URL` 使用 `DatabaseTestingModule.forTest` 或使用 `DatabaseTestManager.createPostgresContainer`。
- **使用 `waitForEvents` / `createEventSpy`** 進行事件斷言；避免使用 `setTimeout`。
- **使用 `assertRejects`（`@omnitron-dev/testing/helpers`）或 `assertThrows`（`@omnitron-dev/testing/titan`）** 取代 `try/catch + expect.fail` — 更易讀，且能擷取更多資訊。

## 反模式 {#anti-patterns}

- **透過休眠等待 Promise 解析。** 請改用 `flushPromises`、`waitFor` 或 `waitForCondition`。
- **在測試間共用 `Application`** 而未妥善重設。這會導致已變更的 DI 狀態外洩。
- **在單元測試中使用真實網路。** 請使用模擬物件（mock）；真實網路應保留給整合測試／端對端（E2E）測試。
- **依賴執行順序的測試。** Vitest 會平行執行測試；依賴順序的測試未來必定會成為不穩定測試。

## 延伸閱讀 {#see-also}

- [測試概觀](./index.md) — 測試金字塔與各項工具的適用時機
- [整合模式](./integration.md) — `createTestModule` 與資料庫實用範例
- [跨執行時期測試](./cross-runtime.md) — Node + Bun + Deno
- [React 元件測試](./react.md) — `TestNetronProvider` 模式
- [common — Promise 輔助函式](../utilities/common.md#promise-helpers) — `testing` 所建構的基礎組件
