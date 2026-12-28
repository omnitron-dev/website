---
sidebar_position: 1
id: "zh-tw/titan/testing/overview"
slug: "/zh-tw/docs/titan/testing/overview"
title: "測試"
description: "單元、整合與端對端測試——可擴展的測試模式。"
locale: "zh-tw"
canonicalId: "titan/testing/overview"
canonicalSha256: "f0078e4972846d42"
---

# 測試 {#testing}

Titan 的設計適合在三個層級進行測試，每個層級都有明確的用途：

| 層級 | 測試對象 | 速度 |
| ----------- | ------------------------------------------------------ | ------------- |
| 單元測試 | 單一類別搭配模擬相依性 | <1 ms / 測試 |
| 整合測試 | 透過容器的多個類別與真實的假物件 | 10 ms / 測試 |
| 端對端測試 | 透過真實傳輸層與真實後端的完整應用程式 | 100 ms / 測試 |

測試金字塔：大量的單元測試、較少的整合測試，以及更少的端對端（e2e）測試。

本頁為測試文件的入口。詳細內容請參閱：

- [DI 覆寫](./di-overrides.md) — 透過容器進行模擬（mocking）的模式。
- [整合測試](./integration.md) — 局部應用程式啟動、使用真實的 ConfigModule 與 LoggerModule，並模擬其餘所有元件。

## 單元測試模式 {#the-unit-test-pattern}

`@Service` 本質上就是一個類別。像測試一般類別那樣測試它：

```typescript
import { describe, it, expect, vi } from 'vitest';

describe('UsersService', () => {
  it('returns the user when found', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue({ id: 'u_1', email: 'x' }) };
    const logger = { info: vi.fn() };

    const svc = new UsersService(repo as any, logger as any);

    const user = await svc.findById('u_1');
    expect(user).toEqual({ id: 'u_1', email: 'x' });
    expect(repo.findById).toHaveBeenCalledWith('u_1');
  });

  it('throws NOT_FOUND when missing', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue(null) };
    const svc    = new UsersService(repo as any, { info: vi.fn() } as any);

    await expect(svc.findById('missing')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
```

不需要容器、不需要 Application，也不需要 Netron。只需要該類別與它的相依性。

這是測試**商業邏輯**最適合的層級。它們在微秒內即可執行完畢，你可以擁有數千個單元測試。

## 何時使用容器 {#when-to-use-the-container}

在以下情況請使用容器（與真實的 `Application`）：

- 你正在測試**接線** — 這個模組是否確實匯出了正確的提供者？
- 你正在測試**生命週期** — 我的 `onInit` 是否在資料庫連線之後執行？
- 你正在測試**裝飾器** — `@Cache` 是否真的在快取命中時短路回傳？

針對以上所有情境，請參閱 [DI 覆寫](./di-overrides.md)與[整合測試](./integration.md)。

## 何時使用端對端測試 {#when-to-go-end-to-end}

端對端測試會啟動真實的 `Application`、綁定真實的傳輸層，並以第二個 `Netron` 作為用戶端來驅動它。請節制使用——它們能捕捉單元測試會遺漏的傳輸格式（wire-format）與傳輸層錯誤，但執行速度較慢。

（來自 `@omnitron-dev/netron-browser` 的 `NetronClient` 是*瀏覽器端*用戶端。它也能對同一個伺服器運作，但 Node 測試並不需要它，且會因此引入額外的套件相依性。）

模式：

```typescript
import { Application } from '@omnitron-dev/titan';
import { Netron } from '@omnitron-dev/titan/netron';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

let app: Application;
let client: Netron;

beforeAll(async () => {
  app = await Application.create(AppModule, { disableGracefulShutdown: true });

  // Register the transport BEFORE app.start(): starting the application
  // starts Netron, and a second netron.start() throws "Netron already
  // started". There is no `netron` option on Application.create that binds
  // a server for you — the options bag has an index signature, so anything
  // you invent there is accepted and ignored.
  const netron = app.netron!;
  netron.registerTransport('http', () => new HttpTransport());
  netron.registerTransportServer('http', {
    name: 'http',
    options: { host: '127.0.0.1', port: 0 },   // 0 = pick a free port
  });
  await app.start();

  const port = netron.transportServers.get('http')!.port;

  client = new Netron(logger, {});
  client.registerTransport('http', () => new HttpTransport());
  await client.start();
});

afterAll(async () => {
  await client.stop();
  await app.stop();
});

it('end-to-end: create + find', async () => {
  const port  = app.netron!.transportServers.get('http')!.port;
  const peer  = await client.connect(`http://127.0.0.1:${port}`);
  const users = await peer.queryInterface<UsersService>('users@1.0.0');

  const user  = await users.create({ email: 'ada@x.com' });
  const found = await users.findById(user.id);
  expect(found).toEqual(user);
});
```

在除錯之前值得先了解的兩個細節：

- **`transportServers.get('http')!.port`** 是已綁定的連接埠——當設定為 `port: 0` 時，它會是作業系統所選取的連接埠。該伺服器也有一個 `address` 屬性，但它是一個**存放主機名稱的字串**，而非 `net.Server` 風格的 `address()` 方法；直接呼叫它會拋出例外。
- **註冊順序至關重要。** `app.start()` 會啟動 Netron，因此之後才註冊的傳輸層永遠不會被綁定，而且 `netron.start()` 會回報 `Netron already started`。

## 適當的比例 {#the-right-ratio}

一個典型的 Titan 服務最終會有以下測試比例：

- **80% 單元測試** — 快速、專注且僅涵蓋商業邏輯。
- **15% 整合測試** — 接線、生命週期與模組組合。
- **5% 端對端測試** — 透過網路傳輸的正常路徑（happy path）。

如果你發現自己為單一服務撰寫了大量的整合測試，代表這個服務承擔了過多職責，請將它拆分。

[整合測試](./integration.md)會在真實的傳輸層上執行運行中的應用程式。
