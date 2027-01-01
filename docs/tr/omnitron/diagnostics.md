---
id: "tr/omnitron/diagnostics"
slug: "/tr/docs/omnitron/diagnostics"
title: "Operasyonel tanılama"
description: "Bir tanılama bulgusunu yorumlayın, kanıtlarını izleyin ve kurtarma işlemini CLI veya Console üzerinden doğrulayın."
locale: "tr"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "2a04a832d9f9ddf6"
---

# Operasyonel tanılama {#operational-diagnostics}

Bir tanılama; neyin başarısız olduğunu, neyin gözlemlendiğini ve hizmeti neyin geri yükleyebileceğini belirtmelidir. Omnitron; komutlarda, çalışma zamanı sağlığında ve bildirim bağdaştırıcılarında aynı bulgu sözleşmesini kullanır. Yakalama, kurtarma anlamına gelmez ve aracı kabulü bir kişinin mesajı aldığı anlamına gelmez.

`doctor`, Titan’ın `metrics_samples` tablosu da dahil olmak üzere tüm dahili veritabanı şemasını denetler. Normal test tür denetimi (typecheck), gerekli tablo listesinin Omnitron’un kendi tablolarının yanı sıra devralınan modül tablolarını da kapsadığını doğrular. Eksik bir metrik tablosu, sağlıklı ve boş bir grafik değil, bir veritabanı bulgusudur.

## Bir hatayı araştırma {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only`, bağlı ana bilgisayar birimlerini isteğe bağlı olarak inceler (soket parmak izi, aygıt ve dosya sistemi kimliğine göre gruplandırır; `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` ve `infra.health-probe` bulgularını işaretler), `--compare-volumes <file>` ise kaydedilmiş bir birim anlık görüntüsü ile farkları karşılaştırır (`infra.volume-comparison`).

Console'un düğüm tanılaması, CLI ile aynı sağlık göstergelerini gösterir. `runtime-diagnostics` göstergesi, çözülmemiş çalışma zamanı hatalarını tutar. Nedenleri, oluşma sayılarını ve sonraki adımları görmek için **Kanıtlar ve kurtarma** bölümünü genişletin; günlük bağlantısı seçili düğümü korur. Düğümleri değiştirmek önceki düğümün okumalarını hemen temizler. İletişim kutusu, seçili düğüm yanıt verene kadar yükleme durumunu gösterir ve daha eski bir istek daha yeni bir denetimin üzerine yazamaz.

| Hata sınırı | Kanıt ve yanıt |
| --- | --- |
| Uygulama süreci | Titan operasyonel hataları sınıflandırır ve kapatmayı kontrol eder; Omnitron süreç durumunu denetler ve günlükleri yakalar |
| Arka plan hizmeti (daemon) süreci | İşlenmemiş reddedilmeler, yakalanmamış istisnalar ve başlangıç hataları yapılandırılmış, maskelenmiş tanılamalar üretir |
| Zamanlanmış iş | Oturum temizleme, metrikler, uyarı değerlendirmesi, filo nabız sinyali, günlük döndürme ve çoğaltma, başarılı bir çalıştırmaya kadar hata durumunu korur |
| Başlangıç bağımlılıkları | Başarısız geçişler (migration), eksik zamanlayıcı kaydı, telemetri, izler ve lider seçimi sağlık durumunda görünür kalır |
| Veritabanı | Sorgu reddi, iç içe nedenler, sürücü kodları, işlem/geri alma hataları ve geçiş bütünlüğü ayırt edilebilir kalır |
| Olay gözlemcileri | Eşzamansız normal ve joker karakter hataları çağırana ulaşır; bildirim yaşam döngüsü gözlemcisi hataları, teslim edilmiş mesajları yeniden göndermeden sağlığı düşürür |
| Uyarı teslimi | Mevcut uyarı giden kutusu bekleyen geçişleri tutar ve mevcut olmayan tüketiciler dahil teslimat hatalarını kaydeder |
| Bildirim aktarımı | Tanılama bağdaştırıcısı kuyruğa alınmış, yinelenen, kullanılamayan tüketici ve başarısız yayınlama durumlarını ayırt eder |

Çalışma zamanı sağlığı, ikinci bir kalıcı olay deposu değil, bu arka plan hizmeti (daemon) sürecinin sınırlı bir izdüşümüdür. En fazla 100 etkin tanılama kodu tutar ve tekrarları sayar. Kalıcı kayıt, daemon günlüğüdür. Dışarı atılan kayıtlar, kaybolan izdüşüm kapsamı olarak raporlanır; yeniden başlatma günlüğü değil, sürece özgü yerel durumu temizler. İşlenmemiş hatalar otomatik olarak kurtarılmış ilan edilmez. Periyodik işler kendi bulgularını yalnızca bir sonraki başarılı yürütmelerinden sonra temizler.

