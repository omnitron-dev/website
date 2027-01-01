---
sidebar_position: 3
id: "zh/titan/application/shutdown"
slug: "/zh/docs/titan/application/shutdown"
title: "优雅关闭"
description: "带强制退出保障的分阶段关闭机制。"
locale: "zh"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# 优雅关闭 {#graceful-shutdown}

生产系统必须在以下三种情况下干净地关闭：

1. 编排器发送 `SIGTERM`（部署、缩容、重启）。
2. 运维人员按下 Ctrl-C（`SIGINT`）。
3. 进程监控器发出重载信号（`SIGHUP`）。

Titan 通过分阶段关闭协调器处理这三种情况，无论当前是否有正在执行的工作，都能保证在 `gracefulShutdownTimeout` 时间内强制退出。

## 钩子驱动的关闭 {#hook-driven-shutdown}

对于大多数提供者，您无需直接注册关闭任务——只需在提供者上实现 `OnDestroy`（`onDestroy()` / `dispose()` / `@PreDestroy`），并在 `@Module` 类上实现 `onStop(app)`（或使用 `app.onStop(...)`）来执行模块级停止工作。（Nexus DI 会在 `@Injectable()` / `@Service()` 提供者上调用 `onDestroy()` / `dispose()`，而不是 `onStop()`；如果一个提供者同时定义了 `dispose()` 和 `onDestroy()`，则只会运行 `dispose()`。）

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

关闭协调器会排空入站 Netron 工作，运行 `app.onStop()` 钩子和自定义关闭任务，按依赖逆序销毁 DI 提供者实例（`onDestroy` / `dispose`）并运行模块的 `onStop` / `onDestroy` 钩子，最后执行最终的强制退出保障。

## 触发关闭 {#triggering-shutdown}

| 来源                       | 效果                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------ |
| `await app.stop()`         | 编程式调用；原因 = `ShutdownReason.Manual`                                           |
| `SIGTERM`                  | 标准编排器停止；原因 = `SIGTERM`                                                     |
| `SIGINT`                   | Ctrl-C；原因 = `SIGINT`                                                              |
| `SIGHUP`                   | 重载；在 `Application` 上原因为 `ShutdownReason.Reload`（独立的 `LifecycleController` 使用 `'SIGHUP'`） |
| 未捕获异常                 | 原因 = `UncaughtException`                                                           |
| 未处理的 Promise 拒绝      | 原因 = `UnhandledRejection`                                                          |

