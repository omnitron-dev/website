---
id: "tr/omnitron/diagnostics"
slug: "/tr/docs/omnitron/diagnostics"
title: "Operasyonel tanılama"
description: "Bir tanılama bulgusunu yorumlayın, kanıtlarını izleyin ve kurtarmayı CLI veya Console üzerinden doğrulayın."
locale: "tr"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3325f5d51a32fb31"
---

# Operasyonel tanılama {#operational-diagnostics}

Bir tanılama bulgusu neyin başarısız olduğunu, neyin gözlemlendiğini ve hizmeti neyin geri yükleyebileceğini açıkça belirtmelidir. Omnitron; komutlarda, çalışma zamanı sağlığında ve bildirim bağdaştırıcılarında aynı bulgu sözleşmesini kullanır. Kayda geçirmek kurtarma anlamına gelmez; aracı (broker) kabulü de mesajın bir kişiye ulaştığı anlamına gelmez.

`doctor`, Titan’ın `metrics_samples` tablosu da dahil olmak üzere tüm dahili veritabanı şemasını denetler. Normal test tür denetimi (typecheck), zorunlu tablo listesinin Omnitron’un kendi tablolarının yanı sıra devralınan modül tablolarını da kapsadığını doğrular. Eksik bir metrik tablosu, sağlıklı ama boş bir grafik değil, bir veritabanı bulgusudur.

## Bir hatayı inceleme {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Console'un düğüm tanılamaları, CLI ile aynı sağlık göstergelerini gösterir. `runtime-diagnostics` göstergesi çözümlenmemiş çalışma zamanı hatalarını korur. Nedenleri, gerçekleşme sayılarını ve sonraki adımları görmek için **Evidence and recovery** bölümünü genişletin; günlük bağlantısı seçili düğümü korur. Düğüm değiştirmek önceki düğümün ölçümlerini hemen temizler. Seçili düğüm yanıt verene kadar iletişim kutusu yükleme durumu gösterir ve daha eski bir istek daha yeni bir denetimin üzerine yazamaz.

| Hata sınırı | Kanıt ve yanıt |
| --- | --- |
| Uygulama süreci | Titan operasyonel hataları sınıflandırır ve kapatmayı yönetir; Omnitron süreç durumunu denetler ve günlükleri yakalar |
| Daemon süreci | İşlenmeyen reddetmeler (unhandled rejections), yakalanmayan istisnalar ve başlangıç hataları yapılandırılmış, gizlenmiş (redacted) tanılamalar üretir |
| Zamanlanmış işler | Oturum temizleme, metrikler, uyarı değerlendirmesi, filo yaşam sinyali (heartbeat), günlük döndürme ve replikasyon, başarılı bir çalışmaya kadar hata durumunu korur |
| Başlangıç bağımlılıkları | Başarısız geçişler (migrations), eksik zamanlayıcı kaydı, telemetri, izler (traces) ve lider seçimi sağlık durumunda görünür kalır |
| Veritabanı | Sorgu reddi, iç içe nedenler, sürücü kodları, işlem/geri alma (transaction/rollback) hataları ve geçiş bütünlüğü ayırt edilebilir kalır |
| Olay gözlemcileri | Asenkron normal ve joker (wildcard) hatalar çağırana ulaşır; bildirim yaşam döngüsü gözlemcisi hataları, teslim edilmiş mesajları yeniden göndermeden sağlığı düşürür |
| Uyarı teslimatı | Mevcut uyarı giden kutusu (outbox) bekleyen geçişleri korur ve tüketicilerin olmaması dahil teslimat hatalarını kaydeder |
| Bildirim aktarımı | Tanılama bağdaştırıcısı kuyruğa alınmış, yinelenen, kullanılamayan tüketici ve başarısız yayınlama durumlarını birbirinden ayırır |

Çalışma zamanı sağlığı ikinci bir kalıcı olay deposu değil, bu daemon sürecinin sınırlı bir projeksiyonudur. En fazla 100 etkin tanılama kodu tutar ve tekrarları sayar. Kalıcı kayıt daemon günlüğüdür. Çıkarılan kayıtlar kayıp projeksiyon kapsamı olarak raporlanır; yeniden başlatmak günlüğü değil, sürece yerel durumu temizler. İşlenmeyen hatalar otomatik olarak kurtarıldı ilan edilmez. Periyodik işler kendi bulgularını yalnızca bir sonraki başarılı yürütmelerinden sonra temizler.