Acil durum stderr sınırı yerel eşzamanlı yazmalar kullanır. Dolu bir disk, kapalı bir veri yolu (pipe) veya yazılamayan bir tanımlayıcı, başka bir hatayı bildirirken işlenmemiş bir akış hatası yayıp sahibini sonlandıramaz. Başarısız yazmalar, asıl bulgu çözüldükten sonra bile `runtime-diagnostics` sağlığında sayılarını, son hatalarını ve zaman damgalarını korur. Bu kayıtlar sınırlı bellekte kalır; erişilemeyen depolama, bunların kalıcı olarak kaydedilmediği anlamına gelir. Bir sonraki başarılı çıktı denemesi geçerli çıktı hatasını temizlerken hata sayısı korunur. Titan günlükleyici hedefi sağlığı ve kalıcı günlük jurnali, kendi eşzamansız hatalarını ve işleme onaylarını bildirir; bir günlük çağrısını kabul etmek kalıcılığı kanıtlamaz.

Süreç izleyicisi, Titan'ın kapatma politikasının yerini almadan istisnaları gözlemler. Ölümcül bir istisna, günlüğe kaydedilerek güvenli hale getirilmez. Sağlıklı bir durum da uygulama doğruluğunu kanıtlamaz: alan (domain) sağlık denetimlerini kaydedin ve kapsamlarını izleyin. Çalışma zamanı göstergesi olmayan eski daemon'lar `doctor` içinde incelenmemiş kapsam olarak görünür.

## Başarısız bir diske sahip çalışan ana bilgisayar {#host-storage-health}

*Omnitron 0.4.15 itibarıyla kullanılabilir.*

Bir sunucu, iki diskli bir yansımanın bir tarafını kaybettikten sonra da istekleri yanıtlamaya devam edebilir. Kalan disk okuma ve yazma işlemlerine hizmet verir, ancak başka bir arıza diziyi çevrimdışı bırakabilir. Bir boş alan grafiği veya başarılı bir uygulama sağlık denetimi, verilerin kaç kopyasının kaldığını size söyleyemez.

Her Linux daemon'ı izleme aralığında kendi çekirdek depolama envanterini okur. Yerleşik **Linux depolama bozuldu** kuralı, doğrulanan ilk arızada kritik bir uyarı açar. Bir RAID1 yansıması için şu üç gözlem aynı olayda görünebilir.

| Çekirdek gözlemi | Operatör yorumu |
| --- | --- |
| `md0`, `degraded=1` ve iki üyeden birinin senkronize olduğunu bildirir | Yansıma yedekliliğini kaybetmiştir. |
| `nvme1`, `state=dead` bildirir | Linux artık bu denetleyiciyi kullanamaz. |
| `nvme1n1`, `sectors=0` bildirir | Ad alanı şu anda kullanılabilir bir kapasite sunmamaktadır. |

Bildirimde bulunan düğümü belirlemek için **Uyarılar** bölümünü açın. Sistem okuma erişimiyle **Depolamayı incele**, sizi doğrudan söz konusu ana bilgisayarın **Depolama** sekmesine götürür. Kimliği doğrulanmış ağ üzerinden aynı veriler için `omnitron --json system --node <node-id>` komutunu kullanın. Bir çekirdek arızası etkilenen aygıtları tanımlar. Bir donanım teknisyeni, arızalı bir sürücüyü yuva, denetleyici veya güç kaynağı sorunlarından ayırt etmek için bu gözlemleri kullanabilir.

Yinelenen örnekler aynı olayı günceller. Bağlantısı kesilmiş bir düğüm, okunamayan bir aygıt veya hâlâ yeniden oluşturulan bir yansıma kurtarmayı doğrulayamaz. Daemon, etkilenen aygıtların veya ilişkili yansımalarının eski durumuna döndüğünü gözlemlediğinde çözümlenmiş bir geçiş kaydeder. Kaynak daemon, kritik geçişleri yapılandırılmış uyarı hedefi üzerinden iletir. Düğüm senkronize olduğunda denetleyici olayı gösterir. Önce denetleyiciyi, ardından izlenen düğümleri güncelleyin. Eski daemon'lar donanım sağlığını bildirmeden boş alanı bildirebilir.

## Süreç, sağlık ve başlatma önkoşulları {#process-health-and-start-prerequisites}

`stack list`, `stack status` ve Console, süreç yaşam döngüsünü uygulama sağlığından ayrı olarak gösterir. **Çalışıyor**, beklenen süreçlerin çevrimiçi gözlemlendiği anlamına gelir; alan (domain) denetimlerinin geçtiğini kanıtlamaz. **Sağlıklı**, **Sağlık uyarısı**, **Sağlıksız** ve **Sağlık durumu bilinmiyor** bu denetimleri tanımlar. Kasıtlı olarak durdurulmuş bir uygulama, uydurulmuş bir yoklama hatası yerine **Çalışmıyor** sağlık durumuna sahip olur.

