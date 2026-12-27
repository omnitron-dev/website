---
id: "tr/omnitron/resilient-control-plane"
slug: "/tr/docs/omnitron/resilient-control-plane"
title: "Dayanıklı kontrol düzlemi"
description: "Ortamlar, doğrulanmış sürüm terfisi, yerleştirme, kurtarma, ölçekleme ve yetki devredilmiş altyapı operasyonları için hedef mimari."
locale: "tr"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "2c27fb0ba0b39d4e"
---

# Dayanıklı kontrol düzlemi {#resilient-control-plane}

Omnitron, operasyonel niyeti doğrulanmış altyapı durumuna dönüştürmelidir. Bir
geliştirici, operatör, güvenlik mühendisi veya ajan sonucu ve izin verilen
kısıtları seçer. Planlama, kabul (admission), yürütme, kurtarma ve kanıt sorumluluğu
platforma aittir. İzlenmeyen bir kabuk komutunun etrafına pratik bir düğme eklemek
bu sözleşmeyi karşılamaz.

:::info{title="Tasarım durumu — 31 Ekim 2026"}
Bu belge hedef mimariyi ve uygulama kabul sözleşmesini tanımlar.
[Topoloji çalışma alanı](./topology.md) gözlem, taşınabilir hedef taslakları,
doğrulama ve kalıcı kabul özelliklerini uygular. Mevcut sürüm doğrulaması, yerleşik
süreç sahipliği (resident process ownership), Xec yürütmesi ve izleme yeniden
kullanılabilir temellerdir.

Filo genelinde otomatik yerleştirme, kabul edilmiş topoloji geçişleri, yetki
devredilmiş ajan yürütmesi ve durum bilgili (stateful) yük devretme (failover) bu
çalışma alanı tarafından uygulanmaz. Aşağıdaki modeller ve politikalar bunların
geliştirilmesini tanımlar; henüz `omnitron.config.ts` içinde etkinleştirilebilen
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

Mutabakat (reconciliation) döngüsü olay güdümlüdür ve sınırlı periyodik envanter
onarımıyla desteklenir. Kaçırılan bir olay yakınsamayı geciktirebilir, ancak sapmayı
kalıcı olarak gizlememelidir. Olaylar denetleyiciyi uyandırır; ne yapabileceğine ise
yetkili durum ve operasyon günlüğü (journal) karar verir.

Her değişiklik (mutasyon) aynı yaşam döngüsünü izler. Alan adaptörleri yürütme ve
doğrulamanın ne anlama geldiğini belirler. Bir sürecin yeniden başlatılması, PostgreSQL
terfisi ve yönlendirme (route) değişikliği yetkilendirme, günlükleme ve gözlemlenebilirliği
paylaşır; ancak hayali bir evrensel geri alma (rollback) mekanizmasını paylaşmaz.

| Katman | Sahip olduğu sorumluluklar | Tekrar etmemesi gerekenler |
| --- | --- | --- |
| Kysera | Veritabanı işlemleri (transaction), sorgu olanakları ve göç (migration) mekanizması | Altyapı yerleştirme veya düğüm (node) yaşam döngüsü |
| Titan database | Uygulama entegrasyonu, veritabanı yaşam döngüsü, göç cephesi (facade) ve sağlayıcı yetenekleri | İkinci bir göç motoru |
| Titan core / Netron | Sözleşmeler, principal yayılımı (propagation), aktarım (transport), yaşam döngüsü, tanılama ve yeniden kullanılabilir bağımlılık planlaması | Proje/ortam politikası |
| Titan PM | Yerel süreçler, havuzlar (pool), gözetim (supervision), hazırlık durumu (readiness) ve süreç içi iş akışları | Filo zamanlaması veya veri yük devretmesi (failover) |
| İsteğe bağlı dayanıklı iş akışı olanağı | Kalıcı operasyon geçişleri, etki mutabakatı, iptal ve telafi (compensation) sözleşmeleri | Sağlayıcıya özgü SSH, SQL veya konteyner yönetimi |
| Xec | Yerel/uzak yürütme, SSH, akış (streaming), betikler ve iptal | Dağıtım kabulü veya izin politikası |
| Omnitron | Ortam niyeti, kaynaklar, yerleştirme, sürüm kabulü, onarım politikası, adaptörler ve operatör okuma modelleri | Başka bir süreç gözetmeni, SSH yığını veya genel amaçlı rol motoru |
| Prism / Console / CLI | Erişilebilir etkileşim, inceleme, ilerleme ve kanıt | Bağımsız zamanlama veya yetkilendirme kararları |
| Uygulama | İş yükü/kaynak bildirimleri, hazırlık durumu, alan kurtarma ve uyumluluk sözleşmeleri | Özel dağıtım veya yeniden deneme çerçeveleri |

İsteğe bağlı yetenekleri bağımsız olarak içe aktarılabilir tutun. Temel yerel arka
plan servisi (daemon); bir mutabakat (consensus) servisi, ajan SDK'sı, bulut hesabı
veya konteyner çalışma zamanı gerektirmemelidir. Desteklenmeyen yetenekler
keşfedilebilir olmalı ve net bir plan reddine yol açmalıdır.

## Mevcut temellerin denetimi {#audit-of-the-existing-foundations}

Bu bulgular, paralel bir ikame platform yerine uygulama sırasını belirler.

