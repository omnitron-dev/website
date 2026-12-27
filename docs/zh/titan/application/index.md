---
sidebar_position: 1
id: "zh/titan/application/index"
slug: "/zh/docs/titan/application"
title: "应用"
description: "Titan 应用内核——它拥有什么、暴露什么以及如何使用。"
locale: "zh"
canonicalId: "titan/application/index"
canonicalSha256: "a12eb4fe4d0be7f3"
---

# 应用 {#application}

`Application` 对象是运行时内核。它拥有容器、生命周期、模块注册表和事件总线。每个 Titan 进程中有且仅有一个。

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

| 符号 | 用途 |
| ----------------------- | -------------------------------------------------------- |
| `Application` | 编排器类 |
| `Application.create()` | 静态**异步**工厂方法；注册模块与核心模块，返回已配置（尚未启动）的应用实例 |
| `createApp` | 同步 `new Application(options)`——仅封装构造函数；**不会**注册模块或核心模块（这些会在调用 `start()` 时延迟运行） |
| `createAndStartApp()` | 单次调用引导：为每个模块执行 `createApp` + `app.use(...)`，随后调用 `app.start()` |
| `startApp` | 同步执行 `createApp` + `await app.start()` |
| `IApplication` | 公共接口 |
| `IApplicationOptions` | 构造函数选项 |
| `ApplicationToken` | 用于将应用注入到提供者中的 DI 令牌 |

## 最小应用 {#the-minimal-app}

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

按顺序会发生三件事：

1. `Application.create` 构建容器，注册 `AppModule`，并解析 `CalculatorService`（默认为单例作用域）。
2. `app.start()` 为每个提供者执行各个生命周期阶段。
3. 应用进入**运行中**状态。对 `CalculatorService.add` 的调用会通过容器进行分发。

> **网络传输不在内核中。** Titan 核心本身不绑定 HTTP/WebSocket/TCP/Unix 传输层。Netron 传输层通过专用模块接入（或通过你自己的提供者配置构造 `Netron` 并注册传输层）。有关传输层绑定模式，请参阅 [Netron RPC](../netron.md)。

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

所有字段都是可选的。框架会选择合理的默认值——不传参数调用也会返回一个可用（尽管为空）的应用。

## 核心模块 {#core-modules}

当 `disableCoreModules` 为 `false`（默认值）时，框架会自动加载两个模块：

- `ConfigModule` —— 支持文件/环境变量/对象/命令行参数等多种配置源的类型化配置模块。请参阅[配置](../configuration/overview.md)。
- `LoggerModule` —— 基于 pino 的结构化日志模块。请参阅[日志](../logging/overview.md)。

如果你自行提供配置和日志源，请传入 `disableCoreModules: true`。

## 作为 DI 参与者的应用 {#the-application-as-a-di-participant}

应用会在容器中以 `ApplicationToken` 注册自身。在需要访问其公共 API 的地方注入它：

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

大多数服务不应直接依赖 `IApplication`——而是直接依赖你所需的具体服务（`LoggerService`、`ConfigService`）。仅当你需要内核本身（生命周期控制、事件订阅、运行时指标）时，才使用 `ApplicationToken`。

## 内核暴露的能力 {#what-the-kernel-exposes}

请阅读各能力的独立参考页面：

| 能力 | 页面 |
| ----------------- | ----------------------------------------------------- |
| 引导启动 | [引导启动](./bootstrap.md) |
| 生命周期钩子 | [生命周期](./lifecycle.md) |
| 优雅关闭 | [关闭](./shutdown.md) |
| 健康检查 | [健康检查](./health.md) |
| 事件 | [事件](./events.md) |

## 约定 {#conventions}

- **每个进程一个 Application。** 在同一进程中调用第二次 `Application.create()` 虽然受支持，但很少有用——容器、生命周期和 Netron 注册表都是进程级作用域的。
- **顶层 `await`。** `Application.create` 和 `start` 都是异步的。请务必在顶层对它们使用 `await`。
- **不要捕获所有错误。** `start()` 中的失败应当让进程崩溃，由进程管理器（Omnitron 编排器、systemd、K8s）负责重启。捕获错误并继续运行会导致处于半初始化状态的进程继续存活——而这正是 Titan 旨在避免的状态。

→ 参考：[Omnitron 应用](../../omnitron/overview.md)
