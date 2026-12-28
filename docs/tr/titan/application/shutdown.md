---
sidebar_position: 3
id: "tr/titan/application/shutdown"
slug: "/tr/docs/titan/application/shutdown"
title: "Kontrollü Kapanma"
description: "Zorunlu çıkış garantili aşamalı kapanma."
locale: "tr"
canonicalId: "titan/application/shutdown"
canonicalSha256: "f99875d408b51cd2"
---

# Kontrollü Kapanma {#graceful-shutdown}

Üretim sistemleri üç koşul altında temiz bir şekilde kapanmalıdır:

1. Orkestratör `SIGTERM` sinyali gönderir (dağıtım, ölçek küçültme, yeniden başlatma).
2. Operatör Ctrl-C (`SIGINT`) tuşlarına basar.
3. Süreç denetleyicisi yeniden yükleme sinyali (`SIGHUP`) gönderir.

Titan, devam eden işlerden bağımsız olarak `gracefulShutdownTimeout` süresi içinde zorunlu çıkış garantisi veren aşamalı bir kapanma koordinatörüyle bu üç durumu da yönetir.

## Kanca tabanlı kapanma {#hook-driven-shutdown}

Çoğu sağlayıcı için kapanma görevlerini doğrudan kaydetmezsiniz — `OnStop` ve/veya `OnDestroy` arayüzlerini uygularsınız:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Kapanma koordinatörü önce ters bağımlılık sırasıyla `onStop`, ardından aynı sırayla `onDestroy` yöntemlerini çalıştırır ve son olarak zorunlu çıkış garantisini uygular.

## Kapanmayı tetikleme {#triggering-shutdown}

| Kaynak                     | Etki                                                      |
| -------------------------- | --------------------------------------------------------- |
| `await app.stop()`         | Programatik; neden = `ShutdownReason.Manual`              |
| `SIGTERM`                  | Standart orkestratör durdurması; neden = `SIGTERM`        |
| `SIGINT`                   | Ctrl-C; neden = `SIGINT`                                  |
| `SIGHUP`                   | Yeniden yükleme; neden = `SIGHUP`                         |
| Yakalanmayan istisna       | neden = `UncaughtException`                               |
| İşlenmeyen Promise reddi   | neden = `UnhandledRejection`                              |

