---
id: "tr/omnitron/diagnostics"
slug: "/tr/docs/omnitron/diagnostics"
title: "Operasyonel tanılama"
description: "Bir tanılama bulgusunu yorumlayın, kanıtlarını izleyin ve CLI veya Console üzerinden kurtarmayı doğrulayın."
locale: "tr"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "b73d3253f089d60e"
---

# Operasyonel tanılama {#operational-diagnostics}

Bir tanılama çıktısı neyin başarısız olduğunu, neyin gözlemlendiğini ve servisi neyin
geri getirebileceğini söylemelidir. Omnitron, komutlarda, çalışma zamanı sağlığında ve
bildirim bağdaştırıcılarında aynı bulgu sözleşmesini kullanır. Hatanın yakalanması
kurtarma anlamına gelmez ve aracının mesajı kabul etmesi bir kişinin o mesajı aldığı
anlamına gelmez.

`doctor`, Titan'ın `metrics_samples` tablosu da dahil olmak üzere tüm dahili
veritabanı şemasını denetler. Normal test tür denetimi (typecheck), gerekli tablo
listesinin Omnitron'un kendi tablolarının yanı sıra devralınan modül tablolarını
da kapsadığını doğrular. Eksik bir metrik tablosu sağlıklı bir boş grafik değil,
bir veritabanı bulgusudur.

## Bir hatayı inceleme {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron --json doctor --storage-job policy.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only`, bağlı ana bilgisayar birimlerini (volume) isteğe bağlı
olarak inceler (soket parmak izi, aygıt ve dosya sistemi kimliğine göre gruplar;
`capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`,
`infra.volume-capacity` ve `infra.health-probe` bulgularını işaretler),
`--compare-volumes <file>` kaydedilmiş bir birim anlık görüntüsünün farkını
alır (`infra.volume-comparison`) ve `--storage-job <file>` (`--compare-volumes`
ile birbirini dışlar) yerel bir `StorageJobPolicy` JSON dosyasını, alan ayırmadan
veya yazma işlemlerini doğrulamadan tek bir `OmnitronInfra.observeStorage()`
okumasına karşı denetler (`data.jobCoverage`, `writeVerified: false`, eksik
kapsamda `infra.storage-job` bulgusu üretir; `data.complete` yalnızca yerleşik
denetimleri yansıtmaya devam eder).

Console'daki düğüm tanılaması, CLI ile aynı sağlık göstergelerini gösterir.
`runtime-diagnostics` göstergesi, çözülmemiş çalışma zamanı hatalarını tutar.
Nedenleri, tekrar sayılarını ve sonraki adımları görmek için **Kanıt ve kurtarma**
bölümünü genişletin; günlük bağlantısı seçili düğümü korur. Düğüm değiştirildiğinde
önceki düğümün okumaları hemen temizlenir. İletişim kutusu, seçili düğüm yanıt
verene kadar yükleniyor durumunu gösterir ve daha eski bir istek daha yeni bir
denetimin üzerine yazamaz.

| Hata sınırı | Kanıt ve yanıt |
| --- | --- |
| Uygulama süreci | Titan operasyonel hataları sınıflandırır ve kapanmayı kontrol eder; Omnitron süreç durumunu denetler ve günlükleri yakalar |
| Daemon süreci | İşlenmemiş reddetmeler (unhandled rejection), yakalanmamış istisnalar ve başlatma hataları yapılandırılmış, hassas verilerden arındırılmış tanılama kayıtları üretir |
| Zamanlanmış işler | Oturum temizliği, metrikler, uyarı değerlendirmesi, filo kalp atışı (heartbeat), günlük döndürme ve çoğaltma, başarılı bir çalıştırmaya kadar hata durumunu korur |
| Başlatma bağımlılıkları | Başarısız geçişler (migration), eksik zamanlayıcı kaydı, telemetri, izler (trace) ve lider seçimi sağlık durumunda görünür kalır |
| Veritabanı | Sorgu reddi, iç içe nedenler, sürücü kodları, işlem/geri alma (transaction/rollback) hataları ve geçiş bütünlüğü ayırt edilebilir kalır |
| Olay gözlemcileri | Asenkron normal ve joker (wildcard) hataları çağırana ulaşır; bildirim yaşam döngüsü gözlemcisi hataları, iletilmiş mesajları yeniden göndermeden sağlığı düşürür |
| Uyarı teslimi | Mevcut uyarı giden kutusu (outbox) bekleyen geçişleri tutar ve mevcut olmayan tüketiciler dahil teslim hatalarını kaydeder |
| Bildirim aktarımı | Tanılama bağdaştırıcısı kuyruğa alınmış, yinelenen, kullanılamayan tüketici ve başarısız yayın durumlarını ayırt eder |

Çalışma zamanı sağlığı, ikinci bir kalıcı olay deposu değil, bu daemon sürecinin
sınırlı bir izdüşümüdür. En fazla 100 etkin tanılama kodu tutar ve tekrarları sayar.
Kalıcı kayıt daemon günlüğüdür. Çıkarılan kayıtlar kayıp izdüşüm kapsamı olarak
bildirilir; yeniden başlatma günlüğü değil, sürece özgü yerel durumu temizler.
İşlenmemiş hatalar otomatik olarak kurtarılmış ilan edilmez. Periyodik işler
kendi bulgularını yalnızca bir sonraki başarılı yürütmelerinden sonra temizler.

