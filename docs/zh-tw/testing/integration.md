---
sidebar_position: 3
id: "zh-tw/testing/integration"
slug: "/zh-tw/docs/testing/integration"
title: "整合模式"
description: "真實的 Application、模擬的邊界——可擴展的測試配方。"
locale: "zh-tw"
canonicalId: "testing/integration"
canonicalSha256: "9ff23f65c284854f"
---

# 整合模式 {#integration-patterns}

整合層大約隱藏了 70% 的錯誤。各模組會透過真實的相依性注入（DI）進行連接，但外部服務（資料庫、郵件發送器、付款供應商、S3）則會以模擬物件（fake）取代。這是訊噪比最高的一層。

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

組成部分：

- **搭配 `registerModule` + `app.register(..., { override: true })` 的 `Application`**
  會以完整的 DI 與生命週期掛鉤（lifecycle hooks）連接以 `@Module` 裝飾的類別與
  `DynamicModule` 工廠（`forRoot`、`forTest`）。僅對純 Nexus `IModule` 物件（例如
  `createModule({ name, providers, imports })`）以及純容器的提供者覆寫，使用來自
  `@omnitron-dev/testing/titan` 的 `createTestModule`——`createTestModule` 會直接呼叫
  `Container.loadModule`，不會讀取 `@Module` 裝飾器中繼資料，也不會讀取沒有 `.name` 屬性的
  `DynamicModule` 描述子（請參閱
  [`createTestModule` 注意事項](./testing-package.md#createtestmoduleoptions--testmodule)）。
- **`app.register(token, definition, { override: true })`** 會在 `app.start()`
  之前替換外部邊界服務。（將 `providers` 傳遞給
  `Application.create({ modules, providers })` 會在不使用 `{ override: true }`
  的情況下註冊額外的根提供者，若已有模組註冊了該 token，則會擲出 `DuplicateRegistrationError`。）
- **`app.resolve(...)`** 可取出任何提供者（包含模擬物件），讓測試得以檢查實際呼叫了什麼。
- **`app.stop()`** 會乾淨地釋放容器並執行清理掛鉤（teardown hooks）。

交易隔離不屬於此 API 的一部分——請在您自己的 `beforeEach`/`afterEach`
中圍繞模組解析出的連線來安排交易隔離，或為每個 worker 分配獨立的資料庫（見下文）。

## 模擬模式 {#fake-patterns}

### 模擬郵件發送器 {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

僅記錄呼叫內容。在動作執行後對 `sent` 進行斷言。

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

對於**任何與時間相關的邏輯**——退避（backoff）、TTL、cron、防抖（debounce）——都應使用模擬計時器。使用真實時鐘會使測試變得緩慢且不穩定（flaky）。

### 存根外部 HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) 會在網路層進行攔截，無需修改應用程式程式碼。

## 資料庫隔離與清理 {#transaction-rollback-in-detail}

當測試套件需要可重複的結構描述（schema）清理、植入測試資料（seeding），或依測試套件隔離的結構描述時，請使用來自 `@omnitron-dev/testing/titan` 的 `DatabaseTestingModule.forTest(...)` 與 `DatabaseTestingService`：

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

在測試掛鉤中呼叫 `await dbTesting.beforeEach()` 與 `await dbTesting.afterEach()` 來清理並在測試之間選擇性地重新植入資料表資料，並在清理階段呼叫 `await dbTesting.afterAll()`。若想在不截斷（truncate）整個資料庫的情況下實現交易層級隔離，請使用 `dbTesting.runInTransaction(async (trx) => ...)` 或 `dbTesting.runWithSavepoints(async (trx) => ...)` 包裹您的測試主體（請注意，在 `v0.4.49` 中，`createSavepoint` 與 `rollbackToSavepoint` 因為 `currentTransaction` 未設定而總是會擲出錯誤）。`assertDatabaseHas`、`assertDatabaseMissing` 與 `assertDatabaseCount` 會回傳 `Promise<boolean>`，且本身永遠不會擲出錯誤——請務必使用 `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)` 包裹它們。

**注意事項**：交易範圍的隔離僅涵蓋同一條連線上的查詢；跨越多條連線的測試將無法看到跨交易尚未提交的寫入。請將這類測試移至 E2E，或 await `DatabaseTestingModule.createIsolatedModule()`，該方法會回傳 `Promise<{ module, service?, cleanup }>`。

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

斷言生命週期順序、掛鉤觸發，以及清理與釋放流程。

## 資料庫整合 {#database-integration}

### 記憶體內 SQLite {#in-memory-sqlite}

當您需要快速、無外部相依性的記憶體內 SQLite 時，請搭配 `forceSqlite: true` 使用來自 `@omnitron-dev/testing/titan` 的 `createTestDatabase` 或 `withTestDatabase`：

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

適用情境：
- 測試以讀取為主，且未使用 Postgres 專屬功能。
- 執行速度優先於擬真度。

若未設定 `forceSqlite: true`，`createTestDatabase({ dialect: 'postgres' })` 會在 Docker 可用時自動啟動 Docker 容器，否則退回至記憶體內 SQLite（傳入 `requireDocker: true` 則會在無法使用時直接失敗，而非退回）。

### 真實 Postgres {#real-postgres}

當需要驗證 RLS、觸發程序、諮詢鎖（advisory locks）或 jsonb 查詢，或當結構描述為 Postgres 專屬時，請使用真實的 Postgres。共用測試堆疊可透過環境變數輔助函式取得：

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

當測試套件需要專屬執行個體而非共用堆疊時：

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

`port: 'auto'` 會向作業系統請求一個空閒連接埠，這也是多個測試套件能夠平行執行的關鍵——使用固定連接埠會導致彼此衝突，而且失敗訊息往往會指向一個測試從未選擇過的連接埠。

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
    const port = app.netron!.transportServers.get('http')!.port!;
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

這是最具價值的整合測試——真實的傳輸格式（wire format）、真實的序列化、真實的驗證機制、真實的中介軟體。這能捕捉到許多 mocked-RPC 測試所遺漏的大量錯誤。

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

`waitForEvents` 會依照請求的順序，為每個事件名稱解析出一個酬載（payload）。請**在觸發動作之前**先設定等待——這樣可以避免競爭條件。當您想要檢查所有已發出的事件而非只等待第一個事件時，替代方案是使用 `createEventSpy(bus, 'user.created')`。

## 自訂路由 {#custom-routes}

與 RPC 並存的自訂路由需要專屬的測試：

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron!.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

使用一般的 `fetch` 呼叫路由；並對狀態碼、標頭與回應主體進行斷言。

## 速度預算 {#speed-budget}

為了讓整合測試套件維持快速執行：

| 層級 | 每項測試的預算 |
| ---- | --------------- |
| 純模組 | <50 ms |
| 搭配記憶體內資料庫 | <100 ms |
| 搭配 Postgres 回滾 | <200 ms |
| 搭配真實 HTTP 往返 | <500 ms |
| 搭配 Docker 啟動 | 不納入一般測試套件 |

如果您的測試超過這些預算，代表單一測試可能測試了過多內容——請將測試拆分，或將其移至 E2E 測試。

## CI 考量事項 {#ci-considerations}

- **平行度**：Vitest 會依檔案分叉（fork）執行程序。同一檔案內的測試共用一個程序；跨檔案的測試則否。請盡量減少檔案層級的狀態。
- **資料庫連線數**：在測試設定中限制連線池大小；過多平行 worker 搭配過大的連線池會導致連線耗盡。
- **容器重用**：在 CI 中，建議跨執行重用 Docker 容器（以已知名稱標記且不自動停止）。
- **快照更新**：透過明確的 `pnpm test --update` 進行管制——切勿在 CI 中自動更新快照。

## 最佳實踐 {#best-practices}

- **一個測試，一種行為。** 失敗的測試應該指向單一的變更。
- **在整合測試中使用真實 DI**，而非存根。對 DI 使用存根會掩蓋接線（wiring）上的錯誤。
- **使用真實的 `Application` 生命週期**，而非模擬的掛鉤。
- **在邊界處進行覆寫**：郵件發送器、付款供應商、第三方 API。請勿覆寫內部服務。
- **模擬時鐘**，絕不使用 sleep。

## 反模式 {#anti-patterns}

- **對日誌輸出進行斷言。** 日誌內容容易變動；應對可觀察的狀態進行斷言。
- **對私有狀態進行斷言。** 請透過公開 API 進行內省（introspect）。
- **耦合測試執行順序。** 每項測試都必須能獨立運作。
- **在跨測試間共用應用程式**而未適當重設。跨測試的狀態洩漏極難察覺。
- **對非確定性輸出進行快照測試。** 時間戳記、ID、雜湊值——應予以排除或淨化（sanitise）。

## 延伸閱讀 {#see-also}

- [測試概觀](./index.md)
- [測試套件](./testing-package.md) — `createTestModule` 與資料庫測試 API
- [React 元件測試](./react.md)
- [跨執行時期測試](./cross-runtime.md)
- [Titan / 測試 / DI 覆寫](../titan/testing/di-overrides.md)
