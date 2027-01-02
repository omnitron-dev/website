---
id: "tr/omnitron/release-readiness"
slug: "/tr/docs/omnitron/release-readiness"
title: "Sürüm hazırlığı"
description: "Kontrol düzlemi, yürütme, güvenlik, Console ve paket entegrasyonları için sıralı uygulama ve kabul planı."
locale: "tr"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "05c065ab86797f86"
---

# Sürüm hazırlığı {#release-readiness}

Bu sayfa, uygulama ve kabul kapılarını tanımlar; canlı bir sürüm durum raporu
değildir. Her kapı kod, çekişmeli (adversarial) testler, dokümantasyon ve
paketlenmiş doğrulama gerektirir. Bir kurulumun etkinleştirilmesi ise kendi gözden
geçirilmiş kaydını gerektirir. **Uygulandı**, **doğrulandı** ve **etkinleştirildi**
durumlarını ayrı ayrı takip edin: Başarılı bir kaynak testi, çalışan filonun
düzeltmeyi aldığını kanıtlamaz. Bu kararlar için adayın yeterlilik makbuzunu ve
her kurulumun kendi durumunu kullanın.

Kapsam, bilinen sürüm engelleyicilerini ve daha önce tespit edilmiş ürün
kısıtlamalarını içerir. Bir maddeyi yol haritası özelliği olarak yeniden
adlandırarak sessizce ertelemeyin. Harici bir bağımlılık tamamlanmayı engelliyorsa
tam olarak hangi bağımlılık olduğunu kaydedin ve kabul ölçütleri sağlanana kadar
ilgili yeteneği kullanılamaz durumda tutun veya açıkça sınırlandırın.

## Nihai npm yeterliliği {#final-npm-qualification}

Tek bir kaynak commit'ini dondurun ve onun kesin arşiv grubunu hazırlayın. Makbuzları `--status` ile kontrol edin. `--finish` adımını Omnitron kayıt defterindeki [yetkili yayıncıya](../community/contributing.md#release-process) bırakın.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

Hazırlık aşaması derleme ve paketlemeyi bir kez yapar, ardından üç bağımsız npm
tüketicisini kontrol etmeden önce arşivleri saklar: minimal çalışma zamanı, tüm
herkese açık paketler birlikte ve tek başına Lumen. Her biri kurulu arşiv
kimliklerini doğrular ve bir denetim (audit) çalıştırır; Lumen tüketicisi ayrıca
SSR, MCP ve tarayıcı davranışını da kontrol eder. `release.json` yalnızca kabul ve
temizlik işlemleri başarıyla tamamlandıktan sonra yazılır. Reddedilen bir
tüketici, aynı üretici ve arşiv baytları üzerinde kabulü yeniden deneyebilir;
değişmiş girdiler veya hasarlı arşivler yeniden kullanımı reddeder.

`--status` ve yayımlama adımları; kabul edilmiş arşiv envanterini, kanonik
üretici ve kabul makbuzlarını, kaynak commit'ini, tarifi, ilkeyi ve bağımlılık
kilit dosyasını doğrular. Yayımlama işlemi derlemeleri, tüketici kontrollerini
veya çalışma zamanı ağacı karma (hash) hesaplamalarını tekrarlamaz. Yayımlama
süreci, kaydedilen üreticiden farklı bir Node sürümü veya ortamı kullanabilir.
Eksik kabul, tamamlanmamış temizlik veya değişmiş kanıtlar yayımlamayı engeller.

Çalışma zamanı yeterliliği ayrı bir işlemdir:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Kabul edilmiş hazırlığı ilk temiz derleme olarak doğrular, ikinci bir bağımsız
derleme gerçekleştirir ve yapılandırılmış Node sürümleri üzerinde CI ile yerel
geçiş/geri alma süreçlerini gerektirir. Karşılaştırma, CI ve yerel yeterlilik
eşzamanlı çalışır ve kendi aşama kanıtlarını saklar. Başarısız veya erişilemez
bir aşama başarısız ya da erişilemez olarak kalır; npm kabulü bunun yerine
geçmez. Yönetilen çalışma zamanı güncellemeleri bu yeterliliği gerektirir. Tam
çalışma zamanı yeterliliği, npm yayımlaması için bir ön koşul değildir.

Çalışma zamanı kabulü, hedef kurulumun kabul sözleşmesini de kapsar:

1. Uzak sürüm kabulü, doğrulanmış yerleşik sahip protokolünü ve söz konusu
   kurulumun kullanacağı kesin Node hedefini kullanır. Dondurulmuş bir uygulama
   kendi SDK'sına sahiptir; sahibin Git commit'i ile eşitlik bir uyumluluk
   sözleşmesi değildir. Eksik kimlik, desteklenmeyen sahip protokolü, eksik bir
   kapanım (closure) veya farklı bir hedef teslimatı reddetmelidir. Bkz.
   [sürüm kabulü](./releases.md).
