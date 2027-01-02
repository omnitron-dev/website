---
id: "tr/omnitron/release-readiness"
slug: "/tr/docs/omnitron/release-readiness"
title: "Sürüm hazırlığı"
description: "Kontrol düzlemi, yürütme, güvenlik, Console ve paket entegrasyonları için sıralı uygulama ve kabul planı."
locale: "tr"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "27e53cd9bdc8cea6"
---

# Sürüm hazırlığı {#release-readiness}

Bu sayfa uygulama ve kabul kapılarını tanımlar. Canlı bir sürüm durum raporu değildir.
Her kapı kod, çekişmeli (adversarial) testler, dokümantasyon ve paketlenmiş
doğrulama gerektirir. Bir kurulumun etkinleştirilmesi kendi gözden geçirilmiş kaydını
gerektirir. **Uygulandı**, **doğrulandı** ve **etkinleştirildi** durumlarını ayrı
ayrı takip edin: geçen bir kaynak testi, çalışan filonun bir düzeltmeyi aldığını
kanıtlamaz. Bu kararlar için adayın yeterlilik makbuzunu ve her kurulumun durumunu
kullanın.

Kapsam, bilinen sürüm engelleyicilerini ve daha önce belirlenen ürün kısıtlamalarını
içerir. Bir maddeyi yol haritası özelliği olarak yeniden adlandırarak sessizce
ertelemeyin. Dışsal bir bağımlılık tamamlanmayı engelliyorsa, tam bağımlılığı
kaydedin ve kabul kriterleri geçene kadar bu yeteneği kullanılamaz veya açıkça
kısıtlı durumda tutun.

## Nihai npm yeterliliği {#final-npm-qualification}

Tek bir kaynak commit'ini dondurun ve tam arşiv paketini hazırlayın. Makbuzları `--status` ile kontrol edin. `--finish` seçeneğini Omnitron kayıt defterindeki [yetkili yayıncı](../community/contributing.md#release-process) için ayırın.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Büyük GitHub Actions sürüm yapıtları (`github.com` üzerinde `8–160 MiB`), Linux
yeterliliği sırasında tek bir sınırlı yerel ZIP GET isteği üzerinden akar; yalnızca
baytlar ulaşmadan GET başarısız olursa en fazla `6` eşzamanlı çalışan (`300 s`
istek başına zaman aşımı) arasında `1 MiB` bayt aralıklarına geri düşer. Doğrulanan
aralıklar bellekte tutulur, geçici `GET failed` hatalarında yeniden denemeler arasında
eşzamanlılık `2`'ye kadar yarıya indirilir ve tek bir sıkışmış aralık, doğrulanmış
indirmeleri tekrarlamadan iki alt aralıkta tamamlanır. Başarısız bir aktarım sonrasında
özel ve doğrulanmış bir ZIP'i yeniden kullanmak için `xec update fetch` veya
`xec host-operator` komutuna `--native-archive <file>` parametresini geçirin (çalıştırma
kimliği ve SHA-256 bağımsız olarak yeniden kontrol edilir). Başarısız CI işleri
arşiv hazırlığı sırasında açıkça raporlanır ve alıcı, `0700` hazırlama alanında
`0600` dosyalarını yazmadan önce tam ZIP SHA-256 değerini ve tam planlanmış dosya
izin listesini doğrular.

Hazırlık süreci bir kez derleyip paketler, ardından üç bağımsız npm tüketicisini
kontrol etmeden önce arşivleri saklar: minimal çalışma zamanı, tüm herkese açık
paketler bir arada ve tek başına Lumen. Her biri kurulu arşiv kimliklerini doğrular
ve bir denetim çalıştırır; Lumen tüketicisi ayrıca SSR, MCP ve tarayıcı davranışını
da kontrol eder. `release.json` yalnızca kabul ve temizlik başarılı olduktan sonra
yazılır. Reddedilen bir tüketici, aynı üretici ve arşiv baytlarına karşı kabulü
yeniden deneyebilir; değişen girdiler veya hasarlı arşivler yeniden kullanımı reddeder.

`--status` ve yayınlama işlemi, kabul edilen arşiv envanterini, kanonik üretici ve
kabul makbuzlarını, kaynak commit'ini, tarifi, politikayı ve bağımlılık kilit
dosyasını doğrular. Yayınlama işlemi derlemeleri, tüketici kontrollerini veya
çalışma zamanı ağacı karma hesaplamasını tekrarlamaz. Yayınlama süreci, kayıtlı
üreticiden farklı bir Node sürümü veya ortamı kullanabilir. Eksik kabul,
tamamlanmamış temizlik veya değişmiş kanıtlar yayınlamayı engeller.

