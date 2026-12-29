---
id: "tr/omnitron/release-readiness"
slug: "/tr/docs/omnitron/release-readiness"
title: "Sürüm hazırlığı"
description: "Kontrol düzlemi, yürütme, güvenlik, Console ve paket entegrasyonları için sıralı uygulama ve kabul planı."
locale: "tr"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "0842e5c70084eb66"
---

# Sürüm hazırlığı {#release-readiness}

Bu sayfa uygulama ve kabul kapılarını tanımlar. Canlı bir sürüm durumu raporu
değildir. Her kapı kod, çekişmeli (adversarial) testler, dokümantasyon ve
paketlenmiş doğrulama gerektirir. Bir kurulumun etkinleştirilmesi kendi gözden
geçirilmiş kaydına ihtiyaç duyar. **Uygulandı**, **doğrulandı** ve
**etkinleştirildi** durumlarını ayrı ayrı takip edin: başarılı bir kaynak testi,
çalışan filonun bir düzeltmeyi aldığını kanıtlamaz. Bu kararlar için adayın
yeterlilik (qualification) alındısını ve her kurulumun durumunu kullanın.

Kapsam, bilinen sürüm engelleyicilerini ve önceden belirlenen ürün
kısıtlamalarını içerir. Bir öğeyi yol haritası özelliği olarak yeniden
adlandırarak sessizce ertelemeyin. Harici bir bağımlılık tamamlanmayı
engelliyorsa, tam bağımlılığı kaydedin ve kabul ölçütleri geçene kadar
yeteneği kullanılamaz veya açıkça kısıtlı olarak tutun.

## Nihai npm yeterliliği {#final-npm-qualification}

