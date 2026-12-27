---
sidebar_position: 1
id: "zh-tw/titan/tracing"
slug: "/zh-tw/docs/titan/tracing"
title: "追蹤"
description: "相容於 W3C 的追蹤脈絡傳播，零相依套件。"
locale: "zh-tw"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# 追蹤 {#tracing}

Titan 內建精簡的追蹤層，透過 `AsyncLocalStorage` 在非同步範疇之間傳遞與 W3C `traceparent` 相容的脈絡。無需安裝 OpenTelemetry SDK。

這是基礎設施。若需要完整的可觀測性（將 Span 匯出至收集器、範例與取樣），可在其上疊加 [`titan-telemetry-relay`](./modules/telemetry-relay) 或您自己的 OTel 整合。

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

欄位名稱為 `flags`（而非 `traceFlags`），且**沒有** `traceState` 欄位——此型別僅包含 W3C 追蹤脈絡中的識別資訊部分。它是不可變的；請使用 `startSpan()` 產生子脈絡，而非直接修改它。

常數：

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## 讀取作用中的脈絡 {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

若目前非同步範疇中沒有作用中的追蹤，則回傳 `undefined`。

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

`withTrace(ctx, fn)` 會透過 `AsyncLocalStorage` 在 `fn`（同步或非同步）執行期間設定 `ctx`，並在結束後還原先前脈絡。`makeTraceContext` 則是便利函式，用於建立預設 `flags` 為 `SAMPLED` 的脈絡物件。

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

`startSpan(parent?)` 會回傳一個新的 `TraceContext`：保留相同的 `traceId`、產生新的 `spanId`，並將 `parentSpanId` 設為繼承的 Span。若沒有父層（且目前也沒有追蹤），則會建立一個新的根追蹤。這裡**沒有** Span 生命週期、屬性或 `end()`——此模組僅負責脈絡傳播。Span 的計時、屬性與匯出則屬於上層的遙測層（中繼模組或 OTel 接收端）。

## W3C `traceparent` 標頭 {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

Netron 在內部使用這些輔助函式，以跨 RPC 呼叫傳播追蹤脈絡。

## 手動傳播 {#manual-propagation}

`AsyncLocalStorage` 無法跨 Worker 執行緒、佇列邊界或部分 Promise 池實作自動傳播。請手動擷取並還原：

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
  這就失去了原本的意義。請信任框架的傳播機制，讓追蹤脈絡自動附加到日誌與下游呼叫中。
- **在錯誤負載中加入追蹤 ID。**錯誤應保有其自身結構。
  追蹤關聯是透過日誌彙總器依據 `traceId` 進行，而非將 ID 放進錯誤訊息中傳遞。
- **跨非同步邊界時略過 `withTrace`。**若追蹤脈絡未跨 Worker 執行緒傳播，
  下游工作就會失去關聯。請務必擷取並還原。

→ 返回 [Titan 概觀](./overview.md)。
