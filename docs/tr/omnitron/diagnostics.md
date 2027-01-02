---
id: "tr/omnitron/diagnostics"
slug: "/tr/docs/omnitron/diagnostics"
title: "Operasyonel tanılama"
description: "Bir tanılama bulgusunu yorumlayın, kanıtlarını izleyin ve CLI veya Console üzerinden kurtarmayı doğrulayın."
locale: "tr"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3512aef3388b9cb2"
---

# Operasyonel tanılama {#operational-diagnostics}

Bir tanılama; neyin başarısız olduğunu, neyin gözlemlendiğini ve hizmeti neyin geri yükleyebileceğini belirtmelidir. Omnitron, komutlarda, çalışma zamanı sağlığında ve bildirim bağdaştırıcılarında aynı bulgu sözleşmesini kullanır. Yakalama kurtarma anlamına gelmez ve aracı kabulü de bir kişinin mesajı aldığı anlamına gelmez.

`doctor`, Titan'ın `metrics_samples` tablosu da dahil olmak üzere tüm dahili veritabanı şemasını denetler. Normal test tür denetimi, gerekli tablo listesinin Omnitron'un kendi tablolarının yanı sıra devralınan modül tablolarını da kapsadığını doğrular. Eksik bir metrik tablosu sağlıklı boş bir grafik değil, bir veritabanı bulgusudur.

## Bir arızayı inceleyin {#investigate-a-failure}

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

`doctor --volumes-only` bağlı ana makine birimlerini isteğe bağlı olarak inceler (soket parmak izi, aygıt ve dosya sistemi kimliğine göre gruplar; `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` ve `infra.health-probe` durumlarını işaretler), `--compare-volumes <file>` kaydedilmiş bir birim anlık görüntüsünün farkını alır (`infra.volume-comparison`) ve `--storage-job <file>` (`--compare-volumes` ile karşılıklı olarak dışlayıcıdır) yerel bir `StorageJobPolicy` JSON dosyasını alan ayırmadan veya yazmaları doğrulamadan tek bir `OmnitronInfra.observeStorage()` okumasına karşı denetler (`data.jobCoverage`, `writeVerified: false`, eksik kapsam durumunda `infra.storage-job` bulgusu; `data.complete` yalnızca yerleşik denetimleri yansıtmaya devam eder).

Console'daki düğüm tanılamaları, CLI ile aynı sağlık göstergelerini gösterir. `runtime-diagnostics` göstergesi çözülmemiş çalışma zamanı arızalarını saklar. Nedenleri, gerçekleşme sayılarını ve sonraki adımları görmek için **Kanıtlar ve kurtarma** bölümünü genişletin; günlük bağlantısı seçili düğümü korur. Düğüm değiştirmek önceki düğümün okumalarını hemen temizler. Seçili düğüm yanıt verene kadar iletişim kutusu yükleniyor durumunu gösterir ve daha eski bir istek daha yeni bir denetimin üzerine yazamaz.

| Arıza sınırı | Kanıt ve yanıt |
| --- | --- |
| Uygulama süreci | Titan operasyonel hataları sınıflandırır ve kapatmayı kontrol eder; Omnitron süreç durumunu denetler ve günlükleri yakalar |
| Daemon süreci | İşlenmeyen reddetmeler, yakalanmayan istisnalar ve başlatma arızaları yapılandırılmış, gizlenmiş tanılamalar üretir |
| Zamanlanmış işler | Oturum temizleme, metrikler, uyarı değerlendirmesi, filo kalp atışı, günlük döndürme ve çoğaltma, başarılı bir çalıştırmaya kadar arıza durumunu korur |
| Başlatma bağımlılıkları | Başarısız geçişler, eksik zamanlayıcı kaydı, telemetri, izlemeler ve lider seçimi sağlık durumunda görünür kalır |
| Veritabanı | Sorgu reddi, iç içe nedenler, sürücü kodları, işlem/geri alma arızaları ve geçiş bütünlüğü ayırt edilebilir kalır |
| Olay gözlemcileri | Eşzamansız normal ve joker karakter arızaları çağırana ulaşır; bildirim yaşam döngüsü gözlemcisi arızaları teslim edilmiş mesajları yeniden göndermeden sağlığı düşürür |
| Uyarı teslimi | Mevcut uyarı giden kutusu bekleyen geçişleri korur ve mevcut olmayan tüketiciler dahil teslim arızalarını kaydeder |
| Bildirim aktarımı | Tanılama bağdaştırıcısı kuyruğa alınan, yinelenen, kullanılamayan tüketici ve başarısız yayım durumlarını ayırt eder |

Çalışma zamanı sağlığı, ikinci bir kalıcı olay deposu değil, bu daemon sürecinin sınırlı bir projeksiyonudur. En fazla 100 etkin tanılama kodu tutar ve tekrarları sayar. Daemon günlüğü kalıcı kayıttır. Çıkarılan kayıtlar kaybolan projeksiyon kapsamı olarak raporlanır; yeniden başlatma günlüğü değil, sürece yerel durumu temizler. İşlenmeyen arızalar otomatik olarak kurtarılmış ilan edilmez. Periyodik işler kendi bulgularını yalnızca bir sonraki başarılı yürütmelerinin ardından temizler.