Tek bir kaynak commit'ini dondurun ve tam arşiv grubunu hazırlayın. Alındıları
`--status` ile kontrol edin. `--finish` seçeneğini Omnitron kayıt defterindeki
[yetkili yayıncı](../community/contributing.md#release-process) için ayırın.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

Hazırlık aşaması bir kez derler ve paketler, ardından üç bağımsız npm
tüketicisini kontrol etmeden önce arşivleri saklar: minimal çalışma zamanı, tüm
genel paketler bir arada ve tek başına Lumen. Her biri kurulu arşiv kimliklerini
doğrular ve bir denetim (audit) çalıştırır; Lumen tüketicisi ayrıca SSR, MCP ve
tarayıcı davranışını kontrol eder. `release.json` yalnızca kabul ve temizlik
başarılı olduktan sonra yazılır. Reddedilen bir tüketici, aynı üretici ve arşiv
baytlarına karşı kabulü yeniden deneyebilir; değişen girdiler veya hasarlı
arşivler yeniden kullanımı reddeder.

`--status` ve yayımlama işlemleri; kabul edilen arşiv envanterini, kanonik
üretici ve kabul alındılarını, kaynak commit'ini, tarifi (recipe), politikayı ve
bağımlılık kilit dosyasını (lockfile) doğrular. Yayımlama işlemi derlemeleri,
tüketici kontrollerini veya çalışma zamanı ağacı hash hesaplamasını tekrarlamaz.
Yayımlama süreci, kaydedilen üreticiden farklı bir Node sürümü veya ortamı
kullanabilir. Eksik kabul, tamamlanmamış temizlik veya değişen kanıtlar
yayımlamayı engeller.

Çalışma zamanı yeterliliği ayrı bir işlemdir:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Kabul edilen hazırlığı ilk temiz derleme olarak doğrular, ikinci bir bağımsız
derleme gerçekleştirir ve yapılandırılmış Node sürümlerinde CI ile yerel (native)
geçiş/geri alma (rollback) gerektirir. Karşılaştırma, CI ve yerel yeterlilik
eşzamanlı olarak çalışır ve kendi aşama kanıtlarını saklar. Başarısız veya
kullanılamaz bir aşama başarısız veya kullanılamaz olarak kalır; npm kabulü bunun
yerini almaz. Yönetilen çalışma zamanı güncellemeleri bu yeterliliği gerektirir.
Tam çalışma zamanı yeterliliği, npm yayımlaması için bir ön koşul değildir.

Çalışma zamanı kabulü, hedef kurulumun kabul sözleşmesini (admission contract) de
kapsar:

1. Uzak sürüm kabulü, doğrulanan yerleşik sahip (resident owner) protokolünü ve
   ilgili kurulumun kullanacağı tam Node hedefini kullanır. Dondurulmuş bir
   uygulama kendi SDK'sına sahiptir; sahibin Git commit'i ile eşitlik bir
   uyumluluk sözleşmesi değildir. Eksik kimlik, desteklenmeyen sahip protokolü,
   eksik bir kapanış (closure) veya farklı bir hedef teslimatı reddetmelidir. Bkz.
   [sürüm kabulü](./releases.md).
2. Derleyici ve linter kontrolleri üretim kodunu ve tüm test fikstürlerini
   kapsar. Omnitron'un sunucu testleri katı arka uç (backend) seçeneklerini
   devralır; Console testleri ise tarayıcı yapılandırmasını kullanır. Her ikisi
   de normal çalışma alanı tür kontrolüne (typecheck) dahildir.
3. Yerel yeterlilik, aday SDK ile derlenmiş bir uygulamayı önceki yürütme
   sahibi üzerinden teslim eder, özel bağımlılık grafiğini doğrular, doğrulanan
   kurulumu yeniden kullanır ve saklanan uygulamayı geri yükler. Eşleşen bir
   denetleyici sürümü tek başına uygulama uyumluluğunun kanıtı değildir. CLI ve
   Console kabulünü izole fikstürlerden ayrı olarak kaydedin.

Daha önceki bir commit'ten alınan başarılı bir sonucu seçilen commit için kanıt
olarak yeniden kullanmayın. Hazırlık ve yayımlama filoyu etkinleştirmez. Gerekli
herhangi bir canlı duraklatma için önce açık bir geçiş, doğrulama ve geri alma
planı gerekir.

Bir bakımcı (maintainer) SDK dışa aktarımı için, yeniden üretilebilirlik
kapısını kaynak deposundan çalıştırın:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Bu tek başına (standalone) komut, iki bağımsız checkout'ta olağan dondurulmuş
kurulumu ve tam derlemeyi çalıştırır, ardından hem mühürlü çalışma zamanını hem
de normalleştirilmiş her paket arşivini karşılaştırır. Başarılı bir çıktı
`runtime/`, `sdk/framework-manifest.json`, SDK arşivlerini ve
`QUALIFICATION.json` dosyasını içerir. Yeterlilik alındısını tamamlanma
işaretçisi olarak kabul edin; kısmi bir dizin kabul edilmiş bir dışa aktarım
değildir. `--revision` belirtilmezse seçilen commit `HEAD` olur.

[Bakımcı sürüm iş akışı](../community/contributing.md#release-process), kabul
edilen hazırlığı ilk yeniden üretilebilirlik derlemesi olarak yeniden kullanırken,
tek başına komut her ikisini de sıfırdan oluşturur. Doğrulanmış arşivlerden dışa
aktarım yapın. Temiz bir Git durumu, mevcut bir derleme dizinini kanonik
yapmaz: Console yayımlaması, açık sekmelerin kendi parçalarını (chunk)
yüklemeye devam edebilmesi için daha eski hash'lenmiş varlıkları saklar. Sunulan
bu nesiller yeni bir SDK arşivine ait değildir. Mühürlü hazırlık arşivlerini,
çalışan bir checkout'un sonraki bir paketiyle değiştirmeyin.

## Değişmezler {#invariants}

- Bir proje birden fazla ortam/yığına (stack) sahiptir; bir tahsis (allocation),
  projesini, yığınını, iş yükünü, revizyonunu ve düğüm enkarnasyonunu (node
  incarnation) tanımlar. Görünen adlar ve ağ adresleri sahiplik tesis etmez.
- Kysera veritabanı temel bileşenlerine ve geçiş (migration) mekanizmasına
  sahiptir; Titan yeniden kullanılabilir yaşam döngüsü, politika, sözleşmeler ve
  entegrasyon sağlar; Omnitron altyapı niyetine ve operasyonlarına sahiptir. Xec
  yürütme ve SSH'ye; Prism ise yeniden kullanılabilir etkileşime sahiptir.
- CLI, Console ve ajanlar aynı sunucu sözleşmelerini, izinleri, işlem günlüğünü
  ve tanılama nedenlerini kullanır. Bir işlemin güvenli olup olmadığına asla
  istemciler karar vermez.
- Her mutasyon, güncel yetkiye ve tam kaynaklara göre kabul edilir. Bir zaman
  aşımı (timeout), mutabakat sağlanana kadar bilinmeyen bir sonuç anlamına
  gelir; başarı ya da yeniden oynatma (replay) izni değildir.
- Çalışan uygulamalar, sabitlenmiş deneyler, veriler ve geçmiş kanıtlar
  geliştirme ve arka uç yükseltmelerinden sağ çıkar. Süreç-sahibi değişimi,
  gözden geçirilmiş bir duraklatma ve geri alma planı gerektirir. Kaynak
  derlemeleri izole çıktılar kullanır.
- İsteğe bağlı özellikler bağımsız olarak içe aktarılabilir (importable) kalır.
  Temel bir daemon, bir ajan SDK'sı, tarayıcı düzenleyicisi, bulut hesabı veya
  mutabakat (consensus) servisi gerektirmez.

## Sıralı teslimat kapıları {#ordered-delivery-gates}

| Kapı | Uygulama ve mimari sınır | Kabul kanıtı | Bağımlılıklar |
| --- | --- | --- | --- |
| G00 — Temel durum | Kaynak revizyonlarının, etkin yapıtların, sahiplerin, uygulama PID'lerinin/başlangıç zamanlarının, veritabanı şemasının, replikasyon alındılarının ve sabitlenmiş deney ortamının envanterini çıkarın. Tekrarlanabilir, izole bir test ortamı ve hata fikstürleri oluşturun. | Öncesi/sonrası envanteri, değişmez geri alma yapıtları, geliştirme sırasında canlı bağımlılık değişimi yapılmaması. | — |
| G01 — Küme yetkisi | Anonim seçim yetkisini kaldırın; makine kimliğini izin verilen işlemlere bağlayın. Uçucu liderlik varsayımlarını kalıcı koordinasyon, açık hata semantiği ve çitleme (fencing) ile değiştirin. Ön tanımlı yönetici kimlik bilgileriyle güvensiz ağ yayınını reddedin. Kümenin tam olarak hangi veritabanı/koordinasyon erişilebilirliğine ihtiyaç duyduğunu belirtin. | Sahte kimlik, tekrar oynatma, bayat dönem (stale epoch), yeniden başlatma, eşzamanlı denetleyiciler, ağ bölünmesi, kayıp veritabanı ve gecikmeli yanıt testleri. Belirsiz yetki durumunda hiçbir liderlik veya etki kabul edilmez. | G00 |
| G02 — Yığın yaşam döngüsü | Tam proje/yığın/tahsis sahipliği, serileştirme ve kalıcı işlem kimliği ile düğüm onaylı durdurma. Kısmi hata durumunda uzak gözlemi ve altyapıyı koruyun. Başka bir yığını durdurmadan yeniden denemeleri, kayıp yanıtları, erişilemeyen düğümleri ve eski dağıtım kimliklerini yönetin. | Bir düğümün erişilemediği çoklu düğüm testleri, durdurma hatası, bayat örnek (incarnation), denetleyici yeniden başlatması ve tekrarlanan istek. CLI/Console durduruldu, kısmi ve bilinmeyen sonuçlar konusunda mutabık kalır. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh`, `ssh2`'den türetilen gözden geçirilmiş protokol uygulamasının, MIT atfının, istemci sözleşmelerinin, SFTP'nin ve bağlantı kiralarının sahibidir. Xec Core bu paketi komut yürütmeye uyarlar; uygulamalar başka bir SSH istemcisi veya protokol politikası eklemez. Üst akım (upstream) kusurlarını ve sahiplenilen çatalı denetleyin; güven, akış, PTY/yeniden boyutlandırma, yönlendirme, iptal ve son teslim sürelerini doğrulayın. Genel türler ve protokol aynı arşivlerden kurulmalı ve çalışmalıdır. | Bağımsız OpenSSH birlikte çalışabilirlik fikstürleri; parola/anahtar/ajan kimlik doğrulaması; ana bilgisayar anahtarı uyuşmazlığı; Unicode/ikili aktarım; paralel kanallar; geri basınç (backpressure); kesintiye uğrayan aktarım; tünel sonlandırma; sızdırılmış işlem, tanımlayıcı veya gizli bilgi olmaması. Bağımlılık sınırı denetimleri doğrudan içe aktarmaları geçişli kilit girdilerinden ayırır. İlgili üst akım hata bildirimlerini yeniden üretin ve azaltımları kaydedin. | G00; filo etkinleştirilmeden önce G02 |
| G04 — Paylaşılan erişim politikası | Paylaşılan politika katmanında kaynak kapsamlı izinleri, özel rolleri, açık reddetmeyi (explicit deny), yetki devri tavanlarını, oturum iptalini ve hesap askıya almayı tamamlayın. İnsan, servis ve ajan kimliklerini ayırın; ayrıcalıklı makine kimlik bilgileri kullanıcı yetki devrine dönüşemez. MFA/SSO'yu test edilmiş kayıt ve kurtarma süreçleriyle isteğe bağlı kimlik bağdaştırıcıları olarak tasarlayın. | HTTP, Netron, CLI ve Console üzerinden aynı izin/ret matrisi; projeler arası izolasyon; canlı iptal; yetki yükseltme ve bayat oturum testleri; uygulama entegrasyon testleri. | G01 |
| G05 — Sürüm işlemi | Yayınlanabilir tüm çalışma alanlarını keşfedin; dışa aktarımları ve bağımlılık sıralamasını doğrulayın. Deneme çalıştırmasını (dry-run) salt okunur, ön sürüm etiketlerini doğru, git değişikliklerini kapsamlı, etiket gönderimini kesin ve kısmi yayını yayınlanmış sürümlerin üzerine yazmadan devam ettirilebilir hale getirin. Eksik yayın giriş noktalarını onarın. | Kesintiye uğrayan yayın, mevcut sürüm, sapmış etiket, kirli ağaç, yeniden çalıştırma ve ön sürümü kapsayan korumalı alan (sandbox) kayıt defteri ve git uzak depoları; paket envanterinde eksiklik yoktur. Yayınlama ayrı bir operatör eylemi olarak kalır. | G00 |
| G06 — Kayıt defteri entegrasyonu | Doğrulanmış Xec/Kysera yapıtlarını yayınlayın, Omnitron ve uygulama bildirimlerinde kayıt defteri sürümlerini tüketin ve sürüm zamanı kardeş yolları/tedarikçi geçersiz kılmalarını kaldırın. Kasıtlı geliştirme çalışma alanlarını açık bir mod olarak koruyun. Göçleri (migrations) Omnitron'un cephesi (facade) üzerinden erişilebilir tutun. | Kardeş depolar erişilemezken tarball'lardan temiz kurulum/derleme/test; bildirimler ve kilit dosyaları uyumludur; her uygulama için çalışma zamanı kapanışı ve göç denetimleri. | G03, G04, G05 |
| G07 — Zorunlu kalite kapıları | Hataları gizleyen lint/tür hatalarını, eski fikstürleri ve test komutlarını onarın. CI'da lint, derleyici, anlamlı birim/entegrasyon/güvenlik testleri, paket dışa aktarımları, dokümantasyon ve temiz kurulum denetimlerini zorunlu kılın. Servis fikstürlerini izole edin ve temizlik sırasında orijinal hatayı koruyun. | Başarısız testler CI'ı başarısız kılar; erişilemeyen zorunlu fikstürler açıkça hata verir; desteklenen Node/platform matrisi geçer; web sitesi bağlantı/içerik denetimleriyle derlenir. | G01–G06; sonraki her kapı için genişletilir |
| G08 — Kalıcı tanılama | Günlük/metrik/denetim onaylarını, sınırlı kuyrukları, hata sinyallemesini ve sorgu bütçelerini tamamlayın. Kesin zaman damgalarını/çok satırlı sınırları, tekilleştirme kimliklerini ve açık tarihsel boşlukları koruyun. Devam ettirilebilir imleçler ve kalıcı teslimat, yeniden deneme ve ölü mektup (dead-letter) görünürlüğü sunan bir Titan bildirim bağdaştırıcısı ekleyin. | Çökme/zaman aşımı/tekrar oynatma/yük testleri, kaynaktan veritabanına mutabakat, sınırlı bellek/depolama davranışı, CLI/Console'da özdeş tanılama kodları. Hassas etkiler kalıcı denetim kanıtına sahiptir veya reddedilir. | G01, G02, G04 |
| G09 — Kanonik topoloji | Docker/yalın donanım (bare-metal)/çoklu düğüm ve izole projeler arası servis sözleşmeleri dahil olmak üzere ortam, tahsis, kaynak bağlama ve yönlendirme modellerini tamamlayın. Mevcut topoloji düzenleyicisini ve okuma modelini genişletin; paralel bir proje kayıt defteri oluşturmayın. | Çift yönlü taşınabilir yapılandırma; belirsizliğe yer bırakmayan sahiplik; beyan edilen ve gözlemlenen kanıtlardan bağımlılık kenarları; bayat/eksik kanıtların ayırt edilmesi; dar ve geniş ekran boyutlarında erişilebilir düzenleyici. | G02, G04, G08 |
| G10 — Kalıcı işlemler ve kurtarma | Dağıtım, göç, değiştirme ve ölçeklendirme için tek bir kalıcı plan/kabul/yürütme/doğrulama yaşam döngüsünü yeniden kullanın. Düğüm örneği (node-incarnation) çitlemesi, kapasite rezervasyonları, hata alanları, yedek havuzlar, hazırlık bütçeleri ve telafi ekleyin. Durumlu kurtarma, sağlayıcıya özgü bir veri ve çitleme sözleşmesi gerektirir. | Her geçişte denetleyici çökmesi; yinelenen teslimat; düğüm kaybı; tükenen kapasite; bayat sahip; güvenli durumsuz değiştirme; sağlayıcıya özgü durumlu kurtarma ve geri alma tatbikatları. Körlemesine tekrar oynatma veya otomatik veri yük devretme yoktur. | G01, G02, G08, G09 |
| G11 — Xec otomasyonu | Değişmez yürütülebilir revizyonları ve girdileri depolayın, doğrulama/ilerleme/çıktıyı yüzeye çıkarın ve kalıcı zamanlama/webhook kabulü ekleyin. Yeniden başlatılabilir işi mutabakat gerektiren etkilerden ayırın. Güvenilmeyen yürütme, kaynak ve gizli bilgi bütçelerine sahip gerçek bir izolasyon sınırı kullanır. | CLI/Console eşitliği; yapıt kurcalama reddi; iptal/yeniden başlatma davranışı; tetikleyici tekilleştirme; korumalı alandan kaçış sınırları; sınırlı çıktı ve kaynak tüketimi. | G03, G04, G08, G10 |
| G12 — Ajan bağdaştırıcıları | İsteğe bağlı sağlayıcı SDK bağdaştırıcıları aynı devredilmiş kimlikleri ve gözden geçirilmiş işlem sözleşmelerini kullanır. Ayrıcalıklı yürütmeden önce günlüklerin, metriklerin, topolojinin ve uyarıların analizini destekleyin. Yönetici belirteçlerini (token) devralmadan abonelik/API kimlik doğrulamasını desteklenen sağlayıcı sözleşmelerinden çözümleyin. | Sunucuda araç, kaynak, zaman ve bütçe bazlı zorunlu uygulama; iptal edilen izinler sonraki etkileri durdurur; kesin plan onayı; tekrarlanabilir denetim; keyfi terminal atlaması yoktur. | G04, G08, G10, G11 |
| G13 — Dosyalar ve terminal | Verimli Netron aktarım akışları, devam ettirilebilir düğümden düğüme kopyalar, çakışma/sürüm denetimleri, sınırlı önizlemeler ve güvenli düzenleme eklerken ikili/çoklu panel modelini koruyun. SSH yaşam döngüsü geri bildirimini ve açıkça yetkilendirilmiş oturum kurtarma/yeniden bağlanmayı tamamlayın. | İzin değişiklikleri, iptal, yeniden bağlanma, kısmi aktarım ve eşzamanlı düzenleme ile gerçek düğüm kopyalama/düzenleme; yol/sembolik bağ kaçış testleri; oturum sahipliği ve süre dolumu; klavye ve mobil boyut doğrulaması. | G03, G04, G08 |
| G14 — Console ürün tutarlılığı | Gezinme, tablolar, filtreler, menüler, iletişim kutuları, günlükler, topoloji, metrikler, dosyalar ve SSH için tek bir Prism etkileşim modeli uygulayın. Anlık onay, işlem ilerlemesi, yeniden deneme/iptal ve eyleme dönüştürülebilir hatalar arka uç durumunu paylaşır. Odağı hapsetmeden klavye komutlarını kapsama alın; keşfedilebilir kısayollar sunun. Başlangıç paketlerini yetenek sınırlarına göre küçültün. | Yönetici/operatör/izleyici/özel kapsam için tarayıcı akışları, yalnızca klavye kullanımı, odak geri yükleme, ekran okuyucu etiketleri, dar/geniş görünüm alanları, yeniden bağlanma ve yavaş/başarısız işlemler; ölçülen paket ve işleme bütçeleri. | G02, G04, G08–G13 |
| G15 — Koordineli kabul | Mühürlü adaylar oluşturun, göç genişletme ve geri almayı doğrulayın, mümkün olduğunda uygulama sahiplerini değiştirmeden arka ucu etkinleştirin, ardından uygulamaları ve genel arayüzleri doğrulayın. Kalan sınırların tam olarak belirtildiği eksiksiz paket/API/operasyon dokümanlarını ve sürüm notlarını yayınlayın. | Tam temiz kurulum paketi, web sitesi derlemesi, gerçek CLI ve Console üzerinden rol/SSH/dosya/dağıtım denetimleri, kararlı uygulama kimlikleri, replikasyon ve alındı mutabakatı, korunan deney yapıtlarının değişmemesi. | G00–G14 |

G05, bekleyen etkin bir çalışma zamanı değişikliği yokken hazırlanabilir. G07, uygulanan
her kapıyla birlikte büyür; sona ertelenmez. İlerleme küçük, gözden geçirilebilir
commit'ler üzerinden sağlanır. Paket sürümleri yalnızca çalışma zamanı, genel türler
ve paketlenmiş yapıtları aynı sözleşmeleri geçtikten sonra sürüm adayı olur. SDK
uyumluluğu ayrıca önyükleme yolu değişmeden kalan bir geliştirme kurulumu dahil
olmak üzere aynı yerleşik sahip üzerinden bir uygulama yükseltmesi ve geri alması
gerektirir. Sahip yeteneği `applicationRuntimeResolution: 1` değerini arka uç
sürümünden ayrı olarak kaydedin. Yeni sahip başlatma ve yeni kabuk (fresh-shell)
içe aktarmaları bu geçişi nitelendirmez.

## Etkinleştirme ve geri alma sözleşmesi {#activation-and-rollback-contract}

Her etkinleştirme kaydı mevcut ve aday özetleri (digest), etkilenen işlemleri,
yapılandırma/şema değişikliklerini, kesin komutları, hazırlık son teslim süresini,
kabul yoklamalarını, geri alma tetikleyicisini ve geri alma komutlarını adlandırır.
Geçişten önce yedekleri alın ve duraklama istemeden önce geri alma yapıtını
doğrulayın. Yalnızca arka uç devrini (handoff) bir yürütme sahibini değiştirmek
veya uygulamaları yeniden başlatmak için izin olarak değerlendirmeyin.

Uyumlu eklemeli şema değişiklikleri ikili geri alma sırasında yerinde kalır; yıkıcı
şema geri alması ayrı bir veri kurtarma kararı gerektirir. Desteklenen eski ve
yeni ikili dosyaları genişletilmiş şemaya karşı doğrulayın. Uzak yaşam döngüsü
değişikliklerinde, bir düğüm bir etkiyi onaylayamasa bile gözlem ve kurtarmayı
erişilebilir tutun.

Sürüm kaydı; hataları, alan hazırlığı beklemeyi ve erişilemeyen kanıtları
birbirinden ayırmalıdır. Yeşil bir işlem göstergesinden yola çıkarak başarı ilan
etmemeli, eşiğini zayıflatarak bir uyarıyı gizlememeli veya erişilemeyen bir
işlemin durduğunu varsaymamalıdır. Mevcut deney kimlikleri ve tarihsel boşluklar
bozulmadan kalır.

### Bir değişiklik grubunu devreye alma {#roll-out-a-group-of-changes}

Toplu iş için temiz bir kaynak commit seçin ve CI çalışmasını bekleyin. Her hedef
işletim sistemi, mimari ve Node çalışma zamanı için derleme yapın. Mevcut arka ucu,
işlem sahibini ve Console revizyonunu uygulama kimliği ve sağlığıyla birlikte
ayrı ayrı kaydedin. Mevcut sahip uygulamaları çalıştırmaya devam ederken bir arka
uç devri denetleyiciyi ilerletebilir.

Önce bir test düğümünü güncelleyin. Bir sonraki düğüme geçmeden önce kimliği
doğrulanmış RPC'yi, ilerleyen replikasyon onaylarını, yeni bir günlük kaydının
teslimatını ve temel duruma göre uygulama sağlığını denetleyin. Console sunan bir
denetleyicide yayınlanan varlık sürümünü de doğrulayın ve etkilenen kullanıcı
arayüzünü test edin. Yeni bir özellik farklı bir sahip veya Console yeniden
başlatması gerektiriyorsa, bu pencereyi açmadan önce etkilenen işlemleri, durdurma
ölçütlerini, geri alma yapıtını ve kurtarma bütçesini belgeleyin. Her bileşen ve
düğüm için kabul edilen son revizyonu kaydedin.

## Dokümantasyon sözleşmesi {#documentation-contract}

Sahip olan katmanın dokümantasyonunu kodla birlikte güncelleyin: yürütme için Xec,
Kysera veritabanı temel bileşenleri için, Titan yeniden kullanılabilir entegrasyon için,
Omnitron operasyonlar ve Console için ve uygulama depoları alana özgü davranışlar için.
Önce kısa bir çalışma yolu sunun; ardından yapılandırma, hata/kurtarma semantiği,
izinler ve örnekleri ekleyin. Herkese açık framework dokümantasyonu genel örnek
projeler kullanır; özel dağıtım ayrıntıları paketin dışındaki operatör kanıtlarına aittir.

Ayrıntılı mimari [Dayanıklı kontrol düzlemi](./resilient-control-plane.md) belgesinde yer almaya devam etmektedir.
Bu plan alternatif bir mimari değil, teslimat sırasını ve kabul kapılarını sağlar.


## Güncel uygulama kanıtları {#current-implementation-evidence}

CI, iki bağımsız checkout'tan gelen sürüm yapıtlarını karşılaştırır. Omnitron 0.4.43,
dayanıklı yürütme kaynağı incelemesi ve sonlandırması, elde tutulan sürüm üretimi
ve ayrı `@xec-sh/ssh` API'si için yayımlanmış Xec `^0.13.10` sözleşmelerini kullanır.
Commit edilmiş kilit dosyası (lockfile), çözümlenen sürümleri ve bütünlüğü kaydeder. Sürüm
hazırlığı, sürümleri değiştirmeden veya derleme yapmadan önce hem bildirimleri hem de kurulu
sürümleri kontrol eder. Yeterlilik doğrulaması gerçek arşivleri ve kurulu bağımlılık
grafiğini kontrol eder; önceki bir sürümün alındısı değiştirilmiş bir adayı
doğrulamaz. npm teslimat yolu şöyledir:

1. Bu sözleşmeleri sağlayan Xec paketlerini yayımlayın ve doğrulayın.
2. Gerçek kayıt defteri (registry) kilit dosyasını oluşturun ve dondurulmuş (frozen) bir Omnitron kurulumunu doğrulayın.
   İzole testlerde kullanılan kaynak takma adları (alias) bu kapıyı karşılamaz.
3. Omnitron'un mühürlü arşiv grubunu hazırlayın ve tam npm tüketicilerini doğrulayın.
   Yalnızca kabul, temizlik ve kanonik alındılar onaylandıktan sonra yayımlayın.
4. Dokümantasyon tüketicilerini yayımlanmış Lumen ve Prism sürümlerine göre doğrulayın.

Yönetilen bir çalışma zamanını güncellemeden önce, seçilen Node sürümlerinde
bağımsız derleme karşılaştırmasını, CI'ı ve yerel geçiş/geri alma işlemlerini ayrı ayrı tamamlayın.
Kanıtları yalnızca tarifin doğrulanmış girdi-kimlik sözleşmesi üzerinden yeniden kullanın,
ardından kurulumun gözden geçirilmiş geçiş ve geri alma planını uygulayın. Yeterlilik doğrulaması
npm teslimatıyla paralel yürütülebilir; yayımlama, doğrulamanın geçtiğini onaylamaz.

Bunlar bağımlılık ve kabul gereksinimleridir; seçilen bir adayın yayımlandığına,
çalışma zamanı değişiklikleri için doğrulandığına veya etkin olduğuna dair canlı bir iddia değildir.

Çalışma zamanı ve geliştirme bağımlılıklarını kontrol etmek için `pnpm audit --audit-level low` komutunu,
paketlenmiş arşivler içindeki her açık dışa aktarımı (export) doğrulamak için ise `pnpm check:packages` komutunu çalıştırın.
CI ve sürüm hazırlığı ayrıca gerçek arşivleri bağımsız bir npm tüketicisine kurar
ve üretim bağımlılıklarını denetler: çalışma alanı (workspace) geçersiz kılmaları
yayımlanmış bir tüketiciyi korumaz. KB, test edilmiş çıkarma bağımlılık ağacını standart
npm paketlenmiş bağımlılıkları (bundled dependencies) kullanarak yayımlar. Framework kabulü,
hem npm kurulumunda hem de taşınabilir uygulama grafiği somutlaştırıldıktan sonra dahil edilen her paketin kimliğini,
dosyalarını ve bildirilen bağımlılık kenarlarını kontrol eder. Bildirilmemiş paketler, değiştirilmiş dosyalar,
eksik bağımlılıklar ve arşiv bağlantıları reddedilmeye devam eder.
Her hedefin hâlâ kendi çalışma zamanı kimliğine, başlatma kanıtına ve yaygınlaştırma (rollout) kaydına ihtiyacı vardır.

G09 ve G14, üretim topolojisi bileşeninin ve yönlendirme worker'ının bir Chromium
kontrolünü içerir. Playwright Chromium'u kurduktan sonra `pnpm --filter @omnitron/console test:browser`
komutunu çalıştırın. Test düzeneği (fixture), paylaşılan hizmetleri 320, 768 ve 1440 CSS
piksel genişliklerinde dener. Bildirilen tüm bağlantılar işlenmeli (render), panel ve denetçi sınırları
sığmalı ve işaretçi veya klavye ile değiştirilen konumlar yeniden yükleme sonrasında da korunmalıdır.
Çalışan bir kurulumda, işlenen bağlantı sayısını envanterle de karşılaştırın ve kanıtını incelemek
için bir bağlantı açın. Bkz. [topoloji kontrolleri](./console.md#topology).

[Sistem görünümü](./console.md#system) için, raporlayan her düğümde yeni bir anlık görüntü
okuyun, ardından ana bilgisayar adını ve daemon PID'sini CLI ve Console'da denetleyici
üzerinden seçilen aynı hedefle karşılaştırın. CI, bir makine kimliğinin kendi ana bilgisayarını
raporlayabildiğini ve üçüncü bir düğüme istek aktarmak için kullanıcıya yönelik yöntemi kullanamadığını kontrol eder.

Daemon'ın HTTP kabul testleri genel canlılık (liveness) ve hazırlık (readiness) kontrollerini, beş ayrıntılı Health RPC'si için kimlik doğrulama hatalarını ve insan ile makine okuma erişimini sınar. Çoğaltma (replication) testleri, korumasız bir giden kutusu (outbox) sunan gerçek bir TCP eşini kullanır ve denetleyicinin bunu reddettiğini doğrular. Yalnızca makine onayları ve yönetimsel mutabakat için ayrı testler vardır. WAL kurtarma testleri kayıp onayları, kısmi yanıtları, disk hatalarını ve kapasite tahliyesini (eviction) içerir.

G05; çalışma alanı keşfi, değişmez arşiv hazırlama, etiket doğrulama ve kayıt defteri
mutabakatı için Xec'in sürüm operasyonlarını kullanır. CI; izole Git ve npm uç noktalarına karşı
kesintiye uğramış bir yayımlamayı, devam ettirmeyi, çakışan bir özeti (digest), bir RC kanalını
ve ilgisiz bir etiketi prova eder. Bkz.
[bakımcı sürüm prosedürü](../community/contributing.md#release-process).

G01 ve G02, yönetilen yığın (stack) durdurmaları ve elde tutulan uygulama sürümlerinin kurtarılması için imzalı alıcı kabulünü uygular. PostgreSQL
geçerli lideri tanımlar ve SQLite her alıcının en yüksek epoch değerini saklar.
Devralma testi, uygulama adımından sonra liderliği devreder ve alıcıyı yeniden oluştursa bile
eski denetleyicinin altyapıyı kullanımdan kaldıramadığını doğrular. Düğüm protokolü yöntemleri
bir makine kimliği gerektirir. Liderlik devri bir yönetici gerektirir. CLI ve Console; düğümü,
epoch'u ve alındı sonucunu gösterir. Kurtarma kabulü, ardışık uygulama başlatmaları arasında
gerçek bir PostgreSQL kiralamasını (lease) devreder ve eski denetleyicinin bir sonrakini gönderemediğini
kontrol eder. Sahip testleri gerçek süreçleri ve sürüm kanıtlarını sınar. Filo etkinleştirmesi ve
canlı uçtan uca kabul ayrı kapılardır. Önceki tahsisler açık sahiplik kanıtı gerektirir.
Sağlama (provisioning), yönlendirme ve durum bilgili (stateful) kurtarma hâlâ operasyona özgü çitleme (fencing) gerektirir.

G03'ün Xec 0.13 adayı, protokol uygulamasını `@xec-sh/ssh` içine taşır.
Bu, orijinal MIT atfıyla `ssh2` paketinden türetilmiş, sahiplenilen bir çataldır (fork);
yeni icat edilmiş bir SSH protokolü değildir. Paket; kimlik doğrulama,
ana bilgisayar doğrulaması, kanallar, SFTP, yönlendirme ve bağlantı kiralamalarının sahibidir.
Core ise yürütme uyarlamasının sahibidir ve uzak hataları ortak sonuç sözleşmesine eşler.
Doğrudan SSH uygulamaları paylaşılan paketi içe aktarır; Omnitron otomasyonu
Core'un bağdaştırıcısını (adapter), terminal sürücüsü ise `SSHClient` sınıfını kullanır.

Güven ve kimlik doğrulama politikası, bağlantı kimliğinin bir parçasını oluşturur. Havuzdaki
bir bağlantı, yeni bir ödünç alma (borrow) işleminden önce güveni yeniden doğrular; bir güven reddi,
başka bir etkin kiralamayı sessizce sonlandırmadan yeni işi engeller. Sıkı ana bilgisayar kontrolü
varsayılandır. Komutlar, yönlendirilen dinleyiciler ve aktarımlar kendi istek sınırlarını ve iptallerini korur.
Bir komut gönderildikten sonra aktarım (transport) kaybı sonucunu belirsiz bırakabilir; iptal, uzak sürecin
durduğunun kanıtı değildir ve asla otomatik yeniden oynatma (replay) yetkisi vermez. Etkin tüneller,
boşta kalma ve yaşam süresi son tarihleri boyunca kiralamalarını korur. Serbest bırakıldıktan sonra
normal temizlik devam eder ve temizlik hataları sahip tarafından gözlemlenebilir kalır.

Paketin bağımsız eş ve kurulu yapıt testleri; bozuk paketleri, alma penceresi taşmasını,
kanal kapanışı sırasında arabelleğe alınmış yazmaları, iç içe ChaCha yazmalarını, SFTP yanıt ve
kapatma işlemeyi, kimlik doğrulamayı, ana bilgisayar anahtarı güvenini ve sınırlı temizliği kapsar.
Kaynak test başarısı bu kaynak girdiler için bir kanıttır; gelecekteki npm arşivlerinin kabulünü sağlamaz.
G03 ve G06, eksik bir sözleşmeyi sağlayan kardeş kaynak takma adı olmadan, seçilen Core/SSH paket
kapanışına karşı aynı testleri ve açık tüketici içe aktarımlarını gerektirir. Etkinleştirmeden sonra
çalışan sürümü kaydedin ve hedef düğümlerde CLI ile Console üzerinden rol, ana bilgisayar anahtarı
ve oturum kontrollerini tekrarlayın.
