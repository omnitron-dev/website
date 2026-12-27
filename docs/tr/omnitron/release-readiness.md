---
id: "tr/omnitron/release-readiness"
slug: "/tr/docs/omnitron/release-readiness"
title: "Sürüm hazırlığı"
description: "Kontrol düzlemi, yürütme, güvenlik, Console ve paket entegrasyonları için sıralı uygulama ve kabul planı."
locale: "tr"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "cf9ba43e530767b6"
---

# Sürüm hazırlığı {#release-readiness}

Bu sayfa uygulama ve kabul kapılarını tanımlar. Canlı bir sürüm durum raporu değildir. Her kapı kod, zorlayıcı (adversarial) testler, dokümantasyon ve paketlenmiş doğrulama gerektirir. Bir kurulumun etkinleştirilmesi kendi gözden geçirilmiş kaydını gerektirir. **Uygulandı**, **doğrulandı** ve **etkinleştirildi** durumlarını ayrı ayrı takip edin: Başarılı bir kaynak testi, çalışan filonun bir düzeltmeyi aldığını kanıtlamaz. Bu kararlar için adayın yeterlilik belgesini ve her kurulumun durumunu kullanın.

Kapsam, bilinen sürüm engelleyicilerini ve önceden belirlenmiş ürün kısıtlamalarını içerir. Bir öğeyi yol haritası özelliği olarak yeniden adlandırarak sessizce ertelemeyin. Harici bir bağımlılık tamamlanmayı engelliyorsa, ilgili bağımlılığı kesin biçimde kaydedin ve kabul ölçütleri sağlanana kadar yeteneği kullanılamaz veya açıkça kısıtlanmış durumda tutun.

## Nihai npm yeterlilik doğrulaması {#final-npm-qualification}

Tek bir kaynak commit'i dondurun ve bunun kesin arşiv grubunu hazırlayın. Belgeleri `--status` ile kontrol edin. `--finish` seçeneğini Omnitron kayıt defterindeki [yetkili yayıncı](../community/contributing.md#release-process) için ayırın.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

Hazırlık aşaması derleme ve paketlemeyi bir kez yapar, ardından üç bağımsız npm tüketicisini kontrol etmeden önce arşivleri saklar: minimal çalışma zamanı, tüm genel paketlerin bir arada kullanımı ve tek başına Lumen. Her biri kurulu arşiv kimliklerini doğrular ve bir denetim çalıştırır; Lumen tüketicisi ayrıca SSR, MCP ve tarayıcı davranışını kontrol eder. `release.json` yalnızca kabul ve temizlik işlemleri başarıyla tamamlandıktan sonra yazılır. Reddedilen bir tüketici, aynı üretici ve arşiv baytları üzerinden kabulü yeniden deneyebilir; değişen girdiler veya hasarlı arşivler yeniden kullanımı reddeder.

`--status` ve yayımlama; kabul edilmiş arşiv envanterini, kanonik üretici ve kabul belgelerini, kaynak commit'ini, tarifi, politikayı ve bağımlılık kilit dosyasını doğrular. Yayımlama işlemi derlemeleri, tüketici kontrollerini veya çalışma zamanı ağacı karma (hash) hesaplamasını tekrarlamaz. Yayımlama süreci, kayıtlı üreticiden farklı bir Node sürümü veya ortam kullanabilir. Eksik kabul, tamamlanmamış temizlik veya değişmiş kanıtlar yayımlamayı engeller.

Çalışma zamanı yeterlilik doğrulaması ayrı bir işlemdir:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Kabul edilen hazırlığı ilk temiz derleme olarak doğrular, ikinci bir bağımsız derleme gerçekleştirir ve yapılandırılmış Node sürümleri üzerinde CI ile yerel geçiş/geri alma (transition/rollback) süreçlerini zorunlu kılar. Karşılaştırma, CI ve yerel yeterlilik doğrulamaları eşzamanlı çalışır ve kendi aşama kanıtlarını saklar. Başarısız olan veya kullanılamayan bir aşama başarısız ya da kullanılamaz olarak kalır; npm kabulü bunun yerini almaz. Yönetilen çalışma zamanı güncellemeleri bu yeterliliği gerektirir. Tam çalışma zamanı yeterlilik doğrulaması npm yayımlaması için bir ön koşul değildir.

Çalışma zamanı kabulü ayrıca hedef kurulumun kabul sözleşmesini de kapsar:

1. Uzak sürüm kabulü, doğrulanmış yerleşik sahip (resident owner) protokolünü ve
   o kurulumun kullanacağı kesin Node hedefini kullanır. Dondurulmuş bir uygulama
   kendi SDK'sına sahiptir; sahibin Git commit'i ile eşitlik bir uyumluluk sözleşmesi
   değildir. Eksik kimlik, desteklenmeyen sahip protokolü, eksik kapanım (closure)
   veya farklı bir hedef teslimatı reddetmelidir. Bkz. [sürüm kabulü](./releases.md).
