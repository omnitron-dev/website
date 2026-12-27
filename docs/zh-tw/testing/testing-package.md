---
sidebar_position: 2
id: "zh-tw/testing/testing-package"
slug: "/zh-tw/docs/testing/testing-package"
title: "@omnitron-dev/testing 測試套件"
description: "跨執行時期測試公用程式 — 非同步輔助函式、執行時期配接器、模擬型別。"
locale: "zh-tw"
canonicalId: "testing/testing-package"
canonicalSha256: "bc20335163ff29cf"
---

# @omnitron-dev/testing {#omnitron-dev-testing}

```bash
pnpm add -D @omnitron-dev/testing
```

跨執行時期測試輔助函式。同一份測試原始碼可在 **Vitest**（Node + Bun）與 **Deno test** 上執行。提供具型別的模擬原語、非同步輔助函式、執行時期偵測與 Titan 專用測試黏合程式碼。

已針對 `packages/testing/src/` 驗證。

## 內容一覽 {#whats-inside}

:::filetree{title="packages/testing/src/"}
- `async/` — 測試用的 Promise、計時器與事件輔助函式
- `docker/` — 在測試中啟動 Postgres / Redis 的輔助函式
- `helpers/` — 通用測試輔助函式
- `performance/` — 效能基準測試與延遲公用程式
- `runtime/` — 執行時期配接器（vitest / jest / bun / deno）
- `titan/` — Titan 專用測試公用程式（Application、DI 覆寫）
- `env.ts` — 測試環境輔助函式
- `errors.ts` — 錯誤比對輔助函式
- `globals.d.ts` — Vitest / Jest 全域宣告（無須匯入）
:::

## 執行時期偵測 {#runtime-detection}

```typescript
import { RUNTIME, loadRuntimeAdapter } from '@omnitron-dev/testing';

RUNTIME;                        // 'node' | 'bun' | 'deno'

const adapter = await loadRuntimeAdapter();
adapter.test('my test', () => { /* ... */ });
adapter.expect(actual).toBe(expected);
```

在 Node + Bun（透過 Vitest）與 Deno（透過 Deno 原生的 `Deno.test`）上，相同的測試程式碼路徑不需修改即可執行 `describe`、`it`、`test`、`expect`、四個生命週期鉤子（hooks）以及 `fakeTimers`——若這三個配接器出現差異，套件中的介面測試便會失敗。

**模擬（Mocking）是例外情況**：在 Node 與 Bun 上使用的是 `vi`，在 Deno 上則是 `mockFn`。若你的測試有進行模擬，該部分無法直接跨執行時期移植。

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

`MockFunction<T>` 會保留 `T` 的型別，因此 `mock.calls[0]` 是推斷出的參數元組，而非 `any[]`。

## 非同步輔助函式 — `@omnitron-dev/testing/async` {#async-helpers--omnitron-devtestingasync}

亦會從套件根目錄重新匯出。

### `waitFor(condition, options?)` / `waitForCondition(condition, timeout?, interval?)` {#waitforcondition-options--waitforconditioncondition-timeout-interval}

持續輪詢直到述詞為真，或在超過期限時拋出錯誤：

```typescript
import { waitFor } from '@omnitron-dev/testing';

await waitFor(() => queue.size === 0, {
  timeout: 5_000,
  interval: 50,
  message: 'queue did not drain',
});
```

預設值：逾時 5 秒、間隔 50 毫秒、訊息為 `'Condition not met'`。`waitForCondition(fn, timeout, interval)` 為使用位置參數的相同檢查。

### `waitForEvents(target, events, timeout?)` {#waitforeventstarget-events-timeout}

同時在事件發射器上等待多個事件，並依請求的順序解析並回傳其酬載：

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