Nedenler (`ShutdownReason` enum'undan): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## `app.stop()` seçenekleri {#appstop-options}

`IShutdownOptions`, `{ timeout?, force?, graceful?, signal? }` yapısındadır:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Doğrudan bir `app.stop()` çağrısı, kapanma görevi işleyicilerine ve `ShutdownComplete` olayına her zaman `ShutdownReason.Manual` bildirir. Neden varyantları (`SIGTERM`, `Maintenance`, …), `stop()` üzerindeki bir `reason` alanından değil, dahili `shutdown(reason)` giriş noktasını çağıran sinyal/programatik yoldan gelir.

`app.stop({ timeout })` doğrudan sonlu pozitif bir `timeout` değeriyle ve `force` ayarlanmadan ya da `false` olarak çağrıldığında Titan tek bir monotonik son teslim zamanı (`performance.now() + timeout`) hesaplar ve bu kalan bütçeyi tüm kontrollü durdurma aşamaları arasında paylaştırır: gelen Netron işlerinin boşaltılması, ters sırada durdurma kancaları (`Math.min(remaining, hook.timeout)` ile sınırlandırılmış), kullanıcı kapanma görevleri, DI örneklerinin sonlandırılması, modül `onStop` ve `onDestroy` çağrıları, Netron aktarım katmanının durdurulması, temizleme işleyicileri ve son günlük (logger) boşaltma turu. Son teslim zamanını tüketen eşzamanlı olay döngüsü (event-loop) bloklamaları, kontrol geri döndüğü anda tespit edilir; kapsayıcı (container) imhası, modül sonlandırma, Netron durdurma veya temizleme sırasındaki süre aşımı hataları yutulmak yerine dışarı iletilir ve sonraki temizleme işleyicileri başlatılmaz. `force: true` geçilmesi, adım başına en iyi çaba (best-effort) zaman aşımlarını korur. Sinyal odaklı kapanma ise `gracefulShutdownTimeout` değerini (varsayılan `30_000` ms) kullanmaya devam eder.

## Netron işlerini boşaltma {#draining-netron-work}

Sağlayıcı sonlandırılmadan önce, gelen istek kapısı yeni çağrıları, özellik okuma/yazma işlemlerini ve Netron görevlerini `SHUTTING_DOWN` ile reddeder. Halihazırda kabul edilmiş işler, sonuçları veya hataları aktarım katmanına yazılana kadar sayılmaya devam eder. Boşaltma işleminin bir son teslim zamanı vardır; kapanma süresini aşan bir işlemin tamamlanacağını garanti edemez.

Bağlantı daha önce koparsa, bekleyen çağırıcılar istek zaman aşımını beklemek yerine paket kimliğiyle birlikte `TransportLostError` alır. Kayıp bir yanıt, bir mutasyonun işlenip işlenmediğini göstermez. Netron bunu otomatik olarak yeniden oynatmaz. İşlem kimliğine veya duruma göre mutabakat sağlayın ve yalnızca uygulama tarafından tanımlanan bir idempotency (eşgüçlülük) sözleşmesi kapsamında yeniden deneyin.

Netron'ı durdurmak ayrıca tamamlanmamış el sıkışmaları ve yeniden bağlanma zamanlayıcılarını da iptal eder. Uzun ömürlü akışlar ve olay abonelikleri özgün bağlantılarına aittir ve açıkça yeniden açılmalıdır; mesajların o bağlantıdan bağımsız olarak kalıcı olması gerektiğinde dayanıklı bir günlük (journal) veya outbox kullanın.

## Özel kapanma görevleri {#custom-shutdown-tasks}

Tek bir sağlayıcıya ait olmayan görevler için bunları doğrudan uygulamaya kaydedin:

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

`ShutdownPriority` sayısal bir enum'dur (düşük = önce çalışır):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Tamamlanma ve son teslim zamanları {#completion-and-deadlines}

Promise'i reddeden bir kapanma işleyicisi tamamlanmış sayılır. Kritik değilse Titan hatayı kaydeder ve temizlemeye devam eder. Son teslim zamanı dolan bir işleyici ise hâlâ yazma işlemi yapıyor veya bağımlılıkları kullanıyor olabilir. `critical` değeri `false` olsa bile bu sonuç eksik kapanmadır: sonraki görevler ve imha aşamaları başlamaz ve kapanma `LifecycleTimeoutError` ile reddedilir. Bağımsız bir denetleyici sıfır olmayan bir çıkış koduyla sonlanır. Başarısız aşamalar `phase-finish` olayı yaymaz.

Halihazırda kabul edilmiş paralel görevler aşama bütçesi içinde beklenir. Sıralı görevler, monotonik `performance.now()` zamanlaması kullanılarak kalan aşama bütçesini doğrudan alır (daha kısa bir görev zaman aşımı varsa onunla sınırlandırılır); sıralı bir görev başlamadan önce aşama bütçesi dolarsa `LifecycleController`, `taskName` olmadan `phase-timeout` yayar ve `LifecycleTimeoutError` fırlatır; bir görevin sınırını aşan eşzamanlı bloklama da tamamlanma anında aynı şekilde raporlanır. Kritik hatalar nedenlerini korur; birden fazla hata birleştirilir. Application, ikinci bir zamanlayıcı veya telemetri olaylarından çıkarım yapmadan aynı denetleyici sonucunu kullanır. Çağırıcılar ister bağımsız denetleyiciyi ister Application kapanma görevlerini kullansın, aynı tamamlanma sözleşmesini alır.

Bir son teslim zamanı rastgele JavaScript kodunu sonlandıramaz veya uzak bir yazma işlemini geri alamaz. Gömülü ana ortamlar (embedded hosts), eksik kapanmayı bir hata olarak değerlendirmeli ve tamamlanmamış işlerin hâlâ erişebileceği kaynakları yeniden kullanmaktan ya da imha etmekten kaçınmalıdır. Açık zorunlu durdurma politikası kontrollü tamamlanmadan ayrıdır. Zaman aşımına uğramış bir iş etkisini, alıcı kanıtı veya bir idempotency sözleşmesi olmadan yeniden denemeyin.

## Bağımsız `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Tam bir Titan `Application` başlatmayan betikler ve worker süreçleri, aynı aşamalı kapanma koordinatörünü doğrudan `@omnitron-dev/titan/lifecycle` paketinden (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`) kullanabilir:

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

Testlerde `LifecycleController`'ın test çalıştırıcı sürecini sonlandırmak yerine çıkış kodunu raporlaması için `setExitOverride(fn)` kullanın.

## Zorunlu çıkış garantisi {#the-hard-exit-guarantee}

Koordinatör, tüm kapanma süreci için bir gözcü (watchdog) zamanlayıcısı çalıştırır:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Zamanlayıcı, kapanma tamamlanmadan tetiklenirse süreç sıfır olmayan bir çıkış koduyla sonlanır. Hatalı davranan bir işleyici süreci sonsuza kadar ayakta tutamaz.

> **Bu neden önemlidir.** Bağlantının yarı kapalı olması nedeniyle askıda kalan tek bir `await db.disconnect()` çağrısı tüm süreci kilitleyebilir. Üretimde bu, orkestratörün yeniden başlatma döngüsünün durması, dağıtımın takılı kalması ve nöbetçi ekibe çağrı gitmesi anlamına gelir. Zorunlu çıkış kesinlikle daha iyidir: zorunlu çıkış telafi edilebilir, belirsiz süreli askıda kalma ise edilemez.

## Otomatik sinyal bağlamayı devre dışı bırakma {#disabling-auto-binding}

Titan'ı daha büyük bir Node.js sürecinin (test çerçevesi, başka bir framework, bir Electron renderer) içine gömerseniz `disableGracefulShutdown: true` ayarlayın. Titan sinyal işleyicilerini bağlamaz; `app.stop()` çağrısını kendiniz yaparsınız.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Gözlemlenebilirlik {#observability}

Kapanma koordinatörü Application olay veriyolu (event bus) üzerinden şu olayları yayar:

| Olay                                    | Yük                        |
| --------------------------------------- | -------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`      |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                 |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`          |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`      |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`        |

Aşama başına zamanlama verileri, süre histogramlarının ait olduğu yer olan `ApplicationEvent.LifecyclePhaseEvent` (içinde `phase`, `kind` ve zamanlama alanları bulunan bir `LifecyclePhaseEvent`) üzerinden akar. Kapanma sonuçlarını kaydetmek için üretimde buna abone olun:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Kaçınılması gereken kalıplar {#anti-patterns}

- **`onStop`/`onDestroy` dışında uzun süren işler çalıştırmak.** Kapanma sırasında temizlenmesi gereken her şey `setTimeout` ile başlatılmak yerine yaşam döngüsü arayüzleri aracılığıyla bağlanmalıdır.
- **Kapanma görevlerinde hataları yakalayıp devam etmek.** Başarısız olan bir görev hatayı sessizce yutmak yerine başarısız olmalıdır (böylece koordinatör devam edebilir veya hatayı yukarı iletebilir). Koordinatör hataları zaten izole eder.
- **Kapanma sırasında yeni eşzamansız işler başlatmak.** Çerçeve, döndürmediğiniz Promise'leri bekleyemez. Kapanma sırasında `setTimeout` ile bir iş başlatırsanız zorunlu çıkışta sonlandırılır.
- **Uzun süre bloklayan eşzamanlı kod.** Koordinatör yalnızca eşzamansız işleri zaman aşımına uğratabilir. 30 saniyelik eşzamanlı bir CPU döngüsü kesintiye uğratılmaz.
