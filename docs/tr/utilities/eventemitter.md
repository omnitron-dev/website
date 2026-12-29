---
sidebar_position: 4
id: "tr/utilities/eventemitter"
slug: "/tr/docs/utilities/eventemitter"
title: "Olay Yayıcı (eventemitter)"
description: "Paralel, sıralı ve reduce kalıplarına sahip asenkron olay yayıcı."
locale: "tr"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fffd34ced15dffa7"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Node, Bun ve tarayıcıda çalışan, asenkron öncelikli (async-first) bir olay yayıcıdır (`eventemitter3` bağımlılığı olmayan özel uygulama). Standart bir senkron yayıcının üzerine paralel/sıralı/reduce yayım kalıplarının yanı sıra joker karakterler (wildcards), geçmiş, metrikler ve zamanlama özelliklerine sahip `EnhancedEventEmitter` alt sınıfını ekler.

`packages/eventemitter/src/` üzerinden doğrulanmıştır.

## Neden yalnızca düz bir senkron yayıcı kullanmayalım? {#why-not-just-a-plain-sync-emitter}

Node'un yerleşik `EventEmitter` yapısı işleyicileri kayıt sırasına göre **senkron** olarak çağırır. Bu durum yaygın iki senaryo için yetersizdir:

1. **Paralel çalışması gereken asenkron işleyiciler** — senkron yayım `await` etmez; promise'ler `.emit()` çağrısından beklenmeden geçip gider.
2. **Türetilmiş bir sonuç üreten asenkron işleyiciler** — sonuçları indirgemek (reduce) için yerleşik bir yöntem yoktur.

Bu paket her iki sorunu da çözer. Standart `on` / `once` / `emit` / `off` arayüzü korunur; asenkron `emit*` metotları ise bunun üzerine ek olarak sunulur.

## Hızlı başlangıç {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Temel `EventEmitter` bir olay haritası (event map) üzerinde generic **değildir** ve esnek `(event, ...args)` tiplemesi kullanır. Tür güvenli eşlenmiş olaylar (`emitTyped`), joker karakterler, geçmiş ve metrikler için `EnhancedEventEmitter<TEventMap>` (aşağıda) kullanın.

## Dört yayım kalıbı {#four-emission-patterns}

| Metot | Davranış | Kullanım senaryosu |
| ----- | -------- | ------------------ |
| `emit(event, ...args)` | Senkrondur, `boolean` döner | Ateşle-ve-unut (fire-and-forget), senkron işleyiciler |
| `emitParallel(event, ...args)` | Tüm işleyicileri eşzamanlı olarak bekler; sonuç dizisine çözümlenir | Bağımsız yan etkiler (e-posta + günlük + analitik) |
| `emitSerial(event, ...args)` | İşleyicileri kayıt sırasıyla tek tek bekler; sonuç dizisine çözümlenir | Sıraya duyarlı işlem hatları (pipeline) |
| `emitReduce(event, ...args)` | İşleyicileri zincirler; her biri bir öncekinin dönüş değerini alır | Ara katman (middleware) üzerinden kademeli sonuç oluşturma |
| `emitReduceRight(event, ...args)` | `emitReduce` gibidir ancak ters sırada çalışır | Sağdan ilişkili (right-associative) işlem hatları |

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

Başlangıç değeri (seed), olay adından sonra geçirdiğiniz argüman(lar)dır; her işleyici argüman olarak bir önceki işleyicinin **dönüş değerini** alır. Ara katman (middleware) tarzında çalışır.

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

