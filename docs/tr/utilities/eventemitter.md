---
sidebar_position: 4
id: "tr/utilities/eventemitter"
slug: "/tr/docs/utilities/eventemitter"
title: "Olay Yayıcı (eventemitter)"
description: "Paralel, sıralı ve indirgeme (reduce) kalıplarına sahip asenkron olay yayıcı."
locale: "tr"
canonicalId: "utilities/eventemitter"
canonicalSha256: "229fd88cc6dbcfda"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Node, Bun ve tarayıcı ortamlarında çalışan asenkron öncelikli (async-first) bir olay yayıcıdır (`eventemitter3` bağımlılığı olmayan özel bir uygulama). Standart senkron yayıcının üzerine paralel, sıralı ve indirgeme (reduce) yayım kalıplarının yanı sıra joker karakterler, geçmiş, metrikler ve zamanlama özellikleri sunan `EnhancedEventEmitter` alt sınıfını ekler.

`packages/eventemitter/src/` dizinine göre doğrulanmıştır.

## Neden yalnızca düz bir senkron yayıcı kullanmıyoruz? {#why-not-just-a-plain-sync-emitter}

Node'un yerleşik `EventEmitter` yapısı işleyicileri kayıt sırasına göre **senkron** biçimde çağırır. Bu yaklaşım iki yaygın senaryo için yetersiz kalır:

1. **Paralel çalışması gereken asenkron işleyiciler** — senkron yayım bekleme (`await`) yapmaz; Promise'ler `.emit()` çağrısından kaçarak takip edilemez hale gelir.
2. **Türetilmiş bir sonuç üreten asenkron işleyiciler** — yerleşik bir indirgeme (`reduce`) mekanizması yoktur.

Bu paket her iki sorunu da çözer. Standart `on` / `once` / `emit` / `off` arayüzü korunurken asenkron `emit*` yöntemleri ek olarak sunulur.

## Hızlı başlangıç {#quick-start}

```typescript
import { EventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EventEmitter();

bus.on('user.created', async (user) => {
  await sendWelcomeEmail(user);
});

await bus.emitParallel('user.created', newUser);
```

> Temel `EventEmitter` sınıfı bir olay haritası (event map) üzerinde generic **değildir** ve esnek `(event, ...args)` tiplemesi kullanır. Tür güvenli eşlenmiş olaylar (`emitTyped`), joker karakterler, geçmiş ve metrikler için `EnhancedEventEmitter<TEventMap>` sınıfını (aşağıda) kullanın.

## Dört yayım kalıbı {#four-emission-patterns}

| Yöntem | Davranış | Kullanım senaryosu |
| ------ | -------- | ------------------ |
| `emit(event, ...args)` | Senkrondur, `boolean` döndürür | Gönder-ve-unut (fire-and-forget), senkron işleyiciler |
| `emitParallel(event, ...args)` | Tüm işleyicileri eşzamanlı bekler; sonuç dizisi döndürür | Bağımsız yan etkiler (e-posta + günlük + analitik) |
| `emitSerial(event, ...args)` | İşleyicileri kayıt sırasıyla tek tek bekler; sonuç dizisi döndürür | Sıralamaya duyarlı işlem hatları |
| `emitReduce(event, ...args)` | İşleyicileri zincirler; her biri bir öncekinin dönüş değerini alır | Ara katman (middleware) üzerinden kümülatif sonuç oluşturma |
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

Başlangıç değeri (seed), olay adından sonra geçirdiğiniz argüman(lar)dır; her işleyici bir önceki işleyicinin **dönüş değerini** kendi argümanı olarak alır. Ara katman (middleware) tarzındadır.

## Eşzamanlılık denetimi {#concurrency-control}

```typescript
const bus = new EventEmitter(3);     // or: bus.setConcurrency(3)

bus.on('image.process', heavyTransform);

// Even if you emit 100 events in a tight loop, at most 3
// instances of heavyTransform run concurrently.
for (const img of images) {
  bus.emitParallel('image.process', img);
}
```