Acil durum stderr sınırı yerel senkron yazmalar kullanır. Dolu bir disk, kapalı bir boru (pipe) veya yazılamayan bir tanımlayıcı, işlenmeyen bir akış hatası yayamaz ve başka bir hatayı raporlarken sahibini sonlandıramaz. Başarısız yazmalar, asıl bulgu çözümlendikten sonra bile sayılarını, son hatalarını ve zaman damgalarını `runtime-diagnostics` sağlığında korur. Bu kayıtlar sınırlı bellekte kalır; kullanılamayan depolama alanı bunların kalıcı olarak kaydedilmediği anlamına gelir. Bir sonraki başarılı çıktı denemesi geçerli çıktı hatasını temizlerken hata sayısı kalır. Titan günlük alıcı (sink) sağlığı ve kalıcı günlük defteri kendi asenkron hatalarını ve işleme (commit) onaylarını raporlar; bir günlük çağrısını kabul etmek kalıcılığı kanıtlamaz.

Süreç izleyicisi, Titan'ın kapatma politikasını değiştirmeden istisnaları gözlemler. Ölümcül bir istisna günlüğe yazılarak güvenli hale getirilmez. Sağlıklı bir durum da uygulamanın doğruluğunu kanıtlamaz: alan (domain) sağlık denetimlerini kaydedin ve kapsamlarını izleyin. Çalışma zamanı göstergesi olmayan eski daemon'lar `doctor` içinde incelenmemiş kapsam olarak görünür.

## Başarısız diskli çalışan bir ana bilgisayar {#host-storage-health}

*Omnitron 0.4.15 sürümünden itibaren kullanılabilir.*

Bir sunucu, iki diskli bir aynalamanın (mirror) bir tarafını kaybettikten sonra da isteklere yanıt vermeye devam edebilir. Kalan disk okuma ve yazma işlemlerine hizmet verir, ancak başka bir arıza diziyi çevrimdışı bırakabilir. Boş alan grafiği veya başarılı bir uygulama sağlık denetimi, verinin kaç kopyasının kaldığını söyleyemez.

Her Linux daemon'ı izleme aralığında kendi çekirdek depolama envanterini okur. Yerleşik **Linux storage degraded** kuralı, doğrulanan ilk arızada kritik bir uyarı açar. Bir RAID1 aynalaması için bu üç gözlem aynı olayda görünebilir.

| Çekirdek gözlemi | Operatör yorumu |
| --- | --- |
| `md0`, `degraded=1` ve iki üyeden birinin senkronize olduğunu bildiriyor | Aynalama yedekliliğini kaybetmiştir. |
| `nvme1`, `state=dead` bildiriyor | Linux artık o denetleyiciyi kullanamaz. |
| `nvme1n1`, `sectors=0` bildiriyor | Ad alanı şu anda kullanılabilir bir kapasite sunmuyor. |

Raporlayan düğümü belirlemek için **Alerts** bölümünü açın. Sistem okuma erişimiyle **Inspect storage** sizi doğrudan o ana bilgisayarın **Storage** sekmesine götürür. Kimliği doğrulanmış ağ örgüsü (mesh) üzerinden aynı veriyi almak için `omnitron --json system --node <node-id>` komutunu kullanın. Bir çekirdek arızası etkilenen aygıtları tanımlar. Bir donanım teknisyeni, arızalı bir sürücüyü yuva, denetleyici veya güç kaynağı sorunlarından ayırmak için bu gözlemleri kullanabilir.

Yinelenen örnekler aynı olayı günceller. Bağlantısı kesilmiş bir düğüm, okunamayan bir aygıt veya hala yeniden oluşturulan bir aynalama kurtarmayı doğrulayamaz. Daemon etkilenen aygıtların veya ilişkili aynalamalarının geri yüklendiğini gözlemlediğinde çözümlenmiş bir geçiş kaydeder. Kaynak daemon kritik geçişleri yapılandırılmış uyarı alıcısı (sink) aracılığıyla teslim eder. Denetleyici, düğüm senkronize olduğunda olayı gösterir. Önce denetleyiciyi, ardından izlenen düğümleri güncelleyin. Eski daemon'lar donanım sağlığını raporlamadan boş alanı raporlayabilir.

## Süreç, sağlık ve başlatma önkoşulları {#process-health-and-start-prerequisites}

`stack list`, `stack status` ve Console, süreç yaşam döngüsünü uygulama sağlığından ayrı gösterir. **Running**, beklenen süreçlerin çevrimiçi olarak gözlemlendiği anlamına gelir; alan (domain) denetimlerinin geçtiğini kanıtlamaz. **Healthy**, **Health warning**, **Unhealthy** ve **Health unknown** bu denetimleri tanımlar. Kasıtlı olarak durdurulmuş bir uygulama, uydurulmuş bir yoklama (probe) hatası yerine **Not running** sağlığına sahiptir.

Yığın ayrıntısı uygulamayı, fiziksel düğümü ve başarısız olan veya uyarı veren denetimleri korur. Sağlıklı bir kopya (replica), başka bir düğümdeki gözlemlenmemiş bir kopyayı gizleyemez. Eksik ölçümler ve başarısız sahip/düğüm okumaları bilinmiyor (unknown) olarak kalır. Eşzamanlı yerel yığın okuyucuları tek bir sahip gözlemini paylaşır ve bu okuma sırasında değiştirilen bir süreç önceki sürecin sağlığını devralamaz. CLI ve Console aynı okumayı kullanır.

