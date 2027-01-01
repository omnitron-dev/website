---
sidebar_position: 3
id: "zh-tw/titan/application/shutdown"
slug: "/zh-tw/docs/titan/application/shutdown"
title: "優雅關閉"
description: "具備強制結束保證的分階段關閉機制。"
locale: "zh-tw"
canonicalId: "titan/application/shutdown"
canonicalSha256: "d0fad211651e770b"
---

# 優雅關閉 {#graceful-shutdown}

正式環境系統必須在以下三種情況下乾淨地關閉：

1. 編排器傳送 `SIGTERM`（部署、縮容、重新啟動）。
2. 操作員按下 Ctrl-C（`SIGINT`）。
3. 程序監督器發出重新載入訊號（`SIGHUP`）。

Titan 以分階段關閉協調器處理這三種情況，無論是否仍有進行中的工作，都能保證在 `gracefulShutdownTimeout` 內強制結束。

## 掛鉤驅動的關閉 {#hook-driven-shutdown}

對於大多數提供者而言，您不需要直接註冊關閉任務——只需在提供者上實作 `OnDestroy`（`onDestroy()` / `dispose()` / `@PreDestroy`），並在 `@Module` 類別上實作 `onStop(app)`（或使用 `app.onStop(...)`）來處理模組層級的停止工作。（Nexus DI 會在 `@Injectable()` / `@Service()` 提供者上呼叫 `onDestroy()` / `dispose()`，而不是 `onStop()`；且若提供者同時定義了 `dispose()` 與 `onDestroy()`，則只會執行 `dispose()`。）

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

關閉協調器會排空連入的 Netron 工作、執行 `app.onStop()` 掛鉤與自訂關閉任務、以反向相依順序處置 DI 提供者執行個體（`onDestroy` / `dispose`）並執行模組的 `onStop` / `onDestroy` 掛鉤，最後施行最終的強制結束保證。

## 觸發關閉 {#triggering-shutdown}

| 來源                       | 效果                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | 程式化呼叫；原因 = `ShutdownReason.Manual`                  |
| `SIGTERM`                  | 標準編排器停止；原因 = `SIGTERM`                            |
| `SIGINT`                   | Ctrl-C；原因 = `SIGINT`                                     |
| `SIGHUP`                   | 重新載入；原因 = `SIGHUP`                                   |
| 未攔截的例外狀況           | 原因 = `UncaughtException`                                  |
| 未處理的拒絕               | 原因 = `UnhandledRejection`                                 |

原因（來自 `ShutdownReason` 列舉）：`Manual`、`SIGTERM`、`SIGINT`、
`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、
`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` 選項 {#appstop-options}

`IShutdownOptions` 為 `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
（當設定 `TITAN_DRAIN_TIMEOUT_MS` 時，`drainTimeout` 預設採用該值）：

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

直接呼叫 `app.stop()` 一律會向關閉任務處理常式與 `ShutdownComplete` 事件回報 `ShutdownReason.Manual`。其他原因變體（`SIGTERM`、`Maintenance` 等）來自呼叫內部 `shutdown(reason)` 進入點的訊號或程式化路徑，而非來自 `stop()` 上的 `reason` 欄位。

當直接呼叫 `app.stop({ timeout })` 且傳入有限的正數 `timeout`，並未設定 `force` 或設為 `false` 時，Titan 會計算單一的單調遞增截止時間（`performance.now() + timeout`），並在所有優雅停止階段中共用該剩餘預算：連入 Netron 排空、反向順序停止掛鉤（上限為 `Math.min(remaining, hook.timeout)`）、使用者關閉任務、DI 執行個體拆解、模組 `onStop` 與 `onDestroy`、Netron 傳輸停止、清理處理常式以及最終的記錄器排清輪次。一旦控制權返回，就會立即偵測到耗盡截止時間的同步事件迴圈阻塞；在容器處置、模組拆解、Netron 停止或清理期間發生的截止時間錯誤會直接向外傳遞而不會被吞沒，且後續的清理處理常式不會啟動。傳入 `force: true` 則會保留各步驟盡力而為的逾時設定。由訊號驅動的關閉則繼續使用 `gracefulShutdownTimeout`（預設為 `30_000` 毫秒）。

## 排空 Netron 工作 {#draining-netron-work}

在拆解提供者之前，連入閘門會以 `SHUTTING_DOWN` 拒絕新的呼叫、屬性讀寫與 Netron 任務。已允許進入的工作會持續納入計數，直到其結果或錯誤已寫入傳輸層為止。排空設有截止時間；它無法保證超過關閉時限的操作能夠完成。

如果連線先中斷，待處理的呼叫端會收到帶有封包 ID 的 `TransportLostError`，而不是等待請求逾時。遺失的回應無法揭示變更是否已認可。Netron 不會自動重播該操作。請依據操作 ID 或狀態進行核對，並僅在應用程式定義的冪等性契約下重試。

停止 Netron 也會取消未完成的交握與重新連線計時器。長生命週期的串流與事件訂閱屬於其原始連線，必須明確重新開啟；當訊息必須在該連線中斷後仍保留時，請使用持久性日誌或寄件匣。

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

`ShutdownPriority` 為數值列舉（數值越小越先執行）：
`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、
`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、
`Last (100)`。

