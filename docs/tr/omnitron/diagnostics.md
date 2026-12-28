---
id: "tr/omnitron/diagnostics"
slug: "/tr/docs/omnitron/diagnostics"
title: "Operasyonel tanılama"
description: "Bir tanılama bulgusunu yorumlayın, kanıtlarını izleyin ve kurtarmayı CLI veya Console üzerinden doğrulayın."
locale: "tr"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "c04f0109ec46f076"
---

# Operasyonel tanılama {#operational-diagnostics}

Bir tanılama; neyin başarısız olduğunu, ne gözlemlendiğini ve hizmeti neyin
geri yükleyebileceğini belirtmelidir. Omnitron, komutlarda, çalışma zamanı
sağlığında ve bildirim bağdaştırıcılarında aynı bulgu sözleşmesini kullanır.
Hatayı yakalamak kurtarma anlamına gelmez ve mesaj aracısının kabul etmesi
bir kişinin mesajı aldığı anlamına gelmez.

`doctor`, Titan'ın `metrics_samples` tablosu da dahil olmak üzere dahili
veritabanı şemasının tamamını denetler. Normal test tür denetimi, gerekli
tablo listesinin Omnitron'un kendi tablolarının yanı sıra devralınan modül
tablolarını da kapsadığını doğrular. Eksik bir metrik tablosu sağlıklı bir
boş grafik değil, bir veritabanı bulgusudur.

## Bir hatayı araştırma {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Console'daki düğüm tanılaması, CLI ile aynı sağlık göstergelerini gösterir.
`runtime-diagnostics` göstergesi, çözülmemiş çalışma zamanı hatalarını tutar.
Nedenleri, gerçekleşme sayılarını ve sonraki adımları görmek için
**Kanıt ve kurtarma** bölümünü genişletin; günlük bağlantısı seçili düğümü
korur. Düğüm değiştirmek önceki düğümün ölçümlerini hemen temizler. İletişim
kutusu, seçili düğüm yanıt verene kadar yükleniyor durumunu gösterir ve daha
eski bir istek daha yeni bir denetimin üzerine yazamaz.

| Hata sınırı | Kanıt ve yanıt |
| --- | --- |
| Uygulama süreci | Titan operasyonel hataları sınıflandırır ve kapatmayı kontrol eder; Omnitron süreç durumunu denetler ve günlükleri yakalar |
| Arka plan süreci | İşlenmeyen reddedilmeler, yakalanmayan istisnalar ve başlatma hataları yapılandırılmış, gizlenmiş tanılamalar üretir |
| Zamanlanmış işler | Oturum temizleme, metrikler, uyarı değerlendirmesi, filo kalp atışı, günlük döndürme ve çoğaltma; başarılı bir çalıştırmaya kadar hata durumunu korur |
| Başlatma bağımlılıkları | Başarısız geçişler, eksik zamanlayıcı kaydı, telemetri, izler ve lider seçimi sağlık durumunda görünür kalır |
| Veritabanı | Sorgu reddi, iç içe nedenler, sürücü kodları, işlem/geri alma hataları ve geçiş bütünlüğü ayırt edilebilir kalır |
| Olay gözlemcileri | Eşzamansız olağan ve joker hatalar çağırana ulaşır; bildirim yaşam döngüsü gözlemcisi hataları teslim edilmiş mesajları yeniden göndermeden sağlığı düşürür |
| Uyarı teslimi | Mevcut uyarı giden kutusu bekleyen geçişleri korur ve tüketici yokluğu dahil teslimat hatalarını kaydeder |
| Bildirim aktarımı | Tanılama bağdaştırıcısı kuyruğa alınmış, yinelenen, kullanılamayan tüketici ve başarısız yayınlama durumlarını ayırt eder |

Çalışma zamanı sağlığı, ikinci bir kalıcı olay deposu değil, bu arka plan
sürecinin sınırlı bir projeksiyonudur. En fazla 100 etkin tanılama kodu tutar ve
tekrarları sayar. Kalıcı kayıt arka plan süreci günlüğüdür. Çıkarılan kayıtlar
kayıp projeksiyon kapsamı olarak raporlanır; yeniden başlatma günlüğü değil,
sürece özgü yerel durumu temizler. İşlenmeyen hatalar otomatik olarak
kurtarıldı ilan edilmez. Periyodik işler kendi bulgularını yalnızca bir sonraki
başarılı yürütmelerinden sonra temizler.

Acil durum stderr sınırı yerel eşzamanlı yazma işlemleri kullanır. Dolu bir
disk, kapalı bir boru veya yazılamayan bir tanımlayıcı, işlenmeyen bir akış
hatası yayamaz ve başka bir hatayı raporlarken sahibini sonlandıramaz. Başarısız
yazma işlemleri, asıl bulgu çözüldükten sonra bile sayılarını, son hatayı ve
zaman damgasını `runtime-diagnostics` sağlığında tutar. Bu kayıtlar sınırlı
bellekte kalır; kullanılamayan depolama, bunların kalıcı olarak kaydedilmediği
anlamına gelir. Bir sonraki başarılı çıktı denemesi geçerli çıktı hatasını
temizlerken hata sayısı kalır. Titan günlük kaydedici hedef sağlığı ve kalıcı
günlük jurnali kendi eşzamansız hatalarını ve işleme onaylarını raporlar; bir
günlük çağrısını kabul etmek kalıcılığı kanıtlamaz.

