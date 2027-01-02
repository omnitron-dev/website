---
id: "tr/omnitron/diagnostics"
slug: "/tr/docs/omnitron/diagnostics"
title: "Operasyonel tanılama"
description: "Bir tanılama bulgusunu yorumlayın, kanıtlarını izleyin ve CLI veya Console üzerinden kurtarmayı doğrulayın."
locale: "tr"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "59724bdd14c9901b"
---

# Operasyonel tanılama {#operational-diagnostics}

Bir tanılama neyin başarısız olduğunu, neyin gözlemlendiğini ve hizmeti neyin
geri yükleyebileceğini belirtmelidir. Omnitron, komutlarda, çalışma zamanı sağlığında ve
bildirim bağdaştırıcılarında aynı bulgu sözleşmesini kullanır. Yakalama kurtarma anlamına gelmez
ve aracı (broker) kabulü bir kişinin mesajı aldığı anlamına gelmez.

`doctor`, Titan'ın `metrics_samples` tablosu da dahil olmak üzere tüm dahili veritabanı
şemasını denetler. Normal test tür denetimi (typecheck), gerekli tablo listesinin Omnitron'un
kendi tablolarının yanı sıra devralınan modül tablolarını da kapsadığını doğrular.
Eksik bir metrik tablosu sağlıklı ve boş bir grafik değil, bir veritabanı bulgusudur.

## Bir hatayı inceleyin {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only`, takılı ana makine birimlerini isteğe bağlı olarak inceler
(soket parmak izi, aygıt ve dosya sistemi kimliğine göre gruplayarak `capacityVaries`,
`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` ve
`infra.health-probe` durumlarını işaretler), `--compare-volumes <file>` ise kaydedilmiş
bir birim anlık görüntüsünün farkını alır (`infra.volume-comparison`).

Console'un düğüm tanılamaları, CLI ile aynı sağlık göstergelerini gösterir.
`runtime-diagnostics` göstergesi, çözümlenmemiş çalışma zamanı hatalarını saklar.
Nedenleri, gerçekleşme sayılarını ve sonraki adımları görmek için **Kanıt ve kurtarma**
bölümünü genişletin; günlük bağlantısı seçili düğümü korur. Düğüm değiştirmek önceki
düğümün ölçümlerini hemen temizler. İletişim kutusu seçili düğüm yanıt verene kadar
yüklenme durumunu gösterir ve daha eski bir istek daha yeni bir denetimin üzerine yazamaz.

| Hata sınırı | Kanıt ve yanıt |
| --- | --- |
| Uygulama süreci | Titan operasyonel hataları sınıflandırır ve kapatmayı kontrol eder; Omnitron süreç durumunu denetler ve günlükleri yakalar |
| Arka plan süreci (daemon) | İşlenmeyen reddetmeler (unhandled rejections), yakalanmayan istisnalar ve başlatma hataları yapılandırılmış, gizlenmiş (redacted) tanılamalar üretir |
| Zamanlanmış işler | Oturum temizliği, metrikler, uyarı değerlendirmesi, filo kalp atışı, günlük döndürme ve çoğaltma başarılı bir çalıştırmaya kadar hata durumunu korur |
| Başlatma bağımlılıkları | Başarısız geçişler (migrations), eksik zamanlayıcı kaydı, telemetri, izler ve lider seçimi sağlık durumunda görünür kalır |
| Veritabanı | Sorgu reddi, iç içe nedenler, sürücü kodları, işlem/geri alma (transaction/rollback) hataları ve geçiş bütünlüğü ayırt edilebilir kalır |
| Olay gözlemcileri | Eşzamansız normal ve joker (wildcard) hatalar çağırana ulaşır; bildirim yaşam döngüsü gözlemcisi hataları teslim edilen mesajları yeniden göndermeden sağlığı düşürür |
| Uyarı teslimatı | Mevcut uyarı giden kutusu (outbox) bekleyen geçişleri saklar ve eksik tüketiciler dahil teslimat hatalarını kaydeder |
| Bildirim aktarımı | Tanılama bağdaştırıcısı kuyruğa alınmış, yinelenen, kullanılamayan tüketici ve başarısız yayınlama durumlarını ayırt eder |

Çalışma zamanı sağlığı, ikinci bir kalıcı olay deposu değil, bu arka plan sürecinin
sınırlı bir izdüşümüdür. En fazla 100 etkin tanılama kodunu tutar ve tekrarları sayar.
Arka plan süreci günlüğü kalıcı kayıttır. Çıkarılan (evicted) kayıtlar kayıp izdüşüm
kapsamı olarak raporlanır; yeniden başlatma günlüğü değil, sürece yerel durumu temizler.
İşlenmeyen hatalar otomatik olarak kurtarılmış ilan edilmez. Periyodik işler kendi
bulgularını yalnızca bir sonraki başarılı yürütmelerinden sonra temizler.

