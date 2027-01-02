---
sidebar_position: 2
id: "zh/reference/glossary"
slug: "/zh/docs/reference/glossary"
title: "术语表"
description: "技术栈中使用的所有术语，附带交叉引用。"
locale: "zh"
canonicalId: "reference/glossary"
canonicalSha256: "ede9d3828a67cfd5"
---

# 术语表 {#glossary}

技术栈中使用的术语。提供交叉引用；点击可跳转至更深入的说明页面。

## A {#a}

**Application** — 由 `Application.create(module, options)` 创建的 Titan 根对象。管理 DI 容器、Netron 传输层以及生命周期钩子。
→ [Application](../titan/application)

**`@Auth(opts)`** — 来自 `@omnitron-dev/titan/decorators` 的方法装饰器，按角色/权限/策略限制 Netron RPC 调用。例如 `@Auth({ roles: ['admin'] })`。（`@omnitron-dev/titan-auth` 另外提供独立的 `@RequireAuth` / `@RequireRole` 装饰器。）
→ [Netron 身份认证](../titan/netron/authentication.md)

**`AuthenticationClient`** — 浏览器端认证状态管理器（来自 `@omnitron-dev/netron-browser`）：存储令牌、自动刷新并在多个标签页间同步状态。
→ [netron-browser 身份认证](../frontend/netron/auth.md)

**Autoscaler** — `titan-pm` 内置的工作进程池自动扩缩器。根据 CPU / 队列深度 / 内存自动调整 `instances` 数量。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — 重试之间的指数退避延迟。`computeBackoff()` 是共享的基础原语。

**`BackendPool`** — `MultiBackendClient`（`createMultiBackendClient`）使用的底层连接池管理器，负责后端延迟初始化、健康/排空（draining）状态及生命周期管理（`MultiBackendClient` 通过 `ServiceRouter` 按服务名模式将调用路由至 Netron 服务器）。
→ [多后端](../frontend/netron/multi-backend.md)

**Block** — 高层 Prism 复合组件，如 `AuthBlock`（`AuthBlock.Login`、`AuthBlock.Register` 等）、`<DashboardBlock>`、`<DataGridBlock>`。
→ [Prism 区块](../frontend/prism/blocks.md)

**Bootstrap** — 每个应用的入口文件，导出 `defineSystem({...})`。编排器会导入该文件以获取应用的进程拓扑结构。
→ [配置](../omnitron/configuration.md)

## C {#c}

**Cache key** — `useQuery` 使用的 `[service, method, args]` 缓存键。参数通过深度相等进行比较。

**`@Cacheable`** — 在 `titan-cache` 中记忆化（缓存）方法的返回值。

