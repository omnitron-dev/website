---
id: "tr/omnitron/release-readiness"
slug: "/tr/docs/omnitron/release-readiness"
title: "Sürüm hazırlığı"
description: "Kontrol düzlemi, yürütme, güvenlik, Console ve paket entegrasyonları için sıralı uygulama ve kabul planı."
locale: "tr"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "f773a777ed84bbf8"
---

# Sürüm hazırlığı {#release-readiness}

Bu sayfa uygulama ve kabul kapılarını tanımlar. Canlı bir sürüm durum raporu değildir. Her kapı kod, çekişmeli (adversarial) testler, dokümantasyon ve paketlenmiş doğrulama gerektirir. Bir kurulumun etkinleştirilmesi kendi gözden geçirilmiş kaydını gerektirir. **Uygulandı**, **doğrulandı** ve **etkinleştirildi** durumlarını ayrı ayrı takip edin: kaynak kodda geçen bir test, çalışan filonun bir düzeltmeyi aldığını kanıtlamaz. Bu kararlar için adayın yeterlilik makbuzunu ve her kurulumun durumunu kullanın.

Kapsam, bilinen sürüm engelleyicilerini ve daha önce tespit edilmiş ürün kısıtlamalarını içerir. Bir öğeyi yol haritası özelliği olarak yeniden adlandırarak sessizce ertelemeyin. Dış bir bağımlılık tamamlanmayı engelliyorsa, tam olarak hangi bağımlılık olduğunu kaydedin ve kabul kriterleri geçene kadar yeteneği kullanılamaz veya açıkça kısıtlı tutun.

## Nihai npm yeterliliği {#final-npm-qualification}

Tek bir kaynak commit'i dondurun ve bunun tam arşiv yığınını hazırlayın. Makbuzları `--status` ile kontrol edin. `--finish` seçeneğini Omnitron kayıt defterindeki [yetkili yayıncı](../community/contributing.md#release-process) için ayırın.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Büyük GitHub Actions sürüm yapıtları (`github.com` üzerinde `8–160 MiB`), en fazla `6` eşzamanlı çalışan üzerinden `1 MiB` bayt aralıkları halinde indirilir (istek başına `300 s` zaman aşımı); doğrulanmış aralıklar bellekte tutulur ve geçici `GET failed` hatalarında en fazla `2` yeniden deneme boyunca eşzamanlılık yarılanarak `2` düzeyine kadar düşürülür; alıcı, `0700` hazırlık dizinine `0600` izinli dosyaları yazmadan önce tam ZIP SHA-256 özetini ve planlanan kesin dosya izin listesini doğrular.

Hazırlık aşaması bir kez derleme ve paketleme yapar, ardından üç bağımsız npm tüketicisini kontrol etmeden önce arşivleri muhafaza eder: minimal çalışma zamanı, tüm genel paketler bir arada ve tek başına Lumen. Her biri kurulan arşiv kimliklerini doğrular ve bir denetim çalıştırır; Lumen tüketicisi ayrıca SSR, MCP ve tarayıcı davranışını da kontrol eder. `release.json` yalnızca kabul ve temizlik işlemleri başarıyla tamamlandıktan sonra yazılır. Reddedilen bir tüketici, aynı üretici ve arşiv baytlarına karşı kabulü yeniden deneyebilir; değişen girdiler veya hasarlı arşivler yeniden kullanımı reddeder.

`--status` ve yayınlama aşamaları; kabul edilen arşiv envanterini, kanonik üretici ve kabul makbuzlarını, kaynak commit'ini, tarifi, ilkeyi ve bağımlılık kilit dosyasını doğrular. Yayınlama işlemi derlemeleri, tüketici kontrollerini veya çalışma zamanı ağacı özetlemesini tekrarlamaz. Yayınlama süreci, kaydedilen üreticiden farklı bir Node sürümü veya ortamı kullanabilir. Eksik kabul, tamamlanmamış temizlik veya değişmiş kanıtlar yayınlamayı engeller.

Çalışma zamanı yeterliliği ayrı bir işlemdir:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Kabul edilen hazırlığı ilk temiz derleme olarak doğrular, ikinci bir bağımsız derleme gerçekleştirir ve yapılandırılmış Node sürümlerinde CI ile birlikte yerel geçiş/geri alma gerektirir. Karşılaştırma, CI ve yerel yeterlilik eşzamanlı çalışır ve kendi aşama kanıtlarını saklar. Başarısız olan veya kullanılamayan bir aşama başarısız ya da kullanılamaz olarak kalır; npm kabulü bunun yerini almaz. Yönetilen çalışma zamanı güncellemeleri bu yeterliliği gerektirir. Tam çalışma zamanı yeterliliği, npm yayını için bir ön koşul değildir.

Çalışma zamanı kabulü ayrıca hedef kurulumun kabul sözleşmesini de kapsar:

