---
sidebar_position: 1
id: "id/titan/tracing"
slug: "/id/docs/titan/tracing"
title: "Pelacakan"
description: "Propagasi konteks pelacakan yang kompatibel dengan W3C, tanpa dependensi."
locale: "id"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# Pelacakan {#tracing}

Titan menyediakan lapisan pelacakan minimal yang membawa konteks kompatibel dengan W3C `traceparent` lintas cakupan asinkron melalui `AsyncLocalStorage`. Tidak diperlukan OpenTelemetry SDK.

Ini adalah fondasinya. Untuk observabilitas penuh (span yang diekspor ke kolektor, exemplar, sampling), lapisi dengan [`titan-telemetry-relay`](./modules/telemetry-relay) atau integrasi OTel Anda sendiri di atasnya.

## Antarmuka publik {#public-surface}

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

Field-nya adalah `flags` (bukan `traceFlags`), dan **tidak ada** field `traceState` — tipe ini hanya membawa bagian pengidentifikasi dari konteks pelacakan W3C. Tipe ini bersifat immutable; hasilkan turunan dengan `startSpan()` alih-alih memutasinya.

Konstanta:

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## Membaca konteks aktif {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

Mengembalikan `undefined` jika tidak ada pelacakan yang aktif dalam cakupan asinkron saat ini.

## Menetapkan konteks {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` memasang `ctx` selama durasi `fn` (sinkron atau asinkron) melalui `AsyncLocalStorage`, lalu memulihkan konteks sebelumnya. `makeTraceContext` adalah utilitas praktis untuk membuat literal konteks dengan `flags` default bernilai `SAMPLED`.

## Memulai span {#starting-a-span}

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

`startSpan(parent?)` mengembalikan `TraceContext` baru: `traceId` yang sama, `spanId` baru, dan `parentSpanId` yang disetel ke span yang diwarisi. Jika tidak ada parent (dan tidak ada pelacakan saat ini), fungsi ini akan membuat pelacakan root baru. **Tidak ada** siklus hidup span, atribut, atau `end()` di sini — modul ini hanya untuk propagasi. Pengaturan waktu/atribut/ekspor span merupakan tanggung jawab lapisan telemetri (modul relay atau sink OTel) di atasnya.

## Header `traceparent` W3C {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

Netron menggunakan helper ini secara internal untuk menyebarkan konteks pelacakan lintas panggilan RPC.

## Propagasi manual {#manual-propagation}

`AsyncLocalStorage` tidak menyebar secara otomatis lintas worker thread, batas antrean, atau beberapa implementasi Promise pool. Tangkap dan pulihkan secara manual:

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

## Anti-pola {#anti-patterns}

- **Membaca konteks pelacakan secara manual di dalam logika bisnis.**
  Hal ini menghilangkan tujuannya. Percayakan propagasi pada framework; biarkan konteks pelacakan menempel secara otomatis pada log dan panggilan hilir.
- **Menyertakan Trace ID dalam payload error.** Error membawa strukturnya sendiri. Korelasi pelacakan terjadi di agregator log berdasarkan `traceId`, bukan dengan meneruskan ID di dalam error.
- **Melewatkan `withTrace` lintas batas asinkron.** Konteks pelacakan yang tidak menyebar melintasi worker thread akan membuat pekerjaan di hilir tidak terkorelasi. Tangkap dan pulihkan konteks tersebut.

→ Kembali ke [Ikhtisar Titan](./overview.md).
