---
sidebar_position: 1
id: "tr/titan/tracing"
slug: "/tr/docs/titan/tracing"
title: "İzleme"
description: "Sıfır bağımlılıkla W3C uyumlu izleme bağlamı yayılımı."
locale: "tr"
canonicalId: "titan/tracing"
canonicalSha256: "ce8330bf8e67437b"
---

# İzleme {#tracing}

Titan, `AsyncLocalStorage` aracılığıyla asenkron kapsamlar arasında W3C `traceparent` uyumlu bir bağlam taşıyan minimal bir izleme katmanıyla birlikte gelir. OpenTelemetry SDK gerekmez.

Bu temel katmandır. Tam gözlemlenebilirlik (bir toplayıcıya aktarılan span'ler, örnekler, örnekleme) için bunun üzerine [`titan-telemetry-relay`](./modules/telemetry-relay) modülünü veya kendi OTel entegrasyonunuzu ekleyin.

## Genel API yüzeyi {#public-surface}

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

Alan adı `flags` şeklindedir (`traceFlags` değil) ve **hiçbir** `traceState` alanı yoktur — bu tip, W3C izleme bağlamının yalnızca tanımlayıcı kısmını taşır. Değiştirilemez (immutable) yapıdadır; üzerinde değişiklik yapmak yerine `startSpan()` ile alt bağlamlar üretin.

Sabitler:

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## Etkin bağlamı okuma {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

Geçerli asenkron kapsamda etkin bir izleme yoksa `undefined` döndürür.

## Bağlam oluşturma {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)`, `AsyncLocalStorage` aracılığıyla `fn` (senkron veya asenkron) süresi boyunca `ctx` bağlamını kurar, ardından önceki bağlamı geri yükler. `makeTraceContext`, `flags` değeri varsayılan olarak `SAMPLED` ayarlanmış bir bağlam nesnesi oluşturmak için kolaylık sağlar.

## Span başlatma {#starting-a-span}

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

`startSpan(parent?)` yeni bir `TraceContext` döndürür: aynı `traceId`, yeni bir `spanId` ve devralınan span'e ayarlanmış `parentSpanId`. Üst bağlam (ve geçerli bir izleme) yoksa yeni bir kök izleme oluşturur. Burada span yaşam döngüsü, öznitelikler veya `end()` **yoktur** — bu modül yalnızca yayılım amaçlıdır. Span zamanlaması, öznitelikleri ve dışa aktarımı bunun üzerine eklenen bir telemetri katmanına (relay modülü veya bir OTel sink) aittir.

## W3C `traceparent` üstbilgisi {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

`v0.4.47` sürümünde `@omnitron-dev/titan/tracing` bağımsız bir yayılım temelidir — Netron, RPC çağrıları boyunca `traceparent` üstbilgilerini otomatik olarak çıkarmaz veya enjekte **etmez**. İzlemeleri süreç sınırları ötesine yayarken HTTP ara yazılımınızda `extractTraceparent(req.headers)` + `withTrace` bağlantısını kurun ve giden çağrılara `formatTraceparent(currentTrace())` ekleyin.

## Manuel yayılım {#manual-propagation}

`AsyncLocalStorage`; worker iş parçacıkları, kuyruk sınırları veya bazı Promise havuzu uygulamaları arasında yayılmaz. Manuel olarak yakalayıp geri yükleyin:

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

## Kaçınılması gereken kalıplar {#anti-patterns}

- **İş mantığı içinde izleme bağlamını manuel olarak okumak.**
  Amacı ortadan kaldırır. İş metotlarının izlemeden bağımsız kalması için giriş sınırında bir kez `extractTraceparent` / `withTrace` ve giden aktarım sarmalayıcınızda `formatTraceparent(currentTrace())` bağlantısını kurun.
- **Hata yüklerinde izleme kimlikleri taşımak.** Hatalar kendi
  yapısını taşır. İzleme korelasyonu, kimliği hatanın içinde geçirerek
  değil, günlük toplayıcıda `traceId` üzerinden gerçekleşir.
- **Asenkron sınırlar arasında `withTrace` kullanımını atlamak.** Bir
  worker iş parçacığına yayılmayan izleme bağlamı, alt akıştaki
  işi ilişkisiz bırakır. Yakalayın ve geri yükleyin.

→ [Titan Genel Bakış](./overview.md) sayfasına dönün.
