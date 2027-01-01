---
sidebar_position: 2
id: "zh/titan/concepts/architecture"
slug: "/zh/docs/titan/concepts/architecture"
title: "架构"
description: "子系统、边界以及运行时的职责归属。"
locale: "zh"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "69e1df91671c893a"
---

# 架构 {#architecture}

Titan 是一个编排九个专注子系统的编排器。每个子系统都只有单一职责、单一入口点，并与其他子系统通过强类型契约交互。理解这些边界能够让框架的运行机制更加清晰易懂。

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

图中的每个模块都是一个具有完整文档化公共接口的实际类型。除了通过 `src/types/` 中声明的契约之外，它们彼此之间互不感知。

## 子系统职责 {#subsystem-responsibilities}

### 引导（`Application.create`、`.start`、`.stop`） {#bootstrap-applicationcreate-start-stop}

引导层是唯一的入口点。它只做三件事，别无其他：

1. 构建**容器**（参见下文 DI）。
2. 解析并实例化**模块注册表**（参见下文模块）。
3. 将控制权移交给**生命周期**状态机。

引导完成后，`Application` 对象充当一个外观（façade）——它持有其他子系统的引用，并通过精简的公共接口（`use`、`resolve`、`on`、`emit`、`config`）对外暴露这些子系统的能力。

→ 参考：[应用引导](../application/bootstrap.md)

### 生命周期状态机 {#lifecycle-state-machine}

驱动状态之间的转换（`created → starting → started → stopping → stopped`），并在每次转换时按**依赖顺序**触发钩子函数。同时负责管理超时控制、并行规则以及强制退出保障。

状态。公共属性 `app.state` 返回 **`ApplicationState`** 枚举——包含六个值，表示内核所经历的粗粒度状态轴：

| `ApplicationState` | 含义 |
| ------------------ | -------------------------------------------------------- |
| `created`          | 容器已构建，尚未触发任何钩子 |
| `starting`         | 启动序列运行中（`onStart` 钩子 + 模块启动） |
| `started`          | 启动完成；服务接口已就绪 |
| `stopping`         | 停止序列运行中（按逆向依赖顺序） |
| `stopped`          | 停止完成 |
| `failed`           | 某个阶段抛出异常；应用处于受损状态 |

另一个更细粒度的 **`LifecycleState`** 枚举（`created`、`initializing`、`initialized`、`starting`、`running`、`stopping`、`stopped`、`shuttingDown`、`error`）会通过 `getProcessMetrics().state` 暴露出来用于诊断。请勿混淆两者：`app.state` 的类型是 `ApplicationState`。

→ 参考：[生命周期](../application/lifecycle.md)、[关闭流程](../application/shutdown.md)

### 事件总线 {#event-bus}

向通过 `app.on(event, handler)` 注册的订阅者广播框架事件（`module:registered`、`config:changed`、`lifecycle:phase`、`shutdown:complete` 等）。事件名称来源于 `ApplicationEvent` 枚举；完整事件列表及其各自携带的载荷请参阅[应用事件](../application/events.md)。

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

强类型、分层、支持热重载的配置源。多个配置源按深度合并（deep-merge）语义合并；针对每个键，最后一个配置源生效。校验器可按单个配置源或全局应用。

→ 参考：[配置](../configuration/overview.md)

### 健康检查聚合器 {#health-aggregator}

聚合来自已注册指示器（数据库、Redis、磁盘空间、自定义项等）的健康探针。对外暴露统一的 `IHealthStatus`（`healthy | degraded | unhealthy`）及各指示器的详细信息。供 `/healthz`、负载均衡器和 Omnitron 编排器使用。

→ 参考：[健康检查](../application/health.md)

### 关闭协调器 {#shutdown-coordinator}

分阶段优雅关闭。任务声明优先级、超时时间和关键标志；优先级会被归入三个阶段之一（`pre-stop → stop-runtime → dispose`）。如果任一阶段或任务的截止时间到期，`LifecycleController` 会立即抛出 `LifecycleTimeoutError` 中止关闭流程，而不会继续执行后续阶段，同时全局看门狗（watchdog）会强制执行硬退出。

→ 参考：[关闭流程](../application/shutdown.md)

### 进程宿主 {#process-host}

