---
sidebar_position: 3
id: "zh/titan/application/shutdown"
slug: "/zh/docs/titan/application/shutdown"
title: "优雅关闭"
description: "提供强制退出保障的分阶段关闭机制。"
locale: "zh"
canonicalId: "titan/application/shutdown"
canonicalSha256: "62ecab78fe7b508c"
---

# 优雅关闭 {#graceful-shutdown}

生产系统必须在以下三种情况下实现干净关闭：

1. 编排器发送 `SIGTERM`（部署、缩容、重启）。
2. 运维人员按下 Ctrl-C（`SIGINT`）。
3. 进程守护程序发出重载信号（`SIGHUP`）。

Titan 通过分阶段关闭协调器处理上述所有三种情况，无论当前是否存在进行中的任务，都能保证在 `gracefulShutdownTimeout` 时间内强制退出。

## 钩子驱动的关闭 {#hook-driven-shutdown}

对于大多数提供者，您无需直接注册关闭任务——只需实现 `OnStop` 和/或 `OnDestroy` 即可：

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

关闭协调器会按依赖逆序运行 `onStop`，随后按相同顺序运行 `onDestroy`，最后发出强制退出保障。

## 触发关闭 {#triggering-shutdown}

| 来源 | 效果 |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()` | 编程式调用；reason = `ShutdownReason.Manual` |
| `SIGTERM` | 标准编排器停止；reason = `SIGTERM` |
| `SIGINT` | Ctrl-C；reason = `SIGINT` |
| `SIGHUP` | 重载；reason = `SIGHUP` |
| 未捕获异常 | reason = `UncaughtException` |
| 未处理的 Promise 拒绝 | reason = `UnhandledRejection` |

原因枚举值（来自 `ShutdownReason` 枚举）：`Manual`、`SIGTERM`、`SIGINT`、`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` 选项 {#appstop-options}

`IShutdownOptions` 为 `{ timeout?, force?, graceful?, signal? }`：

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

直接调用 `app.stop()` 始终会向关闭任务处理器和 `ShutdownComplete` 事件报告 `ShutdownReason.Manual`。其他原因变体（`SIGTERM`、`Maintenance` 等）来自调用内部 `shutdown(reason)` 入口的信号或编程路径，而非来自 `stop()` 上的 `reason` 字段。

当直接调用 `app.stop({ timeout })` 且传入有限正数 `timeout`、同时 `force` 未设置或为 `false` 时，Titan 会计算一个单一的单调截止时间（`performance.now() + timeout`），并在每个优雅停止阶段之间共享该剩余时间预算：入站 Netron 排空、逆序停止钩子（上限为 `Math.min(remaining, hook.timeout)`）、用户关闭任务、DI 实例销毁、模块 `onStop` 和 `onDestroy`、Netron 传输停止、清理处理器以及最后的日志刷新轮次。耗尽截止时间的同步事件循环阻塞会在控制权返回时立即被检测到；在容器销毁、模块拆卸、Netron 停止或清理期间发生的截止时间错误会直接抛出而不会被吞掉，且后续清理处理器不会启动。传入 `force: true` 会保留按步骤尽力执行的超时策略。由信号驱动的关闭将继续使用 `gracefulShutdownTimeout`（默认为 `30_000` 毫秒）。

## 排空 Netron 任务 {#draining-netron-work}

在拆卸提供者之前，入站闸门会以 `SHUTTING_DOWN` 拒绝新的调用、属性读写以及 Netron 任务。已准入的任务会保持计数，直到其结果或错误写入传输层。排空阶段存在截止时间；它无法保证超出关闭时限的操作能够完成。

如果连接先行断开，待处理的调用方会收到带有数据包 ID 的 `TransportLostError`，而无需等待请求超时。响应丢失并不能说明变更是否已提交，Netron 也不会自动重放该请求。请通过操作 ID 或状态进行对账，并仅在应用定义的幂等契约下进行重试。

停止 Netron 还会取消未完成的握手和重连定时器。长生命周期流和事件订阅归属于其原始连接，必须显式重新打开；如果消息必须在该连接断开后依然保留，请使用持久化日志（durable journal）或发件箱（outbox）。

## 自定义关闭任务 {#custom-shutdown-tasks}

对于不属于任何单一提供者的任务，可以直接将其注册到应用中：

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

`ShutdownPriority` 是一个数值枚举（值越小越先执行）：`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、`Last (100)`。

