---
sidebar_position: 3
id: "zh-tw/testing/integration"
slug: "/zh-tw/docs/testing/integration"
title: "整合測試模式"
description: "真實的 Application 與模擬邊界 — 可擴展的整合測試實戰配方。"
locale: "zh-tw"
canonicalId: "testing/integration"
canonicalSha256: "3f61bffeb4e0d74e"
---

# 整合測試模式 {#integration-patterns}

整合測試層是約 70% 臭蟲藏身的地方。各模組透過真實的 DI 串接起來，但外部服務（資料庫、郵件發送器、金流供應商、S3）則以假物件取代。這是訊噪比最高的一層測試。

## 基本模式 {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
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

組成部分：

- **`createTestModule`** 會從你的模組、provider 覆寫項目與 mock 建立容器。當測試需要完整的 `Application` 生命週期，而不只是容器本身時，請在它上面呼叫 `createApplication()`。
- **`providers`** 接收 `[token, definition]` 配對，並將外部邊界服務替換為假物件。當你需要 mock 物件而非類別時，`mocks` 則接收 `{ token, mock, spy? }` 項目。
- **`getContainer().resolve(...)`** 可取出任何已註冊項目（包含假物件），讓測試能夠檢查哪些方法被呼叫過。
- **`cleanup()`** 會釋放容器以及它所啟動的任何資源。

交易隔離不屬於此 API 的一部分 — 請在模組解析出的連線周圍，於你自己的 `beforeEach`/`afterEach` 中自行安排交易隔離，或是為每個 worker 指派各自的資料庫（見下文）。

## 假物件模式 {#fake-patterns}

### 假郵件發送器 {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

單純記錄呼叫內容。在動作執行後對 `sent` 進行斷言即可。

### 假時鐘 {#fake-clock}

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

對於**任何與時間相關的邏輯** — 退避重試（backoff）、TTL、cron、防抖（debounce） — 請使用假計時器。真實時鐘會讓測試變得緩慢且不穩定。

### 外部 HTTP 存根 {#stubbed-external-http}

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

當測試套件需要可重複執行的 schema 清理、資料植入（seeding）或每個套件獨立隔離的 schema 時，請使用 `@omnitron-dev/testing/titan` 中的 `DatabaseTestingModule.forTest(...)` 與 `DatabaseTestingService`：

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
    AppModule,
  ],
});

const dbTesting = mod.getContainer().resolve(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

在你的測試 hook 中呼叫 `await dbTesting.beforeEach()` 與 `await dbTesting.afterEach()`，以便在測試之間清理資料表並選擇性重新植入種子資料，並在卸載（teardown）時呼叫 `await dbTesting.afterAll()`。當測試將自己的 PostgreSQL 查詢包裹在交易內時，`dbTesting.createSavepoint('sp1')` 與 `dbTesting.rollbackToSavepoint('sp1')` 可以回滾巢狀變更而無須清空整個資料庫，同時 `assertDatabaseHas`、`assertDatabaseMissing` 與 `assertDatabaseCount` 則可直接驗證儲存的資料列。

**注意事項**：以交易為範圍的隔離僅涵蓋同一條連線上的查詢；跨越多條連線的測試將無法看到彼此交易中尚未提交的寫入。請將這類測試移至 E2E，或改用 `DatabaseTestingModule.createIsolatedModule()`。

## 生命週期測試 {#lifecycle-test}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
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

  const mod = createTestModule({ modules: [new AModule(), new BModule()] });
  const app = await mod.createApplication();
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await mod.cleanup();
});
```

驗證生命週期順序、hook 觸發以及清理釋放行為。

## 資料庫整合 {#database-integration}

### 記憶體內 SQLite {#in-memory-sqlite}

當你需要快速且無外部相依性的記憶體內 SQLite 時，請搭配 `forceSqlite: true` 使用 `@omnitron-dev/testing/titan` 中的 `createTestDatabase` 或 `withTestDatabase`：

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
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
- 測試以讀取為主，且未使用 Postgres 專屬功能。
- 速度優先於擬真度。

若未指定 `forceSqlite: true`，`createTestDatabase({ dialect: 'postgres' })` 會在 Docker 可用時自動啟動 Docker 容器，否則退回使用記憶體內 SQLite（傳入 `requireDocker: true` 可改為在無法使用時失敗而不退回）。

### 真實 Postgres {#real-postgres}

當 RLS、觸發程序（triggers）、諮詢鎖（advisory locks）或 jsonb 查詢很重要，或是 schema 為 Postgres 專屬時，請使用真實的 Postgres。可透過環境輔助函式存取共用的測試堆疊：

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker 管理的測試資料庫 {#docker-managed-test-db}

當測試套件需要專屬的執行個體而非共用堆疊時：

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
  mod = createTestModule({
    modules: [AppModule],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` 會向作業系統請求一個可用連接埠，這也是多個測試套件得以平行執行的關鍵 — 固定連接埠會導致彼此衝突，且失敗訊息往往只會報出測試從未指定的連接埠。