| Mevcut uygulama | Yeniden kullanım | Otonom yürütmeden önce kapatılması gereken sınır |
| --- | --- | --- |
| Sürüm manifestleri, kapılar (gate), `verifiedOn`, tasdikler (attestation) ve yapıt sağlama toplamları (checksum) | Doğrulanmış değişmez (immutable) yapıtları terfi ettirme | Tam yerleştirme/çalışma zamanı kombinasyonunu tasdik edin; mevcut düğüm içi tasdik, ölçmediği çok düğümlü kapsamı bilinçli olarak reddeder |
| Yerleşik sahip (resident owner) ve arka uç (backend) devri | Arka ucu değiştirirken uygulama süreçlerini canlı tutma | Yerel sahip çitlemesi (fencing), kayıp bir uzak sunucunun yazmayı durdurduğunun kanıtı değildir |
| Yığın (stack) dağıtımı ve düğüm yürütme kiraları (lease) | Mevcut konak (host) dağıtım etkilerini serileştirme | Eski `project/deployed/app` kimliği ve proje bazlı düğüm yapılandırması, tek bir konak üzerindeki keyfi yığınları/tahsisleri izole edemez |
| Titan PM havuzları | Yerel eşzamanlılık, geri çekilme (backoff) ve sağlık | Konak havuzları filo kapasitesine veya arıza alanı yerleştirmesine karar vermez |
| Titan PM iş akışları | Aşamalar, bağımlılık sıralaması ve telafi | Yürütme durumu bellek içindedir; kalıcı bir kurtarma günlüğü değildir |
| Ardışık düzen (pipeline) yürütmesi | Gözden geçirilmiş revizyonlar, sınırlı çıktı, iptal ve kesintiye uğrayan çalıştırma raporlaması | Kesintiye uğrayan dış etkiler otomatik olarak yeniden oynatılamaz |
| SQLite durum deposu ve telemetri giden kutuları (outbox) | Yerel dayanıklılık ve bağımsız olarak onaylanan teslimat | Bir telemetri alındısı ne bir kontrol düzlemi çoğunluğu (quorum) ne de bir iş yükünün veritabanı kurtarmasının kanıtıdır |
| Küme kirası (cluster lease) ve yapılandırma eşitlemesi | PostgreSQL dönemleri (epoch), yönetici liderlik aktarımı ve alıcı tarafından doğrulanmış yönetilen yığın durdurmaları ile elde tutulan uygulamaların kurtarılması | Her ek etki, kendi kaynak sahibi tarafından kabul gerektirir. Yapılandırma ve komut geçmişinin dağıtımı ayrı gereksinimlere sahiptir. |
| Mevcut roller ve `@omnitron-dev/access` | Paylaşılan rol hiyerarşisi ve izin eşleştirme | Kaynak kapsamlı yetki devri, canlı bütçeler ve adım bazlı izinlerin zorunlu kılınması gerekir; rol adları tek başına bunları sağlamaz |

İlgili kaynak sınırları şunlardır: `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`
ve `packages/titan-pm/src/process-workflow.ts`.

Mevcut uzak durdurma yolu da düğüm onaylı bir yaşam döngüsü sözleşmesine ihtiyaç
duyar: ana düğümün (master) eş (peer) bağlantısını kesmek veya yerel durumunu temizlemek,
uzak süreçleri durdurmak sayılmaz. Hiçbir otomatik geçiş bu kısayola dayanamaz. Bir
yürütme yolu bu sınırları karşılayana kadar kabul edilen tüm hedef düzenlemeler
çalıştırılabilir yapılandırmadan izole edilir.

## Kaynak modeli {#resource-model}

Tek bir kanonik ortam modeli kullanın. Mevcut yığınlar (stack) bunun uyumluluk yüzeyi
haline gelir; yığın yöneticisinin yanında ilişkisiz bir ortam zamanlayıcısı tutmayın.

| Kaynak | Kararlı kimlik ve anlamı |
| --- | --- |
| Proje | Sahiplik sınırı; görünen adlar kimliği değiştirmeden değişebilir |
| Ortam | `dev`, `test`, `stage`, `prod` veya başka bir ad; sürüm politikası, kotalar, bağlamalar (binding) ve erişilebilirlik hedefleri |
| İş yükü (Workload) | Mantıksal uygulama/servis, yapıt referansı, çalışma zamanı adaptörü, kaynaklar, hazırlık durumu ve durum sözleşmesi |
| Kopya (Replica) / tahsis | Kaynak rezervasyonlarıyla bir düğüm enkarnasyonuna yerleştirilmiş belirli bir iş yükü revizyonu |
| Düğüm (Node) | Kayıtlı makine kimliği, mevcut enkarnasyon, doğrulanmış yetenekler ve ölçülmüş kapasite; adresi değiştirilebilir |
| Düğüm havuzu | Uygun kaynaklar, arıza alanları, yedek politikası, güven sınırları ve edinim bütçesi |
| Servis bağlaması | Yürütme sırasında gerçek uç noktalara ve gizli bilgi (secret) referanslarına çözümlenen mantıksal tüketici/sağlayıcı ilişkisi |
| Veri kaynağı | Depolama kimliği, çoğaltma/yedekleme sahipliği, kurtarma kanıtı, RPO ve RTO |
| Yönlendirme (Route) | Trafik veya yayınlama ilişkisi, güncelleme stratejisi ve hazırlık koşulları |
| Operasyon | Adımları, alındıları ve kurtarma durumuyla birlikte gözden geçirilmiş bir planı gerçekleştirme yönündeki kalıcı girişim |

Düğüm kimliği, düğüm enkarnasyonu, iş yükü kimliği, kopya yuvası (slot) ve süreç
PID'si birbirinden ayrıdır. Bir IP adresinin yeniden kullanılması, ölü bir sunucunun
yürütme yetkisini veya yazıcı kimliğini devralmamalıdır. Yedek bir düğüm yeni bir
enkarnasyon olarak kaydolur ve kabul öncesinde doğrulanır.

İstenen (Desired), kabul edilen (Admitted) ve gözlemlenen (Observed) durumlar ayrı revizyonlardır:

- **İstenen (Desired)**, yetkili bir aktörün kabul ettiği hedefi tanımlar.
- **Kabul edilen (Admitted)**, etki üretmesine izin verilen tam planı, yapıt kümesini,
  politika revizyonunu ve kaynak rezervasyonlarını belirtir.
- **Gözlemlenen (Observed)**, bir sahip/çalışma zamanından gelen kanıtı, gözlem
  zamanını ve güncelliğini (freshness) içerir. Eksik kanıt sıfır, sağlıklı veya
  durdurulmuş değil, `unknown` (bilinmiyor) olarak kabul edilir.

Her kaynağın açık alan sahipliği vardır. Git ile yönetilen niyet, Console veya bir
ajan tarafından sessizce yeniden yazılamaz. Console bunun için bir değişiklik önerebilir
ya da çalışma zamanı politikasına atanmış alanlar üzerinde işlem yapabilir. Çakışmaları
en son hangi denetleyicinin yazdığına güvenmek yerine kabul (admission) mekanizması çözer.

