---
sidebar_position: 11
id: "tr/omnitron/console"
slug: "/tr/docs/omnitron/console"
title: "Web konsolu"
description: "Doğru uygulamayı bulun, hazırlık durumunu ve metrikleri birlikte okuyun ve bir Console görünümünü salt okunur CLI denetimiyle karşılaştırın."
locale: "tr"
canonicalId: "omnitron/console"
canonicalSha256: "38d4c9b0e8505df7"
---

# Web konsolu {#web-console}

Console iki farklı soruyu yanıtlamanıza yardımcı olur. **Süreç çevrimiçi mi?**
Örneğini (instance) ve neslini (generation) kontrol edin. **Trafik sunabilir mi?**
Uygulamanın hazırlık (readiness) denetimlerini ve en son gözlemlerini inceleyin.

Yönettiğiniz bir kurulumda önce `omnitron webapp status` komutunu çalıştırın.
Console çalışıyorken rapordaki URL'yi açın ve oturum açın. `omnitron webapp open`
kısayolu da Console durdurulmuşsa geçici bir Console başlatabilir.
Salt okunur bir denetim için status komutunu kullanın.

Bu kılavuz [0.4.42 Console](https://github.com/omnitron-dev/omni/tree/v0.4.42/apps/omnitron/webapp) sürümünü temel alır.
CLI ile aynı Netron RPC servislerini kullanır. Hangi verilerin ve eylemlerin
kullanılabilir olduğunu seçili çalışma alanı ve izinleriniz belirler.

## Bir uyarıyı okuma {#read-a-warning}

Ekran görüntüleri Console'un önizleme derlemesinden örnek veriler kullanır.
Yığını (stack), hazırlık durumunu ve metrikleri karşılaştırın. Tam boyutta açmak için bir görsel seçin.

<ConsoleGuide hydrate="visible" locale="tr" />

1. **Sample → staging → Overview** görünümünde `search` için **Process** ve **Health**
   değerlerini karşılaştırın. Yedi uygulamanın tümü çevrimiçidir. Biri uyarı bildirir.
2. **search → Overview** görünümünü açın. Beş denetimden dördü geçer. Dizin kuyruğu
   bekleyen 42 belge bildirir ve kuyruktaki en eski belge 35 saniye önce eklenmiştir.
3. **Metrics** sekmesini açın. Süreç başladığından beri üç istek 5xx döndürmüştür.
   Gecikme kartı 60 saniyeyi kapsar ve grafikler beş dakikayı gösterir.
   Yalnızca bu toplamdan hataların tarihini belirleyemezsiniz.
4. Uyarı etrafındaki zaman aralığını incelemek için uygulama genel bakışındaki
   **View logs** seçeneğini kullanın. Yeniden başlatmayı düşünmeden önce
   kuyruğun boşalıp boşalmadığını kontrol edin. Sayı tek başına
   dizinlemenin durup durmadığını söyleyemez.

Aynı yığının ikinci bir görünümü için `sample` projesi ve `staging` yığını ile
[salt okunur komut oluşturucuyu](./cli.md#inspect-one-stack) kullanın. Her iki addan biri
mevcut hedefinizden farklıysa önce çalışma alanını değiştirin.

### Hangi başlatmayı okuyorum? {#which-launch}

Yerel uygulama kartında, denetleyici tutamacı (handle) ve süreç kimliği (PID) ile
birlikte **Runtime → Generation** değerini okuyun. Bir uygulama yeniden başlatmalar
arasında adını koruyabilir. Bir sonuca varmadan önce bu üç paneli kontrol edin.

| Panel | Okumanın kapsadığı alan | Sonraki adım |
| --- | --- | --- |
| **Overview** | Süreç durumu ve hazırlık durumu ayrıdır. Farklı bir nesle ait rapor bu başlatmayı doğrulayamaz. | Önce uyarıları ve hataları okuyun. Raporun süresi dolduysa veya yenileme başarısız olduysa, önceki sonuçlara güvenmeden önce zaman damgasını kontrol edin. |
| **Logs** | Günlük kuyruğu (tail) yerel uygulama tutamacını izler. Başlatmalar arasında devam edebilir. | Zamanları başlatma zamanıyla karşılaştırın. Kararlı bir pencere okumak için **Pause**, tek seferlik veri çekmek için **Refresh logs** kullanın. |
| **Metrics** | Toplam değerler yerel tutamaç içindir. CPU ve bellek geçmişi ayrı bir izin gerektirir. | En son, ortalama ve tepe değerler için önce **History**, ardından **Data** seçin. Tire işareti mevcut bir örnek olmadığını, sıfır ise ölçülmüş bir sıfır değerini ifade eder. |

**View logs** odağı Logs sekmesine taşır. Uygulama URL'sini `?tab=logs` veya
`?tab=metrics` ile yer imlerinize ekleyin. Arama metni URL dışında tutulur.
Panel değiştirmek önceki panelin arka plan okumalarını durdurur.

## Çalışma alanı ve yığın kapsamı {#workspace-and-stack-scope}

**Omnitron**, denetleyiciyi ve yerel süreçlerini gösterir. **Projects** kayıt defterini açar. Yığınları, uygulamaları ve dağıtımlarıyla çalışmak için bir proje seçin. **Logs** ve **Topology** gibi sayfalar her iki çalışma alanında da mevcuttur ve ilgili envanteri gösterir.

Örneğin, `reports` ve `billing` projelerinin her ikisinin de bir `dev` yığınında `api` adlı bir uygulama çalıştırdığını varsayalım. Sistem **Overview** görünümünden `reports/dev/api` satırını açın. Hedef adres `/projects/reports/apps/dev/api` olur. Üstbilgi projeyi tanımlar ve kenar çubuğunda **Applications** etkindir. Envanter erişiminiz varsa üst içerik haritası (breadcrumb) uygulama listesini açar. Paylaşılan bir bağlantı, yeni bir sekme ve sayfa yenileme işlemlerinin tümü aynı uygulamayı tanımlar. Tarayıcı Geri düğmesi geldiğiniz çalışma alanına döner.

Bir projenin tam envanteri için **All stacks** seçeneğini seçin. Listeleri daraltmak için bir yığın seçin; örneğin `/projects/reports/apps?stack=dev`. Yığın ayrıntılarının `/projects/reports/stacks/dev` gibi kendi adresi vardır. Bir sürüm kendi derleme projesine aittir ve birkaç yığından gözlemlere sahip olabilir. Bir yığın seçmek bu gözlemleri daraltır ve başlangıç dağıtım hedefini belirler.

Çalışma alanı rozeti projenin yığın sayısını gösterir. Altbilgi mevcut kapsamı özetler. Dar ekranlarda üstbilgi yalnızca yığın adını gösterir. Uzun bir adı tam olarak okumak için seçiciyi açın.

## Tutarlı eylem yerleşimi {#consistent-action-placement}

Yatay kart ve satır denetimleri kaldırma eylemini başlangıç kenarına koyar ve olağan
komutlardan önce ek boşluk bırakır. Kart altbilgileri bu olağan komutları bitiş
kenarında bir arada tutar ve gruplar dar ekranlarda alt satıra geçer. Yalnızca simgeden
oluşan denetimler, yardımcı teknolojiler için eylemlerini ve kaynaklarını tanımlar.

Taşma menüleri paylaşılan `RowActions` bileşenini kullanır: önce olağan komutlar,
bir ayırıcının ardından en sonda yıkıcı komutlar yer alır. Klavye gezinmesi bu sırayı
izler ve Escape tuşu tetikleyiciye geri döner. Onay iletişim kutuları İptal (Cancel)
seçeneğini açık yıkıcı onaydan önce tutar. Denetimleri yeniden sıralamak rol
denetimlerini, sahiplik kısıtlamalarını, devre dışı durumları veya onay adımlarını
asla kaldırmaz.

## Tek klavye modeli {#one-keyboard-model}

Console üç odak düzeyi kullanır: **Console → çalışma alanı bölgesi → denetim**.
Görünür odak halkası etkin denetimi işaretler; dosya seçimi imleçten bağımsızdır.
Komut paleti kenar çubuğuyla aynı yetkilendirilmiş gezinmeyi kullanır.
Klavye komutları mevcut eylemleri çağırır ve izin denetimlerini, onay iletişim
kutularını ve devre dışı durumları korur.

| Kapsam | Tuşlar | Eylem |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Kullanılabilir bir sayfa veya komut bul |
| Console | Ctrl/Cmd+/ | Klavye kılavuzunu aç |
| Bölgeler | F6 / Shift+F6 | Gezinme, araçlar, tablolar ve çalışma alanları arasında ileri / geri git |
| Mevcut görünüm | `/`, R | Kullanılabilir aramaya odaklan; mevcut görünümü yenile |
| Denetimler | Tab / Shift+Tab | Denetimler arasında gezin; ok tuşları sekmeleri ve menüleri çalıştırır |
| Tablolar | Up/Down, Home/End, Page Up/Down | Satırlara göz at; Enter açar, Space seçer, Escape görünüm alanına döner |
| Dosya listesi | Tab / Shift+Tab | Bir panele dosya listesinden gir; dar ekranlar dahil A/B arasında geçiş yap |
| Dosyalar | Escape | Dosya listesi ile denetimleri arasında geçiş yap |
| Dosya listesi | Shift+Up/Down, Space, Ctrl/Cmd+A | Seçimi genişlet, bir dosyanın seçimini değiştir, yüklü girişleri seç |
| Dosyalar | Enter, Left/Right, Alt+Left/Right | Aç, üst/seçili dizin, dizin geçmişi |
| Dosyalar | Ctrl/Cmd+L | Mevcut yolu düzenle |
| Dosyalar | F2, F4, F5, Delete | Yeniden adlandır, aç/düzenle, diğer panele kopyala, çöp kutusuna taşı |
| Günlükler | Home | Görüntülenen en son günlüklere atla |
| Topoloji | 0, 1 | Grafiği sığdır, okunabilir ölçeği geri yükle |

Kenar çubuğundan Tab, F6 veya programatik odaklanma ile bir dosya paneline girmek,
tıpkı işaretçiyle bir satır seçmek gibi doğrudan dosya listesine odaklanır. Ardından
Tab tuşu A/B arasında geçiş yapar. Escape olağan Tab gezinmesinin kullanılabildiği
panel araçlarına girer; tekrar Escape listeye döner. Bir giriş alanına veya seçiciye
tıklamak bilerek kendi yerel davranışını korur. F6 iç içe içerik haritaları hariç
çalışma alanı bölgeleri arasında geçiş yapar. Ayrıca SSH girişinden çıkar; bir düzenleyici
iletişim kutusunda ise hiçbir zaman arka plan denetimlerine geçmeden o iletişim
kutusunun sekmeleri, araçları ve belgesi arasında döngü yapar. Diğer kısayolları ve
metin girişleri o yüzeyde kalır; Console yazılan komutları, bileşik metin girişini
veya işlenmiş tuş olaylarını kesmez. İletişim kutuları arka plan komutlarını askıya
alır. Korunan, gizli bir Files veya SSH çalışma alanı başka bir sayfa için kısayol
çalıştıramaz.

Komut paleti Prism `CommandPalette` bileşenini kullanır; paylaşılan tablo ve arama
davranışı ise Prism `TableViewport` ve `SearchInput` bileşenlerinden gelir. Yeni
Console bölümleri bu temel bileşenleri ve anlamlı bölgeler için `data-keyboard-region`
özniteliğini kullanmalıdır. Mevcut arama/yenileme düğmeleri `data-console-command`
sunabilir; özelleşmiş çalışma alanları yalnızca görünürken etkin olan bağlam
eylemlerini `useConsoleActions` ile kaydeder. Başka bir genel keydown dinleyicisi
eklemekten kaçının. Her komutun geri çağırımını (callback) işaretçi denetimiyle
paylaşımlı tutun ve izinleri RPC sınırında yeniden denetleyin.

## Topolojide bağımlılık kanıtları {#dependency-evidence-in-topology}

Topoloji, ölçülen süreç/konteyner durumunu yapılandırılmış ilişkilerle birleştirir.
`OmnitronProject.getTopology`, başlatma oluşturucu (launch builder) ile aynı uygulama
tanımlarını, altyapı çözümleyicisini, ortam önceliğini ve yığın kasa (vault)
referanslarını kullanır. Salt okunur tanılama işlemleri yakalanan önyükleme
meta verilerini ve yapılandırma dosyalarını kullanır; hiçbir zaman uygulama
önyüklemelerini içe aktarmaz veya uygulama kaynağını derlemez. Meta veriler arka
uç devirleri boyunca korunur. Yakalanan bir bildirim olmadığında dosya/ortam
bağımlılıkları yine gösterilir ve kapsam eksik olarak işaretlenir. Veritabanı,
Redis, S3 ve bildirilen servis uç noktalarının yanı sıra `dependsOn` bilgisini
çıkarır. Ayrı bir grafik yapılandırması gerekmez. Paylaşılan servisler her
tüketiciden bağlantı alır; harici uç noktalar bağımsız çalışma zamanı kanıtı olana
kadar **configured / unknown** durumuna sahip ayrı düğümlerdir. Yerel bir loopback
uç noktası, servisi ve yayımlanan portu tam olarak bir sağlayıcıyı tanımladığında
aynı daemon üzerindeki başka bir projede yer alan paylaşılan bir konteynerle
eşleşebilir. Uzak loopback adresleri kendi fiziksel düğümlerinde kalır; belirsiz
eşleşmeler yapılandırılmış uç noktalar olarak kalır. Sistem görünümü uygulamaya özgü
kapsam uyarılarını görüntülediği uygulamalarla sınırlarken, proje görünümleri kendi
yığın kapsamlarını korur.

Her ilişkiyi kuran sağlayıcıları, tüketicileri ve yapılandırma anahtarlarını
incelemek için bir düğüm seçin ve **Connections** sekmesini açın. Oklar tüketiciden
sağlayıcıya doğru işaret eder; sahiplik bağlantılarında **Provisioned for** yazar.
Kesikli bağımlılık bağlantıları ölçülen trafiği değil, yapılandırmayı tanımlar.
Kullanıcı bilgisi, URL yolları, sorgu parametreleri, hash'ler ve kimlik bilgileri
bu topoloji yanıtına asla girmez. Eksik tanımlar veya kullanılamayan arka uç desteği,
görünüşte tam olan boş bir grafik yerine eksik veri mesajı üretir.

Sistem çalışma alanı bu daemon'ın uygulamalarını ve konteynerlerini projeler genelindeki
uzak yığın gözlemleriyle birleştirir; bir proje çalışma alanı bu envanteri daraltır.
Bu bir paket izi değildir: yalnızca uygulama kodu içinde oluşturulan keyfi bağlantılar
çıkarılmaz ve mevcut yapılandırma henüz yeniden başlatılmamış bir süreçten farklı
olabilir. Yeşil bir konteyner her tüketicinin ona olan bağlantısını değil, kendi
bildirdiği sağlığı doğrular.

CLI aynı kanıtı döndürür:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Tüketici/sağlayıcı şeritleri bağlantılar için yer bırakır ve dar ekranlarda tek
sütuna yeniden akar. Bir düğüm seçmek bağlantılarını vurgular; denetçi ayrıca
metinsel bir gösterim de sunar. Kontrol düzlemi (control plane) boş bir uygulama
projesi olarak değil, sistem çalışma alanı olarak bir kez görünür. Paket kimliği
onu tesadüfen `omnitron` olarak adlandırılmış bir kullanıcı uygulamasından ayırır.

## Teknoloji yığını {#tech-stack}

| Katman | Seçim |
| ----- | ------ |
| Çatı (Framework) | React 19 |
| Derleme | `@vitejs/plugin-react-swc` ile Vite 8 |
| Yönlendirme | `react-router-dom` 7 |
| Arayüz bileşenleri | `@mui/material` (Emotion), `@omnitron-dev/prism` paketinden seçili bileşenlerle |
| RPC istemcisi | HTTP + WebSocket üzerinden `@omnitron-dev/prism/netron` (`createMultiBackendClient`) |
| Grafikler (Charts) | Prism `Chart` / `useChart` (geç yüklenen ApexCharts) |
| Çizgeler (Graphs) | `@xyflow/react` (topoloji, bağımlılık çizgeleri) |
| Durum yönetimi | `src/stores/` içinde `zustand` depoları |
| Kod bölme | Sayfa başına `React.lazy()`; xterm SSH ile yüklenir; Prism bileşenleri açık alt yollar kullanır |

## Dosya sistemi düzeni {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — olduğu gibi dağıtılan statik varlıklar
- `src/`
  - `main.tsx` — giriş noktası
  - `app.tsx` — <App/> kökü
  - `routes/` — yönlendirici tanımı
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — Geç yüklenen Console bölümleri
  - `components/` — paylaşılan arayüz yapı taşları
  - `hooks/` — özel React kancaları (hooks)
  - `netron/` — Netron istemcisi ve tiplenmiş daemon servis bağlamaları
  - `auth/` — oturum, etkin izinler ve sayfa erişimi
  - `stores/` — zustand durum depoları
  - `assets/` — simgeler
  - `utils/`
  - `stubs/` — Prism tarafından çekilen Node yerleşik modülleri için fs/path saplamaları (stubs)
:::

## Rotalama haritası {#route-map}

Kenar çubuğu ve komut paleti aynı hedefleri, izinleri ve beş görev grubunu (**Çalışma Alanı**, **Teslimat**, **Gözlemlenebilirlik**, **Altyapı** ve **Yönetim**) kullanır. Üst bilgi çubuğunda etiketli bir **Komutlar** tetikleyicisi (`Ctrl/Cmd+K`) ile kullanıcı adınızı ve rolünüzü, açık tema seçeneklerini (**Açık**, **Koyu**, **Sistem temasını kullan**), **Klavye kısayolları** ve **Çıkış yap** öğelerini gösteren bir **Hesap** menüsü bulunur. Arka plan servisi (daemon), Console her okuma veya işlem çağrısı yaptığında yetki kontrolü gerçekleştirir. Oturum açtıktan sonra bir kaynağı çalışma alanı ve genel adıyla açabilirsiniz. Geçersiz veya yetkisiz adresler, reddedilen sorguları yeniden oynatmadan erişilebilen ilk açılış sayfasına doğrudan bir bağlantı içeren kullanılamıyor bildirimi gösterir; kayıtlı yer imleri gezinmeden önce izinleri ve mevcut yığınları doğrular.

| Konum | Bölümler | Örnek URL'ler |
| --- | --- | --- |
| Sistem | Projeler, Düğümler, Yedekler, SSH çalışma alanı, Dosyalar, İzler, Uyarılar, Erişim, Denetim, Sistem, Ayarlar ve Sahip kurtarma | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proje | Uygulamalar ve Yığınlar | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Her ikisi | Genel Bakış, Agent Studio, Akışlar, Sürümler, Dağıtımlar, İşlem Hatları, Günlükler, Metrikler, Topoloji, Konteynerler ve Pano Oluşturucu | `/` ve `/projects/reports`, `/flows` ve `/projects/reports/flows`, `/metrics` ve `/projects/reports/metrics?stack=dev` |

Yerel bir proje uygulaması, kendi projesinin **Uygulamalar** bölümünde açılır. Uzak bir dağıtım ise onu bildiren yığını açar. Bağımsız bir süreç denetleyiciye aittir ve sistem **Genel Bakış** sayfasından incelenebilir. Bir hesabın bir süreci inceleme izni ile onu başlatma veya durdurma izni ayrı ayrı denetlenir.

## Sayfa sayfa {#page-by-page}

### Genel Bakış {#dashboard}

Uzak bir düğümde gözlemlenenler dahil olmak üzere uygulamalarını görmek için bir proje ve yığın seçin. Sistem çalışma alanında envanter, bu arka plan servisinin süreçlerini kapsar. Özet bölümü çevrimiçi uygulamaları ve çalışan yığınları sayar; seçim için bildirilen CPU ve yerleşik bellek değerlerini toplar.

**Süreç** ve **Sağlık** sütunlarını birlikte değerlendirin. Bir uygulama sağlık yoklaması başarısız olurken çevrimiçi görünebilir. **Sağlık bilinmiyor**, denetleyicinin elinde bir gözlem bulunmadığı anlamına gelir. Doğrulanmış hatalar ve performansı düşmüş uygulamalar ilk sırada listelenir. Tabloyu daraltmak için uygulama arama alanını (**Uygulamaları filtrele**; Escape odağı koruyarak temizler) **Dikkat gerektiriyor** seçeneğiyle birlikte kullanın. Durdurulmuş uygulamalar yer tutucu sıfır CPU, bellek, çalışma süresi ve yeniden başlatma sayılarını gizler; **Kaynak dağılımı** yalnızca çevrimiçi uygulamaları kapsar. URL projede artık bulunmayan bir yığını seçerse, Genel Bakış **Tüm yığınları görüntüle** bağlantısıyla birlikte bir uyarı gösterir. **Metrikler** sayfasına sistem çalışma alanından da doğrudan bağlantı verilir. Uygun erişim yetkisiyle, yerel bir ad o uygulamayı, uzak bir ad ise onu bildiren yığını açar.

Seçimdeki en büyük altı CPU veya bellek okumasını karşılaştırmak için **Kaynak dağılımı** bölümünü genişletin. Console 0.4.13 sürümünden itibaren başlık ve açılır ok tek bir geçiş düğmesini paylaşır. Klavye kullanıcıları Tab ile buraya odaklanabilir ve Enter veya Boşluk tuşuyla açıp kapatabilir. Ölçek en büyük okumayı temel alır. Birden fazla çekirdek kullanıldığında CPU değeri %100'ü aşabilir. Başarısız bir yenileme kaynağı belirtir ve mevcut son okumaları korur. İlk başarılı envanter okumasından önce hata oluşursa, Console hatayı gösterir ve **Yeniden dene** seçeneğini sunar. Gizli bir sekmede periyodik yoklama duraklatılır.

### Uygulamalar listesi ve detayı {#apps-list--detail}

Bir projede **Uygulamalar** bölümünü açın. Her satır bir dağıtımı ve onun yığınını, süreç durumunu, gözlemlenen sağlığını, örnek sayısını, PID değerini, çalışma süresini, CPU ve bellek kullanımını tanımlar. Uygulama veya yığın adına göre arama yapın ya da süreç durumuna göre filtreleyin. Bu filtreleri temizlemek, seçili yığın içindeki envanteri geri yükler.

Yerel bir uygulama için **Genel Bakış**; süreç ölçümlerini, bildirilen süreç havuzlarını ve sağlık kontrollerini gösterir. **Günlükler**; günlük kayıtlarını ve seviye filtrelerini görüntüler, doğrudan seçili çalışma zamanı için açılır ve geri döndüğünüzde önceki liste filtrelerinizi korur. **Metrikler** açıldığında geçmiş verilerini yükler. İlgili izinlere sahip operatörler durdurulmuş bir uygulamayı başlatabilir, çalışan bir uygulamayı yeniden başlatabilir veya durdurabilir ya da gözlemleri yenileyebilir. Her satır nitelikli uygulama tanıtıcısını (handle) doğrular ve tanıtıcı başına eşzamanlı bir işlem kilidi tutar; böylece diğer satırlar yanıt vermeye devam ederken tek bir süreç üzerindeki eşzamanlı tıklamalar komutları çoğaltamaz; hatalar yalnızca o proje, yığın ve tanıtıcı kapsamıyla sınırlı kalır. Bir komut zaman aşımına uğrarsa veya RPC onayını kaybederse Console, başarısızlığı kesin bir sonuç olarak bildirmek yerine yeniden denemeden önce süreci kontrol etmenizi önerir ve envanteri yeniler. Uzak yaşam döngüsü eylemleri hedef yığına aittir.

### Yığınlar {#stacks}

**Yığınlar**, çalışma zamanı durumu, çevrimiçi ve yapılandırılmış uygulamalar ile düğüm sayısı dahil olmak üzere geçerli kapsam için kartlar gösterir.

Çalışma zamanını incelemek için bir yığını açın. Özet bölümü hazır olma durumunu, kapsamı (uygulama envanteri kısmi olduğunda `X/Y nodes observed` dahil), replikasyon sağlığını (bir düğüm güncel bir kuyruğa sahip olsa bile önem derecesi veya son hata bildirdiğinde `Check replication on N node(s)` uyarısını işaretleyerek) ve gözlemlenen tüm hata veya koruma sorunlarını (`Not ready`) gösterir. **Çalışma Zamanı**, uygulamaları ve altyapıyı, istenene kadar PID, çalışma süresi ve tek örnek sütunlarını daraltılmış tutan **Süreç ayrıntıları** geçişiyle birlikte listeler. **Sürümler ve geçmiş**, açıldığında başlatma kanıtlarını ve kaydedilen sonuçları tembel (lazy) olarak yükler ve sürüm durumunu yalnızca etkinken yoklar. **Yapılandırma**, bildirimi ve altyapı ilkesini gösterir. İzin verilen bir değişikliğe sahip operatörler için bu sekme **Yapılandırma ve eylemler** adını alır. Başlatma, dağıtım ve durdurma işlemleri normal gözden geçirme ve yetkilendirme yollarını kullanır.

Doğrulanmış imzalı bir durdurma işlemine sahip yığın, operatörlere **Yüklü uygulamaları sürdür** seçeneğini sunar. Detay sayfası her hedefin makbuzunu, onaylanan uygulamaları ve başarısızlık nedenini gösterir. Kısmi bir kurtarma veya eski biçimli bir makbuz sonrasında **Yeni durdurmayı incele…**, yeni bir inceleme için envanteri açar. Bkz. [Yüklü uygulamaları sürdür](./projects.md#resume-installed-applications).

Bir yığın kartında veya detay sayfasında bulunan **Tanıla**, isteğe bağlı bir hazır olma raporu açar. Başlat işleminden ayrıdır: hiçbir zaman servis sağlamaz, uygulama başlatmaz, konteyner sağlık komutları çalıştırmaz veya veritabanı geçişleri (migration) uygulamaz. İlerleme göstergesi hemen görünür; sonuçlar bir gözlem zamanı, tekil nedenler ve sonraki eylemleri içerir. **Dikkat gerektiriyor** doğrulanan kontrolleri gizler. Başarısız bir yenileme önceki raporu korur ve eski olarak işaretler.

Rapor **Doğrulandı**, **Planlanan değişiklik**, **Engellendi** ve **Doğrulanmadı** durumlarını birbirinden ayırır. Mevcut olmayan bir PostgreSQL konteyneri planlı bir oluşturma olabilir; başka bir yığına ait bir ad veya dolu bir port ise engelleyicidir. Eksik imajlar indirme (pull) gerektirir; eksik adlandırılmış birimler (named volume) boş olarak başlar. Eksik bağlama noktaları (bind mount), kullanılabilir boş bir yapılandırma dizini gibi değerlendirilmek yerine başlatmayı engeller.

Salt okunur tanılama, kayıtlı önyükleme bildirimlerini ve geçerli statik uygulama yapılandırmasını kullanır. Eksik veya değişmiş bildirimler doğrulanmamış olarak kalır. Yöneticiler, güvenilen proje kodunu yalıtılmış süreçlerde açıkça içe aktaran **Bildirimleri yenile…** seçeneğini kullanabilir ve ardından tanılamayı tekrarlayabilir. Bu, raporu görüntülemekten bağımsız bir izindir.

İlk uygulama yerel Docker ön koşullarını denetler. Uzak yığınlar için yapılandırmayı ve yerleşimi doğrular ancak hedef ana bilgisayar ön koşullarını açıkça doğrulanmamış bırakır; uzak bir düğüm için hiçbir zaman bu iş istasyonunun Docker ortamını kanıt olarak kullanmaz. Tamamlayıcı RPC ve ana bilgisayar servisi kanıtları için Düğümler tanılamasını ve `omnitron infra inspect project/stack` komutunu kullanın. Veritabanı kimlik bilgileri, şema, geçişler ve uygulamanın başarıyla başlatılması bu denetimin kapsamı dışındadır.

Yığın ve uygulama oranları sırasıyla **çalışan / yapılandırılmış** ve **çevrimiçi / yapılandırılmış dağıtımlar** anlamına gelir. Çalışan bir uzak yığına ve durdurulmuş bir yerel yığına sahip bir proje `1/2 stacks`, her iki yığında da bildirilen altı uygulama ise `6/12 apps` olarak görünür. Yalnızca yerel yığının seçilmesi `0/1` ve `0/6` değerlerini verir. Alt bilgi ve gösterge paneli, yığınları ve uygulamaları aynı envanter yanıtından okur; geciken yanıtlar başka bir çalışma alanının sayaçlarının üzerine yazılamaz. Başarısız gözlemler, sayılarını eski (stale) işaretiyle birlikte korur. Çalışma alanı menüsü, gözlemlenmemiş durumu canlı gibi sunmak yerine etkin olmayan projeler için yapılandırılmış yığın toplamlarını gösterir.

Yerel bir yığının sürüm kartı, kalıcı seçimini **Sonraki başlatma için sürüm** olarak etiketler. Bir sürümü kontrol etmek için **Sürüm dağıt…** penceresini açın. **Sürümü hazırla**, bakım penceresinden önce dosyalarını doğrular. Aday sürümün bildirimleri eksik veya eskiyse, bir yönetici o sürüm ve yığın için **Bildirimleri güncelle…** seçeneğini seçebilir. İletişim kutusu yakalamadan sonra kabul kontrolünü yeniden yapar. **Yığını incele**, mevcut süreçlerin durdurulması gerektiğinde hedefi açar. Onaylı bir durdurmanın ardından **Dağıt**, seçilen kodu başlatır. **Çalışma ağacını kullan…**, kaynaktan başlatmaya izin veren durdurulmuş yerel yığınlarda görünür. Yığını kayıtlı dizininden başlatır ve gelecekteki yeniden başlatmalar için seçimi değiştirir.

**Durdurmayı incele…** içinde yalnızca uygulamaları durdurmak için **Altyapıyı koru** seçeneğini etkinleştirin. Onay düğmesi **Uygulamaları durdur** olur ve envanter tutulan kaynakları **Korunan konteynerler** olarak etiketler. Seçenek kapalıyken **Yığını durdur**, uygulama çıkışından sonra listelenen **Kaldırılacak konteynerler** öğelerini siler. Mod değiştirmek önceki incelemeyi geçersiz kılar ve yeni bir özet (digest) alır; yedek inceleme yüklenirken, eksik kaldığında veya denetleyici tarafından desteklenmediğinde onay devre dışı kalır. İzleyici (viewer) rolündeki bir kullanıcı aynı envanteri inceleyebilir ancak her iki durdurma işlemini de yürütemez. Korunan konteynerler, uygulama durumu **Durduruldu** olsa bile çalışma zamanı tanılamasında görünür kalır. Her iki mod da seçili sürümü temizlemez ve açık bir başlatma yapılana kadar otomatik uygulama sürdürmeyi devre dışı bırakır.

Seçilen kimlik (ID), başlatma niyetini ifade eder. Mevcut uygulama sağlığı ve sahiplik katmanından gelen tüm sürüm kanıtları ise fiili çalışmayı tanımlar. Tek başına bir aktarım kaydı veya seçilen bir kimlik, çalışan her sürecin o sürümü yüklediğini kanıtlayamaz. CLI ve veri kurtarma sınırları için bkz. [Yerel bir yığını sabitle](./releases.md#pin-a-local-stack).

### Günlükler {#logs}

Genel görüntüleyici hem yerel hem de çoğaltılmış uygulama günlüklerini içerir. Tam bir uygulama tanıtıcısı ve isteğe bağlı olarak kayıtlı bir uzak düğüm seçin. Varsayılan olarak arka plan servisinin (daemon) günlüğü gösterilir; **Tüm Uygulamalar** seçeneğini belirlemek bu uygulama filtresini kaldırır.

**Düğümler → Tanılama → Bu düğümde çalışanlar → Günlükler** yolu, hem uygulamayı hem de kayıt defteri düğümünü `/logs?app=…&node=…` adresine taşır. Bu özellik, üretim projesi yerel makinede kayıtlı olmayan uygulamalar için de çalışır. Aynı tanılama ekranı, her uygulamanın sağlık sonucunu ve tekil kontrollerini işlem durumundan ayrı olarak gösterir: Çevrimiçi olan bir işlemin posta kuyruğu yine de sağlıksız olabilir.

Tanılama, RPC aktarımını, kimlik doğrulamasını, kalp atışı (heartbeat) güncelliğini ve yeniden deneme zamanlamasını; çoğaltma birikiminden (backlog) ve alındı bildirimlerinden ayrı olarak raporlar. Okuma hataları, boş bir kuyruk veya incelenmemiş bir düğüm gibi görünmek yerine kendi nedenlerini korur. Geçmiş onarımları, doğrulanan ve geri yüklenen sayıları ayrı ayrı gösterir; okunamayan bir mutabakat günlüğü uyarı olarak kalır. Aynı yorumlama `omnitron node check <id>` komutu üzerinden de kullanılabilir; bkz. [operasyonel tanılama](./diagnostics.md#rpc-connection-and-replication).

Tanılama, çoğaltma kanalını isteğe bağlı telemetri aktarıcısından (relay) ayırır. Güncel her düğüm kendi aktarıcı gözlemini sunar: bir denetleyici (controller) yerel bir veritabanı toplayıcısı raporlayabilir; bir çalışan (worker) ise açıkça **uygulanamaz** durumunu bildirir ve kalıcı çoğaltmaya işaret eder. Eski bir arka uçta eksik olan uç nokta, tıpkı kimlik doğrulama ve bağlantı hataları gibi **kullanılamaz** olarak kalır. CLI ve Console aynı sözleşmeyi yorumlar; verinin yokluğu hiçbir zaman uydurulmuş bir sağlıklı veya sıfır kayıplı okuma değerine dönüşmez.

Canlı mod `OmnitronLogs.streamLogs` uç noktasını yoklar; zaman aralıkları ve eski sayfalar ise `queryLogs` kullanır. Her ikisi de aynı düğüm, uygulama, seviye ve etiket filtrelerini uygular. Geçmiş sayfalama hem `from` hem de `to` sınırlarını dondurur ve her sayfada sınır satırını yeniden okur; geçmiş veriler imlecin altında kayarsa Console, kayıtları atlamak veya yinelemek yerine yenileme yapmanızı ister. Filtrelerin temizlenmesi, seçili proje ve yığın (stack) URL parametrelerini korur. Uygulama, düğüm ve mesaj araması görünür kalır. **Filtreler** bölümü etiketleri, seviyeleri, zaman aralıklarını ve kopyalanabilir CLI komutunu genişletir; üzerindeki sayaç, panel daraltılmış durumdayken bile etkin gelişmiş filtre gruplarını gösterir. Bu paneli daraltmak sorguyu sıfırlamaz. Dar ekranlarda mesajlar ayrı bir satırda yer alır ve yapılandırılmış üst veri içermeyen kayıtlar dahil olmak üzere Enter, Boşluk tuşu veya işaretçi ile genişletilebilir. Metin ve önem derecesi renkleri etkin açık veya koyu temayı izler.

Arama, depolanan kayıtlardaki birebir (literal) mesaj metniyle eşleşir. Seviye filtresi, hem canlı hem de geçmiş görünümlerinde seçilen her seviyeyle tam olarak eşleşir. Kaynağının tanınabilir bir önem derecesi sağlamadığı mesajları bulmak için `unknown` seçeneğini belirleyin. Uzak bir düğümde aynı seçim için `omnitron logs <app> --node <node> --level unknown` komutunu kullanın. `--level warn` gibi derecelendirmeli bir CLI filtresi ise daha yüksek önem derecelerini de içerir. Kaynak düğümünü ve yapılandırılmış üst verileri incelemek ve —bir `traceId` mevcut olduğunda— günlük filtrelerinizi kaybetmeden **İzler** görünümündeki ilgili dağıtık ize doğrudan geçmek için bir satırı genişletin.

Kopyalama denetimi, seçili uygulama/düğüm kapsamı için `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` komutunu sağlar. Arama, seviye ve zaman filtreleri bu temel komuta dahil edilmez; CLI `--grep` parametresi ise bir düzenli ifade (regular expression) alır. Seçili çalışma alanını kaybetmeden etkin günlük filtrelerini temizlemek için **Filtreleri temizle** düğmesini kullanın.

Rolü `OmnitronTelemetry.previewReset` ve `OmnitronTelemetry.resetHistory` izinlerini içeren yöneticiler, **Günlükler** sayfasında **Geçmişi sıfırla** seçeneğini de görür. Onay işlemi, elle yazılan bir onay ifadesiyle (`RESET LOGS` veya `RESET BOTH`) Prism'in `ReviewDialog` bileşenini kullanır ve [`omnitron telemetry reset`](./cli.md#telemetry-reset) komutuyla uyumlu olacak şekilde onay yanıtının kaybolması durumunda **Denetim kaydını kontrol et** seçeneğini sunar.

### Metrikler {#metrics}

**Metrikler** sayfası, CPU ve yerleşik bellek (resident memory) için 5 dakikalık, 15 dakikalık ve 1 saatlik pencerelerle Prism grafiklerini kullanır. Zaman dilimleri (bucket) sırasıyla 10 saniyelik, 30 saniyelik ve 1 dakikalık ortalamalardan oluşur. Zaman etiketleri tarayıcının yerel saat dilimini; bayt değerleri ise ikili birimleri (KiB, MiB, GiB) kullanır. CPU kullanımı %100 ile sınırlandırılmaz.

Sistem çalışma alanında kartlar denetleyicinin işlemlerini özetler. Bir projede ise **Uygulamalar** ile aynı envanteri kullanarak seçili yığınlardaki uygulamaları sayar. Geçmiş verileri metrik, uygulama ve raporlayan düğüm kimliğini korur. Uzak yığın takma adları (alias) yığın dağıtımlarından ve düğüm kayıt defterinden çözümlenir; başka bir makinedeki eşleşen bir uygulama adı dahil edilmez. Uygulama toplamları varsayılandır; alt işlem satırları isteğe bağlı olarak etkinleştirilir ve üst uygulama toplamlarına eklenmemelidir.

- Bir seri etiketini (chip) işaretçi veya klavyeyle seçerek gizleyip gösterebilir, etiketli CPU ve bellek kaynaklarını doğrudan karşılaştırabilirsiniz (mobil görünümlerdeki erişilebilir kompakt okumalar dahil).
- **Veri** sekmesi; son değer, ortalama, tepe değeri, örnek sayısı ve son örnek zamanını içeren klavyeyle kaydırılabilir bir tablo açar. Ortalama ve tepe değerleri, ham olay düzeyindeki uç değerleri değil, döndürülen zaman dilimlerini tanımlar.
- Eksik zaman dilimleri çizgide kesinti oluşturur. Boş bir pencere ile başarısız bir sorgu farklı durumlara sahiptir; başarısız yenilemeler görünür bir uyarı ile önceki grafiği korur.
- **Canlı** seçeneği 10 saniyelik yoklamayı kontrol eder. Elle yenileme her zaman kullanılabilir. Kapsam veya pencere değiştirildiğinde, Canlı modu duraklatılmış olsa bile bu seçim bir kez yüklenir.
- Günlük alımı açıkça arka plan servisi genelindedir. İsteğe bağlı **Günlük deposu** paneli, seçilen zaman penceresinden bağımsız olarak tüm projeler için kümülatif sayıları gösterir. Depo taraması yalnızca panel genişletilmişken ve otomatik olarak dakikada en fazla bir kez çalışır.
- `OmnitronTelemetry.previewReset` ve `OmnitronTelemetry.resetHistory` izinlerine sahip yöneticiler, denetleyici metrik geçmişini önizlemek ve kesmek için (`ReviewDialog` içinde `RESET METRICS` veya `RESET BOTH`) **Metrikler** üzerinden **Geçmişi sıfırla** seçeneğini açabilir; yanıtın bilinmediği durumlarda **Denetim kaydını kontrol et** seçeneği kullanılabilir.

Her iki çalışma alanında da paneller oluşturmak için [Pano Oluşturucu](#dashboard-builder) aracını kullanın. Buradaki CPU ve bellek grafikleri, projenin **Metrikler** sayfasıyla aynı saklanan gözlemleri kullanır.

### Topoloji {#topology}

**Çalışma Alanı** eylemi [hedef düzenleyiciyi](./topology.md) açar: sürümlendirilmiş taslaklar, yerleşim doğrulaması, bağlantı kanıtları ve gözden geçirilmiş onay süreci. Onaylanan hedefler, dağıtım ve yeniden başlatma yapılandırmasından ayrıdır; çalışma zamanı geçişleri düzenleyici tarafından yürütülmez.

`/topology` sayfası; `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` ve `OmnitronInfra.listContainers` üzerinden oluşturulan bir dağıtım diyagramıdır. Seçilen yığının makinelerini, uygulamalarını, sağlanan hizmetlerini ve ağ geçidini (gateway) gösterir. Kenarlar, gözlemlenen ağ trafiğini değil, beyan edilen hizmet sahipliğini/bağımlılıklarını temsil eder. Eksik bir okuma açıkça etiketlenir.

Grafik, her dağıtımı pencereye sığdırmak için küçültmek yerine okunabilir bir ölçekte açılır (bir kart sığdığında %100). Kompakt Prism kartları bir ad, durum ve temel okumaları gösterir; işlem listeleri, imaj tanımlayıcıları ve tam yapılandırma inceleme panelinde (inspector) yer alır. Bağımlılık grafikleri, net bir yönlendirme boşluğuna sahip tüketici/sağlayıcı şeritleri kullanır; dar ekranlarda tek sütuna dönüşür. Bağımlılık kanıtı olmayan grafikler kompakt bir ızgara düzeni kullanır. Bağlantılar inceleme paneli her bir bağlantının kanıtını açıklar.

Araç çubuğu düğüm araması, grafik ve liste görünümleri, yakınlaştırma, yerleşim kilidi, tam ekran ve yenileme işlevlerini sunar. **Grafiği sığdır** düğmesi tüm düğümleri gösterir. Okunabilir ölçeğe dönmek için yüzde değerine tıklayın. Kaydırmak için tuvali sürükleyin, yakınlaştırmak için kıstırma hareketi yapın veya kaydırırken Ctrl/Command tuşunu basılı tutun. Tuval odaklandığında ok tuşları kaydırma yapar, `+` ve `-` yakınlaştırıp uzaklaştırır, `0` grafiği sığdırır ve `1` okunabilir görünümü geri yükler. Mini haritanın görünüm alanı çevresinde bir iç boşluk (inset) bulunur ve bir inceleme paneli açıkken dahi tuvalde yeterli alan olduğunda görünür.

Bir kartı yeniden konumlandırmak için sürükleyin. Odaklanılan bir kart ok tuşlarıyla hareket eder. Daha uzağa taşımak için Shift tuşunu basılı tutun. **Düğüm konumlarını kilitle** seçeneği kazara hareket ettirmeyi önler. Yerleşimler, seçilen proje ve yığın için bu tarayıcıdaki yoklamalar ve sayfa yenilemeleri boyunca kalıcı olur. **Düğümleri düzenle** bu yerleşimleri temizler ve duyarlı (responsive) düzeni geri yükler. Bir düğümü aramak veya seçmek onu okunabilir bir ölçekte görünüm alanına getirir. Bir kartı taşımak yalnızca haritadaki konumunu değiştirir.

Beyan edilen bağlantılar ayrı portlar kullanır ve araya giren kartların etrafından kıvrılır. Paylaşılan bağımlılıklar ayrı hatlar kullanır. Aynı sütundaki kartlar arasındaki bağlantılar yanlarındaki boş alanı kullanır. Geniş tuvaller dağıtım gruplarını yan yana yerleştirir. Dar ekranlar tek sütun sunar. Doğrudan bağlantılarını vurgulamak için bir düğüm seçin veya bunları izole etmek için **Bağlantılara odaklan** seçeneğini kullanın. Kayıtlı kanıtlar için **Bağlantılar** sekmesini açın. Bir kart bir rotayı engellese bile ilişkisi bu listede erişilebilir kalır.

Bir düğüm seçmek, geniş pencerelerde grafiğin yanında bir inceleme paneli, dar pencerelerde ise bir modal sayfa açar. Prism sekmeleri mevcut genel bakış, bağlantılar, yapılandırma, metrikler ve günlükleri sunar. Yerel uygulamalar için CPU/bellek geçmişi, çekmece açıldığında uydurulan örneklerden değil metrik servisinden gelir. Okumalar yoklama ile güncellenir; kapsam değiştirmek eski seçimi temizler. Bilinmeyen ana bilgisayar kapasitesi bir gösterge (gauge) olarak çizilmez. Yerel yaşam döngüsü denetimleri Console izinlerini izler; uzak uygulamalar ise sahip oldukları yığın üzerinden yönetilmeye devam eder.

### Konteynerler {#containers}

Omnitron çalışma alanındaki `/containers` sayfası, kontrol düzlemi ve atanmamış
konteynerler dahil olmak üzere bu denetleyicinin Docker envanterini gösterir.
Bir projede **Tüm yığınlar**, o projeye ait yerel konteynerleri gösterir ve
uzak yığınlarına bağlantı verir. Yerel bir yığın seçimi, tabloyu kayıtlı
sahiplik etiketleriyle daraltır. **Yerel toplam**, bu kapsamdaki satırları
sayar.

Uzak veya küme yığını seçildiğinde, yığın ayrıntı sayfasındaki gözlemlerle aynı
şekilde düğüme göre gruplanmış salt okunur altyapı gösterilir. Kullanılabilir
her satır; bildirilen portları, yaşam döngüsü, sağlık durumu ve kurulumuyla
birlikte servisi ve konteyneri gösterir. Bir düğüm boş envanter bildirebilir.
Kullanılamayan bir envanter, kapsamını ve bildirilen nedeni gösterir. Çalışma
zamanı durumu henüz gözlemlenmemiş bildirimleri incelemek için
**Yapılandırılmış servisler** bölümünü genişletin.

Doğrudan erişim, eksik yığın konumlarını paylaşılan proje deposu aracılığıyla
yükler. Bilinmeyen konumlar yükleniyor durumunu gösterir; başarısız okumalar
hatayı açıklar ve **Yeniden dene** seçeneğini sunar. Sayfa, kullanılamayan yığın
üst verilerini hiçbir zaman uzak yığınların bulunmadığının kanıtı olarak ele
almaz. Durum çubuğu sürekli yenilemeyi yönetir ve eşzamanlı okuyucular tek bir
isteği paylaşır.

Envanter; gözlemlenen durumu, imajı, sağlık durumunu, yayımlanan portları ve
kapsamı gösterir. **Bildirilmedi**, sağlık durumunun doğrulandığı anlamına
gelmez. Bir satırdan günlükleri inceleyin. Başlatma, durdurma, kaldırma ve
günlük yükleme işlemleri; her mutasyonu incelenen konteynerin tam Docker
kimliğine (`expectedContainerId`) bağlar, etkilenen konteyner üzerinde
ilerlemeyi gösterir ve eski bir tıklamanın yeniden oluşturulmuş bir konteyner
üzerinde işlem yapmaması için eşzamanlı yinelenen eylemleri engeller. Bir yaşam
döngüsü isteğinden sonra Console, başka bir eylemi etkinleştirmeden önce
gözlemlenen envanteri yeniler. Zaman aşımı veya bağlantısı kesilmiş bir RPC,
onay bilgisinin alınamadığı anlamına gelir: işlem zaten tamamlanmış olabilir.
Console bu belirsizliği gösterir ve mutasyonu hiçbir zaman otomatik olarak
yeniden yürütmez. Yenileme de başarısız olursa tablo, ayrı bir okuma hatasıyla
birlikte son envanteri korur; yeniden denemeden önce geçerli durumu inceleyin.
Diğer hatalar bildirilen nedenlerini korur. Yaşam döngüsü eylemleri yine de
rollere ve sahipliğe uyar. **Salt okunur** göstergesi küme veya platform
kısıtlamalarını açıklar; nedenini incelemek için üzerine odaklanın.

### Dağıtımlar {#deployments}

Projeler genelindeki aktarımları ve kaydedilen başlatmaları görmek için sistem
çalışma alanında **Dağıtımlar** bölümünü açın. Tabloyu daraltmak için bir proje
veya yığın seçin. Bilinen bir sahibi olan kayıtlı yığın, o projenin yığınına
bağlantı verir. Geçerli durumunu incelemek için **Yığınlar**, bir derleme
seçmek için **Sürümler** veya tam olay geçmişi için **Denetim** bölümünü açın.

Varsayılan tablo, kaydedildiğinde kaynağı, aktörü ve sürümüyle birlikte yığın
başına en son kaydedilen başlatmayı gösterir. Şu anda neyin çalıştığını
kanıtlamaz. Ayrı eski uygulama tablosu, istenen sürüm etiketleri ve başarı
durumları bir yapıt dağıtımını doğrulamayan daha eski kayıtları korur. Eski
mutasyon yolu Console'da olduğu gibi RPC'de de devre dışı bırakılmıştır;
dağıtım veya önceki bir sürüme dönme işlemleri için sürüm/yığın iş akışını
kullanın.

Aktarım gözlemleri, içe aktarılan yapılandırmalar dahil olmak üzere seçili
projeyi ve yığını izler. Her satır düğümü, uygulamayı, son aşamayı ve tanılama
iletisini gösterir. **Aktarım ayrıntıları**, işlem kimliğini, gözlem zamanını ve
varsa sürüm kimliğini gösterir. Eski veya kesintiye uğramış bir gözlem,
tamamlanma durumunun bilinmediğini gösterir. Daha eski denetleyiciler, ayrı bir
genişletilebilir listeye sahip ilişkilendirilmemiş gözlemler döndürebilir.
Sayfa yalnızca geçerli kullanıcı için izin verilen görünümleri ister. CLI aynı
gözlemleri `omnitron stack progress` üzerinden sunar.

### Uyarılar {#alerts}

Tüm çalışma alanlarındaki uyarıları görüntülemek için genel gezinmede
**Uyarılar** bölümünü açın. Durum çubuğunda tetiklenen uyarı sayısı
gösterildiğinde, doğrudan `/alerts#firing` adresindeki **Aktif Uyarılar**
bölümüne gitmek için bu sayıyı seçin. Bu işlem bir proje çalışma alanından da
çalışır. Durum çubuğu bağlantısı; uyarı özetini, aktif uyarıları ve kuralları
okuma izni gerektirir.

Masaüstü ve sesli bildirimler, aktif uyarı okuma iznini kullanır. İlk başarılı
okuma, halihazırda tetiklenmekte olanları kaydeder. **Ayarlar** bölümünde
seçilen önem derecesindeki veya üzerindeki sonraki uyarılar, arka plan sekmesi
dahil olmak üzere herhangi bir sayfadan size bildirim gönderebilir. Erişimin
iptal edilmesi veya oturumun kapatılması bekleyen okumaları atar. Yeni
yetkilendirilen bir oturum, kendi aktif uyarı listesiyle başlar.

Aktif liste; önem derecesi, iletisi ve tetiklenme zamanıyla birlikte en son
tetiklenen 100 uyarıya kadar gösterir. Onaylanan bir uyarı, çözülene kadar
listede kalır. Bağlantıyı açmadan önce uyarılar temizlenirse bölüm, aktif uyarı
olmadığını gösterir. Bir uyarıyı onaylamak ve kuralını düzenlemek ilgili izni
gerektirir; kural güncellemeleri ve silme işlemleri iyimser bir
`expectedRevision` geçirir, böylece eşzamanlı düzenlemeler birbirinin üzerine
sessizce yazmak yerine temiz bir şekilde başarısız olur.

Birleşik bir **Bildirimler** çekmecesi (Prism'in `NotificationCenter` bileşeniyle
oluşturulmuştur), uyarı ve akış bildirimlerini tek bir akışta birleştirir ve
hesaba özel gizli okundu bilgilerini `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead` ve `daemon.inbox_changed` anlık olayı
aracılığıyla sekmeler arasında senkronize eder. İnceleme iletişim kutuları,
uzun envanterler kaydırılırken başlıkların ve onay eylemlerinin görünür kalması
için Prism'in `ReviewDialog` bileşenini kullanır.

### İşlem Hatları {#pipelines}

Tanımları düzenlemek için **İşlem Hatları** bölümünü, kaydedilmiş bir
çalıştırmanın adımlarını incelemek için **Çalıştırmalar** bölümünü açın. Seçili
çalışma alanı, tanımları geçerli hedeflerine göre ve çalıştırmaları kabul
sırasında kaydedilen hedeflere göre filtreler; çalıştırmaları doğrudan
arayabilir ve her çalıştırmanın orijinal otomasyon adını hedef kapsamıyla
birlikte inceleyebilirsiniz. Birkaç yığında hedefleri bulunan bir tanım,
eşleşen her çalışma alanında görünür. Yalnızca bir projeye sahip eski bir alındı,
o proje için **Tüm yığınlar** altında görünür. Kesintiye uğramış bir
çalıştırmadan hedefi kontrol etmek için **Uzak alındıları incele** veya incelenen
işi sürdürmek için **Kalan adımlara devam et** seçeneğini kullanın.

### İzler {#traces}

`/traces`, `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` ve
`OmnitronTraces.getServiceMap` tarafından desteklenen sistem kapsamlı dağıtık
iz görüntüleyicisidir. Bir günlük girdisinin `traceId` değerinden gidildiğinde,
gezinme bağlamı korunarak eşleşen izler tek bir sorguda doğrudan açılır ve
yüklenir. Hem liste hem de servis haritası RPC'leri 15 saniyelik bir yoklama
döngüsünde `Promise.allSettled` aracılığıyla paralel olarak çalışır (araç
çubuğu düğmesi veya `R` ile manuel yenileme yapılabilir), böylece bir uç
noktadaki hata diğer görünümü karartmadan bir uyarı gösterir.

Son iz listesini (`AdminDataTable` aracılığıyla sayfalanmış en fazla 50 eşleşen
iz) **Servis**, **İşlem** ve **Min. süre (ms)** ölçütlerine göre filtreleyin
veya tek tıklamayla tüm filtreleri sıfırlayın. Bir iz satırını genişletmek; her
bir span'in servisini, işlemini, göreli zaman çizelgesi çubuğunu, süresini ve
`ok` / `error` durum etiketini gösteren **SpanWaterfall** hiyerarşisini açar.
Listenin yanında yer alan **Servis Haritası**, kaynaktan hedefe çağrı sayılarını,
ortalama gecikmeyi ve hata yüzdesini (hata oranı %5'i aştığında vurgulanır)
tablolar.

### Düğümler {#nodes}

`/nodes` — filo düğüm envanteri. Düğüm başına:
- Durum, ana bilgisayar adı (hostname), son görülme zaman damgası.
- Çalışma süresi çubuğu (`getUptimeBar` tarafından desteklenen 90 günlük
  yeşil/sarı/kırmızı segmentler).
- En son kaydedilen sağlık denetimi zamanı, daha yavaş geçmiş toplamadan bağımsız
  olarak düğüm durumuyla birlikte yenilenir. Kullanılamayan bir geçmiş okuması
  son kanıtı korur ve bir uyarı gösterir.
- SSH bağlantı testi.
- Düğüm başına eylemler: boşaltma, kaldırma, düzenleme.
- Bir düğümün ana bilgisayarını, SSH portunu, kullanıcısını veya kimlik
  doğrulama yöntemini düzenlemek, girilen tüm SSH kimlik bilgisi taslaklarını
  temizler ve yeni hedef için listelenen bir anahtar veya parola açıkça
  seçilene kadar **Kaydet** düğmesini engeller; keşfedilen anahtarlar hiçbir
  zaman otomatik olarak seçilmez. Bir düğümü yeniden adlandırmak depolanan
  kimlik bilgilerini korur. Şifrelenmiş bir anahtarı değiştirmek, yeni bir parola
  tümcesi girmeyi veya depolanan parola tümcesini kaldırma seçeneğini açıkça
  işaretlemeyi gerektirir. Anahtar keşif erişiminin kaybedilmesi yalnızca
  anahtar ve parola tümcesi alanlarını temizler.
- **Tanıla**; küme katılımını, sağlıksız düğüm uygulamalarını (eski başarılı
  sonuçları güncel gibi sunmak yerine bayat hazırlık denetimlerinin süresini
  doldurarak) ve o arka uç tarafından duyurulan alıcı işlemlerini bildirir;
  sağlıksız düğüm filtreleri, kapsamlı tanılamalar incelenirken odağı korur.
  Daha eski bir arka plan programından eksik kalan katılım kanıtları bilinmiyor
  olarak gösterilir.

**Düğümler → Yönetilen arka uç güncellemeleri** bölümünde bir yönetici, derleme
ve sunucu sırasını seçer. **Denetleyici kataloğundan hazırla**, eşleşen
mühürlenmiş bir çalışma zamanını her sunucuya dağıtır. Hazırlık hemen bir
bağlantı döndürür ve nitelendirme ilerlemesini gösterir. **İncelenen planı
uygula** seçeneğini seçmeden önce her sunucunun adayını, sahibini ve geri alma
hedefini inceleyin. Görüntüleyiciler neyin tamamlandığını ve yürütmenin nerede
durduğunu görmek için alındıyı yeniden açabilir. Yapıt hazırlama, CLI
komutları ve kurtarma için [filo devri](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
bölümüne bakın.

### Yedeklemeler {#backups}

Mutasyon çalıştırmadan yedekleme kapsamını, arşiv kayıtlarını ve işlem
alındılarını incelemek için **Altyapı → Yedeklemeler** (`/backups`, sistem
kapsamı) sayfasını açın. Sayfa `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` veya `OmnitronBackups.listOperations`
uçlarından en az birini gerektirir. Her sekme açılışta manuel bir **Yenile**
düğmesiyle bağımsız olarak yüklenir ve bir okuma başarısız olursa önceki
satırları gizler:

- **Kapsam** (`getBackupStatus`): kabul duraklatma veya onaylanmamış işlem
  uyarıları, yapılandırılmış zamanlamalar (sonraki çalıştırma, son geçiş
  sonucu, başarısızlıklar, atlanan ve hariç tutulan sayılar), zamanlanmış hariç
  tutmalar ve yığın başına kapsam.
- **Arşivler** (`listBackups`): eski kaydedilmemiş kaynakları ve nesne gövdesi
  kapsamını açıkça belirterek UTC tarihi ve boyutuyla birlikte kaynak,
  veritabanı, paket (bucket) veya arşiv kimliğine göre aranabilir tablo.
- **İşlemler** (`listOperations`): işlem kimlikleri ve
  `Reviewed · outcome still unknown` durumları dahil olmak üzere bekleyen ve
  incelenmiş yedekleme/geri yükleme alındıları.

Görüntülenen arşiv kayıtları ve zamanlama adları denetleyici dizininden gelir;
hedefe erişilebilirliği doğrulamazlar veya geri yükleme hazırlığını
kanıtlamazlar. Mutasyonlar ve operasyonel kurtarma için
[`omnitron backup`](./cli.md#backups) komutunu kullanın.

### Projeler {#projects}

`/projects` sistem kapsamlı proje kayıt defteridir; sekme görünür olduğu sürece her 15 saniyede bir yenilenir ve üst çubuktaki çalışma alanı değiştirici ile yansıtılır. Kayıtlı projeleri ada veya yola göre arayın; her kart projenin görünen adını ve kayıt defteri tanımlayıcısını, etkin ve toplam kayıtlı stack sayılarını (birincil ve içe aktarılan yapılandırma kaynaklarını ayırarak), mutlak dizin yolunu, etkinleştirilmiş stack'leri ve kayıt süresini gösterir; kartı seçmek o projenin çalışma alanını açar. Kayıt düzenlemeleri, proje üst verileri eşzamanlı olarak değiştiğinde bayat incelemelere karşı koruma sağlar.

Kullanılabilir eylemler `OmnitronProject` izinlerini izler:

- **Proje oluştur** (`reviewProjectCreation` ve `createProject`) — incelenmiş bir
  başlangıç projesinin iskeletini oluşturur.
- **Mevcut projeyi ekle** (`addProject`) — Omnitron yapılandırması içeren mevcut bir
  depo dizinini kaydeder (`omnitron init --existing --check` ile önizledikten sonra).
- **Stack'leri içe aktar** (`importConfiguration`) — alt dizin stack yapılandırmalarını
  seçili projeye ekler.
- **Proje ayarları** (`updateProject`) — kayıtlı depo yolunu günceller ve ekli stack
  yapılandırmalarını listeler.
- **Projeyi kaldır** (`removeProject`) — diskteki hiçbir dosyayı silmeden projenin
  kaydını kaldırır. `runningStacks > 0` olduğu sürece, projedeki tüm çalışan stack'ler
  durdurulana kadar kaldırma işlemi devre dışı kalır.

### Sistem {#system}

Bir daemon çalıştıran ana makineyi incelemek için `/system` sayfasını açın. Rolünüz uzaktan okumalara izin verdiğinde **Ana Makine**, bağlı daemon'ı veya kayıtlı bir mesh düğümünü seçer. Seçili düğüm ve ayrıntı sekmesi URL'de yer alır. Her okuma, raporlayan ana makineyi, toplama zamanını ve süresini belirtir. **Canlı**, sekme görünür olduğu sürece her beş saniyede bir yoklama yapar. Değerleri karşılaştırmak için duraklatın veya tek bir gözlem için **Sistem anlık görüntüsünü yenile** seçeneğini kullanın.

Omnitron 0.4.15'te, seçili ana makine bir arıza bildirdiğinde **Depolamayı incele** donanım okumalarını açar. **Depolama** sekmesinde donanım durumu ve dosya sistemi kapasitesi birbirinden bağımsız olarak görünür kalır. Bir dosya sisteminde bol miktarda boş alan olsa bile kaç mirror üyesinin senkronize durumda olduğunu görebilirsiniz. Bkz. [Bozulmuş bir mirror'ı tanılama](diagnostics.md#host-storage-health).

Denetleyici, kimliği doğrulanmış mesh üzerinden seçili düğümden kendi anlık görüntüsünü ister. Her iki ucun da bu okumayı desteklemesi gerekir. Eski bir düğüm mesh kimlik bilgisini reddederse sayfa, düğümün adını ve kontrol edilmesi gereken izni belirtir. Bir `viewer` düğüm seçebilir. Düğüm kimlik bilgisi yalnızca kendi ana makinesi adına yanıt verebilir.

CPU yükü, ayrılmış bellek, en dolu bağlama noktası ve ağ aktarım hızı kompakt bir özet paylaşır. **Genel Bakış** ana makine ve daemon çalışma süresini, süreç belleğini, raporlanan derlemeyi ve genişletilebilir çekirdek başına yükü içerir. **Depolama**, raporlanan tüm bağlama noktalarını kullanım oranına göre kullanılabilir baytlarıyla birlikte listeler. **Ağ**, raporlanan harici arayüzleri her iki IP ailesi ve bağlantı hızıyla birlikte listeler. Güncel eşlerde (peer) örnekler kullanılabilir hale geldiğinde hız değeri etkin harici arayüzleri toplar. Daha eski eşler kendi özgün ağ örnekleme kapsamlarını raporlar.

Kısmi bir anlık görüntü eksik olan her toplayıcıyı ve nedenini adlandırır. Erişilemeyen bir eş, bir uyarı ile birlikte kendi son gözlemini korur. Ana makine değiştirmek önceki okumayı temizler. 15 saniyeden eski bir anlık görüntü bayat olarak işaretlenir. 15 saniyeden fazla ileride olan bir uzak saat ayrı olarak raporlanır. CLI ve ajanlar aynı anlık görüntüyü `omnitron --json system --node <id>` ile alabilir.

### Pano Oluşturucu {#dashboard-builder}

`/dashboard-builder` sayfasını açın, bir pano seçin ve ardından **Düzeni düzenle** seçeneğine tıklayın. **Panel ekle**, uygulama sayıları ve kaynak toplamları, saklanan CPU veya bellek geçmişi, hatalar ve yeniden başlatmalar, denetleyici çalışma zamanı ya da tetiklenen uyarılar arasından seçim yapmanızı sağlar. Başlığı, genişliği ve isteğe bağlı tam uygulama adını belirleyin. Bir uygulama paneli seçili proje ve stack'i izler. Denetleyici panelleri kapsamlarını açıkça belirtir.

Bir paneli düzenlemek, daha öne veya arkaya taşımak (eşzamanlı düzen değişikliklerine karşı çakışma korumalı doğrudan klavye taşımaları dahil) ya da kaldırmak için panelin seçeneklerini kullanın. Bu eylemler klavyeden de çalışır. Kartlar dar ekranlarda tek sütuna yeniden akar. Bir grafiğin **Veri** eylemi arkasındaki kesin gözlemleri açar. Geçmiş grafikleri özgün zaman damgalarıyla saklanan örnekleri kullanır. Eksik örnekler boşluk bırakır. Kullanılamayan bir kaynak veya eksik izin, etkilenen panelde görünür. Başarısız bir uyarı isteği sıfır sayısına dönüşemez.

**Canlı** duraklatılmışken başka bir veri kaynağı veya geçmiş penceresi seçmek bunu bir kez okur. **Yenile** başka bir gözlem ister.

**Pano seçenekleri → Ayarlar** adı, yenileme aralığını ve geçmiş penceresini değiştirir. **Yeni pano** boş bir pano başlatır. **Çoğalt** bağımsız bir düzen oluşturur. **Düzeni dışa aktar** ve **Düzeni içe aktar**, tarayıcılar arasında sürümlenmiş JSON aktarır. İçe aktarmalar düzeni doğrular ve ayrı bir pano oluşturur. Düzen değişiklikleri bu tarayıcıda kaydedilir. Depolama yazmayı reddederse kapatmadan önce oturum düzenini dışa aktarın. Belge panel tanımlarını ve filtreleri içerir. Ölçümler ve izinler alıcı Console'dan gelir.

### Ayarlar {#settings}

`/settings`, oturum açmış hesap ve tarayıcıya yerel uyarı tercihleri için dört Prism sekmesi kullanır:

- **Genel** — **Arka uç çalışma zamanı** kartıyla (`BackendRuntimeCard`) birlikte
  geçerli hesap profilini (kullanıcı adı, görünen ad, rol, kullanıcı kimliği) görüntüler.
- **Güvenlik** — `OmnitronAuth.changePassword` çağrılmadan önce istemci tarafında
  `consolePasswordError` ile doğrulanan self-servis parola değişikliği.
- **Oturumlar** — `OmnitronAuth.getActiveSessions` üzerinden etkin oturumları listeler,
  `current` oturumu işaretler, geçerli olmayan tekil oturumları `OmnitronAuth.signOut`
  aracılığıyla iptal eder ve birden fazla başka oturum etkin olduğunda **Diğer Tümünü İptal Et**
  seçeneğini sunar.
- **Bildirimler** — masaüstü bildirimleri (etkinleştirildiğinde tarayıcı `Notification`
  izni ister), sesli uyarılar ve minimum önem eşiği (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`) için tarayıcıya yerel (`localStorage`) anahtarlar.

Tema seçimi (**Açık**, **Koyu**, **Sistem temasını kullan**), ayrı bir Ayarlar
sekmesi yerine üst çubuktaki **Hesap** menüsünde yer alır.

## Kimlik doğrulama akışı {#auth-flow}

```mermaid
sequenceDiagram
  participant U as User
  participant W as Webapp
  participant D as Daemon
  participant A as OmnitronAuth

  U->>W: visit /
  W->>W: AuthGuard checks token
  alt no token
    W->>U: redirect to /auth/sign-in
    U->>W: enter credentials
    W->>D: HTTP POST /netron/...
    D->>A: signIn(credentials)
    A-->>D: { token, sessionId, roles }
    D-->>W: response
    W->>W: store token<br/>redirect to /
  end
  W->>D: every subsequent call carries Authorization: Bearer ...
  D->>A: validateToken(token)
  A-->>D: claims | reject
```

Erişim belirteci, `sessionStorage` içinde `omnitron_token` anahtarı altında tutulur
(Prism'in `SessionTokenStorage` sınıfı aracılığıyla). Oturum kapatma bu değeri temizler
ve `OmnitronAuth.signOut({ sessionId })` çağrısını yapar. `signIn`, `validateToken`,
`validateSession`, `refreshSession` ve `signOut` yöntemleri anonim aktarım erişimi
tanımlar. Oturum kimlikleri taşıyıcı kimlik bilgisi olarak kalır; kimliği doğrulanmış
oturum kapatma ek olarak sahipliği denetler.

## Kullanıcı arayüzünde RBAC {#rbac-in-the-ui}

Web uygulaması, `OmnitronAccess.describe()` aracılığıyla daemon'ın üç insan rolünü (`viewer`, `operator`, `admin`) kullanır. Yanıt, etkin RPC dekoratörlerinden ve yetkilendirme kurallarından oluşturulur. Tarayıcıda bağımsız olarak tutulan bir rol matrisi yoktur.

| Yüzey | Davranış |
| --- | --- |
| Gezinme ve korumalı sayfalar | Yalnızca destekleyen okuma yöntemi verildiğinde gösterilir (`/audit` hem `OmnitronAudit.available` hem de `OmnitronAudit.list` gerektirir; proje `/pipelines` sayfası `OmnitronPipelines.listWorkspace` gerektirir; `/backups` herhangi bir `OmnitronBackups` okuma izni gerektirir) |
| Değişiklik denetimleri ve iletişim kutuları | İlgili RPC yeteneği bulunmadığında gizlenir |
| Erişim | Geçerli hesabın yöntem izinlerini gösterir; yönetici hesap denetimleri kendi izinlerini gerektirir |
| SSH çalışma alanı | Yalnızca yönetici içindir; her işlemde canlı oturum ve sahiplik denetimleri uygulanır |
| Ayarlar | Geçerli hesap/oturum tercihleri ve parola değişiklikleri |

`useAccess()` ve `Can` tür güvenli `service.method` yeteneklerini tüketir; `AccessBoundary` ise Prism'in yalnızca koruma amaçlı kimlik doğrulama girişini kullanır. Eksik veya başarısız doğrulama hiçbir yetki vermez. Daemon her isteği bağımsız olarak uygular. Sınırlar ve genişletme noktaları için bkz. [Console erişimi](./access.md).

## Gerçek zamanlı olay akışı {#real-time-event-flow}

Web uygulaması canlı güncellemeler için `OmnitronEvents` kullanır:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.status', 'metric.tick', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.status', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe(subscriberId)
```

Console, tek bir Netron API'si için iki aktarım kullanır. `OmnitronLogs.queryLogs` ve `OmnitronNodes.getKernelRollout` gibi tür güvenli çağrılar `/netron/` altındaki HTTP aktarımını kullanır. Anlık iletilen (push) olaylar `/ws` adresindeki WebSocket aktarımını kullanır. Tarayıcı kendi Netron eşinin kimliğini doğrular ve `OmnitronEvents` üzerinden abone olur.

Web uygulaması, paylaşılan gerçek zamanlı depoyu besleyen tek bir `DaemonWsClient`
(`src/netron/ws-client.ts`) üzerinden abone olur. Durum çubuğu, Erişim, Dosyalar
veya Terminal sayfalarına doğrudan giriş dahil olmak üzere kimliği doğrulanmış
Console boyunca bir abonelik tutar. Sayfa abonelikleri aynı bağlantıyı paylaşır;
bir sayfadan ayrılmak durum çubuğunun bağlantısını kesmez.

**Canlı**, hem kimlik doğrulamanın hem de olay aboneliğinin başarılı olduğu anlamına gelir.
**Yoklama**, anlık iletimin kullanılamadığı ve güncellemelerin sınırlı yoklama ile
sağlandığı anlamına gelir. Son tüketiciyi serbest bırakmak bağlantı durumunu anında
sıfırlar; önceden bağlı olan bir sayfa geride bayat bir Canlı göstergesi bırakamaz.
Oturum kapatma ve iptal edilen oturumlar aboneliklerini kapatır. Bu kurallar tüm
yetkili roller için geçerlidir.

## Derleme / çalıştırma modları {#build--run-modes}

### Geliştirme modu {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC istemcisi göreli bir `baseUrl` kullanır; bu nedenle Vite geliştirme sunucusu onun adına daemon'a vekil sunucu (proxy) görevi görür (bkz. `vite.config.ts`): `/netron/*` → `http://localhost:9801` (daemon HTTP) ve `/ws` → `:9802` üzerindeki daemon Netron WebSocket aktarımı. Daemon'ın halihazırda çalışıyor olması gerekir (`omnitron up`).

Geliştirme sunucusu kasıtlı olarak `9800`–`9803` aralığının dışında, `9810` portunda çalışır. Eskiden daemon'ın WebSocket portu olan `9802`'yi isterdi; bu yüzden iletişim kurmak için var olduğu daemon çalışırken başlatılamazdı ve kendi `/ws` vekili yine kendisine işaret ederdi. Üretim derlemesine karşı kullandığınız hesapla oturum açın — `001_initial_schema` geçişi, daemon ilk kez başlatıldığında parolası `admin` olan tek bir `admin` kullanıcısı oluşturur ve dışa açılmadan önce parolanın Ayarlar → Güvenlik üzerinden değiştirilmesi gerekir. Bu başlangıç hesabı kullanımda olduğu sürece Console başlangıcı geri döngü (loopback) adresine düşer. Bir ana düğüm (master), kimlik bilgisi denetimi başlangıç parolasının artık kabul edilmediğini doğrulayana kadar genel TCP/HTTP/WebSocket kaydını reddeder; denetimin kullanılamadığı durumlarda da yayınlamayı reddeder.

### Üretim derlemesi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Derlenen paket `webapp/dist/` dizinine çıkar. Doğrudan daemon tarafından **sunulmaz** — `omnitron webapp start`, `dist/` dizinini bağlayan, bunu `:9800` portunda sunan ve `/netron/*` isteklerini daemon'ın HTTP dinleyicisine (`:9801`), `/ws` isteklerini ise WebSocket aktarımına (`:9802`) ters vekil (reverse-proxy) ile yönlendiren bir `omnitron-nginx` konteyneri başlatır.

Çalışan bir nginx konteyneri bu dizini doğrudan okuyabilir. Console trafik sunarken doğrulama yapmak için Omni depo kök dizininden [yalıtılmış derlemeyi](#publishing-console-updates) kullanın. Çıktı dizini yeni olmalıdır.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Bir değişiklik RPC servisleri eklediğinde arka ucu ve ön ucu birlikte etkinleştirin. `OmnitronAccess` ve `OmnitronTerminal` ana düğüm (master) başlangıcı sırasında kaydedilir; tarayıcı varlıklarını kopyalamak bunları etkinleştiremez. Daemon yeniden başlatmasını denetlenen iş yüklerine göre planlayın, yeni servisleri CLI üzerinden doğrulayın ve ardından sunulan varlıkları değiştirin. Geri alma (rollback) için önceki ön ucu erişilebilir tutun.

Yeniden başlatmadan önce yalnızca toplam çevrimiçi sayıyı değil, her uygulamanın durumunu ve alt süreç (child-process) durumunu da kaydedin. Yerel yürütülebilir dosyaların hâlâ mevcut olduğunu, kurulu bağımlılık grafiğinin hedeflenen Titan örneğini çözümlediğini ve değişmez çalışma zamanı (immutable runtime) kontrollerinin geçtiğini doğrulayın. Uzun süre çalışan süreçler, disk üzerindeki bağımlılıkları yeni bir başlangıçla uyumsuz hale geldikten sonra bile sağlıklı kalmaya devam edebilir.

Önceki arka ucu, ön ucu, yapılandırmayı, tutarlı veritabanı anlık görüntüsünü, kilit dosyalarını (lockfiles) ve gerçek bağımlılık yapıtlarını koruyun. Tek başına bir kaynak revizyonu veya karma (hash) bildirimi, arşivlenmemiş bir geliştirme bağlantılı (development-linked) çalışma zamanını yeniden oluşturamaz. Yeni bağımlılıkları kabul etmek için bir deneyin eski bütünlük karmasını değiştirmeyin; ayrı bir devam kaydı oluşturun ve önceki sonuçlarını saklayın.

Etkinleştirmeden sonra `omnitron access show` ile etkin izinleri doğrulayın, önceden çalışan her süreci temel durumla karşılaştırın ve süreç durumuna ek olarak uygulama sağlığını da kontrol edin. Yönetici, operatör ve izleyici görünümlerini, oturum iptalini ve bağımsız olarak doğrulanmış bir SSH bağlantısını test edin. Güven değişikliklerinin ve terminal yaşam döngüsü olaylarının Denetim (Audit) kaydında göründüğünü doğrulayın. Doğrulama sonrasında geçici test hesaplarını kaldırın ve test kabuklarını kapatın.

### Web uygulamasını açma {#open-the-webapp}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | Paketi derler (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Statik dosyaları ve ağ geçidini sunan `omnitron-nginx` konteynerini başlatır (`-f`/`--force` yeniden oluşturur) |
| `omnitron webapp stop` | Nginx konteynerini durdurur ve kaldırır |
| `omnitron webapp status` | Console konteynerinin çalışır / sağlıklı durumda olup olmadığını raporlar |
| `omnitron webapp open` | Çalışan web uygulamasını sistem tarayıcısında açar (durdurulmuşsa önce başlatır) |

Tüm Console yaşam döngüsü komutları, ilerleme metni olmadan tek bir yapılandırılmış sonuç döndüren `--json` seçeneğini destekler. Başarılı bir başlangıçtan sonraki bir takip adımının başarısız olması, Console'un tekrar durdurulduğunu ima etmek yerine `outcome: "applied"` olarak raporlanır. Gözlemlenen konteyner durumunu incelemek için `omnitron --json webapp status` komutunu kullanın; bkz. [CLI çıktısı ve yaşam döngüsü sonuçları](./cli.md#webapp-console-ui).


## Proje değiştirici {#project-switcher}

Üst bilgi çubuğu, geçerli URL tarafından adlandırılan çalışma alanını gösterir. Bir projeyi yeniden ziyaret etmek için çalışma alanı menüsünü kullanın. Başka bir projeye giden bir bağlantıyı açmak, yeni bir sekmede bile olsa sizi kaynağın sahibine götürür. Tarayıcının Geri düğmesi önceki adrese ve onun yığın (stack) filtresine döner.

## Boş ve kullanılamayan veriler {#empty--error-states}

Sıfır kayıtla tamamlanan bir envanter boş durum (empty state) görüntüler. İlk okuma başarısız olduğunda hatayı ve bir yeniden deneme eylemini gösterir. Önceki bir başarının ardından yenileme başarısız olursa, son gözlemi koruyan sayfalar bunu bayat (stale) olarak etiketler. Erişim reddi, etkilenen görünümdeki korumalı okumaları temizler. Önceki görünümden geç gelen bir yanıt görünümü yeniden dolduramaz. Yeniden denemeden önce geçerli çalışma alanını ve izni kontrol edin.

## Performans özellikleri {#performance-characteristics}

- **Kod bölme (Code-splitting)** — her sayfa `React.lazy` ile yüklenir.
- **HMR** — Vite + SWC; geliştirme modunda anlıktır.
- **Yoklama + itme (Polling + push)** — sayfalar daemon'ı belirli aralıklarla yoklar ve paylaşılan `zustand` gerçek zamanlı deposu itilen olayları uygular; TanStack/React Query önbellek katmanı yoktur. `usePolledResource` ve `usePollingEffect`, yoklamayı `useLayoutEffect` içinde bağlar (geri çağırma referanslarını yalnızca kesinleşmiş render'lardan sonra güncelleyerek); böylece React `<Suspense>`, bir görünüm askıya alındığında veya gizlendiğinde zamanlayıcıları keser ve arka plan okumalarını duraklatır, bağlı envanter okuyucuları ise yerleşim aşaması yoklamaları sırasında kullanılabilir kalır.
- `OmnitronEvents` aboneleri için **WebSocket** — sekme başına bir `DaemonWsClient` soketi.

## Yeni bir sayfa ekleme {#adding-a-new-page}

1. Sayfayı `src/pages/` altına koyun ve tembel (lazy) rotasını `src/routes/index.tsx` içinde kaydedin.
2. Sayfanın sistem veya proje kapsamını, gerekli RPC izinlerini ve yığın filtresi desteğini `src/routes/navigation.tsx` içinde bildirin. Kenar çubuğu, komut paleti ve rota koruyucusu (route guard) aynı tanımı okur. Kaynaklara giden bağlantılar için paylaşılan çalışma alanı URL oluşturucusunu kullanın.
3. `src/netron/client.ts` içindeki tipli Netron servisi üzerinden okuma yapın. Proje verileri için paylaşılan envanteri, bağımsız olarak yenilenen okumalar için ise `usePolledResource` kancasını yeniden kullanın.
4. Doğrudan girişi, çalışma alanı değişikliklerini ve sayfayı kullanabilen en düşük ayrıcalıklı rolü test edin.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Sırları `localStorage` içinde saklamak.** Yalnızca kimlik doğrulama belirtecini (auth token) kullanın; gerçek sırlar için doğru yer daemon'ın `OmnitronSecrets` servisidir.
- **Abone olmak yerine yoklama yapmak.** `OmnitronEvents` değişikliği zaten yayımlıyorsa onu kullanın — daemon'ı birçok RPC gidiş-dönüşünden kurtarır.
- **`AuthGuard` korumasını atlamak.** Korumalı her rota `<AuthGuard>` sarmalayıcısının altında yer almalıdır; sayfa bazında geçici kimlik doğrulama kontrolleri tutarsızlığa yol açar.
- **Daemon'ı doğrudan `fetch` ile çağırmak.** `src/netron/client.ts` içindeki tipli servis vekillerini kullanın — bunlar taşıyıcı belirteci (bearer token) taşır ve daemon DTO'larından uçtan uca tipler sağlar.

## SSH ve rol yönetimi {#ssh-and-role-administration}

[SSH çalışma alanı](./terminal.md); bağımsız terminal sekmeleri, bölünmüş görünüm, arama, yapıştırma incelemesi ve Xec üzerinden paylaşılan bir CLI/arka uç yaşam döngüsü sağlar. Tembel olarak yüklenir ve ilk kullanımdan sonra gezinme boyunca bağlı (mounted) kalır.

[Erişim](./access.md), çalışan daemon'ın politikasını her insan rolüne gösterir. Yöneticiler hesap oluşturabilir, rolleri değiştirebilir ve oturumları iptal edebilir. Hesap değişiklikleri ve denetim satırları birlikte işlenir (commit); hesap dizini sorguları hiçbir zaman parola karmalarını veya ikinci faktör sırlarını döndürmez.

## Kompakt gezinme ve kaydırma {#compact-navigation-and-scrolling}

Console sayfaları konum ve gezinme için tek bir içerik haritası (breadcrumb) izi kullanır. Erişilebilirlik amacıyla gizli bir birinci düzey başlık ve tarayıcı sekme başlığı sayfa adını korur. Üst düzey adımlar istemci tarafı yönlendirme kullandığından bölümler arasında gezinmek bağlı çalışma alanlarını ve bunların SSH oturumlarını korur. Sayfa eylemleri gezinme izinin yanında kalır; içerik başlıkları ise kartları ve alt bölümleri tanımlamayı sürdürür.

Etkin kenar çubuğu öğesi, açık kaynağın ait olduğu bölümü tanımlar. Üst içerik haritası adımları operatörün okuyabileceği envanterlere bağlantı verir. Tarayıcının Geri düğmesi, yönlendiren sayfayı özgün çalışma alanı ve filtresiyle birlikte geri yükler.

Uygulama kabuğu kullanılabilir görünüm alanının tamamını kaplar. Üstbilgisi, gezinme alanı ve durum çubuğu pencere içinde sabit kalırken standart sayfalar ana bölgede kaydırılır. SSH bölmeleri ve topoloji tuvali kendi iç kaydırma davranışını yönetir. Durum çubuğu, dar ekranlarda bağlantı ve uygulama sağlığını koruyarak ikincil ayrıntıları aşamalı biçimde gizler. Prism tema belirteçleri terminal arka planı, metin, imleç ve seçim renklerini sağlar.


### İşlemler için geri bildirim {#feedback-for-operations}

Kullanıcı tarafından tetiklenen işler doğrudan eylem noktasında anında yanıt verir. Console'un ortak
`OperationStatus` bileşeni işlem adını, ilgili bağlamı ve geçen bekleme
süresini gösterir; MUI yükleme düğmeleri yinelenen gönderimleri engeller. On saniyenin ardından
durum, hâlâ onay beklendiğini açıkça belirtir. Bunlar ilerleme tahmini değil, bekleme
göstergeleridir. Ekran okuyucular her saniye sesli güncelleme yapmadan işlem durumunu
alır; azaltılmış hareket (reduced-motion) tercihlerine saygı gösterilir.

SSH bağlantısı/kapatılması, dosya açma ve kaydetme, aktarım denetimleri, hesap ve
rol değişiklikleri, yığın içe aktarımları, topoloji okumaları/planları/değişiklikleri, otomasyon tanımı
kayıtları, sürüm temizliği ve elle düğüm yenileme bu geri bildirimi kullanır. Hatalar,
işlemin istendiği iletişim kutusunda veya çalışma alanında kalır. Değişiklik işlemleri
otomatik olarak yeniden denenmez. Bir istek zaman aşımı, uzak işlemin
başarısız olduğunun veya iptal edildiğinin kanıtı olarak gösterilmemelidir.

Arka plan yenilemesi sırasında geçerli yetkili görünüm son
başarılı okumayı koruyabilir. Doğrudan tetiklenen bir yenileme kendi bekleme durumunu gösterir. Aktarımlar,
arka plan servisinden (daemon) gelen bayt/dosya ilerlemesini tutar; yayınlanmayı bekleyen bir yükleme,
yalnızca tüm baytlar iletildiği için tamamlandığı anlamına gelmez.

Her yeni eylem için tasarım sözleşmesi aynıdır: anında alındı bildirimi,
gerçekçi bir bekleme durumu, onaylanmış bir sonuç veya eyleme geçirilebilir bir hata ve isteğe bağlı
ayrıntılar. Birincil geri bildirimi başlatan denetimin yanında tutun; yinelenen
afişlerden ve iletişim kutularından kaçının. Bilinmeyen tamamlanma durumu ayrı bir durumdur; hiçbir zaman başarı veya
uydurulmuş bir yüzde değildir. Klavye odağı ve erişilebilir durum duyuruları
ek bir etkileşim modu değil, eylemin ayrılmaz bir parçasıdır.

CLI ve ajanlar, Console ile aynı sonuç kategorilerini ve tanılama kimliklerini (diagnostic ID) almalıdır.
HTTP RPC'de kararlı sayısal hatalar; reddedilen erişimi (403), kaybedilen
kimliği (401), çakışmaları (409) ve erişilemeyen yetkiyi (503) ayırt eder. Ne bir yükleme göstergesi
ne de İngilizce bir hata metni bir otomasyon sözleşmesi değildir.

### Genişletilmiş bir günlük olayını okuma {#reading-an-expanded-log-event}

Genişletilmiş bir olay, seçilen satırı ince ayırıcılarla ayrılmış dar bir düzey
vurgusu ve hizalanmış bağlamla tek bir yüzey üzerinde sürdürür. Çok satırlı iletiler
satır sonlarını korur ve uzun belirteçler görünüm alanı içinde alt satıra sarılır. Dar pencerelerde
ileti zaman, uygulama ve düzey bilgilerinin altına taşınır ve üstveri alanları alt alta sıralanır.

Satır üzerindeyken **Enter** veya **Space** tuşu olayı genişletir. **Escape** olayı daraltır ve
odağı açma/kapama denetimine geri döndürür. Uygulama alanları, olay ve yakalama zamanları,
kaynak akışı, iz (trace) ve etiketler bir JSON kartı açmaya gerek kalmadan okunabilir durumda kalır.
**Raw event**, yakalama sırası ve alındı üstverisi dahil olmak üzere eksiksiz özgün kaydı gösterir.
**Copy JSON** bu kaydı kopyalar ve pano hatası durumunda seçilebilir metin yedeğiyle
hata bildirir.

### Tablolar, filtreler ve katmanlar {#tables-filters-and-overlays}

Ortak Prism `Table` ve `AdminDataTable` bileşenleri yatay kaydırmayı `TableViewport` içinde
tutar. Klavyeyle kaydırmak için adlandırılmış bir tablo bölgesine odaklanın; `onRowClick` içeren
satırlar iç içe geçmiş bağlantıları veya düğmeleri engellemeden Enter ve Space tuşlarını da kabul eder.
Sayfalama, kaydırılan satırların dışında kalır ve kapsayıcısı daraldığında yeniden düzenlenir.
`maxHeight` sayfalama yerine yalnızca satırları sınırlar. Console,
geniş operasyonel tabloların sütunlarını pencereye sıkıştırmak yerine okunabilir bir asgari genişlik tanımlar.

Denetim (Audit), projeler genelindeki kontrol düzlemi eylemlerinin yalnızca yöneticilere açık bir geçmişidir;
çalışma alanı seçicisi bunu daraltmaz. Kaynak, eylem ve aktör filtreleri
açıkça belirtilir. Her satır kompakt bir zaman damgası, eylem, sonuç ve aktör gösterir.
Uygulama günlükleriyle aynı alan oluşturucusu aracılığıyla tam zamanı, kaynağı, kökeni ve
yapılandırılmış ayrıntıları okumak için tıklama, Enter veya Space ile satırı genişletin. Escape
ayrıntıları daraltır. Uzun tanımlayıcılar satır içinde alt satıra sarılır.

Aktör rozetleri **Local client** (özel Unix soketi üzerinden kabul edilen `omnitron-local`,
CLI veya MCP), **System** (arka plan servisinin kendi eylemi), **Service** (başka bir kontrol düzlemi
yetkilisi) ve **User** (bir Console hesabı) arasındaki ayrımı korur. Depolanan tam kimlik
ayrıntılarda erişilebilir kalır; bir rozet kullanıcı adı uydurmaz veya farklı yetkilileri birleştirmez.

**Load older** görünür sayfayı dondurur ve son girdinin kimliğini izler.
Sunucu, zaman damgası eşitliklerini kimliğe göre sıralar ve zaman damgalarını PostgreSQL içinde karşılaştırır;
böylece JavaScript'in daha düşük zaman damgası hassasiyeti kayıtların atlanmasına neden olamaz. **Resume** veya
**Refresh** en yeni sayfaya döner. Silinmiş bir imleç yenileme gerektirir;
erişilemeyen bir geçmiş, sağlıklı ve boş bir iz gibi gösterilmez. Yapılandırılmış
ayrıntılar sınırlandırılır ve kimlik bilgileri hem yazma hem okuma sırasında — eski kayıtlardaki
iç içe diziler dahil — gizlenir. Geçmişe ait `[object]` yer tutucuları
hiçbir zaman depolanmamış bilgileri kurtaramaz.

Erişim (Access), kompakt bir hesap-eylem menüsü, daraltılabilir bir rol başvurusu ve
açık bir eşleşme yok durumuna sahip temizlenebilir bir izin araması kullanır. İzinler
arka plan servisinden gelmeye devam eder; görsel yeniden düzenleme politikayı değiştirmez.

Formlar ve menüler Prism'in MUI geçersiz kılmalarını devralır. İletişim kutuları küçük görünüm alanlarını
`100dvh` kullanarak doldurur; eylem düğmeleri erişilebilir kalırken içerikleri kaydırılır. Uzun menü
etiketleri alt satıra sarılır, form çiftleri küçük pencerelerde üst üste dizilir ve ikincil hesap eylemleri
kapatıldığında klavye odağını tetikleyicisine geri döndürür. Bir işlemi gözden geçirmek için onay
iletişim kutusunu açın; yalnızca bir menü veya form açmak işlemi yürütmez.

Çalışma alanı seçimi, satır eylemleri, Select denetimleri ve bağlam menüleriyle aynı MUI menüsünü ve Prism
aralıklarını kullanır. Menü grupları simetrik ayırıcı boşluklarına sahiptir
ve menü görünüm alanı içinde tek bir klavye bölgesi olarak kaydırılır. Ok tuşları
öğeler arasında gezinir; Home/End tuşları uç noktalara ulaşır. **Add project** mevcut
kayıt formunu açar ve yalnızca `OmnitronProject.addProject` ile sunulur; formu açmak
herhangi bir kayıt işlemi yapmaz.

Tüm Console testlerini `pnpm --dir apps/omnitron/webapp test` ile çalıştırın. Bu komut,
gerçek topoloji düğümü bağlantı noktaları dahil olmak üzere paketin kendi test paketiyle aynı takma adları kullanarak
hem `test/webapp` hem de aynı konumda yer alan `webapp/src` testlerini içerir.

Console, Prism'den gelen ortak `omnitronTheme` temasını `PrismProvider` bileşenine aktarır. Tema açık ve koyu yüzeyleri, bileşen geometrisini ve etkileşim durumlarını sağlar.

## Otomasyon çalışma alanı {#automation-workspace}

Yöneticiler görev bağımlılıklarını düzenlemek, yürütme hedeflerini seçmek ve bir çalıştırma başlatmadan önce kesin tanımı gözden geçirmek için **Pipelines** bölümünü kullanır. Adımlarını ve çıktısını incelemek için kaydedilmiş bir çalıştırmayı açın. [Ardışık düzen yürütme ve kurtarma](./automation.md)

**Flows** kaynakları, kararları ve çıktıları birbirine bağlar. Bir yönetici, seçili çalışma alanında grafiği etkinleştirmeden önce örnek bir olayı test edebilir ve önerilen etkiyi inceleyebilir. [Olay akışı oluşturma](./flows.md)

**Agent Studio**, bir operatörü yerel abonelik bağlayıcıları aracılığıyla bir ekibe bağlar. Sistem çalışma alanında bir görüşme, proje başlangıç şablonu önerebilir. Proje çalışma alanında ise konuşma o projeye aittir ve tek bir yığınla sınırlandırılabilir. Operatör öneriyi gözden geçirir. Dosya oluşturma ve dağıtım, ilgili servislerin izinlerini ve inceleme sürecini kullanır. [Agent Studio'yu deneyin](./studio.md#try-agent-studio)

## İzleme yapılandırması {#watch-configuration}

İzlemeyi yeniden etkinleştirmek, kayıtlı bir projeden seçilen yapılandırma dahil olmak üzere arka plan servisinin kabul ettiği son önyükleme veya yeniden yükleme yapılandırmasını kullanır. Çağıranın çalışma dizininden ilgisiz bir yapılandırmayı yeniden keşfetmez. Kayıtlı uygulamalar için derleme izleyicileri, klasik dosya izleyicileriyle aynı izleme durumunda görünür.

Tanım okumaları, ilk derlemeler ve izleme yeniden derlemeleri derleyici kaynak etiketlerini
ve tanılamaları kaynak girişine göre çözümler. Denetleyici sürecinin çalışma dizinine
bağlı değildirler. Çalışma alanı paket kaynak kodu aynı çözümleme ilkesi altında derlenir;
kurulu paketler çalışma zamanı bağımlılık kimliklerini korur.


## Dosya çalışma alanı {#file-workspace}

[Dosyalar](./files.md), iki bağımsız sekmeli düğüm konumu, sürüm denetimli metin düzenleme ve düğümler arası dayanıklı kopyalama sağlar. Prism sekmeleri ve tablo görünüm alanları Console kabuğunu paylaşır; CodeMirror yalnızca bir belge açıldığında yüklenir. Dar pencereler her iki paneli de bir A/B anahtarının arkasında tutar. Varsayılan dışa aktarma yolu `/` olup yönetici yetkilendirmesi ve arka plan servisinin işletim sistemi hesabıyla sınırlıdır; düğüm yapılandırması kökleri kısıtlayabilir, salt okunur yapabilir veya erişimi devre dışı bırakabilir. Tek bir dizin seçildiğinde, seçilen düğümlerde biçimleri yoklanan açık arşiv dosyası ve paketle-ve-geri-yükle modları sunulur. Aktarım ilerlemesi anlık görüntüleri, kodlamayı, ağ baytlarını, geri yüklemeyi ve tamamlanmamış yayınlamayı birbirinden ayırır; temizlik hataları özel bir yeniden deneme eylemini korur.


## Ortak API sözleşmeleri {#shared-api-contracts}

Console ve CLI, `@omnitron-dev/omnitron/dto/services` tarafından dışa aktarılan aktarım sözleşmelerini paylaşır. Yedekleme kapsamı, denetim sorguları, düğüm sağlığı, dağıtım ilerlemesi ve sürüm derleme ilerlemesi ortak DTO katmanında bildirilir; arka plan servisi uygulamaları da aynı tanımları kullanır. Mevcut servis türü dışa aktarımları uyumluluk için kullanılabilir kalır. Console tür denetimi arka plan servisini, veritabanını veya servis uygulamalarını yüklemez ve bir derleyici grafiği regresyon testi bu sınırı zorunlu kılar.

## Console güncellemelerini yayımlama {#publishing-console-updates}

Kaynak kod kopyasından çalıştırıldığında `pnpm --filter @omnitron/console build` komutu, yayımlamadan önce tür denetimi yapar ve geçici bir dizine derler. `omnitron webapp build` de aynı yolu kullanır. Vite'ın nginx'in sunduğu dizini boşaltmasına asla izin vermez.

Hash'lenmiş varlıklar, bağlanmış dizin yerinde kalırken yeni HTML atomik olarak değiştirilmeden önce kabul edilir. Mevcut URL'lerin baytları değişemez. Yayımlayıcı en az üç nesil ve yedi günlük bir bekleme süresi saklar; temizlik işlemi yalnızca yayım defterinde kayıtlı olan ve baytları değişmemiş dosyaları kaldırır. İlgisiz dosyaları asla silmez. Defter ve münhasır yazıcı kilidi, web kök dizininin dışında, `dist` yanında yer alır. Sonlandırılan bir yayımlayıcı, inceleme için kendi PID'sini içeren bir kilit bırakır; kilidi kaldırmadan önce işlemin durduğundan emin olun.

Çalışma zamanı dondurucusu, `webapp/dist/index.html` olmadan bir `webapp` dizini içeren paketi reddeder. Dondurmadan önce önceden derlenmiş eksiksiz Console'u dahil edin; bilinçli olarak başsız (headless) hazırlanan bir paket `webapp` dizinini tamamen dışarıda bırakır. Eksik varlıkları eklemek için mühürlenmiş bir çalışma zamanını asla değiştirmeyin: eksiksiz bir derleme çıktısı hazırlayın, doğrulayın, ardından bunu [arka uç devri](./backend-handoff.md) iş akışı üzerinden etkinleştirin ve Console konteynerini `omnitron webapp start` ile uzlaştırın.

Yalnızca başarılı varlık yanıtları önbelleğe alınır: içerik hash'li URL'ler değişmezdir; hash'lenmemiş varlıklar bir saat sonra yeniden doğrulama gerektirir. Eksik parçalar (404) dahil başarısız yanıtlar `Cache-Control: no-store` kullanır. Bu, geçici olarak eksik kalan bir dosyanın kurtarma sonrasında tarayıcıyı başarısız bir rotada tutmasını önler. Eski sürümlerden bu tür hataları önbelleğe almış tarayıcılar için zorla yenileme gerekebilir.

Açık bir sekme yüklenmiş olduğu derlemeyi korur. Console, [Prism güncelleme izleyicisini](../frontend/prism/components.md#update-notices) kullanarak kendi derleme kimliğini `/console-version.json` içindeki sürümle karşılaştırır. İki farklı bildirim, farklı nedenlerle **Yeniden Yükle** seçeneği sunar.

- **Console güncellemesi mevcut.** Sunucu farklı bir derleme kimliği bildirdi.
- **Bu sayfa yüklenemedi.** Bir kaynak yüklenemedi. Yeni bir derlemenin mevcut olduğunu varsaymadan önce bağlantıyı kontrol edin.

Başarısız olan bir rota, açık düzenleyicileri ve terminalleri bağlı halde bırakır. **Yeniden Yükle** seçeneğini seçmeden önce taslağınızı kaydedin ve bekleyen tüm işlemleri kontrol edin. Dosya düzenleyicisinin kaydedilmemiş değişiklik koruması açıkça yapılan yeniden yüklemeler için de geçerlidir. Console sayfayı otomatik olarak yenilemez veya bir komutu tekrarlamaz.

Omni kaynak kök dizininden bir adayı denetlemek, paketlemek ve damgalamak için yeni bir hedefle `pnpm exec xec build-console --out-dir` komutunu kullanın. İncelenmiş bir kaynak kod kopyasından yayımlamak için aşağıdaki komutu çalıştırın. Bu komut yeniden derleme yapar ve o kopyanın `webapp/dist` dizinini günceller.

```bash
pnpm exec xec build-console
```

Kurtarma için önceki incelenmiş kaynak kod kopyasını, kilidi ve varlıkları saklayın. Yalnızca Console'u kapsayan bir güncelleme daemon'ı, uygulamaları veya deney çalışanlarını yeniden başlatmaz. Arka uç kodunu güncellemek ayrı bir [daemon bakım işlemi](./daemon.md#updating-a-source-runtime) olarak kalır.

Console, Prism tarafından kullanılan grafik motorunu çizgi/alan ve çubuk oluşturucular, göstergeler, klavye etkileşimi, araç çubuğu, dışa aktarımlar ve ek açıklamalar ile yapılandırır. Diğer Prism tüketicileri varsayılan motorlarını korur. Başka bir grafik türü eklerken ek grafik içe aktarımlarını Console'un `src/charts.ts` dosyasına ekleyin. MUI/Emotion parçaları kaynak başlatma sırasını korur; parçalama kurallarını değiştirdikten sonra derlenen uygulamayı yalnızca paketleyicinin başarılı çıkış koduyla yetinmeyip bir tarayıcıda test edin.

Yayımlayıcı regresyon paketi; kesintiye uğramış HTML değiştirme, mevcut açık sekme varlıkları, değişmez URL çakışmaları ve sınırlı saklama testlerini içerir. Paketi `pnpm --filter @omnitron-dev/omnitron test:console-publication` ile çalıştırın.

### Düğüm tanılama verilerinde geçmiş kapsamı {#historical-coverage-in-node-diagnostics}

Replikasyon okuması, sağlıklı bir mevcut kuyruğu kalıcı alındılar var olmadan önceki kapsamdan ayırır. Denetlenen her kaynak aralığı, kontrol edilen/beklenen satırlar, mevcut ve geri yüklenen kayıtlar, doğrulama zamanı, saklanan hassasiyet ve erişilemeyen daha eski geçmiş için **Alındı öncesi geçmiş · kapsam ve boşluklar** bölümünü genişletin. Bu, `omnitron node check` ile aynı kanıtları kullanır; bkz. [kurtarma prosedürü](./cluster.md#history-before-delivery-receipts).

İncelenmiş bir kurtarma işlemi bilinen bir boşluğu kapattığında, açılır bölümde bunun açıklaması, doğrulama zamanı ve ayrı kanıt kaynağı gösterilir. Orijinal denetim kullanılabilir kalır; başarılı bir mevcut kuyruk okuması çözülmemiş hiçbir uyarıyı temizlemez.


### Canlı günlük takibi ve tam geçmiş {#live-log-tail-and-complete-history}

Uygulama kartı en fazla 200 günlük girdisiyle başlar. Bir imleç ile canlı takip, iki saniyelik aralıklarla sorgulama başına en fazla 50 eşleşen olaylık sınırlı bir pencereyle yoklama yapar ve tarayıcıda en fazla 2.000 satır tutar. Dolan bir pencere açıkça işaretlenir: ani bir trafik artışı canlı takibin görüntüleyebileceğini aşabilir. Daha önceki kaynak zaman damgalarına sahip geç gelen olaylar da dahil olmak üzere saklanan tüm veritabanı kayıtları için geçmiş zaman aralığı ve sayfalama kullanın. Yakalama/günlük ve veritabanı onay göstergeleri, kalıcı depolamayı bu sınırlı görünümden bağımsız olarak tanımlar. Sağlıklı bir veri alım göstergesi, depolanan her satırın o anda ekranda olduğu anlamına gelmez.


### Sürümler ve mevcut dağıtımlar {#releases-and-current-deployments}

Sürümler ve yığın ayrıntılarındaki **Dağıtım durumu** görünümü, mevcut proje envanterini dağıtım geçmişiyle birleştirir. Her yığının gerçek çalışan/yapılandırılmış uygulama sayısını ve düğüm erişilebilirliğini gösterir. Kaydedilen son dağıtım ayrı olarak tarihlenir ve bağlanır. Denetleyicinin depolanmış derleme çıktısı sayısı seçili proje filtresini kullanır. Bir derleme çıktısı oluşturmak bir yığını başlatmaz.

**Geçmiş: test** nötr bir geçmiş etiketidir. **Git: uzak dal yok** yerel bir dağıtımı değil, derleme sırasındaki bir kaynak kontrol gözlemini tanımlar. Mevcut sürümünü doğrulamayan işlemler **Mevcut sürüm bildirilmedi** şeklinde görünür. Başarısız okumalar ve erişilemeyen düğümler bilinmeyen olarak kalır. Envanter yenilemeleri paylaşılan çalışma alanı deposunu yeniden kullanır; proje değiştirmek eski çalışma alanından gelen geç yanıtları yok sayar.

Doğrulanmış başlatma alındıları, düğüm bazında kapsam ve eksik ya da çelişkili kanıtlar için somut nedenlerle birlikte dağıtım geçmişinden ayrı olarak görünür. **Yüklü dosyaları incele** eylemi, saklanan arşivlerle açık bir salt okunur karşılaştırma başlatır. Bu eylem ilerlemeyi gösterir ve zaman damgalı sonucunu başlatma kimliğinden ayrı tutar: değiştirilmiş yüklü dosyalar, belirsiz temel sürümler ve desteklenmeyen düğüm arka uçları doğrulanmış bir çalışan sürüme dönüşmez. Eşleşen giriş noktaları, tam kurulum bütünlüğü olarak değil kısmi kontroller olarak etiketlenir.

`omnitron release status <project>` aynı okuma modelini kullanır; aynı isteğe bağlı disk karşılaştırması için `--inspect-installed` ekleyin. Kanıt sınırları, JSON ve çıkış kodları için [Sürümler ve doğrulama](./releases.md#understand-what-is-built-and-what-is-running) belgesine bakın.

## Ayrıca bkz. {#see-also}

- [CLI](./cli.md) — terminal üzerinden aynı operatör yüzeyi
- [Servis referansı](./services-reference.md) — web uygulamasının tükettiği tüm RPC'ler
- [Mimari](./architecture.md) — web uygulamasının konumu
- [Prism](../frontend/prism/index.md) — web uygulamasının kullandığı `@omnitron-dev/prism/netron` RPC istemcisini ve seçili kullanıcı arayüzü bileşenlerini sağlar (arayüzün büyük bölümü MUI'dır)
- [netron-browser](../frontend/netron/browser.md) — Prism'in netron istemcisinin üzerine inşa edildiği temel tarayıcı RPC aktarım katmanı
