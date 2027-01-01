---
id: "tr/omnitron/diagnostics"
slug: "/tr/docs/omnitron/diagnostics"
title: "Operasyonel tanılama"
description: "Tanılama bulgularını yorumlayın, kanıtlarını izleyin ve CLI veya Console üzerinde kurtarmayı doğrulayın."
locale: "tr"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "761f281fdd0d671c"
---

# Operasyonel tanılama {#operational-diagnostics}

Bir tanılama neyin başarısız olduğunu, neyin gözlemlendiğini ve hizmeti neyin geri yükleyebileceğini belirtmelidir. Omnitron; komutlarda, çalışma zamanı sağlığında ve bildirim bağdaştırıcılarında aynı bulgu sözleşmesini kullanır. Yakalama kurtarma anlamına gelmez ve aracı kabulü bir kişinin mesajı aldığı anlamına gelmez.

`doctor` komutu, Titan'ın `metrics_samples` tablosu dahil olmak üzere dahili veritabanı şemasının tamamını denetler. Normal test tür denetimi, gerekli tablo listesinin Omnitron'un kendi tablolarının yanı sıra devralınan modül tablolarını da kapsadığını doğrular. Eksik bir metrik tablosu sağlıklı bir boş grafik değil, bir veritabanı bulgusudur.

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

`doctor --volumes-only` isteğe bağlı olarak bağlı ana makine birimlerini inceler (soket parmak izi, aygıt ve dosya sistemi kimliğine göre gruplandırır; `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` ve `infra.health-probe` işaretlerini bildirir), `--compare-volumes <file>` ise kaydedilmiş bir birim anlık görüntüsünün farkını alır (`infra.volume-comparison`).

Console'daki düğüm tanılaması, CLI ile aynı sağlık göstergelerini gösterir. `runtime-diagnostics` göstergesi çözümlenmemiş çalışma zamanı hatalarını tutar. Nedenleri, gerçekleşme sayılarını ve sonraki adımları görmek için **Kanıtlar ve kurtarma** bölümünü genişletin; günlük bağlantısı seçili düğümü korur. Düğüm değiştirmek önceki düğümün ölçümlerini hemen temizler. İletişim kutusu seçili düğüm yanıt verene kadar yükleniyor durumunu gösterir ve daha eski bir istek daha yeni bir denetimin üzerine yazamaz.

| Hata sınırı | Kanıt ve yanıt |
| --- | --- |
| Uygulama süreci | Titan operasyonel hataları sınıflandırır ve kapatmayı denetler; Omnitron süreç durumunu gözetler ve günlükleri yakalar |
| Daemon süreci | İşlenmeyen reddetmeler, yakalanmayan istisnalar ve başlatma hataları yapılandırılmış, gizlenmiş tanılamalar üretir |
| Zamanlanmış işler | Oturum temizleme, metrikler, uyarı değerlendirmesi, filo kalp atışı, günlük döndürme ve çoğaltma, başarılı bir çalıştırmaya kadar hata durumunu korur |
| Başlatma bağımlılıkları | Başarısız geçişler, eksik zamanlayıcı kaydı, telemetri, izler ve lider seçimi sağlık durumunda görünür kalır |
| Veritabanı | Sorgu reddi, iç içe nedenler, sürücü kodları, işlem/geri alma hataları ve geçiş bütünlüğü ayırt edilebilir kalır |
| Olay gözlemcileri | Eşzamansız normal ve joker karakter hataları çağırana ulaşır; bildirim yaşam döngüsü gözlemci hataları, iletilen mesajları yeniden göndermeden sağlığı düşürür |
| Uyarı iletimi | Mevcut uyarı giden kutusu bekleyen geçişleri tutar ve mevcut olmayan tüketiciler dahil iletim hatalarını kaydeder |
| Bildirim aktarımı | Tanılama bağdaştırıcısı kuyruğa alınmış, yinelenmiş, kullanılamayan tüketici ve başarısız yayım durumlarını ayırt eder |

Çalışma zamanı sağlığı, ikinci bir kalıcı olay deposu değil, bu daemon sürecinin sınırlı bir projeksiyonudur. En fazla 100 etkin tanılama kodunu tutar ve tekrarları sayar. Kalıcı kayıt daemon günlüğüdür. Çıkarılan kayıtlar kayıp projeksiyon kapsamı olarak raporlanır; yeniden başlatma günlüğü değil, sürece özgü durumu temizler. İşlenmeyen hatalar otomatik olarak kurtarılmış ilan edilmez. Periyodik işler kendi bulgularını yalnızca bir sonraki başarılı yürütmeden sonra temizler.