2. Derleyici ve linter kontrolleri üretim kodunu ve tüm test düzeneklerini (fixtures)
   kapsar. Omnitron'un sunucu testleri katı arka uç seçeneklerini devralır; Console
   testleri ise tarayıcı yapılandırmasını kullanır. Her ikisi de normal çalışma alanı
   tür denetiminin (typecheck) parçasıdır.
3. Yerel yeterlilik doğrulaması, aday SDK ile derlenmiş bir uygulamayı önceki
   yürütme sahibi üzerinden teslim eder, özel bağımlılık grafiğini doğrular,
   doğrulanmış kurulumu yeniden kullanır ve korunan uygulamayı geri yükler.
   Eşleşen bir denetleyici sürümü tek başına uygulama uyumluluğunun kanıtı değildir.
   CLI ve Console kabulünü yalıtılmış düzeneklerden ayrı olarak kaydedin.

Önceki bir commit'ten alınan başarılı bir sonucu seçilen commit için kanıt olarak
yeniden kullanmayın. Hazırlık ve yayımlama filoyu etkinleştirmez. Gereken herhangi
bir canlı duraklatma, öncelikle açık bir geçiş, doğrulama ve geri alma planı gerektirir.

Bir bakımcı SDK dışa aktarımı için yeniden üretilebilirlik kapısını kaynak deposundan çalıştırın:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Bu bağımsız komut, iki ayrı çalışma kopyasında olağan dondurulmuş kurulumu ve tam
derlemeyi çalıştırır, ardından hem mühürlü çalışma zamanını hem de normalleştirilmiş
her paket arşivini karşılaştırır. Başarılı bir çıktı `runtime/`,
`sdk/framework-manifest.json`, SDK arşivlerini ve `QUALIFICATION.json` dosyasını
içerir. Yeterlilik belgesini tamamlanma işareti olarak değerlendirin; kısmi bir
dizin kabul edilmiş bir dışa aktarım değildir. `--revision` olmadan seçilen commit `HEAD` olur.

