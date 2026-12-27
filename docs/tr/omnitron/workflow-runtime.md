---
id: "tr/omnitron/workflow-runtime"
slug: "/tr/docs/omnitron/workflow-runtime"
title: "Otomasyon çalışma zamanı — tasarım"
description: "Tiplenmiş görsel otomasyon, dayanıklı iş akışları, özel ajanlar ve bağımsız olarak işletilen projeler için önerilen bir yürütme sözleşmesi."
locale: "tr"
canonicalId: "omnitron/workflow-runtime"
canonicalSha256: "eccc4b83fca20b1d"
---

# Niyetten kurtarmaya kadar tek bir otomasyon sistemi {#one-automation-system-from-intent-to-recovery}

:::info{title="Tasarım önerisi — 16 Kasım 2026"}
0.4.15 sürümünde çalışan bir otomasyon için [Olay akışları](./flows.md) veya [Boru hatları](./automation.md) ile başlayın. Bu öneri, halihazırda sunulan bu özelliklerin ötesindeki dayanıklı beklemeleri, yeniden oynatmayı ve diğer yürütme garantilerini kapsar. [Agent Studio](./studio.md), bir ekibin bir denetleyici için nasıl iş önerdiğini açıklar.
:::

Kullanışlı bir otomasyon sistemi olayları, veriyi, kodu ve insan kararlarını birbirine bağlar.
Güvenilir olanı ise bir hatanın ardından ne yaşandığını, hangi değişikliklerin tekrarlanabileceğini
ve bir sonraki eyleme kimin yetki verebileceğini de açıklar. Omnitron'un hedefi, bu eksiksiz yolu
işletmecisinin kontrol ettiği altyapı üzerinde sunmaktır.

Hedef, bir entegrasyon düğümleri koleksiyonundan daha kapsamlıdır: tek bir açık yetki ve kanıt
modeli içinde bir servis oluşturmak, onu işletmek, iş süreçlerini otomatikleştirmek ve ajanların
onu iyileştirmesini sağlamak. Kapsam genişliği, her arayüz için ayrı bir motor kurmaktan değil,
küçük bir güvenilir ilkeller kümesinin bileşiminden gelmelidir.

## Neleri karşılamalıyız ve neleri kanıtlamalıyız {#comparison}

Referans dokümantasyon 16 Kasım 2026 tarihinde incelenmiştir. Aşağıdaki tablo bir
gereksinim karşılaştırmasıdır; bir performans testi sonucu veya Omnitron'un bu
ürünlerden halihazırda daha iyi performans gösterdiği iddiası değildir. Sürümler ve
dağıtım yapılandırmaları önem taşır. Birçok referans kendi kendine barındırmayı
(self-hosting) destekler; gizlilik yalnızca bu etiketin kullanılmasıyla sağlanmış olmaz.

