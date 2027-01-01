---
sidebar_position: 3
id: "zh-tw/titan/application/shutdown"
slug: "/zh-tw/docs/titan/application/shutdown"
title: "優雅關機"
description: "具備強制結束保證的分階段關機機制。"
locale: "zh-tw"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# 優雅關機 {#graceful-shutdown}

正式環境系統必須在以下三種情況下乾淨地關機：

1. 編排器（orchestrator）發送 `SIGTERM`（部署、縮減規模、重新啟動）。
2. 維運人員按下 Ctrl-C（`SIGINT`）。
3. 行程監督器發出重新載入訊號（`SIGHUP`）。

Titan 透過分階段關機協調器處理這三種情況，無論是否仍有進行中的工作，都能保證在 `gracefulShutdownTimeout` 時間內強制結束。

## 鉤子驅動的關機流程 {#hook-driven-shutdown}

對於大多數提供者（provider），您不需要直接註冊關機任務——只需在提供者上實作 `OnDestroy`（`onDestroy()` / `dispose()` / `@PreDestroy`），並在 `@Module` 類別上實作 `onStop(app)`（或使用 `app.onStop(...)`）來處理模組層級的停止作業。（Nexus DI 會在 `@Injectable()` / `@Service()` 提供者上呼叫 `onDestroy()` / `dispose()`，而非 `onStop()`；如果提供者同時定義了 `dispose()` 和 `onDestroy()`，則只會執行 `dispose()`。）

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

關機協調器會排空（drain）傳入的 Netron 工作、執行 `app.onStop()` 鉤子與自訂關機任務、處置 DI 提供者執行個體（`onDestroy` / `dispose`）並依反向相依性順序執行模組的 `onStop` / `onDestroy` 鉤子，最後強制執行最終的強制結束保證。

## 觸發關機 {#triggering-shutdown}

| 來源 | 效果 |
| --- | --- |
| `await app.stop()` | 程式化觸發；reason = `ShutdownReason.Manual` |
| `SIGTERM` | 標準編排器停止；reason = `SIGTERM` |
| `SIGINT` | Ctrl-C；reason = `SIGINT` |
| `SIGHUP` | 重新載入；在 `Application` 上 reason = `ShutdownReason.Reload`（獨立的 `LifecycleController` 使用 `'SIGHUP'`） |
| 未擷取的例外 | reason = `UncaughtException` |
| 未處理的拒絕 | reason = `UnhandledRejection` |

原因（來自 `ShutdownReason` 列舉）：`Manual`、`SIGTERM`、`SIGINT`、
`SIGHUP`、`Signal`、`UncaughtException`、`UnhandledRejection`、
`Timeout`、`Error`、`Reload`、`Upgrade`、`Maintenance`。

## `app.stop()` 選項 {#appstop-options}