Çalışma zamanı yeterliliği ayrı bir işlemdir:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Kabul edilen hazırlığı ilk temiz derleme olarak doğrular, ikinci bir bağımsız
derleme gerçekleştirir ve yapılandırılmış Node sürümlerinde CI ile birlikte yerel
geçiş/geri alma gerektirir. Karşılaştırma, CI ve yerel yeterlilik eşzamanlı olarak
çalışır ve kendi aşama kanıtlarını saklar. Başarısız veya kullanılamaz bir aşama
başarısız veya kullanılamaz olarak kalır; npm kabulü bunun yerini almaz. Yönetilen
çalışma zamanı güncellemeleri bu yeterliliği gerektirir. Tam çalışma zamanı yeterliliği
npm yayını için bir ön koşul değildir.

Çalışma zamanı kabulü, hedef kurulumun kabul sözleşmesini de kapsar:

1. Uzak sürüm kabulü, doğrulanmış yerleşik sahip protokolünü ve o kurulumun
   kullanacağı tam Node hedefini kullanır. Dondurulmuş bir uygulama kendi SDK'sının
   sahibidir; sahibin Git commit'i ile eşitlik bir uyumluluk sözleşmesi değildir.
   Eksik kimlik, desteklenmeyen sahip protokolü, eksik bir kapanış (closure) veya
   farklı bir hedef teslimatı reddetmelidir. Bkz. [sürüm kabulü](./releases.md).
2. Derleyici ve linter kontrolleri üretim kodunu ve tüm test fikstürlerini kapsar.
   Omnitron sunucu testleri katı arka uç seçeneklerini devralır; Console testleri
   ise kendi tarayıcı yapılandırmasını kullanır. Her ikisi de normal çalışma alanı
   tip kontrolüne (typecheck) dahildir.
3. Yerel yeterlilik, aday SDK ile derlenmiş bir uygulamayı önceki yürütme sahibi
   üzerinden teslim eder, özel bağımlılık grafiğini doğrular, doğrulanmış kurulumu
   yeniden kullanır ve saklanan uygulamayı geri yükler. Eşleşen bir denetleyici
   sürümü tek başına uygulama uyumluluğunun kanıtı değildir. CLI ve Console kabulünü
   izole fikstürlerden ayrı olarak kaydedin.

Daha önceki bir commit'ten geçen bir sonucu seçili olan için kanıt olarak yeniden
kullanmayın. Hazırlık ve yayınlama filoyu etkinleştirmez. Gerekli herhangi bir canlı
duraklatma için önce açık bir geçiş, doğrulama ve geri alma planı gerekir.

Bir bakımcı SDK dışa aktarımı için kaynak depodan yeniden üretilebilirlik kapısını çalıştırın:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Bu bağımsız komut, iki ayrı checkout'ta olağan dondurulmuş kurulumu ve tam derlemeyi
çalıştırır, ardından hem mühürlenmiş çalışma zamanını hem de normalize edilmiş her
paket arşivini karşılaştırır. Başarılı bir çıktı `runtime/`, `sdk/framework-manifest.json`,
SDK arşivleri ve `QUALIFICATION.json` içerir. Yeterlilik makbuzunu tamamlanma
işareti olarak kabul edin; kısmi bir dizin kabul edilmiş bir dışa aktarım değildir.
`--revision` olmadan seçili commit `HEAD` olur.

