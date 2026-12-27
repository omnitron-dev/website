---
sidebar_position: 1
id: "zh/reference/packages"
slug: "/zh/docs/reference/packages"
title: "包索引"
description: "monorepo 中发布的全部包，按职责分组。"
locale: "zh"
canonicalId: "reference/packages"
canonicalSha256: "cfeb2585dcc0a3a6"
---

# 包索引 {#package-index}

这些包均来自[私有 Omnitron 注册表](../getting-started/package-registry.md)。请在运行安装命令前配置您的项目并检查读取权限。

请根据您正在构建的系统部分选择相应的包。[API 索引](./api-index.mdx)列出了当前索引提交中的公共入口点与符号声明。对于源码级 SDK 或混合版本应用，请参阅[兼容性指南](./compatibility.md)与[组合边界](../foundations/composition.md)。

## 服务端 / 后端 {#server-side--backend}

### 核心框架 {#core-framework}

| 包 | 说明 | 是否必需？ |
| -- | ---- | :--------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | 后端框架 —— DI、模块、生命周期、**内置全部 4 种传输协议（HTTP/WS/TCP/Unix）的服务端 Netron**、校验、错误处理 | ✓ |

`@omnitron-dev/titan` 是**自包含的**。服务端 Netron（包含所有传输协议）作为子路径导出内置其中（`@omnitron-dev/titan/netron`、`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`）。服务端无需安装任何额外的包。

### 后端模块（按需选用） {#backend-modules-opt-in}

来自同一工作区发布版本的独立可安装包。请为所选后端安装声明的对等依赖与可选驱动；切勿仅凭包边界推断各包之间具有独立的版本兼容性。

| 包 | 用途 |
| -- | ---- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT 身份验证（HS256 / RS256 / ES256、JWKS、令牌缓存） |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU 缓存及可选的调用方自定义 L2 适配器 |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + 数据库迁移 + RLS 插件 |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | 基于 Redis 的服务发现 + 心跳检测 |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | 带历史记录的进程内事件总线 |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | 健康检查 + 就绪探针（兼容 k8s 规范） |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | 基于 Redis 的分布式锁（Lua 脚本、UUID 所有权） |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 托管的文档服务、访问权限过滤、实时编辑与 MCP 适配器 |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP 服务、邮件模板及可选的持久化 SQL 发件箱工作器 |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | 原生计数器 / 仪表盘 / 直方图与时序存储；支持可选文本导出 |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | 多渠道投递 + 死信队列（DLQ）+ rotif 消息传递 |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | 进程管理器 / 工作进程池 / 自动扩缩容 |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | 令牌桶 / 滑动窗口 / 固定窗口限流 |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis 客户端（集群、哨兵模式、命名实例） |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | 本地文件系统与 S3 对象存储适配器 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | 支持持久化的 Cron / 周期定时 / 超时调度器 |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | 存储转发式遥测中继（基于 WAL） |

## 浏览器端 / 前端 {#browser-side--frontend}

| 包 | 框架 | 适用场景 |
| -- | ---- | -------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **框架无关** —— 原生 JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers | 当您构建需要调用 Titan 后端的浏览器客户端时 |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **仅限 React** —— 构建于 `netron-browser` 之上的可选封装层 | 当您的前端使用 React 时 |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **仅限 React** —— MUI v9 设计系统 | 当您的前端使用 React 且需要开箱即用的预构建组件时 |

**使用矩阵：**

| 前端技术栈 | 需安装的包 |
| ---------- | ---------- |
| 原生 JS / TypeScript | 仅需 `netron-browser` |
| Vue 3 | 仅需 `netron-browser`（通过 `reactive`/`ref` 封装） |
| Svelte | 仅需 `netron-browser`（通过 stores 封装） |
| Solid | 仅需 `netron-browser`（通过 signals 封装） |
| Angular | 仅需 `netron-browser`（通过服务 / RxJS 封装） |
| Lit | 仅需 `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react`（+ 可选 `prism`） |
| Web Worker | 仅需 `netron-browser` |

## 文档与发布（Lumen） {#documentation-and-publishing-lumen}

| 包 | 职责 |
| -- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | 静态文档编译器、语料图谱、验证门禁、Pagefind 搜索及 CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Markdown/PDX 解析器、类型化 AST、HTML/Markdown/Typst 转换、代码高亮、图表及 MCP 契约 |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | 文档布局组件、本地化搜索对话框及选择性孤岛水合（island hydration）运行时 |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md) | Docusaurus 内容迁移及路由/锚点契约对比工具 |

## 监管器（按需选用） {#supervisor-opt-in}

| 包 | 说明 |
| -- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | 应用监管器 + CLI + Web 控制台 + MCP 服务器。可选。请参阅 [Titan 与 Omnitron 对比](../foundations/titan-vs-omnitron.md)。 |

## 共享工具库（框架无关） {#shared-utilities-framework-agnostic}

职责专注的工具包。被上述所有包在内部使用；也可复用于非 Omnitron 项目中。

| 包 | 用途 |
| -- | ---- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | 无外部依赖的角色模型、权限目录与编译后校验 |
| [`@omnitron-dev/common`](../utilities/common.md) | 类型谓词、Promise 辅助函数、对象工具与数据结构 |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | 抗碰撞、URL 安全的唯一 ID 生成器 |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | 支持并行 / 串行 / reduce 模式的异步事件发射器 |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | 可扩展的 MessagePack 编解码，原生支持 JS 类型（Date、Map、Set、BigInt、Error） |
| [`@omnitron-dev/kb`](../utilities/kb.md) | 知识库框架（为 `omnitron kb mcp` 提供底层支持） |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | 跨运行时测试工具（Node + Bun + Deno） |

### 共享内部包 {#shared-internals}

还有另外两个已发布的包，但您无需安装其中任何一个：`titan` 和 `netron-browser` 均依赖它们，这正是设计初衷 —— 它们各自作为单一定义存在，避免了过去在通信线路两端各自维护的副本逐渐产生偏差。

| 包 | 用途 |
| -- | ---- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | 传输数据包、服务定义、标识符以及共享错误体系。无外部依赖 |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | 环境无关的 HTTP 原语 —— 缓存管理器、重试管理器、查询构建器、可配置请求代理 |

它们的版本会随消费它们的包一同变更；请锁定消费端包的版本，而非这两个内部包。

有关这些包的详细说明请参阅[协议与 HTTP 原语](./protocol.md)，所有声明的入口点请参阅[API 索引](./api-index.mdx)。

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

- [安装指南](../getting-started/installation.md) —— 详细的安装路径与子路径导入说明
- [Titan 与 Omnitron 对比](../foundations/titan-vs-omnitron.md) —— 脱离 Omnitron 可独立运行的能力范围
- [架构概览](../foundations/architecture.md) —— 各层级如何组合协作
- [方案对比](../comparison.md) —— 与其他替代技术栈的对比
