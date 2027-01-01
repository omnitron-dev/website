---
sidebar_position: 1
id: "zh/getting-started/installation"
slug: "/zh/docs/getting-started/installation"
title: "安装"
description: "按需安装。服务端 Netron 已内置于 Titan 中；浏览器客户端则为独立软件包。"
locale: "zh"
canonicalId: "getting-started/installation"
canonicalSha256: "5f273109719e1ae2"
---

# 安装 {#installation}

[将项目镜像源](./package-registry.md#project)设置为 `https://registry.omnitron.dev/`。它提供 Omnitron 软件包的托管，并代理第三方依赖。无需登录即可安装。

请从下方选择所需的软件包，或运行[快速开始](./quickstart.md)。

| 任务 | 软件包 | 提供内容 |
| --- | --- | --- |
| 运行服务 | `@omnitron-dev/titan` | 基于 HTTP、WebSocket、TCP 和 Unix 套接字的服务端 Netron |
| 从浏览器调用 | `@omnitron-dev/netron-browser` | 可与任意 UI 框架配合使用的客户端 |
| 添加 React Hooks | `@omnitron-dev/netron-react` | 面向浏览器客户端的 Provider、Hooks 和缓存集成 |
| 管理进程与堆栈 | `@omnitron-dev/omnitron` | CLI 与守护进程 |

## 前置条件 {#prerequisites}

| 工具 | 版本 | 原因 |
| ---- | ---- | ---- |
| **Titan 所需的 Node.js** | 22+ | 用于在快速开始中运行核心 Titan 服务。 |
| **Lumen、`netron-react` 和 `testing` 所需的 Node.js** | 22.12+ | Lumen 软件包、`titan-lumen`、`netron-react` 和 `@omnitron-dev/testing` 声明了 `engines.node: ">=22.12.0"`。 |
| **Omnitron 所需的 Node.js** | 22.x 系列需 22.14+，23.x 系列需 23.6+，或 24+ | 守护进程和 CLI 通过原生 Node-API 10 绑定使用 SQLite。 |
| **pnpm** | 12.31.0 | 使用平台代码库中 `packageManager` 锁定的版本。文档站点有其独立锁定的版本。快速开始中使用 npm。 |
| **TypeScript** | 7.x 原生编译器 | 源码构建使用原生 `tsc`。调用 Compiler API 的库使用锁定的 TypeScript 6 兼容包。 |
| **Bun**（可选） | 1.2+ | Titan 应用（`engines.bun: ">=1.2.0"`）可运行在 Bun 上；Omnitron 守护进程需要 Node |
| **Deno**（可选） | 2.x | Titan 应用可运行在 Deno 上；Omnitron 守护进程需要 Node |
| **Docker**（可选） | 最新版 | 使用 `omnitron infra` 配置基础设施时必需 |

## 后端 — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

后端框架。**这是构建 Titan 服务唯一必需的软件包。**服务端 Netron（包括所有传输层）已内置其中。

```bash
pnpm add @omnitron-dev/titan
```

子路径导入（可按需使用以下任意路径——它们均属于 `@omnitron-dev/titan` 这一个软件包）：

```typescript
// Core framework:
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';

// Lifecycle interfaces. The root exports OnInit and OnDestroy only;
// the other two come from the application subpath:
import { OnInit, OnDestroy }   from '@omnitron-dev/titan';
import { OnStart, OnStop }     from '@omnitron-dev/titan/application';

// Server-side Netron API. The auth managers live under their own
// subpath — `netron` itself does not re-export them:
import { Netron } from '@omnitron-dev/titan/netron';
import { AuthenticationManager, AuthorizationManager }
  from '@omnitron-dev/titan/netron/auth';

// Per-transport server (each can be enabled independently):
import { HttpTransport }      from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';
import { TcpTransport }       from '@omnitron-dev/titan/netron/transport/tcp';
import { UnixTransport }      from '@omnitron-dev/titan/netron/transport/unix';

// Server-side HTTP middleware. Authentication is a factory, and the
// built-ins (rate limiting among them) are static methods on one class:
import { createAuthMiddleware, NetronBuiltinMiddleware }
  from '@omnitron-dev/titan/netron/transport/http/middleware';

// Multi-backend (server-side):
import { MultiBackendClient, createMultiBackendClient }
  from '@omnitron-dev/titan/netron/multi-backend';

// Built-in modules:
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';

// DI container primitives (advanced):
import { Container, createToken } from '@omnitron-dev/titan/nexus';

// Validation (`@Validate` is a decorator — see below):
import { z, Contract } from '@omnitron-dev/titan/validation';

// Typed errors:
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

// Decorators. The root re-exports only the nine DI ones; every
// other decorator — @Public, @Validate, @Auth, @Cache,
// @RateLimit, @Memoize, @Retry — is available ONLY from here:
import { Public, Validate, Memoize, Retry, Timeout }
  from '@omnitron-dev/titan/decorators';
```

如果描述符需要与浏览器或 React 客户端共享，请将 `@omnitron-dev/netron-protocol` 添加到契约包中，并从中导入 `ServiceDescriptor`。该描述符将线缆名称和版本与服务接口绑定在一起。[服务契约](../titan/netron/services.md)

Titan 的公开入口点包括以下子路径。

| 子路径 | 包含内容 |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`、`startApp` / `createApp` / `createModule` / `defineModule` / `createToken`，以及从 `/decorators` 重新导出的恰好九个装饰器：`Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy`。**并非**所有装饰器的根入口——`@Public`、`@Validate`、`@Auth`、`@Cache`、`@RateLimit`、`@Memoize` 及其余装饰器仅位于 `/decorators` 中 |
| `@omnitron-dev/titan/application` | `Application.create`，以及 `OnInit` / `OnStart` / `OnStop` / `OnDestroy` 接口 |
| `@omnitron-dev/titan/lifecycle` | 生命周期*底层机制*：`LifecycleController`、`LifecycleTimeoutError`、`PreparedWork`、`PreparedOperation`、`bucketOf`、`LifecyclePhase`。你需要实现的接口位于 `/application` 中 |
| `@omnitron-dev/titan/decorators` | 所有核心装饰器（`@Service`、`@Public`、`@Validate`、`@Memoize` 等） |
| `@omnitron-dev/titan/netron` | **服务端 Netron API** — 对等节点、服务、描述符 |
| `@omnitron-dev/titan/netron/transport/http` | HTTP 服务端传输层 |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket 服务端传输层 |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP 服务端传输层 |
| `@omnitron-dev/titan/netron/transport/unix` | Unix 套接字服务端传输层 |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP 传输中间件（认证、限流等） |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`、JWT 校验、RLS 上下文映射 |
| `@omnitron-dev/titan/netron/multi-backend` | 多后端服务端路由 |
| `@omnitron-dev/titan/nexus` | DI 容器原语 |
| `@omnitron-dev/titan/validation` | zod 重导出（`z`）、`Contract` / `contract` / `ContractBuilder`、`checkResponseCompatibility`、`ValidationEngine`、`ValidationMiddleware`。`@Validate` 位于 `/decorators` 中 |
| `@omnitron-dev/titan/module/config` | `ConfigModule`（内置） |
| `@omnitron-dev/titan/module/logger` | `LoggerModule`（内置） |
| `@omnitron-dev/titan/module/rls` | RLS 装饰器 |
| `@omnitron-dev/titan/errors` | `Errors` 工厂方法 + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | 运行时诊断快照与检查辅助工具 |
| `@omnitron-dev/titan/types` | 公开的纯类型导出 |
| `@omnitron-dev/titan/utils` | 内部工具函数 |
| `@omnitron-dev/titan/tracing` | OpenTelemetry 风格的链路追踪原语 |

每个子路径均支持 Tree-shaking。生产环境构建包只会导入所需的最小范围。

## 可选后端模块 {#backend-modules-optional-14-packages}

安装你的应用所使用的模块，并使其版本与为 Titan 选定的发布版本保持一致。例如，暴露就绪探针并记录时间序列的应用可以同时安装健康检查模块和指标模块。

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Titan 模块目录](../titan/modules)列出了已发布的软件包、它们的集成点以及所需的任何额外驱动程序。

