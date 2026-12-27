---
sidebar_position: 2
id: "zh/reference/glossary"
slug: "/zh/docs/reference/glossary"
title: "术语表"
description: "涵盖整个技术栈中使用的所有术语，附有交叉引用。"
locale: "zh"
canonicalId: "reference/glossary"
canonicalSha256: "b07822155016a4fc"
---

# 术语表 {#glossary}

涵盖整个技术栈中使用的所有术语，附有交叉引用，可点击前往深入介绍页面。

## A {#a}

**Application（应用）** — 由 `Application.create(module, options)` 创建的根 Titan 对象，持有 DI 容器、Netron 传输层以及生命周期钩子。
→ [Application](../titan/application)

**`@Auth(opts)`** — 来自 `titan-auth` 的方法装饰器，用于按角色控制 RPC 调用的访问权限，例如 `@Auth({roles: ['admin']})`。
→ [Auth 装饰器](../titan/modules/auth.mdx#decorators)

**`AuthenticationClient`** — 浏览器端认证状态管理器（来自 `@omnitron-dev/netron-browser/auth`）：负责存储令牌、自动刷新以及跨标签页同步。
→ [netron-browser 认证](../frontend/netron/auth.md)

**Autoscaler（自动扩缩器）** — `titan-pm` 内置的工作进程池扩缩器，根据 CPU / 队列深度 / 内存情况动态调整 `instances` 数量。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff（退避）** — 重试之间的指数级延迟。`computeBackoff()` 是共享的基础原语。

**`BackendPool`** — 多后端 RPC 客户端，按服务名称模式将调用路由至不同的 Netron 服务器。
→ [多后端](../frontend/netron/multi-backend.md)

**Block（区块组件）** — 高阶 Prism 复合组件，例如 `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`。
→ [Prism 区块](../frontend/prism/blocks.md)

**Bootstrap（引导入口）** — 每个应用的入口文件，用于导出 `defineSystem({...})`。编排器通过导入该文件来获知应用的进程拓扑。
→ [配置](../omnitron/configuration.md)

## C {#c}

**Cache key（缓存键）** — 用于 `useQuery` 的 `[service, method, args]` 元组，其中参数会进行深度相等比较。

**`@Cacheable`** — 在 `titan-cache` 中对方法的返回值进行记忆化缓存。

**`cuid`** — 抗碰撞且 URL 安全的 ID 生成器。
→ [cuid](../utilities/cuid.md)

**Circuit breaker（熔断器）** — 在连续失败 N 次后触发熔断；在冷却期内执行快速失败，冷却结束后通过一次探测请求进入半开状态。
→ [浏览器客户端 / 流式 HTTP 接口](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode（经典模式）** — 每个应用的启动模式之一，由单个子进程（fork）端到端地运行完整的引导流程。可与 **module-worker mode（模块工作进程模式）** 对比。

**Cluster（集群）** — 一组具备领导者选举与状态复制能力的 Omnitron 守护进程。不同于 **fleet（节点群）**（无领导者选举）。
→ [集群与节点群](../omnitron/cluster.md)

**`cnf.fp`** — 通过 HMAC 将短期访问令牌绑定到长期刷新令牌 ID 的 JWT 声明。当刷新链发生轮换时，使对应的访问令牌立即失效。

**Codegen（代码生成）** — 服务端与客户端之间的代码转换步骤（例如 OpenAPI → TS、protobuf → TS）。本技术栈采用**零**代码生成。

**Container（容器）** — DI 注册表，负责解析和缓存提供者，基于 Nexus 原语构建。

**Container identity check（容器身份检查）** — 启动时守卫机制，确保应用模块导入的 `Container` 类与守护进程所使用的在物理上为同一个类。版本不一致时会明确报错，而非导致难以排查的故障。

**Contextual injection（上下文注入）** — 相同的 DI 令牌，可根据请求上下文（多租户、多环境）选择不同的提供者。

**Contract（契约）** — TypeScript 服务接口，即服务端与客户端之间的契约。

## D {#d}

**Daemon（守护进程）** — 长期运行的 Omnitron 监控进程。始终保持运行；其他组件（CLI、Web 应用）均为瞬态进程。
→ [守护进程](../omnitron/daemon.md)

**Decorator（装饰器）** — TypeScript 元数据语法，如 `@Service`、`@Public`、`@Inject` 等，驱动 DI 与 Netron 的核心语法体系。
→ [装饰器目录](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` 中的函数，用于声明整个生态系统（应用、栈环境、基础设施、监控配置）。

**`defineSystem(definition)`** — 每个应用 `bootstrap.ts` 中的函数，用于声明进程拓扑（`IProcessEntry[]`）。

**DI（依赖注入）** — Dependency Injection 的缩写。容器负责解析通过构造函数或 `@Inject(token)` 声明的依赖项。

**Discovery（服务发现）** — 服务发现原语（`titan-discovery`）。基于 Redis 并带心跳机制的注册表，支持多 Pod 感知。

**DLQ（死信队列）** — Dead-Letter Queue 的缩写。发送失败的通知会进入此队列，以便进行人工排查。

**DTO（数据传输对象）** — Data Transfer Object 的缩写，即 RPC 方法返回的类型化数据结构。

## E {#e}

**Ecosystem（生态系统）** — 顶层项目配置（`omnitron.config.ts`），列出应用、栈环境、监控配置以及基础设施。

**Edge（边缘运行时）** — 专为靠近用户的短时请求而设计的运行时（如 Cloudflare Workers、Deno Deploy）。Omnitron 守护进程不支持此类环境（仅支持 Node）。

**Event-bus（事件总线）** — 跨服务事件分发机制。`titan-events` 提供进程内事件总线；`titan-notifications` 则在此基础上增加了跨进程的持久化投递能力。

## F {#f}

**Fan-out architecture（扇出架构）** — 生产环境拓扑形态：一个身份认证应用加上 N 个业务专项应用，共享 JWT 与 Redis 会话注册表。

**`@Field`** — Prism 的 Schema 感知表单字段组件。从 `<SchemaProvider>` 读取 zod schema 以获取字段类型、是否必填及约束条件。

**Fleet（节点群）** — 按别名寻址的远程守护进程清单。区别于 **cluster（集群）**（集群额外包含领导者选举）。

**`forFeature(...)`** — 模块工厂方法，用于在 `forRoot` 之后追加按功能划分的配置（如仓储、健康指示器、命名客户端等）。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — 顶层模块工厂方法，分别对应同步配置与异步配置。

**`forWorker(...)`** — `titan-notifications` 专用的工厂方法，用于工作进程 Pod（区别于生产者 Pod）。

## G {#g}

**Gateway（网关）** — 随 Omnitron 捆绑提供的 OpenResty/Lua 反向代理。按栈环境配置，支持 Lua 维护模式。

**Glossary（术语表）** — 本页面。

## H {#h}

**Health probe（健康探针）** — 存活/就绪检查，用于返回服务状态，由 `titan-health` 指示器驱动。

**Hook（钩子）** — 在 `IAppDefinition` / `IProcessEntry` 上声明的生命周期回调（如 `beforeStart`、`afterStart`、`onHealthCheck` 等）。

## I {#i}

**Infrastructure subsystem（基础设施子系统）** — Omnitron 的声明式资源编排器，用于管理 Postgres / Redis / S3 / 自定义容器。
→ [基础设施](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI 装饰器，用于标记参数或属性以按令牌进行依赖解析。

**`@Injectable()`** — 类装饰器，将类标记为可由 DI 容器实例化。

**`IProcessEntry`** — `defineSystem` 中的单进程规范。每个条目对应一个子进程（fork），若 `instances > 1` 则对应 N 个。

## J {#j}

**JWKS** — JSON Web Key Set（JSON Web 密钥集）。用于验证 RS256 JWT 的公钥集合，通过 URL 进行轮换。

**JWT** — JSON Web Token。默认的认证凭据格式。

## K {#k}

**Kb** — 驱动 `omnitron kb mcp` 的知识库框架。
→ [kb](../utilities/kb.md)

**Kysera** — 随 `titan-database` 提供的 Kysely 及其插件集，包含行级安全（RLS）、软删除、时间戳和审计功能。

## L {#l}

**L1 / L2 cache（一级/二级缓存）** — 两级缓存架构：L1 为进程内缓存（LRU/LFU），L2 为 Redis 缓存（持久化）。

**Leader election（领导者选举）** — 集群模式使用的简化版 Raft 变体算法。选举超时时间为 5–15 秒，心跳间隔为 2 秒。

**Lifecycle（生命周期）** — `onInit` → `onStart` → `onStop` → `onDestroy`，按依赖顺序依次触发。

**Logger（日志记录器）** — 基于 pino 的结构化日志记录器，属于内置模块。

**Lua maintenance flag（Lua 维护标志）** — 存储于 Redis 中的网关级开关；开启后无需重启即可直接返回 503 状态码及维护页面。

## M {#m}

**MCP** — Model Context Protocol（模型上下文协议），供 AI 智能体发现并调用工具的标准协议。Omnitron 的 MCP 服务器对外暴露约 40 个工具。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — 二进制序列化格式，为 Netron 的默认线协议格式；支持保留 Date / Map / Set / BigInt / Error 类型。
→ [msgpack](../utilities/msgpack.md)

**Middleware（中间件）** — 可插拔的逐次调用钩子，包含三个阶段：请求前（pre-request）/ 响应后（post-response）/ 错误处理（error）。
→ [中间件](../frontend/netron/middleware.md)

**Module（模块）** — 组合的基本单元，即带有 `@Module({...})` 装饰器的类，用于声明 providers + imports + exports。

**Module-worker mode（模块工作进程模式）** — 每个应用的启动模式之一，其中每个 `IProcessEntry` 均为一个独立子进程（fork），仅导入该进程自身的模块文件。可与 **classic mode（经典模式）** 对比。

## N {#n}

**Nexus** — Titan 使用的自定义 DI 容器，基于类令牌，支持上下文注入。

**Netron** — Titan 的 RPC 通信平面，可通过四种传输协议暴露同一个 `@Service`。→ [Netron](../titan/netron)

**Node（节点）** — 既可指 Node.js 进程，也可指节点群中的节点（主机），具体含义视上下文而定。

**`NodeInfo`** — 服务发现中的单节点元数据，包含 ID、地址、服务列表及时间戳。

## O {#o}

**`OmnitronDaemon`** — 守护进程的主要 RPC 服务，提供 26 个方法：启动 / 停止 / 重启 / 扩缩容 / 检查等。

**Operator（操作员）** — 通过 CLI / 控制台 / MCP 操控平台的人类操作员或智能体。同时也是中间层级的 RBAC 角色（`viewer < operator < admin`）。

**Orchestrator（编排器）** — 守护进程内部负责单应用启动的子系统（包括引导加载器、ts 编译器、文件监听器、依赖解析器等）。
→ [编排器](../omnitron/orchestrator.md)

## P {#p}

**P2C** — 二选一随机负载均衡（Power-of-two-choices）。随机选取 2 个工作进程，并将请求分发给负载较低的一个，可实现接近最优的负载均衡效果。

**PaaS** — 平台即服务（Platform-as-a-Service），如 Fly.io / Railway / Render。

**`@PostConstruct`** / **`@PreDestroy`** — 作用于方法上的生命周期装饰器。

**`@Process()`** — 将类标记为 `titan-pm` 工作进程。

**`@Public()`** — 在 Netron（核心）中用于对外暴露方法；在 titan-auth 中作为跳过认证的标记；在 titan-pm 中作为工作进程 IPC 标记。三个同名装饰器具有不同作用，通过导入来源加以区分。

**Pillar（核心支柱）** — 技术栈的顶层架构层级：Titan、Netron、Prism、Omnitron。

**`<PrismProvider>`** — Prism 组件的根级提供者，用于配置 MUI 主题、消息提示条（snackbar）等。

## Q {#q}

**Query cache（查询缓存）** — netron-react 中基于 QueryCache 构建的 React 感知缓存，为 `useQuery` / `useMutation` 提供底层支持。

## R {#r}

**RBAC** — 基于角色的访问控制（Role-Based Access Control），内置三个角色：viewer、operator、admin。

**Reconciler（协调器）** — 基础设施子系统的控制循环：比对声明的服务与实际运行的容器，并执行创建 / 重建 / 重启 / 移除操作。

**RLS** — 行级安全（Row-Level Security），Postgres 原生特性；`titan-database` 的 Kysera 插件在 SQL 层强制执行多租户隔离。

**Route（路由）** — 在 RPC 中无此概念（服务持有的是方法而非 URL）；在 Web 应用中指 react-router-dom 路径。

## S {#s}

**Sandbox（沙箱）** — 按上下文隔离的 DI 作用域，用于多租户请求处理。

**Schema-aware form（Schema 感知表单）** — Prism 的 `<SchemaProvider>` + `<Field>` 组合模式，由 Schema 驱动输入框类型、必填校验及约束规则。

**Service（服务）** — 带有 `@Service('name@version')` 装饰器的类，通过 Netron 对外暴露 `@Public()` 方法。

**Service descriptor（服务描述符）** — 服务的运行时元数据，包含名称、版本、方法及 Schema，由 `getServiceDescriptor` 返回。

**Session（会话）** — 用户认证会话。其 ID 存储在 Redis 的 `omni:session:{sid}` 键下，删除即可实现即时吊销。

**Stack（栈环境）** — 项目中命名的运行环境（dev / staging / prod），各自可拥有独立的基础设施覆盖配置。

**Stale-while-revalidate（过期仍返回并后台刷新）** — 一种缓存策略：先返回过期数据，同时在后台异步刷新。`titan-cache` 中声明了该名称的配置项，但当前实现尚未使用。

## T {#t}

**TTL** — 生存时间（Time-to-live），用于缓存条目、会话记录及服务发现心跳。

**`titan-X`** — 可单独安装的官方工作区包（例如 `titan-auth`、`titan-cache`）。

**Topology（拓扑）** — 每个进程声明的 `expose` / `access` 配置，用于控制跨进程服务网格。

**Transport（传输协议）** — 线协议传输方式。Netron 支持四种传输协议：HTTP、WS、TCP、Unix。

**Tutorial（教程）** — 涵盖 6 个步骤的入门指南。
→ [教程](../tutorial)

## U {#u}

**Unix socket（Unix 套接字）** — 本地进程间通信（IPC）机制，是 Omnitron 守护进程的默认管理平面（`~/.omnitron/daemon.sock`）。

**Uptime bar（运行时间状态条）** — Web 应用中为每个节点展示的 90 天绿/黄/红运行状态可视化条。

## V {#v}

**`@Validate({ input: schema })`** — 在方法体执行前运行 zod schema 校验的装饰器。输入不合法时会抛出 `Errors.validation`。

**Viewer（查看者）** — 最低权限的 RBAC 角色，仅拥有只读权限：list / inspect / status / metrics / health / logs。

## W {#w}

**WAL** — 预写式日志（Write-Ahead Log），被 `titan-telemetry-relay` 用于持久化缓冲。

**Worker pool（工作进程池）** — 采用 P2C 负载均衡的多实例进程组，由 `titan-pm` 管理。

## Z {#z}

**Zod** — Schema 校验库，贯穿用于参数校验、配置及契约类型，并从 `@omnitron-dev/titan/validation` 重新导出。

**Zero codegen（零代码生成）** — 本技术栈的标志性特性：服务端与客户端之间无需生成任何中间代码，TypeScript 编译器是唯一的真实来源。

## 另请参阅 {#see-also}

- [包参考](./packages.md) — 每个 npm 包的详细说明
- [架构](../foundations/architecture.md) — 各组件的定位与职责
- [对比](../comparison.md) — 在同类方案语境下理解各项术语
