---
sidebar_position: 1
id: "zh-tw/testing/index"
slug: "/zh-tw/docs/testing"
title: "總覽"
description: "如何測試建構於此技術堆疊上的應用程式 — 單元測試、整合測試、跨執行時期測試與 E2E 測試。"
locale: "zh-tw"
canonicalId: "testing/index"
canonicalSha256: "24df374c2aa24f33"
---

# 測試 {#testing}

一份針對此技術堆疊的務實測試指南。涵蓋四個層級 — 從單一類別的單元測試，到透過真實 Netron 用戶端驅動真實 React 應用程式的 E2E 測試。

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

| 層級 | 測試對象 | 工具 | 速度 | 時機 |
| ----- | ---- | ---- | ----- | ---- |
| **單元** | 單一類別 / 函式 | Vitest | μs–ms | 純邏輯 |
| **模組** | DI 圖 + 模擬（mock） | Vitest + `Container` / `createTestModule` | ms | 服務互動 |
| **整合** | 真實應用程式、記憶體內基礎設施 | Vitest + Titan 測試公用程式 | 數十 ms | 跨模組流程 |
| **E2E** | 真實背景程式（daemon）、真實用戶端 | Vitest / Playwright | 秒級 | 完整系統 |

## 工具鏈 {#tooling}

