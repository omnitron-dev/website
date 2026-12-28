---
sidebar_position: 3
id: "zh-tw/testing/integration"
slug: "/zh-tw/docs/testing/integration"
title: "整合測試模式"
description: "真實的 Application、模擬的邊界——可擴展的實作配方。"
locale: "zh-tw"
canonicalId: "testing/integration"
canonicalSha256: "1abefa63101bb562"
---

# 整合測試模式 {#integration-patterns}

大約有 70% 的錯誤都藏在整合層中。各模組透過真實的依賴注入（DI）連接在一起，但外部服務（資料庫、郵件寄送服務、金流服務商、S3）則以模擬實作取代。這一層擁有最高的訊噪比。

## 基礎模式 {#the-base-pattern}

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

- **`createTestModule`** 會根據你的模組、provider 覆寫與模擬物件組裝出一個容器。當測試需要完整的 `Application` 生命週期，而不僅僅是容器本身時，請對它呼叫 `createApplication()`。
- **`providers`** 接收 `[token, definition]` 配對，用於以模擬實作替換外部邊界服務。當你想要使用模擬物件而非類別時，`mocks` 則接收 `{ token, mock, spy? }` 項目。
- **`getContainer().resolve(...)`** 可取出任何相依項目（包含模擬實作），讓測試能夠檢查哪些方法曾被呼叫。
- **`cleanup()`** 會釋放容器及其啟動的所有資源。

交易隔離（transaction isolation）並不屬於此 API 的一部分——請在你的 `beforeEach`/`afterEach` 中，針對模組解析出的連線自行安排交易隔離，或為每個 worker 分配獨立的資料庫（見下文）。

## 模擬實作模式 {#fake-patterns}

### 模擬郵件寄送器 {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

僅需記錄呼叫內容，並在執行操作後對 `sent` 進行斷言即可。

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

對於**任何與時間相關的邏輯**——例如退避重試（backoff）、TTL、cron 排程、防抖動（debounce）——都應使用模擬計時器（fake timers）。真實時鐘會讓測試變得緩慢且不穩定。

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

