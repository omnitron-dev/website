---
sidebar_position: 4
id: "tr/utilities/eventemitter"
slug: "/tr/docs/utilities/eventemitter"
title: "Olay Yayıcı (eventemitter)"
description: "Paralel, seri ve indirgeme (reduce) kalıplarına sahip eşzamansız olay yayıcı."
locale: "tr"
canonicalId: "utilities/eventemitter"
canonicalSha256: "68f3d536b02008db"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Node, Bun ve tarayıcıda çalışan, eşzamansız öncelikli (async-first) bir olay yayıcıdır (`eventemitter3` bağımlılığı olmayan özel uygulama). Standart bir senkron yayıcının üzerine paralel/seri/indirgeme (reduce) yayım kalıplarının yanı sıra joker karakterler (wildcards), geçmiş, metrikler ve zamanlama özelliklerine sahip `EnhancedEventEmitter` alt sınıfını ekler.

`packages/eventemitter/src/` ile doğrulanmıştır.

## Neden sadece düz bir senkron yayıcı değil? {#why-not-just-a-plain-sync-emitter}

Node'un yerleşik `EventEmitter` yapısı, işleyicileri kayıt sırasına göre **senkron olarak** çağırır. Bu durum iki yaygın senaryo için yetersiz kalır:

1. **Paralel çalışması gereken eşzamansız işleyiciler** — senkron yayım bekleme (await) yapmaz; promise'ler `.emit()` içinden bekletilmeden geçer.
2. **Türetilmiş bir sonuç üreten eşzamansız işleyiciler** — yerleşik bir indirgeme (reduce) mekanizması yoktur.

Bu paket her iki sorunu da çözer. Standart `on` / `once` / `emit` / `off` arayüzü korunur; eşzamansız `emit*` metotları ek olarak sunulur.

## Hızlı başlangıç {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Temel `EventEmitter` sınıfı bir olay haritası (event map) üzerinden generic **değildir** ve gevşek `(event, ...args)` tiplendirmesi kullanır. Tip güvenli eşlenmiş olaylar (`emitTyped`), joker karakterler, geçmiş ve metrikler için (aşağıdaki) `EnhancedEventEmitter<TEventMap>` sınıfını kullanın.

## Dört yayım kalıbı {#four-emission-patterns}

| Metot | Davranış | Kullanım alanı |
| ------ | --------- | -------- |
| `emit(event, ...args)` | Senkron çalışır, `boolean` döndürür | Ateşle ve unut (fire-and-forget), senkron işleyiciler |
| `emitParallel(event, ...args)` | Tüm işleyicileri eşzamanlı olarak bekler; sonuç dizisine çözümlenir | Bağımsız yan etkiler (e-posta + günlük + analitik) |
| `emitSerial(event, ...args)` | İşleyicileri kayıt sırasıyla tek tek bekler; sonuç dizisine çözümlenir | Sıraya duyarlı işlem hatları (pipeline) |
| `emitReduce(event, ...args)` | İşleyicileri zincirler; her biri bir öncekinin dönüş değerini alır | Ara katmanlar (middleware) üzerinden aşamalı sonuç oluşturma |
| `emitReduceRight(event, ...args)` | `emitReduce` gibidir ancak ters sırada çalışır | Sağdan birleşimli işlem hatları |

### `emitParallel` {#emitparallel}

```typescript
bus.on('order.placed', async (order) => sendConfirmation(order));
bus.on('order.placed', async (order) => updateInventory(order));
bus.on('order.placed', async (order) => trackAnalytics(order));

await bus.emitParallel('order.placed', order);
// All three handlers run concurrently; resolves when all complete.
// If any throws, the others still run; the error propagates.
```

### `emitSerial` {#emitserial}

```typescript
bus.on('migration.run', async () => createTables());
bus.on('migration.run', async () => seedDefaults());
bus.on('migration.run', async () => buildIndexes());

await bus.emitSerial('migration.run');
// Runs in order; awaits each before next.
// If one throws, subsequent handlers don't run.
```

### `emitReduce` {#emitreduce}

```typescript
bus.on('request.transform', async (req) => ({ ...req, signed: true }));
bus.on('request.transform', async (req) => ({ ...req, compressed: true }));
bus.on('request.transform', async (req) => ({ ...req, retries: 3 }));

const final = await bus.emitReduce('request.transform', initialReq);
// final = { ...initialReq, signed: true, compressed: true, retries: 3 }
```

Başlangıç değeri (seed), olay adından sonra geçirdiğiniz argüman(lar)dır; her işleyici bir öncekinin **dönüş değerini** kendi argümanı olarak alır. Ara katman (middleware) tarzındadır.

## Eşzamanlılık kontrolü {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

