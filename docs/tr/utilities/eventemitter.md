---
sidebar_position: 4
id: "tr/utilities/eventemitter"
slug: "/tr/docs/utilities/eventemitter"
title: "Olay Yayıcı"
description: "Paralel, sıralı ve indirgeme desenlerine sahip asenkron olay yayıcı."
locale: "tr"
canonicalId: "utilities/eventemitter"
canonicalSha256: "5ff4f0de66354d58"
---

# @omnitron-dev/eventemitter {#omnitron-dev-eventemitter}

```bash
pnpm add @omnitron-dev/eventemitter
```

Node, Bun ve tarayıcıda çalışan, asenkron öncelikli (`eventemitter3` bağımlılığı olmayan özel uygulama) bir olay yayıcı. Standart bir senkron yayıcının üzerine paralel/sıralı/indirgeme yayınlama desenlerini ve ayrıca joker karakterler (wildcards), geçmiş, metrikler ve zamanlama özelliklerine sahip bir `EnhancedEventEmitter` alt sınıfını ekler.

`packages/eventemitter/src/` dizinine göre doğrulanmıştır.

## Neden yalnızca düz bir senkron yayıcı kullanmayalım? {#why-not-just-a-plain-sync-emitter}

Node'un yerleşik `EventEmitter` sınıfı, işleyicileri kayıt sırasıyla **senkron** olarak çağırır. Bu durum iki yaygın senaryoda yetersiz kalır:

1. **Paralel çalışması gereken asenkron işleyiciler** — senkron yayınlama `await` yapmaz; promise'ler `.emit()` çağrısından bekletilmeden geçer.
2. **Türetilmiş bir sonuç üreten asenkron işleyiciler** — yerleşik bir indirgeme (reduce) mekanizması yoktur.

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

> Temel `EventEmitter` sınıfı bir olay haritası üzerinde jenerik **değildir** ve
> gevşek `(event, ...args)` tiplemesi kullanır. Tip güvenli eşlenmiş olaylar
> (`emitTyped`), joker karakterler, geçmiş ve metrikler için (aşağıdaki)
> `EnhancedEventEmitter<TEventMap>` sınıfını kullanın.

## Dört yayınlama deseni {#four-emission-patterns}

| Yöntem | Davranış | Kullanım senaryosu |
| ------ | -------- | ------------------ |
| `emit(event, ...args)` | Senkron, `boolean` döndürür | Ateşle-ve-unut (fire-and-forget), senkron işleyiciler |
| `emitParallel(event, ...args)` | Tüm işleyicileri eşzamanlı olarak bekler; sonuç dizisine çözümlenir | Bağımsız yan etkiler (e-posta + günlük + analitik) |
| `emitSerial(event, ...args)` | İşleyicileri kayıt sırasıyla tek tek bekler; sonuç dizisine çözümlenir | Sıraya duyarlı işlem hatları |
| `emitReduce(event, ...args)` | İşleyicileri zincirler; her biri bir öncekinin dönüş değerini alır | Ara katman (middleware) üzerinden kademeli sonuç oluşturma |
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

Başlangıç değeri (seed), olay adından sonra geçirdiğiniz argüman(lar)dır; her
işleyici bir önceki işleyicinin **dönüş değerini** kendi argümanı olarak
alır. Ara katman (middleware) tarzındadır.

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

Sınırlı kaynaklara (veritabanı bağlantıları, üçüncü taraf API'ler, CPU yoğun
işler) erişen işleyicilerin aynı anda yığılmasını önlemek için kullanışlıdır.

## Abonelik yönetimi {#subscription-management}

```typescript
const unsubscribe = bus.subscribe('user.created', handler);
// later:
unsubscribe();

// Or use once:
bus.once('user.created', handleFirstOnly);
```

`subscribe()`, `() => void` döndürür — React `useEffect` temizleme
işlemlerinde `.off()` yönteminden daha temizdir.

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

`EnhancedEventEmitter<TEventMap>` (`EventEmitter` alt sınıfı); joker karakter +
ad alanı yönetimi, tipli haritalar (`onTyped`, `emitTyped`), gelişmiş
işleyiciler (`onEnhanced`, `subscribeEnhanced`), onaylı teslimat
(`emitAcknowledged` — statik `DeliverySubscriptions` veya `before`
kesicileri tamamlandıktan sonra bir kez değerlendirilen tembel bir
`() => DeliverySubscriptions` sağlayıcısı kabul eder ve teslimat protokolünü
`Symbol.for('@omnitron-dev/eventemitter/ack-owner/v2')` üzerinden sahip sınıfa
bağlar), toplu işleme (`subscribeBatch`), kesiciler (`addInterceptor`),
`throttle`/`debounce`, `dispose()` ve ayrıca geçmiş, metrikler ile zamanlama
özelliklerini ekler. Yapıcısı `{ wildcard?, delimiter?, concurrency? }`
alır — `wildcard: false` belirtilmedikçe joker karakterler etkindir. Ayırıcı
seviyeleri arasında eşleşme yapmak için `**` kullanın.

> **Önemli:** `EnhancedEventEmitter` üzerinde düz `.emit(event, ...args)`
> çağırmak yalnızca `throttle`/`debounce` kontrolü yapar ve doğrudan
> `super.emit()` yöntemine devreder — joker karakter dinleyicilerini **asla**
> tetiklemez, `metadata` eklemez veya geçmiş/metrik kaydetmez. Bu özellikler
> için `emitEnhanced()`, `emitTyped()` veya `emitAcknowledged()` kullanın.
> Ayrıca `EnhancedEventEmitter.emitReduce(event, data, initialValue, metadata?)`
> yönteminin temel `EventEmitter.emitReduce(event, ...args)` yönteminden farklı
> bir argüman imzası aldığını unutmayın.