[`msw`](https://mswjs.io/) 會在網路層進行攔截，無需修改應用程式程式碼。

## 資料庫隔離與清理 {#transaction-rollback-in-detail}

當測試套件需要可重複執行的結構（schema）清理、植入初始資料（seeding），或為每個測試套件建立隔離的 schema 時，請使用來自 `@omnitron-dev/testing/titan` 的 `DatabaseTestingModule.forTest(...)` 與 `DatabaseTestingService`：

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

在測試 hook 中呼叫 `await dbTesting.beforeEach()` 與 `await dbTesting.afterEach()`，即可在各個測試之間清理資料表並視需要重新植入初始資料；並在結束清理階段呼叫 `await dbTesting.afterAll()`。當測試將自身的 PostgreSQL 查詢包裹在交易（transaction）中時，`dbTesting.createSavepoint('sp1')` 與 `dbTesting.rollbackToSavepoint('sp1')` 能回滾巢狀變更，而不必清空整個資料庫；同時 `assertDatabaseHas`、`assertDatabaseMissing` 與 `assertDatabaseCount` 可直接驗證資料表中的資料列。

**注意事項**：交易範圍的隔離僅涵蓋同一條連線上的查詢；跨越多條連線的測試無法看到彼此交易中尚未提交的寫入資料。請將這類測試移至 E2E 測試，或改用 `DatabaseTestingModule.createIsolatedModule()`。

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

用於斷言生命週期順序、hook 觸發情況，以及資源清理與釋放。

## 資料庫整合 {#database-integration}

### 記憶體內 SQLite {#in-memory-sqlite}

當你需要快速、無外部相依性的記憶體內 SQLite 時，請搭配 `forceSqlite: true` 使用來自 `@omnitron-dev/testing/titan` 的 `createTestDatabase` 或 `withTestDatabase`：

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
- 測試以讀取操作為主，且未使用到 Postgres 專屬功能。
- 執行速度比真實性更重要。

若未設定 `forceSqlite: true`，`createTestDatabase({ dialect: 'postgres' })` 會在 Docker 可用時自動啟動一個 Docker 容器，否則退回使用記憶體內 SQLite（傳入 `requireDocker: true` 則會在無法使用時直接失敗，而非退回替代方案）。

### 真實的 Postgres {#real-postgres}

當測試涉及 RLS、觸發程序（triggers）、諮詢鎖（advisory locks）或 jsonb 查詢，或者 schema 屬於 Postgres 專屬格式時，請使用真實的 Postgres。共享的測試堆疊可透過環境輔助函式來連接：

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### 由 Docker 管理的測試資料庫 {#docker-managed-test-db}

當測試套件需要專屬的資料庫執行個體，而非使用共享堆疊時：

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
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'` 會向作業系統請求一個空閒連接埠，這讓多個測試套件能夠並行執行——固定連接埠會導致彼此衝突，且失敗訊息所指出的連接埠往往不是該測試實際挑選的。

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
    mod = createTestModule({ modules: [new AppModule()] });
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

這是價值最高的整合測試——涵蓋實際的傳輸格式、實際的序列化、實際的驗證機制與實際的 middleware。它能捕捉到大量模擬 RPC 測試所遺漏的錯誤。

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

`waitForEvents` 會依照請求的順序，為每個事件名稱解析出對應的一個 payload。請在觸發操作**之前**設定好等待——這樣就能避免競態條件（race condition）。若你想檢查所有發出的事件，而不只是等待第一個事件，則可改用 `createEventSpy(bus, 'user.created')`。

## 自訂路由 {#custom-routes}

與 RPC 並存的自訂路由需要專屬的測試：

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

使用一般的 `fetch` 呼叫該路由，並針對狀態碼、標頭與回應主體進行斷言。

## 速度預算 {#speed-budget}

為了讓整合測試套件維持高速執行：

| 層級 | 單一測試預算 |
| ---- | ------------ |
| 純模組 | <50 ms |
| 含記憶體內資料庫 | <100 ms |
| 含 Postgres 回滾 | <200 ms |
| 含真實 HTTP 往返 | <500 ms |
| 含 Docker 啟動引導 | 不納入一般測試套件 |

如果你的測試超出了這些預算，代表單一測試可能涵蓋了過多內容——請將測試拆分，或移至 E2E 測試。

## CI 注意事項 {#ci-considerations}

- **並行處理**：Vitest 會以檔案為單位 fork 子行程。同一個檔案內的測試會共享行程；跨檔案的測試則不會。請將檔案層級的狀態維持在最低限度。
- **資料庫連線**：請在測試設定中限制連線池大小；過多並行 worker 加上過大的連線池，會導致連線耗盡。
- **容器重複使用**：在 CI 環境中，建議跨執行重複使用 Docker 容器（標記為已知名稱，且不自動停止）。
- **快照更新**：必須透過明確的 `pnpm test --update` 指令才允許更新——切勿在 CI 中自動更新快照。

## 最佳實踐 {#best-practices}

- **一個測試，一種行為。** 失敗的測試應該明確指向單一變更。
- **整合測試中使用真實的 DI**，而非存根（stub）。對 DI 使用存根會掩蓋組裝接線上的錯誤。
- **使用真實的 `Application` 生命週期**，而非模擬的 hook。
- **只在邊界處進行覆寫**：例如郵件寄送服務、金流服務商、第三方 API。不要覆寫內部服務。
- **模擬時鐘**，絕不使用 sleep 等待。

## 反模式 {#anti-patterns}

- **對日誌輸出進行斷言。** 日誌內容容易變動，請改對可觀察的狀態進行斷言。
- **對私有狀態進行斷言。** 請使用公開 API 來檢查狀態。
- **耦合測試執行順序。** 每個測試都必須能夠獨立運作。
- **在測試之間共享 app** 而未妥善重置。跨測試的狀態外洩極難察覺。
- **對非確定性輸出使用快照測試。** 時間戳記、ID、雜湊值等——請予以排除或進行清理遮罩。

## 延伸閱讀 {#see-also}

- [測試概覽](./index.md)
- [Testing 套件](./testing-package.md) — `createTestModule` 與資料庫測試 API
- [React 元件測試](./react.md)
- [跨執行時期測試](./cross-runtime.md)
- [Titan / Testing / DI 覆寫](../titan/testing/di-overrides.md)