Acil durum stderr sınırı yerel eşzamanlı yazmalar kullanır. Dolu bir disk, kapalı bir veri yolu veya yazılamayan bir tanımlayıcı, başka bir arızayı raporlarken işlenmeyen bir akış hatası yayamaz ve sahibini sonlandıramaz. Başarısız yazmalar, özgün bulgu çözüldükten sonra bile sayılarını, son hatalarını ve zaman damgalarını `runtime-diagnostics` sağlığında korur. Bu kayıtlar sınırlı bellekte kalır; kullanılamayan depolama alanı bunların kalıcı olarak kaydedilmediği anlamına gelir. Bir sonraki başarılı çıktı girişimi geçerli çıktı hatasını temizlerken arıza sayısı kalır. Titan günlükleyici hedefi sağlığı ve kalıcı günlük defteri kendi eşzamansız arızalarını ve işleme onaylarını raporlar; bir günlük çağrısını kabul etmek kalıcılığı kanıtlamaz.

Süreç izleyicisi, Titan'ın kapatma ilkesini değiştirmeden istisnaları gözlemler. Ölümcül bir istisna günlüğe kaydedilerek güvenli hale getirilmez. Sağlıklı bir durum da uygulama doğruluğunu kanıtlamaz: alan sağlık denetimleri kaydedin ve kapsamlarını izleyin. Çalışma zamanı göstergesi olmayan eski daemon'lar `doctor` içinde incelenmemiş kapsam olarak görünür.

## Arızalı diske sahip çalışan bir ana makine {#host-storage-health}

*Omnitron 0.4.15 sürümünden itibaren kullanılabilir.*

Bir sunucu, iki diskli bir aynanın bir tarafını kaybettikten sonra da istekleri yanıtlamaya devam edebilir. Kalan disk okuma ve yazmalara hizmet eder, ancak başka bir arıza diziyi çevrimdışı bırakabilir. Boş alan grafiği veya başarılı bir uygulama sağlık denetimi, verinin kaç kopyasının kaldığını size söyleyemez.

Her Linux daemon'ı, izleme aralığında kendi çekirdek depolama envanterini okur. Yerleşik **Linux depolama bozuldu** kuralı, onaylanan ilk hatada kritik bir uyarı açar. Bir RAID1 aynası için bu üç gözlem aynı olayda görünebilir.

| Çekirdek gözlemi | Operatör yorumu |
| --- | --- |
| `md0`, `degraded=1` ve senkronize durumda iki üyeden birini bildirir | Ayna yedekliliğini kaybetmiştir. |
| `nvme1`, `state=dead` bildirir | Linux artık bu denetleyiciyi kullanamaz. |
| `nvme1n1`, `sectors=0` bildirir | Ad alanı şu anda kullanılabilir kapasite sunmuyor. |

Raporlayan düğümü belirlemek için **Uyarılar**'ı açın. Sistem okuma erişimiyle, **Depolamayı incele** sizi doğrudan o ana makinenin **Depolama** sekmesine götürür. Kimliği doğrulanmış ağ örgüsü üzerinden aynı veriler için `omnitron --json system --node <node-id>` komutunu kullanın. Bir çekirdek hatası etkilenen aygıtları tanımlar. Bir donanım teknisyeni, arızalı bir sürücüyü yuva, denetleyici veya güç kaynağıyla ilgili sorunlardan ayırt etmek için bu gözlemleri kullanabilir.

Yinelenen örnekler aynı olayı günceller. Bağlantısı kesilmiş bir düğüm, okunamayan bir aygıt veya hâlâ yeniden oluşturulan bir ayna kurtarmayı onaylayamaz. Daemon etkilenen aygıtların veya ilişkili aynalarının geri yüklendiğini gözlemlediğinde çözümlenmiş bir geçiş kaydeder. Kaynak daemon, kritik geçişleri yapılandırılmış uyarı hedefi üzerinden iletir. Düğüm senkronize olduğunda denetleyici olayı gösterir. Önce denetleyiciyi, ardından izlenen düğümleri güncelleyin. Eski daemon'lar donanım sağlığını bildirmeden boş alan bildirebilir.

## Süreç, sağlık ve başlatma önkoşulları {#process-health-and-start-prerequisites}

`stack list`, `stack status` ve Console, süreç yaşam döngüsünü uygulama sağlığından ayrı olarak gösterir. **Çalışıyor**, beklenen süreçlerin çevrimiçi gözlemlendiği anlamına gelir; alan denetimlerinin geçtiğini kanıtlamaz. **Sağlıklı**, **Sağlık uyarısı**, **Sağlıksız** ve **Sağlık bilinmiyor** bu denetimleri açıklar. Bilerek durdurulmuş bir uygulama, uydurulmuş bir yoklama arızası yerine **Çalışmıyor** sağlığına sahiptir.

