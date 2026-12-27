---
sidebar_position: 2
id: "zh/titan/concepts/architecture"
slug: "/zh/docs/titan/concepts/architecture"
title: "架构"
description: "子系统、边界以及运行时的职责归属。"
locale: "zh"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "bace854d1d59d58c"
---

# 架构 {#architecture}

Titan 是一个统筹九个专注子系统的编排器。每个子系统各司其职，拥有单一入口点，并通过类型化契约与其他子系统交互。理解这些边界能够让框架的运行机制更容易推演和把握。

## 九大子系统 {#the-nine-subsystems}

```mermaid
flowchart TB
  Client[Client / CLI / Console]

  subgraph App["Application Kernel"]
    direction TB
    Bootstrap["Bootstrap<br/>(create + start)"]
    Lifecycle["Lifecycle State Machine"]
    EventBus["Event Bus"]
    ModuleRegistry["Module Registry"]
    ConfigStore["Config Store"]
    HealthAggregator["Health Aggregator"]
    ShutdownCoord["Shutdown Coordinator"]
    ProcessHost["Process Host<br/>(signals, exit)"]
    ServiceExposer["Service Exposer<br/>(Netron binding)"]
  end

  subgraph DI["Nexus DI Container"]
    Providers[Providers]
    Scopes[Scopes]
    Middleware[DI Middleware]
  end

  subgraph Netron["Netron RPC"]
    Services["@Service classes"]
    Transports[Transports]
    NetMiddleware[RPC Middleware]
  end

  Client --> Transports
  Bootstrap --> ModuleRegistry --> DI
  Lifecycle --> ModuleRegistry
  ServiceExposer --> Netron
  DI --> Services
  Transports --> NetMiddleware --> Services
```

图中的每个模块都是一个真实的类型，并配有完整的公共接口文档。除了通过 `src/types/` 中声明的契约进行交互外，它们彼此之间互不知晓。

## 子系统职责 {#subsystem-responsibilities}

### 引导层（`Application.create`、`.start`、`.stop`） {#bootstrap-applicationcreate-start-stop}

引导层是唯一的入口点。它只做三件事，别无其他：

1. 构建**容器（Container）**（见下文的 DI）。
2. 解析并实例化**模块注册表（Module Registry）**（见下文的模块）。
3. 将控制权移交给**生命周期（Lifecycle）**状态机。

引导完成后，`Application` 对象便作为一个外观（façade）存在——它持有对其他子系统的引用，并通过精简的公共接口（`use`、`resolve`、`on`、`emit`、`config`）对外暴露这些子系统的能力。

→ 参考：[应用引导](../application/bootstrap.md)

### 生命周期状态机 {#lifecycle-state-machine}

驱动各个状态之间的转换（`created → starting → started → stopping → stopped`），并在每次转换时按**依赖顺序**触发钩子。负责管理超时控制、并行规则以及强制退出保障。

状态说明。公共属性 `app.state` 返回 **`ApplicationState`** 枚举——共六个值，表示内核所经历的粗粒度状态流转轴：

| `ApplicationState` | 含义 |
| ------------------ | -------------------------------------------------------- |
| `created`          | 容器已构建，尚未触发任何钩子 |
| `starting`         | 启动序列运行中（`onStart` 钩子 + 模块启动） |
| `started`          | 启动完成；服务接口已就绪 |
| `stopping`         | 停止序列运行中（按逆向依赖顺序执行） |
| `stopped`          | 停止完成 |
| `failed`           | 某个阶段抛出异常；应用处于受损状态 |

另有一个更细粒度的 **`LifecycleState`** 枚举（`created`、`initializing`、`initialized`、`starting`、`running`、`stopping`、`stopped`、`shuttingDown`、`error`），通过 `getProcessMetrics().state` 暴露用于诊断。请勿混淆两者：`app.state` 的类型是 `ApplicationState`。

→ 参考：[生命周期](../application/lifecycle.md)、[停机关闭](../application/shutdown.md)

### 事件总线 {#event-bus}

向通过 `app.on(event, handler)` 注册的订阅者广播框架事件（如 `module:registered`、`config:changed`、`lifecycle:phase`、`shutdown:complete` 等）。事件名称来自 `ApplicationEvent` 枚举；完整事件列表及各自携带的载荷请参阅[应用事件](../application/events.md)。

→ 参考：[应用事件](../application/events.md)

### 模块注册表 {#module-registry}

掌握已加载到应用中的每一个模块。负责计算模块间的依赖图、检测循环导入，并驱动有序初始化。

模块是一个静态或动态描述符：

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ 参考：[模块](../modules-system/defining-modules.md)、[动态模块](../modules-system/dynamic-modules.md)

### 配置存储 {#config-store}

一个支持类型化、分层与热重载的配置源。多个配置源会按深度合并（deep-merge）语义进行合并；对于每个键，最后加载的配置源生效。校验器可按单个配置源或全局应用。

→ 参考：[配置](../configuration/overview.md)

### 健康状态聚合器 {#health-aggregator}

