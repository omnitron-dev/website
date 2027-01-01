---
sidebar_position: 5
id: "tr/titan/application/events"
slug: "/tr/docs/titan/application/events"
title: "Uygulama Olayları"
description: "Çatı olay veri yolu — ne zaman tetiklenir, nelere abone olunmalı ve neler göz ardı edilmelidir."
locale: "tr"
canonicalId: "titan/application/events"
canonicalSha256: "62090be699f21db4"
---

# Uygulama Olayları {#application-events}

Çekirdek, `Application` olay veri yolu aracılığıyla tipli bir olay kümesi
yayar. Çatı davranışını gözlemlemeniz veya çalışma zamanını izlemeniz
gerektiğinde bu olaylara abone olun.

## API {#api}

```typescript
import { ApplicationEvent } from '@omnitron-dev/titan';

app.on(ApplicationEvent.Started, (data) => { /* … */ });
app.off(ApplicationEvent.Started, handler);
app.once(ApplicationEvent.Started, (data) => { /* … */ });
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
```

`on`, `once` ve `off` yöntemleri `ApplicationEvent` enum değerleriyle
tiplenmiştir (`emit` ve `emitAsync` ise `ApplicationEvent | string` kabul eder).
İşleyiciler `(data, meta?)` parametrelerini alır; burada `meta`, olay meta
verilerini taşır. İşleyici dönüş değerleri yok sayılır.

## Çatı tarafından yayılan olaylar {#framework-emitted-events}

| Enum                              | Dize değeri              | Veri yükü (çekirdek tarafından yayıldığı şekliyle) |
| --------------------------------- | ------------------------ | ------------------------------------------------ |
| `ApplicationEvent.Starting`       | `'starting'`             | _(yok)_                                          |
| `ApplicationEvent.Started`        | `'started'`              | _(yok)_                                          |
| `ApplicationEvent.Stopping`       | `'stopping'`             | _(yok)_                                          |
| `ApplicationEvent.Stopped`        | `'stopped'`              | _(yok)_                                          |
| `ApplicationEvent.Error`          | `'error'`                | ham `Error` (veya olay veri yolundan `{ error }`) |
| `ApplicationEvent.ModuleRegistered` | `'module:registered'`  | `{ module }`                                     |
| `ApplicationEvent.ModuleStarted`  | `'module:started'`       | `{ module }`                                     |
| `ApplicationEvent.ModuleStopped`  | `'module:stopped'`       | `{ module }`                                     |
| `ApplicationEvent.ConfigChanged`  | `'config:changed'`       | `{ config }` (tam yeniden yapılandırma) veya `{ key, value }` (`setConfig`) |
| `ApplicationEvent.HealthCheck`    | `'health:check'`         | _(ayrılmıştır; çekirdeğin kendisi tarafından yayılmaz)_ |
| `ApplicationEvent.Signal`         | `'signal'`               | `{ signal }`                                     |
| `ApplicationEvent.UncaughtException` | `'uncaughtException'` | `{ error }` (veya `{ error, recovered: true }`)    |
| `ApplicationEvent.UnhandledRejection` | `'unhandledRejection'` | `{ reason, promise }` (veya kurtarılan operasyonel retler için `{ reason, promise, recovered: true }`) |
| `ApplicationEvent.StateSave`      | `'state:save'`           | _(yok)_                                          |
| `ApplicationEvent.ShutdownStart`  | `'shutdown:start'`       | `{ reason, details }`                            |
| `ApplicationEvent.ShutdownComplete` | `'shutdown:complete'`  | `{ reason, success }`                            |
| `ApplicationEvent.ShutdownError`  | `'shutdown:error'`       | `{ reason, error }`                              |
| `ApplicationEvent.ShutdownTaskComplete` | `'shutdown:task:complete'` | `{ task }`                               |
| `ApplicationEvent.ShutdownTaskError` | `'shutdown:task:error'` | `{ task, error }`                               |
| `ApplicationEvent.LifecyclePhaseEvent` | `'lifecycle:phase'`   | `LifecyclePhaseEvent` (`{ phase, kind, taskName?, error?, … }`) |
| `ApplicationEvent.ProcessExit`    | `'process:exit'`         | `{ code }`                                       |
| `ApplicationEvent.Custom`         | `'custom'`               | yayıcıya bağlıdır                                |