Yığın ayrıntısı uygulamayı, fiziksel düğümü ve başarısız veya uyarı veren denetimleri korur. Sağlıklı bir kopya, başka bir düğümdeki gözlemlenmemiş bir kopyayı gizleyemez. Eksik ölçümler ve başarısız sahip/düğüm okumaları bilinmiyor olarak kalır. Eşzamanlı yerel yığın okuyucuları tek bir sahip gözlemini paylaşır ve bu okuma sırasında değiştirilen bir süreç, önceki sürecin sağlık durumunu devralamaz. CLI ve Console, `@omnitron-dev/omnitron/stack-reading` içindeki `stackHealthReading` ve `healthLabel` aracılığıyla aynı okumayı kullanır.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Başlatma önkoşulları** (`stack diagnose`) ayrı, salt okunur bir ön denetimdir: başlatmanın neleri gerektireceğini veya değiştireceğini açıklar. Uygulamaları başlatmaz ve gelecekteki bir başlatmanın sağlığını belirleyemez.

## Yığın altyapı sahipliği {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` ve Console'un yığın tanılaması, çıkarımlanan hizmetleri denetlemeden önce sağlama yetkisini inceler. `controller` ve `external` altyapı sahipliği için **Altyapı sahipliği**, sağlama/geçiş işlemlerinin kime ait olduğunu açıklar ve **Uygulama bağlantıları**, uç nokta erişilebilirliği, kimlik bilgileri ve şema gerçekten denetlenene kadar **bilinmiyor** olarak kalır. Düğüm, bu okumayı yeşile çevirmek için yedek veritabanları veya kapsayıcılar oluşturmaz. Çakışan altyapı bildirimleri veya eksik bir denetleyici kaynak bağlaması, tanılamayı bir yapılandırma nedeniyle engeller. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

## RPC bağlantısı ve replikasyon {#rpc-connection-and-replication}

`omnitron node check <id>` komutunu çalıştırın veya **Nodes → Diagnostics** bölümünü açın. Her ikisi de aynı bağlantı okumasını kullanır. Çalışan bir uygulama, SSH ile erişilebilen bir makine ve kimliği doğrulanmış çalışan bir RPC oturumu birbirinden ayrı gözlemlerdir.

Stack ve release görünümleri **Envanter gözlemlendi** veya **Envanter kullanılamıyor** durumunu bildirir. İkinci durum, denetleyicinin uygulama sahipliğini okuyamadığı anlamına gelir; sunucunun veya aktarım katmanının çevrimdışı olduğunu kanıtlamaz. Topoloji bu düğümü **bilinmiyor** olarak korur ve `stack status` komutu envanterini **gözlemlenmedi** olarak bildirir. Bağlantı hatasını kullanılamayan bir süreç sahibinden ayırt etmek için düğüm tanılamasını kullanın; uygulama envanteri kullanılamazken replikasyon etkin kalabilir.

| Gözlem | Anlamı ve sonraki adım |
| --- | --- |
| Doğrudan / SSH üzerinden bağlı | Yakın tarihli RPC heartbeat sinyali ve doğrulanmış bir servis kimlik bilgisi; replikasyonu ayrı olarak kontrol edin |
| Açılıyor / kimlik doğrulanıyor | Bağlantı kurulumu devam ediyor |
| Bağlantı kesildi / yeniden deneniyor | Aktarım hatasını, temizleme hatasını, sonraki yeniden deneme zamanını ve deneme sayısını inceleyin |
| Bayatlamış heartbeat | Mevcut erişilebilirlik bilinmiyor; eski bir başarılı ping güncel sağlık durumunu göstermez |
| Yetişmeye çalışıyor | İletim etkin, ancak bekleyen en eski kayıt en az 60 saniyelik |
| İletim etkin, kuyruk yaşı kullanılamıyor | Daha eski bir düğüm onay bildiriyor ancak kuyruk yaşını kanıtlayamıyor; gecikmeyi doğrulamak için düğümü yükseltin |
| Replikasyon geride | Kayıtlar bekliyor ve 60 saniyedir onay gelmedi |
| Replikasyon başarısız | Bildirilen okuma, alım veya onay hatasını inceleyin; kuyruktaki kayıtlar beklemeye devam eder |
| Replikasyon bilinmiyor | Yakın tarihli kimliği doğrulanmış bir bağlantı veya güncel bir replikasyon okuması mevcut değil |

