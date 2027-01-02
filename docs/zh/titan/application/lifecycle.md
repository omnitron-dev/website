---
sidebar_position: 2
id: "zh/titan/application/lifecycle"
slug: "/zh/docs/titan/application/lifecycle"
title: "生命周期"
description: "OnInit、OnStart、OnStop 与 OnDestroy —— 各自的触发时机、执行顺序以及适用场景。"
locale: "zh"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# 生命周期 {#lifecycle}

Provider 和模块通过不同的钩子契约参与应用生命周期：

- **Provider（`@Injectable()` / `@Service()`）** — Nexus DI 会在初始化时调用
  `onInit()` / `initialize()` / `@PostConstruct`，在销毁时调用
  `onDestroy()` / `dispose()` / `@PreDestroy`（如果一个 Provider 同时定义了
  `dispose()` 和 `onDestroy()`，则**仅执行 `dispose()`**）。
  Nexus DI **不会**在 Provider 上调用 `onStart()` 或 `onStop()`。
- **模块（`@Module` / `IModule`）与 `Application`** — Titan 会在已注册的
  `@Module` 类上调用 `onRegister(app)`、`onStart(app)` 和 `onStop(app)`，
  同时也会调用通过 `app.onStart()` 和 `app.onStop()` 注册的回调。

## 四个钩子 {#the-four-hooks}

| 接口 / 钩子 | 方法 | 所属对象 | 触发时机 |
| ----------- | ---- | -------- | -------- |
| `OnInit` | `onInit()` / `initialize()` | Provider（`@Injectable` / `@Service`） | 容器解析完 Provider 之后（立即初始化的单例会在 `Application.create()` 期间运行）；在模块 `onStart` 之前 |
| `IModule`（`OnStart`） | `onStart(app)` | `@Module` 类及 `app.onStart()` | 在 `app.start()` 期间按模块依赖顺序依次执行（`onRegister(app)` 会在 `app.start()` 期间紧接每个模块的 `onStart(app)` 之前运行） |
| `OnDestroy` | `onDestroy()` / `dispose()` | Provider（`@Injectable` / `@Service`） | 在 `app.stop()` 期间、模块 `onStop` / `onDestroy` **之前**执行（以便 Provider 在模块持有的连接池仍处于开启状态时排空工作） |
| `IModule`（`OnStop`） | `onStop(app)` | `@Module` 类及 `app.onStop()` | 在 `app.stop()` 期间、Provider 销毁（`destroyInstances()`）**之后**，按模块依赖的**逆序**依次执行，随后进行 Netron 停止与清理 |

下图展示了各个钩子阶段在公开 `ApplicationState` 状态轴
（`created → starting → started → stopping → stopped`，以及 `failed`）
上的对应位置。立即初始化的 Provider 的 `onInit` 会在
`Application.create()` 期间运行（其余尚未初始化的会在 `start()` 期间统一补齐），
而在 `stop()` 期间，Titan 会按顺序执行 `app.onStop` 钩子 → 关闭任务 → Provider 的
`onDestroy` / `dispose` → 模块的 `onStop` / `onDestroy` → Netron 停止 → 清理：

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

只需按需实现对应的钩子即可。Provider 完全可以不实现任何钩子——
它依然会被正常构造和使用，只是不会运行任何生命周期代码。

## 各钩子的适用场景 {#when-to-use-which}

- **`onInit`（Provider）** — 用于生成*构造函数的调用方*所依赖的状态，
  例如缓存预热、模式校验、解码器预编译等。它会在任何依赖当前 Provider 的
  其他 Provider 完成*其自身的* `onInit` 之前运行。
- **`onStart`（`@Module` / `app.onStart`）** — 在依赖注入装配完成后，
  用于打开外部资源或启动后台活动，例如数据库连接池、Redis 客户端、
  定时任务注册、文件监听器等。
- **`onStop`（`@Module` / `app.onStop`）** — 关闭 `onStart` 中打开的资源，
  排空正在进行的工作，并取消定时器。
- **`onDestroy` / `dispose`（Provider）** — 容器销毁阶段的最终资源清理，
  例如刷新缓冲区、关闭句柄。**切勿在此处启动新任务。**

## 钩子签名 {#hook-signatures}

Provider 可实现 `onInit()` / `onDestroy()`（或使用 `@PostConstruct` /
`@PreDestroy`）：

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

所有钩子方法都可以是 `async` 的，框架会逐一等待其完成。Provider 钩子不接收参数；
模块的 `onRegister` / `onStart` / `onStop` 钩子会接收 `IApplication` 实例作为参数。

## 装饰器标记的钩子 {#decorator-marked-hooks}

`OnInit` 和 `OnDestroy` 对应的装饰器形式分别为 `@PostConstruct` 和 `@PreDestroy`：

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