Acil durum stderr sınırı yerel senkron yazma işlemlerini kullanır. Dolu bir disk,
kapalı bir boru (pipe) veya yazılamayan bir tanımlayıcı, başka bir hatayı raporlarken
işlenmemiş bir akış hatası yayamaz ve sahibi (owner) sonlandıramaz. Başarısız yazma
işlemleri, asıl bulgu çözüldükten sonra bile sayılarını, son hatalarını ve zaman
damgalarını `runtime-diagnostics` sağlığında tutar. Bu kayıtlar sınırlı bellekte
kalır; kullanılamayan depolama alanı, bunların kalıcı olarak kaydedilmediği anlamına
gelir. Bir sonraki başarılı çıktı denemesi mevcut çıktı hatasını temizlerken hata
sayısı kalmaya devam eder. Titan günlükçü havuzu (sink) sağlığı ve kalıcı günlük
jurnali kendi asenkron hatalarını ve işleme (commit) onaylarını raporlar; bir
günlük çağrısını kabul etmek kalıcılığı kanıtlamaz.

Süreç izleyici, Titan'ın kapanma politikasının yerini almadan istisnaları gözlemler.
Ölümcül bir istisna günlüğe yazılarak güvenli hale getirilmiş olmaz. Sağlıklı bir
durum da uygulamanın doğruluğunu kanıtlamaz: alan (domain) sağlık denetimlerini
kaydedin ve bunların kapsamını izleyin. Çalışma zamanı göstergesi olmayan eski
daemon'lar `doctor` içinde incelenmemiş kapsam olarak görünür.

## Arızalı diske sahip çalışan bir ana bilgisayar {#host-storage-health}

*Omnitron 0.4.15 sürümünden itibaren kullanılabilir.*

Bir sunucu, iki diskli bir aynanın (mirror) bir tarafını kaybettikten sonra da isteklere yanıt vermeye devam edebilir. Kalan disk okuma ve yazma işlemlerine hizmet verir, ancak başka bir arıza diziyi çevrimdışı bırakabilir. Boş alan grafiği veya başarılı bir uygulama sağlık denetimi, verinin kaç kopyasının kaldığını size söyleyemez.

Her Linux daemon'ı, izleme aralığında kendi çekirdek depolama envanterini okur. Yerleşik **Linux depolaması bozuldu** kuralı, doğrulanan ilk arızada kritik bir uyarı açar. Bir RAID1 aynası için bu üç gözlem aynı olayda görünebilir.

| Çekirdek gözlemi | Operatör yorumu |
| --- | --- |
| `md0`, `degraded=1` ve iki üyeden birinin senkronize olduğunu bildirir | Ayna (mirror) yedekliliğini kaybetmiştir. |
| `nvme1`, `state=dead` bildirir | Linux artık bu denetleyiciyi kullanamamaktadır. |
| `nvme1n1`, `sectors=0` bildirir | Ad alanı (namespace) şu anda kullanılabilir bir kapasite sunmamaktadır. |

Raporlayan düğümü belirlemek için **Uyarılar** bölümünü açın. Sistem okuma erişimiyle **Depolamayı incele**, sizi doğrudan o ana bilgisayarın **Depolama** sekmesine götürür. Kimliği doğrulanmış ağ (mesh) üzerinden aynı veriler için `omnitron --json system --node <node-id>` komutunu kullanın. Bir çekirdek arızası etkilenen aygıtları tanımlar. Bir donanım teknisyeni, arızalı bir diski yuva, denetleyici veya güç kaynağı sorunlarından ayırt etmek için bu gözlemleri kullanabilir.

Yinelenen örnekler aynı olayı günceller. Bağlantısı kesilmiş bir düğüm, okunamayan bir aygıt veya hala yeniden oluşturulan bir ayna kurtarmayı doğrulayamaz. Daemon, etkilenen aygıtların veya ilişkili aynaların geri yüklendiğini gözlemlediğinde çözümlendi geçişi kaydeder. Kaynak daemon, kritik geçişleri yapılandırılmış uyarı havuzu (sink) aracılığıyla iletir. Düğüm senkronize olduğunda denetleyici (controller) olayı gösterir. Önce denetleyiciyi, ardından izlenen düğümleri güncelleyin. Eski daemon'lar donanım sağlığını bildirmeden boş alan bildirebilir.

## Süreç, sağlık ve başlatma önkoşulları {#process-health-and-start-prerequisites}

`stack list`, `stack status` ve Console, süreç yaşam döngüsünü uygulama sağlığından
ayrı gösterir. **Çalışıyor**, beklenen süreçlerin çevrimiçi olarak gözlemlendiği
anlamına gelir; alan denetimlerinin geçtiğini kanıtlamaz. **Sağlıklı**, **Sağlık uyarısı**,
**Sağlıksız** ve **Sağlık bilinmiyor** bu denetimleri tanımlar. Kasıtlı olarak
durdurulmuş bir uygulama, uydurulmuş bir yoklama (probe) hatası yerine
**Çalışmıyor** sağlık durumuna sahiptir.

Yığın (stack) ayrıntısı uygulamayı, fiziksel düğümü ve başarısız veya uyarı
veren denetimleri korur. Sağlıklı bir kopya (replica), başka bir düğümdeki
gözlemlenmemiş bir kopyayı gizleyemez. Eksik ölçümler ve başarısız sahip/düğüm
okumaları bilinmiyor olarak kalır. Eşzamanlı yerel yığın okuyucuları tek bir sahip
gözlemini paylaşır ve bu okuma sırasında değiştirilen bir süreç, önceki sürecin
sağlık durumunu devralamaz. CLI ve Console, `@omnitron-dev/omnitron/stack-reading`
paketindeki `stackHealthReading` ve `healthLabel` aracılığıyla aynı okumayı kullanır.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Başlatma önkoşulları** (`stack diagnose`), ayrı ve salt okunur bir ön denetimdir:
başlatmanın neleri gerektireceğini veya değiştireceğini açıklar. Uygulamaları
başlatmaz ve gelecekteki bir başlatmanın sağlığını belirleyemez.

