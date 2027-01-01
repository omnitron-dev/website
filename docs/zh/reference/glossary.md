---
sidebar_position: 2
id: "zh/reference/glossary"
slug: "/zh/docs/reference/glossary"
title: "术语表"
description: "整个技术栈中使用的所有术语，附带交叉引用。"
locale: "zh"
canonicalId: "reference/glossary"
canonicalSha256: "1e1b60c60f53123b"
---

# 术语表 {#glossary}

整个技术栈中使用的术语。已建立交叉引用；点击可跳转至更深入的说明页面。

## A {#a}

**Application（应用）** — 由 `Application.create(module, options)` 创建的 Titan 根对象。拥有 DI 容器、Netron 传输层以及生命周期钩子。
→ [Application](../titan/application)

**`@Auth(opts)`** — 来自 `@omnitron-dev/titan/decorators` 的方法装饰器，用于按角色/权限/策略门控 Netron RPC 调用。例如 `@Auth({ roles: ['admin'] })`。（`@omnitron-dev/titan-auth` 另外提供 `@RequireAuth` / `@RequireRole` 装饰器。）
→ [Netron 认证](../titan/netron/authentication.md)

**`AuthenticationClient`** — 浏览器端认证状态管理器（来自 `@omnitron-dev/netron-browser`）：存储令牌、自动刷新并在多个标签页之间同步。
→ [netron-browser 认证](../frontend/netron/auth.md)

**Autoscaler（自动扩缩器）** — `titan-pm` 内置的工作进程池扩缩器。根据 CPU / 队列深度 / 内存调整 `instances` 数量。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff（退避）** — 重试之间的指数级延迟。`computeBackoff()` 是共享的基础原语。

**`BackendPool`** — 多后端 RPC 客户端；按服务名称模式将调用路由到不同的 Netron 服务器。
→ [多后端](../frontend/netron/multi-backend.md)

**Block（区块）** — 高阶 Prism 复合组件——`<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`。
→ [Prism 区块](../frontend/prism/blocks.md)

**Bootstrap（引导入口）** — 每个应用用于导出 `defineSystem({...})` 的入口文件。编排器通过导入它来了解应用的进程拓扑。
→ [配置](../omnitron/configuration.md)

## C {#c}

**Cache key（缓存键）** — 用于 `useQuery` 的 `[service, method, args]`。参数按深度相等（deep-equal）进行比较。

**`@Cacheable`** — 在 `titan-cache` 中记忆化（缓存）方法的返回值。

**`cuid`** — 抗碰撞、URL 安全的 ID 生成器。
→ [cuid](../utilities/cuid.md)