`@PostConstruct` 等价于 `OnInit.onInit()`；`@PreDestroy` 等价于
`OnDestroy.onDestroy()`（请注意：如果 Provider 定义了 `dispose()`，
Nexus DI 会调用 `dispose()` 而不是 `onDestroy()`）。对于模块的启动和停止阶段，
请在 `@Module` 类上实现 `onStart(app)` / `onStop(app)`（或注册
`app.onStart()` / `app.onStop()`）——目前没有对应的装饰器，而且 Nexus DI
也不会调用 `@Injectable()` 或 `@Service()` Provider 上的 `onStart` / `onStop`。

## 依赖顺序保证 {#dependency-order-guarantees}

假设存在如下依赖关系：

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

对应的生命周期执行顺序为：

| 阶段 | 执行顺序 |
| ---- | -------- |
| `onInit`（Provider） | 拓扑依赖顺序（先执行 `A`，随后在 `A` 之后执行 `B` 和 `D`，最后在 `B` 之后执行 `C`） |
| `onStart`（模块） | **串行**按模块拓扑顺序执行（`A`，随后依次为 `B`、`D`、`C`） |
| `onDestroy` / `dispose`（Provider） | 在模块 `onStop` **之前**运行，以便正在排空的 Provider 仍可使用模块持有的连接池 |
| `onStop` / `onDestroy`（模块） | **串行**按模块逆向拓扑顺序执行（`C`、`D`、`B`，最后为 `A`） |

**执行保证。** 在当前 Provider 的构造函数所依赖的每一个 Provider 都完成 `onInit`
之前，当前 Provider 的 `onInit` 不会被调用。在关闭阶段，DI Provider 会在模块按
逆向依赖顺序执行 `onStop` 之前完成销毁，且模块钩子始终串行执行（绝不会与同级模块发生竞态）。

## 失败语义 {#failure-semantics}

- **`onInit` 或 `onStart` 中的失败** — 如果立即初始化的单例 Provider 在
  `Application.create()` 的 `eagerlyInitialize()` 期间于 `onInit` 中抛出异常，
  `Application.create()` 会立即拒绝；而在 `start()` 末尾由
  `container.initialize()` 统一触发的其余钩子则会捕获并记录错误，不会中止启动。
  模块或应用层 `onStart` 中的失败则会中止启动流程：已完成 `onStart` 的模块会按逆序
  通过各自的 `onStop` 回滚，容器随后被销毁，应用状态转为 `Failed`，并且 `start()`
  会以原始错误拒绝（模块级失败会附带模块名称及失败阶段的包装信息）。
- **`onStop` 中的失败** — 在优雅关闭期间（默认行为），模块 `onStop` 的失败会被记录到日志中，
  但关闭流程仍会继续，从而避免单个模块失败导致其他模块持有的资源无法释放。调用
  `app.stop({ graceful: false })`（且未设置 `force: true`）则会重新抛出模块 `onStop` 的错误。
- **`onDestroy` 中的失败** — 行为与优雅 `onStop` 相同。无论如何，分阶段关闭都设有硬性超时限制；
  参见[关闭](./shutdown.md)。

## 应用级生命周期钩子 {#application-level-lifecycle-hooks}

`IApplication` 接口还为临时钩子（不绑定到特定 Provider）提供了简洁的注册方法：

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

这些方法非常适合不属于任何单个模块的应用级初始化逻辑（例如绑定第三方 SDK）。

## 反模式 {#anti-patterns}

- **在生命周期钩子中使用轮询休眠循环。** 如果你发现自己写了
  `while (!this.ready) await sleep(100)`，说明你颠倒了依赖关系。
  应当把负责准备就绪状态的组件设为当前 Provider 的依赖，框架会自动为你排定执行顺序。
- **在 `onInit` 中访问跨 Provider 状态。** 在 `onInit` 期间读取另一个 Provider
  的状态属于未定义行为——另一个 Provider 可能尚未完成其自身的 `onInit`。
  如果确实需要处理跨 Provider 状态，请使用 `onStart`。
- **针对可重试的异常情况直接抛出错误。** 抛出错误会直接中止启动流程。
  如果数据库在启动时短暂不可用，你应当在 `onStart` 中采用退避策略进行重试
  （可使用 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 辅助函数），
  而不是让进程崩溃。
- **独立的关闭协调。** 当在 `Application` 之外运行工作进程时，请直接使用
  `@omnitron-dev/titan/lifecycle` 中的 `LifecycleController` —— 参见
  [优雅关闭](./shutdown.md#standalone-lifecycle-controller)。
- **遗漏 `onStop`。** 在 `onStart` 中打开的任何资源都必须在 `onStop` 中关闭。
  框架无法替你释放文件描述符、套接字或定时器句柄。
