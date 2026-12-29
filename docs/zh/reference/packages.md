---
sidebar_position: 1
id: "zh/reference/packages"
slug: "/zh/docs/reference/packages"
title: "软件包索引"
description: "单体仓库中发布的全部软件包，按职责分组。"
locale: "zh"
canonicalId: "reference/packages"
canonicalSha256: "22718acbe47e3425"
---

# 软件包索引 {#package-index}

这些软件包来自 [Omnitron 私有注册表](../getting-started/package-registry.md)。在运行安装命令之前，请先配置项目并检查读取权限。

请根据正在构建的系统部分选择相应的软件包。[API 索引](./api-index.mdx)列出了索引提交中所有的公共入口点与符号声明。对于源码 SDK 或混合版本应用，请参阅[兼容性指南](./compatibility.md)与[组合边界](../foundations/composition.md)。

## 服务端 / 后端 {#server-side--backend}

### 核心框架 {#core-framework}

| 软件包 | 说明 | 是否必需 |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | 后端框架 —— 依赖注入（DI）、模块、生命周期、**内置全部 4 种传输协议（HTTP/WS/TCP/Unix）的服务端 Netron**、校验与错误处理 | ✓ |

`@omnitron-dev/titan` 是**自给自足**的。服务端 Netron（包括全部传输协议）均已作为子路径导出内置其中（`@omnitron-dev/titan/netron`、`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`）。服务端无需安装额外的软件包。

### 后端模块（按需启用） {#backend-modules-opt-in}

来自同一工作区发布的独立可安装软件包。请为所选后端安装声明的对等依赖和可选驱动；切勿根据软件包边界推断独立版本兼容性。

| 软件包 | 用途 |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT/JWKS 身份验证（HS256 / RS256 / ES256）、共享会话与会话权威预设、Cookie / Bearer 令牌传输以及所有者恢复 |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU 缓存及可选的由调用方提供的 L2 适配器 |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + 数据库迁移 + 行级安全（RLS）插件 |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | 基于 Redis 的服务发现 + 心跳检测 |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | 带历史记录的进程内事件总线 |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | 健康检查 + 就绪探针（符合 Kubernetes 规范） |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | 基于 Redis 的分布式锁（Lua 脚本，UUID 所有权） |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 托管的文档服务、访问过滤、实时编辑及 MCP 适配器 |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP 服务、模板以及可选的持久化 SQL 发件箱（outbox）工作进程 |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | 原生计数器 / 仪表盘 / 直方图与时间序列存储；支持可选文本导出 |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | 多渠道投递 + 死信队列（DLQ）+ rotif 消息传递 |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | 进程管理器 / 工作进程池 / 自动扩缩容 |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | 令牌桶 / 滑动窗口 / 固定窗口限流 |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis 客户端（集群、哨兵、命名实例） |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | 本地与 S3 对象存储适配器 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | 支持持久化的 Cron 定时任务 / 间隔任务 / 超时任务 |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | 存储转发遥测（基于 WAL 日志） |

## 浏览器端 / 前端 {#browser-side--frontend}

| 软件包 | 适用框架 | 适用场景 |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **框架无关** —— 原生 JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers | 构建需要调用 Titan 后端的浏览器客户端时 |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **仅限 React** —— 构建于 netron-browser 之上的可选封装层 | 前端使用 React 时 |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **仅限 React** —— MUI v9 设计系统 | 前端使用 React 且希望使用预置组件时 |

**使用矩阵：**

| 前端技术栈 | 安装包 |
| -------------- | ------- |
| 原生 JS / TypeScript | 仅 `netron-browser` |
| Vue 3 | 仅 `netron-browser`（封装至 `reactive`/`ref`） |
| Svelte | 仅 `netron-browser`（封装至 stores） |
| Solid | 仅 `netron-browser`（封装至 signals） |
| Angular | 仅 `netron-browser`（封装至 services / RxJS） |
| Lit | 仅 `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react`（+ 可选 `prism`） |
| Web Worker | 仅 `netron-browser` |

## 文档与发布（Lumen） {#documentation-and-publishing-lumen}

| 软件包 | 职责 |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | 静态文档编译器、语料库图谱、验证关卡、Pagefind 搜索及 CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Markdown/PDX 解析器、强类型 AST、HTML/Markdown/Typst 转换、语法高亮、图表及 MCP 契约 |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | 文档布局、本地化搜索对话框及选择性孤岛（island）注水运行时 |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Docusaurus 内容迁移与路由/锚点契约对比 |

## 监管器（按需启用） {#supervisor-opt-in}

| 软件包 | 说明 |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | 应用监管器 + CLI + Web 控制台 + MCP 服务器。可选安装。参阅 [Titan 与 Omnitron 对比](../foundations/titan-vs-omnitron.md)。 |

## 共享工具库（框架无关） {#shared-utilities-framework-agnostic}

职责专注的软件包。上述所有组件内部均使用它们，也可复用于非 Omnitron 项目。

| 软件包 | 用途 |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | 无依赖的角色、权限目录与编译期检查 |
| [`@omnitron-dev/common`](../utilities/common.md) | 类型谓词、Promise 辅助函数、对象工具及数据结构 |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | 抗碰撞、URL 安全的唯一标识符 |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | 支持并行 / 串行 / 归约（reduce）模式的异步事件发射器 |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | 可扩展的 MessagePack，支持原生 JS 类型（Date、Map、Set、BigInt、Error） |
| [`@omnitron-dev/kb`](../utilities/kb.md) | 知识库框架（为 `omnitron kb mcp` 提供底层支持） |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | 跨运行时测试工具（支持 Node + Bun + Deno） |

### 共享内部包 {#shared-internals}

另外还有两个已发布的软件包，但您无需直接安装它们：`titan` 和 `netron-browser` 都依赖它们，这也正是其设计初衷 —— 每个包都是一份单一定义，取代了过去在网络通信两端各自维护、逐渐产生偏差的成对副本。

| 软件包 | 用途 |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | 线缆数据包、服务定义、标识符与共享错误层次结构。无外部依赖 |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | 环境无关的 HTTP 原语 —— 缓存管理器、重试管理器、查询构建器、可配置请求代理 |

它们的版本随使用它们的软件包同步更新；请锁定上层包的版本，而非这两个内部包。

有关这些软件包的详情，请参阅[协议与 HTTP 原语](./protocol.md)；有关所有已声明的入口点，请参阅[API 索引](./api-index.mdx)。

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

### 完整的 Omnitron 监管平台 {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## 另请参阅 {#see-also}

- [安装指南](../getting-started/installation.md) —— 详细安装路径与子路径导入
- [Titan 与 Omnitron 对比](../foundations/titan-vs-omnitron.md) —— 不使用 Omnitron 时可运行的组件
- [架构](../foundations/architecture.md) —— 各层级如何组合
- [方案对比](../comparison.md) —— 与其他技术栈对比
