---
sidebar_position: 5
id: "zh-tw/titan/application/events"
slug: "/zh-tw/docs/titan/application/events"
title: "應用程式事件"
description: "框架事件匯流排 — 會觸發哪些事件、應訂閱哪些事件，以及應忽略哪些事件。"
locale: "zh-tw"
canonicalId: "titan/application/events"
canonicalSha256: "62090be699f21db4"
---

# 應用程式事件 {#application-events}

核心會透過 `Application` 事件匯流排發出一組具備型別的事件。當您需要觀察框架行為或為執行時期加入監測（instrumentation）時，即可訂閱這些事件。

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`、`once` 與 `off` 的型別皆限定為 `ApplicationEvent` 列舉值（而 `emit` 與 `emitAsync` 則接受 `ApplicationEvent | string`）。處理常式會接收 `(data, meta?)`，其中 `meta` 攜帶事件中繼資料。處理常式的回傳值會被忽略。

## 框架發出的事件 {#framework-emitted-events}

| 列舉值 | 字串值 | 酬載（由核心發出） |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting` | `'starting'` | _（無）_ |
| `ApplicationEvent.Started` | `'started'` | _（無）_ |
| `ApplicationEvent.Stopping` | `'stopping'` | _（無）_ |
| `ApplicationEvent.Stopped` | `'stopped'` | _（無）_ |
| `ApplicationEvent.Error` | `'error'` | 原始 `Error`（或來自匯流排的 `{ error }`） |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'` | `{ module }` |
| `ApplicationEvent.ModuleStarted` | `'module:started'` | `{ module }` |
| `ApplicationEvent.ModuleStopped` | `'module:stopped'` | `{ module }` |
| `ApplicationEvent.ConfigChanged` | `'config:changed'` | `{ config }`（完整重新設定）或 `{ key, value }`（`setConfig`） |
| `ApplicationEvent.HealthCheck` | `'health:check'` | _（保留；核心本身不會發出）_ |
| `ApplicationEvent.Signal` | `'signal'` | `{ signal }` |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }`（或 `{ error, recovered: true }`） |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }`（或針對已復原操作性拒絕的 `{ reason, promise, recovered: true }`） |
| `ApplicationEvent.StateSave` | `'state:save'` | _（無）_ |
| `ApplicationEvent.ShutdownStart` | `'shutdown:start'` | `{ reason, details }` |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `'shutdown:error'` | `{ reason, error }` |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }` |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'` | `LifecyclePhaseEvent`（`{ phase, kind, taskName?, error?, … }`） |
| `ApplicationEvent.ProcessExit` | `'process:exit'` | `{ code }` |
| `ApplicationEvent.Custom` | `'custom'` | 視發出端而定 |

完整的列舉會以 `ApplicationEvent` 名稱從 `@omnitron-dev/titan/application` 或透過根進入點檔案（root barrel）匯出。

## 型別化處理常式 {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

資料型別即核心為該事件實際發出的內容；確切的欄位結構可能會在次要版本之間變更，因此讀取深層欄位的處理常式應採取防禦性寫法（使用可選串連）。

## 自訂事件 {#custom-events}

模組可以在 `ApplicationEvent.Custom` 上發出自訂酬載（或在訂閱時將自訂字串事件名稱轉型為 `ApplicationEvent`，因為 `on` / `once` / `off` 會將參數型別限制為 `ApplicationEvent`，而 `emit` / `emitAsync` 則接受 `ApplicationEvent | string`）：

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

請謹慎使用。若需在服務之間傳遞領域事件，建議優先使用 [`titan-events`](../modules/events) 模組——它提供結構描述驗證、排程傳遞與結構化的處理常式組合。應用程式事件匯流排適用於*框架層級*的訊號通知與臨時性的輕量通知，而非商業工作流程。

## 常見訂閱方式 {#common-subscriptions}

### 啟動計時 {#boot-timing}

`Started` 不帶有任何酬載——請在它觸發的當下讀取 `app.uptime`（自啟動以來的毫秒數）：

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### 當機訊號 {#crash-signals}

`Error` 會傳遞原始的 `Error`（同處理程序內的事件匯流排可能會將其包裝為 `{ error }`——請採取防禦性寫法）：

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

### 關機紀錄追蹤 {#shutdown-bookkeeping}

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

- 同一階段的框架事件會依照相依順序觸發（與生命週期勾點本身相同）。
- 從處理常式內部發出的事件會以**同步且可重入（re-entrant）**的方式分派（內部沒有佇列——巢狀事件的接聽程式會在 `emit()` 返回外層處理常式之前立即執行）。
- `emit` **不會**等待（await）處理常式完成。若需同步協調，請改用生命週期勾點。

## 反模式 {#anti-patterns}

- **從處理常式改變應用程式狀態。** 處理常式是觀察者。如果您發現自己正在從處理常式啟動／停止提供者，您需要的很可能是生命週期勾點。
- **在處理常式中執行長時間的非同步工作。** 事件匯流排不會等待處理常式完成。執行繁重工作的 `async` 處理常式雖然會執行，但事件匯流排不會因此延後後續事件。對於長時間執行的工作，請使用排程工作（scheduled job），並從處理常式觸發它。
- **將使用者事件視為傳輸通道。** 應用程式事件匯流排僅限同處理程序內使用，且不提供任何傳遞保證。若需跨處理程序事件，請透過 Redis 使用 `titan-events` 或使用通知模組。

[定義模組](../modules-system/defining-modules.md) 說明了該在何處註冊會發出及處理事件的提供者。