Acil durum stderr sınırı yerel eşzamanlı yazmalar kullanır. Dolu bir disk, kapalı bir boru veya yazılamayan bir tanımlayıcı, başka bir hatayı raporlarken işlenmeyen bir akış hatası yayıp sahibini sonlandıramaz. Başarısız yazmalar, özgün bulgu çözümlendikten sonra bile sayılarını, son hatayı ve zaman damgasını `runtime-diagnostics` sağlığında korur. Bu kayıtlar sınırlı bellekte kalır; kullanılamayan depolama, bunların kalıcı olarak kaydedilmediği anlamına gelir. Bir sonraki başarılı çıktı denemesi geçerli çıktı hatasını temizlerken hata sayısı kalır. Titan günlük kaydedici havuzu sağlığı ve kalıcı günlük defteri kendi eşzamansız hatalarını ve işleme onaylarını raporlar; bir günlük çağrısını kabul etmek kalıcılığı kanıtlamaz.

Süreç izleyicisi, Titan'ın kapatma politikasını değiştirmeden istisnaları gözlemler. Ölümcül bir istisna günlüğe kaydedilerek güvenli hale gelmez. Sağlıklı bir durum da uygulama doğruluğunu kanıtlamaz: alan sağlık denetimlerini kaydedin ve kapsamlarını izleyin. Çalışma zamanı göstergesi olmayan eski daemon'lar `doctor` içinde incelenmemiş kapsam olarak görünür.

## Başarısız bir diske sahip çalışan bir ana makine {#host-storage-health}

*Omnitron 0.4.15 sürümünden itibaren kullanılabilir.*

Bir sunucu, iki diskli bir aynanın bir tarafını kaybettikten sonra da isteklere yanıt vermeye devam edebilir. Kalan disk okuma ve yazma işlemlerine hizmet verir, ancak başka bir arıza diziyi çevrimdışı bırakabilir. Boş alan grafiği veya başarılı bir uygulama sağlık denetimi size verinin kaç kopyasının kaldığını söyleyemez.

Her Linux daemon'ı, izleme aralığında kendi çekirdek depolama envanterini okur. Yerleşik **Linux depolama performansı düştü** kuralı, doğrulanan ilk arızada kritik bir uyarı açar. Bir RAID1 aynası için aynı olayda şu üç gözlem görünebilir.

| Çekirdek gözlemi | Operatör yorumu |
| --- | --- |
| `md0`, `degraded=1` ve iki üyeden birinin senkronize olduğunu bildiriyor | Ayna yedekliliğini kaybetmiştir. |
| `nvme1`, `state=dead` bildiriyor | Linux artık bu denetleyiciyi kullanamaz. |
| `nvme1n1`, `sectors=0` bildiriyor | Ad alanı şu anda kullanılabilir kapasite sunmuyor. |

Raporlayan düğümü belirlemek için **Uyarılar** bölümünü açın. Sistem okuma erişimiyle **Depolamayı incele** sizi doğrudan o ana makinenin **Depolama** sekmesine götürür. Kimliği doğrulanmış ağ örgüsü üzerinden aynı veriler için `omnitron --json system --node <node-id>` komutunu kullanın. Bir çekirdek arızası etkilenen aygıtları tanımlar. Bir donanım teknisyeni, arızalı bir sürücüyü yuva, denetleyici veya güç kaynağı sorunlarından ayırt etmek için bu gözlemleri kullanabilir.

Tekrarlanan örnekler aynı olayı günceller. Bağlantısı kesilmiş bir düğüm, okunamayan bir aygıt veya hala yeniden oluşturulan bir ayna kurtarmayı doğrulayamaz. Daemon etkilenen aygıtların veya ilişkili aynalarının geri yüklendiğini gözlemlediğinde çözümlenmiş bir geçiş kaydeder. Kaynak daemon kritik geçişleri yapılandırılmış uyarı havuzu üzerinden iletir. Denetleyici, düğüm senkronize olduğunda olayı gösterir. Önce denetleyiciyi, ardından izlenen düğümleri güncelleyin. Eski daemon'lar donanım sağlığını raporlamadan boş alanı raporlayabilir.

## Süreç, sağlık ve başlatma önkoşulları {#process-health-and-start-prerequisites}

`stack list`, `stack status` ve Console, süreç yaşam döngüsünü uygulama sağlığından ayrı gösterir. **Çalışıyor**, beklenen süreçlerin çevrimiçi olarak gözlemlendiği anlamına gelir; alan denetimlerinin geçtiğini kanıtlamaz. **Sağlıklı**, **Sağlık uyarısı**, **Sağlıksız** ve **Sağlık bilinmiyor** bu denetimleri tanımlar. Kasıtlı olarak durdurulan bir uygulama, uydurulmuş bir yoklama hatası yerine **Çalışmıyor** sağlığına sahiptir.

