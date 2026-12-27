---
sidebar_position: 3
id: "zh/titan/application/shutdown"
slug: "/zh/docs/titan/application/shutdown"
title: "优雅关闭"
description: "具备强制退出保障的分阶段关闭机制。"
locale: "zh"
canonicalId: "titan/application/shutdown"
canonicalSha256: "822c61fd9223dc66"
---

# 优雅关闭 {#graceful-shutdown}

生产系统必须在以下三种情况下干净地关闭：

1. 编排器发送 `SIGTERM`（部署、缩容、重启）。
2. 运维人员按下 Ctrl-C（`SIGINT`）。
3. 进程守护程序发出重载信号（`SIGHUP`）。

Titan 通过分阶段关闭协调器处理这三种情况，无论当前是否有正在执行的工作，都能确保在 `gracefulShutdownTimeout` 时间内强制退出。

## 钩子驱动的关闭 {#hook-driven-shutdown}

对于大多数提供者，您无需直接注册关闭任务——只需实现 `OnStop` 和/或 `OnDestroy` 即可：

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

关闭协调器会按逆向依赖顺序运行 `onStop`，再以相同顺序运行 `onDestroy`，最后执行最终的强制退出保障。

## 触发关闭 {#triggering-shutdown}

| 来源 | 效果 |
| --- | --- |
| `await app.stop()` | 编程式调用；原因为 `ShutdownReason.Manual` |
| `SIGTERM` | 标准编排器停止；原因为 `SIGTERM` |
| `SIGINT` | Ctrl-C；原因为 `SIGINT` |
| `SIGHUP` | 重载；原因为 `SIGHUP` |
| 未捕获的异常 | 原因为 `UncaughtException` |
| 未处理的 Promise 拒绝 | 原因为 `UnhandledRejection` |

原因（来自 `ShutdownReason` 枚举）：`Manual`、`SIGTERM`、`SIGINT`、`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` 选项 {#appstop-options}

`IShutdownOptions` 的类型为 `{ timeout?, force?, graceful?, signal? }`：

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

直接调用 `app.stop()` 始终会向关闭任务处理程序和 `ShutdownComplete` 事件报告 `ShutdownReason.Manual`。各种原因变体（`SIGTERM`、`Maintenance` 等）来自调用内部 `shutdown(reason)` 入口的信号或编程路径，而不是来自 `stop()` 上的 `reason` 字段。

## 排空 Netron 工作 {#draining-netron-work}

在销毁提供者之前，入站门控会以 `SHUTTING_DOWN` 拒绝新的调用、属性读写以及 Netron 任务。已接收的工作会持续计入，直到其结果或错误写入传输层为止。排空阶段设有截止时间；无法保证生命周期超过关闭过程的操作能够完成。

如果连接先行断开，待处理的调用方会收到带有数据包 ID 的 `TransportLostError`，而不会等待请求超时。丢失响应并不会表明变更操作是否已提交。Netron 不会自动重放该操作。请根据操作 ID 或状态进行对账，并仅在应用定义的幂等性契约下进行重试。

停止 Netron 还会取消未完成的握手以及重连定时器。长生命周期的流和事件订阅归属于其原始连接，必须显式重新打开；如果消息必须跨越该连接存活，请使用持久化日志或发件箱（outbox）。

## 自定义关闭任务 {#custom-shutdown-tasks}

对于不属于任何单一提供者的任务，请直接向应用程序注册：

```typescript
import { ShutdownPriority } from '@omnitron-dev/titan';

app.registerShutdownTask({
  id:       'audit.flush',
  name:     'Flush audit log',
  priority: ShutdownPriority.High,
  timeout:  5_000,
  handler:  async () => {
    await auditClient.flush();
  },
});

// Later, if you no longer want this task:
app.unregisterShutdownTask('audit.flush');
```

`ShutdownPriority` 是一个数值枚举（数值越小越先执行）：`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、`Last (100)`。

### 完成与截止时间 {#completion-and-deadlines}

被拒绝（reject）的关闭处理程序表示已经结束。如果它是非关键任务，Titan 会记录其失败并继续执行清理。而截止时间已到的处理程序可能仍在写入数据或使用依赖项。即使 `critical` 为 false，这种结果也属于未完成的关闭：后续任务和销毁阶段不会启动，且关闭流程会以 `LifecycleTimeoutError` 拒绝。独立控制器会以非零退出码退出。失败的阶段不会触发 `phase-finish` 事件。

已接收的并行任务会在阶段时间预算内进行汇合等待（join）。关键任务失败会保留其原因；多个失败会被聚合。Application 使用相同的控制器结果，不会设置第二个定时器，也不会从遥测事件中进行推断。无论调用方使用独立控制器还是 Application 关闭任务，都会获得相同的完成契约。

截止时间无法终止任意 JavaScript 代码的运行，也无法撤回远程写入。嵌入式宿主必须将未完成的关闭视为失败，并避免复用或销毁未完成的工作可能仍在访问的资源。显式的强制停止策略与优雅完成相互独立。在没有接收方确认依据或幂等性契约的情况下，请勿重试已超时的业务副作用。

## 强制退出保障 {#the-hard-exit-guarantee}

协调器会为整个关闭过程运行一个看门狗定时器：

```typescript
gracefulShutdownTimeout: 30_000  // default
```

如果该定时器在关闭完成前触发，进程将以非零退出码退出。行为异常的处理程序无法永久阻塞进程退出。

> **为什么这很重要。** 单个 `await db.disconnect()` 若因半关闭连接而挂起，就可能使整个进程发生死锁。在生产环境中，这意味着编排器的重启循环停滞、部署挂起、值班人员收到告警。强制退出显然是更好的选择：强制退出是可以恢复的，而无限期挂起则不然。

## 禁用自动绑定 {#disabling-auto-binding}

如果您将 Titan 嵌入到更大的 Node.js 进程中（例如测试框架、其他框架或 Electron 渲染进程），请设置 `disableGracefulShutdown: true`。此时 Titan 不会绑定信号处理程序，您需要自行调用 `app.stop()`。

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## 可观测性 {#observability}

关闭协调器通过 Application 事件总线发出以下事件：

| 事件 | 载荷 |
| --- | --- |
| `ApplicationEvent.ShutdownStart` | `{ reason, details }` |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }` |
| `ApplicationEvent.ShutdownComplete` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `{ reason, error }` |

各阶段的耗时通过 `ApplicationEvent.LifecyclePhaseEvent`（包含 `phase`、`kind` 及时间字段的 `LifecyclePhaseEvent`）流转，耗时直方图数据也正源于此。在生产环境中可订阅这些事件以记录关闭结果：

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## 反模式 {#anti-patterns}

- **在 `onStop`/`onDestroy` 之外执行长耗时工作。** 任何需要在关闭时清理的操作都应通过生命周期接口接入，而不是使用 `setTimeout` 启动。
- **在关闭任务中捕获错误并继续执行。** 失败的任务应当按失败处理（交由协调器继续推进或上报升级），而不是静默吞掉错误。协调器本身已经对失败进行了隔离。
- **在关闭过程中派生新的异步工作。** 框架无法等待您未返回的 Promise。如果您在关闭期间使用 `setTimeout` 调度操作，它会在强制退出时被直接终止。
- **长时间阻塞的同步代码。** 协调器只能对异步工作实施超时控制。一个耗时 30 秒的同步 CPU 循环是不会被中断的。
