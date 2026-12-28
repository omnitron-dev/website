---
sidebar_position: 4
id: "tr/utilities/eventemitter"
slug: "/tr/docs/utilities/eventemitter"
title: "Olay Yayıcı"
description: "Paralel, sıralı ve indirgeme (reduce) örüntülerine sahip asenkron olay yayıcı."
locale: "tr"
canonicalId: "utilities/eventemitter"
canonicalSha256: "fd6ee606235d437f"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Node, Bun ve tarayıcıda çalışan, asenkron öncelikli (async-first) bir olay yayıcı (özel implementasyon — `eventemitter3` bağımlılığı yoktur). Standart bir senkron yayıcının üzerine paralel/sıralı/indirgeme (reduce) yayım örüntülerini ve ayrıca joker karakterler (wildcards), geçmiş, metrikler ve zamanlama özelliklerine sahip `EnhancedEventEmitter` alt sınıfını ekler.

`packages/eventemitter/src/` üzerinden doğrulanmıştır.

## Neden yalnızca düz bir senkron yayıcı kullanmayalım? {#why-not-just-a-plain-sync-emitter}

Node yerleşik `EventEmitter` sınıfı, işleyicileri kayıt sırasına göre **senkron olarak** çağırır. Bu durum iki yaygın senaryoda yetersiz kalır:

1. **Paralel çalışması gereken asenkron işleyiciler** — senkron yayım `await` etmez; promise'ler `.emit()` çağrısından bekletilmeden geçer.
2. **Türetilmiş bir sonuç üreten asenkron işleyiciler** — indirgeme (reduce) yapmak için yerleşik bir yol yoktur.

Bu paket her iki sorunu da çözer. Standart `on` / `once` / `emit` / `off` arayüzü korunur; asenkron `emit*` yöntemleri ek olarak sunulur.

## Hızlı başlangıç {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Temel `EventEmitter`, bir olay haritası (event map) üzerinde generic **değildir** ve gevşek `(event, ...args)` tiplemesi kullanır. Tür güvenli eşlenmiş olaylar (`emitTyped`), joker karakterler, geçmiş ve metrikler için `EnhancedEventEmitter<TEventMap>` sınıfını (aşağıda) kullanın.

## Dört yayım örüntüsü {#four-emission-patterns}

| Yöntem | Davranış | Kullanım alanı |
| ------ | -------- | -------------- |
| `emit(event, ...args)` | Senkrondur, `boolean` döndürür | Tetikle-ve-unut (fire-and-forget), senkron işleyiciler |
| `emitParallel(event, ...args)` | Tüm işleyicileri eşzamanlı olarak bekler; sonuçların bir dizisine çözümlenir | Bağımsız yan etkiler (e-posta + günlükleme + analitik) |
| `emitSerial(event, ...args)` | İşleyicileri kayıt sırasına göre tek tek bekler; sonuçların bir dizisine çözümlenir | Sıraya duyarlı işlem hatları (pipelines) |
| `emitReduce(event, ...args)` | İşleyicileri zincirler; her biri bir önceki dönüş değerini alır | Ara katman (middleware) üzerinden kademeli olarak sonuç oluşturma |
| `emitReduceRight(event, ...args)` | `emitReduce` gibidir ancak ters sırada çalışır | Sağdan birleşmeli (right-associative) işlem hatları |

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

Başlangıç değeri (seed), olay adından sonra geçirdiğiniz argüman(lar)dır; her işleyici, bir öncekinin **dönüş değerini** kendi argümanı olarak alır. Ara katman (middleware) tarzındadır.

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