Sınırlı kaynaklara (veritabanı bağlantıları, üçüncü taraf API'ler, CPU yoğun işlemler) erişen işleyicilerin aynı anda yığılma (stampeding) oluşturmasını önlemek için kullanışlıdır.

## Abonelik yönetimi {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()` işlevi bir `() => void` temizleme fonksiyonu döndürür — bu da React `useEffect` temizleme adımlarında `.off()` kullanımına kıyasla daha temizdir.

## Joker karakter abonelikleri {#wildcard-subscriptions}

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
// history, and metrics. Note: emitEnhanced() and emitTyped() are synchronous
// and return boolean (only emitAcknowledged() returns Promise<void>).
bus.emitEnhanced('user.created', user);    // matches
bus.emitEnhanced('user.deleted', user);    // matches
bus.emitEnhanced('order.placed', order);   // doesn't match
```

`EnhancedEventEmitter<TEventMap>` (`EventEmitter` alt sınıfı); joker karakter + ad alanı (namespace) yönetimi, tiplenmiş haritalar (`onTyped`, `emitTyped`), gelişmiş işleyiciler (`onEnhanced`, `subscribeEnhanced`), onaylı teslimat (`emitAcknowledged` — statik `DeliverySubscriptions` veya `before` yakalayıcıları tamamlandıktan sonra bir kez değerlendirilen tembel `() => DeliverySubscriptions` sağlayıcısı kabul eder ve teslimat protokolünü `Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')` üzerinden sahip sınıfa bağlar), toplu işleme (`subscribeBatch`), yakalayıcılar (`addInterceptor`), `throttle`/`debounce`, `dispose()`, ayrıca geçmiş, metrikler ve zamanlama özelliklerini ekler. Yapıcı metodu `{ wildcard?, delimiter?, concurrency? }` seçeneklerini alır — `wildcard: false` belirtilmedikçe joker karakterler etkindir. Ayırıcı (delimiter) düzeyleri arasında eşleştirme yapmak için `**` kullanın.

> **Önemli:** `EnhancedEventEmitter` üzerinde düz `.emit(event, ...args)` çağırmak yalnızca throttle/debounce denetimi yapar ve doğrudan `super.emit()` metoduna devreder — joker karakter dinleyicilerini **asla** tetiklemez, `metadata` eklemez ve geçmiş/metrik kaydı tutmaz. Bu özellikler için `emitEnhanced()`, `emitTyped()` veya `emitAcknowledged()` yöntemlerini kullanın. Ayrıca `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)` metodunun temel `EventEmitter.emitReduce(event, ...args)` metodundan farklı bir argüman imzası aldığına dikkat edin.

## Geçmiş {#history}

Geçmiş özelliği `EnhancedEventEmitter` içinde yerleşiktir — etkinleştirin, ardından sorgulayın veya yeniden oynatın:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: 'user.*' });   // EventFilter: { event?, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Varsayılan olarak `MemoryEventStorage` (sınırlı bir tampon bellek) ile desteklenir; `EventStorage` arayüzünü uygulayan özel bir `storage` geçirebilirsiniz. Geçmişi elle bağlamak isterseniz `EventHistory` / `MemoryEventStorage` sınıfları da dışa aktarılmıştır. `enableHistory` üzerinde `metadataOnly: true` ayarlamak etkinleştirildikten sonra kalıcıdır (sticky) ve saklanan kayıtlardan olay yüklerini (payload) çıkarır (bu durumda `replay()` çağırmak `'Cannot replay metadata-only history'` hatası fırlatır). Ayrıca `EmitOptions.propagate`, `WildcardOptions.maxListeners`, `ListenerOptions.priority`, `ListenerOptions.circuitBreaker` ve `ErrorHandlingOptions` seçeneklerinin `v0.4.46` sürümünde tür tanımlarında `NOT IMPLEMENTED` olarak bildirildiğini unutmayın.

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

Olay başına sayımlar, hata sayımları ve gecikme ölçümleri sağlar. Alttaki toplayıcı sınıfı `MetricsCollector` adıyla dışa aktarılmıştır.

## Zamanlanmış yayımlar {#scheduled-emissions}

Zamanlama, `EnhancedEventEmitter` içinde `schedule()` yöntemiyle yerleşik olarak sunulur:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions` seçenekleri `{ delay?, at?, cron?, retry? }` alanlarını destekler. Tüm zamanlanmış yayımlar yalnızca bellekte tutulur ve süreç yeniden başlatıldığında kaybolur (TypeScript arayüzünde isteğe bağlı bir `persistent` alanı bulunsa da **uygulanmamıştır**). `EventScheduler` içindeki `cron` ayrıştırıcısının yalnızca dört sabit ifadeyi (`'* * * * *'`, `'*/5 * * * *'`, `'0 * * * *'`, `'0 0 * * *'`) tanıyan ve diğer tüm cron dizgileri için sessizce 1 saatlik aralığa geri dönen asgari düzeyde bir taslak (stub) olduğunu unutmayın — üretim ortamındaki cron işleri için [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) kullanın. Bağımsız `EventScheduler` sınıfı — `schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — da dışa aktarılmıştır.

## Yığında kullanıldığı yerler {#where-its-used-in-the-stack}

| Modül | Kullanım amacı |
| ----- | -------------- |
| `titan-events` | `EventsService` / `EventBusService` sınıflarının temeli |
| `titan-telemetry-relay` | Telemetri kayıtları için dahili veri yolu (`EventEmitter` alt sınıfı) |
| Omnitron arka plan servisi | Alt sistemler arası sinyalleşme |
| `titan-pm` | Süreç yaşam döngüsü olayları (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Düğüm kayıt defteri (node-registry) olayları |

## Bunu ne zaman, `titan-events` modülünü ne zaman kullanmalı {#when-to-use-this-vs-titan-events}

| İhtiyacınız… | Kullanın |
| ------------ | -------- |
| Tek bir sınıf / modül içinde süreç içi (in-process) bir yayıcıysa | Doğrudan bu paketi |
| DI, şema doğrulama ve kalıcılık içeren Titan entegreli bir modülse | [`titan-events`](../titan/modules/events.mdx) |
| En az bir kez teslimat (at-least-once) garantili süreçler arası olaylarsa | [`titan-notifications`](../titan/modules/notifications.mdx) |

Bu paket **temel yapı taşıdır**; `titan-events` ise bunun etrafındaki çatı (framework) entegrasyonudur.

## Performans {#performance}

| İşlem | Süre |
| ----- | ---- |
| Tekil senkron `emit()` | < 1 μs (`Map` tabanlı dinleyici araması) |
| N asenkron işleyicili `emitParallel` | En yavaş işleyici tarafından belirlenir |
| N asenkron işleyicili `emitSerial` | Tüm işleyicilerin toplamı + `Promise` ek yükü |
| Joker karakter eşleştirme | Yayım başına O(işleyiciler) (doğrusal tarama) |
| Abone olma / abonelikten çıkma | O(1) |

## Ayrıca bakınız {#see-also}

- [titan-events](../titan/modules/events.mdx) — Bunun üzerine inşa edilmiş Titan modülü
- [common](./common.md) — Kardeş yardımcı paket (`pLimit` eşzamanlılık sınırlayıcısına güç verir)