Yığın ayrıntısı uygulamayı, fiziksel düğümü ve başarısız veya uyarı veren denetimleri korur. Sağlıklı bir kopya, başka bir düğümdeki gözlemlenmemiş bir kopyayı gizleyemez. Eksik ölçümler ve başarısız sahip/düğüm okumaları bilinmiyor olarak kalır. Eşzamanlı yerel yığın okuyucuları tek bir sahip gözlemini paylaşır ve bu okuma sırasında değiştirilen bir süreç önceki sürecin sağlığını devralamaz. CLI ve Console, `@omnitron-dev/omnitron/stack-reading` içindeki `stackHealthReading` ve `healthLabel` aracılığıyla aynı okumayı kullanır.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Başlatma önkoşulları** (`stack diagnose`) ayrı, salt okunur bir ön denetimdir: başlatmanın ne gerektireceğini veya değiştireceğini açıklar. Uygulamaları başlatmaz ve gelecekteki bir başlatmanın sağlığını belirleyemez.

## Yığın altyapı sahipliği {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` ve Console'un yığın tanılaması, çıkarılan hizmetleri denetlemeden önce sağlama yetkisini inceler. `controller` ve `external` altyapı sahipliği için **Altyapı sahipliği** sağlamaya/geçişlere kimin sahip olduğunu açıklar ve uç nokta erişilebilirliği, kimlik bilgileri ve şema gerçekten denetlenene kadar **Uygulama bağlantıları** **bilinmiyor** olarak kalır. Düğüm, bu okumayı yeşil yapmak için yedek veritabanları veya kapsayıcılar oluşturmaz. Çakışan altyapı bildirimleri veya eksik bir denetleyici kaynak bağlaması, tanılamayı bir yapılandırma nedeniyle engeller. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

## RPC bağlantısı ve replikasyon {#rpc-connection-and-replication}

`omnitron node check <id>` komutunu çalıştırın veya **Düğümler → Tanılama** bölümünü açın. Her ikisi de aynı bağlantı okumasını kullanır. Çalışan bir uygulama, SSH ile erişilebilen bir makine ve kimliği doğrulanmış çalışan bir RPC oturumu birbirinden ayrı gözlemlerdir.

Yığın (stack) ve sürüm görünümleri **Envanter gözlemlendi** veya **Envanter kullanılamıyor** durumunu bildirir. İkincisi, denetleyicinin uygulama sahipliğini okuyamadığı anlamına gelir; ana makinenin veya aktarımın çevrimdışı olduğunu kanıtlamaz. Topoloji bu düğümü **bilinmiyor** olarak korur ve `stack status` envanterini **gözlemlenmedi** şeklinde bildirir. Bağlantı hatasını kullanılamayan bir süreç sahibinden ayırt etmek için düğüm tanılamasını kullanın; uygulama envanteri kullanılamazken bile replikasyon etkin kalabilir.

| Gözlem | Anlamı ve sonraki adım |
| --- | --- |
| Doğrudan / SSH üzerinden bağlı | Yakın zamanlı RPC heartbeat sinyali ve doğrulanmış bir servis kimlik bilgisi; replikasyonu ayrıca kontrol edin |
| Açılıyor / kimlik doğrulanıyor | Bağlantı kurulumu devam ediyor |
| Bağlantı kesildi / yeniden deneniyor | Aktarım hatasını, temizlik hatasını, sonraki yeniden deneme zamanını ve deneme numarasını okuyun |
| Güncelliğini yitirmiş heartbeat | Güncel erişilebilirlik bilinmiyor; eski bir başarılı ping güncel sağlık anlamına gelmez |
| Yetişmeye çalışıyor | Teslimat etkin, ancak bekleyen en eski girdi en az 60 saniyelik |
| Teslimat etkin, yaş bilgisi yok | Eski bir düğüm onayları bildiriyor ancak kuyruk yaşını kanıtlayamıyor; gecikmeyi doğrulamak için düğümü yükseltin |
| Replikasyon geride | Girdiler bekliyor ve 60 saniyedir hiçbir onay ulaşmadı |
| Replikasyon başarısız | Bildirilen okuma, alım (ingestion) veya onay hatasını inceleyin; kuyruktaki girdiler beklemeye devam eder |
| Replikasyon bilinmiyor | Yakın zamanlı kimliği doğrulanmış bir bağlantı veya taze bir replikasyon okuması mevcut değil |

Ana düğüm (master) normalde her 15 saniyede bir veri çeker. **Eşitlenmiş**, kuyruğun boş olduğu anlamına gelir. **Güncel kalıyor** durumu hem yakın zamanlı bir onay hem de 60 saniyenin altında bir en eski bekleyen girdi gerektirir. Tek başına taze bir onay bunu kanıtlayamaz: büyük ve eski bir birikim hâlâ yetişmeye çalışıyor olabilir. Kuyruk yaşı kanıtı bulunmayan eski düğümler, yeşil bir senkronizasyon durumu yerine **teslimat etkin, kuyruk yaşı kullanılamıyor** gösterir. Tanılama ayrıntısı `oldestPendingAgeMs`, saat sapmasını önlemek için düğüm içi `lastSyncAgeMs` ve boşta kalma süresini de kapsayan kayan 60 saniyelik pencere üzerinden `deliveryRatePerSecond` değerlerini içerir. Yalnızca yeni onaylanan satırlar katkı sağlar; yinelenen onaylar ilerlemeyi yenilemez. Veritabanı okuma hataları hiçbir zaman boş bir kuyruk olarak değil, kullanılamıyor olarak yansıtılır. İkincil (slave) düğümün eski `connected` alanı isteğe bağlı itme (push) kanalını temsil eder ve ana düğüm güdümlü replikasyon hakkında kanıt değildir. Başarısız bir durum isteği, nedeni ile birlikte **kullanılamıyor** olarak gösterilir.