**Start prerequisites** (`stack diagnose`) ayrı, salt okunur bir ön denetimdir (preflight): başlatmanın ne gerektireceğini veya neyi değiştireceğini açıklar. Uygulamaları başlatmaz ve gelecekteki bir başlatmanın sağlığını tesis edemez.

## Yığın altyapısı sahipliği {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` ve Console'un yığın tanılaması, çıkarımsanan hizmetleri denetlemeden önce sağlama (provisioning) yetkisini inceler. `controller` ve `external` altyapı sahipliği için **Infrastructure ownership** sağlama/geçiş işlemlerinin kime ait olduğunu açıklar ve uç nokta erişilebilirliği, kimlik bilgileri ve şema gerçekten denetlenene kadar **Application connections** **unknown** olarak kalır. Düğüm, bu okumayı yeşil göstermek için yedek veritabanları veya konteynerler oluşturmaz. Çakışan altyapı bildirimleri veya eksik bir denetleyici kaynak bağlaması, tanılamayı bir yapılandırma nedeniyle engeller. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

## RPC bağlantısı ve replikasyon {#rpc-connection-and-replication}

`omnitron node check <id>` komutunu çalıştırın veya **Nodes → Diagnostics** bölümünü açın. Her ikisi de aynı bağlantı okumasını kullanır. Çalışan bir uygulama, SSH ile erişilebilir bir makine ve çalışan kimliği doğrulanmış bir RPC oturumu ayrı gözlemlerdir.

Yığın ve sürüm görünümleri **Inventory observed** veya **Inventory unavailable** bildirir. İkincisi, denetleyicinin uygulama sahipliğini okuyamadığı anlamına gelir; ana bilgisayarın veya aktarımın çevrimdışı olduğunu kanıtlamaz. Topoloji bu düğümü **unknown** olarak korur ve `stack status` envanterini **unobserved** olarak raporlar. Bağlantı hatasını kullanılamayan bir süreç sahibinden ayırmak için düğüm tanılamalarını kullanın; uygulama envanteri kullanılamazken replikasyon etkin kalabilir.

| Gözlem | Anlam ve sonraki adım |
| --- | --- |
| Doğrudan / SSH üzerinden bağlı | Yakın tarihli RPC yaşam sinyali (heartbeat) ve doğrulanmış bir hizmet kimlik bilgisi; replikasyonu ayrıca denetleyin |
| Açılıyor / kimlik doğrulanıyor | Bağlantı kurulumu devam ediyor |
| Bağlantı kesildi / yeniden deneniyor | Aktarım hatasını, temizleme hatasını, sonraki yeniden deneme zamanını ve deneme numarasını okuyun |
| Bayat yaşam sinyali (heartbeat) | Mevcut erişilebilirlik bilinmiyor; eski bir başarılı ping güncel sağlık değildir |
| Yetişiyor (Catching up) | Teslimat etkin, ancak bekleyen en eski girdi en az 60 saniyelik |
| Teslimat etkin, yaş kullanılamıyor | Eski bir düğüm onayları bildiriyor ancak kuyruk yaşını kanıtlayamıyor; gecikmeyi doğrulamak için yükseltin |
| Replikasyon geride | Girdiler bekliyor ve 60 saniyedir onay gelmedi |
| Replikasyon başarısız oluyor | Bildirilen okuma, alma (ingestion) veya onay hatasını inceleyin; kuyruktaki girdiler beklemede kalır |
| Replikasyon bilinmiyor | Yakın tarihli kimliği doğrulanmış bir bağlantı veya taze replikasyon okuması mevcut değil |

Ana düğüm (master) normalde her 15 saniyede bir çeker. **In sync**, boş bir kuyruk anlamına gelir. **Keeping up** hem yakın tarihli bir onay hem de 60 saniyenin altında bekleyen en eski bir girdi gerektirir. Tek başına taze bir onay bunu kanıtlayamaz: büyük ve eski bir birikim hala yetişmeye çalışıyor olabilir. Kuyruk yaşı kanıtı olmayan eski düğümler, yeşil bir senkronizasyon durumu yerine **delivery active, queue age unavailable** gösterir. Tanılama detayı `oldestPendingAgeMs`, düğüme yerel `lastSyncAgeMs` (saat kaymasını önlemek için) ve boşta kalma süresi dahil 60 saniyelik kayan pencere üzerindeki `deliveryRatePerSecond` değerini içerir. Yalnızca yeni onaylanan satırlar katkıda bulunur; yinelenen onaylar ilerlemeyi yenilemez. Veritabanı okuma hataları hiçbir zaman boş bir kuyruk olarak değil, kullanılamıyor (unavailable) olarak yayılır. İkincil düğümün (slave) eski `connected` alanı isteğe bağlı itme (push) kanalını temsil eder ve ana düğüm güdümlü replikasyon hakkında kanıt değildir. Başarısız bir durum isteği, nedeniyle birlikte **unavailable** olarak gösterilir.

