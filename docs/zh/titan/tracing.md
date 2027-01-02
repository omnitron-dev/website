---
sidebar_position: 1
id: "zh/titan/tracing"
slug: "/zh/docs/titan/tracing"
title: "链路追踪"
description: "零依赖、兼容 W3C 标准的追踪上下文传播。"
locale: "zh"
canonicalId: "titan/tracing"
canonicalSha256: "936331cb8f91b894"
---

# 链路追踪 {#tracing}

Titan 内置了一个极简的链路追踪层，可通过 `AsyncLocalStorage` 在异步作用域之间传递兼容 W3C `traceparent` 的上下文。无需引入 OpenTelemetry SDK。

这只是基础层。如需完整的分布式追踪（将 Span 导出至收集器、Span 属性、Exemplar、采样等），可在其上叠加 OpenTelemetry SDK 与导出器（注意：[`titan-telemetry-relay`](./modules/telemetry-relay) 中继的是日志、指标、事件、健康状态和告警，而非追踪 Span）。

## 公共接口 {#public-surface}

```typescript
import {
  // From '@omnitron-dev/titan' main entry (re-exports a subset):
  createSpanId,
  createTraceId,
  currentTrace,
  extractTraceparent,
  formatTraceparent,
  parseTraceparent,
  startSpan,
  withTrace,
  type TraceContext,
} from '@omnitron-dev/titan';

// From '@omnitron-dev/titan/tracing' (the full surface):
import {
  INVALID_SPAN_ID,
  INVALID_TRACE_ID,
  TRACE_FLAGS,
  makeTraceContext,
} from '@omnitron-dev/titan/tracing';
```

## `TraceContext` {#tracecontext}

```typescript
interface TraceContext {
  readonly traceId:       string;   // 32 hex chars (16 bytes)
  readonly spanId:        string;   // 16 hex chars (8 bytes)
  readonly parentSpanId?: string;   // undefined for a root span
  readonly flags:         number;   // W3C trace-flags byte; bit 0 = sampled
}
```

字段名为 `flags`（而非 `traceFlags`），且**没有** `traceState` 字段——该类型仅包含 W3C 追踪上下文中的标识符部分。它是不可变的；请使用 `startSpan()` 生成子上下文，而不要直接修改它。

常量：

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## 读取当前活动上下文 {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

若当前异步作用域中没有活动的追踪，则返回 `undefined`。

## 建立上下文 {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` 通过 `AsyncLocalStorage` 在 `fn`（同步或异步）执行期间安装 `ctx`，随后恢复先前的上下文。`makeTraceContext` 是一个便捷函数，用于构造 `flags` 默认为 `SAMPLED` 的上下文字面量。

## 开启 Span {#starting-a-span}

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a NEW TraceContext (a child of the
// current trace, or of `parent` if given). It does not take a name
// or attributes, and does not return an `end()` callback.
const span = startSpan();

await withTrace(span, async () => {
  await db.query('SELECT 1');
});
```

`startSpan(parent?)` 会返回一个全新的 `TraceContext`：保留相同的 `traceId`，生成新的 `spanId`，并将 `parentSpanId` 设为继承的 Span。如果不存在父级（且当前也没有活动追踪），则会创建一条新的根追踪。此处**没有** Span 生命周期、属性或 `end()` 方法——本模块仅负责上下文传播。Span 计时、属性、采样和收集器导出应由叠加在其上的 OpenTelemetry SDK/导出器负责（`titan-telemetry-relay` 处理日志、指标、事件、健康状态和告警，不处理追踪 Span）。

## W3C `traceparent` 请求头 {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

在 `v0.4.49` 中，`@omnitron-dev/titan/tracing` 是一个独立的传播原语——Netron **不会**在 RPC 调用间自动提取或注入 `traceparent` 请求头。如需跨进程边界传播追踪，请在 HTTP 中间件中接入 `extractTraceparent(req.headers)` + `withTrace`，并在出站调用中附加 `formatTraceparent(currentTrace())`。

## 手动传播 {#manual-propagation}

`AsyncLocalStorage` 无法跨越工作线程、队列边界或部分 Promise 池实现进行传播。请手动捕获并恢复：

```typescript
const captured = currentTrace();
worker.postMessage({ work, trace: captured });

// On the worker side:
worker.on('message', async ({ work, trace }) => {
  await withTrace(trace, async () => {
    await processWork(work);
  });
});
```

## 反模式 {#anti-patterns}

- **在业务逻辑中手动读取追踪上下文。**
  这违背了设计初衷。只需在入口边界接入一次 `extractTraceparent` / `withTrace`，并在出站传输封装中调用 `formatTraceparent(currentTrace())`，即可让业务方法保持对追踪无感知。
- **在错误载荷中携带 Trace ID。** 错误对象自有其结构。追踪关联应在日志聚合器中通过 `traceId` 完成，而非将 ID 塞入错误中传递。
- **跨异步边界时省略 `withTrace`。** 若追踪上下文未能跨工作线程传播，下游任务将失去关联。请务必捕获并恢复。

→ 返回 [Titan 概览](./overview.md)。