绑定操作系统信号（`SIGTERM`、`SIGINT`、`SIGHUP`），设置未捕获异常 / 未处理 Promise 拒绝的处理器，并暴露运行时指标（`uptime`、`memoryUsage`、`cpuUsage`、`pid`）。如果将 Titan 嵌入到更大的进程或测试框架中，可通过 `processHandlers: false` 禁用操作系统信号和致命错误绑定（`disableGracefulShutdown: true` 与之独立，仅跳过预置默认关闭任务）。

### 服务暴露器 {#service-exposer}

连接 DI 容器与 Netron 的桥梁。当带有 `@Service` 标记的提供者（provider）被解析时，服务暴露器会将其注册到正在运行的 Netron `LocalPeer`，使其 `@Public` 方法能够通过网络被远程调用。

→ 参考：[Netron 服务](../netron/services.md)

## 两个 RPC 层 {#the-two-rpc-layers}

Netron 有两层很容易混淆的中间件：

- **DI 中间件** —— 包装**容器解析**过程。在构造阶段运行。用于处理横切对象图的关注点（记录实例化日志、构造失败重试、缓存已解析实例）。
- **RPC 中间件** —— 包装 **Netron 调用**。在每次调用时运行。用于处理横切网络通信的关注点（鉴权、限流、链路追踪、序列化调整）。

这两层相互独立。一个典型应用会根据实际需求选择不使用、只使用其中之一或同时使用两者。

→ 参考：[DI 中间件](../di/middleware.md)、[RPC 中间件](../netron/middleware.md)

## 模块位置分布 {#what-lives-where}

| 职责 | 子路径 |
| ----------------------------------- | ----------------------------------------- |
| 应用与生命周期钩子（`OnInit`、`OnStart`、`OnStop`、`OnDestroy`） | `@omnitron-dev/titan/application` |
| 分阶段关闭与就绪任务门控（`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`PreparedWork`） | `@omnitron-dev/titan/lifecycle` |
| 共享核心接口（`ILifecycle`、`IApplication`、`IApplicationOptions`） | `@omnitron-dev/titan/types` |
| DI 容器（Nexus） | `@omnitron-dev/titan/nexus` |
| 装饰器 | `@omnitron-dev/titan/decorators` |
| 校验 | `@omnitron-dev/titan/validation` |
| 错误处理 | `@omnitron-dev/titan/errors` |
| Netron RPC | `@omnitron-dev/titan/netron` |
| 传输层（netron 下的子路径） | `…/netron/transport/{http,websocket,tcp,unix}` |
| 认证（netron 下的子路径） | `…/netron/auth` |
| 多后端 | `…/netron/multi-backend` |
| 配置模块 | `@omnitron-dev/titan/module/config` |
| 日志模块 | `@omnitron-dev/titan/module/logger` |
| RLS 模块与守卫 | `@omnitron-dev/titan/module/rls` |
| 诊断 | `@omnitron-dev/titan/diagnostics` |
| 链路追踪 | `@omnitron-dev/titan/tracing` |
| 弹性容错与运行时工具 | `@omnitron-dev/titan/utils` |

这些子路径是稳定的。根路径（无子路径）经过刻意设计，只重新导出很小一部分接口——DI 装饰器、`Application`、`startApp`/`createApp`、令牌（token）——而**不会**导出其余内容。`@Public`、`@Validate`、`@Timeout`、`@RateLimit` 和 `@Cache` 等十八个装饰器仅可通过 `@omnitron-dev/titan/decorators` 获取；`OnStart`/`OnStop` 来自 `@omnitron-dev/titan/application`。请优先导入具体子路径：这既是符号真正所在的位置，也能让打包体积更精简。

## 子系统之间的边界 {#boundaries-between-subsystems}

这些边界不仅仅是架构图上的划分——它们还是框架强制执行的具体规则：

- **Application 内核从不持有业务状态。** 它仅持有关于模块、提供者和生命周期的元数据。业务状态存在于你的服务中，由容器负责管理。
- **容器从不感知 Netron。** 带有 `@Service` 标记的服务虽然也会注册到 Netron，但容器仅将它们视为普通的提供者。
- **Netron 从不感知你的业务逻辑。** 它只负责将调用分发到对应方法。这些方法以纯 TypeScript 编写，无需感知自己正在被远程调用。
- **模块之间从不直接相互调用。** 模块导入并导出的是*提供者*，真正被注入的是提供者。模块实例只是一个被动描述符，而不是可寻址的对象。

正是这些边界让 Titan 具备出色的可测试性：你可以独立替换任意子系统，可以模拟容器，可以不启用 Netron 直接启动，也可以绑定一个模拟传输层来进行无需套接字（socket）的端到端测试。