İsteğe bağlı telemetri rölesinin (telemetry relay) kendi açık gözlemi vardır. Yerel bir veritabanı toplayıcısı kullanan bir denetleyici, uzak bir aktarım gerektirmeden **local database** bildirir. Durdurulmuş bir röle, eksik hedef, aktarım hatası veya düşürülen girdiler görünür kalır. İşçiler (workers), günlükleri ve metrikleri kalıcı replikasyon giden kutusunu (outbox) kullandığı için **not applicable** bildirir; yukarıdaki onay kanıtını inceleyin. Bu açık bir düğüm yanıtıdır, hiçbir zaman eksik bir hizmet hatasından yapılan bir çıkarım değildir. Bu sözleşmeye sahip olmayan eski düğümler, başarısız kimlik doğrulama ve başarısız okumalar, uydurulmuş sıfır kayıp sayaçları olmadan bir nedenle birlikte **unavailable** kalır.

Netron bağlantı kesilme olayları ve yaşam sinyali (heartbeat) hataları, 5 saniyeden 2 dakikaya kadar geri çekilmeyle (backoff) yeniden bağlanmayı tetikler. Eş (peer) ve SSH tüneli temizliği bağımsız olarak çalışır ve beş saniyelik birleşik bir son süreye sahiptir; böylece takılı kalan bir kapatma yeniden denemeleri devre dışı bırakamaz. Yedek bir bağlantı yeniden kimlik doğrulaması yapar. `authenticated`, yalnızca o eş hizmet kimlik bilgisini kabul ettikten sonra true olur ve bağlantı kesildiğinde sıfırlanır. Eski eşten gelen yanıtlar durumunun üzerine yazamaz veya yeni işi onaylayamaz. RPC işlemleri örtük olarak yeniden oynatılmaz; yalnızca açıkça yeniden denenebilir, eşgüçlü (idempotent) işlemler yeniden denemeyi seçer.

`OmnitronNodes.getMeshStatus()` şunları içerir: `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` ve `lastPullAt`. Bu zaman damgaları yoklamalar arasındaki garantileri değil, gözlemleri tanımlar. Console açık bir tanılama iletişim kutusunu her beş saniyede bir yeniler ve gizli veya meşgulken istekleri duraklatır.

## Klasik servisler ve tamamlanan iş {#classic-services-and-completed-work}

`script` üzerinden başlatılan uygulamalar, ekosistem girdilerinde `readiness`
bildirir. Bu bildirim olmadan `readiness_not_configured` durumuyla `degraded`
olarak kalırlar: `online` durumu tek başına hazırlığı (readiness) kanıtlamaz.
Yerel bootstrap uygulamaları `hooks.onHealthCheck` kullanır; isteğe bağlı HTTP
yoklamaları bu kararı destekleyebilir.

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

Bir HTTP yoklaması beklenen durum kodunu gerektirir (varsayılan olarak 200),
yönlendirmeleri reddeder ve isteğe bağlı olarak üst düzey JSON alanlarını
birebir eşleştirir. Bu işlem tüm iş operasyonlarını değil, bildirilen bir
sözleşmeyi denetler. Bir ön yüz için `expect` olmadan `/` kullanın; bir servis
için alan (domain) bilgilerini kullanın. Yanıtlar 64 KiB ile sınırlandırılmıştır;
tanılama verileri asla yanıt gövdelerini veya URL sorgu dizelerini içermez. URL
kimlik bilgileri reddedilir.

Klasik bir arka plan çalışanı (worker) için tek bir `heartbeat` yoklaması bildirin:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Bu işten bağımsız bir zamanlayıcı üzerinden değil, **gerçekten tamamlanan işin ardından** bildirim yapın:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Hatalar, başarısız olan adlandırılmış denetimler ve bir kurtarma ipucuyla birlikte
`unhealthy` durumu yayınlamalıdır. İlk `degraded` raporu, ilk döngünün hâlâ
beklemekte olduğunu açıklayabilir. Her yazma işlemini `await` ile bekleyin;
yardımcı işlev, 0600 kipindeki bir dosyayı atomik olarak değiştirir. Rapor yolu
yapılandırılmadığında denetleyici (supervisor) dışında etkisizdir (no-op). Otomatik
sağlıklı bir heartbeat yoktur. Güncellik sınırını, gerçek iş süresini ve normal
boşta kalma aralığını kapsayacak şekilde ayarlayın; eksik, bayat, bozuk biçimli
veya gelecek tarihli bir rapor hazırlık denetiminden başarısız olur.

