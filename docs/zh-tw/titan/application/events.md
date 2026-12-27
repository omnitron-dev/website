---
sidebar_position: 5
id: "zh-tw/titan/application/events"
slug: "/zh-tw/docs/titan/application/events"
title: "應用程式事件"
description: "框架事件匯流排 — 會觸發哪些事件、該訂閱什麼，以及該忽略什麼。"
locale: "zh-tw"
canonicalId: "titan/application/events"
canonicalSha256: "eef849f0b9763539"
---

# 應用程式事件 {#application-events}

核心會透過 `Application` 事件匯流排發出一組具型別的事件。當您需要觀察框架行為或監測執行時期的運作狀況時，可以訂閱這些事件。

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit('user.created', { id, email });   // user events too
```

`on` 接受具型別的 `ApplicationEvent` 列舉值（或是用於自訂事件的字串）。處理函式會接收 `(data, meta?)`，其中 `meta` 帶有事件中繼資料。處理函式的回傳值會被忽略。

## 框架發出的事件 {#framework-emitted-events}

| 列舉                              | 字串值                   | 酬載（由核心發出）                               |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting`       | `'starting'`             | _(無)_                                           |
| `ApplicationEvent.Started`        | `'started'`              | _(無)_                                           |
| `ApplicationEvent.Stopping`       | `'stopping'`             | _(無)_                                           |
| `ApplicationEvent.Stopped`        | `'stopped'`              | _(無)_                                           |
| `ApplicationEvent.Error`          | `'error'`                | 原始的 `Error`（或來自匯流排的 `{ error }`）     |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'`  | `{ module }`                                     |
| `ApplicationEvent.ModuleStarted`  | `'module:started'`       | `{ module }`                                     |
| `ApplicationEvent.ModuleStopped`  | `'module:stopped'`       | `{ module }`                                     |
| `ApplicationEvent.ConfigChanged`  | `'config:changed'`       | `{ config }`（完整重新設定）或 `{ key, value }`（`setConfig`） |
| `ApplicationEvent.HealthCheck`    | `'health:check'`         | _(保留項目；核心本身不會發出)_                   |
| `ApplicationEvent.Signal`         | `'signal'`               | `{ signal }`                                     |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }`（或 `{ error, recovered: true }`）   |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }`                          |
| `ApplicationEvent.StateSave`      | `'state:save'`           | _(無)_                                           |
| `ApplicationEvent.ShutdownStart`  | `'shutdown:start'`       | `{ reason, details }`                            |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'`  | `{ reason, success }`                            |
| `ApplicationEvent.ShutdownError`  | `'shutdown:error'`       | `{ reason, error }`                              |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                               |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }`                               |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'`   | `LifecyclePhaseEvent`（`{ phase, kind, taskName?, error?, … }`） |
| `ApplicationEvent.ProcessExit`    | `'process:exit'`         | `{ code }`                                       |
| `ApplicationEvent.Custom`         | `'custom'`               | 視發出端而定                                     |

完整的列舉會以 `ApplicationEvent` 的名稱從 `@omnitron-dev/titan/application` 匯出，亦可透過根匯出檔取得。

## 具型別處理函式 {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

資料型別即為核心針對該事件實際發出的型別；確切的欄位結構可能會在次要版本之間變動，因此讀取深層欄位的處理函式應採取防禦性寫法（使用可選鏈結）。

## 自訂事件 {#custom-events}

模組可以發出並訂閱自己的事件。事件名稱為自由格式的字串；酬載則由發出端決定型別。

```typescript
app.emit('user.created', { id, email });

app.on('user.created', (data) => { /* … */ });
```

請謹慎使用此機制。若要在服務之間傳遞領域事件，建議優先使用 [`titan-events`](../modules/events) 模組 — 它提供結構描述驗證、排程傳遞以及結構化的處理函式組合。應用程式事件匯流排僅適用於*框架層級*的訊號通知與臨時性的輕量級通知，不適合用於業務工作流程。

## 常見訂閱情境 {#common-subscriptions}

### 啟動計時 {#boot-timing}

`Started` 不帶有任何酬載 — 請在事件觸發當下讀取 `app.uptime`（自啟動以來的毫秒數）：

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.histogram('app.boot.ms').observe(app.uptime);
});
```

### 崩潰訊號 {#crash-signals}

`Error` 會傳遞原始的 `Error`（處理序內事件匯流排可能會將其包裝為 `{ error }` — 請採用防禦性寫法）：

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

### 關閉紀錄追蹤 {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## 事件順序保證 {#event-ordering-guarantees}

- 同一階段的框架事件會依相依順序觸發（與生命週期勾點本身的順序相同）。
- 在處理函式內部發出的事件會被放入佇列；它們會在目前的處理函式回傳後才執行。
- `emit` **不會**等待處理函式完成（await）。若需要同步協調，請改用生命週期勾點。

## 反模式 {#anti-patterns}

- **從處理函式中變更應用程式狀態。** 處理函式僅為觀察者。如果您發現自己需要在處理函式中啟動或停止提供者，您真正需要的可能是生命週期勾點。
- **在處理函式中執行長時間的非同步工作。** 事件匯流排不會等待處理函式完成。執行繁重工作的 `async` 處理函式雖然會照常執行，但事件匯流排不會為了它而延後後續事件。對於耗時的工作，請使用排程任務並從處理函式中觸發它。
- **將使用者事件視為傳輸層。** 應用程式事件匯流排僅在處理序內運作，且不提供傳遞保證。若需跨處理序的事件傳遞，請使用基於 Redis 的 `titan-events` 或通知模組。

[定義模組](../modules-system/defining-modules.md)說明了該在何處註冊發出與處理事件的提供者。
