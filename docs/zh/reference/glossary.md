---
sidebar_position: 2
id: "zh/reference/glossary"
slug: "/zh/docs/reference/glossary"
title: "术语表"
description: "技术栈中使用的所有术语，附带交叉引用。"
locale: "zh"
canonicalId: "reference/glossary"
canonicalSha256: "a5fc44c09cb1c7a7"
---

# 术语表 {#glossary}

技术栈中使用的术语。已建立交叉引用；点击即可跳转到更深入的说明页面。

## A {#a}

**Application** — 由 `Application.create(module, options)` 创建的 Titan 根对象。负责管理 DI 容器、Netron 传输层以及生命周期钩子。
→ [Application](../titan/application)

**`@Auth(opts)`** — 来自 `@omnitron-dev/titan/decorators` 的方法装饰器，用于按角色/权限/策略对 Netron RPC 调用进行访问控制。例如 `@Auth({ roles: ['admin'] })`。（`@omnitron-dev/titan-auth` 另外提供了独立的 `@RequireAuth` / `@RequireRole` 装饰器。）
→ [Netron 身份认证](../titan/netron/authentication.md)

**`AuthenticationClient`** — 浏览器端认证状态管理器（来自 `@omnitron-dev/netron-browser`）：负责存储令牌、自动刷新以及跨标签页同步。
→ [netron-browser 身份认证](../frontend/netron/auth.md)

**Autoscaler（自动扩缩器）** — `titan-pm` 内置的工作进程池扩缩器。根据 CPU / 队列深度 / 内存使用情况动态调整 `instances`。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff（退避）** — 重试之间的指数级延迟。`computeBackoff()` 是其共享原语。

**`BackendPool`** — `MultiBackendClient`（`createMultiBackendClient`）底层使用的连接池管理器，负责后端的延迟初始化、健康/排空状态以及生命周期管理（`MultiBackendClient` 通过 `ServiceRouter` 按服务名称模式将调用路由到 Netron 服务器）。
→ [多后端](../frontend/netron/multi-backend.md)

**Block（区块）** — 高阶 Prism 复合组件 —— 如 `AuthBlock`（`AuthBlock.Login`、`AuthBlock.Register` 等）、`<DashboardBlock>`、`<DataGridBlock>`。
→ [Prism 区块](../frontend/prism/blocks.md)

**Bootstrap（引导入口）** — 每个应用的入口文件，用于导出 `defineSystem({...})`。编排器通过导入该文件来了解应用的进程拓扑。
→ [配置](../omnitron/configuration.md)

## C {#c}

**Cache key（缓存键）** — 用于 `useQuery` 的 `[service, method, args]`。参数会进行深度相等比较。

**`@Cacheable`** — 在 `titan-cache` 中对方法的返回值进行记忆化缓存。

**`cuid`** — 抗碰撞且 URL 安全的 ID 生成器。
→ [cuid](../utilities/cuid.md)

