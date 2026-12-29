---
sidebar_position: 4
id: "zh/utilities/eventemitter"
slug: "/zh/docs/utilities/eventemitter"
title: "事件发射器 (eventemitter)"
description: "支持并行、串行与归约模式的异步事件发射器。"
locale: "zh"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fffd34ced15dffa7"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

这是一个异步优先的事件发射器（自主实现——不依赖 `eventemitter3`），可在 Node、Bun 和浏览器中运行。它在标准同步发射器的基础上增加了并行/串行/归约（reduce）发射模式，并提供了支持通配符、历史记录、指标和调度的 `EnhancedEventEmitter` 子类。

已基于 `packages/eventemitter/src/` 验证。

## 为何不直接使用普通的同步发射器？ {#why-not-just-a-plain-sync-emitter}

Node 内置的 `EventEmitter` 会按注册顺序**同步**调用处理程序。这在两种常见场景下无法满足需求：

1. **需要并行运行的异步处理程序**——同步发射不会等待（await）；Promise 会直接从 `.emit()` 中漏过。
2. **需要生成派生结果的异步处理程序**——没有内置的归约（reduce）方式。

本包同时解决了这两个问题。原有的 `on` / `once` / `emit` / `off` 接口保持不变；异步的 `emit*` 方法作为增量扩展提供。

## 快速开始 {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> 基础的 `EventEmitter` **并非**针对事件映射表的泛型类，它使用的是宽松的 `(event, ...args)` 类型签名。如需类型安全的映射事件（`emitTyped`）、通配符、历史记录和指标功能，请使用下文介绍的 `EnhancedEventEmitter<TEventMap>`。

## 四种发射模式 {#four-emission-patterns}

| 方法 | 行为 | 适用场景 |
| ------ | --------- | -------- |
| `emit(event, ...args)` | 同步执行，返回 `boolean` | 即发即忘（fire-and-forget）、同步处理程序 |
| `emitParallel(event, ...args)` | 并发等待所有处理程序完成；解析为包含各结果的数组 | 相互独立的副作用（邮件 + 日志 + 分析统计） |
| `emitSerial(event, ...args)` | 按注册顺序逐个等待处理程序完成；解析为包含各结果的数组 | 对执行顺序敏感的流水线 |
| `emitReduce(event, ...args)` | 链式调用处理程序；每个处理程序接收前一个处理程序的返回值 | 通过中间件逐步构建结果 |
| `emitReduceRight(event, ...args)` | 与 `emitReduce` 类似，但按逆序执行 | 右结合流水线 |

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

初始种子值（seed）是您在事件名称之后传入的参数；每个处理程序都会接收前一个处理程序的**返回值**作为其参数，风格类似于中间件。

## 并发控制 {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

这在避免大量处理程序同时冲击受限资源（如数据库连接、第三方 API、CPU 密集型任务）时非常有用。

## 订阅管理 {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` 会返回一个 `() => void` 函数——在 React `useEffect` 的清理逻辑中使用它比调用 `.off()` 更加简洁。

## 通配符订阅 {#wildcard-subscriptions}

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

`EnhancedEventEmitter<TEventMap>`（`EventEmitter` 的子类）新增了通配符与命名空间处理、类型化映射（`onTyped`、`emitTyped`）、增强型处理程序（`onEnhanced`、`subscribeEnhanced`）、确认投递（`emitAcknowledged`，接受静态 `DeliverySubscriptions` 或惰性 `() => DeliverySubscriptions` 提供器——该提供器会在 `before` 拦截器完成后求值一次，并通过 `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')` 将其投递协议绑定到所属类）、批处理（`subscribeBatch`）、拦截器（`addInterceptor`）、节流/防抖（`throttle`/`debounce`）、`dispose()`，以及历史记录、指标和调度功能。其构造函数接收 `{ wildcard?, delimiter?, concurrency? }`——除非显式设置 `wildcard: false`，否则默认启用通配符。使用 `**` 可跨分隔符层级进行匹配。

> **重要提示：** 在 `EnhancedEventEmitter` 上直接调用普通的 `.emit(event, ...args)` 只会检查节流/防抖并直接委托给 `super.emit()`——它**绝不会**分发通配符监听器、附加 `metadata` 或记录历史记录与指标。如需使用这些特性，请调用 `emitEnhanced()`、`emitTyped()` 或 `emitAcknowledged()`。此外请注意，`EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` 的参数签名与基类 `EventEmitter.emitReduce(event, ...args)` 不同。

## 历史记录 {#history}

历史记录功能已内置于 `EnhancedEventEmitter` 中——启用后即可查询或重放：

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

默认由 `MemoryEventStorage`（一个有界缓冲区）提供支持；您也可以传入实现 `EventStorage` 接口的自定义 `storage`。如果您希望手动组装历史记录功能，本包也导出了 `EventHistory` / `MemoryEventStorage` 类。

## 指标 {#metrics}

指标功能同样已内置于 `EnhancedEventEmitter` 中：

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

支持按事件统计次数、错误次数和延迟。底层的收集器类以 `MetricsCollector` 的名称导出。

## 定时发射 {#scheduled-emissions}

定时调度功能通过 `schedule()` 内置在 `EnhancedEventEmitter` 中：

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` 支持 `{ delay?, at?, cron?, retry? }`。所有定时发射均严格保存在内存中，并在进程重启时丢失（TypeScript 接口上存在一个可选的 `persistent` 字段，但该字段**尚未实现**）。此外还导出了独立的 `EventScheduler` 类——提供 `schedule(event, data, options, emitFn)`、`cancel(id)`、`cancelAll()` 方法。

## 在技术栈中的应用位置 {#where-its-used-in-the-stack}

| 模块 | 用途 |
| ------ | -------- |
| `titan-events` | `EventsService` / `EventBusService` 的基础底座 |
| `titan-telemetry-relay` | 遥测条目的内部总线（EventEmitter 的子类） |
| Omnitron 守护进程 | 子系统间信号通信 |
| `titan-pm` | 进程生命周期事件（`process:crash`、`pool:scaled` 等） |
| `titan-discovery` | 节点注册表事件 |

## 何时使用本包 vs `titan-events` {#when-to-use-this-vs-titan-events}

| 如果您… | 应使用 |
| ------- | --- |
| 需要在单个类/模块中使用进程内发射器 | 直接使用本包 |
| 需要集成 Titan、支持依赖注入、模式校验和持久化的模块 | [`titan-events`](../titan/modules/events.mdx) |
| 需要具备至少一次（at-least-once）投递保证的跨进程事件 | [`titan-notifications`](../titan/modules/notifications.mdx) |

本包是**基础原语**；`titan-events` 则是围绕它构建的框架级集成。

## 性能 {#performance}

| 操作 | 耗时 |
| -- | ---- |
| 单次同步 `emit()` | < 1 μs（基于 Map 的监听器查找） |
| 包含 N 个异步处理程序的 `emitParallel` | 取决于最慢的那个处理程序 |
| 包含 N 个异步处理程序的 `emitSerial` | 所有处理程序耗时之和 + Promise 开销 |
| 通配符匹配 | 每次发射 O(handlers)（线性扫描） |
| 订阅 / 取消订阅 | O(1) |

## 另请参阅 {#see-also}

- [titan-events](../titan/modules/events.mdx) — 基于本包构建的 Titan 模块
- [common](./common.md) — 同级工具包（其中的 `pLimit` 为并发限制器提供底层支持）