原因（来自 `ShutdownReason` 枚举）：`Manual`、`SIGTERM`、`SIGINT`、`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` 选项 {#appstop-options}

`IShutdownOptions` 的类型为 `{ timeout?, drainTimeout?, force?, graceful?, signal? }`（当设置时，`drainTimeout` 默认为 `TITAN_DRAIN_TIMEOUT_MS`）：

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

直接调用 `app.stop()` 始终会向关闭任务处理程序和 `ShutdownComplete` 事件报告 `ShutdownReason.Manual`。其他原因变体（`SIGTERM`、`Maintenance` 等）来自调用内部 `shutdown(reason)` 入口的信号或编程式路径，而非来自 `stop()` 上的 `reason` 字段。

当直接调用 `app.stop({ timeout })` 并传入有限正数 `timeout`，且未设置 `force` 或设为 `false` 时，Titan 会计算一个单一的单调截止时间（`performance.now() + timeout`），并在每一个优雅停止阶段之间共享该剩余预算：入站 Netron 排空、逆序停止钩子（上限为 `Math.min(remaining, hook.timeout)`）、用户关闭任务、DI 实例销毁、模块 `onStop` 与 `onDestroy`、Netron 传输停止、清理处理程序以及最后的日志刷盘轮次。耗尽截止时间的同步事件循环阻塞会在控制权返回时立即被检测到；容器销毁、模块拆卸、Netron 停止或清理过程中发生的截止时间错误会直接抛出而不是被吞掉，后续的清理处理程序也不会再启动。传入 `force: true` 则保留按步骤尽力而为的超时设置。信号驱动的关闭仍继续使用 `gracefulShutdownTimeout`（默认 `30_000` 毫秒）。

## 排空 Netron 工作 {#draining-netron-work}

在提供者拆卸之前，入站门控会以 `SHUTTING_DOWN` 拒绝新的调用、属性读写和 Netron 任务。已准入的工作会继续计数，直到其结果或错误写入传输层为止。排空设有截止时间；它无法保证超出关闭期限的操作能够完成。

如果连接在此之前断开，挂起的调用方会立即收到带有数据包 ID 的 `TransportLostError`，而无需等待请求超时。响应丢失并不能说明变更是否已提交。Netron 不会自动重放该请求。请根据操作 ID 或状态进行对账，并且仅在应用定义的幂等性契约下进行重试。

停止 Netron 还会取消未完成的握手和重连定时器。长生命周期的流和事件订阅属于其原始连接，必须显式重新打开；当消息必须跨该连接存活时，请使用持久化日志或发件箱。

## 自定义关闭任务 {#custom-shutdown-tasks}

对于不属于任何单个提供者的任务，可以直接向应用程序注册：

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

`ShutdownPriority` 是一个数值枚举（数值越小，越先运行）：`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、`Last (100)`。

### 完成状态与截止时间 {#completion-and-deadlines}

返回拒绝的关闭处理程序视为已结束。如果它是非关键的，Titan 会记录其失败并继续清理。而截止时间已到的处理程序可能仍在写入数据或使用依赖项。即使 `critical` 为 false，这种结果也属于未完成的关闭：后续任务和销毁阶段不会启动，关闭流程会以 `LifecycleTimeoutError` 拒绝。独立控制器会以非零退出码退出。失败的阶段不会发出 `phase-finish` 事件。

已准入的并行任务会在阶段预算内等待汇合。顺序任务则使用单调的 `performance.now()` 计时直接接收剩余的阶段预算（受限于任何更短的任务超时）；如果在顺序任务开始前阶段预算就已耗尽，`LifecycleController` 会发出不带 `taskName` 的 `phase-timeout` 事件并抛出 `LifecycleTimeoutError`，而超出任务限制的同步阻塞同样会在结算时报告。关键失败会保留其原因；多个失败会被聚合。Application 使用相同的控制器结果，无需第二个定时器或从遥测事件中进行推断。无论调用方使用的是独立控制器还是 Application 关闭任务，都会收到相同的完成契约。

截止时间无法终止任意 JavaScript 代码或撤回远程写入。嵌入式宿主必须将未完成的关闭视为失败，并避免复用或销毁未完成工作可能仍在访问的资源。显式的强制停止策略与优雅完成相互独立。在没有接收方凭据或幂等性契约的情况下，切勿重试已超时的业务副作用。

## 独立的 `LifecycleController`（`@omnitron-dev/titan/lifecycle`） {#standalone-lifecycle-controller}

未启动完整 Titan `Application` 的脚本和工作进程可以直接从 `@omnitron-dev/titan/lifecycle` 使用相同的分阶段关闭协调器（`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`LifecycleControllerOptions`、`LifecyclePhase`、`LifecyclePhaseEvent`）：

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

在测试中向 `new LifecycleController({ exitOverride: (code) => false })` 传入 `exitOverride: (code) => false`，这样 `LifecycleController` 会报告其退出码，而不会终止测试运行器进程。

### 预备任务门控（`PreparedWork`） {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` 还导出了 `PreparedWork` 和 `PreparedOperation`，用于在经过验证的服务代就绪之后才放行有副作用的后台工作（由 Omnitron 的 `activation: 'after-ready'` 进程钩子 `hooks.prepare(app, signal)` 使用）：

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

`PreparedWork.prepare(fn)` 会向 `fn` 提供一个 `AbortSignal`，校验返回的 `PreparedOperation`（`operationId`、`claim`、`activate`、`drain`），并在失败时自动排空。请在调用 `await work.activate()` 之前先调用 `await work.claim()`，以确保只有经过确认的服务代才能激活该操作（重复的 RPC 调用会合并到同一结果），并在提供者销毁之前调用 `await work.drain()`，以便已准备或活动中的工作在关闭期间干净地结算。

## 强制退出保障 {#the-hard-exit-guarantee}

协调器会为整个关闭过程运行一个看门狗定时器：

```typescript
gracefulShutdownTimeout: 30_000  // default
```

如果定时器在关闭完成之前触发，进程会以非零退出码退出。行为异常的处理程序无法让进程无限期保持存活。

> **为什么这很重要。** 仅仅一个因连接处于半关闭状态而挂起的 `await db.disconnect()` 就可能死锁整个进程。在生产环境中，这意味着编排器的重启循环停滞、部署挂起、值班人员收到告警。强制退出显然是更好的选择：强制退出是可以恢复的，而无限期挂起则无法恢复。

## 禁用自动绑定 {#disabling-auto-binding}

如果您将 Titan 嵌入到更大的 Node.js 进程中（测试框架、另一个框架、Electron 渲染进程），请设置 `processHandlers: false`，使 Titan 不再绑定 `SIGTERM` / `SIGINT` / `SIGHUP` 或致命错误处理程序（由您自己调用 `app.stop()`）。`disableGracefulShutdown: true` 则是独立的选项：它仅跳过注册 Titan 的三个默认关闭任务（优先级为 `ShutdownPriority.Last` 的 `flush-logs`、优先级为 `ShutdownPriority.High` 的 `close-connections` 和优先级为 `ShutdownPriority.VeryHigh` 的 `save-state`）。

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## 可观测性 {#observability}

关闭协调器通过 Application 事件总线发出以下事件：

| 事件                                    | 载荷                      |
| --------------------------------------- | ------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`     |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`         |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`     |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`       |

按阶段划分的耗时通过 `ApplicationEvent.LifecyclePhaseEvent`（一个包含 `phase`、`kind` 和计时字段的 `LifecyclePhaseEvent`）流出，这也是用于记录耗时直方图的事件。在生产环境中订阅它以记录关闭结果：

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

- **在 `onStop`/`onDestroy` 之外执行长耗时工作。** 任何需要在关闭时清理的内容都应通过生命周期接口接入，而不是使用 `setTimeout` 启动。
- **在关闭任务中捕获错误并继续执行。** 失败的任务应当失败（并让协调器继续处理或升级错误），而不是静默吞掉错误。协调器本身已经对失败进行了隔离。
- **在关闭期间派生新的异步工作。** 框架无法等待您未返回的 Promise。如果您在关闭期间对某个操作使用了 `setTimeout`，它将在强制退出时被直接终止。
- **长时间阻塞的同步代码。** 协调器只能对异步工作设置超时。持续 30 秒的同步 CPU 循环不会被中断。