## Dizüstü bilgisayardan üretime {#from-a-laptop-to-production}

Geliştirme ortamı yerel kaynak kodu ve hızlı geri bildirimi kullanır. Test/stage/prod
ortamları ise ortam politikası altında değişmez sürümleri tüketir. Üretime (production)
terfi, geliştiricinin mevcut çalışma ağacından yeniden derlemek yerine aynı doğrulanmış
yapıt kimliğine başvurur. Mevcut [sürüm manifesti ve doğrulama](./releases.md)
sözleşmelerini yeniden kullanın.

Bir yapıt kümesi; kaynak revizyonlarını, bağımlılık kilidini (lock), platform/mimariyi,
çalışma zamanı uyumluluğunu, uygulama yapıtlarını, göç (migration) kümesini ve
yapılandırma şemasını tanımlamalıdır. Gizli bilgiler (secret) sürümlendirilmiş
referanslar olarak kalır. Bir gizli bilgi rotasyonu veya politika değişikliği,
değerleri özet (digest) veya kullanıcı arayüzünde (UI) açığa çıkarmadan bekleyen
bir planı geçersiz kılabilir.

Statik ön yüzler (frontend) açık bir seçim gerektirir: tek bir değişmez paketle
(bundle) çalışma zamanı yapılandırması ya da tek bir sürüm manifesti içinde ayrı
ayrı derlenmiş ve tasdiklenmiş varyantlar. İçine sabit uç noktalar gömülmüş bir
test paketinin, farklı bir üretim paketiyle bayt düzeyinde özdeş olduğu iddia
edilemez. Çoklu mimari (multi-architecture) derlemeleri de benzer şekilde aynı
sürüm içinde farklı sağlama toplamları tutar.

Terfi, ortama özgü kapılardan geçerek ilerler: yapıt doğrulaması, kapasite, veri
uyumluluğu, aday hazırlık durumu, duman (smoke) testleri ve trafik kontrolleri.
Tek bir düğümden alınan sonuç her kopyayı tasdik edemez. Bir sonraki ortamı kabul
etmek için kullanılan kesin ölçümleri ve güncellik koşullarını kalıcı hale getirin.

Şema göçlerini her kopya için bir kez değil, mevcut Titan database/Kysera koordinasyon
sözleşmesi altında bir kez çalıştırın. Eski ve yeni uygulama revizyonlarının
çakışmasına (overlap) izin veren genişlet/daralt (expand/contract) değişikliklerini
tercih edin. Bir sürüm geri alması, şema ve veri uyumluluğunu açıkça değerlendirmelidir;
bir uygulama sembolik bağını (symlink) değiştirmek geri döndürülemez bir göçü geri alamaz.

## Yerleşim ve yedek kapasite {#placement-and-reserve-capacity}

