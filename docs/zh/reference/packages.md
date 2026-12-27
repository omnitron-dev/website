---
sidebar_position: 1
id: "zh/reference/packages"
slug: "/zh/docs/reference/packages"
title: "包索引"
description: "从单体仓库发布的全部软件包，按职责分组。"
locale: "zh"
canonicalId: "reference/packages"
canonicalSha256: "eafa5abed6233a4a"
---

# 包索引 {#package-index}

以下软件包均来自 [Omnitron 私有包仓库](../getting-started/package-registry.md)。运行安装命令前，请先配置项目并确认具备读取权限。

请根据你正在构建的系统部分选择相应的包。[API 索引](./api-index.mdx)列出了当前索引提交（commit）中的公共入口点和符号声明。对于源码级 SDK 或混合版本应用，请参阅[兼容性指南](./compatibility.md)与[组合边界](../foundations/composition.md)。

## 服务端 / 后端 {#server-side--backend}

### 核心框架 {#core-framework}

| 包 | 说明 | 是否必需 |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | 后端框架 —— 依赖注入（DI）、模块、生命周期、**内置全部 4 种传输协议（HTTP/WS/TCP/Unix）的服务端 Netron**、校验与错误处理 | ✓ |

`@omnitron-dev/titan` 是**自包含的**。服务端 Netron（包含所有传输协议）作为子路径导出内置其中（`@omnitron-dev/titan/netron`、`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`）。服务端无需安装任何额外包。

### 后端模块（按需启用） {#backend-modules-opt-in}

来自同一工作区（workspace）版本的可独立安装软件包。请根据所选后端安装声明的对等依赖（peer dependencies）和可选驱动；切勿根据包边界自行推断独立版本兼容性。

| 包 | 用途 |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT 认证（HS256 / RS256 / ES256、JWKS、令牌缓存） |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU 缓存及可选的调用方自定义 L2 适配器 |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + 数据库迁移 + RLS 插件 |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | 基于 Redis 的服务发现 + 心跳检测 |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | 支持历史记录的进程内事件总线 |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | 健康检查与就绪探针（Kubernetes 风格） |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | 基于 Redis 的分布式锁（Lua 脚本、UUID 所有权） |
| [`@omnitron-dev/titan-lumen`](../lumen/overview.md) | Titan 托管的文档服务、访问过滤、实时编辑与 MCP 适配器 |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP 服务、邮件模板及可选的持久化 SQL 发件箱（outbox）工作器 |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | 原生计数器（counter）/ 仪表盘（gauge）/ 直方图（histogram）及时间序列存储；支持可选文本导出 |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | 多渠道投递 + 死信队列（DLQ）+ rotif 消息传递 |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | 进程管理器 / 工作进程池 / 自动扩缩容 |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | 令牌桶 / 滑动窗口 / 固定窗口限流 |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis 客户端（集群、哨兵、命名实例） |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | 本地与 S3 对象存储适配器 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | 支持持久化的 Cron / 定时器 / 超时任务调度 |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | 存储转发遥测（基于 WAL） |

## 浏览器端 / 前端 {#browser-side--frontend}

| 包 | 框架 | 何时需要 |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **框架无关** —— 原生 JS、Vue、Svelte、Solid、Angular、Lit、React、Web Worker | 需要构建调用 Titan 后端的浏览器客户端时 |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **仅限 React** —— 在 netron-browser 之上的可选封装层 | 前端使用 React 时 |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **仅限 React** —— MUI v9 设计系统 | 前端使用 React 且需要预构建组件时 |

**使用矩阵：**

| 前端技术栈 | 安装 |
| -------------- | ------- |
| 原生 JS / TypeScript | 仅 `netron-browser` |
| Vue 3 | 仅 `netron-browser`（封装为 `reactive`/`ref`） |
| Svelte | 仅 `netron-browser`（封装为 stores） |
| Solid | 仅 `netron-browser`（封装为 signals） |
| Angular | 仅 `netron-browser`（封装为服务 / RxJS） |
| Lit | 仅 `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react`（+ 可选 `prism`） |
| Web Worker | 仅 `netron-browser` |

## 监督器（按需启用） {#supervisor-opt-in}

| 包 | 说明 |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | 应用监督器 + CLI + Web 控制台 + MCP 服务器。可选。参见 [Titan 与 Omnitron 对比](../foundations/titan-vs-omnitron.md)。 |

## 共享工具库（框架无关） {#shared-utilities-framework-agnostic}

职责专注的工具包。上述所有组件内部均会使用；也可复用于非 Omnitron 项目中。

| 包 | 用途 |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | 零依赖的角色、权限目录与编译期权限检查 |
| [`@omnitron-dev/common`](../utilities/common.md) | 类型谓词、Promise 辅助工具、对象工具、数据结构 |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | 抗碰撞的 URL 安全唯一 ID |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | 支持并行/串行/归约的异步事件发射器 |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | 可扩展的 MessagePack，支持原生 JS 类型（Date、Map、Set、BigInt、Error） |
| [`@omnitron-dev/kb`](../utilities/kb.md) | 知识库框架（为 `omnitron kb mcp` 提供底层支持） |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | 跨运行时测试工具（Node + Bun + Deno） |

### 共享内部包 {#shared-internals}

还有两个已发布但你无需手动安装的包：`titan` 和 `netron-browser` 均依赖它们，这正是其设计意义所在——它们各自提供了单一的权威定义，避免通信两端各自维护副本而出现语义漂移。

| 包 | 用途 |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | 传输数据包、服务定义、标识符及共享错误层级。零依赖 |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | 环境无关的 HTTP 原语 —— 缓存管理器、重试管理器、查询构建器、可配置请求代理 |

它们的版本会随使用它们的包同步更新；请固定（pin）使用方的版本，而非这两个包的版本。

关于这两个包的详细信息请参阅[协议与 HTTP 原语](./protocol.md)，所有声明的入口点请参阅 [API 索引](./api-index.mdx)。

## 许可证 {#license}

所有软件包均采用 MIT 许可证。

## 安装矩阵 {#install-matrices}

### 仅后端服务 {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### 后端 + 浏览器客户端（任意框架） {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### 后端 + React 前端 {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### 完整的 Omnitron 监督平台 {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## 另请参阅 {#see-also}

- [安装指南](../getting-started/installation.md) —— 详细安装路径与子路径导入说明
- [Titan 与 Omnitron 对比](../foundations/titan-vs-omnitron.md) —— 不使用 Omnitron 时的运行方式
- [架构设计](../foundations/architecture.md) —— 各层如何组合协作
- [方案对比](../comparison.md) —— 与其他技术栈的对比
