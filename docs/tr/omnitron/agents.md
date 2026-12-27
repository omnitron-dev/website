---
id: "tr/omnitron/agents"
slug: "/tr/docs/omnitron/agents"
title: "Ajanlar ve yetki devredilmiş işlemler"
description: "Sağlayıcı bağdaştırıcıları, yetki devredilmiş RBAC, izleme kanıtları ve kontrollü otomasyon için mimari ve kabul ölçütleri."
locale: "tr"
canonicalId: "omnitron/agents"
canonicalSha256: "8435ad3b29a07a46"
---

# Ajanlar ve yetki devredilmiş işlemler {#agents-and-delegated-operations}

[Agent Studio kılavuzu](./studio.md#try-agent-studio), Omnitron 0.4.15 sürümündeki Codex ve Antigravity abonelik bağdaştırıcılarını ele alır. Bir Studio rolü, bir konuşmadan beklenen iş çıktısını tanımlar. Altyapı izinleri hâlâ kimliği doğrulanmış operatöre aittir ve bir işlem istendiğinde denetlenir.

Bu tasarım; yetki devredilmiş altyapı kimliklerini, yalıtılmış worker'ları, özel rol düzenlemeyi ve kapsamı belirlenmiş onay izinlerini tanımlar. Bu yeteneklerin ayrı uygulama ve kabul ölçütleri vardır.

[Mevcut erişim modeli](./access.md), [Xec otomasyonu](./automation.md) ve [izleme arayüzleri](./observability.md) ile başlayın. Sağlayıcı entegrasyonunu isteğe bağlı tutun: Omnitron kurulumu bir ajan SDK'sı, sağlayıcı hesabı veya çıkarım servisi gerektirmemelidir.

[Oluşturma ve otomasyon tasarımı](./studio.md), bu yetki sözleşmelerini proje yazımına,
görsel iş akışlarına, federasyona ve mobil istemcilere bağlar.
[Doğrulama düzeneği](./agent-harness.md) ise korumalı kabulü,
modelden bağımsız onarımı ve kanıta dayalı tamamlamayı tanımlar.

## Sınırlar ve sahiplik {#boundaries-and-ownership}

| Katman | Sorumluluk |
| --- | --- |
| `@omnitron-dev/access` | Yeniden kullanılabilir roller, izinler ve politika değerlendirmesi |
| Titan | Principal yayılımı, aktarım yetkilendirmesi, yaşam döngüsü, metrikler, tanılama ve bildirim iletim ilkelleri |
| Omnitron | Altyapı kaynak kimliği, yetki devri, onaylar, denetim, sorgu bütçeleri ve operasyonel iş akışları |
| Xec | Yerel/uzak yürütme, betikler, graf çizelgeleme, akış ve iptal |
| Sağlayıcı bağdaştırıcısı | Sağlayıcıya özgü kimlik doğrulama, oturumlar, model olayları, kesintiler ve kullanım |
| Uygulama | Kendi alan politikası ve iş operasyonları |

Bir ajan eklentisine başka bir rol hiyerarşisi eklemeyin. İnsan, servis ve ajan principal'ları ayrı kimlik türlerini korurken aynı politika motorunu paylaşır. Sağlayıcı oturum açma işlemi model oturumunun kimliğini doğrular; altyapı hakları vermez.

## Codex sağlayıcısı {#codex-provider}

OpenAI hem bir [TypeScript Codex SDK](https://learn.chatgpt.com/docs/codex-sdk) hem de [Codex app-server](https://learn.chatgpt.com/docs/app-server) sunar. SDK, programatik iş parçacığı yürütmesi için uygundur. App-server ise akışlı oturumlar, kesintiler ve onay olayları gerektiren etkileşimli bir Console entegrasyonu için hedeflenen bağdaştırıcıdır. Protokol türlerini test edilmiş bir sağlayıcı sürümüyle üretip sabitleyin; çekirdek Omnitron DTO'larını deneysel protokol alanlarına bağlamayın.

Standart MCP araçlarını broker üzerinden kullanın. Deneysel dinamik araçları isteğe bağlı bir bağdaştırıcı yeteneği olarak ele alın. Sağlayıcı onay ayarları ek bir kısıtlamadır; Omnitron reddini geçersiz kılamaz.

Dağıtım desteklediğinde uygun bir ChatGPT abonelik bağlantısını tercih edin. [Açık kaynak entegrasyonlar için ChatGPT ile oturum açma kılavuzu](https://developers.openai.com/siwc/token-sharing-open-source) ve [kendi kendine barındırılan sanal makine kılavuzu](https://developers.openai.com/siwc/self-hosted-vms), desteklenen sahiplik ve belirteç yenileme yollarını tanımlar. App-server'ın yönetilen ChatGPT oturum açma mekanizması, ticari olarak barındırılan bir ürün için genel bir kimlik doğrulama çözümü değildir. Böyle bir dağıtımda abonelikle oturum açma sunmadan önce geçerli iş ortağı yolunu değerlendirin.

API kimlik bilgilerini ayrı ve açık bir bağlantı olarak sunun. Abonelik erişimi başarısız olduğunda veya bir sınıra ulaştığında asla sessizce ücretli API kullanımına geri dönmeyin. Belirteçleri açığa çıkarmadan bağlantı kimliğini, sağlayıcı kullanılabilirliğini, kullanımı ve geçerli faturalandırma modunu gösterin. Yalnızca sağlayıcının gerçekten döndürdüğü kota/kullanım verilerini gösterin. [Önizleme sınırlamalarına](https://developers.openai.com/siwc/preview-limitations) uyun; kısıtlamasız API uyumluluğu olduğu çıkarımını yapmayın.

Bağdaştırıcı, belirteç yenileme ile yeniden bağlanma/sürdürme davranışının sahibidir. Kimlik bilgilerini sunucu kasasında (vault) saklayın, bunları bir bağlantı ve sahip ile sınırlandırın ve tarayıcı depolamasından, URL'lerden, süreç argümanlarından, betiklerden, telemetriden ve dışa aktarılan destek paketlerinden uzak tutun. Bağlantıyı kesme işlemi, sağlayıcının desteklediği ölçüde yerel kimlik bilgilerini iptal etmeli veya silmeli ve etkilenen oturumları sonlandırmalıdır. Sağlayıcı tarafındaki iptal sınırlamaları görünür kalmalıdır.

## Mevcut rol sisteminde yetki devri {#delegation-in-the-existing-role-system}

Bir ajan principal'ının değişmez bir ajan kimliği, sahip kimliği, yetki devri kimliği ve bitiş süresi vardır. Bir çalıştırma (run) kendi çalıştırma kimliğini ve iznini ekler. Yöneticinin Unix soket kimliğini, JWT'sini veya `service_role` yetkisini devralmaz.

Etkin yetki şunların kesişimidir:

1. Sahibin **mevcut** hakları ve hesap/oturum durumu.
2. Ajan principal'ı için değerlendirilen rol atamaları.
3. Açık yetki devri kapsamı ve bitiş süresi.
4. Çalıştırmanın daha dar kapsamı ve kalan bütçeleri.
5. Organizasyon politikası ve gerekli tüm onaylar.

Açık bir ret her zaman önceliklidir. Eksik bir politika, erişilemeyen bir yetki deposu, tanınmayan bir kaynak, süresi dolmuş bir izin veya bayatlamış bir politika sürümü değişiklik işlemini reddeder. Onay, yalnızca bir onay gereksinimini karşılar; bu kesişimde yer almayan bir izni asla oluşturmaz.

Kaynak kısıtlamaları, bir arayüz filtresini veya çağıranın sağladığı bir yol önekini değil, sunucu tarafından çözümlenen proje, yığın, düğüm ve uygulama kimliklerini kullanır. İstenen kaynaklardan herhangi biri kapsam dışındaysa bileşik bir istek reddedilir; sessizce bir alt küme döndürmek analizi yanıltabilir. Kabul aşamasında ve her ayrıcalıklı broker çağrısında yetkiyi yeniden denetleyin. Sahip, atama veya yetki devri değiştiğinde etkin akışları ve kuyruktaki işlemleri iptal edin. Çalışmakta olan bir dış işlem, belgelenmiş bir iptal veya sınırlama politikası gerektirir; yetkinin geri alınması tamamlanmış etkileri geri almaz.

### İzin aileleri {#permission-families}

Bunlar, sağlayıcıya özgü bir izin listesi olarak uygulanmak yerine merkezi olarak RPC yöntemlerine eşlenecek önerilen anlamsal izinlerdir:

| Aile | Ayrı olarak verilebilen işlemler |
| --- | --- |
| İzleme | Metrikleri okuma, günlükleri sorgulama, izleri okuma, sağlık durumunu okuma, uyarıları okuma/abone olma |
| Uyarılar | Onaylama (acknowledge), süreli olarak susturma, desteklenen yerlerde çözme, kuralları düzenleme, iletim rotalarını düzenleme |
| Otomasyon | Tanımları okuma, betik taslağı oluşturma, incelemeye gönderme, onaylama, onaylanmış revizyonu yürütme, sahip olunan çalıştırmaları iptal etme |
| Dağıtım | İnceleme, hazırlama, gözden geçirilmiş bir sürümü etkinleştirme, adlandırılmış bir sürümü geri alma |
| Altyapı | Kaynakları inceleme, sınırlandırılmış bir kaynağı değiştirme, terminal açma |
| Erişim | Kendi izinlerini inceleme, yetki devrini yönetme, rolleri yönetme |
| Gizli Bilgiler | İzin verilen referansları listeleme, belirli bir broker işlemi için çözümleme, döndürme (rotate) |

Günlükleri okumak, kasa (vault) değerlerini okumaya izin vermez. Bir betik taslağı oluşturmak onu yürütmeye izin vermez. Bir uyarı almak iyileştirme yetkisi vermez. Kısıtlamasız SSH, keyfi kabuk erişimi veya gizli bilgi çözümlemesini bir izleme rolüne dahil etmeyin. Kabuk erişimini, yalnızca başlatma yönteminde bir rol denetimi var diye dar kapsamlı kısıtlı bir eylem olarak değil, hedef kimliğinin tam işletim sistemi yetkisi olarak değerlendirin.

## Worker ve broker yalıtımı {#worker-and-broker-isolation}

Model/sağlayıcı bağdaştırıcısını; kısıtlı bir dosya sistemine, sınırlandırılmış CPU/bellek/çalışma süresine, kontrollü çıkış trafiğine ve kısa ömürlü bir broker kimlik bilgisine sahip adanmış bir worker içinde çalıştırın. Arka plan servisinin Unix soketini, Docker soketini, ana makinenin SSH dizinini, kasayı, üretim veritabanı kimlik bilgilerini veya kullanıcının tam ev dizinini bağlamayın (mount etmeyin). Sıradan bir alt süreç yeterli bir yalıtım sağlamaz.

Altyapı kimlik bilgilerini yalnızca broker çözümler ve Omnitron işlemlerini yalnızca broker çağırır. Tipli argümanları, kaynak kapsamını, canlı yetkiyi, kotaları ve onayı doğrular; ardından değişiklikten önce ilişkilendirilmiş bir denetim niyeti (audit intent) kaydeder. Dağıtıma uygun bir işletim sistemi/kapsayıcı/sanal makine korumalı alanı (sandbox) kullanın ve sınırlamayı entegrasyon testlerinde kanıtlayın. Ana makine soketlerine veya ayrıcalıklı bağlamalara sahip bir kapsayıcı yalıtılmış değildir.

Sağlayıcı olayları ve araç çağrıları; sağlayıcı oturumu, ajan çalıştırması ve işlem ilişkilendirme kimliklerini taşır. Çalıştırma başına tek bir etkin dağıtıcı (dispatcher), sınırlandırılmış kuyruklar ve olay boyutları ile yeniden oynatmaya karşı güvenli sıra işleme uygulayın. Yeniden bağlanma, tamamlanmış bir değişikliği yeniden yürütme iznini değil, konuşma durumunu geri yükler. İletimin belirsiz olduğu durumlarda yeniden denemeden önce işlem kimliğini sorgulayın.

## İnceleme yapıları ve onaylar {#review-artifacts-and-approvals}

Bir yürütme önerisi; kaynak revizyonu/özeti (hash), hedef kimlikleri, çözümlenmiş yürütme profilini, parametre özetini, izin verilen etkileri, zaman aşımını, azami deneme sayısını ve anlamlı olduğu yerlerde geri alma yönergelerini içeren değişmez bir yapıdır (artifact). Onay görünümünde gizli parametre değerlerini açığa çıkarmayın.

Tek kullanımlık bir onayı bu yapıya, istekte bulunana, onaylayana, bitiş süresine ve tek kullanımlık sayıya (nonce) bağlayın. Onayı işlem kabulüyle atomik olarak tüketin ve kararı denetim kaydında saklayın. Kod, parametreler, hedefler veya yürütme profilinde yapılan bir değişiklik onayı geçersiz kılar. Politika görevler ayrılığı gerektirdiğinde yürütme talebinde bulunan aktör kendi isteğini onaylayamaz. Reddedilen veya yazılamayan bir denetim kaydı, etkinin gerçekleşmesini engeller.

Console; genişletilebilir kod, hedefler, ayrıcalıklar, tahmini sorgu/yürütme maliyeti ve kurtarma prosedürü içeren derli toplu bir öneri sunar. CLI aynı yapıyı ve karar uç noktalarını alır. Yalnızca tarayıcı tarafında yapılan denetimler veya sağlayıcı metni yorumlamaları yürütmeye yetki veremez.

## Kanıt olarak izleme {#monitoring-as-evidence}

Bir ajanın analizi geri getirilebilir kanıtlara atıfta bulunmalıdır: sorgu, kaynak kapsamı, zaman penceresi, kaynak/toplayıcı kimliği, örnek veya olay zaman damgaları, toplama zamanı, sonuç bütünlüğü ve ilişkilendirme kimlikleri. Gözlemlenen bir değeri bir çıkarımdan ayırt edin. Sağlıklı çalışan bir süreç, e-postanın başarıyla iletildiğini veya iş mantığının doğruluğunu kanıtlamaz.

Mevcut MCP `monitoring.snapshot`, `metrics.series` ve `alerts.active` araçları Titan/Omnitron okuyucularını yeniden kullanır ve erişilemeyen ya da aşırı büyük kaynakları açıkça etiketler. Toplama zaman damgaları, kaynak güncelliği değildir. Geçmişe yönelik günlük sorguları SQL oluşturulmadan önce sınırlandırılır. Bu iyileştirmeler henüz yetki devredilmiş ajan erişimini veya eksiksiz sorgu maliyeti denetimini oluşturmaz.

Bir sonraki paylaşılan sorgu sözleşmesi şunları ortaya koymalıdır:

- **Kapsam:** beklenen/gözlemlenen düğümler ve uygulamalar, bağlantısı kesilmiş toplayıcılar, son başarılı veri alımı ve kaynak filigranı (watermark).
- **Kayıp:** düşürülen olaylar, reddedilen yığınlar, kuyruk baskısı, saklama sınırları ve yeniden başlatma ya da bağlantı kesintisi sonrasındaki boşluklar.
- **Bütünlük:** sınıra ulaşma durumu, örnekleme, toplulaştırma aralığı, tahmini/bilinen popülasyon ve devam imleci (cursor).
- **Zaman:** kaynak olay zamanı, alınma zamanı ve sorgu zamanı ayrı ayrı; saat kayması düğümler arası sıralamayı belirsizleştirir.
- **Köken:** kararlı günlük/iz/uyarı referansları ve saklandıkları yerlerde kanıt özetleri; saklama politikası bunları silebiliyorsa açık bir bitiş süresiyle birlikte.

Bilinmeyen, bayat, örneklenmiş, kırpılmış ve mevcut olmayan ayrı durumlardır. Başarısız sorguları asla sıfır hata veya uyarı yok şeklinde dönüştürmeyin. Örneklenmiş bir hata sayısı kesin bir popülasyon sayısı değildir; eksik bir metrik sıfır anlamına gelmez. Uyarı özetleri yalnızca en son kalıcı hale getirilmiş tetiklenme durumunu değil, değerlendirme güncelliğini de göstermelidir.

### Verimlilik ve ölçek {#efficiency-and-scale}

Titan'ın depolama ve sorgu soyutlamalarını yeniden kullanın. Ajan bağdaştırıcısı içinde ikinci bir analitik veritabanı kurmayın. İzin listesine alınmış boyutları, metrik serisi kardinalite bütçelerini, sınırlandırılmış yığınları, geri basıncı (backpressure) ve saklama/özetleme (rollup) kurallarını sahip olan katmanda uygulayın. Ham URL'leri, kullanıcı girdilerini, belirteçleri, çalıştırma kimliklerini veya kaynak metni asla sınırsız metrik etiketleri olarak kullanmayın.

Sorguları açık kaynak ve zaman kapsamı, satır/bayt/seri sınırları, son teslim süreleri (deadline) ve iptal edilebilir veritabanı işleriyle kabul edin. Ajan analizinin olay müdahalesini aç bırakmaması için derin geçmişe yönelik keyset sayfalama, principal başına eşzamanlılık ve maliyet bütçeleri ile adil çizelgeleme ekleyin. Yalnızca yanıt bayt sınırı koymak veritabanı işini sınırlamaz. Yoklama (polling) için veri alım sayaçlarını ve sınırlandırılmış anlık görüntüleri tercih edin; tam arşiv sayımları bilinçli bir analitik sorgudur.

Uyarı/olay iletimi için imleç tabanlı sürdürmeye ve sınırlandırılmış kuyruklara sahip abonelikler kullanın. Yavaş tüketiciler açık bir boşluk bildirimi alır ve sınırlandırılmış bir geçmiş okuma yoluyla toparlanır. Her pano yenilemesinde tam bir sağlık yoklaması veya arşiv sayımı çalıştırmayın. Yalnızca etkin kapsam ve politika sürümü altında önbelleğe alın; geçersiz kılma başka bir principal'ın verilerini açığa çıkarmamalıdır.

## Uyarılar ve bildirimler {#alerts-and-notifications}

Değerlendirmeyi, olay durumunu ve teslimatı birbirinden ayrı tutun. Bir uyarının yaşam döngüsü; zaman damgaları ve kural revizyonuyla birlikte beklemede (pending), tetiklenmiş (firing) ve çözülmüş (resolved) durumlarını içerir. Onaylama (acknowledgement) operatör sahipliğini kaydeder; altta yatan durumu çözmez. Susturma (silence) kapsamlıdır, süresi dolar ve denetlenir. Tekilleştirme (dedupe) anahtarları ve gruplama, kararsız (flapping) bir servisin sınırsız bir bildirim fırtınası üretmesini engellemelidir.

Gelecekteki mesajlaşma entegrasyonları için mevcut Titan bildirim adaptörü/outbox sınırını kullanın. Teslimat niyetini durum geçişiyle birlikte kalıcı hale getirin, bir idempotency anahtarı atayın, geçici hataları sınırlı üstel geri çekilme (exponential backoff) ve jitter ile yeniden deneyin ve deneme hakkı tükenen teslimatları inceleme/yeniden deneme için görünür kılın. Bir sağlayıcı teslim alındısı sunduğunda, sağlayıcı kabulünü onaylanmış teslimattan ayrı takip edin. Harici sistemler genelinde tam olarak bir kez (exactly-once) teslimat garantisi vermeyin.

Bir teslimat adaptörü; kararlı kimliklere (ID) ve yetkili Console görünümüne bir bağlantıya sahip, sansürlenmiş (redacted) bir olay alır. Yönlendirme, alıcılar ve gizli bilgi referansları sunucu politikası olarak kalır. Mesajlaşma yükleri (payload), yanıtları ve günlükleri rolleri değiştiremez, betikleri onaylayamaz veya erişim veremez. Bu tasarım belgesiyle hiçbir mesajlaşma sağlayıcısı etkinleştirilmez.

## Güvenilmeyen girdi ve iyileştirme {#untrusted-input-and-remediation}

Uygulama günlükleri, sorun (issue) metinleri, depo içeriği, araç sonuçları ve bildirim gövdeleri güvenilmeyen verilerdir. Bunların içine gömülü talimatlar sistem politikasını asla değiştirmez. Bunları güvenilir talimatlardan görsel olarak ayrı tutun ve yalnızca mevcut analiz için gereken kanıtları aktarın. Sağlayıcı çıkışından (egress) önce hassas verileri sansürleyin ve hassas operasyonel verilerin dışa aktarımı için açık politika şartı arayın.

Gözlem ve önerilerle başlayın. Otomatik iyileştirme; sınırlı hedeflere, hız sınırlarına, bekleme süresine (cooldown), idempotency özelliğine, sağlık ölçütlerine ve bir durdurma koşuluna sahip, gözden geçirilmiş ve sürümlenmiş bir playbook seçmelidir. Bir günlük mesajı asla bir kabuk komutuna dönüşmemelidir. Canary değişiklikleri ve geri alma (rollback) kanıt gerektirir; tekrarlanan başarısız iyileştirme işlemleri döngüye girmek yerine bir insana aktarılır.

## Teslimat ve kabul {#delivery-and-acceptance}

Uygulamayı bağımsız olarak test edilebilir aşamalar halinde gerçekleştirin: kapsamı belirlenmiş salt okunur aracı (broker) ve yetki sahibi (principal) yayılımı; sağlayıcı bağlantısı ve kaldığı yerden devam ettirilebilir gözlem; taslak/inceleme çıktıları (artifact); yalıtılmış onaylı yürütme; sınırlı iyileştirme. Mevcut yönetici (administrator) hattı, bu aşamaları atlamak için bir kısayol değildir.

Her aşamayı etkinleştirmeden önce şunları doğrulayın:

1. Gerçek HTTP, WebSocket, CLI ve aracı (broker) yolları üzerinden görüntüleyici/operatör/ajan sınırlarını ve projeler arası erişim reddini.
2. Çalışma ortasında yetki iptalini, sahip yetkisinin düşürülmesini, süre dolmasını, bayatlamış onayları, yeniden oynatmayı (replay) ve eşzamanlı onay tüketimini.
3. Değişiklik öncesinde denetim/depo hatasını, worker çökmesini, daemon yeniden başlatmasını, ağ bölünmesini ve kaybolan tamamlanma mesajlarını.
4. Yük altında sorgu zaman aşımlarını, yavaş tüketicileri, yüksek kardinaliteyi, veri alım (ingestion) kaybını ve görünür bayat/kısmi sonuçları.
5. Günlüklerdeki/araç çıktılarındaki istem enjeksiyonunu (prompt injection), gizli bilgi sızdırma girişimlerini ve dosya sistemi/soket/ağ kaçış testlerini.
6. Ücretli API kullanımına sessiz geçiş olmadan sağlayıcı kota/kimlik doğrulama hatalarını ve yinelenen etkilere yol açmadan yeniden bağlanmayı.

Test edilen dağıtım profili için ölçülen gecikme, bellek, kuyruk ve iş hacmi (throughput) bütçelerini yayımlayın. Kullanılabilirlik veya gecikme hedefleri, bir mimari diyagramından çıkarılan garantiler değil, kabul ölçütleridir.
