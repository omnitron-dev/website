---
sidebar_position: 1
id: "id/titan/tracing"
slug: "/id/docs/titan/tracing"
title: "Pelacakan"
description: "Propagasi konteks pelacakan yang kompatibel dengan W3C, tanpa dependensi."
locale: "id"
canonicalId: "titan/tracing"
canonicalSha256: "9e1756775f37fbb6"
---

# Pelacakan {#tracing}

Titan menyediakan lapisan pelacakan minimal yang membawa konteks
kompatibel W3C `traceparent` lintas cakupan asinkron melalui `AsyncLocalStorage`.
Tidak diperlukan SDK OpenTelemetry.

Ini adalah fondasinya. Untuk pelacakan terdistribusi penuh (span yang diekspor ke
collector, atribut span, exemplar, sampling), tambahkan lapisan SDK dan
exporter OpenTelemetry di atasnya (perhatikan bahwa
[`titan-telemetry-relay`](./modules/telemetry-relay) meneruskan log, metrik,
event, kesehatan, dan alert, bukan span pelacakan).

## Permukaan publik {#public-surface}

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

Field-nya adalah `flags` (bukan `traceFlags`), dan **tidak ada**
field `traceState` — tipe ini hanya menyediakan bagian pengidentifikasi dari
konteks pelacakan W3C. Tipe ini bersifat immutable; buat turunan dengan
`startSpan()` alih-alih memutasinya.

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

Mengembalikan `undefined` jika tidak ada pelacakan yang aktif pada cakupan
asinkron saat ini.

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

`withTrace(ctx, fn)` memasang `ctx` selama eksekusi `fn` (sinkron atau
asinkron) melalui `AsyncLocalStorage`, lalu memulihkan konteks sebelumnya.
`makeTraceContext` adalah utilitas praktis untuk membangun literal konteks
dengan `flags` yang secara bawaan disetel ke `SAMPLED`.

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

`startSpan(parent?)` mengembalikan `TraceContext` baru: `traceId` yang sama,
`spanId` baru, dan `parentSpanId` yang disetel ke span yang diwarisi. Jika tidak
ada parent (dan tidak ada pelacakan saat ini), fungsi ini akan membuat root trace baru.
**Tidak ada** siklus hidup span, atribut, atau `end()` di sini — modul ini
hanya untuk propagasi. Pengaturan waktu span, atribut, sampling, dan ekspor collector
menjadi tanggung jawab SDK/exporter OpenTelemetry yang dipasang di atasnya
(`titan-telemetry-relay` menangani log, metrik, event, kesehatan, dan alert,
bukan span pelacakan).

## Header W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

Pada `v0.4.48`, `@omnitron-dev/titan/tracing` adalah primitif propagasi
mandiri — Netron **tidak** mengekstrak atau menyuntikkan header `traceparent`
secara otomatis pada panggilan RPC. Hubungkan `extractTraceparent(req.headers)` + `withTrace`
di middleware HTTP Anda dan lampirkan `formatTraceparent(currentTrace())` pada
panggilan keluar saat mempropagasi pelacakan melintasi batas proses.

## Propagasi manual {#manual-propagation}

`AsyncLocalStorage` tidak berpropagasi melintasi worker thread,
batas antrean, atau beberapa implementasi Promise pool. Tangkap
dan pulihkan secara manual:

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

## Anti-pattern {#anti-patterns}

- **Membaca konteks pelacakan secara manual di dalam logika bisnis.**
  Hal ini menghilangkan tujuannya. Hubungkan `extractTraceparent` / `withTrace` sekali di
  batas ingress dan `formatTraceparent(currentTrace())` di pembungkus transport
  keluar Anda agar metode bisnis tetap tidak bergantung pada pelacakan.
- **ID pelacakan di dalam payload error.** Error membawa strukturnya
  sendiri. Korelasi pelacakan terjadi di agregator log berdasarkan
  `traceId`, bukan dengan meneruskan ID tersebut di dalam error.
- **Melewatkan `withTrace` melintasi batas asinkron.** Konteks pelacakan
  yang tidak berpropagasi melintasi worker thread membuat pekerjaan
  downstream tidak berkorelasi. Tangkap dan pulihkan.

→ Kembali ke [Ikhtisar Titan](./overview.md).