### 完成與截止時間 {#completion-and-deadlines}

拒絕的關閉處理常式視為已完成。若該處理常式非關鍵，Titan 會記錄其失敗並繼續清理。若處理常式因截止時間到期而中止，它可能仍在寫入或使用相依項目。即使 `critical` 為 false，該結果仍屬於未完成的關閉：後續任務與處置階段不會啟動，且關閉會以 `LifecycleTimeoutError` 拒絕。獨立控制器則會以非零結束碼結束。失敗的階段不會發出 `phase-finish`。

已進入的平行任務會在階段預算內等待彙整。循序任務會使用單調 `performance.now()` 計時直接接收剩餘的階段預算（受限於任何更短的任務逾時）；如果在循序任務開始前階段預算已到期，`LifecycleController` 會發出不帶 `taskName` 的 `phase-timeout` 並擲回 `LifecycleTimeoutError`，而超過任務限制的同步阻塞同樣會在結算時回報。關鍵失敗會保留其原因；多個失敗會被彙總。Application 會使用相同的控制器結果，不會設立第二個計時器或從遙測事件推斷結果。無論呼叫端使用獨立控制器還是 Application 關閉任務，都會收到相同的完成契約。

截止時間無法終止任意的 JavaScript 執行，也無法撤回遠端寫入。嵌入式主機必須將未完成的關閉視為失敗，並避免重複使用或處置未完成工作仍可能存取的資源。明確的強制停止原則與優雅完成是分開的。在沒有接收端證據或冪等性契約的情況下，切勿重試已逾時的商業副作用操作。

## 獨立 `LifecycleController`（`@omnitron-dev/titan/lifecycle`） {#standalone-lifecycle-controller}

未啟動完整 Titan `Application` 的指令碼與背景工作程序，可以直接從 `@omnitron-dev/titan/lifecycle` 使用相同的分階段關閉協調器（`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`LifecycleControllerOptions`、`LifecyclePhase`、`LifecyclePhaseEvent`）：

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

### 預備工作閘控（`PreparedWork`） {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` 亦匯出 `PreparedWork` 與 `PreparedOperation`，用於在已驗證的服務世代就緒後才放行具有副作用的背景工作（供 Omnitron 的 `activation: 'after-ready'` 程序掛鉤 `hooks.prepare(app, signal)` 使用）：

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)` 會向 `fn` 提供一個 `AbortSignal`、驗證回傳的 `PreparedOperation`（`operationId`、`claim`、`activate`、`drain`），並在失敗時自動排空。請在 `await work.activate()` 之前呼叫 `await work.claim()`，以確保只有已確認的服務世代會啟用該操作（重複的 RPC 呼叫會加入相同的結果），並在處置提供者之前呼叫 `await work.drain()`，讓已預備或作用中的工作在關閉期間乾淨地結算。

## 強制結束保證 {#the-hard-exit-guarantee}

協調器會為整個關閉過程執行一個看門狗計時器：

```typescript
gracefulShutdownTimeout: 30_000  // default
```

如果計時器在關閉完成前觸發，程序會以非零結束碼結束。行為異常的處理常式無法讓程序永遠保持存活。

> **為何這很重要。** 單一個因為半關閉連線而卡住的 `await db.disconnect()`，就可能讓整個程序發生死結。在正式環境中，這意味著編排器的重新啟動迴圈會停滯；部署會掛起；值班人員會收到告警。強制結束絕對更為妥善：強制結束是可復原的，無限期掛起則否。

## 停用自動繫結 {#disabling-auto-binding}

如果您將 Titan 嵌入到較大的 Node.js 程序中（測試架構、另一個框架、Electron 轉譯器），請設定 `processHandlers: false`，使 Titan 不會繫結 `SIGTERM` / `SIGINT` / `SIGHUP` 或嚴重錯誤處理常式（由您自行呼叫 `app.stop()`）。`disableGracefulShutdown: true` 則是另一項獨立設定：它只會略過植入 Titan 預設的關閉任務（`flushLogs` 與 `StateSave`）。

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## 可觀測性 {#observability}

關閉協調器會透過 Application 事件匯流排發出以下事件：

| 事件                                    | 酬載                                          |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

各階段的計時資訊會透過 `ApplicationEvent.LifecyclePhaseEvent`（帶有 `phase`、`kind` 與計時欄位的 `LifecyclePhaseEvent`）傳遞，這正是記錄持續時間直方圖的位置。在正式環境中訂閱即可記錄關閉結果：

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## 反模式 {#anti-patterns}

- **在 `onStop`/`onDestroy` 之外執行長時間工作。** 任何需要在關閉時清理的作業，都應透過生命週期介面掛鉤進去，而不是以 `setTimeout` 啟動。
- **在關閉任務中攔截錯誤並繼續執行。** 失敗的任務應該呈現失敗（並讓協調器繼續往下執行或升級處理），而不是靜默吞沒。協調器本身已經將失敗隔離。
- **在關閉期間產生新的非同步工作。** 框架無法等待您沒有回傳的 Promise。若您在關閉期間透過 `setTimeout` 排程工作，它會在強制結束時被終止。
- **長時間阻塞的同步程式碼。** 協調器只能對非同步工作進行逾時控制。持續 30 秒的同步 CPU 迴圈將不會被中斷。