Sınırlı kaynaklara (veritabanı bağlantıları, üçüncü taraf API'ler, CPU yoğunluklu işler) yüklenen işleyicilerin aşırı yığılmasını önlemek için kullanışlıdır.

## Abonelik yönetimi {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` bir `() => void` işlevi döndürür — React `useEffect` temizleme (cleanup) aşamalarında `.off()` kullanımından daha temizdir.

## Joker karakter abonelikleri {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

bus.emit('user.created', user);    // matches
bus.emit('user.deleted', user);    // matches
bus.emit('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter` (`EventEmitter` alt sınıfı); joker karakter + ad alanı (namespace) yönetiminin yanı sıra geçmiş, metrikler ve zamanlama özelliklerini ekler. Yapıcı metodu (constructor) `{ wildcard?, delimiter?, concurrency? }` alır — `wildcard: false` belirtilmedikçe joker karakterler etkindir. Ayırıcı (delimiter) düzeyleri boyunca eşleştirme yapmak için `**` kullanın.

## Geçmiş {#history}

Geçmiş özelliği `EnhancedEventEmitter` içine yerleşiktir — etkinleştirin, ardından sorgulayın veya yeniden oynatın:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

bus.emit('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Varsayılan olarak `MemoryEventStorage` (sınırlı bir tampon bellek) ile desteklenir; isterseniz `EventStorage` arayüzünü uygulayan özel bir `storage` geçirebilirsiniz. Geçmiş mekanizmasını elle bağlamak isterseniz `EventHistory` / `MemoryEventStorage` sınıfları da dışa aktarılmıştır.

## Metrikler {#metrics}

Metrikler de benzer şekilde `EnhancedEventEmitter` içine yerleşiktir:

```typescript
const bus = new EnhancedEventEmitter();
bus.enableMetrics({ slowThreshold: 100, sampleRate: 1 });

// Some time later:
const m = bus.getMetrics();
// {
//   eventsEmitted, eventsFailed,
//   eventCounts:       Map<event, count>,
//   errorCounts:       Map<event, count>,
//   avgProcessingTime: Map<event, ms>,
//   slowestEvents:     Array<{ event, duration }>,
//   listenerCount:     Map<event, count>,
//   memoryUsage,
// }

bus.getMetricsSummary();   // human-readable string
```

Olay başına sayımlar, hata sayıları, gecikme süresi. Altta yatan toplayıcı sınıf `MetricsCollector` olarak dışa aktarılmıştır.

## Zamanlanmış yayımlar {#scheduled-emissions}

Zamanlama, `schedule()` aracılığıyla `EnhancedEventEmitter` içine yerleşiktir:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` yapısı `{ delay?, at?, cron?, retry?, persistent? }` şeklindedir. Bağımsız `EventScheduler` sınıfı — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — da dışa aktarılmıştır.

## Yığın içinde nerelerde kullanılır {#where-its-used-in-the-stack}

| Modül | Kullanım amacı |
| ------ | -------- |
| `titan-events` | `EventsService` / `EventBusService` için temel yapı taşı |
| `titan-telemetry-relay` | Telemetri kayıtları için dahili veri yolu (`EventEmitter` alt sınıfı) |
| Omnitron daemon | Alt sistemler arası sinyal iletimi |
| `titan-pm` | Süreç yaşam döngüsü olayları (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Düğüm kayıt (node-registry) olayları |

## Ne zaman bu paket, ne zaman `titan-events` kullanılmalı {#when-to-use-this-vs-titan-events}

| İhtiyacınız… | Kullanın |
| ------- | --- |
| Tek bir sınıf veya modül içinde süreç içi (in-process) bir yayıcı ise | Doğrudan bu paketi |
| DI, şema doğrulama ve kalıcılık içeren Titan entegrasyonlu bir modül ise | [`titan-events`](../titan/modules/events.mdx) |
| En az bir kez teslimat (at-least-once) garantili süreçler arası olaylar ise | [`titan-notifications`](../titan/modules/notifications.mdx) |

Bu paket **temel yapı taşıdır**; `titan-events` ise bunun etrafındaki çatı (framework) entegrasyonudur.

## Performans {#performance}

| İşlem | Süre |
| -- | ---- |
| Tekil senkron `emit()` | < 1 μs (`Map` tabanlı dinleyici araması) |
| N eşzamansız işleyici ile `emitParallel` | En yavaş işleyici tarafından belirlenir |
| N eşzamansız işleyici ile `emitSerial` | Tüm işleyicilerin toplamı + Promise ek yükü |
| Joker karakter eşleşmesi | Yayım başına O(işleyici sayısı) (doğrusal tarama) |
| Abonelik ekleme / kaldırma | O(1) |

## Ayrıca bakınız {#see-also}

- [titan-events](../titan/modules/events.mdx) — Bunun üzerine inşa edilmiş Titan modülü
- [common](./common.md) — Kardeş yardımcı paket (`pLimit`, eşzamanlılık sınırlayıcısına güç verir)