## Yığın altyapı sahipliği {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` ve Console'un yığın tanılaması,
çıkarsanan servisleri denetlemeden önce sağlama (provisioning) yetkisini inceler.
`controller` ve `external` altyapı sahipliği için **Altyapı sahipliği**, sağlama
ve geçişlerin kime ait olduğunu açıklar ve uç nokta erişilebilirliği, kimlik
bilgileri ve şema gerçekten denetlenene kadar **Uygulama bağlantıları** durumu
**bilinmiyor** olarak kalır. Düğüm, bu okumayı yeşile çevirmek için ikame
veritabanları veya konteynerler oluşturmaz. Çakışan altyapı bildirimleri veya
eksik bir denetleyici kaynak bağlaması (binding), tanılamayı bir yapılandırma
nedeniyle engeller. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

## RPC bağlantısı ve replikasyon {#rpc-connection-and-replication}

`omnitron node check <id>` komutunu çalıştırın veya **Nodes → Diagnostics** görünümünü açın. Her ikisi de aynı bağlantı okumasını kullanır. Çalışan bir uygulama, SSH ile erişilebilen bir makine ve kimliği doğrulanmış çalışan bir RPC oturumu birbirinden ayrı gözlemlerdir.

Stack ve release görünümleri **Inventory observed** veya **Inventory unavailable** durumunu bildirir. İkincisi, controller'ın uygulama sahipliğini okuyamadığı anlamına gelir; host'un veya aktarım katmanının çevrimdışı olduğunu kanıtlamaz. Topoloji bu node'u **unknown** olarak korur ve `stack status` envanterini **unobserved** olarak bildirir. Bağlantı hatasını kullanılamayan bir süreç sahibinden ayırt etmek için node tanılama bilgilerini kullanın; uygulama envanteri kullanılamıyorken bile replikasyon etkin kalabilir.

| Gözlem | Anlamı ve sonraki adım |
| --- | --- |
| Doğrudan / SSH üzerinden bağlı | Yakın tarihli RPC heartbeat sinyali ve doğrulanmış bir servis kimlik bilgisi mevcut; replikasyonu ayrıca kontrol edin |
| Açılıyor / kimlik doğrulanıyor | Bağlantı kurulumu sürüyor |
| Bağlantı kesildi / yeniden deneniyor | Aktarım hatasını, temizleme hatasını, bir sonraki yeniden deneme zamanını ve deneme sayısını inceleyin |
| Bayat heartbeat | Mevcut erişilebilirlik bilinmiyor; eski bir başarılı ping güncel sağlık durumunu göstermez |
| Yetişmeye çalışıyor | İletim etkin, ancak bekleyen en eski kayıt en az 60 saniyelik |
| İletim etkin, yaş bilgisi kullanılamıyor | Eski bir node onayları bildiriyor ancak kuyruk yaşını kanıtlayamıyor; gecikmeyi doğrulamak için node'u yükseltin |
| Replikasyon geride | Kayıtlar bekliyor ve 60 saniyedir hiçbir onay ulaşmadı |
| Replikasyon başarısız | Bildirilen okuma, alma veya onay hatasını inceleyin; kuyruktaki kayıtlar beklemeye devam eder |
| Replikasyon bilinmiyor | Yakın tarihli kimliği doğrulanmış bir bağlantı veya güncel bir replikasyon okuması yok |

Master normalde her 15 saniyede bir veri çeker. **In sync**, kuyruğun boş olduğu anlamına gelir. **Keeping up** durumu hem yakın tarihli bir onayı hem de bekleyen en eski kaydın 60 saniyenin altında olmasını gerektirir. Tek başına taze bir onay bunu kanıtlayamaz: büyük ve eski bir birikmiş kuyruk hâlâ yetişmeye çalışıyor olabilir. Kuyruk yaşı kanıtı olmayan eski node'lar, yeşil bir senkronizasyon durumu yerine **delivery active, queue age unavailable** gösterir. Tanılama ayrıntısı `oldestPendingAgeMs`, node'a özgü `lastSyncAgeMs` (saat kaymasını önlemek için) ve boşta kalma süresini de içeren 60 saniyelik kayan pencere üzerindeki `deliveryRatePerSecond` değerlerini içerir. Yalnızca yeni onaylanan satırlar hesaba katılır; yinelenen onaylar ilerlemeyi yenilemez. Veritabanı okuma hataları hiçbir zaman boş kuyruk olarak değil, kullanılamıyor (unavailable) olarak yansıtılır. Slave'in eski `connected` alanı isteğe bağlı push kanalını temsil eder ve master güdümlü replikasyon hakkında kanıt sunmaz. Başarısız olan bir durum isteği, nedeni ile birlikte **unavailable** olarak gösterilir.

