---
id: "tr/omnitron/resilient-control-plane"
slug: "/tr/docs/omnitron/resilient-control-plane"
title: "Dayanıklı kontrol düzlemi"
description: "Ortamlar, doğrulanmış terfi, yerleştirme, kurtarma, ölçekleme ve yetki devredilmiş altyapı operasyonları için hedef mimari."
locale: "tr"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "f960e8899d1b565c"
---

# Dayanıklı kontrol düzlemi {#resilient-control-plane}

Omnitron, operasyonel niyeti doğrulanmış altyapı durumuna dönüştürmelidir. Bir
geliştirici, operatör, güvenlik mühendisi veya ajan sonucu ve izin verilen
kısıtları seçer. Platform ise planlama, kabul, yürütme, kurtarma ve kanıt
süreçlerini üstlenir. İzlenmeyen bir kabuk komutunun etrafına kullanışlı bir düğme
eklemek bu sözleşmeyi karşılamaz.

:::info{title="Tasarım durumu — 31 Ekim 2026"}
Bu belge, hedef mimariyi ve uygulama kabul sözleşmesini tanımlar.
[Topoloji çalışma alanı](./topology.md); gözlem, taşınabilir hedef taslakları,
doğrulama ve kalıcı kabul mekanizmalarını uygular. Mevcut sürüm doğrulama, yerleşik
süreç sahipliği, Xec yürütme ve izleme bileşenleri yeniden kullanılabilir temellerdir.

Filo genelinde otomatik yerleştirme, kabul edilmiş topoloji geçişleri, yetki
devredilmiş ajan yürütmesi ve durum bilgili yük devretme (failover) bu çalışma alanı
tarafından henüz uygulanmamıştır. Aşağıdaki modeller ve politikalar bunların geliştirme
spesifikasyonunu tanımlar; halihazırda `omnitron.config.ts` içinde etkinleştirilebilen
yeni yapılandırma seçenekleri değildir.
:::

## Tek yaşam döngüsü, açık sorumluluk {#one-lifecycle-explicit-responsibility}

```mermaid
flowchart LR
  Sources["Code, Console, CLI, agents"] --> Intent["Versioned target intent"]
  Intent --> Plan["Validate and plan"]
  Evidence["Inventory, health, capacity, receipts"] --> Plan
  Policy["Identity, policy, budgets"] --> Admission["Admit exact plan"]
  Plan --> Admission
  Admission --> Journal["Durable operation and reservations"]
  Journal --> Execute["Fenced node and service adapters"]
  Execute --> Verify["Readiness and effect verification"]
  Verify --> Evidence
  Evidence --> Reconcile["Explain drift or propose repair"]
  Reconcile --> Plan
```

Uzlaştırma döngüsü olay güdümlüdür ve sınırlı periyodik envanter onarımıyla desteklenir.
Kaçırılan bir olay yakınsamayı geciktirebilir ancak sapmayı kalıcı olarak gizlememelidir.
Olaylar denetleyiciyi uyandırır; ne yapabileceğine ise yetkili durum ve operasyon günlüğü
karar verir.

Her mutasyon aynı yaşam döngüsünü izler. Alan adaptörleri yürütme ve doğrulamanın
ne anlama geldiğini belirler. Bir süreç yeniden başlatma, PostgreSQL terfisi ve yönlendirme
değişikliği yetkilendirme, günlükleme ve gözlemlenebilirliği paylaşır; ancak kurgusal
bir evrensel geri alma mekanizmasını paylaşmazlar.

| Katman | Sahiplendiği alan | Yinelememesi gereken |
| --- | --- | --- |
| Kysera | Veritabanı işlemleri, sorgu olanakları ve geçiş mekanizmaları | Altyapı yerleştirme veya düğüm yaşam döngüsü |
| Titan database | Uygulama entegrasyonu, veritabanı yaşam döngüsü, geçiş cephesi ve sağlayıcı yetenekleri | İkinci bir geçiş motoru |
| Titan core / Netron | Sözleşmeler, yetkili (principal) yayılımı, aktarım, yaşam döngüsü, tanılama ve yeniden kullanılabilir bağımlılık planlaması | Proje/ortam politikası |
| Titan PM | Yerel süreçler, havuzlar, gözetim, hazırlık durumu ve süreç içi iş akışları | Filo zamanlaması veya veri yük devretme |
| İsteğe bağlı kalıcı iş akışı olanağı | Kalıcı operasyon geçişleri, etki uzlaştırma, iptal ve telafi sözleşmeleri | Sağlayıcıya özgü SSH, SQL veya konteyner yönetimi |
| Xec | Yerel/uzak yürütme, SSH, akış, betikler ve iptal | Dağıtım kabulü veya izin politikası |
| Omnitron | Ortam niyeti, kaynaklar, yerleştirme, sürüm kabulü, onarım politikası, adaptörler ve operatör okuma modelleri | Başka bir süreç gözetmeni, SSH yığını veya genel rol motoru |
| Prism / Console / CLI | Erişilebilir etkileşim, inceleme, ilerleme ve kanıt | Bağımsız zamanlama veya yetkilendirme kararları |
| Uygulama | İş yükü/kaynak bildirimleri, hazırlık durumu, alan kurtarma ve uyumluluk sözleşmeleri | Özel dağıtım veya yeniden deneme çerçeveleri |

İsteğe bağlı yetenekleri bağımsız olarak içe aktarılabilir tutun. Temel yerel arka
plan servisi bir konsensüs servisi, ajan SDK'sı, bulut hesabı veya konteyner çalışma
zamanı gerektirmemelidir. Desteklenmeyen yetenekler keşfedilebilir olmalı ve kesin bir
plan reddine yol açmalıdır.

## Mevcut temellerin denetimi {#audit-of-the-existing-foundations}

Bu bulgular paralel bir yedek platform yerine uygulama sırasını belirler.

