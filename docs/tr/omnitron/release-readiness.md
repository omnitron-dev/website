---
id: "tr/omnitron/release-readiness"
slug: "/tr/docs/omnitron/release-readiness"
title: "Sürüm hazırlığı"
description: "Kontrol düzlemi, yürütme, güvenlik, Console ve paket entegrasyonları için sıralı uygulama ve kabul planı."
locale: "tr"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "22e9a2bc4f33007d"
---

# Sürüm hazırlığı {#release-readiness}

Bu sayfa uygulama ve kabul kapılarını tanımlar. Canlı bir sürüm durumu raporu değildir. Her kapı kod, zorlayıcı testler, dokümantasyon ve paketlenmiş doğrulama gerektirir. Bir kurulumun etkinleştirilmesi kendi gözden geçirilmiş kaydını gerektirir. **Uygulandı**, **doğrulandı** ve **etkinleştirildi** durumlarını ayrı ayrı takip edin: başarılı bir kaynak testi, çalışan filonun ilgili düzeltmeyi aldığını kanıtlamaz. Bu kararlar için adayın kalifikasyon makbuzunu ve her kurulumun durumunu kullanın.

Kapsam, bilinen sürüm engelleyicilerini ve önceden belirlenmiş ürün kısıtlamalarını içerir. Bir öğeyi yol haritası özelliği olarak yeniden adlandırarak sessizce ertelemeyin. Harici bir bağımlılık tamamlanmayı engelliyorsa tam bağımlılığı kaydedin ve kabul kriterleri geçene kadar bu yeteneği kullanılamaz veya açıkça kısıtlı tutun.

## Nihai npm kalifikasyonu {#final-npm-qualification}

Tek bir kaynak commit'i dondurun ve onun tam arşiv toplu işini hazırlayın. Makbuzları `--status` ile kontrol edin. `--finish` seçeneğini Omnitron kayıt defterindeki [yetkili yayıncıya](../community/contributing.md#release-process) ayırın.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Herkese açık GitHub Actions aktarımları, hem ön kontrolde hem de indirme seçiminde tekdüze biçimde `160 MiB` yerel arşiv sınırı uygular. Sürüm kalifikasyonu, `xec update qualify`, `xec update fetch` ve `xec host-operator` için `>= 8 MiB` boyutundaki arşivler, en fazla `6` eşzamanlı çalışan üzerinden paralel `1 MiB` bayt aralıkları halinde indirilir (istek başına `300 s` zaman aşımı). İlk geçişte, `5` (`width - 1`) aralık takılıp ertelendiğinde dağıtıcı, aktarım kuyruğu seri hale getiren tek bir çalışana düşmeden önce bu takılan aralıkları yeniden dener; doğrulanan aralıklar bellekte kalır, geçici `GET failed` hatalarında yeniden denemeler boyunca eşzamanlılık yarılanarak `2` seviyesine kadar düşer ve tek başına kalan bir aralık, doğrulanan indirmeleri tekrarlamadan iki alt aralığa bölünür. Küçük arşivler (`< 8 MiB`) ve CI geri yüklemeleri, genel aktarım son tarihine ve ek olarak 5 dakikalık (`300 s`) bir hareketsizlik gözetim mekanizmasına tabi tek bir sınırlı yerel ZIP GET isteği kullanır (her `16 MiB` değerinde ilerleme bildirir, kısmi gövdeleri reddeder ve yalnızca yapıt seçimi yeniden doğrulandıktan sonra hiç bayt gelmeden hata oluşursa aynı son tarih içinde aralıklar üzerinden yeniden dener). `xec host-operator` aktarım ilerlemesini `stderr` akışına yazar ve JSON makbuzunu `stdout` üzerinde tutar. Başarısız bir aktarım sonrasında özel olarak doğrulanmış bir ZIP dosyasını yeniden kullanmak için `xec update fetch` veya `xec host-operator` komutuna `--native-archive <file>` parametresini verin (çalıştırma kimliği ve SHA-256 bağımsız olarak yeniden kontrol edilir). Başarısız CI işleri arşiv hazırlığı sırasında açıkça raporlanır ve alıcı, `0700` hazırlama dizininde `0600` dosyalarını yazmadan önce tam ZIP SHA-256 özetini ve planlanan tam dosya izin listesini doğrular.

Hazırlık aşaması bir kez derleme ve paketleme yapar, ardından üç bağımsız npm tüketicisini kontrol etmeden önce arşivleri saklar: en küçük çalışma zamanı, tüm herkese açık paketler birlikte ve tek başına Lumen. Her biri kurulu arşiv kimliklerini doğrular ve bir denetim çalıştırır; Lumen tüketicisi ayrıca SSR, MCP ve tarayıcı davranışını da kontrol eder. `release.json` yalnızca kabul ve temizleme başarılı olduktan sonra yazılır. Reddedilen bir tüketici aynı üretici ve arşiv baytlarına karşı kabulü yeniden deneyebilir; değişen girdiler veya hasarlı arşivler yeniden kullanımı reddeder.