Omnitron, her klasik başlatmaya `OMNITRON_HEALTH_FILE` (uygulamanın `cwd`
dizinine göre çözümlenir) ve yeni bir `OMNITRON_RUN_ID` iletir. Sarmalayıcılar
(wrappers) bu değişkenleri devralmalıdır. Önceki bir başlatmadan gelen rapor
reddedilir. Diğer diller de aynı UTF-8 JSON sözleşmesini atomik olarak
yayınlayabilir:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp`, tamamlanma anındaki milisaniye cinsinden Unix zamanıdır; bu örneği
değil, gerçek zamanı kullanın. Raporlar 1–32 adet adlandırılmış denetim ve en
fazla 64 KiB boyut kabul eder. Sembolik bağlantılar (symlinks) ve özel dosyalar
reddedilir. Genel bir başarısızlık, geçen denetimlerle gizlenemez. Bootstrap
çalışanları heartbeat dosyaları yerine Titan'ın sağlık kancasını kullanır.

Ölçümler sağlık okuyucuları tarafından talep üzerine tetiklenir. Eşzamanlı
okumalar aynı yoklamayı paylaşır; sonuçlar `intervalMs` süresi boyunca
(varsayılan 5 saniye) önbelleğe alınır. Değişen bir yapılandırma veya yeni bir
başlatma bu önbelleği geçersiz kılar. Durum geçişleri
`application.readiness.changed` arka plan servisi (daemon) günlük olayları
üretir. CLI `health` komutu, bildirilen `health-check` yoklamaları ve Console
aynı ölçümleri kullanır. Bir heartbeat bildirimi ekledikten sonra kanal
değişkenlerini alması için ilgili çalışanı yeniden başlatın.

### Değişmez sürümler {#immutable-releases}

Bir operatör, kurulu bir sürümü düzenlemeden HTTP hazırlığı ekleyebilir.
Düğümdeki `~/.omnitron/config.json` dosyasında `applicationReadiness`, tam
nitelikli uygulama adlarını aynı yoklama sözleşmesiyle eşler. Örneğin:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Bu alanı mevcut daemon yapılandırmasıyla birleştirin; diğer ayarları
değiştirmeyin. Kontrollü bir daemon yeniden başlatması bu ayarı etkinleştirir.
Joker karakterler (wildcards) ve heartbeat enjeksiyonu reddedilir. Bu,
uygulamanın hazırlık bildirimi olmadığında kullanılan bir geri dönüş (fallback)
mekanizmasıdır; uygulamaya ait bildirim önceliklidir. Yerel alan sağlığı her
zaman korunur. Yeni bir uygulama sürümü kendi sözleşmesini bildirmelidir; böylece
normal dağıtım sırasında bu operatör geri dönüşü kaldırılabilir.

## Konteyner durumu ve yığın amacı {#container-state-and-stack-intent}

Docker göstergesi, Docker'ı ve yerel yığın (stack) kayıt defterini okur.
Etkinleştirilmiş veya çalışmakta olan bir yerel yığının konteynerleri
zorunludur: eksik veya durdurulmuş konteynerler sağlık denetiminden geçemez.
`Unhealthy`/`starting` durumundaki sağlık denetimleri görünür kalır. Bilinen
devre dışı bir yerel yığının temiz bir şekilde durdurulmuş konteyneri kasıtlı
olarak etkin değil biçiminde raporlanır; önceki başarısız sağlık denetimi güncel
bir hata olarak değerlendirilmez. Bu işlem asla konteyner başlatmaz, silmez veya
yeniden oluşturmaz. Etkin yığının **mevcut mutabakat envanterinden** çıkarılmış
durdurulmuş bir konteyner kullanımdan kaldırılmış (retired) olarak raporlanır.
Tek başına eşleşen bir yığın adı kullanımdan kaldırmayı kanıtlayamaz. Hâlâ
çalışan kullanımdan kaldırılmış bir konteyner uyarı olarak kalır ve eksik
zorunlu konteynerler hata vermeye devam eder.

Bilinmeyen sahiplik bir uyarıdır; bir konteynerin gereksiz olduğunun kanıtı
değildir. Yüklenmemiş yapılandırma, kayıtsız yığınlar ve başarısız istenen durum
(desired-state) okumaları açıkça belirtilmeye devam eder. Amacı değiştirmeden
önce proje yapılandırmasını, yığın başlangıcını ve konteyner günlüklerini
inceleyin. Önbelleğe alınmış bir mutabakat durumu hazırlık bildirse bile
Docker'ın erişilemez olması göstergenin başarısız olmasına yol açar. Eşzamanlı
tüm başarısızlık nedenleri korunur.

## Alan hazırlığı {#domain-readiness}

Süreç durumu ve hazırlık farklı soruları yanıtlar. `online`, denetlenen sürecin
çalıştığı anlamına gelir. Çalışan bir olay döngüsüne sahip bir çalışan yine de
veriyi kalıcı hâle getiremeyebilir veya iş operasyonunu tamamlayamayabilir.

Bootstrap içinde `hooks.onHealthCheck(app)` kancasını uygulayın ve genel
`AppHealthAnswer` sözleşmesini döndürün:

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

Başarısız olan bağımlılığı veya akışı adlandırın. Kararlı hata kodunu,
gözlemlenen koşulu, servis üzerindeki etkiyi ve bir sonraki yararlı denetimi
ekleyin. Bunları `checks[].message` içinde döndürün; özel bir `details` nesnesi
tanılama denetimleri olarak iletilmez. Daemon, uygulama/süreç adlarını ön ek
olarak ekler ve aynı mesajları `omnitron health <app>` komutuna ve Console'un
uygulama sağlığı görünümüne taşır.

- Yalnızca bağlantıyı değil, başarılı işi ve güncelliği yoklayın. Redis, yazma
  işlemlerini OOM ile reddederken `PING` komutuna yanıt verebilir; bir toplayıcı
  olayları alıp hiçbirini kalıcı hâle getirmeden kabul edebilir.
- Gerekli her akışı hesaba katın. Eksik sonuçlar, bayat döngüler ve okunamayan
  yanıtlar boş bir liste veya varsayılan bir durum üzerinden sağlıklı hâle
  gelmemelidir.
- Daha eski bir sağlık yapısını uyarlarken çalışanın başarısızlık kararını
  koruyun. Bağdaştırıcı nedeni belirleyemediği için durumu iyileştirmeyin.
- Hata ve kurtarma geçişlerini Titan'ın yapılandırılmış günlükçüsü ile kaydedin.
  Kaynak kimliğini ve kanıtını ekleyin, değişmeyen sağlıklı yoklamaları bastırın;
  gizli bilgilerden ve ham istek yüklerinden kaçının.
- Sağlık durumunu yalnızca gerekli iş başarılı olduktan sonra geri yükleyin. Bir
  kaynağı yeniden bağlamak bir veri penceresini birkaç dakika boyunca eksik
  bırakabilir; pencere kullanılabilir olana kadar bu açıklamayı koruyun. Hata
  kanıtlarını silmeyin veya eksik veri üretmeyin.

Kayıtlı deneyler için tanılama bağdaştırıcılarını değişmez çalışan yapılarının
(artifacts) dışına yerleştirin. Etkinleştirmeden önce ve sonra sabitlenmiş
yapıları doğrulayın ve yalnızca etkilenen çalışanı yeniden başlatın. Operasyonel
kurtarma, mevcut bir deney kimliği altında sessizce yeni bir uygulama
oluşturmamalıdır.

## Bakımı aynı sağlık sözleşmesiyle denetleyin {#supervise-maintenance-with-the-same-health-contract}

Altyapı bakımı bağımsız bir yaşam döngüsü gerektirdiğinde onu bir ekosistem
uygulaması olarak bildirin. Aralıklar, çakışma önleme ve kapatma işlemleri için
Titan Scheduler'ı kullanın. `onHealthCheck` üzerinden adlandırılmış denetimler
döndürün; böylece CLI ve Console aynı politikayı, son tamamlanan denemeyi,
bağımlılık kapasitesini ve kurtarma eylemini raporlar. Tek başına bir zamanlayıcı
tetiklemesi (tick), işlemin başarılı olduğunun kanıtı değildir.

Dayanıklı bir akış veri hattı için güvenli bir temizleme politikası hem bir yaş
sınırına hem de her tüketici grubunun onayına ihtiyaç duyar. Grup konumlarını ve
bekleyen girdileri silme işlemiyle atomik olarak inceleyin; önceki bir gözlemle
hesaplanan sınır zaten bayatlamış olabilir. Gerekli günlük (journal) tüketicisi
eksik olduğunda temizlemeyi reddedin. Döngü başına işi sınırlayın ve kaybolan
bir yanıtın ardından sınırı yeniden hesaplayarak tekrar deneyin. Yeniden
kullanılabilir bir bakım bileşenini varsayılan olarak gözlem kipine ayarlayın;
etkin silmeyi açık bir dağıtım politikası hâline getirin.

Normal yazma işlemleri reddedildiğinde kapasite kurtarma işlemi yine de mümkün
olmalıdır. Örneğin, `XADD` komutuna bağlı satır içi akış kırpma, Redis yazma
işleminin tamamını OOM ile reddettiğinde bellek boşaltamaz. Bağımsız temizlemeyi
bu gerçek hata altında; ayrıca bekleyen girdiler, okunmamış birikim, birden çok
tüketici ve gözlem ile yürütme arasında tüketici oluşturulması senaryolarıyla
test edin. Bir kapasite göstergesi yazma bütçesini okumalı ve yararlı iş yeniden
başlayana kadar hatayı korumalıdır.

Her başarılı yoklamayı değil, durum geçişlerini ve sınırlı iş özetlerini günlüğe
kaydedin. Yalnızca gözlem kipini ve engellenen temizlemeyi, verinin neden
tutulduğuyla birlikte `degraded` hazırlık durumu olarak gösterin. Operasyonel
politikanın değiştirilmesi bir deneyin kayıtlı uygulamasını değiştirmemesi
gerektiğinde, bakımı değişmez uygulama yapılarından ayrı tutun. Üreticinin kendi
saklama sınırlarını da belgeleyin; bir bakım koruması tüm veri hattından daha
güçlü garantiler veremez.

## Aktarım katmanından bağımsız tek sözleşme {#one-transport-independent-contract}

`@omnitron-dev/omnitron/diagnostics` paketinden veya bağımsız bir Titan
uygulamasında `@omnitron-dev/titan/diagnostics` paketinden içe aktarın.

- `DiagnosticFinding`: kararlı `id`, önem düzeyi, başlık, kanıt ve isteğe bağlı
  çözüm önerisi.
- `DiagnosticEvent`: bir bulgu ile birlikte `eventId`, zaman damgası, kaynak,
  oluşturuldu/çözüldü (`raised`/`resolved`) durumu ve isteğe bağlı
  ilişkilendirme/kaynak tanımlayıcıları.
- `DiagnosticSink.deliver(event)`: kuyruğa alındı/yinelenen alındı bilgisi
  döndürür veya reddeder.
- `describeError`: `AggregateError` ve veritabanı sürücüsü kodları dâhil olmak
  üzere sınırlı, döngü güvenli (cycle-safe) iç içe neden biçimlendirmesi.
  `describeError(error, 0, sensitiveValues)` ayrıca mesajları veya iç içe
  nedenleri kırpmadan önce sağlanan kimlik bilgisi değerlerini sansürler; bir alt
  süreç hatası konumsal argüman olarak kimlik bilgileri içerebildiğinde bunu
  kullanın.
- `sanitizeDiagnostic`: teslimattan önce sözleşmeyi doğrular, alanları izin
  listesine göre filtreler, yaygın kimlik bilgisi biçimlerini sansürler ve
  metin/kanıt boyutunu sınırlar.

Yalnızca operasyonel gerçekleri gönderin. Kimlik bilgisi sansürlemesi bir savunma
katmanıdır; istek gövdelerini, kişisel verileri, SQL değişmezlerini (literals)
veya keyfî üst verileri eklemek için bir izin değildir. Ham yığın izleri,
başlıklar ve yük nesneleri bağdaştırıcı tarafından iletilmez.

## İsteğe bağlı Titan bildirim bağdaştırıcısı {#optional-titan-notification-adapter}

Mesajlaşma araçlarına özgü entegrasyonlar bilinçli olarak ayrıdır. Evrensel
köprü, yapılandırılmış bir `titan-notifications` aktarım katmanını, onun
kuyruğunu, yeniden deneme politikasını ve DLQ yapısını kullanır. Rekabet eden
yeni bir teslimat motoru oluşturmaz ve açıkça bağlanıp çağrılana kadar hiçbir şey
göndermez.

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

Yayınlamadan önce bir tüketici kaydedin. Mesajlar `operational.diagnostic`
türünü ve `schemaVersion: 1` üst verisini kullanır. Varsayılan kanal
`diagnostics.operational` şeklindedir; kritik/hata olayları acil/yüksek öncelik
ister. Yinelenenleri önleme (deduplication), 24 saatlik aktarım penceresiyle
olay kimliğini ve geçişini kullanır. Yeniden denemelerde aynı kimliği yeniden
kullanın. Bu pencerenin dışındaki teslimatlar yinelenebilir ve alıcılar idempotent
kalmalıdır. Kuyruğa alındı makbuzu yalnızca aracıyı (broker) onaylar. Sonraki
teslimatı tüketici onayı, yeniden denemeler ve DLQ işleme belirler; uçtan uca tam
olarak bir kez (exactly-once) teslimat garantisi verilmez.

`DiagnosticDeliveryError`, tüketici olmadığı veya yayınlamanın onaylanmadığı
anlamına gelir. Başarısız olan bir akış, diğer akışlar kabul etmiş olsa bile tüm
dağıtımı (fan-out) reddeder. Aynı olay kimliğiyle yeniden deneyin: onaylanan
akışlar yeniden denemeyi yinelenen olarak elerken, başarısız akışlar kabul
edebilir. Redis hataları ve geçersiz onaylar asla yinelenen sayılmaz. Yayınlama
sırasında başarısız olan bir hata gözlemcisi de dâhil olmak üzere aktarım
nedenleri kimlik bilgisi sansürlemesiyle korunur. Bu, mevcut bir dayanıklı
üreticinin eşleşen tüm akışlar olayı onaylayana kadar bekleyen kaydını tutmasına
olanak tanır.

Açık yinelenenleri önleme anahtarları, yüzde kodlaması (percent encoding)
aracılığıyla noktalama işaretlerini korur. Yükseltme yapılırken, daha önce alt
çizgi değişimiyle dönüştürülen anahtarlar yeni bir aracı yinelenenleri önleme
penceresi başlatır. Tüketici idempotency davranışı, bu dağıtım sınırını aşan
yeniden denemeleri de kapsamalıdır.

## Mevcut Omnitron uyarı giden kutusunu bağlayın {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)`, `monitoring.alertSink` yükünü ortak
sözleşmeye dönüştürür. Bunu, uyarı alıcınız (alert sink) olarak yapılandırılan
dışa açık yöntemden çağırın. Yeniden denemeler boyunca kararlı kimlikleri korur
ve ayrı tetikleme/çözüldü olay kimlikleri üretir.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Uyarı giden kutusu şu anda kritik uyarı geçişlerini yapılandırılmış alıcılara
iletir. Bu bağdaştırıcı tüm günlük satırlarını veya çalışma zamanı bulgularını
otomatik olarak yönlendirmez. Zaman damgası bağdaştırıcıya ulaşma anını
kaydeder; özgün uyarı kimliği ilişkilendirme için kullanılabilir durumda kalır.
Mesajlaşma yönlendirmesi, kimlik bilgileri, alıcı politikası ve eskalasyon,
tüketicinin ayrıca eklemesi gereken sorumluluklardır.

