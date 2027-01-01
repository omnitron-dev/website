---
sidebar_position: 2
id: "zh/titan/application/lifecycle"
slug: "/zh/docs/titan/application/lifecycle"
title: "生命周期"
description: "OnInit、OnStart、OnStop、OnDestroy —— 各自何时触发、执行顺序以及每个钩子中应放入什么逻辑。"
locale: "zh"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "fec13d8a70aa1a8c"
---

# 生命周期 {#lifecycle}

提供者与模块通过各自不同的钩子契约参与应用生命周期：

- **提供者（`@Injectable()` / `@Service()`）**—— Nexus DI 在初始化时调用
  `onInit()` / `initialize()` / `@PostConstruct`，在销毁阶段调用
  `onDestroy()` / `dispose()` / `@PreDestroy`（如果提供者同时定义了
  `dispose()` 和 `onDestroy()`，则**仅运行 `dispose()`**）。
  Nexus DI **不会**在提供者上调用 `onStart()` 或 `onStop()`。
- **模块（`@Module` / `IModule`）与 `Application`**—— Titan 会在已注册的
  `@Module` 类上调用 `onRegister(app)`、`onStart(app)` 和 `onStop(app)`，
  并调用通过 `app.onStart()` 和 `app.onStop()` 注册的回调。

## 四个生命周期钩子 {#the-four-hooks}

| 接口 / 钩子 | 方法 | 所属方 | 触发时机 |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | 提供者（`@Injectable` / `@Service`） | 容器解析提供者之后（预加载单例在 `Application.create()` 期间运行）；在模块 `onStart` 之前 |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module` 类与 `app.onStart()` | 在 `app.start()` 期间按模块依赖顺序依次执行（`onRegister(app)` 更早于注册阶段运行） |
| `OnDestroy` | `onDestroy()` / `dispose()` | 提供者（`@Injectable` / `@Service`） | 在 `app.stop()` 期间且**早于**模块 `onStop` / `onDestroy` 运行（使提供者在模块持有的连接池仍保持开启时完成排空） |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module` 类与 `app.onStop()` | 在 `app.stop()` 期间且**晚于**提供者销毁（`destroyInstances()`）运行，按模块依赖的**逆序**依次执行，随后停止 Netron 并执行清理 |

下图展示了各钩子阶段与公开 `ApplicationState` 状态轴（`created → starting → started → stopping → stopped`，以及 `failed`）的对应关系。预加载提供者的 `onInit` 在 `Application.create()` 期间运行（其余未执行的初始化会在 `start()` 期间补齐）；在 `stop()` 期间，Titan 依次执行 `app.onStop` 钩子 → 关停任务 → 提供者 `onDestroy` / `dispose` → 模块 `onStop` / `onDestroy` → 停止 Netron → 资源清理：

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

只需按需实现所需钩子即可。不实现任何钩子的提供者完全没有问题——它会正常构造并被使用，不会运行任何生命周期代码。

## 适用场景 {#when-to-use-which}

- **`onInit`（提供者）**—— 生成**构造函数的依赖方**所需状态的工作，例如缓存预热、Schema 校验、解码器预编译。它会在任何依赖于当前提供者的其他提供者完成**自身** `onInit` 之前运行。
- **`onStart`（`@Module` / `app.onStart`）**—— 在 DI 装配完成后打开外部资源或启动后台活动的工作，例如数据库连接池、Redis 客户端、定时任务注册、文件监听器。
- **`onStop`（`@Module` / `app.onStop`）**—— 关闭在 `onStart` 中打开的资源。排空进行中的任务，取消定时器。
- **`onDestroy` / `dispose`（提供者）**—— 容器销毁期间的最终资源清理，例如刷新缓冲区、关闭句柄。**切勿在此阶段启动新的工作。**

## 钩子签名 {#hook-signatures}

提供者可实现 `onInit()` / `onDestroy()`（或使用 `@PostConstruct` / `@PreDestroy`）：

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

所有钩子方法都可以是 `async` 的，框架会逐一 `await`。提供者钩子不接受参数；模块的 `onRegister` / `onStart` / `onStop` 钩子会接收 `IApplication` 实例。

## 基于装饰器的钩子 {#decorator-marked-hooks}