Sınırlı kaynaklara (veritabanı bağlantıları, üçüncü taraf API'ler, CPU yoğun işlemler) aynı anda yüklenen işleyicilerin yığılma (stampede) yaratmasını önlemek için kullanışlıdır.

## Abonelik yönetimi {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()`, `() => void` döndürür — React `useEffect` temizleme (cleanup) işlevlerinde `.off()` kullanımına göre daha temizdir.

## Joker karakterli abonelikler {#wildcard-subscriptions}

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

`EnhancedEventEmitter<TEventMap>` (`EventEmitter` alt sınıfı); joker karakter + ad alanı (namespace) yönetimini, tiplenmiş haritaları (`onTyped`, `emitTyped`), gelişmiş işleyicileri (`onEnhanced`, `subscribeEnhanced`), onaylı teslimatı (`emitAcknowledged`), toplu işlemeyi (`subscribeBatch`), yakalayıcıları (`addInterceptor`), `throttle`/`debounce` mekanizmalarını, `dispose()` yöntemini ve bunlara ek olarak geçmiş, metrik ve zamanlama özelliklerini ekler. Yapıcı metodu `{ wildcard?, delimiter?, concurrency? }` alır — `wildcard: false` verilmediği sürece joker karakterler etkindir. Ayırıcı (delimiter) düzeyleri arasında eşleşme yapmak için `**` kullanın.

> **Önemli:** `EnhancedEventEmitter` üzerinde düz `.emit(event, ...args)` çağırmak yalnızca throttle/debounce kontrolü yapar ve doğrudan `super.emit()` metoduna devreder — joker karakter dinleyicilerini **asla** tetiklemez, `metadata` eklemez veya geçmiş/metrik kaydetmez. Bu özellikler için `emitEnhanced()`, `emitTyped()` veya `emitAcknowledged()` kullanın. Ayrıca `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` metodunun temel `EventEmitter.emitReduce(event, ...args)` metodundan farklı bir argüman imzası aldığına dikkat edin.

## Geçmiş {#history}

Geçmiş özelliği `EnhancedEventEmitter` içine yerleşiktir — etkinleştirin, ardından sorgulayın veya yeniden oynatın:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage? }

await bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Varsayılan olarak `MemoryEventStorage` (sınırlı bir arabellek) ile desteklenir; `EventStorage` arayüzünü uygulayan özel bir `storage` geçirebilirsiniz. Geçmişi kendiniz bağlamak isterseniz `EventHistory` / `MemoryEventStorage` sınıfları da dışa aktarılmıştır.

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

Olay başına sayımlar, hata sayıları, gecikme (latency) süresi. Arka plandaki toplayıcı sınıf `MetricsCollector` olarak dışa aktarılmıştır.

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

`ScheduleOptions`, `{ delay?, at?, cron?, retry? }` seçeneklerini destekler. Tüm zamanlanmış yayımlar yalnızca bellekte tutulur ve süreç (process) yeniden başlatıldığında kaybolur (TypeScript arayüzünde isteğe bağlı bir `persistent` alanı bulunur ancak **uygulanmamıştır**). Bağımsız `EventScheduler` sınıfı — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — da dışa aktarılmıştır.

## Yığındaki kullanım yerleri {#where-its-used-in-the-stack}

| Modül | Kullanım amacı |
| ----- | -------------- |
| `titan-events` | `EventsService` / `EventBusService` temeli |
| `titan-telemetry-relay` | Telemetri girdileri için dahili veri yolu (EventEmitter alt sınıfı) |
| Omnitron daemon | Alt sistemler arası sinyalizasyon |
| `titan-pm` | Süreç yaşam döngüsü olayları (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Düğüm kayıt defteri (node-registry) olayları |

## Bu paket ne zaman, `titan-events` ne zaman kullanılmalı? {#when-to-use-this-vs-titan-events}

| Eğer… | Kullanın |
| ----- | -------- |
| Tek bir sınıf / modül içinde süreç içi (in-process) bir yayıcıya ihtiyacınız varsa | Doğrudan bu paketi |
| DI, şema doğrulama ve kalıcılık özelliklerine sahip Titan ile entegre bir modüle ihtiyacınız varsa | [`titan-events`](../titan/modules/events.mdx) |
| En az bir kez teslimat (at-least-once delivery) garantili süreçler arası olaylara ihtiyacınız varsa | [`titan-notifications`](../titan/modules/notifications.mdx) |

Bu paket temel **yapı taşıdır**; `titan-events` ise onun etrafındaki çerçeve (framework) entegrasyonudur.

## Performans {#performance}

| İşlem | Süre |
| ----- | ---- |
| Tekil senkron `emit()` | < 1 μs (`Map` tabanlı dinleyici araması) |
| N asenkron işleyicili `emitParallel` | En yavaş işleyici tarafından belirlenir |
| N asenkron işleyicili `emitSerial` | Tüm işleyicilerin toplamı + Promise ek yükü |
| Joker karakter eşleşmesi | Yayım başına O(handlers) (doğrusal tarama) |
| Abone olma / abonelikten çıkma | O(1) |

## Ayrıca bakınız {#see-also}

- [titan-events](../titan/modules/events.mdx) — Bunun üzerine inşa edilmiş Titan modülü
- [common](./common.md) — Kardeş yardımcı paket (`pLimit`, eşzamanlılık sınırlayıcısına güç verir)