Süreç izleyicisi, Titan'ın kapatma ilkesinin yerini almadan istisnaları
gözlemler. Ölümcül bir istisna günlüğe kaydedilerek güvenli hale getirilmez.
Sağlıklı bir durum da uygulama doğruluğunu kanıtlamaz: alan sağlık
denetimlerini kaydedin ve kapsamlarını izleyin. Çalışma zamanı göstergesi
olmayan eski arka plan süreçleri `doctor` çıktısında incelenmemiş kapsam olarak
görünür.

## Arızalı bir diske sahip çalışan ana bilgisayar {#host-storage-health}

*Omnitron 0.4.15 sürümünden itibaren kullanılabilir.*

Bir sunucu, iki diskli bir aynalamanın bir tarafını kaybettikten sonra da isteklere yanıt vermeye devam edebilir. Kalan disk okuma ve yazma işlemlerine hizmet eder, ancak başka bir arıza diziyi çevrimdışı bırakabilir. Bir boş alan grafiği veya başarılı bir uygulama sağlık denetimi, verinin kaç kopyasının kaldığını size söyleyemez.

Her Linux arka plan süreci, izleme aralığında kendi çekirdek depolama envanterini okur. Yerleşik **Linux depolama durumu bozuldu** kuralı, doğrulanan ilk arızada kritik bir uyarı açar. Bir RAID1 aynalaması için bu üç gözlem aynı olayda görünebilir.

| Çekirdek gözlemi | Operatör yorumu |
| --- | --- |
| `md0`, `degraded=1` ve iki üyeden birinin senkronize olduğunu raporlar | Aynalama yedekliliğini kaybetmiştir. |
| `nvme1`, `state=dead` raporlar | Linux artık bu denetleyiciyi kullanamamaktadır. |
| `nvme1n1`, `sectors=0` raporlar | Ad alanı şu anda kullanılabilir bir kapasite sunmamaktadır. |

Raporlayan düğümü belirlemek için **Uyarılar** bölümünü açın. Sistem okuma erişimiyle **Depolamayı incele**, sizi doğrudan o ana bilgisayarın **Depolama** sekmesine götürür. Kimliği doğrulanmış ağ üzerinden aynı veriler için `omnitron --json system --node <node-id>` komutunu kullanın. Çekirdek arızası etkilenen aygıtları tanımlar. Bir donanım teknisyeni, arızalı bir sürücüyü yuva, denetleyici veya güç kaynağı sorunlarından ayırt etmek için bu gözlemleri kullanabilir.

Tekrarlanan örnekler aynı olayı günceller. Bağlantısı kesilmiş bir düğüm, okunamayan bir aygıt veya hâlâ yeniden oluşturulan bir aynalama kurtarmayı doğrulayamaz. Arka plan süreci etkilenen aygıtların veya ilişkili aynalamaların geri yüklendiğini gözlemlediğinde çözümlendi geçişini kaydeder. Kaynak arka plan süreci, kritik geçişleri yapılandırılmış uyarı hedefi üzerinden iletir. Denetleyici, düğüm senkronize olduğunda olayı gösterir. Önce denetleyiciyi, ardından izlenen düğümleri güncelleyin. Eski arka plan süreçleri donanım sağlığını raporlamadan boş alanı raporlayabilir.

## Süreç, sağlık ve başlatma önkoşulları {#process-health-and-start-prerequisites}

`stack list`, `stack status` ve Console, süreç yaşam döngüsünü uygulama
sağlığından ayrı gösterir. **Çalışıyor**, beklenen süreçlerin çevrimiçi
gözlemlendiği anlamına gelir; alan denetimlerinin geçtiğini kanıtlamaz.
**Sağlıklı**, **Sağlık uyarısı**, **Sağlıksız** ve **Sağlık bilinmiyor** bu
denetimleri tanımlar. Kasıtlı olarak durdurulan bir uygulama, uydurulmuş bir
yoklama hatası yerine **Çalışmıyor** sağlık durumuna sahip olur.

