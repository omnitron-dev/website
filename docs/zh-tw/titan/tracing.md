---
sidebar_position: 1
id: "zh-tw/titan/tracing"
slug: "/zh-tw/docs/titan/tracing"
title: "追蹤"
description: "相容於 W3C 的追蹤脈絡傳遞，零相依性。"
locale: "zh-tw"
canonicalId: "titan/tracing"
canonicalSha256: "936331cb8f91b894"
---

# 追蹤 {#tracing}

Titan 內建精簡的追蹤層，透過 `AsyncLocalStorage` 在非同步作用域之間傳遞相容於 W3C `traceparent` 的脈絡。無須安裝 OpenTelemetry SDK。

這是基礎層。若需要完整的分散式追蹤功能（將跨距匯出至收集器、跨距屬性、範本、取樣），請在其上疊加 OpenTelemetry SDK 與匯出器（請注意，[`titan-telemetry-relay`](./modules/telemetry-relay) 轉發的是日誌、指標、事件、健康狀態與警報，而非追蹤跨距）。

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

該欄位名稱為 `flags`（而非 `traceFlags`），且**沒有** `traceState` 欄位——此型別僅包含 W3C 追蹤脈絡的識別碼部分。它是不可變的；請使用 `startSpan()` 產生子項，而非直接修改它。

常數：

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## 讀取目前作用中的脈絡 {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

若目前的非同步作用域中沒有作用中的追蹤，則回傳 `undefined`。

## 建立脈絡 {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` 透過 `AsyncLocalStorage` 在 `fn`（同步或非同步）執行期間設定 `ctx`，並在執行結束後還原先前的脈絡。`makeTraceContext` 是一個便利函式，用於建立 `flags` 預設為 `SAMPLED` 的脈絡物件字面值。

## 啟動跨距 {#starting-a-span}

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

`startSpan(parent?)` 會回傳一個全新的 `TraceContext`：保留相同的 `traceId`、產生新的 `spanId`，並將 `parentSpanId` 設為繼承的跨距。若不存在父項（且目前沒有作用中的追蹤），則會建立一個新的根追蹤。此處**沒有**跨距生命週期、屬性或 `end()` 方法——此模組僅負責脈絡傳遞。跨距計時、屬性、取樣與收集器匯出屬於疊加在其上的 OpenTelemetry SDK／匯出器職責（`titan-telemetry-relay` 處理的是日誌、指標、事件、健康狀態與警報，而非追蹤跨距）。

## W3C `traceparent` 標頭 {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

在 `v0.4.49` 中，`@omnitron-dev/titan/tracing` 是一個獨立的脈絡傳遞基礎元件——Netron **不會**在 RPC 呼叫之間自動擷取或注入 `traceparent` 標頭。跨程序邊界傳遞追蹤時，請在您的 HTTP 中介軟體中串接 `extractTraceparent(req.headers)` 與 `withTrace`，並在向外發出呼叫時附加 `formatTraceparent(currentTrace())`。

## 手動傳遞 {#manual-propagation}

`AsyncLocalStorage` 不會跨工作執行緒（worker threads）、佇列邊界或部分 Promise 池實作自動傳遞。請手動擷取並還原：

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

- **在商業邏輯中手動讀取追蹤脈絡。**
  這會失去使用此機制的意義。請在進入點邊界統一串接一次 `extractTraceparent`／`withTrace`，並在對外傳輸包裝函式中附加 `formatTraceparent(currentTrace())`，讓商業邏輯方法維持與追蹤無關。
- **在錯誤承載資料（payload）中包含追蹤 ID。** 錯誤本身已有自己的結構。
  追蹤關聯是透過日誌彙整器依據 `traceId` 進行，而非將 ID 放進錯誤中傳遞。
- **跨非同步邊界時略過 `withTrace`。** 若追蹤脈絡未跨工作執行緒傳遞，
  下游的執行作業將無法關聯到同一個追蹤。請務必擷取並還原。

→ 返回 [Titan 概覽](./overview.md)。