| Mevcut uygulama | Yeniden kullanım | Otonom yürütmeden önce kapatılması gereken sınır |
| --- | --- | --- |
| Sürüm bildirimleri, kapılar, `verifiedOn`, tasdikler ve yapıt sağlama toplamları | Doğrulanmış değişmez yapıtları terfi ettirme | Tam yerleştirme/çalışma zamanı birleşimini tasdik etme; mevcut düğüm içi tasdik, ölçmediği çok düğümlü kapsamı kasıtlı olarak reddeder |
| Yerleşik sahip ve arka uç devri | Arka ucu değiştirirken uygulama süreçlerini canlı tutma | Yerel sahip çitlemesi (fencing), kaybolan bir uzak sunucunun yazmayı durdurduğunun kanıtı değildir |
| Yığın dağıtımı ve düğüm yürütme kiraları | Mevcut ana makine dağıtım etkilerini serileştirme | Eski `project/deployed/app` kimliği ve proje başına düğüm yapılandırması, tek bir ana makinedeki keyfi yığınları/tahsisleri izole edemez |
| Titan PM havuzları | Yerel eşzamanlılık, geri çekilme (backoff) ve sağlık | Ana makine havuzları filo kapasitesine veya hata alanı yerleştirmesine karar vermez |
| Titan PM iş akışları | Aşamalar, bağımlılık sıralaması ve telafi | Yürütme durumu bellektedir; kalıcı bir kurtarma günlüğü değildir |
| Boru hattı yürütmesi | İncelenmiş revizyonlar, sınırlı çıktı, iptal ve kesintiye uğrayan çalıştırma raporlaması | Kesintiye uğrayan harici etkiler otomatik olarak yeniden oynatılamaz |
| SQLite durum deposu ve telemetri giden kutuları | Yerel kalıcılık ve bağımsız olarak onaylanmış teslimat | Bir telemetri alındısı ne bir kontrol düzlemi çoğunluğu (quorum) ne de bir iş yükünün veritabanı kurtarma kanıtıdır |
| Küme kirası ve yapılandırma eşitleme | PostgreSQL dönemleri (epoch), yönetici liderlik devri ve alıcı tarafından doğrulanmış yönetilen yığın durdurmaları ile korunan uygulamaların kurtarılması | Her ek etki, kaynak sahibi tarafından kabul edilmeyi gerektirir. Yapılandırma ve komut geçmişinin dağıtımı ayrı gereksinimlere sahiptir. |
| Mevcut roller ve `@omnitron-dev/access` | Paylaşılan rol hiyerarşisi ve izin eşleştirme | Kaynak kapsamlı yetki devri, canlı bütçeler ve adım başına izinlerin zorunlu kılınması gerekir; rol adları tek başına bunları sağlamaz |

İlgili kaynak sınırları şunlardır: `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`
ve `packages/titan-pm/src/process-workflow.ts`.

İmzalı, kira çitli ve düğüm onaylı `stack.stop` ve `stack.resume-installed`
sözleşmeleri kayıtlı düğümler için uygulanmıştır (bir eşin bağlantısını kesmek
veya yerel durumu temizlemek hiçbir zaman uzak süreçleri durdurmak sayılmaz). Eski
bağlanmamış tahsisler ve ek kontrol düzlemi mutasyonları (yeni dağıtımlar,
sağlama ve durum bilgili yük devretme) hâlâ kendi kabul kapılarını gerektirir.
Bir yürütme yolu bu sınırları karşılayana kadar, kabul edilen tüm hedef düzenlemeler
yürütülebilir yapılandırmadan izole kalır.

## Kaynak modeli {#resource-model}

Tek bir kanonik ortam modeli kullanın. Mevcut yığınlar bunun uyumluluk yüzeyi
haline gelir; yığın yöneticisinin yanında ilgisiz bir ortam zamanlayıcısı sürdürmeyin.

| Kaynak | Kararlı kimlik ve anlam |
| --- | --- |
| Proje | Sahiplik sınırı; görünen adlar kimliği değiştirmeden değişebilir |
| Ortam | `dev`, `test`, `stage`, `prod` veya başka bir ad; sürüm politikası, kotalar, bağlamalar ve erişilebilirlik hedefleri |
| İş yükü | Mantıksal uygulama/servis, yapıt referansı, çalışma zamanı adaptörü, kaynaklar, hazırlık durumu ve durum sözleşmesi |
| Kopya / tahsis | Kaynak rezervasyonlarıyla bir düğüm enkarnasyonuna yerleştirilmiş belirli bir iş yükü revizyonu |
| Düğüm | Kayıtlı makine kimliği, geçerli enkarnasyon, doğrulanmış yetenekler ve ölçülen kapasite; adresi değiştirilebilir |
| Düğüm havuzu | Uygun kaynaklar, hata alanları, yedek politikası, güven sınırları ve edinim bütçesi |
| Servis bağlaması | Yürütme sırasında gerçek uç noktalara ve gizli veri referanslarına çözümlenen mantıksal tüketici/sağlayıcı ilişkisi |
| Veri kaynağı | Depolama kimliği, çoğaltma/yedekleme sahipliği, kurtarma kanıtı, RPO ve RTO |
| Yönlendirme (Route) | Trafik veya yayın ilişkisi, güncelleme stratejisi ve hazırlık koşulları |
| Operasyon | Adımları, alındıları ve kurtarma durumuyla incelenmiş bir planı gerçekleştirme yönündeki kalıcı girişim |

Düğüm kimliği, düğüm enkarnasyonu, iş yükü kimliği, kopya yuvası ve süreç PID'si
birbirinden ayrıdır. Bir IP adresinin yeniden kullanılması, ölü bir sunucunun yürütme
yetkisini veya yazıcı kimliğini devralmamalıdır. Yedek bir düğüm yeni bir enkarnasyon
olarak kaydolur ve kabul öncesinde doğrulanır.

İstenen, kabul edilen ve gözlemlenen durumlar ayrı revizyonlardır:

- **İstenen (Desired)**, yetkili bir aktörün kabul ettiği hedefi tanımlar.
- **Kabul edilen (Admitted)**, etki üretmesine izin verilen kesin planı, yapıt kümesini,
  politika revizyonunu ve kaynak rezervasyonlarını belirtir.