## Netron 整合測試 {#netron-integration-tests}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';
import type { Application } from '@omnitron-dev/titan';

describe('end-to-end users service', () => {
  let mod: TestModule;
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    mod = createTestModule({ modules: [AppModule] });
    app = await mod.createApplication();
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
    await mod.cleanup();
  });

  it('returns a user over the wire', async () => {
    const users = await client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

這是價值最高的整合測試 — 涵蓋真實的傳輸格式（wire format）、真實的序列化、真實的驗證機制與真實的中介軟體（middleware）。能抓出許多被 mock RPC 測試漏掉的大量臭蟲。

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

`waitForEvents` 會依照請求的順序，針對每個事件名稱解析出一個 payload。請在觸發動作**之前**就先設定好等待 — 以避免競態條件。當你想檢查所有已發出的事件，而不只是等待第一個事件時，可改用 `createEventSpy(bus, 'user.created')`。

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

使用單純的 `fetch` 呼叫該路由；並針對狀態碼、標頭與回應主體進行斷言。

## 速度預算 {#speed-budget}

為了讓整合測試套件維持快速執行：

| 層級 | 單一測試預算 |
| ---- | --------------- |
| 單純模組 | <50 ms |
| 搭配記憶體內資料庫 | <100 ms |
| 搭配 Postgres 回滾 | <200 ms |
| 搭配真實 HTTP 往返 | <500 ms |
| 搭配 Docker 啟動 | 不納入一般測試套件 |

如果你超出了這些預算，代表單一測試涵蓋了過多內容 — 請拆分測試或將其移至 E2E。

## CI 注意事項 {#ci-considerations}

- **平行處理**：Vitest 會以檔案為單位進行 fork。同一個檔案內的測試共用同一個行程；不同檔案的測試則否。請盡量減少檔案層級的狀態。
- **資料庫連線數**：在測試設定中限制連線池大小；過多平行 worker 加上大型連線池會導致連線耗盡。
- **容器重複使用**：在 CI 中，建議跨次執行重複使用 Docker 容器（標記為已知名稱並關閉自動停止）。
- **快照更新**：必須由明確的 `pnpm test --update` 指令觸發 — 絕對不要在 CI 中自動更新快照。

## 最佳實務 {#best-practices}

- **一個測試，一種行為。** 失敗的測試應該只指向單一變更。
- **在整合測試中使用真實 DI**，而非 stub。DI 的 stub 會掩蓋接線（wiring）錯誤。
- **使用真實的 Application** 生命週期，而非 mock hook。
- **僅在邊界進行覆寫**：郵件發送器、金流供應商、第三方 API。不要覆寫內部服務。
- **使用假時鐘**，絕不使用 sleep。

## 反模式 {#anti-patterns}

- **對日誌輸出進行斷言。** 日誌格式會變動；應對可觀察的狀態進行斷言。
- **對私有狀態進行斷言。** 請使用公開 API 進行內部狀態檢視。
- **耦合測試順序。** 每個測試都必須能夠獨立運作。
- **在測試之間共用 app** 且未妥善重設。跨測試的狀態外洩極難察覺。
- **對非確定性輸出進行快照測試。** 時間戳記、ID、雜湊值 — 請排除或進行清理遮罩。

## 延伸閱讀 {#see-also}

- [測試總覽](./index.md)
- [Testing 套件](./testing-package.md) — `createTestModule` 與資料庫測試 API
- [React 元件測試](./react.md)
- [跨執行時期測試](./cross-runtime.md)
- [Titan / Testing / DI 覆寫](../titan/testing/di-overrides.md)
