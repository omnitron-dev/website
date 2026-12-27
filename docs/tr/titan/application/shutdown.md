---
sidebar_position: 3
id: "tr/titan/application/shutdown"
slug: "/tr/docs/titan/application/shutdown"
title: "Kontrollü Kapanma"
description: "Zorunlu çıkış garantili aşamalı kapanma."
locale: "tr"
canonicalId: "titan/application/shutdown"
canonicalSha256: "822c61fd9223dc66"
---

# Kontrollü Kapanma {#graceful-shutdown}

Üretim sistemleri üç koşul altında temiz bir şekilde kapanmalıdır:

1. Orkestratör `SIGTERM` gönderir (dağıtım, ölçek küçültme, yeniden başlatma).
2. Operatör Ctrl-C (`SIGINT`) tuşlarına basar.
3. Süreç denetleyicisi yeniden yükleme sinyali (`SIGHUP`) gönderir.

Titan, devam eden işlerden bağımsız olarak `gracefulShutdownTimeout` süresi içinde
zorunlu çıkış garantisi veren aşamalı bir kapanma koordinatörüyle bu üç durumu
da yönetir.

## Kanca tabanlı kapanma {#hook-driven-shutdown}

Çoğu sağlayıcı için kapanma görevlerini doğrudan kaydetmezsiniz; bunun yerine
`OnStop` ve/veya `OnDestroy` uygularsınız:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Kapanma koordinatörü önce ters bağımlılık sırasında `onStop`, ardından aynı sırada
`onDestroy` çağrılarını çalıştırır ve son olarak bir zorunlu çıkış garantisi
uygular.

## Kapanmayı tetikleme {#triggering-shutdown}

| Kaynak                     | Etki                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programatik; neden = `ShutdownReason.Manual`                |
| `SIGTERM`                  | Standart orkestratör durdurması; neden = `SIGTERM`          |
| `SIGINT`                   | Ctrl-C; neden = `SIGINT`                                    |
| `SIGHUP`                   | Yeniden yükleme; neden = `SIGHUP`                           |
| Yakalanmamış istisna       | neden = `UncaughtException`                                 |
| Ele alınmamış reddedilme   | neden = `UnhandledRejection`                                |

