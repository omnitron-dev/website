---
sidebar_position: 5
id: "zh/titan/application/events"
slug: "/zh/docs/titan/application/events"
title: "应用事件"
description: "框架事件总线——会触发哪些事件、应订阅什么，以及应忽略什么。"
locale: "zh"
canonicalId: "titan/application/events"
canonicalSha256: "eef849f0b9763539"
---

# 应用事件 {#application-events}

内核通过 `Application` 事件总线发出一组类型化的事件。当你需要观测框架行为或对运行时进行埋点监控时，可以订阅这些事件。

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit('user.created', { id, email });   // user events too
```

`on` 接收类型化的 `ApplicationEvent` 枚举值（或用于自定义事件的字符串）。处理器接收 `(data, meta?)` 参数，其中 `meta` 携带事件元数据。处理器的返回值会被忽略。

## 框架触发的事件 {#framework-emitted-events}

| 枚举 | 字符串值 | 载荷（由内核发出） |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting` | `'starting'` | _(无)_ |
| `ApplicationEvent.Started` | `'started'` | _(无)_ |
| `ApplicationEvent.Stopping` | `'stopping'` | _(无)_ |
| `ApplicationEvent.Stopped` | `'stopped'` | _(无)_ |
| `ApplicationEvent.Error` | `'error'` | 原始 `Error`（或来自总线的 `{ error }`） |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'` | `{ module }` |
| `ApplicationEvent.ModuleStarted` | `'module:started'` | `{ module }` |
| `ApplicationEvent.ModuleStopped` | `'module:stopped'` | `{ module }` |
| `ApplicationEvent.ConfigChanged` | `'config:changed'` | `{ config }`（全量重新配置）或 `{ key, value }`（`setConfig`） |
| `ApplicationEvent.HealthCheck` | `'health:check'` | _(保留；内核自身不会触发)_ |
| `ApplicationEvent.Signal` | `'signal'` | `{ signal }` |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }`（或 `{ error, recovered: true }`） |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }` |
| `ApplicationEvent.StateSave` | `'state:save'` | _(无)_ |
| `ApplicationEvent.ShutdownStart` | `'shutdown:start'` | `{ reason, details }` |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `'shutdown:error'` | `{ reason, error }` |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }` |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'` | `LifecyclePhaseEvent`（`{ phase, kind, taskName?, error?, … }`） |
| `ApplicationEvent.ProcessExit` | `'process:exit'` | `{ code }` |
| `ApplicationEvent.Custom` | `'custom'` | 取决于发送方 |

完整枚举作为 `ApplicationEvent` 从 `@omnitron-dev/titan/application` 或根导出入口导出。

## 类型化处理器 {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

数据类型即为内核针对该事件实际发出的数据结构；具体的字段形态可能会在次版本之间发生变化，因此读取深层字段的处理器应采取防御性写法（使用可选链）。

## 自定义事件 {#custom-events}

模块可以发出并订阅自己的事件。事件名称为自由格式的字符串；载荷类型由发送方决定。

```typescript
app.emit('user.created', { id, email });

app.on('user.created', (data) => { /* … */ });
```

请谨慎使用。对于服务之间的领域事件，建议优先使用 [`titan-events`](../modules/events) 模块——它提供 Schema 校验、定时投递以及结构化的处理器组合能力。应用事件总线仅用于*框架级别*的信号传递和临时性的轻量通知，而不应用于业务工作流。

## 常见订阅场景 {#common-subscriptions}

### 启动耗时 {#boot-timing}

`Started` 不携带载荷——可在其触发瞬间读取 `app.uptime`（自启动以来的毫秒数）：

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.histogram('app.boot.ms').observe(app.uptime);
});
```

### 崩溃信号 {#crash-signals}

`Error` 会传递原始 `Error`（进程内事件总线可能会将其包装为 `{ error }`——请做好防御性处理）：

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

### 关闭记录 {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## 事件顺序保证 {#event-ordering-guarantees}

- 同一阶段的框架事件按依赖顺序触发（与生命周期钩子本身的顺序一致）。
- 在处理器内部发出的事件会被放入队列，在当前处理器返回后执行。
- `emit` **不会**等待（await）处理器完成。若需要同步协调，请改用生命周期钩子。

## 反模式 {#anti-patterns}

- **在处理器中修改应用状态。** 处理器仅作为观察者。如果你发现自己在处理器中启动或停止提供者（provider），你真正需要的可能是生命周期钩子。
- **在处理器中执行耗时异步操作。** 事件总线不会等待处理器执行完成。执行繁重任务的 `async` 处理器虽然会运行，但事件总线不会因此推迟后续事件。对于耗时任务，请使用定时任务并在处理器中触发它。
- **将用户事件当作消息传输通道。** 应用事件总线仅在进程内运行，不提供任何投递保证。对于跨进程事件，请使用基于 Redis 的 `titan-events` 或通知模块。

[定义模块](../modules-system/defining-modules.md) 说明了应在何处注册发出和处理事件的提供者。
