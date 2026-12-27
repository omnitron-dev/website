---
sidebar_position: 1
id: "zh-tw/frontend/netron/index"
slug: "/zh-tw/docs/frontend/netron"
title: "概覽"
description: "瀏覽器端 Netron RPC — netron-browser 與 netron-react。"
locale: "zh-tw"
canonicalId: "frontend/netron/index"
canonicalSha256: "579c6809dbf9b4da"
---

# 瀏覽器中的 Netron {#netron-in-the-browser}

> **關於伺服器端 Netron 的注意事項：** 伺服器端實作已內建於
> Titan 本身的 `@omnitron-dev/titan/netron` 中——包含全部四種傳輸協定
> （HTTP / WebSocket / TCP / Unix）。您不需要為伺服器端安裝額外套件。
> 本節僅涵蓋**瀏覽器端**的用戶端套件。

瀏覽器端的 Netron RPC 由兩個套件涵蓋：

| 套件 | 角色 | 框架 |
| ---- | ---- | ---- |
| [`@omnitron-dev/netron-browser`](./browser.md) | 傳輸層 — HTTP、WebSocket、中介軟體、身分驗證、多後端支援 | **與框架無關** — 原生 JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers、Electron |
| [`@omnitron-dev/netron-react`](./react.md) | React 專用 Hooks、Providers、快取、開發者工具 | **僅限 React** |

若為 React 應用程式，請同時安裝這兩個套件；若為非 React 應用程式，僅需安裝 `netron-browser`：

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## 兩者之間的關聯 {#how-they-relate}

```mermaid
flowchart LR
  App[Your component]
  Hook[netron-react hook<br/>useQuery / useService]
  Cache[QueryCache]
  Client[netron-browser<br/>NetronClient]
  MW[Middleware pipeline]
  Wire[(HTTP / WS)]
  Server[Titan @Service / @Public]

  App --> Hook --> Cache --> Client --> MW --> Wire --> Server
```

**`netron-browser` 是核心基礎**，可在任何 JavaScript 環境中運作。**`netron-react` 則是選用的整合層**，提供 React 所需的銜接功能：快取、Suspense、Providers、開發者工具與多後端 Hooks。若為 Vue / Svelte / Solid / Angular / Lit 應用程式，請直接使用該框架的響應式基礎元件來包裝 `netron-browser` 呼叫。

## 深入探討 {#deep-dives}

各主題的專屬參考文件：

- [傳輸層](./transports.md) — 選擇 HTTP 或 WebSocket 端點、React 選擇機制與重新連線行為
- [中介軟體](./middleware.md) — 三階段管線、內建中介軟體與自訂中介軟體
- [快取機制](./caching.md) — LRU 快取、stale-while-revalidate 與標籤失效機制
- [身分驗證管理員](./auth.md) — 權杖輪替、跨分頁同步與閒置逾時
- [多後端支援](./multi-backend.md) — `MultiBackendProvider`、路由與個別後端 Hooks
- [錯誤處理](./errors.md) — 具型別錯誤、重試分類與斷路器
- [測試](./testing.md) — TestNetronProvider 與整合模式
- [SSR](./ssr.md) — 脫水（dehydration）與注水（hydration）

## 快速入門 — 單一後端 {#quick-start--single-backend}

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
}

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
});

function App() {
  return (
    <NetronProvider client={client}>
      <UserCard userId="u_42" />
    </NetronProvider>
  );
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading } = users.getUser.useQuery([userId]);
  return isLoading ? <Skeleton /> : <div>{data.email}</div>;
}
```

## 快速入門 — 多後端 {#quick-start--multi-backend}

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth',    transport: 'http' },
    media:   { path: '/media',   transport: 'http' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  routing: {
    patterns: [
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'events.',  backend: 'streams' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

## 延伸閱讀 {#see-also}

- [Prism / Netron 整合](../prism/index.md#netron-integration--omnitron-devprismnetron) — 透過 Prism 重新匯出輔助函式
- [Titan / Netron](../../titan/netron.md) — 伺服器端
- [系統架構](../../titan/concepts/architecture.md) — 完整的跨堆疊架構全貌
