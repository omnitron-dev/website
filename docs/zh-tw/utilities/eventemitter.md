---
sidebar_position: 4
id: "zh-tw/utilities/eventemitter"
slug: "/zh-tw/docs/utilities/eventemitter"
title: "eventemitter 事件發射器"
description: "支援平行、循序與歸約模式的非同步事件發射器。"
locale: "zh-tw"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fbf1cccd06851386"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

一個非同步優先的事件發射器（自訂實作——不依賴 `eventemitter3`），可在 Node、Bun 與瀏覽器中運作。在標準同步發射器的基礎上加入了平行、循序與歸約發射模式，並提供支援萬用字元、歷史紀錄、指標與排程的 `EnhancedEventEmitter` 子類別。

已依據 `packages/eventemitter/src/` 驗證。

## 為什麼不只使用一般的同步發射器？ {#why-not-just-a-plain-sync-emitter}

Node 內建的 `EventEmitter` 會依照註冊順序**同步**呼叫處理常式。這在兩種常見情境下並不適用：

1. **需要平行執行的非同步處理常式**——同步發射不會進行等待；Promise 會在呼叫 `.emit()` 後被直接略過。
2. **會產生衍生結果的非同步處理常式**——內建機制並沒有提供歸約（reduce）的方法。

本套件同時解決了這兩個問題。標準的 `on` / `once` / `emit` / `off` 介面皆予以保留；非同步的 `emit*` 方法則為額外擴充。

## 快速開始 {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> 基礎的 `EventEmitter` **並未**針對事件對映表使用泛型，而是採用寬鬆的 `(event, ...args)` 型別定義。若需要型別安全的對映事件（`emitTyped`）、萬用字元、歷史紀錄與指標功能，請使用下方的 `EnhancedEventEmitter<TEventMap>`。

## 四種發射模式 {#four-emission-patterns}

| 方法 | 行為 | 使用情境 |
| ------ | --------- | -------- |
| `emit(event, ...args)` | 同步執行，回傳 `boolean` | 即發即棄（Fire-and-forget）、同步處理常式 |
| `emitParallel(event, ...args)` | 並行等待所有處理常式；解析為結果陣列 | 彼此獨立的副作用（電子郵件 + 日誌 + 分析） |
| `emitSerial(event, ...args)` | 依註冊順序逐一等待處理常式；解析為結果陣列 | 具順序相依性的管線 |
| `emitReduce(event, ...args)` | 串聯處理常式；每個處理常式接收前一個的回傳值 | 透過中介軟體逐步建構結果 |
| `emitReduceRight(event, ...args)` | 與 `emitReduce` 類似，但以相反順序執行 | 右結合管線 |

### `emitParallel` {#emitparallel}

```typescript
bus.on('order.placed', async (order) => sendConfirmation(order));
bus.on('order.placed', async (order) => updateInventory(order));
bus.on('order.placed', async (order) => trackAnalytics(order));

await bus.emitParallel('order.placed', order);
// All three handlers run concurrently; resolves when all complete.
// If any throws, the others still run; the error propagates.
```

### `emitSerial` {#emitserial}

```typescript
bus.on('migration.run', async () => createTables());
bus.on('migration.run', async () => seedDefaults());
bus.on('migration.run', async () => buildIndexes());

await bus.emitSerial('migration.run');
// Runs in order; awaits each before next.
// If one throws, subsequent handlers don't run.
```

### `emitReduce` {#emitreduce}

```typescript
bus.on('request.transform', async (req) => ({ ...req, signed: true }));
bus.on('request.transform', async (req) => ({ ...req, compressed: true }));
bus.on('request.transform', async (req) => ({ ...req, retries: 3 }));

const final = await bus.emitReduce('request.transform', initialReq);
// final = { ...initialReq, signed: true, compressed: true, retries: 3 }
```

初始值（seed）為您在事件名稱之後傳入的引數；每個處理常式都會將前一個處理常式的**回傳值**作為其引數接收，採用中介軟體風格的運作方式。

## 並行控制 {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

這有助於避免大量處理常式同時湧入而耗盡有限資源（例如資料庫連線、第三方 API 或 CPU 密集型作業）。

## 訂閱管理 {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` 會回傳一個 `() => void` 函式——在 React 的 `useEffect` 清理函式中比 `.off()` 更加簡潔。

## 萬用字元訂閱 {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

// Use emitEnhanced() / emitTyped() / emitAcknowledged() — plain sync emit()
// delegates to base EventEmitter.emit() and skips wildcards, metadata,
// history, and metrics. Note: emitEnhanced() and emitTyped() are synchronous
// and return boolean (only emitAcknowledged() returns Promise<void>).
bus.emitEnhanced('user.created', user);    // matches
bus.emitEnhanced('user.deleted', user);    // matches
bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>`（`EventEmitter` 的子類別）加入了萬用字元與命名空間處理、具型別的事件對映（`onTyped`、`emitTyped`）、增強型處理常式（`onEnhanced`、`subscribeEnhanced`）、確認傳遞（`emitAcknowledged`，可接受靜態 `DeliverySubscriptions` 或延遲求值的 `() => DeliverySubscriptions` 提供函式——該函式會在 `before` 攔截器完成後執行一次，並透過 `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')` 將其傳遞協定繫結至所屬類別）、批次處理（`subscribeBatch`）、攔截器（`addInterceptor`）、`throttle`/`debounce`、`dispose()`，以及歷史紀錄、指標與排程功能。其建構函式接受 `{ wildcard?, delimiter?, concurrency? }`——除非設定 `wildcard: false`，否則預設啟用萬用字元。使用 `**` 可跨越多層分隔符進行比對。