[Bakımcı sürüm iş akışı](../community/contributing.md#release-process) kabul edilen
hazırlığı ilk yeniden üretilebilirlik derlemesi olarak yeniden kullanırken, bağımsız
komut her ikisini de sıfırdan oluşturur. Dışa aktarımı doğrulanmış arşivlerden yapın.
Temiz bir Git durumu mevcut bir derleme dizinini kanonik hale getirmez: Console
yayımlaması, açık sekmelerin kendi parçalarını (chunks) yüklemeye devam edebilmesi
için daha eski karma (hash) uygulanmış varlıkları saklar. Sunulan bu nesiller yeni bir
SDK arşivine ait değildir. Mühürlü hazırlık arşivlerini bir çalışma kopyasının daha
sonraki bir paketiyle değiştirmeyin.

## Değişmezler {#invariants}

- Tek bir proje birden fazla ortama/yığına (stack) sahiptir; bir tahsis (allocation)
  kendi projesini, yığınını, iş yükünü, revizyonunu ve düğüm örneklemesini (node incarnation)
  tanımlar. Görünen adlar ve ağ adresleri sahiplik tesis etmez.
- Kysera veritabanı temel yapılarını ve taşıma (migration) mekanizmasını üstlenir;
  Titan yeniden kullanılabilir yaşam döngüsü, politika, sözleşmeler ve entegrasyon sağlar;
  Omnitron altyapı niyetini ve operasyonlarını üstlenir. Xec yürütme ve SSH'ı, Prism ise
  yeniden kullanılabilir etkileşimi üstlenir.
- CLI, Console ve ajanlar aynı sunucu sözleşmelerini, izinleri, işlem günlüğünü ve
  tanılama nedenlerini kullanır. İstemciler bir işlemin güvenli olup olmadığına asla karar vermez.
- Her değişiklik (mutation), geçerli yetki ve kesin kaynaklar üzerinden kabul edilir.
  Zaman aşımı, uzlaştırılana kadar bilinmeyen bir sonuç anlamına gelir; başarı veya
  yeniden oynatma izni anlamına gelmez.
- Çalışan uygulamalar, sabitlenmiş deneyler, veriler ve geçmiş kanıtlar geliştirme ve
  arka uç yükseltmeleri sırasında korunur. Süreç sahibinin (process-owner) değiştirilmesi
  gözden geçirilmiş bir duraklatma ve geri alma planı gerektirir. Kaynak derlemeleri
  yalıtılmış çıktılar kullanır.
- İsteğe bağlı özellikler bağımsız olarak içe aktarılabilir kalır. Temel bir arka plan
  servisi (daemon), bir ajan SDK'sı, tarayıcı düzenleyicisi, bulut hesabı veya
  mutabakat servisi gerektirmez.

## Sıralı teslimat kapıları {#ordered-delivery-gates}

| Kapı | Uygulama ve mimari sınır | Kabul kanıtı | Bağımlılıklar |
| --- | --- | --- | --- |
| G00 — Temel hat | Kaynak revizyonlarının, etkin yapıtların, sahiplerin, uygulama PID'lerinin/başlangıç zamanlarının, veritabanı şemasının, replikasyon alındılarının ve sabitlenmiş deney ortamının envanterini çıkarın. Tekrarlanabilir, izole bir test ortamı ve hata düzenekleri kurun. | Öncesi/sonrası envanteri, değişmez geri alma yapıtları, geliştirme sırasında canlı bağımlılık değişimi olmaması. | — |
| G01 — Küme yetkisi | Anonim seçim yetkisini kaldırın; makine kimliğini izin verilen işlemlere bağlayın. Uçucu liderlik varsayımlarını kalıcı koordinasyon, açık hata semantiği ve çitleme (fencing) ile değiştirin. Ön tanımlı yönetici kimlik bilgileriyle güvensiz ağ yayınını reddedin. Kümenin tam olarak hangi veritabanı/koordinasyon erişilebilirliğini gerektirdiğini açıkça belirtin. | Sahte kimlik, tekrar oynatma, bayat dönem, yeniden başlatma, eşzamanlı denetleyiciler, ağ bölünmesi, veritabanı kaybı ve gecikmeli yanıt testleri. Belirsiz yetki altında hiçbir liderlik veya etki kabul edilmez. | G00 |
| G02 — Yığın yaşam döngüsü | Tam proje/yığın/tahsis sahipliği, serileştirme ve kalıcı işlem kimliği ile düğüm onaylı durdurma. Kısmi arızada uzak gözlemi ve altyapıyı koruyun. Başka bir yığını durdurmadan yeniden denemeleri, kaybolan yanıtları, erişilemeyen düğümleri ve eski dağıtım kimliklerini ele alın. | Biri erişilemeyen düğüme sahip çok düğümlü testler, durdurma hatası, bayat enkarnasyon, denetleyici yeniden başlatması ve yinelenen istek testleri. CLI ve Console durdurulmuş, kısmi ve bilinmeyen sonuçlar üzerinde mutabık kalır. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh`, `ssh2`'den türetilen gözden geçirilmiş protokol uygulamasının, MIT atfının, istemci sözleşmelerinin, SFTP'nin ve bağlantı kiralamalarının sahibidir. Xec Core bu paketi komut yürütmeye uyarlar; uygulamalar başka bir SSH istemcisi veya protokol politikası eklemez. Yukarı akış kusurlarını ve sahiplenilen çatalı denetleyin; güven, akış, PTY/yeniden boyutlandırma, yönlendirme, iptal ve son teslim sürelerini doğrulayın. Genel tipler ve protokol aynı arşivlerden kurulabilmeli ve çalışabilmelidir. | Bağımsız OpenSSH birlikte çalışabilirlik düzenekleri; parola/anahtar/ajan kimlik doğrulaması; sunucu anahtarı uyuşmazlığı; Unicode/ikili aktarım; paralel kanallar; geri basınç; kesintiye uğramış aktarım; tünel temizliği; sızdırılmış süreç, tanımlayıcı veya gizli bilgi olmaması. Bağımlılık sınırı kontrolleri doğrudan içe aktarmaları geçişli kilit kayıtlarından ayırır. İlgili yukarı akış raporlarını yeniden üretin ve alınan önlemleri kaydedin. | G00; filo etkinleştirilmeden önce G02 |
| G04 — Paylaşılan erişim politikası | Paylaşılan politika katmanında kaynak kapsamlı yetkileri, özel rolleri, açık reddetmeyi, yetkilendirme üst sınırlarını, oturum iptalini ve hesap askıya almayı tamamlayın. İnsan, servis ve ajan kimliklerini ayırın; ayrıcalıklı makine kimlik bilgileri kullanıcı yetkilendirmesine dönüşemez. MFA/SSO'yu test edilmiş kayıt ve kurtarma süreçlerine sahip isteğe bağlı kimlik bağdaştırıcıları olarak tasarlayın. | HTTP, Netron, CLI ve Console üzerinden aynı izin/reddetme matrisi; projeler arası izolasyon; canlı iptal; yetki yükseltme ve bayat oturum testleri; uygulama entegrasyon testleri. | G01 |
| G05 — Sürüm işlemi | Yayınlanabilir tüm çalışma alanlarını keşfedin; dışa aktarımları ve bağımlılık sıralamasını doğrulayın. Prova çalıştırmasını salt okunur, ön sürüm etiketlerini doğru, git değişikliklerini kapsamlı, etiket gönderimini kesin ve kısmi yayınlamayı yayımlanmış sürümlerin üzerine yazmadan sürdürebilir hale getirin. Eksik yayınlama giriş noktalarını onarın. | Kesintiye uğramış yayınlama, mevcut sürüm, ayrışmış etiket, kirli çalışma ağacı, yeniden çalıştırma ve ön sürümü kapsayan korumalı alan kayıt defteri ve git uzak depoları; paket envanterinde eksik yoktur. Yayınlama ayrı bir operatör eylemi olarak kalır. | G00 |
| G06 — Kayıt defteri entegrasyonu | Doğrulanmış Xec/Kysera yapıtlarını yayımlayın, Omnitron ve uygulama bildirimlerinde kayıt defteri sürümlerini tüketin ve sürüm zamanındaki kardeş dizin yollarını/vendor geçersiz kılmalarını kaldırın. Kasıtlı geliştirme çalışma alanlarını açık bir mod olarak koruyun. Göçleri (migration) Omnitron'un cephesi üzerinden erişilebilir tutun. | Kardeş depolar erişilemez durumdayken tarball arşivlerinden temiz kurulum/derleme/test; bildirimler ve kilit dosyaları uyumludur; her uygulama için çalışma zamanı kapanışı ve göç kontrolleri. | G03, G04, G05 |
| G07 — Zorunlu kalite kapıları | Lint/tip hatalarını, geçerliliğini yitirmiş düzenekleri ve hataları gizleyen test komutlarını onarın. CI'da lint, derleyici, anlamlı birim/entegrasyon/güvenlik testleri, paket dışa aktarımları, dokümantasyon ve temiz kurulum kontrollerini zorunlu kılın. Servis düzeneklerini izole edin ve temizlik sırasında asıl hatayı koruyun. | Başarısız testler CI'ı durdurur; erişilemeyen zorunlu düzenekler açıkça hata verir; desteklenen Node/platform matrisi geçer; web sitesi bağlantı/içerik kontrolleriyle derlenir. | G01–G06; sonraki her kapı için genişletilir |
| G08 — Kalıcı tanılama | Günlük/metrik/denetim onaylarını, sınırlı kuyrukları, hata bildirimlerini ve sorgu bütçelerini tamamlayın. Tam zaman damgalarını/çok satırlı sınırları, tekilleştirme kimliklerini ve açık tarihsel boşlukları koruyun. Sürdürülebilir imleçler ile kalıcı teslimat, yeniden denemeler ve ölü mektup (dead-letter) görünürlüğü sağlayan bir Titan bildirim bağdaştırıcısı ekleyin. | Çökme/zaman aşımı/tekrar oynatma/yük testleri, kaynaktan veritabanına mutabakat, sınırlı bellek/depolama davranışı, CLI ve Console'da özdeş tanılama kodları. Hassas etkilerin kalıcı denetim kanıtı vardır veya reddedilirler. | G01, G02, G04 |
| G09 — Kanonik topoloji | Docker/bare-metal/çok düğümlü yapılar ile izole projeler arası servis sözleşmeleri dahil olmak üzere ortam, tahsis, kaynak bağlama ve yönlendirme modellerini tamamlayın. Mevcut topoloji düzenleyicisini ve okuma modelini genişletin; paralel bir proje kayıt defteri oluşturmayın. | Gidiş-dönüş taşınabilir yapılandırma; belirsizliğe yer bırakmayan sahiplik; bildirilen ve gözlemlenen kanıtlardan elde edilen bağımlılık kenarları; bayat ve eksik kanıtların ayırt edilmesi; dar ve geniş ekran boyutlarında erişilebilir düzenleyici. | G02, G04, G08 |
| G10 — Kalıcı işlemler ve kurtarma | Dağıtım, göç, değiştirme ve ölçeklendirme için kalıcı olarak saklanan tek bir plan/kabul/yürütme/doğrulama yaşam döngüsünü yeniden kullanın. Düğüm-enkarnasyon çitlemesi, kapasite rezervasyonları, hata alanları, yedek havuzlar, hazırlık bütçeleri ve telafi ekleyin. Durumlu kurtarma, sağlayıcıya özgü bir veri ve çitleme sözleşmesi gerektirir. | Her geçişte denetleyici çökmesi; yinelenen teslimat; düğüm kaybı; tükenmiş kapasite; bayat sahip; güvenli durumsuz değiştirme; sağlayıcıya özgü durumlu kurtarma ve geri alma tatbikatları. Körleme tekrar oynatma veya otomatik veri yük devri yoktur. | G01, G02, G08, G09 |
| G11 — Xec otomasyonu | Değişmez yürütülebilir revizyonları ve girdileri saklayın; doğrulama/ilerleme/çıktı bilgilerini görünür kılın ve kalıcı zamanlama/webhook kabulü ekleyin. Yeniden başlatılabilir işleri mutabakat gerektiren etkilerden ayırın. Güvenilmeyen kod yürütme, kaynak ve gizli bilgi bütçelerine sahip gerçek bir izolasyon sınırı kullanır. | CLI/Console eşdeğerliği; yapıt kurcalama reddi; iptal/yeniden başlatma davranışı; tetikleyici tekilleştirme; korumalı alan kaçış sınırları; sınırlı çıktı ve kaynak tüketimi. | G03, G04, G08, G10 |
| G12 — Ajan bağdaştırıcıları | İsteğe bağlı sağlayıcı SDK bağdaştırıcıları aynı yetkilendirilmiş kimlikleri ve gözden geçirilmiş işlem sözleşmelerini kullanır. Ayrıcalıklı yürütmeden önce günlüklerin, metriklerin, topolojinin ve uyarıların analizini destekleyin. Abonelik/API kimlik doğrulamasını yönetici belirteçlerini devralmadan, desteklenen sağlayıcı sözleşmelerinden çözümleyin. | Sunucuda araç, kaynak, zaman ve bütçe bazlı zorlama; iptal edilen yetkilerin sonraki etkileri durdurması; kesin plan onayı; yeniden üretilebilir denetim; keyfi terminal atlatması olmaması. | G04, G08, G10, G11 |
| G13 — Dosyalar ve terminal | Verimli Netron aktarım akışları, sürdürülebilir düğümden düğüme kopyalamalar, çakışma/sürüm kontrolleri, sınırlı önizlemeler ve güvenli düzenleme eklerken çift/çoklu panel modelini koruyun. SSH yaşam döngüsü geri bildirimini ve açıkça yetkilendirilmiş oturum kurtarma/yeniden bağlanmayı tamamlayın. | İzin değişiklikleri, iptal, yeniden bağlanma, kısmi aktarım ve eşzamanlı düzenleme ile gerçek düğüm kopyalama/düzenleme; yol/sembolik bağlantı kaçış testleri; oturum sahipliği ve süre dolumu; klavye ve mobil boyut doğrulaması. | G03, G04, G08 |
| G14 — Console ürün tutarlılığı | Gezinme, tablolar, filtreler, menüler, iletişim kutuları, günlükler, topoloji, metrikler, dosyalar ve SSH için tek bir Prism etkileşim modeli uygulayın. Anında onay, işlem ilerlemesi, yeniden deneme/iptal ve eyleme geçirilebilir hatalar arka uç durumunu paylaşır. Klavye komutlarını odağı hapsetmeden kapsamlandırın; keşfedilebilir kısayollar sunun. Başlangıç paketlerini yetenek sınırlarına göre küçültün. | Yönetici/operatör/izleyici/özel kapsam için tarayıcı akışları, yalnızca klavye ile kullanım, odak geri yükleme, ekran okuyucu etiketleri, dar/geniş görünüm alanları, yeniden bağlanma ve yavaş/başarısız işlemler; ölçülmüş paket ve işleme bütçeleri. | G02, G04, G08–G13 |
| G15 — Koordineli kabul | Mühürlü adayları derleyin, göç genişletmesini ve geri almayı doğrulayın, mümkün olan yerlerde uygulama sahiplerini değiştirmeden arka ucu etkinleştirin, ardından uygulamaları ve genel arayüzleri doğrulayın. Kalan sınırları kesin olarak belirten eksiksiz paket/API/operasyon dokümanlarını ve sürüm notlarını yayımlayın. | Tam temiz kurulum paketi, web sitesi derlemesi, gerçek CLI ve Console üzerinden rol/SSH/dosyalar/dağıtım kontrolleri, kararlı uygulama kimlikleri, replikasyon ve alındı mutabakatı, korunan deney yapıtlarının değişmemiş olması. | G00–G14 |

Bekleyen etkin çalışma zamanı değişikliği yokken G05 hazırlanabilir. G07, uygulanan her
kapıyla birlikte büyür; sona ertelenmez. İlerleme küçük, gözden geçirilebilir commit'ler
aracılığıyla sağlanır. Paket sürümleri ancak çalışma zamanı, genel tipler ve paketlenmiş
yapıtlar aynı sözleşmeleri geçtikten sonra sürüm adayı haline gelir. SDK uyumluluğu
ayrıca, önyükleme yolu değişmeyen bir geliştirme kurulumu da dahil olmak üzere, aynı
yerleşik sahip üzerinden bir uygulama yükseltmesi ve geri alması gerektirir.
`applicationRuntimeResolution: 1` sahip yeteneğini arka uç sürümünden ayrı olarak
kaydedin. Yeni sahip başlatma ve yeni kabuk içe aktarmaları bu geçiş için geçerli sayılmaz.

## Etkinleştirme ve geri alma sözleşmesi {#activation-and-rollback-contract}

Her etkinleştirme kaydı mevcut ve aday özetlerini (digest), etkilenen süreçleri,
yapılandırma/şema değişikliklerini, kesin komutları, hazırlık son süresini, kabul
yoklamalarını, geri alma tetikleyicisini ve geri alma komutlarını adlandırır. Geçişten
önce yedek alın ve duraklama istemeden önce geri alma yapıtını doğrulayın. Yalnızca
arka ucu kapsayan bir devri, bir yürütme sahibini değiştirmek veya uygulamaları yeniden
başlatmak için izin olarak değerlendirmeyin.

Uyumlu eklemeli şema değişiklikleri ikili dosya geri alması sırasında yerinde kalır;
yıkıcı şema geri alması ayrı bir veri kurtarma kararı gerektirir. Desteklenen eski ve
yeni ikili dosyaları genişletilmiş şemaya karşı doğrulayın. Uzak yaşam döngüsü
değişikliklerinde, bir düğüm bir etkiyi doğrulayamasa bile gözlem ve kurtarmayı
erişilebilir tutun.

Sürüm kaydı; başarısızlıkları, alan hazırlığı için beklemeyi ve erişilemeyen kanıtları
birbirinden ayırmalıdır. Yeşil bir süreç göstergesinden başarı ilan etmemeli, eşiğini
zayıflatarak bir uyarıyı gizlememeli veya erişilemeyen bir sürecin durduğu çıkarımını
yapmamalıdır. Mevcut deney kimlikleri ve tarihsel boşluklar korunur.

### Bir değişiklik grubunu devreye alma {#roll-out-a-group-of-changes}

Grup için temiz bir kaynak commit'i seçin ve CI çalıştırmasının tamamlanmasını bekleyin.
Her hedef işletim sistemi, mimari ve Node çalışma zamanı için derleme yapın. Mevcut arka
uç, süreç sahibi ve Console revizyonunu, uygulama kimliği ve sağlığıyla birlikte ayrı
ayrı kaydedin. Mevcut sahip uygulamaları çalıştırmaya devam ederken bir arka uç devri
denetleyiciyi ilerletebilir.

Önce bir test düğümünü güncelleyin. Bir sonraki düğüme geçmeden önce kimliği doğrulanmış
RPC'yi, ilerleyen replikasyon onaylarını, taze bir günlük kaydının teslimatını ve temel
hatta göre uygulama sağlığını kontrol edin. Console'u sunan bir denetleyicide, yayımlanan
varlık sürümünü de doğrulayın ve etkilenen kullanıcı arayüzünü test edin. Yeni bir özellik
farklı bir sahip veya Console yeniden başlatması gerektiriyorsa, bu pencereyi açmadan önce
etkilenen süreçlerini, durdurma kriterlerini, geri alma yapıtını ve kurtarma bütçesini
belgeleyin. Her bileşen ve düğüm için son kabul edilen revizyonu kaydedin.

## Belgelendirme sözleşmesi {#documentation-contract}

Sahip katmanın belgelerini kodla birlikte güncelleyin: yürütme için Xec,
veritabanı temel bileşenleri için Kysera, yeniden kullanılabilir entegrasyon için Titan,
operasyonlar ve Console için Omnitron ve alana özgü davranışlar için uygulama depoları.
Önce kısa bir çalışan yol, ardından yapılandırma, hata/kurtarma semantiği,
izinler ve örnekler sunun. Herkese açık çerçeve belgeleri genel örnek projeler
kullanır; özel dağıtım ayrıntıları paketin dışındaki operatör kanıtlarına aittir.

Ayrıntılı mimari [Dayanıklı kontrol düzlemi](./resilient-control-plane.md) belgesinde yer almaktadır.
Bu plan rakip bir mimari değil, teslimat sırası ve kabul kapıları sağlar.


## Mevcut uygulama kanıtları {#current-implementation-evidence}

CI, iki bağımsız checkout'tan elde edilen sürüm yapıtlarını karşılaştırır. Omnitron 0.4.13;
kalıcı yürütme kaynağı incelemesi ve sonlandırılması, saklanan sürüm üretimi ve ayrı
`@xec-sh/ssh` API'si için yayımlanmış Xec 0.13.2 sözleşmelerini kullanır.
Commit edilmiş kilit dosyası çözümlenen sürümleri ve bütünlüğü kaydeder. Sürüm
hazırlığı, sürümleri değiştirmeden veya derlemeden önce hem bildirimleri hem de
kurulu sürümleri denetler. Yeterlilik doğrulaması, gerçek arşivleri ve kurulu
bağımlılık grafiğini denetler; önceki bir sürümün makbuzu değiştirilmiş bir
adayı doğrulamaz. npm teslimat yolu şöyledir:

1. Bu sözleşmeleri sağlayan Xec paketlerini yayımlayın ve doğrulayın.
2. Gerçek kayıt defteri kilit dosyasını oluşturun ve dondurulmuş bir Omnitron kurulumunu doğrulayın.
   Yalıtılmış testlerde kullanılan kaynak takma adları bu kapıyı karşılamaz.
3. Omnitron'un mühürlü arşiv grubunu hazırlayın ve tam npm tüketicilerini doğrulayın.
   Yalnızca kabul, temizlik ve kanonik makbuzlar onaylandıktan sonra yayımlayın.
4. Belgelendirme tüketicilerini yayımlanmış Lumen ve Prism sürümlerine göre doğrulayın.

Yönetilen bir çalışma zamanını güncellemeden önce, seçilen Node sürümleri üzerinde
bağımsız derleme karşılaştırmasını, CI'yı ve yerel geçiş/geri alma işlemlerini
ayrı ayrı tamamlayın. Kanıtları yalnızca tarifin doğrulanmış girdi kimliği
sözleşmesi aracılığıyla yeniden kullanın, ardından kurulumun gözden geçirilmiş
geçiş ve geri alma planını uygulayın. Yeterlilik doğrulaması npm teslimatıyla
paralel yürütülebilir; yayımlanmış olması bu doğrulamadan geçtiğini onaylamaz.

Bunlar bağımlılık ve kabul gereksinimleridir; seçilen bir adayın yayımlandığına,
çalışma zamanı değişiklikleri için doğrulandığına veya etkin olduğuna dair canlı bir iddia değildir.

Çalışma zamanı ve geliştirme bağımlılıklarını denetlemek için `pnpm audit --audit-level low`,
paketlenmiş arşivlerin içindeki her genel dışa aktarımı doğrulamak için ise `pnpm check:packages`
komutunu çalıştırın. CI ve sürüm hazırlığı ayrıca gerçek arşivleri bağımsız bir
npm tüketicisine kurar ve üretim bağımlılıklarını denetler: çalışma alanı geçersiz kılmaları
yayımlanmış bir tüketiciyi korumaz. KB, test edilmiş çıkarma bağımlılık ağacını standart
npm paketlenmiş bağımlılıklarını kullanarak yayımlar. Çerçeve kabulü, hem npm kurulumunda
hem de taşınabilir uygulama grafiği somutlaştırıldıktan sonra dahil edilen her paketin kimliğini,
dosyalarını ve bildirilen bağımlılık kenarlarını denetler. Bildirilmemiş paketler, değiştirilmiş
dosyalar, eksik bağımlılıklar ve arşiv bağlantıları reddedilmeye devam eder.
Her hedefin yine de kendi çalışma zamanı kimliğine, başlatma kanıtına ve yaygınlaştırma kaydına ihtiyacı vardır.

G09 ve G14, üretim topolojisi bileşeninin ve yönlendirme çalışanının Chromium
denetimini içerir. Playwright Chromium kurulumundan sonra `pnpm --filter @omnitron/console test:browser`
komutunu çalıştırın. Test düzeneği paylaşılan servisleri 320, 768 ve 1440 CSS
pikselinde sınar. Bildirilen tüm bağlantılar işlenmeli, panel ve denetçi sınırları sığmalı
ve işaretçi veya klavyeyle değiştirilen konumlar yeniden yükleme sonrasında korunmalıdır.
Çalışan bir kurulumda ayrıca işlenen bağlantı sayısını envanterle karşılaştırın ve
kanıtını incelemek için bir bağlantı açın. Bkz. [topoloji kontrolleri](./console.md#topology).

[Sistem görünümü](./console.md#system) için raporlayan her düğümde yeni bir anlık görüntü
okuyun, ardından ana bilgisayar adını ve daemon PID'sini CLI ve Console'daki denetleyici
aracılığıyla seçilen aynı hedefle karşılaştırın. CI, bir makine kimliğinin kendi ana
bilgisayarını raporlayabildiğini ve üçüncü bir düğüme istek aktarmak için kullanıcıya
dönük yöntemi kullanamadığını denetler.

Daemon'ın HTTP kabul testleri; genel canlılık ve hazırlık kontrollerini, beş ayrıntılı Health RPC'si için kimlik doğrulama hatalarını ve insan ile makine okuma erişimini sınar. Çoğaltma testleri, korumasız bir giden kutusu (outbox) sunan gerçek bir TCP eşi kullanır ve denetleyicinin bunu reddettiğini doğrular. Yalnızca makineye özel onay ve yönetimsel mutabakat için ayrı testler bulunur. WAL kurtarma testleri kayıp onayları, kısmi yanıtları, disk hatalarını ve kapasite nedeniyle çıkarmayı içerir.

G05; çalışma alanı keşfi, değişmez arşiv hazırlığı, etiket doğrulaması ve kayıt defteri
mutabakatı için Xec'in sürüm işlemlerini kullanır. CI, yalıtılmış Git ve npm uç noktalarına
karşı kesintiye uğramış bir yayımlamayı, devam ettirmeyi, çakışan bir özeti, bir RC
kanalını ve ilgisiz bir etiketi prova eder. Bkz.
[bakımcı sürüm prosedürü](../community/contributing.md#release-process).

G01 ve G02, yönetilen yığın durdurmaları ve saklanan uygulama sürümlerinin kurtarılması için imzalı alıcı kabulünü uygular. PostgreSQL
mevcut lideri tanımlar ve SQLite her alıcının en yüksek dönemini (epoch) saklar.
Devralma testi, uygulama adımından sonra liderliği aktarır ve eski denetleyicinin
alıcıyı yeniden oluşturduktan sonra bile altyapıyı emekliye ayıramadığını doğrular.
Düğüm protokolü yöntemleri bir makine kimliği gerektirir. Liderlik aktarımı bir yönetici
gerektirir. CLI ve Console düğümü, dönemi ve makbuz sonucunu gösterir.
Kurtarma kabulü, ardışık uygulama başlatmaları arasında gerçek bir PostgreSQL kirasını
aktarır ve eski denetleyicinin bir sonrakini gönderemediğini denetler. Sahip testleri
gerçek süreçleri ve sürüm kanıtlarını sınar. Filo etkinleştirmesi ve canlı uçtan uca kabul
ayrı kapılardır. Önceki tahsisler açık sahiplik kanıtı gerektirir. Sağlama, yönlendirme
ve durum bilgili kurtarma hâlâ işleme özgü çitlemeye (fencing) ihtiyaç duyar.

G03'ün Xec 0.13 adayı, protokol uygulamasını `@xec-sh/ssh` içine taşır.
Bu, orijinal MIT atfıyla `ssh2`'den türetilmiş sahiplenilmiş bir çataldır;
yeni icat edilmiş bir SSH protokolü değildir. Paket; kimlik doğrulama,
ana bilgisayar doğrulama, kanallar, SFTP, yönlendirme ve bağlantı kiralarının sahibidir.
Core yürütme uyarlamasının sahibidir ve uzak hataları ortak sonuç sözleşmesine eşler.
Doğrudan SSH uygulamaları paylaşılan paketi içe aktarır; Omnitron otomasyonu
Core'un bağdaştırıcısını ve terminal sürücüsü `SSHClient` kullanır.

Güven ve kimlik doğrulama politikası bağlantı kimliğinin bir parçasını oluşturur.
Havuzdaki bir bağlantı, yeni bir ödünç alma öncesinde güveni yeniden doğrular; güven reddi,
başka bir etkin kirayı sessizce sonlandırmadan yeni işi engeller. Sıkı ana bilgisayar
denetimi varsayılandır. Komutlar, yönlendirilen dinleyiciler ve aktarımlar kendi
istek sınırlarını ve iptal mekanizmalarını korur. Bir komut gönderildikten sonra aktarım kaybı
sonucunu belirsiz bırakabilir; iptal, uzak sürecin durduğunun kanıtı değildir ve
hiçbir zaman otomatik yeniden oynatmaya yetki vermez. Etkin tüneller, boşta kalma ve
yaşam süresi son tarihleri boyunca kiralarını korur. Serbest bırakma sonrasında normal
temizleme devam eder ve temizleme hataları sahip için gözlemlenebilir kalır.

Paketin bağımsız eş ve kurulu yapıt testleri; hatalı biçimlendirilmiş paketleri,
alım penceresi taşmasını, kanal kapanışı sırasındaki arabelleğe alınmış yazmaları,
iç içe ChaCha yazmalarını, SFTP yanıt ve kapatma işlemeyi, kimlik doğrulamayı,
ana bilgisayar anahtarı güvenini ve sınırlı temizlemeyi kapsar. Kaynak testi başarısı,
söz konusu kaynak girdiler için kanıttır; gelecekteki npm arşivlerinin kabulünü sağlamaz.
G03 ve G06, eksik bir sözleşmeyi sağlayan kardeş kaynak takma adı olmaksızın, seçilen
Core/SSH paket kapanışı üzerinde aynı testleri ve genel tüketici içe aktarımlarını
gerektirir. Etkinleştirmeden sonra çalışan sürümü kaydedin ve hedef düğümlerde
CLI ve Console aracılığıyla rol, ana bilgisayar anahtarı ve oturum denetimlerini tekrarlayın.
