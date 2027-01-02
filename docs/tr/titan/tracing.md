---
sidebar_position: 1
id: "tr/titan/tracing"
slug: "/tr/docs/titan/tracing"
title: "İzleme"
description: "W3C uyumlu izleme bağlamı yayılımı, sıfır bağımlılık."
locale: "tr"
canonicalId: "titan/tracing"
canonicalSha256: "e869e14c9f8a9f2f"
---

# İzleme {#tracing}

Titan, `AsyncLocalStorage` üzerinden asenkron kapsamlar arasında W3C `traceparent`
uyumlu bir bağlam taşıyan minimal bir izleme katmanı sunar.
Herhangi bir OpenTelemetry SDK'sı gerekmez.

Bu temel katmandır. Tam kapsamlı dağıtık izleme için (bir toplayıcıya aktarılan
span'ler, span öznitelikleri, örnekler, örnekleme) üzerine bir OpenTelemetry SDK
ve dışa aktarıcı katmanlayın ([`titan-telemetry-relay`](./modules/telemetry-relay)
modülünün izleme span'leri yerine günlükleri, metrikleri, olayları, sağlık durumunu
ve uyarıları ilettiğini unutmayın).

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

Alan adı (`traceFlags` değil) `flags`'dir ve `traceState` alanı **yoktur** —
bu tür yalnızca W3C izleme bağlamının tanımlayıcı kısmını içerir.
Değişmez yapıdadır; doğrudan değiştirmek yerine `startSpan()` ile
alt bağlamlar üretin.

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

`withTrace(ctx, fn)`, `AsyncLocalStorage` aracılığıyla `fn` (senkron veya
asenkron) çalıştığı sürece `ctx` bağlamını etkinleştirir, ardından önceki
bağlamı geri yükler. `makeTraceContext`, `flags` değeri varsayılan olarak
`SAMPLED` ayarlanmış bir bağlam nesnesi oluşturmak için kolaylık sağlayan
bir yardımcıdır.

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

`startSpan(parent?)` yeni bir `TraceContext` döndürür: aynı `traceId`,
yeni bir `spanId` ve devralınan span'e ayarlanmış `parentSpanId`. Üst
bağlam (ve geçerli bir izleme) yoksa yeni bir kök izleme başlatır.
Burada span yaşam döngüsü, öznitelikler veya `end()` **yoktur** — bu
modül yalnızca yayılım amaçlıdır. Span zamanlaması, öznitelikler, örnekleme
ve toplayıcıya dışa aktarım, üste katmanlanan bir OpenTelemetry SDK/dışa
aktarıcısının sorumluluğundadır (`titan-telemetry-relay` izleme span'lerini
değil; günlükleri, metrikleri, olayları, sağlık durumunu ve uyarıları işler).

## W3C `traceparent` başlığı {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

`v0.4.51` sürümünde `@omnitron-dev/titan/tracing` bağımsız bir yayılım
temel bileşenidir — Netron, RPC çağrıları arasında `traceparent` başlıklarını
otomatik olarak çıkarmaz veya enjekte **etmez**. İzlemeleri süreç sınırları
arasında yayarken HTTP ara yazılımınıza `extractTraceparent(req.headers)` +
`withTrace` bağlayın ve giden çağrılara `formatTraceparent(currentTrace())` ekleyin.

## Manuel yayılım {#manual-propagation}

`AsyncLocalStorage`, worker thread'ler, kuyruk sınırları veya bazı
Promise havuzu uygulamaları arasında yayılmaz. Bağlamı manuel olarak
yakalayıp geri yükleyin:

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

- **İzleme bağlamını iş mantığı içinde manuel olarak okumak.**
  Amacı boşa çıkarır. İş metotlarının izlemeden bağımsız kalması için
  `extractTraceparent` / `withTrace` çağrılarını giriş sınırında bir kez,
  `formatTraceparent(currentTrace())` çağrısını ise giden aktarım
  sarmalayıcınızda bağlayın.
- **Hata yüklerinde izleme kimlikleri taşımak.** Hatalar kendi
  yapısını taşır. İzleme korelasyonu, kimliği hatanın içinde geçirerek
  değil, günlük toplayıcıda `traceId` üzerinden yapılır.
- **Asenkron sınırlar arasında `withTrace` kullanımını atlamak.** Bir
  worker thread'e yayılmayan izleme bağlamı, alt akıştaki işi
  ilişkilendirilmemiş bırakır. Bağlamı yakalayın ve geri yükleyin.

→ [Titan Genel Bakış](./overview.md) sayfasına dönün.
