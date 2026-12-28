---
sidebar_position: 4
id: "zh/titan/configuration/hot-reload"
slug: "/zh/docs/titan/configuration/hot-reload"
title: "配置热重载"
description: "无需重启即可更改配置——适用场景、实现方式以及注意事项。"
locale: "zh"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "3d55795078fd0cd0"
---

# 配置热重载 {#configuration-hot-reload}

`ConfigWatcherService` 会监听文件配置源的变化。当检测到变更时，它会触发 `ConfigService.reload()`，重新加载**所有**配置源，按需根据模式（schema）重新进行校验，并通知通过 `ConfigService.onChange()` 注册的订阅者。

该模型在设计上有意保持简洁，在基于它构建功能之前，了解其核心机制大有裨益：

- 订阅方式为 `onChange(listener)` 回调——应用总线上**没有** `config:changed` 事件。
- 监听器使用 Node 的 `fs.watch`；**没有**轮询或防抖选项。
- 文件变更会重新加载并重新校验**整个**配置，且只触发**一次**事件——不会对单个叶子键进行差异对比。

本页其余部分将详细介绍上述每一项机制，并附上 [`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.42/packages/titan/src/modules/config) 中的源码参考。

## 何时适合使用热重载 {#when-hot-reload-is-the-right-tool}

它可以省去重启周期，适用于以下场景：

- **特性开关（Feature flags）。** 无需重新部署即可切换功能状态。
- **限流阈值。** 在发生故障时收紧或放宽限制。
- **日志级别。** 调高至 `debug` 以排查线上问题。
- **缓存 TTL。** 在不使现有缓存失效的情况下调整过期时间。

它**不适用**于以下场景：

- **数据库连接字符串。** 无法在不中断正在进行的请求的情况下替换活跃的连接池。
- **服务标识。** 在运行途中重命名 `users@1.0.0` 会导致所有已连接的客户端中断。
- **模式（Schema）变更。** 框架要求配置模式在启动到关闭期间保持稳定。

对于上述“不适用”的场景，请直接重启进程。

## 启用方式 {#enabling}

文件监听是**按需启用（opt-in）**的。可通过 `watchForChanges` 开启：

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

省略该选项（或将其设为 `false`）即可禁用监听。在 `onInit` 阶段，仅当 `watchForChanges` 为真值且存在监听器服务时，`ConfigService` 才会挂载监听器；监听器的变更处理程序会负责调用 `reload()`（监听器连接逻辑位于 `ConfigService.initialize`，处理函数为 `ConfigService.handleConfigChange`）。只有 `file` 类型的配置源会被监听——`ConfigWatcherService` 会筛选出 `type === 'file'` 的配置源并忽略其余类型（参见 `ConfigWatcherService.watch`）。

## 订阅配置变更 {#subscribing-to-changes}

使用 `ConfigService.onChange()` 注册监听器。它会将监听器添加到内部的 `Set` 中，并返回一个用于移除该监听器的取消订阅函数（参见 `ConfigService.onChange`）——请务必在 `onDestroy` 中调用该函数，以避免内存泄漏。应用总线上**没有** `config:changed` 事件；回调函数是唯一的订阅途径。

```typescript
@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  constructor(private readonly config: ConfigService) {}

  async onInit() {
    this.applyTtl(this.config.get<number>('cache.ttlMs'));

    this.unsubscribe = this.config.onChange((event) => {
      // A file reload emits a single whole-config event
      // (event.path === ''); re-read the key you care about.
      this.applyTtl(this.config.get<number>('cache.ttlMs'));
    });
  }

  async onDestroy() {
    this.unsubscribe?.();
  }

  private applyTtl(ms: number) {
    this.cache.setDefaultTtl(ms);
  }
}
```

监听器会接收一个 `IConfigChangeEvent` 对象：

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## 事件触发内容 {#what-gets-emitted}

文件变更会触发一次完整的 `reload()`，它只发送**一个**事件，其中 `path: ''`、`source: 'reload'`，且 `oldValue` / `newValue` 分别保存变更前后的整个配置对象——它**不会**按单个叶子键进行差异对比并分别触发事件（参见 `ConfigService.reload`）。另一种触发路径是通过代码调用 `config.set(path, value)`：它会针对该 `path` 发送一个精确的事件，其中 `source: 'runtime'`，并携带该路径下的旧值与新值（参见 `ConfigService.set`）。

因此，在 `onChange` 处理函数中，请根据 `event.source`（或 `event.path === ''`）进行分支判断，并直接从 `ConfigService` 重新读取你所关心的具体配置键，而不要指望文件重载事件会提供按键拆分的载荷。

## 重载时的校验 {#validation-on-reload}

仅当设置了 `validateOnStartup` 且存在模式（schema）时，`reload()` 才会重新执行校验（参见 `ConfigService` 中的 `validateOnStartup`）。在这种情况下，未通过校验的重载会被**拒绝**——`reload()` 会恢复先前的配置并抛出异常，从而使运行中的应用继续保留上一次已知的有效值（参见 `ConfigService.reload` 的校验分支）。重载由监听器的变更处理函数（`handleConfigChange`）触发，该函数在 `try/catch` 块中 `await` 调用 `reload()`，并在失败时记录日志而不会向外传播异常（参见 `ConfigService.handleConfigChange`）。

这意味着配置文件中的拼写错误不会导致正在运行的应用崩溃。你只需在日志中查看错误并修复文件，下一次变更便会正常生效。

> 注意：如果**未**启用 `validateOnStartup`，重载会无条件切换为新配置。如果你希望拒绝错误的配置重载，请启用 `validateOnStartup`。

## 原子性 {#atomicity}

`reload()` 会重新加载并合并*整个配置*，执行校验，随后以原子方式切换为新结果。不存在部分键已更新而部分键尚未更新的中间状态。切换完成后，系统会触发单次全量配置的 `onChange` 事件。

## 监听机制 {#watch-mechanism}

监听器会解析每个文件配置源的路径并对其打开一个 Node 的 `fs.watch`，同时对已监听的路径进行去重（参见 `ConfigWatcherService.watch`）。当接收到 `eventType` 为 `'change'` 的 `fs.watch` 事件时，它会回调 `ConfigService` 执行重载。该机制没有轮询间隔或防抖选项——变更事件会直接触发重载，因此短时间内的连续高频写入可能会导致多次重载。`unwatch()` 会关闭所有 `FSWatcher` 并清空已追踪的集合（参见 `ConfigWatcherService.unwatch`）；`ConfigService` 会在 `onStop` 和 `onDestroy` 时调用该方法。在 `fs.watch` 不可靠的文件系统（例如某些 NFS 挂载点）上，建议改用变更时重启的部署策略或 `remote` 配置源。

## 多 Pod 部署注意事项 {#multi-pod-considerations}

热重载**仅在文件被修改的那个 Pod 上**更新配置。在多 Pod 部署环境中：

- 使用能够向所有 Pod 推送配置的工具（例如 Kubernetes ConfigMap 配合 Pod 重启，或使用支持轮询的远程配置源）。
- 或者在配置变更时重启所有 Pod——这样虽然失去了热重载的便利，但能确保跨 Pod 的一致性。

`remote` 配置源类型（实验性）正是为向所有 Pod 分发配置的场景而设计的，它会定期轮询中心服务器。

## 反模式 {#anti-patterns}

- **将 `onChange` 回调当作事务来处理。** 如果处理函数在执行中途失败，就会留下不一致的状态。请确保处理函数具备幂等性。
- **每次收到重载事件就重启连接池。** 即使你关心的配置键并未变化，文件重载也会触发全量配置事件。在执行操作前，请先将读取到的新值与当前值进行比对。
- **可变单例在热路径（hot path）中频繁读取配置。** 应在 `onInit` 时读取一次，并在 `onChange` 中更新。每次调用都去读取配置会持续产生查找开销。
- **忘记取消订阅。** `onChange` 会返回一个清理函数；请务必在 `onDestroy` 中调用它。

→ 返回[配置概览](./overview.md)。