const [created, indexed] = await waitForEvents(bus, ['user.created', 'user.indexed'], 2_000);
expect(created.email).toBe('a@b.c');
```

### `createEventSpy(target, event)` 與 `EventCollector` {#createeventspytarget-event-and-eventcollector}

`createEventSpy` 會記錄單一事件的每次酬載並回傳 `{ events, clear }`。`EventCollector` 則可針對多個事件執行相同操作並提供斷言功能：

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

註冊監聽器並透過單一呼叫將其全部移除——測試套件發生資源洩漏的常見原因，就是有監聽器忘記解除綁定：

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

`RetryOptions` 的型別為 `{ retries?, delay?, backoff?, onRetry? }`。`retries` 預設為 3，因此傳入未被辨識的鍵值時仍會執行三次，看起來就像運作正常一樣——本頁先前曾記載 `{ attempts: 3 }`，但該屬性完全不會被讀取。

`onRetry(error, attempt)` 會在各次重試之間觸發；當不穩定的測試需要說明「為什麼」重試而不僅僅是它通過了，這正是適合使用的鉤子。

### `createDeferred()` / `defer()` — 從外部解析的 Promise {#createdeferred--defer--a-promise-resolved-from-outside}

這是同一概念的兩種形式，差別在於你取回的物件：

```typescript
const d = defer<string>();          // { promise, resolve, reject } — a plain object
emitter.once('ready', () => d.resolve('ok'));
await d.promise;

const p = createDeferred<string>(); // a DeferredPromise<T> instance
```

`defer()` 會直接回傳裸 `Deferred<T>`——即 `{ promise, resolve, reject }`，不含類別包裝。`createDeferred()` 則會回傳 `DeferredPromise<T>`，僅多出一項功能：`isSettled` getter。

這就是兩者全部的差異，而這點值得明確說明，因為直覺的猜測往往是錯的。重複呼叫第二次 `resolve` 在**兩者**中都會被忽略——那是標準的 Promise 語意，並非類別額外提供的行為。該類別真正增加的是讓你無須 `await` 即可「查詢」該 Promise 是否已經 settled 的能力，這在測試需要斷言某件事「尚未」發生時非常有用。

除非你需要查詢該狀態，否則請優先使用 `defer()`。

當測試必須等待回呼發出訊號時，這兩者都是正確的選擇；但若條件本身可以直接輪詢，使用它們就不適當——此時應使用為此設計的 `waitFor`，才不會在事件永遠未到達時留下懸置（dangling）的 Promise。

### `collectEvents(target, event, condition, timeout?)` {#collecteventstarget-event-condition-timeout}

持續收集單一事件的發射內容，直到 `condition(events)` 回傳 `true` 後解析並回傳這些事件。上方的 `waitForEvents` 會等待**每個**指定事件各發生一次；而此函式則會依條件要求等待**單一**事件發生多次。

### `createMockTimer()` / `MockTimerController` {#createmocktimer--mocktimercontroller}

以確定性的方式推進時間，而不必實際休眠等待。

## 錯誤型別 — `errors.ts` {#errors--errorsts}

此套件會匯出其專屬的錯誤型別，並由上述輔助函式拋出：

```typescript
import { TestingError, TimeoutError, NotFoundError, RetryError } from '@omnitron-dev/testing';

await expect(withTimeout(hangs(), 100)).rejects.toBeInstanceOf(TimeoutError);
```

若要斷言某次呼叫會 reject，請使用 `@omnitron-dev/testing/helpers` 中的 `assertRejects`：

```typescript
import { assertRejects } from '@omnitron-dev/testing/helpers';

await assertRejects(service.load('missing'), /not found/);
await assertRejects(service.load('missing'), NotFoundError);
```

它可接受字串、正規表示式（RegExp）或錯誤建構函式。

## 通用輔助函式 — `@omnitron-dev/testing/helpers` {#generic-helpers--omnitron-devtestinghelpers}

```typescript
import { createTempDir, cleanupTempDir, suppressConsole, withFixture } from '@omnitron-dev/testing/helpers';

const dir = await createTempDir();
afterEach(() => cleanupTempDir(dir));