2. Derleyici ve linter kontrolleri üretim kodunu ve tüm test fikstürlerini
   kapsar. Omnitron'un sunucu testleri katı arka uç seçeneklerini devralır;
   Console testleri ise tarayıcı yapılandırmasını kullanır. Her ikisi de normal
   çalışma alanı tür denetiminin (typecheck) bir parçasıdır.
3. Yerel yeterlilik, aday SDK ile derlenmiş bir uygulamayı önceki yürütme sahibi
   üzerinden teslim eder, özel bağımlılık grafiğini doğrular, doğrulanmış
   kurulumu yeniden kullanır ve korunan uygulamayı geri yükler. Tek başına
   eşleşen bir denetleyici sürümü uygulama uyumluluğunun kanıtı değildir. CLI ve
   Console kabulünü yalıtılmış fikstürlerden ayrı olarak kaydedin.

Daha önceki bir commit'ten alınan başarılı bir sonucu, seçilen commit için kanıt
olarak yeniden kullanmayın. Hazırlık ve yayımlama filoyu etkinleştirmez. Gereken
herhangi bir canlı duraklatma için önce açık bir geçiş, doğrulama ve geri alma
planı gerekir.

Bir bakımcı SDK dışa aktarımı için yeniden üretilebilirlik kapısını kaynak deposundan çalıştırın:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Bu bağımsız komut, iki bağımsız çalışma kopyasında (checkout) olağan dondurulmuş
kurulumu ve tam derlemeyi çalıştırır, ardından hem mühürlü çalışma zamanını hem
de normalleştirilmiş her paket arşivini karşılaştırır. Başarılı bir çıktı
`runtime/`, `sdk/framework-manifest.json`, SDK arşivlerini ve
`QUALIFICATION.json` dosyasını içerir. Yeterlilik makbuzunu tamamlanma işareti
olarak kabul edin; kısmi bir dizin kabul edilmiş bir dışa aktarım değildir.
`--revision` belirtilmediğinde seçilen commit `HEAD` olur.