### 完成与截止时间 {#completion-and-deadlines}

发生 reject 的关闭处理器视为已完成。如果它不是关键任务，Titan 会记录其失败并继续清理。而截止时间已到期的处理器可能仍在执行写入或使用依赖项。即便 `critical` 为 `false`，该结果也属于不完整关闭：后续任务和销毁阶段不会启动，且关闭流程会以 `LifecycleTimeoutError` 拒绝。独立控制器会以非零退出码退出。失败的阶段不会触发 `phase-finish`。

已准入的并行任务会在阶段预算内等待汇合。顺序任务则使用单调 `performance.now()` 计时直接获取剩余的阶段预算（受限于更短的任务超时时间）；如果在顺序任务开始前阶段预算已耗尽，`LifecycleController` 会触发不带 `taskName` 的 `phase-timeout` 并抛出 `LifecycleTimeoutError`，而超出任务时限的同步阻塞同样会在任务结束时上报。关键失败会保留其原始原因；多个失败会被聚合。Application 使用相同的控制器结果，不会设置第二个定时器，也不会从遥测事件进行推断。无论调用方使用的是独立控制器还是 Application 关闭任务，都会获得相同的完成契约。

截止时间无法强行终止任意 JavaScript 执行，也无法撤回远程写入。嵌入式宿主必须将不完整关闭视为失败，并避免复用或释放未完成任务仍可能访问的资源。显式的强制停止策略独立于优雅完成机制。在没有接收端凭证或幂等契约的情况下，请勿重试已超时的业务副作用。

## 强制退出保障 {#the-hard-exit-guarantee}

协调器会为整个关闭流程运行一个看门狗定时器：

```typescript
gracefulShutdownTimeout: 30_000  // default
```

如果该定时器在关闭完成前触发，进程将以非零退出码退出。行为异常的处理器无法使进程永远保持存活。

> **为什么这很重要。** 仅仅一个因连接处于半关闭状态而挂起的 `await db.disconnect()` 就可能导致整个进程死锁。在生产环境中，这意味着编排器的重启循环停滞、部署卡死、值班人员收到告警。强制退出显然是更优的选择：强制退出可以恢复，而无限期挂起则不能。

## 禁用自动绑定 {#disabling-auto-binding}

如果您将 Titan 嵌入到更大的 Node.js 进程中（例如测试框架、其他框架或 Electron 渲染进程），请设置 `disableGracefulShutdown: true`。Titan 将不会绑定信号处理器，由您自行调用 `app.stop()`。

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## 可观测性 {#observability}

关闭协调器通过 Application 事件总线发出以下事件：

| 事件 | 载荷 |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart` | `{ reason, details }` |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }` |
| `ApplicationEvent.ShutdownComplete` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `{ reason, error }` |

各阶段的耗时通过 `ApplicationEvent.LifecyclePhaseEvent`（一个包含 `phase`、`kind` 及计时字段的 `LifecyclePhaseEvent`）传递，这也是耗时直方图数据应采集的来源。可在生产环境中订阅这些事件以记录关闭结果：

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## 反模式 {#anti-patterns}

- **在 `onStop`/`onDestroy` 之外执行耗时操作。** 任何需要在关闭时清理的工作都应通过生命周期接口接入，而不是使用 `setTimeout` 启动。
- **在关闭任务中捕获错误并继续执行。** 失败的任务应当直接抛出失败（由协调器决定继续后续流程或升级处理），而不是静默吞掉异常。协调器本身已经对失败进行了隔离。
- **在关闭过程中派生新的异步工作。** 框架无法等待您未返回的 Promise。如果在关闭期间通过 `setTimeout` 启动任务，它将在强制退出时被直接终止。
- **长时间阻塞的同步代码。** 协调器只能对异步工作施加超时控制。耗时 30 秒的同步 CPU 循环不会被中断。