const restore = suppressConsole();   // silence console.* for one test
restore();

await withFixture(myFixture, async (instance) => { /* … */ });
```

## Titan 專用黏合工具 — `@omnitron-dev/testing/titan` {#titan-specific-glue--omnitron-devtestingtitan}

### `createTestModule(options)` / `testModule()` {#createtestmoduleoptions--testmodule}

建置包含你的模組、提供者（providers）與模擬物件的容器，並可從中建立 `Application`：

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

`resetMocks()`、`clearMocks()` 與 `restore()` 可在測試之間管理模擬狀態；當測試需要完整生命週期時，`createApplication()` 會回傳已啟動的 `Application`。

`testModule()` 具備相同功能，但採用流暢建構器（fluent builder）介面：

```typescript
const mod = testModule()
  .withModule(AppModule)
  .withConfig({ name: 'test-app' })
  .withAutoMock()
  .build();
```

### `TestApplication` {#testapplication}

當你想直接操作 Application 本身時，可使用這個更輕薄的包裝器：

```typescript
import { TestApplication } from '@omnitron-dev/testing/titan';

const app = new TestApplication({ name: 'test-app' });
await app.bootstrap(AppModule);

const users = app.get(UsersService);
await app.close();
```

### 測試固定資料 {#fixtures}

`TestSchemas`、`TestConfigs`、`TestRedisConfigs`、`TestModules`、`TestData` 與 `TestTiming` 是針對常見結構預先備妥的測試固定資料（fixtures）——請參閱 `packages/testing/src/titan/test-fixtures.ts`。

## Docker 輔助函式 — `@omnitron-dev/testing/docker` {#docker-helpers--omnitron-devtestingdocker}

當整合測試需要真實服務時，請使用資料庫與 Redis 輔助函式。每個工廠函式都會回傳帶有已指派連接埠與 `cleanup()` 方法的 `DockerContainer`。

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

設定 `port: 'auto'` 時，可從 `container.ports.get(6379)` 讀取指派的迴圈（loopback）連接埠。PostgreSQL 與 MySQL 就緒探測會使用 TCP，以避免暫時性的初始化 Socket 誤將資料庫標記為就緒。若自訂的 `waitFor` 同時指定了 `port` 與 `healthcheck`，則會等待這兩項條件皆滿足。

平行執行測試時請選用不重複的名稱。名稱衝突會在輔助函式觸及既有容器之前即失敗。清理作業會針對管理員所建立的 Docker ID 執行。你可以依名稱將測試附加到既有的網路中，該網路仍歸其擁有者管理。

在 Omnitron 儲存庫中，`pnpm test:ci` 會啟動專屬的 Compose 專案、執行工作區測試套件，並移除該專案的測試資源。啟動、測試套件或資源清理若失敗，皆會回傳非零結束狀態碼。在同一台主機上同時執行兩個測試套件時，請依根目錄 Compose 檔案中的說明指派不同的測試連接埠。

`RedisTestManager` 亦能建置多節點拓樸——`createRedisCluster()` 與 `createRedisSentinel()`——而 `DockerTestManager` 則是前兩者底層所使用的驅動程式。

傳遞容器指令時，請傳入陣列以保留字面參數（包含空字串）：`command: ['redis-server', '--save', '']`。傳入字串則會刻意透過 `sh -c` 執行；切勿將不受信任的值插值進該格式中。Docker 啟動會以非同步方式進行，使單一節點不會阻塞其他節點的就緒檢查。若叢集建立失敗，輔助函式會等待所有已嘗試建立的操作完成、清理所有回傳的節點，並移除其自建的網路。啟動失敗與清理失敗會一併保留並回報。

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

在此情境下，對重複執行計算百分位數才是有意義的指標：將單次實際耗時（wall-clock）量測與固定毫秒上限比較，測出的往往是機器效能而非程式碼表現。

## 環境輔助函式 — `@omnitron-dev/testing/env` {#env-helpers--omnitron-devtestingenv}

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

每個值皆可透過對應的環境變數覆寫（`TEST_REDIS_HOST`、`TEST_REDIS_PORT`、`TEST_POSTGRES_*`）。

在資料庫測試中請使用共用的 `TEST_POSTGRES_URL`，而非重複硬寫固定連接埠。明確設定的 `TEST_POSTGRES_URL` 具有最高優先順序；原有的 `TEST_DATABASE_URL` CI 變數仍會被共用解析器接受。`testPostgresUrl(name)` 僅會變更資料庫名稱，並保留所選的伺服器、憑證與查詢選項。當該測試服務無法使用時，Omnitron 的 PostgreSQL 整合探測會讓 CI 失敗；本機執行時則會將受影響的測試套件回報為已略過，並說明如何啟動測試基礎設施。

工作區測試會使用 Turbo 的嚴格環境模式（strict environment mode）。已宣告的 `TEST_*`、`OMNITRON_TEST_*`、`OMNITRON_HOME` 與 `USE_MOCK_REDIS` 設定會傳遞至測試程序並影響其快取鍵（cache keys）。Docker 連線設定與暫存目錄則會明確傳入。因此，自訂的測試連接埠在單一套件測試與完整工作區指令中都會選取相同的端點。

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

當測試啟用全域變數時，請在 TypeScript 設定中宣告 `"types": ["node", "vitest/globals"]`。套件解析同時支援提升（hoisted）與隔離（isolated）相依性配置；明確包含 `node_modules/vitest/globals.d.ts` 會假定其中一種配置。Omnitron 透過 `tsconfig.vitest.json` 共用這些選項。請將測試的 `tsBuildInfoFile` 與建置快取分開存放，使增量檢查不會重複使用來自不同檔案集合的診斷資訊。

## 跨執行時期測試 — Node + Bun + Deno {#cross-runtime-tests--node--bun--deno}

```typescript
// test/cross.test.ts (same file)
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('runs everywhere', () => {
  t.expect(1 + 1).toBe(2);
});
```

執行指令：

```bash
vitest run test/cross.test.ts            # Node
bun test test/cross.test.ts              # Bun
deno test test/cross.test.ts             # Deno
```

同一份原始碼、三種執行時期、完全一致的斷言。

## 最佳實務 {#best-practices}

- **任何涉及多個模組的測試都應使用 `createTestApp`**——它能正確處理生命週期。
- **在邊界處進行覆寫**，而非在中間層。覆寫寄信器（外部邊界），不要覆寫內部服務。
- 偏單元性質的模組測試使用 **`database: 'memory'`**；當行為取決於真實 Postgres 語意（RLS、諮詢鎖、jsonb 查詢）時則使用 `'rollback'`。
- 非同步斷言請使用 **`waitForEvent`**；避免使用 `setTimeout`。
- **使用 `expectThrowsAsync`** 取代 `try/catch + expect.fail`——可讀性更高且能擷取更多資訊。

## 反模式 {#anti-patterns}

- **透過休眠等待 Promise 解析。** 請改用 `flushPromises` 或 `eventually`。
- **跨測試共用 `Application`** 而未妥善重設。被修改的 DI 狀態將會洩漏。
- **在單元測試中使用真實網路。** 請使用模擬；將真實連線保留給整合測試／端對端（E2E）測試。
- **相依於執行順序的測試。** Vitest 會平行執行測試；依賴順序的測試日後必然會變得不穩定。

## 延伸閱讀 {#see-also}

- [測試概覽](./index.md) — 測試金字塔與各項工具的適用時機
- [整合測試模式](./integration.md) — `Application.create` 實務配方
- [跨執行時期測試](./cross-runtime.md) — Node + Bun + Deno
- [React 元件測試](./react.md) — `TestNetronProvider` 使用模式
- [common — Promise 輔助函式](../utilities/common.md#promise-helpers) — `testing` 套件所建基的基礎元件