Yığın ayrıntısı uygulamayı, fiziksel düğümü ve başarısız veya uyarı veren denetimleri korur. Sağlıklı bir kopya, başka bir düğümdeki gözlemlenmemiş bir kopyayı gizleyemez. Eksik ölçümler ve başarısız sahip/düğüm okumaları bilinmiyor olarak kalır. Eşzamanlı yerel yığın okuyucuları tek bir sahip gözlemini paylaşır ve bu okuma sırasında değiştirilen bir süreç önceki sürecin sağlığını devralamaz. CLI ve Console, `@omnitron-dev/omnitron/stack-reading` içindeki `stackHealthReading` ve `healthLabel` aracılığıyla aynı okumayı kullanır.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Başlatma önkoşulları** (`stack diagnose`) ayrı, salt okunur bir ön denetimdir: başlatmanın ne gerektireceğini veya neyi değiştireceğini açıklar. Uygulamaları başlatmaz ve gelecekteki bir başlatmanın sağlığını belirleyemez.

## Yığın altyapı sahipliği {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` ve Console'un yığın tanılaması, çıkarımlanan hizmetleri denetlemeden önce sağlama yetkisini inceler. `controller` ve `external` altyapı sahipliği için **Altyapı sahipliği** sağlama/geçişlerin kime ait olduğunu açıklar ve uç nokta erişilebilirliği, kimlik bilgileri ve şema gerçekten denetlenene kadar **Uygulama bağlantıları** **bilinmiyor** olarak kalır. Düğüm, bu okumayı yeşile çevirmek için yedek veritabanları veya kapsayıcılar oluşturmaz. Çakışan altyapı bildirimleri veya eksik bir denetleyici kaynak bağlaması, bir yapılandırma nedeniyle tanılamayı engeller. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

## RPC bağlantısı ve replikasyon {#rpc-connection-and-replication}

`omnitron node check <id>` komutunu çalıştırın veya **Nodes → Diagnostics** ekranını açın. Her ikisi de aynı bağlantı okumasını kullanır. Çalışan bir uygulama, SSH ile erişilebilen bir makine ve kimliği doğrulanmış çalışan bir RPC oturumu birbirinden ayrı gözlemlerdir.

Stack ve release görünümleri **Inventory observed** veya **Inventory unavailable** durumunu bildirir. İkincisi, denetleyicinin uygulama sahipliğini okuyamadığı anlamına gelir; sunucunun veya aktarım katmanının çevrimdışı olduğunu kanıtlamaz. Topoloji o düğümü **unknown** olarak korur ve `stack status` envanterini **unobserved** olarak bildirir. Bağlantı hatasını kullanılamayan bir süreç sahibinden ayırt etmek için düğüm tanılamasını kullanın; uygulama envanteri kullanılamıyorken bile replikasyon etkin kalabilir.

| Gözlem | Anlamı ve sonraki adım |
| --- | --- |
| Doğrudan / SSH üzerinden bağlı | Yakın zamanlı RPC heartbeat sinyali ve doğrulanmış bir servis kimlik bilgisi; replikasyonu ayrıca kontrol edin |
| Açılıyor / kimlik doğrulanıyor | Bağlantı kurulumu devam ediyor |
| Bağlantı kesildi / yeniden deneniyor | Aktarım hatasını, temizleme hatasını, sonraki yeniden deneme zamanını ve deneme sayısını inceleyin |
| Bayat heartbeat | Güncel erişilebilirlik bilinmiyor; eski bir başarılı ping güncel sağlık durumunu göstermez |
| Yetişmeye çalışıyor | İletim etkin, ancak bekleyen en eski kayıt en az 60 saniyelik |
| İletim etkin, yaş bilgisi kullanılamıyor | Daha eski bir düğüm onayları bildiriyor ancak kuyruk yaşını kanıtlayamıyor; gecikmeyi doğrulamak için düğümü yükseltin |
| Replikasyon geride | Kayıtlar bekliyor ve 60 saniyedir hiçbir onay ulaşmadı |
| Replikasyon başarısız oluyor | Bildirilen okuma, alım (ingestion) veya onay hatasını inceleyin; kuyruktaki kayıtlar beklemeye devam eder |
| Replikasyon bilinmiyor | Yakın zamanlı kimliği doğrulanmış bir bağlantı veya güncel bir replikasyon okuması mevcut değil |

Master normalde her 15 saniyede bir veri çeker. **In sync** boş bir kuyruk anlamına gelir. **Keeping up** ise hem yakın zamanlı bir onay hem de 60 saniyenin altında bekleyen en eski kaydı gerektirir. Tek başına taze bir onay bunu kanıtlayamaz: büyük ve eski bir birikim hâlâ yetişmeye çalışıyor olabilir. Kuyruk yaşı kanıtı olmayan daha eski düğümler yeşil bir eşzamanlama durumu yerine **delivery active, queue age unavailable** durumunu gösterir. Tanılama ayrıntısı, `oldestPendingAgeMs`, saat sapmasını önlemek için düğüm-yerel `lastSyncAgeMs` ve boşta kalma süresi dahil 60 saniyelik kayan pencere üzerindeki `deliveryRatePerSecond` değerlerini içerir. Yalnızca yeni onaylanan satırlar hesaba katılır; yinelenen onaylar ilerlemeyi yenilemez. Veritabanı okuma hataları hiçbir zaman boş kuyruk olarak değil, kullanılamıyor şeklinde yansıtılır. Slave düğümün eski `connected` alanı isteğe bağlı push kanalını temsil eder ve master güdümlü replikasyon için kanıt değildir. Başarısız bir durum isteği, nedeni ile birlikte **unavailable** olarak gösterilir.