İsteğe bağlı telemetri aktarıcısının (telemetry relay), CLI ve Console tarafından `@omnitron-dev/omnitron/relay-reading` içindeki `relayReading(data)` aracılığıyla birebir aynı şekilde yorumlanan kendi açık gözlemi vardır. Yerel bir veritabanı toplayıcısı kullanan bir denetleyici, uzak bir aktarım gerektirmeden **yerel veritabanı** bildirir. Durdurulmuş bir aktarıcı, eksik hedef, aktarım hatası veya düşürülen girdiler görünür kalır. İşçi (worker) düğümler, günlükleri ve metrikleri dayanıklı replikasyon giden kutusunu (outbox) kullandığı için **geçerli değil** bildirir; yukarıdaki onay kanıtını inceleyin. Bu, eksik servis hatasından çıkarılan bir varsayım değil, açık bir düğüm yanıtıdır. Bu sözleşmeye sahip olmayan eski düğümler, başarısız kimlik doğrulamalar ve başarısız okumalar, uydurma sıfır kayıp sayaçları olmadan bir nedenle birlikte **kullanılamıyor** olarak kalır.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron bağlantı kesilme olayları ve heartbeat hataları, 5 saniyeden 2 dakikaya kadar artan bekleme süresiyle (backoff) yeniden bağlanmayı tetikler. Eş (peer) ve SSH tüneli temizliği bağımsız olarak çalışır ve toplam beş saniyelik bir süre sınırına sahiptir; böylece takılı kalan bir kapatma işlemi yeniden denemeleri devre dışı bırakamaz. Yerine geçen yeni bağlantı tekrar kimlik doğrulaması yapar. `authenticated`, yalnızca söz konusu eş servis kimlik bilgisini kabul ettikten sonra `true` olur ve bağlantı kesildiğinde sıfırlanır. Eski eşten gelen yanıtlar bu durumu geçersiz kılamaz veya yeni işleri onaylayamaz. RPC işlemleri örtük olarak yeniden oynatılmaz; yalnızca açıkça yeniden denenebilir ve idempotent işlemler yeniden denemeyi seçer.

`OmnitronNodes.getMeshStatus()`; `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` ve `lastPullAt` alanlarını içerir. Bu zaman damgaları yoklamalar arasındaki garantileri değil, gözlemleri tanımlar. Console, açık bir tanılama penceresini her beş saniyede bir yeniler ve pencere gizli veya meşgulken istekleri duraklatır.

## Klasik servisler ve tamamlanan işler {#classic-services-and-completed-work}

`script` aracılığıyla başlatılan uygulamalar, ekosistem girdilerinde `readiness` bildirir. Bu bildirim olmadan `readiness_not_configured` ile `degraded` durumunda kalırlar: tek başına `online` olmak hazırlığı (readiness) sağlamaz. Yerleşik bootstrap uygulamaları `hooks.onHealthCheck` kullanır; isteğe bağlı HTTP yoklamaları bu kararı destekleyebilir.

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

Bir HTTP yoklaması beklenen durum kodunu (varsayılan olarak 200) gerektirir, yönlendirmeleri reddeder ve isteğe bağlı olarak en üst düzeydeki JSON alanlarını birebir eşleştirir. Bu, tüm iş operasyonlarını değil, bildirilen bir sözleşmeyi denetler. Bir ön yüz (frontend) için `expect` olmadan `/` kullanın; bir servis için alan (domain) bilgilerini kullanın. Yanıtlar 64 KiB ile sınırlandırılmıştır; tanılamalar hiçbir zaman yanıt gövdelerini veya URL sorgu dizelerini içermez. URL kimlik bilgileri reddedilir.

Klasik bir arka plan işçisi (background worker) için tek bir `heartbeat` yoklaması bildirin:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Bildirimi söz konusu işten bağımsız bir zamanlayıcıyla değil, **gerçekten tamamlanan işin ardından** yapın:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Hatalar, adlandırılmış başarısız denetimler ve bir kurtarma ipucuyla birlikte `unhealthy` yayımlamalıdır. Başlangıçtaki bir `degraded` raporu, ilk döngünün hâlâ beklemekte olduğunu açıklayabilir. Her yazma işlemini bekleyin; yardımcı işlev, 0600 kipindeki bir dosyayı atomik olarak değiştirir. Rapor yolu yapılandırılmadığında denetleyici (supervisor) dışında etkisizdir (no-op). Otomatik bir sağlıklı heartbeat yoktur. Güncellik sınırını gerçek iş süresini ve normal boşta kalma aralığını kapsayacak şekilde ayarlayın; eksik, bayatlamış, bozuk biçimli veya gelecek tarihli bir rapor hazırlık denetimini başarısız kılar.

