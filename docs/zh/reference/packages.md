---
sidebar_position: 1
id: "zh/reference/packages"
slug: "/zh/docs/reference/packages"
title: "包索引"
description: "从该 monorepo 发布的每一个包，按职责分组。"
locale: "zh"
canonicalId: "reference/packages"
canonicalSha256: "250b2f53b434bb82"
---

# 包索引 {#package-index}

这些包来自 [Omnitron 私有仓库](../getting-started/package-registry.md)。在运行安装命令前，请先配置项目并检查读取权限。

请根据你正在构建的系统部分来选择对应的包。[API 索引](./api-index.mdx) 列出了对应索引提交处的公共入口点与符号声明。对于源码 SDK 或混合版本应用，请查阅[兼容性指南](./compatibility.md)与[组合边界](../foundations/composition.md)。

## 服务端 / 后端 {#server-side--backend}

### 核心框架 {#core-framework}

| 包 | 说明 | 是否必需？ |
| --- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | 后端框架 — 依赖注入（DI）、模块、生命周期、**内置全部 4 种传输协议（HTTP/WS/TCP/Unix）的服务端 Netron**、校验、错误处理 | ✓ |

`@omnitron-dev/titan` 是**自给自足的**。服务端 Netron（包括每一种传输协议）均以子路径导出（`@omnitron-dev/titan/netron`、`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`）的形式内置其中。服务端无需额外安装其他包。

### 后端模块（可选） {#backend-modules-opt-in}

来自同一工作区发布版本的独立可安装包。请为所选后端安装声明的对等依赖（peer dependencies）和可选驱动；不要根据包边界自行推断独立版本兼容性。

| 包 | 用途 |
| -- | ---- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT/JWKS 身份认证（HS256 / RS256 / ES256）、共享会话、会话权威与 `service-token` 预设、Cookie/Bearer 令牌传输以及所有者恢复 |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU 缓存及可选的由调用方提供的 L2 适配器 |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + 数据库迁移 + RLS 插件 |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | 基于 Redis 的服务发现 + 心跳检测 |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | 带历史记录的进程内事件总线 |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | 健康检查 + 就绪探针（符合 k8s 规范） |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | 分布式 Redis 锁（Lua 脚本、UUID 所有权） |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | 由 Titan 托管的文档服务、访问过滤、实时编辑与 MCP 适配器 |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP 服务、邮件模板以及可选的持久化 SQL 发件箱工作进程 |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | 原生计数器 / 仪表盘 / 直方图与时间序列存储；可选文本导出 |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | 多渠道投递 + 死信队列（DLQ）+ rotif 消息推送 |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | 进程管理器 / 工作进程池 / 自动扩缩容 |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | 令牌桶 / 滑动窗口 / 固定窗口限流 |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis 客户端（集群、哨兵、命名实例） |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | 本地与 S3 对象存储适配器 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | 带持久化能力的 Cron / 定时轮询 / 延时任务 |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | 存储转发式遥测中继（基于 WAL） |

## 浏览器端 / 前端 {#browser-side--frontend}

| 包 | 框架 | 适用场景 |
| -- | ---- | -------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **框架无关** — 原生 JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers | 你需要构建一个调用 Titan 后端的浏览器客户端 |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **仅限 React** — 构建在 netron-browser 之上的可选封装层 | 你的前端使用 React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **仅限 React** — MUI v9 设计系统 | 你的前端使用 React，且需要开箱即用的预置组件 |

**使用矩阵：**

| 前端技术栈 | 安装 |
| ---------- | ---- |
| 原生 JS / TypeScript | 仅 `netron-browser` |
| Vue 3 | 仅 `netron-browser`（封装在 `reactive`/`ref` 中） |
| Svelte | 仅 `netron-browser`（封装在 stores 中） |
| Solid | 仅 `netron-browser`（封装在 signals 中） |
| Angular | 仅 `netron-browser`（封装在 services / RxJS 中） |
| Lit | 仅 `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react`（+ 可选 `prism`） |
| Web Worker | 仅 `netron-browser` |

## 文档与发布（Lumen） {#documentation-and-publishing-lumen}

| 包 | 职责 |
| -- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | 静态文档编译器、语料图谱、校验门禁、Pagefind 搜索及 CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Markdown/PDX 解析器、类型化 AST、HTML/Markdown/Typst 转换、代码高亮、图表及 MCP 契约 |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | 文档布局、本地化搜索对话框以及选择性孤岛水合运行时 |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Docusaurus 内容迁移与路由/锚点契约比对 |

## 监管器（可选） {#supervisor-opt-in}

| 包 | 说明 |
| -- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | 应用监管器 + CLI + Web 控制台 + MCP 服务器。可选。参见 [Titan 与 Omnitron](../foundations/titan-vs-omnitron.md)。 |

## 共享工具（与框架无关） {#shared-utilities-framework-agnostic}

专注且精简的工具包。上述所有包均在内部使用它们；也可复用于非 Omnitron 项目。

| 包 | 用途 |
| -- | ---- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | 无依赖的角色、权限目录与编译后校验 |
| [`@omnitron-dev/common`](../utilities/common.md) | 类型谓词、Promise 辅助函数、对象工具、数据结构 |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | 防碰撞且 URL 安全的唯一 ID |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | 支持并行/串行/归约（reduce）的异步事件发射器 |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | 支持原生 JS 类型（Date、Map、Set、BigInt、Error）的可扩展 MessagePack |
| [`@omnitron-dev/kb`](../utilities/kb.md) | 知识库框架（为 `omnitron kb mcp` 提供底层支持） |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | 跨运行时测试工具（Node + Bun + Deno） |

### 共享内部包 {#shared-internals}

还有另外两个包同样已发布，但你无需安装其中的任何一个：`titan` 和 `netron-browser` 都依赖它们，这正是其设计初衷——每个包都是单一权威定义，避免过去那样在通信链路两端各自维护副本而逐渐产生差异。

| 包 | 用途 |
| -- | ---- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | 传输线数据包、服务定义、标识符以及共享错误层级结构。无依赖 |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | 与环境无关的 HTTP 原语 — 缓存管理器、重试管理器、查询构建器、可配置请求代理 |

它们的版本随消费它们的包一同演进；请固定消费方的版本，而非这两个包。

有关这些包的详细信息，请参见[协议与 HTTP 原语](./protocol.md)；有关所有已声明的入口点，请参见[API 索引](./api-index.mdx)。

## 许可证 {#license}

所有包均采用 MIT 许可证。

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

### 完整的 Omnitron 监管平台 {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## 另请参阅 {#see-also}

- [安装指南](../getting-started/installation.md) — 详细安装路径与子路径导入
- [Titan 与 Omnitron](../foundations/titan-vs-omnitron.md) — 无 Omnitron 时的运行方式
- [架构设计](../foundations/architecture.md) — 各层如何组合
- [方案对比](../comparison.md) — 与其他技术栈的对比
