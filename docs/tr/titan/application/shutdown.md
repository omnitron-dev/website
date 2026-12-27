---
sidebar_position: 3
id: "tr/titan/application/shutdown"
slug: "/tr/docs/titan/application/shutdown"
title: "Zarif Kapatma"
description: "Zorunlu çıkış garantili aşamalı kapatma."
locale: "tr"
canonicalId: "titan/application/shutdown"
canonicalSha256: "62ecab78fe7b508c"
---

# Zarif Kapatma {#graceful-shutdown}

Üretim sistemlerinin üç koşul altında temiz bir şekilde kapatılması gerekir:

1. Orkestratör `SIGTERM` gönderir (dağıtım, ölçek küçültme, yeniden başlatma).
2. Operatör Ctrl-C tuşlarına basar (`SIGINT`).
3. Süreç yöneticisi yeniden yükleme sinyali gönderir (`SIGHUP`).

Titan, devam eden işlerden bağımsız olarak `gracefulShutdownTimeout` süresi
içinde zorunlu çıkış garantisi veren aşamalı bir kapatma koordinatörü ile
bu üç durumu da yönetir.

## Hook tabanlı kapatma {#hook-driven-shutdown}

Çoğu sağlayıcı için kapatma görevlerini doğrudan kaydetmezsiniz; bunun yerine
`OnStop` ve/veya `OnDestroy` arayüzlerini uygularsınız:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Kapatma koordinatörü önce `onStop` kancalarını ters bağımlılık sırasıyla,
ardından `onDestroy` kancalarını aynı sırayla çalıştırır ve son olarak
zorunlu çıkış garantisini devreye alır.

## Kapatmayı tetikleme {#triggering-shutdown}

| Kaynak                     | Etki                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programatik; reason = `ShutdownReason.Manual`               |
| `SIGTERM`                  | Standart orkestratör durdurması; reason = `SIGTERM`         |
| `SIGINT`                   | Ctrl-C; reason = `SIGINT`                                   |
| `SIGHUP`                   | Yeniden yükleme; reason = `SIGHUP`                          |
| Yakalanmamış istisna       | reason = `UncaughtException`                                |
| İşlenmemiş Promise reddi   | reason = `UnhandledRejection`                               |

