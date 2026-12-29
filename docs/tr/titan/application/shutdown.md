---
sidebar_position: 3
id: "tr/titan/application/shutdown"
slug: "/tr/docs/titan/application/shutdown"
title: "Kontrollü Kapanma"
description: "Zorunlu çıkış garantili aşamalı kapanma."
locale: "tr"
canonicalId: "titan/application/shutdown"
canonicalSha256: "e5834d4900fc2ccc"
---

# Kontrollü Kapanma {#graceful-shutdown}

Üretim sistemleri şu üç koşul altında temiz bir şekilde kapanmalıdır:

1. Orkestratör `SIGTERM` sinyali gönderdiğinde (dağıtım, ölçek küçültme, yeniden başlatma).
2. Operatör Ctrl-C (`SIGINT`) tuşlarına bastığında.
3. Süreç denetleyicisi (process supervisor) yeniden yükleme sinyali (`SIGHUP`) gönderdiğinde.

Titan, devam eden işlerden bağımsız olarak `gracefulShutdownTimeout` süresi içinde
kesin (hard) çıkışı garanti eden aşamalı bir kapanma koordinatörüyle bu üç
durumun tamamını yönetir.

## Kanca tabanlı kapanma {#hook-driven-shutdown}

Çoğu sağlayıcı (provider) için kapanma görevlerini doğrudan kaydetmeniz gerekmez;
sağlayıcılarda `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`), modül
düzeyindeki durdurma işlemleri için ise `@Module` sınıflarında `onStop(app)`
(veya `app.onStop(...)`) uygulamanız yeterlidir. (Nexus DI, `@Injectable()` /
`@Service()` sağlayıcılarında `onStop()` metodunu değil `onDestroy()` / `dispose()`
metotlarını çağırır ve bir sağlayıcı hem `dispose()` hem de `onDestroy()`
tanımlıyorsa yalnızca `dispose()` çalıştırılır.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Kapanma koordinatörü gelen Netron işlerini boşaltır (drain), `app.onStop()`
kancalarını ve özel kapanma görevlerini çalıştırır, DI sağlayıcı örneklerini
(`onDestroy` / `dispose`) temizler ve modül `onStop` / `onDestroy` kancalarını
ters bağımlılık sırasıyla yürütür; ardından nihai kesin çıkış garantisini uygular.

## Kapanmayı tetikleme {#triggering-shutdown}

| Kaynak                     | Etki                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programatik; neden = `ShutdownReason.Manual`                |
| `SIGTERM`                  | Standart orkestratör durdurması; neden = `SIGTERM`          |
| `SIGINT`                   | Ctrl-C; neden = `SIGINT`                                    |
| `SIGHUP`                   | Yeniden yükleme; neden = `SIGHUP`                           |
| Yakalanmamış istisna       | neden = `UncaughtException`                                 |
| İşlenmemiş reddetme        | neden = `UnhandledRejection`                                |

Nedenler (`ShutdownReason` enum'undan): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## `app.stop()` seçenekleri {#appstop-options}

`IShutdownOptions` yapısı `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
şeklindedir (`drainTimeout`, ayarlandığında varsayılan olarak `TITAN_DRAIN_TIMEOUT_MS`
değerini alır):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Doğrudan bir `app.stop()` çağrısı, kapanma görevi işleyicilerine ve
`ShutdownComplete` olayına her zaman `ShutdownReason.Manual` nedenini bildirir.
Diğer neden çeşitleri (`SIGTERM`, `Maintenance`, …), `stop()` üzerindeki bir
`reason` alanından değil, dahili `shutdown(reason)` giriş noktasını çağıran
sinyal veya programatik yoldan gelir.

Doğrudan `app.stop({ timeout })` çağrısı sonlu, pozitif bir `timeout` değeriyle
yapıldığında ve `force` ayarlanmadığında ya da `false` olduğunda Titan tek bir
monotonik son tarih (`performance.now() + timeout`) hesaplar ve kalan bu bütçeyi
tüm kontrollü durdurma aşamaları arasında paylaştırır: gelen Netron işlerinin
boşaltılması, ters sırada durdurma kancaları (`Math.min(remaining, hook.timeout)`
ile sınırlı), kullanıcı kapanma görevleri, DI örneği sonlandırma (teardown),
modül `onStop` ve `onDestroy`, Netron aktarım (transport) durdurma, temizlik
işleyicileri ve son günlük (logger) boşaltma turu. Zaman sınırını tüketen
senkron olay döngüsü (event-loop) bloklamaları kontrol geri döner dönmez tespit
edilir; kapsayıcı (container) temizliği, modül sonlandırma, Netron durdurma
veya temizlik sırasındaki zaman aşımı hataları yutulmak yerine dışarı fırlatılır
ve sonraki temizlik işleyicileri başlatılmaz. `force: true` geçilmesi, adım
bazlı en iyi çaba (best-effort) zaman aşımlarını korur. Sinyal kaynaklı kapanma
ise `gracefulShutdownTimeout` (varsayılan `30_000` ms) değerini kullanmaya
devam eder.

## Netron işlerini boşaltma {#draining-netron-work}

Sağlayıcı sonlandırma işleminden önce gelen iş kapısı (inbound gate) yeni çağrıları, özellik okuma/yazma işlemlerini ve Netron görevlerini `SHUTTING_DOWN` ile reddeder. Hâlihazırda kabul edilmiş işler, sonuçları veya hataları aktarım katmanına yazılana kadar sayılmaya devam eder. Boşaltma işleminin bir zaman sınırı vardır; kapanmadan daha uzun süren bir işlemin tamamlanacağı garanti edilemez.

Önce bağlantı koparsa, bekleyen çağırıcılar istek zaman aşımını beklemek yerine paket kimliğini içeren `TransportLostError` hatası alır. Kaybolan bir yanıt, bir mutasyonun işlenip işlenmediğini göstermez. Netron bunu otomatik olarak yeniden oynatmaz (replay). İşlem kimliğine veya duruma göre mutabakat sağlayın ve yalnızca uygulama tarafından tanımlanmış bir eşetkililik (idempotency) sözleşmesi kapsamında yeniden deneyin.

Netron'u durdurmak ayrıca tamamlanmamış el sıkışmaları (handshake) ve yeniden bağlanma zamanlayıcılarını da iptal eder. Uzun ömürlü akışlar (stream) ve olay abonelikleri kendi orijinal bağlantılarına aittir ve açıkça yeniden açılmalıdır; mesajların söz konusu bağlantıdan bağımsız olarak yaşaması gerekiyorsa kalıcı bir günlük (journal) veya giden kutusu (outbox) kullanın.

## Özel kapanma görevleri {#custom-shutdown-tasks}

Tek bir sağlayıcıya ait olmayan görevleri doğrudan uygulamaya kaydedebilirsiniz:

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

`ShutdownPriority` sayısal bir enum'dur (düşük değer = önce çalışır):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Tamamlanma ve zaman sınırları {#completion-and-deadlines}

Reddeden (reject) bir kapanma işleyicisi tamamlanmış sayılır. Kritik değilse
Titan hatayı kaydeder ve temizliğe devam eder. Zaman sınırı dolan bir işleyici
ise hâlâ yazma yapıyor veya bağımlılıkları kullanıyor olabilir. Bu sonuç,
`critical` değeri `false` olsa bile tamamlanmamış bir kapanmadır: sonraki
görevler ve temizleme aşamaları başlatılmaz ve kapanma `LifecycleTimeoutError`
ile reddedilir. Bağımsız bir denetleyici sıfır olmayan bir çıkış koduyla sonlanır.
Başarısız aşamalar `phase-finish` olayı yaymaz.

Hâlihazırda kabul edilmiş paralel görevler aşama bütçesi içinde beklenir (join).
Sıralı görevler, monotonik `performance.now()` zamanlaması kullanılarak kalan
aşama bütçesini doğrudan alır (daha kısa bir görev zaman aşımı varsa bununla
sınırlandırılır); sıralı bir görev başlamadan önce aşama bütçesi dolarsa
`LifecycleController`, `taskName` olmadan `phase-timeout` yayar ve
`LifecycleTimeoutError` fırlatır; bir görevin sınırını aşan senkron bloklamalar
da aynı şekilde sonuçlandığında bildirilir. Kritik hatalar nedenlerini korur;
birden fazla hata bir araya getirilir (aggregate). Application, ikinci bir
zamanlayıcı veya telemetri olaylarından bir çıkarım olmaksızın aynı denetleyici
sonucunu kullanır. Çağırıcılar, ister bağımsız denetleyiciyi ister Application
kapanma görevlerini kullansınlar aynı tamamlanma sözleşmesini alır.

Bir zaman sınırı, rastgele JavaScript kodunu sonlandıramaz veya uzak bir yazma
işlemini geri alamaz. Gömülü barındırıcılar (embedded host), tamamlanmamış
kapanmayı bir hata olarak değerlendirmeli ve tamamlanmamış işin hâlâ
erişebileceği kaynakları yeniden kullanmaktan veya imha etmekten kaçınmalıdır.
Açık zorla durdurma (force-stop) politikası, kontrollü tamamlanmadan ayrıdır.
Zaman aşımına uğramış bir iş etkisini, alıcı kanıtı veya bir eşetkililik
sözleşmesi olmadan yeniden denemeyin.

## Bağımsız `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Tam bir Titan `Application` başlatmayan betikler ve işçi (worker) süreçleri,
aynı aşamalı kapanma koordinatörünü doğrudan `@omnitron-dev/titan/lifecycle`
modülünden kullanabilir (`LifecycleController`, `LifecycleTimeoutError`,
`bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`):

```typescript
import {
  LifecycleController,
  LifecycleTimeoutError,
  bucketOf,
} from '@omnitron-dev/titan/lifecycle';

const lifecycle = new LifecycleController({
  bucketTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  onPhaseEvent: (ev) => {
    console.info(ev.phase, ev.kind);
  },
});

const drainPhase = bucketOf(20); // maps numeric priority to its LifecyclePhase bucket
lifecycle.register({
  id: 'drain-worker',
  name: `drain-worker (${drainPhase})`,
  priority: 20,
  handler: async () => {
    // flush buffers and close connections
  },
});

lifecycle.installSignalHandlers();

export async function stopWorker() {
  try {
    await lifecycle.shutdown('manual');
  } catch (err) {
    if (err instanceof LifecycleTimeoutError) throw err;
    throw err;
  }
}
```

Testlerde `LifecycleController` sürecin test çalıştırıcısını sonlandırmak yerine
çıkış kodunu bildirmesi için `setExitOverride(fn)` kullanın.

## Zorunlu çıkış garantisi {#the-hard-exit-guarantee}

Koordinatör, tüm kapanma süreci için bir gözcü zamanlayıcı (watchdog timer) çalıştırır:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Zamanlayıcı kapanma tamamlanmadan önce tetiklenirse, süreç sıfır olmayan
bir çıkış koduyla sonlanır. Hatalı davranan bir işleyici süreci sonsuza dek
ayakta tutamaz.

> **Neden önemlidir?** Yarı kapalı bir bağlantı yüzünden takılan tek bir
> `await db.disconnect()` çağrısı tüm süreci kilitleyebilir (deadlock).
> Üretim ortamında bu durum orkestratörün yeniden başlatma döngüsünün
> durmasına, dağıtımın askıda kalmasına ve nöbetçi ekibin (on-call)
> uyandırılmasına yol açar. Zorunlu çıkış kesinlikle daha iyidir: zorlanmış
> bir çıkış kurtarılabilirken, belirsiz süreli bir askıda kalma kurtarılamaz.

## Otomatik bağlamayı devre dışı bırakma {#disabling-auto-binding}

Titan'ı daha büyük bir Node.js sürecinin (test düzeneği, başka bir framework,
bir Electron renderer) içine gömüyorsanız, Titan'ın `SIGTERM` / `SIGINT` /
`SIGHUP` sinyallerini veya kritik hata işleyicilerini bağlamaması için
`processHandlers: false` ayarlayın (`app.stop()` çağrısını kendiniz yaparsınız).
`disableGracefulShutdown: true` bundan ayrıdır: yalnızca Titan'ın varsayılan
kapanma görevlerinin (`flushLogs` ve `StateSave`) eklenmesini atlar.

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Gözlemlenebilirlik {#observability}

Kapanma koordinatörü, Application olay veri yolu (event bus) üzerinden şu
olayları yayar:

| Olay                                    | Veri Yükü (Payload)                           |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Aşama bazlı zamanlamalar `ApplicationEvent.LifecyclePhaseEvent` (`phase`,
`kind` ve zamanlama alanlarını içeren bir `LifecyclePhaseEvent`) üzerinden
akar; süre histogramlarının yeri de burasıdır. Üretimde kapanma sonuçlarını
kaydetmek için abone olun:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Anti-pattern'ler {#anti-patterns}

- **`onStop`/`onDestroy` dışında çalışan uzun süreli işler.** Kapanma sırasında
  temizlenmesi gereken her şey `setTimeout` ile başlatılmak yerine yaşam döngüsü
  arayüzleri üzerinden bağlanmalıdır.
- **Kapanma görevlerinde hataları yakalayıp devam etmek.** Başarısız olan bir
  görev sessizce yutulmak yerine başarısız olmalıdır (böylece koordinatör devam
  edebilir veya durumu yükseltebilir). Koordinatör hataları zaten izole eder.
- **Kapanma sırasında yeni asenkron iş başlatmak.** Framework, döndürmediğiniz
  promise'leri bekleyemez. Kapanma sırasında `setTimeout` ile bir şey
  zamanlarsanız, zorunlu çıkışta sonlandırılır.
- **Uzun süre bloklayan senkron kod.** Koordinatör yalnızca asenkron işleri
  zaman aşımına uğratabilir. 30 saniyelik senkron bir CPU döngüsü kesintiye
  uğratılamaz.