**Circuit breaker（熔断器）** — 在连续失败 N 次后触发熔断；在冷却期内快速失败。进入半开状态时通过一次探测请求尝试恢复。
→ [浏览器客户端 / 流式 HTTP 接口](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode（经典模式）** — 旧版按应用启动的模式（`mode: 'classic'`，`entry.script`），直接 fork 单个独立脚本而无需 `bootstrap` / `defineSystem()`。可与 **bootstrap 模式**（`mode: 'bootstrap'`，`entry.bootstrap`）对比，后者会加载 `defineSystem()` 并对单进程及工作进程池进行监管。

**Cluster（集群）** — 具有主节点选举与状态复制能力的 Omnitron 守护进程集合。不同于 **fleet（机群）**（无选举机制）。
→ [集群与机群](../omnitron/cluster.md)

**`cnf.fp`** — JWT 声明，通过 HMAC 将短期访问令牌绑定到长期刷新令牌 ID。当刷新链轮换时，立即使访问令牌失效。

**Codegen（代码生成）** — 服务端与客户端之间的转换步骤（例如 OpenAPI → TS、protobuf → TS）。本技术栈采用**零**代码生成。

**Container（容器）** — DI 注册表；负责解析并缓存提供者。基于 Nexus 原语构建。

**Container identity check（容器身份校验）** — 启动时守卫检查，确保应用模块导入的 `Container` 类在物理上与守护进程使用的为同一个类。版本不一致时会明确报错，避免产生难以排查的隐性故障。

**Contextual injection（上下文注入）** — 相同的 DI 令牌，根据请求上下文选择不同的提供者（适用于多租户、多环境场景）。

**Contract（契约）** — TypeScript 服务接口。即服务端与客户端之间的契约。

## D {#d}

**Daemon（守护进程）** — 长期运行的 Omnitron 监管进程。始终处于运行状态；其他组件（CLI、Web 应用）均为临时态。
→ [守护进程](../omnitron/daemon.md)

**Decorator（装饰器）** — TypeScript 元数据语法。如 `@Service`、`@Public`、`@Inject` 等。用于驱动 DI 与 Netron 语法。
→ [装饰器目录](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` 中的函数，用于声明生态系统配置（应用、环境栈、基础设施、监管策略）。

**`defineSystem(definition)`** — 每个应用 `bootstrap.ts` 中的函数，用于声明进程拓扑（`IProcessEntry[]`）。

**DI** — 依赖注入。容器会解析通过构造函数或 `@Inject(token)` 声明的依赖。

**Discovery（服务发现）** — 服务发现原语（`titan-discovery`）。基于 Redis 且带心跳机制的注册中心；支持多 Pod 感知。

**DLQ** — 死信队列。发送失败的通知会进入此处以便人工排查。

**DTO** — 数据传输对象（Data Transfer Object）。RPC 方法返回的类型化数据结构。

## E {#e}

**Ecosystem（生态系统）** — 顶层项目配置（`omnitron.config.ts`）。列出应用、环境栈、监管策略和基础设施。

**Edge（边缘运行时）** — 面向靠近用户的短生命周期请求而设计的运行时（Cloudflare Workers、Deno Deploy）。Omnitron 守护进程不支持此类运行时（仅支持 Node）。

**Event-bus（事件总线）** — 跨服务事件分发机制。`titan-events` 提供进程内总线；`titan-notifications` 在此基础上增加跨进程持久化投递。

## F {#f}

**Fan-out architecture（扇出架构）** — 生产环境形态：1 个身份认证应用 + N 个共享 JWT 与 Redis 会话注册表的专业领域应用。

**`<Field>`** — Prism 绑定 RHF 的表单字段命名空间（`Field.Text`、`Field.Select` …），配合 `zodResolver` 及可选的 `<SchemaProvider>` 本地化校验构建器使用。

**Fleet（机群）** — 通过别名寻址的远程守护进程清单。不同于 **cluster（集群）**（集群增加了主节点选举）。

**`forFeature(...)`** — 模块工厂方法，用于在 `forRoot` 之后追加按功能模块划分的配置（仓库、指示器、命名客户端等）。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — 顶层模块工厂方法。分别用于同步配置与异步配置。

**`forWorker(...)`** — `titan-notifications` 专用的工厂方法，用于工作进程 Pod（与生产者 Pod 相对应）。

## G {#g}

**Gateway（网关）** — 随 Omnitron 一同打包的 OpenResty/Lua 反向代理。按环境栈置备；支持基于 Lua 的维护模式。

**Glossary（术语表）** — 即本页面。

## H {#h}

**Health probe（健康探针）** — 返回服务状态的存活/就绪检查。由 `titan-health` 指示器驱动。

**Hook（钩子）** — 声明在 `IAppDefinition` / `IProcessEntry` 上的生命周期回调（`beforeStart`、`afterStart`、`onHealthCheck` 等）。

## I {#i}

**Infrastructure subsystem（基础设施子系统）** — Omnitron 的声明式资源置备器，用于管理 Postgres / Redis / S3 / 自定义容器。
→ [基础设施](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI 装饰器，用于标记需要按令牌解析的参数或属性。

**`@Injectable()`** — 类装饰器，用于标记某个类可由 DI 容器实例化。

**`IProcessEntry`** — `defineSystem` 中的单进程配置规范。每个条目对应一个 fork 进程（若 `instances > 1` 则对应 N 个）。

## J {#j}

**JWKS** — JSON Web Key Set（JSON Web 密钥集）。用于验证 RS256 JWT 的公钥集合；通过 URL 进行轮换。

**JWT** — JSON Web Token。默认的身份认证凭证。

## K {#k}

**Kb** — 驱动 `omnitron kb mcp` 的知识库框架。
→ [kb](../utilities/kb.md)

**Kysera** — 随 `titan-database` 提供的 Kysely + 插件集 —— 支持行级安全（RLS）、软删除、时间戳和审计。

## L {#l}

**L1 / L2 cache（L1 / L2 缓存）** — 两级缓存：L1 为进程内缓存（LRU/LFU），L2 为 Redis 持久化缓存。

**Leader election（主节点选举）** — 用于集群模式的基于 PostgreSQL 租约的协调机制（`discovery: 'postgres'`，`leaseTtlMs` 默认 15 秒，`heartbeatInterval` 默认 2 秒）。

**Lifecycle（生命周期）** — `onInit` → `onStart` → `onStop` → `onDestroy`（`onInit`/`onDestroy` 用于提供者；`onStart`/`onStop` 用于 `@Module` 类和 `Application` 钩子）。

**Logger（日志器）** — 基于 pino 的结构化日志器；为内置模块。

**Lua maintenance flag（Lua 维护开关）** — Redis 中的网关级开关；切换后无需重启即可返回 503 状态码与维护页面。

**Lumen** — 文档编译与发布系统（`@omnitron-dev/lumen`、`lumen-ast`、`lumen-ui`、`lumen-migrate`、`titan-lumen`）。
→ [Lumen 概览](../lumen/overview.md)

## M {#m}

**MCP** — 模型上下文协议（Model Context Protocol）。供 AI 智能体发现并调用工具的标准协议。Omnitron 的 MCP 服务器暴露了 62 个类型化工具（51 个守护进程工具 + 11 个 KB 工具）。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — 二进制序列化格式。Netron 的默认线缆格式；可保留 Date / Map / Set / BigInt / Error 类型。
→ [msgpack](../utilities/msgpack.md)

**Middleware（中间件）** — 可插拔的按调用生效的钩子。包含三个阶段：请求前 / 响应后 / 错误处理。
→ [中间件](../frontend/netron/middleware.md)

**Module（模块）** — 组合的基本单元。带有 `@Module({...})` 装饰器的类，用于声明 providers + imports + exports。

**Module-worker mode（模块工作进程模式）** — 按应用启动的模式，其中每个 `IProcessEntry` 都是一个独立的 fork 进程，仅导入该进程对应的模块文件。可与 **classic 模式**对比。

## N {#n}

**Nexus** — Titan 使用的自定义 DI 容器。基于类令牌，支持上下文注入。

**Netron** — Titan 的 RPC 平面。同一个 `@Service` 可运行在四种传输协议之上。→ [Netron](../titan/netron)

**Node（节点）** — 既可指 Node.js 进程，也可指机群节点（主机）。具体含义由上下文决定。

**`NodeInfo`** — 服务发现中的单节点元数据：ID、地址、服务列表、时间戳。

## O {#o}

**`OmnitronDaemon`** — 守护进程的主要 RPC 服务。包含 32 个方法：start/stop/restart/scale/inspect/watch 等。
→ [服务参考](../omnitron/services-reference.md)

**Operator（操作员）** — 通过 CLI / 控制台 / MCP 操作平台的人员或智能体。同时也是中间层级的 RBAC 角色（`viewer < operator < admin`）。

**Orchestrator（编排器）** — 守护进程内部的子系统，负责处理按应用启动（引导加载器、ts-compiler、文件监听器、依赖解析器等）。
→ [编排器](../omnitron/orchestrator.md)

## P {#p}

**P2C** — 二选一幂次负载均衡（Power-of-two-choices）。随机选取 2 个工作进程，将请求分发给负载较低的那个，从而实现接近最优的负载均衡。

**PaaS** — 平台即服务（Platform-as-a-Service）。例如 Fly.io / Railway / Render。

**`@PostConstruct`** / **`@PreDestroy`** — 作用于方法的生命周期装饰器。

**`@Process()`** — 将一个类标记为 `titan-pm` 工作进程。

**`@Public()`** — 在 Netron（core）中用于暴露方法；在 titan-auth 中用作跳过认证的标记；在 titan-pm 中用作工作进程 IPC 标记。三个装饰器效果各不相同 —— 通过导入来源加以区分。

**Pillar（核心支柱）** — 技术栈的顶层架构分层：Titan、Netron、Prism、Lumen、Omnitron。

**`<PrismProvider>`** — Prism 组件的根级提供者；负责配置 MUI 主题、snackbar 等。

## Q {#q}

**Query cache（查询缓存）** — netron-react 基于 QueryCache 构建的 React 感知型缓存。用于驱动 `useQuery` / `useMutation`。

## R {#r}

**RBAC** — 基于角色的访问控制（Role-Based Access Control）。内置三个角色：viewer、operator、admin。

**Reconciler（调谐器）** — 基础设施子系统的协调循环：对比已声明的服务与实际运行的容器；执行创建 / 重建 / 重启 / 移除操作。

**RLS** — 行级安全（Row-Level Security）。Postgres 原生特性；`titan-database` 的 Kysera 插件在 SQL 层强制执行租户隔离。

**Route（路由）** — 在 RPC 中：无此概念（服务拥有的是方法，而非 URL）。在 Web 应用中：指 react-router-dom 路径。

## S {#s}

**Sandbox（沙箱）** — 按上下文隔离的 DI 作用域。用于多租户请求处理。

**Schema-aware form（Schema 感知表单）** — Prism 的 `<SchemaProvider>` + `<Field>` 模式。由 Schema 自动驱动输入类型、必填状态与校验约束。

**Service（服务）** — 带有 `@Service('name@version')` 装饰器的类。通过 Netron 对外暴露 `@Public()` 方法。

**Service descriptor（服务描述符）** — 服务的运行时元数据：名称、版本、方法、Schema。由 `getServiceDescriptor` 返回。

**Session（会话）** — 用户身份认证会话。在使用 `@omnitron-dev/titan-auth/preset/shared-session` 的 Titan 应用中，会话 ID 存储在 Redis 的 `omni:session:{sid}` 下，删除即可实现即时吊销；Omnitron Console/守护进程的人工用户会话则存储在 PostgreSQL（`omnitron_sessions`）中。

**Stack（环境栈）** — 项目中的命名环境（dev / staging / prod）。每个环境栈都可以有各自的基础设施覆写配置。

**Stale-while-revalidate（过期仍返回并在后台更新）** — 缓存策略：先返回过期数据并在后台刷新。`titan-cache` 中声明了同名选项，但当前实现尚未使用该选项。

## T {#t}

**TTL** — 生存时间（Time-to-live）。用于缓存条目、会话记录以及服务发现心跳。

**`titan-X`** — 可单独安装的官方工作区包（例如 `titan-auth`、`titan-cache`）。

**Topology（拓扑）** — 按进程声明的 `expose` / `access` 配置，用于控制跨进程服务网格。

**Transport（传输层）** — 线缆传输协议。Netron 支持四种传输协议：HTTP、WS、TCP、Unix。

**Tutorial（教程）** — 6 步入门演练。
→ [教程](../tutorial)

## U {#u}

**Unix 套接字（Unix socket）** — 本地 IPC 机制。Omnitron 守护进程的默认管理平面（`~/.omnitron/daemon.sock`）。

**运行时间条（Uptime bar）** — Web 应用中每个节点的 90 天绿/黄/红状态可视化条。

## V {#v}

**`@Validate({ input: schema })`** — 在方法体执行前运行 Zod 模式校验的装饰器。无效输入会抛出 `Errors.validation`。

**查看者（Viewer）** — 最低级别的 RBAC 角色。仅具备只读权限：列表（list）/ 检查（inspect）/ 状态（status）/ 指标（metrics）/ 健康状态（health）/ 日志（logs）。

## W {#w}

**WAL** — 预写式日志（Write-Ahead Log）。由 `titan-telemetry-relay` 用于持久化缓冲。

**工作进程池（Worker pool）** — 采用 P2C 负载均衡的多实例进程组；由 `titan-pm` 管理。

## Z {#z}

**Zod** — 模式（Schema）校验库。广泛用于数据验证、配置与契约类型定义。由 `@omnitron-dev/titan/validation` 重新导出。

**零代码生成（Zero codegen）** — 该技术栈的标志性特性：服务端与客户端之间无需生成代码；TypeScript 编译器是唯一的真实来源。

## 另请参阅 {#see-also}

- [包参考](./packages.md) — 涵盖每个 npm 包
- [架构](../foundations/architecture.md) — 各组件的定位与协作方式
- [对比](../comparison.md) — 结合其他替代方案理解相关术语