İsteğe bağlı telemetri aktarıcısının (telemetry relay), CLI ve Console tarafından `@omnitron-dev/omnitron/relay-reading` içindeki `relayReading(data)` aracılığıyla birebir aynı şekilde yorumlanan kendi açık gözlemi vardır. Yerel bir veritabanı toplayıcısı kullanan bir controller, uzak bir aktarım gerektirmeden **local database** bildirir. Durdurulmuş bir aktarıcı, eksik hedef, aktarım hatası veya düşürülen kayıtlar görünür kalır. Worker'lar, günlükleri ve metrikleri kalıcı replikasyon outbox'ını kullandığı için **not applicable** bildirir; bunun için yukarıdaki onay kanıtını inceleyin. Bu, eksik bir servis hatasından çıkarım değil, açık bir node yanıtıdır. Bu sözleşmeye sahip olmayan eski node'lar, başarısız kimlik doğrulama ve başarısız okumalar, sıfır kayıp sayaçları uydurulmadan nedeni ile birlikte **unavailable** olarak kalır.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron bağlantı kesme olayları ve heartbeat hataları, 5 saniyeden 2 dakikaya kadar artan geri çekilme (backoff) süresiyle yeniden bağlanmayı tetikler. Peer ve SSH tüneli temizliği bağımsız olarak çalışır ve toplam beş saniyelik bir süre sınırına sahiptir; böylece takılı kalan bir kapatma işlemi yeniden denemeleri devre dışı bırakamaz. Yerine geçen yeni bağlantı tekrar kimlik doğrulaması yapar. `authenticated` yalnızca söz konusu peer servis kimlik bilgisini kabul ettikten sonra `true` olur ve bağlantı kesildiğinde sıfırlanır. Eski peer'dan gelen yanıtlar bu durumu geçersiz kılamaz veya yeni işleri onaylayamaz. RPC işlemleri örtük olarak yeniden yürütülmez; yalnızca açıkça yeniden denenebilir ve idempotent (tekrarlanabilir) olarak işaretlenen işlemler yeniden denemeye dahil edilir.

`OmnitronNodes.getMeshStatus()` çıktısı `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` ve `lastPullAt` alanlarını içerir. Bu zaman damgaları yoklamalar arasındaki garantileri değil, gözlemleri tanımlar. Console açık bir tanılama penceresini her beş saniyede bir yeniler ve pencere gizliyken veya meşgulken istekleri duraklatır.

## Klasik servisler ve tamamlanan işler {#classic-services-and-completed-work}

`script` üzerinden başlatılan uygulamalar, ecosystem girdilerinde `readiness` bildirmelidir. Bu bildirim olmadan `readiness_not_configured` nedeniyle `degraded` durumunda kalırlar: tek başına `online` durumu hazırlığı (readiness) kanıtlamaz. Yerel bootstrap uygulamaları `hooks.onHealthCheck` kullanır; isteğe bağlı HTTP yoklamaları (probes) bu kararı destekleyebilir.

```typescript
{
  name: 'service',
  script: './service.mjs',
  readiness: {
    intervalMs: 5_000,
    timeoutMs: 3_000,
    probes: [{
      name: 'service HTTP', type: 'http',
      url: 'http://127.0.0.1:4720/health',
      expect: { status: 'ok', revision: expectedRevision },
    }],
  },
}
```

Bir HTTP yoklaması beklenen durum kodunu (varsayılan olarak 200) gerektirir, yönlendirmeleri reddeder ve isteğe bağlı olarak en üst düzey JSON alanlarını birebir eşleştirir. Bu, tüm iş operasyonlarını değil, bildirilen bir sözleşmeyi denetler. Bir frontend için `expect` olmadan `/` kullanın; bir servis için alan adı (domain) alanlarını kullanın. Yanıtlar 64 KiB ile sınırlandırılmıştır; tanılama çıktıları hiçbir zaman yanıt gövdelerini veya URL sorgu dizgilerini içermez. URL kimlik bilgileri reddedilir.

Klasik bir arka plan worker'ı için tek bir `heartbeat` yoklaması tanımlayın:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Bu işten bağımsız bir zamanlayıcıya göre değil, **gerçekten tamamlanan işin ardından** bildirim yapın:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Hatalar, adlandırılmış başarısız denetimler ve bir kurtarma ipucu ile `unhealthy` durumu yayınlamalıdır. İlk `degraded` raporu, ilk döngünün hâlâ beklemekte olduğunu açıklayabilir. Her yazma işlemini `await` ile bekleyin; yardımcı işlev mode-0600 bir dosyayı atomik olarak değiştirir. Hiçbir rapor yolu yapılandırılmadığında supervisor dışında etkisizdir (no-op). Otomatik bir sağlıklı heartbeat yoktur. Güncellik sınırını gerçek iş süresini ve normal boşta kalma aralığını kapsayacak şekilde ayarlayın; eksik, bayat, hatalı biçimlendirilmiş veya gelecek zamanlı bir rapor hazırlık denetiminden geçemez.