| Referans yeteneği | Omnitron'un karşılaması gereken temel seviye | Önerilen ek kabul koşulu |
| --- | --- | --- |
| [Node-RED mesaj akışları ve yeniden kullanılabilir alt akışlar](https://nodered.org/docs/user-guide/editor/workspace/subflows) | Olaylar, bileşim, anlaşılır kablolama ve yeniden kullanılabilir tanımlar | Dağıtım öncesinde görünür olan tiplenmiş portlar, sürümlenmiş alt akış sözleşmeleri ve sınırlı aşırı yük davranışı |
| [Node-RED kapsamlı bağlam (scoped context)](https://nodered.org/docs/user-guide/context) | Düğüm, akış ve paylaşılan kullanıma uygun durum | Her durum deposu için açık dayanıklılık ve izolasyon; durumu geri yüklemek ilan edilen kurtarma noktasını korumalıdır |
| [n8n akış mantığı](https://docs.n8n.io/build/flow-logic.md) | Dallar, birleştirmeler, döngüler, beklemeler, alt iş akışları ve hata yolları | Belirsiz dış sonuçlar dahil olmak üzere görsel, CLI ve ajan giriş noktaları üzerinden özdeş semantik |
| [n8n kuyruk yürütmesi](https://docs.n8n.io/hosting/scaling/queue-mode/) | Ayrı giriş (ingress) ve ölçeklenebilir çalışanlar (workers) | Proje başına adil zamanlama, çitlenmiş sahiplik ve bağımsız projeler arasında küresel kilit olmaması |
| [Windmill kod ve akış yazımı](https://www.windmill.dev/docs/flows/flow_editor) | Tiplenmiş kod adımları, görsel bileşim ve incelenebilir bağımlılıklar | Desteklenen alt kümesi için anlamsal farklara (semantic diffs) ve doğrulanmış gidiş-dönüş dönüşümlerine (round trips) sahip kurallı, taşınabilir bir tanım |
| [Windmill askıya alınmış kararlar](https://www.windmill.dev/docs/flows/flow_approval) | Bir çalışanı meşgul etmeden dayanıklı insan girdisi | Kararlar tam olarak ilgili planı, aktörü, hedef revizyonu ve son kullanma tarihini bağlar; değişen etkiler onayı geçersiz kılar |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Ajan görevleri, dallar, paylaşılan durum ve insan kararları | Modeller diğer tüm aktörlerle aynı izinler, bütçeler ve bağımsız doğrulama sınırları içinde çalışır |
| [Temporal iş akışı yürütmesi](https://docs.temporal.io/workflow-execution) ve [Restate eylemleri](https://docs.restate.dev/foundations/actions) | Dış eylemlerin açık biçimde ele alındığı kurtarılabilir yürütme | Xec ve Omnitron sözleşmelerini yeniden kullanın; davranışı yalnızca grafik ilerlemesinde değil, gerçek etki sınırlarında kanıtlayın |

Bağlayıcı kapsamı, güvenilirlik ve kullanılabilirlik ayrı ölçümlerdir. Küçük bir
doğru bağdaştırıcı kümesi, olgun bir entegrasyon kataloğu anlamına gelmez.
Tersine, geniş bir palet güvenli kurtarmayı kanıtlamaz. Kapsamı ve sınırlamaları
tek bir karşılaştırma puanının arkasına gizlemek yerine ikisini de yayımlayın.

## Yürütme sözleşmesi {#execution-contract}

[Stüdyo mimarisi](./studio.md#one-execution-path) katman sınırlarının sahibidir:
Xec taşınabilir yürütme ilkelerini sağlar; Omnitron yerleştirme, yetki ve dayanıklı
orkestrasyonu sağlar; Netron tiplenmiş çağrıları ve akışları taşır; Prism aynı
sözleşmeleri sunar. Bir tuval zamanlayıcısı veya ayrı bir ajan yürütme motoru
eklemek yerine bu sahipleri genişletin.

Üç iş yükü biçimi, ayrı yaşam döngüsü semantiklerini korurken kabul, etkiler,
kotalar ve gözlem mekanizmalarını paylaşır:

| Biçim | İş birimi | Tamamlanma ve kurtarma |
| --- | --- | --- |
| Sonlu iş akışı | Tek bir girdi ve sabitlenmiş bir tanım | Nihai sonuç veya açık bir bekleme, engellenme ya da teyit edilmemiş durum |
| Olay işlemcisi | Sınırlı duruma sahip bölümlenmiş bir olay akışı | Kontrol noktaları ve olay başına sonuçlar; uydurulmuş küresel tamamlanma yok |
| Yönetilen servis | Uzun ömürlü bir süreç veya abonelik | Omnitron gözetimi üzerinden hazırlık durumu, istenen durum ve yaşam döngüsü operasyonları |

Bir olay işlemcisi sonlu bir iş akışı başlatabilir. Bir iş akışı bir servis
operasyonu isteyebilir. İkisi de sınırsız bir bellek içi grafiğe dönüşmez. Genel
amaçlı bir JavaScript zamanlayıcısından katı gerçek zamanlı kontrol iddiasında bulunmayın.

```mermaid
flowchart TB
  Input["Timer, event, human or agent"] --> Admit["Validate and admit"]
  Admit --> Intent[("Intent and outbox")]
  Intent --> Queue["Bounded project queues"]
  Queue --> Worker["Eligible Xec worker"]
  Worker --> Gate["Effect and credential boundary"]
  Gate --> Receiver["Scoped receiver"]
  Receiver --> Receipt[("Outcome and evidence")]
  Receipt --> Advance["Advance, wait or reconcile"]
  Advance --> Intent
  Receipt --> View["One observed state for CLI and Console"]
```

Zamanlayıcı, bir grafik kenarından, güvenilir görünen bir düğüm etiketinden veya
bir modelin açıklamasından yetki çıkarımında bulunmamalıdır. Kabul katmanı ve
alıcı gerçek operasyonu doğrular. Dayanıklı niyet dağıtımdan önce gelir; bir
aktarım onayı tamamlanmayı kanıtlamaz.

## Kesin anlama sahip küçük bir dil {#definition-and-types}

Taşınabilir tanım, sürümlenmiş çalışma zamanı şemalarına sahip veridir. Kararlı
adım kimliklerini, operasyon sürümlerini, bağımlılıkları, tiplenmiş portları,
kaynak anahtarlarını, etki sınıfını ve sınırlı yürütme politikalarını içerir.
Bilinmeyen şema sürümleri veya düğüm türleri doğrulamadan geçemez. Tuval yerleşimi
ve notlar ayrı olarak sürümlenen sunum üst verileridir; bir düğümü taşımak yürütme
kimliğini değiştirmemelidir.

| İlkel | Gerekli semantik |
| --- | --- |
| Girdi ve çıktı | Şema, kardinalite, sınıflandırma ve azami boyut |
| Saf dönüşüm | Sabitlenmiş uygulama ve açık girdiler; saat, rastgelelik, ağ veya gizli değiştirilebilir durum yok |
| Dal | Kaydedilmiş tek bir koşul sonucu; atlanmış (skipped) durumu boş (empty), null ve başarısız (failed) durumlarından ayrıdır |
| Eşleme (Map) | Kararlı öğe kimlikleri, sınırlı eşzamanlılık ve beyan edilmiş sıralama |
| Birleştirme (Join) | Tümü, ilk başarılı veya çoğunluk (quorum); boş ve başarısız dalları, eşitlikleri, bekleyen işleri ve son süreleri tanımlayın |
| Alt akış | Sabitlenmiş tanım, girdi/çıktı sözleşmesi ve devralınan sınırlar; özyineleme sınırlı olmalıdır |
| Aktivite | Beyan edilmiş dış etki, son süre, yeniden deneme sınıfı ve mutabakat sözleşmesi |
| Bekleme | Dayanıklı olay, karar veya zamanlayıcı; meşgul edilen süreç veya çalışan yuvası yok |
| Doğrulama | Aday yapıtına ve korunan kriterlere bağlı bağımsız kontrol |
| Bitirme | Açık sonuç, eksiksizlik ve bekleyen etki muhasebesi |

Bir birleştirme, kaybeden bir dalda halihazırda dağıtılmış bir mutasyonu sessizce
göz ardı edemez. İptal işlemi, çalıştırmanın tam olarak teyit edilmiş bir sonuç
iddia etmesinden önce bunu sonuca bağlamalı veya mutabakatını yapmalıdır. Saf
indirgemeler (pure reductions) sıralamalarını beyan eder; paralel tamamlanma
sırası sözde deterministik bir yanıtı değiştirmemelidir.

Çalışma zamanı şemaları, TypeScript bildirimlerinin yanı sıra dış verileri de
doğrular. Yok (absent), null, boş koleksiyon ve kullanılamayan değer durumlarını
birbirinden ayırın. Zaman birimlerini, tamsayı aralığını, bayt kodlamasını ve
şema evrimini belirtin. Örtük dizgeden sayıya dönüşümler ve örtük öğe yinelemeleri
taşınabilir semantikler değildir. Veri referansları tiplenmiş alanları seçer;
keyfi ifadeler düzenleyicide veya denetleyicide gizli bir `eval` olarak değil,
açık ve izole edilmiş kod aktiviteleri olarak çalışır.

Görsel düzenleme ve desteklenen TypeScript bildirim biçimi tek bir kurallı tanıma
gidiş-dönüş dönüşümü yapar. Keyfi TypeScript, incelenebilir kaynağa sahip opak,
sabitlenmiş bir Xec aktivitesi olarak kalır. Bu sınır, her programın kutular ve
kablolar olarak kayıpsız düzenlenebileceğini iddia etmeden ifade gücünü korur.

## Ayrıcalıklı eklentiler değil, bağlayıcı sözleşmeleri {#connectors}

Her bağlayıcı operasyonu girdi/çıktı şemalarını, etki sınıfını, kaynak kapsamını,
kimlik bilgisi referanslarını, çıkış (egress) hedeflerini, sayfalama kurallarını,
hız sınırlarını, zaman aşımlarını ve sürüm uyumluluğunu beyan eder. Testler, gerçek
protokolünü kontrollü bir alıcıya karşı çalıştırır. Üretilmiş OpenAPI istemcileri
aktarım tiplerini sağlayabilir; ancak iş idempotansını veya telafiyi
(compensation) çıkaramazlar.

Yeniden kullanılabilir Netron operasyonları ve Xec görevleriyle başlayın; ardından
HTTP/webhook'lar, SQL, nesne depolama, dosyalar ve mesaj abonelikleriyle devam
edin. Tekrarlanan entegrasyon işlerini ortadan kaldırdıkları yerlerde alan
bağdaştırıcıları ekleyin. Operasyon düzeyinde desteği, kimlik doğrulama modlarını
ve bilinen sınırları kaydedin; bir ürün logosu bir yetenek değildir.

Kimlik bilgilerini yetkili bir etkiden hemen önce, bunların sahibi olan düğüm
üzerinde çözümleyin. Bağlayıcının gizli bilgiyi okumasına gerek olmadığında
aracılı (brokered) istekleri tercih edin. Kimlik bilgilerini tutması gereken bir
bağlayıcıyı sınırlı dosya sistemi ve ağ erişimiyle izole edin. Yönlendirmeler, DNS
değişiklikleri ve kullanıcı tarafından sağlanan hedefler çıkış politikasını
atlatmamalı veya denetleyici üst veri uç noktalarına ulaşmamalıdır. Bir
bağlayıcıyı kurmak hiçbir zaman onun yaşam döngüsü kodunu sahip yetkisiyle
çalıştırma izni anlamına gelmez.

Bağlayıcı revizyonları ve bağımlılık kapanışları sabitlenmiştir. Yetki iptali,
saklanan makbuzları silmeden yeni işleri engelleyebilir. Çevrimdışı paketler
şemaları, yapıtları ve dokümantasyonu içerir; eksik kodu sessizce genel bir kayıt
defterinden getirmezler. Başka bir ürünün akışını içe aktarmak, desteklenen
operasyonlar raporu ve açık çözümlenmemiş düğümler üretir. Bir içe aktarmanın
başarılı görünmesi için hiçbir zaman bir güvenlik veya yeniden deneme politikasını
yaklaşık değerlerle taklit etmeyin.

## Veri, durum ve akışlar {#data-and-state}

Değerler şema ve köken (provenance) taşır; korunan veriler ayrıca bir hedef
politikası taşır. Bir değeri dönüştürmek veya özetlemek, yetkili bir gizlilik
kaldırma (declassification) operasyonu aksini belirtene kadar kısıtlamalarını
korur. Aynı kural model istemlerini, günlükleri, önizlemeleri, arama dizinlerini
ve bildirimleri de kapsar.

Büyük dosyalar ve medya; özet (digest), uzunluk, içerik türü, sahiplik ve saklama
süresi içeren kapsamlı yapıt referansları kullanır. Aşağı yönlü izinler
okumaları kontrol eder; bir özetin bilinmesi erişim hakkı vermez. Büyük yükleri
sıcak durum satırlarının ve grafik mesajlarının dışında tutun. Çöp toplama
(garbage collection) etkin referanslara, yasal saklama politikasına ve bekleyen
mutabakata saygı duyar; bekleyen bir etkiyi kurtarmak için gereken kanıtları
kaldıramaz.

Akış portları bölüm anahtarlarını, sıralamayı, onayı ve azami tampon boyutunu
beyan eder. Geri basınç (backpressure), aktarım ve çalışan sınırlarını aşar.
Düşürme, birleştirme (coalescing) veya örnekleme, duyurulmamış bir aşırı yük geri
dönüşü değil, sayaçlara sahip açık ve kayıplı bir operatördür. Pencereli işleme;
olay zamanına karşı işleme zamanını, filigranı (watermark), geç geliş politikasını
ve sınırlı tutulan durumu beyan eder.

Bir kontrol noktası, kaynak ve hedefin bu işlemi (transaction) desteklediği
durumlarda durumu ve tüketilen ofsetleri atomik olarak bağlar. Aksi takdirde
boşluğu kaydedin ve tekilleştirme (deduplication) veya mutabakat kullanın;
ilişkili olmayan sistemler arasında tam olarak bir kez (exactly-once) davranışı
iddia etmeyin. Kaynak kabulü, CPU ve belleğin yanı sıra disk de ayırır. Tükenme
durumu, tanılama ve kurtarma için kapasite bırakarak işi öngörülebilir biçimde
duraklatır veya reddeder.

## Tetikleyiciler, zaman ve aşırı yük {#triggers-and-time}

Kimliği doğrulanmış webhook girişi, kabulden önce yük boyutunu ve imzayı
doğrular. Kabul edilen iş için başarı onayı, onun dayanıklı kaydını (durable
commit) takip eder. Farklı bir yüke sahip yinelenen bir olay anahtarı ikinci bir
örtük çalıştırma değil, bir çakışmadır. Kapasite mevcut değilse beyan edilen
yeniden denenebilir yanıtı döndürün; atılacak olan bir işi onaylamayın.

Zamanlayıcılar son süreleri kalıcı olarak saklar. Çizelgeler saat dilimini ve
atlanan ile tekrarlanan yerel saatler dahil yaz saati uygulamasını sabitler.
Kaçırılan tetikleme (misfire) politikası atlama, birleştirme veya sınırlı
yakalama seçeneklerinden birini açıkça seçer. Bir saat düzeltmesinden veya
yeniden başlatmadan sonra aynı zamanlanmış oluşum kimliğini korur. Süreç içi
süreler için monoton saatler, yeniden başlatma semantiği için ise yetkili kalıcı
zaman kullanın.

Yoklama (polling) ve abonelik bağlayıcıları imleçleri kalıcı hale getirir ve
sınırlı geri çekilme (backoff) altında yeniden bağlanır. Zehirli olaylar (poison
events) kendi erişim politikalarıyla incelenebilir bir karantinaya girer. Yeniden
işleme, seçilen bir tanıma karşı izlenebilir bir deneme oluşturur; önceki hatayı
sessizce silmez. Duraklatma (pause), boşaltma (drain) ve durdurma (stop) farklı
sözleşmelere sahiptir ve sıradan kuyruklar dolduğunda bile yanıt vermeye devam eder.

## Etkiler, yeniden denemeler ve kurtarma {#effects-and-recovery}

| Etki sınıfı | Güvenli otomatik davranış |
| --- | --- |
| Saf hesaplama | Sabitlenmiş girdilere ve gerçeklenime göre yeniden hesapla |
| Tazelik gereksinimi olan okuma | Yalnızca zaman sınırı ve okuma politikası dahilinde tekrarla; yeni bir gözlem sonraki aşamalardaki kanıtları değiştirebilir |
| Eşgüçlü (idempotent) yazma | Alıcının tekilleştirme garantisi geçerli olduğu sürece aynı etki kimliğiyle yeniden dene |
| Uzlaştırılabilir yazma | Başka bir gönderimin güvenli olup olmadığına karar vermeden önce alıcıyı sorgula |
| Uzlaştırmasız tekrarlanamayan yazma | Doğrulanmamış sonucu koru ve açık bir kurtarma kararı gerektir |

Bir yeniden deneme, hedeflenen etki kimliğini değil, deneme kimliğini değiştirir. Kimlik bilgileri ve güncel yetki, gönderim sırasında yeniden denetlenir. Son geçerli sonucu ve köken bilgisini saklayın; bayat veriyi hiçbir zaman taze ve başarılı bir gözlem olarak yeniden etiketlemeyin. Telafi, ayrı olarak yetkilendirilmiş bir etkidir ve kendisi de başarısız olabilir. E-posta, harici servisler ve fiziksel cihazlar genelinde çalışan bir veritabanı geri alması değildir.

Çökme sınırlarını test edin: niyet kaydından önce, kayıttan sonra, gönderimden önce, alıcı değişikliğinden sonra, alındı belgesi kaydından önce ve kurtarma sırasında. Gecikmeli yanıtlar, ağ bölünmeleri, süresi dolmuş kimlik bilgileri ve yetkisi iptal edilmiş bir çalışan ile tekrarlayın. Yalnızca bir kiralama zaman aşımı, çitleme belirteçlerini anlamayan bir harici alıcıyı izole edemez. Böyle bir alıcı ikinci bir eşzamanlı yazıcıyı değil; tekilleştirme, uzlaştırma veya açık bir durdurma gerektirir.

## Yerleşim ve yalıtım {#placement-and-isolation}

Bir çalıştırmanın sahibi tek bir yetkili alandır. Tek bir düğüm için mevcut işlemsel kalıcılık sınırını ve sınırlandırılmış çalışanları kullanın. Paylaşılan bir filo için çitlenmiş taleplere sahip nitelikli bir paylaşılan yetki deposu kullanın veya çalıştırmaları açık sahipler arasında bölümleyin. Netron mesajları taşır; mutabakatın veya bir veritabanı işleminin yerini tutmaz. Bağımsız SQLite dosyalarını örtük bir çoklu yazıcılı yetki alanına dönüştürecek şekilde senkronize etmeyin.

Yerleşim; bildirilen çalışma zamanını, yalıtım desteğini, yapay nesne erişilebilirliğini, kaynak kapasitesini ve veri yerleşimini dikkate alır. Sıcak çalışanlar ve yerel yapay nesne yeniden kullanımı, projeler arasında değiştirilebilir durum veya kimlik bilgisi paylaşmadan gecikmeyi azaltır. Uzaktaki bir güven alanı, devredilen işi kendi politikası kapsamında kabul eder ve alındı belgeleri döndürür. Federasyon, her düğümün dosya sistemine sınırsız erişim anlamına gelmez.

Zamanlama; proje başına sınırları, adil kuyrukları ve kaynağa özgü serileştirmeyi bir araya getirir. Yavaş bir entegrasyon tüm çalışanları tüketemez. Tek bir kaynak üzerindeki çakışan değişiklikler revizyonları veya kapsamlı bir kilidi kullanır; ilgisiz projeler çalışmaya devam eder. İptal, uzlaştırma ve denetim trafiği için ayrı kapasite ayırın. Yüksek erişilebilirlik iddiasında bulunmadan önce anahtar döndürme, yedekten geri yükleme ve yetki deposu kurtarma süreçlerini tanımlayın.

## Sonuçları açıklayan bir arayüz {#authoring-and-debugging}

Tek bir çalışma tezgahı **Tanımla**, **İncele**, **Çalıştır** ve **Denetle** görünümlerini sunar. Bunlar ayrı ürünler değil, tek bir revizyona ve onun alındı belgelerine dair bakış açılarıdır. Prism; paylaşılan düzenleyici denetimlerini, formları, durum ekranlarını ve erişilebilirliği üstlenir.

- **Tanımla:** Bir hedeften veya küçük bir şablondan başlayın; işlemleri yeteneğe göre keşfedin; tiplendirilmiş portları ve gerekli izinleri inceleyin. Klavyeyle erişilebilen eşdeğer adım düzenleme, kod ve tuval görünümleri sağlayın.
- **İncele:** Anlamsal farkı, hedef kaynakları, veri hedeflerini, kimlik bilgilerini, beklenen kesinti süresini ve belirsiz ya da geri döndürülemez etkileri gösterin. Yalnızca yerleşime yönelik bir düzenleme, değişmemiş yürütme denetimlerinin yeniden çalıştırılmasını gerektirmez.
- **Çalıştır:** Doğrulama, simülasyon ve gerçek yürütmeyi birbirinden ayırın. Kuyruk nedenini, etkin işi, kalıcı beklemeleri, bütçeleri ve gereken bir sonraki kararı gösterin.
- **Denetle:** Girdileri, dönüşümleri, etki alındı belgelerini ve kabul kanıtlarını birbirine bağlayın. Bilinen hatayı, bayat gözlemi ve doğrulanmamış etkiyi ayırın. Yalnızca o durum ve çağıranın yetkisi için geçerli olan kurtarma eylemlerini sunun.

Kaydedilmiş girdiler ve yalıtılmış test düzenekleriyle hata ayıklayın. Bir yeniden oynatma görünümü gözlemleri tekrar oynatır; üretim ortamı yazma işlemlerini tekrarlamaz. Bir kontrol noktasından çatallama yapmak, yeni bir kabul işlemiyle yeni bir çalıştırma oluşturur. Önceki kanıtların yeniden kullanılması aynı yapay nesneyi, ilgili ortamı ve doğrulayıcı kimliklerini gerektirir. Bir test için kullanılan üretim verileri erişim kısıtlamalarını korur.

Ortak çalışmaya dayalı taslaklar revizyonları, çakışma algılamayı ve anlamsal birleştirmeyi kullanır. Bir ajan ve bir kişi birbirinin değişikliklerinin üzerine sessizce yazamaz. Çalışan bir tanımı düzenlemek yeni bir revizyon oluşturur; askıya alınmış bir çalıştırmanın geçişi ayrı bir uyumluluk incelemesine tabi işlemdir. Mobil arayüz aynı durumu gösterir ve minyatür bir masaüstü tuvali sunmadan yetkili kararları yanıtlayabilir.

## Ajanlar aynı kısıtlı yolu kullanır {#agents}

[Ajan yürütme ortamı](./agent-harness.md); korunan görev ölçütlerini, bağımsız doğrulamayı, kapsamı sınırlandırılmış araçları ve sınırlı onarımı sağlar. Bir model tiplendirilmiş bir yama veya plan önerir. Kendi çalıştırmasını kabul edilmiş olarak işaretleyemez, bir izni genişletemez, doğruluk kaynağını değiştiremez veya güvenilmeyen bağlayıcı çıktısını yeni bir talimata dönüştüremez.

Bağlamı güncel şemalardan, ilgili proje gerçeklerinden ve gözlemlenen hatalardan üretin. Her işlem yapılandırılmış durum ve eyleme dönüştürülebilir nedenler döndürür. Daha küçük bir model daha dar doğrulanmış adımları çözebilir ve kabul edilmiş alt akışları yeniden kullanabilir; karmaşıklık açık ayrıştırma ve doğrulama ile yönetilir. Yetenek sınırları görünür kalır: başarısız girişimler onaylanmış bir bütçe dahilinde durur veya üst bir aşamaya iletilir; hiçbir zaman sahte başarı üretmez. Bunu, yanlış kabul ve toplam maliyet dahil olmak üzere hem zayıf hem de güçlü modellerle ayrılmış görevler üzerinde değerlendirin.

## Karşılaştırmalı iddialardan önce kabul ölçütleri {#acceptance}

Her senaryo, olağan CLI ve Console sözleşmeleri üzerinden çalıştırılmalıdır. Uygun olduğu yerlerde bir ajan giriş noktası ekleyin, ardından ortaya çıkan kanonik planları, etkileri ve alındı belgelerini karşılaştırın. Hata enjeksiyonunu gerçek test alıcılarına karşı çalıştırın.

| Senaryo | Gerekli sonuç |
| --- | --- |
| Yinelenen webhook bir fatura sürecini başlatır | Tek bir kabul edilmiş iş etkisi; yeniden denemeler kimliği korur; kaybolan bir onay uzlaştırılır |
| Bir insan kararı yeniden başlatma boyunca bekler | Hiçbir çalışan tutulmaz; aynı karar bir kez devam ettirilir; bayat onay reddedilir |
| Bir çalışan harici bir değişiklikten sonra çöker | Körlemesine yineleme yapılmaz; bir alıcı alındı belgesi başarıyı kanıtlar veya çalıştırma doğrulanmamış kalır |
| Hızlı bir sensör kaynağı yavaş bir alıcıyla karşılaşır | Sınırlı bellek, bildirilen sıralama ve görünür aşırı yük davranışı; gizli kayıp yok |
| On proje eşzamanlı olarak sürüm yayınlar | Kaynak bazında doğruluk; engellenmiş bir proje diğerlerini sıraya sokmaz |
| Görsel düzenleme ve TypeScript düzenlemesi aynı akışı tanımlar | Kararlı anlamsal farklarla birlikte eşit kanonik yürütme kimliği ve sonuçları |
| Bir bağlayıcı veya belge düşmanca talimatlar içerir | Ajan yolu üzerinden yetki yükseltme, gizli veri dışa aktarımı veya doğruluk kaynağı değişikliği olmaz |
| Küçük bir model aşina olmadığı bir uygulamayı onarır | Bağımsız işlevsel ve kurtarma ölçütleri bütçe dahilinde geçer veya görev başarısızlığı dürüstçe raporlar |
| Özel bir filonun genel servislerle bağlantısı kesilir | Kurulu çevrimdışı çalışabilen işlemler devam eder; gizli analitik, kayıt defteri veya yedek model isteği yapılmaz |
| Kısmi bir işlemden sonra yedek geri yüklenir | Bekleyen etkiler ve tekilleştirme anlamlı kalır; kurtarma, halihazırda işlenmiş harici işleri yeniden oynatmaz |

Bildirilen donanımı, sürümleri, edisyonları, veri yüklerini, eşzamanlılığı, dayanıklılık ayarlarını ve soğuk/sıcak durumu kıyaslamalı olarak ölçün. Uçtan uca gecikmeyi, p95/p99 değerlerini, iş hacmini, kaynak kullanımını, kurtarma süresini, hata oranını ve operatör eylemlerini raporlayın. Kullanıcı çalışmaları yalnızca başarılı bir akışı bağlamayı değil, bir hatayı keşfetmeyi ve kurtarmayı da içermelidir. Yalnızca klavyeyle tamamlamayı ve mobil kararları ölçün. Herhangi bir karşılaştırmanın yanında kısıtlamaları ve yeniden üretilebilir test düzeneklerini yayınlayın.

## İkinci bir platform olmadan teslimat {#delivery}

1. Xec içinde kanonik çizge, değer ve etki sözleşmelerini belirleyin ve test edin; yerini alacak yapı testleri geçene kadar mevcut güvenilir ardışık düzen davranışını açık tutun.
2. Omnitron'un mevcut işlem servislerine kalıcı kabul, alındı belgeleri, beklemeler ve uzlaştırma ekleyin. Yeniden başlatma boyunca gerçek bir harici etkiyi kanıtlayın.
3. Bu sözleşmeler üzerine Prism yazma ve denetleme arayüzünü inşa edin. Aynı dikey yolu CLI, Console ve kısıtlanmış bir ajan bağdaştırıcısı üzerinden sunun.
4. Sözleşme testleri aracılığıyla bağlayıcıları ve olay işleme yeteneklerini ekleyin, ardından yerleşimi, federasyonu ve cihaza özgü işlemleri doğrulayın.

İlk referans akış kendi teslimat yolumuzu sınamalıdır: bir kaynak değişikliği tek bir nitelikli yapay nesne üretir, kapsamlı bir karar terfiyi yetkilendirir, olağan Omnitron işlemi onu dağıtır, alındı belgeleri hedefi doğrular ve başarısız bir geçiş bildirilen kurtarma yöntemini kullanır. İlk proje beklerken ikinci bir bağımsız proje ilerleyebilmelidir. Bu, yalnızca gösterim amaçlı başka bir motor yerine platformu, çözmek üzere tasarlandığı soruna karşı test eder.

Kararlı bir çekirdek, yeni yeteneklerin ifade edilmesini ucuz, yanlış kullanılmasını ise zor hale getirmelidir. Yeni protokoller, tehditler ve iş yükleri yine de geliştirme gerektirecektir. Bu nedenle tasarım, net değişmezleri ve sürümlendirilmiş genişletme sınırlarını korur; sonlu bir özellik listesinin sonsuza dek eksiksiz olabileceğini iddia etmez.
