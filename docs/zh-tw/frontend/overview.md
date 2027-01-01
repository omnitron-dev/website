---
sidebar_position: 1
id: "zh-tw/frontend/overview"
slug: "/zh-tw/docs/frontend/overview"
title: "前端概觀"
description: "涵蓋 Titan 應用程式瀏覽器端所有功能的三個套件。"
locale: "zh-tw"
canonicalId: "frontend/overview"
canonicalSha256: "7be3ba5e6bfd9848"
---

# 前端概觀 {#frontend-overview}

> **伺服器端**的 Netron 直接內建於 Titan 本身
> （`@omnitron-dev/titan/netron`，包含全部四種傳輸協定）。
> 本節涵蓋**瀏覽器端**。

瀏覽器端套件：

| 套件 | 角色 | 框架 | 大小 |
| ---- | ---- | ---- | ---- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC 傳輸（HTTP + WebSocket）、中介軟體、驗證、多後端連線池 | **無框架相依** — 原生 JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React hooks、查詢/變更快取、驗證守衛、開發者工具 | **僅限 React** — 建構於 netron-browser 之上的可選層 | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | 設計系統：MUI v9 元件、區塊、版面配置、表單、hooks | **僅限 React**（MUI v9 為 React 專用）— 可選 | 視選用的元件與同儕相依套件而定；未使用的模組會被捨棄 |

`netron-browser` 可在任何環境運作。**僅在** React 應用程式中加入
`netron-react` + `prism`。若使用 Vue / Svelte / Solid / Angular / Lit，
請直接使用 `netron-browser` 並將呼叫包裝在該框架的響應式原語中。

## 套件如何組合 {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

典型畫面如下：

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';
import { useService } from '@omnitron-dev/netron-react';

type User = { id: string; email: string; role: string };
interface UserService {
  list(): Promise<User[]>;
}

function UsersPage() {
  const users = useService<UserService>('users');
  const { data, isLoading, error } = users.list.useQuery([]);
  if (error) return <p role="alert">{error.message}</p>;
  return (
    <DataGridBlock<User>
      rows={data ?? []}
      loading={isLoading}
      columns={[
        { field: 'email', headerName: 'Email', flex: 1 },
        { field: 'role', headerName: 'Role' },
      ]}
    />
  );
}
```

三個套件、一個畫面，無需程式碼產生。

## 端對端型別 {#end-to-end-types}

沒有結構定義檔案、沒有程式碼產生步驟，也無需手動同步。TypeScript
編譯器即是唯一的真實來源：

```typescript
// Shared package — the contract:
export interface UsersService {
  findById(id: string): Promise<User | null>;
}

// Browser — type flows through:
const users = useService<UsersService>('users');
const { data } = users.findById.useQuery([id]);
//      ^? User | null | undefined
```

伺服器端方法簽章的變更，會在同一次 `tsc` 執行中於所有呼叫端導致建置失敗。

## 從頭組裝應用程式 {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }       from '@omnitron-dev/netron-react';
import { AuthenticationClient, MemoryTokenStorage } from '@omnitron-dev/netron-browser';
import { AuthProvider }                             from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }             from '@omnitron-dev/prism/core';
import { RouterProvider }                           from 'react-router-dom';

const auth = new AuthenticationClient({ storage: new MemoryTokenStorage() });
const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
  auth:      { client: auth },
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { client: auth, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

路由器會在網路、驗證與佈景主題提供者內部渲染所選頁面。`useService` 會呼叫已連線後端所發佈的服務。驗證 API 為 `login` / `logout`
（來自 `useAuth()`），並搭配 `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` 路由守衛 — 完整介面請參閱
[netron-react / 驗證](./netron/auth.md)。

## 開箱即用的多後端支援 {#multi-backend-out-of-the-box}

需要同時與多個 Netron 伺服器通訊嗎？只需將 `NetronProvider` 替換為
`MultiBackendProvider`：

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

// In components:
const users = useBackendService<UserService>('auth', 'users');
```

→ [netron-react / 多後端](./netron/react.md#multi-backend-support)。

## 功能與套件對照 {#what-lives-where}

| 需求… | 選用對象 |
| ----- | -------- |
| 佈景主題、色彩、字體排版 | `@omnitron-dev/prism/theme` |
| 儀表板 / 驗證 / 資料格外殼 | `@omnitron-dev/prism/blocks` |
| 側邊欄 + 頂端列版面配置 | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / Form 欄位 | `@omnitron-dev/prism` 或 `@omnitron-dev/prism/components` |
| 具備結構定義感知的表單 | `@omnitron-dev/prism/forms` |
| 持久化 UI 狀態（側邊欄展開、深色模式） | `@omnitron-dev/prism/state` |
| 純 React hooks（`useArray`、`useFocusTrap` 等） | `@omnitron-dev/prism/hooks` |
| 在元件內進行型別安全的 RPC 呼叫 | `@omnitron-dev/netron-react` 的 `useService` |
| 透過 WebSocket 取得即時資料 | `@omnitron-dev/netron-react` 的 `useSubscription` |
| 登入流程 + 路由守衛 | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| 多後端設定 | `@omnitron-dev/netron-react` 的 `MultiBackendProvider` |
| 原始 RPC 用戶端（無需 React） | `@omnitron-dev/netron-browser` 的 `createClient` |
| 跨分頁驗證同步 | `@omnitron-dev/netron-browser` 的 `AuthenticationClient` |
| 快取、重試、斷路器 | `@omnitron-dev/netron-browser`（流暢 HTTP 介面）/ `@omnitron-dev/netron-http-core` |

## 打包策略 {#bundle-strategy}

| 階段 | 打包目標 |
| ---- | -------- |
| 首次繪製（驗證畫面） | 載入驗證畫面及其提供者 |
| 已驗證外殼 | 在完成驗證後加入儀表板版面配置與共用導覽列 |
| 逐路由頁面 | 使用 `React.lazy()` 延遲載入，並量測輸出的路由區塊大小 |
| 圖表 / 編輯器 / 地圖 | 隨使用它們的路由一併載入引擎與樣式 |

從根路徑與 `@omnitron-dev/prism/components` 進行具名匯入時，未使用的模組會被捨棄。諸如 `components/card`、`components/chart`、`components/map`、`components/editor` 與 `components/emoji-picker` 等公開子路徑也可用於明確組合與延遲載入。只有已宣告的匯出屬於公開介面；不會對每個原始碼目錄提供萬用字元映射。

必要時請匯入各元件文件所記載的 CSS 進入點。CSS 會保留在正式環境輸出中。套件封裝檢查會驗證簡單的 `Card` 使用端不會保留可選引擎，且已選用的行事曆、地圖與樣式表相依項目仍會保留。這並不構成全應用程式層級的大小保證：請在實際正式環境建置中量測初始請求、路由區塊以及共用同儕相依套件。

## 正式環境參考 {#production-reference}

Omnitron Console（`apps/omnitron/webapp/`）完全使用這三個套件建構而成。
包含約 20 個頁面、多後端支援、完整 RBAC、即時訂閱與開發者工具 — 路由配置圖請參閱
[Console](../omnitron/console.md)。

## 延伸閱讀 {#read-on}

- [Prism](./prism/index.md) — 深入瞭解設計系統
- [netron-browser](./netron/browser.md) — 傳輸用戶端
- [netron-react](./netron/react.md) — React hooks