`--status` ve yayınlama işlemi, kabul edilen arşiv envanterini, kanonik üretici ve kabul makbuzlarını, kaynak commit'i, tarifi, politikayı ve bağımlılık kilit dosyasını doğrular. Yayınlama işlemi derlemeleri, tüketici kontrollerini veya çalışma zamanı ağacı karma hesaplamasını tekrarlamaz. Yayınlama süreci, kaydedilen üreticiden farklı bir Node sürümü veya ortamı kullanabilir. Eksik kabul, tamamlanmamış temizlik veya değişmiş kanıtlar yayınlamayı engeller.

Çalışma zamanı kalifikasyonu ayrı bir işlemdir:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Kabul edilen hazırlığı ilk temiz derleme olarak doğrular, ikinci bir bağımsız derleme gerçekleştirir ve yapılandırılmış Node sürümleri üzerinde CI ile yerel geçiş/geri alma gerektirir. Karşılaştırma, CI ve yerel kalifikasyon eşzamanlı olarak çalışır ve kendi aşama kanıtlarını saklar. Başarısız veya kullanılamayan bir aşama başarısız veya kullanılamayan olarak kalır; npm kabulü bunun yerini almaz. Yönetilen çalışma zamanı güncellemeleri bu kalifikasyonu gerektirir. Eksiksiz çalışma zamanı kalifikasyonu, npm yayını için bir ön koşul değildir.

Çalışma zamanı kabulü, hedef kurulumun kabul sözleşmesini de kapsar:

1. Uzak sürüm kabulü, doğrulanmış yerleşik sahip protokolünü ve o kurulumun kullanacağı tam Node hedefini kullanır. Dondurulmuş bir uygulama kendi SDK'sına sahiptir; sahibin Git commit'i ile eşitlik bir uyumluluk sözleşmesi değildir. Eksik kimlik, desteklenmeyen sahip protokolü, tamamlanmamış bir kapanım veya farklı bir hedef teslimatı reddetmelidir. Bkz. [sürüm kabulü](./releases.md).
2. Derleyici ve linter kontrolleri üretim kodunu ve tüm test düzeneklerini kapsar. Omnitron'un sunucu testleri katı arka uç seçeneklerini devralır; Console testleri tarayıcı yapılandırmasını kullanır. Her ikisi de normal çalışma alanı tür kontrolüne aittir.
3. Yerel kalifikasyon, aday SDK ile derlenmiş bir uygulamayı önceki yürütme sahibi aracılığıyla teslim eder, özel bağımlılık grafiğini doğrular, doğrulanan kurulumu yeniden kullanır ve saklanan uygulamayı geri yükler. Yalnızca eşleşen bir denetleyici sürümü uygulama uyumluluğunun kanıtı değildir. CLI ve Console kabulünü izole düzeneklerden ayrı olarak kaydedin.

Daha önceki bir commit'ten alınan başarılı bir sonucu seçilen commit için kanıt olarak yeniden kullanmayın. Hazırlık ve yayınlama filoyu etkinleştirmez. Gereken her canlı duraklatma için önce açık bir geçiş, doğrulama ve geri alma planı gerekir.

Bakımcı SDK dışa aktarımı için yeniden üretilebilirlik kapısını kaynak deposundan çalıştırın:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Bu bağımsız komut, iki bağımsız çalışma kopyasında olağan dondurulmuş kurulumu ve tam derlemeyi çalıştırır, ardından hem mühürlenmiş çalışma zamanını hem de her normalleştirilmiş paket arşivini karşılaştırır. Başarılı bir çıktı `runtime/`, `sdk/framework-manifest.json`, SDK arşivleri ve `QUALIFICATION.json` içerir. Kalifikasyon makbuzunu tamamlanma işareti olarak kabul edin; kısmi bir dizin kabul edilmiş bir dışa aktarım değildir. `--revision` olmadan seçilen commit `HEAD` olur.

