---
sidebar_position: 2
id: "zh/reference/glossary"
slug: "/zh/docs/reference/glossary"
title: "术语表"
description: "涵盖整个技术栈的所有术语，并附有交叉引用。"
locale: "zh"
canonicalId: "reference/glossary"
canonicalSha256: "76d4ebdefb9ebd66"
---

# 术语表 {#glossary}

整个技术栈中使用的术语。提供交叉引用，点击即可跳转至深入介绍页面。

## A {#a}

**Application（应用）** — 通过 `Application.create(module, options)` 创建的根 Titan 对象。持有 DI 容器、Netron 传输层及生命周期钩子。
→ [Application（应用）](../titan/application)

**`@Auth(opts)`** — 来自 `@omnitron-dev/titan/decorators` 的方法装饰器，用于按角色/权限/策略控制 Netron RPC 调用的访问权限。`@Auth({ roles: ['admin'] })`。（`@omnitron-dev/titan-auth` 另外提供了 `@RequireAuth` / `@RequireRole` 装饰器。）
→ [Netron 认证](../titan/netron/authentication.md)

**`AuthenticationClient`** — 浏览器端认证状态管理器（来自 `@omnitron-dev/netron-browser`）：负责存储令牌、自动刷新并在多标签页间同步状态。
→ [netron-browser 认证](../frontend/netron/auth.md)

**Autoscaler（自动扩缩器）** — `titan-pm` 内置的工作进程池扩缩器。根据 CPU / 队列深度 / 内存自动调整 `instances`。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff（退避）** — 重试之间的指数级延迟。`computeBackoff()` 是其共享基础原语。

**`BackendPool`** — 多后端 RPC 客户端；按服务名称模式将调用路由到不同的 Netron 服务器。
→ [多后端](../frontend/netron/multi-backend.md)

**Block（区块）** — 高层 Prism 复合组件，如 `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`。
→ [Prism 区块](../frontend/prism/blocks.md)

**Bootstrap（引导程序）** — 每个应用的入口文件，导出 `defineSystem({...})`。编排器会导入该文件以获取应用的进程拓扑结构。
→ [配置](../omnitron/configuration.md)

## C {#c}

**Cache key（缓存键）** — `useQuery` 使用的 `[service, method, args]`。参数（`args`）采用深度相等比较。

**`@Cacheable`** — 在 `titan-cache` 中记忆化（缓存）方法的返回值。

**`cuid`** — 抗碰撞、URL 安全的 ID 生成器。
→ [cuid](../utilities/cuid.md)