Tam enum, `@omnitron-dev/titan/application` paketinden veya kök barrel
dosyası üzerinden `ApplicationEvent` olarak dışa aktarılır.

## Tipli işleyiciler {#typed-handlers}

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

Veri türü, çekirdeğin o olay için fiilen yaydığı türdür; kesin alan
biçimleri minör sürümler arasında değişebilir, bu nedenle derin alanları
okuyan işleyiciler savunmacı yazılmalıdır (isteğe bağlı zincirleme kullanın).

## Özel olaylar {#custom-events}

Modüller `ApplicationEvent.Custom` üzerinde özel veri yükleri yayabilir
(veya `on` / `once` / `off` parametre türlerini `ApplicationEvent` ile
sınırlandırırken `emit` / `emitAsync` `ApplicationEvent | string` kabul
ettiğinden, abone olurken özel bir dize olay adını `ApplicationEvent`
olarak dönüştürebilirsiniz):

```typescript
app.emit(ApplicationEvent.Custom, { type: 'user.created', id, email });
app.on(ApplicationEvent.Custom, (data) => { /* … */ });

// Or with a custom string channel (requires cast on `on` in strict TS):
app.emit('user.created', { id, email });
app.on('user.created' as ApplicationEvent, (data) => { /* … */ });
```

İdareli kullanın. Servisler arasındaki alan olayları (domain events) için
[`titan-events`](../modules/events) modülünü tercih edin — size şema
doğrulaması, zamanlanmış teslimat ve yapılandırılmış işleyici bileşimi
sunar. Uygulama olay veri yolu, iş akışları için değil, *çatı düzeyinde*
sinyal verme ve amaca özel hafif bildirimler içindir.

## Yaygın abonelikler {#common-subscriptions}

### Başlatma zamanlaması {#boot-timing}

`Started` herhangi bir veri yükü taşımaz — tetiklendiği anda
`app.uptime` (başlangıçtan itibaren ms) değerini okuyun:

```typescript
app.on(ApplicationEvent.Started, () => {
  metrics.recordTyped('histogram', 'app_boot_ms', { app: 'my-api' }, app.uptime);
});
```

### Çökme sinyalleri {#crash-signals}

`Error` ham `Error` nesnesini iletir (süreç içi olay veri yolu bunu
`{ error }` olarak sarmalayabilir — savunmacı olun):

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

- Aynı aşamaya ait çatı olayları bağımlılık sırasına göre tetiklenir
  (kancaların kendileriyle aynı sırada).
- Bir işleyicinin içinden yayılan olaylar **eşzamanlı ve yeniden girilebilir
  (re-entrant)** olarak dağıtılır (dahili bir kuyruk yoktur — iç içe geçmiş
  olayın dinleyicileri, `emit()` dış işleyiciye dönmeden hemen önce çalışır).
- `emit` işleyicileri **beklemez (await etmez)**. Eşzamanlı koordinasyon
  için bunun yerine yaşam döngüsü kancalarını kullanın.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **İşleyicilerden uygulama durumunu değiştirmek.** İşleyiciler
  gözlemcidir. Kendinizi bir işleyiciden sağlayıcıları başlatırken veya
  durdururken buluyorsanız, muhtemelen bir yaşam döngüsü kancasına
  ihtiyacınız vardır.
- **İşleyicilerde uzun süren asenkron işlemler.** İşleyiciler
  beklenmez. Ağır iş yapan bir `async` işleyici çalışacaktır, ancak
  olay veri yolu sonraki olayları onun için geciktirmeyecektir. Uzun
  süren işler için zamanlanmış bir görev kullanın ve bunu işleyiciden tetikleyin.
- **Kullanıcı olaylarını bir aktarım katmanı gibi ele almak.** Uygulama
  olay veri yolu süreç içidir ve teslimat garantisi yoktur. Süreçler arası
  olaylar için Redis üzerinden `titan-events` veya bildirimler modülünü
  kullanın.

[Modülleri tanımlama](../modules-system/defining-modules.md), olayları yayan ve işleyen sağlayıcıların nereye kaydedileceğini açıklar.
