---
sidebar_position: 4
id: "zh-tw/utilities/eventemitter"
slug: "/zh-tw/docs/utilities/eventemitter"
title: "事件發射器"
description: "支援平行、循序與歸約模式的非同步事件發射器。"
locale: "zh-tw"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fffd34ced15dffa7"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

以非同步為優先設計的事件發射器（自訂實作，不相依於 `eventemitter3`），可在 Node、Bun 與瀏覽器中運作。在標準同步事件發射器的基礎上新增了平行／循序／歸約發射模式，並提供支援萬用字元、歷史紀錄、指標與排程功能的 `EnhancedEventEmitter` 子類別。

已依據 `packages/eventemitter/src/` 驗證。

## 為何不只使用單純的同步事件發射器？ {#why-not-just-a-plain-sync-emitter}

Node 內建的 `EventEmitter` 會依註冊順序**同步**呼叫處理常式。這在兩種常見情境下並不適用：

1. **需要平行執行的非同步處理常式** — 同步發射不會等待非同步操作完成，Promise 會直接從 `.emit()` 略過。
2. **需要產生衍生結果的非同步處理常式** — 內建實作沒有提供歸約（reduce）機制。

此套件同時解決了這兩個問題。它完整保留了標準的 `on` / `once` / `emit` / `off` 介面，並額外提供非同步的 `emit*` 方法。

## 快速入門 {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> 基礎的 `EventEmitter` **並非**針對事件映射表設計的泛型類別，而是採用寬鬆的 `(event, ...args)` 型別定義。若需要型別安全的事件映射（`emitTyped`）、萬用字元、歷史紀錄與指標功能，請使用下方的 `EnhancedEventEmitter<TEventMap>`。

## 四種發射模式 {#four-emission-patterns}

| 方法 | 行為 | 使用情境 |
| ---- | ---- | -------- |
| `emit(event, ...args)` | 同步執行，回傳 `boolean` | 射後不理（Fire-and-forget）、同步處理常式 |
| `emitParallel(event, ...args)` | 並行等待所有處理常式完成；解析為包含所有結果的陣列 | 彼此獨立的副作用（例如電子郵件 + 日誌 + 分析） |
| `emitSerial(event, ...args)` | 依註冊順序逐一等待處理常式完成；解析為包含所有結果的陣列 | 對執行順序敏感的管線 |
| `emitReduce(event, ...args)` | 串聯處理常式；每個處理常式接收前一個的回傳值 | 透過中介軟體逐步建構結果 |
| `emitReduceRight(event, ...args)` | 與 `emitReduce` 相同，但以相反順序執行 | 右結合管線 |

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

初始值為你在事件名稱之後傳入的引數；每個處理常式都會接收前一個處理常式的**回傳值**作為其引數，運作方式類似中介軟體。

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

這對於避免大量處理常式同時湧入而耗盡有限資源（例如資料庫連線、第三方 API 或 CPU 密集型工作）非常有用。

## 訂閱管理 {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` 會回傳一個 `() => void` 函式，在 React 的 `useEffect` 清理函式中使用時，比 `.off()` 更加簡潔。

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

`EnhancedEventEmitter<TEventMap>`（`EventEmitter` 的子類別）新增了萬用字元與命名空間處理、具型別的事件映射（`onTyped`、`emitTyped`）、增強型處理常式（`onEnhanced`、`subscribeEnhanced`）、確認傳遞（`emitAcknowledged`，可接受靜態 `DeliverySubscriptions` 或延遲求值的 `() => DeliverySubscriptions` 提供者，後者會在 `before` 攔截器完成後求值一次，並透過 `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')` 將其傳遞協定繫結至所屬類別）、批次處理（`subscribeBatch`）、攔截器（`addInterceptor`）、`throttle`/`debounce`、`dispose()`，以及歷史紀錄、指標與排程功能。其建構子接收 `{ wildcard?, delimiter?, concurrency? }` —— 除非明確設定 `wildcard: false`，否則預設啟用萬用字元。使用 `**` 可跨分隔符號層級進行比對。

