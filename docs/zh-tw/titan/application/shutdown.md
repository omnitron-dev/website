---
sidebar_position: 3
id: "zh-tw/titan/application/shutdown"
slug: "/zh-tw/docs/titan/application/shutdown"
title: "優雅關閉"
description: "具備強制結束保證的分階段關閉機制。"
locale: "zh-tw"
canonicalId: "titan/application/shutdown"
canonicalSha256: "f99875d408b51cd2"
---

# 優雅關閉 {#graceful-shutdown}

正式環境系統必須在以下三種情況下乾淨地關閉：

1. 編排器（orchestrator）傳送 `SIGTERM`（部署、縮減規模、重新啟動）。
2. 維運人員按下 Ctrl-C（`SIGINT`）。
3. 程序監督器（process supervisor）發出重新載入訊號（`SIGHUP`）。

Titan 透過分階段關閉協調器處理這三種情況，無論是否仍有進行中的工作，都能保證在 `gracefulShutdownTimeout` 內強制結束。

## 掛鉤驅動關閉 {#hook-driven-shutdown}

對大多數提供者（provider）而言，您不需要直接註冊關閉任務——只需實作 `OnStop` 與／或 `OnDestroy` 即可：

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

關閉協調器會依反向相依順序執行 `onStop`，接著依相同順序執行 `onDestroy`，最後發出最終的強制結束保證。

## 觸發關閉 {#triggering-shutdown}

| 來源                       | 效果                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | 程式化呼叫；原因 = `ShutdownReason.Manual`                  |
| `SIGTERM`                  | 標準編排器停止；原因 = `SIGTERM`                            |
| `SIGINT`                   | Ctrl-C；原因 = `SIGINT`                                     |
| `SIGHUP`                   | 重新載入；原因 = `SIGHUP`                                   |
| 未捕獲的例外               | 原因 = `UncaughtException`                                  |
| 未處理的拒絕               | 原因 = `UnhandledRejection`                                 |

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

直接呼叫 `app.stop()` 一律會向關閉任務處理常式與 `ShutdownComplete` 事件回報 `ShutdownReason.Manual`。各種原因變體（`SIGTERM`、`Maintenance` 等）來自呼叫內部 `shutdown(reason)` 進入點的訊號／程式化路徑，而非 `stop()` 上的 `reason` 欄位。

當直接以有限正值的 `timeout` 呼叫 `app.stop({ timeout })`，且未設定 `force` 或其為 `false` 時，Titan 會計算單一的單調截止時間（`performance.now() + timeout`），並在每個優雅停止階段共用該剩餘預算：入站 Netron 排空（drain）、反向順序停止掛鉤（上限為 `Math.min(remaining, hook.timeout)`）、使用者關閉任務、DI 執行個體拆解、模組 `onStop` 與 `onDestroy`、Netron 傳輸停止、清理處理常式以及最後的記錄器刷新回合（logger flush turn）。耗盡截止時間的同步事件迴圈阻塞會在控制權返回時立即被偵測到；容器處置、模組拆解、Netron 停止或清理期間的截止時間錯誤會直接往外拋出，而不會被吞掉，且後續的清理處理常式不會啟動。傳入 `force: true` 則會保留各步驟盡力而為（best-effort）的逾時設定。由訊號驅動的關閉則繼續使用 `gracefulShutdownTimeout`（預設為 `30_000` 毫秒）。

## 排空 Netron 工作 {#draining-netron-work}

在提供者拆解之前，入站閘門會以 `SHUTTING_DOWN` 拒絕新的呼叫、屬性讀寫與 Netron 任務。已准許的工作會持續納入計數，直到其結果或錯誤已寫入傳輸層為止。排空作業設有截止時間；它無法承諾超越關閉期間的操作能夠完成。

如果連線先中斷，待決的呼叫端會收到帶有封包 ID 的 `TransportLostError`，而不必等待請求逾時。遺失的回應不會揭露變更是否已提交，Netron 也不會自動重播該操作。請依操作 ID 或狀態進行對帳，並僅在應用程式定義的冪等性（idempotency）契約下重試。

停止 Netron 同時也會取消未完成的交握（handshake）與重新連線計時器。長生命週期串流與事件訂閱屬於其原始連線，必須明確重新開啟；當訊息必須在該連線中斷後仍能保留時，請使用持久日誌（durable journal）或寄件匣（outbox）。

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