## 浏览器客户端 — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**框架无关的浏览器端 RPC 客户端。**可与任意前端配合使用——原生 JS、React、Vue、Svelte、Solid、Angular、Lit、Web Worker 中的纯 JS、Electron 渲染进程等。

```bash
pnpm add @omnitron-dev/netron-browser
```

直接使用（无需框架）：

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket' | 'auto'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

包含特性：

- 支持自动重连的 HTTP + WebSocket 传输层。
- 中间件管道（认证、重试、缓存、熔断器、链路追踪）。
- 带有令牌刷新与跨标签页同步功能的 `AuthenticationClient`。
- 用于多后端路由的 `BackendPool`。
- 支持 stale-while-revalidate 策略的 LRU 缓存。
- 可从服务端完整往返传输的类型化错误。

子路径：

| 子路径 | 包含内容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | 根入口 — `createClient`、`watchAuthScope`、`AuthenticationClient`、令牌存储及传输层 |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`HttpRefusalError`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | 按传输层惰性加载的 `BackendClient` |
| `@omnitron-dev/netron-browser/client/multi-backend` | 按传输层惰性加载的 `MultiBackendClient` 和 `createMultiBackendClient` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` 独立 HTTP 传输客户端 |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` 独立 WebSocket 传输客户端 |
| `@omnitron-dev/netron-browser/middleware` | 所有内置中间件及 `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | 类型化错误层次结构（`RefusalError`、`NetronError`、`TitanError`、`ErrorCode`） |
| `@omnitron-dev/netron-browser/packet` | 线缆数据包编解码器及类型 |
| `@omnitron-dev/netron-browser/types` | 客户端、认证、传输层及多后端 TypeScript 类型 |
| `@omnitron-dev/netron-browser/utils` | 浏览器客户端辅助工具 |

→ 完整参考：[netron-browser](../frontend/netron/browser.md)。

### 何时可以跳过此包 {#when-youd-skip-this}

- 你的客户端不是浏览器。在另一个 Titan 应用（Node / Bun / Deno）内部，可直接使用 `@omnitron-dev/titan/netron`——服务端与 Node 客户端 API 具有相同的形态。

## React 绑定 — `@omnitron-dev/netron-react`（仅适用于 React 应用） {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**基于 `netron-browser` 构建的 React Hooks、Provider 与缓存集成。****仅当**你的前端使用 React 时才需要安装。

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` 将 `@omnitron-dev/netron-browser` 声明为直接依赖（并将 `react` / `react-dom` `>=18.0.0 || >=19.0.0` 声明为对等依赖）。每当你的应用直接从中导入内容时（例如 `AuthenticationClient` 或传输层子路径），也请将 `@omnitron-dev/netron-browser` 添加到你自己的 `package.json` 中。

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

