---
sidebar_position: 4
id: "zh-tw/utilities/eventemitter"
slug: "/zh-tw/docs/utilities/eventemitter"
title: "事件發射器（eventemitter）"
description: "支援平行、序列與歸約模式的非同步事件發射器。"
locale: "zh-tw"
canonicalId: "utilities/eventemitter"
canonicalSha256: "eed3481b70e18c44"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

一款以非同步為優先的事件發射器（自行實作，不依賴 `eventemitter3`），適用於 Node、Bun 與瀏覽器環境。在標準同步發射器的基礎上增加了平行、序列與歸約發射模式，並提供支援萬用字元、歷史紀錄、指標與排程的 `EnhancedEventEmitter` 子類別。

已依據 `packages/eventemitter/src/` 驗證。

## 為何不直接使用一般的同步發射器？ {#why-not-just-a-plain-sync-emitter}

Node 內建的 `EventEmitter` 會依註冊順序**同步**呼叫處理函式。這在兩種常見情境下並不適用：

1. **需要平行執行的非同步處理函式**——同步發射不會進行 await，Promise 會直接穿過 `.emit()` 而未被等待。
2. **會產生衍生結果的非同步處理函式**——內建機制並沒有提供歸約（reduce）的方式。

本套件同時解決了這兩個問題。標準的 `on` / `once` / `emit` / `off` 介面皆完整保留，並額外提供非同步的 `emit*` 方法。

## 快速開始 {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> 基礎的 `EventEmitter` **並非**針對事件映射（event map）設計的泛型類別，而是採用寬鬆的 `(event, ...args)` 型別定義。若需要型別安全的映射事件（`emitTyped`）、萬用字元、歷史紀錄與指標功能，請使用下方的 `EnhancedEventEmitter<TEventMap>`。

## 四種發射模式 {#four-emission-patterns}

| 方法 | 行為 | 使用情境 |
| ---- | ---- | -------- |
| `emit(event, ...args)` | 同步執行，回傳 `boolean` | 射後不理（fire-and-forget）、同步處理函式 |
| `emitParallel(event, ...args)` | 並行 await 所有處理函式；解析為結果陣列 | 彼此獨立的副作用（電子郵件 + 日誌 + 分析） |
| `emitSerial(event, ...args)` | 依註冊順序逐一 await 處理函式；解析為結果陣列 | 對順序敏感的處理管線 |
| `emitReduce(event, ...args)` | 串聯處理函式；每個函式接收前一個的回傳值 | 透過中介軟體逐步建構結果 |
| `emitReduceRight(event, ...args)` | 與 `emitReduce` 相同，但以相反順序執行 | 右結合處理管線 |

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

初始值（seed）即為您在事件名稱之後傳入的參數；每個處理函式都會接收前一個處理函式的**回傳值**作為其參數，採用類似中介軟體的風格。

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

適用於避免大量處理函式同時湧入而耗盡有限資源（例如資料庫連線、第三方 API、CPU 密集型工作）。

## 訂閱管理 {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` 會回傳一個 `() => void` 函式——在 React `useEffect` 的清除函式中使用比 `.off()` 更簡潔。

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

`EnhancedEventEmitter<TEventMap>`（`EventEmitter` 的子類別）新增了萬用字元與命名空間處理、強型別事件映射（`onTyped`、`emitTyped`）、增強型處理函式（`onEnhanced`、`subscribeEnhanced`）、確認傳遞（`emitAcknowledged`，可接受靜態 `DeliverySubscriptions` 或惰性 `() => DeliverySubscriptions` 提供者，後者會在 `before` 攔截器完成後評估一次，並透過 `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')` 將其傳遞協定繫結至所屬類別）、批次處理（`subscribeBatch`）、攔截器（`addInterceptor`）、`throttle`/`debounce`、`dispose()`，以及歷史紀錄、指標與排程功能。其建構子接受 `{ wildcard?, delimiter?, concurrency? }`——除非指定 `wildcard: false`，否則預設啟用萬用字元。使用 `**` 可跨分隔符層級進行比對。

> **重要：** 在 `EnhancedEventEmitter` 上直接呼叫一般的 `.emit(event, ...args)` 僅會檢查節流／防抖（throttle/debounce）並直接委派給 `super.emit()`——它**絕不會**分派萬用字元監聽器、附加 `metadata`，也不會記錄歷史紀錄或指標。若要使用這些功能，請改用 `emitEnhanced()`、`emitTyped()` 或 `emitAcknowledged()`。另請注意，`EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` 的參數簽章與基礎類別 `EventEmitter.emitReduce(event, ...args)` 不同。

