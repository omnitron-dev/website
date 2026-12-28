---
sidebar_position: 3
id: "zh/titan/application/shutdown"
slug: "/zh/docs/titan/application/shutdown"
title: "优雅关闭"
description: "提供强制退出保障的分阶段关闭。"
locale: "zh"
canonicalId: "titan/application/shutdown"
canonicalSha256: "f99875d408b51cd2"
---

# 优雅关闭 {#graceful-shutdown}

生产系统必须在以下三种情况下干净利落地关闭：

1. 编排器发送 `SIGTERM`（部署、缩容、重启）。
2. 运维人员按下 Ctrl-C（`SIGINT`）。
3. 进程守护程序发出重载信号（`SIGHUP`）。

Titan 通过分阶段关闭协调器处理这三种情况，无论是否有在途工作，都能保证在 `gracefulShutdownTimeout` 内强制退出。

## 钩子驱动的关闭 {#hook-driven-shutdown}

对于大多数提供者，您不需要直接注册关闭任务——而是实现 `OnStop` 和/或 `OnDestroy`：

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

关闭协调器会按依赖逆序运行 `onStop`，随后按相同顺序运行 `onDestroy`，最后发出最终的强制退出保障。

## 触发关闭 {#triggering-shutdown}

| 触发源                     | 效果                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | 编程方式触发；原因 = `ShutdownReason.Manual`                |
| `SIGTERM`                  | 标准编排器停止信号；原因 = `SIGTERM`                        |
| `SIGINT`                   | Ctrl-C；原因 = `SIGINT`                                     |
| `SIGHUP`                   | 重载；原因 = `SIGHUP`                                       |
| 未捕获异常                 | 原因 = `UncaughtException`                                  |
| 未处理的拒绝               | 原因 = `UnhandledRejection`                                 |