Yığın ayrıntısı uygulamayı, fiziksel düğümü ve başarısız veya uyarı veren
denetimleri korur. Sağlıklı bir replika, başka bir düğümdeki gözlemlenmemiş
bir replikayı gizleyemez. Eksik ölçümler ve başarısız sahip/düğüm okumaları
bilinmiyor olarak kalır. Eşzamanlı yerel yığın okuyucuları tek bir sahip
gözlemini paylaşır ve bu okuma sırasında değiştirilen bir süreç önceki sürecin
sağlığını devralamaz. CLI ve Console, `@omnitron-dev/omnitron/stack-reading`
içindeki `stackHealthReading` ve `healthLabel` aracılığıyla aynı okumayı
kullanır.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Başlatma önkoşulları** (`stack diagnose`) ayrı, salt okunur bir ön
kontroldür: başlatmanın ne gerektireceğini veya neyi değiştireceğini açıklar.
Uygulamaları başlatmaz ve gelecekteki bir başlatmanın sağlığını belirleyemez.

## Yığın altyapı sahipliği {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` ve Console'daki yığın tanılaması,
çıkarılan hizmetleri denetlemeden önce sağlama yetkisini inceler. `controller`
ve `external` altyapı sahipliği için **Altyapı sahipliği** sağlamaya/geçişlere
kimin sahip olduğunu açıklar ve uç nokta erişilebilirliği, kimlik bilgileri ve
şema gerçekten denetlenene kadar **Uygulama bağlantıları** **bilinmiyor** olarak
kalır. Düğüm, bu okumayı yeşile çevirmek için ikame veritabanları veya
kapsayıcılar oluşturmaz. Çakışan altyapı bildirimleri veya eksik bir denetleyici
kaynak bağlaması, tanılamayı bir yapılandırma nedeniyle engeller. Bkz.
[altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

## RPC bağlantısı ve çoğaltma {#rpc-connection-and-replication}

`omnitron node check <id>` komutunu çalıştırın veya **Düğümler → Tanılama**
bölümünü açın. Her ikisi de aynı bağlantı okumasını kullanır. Çalışan bir
uygulama, SSH ile erişilebilen bir makine ve kimliği doğrulanmış çalışan bir
RPC oturumu ayrı gözlemlerdir.

Yığın ve sürüm görünümleri **Envanter gözlemlendi** veya **Envanter
kullanılamıyor** bilgisini raporlar. İkincisi, denetleyicinin uygulama
sahipliğini okuyamadığı anlamına gelir; ana bilgisayarın veya aktarımın
çevrimdışı olduğunu kanıtlamaz. Topoloji o düğümü **bilinmiyor** olarak korur ve
`stack status` envanterini **gözlemlenmedi** olarak raporlar. Bağlantı hatasını
kullanılamayan bir süreç sahibinden ayırt etmek için düğüm tanılamasını
kullanın; uygulama envanteri kullanılamazken çoğaltma etkin kalabilir.

| Gözlem | Anlamı ve sonraki adım |
| --- | --- |
| Doğrudan / SSH üzerinden bağlı | Yakın tarihli RPC kalp atışı ve doğrulanmış bir hizmet kimlik bilgisi; çoğaltmayı ayrıca denetleyin |
| Açılıyor / kimlik doğrulanıyor | Bağlantı kurulumu devam ediyor |
| Bağlantı kesildi / yeniden deneniyor | Aktarım hatasını, temizleme hatasını, sonraki yeniden deneme zamanını ve deneme sayısını okuyun |
| Bayat kalp atışı | Mevcut erişilebilirlik bilinmiyor; eski bir başarılı ping mevcut sağlık değildir |
| Yakalanıyor | Teslimat etkin, ancak bekleyen en eski girdi en az 60 saniyelik |
| Teslimat etkin, yaş kullanılamıyor | Daha eski bir düğüm onayları raporlar ancak kuyruk yaşını kanıtlayamaz; gecikmeyi doğrulamak için yükseltin |
| Çoğaltma geride | Girdiler bekliyor ve 60 saniyedir onay gelmedi |
| Çoğaltma başarısız | Raporlanan okuma, alma veya onay hatasını inceleyin; kuyruktaki girdiler beklemede kalır |
| Çoğaltma bilinmiyor | Yakın tarihli kimliği doğrulanmış bir bağlantı veya taze bir çoğaltma okuması yok |

Ana düğüm normalde her 15 saniyede bir veri çeker. **Senkronize**, boş bir
kuyruk anlamına gelir. **Güncel kalma**, hem yakın tarihli bir onayı hem de 60
saniyenin altında bekleyen en eski girdiyi gerektirir. Tek başına taze bir onay
bunu kanıtlayamaz: eski ve büyük bir birikim hâlâ yakalanıyor olabilir. Kuyruk
yaşı kanıtı olmayan eski düğümler, yeşil bir senkronizasyon durumu yerine
**teslimat etkin, kuyruk yaşı kullanılamıyor** gösterir. Tanılama ayrıntısı;
`oldestPendingAgeMs`, düğüme özgü `lastSyncAgeMs` (saat kaymasını önlemek için)
ve boşta kalma süresi dahil kayan 60 saniyelik bir pencere üzerinden
`deliveryRatePerSecond` değerlerini içerir. Yalnızca yeni onaylanan satırlar
katkıda bulunur; yinelenen onaylar ilerlemeyi yenilemez. Veritabanı okuma
hataları hiçbir zaman boş bir kuyruk olarak değil, kullanılamıyor olarak
yayılır. İkincil düğümün eski `connected` alanı isteğe bağlı itme kanalını
temsil eder ve ana düğüm güdümlü çoğaltma hakkında kanıt değildir. Başarısız
bir durum isteği, nedeniyle birlikte **kullanılamıyor** olarak gösterilir.

İsteğe bağlı telemetri aktarıcısı, CLI ve Console tarafından
`@omnitron-dev/omnitron/relay-reading` içindeki `relayReading(data)`
aracılığıyla aynı şekilde yorumlanan kendi açık gözlemine sahiptir. Yerel
veritabanı toplayıcısı kullanan bir denetleyici, uzak bir aktarım gerektirmeden
**yerel veritabanı** raporlar. Durdurulmuş bir aktarıcı, eksik hedef, aktarım
hatası veya düşürülen girdiler görünür kalır. Çalışan düğümler, günlükleri ve
metrikleri kalıcı çoğaltma giden kutusunu kullandığından **uygulanamaz**
raporlar; yukarıdaki onay kanıtlarını inceleyin. Bu açık bir düğüm yanıtıdır;
hiçbir zaman eksik bir hizmet hatasından çıkarılan bir sonuç değildir. Bu
sözleşmeye sahip olmayan eski düğümler, başarısız kimlik doğrulama ve başarısız
okumalar, uydurulmuş sıfır kayıp sayaçları olmadan bir nedenle birlikte
**kullanılamıyor** olarak kalır.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron bağlantı kesme olayları ve kalp atışı hataları, 5 saniyeden 2 dakikaya
kadar geri çekilmeyle yeniden bağlanmayı tetikler. Eş ve SSH tüneli temizliği
bağımsız olarak çalışır ve beş saniyelik birleşik bir son süreye sahiptir;
böylece takılı kalan bir kapatma yeniden denemeleri devre dışı bırakamaz. Yedek
bağlantı yeniden kimlik doğrular. `authenticated` yalnızca söz konusu eş hizmet
kimlik bilgisini kabul ettikten sonra true olur ve bağlantı kesildiğinde
sıfırlanır. Eski eşten gelen yanıtlar durumunun üzerine yazamaz veya yeni işi
onaylayamaz. RPC işlemleri örtük olarak yeniden oynatılmaz; yalnızca açıkça
yeniden denenebilir, eşgüçlü işlemler yeniden denemeye dahil edilir.

`OmnitronNodes.getMeshStatus()`, `lastHeartbeat`, `lastError`, `reconnectAt`,
`reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` ve `lastPullAt` alanlarını içerir. Bu
zaman damgaları yoklamalar arasındaki garantileri değil, gözlemleri tanımlar.
Console açık bir tanılama iletişim kutusunu her beş saniyede bir yeniler ve
gizli veya meşgulken istekleri duraklatır.

## Klasik servisler ve tamamlanan işler {#classic-services-and-completed-work}

`script` aracılığıyla başlatılan uygulamalar ecosystem girdilerinde `readiness`
bildiriminde bulunur. Bu bildirim olmadan uygulamalar `readiness_not_configured`
nedeni ile `degraded` durumunda kalır: yalnızca `online` olması hazır olma
durumunu garanti etmez. Yerel bootstrap uygulamaları `hooks.onHealthCheck`
kullanır; isteğe bağlı HTTP yoklamaları (probe) bu kararı destekleyebilir.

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

Bir HTTP yoklaması beklenen durum kodunu (varsayılan olarak 200) gerektirir,
yönlendirmeleri reddeder ve isteğe bağlı olarak üst düzey JSON alanlarını
birebir eşleştirir. Bu, tüm iş operasyonlarını değil, yalnızca bildirilen
sözleşmeyi denetler. Bir ön yüz (frontend) için `expect` olmadan `/` kullanın;
bir servis için alan adı (domain) alanlarını kullanın. Yanıtlar 64 KiB ile
sınırlandırılmıştır; tanılama çıktıları hiçbir zaman yanıt gövdelerini veya URL
sorgu dizelerini içermez. URL kimlik bilgileri reddedilir.

Klasik bir arka plan çalışanı (worker) için tek bir `heartbeat` yoklaması bildirin:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Bu işten bağımsız bir zamanlayıcıyla değil, **gerçek anlamda tamamlanan işin ardından** raporlayın:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Hatalar, başarısız olan denetimlerin adları ve bir kurtarma ipucu ile birlikte
`unhealthy` olarak yayınlanmalıdır. İlk `degraded` raporu, ilk döngünün hâlâ
beklemekte olduğunu açıklayabilir. Her yazma işlemini `await` ile bekleyin;
yardımcı işlev, 0600 kipindeki bir dosyayı atomik olarak değiştirir. Rapor yolu
yapılandırılmadığında denetleyici (supervisor) dışında işlem yapmaz (no-op).
Otomatik bir sağlıklı heartbeat yoktur. Güncellik (freshness) sınırını gerçek
işi ve normal boşta kalma aralığını kapsayacak şekilde ayarlayın; eksik, bayat,
bozuk biçimli veya gelecek tarihli bir rapor hazır olma denetiminden geçemez.

Omnitron, her klasik başlatmaya `OMNITRON_HEALTH_FILE` (uygulamanın `cwd`
dizinine göre çözümlenir) ve yeni bir `OMNITRON_RUN_ID` aktarır. Sarmalayıcı
(wrapper) betikler bu değişkenleri miras almalıdır. Önceki bir başlatmadan
kalan rapor reddedilir. Diğer diller de aynı UTF-8 JSON sözleşmesini atomik
olarak yayınlayabilir:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp`, tamamlanma anındaki milisaniye cinsinden Unix zamanıdır; bu
örnekteki değeri değil, gerçek zamanı kullanın. Raporlar 1–32 adlandırılmış
denetim ve en fazla 64 KiB kabul eder. Sembolik bağlantılar (symlink) ve özel
dosyalar reddedilir. Genel bir başarısızlık, geçen denetimler arkasına
gizlenemez. Bootstrap çalışanları, heartbeat dosyaları yerine Titan'ın sağlık
kancasını (health hook) kullanır.

Ölçümler sağlık okuyucuları tarafından talep üzerine tetiklenir. Eşzamanlı
okumalar tek bir yoklamayı paylaşır; sonuçlar `intervalMs` (varsayılan 5 saniye)
boyunca önbelleğe alınır. Değişen bir yapılandırma veya yeni başlatma bu
önbelleği geçersiz kılar. Durum geçişleri `application.readiness.changed` daemon
günlük olayları üretir. CLI `health`, bildirilen `health-check` yoklamaları ve
Console aynı ölçümleri kullanır. Bir heartbeat bildirimi ekledikten sonra kanal
değişkenlerini alması için ilgili çalışanı yeniden başlatın.

### Değişmez sürümler {#immutable-releases}

Bir operatör, kurulu bir sürümü düzenlemeden HTTP hazır olma denetimi
ekleyebilir. Düğümün `~/.omnitron/config.json` dosyasında `applicationReadiness`,
tam nitelikli uygulama adlarını aynı yoklama sözleşmesiyle eşler. Örneğin:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Bu alanı mevcut daemon yapılandırmasıyla birleştirin; diğer ayarların üzerine
yazmayın. Kontrollü bir daemon yeniden başlatması ayarı etkinleştirir. Joker
karakterler ve heartbeat enjeksiyonu reddedilir. Bu mekanizma, uygulamanın kendi
hazır olma bildirimi olmadığında yedek (fallback) olarak devreye girer;
uygulamaya ait bir bildirim her zaman önceliklidir. Yerel alan (domain) sağlığı
her zaman korunur. Yeni bir uygulama sürümü kendi sözleşmesini bildirmelidir;
böylece normal dağıtım sırasında bu operatör yedeği kaldırılabilir.

## Konteyner durumu ve yığın amacı {#container-state-and-stack-intent}

Docker göstergesi, Docker'ı ve yerel yığın (stack) kayıt defterini okur. Etkin
veya çalışmakta olan bir yerel yığının konteynerleri zorunludur: eksik veya
durdurulmuş konteynerler sağlık denetiminden geçemez. Sağlıksız (`unhealthy`)
veya başlatılmakta olan (`starting`) sağlık denetimleri görünür kalır. Devre
dışı olduğu bilinen bir yerel yığının temiz biçimde durdurulmuş bir konteyneri
kasıtlı olarak etkin değil biçiminde raporlanır; önceki başarısız sağlık
denetimi güncel bir hata olarak değerlendirilmez. Bu mekanizma hiçbir zaman
konteyner başlatmaz, silmez veya yeniden oluşturmaz. Etkin yığının **güncel
mutabakat envanterinden** çıkarılmış durdurulmuş bir konteyner emekliye ayrılmış
(retired) olarak raporlanır. Yalnızca eşleşen bir yığın adı emekliliği
kanıtlamaya yetmez. Hâlâ çalışmakta olan emekliye ayrılmış bir konteyner uyarı
olarak kalır ve eksik zorunlu konteynerler sağlık denetimini başarısız kılar.

Bilinmeyen sahiplik bir uyarıdır; konteynerin gereksiz olduğunun kanıtı
değildir. Yüklenmemiş yapılandırma, kayıtlı olmayan yığınlar ve başarısız
istenen durum (desired-state) okumaları açıkça görünür kalır. Amacı
değiştirmeden önce proje yapılandırmasını, yığın başlangıcını ve konteyner
günlüklerini inceleyin. Önbelleğe alınmış bir mutabakat durumu hazır olmayı
bildirmiş olsa bile Docker'a erişilememesi göstergeyi başarısız kılar. Eşzamanlı
tüm başarısızlık nedenleri korunur.

## Alan hazır olma durumu {#domain-readiness}

Süreç durumu ile hazır olma durumu farklı soruları yanıtlar. `online`,
denetlenen sürecin çalışmakta olduğu anlamına gelir. Olay döngüsü (event loop)
çalışan bir çalışan yine de veri işleyemiyor veya iş operasyonunu
tamamlayamıyor olabilir.

Bootstrap içinde `hooks.onHealthCheck(app)` yöntemini uygulayın ve genel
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

Başarısız olan bağımlılığı veya akışı (stream) adlandırın. Kararlı hata kodunu,
gözlemlenen durumu, servis üzerindeki etkisini ve bir sonraki yararlı kontrolü
ekleyin. Bunları `checks[].message` içinde döndürün; özel bir `details` nesnesi
tanılama denetimleri olarak iletilmez. Daemon, uygulama/süreç adlarını ön ek
olarak ekler ve aynı mesajları `omnitron health <app>` komutuna ve Console'un
uygulama sağlığı görünümüne taşır.

- Yalnızca bağlantıyı değil, başarılı işi ve güncelliği yoklayın. Redis yazma
  işlemlerini OOM ile reddederken `PING` yanıtı verebilir; bir toplayıcı
  (collector) olayları alıp hiçbirini kalıcı olarak işlemeyebilir.
- Gerekli her akışı hesaba katın. Eksik sonuçlar, bayat döngüler ve okunamayan
  yanıtlar boş bir liste veya varsayılan bir durum üzerinden sağlıklı kabul
  edilmemelidir.
- Daha eski bir sağlık yapısını uyarlarken çalışanın başarısızlık kararını
  koruyun. Bağdaştırıcı (adapter) nedeni belirleyemediği için durumu yükseltmeyin.
- Başarısızlık ve kurtarma geçişlerini Titan'ın yapılandırılmış günlükleyicisiyle
  kaydedin. Kaynak kimliğini ve kanıtı ekleyin, değişmeyen sağlıklı yoklamaları
  bastırın ve gizli bilgiler ile ham istek yüklerinden kaçının.
- Sağlık durumunu yalnızca gerekli iş başarıyla tamamlandıktan sonra geri
  yükleyin. Bir kaynağı yeniden bağlamak veri penceresini birkaç dakika boyunca
  eksik bırakabilir; pencere kullanılabilir olana kadar bu açıklamayı koruyun.
  Başarısızlık kanıtını silmeyin ve eksik veri uydurmayın.

Omnitron daemon çalışma zamanını dahil etmeden başlangıç sırasında gerekli
PostgreSQL tablolarını, sütunlarını ve yabancı anahtarlarını doğrulamak için
bağımsız şema denetleyicisini `@omnitron-dev/omnitron/readiness` üzerinden içe
aktarın (`@omnitron-dev/titan-database/readiness` üzerinden yeniden dışa
aktarılır):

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

Kayıtlı deneyler için tanılama bağdaştırıcılarını değişmez çalışan
yapılarının (artifact) dışına yerleştirin. Sabitlenmiş yapıları etkinleştirme
öncesinde ve sonrasında doğrulayın ve yalnızca etkilenen çalışanı yeniden
başlatın. Operasyonel kurtarma, mevcut bir deney kimliği altında sessizce yeni
bir uygulama oluşturmamalıdır.

## Bakım görevlerini aynı sağlık sözleşmesiyle denetleyin {#supervise-maintenance-with-the-same-health-contract}

Bağımsız bir yaşam döngüsüne ihtiyaç duyduğunda altyapı bakımını bir ecosystem
uygulaması olarak bildirin. Aralıklar, çakışma önleme ve kapatma için Titan
Scheduler kullanın. `onHealthCheck` üzerinden adlandırılmış denetimler
döndürün; böylece CLI ve Console aynı politikayı, son tamamlanan denemeyi,
bağımlılık kapasitesini ve kurtarma eylemini raporlar. Tek başına bir zamanlayıcı
tetiklemesi (tick), işlemin başarılı olduğunun kanıtı değildir.

Dayanıklı bir akış ardışık düzeni (stream pipeline) için güvenli bir temizleme
politikası hem bir yaş sınırı hem de her tüketici grubunun onayını
(acknowledgement) gerektirir. Grup konumlarını ve bekleyen girdileri silme
işlemiyle atomik olarak inceleyin; önceki bir gözlemde hesaplanan bir sınır
çoktan bayatlamış olabilir. Gerekli günlük (journal) tüketicisi eksik olduğunda
temizlemeyi reddedin. Döngü başına işi sınırlayın ve kayıp bir yanıtın ardından
sınırı yeniden hesaplayarak tekrar deneyin. Yeniden kullanılabilir bir bakım
bileşenini varsayılan olarak gözlem kipine ayarlayın; etkin silme işlemini açık
bir dağıtım politikası haline getirin.

Normal yazma işlemleri reddedildiğinde bile kapasite kurtarma mümkün
kalmalıdır. Örneğin, Redis tüm yazmayı OOM ile reddederken `XADD` işlemine
bağlı satır içi akış kırpma bellek boşaltamaz. Bağımsız temizlemeyi bu gerçek
başarısızlık altında ve ayrıca bekleyen girdiler, okunmamış birikmiş işler
(backlog), birden fazla tüketici ve gözlem ile yürütme arasında tüketici
oluşturulması senaryolarıyla test edin. Bir kapasite göstergesi yazma bütçesini
okumalı ve yararlı iş yeniden başlayana kadar başarısızlığı korumalıdır.

Her başarılı yoklamayı değil, durum geçişlerini ve sınırlı iş özetlerini
günlüğe kaydedin. Yalnızca gözlem kipini ve engellenmiş temizlemeyi, verilerin
neden tutulduğunu belirten açıklamayla birlikte bozulmuş hazır olma
(`degraded`) olarak gösterin. Operasyonel politikanın değişmesi bir deneyin
kayıtlı uygulamasını değiştirmemeliyse bakımı değişmez uygulama yapılarından ayrı
tutun. Üreticinin kendi saklama (retention) sınırlarını da belgeleyin; bir bakım
koruması tüm ardışık düzenin sağlayabildiğinden daha güçlü garantiler veremez.

## Taşıma katmanından bağımsız tek sözleşme {#one-transport-independent-contract}

`@omnitron-dev/omnitron/diagnostics` üzerinden veya bağımsız bir Titan
uygulamasında `@omnitron-dev/titan/diagnostics` üzerinden içe aktarın.

- `DiagnosticFinding`: kararlı `id`, önem derecesi, başlık, kanıt ve isteğe
  bağlı çözüm önerisi.
- `DiagnosticEvent`: bir bulguya ek olarak `eventId`, zaman damgası, kaynak,
  oluşturuldu/çözüldü (`raised`/`resolved`) durumu ve isteğe bağlı
  ilişkilendirme/kaynak tanımlayıcıları.
- `DiagnosticSink.deliver(event)`: kuyruğa alındı/yinelenen alındısı döndürür
  veya reddeder.
- `describeError`: `AggregateError` ve veritabanı sürücü kodları dahil olmak
  üzere sınırlı, döngüye karşı güvenli iç içe neden biçimlendirmesi sağlar.
  `describeError(error, 0, sensitiveValues)` ayrıca mesajları veya iç içe
  nedenleri kırpmadan önce sağlanan kimlik bilgisi değerlerini sansürler; bir
  alt süreç hatası konumsal argüman olarak kimlik bilgileri içerebiliyorsa
  bunu kullanın.
- `sanitizeDiagnostic`: sözleşmeyi doğrular, alanları izin listesine göre
  filtreler, yaygın kimlik bilgisi biçimlerini sansürler ve teslimattan önce
  metni/kanıtı sınırlar.

Yalnızca operasyonel gerçekleri gönderin. Kimlik bilgisi sansürü bir savunma
katmanıdır; istek gövdelerini, kişisel verileri, SQL sabitlerini veya rastgele
üst verileri dahil etmek için bir izin değildir. Ham yığın izleri, başlıklar ve
yük (payload) nesneleri bağdaştırıcı tarafından iletilmez.

## İsteğe bağlı Titan bildirim bağdaştırıcısı {#optional-titan-notification-adapter}

Mesajlaşma uygulamalarına özgü entegrasyonlar bilinçli olarak ayrı
tutulmuştur. Evrensel köprü, yapılandırılmış bir `titan-notifications` taşıma
katmanını, kuyruğunu, yeniden deneme politikasını ve DLQ mekanizmasını kullanır.
Rakip bir teslimat motoru oluşturmaz ve açıkça bağlanıp çağrılana kadar hiçbir
şey göndermez.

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
ister. Tekilleştirme (deduplication), 24 saatlik taşıma penceresi içinde olay
kimliğini ve durum geçişini kullanır. Yeniden denemelerde aynı kimliği yeniden
kullanın. Bu pencere dışındaki teslimatlar yinelenebilir ve alıcıların eşgüçlü
(idempotent) kalması gerekir. Kuyruğa alındı alındısı yalnızca aracıyı
(broker) onaylar. Sonraki teslimatı tüketici onayı, yeniden denemeler ve DLQ
işleme belirler; uçtan uca tam olarak bir kez (exactly-once) teslimat garantisi
verilmez.

`DiagnosticDeliveryError`, tüketici bulunmadığı veya yayının onaylanmadığı
anlamına gelir. Başarısız olan bir akış, diğer akışlar kabul etmiş olsa bile
tüm çoklu dağıtımı (fan-out) reddeder. Aynı olay kimliğiyle yeniden deneyin:
onaylanmış akışlar yeniden denemeyi tekilleştirirken, başarısız akışlar olayı
kabul edebilir. Redis hataları ve geçersiz onaylar hiçbir zaman yinelenen
olarak sayılmaz. Yayınla birlikte başarısız olan bir hata gözlemcisi dahil olmak
üzere taşıma nedenleri kimlik bilgisi sansürü uygulanarak korunur. Bu, mevcut
dayanıklı bir üreticinin eşleşen tüm akışlar olayı onaylayana kadar bekleyen
kaydını tutmasına olanak tanır.

Açık tekilleştirme anahtarları, noktalama işaretlerini yüzde kodlaması
(percent encoding) yoluyla korur. Yükseltme sırasında, daha önce alt çizgi
değişimiyle dönüştürülmüş anahtarlar yeni bir aracı tekilleştirme penceresi
başlatır. Tüketici eşgüçlülüğü, bu dağıtım sınırını aşan yeniden denemeleri
kapsamalıdır.

## Mevcut Omnitron uyarı giden kutusunu bağlayın {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)`, `monitoring.alertSink` yükünü paylaşılan
sözleşmeye dönüştürür. Bunu, uyarı alıcınız (alert sink) olarak yapılandırılmış
dışa açık yöntemden çağırın. Yeniden denemeler arasında kararlı kimlikleri korur
ve tetiklenen/çözülen olaylar için ayrı olay kimlikleri üretir.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Uyarı giden kutusu (alert outbox) şu anda kritik uyarı geçişlerini
yapılandırılmış alıcılara iletir. Bu bağdaştırıcı tüm günlük satırlarını veya
çalışma zamanı bulgularını otomatik olarak iletmez. Zaman damgası
bağdaştırıcıya ulaşma anını kaydeder; özgün uyarı kimliği ilişkilendirme için
kullanılabilir durumda kalır. Mesajlaşma yönlendirmesi, kimlik bilgileri,
alıcı politikası ve eskalasyon, tüketicinin ayrıca eklemesi gereken
sorumluluklardır.

## Hata enjeksiyonu kontrol listesi {#failure-injection-checklist}

Erişim reddi, ulaşılamayan veritabanı, geri alma (rollback) hatası, eksik uyarı tüketicisi, reddedilen olay işleyicisi ve her bir geçici hatanın ardından kurtarma senaryolarını test edin. Asıl nedeni, sağlık durumunu ve çıkış kodunu kontrol edin; ardından yeniden denemelerin kesinleşmiş (committed) etkileri tekrarlamadığını doğrulayın. [Geçiş garantileri](migrations.md), tüm çerçeve katmanları tarafından kullanılan işlem (transaction) ve sağlama toplamı (checksum) sınırlarını açıklar.


## Depolama tükenmesi ve yürütme sahipliği {#storage-exhaustion-and-execution-ownership}

Başarısız olan bir arka plan durum yazma işlemi anında gözlemlenir ve yerleşik sahip (resident owner) tarafından tutulur. Bu durum işlenmemiş bir promise reddine (unhandled promise rejection) dönüşmez. Sahip anlık görüntüleri; bekleyen yazma işlemlerini, başarısız yazma sayısını ve güncel kalıcılık hatasını raporlar; `execution.state-persistence`, aynı bulguyu CLI ve Console sağlık durumunda da erişilebilir kılar. Daha sonra başarılı olan **tam** bir anlık görüntü veya temizleme işlemi, güncel durum kalıcılığını kurtarabilir. O zamana kadar sahibin durum boşaltma (state flush) işlemi reddedilir ve temiz kapanış sertifikalandırılamaz.

`log-sinks` sağlık göstergesi, arka uç hedef hatalarını ve bayt boşluklarını raporlar. `execution.log-sinks`, yerleşik sahibin eşdeğer kanıtını raporlar. Başka bir hedef dolu olduğunda sağlıklı günlükler (journals) kayıt almaya devam eder. Daha sonraki başarılı yazma işlemleri, daha önce onaylanmamış veya düşürülmüş baytları silmez ve özel aktarım hata metinleri sağlık yanıtının dışında tutulur. Tarihsel tamlık iddiasında bulunmadan önce hedef (sink) kapasitesini ve tutulan günlükleri inceleyin.

Tek başına sıfır arka uç çıkış kodu, platformun kasıtlı olarak kapatıldığını kanıtlamaz. Sahip ortadan kalktığında denetleyici (supervisor), durdurulmuş olarak çıkmadan önce gözlemlediği sahip PID'si ve mevcut ana bilgisayar önyüklemesi (host boot) ile eşleşen bir `clean:true` makbuzu gerektirir. Kirli, eksik veya bayat bir makbuz, koruyucuyu (guardian) bir mutabakat (reconciliation) gerekçesiyle engellenmiş durumda tutar; hayatta kalan uygulama süreçlerinin üzerine asla başka bir sahip başlatmaz. Denetleyicinin kendi durum dosyası yazılamazsa, özel durumu (private status) bu kalıcılık hatasını bellekte tutar.