Omnitron, her klasik başlatmaya `OMNITRON_HEALTH_FILE` (uygulamanın `cwd` dizinine göre çözümlenir) ve yeni bir `OMNITRON_RUN_ID` aktarır. Sarmalayıcı betikler (wrappers) bu değişkenleri devralmalıdır. Önceki bir başlatmadan kalan bir rapor reddedilir. Diğer diller aynı UTF-8 JSON sözleşmesini atomik olarak yayınlayabilir:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp`, tamamlanma anındaki milisaniye cinsinden Unix zamanıdır; bu örneği değil gerçek zamanı kullanın. Raporlar 1–32 adlandırılmış denetim ve en fazla 64 KiB kabul eder. Sembolik bağlantılar (symlinks) ve özel dosyalar reddedilir. Genel bir başarısızlık, geçen denetimler tarafından gizlenemez. Bootstrap worker'ları heartbeat dosyaları yerine Titan'ın sağlık kancasını (health hook) kullanır.

Ölçümler sağlık okuyucuları tarafından talep üzerine tetiklenir. Eşzamanlı okumalar tek bir yoklamayı paylaşır; sonuçlar `intervalMs` (varsayılan 5 saniye) boyunca önbelleğe alınır. Değişen bir yapılandırma veya yeni bir başlatma bu önbelleği geçersiz kılar. Durum geçişleri `application.readiness.changed` daemon günlük olaylarını üretir. CLI `health` komutu, bildirilen `health-check` yoklamaları ve Console aynı ölçümleri kullanır. Bir heartbeat bildirimi ekledikten sonra, kanal değişkenlerini alabilmesi için ilgili worker'ı yeniden başlatın.

### Değiştirilemez sürümler {#immutable-releases}

Bir operatör, kurulu bir sürümü düzenlemeden HTTP hazırlık denetimi (readiness) ekleyebilir. Node'un `~/.omnitron/config.json` dosyasında `applicationReadiness`, tam nitelikli uygulama adlarını aynı yoklama sözleşmesiyle eşler. Örneğin:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Bu alanı mevcut daemon yapılandırmasıyla birleştirin; diğer ayarların üzerine yazmayın. Kontrollü bir daemon yeniden başlatması bunu etkinleştirir. Joker karakterler (wildcards) ve heartbeat enjeksiyonu reddedilir. Bu, uygulamanın kendi hazırlık bildirimi olmadığında devreye giren bir yedek mekanizmadır; uygulama tarafından tanımlanan bir bildirim önceliğe sahiptir. Yerel alan adı sağlığı (native domain health) her zaman korunur. Yeni bir uygulama sürümü kendi sözleşmesini bildirmelidir; böylece normal dağıtım sırasında bu operatör yedeği kaldırılabilir.

## Container durumu ve stack amacı {#container-state-and-stack-intent}

Docker göstergesi Docker'ı ve yerel stack kayıt defterini okur. Etkin veya çalışan bir yerel stack'in container'ları zorunludur: eksik veya durdurulmuş container'lar sağlık denetiminden geçemez. `unhealthy`/`starting` durumundaki sağlık denetimleri görünür kalır. Bilinen, devre dışı bırakılmış bir yerel stack'in temiz bir şekilde durdurulmuş container'ı kasıtlı olarak etkin değil (intentionally inactive) biçiminde bildirilir; eski başarısız sağlık denetimi güncel bir hata olarak değerlendirilmez. Bu mekanizma hiçbir zaman container başlatmaz, silmez veya yeniden oluşturmaz. Etkin stack'inin **mevcut mutabakatçı envanterinden (current reconciler inventory)** çıkarılmış ve durdurulmuş bir container emekliye ayrılmış (retired) olarak bildirilir. Tek başına eşleşen bir stack adı emekliliği kanıtlayamaz. Hâlâ çalışmakta olan emekliye ayrılmış bir container uyarı olarak kalır ve eksik zorunlu container'lar başarısızlık üretmeye devam eder.

Bilinmeyen sahiplik bir uyarıdır; bir container'ın gereksiz olduğunun kanıtı değildir. Yüklenmemiş yapılandırmalar, kaydı yapılmamış stack'ler ve başarısız olan istenen-durum okumaları açıkça görünür kalır. Amacı değiştirmeden önce proje yapılandırmasını, stack başlangıcını ve container günlüklerini inceleyin. Önbelleğe alınmış bir mutabakatçı durumu hazır olduğunu iddia etse bile, Docker'ın kullanılamaması göstergenin başarısız olmasına neden olur. Eşzamanlı tüm başarısızlık nedenleri korunur.

## Alan adı hazırlığı {#domain-readiness}

Süreç durumu ve hazırlık (readiness) farklı soruları yanıtlar. `online`, gözetim altındaki sürecin çalışmakta olduğu anlamına gelir. Çalışan bir olay döngüsüne (event loop) sahip bir worker yine de veri işleyemeyebilir veya iş operasyonunu tamamlayamayabilir.

Bootstrap içinde `hooks.onHealthCheck(app)` kancasını uygulayın ve genel `AppHealthAnswer` sözleşmesini döndürün:

```typescript
import type { AppHealthAnswer } from '@omnitron-dev/omnitron';

