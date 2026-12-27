---
sidebar_position: 1
id: "zh-tw/testing/index"
slug: "/zh-tw/docs/testing"
title: "概觀"
description: "如何測試建構在此技術堆疊上的應用程式 — 單元、整合、跨執行時期與 E2E 測試。"
locale: "zh-tw"
canonicalId: "testing/index"
canonicalSha256: "e24eb187db85056f"
---

# 測試 {#testing}

這是一份針對此技術堆疊的務實測試指南，涵蓋四個層級——從單一類別的單元測試，到透過真實 Netron 用戶端驅動真實 React 應用程式的 E2E 測試。

## 測試金字塔 {#the-pyramid}

```mermaid
flowchart TB
  E2E[E2E — Playwright<br/>real browser, real daemon, real DB]
  Integration[Integration — Vitest<br/>real Application, in-memory infra]
  Module[Module — Vitest<br/>real DI container, mocked deps]
  Unit[Unit — Vitest<br/>plain classes, no DI]

  Unit --> Module --> Integration --> E2E

  style Unit fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  style Module fill:#fff8e1,stroke:#fb8c00,color:#e65100
  style Integration fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  style E2E fill:#fce4ec,stroke:#d81b60,color:#880e4f
```

| 層級 | 測試內容 | 工具 | 速度 | 適用時機 |
| ----- | ---- | ---- | ----- | ---- |
| **單元（Unit）** | 單一類別 / 函式 | Vitest | μs–ms | 純邏輯 |
| **模組（Module）** | DI 圖 + 模擬物件 | Vitest + `Application.create({ overrides })` | ms | 服務互動 |
| **整合（Integration）** | 真實應用程式、記憶體內基礎設施 | Vitest + Titan 測試工具 | 數十 ms | 跨模組流程 |
| **E2E** | 真實守護行程、真實用戶端 | Vitest / Playwright | 秒級 | 完整系統 |

## 工具鏈 {#tooling}

| 套件 | 角色 |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | 測試執行器。原生支援 ESM、TypeScript 且速度極快。 |
| [`@omnitron-dev/testing`](./testing-package.md) | 跨執行時期輔助函式 + 非同步原語 + Titan 專屬測試黏合層 |
| [`@playwright/test`](https://playwright.dev/) | E2E 瀏覽器自動化工具，供網頁應用程式使用。 |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider`，用於呼叫 Netron 的 React 元件 |
| 測試裝置資料庫 | 具備真實應用程式遷移的專屬 PostgreSQL 資料庫；絕不使用執行中守護行程的資料庫 |

Omnitron SQL 整合測試套件會在測試 PostgreSQL 伺服器上為每個套件建立一個資料庫，並在完成後將其刪除。`pnpm test:ci` 負責管理完整工作區執行期間的測試服務。若缺少測試伺服器，系統會回報為略過（skip）並附上原因；這並不代表 SQL 行為已通過驗證。

## 檔案位置規劃 {#what-lives-where}

- **單元 + 模組測試** 放在程式碼旁邊：`src/foo.ts` +
  `src/__tests__/foo.test.ts`。
- **整合測試** 放在 `<package>/test/` 或 `<app>/test/`。
- **E2E 測試** 放在 `<app>/e2e/`（依慣例使用 Playwright）。
- **效能 + 負載測試** 放在 `<package>/benchmark/`。

## 四篇核心文件 {#the-four-pages}

| 頁面 | 涵蓋內容 |
| ---- | -------------- |
| [測試套件參考](./testing-package.md) | `@omnitron-dev/testing` API — 非同步輔助函式、執行時期轉接器、模擬原語 |
| [整合測試模式](./integration.md) | `Application.create({ overrides })`、記憶體內資料庫、虛擬時鐘、交易回滾 |
| [跨執行時期測試](./cross-runtime.md) | 同一份測試原始碼在 Node + Bun + Deno 上執行 |
| [React 元件測試](./react.md) | `TestNetronProvider`、`createMockService`、Suspense、錯誤邊界 |

此外還有各模組的測試參考文件：
[Titan / 測試 / 模組](../titan/testing/modules.md) —
提供該頁所涵蓋模組的模擬（mock）配方。

## 快速參考 — 每個層級一個範例測試 {#quick-reference--one-test-per-level}

### 單元測試 {#unit}

```typescript
import { describe, it, expect } from 'vitest';
import { calculateInvoiceTotal } from './invoice.js';

describe('calculateInvoiceTotal', () => {
  it('sums line items with tax', () => {
    expect(calculateInvoiceTotal([
      { qty: 2, price: '10.00', taxRate: 0.08 },
      { qty: 1, price: '5.00',  taxRate: 0.08 },
    ])).toBe('27.00');
  });
});
```

沒有 DI、沒有非同步、沒有模擬物件 — 只有純函式及其預期結果。

### 模組測試 {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container, Scope } from '@omnitron-dev/titan/nexus';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  it('reads from the repo', async () => {
    const container = new Container();
    const fakeRepo  = { findById: vi.fn().mockResolvedValue(MOCK_USER) };

    // Container.register takes the token separately — the { provide, … }
    // form is for a module's `providers` array, not for this call.
    container.register(UserRepo, { useValue: fakeRepo });
    container.register(UsersService);          // a bare class is its own token

    const service = await container.resolveAsync(UsersService);
    const user    = await service.findById('u_42');

    expect(user).toEqual(MOCK_USER);
    expect(fakeRepo.findById).toHaveBeenCalledWith('u_42');
  });
});
```

使用真實的 DI 容器；相依項目則透過覆寫機制進行模擬。

### 整合測試 {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = await Application.create({
      modules:   [AppModule],
      overrides: [{ provide: MAILER_TOKEN, useClass: FakeMailer }],
      disableGracefulShutdown: true,
    });
    await app.start();

    try {
      const users  = await app.resolve(UsersService);
      const mailer = await app.resolve(MAILER_TOKEN) as FakeMailer;

      await users.invite({ email: 'a@b.c', tier: 'pro' });

      expect(mailer.sent).toEqual([
        { to: 'a@b.c', template: 'welcome', data: { tier: 'pro' } },
      ]);
    } finally {
      await app.stop();
    }
  });
});
```

