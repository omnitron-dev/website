---
sidebar_position: 3
id: "zh-tw/testing/integration"
slug: "/zh-tw/docs/testing/integration"
title: "整合模式"
description: "真實的 Application、模擬的邊界——可規模化的實戰方案。"
locale: "zh-tw"
canonicalId: "testing/integration"
canonicalSha256: "e927caed7e9f97dc"
---

# 整合模式 {#integration-patterns}

整合層是約 70% 臭蟲潛藏的地方。各模組透過真實的 DI 串接在一起，但外部服務（資料庫、郵件寄送服務、金流服務供應商、S3）則以模擬實作替代。這是訊噪比最高的測試層級。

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

各部分說明：

- **`createTestModule`** 會從你的模組、提供者覆寫（override）與 mock 組裝出一個容器。當測試需要完整的 `Application` 生命週期，而不僅僅是容器本身時，請對其呼叫 `createApplication()`。
- **`providers`** 接收 `[token, definition]` 配對，用來將外部邊界服務替換為模擬實作（fake）。當你想要提供 mock 物件而非類別時，`mocks` 則接收 `{ token, mock, spy? }` 項目。
- **`getContainer().resolve(...)`** 可以取出任何相依項目，包括模擬實作，讓測試能夠檢查哪些方法被呼叫過。
- **`cleanup()`** 會處置（dispose）容器以及它所啟動的任何資源。

交易隔離不屬於此 API 的一部分——請在你自己的 `beforeEach`/`afterEach` 中，圍繞模組解析出的連線來安排交易隔離，或者為每個 worker 分配獨立的資料庫（見下文）。

## 模擬實作模式 {#fake-patterns}

### 模擬郵件服務 {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

只需記錄呼叫內容即可。在執行動作後針對 `sent` 進行斷言。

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

對於**任何與時間相關的邏輯**——如退避重試（backoff）、TTL、cron、防抖（debounce）——都應使用模擬計時器。真實時鐘會讓測試既緩慢又不穩定。

### 外部 HTTP 存根（Stub） {#stubbed-external-http}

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

## 交易回滾詳解 {#transaction-rollback-in-detail}

```typescript
app = await createTestApp({
  database: 'rollback',                  // implies wrapping
  modules:  [AppModule],
});
```

幕後運作原理：

```typescript
// Pseudo:
beforeEach: await db.exec('BEGIN');
afterEach:  await db.exec('ROLLBACK');
```

- 每個測試都以乾淨的資料庫狀態開始。
- 測試之間無須執行 `TRUNCATE`——速度提升數個數量級。
- 測試隔離是真實有效的（該交易只看得到種子資料，以及它自身寫入的資料）。

**注意事項**：跨越多個連線的測試將無法看到彼此寫入的資料（因為處於不同的交易中）。請將這類測試移至 E2E 層。

## 生命週期測試 {#lifecycle-test}

```typescript
it('runs onStart hooks in dependency order', async () => {
  const calls: string[] = [];

  class AModule implements OnStart {
    async onStart() { calls.push('A'); }
  }
  class BModule implements OnStart {
    async onStart() { calls.push('B'); }
  }

  const app = await createTestApp({
    modules: [
      { provide: 'A', useClass: AModule },
      { provide: 'B', useClass: BModule, dependencies: ['A'] },
    ],
  });
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await app.dispose();
});
```

用來斷言生命週期的執行順序、Hook 觸發與錯誤傳遞。

## 資料庫整合 {#database-integration}

### 記憶體內 SQLite {#in-memory-sqlite}

```typescript
app = await createTestApp({
  database: 'memory',                    // sqlite :memory:
  modules:  [AppModule],
});
```

適用時機：
- 測試以讀取為主，且未用到 Postgres 專屬功能。
- 速度優先於擬真度。

### 真實 Postgres {#real-postgres}