const report: AppHealthAnswer = {
  status: 'unhealthy',
  checks: [{
    name: 'ingestion',
    status: 'fail',
    message: 'source_stale: no committed observations in the required window. Check collector errors and queue write capacity.',
  }],
};
```

Başarısız bağımlılığı veya akışı adlandırın. Kararlı hata kodunu, gözlemlenen durumu, servis üzerindeki etkiyi ve bir sonraki yararlı kontrolü ekleyin. Bunları `checks[].message` içinde döndürün; özel bir `details` nesnesi tanılama denetimi olarak iletilmez. Daemon, uygulama/süreç adlarını ön ek olarak ekler ve aynı mesajları `omnitron health <app>` komutuna ve Console'un uygulama sağlığı görünümüne taşır.

- Yalnızca bağlantıyı değil, başarılı işi ve güncelliği yoklayın. Redis, bellek yetersizliği (OOM) nedeniyle yazma işlemlerini reddederken `PING` yanıtı verebilir; bir toplayıcı hiçbirini kalıcı hale getirmeden olayları alabilir.
- Gerekli her akışı hesaba katın. Eksik sonuçlar, bayat döngüler ve okunamayan yanıtlar boş bir liste veya varsayılan bir durum üzerinden sağlıklı kabul edilmemelidir.
- Eski bir sağlık biçimini uyarlarken worker'ın başarısızlık kararını koruyun. Uyarlayıcı nedeni belirleyemediği için durumu sağlıklıya yükseltmeyin.
- Hata ve kurtarma geçişlerini Titan'ın yapılandırılmış günlükleyicisiyle kaydedin. Kaynak kimliğini ve kanıtları ekleyin, değişmeyen sağlıklı yoklamaları bastırın ve gizli bilgilerden ile ham istek yüklerinden kaçının.
- Sağlığı yalnızca gerekli iş başarıyla tamamlandıktan sonra geri yükleyin. Bir kaynağa yeniden bağlanmak bir veri penceresini birkaç dakika boyunca eksik bırakabilir; pencere kullanılabilir hale gelene kadar bu açıklamayı koruyun. Başarısızlık kanıtlarını silmeyin veya eksik verileri uydurmayın.

Halihazırda tamamlanmış alan adı denetimlerini yoklamaları tekrarlamadan (ve tolere edilen kritik olmayan hataları koruyarak) tek bir `AppHealthAnswer` altında toplamak için `@omnitron-dev/omnitron/health` üzerinden dışa aktarılan `aggregateAppHealth(checks, { running, nonCritical })` işlevini kullanın.

Başlatma sırasında Omnitron daemon çalışma zamanını çekmeden gerekli PostgreSQL tablolarını, sütunlarını ve yabancı anahtarlarını doğrulamak için `@omnitron-dev/omnitron/readiness` içinden (yeniden `@omnitron-dev/titan-database/readiness` üzerinden dışa aktarılır) bağımsız şema denetleyicisini içe aktarın:

```typescript
import {
  requirePostgresSchema,
  requiredColumn,
  nullableColumn,
  SchemaReadinessError,
  type PostgresSchemaRequirement,
} from '@omnitron-dev/omnitron/readiness';

type Pool = Parameters<typeof requirePostgresSchema>[0];

const schema: PostgresSchemaRequirement = {
  name: 'orders-service',
  tables: {
    orders: {
      columns: {
        id: requiredColumn('uuid'),
        settled_at: nullableColumn('timestamptz'),
      },
    },
  },
};