Acil durum stderr sınırı yerel senkron yazmalar kullanır. Dolu bir disk, kapalı bir
veri yolu (pipe) veya yazılamayan bir tanımlayıcı işlenmeyen bir akış hatası yayıp başka
bir hatayı raporlarken sahibini (owner) sonlandıramaz. Başarısız yazmalar, özgün bulgu
çözümlendikten sonra bile sayılarını, son hatalarını ve zaman damgalarını
`runtime-diagnostics` sağlığında saklar. Bu kayıtlar sınırlı bellekte kalır;
kullanılamayan depolama alanı bunların kalıcı olarak kaydedilmediği anlamına gelir.
Bir sonraki başarılı çıktı girişimi mevcut çıktı hatasını temizlerken hata sayısı kalır.
Titan günlük alıcısı (sink) sağlığı ve kalıcı günlük defteri (journal) kendi eşzamansız
hatalarını ve işleme (commit) onaylarını raporlar; bir günlük çağrısını kabul etmek
kalıcılığı kanıtlamaz.

Süreç izleyicisi, Titan'ın kapatma politikasını değiştirmeden istisnaları gözlemler.
Ölümcül bir istisna günlüğe kaydedilerek güvenli hale getirilmez. Sağlıklı bir durum
da uygulama doğruluğunu kanıtlamaz: alan (domain) sağlık denetimlerini kaydedin ve
kapsamlarını izleyin. Çalışma zamanı göstergesi olmayan daha eski arka plan süreçleri
`doctor` içinde incelenmemiş kapsam olarak görünür.

## Başarısız diske sahip çalışan bir ana makine {#host-storage-health}

*Omnitron 0.4.15 sürümünden itibaren kullanılabilir.*

Bir sunucu, iki diskli bir aynanın (mirror) bir tarafını kaybettikten sonra da isteklere yanıt vermeye devam edebilir. Kalan disk okuma ve yazma işlemlerine hizmet verir, ancak bir başka hata diziyi (array) çevrimdışı bırakabilir. Boş alan grafiği veya başarılı bir uygulama sağlık denetimi size verinin kaç kopyasının kaldığını söyleyemez.

Her Linux arka plan süreci, izleme aralığında kendi çekirdek depolama envanterini okur. Yerleşik **Linux depolaması bozuldu** kuralı, onaylanan ilk hatada kritik bir uyarı açar. Bir RAID1 aynası için şu üç gözlem aynı olayda görünebilir.

| Çekirdek gözlemi | Operatör yorumu |
| --- | --- |
| `md0`, `degraded=1` ve iki üyeden birinin senkronize olduğunu bildirir | Ayna yedekliliğini kaybetmiştir. |
| `nvme1`, `state=dead` bildirir | Linux artık o denetleyiciyi kullanamaz. |
| `nvme1n1`, `sectors=0` bildirir | Ad alanı şu anda kullanılabilir kapasite sunmamaktadır. |

Raporlayan düğümü belirlemek için **Uyarılar** bölümünü açın. Sistem okuma erişimiyle **Depolamayı incele** sizi doğrudan o ana makinenin **Depolama** sekmesine götürür. Kimliği doğrulanmış ağ (mesh) üzerinden aynı veriler için `omnitron --json system --node <node-id>` komutunu kullanın. Bir çekirdek hatası etkilenen aygıtları tanımlar. Bir donanım teknisyeni, arızalı bir sürücüyü yuva, denetleyici veya güç kaynağı sorunlarından ayırt etmek için bu gözlemleri kullanabilir.

Tekrarlanan örnekler aynı olayı günceller. Bağlantısı kesilmiş bir düğüm, okunamayan bir aygıt veya hala yeniden oluşturulan bir ayna kurtarmayı doğrulayamaz. Arka plan süreci etkilenen aygıtların veya bunlarla ilişkili aynaların geri yüklendiğini gözlemlediğinde çözümlenmiş bir geçiş kaydeder. Kaynak arka plan süreci, kritik geçişleri yapılandırılmış uyarı alıcısı aracılığıyla iletir. Denetleyici, düğüm senkronize olduğunda olayı gösterir. Önce denetleyiciyi, ardından izlenen düğümleri güncelleyin. Daha eski arka plan süreçleri donanım sağlığını raporlamadan boş alanı raporlayabilir.

## Süreç, sağlık ve başlatma önkoşulları {#process-health-and-start-prerequisites}

`stack list`, `stack status` ve Console, süreç yaşam döngüsünü uygulama sağlığından ayrı
gösterir. **Çalışıyor**, beklenen süreçlerin çevrimiçi gözlemlendiği anlamına gelir;
alan denetimlerinin geçtiğini kanıtlamaz. **Sağlıklı**, **Sağlık uyarısı**,
**Sağlıksız** ve **Sağlık bilinmiyor** bu denetimleri açıklar. Kasıtlı olarak durdurulmuş
bir uygulama, uydurulmuş bir yoklama (probe) hatası yerine **Çalışmıyor** sağlığına sahiptir.

