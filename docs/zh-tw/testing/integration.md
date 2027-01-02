---
sidebar_position: 3
id: "zh-tw/testing/integration"
slug: "/zh-tw/docs/testing/integration"
title: "整合測試模式"
description: "真實的 Application、模擬的邊界——可擴展的實作配方。"
locale: "zh-tw"
canonicalId: "testing/integration"
canonicalSha256: "b628d40c5a78e59e"
---

# 整合測試模式 {#integration-patterns}

大約 70% 的程式錯誤都藏在整合層。模組之間透過真實的 DI 串接，但外部服務（資料庫、郵件發送器、金流服務供應商、S3）則採用模擬替身（fake）。這是訊噪比最高的一層。

## 基礎模式 {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let app: Application;

  beforeEach(async () => {
    app = new Application({
      processHandlers: false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    app.register(PAYMENT_PROVIDER, { useClass: FakeProvider }, { override: true });
    await app.start();
  });

  afterEach(async () => {
    await app.stop();
  });

  it('happy path', async () => {
    const users = app.resolve(UsersService);
    const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

組成要素：

- **搭配 `registerModule` + `app.register(..., { override: true })` 的 `Application`**
  能以完整的 DI 與生命週期鉤子（lifecycle hooks）串接帶有 `@Module` 裝飾器的類別與 `DynamicModule` 工廠（`forRoot`、`forTest`）。來自 `@omnitron-dev/testing/titan` 的 `createTestModule` 僅適用於純粹的 Nexus `IModule` 物件（例如 `createModule({ name, providers, imports })`）以及僅限容器層級的提供者（provider）覆寫——`createTestModule` 會直接呼叫 `Container.loadModule`，並不會讀取 `@Module` 裝飾器中繼資料，或是不具備 `.name` 屬性的 `DynamicModule` 描述子（詳見 [`createTestModule` 注意事項](./testing-package.md#createtestmoduleoptions--testmodule)）。
- **`app.register(token, definition, { override: true })`** 會在 `app.start()` 之前替換外部邊界服務。（將 `providers` 傳入 `Application.create({ modules, providers })` 會在不帶 `{ override: true }` 的情況下註冊額外的根提供者，若已有模組註冊該 token，則會擲出 `DuplicateRegistrationError`。）
- **`app.resolve(...)`** 可取出任何提供者（包含模擬替身），讓測試能夠檢查哪些內容曾被呼叫。
- **`app.stop()`** 會釋放容器資源並乾淨地執行清理鉤子（teardown hooks）。

交易隔離（transaction isolation）並不屬於此 API 的一部分——請在您自己的 `beforeEach`/`afterEach` 中，針對模組解析出的連線進行配置，或為每個 worker 分配獨立的資料庫（見下文）。

## 模擬替身模式 {#fake-patterns}

### 模擬郵件發送器 {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

只記錄呼叫內容。執行動作後再對 `sent` 進行斷言。

### 模擬時鐘 {#fake-clock}

```typescript
import { vi } from 'vitest';

beforeEach(() => vi.useFakeTimers());
afterEach(()  => vi.useRealTimers());

it('respects backoff', async () => {
  const promise = withRetry(() => failOnce());
  await vi.advanceTimersByTimeAsync(500);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(await promise).toBe('success');
});
```

對於**任何與時間相關的邏輯**——如退避（backoff）、TTL、排程（cron）、防抖（debounce）——都應使用模擬計時器。真實時鐘會讓測試變慢且不穩定。

### 存根化外部 HTTP {#stubbed-external-http}

```typescript
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

const server = setupServer(
  http.get('https://api.partner.example/v1/users/:id', () =>
    HttpResponse.json({ id: 'remote-1', email: 'partner@x.com' })),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(()  => server.close());
```

[`msw`](https://mswjs.io/) 會在網路層進行攔截，無須修改應用程式碼。

## 資料庫隔離與清理 {#transaction-rollback-in-detail}

當測試套件需要可重複執行的結構描述（schema）清理、植入初始資料（seeding），或為每個套件建立隔離的結構描述時，請使用來自 `@omnitron-dev/testing/titan` 的 `DatabaseTestingModule.forTest(...)` 與 `DatabaseTestingService`：

```typescript
import { Application } from '@omnitron-dev/titan';
import {
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

// Load DynamicModules (`forTest` / `forRoot`) and `@Module` classes through
// `Application.create(...)`, not `createTestModule(...)`.
const app = await Application.create({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
  processHandlers: false,
  disableGracefulShutdown: true,
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await app.container.resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

在您的測試鉤子中呼叫 `await dbTesting.beforeEach()` 與 `await dbTesting.afterEach()`，即可在測試之間清理資料表並選擇性地重新植入初始資料；並在結束清理階段呼叫 `await dbTesting.afterAll()`。當測試將自己的 PostgreSQL 查詢包裝在交易（transaction）中時，`dbTesting.createSavepoint('sp1')` 與 `dbTesting.rollbackToSavepoint('sp1')` 能回滾巢狀變更，而不必清空（truncate）整個資料庫。`assertDatabaseHas`、`assertDatabaseMissing` 與 `assertDatabaseCount` 會回傳 `Promise<boolean>` 且本身不會擲出例外——請務必將它們包在 `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)` 中使用。

**注意事項**：交易範圍的隔離僅涵蓋同一條連線上的查詢；跨越多條連線的測試無法跨交易看到未提交的寫入。請將這類測試移至 E2E，或是 `await` 呼叫回傳 `Promise<{ module, service?, cleanup }>` 的 `DatabaseTestingModule.createIsolatedModule()`。

## 生命週期測試 {#lifecycle-test}

```typescript
import { Application } from '@omnitron-dev/titan';
import { Module } from '@omnitron-dev/titan/decorators';
import type { IModule } from '@omnitron-dev/titan/nexus';

it('runs lifecycle hooks in module order', async () => {
  const calls: string[] = [];

  @Module({ providers: [] })
  class AModule implements IModule {
    readonly name = 'A';
    async onStart() { calls.push('A'); }
  }

  @Module({ imports: [AModule], providers: [] })
  class BModule implements IModule {
    readonly name = 'B';
    async onStart() { calls.push('B'); }
  }

  const app = await Application.create({
    modules:                 [AModule, BModule],
    disableGracefulShutdown: true,
    processHandlers:         false,
  });
  await app.start();

  try {
    expect(calls).toEqual(['A', 'B']);
  } finally {
    await app.stop();
  }
});
```

斷言生命週期順序、鉤子觸發與資源釋放清理。

## 資料庫整合 {#database-integration}

### 記憶體內 SQLite {#in-memory-sqlite}

當您需要快速且無相依性的記憶體內 SQLite 時，請搭配 `forceSqlite: true` 使用來自 `@omnitron-dev/testing/titan` 的 `createTestDatabase` 或 `withTestDatabase`：

```typescript
import { Application } from '@omnitron-dev/titan';
import { withTestDatabase, DatabaseTestingModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const app = await Application.create({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.start();
  try {
    // Run assertions against ctx.connection
  } finally {
    await app.stop();
  }
});
```

適用時機：
- 測試以讀取為主，且未用到 Postgres 專屬功能。
- 速度優先於擬真度。

若未設定 `forceSqlite: true`，`createTestDatabase({ dialect: 'postgres' })` 會在 Docker 可用時自動啟動 Docker 容器，否則退回使用記憶體內 SQLite（可傳入 `requireDocker: true`，在無法使用時直接失敗而非退回）。

### 真實 Postgres {#real-postgres}

當 RLS、觸發器（triggers）、諮詢鎖（advisory locks）或 `jsonb` 查詢很重要，或結構描述為 Postgres 專屬時，請使用真實的 Postgres。可透過環境輔助函式存取共享的測試堆疊：

```typescript
import { Application } from '@omnitron-dev/titan';
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

const app = new Application({
  processHandlers: false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }, { override: true });
await app.start();
```

### Docker 管理的測試資料庫 {#docker-managed-test-db}

當測試套件需要自己的資料庫執行個體而非共享堆疊時：

```typescript
import { Application } from '@omnitron-dev/titan';
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;
let app: Application;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(async () => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  app = new Application({
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(
    DATABASE_URL_TOKEN,
    { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` },
    { override: true },
  );
  await app.start();
});
```

`port: 'auto'` 會向作業系統請求空閒連接埠，這讓多個測試套件能夠平行執行——固定連接埠會導致彼此衝突，且失敗訊息所指出的連接埠往往不是該測試主動選擇的。

## Netron 整合測試 {#netron-integration-tests}

```typescript
import { Application } from '@omnitron-dev/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';

describe('end-to-end users service', () => {
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    app = await Application.create({
      modules:                 [AppModule],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.start();

    // Register the transport server with `port: 0` and read back the port
    // the OS assigned — the server reports the port it bound, not the one
    // it was asked for.
    const port = app.netron.transportServers.get('http')!.port!;
    client = new NetronClient({ url: `http://localhost:${port}` });
    await client.connect();
  });

  afterEach(async () => {
    await client.disconnect();
    await app.stop();
  });

  it('returns a user over the wire', async () => {
    const users = client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

這是最具價值的整合測試——採用真實的傳輸格式、真實的序列化、真實的驗證與真實的中介軟體，能捕捉到模擬 RPC 測試會漏掉的大批錯誤。

## 事件驅動斷言 {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const bus = app.resolve(EVENT_BUS_TOKEN);
  const users = app.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` 會依照請求的順序，為每個事件名稱解析出一個酬載（payload）。請務必在觸發動作**之前**設定等待，以避免競爭條件（race condition）。如果您想檢查所有已發出的事件，而不只是等待第一個事件，則可改用 `createEventSpy(bus, 'user.created')`。

## 自訂路由 {#custom-routes}

除了 RPC 之外的自訂路由也需要各自的測試：

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

直接使用純粹的 `fetch` 呼叫該路由，並對狀態碼、標頭與回應主體進行斷言。

## 速度預算 {#speed-budget}

為了讓整合測試套件維持快速執行：

| 層級 | 每個測試的預算 |
| ---- | --------------- |
| 僅有模組（Bare module） | <50 ms |
| 搭配記憶體內資料庫 | <100 ms |
| 搭配 Postgres 回滾 | <200 ms |
| 搭配真實 HTTP 往返 | <500 ms |
| 搭配 Docker 啟動 | 不納入一般測試套件 |

如果您超出了這些預算，代表單一測試可能涵蓋了過多內容——請將測試拆分，或移至 E2E 測試。

## CI 注意事項 {#ci-considerations}

- **平行處理（Parallelism）**：Vitest 會為每個檔案建立子程序（fork）。同一檔案內的測試共用一個程序；跨檔案的測試則否。請盡量減少檔案層級的狀態。
- **資料庫連線**：在測試設定中限制連線池大小；過多的平行 worker 加上過大的連線池會導致連線耗盡。
- **容器重用**：在 CI 中，建議在多次執行間重用 Docker 容器（以已知名稱標記且不自動停止）。
- **快照更新**：必須透過明確的 `pnpm test --update` 指令觸發——切勿在 CI 中自動更新快照。

## 最佳實務 {#best-practices}

- **一個測試，一種行為。** 失敗的測試應能指向單一變更。
- **在整合測試中使用真實 DI**，而非存根（stubs）。存根化的 DI 會掩蓋接線錯誤。
- **使用真實 `Application` 生命週期**，而非模擬鉤子（mocked hooks）。
- **在邊界進行覆寫**：如郵件發送器、金流服務供應商、第三方 API。切勿覆寫內部服務。
- **模擬時鐘**，絕不使用 sleep 等待。

## 反模式 {#anti-patterns}

- **對日誌輸出進行斷言。** 日誌會變動；應對可觀察的狀態進行斷言。
- **對私有狀態進行斷言。** 請使用公開 API 來進行內省檢查。
- **耦合測試順序。** 每個測試都必須能夠獨立運作。
- **跨測試共用 app** 而未妥善重設。測試間的狀態洩漏極為隱蔽且難以察覺。
- **對非確定性輸出進行快照測試。** 時間戳記、ID、雜湊值——請加以排除或淨化（sanitise）。

## 延伸閱讀 {#see-also}

- [測試概覽](./index.md)
- [Testing 套件](./testing-package.md) — `createTestModule` 與資料庫測試 API
- [React 元件測試](./react.md)
- [跨執行時期測試](./cross-runtime.md)
- [Titan / 測試 / DI 覆寫](../titan/testing/di-overrides.md)