> **重要提醒：** 在 `EnhancedEventEmitter` 上直接呼叫一般的 `.emit(event, ...args)` 僅會檢查 throttle/debounce 並直接委派給 `super.emit()`——它**絕對不會**派送萬用字元監聽器、附加 `metadata`，也不會記錄歷史紀錄或指標。若要使用這些功能，請改用 `emitEnhanced()`、`emitTyped()` 或 `emitAcknowledged()`。此外請注意，`EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` 的引數簽章與基礎 `EventEmitter.emitReduce(event, ...args)` 不同。

## 歷史紀錄 {#history}

`EnhancedEventEmitter` 內建了歷史紀錄功能——只需啟用即可進行查詢或重播：

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

預設由 `MemoryEventStorage`（有限容量的緩衝區）提供支援；您也可以傳入實作 `EventStorage` 介面的自訂 `storage`。若想手動串接歷史紀錄功能，本套件亦匯出了 `EventHistory` 與 `MemoryEventStorage` 類別。在 `enableHistory` 中設定 `metadataOnly: true` 後即會鎖定生效，儲存的項目將省略事件酬載（此時呼叫 `replay()` 會擲出 `'Cannot replay metadata-only history'` 錯誤）。另請注意，`EmitOptions.propagate`、`WildcardOptions.maxListeners`、`ListenerOptions.priority`、`ListenerOptions.circuitBreaker` 與 `ErrorHandlingOptions` 在 `v0.4.47` 的型別定義中皆標記為 `NOT IMPLEMENTED`（尚未實作）。

## 指標 {#metrics}

`EnhancedEventEmitter` 同樣內建了指標收集功能：

```typescript
const bus = new EnhancedEventEmitter();
bus.enableMetrics({ slowThreshold: 100, sampleRate: 1 });

// Some time later:
const m = bus.getMetrics();
// {
//   eventsEmitted, eventsFailed,
//   eventCounts:       Map<event, count>,
//   errorCounts:       Map<event, count>,
//   avgProcessingTime: Map<event, ms>,
//   slowestEvents:     Array<{ event, duration }>,
//   listenerCount:     Map<event, count>,
//   memoryUsage,
// }

bus.getMetricsSummary();   // human-readable string
```

提供各事件的觸發次數、錯誤次數與延遲統計。底層的收集器類別亦以 `MetricsCollector` 匯出。

## 排程發射 {#scheduled-emissions}

`EnhancedEventEmitter` 透過 `schedule()` 內建了排程發射功能：

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` 支援 `{ delay?, at?, cron?, retry? }`。所有排程發射皆嚴格存放於記憶體中，行程重新啟動後便會遺失（TypeScript 介面中僅存在一個選用的 `persistent` 欄位，該功能**尚未實作**）。請注意，`EventScheduler` 的 `cron` 解析器只是一個極簡存根（stub），僅能辨識四個字面運算式（`'* * * * *'`、`'*/5 * * * *'`、`'0 * * * *'`、`'0 0 * * *'`），其餘任何 cron 字串都會靜默退回為 1 小時間隔——正式環境的 cron 排程作業請改用 [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx)。獨立的 `EventScheduler` 類別——包含 `schedule(event, data, options, emitFn)`、`cancel(id)`、`cancelAll()`——亦一併匯出。

## 在堆疊中的應用位置 {#where-its-used-in-the-stack}

| 模組 | 用途 |
| ------ | -------- |
| `titan-events` | `EventsService` / `EventBusService` 的基礎 |
| `titan-telemetry-relay` | 遙測項目的內部匯流排（EventEmitter 的子類別） |
| Omnitron daemon | 子系統之間的訊號傳遞 |
| `titan-pm` | 行程生命週期事件（`process:crash`、`pool:scaled` 等） |
| `titan-discovery` | 節點登錄事件 |

## 何時使用此套件與 `titan-events` {#when-to-use-this-vs-titan-events}

| 若您需要… | 請使用 |
| ------- | --- |
| 在單一類別或模組中使用行程內發射器 | 直接使用本套件 |
| 需要具備 DI、結構描述驗證與持久化的 Titan 整合模組 | [`titan-events`](../titan/modules/events.mdx) |
| 需要具備至少一次傳遞保證的跨行程事件 | [`titan-notifications`](../titan/modules/notifications.mdx) |

本套件是底層的**基礎元件（primitive）**；`titan-events` 則是圍繞其建構的框架整合層。

## 效能 {#performance}

| 操作 | 時間 |
| -- | ---- |
| 單次同步 `emit()` | < 1 μs（以 Map 為基礎的監聽器查詢） |
| 包含 N 個非同步處理常式的 `emitParallel` | 取決於最慢的處理常式 |
| 包含 N 個非同步處理常式的 `emitSerial` | 所有處理常式時間總和 + Promise 額外負荷 |
| 萬用字元比對 | 每次發射為 O(handlers)（線性掃描） |
| 訂閱 / 取消訂閱 | O(1) |

## 延伸閱讀 {#see-also}

- [titan-events](../titan/modules/events.mdx) — 建構於此套件之上的 Titan 模組
- [common](./common.md) — 同級公用程式庫（其中的 `pLimit` 為並行限制器提供支援）
