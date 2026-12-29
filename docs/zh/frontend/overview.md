---
sidebar_position: 1
id: "zh/frontend/overview"
slug: "/zh/docs/frontend/overview"
title: "前端概览"
description: "涵盖 Titan 应用浏览器端全部功能的三个核心包。"
locale: "zh"
canonicalId: "frontend/overview"
canonicalSha256: "a3b250199e984b5c"
---

# 前端概览 {#frontend-overview}

> **服务端** Netron 内置于 Titan 之中
> （`@omnitron-dev/titan/netron`，包含全部四种传输方式）。本节介绍**浏览器端**。

浏览器端核心包：

| 包 | 定位 | 框架支持 | 体积 |
| ------- | ---- | --------- | ---- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC 传输（HTTP + WebSocket）、中间件、认证、多后端连接池 | **框架无关** — 原生 JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React Hooks、查询/变更缓存、认证守卫、开发工具 | **仅限 React** — 构建在 netron-browser 之上的可选层 | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | 设计系统：MUI v9 组件、区块、布局、表单、Hooks | **仅限 React**（MUI v9 基于 React）— 可选 | 取决于所选组件及 peer 依赖；未使用的模块会被剔除 |

`netron-browser` 适用于所有环境。**仅**在 React 应用中添加 `netron-react` + `prism`。对于 Vue / Svelte / Solid / Angular / Lit，可直接使用 `netron-browser` 并通过对应框架的响应式原语封装调用。

## 组合方式 {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

一个典型的页面示例：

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

三个核心包，一个页面，无需代码生成。

## 端到端类型 {#end-to-end-types}

没有 schema 文件、没有代码生成步骤，也无需手动同步。TypeScript 编译器就是唯一的事实来源：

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

服务端方法签名的任何变更，都会在同一次 `tsc` 类型检查中让所有调用方的构建报错。

## 从零开始搭建应用 {#wiring-an-app-from-scratch}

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

路由器会在网络、认证和主题 Provider 内部渲染选中的页面。`useService` 用于调用已连接后端发布的服务。认证 API 包含 `login` / `logout`（来自 `useAuth()`）以及 `<AuthGuard>` / `<GuestGuard>` / `<RoleGuard>` / `<PermissionGuard>` 路由守卫——完整接口请参阅 [netron-react / 认证](./netron/auth.md)。

## 开箱即用的多后端支持 {#multi-backend-out-of-the-box}

需要与多个 Netron 服务器通信？只需将 `NetronProvider` 替换为 `MultiBackendProvider`：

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

→ [netron-react / 多后端支持](./netron/react.md#multi-backend-support)。

## 功能模块分布 {#what-lives-where}

| 如果你需要… | 请使用 |
| --------- | --------- |
| 主题、配色、排版 | `@omnitron-dev/prism/theme` |
| 仪表盘 / 认证 / 数据表格外壳 | `@omnitron-dev/prism/blocks` |
| 侧边栏 + 顶栏布局 | `@omnitron-dev/prism/layouts` |
| 卡片 / 表格 / 抽屉 / 表单字段 | `@omnitron-dev/prism` 或 `@omnitron-dev/prism/components` |
| 基于 Schema 的表单 | `@omnitron-dev/prism/forms` |
| 持久化 UI 状态（侧边栏展开、深色模式） | `@omnitron-dev/prism/state` |
| 通用 React Hooks（`useArray`、`useFocusTrap` 等） | `@omnitron-dev/prism/hooks` |
| 组件内的类型安全 RPC 调用 | 来自 `@omnitron-dev/netron-react` 的 `useService` |
| 基于 WebSocket 的实时数据 | 来自 `@omnitron-dev/netron-react` 的 `useSubscription` |
| 登录流程 + 路由守卫 | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| 多后端配置 | 来自 `@omnitron-dev/netron-react` 的 `MultiBackendProvider` |
| 原生 RPC 客户端（无 React） | 来自 `@omnitron-dev/netron-browser` 的 `createClient` |
| 跨标签页认证状态同步 | 来自 `@omnitron-dev/netron-browser` 的 `AuthenticationClient` |
| 缓存、重试、熔断器 | `@omnitron-dev/netron-browser`（链式 HTTP 接口）/ `@omnitron-dev/netron-http-core` |

## 打包策略 {#bundle-strategy}

| 阶段 | 打包目标 |
| ----- | ----------- |
| 首次绘制（认证界面） | 加载认证界面及其所需的 Provider |
| 已认证外壳 | 在认证完成后加载仪表盘布局和共享导航 |
| 单路由页面 | 使用 `React.lazy()` 懒加载并衡量输出的路由分包（chunk）大小 |
| 图表 / 编辑器 / 地图 | 随使用它们的路由按需加载对应引擎和样式 |

从根路径和 `@omnitron-dev/prism/components` 进行具名导入时，未使用的模块会被剔除。同时还提供 `components/card`、`components/chart`、`components/map`、`components/editor` 和 `components/emoji-picker` 等公开子路径，用于显式组合和懒加载。只有已声明的导出才是公开 API；并非所有源码目录都提供通配符映射。

需要时请导入各组件文档中指定的 CSS 入口文件。CSS 会保留在生产构建产物中。包归档检查会验证简单的 `Card` 使用方不会保留可选引擎，并确保选定的日历、地图和样式表依赖得以保留。它并不提供全应用范围的体积保证：请在实际的生产构建中测量首屏请求、路由分包以及共享 peer 依赖的体积。

## 生产级参考 {#production-reference}

Omnitron 控制台（`apps/omnitron/webapp/`）完全基于这三个核心包构建，包含约 20 个页面、多后端支持、完整的 RBAC 权限控制、实时订阅以及开发工具——路由表请参阅[控制台](../omnitron/console.md)。

## 延伸阅读 {#read-on}

- [Prism](./prism/index.md) — 深入了解设计系统
- [netron-browser](./netron/browser.md) — 传输客户端
- [netron-react](./netron/react.md) — React Hooks
