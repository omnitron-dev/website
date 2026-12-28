---
sidebar_position: 4
id: "zh-tw/utilities/eventemitter"
slug: "/zh-tw/docs/utilities/eventemitter"
title: "事件發射器 (eventemitter)"
description: "支援平行、序列與歸約模式的非同步事件發射器。"
locale: "zh-tw"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fd6ee606235d437f"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

一個以非同步為優先的事件發射器（自訂實作——不依賴 `eventemitter3`），可在 Node、Bun 與瀏覽器中運作。在標準同步發射器的基礎上加入了平行、序列與歸約發射模式，並提供具備萬用字元、歷史紀錄、指標與排程功能的 `EnhancedEventEmitter` 子類別。

已針對 `packages/eventemitter/src/` 驗證。

## 為何不只使用一般的同步發射器？ {#why-not-just-a-plain-sync-emitter}

Node 內建的 `EventEmitter` 會依註冊順序**同步**呼叫處理函式。這在兩種常見情境下並不適用：

1. **需要平行執行的非同步處理函式**——同步發射不會進行 await；Promise 會直接從 `.emit()` 漏掉。
2. **會產生衍生結果的非同步處理函式**——沒有內建的歸約方式。

此套件同時解決了這兩個問題。它保留了標準的 `on` / `once` / `emit` / `off` 介面；非同步的 `emit*` 方法則是額外擴充的功能。

## 快速開始 {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> 基礎的 `EventEmitter` **並未**針對事件映射表（event map）使用泛型，而是採用寬鬆的 `(event, ...args)` 型別定義。若需要型別安全的映射事件（`emitTyped`）、萬用字元、歷史紀錄與指標功能，請使用下方的 `EnhancedEventEmitter<TEventMap>`。

## 四種發射模式 {#four-emission-patterns}

| 方法 | 行為 | 使用情境 |
| ------ | --------- | -------- |
| `emit(event, ...args)` | 同步執行，回傳 `boolean` | 射後不理（Fire-and-forget）、同步處理函式 |
| `emitParallel(event, ...args)` | 並行等待所有處理函式完成；解析為結果陣列 | 彼此獨立的副作用（寄送電子郵件 + 記錄日誌 + 分析統計） |
| `emitSerial(event, ...args)` | 依註冊順序逐一等待處理函式完成；解析為結果陣列 | 對順序敏感的管線流程 |
| `emitReduce(event, ...args)` | 串接處理函式；每個函式接收前一個函式的回傳值 | 透過中介軟體逐步建構結果 |
| `emitReduceRight(event, ...args)` | 與 `emitReduce` 相同，但以反向順序執行 | 右結合管線流程 |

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

初始值是您在事件名稱之後傳入的引數；每個處理函式都會接收前一個處理函式的**回傳值**作為其引數，採用類似中介軟體的風格。

## 並行數量控制 {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

這能有效避免大量處理函式同時湧入而耗盡有限資源（例如資料庫連線、第三方 API、CPU 密集型工作）。

## 訂閱管理 {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` 會回傳一個 `() => void` 函式——在 React `useEffect` 的清理函式中使用會比 `.off()` 更加簡潔。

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
// history, and metrics.
await bus.emitEnhanced('user.created', user);    // matches
await bus.emitEnhanced('user.deleted', user);    // matches
await bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>`（`EventEmitter` 的子類別）新增了萬用字元與命名空間處理、型別化映射（`onTyped`、`emitTyped`）、增強型處理函式（`onEnhanced`、`subscribeEnhanced`）、確認傳遞（`emitAcknowledged`）、批次處理（`subscribeBatch`）、攔截器（`addInterceptor`）、`throttle`/`debounce`、`dispose()`，以及歷史紀錄、指標與排程功能。其建構子接收 `{ wildcard?, delimiter?, concurrency? }` —— 除非設定 `wildcard: false`，否則預設會啟用萬用字元。請使用 `**` 來跨分隔符號層級進行比對。

> **重要：** 在 `EnhancedEventEmitter` 上呼叫一般的 `.emit(event, ...args)` 時，只會檢查節流／防抖（throttle/debounce）並直接委派給 `super.emit()` —— 它**不會**分派給萬用字元監聽器、附加 `metadata`，也不會記錄歷史紀錄或指標。若要使用這些功能，請改用 `emitEnhanced()`、`emitTyped()` 或 `emitAcknowledged()`。此外請注意，`EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` 接受的引數簽章與基礎的 `EventEmitter.emitReduce(event, ...args)` 不同。

## 歷史紀錄 {#history}

歷史紀錄功能內建於 `EnhancedEventEmitter` 中——啟用後即可進行查詢或重播：

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

預設使用 `MemoryEventStorage`（有限緩衝區）作為底層儲存；您也可以傳入實作了 `EventStorage` 介面的自訂 `storage`。如果您想手動組裝歷史紀錄機制，套件也匯出了 `EventHistory` 與 `MemoryEventStorage` 類別。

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

包含個別事件次數、錯誤次數與延遲時間。底層的收集器類別以 `MetricsCollector` 匯出。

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

`ScheduleOptions` 支援 `{ delay?, at?, cron?, retry? }`。所有已排程的發射皆僅存在於記憶體中，會在處理程序重啟後遺失（TypeScript 介面中雖然存在選用的 `persistent` 欄位，但**尚未實作**）。獨立的 `EventScheduler` 類別——包含 `schedule(event, data, options, emitFn)`、`cancel(id)`、`cancelAll()`——也同樣有匯出。

## 在技術堆疊中的應用位置 {#where-its-used-in-the-stack}

| 模組 | 用途 |
| ------ | -------- |
| `titan-events` | `EventsService` / `EventBusService` 的基礎 |
| `titan-telemetry-relay` | 遙測項目的內部匯流排（EventEmitter 的子類別） |
| Omnitron daemon | 子系統間的訊號傳遞 |
| `titan-pm` | 處理程序生命週期事件（`process:crash`、`pool:scaled` 等） |
| `titan-discovery` | 節點登錄表事件 |

## 何時使用本套件 vs `titan-events` {#when-to-use-this-vs-titan-events}

| 如果您需要… | 請使用 |
| ------- | --- |
| 在單一類別或模組中使用處理程序內的事件發射器 | 直接使用本套件 |
| 具備 DI、結構描述驗證與持久化功能的 Titan 整合模組 | [`titan-events`](../titan/modules/events.mdx) |
| 具備至少一次傳遞保證的跨處理程序事件 | [`titan-notifications`](../titan/modules/notifications.mdx) |

本套件是底層的**基礎元件**；而 `titan-events` 則是圍繞其建立的框架整合模組。

## 效能 {#performance}

| 操作 | 時間 |
| -- | ---- |
| 單次同步 `emit()` | < 1 μs（以 Map 為基礎的監聽器查詢） |
| 含 N 個非同步處理函式的 `emitParallel` | 取決於執行最慢的處理函式 |
| 含 N 個非同步處理函式的 `emitSerial` | 所有處理函式時間總和 + Promise 額外開銷 |
| 萬用字元比對 | 每次發射為 O(handlers)（線性掃描） |
| 訂閱／取消訂閱 | O(1) |

## 延伸閱讀 {#see-also}

- [titan-events](../titan/modules/events.mdx) — 建構於本套件之上的 Titan 模組
- [common](./common.md) — 同系列公用工具（由 `pLimit` 驅動並行限制器）