**Circuit breaker（熔断器）** — 在连续失败 N 次后触发熔断；在冷却期内快速失败（fail-fast）。冷却期结束后进入半开状态并发送一次探测请求。
→ [浏览器客户端 / 流式 HTTP 接口](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode（经典模式）** — 每应用启动模式之一，由单个子进程（fork）端到端运行完整的引导流程。参见**模块工作进程模式（module-worker mode）**进行对比。

**Cluster（集群）** — 具备领导者选举（leader election）和状态复制能力的 Omnitron 守护进程集合。不同于**机群（fleet）**（无选举机制）。
→ [集群与机群](../omnitron/cluster.md)

**`cnf.fp`** — JWT 声明，通过 HMAC 将短期访问令牌（access token）绑定到长期刷新令牌（refresh token）ID。当刷新链轮换时，使该访问令牌立即失效。

**Codegen（代码生成）** — 服务器与客户端之间的代码转换步骤（例如 OpenAPI → TS、protobuf → TS）。本技术栈实现**零**代码生成。

**Container（容器）** — DI 注册表；负责解析并缓存提供者（provider）。基于 Nexus 原语构建。

**Container identity check（容器身份校验）** — 启动时守卫检查，确保应用模块导入的 `Container` 类在物理上与守护进程使用的是同一个类。版本不一致时会直接报错，避免出现难以排查的隐性故障。

**Contextual injection（上下文注入）** — 相同的 DI 令牌，可根据请求上下文选择不同的提供者（适用于多租户、多环境场景）。

**Contract（契约）** — TypeScript 服务接口。即服务器与客户端之间的契约。

## D {#d}

**Daemon（守护进程）** — 长期运行的 Omnitron 监管进程。始终保持运行；其余一切（CLI、Web 应用）均为瞬态进程。
→ [守护进程](../omnitron/daemon.md)

**Decorator（装饰器）** — TypeScript 元数据语法，如 `@Service`、`@Public`、`@Inject` 等。用于驱动 DI 与 Netron 语法规则。
→ [装饰器目录](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` 中的函数，用于声明生态系统（应用、技术栈、基础设施、进程监管）。

**`defineSystem(definition)`** — 各应用 `bootstrap.ts` 中的函数，用于声明进程拓扑结构（`IProcessEntry[]`）。

**DI（依赖注入）** — Dependency injection。容器负责解析通过构造函数或 `@Inject(token)` 声明的依赖项。

**Discovery（服务发现）** — 服务发现原语（`titan-discovery`）。基于 Redis 并带心跳机制的注册表；支持多 Pod 感知。

**DLQ（死信队列）** — Dead-letter queue。投递失败的通知会落入此处以供人工排查。

**DTO（数据传输对象）** — Data Transfer Object。RPC 方法返回的类型化数据结构。

## E {#e}

**Ecosystem（生态系统）** — 顶层项目配置（`omnitron.config.ts`）。列出应用、技术栈（stacks）、监管配置和基础设施。

**Edge（边缘运行时）** — 专为贴近用户的短时请求而设计的运行时环境（Cloudflare Workers、Deno Deploy）。Omnitron 守护进程不支持（仅支持 Node）。

**Event-bus（事件总线）** — 跨服务事件分发机制。`titan-events` 提供进程内事件总线；`titan-notifications` 在此基础上增加跨进程的持久化投递能力。

## F {#f}

**Fan-out architecture（扇出架构）** — 生产环境形态：一个身份认证应用 + N 个专职应用，共享 JWT 与 Redis 会话注册表。

**`<Field>`** — Prism 绑定 RHF 的表单字段命名空间（`Field.Text`、`Field.Select`……），配合 `zodResolver` 以及可选的 `<SchemaProvider>` 本地化校验构建器使用。

**Fleet（机群）** — 通过别名寻址的远程守护进程清单。不同于**集群（cluster）**（集群增加了领导者选举）。

**`forFeature(...)`** — 模块工厂方法，用于在 `forRoot` 之后追加按特性划分的配置（仓储、健康指示器、命名客户端）。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — 顶层模块工厂方法，分别对应同步配置与异步配置。

**`forWorker(...)`** — `titan-notifications` 专用工厂方法，用于工作进程 Pod（相对于生产者 Pod）。

## G {#g}

**Gateway（网关）** — 随 Omnitron 捆绑的 OpenResty/Lua 反向代理。按技术栈（stack）进行置备；支持 Lua 维护模式。

**Glossary（术语表）** — 即当前页面。

## H {#h}

**Health probe（健康探针）** — 返回服务状态的存活（Live）/就绪（Ready）检查。由 `titan-health` 指示器驱动。

**Hook（钩子）** — 声明在 `IAppDefinition` / `IProcessEntry` 上的生命周期回调（`beforeStart`、`afterStart`、`onHealthCheck` 等）。

## I {#i}

**Infrastructure subsystem（基础设施子系统）** — Omnitron 提供的声明式置备工具，用于管理 Postgres / Redis / S3 / 自定义容器。
→ [基础设施](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI 装饰器，用于标记需要按令牌解析的参数或属性。

**`@Injectable()`** — 类装饰器，将类标记为可由 DI 容器实例化。

**`IProcessEntry`** — `defineSystem` 中的单进程规格定义。对应生成一个子进程（fork），若 `instances > 1` 则生成 N 个。

## J {#j}

**JWKS** — JSON Web Key Set（JSON Web 密钥集）。用于验证 RS256 JWT 的公钥集合；通过 URL 进行轮换。

**JWT** — JSON Web Token。默认的认证凭据。

## K {#k}

**Kb（知识库）** — 驱动 `omnitron kb mcp` 的知识库框架。
→ [kb](../utilities/kb.md)

**Kysera** — 随 `titan-database` 提供的 Kysely 及插件集，包含行级安全（RLS）、软删除、时间戳和审计功能。

## L {#l}

**L1 / L2 cache（L1 / L2 缓存）** — 两级缓存：L1 为进程内缓存（LRU/LFU），L2 为 Redis 缓存（持久化）。

**Leader election（领导者选举）** — 集群模式下基于 PostgreSQL 租约的协调机制（`discovery: 'postgres'`，`leaseTtlMs` 默认 15 秒，`heartbeatInterval` 默认 2 秒）。

**Lifecycle（生命周期）** — `onInit` → `onStart` → `onStop` → `onDestroy`（`onInit`/`onDestroy` 用于提供者；`onStart`/`onStop` 用于 `@Module` 类和 `Application` 钩子）。

**Logger（日志器）** — 基于 pino 的结构化日志器；内置模块。

**Lua maintenance flag（Lua 维护标志）** — 存储在 Redis 中的网关级开关；切换后无需重启即可返回 503 状态及维护页面。

**Lumen** — 文档编译与发布系统（`@omnitron-dev/lumen`、`lumen-ast`、`lumen-ui`、`lumen-migrate`、`titan-lumen`）。
→ [Lumen 概览](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol（模型上下文协议）。供 AI 智能体发现并调用工具的标准协议。Omnitron 的 MCP 服务器暴露了 60 个类型化工具（49 个守护进程工具 + 11 个 KB 工具）。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — 二进制序列化格式。Netron 的默认线缆格式；完整保留 Date / Map / Set / BigInt / Error 类型。
→ [msgpack](../utilities/msgpack.md)

**Middleware（中间件）** — 可插拔的单次调用钩子。包含三个阶段：请求前（pre-request）/ 响应后（post-response）/ 错误处理（error）。
→ [中间件](../frontend/netron/middleware.md)

**Module（模块）** — 组合的基本单元。带有 `@Module({...})` 装饰器的类，用于声明 providers + imports + exports。

**Module-worker mode（模块工作进程模式）** — 每应用启动模式之一，每个 `IProcessEntry` 都是一个独立的子进程（fork），仅导入该进程自身的模块文件。参见**经典模式（classic mode）**进行对比。

## N {#n}

**Nexus** — Titan 使用的自定义 DI 容器。基于类令牌（class-token）；支持上下文注入。

**Netron** — Titan 的 RPC 通信平面。同一份 `@Service` 可运行在四种传输协议之上。→ [Netron](../titan/netron)

**Node（节点）** — 既可指 Node.js 进程，也可指机群（fleet）节点（机器）。具体含义需结合上下文区分。

**`NodeInfo`** — 服务发现中的单节点元数据：ID、地址、服务列表、时间戳。

## O {#o}

**`OmnitronDaemon`** — 守护进程的主 RPC 服务。包含 32 个方法：start/stop/restart/scale/inspect/watch 等。
→ [服务参考](../omnitron/services-reference.md)

**Operator（操作员）** — 通过 CLI / 控制台 / MCP 驱动平台的人类用户或智能体。同时也是中间层级的 RBAC 角色（`viewer < operator < admin`）。

**Orchestrator（编排器）** — 守护进程内部负责单应用启动的子系统（引导加载器、ts-compiler、文件监听器、依赖解析器等）。
→ [编排器](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-two-choices（二选一随机负载均衡）。随机挑选 2 个工作进程并分发至负载较轻的一个，可实现接近最优的负载均衡。

**PaaS** — Platform-as-a-Service（平台即服务），如 Fly.io / Railway / Render。

**`@PostConstruct`** / **`@PreDestroy`** — 用于方法上的生命周期装饰器。

**`@Process()`** — 将类标记为 `titan-pm` 工作进程。

**`@Public()`** — 在 Netron 中对外暴露方法（core）；认证绕过标记（titan-auth）；工作进程 IPC 标记（titan-pm）。三个同名装饰器具有不同语义，通过导入路径区分。

**Pillar（核心支柱）** — 技术栈的顶层架构层：Titan、Netron、Prism、Lumen、Omnitron。

**`<PrismProvider>`** — Prism 组件的根提供者；负责配置 MUI 主题、snackbar 提示条等。

## Q {#q}

**Query cache（查询缓存）** — netron-react 基于 QueryCache 构建的 React 感知缓存。为 `useQuery` / `useMutation` 提供支持。

## R {#r}

**RBAC** — Role-Based Access Control（基于角色的访问控制）。包含三个内置角色：viewer、operator、admin。

**Reconciler（调谐器）** — 基础设施子系统的协调循环：比对声明的服务与实际运行的容器状态；执行创建 / 重建 / 重启 / 移除操作。

**RLS（行级安全）** — Row-Level Security。Postgres 特性；`titan-database` 的 Kysera 插件在 SQL 层强制执行租户隔离。

**Route（路由）** — 在 RPC 中无此概念（服务拥有的是方法，而非 URL）。在 Web 应用中则指 react-router-dom 路径。

## S {#s}

**Sandbox（沙箱）** — 按上下文隔离的 DI 作用域。用于多租户请求处理。

**Schema-aware form（模式感知表单）** — Prism 的 `<SchemaProvider>` + `<Field>` 模式。由 Schema 自动驱动输入控件类型、必填状态及校验约束。

**Service（服务）** — 带有 `@Service('name@version')` 装饰器的类。通过 Netron 对外暴露 `@Public()` 方法。

**Service descriptor（服务描述符）** — 描述服务的运行时元数据：名称、版本、方法、Schema。由 `getServiceDescriptor` 返回。

**Session（会话）** — 用户认证会话。ID 存储在 Redis 的 `omni:session:{sid}` 键下；删除即可实现即时吊销。

**Stack（技术栈环境）** — 项目中的命名环境（dev / staging / prod）。每个环境均可拥有独立的基础设施覆写配置。

**Stale-while-revalidate（过期时重新验证）** — 缓存策略：先返回过期数据并在后台异步刷新。`titan-cache` 中虽声明了同名选项，但当前实现尚未使用该选项。

## T {#t}

**TTL（生存时间）** — Time-to-live。用于缓存条目、会话记录及服务发现心跳。

**`titan-X`** — 可单独安装的官方工作区包（例如 `titan-auth`、`titan-cache`）。

**Topology（拓扑）** — 各进程声明的 `expose` / `access` 配置，用于控制跨进程服务网格。

**Transport（传输层）** — 通信线缆协议。Netron 支持四种传输协议：HTTP、WS、TCP、Unix。

**Tutorial（教程）** — 包含 6 个步骤的入门指南。
→ [教程](../tutorial)

## U {#u}

**Unix socket（Unix 套接字）** — 本地 IPC 机制。Omnitron 守护进程的默认管理平面（`~/.omnitron/daemon.sock`）。

**Uptime bar（在线率状态条）** — Web 应用中展示的每节点 90 天绿/黄/红可视化运行状态条。

## V {#v}

**`@Validate({ input: schema })`** — 在方法体执行前运行 zod schema 校验的装饰器。非法输入会抛出 `Errors.validation`。

**Viewer（查看者）** — 权限最低的 RBAC 角色。仅限只读操作：list / inspect / status / metrics / health / logs。

## W {#w}

**WAL** — 预写式日志（Write-Ahead Log）。由 `titan-telemetry-relay` 用于持久化缓冲。

**Worker pool（工作进程池）** — 采用 P2C 负载均衡的多实例进程组；由 `titan-pm` 管理。

## Z {#z}

**Zod** — Schema 校验库。全栈用于数据校验、配置和契约类型定义。从 `@omnitron-dev/titan/validation` 重新导出。

**Zero codegen（零代码生成）** — 本技术栈的标志性特性：服务端与客户端之间无需生成代码；TypeScript 编译器是唯一的事实来源。

## 另请参阅 {#see-also}

- [包参考](./packages.md) — 所有 npm 包
- [架构](../foundations/architecture.md) — 各组件的定位与协作
- [对比](../comparison.md) — 替代方案语境下的相关术语
