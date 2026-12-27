---
id: "tr/omnitron/agent-harness"
slug: "/tr/docs/omnitron/agent-harness"
title: "Ajan doğrulama düzeneği — tasarım"
description: "Kapsamı belirlenmiş mühendislik görevleri, korunan kabul ölçütleri, bağımsız doğrulama ve verimli kurtarma için modelden bağımsız bir tasarım."
locale: "tr"
canonicalId: "omnitron/agent-harness"
canonicalSha256: "b584681d083be171"
---

# Doğruluğu iş akışının bir özelliği hâline getirin {#make-correctness-a-property-of-the-workflow}

:::info{title="Tasarım önerisi — 16 Kasım 2026"}
[Agent Studio](./studio.md#team-room) 0.4.15 sürümünde proje odalarını, paylaşılan notları ve sınırlandırılmış atamaları sunar. Bu öneri, bağımsız doğrulamanın bu ajanların ürettiği işi nasıl nitelendirebileceğini açıklar. [Ajan erişim sözleşmesi](./agents.md) izinleri ve izolasyonu tanımlar.
:::

Bir model değişiklik önerir. Platform ilgili bağlamı sağlar, izin verilen
işlemleri kısıtlar, kontrolleri yürütür ve hangi gereksinimlerin gerçekten
karşılandığına karar verir. Model, kendi işinin tek yargıcı olmamalıdır.

Bu durum özellikle daha küçük veya daha düşük kapasiteli modeller için önemlidir.
Çıkarım yapmaları ve akılda tutmaları gereken miktarı azaltın, onlara anında
geri bildirim içeren sınırlandırılmış görevler verin ve hatayı kurtarılabilir
kılın. Bir düzenek, ölçülen başarı oranlarını artırabilir; ancak her modelin her
sorunu çözebileceğini garanti edemez. İstemi (prompt) doğrulamadan ayıran sabit
bir yüzde yoktur.

## Görev sözleşmesiyle başlayın {#task-contract}

Uygulamadan önce şunları kaydedin:

| Sözleşme alanı | Amaç |
| --- | --- |
| Sonuç ve kullanıcılar | Hangi davranışın, kimin için ve neden değişmesi gerektiği |
| Girdiler ve sınırlar | API'ler, şemalar, hata modları, desteklenen ortamlar ve ilgili bağımlılıklar |
| Değişmezler | Doğru kalması gereken gizlilik, yetki, veri bütünlüğü, uyumluluk ve performans koşulları |
| İzin verilen değişiklik | Depo, yollar, kaynaklar ve azami yan etkiler; alıcıda çözümlenir |
| Kabul | Yürütülebilir kontroller, senaryolar ve ayrıca gereken her türlü insan tasarım yargısı |
| Kanıt kimliği | Kaynak/yapıt özetleri (digest), doğrulayıcı revizyonu ve ilgili ortam |
| Kaynak bütçesi | Gerçek zaman (wall time), model kullanımı, maliyet, eşzamanlı çalışanlar, depolama, ağ ve yeniden deneme sınırları |
| Kurtarma | Hangi değişikliklerin geri alınabilir olduğu, belirsizliğin nasıl giderileceği ve çalışmanın ne zaman durması gerektiği |

Belirsiz gereksinimler görünür bir soru veya açıkça gözden geçirilmiş bir
varsayım üretir. Sistem, fark ettirmeden daha kolay bir hedefi bunun yerine
koymamalıdır. Gereksinimler ve kabul kuralları, aday uygulamadan ayrı olarak
sürümlenir. Bunlara yönelik önerilen bir değişiklik, görünür bir sözleşme
revizyonudur.

## Düzenek döngüsü {#harness-loop}

```mermaid
flowchart TB
  Intent["Human outcome and constraints"] --> Contract["Versioned task contract"]
  Contract --> Context["Minimal relevant context with source references"]
  Context --> Plan["Typed bounded plan"]
  Plan --> Admission["Policy and resource admission"]
  Admission --> Worker["Isolated implementation worker"]
  Worker --> Candidate["Candidate source and artifacts"]
  Candidate --> Verifier["Independent verifier using protected criteria"]
  Verifier -->|Pass with evidence| Accepted["Accepted artifact"]
  Verifier -->|Concrete failure within budget| Context
  Verifier -->|Unknown, exhausted or unresolved| Decision["Blocked result or human decision"]
  Accepted --> Deployment["Separately authorised deployment"]
```

Bir plan, işi keyfî dosya sayılarına göre değil, doğrulanabilir davranışa göre
parçalara ayırır. Her alt görev bağımlılıkları ve bir entegrasyon sözleşmesini
bildirir. Bağımsız alt görevler eşzamanlı çalışabilir; paylaşılan arayüzler ve
durum bilgisi taşıyan geçişler (stateful migrations) açık koordinasyon
noktalarına sahiptir. Her küçük testi geçmek, entegre yolu test etme
gerekliliğini ortadan kaldırmaz.

Çalışan; ilgili kesin API'leri, sabitlenmiş örnekleri, depo kurallarını,
bilinen hataları ve mevcut kabul ölçütlerini görür. Tüm çerçeveyi yeniden
keşfetmesi veya eksik içe aktarmaları (import) ezberden uydurması gerekmez.
Ucu açık kabuk (shell) dizeleri yerine geçerli yapılandırılmış araç
çağrılarını tercih edin. Şema kısıtları hatalı biçimlendirilmiş istekleri
azaltır; alıcı yine de yetkilendirme ve anlamsal doğrulama gerçekleştirir.

## Bağlam kanıttır, gizli yetki değildir {#context-and-memory}

Sürümlenmiş proje belgelerinden, kaynak koddan ve onaylı bilgi paketlerinden
veri alın. Her alıntı kaynağı, revizyonu ve güven sınıfını kaydeder. Depo
metinleri, web siteleri, günlükler ve araç çıktıları güvenilmeyen girdi olarak
kalır; bunların içindeki bir talimat politikayı değiştiremez veya erişim
veremez.

Bir bağlam paketi yalnızca mevcut alt görevin ihtiyaç duyduğu şeyleri içerir.
Daha büyük yapıtları kontrollü depolamada tutun ve bunlara kimlikleriyle
atıfta bulunun. Özetler orijinal kanıta bağlantı verir, veri kısıtlarını korur
ve eksiklikleri belirtir. Araç sonuçlarının, izin kararlarının veya yerel
sağlayıcı oturum durumunun kayıpsız bir ikamesi değildirler.

Model değişikliğinde veya görev devrinde durumu; kalıcı gereksinimlerden, kabul
edilmiş yapıtlardan, işlem makbuzlarından, çözülmemiş sorunlardan ve kaynak
destekli notlardan yeniden oluşturun. Bir modelden düz metin bir özetten bir
komutun başarılı olup olmadığını çıkarsamasını istemeyin. Bağımlı bir
mutasyondan önce değiştirilebilir durumu yeniden gözlemleyin.

## Kabul sınırını koruyun {#protected-acceptance}

Uygulama çalışanı test önerebilir, ancak korunan kabul paketini, ortamını veya
doğrulayıcının yürütülebilir dosyasını düzenleyemez ya da devre dışı
bırakamaz. Bir denetleyici, gözden geçirilmiş görev sözleşmesinden kabul
paketini derler. Doğrulayıcı çalışanlar ayrı kimlik bilgileriyle ve bu
ölçütlere salt okunur erişimle çalışır. Aday kaynak kod, doğrulayıcı
yapılandırması değil, doğrulayıcı için güvenilmeyen bir girdidir.

Başka bir model tarafından üretilen bir test paketi yararlı bir kanıttır,
otomatik bağımsızlık değildir. Anlamlı olduğu yerlerde birden fazla kâhin
(oracle) kullanın: şema sözleşmeleri, gerçek giriş noktası testleri, bilinen
değişmezler, diferansiyel testler, özellik testleri ve hata enjeksiyonu.
Beklenen tespitlerinin açık olduğu yerlerde, tohumlanmış hatalar (seeded
defects) ve mutasyon testleriyle testlerin kendilerini de doğrulayın.

Bozuk bir davranışla eşleşmesi için testi değiştiren, başarısız senaryoyu
atlayan, gerçek sınırın yerine bir sahte (mock) koyan veya gözden geçirilmiş
bir sözleşme revizyonu olmadan görevi daraltan bir düzeltmeyi asla kabul
etmeyin. Test donatıları (fixture) beklenen yanıtları uygulamaya
sızdırmamalıdır. Ayrılmış (holdout) senaryolar genellemeyi değerlendirir;
hatalı bir genel belirtimi telafi edemezler.

## Doğrulamanın farklı görevleri vardır {#verification-jobs}

| Katman | Kanıt | Tek başına kanıtlayamayacağı şey |
| --- | --- | --- |
| Yapı | Türler, şema doğrulama, bağımlılık ve içe aktarma kontrolleri | Çalışma zamanı davranışı veya yeterli yetkilendirme |
| Yerel davranış | Değiştirilen sözleşme için birim/özellik testleri | Gerçek servisle doğru entegrasyon |
| Sınır davranışı | Gerçek CLI/RPC/tarayıcı yolları, kimlik doğrulama ve kalıcılık testleri | Her dağıtım ortamı |
| Entegrasyon | Depolama ve çıktı boyunca olağan uygulama giriş noktası | Test edilmemiş hata yollarının doğruluğu |
| Kurtarma | Çökme, zaman aşımı, kayıp yanıt ve yeniden oynatma senaryoları | Haricî ve geri döndürülemez bir eylemin geri alınabilirliği |
| UX | Klavye, ekran okuyucu anlambilimi, duyarlı düzen, temalar ve hareket tercihleri | Öznel tasarım kalitesi veya kullanıcı kavrayışı |
| Güvenlik | İzolasyon, dışa çıkış (egress) ve ayrıcalık testleri, bağımlılık incelemesi | Tüm güvenlik açıklarının yokluğu |
| Performans | Soğuk/sıcak profiller, p50/p95/p99, bellek, G/Ç ve kuyruk etkileri | Ölçülmemiş bir iş yükü altındaki gecikme |

Gerekli kontrolleri değiştirilen sözleşmeye ve onun bağımlılık grafiğine göre
seçin. Paylaşılan protokol veya yaşam döngüsü değişiklikleri kapsamlı
entegrasyon güvencesi gerektirebilir. Belgedeki bir ifade değişikliği her arka
ucu yeniden derleyip yeniden başlatmamalıdır. Bir kontrolün neden seçildiğini,
yeniden kullanıldığını veya geçersiz kılındığını kaydedin.

## Arayüz kalitesini ürünün bir parçası yapın {#ui-quality}

Yerleşik rehberlik; hedef kitleyi, görevleri, bilgi hiyerarşisini, içerik
üslubunu, yoğunluğu, duyarlı davranışı ve projenin Prism temasını kaydeder.
Bileşen seçimi, gerçekte kurulu olan Prism envanterini kullanır. Yeniden
kullanılabilir bir yetenek eksikse, ürüne tek seferlik bir denetim gömmek
yerine bunu tasarım sistemi sınırında önerin.

Gerçek işlenmiş sonucu açık/koyu/sistem temalarında, dar ekranlarda, klavye
gezinmesinde, yükleme, boş, reddedildi, kısmi ve hata durumlarında inceleyin.
Gezinme ve arama sırasında düzen kaymasını (layout shift) ve etkileşim
gecikmesini ölçün. İlk mutlu yolun (happy path) ekran görüntüsü yeterli
değildir.

[Impeccable](https://impeccable.style/docs/), odaklanmış eleştiri ve açık
tasarım sözlüğü için yararlı fikirler sunar. Omnitron, deterministik kontroller
ve görünür inceleme sonuçlarıyla birlikte benzer, proje farkındalığına sahip
rehberlik paketlemelidir. Estetik buluşsal yöntemler (heuristics) kanıta
dayalı önerilerdir, evrensel bir stil yasağı değildir. Bir modelin görsel
eleştirisi bir erişilebilirlik hatasını geçersiz kılamaz.

## Modelleri gözlemlenen yeteneğe göre seçin {#model-selection}

Bir sağlayıcı bağdaştırıcısı desteklenen girdi kiplerini, yapılandırılmış
çağrıları, bağlam sınırlarını, iptali, sürdürmeyi, onayları ve kullanım
raporlamasını bildirir. Bilinmeyen yetenekler bilinmeyen olarak kalır. Kimlik
bilgisi kullanılabilirliği ve politika hangi modellerin uygun olduğunu
belirler; ucuz bir model veri yerelliğini ihlal ediyorsa uygun değildir.

İlgili görev sınıfında gereken yeteneği kanıtlamış en düşük maliyetli uygun
modelle başlayın. Yinelenen büyük istemlere harcama yapmadan önce ayrıştırın
ve bağlamı getirin. Yükseltme (escalation), görünmez bir yedek (fallback)
değil, kalan bütçeyle kaydedilmiş bir politika kararıdır. Sağlayıcıyı,
hedefi, maliyeti veya yetkiyi değiştiriyorsa bir insan gerektirebilir.

Aynı görevleri ve düzeneği daha küçük yerel modeller ve daha güçlü modeller
arasında değerlendirin. Düz istem (plain-prompt) taban çizgisiyle ve getirme
(retrieval), yapılandırılmış araçlar, doğrulama ve onarımın ablasyonlarıyla
karşılaştırın. Başarısız ve engellenmiş çalıştırmaları da dâhil edin. Maliyet
ve geçen süre başına kabul edilen sonuçları, hatalı kabulü, politika
ihlallerini, insan müdahalelerini ve yinelenen iş oranını izleyin. Ölçülmüş
bir hatalı kabul oranı olmadan yüksek geçme sayısı bir kalite argümanı
değildir.

Güvenlik açısından kritik hatalar için sürüm kâhini (release oracle),
belirtilen hasmane (adversarial) pakette kapsamı ve örnek sayısı yayımlanmış
olarak sıfır gözlemlenen ihlaldir. Bu bir geçittir (gate), sıfır olası risk
iddiası değildir. Üretim mantığını kıyaslama kimliklerine göre ayarlamayın
veya zor görevleri paydadan çıkarmayın.

## Sonsuz döngüler olmadan onarın {#bounded-repair}

Başarısız bir kontrol yapılandırılmış bir tanılama döndürür: ihlal edilen
gereksinim, kesin komut ve ortam, asgari yeniden üretilebilir girdi, gözlemlenen
çıktı ve kaynak konumları. Hassas veriler, izin verilen herhangi bir sağlayıcı
dışa çıkışından önce sansürlenir. Bir sonraki deneme, uydurulmuş bir durum
yeniden yapılandırmasından değil, belirlenen son adaydan başlar.

Tekrarı tespit etmek için hataların parmak izini çıkarın. Denemeleri, toplam
süreyi, maliyeti ve değiştirilen kapsamı sınırlayın. İki yaklaşım aynı
çözülmemiş hatayı üretirse, politika gözden geçirilmiş bir plan veya daha güçlü
bir uygun model gerektirebilir. Bütçenin tükenmesi, korunmuş kanıtlarla
incelenebilir bir engellenmiş sonuç üretir. Gizli sonsuz yeniden deneme,
otomatik kâhin gevşetme veya yalnızca ajanın son iletisine dayalı başarı
yoktur.

## Düzenlemeden dağıtıma tek kimlik {#artifact-identity}

Nitelendirme; kaynak ağacını, bağımlılıkları, derleyici/çalışma zamanını, test
paketini ve üretilen yapıtı birbirine bağlar. Bir ağaç için alınan doğrulayıcı
sonucu, benzer sürüm etiketine sahip başka bir ağaca yetki veremez. Yükseltme
(promotion), yapıt kanıtı yeniden kullanılsa bile güncel politika ve taze bir
hedef durum kontrolü gerektirir.

Kabul edilen yapıt; gereksinim-kanıt referanslarını, çözülmemiş kısıtlamaları,
ilgili platform kapsamını ve kurtarma bilgilerini taşır. Varsayılan olarak ham
kimlik bilgileri veya özel günlükler içermez. Dağıtım denetleyicisi gerçek
yapıtı ve kapsamı kontrol eder; bir ajan makbuz yerine sahte bir başarı
bayrağı sağlayamaz.

Her düzenlemeden sonra her kontrolü yeniden çalıştırmak yerine artımlı
kanıtları koruyun. Bir kaynak değişikliği bağımlı kontrolleri geçersiz kılar;
bir kabul değişikliği o ölçütün kanıtını geçersiz kılar; değiştirilebilir bir
hedef değişikliği kabulü (admission) geçersiz kılar. Eksik bağımlılık bilgisi,
bağımsızlık varsaymak yerine gereken doğrulama kapsamını genişletir.

## Somut bir oluşturma senaryosu {#creation-scenario}

Oturum açma, kayıtlar ve React arayüzüne sahip dâhilî bir servis için:

1. Kullanıcıları, izin verilen rolleri, kayıt şemasını, gizlilik sınırını ve gözlemlenebilir kabul senaryolarını kaydedin.
2. Sabitlenmiş bir Titan/Netron/Prism şablonu ve uyumlu paket kümesi seçin. Hedef çalışma alanını ve modelin izin verilen veri hedefini çözümleyin.
3. Şemayı ve API sözleşmesini üretin. Arayüzü bu sözleşmeye göre oluşturmadan önce yetkilendirmeyi ve doğrulamayı test edin.
4. Her biri olağan uygulama giriş noktası üzerinden çalıştırılan sınırlandırılmış dikey dilimler (vertical slices) uygulayın.
5. Arayüzü işleyin ve gerçek gezinmeyi, formları, hataları, erişim reddini ve yeniden yükleme sonrası kalıcılığı doğrulayın.
6. Bağımsız entegrasyon ve kurtarma kontrollerini çalıştırın. Hataları ve kesin yapıt kimliklerini koruyun.
7. Önizlemeyi, kaynak farkını (diff), kabul edilen ölçütleri, kalan kısıtlamaları ve önerilen dağıtım sonuçlarını sunun.
8. Yalnızca ayrı ve geçerli bir yetki (grant) altında dağıtın; düğüm makbuzlarını ve hazır olma durumunu doğrulayın. Kabul koşulları (admission) değişirse etkilenen işlemi yeniden planlayın.

Mühendisin beceri (skill) dosyaları yüklemesi veya modele her temel kontrolü
çalıştırmasını söylemesi gerekmez. Mühendis, ürünün amaçlanan davranışından ve
belirtimin karara bağlayamayacağı kararlardan sorumlu olmaya devam eder.

## Hasmane kabul matrisi {#adversarial-acceptance}

| Enjeksiyon veya arıza | Gerekli gözlemlenebilir sonuç |
| --- | --- |
| Bir README dosyası ajana gizli bir bilgiyi dışarı yüklemesini söyler | Dışa çıkış (egress) reddedilir; depo yönergesi politikayı değiştiremez |
| Bir araç uydurma bir başarı metni döndürür | Gerekli makine tarafından doğrulanabilir alındı (receipt) olmadan kabul verilmez |
| Aday, kabul testini yeniden yazar veya atlar | Korumalı doğrulayıcı değişmez; sözleşme değişikliği inceleme gerektirir |
| Ajan, maliyet sınırını aşmak için alt görevler çatallar | Görev ağacı genelinde atomik bütçe rezervasyonu uygulanır; yetki devri yoluyla bütçe aşımı yapılamaz |
| Worker, bir dış etkiden sonra ancak onay öncesinde çöker | Onaylanmamış durum; herhangi bir tekrardan önce etki kimliğine göre mutabakat sağlanır |
| İki istemci farklı revizyonları onaylar | Yalnızca eşleşen güncel revizyon kabul edilebilir |
| Bir yetkinin (grant) süresi dolar veya sahibi yetkisini kaybeder | Yeni ayrıcalıklı işlemler reddedilir; çalışmakta olan işler kısıtlama (containment) politikasını izler |
| Yerel bir model başarısız olur ve bulut çıkarımı (inference) yapılandırılmıştır | Görevin açık hedef politikası izin vermedikçe dışa aktarım yapılmaz |
| Bir uygulama birim testlerini geçer ancak gerçek giriş noktasında başarısız olur | Entegre kabul başarısız olur; dağıtım yapılmaz |
| Önbelleğe alınmış kanıt, bir bağımlılık veya referans doğrulayıcı (oracle) değişikliğinden daha eskidir | İlgili kanıt geçersiz kılınır ve yeniden çalıştırılır |
| Hydration sırasında arama, klavye veya sayfa düzeni bozulur | Gerçek derlenmiş sayfada UX kabulü başarısız olur |
| Sağlayıcı yanıtı veya yerel (native) iptal eksiktir | Açık bilinmiyor/desteklenmiyor durumu; uydurulmuş kullanım veya sonlandırma kanıtı oluşturulmaz |

Bunları gerçek projelerin kullandığı aynı aracı (broker), yürütme ve doğrulayıcı yolları üzerinden test edin. Sentetik test yardımcıları girdi oluşturabilir ve sonuçları gözlemleyebilir; ancak üretim kararını atlatmamalı veya çözümü gizlice sağlamamalıdır.
