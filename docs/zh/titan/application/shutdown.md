---
sidebar_position: 3
id: "zh/titan/application/shutdown"
slug: "/zh/docs/titan/application/shutdown"
title: "优雅关闭"
description: "具备强制退出保障的分阶段关闭机制。"
locale: "zh"
canonicalId: "titan/application/shutdown"
canonicalSha256: "e5834d4900fc2ccc"
---

# 优雅关闭 {#graceful-shutdown}

生产环境系统必须在以下三种情况下干净地关闭：

1. 编排器发送 `SIGTERM`（部署、缩容、重启）。
2. 运维人员按下 Ctrl-C（`SIGINT`）。
3. 进程管理器发出重载信号（`SIGHUP`）。

Titan 通过分阶段关闭协调器处理这三种情况，无论当前有多少在途工作，都能保证在 `gracefulShutdownTimeout` 期限内强制退出。

## 钩子驱动的关闭 {#hook-driven-shutdown}

对于大多数提供者，你无需直接注册关闭任务——只需在提供者上实现 `OnDestroy`（`onDestroy()` / `dispose()` / `@PreDestroy`），并在 `@Module` 类上实现 `onStop(app)`（或使用 `app.onStop(...)`）来执行模块级停止逻辑。（Nexus DI 会在 `@Injectable()` / `@Service()` 提供者上调用 `onDestroy()` / `dispose()`，而不是 `onStop()`；如果提供者同时定义了 `dispose()` 和 `onDestroy()`，则仅执行 `dispose()`。）

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

关闭协调器会先排空入站 Netron 工作，运行 `app.onStop()` 钩子和自定义关闭任务，按依赖逆序销毁 DI 提供者实例（`onDestroy` / `dispose`）并执行模块的 `onStop` / `onDestroy` 钩子，最后强制执行最终的强制退出保障。

## 触发关闭 {#triggering-shutdown}

| 触发源 | 效果 |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()` | 编程式调用；原因 = `ShutdownReason.Manual` |
| `SIGTERM` | 标准编排器停止；原因 = `SIGTERM` |
| `SIGINT` | Ctrl-C；原因 = `SIGINT` |
| `SIGHUP` | 重载；原因 = `SIGHUP` |
| 未捕获异常 | 原因 = `UncaughtException` |
| 未处理拒绝 | 原因 = `UnhandledRejection` |

原因（来自 `ShutdownReason` 枚举）：`Manual`、`SIGTERM`、`SIGINT`、`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` 选项 {#appstop-options}

`IShutdownOptions` 的结构为 `{ timeout?, drainTimeout?, force?, graceful?, signal? }`（设置 `TITAN_DRAIN_TIMEOUT_MS` 时，`drainTimeout` 默认取该值）：

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

直接调用 `app.stop()` 时，向关闭任务处理器和 `ShutdownComplete` 事件报告的原因始终为 `ShutdownReason.Manual`。其他原因变体（`SIGTERM`、`Maintenance` 等）来自调用内部 `shutdown(reason)` 入口的信号或编程路径，而非来自 `stop()` 上的 `reason` 字段。

当直接调用 `app.stop({ timeout })` 且传入有限正数 `timeout`，同时未设置 `force` 或设为 `false` 时，Titan 会计算一个单一的单调截止时间（`performance.now() + timeout`），并在所有优雅停止阶段中共享该剩余预算：包括入站 Netron 排空、逆序停止钩子（上限为 `Math.min(remaining, hook.timeout)`）、用户关闭任务、DI 实例销毁、模块 `onStop` 和 `onDestroy`、Netron 传输停止、清理处理器以及最终的日志刷新轮次。一旦控制权返回，系统便会立即检测同步事件循环阻塞是否耗尽了截止时间；容器销毁、模块拆卸、Netron 停止或清理期间发生的超时错误会直接抛出而不会被吞掉，后续的清理处理器也不会启动。传入 `force: true` 则会保留尽力而为的单步超时机制。信号驱动的关闭将继续使用 `gracefulShutdownTimeout`（默认 `30_000` 毫秒）。

## 排空 Netron 工作 {#draining-netron-work}

在拆卸提供者之前，入站闸门会以 `SHUTTING_DOWN` 拒绝新的调用、属性读写和 Netron 任务。已经准入的工作会继续保持计数，直到其结果或错误写入传输层为止。排空过程设有截止时间，无法承诺超出关闭时限的操作能够完成。

如果连接在此之前断开，等待中的调用方会收到带有数据包 ID 的 `TransportLostError`，而无需等待请求超时。响应丢失并不能说明变更是否已提交。Netron 不会自动重放该请求。请根据操作 ID 或状态进行对账，并且仅在应用定义的幂等性契约下进行重试。

停止 Netron 还会取消未完成的握手和重连定时器。长生命周期流和事件订阅归属于其原始连接，必须显式重新打开；如果消息必须跨连接持久化，请使用持久化日志或发件箱（outbox）。

## 自定义关闭任务 {#custom-shutdown-tasks}

对于不属于任何单个提供者的任务，可直接向应用注册：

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

`ShutdownPriority` 是一个数值枚举（数值越小越先执行）：
`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、`Last (100)`。