[Bakımcı sürüm iş akışı](../community/contributing.md#release-process) kabul edilen
hazırlığı ilk yeniden üretilebilirlik derlemesi olarak yeniden kullanırken, bağımsız
komut her ikisini de sıfırdan oluşturur. Doğrulanmış arşivlerden dışa aktarın.
Temiz bir Git durumu mevcut bir derleme dizinini kanonik hale getirmez: Console
yayını, açık sekmelerin kendi parçalarını (chunk) yüklemeye devam edebilmesi için
daha eski karma eklenmiş varlıkları saklar. Sunulan bu nesiller yeni bir SDK
arşivine ait değildir. Mühürlenmiş hazırlık arşivlerini çalışan bir checkout'un
daha sonraki bir paketiyle değiştirmeyin.

## Değişmezler {#invariants}

- Bir proje birden çok ortama/yığına sahiptir; bir tahsis (allocation) kendi
  projesini, yığınını, iş yükünü, revizyonunu ve düğüm örneğini (node incarnation)
  tanımlar. Görünen adlar ve ağ adresleri sahiplik tesis etmez.
- Kysera veritabanı ilkellerine ve geçiş (migration) mekanizmasına sahiptir; Titan
  yeniden kullanılabilir yaşam döngüsü, politika, sözleşmeler ve entegrasyon sağlar;
  Omnitron altyapı niyetine ve operasyonlarına sahiptir. Xec yürütme ve SSH'ye
  sahiptir; Prism yeniden kullanılabilir etkileşime sahiptir.
- CLI, Console ve ajanlar aynı sunucu sözleşmelerini, izinleri, işlem günlüğünü ve
  tanılama nedenlerini kullanır. Bir işlemin güvenli olup olmadığına asla istemciler
  karar vermez.
- Her mutasyon mevcut yetkiye ve tam kaynaklara göre kabul edilir. Zaman aşımı,
  uzlaştırılana kadar bilinmeyen bir sonuç anlamına gelir; başarı veya yeniden
  oynatma izni değildir.
- Çalışan uygulamalar, sabitlenmiş deneyler, veriler ve tarihsel kanıtlar geliştirme
  ve arka uç yükseltmelerinden sağ çıkar. Süreç sahibinin değiştirilmesi gözden
  geçirilmiş bir duraklatma ve geri alma planı gerektirir. Kaynak derlemeleri izole
  çıktılar kullanır.
- İsteğe bağlı özellikler bağımsız olarak içe aktarılabilir kalır. Temel bir arka
  plan servisi (daemon) bir ajan SDK'sı, tarayıcı düzenleyicisi, bulut hesabı veya
  uzlaşma servisi gerektirmez.

## Sıralı teslimat kapıları {#ordered-delivery-gates}

| Kapı | Uygulama ve mimari sınır | Kabul kanıtı | Bağımlılıklar |
| --- | --- | --- | --- |
| G00 — Temel hat | Kaynak revizyonlarını, etkin yapıtları, sahipleri, uygulama PID'lerini/başlangıç zamanlarını, veritabanı şemasını, replikasyon makbuzlarını ve sabitlenmiş deney ortamını envantere alın. Tekrarlanabilir, yalıtılmış bir test ortamı ve hata fikstürleri oluşturun. | Öncesi/sonrası envanteri, değişmez geri alma yapıtları, geliştirme sırasında canlı bağımlılık değişimi yapılmaması. | — |
| G01 — Küme otoritesi | Anonim seçim otoritesini kaldırın; makine kimliğini izin verilen işlemlere bağlayın. Uçucu liderlik varsayımlarını dayanıklı koordinasyon, açık hata semantiği ve çitleme (fencing) ile değiştirin. Başlangıç yönetici kimlik bilgileriyle güvensiz ağ yayınını reddedin. Kümenin tam olarak hangi veritabanı/koordinasyon erişilebilirliğine ihtiyaç duyduğunu açıkça belirtin. | Sahte kimlik, yeniden oynatma, bayat dönem (epoch), yeniden başlatma, eşzamanlı denetleyiciler, ağ bölünmesi, kayıp veritabanı ve gecikmiş yanıt testleri. Belirsiz otorite durumunda hiçbir liderlik veya yan etki kabul edilmez. | G00 |
| G02 — Yığın yaşam döngüsü | Tam proje/yığın/tahsis sahipliği, serileştirme ve dayanıklı işlem kimliği ile düğüm onaylı durdurma. Kısmi arızada uzak gözlemi ve altyapıyı koruyun. Başka bir yığını durdurmadan yeniden denemeleri, kayıp yanıtları, ulaşılamayan düğümleri ve eski dağıtım kimliklerini yönetin. | Ulaşılamayan bir düğüm, durdurma hatası, bayat enkarnasyon, denetleyici yeniden başlatma ve yinelenen istek içeren çok düğümlü testler. CLI ve Console durduruldu, kısmi ve bilinmeyen sonuçlar üzerinde mutabık kalır. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh`; `ssh2`'den türetilen incelenmiş protokol uygulamasına, MIT atıfına, istemci sözleşmelerine, SFTP'ye ve bağlantı kiralamalarına sahiptir. Xec Core bu paketi komut yürütmeye uyarlar; uygulamalar başka bir SSH istemcisi veya protokol politikası eklemez. Yukarı akış kusurlarını ve sahiplenilen çatalı denetleyin; güveni, akışı, PTY/yeniden boyutlandırmayı, yönlendirmeyi, iptali ve son teslim sürelerini doğrulayın. Genel türler ve protokol aynı arşivlerden kurulmalı ve çalışmalıdır. | Bağımsız OpenSSH birlikte çalışabilirlik fikstürleri; parola/anahtar/ajan kimlik doğrulaması; ana bilgisayar anahtarı uyuşmazlığı; Unicode/ikili aktarım; paralel kanallar; geri basınç; kesintiye uğrayan aktarım; tünel temizliği; sızdırılmış süreç, tanımlayıcı veya gizli bilgi olmaması. Bağımlılık sınırı denetimleri doğrudan içe aktarmaları geçişli kilit girdilerinden ayırır. İlgili yukarı akış raporlarını yeniden üretin ve hafifletmeleri kaydedin. | G00; filo etkinleştirmesinden önce G02 |
| G04 — Paylaşılan erişim politikası | Paylaşılan politika katmanında kaynak kapsamlı yetkileri, özel rolleri, açık reddi, yetki devri tavanlarını, oturum iptalini ve hesap askıya almayı tamamlayın. İnsan, servis ve ajan kimliklerini ayırın; ayrıcalıklı makine kimlik bilgileri kullanıcı yetki devrine dönüşemez. MFA/SSO'yu test edilmiş kayıt ve kurtarma süreçlerine sahip isteğe bağlı kimlik bağdaştırıcıları olarak tasarlayın. | HTTP, Netron, CLI ve Console üzerinden aynı izin/ret matrisi; projeler arası yalıtım; canlı iptal; yetki yükseltme ve bayat oturum testleri; uygulama entegrasyon testleri. | G01 |
| G05 — Sürüm işlemi | Yayımlanabilir tüm çalışma alanlarını keşfedin; dışa aktarmaları ve bağımlılık sıralamasını doğrulayın. Prova çalıştırmasını (dry-run) salt okunur, ön sürüm etiketlerini doğru, git değişikliklerini kapsam dahilinde, etiket göndermeyi tam ve kısmi yayımlamayı yayımlanmış sürümlerin üzerine yazmadan devam ettirilebilir hale getirin. Eksik yayımlama giriş noktalarını onarın. | Kesintiye uğramış yayımlama, mevcut sürüm, ayrışan etiket, kirli çalışma ağacı, yeniden çalıştırma ve ön sürümü kapsayan korumalı kayıt defteri ve git uzak depoları; paket envanterinde eksik yoktur. Yayımlama ayrı bir operatör eylemi olarak kalır. | G00 |
| G06 — Kayıt defteri entegrasyonu | Doğrulanmış Xec/Kysera yapıtlarını yayımlayın, Omnitron ve uygulama bildirimlerinde kayıt defteri sürümlerini tüketin ve sürüm zamanı kardeş yolları/tedarikçi geçersiz kılmalarını kaldırın. Kasıtlı geliştirme çalışma alanlarını açık bir mod olarak koruyun. Geçişleri (migrations) Omnitron'un cephesi üzerinden erişilebilir tutun. | Kardeş depolar erişilemezken tarball arşivlerinden temiz kurulum/derleme/test; bildirimler ve kilit dosyaları uyumludur; her uygulama için çalışma zamanı kapanışı ve geçiş kontrolleri. | G03, G04, G05 |
| G07 — Zorunlu kalite kapıları | Lint/tür hatalarını, eskimiş fikstürleri ve hataları gizleyen test komutlarını onarın. CI'da lint, derleyici, anlamlı birim/entegrasyon/güvenlik testleri, paket dışa aktarmaları, dokümantasyon ve temiz kurulum denetimlerini zorunlu kılın. Servis fikstürlerini yalıtın ve temizleme sırasında özgün hatayı koruyun. | Başarısız testler CI'ı başarısız kılar; erişilemeyen zorunlu fikstürler açıkça hata verir; desteklenen Node/platform matrisi geçer; web sitesi bağlantı/içerik kontrolleriyle derlenir. | G01–G06; sonraki her kapı için genişletilir |
| G08 — Dayanıklı tanılama | Günlük/metrik/denetim onaylarını, sınırlı kuyrukları, hata bildirimini ve sorgu bütçelerini tamamlayın. Tam zaman damgalarını/çok satırlı sınırları, tekilleştirme kimliklerini ve açık tarihsel boşlukları koruyun. Devam ettirilebilir imleçler ile dayanıklı teslimat, yeniden denemeler ve ölü mektup (dead-letter) görünürlüğü sağlayan bir Titan bildirim bağdaştırıcısı ekleyin. | Çökme/zaman aşımı/yeniden oynatma/yük testleri, kaynaktan veritabanına mutabakat, sınırlı bellek/depolama davranışı, CLI ve Console'da özdeş tanılama kodları. Hassas etkiler dayanıklı denetim kanıtına sahip olur veya reddedilir. | G01, G02, G04 |
| G09 — Kanonik topoloji | Docker/yalın donanım (bare-metal)/çok düğümlü yapılar ve yalıtılmış projeler arası servis sözleşmeleri dahil olmak üzere ortam, tahsis, kaynak bağlama ve yönlendirme modellerini tamamlayın. Mevcut topoloji düzenleyicisini ve okuma modelini genişletin; paralel bir proje kayıt defteri oluşturmayın. | Gidiş-dönüş taşınabilir yapılandırma; belirsizliğe yer bırakmayan sahiplik; bildirilen ve gözlemlenen kanıtlardan elde edilen bağımlılık kenarları; bayat/eksik kanıtların ayırt edilmesi; dar ve geniş ekran boyutlarında erişilebilir düzenleyici. | G02, G04, G08 |
| G10 — Dayanıklı işlemler ve kurtarma | Dağıtım, taşıma, değiştirme ve ölçeklendirme için kalıcı olarak saklanan tek bir plan/kabul/yürütme/doğrulama yaşam döngüsünü yeniden kullanın. Düğüm enkarnasyonu çitlemesi, kapasite rezervasyonları, arıza alanları, yedek havuzlar, hazırlık bütçeleri ve telafi ekleyin. Durumlu kurtarma, sağlayıcıya özgü bir veri ve çitleme sözleşmesi gerektirir. | Her geçişte denetleyici çökmesi; yinelenen teslimat; düğüm kaybı; tükenen kapasite; bayat sahip; güvenli durumsuz değiştirme; sağlayıcıya özgü durumlu kurtarma ve geri alma tatbikatları. Kör yeniden oynatma veya otomatik veri yük devretme yoktur. | G01, G02, G08, G09 |
| G11 — Xec otomasyonu | Değişmez yürütülebilir revizyonları ve girdileri saklayın; doğrulama/ilerleme/çıktıyı görünür kılın; dayanıklı zamanlama/webhook kabulü ekleyin. Yeniden başlatılabilir işi mutabakat gerektiren etkilerden ayırın. Güvenilmeyen yürütme, kaynak ve gizli bilgi bütçelerine sahip gerçek bir yalıtım sınırı kullanır. | CLI/Console eşitliği; yapıt kurcalama reddi; iptal/yeniden başlatma davranışı; tetikleyici tekilleştirmesi; korumalı alan kaçış sınırları; sınırlı çıktı ve kaynak tüketimi. | G03, G04, G08, G10 |
| G12 — Ajan bağdaştırıcıları | İsteğe bağlı sağlayıcı SDK bağdaştırıcıları aynı devredilmiş kimlikleri ve incelenmiş işlem sözleşmelerini kullanır. Ayrıcalıklı yürütme öncesinde günlüklerin, metriklerin, topolojinin ve uyarıların analizini destekleyin. Abonelik/API kimlik doğrulamasını, yönetici belirteçlerini devralmadan desteklenen sağlayıcı sözleşmelerinden çözümleyin. | Sunucuda araç, kaynak, zaman ve bütçe bazlı zorunlu denetim; iptal edilen yetkiler sonraki etkileri durdurur; tam plan onayı; yeniden üretilebilir denetim; keyfi terminal atlatması yoktur. | G04, G08, G10, G11 |
| G13 — Dosyalar ve terminal | Verimli Netron aktarım akışları, devam ettirilebilir düğümden düğüme kopyalamalar, çakışma/sürüm denetimleri, sınırlı önizlemeler ve güvenli düzenleme eklerken çift/çok panelli modeli koruyun. SSH yaşam döngüsü geri bildirimini ve açıkça yetkilendirilmiş oturum kurtarma/yeniden bağlanmayı tamamlayın. | İzin değişiklikleri, iptal, yeniden bağlanma, kısmi aktarım ve eşzamanlı düzenleme ile gerçek düğümde kopyalama/düzenleme; yol/sembolik bağlantı kaçış testleri; oturum sahipliği ve süre dolumu; klavye ve mobil boyut doğrulaması. | G03, G04, G08 |
| G14 — Console ürün tutarlılığı | Gezinme, tablolar, filtreler, menüler, iletişim kutuları, günlükler, topoloji, metrikler, dosyalar ve SSH için tek bir Prism etkileşim modeli uygulayın. Anında onay, işlem ilerlemesi, yeniden deneme/iptal ve eyleme dönüştürülebilir hatalar arka uç durumunu paylaşır. Klavye komutlarını odağı hapsetmeden kapsamlandırın; keşfedilebilir kısayollar sunun. Başlangıç paketlerini yetenek sınırlarına göre küçültün. | Yönetici/operatör/izleyici/özel kapsam için tarayıcı akışları, yalnızca klavye ile kullanım, odak geri yükleme, ekran okuyucu etiketleri, dar/geniş görünüm alanları, yeniden bağlanma ve yavaş/başarısız işlemler; ölçülmüş paket ve işleme bütçeleri. | G02, G04, G08–G13 |
| G15 — Koordineli kabul | Mühürlü adayları derleyin, geçiş genişletmesini ve geri almayı doğrulayın, mümkün olan yerlerde uygulama sahiplerini değiştirmeden arka ucu etkinleştirin, ardından uygulamaları ve genel arayüzleri doğrulayın. Kalan sınırların tam olarak belirtildiği eksiksiz paket/API/operasyon belgelerini ve sürüm notlarını yayımlayın. | Tam temiz kurulum paketi, web sitesi derlemesi, gerçek CLI ve Console üzerinden rol/SSH/dosyalar/dağıtım denetimleri, kararlı uygulama kimlikleri, replikasyon ve makbuz mutabakatı, korunan deney yapıtlarının değişmeden kalması. | G00–G14 |

Bekleyen etkin bir çalışma zamanı değişikliği yokken G05 hazırlanabilir. G07, uygulanan her kapıyla birlikte büyür; sona ertelenmez. İlerleme küçük, incelenebilir commit'ler aracılığıyla sağlanır. Paket sürümleri yalnızca çalışma zamanları, genel türleri ve paketlenmiş yapıtları aynı sözleşmeleri geçtikten sonra sürüm adayı haline gelir. SDK uyumluluğu ayrıca, önyükleme yolu değişmeden kalan bir geliştirme kurulumu dahil olmak üzere aynı yerleşik sahip üzerinden bir uygulama yükseltmesi ve geri alması gerektirir. Sahip yeteneği olan `applicationRuntimeResolution: 1` değerini arka uç sürümünden ayrı olarak kaydedin. Yeni sahip başlatması ve yeni kabuk içe aktarmaları bu geçişi nitelendirmez.

## Etkinleştirme ve geri alma sözleşmesi {#activation-and-rollback-contract}

Her etkinleştirme kaydı; mevcut ve aday özetlerini (digest), etkilenen süreçleri, yapılandırma/şema değişikliklerini, kesin komutları, hazırlık son süresini, kabul yoklamalarını, geri alma tetikleyicisini ve geri alma komutlarını adlandırır. Geçişten önce yedekleri alın ve bir duraklama istemeden önce geri alma yapıtını doğrulayın. Yalnızca arka uca yönelik bir devri, yürütme sahibini değiştirmek veya uygulamaları yeniden başlatmak için verilmiş bir izin olarak görmeyin.

Uyumlu eklemeli şema değişiklikleri ikili dosya geri alma sırasında yerinde kalır; yıkıcı şema geri alması ayrı bir veri kurtarma kararı gerektirir. Desteklenen eski ve yeni ikili dosyaları genişletilmiş şemaya göre doğrulayın. Uzak yaşam döngüsü değişikliklerinde, bir düğüm bir etkiyi doğrulayamasa bile gözlem ve kurtarmayı erişilebilir tutun.

Sürüm kaydı; arızaları, alan hazırlığı için beklemeyi ve erişilemeyen kanıtları birbirinden ayırmalıdır. Yeşil bir süreç göstergesinden başarı ilan etmemeli, eşiğini zayıflatarak bir uyarıyı gizlememeli veya ulaşılamayan bir sürecin durduğunu varsaymamalıdır. Mevcut deney kimlikleri ve tarihsel boşluklar bozulmadan kalır.

### Bir değişiklik grubunu kullanıma alma {#roll-out-a-group-of-changes}

Grup için tek bir temiz kaynak commit seçin ve CI çalıştırmasını bekleyin. Her hedef işletim sistemi, mimari ve Node çalışma zamanı için derleme yapın. Uygulama kimliği ve sağlığıyla birlikte mevcut arka uç, süreç sahibi ve Console revizyonunu ayrı ayrı kaydedin. Bir arka uç devri, mevcut sahip uygulamaları çalıştırmaya devam ederken denetleyiciyi ilerletebilir.

Önce tek bir test düğümünü güncelleyin. Bir sonraki düğüme geçmeden önce kimliği doğrulanmış RPC'yi, ilerleyen replikasyon onaylarını, yeni bir günlük kaydının teslimini ve temel hatta göre uygulama sağlığını kontrol edin. Console sunan bir denetleyicide, yayımlanan varlık sürümünü de doğrulayın ve etkilenen kullanıcı arayüzünü test edin. Yeni bir özellik farklı bir sahip veya Console yeniden başlatması gerektiriyorsa, bu pencereyi açmadan önce etkilenen süreçleri, durdurma ölçütlerini, geri alma yapıtını ve kurtarma bütçesini belgeleyin. Her bileşen ve düğüm için son kabul edilen revizyonu kaydedin.

## Dokümantasyon sözleşmesi {#documentation-contract}

Sahip katmanın dokümantasyonunu kodla birlikte güncelleyin: yürütme için Xec, veritabanı temel bileşenleri için Kysera, yeniden kullanılabilir entegrasyon için Titan, operasyonlar ve Console için Omnitron ve alana özgü davranışlar için uygulama depoları. Önce kısa bir çalışma yolu sunun; ardından yapılandırma, hata/kurtarma semantiği, izinler ve örnekleri verin. Herkese açık framework dokümantasyonunda genel örnek projeler kullanılır; özel dağıtım ayrıntıları paketin dışındaki operatör kanıtlarında yer alır.

Ayrıntılı mimari [Dayanıklı kontrol düzlemi](./resilient-control-plane.md) belgesinde yer almaya devam eder. Bu plan, rakip bir mimari değil; teslimat sırası ve kabul kapılarını sağlar.


## Mevcut uygulama kanıtları {#current-implementation-evidence}

CI, iki bağımsız checkout'tan elde edilen sürüm artefaktlarını karşılaştırır. Omnitron 0.4.49; dayanıklı yürütme-kaynağı inceleme ve sonlandırma, korunan sürüm üretimi ve ayrı `@xec-sh/ssh` API'si için yayımlanmış Xec `^0.13.11` sözleşmelerini kullanır (burada `scripts/ci/workspace-build.mjs` Turbo görev grafiklerini ve girdi hash'lerini doğrular, Xec paketlenmiş sürüm arşivleri içindeki kendi kendine yeten source map'leri doğrular, `node test/runtime/storage-bootstrap.js dist` aracılığıyla `@omnitron-dev/omnitron/storage-bootstrap` ve kira kaybı bağlaması için mühürlü kurulum CI kapsamı sağlanır ve `titan-storage` S3 sayfalama kontrolleri kota mutabakatından önce kısmi non-200 veya alt sınırlı `StartAfter`/`Delimiter` listelemelerini reddeder). Commit edilen lockfile, çözümlenen sürümleri ve bütünlüğü kaydeder. Sürüm hazırlığı, sürümleri değiştirmeden veya derleme yapmadan önce hem bildirimleri hem de kurulu sürümleri denetler. Yeterlilik doğrulaması gerçek arşivleri ve kurulu bağımlılık grafiğini denetler; önceki bir sürümün alındısı değiştirilmiş bir adaya yeterlilik kazandırmaz. npm teslimat yolu şöyledir:

1. Bu sözleşmeleri sağlayan Xec paketlerini yayımlayın ve doğrulayın.
2. Gerçek kayıt defteri lockfile'ını oluşturun ve dondurulmuş bir Omnitron kurulumunu doğrulayın. İzole testlerde kullanılan kaynak takma adları bu kapıyı karşılamaz.
3. Omnitron'un mühürlü arşiv grubunu hazırlayın ve tam npm tüketicilerini doğrulayın. Yalnızca kabul, temizlik ve kanonik alındılar onaylandıktan sonra yayımlayın.
4. Dokümantasyon tüketicilerini yayımlanmış Lumen ve Prism sürümlerine karşı doğrulayın.

Yönetilen bir çalışma zamanını güncellemeden önce, seçilen Node sürümlerinde bağımsız derleme karşılaştırmasını, CI'yı ve yerel geçiş/geri alma işlemlerini ayrı ayrı tamamlayın. Kanıtları yalnızca reçetenin doğrulanmış girdi-kimliği sözleşmesi aracılığıyla yeniden kullanın, ardından kurulumun gözden geçirilmiş geçiş ve geri alma planını uygulayın. Yeterlilik doğrulaması npm teslimatıyla paralel çalışabilir; yayımlama, doğrulamanın geçtiğini onaylamaz.

Bunlar bağımlılık ve kabul gereksinimleridir; seçilen bir adayın yayımlandığına, çalışma zamanı değişiklikleri için yeterli olduğuna veya etkin olduğuna dair canlı bir iddia değildir.

Çalışma zamanı ve geliştirme bağımlılıklarını denetlemek için `pnpm audit --audit-level low` komutunu, paketlenmiş arşivlerin içindeki her genel dışa aktarımı doğrulamak için ise `pnpm check:packages` komutunu çalıştırın. CI ve sürüm hazırlığı ayrıca gerçek arşivleri bağımsız bir npm tüketicisine kurar ve üretim bağımlılıklarını denetler: workspace geçersiz kılmaları yayımlanmış bir tüketiciyi korumaz. KB, test edilmiş çıkarım bağımlılık ağacını standart npm paketlenmiş bağımlılıklarını (bundled dependencies) kullanarak yayımlar. Framework kabulü, hem npm kurulumunda hem de taşınabilir uygulama grafiği somutlaştırıldıktan sonra dahil edilen her paketin kimliğini, dosyalarını ve bildirilen bağımlılık kenarlarını denetler. Bildirilmemiş paketler, değiştirilmiş dosyalar, eksik bağımlılıklar ve arşiv bağlantıları reddedilmeye devam eder. Her hedefin yine kendi çalışma zamanı kimliğine, başlatma kanıtına ve yaygınlaştırma kaydına ihtiyacı vardır.

G09 ve G14, üretim topoloji bileşeninin ve yönlendirme worker'ının bir Chromium denetimini içerir. Playwright Chromium'u kurduktan sonra `pnpm --filter @omnitron/console test:browser` komutunu çalıştırın. Test düzeneği paylaşılan hizmetleri 320, 768 ve 1440 CSS piksel genişliklerinde sınar. Bildirilen tüm bağlantılar oluşturulmalı, panel ve denetçi sınırları sığmalı ve işaretçi veya klavyeyle değiştirilen konumlar yeniden yükleme sonrasında korunmalıdır. Çalışan bir kurulumda ayrıca oluşturulan bağlantı sayısını envanterle karşılaştırın ve kanıtını incelemek için bir bağlantı açın. Bkz. [topoloji kontrolleri](./console.md#topology).

[Sistem görünümü](./console.md#system) için raporlama yapan her düğümde yeni bir anlık görüntü okuyun, ardından ana bilgisayar adını ve daemon PID'sini CLI ve Console'daki denetleyici üzerinden seçilen aynı hedefle karşılaştırın. CI, bir makine kimliğinin kendi ana bilgisayarını raporlayabildiğini ve üçüncü bir düğüme istek aktarmak için kullanıcıya dönük yöntemi kullanamadığını denetler.

Daemon'ın HTTP kabul testleri genel canlılık (liveness) ve hazır olma (readiness) durumlarını, beş ayrıntılı Health RPC'si için kimlik doğrulama hatalarını ve insan ile makine okuma erişimini sınar. Çoğaltma testleri, korumasız bir giden kutusu (outbox) sunan gerçek bir TCP eşini kullanır ve denetleyicinin bunu reddettiğini doğrular. Yalnızca makineye özel onay (acknowledgement) ve yönetimsel mutabakat için ayrı testler bulunur. WAL kurtarma testleri kayıp onayları, kısmi yanıtları, disk hatalarını ve kapasite tahliyesini içerir.

G05; workspace keşfi, değişmez arşiv hazırlığı, etiket doğrulaması ve kayıt defteri mutabakatı için Xec'in sürüm operasyonlarını kullanır. CI; izole Git ve npm uç noktalarına karşı kesintiye uğramış bir yayımlamayı, devam ettirmeyi, çakışan bir özeti (digest), bir RC kanalını ve ilgisiz bir etiketi prova eder. Bkz. [bakımcı sürüm prosedürü](../community/contributing.md#release-process).

G01 ve G02, yönetilen yığın durdurmaları ve korunan uygulama sürümlerinin kurtarılması için imzalı alıcı kabulünü uygular. PostgreSQL geçerli lideri tanımlar ve SQLite her alıcının en yüksek epoch değerini saklar. Devralma testi, uygulama adımından sonra liderliği aktarır ve önceki denetleyicinin alıcıyı yeniden oluştursa bile altyapıyı emekliye ayıramadığını doğrular. Düğüm protokolü yöntemleri bir makine kimliği gerektirir. Liderlik aktarımı bir yönetici gerektirir. CLI ve Console düğümü, epoch değerini ve alındı sonucunu gösterir. Kurtarma kabulü, ardışık uygulama başlatmaları arasında gerçek bir PostgreSQL kirasını aktarır ve eski denetleyicinin bir sonrakini gönderemediğini denetler. Sahip testleri gerçek süreçleri ve sürüm kanıtlarını sınar. Filo etkinleştirme ve canlı uçtan uca kabul ayrı kapılardır. Önceki tahsisler açık sahiplik kanıtı gerektirir. Sağlama, yönlendirme ve durum bilgisi olan kurtarma işlemleri hâlâ operasyona özgü çitlemeye (fencing) ihtiyaç duyar.

G03'ün Xec 0.13 adayı, protokol uygulamasını `@xec-sh/ssh` paketine taşır. Bu paket, orijinal MIT atfıyla `ssh2` paketinden türetilmiş sahiplenilmiş bir çataldır; sıfırdan icat edilmiş yeni bir SSH protokolü değildir. Paket kimlik doğrulama, ana bilgisayar doğrulama, kanallar, SFTP, yönlendirme ve bağlantı kiralarının sahibidir. Core, yürütme uyarlamasının sahibidir ve uzak hataları ortak sonuç sözleşmesine eşler. Doğrudan SSH uygulamaları paylaşılan paketi içe aktarır; Omnitron otomasyonu Core'un bağdaştırıcısını, terminal sürücüsü ise `SSHClient` kullanır.

Güven ve kimlik doğrulama politikası bağlantı kimliğinin bir parçasını oluşturur. Havuzdaki bir bağlantı yeni bir ödünç alma öncesinde güveni yeniden doğrular; güven reddi başka bir etkin kirayı sessizce sonlandırmadan yeni işleri engeller. Sıkı ana bilgisayar denetimi (strict host checking) varsayılandır. Komutlar, yönlendirilen dinleyiciler ve aktarımlar kendi istek sınırlarını ve iptal davranışlarını korur. Bir komut gönderildikten sonra aktarım kaybı sonucunun belirsiz kalmasına yol açabilir; iptal, uzak sürecin durduğunun kanıtı değildir ve hiçbir zaman otomatik yeniden oynatmaya yetki vermez. Etkin tüneller, boşta kalma ve yaşam süresi son tarihleri boyunca kiralarını korur. Normal temizlik serbest bırakmadan sonra devam eder ve temizlik hataları sahip tarafından gözlemlenebilir kalır.

Paketin bağımsız eş ve kurulu artefakt testleri; hatalı biçimlendirilmiş paketleri, alma penceresi taşmasını, kanal kapanışı sırasında arabelleğe alınmış yazmaları, iç içe ChaCha yazmalarını, SFTP yanıt ve kapatma yönetimini, kimlik doğrulamayı, ana bilgisayar anahtarı güvenini ve sınırlı temizliği kapsar. Kaynak test başarısı bu kaynak girdileri için kanıt oluşturur; gelecekteki npm arşivlerinin kabulünü sağlamaz. G03 ve G06, eksik bir sözleşmeyi sağlayan kardeş kaynak takma adı olmaksızın, seçilen Core/SSH paket kapanışına karşı aynı testleri ve genel tüketici içe aktarımlarını gerektirir. Etkinleştirmeden sonra çalışan sürümü kaydedin ve hedef düğümlerde CLI ve Console üzerinden rol, ana bilgisayar anahtarı ve oturum denetimlerini tekrarlayın.
