---
sidebar_position: 1
id: "zh-tw/frontend/overview"
slug: "/zh-tw/docs/frontend/overview"
title: "前端概觀"
description: "涵蓋 Titan 應用程式瀏覽器端所有功能的三個套件。"
locale: "zh-tw"
canonicalId: "frontend/overview"
canonicalSha256: "f49bd8d3d3386e72"
---

# 前端概觀 {#frontend-overview}

> **伺服器端**的 Netron 內建於 Titan 本身之中
> （`@omnitron-dev/titan/netron`，包含全部四種
> 傳輸協定）。本節說明**瀏覽器端**。

瀏覽器端套件：

| 套件 | 角色 | 框架 | 大小 |
| ------- | ---- | --------- | ---- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC 傳輸（HTTP + WebSocket）、中介軟體、驗證、多後端連線池 | **無框架相依** — 原生 JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers | 約 25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React Hooks、查詢/異動快取、驗證守衛、開發者工具 | **僅限 React** — 建立於 netron-browser 之上的選用層 | 約 15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | 設計系統：MUI v9 元件、區塊、版面配置、表單、Hooks | **僅限 React**（MUI v9 為 React 專用）— 選用 | 視所選元件與對等相依性而定；未使用的模組會被捨棄 |

`netron-browser` 可在任何環境中使用。僅在 React 應用程式中**才需要**加入
`netron-react` + `prism`。若使用 Vue / Svelte / Solid / Angular / Lit，
請直接使用 `netron-browser`，並將呼叫包裝在您所使用的框架之
反應式原語（reactivity primitives）中。

## 套件如何協同運作 {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

一個典型的畫面：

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

三個套件，一個畫面，無需程式碼產生器（codegen）。

## 端對端型別 {#end-to-end-types}

沒有綱要檔案（schema file），沒有程式碼產生步驟，也沒有手動同步。
TypeScript 編譯器就是唯一的真實來源：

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

伺服器上的方法簽章一旦變更，同一次 `tsc` 檢查就會讓所有呼叫端
建置失敗。

## 從頭串接應用程式 {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }   from '@omnitron-dev/netron-react';
import { AuthProvider }                        from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }        from '@omnitron-dev/prism/core';
import { RouterProvider }                      from 'react-router-dom';

const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { config: { storage: 'memory' }, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

路由器會在網路、驗證與主題提供者（provider）內算繪所選的頁面。`useService` 會呼叫已連線後端所發佈的服務。驗證 API 為 `login` / `logout`
（來自 `useAuth()`），搭配 `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` 路由守衛 — 完整介面請參閱
[netron-react / 驗證](./netron/auth.md)。

## 開箱即用的多後端支援 {#multi-backend-out-of-the-box}

需要同時與多個 Netron 伺服器通訊嗎？將 `NetronProvider` 替換為
`MultiBackendProvider` 即可：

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
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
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

## 功能對應一覽 {#what-lives-where}

| 您想要… | 請使用 |
| --------- | --------- |
| 主題、色彩、排版 | `@omnitron-dev/prism/theme` |
| 儀表板 / 驗證 / 資料網格殼層 | `@omnitron-dev/prism/blocks` |
| 側邊欄 + 頂部列版面配置 | `@omnitron-dev/prism/layouts` |
| 卡片 / 表格 / 抽屜 / 表單欄位 | `@omnitron-dev/prism` 或 `@omnitron-dev/prism/components` |
| 綱要感知（Schema-aware）表單 | `@omnitron-dev/prism/forms` |
| 持久化 UI 狀態（側邊欄開啟、深色模式） | `@omnitron-dev/prism/state` |
| 純 React Hooks（`useArray`、`useFocusTrap` 等） | `@omnitron-dev/prism/hooks` |
| 在元件內進行型別安全的 RPC 呼叫 | `@omnitron-dev/netron-react` 的 `useService` |
| 透過 WebSocket 取得即時資料 | `@omnitron-dev/netron-react` 的 `useSubscription` |
| 登入流程 + 路由守衛 | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| 多後端設定 | `@omnitron-dev/netron-react` 的 `MultiBackendProvider` |
| 原生 RPC 用戶端（不含 React） | `@omnitron-dev/netron-browser` 的 `createClient` |
| 跨分頁驗證同步 | `@omnitron-dev/netron-browser` 的 `AuthenticationClient` |
| 快取、重試、斷路器 | `@omnitron-dev/netron-browser/middleware` |

## 套件打包策略 {#bundle-strategy}

| 階段 | 打包目標 |
| ----- | ----------- |
| 首次繪製（驗證畫面） | 載入驗證畫面及其提供者（provider） |
| 已驗證殼層 | 驗證完成後加入儀表板版面配置與共用導覽列 |
| 個別路由頁面 | 使用 `React.lazy()` 延遲載入並量測輸出的路由區塊（chunk） |
| 圖表 / 編輯器 / 地圖 | 隨使用該功能的路由一併載入引擎與樣式 |

從根路徑與 `@omnitron-dev/prism/components` 進行具名匯入（named imports）時，未使用的
模組會被捨棄。諸如 `components/card`、`components/chart`、
`components/map`、`components/editor` 與 `components/emoji-picker` 等公開子路徑也
可用於明確組合與延遲載入。只有已宣告的匯出（exports）才是
公開的；並非每個原始碼目錄都有萬用字元映射。

必要時請匯入每個元件文件所載明的 CSS 進入點。CSS 會保留在
正式環境輸出中。套件封裝檢查會驗證簡單的 `Card`
使用端不會保留選用引擎，且所選的行事曆、地圖與
樣式表相依性會正確保留。這並不構成整個應用程式層級的打包大小保證：
請在實際的正式環境建置中量測初始請求、路由區塊與共用對等相依性（peer dependencies）。

## 正式環境參考範例 {#production-reference}

Omnitron Console（`apps/omnitron/webapp/`）完全使用
這三個套件建置而成。包含約 20 個頁面、多後端支援、完整 RBAC、
即時訂閱與開發者工具 — 路由配置圖請參閱
[Console](../omnitron/console.md)。

## 延伸閱讀 {#read-on}

- [Prism](./prism/index.md) — 深入了解設計系統
- [netron-browser](./netron/browser.md) — 傳輸用戶端
- [netron-react](./netron/react.md) — React Hooks