export async function assertSchema(pool: Pool) {
  try {
    await requirePostgresSchema(pool, schema);
  } catch (err) {
    if (err instanceof SchemaReadinessError) throw err;
    throw err;
  }
}
```

Kayıtlı deneyler için tanılama uyarlayıcılarını değiştirilemez worker yapıtlarının (artifacts) dışına yerleştirin. Etkinleştirme öncesinde ve sonrasında sabitlenmiş yapıtları doğrulayın ve yalnızca etkilenen worker'ı yeniden başlatın. Operasyonel kurtarma, mevcut bir deney kimliği altında sessizce yeni bir uygulama oluşturmamalıdır.

## Bakımı aynı sağlık sözleşmesiyle denetleyin {#supervise-maintenance-with-the-same-health-contract}

Bağımsız bir yaşam döngüsüne ihtiyaç duyduğunda altyapı bakımını bir ekosistem uygulaması olarak tanımlayın. Aralıklar, çakışma önleme ve kapatma için Titan Scheduler'ı kullanın. CLI ve Console'un aynı politikayı, tamamlanan son denemeyi, bağımlılık kapasitesini ve kurtarma eylemini raporlaması için `onHealthCheck` üzerinden adlandırılmış kontroller döndürün. Tek başına bir zamanlayıcı tetiklemesi (tick), işlemin başarılı olduğunun kanıtı değildir.

Dayanıklı bir akış hattı (stream pipeline) için güvenli bir temizleme politikası hem bir yaş sınırına hem de her tüketici grubunun onayına (acknowledgement) ihtiyaç duyar. Grup konumlarını ve bekleyen girdileri silme işlemiyle atomik olarak inceleyin; önceki bir gözlemle hesaplanan bir sınır çoktan bayatlamış olabilir. Gerekli günlük tüketicisi eksik olduğunda temizliği reddedin. Döngü başına yapılacak işi sınırlandırın ve kaybolan bir yanıtın ardından sınırı yeniden hesaplayarak yeniden deneyin. Yeniden kullanılabilir bir bakım bileşenini varsayılan olarak gözlem moduna ayarlayın; etkin silmeyi açık bir dağıtım politikası haline getirin.

Normal yazma işlemleri reddedildiğinde bile kapasite kurtarma mümkün kalmalıdır. Örneğin, `XADD` komutuna ekli satır içi akış kırpma işlemi, Redis tüm yazma işlemini OOM ile reddettiğinde bellek boşaltamaz. Bağımsız temizlemeyi bu gerçek hata koşulu altında olduğu kadar bekleyen girdiler, okunmamış iş yükü (backlog), birden fazla tüketici ve gözlem ile yürütme arasında tüketici oluşturulması durumlarında da test edin. Bir kapasite göstergesi yazma bütçesini okumalı ve faydalı iş yeniden başlayana kadar hatayı korumalıdır.

Her başarılı yoklamayı değil, durum geçişlerini ve sınırlı iş özetlerini günlüğe kaydedin. Yalnızca gözlem modunu ve engellenen temizliği, verinin saklanma nedeni ile birlikte düşmüş hazırlık durumu (degraded readiness) olarak gösterin. Operasyonel politikanın değiştirilmesinin bir deneyin kayıtlı uygulamasını değiştirmemesi gerektiğinde, bakımı değişmez uygulama yapılarından (artifacts) ayrı tutun. Üreticinin kendi saklama (retention) sınırlarını da belgeleyin; bir bakım koruması, tüm hattın sağladığından daha güçlü garantiler vaat edemez.

## Taşımadan bağımsız tek sözleşme {#one-transport-independent-contract}

`@omnitron-dev/omnitron/diagnostics` modülünden veya bağımsız bir Titan uygulamasında `@omnitron-dev/titan/diagnostics` modülünden içe aktarın.

- `DiagnosticFinding`: kararlı `id`, önem derecesi, başlık, kanıt ve isteğe bağlı çözüm önerisi.
- `DiagnosticEvent`: bir bulgunun yanı sıra `eventId`, zaman damgası, kaynak, tetiklendi/çözüldü durumu ve isteğe bağlı korelasyon/kaynak tanımlayıcıları.
- `DiagnosticSink.deliver(event)`: kuyruğa alındı/yinelenen alındı bilgisi döndürür veya reddeder.
- `describeError`: `AggregateError` ve veritabanı sürücü kodları dahil olmak üzere sınırlı, döngüye karşı güvenli iç içe neden biçimlendirmesi. `describeError(error, 0, sensitiveValues)` ayrıca mesajları veya iç içe nedenleri kırpmadan önce sağlanan kimlik bilgisi değerlerini sansürler; bir alt süreç hatası konumsal argümanlar olarak kimlik bilgileri içerebildiğinde bunu kullanın.
- `sanitizeDiagnostic`: teslimattan önce sözleşmeyi doğrular, alanları izin verilenler listesine göre filtreler, yaygın kimlik bilgisi biçimlerini sansürler ve metin/kanıt boyutunu sınırlar.

Yalnızca operasyonel gerçekleri gönderin. Kimlik bilgisi sansürleme bir savunma katmanıdır; istek gövdelerini, kişisel verileri, SQL sabitlerini veya rastgele üst verileri dahil etmek için bir izin değildir. Ham yığın izleri, başlıklar ve yük (payload) nesneleri bağdaştırıcı tarafından iletilmez.

## İsteğe bağlı Titan bildirim bağdaştırıcısı {#optional-titan-notification-adapter}

Mesajlaşma uygulamasına özgü entegrasyonlar kasıtlı olarak ayrı tutulmuştur. Evrensel köprü, yapılandırılmış bir `titan-notifications` taşıma katmanını, kuyruğunu, yeniden deneme politikasını ve DLQ'sunu kullanır. Rekabet eden bir teslimat motoru oluşturmaz ve açıkça bağlanıp çağrılana kadar hiçbir şey göndermez.

```typescript
import { NotificationsModule } from '@omnitron-dev/titan-notifications';
import {
  DiagnosticNotificationsModule, DIAGNOSTIC_NOTIFICATION_SINK,
} from '@omnitron-dev/titan-notifications/diagnostics';

const diagnosticsModule = DiagnosticNotificationsModule.forRoot({
  notifications: NotificationsModule.forRoot({ redis: process.env.REDIS_URL! }),
  channel: 'diagnostics.operational',
});
// Import diagnosticsModule in your Titan module and inject
// DIAGNOSTIC_NOTIFICATION_SINK where diagnostics are published.
```

Yayımlamadan önce bir tüketici kaydedin. Mesajlar `operational.diagnostic` türünü ve `schemaVersion: 1` üst verisini kullanır. Varsayılan kanal `diagnostics.operational` şeklindedir; kritik/hata olayları acil/yüksek öncelik ister. Yinelenenleri kaldırma (deduplication), 24 saatlik bir taşıma penceresi ile olay kimliğini ve geçişini kullanır. Yeniden denemeler boyunca aynı kimliği yeniden kullanın. Bu pencere dışındaki teslimatlar yinelenebilir ve alıcıların idempotent (eşgüçlü) kalması gerekir. Kuyruğa alındı alındısı yalnızca aracıyı (broker) onaylar. Sonraki teslimatı tüketici onayı, yeniden denemeler ve DLQ işleme belirler; uçtan uca tam olarak bir kez (exactly-once) garantisi iddia edilmez.

`DiagnosticDeliveryError`, tüketici olmadığı veya yayımın onaylanmadığı anlamına gelir. Başarısız olan bir akış, diğer akışlar kabul etmiş olsa bile tüm fan-out dağıtımını reddeder. Aynı olay kimliğiyle yeniden deneyin: onaylanan akışlar yeniden denemeyi yinelenen olarak elerken başarısız olan akışlar kabul edebilir. Redis arızaları ve geçersiz onaylar hiçbir zaman yinelenen olarak sayılmaz. Taşıma nedenleri, yayımlama sırasında başarısız olan bir hata gözlemcisi de dahil olmak üzere kimlik bilgisi sansürlemesiyle korunur. Bu, mevcut bir dayanıklı üreticinin eşleşen tüm akışlar olayı onaylayana kadar bekleyen kaydını tutmasını sağlar.

Açık yinelenenleri kaldırma anahtarları, noktalama işaretlerini yüzde kodlaması (percent encoding) yoluyla korur. Sürüm yükseltirken, daha önce alt çizgi değişimiyle değiştirilmiş olan anahtarlar yeni bir aracı yinelenenleri kaldırma penceresi başlatır. Tüketici idempotency'si, bu dağıtım sınırını aşan yeniden denemeleri kapsamalıdır.

## Mevcut Omnitron uyarı giden kutusunu bağlayın {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)`, `monitoring.alertSink` yükünü (payload) ortak sözleşmeye dönüştürür. Bunu, uyarı hedefiniz (alert sink) olarak yapılandırılan dışa açık yöntemden çağırın. Yeniden denemeler boyunca kararlı kimlikleri korur ve ayrı tetikleme/çözüldü olay kimlikleri üretir.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Uyarı giden kutusu şu anda kritik uyarı geçişlerini yapılandırılmış hedeflere (sinks) iletir. Bu bağdaştırıcı tüm günlük satırlarını veya çalışma zamanı bulgularını otomatik olarak iletmez. Zaman damgası bağdaştırıcıya ulaşma zamanını kaydeder; orijinal uyarı kimliği korelasyon için kullanılabilir kalır. Mesajlaşma yönlendirmesi, kimlik bilgileri, alıcı politikası ve eskalasyon, tüketicinin ayrıca eklemesi gereken sorumluluklardır.