İsteğe bağlı telemetri rölesinin, CLI ve Console tarafından `@omnitron-dev/omnitron/relay-reading` içindeki `relayReading(data)` aracılığıyla özdeş biçimde yorumlanan kendi açık gözlemi vardır. Yerel bir veritabanı toplayıcısı kullanan bir denetleyici, uzak bir aktarım gerektirmeden **local database** bildirir. Durdurulmuş bir röle, eksik hedef, aktarım hatası veya düşürülen kayıtlar görünür kalır. Worker'lar logları ve metrikleri için dayanıklı replikasyon giden kutusunu (outbox) kullandıklarından **not applicable** bildirirler; bunun onay kanıtını yukarıdan inceleyin. Bu açık bir düğüm yanıtıdır; hiçbir zaman eksik bir servis hatasından yapılan bir çıkarım değildir. Bu sözleşmeye sahip olmayan eski düğümler, başarısız kimlik doğrulama ve başarısız okumalar uydurma sıfır-kayıp sayaçları olmadan bir nedenle birlikte **unavailable** olarak kalır.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron bağlantı kesilmesi olayları ve heartbeat hataları, 5 saniyeden 2 dakikaya kadar artan bekleme süresiyle (backoff) yeniden bağlanmayı tetikler. Eş (peer) ve SSH tünel temizliği birbirinden bağımsız çalışır ve toplam beş saniyelik bir süre sınırına sahiptir; böylece takılı kalan bir kapatma işlemi yeniden denemeleri devre dışı bırakamaz. Yerine geçen yeni bağlantı tekrar kimlik doğrulaması yapar. `authenticated` yalnızca ilgili eş servis kimlik bilgisini kabul ettikten sonra `true` olur ve bağlantı kesildiğinde sıfırlanır. Eski eşten gelen yanıtlar durumunun üzerine yazamaz veya yeni işi onaylayamaz. RPC işlemleri örtük olarak yeniden yürütülmez; yalnızca açıkça yeniden denenebilir, idempotent işlemler yeniden denemeye dahil edilir.

`OmnitronNodes.getMeshStatus()` çıktısı `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` ve `lastPullAt` alanlarını içerir. Bu zaman damgaları yoklamalar arasındaki garantileri değil, gözlemleri tanımlar. Console açık bir tanılama iletişim kutusunu her beş saniyede bir yeniler; gizli veya meşgul olduğunda istekleri duraklatır.

## Klasik servisler ve tamamlanan iş {#classic-services-and-completed-work}

`script` üzerinden başlatılan uygulamalar ecosystem girdilerinde `readiness` tanımlarlar. Bu tanım olmadan `readiness_not_configured` ile `degraded` durumunda kalırlar: tek başına `online` olmak hazır olma durumunu kanıtlamaz. Yerel (native) bootstrap uygulamaları `hooks.onHealthCheck` kullanır; isteğe bağlı HTTP yoklamaları bu kararı destekleyebilir.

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

Bir HTTP yoklaması beklenen durum kodunu (varsayılan olarak 200) gerektirir, yönlendirmeleri reddeder ve isteğe bağlı olarak üst düzey JSON alanlarını birebir eşleştirir. Bu, tüm iş operasyonlarını değil, bildirilen bir sözleşmeyi denetler. Bir ön yüz için `expect` olmadan `/` kullanın; bir servis için alan adı (domain) alanlarını kullanın. Yanıtlar 64 KiB ile sınırlandırılmıştır; tanılamalar hiçbir zaman yanıt gövdelerini veya URL sorgu dizelerini içermez. URL kimlik bilgileri reddedilir.

Klasik bir arka plan worker'ı için bir `heartbeat` yoklaması tanımlayın:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Raporlamayı bu işten bağımsız bir zamanlayıcı üzerinde değil, **gerçekten tamamlanan işin ardından** yapın:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Hatalar, adlandırılmış başarısız denetimler ve bir kurtarma ipucu ile `unhealthy` yayınlamalıdır. İlk `degraded` raporu ilk döngünün hâlâ beklemekte olduğunu açıklayabilir. Her yazma işlemini `await` ile bekleyin; yardımcı işlev mode-0600 izinli bir dosyayı atomik olarak değiştirir. Rapor yolu yapılandırılmadığında supervisor dışında hiçbir işlem yapmaz (no-op). Otomatik bir sağlıklı heartbeat yoktur. Güncellik sınırını gerçek iş süresini ve normal boşta kalma aralığını kapsayacak şekilde ayarlayın; eksik, bayat, bozuk biçimli veya gelecek tarihli bir rapor hazır olma denetimini başarısız kılar.