聚合来自已注册健康指示器（数据库、Redis、磁盘空间、自定义指示器等）的健康探针结果。对外输出统一的 `IHealthStatus`（`healthy | degraded | unhealthy`）以及各指示器的详细信息。供 `/healthz` 端点、负载均衡器以及 Omnitron 编排器使用。

→ 参考：[健康检查](../application/health.md)

### 停机协调器 {#shutdown-coordinator}

分阶段优雅停机。任务声明优先级、超时时间和关键标志（critical flag）；优先级会被归类到三个阶段之一（`pre-stop → stop-runtime → dispose`）。协调器会运行每个阶段直至完成（或超时），然后再进入下一阶段。最后一个阶段结束后执行强制退出。

→ 参考：[停机关闭](../application/shutdown.md)

### 进程宿主 {#process-host}

绑定操作系统信号（`SIGTERM`、`SIGINT`、`SIGHUP`），设置未捕获异常（uncaught exception）与未处理 Promise 拒绝（unhandled rejection）处理器，并暴露运行时指标（`uptime`、`memoryUsage`、`cpuUsage`、`pid`）。若将 Titan 嵌入到更大的进程中，可通过 `disableGracefulShutdown: true` 禁用此功能。

### 服务暴露器 {#service-exposer}

DI 容器与 Netron 之间的桥梁。当带有 `@Service` 标记的提供者被解析时，服务暴露器会将其注册到正在运行的 Netron `LocalPeer` 中，从而使其 `@Public` 方法可通过网络远程调用。

→ 参考：[Netron 服务](../netron/services.md)

## 两个 RPC 层 {#the-two-rpc-layers}

Netron 涉及两层很容易混淆的中间件：

- **DI 中间件**——包装**容器解析**过程。在构造时运行。用于处理对象图（object-graph）相关的横切关注点（记录实例化日志、构造失败重试、缓存已解析的实例）。
- **RPC 中间件**——包装 **Netron 调用**。按每次调用运行。用于处理网络传输相关的横切关注点（鉴权、限流、链路追踪、序列化调整）。

它们彼此独立。根据实际需求，一个典型应用可以两者都不用、只用其一，或同时使用。

→ 参考：[DI 中间件](../di/middleware.md)、[RPC 中间件](../netron/middleware.md)

## 模块与子路径分布 {#what-lives-where}

| 关注点 | 子路径 |
| ----------------------------------- | --------------------------------------------- |
| 应用与生命周期 | `@omnitron-dev/titan/application` |
| 生命周期接口 | `@omnitron-dev/titan/lifecycle` |
| DI 容器（Nexus） | `@omnitron-dev/titan/nexus` |
| 装饰器 | `@omnitron-dev/titan/decorators` |
| 校验 | `@omnitron-dev/titan/validation` |
| 错误 | `@omnitron-dev/titan/errors` |
| Netron RPC | `@omnitron-dev/titan/netron` |
| 传输层（netron 下的子路径） | `…/netron/transport/{http,websocket,tcp,unix}` |
| 鉴权（netron 下的子路径） | `…/netron/auth` |
| 多后端 | `…/netron/multi-backend` |
| 配置模块 | `@omnitron-dev/titan/module/config` |
| 日志模块 | `@omnitron-dev/titan/module/logger` |
| 链路追踪 | `@omnitron-dev/titan/tracing` |
| 弹性容错辅助工具 | `@omnitron-dev/titan/utils` |

这些子路径均保持稳定。根入口（无子路径）刻意只重新导出极小一部分接口——即 DI 装饰器、`Application`、`startApp`/`createApp` 以及令牌（tokens）——而**不包含**其余部分。`@Public`、`@Validate`、`@Timeout`、`@RateLimit` 和 `@Cache` 等十八个装饰器仅可通过 `@omnitron-dev/titan/decorators` 获取；`OnStart`/`OnStop` 则来自 `@omnitron-dev/titan/application`。请优先从对应的子路径导入：这不仅是符号实际所在的位置，也能让构建产物体积更加精简。

## 子系统之间的边界 {#boundaries-between-subsystems}

这些边界不仅仅是架构图上的划分——它们是框架强制执行的具体规则：

- **Application 内核从不持有业务状态。**它仅持有关于模块、提供者和生命周期的元数据。业务状态存在于你的服务中，由容器负责管理。
- **容器从不知晓 Netron 的存在。**恰巧带有 `@Service` 标记的服务虽然也会注册到 Netron 中，但容器本身仍将其视为普通的提供者。
- **Netron 从不知晓你的业务逻辑。**它只负责将调用分发到具体方法。这些方法以纯 TypeScript 编写，自身并不会感知到自己正在被远程调用。
- **模块之间从不直接相互调用。**模块导入和导出的是*提供者（providers）*。被注入的对象是提供者。模块实例只是一个被动的描述符，而非可寻址调用的对象。

正是这些清晰的边界使得 Titan 能够保持极佳的可测试性：你可以独立替换任意子系统，可以模拟（mock）容器，可以在不启用 Netron 的情况下启动应用，还可以绑定虚拟传输层（fake transport），无需真实套接字即可运行端到端测试。
