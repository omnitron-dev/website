---
sidebar_position: 1
id: "zh-tw/frontend/netron/index"
slug: "/zh-tw/docs/frontend/netron"
title: "概覽"
description: "瀏覽器端 Netron RPC — netron-browser + netron-react。"
locale: "zh-tw"
canonicalId: "frontend/netron/index"
canonicalSha256: "c10bfa3163c828e5"
---

# 瀏覽器中的 Netron {#netron-in-the-browser}

> **關於伺服器端 Netron 的說明：** 伺服器位於
> Titan 本身的 `@omnitron-dev/titan/netron` 中——包含所有
> 四種傳輸協定（HTTP / WebSocket / TCP / Unix）。您不需要
> 為伺服器單獨安裝套件。本節
> 僅涵蓋**瀏覽器端**的用戶端。

有兩個套件涵蓋 Netron RPC 的瀏覽器端：

| 套件 | 角色 | 框架 |
| ------- | ---- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | 傳輸層 — HTTP、WebSocket、中介軟體、驗證、多後端 | **框架無關** — 原生 JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers、Electron |
| [`@omnitron-dev/netron-react`](./react.md) | React 專用 hooks、providers、快取、devtools | **僅限 React** |

若為 React 應用程式，請同時安裝兩者。若為非 React 應用程式，
只需安裝 `netron-browser`：

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## 它們之間的關係 {#how-they-relate}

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

**`netron-browser` 是基礎**，可在任何
JavaScript 環境中運作。**`netron-react` 是一個可選層**，
用於加入 React 整合功能：快取、suspense、providers、devtools、
多後端 hooks。對於 Vue / Svelte / Solid / Angular / Lit
應用程式，請直接將 `netron-browser` 的呼叫包裝在您框架的
響應式原語（reactivity primitives）中。

## 深入探討 {#deep-dives}

各主題參考文件：

- [傳輸協定](./transports.md) — 選擇 HTTP 或 WebSocket 端點、React 選擇與重新連線行為
- [中介軟體](./middleware.md) — 三階段管線、內建中介軟體、自訂中介軟體
- [快取](./caching.md) — LRU 快取、stale-while-revalidate、標籤失效
- [驗證管理器](./auth.md) — 權杖輪替、跨分頁同步、閒置逾時
- [多後端](./multi-backend.md) — `MultiBackendProvider`、路由、各後端專用 hooks
- [錯誤處理](./errors.md) — 型別化錯誤、重試分類、斷路器
- [測試](./testing.md) — TestNetronProvider、整合模式
- [SSR](./ssr.md) — 脫水（dehydration）／水合（hydration）

## 快速開始 — 單一後端 {#quick-start--single-backend}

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

## 快速開始 — 多後端 {#quick-start--multi-backend}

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
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'events',  backend: 'streams' },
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

- [Prism / Netron 整合](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  透過 Prism 重新匯出輔助函式
- [Titan / Netron](../../titan/netron.md) — 伺服器端
- [架構](../../titan/concepts/architecture.md) — 完整跨堆疊概觀
