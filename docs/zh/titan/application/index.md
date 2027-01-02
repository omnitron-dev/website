---
sidebar_position: 1
id: "zh/titan/application/index"
slug: "/zh/docs/titan/application"
title: "应用"
description: "Titan 应用内核——它拥有什么、暴露什么以及如何使用。"
locale: "zh"
canonicalId: "titan/application/index"
canonicalSha256: "0525581f3f9ee997"
---

# 应用 {#application}

`Application` 对象是运行时内核，负责管理容器、生命周期、模块注册表和事件总线。每个 Titan 进程有且仅有一个 `Application` 实例。

## 公开接口 {#public-surface}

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
| --- | --- |
| `Application` | 编排器类 |
| `Application.create()` | 静态**异步**工厂方法；注册模块和核心模块，返回已配置（尚未启动）的应用实例 |
| `createApp` | 同步调用 `new Application(options)` —— 仅封装构造函数；**不会**注册模块或核心模块（这些会在 `start()` 时延迟执行） |
| `createAndStartApp()` | 单次调用引导启动：`createApp` + 对每个模块调用 `app.use(...)` + `app.start()` |
| `startApp` | 同步执行 `createApp` + `await app.start()` |
| `IApplication` | 公共接口 |
| `IApplicationOptions` | 构造函数选项 |
| `ApplicationToken` | 用于将应用注入到提供者（provider）中的 DI 令牌 |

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

按顺序会执行以下三件事：

1. `Application.create` 构建容器、注册 `AppModule`，并解析 `CalculatorService`（默认为单例作用域）。
2. `app.start()` 为每个提供者执行生命周期阶段。
3. 应用处于**运行中**状态。对 `CalculatorService.add` 的调用会通过容器进行分发。

> **网络通信不在内核中。** Titan 的核心本身不绑定 HTTP/WebSocket/TCP/Unix 传输层。Netron 传输层通过专用模块（或通过你自己的提供者配置，在其中构造 `Netron` 并注册传输层）进行装配。有关传输层绑定模式，请参阅 [Netron RPC](../netron.md)。

## `Application.create` —— 两个重载 {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` 扩展了 `IApplicationOptions`，增加了模块装配配置：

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
  scanPaths:     ['./src/modules', './dist/modules', './lib/modules'], // default in Application.create(); titan() uses ['./modules', './src/modules']
  excludePaths:  [],
});
```

所有字段都是可选的。框架会选择合理的默认值——无参调用也会返回一个可用（尽管为空）的应用实例。

## 核心模块 {#core-modules}

当 `disableCoreModules` 为 `false`（默认值）时，框架会自动加载三个核心服务：

- `ConfigModule` —— 支持文件、环境变量、对象和命令行参数（file/env/object/argv）来源的类型化配置。请参阅[配置](../configuration/overview.md)。
- `LoggerModule` —— 基于 pino 的结构化日志记录。请参阅[日志](../logging/overview.md)。
- `Netron`（`NETRON_TOKEN`）—— 根据 `config.netron` 配置的 Netron RPC 单例。请参阅 [Netron RPC](../netron.md)。

如果你自行提供配置、日志和 Netron 绑定，请传入 `disableCoreModules: true`。

## 作为 DI 参与者的应用 {#the-application-as-a-di-participant}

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

大多数服务不应直接依赖 `IApplication` —— 而应依赖你具体需要的服务（如 `LoggerService`、`ConfigService`）。仅当确实需要内核本身（如生命周期控制、事件订阅、运行时指标）时才使用 `ApplicationToken`。

## 内核暴露的能力 {#what-the-kernel-exposes}

请阅读以下各能力对应的参考页面：

| 能力 | 页面 |
| --- | --- |
| 引导启动 | [引导启动](./bootstrap.md) |
| 生命周期钩子 | [生命周期](./lifecycle.md) |
| 优雅停机 | [停机](./shutdown.md) |
| 健康检查 | [健康检查](./health.md) |
| 事件 | [事件](./events.md) |

## 约定 {#conventions}

- **每个进程一个 Application。** 在同一进程中支持第二次调用 `Application.create()`，但很少有必要——容器、生命周期和 Netron 注册表都是进程作用域的。
- **顶层 `await`。** `Application.create` 和 `start` 都是异步方法。请始终在顶层对它们使用 `await`。
- **不要捕获所有错误。** `start()` 中的失败应当使进程崩溃退出，由进程守护程序（Omnitron 编排器、systemd、K8s）负责重启。捕获错误并继续运行会让处于半初始化状态的进程继续存活——这正是 Titan 设计上极力避免的状态。

→ 参考：[Omnitron 应用](../../omnitron/overview.md)
