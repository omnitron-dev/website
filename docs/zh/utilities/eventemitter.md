---
sidebar_position: 4
id: "zh/utilities/eventemitter"
slug: "/zh/docs/utilities/eventemitter"
title: "事件发射器（eventemitter）"
description: "支持并行、串行与归约模式的异步事件发射器。"
locale: "zh"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fd6ee606235d437f"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

一个异步优先的事件发射器（自研实现，无 `eventemitter3` 依赖），可在 Node、Bun 和浏览器中运行。它在标准同步发射器的基础上增加了并行、串行和归约（reduce）触发模式，并提供支持通配符、历史记录、指标和调度功能的 `EnhancedEventEmitter` 子类。

已基于 `packages/eventemitter/src/` 验证。

## 为什么不只使用普通的同步发射器？ {#why-not-just-a-plain-sync-emitter}

Node 内置的 `EventEmitter` 会按注册顺序**同步**调用处理函数。这在以下两种常见场景中并不适用：

1. **需要并行运行的异步处理函数** —— 同步触发不会等待异步执行，Promise 会直接从 `.emit()` 中遗漏过去。
2. **需要汇总产生派生结果的异步处理函数** —— 内置实现没有提供归约（reduce）机制。

本包同时解决了这两个问题。它保留了标准的 `on` / `once` / `emit` / `off` 接口，并以增量方式扩展了异步 `emit*` 方法。

## 快速开始 {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> 基础的 `EventEmitter` **不支持**针对事件映射表的泛型约束，而是采用宽松的 `(event, ...args)` 类型签名。如需类型安全的事件映射（`emitTyped`）、通配符、历史记录和指标功能，请使用下文的 `EnhancedEventEmitter<TEventMap>`。

## 四种触发模式 {#four-emission-patterns}

| 方法 | 行为 | 适用场景 |
| ------ | --------- | -------- |
| `emit(event, ...args)` | 同步执行，返回 `boolean` | 即发即弃（Fire-and-forget）的同步处理函数 |
| `emitParallel(event, ...args)` | 并发等待所有处理函数完成；解析为结果数组 | 彼此独立的副作用（如发送邮件 + 记录日志 + 数据埋点） |
| `emitSerial(event, ...args)` | 按注册顺序逐个等待处理函数完成；解析为结果数组 | 对执行顺序敏感的流水线 |
| `emitReduce(event, ...args)` | 串联调用处理函数；每个处理函数接收前一个的返回值 | 通过中间件逐步构建最终结果 |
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

初始值（seed）即为在事件名称之后传入的参数；每个处理函数都会将前一个处理函数的**返回值**作为自己的参数，类似于中间件模式。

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

适用于防止大量处理函数同时涌入受限资源（例如数据库连接、第三方 API 或 CPU 密集型任务）导致过载。

## 订阅管理 {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` 会返回一个 `() => void` 取消订阅函数 —— 在 React `useEffect` 的清理阶段中比调用 `.off()` 更加简洁。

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

`EnhancedEventEmitter<TEventMap>`（`EventEmitter` 的子类）增加了通配符与命名空间处理、类型化事件映射（`onTyped`、`emitTyped`）、增强型处理函数（`onEnhanced`、`subscribeEnhanced`）、确认投递（`emitAcknowledged`）、批处理（`subscribeBatch`）、拦截器（`addInterceptor`）、`throttle`/`debounce`、`dispose()`，以及历史记录、指标和调度功能。其构造函数接收 `{ wildcard?, delimiter?, concurrency? }` —— 除非显式设置 `wildcard: false`，否则默认启用通配符。使用 `**` 可跨分隔符层级进行匹配。

> **重要提示：** 在 `EnhancedEventEmitter` 上直接调用普通的 `.emit(event, ...args)` 只会检查节流/防抖（throttle/debounce）并直接委托给 `super.emit()` —— 它**不会**分发给通配符监听器、附加 `metadata`，也不会记录历史记录或指标。如需使用这些特性，请调用 `emitEnhanced()`、`emitTyped()` 或 `emitAcknowledged()`。另外请注意，`EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` 的参数签名与基类 `EventEmitter.emitReduce(event, ...args)` 不同。

## 历史记录 {#history}

`EnhancedEventEmitter` 内置了历史记录功能 —— 启用后即可进行查询或重放：

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

默认由 `MemoryEventStorage`（一个有界缓冲区）提供存储支持；你也可以传入实现了 `EventStorage` 接口的自定义 `storage`。如果需要手动组装历史记录功能，包内也导出了 `EventHistory` 和 `MemoryEventStorage` 类。

## 指标 {#metrics}

`EnhancedEventEmitter` 同样内置了指标统计功能：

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

可按事件统计触发次数、错误次数和延迟。底层的收集器类以 `MetricsCollector` 导出。

## 定时调度触发 {#scheduled-emissions}

`EnhancedEventEmitter` 通过 `schedule()` 内置了定时调度功能：

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` 支持 `{ delay?, at?, cron?, retry? }`。所有定时调度任务都仅保存在内存中，进程重启后会丢失（TypeScript 接口中虽然存在可选的 `persistent` 字段，但**并未实现**）。独立的 `EventScheduler` 类——包含 `schedule(event, data, options, emitFn)`、`cancel(id)`、`cancelAll()`——也已一并导出。

## 在技术栈中的应用位置 {#where-its-used-in-the-stack}

| 模块 | 用途 |
| ------ | -------- |
| `titan-events` | `EventsService` / `EventBusService` 的底层基础 |
| `titan-telemetry-relay` | 遥测条目的内部总线（EventEmitter 的子类） |
| Omnitron daemon | 子系统间信号通信 |
| `titan-pm` | 进程生命周期事件（`process:crash`、`pool:scaled` 等） |
| `titan-discovery` | 节点注册表事件 |

## 本包与 `titan-events` 的选用时机 {#when-to-use-this-vs-titan-events}

| 如果你需要…… | 请使用 |
| ------- | --- |
| 在单个类或模块中使用进程内事件发射器 | 直接使用本包 |
| 与 Titan 集成、具备依赖注入、Schema 校验和持久化能力的模块 | [`titan-events`](../titan/modules/events.mdx) |
| 具备至少一次投递保证的跨进程事件 | [`titan-notifications`](../titan/modules/notifications.mdx) |

本包是**基础原语**；而 `titan-events` 是围绕它构建的框架级集成。

## 性能 {#performance}

| 操作 | 耗时 |
| -- | ---- |
| 单次同步 `emit()` | < 1 μs（基于 Map 的监听器查找） |
| 包含 N 个异步处理函数的 `emitParallel` | 取决于最慢的那个处理函数 |
| 包含 N 个异步处理函数的 `emitSerial` | 所有处理函数耗时之和 + Promise 开销 |
| 通配符匹配 | 每次触发 O(handlers)（线性扫描） |
| 订阅 / 取消订阅 | O(1) |

## 延伸阅读 {#see-also}

- [titan-events](../titan/modules/events.mdx) —— 基于本包构建的 Titan 模块
- [common](./common.md) —— 同系列工具包（其中的 `pLimit` 为并发限制器提供支持）