## 歷史紀錄 {#history}

歷史紀錄功能內建於 `EnhancedEventEmitter` 中——啟用後即可查詢或重播：

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: /^user\./ });   // EventFilter: { event?: string (substring) | RegExp, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

預設底層使用 `MemoryEventStorage`（有限緩衝區）；您也可以傳入實作 `EventStorage` 介面的自訂 `storage`。若想手動接線整合歷史紀錄，套件亦匯出了 `EventHistory` 與 `MemoryEventStorage` 類別。在 `enableHistory` 中設定 `metadataOnly: true` 一旦啟用便具有黏著性，且儲存的項目將省略事件酬載（payload）（此時呼叫 `replay()` 會拋出 `'Cannot replay metadata-only history'`）。另請注意，在 `v0.4.49` 中，`EmitOptions.propagate`、`WildcardOptions.maxListeners`、`ListenerOptions.priority`、`ListenerOptions.circuit` 與 `ErrorHandlingOptions` 在型別定義上皆標註為 `NOT IMPLEMENTED`。

## 指標 {#metrics}

指標功能同樣內建於 `EnhancedEventEmitter` 中：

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

包含各事件的觸發次數、錯誤次數與延遲時間。底層的收集器類別亦以 `MetricsCollector` 匯出。

## 排程發射 {#scheduled-emissions}

排程功能透過 `schedule()` 內建於 `EnhancedEventEmitter` 中：

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` 支援 `{ delay?, at?, cron?, retry? }`。所有排程發射皆完全保存在記憶體中，處理程序重新啟動後即會遺失（TypeScript 介面中雖有選用的 `persistent` 欄位，但僅存在於型別定義中且**尚未實作**）。請注意，`EventScheduler` 的 `cron` 解析器僅是一個極簡的 stub，只辨識四種固定字面運算式（`'* * * * *'`、`'*/5 * * * *'`、`'0 * * * *'`、`'0 0 * * *'`），遇到其他任何 cron 字串時會靜默退回為 1 小時間隔——正式環境的排程工作請使用 [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx)。獨立的 `EventScheduler` 類別——包含 `schedule(event, data, options, emitFn)`、`cancel(id)`、`cancelAll()`——亦一併匯出。

## 在技術堆疊中的應用位置 {#where-its-used-in-the-stack}

| 模組 | 用途 |
| ---- | ---- |
| `titan-events` | `EventsService` / `EventBusService` 的基礎 |
| `titan-telemetry-relay` | 遙測項目的內部匯流排（EventEmitter 的子類別） |
| Omnitron 常駐程式 | 子系統間的訊號傳遞 |
| `titan-pm` | 處理程序生命週期事件（`process:crash`、`pool:scaled` 等） |
| `titan-discovery` | 節點登錄事件 |

## 本套件與 `titan-events` 的使用時機 {#when-to-use-this-vs-titan-events}

| 若您需要… | 請使用 |
| --------- | ------ |
| 在單一類別或模組中使用同處理程序內的發射器 | 直接使用本套件 |
| 具備依賴注入（DI）、結構描述驗證與持久化能力的 Titan 整合模組 | [`titan-events`](../titan/modules/events.mdx) |
| 具備「至少一次」傳遞保證的跨處理程序事件 | [`titan-notifications`](../titan/modules/notifications.mdx) |

本套件是底層的**基礎原語**；`titan-events` 則是建立在其上的框架整合層。

## 效能 {#performance}

| 操作 | 時間 |
| ---- | ---- |
| 單次同步 `emit()` | < 1 μs（以 Map 為底層的監聽器查詢） |
| 含 N 個非同步處理函式的 `emitParallel` | 取決於執行最慢的處理函式 |
| 含 N 個非同步處理函式的 `emitSerial` | 所有處理函式耗時總和 + Promise 額外開銷 |
| 萬用字元比對 | 每次發射為 O(handlers)（線性掃描） |
| 訂閱 / 取消訂閱 | O(1) |

## 延伸閱讀 {#see-also}

- [titan-events](../titan/modules/events.mdx) — 建立於本套件之上的 Titan 模組
- [common](./common.md) — 姊妹工具套件（`pLimit` 為並行限制器的底層實作）