Master düğüm normalde her 15 saniyede bir veri çeker. **Eşitlenmiş**, kuyruğun boş olduğu anlamına gelir. **Güncel kalıyor** durumu hem yakın tarihli bir onay hem de 60 saniyenin altında bekleyen en eski kayıt gerektirir. Tek başına taze bir onay bunu kanıtlayamaz: büyük ve eski bir birikmiş kuyruk hâlâ yetişmeye çalışıyor olabilir. Kuyruk yaşı kanıtı bulunmayan daha eski düğümler, yeşil bir senkronizasyon durumu yerine **iletim etkin, kuyruk yaşı kullanılamıyor** durumunu gösterir. Tanılama ayrıntısı; `oldestPendingAgeMs`, düğüm-yerel `lastSyncAgeMs` (saat kaymasını önlemek için) ve boşta kalma süresini de kapsayan kayan 60 saniyelik pencere üzerinden `deliveryRatePerSecond` değerlerini içerir. Yalnızca yeni onaylanan satırlar katkı sağlar; yinelenen onaylar ilerlemeyi yenilemez. Veritabanı okuma hataları hiçbir zaman boş bir kuyruk olarak değil, kullanılamıyor şeklinde iletilir. Slave düğümün eski `connected` alanı isteğe bağlı push kanalını temsil eder ve master güdümlü replikasyon hakkında kanıt sunmaz. Başarısız bir durum isteği, nedeni ile birlikte **kullanılamıyor** olarak gösterilir.

İsteğe bağlı telemetri aktarıcısının kendi açık gözlemi vardır ve bu gözlem hem CLI hem de Console tarafından `@omnitron-dev/omnitron/relay-reading` içindeki `relayReading(data)` aracılığıyla birebir aynı şekilde yorumlanır. Yerel veritabanı toplayıcısı kullanan bir denetleyici, uzak bir aktarım gerektirmeden **yerel veritabanı** durumunu bildirir. Durdurulmuş bir aktarıcı, eksik hedef, aktarım hatası veya düşürülen kayıtlar görünür kalır. Worker'lar log ve metrikleri için dayanıklı replikasyon outbox yapısını kullandığından **uygulanamaz** durumunu bildirir; bunun onay kanıtını yukarıdan inceleyin. Bu açık bir düğüm yanıtıdır; hiçbir zaman eksik bir servis hatasından çıkarılan bir varsayım değildir. Bu sözleşmeye sahip olmayan eski düğümler, başarısız kimlik doğrulamaları ve başarısız okumalar, uydurma sıfır-kayıp sayaçları olmadan nedeni ile birlikte **kullanılamıyor** olarak kalır.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron bağlantı kesme olayları ve heartbeat hataları, 5 saniyeden 2 dakikaya kadar artan bekleme süresiyle (backoff) yeniden bağlanmayı tetikler. Eş (peer) ve SSH tüneli temizleme işlemleri bağımsız çalışır ve toplamda beş saniyelik bir süre sınırına sahiptir; böylece takılı kalan bir kapatma işlemi yeniden denemeleri devre dışı bırakamaz. Yeni kurulan bir bağlantı kimlik doğrulamasını yeniden yapar. `authenticated` yalnızca ilgili eş servis kimlik bilgisini kabul ettikten sonra true olur ve bağlantı kesildiğinde sıfırlanır. Eski eşten gelen yanıtlar onun durumunu geçersiz kılamaz veya yeni işleri onaylayamaz. RPC işlemleri örtük olarak yeniden yürütülmez; yalnızca açıkça yeniden denenebilir ve idempotent olan işlemler yeniden denemeyi etkinleştirir.

`OmnitronNodes.getMeshStatus()`, `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` ve `lastPullAt` alanlarını içerir. Bu zaman damgaları yoklamalar arasındaki garantileri değil gözlemleri tanımlar. Console, açık bir tanılama penceresini her beş saniyede bir yeniler; gizliyken veya meşgulken istekleri duraklatır.

## Klasik servisler ve tamamlanan iş {#classic-services-and-completed-work}

`script` üzerinden başlatılan uygulamalar, ecosystem girdilerinde `readiness` bildirir. Bu bildirim olmadan `readiness_not_configured` nedeniyle `degraded` durumunda kalırlar: tek başına `online` olması hazırlık durumunu kanıtlamaz. Yerel bootstrap uygulamaları `hooks.onHealthCheck` kullanır; isteğe bağlı HTTP yoklamaları bu kararı destekleyebilir.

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

Bir HTTP yoklaması beklenen durum kodunu (varsayılan olarak 200) gerektirir, yönlendirmeleri reddeder ve isteğe bağlı olarak üst düzey JSON alanlarını birebir eşleştirir. Bu işlem tüm iş operasyonlarını değil, bildirilen bir sözleşmeyi denetler. Ön yüz için `expect` olmadan `/` kullanın; bir servis için iş alanına özgü alanlar kullanın. Yanıtlar 64 KiB ile sınırlandırılmıştır; tanılama çıktıları hiçbir zaman yanıt gövdelerini veya URL sorgu dizelerini içermez. URL kimlik bilgileri reddedilir.

Klasik bir arka plan worker'ı için tek bir `heartbeat` yoklaması bildirin:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Raporlamayı o işten bağımsız bir zamanlayıcıyla değil, **gerçekten tamamlanan işin ardından** yapın:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Hatalar, başarısız denetimlerin adları ve bir kurtarma ipucu ile birlikte `unhealthy` yayınlamalıdır. İlk `degraded` raporu, ilk döngünün hâlâ beklediğini açıklayabilir. Her yazma işlemini bekleyin; yardımcı işlev, mode-0600 dosyasını atomik olarak değiştirir. Rapor yolu yapılandırılmadığında denetleyici (supervisor) dışında etkisizdir. Otomatik sağlıklı bir heartbeat yoktur. Tazelik sınırını, gerçek iş süresini ve normal boşta kalma aralığını kapsayacak şekilde ayarlayın; eksik, bayatlamış, bozuk biçimli veya gelecek tarihli bir rapor hazırlık denetiminden geçemez.

