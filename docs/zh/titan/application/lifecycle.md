---
sidebar_position: 2
id: "zh/titan/application/lifecycle"
slug: "/zh/docs/titan/application/lifecycle"
title: "生命周期"
description: "OnInit、OnStart、OnStop、OnDestroy —— 各自的触发时机、执行顺序以及适用职责。"
locale: "zh"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# 生命周期 {#lifecycle}

提供者（Provider）与模块（Module）通过不同的钩子契约参与应用生命周期：

- **提供者（`@Injectable()` / `@Service()`）** — Nexus DI 会在初始化阶段调用 `onInit()` / `initialize()` / `@PostConstruct`，并在销毁阶段调用 `onDestroy()` / `dispose()` / `@PreDestroy`（如果提供者同时定义了 `dispose()` 和 `onDestroy()`，**则仅执行 `dispose()`**）。Nexus DI **不会**调用提供者上的 `onStart()` 或 `onStop()`。
- **模块（`@Module` / `IModule`）与 `Application`** — Titan 会调用已注册 `@Module` 类上的 `onRegister(app)`、`onStart(app)` 和 `onStop(app)`，以及通过 `app.onStart()` 和 `app.onStop()` 注册的回调。

## 四个核心钩子 {#the-four-hooks}

| 接口 / 钩子 | 方法 | 所属对象 | 触发时机 |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | 提供者（`@Injectable` / `@Service`） | 容器解析提供者之后；模块 `onStart` 之前 |
| `IModule`（`OnStart`） | `onStart(app)` | `@Module` 类与 `app.onStart()` | 急切初始化提供者的 `onInit` 完成后；应用进入运行状态时（`onRegister(app)` 更早运行于注册阶段） |
| `IModule`（`OnStop`） | `onStop(app)` | `@Module` 类与 `app.onStop()` | 执行 `app.stop()` 时；按模块依赖的**逆序**执行 |
| `OnDestroy` | `onDestroy()` / `dispose()` | 提供者（`@Injectable` / `@Service`） | 最终 DI 容器销毁阶段；`onStop` 之后 |

下图展示了各钩子阶段与公开 `ApplicationState` 状态轴（`created → starting → started → stopping → stopped`，以及 `failed`）的对应关系。`onInit` 运行在 `starting` 转换过程中（主要在急切初始化期间 —— 参见[引导与启动](./bootstrap.md)）：

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create()
  Created --> Starting: app.start()
  Starting --> Started: onInit then onStart (dep order)
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: onStop (reverse) + onDestroy
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

只需实现你需要的钩子即可。未定义任何钩子的提供者同样完全合法 —— 它会被正常构造并使用，只是不会执行生命周期代码。

## 各钩子的适用场景 {#when-to-use-which}

- **`onInit`（提供者）** — 用于生成*构造函数调用方*所依赖的状态。例如缓存预热、Schema 校验、解码器预编译。它会在任何依赖当前提供者的其他提供者完成*自身* `onInit` 之前运行。
- **`onStart`（`@Module` / `app.onStart`）** — 在 DI 依赖装配完成后，用于打开外部资源或启动后台活动。例如数据库连接池、Redis 客户端、定时任务注册、文件监听器。
- **`onStop`（`@Module` / `app.onStop`）** — 关闭在 `onStart` 中打开的资源。排空在途工作。取消定时器。
- **`onDestroy` / `dispose`（提供者）** — 在容器销毁期间进行最终的资源清理。刷新缓冲区、关闭句柄。**切勿在此阶段启动新的工作。**

## 钩子签名 {#hook-signatures}

提供者实现 `onInit()` / `onDestroy()`（或使用 `@PostConstruct` / `@PreDestroy`）：

```typescript
import { Module, Service } from '@omnitron-dev/titan';
import type { IApplication, OnInit, OnDestroy } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService implements OnInit, OnDestroy {
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}

@Module({ providers: [UsersService] })
export class UsersModule implements IModule {
  readonly name = 'UsersModule';

  async onRegister(_app: IApplication): Promise<void> {
    // optional pre-start module registration hook
  }

  async onStart(_app: IApplication): Promise<void> {
    await this.db.connect();
  }

  async onStop(_app: IApplication): Promise<void> {
    await this.db.disconnect();
  }
}
```