Omnitron her klasik başlatmaya `OMNITRON_HEALTH_FILE` (uygulamanın `cwd` dizinine göre çözümlenir) ve yeni bir `OMNITRON_RUN_ID` aktarır. Sarmalayıcı betikler bu değişkenleri devralmalıdır. Önceki bir başlatmadan kalan raporlar reddedilir. Diğer diller de aynı UTF-8 JSON sözleşmesini atomik olarak yayınlayabilir:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp`, tamamlanma anındaki milisaniye cinsinden Unix zamanıdır; bu örneği değil gerçek zamanı kullanın. Raporlar 1–32 arası adlandırılmış denetim ve en fazla 64 KiB kabul eder. Sembolik bağlantılar ve özel dosyalar reddedilir. Genel bir başarısızlık, geçen denetimlerle gizlenemez. Bootstrap worker'ları heartbeat dosyaları yerine Titan'ın sağlık kancasını kullanır.

Ölçümler sağlık okuyucuları tarafından talep odaklı olarak tetiklenir. Eşzamanlı okumalar tek bir yoklamayı paylaşır; sonuçlar `intervalMs` (varsayılan 5 saniye) boyunca önbelleğe alınır. Değişen bir yapılandırma veya yeniden başlatma bu önbelleği geçersiz kılar. Durum geçişleri `application.readiness.changed` daemon log olayları üretir. CLI `health`, tanımlı `health-check` yoklamaları ve Console bu aynı ölçümleri kullanır. Bir heartbeat tanımı ekledikten sonra kanal değişkenlerini alması için ilgili worker'ı yeniden başlatın.

### Değişmez (immutable) sürümler {#immutable-releases}

Bir operatör, kurulu bir sürümü düzenlemeden HTTP hazır olma denetimi ekleyebilir. Düğümün `~/.omnitron/config.json` dosyasında `applicationReadiness`, tam nitelikli uygulama adlarını aynı yoklama sözleşmesiyle eşler. Örneğin:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Bu alanı mevcut daemon yapılandırmasıyla birleştirin; diğer ayarların üzerine yazmayın. Kontrollü bir daemon yeniden başlatması bunu etkinleştirir. Joker karakterler ve heartbeat enjeksiyonu reddedilir. Bu, uygulamanın kendi hazır olma tanımı olmadığında kullanılan bir geri dönüş mekanizmasıdır; uygulama tarafından tanımlanan sözleşme her zaman önceliklidir. Yerel alan (domain) sağlığı her zaman korunur. Yeni bir uygulama sürümü kendi sözleşmesini tanımlamalıdır; böylece bu operatör geri dönüş ayarı normal dağıtım sırasında kaldırılabilir.

## Konteyner durumu ve stack amacı {#container-state-and-stack-intent}

Docker göstergesi Docker'ı ve yerel stack kayıt defterini okur. Etkin veya çalışan bir yerel stack'in konteynerleri zorunludur: eksik veya durdurulmuş konteynerler sağlık denetiminden kalır. Sağlıksız veya başlatılmakta olan sağlık denetimleri görünür kalır. Bilinen ve devre dışı bırakılmış bir yerel stack'in temiz biçimde durdurulmuş konteyneri kasıtlı olarak etkin değil biçiminde bildirilir; eski başarısız sağlık denetimi güncel bir hata olarak ele alınmaz. Bu işlem hiçbir zaman konteyner başlatmaz, silmez veya yeniden oluşturmaz. Etkin stack'inin **güncel uzlaştırıcı envanterinde** yer almayan durdurulmuş bir konteyner kullanımdan kaldırılmış (retired) olarak bildirilir. Tek başına eşleşen bir stack adı kullanımdan kaldırılmayı kanıtlayamaz. Hâlâ çalışan kullanımdan kaldırılmış bir konteyner uyarı olarak kalır ve eksik zorunlu konteynerler yine başarısız sayılır.

Bilinmeyen sahiplik bir uyarıdır; bir konteynerin gereksiz olduğunun kanıtı değildir. Yüklenmemiş yapılandırma, kayıtlı olmayan stack'ler ve başarısız istenen durum okumaları açıkça belirtilmeye devam eder. Amacı değiştirmeden önce proje yapılandırmasını, stack başlangıcını ve konteyner loglarını inceleyin. Önbelleğe alınmış bir uzlaştırıcı durumu hazır olduğunu iddia etse bile Docker'ın erişilemez olması göstergeyi başarısız kılar. Eşzamanlı tüm hata nedenleri korunur.

## Alan (domain) hazır olma durumu {#domain-readiness}

Süreç durumu ve hazır olma durumu farklı soruları yanıtlar. `online`, gözetim altındaki sürecin çalışmakta olduğu anlamına gelir. Çalışan bir olay döngüsüne sahip bir worker yine de veriyi kalıcı kılamıyor veya iş operasyonunu tamamlayamıyor olabilir.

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

Başarısız olan bağımlılığı veya akışı adlandırın. Kararlı hata kodunu, gözlemlenen koşulu, servis üzerindeki etkiyi ve sonraki yararlı denetimi ekleyin. Bunları `checks[].message` içinde döndürün; özel bir `details` nesnesi tanılama denetimi olarak iletilmez. Daemon uygulama/süreç adlarını ön ek olarak ekler ve aynı mesajları `omnitron health <app>` komutuna ve Console'un uygulama sağlığı görünümüne taşır.

- Yalnızca bağlantıyı değil, başarılı işi ve güncelliği yoklayın. Redis, OOM hatasıyla yazmaları reddederken `PING` komutuna yanıt verebilir; bir toplayıcı hiçbirini kalıcı kılmadan olayları alabilir.
- Gerekli her akışı hesaba katın. Eksik sonuçlar, bayat döngüler ve okunamayan yanıtlar boş bir liste veya varsayılan bir durum üzerinden sağlıklı görünmemelidir.
- Daha eski bir sağlık yapısını uyarlarken worker'ın başarısızlık kararını koruyun. Uyarlayıcı nedeni belirleyemediği için durumu iyileştirilmiş gibi yükseltmeyin.
- Hata ve kurtarma geçişlerini Titan'ın yapılandırılmış günlükleyicisi ile kaydedin. Kaynak kimliğini ve kanıtını dahil edin, değişmeyen sağlıklı yoklamaları bastırın; gizli bilgilerden ve ham istek yüklerinden kaçının.
- Sağlık durumunu yalnızca gerekli iş başarıyla tamamlandıktan sonra eski haline getirin. Bir kaynağı yeniden bağlamak veri penceresini birkaç dakika boyunca eksik bırakabilir; pencere kullanılabilir olana kadar bu açıklamayı koruyun. Hata kanıtlarını silmeyin veya eksik veri uydurmayın.

Zaten tamamlanmış alan denetimlerini yoklamaları tekrarlamadan tek bir `AppHealthAnswer` içinde toplamak için (tolere edilen kritik olmayan hataları koruyarak) `@omnitron-dev/omnitron/health` tarafından dışa aktarılan `aggregateAppHealth(checks, { running, nonCritical })` işlevini kullanın.

Omnitron daemon çalışma zamanını dahil etmeden başlangıç sırasında gerekli PostgreSQL tablolarını, sütunlarını ve yabancı anahtarlarını doğrulamak için `@omnitron-dev/omnitron/readiness` modülünden (`@omnitron-dev/titan-database/readiness` üzerinden yeniden dışa aktarılır) bağımsız şema denetleyicisini içe aktarın:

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

Kayıtlı deneyler için tanılama uyarlayıcılarını değişmez worker yapılarının dışına yerleştirin. Sabitlenmiş yapıları etkinleştirmeden önce ve sonra doğrulayın ve yalnızca etkilenen worker'ı yeniden başlatın. Operasyonel kurtarma, mevcut bir deney kimliği altında sessizce yeni bir uygulama oluşturmamalıdır.

## Bakımı aynı sağlık sözleşmesiyle denetleyin {#supervise-maintenance-with-the-same-health-contract}

Bağımsız bir yaşam döngüsüne ihtiyaç duyduğunda altyapı bakımını bir ekosistem uygulaması olarak tanımlayın. Zaman aralıkları, çakışma önleme ve kapatma işlemleri için Titan Scheduler kullanın. CLI ve Console'un aynı politikayı, tamamlanan son denemeyi, bağımlılık kapasitesini ve kurtarma eylemini raporlaması için `onHealthCheck` üzerinden adlandırılmış kontroller döndürün. Tek başına bir zamanlayıcı tetiklemesi, işleminin başarılı olduğunun kanıtı değildir.

Dayanıklı bir akış (stream) veri hattı için güvenli bir temizleme politikası, hem bir yaş sınırına hem de her tüketici grubunun onayına (acknowledgement) ihtiyaç duyar. Grup konumlarını ve bekleyen girdileri silme işlemiyle atomik olarak inceleyin; önceki bir gözlemle hesaplanan bir sınır artık bayatlamış olabilir. Gerekli günlük (journal) tüketicisi eksik olduğunda temizlemeyi reddedin. Döngü başına düşen işi sınırlandırın ve kaybolan bir yanıtın ardından sınırı yeniden hesaplayarak tekrar deneyin. Yeniden kullanılabilir bir bakım bileşenini varsayılan olarak gözlem moduna ayarlayın; aktif silmeyi açık bir dağıtım politikası haline getirin.

Normal yazma işlemleri reddedildiğinde bile kapasite kurtarma mümkün olmaya devam etmelidir. Örneğin, Redis tüm yazma işlemini OOM (yetersiz bellek) hatasıyla reddettiğinde `XADD` komutuna bağlı satır içi akış kırpma işlemi bellek boşaltamaz. Bağımsız temizlemeyi bu gerçek arıza altında olduğu kadar bekleyen girdiler, okunmamış birikim (backlog), birden fazla tüketici ve gözlem ile yürütme arasında tüketici oluşturulması durumları altında da test edin. Bir kapasite göstergesi, yazma bütçesini okumalı ve faydalı iş yeniden başlayana kadar hatayı korumalıdır.

Her başarılı yoklamayı değil, durum geçişlerini ve sınırlandırılmış iş özetlerini günlüğe kaydedin. Yalnızca gözlem modunu ve engellenen temizlemeyi, verinin tutulma nedeni ile birlikte düşürülmüş hazırlık (degraded readiness) durumu olarak gösterin. Operasyonel politikanın değiştirilmesinin bir deneyin kayıtlı uygulamasını değiştirmemesi gerektiğinde, bakımı değişmez uygulama yapıtlarından (artifacts) ayrı tutun. Üreticinin kendi saklama sınırlarını da belgeleyin; bir bakım koruması tüm veri hattından daha güçlü garantiler vaat edemez.

## Aktarım bağımsız tek bir sözleşme {#one-transport-independent-contract}

`@omnitron-dev/omnitron/diagnostics` üzerinden veya bağımsız bir Titan uygulamasında `@omnitron-dev/titan/diagnostics` üzerinden içe aktarın.

- `DiagnosticFinding`: kararlı `id`, önem derecesi, başlık, kanıt ve isteğe bağlı çözüm önerisi.
- `DiagnosticEvent`: bir bulguya ek olarak `eventId`, zaman damgası, kaynak, oluşturuldu/çözüldü (raised/resolved) durumu ve isteğe bağlı korelasyon/kaynak tanımlayıcıları.
- `DiagnosticSink.deliver(event)`: kuyruğa alındı/yinelenen (queued/duplicate) alındısı döndürür veya reddeder.
- `describeError`: `AggregateError` ve veritabanı sürücü kodlarını da içeren sınırlandırılmış, döngüye karşı güvenli iç içe neden biçimlendirmesi. `describeError(error, 0, sensitiveValues)` ayrıca mesajları veya iç içe nedenleri kısaltmadan önce sağlanan kimlik bilgisi değerlerini sansürler; bir alt süreç hatası kimlik bilgilerini konumsal argümanlar olarak içerebiliyorsa bunu kullanın.
- `sanitizeDiagnostic`: teslimattan önce sözleşmeyi doğrular, alanları izin listesine (allowlist) göre süzer, yaygın kimlik bilgisi biçimlerini sansürler ve metin/kanıt boyutunu sınırlandırır.

Yalnızca operasyonel gerçekleri gönderin. Kimlik bilgisi sansürlemesi bir savunma mekanizmasıdır; istek gövdelerini, kişisel verileri, SQL değişmezlerini veya rastgele üst verileri dahil etmek için bir izin değildir. Ham yığın izleri (stack trace), başlıklar ve yük (payload) nesneleri bağdaştırıcı tarafından iletilmez.

## İsteğe bağlı Titan bildirim bağdaştırıcısı {#optional-titan-notification-adapter}

Mesajlaşma araçlarına özgü entegrasyonlar bilinçli olarak ayrı tutulmuştur. Evrensel köprü, yapılandırılmış bir `titan-notifications` aktarımını, kuyruğunu, yeniden deneme politikasını ve DLQ'sunu kullanır. Rekabet eden yeni bir teslimat motoru oluşturmaz ve açıkça bağlanıp çağrılana kadar hiçbir şey göndermez.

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

Yayınlamadan önce bir tüketici kaydedin. Mesajlar `operational.diagnostic` türünü ve `schemaVersion: 1` üst verisini kullanır. Varsayılan kanal `diagnostics.operational`'dır; kritik/hata olayları acil/yüksek öncelik talep eder. Tekilleştirme (deduplication), 24 saatlik bir aktarım penceresiyle olay kimliğini ve durum geçişini kullanır. Yeniden denemeler boyunca aynı kimliği yeniden kullanın. Bu pencerenin dışındaki teslimatlar yinelenebilir ve alıcılar eşgüçlü (idempotent) kalmalıdır. Kuyruğa alındı alındısı yalnızca aracıyı (broker) onaylar. Sonraki teslimatı tüketici onayı, yeniden denemeler ve DLQ yönetimi belirler; uçtan uca tam olarak bir kez (exactly-once) teslimat garantisi verilmez.

`DiagnosticDeliveryError`, tüketici bulunmadığı veya yayının onaylanmadığı anlamına gelir. Başarısız olan bir akış, diğer akışlar kabul etmiş olsa bile tüm dağıtımı (fan-out) reddeder. Aynı olay kimliğiyle yeniden deneyin: onaylanmış akışlar yeniden denemeyi tekilleştirirken, başarısız akışlar kabul edebilir. Redis arızaları ve geçersiz onaylar hiçbir zaman yinelenen olarak sayılmaz. Aktarım nedenleri, yayınlamayla birlikte başarısız olan bir hata gözlemcisi de dahil olmak üzere kimlik bilgisi sansürlemesiyle korunur. Bu, mevcut bir dayanıklı üreticinin, eşleşen tüm akışlar olayı onaylayana kadar bekleyen kaydını tutmasına olanak tanır.

Açık tekilleştirme anahtarları, yüzde kodlaması (percent encoding) aracılığıyla noktalama işaretlerini korur. Yükseltme yapılırken, daha önce alt çizgi değişimiyle değiştirilmiş anahtarlar yeni bir aracı tekilleştirme penceresi başlatır. Tüketici eşgüçlülüğü, bu dağıtım sınırını aşan yeniden denemeleri kapsamalıdır.

## Mevcut Omnitron uyarı giden kutusunu bağlayın {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)`, `monitoring.alertSink` yükünü paylaşılan sözleşmeye dönüştürür. Bunu, uyarı hedefi (alert sink) olarak yapılandırılmış dışa açık yöntemden çağırın. Yeniden denemeler boyunca kararlı kimlikleri korur ve ayrı tetiklenen/çözülen (firing/resolved) olay kimlikleri üretir.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Uyarı giden kutusu şu anda kritik uyarı geçişlerini yapılandırılmış hedeflere teslim eder. Bu bağdaştırıcı tüm günlük satırlarını veya çalışma zamanı bulgularını otomatik olarak iletmez. Zaman damgası bağdaştırıcıya ulaştığı anı kaydeder; orijinal uyarı kimliği korelasyon için kullanılabilir durumda kalır. Mesajlaşma yönlendirmesi, kimlik bilgileri, alıcı politikası ve üst birime aktarma (escalation), ayrı olarak eklenmesi gereken tüketici sorumluluklarıdır.