`IShutdownOptions` 為 `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
（若設定了 `TITAN_DRAIN_TIMEOUT_MS`，`drainTimeout` 預設為該值）：

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

直接呼叫 `app.stop()` 時，一律會向關機任務處理常式與 `ShutdownComplete` 事件回報 `ShutdownReason.Manual`。各種原因變體（`SIGTERM`、`Maintenance` 等）來自呼叫內部 `shutdown(reason)` 進入點的訊號或程式化路徑，而非來自 `stop()` 上的 `reason` 欄位。

當直接呼叫 `app.stop({ timeout })` 且傳入有限的正數 `timeout`，同時 `force` 未設定或為 `false` 時，Titan 會計算單一的單調遞增截止時間（`performance.now() + timeout`），並在每個優雅停止階段共用該剩餘預算：傳入 Netron 排空、反向順序停止鉤子（上限為 `Math.min(remaining, hook.timeout)`）、使用者關機任務、DI 執行個體拆解（teardown）、模組 `onStop` 與 `onDestroy`、Netron 傳輸層停止、清理處理常式以及最後的日誌刷新輪次（flush turn）。耗盡截止時間的同步事件迴圈阻塞會在控制權返回時立即被偵測到；在容器處置、模組拆解、Netron 停止或清理期間發生的截止時間錯誤將會向外拋出，而不會被吞沒，且後續的清理處理常式也不會啟動。傳入 `force: true` 則會保留各步驟盡力而為（best-effort）的逾時設定。由訊號驅動的關機則繼續使用 `gracefulShutdownTimeout`（預設為 `30_000` 毫秒）。

## 排空 Netron 工作 {#draining-netron-work}

在拆解提供者之前，傳入閘門（inbound gate）會以 `SHUTTING_DOWN` 拒絕新的呼叫、屬性讀寫與 Netron 任務。已被受理的工作會維持計數，直到其結果或錯誤寫入傳輸層為止。排空操作設有截止時間；它無法保證超出關機時間的操作能夠完成。

若連線先行中斷，等待中的呼叫端會收到帶有封包 ID 的 `TransportLostError`，而不會等到請求逾時。遺失的回應無法揭示異動（mutation）是否已提交，Netron 也不會自動重播該請求。請依據操作 ID 或狀態進行核對（reconcile），並僅在應用程式定義的冪等性（idempotency）契約下重試。

停止 Netron 也會取消未完成的交握（handshake）與重新連線計時器。長生命週期的串流與事件訂閱屬於其原始連線，必須明確重新開啟；當訊息必須在該連線中斷後仍能保留時，請使用持久性日誌（durable journal）或寄件匣（outbox）。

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

`ShutdownPriority` 是一個數值列舉（數值越小越先執行）：
`First (0)`、`VeryHigh (10)`、`High (20)`、`AboveNormal (30)`、
`Normal (50)`、`BelowNormal (70)`、`Low (80)`、`VeryLow (90)`、
`Last (100)`。

### 完成與截止時間 {#completion-and-deadlines}

一個拒絕（reject）的關機處理常式代表已經結束。若它是非關鍵（noncritical）任務，Titan 會記錄其失敗並繼續執行清理。然而，截止時間到期的處理常式可能仍在寫入或使用相依項目。即使 `critical` 為 false，該結果仍屬於未完成的關機：後續任務與處置階段不會啟動，且關機會以 `LifecycleTimeoutError` 拒絕。獨立的控制器會以非零結束代碼結束。失敗的階段不會發出 `phase-finish`。

已被受理的平行任務會在階段預算內進行等待合併（join）。序列任務則會使用單調遞增的 `performance.now()` 計時，直接接收剩餘的階段預算（受限於任何更短的任務逾時）；若在序列任務開始前階段預算已到期，`LifecycleController` 會發出不帶 `taskName` 的 `phase-timeout` 並拋出 `LifecycleTimeoutError`，而超過任務限制的同步阻塞同樣會在結算時回報。關鍵失敗會保留其原因（cause）；多個失敗會被彙總。`Application` 使用相同的控制器結果，不會建立第二個計時器，也不會從遙測事件進行推斷。無論呼叫端使用的是獨立控制器還是 `Application` 關機任務，都會收到相同的完成契約。

截止時間無法終止任意的 JavaScript 執行或撤回遠端寫入。嵌入式宿主必須將未完成的關機視為失敗，並避免重複使用或處置未完成工作仍可能存取的資源。明確的強制停止策略與優雅完成是分開的。在沒有接收端證據或冪等性契約的情況下，請勿重試逾時的商業副作用。

## 獨立的 `LifecycleController`（`@omnitron-dev/titan/lifecycle`） {#standalone-lifecycle-controller}

未啟動完整 Titan `Application` 的腳本與工作行程（worker process），可以直接從 `@omnitron-dev/titan/lifecycle` 使用相同的分階段關機協調器
（`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`LifecycleControllerOptions`、
`LifecyclePhase`、`LifecyclePhaseEvent`）：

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

