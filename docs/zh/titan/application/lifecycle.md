---
sidebar_position: 2
id: "zh/titan/application/lifecycle"
slug: "/zh/docs/titan/application/lifecycle"
title: "生命周期"
description: "OnInit、OnStart、OnStop、OnDestroy——各自的触发时机、执行顺序以及适用场景。"
locale: "zh"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "b5ea167e2bb3a0c1"
---

# 生命周期 {#lifecycle}

容器中的每个提供者都可以选择参与应用生命周期。框架提供四个带有类型化契约的钩子接口，并按依赖顺序依次触发。

## 四个钩子 {#the-four-hooks}

| 接口          | 方法              | 触发时机                                                         |
| ------------- | ----------------- | ---------------------------------------------------------------- |
| `OnInit`      | `onInit()`        | 容器解析完提供者之后；`onStart` 之前                             |
| `OnStart`     | `onStart()`       | 所有 `onInit` 完成之后；应用进入运行状态时                       |
| `OnStop`      | `onStop()`        | 执行 `app.stop()` 时；按依赖的**逆序**执行                       |
| `OnDestroy`   | `onDestroy()`     | 最终清理阶段；在 `onStop` 之后                                   |

下图展示了各钩子阶段在公开的 `ApplicationState` 状态轴（`created → starting → started → stopping → stopped`，外加 `failed`）上的位置。`onInit` 运行在 `starting` 转换期间（主要在预加载初始化阶段——参见[引导启动](./bootstrap.md)）：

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

按需实现即可。没有任何钩子的提供者完全没有问题——它会正常构造并投入使用，只是不会运行任何生命周期代码。

## 何时使用哪一个 {#when-to-use-which}

- **`onInit`** — 用于生成*构造函数消费者*所依赖状态的工作。例如缓存预热、Schema 校验、解码器预编译。它会在任何依赖你的服务完成*自身*的 `onInit` 之前运行。
- **`onStart`** — 用于打开外部资源或启动后台活动的工作。例如数据库连接池、Redis 客户端、定时任务注册、文件监听器。
- **`onStop`** — 关闭在 `onStart` 中打开的资源。排空进行中的任务。取消定时器。
- **`onDestroy`** — 最终清理工作。刷新缓冲区。将最终状态写入磁盘。**不要在此阶段启动新的工作。**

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

这四个方法都可以是 `async` 的。框架会逐一等待（await）它们完成。其方法签名均为 `() => void | Promise<void>`。

## 装饰器标记的钩子 {#decorator-marked-hooks}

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

`@PostConstruct` 等价于 `OnInit.onInit()`；`@PreDestroy` 等价于 `OnDestroy.onDestroy()`。对于 `OnStart` 和 `OnStop`，请使用接口形式实现——框架刻意没有提供对应的装饰器（因为启动/停止边界在语义上截然不同，使用接口可以明确地表达这一选择）。

## 依赖顺序保证 {#dependency-order-guarantees}

假设存在以下依赖关系：

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

其生命周期执行顺序为：

| 阶段        | 顺序                                                           |
| ----------- | -------------------------------------------------------------- |
| `onInit`    | 先 `A`，然后 `B` 和 `D` 并行，最后 `C`                         |
| `onStart`   | 与 `onInit` 相同                                               |
| `onStop`    | 先 `C`，然后 `B` 和 `D` 并行，最后 `A`                         |
| `onDestroy` | 逆序执行；分阶段协调——参见[关闭](./shutdown.md)                |

**执行保证。** 在你构造函数所依赖的每一个提供者都完成 `onInit` 之前，你的 `onInit` 不会被调用。在你构造函数所依赖的任何提供者的 `onStop` 被调用之前，你的 `onStop` 会先行被调用。

## 失败语义 {#failure-semantics}

- **`onInit` 或 `onStart` 中发生失败** — 启动过程将被中止。已经完成 `onStart` 的模块会按逆序通过各自的 `onStop` 进行回滚，随后容器被销毁，应用状态转为 `Failed`，并且 `start()` 会以原始错误作为原因 reject（模块级失败会附加模块名称以及发生失败的阶段信息）。
- **`onStop` 中发生失败** — 关闭流程会继续进行。框架会记录该失败，并附带出错提供者的名称，随后继续执行下一个提供者的 `onStop`。单个 `onStop` 的失败不应导致其他提供者持有的资源滞留无法释放。
- **`onDestroy` 中发生失败** — 行为与 `onStop` 相同。无论如何，分阶段关闭都设有硬性超时限制；参见[关闭](./shutdown.md)。

## 应用级生命周期钩子 {#application-level-lifecycle-hooks}

`IApplication` 接口还暴露了用于注册临时钩子（不绑定到特定提供者）的简洁方法：

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

这些方法适用于不属于任何单个模块的应用级初始化设置（例如绑定第三方 SDK）。

## 反模式 {#anti-patterns}

- **在生命周期钩子中使用休眠轮询。** 如果你发现自己写出了 `while (!this.ready) await sleep(100)`，说明你把依赖关系弄反了。应该将产生就绪状态的组件作为当前提供者的依赖项，框架会自动为你编排顺序。
- **在 `onInit` 中读取跨提供者状态。** 在 `onInit` 期间读取其他提供者的状态属于未定义行为——另一个提供者可能尚未完成它自己的 `onInit`。如果确实需要访问跨提供者状态，请改用 `onStart`。
- **对可重试条件直接抛出异常。** 抛出异常会直接中止整个启动过程。如果数据库在启动瞬间短暂不可用，你应当在 `onStart` 中使用退避重试（可使用 `utils/backoff` 中的 `computeBackoff` 辅助函数），而不是让进程崩溃。
- **忘记实现 `onStop`。** 凡是在 `onStart` 中打开的资源，都必须在 `onStop` 中关闭。框架无法替你释放文件描述符、套接字或定时器句柄。