## Hata enjeksiyonu kontrol listesi {#failure-injection-checklist}

Reddedilen erişimi, ulaşılamayan bir veritabanını, geri alma (rollback) hatasını, eksik bir uyarı tüketicisini, reddedilen bir olay işleyicisini ve her geçici arızadan sonraki kurtarmayı test edin. Orijinal nedeni, sağlık durumunu ve çıkış kodunu kontrol edin; ardından yeniden denemelerin kesinleşmiş (committed) etkileri tekrarlamadığını doğrulayın. [Geçiş garantileri](migrations.md), tüm çerçeve katmanları tarafından kullanılan işlem (transaction) ve sağlama toplamı (checksum) sınırlarını açıklar.


## Depolama tükenmesi ve yürütme sahipliği {#storage-exhaustion-and-execution-ownership}

Başarısız bir arka plan durum yazma işlemi anında gözlemlenir ve yerleşik sahip (resident owner) tarafından tutulur. İşlenmeyen bir promise reddine (unhandled promise rejection) dönüşmez. Sahip anlık görüntüleri bekleyen yazma işlemlerini, başarısız yazma sayısını ve mevcut kalıcılık hatasını raporlar; `execution.state-persistence` aynı bulguyu CLI ve Console sağlık durumunda da kullanılabilir hale getirir. Daha sonraki başarılı bir **tam** anlık görüntü veya temizleme işlemi mevcut durum dayanıklılığını kurtarabilir. O zamana kadar, sahibin durum boşaltması (state flush) reddedilir ve temiz kapatma onaylanamaz.