Omnitron, her klasik başlatmaya `OMNITRON_HEALTH_FILE` (uygulamanın `cwd` dizinine göre çözümlenir) ve yeni bir `OMNITRON_RUN_ID` iletir. Sarmalayıcı (wrapper) betikler bu değişkenleri devralmalıdır. Önceki bir başlatmadan kalan raporlar reddedilir. Diğer diller de aynı UTF-8 JSON sözleşmesini atomik olarak yayımlayabilir:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp`, tamamlanma anındaki milisaniye cinsinden Unix zamanıdır; bu örneği değil gerçek zamanı kullanın. Raporlar 1–32 arası adlandırılmış denetim ve en fazla 64 KiB kabul eder. Sembolik bağlantılar (symlink) ve özel dosyalar reddedilir. Genel bir başarısızlık, geçen denetimlerle gizlenemez. Bootstrap işçileri heartbeat dosyaları yerine Titan'ın sağlık kancasını (health hook) kullanır.

Ölçümler, sağlık okuyucuları tarafından talep üzerine tetiklenir. Eşzamanlı okumalar tek bir yoklamayı paylaşır; sonuçlar `intervalMs` (varsayılan 5 saniye) boyunca önbelleğe alınır. Değişen bir yapılandırma veya yeni bir başlatma bu önbelleği geçersiz kılar. Durum geçişleri `application.readiness.changed` arka plan servis (daemon) günlük olayları üretir. CLI `health`, bildirilen `health-check` yoklamaları ve Console aynı ölçümleri kullanır. Bir heartbeat bildirimi ekledikten sonra kanal değişkenlerini alması için ilgili işçiyi yeniden başlatın.

### Değişmez sürümler {#immutable-releases}

Bir operatör, kurulu bir sürümü düzenlemeden HTTP hazırlık denetimi ekleyebilir. Düğümün `~/.omnitron/config.json` dosyasında `applicationReadiness`, tam nitelikli uygulama adlarını aynı yoklama sözleşmesiyle eşler. Örneğin:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Bu alanı mevcut daemon yapılandırmasıyla birleştirin; diğer ayarların üzerine yazmayın. Kontrollü bir daemon yeniden başlatması bunu etkinleştirir. Joker karakterler ve heartbeat enjeksiyonu reddedilir. Bu, uygulamanın kendi hazırlık bildirimi olmadığında devreye giren bir yedektir; uygulamaya ait bir bildirim her zaman önceliklidir. Yerleşik alan sağlığı her zaman korunur. Yeni bir uygulama sürümü kendi sözleşmesini bildirmelidir; böylece normal dağıtım sırasında bu operatör yedeği kaldırılabilir.

## Konteyner durumu ve yığın amacı {#container-state-and-stack-intent}

Docker göstergesi, Docker'ı ve yerel yığın (stack) kayıt defterini okur. Etkinleştirilmiş veya çalışan bir yerel yığının konteynerleri zorunludur: eksik veya durdurulmuş konteynerler sağlık denetimini başarısız kılar. Sağlıksız veya başlatılıyor durumundaki sağlık denetimleri görünür kalır. Bilinen, devre dışı bırakılmış bir yerel yığının temiz şekilde durdurulmuş konteyneri kasıtlı olarak etkin değil şeklinde bildirilir; eski başarısız sağlık denetimi güncel bir hata olarak ele alınmaz. Bu işlem hiçbir zaman konteynerleri başlatmaz, silmez veya yeniden oluşturmaz. Etkin yığının **güncel uzlaştırıcı envanterinden** çıkarılmış durdurulmuş bir konteyner emekliye ayrılmış olarak bildirilir. Tek başına eşleşen bir yığın adı emekliliği kanıtlayamaz. Hâlâ çalışmakta olan emekliye ayrılmış bir konteyner uyarı olarak kalır ve eksik zorunlu konteynerler yine başarısız sayılır.

Bilinmeyen sahiplik, bir konteynerin gereksiz olduğunun kanıtı değil, bir uyarıdır. Yüklenmemiş yapılandırma, kayıtsız yığınlar ve başarısız hedeflenen durum (desired-state) okumaları açıkça gösterilmeye devam eder. Amacı değiştirmeden önce proje yapılandırmasını, yığın başlangıcını ve konteyner günlüklerini inceleyin. Önbelleğe alınmış bir uzlaştırıcı durumu hazır olduğunu iddia etse bile Docker'ın erişilemez olması göstergeyi başarısız kılar. Eşzamanlı tüm başarısızlık nedenleri korunur.

## Alan hazırlığı {#domain-readiness}

Süreç durumu ve hazırlık (readiness) farklı soruları yanıtlar. `online`, denetlenen sürecin çalıştığı anlamına gelir. Çalışan bir olay döngüsüne sahip bir işçi yine de veriyi işleyemiyor veya iş operasyonunu tamamlayamıyor olabilir.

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

Başarısız olan bağımlılığı veya akışı adlandırın. Kararlı hata kodunu, gözlemlenen koşulu, servis üzerindeki etkisini ve bir sonraki yararlı denetimi ekleyin. Bunları `checks[].message` içinde döndürün; özel bir `details` nesnesi tanılama denetimi olarak iletilmez. Daemon, uygulama/süreç adlarını öne ekler ve aynı mesajları `omnitron health <app>` komutuna ve Console'un uygulama sağlığı görünümüne taşır.

- Yalnızca bağlantıyı değil, başarılı işi ve güncelliği de yoklayın. Redis, OOM hatasıyla yazmaları reddederken `PING` yanıtı verebilir; bir toplayıcı (collector), olayları alırken hiçbirini kalıcı hale getiremiyor olabilir.
- Gerekli her akışı hesaba katın. Eksik sonuçlar, bayatlamış döngüler ve okunamayan yanıtlar boş bir liste veya varsayılan bir durum üzerinden sağlıklı hale gelmemelidir.
- Eski bir sağlık yapısını uyarlarken işçinin başarısızlık kararını koruyun. Uyarlayıcı nedeni belirleyemediği için durumu yükseltmeyin.
- Hata ve kurtarma geçişlerini Titan'ın yapılandırılmış günlükçüsü ile günlüğe kaydedin. Kaynak kimliğini ve kanıtları ekleyin, değişmeyen sağlıklı yoklamaları bastırın ve gizli bilgilerden ve ham istek yüklerinden kaçının.
- Sağlığı yalnızca gerekli iş başarıyla tamamlandıktan sonra geri yükleyin. Bir kaynağı yeniden bağlamak bir veri penceresini birkaç dakika boyunca eksik bırakabilir; pencere kullanılabilir olana kadar bu açıklamayı koruyun. Hata kanıtlarını silmeyin veya eksik veri uydurmayın.

Zaten tamamlanmış alan denetimlerini yoklamaları tekrarlamadan (ve tolere edilen kritik olmayan hataları koruyarak) tek bir `AppHealthAnswer` içinde toplamak için `@omnitron-dev/omnitron/health` tarafından dışa aktarılan `aggregateAppHealth(checks, { running, nonCritical })` işlevini kullanın.

Başlangıç sırasında Omnitron daemon çalışma zamanını dahil etmeden gerekli PostgreSQL tablolarını, sütunlarını ve yabancı anahtarlarını doğrulamak için `@omnitron-dev/omnitron/readiness` üzerinden (`@omnitron-dev/titan-database/readiness` tarafından yeniden dışa aktarılan) bağımsız şema denetleyicisini içe aktarın:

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

## Bakım süreçlerini aynı sağlık sözleşmesiyle denetleyin {#supervise-maintenance-with-the-same-health-contract}

Bağımsız bir yaşam döngüsü gerektiğinde altyapı bakımını bir ekosistem uygulaması olarak tanımlayın. Çalışma aralıkları, çakışmaları önleme ve kapatma işlemleri için Titan Scheduler'ı kullanın. CLI ve Console'un aynı politikayı, tamamlanan son denemeyi, bağımlılık kapasitesini ve kurtarma eylemini raporlaması için `onHealthCheck` üzerinden adlandırılmış kontroller döndürün. Tek başına bir zamanlayıcı tetiklemesi (tick), işlemin başarılı olduğunun kanıtı değildir.

Dayanıklı (durable) bir akış veri hattı için güvenli bir temizleme politikası hem bir yaş sınırını hem de her tüketici grubunun onayını (acknowledgement) gerektirir. Grup konumlarını ve bekleyen girdileri silme işlemiyle atomik olarak inceleyin; önceki bir gözlemde hesaplanan sınır artık güncelliğini yitirmiş olabilir. Gerekli günlük (journal) tüketicisi eksik olduğunda temizlemeyi reddedin. Döngü başına yapılacak işi sınırlandırın ve kaybolan bir yanıtın ardından sınırı yeniden hesaplayarak tekrar deneyin. Yeniden kullanılabilir bir bakım bileşenini varsayılan olarak gözlem moduna ayarlayın; etkin silme işlemini açık bir dağıtım politikası haline getirin.

Normal yazma işlemleri reddedildiğinde bile kapasite kurtarma mümkün olmaya devam etmelidir. Örneğin, Redis tüm yazma işlemini OOM (bellek yetersizliği) ile reddettiğinde `XADD` komutuna bağlı satır içi akış kırpma işlemi bellek boşaltamaz. Bağımsız temizlemeyi bu gerçek arıza altında ve ayrıca bekleyen girdiler, okunmamış birikmiş kayıtlar (backlog), çoklu tüketiciler ve gözlem ile yürütme arasında tüketici oluşturulması senaryolarında test edin. Bir kapasite göstergesi, yazma bütçesini okumalı ve anlamlı iş yeniden başlayana kadar hatayı korumalıdır.

Her başarılı yoklamayı (poll) değil, durum geçişlerini ve sınırlandırılmış iş özetlerini günlüğe kaydedin. Yalnızca gözlem modunu ve engellenmiş temizlemeyi, verinin neden tutulduğu bilgisiyle birlikte bozulmuş hazırlık (degraded readiness) olarak gösterin. Operasyonel politikanın değiştirilmesinin bir deneyin kayıtlı implementasyonunu değiştirmemesi gerektiğinde, bakımı değişmez (immutable) uygulama yapıtlarından ayrı tutun. Üreticinin kendi saklama (retention) sınırlarını da belgeleyin; bir bakım koruması, tüm veri hattının sunduğundan daha güçlü garantiler vaat edemez.

## Taşımadan bağımsız tek bir sözleşme {#one-transport-independent-contract}

`@omnitron-dev/omnitron/diagnostics` modülünden veya bağımsız bir Titan uygulamasında `@omnitron-dev/titan/diagnostics` modülünden içe aktarın.

- `DiagnosticFinding`: kararlı `id`, önem derecesi (severity), başlık, kanıt (evidence) ve isteğe bağlı çözüm önerisi (remedy).
- `DiagnosticEvent`: bir bulguya ek olarak `eventId`, zaman damgası, kaynak, oluşturuldu/çözüldü (raised/resolved) durumu ve isteğe bağlı korelasyon/kaynak tanımlayıcıları.
- `DiagnosticSink.deliver(event)`: kuyruğa alındı/yinelenen (queued/duplicate) alındısı döndürür veya reddeder.
- `describeError`: `AggregateError` ve veritabanı sürücü kodları dahil olmak üzere sınırlandırılmış, döngüye karşı güvenli iç içe neden (cause) biçimlendirmesi. `describeError(error, 0, sensitiveValues)` ayrıca mesajları veya iç içe nedenleri kırpmadan önce sağlanan kimlik bilgisi değerlerini sansürler; bir alt süreç hatası konumsal argüman olarak kimlik bilgileri içerebildiğinde bunu kullanın.
- `sanitizeDiagnostic`: teslimattan önce sözleşmeyi doğrular, alanları izin listesine göre filtreler, yaygın kimlik bilgisi biçimlerini sansürler ve metni/kanıtı sınırlandırır.

Yalnızca operasyonel olguları gönderin. Kimlik bilgisi sansürlemesi bir savunma katmanıdır; istek gövdelerini, kişisel verileri, SQL sabitlerini (literals) veya keyfi üst verileri (metadata) dahil etmek için bir izin değildir. Ham yığın izleri (raw stacks), başlıklar ve yük (payload) nesneleri bağdaştırıcı tarafından iletilmez.

## İsteğe bağlı Titan bildirim bağdaştırıcısı {#optional-titan-notification-adapter}

Mesajlaşma uygulamasına özgü entegrasyonlar bilinçli olarak ayrı tutulur. Evrensel köprü, yapılandırılmış bir `titan-notifications` taşımasını, onun kuyruğunu, yeniden deneme politikasını ve DLQ'sunu (Dead Letter Queue) kullanır. Rekabet eden yeni bir teslimat motoru oluşturmaz ve açıkça bağlanıp çağrılana kadar hiçbir şey göndermez.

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

Yayınlamadan önce bir tüketici kaydedin. Mesajlar `operational.diagnostic` türünü ve `schemaVersion: 1` üst verisini kullanır. Varsayılan kanal `diagnostics.operational` şeklindedir; kritik/hata olayları acil/yüksek öncelik ister. Tekilleştirme (deduplication), 24 saatlik bir taşıma penceresi içinde olay kimliğini ve durum geçişini kullanır. Yeniden denemelerde aynı kimliği yeniden kullanın. Bu pencerenin dışındaki teslimatlar yinelenebilir ve alıcılar idempotent (eşgüçlü) kalmalıdır. Kuyruğa alındı alındısı yalnızca aracıyı (broker) onaylar. Sonraki teslimatı tüketici onayı, yeniden denemeler ve DLQ yönetimi belirler; uçtan uca tam olarak bir kez (exactly-once) teslimat garantisi verilmez.

`DiagnosticDeliveryError`, tüketici bulunmadığı veya onaylanmamış bir yayın olduğu anlamına gelir. Başarısız olan bir akış, diğer akışlar kabul etmiş olsa bile tüm dağıtımı (fan-out) reddeder. Aynı olay kimliğiyle yeniden deneyin: onaylanmış akışlar yeniden denemeyi tekilleştirirken başarısız olan akışlar kabul edebilir. Redis hataları ve geçersiz onaylar hiçbir zaman yinelenen olarak sayılmaz. Taşıma nedenleri, yayınla birlikte başarısız olan bir hata gözlemcisi dahil olmak üzere kimlik bilgisi sansürlemesiyle korunur. Bu sayede mevcut bir dayanıklı üretici, eşleşen tüm akışlar olayı onaylayana kadar bekleyen kaydını tutabilir.

Açık tekilleştirme anahtarları, noktalama işaretlerini yüzde kodlaması (percent encoding) aracılığıyla korur. Sürüm yükseltirken, daha önce alt çizgi değişimiyle dönüştürülen anahtarlar yeni bir aracı tekilleştirme penceresi başlatır. Tüketici idempotency'si, bu dağıtım sınırını aşan yeniden denemeleri kapsamalıdır.

## Mevcut Omnitron uyarı giden kutusunu bağlayın {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)`, `monitoring.alertSink` yükünü ortak sözleşmeye dönüştürür. Bunu, uyarı alıcınız (alert sink) olarak yapılandırılan dışa açık metottan çağırın. Yeniden denemeler boyunca kararlı kimlikleri korur ve tetiklenme/çözülme (firing/resolved) olayları için ayrı kimlikler üretir.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Uyarı giden kutusu (alert outbox) şu anda kritik uyarı geçişlerini yapılandırılmış alıcılara teslim eder. Bu bağdaştırıcı tüm günlük satırlarını veya çalışma zamanı bulgularını otomatik olarak iletmez. Zaman damgası bağdaştırıcıya ulaşma zamanını kaydeder; orijinal uyarı kimliği korelasyon için kullanılabilir kalır. Mesajlaşma yönlendirmesi, kimlik bilgileri, alıcı politikası ve eskalasyon, tüketicinin ayrıca eklemesi gereken sorumluluklardır.