1. Uzak sürüm kabulü, doğrulanmış yerleşik sahip protokolünü ve söz konusu kurulumun kullanacağı kesin Node hedefini kullanır. Dondurulmuş bir uygulama kendi SDK'sına sahiptir; sahibin Git commit'i ile eşitlik bir uyumluluk sözleşmesi değildir. Eksik kimlik, desteklenmeyen sahip protokolü, eksik bir kapanış (closure) veya farklı bir hedef durumunda teslimat reddedilmelidir. Bkz. [sürüm kabulü](./releases.md).
2. Derleyici ve linter kontrolleri üretim kodunu ve tüm test düzeneklerini kapsar. Omnitron sunucu testleri katı arka uç seçeneklerini devralır; Console testleri ise tarayıcı yapılandırmasını kullanır. Her ikisi de normal çalışma alanı tip kontrolünün bir parçasıdır.
3. Yerel yeterlilik, aday SDK ile derlenmiş bir uygulamayı önceki yürütme sahibi üzerinden teslim eder, özel bağımlılık grafiğini doğrular, doğrulanmış kurulumu yeniden kullanır ve muhafaza edilen uygulamayı geri yükler. Yalnızca eşleşen bir denetleyici sürümü uygulama uyumluluğunun kanıtı değildir. CLI ve Console kabulünü yalıtılmış düzeneklerden ayrı olarak kaydedin.

Daha önceki bir commit'ten alınan başarılı bir sonucu, seçilen commit için kanıt olarak yeniden kullanmayın. Hazırlık ve yayınlama filoyu etkinleştirmez. Gerekli herhangi bir canlı duraklatma için önce açık bir geçiş, doğrulama ve geri alma planı gerekir.

Bir sürdürücü SDK dışa aktarımı için yeniden üretilebilirlik kapısını kaynak depodan çalıştırın:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Bu tek başına çalışan komut, iki bağımsız çalışma kopyasında olağan dondurulmuş kurulumu ve tam derlemeyi çalıştırır, ardından hem mühürlenmiş çalışma zamanını hem de normalleştirilmiş her paket arşivini karşılaştırır. Başarılı bir çıktı `runtime/`, `sdk/framework-manifest.json`, SDK arşivlerini ve `QUALIFICATION.json` dosyasını içerir. Yeterlilik makbuzunu tamamlanma işaretçisi olarak değerlendirin; kısmi bir dizin kabul edilmiş bir dışa aktarım değildir. `--revision` belirtilmezse seçilen commit `HEAD` olur.