## Hata enjeksiyonu kontrol listesi {#failure-injection-checklist}

Reddedilen erişimi, ulaşılamayan bir veritabanını, geri alma (rollback) hatasını, eksik bir uyarı tüketicisini, reddedilen bir olay işleyicisini ve her geçici arızadan sonraki kurtarmayı test edin. Orijinal nedeni, sağlık durumunu ve çıkış kodunu kontrol edin, ardından yeniden denemelerin işlenmiş (committed) etkileri tekrarlamadığını doğrulayın. [Geçiş garantileri](migrations.md), tüm çerçeve katmanları tarafından kullanılan işlem (transaction) ve sağlama toplamı (checksum) sınırlarını açıklar.


## Depolama tükenmesi ve yürütme sahipliği {#storage-exhaustion-and-execution-ownership}

Başarısız bir arka plan durum yazma işlemi hemen gözlemlenir ve yerleşik sahip (resident owner) tarafından tutulur. İşlenmemiş bir promise reddine dönüşmez. Sahip anlık görüntüleri bekleyen yazma işlemlerini, başarısız yazma sayısını ve mevcut kalıcılık hatasını raporlar; `execution.state-persistence` aynı bulguyu CLI ve Console sağlığında kullanılabilir hale getirir. Daha sonra başarılı bir **tam** anlık görüntü veya temizleme, mevcut durum dayanıklılığını kurtarabilir. O zamana kadar, sahibin durum boşaltması (state flush) reddedilir ve temiz kapatma onaylanamaz.

`log-sinks` sağlık göstergesi arka uç hedef hatalarını ve bayt boşluklarını raporlar. `execution.log-sinks`, yerleşik sahibin eşdeğer kanıtını raporlar. Başka bir hedef dolduğunda sağlıklı günlükler kayıt almaya devam eder. Daha sonraki başarılı yazma işlemleri önceki onaylanmamış veya düşürülmüş baytları silmez ve özel taşıma hata metni sağlık yanıtının dışında tutulur. Geçmişe yönelik bir eksiksizlik iddiasında bulunmadan önce hedef kapasitesini ve saklanan günlükleri inceleyin.

Tek başına sıfır arka uç çıkış kodu, kasıtlı bir platform kapatmasını kanıtlamaz. Sahip ortadan kalktığında, denetleyici (supervisor) durdurulmuş olarak çıkmadan önce gözlemlediği sahip PID'si ve mevcut ana bilgisayar önyüklemesiyle eşleşen bir `clean:true` alındısı gerektirir. Kirli, eksik veya bayat bir alındı, koruyucuyu (guardian) bir mutabakat nedeniyle engellenmiş halde tutar; hayatta kalan uygulama süreçlerinin üzerine asla başka bir sahip başlatmaz. Denetleyicinin kendi durum dosyası yazılamazsa, özel durumu bu kalıcılık hatasını bellekte tutar.

Sanal `storageRoots` içeren yönetilen ana düğümlerde, `ControllerMetricsStorage`, `1/16` rezerv eşiğinin altında PostgreSQL metrik yazma işlemlerini erteleyerek (saklama taramalarını etkin tutarken) ve tekrarlanan periyodik göstergeleri kısıtlayarak (`sampledOut` ile `droppedSamples` karşılaştırması; bkz. [sanal ana bilgisayar rezerv koruması](./observability.md#virtual-host-reserve-protection)) ana bilgisayar rezervlerini korur. [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) tarafından desteklenen güvenilir toplu zamanlayıcılar, günlük kotasına veya yuva sınırına ulaşıldığında `StorageJournalFullError` (`reason: 'limit' | 'storage'`) hatası fırlatır, kapasite retleri boyunca hazır sürümlü rezervasyonları `declineReady` aracılığıyla doğrulanmış geri çekilmeye kadar korur, `TrustedJournal` üzerinde `recoverCommitted` ile birlikte salt okunur `readObligation` ve `readClaim` (kanıtlanmış `storage-job/2` onayları için) yöntemlerini sunar, yeni rezervasyonlar oluşturmadan `bindStorageJob(...)` tutamacı üzerindeki `reconcile(id)` aracılığıyla kesintiye uğramış gönderimleri mutabık kılar ve `@omnitron-dev/omnitron/storage-bootstrap` aracılığıyla adanmış güvenilir çalışanları (workers) bağlar.
