---
sidebar_position: 5
id: "zh/titan/application/events"
slug: "/zh/docs/titan/application/events"
title: "应用事件"
description: "框架事件总线——触发哪些事件、应当订阅什么以及应当忽略什么。"
locale: "zh"
canonicalId: "titan/application/events"
canonicalSha256: "62090be699f21db4"
---

# 应用事件 {#application-events}

内核通过 `Application` 事件总线发出一组强类型事件。当你需要观察框架行为或对运行时进行插桩监控时，可以订阅这些事件。

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`、`once` 和 `off` 的参数类型限定为 `ApplicationEvent` 枚举值（而 `emit` 和 `emitAsync` 接受 `ApplicationEvent | string`）。处理函数接收 `(data, meta?)` 作为参数，其中 `meta` 携带事件元数据。处理函数的返回值会被忽略。

## 框架发出的事件 {#framework-emitted-events}

| 枚举值 | 字符串值 | 载荷（由内核发出） |
| ------ | -------- | ------------------ |
| `ApplicationEvent.Starting` | `'starting'` | _(无)_ |
| `ApplicationEvent.Started` | `'started'` | _(无)_ |
| `ApplicationEvent.Stopping` | `'stopping'` | _(无)_ |
| `ApplicationEvent.Stopped` | `'stopped'` | _(无)_ |
| `ApplicationEvent.Error` | `'error'` | 原始 `Error` 对象（或来自总线的 `{ error }`） |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'` | `{ module }` |
| `ApplicationEvent.ModuleStarted` | `'module:started'` | `{ module }` |
| `ApplicationEvent.ModuleStopped` | `'module:stopped'` | `{ module }` |
| `ApplicationEvent.ConfigChanged` | `'config:changed'` | `{ config }`（全量重新配置）或 `{ key, value }`（`setConfig`） |
| `ApplicationEvent.HealthCheck` | `'health:check'` | _(保留；内核本身不发出该事件)_ |
| `ApplicationEvent.Signal` | `'signal'` | `{ signal }` |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }`（或 `{ error, recovered: true }`） |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }`（对于已恢复的可恢复操作性拒绝，则为 `{ reason, promise, recovered: true }`） |
| `ApplicationEvent.StateSave` | `'state:save'` | _(无)_ |
| `ApplicationEvent.ShutdownStart` | `'shutdown:start'` | `{ reason, details }` |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `'shutdown:error'` | `{ reason, error }` |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }` |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'` | `LifecyclePhaseEvent`（`{ phase, kind, taskName?, error?, … }`） |
| `ApplicationEvent.ProcessExit` | `'process:exit'` | `{ code }` |
| `ApplicationEvent.Custom` | `'custom'` | 取决于发送方 |

完整枚举以 `ApplicationEvent` 的名称从 `@omnitron-dev/titan/application` 或根导出入口（root barrel）导出。

## 类型化处理函数 {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

其中的数据类型即内核针对该事件实际发出的数据结构；具体字段结构可能会在次版本之间发生变化，因此读取深层字段的处理函数应采取防御性编程（使用可选链）。

## 自定义事件 {#custom-events}

模块可以在 `ApplicationEvent.Custom` 上发出自定义载荷（或者在订阅时将自定义字符串事件名断言为 `ApplicationEvent`，因为 `on` / `once` / `off` 将其参数类型限制为 `ApplicationEvent`，而 `emit` / `emitAsync` 接受 `ApplicationEvent | string`）：

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

请谨慎使用。对于服务之间的领域事件，建议优先使用 [`titan-events`](../modules/events) 模块——它提供了模式校验、定时投递和结构化的处理函数组合能力。应用事件总线仅用于*框架级*信号传递和临时的轻量级通知，不适合用于业务工作流。

## 常见订阅模式 {#common-subscriptions}

### 启动耗时统计 {#boot-timing}

`Started` 不携带载荷——可在事件触发时读取 `app.uptime`（自启动以来的毫秒数）：

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### 崩溃信号 {#crash-signals}

`Error` 会传递原始 `Error` 对象（进程内事件总线可能会将其包装为 `{ error }`——请做好防御性处理）：

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### 配置变更审计 {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### 停机记录 {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## 事件顺序保证 {#event-ordering-guarantees}

- 同一阶段的框架事件按依赖顺序触发（与生命周期钩子本身相同）。
- 在处理函数内部发出的事件会以**同步且可重入**的方式分派（没有内部队列——嵌套事件的监听器会在 `emit()` 返回到外层处理函数之前立即执行）。
- `emit` **不会**等待（await）处理函数完成。如需同步协调，请改用生命周期钩子。

## 反模式 {#anti-patterns}

- **在处理函数中修改应用状态。** 处理函数本质上是观察者。如果你发现自己在处理函数中启动或停止提供者（provider），那你真正需要的可能是生命周期钩子。
- **在处理函数中执行长耗时异步任务。** 事件总线不会等待处理函数。执行繁重任务的 `async` 处理函数虽然会被运行，但事件总线不会因此推迟后续事件。对于长耗时任务，请使用定时任务并在处理函数中触发它。
- **将用户事件当作消息传输通道。** 应用事件总线仅限于进程内，不提供投递保障。对于跨进程事件，请使用基于 Redis 的 `titan-events` 或通知模块。

[定义模块](../modules-system/defining-modules.md) 说明了应在何处注册用于发出和处理事件的提供者。
