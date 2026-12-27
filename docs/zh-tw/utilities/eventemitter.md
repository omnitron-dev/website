---
sidebar_position: 4
id: "zh-tw/utilities/eventemitter"
slug: "/zh-tw/docs/utilities/eventemitter"
title: "事件發射器（eventemitter）"
description: "支援平行、循序與歸約模式的非同步事件發射器。"
locale: "zh-tw"
canonicalId: "utilities/eventemitter"
canonicalSha256: "68f3d536b02008db"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

這是一個以非同步為優先的事件發射器（自訂實作，不依賴 `eventemitter3` 套件），可在 Node、Bun 與瀏覽器中運作。它在標準同步發射器的基礎上新增了平行、循序與歸約發射模式，並提供具備萬用字元、歷史紀錄、指標與排程功能的 `EnhancedEventEmitter` 子類別。

已依據 `packages/eventemitter/src/` 進行驗證。

## 為何不只使用一般的同步發射器？ {#why-not-just-a-plain-sync-emitter}

Node 內建的 `EventEmitter` 會依照註冊順序**同步**呼叫處理函式。這在兩種常見情境下並不適用：

1. **需要平行執行的非同步處理函式** — 同步發射不會等待（await）；Promise 會直接略過 `.emit()`。
2. **會產生衍生結果的非同步處理函式** — 內建實作沒有提供歸約機制。

本套件同時解決了這兩個問題。它保留了標準的 `on` / `once` / `emit` / `off` 介面，並額外擴充了非同步的 `emit*` 方法。

## 快速開始 {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> 基礎的 `EventEmitter` **並未**針對事件映射表進行泛型化，而是使用寬鬆的 `(event, ...args)` 型別定義。若需要型別安全的映射事件（`emitTyped`）、萬用字元、歷史紀錄與指標功能，請使用下方的 `EnhancedEventEmitter<TEventMap>`。

## 四種發射模式 {#four-emission-patterns}

| 方法 | 行為 | 使用情境 |
| ------ | --------- | -------- |
| `emit(event, ...args)` | 同步執行，回傳 `boolean` | 射後不理（Fire-and-forget）、同步處理函式 |
| `emitParallel(event, ...args)` | 同時並行等待所有處理函式完成；解析為包含所有結果的陣列 | 彼此獨立的副作用（電子郵件 + 日誌 + 分析追蹤） |
| `emitSerial(event, ...args)` | 依照註冊順序逐一等待處理函式完成；解析為包含所有結果的陣列 | 對執行順序敏感的管線 |
| `emitReduce(event, ...args)` | 串聯處理函式；每個函式都會接收前一個函式的回傳值 | 透過中介軟體逐步建構結果 |
| `emitReduceRight(event, ...args)` | 與 `emitReduce` 相同，但順序相反 | 右結合管線 |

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

事件名稱後方傳入的引數即為初始種子值；每個處理函式都會接收前一個函式的**回傳值**作為其引數，採用中介軟體風格的運作方式。

## 併發控制 {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

這在避免處理函式同時湧入而耗盡有限資源（例如資料庫連線、第三方 API、CPU 密集型工作）時非常實用。

## 訂閱管理 {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` 會回傳一個 `() => void` 函式 — 在 React 的 `useEffect` 清理函式中比 `.off()` 更加簡潔。

## 萬用字元訂閱 {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

bus.emit('user.created', user);    // matches
bus.emit('user.deleted', user);    // matches
bus.emit('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter`（`EventEmitter` 的子類別）新增了萬用字元與命名空間處理功能，以及歷史紀錄、指標與排程功能。其建構函式接受 `{ wildcard?, delimiter?, concurrency? }` 選項 — 除非指定 `wildcard: false`，否則預設啟用萬用字元。可使用 `**` 跨越多層分隔符進行匹配。

## 歷史紀錄 {#history}

歷史紀錄功能內建於 `EnhancedEventEmitter` 中 — 只需啟用即可進行查詢或重播：

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

bus.emit('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

預設由 `MemoryEventStorage`（有限容量的緩衝區）支援；您也可以傳入實作了 `EventStorage` 介面的自訂 `storage`。如果您想手動串接歷史紀錄功能，套件亦匯出了 `EventHistory` 與 `MemoryEventStorage` 類別。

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

包含個別事件次數、錯誤次數與延遲時間。底層的收集器類別亦以 `MetricsCollector` 匯出。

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

`ScheduleOptions` 的型別為 `{ delay?, at?, cron?, retry?, persistent? }`。此外亦匯出了獨立的 `EventScheduler` 類別，提供 `schedule(event, data, options, emitFn)`、`cancel(id)` 與 `cancelAll()` 方法。

## 在技術堆疊中的應用位置 {#where-its-used-in-the-stack}

| 模組 | 用途 |
| ------ | -------- |
| `titan-events` | `EventsService` / `EventBusService` 的基礎 |
| `titan-telemetry-relay` | 遙測項目的內部匯流排（EventEmitter 的子類別） |
| Omnitron 常駐程式 | 子系統之間的訊號傳遞 |
| `titan-pm` | 程序生命週期事件（`process:crash`、`pool:scaled` 等） |
| `titan-discovery` | 節點登錄事件 |

## 何時使用本套件 vs `titan-events` {#when-to-use-this-vs-titan-events}

| 若您需要… | 請使用 |
| ------- | --- |
| 在單一類別或模組中使用同程序事件發射器 | 直接使用本套件 |
| 與 Titan 整合的模組，具備 DI、結構描述驗證與持久化 | [`titan-events`](../titan/modules/events.mdx) |
| 具備至少一次（at-least-once）傳遞保證的跨程序事件 | [`titan-notifications`](../titan/modules/notifications.mdx) |

本套件為底層**原語**；`titan-events` 則是圍繞它建構的框架整合模組。

## 效能 {#performance}

| 操作 | 時間 |
| -- | ---- |
| 單次同步 `emit()` | < 1 μs（基於 Map 的監聽器查詢） |
| 含 N 個非同步處理函式的 `emitParallel` | 取決於最慢的處理函式 |
| 含 N 個非同步處理函式的 `emitSerial` | 所有處理函式耗時總和 + Promise 額外開銷 |
| 萬用字元匹配 | 每次發射為 O(handlers)（線性掃描） |
| 訂閱 / 取消訂閱 | O(1) |

## 延伸閱讀 {#see-also}

- [titan-events](../titan/modules/events.mdx) — 建構於本套件之上的 Titan 模組
- [common](./common.md) — 同系列公用程式套件（其中 `pLimit` 為併發限制器的底層實作）