Nedenler (`ShutdownReason` enum'ından): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## `app.stop()` seçenekleri {#appstop-options}

`IShutdownOptions` yapısı `{ timeout?, force?, graceful?, signal? }` şeklindedir:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Doğrudan bir `app.stop()` çağrısı, kapatma görevi işleyicilerine ve
`ShutdownComplete` olayına her zaman `ShutdownReason.Manual` bildirir. Diğer neden
varyantları (`SIGTERM`, `Maintenance`, …), `stop()` üzerindeki bir `reason`
alanından değil, dahili `shutdown(reason)` giriş noktasını çağıran sinyal veya
programatik akıştan gelir.

Sonlu ve pozitif bir `timeout` değeri ile `force` ayarlanmamış veya `false` iken
doğrudan `app.stop({ timeout })` çağrıldığında Titan tek bir monotonik son tarih
(`performance.now() + timeout`) hesaplar ve kalan bütçeyi tüm zarif durdurma
aşamaları arasında paylaştırır: gelen Netron işlerinin boşaltılması, ters sıradaki
durdurma hook'ları (`Math.min(remaining, hook.timeout)` ile sınırlı), kullanıcı
kapatma görevleri, DI örneklerinin sonlandırılması, modül `onStop` ve `onDestroy`
kancaları, Netron aktarım katmanının durdurulması, temizleme işleyicileri ve son
günlük (logger) boşaltma turu. Olay döngüsünü (event loop) tıkayıp son tarihi
tüketen senkron engellemeler kontrol geri döner dönmez tespit edilir; kapsayıcı
imhası, modül sonlandırma, Netron durdurma veya temizleme sırasındaki zaman aşımı
hataları yutulmak yerine dışarı fırlatılır ve sonraki temizleme işleyicileri
başlatılmaz. `force: true` geçilmesi, her adım için en iyi çaba (best-effort)
zaman aşımlarını korur. Sinyal tabanlı kapatma ise `gracefulShutdownTimeout`
değerini (varsayılan `30_000` ms) kullanmaya devam eder.

## Netron işlerini boşaltma {#draining-netron-work}

Sağlayıcı sonlandırmasından önce, gelen istek kapısı yeni çağrıları, özellik
okuma/yazma işlemlerini ve Netron görevlerini `SHUTTING_DOWN` hatasıyla reddeder.
Halihazırda kabul edilmiş işler, sonuçları veya hataları aktarım katmanına
yazılana kadar sayılmaya devam eder. Boşaltma işleminin bir zaman sınırı vardır;
kapatma süresini aşan bir işlemin tamamlanmasını garanti edemez.

Bağlantı daha önce koparsa, bekleyen çağırıcılar istek zaman aşımını beklemek
yerine paket kimliğiyle birlikte `TransportLostError` alır. Kaybolan bir yanıt,
bir mutasyonun işlenip işlenmediğini göstermez. Netron bunu otomatik olarak
yeniden yürütmez. İşlem kimliği veya durum üzerinden mutabakat sağlayın ve
yalnızca uygulama tarafından tanımlanan bir idempotency sözleşmesi altında
yeniden deneyin.

Netron'un durdurulması ayrıca tamamlanmamış el sıkışmaları (handshake) ve
yeniden bağlanma zamanlayıcılarını da iptal eder. Uzun ömürlü akışlar ve olay
abonelikleri kendi orijinal bağlantılarına aittir ve açıkça yeniden açılmalıdır;
mesajların o bağlantıdan sonra da korunması gerekiyorsa kalıcı bir günlük
(journal) veya outbox kullanın.

## Özel kapatma görevleri {#custom-shutdown-tasks}

Tek bir sağlayıcıya ait olmayan görevleri doğrudan uygulamaya kaydedin:

```typescript
import { ShutdownPriority } from '@omnitron-dev/titan';

app.registerShutdownTask({
  id:       'audit.flush',
  name:     'Flush audit log',
  priority: ShutdownPriority.High,
  timeout:  5_000,
  handler:  async () => {
    await auditClient.flush();
  },
});

// Later, if you no longer want this task:
app.unregisterShutdownTask('audit.flush');
```

`ShutdownPriority` sayısal bir enum'dır (düşük değer = önce çalışır):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Tamamlanma ve zaman sınırları {#completion-and-deadlines}

Reddedilen (reject) bir kapatma işleyicisi tamamlanmış sayılır. Kritik değilse
Titan hatayı kaydeder ve temizlemeye devam eder. Zaman sınırı dolan bir işleyici
ise hala yazma yapıyor veya bağımlılıkları kullanıyor olabilir. Bu sonuç,
`critical` değeri `false` olsa bile tamamlanmamış kapatma olarak kabul edilir:
sonraki görevler ve imha aşamaları başlatılmaz ve kapatma işlemi
`LifecycleTimeoutError` ile reddedilir. Bağımsız bir denetleyici sıfır olmayan
bir çıkış koduyla sonlanır. Başarısız aşamalar `phase-finish` olayı yayımlamaz.

Halihazırda kabul edilmiş paralel görevler aşama bütçesi içinde birleştirilir.
Sıralı görevler, monotonik `performance.now()` zamanlaması kullanılarak kalan
aşama bütçesini doğrudan alır (varsa daha kısa bir görev zaman aşımıyla
sınırlanır); bir sıralı görev başlamadan önce aşama bütçesi dolarsa,
`LifecycleController` `taskName` olmadan `phase-timeout` yayar ve
`LifecycleTimeoutError` fırlatır; bir görevin sınırını aşan senkron engellemeler
de sonuçlanma anında aynı şekilde raporlanır. Kritik hatalar kök nedenlerini
korur; birden fazla hata bir araya getirilir. Application, ikinci bir zamanlayıcı
veya telemetri olaylarından çıkarım yapmadan aynı denetleyici sonucunu kullanır.
Çağırıcılar, ister bağımsız denetleyiciyi ister Application kapatma görevlerini
kullansınlar aynı tamamlanma sözleşmesini alır.

Bir zaman sınırı keyfi JavaScript yürütmesini sonlandıramaz veya uzak bir yazma
işlemini geri alamaz. Gömülü barındırıcılar (embedded host) tamamlanmamış
kapatmayı bir hata olarak ele almalı ve tamamlanmamış işlerin hala erişebileceği
kaynakları yeniden kullanmaktan veya imha etmekten kaçınmalıdır. Açık zorunlu
durdurma politikası zarif tamamlanmadan ayrıdır. Alıcı kanıtı veya bir
idempotency sözleşmesi olmadan zaman aşımına uğramış bir iş etkisini yeniden
denemeyin.

## Zorunlu çıkış garantisi {#the-hard-exit-guarantee}

Koordinatör, tüm kapatma süreci için bir bekçi (watchdog) zamanlayıcısı çalıştırır:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Kapatma tamamlanmadan zamanlayıcı tetiklenirse süreç sıfır olmayan bir çıkış
koduyla sonlanır. Hatalı davranan bir işleyici süreci sonsuza dek ayakta tutamaz.

> **Bu neden önemlidir.** Yarı kapalı bir bağlantı nedeniyle askıda kalan tek bir
> `await db.disconnect()` çağrısı tüm süreci kilitleyebilir. Üretim ortamında bu,
> orkestratörün yeniden başlatma döngüsünün takılması, dağıtımın askıda kalması ve
> nöbetçi ekibe çağrı gitmesi anlamına gelir. Zorunlu çıkış kesinlikle daha iyidir:
> zorla kapatma kurtarılabilir bir durumdur, ancak süresiz bir kilitlenme değildir.

## Otomatik bağlamayı devre dışı bırakma {#disabling-auto-binding}

Titan'ı daha büyük bir Node.js süreci içine (test koşucusu, başka bir framework,
bir Electron renderer) gömüyorsanız `disableGracefulShutdown: true` ayarlayın.
Titan sinyal işleyicilerini bağlamayacaktır; `app.stop()` çağrısını kendiniz
yaparsınız.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Gözlemlenebilirlik {#observability}

Kapatma koordinatörü, Application olay veri yolu üzerinden şu olayları yayımlar:

| Olay                                    | Yük (Payload)                                 |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Aşama bazlı zamanlama bilgileri `ApplicationEvent.LifecyclePhaseEvent` (`phase`,
`kind` ve zamanlama alanlarına sahip bir `LifecyclePhaseEvent`) üzerinden akar;
süre histogramlarının eklenmesi gereken yer burasıdır. Üretimde kapatma
sonuçlarını kaydetmek için abone olun:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Kaçınılması gereken kalıplar {#anti-patterns}

- **`onStop`/`onDestroy` dışında uzun süren işler.** Kapatma sırasında
  temizlenmesi gereken her şey `setTimeout` ile başlatılmak yerine yaşam döngüsü
  arayüzleri aracılığıyla bağlanmalıdır.
- **Kapatma görevlerinde hataları yakalayıp devam etmek.** Başarısız olan bir
  görev sessizce hatayı yutmak yerine başarısız olmalıdır (ve koordinatörün devam
  etmesine veya durumu üst seviyeye taşımasına izin vermelidir). Koordinatör
  hataları zaten izole eder.
- **Kapatma sırasında yeni asenkron işler başlatmak.** Framework, döndürmediğiniz
  promise'leri bekleyemez. Kapatma sırasında `setTimeout` ile bir iş başlatırsanız
  zorunlu çıkışta sonlandırılır.
- **Uzun süreli engelleyici senkron kod.** Koordinatör yalnızca asenkron işleri
  zaman aşımına uğratabilir. 30 saniyelik senkron bir CPU döngüsü kesintiye
  uğratılamaz.