### 完成语义与截止时间 {#completion-and-deadlines}

返回拒绝状态的关闭处理器视为已完成。如果该任务为非关键任务，Titan 会记录其失败并继续执行清理。而截止时间已过的处理器可能仍在写入数据或使用依赖项。即使 `critical` 为 `false`，这种结果也属于未完成的关闭：后续任务和销毁阶段不会启动，且关闭流程将以 `LifecycleTimeoutError` 拒绝。独立控制器则会以非零退出码退出。失败的阶段不会发出 `phase-finish` 事件。

已准入的并行任务会在阶段预算内等待汇合。顺序任务则使用单调 `performance.now()` 计时直接分配剩余的阶段预算（受限于更短的任务自身超时时间）；如果在顺序任务开始前阶段预算已耗尽，`LifecycleController` 会发出不带 `taskName` 的 `phase-timeout` 事件并抛出 `LifecycleTimeoutError`，而超出任务时限的同步阻塞同样会在结算时上报。关键失败会保留其原因；多个失败会被聚合。Application 使用相同的控制器结果，无需第二个定时器，也不通过遥测事件进行推断。无论调用方使用的是独立控制器还是 Application 关闭任务，都将获得一致的完成契约。

截止时间无法终止任意 JavaScript 代码的执行，也无法撤回远程写入操作。嵌入式宿主必须将未完成的关闭视为失败，并避免复用或销毁未完成工作仍可能访问的资源。显式的强制停止策略与优雅完成相互独立。在没有接收方凭据或幂等性契约的情况下，切勿重试已超时的业务副作用。

## 独立 `LifecycleController`（`@omnitron-dev/titan/lifecycle`） {#standalone-lifecycle-controller}

未启动完整 Titan Application 的脚本和工作进程，可以直接从 `@omnitron-dev/titan/lifecycle` 使用同一个分阶段关闭协调器（`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`LifecycleControllerOptions`、`LifecyclePhase`、`LifecyclePhaseEvent`）：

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

在测试中使用 `setExitOverride(fn)`，可让 `LifecycleController` 上报退出码，而不是直接终止测试运行器进程。

## 强制退出保障 {#the-hard-exit-guarantee}

协调器会为整个关闭流程运行一个看门狗定时器：

```typescript
gracefulShutdownTimeout: 30_000  // default
```

如果定时器在关闭完成前触发，进程将以非零退出码退出。行为异常的处理器无法无限期挂起进程。

> **为什么这很重要。** 仅仅一个因连接处于半关闭状态而挂起的 `await db.disconnect()`，就可能死锁整个进程。在生产环境中，这意味着编排器的重启循环停滞、部署挂起、值班人员收到告警。相比之下，强制退出要好得多：强制退出是可恢复的，而无限期挂起则不然。

## 禁用自动绑定 {#disabling-auto-binding}

如果你将 Titan 嵌入到更大的 Node.js 进程中（如测试框架、其他框架或 Electron 渲染进程），请设置 `processHandlers: false`，使 Titan 不再绑定 `SIGTERM` / `SIGINT` / `SIGHUP` 或致命错误处理器（由你自己调用 `app.stop()`）。`disableGracefulShutdown: true` 是另一个独立选项：它仅跳过预置 Titan 的默认关闭任务（`flushLogs` 和 `StateSave`）。

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## 可观测性 {#observability}

关闭协调器通过 Application 事件总线发出以下事件：

| 事件 | 负载 |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart` | `{ reason, details }` |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }` |
| `ApplicationEvent.ShutdownComplete` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `{ reason, error }` |

分阶段耗时通过 `ApplicationEvent.LifecyclePhaseEvent`（包含 `phase`、`kind` 及耗时字段的 `LifecyclePhaseEvent`）流转，适合用于记录持续时间直方图。在生产环境中订阅该事件以记录关闭结果：

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## 反模式 {#anti-patterns}

- **在 `onStop`/`onDestroy` 之外执行长耗时工作。** 任何需要在关闭时清理的逻辑都应通过生命周期接口接入，而不是用 `setTimeout` 启动。
- **在关闭任务中捕获错误并继续执行。** 失败的任务应当正常报错失败（让协调器决定继续还是升级处理），而不是静默吞掉错误。协调器本身已经做好了故障隔离。
- **在关闭期间派生新的异步工作。** 框架无法等待你没有返回的 Promise。如果你在关闭期间通过 `setTimeout` 调度任务，它会在强制退出时被直接杀死。
- **长时间阻塞的同步代码。** 协调器只能对异步工作实施超时控制。一个耗时 30 秒的同步 CPU 循环是不会被中断的。