真實的 `Application`、真實的 DI、真實的跨模組流程 — 僅有最外層的整合（寄信服務）使用假物件替代。

### E2E 測試 {#e2e}

```typescript
// e2e/sign-in.spec.ts (Playwright)
import { test, expect } from '@playwright/test';

test('user signs in', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.getByLabel('Email').fill('a@b.c');
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('http://localhost:5173/');
  await expect(page.getByText('a@b.c')).toBeVisible();
});
```

真實的守護行程、真實的 React 應用程式、真實的瀏覽器。這是最慢的一層，應節制地執行。

## 各模組模擬方式 {#per-module-mocking}

針對 14 個 Titan 模組中的每一個，成本最低的模擬方式都記錄在 [Titan / 測試 / 模組](../titan/testing/modules.md)。
以下是一些快速連結：

| 模組 | 模式 |
| ------ | ------- |
| `ConfigModule` | 使用 `useValue` 提供帶有 `get: () => ...` 的 ConfigService |
| `LoggerModule` | 來自 `@omnitron-dev/titan/module/logger` 的 `createNullLogger()` |
| `TitanDatabaseModule` | 記憶體內 SQLite 或具交易回滾的 Postgres |
| `TitanCacheModule` | 僅限記憶體內 L1 快取 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | 使用 `useValue` 提供回傳預定義宣告（claims）的 JWT 服務 |
| `TitanMetricsModule` | `'memory'` 儲存體；透過 `recordTyped` spy 進行斷言 |
| `TitanHealthModule` | 回傳 `'healthy'` 的單一健康指標 |

每個模組在其頁面中都附有「最小模擬（Smallest mock）」程式碼片段。

## 最佳實務 {#best-practices}

- **在能證明該行為的最低層級進行測試。** 針對相同的斷言，單元測試優於模組測試，模組測試又優於整合測試 — 速度相差可達 1000 倍。
- **每個測試專注於單一行為意圖。** 可以有多個 `expect`，但在同一個測試中塞入多個意圖會讓失敗原因難以判讀。
- **模組測試應使用真實的 DI。** 模擬容器會掩蓋在正式環境中才會爆發的接線錯誤。
- **整合測試應使用真實的 Application。** 模擬生命週期會掩蓋順序相關的錯誤。
- **資料庫測試應採用交易回滾。** 更快且彼此隔離，無須撰寫繁瑣的清理樣板程式碼。
- **在測試用的 `Application.create` 上設定 `disableGracefulShutdown: true`** 以略過訊號處理常式的安裝。
- **平行執行測試。** Vitest 預設即會如此執行 — 請保持測試彼此獨立（不要共用模組狀態，也不要共用資料庫資料列）。

## 反模式 {#anti-patterns}

- **模擬框架本身。** 模擬 `Application` 或 `Container` 意味著你測試的不是自己的程式碼 — 而是在測試模擬物件。
- **以休眠等待非同步作業。** 請改用 Vitest 虛擬計時器或 `await someEvent` — `await delay(100)` 是製造不穩定測試的元兇。
- **只寫端對端測試。** E2E 能抓出整合錯誤，但會拖慢開發迴圈。請盡可能將斷言往下推至金字塔底層。
- **將測試檔案放在 `dist/` 旁邊。** 測試應該直接從原始碼執行；編譯後的測試容易與原始碼脫節。

## 延伸閱讀 {#see-also}

- [測試套件參考](./testing-package.md) — `@omnitron-dev/testing` API
- [Titan / 測試](../titan/testing/overview.md) — 框架層級指南
- [Titan / 測試 / 模組](../titan/testing/modules.md) — 各模組模擬配方
- [Netron React 測試](../frontend/netron/testing.md) — `TestNetronProvider`