- **Gözlemlenen (Observed)**, bir sahip/çalışma zamanından gelen kanıtı, gözlem
  zamanını ve güncelliğini içerir. Eksik kanıt sıfır, sağlıklı veya durdurulmuş değil,
  `unknown` olarak değerlendirilir.

Her kaynağın açık alan sahipliği vardır. Git ile yönetilen niyet, Console veya
bir ajan tarafından sessizce yeniden yazılamaz. Console buna bir değişiklik önerebilir
veya çalışma zamanı politikasına atanan alanları işletebilir. Kabul mekanizması, en son
hangi denetleyicinin yazdığına güvenmek yerine çakışmaları çözer.

## Dizüstünden üretime {#from-a-laptop-to-production}

Geliştirme yerel kaynak kodunu ve hızlı geri bildirimi kullanır. Test/stage/prod
ortamları ise ortam politikası kapsamında değişmez sürümleri tüketir. Üretime terfi,
geliştiricinin geçerli çalışma ağacından yeniden derlemek yerine aynı doğrulanmış yapıt
kimliğine başvurur. Mevcut [sürüm bildirimi ve doğrulama](./releases.md) sözleşmelerini
yeniden kullanın.

Bir yapıt kümesi; kaynak revizyonlarını, bağımlılık kilidini, platform/mimariyi,
çalışma zamanı uyumluluğunu, uygulama yapıtlarını, geçiş kümesini ve yapılandırma
şemasını tanımlamalıdır. Gizli veriler sürümlendirilmiş referanslar olarak kalır. Bir
gizli veri rotasyonu veya politika değişikliği, özet (digest) veya arayüzde değerleri
ifşa etmeden bekleyen bir planı geçersiz kılabilir.

Statik ön yüzler açık bir seçim gerektirir: tek bir değişmez paketle çalışma zamanı
yapılandırması ya da tek bir sürüm bildirimi içinde ayrı olarak derlenmiş ve tasdik
edilmiş varyantlar. Sabit kodlanmış uç noktalar içeren bir test paketinin farklı bir
üretim paketiyle bayt düzeyinde özdeş olduğu iddia edilemez. Çoklu mimari derlemeleri
de benzer şekilde aynı sürüm içinde ayrı sağlama toplamlarını korur.

Terfi, ortama özgü kapılardan geçerek ilerler: yapıt doğrulama, kapasite, veri
uyumluluğu, aday hazırlık durumu, duman testleri ve trafik kontrolleri. Tek bir
düğümden gelen sonuç her kopyayı tasdik edemez. Bir sonraki ortamı kabul etmek için
kullanılan kesin ölçümleri ve güncellik koşullarını kalıcı olarak saklayın.

Şema geçişlerini her kopya için ayrı ayrı değil, mevcut Titan database/Kysera
koordinasyon sözleşmesi altında bir kez çalıştırın. Eski ve yeni uygulama revizyonlarının
çakışmasına izin veren genişlet/daralt (expand/contract) değişikliklerini tercih edin.
Bir sürüm geri alması şema ve veri uyumluluğunu açıkça değerlendirmelidir; bir uygulama
sembolik bağlantısını değiştirmek geri döndürülemez bir geçişi geri alamaz.

## Yerleştirme ve yedek kapasite {#placement-and-reserve-capacity}

