---
sidebar_position: 3
id: "tr/titan/application/shutdown"
slug: "/tr/docs/titan/application/shutdown"
title: "Kontrollü Kapanma"
description: "Zorunlu çıkış garantili aşamalı kapanma."
locale: "tr"
canonicalId: "titan/application/shutdown"
canonicalSha256: "d0fad211651e770b"
---

# Kontrollü Kapanma {#graceful-shutdown}

Üretim sistemleri üç koşul altında temiz bir şekilde kapanmalıdır:

1. Orkestratör `SIGTERM` gönderdiğinde (dağıtım, ölçek küçültme, yeniden başlatma).
2. Operatör Ctrl-C (`SIGINT`) tuşlarına bastığında.
3. Süreç denetleyicisi yeniden yükleme sinyali (`SIGHUP`) verdiğinde.

Titan, devam eden işlerden bağımsız olarak `gracefulShutdownTimeout` süresi içinde zorunlu çıkış garantisi sunan aşamalı bir kapanma koordinatörü ile bu üç durumu da yönetir.

## Kanca tabanlı kapanma {#hook-driven-shutdown}

Çoğu sağlayıcı için kapanma görevlerini doğrudan kaydetmeniz gerekmez — sağlayıcılarda `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`), modül düzeyindeki durdurma işleri için ise `@Module` sınıflarında `onStop(app)` (veya `app.onStop(...)`) uygulayın. (Nexus DI, `@Injectable()` / `@Service()` sağlayıcılarında `onStop()` yerine `onDestroy()` / `dispose()` çağırır; bir sağlayıcı hem `dispose()` hem de `onDestroy()` tanımlıyorsa yalnızca `dispose()` çalıştırılır.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Kapanma koordinatörü gelen Netron işlerini boşaltır, `app.onStop()` kancalarını ve özel kapanma görevlerini çalıştırır, DI sağlayıcı örneklerini elden çıkarır (`onDestroy` / `dispose`) ve modül `onStop` / `onDestroy` kancalarını ters bağımlılık sırasıyla yürütür, ardından son bir zorunlu çıkış garantisini uygular.

## Kapanmayı tetikleme {#triggering-shutdown}

| Kaynak                     | Etki                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programatik; neden = `ShutdownReason.Manual`                |
| `SIGTERM`                  | Standart orkestratör durdurması; neden = `SIGTERM`          |
| `SIGINT`                   | Ctrl-C; neden = `SIGINT`                                    |
| `SIGHUP`                   | Yeniden yükleme; neden = `SIGHUP`                           |
| Yakalanmayan istisna       | neden = `UncaughtException`                                 |
| İşlenmeyen reddetme        | neden = `UnhandledRejection`                                |

Nedenler (`ShutdownReason` enum'undan): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## `app.stop()` seçenekleri {#appstop-options}

`IShutdownOptions`, `{ timeout?, drainTimeout?, force?, graceful?, signal? }` yapısındadır (`drainTimeout`, ayarlandığında varsayılan olarak `TITAN_DRAIN_TIMEOUT_MS` değerini alır):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Doğrudan bir `app.stop()` çağrısı, kapanma görevi işleyicilerine ve `ShutdownComplete` olayına her zaman `ShutdownReason.Manual` bildirir. Diğer neden varyantları (`SIGTERM`, `Maintenance`, …), `stop()` üzerindeki bir `reason` alanından değil, dahili `shutdown(reason)` girişini çağıran sinyal/programatik yoldan gelir.

Doğrudan sonlu ve pozitif bir `timeout` ile `app.stop({ timeout })` çağrıldığında ve `force` ayarlanmamış ya da `false` olduğunda, Titan tek bir monotonik son tarih (`performance.now() + timeout`) hesaplar ve kalan bu bütçeyi tüm kontrollü durdurma aşamaları arasında paylaştırır: gelen Netron boşaltımı, ters sırada durdurma kancaları (`Math.min(remaining, hook.timeout)` ile sınırlanır), kullanıcı kapanma görevleri, DI örneği sonlandırma, modül `onStop` ve `onDestroy`, Netron aktarım katmanını durdurma, temizleme işleyicileri ve son günlük boşaltma turu. Bütçeyi tüketen eşzamanlı olay döngüsü blokajları kontrol geri döner dönmez tespit edilir; konteyner elden çıkarma, modül sonlandırma, Netron durdurma veya temizleme sırasındaki zaman aşımı hataları yutulmak yerine dışarı fırlar ve sonraki temizleme işleyicileri başlatılmaz. `force: true` geçilmesi, en iyi çaba ilkesiyle adım başına zaman aşımlarını korur. Sinyal tabanlı kapanma ise `gracefulShutdownTimeout` (varsayılan `30_000` ms) kullanmaya devam eder.

## Netron işlerini boşaltma {#draining-netron-work}

Sağlayıcı sonlandırmadan önce gelen kapısı yeni çağrıları, özellik okuma/yazma işlemlerini ve Netron görevlerini `SHUTTING_DOWN` ile reddeder. Halihazırda kabul edilmiş işler, sonucu veya hatası aktarım katmanına yazılana kadar sayılmaya devam eder. Boşaltma işleminin bir zaman sınırı vardır; kapanmayı aşan bir işlemin tamamlanmasını garanti edemez.

Önce bir bağlantı koparsa, bekleyen çağırıcılar istek zaman aşımını beklemek yerine paket kimliğiyle birlikte `TransportLostError` alır. Kaybolan bir yanıt, bir mutasyonun işlenip işlenmediğini göstermez. Netron bunu otomatik olarak yeniden oynatmaz. İşlem kimliği veya durum üzerinden mutabakat sağlayın ve yalnızca uygulama tarafından tanımlanmış bir idempotency sözleşmesi altında yeniden deneyin.

Netron'u durdurmak ayrıca tamamlanmamış el sıkışmaları ve yeniden bağlanma zamanlayıcılarını da iptal eder. Uzun ömürlü akışlar ve olay abonelikleri kendi özgün bağlantılarına aittir ve açıkça yeniden açılmalıdır; mesajların o bağlantıdan sonra da yaşaması gerektiğinde kalıcı bir günlük veya giden kutusu (outbox) kullanın.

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

### Tamamlanma ve zaman sınırları {#completion-and-deadlines}

Reddedilen (reject) bir kapanma işleyicisi tamamlanmış sayılır. Kritik değilse, Titan hatasını kaydeder ve temizlemeye devam eder. Zaman sınırı dolan bir işleyici ise hâlâ yazıyor veya bağımlılıkları kullanıyor olabilir. Bu sonuç, `critical` `false` olsa bile eksik kapanmadır: sonraki görevler ve elden çıkarma aşamaları başlamaz ve kapanma `LifecycleTimeoutError` ile reddedilir. Bağımsız bir denetleyici sıfır olmayan bir kodla çıkış yapar. Başarısız aşamalar `phase-finish` yaymaz.

Halihazırda kabul edilmiş paralel görevler aşama bütçesi içinde birleştirilir. Sıralı görevler, monotonik `performance.now()` zamanlaması kullanılarak kalan aşama bütçesini doğrudan alır (daha kısa bir görev zaman aşımı varsa onunla sınırlanır); sıralı bir görev başlamadan önce aşama bütçesi dolarsa `LifecycleController`, `taskName` olmadan `phase-timeout` yayar ve `LifecycleTimeoutError` fırlatır; bir görevin sınırını aşan eşzamanlı blokajlar da sonuçlanma anında aynı şekilde bildirilir. Kritik hatalar nedenlerini korur; birden fazla hata birleştirilir. Application, ikinci bir zamanlayıcı veya telemetri olaylarından çıkarım yapmadan aynı denetleyici sonucunu kullanır. Çağırıcılar ister bağımsız denetleyiciyi ister Application kapanma görevlerini kullansın aynı tamamlanma sözleşmesini alır.

Bir zaman sınırı rastgele JavaScript kodunu sonlandıramaz veya uzak bir yazma işlemini geri alamaz. Gömülü barındırıcılar eksik kapanmayı hata olarak değerlendirmeli ve tamamlanmamış işlerin hâlâ erişebileceği kaynakları yeniden kullanmaktan veya elden çıkarmaktan kaçınmalıdır. Açık zorla durdurma politikası, kontrollü tamamlanmadan ayrıdır. Alıcı kanıtı veya bir idempotency sözleşmesi olmadan zaman aşımına uğramış bir iş etkisini yeniden denemeyin.

## Bağımsız `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Tam bir Titan `Application` başlatmayan betikler ve çalışan süreçler, aynı aşamalı kapanma koordinatörünü doğrudan `@omnitron-dev/titan/lifecycle` içinden kullanabilir (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`):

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

Testlerde `LifecycleController` örneğinin test çalıştırıcı sürecini sonlandırmak yerine çıkış kodunu bildirmesi için `setExitOverride(fn)` kullanın.

### Hazırlanan iş kapılama (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` ayrıca yan etkili arka plan işlerini doğrulanmış hizmet veren nesil (serving-generation) hazırlığının arkasında kapılamak için `PreparedWork` ve `PreparedOperation` öğelerini dışa aktarır (Omnitron'un `activation: 'after-ready'` süreç kancası `hooks.prepare(app, signal)` tarafından kullanılır):

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)`, `fn` işlevine bir `AbortSignal` sağlar, döndürülen `PreparedOperation` nesnesini (`operationId`, `claim`, `activate`, `drain`) doğrular ve hata durumunda otomatik olarak boşaltır. Yalnızca onaylanmış hizmet veren neslin işlemi etkinleştirmesi için `await work.activate()` öncesinde `await work.claim()` çağrısı yapın (tekrarlanan RPC çağrıları aynı sonuca bağlanır) ve hazırlanan veya aktif işlerin kapanma sırasında temiz bir şekilde sonuçlanması için sağlayıcı sonlandırmadan önce `await work.drain()` çağırın.

## Zorunlu çıkış garantisi {#the-hard-exit-guarantee}

Koordinatör tüm kapanma için bir gözetim zamanlayıcısı (watchdog) çalıştırır:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Zamanlayıcı kapanma tamamlanmadan önce tetiklenirse, süreç sıfır olmayan bir kodla çıkış yapar. Hatalı davranan bir işleyici süreci sonsuza kadar canlı tutamaz.

> **Bu neden önemlidir.** Bağlantı yarı kapalı olduğu için takılı kalan tek bir `await db.disconnect()` çağrısı tüm süreci kilitleyebilir (deadlock). Üretimde bu, orkestratörün yeniden başlatma döngüsünün durması, dağıtımın asılı kalması ve nöbetçi ekibe çağrı gitmesi anlamına gelir. Zorunlu çıkış kesinlikle daha iyidir: zorla çıkış kurtarılabilir bir durumdur, süresiz bir kilitlenme ise değildir.

## Otomatik bağlamayı devre dışı bırakma {#disabling-auto-binding}

Titan'ı daha büyük bir Node.js sürecinin içine gömüyorsanız (test altyapısı, başka bir çatı, bir Electron renderer), Titan'ın `SIGTERM` / `SIGINT` / `SIGHUP` veya ölümcül hata işleyicilerini bağlamaması için `processHandlers: false` ayarlayın (`app.stop()` çağrısını kendiniz yaparsınız). `disableGracefulShutdown: true` bundan ayrıdır: yalnızca Titan'ın varsayılan kapanma görevlerini (`flushLogs` ve `StateSave`) eklemeyi atlar.

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Gözlemlenebilirlik {#observability}

Kapanma koordinatörü Application olay veriyolu üzerinden şu olayları yayar:

| Olay                                    | Veri Yükü                                     |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Aşama başına zamanlama `ApplicationEvent.LifecyclePhaseEvent` üzerinden akar (`phase`, `kind` ve zamanlama alanlarını içeren bir `LifecyclePhaseEvent`); süre histogramları buraya aittir. Kapanma sonuçlarını kaydetmek için üretimde abone olun:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Kaçınılması gereken kalıplar {#anti-patterns}

- **`onStop`/`onDestroy` dışında uzun süren işler.** Kapanmada temizlenmesi gereken her şey `setTimeout` ile başlatılmak yerine yaşam döngüsü arayüzleri üzerinden bağlanmalıdır.
- **Kapanma görevlerinde hataları yakalayıp devam etmek.** Başarısız olan bir görev sessizce yutulmak yerine başarısız olmalıdır (ve koordinatörün devam etmesine veya durumu yükseltmesine izin vermelidir). Koordinatör hataları zaten izole eder.
- **Kapanma sırasında yeni eşzamansız iş başlatmak.** Çatı, döndürmediğiniz promise'leri bekleyemez. Kapanma sırasında `setTimeout` ile bir şey başlatırsanız zorunlu çıkışta sonlandırılır.
- **Uzun süre bloklayan eşzamanlı kod.** Koordinatör yalnızca eşzamansız işleri zaman aşımına uğratabilir. 30 saniyelik eşzamanlı bir CPU döngüsü kesintiye uğratılmaz.