Omnitron, her klasik başlatmaya `OMNITRON_HEALTH_FILE` (uygulamanın `cwd` dizinine göre çözümlenir) ve yeni bir `OMNITRON_RUN_ID` geçirir. Sarmalayıcılar bu değişkenleri devralmalıdır. Önceki bir başlatmadan kalan raporlar reddedilir. Diğer diller de aynı UTF-8 JSON sözleşmesini atomik olarak yayınlayabilir:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp`, tamamlanma anındaki milisaniye cinsinden Unix zamanıdır; bu örnekteki değeri değil gerçek zamanı kullanın. Raporlar 1–32 arası adlandırılmış denetim ve en fazla 64 KiB boyut kabul eder. Sembolik bağlantılar ve özel dosyalar reddedilir. Genel bir başarısızlık, geçen denetimler arkasına gizlenemez. Bootstrap worker'ları heartbeat dosyaları yerine Titan'ın sağlık kancasını kullanır.

Ölçümler, sağlık okuyucuları tarafından talep üzerine tetiklenir. Eşzamanlı okumalar tek bir yoklamayı paylaşır; sonuçlar `intervalMs` (varsayılan 5 saniye) boyunca önbelleğe alınır. Değişen bir yapılandırma veya yeni bir başlatma bu önbelleği geçersiz kılar. Durum geçişleri `application.readiness.changed` daemon log olayları üretir. CLI `health` komutu, bildirilen `health-check` yoklamaları ve Console bu aynı ölçümleri kullanır. Bir heartbeat bildirimi ekledikten sonra, kanal değişkenlerini alması için ilgili worker'ı yeniden başlatın.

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

Bu alanı mevcut daemon yapılandırmasıyla birleştirin; diğer ayarların üzerine yazmayın. Kontrollü bir daemon yeniden başlatması bunu etkinleştirir. Joker karakterler ve heartbeat enjeksiyonu reddedilir. Bu, uygulamanın kendi hazırlık bildirimi olmadığında kullanılan bir geri dönüş mekanizmasıdır; uygulama tarafından sağlanan bir bildirim önceliklidir. Yerel iş alanı sağlığı her zaman korunur. Yeni bir uygulama sürümü kendi sözleşmesini bildirmelidir; böylece normal dağıtım sırasında bu operatör geri dönüş ayarı kaldırılabilir.

## Konteyner durumu ve stack amacı {#container-state-and-stack-intent}

Docker göstergesi, Docker'ı ve yerel stack kayıt defterini okur. Etkinleştirilmiş veya çalışmakta olan bir yerel stack'in konteynerleri zorunludur: eksik veya durdurulmuş konteynerler sağlık denetiminden geçemez. Sağlıksız veya başlatılıyor durumundaki sağlık denetimleri görünür kalır. Bilinen, devre dışı bırakılmış bir yerel stack'e ait temiz şekilde durdurulmuş bir konteyner kasıtlı olarak etkin değil şeklinde bildirilir; eski başarısız sağlık denetimi güncel bir hata olarak ele alınmaz. Bu işlem hiçbir zaman konteyner başlatmaz, silmez veya yeniden oluşturmaz. Etkin stack'inin **güncel mutabakat envanterinden** çıkarılmış durdurulmuş bir konteyner emekli edilmiş olarak bildirilir. Tek başına eşleşen bir stack adı emekliliği kanıtlayamaz. Hâlâ çalışan emekli edilmiş bir konteyner uyarı olarak kalır ve eksik zorunlu konteynerler yine başarısız sayılır.

Bilinmeyen sahiplik bir uyarıdır; bir konteynerin gereksiz olduğunun kanıtı değildir. Yüklenmemiş yapılandırma, kayıtsız stack'ler ve başarısız hedeflenen durum okumaları açıkça görünür kalır. Stack amacını değiştirmeden önce proje yapılandırmasını, stack başlatma sürecini ve konteyner loglarını inceleyin. Önbelleğe alınmış bir mutabakat durumu hazırlık bildirse bile Docker'ın erişilemez olması göstergenin başarısız olmasına yol açar. Eşzamanlı tüm hata nedenleri saklanır.

## İş alanı hazırlığı {#domain-readiness}

Süreç durumu ve hazırlık durumu farklı soruları yanıtlar. `online`, denetlenen sürecin çalıştığı anlamına gelir. Çalışan bir olay döngüsüne sahip bir worker, yine de veriyi işleyemiyor veya iş operasyonunu tamamlayamıyor olabilir.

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

Başarısız olan bağımlılığı veya akışı adlandırın. Kararlı hata kodunu, gözlemlenen koşulu, servis üzerindeki etkiyi ve bir sonraki yararlı kontrolü ekleyin. Bunları `checks[].message` içinde döndürün; özel bir `details` nesnesi tanılama denetimi olarak iletilmez. Daemon, uygulama/süreç adlarını ön ek olarak ekler ve aynı mesajları `omnitron health <app>` komutuna ve Console'un uygulama sağlığı görünümüne taşır.

- Yalnızca bağlantıyı değil, başarılı işi ve tazeliği yoklayın. Redis, OOM nedeniyle yazma işlemlerini reddederken `PING` yanıtı verebilir; bir toplayıcı, olayları alıp hiçbirini kalıcı hale getirmeyebilir.
- Zorunlu her akışı hesaba katın. Eksik sonuçlar, bayatlamış döngüler ve okunamayan yanıtlar boş bir liste veya varsayılan bir durum üzerinden sağlıklı kabul edilmemelidir.
- Eski bir sağlık biçimini uyarlarken worker'ın başarısızlık kararını koruyun. Adaptör nedeni belirleyemediği için durumu yükseltmeyin.
- Hata ve kurtarma geçişlerini Titan'ın yapılandırılmış loglayıcısı ile kaydedin. Kaynak kimliğini ve kanıtı ekleyin, değişmeyen sağlıklı yoklamaları bastırın, gizli bilgilerden ve ham istek yüklerinden kaçının.
- Sağlığı yalnızca zorunlu iş başarıyla tamamlandıktan sonra geri yükleyin. Bir kaynağı yeniden bağlamak veri penceresini birkaç dakika boyunca eksik bırakabilir; pencere kullanılabilir olana kadar bu açıklamayı koruyun. Hata kanıtlarını silmeyin veya eksik veri uydurmayın.

Halihazırda tamamlanmış iş alanı denetimlerini yoklamaları tekrarlamadan tek bir `AppHealthAnswer` içinde toplamak için (tolere edilen kritik olmayan hataları koruyarak) `@omnitron-dev/omnitron/health` tarafından dışa aktarılan `aggregateAppHealth(checks, { running, nonCritical })` işlevini kullanın.

Omnitron daemon çalışma zamanını dahil etmeden başlatma sırasında zorunlu PostgreSQL tablolarını, sütunlarını ve yabancı anahtarlarını doğrulamak için bağımsız şema denetleyicisini `@omnitron-dev/omnitron/readiness` içinden içe aktarın (`@omnitron-dev/titan-database/readiness` içinden yeniden dışa aktarılır):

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

Kayıtlı deneyler için tanılama adaptörlerini değişmez worker artefaktlarının dışına yerleştirin. Sabitlenmiş artefaktları etkinleştirmeden önce ve sonra doğrulayın ve yalnızca etkilenen worker'ı yeniden başlatın. Operasyonel kurtarma, mevcut bir deney kimliği altında sessizce yeni bir uygulama oluşturmamalıdır.

## Bakımı aynı sağlık sözleşmesiyle denetleyin {#supervise-maintenance-with-the-same-health-contract}

Altyapı bakımı bağımsız bir yaşam döngüsü gerektirdiğinde onu bir ekosistem uygulaması olarak tanımlayın. Aralıklar, çakışma önleme ve kapatma işlemleri için Titan Scheduler'ı kullanın. CLI ve Console'un aynı politikayı, son tamamlanan denemeyi, bağımlılık kapasitesini ve kurtarma eylemini raporlaması için `onHealthCheck` üzerinden adlandırılmış kontroller döndürün. Tek başına bir zamanlayıcı tikinin çalışması, işlemin başarılı olduğunun kanıtı değildir.

Dayanıklı bir akış hattı için güvenli bir temizleme politikası hem bir yaş sınırına hem de her tüketici grubunun onayına ihtiyaç duyar. Grup konumlarını ve bekleyen girdileri silme işlemiyle atomik olarak inceleyin; önceki bir gözlemle hesaplanan sınır şimdiden bayatlamış olabilir. Gerekli günlük tüketicisi eksik olduğunda temizlemeyi reddedin. Döngü başına işi sınırlayın ve kayıp bir yanıttan sonra sınırı yeniden hesaplayarak yeniden deneyin. Yeniden kullanılabilir bir bakım bileşenini varsayılan olarak gözlem moduna alın; aktif silmeyi açık bir dağıtım politikası haline getirin.

Normal yazma işlemleri reddedildiğinde bile kapasite kurtarma mümkün kalmalıdır. Örneğin, `XADD` komutuna bağlı satır içi akış kırpma işlemi, Redis tüm yazma işlemini OOM ile reddettiğinde bellek boşaltamaz. Bağımsız temizleme mekanizmasını bu gerçek hata koşulunun yanı sıra bekleyen girdiler, okunmamış birikmiş işler, birden fazla tüketici ve gözlem ile yürütme arasında tüketici oluşturulması senaryoları altında test edin. Bir kapasite göstergesi yazma bütçesini okumalı ve yararlı iş yeniden başlayana kadar hatayı korumalıdır.

Her başarılı yoklamayı değil, durum geçişlerini ve sınırlı iş özetlerini günlükleyin. Yalnızca gözlem modunu ve engellenen temizlemeyi, verinin neden tutulduğu bilgisiyle birlikte bozulmuş hazır olma durumu olarak gösterin. Operasyonel politikanın değiştirilmesinin bir deneyin kayıtlı uygulamasını değiştirmemesi gerektiğinde, bakımı değişmez uygulama artefaktlarından ayrı tutun. Üreticinin kendi saklama sınırlarını da belgeleyin; bir bakım koruması tüm akış hattından daha güçlü garantiler vaat edemez.

## Taşıma katmanından bağımsız tek sözleşme {#one-transport-independent-contract}

`@omnitron-dev/omnitron/diagnostics` paketinden veya bağımsız bir Titan uygulamasında `@omnitron-dev/titan/diagnostics` paketinden içe aktarın.

- `DiagnosticFinding`: kararlı `id`, önem derecesi, başlık, kanıt ve isteğe bağlı çözüm önerisi.
- `DiagnosticEvent`: bir bulguya ek olarak `eventId`, zaman damgası, kaynak, oluşturuldu/çözüldü durumu ve isteğe bağlı korelasyon/kaynak tanımlayıcıları.
- `DiagnosticSink.deliver(event)`: kuyruğa alındı/yinelenen alındı makbuzu döndürür veya reddeder.
- `describeError`: `AggregateError` ve veritabanı sürücü kodları dahil olmak üzere sınırlı, döngüye dayanıklı iç içe neden biçimlendirmesi. `describeError(error, 0, sensitiveValues)` ayrıca iletileri veya iç içe nedenleri kırpmadan önce sağlanan kimlik bilgisi değerlerini sansürler; bir alt süreç hatası konumsal argüman olarak kimlik bilgilerini içerebildiğinde bunu kullanın.
- `sanitizeDiagnostic`: sözleşmeyi doğrular, alanları izin listesine göre filtreler, yaygın kimlik bilgisi biçimlerini sansürler ve teslimattan önce metni/kanıtı sınırlar.

Yalnızca operasyonel olguları gönderin. Kimlik bilgisi sansürleme bir savunma katmanıdır; istek gövdelerini, kişisel verileri, SQL değişmezlerini veya rastgele üst verileri dahil etmek için bir izin değildir. Ham yığın izleri, başlıklar ve yük nesneleri bağdaştırıcı tarafından iletilmez.

## İsteğe bağlı Titan bildirim bağdaştırıcısı {#optional-titan-notification-adapter}

Mesajlaşma uygulamasına özgü entegrasyonlar kasıtlı olarak ayrı tutulur. Evrensel köprü, yapılandırılmış bir `titan-notifications` taşıma katmanını, kuyruğunu, yeniden deneme politikasını ve DLQ'sunu kullanır. Rekabet eden bir teslimat motoru oluşturmaz ve açıkça bağlanıp çağrılana kadar hiçbir şey göndermez.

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

Yayınlamadan önce bir tüketici kaydedin. İletiler `operational.diagnostic` türünü ve `schemaVersion: 1` üst verisini kullanır. Varsayılan kanal `diagnostics.operational` şeklindedir; kritik/hata olayları acil/yüksek öncelik ister. Tekilleştirme, 24 saatlik bir taşıma penceresi ile olay kimliğini ve durum geçişini kullanır. Yeniden denemelerde aynı kimliği yeniden kullanın. Bu pencerenin dışındaki teslimatlar yinelenebilir ve alıcılar idempotent kalmalıdır. Kuyruğa alındı makbuzu yalnızca aracıyı onaylar. Sonraki teslimatı tüketici onayı, yeniden denemeler ve DLQ yönetimi belirler; uçtan uca tam olarak bir kez garantisi iddia edilmez.

`DiagnosticDeliveryError`, tüketici olmadığı veya onaylanmamış bir yayın olduğu anlamına gelir. Başarısız olan bir akış, diğer akışlar kabul etmiş olsa bile tüm dağıtımı reddeder. Aynı olay kimliğiyle yeniden deneyin: onaylanmış akışlar yeniden denemeyi tekilleştirirken, başarısız akışlar bunu kabul edebilir. Redis hataları ve geçersiz onaylar hiçbir zaman yinelenen olarak sayılmaz. Yayınla birlikte başarısız olan bir hata gözlemcisi dahil olmak üzere, taşıma nedenleri kimlik bilgileri sansürlenerek korunur. Bu, mevcut bir dayanıklı üreticinin eşleşen tüm akışlar olayı onaylayana kadar bekleyen kaydını saklamasına olanak tanır.

Açık tekilleştirme anahtarları, noktalama işaretlerini yüzde kodlaması yoluyla korur. Yükseltme sırasında, daha önce alt çizgi değişimiyle dönüştürülmüş anahtarlar yeni bir aracı tekilleştirme penceresi başlatır. Tüketici idempotency'si, bu dağıtım sınırını aşan yeniden denemeleri kapsamalıdır.

## Mevcut Omnitron uyarı giden kutusunu bağlayın {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)`, `monitoring.alertSink` yükünü ortak sözleşmeye dönüştürür. Bunu uyarı havuzu olarak yapılandırılmış dışa açık yöntemden çağırın. Yeniden denemelerde kararlı kimlikleri korur ve tetiklenen/çözülen olaylar için ayrı kimlikler üretir.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Uyarı giden kutusu şu anda kritik uyarı geçişlerini yapılandırılmış havuzlara iletir. Bu bağdaştırıcı tüm günlük satırlarını veya çalışma zamanı bulgularını otomatik olarak iletmez. Zaman damgası bağdaştırıcıya ulaşma anını kaydeder; özgün uyarı kimliği korelasyon için kullanılabilir durumda kalır. Mesajlaşma yönlendirmesi, kimlik bilgileri, alıcı politikası ve eskalasyon, tüketicinin ayrıca eklemesi gereken sorumluluklardır.