[Bakımcı sürüm iş akışı](../community/contributing.md#release-process), kabul
edilmiş hazırlığı ilk yeniden üretilebilirlik derlemesi olarak yeniden
kullanırken, bağımsız komut her iki derlemeyi de sıfırdan oluşturur. Dışa
aktarımı doğrulanmış arşivlerden yapın. Temiz bir Git durumu, mevcut bir derleme
dizinini kanonik kılmaz: Console yayımlaması, açık sekmelerin kendi parçalarını
(chunk) yüklemeye devam edebilmesi için daha eski karma (hash) uygulanmış
varlıkları saklar. Sunulan bu nesiller yeni bir SDK arşivine ait değildir. Mühürlü
hazırlık arşivlerini, bir çalışma kopyasının daha sonra paketlenmiş haliyle
değiştirmeyin.

## Değişmezler {#invariants}

- Tek bir proje birden fazla ortama/yığına (stack) sahiptir; bir tahsis
  (allocation), projesini, yığınını, iş yükünü, revizyonunu ve düğüm örneğini
  (incarnation) tanımlar. Görünen adlar ve ağ adresleri sahiplik tesis etmez.
- Veritabanı temel yapı taşları ve taşıma (migration) mekanizması Kysera'ya
  aittir; Titan yeniden kullanılabilir yaşam döngüsü, ilke, sözleşmeler ve
  entegrasyon sağlar; Omnitron altyapı niyeti ve operasyonlarından sorumludur. Xec
  yürütme ve SSH'den sorumludur; Prism ise yeniden kullanılabilir etkileşimi
  üstlenir.
- CLI, Console ve ajanlar aynı sunucu sözleşmelerini, izinleri, işlem günlüğünü
  ve tanılama nedenlerini kullanır. İstemciler hiçbir zaman bir işlemin güvenli
  olup olmadığına karar vermez.
- Her değişiklik (mutation), güncel yetki ve kesin kaynaklar üzerinden kabul
  edilir. Zaman aşımı, mutabakat sağlanana kadar sonucu belirsiz bir durum
  anlamına gelir; başarı değildir ve yeniden oynatma izni vermez.
- Çalışan uygulamalar, sabitlenmiş deneyler, veriler ve geçmiş kanıtlar
  geliştirme ve arka uç yükseltmeleri boyunca korunur. Süreç sahibinin
  değiştirilmesi, gözden geçirilmiş bir duraklatma ve geri alma planı gerektirir.
  Kaynak derlemeleri yalıtılmış çıktılar kullanır.
- İsteğe bağlı özellikler bağımsız olarak içe aktarılabilir kalır. Temel bir arka
  plan servisi (daemon), ajan SDK'sı, tarayıcı düzenleyicisi, bulut hesabı veya
  mutabakat servisi gerektirmez.

## Sıralı teslimat kapıları {#ordered-delivery-gates}

| Kapı | Uygulama ve mimari sınır | Kabul kanıtı | Bağımlılıklar |
| --- | --- | --- | --- |
| G00 — Temel durum | Kaynak revizyonlarını, etkin yapıtları, sahipleri, uygulama PID/başlangıç zamanlarını, veritabanı şemasını, çoğaltma alındılarını ve sabitlenmiş deney ortamını envantere alın. Tekrarlanabilir, yalıtılmış bir test ortamı ve hata düzenekleri oluşturun. | Öncesi/sonrası envanteri, değişmez geri alma yapıtları, geliştirme sırasında canlı bağımlılık değişimi yapılmaması. | — |
| G01 — Küme yetkisi | Anonim seçim yetkisini kaldırın; makine kimliğini izin verilen işlemlere bağlayın. Uçucu liderlik varsayımlarını kalıcı eşgüdüm, açık hata semantiği ve çitleme (fencing) ile değiştirin. Ön tanımlı yönetici kimlik bilgileriyle güvensiz ağ yayınını reddedin. Kümenin tam olarak hangi veritabanı/eşgüdüm erişilebilirliğine ihtiyaç duyduğunu açıkça belirtin. | Sahte kimlik, tekrar oynatma, bayat dönem (epoch), yeniden başlatma, eşzamanlı denetleyiciler, ağ bölünmesi, kayıp veritabanı ve gecikmeli yanıt testleri. Belirsiz yetki durumunda hiçbir liderlik veya etki kabul edilmez. | G00 |
| G02 — Yığın yaşam döngüsü | Tam proje/yığın/tahsis sahipliği, serileştirme ve kalıcı işlem kimliği ile düğüm onaylı durdurma. Kısmi hata durumunda uzak gözlemi ve altyapıyı koruyun. Yeniden denemeleri, kayıp yanıtları, erişilemeyen düğümleri ve eski dağıtım kimliklerini başka bir yığını durdurmadan işleyin. | Erişilemeyen bir düğüm, durdurma hatası, bayat enkarnasyon, denetleyici yeniden başlatma ve yinelenen istek içeren çok düğümlü testler. CLI ve Console durduruldu, kısmi ve bilinmeyen sonuçlar üzerinde mutabık kalır. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh`, `ssh2` paketinden türetilen ve incelenmiş protokol uygulamasının, MIT atfının, istemci sözleşmelerinin, SFTP'nin ve bağlantı kiralamalarının sahibidir. Xec Core bu paketi komut yürütmeye uyarlar; uygulamalar başka bir SSH istemcisi veya protokol politikası eklemez. Yukarı akış (upstream) kusurlarını ve sahiplenilen çatalı denetleyin; güveni, akışı, PTY/yeniden boyutlandırmayı, yönlendirmeyi, iptali ve zaman sınırlarını doğrulayın. Genel türler ve protokol aynı arşivlerden kurulup çalışmalıdır. | Bağımsız OpenSSH birlikte çalışabilirlik test düzenekleri; parola/anahtar/ajan kimlik doğrulaması; ana bilgisayar anahtarı uyuşmazlığı; Unicode/ikili aktarım; paralel kanallar; geri basınç (backpressure); kesintiye uğramış aktarım; tünel sonlandırma; sızdırılan süreç, dosya tanımlayıcısı veya gizli bilgi olmaması. Bağımlılık sınırı denetimleri doğrudan içe aktarımları geçişli kilit girdilerinden ayırt eder. İlgili yukarı akış hata bildirimlerini yeniden üretin ve azaltma önlemlerini kaydedin. | G00; filo etkinleştirmesinden önce G02 |
| G04 — Paylaşılan erişim politikası | Paylaşılan politika katmanında kaynak kapsamlı izinleri, özel rolleri, açık reddi (explicit deny), yetki devri tavanlarını, oturum iptalini ve hesap askıya almayı tamamlayın. İnsan, servis ve ajan kimliklerini ayırın; ayrıcalıklı makine kimlik bilgileri kullanıcı yetki devrine dönüşemez. MFA/SSO'yu test edilmiş kayıt ve kurtarma süreçlerine sahip isteğe bağlı kimlik bağdaştırıcıları olarak tasarlayın. | HTTP, Netron, CLI ve Console üzerinden aynı izin ver/reddet matrisi; projeler arası yalıtım; canlı iptal; yetki yükseltme ve bayat oturum testleri; uygulama entegrasyon testleri. | G01 |
| G05 — Sürüm yayınlama işlemi | Yayınlanabilir tüm çalışma alanlarını keşfedin; dışa aktarımları ve bağımlılık sıralamasını doğrulayın. Provalı çalıştırmayı (dry-run) salt okunur, ön sürüm etiketlerini doğru, git değişikliklerini kapsamlı, etiket göndermeyi tam ve kısmi yayınlamayı yayınlanmış sürümlerin üzerine yazmadan devam ettirilebilir hale getirin. Eksik yayınlama giriş noktalarını onarın. | Kesintiye uğramış yayınlama, mevcut sürüm, ayrışmış etiket, kirli çalışma ağacı, yeniden çalıştırma ve ön sürümü kapsayan korumalı (sandbox) kayıt defteri ve git uzak depoları; paket envanterinde eksik yoktur. Yayınlama ayrı bir operatör eylemi olarak kalır. | G00 |
| G06 — Kayıt defteri entegrasyonu | Doğrulanmış Xec/Kysera yapıtlarını yayınlayın, Omnitron ve uygulama bildirimlerinde (manifest) kayıt defteri sürümlerini tüketin ve sürüm zamanı kardeş yollarını/satıcı geçersiz kılmalarını kaldırın. Kasıtlı geliştirme çalışma alanlarını açık bir kip olarak koruyun. Göçleri (migration) Omnitron'un cephesi (facade) üzerinden erişilebilir tutun. | Kardeş depolar erişilemezken tarball paketlerinden temiz kurulum/derleme/test; bildirimler ve kilit dosyaları uyumludur; her uygulama için çalışma zamanı kapanışı ve göç denetimleri. | G03, G04, G05 |
| G07 — Zorunlu kalite kapıları | Lint/tür hatalarını, eskimiş test düzeneklerini ve hataları gizleyen test komutlarını onarın. CI'da lint, derleyici, anlamlı birim/entegrasyon/güvenlik testleri, paket dışa aktarımları, dokümantasyon ve temiz kurulum denetimlerini zorunlu kılın. Servis düzeneklerini yalıtın ve temizlik sırasında özgün hatayı koruyun. | Kırmızı (başarısız) testler CI'ı başarısız kılar; erişilemeyen zorunlu düzenekler açıkça hata verir; desteklenen Node/platform matrisi geçer; web sitesi bağlantı/içerik denetimleriyle derlenir. | G01–G06; sonraki her kapı için genişletilir |
| G08 — Kalıcı tanılama | Günlük/metrik/denetim onaylarını, sınırlı kuyrukları, hata bildirimini ve sorgu bütçelerini tamamlayın. Tam zaman damgalarını/çok satırlı sınırları, tekilleştirme kimliklerini ve açık geçmiş boşluklarını koruyun. Sürdürülebilir imleçler ile kalıcı teslimat, yeniden denemeler ve ölü mektup (dead-letter) görünürlüğüne sahip bir Titan bildirim bağdaştırıcısı ekleyin. | Çökme/zaman aşımı/tekrar oynatma/yük testleri, kaynaktan veritabanına mutabakat, sınırlı bellek/depolama davranışı, CLI ve Console'da özdeş tanılama kodları. Hassas etkiler kalıcı denetim kanıtına sahip olur veya reddedilir. | G01, G02, G04 |
| G09 — Kanonik topoloji | Docker/bare-metal/çok düğümlü yapılar ve yalıtılmış projeler arası servis sözleşmeleri dahil olmak üzere ortam, tahsis, kaynak bağlama ve yönlendirme modellerini tamamlayın. Mevcut topoloji düzenleyicisini ve okuma modelini genişletin; paralel bir proje kayıt defteri eklemeyin. | Gidiş-dönüş taşınabilir yapılandırma; belirsizliğe yer bırakmayan sahiplik; beyan edilen ve gözlemlenen kanıtlardan bağımlılık kenarları; bayat/eksik kanıtların ayırt edilmesi; dar ve geniş ekran boyutlarında erişilebilir düzenleyici. | G02, G04, G08 |
| G10 — Kalıcı işlemler ve kurtarma | Dağıtım, göç, değiştirme ve ölçeklendirme için tek bir kalıcı plan/kabul/yürütme/doğrulama yaşam döngüsünü yeniden kullanın. Düğüm-enkarnasyon çitlemesi, kapasite rezervasyonları, hata alanları, yedek havuzlar, hazırlık bütçeleri ve telafi (compensation) ekleyin. Durumlu kurtarma, sağlayıcıya özgü bir veri ve çitleme sözleşmesi gerektirir. | Her geçişte denetleyici çökmesi; yinelenen teslimat; düğüm kaybı; tükenmiş kapasite; bayat sahip; güvenli durumsuz değiştirme; sağlayıcıya özgü durumlu kurtarma ve geri alma tatbikatları. Körlemesine tekrar oynatma veya otomatik veri devri (failover) yoktur. | G01, G02, G08, G09 |
| G11 — Xec otomasyonu | Değişmez yürütülebilir revizyonları ve girdileri saklayın, doğrulama/ilerleme/çıktıyı görünür kılın ve kalıcı zamanlama/webhook kabulü ekleyin. Yeniden başlatılabilir işi mutabakat gerektiren etkilerden ayırın. Güvenilmeyen yürütme, kaynak ve gizli bilgi bütçelerine sahip gerçek bir yalıtım sınırı kullanır. | CLI/Console denkliği; yapıt kurcalama reddi; iptal/yeniden başlatma davranışı; tetikleyici tekilleştirme; korumalı alan (sandbox) kaçış sınırları; sınırlı çıktı ve kaynak tüketimi. | G03, G04, G08, G10 |
| G12 — Ajan bağdaştırıcıları | İsteğe bağlı sağlayıcı SDK bağdaştırıcıları aynı yetki devri yapılmış kimlikleri ve incelenmiş işlem sözleşmelerini kullanır. Ayrıcalıklı yürütmeden önce günlüklerin, metriklerin, topolojinin ve uyarıların analizini destekleyin. Abonelik/API kimlik doğrulamasını yönetici belirteçlerini (token) devralmadan desteklenen sağlayıcı sözleşmelerinden çözümleyin. | Sunucu üzerinde araç, kaynak, zaman ve bütçe başına zorunlu denetim; iptal edilen izinler sonraki etkileri durdurur; tam plan onayı; yeniden üretilebilir denetim; keyfi terminal atlatması (bypass) yoktur. | G04, G08, G10, G11 |
| G13 — Dosyalar ve terminal | Verimli Netron aktarım akışları, sürdürülebilir düğümden düğüme kopyalamalar, çakışma/sürüm denetimleri, sınırlı önizlemeler ve güvenli düzenleme eklerken ikili/çok panelli modeli koruyun. SSH yaşam döngüsü geri bildirimini ve açıkça yetkilendirilmiş oturum kurtarma/yeniden bağlanmayı tamamlayın. | İzin değişiklikleri, iptal, yeniden bağlanma, kısmi aktarım ve eşzamanlı düzenleme ile gerçek düğüm kopyalama/düzenleme; yol/sembolik bağlantı kaçış testleri; oturum sahipliği ve süre dolumu; klavye ve mobil boyut doğrulaması. | G03, G04, G08 |
| G14 — Console ürün tutarlılığı | Gezinme, tablolar, filtreler, menüler, iletişim kutuları, günlükler, topoloji, metrikler, dosyalar ve SSH için tek bir Prism etkileşim modeli uygulayın. Anında onay, işlem ilerlemesi, yeniden deneme/iptal ve eyleme geçirilebilir hatalar arka uç durumunu paylaşır. Klavye komutlarını odağı hapsetmeden kapsamlandırın; keşfedilebilir kısayollar sunun. Başlangıç paketlerini (bundle) yetenek sınırlarına göre küçültün. | Yönetici/operatör/izleyici/özel kapsam için tarayıcı akışları, yalnızca klavyeyle kullanım, odak geri yükleme, ekran okuyucu etiketleri, dar/geniş görünüm alanları, yeniden bağlanma ve yavaş/başarısız işlemler; ölçülmüş paket ve işleme (rendering) bütçeleri. | G02, G04, G08–G13 |
| G15 — Eşgüdümlü kabul | Mühürlenmiş adayları derleyin, göç genişletmesini ve geri almayı doğrulayın, mümkün olan yerlerde uygulama sahiplerini değiştirmeden arka ucu etkinleştirin, ardından uygulamaları ve genel arayüzleri doğrulayın. Kalan sınırları tam olarak belirterek eksiksiz paket/API/operasyon dokümanlarını ve sürüm notlarını yayınlayın. | Tam temiz kurulum paketi, web sitesi derlemesi, gerçek CLI ve Console üzerinden rol/SSH/dosyalar/dağıtım denetimleri, kararlı uygulama kimlikleri, çoğaltma ve alındı mutabakatı, korunan deney yapıtlarının değişmemiş olması. | G00–G14 |

G05, bekleyen etkin bir çalışma zamanı değişikliği yokken hazırlanabilir. G07, uygulanan
her kapı ile birlikte büyür; sona ertelenmez. İlerleme küçük, incelenebilir commit'ler
üzerinden yürür. Paket sürümleri yalnızca çalışma zamanları, genel türleri ve paketlenmiş
yapıtları aynı sözleşmeleri geçtikten sonra sürüm adayı olur. SDK uyumluluğu ayrıca,
önyükleme (bootstrap) yolu değişmeden kalan bir geliştirme kurulumu da dahil olmak üzere,
aynı yerleşik sahip üzerinden bir uygulama yükseltmesi ve geri alması gerektirir. Sahip
yeteneği `applicationRuntimeResolution: 1` değerini arka uç sürümünden ayrı olarak
kaydedin. Yeni sahip başlatma ve yeni kabuk içe aktarımları bu geçişi doğrulamaz.

## Etkinleştirme ve geri alma sözleşmesi {#activation-and-rollback-contract}

Her etkinleştirme kaydı; mevcut ve aday özetleri (digest), etkilenen süreçleri,
yapılandırma/şema değişikliklerini, tam komutları, hazırlık zaman sınırını, kabul
yoklamalarını, geri alma tetikleyicisini ve geri alma komutlarını adlandırır. Geçişten
önce yedek alın ve duraklatma istemeden önce geri alma yapıtını doğrulayın. Yalnızca
arka ucu kapsayan bir devri, yürütme sahibini değiştirme veya uygulamaları yeniden
başlatma izni olarak değerlendirmeyin.

Uyumlu eklemeli şema değişiklikleri ikili dosya geri alması sırasında yerinde kalır;
yıkıcı şema geri alması ayrı bir veri kurtarma kararı gerektirir. Desteklenen eski ve
yeni ikili dosyaları genişletilmiş şemaya karşı doğrulayın. Uzak yaşam döngüsü
değişikliklerinde, bir düğüm bir etkiyi onaylayamasa bile gözlem ve kurtarmayı
erişilebilir tutun.

Sürüm kaydı; hataları, etki alanı hazırlığı için beklemeyi ve erişilemeyen kanıtları
birbirinden ayırt etmelidir. Yeşil bir süreç göstergesinden başarı ilan etmemeli,
eşiğini zayıflatarak bir uyarıyı gizlememeli veya erişilemeyen bir sürecin durduğu
çıkarımını yapmamalıdır. Mevcut deney kimlikleri ve geçmiş boşlukları bozulmadan kalır.

### Bir değişiklik grubunu kullanıma alma {#roll-out-a-group-of-changes}

Toplu iş (batch) için temiz bir kaynak commit'i seçin ve CI çalıştırmasını bekleyin.
Her hedef işletim sistemi, mimari ve Node çalışma zamanı için derleme yapın. Mevcut
arka ucu, süreç sahibini ve Console revizyonunu uygulama kimliği ve sağlığı ile
birlikte ayrı ayrı kaydedin. Mevcut sahip uygulamaları çalıştırmaya devam ederken
bir arka uç devri denetleyiciyi ilerletebilir.

Önce bir test düğümünü güncelleyin. Bir sonraki düğüme geçmeden önce kimliği
doğrulanmış RPC'yi, ilerleyen çoğaltma onaylarını, yeni bir günlük kaydının teslimini
ve temel duruma göre uygulama sağlığını kontrol edin. Console sunan bir denetleyicide,
yayınlanan varlık (asset) sürümünü de doğrulayın ve etkilenen kullanıcı arayüzünü
deneyin. Yeni bir özellik farklı bir sahip veya Console yeniden başlatması
gerektiriyorsa, bu bakım penceresini açmadan önce etkilenen süreçlerini, durdurma
ölçütlerini, geri alma yapıtını ve kurtarma bütçesini belgeleyin. Her bileşen ve
düğüm için son kabul edilen revizyonu kaydedin.

## Dokümantasyon sözleşmesi {#documentation-contract}

Sahip katmanın dokümantasyonunu kodla birlikte güncelleyin: yürütme için Xec, veritabanı temel bileşenleri için Kysera, yeniden kullanılabilir entegrasyon için Titan, operasyonlar ve Console için Omnitron ve alana özgü davranışlar için uygulama depoları. Önce kısa bir çalışma yolu sunun; ardından yapılandırma, hata/kurtarma semantiği, izinler ve örnekleri ekleyin. Genel framework dokümantasyonu jenerik örnek projeler kullanır; özel dağıtım ayrıntıları paketin dışındaki operatör kanıtlarına aittir.

Ayrıntılı mimari [Dayanıklı kontrol düzlemi](./resilient-control-plane.md) belgesinde yer almaya devam etmektedir. Bu plan rekabet eden bir mimari değil, teslimat sırası ve kabul kapıları sunar.


## Mevcut uygulama kanıtları {#current-implementation-evidence}

CI, iki bağımsız checkout'tan gelen sürüm yapıtlarını karşılaştırır. Omnitron 0.4.47; kalıcı yürütme kaynağı inceleme ve sonlandırma, saklanan sürüm üretimi ve ayrı `@xec-sh/ssh` API'si için yayınlanmış Xec `^0.13.11` sözleşmelerini kullanır (`scripts/ci/workspace-build.mjs` Turbo görev grafiklerini ve girdi hash'lerini doğrularken, Xec paketlenmiş sürüm arşivlerinin içindeki kendi kendine yeten source map'leri doğrular). Commit edilmiş kilit dosyası (lockfile), çözümlenmiş sürümleri ve bütünlüğü kaydeder. Sürüm hazırlığı, sürümleri değiştirmeden veya derleme yapmadan önce hem bildirimleri hem de kurulu sürümleri kontrol eder. Kalifikasyon, gerçek arşivleri ve kurulu bağımlılık grafiğini denetler; önceki bir sürümün alındısı değiştirilmiş bir adayı kalifiye etmez. npm teslimat yolu şu şekildedir:

1. Bu sözleşmeleri sağlayan Xec paketlerini yayınlayın ve doğrulayın.
2. Gerçek kayıt defteri kilit dosyasını oluşturun ve dondurulmuş (frozen) bir Omnitron kurulumunu doğrulayın.
   İzole testlerde kullanılan kaynak takma adları (alias) bu kapıyı karşılamaz.
3. Omnitron'un mühürlü arşiv grubunu hazırlayın ve tam npm tüketicilerini doğrulayın.
   Yalnızca kabul, temizlik ve kanonik alındılar onaylandıktan sonra yayınlayın.
4. Dokümantasyon tüketicilerini yayınlanmış Lumen ve Prism sürümlerine karşı kalifiye edin.

Yönetilen bir çalışma zamanını güncellemeden önce; seçilen Node sürümleri üzerinde bağımsız derleme karşılaştırmasını, CI'ı ve yerel geçiş/geri alma (transition/rollback) işlemlerini ayrı ayrı tamamlayın. Kanıtları yalnızca tarifin (recipe) doğrulanmış girdi-kimlik sözleşmesi üzerinden yeniden kullanın, ardından kurulumun gözden geçirilmiş geçiş ve geri alma planını uygulayın. Kalifikasyon, npm teslimatıyla paralel çalışabilir; yayınlama işlemi kalifikasyonun geçtiğini belgelemez.

Bunlar bağımlılık ve kabul gereksinimleridir; seçilen bir adayın yayınlandığına, çalışma zamanı değişiklikleri için kalifiye edildiğine veya etkin olduğuna dair canlı bir iddia değildir.

Çalışma zamanı ve geliştirme bağımlılıklarını kontrol etmek için `pnpm audit --audit-level low` ve paketlenmiş arşivlerin içindeki her genel dışa aktarımı (public export) doğrulamak için `pnpm check:packages` komutunu çalıştırın. CI ve sürüm hazırlığı ek olarak gerçek arşivleri bağımsız bir npm tüketicisine kurar ve üretim bağımlılıklarını denetler: çalışma alanı geçersiz kılmaları (workspace overrides) yayınlanmış bir tüketiciyi korumaz. KB, test edilmiş çıkarma bağımlılık ağacını standart npm paketlenmiş bağımlılıkları (bundled dependencies) kullanarak yayınlar. Framework kabulü; dahil edilen her paketin kimliğini, dosyalarını ve bildirilen bağımlılık kenarlarını hem npm kurulumunda hem de taşınabilir uygulama grafiği somutlaştırıldıktan sonra kontrol eder. Bildirilmemiş paketler, değiştirilmiş dosyalar, eksik bağımlılıklar ve arşiv bağlantıları reddedilmeye devam eder. Her hedefin yine kendi çalışma zamanı kimliğine, başlatma kanıtına ve dağıtım kaydına ihtiyacı vardır.

G09 ve G14, üretim topoloji bileşeni ve yönlendirme worker'ı için bir Chromium kontrolü içerir. Playwright Chromium'u kurduktan sonra `pnpm --filter @omnitron/console test:browser` komutunu çalıştırın. Test düzeneği (fixture), paylaşılan hizmetleri 320, 768 ve 1440 CSS piksel genişliklerinde test eder. Bildirilen tüm bağlantılar oluşturulmalı, panel ve denetçi sınırları sığmalı ve işaretçi veya klavyeyle değiştirilen konumlar sayfa yenilendikten sonra da korunmalıdır. Çalışan bir kurulumda ayrıca oluşturulan bağlantı sayısını envanterle karşılaştırın ve kanıtını incelemek için bir bağlantı açın. Bkz. [topoloji kontrolleri](./console.md#topology).

[Sistem görünümü](./console.md#system) için, rapor veren her düğümde yeni bir anlık görüntü okuyun, ardından ana bilgisayar adını (hostname) ve daemon PID değerini CLI ve Console'daki denetleyici üzerinden seçilen aynı hedefle karşılaştırın. CI, bir makine kimliğinin kendi ana bilgisayarını raporlayabildiğini ve üçüncü bir düğüme istek aktarmak için kullanıcıya dönük yöntemi kullanamadığını doğrular.

Daemon'ın HTTP kabul testleri; genel canlılık (liveness) ve hazırlık (readiness) kontrollerini, beş ayrıntılı Health RPC'si için kimlik doğrulama hatalarını ve insan ile makine okuma erişimini sınar. Çoğaltma (replication) testleri, korumasız bir giden kutusu (outbox) sunan gerçek bir TCP eşini kullanır ve denetleyicinin bunu reddettiğini doğrular. Yalnızca makineye özgü onaylama ve yönetimsel uzlaştırma için ayrı testler bulunur. WAL kurtarma testleri; kaybolan onayları, kısmi yanıtları, disk hatalarını ve kapasite tahliyesini (eviction) içerir.

G05; çalışma alanı keşfi, değişmez (immutable) arşiv hazırlığı, etiket doğrulaması ve kayıt defteri uzlaştırması için Xec'in sürüm işlemlerini kullanır. CI; izole edilmiş Git ve npm uç noktalarına karşı kesintiye uğramış bir yayınlamayı, devam ettirmeyi, çakışan bir özeti (digest), bir RC kanalını ve ilgisiz bir etiketi prova eder. Bkz. [sürüm sorumlusu yayınlama prosedürü](../community/contributing.md#release-process).

G01 ve G02, yönetilen yığın (stack) durdurmaları ve saklanan uygulama sürümlerinin kurtarılması için imzalı alıcı kabulü uygular. PostgreSQL mevcut lideri belirler ve SQLite her alıcının en yüksek epoch değerini saklar. Devralma (takeover) testi, uygulama adımından sonra liderliği aktarır ve önceki denetleyicinin alıcıyı yeniden oluştursa bile altyapıyı emekliye ayıramadığını doğrular. Düğüm protokolü yöntemleri bir makine kimliği gerektirir. Liderlik aktarımı bir yönetici gerektirir. CLI ve Console; düğümü, epoch'u ve alındı sonucunu gösterir. Kurtarma kabulü, ardışık uygulama başlatmaları arasında gerçek bir PostgreSQL kiralamasını (lease) aktarır ve eski denetleyicinin bir sonrakini gönderemediğini kontrol eder. Sahip (owner) testleri gerçek süreçleri ve sürüm kanıtlarını sınar. Filo etkinleştirmesi ve canlı uçtan uca kabul ayrı kapılardır. Daha önceki tahsisler açık sahiplik kanıtı gerektirir. Sağlama (provisioning), yönlendirme ve durum bilgili (stateful) kurtarma hâlâ işleme özgü çitleme (fencing) gerektirir.

G03'ün Xec 0.13 adayı, protokol uygulamasını `@xec-sh/ssh` paketine taşır. Bu, orijinal MIT atfıyla `ssh2`'den türetilmiş sahiplenilmiş bir çataldır (fork); sıfırdan icat edilmiş yeni bir SSH protokolü değildir. Paket; kimlik doğrulama, ana bilgisayar doğrulama, kanallar, SFTP, port yönlendirme ve bağlantı kiralamalarının sahibidir. Core yürütme uyarlamasının sahibidir ve uzak hataları ortak sonuç sözleşmesine eşler. Doğrudan SSH uygulamaları paylaşılan paketi içe aktarır; Omnitron otomasyonu Core'un adaptörünü, terminal sürücüsü ise `SSHClient`'ı kullanır.

Güven ve kimlik doğrulama politikası bağlantı kimliğinin bir parçasını oluşturur. Havuzlanmış bir bağlantı, yeni bir ödünç alma işleminden önce güveni yeniden doğrular; bir güven reddi, başka bir etkin kiralamayı sessizce sonlandırmadan yeni işleri engeller. Sıkı ana bilgisayar kontrolü (strict host checking) varsayılandır. Komutlar, yönlendirilen dinleyiciler ve aktarımlar kendi istek sınırlarını ve iptal mekanizmalarını korur. Bir komut gönderildikten sonra aktarım kaybı sonucunun belirsiz kalmasına yol açabilir; iptal işlemi uzak sürecin durduğunun kanıtı değildir ve hiçbir zaman otomatik yeniden oynatmaya (replay) yetki vermez. Etkin tüneller, boşta kalma ve yaşam süresi son tarihleri boyunca kiralamalarını korur. Serbest bırakıldıktan sonra normal temizlik devam eder ve temizlik hataları sahip için gözlemlenebilir kalır.

Paketin bağımsız eş (independent-peer) ve kurulu yapıt (installed-artifact) testleri; bozuk paketleri, alım penceresi taşmasını, kanal kapanışı sırasındaki arabellekli yazmaları, iç içe ChaCha yazmalarını, SFTP yanıt ve kapanış yönetimini, kimlik doğrulamayı, ana bilgisayar anahtarı güvenini ve sınırlı temizliği kapsar. Kaynak test başarısı o kaynak girdiler için bir kanıttır; gelecekteki npm arşivlerinin kabulünü tesis etmez. G03 ve G06, eksik bir sözleşmeyi sağlayan hiçbir kardeş kaynak takma adı olmaksızın, seçilen Core/SSH paket kapanışına (closure) karşı aynı testleri ve genel tüketici içe aktarımlarını gerektirir. Etkinleştirmeden sonra çalışan sürümü kaydedin ve hedef düğümlerde CLI ve Console üzerinden rol, ana bilgisayar anahtarı ve oturum kontrollerini tekrarlayın.