> **重要事項：**在 `EnhancedEventEmitter` 上呼叫單純的 `.emit(event, ...args)` 時，只會檢查節流／防抖（throttle/debounce）並直接委派給 `super.emit()` —— 它**絕對不會**分派給萬用字元監聽器、附加 `metadata`，也不會記錄歷史紀錄或指標。若要使用這些功能，請改用 `emitEnhanced()`、`emitTyped()` 或 `emitAcknowledged()`。此外請注意，`EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` 的引數簽章與基礎類別 `EventEmitter.emitReduce(event, ...args)` 不同。

## 歷史紀錄 {#history}

歷史紀錄功能已內建於 `EnhancedEventEmitter` 中 —— 啟用後即可進行查詢或重播：

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

預設由 `MemoryEventStorage`（具容量上限的緩衝區）支援；你也可以傳入實作 `EventStorage` 介面的自訂 `storage`。若需要手動組裝歷史紀錄功能，套件亦匯出了 `EventHistory` / `MemoryEventStorage` 類別。

## 指標 {#metrics}

指標功能同樣已內建於 `EnhancedEventEmitter` 中：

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

包含各事件的觸發次數、錯誤次數與延遲時間。底層收集器類別以 `MetricsCollector` 名稱匯出。

## 排程發射 {#scheduled-emissions}

排程功能已透過 `schedule()` 內建於 `EnhancedEventEmitter` 中：

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` 支援 `{ delay?, at?, cron?, retry? }`。所有排程發射皆嚴格存放於記憶體中，並會在處理程序重啟時遺失（TypeScript 介面上雖存在一個可選的 `persistent` 欄位，但**尚未實作**）。獨立的 `EventScheduler` 類別 —— 包含 `schedule(event, data, options, emitFn)`、`cancel(id)`、`cancelAll()` —— 亦有匯出供單獨使用。

## 在技術堆疊中的應用位置 {#where-its-used-in-the-stack}

| 模組 | 用途 |
| ---- | ---- |
| `titan-events` | `EventsService` / `EventBusService` 的基礎 |
| `titan-telemetry-relay` | 遙測項目的內部匯流排（EventEmitter 的子類別） |
| Omnitron daemon | 子系統間的訊號傳遞 |
| `titan-pm` | 處理程序生命週期事件（`process:crash`、`pool:scaled` 等） |
| `titan-discovery` | 節點登錄檔事件 |

## 何時使用此套件與 `titan-events` {#when-to-use-this-vs-titan-events}

| 若你需要… | 請使用 |
| --------- | ------ |
| 在單一類別／模組中使用處理程序內的事件發射器 | 直接使用此套件 |
| 整合 Titan 且具備 DI、結構描述驗證與持久化功能的模組 | [`titan-events`](../titan/modules/events.mdx) |
| 具備至少一次傳遞（at-least-once delivery）保證的跨處理程序事件 | [`titan-notifications`](../titan/modules/notifications.mdx) |

此套件是底層的**基礎原語**；而 `titan-events` 則是建立在其周圍的框架整合層。

## 效能表現 {#performance}

| 操作 | 時間 |
| ---- | ---- |
| 單次同步 `emit()` | < 1 μs（以 Map 為基礎的監聽器查找） |
| 含 N 個非同步處理常式的 `emitParallel` | 取決於執行最慢的處理常式 |
| 含 N 個非同步處理常式的 `emitSerial` | 所有處理常式時間總和 + Promise 額外開銷 |
| 萬用字元比對 | 每次發射為 O(handlers)（線性掃描） |
| 訂閱 / 取消訂閱 | O(1) |

## 延伸閱讀 {#see-also}

- [titan-events](../titan/modules/events.mdx) — 建置於此套件之上的 Titan 模組
- [common](./common.md) — 同級公用程式套件（其中 `pLimit` 為並行限制器的底層實作）