Uygunluğu (feasibility) sıralamadan ayırın. Düşük yüklü ancak uyumsuz bir makine aday değildir. Bu ayrım [Nomad'ın zamanlama modelinde](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works) de görülür: mantıksal iş ve düğüm tahsisleri ayrıdır, aday kısıtları puanlamadan önce gelir ve eşzamanlı planlar kabul çakışması denetimleri gerektirir.

Uygunluk denetimleri şunları içerir:

- Ortam/havuz izinleri, düğüm kimliği ve enkarnasyonu, bakım/karantina durumu.
- İşletim sistemi, mimari, çalışma zamanı sürümü ve gerekli yürütme/depolama/ağ yetenekleri.
- Bekleyen rezervasyonlar dahil CPU, bellek, disk, I/O ve diğer beyan edilen kaynaklar.
- Gerekli servislere erişilebilirlik, veri yerelliği ve depolama bağlama kısıtları.
- Hata alanı (failure-domain) dağılımı, karşıt yakınlık (anti-affinity), zorunlu ortak yerleşim (co-location), portlar ve erişilebilirlik bütçesi.
- Yeterince güncel kapasite ve sağlık kanıtı; eksik ölçümler boşta olduğu anlamına gelmez.

Yalnızca uygun adayları sürümlendirilmiş, deterministik bir politika kullanarak sıralayın. Etkin boşluk payını (headroom), baskıyı, yerelliği, hata alanı dağılımını, beklenen başlatma maliyetini ve operasyonel maliyeti göz önünde bulundurun. Planda her puan bileşenini ve reddedilen kısıtı açıkça gösterin. Kararlı eşitlik bozma (tie-breaking), eşdeğer düğümler arasında açıklanamayan yer değiştirmeleri önler.

Kaynak muhasebesi, yönetilen rezervasyonları yönetilmeyen yükten ayırmalıdır. Aynı iş yükü için hem rezervasyonu hem de kullanımı iki kez düşmeyin. İşletim sistemi boşluk payını ayırın ve dağıtım (rollout) sırasındaki geçici çakışmaları hesaba katın. Ölçülen yönetilmeyen yükü yenileyin ve rezervasyonları yetkili depoda (authoritative store) kalıcı hale getirmeden önce bayat planları reddedin.

Tek başına CPU yüzdesi yetersizdir: farklı çekirdek sayılarında %90 aynı kapasite değildir ve bellek kısıtlı bir servis yalnızca CPU boşta diye yerleştirilemez. Katı zorlamayı (hard enforcement) tavsiye niteliğindeki muhasebeden ayırın. Gerekli yalıtım/kaynak zorlama yeteneğine sahip olmayan bir düğüm, politikası bu garantiyi gerektiren bir iş yükünü barındıramaz.

Sıcak yedek (warm reserve) düğümler, bir olaydan önce kaydedilmiş, kimliği doğrulanmış, sağlıklı, uyumlu ve envantere dahil edilmiş düğümlerdir. Soğuk/erişilemeyen makineler anında kullanılabilir kapasite değildir. Havuz politikası, acil durum yedeğini olağan ölçeklendirme kapasitesinden ayırır ve kurtarmanın yedeği ne zaman tükettiğini kayıt altına alır.

Tercih edilen hiçbir düğüm koşulu sağlamıyorsa, sınırlandırılmış bir acil durum politikası; adı konmuş bir son geçerlilik süresi, kaynak tavanı ve iyileştirme göreviyle farklı bir uygun düğüme geçici yerleşime izin verebilir. Yine de güvenlik, veri ve minimum erişilebilirlik kısıtlarını karşılamalıdır. Planın başarılı görünmesi için asla başka bir kritik servisi sessizce tahliye etmeyin veya kotasını aşmayın.

## Rakip sahipler olmadan kurtarma {#recovery-without-competing-owners}

RPC kaybı, gözlem kaybı anlamına gelir. Bir ağ bölünmesi (network partition), orijinal uygulamanın kullanıcılara hizmet vermeye veya veritabanına yazmaya devam etmesine yol açabilir. Yalnızca bu kanıta dayanarak yedek bir tekil yazıcı (single writer) başlatmak güvenli değildir. Kubernetes, [erişilemeyen durum bilgili bir örneği zorla silerken](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/) aynı kimlik tehlikesini belgeler.

Kurtarma sırası açıktır:

1. Başarısız bir SLO veya bayat gözlem tespit edin; süreç arızasını, ana makine arızasını, bağımlılık arızasını, kontrol düzlemi arızasını veya bilinmeyen bağlantıyı sınıflandırın.
2. Gecikmeli tetikleme (debounce), geri çekilme (backoff) ve paylaşılan bir hata bütçesi uygulayın. Bağımlı her uygulamayı tekrar tekrar taşımak yerine çöken bir revizyonu veya arızalı bağımlılığı karantinaya alın.
3. İş yükünün durum sözleşmesinin (state contract) gerektirdiği yetkiyi edinin. Gerektiğinde önceki yazıcıyı izole edin (fence); süresi dolmuş bir denetleyici kirası (lease), tek başına o sürecin veya harici yazma işleminin durduğunu kanıtlamaz.
4. Uygun bir yedek tahsis seçin ve atomik olarak rezerve edin.
5. Doğrulanmış yapaylıkları (artifacts) ve yapılandırmayı somutlaştırın. Veriyi yalnızca sahip olan adaptör ve onun beyan edilen kurtarma kanıtı aracılığıyla kurtarın/bağlayın.
6. Başlatın ve hazırlık durumunu, kimliği, bağımlılıkları ve veri tutarlılığını doğrulayın.
7. Rotaları/uç noktaları yayınlayın, erişilebilir olan yerlerde eski trafiği boşaltın (drain) ve değişikliği onaylayın.
8. Gözlemlenen sonucu kaydedin, geçerliliğini yitirmiş rezervasyonları serbest bırakın ve alıkonulan kaynakları veya çözülmemiş etkileri raporlayın. Temizlik, kendi başına kabul edilmiş bir eylemdir.

Bir bölünmeden geri dönen eski bir düğüm, mutabakat için karantinaya alınır. Yalnızca aynı adrese sahip olduğu için eski tahsisini veya yazma yetkisini geri alamaz. Otomatik geri dönüş (failback) salınımından kaçının; acil durum yerleşiminden nihai konumuna taşınmak başka bir plan ve erişilebilirlik bütçesi denetimi gerektirir.

### Durum sözleşmeleri {#state-contracts}

| İş yükü sınıfı | Gerekli kurtarma kanıtı |
| --- | --- |
| Durumsuz istek işleyici | Doğrulanmış yapaylık, hazır replika, yönlendirme üyeliği ve yinelenmeye karşı güvenli istek davranışı |
| Kuyruk/periyodik çalışan | Kira/talep sahipliği, onaylama (acknowledgment) semantiği ve etkiler için idempotency veya tekilleştirme |
| Tekil yazıcı (Single writer) | Başka bir yazıcı başlamadan önce veri/kaynak otoritesi tarafından kabul edilen izolasyon (fencing) kanıtı |
| Replikasyonlu veritabanı | Adaptör onaylı dönem/lider (term/leader), replikasyon konumu, çoğunluk (quorum) politikası ve eski birincil (primary) izolasyonu |
| Yedekten geri yüklenen servis | Doğrulanmış yedek/sağlama toplamı (checksum), geri yükleme tamamlanması, yeniden oynatma konumu ve açıkça kabul edilmiş veri kaybı sınırı |
| Kurtarma kaynağı olmayan düğüm-yerel durum | Kesin bir eksik veri gerekçesiyle yerleşim engellenir |

RPO ve RTO, bir konteynerin sağlığından çıkarılan vaatler değil, beyan edilen hedeflerdir. Ulaşılabilir kurtarmayı bunlara göre ölçün. PostgreSQL, Redis, nesne depolama ve diğer durum bilgili servisler kendi kurtarma protokollerini korur. Bu protokolleri genel bir birim (volume) kopyasıyla değiştirmeyin veya izleme replikasyonunu uygulama verisi replikasyonuyla karıştırmayın.

## Doğru düzeyde ölçeklendirme {#scaling-at-the-correct-level}

Titan PM yerel havuz eşzamanlılığını kontrol eder. Omnitron ise filo tahsislerini ve toplam iş yükü kapasitesini kontrol eder. Her karar değişkeninin tek bir sahibi vardır. Filo politikası tahsis başına bir çalışan (worker) bütçesi belirler; böylece bağımsız yerel ve küresel denetleyiciler birbirinin ölçek kararlarını katlayarak büyütemez.

Kaynak baskısının yanı sıra iş yükü sinyallerini de kullanın: gecikme yüzdelikleri, kuyruk yaşı/derinliği, iş hacmi (throughput), olay döngüsü (event-loop) doygunluğu, başlatma maliyeti ve hata bütçesi. Politikalar minimum ve maksimum replika sayısını, değişim hızını, kararlılık pencerelerini, soğuma süresini (cooldown) ve toplam kaynak maliyetini sınırlar. Erişilemeyen bir veritabanının yol açtığı büyüyen bir kuyruk, sınırsız çalışan tetiklememelidir.

Bilinmeyen/bayat metrikler küçülmeyi (scale-down) engeller. Isınma (warm-up) ve hazırlık durumu, yeni bir replikanın ölçüm için uygun olup olmadığını belirler. Birden fazla sinyal açık birleştirme kuralları gerektirir. Kubernetes HPA, [eksik metrik ihtiyatlılığı ve kararlılık için yararlı bir referans](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/) sunar; Omnitron körü körüne bir yüzde formülünü kopyalamak yerine kendi karar girdilerini ve sınırlarını açıkça ortaya koymalıdır.

İş yükü ölçeğini düğüm ediniminden ayırın. Önce uygun kayıtlı kapasiteyi kullanın; ardından onaylı yedekleri tüketin. Sağlayıcıya özgü makine sağlama isteğe bağlıdır ve kendi maliyet, kimlik bilgisi ve hata alanı politikasını gerektirir. Fiziksel sunucu (bare-metal), sanal ve konteyner tabanlı iş yükleri zorunlu bir bulut entegrasyonu olmaksızın ifade edilebilir kalır.

## Kalıcı işlemler ve kontrol düzlemi erişilebilirliği {#durable-operations-and-control-plane-availability}

Bir işlem günlüğü (operation journal), değişmez niyeti ve her durum geçişini kaydeder. Asgari kayıt; işlem/adım kimliklerini, aktör/yetkilendirmeyi, hedef kimliklerini ve enkarnasyonlarını, istenen nesli (generation), yapaylık ve argüman özetlerini (digests), politika revizyonunu, kaynak rezervasyonlarını, otorite dönemini (authority epoch), son teslim zamanını (deadline), deneme sayısını, beklenen etkileri ve kurtarma sözleşmesini içerir.

Kabulü, rezervasyonları, işlem durumunu ve gönderim-giden kutusu (dispatch-outbox) kaydını atomik olarak kalıcı hale getirin. Kaybolan bir yanıt işlem kimliğiyle uzlaştırılır. İletim teslimatını yeniden denemek bir isteği tekrarlayabilir; düğümün kalıcı alındısı bunu yeni bir etkiden ayırt edilebilir kılar. Tam olarak bir kez (exactly-once) harici yürütme vaat etmeyin: adaptörler başka bir denemeden önce ya kararlı bir etki kimliğini tekilleştirmeli ya da mevcut sonucunu belirlemelidir.

Kullanışlı işlem durumları `planned`, `admitted`, `executing`, `verifying`, `succeeded`, `failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` ve `needs-intervention` şeklindedir. Bir son teslim zamanı aşımı `unknown` üretebilir. İptal, yürütücü neyin durduğunu onaylayana kadar yalnızca bir istektir. Telafi (compensation), kendi alındılarına ve başarısızlıklarına sahip ayrı bir işlemdir; çözülmemiş bir etkiyle eşzamanlı olarak çalışmamalıdır.

Depolama/uzlaştırma sözleşmeleri uygulandıkça mevcut Titan iş akışı mekanizmalarını yeniden kullanın ve isteğe bağlı bir kalıcı yürütme olanağına çıkarın. Mevcut süreç içi PM cephesini (facade) uyumlu tutun. Omnitron içinde başka bir DAG çalıştırıcısı, Console içinde başka bir zamanlayıcı veya bellek içi bir eşleme (in-memory map) ile desteklenen bir kalıcı iş akışı iddiası ortaya koymayın.

Yetki deposu (authority store) iki açık modu destekler:

| Mod | Garanti ve kısıtlama |
| --- | --- |
| Yerel / tek denetleyici | Tek bir otorite üzerinde SQLite işlemleri ve kalıcı alındılar; mevcut iş yükleri denetleyici yeniden başlatmalarında hayatta kalır, ancak otorite makinesinin kaybı yedekten geri yükleme gerektirir |
| HA denetleyici | Tek bir yetkili işlemsel geçmiş, compare-and-swap kabulü, monotonik izolasyon (fencing) dönemleri ve sertifikalı yük devretme (failover) semantiği; otorite olmadan mutasyon yapılmaz |

HA sağlayıcısı, replikasyon/yük devretme yapılandırması bu sözleşmeyi karşıladığında Titan veritabanı/Kysera aracılığıyla bağımsız olarak işletilen bir PostgreSQL dağıtımını kullanabilir. İsteğe bağlı yerleşik bir mutabakat (consensus) destekli sağlayıcı, yeni bir zorunlu bağımlılık değil, başka bir uygulamadır. Mevcut seçim (election) sınıfı etrafında ikinci bir basitleştirilmiş mutabakat algoritması inşa etmeyin. Depo yetenekleri ürün adından çıkarılmamalı, doğrulanmalıdır. [etcd'nin belgelenmiş garantileri](https://etcd.io/docs/v3.6/learning/api_guarantees/), yetkili okumaların, onaylanmış yazmaların ve eşzamansız izlemelerin neden farklı garantiler olduğunu gösterir.

Yürütme dönemleri (execution epochs) etki sahibi tarafından denetlenir ve kalıcı hale getirilir. Geçerli bir JWT veya bir denetleyicinin lider olduğuna inanması yetersizdir. Bir düğümde durum geri alma, yetki deposu geri yükleme ve düğüm yeniden kaydı, açık enkarnasyon/dönem uzlaştırması gerektirir. Kontrol deposu ve önyükleme (bootstrap) yolu, yalnızca erişilemeyen denetleyicinin önce başlatması gereken bir uygulamaya bağlı olamaz.

## Güvenlik ve ajan eşitliği {#security-and-agent-parity}

Mevcut rol/izin sistemini genişletin; yalnızca ajanlara özel bir izin listesi (allowlist) eklemeyin. Kaynak kapsamı; organizasyon/proje, ortam, iş yükü, düğüm havuzu, veri kaynağı ve işlemi kapsar. Yetenekler okuma, tasarlama, kabul etme, yürütme, iptal etme, terfi ettirme (promoting), boşaltma (draining), politika değiştirme ve alıkonulan kaynakları imha etmeyi birbirinden ayırır.

Bir ajanın etkin yetkisi; sahibinin mevcut hakları, yetkilendirme, çalıştırmaya özgü kapsam, son geçerlilik süresi, bütçeler ve politikanın kesişimidir. Onay, gerekli bir onay koşulunu karşılar; eksik bir izni vermez. Kabul sırasında ve her ayrıcalıklı etkide yetkiyi yeniden denetleyin. Yetki iptali gelecekteki etkileri engeller ve halihazırda yürütülmekte olan işler için beyan edilen sınırlandırma (containment) politikasını çağırır. Bkz. [yetkilendirilmiş işlemler](./agents.md).

Düğüm, bir makine kimliği ve doğrulanmış bir güven ilişkisiyle kaydolur. İletim kimliğini gönderen düğüm kimliğine bağlayın; seçim/kontrol mesajlarının kimliğini doğrulayın; kısa ömürlü yürütme kimlik bilgilerini hedef kitle (audience), kaynaklar, işlem ve dönemle sınırlandırın. HA otomasyonundan önce anonim üyelik iddialarına ve geniş ölçüde yeniden kullanılabilir düğüm imzalama gizli anahtarlarına olan bağımlılığı kaldırın.

Planlar, gizli değerler olmaksızın etkileri ve kaynak kimliklerini gösterir. Gizli değerler (secrets) yürütme sırasında ayrıcalıklı aracı (broker) tarafından çözümlenir ve günlüklerden, alındılardan ve dışa aktarımlardan sansürlenir. Keyfi bir SSH/betik işlemi, hedef hesabının işletim sistemi yetkisini taşır; yalnızca bir API çağrısına sarıldığı için dar kapsamlı bir “tek bir servisi onar” iznini devralamaz.

Denetim niyeti etkilerden önce gelir ve sonuç doğrulamayı izler. Kalıcı yetki günlüğü işlemi kaydettiği sürece aranabilir bir denetim kopyası geçici olarak erişilemez olabilir; yetkili günlüğün başarısız olması yeni etkileri engeller. Güvenlik denetimini saklama politikası kapsamında bağımsız bir hedefe (sink) aktarın. Yerel yalnızca ekleme yapılabilen (append-only) bir tablo, bir ana makine yöneticisine karşı kurcalamaya dayanıklı (tamper-proof) değildir.

## Ürün etkileşimi {#product-interaction}

Console ortam çalışma alanı, büyük başlıkları yinelemeden kapsamı, hedeflenen nesli ve mevcut sağlık durumunu görünür tutmalıdır. Aynı kaynak modeli üzerinde mantıksal iş yükü, fiziksel yerleşim, veri bağımlılığı ve yönlendirme görünümleri sunun. Çizgi stilleri ve denetçi kanıtları; beyan edilen, gözlemlenen ve bilinmeyen ilişkileri birbirinden ayırır.

Bir ortam seçildiğinde doğrulanmış sürümü, erişilebilirliği, kapasite/rezerv baskısı ve etkin işlemleri gösterilir. Bir iş yükünü düzenlemek; kopyalar, kaynak gereksinimleri, çalışma zamanı, bağlamalar ve ilke için kompakt bir denetçi açar. Bir yerleşimi sürüklemek taslak bir öneri oluşturur; bunu yalnızca gözden geçirilip kabul edilmiş bir plan yürütebilir.

Gözden geçirme ekranı seçilen ve reddedilen düğümleri, kaynak farklarını, etkilenen trafiği, erişilebilirlik etkisini, veri kurtarma gereksinimlerini ve telafi sınırlarını sunar. Yürütme sırasında gerçek adım ilerlemesi, zaman damgaları ve alındılar gösterilir. Bilinmeyen işler, bir sonraki güvenli tanılama eylemiyle birlikte görünür kalır. Süresi kestirilemeyen bir işlem için sahte bir yüzde gösterilmez.

Prism/MUI odak yönetimini, duyarlı denetçileri ve klavye komutlarını kullanın. CLI JSON çıktısını ve ajan araçlarını da aynı anlamsal işlem kimlikleri ile yapılandırılmış hatalar yönlendirir. Kayıtlı görünümler, klavye kısayolları ve topoloji düzeni kullanıcı tercihleridir; altyapıyı değiştirmezler. Tüm filoyu her panelden ayrı ayrı yoklamak yerine artımlı olay güncellemelerini ve birleştirilmiş envanter okumalarını tercih edin.

## Dağıtık giriş ve servis yayınlama {#distributed-ingress-and-service-publication}

Model; ağ geçitlerini, kaynak servisleri, koruma çalışanlarını ve yayın denetleyicilerini sıradan tiplendirilmiş iş yükleri ve ilişkiler olarak destekler. Trafik sınırını kontrol/yayın sınırından ayırın: bir Onionbalance yayıncısı, istek yolundaki bir HTTP vekil sunucusu değildir. Bu bağdaştırıcı sınırına [tasarımı](https://tpo.pages.torproject.net/onion-services/onionbalance/design/) yön verir. Tor giriş noktası savunmaları ile HTTP iş kanıtı (proof-of-work) sınaması, farklı metriklere ve ilkelere sahip ayrı mekanizmalardır.

Yönlendirme bağdaştırıcıları güvenli güncelleme/geri alma, yayılım ve hazırlık kontrollerini beyan eder. Rezerv kapasite ve bağımsız hata alanları koruma çalışanları için de geçerlidir. Koruma yükü, kontrol düzleminin son kaynaklarını tüketmemeli veya kaynak izolasyonunu sessizce aşmamalıdır. İsteğe bağlı her bağdaştırıcı, fiilen uyguladığı yetenekleri raporlar.

## Teslimat kapıları {#delivery-gates}

| Aşama | Etkinleştirilmeden önce gereken sonuç |
| --- | --- |
| Gözlem ve hedef çalışma alanı | Düğüm bazında nitelendirilmiş kanıtlar; bilinmeyen durumlar; kapalı şemalar; eşzamanlı düzenleme koruması; örtük çalışma zamanı değişikliği olmaması |
| Kalıcı yürütme | Paylaşılan iş akışı çekirdeği, kalıcı hale getirilmiş adımlar/giden kutusu/alındılar, açık belirsizlik yönetimi, düğüm doğrulamalı etki sahipliği, tahsis çakışmasından korunan adlar ve kapsamı belirlenmiş uzak yaşam döngüsü |
| Durumsuz yerleşim ve onarım | Rezervasyonlar, güncel kapasite, hata alanları, hazırlık/yönlendirme, çitlenmiş yürütme, sınırlı rezerv kullanımı ve yeniden başlatma kurtarması |
| Durumlu kurtarma | Servis başına bağdaştırıcılar; test edilmiş yedeklemeler/çoğaltma; RPO/RTO kanıtları; eski yazıcının çitlenmesi; kanıt yetersiz olduğunda işlemin reddedilmesi |
| Yüksek erişilebilirlik (HA) yetkisi | Sertifikalı depo semantiği, çoklu denetleyici çekişme testleri, kalıcı dönemler (epoch), bölünme yönetimi ve bağımsız önyükleme/geri yükleme |
| Uyarlanabilir ölçeklendirme ve kaynak edinimi | Kararlı hale getirilmiş çoklu sinyal ilkesi, yerel/küresel bütçe koordinasyonu, maliyet sınırları, küçültme güvenliği ve açıklanabilir kararlar |

Varsayılan olarak gözlem ve gözden geçirilmiş planlarla ilerleyin. Ortam bazında sınırlı otomatik eylemleri yalnızca ilgili bağdaştırıcı ve ilke kendi kapısından geçtikten sonra etkinleştirin. Desteklenmeyen bir işlem, yarım kalmış bir “başarılı” dağıtım olarak değil, açık bir yetenek reddi olarak kalır.

Doğrulama matrisi; kayıp istek/yanıtları, yinelenen teslimatı, işleme (commit) öncesi/sonrası çökmeyi, aynı adreste düğüm değişimini, ağ bölünmelerini ve bayat liderleri, saat kaymasını, dolu diskleri, süresi dolmuş/iptal edilmiş izinleri, bayat metrikleri, port çakışmalarını, eşzamanlı rezervasyonları, bozuk yapıtları, başarısız geçişleri, geç kalan işleyicileri, başarısız telafiyi ve eski bir yazıcının geri dönmesini kapsamalıdır. Aynı senaryoları CLI ve Console üzerinden uygulayın ve kontrol düzlemi yükseltmeleri sırasında ilgisiz uygulamaların çalışmaya devam ettiğini kanıtlayın.

Bir ilk uygulama; duyurulan yetenek kümesi doğrulandığında, desteklenmeyen durumları açıkça belirtildiğinde ve kurtarma prosedürleri depolanan kanıtları yeniden üretebildiğinde yayınlanabilir durumdadır. Endüstriyel kalite, aynı anda sunulan kontrol veya bağdaştırıcı sayısında değil, bu güvencelerin sağlamlığında ve netliğindedir.

## Çoklu proje dağıtım denetimi ve tasarımı {#multi-project-deployment-audit-and-design}

Kontrol düzlemi; sahiplik için bir proje kaydı, hedeflenen ortam için bir yığın (stack), yapıt için bir bildirim özeti (manifest digest) ve yürütme için bir düğüm kimliği ile sahip dönemi (owner epoch) kullanır. İnsan operatörler ve ajanlar aynı kimlik doğrulamalı Netron yöntemlerini kullanır. Bir hedef birden fazla projeye ev sahipliği yapabilir. Paylaşılan altyapı, açık bir sahip ve tüketiciler gerektirir.

| Sınır | Uygulanan davranış | Operasyonel sonuç |
| --- | --- | --- |
| Kaynak ve derleme | Gönderilen bir derleme, proje ve SDK revizyonlarını sabitler. Denetleyici farklı projeleri sınırlı yuvalara zamanlar. Her iş kendi günlüklerine, iptal mekanizmasına ve derleme dizinine sahiptir. | Bir derleme sürerken başka bir ekip yeni bir derleme gönderebilir. Aynı proje için yinelenen bir gönderim, mevcut işini tanımlar. |
| Derleyici kapasitesi | Yuvaları dolu bir denetleyicide işler FIFO sırasıyla bekler. İş kaydı, denetleyici değişiminden sağ çıkar. | CLI ve Console; kuyrukta, çalışıyor, durduruldu, başarısız, kesintiye uğradı ve tamamlandı sonuçlarını gösterir. Eksik bir tamamlanma alındısı inceleme gerektirir. |
| Yapıt aktarımı | Bir denetleyici derlemesi, doğrulanmış yapıtlarını yapılandırılmış S3 uyumlu bir depoya yayınlayabilir ve dizin özetini kaydedebilir. Çekme işlemi, sürümü alıcı katalogda görünür kılmadan önce dosyaları dizine göre doğrular ve bildirimi kabul eder. | Bir derleyici ile bir dağıtım denetleyicisi aynı depoya erişebilmelidir. Her ana bilgisayardaki yerel geri dönüş (loopback) MinIO uç noktası farklı paketlere (bucket) işaret edebilir. |
| Hedef kabulü | Sürüm kontrolü ile yığın başlatma; kaynak, kapı, çalışma zamanı ve yerleşim kontrollerini paylaşır. Dondurulmuş bir uygulama kendi SDK'sını sağlar. | Test ve üretim ortamları farklı yerleşimlere sahip olabilir. Süreçleri değiştirmeden önce eksik sürüm baytlarını, farklılaşan kaynak girdilerini ve uyumsuz çalışma zamanını tanılama ile tespit edin. |
| Değişiklik sahipliği | Denetleyici, etkilenen düğümler için yenilenebilir dağıtım kiraları alır. Belirsiz bir uzak komut, bağlantı kopması boyunca yürütme çitini korur. | Farklı düğümler bağımsız yazıcıları kabul eder. Paylaşılan bir ana bilgisayardaki yerel değişiklikler şu anda sıraya alınır. Değişmez bir dağıtım, diğer tüm hedef kiralarını serbest bırakırken belirlenmiş bir kira sahibini bekleyebilir. Zaman aşımı durumunda önceki işlemin gözlemlenmesi gerekir. |
| Veri ve geri alma | Geçiş sağlama toplamları, dağıtım geçmişi, çalışma zamanı başlatma kanıtları ve uygulama hazırlığı ayrı gözlemlerdir. | Önceki doğrulanmış bir yapıtı yalnızca veri uyumluluğunu kontrol ettikten sonra yeniden uygulayın. Eklemeli bir geçiş geri alma sonrasında varlığını sürdürebilir. Doğrulama kaydı olmayan eski bir süreç raporlanmamış olarak gösterilir. |
| Gözetim | Yerleşik bir sahip, uyumlu arka uç devri boyunca uygulama süreçlerini canlı tutar. Sahip değişiminin kendi yaşam döngüsü ve yetenek kontrolleri vardır. | Başka bir ekip platform güncellemesini doğrularken bir uygulama ekibi uyumlu bir düğüme dağıtım yapabilir. Paylaşılan bir sahibin değiştirilmesi, kendi gözden geçirilmiş bakım penceresini gerektirir. |

### Paylaşılan bir ana bilgisayarda izolasyon {#isolation-on-a-shared-host}

Alıcı düğüm, her proje ve yığın için altyapı beyanını, gözlemlenen durumu ve servis kimlik bilgilerini tutar. Mevcut denetleyiciler yalnızca dağıtım için beyan edilen veritabanı, önbellek ve depolama kimlik bilgilerini ister. Birden fazla tahsise ev sahipliği yapan bir düğümde kapsamı olmayan bir kimlik bilgisi isteği reddedilir. Konteyner adları, çakışan yayınlanmış portlar ve yazılabilir kullanıcıya sahip paylaşılan bir bağlama (mount) kaynağı, kayıtlı başka bir tahsisle çakışır. Paylaşılan salt okunur bağlamalar kullanılabilir kalır. Devir sırasında devralınan doğrulanmış tek kapsamlı bir altyapı örneği, özgün yığınına hizmet vermeye devam edebilir.

Bir derleme yuvası; zamanlamayı, iptali ve derleme dizinini izole eder. Kayıtlı proje kodu yine de derleyicinin işletim sistemi hesabıyla çalışır. Birbirine güvenmeyen projeler için ayrı derleyiciler ve test kaynakları kullanın. Denetleyici operatör rolleri şu anda kayıtlı projelerin tamamını kapsar. Düğüm sağlama ve yazılabilir altyapı hâlâ ana bilgisayar düzeyinde bir kira kullanır. Kayıtlı bir kümede elde tutulan uygulama kurtarma işlemi ayrı imzalı işlemlere sahiptir. Dağıtım bağdaştırıcısı, yeni bir uzak sürümü kabul etmeden önce alıcı çitlemesi gerektirir.

### Paylaşılan bir ana bilgisayarda bağımsız işlemler için gereksinimler {#requirements-for-independent-operations-on-a-shared-host}

Mevcut münhasır yerel yazma kirası, bir yürütme servisi sağlama veya giriş yapılandırmasını değiştirme gibi ana bilgisayar genelindeki işlemleri de korur. Bu kirayı güvenli biçimde kısaltmak, alıcının her değişikliğin yazma kümesini kanıtlamasını gerektirir. Uygulama yuvaları ve kimlik bilgileri bir projeye ve yığına aittir. Yayınlanan bir port, bağlı bir adrese ve protokole aittir. Bir veritabanı geçişi, fiziksel bir veritabanına ve geçiş ad alanına aittir. Paylaşılan bir sistem servisi veya birimin tek bir beyan edilmiş sahibi vardır. Birden fazla denetleyici bu kaynakları deterministik bir sırayla edinmeli ve bir değişikliği uygulamadan önce alıcıda sahipliği yeniden doğrulamalıdır.

Bir dağıtım işlemi; kimliği doğrulanmış başlatıcı yetkilisini, projesini ve yığınını, değişmez bildirimini ve önceki seçimini, gözlemlenen sahip dönemini, kaynak kümesini ve aşama bazındaki alındılarını korumalıdır. Kurtarma süreci önce tamamlanmış her etkiyi gözlemler. Bir çalışan, bir okumayı veya içerik adreslemeli bir yüklemeyi yeniden deneyebilir. Belirsiz bir geçişi, süreç durdurmayı veya trafik anahtarlamasını yinelemek, sahip servisle mutabakat gerektirir. İstemciler aynı işlem kimliğine güvenle yeniden bağlanabilir.

Mevcut derleme denetleyici üzerinde veya açıkça yapılandırılmış yerel bir CI derleyicisinde çalışır. Bir derlemeyi kayıtlı bir Linux çalışanına otomatik olarak yönlendirmek; beyan edilmiş bir derleme ortamı, güven ilkesi, kaynak sınırları ve taşınabilir bir kaynak revizyonu gerektirir. Özel bir commit'in tek kaynağı geliştirme makineleri olabilir. Bir çalışan, derleme ortamında proje kodunu çalıştırmadan önce sağlanan Git revizyonunu ve kayıt defteri kilidini doğrulamalıdır. Çalışan uygulama kimlik bilgileri bu ortamın dışında tutulmalıdır.

### Kabul senaryoları {#acceptance-scenarios}

* İki proje gönderin, kuyruktaki üçüncü bir işi iptal edin ve CLI ile Console üzerinde bağımsız ilerleme ve çıkış durumlarını gözlemleyin.
* Nihai bildirim yazıldıktan sonra ancak iş sonucu teslim edilmeden önce denetleyiciyi değiştirin. Sonucu bildirimden kurtarın. Bildirim yoksa kesintiyi görünür kılın.
* Dolu bir hedefe ikinci bir yazma deneyin. Yeni bir değişiklik başlatmadan mevcut sahibi ve kapsamı raporlayın. Ayrık bir hedefe yapılan dağıtım ilerleyebilir.
* Durum değiştiren bir istekten sonra ve yanıtı gelmeden önce RPC bağlantısını kesin. Çiti koruyun, yeniden bağlanın ve devam etmeden önce kaydedilen etkiyi inceleyin.
* Gerçek Node çalıştırılabilir dosyası ve ABI üzerinde ileri ve geri geçişleri sınayın. Kabul edilen yapıtı, uygulama hazırlığını, veritabanı geçiş defterini ve geri yüklenen trafiği bağımsız olarak doğrulayın.
