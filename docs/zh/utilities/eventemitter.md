---
sidebar_position: 4
id: "zh/utilities/eventemitter"
slug: "/zh/docs/utilities/eventemitter"
title: "事件发射器"
description: "支持并行、串行与归约模式的异步事件发射器。"
locale: "zh"
canonicalId: "utilities/eventemitter"
canonicalSha256: "68f3d536b02008db"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

这是一个异步优先的事件发射器（自主实现，无 `eventemitter3` 依赖），可运行于 Node、Bun 和浏览器环境中。它在标准同步事件发射器的基础上增加了并行、串行与归约发射模式，并提供了支持通配符、历史记录、指标统计及定时调度的 `EnhancedEventEmitter` 子类。

已对照 `packages/eventemitter/src/` 验证。

## 为什么不只用普通的同步事件发射器？ {#why-not-just-a-plain-sync-emitter}

Node 内置的 `EventEmitter` 会按注册顺序**同步**调用监听器。这在以下两种常见场景中并不适用：

1. **需要并行执行的异步处理器** —— 同步发射不会等待完成；Promise 会在 `.emit()` 调用中直接逸出而未被等待。
2. **需要汇总派生结果的异步处理器** —— 内置实现没有提供原生的归约机制。

本包同时解决了这两个问题。它保留了标准的 `on` / `once` / `emit` / `off` 接口，并以增量方式添加了异步的 `emit*` 方法。

## 快速开始 {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> 基础的 `EventEmitter` **不**支持事件映射表泛型，仅使用宽松的 `(event, ...args)` 类型签名。如需类型安全的映射事件（`emitTyped`）、通配符、历史记录与指标统计，请使用下文介绍的 `EnhancedEventEmitter<TEventMap>`。

## 四种发射模式 {#four-emission-patterns}

| 方法 | 行为 | 使用场景 |
| ---- | ---- | -------- |
| `emit(event, ...args)` | 同步执行，返回 `boolean` | 即发即弃（fire-and-forget）的同步处理器 |
| `emitParallel(event, ...args)` | 并发等待所有处理器完成；解析为结果数组 | 彼此独立的副作用（如发送邮件 + 记录日志 + 上报分析） |
| `emitSerial(event, ...args)` | 按注册顺序逐个等待处理器完成；解析为结果数组 | 对执行顺序敏感的处理流水线 |
| `emitReduce(event, ...args)` | 串联调用处理器；每个处理器接收上一个处理器的返回值 | 通过中间件逐步构建结果 |
| `emitReduceRight(event, ...args)` | 与 `emitReduce` 类似，但按逆序执行 | 右结合的处理流水线 |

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

事件名之后传入的参数即为初始值（seed）；每个处理器都会将上一个处理器的**返回值**作为自身的参数接收，类似于中间件风格。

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

这有助于避免大量处理器同时冲击受限资源（例如数据库连接、第三方 API 或 CPU 密集型任务）。

## 订阅管理 {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` 会返回一个 `() => void` 取消订阅函数——在 React `useEffect` 的清理函数中比调用 `.off()` 更加简洁。

## 通配符订阅 {#wildcard-subscriptions}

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

`EnhancedEventEmitter`（`EventEmitter` 的子类）增加了通配符与命名空间处理，以及历史记录、指标统计和定时调度能力。其构造函数接收 `{ wildcard?, delimiter?, concurrency? }` —— 除非显式设置 `wildcard: false`，否则默认启用通配符。使用 `**` 可跨分隔符层级进行匹配。

## 历史记录 {#history}

历史记录功能已内置于 `EnhancedEventEmitter` —— 启用后即可进行查询或重放：

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

bus.emit('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

默认底层由 `MemoryEventStorage`（有界缓冲区）提供存储；你也可以传入实现了 `EventStorage` 接口的自定义 `storage`。如果需要手动组装历史记录功能，本包也导出了 `EventHistory` 与 `MemoryEventStorage` 类。

## 指标统计 {#metrics}

指标统计同样已内置于 `EnhancedEventEmitter`：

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

可统计各事件的触发次数、错误次数与延迟。底层收集器类也已作为 `MetricsCollector` 导出。

## 定时发射 {#scheduled-emissions}

定时调度功能通过 `schedule()` 方法内置于 `EnhancedEventEmitter` 中：

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` 的结构为 `{ delay?, at?, cron?, retry?, persistent? }`。同时本包也导出了独立的 `EventScheduler` 类，提供 `schedule(event, data, options, emitFn)`、`cancel(id)` 和 `cancelAll()` 方法。

## 在技术栈中的应用场景 {#where-its-used-in-the-stack}

| 模块 | 用途 |
| ---- | ---- |
| `titan-events` | `EventsService` / `EventBusService` 的底层基础 |
| `titan-telemetry-relay` | 遥测条目的内部总线（EventEmitter 的子类） |
| Omnitron 守护进程 | 子系统间信号通知 |
| `titan-pm` | 进程生命周期事件（`process:crash`、`pool:scaled` 等） |
| `titan-discovery` | 节点注册表事件 |

## 何时使用本包与 `titan-events` {#when-to-use-this-vs-titan-events}

| 如果你… | 使用 |
| ------- | ---- |
| 需要在单个类或模块中使用进程内事件发射器 | 直接使用本包 |
| 需要与 Titan 集成并具备依赖注入、模式校验和持久化能力的模块 | [`titan-events`](../titan/modules/events.mdx) |
| 需要具备至少一次投递保证的跨进程事件 | [`titan-notifications`](../titan/modules/notifications.mdx) |

本包是底层**原语**；`titan-events` 则是围绕它构建的框架集成层。

## 性能 {#performance}

| 操作 | 耗时 |
| ---- | ---- |
| 单次同步 `emit()` | < 1 μs（基于 Map 的监听器查找） |
| 包含 N 个异步处理器的 `emitParallel` | 取决于最慢的处理器 |
| 包含 N 个异步处理器的 `emitSerial` | 所有处理器耗时之和 + Promise 开销 |
| 通配符匹配 | 每次发射 O(handlers)（线性扫描） |
| 订阅 / 取消订阅 | O(1) |

## 另请参阅 {#see-also}

- [titan-events](../titan/modules/events.mdx) —— 基于本包构建的 Titan 模块
- [common](./common.md) —— 同级工具包（其中的 `pLimit` 为并发限制器提供支持）