## Hata enjeksiyonu kontrol listesi {#failure-injection-checklist}

Reddedilen erişimi, ulaşılamayan bir veritabanını, bir geri alma (rollback) hatasını, eksik bir uyarı tüketicisini, reddedilen bir olay işleyicisini ve her geçici hatadan sonraki kurtarmayı test edin. Orijinal nedeni, sağlık durumunu ve çıkış kodunu kontrol edin; ardından yeniden denemelerin kesinleşmiş (committed) etkileri tekrarlamadığını doğrulayın. [Geçiş garantileri](migrations.md), tüm çerçeve katmanları tarafından kullanılan işlem (transaction) ve sağlama toplamı (checksum) sınırlarını açıklar.


## Depolama tükenmesi ve yürütme sahipliği {#storage-exhaustion-and-execution-ownership}

Başarısız bir arka plan durum yazma işlemi hemen gözlemlenir ve yerleşik sahip (resident owner) tarafından saklanır. İşlenmemiş bir promise reddine (unhandled promise rejection) dönüşmez. Sahip anlık görüntüleri (snapshots) bekleyen yazmaları, başarısız yazma sayısını ve mevcut kalıcılık hatasını raporlar; `execution.state-persistence` aynı bulguyu CLI ve Console sağlık durumunda kullanılabilir hale getirir. Daha sonra başarılı olacak **tam** (full) bir anlık görüntü alma veya temizleme işlemi mevcut durum dayanıklılığını kurtarabilir. O zamana kadar, sahibin durum boşaltma (flush) işlemi reddedilir ve temiz kapatma onaylanamaz.