當測試涉及 RLS、觸發程序（trigger）、諮詢鎖（advisory lock）或 jsonb 查詢，或者結構描述（schema）為 Postgres 專屬時，請使用真實的 Postgres。可透過環境輔助函式存取共用的測試堆疊：

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker 管理的測試資料庫 {#docker-managed-test-db}

當測試套件需要獨立的資料庫執行個體，而非使用共用堆疊時：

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

`port: 'auto'` 會向作業系統請求一個空閒連接埠，這讓多個測試套件能夠平行執行——使用固定連接埠會導致彼此衝突，且失敗訊息所顯示的連接埠甚至不是該測試自己選定的。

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

這是最具價值的整合測試——涵蓋真實的傳輸格式（wire format）、真實的序列化、真實的驗證機制與真實的中介軟體。它能捕捉到大量在 mock RPC 測試中會漏掉的臭蟲。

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

`waitForEvents` 會依照請求的事件名稱順序，為每個事件解析並回傳一個 payload。請在觸發動作**之前**設定好等待——這樣可避免競爭條件（race condition）。若你想檢查所有發出的事件而非僅等待第一個事件，可以使用替代方案 `createEventSpy(bus, 'user.created')`。

## 自訂路由 {#custom-routes}

與 RPC 並存的自訂路由也需要各自的測試：

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.getPort('http');

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

直接使用原生的 `fetch` 呼叫該路由，並針對狀態碼、標頭與回應主體進行斷言。

## 速度預算 {#speed-budget}

為了維持整合測試套件的執行速度：

| 層級 | 單一測試時間預算 |
| ---- | --------------- |
| 純模組（Bare module） | <50 ms |
| 搭配記憶體內資料庫 | <100 ms |
| 搭配 Postgres 回滾 | <200 ms |
| 搭配真實 HTTP 往返 | <500 ms |
| 搭配 Docker 啟動 | 不納入一般測試套件 |

如果超出上述預算，代表單一測試可能涵蓋了過多內容——請拆分測試或將其移至 E2E。

## CI 注意事項 {#ci-considerations}

- **平行處理**：Vitest 會為每個檔案建立獨立程序（fork）。同一檔案內的測試共用一個程序；不同檔案之間的測試則不會。請將檔案層級的狀態維持在最低限度。
- **資料庫連線**：在測試設定中限制連線池大小；大量平行 worker 加上過大的連線池會導致連線耗盡。
- **容器重複使用**：在 CI 環境中，建議跨次執行重複使用 Docker 容器（標記為已知名稱並設定不自動停止）。
- **快照更新**：必須透過明確執行 `pnpm test --update` 來更新——切勿在 CI 中自動更新。

## 最佳實務 {#best-practices}

- **一個測試，一種行為。** 失敗的測試應該明確指向單一變更。
- **在整合測試中使用真實的 DI**，而非存根（stub）。DI 的存根會掩蓋相依組裝的臭蟲。
- **使用真實的 Application** 生命週期，而非 mock 掉的 Hook。
- **僅在邊界進行覆寫**：例如郵件服務、金流服務供應商、第三方 API。不要覆寫內部服務。
- **模擬時鐘**，絕不使用 sleep。

## 反模式 {#anti-patterns}

- **對日誌輸出進行斷言。** 日誌內容會變動；應針對可觀測的狀態進行斷言。
- **對私有狀態進行斷言。** 請使用公開 API 來檢查內部狀態。
- **耦合測試執行順序。** 每個測試都必須能獨立運作。
- **在測試之間共用應用程式執行個體**卻未妥善重置。跨測試的狀態洩漏極為隱蔽且難以排查。
- **對非確定性輸出進行快照測試。** 時間戳記、ID、雜湊值等——應加以排除或進行清理（sanitise）。

## 延伸閱讀 {#see-also}

- [測試概覽](./index.md)
- [Testing 套件](./testing-package.md) — `createTestApp` API
- [React 元件測試](./react.md)
- [跨執行時期測試](./cross-runtime.md)
- [Titan / 測試 / DI 覆寫](../titan/testing/di-overrides.md)