关闭原因（来自 `ShutdownReason` 枚举）：`Manual`、`SIGTERM`、`SIGINT`、`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` 选项 {#appstop-options}

`IShutdownOptions` 的结构为 `{ timeout?, force?, graceful?, signal? }`：

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

直接调用 `app.stop()` 时，始终会向关闭任务处理器以及 `ShutdownComplete` 事件报告 `ShutdownReason.Manual`。其他原因变体（`SIGTERM`、`Maintenance` 等）来自调用内部 `shutdown(reason)` 入口的信号或编程路径，而不是来自 `stop()` 上的 `reason` 字段。

当直接调用 `app.stop({ timeout })` 并传入有限正数 `timeout`，且未设置 `force` 或设为 `false` 时，Titan 会计算一个单一的单调截止时间（`performance.now() + timeout`），并在每个优雅停止阶段之间共享这一剩余时间预算：入站 Netron 排空、逆序停止钩子（上限为 `Math.min(remaining, hook.timeout)`）、用户关闭任务、DI 实例销毁、模块 `onStop` 与 `onDestroy`、Netron 传输停止、清理处理器以及最后的日志刷新轮次。耗尽截止时间的同步事件循环阻塞会在控制权返回后立即被检测到；在容器销毁、模块拆卸、Netron 停止或清理期间发生的超时错误会直接向外抛出而不会被吞掉，且后续清理处理器不会再启动。传入 `force: true` 则保留尽力而为的按步骤超时控制。由信号驱动的关闭将继续使用 `gracefulShutdownTimeout`（默认为 `30_000` 毫秒）。

## 排空 Netron 工作 {#draining-netron-work}

在销毁提供者之前，入站闸门会以 `SHUTTING_DOWN` 拒绝新的调用、属性读写以及 Netron 任务。已准入的工作会持续计入计数，直到其结果或错误写入传输层为止。排空阶段设有截止时间；它无法保证超出关闭周期的操作能够完成。

如果连接先行断开，等待中的调用方将收到带有数据包 ID 的 `TransportLostError`，而不会继续等待请求超时。丢失响应并不会表明变更是否已经提交，Netron 也不会自动重放该请求。请通过操作 ID 或状态进行对账，并仅在应用定义的幂等性契约下进行重试。

停止 Netron 还会取消未完成的握手和重连定时器。长生命周期的流和事件订阅属于其原始连接，必须显式重新打开；当消息必须跨越该连接的生命周期而保留时，请使用持久化日志或发件箱。

## 自定义关闭任务 {#custom-shutdown-tasks}

对于不属于任何单一提供者的任务，可以直接向应用程序注册：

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

`ShutdownPriority` 是一个数值枚举（数值越小越先运行）：
`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、`Last (100)`。

### 完成状态与截止时间 {#completion-and-deadlines}

被拒绝的关闭处理器视为已经执行结束。如果该任务是非关键性的，Titan 会记录其失败并继续执行清理。而截止时间到期的处理器此时可能仍在写入数据或使用依赖项。即使 `critical` 为 `false`，这种结果仍属于未完成的关闭：后续任务和销毁阶段不会启动，关闭过程会以 `LifecycleTimeoutError` 拒绝。独立控制器会以非零退出码退出。失败的阶段不会发出 `phase-finish` 事件。

已准入的并行任务会在阶段时间预算内被等待汇合。顺序任务则使用单调的 `performance.now()` 计时直接接收剩余的阶段时间预算（上限为更短的任务超时时间）；如果阶段时间预算在顺序任务开始前就已耗尽，`LifecycleController` 会发出不带 `taskName` 的 `phase-timeout` 事件并抛出 `LifecycleTimeoutError`，同样，超出任务限制的同步阻塞也会在结算时上报。关键性失败会保留其原因；多个失败会被聚合。Application 使用相同的控制器结果，不会设置第二个定时器，也不会从遥测事件中进行推断。无论调用方使用独立控制器还是 Application 关闭任务，都会获得相同的完成契约。

截止时间无法终止任意 JavaScript 代码的执行，也无法撤回已经发出的远程写入。嵌入式宿主必须将未完成的关闭视为失败，并避免复用或销毁未完成工作可能仍在访问的资源。显式的强制停止策略与优雅完成是彼此独立的。在没有接收端凭证或幂等性契约的情况下，切勿重试已超时的业务副作用。

## 独立的 `LifecycleController`（`@omnitron-dev/titan/lifecycle`） {#standalone-lifecycle-controller}

未启动完整 Titan `Application` 的脚本和工作进程，可以直接从 `@omnitron-dev/titan/lifecycle` 使用同一个分阶段关闭协调器（`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`LifecycleControllerOptions`、`LifecyclePhase`、`LifecyclePhaseEvent`）：

```typescript
import {
  LifecycleController,
  LifecycleTimeoutError,
  bucketOf,
} from '@omnitron-dev/titan/lifecycle';

const lifecycle = new LifecycleController({
  bucketTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  onPhaseEvent: (ev) => {
    console.info(ev.phase, ev.kind);
  },
});

const drainPhase = bucketOf(20); // maps numeric priority to its LifecyclePhase bucket
lifecycle.register({
  id: 'drain-worker',
  name: `drain-worker (${drainPhase})`,
  priority: 20,
  handler: async () => {
    // flush buffers and close connections
  },
});

lifecycle.installSignalHandlers();

export async function stopWorker() {
  try {
    await lifecycle.shutdown('manual');
  } catch (err) {
    if (err instanceof LifecycleTimeoutError) throw err;
    throw err;
  }
}
```

在测试中使用 `setExitOverride(fn)`，使 `LifecycleController` 报告其退出码，而不是终止测试运行器进程。

## 强制退出保障 {#the-hard-exit-guarantee}

协调器会为整个关闭过程运行一个看门狗定时器：

```typescript
gracefulShutdownTimeout: 30_000  // default
```

如果定时器在关闭完成之前触发，进程将以非零退出码退出。行为异常的处理器无法无限期地拖住进程。

> **为何这一点至关重要。** 仅仅因为连接处于半关闭状态而挂起的单个 `await db.disconnect()`，就可能使整个进程发生死锁。在生产环境中，这意味着编排器的重启循环停滞、部署卡住、值班人员收到告警。强制退出要好得多：强制退出是可以恢复的，而无限期挂起则不然。

## 禁用自动绑定 {#disabling-auto-binding}

如果您将 Titan 嵌入到更大的 Node.js 进程中（例如测试框架、其他框架或 Electron 渲染进程），请设置 `disableGracefulShutdown: true`。Titan 将不会绑定信号处理器，您需要自行调用 `app.stop()`。

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## 可观测性 {#observability}

关闭协调器通过 Application 事件总线发出以下事件：

| 事件                                    | 载荷                                          |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

分阶段耗时通过 `ApplicationEvent.LifecyclePhaseEvent`（包含 `phase`、`kind` 和计时字段的 `LifecyclePhaseEvent`）传递，这也是耗时直方图数据的来源。在生产环境中订阅这些事件即可记录关闭结果：

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## 反模式 {#anti-patterns}

- **在 `onStop`/`onDestroy` 之外执行长耗时工作。** 任何需要在关闭时清理的逻辑都应通过生命周期接口接入，而不是使用 `setTimeout` 启动。
- **在关闭任务中捕获错误后继续执行。** 失败的任务应当直接失败（让协调器继续推进或上报升级），而不是静默吞掉异常。协调器已经对失败进行了隔离。
- **在关闭期间派生新的异步工作。** 框架无法等待您未返回的 Promise。如果您在关闭期间使用 `setTimeout` 启动某些任务，它们会在强制退出时被直接终止。
- **长时间阻塞的同步代码。** 协调器只能对异步工作实施超时控制。持续 30 秒的同步 CPU 循环不会被中断。