`log-sinks` sağlık göstergesi, arka uç hedef hatalarını ve bayt boşluklarını raporlar. `execution.log-sinks` ise yerleşik sahibin eşdeğer kanıtını raporlar. Başka bir hedef dolduğunda sağlıklı günlükler (journals) kayıt almaya devam eder. Sonraki başarılı yazmalar daha önce onaylanmamış veya düşürülmüş baytları silmez ve özel taşıma hata metinleri sağlık yanıtından hariç tutulur. Geçmişe yönelik bir tamlık (completeness) iddiasında bulunmadan önce alıcı (sink) kapasitesini ve saklanan günlükleri inceleyin.

Tek başına sıfır arka uç çıkış kodu, kasıtlı bir platform kapatmasını kanıtlamaz. Sahip ortadan kalktığında, denetleyici (supervisor) durdurulmuş olarak çıkmadan önce gözlemlenen sahip PID'si ve geçerli ana makine önyüklemesiyle (boot) eşleşen bir `clean:true` alındısı gerektirir. Kirli, eksik veya bayat bir alındı, koruyucuyu (guardian) bir mutabakat (reconciliation) nedeniyle engellenmiş halde tutar; hayatta kalan uygulama süreçlerinin üzerine hiçbir zaman başka bir sahip başlatmaz. Denetleyicinin kendi durum dosyası yazılamazsa, özel durumu (private status) bu kalıcılık hatasını bellekte tutar.

