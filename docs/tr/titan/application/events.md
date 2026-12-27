---
sidebar_position: 5
id: "tr/titan/application/events"
slug: "/tr/docs/titan/application/events"
title: "Uygulama Olayları"
description: "Framework olay veri yolu — nelerin tetiklendiği, nelere abone olunacağı ve nelerin göz ardı edileceği."
locale: "tr"
canonicalId: "titan/application/events"
canonicalSha256: "eef849f0b9763539"
---

# Uygulama Olayları {#application-events}

Çekirdek, `Application` olay veri yolu aracılığıyla tiplenmiş bir olay
kümesi yayar. Framework davranışını gözlemlemeniz veya çalışma zamanını
ölçümlemeniz gerektiğinde abone olun.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit('user.created', { id, email });   // user events too
```

`on`, tiplenmiş bir `ApplicationEvent` enum değeri (veya özel olaylar
için bir dize) kabul eder. İşleyiciler `(data, meta?)` parametrelerini
alır; burada `meta` olay üst verilerini taşır. İşleyici dönüş değerleri
göz ardı edilir.

## Framework tarafından yayılan olaylar {#framework-emitted-events}

| Enum                              | Dize değeri              | Yük (çekirdek tarafından yayıldığı şekliyle)     |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting`       | `'starting'`             | _(yok)_                                          |
| `ApplicationEvent.Started`        | `'started'`              | _(yok)_                                          |
| `ApplicationEvent.Stopping`       | `'stopping'`             | _(yok)_                                          |
| `ApplicationEvent.Stopped`        | `'stopped'`              | _(yok)_                                          |
| `ApplicationEvent.Error`          | `'error'`                | ham `Error` (veya veri yolundan `{ error }`)     |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'`  | `{ module }`                                     |
| `ApplicationEvent.ModuleStarted`  | `'module:started'`       | `{ module }`                                     |
| `ApplicationEvent.ModuleStopped`  | `'module:stopped'`       | `{ module }`                                     |
| `ApplicationEvent.ConfigChanged`  | `'config:changed'`       | `{ config }` (tam yeniden yapılandırma) veya `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`    | `'health:check'`         | _(ayrılmıştır; çekirdeğin kendisi tarafından yayılmaz)_ |
| `ApplicationEvent.Signal`         | `'signal'`               | `{ signal }`                                     |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }` (veya `{ error, recovered: true }`)    |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }`                          |
| `ApplicationEvent.StateSave`      | `'state:save'`           | _(yok)_                                          |
| `ApplicationEvent.ShutdownStart`  | `'shutdown:start'`       | `{ reason, details }`                            |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'`  | `{ reason, success }`                            |
| `ApplicationEvent.ShutdownError`  | `'shutdown:error'`       | `{ reason, error }`                              |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                               |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }`                               |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'`   | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit`    | `'process:exit'`         | `{ code }`                                       |
| `ApplicationEvent.Custom`         | `'custom'`               | yayıcıya bağlıdır                                |

Tam enum, `@omnitron-dev/titan/application` modülünden veya kök barrel
üzerinden `ApplicationEvent` olarak dışa aktarılır.

## Tiplenmiş işleyiciler {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

Veri tipi, çekirdeğin o olay için gerçekte yaydığı tiptir; tam alan
yapıları minör sürümler arasında değişebilir, bu nedenle derin alanları
okuyan işleyiciler savunmacı olmalıdır (isteğe bağlı zincirleme —
optional chaining — kullanın).

## Özel olaylar {#custom-events}

Modüller kendi olaylarını yayabilir ve bunlara abone olabilir. Olay
adı serbest biçimli bir dizedir; yük (payload) yayıcı tarafından
tiplenir.

```typescript
app.emit('user.created', { id, email });

app.on('user.created', (data) => { /* … */ });
```

Ölçülü kullanın. Servisler arasındaki alan (domain) olayları için
[`titan-events`](../modules/events) modülünü tercih edin — şema
doğrulama, zamanlanmış teslimat ve yapılandırılmış işleyici
bileşimi sunar. Uygulama olay veri yolu iş akışları için değil,
*framework düzeyinde* sinyalleşme ve anlık hafif bildirimler içindir.

## Yaygın abonelikler {#common-subscriptions}

### Başlatma zamanlaması {#boot-timing}

`Started` yük taşımaz — tetiklendiği anda `app.uptime` değerini
(başlangıçtan bu yana geçen ms) okuyun:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.histogram('app.boot.ms').observe(app.uptime);
});
```

### Çökme sinyalleri {#crash-signals}

`Error` ham `Error` nesnesini iletir (süreç içi olay veri yolu bunu
`{ error }` olarak sarmalayabilir — savunmacı davranın):

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  oncall.page({ message: 'Titan lifecycle error', error });
});
```

### Yapılandırma değişikliği denetimi {#config-change-audit}

```typescript
app.on(ApplicationEvent.ConfigChanged, (data) => {
  // `{ config }` on a full reconfigure, `{ key, value }` on setConfig().
  audit.log('config.changed', data);
});
```

### Kapanış kayıtları {#shutdown-bookkeeping}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Olay sıralama garantileri {#event-ordering-guarantees}

- Aynı aşama için framework olayları bağımlılık sırasına göre
  tetiklenir (kancaların kendileriyle aynı sırada).
- Bir işleyicinin içinden yayılan olaylar kuyruğa alınır; mevcut
  işleyici döndükten sonra çalışırlar.
- `emit` işleyicileri **beklemez** (`await` etmez). Eşzamanlı
  koordinasyon için bunun yerine yaşam döngüsü kancalarını kullanın.

## Anti-kalıplar {#anti-patterns}

- **İşleyicilerden uygulama durumunu değiştirmek.** İşleyiciler
  gözlemcidir. Kendinizi bir işleyiciden sağlayıcı başlatırken veya
  durdururken buluyorsanız, muhtemelen aradığınız şey bir yaşam
  döngüsü kancasıdır.
- **İşleyicilerde uzun süren asenkron işler yapmak.** İşleyiciler
  beklenmez. Ağır iş yapan bir `async` işleyici çalışır, ancak olay
  veri yolu bunun için sonraki olayları geciktirmez. Uzun işler için
  zamanlanmış bir iş (scheduled job) kullanın ve bunu işleyiciden
  tetikleyin.
- **Kullanıcı olaylarını bir taşıma katmanı gibi ele almak.** Uygulama
  olay veri yolu süreç içidir ve teslimat garantisi yoktur. Süreçler
  arası olaylar için Redis üzerinden `titan-events` veya bildirimler
  modülünü kullanın.

[Modül tanımlama](../modules-system/defining-modules.md) sayfası, olayları yayan ve işleyen sağlayıcıların nereye kaydedileceğini açıklar.
