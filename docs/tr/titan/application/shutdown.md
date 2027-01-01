---
sidebar_position: 3
id: "tr/titan/application/shutdown"
slug: "/tr/docs/titan/application/shutdown"
title: "Kontrollü Kapatma"
description: "Zorunlu çıkış garantili aşamalı kapatma."
locale: "tr"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# Kontrollü Kapatma {#graceful-shutdown}

Üretim sistemleri şu üç koşul altında temiz bir şekilde kapanmalıdır:

1. Orkestratör `SIGTERM` sinyali gönderdiğinde (dağıtım, ölçek küçültme, yeniden başlatma).
2. Operatör Ctrl-C tuşlarına bastığında (`SIGINT`).
3. Süreç denetleyicisi yeniden yükleme sinyali gönderdiğinde (`SIGHUP`).

Titan, devam eden işlerden bağımsız olarak `gracefulShutdownTimeout` süresi içinde
zorunlu çıkış garantisi veren aşamalı bir kapatma koordinatörü ile bu üç
durumun tamamını yönetir.

## Hook tabanlı kapatma {#hook-driven-shutdown}

Çoğu provider için kapatma görevlerini doğrudan kaydetmeniz gerekmez —
provider'lar üzerinde `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`),
modül düzeyindeki durdurma işleri için ise `@Module` sınıfları üzerinde `onStop(app)`
(veya `app.onStop(...)`) uygulayın. (Nexus DI, `@Injectable()` / `@Service()`
provider'larında `onStop()` değil `onDestroy()` / `dispose()` yöntemlerini çağırır
ve bir provider hem `dispose()` hem de `onDestroy()` tanımlıyorsa yalnızca `dispose()`
çalıştırılır.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Kapatma koordinatörü gelen Netron işlerini boşaltır, `app.onStop()` hook'larını ve
özel kapatma görevlerini çalıştırır, DI provider örneklerini (`onDestroy` / `dispose`)
sonlandırır ve modül `onStop` / `onDestroy` hook'larını ters bağımlılık sırasıyla
çalıştırır; ardından nihai zorunlu çıkış garantisini uygular.

## Kapatmayı tetikleme {#triggering-shutdown}

| Kaynak                     | Etki                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Programatik; reason = `ShutdownReason.Manual`               |
| `SIGTERM`                  | Standart orkestratör durdurması; reason = `SIGTERM`         |
| `SIGINT`                   | Ctrl-C; reason = `SIGINT`                                   |
| `SIGHUP`                   | Yeniden yükleme; `Application` üzerinde reason = `ShutdownReason.Reload` (bağımsız `LifecycleController` `'SIGHUP'` kullanır) |
| Yakalanmayan istisna       | reason = `UncaughtException`                                |
| İşlenmeyen reddetme        | reason = `UnhandledRejection`                               |

Nedenler (`ShutdownReason` enum'ından): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## `app.stop()` seçenekleri {#appstop-options}

`IShutdownOptions` yapısı `{ timeout?, drainTimeout?, force?, graceful?, signal? }` şeklindedir
(`drainTimeout`, ayarlandığında varsayılan olarak `TITAN_DRAIN_TIMEOUT_MS` değerini alır):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Doğrudan bir `app.stop()` çağrısı, kapatma görevi işleyicilerine ve `ShutdownComplete`
olayına her zaman `ShutdownReason.Manual` bildirir. Diğer neden varyantları
(`SIGTERM`, `Maintenance`, …), `stop()` üzerindeki bir `reason` alanından değil,
dahili `shutdown(reason)` giriş noktasını çağıran sinyal veya programatik yoldan gelir.

`app.stop({ timeout })` çağrısı sonlu, pozitif bir `timeout` ile ve `force`
ayarlanmadan ya da `false` olarak doğrudan yapıldığında Titan tek bir monotonik
zaman sınırı (`performance.now() + timeout`) hesaplar ve bu kalan bütçeyi tüm
kontrollü durdurma aşamaları arasında paylaştırır: gelen Netron boşaltması, ters
sıralı durdurma hook'ları (`Math.min(remaining, hook.timeout)` ile sınırlı),
kullanıcı kapatma görevleri, DI container sonlandırması, modül `onStop` ve
`onDestroy` çağrıları, Netron aktarımını durdurma, temizleme işleyicileri ve son
logger boşaltma turu. Zaman sınırını tüketen senkron event-loop bloklaması kontrol
geri döndüğü anda tespit edilir; container sonlandırma, modül kapatma, Netron
durdurma veya temizleme sırasındaki zaman sınırı hataları yutulmak yerine dışarı
fırlatılır ve sonraki temizleme işleyicileri başlatılmaz. `force: true` geçilmesi,
adım bazlı en iyi çaba (best-effort) zaman aşımlarını korur. Sinyal tabanlı kapatma
ise `gracefulShutdownTimeout` (varsayılan `30_000` ms) değerini kullanmaya devam eder.

## Netron işlerini boşaltma {#draining-netron-work}

Provider sonlandırmasından önce gelen trafik kapısı yeni çağrıları, özellik
okuma/yazma işlemlerini ve Netron görevlerini `SHUTTING_DOWN` ile reddeder.
Halihazırda kabul edilmiş işler, sonucu veya hatası aktarıma yazılana kadar
sayılmaya devam eder. Boşaltma işleminin bir zaman sınırı vardır; kapatma
süresini aşan bir işlemin tamamlanacağını garanti edemez.

Önce bağlantı koparsa, bekleyen çağırıcılar istek zaman aşımını beklemek yerine
paket kimliğiyle birlikte `TransportLostError` alır. Kaybolan bir yanıt, bir
değişikliğin işlenip işlenmediğini göstermez. Netron bunu otomatik olarak yeniden
oynatmaz. İşlem kimliğine veya duruma göre uzlaştırma yapın ve yalnızca uygulama
tarafından tanımlanmış bir idempotency sözleşmesi kapsamında yeniden deneyin.

Netron'u durdurmak ayrıca tamamlanmamış el sıkışmaları ve yeniden bağlanma
zamanlayıcılarını da iptal eder. Uzun ömürlü akışlar ve olay abonelikleri kendi
özgün bağlantılarına aittir ve açıkça yeniden açılmalıdır; mesajların bu bağlantının
ötesinde hayatta kalması gerektiğinde kalıcı bir günlük veya outbox kullanın.

## Özel kapatma görevleri {#custom-shutdown-tasks}

Tek bir provider'a ait olmayan görevler için bunları doğrudan uygulamaya kaydedin:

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

`ShutdownPriority` sayısal bir enum'dır (düşük = ilk çalışan):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Tamamlanma ve zaman sınırları {#completion-and-deadlines}

Reddedilen (reject) bir kapatma işleyicisi tamamlanmış sayılır. Kritik değilse
Titan hatasını kaydeder ve temizlemeye devam eder. Zaman sınırı dolan bir işleyici
ise hâlâ yazıyor veya bağımlılıkları kullanıyor olabilir. Bu sonuç, `critical`
değeri `false` olsa bile tamamlanmamış kapatma sayılır: sonraki görevler ve
sonlandırma aşamaları başlatılmaz ve kapatma `LifecycleTimeoutError` ile
reddedilir. Bağımsız bir denetleyici sıfır olmayan bir çıkış koduyla sonlanır.
Başarısız aşamalar `phase-finish` yaymaz.

Halihazırda kabul edilmiş paralel görevler aşama bütçesi içinde birleştirilir.
Sıralı görevler, monotonik `performance.now()` zamanlaması kullanılarak kalan
aşama bütçesini doğrudan alır (varsa daha kısa görev zaman aşımıyla sınırlanır);
sıralı bir görev başlamadan önce aşama bütçesi dolarsa `LifecycleController`,
`taskName` olmadan `phase-timeout` yayar ve `LifecycleTimeoutError` fırlatır; bir
görevin sınırını aşan senkron bloklama da aynı şekilde sonuçlanma aşamasında
bildirilir. Kritik hatalar nedenlerini korur; birden fazla hata birleştirilir.
Application, ikinci bir zamanlayıcı veya telemetri olaylarından çıkarım yapmadan
aynı denetleyici sonucunu kullanır. Çağırıcılar ister bağımsız denetleyiciyi ister
Application kapatma görevlerini kullansın aynı tamamlanma sözleşmesini alır.

Bir zaman sınırı keyfi JavaScript kodunu sonlandıramaz veya uzak bir yazma
işlemini geri alamaz. Gömülü barındırıcılar tamamlanmamış kapatmayı bir hata
olarak ele almalı ve tamamlanmamış işlerin hâlâ erişebileceği kaynakları yeniden
kullanmaktan veya sonlandırmaktan kaçınmalıdır. Açık zorla durdurma politikası,
kontrollü tamamlanmadan ayrıdır. Alıcı kanıtı veya bir idempotency sözleşmesi
olmadan zaman aşımına uğramış bir iş etkisini yeniden denemeyin.

## Bağımsız `LifecycleController` (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Tam bir Titan `Application` başlatmayan betikler ve worker süreçleri, aynı
aşamalı kapatma koordinatörünü doğrudan `@omnitron-dev/titan/lifecycle` üzerinden
kullanabilir (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`,
`LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`):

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

Testlerde `LifecycleController` değerinin test çalıştırıcısı sürecini sonlandırmak
yerine çıkış kodunu bildirmesi için
`new LifecycleController({ exitOverride: (code) => false })` şeklinde
`exitOverride: (code) => false` parametresini geçin.

### Hazırlanan iş geçit kontrolü (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` ayrıca, yan etkili arka plan işlerini doğrulanmış
hizmet nesli (serving-generation) hazır olma durumunun arkasında denetlemek için
`PreparedWork` ve `PreparedOperation` bileşenlerini dışa aktarır (Omnitron'un
`activation: 'after-ready'` süreç hook'u `hooks.prepare(app, signal)` tarafından
kullanılır):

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

`PreparedWork.prepare(fn)` işlevi `fn`'e bir `AbortSignal` sağlar, döndürülen
`PreparedOperation` nesnesini (`operationId`, `claim`, `activate`, `drain`)
doğrular ve hata durumunda otomatik olarak boşaltma yapar. Yalnızca onaylanmış
hizmet neslinin işlemi etkinleştirmesi için `await work.activate()` öncesinde
`await work.claim()` çağırın (tekrarlanan RPC çağrıları aynı sonuca bağlanır) ve
hazırlanan veya etkin işlerin kapatma sırasında temiz bir şekilde sonuçlanması için
provider sonlandırmasından önce `await work.drain()` çağırın.

## Zorunlu çıkış garantisi {#the-hard-exit-guarantee}

Koordinatör, tüm kapatma işlemi boyunca bir bekçi zamanlayıcısı (watchdog timer) çalıştırır:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Kapatma tamamlanmadan zamanlayıcı tetiklenirse süreç sıfır olmayan bir çıkış
koduyla sonlanır. Hatalı davranan bir işleyici süreci sonsuza kadar ayakta tutamaz.

> **Bu neden önemli.** Bağlantı yarı açık kaldığı için askıda kalan tek bir
> `await db.disconnect()` çağrısı tüm süreci kilitleyebilir. Üretimde bu,
> orkestratörün yeniden başlatma döngüsünün takılması, dağıtımın askıda kalması ve
> nöbetçi ekibe çağrı gitmesi anlamına gelir. Zorunlu çıkış kesinlikle daha iyidir:
> zorla çıkış kurtarılabilir bir durumdur, süresiz askıda kalma ise değildir.

## Otomatik bağlamayı devre dışı bırakma {#disabling-auto-binding}

Titan'ı daha büyük bir Node.js sürecinin (test çerçevesi, başka bir framework,
bir Electron renderer) içine gömüyorsanız, Titan'ın `SIGTERM` / `SIGINT` /
`SIGHUP` sinyallerini veya kritik hata işleyicilerini bağlamaması için
`processHandlers: false` ayarlayın (bu durumda `app.stop()` çağrısını kendiniz
yaparsınız). `disableGracefulShutdown: true` ise bundan ayrıdır: yalnızca Titan'ın
üç varsayılan kapatma görevinin (`ShutdownPriority.Last` önceliğindeki
`flush-logs`, `ShutdownPriority.High` önceliğindeki `close-connections` ve
`ShutdownPriority.VeryHigh` önceliğindeki `save-state`) eklenmesini atlar.

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Gözlemlenebilirlik {#observability}

Kapatma koordinatörü, Application olay veri yolu üzerinden şu olayları yayar:

| Olay                                    | Yük                                           |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Aşama bazlı zamanlama, süre histogramlarının ait olduğu yer olan
`ApplicationEvent.LifecyclePhaseEvent` (`phase`, `kind` ve zamanlama alanlarına
sahip bir `LifecyclePhaseEvent`) üzerinden akar. Kapatma sonuçlarını kaydetmek için
üretimde abone olun:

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

- **`onStop`/`onDestroy` dışında uzun süren işler.** Kapatma sırasında
  temizlenmesi gereken her şey `setTimeout` ile başlatılmak yerine yaşam döngüsü
  arayüzleri aracılığıyla bağlanmalıdır.
- **Kapatma görevlerindeki hataları yakalayıp devam etmek.** Başarısız olan bir
  görev sessizce yutulmak yerine başarısız olmalıdır (ve koordinatörün devam
  etmesine veya durumu yükseltmesine izin vermelidir). Koordinatör hataları zaten
  izole eder.
- **Kapatma sırasında yeni asenkron işler başlatmak.** Çerçeve, döndürmediğiniz
  promise'leri bekleyemez. Kapatma sırasında bir şeyi `setTimeout` ile
  zamanlarsanız, zorunlu çıkışta öldürülür.
- **Uzun süreli engelleyici senkron kod.** Koordinatör yalnızca asenkron işlere
  zaman aşımı uygulayabilir. 30 sn süren senkron bir CPU döngüsü kesintiye
  uğratılmaz.
