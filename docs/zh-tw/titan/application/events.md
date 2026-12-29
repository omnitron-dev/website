---
sidebar_position: 5
id: "zh-tw/titan/application/events"
slug: "/zh-tw/docs/titan/application/events"
title: "應用程式事件"
description: "框架事件匯流排 — 會觸發哪些事件、該訂閱什麼，以及該忽略什麼。"
locale: "zh-tw"
canonicalId: "titan/application/events"
canonicalSha256: "d561ccfb09d44367"
---

# 應用程式事件 {#application-events}

核心會透過 `Application` 事件匯流排發出一組具型別的事件。當您需要觀察框架行為或為執行時期加入監測插樁時，可以訂閱這些事件。

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`、`once` 與 `off` 的型別限定為 `ApplicationEvent` 列舉值（而 `emit` 與 `emitAsync` 則接受 `ApplicationEvent | string`）。處理器會接收 `(data, meta?)`，其中 `meta` 帶有事件中繼資料。處理器的回傳值會被忽略。

## 框架發出的事件 {#framework-emitted-events}

| 列舉值 | 字串值 | 酬載（由核心發出） |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting` | `'starting'` | _(無)_ |
| `ApplicationEvent.Started` | `'started'` | _(無)_ |
| `ApplicationEvent.Stopping` | `'stopping'` | _(無)_ |
| `ApplicationEvent.Stopped` | `'stopped'` | _(無)_ |
| `ApplicationEvent.Error` | `'error'` | 原始 `Error`（或來自事件匯流排的 `{ error }`） |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'` | `{ module }` |
| `ApplicationEvent.ModuleStarted` | `'module:started'` | `{ module }` |
| `ApplicationEvent.ModuleStopped` | `'module:stopped'` | `{ module }` |
| `ApplicationEvent.ConfigChanged` | `'config:changed'` | `{ config }`（完整重新設定）或 `{ key, value }`（`setConfig`） |
| `ApplicationEvent.HealthCheck` | `'health:check'` | _(保留；核心本身不會發出)_ |
| `ApplicationEvent.Signal` | `'signal'` | `{ signal }` |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }`（或 `{ error, recovered: true }`） |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }` |
| `ApplicationEvent.StateSave` | `'state:save'` | _(無)_ |
| `ApplicationEvent.ShutdownStart` | `'shutdown:start'` | `{ reason, details }` |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `'shutdown:error'` | `{ reason, error }` |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }` |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'` | `LifecyclePhaseEvent`（`{ phase, kind, taskName?, error?, … }`） |
| `ApplicationEvent.ProcessExit` | `'process:exit'` | `{ code }` |
| `ApplicationEvent.Custom` | `'custom'` | 視發出者而定 |

完整的列舉會以 `ApplicationEvent` 的名稱從 `@omnitron-dev/titan/application` 或透過根匯出（root barrel）匯出。

## 型別化處理器 {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

資料型別代表核心實際針對該事件發出的內容；確切的欄位結構可能會在次要版本之間變動，因此讀取深層欄位的處理器應採用防禦性寫法（使用可選串連）。

## 自訂事件 {#custom-events}

模組可以在 `ApplicationEvent.Custom` 上發出自訂酬載（或在訂閱時將自訂字串事件名稱轉型為 `ApplicationEvent`，因為 `on` / `once` / `off` 會將參數型別限制為 `ApplicationEvent`，而 `emit` / `emitAsync` 則接受 `ApplicationEvent | string`）：

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

請節制使用。對於服務之間的領域事件，建議優先使用 [`titan-events`](../modules/events) 模組 — 它提供結構描述驗證、排程傳遞與結構化的處理器組合。應用程式事件匯流排適用於*框架層級*的訊號傳遞與臨時性的輕量通知，而不適用於業務工作流程。

## 常見訂閱方式 {#common-subscriptions}

### 啟動計時 {#boot-timing}

`Started` 不帶任何酬載 — 請在事件觸發的當下讀取 `app.uptime`（自啟動以來的毫秒數）：

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### 當機訊號 {#crash-signals}

`Error` 會傳遞原始的 `Error`（程序內事件匯流排可能會將其包裝為 `{ error }` — 請採用防禦性寫法）：

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### 設定變更稽核 {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### 關閉記錄 {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## 事件順序保證 {#event-ordering-guarantees}

- 相同階段的框架事件會依照相依順序觸發（與生命週期勾點本身相同）。
- 從處理器內部發出的事件會先進入佇列；它們會在目前的處理器回傳之後才執行。
- `emit` **不會**等待處理器完成。若需要同步協調，請改用生命週期勾點。

## 反模式 {#anti-patterns}

- **在處理器中修改應用程式狀態。** 處理器是觀察者。如果您發現自己正在從處理器中啟動或停止提供者，您真正需要的可能是生命週期勾點。
- **在處理器中執行長時間的非同步工作。** 系統不會等待處理器執行完畢。執行繁重工作的 `async` 處理器雖然會執行，但事件匯流排不會為此延後後續的事件。對於耗時的工作，請使用排程任務並由處理器觸發。
- **將使用者事件當作傳輸通道。** 應用程式事件匯流排屬於程序內機制，不具備傳遞保證。若需跨程序事件，請透過 Redis 使用 `titan-events` 或通知模組。

[定義模組](../modules-system/defining-modules.md) 說明了該在何處註冊負責發出與處理事件的提供者。
