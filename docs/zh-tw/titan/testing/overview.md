---
sidebar_position: 1
id: "zh-tw/titan/testing/overview"
slug: "/zh-tw/docs/titan/testing/overview"
title: "測試"
description: "單元測試、整合測試與端對端測試——可擴展的測試模式。"
locale: "zh-tw"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# 測試 {#testing}

Titan 的設計支援在三個層級進行測試，每個層級各有其明確目的：

| 層級       | 測試內容                                               | 速度          |
| ---------- | ------------------------------------------------------ | ------------- |
| 單元測試   | 單一類別搭配模擬相依項目                               | <1 ms / 測試  |
| 整合測試   | 透過容器測試多個類別，搭配真實的假物件                 | 10 ms / 測試  |
| 端對端測試 | 透過真實傳輸層與真實後端測試整個應用程式               | 100 ms / 測試 |

測試金字塔的原則是：大量單元測試、較少整合測試、更少的端對端測試。

本頁為入門指南，詳細說明請參閱：

- [DI 覆寫](./di-overrides.md) — 透過容器進行模擬的模式。
- [整合測試](./integration.md) — 部分啟動應用程式，使用真實的 ConfigModule 與 LoggerModule，其餘皆以假物件取代。

## 單元測試模式 {#the-unit-test-pattern}

`@Service` 本質上就是一個類別，就像測試一般類別一樣測試它：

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

不需要容器、不需要應用程式、也不需要 Netron。只需要該類別與其相依項目即可。

這是測試**商業邏輯**最適合的層級。它們以微秒級的速度執行，您可以撰寫數以千計的測試。

## 何時使用容器 {#when-to-use-the-container}

在以下情況請使用容器（以及真實的 `Application`）：

- 測試**接線** — 這個模組是否確實匯出了正確的提供者？
- 測試**生命週期** — 我的 `onInit` 是否在資料庫連線後才執行？
- 測試**裝飾器** — `@Cacheable`（來自 `@omnitron-dev/titan-cache`）在快取命中時是否確實會短路直接回傳？

關於這些情境的詳細說明，請參閱 [DI 覆寫](./di-overrides.md)與[整合測試](./integration.md)。

## 何時進行端對端測試 {#when-to-go-end-to-end}

端對端測試會啟動真實的 `Application`、繫結真實的傳輸層，並使用另一個作為用戶端的 `Netron` 來驅動測試。請節制使用 — 它們能捕捉單元測試會遺漏的傳輸格式與傳輸層臭蟲，但執行速度較慢。

（來自 `@omnitron-dev/netron-browser` 的 `NetronClient` 是*瀏覽器*用戶端。它同樣可對相同的伺服器運作，但 Node 測試並不需要它，且若使用會需要額外引入相依套件。）

模式如下：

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

在除錯之前有兩個值得注意的細節：

- **`transportServers.get('http')!.port`** 是繫結後的連接埠 — 當設定 `port: 0` 時，它會是作業系統所選取的連接埠。該伺服器也有一個 `address` 屬性，但它是**儲存主機位址的字串**，而非 `net.Server` 風格的 `address()` 方法；直接呼叫它會拋出錯誤。
- **註冊順序至關重要。** `app.start()` 會啟動 Netron，因此在其後註冊的傳輸層永遠不會被繫結，且 `netron.start()` 會回報 `Netron already started`。

## 合適的比例 {#the-right-ratio}

一個典型的 Titan 服務最終通常會有：

- **80% 單元測試** — 快速、專注，且僅測試商業邏輯。
- **15% 整合測試** — 接線、生命週期與模組組合。
- **5% 端對端測試** — 透過網路傳輸的主要正常路徑。

如果您發現自己為單一服務撰寫了大量整合測試，代表該服務承擔了過多職責，請將其拆分。

[整合測試](./integration.md)會以假的基礎設施啟動真實的 `Application`，並透過容器測試服務。