| 套件 | 角色 |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | 測試執行器。原生支援 ESM、TypeScript，執行快速。 |
| [`@omnitron-dev/testing`](./testing-package.md) | 跨執行時期輔助函式 + 非同步基本元件 + Titan 專用測試橋接工具 |
| [`@playwright/test`](https://playwright.dev/) | E2E 瀏覽器自動化測試。供網頁應用程式使用。 |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | 供呼叫 Netron 的 React 元件使用的 `TestNetronProvider` |
| 測試裝置資料庫（Test-fixture databases） | 具備真實應用程式遷移的專用 PostgreSQL 資料庫；絕不使用執行中的背景程式資料庫 |

Omnitron SQL 整合測試套件會在測試用 PostgreSQL 伺服器上為每個測試套件建立獨立資料庫，並在完成後刪除。`pnpm test:ci` 負責管理整個工作區執行的測試服務。若缺少測試伺服器，系統會回報為附帶原因的略過（skip），這並不代表 SQL 行為已通過驗證。

## 檔案位置規劃 {#what-lives-where}

- **單元 + 模組測試**放置於程式碼旁：`src/foo.ts` +
  `src/__tests__/foo.test.ts`。
- **整合測試**放置於 `<package>/test/` 或 `<app>/test/`。
- **E2E 測試**放置於 `<app>/e2e/`（依慣例使用 Playwright）。
- **效能 + 負載測試**放置於 `<package>/benchmark/`。

## 四大指南頁面 {#the-four-pages}

| 頁面 | 涵蓋內容 |
| ---- | -------------- |
| [Testing 套件參考](./testing-package.md) | `@omnitron-dev/testing` API — 非同步輔助函式、執行時期配接器、模擬基本元件 |
| [整合測試模式](./integration.md) | `createTestModule`、`Application.create()`、記憶體內資料庫、假時鐘、資料庫清理 |
| [跨執行時期測試](./cross-runtime.md) | 相同的測試原始碼在 Node + Bun + Deno 上執行 |
| [React 元件測試](./react.md) | `TestNetronProvider`、`createMockService`、Suspense、錯誤邊界 |

此外還有各模組測試參考文件：
[Titan / 測試 / 模組](../titan/testing/modules.md) —
提供該頁面涵蓋模組的模擬配方。

## 快速參考 — 各層級測試範例 {#quick-reference--one-test-per-level}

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

沒有 DI、沒有非同步、沒有模擬 — 只有單純的函式與其預期結果。

### 模組測試 {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container } from '@omnitron-dev/titan/nexus';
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

DI 容器是真實的；相依性則透過覆寫機制進行模擬。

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
      modules:                 [AppModule],
      providers:               [[MAILER_TOKEN, { useClass: FakeMailer }]],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.start();

    try {
      const users  = app.resolve(UsersService);
      const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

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

真實的 `Application`、真實的 DI、真實的跨模組流程 — 僅最外層的整合（郵件發送器）使用模擬。（`app.resolve()` 為同步方法；針對非同步工廠提供者，請使用 `await app.resolveAsync()`。）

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

真實的背景程式、真實的 React 應用程式、真實的瀏覽器。這是最慢的測試層級，請謹慎並適度執行。

## 各模組模擬方式 {#per-module-mocking}

針對 17 個獨立的 Titan 模組，最快建立模擬的方式都收錄於 [Titan / 測試 / 模組](../titan/testing/modules.md)。以下為部分快速連結：

| 模組 | 模式 |
| ------ | ------- |
| `ConfigModule` | 使用 `useValue` 提供帶有 `get: () => ...` 的 ConfigService |
| `LoggerModule` | 來自 `@omnitron-dev/titan/module/logger` 的 `createNullLogger()` |
| `TitanDatabaseModule` | 記憶體內 SQLite 或交易回滾 Postgres |
| `TitanCacheModule` | 僅限記憶體內 L1 快取 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | 使用 `useValue` 提供回傳預設宣告（claims）的 JWT 服務 |
| `TitanMetricsModule` | `'memory'` 儲存空間；透過 `recordTyped` spy 進行斷言 |
| `TitanHealthModule` | 單一指標，回傳 `'healthy'` |

每個模組在其頁面中皆附有「最小模擬（Smallest mock）」程式碼片段。

## 最佳實踐 {#best-practices}

- **在能證明行為的最低層級進行測試。** 對相同的斷言而言，單元測試優於模組測試，模組測試優於整合測試 — 速度相差可達 1000 倍。
- **每個行為意圖對應一組斷言。** 使用多個 `expect` 是沒問題的；但在單一測試中混雜多個意圖會讓失敗原因難以閱讀。
- **模組測試使用真實的 DI。** 模擬容器會掩蓋在正式環境中才會爆發的接線錯誤。
- **整合測試使用真實的 Application。** 模擬生命週期會掩蓋執行順序錯誤。
- **資料庫測試採用交易回滾（Transaction-rollback）。** 速度更快且彼此隔離，無需撰寫繁瑣的清理樣板程式碼。
- **在測試用 `Application.create` 設定 `processHandlers: false`**（可視情況搭配 `disableGracefulShutdown: true`），以略過安裝 `SIGINT`/`SIGTERM` 訊號處理常式。
- **平行執行測試。** Vitest 預設即會平行執行 — 請保持測試相互獨立（不共用模組狀態、不共用資料庫資料列）。

## 反模式 {#anti-patterns}

- **模擬框架本身。** 模擬 `Application` 或 `Container` 代表你並非在測試自己的程式碼 — 而是在測試模擬物件。
- **使用休眠（sleep）等待非同步操作。** 請使用 Vitest 的假計時器（fake timers）或 `await someEvent` — `await delay(100)` 是產生不穩定測試的溫床。
- **只依賴端對端測試。** E2E 能捕捉整合錯誤，但會拖慢開發迴圈。請將斷言盡可能往測試金字塔底層下推。
- **將測試檔案放在 `dist/` 旁。** 測試應該從原始碼執行；編譯後的測試容易與最新程式產生落差。

## 延伸閱讀 {#see-also}

- [Testing 套件參考](./testing-package.md) — `@omnitron-dev/testing` API
- [Titan / 測試](../titan/testing/overview.md) — 框架層級測試指南
- [Titan / 測試 / 模組](../titan/testing/modules.md) — 各模組模擬配方
- [Netron React 測試](../frontend/netron/testing.md) — `TestNetronProvider`