## Hata enjeksiyonu kontrol listesi {#failure-injection-checklist}

Erişim reddi, erişilemeyen bir veritabanı, geri alma (rollback) hatası, eksik bir
uyarı tüketicisi, reddedilen bir olay işleyicisi ve her geçici hatadan sonraki
kurtarma sürecini test edin. Asıl nedeni, sağlık durumunu ve çıkış kodunu kontrol
edin; ardından yeniden denemelerin kesinleşmiş etkileri tekrarlamadığını
doğrulayın. [Migrasyon garantileri](migrations.md), tüm çerçeve katmanları
tarafından kullanılan işlem ve sağlama toplamı sınırlarını açıklar.


## Depolama tükenmesi ve yürütme sahipliği {#storage-exhaustion-and-execution-ownership}

Başarısız olan bir arka plan durum yazma işlemi anında gözlemlenir ve yerleşik
sahip (resident owner) tarafından saklanır. İşlenmemiş bir promise reddine
dönüşmez. Sahip anlık görüntüleri bekleyen yazma işlemlerini, başarısız yazma
sayısını ve mevcut kalıcılık hatasını raporlar; `execution.state-persistence`
aynı bulguyu CLI ve Console sağlık durumunda da kullanılabilir hâle getirir. Daha
sonra başarıyla tamamlanan bir **tam** anlık görüntü veya temizleme işlemi
mevcut durum dayanıklılığını geri kazandırabilir. O zamana kadar sahibin durum
boşaltma (flush) işlemi reddedilir ve temiz kapanış onaylanamaz.