## Hata enjeksiyonu kontrol listesi {#failure-injection-checklist}

Reddedilen erişimi, ulaşılamayan bir veritabanını, geri alma hatasını, eksik bir uyarı tüketicisini, reddedilen bir olay işleyicisini ve her geçici arızadan sonra kurtarmayı test edin. Özgün nedeni, sağlık durumunu ve çıkış kodunu kontrol edin; ardından yeniden denemelerin kesinleşmiş etkileri tekrarlamadığını doğrulayın. [Taşıma garantileri](migrations.md), tüm çerçeve katmanları tarafından kullanılan işlem ve sağlama toplamı sınırlarını açıklar.


## Depolama tükenmesi ve yürütme sahipliği {#storage-exhaustion-and-execution-ownership}

Başarısız bir arka plan durum yazma işlemi anında gözlemlenir ve yerleşik sahip tarafından saklanır. İşlenmemiş bir promise reddine dönüşmez. Sahip anlık görüntüleri bekleyen yazma işlemlerini, başarısız yazma sayısını ve mevcut kalıcılık hatasını raporlar; `execution.state-persistence` aynı bulguyu CLI ve Console sağlık durumlarında kullanılabilir hale getirir. Daha sonra başarılı olacak **tam** bir anlık görüntü veya temizleme işlemi mevcut durum dayanıklılığını kurtarabilir. O zamana kadar, sahibin durum boşaltması reddedilir ve temiz kapatma doğrulanamaz.

