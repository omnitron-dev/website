---
sidebar_position: 1
id: "tr/titan/tracing"
slug: "/tr/docs/titan/tracing"
title: "İzleme"
description: "Sıfır bağımlılıkla W3C uyumlu iz bağlamı yayılımı."
locale: "tr"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# İzleme {#tracing}

Titan, `AsyncLocalStorage` aracılığıyla asenkron kapsamlar boyunca W3C `traceparent`
uyumlu bir bağlam taşıyan minimal bir izleme katmanı sunar.
Herhangi bir OpenTelemetry SDK gerekmez.

Bu temel katmandır. Tam gözlemlenebilirlik (bir toplayıcıya aktarılan span'ler,
exemplar'lar, örnekleme) için bunun üzerine
[`titan-telemetry-relay`](./modules/telemetry-relay) modülünü veya kendi
OTel entegrasyonunuzu katmanlandırın.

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

Alan adı `flags`'dir (`traceFlags` değil) ve `traceState` alanı **yoktur** —
bu tür yalnızca W3C iz bağlamının tanımlayıcı kısmını taşır. Değiştirilemez bir yapıdadır;
üzerinde değişiklik yapmak yerine `startSpan()` ile alt bağlamlar üretin.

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

Geçerli asenkron kapsamda etkin bir iz yoksa `undefined` döndürür.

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
asenkron) süresince `ctx` bağlamını kurar, ardından önceki bağlamı geri yükler.
`makeTraceContext`, `flags` değeri varsayılan olarak `SAMPLED` ayarlı bir bağlam nesnesi
oluşturmak için kullanılan bir kolaylık fonksiyonudur.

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
yeni bir `spanId` ve devralınan span'e ayarlı `parentSpanId`. Üst span
(ve geçerli bir iz) yoksa yeni bir kök iz oluşturur.
Burada span yaşam döngüsü, öznitelikler veya `end()` **yoktur** — bu
modül yalnızca bağlam yayılımı içindir. Span zamanlaması, öznitelikler ve dışa aktarım
bunun üzerindeki bir telemetri katmanına (relay modülü veya bir OTel alıcısı) aittir.

## W3C `traceparent` başlığı {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

Netron, RPC çağrıları boyunca iz bağlamını yaymak için bu yardımcıları
dahili olarak kullanır.

## Manuel yayılım {#manual-propagation}

`AsyncLocalStorage`, worker thread'ler, kuyruk sınırları veya bazı Promise havuzu
uygulamaları boyunca yayılmaz. Bağlamı manuel olarak yakalayıp
geri yükleyin:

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

## Anti-pattern'ler {#anti-patterns}

- **İş mantığı içinde iz bağlamını manuel olarak okumak.**
  Amacını boşa çıkarır. Çatının yayılım mekanizmasına güvenin; iz
  bağlamının günlüklere ve alt çağrılara otomatik olarak eklenmesine izin verin.
- **Hata yüklerinde iz kimlikleri.** Hatalar kendi
  yapısını taşır. İz korelasyonu, kimliği hatanın içinde geçirerek değil,
  günlük toplayıcıda `traceId` üzerinden yapılır.
- **Asenkron sınırlar boyunca `withTrace` kullanmamak.** Bir worker thread
  boyunca yayılmayan iz bağlamı, alt işleri ilişkisiz
  bırakır. Yakalayın ve geri yükleyin.

→ [Titan Genel Bakış](./overview.md) sayfasına dönün.