[Sürdürücü sürüm iş akışı](../community/contributing.md#release-process) kabul edilen hazırlığı ilk yeniden üretilebilirlik derlemesi olarak yeniden kullanırken, tek başına çalışan komut her ikisini de sıfırdan oluşturur. Dışa aktarımı doğrulanmış arşivlerden yapın. Temiz bir Git durumu, mevcut bir derleme dizinini kanonik hale getirmez: Console yayını, açık sekmelerin kendi parçalarını yüklemeye devam edebilmesi için daha eski karma (hashed) varlıkları tutar. Sunulan bu nesiller yeni bir SDK arşivine ait değildir. Mühürlenmiş hazırlık arşivlerini, çalışan bir kopyanın daha sonraki bir paketlemesiyle değiştirmeyin.

## Değişmezler {#invariants}

- Tek bir proje birden çok ortam/yığın sahibidir; bir tahsis, projesini, yığınını, iş yükünü, revizyonunu ve düğüm somutlaşmasını tanımlar. Görünen adlar ve ağ adresleri sahiplik tesis etmez.
- Kysera veritabanı ilkellerine ve göç mekanizmasına sahiptir; Titan yeniden kullanılabilir yaşam döngüsü, ilke, sözleşmeler ve entegrasyon sağlar; Omnitron altyapı niyetine ve operasyonlarına sahiptir. Xec yürütme ve SSH'a sahiptir; Prism yeniden kullanılabilir etkileşime sahiptir.
- CLI, Console ve ajanlar aynı sunucu sözleşmelerini, izinleri, işlem günlüğünü ve tanılama nedenlerini kullanır. İstemciler bir işlemin güvenli olup olmadığına asla karar vermez.
- Her mutasyon, güncel yetkiye ve kesin kaynaklara göre kabul edilir. Zaman aşımı, mutabakat sağlanana kadar bilinmeyen bir sonuç anlamına gelir; başarı değildir ve yeniden oynatma izni de vermez.
- Çalışan uygulamalar, sabitlenmiş deneyler, veriler ve geçmiş kanıtlar geliştirme ve arka uç yükseltmelerinden sağ çıkar. Süreç-sahibi değişimi gözden geçirilmiş bir duraklatma ve geri alma planı gerektirir. Kaynak derlemeleri yalıtılmış çıktılar kullanır.
- İsteğe bağlı özellikler bağımsız olarak içe aktarılabilir kalır. Temel bir arka plan servisi, ajan SDK'sı, tarayıcı düzenleyicisi, bulut hesabı veya mutabakat servisi gerektirmez.

## Sıralı teslimat kapıları {#ordered-delivery-gates}

| Kapı | Uygulama ve mimari sınır | Kabul kanıtı | Bağımlılıklar |
| --- | --- | --- | --- |
| G00 — Temel hat | Kaynak revizyonlarının, etkin yapıtların, sahiplerin, uygulama PID'lerinin/başlangıç zamanlarının, veritabanı şemasının, replikasyon alındılarının ve sabitlenmiş deney ortamının envanterini çıkarın. Tekrarlanabilir, izole bir test ortamı ve hata fikstürleri kurun. | Öncesi/sonrası envanter, değişmez geri alma yapıtları, geliştirme sırasında canlı bağımlılık değişimi yapılmaması. | — |
| G01 — Küme yetkisi | Anonim seçim yetkisini kaldırın; makine kimliğini izin verilen işlemlere bağlayın. Geçici liderlik varsayımlarını kalıcı koordinasyon, açık hata semantiği ve çitleme (fencing) ile değiştirin. Ön tanımlı yönetici kimlik bilgileriyle güvensiz ağ yayınlamasını reddedin. Kümenin tam olarak hangi veritabanı/koordinasyon erişilebilirliğini gerektirdiğini açıkça belirtin. | Sahte kimlik, yeniden oynatma, bayat dönem (epoch), yeniden başlatma, eşzamanlı denetleyiciler, ağ bölünmesi, kayıp veritabanı ve gecikmeli yanıt testleri. Belirsiz yetki durumunda hiçbir liderlik veya etki kabul edilmez. | G00 |
| G02 — Yığın yaşam döngüsü | Tam proje/yığın/tahsis sahipliği, serileştirme ve kalıcı işlem kimliğiyle düğüm tarafından onaylanmış durdurma. Kısmi arıza durumunda uzaktan gözlemi ve altyapıyı koruyun. Yeniden denemeleri, kayıp yanıtları, ulaşılamayan düğümleri ve eski dağıtım kimliklerini başka bir yığını durdurmadan yönetin. | Ulaşılamayan tek düğümlü çoklu düğüm testleri, durdurma hatası, bayat enkarnasyon, denetleyici yeniden başlatması ve yinelenen istek. CLI/Console durdurulmuş, kısmi ve bilinmeyen sonuçlar konusunda mutabık kalır. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh`, `ssh2` tabanlı gözden geçirilmiş protokol uygulamasının, MIT atfının, istemci sözleşmelerinin, SFTP'nin ve bağlantı kiralamalarının sahibidir. Xec Core bu paketi komut yürütmeye uyarlar; uygulamalar başka bir SSH istemcisi veya protokol politikası eklemez. Üst akış (upstream) kusurlarını ve sahiplenilen çatalı denetleyin; güven, akış, PTY/yeniden boyutlandırma, yönlendirme, iptal ve son süreleri doğrulayın. Herkese açık tipler ve protokol aynı arşivlerden kurulmalı ve çalışmalıdır. | Bağımsız OpenSSH birlikte çalışabilirlik fikstürleri; parola/anahtar/ajan kimlik doğrulaması; ana bilgisayar anahtarı uyuşmazlığı; Unicode/ikili aktarım; paralel kanallar; geri basınç; kesintiye uğramış aktarım; tünel temizliği; sızdırılmış süreç, tanımlayıcı veya gizli bilgi olmaması. Bağımlılık sınırı kontrolleri doğrudan içe aktarmaları geçişli kilit girdilerinden ayırır. İlgili üst akış raporlarını yeniden üretin ve alınan önlemleri kaydedin. | G00; filo etkinleştirmesinden önce G02 |
| G04 — Paylaşılan erişim politikası | Paylaşılan politika katmanında kaynak kapsamlı izinleri, özel rolleri, açık reddetmeyi, delegasyon üst sınırlarını, oturum iptalini ve hesap askıya almayı tamamlayın. İnsan, servis ve ajan kimliklerini ayırın; ayrıcalıklı makine kimlik bilgileri kullanıcı delegasyonuna dönüşemez. MFA/SSO'yu test edilmiş kayıt ve kurtarma süreçlerine sahip isteğe bağlı kimlik bağdaştırıcıları olarak tasarlayın. | HTTP, Netron, CLI ve Console üzerinden aynı izin ver/reddet matrisi; projeler arası izolasyon; canlı iptal; yetki yükseltme ve bayat oturum testleri; uygulama entegrasyon testleri. | G01 |
| G05 — Sürüm işlemi | Yayınlanabilir tüm çalışma alanlarını keşfedin; dışa aktarmaları ve bağımlılık sıralamasını doğrulayın. Prova çalıştırmasını (dry-run) salt okunur, ön sürüm etiketlerini doğru, git değişikliklerini kapsamlı, etiket göndermeyi tam ve kısmi yayınlamayı yayınlanmış sürümlerin üzerine yazmadan sürdürülebilir hale getirin. Eksik yayın giriş noktalarını onarın. | Kesintiye uğramış yayınlama, mevcut sürüm, ayrışan etiket, kirli çalışma ağacı, yeniden çalıştırma ve ön sürümü kapsayan korumalı alan kayıt defteri ve git uzak depoları; paket envanterinde eksik bulunmaz. Yayınlama ayrı bir operatör eylemi olarak kalır. | G00 |
| G06 — Kayıt defteri entegrasyonu | Doğrulanmış Xec/Kysera yapıtlarını yayınlayın, Omnitron ve uygulama manifestolarında kayıt defteri sürümlerini kullanın ve sürüm sırasındaki kardeş yolları/satıcı geçersiz kılmalarını kaldırın. Kasıtlı geliştirme çalışma alanlarını açık bir mod olarak koruyun. Göçleri Omnitron'un cephesi (facade) üzerinden erişilebilir tutun. | Kardeş depolar erişilemez durumdayken tarball'lardan temiz kurulum/derleme/test; manifestolar ve kilit dosyaları mutabık kalır; her uygulama için çalışma zamanı kapanışı ve göç kontrolleri. | G03, G04, G05 |
| G07 — Zorunlu kalite kapıları | Lint/tip hatalarını, geçersiz fikstürleri ve hataları gizleyen test komutlarını onarın. CI'da lint, derleyici, anlamlı birim/entegrasyon/güvenlik testleri, paket dışa aktarmaları, dokümantasyon ve temiz kurulum kontrollerini zorunlu kılın. Servis fikstürlerini izole edin ve temizlik sırasında asıl hatayı koruyun. | Başarısız testler CI'ı başarısız kılar; erişilemeyen zorunlu fikstürler açıkça hata verir; desteklenen Node/platform matrisi geçer; web sitesi bağlantı/içerik kontrolleriyle derlenir. | G01–G06; sonraki her kapı için genişletilir |
| G08 — Kalıcı tanılama | Günlük/metrik/denetim onaylarını, sınırlı kuyrukları, hata sinyallemesini ve sorgu bütçelerini tamamlayın. Tam zaman damgalarını/çok satırlı sınırları, tekilleştirme kimliklerini ve açık tarihsel boşlukları koruyun. Sürdürülebilir imleçler ve kalıcı teslimat, yeniden denemeler ve ölü mektup (dead-letter) görünürlüğüne sahip bir Titan bildirim bağdaştırıcısı ekleyin. | Çökme/zaman aşımı/yeniden oynatma/yük testleri, kaynaktan veritabanına mutabakat, sınırlı bellek/depolama davranışı, CLI/Console'da özdeş tanılama kodları. Hassas etkiler kalıcı denetim kanıtına sahip olur veya reddedilir. | G01, G02, G04 |
| G09 — Kanonik topoloji | Docker/yalın donanım/çoklu düğüm ve izole projeler arası servis sözleşmeleri dahil olmak üzere ortam, tahsis, kaynak bağlama ve yönlendirme modellerini tamamlayın. Mevcut topoloji düzenleyicisini ve okuma modelini genişletin; paralel bir proje kayıt defteri eklemeyin. | Gidiş-dönüş taşınabilir yapılandırma; belirsizlikten uzak sahiplik; beyan edilen ve gözlemlenen kanıtlardan bağımlılık kenarları; bayat/eksik kanıtların ayırt edilmesi; dar ve geniş ekran boyutlarında erişilebilir düzenleyici. | G02, G04, G08 |
| G10 — Kalıcı işlemler ve kurtarma | Dağıtım, göç, değiştirme ve ölçeklendirme için kalıcı hale getirilmiş tek bir plan/kabul/yürütme/doğrulama yaşam döngüsünü yeniden kullanın. Düğüm enkarnasyonu çitlemesi, kapasite rezervasyonları, hata alanları, yedek havuzlar, hazırlık bütçeleri ve telafi ekleyin. Durum bilgili (stateful) kurtarma, sağlayıcıya özgü bir veri ve çitleme sözleşmesi gerektirir. | Her geçişte denetleyici çökmesi; yinelenen teslimat; düğüm kaybı; tükenmiş kapasite; bayat sahip; güvenli durumsuz değiştirme; sağlayıcıya özgü durum bilgili kurtarma ve geri alma tatbikatları. Kör yeniden oynatma veya otomatik veri yük devretme yoktur. | G01, G02, G08, G09 |
| G11 — Xec otomasyonu | Değişmez yürütülebilir revizyonları ve girdileri saklayın, doğrulama/ilerleme/çıktıyı görünür kılın ve kalıcı zamanlama/webhook kabulü ekleyin. Yeniden başlatılabilir işi mutabakat gerektiren etkilerden ayırın. Güvenilmeyen yürütme, kaynak ve gizli bilgi bütçelerine sahip gerçek bir izolasyon sınırı kullanır. | CLI/Console denkliği; yapıt kurcalama reddi; iptal/yeniden başlatma davranışı; tetikleyici tekilleştirme; korumalı alan kaçış sınırları; sınırlı çıktı ve kaynak tüketimi. | G03, G04, G08, G10 |
| G12 — Ajan bağdaştırıcıları | İsteğe bağlı sağlayıcı SDK bağdaştırıcıları aynı delege edilmiş kimlikleri ve gözden geçirilmiş işlem sözleşmelerini kullanır. Ayrıcalıklı yürütme öncesinde günlüklerin, metriklerin, topolojinin ve uyarıların analizini destekleyin. Abonelik/API kimlik doğrulamasını, yönetici belirteçlerini devralmadan desteklenen sağlayıcı sözleşmelerinden çözümleyin. | Sunucu üzerinde araç başına, kaynak, zaman ve bütçe yaptırımı; iptal edilen izinler sonraki etkileri durdurur; kesin plan onayı; yeniden üretilebilir denetim; keyfi terminal atlaması yoktur. | G04, G08, G10, G11 |
| G13 — Dosyalar ve terminal | Verimli Netron aktarım akışları, sürdürülebilir düğümden düğüme kopyalamalar, çakışma/sürüm kontrolleri, sınırlı önizlemeler ve güvenli düzenleme eklerken ikili/çoklu panel modelini koruyun. SSH yaşam döngüsü geri bildirimini ve açıkça yetkilendirilmiş oturum kurtarma/yeniden bağlanmayı tamamlayın. | İzin değişiklikleri, iptal, yeniden bağlanma, kısmi aktarım ve eşzamanlı düzenleme ile gerçek düğüm kopyalama/düzenleme; yol/sembolik bağlantı kaçış testleri; oturum sahipliği ve süre dolumu; klavye ve mobil boyut doğrulaması. | G03, G04, G08 |
| G14 — Console ürün tutarlılığı | Gezinme, tablolar, filtreler, menüler, iletişim kutuları, günlükler, topoloji, metrikler, dosyalar ve SSH için tek bir Prism etkileşim modeli uygulayın. Anında onay, işlem ilerlemesi, yeniden deneme/iptal ve eyleme dönüştürülebilir hatalar arka uç durumunu paylaşır. Klavye komutlarını odağı hapsetmeden kapsamlandırın; keşfedilebilir kısayollar sunun. Başlangıç paketlerini yetenek sınırlarına göre küçültün. | Yönetici/operatör/izleyici/özel kapsam için tarayıcı akışları, yalnızca klavyeyle kullanım, odak geri yükleme, ekran okuyucu etiketleri, dar/geniş görünüm alanları, yeniden bağlanma ve yavaş/başarısız işlemler; ölçülmüş paket ve işleme bütçeleri. | G02, G04, G08–G13 |
| G15 — Eşgüdümlü kabul | Mühürlü adaylar derleyin, göç genişletmesini ve geri almayı doğrulayın, mümkün olan yerlerde uygulama sahiplerini değiştirmeden arka ucu etkinleştirin, ardından uygulamaları ve herkese açık arayüzleri doğrulayın. Kalan sınırları tam olarak belirterek eksiksiz paket/API/operasyon dokümantasyonunu ve sürüm notlarını yayınlayın. | Tam temiz kurulum paketi, web sitesi derlemesi, gerçek CLI ve Console üzerinden rol/SSH/dosyalar/dağıtım kontrolleri, kararlı uygulama kimlikleri, replikasyon ve alındı mutabakatı, korunan deney yapıtlarının değişmemiş olması. | G00–G14 |

G05, bekleyen etkin bir çalışma zamanı değişikliği yokken hazırlanabilir. G07, uygulanan her
kapıyla birlikte büyür; sona ertelenmez. İlerleme küçük, gözden geçirilebilir commit'ler
aracılığıyla yürütülür. Paket sürümleri ancak çalışma zamanları, herkese açık tipleri ve
paketlenmiş yapıtları aynı sözleşmeleri geçtikten sonra sürüm adayı haline gelir. SDK
uyumluluğu ayrıca, önyükleme yolu değişmeden kalan bir geliştirme kurulumu da dahil olmak
üzere, aynı yerleşik sahip üzerinden bir uygulama yükseltmesi ve geri alması gerektirir.
Sahip yeteneği `applicationRuntimeResolution: 1` bilgisini arka uç sürümünden ayrı olarak
kaydedin. Yeni sahip başlatma ve yeni kabuk içe aktarmaları bu geçişi doğrulamaz.

## Etkinleştirme ve geri alma sözleşmesi {#activation-and-rollback-contract}

Her etkinleştirme kaydı; mevcut ve aday özetleri (digest), etkilenen süreçleri,
yapılandırma/şema değişikliklerini, kesin komutları, hazırlık son süresini, kabul
yoklamalarını, geri alma tetikleyicisini ve geri alma komutlarını adlandırır. Geçişten
önce yedek alın ve duraklama talep etmeden önce geri alma yapıtını doğrulayın. Yalnızca
arka uç devrini bir yürütme sahibini değiştirmek veya uygulamaları yeniden başlatmak için
izin olarak görmeyin.

Uyumlu eklemeli şema değişiklikleri ikili dosya geri alması sırasında yerinde kalır;
yıkıcı şema geri alması ayrı bir veri kurtarma kararı gerektirir. Desteklenen eski ve
yeni ikili dosyaları genişletilmiş şemaya karşı doğrulayın. Uzak yaşam döngüsü
değişikliklerinde, bir düğüm bir etkiyi onaylayamasa bile gözlem ve kurtarmayı erişilebilir
tutun.

Sürüm kaydı arızaları, alan hazırlığı beklemeyi ve erişilemeyen kanıtları birbirinden
ayırt etmelidir. Yeşil bir süreç göstergesine bakarak başarı ilan etmemeli, eşiğini
zayıflatarak bir uyarıyı gizlememeli veya ulaşılamayan bir sürecin durduğunu
varsaymamalıdır. Mevcut deney kimlikleri ve tarihsel boşluklar olduğu gibi korunur.

### Bir grup değişikliği aşamalı olarak yayınlama {#roll-out-a-group-of-changes}

Grup için temiz bir kaynak commit seçin ve CI çalıştırmasının tamamlanmasını bekleyin.
Her hedef işletim sistemi, mimari ve Node çalışma zamanı için derleme yapın. Mevcut arka
ucu, süreç sahibini ve Console revizyonunu; uygulama kimliği ve sağlığıyla birlikte ayrı
ayrı kaydedin. Mevcut sahip uygulamaları çalıştırmaya devam ederken, bir arka uç devri
denetleyiciyi ilerletebilir.

Önce tek bir test düğümünü güncelleyin. Bir sonraki düğüme geçmeden önce kimliği
doğrulanmış RPC'yi, ilerleyen replikasyon onaylarını, yeni bir günlük kaydının teslimini
ve temel hatta göre uygulama sağlığını kontrol edin. Console sunan bir denetleyicide,
yayınlanan varlık sürümünü de doğrulayın ve etkilenen kullanıcı arayüzünü test edin.
Yeni bir özellik farklı bir sahip veya Console yeniden başlatması gerektiriyorsa, bu bakım
penceresini açmadan önce etkilenen süreçlerini, durdurma ölçütlerini, geri alma yapıtını
ve kurtarma bütçesini belgeleyin. Her bileşen ve düğüm için son kabul edilen revizyonu
kaydedin.

## Belgelendirme sözleşmesi {#documentation-contract}

Sahip katmanın belgelerini kodla birlikte güncelleyin: yürütme için Xec,
veritabanı temelleri için Kysera, yeniden kullanılabilir entegrasyon için Titan,
operasyonlar ve Console için Omnitron ve alana özgü davranışlar için uygulama depoları.
Önce kısa bir çalışma yolu sunun; ardından yapılandırmayı, hata/kurtarma semantiğini,
izinleri ve örnekleri verin. Herkese açık framework belgelerinde genel örnek
projeler kullanılır; özel dağıtım ayrıntıları paketin dışındaki operatör kanıtlarına aittir.

Ayrıntılı mimari [Dayanıklı kontrol düzlemi](./resilient-control-plane.md) belgesinde yer almaya devam eder.
Bu plan rakip bir mimari değil, teslimat sırasını ve kabul kapılarını sağlar.


## Mevcut uygulama kanıtları {#current-implementation-evidence}

CI, iki bağımsız checkout'tan çıkan sürüm yapıtlarını karşılaştırır. Omnitron 0.4.48;
kalıcı yürütme kaynağı denetimi ve sonlandırma, elde tutulan sürüm üretimi ve ayrı
`@xec-sh/ssh` API'si için yayınlanmış Xec `^0.13.11` sözleşmelerini kullanır
(`scripts/ci/workspace-build.mjs` Turbo görev grafiklerini ve girdi özetlerini doğrular,
Xec paketlenmiş sürüm arşivlerinin içindeki bağımsız source map'leri doğrular,
`node test/runtime/storage-bootstrap.js dist` aracılığıyla `@omnitron-dev/omnitron/storage-bootstrap`
ve kiralama kaybı bağlantısının mühürlü kurulum CI kapsamı sağlanır ve
`titan-storage` S3 sayfalama denetimleri kota mutabakatından önce kısmi 200 dışı veya alt sınırlı
`StartAfter`/`Delimiter` listelemelerini reddeder).
Commit edilmiş kilit dosyası (lockfile), çözümlenmiş sürümleri ve bütünlüğü kaydeder. Sürüm
hazırlığı, sürümleri değiştirmeden veya derleme yapmadan önce hem bildirimleri hem de kurulu
sürümleri kontrol eder. Yeterlilik doğrulaması gerçek arşivleri ve kurulu bağımlılık
grafiğini denetler; önceki bir sürümün makbuzu değiştirilmiş bir adaya yeterlilik
kazandırmaz. npm teslimat yolu şöyledir:

1. Bu sözleşmeleri sağlayan Xec paketlerini yayınlayın ve doğrulayın.
2. Gerçek kayıt defteri kilit dosyasını oluşturun ve dondurulmuş bir Omnitron kurulumunu doğrulayın.
   İzole testlerde kullanılan kaynak takma adları bu kapıyı karşılamaz.
3. Omnitron'un mühürlü arşiv grubunu hazırlayın ve tam npm tüketicilerini doğrulayın.
   Yalnızca kabul, temizlik ve kanonik makbuzlar onaylandıktan sonra yayınlayın.
4. Belge tüketicilerini yayınlanmış Lumen ve Prism sürümlerine göre doğrulayın.

Yönetilen bir çalışma zamanını güncellemeden önce, seçilen Node sürümleri üzerinde
bağımsız derleme karşılaştırmasını, CI'yı ve yerel geçiş/geri alma işlemlerini ayrı ayrı tamamlayın.
Kanıtları yalnızca reçetenin doğrulanmış girdi-kimlik sözleşmesi üzerinden yeniden kullanın,
ardından kurulumun gözden geçirilmiş geçiş ve geri alma planını uygulayın. Yeterlilik doğrulaması
npm teslimatıyla paralel çalışabilir; yayınlama işlemi bu doğrulamanın geçtiğini belgelemek anlamına gelmez.

Bunlar bağımlılık ve kabul gereksinimleridir; seçilen bir adayın yayınlandığı,
çalışma zamanı değişiklikleri için yeterlilik kazandığı veya etkin olduğu yönünde canlı bir iddia değildir.

Çalışma zamanı ve geliştirme bağımlılıklarını denetlemek için `pnpm audit --audit-level low`,
paketlenmiş arşivlerin içindeki her herkese açık dışa aktarımı doğrulamak için ise `pnpm check:packages` komutunu çalıştırın.
CI ve sürüm hazırlığı, bunlara ek olarak gerçek arşivleri bağımsız bir npm tüketicisine
kurar ve üretim bağımlılıklarını denetler: çalışma alanı geçersiz kılmaları (workspace overrides)
yayınlanmış bir tüketiciyi korumaz. KB, test edilmiş çıkarma bağımlılık ağacını standart
npm paketlenmiş bağımlılıkları (bundled dependencies) kullanarak yayınlar. Framework kabulü, hem npm
kurulumunda hem de taşınabilir uygulama grafiği somutlaştırıldıktan sonra dahil edilen her paketin
kimliğini, dosyalarını ve bildirilen bağımlılık kenarlarını denetler. Bildirilmemiş paketler, değiştirilmiş
dosyalar, eksik bağımlılıklar ve arşiv bağlantıları ret nedeni olmaya devam eder.
Her hedefin yine de kendi çalışma zamanı kimliğine, başlatma kanıtına ve dağıtım kaydına ihtiyacı vardır.

G09 ve G14, üretim topoloji bileşeni ve yönlendirme çalışanı için bir Chromium denetimi
içerir. Playwright Chromium'u kurduktan sonra `pnpm --filter @omnitron/console test:browser`
komutunu çalıştırın. Test düzeneği paylaşılan servisleri 320, 768 ve 1440 CSS pikselde
sınar. Bildirilen tüm bağlantılar işlenmeli, panel ve denetçi sınırları sığmalı ve
işaretçi veya klavye ile değiştirilen konumlar sayfa yeniden yüklendikten sonra korunmalıdır. Çalışan bir
kurulumda ayrıca işlenen bağlantı sayısını envanterle karşılaştırın ve kanıtını
incelemek için bir bağlantı açın. Bkz. [topoloji kontrolleri](./console.md#topology).

[Sistem görünümü](./console.md#system) için, raporlama yapan her düğümde yeni bir anlık görüntü
okuyun, ardından ana bilgisayar adını ve arka plan hizmeti PID'sini CLI ve Console'daki
denetleyici üzerinden seçilen aynı hedefle karşılaştırın. CI, bir makine kimliğinin kendi
ana bilgisayarını raporlayabildiğini ve üçüncü bir düğüme istek aktarmak için kullanıcıya dönük
yöntemi kullanamadığını denetler.

Arka plan hizmetinin HTTP kabul testleri herkese açık canlılık (liveness) ve hazırlık (readiness) uç noktalarını, beş ayrıntılı Health RPC'si için kimlik doğrulama hatalarını ve insan ile makine okuma erişimini sınar. Çoğaltma testleri, korumasız bir giden kutusu (outbox) sunan gerçek bir TCP eşini kullanır ve denetleyicinin bunu reddettiğini doğrular. Yalnızca makineye özel onay ve yönetimsel mutabakat için ayrı testler bulunur. WAL kurtarma testleri kayıp onayları, kısmi yanıtları, disk hatalarını ve kapasite tahliyesini kapsar.

G05; çalışma alanı keşfi, değişmez arşiv hazırlığı, etiket doğrulaması ve kayıt defteri
mutabakatı için Xec'in sürüm işlemlerini kullanır. CI; izole Git ve npm uç noktalarına karşı
kesintiye uğramış bir yayınlamayı, devam ettirmeyi, çakışan bir özeti (digest), bir RC kanalını
ve ilgisiz bir etiketi prova eder. Bkz.
[bakımcı sürüm prosedürü](../community/contributing.md#release-process).

G01 ve G02, yönetilen yığın durdurmaları ve elde tutulan uygulama sürümlerinin kurtarılması için imzalı alıcı kabulünü uygular. PostgreSQL
mevcut lideri belirler ve SQLite her alıcının en yüksek dönemini (epoch) saklar.
Devralma testi, uygulama adımından sonra liderliği aktarır ve önceki denetleyicinin
alıcıyı yeniden oluştursa bile altyapıyı emekliye ayıramadığını doğrular.
Düğüm protokolü yöntemleri bir makine kimliği gerektirir. Liderlik aktarımı
bir yönetici gerektirir. CLI ve Console; düğümü, dönemi ve makbuz sonucunu gösterir.
Kurtarma kabulü, ardışık uygulama başlatmaları arasında gerçek bir PostgreSQL kiralamasını aktarır ve eski denetleyicinin bir sonrakini gönderemediğini denetler. Sahip testleri gerçek süreçleri ve sürüm kanıtlarını sınar. Filo etkinleştirme ve canlı uçtan uca kabul ayrı kapılardır. Daha önceki tahsisler
açık sahiplik kanıtı gerektirir. Sağlama (provisioning), yönlendirme ve durum bilgili kurtarma
hâlâ işleme özgü çitleme (fencing) gerektirir.

G03'ün Xec 0.13 adayı, protokol uygulamasını `@xec-sh/ssh` paketine taşır.
Bu paket, orijinal MIT atfıyla `ssh2`'den türetilmiş sahiplenilmiş bir çataldır;
sıfırdan icat edilmiş yeni bir SSH protokolü değildir. Paket kimlik doğrulamayı,
ana bilgisayar doğrulamasını, kanalları, SFTP'yi, yönlendirmeyi ve bağlantı kiralamalarını üstlenir. Core yürütme
uyarlamasını üstlenir ve uzak hataları ortak sonuç sözleşmesine eşler.
Doğrudan SSH uygulamaları paylaşılan paketi içe aktarır; Omnitron otomasyonu
Core'un bağdaştırıcısını ve terminal sürücüsü ise `SSHClient`'ı kullanır.

Güven ve kimlik doğrulama politikası bağlantı kimliğinin bir parçasını oluşturur. Havuzlanmış
bir bağlantı yeni bir ödünç alma öncesinde güveni yeniden doğrular; güven reddi başka bir
etkin kiralamayı sessizce sonlandırmadan yeni işleri engeller. Sıkı ana bilgisayar denetimi
varsayılandır. Komutlar, yönlendirilen dinleyiciler ve aktarımlar kendi
istek sınırlarını ve iptal mekanizmalarını korur. Bir komut gönderildikten sonra aktarım kaybı
sonucunu belirsiz bırakabilir; iptal, uzak sürecin durduğunun kanıtı değildir ve
hiçbir zaman otomatik yeniden oynatmaya yetki vermez. Etkin tüneller, boşta kalma ve
yaşam süresi son tarihleri boyunca kiralamalarını korur. Serbest bırakma sonrasında normal temizlik devam eder ve
temizlik hataları sahip tarafından gözlemlenebilir kalır.

Paketin bağımsız eş ve kurulu yapıt testleri; bozuk paketleri,
alım penceresi taşmasını, kanal kapanışı sırasındaki arabellekli yazmaları, iç içe
ChaCha yazmalarını, SFTP yanıt ve kapatma yönetimini, kimlik doğrulamayı, ana bilgisayar anahtarı güvenini
ve sınırlı temizliği kapsar. Kaynak testlerinin başarısı bu kaynak girdileri için kanıt niteliğindedir;
gelecekteki npm arşivlerinin kabulünü tesis etmez. G03 ve G06, eksik bir sözleşmeyi sağlayan kardeş kaynak takma adı olmaksızın,
seçilen Core/SSH paket kapanışına karşı aynı testleri ve herkese açık tüketici içe aktarmalarını gerektirir.
Etkinleştirmeden sonra çalışan sürümü kaydedin ve hedef düğümlerde CLI ile Console üzerinden
rol, ana bilgisayar anahtarı ve oturum denetimlerini tekrarlayın.
