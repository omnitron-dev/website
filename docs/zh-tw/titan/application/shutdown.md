---
sidebar_position: 3
id: "zh-tw/titan/application/shutdown"
slug: "/zh-tw/docs/titan/application/shutdown"
title: "優雅關閉"
description: "具備強制結束保證的分階段關閉機制。"
locale: "zh-tw"
canonicalId: "titan/application/shutdown"
canonicalSha256: "62ecab78fe7b508c"
---

# 優雅關閉 {#graceful-shutdown}

正式環境系統必須在三種情況下乾淨地關閉：

1. 編排器（orchestrator）發送 `SIGTERM`（部署、縮減規模、重新啟動）。
2. 操作人員按下 Ctrl-C（`SIGINT`）。
3. 程序監督程式（process supervisor）發出重新載入訊號（`SIGHUP`）。

Titan 透過分階段關閉協調器處理這三種情況，無論是否仍有進行中的工作，都能保證在 `gracefulShutdownTimeout` 時間內強制結束。

## 掛鉤驅動的關閉 {#hook-driven-shutdown}

對於大多數提供者（provider），您不需要直接註冊關閉任務——只需實作 `OnStop` 及／或 `OnDestroy`：

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

關閉協調器會依相依性的反序執行 `onStop`，接著以相同順序執行 `onDestroy`，最後發出最終的強制結束保證。

## 觸發關閉 {#triggering-shutdown}

| 來源                       | 效果                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | 程式化觸發；reason = `ShutdownReason.Manual`                |
| `SIGTERM`                  | 標準編排器停止；reason = `SIGTERM`                          |
| `SIGINT`                   | Ctrl-C；reason = `SIGINT`                                   |
| `SIGHUP`                   | 重新載入；reason = `SIGHUP`                                 |
| 未攔截的例外               | reason = `UncaughtException`                                |
| 未處理的拒絕               | reason = `UnhandledRejection`                               |