**Circuit breaker（熔断器）** — 连续失败 N 次后触发熔断；在冷却期间快速失败（fail-fast）。冷却结束后通过单次探测请求进入半开状态。
→ [浏览器客户端 / 链式 HTTP 接口](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode（经典模式）** — 单应用启动模式，由一个 fork 进程端到端运行完整的引导流程。与 **module-worker mode（模块工作进程模式）**相对。

**Cluster（集群）** — 具有领导者选举和状态复制能力的一组 Omnitron 守护进程。不同于 **fleet（节点群）**（无选举机制）。
→ [集群与节点群](../omnitron/cluster.md)

**`cnf.fp`** — JWT 声明字段，通过 HMAC 将短期有效的访问令牌绑定到长期有效的刷新令牌 ID。当刷新链轮换时，立即使访问令牌失效。

**Codegen（代码生成）** — 服务端与客户端之间的转换步骤（例如 OpenAPI → TS、protobuf → TS）。本技术栈采用**零**代码生成设计。

**Container（容器）** — DI 注册表；用于解析并缓存提供者。基于 Nexus 原语构建。

**Container identity check（容器身份校验）** — 启动时保护检查，确保应用模块所导入的 `Container` 类与守护进程中的是物理上的同一个类。版本不一致时会直接报错，而不是引发难以排查的诡异故障。

**Contextual injection（上下文注入）** — 同一个 DI 令牌，根据请求上下文选择不同的提供者（多租户、多环境）。

**Contract（契约）** — TypeScript 服务接口。服务端与客户端之间的契约。

## D {#d}

**Daemon（守护进程）** — 长期运行的 Omnitron 监控进程。始终保持运行；其余一切（CLI、Web 应用）均为临时性的。
→ [守护进程](../omnitron/daemon.md)

**Decorator（装饰器）** — TypeScript 元数据语法。`@Service`、`@Public`、`@Inject` 等。用于驱动 DI 与 Netron 语法。
→ [装饰器目录](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` 中用于声明生态系统（应用、技术栈、基础设施、监控配置）的函数。

**`defineSystem(definition)`** — 每个应用的 `bootstrap.ts` 中用于声明进程拓扑（`IProcessEntry[]`）的函数。

**DI** — 依赖注入（Dependency Injection）。容器会解析通过构造函数或 `@Inject(token)` 声明的依赖项。

**Discovery（服务发现）** — 服务发现原语（`titan-discovery`）。基于 Redis 实现、支持心跳检测与多 Pod 感知的注册中心。

**DLQ** — 死信队列（Dead-letter queue）。发送失败的通知会进入此处以供人工排查。

**DTO** — 数据传输对象（Data Transfer Object）。由 RPC 方法返回的类型化数据结构。

## E {#e}

**Ecosystem（生态系统）** — 顶层项目配置（`omnitron.config.ts`）。列出应用、技术栈、监控与基础设施配置。

**Edge（边缘运行时）** — 专为贴近用户的短生命周期请求设计的运行时（Cloudflare Workers、Deno Deploy）。Omnitron 守护进程不支持（仅支持 Node）。

**Event-bus（事件总线）** — 跨服务事件分发机制。`titan-events` 提供进程内事件总线；`titan-notifications` 增加跨进程的持久化投递能力。

## F {#f}

**Fan-out architecture（扇出架构）** — 生产环境架构形态：1 个身份认证应用 + N 个业务专用应用，共享 JWT 与 Redis 会话注册表。

**`<Field>`** — Prism 绑定 RHF（React Hook Form）的表单字段命名空间（`Field.Text`、`Field.Select` 等），配合 `zodResolver` 及可选的 `<SchemaProvider>` 本地化校验构建器使用。

**Fleet（节点群）** — 按别名寻址的远程守护进程清单。与 **cluster（集群）**（增加了领导者选举）不同。

**`forFeature(...)`** — 模块工厂方法，用于在 `forRoot` 之后追加按功能划分的配置（仓储、健康指示器、命名客户端）。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — 顶层模块工厂方法。分别对应同步与异步配置。

**`forWorker(...)`** — `titan-notifications` 专用的工厂方法，用于配置工作 Pod（相对于生产者 Pod）。

## G {#g}

**Gateway（网关）** — 随 Omnitron 捆绑的 OpenResty/Lua 反向代理。按技术栈置备；支持基于 Lua 的维护模式。

**Glossary（术语表）** — 即本页面。

## H {#h}

**Health probe（健康探针）** — 返回服务状态的存活/就绪检查（Live/Ready check）。由 `titan-health` 指示器提供支持。

**Hook（钩子）** — 在 `IAppDefinition` / `IProcessEntry` 上声明的生命周期回调（`beforeStart`、`afterStart`、`onHealthCheck` 等）。

## I {#i}

**Infrastructure subsystem（基础设施子系统）** — Omnitron 用于 Postgres / Redis / S3 / 自定义容器的声明式置备器。
→ [基础设施](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI 装饰器，用于标记需要按令牌解析的参数或属性。

**`@Injectable()`** — 类装饰器，将类标记为可由 DI 实例化的对象。

**`IProcessEntry`** — `defineSystem` 中的单进程规格定义。会对应生成恰好 1 个 fork 进程（若 `instances > 1` 则为 N 个）。

## J {#j}

**JWKS** — JSON Web Key Set（JSON Web 密钥集）。用于验证 RS256 JWT 的公钥集合；通过 URL 进行轮换。

**JWT** — JSON Web Token。默认的认证凭据格式。

## K {#k}

**Kb** — 驱动 `omnitron kb mcp` 的知识库框架。
→ [kb](../utilities/kb.md)

**Kysera** — `titan-database` 内置的 Kysely 及其插件集——包含 RLS、软删除、时间戳与审计功能。

## L {#l}

**L1 / L2 cache（L1 / L2 缓存）** — 两级缓存架构：L1 为进程内缓存（LRU/LFU），L2 为 Redis 缓存（持久化）。

**Leader election（领导者选举）** — 集群模式下基于 PostgreSQL 租约的协调机制（`discovery: 'postgres'`，`leaseTtlMs` 默认 15 秒，`heartbeatInterval` 默认 2 秒）。

**Lifecycle（生命周期）** — `onInit` → `onStart` → `onStop` → `onDestroy`（`onInit`/`onDestroy` 位于提供者上；`onStart`/`onStop` 位于 `@Module` 类和 `Application` 钩子上）。

**Logger（日志器）** — 基于 pino 的结构化日志器；内置模块。

**Lua maintenance flag（Lua 维护标志）** — 存储在 Redis 中的网关级开关；开启后无需重启即可返回 503 状态码及维护页面。

**Lumen** — 文档编译与发布系统（`@omnitron-dev/lumen`、`lumen-ast`、`lumen-ui`、`lumen-migrate`、`titan-lumen`）。
→ [Lumen 概览](../lumen/overview.md)

## M {#m}

**MCP** — 模型上下文协议（Model Context Protocol）。供 AI 智能体发现并调用工具的标准协议。Omnitron 的 MCP 服务器暴露了 62 个带类型定义的工具（51 个守护进程工具 + 11 个 KB 工具）。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — 二进制序列化格式。Netron 的默认线缆传输格式；完整保留 Date / Map / Set / BigInt / Error 类型。
→ [msgpack](../utilities/msgpack.md)

**Middleware（中间件）** — 可插拔的单次调用钩子。包含三个阶段：请求前（pre-request）/ 响应后（post-response）/ 错误处理（error）。
→ [中间件](../frontend/netron/middleware.md)

**Module（模块）** — 组合单元。带有 `@Module({...})` 的类，用于声明 providers + imports + exports。

**Module-worker mode（模块工作进程模式）** — 单应用启动模式，其中每个 `IProcessEntry` 都是一个独立的 fork 进程，且仅导入该进程对应的模块文件。与 **classic mode（经典模式）**相对。

## N {#n}

**Nexus** — Titan 使用的自定义 DI 容器。基于类令牌（class-token）；支持上下文注入。

**Netron** — Titan 的 RPC 平面。同一个 `@Service` 可运行于四种传输协议之上。→ [Netron](../titan/netron)

**Node（节点）** — 既可能指 Node.js 进程，也可能指节点群中的节点（机器）。需结合上下文区分。

**`NodeInfo`** — 服务发现中的单节点元数据：ID、地址、服务列表、时间戳。

## O {#o}

**`OmnitronDaemon`** — 守护进程的主 RPC 服务。包含 32 个方法：start/stop/restart/scale/inspect/watch 等。
→ [服务参考](../omnitron/services-reference.md)

**Operator（操作员）** — 通过 CLI / 控制台 / MCP 操作平台的人员或智能体。同时也是中间层级的 RBAC 角色（`viewer < operator < admin`）。

**Orchestrator（编排器）** — 守护进程内部负责单应用启动的子系统（包含引导加载器、ts 编译器、文件监听器、依赖解析器等）。
→ [编排器](../omnitron/orchestrator.md)

## P {#p}

**P2C** — 二选一幂次负载均衡（Power-of-two-choices）。随机挑选 2 个工作节点，并将请求分发给负载较低的那个。可实现接近最优的负载均衡效果。

**PaaS** — 平台即服务（Platform-as-a-Service）。例如 Fly.io / Railway / Render。

**`@PostConstruct`** / **`@PreDestroy`** — 方法上的生命周期装饰器。

**`@Process()`** — 将类标记为 `titan-pm` 工作进程。

**`@Public()`** — 在 Netron（核心）中暴露方法；在 titan-auth 中用作认证绕过标记；在 titan-pm 中用作工作进程 IPC 标记。三个同名装饰器具有不同效果——通过导入路径加以区分。

**Pillar（支柱）** — 技术栈的顶层模块划分：Titan、Netron、Prism、Lumen、Omnitron。

**`<PrismProvider>`** — Prism 组件的根提供者；用于配置 MUI 主题、消息提示条（snackbar）等。

## Q {#q}

**Query cache（查询缓存）** — netron-react 中基于 QueryCache 构建的 React 感知缓存。为 `useQuery` / `useMutation` 提供底层支持。

## R {#r}

**RBAC** — 基于角色的访问控制（Role-Based Access Control）。内置三种角色：viewer、operator、admin。

**Reconciler（协调器）** — 基础设施子系统的控制循环：比对声明的服务与实际运行的容器；执行创建 / 重建 / 重启 / 移除操作。

**RLS** — 行级安全策略（Row-Level Security）。Postgres 原生特性；`titan-database` 的 Kysera 插件在 SQL 层强制执行租户隔离。

**Route（路由）** — 在 RPC 中：无此概念（服务拥有的是方法，而非 URL）。在 Web 应用中：指 react-router-dom 路径。

## S {#s}

**Sandbox（沙箱）** — 按上下文隔离的 DI 作用域。用于处理多租户请求。

**Schema-aware form（Schema 感知表单）** — Prism 的 `<SchemaProvider>` + `<Field>` 模式。由 Schema 自动驱动输入类型、必填项与校验约束。

**Service（服务）** — 带有 `@Service('name@version')` 的类。通过 Netron 对外暴露 `@Public()` 方法。

**Service descriptor（服务描述符）** — 服务的运行时元数据：名称、版本、方法、Schema。由 `getServiceDescriptor` 返回。

**Session（会话）** — 用户认证会话。ID 以 `omni:session:{sid}` 为键存储在 Redis 中；删除键即可实现即时吊销。

**Stack（技术栈环境）** — 项目中的命名环境（dev / staging / prod）。每个环境均可拥有各自的基础设施覆盖配置。

**Stale-while-revalidate（过期时重新验证）** — 缓存策略：先返回过期数据，同时在后台刷新。`titan-cache` 中虽已声明该名称的选项，但当前实现尚未使用。

## T {#t}

**TTL** — 生存时间（Time-to-live）。用于缓存条目、会话记录及服务发现心跳。

**`titan-X`** — 可独立安装的官方工作区包（例如 `titan-auth`、`titan-cache`）。

**Topology（拓扑）** — 每个进程声明的 `expose` / `access` 配置，用于控制跨进程服务网格。

**Transport（传输协议）** — 线缆传输格式。Netron 支持四种：HTTP、WS、TCP、Unix。

**Tutorial（教程）** — 6 步快速上手指南。
→ [教程](../tutorial)

## U {#u}

**Unix socket（Unix 套接字）** — 本地 IPC 通信机制。Omnitron 守护进程的默认管理平面（`~/.omnitron/daemon.sock`）。

**Uptime bar（运行时间条）** — Web 应用中为每个节点展示的 90 天绿/黄/红状态可视化条。

## V {#v}

**`@Validate({ input: schema })`** — 在方法体执行前运行 zod schema 校验的装饰器。非法输入会抛出 `Errors.validation`。

**Viewer（查看者）** — 权限最低的 RBAC 角色。仅限只读操作：list / inspect / status / metrics / health / logs。

## W {#w}

**WAL** — 预写日志（Write-Ahead Log）。由 `titan-telemetry-relay` 用于持久化缓冲。

**Worker pool（工作进程池）** — 支持 P2C 负载均衡的多实例进程组；由 `titan-pm` 管理。

## Z {#z}

**Zod** — Schema 校验库。贯穿用于数据校验、配置和契约类型，并从 `@omnitron-dev/titan/validation` 重新导出。

**Zero codegen（零代码生成）** — 该技术栈的标志性特性：服务端与客户端之间无需生成代码；TypeScript 编译器是唯一的真实来源。

## 另请参阅 {#see-also}

- [包参考](./packages.md) — 所有 npm 包
- [架构](../foundations/architecture.md) — 各组件的定位与职责
- [方案对比](../comparison.md) — 与其他替代方案对比语境下的术语