Yığın (stack) ayrıntısı uygulamayı, fiziksel düğümü ve başarısız ya da uyarılı denetimleri
korur. Sağlıklı bir kopya (replica), başka bir düğümdeki gözlemlenmemiş bir kopyayı
gizleyemez. Eksik ölçümler ve başarısız sahip/düğüm okumaları bilinmiyor olarak kalır.
Eşzamanlı yerel yığın okuyucuları tek bir sahip gözlemini paylaşır ve bu okuma sırasında
değiştirilen bir süreç önceki sürecin sağlığını devralamaz. CLI ve Console,
`@omnitron-dev/omnitron/stack-reading` paketinden `stackHealthReading` ve `healthLabel`
aracılığıyla aynı okumayı kullanır.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Başlatma önkoşulları** (`stack diagnose`) ayrı, salt okunur bir ön denetimdir (preflight):
başlatmanın neleri gerektireceğini veya değiştireceğini açıklar. Uygulamaları başlatmaz ve
gelecekteki bir başlatmanın sağlığını belirleyemez.

## Yığın altyapısı sahipliği {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` ve Console'un yığın tanılaması, çıkarılan
hizmetleri denetlemeden önce sağlama (provisioning) yetkisini inceler. `controller` ve
`external` altyapı sahipliği için **Altyapı sahipliği**, sağlamaya/geçişlere kimin sahip
olduğunu açıklar ve uç nokta erişilebilirliği, kimlik bilgileri ve şema gerçekten
denetlenene kadar **Uygulama bağlantıları** **bilinmiyor** olarak kalır. Düğüm, bu
okumayı yeşile çevirmek için yedek veritabanları veya konteynerler oluşturmaz. Çakışan
altyapı bildirimleri veya eksik bir denetleyici kaynak bağlaması, tanılamayı bir
yapılandırma nedeniyle engeller. Bkz.
[altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

## RPC bağlantısı ve replikasyon {#rpc-connection-and-replication}

`omnitron node check <id>` komutunu çalıştırın veya **Düğümler → Tanılama** bölümünü açın. Her ikisi de aynı bağlantı okumasını kullanır. Çalışan bir uygulama, SSH ile erişilebilen bir makine ve çalışan, kimliği doğrulanmış bir RPC oturumu birbirinden ayrı gözlemlerdir.

Stack ve sürüm görünümleri **Envanter gözlemlendi** veya **Envanter kullanılamıyor** durumunu bildirir. İkincisi, denetleyicinin uygulama sahipliğini okuyamadığı anlamına gelir; ana makinenin veya aktarımın çevrimdışı olduğunu kanıtlamaz. Topoloji bu düğümü **bilinmiyor** olarak korur ve `stack status` komutunun çıktısı envanterini **gözlemlenmedi** olarak bildirir. Bağlantı hatasını kullanılamayan bir süreç sahibinden ayırt etmek için düğüm tanılamasını kullanın; uygulama envanteri kullanılamazken replikasyon etkin kalabilir.

| Gözlem | Anlamı ve sonraki adım |
| --- | --- |
| Doğrudan / SSH üzerinden bağlı | Yakın tarihli RPC heartbeat sinyali ve doğrulanmış bir servis kimlik bilgisi mevcut; replikasyonu ayrıca kontrol edin |
| Açılıyor / kimlik doğrulanıyor | Bağlantı kurulumu devam ediyor |
| Bağlantı kesildi / yeniden deneniyor | Aktarım hatasını, temizleme hatasını, bir sonraki yeniden deneme zamanını ve deneme sayısını okuyun |
| Bayat heartbeat | Mevcut erişilebilirlik bilinmiyor; eski bir başarılı ping güncel sağlık durumunu göstermez |
| Yakalıyor | Teslimat etkin, ancak bekleyen en eski girdi en az 60 saniyelik |
| Teslimat etkin, yaş kullanılamıyor | Daha eski bir düğüm onayları bildiriyor ancak kuyruk yaşını kanıtlayamıyor; gecikmeyi doğrulamak için düğümü güncelleyin |
| Replikasyon geride | Girdiler bekliyor ve 60 saniyedir hiçbir onay gelmedi |
| Replikasyon başarısız | Bildirilen okuma, alım veya onay hatasını inceleyin; kuyruktaki girdiler beklemeye devam eder |
| Replikasyon bilinmiyor | Yakın tarihli kimliği doğrulanmış bir bağlantı veya taze bir replikasyon okuması mevcut değil |

Master normalde her 15 saniyede bir veri çeker. **Eşitlendi**, kuyruğun boş olduğu anlamına gelir. **Takip ediyor** durumu hem yakın tarihli bir onayı hem de 60 saniyenin altında bekleyen en eski girdiyi gerektirir. Tek başına taze bir onay bunu kanıtlayamaz: büyük ve eski bir birikim hâlâ yakalamaya çalışıyor olabilir. Kuyruk yaşı kanıtı olmayan eski düğümler, yeşil bir senkronizasyon durumu yerine **teslimat etkin, kuyruk yaşı kullanılamıyor** gösterir. Tanılama ayrıntısı, `oldestPendingAgeMs`, düğüme yerel `lastSyncAgeMs` (saat kaymasını önlemek için) ve boşta kalma süresi dâhil kayan 60 saniyelik bir pencere üzerindeki `deliveryRatePerSecond` değerlerini içerir. Yalnızca yeni onaylanan satırlar katkı sağlar; yinelenen onaylar ilerlemeyi yenilemez. Veritabanı okuma hataları hiçbir zaman boş bir kuyruk olarak değil, kullanılamıyor olarak iletilir. Slave'in eski `connected` alanı isteğe bağlı itme kanalını temsil eder ve master güdümlü replikasyon hakkında kanıt değildir. Başarısız bir durum isteği, nedeni ile birlikte **kullanılamıyor** olarak gösterilir.

İsteğe bağlı telemetri rölesinin kendi açık gözlemi vardır ve CLI ile Console tarafından `@omnitron-dev/omnitron/relay-reading` içindeki `relayReading(data)` aracılığıyla birebir aynı şekilde yorumlanır. Yerel bir veritabanı toplayıcısı kullanan bir denetleyici, uzak bir aktarım gerektirmeden **yerel veritabanı** bildirir. Durdurulmuş bir röle, eksik hedef, aktarım hatası veya düşürülen girdiler görünür kalır. İşçiler (worker), günlükleri ve metrikleri kalıcı replikasyon giden kutusunu (outbox) kullandığı için **geçerli değil** bildirir; bunun yukarıdaki onay kanıtını inceleyin. Bu açık bir düğüm yanıtıdır; hiçbir zaman eksik servis hatasından çıkarılan bir varsayım değildir. Bu sözleşmeye sahip olmayan eski düğümler, başarısız kimlik doğrulamaları ve başarısız okumalar, uydurma sıfır kayıp sayaçları olmaksızın bir nedenle birlikte **kullanılamıyor** olarak kalır.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron bağlantı kesilme olayları ve heartbeat hataları, 5 saniyeden 2 dakikaya kadar artan bekleme süresiyle (backoff) yeniden bağlanmayı tetikler. Eş (peer) ve SSH tüneli temizliği bağımsız olarak çalışır ve beş saniyelik birleşik bir süre sınırına sahiptir; böylece takılı kalan bir kapatma işlemi yeniden denemeleri devre dışı bırakamaz. Yerine geçen bağlantı yeniden kimlik doğrulaması yapar. `authenticated`, yalnızca söz konusu eş servis kimlik bilgisini kabul ettikten sonra true olur ve bağlantı kesildiğinde sıfırlanır. Eski eşten gelen yanıtlar onun durumunun üzerine yazamaz veya yeni işi onaylayamaz. RPC işlemleri örtük olarak yeniden oynatılmaz; yalnızca açıkça yeniden denenebilir, idempotent işlemler yeniden denemeyi seçebilir.

`OmnitronNodes.getMeshStatus()`; `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` ve `lastPullAt` alanlarını içerir. Bu zaman damgaları yoklamalar arasındaki garantileri değil gözlemleri tanımlar. Console açık bir tanılama iletişim kutusunu her beş saniyede bir yeniler ve gizlendiğinde veya meşgul olduğunda istekleri duraklatır.

## Klasik servisler ve tamamlanan iş {#classic-services-and-completed-work}

`script` üzerinden başlatılan uygulamalar ekosistem girdilerinde `readiness` bildirir. Bu bildirim olmadan `readiness_not_configured` ile `degraded` durumunda kalırlar: `online` tek başına hazırlığı sağlamaz. Yerel önyüklemeli (bootstrap) uygulamalar `hooks.onHealthCheck` kullanır; isteğe bağlı HTTP yoklamaları bu kararı destekleyebilir.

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

Bir HTTP yoklaması beklenen durum kodunu (varsayılan olarak 200) gerektirir, yönlendirmeleri reddeder ve isteğe bağlı olarak üst düzey JSON alanlarını birebir eşleştirir. Bu, tüm iş operasyonlarını değil, bildirilen bir sözleşmeyi denetler. Bir ön yüz için `expect` olmadan `/` kullanın; bir servis için alan (domain) alanlarını kullanın. Yanıtlar 64 KiB ile sınırlandırılmıştır; tanılamalar hiçbir zaman yanıt gövdelerini veya URL sorgu dizelerini içermez. URL kimlik bilgileri reddedilir.

Klasik bir arka plan işçisi için bir `heartbeat` yoklaması bildirin:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Bu işten bağımsız bir zamanlayıcıda değil, **gerçek tamamlanmış işin ardından** bildirin:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Hatalar, adlandırılmış başarısız kontroller ve bir kurtarma ipucuyla birlikte `unhealthy` yayımlamalıdır. Başlangıçtaki bir `degraded` raporu, ilk döngünün hâlâ beklemekte olduğunu açıklayabilir. Her yazma işlemini bekleyin; yardımcı işlev, 0600 kipli bir dosyayı atomik olarak değiştirir. Bir rapor yolu yapılandırılmadığında denetleyici (supervisor) dışında etkisiz bir işlemdir (no-op). Otomatik bir sağlıklı heartbeat yoktur. Tazelik sınırını, gerçek işi ve normal boşta kalma aralığını kapsayacak şekilde ayarlayın; eksik, bayat, hatalı biçimlendirilmiş veya gelecek tarihli bir rapor hazırlık kontrolünden geçemez.

Omnitron, her klasik başlatmaya (uygulamanın `cwd` dizinine göre çözümlenen) `OMNITRON_HEALTH_FILE` ve yeni bir `OMNITRON_RUN_ID` geçirir. Sarmalayıcılar (wrapper) bu değişkenleri devralmalıdır. Önceki bir başlatmadan gelen rapor reddedilir. Diğer diller aynı UTF-8 JSON sözleşmesini atomik olarak yayımlayabilir:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp`, tamamlanma anındaki milisaniye cinsinden Unix zamanıdır; bu örneği değil gerçek zamanı kullanın. Raporlar 1–32 adlandırılmış kontrol ve en fazla 64 KiB kabul eder. Sembolik bağlantılar ve özel dosyalar reddedilir. Genel bir başarısızlık, geçen kontrollerle gizlenemez. Önyüklemeli işçiler, heartbeat dosyaları yerine Titan'ın sağlık kancasını (hook) kullanır.

Ölçümler sağlık okuyucuları tarafından talep odaklı olarak tetiklenir. Eşzamanlı okumalar tek bir yoklamayı paylaşır; sonuçlar `intervalMs` (varsayılan 5 saniye) boyunca önbelleğe alınır. Değişen bir yapılandırma veya başlatma bu önbelleği geçersiz kılar. Durum geçişleri `application.readiness.changed` arka plan servisi (daemon) günlük olayları üretir. CLI `health`, bildirilen `health-check` yoklamaları ve Console aynı ölçümleri kullanır. Bir heartbeat bildirimi ekledikten sonra kanal değişkenlerini alması için işçiyi yeniden başlatın.

### Değişmez sürümler {#immutable-releases}

Bir operatör, kurulu bir sürümü düzenlemeden HTTP hazırlığı ekleyebilir. Düğümün `~/.omnitron/config.json` dosyasında `applicationReadiness`, tam nitelikli uygulama adlarını aynı yoklama sözleşmesiyle eşler. Örneğin:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Bu alanı mevcut arka plan servisi yapılandırmasıyla birleştirin; diğer ayarları değiştirmeyin. Kontrollü bir arka plan servisi yeniden başlatması bunu etkinleştirir. Joker karakterler (wildcard) ve heartbeat enjeksiyonu reddedilir. Bu, uygulamanın kendi hazırlık bildirimi olmadığında devreye giren bir yedektir; uygulamaya ait bir bildirim önceliklidir. Yerel alan sağlığı her zaman korunur. Yeni bir uygulama sürümü kendi sözleşmesini bildirmelidir; böylece normal dağıtım sırasında bu operatör yedeği kaldırılabilir.

## Konteyner durumu ve stack amacı {#container-state-and-stack-intent}

Docker göstergesi, Docker'ı ve yerel stack kayıt defterini okur. Etkin veya çalışan bir yerel stack'in konteynerleri gereklidir: eksik veya durdurulmuş konteynerler sağlık kontrolünden geçemez. Sağlıksız (unhealthy) veya başlatılıyor (starting) durumundaki sağlık kontrolleri görünür kalır. Bilinen, devre dışı bırakılmış bir yerel stack'in temiz bir şekilde durdurulmuş konteyneri kasıtlı olarak etkin değil şeklinde bildirilir; eski başarısız sağlık kontrolü güncel bir hata olarak değerlendirilmez. Bu işlem hiçbir zaman konteyner başlatmaz, silmez veya yeniden oluşturmaz. Etkin stack'inin **mevcut uzlaştırıcı envanterinden** çıkarılmış durdurulmuş bir konteyner kullanımdan kaldırılmış (retired) olarak bildirilir. Tek başına eşleşen bir stack adı kullanımdan kaldırılmayı kanıtlayamaz. Hâlâ çalışmakta olan kullanımdan kaldırılmış bir konteyner uyarı olarak kalır ve eksik gerekli konteynerler başarısız sayılmaya devam eder.

Bilinmeyen sahiplik bir uyarıdır; bir konteynerin gereksiz olduğunun kanıtı değildir. Yüklenmemiş yapılandırma, kayıtsız stack'ler ve başarısız istenen durum okumaları açıkça gösterilmeye devam eder. Amacı değiştirmeden önce proje yapılandırmasını, stack başlangıcını ve konteyner günlüklerini inceleyin. Önbelleğe alınmış bir uzlaştırıcı durumu hazırlık iddia etse bile Docker'ın kullanılamaması göstergenin başarısız olmasına yol açar. Eşzamanlı tüm başarısızlık nedenleri korunur.

## Etki alanı hazırlığı {#domain-readiness}

Süreç durumu ve hazırlık farklı soruları yanıtlar. `online`, denetlenen sürecin çalışmakta olduğu anlamına gelir. Çalışan bir olay döngüsüne sahip bir işçi yine de verileri işleyemiyor (commit) veya iş operasyonunu tamamlayamıyor olabilir.

Önyüklemede `hooks.onHealthCheck(app)` kancasını uygulayın ve genel `AppHealthAnswer` sözleşmesini döndürün:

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

Başarısız olan bağımlılığı veya akışı adlandırın. Kararlı hata kodunu, gözlemlenen durumu, servis üzerindeki etkisini ve bir sonraki yararlı kontrolü ekleyin. Bunları `checks[].message` içinde döndürün; özel bir `details` nesnesi tanılama kontrolü olarak iletilmez. Arka plan servisi, uygulama/süreç adlarını ön ek olarak ekler ve aynı mesajları `omnitron health <app>` komutuna ve Console'un uygulama sağlığı görünümüne taşır.

- Yalnızca bağlantıyı değil, başarılı işi ve tazeliği yoklayın. Redis, OOM hatasıyla yazmaları reddederken `PING` yanıtı verebilir; bir toplayıcı olayları alıp hiçbirini kalıcı olarak işlemeden (commit) durabilir.
- Gerekli her akışı hesaba katın. Eksik sonuçlar, bayat döngüler ve okunamayan yanıtlar boş bir liste veya varsayılan bir durum üzerinden sağlıklı hâle gelmemelidir.
- Daha eski bir sağlık yapısını uyarlarken işçinin başarısızlık kararını koruyun. Uyarlayıcı nedeni belirleyemediği için durumu yükseltmeyin.
- Hata ve kurtarma geçişlerini Titan'ın yapılandırılmış günlükçüsüyle (logger) günlüğe kaydedin. Kaynak kimliğini ve kanıtını ekleyin, değişmeyen sağlıklı yoklamaları bastırın ve gizli bilgiler ile ham istek yüklerinden kaçının.
- Sağlığı yalnızca gerekli iş başarılı olduktan sonra geri yükleyin. Bir kaynağı yeniden bağlamak bir veri penceresini birkaç dakika boyunca eksik bırakabilir; pencere kullanılabilir olana kadar bu açıklamayı koruyun. Hata kanıtlarını silmeyin veya eksik veri uydurmayın.

Halihazırda tamamlanmış etki alanı kontrollerini yoklamaları tekrarlamadan tek bir `AppHealthAnswer` içinde toplamak için (tolere edilen kritik olmayan hataları koruyarak), `@omnitron-dev/omnitron/health` paketinden dışa aktarılan `aggregateAppHealth(checks, { running, nonCritical })` işlevini kullanın.

Omnitron arka plan servisi çalışma zamanını dâhil etmeden başlatma sırasında gerekli PostgreSQL tablolarını, sütunlarını ve yabancı anahtarlarını doğrulamak için `@omnitron-dev/omnitron/readiness` içinden (ayrıca `@omnitron-dev/titan-database/readiness` üzerinden yeniden dışa aktarılan) bağımsız şema denetleyicisini içe aktarın:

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

Kayıtlı deneyler için tanılama uyarlayıcılarını değişmez işçi yapıtlarının (artifact) dışına yerleştirin. Etkinleştirmeden önce ve sonra sabitlenmiş yapıtları doğrulayın ve yalnızca etkilenen işçiyi yeniden başlatın. Operasyonel kurtarma, mevcut bir deney kimliği altında sessizce yeni bir uygulama oluşturmamalıdır.

## Bakımı aynı sağlık sözleşmesiyle denetleyin {#supervise-maintenance-with-the-same-health-contract}

Bağımsız bir yaşam döngüsüne ihtiyaç duyduğunda altyapı bakımını bir ekosistem uygulaması olarak tanımlayın. Aralıklar, çakışma önleme ve kapatma için Titan Scheduler'ı kullanın. CLI ve Console'un aynı ilkeyi, son tamamlanan denemeyi, bağımlılık kapasitesini ve kurtarma eylemini raporlaması için `onHealthCheck` üzerinden adlandırılmış kontroller döndürün. Tek başına bir zamanlayıcı tikinin gerçekleşmesi, işlemin başarılı olduğunun kanıtı değildir.

Dayanıklı (durable) bir akış veri hattı (stream pipeline) için güvenli bir temizleme ilkesi, hem bir yaş sınırına hem de her tüketici grubunun onayına (acknowledgement) ihtiyaç duyar. Grup konumlarını ve bekleyen girdileri silme işlemiyle atomik olarak inceleyin; önceki bir gözlem tarafından hesaplanan bir sınır artık eskimiş olabilir. Gerekli günlük (journal) tüketicisi eksik olduğunda temizlemeyi reddedin. Döngü başına düşen işi sınırlandırın ve kaybolan bir yanıttan sonra sınırı yeniden hesaplayarak tekrar deneyin. Yeniden kullanılabilir bir bakım bileşenini varsayılan olarak gözlem moduna ayarlayın; etkin silmeyi açık bir dağıtım ilkesi haline getirin.

Normal yazma işlemleri reddedildiğinde de kapasite kurtarma mümkün olmaya devam etmelidir. Örneğin, Redis tüm yazma işlemini OOM (yetersiz bellek) ile reddettiğinde `XADD` komutuna bağlı satır içi akış kırpma işlemi bellek boşaltamaz. Bağımsız temizlemeyi bu gerçek hata altında; ayrıca bekleyen girdiler, okunmamış birikmiş işler (backlog), birden fazla tüketici ve gözlem ile yürütme arasında tüketici oluşturulması durumları altında da test edin. Bir kapasite göstergesi yazma bütçesini okumalı ve faydalı iş yeniden başlayana kadar hatayı korumalıdır.

Her başarılı yoklamayı (poll) değil, durum geçişlerini ve sınırlandırılmış iş özetlerini günlükleyin. Yalnızca gözlem modunu ve engellenmiş temizlemeyi, verinin neden tutulduğu bilgisiyle birlikte düşüşe geçmiş (degraded) hazırlık durumu olarak gösterin. Operasyonel ilkenin değişmesi bir deneyin kayıtlı gerçeklemesini değiştirmemesi gerektiğinde, bakımı değişmez uygulama yapıtlarından (artifacts) ayrı tutun. Üreticinin kendi saklama (retention) sınırlarını da belgeleyin; bir bakım koruması, tüm veri hattından daha güçlü garantiler vaat edemez.

## Aktarım mekanizmasından bağımsız tek bir sözleşme {#one-transport-independent-contract}

`@omnitron-dev/omnitron/diagnostics` paketinden veya tek başına çalışan bir Titan uygulamasında `@omnitron-dev/titan/diagnostics` paketinden içe aktarın.

- `DiagnosticFinding`: kararlı `id`, önem derecesi (severity), başlık, kanıt (evidence) ve isteğe bağlı çözüm önerisi (remedy).
- `DiagnosticEvent`: bir bulguya ek olarak `eventId`, zaman damgası, kaynak, tetiklendi/çözüldü (raised/resolved) durumu ve isteğe bağlı korelasyon/kaynak tanımlayıcıları.
- `DiagnosticSink.deliver(event)`: kuyruğa alındı/yinelenen (queued/duplicate) alındısı döndürür veya reddeder.
- `describeError`: `AggregateError` ve veritabanı sürücü kodları dahil olmak üzere sınırlandırılmış, döngü güvenli (cycle-safe) iç içe neden biçimlendirmesi. `describeError(error, 0, sensitiveValues)` ayrıca mesajları veya iç içe nedenleri kırpmadan önce sağlanan kimlik bilgisi değerlerini sansürler; bir alt süreç hatası konumsal argüman olarak kimlik bilgilerini içerebildiğinde bunu kullanın.
- `sanitizeDiagnostic`: teslimattan önce sözleşmeyi doğrular, alanları izin verilenler listesine göre filtreler (allowlist), yaygın kimlik bilgisi biçimlerini sansürler ve metin/kanıt boyutunu sınırlar.

Yalnızca operasyonel olguları gönderin. Kimlik bilgisi sansürlemesi bir savunma mekanizmasıdır; istek gövdelerini, kişisel verileri, SQL değişmezlerini (literals) veya rastgele üst verileri dahil etmek için bir izin değildir. Ham yığın izleri (stacks), başlıklar (headers) ve yük (payload) nesneleri bağdaştırıcı tarafından iletilmez.

## İsteğe bağlı Titan bildirim bağdaştırıcısı {#optional-titan-notification-adapter}

Mesajlaşma platformlarına özgü entegrasyonlar bilinçli olarak ayrı tutulmuştur. Evrensel köprü; yapılandırılmış bir `titan-notifications` aktarımını, kuyruğunu, yeniden deneme ilkesini ve DLQ'sunu kullanır. Rekabet eden yeni bir teslimat motoru oluşturmaz ve açıkça bağlanıp çağrılana kadar hiçbir şey göndermez.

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

Yayınlamadan önce bir tüketici kaydedin. Mesajlar `operational.diagnostic` türünü ve `schemaVersion: 1` üst verisini kullanır. Varsayılan kanal `diagnostics.operational` şeklindedir; kritik/hata olayları acil/yüksek öncelik talep eder. Tekilleştirme (deduplication), 24 saatlik bir aktarım penceresiyle olay kimliğini ve geçişini kullanır. Yeniden denemeler boyunca aynı kimliği yeniden kullanın. Bu pencerenin dışındaki teslimatlar yinelenebilir ve alıcıların eşgüçlü (idempotent) kalması gerekir. Kuyruğa alındı alındısı yalnızca aracıyı (broker) onaylar. Sonraki teslimatı tüketici onayı, yeniden denemeler ve DLQ işleme belirler; uçtan uca tam olarak bir kez (exactly-once) teslimat garantisi verilmez.

`DiagnosticDeliveryError`, tüketici olmadığı veya yayının onaylanmadığı anlamına gelir. Başarısız olan bir akış, diğer akışlar kabul etmiş olsa bile tüm fan-out işlemini reddeder. Aynı olay kimliğiyle yeniden deneyin: onaylanan akışlar yeniden denemeyi tekilleştirirken başarısız akışlar kabul edebilir. Redis hataları ve geçersiz onaylar hiçbir zaman yinelenen olarak sayılmaz. Yayınla birlikte bir hata gözlemcisinin başarısız olması da dahil olmak üzere aktarım nedenleri, kimlik bilgileri sansürlenerek korunur. Bu sayede mevcut bir dayanıklı üretici, eşleşen tüm akışlar olayı onaylayana kadar bekleyen kaydını saklayabilir.

Açık tekilleştirme anahtarları noktalama işaretlerini yüzde kodlaması (percent encoding) yoluyla korur. Yükseltme yapılırken, daha önce alt çizgi ikamesiyle değiştirilen anahtarlar yeni bir aracı tekilleştirme penceresi başlatır. Tüketici eşgüçlülüğü (idempotency), bu dağıtım sınırını aşan yeniden denemeleri kapsamalıdır.

## Mevcut Omnitron uyarı giden kutusunu (alert outbox) bağlayın {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)`, `monitoring.alertSink` yükünü paylaşılan sözleşmeye dönüştürür. Bunu, uyarı alıcısı (alert sink) olarak yapılandırılmış dışa açık yöntemden çağırın. Yeniden denemeler boyunca kararlı kimlikleri korur ve tetiklenme/çözülme (firing/resolved) olayları için ayrı kimlikler üretir.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Uyarı giden kutusu şu anda kritik uyarı geçişlerini yapılandırılmış alıcılara (sinks) iletir. Bu bağdaştırıcı tüm günlük satırlarını veya çalışma zamanı bulgularını otomatik olarak iletmez. Zaman damgası bağdaştırıcıya ulaştığı anı kaydeder; özgün uyarı kimliği korelasyon için kullanılabilir kalır. Mesajlaşma yönlendirmesi, kimlik bilgileri, alıcı ilkesi ve eskalasyon, tüketicinin ayrıca eklemesi gereken sorumluluklardır.

## Hata enjeksiyonu kontrol listesi {#failure-injection-checklist}

Erişimin reddedilmesini, erişilemeyen bir veritabanını, geri alma (rollback) hatasını, eksik bir uyarı tüketicisini, reddedilen bir olay işleyicisini ve her geçici hatanın ardından kurtarmayı test edin. Özgün nedeni, sağlık durumunu ve çıkış kodunu kontrol edin; ardından yeniden denemelerin kesinleştirilmiş (committed) etkileri tekrarlamadığını doğrulayın. [Geçiş garantileri](migrations.md), tüm çerçeve katmanları tarafından kullanılan işlem (transaction) ve sağlama toplamı (checksum) sınırlarını açıklar.


## Depolama tükenmesi ve yürütme sahipliği {#storage-exhaustion-and-execution-ownership}

Başarısız bir arka plan durum yazma işlemi hemen gözlemlenir ve yerleşik sahip (resident owner) tarafından saklanır. İşlenmemiş bir promise reddine (unhandled promise rejection) dönüşmez. Sahip anlık görüntüleri bekleyen yazma işlemlerini, başarısız yazma sayısını ve geçerli kalıcılık hatasını raporlar; `execution.state-persistence` aynı bulguyu CLI ve Console sağlığında kullanılabilir hale getirir. Daha sonra başarılı bir **tam** anlık görüntü veya temizleme işlemi geçerli durum dayanıklılığını kurtarabilir. O zamana kadar, sahibin durum boşaltması (flush) reddedilir ve temiz kapatma onaylanamaz.

`log-sinks` sağlık göstergesi arka uç hedef hatalarını ve bayt boşluklarını raporlar. `execution.log-sinks` ise yerleşik sahibin eşdeğer kanıtını raporlar. Başka bir hedef dolduğunda sağlıklı günlükler kayıt almaya devam eder. Sonraki başarılı yazma işlemleri önceki onaylanmamış veya düşürülmüş baytları silmez ve özel aktarım hata metni sağlık yanıtının dışında bırakılır. Geçmişe dönük bir eksiksizlik iddiasında bulunmadan önce alıcı kapasitesini ve saklanan günlükleri inceleyin.

Tek başına sıfır olan bir arka uç çıkış kodu, kasıtlı bir platform kapatmasını kanıtlamaz. Sahip gittiğinde denetleyici (supervisor), durdurulmuş olarak çıkmadan önce gözlemlenen sahip PID'si ve geçerli ana bilgisayar önyüklemesiyle (host boot) eşleşen bir `clean:true` alındısı gerektirir. Kirli, eksik veya eskimiş bir alındı, koruyucuyu (guardian) bir mutabakat (reconciliation) nedeniyle engellenmiş durumda tutar; hayatta kalan uygulama süreçlerinin üzerine asla başka bir sahip başlatmaz. Denetleyicinin kendi durum dosyası yazılamazsa, özel durumu bu kalıcılık hatasını bellekte saklar.

Sanal `storageRoots` yapılandırmasına sahip yönetilen ana sunucularda `ControllerMetricsStorage`, `1/16` rezerv eşiğinin altındaki PostgreSQL metrik yazma işlemlerini erteleyerek (saklama taramalarını etkin tutarken) ve yinelenen periyodik göstergeleri (gauges) kısıtlayarak (`sampledOut` ve `droppedSamples`; bkz. [sanal ana bilgisayar rezerv koruması](./observability.md#virtual-host-reserve-protection)) ana bilgisayar rezervlerini korur. [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) tarafından desteklenen güvenilir toplu iş zamanlayıcıları, günlük kotasına veya yuva (slot) sınırına ulaşıldığında `StorageJournalFullError` (`reason: 'limit' | 'storage'`) hatası fırlatır, `TrustedJournal` üzerinde `declineReady` ve `recoverCommitted` yöntemlerini sunar ve yeni rezervasyonlar oluşturmadan `bindStorageJob(...)` tanıtıcısındaki `reconcile(id)` aracılığıyla kesintiye uğramış gönderimleri mutabık kılar.