Uygunluğu sıralamadan ayırın. Yükü düşük ama uyumsuz bir makine aday değildir. Bu ayrım [Nomad'ın zamanlama modelinde](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works) de görülür: mantıksal iş ve düğüm tahsisleri ayrıdır, aday kısıtları puanlamadan önce gelir ve eşzamanlı planlar kabul çakışması kontrolleri gerektirir.

Uygunluk kontrolleri şunları içerir:

- Ortam/havuz izinleri, düğüm kimliği ve enkarnasyonu, bakım/karantina durumu.
- İşletim sistemi, mimari, çalışma zamanı sürümü ve gerekli yürütme/depolama/ağ yetenekleri.
- Bekleyen rezervasyonlar dahil CPU, bellek, disk, I/O ve diğer beyan edilen kaynaklar.
- Gerekli servislere erişilebilirlik, veri yerelliği ve depolama bağlama kısıtları.
- Hata etki alanı dağılımı, anti-afinite, zorunlu ortak konumlandırma, portlar ve kullanılabilirlik bütçesi.
- Yeterince güncel kapasite ve sağlık kanıtı; eksik ölçümler boşta olduğu anlamına gelmez.

Yalnızca uygun adayları sürümlenmiş, deterministik bir politika kullanarak sıralayın. Etkin boş kapasiteyi, baskıyı, yerelliği, hata etki alanı dağılımını, beklenen başlangıç maliyetini ve operasyonel maliyeti göz önünde bulundurun. Her puan bileşenini ve reddedilen kısıtı planda açıkça gösterin. Kararlı eşitlik bozma (tie-breaking), eşdeğer düğümler arasında açıklanamayan hareketleri önler.

Kaynak muhasebesi yönetilen rezervasyonları yönetilmeyen yükten ayırmalıdır. Aynı iş yükü için hem rezervasyonu hem kullanımı iki kez düşmeyin. İşletim sistemi boş kapasitesini ayırın ve dağıtım sırasındaki geçici çakışmaları hesaba katın. Rezervasyonları yetkili depoya işlemeden önce ölçülen yönetilmeyen yükü yenileyin ve bayat planları reddedin.

Tek başına CPU yüzdesi yetersizdir: farklı çekirdek sayılarında %90 aynı kapasite değildir ve CPU boşta olduğu için bellek kısıtlı bir servis yerleştirilemez. Kesin zorlamayı (hard enforcement) tavsiye niteliğindeki muhasebeden ayırın. Gerekli yalıtım/kaynak zorlama yeteneğine sahip olmayan bir düğüm, politikası bu garantiyi gerektiren bir iş yükünü barındıramaz.

Sıcak yedek düğümler bir olaydan önce kaydedilmiş, kimliği doğrulanmış, sağlıklı, uyumlu ve envantere dahil edilmiş olur. Soğuk/erişilemez makineler anında kullanılabilir kapasite değildir. Havuz politikası acil durum yedeğini olağan ölçekleme kapasitesinden ayırır ve kurtarmanın yedeği ne zaman tükettiğini kaydeder.

Tercih edilen hiçbir düğüm koşulları sağlamıyorsa, sınırlandırılmış bir acil durum politikası belirli bir son kullanma süresi, kaynak tavanı ve iyileştirme göreviyle farklı bir uygun düğüme geçici yerleştirmeye izin verebilir. Bu durumda bile güvenlik, veri ve minimum kullanılabilirlik kısıtları karşılanmalıdır. Planı başarılı göstermek için asla başka bir kritik servisi sessizce tahliye etmeyin veya kotasını aşmayın.

## Çakışan sahipler olmadan kurtarma {#recovery-without-competing-owners}

RPC kaybı gözlem kaybı anlamına gelir. Bir ağ bölünmesi, özgün uygulamanın kullanıcılara hizmet vermeye veya veritabanına yazmaya devam etmesine neden olabilir. Yalnızca bu kanıta dayanarak yedek bir tekil yazıcı başlatmak güvenli değildir. Kubernetes, [erişilemeyen durum bilgili bir örneği zorla silerken](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/) aynı kimlik tehlikesini belgeler.

Kurtarma sırası açıktır:

1. Başarısız bir SLO veya bayat gözlem tespit edin; süreç arızası, ana makine arızası, bağımlılık arızası, kontrol düzlemi arızası veya bilinmeyen bağlantı durumu olarak sınıflandırın.
2. Sıçrama önleme (debounce), geri çekilme (backoff) ve paylaşılan hata bütçesi uygulayın. Bağımlı tüm uygulamaları tekrar tekrar taşımak yerine çöken bir revizyonu veya arızalı bağımlılığı karantinaya alın.
3. İş yükünün durum sözleşmesinin gerektirdiği yetkiyi alın. Gerektiğinde önceki yazıcıyı yalıtın (fence); süresi dolmuş bir denetleyici kiralaması (lease) tek başına sürecin veya harici yazma işleminin durduğunu kanıtlamaz.
4. Uygun bir yedek tahsis seçin ve atomik olarak rezerve edin.
5. Doğrulanmış yapıtları ve yapılandırmayı somutlaştırın. Veriyi yalnızca sahip bağdaştırıcı ve onun beyan ettiği kurtarma kanıtı aracılığıyla kurtarın/bağlayın.
6. Başlatın; hazırlık durumunu, kimliği, bağımlılıkları ve veri tutarlılığını doğrulayın.
7. Rotaları/uç noktaları yayımlayın, erişilebilir olduğu yerlerde eski trafiği boşaltın ve değişikliği onaylayın.
8. Gözlemlenen sonucu kaydedin, geçersiz kalan rezervasyonları serbest bırakın ve tutulan kaynakları veya çözülmemiş etkileri raporlayın. Temizlik kendi başına kabul edilmiş bir eylemdir.

Bir bölünmeden geri dönen eski bir düğüm mutabakat için karantinaya alınır. Yalnızca aynı adrese sahip olduğu için eski tahsisini veya yazma yetkisini geri alamaz. Otomatik geri dönüş salınımından kaçının; acil durum yerleştirmesinden nihai konumuna taşınmak başka bir plan ve kullanılabilirlik bütçesi kontrolü gerektirir.

### Durum sözleşmeleri {#state-contracts}

| İş yükü sınıfı | Gerekli kurtarma kanıtı |
| --- | --- |
| Durumsuz istek işleyici | Doğrulanmış yapıt, hazır kopya, yönlendirme üyeliği ve yinelenmeye karşı güvenli istek davranışı |
| Kuyruk/periyodik çalışan | Kiralama/hak sahipliği, onay semantiği ve etkiler için eşgüçlülük veya tekilleştirme |
| Tekil yazıcı | Başka bir yazıcı başlamadan önce veri/kaynak otoritesi tarafından kabul edilen yalıtım (fencing) kanıtı |
| Çoğaltılmış veritabanı | Bağdaştırıcı tarafından onaylanmış dönem/lider, çoğaltma konumu, çoğunluk (quorum) politikası ve eski birincilin yalıtımı |
| Yedekten geri yüklenen servis | Doğrulanmış yedek/sağlama toplamı, geri yükleme tamamlanması, yeniden oynatma konumu ve açıkça kabul edilmiş veri kaybı sınırı |
| Kurtarma kaynağı olmayan düğüm-yerel durum | Kesin bir eksik veri nedeni ile yerleştirme engellendi |

RPO ve RTO bir konteynerin sağlığından çıkarılan vaatler değil, beyan edilen hedeflerdir. Ulaşılabilir kurtarmayı bunlara göre ölçün. PostgreSQL, Redis, nesne depolama ve diğer durum bilgili servisler kendi kurtarma protokollerini korur. Bu protokolleri genel bir birim kopyalamayla değiştirmeyin veya izleme çoğaltmasını uygulama verisi çoğaltmasıyla karıştırmayın.

## Doğru düzeyde ölçekleme {#scaling-at-the-correct-level}

Titan PM yerel havuz eşzamanlılığını kontrol eder. Omnitron filo tahsislerini ve toplam iş yükü kapasitesini kontrol eder. Her karar değişkeninin tek bir sahibi vardır. Filo politikası tahsis başına bir çalışan bütçesi belirler; böylece bağımsız yerel ve küresel denetleyiciler birbirlerinin ölçek kararlarını katlayamaz.

Kaynak baskısının yanı sıra iş yükü sinyallerini de kullanın: gecikme yüzdelik dilimleri, kuyruk yaşı/derinliği, iş hacmi, olay döngüsü doygunluğu, başlangıç maliyeti ve hata bütçesi. Politikalar minimum ve maksimum kopya sayısını, değişim hızını, kararlılık pencerelerini, bekleme süresini ve toplam kaynak maliyetini sınırlar. Kullanılamayan bir veritabanının yol açtığı büyüyen bir kuyruk sınırsız çalışan tetiklememelidir.

Bilinmeyen/bayat metrikler küçültmeyi (scale-down) engeller. Isınma ve hazırlık durumu yeni bir kopyanın ölçüm için uygun olup olmadığını belirler. Birden fazla sinyal açık birleştirme kuralları gerektirir. Kubernetes HPA, [eksik metriklerde muhafazakârlık ve kararlılık için](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) yararlı bir referans sunar; Omnitron bir yüzde formülünü körü körüne kopyalamak yerine kendi karar girdilerini ve sınırlarını açıkça ortaya koymalıdır.

İş yükü ölçeğini düğüm ediniminden ayırın. Önce uygun kayıtlı kapasiteyi kullanın; ardından onaylı yedekleri tüketin. Sağlayıcıya özgü makine tedariki isteğe bağlıdır ve kendi maliyet, kimlik bilgisi ve hata etki alanı politikasını gerektirir. Fiziksel sunucu (bare-metal), sanal ve konteyner tabanlı iş yükleri zorunlu bir bulut entegrasyonu olmadan ifade edilebilir kalır.

## Kalıcı işlemler ve kontrol düzlemi kullanılabilirliği {#durable-operations-and-control-plane-availability}

Bir işlem günlüğü değiştirilemez niyeti ve her durum geçişini kaydeder. Asgari kayıt; işlem/adım kimliklerini, aktör/yetkilendirmeyi, hedef kimliklerini ve enkarnasyonlarını, hedeflenen nesli, yapıt ve argüman özetlerini, politika revizyonunu, kaynak rezervasyonlarını, otorite dönemini (epoch), son teslim süresini, deneme sayısını, beklenen etkileri ve kurtarma sözleşmesini içerir.

Kabulü, rezervasyonları, işlem durumunu ve gönderim giden kutusu (dispatch-outbox) kaydını atomik olarak kalıcı hale getirin. Kaybolan bir yanıt işlem kimliğine göre mutabık kılınır. İletim teslimatını yeniden denemek bir isteği tekrarlayabilir; düğümün kalıcı alındısı bunu yeni bir etkiden ayırt edilebilir kılar. Tam olarak bir kez (exactly-once) harici yürütme vaat etmeyin: bağdaştırıcılar başka bir denemeden önce ya kararlı bir etki kimliğini tekilleştirmeli ya da mevcut sonucunu belirlemelidir.

Yararlı işlem durumları `planned`, `admitted`, `executing`, `verifying`, `succeeded`, `failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` ve `needs-intervention` şeklindedir. Bir son teslim süresi aşımı `unknown` üretebilir. Yürütücü neyin durduğunu onaylayana kadar iptal yalnızca bir istektir. Telafi (compensation), kendi alındılarına ve arızalarına sahip ayrı bir işlemdir; çözülmemiş bir etkiyle eşzamanlı çalışmamalıdır.

Depolama/mutabakat sözleşmeleri uygulandıkça mevcut Titan iş akışı mekanizmalarını yeniden kullanın ve isteğe bağlı bir kalıcı yürütme olanağına çıkarın. Mevcut süreç içi PM cephesini (facade) uyumlu tutun. Omnitron içinde başka bir DAG çalıştırıcısı, Console içinde başka bir zamanlayıcı veya bellek içi bir harita tarafından desteklenen kalıcı iş akışı iddiası eklemeyin.

Otorite deposu iki açık kipi destekler:

| Kip | Garanti ve sınırlama |
| --- | --- |
| Yerel / tek denetleyici | Tek bir otorite üzerinde SQLite işlemleri ve kalıcı alındılar; mevcut iş yükleri denetleyici yeniden başlatmasından sağ çıkar, ancak otorite makinesinin kaybı geri yükleme gerektirir |
| HA denetleyici | Tek bir yetkili işlemsel geçmiş, karşılaştır-ve-değiştir (compare-and-swap) kabulü, monotonik yalıtım dönemleri (fencing epochs) ve sertifikalı yük devretme semantiği; otorite olmadan değişiklik yapılmaz |

HA sağlayıcısı, çoğaltma/yük devretme yapılandırması bu sözleşmeyi karşıladığında Titan database/Kysera üzerinden bağımsız olarak işletilen bir PostgreSQL dağıtımını kullanabilir. İsteğe bağlı yerleşik konsensüs destekli bir sağlayıcı yeni bir zorunlu bağımlılık değil, başka bir uygulamadır. Mevcut seçim sınıfının etrafında ikinci bir basitleştirilmiş konsensüs algoritması kurmayın. Depo yetenekleri ürün adından çıkarılmamalı, doğrulanmalıdır. [etcd'nin belgelenmiş garantileri](https://etcd.io/docs/v3.6/learning/api_guarantees/), yetkili okumaların, onaylanmış yazmaların ve eşzamansız izlemelerin neden farklı garantiler olduğunu gösterir.

Yürütme dönemleri (epochs) etki sahibi tarafından denetlenir ve kalıcı hale getirilir. Geçerli bir JWT veya bir denetleyicinin lider olduğuna inanması yetersizdir. Bir düğümde durum geri alma, otorite deposu geri yükleme ve düğüm yeniden kaydı, açık enkarnasyon/dönem mutabakatı gerektirir. Kontrol deposu ve önyükleme yolu yalnızca kullanılamayan denetleyicinin önce başlatması gereken bir uygulamaya bağlı olamaz.

## Güvenlik ve ajan eşdeğerliği {#security-and-agent-parity}

Mevcut rol/izin sistemini genişletin; yalnızca ajanlara özel bir izin listesi eklemeyin. Kaynak kapsamı organizasyon/proje, ortam, iş yükü, düğüm havuzu, veri kaynağı ve işlemi kapsar. Yetenekler okuma, tasarlama, kabul etme, yürütme, iptal etme, yükseltme, boşaltma, politika değiştirme ve tutulan kaynakları yok etme işlemlerini birbirinden ayırır.

Bir ajanın etkin yetkisi; sahibinin mevcut haklarının, yetkilendirmenin, çalıştırmaya özgü kapsamın, son kullanma süresinin, bütçelerin ve politikanın kesişimidir. Onay, gerekli bir onay koşulunu sağlar; eksik bir izni vermez. Yetkiyi kabul sırasında ve her ayrıcalıklı etkide yeniden kontrol edin. Yetki iptali gelecekteki etkileri engeller ve halihazırda yürütülmekte olan işler için beyan edilen sınırlandırma politikasını devreye sokar. Bkz. [yetkilendirilmiş işlemler](./agents.md).

Düğüm bir makine kimliği ve doğrulanmış bir güven ilişkisiyle kaydolur. İletim kimliğini gönderici düğüm kimliğine bağlayın; seçim/kontrol mesajlarının kimliğini doğrulayın; kısa ömürlü yürütme kimlik bilgilerini hedef kitle, kaynaklar, işlem ve dönem ile sınırlandırın. HA otomasyonundan önce anonim üyelik iddialarına ve geniş ölçüde yeniden kullanılabilir düğüm imzalama gizli anahtarlarına olan bağımlılığı kaldırın.

Planlar etkileri ve kaynak kimliklerini gizli değerler olmadan gösterir. Gizli bilgiler yürütme sırasında ayrıcalıklı aracı (broker) tarafından çözümlenir ve günlüklerden, alındılardan ve dışa aktarımlardan sansürlenir. Keyfi bir SSH/betik işlemi hedef hesabının işletim sistemi yetkisini taşır; yalnızca bir API çağrısına sarıldığı için dar bir “tek bir servisi onar” iznini devralamaz.

Denetim niyeti etkilerden önce gelir ve sonuç doğrulamayı izler. Kalıcı otorite günlüğü işlemi kaydediyorsa aranabilir bir denetim kopyası geçici olarak kullanılamayabilir; yetkili günlüğün arızalanması yeni etkileri engeller. Güvenlik denetimini saklama politikası kapsamında bağımsız bir hedefe (sink) aktarın. Yerel ekleme-yalnız (append-only) bir tablo ana makine yöneticisine karşı kurcalamaya dayanıklı değildir.

## Ürün etkileşimi {#product-interaction}

Console ortam çalışma alanı; kapsamı, hedeflenen sürüm neslini ve mevcut sağlık durumunu büyük başlıkları yinelemeden görünür tutmalıdır. Aynı kaynak modeli üzerinde mantıksal iş yükü, fiziksel yerleşim, veri bağımlılığı ve yönlendirme görünümleri sunun. Çizgi stilleri ve denetçi kanıtları; beyan edilen, gözlemlenen ve bilinmeyen ilişkileri birbirinden ayırır.

Bir ortam seçildiğinde doğrulanmış sürümü, erişilebilirliği, kapasite/rezerv baskısı ve etkin işlemleri gösterilir. Bir iş yükünü düzenlemek; replikalar, kaynak gereksinimleri, çalışma zamanı, bağlamalar ve politika için kompakt bir denetçi açar. Bir yerleşimi sürüklemek taslak bir öneri oluşturur; bunu yalnızca gözden geçirilmiş ve kabul edilmiş bir plan yürütebilir.

Gözden geçirme ekranı; seçilen ve reddedilen düğümleri, kaynak farklarını, etkilenen trafiği, erişilebilirlik etkisini, veri kurtarma gereksinimlerini ve telafi sınırlarını sunar. Yürütme aşaması gerçek adım ilerlemesini, zaman damgalarını ve makbuzları gösterir. Bilinmeyen işler, bir sonraki güvenli tanılama eylemiyle birlikte görünür kalır. Süresi tahmin edilemeyen bir işlem için sahte bir yüzde gösterilmez.

Prism/MUI odak yönetimini, duyarlı denetçileri ve klavye komutlarını kullanın. Aynı anlamsal işlem kimlikleri ve yapılandırılmış hatalar CLI JSON çıktısını ve ajan araçlarını besler. Kaydedilmiş görünümler, klavye kısayolları ve topoloji düzeni kullanıcı tercihleridir; altyapıyı değiştirmezler. Tüm filoyu her panelden ayrı ayrı yoklamak yerine artımlı olay güncellemelerini ve birleştirilmiş envanter okumalarını tercih edin.

## Dağıtık giriş ve servis yayınlama {#distributed-ingress-and-service-publication}

Model; ağ geçitlerini, kaynak servisleri, koruma çalışanlarını ve yayın denetleyicilerini sıradan tipli iş yükleri ve ilişkiler olarak destekler. Trafik kenarını kontrol/yayın kenarından ayırın: bir Onionbalance yayıncısı, istek yolundaki bir HTTP vekil sunucusu değildir. [Tasarımı](https://tpo.pages.torproject.net/onion-services/onionbalance/design/), bu adaptör sınırını belirler. Tor giriş noktası savunmaları ile HTTP proof-of-work doğrulaması farklı metriklere ve politikalara sahip farklı mekanizmalardır.

Rota adaptörleri güvenli güncelleme/geri alma, yayılım ve hazırlık denetimlerini beyan eder. Rezerv kapasite ve bağımsız hata alanları koruma çalışanları için de geçerlidir. Koruma yükü, kontrol düzleminin son kaynaklarını tüketmemeli veya kaynak izolasyonunu sessizce atlamamalıdır. Her isteğe bağlı adaptör, fiilen uyguladığı yetenekleri raporlar.

## Teslimat kapıları {#delivery-gates}

| Aşama | Etkinleştirilmeden önce gereken sonuç |
| --- | --- |
| Gözlem ve hedef çalışma alanı | Düğüm bazlı nitelikli kanıtlar; bilinmeyen durumlar; kapalı şemalar; eşzamanlı düzenleme koruması; örtük çalışma zamanı değişikliği olmaması |
| Kalıcı yürütme | Paylaşılan iş akışı çekirdeği, kalıcı adımlar/giden kutusu/makbuzlar, açık belirsizlik yönetimi, düğüm tarafından doğrulanan etki sahipliği, tahsis açısından güvenli adlar ve kapsamlı uzak yaşam döngüsü |
| Durumsuz yerleşim ve onarım | Rezervasyonlar, güncel kapasite, hata alanları, hazırlık/yönlendirme, çitlenmiş yürütme, sınırlı rezerv kullanımı ve yeniden başlatma kurtarması |
| Durumlu kurtarma | Servis bazlı adaptörler; test edilmiş yedeklemeler/çoğaltma; RPO/RTO kanıtı; eski yazıcı çitlemesi; kanıt yetersiz olduğunda ret |
| HA otoritesi | Sertifikalı depo semantiği, çoklu denetleyici çekişme testleri, kalıcı dönemler, bölünme yönetimi ve bağımsız önyükleme/geri yükleme |
| Uyarlanabilir ölçeklendirme ve edinim | Kararlı çoklu sinyal politikası, yerel/küresel bütçe koordinasyonu, maliyet sınırları, küçültme güvenliği ve açıklanabilir kararlar |

Varsayılan olarak gözlem ve gözden geçirilmiş planları kullanın. Ortam başına sınırlı otomatik eylemleri yalnızca ilgili adaptör ve politika kendi kapısından geçtikten sonra etkinleştirin. Desteklenmeyen bir işlem, eksik kalmış “başarılı” bir dağıtım olarak değil, açık bir yetenek reddi olarak kalır.

Doğrulama matrisi; kaybolan istekleri/yanıtları, yinelenen teslimatı, işleme öncesi/sonrası çökmeyi, aynı adreste düğüm değişimini, ağ bölünmelerini ve bayat liderleri, saat sapmasını, dolu diskleri, süresi dolmuş/iptal edilmiş izinleri, bayat metrikleri, port çakışmalarını, eşzamanlı rezervasyonları, bozuk yapıtları, başarısız göçleri, geç kalan işleyicileri, başarısız telafileri ve eski bir yazıcının geri dönmesini kapsamalıdır. Aynı senaryoları CLI ve Console üzerinden uygulayın ve kontrol düzlemi yükseltmeleri sırasında ilgisiz uygulamaların çalışmaya devam ettiğini kanıtlayın.

Bir ilk uygulama; duyurulan yetenek kümesi doğrulandığında, desteklenmeyen durumları açıkça belirtildiğinde ve kurtarma prosedürleri saklanan kanıtları yeniden üretebildiğinde yayınlanabilir durumdadır. Endüstriyel kalite, tek seferde sunulan kontrol veya adaptör sayısı değil, bu garantilerin gücü ve netliğidir.

## Çok projeli dağıtım denetimi ve tasarımı {#multi-project-deployment-audit-and-design}

Kontrol düzlemi; sahiplik için proje kaydını, hedeflenen ortam için bir yığını, yapıt için bir bildirim özetini ve yürütme için bir düğüm kimliği ile sahip dönemini kullanır. İnsan operatörler ve ajanlar aynı kimliği doğrulanmış Netron yöntemlerini kullanır. Bir hedef birden fazla projeyi barındırabilir. Paylaşılan altyapının açık bir sahibi ve tüketicileri olmalıdır.

| Sınır | Uygulanan davranış | Operasyonel etki |
| --- | --- | --- |
| Kaynak ve derleme | Gönderilen bir derleme proje ve SDK revizyonlarını sabitler. Denetleyici farklı projeleri sınırlı yuvalarda zamanlar. Her iş kendi günlüklerine, iptaline ve derleme dizinine sahiptir. | Bir derleme çalışırken başka bir ekip gönderim yapabilir. Aynı proje için yinelenen bir gönderim, mevcut işini tanımlar. |
| Derleyici kapasitesi | Yuvaları dolu bir denetleyicide işler FIFO sırasıyla bekler. İş kaydı denetleyici değişiminden sağ çıkar. | CLI ve Console kuyruğa alınmış, çalışan, durdurulmuş, başarısız olmuş, kesintiye uğramış ve tamamlanmış sonuçları gösterir. Eksik bir tamamlanma makbuzu inceleme gerektirir. |
| Yapıt aktarımı | Bir denetleyici derlemesi, kontrol edilmiş yapıtlarını yapılandırılmış S3 uyumlu bir depoya yayınlayabilir ve dizin özetini kaydedebilir. Çekme işlemi, sürümü alıcı katalogda kullanıma sunmadan önce dosyaları dizine göre doğrular ve bildirimi kabul eder. | Bir derleyici ve bir dağıtım denetleyicisi aynı depoya erişebilmelidir. Her konaktaki bir loopback MinIO uç noktası farklı kovalara işaret edebilir. |
| Hedef kabulü | Sürüm denetimi ve yığın başlatma; kaynak, kapı, çalışma zamanı ve yerleşim denetimlerini paylaşır. Dondurulmuş bir uygulama kendi SDK'sını sağlar. | Test ve üretim farklı yerleşimlere sahip olabilir. Süreçleri değiştirmeden önce eksik sürüm baytlarını, farklılaşan kaynak girdilerini ve uyumsuz bir çalışma zamanını tanılayın. |
| Değişiklik sahipliği | Denetleyici, etkilenen düğümler için yenilenebilir dağıtım kiraları alır. Belirsiz bir uzak komut, bağlantı kopması boyunca yürütme çitini korur. | Farklı düğümler bağımsız yazıcıları kabul eder. Paylaşılan bir konaktaki yerel değişiklikler şu anda sıralanır. Değişmez bir dağıtım, diğer tüm hedef kiralarını serbest bırakırken tanımlanmış bir tutucuyu bekleyebilir. Zaman aşımı, önceki işlemin gözlemlenmesini gerektirir. |
| Veri ve geri alma | Göç sağlama toplamları, dağıtım geçmişi, çalışma zamanı başlatma kanıtı ve uygulama hazırlığı ayrı gözlemlerdir. | Doğrulanmış önceki bir yapıtı yalnızca veri uyumluluğunu kontrol ettikten sonra yeniden uygulayın. Eklemeli bir göç geri almadan sağ çıkabilir. Onayı olmayan eski bir süreç bildirilmemiş olarak gösterilir. |
| Gözetim | Yerleşik bir sahip, uyumlu arka uç devir teslimi boyunca uygulama süreçlerini canlı tutar. Sahip değişiminin kendi yaşam döngüsü ve yetenek denetimleri vardır. | Başka bir ekip platform güncellemesini nitelendirirken bir uygulama ekibi uyumlu bir düğüme dağıtım yapabilir. Paylaşılan bir sahibin değiştirilmesi, kendi gözden geçirilmiş bakım penceresini gerektirir. |

### Paylaşılan bir konakta izolasyon {#isolation-on-a-shared-host}

Alıcı düğüm, her proje ve yığın için altyapı beyanını, gözlemlenen durumu ve servis kimlik bilgilerini saklar. Mevcut denetleyiciler yalnızca dağıtım için beyan edilen veritabanı, önbellek ve depolama kimlik bilgilerini ister. Birden fazla tahsisi barındıran bir düğümde kapsamı olmayan bir kimlik bilgisi isteği reddedilir. Konteyner adları, çakışan yayınlanmış portlar ve yazılabilir bir kullanıcıya sahip paylaşılan bağlama kaynağı, başka bir kayıtlı tahsisle çakışır. Paylaşılan salt okunur bağlamalar kullanılabilir kalır. Devir teslimde devralınan doğrulanmış tek kapsamlı bir altyapı örneği, özgün yığınına hizmet vermeye devam edebilir.

Bir derleme yuvası zamanlamayı, iptali ve derleme dizinini izole eder. Kayıtlı proje kodu yine de derleyici OS hesabıyla yürütülür. Birbirine güvenmeyen projeler için ayrı derleyiciler ve test kaynakları kullanın. Denetleyici operatör rolleri şu anda kayıtlı projeleri kapsar. Düğüm sağlama ve yazılabilir altyapı hâlâ konak düzeyinde bir kira kullanır. Kayıtlı bir kümedeki alıkonulan uygulama kurtarma işlemi ayrı imzalı işlemlere sahiptir. Dağıtım adaptörü, yeni bir uzak sürümü kabul edebilmeden önce alıcı çitlemesi gerektirir.

### Paylaşılan bir konakta bağımsız işlemler için gereksinimler {#requirements-for-independent-operations-on-a-shared-host}

Mevcut münhasır yerel yazma kirası, yürütme servisi sağlama veya girişi değiştirme gibi konak genelindeki işlemleri de korur. Bunu güvenli biçimde kısaltmak, alıcının her değişikliğin yazma kümesini kanıtlamasını gerektirir. Uygulama yuvaları ve kimlik bilgileri bir projeye ve yığına aittir. Yayınlanan bir port, bağlı bir adrese ve protokole aittir. Bir veritabanı göçü, fiziksel bir veritabanına ve göç ad alanına aittir. Paylaşılan bir sistem servisi veya biriminin tek bir beyan edilmiş sahibi vardır. Birden fazla denetleyici, bu kaynakları deterministik bir sırada edinmeli ve bir değişikliği uygulamadan önce alıcıda sahipliği yeniden doğrulamalıdır.

Bir dağıtım işlemi; kimliği doğrulanmış başlatıcı yetkilisini, projesini ve yığınını, değişmez bildirimini ve önceki seçimini, gözlemlenen sahip dönemini, kaynak kümesini ve aşama bazlı makbuzlarını korumalıdır. Kurtarma öncelikle tamamlanmış her etkiyi gözlemler. Bir çalışan, bir okumayı veya içerik adresli bir yüklemeyi yeniden deneyebilir. Belirsiz bir göçü, süreç durdurmayı veya trafik geçişini yinelemek, sahip servisle mutabakat gerektirir. İstemciler aynı işlem kimliğine güvenle yeniden bağlanabilir.

Mevcut derleme denetleyicide veya açıkça yapılandırılmış yerel bir CI derleyicisinde çalışır. Bir derlemeyi kayıtlı bir Linux çalışanına otomatik olarak yönlendirmek için beyan edilmiş bir derleme ortamı, güven politikası, kaynak sınırları ve taşınabilir bir kaynak revizyonu gerekir. Özel bir işlemenin tek kaynağı geliştirme makineleri olabilir. Bir çalışan, derleme ortamında proje kodunu yürütmeden önce sağlanan Git revizyonunu ve kayıt defteri kilidini doğrulamalıdır. Çalışan uygulama kimlik bilgileri bu ortamın dışında kalmalıdır.

### Kabul senaryoları {#acceptance-scenarios}

* İki proje gönderin, kuyruktaki üçüncü bir işi iptal edin ve CLI ile Console üzerinden bağımsız ilerleme ve çıkış durumlarını gözlemleyin.
* Nihai bir bildirim yazıldıktan sonra ve bir iş sonucu teslim edilmeden önce denetleyiciyi değiştirin. Sonucu bildirimden kurtarın. Bildirim yoksa kesintiyi görünür kılın.
* Dolu bir hedefe ikinci bir yazma girişiminde bulunun. Başka bir değişiklik başlatmadan tutucuyu ve kapsamı raporlayın. Ayrık bir hedefe yapılan dağıtım devam edebilir.
* Durum değiştiren bir istekten sonra ve yanıtından önce RPC bağlantısını kesin. Çiti koruyun, yeniden bağlanın ve devam etmeden önce kaydedilen etkiyi inceleyin.
* Gerçek Node çalıştırılabilir dosyası ve ABI üzerinde ileri ve geri geçişleri uygulayın. Kabul edilen yapıtı, uygulama hazırlığını, veritabanı göç defterini ve geri yüklenen trafiği bağımsız olarak doğrulayın.