`OnInit` 和 `OnDestroy` 对应的装饰器形式分别是 `@PostConstruct` 和 `@PreDestroy`：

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

`@PostConstruct` 等价于 `OnInit.onInit()`；`@PreDestroy` 等价于 `OnDestroy.onDestroy()`（请注意：如果提供者定义了 `dispose()`，Nexus DI 会调用 `dispose()` 而非 `onDestroy()`）。对于模块的启动/停止阶段，请在 `@Module` 类上实现 `onStart(app)` / `onStop(app)`（或注册 `app.onStart()` / `app.onStop()`）—— 没有对应的装饰器形式，且 Nexus DI 不会调用 `@Injectable()` 或 `@Service()` 提供者上的 `onStart` / `onStop`。

## 依赖顺序保证 {#dependency-order-guarantees}

假设存在如下依赖关系：

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

则生命周期执行顺序为：

| 阶段 | 执行顺序 |
| --------- | -------------------------------------------------------------- |
| `onInit`（提供者） | 拓扑依赖顺序（先 `A`，然后在 `A` 之后执行 `B` 和 `D`，最后在 `B` 之后执行 `C`） |
| `onStart`（模块） | **串行**拓扑模块顺序（`A`，然后 `B`、`D`、`C`） |
| `onDestroy` / `dispose`（提供者） | 在模块 `onStop` **之前**运行，使正在排空的提供者仍可使用模块持有的连接池 |
| `onStop` / `onDestroy`（模块） | **串行**逆向拓扑模块顺序（`C`、`D`、`B`，最后 `A`） |

**保证：** 在您构造函数的每一个依赖提供者都完成 `onInit` 之前，当前提供者的 `onInit` 不会被调用。在关停阶段，DI 提供者会先被销毁，随后模块按逆向依赖顺序执行 `onStop`，并且模块钩子会串行执行（绝不会与同级模块产生竞态）。

## 失败语义 {#failure-semantics}

- **`onInit` 或 `onStart` 失败** —— 启动会被中止。已完成 `onStart` 的模块会按逆序通过各自的 `onStop` 回滚，容器随后被销毁，应用状态转为 `Failed`，并且 `start()` 会以原始错误拒绝（模块失败会附带模块名称和失败阶段的包装信息）。
- **`onStop` 失败** —— 关停流程继续执行。失败信息会连同出错提供者的名称一起记录到日志中，并继续执行下一个提供者的 `onStop`。单个 `onStop` 的失败不应导致其他提供者持有的资源滞留未释放。
- **`onDestroy` 失败** —— 处理方式与 `onStop` 相同。无论如何，分阶段关停都设有硬性超时限制；请参阅[关停](./shutdown.md)。

## 应用级生命周期钩子 {#application-level-lifecycle-hooks}

`IApplication` 接口还为临时钩子（不绑定到特定提供者）提供了简洁的注册方法：

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

这些方法适用于不属于任何单个模块的应用级初始化配置（例如绑定第三方 SDK）。

## 反模式 {#anti-patterns}

- **在生命周期钩子中使用休眠轮询。** 如果您发现自己写出了 `while (!this.ready) await sleep(100)`，说明您把依赖关系写反了。请将产生就绪状态的组件作为当前提供者的依赖项，框架会自动为您排好执行顺序。
- **在 `onInit` 中访问跨提供者状态。** 在 `onInit` 期间读取另一个提供者的状态属于未定义行为——另一个提供者可能尚未完成自身的 `onInit`。如果确需处理跨提供者状态，请使用 `onStart`。
- **因可重试情况抛出异常。** 抛出错误会中止启动。如果数据库在启动时短暂不可用，您应当在 `onStart` 中采用退避策略进行重试（可使用 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 辅助函数），而不是让进程崩溃。
- **独立的关停协调。** 在 `Application` 之外运行工作进程时，请直接使用 `@omnitron-dev/titan/lifecycle` 中的 `LifecycleController`——请参阅[优雅关停](./shutdown.md#standalone-lifecycle-controller)。
- **遗漏 `onStop`。** 在 `onStart` 中打开的任何资源都必须在 `onStop` 中关闭。框架无法代您释放文件描述符、套接字或定时器句柄。