`log-sinks` sağlık göstergesi, arka uç hedef hatalarını ve bayt boşluklarını raporlar. `execution.log-sinks` ise yerleşik sahibin eşdeğer kanıtlarını raporlar. Başka bir hedef dolduğunda sağlıklı günlükler kayıt almaya devam eder. Sonraki başarılı yazma işlemleri daha önceki onaylanmamış veya düşürülmüş baytları silmez ve özel taşıma hata metinleri sağlık yanıtının dışında tutulur. Geçmişe dönük eksiksizlik iddiasında bulunmadan önce havuz kapasitesini ve saklanan günlükleri inceleyin.

Tek başına sıfır arka uç çıkış kodu, kasıtlı bir platform kapatmasını kanıtlamaz. Sahip ortadan kalktığında, denetleyici durdurulmuş olarak çıkmadan önce gözlemlenen sahip PID'si ve mevcut ana bilgisayar önyüklemesiyle eşleşen bir `clean:true` makbuzu gerektirir. Kirli, eksik veya bayat bir makbuz, koruyucuyu bir mutabakat nedeni ile engellenmiş halde tutar; hayatta kalan uygulama süreçlerinin üzerine hiçbir zaman başka bir sahip başlatmaz. Denetleyicinin kendi durum dosyası yazılamazsa, özel durumu bu kalıcılık hatasını bellekte tutar.

Sanal `storageRoots` kullanan yönetilen ana sunucularda `ControllerMetricsStorage`, `1/16` rezerv filigranının altında PostgreSQL metrik yazma işlemlerini erteleyerek (saklama taramalarını aktif tutarken) ve yinelenen periyodik göstergeleri kısıtlayarak (`sampledOut` vs `droppedSamples`; bkz. [sanal ana bilgisayar rezerv koruması](./observability.md#virtual-host-reserve-protection)) ana bilgisayar rezervlerini korur. [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) tarafından desteklenen güvenilir toplu zamanlayıcılar, günlük kotasına veya yuva sınırına ulaşıldığında `StorageJournalFullError` (`reason: 'limit' | 'storage'`) hatası fırlatır ve kesintiye uğrayan gönderimleri yeni rezervasyonlar oluşturmadan `reconcile(id)` aracılığıyla uzlaştırır.
