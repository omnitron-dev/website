---
sidebar_position: 3
id: "zh/titan/application/shutdown"
slug: "/zh/docs/titan/application/shutdown"
title: "优雅关闭"
description: "具备强制退出保障的分阶段关闭。"
locale: "zh"
canonicalId: "titan/application/shutdown"
canonicalSha256: "d0fad211651e770b"
---

# 优雅关闭 {#graceful-shutdown}

生产系统必须在以下三种情况下干净地关闭：

1. 编排器发送 `SIGTERM`（部署、缩容、重启）。
2. 运维人员按下 Ctrl-C（`SIGINT`）。
3. 进程守护器发送重载信号（`SIGHUP`）。

Titan 通过分阶段关闭协调器处理上述全部三种情况，无论当前是否有正在处理的任务，都能保证在 `gracefulShutdownTimeout` 期限内强制退出。

## 钩子驱动的关闭 {#hook-driven-shutdown}

对于大多数提供者，你无需直接注册关闭任务——只需在提供者上实现 `OnDestroy`（`onDestroy()` / `dispose()` / `@PreDestroy`），并在 `@Module` 类上实现 `onStop(app)`（或使用 `app.onStop(...)`）以执行模块级别的停止工作。（Nexus DI 会在 `@Injectable()` / `@Service()` 提供者上调用 `onDestroy()` / `dispose()`，而不是 `onStop()`；如果一个提供者同时定义了 `dispose()` 和 `onDestroy()`，则仅运行 `dispose()`。）

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

关闭协调器会先排空入站 Netron 工作负载，运行 `app.onStop()` 钩子和自定义关闭任务，按逆向依赖顺序销毁 DI 提供者实例（`onDestroy` / `dispose`）并运行模块的 `onStop` / `onDestroy` 钩子，最后执行最终的强制退出保障。

## 触发关闭 {#triggering-shutdown}

| 来源                       | 效果                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | 编程方式触发；reason = `ShutdownReason.Manual`              |
| `SIGTERM`                  | 标准编排器停止信号；reason = `SIGTERM`                      |
| `SIGINT`                   | Ctrl-C；reason = `SIGINT`                                   |
| `SIGHUP`                   | 重载；reason = `SIGHUP`                                     |
| 未捕获异常                 | reason = `UncaughtException`                                |
| 未处理的 Promise 拒绝      | reason = `UnhandledRejection`                               |