所有钩子方法都可以是 `async` 异步方法，框架会逐一 `await`。提供者钩子不接收任何参数；模块的 `onRegister` / `onStart` / `onStop` 钩子会接收 `IApplication` 实例。

## 装饰器标记的钩子 {#decorator-marked-hooks}

`OnInit` 和 `OnDestroy` 对应的装饰器形式为 `@PostConstruct` 和 `@PreDestroy`：

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct` 等价于 `OnInit.onInit()`；`@PreDestroy` 等价于 `OnDestroy.onDestroy()`（请记住：如果提供者定义了 `dispose()`，Nexus DI 会调用 `dispose()` 而非 `onDestroy()`）。对于模块的启动/停止阶段，请在 `@Module` 类上实现 `onStart(app)` / `onStop(app)`（或注册 `app.onStart()` / `app.onStop()`）—— 它们没有对应的装饰器形式，且 Nexus DI 不会调用 `@Injectable()` 或 `@Service()` 提供者上的 `onStart` / `onStop`。

## 依赖顺序保证 {#dependency-order-guarantees}

假设存在如下依赖关系：

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

生命周期执行顺序如下：

| 阶段 | 执行顺序 |
| --------- | -------------------------------------------------------------- |
| `onInit` | 先执行 `A`，随后并行执行 `B` 和 `D`，最后执行 `C` |
| `onStart` | 与 `onInit` 相同 |
| `onStop` | 先执行 `C`，随后并行执行 `B` 和 `D`，最后执行 `A` |
| `onDestroy` | 逆序执行；分阶段协调 —— 参见[优雅停机](./shutdown.md) |

**保证承诺。** 在你构造函数所依赖的每一个提供者完成 `onInit` 之前，你的 `onInit` 不会被调用。在你构造函数所依赖的任何提供者的 `onStop` 被调用之前，你的 `onStop` 会先行被调用。

## 失败语义 {#failure-semantics}

- **`onInit` 或 `onStart` 失败** — 启动过程将被中止。已完成 `onStart` 的模块会按逆序通过其 `onStop` 进行回滚，容器会被销毁，应用转换至 `Failed` 状态，且 `start()` 会以原始错误 reject（模块失败会附带模块名称与失败阶段信息进行包装）。
- **`onStop` 失败** — 停机流程会继续执行。框架会记录失败信息及出错提供者的名称，并继续执行下一个提供者的 `onStop`。单个 `onStop` 失败不应导致其他提供者持有的资源滞留未释放。
- **`onDestroy` 失败** — 处理方式与 `onStop` 相同。无论如何，分阶段停机都设有硬超时限制；参见[优雅停机](./shutdown.md)。

## 应用级生命周期钩子 {#application-level-lifecycle-hooks}

`IApplication` 接口还为临时钩子（不绑定到特定提供者）提供了简洁的注册方法：

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

这些方法适用于不属于任何单一模块的应用级初始化配置（例如绑定第三方 SDK）。

## 反模式 {#anti-patterns}

- **在生命周期钩子中使用休眠轮询。** 如果你发现自己写了 `while (!this.ready) await sleep(100)`，说明你把依赖关系弄反了。应当把产生就绪状态的组件声明为当前提供者的依赖；框架会自动为你编排执行顺序。
- **在 `onInit` 中读取跨提供者状态。** 在 `onInit` 期间读取其他提供者的状态属于未定义行为 —— 对方可能尚未完成自身的 `onInit`。如果确实需要访问跨提供者状态，请使用 `onStart`。
- **对可重试条件直接抛出异常。** 抛出异常会中止启动过程。如果数据库在启动瞬间短暂不可用，你应当在 `onStart` 中配合退避策略进行重试（使用 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 辅助函数），而不是让进程崩溃。
- **独立的停机协调。** 当在 `Application` 之外运行工作进程时，请直接使用 `@omnitron-dev/titan/lifecycle` 中的 `LifecycleController` —— 参见[优雅停机](./shutdown.md#standalone-lifecycle-controller)。
- **遗漏 `onStop`。** 所有在 `onStart` 中打开的资源都必须在 `onStop` 中关闭。框架无法替你释放文件描述符、套接字或定时器句柄。