發生拒絕（reject）的關閉處理常式即表示已結束。若它是非關鍵（noncritical）任務，Titan 會記錄其失敗並繼續清理。然而，截止時間到期的處理常式可能仍在寫入資料或使用相依項目。即使 `critical` 為 `false`，該結果仍屬於未完成的關閉：後續任務與處置階段不會啟動，且關閉流程會以 `LifecycleTimeoutError` 拒絕。獨立的控制器會以非零結束碼結束。失敗的階段不會發出 `phase-finish`。

已准許的平行任務會在階段預算內進行匯合（join）。循序任務則使用單調的 `performance.now()` 計時，直接接收剩餘的階段預算（受限於任何較短的任務逾時）；若階段預算在循序任務開始前已到期，`LifecycleController` 會發出不帶 `taskName` 的 `phase-timeout` 並拋出 `LifecycleTimeoutError`，而超過任務限制的同步阻塞同樣會在結算（settlement）時回報。關鍵失敗會保留其原因（cause）；多重失敗則會予以彙總。Application 使用相同的控制器結果，不會另設第二個計時器或從遙測事件推斷。無論呼叫端使用獨立控制器或 Application 關閉任務，都會獲得相同的完成契約。

截止時間無法終止任意 JavaScript 執行或撤回遠端寫入。嵌入式宿主必須將未完成的關閉視為失敗，並避免重複使用或處置未完成工作仍可能存取的資源。明確的強制停止原則與優雅完成是分開的。在沒有接收端證據或冪等性契約的情況下，請勿重試已逾時的商業副作用。

## 獨立 `LifecycleController`（`@omnitron-dev/titan/lifecycle`） {#standalone-lifecycle-controller}

未啟動完整 Titan `Application` 的指令碼與工作程序，可以直接從 `@omnitron-dev/titan/lifecycle` 使用相同的分階段關閉協調器（`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`LifecycleControllerOptions`、`LifecyclePhase`、`LifecyclePhaseEvent`）：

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

在測試中請使用 `setExitOverride(fn)`，讓 `LifecycleController` 回報其結束碼，而不是終止測試執行器程序。

## 強制結束保證 {#the-hard-exit-guarantee}

協調器會為整個關閉流程執行看門狗（watchdog）計時器：

```typescript
gracefulShutdownTimeout: 30_000  // default
```

如果計時器在關閉完成前觸發，程序會以非零結束碼結束。行為異常的處理常式無法讓程序永遠保持存活。

> **為何這很重要。** 單一個因連線處於半關閉（half-closed）狀態而掛起的 `await db.disconnect()`，就可能讓整個程序發生死結。在正式環境中，這意味著編排器的重新啟動迴圈停擺、部署卡住、值班人員收到警報。強制結束絕對更為妥當：強制結束是可以復原的，但無限期掛起則不然。

## 停用自動繫結 {#disabling-auto-binding}

如果您將 Titan 嵌入較大的 Node.js 程序（例如測試架構、另一個框架、Electron renderer）中，請設定 `disableGracefulShutdown: true`。Titan 將不會繫結訊號處理常式；您需要自行呼叫 `app.stop()`。

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## 可觀測性 {#observability}

關閉協調器會透過 Application 事件匯流排發出以下事件：

| 事件                                    | 承載資料（Payload）                           |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

各階段的計時資訊會透過 `ApplicationEvent.LifecyclePhaseEvent`（一個包含 `phase`、`kind` 與計時欄位的 `LifecyclePhaseEvent`）傳遞，這也是持續時間直方圖（duration histogram）應該記錄的位置。在正式環境中訂閱以記錄關閉結果：

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## 反模式 {#anti-patterns}

- **在 `onStop`／`onDestroy` 之外執行長時間運作的工作。** 任何需要在關閉時進行清理的工作，都應透過生命週期介面掛入，而非使用 `setTimeout` 啟動。
- **在關閉任務中捕獲錯誤後繼續執行。** 失敗的任務應該直接失敗（讓協調器繼續往下執行或升級處理），而非默默吞掉錯誤。協調器本身已經隔離了失敗。
- **在關閉期間產生新的非同步工作。** 框架無法等待您未回傳的 Promise。如果您在關閉期間透過 `setTimeout` 排程任何作業，它會在強制結束時被終止。
- **長時間阻塞的同步程式碼。** 協調器只能對非同步工作設定逾時。持續 30 秒的同步 CPU 迴圈將無法被中斷。