`log-sinks` sağlık göstergesi arka uç hedef arızalarını ve bayt boşluklarını raporlar. `execution.log-sinks` ise yerleşik sahibin eşdeğer kanıtlarını raporlar. Başka bir hedef dolduğunda sağlıklı günlükler kayıt almaya devam eder. Daha sonraki başarılı yazma işlemleri önceki onaylanmamış veya düşürülmüş baytları silmez ve özel aktarım hata metni sağlık yanıtının dışında tutulur. Geçmişe yönelik bir eksiksizlik iddiasında bulunmadan önce hedef kapasitesini ve tutulan günlükleri inceleyin.

Tek başına sıfır olan bir arka uç çıkış kodu, kasıtlı bir platform kapatmasını kanıtlamaz. Sahip gittiğinde, denetleyici (supervisor) durduruldu olarak çıkmadan önce gözlemlediği sahip PID'si ve geçerli ana bilgisayar önyüklemesiyle (host boot) eşleşen bir `clean:true` alındısı gerektirir. Kirli, eksik veya bayat bir alındı, koruyucuyu (guardian) bir mutabakat nedeni ile engellenmiş durumda tutar; hayatta kalan uygulama süreçlerinin üzerine asla başka bir sahip başlatmaz. Denetleyicinin kendi durum dosyası yazılamazsa, özel durumu bu kalıcılık hatasını bellekte tutar.