`log-sinks` sağlık göstergesi arka uç hedef hatalarını ve bayt boşluklarını
raporlar. `execution.log-sinks`, yerleşik sahibin eşdeğer kanıtlarını raporlar.
Başka bir hedef dolduğunda sağlıklı günlükler kayıt almaya devam eder. Daha
sonraki başarılı yazma işlemleri önceki doğrulanmamış veya düşürülmüş baytları
silmez ve özel aktarım hata metinleri sağlık yanıtının dışında tutulur. Geçmişe
dönük bir eksiksizlik iddiasında bulunmadan önce hedef (sink) kapasitesini ve
saklanan günlükleri inceleyin.

Sıfır olan bir arka uç çıkış kodu tek başına platformun kasıtlı olarak
kapatıldığını kanıtlamaz. Sahip ortadan kalktığında, denetleyici (supervisor)
durdurulmuş olarak çıkmadan önce gözlemlediği sahip PID'si ve mevcut ana makine
önyüklemesiyle eşleşen bir `clean:true` makbuzu gerektirir. Kirli, eksik veya
bayat bir makbuz, koruyucuyu (guardian) bir mutabakat nedeni ile engellenmiş
durumda tutar; hayatta kalan uygulama süreçlerinin üzerine asla başka bir sahip
başlatmaz. Denetleyicinin kendi durum dosyası yazılamazsa, özel durumu bu
kalıcılık hatasını bellekte saklar.