原因（來自 `ShutdownReason` 列舉）：`Manual`、`SIGTERM`、`SIGINT`、
`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、
`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` 選項 {#appstop-options}

`IShutdownOptions` 為 `{ timeout?, force?, graceful?, signal? }`：

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

直接呼叫 `app.stop()` 一律會向關閉任務處理常式與 `ShutdownComplete` 事件回報 `ShutdownReason.Manual`。其他原因變體（`SIGTERM`、`Maintenance` 等）來自呼叫內部 `shutdown(reason)` 進入點的訊號或程式化路徑，而非透過 `stop()` 上的 `reason` 欄位。

當直接呼叫 `app.stop({ timeout })` 且傳入有限的正數 `timeout`，並未設定 `force` 或設為 `false` 時，Titan 會計算單一單調截止時間（`performance.now() + timeout`），並在每個優雅停止階段之間共享該剩餘時間預算：連入 Netron 排空、反序停止掛鉤（上限為 `Math.min(remaining, hook.timeout)`）、使用者關閉任務、DI 執行個體拆解、模組 `onStop` 與 `onDestroy`、Netron 傳輸停止、清理處理常式，以及最後一輪記錄器排清（logger flush）。若同步事件迴圈阻塞耗盡了截止時間，控制權一返回就會立即偵測到；容器釋放、模組拆解、Netron 停止或清理期間發生的逾時錯誤會直接拋出而不會被吞沒，且後續的清理處理常式也不會啟動。傳入 `force: true` 則會保留盡力而為（best-effort）的單步驟逾時設定。由訊號驅動的關閉仍繼續使用 `gracefulShutdownTimeout`（預設 `30_000` 毫秒）。

## 排空 Netron 工作 {#draining-netron-work}

在拆解提供者之前，連入閘道（inbound gate）會以 `SHUTTING_DOWN` 拒絕新的呼叫、屬性讀寫與 Netron 任務。已允許進入的工作會持續計數，直到其結果或錯誤寫入傳輸層為止。排空具有截止時間，無法保證超出關閉時間的操作能執行完成。

如果連線先行中斷，等待中的呼叫端會收到帶有封包 ID 的 `TransportLostError`，而不會一直等到請求逾時。遺失的回應無法揭示變更是否已提交，Netron 也不會自動重播該請求。請依據操作 ID 或狀態進行對帳（reconcile），並僅在符合應用程式定義的冪等性（idempotency）契約下重試。

停止 Netron 同時也會取消未完成的握手（handshake）與重新連線計時器。長生命週期的串流與事件訂閱屬於其原始連線，必須明確重新開啟；當訊息必須在該連線中斷後仍能保留時，請使用持久性日誌（durable journal）或寄件匣（outbox）。

## 自訂關閉任務 {#custom-shutdown-tasks}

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

`ShutdownPriority` 是一個數值列舉（數值越小越先執行）：
`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、
`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、
`Last (100)`。

### 完成與截止時間 {#completion-and-deadlines}

發生拒絕（reject）的關閉處理常式視為已結束。若它屬於非關鍵任務，Titan 會記錄其失敗並繼續清理。然而截止時間到期的處理常式可能仍在進行寫入或使用相依項目。即使 `critical` 為 false，該結果仍屬於未完成關閉：後續任務與資源釋放階段不會啟動，且關閉流程會以 `LifecycleTimeoutError` 拒絕。獨立控制器（standalone controller）會以非零結束碼退出。失敗的階段不會發出 `phase-finish`。

已允許進入的平行任務會在該階段預算內進行匯合（join）。循序任務則使用單調的 `performance.now()` 計時，直接取得剩餘的階段預算（並受限於任何更短的任務逾時）；若階段預算在循序任務開始前即已到期，`LifecycleController` 會發出不含 `taskName` 的 `phase-timeout` 並拋出 `LifecycleTimeoutError`，而超出任務限制的同步阻塞同樣會在結算時回報。關鍵失敗會保留其原因（cause）；多個失敗會被彙總。Application 會直接使用相同的控制器結果，不會另外設定第二個計時器，也不會從遙測事件推斷狀態。無論呼叫端使用的是獨立控制器還是 Application 關閉任務，都會收到相同的完成契約。

截止時間無法終止任意的 JavaScript 程式碼或撤回遠端寫入。嵌入式主機必須將未完成的關閉視為失敗，並避免重複使用或釋放尚未完成的工作可能仍在存取的資源。明確的強制停止原則與優雅完成是分開的。在沒有接收端證據或冪等性契約的情況下，切勿重試已逾時的業務副作用。

## 強制結束保證 {#the-hard-exit-guarantee}

協調器會為整個關閉流程執行一個看門狗計時器（watchdog timer）：

```typescript
gracefulShutdownTimeout: 30_000  // default
```

如果計時器在關閉完成前觸發，程序會以非零結束碼退出。行為異常的處理常式無法讓程序永遠保持存活。

> **為何這很重要。** 單一個 `await db.disconnect()` 若因連線處於半關閉狀態而卡住，就可能讓整個程序陷入死結。在正式環境中，這意味著編排器的重新啟動迴圈會停滯、部署會卡住、值班人員會收到告警。強制結束顯然是更好的選擇：強制退出是可以復原的，無限期卡死則否。

## 停用自動繫結 {#disabling-auto-binding}

如果您將 Titan 嵌入到更大的 Node.js 程序中（測試架構、另一個框架、Electron 轉譯器），請設定 `disableGracefulShutdown: true`。Titan 將不會繫結訊號處理常式；由您自行呼叫 `app.stop()`。

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## 可觀測性 {#observability}

關閉協調器會透過 Application 事件匯流排發出這些事件：

| 事件                                    | 酬載                                          |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

各階段的計時資訊會透過 `ApplicationEvent.LifecyclePhaseEvent` 傳遞（這是一個包含 `phase`、`kind` 與計時欄位的 `LifecyclePhaseEvent`），也是適合記錄持續時間直方圖（duration histogram）的位置。在正式環境中訂閱該事件以記錄關閉結果：

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## 反模式 {#anti-patterns}

- **在 `onStop`/`onDestroy` 之外執行長生命週期工作。** 任何需要在關閉時清理的作業都應該透過生命週期介面掛入，而不是使用 `setTimeout` 啟動。
- **在關閉任務中攔截錯誤並繼續執行。** 失敗的任務應該直接失敗（讓協調器繼續進行或升級處理），而不是默默吞掉錯誤。協調器已經會隔離個別失敗。
- **在關閉期間產生新的非同步工作。** 框架無法等待您未回傳的 Promise。如果您在關閉期間透過 `setTimeout` 安排作業，它會在強制結束時被直接終止。
- **長時間阻塞的同步程式碼。** 協調器只能對非同步工作設定逾時。執行 30 秒的同步 CPU 迴圈將無法被中斷。
