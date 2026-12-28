---
sidebar_position: 2
id: "zh/titan/application/lifecycle"
slug: "/zh/docs/titan/application/lifecycle"
title: "生命周期"
description: "OnInit、OnStart、OnStop、OnDestroy —— 各自的触发时机、执行顺序以及适用逻辑。"
locale: "zh"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "c0e808edbfef529f"
---

# 生命周期 {#lifecycle}

容器中的每个提供者（provider）都可以选择参与应用生命周期。系统提供四个按依赖顺序触发的钩子接口，并具备强类型契约。

## 四个钩子 {#the-four-hooks}

| 接口          | 方法              | 触发时机                                                                |
| ------------- | ----------------- | ----------------------------------------------------------------------- |
| `OnInit`      | `onInit()`        | 容器解析该提供者之后、`onStart` 之前                                    |
| `OnStart`     | `onStart()`       | 所有 `onInit` 完成后；应用进入运行状态时                                |
| `OnStop`      | `onStop()`        | `app.stop()` 执行时；按**逆向**依赖顺序                                 |
| `OnDestroy`   | `onDestroy()`     | 最终清理阶段；在 `onStop` 之后                                          |

下方图表展示了各个钩子阶段与公开 `ApplicationState` 状态轴（`created → starting → started → stopping → stopped`，外加 `failed`）的对应关系。`onInit` 在 `starting` 转换期间运行（主要在急切初始化阶段——参见[引导流程](./bootstrap.md)）：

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

你只需实现实际需要的钩子即可。没有实现任何钩子的提供者也是完全合法的——它会被正常构造和使用，只是不会执行任何生命周期代码。

## 各钩子的使用时机 {#when-to-use-which}

- **`onInit`** —— 负责产出供*依赖你构造函数的消费者*使用的状态。例如缓存预热、Schema 校验、解码器预编译。它会在任何依赖你的服务完成*其自身的* `onInit` 之前运行。
- **`onStart`** —— 负责打开外部资源或启动后台活动。例如数据库连接池、Redis 客户端、定时任务注册、文件监听器。
- **`onStop`** —— 关闭在 `onStart` 中打开的资源。排空正在进行的工作。取消定时器。
- **`onDestroy`** —— 最终清理。刷新缓冲区。将最终状态写入磁盘。**切勿在此处启动新的工作。**

## 钩子签名 {#hook-signatures}

```typescript
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService
  implements OnInit, OnStart, OnStop, OnDestroy
{
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onStart(): Promise<void> {
    await this.db.connect();
  }

  async onStop(): Promise<void> {
    await this.db.disconnect();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}
```

这四个方法都可以是 `async` 方法，框架会对它们逐一 `await`。其函数签名均为 `() => void | Promise<void>`。

## 装饰器标记的钩子 {#decorator-marked-hooks}

与 `OnInit` 和 `OnDestroy` 等效的装饰器分别是 `@PostConstruct` 和 `@PreDestroy`：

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

`@PostConstruct` 等效于 `OnInit.onInit()`；`@PreDestroy` 等效于 `OnDestroy.onDestroy()`。对于 `OnStart` 和 `OnStop`，请直接实现接口形式——它们没有等效的装饰器，这是刻意设计的（启动/停止边界在语义上具有明确区分，接口形式能强制体现这一选择）。

## 依赖顺序保证 {#dependency-order-guarantees}

假设存在如下依赖关系：

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

其生命周期执行顺序为：

| 阶段        | 执行顺序                                                       |
| ----------- | -------------------------------------------------------------- |
| `onInit`    | 先 `A`，然后并行执行 `B` 和 `D`，最后 `C`                      |
| `onStart`   | 与 `onInit` 相同                                               |
| `onStop`    | 先 `C`，然后并行执行 `B` 和 `D`，最后 `A`                      |
| `onDestroy` | 逆序执行；分阶段协调——参见[关闭流程](./shutdown.md)            |

**保证。** 在你构造函数所依赖的每一个提供者都完成 `onInit` 之前，你的 `onInit` 不会被调用。在你构造函数所依赖的任何提供者被调用 `onStop` 之前，你的 `onStop` 会先行被调用。

## 失败语义 {#failure-semantics}

- **`onInit` 或 `onStart` 失败** —— 启动会被中止。已经完成 `onStart` 的模块会按逆序通过其 `onStop` 进行回滚，容器将被释放，应用状态转换为 `Failed`，并且 `start()` 会以原始错误 reject（模块失败会被包装上模块名称以及失败的阶段）。
- **`onStop` 失败** —— 关闭流程会继续。失败信息会连同出错提供者的名称一起记录到日志中；接着运行下一个提供者的 `onStop`。单个 `onStop` 的失败不应导致其他提供者持有的资源滞留未释放。
- **`onDestroy` 失败** —— 与 `onStop` 相同。无论如何，分阶段关闭都设有硬性超时限制；参见[关闭流程](./shutdown.md)。

## 应用级生命周期钩子 {#application-level-lifecycle-hooks}

`IApplication` 接口还暴露了用于注册临时钩子（不绑定到特定提供者）的简洁方法：

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

这些方法适用于不属于任何单一模块的应用级配置（例如绑定第三方 SDK）。

## 反模式 {#anti-patterns}

- **在生命周期钩子中使用休眠循环。** 如果你发现自己写了类似 `while (!this.ready) await sleep(100)` 的代码，说明你把依赖关系弄反了。应当让负责产生就绪状态的组件成为当前提供者的依赖项，框架会自动为你安排好执行顺序。
- **在 `onInit` 中访问跨提供者状态。** 在 `onInit` 期间读取另一个提供者的状态属于未定义行为——另一个提供者此时可能尚未完成它自己的 `onInit`。如果确实需要跨提供者状态，请改在 `onStart` 中处理。
- **对可重试条件直接抛出异常。** 抛出错误会直接中止启动过程。如果数据库在启动时暂时不可用，你应当让 `onStart` 配合退避策略进行重试（可使用 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 辅助函数），而不是让进程崩溃。
- **独立的关闭协调。** 当在 `Application` 之外运行工作进程时，请直接使用 `@omnitron-dev/titan/lifecycle` 中的 `LifecycleController`——参见[优雅关闭](./shutdown.md#standalone-lifecycle-controller)。
- **忘记实现 `onStop`。** 凡是在 `onStart` 中打开的资源，都必须在 `onStop` 中关闭。框架无法替你释放文件描述符、套接字或定时器句柄。
