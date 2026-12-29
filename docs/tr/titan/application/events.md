---
sidebar_position: 5
id: "tr/titan/application/events"
slug: "/tr/docs/titan/application/events"
title: "Uygulama Olayları"
description: "Çatı olay veri yolu — nelerin tetiklendiği, nelere abone olunacağı ve nelerin göz ardı edileceği."
locale: "tr"
canonicalId: "titan/application/events"
canonicalSha256: "d561ccfb09d44367"
---

# Uygulama Olayları {#application-events}

Çekirdek, `Application` olay veri yolu üzerinden tiplenmiş bir olay kümesi yayınlar. Çatı davranışını gözlemlemeniz veya çalışma zamanını enstrümante etmeniz gerektiğinde abone olun.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`, `once` ve `off` yöntemleri `ApplicationEvent` enum değerlerine göre tiplenmiştir (`emit` ve `emitAsync` ise `ApplicationEvent | string` kabul eder). İşleyiciler `(data, meta?)` parametrelerini alır; burada `meta` olay üstverisini taşır. İşleyici dönüş değerleri göz ardı edilir.

## Çatı tarafından yayınlanan olaylar {#framework-emitted-events}

| Enum                              | String değeri            | Yük (çekirdek tarafından yayınlandığı şekliyle) |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting`       | `'starting'`             | _(yok)_                                          |
| `ApplicationEvent.Started`        | `'started'`              | _(yok)_                                          |
| `ApplicationEvent.Stopping`       | `'stopping'`             | _(yok)_                                          |
| `ApplicationEvent.Stopped`        | `'stopped'`              | _(yok)_                                          |
| `ApplicationEvent.Error`          | `'error'`                | ham `Error` (veya veri yolundan gelen `{ error }`) |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'`  | `{ module }`                                     |
| `ApplicationEvent.ModuleStarted`  | `'module:started'`       | `{ module }`                                     |
| `ApplicationEvent.ModuleStopped`  | `'module:stopped'`       | `{ module }`                                     |
| `ApplicationEvent.ConfigChanged`  | `'config:changed'`       | `{ config }` (tam yeniden yapılandırma) veya `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`    | `'health:check'`         | _(ayrılmıştır; çekirdeğin kendisi tarafından yayınlanmaz)_ |
| `ApplicationEvent.Signal`         | `'signal'`               | `{ signal }`                                     |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }` (veya `{ error, recovered: true }`)  |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }`                          |
| `ApplicationEvent.StateSave`      | `'state:save'`           | _(yok)_                                          |
| `ApplicationEvent.ShutdownStart`  | `'shutdown:start'`       | `{ reason, details }`                            |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'`  | `{ reason, success }`                            |
| `ApplicationEvent.ShutdownError`  | `'shutdown:error'`       | `{ reason, error }`                              |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                               |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }`                               |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'`   | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit`    | `'process:exit'`         | `{ code }`                                       |
| `ApplicationEvent.Custom`         | `'custom'`               | yayınlayıcıya bağlıdır                           |

Tam enum, `@omnitron-dev/titan/application` içinden veya kök varil (barrel) dosyası üzerinden `ApplicationEvent` olarak dışa aktarılır.

## Tiplenmiş işleyiciler {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

Veri tipi, çekirdeğin o olay için gerçekte yayınladığı şeydir; kesin alan yapıları minör sürümler arasında değişebilir, bu nedenle derin alanları okuyan işleyiciler savunmacı olmalıdır (opsiyonel zincirleme kullanın).

## Özel olaylar {#custom-events}

Modüller `ApplicationEvent.Custom` üzerinde özel yükler yayınlayabilir (veya `on` / `once` / `off` parametre tiplerini `ApplicationEvent` ile sınırlandırırken `emit` / `emitAsync` `ApplicationEvent | string` kabul ettiğinden, abone olurken özel bir string olay adını `ApplicationEvent` tipine dönüştürebilir):

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

Ölçülü kullanın. Servisler arası alan (domain) olayları için [`titan-events`](../modules/events) modülünü tercih edin — size şema doğrulaması, zamanlanmış teslimat ve yapılandırılmış işleyici bileşimi sunar. Uygulama olay veri yolu iş akışları için değil, *çatı düzeyinde* sinyalleşme ve amaca yönelik hafif bildirimler içindir.

## Yaygın abonelikler {#common-subscriptions}

### Başlatma zamanlaması {#boot-timing}

`Started` herhangi bir yük taşımaz — tetiklendiği anda `app.uptime` (başlangıçtan itibaren ms) değerini okuyun:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### Çökme sinyalleri {#crash-signals}

`Error` ham `Error` nesnesini iletir (süreç içi olay veri yolu bunu `{ error }` şeklinde sarmalayabilir — savunmacı olun):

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
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Olay sıralama garantileri {#event-ordering-guarantees}

- Aynı aşamaya ait çatı olayları bağımlılık sırasıyla tetiklenir (kancaların kendileriyle aynı).
- Bir işleyicinin içinden yayınlanan olaylar kuyruğa alınır; mevcut işleyici döndükten sonra çalışırlar.
- `emit` işleyicileri **beklemez**. Eşzamanlı koordinasyon için bunun yerine yaşam döngüsü kancalarını kullanın.

## Anti-kalıplar {#anti-patterns}

- **İşleyicilerden uygulama durumunu değiştirmek.** İşleyiciler gözlemcidir. Kendinizi bir işleyiciden sağlayıcıları başlatırken veya durdururken buluyorsanız, muhtemelen bir yaşam döngüsü kancası arıyorsunuzdur.
- **İşleyicilerde uzun süren asenkron işlemler yapmak.** İşleyiciler beklenmez. Ağır iş yapan bir `async` işleyici çalışacaktır, ancak olay veri yolu sonraki olayları onun için geciktirmeyecektir. Uzun süren işler için zamanlanmış bir görev kullanın ve bunu işleyiciden tetikleyin.
- **Kullanıcı olaylarını bir aktarım katmanı (transport) olarak görmek.** Uygulama olay veri yolu süreç içidir ve teslimat garantisi yoktur. Süreçler arası olaylar için Redis üzerinden `titan-events` veya bildirimler modülünü kullanın.

[Modül tanımlama](../modules-system/defining-modules.md), olayları yayınlayan ve işleyen sağlayıcıların nereye kaydedileceğini açıklar.
