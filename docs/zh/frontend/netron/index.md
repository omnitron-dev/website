---
sidebar_position: 1
id: "zh/frontend/netron/index"
slug: "/zh/docs/frontend/netron"
title: "概览"
description: "浏览器端 Netron RPC —— netron-browser 与 netron-react。"
locale: "zh"
canonicalId: "frontend/netron/index"
canonicalSha256: "579c6809dbf9b4da"
---

# 浏览器中的 Netron {#netron-in-the-browser}

> **关于服务端 Netron 的说明：**服务端直接内置在
> Titan 本身的 `@omnitron-dev/titan/netron` 中——包含全部
> 四种传输方式（HTTP / WebSocket / TCP / Unix）。您无需
> 为服务端单独安装额外的包。本节仅介绍
> **浏览器端**客户端。

浏览器端的 Netron RPC 由以下两个包提供支持：

| 包 | 职责 | 适用框架 |
| -- | ---- | -------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | 传输层 —— HTTP、WebSocket、中间件、身份认证、多后端支持 | **框架无关** —— 原生 JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers、Electron |
| [`@omnitron-dev/netron-react`](./react.md) | React 专用 Hooks、Provider、缓存、开发者工具 | **仅限 React** |

对于 React 应用，您需要同时安装这两个包；对于非 React 应用，只需安装 `netron-browser`：

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## 两者之间的关系 {#how-they-relate}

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

**`netron-browser` 是基础层**，可在任何 JavaScript 环境中运行。**`netron-react` 是可选的封装层**，用于提供 React 胶水能力：缓存、Suspense、Provider、开发者工具以及多后端 Hooks。对于 Vue / Svelte / Solid / Angular / Lit 应用，只需直接使用对应框架的响应式原语封装 `netron-browser` 调用即可。

## 深入专题 {#deep-dives}

按主题划分的参考文档：

- [传输方式](./transports.md) — 选择 HTTP 或 WebSocket 端点、React 中的选型与断线重连行为
- [中间件](./middleware.md) — 三阶段管线、内置中间件与自定义中间件
- [缓存](./caching.md) — LRU 缓存、stale-while-revalidate 策略与标签失效机制
- [认证管理器](./auth.md) — 令牌轮换、跨标签页同步与无操作超时
- [多后端支持](./multi-backend.md) — `MultiBackendProvider`、请求路由与单后端专属 Hooks
- [错误处理](./errors.md) — 带类型错误、重试分类与熔断器
- [测试](./testing.md) — TestNetronProvider 与集成测试模式
- [SSR](./ssr.md) — 数据脱水（dehydration）与注水（hydration）

## 快速开始 —— 单后端 {#quick-start--single-backend}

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

## 快速开始 —— 多后端 {#quick-start--multi-backend}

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

## 延伸阅读 {#see-also}

- [Prism / Netron 集成](../prism/index.md#netron-integration--omnitron-devprismnetron) — 通过 Prism 重新导出的辅助工具
- [Titan / Netron](../../titan/netron.md) — 服务端集成
- [系统架构](../../titan/concepts/architecture.md) — 完整的跨栈架构视图
