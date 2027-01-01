---
sidebar_position: 4
id: "zh/titan/configuration/hot-reload"
slug: "/zh/docs/titan/configuration/hot-reload"
title: "配置热重载"
description: "无需重启即可修改配置——适用场景、使用方法与注意事项。"
locale: "zh"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "0a1bbe0116359ef5"
---

# 配置热重载 {#configuration-hot-reload}

`ConfigWatcherService` 负责监听文件来源的变更。发生变更时，它会触发 `ConfigService.reload()`，从而重新加载**所有**来源、按需根据 schema 重新校验，并通知通过 `ConfigService.onChange()` 注册的订阅者。

该模型故意设计得十分简洁，在基于它构建功能之前，了解其工作方式会很有帮助：

- 订阅方式为 `onChange(listener)` 回调——`ConfigService` 重载会通知 `onChange()`，而**不会**在应用总线上发出 `ApplicationEvent.ConfigChanged`（`ApplicationEvent.ConfigChanged` 仅由 `app.configure()` / `app.setConfig()` 发出）。
- 监听器使用 Node 的 `fs.watch`；**没有**轮询或防抖选项。
- 文件变更会重新加载并重新校验**整个**配置，然后触发**一次**事件——不存在按叶子键进行的差异比对。

本页其余部分将逐一详细介绍这些机制，并附带指向 [`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.45/packages/titan/src/modules/config) 的源码参考。

## 何时适合使用热重载 {#when-hot-reload-is-the-right-tool}

它可以省去一次重启周期，适用于：

- **功能开关。** 无需重新部署即可切换功能。
- **限流阈值。** 在故障期间收紧或放宽限制。
- **日志级别。** 临时调高至 `debug` 以排查线上问题。
- **缓存 TTL。** 在不使缓存失效的情况下调整过期时间。

它**不适合**用于：

- **数据库连接字符串。** 无法在不中断进行中调用的情况下替换正在运行的连接池。
- **服务标识。** 在运行途中重命名 `users@1.0.0` 会导致所有已连接的客户端中断。
- **Schema 变更。** 框架期望 schema 在启动到关闭期间保持稳定。

对于上述“不适合”的场景，请重启进程。

## 启用方式 {#enabling}

文件监听默认需要**显式启用**。通过 `watchForChanges` 开启：

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

省略该配置（或设为 `false`）即可禁用监听。在 `onInit` 阶段，只有当 `watchForChanges` 为真值且存在监听器服务时，`ConfigService` 才会挂载监听器；负责调用 `reload()` 的正是监听器的变更处理器（参见 `ConfigService.onInit` 中的监听器接线逻辑以及 `ConfigService.handleConfigChange`）。只有 `file` 类型的来源会被监听——`ConfigWatcherService` 会将来源列表过滤为 `type === 'file'`，并忽略其余类型（`ConfigWatcherService.watch`）。

## 订阅变更 {#subscribing-to-changes}

使用 `ConfigService.onChange()` 注册监听器。它会将监听器添加到内部的 `Set` 中，并返回一个用于移除该监听器的取消订阅函数（`ConfigService.onChange`）——请在 `onDestroy` 中调用它以避免内存泄漏。`ConfigService` 不会发出 `ApplicationEvent.ConfigChanged`，因此 `onChange()` 是接收文件重载和 `config.set()` 更新的订阅途径。

```typescript
import { Inject } from '@omnitron-dev/titan';
import { CONFIG_SERVICE_TOKEN, type ConfigService } from '@omnitron-dev/titan/module/config';

@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  // ConfigModule registers ConfigService under CONFIG_SERVICE_TOKEN (not by class token)
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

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

监听器会接收一个 `IConfigChangeEvent`：

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## 触发的事件内容 {#what-gets-emitted}

文件变更会触发一次完整的 `reload()`，继而发出**单个**事件，其中 `path: ''`、`source: 'reload'`，且 `oldValue` / `newValue` 分别持有完整的旧配置对象与新配置对象——它**不会**按叶子键进行差异比对并逐一触发事件（参见 `ConfigService.reload`）。另一种触发路径是编程式调用 `config.set(path, value)`：它会针对该 `path` 发出一个精确的事件，其中 `source: 'runtime'`，并携带该路径下的旧值与新值（`ConfigService.set`）。

因此，在 `onChange` 处理器内部，请根据 `event.source`（或 `event.path === ''`）进行分支判断，并直接从 `ConfigService` 重新读取你关心的具体配置键，而不要依赖文件重载事件提供按字段拆分的变更载荷。

## 重载时的校验 {#validation-on-reload}

仅当设置了 `validateOnStartup` 且存在 schema 时，`reload()` 才会重新执行校验（参见 `ConfigService` 中的 `validateOnStartup`）。在此情况下，未通过校验的重载会被**拒绝**——`reload()` 会恢复先前的配置并抛出异常，从而使运行中的应用保留最后一次已知有效的配置值（参见 `ConfigService.reload` 的校验分支）。重载由监听器的变更处理器（`handleConfigChange`）触发，它会在 `try/catch` 块中 `await` `reload()` 的执行，并在失败时记录错误日志而非向外传播异常（`ConfigService.handleConfigChange`）。

这意味着配置文件中的拼写错误不会导致运行中的应用崩溃。你会在日志中看到错误信息，修复文件后，下一次变更就会生效。

> 注意：如果**未**启用 `validateOnStartup`，重载会无条件切换为新配置。如果希望拒绝无效的重载配置，请启用 `validateOnStartup`。

## 原子性 {#atomicity}

`reload()` 会重新加载并合并*整个配置*，执行校验，随后以原子方式切换为新结果。不存在部分键已更新而另一部分未更新的中间状态。切换完成后，会触发一次包含完整配置的 `onChange` 事件。

## 监听机制 {#watch-mechanism}

监听器会解析每个文件来源的路径，并对其开启一个 Node `fs.watch`，同时对已监听的路径进行去重（`ConfigWatcherService.watch`）。它会响应 `eventType` 为 `'change'` 的 `fs.watch` 事件，并回调 `ConfigService` 执行重载。这里没有轮询间隔或防抖选项——变更事件会直接触发重载，因此短时间内的连续写入可能会触发多次重载。`unwatch()` 会关闭每一个 `FSWatcher` 并清空已追踪的集合（`ConfigWatcherService.unwatch`）；`ConfigService` 会在 `onStop` 和 `onDestroy` 中调用它。在 `fs.watch` 不可靠的文件系统（例如某些 NFS 挂载）上，建议改用变更时重启的部署方式或使用 `remote` 来源。

## 多 Pod 部署注意事项 {#multi-pod-considerations}

热重载**仅会在文件被修改的那个 Pod 上**更新配置。对于多 Pod 部署：

- 使用能够推送至所有 Pod 的配置工具（例如 K8s ConfigMap + Pod 重启），或者将 `remote` 来源与显式的定时调用或 Webhook 触发的 `config.reload()` 结合使用。
- 或者在配置变更时重启 Pod——这样虽然失去了热重载的便利性，但能获得跨 Pod 的配置一致性。

请注意，`remote` 来源类型仅在每次 `load()` / `reload()` 时拉取一次数据（它**不会**自动轮询，且 `ConfigWatcherService` 会忽略非 `file` 来源）。

## 反模式 {#anti-patterns}

- **将 `onChange` 回调当作事务处理。** 如果处理器执行到一半失败，状态就会处于不一致状态。请确保处理器具有幂等性。
- **在每次重载事件时重启连接池。** 即使你关心的键并未变化，文件重载也会触发整个配置的事件。执行操作前，请先将读取到的值与当前值进行比较。
- **可变单例在热路径中读取配置。** 应在 `onInit` 时读取一次，并在 `onChange` 中更新。每次调用都读取配置会持续产生查询开销。
- **忘记取消订阅。** `onChange` 会返回一个清理函数；请务必在 `onDestroy` 中调用它。

→ 返回[配置概览](./overview.md)。
