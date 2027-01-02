---
sidebar_position: 1
id: "zh-tw/titan/tracing"
slug: "/zh-tw/docs/titan/tracing"
title: "追蹤"
description: "相容於 W3C 標準的追蹤上下文傳播，零相依套件。"
locale: "zh-tw"
canonicalId: "titan/tracing"
canonicalSha256: "ce8330bf8e67437b"
---

# 追蹤 {#tracing}

Titan 內建精簡的追蹤層，透過 `AsyncLocalStorage` 在非同步作用域之間傳遞相容於 W3C `traceparent` 的上下文。不需要使用 OpenTelemetry SDK。

這是基礎層。若需要完整的可觀測性（將 Span 匯出至收集器、exemplar、取樣），請在其上疊加 [`titan-telemetry-relay`](./modules/telemetry-relay) 或您自己的 OTel 整合。

## 公開介面 {#public-surface}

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

欄位名稱為 `flags`（而非 `traceFlags`），且**沒有** `traceState` 欄位——該型別僅包含 W3C 追蹤上下文的識別碼部分。它是不可變的（immutable）；請使用 `startSpan()` 產生子層級，而非直接修改它。

常數：

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## 讀取使用中的上下文 {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

若目前的非同步作用域中沒有進行中的追蹤，則回傳 `undefined`。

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

`withTrace(ctx, fn)` 會在 `fn`（同步或非同步）執行期間透過 `AsyncLocalStorage` 安裝 `ctx`，並在結束後還原先前的上下文。`makeTraceContext` 是一個輔助函式，用於建立 `flags` 預設為 `SAMPLED` 的上下文物件實字。

## 啟動 Span {#starting-a-span}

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

`startSpan(parent?)` 會回傳一個全新的 `TraceContext`：具有相同的 `traceId`、新的 `spanId`，以及設為繼承來源 Span 的 `parentSpanId`。若沒有 `parent`（且目前也沒有追蹤存在），則會建立一個新的根追蹤。此處**沒有** Span 生命週期、屬性或 `end()` 方法——此模組僅負責傳播。Span 計時、屬性與匯出屬於上層遙測層（relay 模組或 OTel sink）的職責。

## W3C `traceparent` 標頭 {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

在 `v0.4.47` 中，`@omnitron-dev/titan/tracing` 是獨立的傳播原語——Netron **不會**在 RPC 呼叫之間自動擷取或注入 `traceparent` 標頭。跨程序邊界傳播追蹤時，請在您的 HTTP 中介軟體中串接 `extractTraceparent(req.headers)` + `withTrace`，並在對外呼叫時附加 `formatTraceparent(currentTrace())`。

## 手動傳播 {#manual-propagation}

`AsyncLocalStorage` 不會跨 Worker Thread、佇列邊界或部分 Promise 池實作自動傳播。請手動擷取並還原：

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

- **在商業邏輯內部手動讀取追蹤上下文。**
  這違背了設計初衷。請在入口邊界處統一串接 `extractTraceparent` / `withTrace`，並在對外傳輸包裝函式中加入 `formatTraceparent(currentTrace())`，使商業邏輯方法保持與追蹤機制無關。
- **在錯誤負載（payload）中放入追蹤 ID。** 錯誤應維持其自身的結構。追蹤關聯是透過日誌彙整系統中的 `traceId` 來進行，而非將 ID 透過錯誤物件傳遞。
- **跨非同步邊界時遺漏 `withTrace`。** 若追蹤上下文未能跨 Worker Thread 傳播，下游工作將會失去關聯性。請務必擷取並還原上下文。

→ 返回 [Titan 概覽](./overview.md)。
