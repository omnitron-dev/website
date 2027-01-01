---
sidebar_position: 11
id: "tr/omnitron/console"
slug: "/tr/docs/omnitron/console"
title: "Web konsolu"
description: "Doğru uygulamayı bulun, hazırlık durumu ile metrikleri birlikte okuyun ve bir Console görünümünü salt okunur bir CLI denetimiyle karşılaştırın."
locale: "tr"
canonicalId: "omnitron/console"
canonicalSha256: "cac1d7ae68945a92"
---

# Web konsolu {#web-console}

Console iki farklı soruyu yanıtlamanıza yardımcı olur. **Süreç çevrimiçi mi?**
Örneğini (instance) ve neslini (generation) kontrol edin. **Trafiğe hizmet verebilir mi?** Uygulamanın
hazırlık (readiness) denetimlerini ve en son gözlemlerini inceleyin.

Yönettiğiniz bir kurulumda ilk olarak `omnitron webapp status` komutunu çalıştırın.
Console çalışıyorken rapordaki URL'yi açın ve oturum açın.
`omnitron webapp open` kısayolu, durdurulmuş durumdaysa geçici bir Console da başlatabilir.
Salt okunur bir denetim için status komutunu kullanın.

Bu kılavuz [0.4.45 Console](https://github.com/omnitron-dev/omni/tree/v0.4.45/apps/omnitron/webapp) sürümünü temel alır.
CLI ile aynı Netron RPC servislerini kullanır. Seçili çalışma alanı
ve izinleriniz hangi veri ve eylemlerin kullanılabilir olduğunu belirler.

## Bir uyarıyı okuma {#read-a-warning}

Ekran görüntüleri, Console'un bir önizleme derlemesinden örnek veriler kullanır.
Yığını (stack), hazırlık durumunu ve metrikleri karşılaştırın. Tam boyutta açmak için bir görsele tıklayın.

<ConsoleGuide hydrate="visible" locale="tr" />

1. **Sample → staging → Overview** bölümünde `search` için **Process** ve **Health**
   alanlarını karşılaştırın. Yedi uygulamanın tümü çevrimiçidir. Biri uyarı bildirir.
2. **search → Overview** bölümünü açın. Beş denetimden dördü geçer. Dizin kuyruğu
   bekleyen 42 belge bildirir ve kuyruktaki en eski belge 35 saniye önce eklenmiştir.
3. **Metrics** sekmesini açın. Süreç başladığından beri üç istek 5xx döndürmüştür.
   Gecikme (latency) kutucuğu 60 saniyeyi kapsar ve grafikler beş dakikayı
   gösterir. Hataların tarihini yalnızca bu toplamdan çıkaramazsınız.
4. Uyarı zamanı etrafındaki aralığı incelemek için uygulama genel bakışındaki
   **View logs** seçeneğini kullanın. Yeniden başlatmayı düşünmeden önce kuyruğun
   eriyip erimediğini kontrol edin. Tek başına sayı, indekslemenin
   durup durmadığını size söyleyemez.

Aynı yığının ikinci bir görünümü için `sample` projesi ve `staging` yığınıyla
[salt okunur komut oluşturucuyu](./cli.md#inspect-one-stack) kullanın.
Bu adlardan herhangi biri mevcut hedefinizden farklıysa önce çalışma alanını değiştirin.

### Hangi başlatmayı okuyorum? {#which-launch}

Yerel uygulama kartında, denetleyici tanıtıcısı (handle) ve süreç kimliğinin (PID) yanında
**Runtime → Generation** bilgisini okuyun. Bir uygulama yeniden başlatma sonrasında da
adını koruyabilir. Bir sonuca varmadan önce şu üç paneli kontrol edin.

| Panel | Okumanın kapsadığı alan | Sonraki adım |
| --- | --- | --- |
| **Overview** | Süreç durumu ve hazırlık durumu ayrıdır. Farklı bir nesle ait rapor bu başlatmayı doğrulayamaz. | Önce uyarıları ve hataları okuyun. Raporun süresi dolmuşsa veya yenileme başarısız olduysa, önceki sonuçlara güvenmeden önce zaman damgasını kontrol edin. |
| **Logs** | Kuyruk (tail) yerel uygulama tanıtıcısını izler. Başlatmalar arasında devam edebilir. | Zamanları başlatma zamanıyla karşılaştırın. Sabit bir pencereyi okumak için **Pause**, tek seferlik veri çekmek için **Refresh logs** kullanın. |
| **Metrics** | Toplam değerler yerel tanıtıcı içindir. CPU ve bellek geçmişi ayrı bir izin gerektirir. | En son, ortalama ve tepe değerler için önce **History**, ardından **Data** seçin. Tire işareti geçerli bir örnek olmadığını, sıfır ise ölçülmüş bir sıfır değerini ifade eder. |

**View logs** odağı Logs sekmesine taşır. Uygulama URL'sini
`?tab=logs` veya `?tab=metrics` ile yer imlerine ekleyin. Arama metni URL'nin dışında tutulur.
Panel değiştirmek, önceki panelin arka plan okumalarını durdurur.

## Çalışma alanı ve yığın kapsamı {#workspace-and-stack-scope}

**Omnitron** denetleyiciyi ve yerel süreçlerini gösterir. **Projects** kayıt defterini (registry) açar. Yığınları, uygulamaları ve dağıtımlarıyla çalışmak için bir proje seçin. **Logs** ve **Topology** gibi sayfalar her iki çalışma alanında da kullanılabilir ve ilgili envanteri gösterir.

Örneğin, hem `reports` hem de `billing` projelerinin bir `dev` yığınında `api` adında bir uygulama çalıştırdığını varsayalım. Sistem **Overview** görünümünden `reports/dev/api` satırını açın. Hedef adres `/projects/reports/apps/dev/api` olur. Üstbilgi projeyi tanımlar ve kenar çubuğunda **Applications** etkindir. Envanter erişimi varsa üst içerik haritası (breadcrumb) uygulama listesini açar. Paylaşılan bir bağlantı, yeni bir sekme ve sayfa yenilemesi aynı uygulamayı tanımlar. Tarayıcıda Geri tuşu geldiğiniz çalışma alanına döner.

Bir projenin tam envanteri için **All stacks** seçeneğini belirleyin. Listeleri daraltmak için bir yığın seçin; örneğin `/projects/reports/apps?stack=dev`. Yığın ayrıntılarının `/projects/reports/stacks/dev` gibi kendi adresleri vardır. Bir sürüm kendi derleme projesine aittir ve birkaç yığından gözlemler içerebilir. Bir yığın seçmek bu gözlemleri daraltır ve başlangıç dağıtım hedefini belirler.

Çalışma alanı rozeti projenin yığın sayısını gösterir. Altbilgi geçerli kapsamı özetler. Dar ekranlarda üstbilgi yalnızca yığın adını gösterir. Uzun bir adı tam olarak okumak için seçiciyi açın.

## Tutarlı eylem yerleşimi {#consistent-action-placement}

Yatay kart ve satır denetimleri, kaldırma işlemini başlangıç kenarına yerleştirir ve
olağan komutlardan önce fazladan boşluk bırakır. Kart altbilgileri ise olağan komutları
bitiş kenarında bir arada tutar ve gruplar dar ekranlarda alt satıra geçer. Yalnızca simge içeren
denetimler, yardımcı teknolojiler için eylemlerini ve kaynaklarını tanımlar.

Taşma menüleri paylaşılan `RowActions` bileşenini kullanır: önce olağan komutlar,
ardından bir ayırıcı arkasında yıkıcı komutlar yer alır. Klavye gezinmesi bu sırayı
izler ve Escape tuşu tetikleyicisine geri döner. Onay iletişim kutuları, açık
yıkıcı onaydan önce Cancel seçeneğini tutar. Denetimleri yeniden sıralamak rol
denetimlerini, sahiplik kısıtlamalarını, devre dışı durumları veya onay adımlarını hiçbir zaman kaldırmaz.

## Tek klavye modeli {#one-keyboard-model}

Console üç odak düzeyi kullanır: **Console → çalışma alanı bölgesi → denetim**.
Görünür odak halkası etkin denetimi işaretler; dosya seçimi imleçten bağımsızdır.
Komut paleti kenar çubuğuyla aynı yetkilendirilmiş gezinmeyi kullanır.
Klavye komutları mevcut eylemleri çağırır ve izin denetimlerini,
onay iletişim kutularını ve devre dışı durumları korur.

| Kapsam | Tuşlar | Eylem |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Kullanılabilir bir sayfa veya komut bul |
| Console | Ctrl/Cmd+/ | Klavye kılavuzunu aç |
| Bölgeler | F6 / Shift+F6 | Gezinme, araçlar, tablolar ve çalışma alanları arasında ileri / geri git |
| Geçerli görünüm | `/`, R | Kullanılabilir aramaya odaklan; geçerli görünümü yenile |
| Denetimler | Tab / Shift+Tab | Denetimler arasında gezin; ok tuşları sekmeleri ve menüleri yönetir |
| Tablolar | Up/Down, Home/End, Page Up/Down | Satırlara göz at; Enter açar, Space seçer, Escape görünüm alanına döner |
| Dosya listesi | Tab / Shift+Tab | Bir panele dosya listesinden gir; dar ekranlar dahil A/B arasında geçiş yap |
| Dosyalar | Escape | Dosya listesi ile denetimleri arasında geçiş yap |
| Dosya listesi | Shift+Up/Down, Space, Ctrl/Cmd+A | Seçimi genişlet, bir dosyanın seçimini değiştir, yüklenen girdileri seç |
| Dosyalar | Enter, Left/Right, Alt+Left/Right | Aç, üst/seçili dizin, dizin geçmişi |
| Dosyalar | Ctrl/Cmd+L | Geçerli yolu düzenle |
| Dosyalar | F2, F4, F5, Delete | Yeniden adlandır, aç/düzenle, diğer panele kopyala, çöp kutusuna taşı |
| Günlükler | Home | Görüntülenen en son günlüklere atla |
| Topoloji | 0, 1 | Grafiği sığdır, okunabilir ölçeği geri yükle |

Kenar çubuğundan Tab ile, F6 ile veya programatik odakla bir dosya paneline girmek,
tıpkı işaretçiyle bir satır seçmek gibi doğrudan dosya listesine odaklanır. Ardından Tab ile A/B arasında geçiş yapılır.
Escape panel araçlarına girer; burada olağan Tab gezinmesi kullanılabilir ve Escape
tekrar listeye döner. Bir giriş alanına veya seçiciye tıklamak kendi yerel davranışını
kasıtlı olarak korur. F6, iç içe geçmiş içerik haritaları hariç çalışma alanı bölgeleri arasında hareket eder.
Ayrıca SSH girişinden de çıkar; bir düzenleyici iletişim kutusunda ise arka plan denetimlerine değil,
yalnızca o iletişim kutusunun sekmeleri, araçları ve belgesi arasında döner. Diğer kısayollar ve metin girişi o yüzeyde kalır;
Console yazılan komutları, birleştirilen metni (IME) veya işlenmiş tuş olaylarını kesmez.
İletişim kutuları arka plan komutlarını askıya alır. Tutulan ve gizlenmiş bir Files veya SSH çalışma alanı,
başka bir sayfanın kısayollarını çalıştıramaz.

Komut paleti Prism `CommandPalette` bileşenini kullanır; paylaşılan tablo ve arama davranışı
Prism `TableViewport` ve `SearchInput` bileşenlerinden gelir. Yeni Console bölümleri bu temel
bileşenleri ve anlamlı bölgeler için `data-keyboard-region` özniteliğini kullanmalıdır. Mevcut
arama/yenileme düğmeleri `data-console-command` sunabilir; özelleştirilmiş çalışma alanları
bağlam eylemlerini `useConsoleActions` ile kaydeder ve bunlar yalnızca görünürken etkinleştirilir.
Başka bir genel keydown dinleyicisi eklemekten kaçının. Her komutun geri çağrısını
işaretçi denetimiyle paylaşın ve izinleri RPC sınırında yeniden denetleyin.

## Topolojide bağımlılık kanıtları {#dependency-evidence-in-topology}

Topoloji, ölçülen süreç/konteyner durumunu yapılandırılmış ilişkilerle birleştirir.
`OmnitronProject.getTopology` başlatma oluşturucuyla aynı uygulama tanımlamalarını, altyapı
çözümleyicisini, ortam önceliğini ve yığın kasa (vault) başvurularını kullanır.
Salt okunur tanılama işlemleri yakalanmış önyükleme meta verilerini ve yapılandırma dosyalarını kullanır;
hiçbir zaman uygulama önyüklemelerini içe aktarmaz veya uygulama kaynağını derlemez. Meta veriler
arka uç aktarımları boyunca korunur. Yakalanmış bir bildirim bulunmadığında bile
dosya/ortam bağımlılıkları gösterilmeye devam eder ve kapsam eksik olarak işaretlenir.
Veritabanı, Redis, S3 ve bildirilen servis uç noktalarının yanı sıra `dependsOn` ilişkilerini çıkarır.
Ayrı bir grafik yapılandırması gerekmez. Paylaşılan servisler her tüketiciden bağlantı alır;
harici uç noktalar ise bağımsız çalışma zamanı kanıtı oluşana kadar **configured / unknown**
durumunda ayrı düğümler olarak gösterilir.
Yerel bir loopback uç noktası, servisi ve yayımlanan bağlantı noktası tam olarak tek bir sağlayıcıyı
tanımlıyorsa aynı daemon üzerindeki başka bir projedeki paylaşılan bir konteynerle eşleşebilir.
Uzak loopback adresleri kendi fiziksel düğümünde kalır; belirsiz eşleşmeler ise
yapılandırılmış uç noktalar olarak kalır. Sistem görünümü uygulamaya özgü kapsam uyarılarını
görüntülediği uygulamalarla sınırlarken, proje görünümleri kendi yığın kapsamlarını korur.

Sağlayıcıları, tüketicileri ve her ilişkiyi kuran yapılandırma anahtarlarını incelemek için
bir düğüm seçin ve **Connections** bölümünü açın. Oklar tüketiciden sağlayıcıya doğru
işaret eder; sahiplik bağlantılarında **Provisioned for** yazar. Kesikli bağımlılık bağlantıları
ölçülen trafiği değil, yapılandırmayı açıklar. Kullanıcı bilgileri, URL yolları, sorgu parametreleri, karmalar (hash)
ve kimlik bilgileri hiçbir zaman bu topoloji yanıtına girmez. Eksik tanımlar veya
kullanılamayan arka uç desteği, görünüşte eksiksiz ama boş bir grafik yerine eksik veri
mesajı üretir.

Sistem çalışma alanı bu daemon'un uygulamalarını ve konteynerlerini projeler arası uzak
yığın gözlemleriyle birleştirir; proje çalışma alanı ise bu envanteri daraltır. Bu bir paket izleme aracı değildir:
yalnızca uygulama kodu içinde oluşturulan keyfi bağlantılar çıkarılmaz ve geçerli
yapılandırma henüz yeniden başlatılmamış bir süreçten farklı olabilir. Yeşil bir konteyner
kendi bildirdiği sağlığı doğrular, her tüketicinin ona olan bağlantısını değil.

CLI aynı kanıtları döndürür:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Tüketici/sağlayıcı şeritleri bağlantılar için boşluk bırakır ve dar ekranlarda tek sütuna
dönüşür. Bir düğüm seçmek bağlantılarını vurgular; denetçi ayrıca metinsel bir
temsil de sunar. Denetim düzlemi boş bir uygulama projesi olarak değil, sistem çalışma
alanı olarak bir kez görünür. Paket kimliği, onu tesadüfen `omnitron` adını taşıyan bir
kullanıcı uygulamasından ayırt eder.

## Teknoloji yığını {#tech-stack}

| Katman | Seçim |
| ----- | ------ |
| Çatı | React 19 |
| Derleme | `@vitejs/plugin-react-swc` ile Vite 8 |
| Yönlendirme | `react-router-dom` 7 |
| Arayüz bileşenleri | `@mui/material` (Emotion), `@omnitron-dev/prism` paketinden seçili bileşenlerle |
| RPC istemcisi | HTTP + WebSocket üzerinden `@omnitron-dev/prism/netron` (`createMultiBackendClient`) |
| Grafikler | Prism `Chart` / `useChart` (geç yüklenen ApexCharts) |
| Çizgeler | `@xyflow/react` v13 (topoloji, bağımlılık çizgeleri) |
| Durum yönetimi | `src/stores/` içinde `zustand` depoları |
| Kod bölme | Sayfa bazlı `React.lazy()`; xterm SSH ile yüklenir; Prism bileşenleri açık alt yollar kullanır |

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
  - `pages/` — geç yüklenen Console bölümleri
  - `components/` — paylaşılan arayüz yapı taşları
  - `hooks/` — özel React hook'ları
  - `netron/` — Netron istemcisi ve tipli daemon servis bağlamaları
  - `auth/` — oturum, etkin izinler ve sayfa erişimi
  - `stores/` — zustand durum depoları
  - `assets/` — simgeler
  - `utils/`
  - `stubs/` — Prism tarafından çekilen Node yerleşik modülleri için fs/path taslakları (stub)
:::

## Rota haritası {#route-map}

Kenar çubuğu ve komut paleti aynı hedefleri, izinleri ve beş görev grubunu (**Çalışma Alanı**, **Teslimat**, **Gözlemlenebilirlik**, **Altyapı** ve **Yönetim**) kullanır. Üst bilgi, etiketli bir **Komutlar** tetikleyicisi (`Ctrl/Cmd+K`) ile kullanıcı adınızı ve rolünüzü, açık tema seçeneklerini (**Açık**, **Koyu**, **Sistem temasını kullan**), **Klavye kısayolları** ve **Oturumu kapat** öğelerini gösteren bir **Hesap** menüsü sunar. Arka plan servisi (daemon), Console her okuma veya eylem çağrısı yaptığında izinleri denetler. Oturum açtıktan sonra bir kaynağı çalışma alanına ve genel adına göre açabilirsiniz. Geçersiz veya yetkisiz adresler, reddedilen sorguları yeniden yürütmeden doğrudan erişilebilir ilk açılış sayfasına giden bir bağlantı içeren bir kullanılamıyor bildirimi gösterir; kayıtlı yer imleri gezinmeden önce izinleri ve mevcut yığınları doğrular.

| Konum | Bölümler | Örnek URL'ler |
| --- | --- | --- |
| Sistem | Projeler, Düğümler, Yedeklemeler, SSH çalışma alanı, Dosyalar, İzlemeler, Uyarılar, Erişim, Denetim, Sistem, Ayarlar ve Sahip kurtarma | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proje | Uygulamalar ve Yığınlar | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Her ikisi | Genel Bakış, Agent Studio, Akışlar, Sürümler, Dağıtımlar, İşlem Hatları, Günlükler, Metrikler, Topoloji, Konteynerler ve Pano Oluşturucu | `/` ve `/projects/reports`, `/flows` ve `/projects/reports/flows`, `/metrics` ve `/projects/reports/metrics?stack=dev` |

Yerel bir proje uygulaması kendi projesinin **Uygulamalar** bölümünde açılır. Uzak bir dağıtım ise onu bildiren yığını açar. Bağımsız bir süreç denetleyiciye aittir ve sistem **Genel Bakış** sayfasından incelenebilir. Bir hesabın bir süreci inceleme izni ile onu başlatma veya durdurma izni ayrı ayrı denetlenir.

## Sayfa sayfa {#page-by-page}

### Genel Bakış {#dashboard}

Uzak bir düğümde gözlemlenenler dahil uygulamalarını görmek için bir proje ve yığın seçin. Sistem çalışma alanında envanter, bu arka plan servisinin süreçlerini daraltılabilir **Projeye göre** satırlarında kayıtlı projelere göre gruplanmış olarak (proje başına sorun sayıları ve çevrimiçi toplamlarla, ayrıca ayrı bir **Atanmamış süreçler** grubuyla) ve her uygulamayı kaynak kullanımına göre yan yana karşılaştırmak için bir **Liste** geçiş düğmesiyle kapsar. Uygulama detay sayfasından geri dönüldüğünde çalışma alanı, satır, arama/filtreler, görünüm modu ve daraltılmış gruplar geri yüklenir.
Özet, çevrimiçi uygulamalarla çalışan yığınları sayar ve seçim için bildirilen CPU ile yerleşik bellek (resident memory) toplamını hesaplar.

**Süreç** ve **Sağlık** sütunlarını birlikte okuyun. Bir uygulama çevrimiçi görünürken sağlık yoklaması başarısız oluyor olabilir. **Sağlık bilinmiyor**, denetleyicinin herhangi bir gözleme sahip olmadığı anlamına gelir. Doğrulanmış hatalar ve performansı düşmüş uygulamalar ilk sırada listelenir. Tabloyu daraltmak için uygulama arama alanını (**Uygulamaları filtrele**; Escape tuşu odağı koruyarak temizler) **Dikkat gerektiriyor** seçeneğiyle birlikte kullanın. Durdurulmuş uygulamalar yer tutucu sıfır CPU, bellek, çalışma süresi ve yeniden başlatma sayılarını gizler; **Kaynak dağılımı** yalnızca çevrimiçi uygulamaları kapsar. URL projede artık var olmayan bir yığını seçerse Genel Bakış, **Tüm yığınları görüntüle** bağlantısı içeren bir uyarı gösterir. **Metrikler** sayfasına doğrudan sistem çalışma alanından da bağlantı verilir. Uygun erişime sahip olduğunuzda, yerel bir ad o uygulamayı, uzak bir ad ise onu bildiren yığını açar.

Seçimdeki en yüksek altı CPU veya bellek ölçümünü karşılaştırmak için **Kaynak dağılımı** bölümünü genişletin. Console 0.4.13 sürümünden itibaren başlık ve açılır ok simgesi tek bir geçiş düğmesini paylaşır. Klavye kullanıcıları Tab ile odaklanabilir ve Enter veya Space ile açıp kapatabilir. Ölçek en büyük ölçümü takip eder. Birden fazla çekirdek kullanıldığında CPU %100'ü aşabilir. Başarısız bir yenileme kaynağı belirtir ve son kullanılabilir ölçümleri korur. İlk başarılı envanter okumasından önce Console hatayı gösterir ve **Yeniden dene** seçeneğini sunar. Sekme gizli durumdayken periyodik yoklama duraklatılır.

### Uygulamalar listesi ve detayı {#apps-list--detail}

Bir projede **Uygulamalar** bölümünü açın. Her satır bir dağıtımı ve yığınını, süreç durumunu, gözlemlenen sağlığını, örnek sayısını, PID değerini, çalışma süresini, CPU ve bellek kullanımını tanımlar. Uygulama veya yığın adına göre arama yapın ya da süreç durumuna göre filtreleyin. Bu filtreleri temizlemek seçili yığın içindeki envanteri geri yükler.

Yerel bir uygulama için **Genel Bakış**, süreç ölçümlerini, bildirilen süreç havuzlarını, izleme derleme durumunu (**İzleme kapalı**, **İzleme doğrulanmadı**, derleme denemesi ile kabul edilen nesil karşılaştırması ve kurtarma sonrasında **Burada görülen son başarısız güncelleme**) ve sağlık kontrollerini gösterir. **Günlükler**, günlük kayıtlarını ve seviye filtrelerini gösterir; doğrudan seçili çalışma zamanı için açılır ve geri döndüğünüzde önceki liste filtrelerinizi korur. **Metrikler**, açıldığında geçmiş verilerini yükler. İlgili izinlere sahip operatörler durdurulmuş bir uygulamayı başlatabilir, çalışan bir uygulamayı yeniden başlatabilir veya durdurabilir ya da gözlemleri yenileyebilir. Sekme içi paylaşılan bir bekleyen komut koruması **Uygulamalar**, uygulama detayı ve **Topoloji** sayfalarını kapsar (tek bir süreç üzerindeki eşzamanlı tıklamaların komutları çoğaltamaması için tanıtıcı başına devam eden işlem kilidi tutar ve **Yeniden Başlat** işlemini doğrulamak için yalnızca PID değişikliğini değil yeni bir başlatma neslini zorunlu kılar); hatalar o proje, yığın ve tanıtıcı kapsamında kalır. Bir komut zaman aşımına uğrarsa veya RPC onayını kaybederse Console, yeniden denemeden önce süreci kontrol etmenizi önerir ve başarısızlığı kesin bir durum gibi bildirmek yerine envanteri yeniler. Uzak yaşam döngüsü eylemleri hedef yığına aittir.

### Yığınlar {#stacks}

**Yığınlar**, çalışma zamanı durumu, çevrimiçi ve yapılandırılmış uygulamalar ile düğüm sayısı dahil mevcut kapsam için kartlar gösterir.

Çalışma zamanını incelemek için bir yığını açın. Özet; hazır olma durumunu, kapsamı (uygulama envanteri kısmi olduğunda `X/Y nodes observed` dahil), çoğaltma sağlığını (bir düğüm güncel bir kuyruğa rağmen önem derecesi veya son bir hata bildirdiğinde `Check replication on N node(s)` uyarısını işaretleyerek) ve gözlemlenen herhangi bir arıza veya koruma sorununu (`Not ready`) gösterir. **Çalışma Zamanı**, uygulamaları ve altyapıyı, istenene kadar PID, çalışma süresi ve tekil örnek sütunlarını daraltılmış tutan **Süreç ayrıntıları** geçiş düğmesiyle birlikte listeler. **Sürümler ve geçmiş**, açıldığında başlatma kanıtlarını ve kaydedilen sonuçları tembel (lazy) olarak yükler ve sürüm durumunu yalnızca etkinken yoklar. **Yapılandırma**, bildirimi ve altyapı ilkesini gösterir. İzin verilen bir değişikliğe sahip operatör için bu sekme **Yapılandırma ve eylemler** adını alır. Başlatma, dağıtma ve durdurma işlemleri normal inceleme ve yetkilendirme yollarını kullanır.

Onaylanmış imzalı bir durdurmaya sahip bir yığın, operatörlere **Kurulu uygulamaları devam ettir** seçeneğini sunar. Detay sayfası her hedefin makbuzunu, onaylanan uygulamaları ve başarısızlık nedenini gösterir. Kısmi bir kurtarma veya eski bir makbuz sonrasında **Yeni durdurmayı incele…** envanteri yeni bir inceleme için açar. Bkz. [Kurulu uygulamaları devam ettir](./projects.md#resume-installed-applications).

Bir yığın kartındaki veya detay sayfasındaki **Tanıla**, isteğe bağlı bir hazırlık raporu açar. Başlatma işleminden ayrıdır: hiçbir zaman servis sağlamaz, uygulama başlatmaz, konteyner sağlık komutlarını çalıştırmaz veya veritabanı geçişi (migration) uygulamaz. İlerleme göstergesi hemen görünür; sonuçlar bir gözlem zamanı, tekil nedenler ve sonraki eylemleri içerir. **Dikkat gerektiriyor**, doğrulanmış kontrolleri gizler. Başarısız bir yenileme önceki raporu korur ve eski (stale) olarak işaretler.

Rapor **Doğrulandı**, **Planlı değişiklik**, **Engellendi** ve **Doğrulanmadı** durumlarını ayırt eder. Eksik bir PostgreSQL konteyneri planlı bir oluşturma olabilir; başka bir yığına ait bir ad veya kullanımda olan bir port ise engelleyicidir. Eksik imajlar çekilmeyi (pull) gerektirir; eksik adlandırılmış birimler (named volumes) boş olarak başlar. Eksik bağlama noktaları (bind mounts), kullanılabilir boş bir yapılandırma dizini olarak ele alınmak yerine başlatmayı engeller.

Salt okunur tanılama, kayıtlı önyükleme (bootstrap) bildirimlerini ve mevcut statik uygulama yapılandırmasını kullanır. Eksik veya değişmiş bildirimler doğrulanmamış kalır. Yöneticiler, güvenilir proje kodunu yalıtılmış süreçlerde açıkça içe aktaran **Bildirimleri yenile…** seçeneğini kullanabilir ve ardından tanılamayı tekrarlayabilir. Bu, raporu görüntülemekten bağımsız bir izindir.

İlk uygulama yalnızca yerel Docker önkoşullarını denetler. Uzak yığınlar için yapılandırmayı ve yerleşimi doğrular ancak hedef ana bilgisayar önkoşullarını açıkça doğrulanmamış bırakır; bu iş istasyonundaki Docker'ı hiçbir zaman uzak bir düğüm için kanıt olarak kullanmaz. Tamamlayıcı RPC ve ana bilgisayar servisi kanıtları için Düğümler tanılamasını ve `omnitron infra inspect project/stack` komutunu kullanın. Veritabanı kimlik bilgileri, şema, geçişler ve başarılı uygulama başlatması bu denetimin kapsamı dışındadır.

Yığın ve uygulama oranları sırasıyla **çalışan / yapılandırılmış** ve **çevrimiçi / yapılandırılmış dağıtımlar** anlamına gelir. Çalışan bir uzak yığına ve durdurulmuş bir yerel yığına sahip bir proje `1/2 stacks`, her iki yığında da bildirilen altı uygulama ise `6/12 apps` gösterir. Yalnızca yerel yığını seçmek `0/1` ve `0/6` sonucunu verir. Alt bilgi ve pano, yığınları ve uygulamaları aynı envanter yanıtından okur; geç gelen yanıtlar başka bir çalışma alanının sayaçlarının üzerine yazılamaz. Başarısız gözlemler sayılarını eski (stale) işaretiyle birlikte korur. Çalışma alanı menüsü, gözlemlenmemiş durumu canlı gibi sunmak yerine etkin olmayan projeler için yapılandırılmış yığın toplamlarını gösterir.

Yerel bir yığının sürüm kartı kalıcı seçimini **Sonraki başlatma için sürüm** olarak etiketler. Bir sürümü kontrol etmek için **Sürümü dağıt…** öğesini açın. **Sürümü hazırla**, bakım penceresinden önce dosyalarını doğrular. Adayın bildirimleri eksik veya eskiyse bir yönetici o sürüm ve yığın için **Bildirimleri güncelle…** seçeneğini seçebilir. İletişim kutusu yakalamadan sonra kabulü (admission) yeniden denetler. **Yığını incele**, mevcut süreçlerinin durması gerektiğinde hedefi açar. Onaylanmış bir durdurmanın ardından **Dağıt**, seçili kodu başlatır. **Çalışma ağacını kullan…**, kaynak başlatmalarına izin veren durdurulmuş yerel yığınlarda görünür. Yığını kayıtlı dizininden başlatır ve gelecekteki yeniden başlatmalar için seçimi değiştirir.

**Durdurmayı incele…** içinde yalnızca uygulamaları durdurmak için **Altyapıyı koru** seçeneğini etkinleştirin. Onay düğmesi **Uygulamaları durdur** haline gelir ve envanter korunan kaynakları **Korunan konteynerler** olarak etiketler. Seçenek kapalıyken **Yığını durdur**, uygulama çıkışının ardından listelenen **Kaldırılacak konteynerler** öğelerini kaldırır. Modları değiştirmek önceki incelemeyi geçersiz kılar ve yeni bir özet (digest) alır; yedek inceleme yüklenirken, eksik kaldığında veya denetleyici tarafından desteklenmediğinde onay devre dışı kalır. Bir görüntüleyici (viewer) aynı envanteri inceleyebilir ancak her iki durdurma işlemini de yürütemez. Korunan konteynerler, uygulama durumu **Durduruldu** olduğunda bile çalışma zamanı tanılamasında görünür kalır. Her iki mod da seçili sürümü temizlemez ve ikisi de açık bir başlatma yapılana kadar otomatik uygulama devam ettirmeyi devre dışı bırakır.

Seçili kimlik (ID), başlatma niyetini ifade eder. Mevcut uygulama sağlığı ve sahipten (owner) gelen herhangi bir sürüm kanıtı ise fiili yürütmeyi tanımlar. Bir aktarım kaydı veya tek başına seçili bir kimlik, çalışan her sürecin o sürümü yüklediğini kanıtlayamaz. CLI ve veri kurtarma sınırları için bkz. [Yerel bir yığını sabitleme](./releases.md#pin-a-local-stack).

### Günlükler {#logs}

Genel görüntüleyici, yerel ve çoğaltılmış uygulama günlüklerini içerir. Tam bir uygulama tanıtıcısı ve isteğe bağlı olarak kayıtlı bir uzak düğüm seçin. Varsayılan olarak arka plan servisinin günlüğü kalır; **Tüm Uygulamalar** seçildiğinde bu uygulama filtresi kaldırılır.

**Düğümler → Tanılama → Bu düğümde çalışanlar → Günlükler** yolu hem uygulamayı hem de kayıt defteri düğümünü `/logs?app=…&node=…` adresine taşır. Bu, üretim projesi yerel makinede kayıtlı olmayan uygulamalar için de çalışır. Aynı tanılama görünümü, her uygulamanın sağlık kararını ve tekil kontrollerini süreç durumundan ayrı olarak gösterir: çevrimiçi bir süreç yine de sağlıksız bir posta kuyruğuna sahip olabilir.

Tanılama; RPC aktarımını, kimlik doğrulamayı, kalp atışı güncelliğini ve yeniden deneme zamanlamasını, çoğaltma birikiminden ve onaylardan ayrı olarak raporlar. Okuma hataları, boş bir kuyruk veya incelenmemiş bir düğüm gibi görünmek yerine nedenlerini korur. Geçmiş onarımları, doğrulanan ve geri yüklenen sayıları ayrı ayrı gösterir; okunamayan bir mutabakat günlüğü uyarı olarak kalır. Aynı yorumlama `omnitron node check <id>` komutuyla da kullanılabilir; bkz. [operasyonel tanılama](./diagnostics.md#rpc-connection-and-replication).

Tanılama, çoğaltma kanalını isteğe bağlı telemetri aktarıcısından ayırır. Güncellenmiş her düğüm aktarıcı gözlemini dışa sunar: bir denetleyici yerel bir veritabanı toplayıcısı bildirebilir; bir çalışan düğüm ise açıkça **uygulanamaz** durumunu bildirir ve kalıcı çoğaltmaya işaret eder. Eski bir arka uçta eksik olan bir uç nokta, kimlik doğrulama ve bağlantı hatalarında olduğu gibi **kullanılamıyor** olarak kalır. CLI ve Console aynı sözleşmeyi yorumlar; yokluk hiçbir zaman uydurulmuş bir sağlıklı veya sıfır kayıplı okuma değerine dönüşmez.

Canlı mod `OmnitronLogs.streamLogs` uç noktasını yoklar; zaman aralıkları ve eski sayfalar `queryLogs` kullanır. Her ikisi de aynı düğüm, uygulama, seviye ve etiket filtrelerini uygular. Geçmiş sayfalama hem `from` hem de `to` sınırlarını dondurur ve her sayfada sınır satırını yeniden okur; geçmiş, imlecin altında kayarsa Console girdileri atlamak veya yinelemek yerine yenilemenizi ister. Filtreleri temizlemek, seçili proje ve yığın URL parametrelerini korur. Uygulama, düğüm ve ileti araması görünür kalır. **Filtreler** bölümü etiketleri, seviyeleri, zaman aralıklarını ve kopyalanabilir CLI komutunu genişletir; sayacı, panel daraltılmışken bile etkin gelişmiş filtre gruplarını gösterir. Bu paneli daraltmak sorguyu sıfırlamaz. İletiler dar ekranlarda ayrı bir satır kaplar ve yapılandırılmış meta verisi olmayan girdiler de dahil olmak üzere Enter, Space veya bir işaretçiyle genişletilebilir. Metin ve önem derecesi renkleri etkin açık veya koyu temayı izler.
Arama, depolanan kayıtlardaki birebir ileti metniyle eşleşir. Seviye filtresi, canlı ve geçmiş görünümlerinde seçilen her seviyeyle tam olarak eşleşir. Kaynağının tanınabilir bir önem derecesi sağlamadığı iletileri bulmak için `unknown` seçeneğini kullanın. Uzak bir düğümde aynı seçim için `omnitron logs <app> --node <node> --level unknown` komutunu kullanın. `--level warn` gibi derecelendirilmiş bir CLI filtresi daha yüksek önem derecelerini de içerir. Kaynak düğümünü, yapılandırılmış meta verileri incelemek ve — bir `traceId` mevcut olduğunda — günlük filtrelerinizi kaybetmeden **İzler** bölümündeki o dağıtık ize doğrudan geçmek için bir satırı genişletin.

Kopyalama denetimi, seçili uygulama/düğüm kapsamı için `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` komutunu sağlar. Arama, seviye ve zaman filtreleri bu temel komuta dahil değildir; CLI `--grep` parametresi bir düzenli ifadedir. Seçili çalışma alanını kaybetmeden etkin günlük filtrelerini temizlemek için **Filtreleri temizle** seçeneğini kullanın.

Rolü `OmnitronTelemetry.previewReset` ve `OmnitronTelemetry.resetHistory` izinlerini içeren yöneticiler **Günlükler** sayfasında **Geçmişi sıfırla** seçeneğini de görür. Onay adımı Prism'in `ReviewDialog` bileşenini kullanır, elle yazılan bir onay ifadesi (`RESET LOGS` veya `RESET BOTH`) ister ve [`omnitron telemetry reset`](./cli.md#telemetry-reset) ile eşleşecek şekilde onay yanıtı kaybolursa **Denetim kaydını kontrol et** seçeneğini sunar.

### Metrikler {#metrics}

**Metrikler**, CPU ve yerleşik bellek için 5 dakikalık, 15 dakikalık ve 1 saatlik pencerelere sahip Prism grafiklerini kullanır. Zaman dilimleri sırasıyla 10 saniyelik, 30 saniyelik ve 1 dakikalık ortalamalardır. Zaman etiketleri tarayıcının yerel saat dilimini kullanır; bayt değerleri ikili birimleri (KiB, MiB, GiB) kullanır. CPU değeri %100 ile sınırlandırılmaz.

Sistem çalışma alanında kartlar denetleyicinin süreçlerini özetler. Bir projede ise **Uygulamalar** ile aynı envanteri kullanarak seçili yığınlardaki uygulamaları sayar. Geçmiş kayıtları metrik, uygulama ve raporlayan düğüm kimliğini korur. Uzak yığın takma adları yığın dağıtımlarından ve düğüm kayıt defterinden çözümlenir; başka bir makinedeki eşleşen bir uygulama adı dahil edilmez. Varsayılan olarak uygulama toplamları gösterilir; alt süreç satırları isteğe bağlı olarak açılır ve üst toplamların üzerine eklenmemelidir.

- Bir seri etiketini işaretçi veya klavye ile seçerek gizleyin/gösterin ve etiketlenmiş CPU ile bellek kaynaklarını doğrudan karşılaştırın (mobil görünüm alanlarındaki erişilebilir kompakt okumalar dahil).
- **Veri**, en son değer, ortalama, tepe değeri, örnek sayısı ve son örnek zamanını içeren, klavyeyle kaydırılabilir bir tablo açar. Ortalama ve tepe değerleri ham olay düzeyindeki uç değerleri değil, döndürülen zaman dilimlerini tanımlar.
- Eksik zaman dilimleri grafik çizgisini keser. Boş bir pencere ile başarısız bir sorgunun durumları farklıdır; başarısız yenilemeler görünür bir uyarı ile önceki grafiği korur.
- **Canlı**, 10 saniyelik yoklamayı denetler. Elle yenileme kullanılabilir kalır. Kapsam veya pencere değiştirildiğinde, Canlı modu duraklatılmış olsa bile bu seçim bir kez yüklenir.
- Günlük alımı açıkça arka plan servisi genelindedir. İsteğe bağlı **Günlük deposu** paneli, seçili zaman penceresinden bağımsız olarak tüm projeler için kümülatif sayıları gösterir. Depo taraması yalnızca panel genişletilmişken ve otomatik olarak en fazla dakikada bir çalışır.
- `OmnitronTelemetry.previewReset` ve `OmnitronTelemetry.resetHistory` izinlerine sahip yöneticiler, denetleyici metrik geçmişini önizlemek ve temizlemek için **Metrikler** sayfasından **Geçmişi sıfırla** seçeneğini açabilir (`ReviewDialog` içinde `RESET METRICS` veya `RESET BOTH`); yanıt bilinmiyorsa **Denetim kaydını kontrol et** kullanılabilir.

Paneller oluşturmak için her iki çalışma alanında da [Pano Oluşturucu](#dashboard-builder) aracını kullanın. **Metrikler** ve **Pano Oluşturucu** tek bir geçmiş okuyucusunu paylaşır; bu nedenle zaman aralığını değiştirmek süreç envanterini, günlük sayılarını veya depolama durumunu yeniden getirmez.

### Topoloji {#topology}

**Çalışma Alanı** eylemi [hedef düzenleyicisini](./topology.md) açar: sürümlenmiş taslaklar, yerleşim doğrulaması, **Çoğaltma kapasitesi** paneli (yığın `capacity` alanı bildirildiğinde **Taslağa kopya ekle** seçeneğiyle birlikte), bağlantı kanıtları ve gözden geçirilmiş kabul. Kabul edilen hedefler dağıtım ve yeniden başlatma yapılandırmasından ayrıdır; çalışma zamanı geçişleri düzenleyici tarafından yürütülmez.

`/topology`; `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` ve `OmnitronInfra.listContainers` üzerinden oluşturulan bir dağıtım diyagramıdır. Seçili yığının makinelerini, uygulamalarını, sağlanan hizmetlerini ve ağ geçidini gösterir. Kenarlar, gözlemlenen ağ trafiğini değil, bildirilen hizmet sahipliğini/bağımlılıklarını temsil eder. Eksik bir okuma açıkça etiketlenir.

Grafik, her dağıtımı pencereye sığdırmak için küçültmek yerine okunabilir bir ölçekte (tek bir kart sığdığında %100) açılır. Kompakt Prism kartları bir ad, durum ve temel okumaları gösterir; süreç listeleri, imaj tanımlayıcıları ve tam yapılandırma denetçide kalır. Bağımlılık grafikleri, net bir yönlendirme oluğuna sahip tüketici/sağlayıcı kulvarları kullanır; dar ekranlarda tek sütuna dönüşür. Bağımlılık kanıtı olmayan grafikler kompakt bir ızgara kullanır. Bağlantılar denetçisi her bağlantının kanıtını açıklar.

Araç çubuğu düğüm arama, grafik ve liste görünümleri, yakınlaştırma, yerleşim kilidi, tam ekran ve yenileme işlevlerini sunar. **Grafiği sığdır** tüm düğümleri gösterir. Okunabilir bir ölçeğe dönmek için yüzde değerine tıklayın. Kaydırmak için tuvali sürükleyin, yakınlaştırmak için kıstırma hareketi yapın veya kaydırırken Ctrl/Command tuşunu basılı tutun. Tuval odaktayken ok tuşları kaydırır, `+` ve `-` yakınlaştırır/uzaklaştırır, `0` grafiği sığdırır ve `1` okunabilir görünümü geri yükler. Mini harita görünüm alanının çevresinde bir iç boşluğa sahiptir ve bir denetçi açıkken bile tuvalde yeterli alan olduğunda görünür.

Bir kartı yeniden konumlandırmak için sürükleyin. Odaklanılan bir kart ok tuşlarıyla hareket eder. Daha uzağa taşımak için Shift tuşunu basılı tutun. **Düğüm konumlarını kilitle** yanlışlıkla hareket ettirmeyi önler. Yerleşimler, seçili proje ve yığın için bu tarayıcıdaki yoklamalar ve yeniden yüklemeler boyunca kalıcıdır. **Düğümleri düzenle** bu yerleşimleri temizler ve duyarlı düzeni geri yükler. Bir düğümü aramak veya seçmek onu okunabilir bir ölçekte görünüme getirir. Bir kartı taşımak yalnızca haritadaki konumunu değiştirir.

Bildirilen bağlantılar farklı portlar kullanır ve araya giren kartların etrafından dolaşır. Paylaşılan bağımlılıklar ayrı hatlar kullanır. Aynı sütundaki kartlar arasındaki bağlantılar yanlarındaki boş alanı kullanır. Geniş tuvaller dağıtım gruplarını yan yana yerleştirir. Dar ekranlar tek bir sütun sunar. Doğrudan bağlantılarını vurgulamak için bir düğüm seçin veya bunları yalıtmak için **Bağlantılara odaklan** seçeneğini kullanın. Kayıtlı kanıtlar için **Bağlantılar** sekmesini açın. Bir kart bir rotayı engellerse ilişkisi bu listede erişilebilir kalır.

Bir düğüm seçmek, geniş pencerelerde grafiğin yanında bir denetçi, dar pencerelerde ise kalıcı bir alt pencere açar. Prism sekmeleri mevcut genel bakış, bağlantılar, yapılandırma, metrikler ve günlükler görünümlerini sunar. Yerel uygulamalar için CPU/bellek geçmişi, çekmece açıldığında uydurulan örneklerden değil metrik hizmetinden gelir. Okumalar yoklama ile güncellenir; kapsamı değiştirmek eski seçimi temizler. Bilinmeyen ana makine kapasitesi bir gösterge olarak çizilmez. Yerel yaşam döngüsü denetimleri Console izinlerini izler; uzak uygulamalar sahip oldukları yığın üzerinden yönetilmeye devam eder.

### Konteynerler {#containers}

Omnitron çalışma alanındaki `/containers`, kontrol düzlemi ve atanmamış konteynerler dahil olmak üzere bu denetleyicinin Docker envanterini gösterir. Bir projede **Tüm yığınlar**, o projeye ait yerel konteynerleri gösterir ve uzak yığınlarına bağlantı verir. Yerel bir yığın seçimi tabloyu kayıtlı sahiplik etiketleriyle daraltır. **Yerel toplam**, bu kapsamdaki satırları sayar.

Uzak bir yığın veya küme yığını seçildiğinde, yığın ayrıntı sayfasıyla aynı gözlemlere sahip, düğüme göre gruplanmış salt okunur altyapı gösterilir. Kullanılabilir her satır, bildirilen portları, yaşam döngüsü, sağlığı ve kurulumu ile birlikte hizmeti ve konteyneri gösterir. Bir düğüm boş bir envanter bildirebilir. Kullanılamayan bir envanter kapsamını ve bildirilen herhangi bir nedeni gösterir. Çalışma zamanı durumu henüz gözlemlenmemiş bildirimleri incelemek için **Yapılandırılmış hizmetler** bölümünü genişletin.

Doğrudan giriş, eksik yığın konumlarını paylaşılan proje deposu üzerinden yükler. Bilinmeyen konumlar bir yükleniyor durumu gösterir; başarısız okumalar hatayı açıklar ve Yeniden Dene seçeneği sunar. Sayfa, kullanılamayan yığın meta verilerini hiçbir zaman uzak yığın bulunmadığının kanıtı olarak ele almaz. Durum çubuğu sürekli yenilemeyi yönetir ve eşzamanlı okuyucular tek bir isteği paylaşır.

Envanter; gözlemlenen durumu, imajı, sağlığı, yayımlanan portları ve kapsamı gösterir. **Bildirilmedi** durumu sağlık kanıtı oluşturmaz ve **Hazır değil** durumu, toplu Docker sağlığından bağımsız olarak en son yerel konteyner yoklamasını (`probeIssue`) inceler. Ana makine birim marjlarını, MinIO yazma sınırlarını (eski tahminlerin yeniden kullanılmasını önleyen süresi dolmuş anlık görüntü korumalarıyla) ve etkin veya duraklatılmış depolama toplu ayırmalarını incelemek için **Alanı kontrol et** seçeneğini açın. Bir satırdan günlükleri inceleyin. Başlatma, durdurma, kaldırma ve günlük yükleme işlemleri her değişikliği incelenen konteynerin tam Docker kimliğine (`expectedContainerId`) bağlar, etkilenen konteyner üzerinde ilerlemeyi gösterir, onaylanmamış yanıtları yenilemeler boyunca uzlaştırır ve eski bir tıklamanın yeniden oluşturulan bir konteyner üzerinde işlem yapamaması için eşzamanlı yinelenen eylemleri önler. Bir yaşam döngüsü isteğinden sonra Console, başka bir eylemi etkinleştirmeden önce gözlemlenen envanteri yeniler. Zaman aşımı veya bağlantısı kesilmiş RPC, onayın kullanılamadığı anlamına gelir: işlem zaten tamamlanmış olabilir. Console bu belirsizliği gösterir ve değişikliği hiçbir zaman otomatik olarak yeniden yürütmez. Yenileme de başarısız olursa tablo son envanteri ayrı bir okuma hatasıyla korur; yeniden denemeden önce geçerli durumu inceleyin. Diğer hatalar bildirilen nedenlerini korur. Yaşam döngüsü eylemleri yine de rollere ve sahipliğe uyar. **Salt okunur** göstergesi küme veya platform kısıtlamalarını açıklar; nedenini incelemek için üzerine odaklanın.

### Dağıtımlar {#deployments}

Projeler genelindeki aktarımları ve kaydedilmiş başlatmaları görmek için sistem çalışma alanında **Dağıtımlar** bölümünü açın. Tabloyu daraltmak için bir proje veya yığın seçin. Sahibi bilinen kayıtlı bir yığın, ilgili projenin yığınına bağlantı verir. Mevcut durumunu incelemek için **Yığınlar**, bir derleme seçmek için **Sürümler** veya tam olay geçmişi için **Denetim** bölümünü açın.

Varsayılan tablo, kaydedildiğinde kaynağı, aktörü ve sürümü de dahil olmak üzere yığın başına en son kaydedilen başlatmayı gösterir. Şu anda neyin çalıştığını kanıtlamaz. Ayrı eski uygulama tablosu, istenen sürüm etiketleri ve başarı durumları bir yapıt dağıtımı oluşturmamış olan daha eski kayıtları korur. Eski değişiklik yolu hem RPC'de hem de Console'da devre dışı bırakılmıştır; dağıtım yapmak veya önceki bir sürüme dönmek için sürüm/yığın iş akışını kullanın.

Aktarım gözlemleri, içe aktarılan yapılandırmalar dahil olmak üzere seçili projeyi ve yığını izler. Her satır düğümü, uygulamayı, son aşamayı ve tanılama mesajını gösterir. **Aktarım ayrıntıları** işlem kimliğini, gözlem zamanını ve varsa sürüm kimliğini sunar. Bayat veya kesintiye uğramış bir gözlem, tamamlanma durumunun bilinmediğini gösterir. Daha eski denetleyiciler, ayrı bir genişletilebilir listeye sahip olan ilişkilendirilmemiş gözlemler döndürebilir. Sayfa yalnızca geçerli kullanıcı için izin verilen görünümleri ister. CLI, aynı gözlemleri `omnitron stack progress` aracılığıyla sunar.

### Uyarılar {#alerts}

Tüm çalışma alanlarındaki uyarıları görüntülemek için genel gezinme menüsünden **Uyarılar** bölümünü açın. Durum çubuğunda tetiklenen uyarı sayısı gösterildiğinde, doğrudan `/alerts#firing` adresindeki **Etkin Uyarılar** bölümüne gitmek için bu sayıyı seçin. Bu işlem bir proje çalışma alanından da çalışır. Durum çubuğu bağlantısı; uyarı özetini, etkin uyarıları ve kuralları okuma izni gerektirir.

Masaüstü ve sesli bildirimler etkin uyarı okuma iznini kullanır. İlk başarılı okuma, halihazırda tetiklenmekte olanları kaydeder. **Ayarlar** içinde seçilen önem düzeyinde veya bunun üzerindeki sonraki uyarılar, arka plan sekmesi dahil herhangi bir sayfadan size bildirim gönderebilir. Erişimin iptal edilmesi veya oturumun kapatılması bekleyen okumaları atar. Yeni yetkilendirilmiş bir oturum, kendi etkin uyarılar listesiyle başlar.

Etkin liste; önem düzeyi, mesaj ve tetiklenme zamanıyla birlikte en son tetiklenen en fazla 100 uyarıyı gösterir. Onaylanmış bir uyarı, çözülene kadar listede kalır. Siz bağlantıyı açmadan önce uyarılar temizlenirse bölüm, etkin uyarı olmadığını gösterir. Bir uyarıyı onaylamak ve kuralını düzenlemek ayrı ayrı ilgili izni gerektirir; kural güncellemeleri ve silme işlemleri iyimser bir `expectedRevision` geçirir, böylece eşzamanlı düzenlemeler sessizce birbirinin üzerine yazmak yerine temiz bir şekilde başarısız olur.

Birleşik **Bildirimler** çekmecesi (Prism'in `NotificationCenter` bileşeniyle oluşturulmuştur), uyarı ve akış bildirimlerini tek bir akışta birleştirir ve hesap başına özel okundu bilgilerini `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` ve `daemon.inbox_changed` anlık olayı üzerinden sekmeler arasında senkronize eder. İnceleme iletişim kutuları Prism'in `ReviewDialog` bileşenini kullanır; böylece uzun envanterler kaydırılırken başlıklar ve onay eylemleri görünür kalır.

### İşlem Hatları {#pipelines}

Tanımları düzenlemek için **İşlem Hatları**, kaydedilmiş bir çalıştırmanın adımlarını incelemek için **Çalıştırmalar** bölümünü açın. Seçili çalışma alanı tanımları mevcut hedeflerine göre, çalıştırmaları ise kabul sırasında kaydedilen hedeflere göre filtreler; çalıştırmaları doğrudan arayabilir ve her çalıştırmanın orijinal otomasyon adını hedef kapsamıyla birlikte inceleyebilirsiniz. Birden fazla yığında hedefleri bulunan bir tanım, eşleşen her çalışma alanında görünür. Yalnızca bir projeye sahip eski bir makbuz, o proje için **Tüm yığınlar** altında görünür. Kesintiye uğramış bir çalıştırmadan hedefi kontrol etmek için **Uzak makbuzları incele** veya incelenen işe devam etmek için **Kalan adımlara devam et** seçeneğini kullanın.

### İzler {#traces}

`/traces`; `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` ve `OmnitronTraces.getServiceMap` tarafından desteklenen sistem kapsamlı dağıtılmış iz görüntüleyicisidir. Bir günlük kaydının `traceId` değerinden gezinmek, gezinme bağlamını korurken eşleşen izleri doğrudan tek bir sorguda açar ve yükler. Hem liste hem de servis haritası RPC'leri 15 saniyelik yoklamada `Promise.allSettled` aracılığıyla paralel olarak çalışır (araç çubuğu düğmesi veya `R` ile manuel yenileme desteklenir); böylece bir uç noktadaki hata diğer görünümü karartmadan bir uyarı gösterir.

Son iz listesini (`AdminDataTable` üzerinden sayfalanan en fazla 50 eşleşen iz) **Servis**, **İşlem** ve **Min süre (ms)** ölçütlerine göre filtreleyin veya tüm filtreleri tek tıkla sıfırlayın. Bir iz satırını genişletmek; her yayılımın (span) servisini, işlemini, göreceli zaman çizelgesi çubuğunu, süresini ve `ok` / `error` durum etiketini gösteren **SpanWaterfall** hiyerarşisini açar. Listenin yanında **Servis Haritası**, kaynaktan hedefe çağrı sayılarını, ortalama gecikmeyi ve hata yüzdesini (hata oranı %5'i aştığında vurgulanır) tablolar.

### Düğümler {#nodes}

`/nodes` — filo düğüm envanteri. Düğüm başına:
- Durum, ana bilgisayar adı (hostname), son görülme zaman damgası.
- Çalışma süresi çubuğu (90 günlük yeşil/sarı/kırmızı dilimler — `getUptimeBar` tarafından desteklenir).
- En son kaydedilen sağlık kontrolü zamanı, daha yavaş olan geçmiş toplamadan bağımsız olarak düğüm durumuyla birlikte yenilenir. Kullanılamayan bir geçmiş okuması son kanıtı korur ve bir uyarı gösterir.
- SSH bağlantı testi.
- Düğüm başına eylemler: boşalt (drain), kaldır, düzenle.
- Bir düğümün ana bilgisayarını, SSH portunu, kullanıcısını veya kimlik doğrulama yöntemini düzenlemek, girilmiş tüm SSH kimlik bilgisi taslaklarını temizler ve yeni hedef için listelenen bir anahtar veya parola açıkça seçilene kadar **Kaydet** düğmesini engeller; keşfedilen anahtarlar hiçbir zaman otomatik olarak seçilmez. Bir düğümü yeniden adlandırmak, depolanmış kimlik bilgilerini korur. Şifrelenmiş bir anahtarı değiştirmek, ya yeni bir parola cümlesi gerektirir ya da depolanan parola cümlesini kaldırma seçeneğinin açıkça işaretlenmesini gerektirir. Anahtar keşfi erişiminin kaybedilmesi yalnızca anahtar ve parola cümlesi alanlarını temizler.
- **Tanıla**, küme katılımını, sağlıksız düğüm uygulamalarını (eski başarılı kontrolleri güncelmiş gibi sunmak yerine bayat hazırlık kontrollerinin süresini doldurarak) ve o arka uç tarafından duyurulan alıcı işlemlerini raporlar; sağlıksız düğüm filtreleri, kapsamlı tanılama incelenirken odağı korur. Daha eski bir arka plan programından gelen eksik katılım kanıtı bilinmiyor olarak gösterilir.

**Düğümler → Yönetilen arka uç güncellemeleri** bölümünde yönetici derlemeyi ve sunucu sırasını seçer. **Denetleyici kataloğundan hazırla**, her sunucuya eşleşen mühürlü bir çalışma zamanı dağıtır. Hazırlama hemen bir bağlantı döndürür ve yeterlilik ilerlemesini gösterir. **İncelenen planı uygula** seçeneğini seçmeden önce her sunucunun adayını, sahibini ve geri alma hedefini gözden geçirin. Görüntüleyiciler, nelerin tamamlandığını ve yürütmenin nerede durduğunu görmek için makbuzu yeniden açabilir. Yapıt hazırlama, CLI komutları ve kurtarma için [filo devri](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) sayfasına bakın.

### Yedeklemeler {#backups}

Değişiklik çalıştırmadan yedekleme kapsamını, arşiv kayıtlarını ve işlem makbuzlarını incelemek için **Altyapı → Yedeklemeler** (`/backups`, sistem kapsamı) bölümünü açın. Sayfa, `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` veya `OmnitronBackups.listOperations` izinlerinden en az birini gerektirir. Hem **Yedeklemeler** (`/backups?tab=archives|operations`) hem de **Ayarlar** (`/settings?tab=sessions|security|notifications`) yer imlerine eklenebilir `?tab=` URL'lerini, tarayıcı Geri/İleri geçmişini ve izin duyarlı geri dönüşü (fallback) destekler; **Ayarlar** etkin oturumları isteğe bağlı olarak yükler. Her sekme açıldığında manuel bir **Yenile** düğmesiyle bağımsız olarak yüklenir ve bir okuma başarısız olursa önceki satırları gizler:

- **Kapsam** (`getBackupStatus`): kabul duraklatma veya onaylanmamış işlem uyarıları, yapılandırılmış zamanlamalar (sonraki çalıştırma, son geçiş sonucu, hatalar, atlanan ve hariç tutulan sayıları), zamanlanmış hariç tutmalar ve yığın başına kapsam.
- **Arşivler** (`listBackups`): eski kaydedilmemiş kaynakları ve nesne gövdesi kapsamını açıkça belirterek, UTC tarihi ve boyutuyla birlikte kaynak, veritabanı, paket (bucket) veya arşiv kimliğine göre aranabilir tablo.
- **İşlemler** (`listOperations`): işlem kimlikleri ve `Reviewed · outcome still unknown` durumları dahil olmak üzere bekleyen ve incelenen yedekleme/geri yükleme makbuzları.

Görüntülenen arşiv kayıtları ve zamanlama adları denetleyici dizininden gelir; hedef erişilebilirliğini doğrulamaz veya geri yükleme hazırlığını kanıtlamaz. Değişiklikler ve operasyonel kurtarma için [`omnitron backup`](./cli.md#backups) komutunu kullanın.

### Projeler {#projects}

`/projects`, sekme görünür olduğu sürece her 15 saniyede bir yenilenen ve üst bilgideki çalışma alanı değiştirici tarafından yansıtılan sistem kapsamlı proje kayıt defteridir. Kayıtlı projeleri ada veya yola göre arayın; her kart projenin görünen adını ve kayıt tanımlayıcısını, etkin ve toplam kayıtlı yığın sayılarını (birincil ve içe aktarılan yapılandırma kaynaklarını ayırarak), mutlak dizin yolunu, etkinleştirilmiş yığınları ve kayıt yaşını gösterir; kartı seçmek o projenin çalışma alanını açar. Kayıt düzenlemeleri, proje üst verileri eşzamanlı olarak değiştiğinde bayat incelemelere karşı koruma sağlar.

Kullanılabilir eylemler `OmnitronProject` izinlerini izler:

- **Proje oluştur** (`reviewProjectCreation` ve `createProject`) — incelenmiş bir başlangıç projesi iskelesi oluşturur.
- **Mevcut proje ekle** (`addProject`) — Omnitron yapılandırması içeren mevcut bir depo dizinini (`omnitron init --existing --check` ile önizledikten sonra) kaydeder.
- **Yığınları içe aktar** (`importConfiguration`) — alt dizin yığın yapılandırmalarını seçili projeye bağlar.
- **Proje ayarları** (`updateProject`) — kayıtlı depo yolunu günceller ve bağlı yığın yapılandırmalarını listeler.
- **Kaydı kaldır** (`removeProject`) — diskteki hiçbir dosyayı veya tutulan kaynağı silmeden projenin kaydını siler ve kaldırma engellendiğinde engelleme nedenlerini (`runningStacks > 0` dahil) gösterir.

### Sistem {#system}

Bir daemon çalıştıran ana makineyi incelemek için `/system` sayfasını açın. **Host**, rolünüz uzak okumalara izin verdiğinde bağlı daemon'ı veya kayıtlı bir mesh düğümünü seçer. Seçilen düğüm ve ayrıntı sekmesi URL'de yer alır. Her okuma, bildirimi yapan ana makineyi, toplama zamanını ve süresini tanımlar. **Canlı**, sekme görünür olduğu sürece her beş saniyede bir yoklama yapar. Değerleri karşılaştırmak için duraklatın veya tek bir gözlem almak için **Sistem anlık görüntüsünü yenile** seçeneğini kullanın.

Omnitron 0.4.15'te, seçilen ana makine bir arıza bildirdiğinde **Depolamayı incele** donanım okumalarını açar. **Depolama** sekmesinde donanım durumu ve dosya sistemi kapasitesi birbirinden bağımsız olarak görünür kalır. Bir dosya sisteminde bol miktarda boş alan olsa bile kaç adet mirror üyesinin senkronize olduğunu görebilirsiniz. Bkz. [Bozulmuş bir mirror'ı tanılama](diagnostics.md#host-storage-health).

Denetleyici, kimliği doğrulanmış mesh üzerinden seçilen düğümden kendi anlık görüntüsünü ister. Her iki ucun da bu okumayı desteklemesi gerekir. Daha eski bir düğüm mesh kimlik bilgisini reddederse sayfa, düğümü ve kontrol edilmesi gereken izni adlandırır. Bir `viewer` düğüm seçebilir. Düğüm kimlik bilgisi yalnızca kendi ana makinesi için yanıt verebilir.

CPU yükü, ayrılmış bellek, en dolu bağlama noktası (mount) ve ağ aktarım hızı kompakt bir özette paylaşılır. **Genel Bakış**, ana makine ve daemon çalışma süresini, süreç belleğini, bildirilen derlemeyi ve genişletilebilir çekirdek başına yükü içerir. **Depolama**, bildirilen tüm bağlama noktalarını kullanım oranına göre kullanılabilir bayt miktarlarıyla birlikte listeler. **Ağ**, bildirilen harici arayüzleri her iki IP ailesi ve bağlantı hızıyla birlikte listeler. Güncellenmiş eşlerde (peers) hız, örnekler kullanılabilir hale geldiğinde etkin harici arayüzleri toplar. Daha eski eşler kendi orijinal ağ örnekleme kapsamlarını bildirir.

Kısmi bir anlık görüntü, eksik olan her toplayıcıyı ve nedenini adlandırır. Erişilemeyen bir eş, bir uyarıyla birlikte kendi son gözlemini korur. Ana makine değiştirmek önceki okumayı temizler. 15 saniyeden eski bir anlık görüntü bayat (stale) olarak işaretlenir. 15 saniyeden fazla ileride olan uzak bir saat ayrı olarak bildirilir. CLI ve ajanlar aynı anlık görüntüyü `omnitron --json system --node <id>` ile alabilir.

### Dashboard Oluşturucu {#dashboard-builder}

`/dashboard-builder` sayfasını açın, bir dashboard seçin ve ardından **Düzeni düzenle** seçeneğini belirleyin. **Panel ekle** ile uygulama sayıları ve kaynak toplamları, saklanan CPU veya bellek geçmişi, hatalar ve yeniden başlatmalar, denetleyici çalışma zamanı ya da tetiklenen uyarılar arasından seçim yapabilirsiniz. Başlığı, genişliği ve isteğe bağlı tam uygulama adını ayarlayın. Bir uygulama paneli seçilen projeyi ve yığını (stack) takip eder. Denetleyici panelleri kapsamlarını açıkça belirtir.

Bir paneli düzenlemek, öne veya arkaya taşımak (eşzamanlı düzen değişikliklerine karşı çakışma korumalı doğrudan klavye hareketleri dahil) ya da kaldırmak için panelin seçeneklerini kullanın. Bu eylemler klavyeden çalışır. Dar ekranlarda kartlar tek sütuna yeniden akar. Bir grafiğin **Veri** eylemi, arkasındaki kesin gözlemleri açar. Geçmiş grafikleri, orijinal zaman damgalarıyla saklanan örnekleri kullanır. Eksik örnekler boşluk bırakır. Erişilemeyen bir kaynak veya eksik bir izin etkilenen panelde görünür. Başarısız olan bir uyarı isteği sıfır sayısına dönüşemez.

**Canlı** duraklatılmışken başka bir veri kaynağı veya geçmiş penceresi seçmek onu bir kez okur. **Yenile** başka bir gözlem ister.

**Dashboard seçenekleri → Ayarlar** adı, yenileme aralığını ve geçmiş penceresini değiştirir. **Yeni dashboard** boş bir pano başlatır. **Çoğalt** bağımsız bir düzen oluşturur. **Düzeni dışa aktar** ve **Düzeni içe aktar**, tarayıcılar arasında sürümlenmiş JSON aktarır. İçe aktarmalar düzeni doğrular ve ayrı bir dashboard oluşturur. Düzen değişiklikleri bu tarayıcıda kaydedilir. Depolama yazmayı reddederse kapatmadan önce oturum düzenini dışa aktarın. Belge, panel tanımlarını ve filtreleri içerir. Ölçümler ve izinler alıcı Console'dan gelir.

### Ayarlar {#settings}

`/settings`, oturum açmış hesap ve tarayıcıya yerel uyarı tercihleri için dört Prism sekmesi kullanır:

- **Genel** — mevcut hesap profilini (kullanıcı adı, görünen ad, rol, kullanıcı kimliği) **Backend çalışma zamanı** kartı (`BackendRuntimeCard`) ile birlikte görüntüler.
- **Güvenlik** — `OmnitronAuth.changePassword` çağrılmadan önce istemci tarafında `consolePasswordError` ile doğrulanan self-servis parola değişikliği.
- **Oturumlar** — `OmnitronAuth.getActiveSessions`'dan gelen etkin oturumları listeler, `current` oturumu işaretler, mevcut olmayan tekil oturumları `OmnitronAuth.signOut` üzerinden iptal eder ve birden fazla diğer oturum etkinken **Diğer Tümünü İptal Et** seçeneğini sunar.
- **Bildirimler** — masaüstü bildirimleri (etkinleştirildiğinde tarayıcı `Notification` izni ister), sesli uyarılar ve minimum önem eşiği (`ALERT_SEVERITIES`: `info`, `warning`, `critical`) için tarayıcıya yerel (`localStorage`) açma/kapama anahtarları.

Tema seçimi (**Açık**, **Koyu**, **Sistem temasını kullan**) ayrı bir Ayarlar sekmesi yerine üst çubuktaki **Hesap** menüsünde yer alır.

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

Erişim belirteci (access token), `sessionStorage` içinde `omnitron_token` anahtarı altında tutulur (Prism'in `SessionTokenStorage` bileşeni aracılığıyla). Oturum kapatma bu anahtarı temizler ve `OmnitronAuth.signOut({ sessionId })` çağrısı yapar. `signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` metotları anonim aktarım erişimi beyan eder. Oturum kimlikleri taşıyıcı kimlik bilgileri (bearer credentials) olmaya devam eder; kimliği doğrulanmış oturum kapatma ayrıca sahipliği de kontrol eder.

## Kullanıcı arayüzünde RBAC {#rbac-in-the-ui}

Web uygulaması, daemon'ın üç insan rolünü (`viewer`, `operator`, `admin`) `OmnitronAccess.describe()` üzerinden kullanır. Yanıt, etkin RPC dekoratörlerinden ve yetkilendirme kurallarından oluşturulur. Tarayıcıda bağımsız olarak sürdürülen bir rol matrisi yoktur.

| Yüzey | Davranış |
| --- | --- |
| Gezinme ve korumalı sayfalar | Yalnızca destekleyen okuma metodu verildiğinde gösterilir (`/audit` hem `OmnitronAudit.available` hem de `OmnitronAudit.list` gerektirir; proje `/pipelines` `OmnitronPipelines.listWorkspace` gerektirir; `/backups` herhangi bir `OmnitronBackups` okuma izni gerektirir) |
| Değişiklik kontrolleri ve iletişim kutuları | İlgili RPC yeteneği bulunmadığında gizlenir |
| Erişim (Access) | Mevcut hesabın metot izinlerini gösterir; yönetici hesap kontrolleri kendi izinlerini gerektirir |
| SSH çalışma alanı | Yalnızca yöneticiye özeldir, her işlemde canlı oturum ve sahiplik kontrolleri yapılır |
| Ayarlar | Mevcut hesap/oturum tercihleri ve parola değişiklikleri |

`useAccess()` ve `Can` tiplenmiş `service.method` yeteneklerini tüketir; `AccessBoundary` Prism'in yalnızca koruma amaçlı (guard-only) kimlik doğrulama girişini kullanır. Eksik veya başarısız doğrulama hiçbir yetki vermez. Daemon her isteği bağımsız olarak uygular. Sınırlar ve genişletme noktaları için bkz. [Console erişimi](./access.md).

## Gerçek zamanlı olay akışı {#real-time-event-flow}

Web uygulaması canlı güncellemeler için `OmnitronEvents` kullanır:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.started', 'app.health_changed', 'metrics.collected', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.health_changed', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe()
```

Kanallar `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` vb. — bilinmeyen adlar `400 Bad Request` döndürür) ile doğrulanır ve `unsubscribe()` çağıran eşin aboneliğini sonlandırdığı için argüman almaz. Console, tek bir Netron API'si için iki aktarım kullanır. `OmnitronLogs.queryLogs` ve `OmnitronNodes.getKernelRollout` gibi tiplenmiş çağrılar `/netron/` altındaki HTTP aktarımını kullanır (`@omnitron-dev/omnitron/dto/services` içinden `isLostRpcAcknowledgement` ile belirsiz aktarım düşüşlerini doğrulanmış hatalardan ayırt eder). Anlık bildirim (push) olayları `/ws` adresindeki WebSocket aktarımını kullanır. Tarayıcı kendi Netron eşinin kimliğini doğrular ve `OmnitronEvents` üzerinden abone olur.

Web uygulaması, paylaşılan gerçek zamanlı depoyu besleyen tek bir `DaemonWsClient` (`src/netron/ws-client.ts`) aracılığıyla abone olur. Durum çubuğu; Erişim, Dosyalar veya Terminal sayfalarına doğrudan girişler dahil olmak üzere kimliği doğrulanmış Console boyunca bir abonelik tutar. Sayfa abonelikleri aynı bağlantıyı paylaşır; bir sayfadan ayrılmak durum çubuğunun bağlantısını kesmez.

**Canlı**, hem kimlik doğrulamanın hem de olay aboneliğinin başarılı olduğu anlamına gelir. **Yoklama (Polling)**, push bildirimlerinin kullanılamadığı ve sınırlı yoklamanın güncellemeleri sağladığı anlamına gelir. Son tüketiciyi serbest bırakmak bağlantı durumunu hemen sıfırlar; önceden bağlı olan bir sayfa geride bayat bir Canlı göstergesi bırakamaz. Oturum kapatma ve iptal edilen oturumlar aboneliklerini kapatır. Bu kurallar yetkili her rol için geçerlidir.

## Derleme / çalıştırma modları {#build--run-modes}

### Geliştirme modu {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC istemcisi göreli bir `baseUrl` kullanır, bu nedenle Vite geliştirme sunucusu bunun için daemon'a vekillik (proxy) yapar (bkz. `vite.config.ts`): `/netron/*` → `http://localhost:9801` (daemon HTTP) ve `/ws` → `:9802` üzerindeki daemon'ın Netron WebSocket aktarımı. Daemon halihazırda çalışıyor olmalıdır (`omnitron up`).

Geliştirme sunucusu kasıtlı olarak `9800`–`9803` aralığının dışında, `9810` portunda bulunur. Eskiden daemon'ın WebSocket portu olan `9802`'yi istiyordu; bu yüzden konuşmak üzere var olduğu daemon çalışırken başlatılamıyordu ve kendi `/ws` vekili yine kendisine işaret ediyordu. Üretim derlemesine karşı kullandığınız aynı hesapla oturum açın — `001_initial_schema` geçişi (migration) ilk daemon başlangıcında parolası `admin` olan tek bir `admin` kullanıcısı oluşturur (seed) ve dışarıya açılmadan önce parolanın Ayarlar → Güvenlik üzerinden değiştirilmesi gerekir. Bu başlangıç parolası (seed) kullanımda kaldığı sürece Console başlatması loopback'e geri döner. Bir master, kimlik bilgisi kontrolü başlangıç parolasının artık kabul edilmediğini doğrulayana kadar herkese açık TCP/HTTP/WebSocket kaydını reddeder; kullanılamayan bir kontrol de yayınlamayı reddeder.

### Üretim derlemesi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Derlenen paket `webapp/dist/` içine yerleşir. Doğrudan daemon tarafından **sunulmaz** — `omnitron webapp start`, `dist/` dizinini bağlayan, bunu `:9800` üzerinde sunan ve `/netron/*` isteklerini daemon'ın HTTP dinleyicisine (`:9801`), `/ws` isteklerini ise WebSocket aktarımına (`:9802`) ters vekil (reverse-proxy) olarak yönlendiren bir `omnitron-nginx` konteyneri başlatır.

Çalışan bir nginx konteyneri bu dizini doğrudan okuyabilir. Console trafik sunarken doğrulama yapmak için Omni depo kökünden [izole derleme](#publishing-console-updates) yöntemini kullanın. Çıktı dizini yeni olmalıdır.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Bir değişiklik RPC servisleri eklediğinde backend ve frontend'i birlikte etkinleştirin. `OmnitronAccess` ve `OmnitronTerminal` master başlatması sırasında kaydedilir; tarayıcı varlıklarını kopyalamak bunları etkinleştiremez. Daemon yeniden başlatmasını denetlenen iş yüklerine göre planlayın, yeni servisleri CLI üzerinden doğrulayın ve ardından sunulan varlıkları değiştirin. Geri alma (rollback) için önceki frontend'i kullanılabilir tutun.

Yeniden başlatmadan önce yalnızca toplu çevrimiçi sayısını değil, her uygulamanın durumunu ve alt süreç durumunu kaydedin. Yerel çalıştırılabilir dosyaların hâlâ var olduğunu, kurulu bağımlılık grafiğinin hedeflenen Titan örneğini çözümlediğini ve değişmez çalışma zamanı kontrollerinin geçtiğini kontrol edin. Uzun süredir çalışan süreçler, diskteki bağımlılıkları yeni bir başlangıçla uyumsuz hale geldikten sonra bile sağlıklı kalabilir.

Önceki backend'i, frontend'i, yapılandırmayı, tutarlı veritabanı anlık görüntüsünü, kilit dosyalarını (lockfiles) ve gerçek bağımlılık artifaktlarını koruyun. Yalnızca bir kaynak revizyonu veya karma (hash) manifestosu, arşivlenmemiş geliştirme bağlantılı (development-linked) bir çalışma zamanını yeniden oluşturamaz. Yeni bağımlılıkları kabul etmek için bir deneyin eski bütünlük karmasını (integrity hash) değiştirmeyin; ayrı bir devamlılık (continuation) kaydedin ve önceki sonuçlarını koruyun.

Etkinleştirmeden sonra `omnitron access show` ile etkin izinleri doğrulayın, önceden çalışan her süreci temel çizgi (baseline) ile karşılaştırın ve süreç durumuna ek olarak uygulama sağlığını kontrol edin. `admin`, `operator` ve `viewer` görünümlerini, oturum iptalini ve bağımsız olarak doğrulanmış bir SSH bağlantısını test edin. Güven değişikliklerinin ve terminal yaşam döngüsü olaylarının Denetim'de (Audit) göründüğünü doğrulayın. Doğrulamadan sonra geçici test hesaplarını kaldırın ve test kabuklarını (test shells) kapatın.

### Web uygulamasını açma {#open-the-webapp}

| Komut | Etki |
| --- | --- |
| `omnitron webapp build` | Paketi derle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Statik dosyaları ve ağ geçidini sunan `omnitron-nginx` konteynerini başlat (`-f`/`--force` yeniden oluşturur) |
| `omnitron webapp stop` | nginx konteynerini durdur ve kaldır |
| `omnitron webapp status` | Console konteynerinin çalışıp çalışmadığını / sağlıklı olup olmadığını bildir |
| `omnitron webapp open` | Çalışan web uygulamasını sistem tarayıcısında aç (durdurulmuşsa önce başlatır) |

Tüm Console yaşam döngüsü komutları, ilerleme metni olmadan tek bir yapılandırılmış sonuçla `--json` parametresini destekler. Başarılı bir başlatmanın ardından başarısız olan bir takip adımı, Console'un tekrar durdurulduğunu ima etmek yerine `outcome: "applied"` olarak bildirilir. Gözlemlenen konteyner durumunu incelemek için `omnitron --json webapp status` komutunu kullanın; bkz. [CLI çıktısı ve yaşam döngüsü sonuçları](./cli.md#webapp-console-ui).

## Proje değiştirici {#project-switcher}

Üst bilgi, geçerli URL tarafından adlandırılan çalışma alanını gösterir. Bir projeyi yeniden ziyaret etmek için çalışma alanı menüsünü kullanın. Başka bir projeye giden bir bağlantıyı açmak, yeni bir sekmede bile sizi kaynağın sahibine götürür. Tarayıcının Geri düğmesi önceki adrese ve yığın filtresine döner.

## Boş ve kullanılamayan veriler {#empty--error-states}

Sıfır kayıtla tamamlanan bir envanter boş bir durum görüntüler. İlk okuma hatası, hatasını ve bir yeniden deneme eylemini görüntüler. Önceki bir başarının ardından yenileme başarısız olduğunda, son gözlemi koruyan sayfalar bunu bayat olarak etiketler. Erişim reddi, etkilenen görünümdeki korumalı okumaları temizler. Önceki görünümden geç gelen bir yanıt onu yeniden dolduramaz. Yeniden denemeden önce geçerli çalışma alanını ve izni kontrol edin.

## Performans özellikleri {#performance-characteristics}

- **Kod bölme** — her sayfa `React.lazy` ile yüklenir.
- **HMR** — Vite + SWC; geliştirme ortamında anlıktır.
- **Yoklama + itme** — sayfalar daemon'ı belirli aralıklarla yoklar ve
  paylaşılan `zustand` gerçek zamanlı deposu itilen olayları uygular; TanStack/React Query
  önbellek katmanı yoktur. `usePolledResource` ve `usePollingEffect`, yoklamayı
  `useLayoutEffect` içinde bağlar (geri çağırma referanslarını yalnızca işlenmiş
  render'lardan sonra günceller), böylece bir görünüm askıya alındığında veya
  gizlendiğinde React `<Suspense>` zamanlayıcıların bağlantısını keser ve arka plan
  okumalarını duraklatır; ayrıca yerleşim aşaması yoklamaları sırasında bağlı
  envanter okuyucuları kullanılabilir kalır.
- `OmnitronEvents` aboneleri için **WebSocket** — sekme başına bir
  `DaemonWsClient` soketi.

## Yeni bir sayfa ekleme {#adding-a-new-page}

1. Sayfayı `src/pages/` altına yerleştirin ve lazy rotasını `src/routes/index.tsx` içinde kaydedin.
2. Sayfanın sistem veya proje kapsamını, gerekli RPC izinlerini ve yığın filtresi desteğini `src/routes/navigation.tsx` içinde bildirin. Kenar çubuğu, komut paleti ve rota koruyucusu aynı tanımı okur. Kaynaklara giden bağlantılar için paylaşılan çalışma alanı URL oluşturucusunu kullanın.
3. `src/netron/client.ts` içindeki tipli Netron servisi üzerinden okuma yapın. Proje verileri için paylaşılan envanteri, bağımsız olarak yenilenen okumalar için ise `usePolledResource` kancasını yeniden kullanın.
4. Doğrudan girişi, çalışma alanı değişikliklerini ve sayfayı kullanabilen en az ayrıcalıklı rolü test edin.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Gizli bilgileri `localStorage` içinde saklamak.** Yalnızca kimlik doğrulama
  belirtecini kullanın; gerçek gizli bilgiler için doğru yer daemon'ın
  `OmnitronSecrets` servisidir.
- **Abone olmak yerine yoklama yapmak.** `OmnitronEvents` değişikliği zaten
  yayımlıyorsa onu kullanın — daemon'ı çok sayıda RPC gidiş-dönüşünden
  kurtarır.
- **`AuthGuard` korumasını atlamak.** Her korumalı rota `<AuthGuard>`
  sarmalayıcısının altında yer almalıdır; sayfa başına geçici kimlik
  doğrulama kontrolleri tutarsızlığa yol açar.
- **Daemon'ı doğrudan `fetch` ile çağırmak.** `src/netron/client.ts` içindeki
  tipli servis vekillerini kullanın — bunlar bearer belirtecini taşır ve
  size daemon DTO'larından uçtan uca tipler sağlar.

## SSH ve rol yönetimi {#ssh-and-role-administration}

[SSH çalışma alanı](./terminal.md), Xec üzerinden bağımsız terminal sekmeleri, bölünmüş görünüm, arama, yapıştırma incelemesi ve paylaşılan bir CLI/arka uç yaşam döngüsü sağlar. Tembel (lazy) olarak yüklenir ve ilk kullanımdan sonra gezinme boyunca bağlı kalır.

[Erişim](./access.md), çalışan daemon'ın ilkesini her insan rolüne gösterir. Yöneticiler hesap oluşturabilir, rolleri değiştirebilir ve oturumları iptal edebilir. Hesap değişiklikleri ve denetim satırları birlikte işlenir; hesap dizini sorguları hiçbir zaman parola özetlerini veya ikinci faktör gizli bilgilerini döndürmez.

## Kompakt gezinme ve kaydırma {#compact-navigation-and-scrolling}

Konsol sayfaları, konum ve gezinme için tek bir içerik haritası (breadcrumb) izi kullanır. Gizli bir birinci düzey başlık ve tarayıcı sekme başlığı, erişilebilirlik için sayfa adını korur. Üst harita öğeleri istemci tarafı yönlendirmeyi kullanır, bu nedenle bölümler arasında gezinmek bağlı çalışma alanlarını ve bunların SSH oturumlarını korur. Sayfa eylemleri izin yanında kalır; içerik başlıkları yine kartları ve alt bölümleri tanımlar.

Etkin kenar çubuğu öğesi, açık kaynağın sahibi olan bölümü tanımlar. Üst içerik haritası öğeleri, operatörün okuyabileceği envanterlere bağlantı verir. Tarayıcının Geri düğmesi, yönlendiren sayfayı özgün çalışma alanı ve filtresiyle geri yükler.

Uygulama kabuğu kullanılabilir görünüm alanını kaplar. Üst bilgisi, gezinme alanı ve durum çubuğu pencere içinde sabit kalırken, sıradan sayfalar ana bölgede kaydırılır. SSH bölmeleri ve topoloji tuvali kendi iç kaydırma alanlarına sahiptir. Durum çubuğu, bağlantı ve uygulama sağlığını korurken dar ekranlarda ikincil ayrıntıları kademeli olarak gizler. Prism tema belirteçleri terminal arka plan, metin, imleç ve seçim renklerini sağlar.


### İşlemler için geri bildirim {#feedback-for-operations}

Kullanıcı tarafından tetiklenen işler, eylem noktasında anında yanıt verir. Konsolun
paylaşılan `OperationStatus` bileşeni işlem adını, ilgili bağlamı ve geçen
bekleme süresini gösterir; MUI yükleme düğmeleri tekrarlanan gönderimleri önler.
On saniye sonra durum, hâlâ onay beklendiğini açıkça belirtir. Bunlar ilerleme
tahminleri değil, bekleme göstergeleridir. Ekran okuyucular her saniye sesli bir
güncelleme almadan işlem durumunu alır; azaltılmış hareket tercihlerine saygı duyulur.

SSH bağlantısı/kapatılması, dosya açma ve kaydetme, aktarım denetimleri, hesap ve
rol değişiklikleri, yığın içe aktarmaları, topoloji okumaları/planları/değişiklikleri,
otomasyon tanımı kaydetme işlemleri, sürüm temizliği ve manuel düğüm yenileme bu
geri bildirimi kullanır. Hatalar, işlemin istendiği iletişim kutusunda veya çalışma
alanında kalır. Mutasyonlar otomatik olarak yeniden denenmez. Bir istek zaman aşımı,
uzak işlemin başarısız olduğunun veya iptal edildiğinin kanıtı olarak tanımlanmamalıdır.

Arka plan yenilemesi sırasında geçerli yetkili görünüm son başarılı okumayı
koruyabilir. Açık bir yenileme kendi bekleme durumunu gösterir. Aktarımlar daemon'dan
gelen bayt/dosya ilerlemesini korur; yayımlanmayı bekleyen bir yükleme, yalnızca tüm
baytlar iletildiği için tamamlandığı anlamına gelmez.

Her yeni eylem için tasarım sözleşmesi aynıdır: anında onay, gerçeği yansıtan bir
bekleme durumu, doğrulanmış bir sonuç veya eyleme geçirilebilir bir hata ve istendiğinde
ayrıntılar. Birincil geri bildirimi başlatan denetimin yanında tutun; yinelenen
afişlerden ve iletişim kutularından kaçının. Bilinmeyen tamamlanma durumu ayrı bir
durumdur; asla başarı veya uydurulmuş bir yüzde değildir. Klavye odağı ve erişilebilir
durum duyuruları ek bir etkileşim modu değil, eylemin bir parçasıdır.

CLI ve ajanlar, Konsol ile aynı sonuç kategorilerini ve tanılama kimliklerini
almalıdır. HTTP RPC'de kararlı sayısal hatalar; reddedilen erişimi (403), kaybedilen
kimliği (401), çakışmaları (409) ve kullanılamayan yetkiyi (503) ayırt eder. Ne bir
döndürücü ne de İngilizce bir hata dizesi otomasyon sözleşmesidir.

### Genişletilmiş bir günlük olayını okuma {#reading-an-expanded-log-event}

Genişletilmiş bir olay, ince ayırıcılarla bölünmüş hizalı bağlam ve dar bir düzey
vurgusuyla seçili satırı tek bir yüzeyde sürdürür. Çok satırlı iletiler satır
sonlarını korur ve uzun belirteçler görünüm alanı içinde alt satıra kayar. Dar
pencerelerde ileti; zaman, uygulama ve düzey bilgisinin altına taşınır ve üst veri
alanları alt alta yığılır.

Satır üzerinde **Enter** veya **Space** tuşu satırı genişletir. **Escape** tuşu
olayı daraltır ve odağı açma/kapama denetimine döndürür. Uygulama alanları, olay ve
yakalama zamanları, kaynak akışı, izleme ve etiketler bir JSON kartı açmadan
okunabilir kalır. **Ham olay**, yakalama sırası ve alındı üst verileri dahil olmak
üzere tüm özgün kaydı gösterir. **JSON'u kopyala** bu kaydı kopyalar ve pano hatası
durumunda seçilebilir metin yedeğiyle bunu bildirir.

### Tablolar, filtreler ve katmanlar {#tables-filters-and-overlays}

Paylaşılan Prism `Table` ve `AdminDataTable` bileşenleri, yatay kaydırmayı
`TableViewport` içinde sınırlar. Klavyeyle kaydırmak için adlandırılmış bir tablo
bölgesine odaklanın; `onRowClick` özelliğine sahip satırlar da iç içe bağlantıları
veya düğmeleri engellemeden Enter ve Space tuşlarını kabul eder. Sayfalama,
kaydırılan satırların dışında kalır ve kapsayıcısı dar olduğunda yeniden düzenlenir.
`maxHeight`, sayfalamayı değil satırları sınırlar. Konsol, geniş operasyonel
tabloların sütunlarını pencereye sıkıştırmak yerine onlara okunabilir bir minimum
genişlik verir.

Denetim, yalnızca yöneticilere yönelik, projeler genelindeki kontrol düzlemi
eylemlerinin geçmişidir; çalışma alanı seçicisi bunu daraltmaz. Kaynak, eylem ve
aktör filtreleri açıktır. Her satır kompakt bir zaman damgası, eylem, sonuç ve
aktör gösterir. Tam zamanı, kaynağı, kökeni ve yapılandırılmış ayrıntıları uygulama
günlükleriyle aynı alan işleyicisi üzerinden okumak için satırı tıklayarak, Enter
veya Space tuşuyla genişletin. Escape ayrıntıları daraltır. Uzun tanımlayıcılar
satır içinde alt satıra kayar.

Aktör rozetleri **Yerel istemci** (özel Unix soketi üzerinden kabul edilen
`omnitron-local`, CLI veya MCP), **Sistem** (daemon'ın kendi eylemi), **Servis**
(başka bir kontrol düzlemi sorumlusu) ve **Kullanıcı** (bir Konsol hesabı)
arasındaki ayrımı korur. Depolanan tam kimlik ayrıntılarda erişilebilir kalır; bir
rozet kullanıcı adı uydurmaz veya farklı sorumluları birleştirmez.

**Daha eskileri yükle**, görünür sayfayı dondurur ve son girdinin kimliğini izler.
Sunucu, zaman damgası eşitliklerini kimliğe göre sıralar ve zaman damgalarını
PostgreSQL içinde karşılaştırır; böylece JavaScript'in daha düşük zaman damgası
hassasiyeti kayıtları atlayamaz. **Sürdür** veya **Yenile** en yeni sayfaya döner.
Silinmiş bir imleç yenileme gerektirir; kullanılamayan bir geçmiş, boş ve sağlıklı
bir iz olarak gösterilmez. Yapılandırılmış ayrıntılar sınırlandırılmıştır ve eski
kayıtlardaki iç içe diziler dahil olmak üzere kimlik bilgileri hem yazma hem de
okuma sırasında sansürlenir. Geçmişteki `[object]` yer tutucuları, hiç
depolanmamış bilgileri kurtaramaz.

Erişim bölümü kompakt bir hesap eylemi menüsü, daraltılabilir bir rol başvurusu ve
açık bir eşleşme yok durumuna sahip temizlenebilir bir izin araması kullanır.
İzinler daemon'dan gelmeye devam eder; görsel yeniden düzenleme ilkeyi değiştirmez.

Formlar ve menüler, Prism'in MUI geçersiz kılmalarını devralır. İletişim kutuları
`100dvh` kullanarak küçük görünüm alanlarını doldurur; eylem düğmeleri
erişilebilir kalırken içerikleri kaydırılır. Uzun menü etiketleri alt satıra kayar,
form çiftleri küçük pencerelerde alt alta yığılır ve ikincil hesap eylemleri
kapatıldığında klavye odağını tetikleyicilerine geri döndürür. Bir işlemi gözden
geçirmek için bir onay iletişim kutusu açın; yalnızca bir menü veya form açmak
işlemi yürütmez.

Çalışma alanı seçimi; satır eylemleri, Select denetimleri ve bağlam menüleriyle aynı
MUI menüsünü ve Prism aralığını kullanır. Menü grupları simetrik ayırıcı aralığına
sahiptir ve menü, görünüm alanı içinde tek bir klavye bölgesi olarak kaydırılır.
Ok tuşları öğeler arasında gezinir; Home/End tuşları menünün uçlarına ulaşır. **Proje
ekle**, mevcut kayıt formunu açar ve yalnızca `OmnitronProject.addProject` ile
sunulur; formun açılması herhangi bir şey kaydetmez.

Tüm Konsol testlerini `pnpm --dir apps/omnitron/webapp test` ile çalıştırın. Bu
komut, gerçek topoloji düğüm bağlantı noktaları da dahil olmak üzere paket
paketiyle aynı takma adları kullanarak hem `test/webapp` hem de birlikte
konumlandırılmış `webapp/src` testlerini içerir.

Konsol, Prism'den gelen paylaşılan `omnitronTheme` temasını `PrismProvider` bileşenine aktarır. Tema açık ve koyu yüzeyleri, bileşen geometrisini ve etkileşim durumlarını sağlar.

## Otomasyon çalışma alanı {#automation-workspace}

Yöneticiler görev bağımlılıklarını düzenlemek, yürütme hedeflerini seçmek ve bir çalıştırma başlatmadan önce kesin tanımı gözden geçirmek için **Pipelines** bölümünü kullanır. Adımlarını ve çıktısını incelemek için kayıtlı bir çalıştırmayı açın. [Pipeline yürütme ve kurtarma](./automation.md)

**Flows**, kaynakları, kararları ve çıktıları birbirine bağlar. Bir yönetici, seçilen çalışma alanında grafiği etkinleştirmeden önce örnek bir olayı test edebilir ve önerilen etkiyi inceleyebilir. [Olay akışı oluşturma](./flows.md)

**Agent Studio**, yerel abonelik bağlayıcıları aracılığıyla bir operatörü bir ekibe bağlar. Sistem çalışma alanında bir görüşme, bir proje başlangıcı önerebilir. Bir proje çalışma alanında konuşma o projeye aittir ve tek bir yığınla sınırlandırılabilir. Taslaklar, ekler ve bekleyen gönderimler özgün konuşmalarına yalıtılmış olarak kalır ve yinelenen sorgu hedef kimlikleri reddedilir. Operatör öneriyi gözden geçirir. Dosya oluşturma ve dağıtım, ilgili servislerin izinlerini ve inceleme sürecini kullanır. [Agent Studio'yu deneyin](./studio.md#try-agent-studio)

## İzleme yapılandırması {#watch-configuration}

İzlemeyi yeniden etkinleştirmek, kayıtlı bir projeden seçilen bir yapılandırma da dahil olmak üzere daemon'ın son kabul edilen önyükleme veya yeniden yükleme yapılandırmasını kullanır. Çağıranın çalışma dizininden ilgisiz bir yapılandırmayı yeniden keşfetmez. Kayıtlı uygulamalar için derleme izleyicileri, klasik dosya izleyicileriyle aynı izleme durumunda görünür.

Tanım okumaları, ilk derlemeler ve izleme yeniden derlemeleri, derleyici kaynak etiketlerini ve tanılamaları kaynak girişine göre çözümler. Denetleyici sürecinin çalışma dizinine bağlı değildirler. Çalışma alanı paket kaynağı da aynı çözümleme ilkesi altında derlenir; kurulu paketler ise çalışma zamanı bağımlılık kimliklerini korur.


## Dosya çalışma alanı {#file-workspace}

[Dosyalar](./files.md), iki bağımsız sekmeli düğüm konumu, sürüm denetimli metin düzenleme ve dayanıklı düğümler arası kopyalama sağlar. Prism sekmeleri ve tablo görünüm alanları Console kabuğunu paylaşır; CodeMirror yalnızca bir belge açıldığında yüklenir. Dar pencereler her iki paneli de bir A/B anahtarının arkasında tutar. Varsayılan dışa aktarma `/`'dir ve yönetici yetkilendirmesi ile daemon işletim sistemi hesabı tarafından sınırlandırılır; düğüm yapılandırması kökleri kısıtlayabilir, salt okunur hale getirebilir veya erişimi devre dışı bırakabilir. Bir dizin seçmek, seçilen düğümlerde biçimleri yoklanan açık arşiv dosyası ve paketle-ve-geri-yükle modlarını sunar. Aktarım ilerlemesi anlık görüntüleri, kodlamayı, ağ baytlarını, geri yüklemeyi ve tamamlanmamış yayını birbirinden ayırır; temizleme hataları için özel bir yeniden deneme eylemi korunur.


## Paylaşılan API sözleşmeleri {#shared-api-contracts}

Console ve CLI, `@omnitron-dev/omnitron/dto/services` tarafından dışa aktarılan iletişim sözleşmelerini paylaşır. Yedekleme kapsamı, denetim sorguları, düğüm sağlığı, dağıtım ilerlemesi ve sürüm derleme ilerlemesi ortak DTO katmanında bildirilir; daemon uygulamaları da aynı tanımları kullanır. Mevcut servis türü dışa aktarımları uyumluluk için kullanılabilir kalır. Console tür denetimi daemon, veritabanı veya servis uygulamalarını yüklemez ve bir derleyici grafiği regresyon testi bu sınırı zorunlu kılar.

## Console güncellemelerini yayımlama {#publishing-console-updates}

Bir kaynak çalışma kopyasından çalıştırılan `pnpm --filter @omnitron/console build`, yayımlamadan önce tür denetimi yapar ve geçici bir dizine derler. `omnitron webapp build` de aynı yolu kullanır. Vite'ın nginx'in sunduğu dizini boşaltmasına asla izin vermez.

Karma değeri eklenmiş varlıklar, bağlı dizin yerinde kalırken yeni HTML atomik olarak değiştirilmeden önce kabul edilir. Mevcut URL'lerin baytları değişemez. Yayımlayıcı en az üç nesli ve yedi günlük bir ek süreyi korur; temizleme yalnızca yayın defterinde kayıtlı ve baytları değişmemiş dosyaları kaldırır. İlgisiz dosyaları asla budamaz. Defter ve münhasır bir yazıcı kilidi, web kökünün dışında, `dist` yanında bulunur. Sonlandırılmış bir yayımlayıcı, inceleme için PID'sini içeren bir kilit bırakır; kilidi kaldırmadan önce sürecin durduğunu doğrulayın.

Çalışma zamanı dondurucusu, `webapp/dist/index.html` olmadan bir `webapp` dizini içeren paketi reddeder. Dondurmadan önce önceden derlenmiş tam Console'u dahil edin; kasıtlı olarak başsız (headless) bir paket `webapp` dizinini tamamen dışarıda bırakır. Eksik varlıkları eklemek için mühürlenmiş bir çalışma zamanını asla değiştirmeyin: eksiksiz bir yapıt hazırlayın, doğrulayın, ardından [arka uç devri](./backend-handoff.md) iş akışı üzerinden etkinleştirin ve Console kapsayıcısını `omnitron webapp start` ile uzlaştırın.

Yalnızca başarılı varlık yanıtları önbelleğe alınır: içerik karmalı URL'ler değişmezdir; karmasız varlıklar bir saat sonra yeniden doğrulama gerektirir. Eksik parçalar (404) dahil başarısız yanıtlar `Cache-Control: no-store` kullanır. Bu, geçici olarak eksik olan bir dosyanın kurtarma sonrasında tarayıcıyı başarısız bir rotada tutmasını önler. Eski sürümlerden bu tür hataları önbelleğe almış tarayıcılar için tam yenileme (hard reload) gerekebilir.

Açık bir sekme yüklü derlemesini korur. Console, [Prism güncelleme izleyicisini](../frontend/prism/components.md#update-notices) kullanarak kendi derleme kimliğini `/console-version.json` içindeki sürümle karşılaştırır. İki bildirim farklı nedenlerle **Yeniden Yükle** seçeneğini sunar.

- **Console güncellemesi mevcut.** Sunucu farklı bir derleme kimliği bildirdi.
- **Bu sayfa yüklenemedi.** Bir kaynak yüklenemedi. Yeni bir derlemenin mevcut olduğunu varsaymadan önce bağlantıyı kontrol edin.

Başarısız bir rota açık düzenleyicileri ve terminalleri bağlı halde bırakır. **Yeniden Yükle** seçeneğini seçmeden önce taslağınızı kaydedin ve bekleyen tüm işlemleri kontrol edin. Dosya düzenleyicisinin kaydedilmemiş değişiklik koruması açık bir yeniden yükleme için de geçerlidir. Console sayfayı otomatik olarak yenilemez veya bir komutu tekrarlamaz.

Omni kaynak kökünden, bir adayı denetlemek, paketlemek ve damgalamak için yeni bir hedefle `pnpm exec xec build-console --out-dir` komutunu kullanın. İncelenmiş bir çalışma kopyasından yayımlamak için aşağıdaki komutu çalıştırın. Komut yeniden derleme yapar ve söz konusu çalışma kopyasının `webapp/dist` dizinini günceller.

```bash
pnpm exec xec build-console
```

Kurtarma için önceki incelenmiş çalışma kopyasını, kilidi ve varlıkları saklayın. Yalnızca Console'u kapsayan bir güncelleme daemon'ı, uygulamaları veya deney çalışanlarını yeniden başlatmaz. Arka uç kodunu güncellemek ayrı bir [daemon bakım işlemi](./daemon.md#updating-a-source-runtime) olarak kalır.

Console, Prism tarafından kullanılan grafik motorunu çizgi/alan ve çubuk oluşturucular, açıklamalar, klavye etkileşimi, araç çubuğu, dışa aktarımlar ve ek açıklamalar ile yapılandırır. Diğer Prism tüketicileri varsayılan motorlarını korur. Başka bir grafik türü eklerken Console'un `src/charts.ts` dosyasına ek grafik içe aktarımları ekleyin. MUI/Emotion parçaları kaynak başlatma sırasını korur; parçalama kurallarını değiştirdikten sonra yalnızca paketleyicinin başarılı çıkış koduyla yetinmeyin, derlenmiş uygulamayı bir tarayıcıda test edin.

Yayımlayıcı regresyon paketi kesintiye uğramış HTML değişimini, mevcut açık sekme varlıklarını, değişmez URL çakışmalarını ve sınırlı saklamayı kapsar. Paketi `pnpm --filter @omnitron-dev/omnitron test:console-publication` ile çalıştırın.

### Düğüm tanılamalarında geçmiş kapsamı {#historical-coverage-in-node-diagnostics}

Çoğaltma okuması, sağlıklı bir geçerli kuyruğu dayanıklı alındılar mevcut olmadan önceki kapsamdan ayırır. Denetlenen her kaynak aralığı, kontrol edilen/beklenen satırlar, mevcut ve geri yüklenen kayıtlar, doğrulama zamanı, korunan hassasiyet ve erişilemeyen daha eski geçmiş için **Alındılar öncesi geçmiş · kapsam ve boşluklar** bölümünü genişletin. Bu, `omnitron node check` ile aynı kanıtı kullanır; [kurtarma prosedürüne](./cluster.md#history-before-delivery-receipts) bakın.

İncelenmiş bir kurtarma bilinen bir boşluğu kapattığında, açılır bölüm bunun açıklamasını, doğrulama zamanını ve ayrı kanıt kaynağını gösterir. Orijinal denetim kullanılabilir kalır; çözümlenmemiş hiçbir uyarı, başarılı bir geçerli kuyruk okuması tarafından temizlenmez.


### Canlı günlük takibi ve tam geçmiş {#live-log-tail-and-complete-history}

Uygulama kartı en fazla 200 günlük kaydı ile başlar. Bir imleçle canlı takip, yoklama başına en fazla 50 eşleşen olaylık sınırlı bir pencereyle iki saniyelik aralıklarla yoklama yapar ve tarayıcıda en fazla 2.000 satır tutar. Dolmuş bir pencere açıkça işaretlenir: ani bir yoğunluk canlı takibin görüntüleyebileceğini aşabilir. Daha önceki kaynak zaman damgalarına sahip geç gelen olaylar dahil olmak üzere saklanan tüm veritabanı kaydı için geçmiş zaman aralığı ve sayfalama kullanın. Yakalama/günlük ve veritabanı onay göstergeleri, bu sınırlı görünümden bağımsız olarak dayanıklı depolamayı tanımlar. Sağlıklı bir alım göstergesi, depolanan her satırın o anda ekranda olduğu anlamına gelmez.


### Sürümler ve mevcut dağıtımlar {#releases-and-current-deployments}

Sürümler ve yığın ayrıntılarındaki **Dağıtım durumu** görünümü, mevcut proje envanterini dağıtım geçmişiyle birleştirir. Her yığının gerçek çalışan/yapılandırılmış uygulama sayısını ve düğüm erişilebilirliğini gösterir. Kaydedilen son dağıtım ayrı olarak tarihlenir ve bağlanır. Denetleyicinin depolanan yapıt sayısı seçili proje filtresini kullanır. Bir yapıt derlemek bir yığını başlatmaz. Yöneticiler, proje kapsamlı veya sistem genelinde budamayı önizlemek (etkin yığın seçimlerini koruyarak) ve önizlemenin incelenmiş SHA-256 `review` özetiyle silmeyi onaylamak için **Sürümler → Buda** menüsünü açabilir.

**Geçmiş: test** nötr bir geçmiş etiketidir. **Git: uzak dal yok**, yerel bir dağıtımı değil derleme zamanı kaynak kontrolü gözlemini tanımlar. Mevcut sürümünü doğrulamayan süreçler **Mevcut sürüm bildirilmedi** gösterir. Başarısız okumalar ve erişilemeyen düğümler bilinmiyor olarak kalır. Envanter yenilemeleri paylaşılan çalışma alanı deposunu yeniden kullanır; proje değiştirmek eski çalışma alanından gelen geç yanıtları atar.

Doğrulanmış başlatma alındıları, düğüm bazında kapsam ve eksik veya çakışan kanıtlar için somut nedenlerle birlikte dağıtım geçmişinden ayrı olarak görünür. **Kurulu dosyaları incele**, saklanan arşivlerle açık ve salt okunur bir karşılaştırma başlatır. Eylem ilerlemeyi gösterir ve zaman damgalı sonucunu başlatma kimliğinden ayrı tutar: değiştirilmiş kurulu dosyalar, belirsiz temel sürümler ve desteklenmeyen düğüm arka uçları doğrulanmış bir çalışan sürüme dönüşmez. Eşleşen giriş noktaları tam kurulum bütünlüğü olarak değil, kısmi denetimler olarak etiketlenir.

`omnitron release status <project>` aynı okuma modelini kullanır; aynı isteğe bağlı disk karşılaştırması için `--inspect-installed` ekleyin. Kanıt sınırları, JSON ve çıkış kodları için [Sürümler ve doğrulama](./releases.md#understand-what-is-built-and-what-is-running) sayfasına bakın.

## Ayrıca bakınız {#see-also}

- [CLI](./cli.md) — terminalden erişilen aynı operatör yüzeyi
- [Servis referansı](./services-reference.md) — web uygulamasının tükettiği her RPC
- [Mimari](./architecture.md) — web uygulamasının konumlandığı yer
- [Prism](../frontend/prism/index.md) — web uygulamasının kullandığı `@omnitron-dev/prism/netron` RPC istemcisini ve seçili kullanıcı arayüzü bileşenlerini sağlar (arayüzün büyük bölümü MUI'dır)
- [netron-browser](../frontend/netron/browser.md) — Prism'in netron istemcisinin üzerine inşa edildiği temel tarayıcı RPC aktarımı
