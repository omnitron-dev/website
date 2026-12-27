---
sidebar_position: 1
id: "zh/titan/tracing"
slug: "/zh/docs/titan/tracing"
title: "链路追踪"
description: "兼容 W3C 标准的追踪上下文传播，零外部依赖。"
locale: "zh"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# 链路追踪 {#tracing}

Titan 内置了一个轻量级追踪层，通过 `AsyncLocalStorage` 在异步作用域之间传递兼容 W3C `traceparent` 标准的上下文。无需引入 OpenTelemetry SDK。

这是追踪能力的基础。如需完整的可观测性（将 span 导出至收集器、exemplars、采样），可在其上叠加 [`titan-telemetry-relay`](./modules/telemetry-relay) 或接入您自己的 OTel 集成。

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

其中的字段为 `flags`（而非 `traceFlags`），且**没有** `traceState` 字段——该类型仅包含 W3C 追踪上下文中的标识符部分。它是不可变对象；请使用 `startSpan()` 生成子上下文，而非直接修改它。

常量：

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## 读取当前活跃上下文 {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

如果当前异步作用域中没有活跃的追踪上下文，则返回 `undefined`。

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

`withTrace(ctx, fn)` 通过 `AsyncLocalStorage` 在 `fn`（同步或异步）执行期间安装 `ctx`，并在执行结束后恢复先前的上下文。`makeTraceContext` 是一个辅助函数，用于构建 `flags` 默认为 `SAMPLED` 的上下文对象字面量。

## 开启 span {#starting-a-span}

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

`startSpan(parent?)` 返回一个新的 `TraceContext`：保留相同的 `traceId`，生成新的 `spanId`，并将 `parentSpanId` 设为继承的 span。如果既没有传入父上下文也没有当前活跃追踪，则会创建一个新的根追踪。此处**不**包含 span 生命周期、属性或 `end()` 方法——该模块仅负责上下文传播。Span 的耗时统计、属性记录和导出属于上层遥测模块（relay 模块或 OTel sink）的职责。

## W3C `traceparent` 请求头 {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

Netron 在内部使用这些辅助函数，跨 RPC 调用传播追踪上下文。

## 手动传播 {#manual-propagation}

`AsyncLocalStorage` 无法自动跨越工作线程、队列边界或部分 Promise 池实现进行传播。请手动捕获并恢复上下文：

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

- **在业务逻辑中手动读取追踪上下文。** 这违背了设计初衷。请依赖框架的自动传播机制，让追踪上下文自动附着到日志和下游调用中。
- **在错误载荷中携带追踪 ID。** 错误对象有其自身的结构。追踪关联应在日志聚合器中通过 `traceId` 完成，而不是把 ID 塞进错误响应里传递。
- **跨异步边界时忽略 `withTrace`。** 未能跨工作线程传播的追踪上下文会导致下游工作无法关联。请务必捕获并恢复上下文。

→ 返回 [Titan 概览](./overview.md)。