在測試中請將 `exitOverride: (code) => false` 傳遞給 `new LifecycleController({ exitOverride: (code) => false })`，讓 `LifecycleController` 回報其結束代碼，而不是終止測試執行器行程。

### 預備工作閘控（`PreparedWork`） {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` 亦匯出 `PreparedWork` 與 `PreparedOperation`，用於將具有副作用的背景工作閘控在已驗證的服務世代（serving-generation）就緒狀態之後（由 Omnitron 的 `activation: 'after-ready'` 行程鉤子 `hooks.prepare(app, signal)` 使用）：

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

`PreparedWork.prepare(fn)` 會提供一個 `AbortSignal` 給 `fn`，驗證回傳的 `PreparedOperation`（`operationId`、`claim`、`activate`、`drain`），並在失敗時自動排空。請在呼叫 `await work.activate()` 之前先呼叫 `await work.claim()`，以確保只有已確認的服務世代會啟用該操作（重複的 RPC 呼叫會加入相同的結果），並在處置提供者之前呼叫 `await work.drain()`，讓已預備或作用中的工作能在關機期間乾淨地結算。

## 強制結束保證 {#the-hard-exit-guarantee}

協調器會為整個關機過程執行一個看門狗（watchdog）計時器：

```typescript
gracefulShutdownTimeout: 30_000  // default
```

如果計時器在關機完成前觸發，行程將以非零結束代碼結束。表現異常的處理常式無法讓行程永遠保持存活。

> **為何這很重要。** 單一個因連線處於半關閉（half-closed）狀態而掛起的 `await db.disconnect()`，就可能導致整個行程死結。在正式環境中，這意味著編排器的重新啟動迴圈停滯、部署卡住、值班人員收到警報。強制結束絕對是更好的選擇：強制結束是可以復原的，而無限期的掛起則無法復原。

## 停用自動繫結 {#disabling-auto-binding}

如果您將 Titan 嵌入較大的 Node.js 行程中（測試架構、其他框架、Electron 轉譯器），請設定 `processHandlers: false`，使 Titan 不會繫結 `SIGTERM` / `SIGINT` / `SIGHUP` 或嚴重錯誤處理常式（由您自行呼叫 `app.stop()`）。`disableGracefulShutdown: true` 則是獨立的設定：它僅會略過植入 Titan 的三個預設關機任務（位於 `ShutdownPriority.Last` 的 `flush-logs`、位於 `ShutdownPriority.High` 的 `close-connections`，以及位於 `ShutdownPriority.VeryHigh` 的 `save-state`）。

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## 可觀測性 {#observability}

關機協調器會透過 Application 事件匯流排發出以下事件：

| 事件 | 酬載 |
| --- | --- |
| `ApplicationEvent.ShutdownStart` | `{ reason, details }` |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }` |
| `ApplicationEvent.ShutdownComplete` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `{ reason, error }` |

各階段的計時會透過 `ApplicationEvent.LifecyclePhaseEvent`（一個包含 `phase`、`kind` 與計時欄位的 `LifecyclePhaseEvent`）傳遞，這正是記錄持續時間直方圖的理想位置。在正式環境中訂閱以記錄關機結果：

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

- **在 `onStop`/`onDestroy` 之外執行長時間運作的工作。** 任何需要在關機時進行清理的工作都應該透過生命週期介面掛載，而不是使用 `setTimeout` 啟動。
- **在關機任務中擷取錯誤並繼續執行。** 失敗的任務應該直接失敗（讓協調器繼續進行或升級處理），而不是靜默吞沒錯誤。協調器本身已經會隔離失敗。
- **在關機期間衍生新的非同步工作。** 框架無法等待您未回傳的 Promise。如果您在關機期間對某些工作使用 `setTimeout`，它將在強制結束時被直接終止。
- **長時間阻塞的同步程式碼。** 協調器只能逾時處理非同步工作。一段 30 秒的同步 CPU 迴圈將無法被中斷。