**`cuid`** — 抗碰撞的 URL 安全 ID 生成器。
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — 熔断器：在连续失败 N 次后触发熔断；在冷却期内快速失败，之后通过一次探测请求进入半开状态。
→ [浏览器客户端 / 流式 HTTP 接口](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — 经典模式：传统的应用级启动模式（`mode: 'classic'`，`entry.script`），直接 fork 单个独立脚本而不使用 `bootstrap` / `defineSystem()`。可与 **bootstrap 模式**（`mode: 'bootstrap'`，`entry.bootstrap`）对比，后者会加载 `defineSystem()` 并监管单进程及工作进程池中的工作进程。

**Cluster** — 集群：一组具备 Leader 选举和状态复制能力的 Omnitron 守护进程。不同于 **fleet**（无选举机制）。
→ [集群与机群（Cluster + Fleet）](../omnitron/cluster.md)

**`cnf.fp`** — 通过 HMAC 将短期访问令牌绑定到长期刷新令牌 ID 的 JWT 声明（claim）。当刷新令牌链发生轮换时，访问令牌会立即失效。

**Codegen** — 代码生成：服务端与客户端之间的转译步骤（例如 OpenAPI → TS、protobuf → TS）。本技术栈采用**零**代码生成方案。

**Container** — DI 注册表容器，负责解析和缓存提供者（provider）。基于 Nexus 原语构建。

**Container identity check** — 容器身份校验：启动时检查，确保应用模块导入的 `Container` 类在物理上与守护进程使用的是同一个类。版本不一致时直接抛出明确错误，而非引发难以排查的诡异故障。

**Contextual injection** — 上下文注入：使用相同的 DI 令牌，但根据请求上下文选择不同的提供者（适用于多租户、多环境场景）。

**Contract** — 契约：TypeScript 服务接口，即服务端与客户端之间的通信契约。

## D {#d}

**Daemon** — 守护进程：长期运行的 Omnitron 监管进程。始终处于运行状态；其余组件（CLI、Web 应用）均为瞬态进程。
→ [守护进程](../omnitron/daemon.md)

**Decorator** — 装饰器：TypeScript 元数据语法，如 `@Service`、`@Public`、`@Inject` 等，用于驱动 DI 与 Netron 语法规则。
→ [装饰器目录](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` 中的函数，用于声明整个生态系统（应用、技术栈、基础设施、监管配置）。

**`defineSystem(definition)`** — 每个应用 `bootstrap.ts` 中的函数，用于声明进程拓扑结构（`IProcessEntry[]`）。

**DI** — 依赖注入（Dependency Injection）。容器负责解析通过构造函数或 `@Inject(token)` 声明的依赖。

**Discovery** — 服务发现原语（`titan-discovery`）。基于 Redis 并带心跳机制的注册表，支持多 Pod 感知。

**DLQ** — 死信队列（Dead-letter queue）。发送失败的通知会进入此处，供人工检查排查。

**DTO** — 数据传输对象（Data Transfer Object）。RPC 方法返回的类型化数据结构。

## E {#e}

**Ecosystem** — 顶层项目配置（`omnitron.config.ts`）。列出应用、技术栈、监管策略和基础设施。

**Edge** — 边缘运行时：专为靠近用户的短时请求设计的运行时环境（如 Cloudflare Workers、Deno Deploy）。Omnitron 守护进程不支持此类环境（仅支持 Node）。

**Event-bus** — 跨服务事件分发总线。`titan-events` 提供进程内事件总线；`titan-notifications` 在此基础上提供跨进程持久化投递。

## F {#f}

**Fan-out architecture** — 扇出架构：生产环境常见形态，即一个身份认证应用搭配 N 个专用业务应用，共享 JWT 与 Redis 会话注册表。

**`<Field>`** — Prism 绑定 RHF（React Hook Form）的表单字段命名空间（`Field.Text`、`Field.Select` 等），可配合 `zodResolver` 及可选的 `<SchemaProvider>` 本地化校验构建器使用。

**Fleet** — 机群：通过别名寻址的远程守护进程清单。不同于 **cluster**（后者增加了 Leader 选举）。

**`forFeature(...)`** — 模块工厂方法，用于在 `forRoot` 之后追加每个功能模块的配置（仓库、健康指标、命名客户端等）。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — 顶层模块工厂方法，分别对应同步配置与异步配置。

**`forWorker(...)`** — `titan-notifications` 专用的工厂方法，用于配置工作进程 Pod（区别于生产者 Pod）。

## G {#g}

**Gateway** — 与 Omnitron 捆绑的 OpenResty/Lua 反向代理。按栈（stack）置备，支持基于 Lua 的维护模式。

**Glossary** — 本页（术语表）。

## H {#h}

**Health probe** — 健康探针：用于返回服务状态的存活/就绪检查（Live/Ready check），由 `titan-health` 指标驱动。

**Hook** — 生命周期回调（`beforeStart`、`afterStart`、`onHealthCheck` 等），声明在 `IAppDefinition` / `IProcessEntry` 上。

## I {#i}

**Infrastructure subsystem** — 基础设施子系统：Omnitron 用于声明式置备 Postgres / Redis / S3 / 自定义容器的子系统。
→ [基础设施](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI 装饰器，标记参数或属性以按令牌进行依赖解析。

**`@Injectable()`** — 类装饰器，标记一个类可由 DI 容器实例化。

**`IProcessEntry`** — `defineSystem` 中的单进程配置规范。每个条目对应一个独立的 fork 进程（若 `instances > 1` 则为 N 个）。

## J {#j}

**JWKS** — JSON Web Key Set（JSON Web 密钥集）。用于验证 RS256 JWT 的公钥集合，通过 URL 进行轮换。

**JWT** — JSON Web Token。默认的身份认证凭证格式。

## K {#k}

**Kb** — 知识库框架，为 `omnitron kb mcp` 提供底层支持。
→ [kb](../utilities/kb.md)

**Kysera** — `titan-database` 内置的 Kysely 与插件集合，提供行级安全（RLS）、软删除、时间戳及审计功能。

## L {#l}

**L1 / L2 cache** — 两级缓存：L1 为进程内缓存（LRU/LFU），L2 为 Redis 持久化缓存。

**Leader election** — Leader 选举：面向集群模式的基于 PostgreSQL 租约的协调机制（`discovery: 'postgres'`，`leaseTtlMs` 默认 15 秒，`heartbeatInterval` 默认 2 秒）。

**Lifecycle** — 生命周期：`onInit` → `onStart` → `onStop` → `onDestroy`（`onInit`/`onDestroy` 用于提供者；`onStart`/`onStop` 用于 `@Module` 类和 `Application` 钩子）。

**Logger** — 基于 pino 的结构化日志器；作为内置模块提供。

**Lua maintenance flag** — Lua 维护开关：存储在 Redis 中的网关级开关；切换后无需重启即可直接返回 503 及维护页面。

**Lumen** — 文档编译与发布系统（包含 `@omnitron-dev/lumen`、`lumen-ast`、`lumen-ui`、`lumen-migrate`、`titan-lumen`）。
→ [Lumen 概览](../lumen/overview.md)

## M {#m}

**MCP** — 模型上下文协议（Model Context Protocol）。供 AI 智能体发现和调用工具的标准协议。Omnitron 的 MCP 服务器对外暴露 62 个类型化工具（51 个守护进程工具 + 11 个 KB 工具）。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — 二进制序列化格式。Netron 的默认传输格式；支持保留 Date / Map / Set / BigInt / Error 类型。
→ [msgpack](../utilities/msgpack.md)

**Middleware** — 中间件：可插拔的每次调用钩子。包含三个阶段：请求前（pre-request）/ 响应后（post-response）/ 错误处理（error）。
→ [中间件](../frontend/netron/middleware.md)

**Module** — 模块：组合的基本单元，即带有 `@Module({...})` 装饰器的类。声明 providers + imports + exports。

**Module-worker mode** — 模块工作进程模式：一种应用启动模式，其中每个 `IProcessEntry` 都是一个独立的 fork 进程，仅导入该进程对应的模块文件。可与 **classic mode** 对比。

## N {#n}

**Nexus** — Titan 使用的自定义 DI 容器。基于类令牌，支持上下文注入。

**Netron** — Titan 的 RPC 通信平面。同一 `@Service` 可运行在四种传输协议之上。→ [Netron](../titan/netron)

**Node** — 根据上下文区分，既可指 Node.js 进程，也可指机群中的节点（机器）。

**`NodeInfo`** — 服务发现中每个节点的元数据，包含 ID、地址、服务列表及时间戳。

## O {#o}

**`OmnitronDaemon`** — 守护进程的主 RPC 服务。提供 32 个方法：start/stop/restart/scale/inspect/watch 等。
→ [服务参考](../omnitron/services-reference.md)

**Operator** — 操作者：通过 CLI / 控制台 / MCP 驱动平台的人类用户或智能体。同时也是 RBAC 中的中间权限角色（`viewer < operator < admin`）。

**Orchestrator** — 编排器：守护进程内部负责按应用启动的子系统（包含 bootstrap 加载器、ts-compiler、文件监听器、依赖解析器等）。
→ [编排器](../omnitron/orchestrator.md)

## P {#p}

**P2C** — 二选一幂次负载均衡（Power-of-two-choices）。随机挑选 2 个工作进程，将请求分发给负载较低的那个，以实现接近最优的均衡效果。

**PaaS** — 平台即服务（Platform-as-a-Service），如 Fly.io / Railway / Render。

**`@PostConstruct`** / **`@PreDestroy`** — 标注在方法上的生命周期装饰器。

**`@Process()`** — 将一个类标记为 `titan-pm` 工作进程。

**`@Public()`** — 在 Netron（core）中用于对外暴露方法；在 titan-auth 中用作认证绕过标记；在 titan-pm 中用作工作进程 IPC 标记。三个同名装饰器作用各异，通过导入路径区分。

**Pillar** — 技术栈的顶层支柱：Titan、Netron、Prism、Lumen、Omnitron。

**`<PrismProvider>`** — Prism 组件的根级提供者；负责配置 MUI 主题、Snackbar 提示等。

## Q {#q}

**Query cache** — netron-react 基于 QueryCache 构建的 React 感知缓存，为 `useQuery` / `useMutation` 提供支撑。

## R {#r}

**RBAC** — 基于角色的访问控制（Role-Based Access Control）。内置三种角色：viewer、operator、admin。

**Reconciler** — 协调器：基础设施子系统的控制循环，比对声明的服务与实际运行的容器，并执行创建 / 重建 / 重启 / 移除操作。

**RLS** — 行级安全（Row-Level Security）。PostgreSQL 特性；`titan-database` 的 Kysera 插件在 SQL 层强制执行租户隔离。

**Route** — 路由：在 RPC 中不存在路由概念（服务直接拥有方法，而非 URL）；在 Web 应用中指 react-router-dom 路径。

## S {#s}

**Sandbox** — 沙箱：按上下文隔离的 DI 作用域，用于多租户请求处理。

**Schema-aware form** — 模式感知表单：Prism 的 `<SchemaProvider>` + `<Field>` 组合模式。由 Schema 驱动输入控件类型、必填状态及约束条件。

**Service** — 带有 `@Service('name@version')` 装饰器的类。通过 Netron 对外暴露带有 `@Public()` 的方法。

**Service descriptor** — 服务描述符：关于服务的运行时元数据，包括名称、版本、方法和 Schema。由 `getServiceDescriptor` 返回。

**Session** — 用户认证会话。在使用 `@omnitron-dev/titan-auth/preset/shared-session` 的 Titan 应用中，会话 ID 存储在 Redis 的 `omni:session:{sid}` 键下，删除即可实现即时吊销；Omnitron Console/守护进程的人类用户会话则存储在 PostgreSQL（`omnitron_sessions`）中。

**Stack** — 栈：项目中的命名环境（dev / staging / prod）。每个栈都可以拥有自己的基础设施覆盖配置。

**Stale-while-revalidate** — 缓存策略：先返回过期数据并在后台异步刷新。`titan-cache` 中虽然声明了同名配置项，但当前实现并未实际使用它。

## T {#t}

**TTL** — 生存时间（Time-to-live）。用于缓存条目、会话记录及服务发现心跳。

**`titan-X`** — 可单独安装的官方工作区包（例如 `titan-auth`、`titan-cache`）。

**Topology** — 拓扑：每个进程关于 `expose` / `access` 的声明，用于控制跨进程服务网格。

**Transport** — 传输协议（线协议）。Netron 支持四种传输协议：HTTP、WS、TCP、Unix。

**Tutorial** — 6 步快速上手教程。
→ [教程](../tutorial)

## U {#u}

**Unix 套接字（Unix socket）** — 本地 IPC 机制。Omnitron 守护进程的默认管理平面（`~/.omnitron/daemon.sock`）。

**运行时间条（Uptime bar）** — Web 应用中每个节点的 90 天绿/黄/红状态可视化图。

## V {#v}

**`@Validate({ input: schema })`** — 方法装饰器，用于附加由 `ValidationMiddleware`（会抛出 `@omnitron-dev/titan/validation` 中的 `ValidationError`）消费的 Zod 校验元数据。自动 Netron 传输校验使用类级别的 `@Contract(...)`，并抛出 `TitanError`（`ErrorCode.INVALID_ARGUMENT`）。

**Viewer（查看者）** — 最低级别的 RBAC 角色。只读权限：列表 / 检查 / 状态 / 指标 / 健康状况 / 日志。

## W {#w}

**WAL** — 预写日志（Write-Ahead Log）。由 `titan-telemetry-relay` 用于持久化缓冲。

**工作进程池（Worker pool）** — 具有 P2C 负载均衡的多实例进程组；由 `titan-pm` 管理。

## Z {#z}

**Zod** — Schema 库。广泛用于校验、配置和契约类型。从 `@omnitron-dev/titan/validation` 重新导出。

**零代码生成（Zero codegen）** — 该技术栈的标志性特性：服务端与客户端之间无需生成代码；TypeScript 编译器是唯一的可信来源。

## 另请参阅 {#see-also}

- [包参考](./packages.md) — 每个 npm 包的说明
- [架构](../foundations/architecture.md) — 各组件的定位与协作方式
- [方案对比](../comparison.md) — 与其他替代方案对比语境下的相关术语