原因枚举值（来自 `ShutdownReason` 枚举）：`Manual`、`SIGTERM`、`SIGINT`、`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` 选项 {#appstop-options}

`IShutdownOptions` 的类型为 `{ timeout?, drainTimeout?, force?, graceful?, signal? }`（当设置了 `TITAN_DRAIN_TIMEOUT_MS` 时，`drainTimeout` 默认使用该环境变量的值）：

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

直接调用 `app.stop()` 始终会向关闭任务处理器和 `ShutdownComplete` 事件报告 `ShutdownReason.Manual`。其余原因变体（`SIGTERM`、`Maintenance` 等）来自调用内部 `shutdown(reason)` 入口的信号或编程式路径，而非来自 `stop()` 上的 `reason` 字段。

当直接调用 `app.stop({ timeout })` 且传入有限正数 `timeout`、同时 `force` 未设置或为 `false` 时，Titan 会计算一个单调递增的截止时间（`performance.now() + timeout`），并在每一个优雅停止阶段共享剩余预算：入站 Netron 排空、逆序停止钩子（上限为 `Math.min(remaining, hook.timeout)`）、用户关闭任务、DI 实例销毁、模块 `onStop` 与 `onDestroy`、Netron 传输停止、清理处理器以及最终的日志刷新轮次。一旦控制权返回，系统就会立即检测耗尽截止时间的同步事件循环阻塞；容器销毁、模块卸载、Netron 停止或清理过程中出现的超时错误会直接向外抛出，而不会被吞掉，后续的清理处理器也不会再启动。传入 `force: true` 则会保留尽力而为的单步超时机制。由信号驱动的关闭仍继续使用 `gracefulShutdownTimeout`（默认为 `30_000` ms）。

## 排空 Netron 工作负载 {#draining-netron-work}

在销毁提供者之前，入站门控会以 `SHUTTING_DOWN` 拒绝新的调用、属性读写以及 Netron 任务。已接收并进入处理的工作负载会保持计数，直到其结果或错误写入传输层为止。排空阶段设有截止时间；它无法保证超出关闭时限的操作能够完成。

如果连接在此之前断开，挂起的调用方会收到携带数据包 ID 的 `TransportLostError`，而无需等待请求超时。响应丢失并不会表明变更是否已提交，Netron 也不会自动重放该请求。请根据操作 ID 或状态进行对账，并仅在应用层定义的幂等性契约下进行重试。

停止 Netron 还会取消尚未完成的握手以及重连定时器。长生命周期的流和事件订阅归属于其原始连接，必须显式重新打开；当消息必须在该连接断开后依然保留时，请使用持久化日志或发件箱。

## 自定义关闭任务 {#custom-shutdown-tasks}

对于不属于任何单一提供者的任务，可以直接向应用注册：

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

`ShutdownPriority` 是一个数值枚举（数值越小越先运行）：`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、`Last (100)`。

### 完成与截止时间 {#completion-and-deadlines}

发生拒绝的关闭处理器视为已结束。如果它是非关键任务，Titan 会记录其失败并继续执行清理。而截止时间到期的处理器可能仍在执行写入操作或使用依赖项。即使 `critical` 为 `false`，该结果仍属于未完成关闭：后续任务与销毁阶段将不再启动，且本次关闭会以 `LifecycleTimeoutError` 拒绝。独立控制器会以非零退出码退出。失败的阶段不会发出 `phase-finish` 事件。

已准入的并行任务会在阶段预算内进行汇合等待。串行任务会使用单调的 `performance.now()` 计时直接获得剩余阶段预算（若任务本身设置了更短的超时则取其较小值）；如果在某个串行任务开始之前阶段预算就已耗尽，`LifecycleController` 会发出不带 `taskName` 的 `phase-timeout` 事件并抛出 `LifecycleTimeoutError`，而超出任务限制的同步阻塞同样会在结算时被报告。关键任务的失败会保留其原始原因；多个失败会被聚合。Application 直接使用同一个控制器的结果，不会额外创建第二个定时器，也不会从遥测事件中进行推断。无论调用方使用独立控制器还是 Application 关闭任务，都会收到相同的完成契约。

截止时间无法终止任意 JavaScript 代码的运行，也无法撤回已发出的远程写入。嵌入式宿主必须将未完成关闭视为失败，并避免复用或销毁未完成工作负载仍可能访问的资源。显式的强制停止策略与优雅完成相互独立。在没有接收端确认证据或幂等性契约的情况下，切勿重试已超时的业务副作用。

## 独立 `LifecycleController`（`@omnitron-dev/titan/lifecycle`） {#standalone-lifecycle-controller}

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

在测试中可使用 `setExitOverride(fn)`，使 `LifecycleController` 报告其退出码，而不是终止测试运行器进程。

### 预备工作门控（`PreparedWork`） {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` 还导出了 `PreparedWork` 和 `PreparedOperation`，用于将带有副作用的后台工作置于已验证的服务代际就绪状态门控之后（由 Omnitron 的 `activation: 'after-ready'` 进程钩子 `hooks.prepare(app, signal)` 使用）：

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)` 会向 `fn` 传入一个 `AbortSignal`，校验返回的 `PreparedOperation`（`operationId`、`claim`、`activate`、`drain`），并在失败时自动执行排空。请先调用 `await work.claim()`，再调用 `await work.activate()`，从而确保只有经过确认的服务代际才会激活该操作（重复的 RPC 调用会合并到同一个结果）；并在提供者销毁之前调用 `await work.drain()`，使已预备或活跃中的工作在关闭期间平稳结算。

## 强制退出保障 {#the-hard-exit-guarantee}

协调器会为整个关闭过程运行一个看门狗定时器：

```typescript
gracefulShutdownTimeout: 30_000  // default
```

如果定时器在关闭完成前触发，进程将以非零退出码退出。行为异常的处理器无法让进程无限期保持存活。

> **为什么这很重要。** 仅仅因为连接处于半关闭状态而挂起的单个 `await db.disconnect()`，就可能让整个进程死锁。在生产环境中，这意味着编排器的重启循环停滞、部署卡死、值班人员被告警呼叫。强制退出严格优于无限期挂起：强制退出是可以恢复的，而无限期挂起则不能。

## 禁用自动绑定 {#disabling-auto-binding}

如果你将 Titan 嵌入到更大的 Node.js 进程中（测试框架、其他框架、Electron 渲染进程），请设置 `processHandlers: false`，使 Titan 不再绑定 `SIGTERM` / `SIGINT` / `SIGHUP` 或致命错误处理器（由你自行调用 `app.stop()`）。`disableGracefulShutdown: true` 则是另一项独立配置：它仅会跳过预置 Titan 的默认关闭任务（`flushLogs` 和 `StateSave`）。

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## 可观测性 {#observability}

关闭协调器会通过 Application 事件总线发出以下事件：

| 事件                                    | 载荷                                          |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

各阶段的耗时通过 `ApplicationEvent.LifecyclePhaseEvent`（包含 `phase`、`kind` 及计时字段的 `LifecyclePhaseEvent`）流转，耗时直方图应在此处采集。可在生产环境中订阅这些事件以记录关闭结果：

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

- **在 `onStop`/`onDestroy` 之外执行长生命周期工作。** 任何需要在关闭时清理的逻辑都应通过生命周期接口接入，而不是用 `setTimeout` 启动。
- **在关闭任务中捕获错误并继续。** 失败的任务应当抛出失败（由协调器继续推进或升级处理），而不是静默吞掉错误。协调器本身已经对失败做了隔离。
- **在关闭期间派生新的异步工作。** 框架无法等待你未返回的 Promise。如果你在关闭期间通过 `setTimeout` 启动了某些任务，它们会在强制退出时被直接终止。
- **长时间阻塞的同步代码。** 协调器只能对异步工作设置超时。持续 30 秒的同步 CPU 循环不会被中断。
