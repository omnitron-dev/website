---
sidebar_position: 1
id: "zh/titan/application/index"
slug: "/zh/docs/titan/application"
title: "应用"
description: "Titan 应用内核——它拥有什么、暴露什么以及如何使用。"
locale: "zh"
canonicalId: "titan/application/index"
canonicalSha256: "6248245b1035aa24"
---

# 应用 {#application}

`Application` 对象是运行时内核。它管理着容器、生命周期、模块注册表以及事件总线。每个 Titan 进程中有且仅有一个。

## 公共接口 {#public-surface}

```typescript
import {
  Application,
  createApp,
  createAndStartApp,
  startApp,
  ApplicationToken,
  type IApplication,
  type IApplicationOptions,
} from '@omnitron-dev/titan';
```

| 符号                  | 用途                                                  |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | 编排器类                                   |
| `Application.create()`  | 静态**异步**工厂方法；注册业务模块和核心模块，返回一个已完成配置（尚未启动）的应用实例 |
| `createApp`             | 同步执行 `new Application(options)` —— 仅封装构造函数；**不会**注册模块或核心模块（这些会在调用 `start()` 时延迟执行） |
| `createAndStartApp()`   | 单次调用引导启动：依次执行 `createApp`、对每个模块调用 `app.use(...)` 以及 `app.start()` |
| `startApp`              | 同步执行 `createApp` + `await app.start()`                  |
| `IApplication`          | 公共接口                                         |
| `IApplicationOptions`   | 构造函数选项                                      |
| `ApplicationToken`      | 用于将应用注入到提供者（provider）中的依赖注入令牌       |

## 最小化应用 {#the-minimal-app}

```typescript
import { Application, Module, Injectable, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Injectable()
@Service({ name: 'Calculator' })
class CalculatorService {
  @Public()
  add(a: number, b: number): number {
    return a + b;
  }
}

@Module({
  providers: [CalculatorService],
})
class AppModule {}

const app = await Application.create({ modules: [AppModule] });
await app.start();
```

按顺序会发生以下三件事：

1. `Application.create` 构建容器、注册 `AppModule`，并解析 `CalculatorService`（默认为单例作用域）。
2. `app.start()` 为每个提供者执行生命周期阶段。
3. 应用进入**运行中**状态。对 `CalculatorService.add` 的调用将通过容器进行分发。

> **网络通信不在内核中。** Titan 的核心本身不会绑定
> HTTP/WebSocket/TCP/Unix 传输层。Netron 传输层通过专用模块进行接入
> （或者通过你自定义的提供者配置来构造 `Netron` 并注册传输层）。
> 有关传输层绑定的模式，请参阅 [Netron RPC](../netron.md)。

## `Application.create` —— 两个重载 {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` 在 `IApplicationOptions` 的基础上扩展了模块装配选项：

```typescript
const app = await Application.create({
  // From IApplicationOptions
  name:    'my-api',
  version: '2.3.1',
  container: undefined,
  config:    undefined,
  debug:     false,
  logging:   { level: 'info' },
  gracefulShutdownTimeout: 30_000,
  processHandlers:         true,
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./modules', './src/modules'],
  excludePaths:  [],
});
```

所有字段均为可选。框架会选择合理的默认值——不传参数调用即可返回一个可用的（即使为空的）应用实例。

## 核心模块 {#core-modules}

当 `disableCoreModules` 为 `false`（默认值）时，框架会自动加载三个核心服务：

- `ConfigModule` —— 支持文件、环境变量、对象和命令行参数（argv）数据源的类型化配置模块。请参阅[配置](../configuration/overview.md)。
- `LoggerModule` —— 基于 pino 的结构化日志模块。请参阅[日志](../logging/overview.md)。
- `Netron`（`NETRON_TOKEN`）—— 根据 `config.netron` 配置的单例 Netron RPC 实例。请参阅 [Netron RPC](../netron.md)。

如果你自行提供配置、日志和 Netron 绑定，可以传入 `disableCoreModules: true`。

## 作为依赖注入参与者的应用 {#the-application-as-a-di-participant}

应用会以 `ApplicationToken` 为键将自身注册到容器中。在需要访问其公共 API 的地方将其注入即可：

```typescript
import { ApplicationToken, type IApplication, Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Service({ name: 'AdminService' })
export class AdminService {
  constructor(@Inject(ApplicationToken) private readonly app: IApplication) {}

  @Public()
  state() { return this.app.state; }

  @Public()
  uptime() { return this.app.uptime; }
}
```

大多数服务不应直接依赖 `IApplication`——而应直接依赖你所需的具体服务（如 `LoggerService`、`ConfigService`）。仅在需要内核本身的能力（如生命周期控制、事件订阅、运行时指标）时，才使用 `ApplicationToken`。

## 内核暴露的能力 {#what-the-kernel-exposes}

请参阅各能力对应的独立参考页面：

| 能力        | 页面                                                  |
| ----------------- | ----------------------------------------------------- |
| 引导启动         | [引导启动](./bootstrap.md)                           |
| 生命周期钩子   | [生命周期](./lifecycle.md)                           |
| 优雅停机 | [停机](./shutdown.md)                             |
| 健康检查            | [健康检查](./health.md)                                 |
| 事件            | [事件](./events.md)                                 |

## 约定 {#conventions}

- **每个进程一个 Application。** 虽然支持在同一进程中再次调用 `Application.create()`，但几乎没有必要——容器、生命周期以及 Netron 注册表均为进程级作用域。
- **顶层 `await`。** `Application.create` 和 `start` 均为异步方法。请始终在顶层使用 `await` 调用它们。
- **不要捕获所有错误。** `start()` 阶段发生的失败应当使进程崩溃退出，由守护进程（Omnitron 编排器、systemd、K8s）负责重启。捕获异常并继续运行会导致进程处于半初始化状态——而这正是 Titan 在设计上极力避免的情况。

→ 参考：[Omnitron 应用](../../omnitron/overview.md)
