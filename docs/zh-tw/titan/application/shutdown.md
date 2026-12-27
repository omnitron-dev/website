---
sidebar_position: 3
id: "zh-tw/titan/application/shutdown"
slug: "/zh-tw/docs/titan/application/shutdown"
title: "優雅關機"
description: "具備強制結束保證的分階段關機機制。"
locale: "zh-tw"
canonicalId: "titan/application/shutdown"
canonicalSha256: "822c61fd9223dc66"
---

# 優雅關機 {#graceful-shutdown}

正式環境系統必須在三種情況下乾淨地關機：

1. 編排系統發送 `SIGTERM`（部署、縮減規模、重新啟動）。
2. 操作人員按下 Ctrl-C（`SIGINT`）。
3. 程序監控程式發出重新載入訊號（`SIGHUP`）。

Titan 透過分階段關機協調器處理這三種情況，無論是否仍有進行中的工作，都能保證在 `gracefulShutdownTimeout` 時間內強制結束。

## 掛鉤驅動的關機 {#hook-driven-shutdown}

對於大多數提供者，您不需要直接註冊關機任務 — 只需實作 `OnStop` 與／或 `OnDestroy`：

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

關機協調器會依反向相依順序執行 `onStop`，接著依相同順序執行 `onDestroy`，最後提供強制結束的保證。

## 觸發關機 {#triggering-shutdown}

| 來源                       | 效果                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | 程式化觸發；reason = `ShutdownReason.Manual`               |
| `SIGTERM`                  | 標準編排系統停止；reason = `SIGTERM`                        |
| `SIGINT`                   | Ctrl-C；reason = `SIGINT`                                   |
| `SIGHUP`                   | 重新載入；reason = `SIGHUP`                                 |
| 未捕獲的例外               | reason = `UncaughtException`                                |
| 未處理的拒絕               | reason = `UnhandledRejection`                               |

原因（來自 `ShutdownReason` 列舉）：`Manual`、`SIGTERM`、`SIGINT`、`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` 選項 {#appstop-options}

`IShutdownOptions` 為 `{ timeout?, force?, graceful?, signal? }`：

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

直接呼叫 `app.stop()` 一律會向關機任務處理常式與 `ShutdownComplete` 事件回報 `ShutdownReason.Manual`。其他原因變體（`SIGTERM`、`Maintenance` 等）來自呼叫內部 `shutdown(reason)` 進入點的訊號或程式化路徑，而非來自 `stop()` 上的 `reason` 欄位。

## 排空 Netron 工作 {#draining-netron-work}

在拆解提供者之前，連入閘門會以 `SHUTTING_DOWN` 拒絕新的呼叫、屬性讀寫與 Netron 任務。已允許進入的工作會持續納入計數，直到其結果或錯誤寫入傳輸層為止。排空作業設有期限，無法承諾超出關機時限的操作一定能完成。

如果連線先中斷，等待中的呼叫端會收到帶有封包 ID 的 `TransportLostError`，而不是等待請求逾時。遺失的回應無法揭示異動是否已提交，Netron 也不會自動重播該操作。請依操作 ID 或狀態進行核對，並僅在應用程式定義的冪等性合約下進行重試。

停止 Netron 也會取消未完成的交握與重新連線計時器。長生命週期串流與事件訂閱屬於其原始連線，必須明確重新開啟；若訊息必須在該連線中斷後仍保留，請使用持久性日誌或發件箱（outbox）。

## 自訂關機任務 {#custom-shutdown-tasks}

對於不屬於任何單一提供者的任務，請直接向應用程式註冊：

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

`ShutdownPriority` 是一個數值列舉（數值越低越先執行）：`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、`Last (100)`。

### 完成狀態與期限 {#completion-and-deadlines}

拒絕（reject）的關機處理常式視為已結束。若該任務非關鍵，Titan 會記錄其失敗並繼續執行清理。期限到期的處理常式可能仍在寫入資料或使用相依項目。即使 `critical` 為 false，該結果仍屬於未完成的關機：後續任務與處置階段不會啟動，且關機程序會以 `LifecycleTimeoutError` 拒絕。獨立控制器會以非零結束碼結束。失敗的階段不會發出 `phase-finish`。

已允許進入的平行任務會在階段預算內等待會合。關鍵失敗會保留其原因；多個失敗會被彙總。Application 使用相同的控制器結果，不另設第二個計時器，也不從遙測事件進行推斷。無論呼叫端使用的是獨立控制器還是 Application 關機任務，都會收到相同的完成合約。

期限無法終止任意 JavaScript 程式碼，也無法撤回遠端寫入。嵌入式主機必須將未完成的關機視為失敗，並避免重複使用或處置未完成工作仍可能存取的資源。明確的強制停止原則與優雅完成是分開的。在沒有接收端證據或冪等性合約的情況下，請勿重試已逾時的業務副作用。

## 強制結束保證 {#the-hard-exit-guarantee}

協調器會為整個關機過程執行一個看門狗計時器：

```typescript
gracefulShutdownTimeout: 30_000  // default
```

如果計時器在關機完成前觸發，程序就會以非零結束碼結束。行為異常的處理常式無法讓程序永遠保持存活。

> **為什麼這很重要。** 單一個因為連線處於半關閉狀態而卡住的 `await db.disconnect()`，就可能讓整個程序發生死結。在正式環境中，這意味著編排系統的重啟迴圈會停滯、部署會卡住，值班人員會收到告警。強制結束嚴格來說更好：強制結束是可以恢復的，無限期卡死則不然。

## 停用自動繫結 {#disabling-auto-binding}

如果您將 Titan 嵌入到較大的 Node.js 程序中（測試架構、其他框架、Electron 轉譯程序），請設定 `disableGracefulShutdown: true`。Titan 將不會繫結訊號處理常式；您需要自行呼叫 `app.stop()`。

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## 可觀測性 {#observability}

關機協調器會透過 Application 事件匯流排發出這些事件：

| 事件                                    | 承載資料                                      |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

各階段的計時資訊會透過 `ApplicationEvent.LifecyclePhaseEvent`（一個包含 `phase`、`kind` 與計時欄位的 `LifecyclePhaseEvent`）傳遞，這裡也是記錄持續時間直方圖的位置。在正式環境中訂閱即可記錄關機結果：

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## 反模式 {#anti-patterns}

- **在 `onStop`/`onDestroy` 之外執行長時作業。** 任何需要在關機時清理的項目，都應該透過生命週期介面掛鉤進去，而不是用 `setTimeout` 啟動。
- **在關機任務中捕獲錯誤並繼續。** 失敗的任務應該直接失敗（讓協調器繼續往下執行或升級處理），而不是默默吞掉錯誤。協調器本身已經隔離了失敗。
- **在關機期間產生新的非同步工作。** 框架無法等待您未回傳的 Promise。如果您在關機期間用 `setTimeout` 排程某件事，它會在強制結束時被終止。
- **長時間阻塞的同步程式碼。** 協調器只能對非同步工作進行逾時控制。持續 30 秒的同步 CPU 迴圈不會被中斷。