Sanal `storageRoots` kullanan yönetilen ana düğümlerde (managed masters), `ControllerMetricsStorage` `1/16` rezerv eşiğinin altında PostgreSQL metrik yazmalarını erteleyerek (saklama taramalarını etkin tutarken) ve yinelenen periyodik göstergeleri (gauges) kısarak (`sampledOut` ve `droppedSamples`; bkz. [sanal ana makine rezerv koruması](./observability.md#virtual-host-reserve-protection)) ana makine rezervlerini korur. [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) tarafından desteklenen güvenilir toplu zamanlayıcılar, günlük kotasına veya yuva (slot) sınırına ulaşıldığında `StorageJournalFullError` (`reason: 'limit' | 'storage'`) hatası fırlatır; kapasite retleri boyunca hazır sürümlü rezervasyonları `declineReady` ile doğrulanmış geri çekmeye kadar korur; `recoverCommitted` metodunu (`guardStorageRecovery` / `readStorageRecovery` ve `storageRecoveryDigest` aracılığıyla isteğe bağlı münhasır alıcı oturumu atamasıyla) ve isteğe bağlı `retainCommit: true` işleme (commit) alındılarını (256 denetleyici yuvasını paylaşan `readCommitted` ve `acknowledgeStorageCommit`) sunar; ayrıca `TrustedJournal` üzerinde salt okunur `readObligation` ve `readClaim` (kanıtlı `storage-job/2` onayları için) sağlar, yeni rezervasyonlar oluşturmadan `bindStorageJob(...)` tutamacı üzerindeki `reconcile(id)` ile kesintiye uğramış gönderimleri mutabakata bağlar ve `@omnitron-dev/omnitron/storage-bootstrap` aracılığıyla adanmış güvenilir çalışanlar (workers) ekler.