Nedenler (`ShutdownReason` enum'undan): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## `app.stop()` seçenekleri {#appstop-options}

`IShutdownOptions`, `{ timeout?, force?, graceful?, signal? }` biçimindedir:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Doğrudan bir `app.stop()` çağrısı, kapanma görevi işleyicilerine ve
`ShutdownComplete` olayına her zaman `ShutdownReason.Manual` bildirir. Neden
varyantları (`SIGTERM`, `Maintenance`, …), `stop()` üzerindeki bir `reason`
alanından değil, dahili `shutdown(reason)` giriş noktasını çağıran
sinyal/programatik yoldan gelir.

## Netron işlerini boşaltma {#draining-netron-work}

Sağlayıcı sökümünden önce gelen trafik kapısı yeni çağrıları, özellik okuma/yazma işlemlerini ve Netron görevlerini `SHUTTING_DOWN` ile reddeder. Hâlihazırda kabul edilmiş işler, sonuçları veya hataları aktarım katmanına yazılana kadar sayılmaya devam eder. Boşaltma işleminin bir zaman sınırı vardır; kapanma süresini aşan bir işlemin tamamlanacağını garanti edemez.

Bir bağlantı daha önce koparsa, bekleyen çağırıcılar istek zaman aşımını beklemek yerine paket kimliğini içeren `TransportLostError` alır. Kayıp bir yanıt, bir mutasyonun işlenip işlenmediğini ortaya koymaz. Netron bunu otomatik olarak yeniden oynatmaz. İşlem kimliği veya durum üzerinden mutabakat yapın ve yalnızca uygulama tarafından tanımlanmış bir idempotency sözleşmesi kapsamında yeniden deneyin.

Netron'u durdurmak ayrıca tamamlanmamış el sıkışmaları ve yeniden bağlanma zamanlayıcılarını da iptal eder. Uzun ömürlü akışlar ve olay abonelikleri özgün bağlantılarına aittir ve açıkça yeniden açılmalıdır; mesajların o bağlantının ötesinde kalıcı olması gerektiğinde dayanıklı bir günlük (journal) veya giden kutusu (outbox) kullanın.

## Özel kapanma görevleri {#custom-shutdown-tasks}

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

`ShutdownPriority` sayısal bir enum'dur (düşük değer = önce çalışır):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Tamamlanma ve zaman sınırları {#completion-and-deadlines}

Reddedilen (reject) bir kapanma işleyicisi tamamlanmış sayılır. Kritik değilse, Titan hatasını kaydeder ve temizlemeye devam eder. Zaman sınırı dolan bir işleyici hâlâ yazma işlemi yapıyor veya bağımlılıkları kullanıyor olabilir. `critical` değeri false olsa bile bu sonuç eksik kapanmadır: sonraki görevler ve serbest bırakma aşamaları başlatılmaz ve kapanma `LifecycleTimeoutError` ile reddedilir. Bağımsız bir denetleyici sıfır olmayan bir çıkış koduyla sonlanır. Başarısız olan aşamalar `phase-finish` yaymaz.

Hâlihazırda kabul edilmiş paralel görevler aşama bütçesi içinde birleştirilir. Kritik hatalar nedenlerini korur; birden fazla hata bir araya toplanır. Application, ikinci bir zamanlayıcıya veya telemetri olaylarından yapılan bir çıkarıma başvurmadan aynı denetleyici sonucunu kullanır. Çağırıcılar, ister bağımsız denetleyiciyi ister Application kapanma görevlerini kullansınlar, aynı tamamlanma sözleşmesini alırlar.

Bir zaman sınırı rastgele JavaScript kodunu sonlandıramaz veya uzak bir yazma işlemini geri alamaz. Gömülü ana ortamlar (embedded hosts), eksik kapanmayı bir hata olarak değerlendirmeli ve tamamlanmamış işlerin hâlâ erişebileceği kaynakları yeniden kullanmaktan veya serbest bırakmaktan kaçınmalıdır. Açık zorunlu durdurma politikası, kontrollü tamamlanmadan ayrıdır. Alıcı kanıtı veya bir idempotency sözleşmesi olmadan zaman aşımına uğramış bir iş etkisini yeniden denemeyin.

## Zorunlu çıkış garantisi {#the-hard-exit-guarantee}

Koordinatör tüm kapanma süreci boyunca bir gözetleme zamanlayıcısı (watchdog timer) çalıştırır:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Zamanlayıcı kapanma tamamlanmadan önce tetiklenirse, süreç sıfır olmayan bir
kodla sonlanır. Hatalı davranan bir işleyici süreci sonsuza dek canlı tutamaz.

> **Bu neden önemli?** Yarı kapalı bir bağlantı nedeniyle askıda kalan tek bir
> `await db.disconnect()` çağrısı tüm süreci kilitleyebilir. Üretim ortamında bu,
> orkestratörün yeniden başlatma döngüsünün durması, dağıtımın askıda kalması ve
> nöbetçi ekibe çağrı gitmesi anlamına gelir. Zorunlu çıkış kesinlikle daha
> iyidir: zorunlu bir çıkış kurtarılabilir, ancak belirsiz süreli bir askıda
> kalma kurtarılamaz.

## Otomatik bağlamayı devre dışı bırakma {#disabling-auto-binding}

Titan'ı daha büyük bir Node.js sürecinin içine gömerseniz (test düzeneği, başka
bir framework, bir Electron renderer), `disableGracefulShutdown: true`
ayarlayın. Titan sinyal işleyicilerini bağlamaz; `app.stop()` çağrısını kendiniz
yaparsınız.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Gözlemlenebilirlik {#observability}

Kapanma koordinatörü, Application olay veri yolu üzerinden şu olayları yayınlar:

| Olay                                    | Yük (Payload)                                 |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Aşama bazlı zamanlama verileri, süre histogramlarının ait olduğu yer olan
`ApplicationEvent.LifecyclePhaseEvent` (`phase`, `kind` ve zamanlama alanlarına
sahip bir `LifecyclePhaseEvent`) üzerinden akar. Kapanma sonuçlarını kaydetmek
için üretim ortamında abone olun:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Kaçınılması gereken kalıplar {#anti-patterns}

- **`onStop`/`onDestroy` dışında uzun süren işler.** Kapanma sırasında
  temizlenmesi gereken her şey `setTimeout` ile başlatılmamalı, yaşam döngüsü
  arayüzleri aracılığıyla bağlanmalıdır.
- **Kapanma görevlerinde hataları yakalayıp devam etmek.** Başarısız olan bir
  görev sessizce hatayı yutmak yerine başarısız olmalıdır (böylece koordinatör
  devam edebilir veya durumu yükseltebilir). Koordinatör hataları zaten izole
  eder.
- **Kapanma sırasında yeni asenkron işler başlatmak.** Framework, döndürmediğiniz
  promise'leri bekleyemez. Kapanma sırasında `setTimeout` ile bir şey
  başlatırsanız, zorunlu çıkışta sonlandırılır.
- **Uzun süre engelleyen senkron kod.** Koordinatör yalnızca asenkron işleri
  zaman aşımına uğratabilir. 30 saniyelik senkron bir CPU döngüsü kesintiye
  uğratılmaz.
