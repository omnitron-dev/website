---
sidebar_position: 3
id: "zh-tw/testing/integration"
slug: "/zh-tw/docs/testing/integration"
title: "整合測試模式"
description: "真實的 Application、模擬的邊界——可擴充的測試實戰配方。"
locale: "zh-tw"
canonicalId: "testing/integration"
canonicalSha256: "9e09319977dc1322"
---

# 整合測試模式 {#integration-patterns}

整合測試層是約 70% 臭蟲潛伏的地方。模組之間透過真實的 DI 串接，但外部服務（資料庫、郵件服務、金流服務、S3）則以模擬（fake）取代。這一層擁有最高的訊噪比。

## 基本模式 {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `TestModuleOptions.modules` expects `IModule` instances (for example
    // `new AppModule()` or an object implementing `IModule`), not bare `@Module`
    // class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
      providers: [
        [MAILER_TOKEN, { useClass: FakeMailer }],
        [PAYMENT_PROVIDER, { useClass: FakeProvider }],
      ],
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('happy path', async () => {
    const container = mod.getContainer();
    const users = container.resolve(UsersService);
    const mailer = container.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

組成要素：

- **`createTestModule`** 會根據你的模組、provider 覆寫與模擬物件組裝出一個 DI 容器，供你透過 `mod.getContainer()` 進行容器層級的測試。當測試需要完整的 `Application` 生命週期（`start()` / `stop()`、模組 hook、Netron 監聽器）時，請直接使用 `Application.create({ modules, providers, disableGracefulShutdown: true })` 建立（參閱 [`TestModule.createApplication()` 注意事項](./testing-package.md#createtestmoduleoptions--testmodule)）。
- **`providers`** 接收 `[token, definition]` 配對，用於將外部邊界服務替換為模擬實作（fake）。當你想提供模擬物件而非類別時，`mocks` 則接收 `{ token, mock, spy? }` 項目。
- **`getContainer().resolve(...)`** 可以取出任何相依項目，包括模擬實作，讓測試能檢查哪些方法曾被呼叫。
- **`cleanup()`** 會釋放容器及其啟動的所有資源。

交易隔離（transaction isolation）並不包含在此 API 中——請自行在 `beforeEach`/`afterEach` 中針對模組解析出的連線進行處理，或是為每個 worker 配置獨立的資料庫（見下文）。

## 模擬模式 {#fake-patterns}

### 模擬郵件服務 {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

僅記錄呼叫內容。在執行操作後對 `sent` 進行斷言即可。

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

對於**任何與時間相關的邏輯**——例如退避（backoff）、TTL、cron、防抖（debounce）——都應使用模擬計時器。真實時鐘會讓測試變慢且不穩定。

### 虛設外部 HTTP {#stubbed-external-http}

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

當測試套件需要可重複的 schema 清理、資料填充（seeding）或每個套件獨立隔離的 schema 時，請使用來自 `@omnitron-dev/testing/titan` 的 `DatabaseTestingModule.forTest(...)` 與 `DatabaseTestingService`：

```typescript
import {
  createTestModule,
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

const mod = createTestModule({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    new AppModule(),
  ],
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await mod.getContainer().resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

在測試 hook 中呼叫 `await dbTesting.beforeEach()` 與 `await dbTesting.afterEach()`，即可在各個測試之間清理並選擇性地重新填充資料表，並在清理階段呼叫 `await dbTesting.afterAll()`。當測試將自己的 PostgreSQL 查詢包裹在交易中時，`dbTesting.createSavepoint('sp1')` 與 `dbTesting.rollbackToSavepoint('sp1')` 可以回滾巢狀變更，而不需清空整個資料庫。`assertDatabaseHas`、`assertDatabaseMissing` 與 `assertDatabaseCount` 會回傳 `Promise<boolean>`，且本身不會拋出錯誤——請務必將它們包裹在 `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)` 中。

**注意事項**：交易範圍的隔離僅涵蓋同一條連線上的查詢；跨越多條連線的測試無法跨交易看到未提交的寫入。請將這類測試移至 E2E，或是 await `DatabaseTestingModule.createIsolatedModule()`，它會回傳 `Promise<{ module, service?, cleanup }>`。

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

斷言生命週期順序、hook 觸發以及清理釋放流程。

## 資料庫整合 {#database-integration}

### 記憶體內 SQLite {#in-memory-sqlite}

當你想要快速、無外部相依性的記憶體內 SQLite 時，請搭配 `forceSqlite: true` 使用來自 `@omnitron-dev/testing/titan` 的 `createTestDatabase` 或 `withTestDatabase`：

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      new AppModule(),
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

適用時機：
- 測試以讀取為主，且未使用 Postgres 特有功能。
- 速度優先於擬真度。

若未設定 `forceSqlite: true`，`createTestDatabase({ dialect: 'postgres' })` 會在 Docker 可用時自動啟動 Docker 容器，否則退回使用記憶體內 SQLite（傳入 `requireDocker: true` 可改為直接失敗而非退回）。

### 真實 Postgres {#real-postgres}

當 RLS、觸發程序（trigger）、諮詢鎖（advisory lock）或 jsonb 查詢很重要，或者 schema 為 Postgres 專用時，請使用真實的 Postgres。共用測試堆疊可透過環境變數輔助函式存取：

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker 託管的測試資料庫 {#docker-managed-test-db}

當測試套件需要獨立執行個體而非共用堆疊時：

```typescript
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(() => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` }]],
  });
});
```

`port: 'auto'` 會向作業系統請求空閒連接埠，這讓多個測試套件能夠並行執行——固定連接埠會導致衝突，而且失敗訊息中顯示的連接埠會是測試從未選擇過的值。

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

這是價值最高的整合測試——涵蓋實際的傳輸格式、實際的序列化、實際的身份驗證與實際的中介軟體。它能捕捉到模擬 RPC 測試所遺漏的一大類臭蟲。

## 事件驅動斷言 {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const container = mod.getContainer();
  const bus = container.resolve(EVENT_BUS_TOKEN);
  const users = container.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` 會依照請求的順序，為每個事件名稱解析出一個 payload。請**在觸發操作之前**先設定等待——這樣可以避免競爭條件。當你想檢查所有發出的事件而非只等待第一個事件時，可以改用 `createEventSpy(bus, 'user.created')`。

## 自訂路由 {#custom-routes}

與 RPC 並存的自訂路由需要各自獨立的測試：

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

使用普通的 `fetch` 呼叫該路由；針對狀態碼、標頭與回應主體進行斷言。

## 速度預算 {#speed-budget}

為了讓整合測試套件保持快速：

| 層級 | 每個測試的時間預算 |
| ---- | ------------------ |
| 純模組 | <50 ms |
| 搭配記憶體內資料庫 | <100 ms |
| 搭配 Postgres 回滾 | <200 ms |
| 搭配真實 HTTP 往返 | <500 ms |
| 搭配 Docker 啟動 | 不納入一般測試套件 |

如果你超過了這些預算，代表單一測試可能涵蓋過多內容——請拆分測試或將其移至 E2E。

## CI 注意事項 {#ci-considerations}

- **並行處理**：Vitest 會為每個檔案建立獨立的 fork 程序。同一個檔案內的測試共用一個程序；不同檔案之間的測試則不共用。請將檔案層級的狀態維持在最低限度。
- **資料庫連線**：在測試設定中限制連線池大小；大量並行 worker 加上過大的連線池會導致連線耗盡。
- **容器重複使用**：在 CI 中，建議跨次執行重複使用 Docker 容器（以已知名稱標記且不自動停止）。
- **快照更新**：必須透過明確的 `pnpm test --update` 來觸發——切勿在 CI 中自動更新。

## 最佳實務 {#best-practices}

- **一個測試，一個行為。** 失敗的測試應該只指向單一變更。
- **在整合測試中使用真實 DI**，而非 stub。DI 的 stub 會掩蓋組裝接線上的臭蟲。
- **使用真實的 Application 生命週期**，而非模擬的 hook。
- **僅在邊界處覆寫**：郵件服務、金流服務、第三方 API。切勿覆寫內部服務。
- **模擬時鐘**，絕不使用 sleep。

## 反模式 {#anti-patterns}

- **對日誌輸出進行斷言。** 日誌內容會變動；應對可觀察的狀態進行斷言。
- **對私有狀態進行斷言。** 請使用公開 API 進行檢視。
- **耦合測試執行順序。** 每個測試都必須能夠獨立運作。
- **在未妥善重設的情況下跨測試共用 app。** 跨測試的狀態洩漏非常難以察覺。
- **對非確定性輸出進行快照測試。** 時間戳記、ID、雜湊值等——請予以排除或淨化。

## 延伸閱讀 {#see-also}

- [測試概覽](./index.md)
- [測試套件](./testing-package.md) — `createTestModule` 與資料庫測試 API
- [React 元件測試](./react.md)
- [跨執行時期測試](./cross-runtime.md)
- [Titan / 測試 / DI 覆寫](../titan/testing/di-overrides.md)