## Geçmiş {#history}

Geçmiş özelliği `EnhancedEventEmitter` içinde yerleşiktir — etkinleştirin,
ardından sorgulayın veya yeniden oynatın:

```typescript
import { EnhancedEventEmitter } from '@omnitron-dev/eventemitter';

const bus = new EnhancedEventEmitter();
bus.enableHistory({ maxSize: 1_000, ttl: 60_000 });   // options: { maxSize?, ttl?, filter?, storage?, metadataOnly? }

bus.emitEnhanced('user.created', user);

await bus.getHistory({ event: /^user\./ });   // EventFilter: { event?: string (substring) | RegExp, from?, to?, tags?, correlationId? }
await bus.replay({ event: 'user.created' });
// Re-fires matching events through the bus (useful for debugging / disaster recovery)
```

Varsayılan olarak `MemoryEventStorage` (sınırlı bir arabellek) ile
desteklenir; `EventStorage` arayüzünü uygulayan özel bir `storage`
geçirebilirsiniz. Geçmişi elle bağlamak isterseniz `EventHistory` /
`MemoryEventStorage` sınıfları da dışa aktarılmıştır. `enableHistory` üzerinde
`metadataOnly: true` ayarı etkinleştirildikten sonra kalıcıdır ve saklanan
girdilerden olay yüklerini çıkarır (bu durumda `replay()` çağırmak
`'Cannot replay metadata-only history'` hatası fırlatır). Ayrıca
`EmitOptions.propagate`, `WildcardOptions.maxListeners`,
`ListenerOptions.priority`, `ListenerOptions.circuit` ve
`ErrorHandlingOptions` alanlarının `v0.4.48` sürümünde tipler üzerinde
`NOT IMPLEMENTED` olarak bildirildiğini unutmayın.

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

Olay başına sayımlar, hata sayımları, gecikme süresi. Altta yatan toplayıcı
sınıfı `MetricsCollector` olarak dışa aktarılmıştır.

## Zamanlanmış yayınlar {#scheduled-emissions}

Zamanlama, `EnhancedEventEmitter` içinde `schedule()` aracılığıyla yerleşik
olarak sunulur:

```typescript
const bus = new EnhancedEventEmitter();

// Fire once in 5 seconds:
bus.schedule('reminder.fire', { userId }, { delay: 5_000 });

// Fire at a specific time:
const id = bus.schedule('report.run', {}, { at: new Date('2026-01-01T00:00:00Z') });

// Cancel:
bus.cancelSchedule(id);
```

`ScheduleOptions`, `{ delay?, at?, cron?, retry? }` seçeneklerini destekler.
Tüm zamanlanmış yayınlar yalnızca bellekte yaşar ve süreç yeniden başlatıldığında
kaybolur (TypeScript arayüzünde isteğe bağlı bir `persistent` alanı mevcuttur
ancak **uygulanmamıştır**). `EventScheduler`'ın `cron` ayrıştırıcısının yalnızca
dört sabit ifadeyi (`'* * * * *'`, `'*/5 * * * *'`, `'0 * * * *'`,
`'0 0 * * *'`) tanıyan ve diğer tüm cron dizeleri için sessizce 1 saatlik
aralığa geri dönen minimal bir taslak olduğunu unutmayın — üretim ortamındaki
cron işleri için [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx)
kullanın. Bağımsız `EventScheduler` sınıfı —
`schedule(event, data, options, emitFn)`, `cancel(id)`, `cancelAll()` — da
dışa aktarılmıştır.

## Yığında kullanıldığı yerler {#where-its-used-in-the-stack}

| Modül | Kullanım amacı |
| ----- | -------------- |
| `titan-events` | `EventsService` / `EventBusService` temeli |
| `titan-telemetry-relay` | Telemetri girdileri için dahili veri yolu (`EventEmitter` alt sınıfı) |
| Omnitron arka plan servisi (daemon) | Alt sistemler arası sinyalleşme |
| `titan-pm` | Süreç yaşam döngüsü olayları (`process:crash`, `pool:scaled`, …) |
| `titan-discovery` | Düğüm kayıt defteri olayları |

## Bunu ve `titan-events`'i ne zaman kullanmalı {#when-to-use-this-vs-titan-events}

| Eğer… | Şunu kullanın |
| ----- | ------------- |
| Tek bir sınıf / modül içinde süreç içi bir yayıcıya ihtiyacınız varsa | Doğrudan bu paketi |
| DI, şema doğrulama ve kalıcılık içeren Titan ile entegre bir modüle ihtiyacınız varsa | [`titan-events`](../titan/modules/events.mdx) |
| En az bir kez teslimat (at-least-once) garantili süreçler arası olaylara ihtiyacınız varsa | [`titan-notifications`](../titan/modules/notifications.mdx) |

Bu paket **temel yapı taşıdır**; `titan-events` ise bunun etrafındaki çatı
entegrasyonudur.

## Performans {#performance}

| İşlem | Süre |
| ----- | ---- |
| Tekil senkron `emit()` | < 1 μs (`Map` destekli dinleyici araması) |
| N asenkron işleyicili `emitParallel` | en yavaş işleyici tarafından belirlenir |
| N asenkron işleyicili `emitSerial` | tüm işleyicilerin toplamı + Promise ek yükü |
| Joker karakter eşleşmesi | Yayın başına O(handlers) (doğrusal tarama) |
| Abone ol / abonelikten çık | O(1) |

## Ayrıca bakınız {#see-also}

- [titan-events](../titan/modules/events.mdx) — Bunun üzerine inşa edilmiş Titan modülü
- [common](./common.md) — Kardeş yardımcı paket (`pLimit` eşzamanlılık sınırlayıcısına güç verir)