const client = new NetronReactClient({ url: 'https://api.example.com' });

function App() {
  return <NetronProvider client={client}>...</NetronProvider>;
}

function UserCard({ id }: { id: string }) {
  const users = useService<UsersService>('users');
  const { data, isLoading } = users.findById.useQuery([id]);
  return isLoading ? <Skeleton /> : <div>{data?.email}</div>;
}
```

提供内容：

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>`（类似 React DevTools 风格的面板）
- 用于测试的 `TestNetronProvider`

→ 完整参考：[netron-react](../frontend/netron/react.md)。

### 适用于 Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

直接使用 `@omnitron-dev/netron-browser`。无论使用哪种框架，客户端对象的方法都完全相同——只需将其包装在对应框架的响应式原语中（例如 Vue 的 `reactive`、Svelte store、Solid signal）。

社区中的 `netron-vue` / `netron-svelte` 软件包可以完全镜像 `netron-react` 的 API。在它们发布之前，来自 `netron-browser` 的直接 API 适用于任何框架。

## 设计系统 — `@omnitron-dev/prism`（可选，React） {#design-system--omnitron-devprism-optional-react}

50 多个 MUI v9 组件、Schema 感知表单以及主题。**仅支持 React**，因为 MUI v9 基于 React。

```bash
pnpm add @omnitron-dev/prism
```

→ 完整参考：[Prism](../frontend/prism)。

## 文档发布 — Lumen（可选） {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ 完整参考：[Lumen 概览](../lumen/overview.md)。

## 工具库（可选） {#utilities-optional}

六个框架无关的软件包，既用于内部，也可单独复用：

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ 完整参考：[工具库](../utilities)。

## 测试工具（仅开发环境） {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

跨运行时测试原语——一套源码同时支持 Node + Bun + Deno。→ [测试](../testing)。

## 进程管理器（可选）— `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

应用进程管理器 + CLI + Web 控制台 + MCP 服务器。**可选。**仅当单一 Titan 应用已无法满足需求时再安装——参见 [Titan 与 Omnitron 对比](../foundations/titan-vs-omnitron.md)。

对于项目本地 CLI，请在已配置的工作区中安装该软件包。在启动任何服务前请检查其版本。

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

对于全局命令，请显式指定镜像源。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ 完整参考：[Omnitron](../omnitron/overview.md)。

## 安装矩阵 — 常见配置 {#install-matrices--common-setups}

### 纯后端服务（RPC 服务端，无前端） {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

包含 HTTP + WS + TCP + Unix 传输层的服务端 Netron 已内置于 `titan` 中——无需额外安装。

### 后端 + 浏览器客户端（任意前端框架） {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### 后端 + React 前端 {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### 完整的运维托管平台 {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### 服务间调用（一个 Titan 应用调用另一个） {#service-to-service-one-titan-app-calling-another}

无需客户端软件包。在调用方中直接使用 `@omnitron-dev/titan/netron`——API 完全相同：

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## 验证 {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

对于 Omnitron：

```bash
omnitron --version
omnitron ping
```