Sınırlı kaynaklara (veritabanı bağlantıları, üçüncü taraf API'ler, CPU yoğun işlemler) erişen işleyicilerin aynı anda yığılmasını (stampede) önlemek için kullanışlıdır.

## Abonelik yönetimi {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` bir `() => void` fonksiyonu döner; React `useEffect` temizleme (cleanup) işlemlerinde `.off()` kullanımına göre daha temizdir.

## Joker (wildcard) abonelikler {#wildcard-subscriptions}

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();   // wildcards on by default; delimiter '.'

bus.on('user.*', (data, metadata) => {
  // wildcard handlers receive (data, metadata); the matched event
  // name is in metadata.event
  console.log(`user event: ${metadata.event}`, data);
});

// Use emitEnhanced() / emitTyped() / emitAcknowledged() — plain sync emit()
// delegates to base EventEmitter.emit() and skips wildcards, metadata,
// history, and metrics.
await bus.emitEnhanced('user.created', user);    // matches
await bus.emitEnhanced('user.deleted', user);    // matches
await bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (`EventEmitter` alt sınıfı); joker karakter + ad alanı (namespace) yönetimini, tür güvenli haritaları (`onTyped`, `emitTyped`), geliştirilmiş işleyicileri (`onEnhanced`, `subscribeEnhanced`), onaylı teslimatı (`emitAcknowledged` — statik `DeliverySubscriptions` veya `before` kesicileri tamamlandıktan sonra bir kez değerlendirilen tembel bir `() => DeliverySubscriptions` sağlayıcısı kabul eder ve teslimat protokolünü `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')` üzerinden sahip sınıfa bağlar), toplu işlemeyi (`subscribeBatch`), kesicileri (interceptors) (`addInterceptor`), `throttle`/`debounce`, `dispose()`, ayrıca geçmiş, metrikler ve zamanlama özelliklerini ekler. Yapıcısı `{ wildcard?, delimiter?, concurrency? }` parametrelerini alır — `wildcard: false` verilmediği sürece joker karakterler etkindir. Ayırıcı (delimiter) düzeyleri arasında eşleşme yapmak için `**` kullanın.

> **Önemli:** `EnhancedEventEmitter` üzerinde düz `.emit(event, ...args)` çağırmak yalnızca throttle/debounce kontrolü yapar ve doğrudan `super.emit()` metoduna devreder — joker dinleyicileri **asla** tetiklemez, `metadata` eklemez veya geçmiş/metrik kaydı tutmaz. Bu özellikler için `emitEnhanced()`, `emitTyped()` veya `emitAcknowledged()` kullanın. Ayrıca `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` metodunun temel `EventEmitter.emitReduce(event, ...args)` metodundan farklı bir argüman imzası aldığını unutmayın.

## Geçmiş {#history}

Geçmiş özelliği `EnhancedEventEmitter` içinde yerleşiktir — etkinleştirin, ardından sorgulayın veya yeniden oynatın:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Varsayılan olarak `MemoryEventStorage` (sınırlı bir arabellek) ile desteklenir; `EventStorage` arayüzünü uygulayan özel bir `storage` geçirebilirsiniz. Geçmişi elle bağlamak isterseniz `EventHistory` / `MemoryEventStorage` sınıfları da dışa aktarılır.

## Metrikler {#metrics}

Metrikler de benzer şekilde `EnhancedEventEmitter` içinde yerleşiktir:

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

Olay başına sayılar, hata sayıları ve gecikme sürelerini takip eder. Altta yatan toplayıcı sınıf `MetricsCollector` olarak dışa aktarılır.

## Zamanlanmış yayımlar {#scheduled-emissions}

Zamanlama, `EnhancedEventEmitter` içinde `schedule()` aracılığıyla yerleşiktir:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` yapısı `{ delay?, at?, cron?, retry? }` seçeneklerini destekler. Tüm zamanlanmış yayımlar yalnızca bellekte tutulur ve süreç yeniden başlatıldığında kaybolur (TypeScript arayüzünde isteğe bağlı bir `persistent` alanı bulunsa da **uygulanmamıştır**). Bağımsız `EventScheduler` sınıfı da — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — dışa aktarılır.

## Yığında kullanıldığı yerler {#where-its-used-in-the-stack}

| Modül | Kullanım amacı |
| ----- | -------------- |
| `titan-events` | `EventsService` / `EventBusService` temel yapısı |
| `titan-telemetry-relay` | Telemetri kayıtları için dahili veri yolu (`EventEmitter` alt sınıfı) |
| Omnitron daemon | Alt sistemler arası sinyal iletimi |
| `titan-pm` | Süreç yaşam döngüsü olayları (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Düğüm kayıt defteri (node-registry) olayları |

## Bu paket ne zaman, `titan-events` ne zaman kullanılmalı? {#when-to-use-this-vs-titan-events}

| İhtiyacınız… | Kullanın |
| ------------ | -------- |
| Tek bir sınıf / modül içinde süreç içi (in-process) bir yayıcıysa | Doğrudan bu paket |
| DI, şema doğrulama ve kalıcılık özelliklerine sahip Titan ile entegre bir modülse | [`titan-events`](../titan/modules/events.mdx) |
| En az bir kez teslimat (at-least-once delivery) garantili süreçler arası olaylarsa | [`titan-notifications`](../titan/modules/notifications.mdx) |

Bu paket temel **yapı taşıdır** (primitive); `titan-events` ise bunun etrafındaki çatı (framework) entegrasyonudur.

## Performans {#performance}

| İşlem | Süre |
| ----- | ---- |
| Tekil senkron `emit()` | < 1 μs (`Map` tabanlı dinleyici araması) |
| N asenkron işleyicili `emitParallel` | En yavaş işleyici tarafından belirlenir |
| N asenkron işleyicili `emitSerial` | Tüm işleyicilerin toplamı + `Promise` ek yükü |
| Joker (wildcard) eşleşmesi | Yayım başına O(handlers) (doğrusal tarama) |
| Abone olma / abonelikten çıkma | O(1) |

## Ayrıca bakınız {#see-also}

- [titan-events](../titan/modules/events.mdx) — Bu paket üzerine inşa edilmiş Titan modülü
- [common](./common.md) — Kardeş yardımcı paket (`pLimit`, eşzamanlılık sınırlayıcısına güç verir)