[Bakımcı sürüm iş akışı](../community/contributing.md#release-process) kabul edilen hazırlığı ilk yeniden üretilebilirlik derlemesi olarak yeniden kullanırken, bağımsız komut her ikisini de sıfırdan oluşturur. Doğrulanmış arşivlerden dışa aktarın. Temiz bir Git durumu mevcut bir derleme dizinini kanonik hale getirmez: Console yayını, açık sekmelerin parçalarını yüklemeye devam edebilmesi için daha eski karma değer eklenmiş varlıkları saklar. Sunulan bu nesiller yeni bir SDK arşivine ait değildir. Mühürlenmiş hazırlık arşivlerini bir çalışma kopyasının daha sonraki bir paketiyle değiştirmeyin.

## Değişmezler {#invariants}

- Tek bir proje birden fazla ortam/yığına sahiptir; bir tahsis projesini, yığınını, iş yükünü, revizyonunu ve düğüm somutlaşmasını tanımlar. Görünen adlar ve ağ adresleri sahiplik oluşturmaz.
- Kysera veritabanı temel öğelerine ve geçiş mekanizmasına sahiptir; Titan yeniden kullanılabilir yaşam döngüsü, politika, sözleşmeler ve entegrasyon sağlar; Omnitron altyapı niyetine ve operasyonlarına sahiptir. Xec yürütme ve SSH'a sahiptir; Prism yeniden kullanılabilir etkileşime sahiptir.
- CLI, Console ve ajanlar aynı sunucu sözleşmelerini, izinleri, işlem günlüğünü ve tanılama nedenlerini kullanır. İstemciler bir işlemin güvenli olup olmadığına asla karar vermez.
- Her mutasyon mevcut yetki ve tam kaynaklar karşısında kabul edilir. Zaman aşımı, uzlaştırılana kadar bilinmeyen bir sonuç anlamına gelir; başarı veya yeniden oynatma izni anlamına gelmez.
- Çalışan uygulamalar, sabitlenmiş deneyler, veriler ve geçmiş kanıtlar geliştirme ve arka uç yükseltmelerinden sağ çıkar. Süreç-sahibi değişimi gözden geçirilmiş bir duraklatma ve geri alma planı gerektirir. Kaynak derlemeleri izole çıktılar kullanır.
- İsteğe bağlı özellikler bağımsız olarak içe aktarılabilir kalır. Temel bir daemon; bir ajan SDK'sı, tarayıcı düzenleyicisi, bulut hesabı veya mutabakat servisi gerektirmez.

## Sıralı teslimat kapıları {#ordered-delivery-gates}

| Kapı | Uygulama ve mimari sınır | Kabul kanıtı | Bağımlılıklar |
| --- | --- | --- | --- |
| G00 — Temel hat | Kaynak revizyonlarının, aktif yapıtların, sahiplerin, uygulama PID'lerinin/başlangıç zamanlarının, veritabanı şemasının, replikasyon alındılarının ve sabitlenmiş deney ortamının envanterini çıkarın. Tekrarlanabilir, izole bir test ortamı ve hata fikstürleri oluşturun. | Öncesi/sonrası envanteri, değişmez geri alma yapıtları, geliştirme sırasında canlı bağımlılık değişimi olmaması. | — |
| G01 — Küme yetkisi | Anonim seçim yetkisini kaldırın; makine kimliğini izin verilen işlemlere bağlayın. Uçucu liderlik varsayımlarını kalıcı koordinasyon, açık hata semantiği ve çitleme (fencing) ile değiştirin. Ön tanımlı yönetici kimlik bilgileriyle güvensiz ağ yayınını reddedin. Kümenin tam olarak hangi veritabanı/koordinasyon erişilebilirliğine ihtiyaç duyduğunu belirtin. | Sahte kimlik, tekrar oynatma (replay), bayat dönem (stale epoch), yeniden başlatma, eşzamanlı denetleyiciler, ağ bölünmesi, kayıp veritabanı ve gecikmeli yanıt testleri. Belirsiz yetki durumunda hiçbir liderlik veya etki kabul edilmez. | G00 |
| G02 — Yığın yaşam döngüsü | Tam proje/yığın/tahsis sahipliği, serileştirme ve kalıcı işlem kimliği ile düğüm onaylı durdurma. Kısmi hata durumunda uzaktan gözlemi ve altyapıyı koruyun. Başka bir yığını durdurmadan yeniden denemeleri, kayıp yanıtları, erişilemeyen düğümleri ve eski dağıtım kimliklerini yönetin. | Bir düğümün erişilemez olduğu çok düğümlü testler, durdurma hatası, bayat enkarnasyon, denetleyici yeniden başlatması ve tekrarlanan istekler. CLI ve Console durdurulmuş, kısmi ve bilinmeyen sonuçlar konusunda mutabık kalır. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh`, `ssh2` paketinden türetilen gözden geçirilmiş protokol uygulamasının, MIT atfının, istemci sözleşmelerinin, SFTP'nin ve bağlantı kiralamalarının sahibidir. Xec Core bu paketi komut yürütmeye uyarlar; uygulamalar başka bir SSH istemcisi veya protokol politikası eklemez. Üst akış (upstream) kusurlarını ve sahiplenilen çatalı (fork) denetleyin; güven, akış, PTY/yeniden boyutlandırma, yönlendirme, iptal ve son tarihleri (deadlines) doğrulayın. Herkese açık tipler ve protokol aynı arşivlerden kurulup çalışmalıdır. | Bağımsız OpenSSH birlikte çalışabilirlik fikstürleri; parola/anahtar/ajan kimlik doğrulaması; ana bilgisayar anahtarı uyuşmazlığı; Unicode/ikili aktarım; paralel kanallar; geri basınç (backpressure); kesintiye uğrayan aktarım; tünel sonlandırma; sızdırılmış süreç, tanımlayıcı veya gizli anahtar olmaması. Bağımlılık sınırı kontrolleri doğrudan içe aktarmaları geçişli kilit girdilerinden ayırt eder. İlgili üst akış hata raporlarını yeniden üretin ve hafifletme önlemlerini kaydedin. | G00; filo etkinleştirmesinden önce G02 |
| G04 — Paylaşılan erişim politikası | Paylaşılan politika katmanında kaynak kapsamlı izinleri, özel rolleri, açık reddetmeyi (explicit deny), yetki devri üst sınırlarını, oturum iptalini ve hesap askıya almayı tamamlayın. İnsan, servis ve ajan kimliklerini ayırın; ayrıcalıklı makine kimlik bilgileri kullanıcı yetki devrine dönüşemez. MFA/SSO'yu test edilmiş kayıt ve kurtarma süreçlerine sahip isteğe bağlı kimlik bağdaştırıcıları olarak tasarlayın. | HTTP, Netron, CLI ve Console üzerinden aynı izin/reddetme matrisi; projeler arası izolasyon; canlı iptal; yetki yükseltme ve bayat oturum testleri; uygulama entegrasyon testleri. | G01 |
| G05 — Sürüm işlemi | Yayınlanabilir tüm çalışma alanlarını keşfedin; dışa aktarmaları (exports) ve bağımlılık sıralamasını doğrulayın. Prova çalıştırmasını (dry-run) salt okunur, ön sürüm etiketlerini doğru, git değişikliklerini kapsamlı, etiket gönderimini (tag push) tam ve kısmi yayınlamayı yayınlanmış sürümlerin üzerine yazmadan devam ettirilebilir hale getirin. Eksik yayınlama giriş noktalarını onarın. | Kesintiye uğramış yayınlama, mevcut sürüm, sapmış etiket, kirli çalışma ağacı (dirty tree), yeniden çalıştırma ve ön sürümü kapsayan sandbox kayıt defteri ve git uzak depoları; paket envanterinde eksik yoktur. Yayınlama ayrı bir operatör eylemi olarak kalır. | G00 |
| G06 — Kayıt defteri entegrasyonu | Doğrulanmış Xec/Kysera yapıtlarını yayınlayın, Omnitron ve uygulama bildirimlerinde (manifests) kayıt defteri sürümlerini tüketin ve sürüm zamanındaki kardeş dizin yollarını/vendor geçersiz kılmalarını kaldırın. Kasıtlı geliştirme çalışma alanlarını açık bir mod olarak koruyun. Göç (migration) işlemlerini Omnitron'un cephesi (facade) üzerinden erişilebilir tutun. | Kardeş depolar erişilemezken tarball'lardan temiz kurulum/derleme/test; bildirimler ve kilit dosyaları uyumludur; her uygulama için çalışma zamanı kapanımı ve göç kontrolleri. | G03, G04, G05 |
| G07 — Zorunlu kalite kapıları | Hataları maskeleyen lint/tip hatalarını, eski fikstürleri ve test komutlarını onarın. CI'da lint, derleyici, anlamlı birim/entegrasyon/güvenlik testleri, paket dışa aktarmaları, dokümantasyon ve temiz kurulum kontrollerini zorunlu kılın. Servis fikstürlerini izole edin ve temizlik sırasında asıl hatayı koruyun. | Başarısız (kırmızı) testler CI'ı durdurur; erişilemeyen zorunlu fikstürler açıkça hata verir; desteklenen Node/platform matrisi geçer; web sitesi bağlantı/içerik kontrolleriyle derlenir. | G01–G06; sonraki her kapı için genişletilir |
| G08 — Kalıcı tanılama | Günlük/metrik/denetim alındılarını, sınırlı kuyrukları, hata sinyallemesini ve sorgu bütçelerini tamamlayın. Tam zaman damgalarını/çok satırlı sınırları, tekilleştirme kimliklerini ve açık tarihsel boşlukları koruyun. Devam ettirilebilir imleçler ile kalıcı teslimat, yeniden denemeler ve ölü mektup (dead-letter) görünürlüğüne sahip bir Titan bildirim bağdaştırıcısı ekleyin. | Çökme/zaman aşımı/tekrar oynatma/yük testleri, kaynaktan veritabanına mutabakat, sınırlı bellek/depolama davranışı, CLI ve Console'da özdeş tanılama kodları. Hassas etkilerin kalıcı denetim kanıtı vardır veya reddedilirler. | G01, G02, G04 |
| G09 — Kanonik topoloji | Docker/bare-metal/çok düğümlü ve izole projeler arası servis sözleşmeleri dahil ortam, tahsis, kaynak bağlama ve rota modellerini tamamlayın. Mevcut topoloji düzenleyicisini ve okuma modelini genişletin; paralel bir proje kayıt defteri eklemeyin. | Gidiş-dönüş (round-trip) taşınabilir yapılandırma; belirsizlik içermeyen sahiplik; beyan edilen ve gözlemlenen kanıtlardan bağımlılık kenarları; bayat/eksik kanıtların ayırt edilmesi; dar ve geniş ekran boyutlarında erişilebilir düzenleyici. | G02, G04, G08 |
| G10 — Kalıcı işlemler ve kurtarma | Dağıtım, göç, değiştirme ve ölçeklendirme için tek bir kalıcı planlama/kabul/yürütme/doğrulama yaşam döngüsünü yeniden kullanın. Düğüm enkarnasyonu çitlemesi, kapasite rezervasyonları, hata alanları, yedek havuzlar, hazırlık bütçeleri ve telafi (compensation) ekleyin. Durum bilgili (stateful) kurtarma, sağlayıcıya özgü bir veri ve çitleme sözleşmesi gerektirir. | Her geçişte denetleyici çökmesi; yinelenen teslimat; düğüm kaybı; tükenmiş kapasite; bayat sahip; güvenli durumsuz (stateless) değiştirme; sağlayıcıya özgü durum bilgili kurtarma ve geri alma tatbikatları. Kör tekrar oynatma veya otomatik veri devri (failover) yoktur. | G01, G02, G08, G09 |
| G11 — Xec otomasyonu | Değişmez yürütülebilir revizyonları ve girdileri saklayın, doğrulama/ilerleme/çıktıyı görünür kılın ve kalıcı zamanlama/webhook kabulü ekleyin. Yeniden başlatılabilir işleri mutabakat gerektiren etkilerden ayırın. Güvenilmeyen yürütme, kaynak ve gizli anahtar bütçelerine sahip gerçek bir izolasyon sınırı kullanır. | CLI/Console denkliği; yapıt kurcalama reddi; iptal/yeniden başlatma davranışı; tetikleyici tekilleştirme; sandbox kaçış sınırları; sınırlı çıktı ve kaynak tüketimi. | G03, G04, G08, G10 |
| G12 — Ajan bağdaştırıcıları | İsteğe bağlı sağlayıcı SDK bağdaştırıcıları aynı devredilmiş kimlikleri ve gözden geçirilmiş işlem sözleşmelerini kullanır. Ayrıcalıklı yürütmeden önce günlüklerin, metriklerin, topolojinin ve uyarıların analizini destekleyin. Abonelik/API kimlik doğrulamasını, yönetici belirteçlerini (tokens) devralmadan desteklenen sağlayıcı sözleşmelerinden çözümleyin. | Sunucuda araç, kaynak, zaman ve bütçe bazlı zorunlu denetim; iptal edilen izinler sonraki etkileri durdurur; tam plan onayı; tekrarlanabilir denetim; keyfi terminal atlaması (bypass) yoktur. | G04, G08, G10, G11 |
| G13 — Dosyalar ve terminal | Verimli Netron aktarım akışları, devam ettirilebilir düğümden düğüme kopyalamalar, çakışma/sürüm kontrolleri, sınırlı önizlemeler ve güvenli düzenleme eklerken ikili/çok panelli modeli koruyun. SSH yaşam döngüsü geri bildirimini ve açıkça yetkilendirilmiş oturum kurtarma/yeniden bağlanmayı tamamlayın. | İzin değişiklikleri, iptal, yeniden bağlanma, kısmi aktarım ve eşzamanlı düzenleme ile gerçek düğüm kopyalama/düzenleme; yol/sembolik bağlantı kaçış testleri; oturum sahipliği ve süre dolumu; klavye ve mobil boyut doğrulaması. | G03, G04, G08 |
| G14 — Console ürün tutarlılığı | Gezinme, tablolar, filtreler, menüler, iletişim kutuları, günlükler, topoloji, metrikler, dosyalar ve SSH için tek bir Prism etkileşim modeli uygulayın. Anlık onay, işlem ilerlemesi, yeniden deneme/iptal ve eyleme geçirilebilir hatalar arka uç (backend) durumunu paylaşır. Odağı hapsetmeden klavye komutlarını kapsama alın; keşfedilebilir kısayollar sunun. Başlangıç paketlerini (bundles) yetenek sınırlarına göre küçültün. | Yönetici/operatör/izleyici/özel kapsam için tarayıcı akışları, yalnızca klavye kullanımı, odak geri yükleme, ekran okuyucu etiketleri, dar/geniş görünüm alanları, yeniden bağlanma ve yavaş/başarısız işlemler; ölçülmüş paket ve işleme (rendering) bütçeleri. | G02, G04, G08–G13 |
| G15 — Koordineli kabul | Mühürlü adaylar oluşturun, göç genişletmesini ve geri almayı doğrulayın, mümkün olan yerlerde uygulama sahiplerini değiştirmeden arka ucu etkinleştirin, ardından uygulamaları ve herkese açık arayüzleri doğrulayın. Kalan sınırları tam olarak belirterek eksiksiz paket/API/işletim belgelerini ve sürüm notlarını yayınlayın. | Tam temiz kurulum paketi, web sitesi derlemesi, gerçek CLI ve Console üzerinden rol/SSH/dosya/dağıtım kontrolleri, kararlı uygulama kimlikleri, replikasyon ve alındı mutabakatı, korunan deney yapıtlarının değişmemiş olması. | G00–G14 |

G05, bekleyen aktif çalışma zamanı değişikliği yokken hazırlanabilir. G07, uygulanan her kapıyla birlikte büyür; sona ertelenmez. İlerleme küçük, gözden geçirilebilir commit'ler üzerinden sağlanır. Paket sürümleri yalnızca çalışma zamanları, herkese açık tipleri ve paketlenmiş yapıtları aynı sözleşmeleri geçtikten sonra sürüm adayı (release candidate) olur. SDK uyumluluğu ayrıca, önyükleme (bootstrap) yolu değişmeyen bir geliştirme kurulumu da dahil olmak üzere aynı yerleşik sahip (resident owner) üzerinden bir uygulama yükseltmesi ve geri alması gerektirir. `applicationRuntimeResolution: 1` sahip yeteneğini arka uç sürümünden ayrı olarak kaydedin. Yeni sahip başlatması ve yeni kabuk (fresh-shell) içe aktarmaları bu geçişi doğrulamaz.

## Etkinleştirme ve geri alma sözleşmesi {#activation-and-rollback-contract}

Her etkinleştirme kaydı; mevcut ve aday özetlerini (digests), etkilenen süreçleri, yapılandırma/şema değişikliklerini, kesin komutları, hazırlık son tarihini, kabul yoklamalarını (probes), geri alma tetikleyicisini ve geri alma komutlarını belirtir. Geçişten önce yedek alın ve bir duraklatma istemeden önce geri alma yapıtını doğrulayın. Yalnızca arka uca yönelik bir devri, bir yürütme sahibini değiştirmek veya uygulamaları yeniden başlatmak için izin olarak değerlendirmeyin.

Uyumlu eklemeli (additive) şema değişiklikleri ikili (binary) geri alma sırasında yerinde kalır; yıkıcı şema geri alması ayrı bir veri kurtarma kararı gerektirir. Desteklenen eski ve yeni ikili dosyaları genişletilmiş şemaya karşı doğrulayın. Uzaktan yaşam döngüsü değişikliklerinde, bir düğüm bir etkiyi onaylayamasa bile gözlem ve kurtarmayı erişilebilir tutun.

Sürüm kaydı; hataları, alan hazırlığı beklemeyi ve erişilemeyen kanıtları birbirinden ayırt etmelidir. Yeşil bir süreç göstergesinden başarı ilan etmemeli, eşiğini zayıflatarak bir uyarıyı gizlememeli veya erişilemeyen bir sürecin durduğu sonucunu çıkarmamalıdır. Mevcut deney kimlikleri ve tarihsel boşluklar bozulmadan kalır.

### Bir değişiklik grubunu kullanıma alma {#roll-out-a-group-of-changes}

Yığın (batch) için tek bir temiz kaynak commit seçin ve CI çalıştırmasını bekleyin. Her hedef işletim sistemi, mimari ve Node çalışma zamanı için derleme yapın. Uygulama kimliği ve sağlığıyla birlikte mevcut arka ucu, süreç sahibini ve Console revizyonunu ayrı ayrı kaydedin. Mevcut sahip uygulamaları çalıştırmaya devam ederken bir arka uç devri denetleyiciyi ilerletebilir.

Önce tek bir test düğümünü güncelleyin. Bir sonraki düğüme geçmeden önce kimliği doğrulanmış RPC'yi, ilerleyen replikasyon alındılarını, yeni bir günlük kaydının teslimatını ve temel hatta karşı uygulama sağlığını kontrol edin. Console sunan bir denetleyicide, yayınlanan varlık (asset) sürümünü de doğrulayın ve etkilenen kullanıcı arayüzünü test edin. Yeni bir özellik farklı bir sahip veya Console yeniden başlatması gerektiriyorsa, bu bakım penceresini açmadan önce etkilenen süreçlerini, durdurma ölçütlerini, geri alma yapıtını ve kurtarma bütçesini belgeleyin. Her bileşen ve düğüm için son kabul edilen revizyonu kaydedin.

## Belgelendirme sözleşmesi {#documentation-contract}

Sahip olan katmanın belgelerini kodla birlikte güncelleyin: yürütme için Xec,
veritabanı temel bileşenleri için Kysera, yeniden kullanılabilir entegrasyon için Titan,
operasyonlar ve Console için Omnitron ve alana özgü davranışlar için uygulama depoları.
Önce kısa bir çalışan yol sunun; ardından yapılandırma, arıza/kurtarma semantiği,
izinler ve örnekleri ekleyin. Genel framework belgeleri jenerik örnek projeler kullanır;
özel dağıtım ayrıntıları paketin dışındaki operatör kanıtlarına aittir.

Ayrıntılı mimari [Dayanıklı kontrol düzlemi](./resilient-control-plane.md) belgesinde yer almaktadır.
Bu plan rakip bir mimari değil, teslimat sırası ve kabul kapıları sunar.


## Mevcut uygulama kanıtları {#current-implementation-evidence}

CI, iki bağımsız checkout'tan elde edilen sürüm artefaktlarını karşılaştırır. Omnitron 0.4.51,
kalıcı yürütme kaynağı inceleme ve sonlandırma, korunan sürüm üretimi ve ayrı `@xec-sh/ssh` API'si
için yayınlanmış Xec `^0.13.11` sözleşmelerini kullanır (`scripts/ci/workspace-build.mjs`
ile Turbo görev grafiklerini ve girdi özetlerini doğrulayarak,
`Workspace tests (application-1..3)` ile Omnitron'un test paketini %100 Vitest dosya listesi
kapsamı doğrulaması ve `application-2` üzerinde `application-closure.mjs` provasıyla
üç CI parçasına bölerek, Xec ile paketlenmiş sürüm arşivlerinin içindeki kendi kendine yeten
kaynak haritalarını doğrulayarak, `node test/runtime/storage-bootstrap.js dist "$GITHUB_SHA" --require-journal`
aracılığıyla Node 24 üzerinde `@omnitron-dev/omnitron/storage-bootstrap` ve münhasır kalıcı günlük
kurtarmanın mühürlü kurulum CI kapsamını sağlayarak ve `titan-storage` S3 sayfalandırma
kontrolleriyle kota mutabakatından önce kısmi 200 dışı veya alt sınırlı
`StartAfter`/`Delimiter` listelemelerini reddederek).
Commit edilen lockfile, çözümlenmiş sürümleri ve bütünlüğü kaydeder. Sürüm
hazırlığı, sürümleri değiştirmeden veya derlemeden önce hem bildirimleri hem de kurulu
sürümleri kontrol eder. Kalifikasyon, gerçek arşivleri ve kurulu bağımlılık grafiğini
denetler; önceki bir sürümün makbuzu değiştirilmiş bir adayı kalifiye etmez.
npm teslimat yolu şöyledir:

1. Bu sözleşmeleri sağlayan Xec paketlerini yayınlayın ve doğrulayın.
2. Gerçek kayıt defteri lockfile'ını oluşturun ve dondurulmuş bir Omnitron kurulumunu doğrulayın.
   İzole testlerde kullanılan kaynak takma adları bu kapıyı karşılamaz.
3. Omnitron'un mühürlü arşiv grubunu hazırlayın ve tam npm tüketicilerini doğrulayın.
   Yalnızca kabul, temizlik ve kanonik makbuzlar onaylandıktan sonra yayınlayın.
4. Belge tüketicilerini yayınlanmış Lumen ve Prism sürümlerine karşı kalifiye edin.

Yönetilen bir çalışma zamanını güncellemeden önce, seçilen Node sürümleri üzerinde
bağımsız derleme karşılaştırmasını, CI'yı ve yerel geçiş/geri alma işlemlerini ayrı ayrı tamamlayın.
Kanıtları yalnızca reçetenin doğrulanmış girdi kimliği sözleşmesi aracılığıyla yeniden kullanın,
ardından kurulumun gözden geçirilmiş geçiş ve geri alma planını uygulayın. Kalifikasyon,
npm teslimatıyla paralel olarak yürütülebilir; yayınlama, kalifikasyonun geçtiğini belgelemez.

Bunlar bağımlılık ve kabul gereksinimleridir; seçilen bir adayın yayınlandığına,
çalışma zamanı değişiklikleri için kalifiye edildiğine veya etkin olduğuna dair canlı bir iddia değildir.

Çalışma zamanı ve geliştirme bağımlılıklarını kontrol etmek için `pnpm audit --audit-level low`
komutunu, paketlenmiş arşivlerin içindeki her genel dışa aktarmayı doğrulamak için ise
`pnpm check:packages` komutunu çalıştırın. CI ve sürüm hazırlığı ayrıca gerçek arşivleri bağımsız
bir npm tüketicisine kurar ve üretim bağımlılıklarını denetler: workspace geçersiz kılmaları
yayınlanmış bir tüketiciyi korumaz. KB, test edilmiş çıkarma bağımlılık ağacını standart
npm paketlenmiş bağımlılıkları kullanarak yayınlar. Framework kabulü, hem npm kurulumunda
hem de taşınabilir uygulama grafiği somutlaştırıldıktan sonra dahil edilen her paketin kimliğini,
dosyalarını ve bildirilen bağımlılık kenarlarını denetler. Bildirilmemiş paketler, değiştirilmiş dosyalar,
eksik bağımlılıklar ve arşiv bağlantıları ret nedeni olmaya devam eder.
Her hedefin yine de kendi çalışma zamanı kimliğine, başlatma kanıtına ve dağıtım kaydına ihtiyacı vardır.

G09 ve G14, üretim topolojisi bileşeninin ve yönlendirme worker'ının Chromium kontrolünü
içerir. Playwright Chromium'u kurduktan sonra `pnpm --filter @omnitron/console test:browser`
komutunu çalıştırın. Test düzeneği paylaşılan servisleri 320, 768 ve 1440 CSS pikselde sınar.
Bildirilen tüm bağlantıların oluşturulması, panel ve denetçi sınırlarının sığması ve
işaretçi ya da klavye ile değiştirilen konumların yeniden yükleme sonrasında korunması gerekir.
Çalışan bir kurulumda ayrıca oluşturulan bağlantı sayısını envanterle karşılaştırın ve
kanıtını incelemek için bir bağlantı açın. Bkz. [topoloji kontrolleri](./console.md#topology).

[Sistem görünümü](./console.md#system) için, raporlayan her düğümde yeni bir anlık görüntü okuyun,
ardından bunun ana bilgisayar adını ve daemon PID'sini CLI ve Console'daki denetleyici aracılığıyla
seçilen aynı hedefle karşılaştırın. CI, bir makine kimliğinin kendi ana bilgisayarını
raporlayabildiğini ve üçüncü bir düğüme istek aktarmak için kullanıcıya dönük yöntemi
kullanamadığını denetler.

Daemon'un HTTP kabul testleri genel canlılık ve hazırlık durumlarını, beş ayrıntılı Health RPC'si için kimlik doğrulama hatalarını ve insan ile makine okuma erişimini sınar. Çoğaltma testleri, korumasız bir giden kutusu sunan gerçek bir TCP eşini kullanır ve denetleyicinin bunu reddettiğini doğrular. Yalnızca makine onaylama ve yönetimsel mutabakat için ayrı testler bulunur. WAL kurtarma testleri kayıp onayları, kısmi yanıtları, disk hatalarını ve kapasite tahliyesini içerir.

G05; çalışma alanı keşfi, değişmez arşiv hazırlığı, etiket doğrulaması ve kayıt defteri
mutabakatı için Xec'in sürüm işlemlerini kullanır. CI; izole Git ve npm uç noktalarına karşı
kesintiye uğramış bir yayınlama, devam ettirme, çakışan bir özet, bir RC kanalı ve
ilgisiz bir etiketin provasını yapar. Bkz.
[bakımcı sürüm prosedürü](../community/contributing.md#release-process).

G01 ve G02, yönetilen yığın durdurmaları ve korunan uygulama sürümlerinin kurtarılması için imzalı alıcı kabulü uygular. PostgreSQL
mevcut lideri belirler ve SQLite her alıcının en yüksek epoch değerini saklar.
Devralma testi, uygulama adımından sonra liderliği aktarır ve eski denetleyicinin
alıcıyı yeniden oluştursa bile altyapıyı emekliye ayıramadığını doğrular.
Düğüm protokolü yöntemleri bir makine kimliği gerektirir. Liderlik aktarımı
bir yönetici gerektirir. CLI ve Console düğümü, epoch değerini ve makbuz sonucunu gösterir.
Kurtarma kabulü, ardışık uygulama başlatmaları arasında gerçek bir PostgreSQL kiralamasını aktarır ve
eski denetleyicinin bir sonrakini gönderemediğini denetler. Sahip testleri gerçek süreçleri ve
sürüm kanıtlarını sınar. Filo etkinleştirme ve canlı uçtan uca kabul ayrı kapılardır. Önceki tahsisler
açık sahiplik kanıtı gerektirir. Sağlama, yönlendirme ve durumlu kurtarma
hâlâ işleme özgü çitlemeye ihtiyaç duyar.

G03'ün Xec 0.13 adayı, protokol uygulamasını `@xec-sh/ssh` paketine taşır.
Bu, orijinal MIT atfıyla `ssh2`'den türetilmiş sahip olunan bir çataldır;
yeni icat edilmiş bir SSH protokolü değildir. Paket; kimlik doğrulama,
ana bilgisayar doğrulama, kanallar, SFTP, yönlendirme ve bağlantı kiralamalarının sahibidir. Core,
yürütme uyarlamasına sahiptir ve uzak arızaları ortak sonuç sözleşmesine eşler.
Doğrudan SSH uygulamaları paylaşılan paketi içe aktarır; Omnitron otomasyonu
Core'un adaptörünü, terminal sürücüsü ise `SSHClient` sınıfını kullanır.

Güven ve kimlik doğrulama politikası bağlantı kimliğinin bir parçasını oluşturur. Havuzlanmış
bir bağlantı, yeni bir ödünç alma öncesinde güveni yeniden doğrular; bir güven reddi,
başka bir etkin kiralamayı sessizce sonlandırmadan yeni işi engeller. Sıkı ana bilgisayar denetimi
varsayılandır. Komutlar, yönlendirilen dinleyiciler ve aktarımlar kendi istek sınırlarını
ve iptallerini korur. Bir komut gönderildikten sonra aktarım kaybı sonucunu belirsiz bırakabilir;
iptal, uzak sürecin durduğunun kanıtı değildir ve hiçbir zaman otomatik yeniden oynatmaya
yetki vermez. Etkin tüneller, boşta kalma ve yaşam süresi son tarihleri boyunca kiralamalarını korur.
Serbest bırakma sonrasında normal temizlik devam eder ve temizlik hataları sahip tarafından gözlemlenebilir kalır.

Paketin bağımsız eş ve kurulu artefakt testleri; hatalı biçimlendirilmiş paketleri,
alım penceresi taşmasını, kanal kapanışı sırasındaki arabelleğe alınmış yazmaları,
iç içe ChaCha yazmalarını, SFTP yanıt ve kapatma işlemeyi, kimlik doğrulamayı,
ana bilgisayar anahtarı güvenini ve sınırlı temizliği kapsar. Kaynak testi başarısı
söz konusu kaynak girdiler için bir kanıttır; gelecekteki npm arşivlerinin kabulünü tesis etmez.
G03 ve G06, eksik bir sözleşmeyi sağlayan kardeş kaynak takma adı olmaksızın,
seçilen Core/SSH paket kapanışına karşı aynı testleri ve genel tüketici içe aktarmalarını
gerektirir. Etkinleştirmeden sonra çalışan sürümü kaydedin ve hedef düğümlerde
CLI ve Console aracılığıyla rol, ana bilgisayar anahtarı ve oturum denetimlerini tekrarlayın.
