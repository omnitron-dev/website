---
sidebar_position: 11
id: "tr/omnitron/console"
slug: "/tr/docs/omnitron/console"
title: "Web konsolu"
description: "Doğru uygulamayı bulun, hazırlık durumunu ve metrikleri birlikte okuyun ve bir Console görünümünü salt okunur bir CLI kontrolüyle karşılaştırın."
locale: "tr"
canonicalId: "omnitron/console"
canonicalSha256: "8266a06527f4155c"
---

# Web konsolu {#web-console}

Console iki farklı soruyu yanıtlamanıza yardımcı olur. **Süreç çevrimiçi mi?**
Örneğini (instance) ve neslini (generation) kontrol edin. **Trafiğe hizmet verebilir mi?**
Uygulamanın hazırlık (readiness) kontrollerini ve en son gözlemlerini inceleyin.

İşlettiğiniz bir kurulumda önce `omnitron webapp status` komutunu çalıştırın.
Console çalışıyorken rapordaki URL'yi açın ve oturum açın. Durdurulmuşsa
`omnitron webapp open` kısayolu geçici bir Console da başlatabilir.
Salt okunur bir kontrol için status komutunu kullanın.

Bu kılavuz [0.4.40 Console](https://github.com/omnitron-dev/omni/tree/v0.4.40/apps/omnitron/webapp)
sürümünü temel alır. CLI ile aynı Netron RPC servislerini kullanır. Seçilen çalışma alanı
ve izinleriniz hangi veri ve eylemlerin kullanılabilir olduğunu belirler.

## Bir uyarıyı okuma {#read-a-warning}

Ekran görüntüleri Console'un bir önizleme derlemesindeki örnek verileri kullanır.
Yığını (stack), hazırlık durumunu ve metrikleri karşılaştırın. Tam boyutta açmak için bir görsel seçin.

<ConsoleGuide hydrate="visible" locale="tr" />

1. **Sample → staging → Overview** bölümünde `search` için **Process** ve **Health**
   durumlarını karşılaştırın. Yedi uygulamanın tümü çevrimiçidir. Biri bir uyarı bildirmektedir.
2. **search → Overview** sayfasını açın. Beş kontrolden dördü geçmektedir. Dizin (index)
   kuyruğu bekleyen 42 belge bildirir ve en eski belge 35 saniye önce kuyruğa alınmıştır.
3. **Metrics** sekmesini açın. Süreç başladığından beri üç istek 5xx döndürmüştür.
   Gecikme (latency) kutucuğu 60 saniyeyi kapsar ve grafikler beş dakikayı gösterir.
   Yalnızca bu toplamdan hataların zamanını belirleyemezsiniz.
4. Uyarı etrafındaki zaman aralığını incelemek için uygulama genel bakışındaki **View logs**
   düğmesini kullanın. Yeniden başlatmayı düşünmeden önce kuyruğun boşalıp boşalmadığını
   kontrol edin. Tek başına sayı, dizinlemenin durup durmadığını söyleyemez.

Aynı yığının ikinci bir görünümü için `sample` projesi ve `staging` yığını ile
[salt okunur komut oluşturucuyu](./cli.md#inspect-one-stack) kullanın. Her iki addan biri
mevcut hedefinizden farklıysa önce çalışma alanlarını değiştirin.

### Hangi başlatmayı okuyorum? {#which-launch}

Yerel uygulama kartında, denetleyici (controller) tutamacı ve süreç kimliği (PID) ile
birlikte **Runtime → Generation** bilgisini okuyun. Bir uygulama yeniden başlatma
sonrasında adını koruyabilir. Bir sonuca varmadan önce bu üç paneli kontrol edin.

| Panel | Okumanın kapsadığı alan | Sonraki adım |
| --- | --- | --- |
| **Overview** | Süreç durumu ve hazırlık durumu ayrıdır. Farklı bir nesilden gelen bir rapor bu başlatmayı doğrulayamaz. | Önce uyarıları ve hataları okuyun. Raporun süresi dolmuşsa veya yenileme başarısız olduysa, önceki sonuçlara güvenmeden önce zaman damgasını kontrol edin. |
| **Logs** | Günlük akışı yerel uygulama tutamacını izler. Başlatmalar arasında süreklilik gösterebilir. | Zamanları başlatma zamanıyla karşılaştırın. Kararlı bir pencere okumak için **Pause** düğmesini, tek seferlik getirmek için **Refresh logs** düğmesini kullanın. |
| **Metrics** | Toplam değerler yerel tutamaç içindir. CPU ve bellek geçmişi ayrı bir izin gerektirir. | En son, ortalama ve tepe değerler için **History**, ardından **Data** seçeneğini seçin. Tire işareti mevcut bir örnek olmadığını, sıfır ise ölçülmüş bir sıfırı ifade eder. |

**View logs**, odağı Logs sekmesine taşır. Uygulama URL'sini `?tab=logs` veya
`?tab=metrics` ile yer imlerine ekleyin. Arama metni URL'nin dışında tutulur.
Panel değiştirmek, önceki panelin arka plan okumalarını durdurur.

## Çalışma alanı ve yığın kapsamı {#workspace-and-stack-scope}

**Omnitron** denetleyiciyi ve yerel süreçlerini gösterir. **Projects** kayıt defterini açar. Yığınları, uygulamaları ve dağıtımlarıyla çalışmak için bir proje seçin. **Logs** ve **Topology** gibi sayfalar her iki çalışma alanında da kullanılabilir ve ilgili envanteri gösterir.

Örneğin, `reports` ve `billing` projelerinin her ikisinin de bir `dev` yığınında `api` adlı bir uygulama çalıştırdığını varsayalım. Sistem **Overview** sayfasından `reports/dev/api` satırını açın. Hedef adres `/projects/reports/apps/dev/api` olur. Başlık projeyi tanımlar ve kenar çubuğunda **Applications** etkindir. Envanter erişiminiz varsa, üst içerik haritası (breadcrumb) uygulama listesini açar. Paylaşılan bir bağlantı, yeni bir sekme ve sayfa yenileme aynı uygulamayı gösterir. Tarayıcının Geri düğmesi geldiğiniz çalışma alanına döner.

Bir projenin tam envanteri için **All stacks** seçeneğini seçin. Listeleri daraltmak için bir yığın seçin; örneğin `/projects/reports/apps?stack=dev`. Yığın ayrıntılarının kendi adresi vardır, örneğin `/projects/reports/stacks/dev`. Bir sürüm (release) kendi derleme projesine aittir ve birkaç yığından gelen gözlemlere sahip olabilir. Bir yığın seçmek bu gözlemleri daraltır ve başlangıç dağıtım hedefini belirler.

Çalışma alanı rozeti projenin yığın sayısını sayar. Alt bilgi mevcut kapsamı özetler. Dar ekranlarda başlık yalnızca yığın adını gösterir. Uzun bir adı tam olarak okumak için seçiciyi açın.

## Tutarlı eylem yerleşimi {#consistent-action-placement}

Yatay kart ve satır denetimleri, kaldırma işlemini başlangıç kenarına yerleştirir ve
olağan komutlardan önce fazladan boşluk bırakır. Kart alt bilgileri bu olağan
komutları bitiş kenarında bir arada tutar ve gruplar dar ekranlarda alt satıra geçer.
Yalnızca simge içeren denetimler, yardımcı teknolojiler için eylemlerini ve
kaynaklarını tanımlar.

Taşma (overflow) menüleri paylaşılan `RowActions` bileşenini kullanır: önce olağan
komutlar, bir ayırıcının ardından sonda yıkıcı komutlar yer alır. Klavye gezinmesi
bu sırayı izler ve Escape tetikleyicisine geri döner. Onay iletişim kutuları,
açık yıkıcı onaydan önce İptal (Cancel) düğmesini tutar. Denetimlerin sırasını
değiştirmek hiçbir zaman rol kontrollerini, sahiplik kısıtlamalarını, devre dışı
bırakılmış durumları veya onay adımlarını kaldırmaz.

## Tek bir klavye modeli {#one-keyboard-model}

Console üç odak düzeyi kullanır: **Console → çalışma alanı bölgesi → denetim**.
Görünür odak halkası etkin denetimi işaretler; dosya seçimi imleçten bağımsızdır.
Komut paleti, kenar çubuğuyla aynı yetkilendirilmiş gezinmeyi kullanır.
Klavye komutları mevcut eylemleri çağırır ve izin kontrollerini, onay iletişim
kutularını ve devre dışı bırakılmış durumları korur.

| Kapsam | Tuşlar | Eylem |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Kullanılabilir bir sayfa veya komut bul |
| Console | Ctrl/Cmd+/ | Klavye kılavuzunu aç |
| Bölgeler | F6 / Shift+F6 | Gezinme, araçlar, tablolar ve çalışma alanları arasında ileri / geri git |
| Mevcut görünüm | `/`, R | Kullanılabilir aramaya odaklan; mevcut görünümü yenile |
| Denetimler | Tab / Shift+Tab | Denetimler arasında geçiş yap; ok tuşları sekmeleri ve menüleri yönetir |
| Tablolar | Yukarı/Aşağı, Home/End, Page Up/Down | Satırlara göz at; Enter açar, Space seçer, Escape görünüm alanına döner |
| Dosya listesi | Tab / Shift+Tab | Bir panele dosya listesinden gir; dar ekranlar dahil A/B arasında geçiş yap |
| Dosyalar | Escape | Dosya listesi ile denetimleri arasında geçiş yap |
| Dosya listesi | Shift+Yukarı/Aşağı, Space, Ctrl/Cmd+A | Seçimi genişlet, bir dosyanın seçimini değiştir, yüklenen girdileri seç |
| Dosyalar | Enter, Sol/Sağ, Alt+Sol/Sağ | Aç, üst/seçili dizin, dizin geçmişi |
| Dosyalar | Ctrl/Cmd+L | Mevcut yolu düzenle |
| Dosyalar | F2, F4, F5, Delete | Yeniden adlandır, aç/düzenle, diğer panele kopyala, çöp kutusuna taşı |
| Günlükler | Home | Görüntülenen en son günlüklere atla |
| Topoloji | 0, 1 | Grafiği sığdır, okunabilir ölçeği geri yükle |

Bir dosya paneline kenar çubuğundan Tab, F6 veya programatik odakla girmek,
tıpkı işaretçiyle bir satır seçmek gibi doğrudan dosya listesine odaklanır. Ardından
Tab tuşu A/B arasında geçiş yapar. Escape, olağan Tab gezinmesinin kullanılabildiği
panel araçlarına girer; Escape listeye geri döner. Bir giriş alanına veya seçiciye
tıklamak, doğal davranışını kasıtlı olarak korur. F6, iç içe geçmiş içerik
haritaları (breadcrumbs) hariç çalışma alanı bölgeleri arasında geçiş yapar.
Ayrıca SSH girişinden çıkar; bir düzenleyici iletişim kutusunda hiçbir zaman
arka plan denetimlerine geçmeden o iletişim kutusunun sekmeleri, araçları ve
belgesi arasında döngü yapar. Bunların diğer kısayolları ve metin girişleri o
yüzeyde kalır; Console yazılan komutları, metin oluşturmayı (IME) veya işlenmiş
tuş olaylarını yakalamaz. İletişim kutuları arka plan komutlarını askıya alır.
Korunan, gizli bir Files veya SSH çalışma alanı başka bir sayfa için kısayol
çalıştıramaz.

Komut paleti Prism `CommandPalette` bileşenini kullanır; paylaşılan tablo ve arama
davranışı Prism `TableViewport` ve `SearchInput` bileşenlerinden gelir. Yeni Console
bölümleri anlamlı bölgeler için bu temel bileşenleri ve `data-keyboard-region`
özniteliğini kullanmalıdır. Mevcut arama/yenileme düğmeleri `data-console-command`
ekleyebilir; özelleşmiş çalışma alanları ise yalnızca görünürken etkin olan bağlam
eylemlerini `useConsoleActions` ile kaydeder. Başka bir genel keydown dinleyicisi
eklemekten kaçının. Her komutun geri çağırma işlevini (callback) işaretçi
denetimiyle paylaşın ve izinleri RPC sınırında yeniden kontrol edin.

## Topolojide bağımlılık kanıtları {#dependency-evidence-in-topology}

Topoloji, ölçülen süreç/konteyner durumunu yapılandırılmış ilişkilerle birleştirir.
`OmnitronProject.getTopology`, başlatma oluşturucuyla (launch builder) aynı uygulama
tanımlarını, altyapı çözümleyicisini, ortam önceliğini ve yığın kasası (stack vault)
referanslarını kullanır. Salt okunur tanılama, yakalanan önyükleme meta verilerini
ve yapılandırma dosyalarını kullanır; hiçbir zaman uygulama önyüklemelerini içe
aktarmaz veya uygulama kaynak kodunu derlemez. Meta veriler arka uç devirleri
boyunca korunur. Yakalanan bir bildirim bulunmadığında, dosya/ortam bağımlılıkları
yine de gösterilir ve kapsam eksik olarak işaretlenir. Veritabanı, Redis, S3 ve
bildirilen servis uç noktalarının yanı sıra `dependsOn` ilişkilerini çıkarır.
Ayrı bir grafik yapılandırması gerekmez. Paylaşılan servisler her tüketiciden
bağlantılar alır; harici uç noktalar, bağımsız bir çalışma zamanı kanıtı olana
kadar **configured / unknown** durumuyla ayrı düğümler olarak yer alır.
Yerel bir geri döngü (loopback) uç noktası, servisi ve yayınlanan bağlantı noktası
tam olarak tek bir sağlayıcıyı tanımladığında aynı daemon üzerindeki başka bir
projede bulunan paylaşılan bir konteynerle eşleşebilir. Uzak geri döngü adresleri
fiziksel düğümlerinde kalır; belirsiz eşleşmeler yapılandırılmış uç noktalar olarak
kalır. Sistem görünümü uygulamaya özgü kapsam uyarılarını görüntülediği uygulamalarla
sınırlar; proje görünümleri ise yığın kapsamlarını korur.

Sağlayıcıları, tüketicileri ve her ilişkiyi kuran yapılandırma anahtarlarını
incelemek için bir düğüm seçin ve **Connections** sekmesini açın. Oklar tüketiciden
sağlayıcıya doğru işaret eder; sahiplik bağlantıları **Provisioned for** etiketini
taşır. Kesikli bağımlılık bağlantıları ölçülen trafiği değil yapılandırmayı tanımlar.
Kullanıcı bilgisi (userinfo), URL yolları, sorgu parametreleri, hash değerleri ve
kimlik bilgileri bu topoloji yanıtına hiçbir zaman girmez. Eksik tanımlar veya
kullanılamayan arka uç desteği, görünüşte eksiksiz boş bir grafik yerine eksik veri
mesajı üretir.

Sistem çalışma alanı, bu daemon'ın uygulamalarını ve konteynerlerini projeler
genelindeki uzak yığın gözlemleriyle birleştirir; bir proje çalışma alanı bu
envanteri daraltır. Bu bir paket izleme (packet trace) değildir: yalnızca uygulama
kodu içinde oluşturulan keyfi bağlantılar çıkarılamaz ve mevcut yapılandırma henüz
yeniden başlatılmamış bir süreçten farklı olabilir. Yeşil bir konteyner, her
tüketicinin ona olan bağlantısını değil, kendi bildirdiği sağlığı doğrular.

CLI aynı kanıtları döndürür:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Tüketici/sağlayıcı şeritleri bağlantılar için yer bırakır ve dar ekranlarda tek
sütuna yeniden akar. Bir düğüm seçmek bağlantılarını vurgular; denetçi (inspector)
ayrıca metinsel bir gösterim sunar. Kontrol düzlemi (control plane), boş bir
uygulama projesi olarak değil, sistem çalışma alanı olarak bir kez görünür.
Paket kimliği, onu tesadüfen `omnitron` olarak adlandırılmış bir kullanıcı
uygulamasından ayırır.

## Teknoloji yığını {#tech-stack}

| Katman | Seçim |
| ----- | ------ |
| Çatı (Framework) | React 19 |
| Derleme | `@vitejs/plugin-react-swc` ile Vite 8 |
| Yönlendirme | `react-router-dom` 7 |
| Arayüz bileşenleri | `@mui/material` (Emotion), `@omnitron-dev/prism` paketinden seçili bileşenlerle |
| RPC istemcisi | HTTP + WebSocket üzerinden `@omnitron-dev/prism/netron` (`createMultiBackendClient`) |
| Grafikler (Charts) | Prism `Chart` / `useChart` (tembel yüklenen ApexCharts) |
| Çizgeler (Graphs) | `@xyflow/react` (topoloji, bağımlılık grafikleri) |
| Durum yönetimi | `src/stores/` içinde `zustand` depoları |
| Kod bölme | Sayfa başına `React.lazy()`; xterm SSH ile yüklenir; Prism bileşenleri açık alt yollar kullanır |

## Dosya sistemi düzeni {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — olduğu gibi sunulan statik varlıklar
- `src/`
  - `main.tsx` — giriş noktası
  - `app.tsx` — <App/> kökü
  - `routes/` — yönlendirici tanımı
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — Tembel yüklenen (lazy-loaded) Console bölümleri
  - `components/` — paylaşılan arayüz yapı taşları
  - `hooks/` — özel React kancaları (hooks)
  - `netron/` — Netron istemcisi ve tipli daemon servis bağlamaları
  - `auth/` — oturum, etkin izinler ve sayfa erişimi
  - `stores/` — zustand durum depoları
  - `assets/` — simgeler
  - `utils/`
  - `stubs/` — Prism tarafından dahil edilen Node yerleşik modülleri için fs/path taslakları (stubs)
:::

## Rota haritası {#route-map}

Kenar çubuğu ve komut paleti aynı hedefleri, izinleri ve beş görev grubunu (**Çalışma alanı**, **Teslimat**, **Gözlemlenebilirlik**, **Altyapı** ve **Yönetim**) kullanır. Üst bilgi; etiketli bir **Komutlar** tetikleyicisi (`Ctrl/Cmd+K`) ile kullanıcı adınızı ve rolünüzü, açık tema seçeneklerini (**Açık**, **Koyu**, **Sistem temasını kullan**), **Klavye kısayolları** ve **Çıkış yap** öğelerini gösteren bir **Hesap** menüsü sunar. Daemon, Console çağırdığında her okumayı veya eylemi denetler. Oturum açtıktan sonra bir kaynağı çalışma alanı ve genel adıyla açın. Geçersiz veya yetkisiz adresler, reddedilen sorguları yeniden oynatmadan erişilebilen ilk açılış sayfasına doğrudan bağlantı içeren bir kullanılamıyor bildirimi gösterir; kayıtlı yer imleri, gezinmeden önce izinleri ve mevcut yığınları doğrular.

| Konum | Bölümler | Örnek URL'ler |
| --- | --- | --- |
| Sistem | Projeler, Düğümler, Yedekler, SSH çalışma alanı, Dosyalar, İzler, Uyarılar, Erişim, Denetim, Sistem ve Ayarlar | `/projects`, `/nodes`, `/backups`, `/audit` |
| Proje | Uygulamalar ve Yığınlar | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Her ikisi | Genel Bakış, Agent Studio, Sürümler, Dağıtımlar, İşlem Hatları, Günlükler, Metrikler, Topoloji, Konteynerler ve Pano Oluşturucu | `/` ve `/projects/reports`, `/metrics` ve `/projects/reports/metrics?stack=dev` |

Yerel bir proje uygulaması, kendi projesinin **Uygulamalar** bölümünde açılır. Uzak bir dağıtım, onu bildiren yığını açar. Tek başına çalışan bir süreç denetleyiciye aittir ve sistem **Genel Bakış** ekranından incelenebilir. Bir hesabın bir süreci inceleme izni ile onu başlatma veya durdurma izni ayrı ayrı denetlenir.

## Sayfa sayfa {#page-by-page}

### Genel Bakış {#dashboard}

Uzak bir düğümde gözlemlenenler de dahil olmak üzere uygulamalarını görmek için bir proje ve yığın seçin. Sistem çalışma alanında envanter bu daemon'ın süreçlerini kapsar. Özet, çevrimiçi uygulamaları ve çalışan yığınları sayar; seçim için bildirilen CPU ve yerleşik bellek değerlerini toplar.

**Süreç** ve **Sağlık** sütunlarını birlikte değerlendirin. Bir uygulama çevrimiçiyken sağlık yoklaması başarısız oluyor olabilir. **Sağlık bilinmiyor**, denetleyicinin elinde bir gözlem olmadığı anlamına gelir. Doğrulanmış hatalar ve performansı düşmüş uygulamalar en üstte görünür. Tabloyu daraltmak için uygulama arama alanını (**Uygulamaları filtrele**, Escape tuşu odağı koruyarak temizler) **Dikkat gerektiriyor** seçeneğiyle birlikte kullanın. Durdurulmuş uygulamalar yer tutucu sıfır CPU, bellek, çalışma süresi ve yeniden başlatma sayılarını gizler; **Kaynak dağılımı** yalnızca çevrimiçi uygulamaları kapsar. URL projede artık bulunmayan bir yığını seçerse Genel Bakış, **Tüm yığınları görüntüle** bağlantısını içeren bir uyarı gösterir. **Metrikler** bölümüne sistem çalışma alanından da doğrudan bağlantı verilir. Uygun erişimle, yerel bir ad ilgili uygulamayı, uzak bir ad ise onu bildiren yığını açar.

Seçimdeki en yüksek altı CPU veya bellek ölçümünü karşılaştırmak için **Kaynak dağılımı** bölümünü genişletin. Console 0.4.13 sürümünden itibaren başlık ve açılır ok tek bir açma/kapama düğmesini paylaşır. Klavye kullanıcıları Tab ile üzerine odaklanabilir ve Enter veya Boşluk tuşuyla açıp kapatabilir. Ölçek en büyük ölçümü izler. Birden fazla çekirdek kullanıldığında CPU %100'ü aşabilir. Başarısız bir yenileme kaynağı belirtir ve son kullanılabilir ölçümleri korur. İlk başarılı envanter okumasından önce Console hatayı gösterir ve **Yeniden dene** seçeneğini sunar. Periyodik yoklama gizli bir sekmede duraklatılır.

### Uygulama listesi ve ayrıntısı {#apps-list--detail}

Bir projede **Uygulamalar** bölümünü açın. Her satır bir dağıtımı ve onun yığınını, süreç durumunu, gözlemlenen sağlığını, örnek sayısını, PID'sini, çalışma süresini, CPU ve bellek kullanımını gösterir. Uygulama veya yığın adına göre arama yapın ya da süreç durumuna göre filtreleyin. Bu filtreleri temizlemek, seçili yığın içindeki envanteri geri yükler.

Yerel bir uygulama için **Genel Bakış**, süreç ölçümlerini ve sağlık denetimlerini gösterir. **Günlükler**, günlük kayıtlarını ve seviye filtrelerini sunar. **Metrikler**, açıldığında geçmiş verilerini yükler. İlgili izinlere sahip operatörler durdurulmuş bir uygulamayı başlatabilir, çalışan bir uygulamayı yeniden başlatabilir veya durdurabilir ya da gözlemleri yenileyebilir. Her satır kendi nitelikli uygulama tanıtıcısını doğrular ve tanıtıcı başına eşzamanlı bir devam eden işlem kilidi tutar; böylece diğer satırlar yanıt vermeye devam ederken tek bir sürece yapılan eşzamanlı tıklamalar komutları yineleyemez; hatalar o proje, yığın ve tanıtıcı ile sınırlı kalır. Bir komut zaman aşımına uğrarsa veya RPC onayını kaybederse Console, başarısızlığı kesin bir sonuç gibi bildirmek yerine yeniden denemeden önce süreci kontrol etmenizi önerir ve envanteri yeniler. Uzak yaşam döngüsü eylemleri hedef yığına aittir.

### Yığınlar {#stacks}

**Yığınlar**, çalışma zamanı durumu, çevrimiçi ve yapılandırılmış uygulamalar ile düğüm sayısı dahil olmak üzere geçerli kapsam için kartlar gösterir.

Çalışma zamanını incelemek için bir yığın açın. Özet bölümü hazır olma durumunu, kapsamı (uygulama envanteri kısmi olduğunda `X/Y nodes observed` bilgisi dahil), replikasyon sağlığını (bir düğüm güncel bir kuyrukla bile bir önem derecesi veya son hata bildirdiğinde `Check replication on N node(s)` uyarısını işaretleyerek) ve gözlemlenen herhangi bir arıza veya koruma sorununu (`Not ready`) gösterir. **Çalışma Zamanı**, uygulamaları ve altyapıyı, istenene kadar PID, çalışma süresi ve tek örnek sütunlarını daraltılmış tutan bir **Süreç ayrıntıları** anahtarıyla birlikte listeler. **Sürümler ve geçmiş**, açıldığında başlatma kanıtlarını ve kaydedilmiş sonuçları tembel (lazy) olarak yükler ve sürüm durumunu yalnızca etkinken yoklar. **Yapılandırma**, bildirimi ve altyapı ilkesini gösterir. İzin verilen bir değişikliğe sahip operatörler için bu sekme **Yapılandırma ve eylemler** adını alır. Başlatma, dağıtım ve durdurma işlemleri normal inceleme ve yetkilendirme yollarını kullanır.

Onaylanmış imzalı bir durdurmaya sahip yığın, operatörlere **Yüklü uygulamaları sürdür** seçeneğini sunar. Ayrıntı sayfası her hedefin makbuzunu, onaylanan uygulamalarını ve başarısızlık nedenini gösterir. Kısmi bir kurtarma veya eski bir makbuz sonrasında **Yeni durdurmayı incele…**, yeni bir inceleme için envanteri açar. Bkz. [Yüklü uygulamaları sürdür](./projects.md#resume-installed-applications).

Bir yığın kartındaki veya ayrıntı sayfasındaki **Tanıla**, isteğe bağlı bir hazırlık raporu açar. Başlatma işleminden ayrıdır: hiçbir zaman hizmet sağlamaz, uygulama başlatmaz, konteyner sağlık komutlarını çalıştırmaz veya veritabanı geçişlerini uygulamaz. İlerleme göstergesi hemen görünür; sonuçlar bir gözlem zamanı, tekil nedenler ve sonraki eylemleri içerir. **Dikkat gerektiriyor**, doğrulanmış denetimleri gizler. Başarısız bir yenileme önceki raporu korur ve bayat olarak işaretler.

Rapor **Doğrulandı**, **Planlanan değişiklik**, **Engellendi** ve **Doğrulanmadı** durumlarını birbirinden ayırır. Mevcut olmayan bir PostgreSQL konteyneri planlanan bir oluşturma olabilir; başka bir yığına ait bir ad veya dolu bir port ise engelleyicidir. Eksik imajlar çekme (pull) gerektirir; eksik adlandırılmış birimler boş olarak başlatılır. Eksik bağlama noktaları (bind mount), kullanılabilir boş bir yapılandırma dizini olarak ele alınmak yerine başlatmayı engeller.

Salt okunur tanılama, kayıtlı önyükleme bildirimlerini ve geçerli statik uygulama yapılandırmasını kullanır. Eksik veya değişmiş bildirimler doğrulanmamış olarak kalır. Yöneticiler, güvenilir proje kodunu yalıtılmış süreçlerde açıkça içe aktaran **Bildirimleri yenile…** seçeneğini kullanabilir ve ardından tanılamayı tekrarlayabilir. Bu, raporu görüntülemekten bağımsız bir izindir.

İlk uygulama yerel Docker önkoşullarını denetler. Uzak yığınlar için yapılandırmayı ve yerleşimi doğrular ancak hedef ana bilgisayar önkoşullarını açıkça doğrulanmamış bırakır; bu iş istasyonunun Docker'ını hiçbir zaman uzak bir düğüm için kanıt olarak kullanmaz. Tamamlayıcı RPC ve ana bilgisayar hizmeti kanıtları için Düğümler tanılamasını ve `omnitron infra inspect project/stack` komutunu kullanın. Veritabanı kimlik bilgileri, şema, geçişler ve uygulamanın başarıyla başlatılması bu denetimin kapsamı dışındadır.

Yığın ve uygulama oranları sırasıyla **çalışan / yapılandırılmış** ve **çevrimiçi / yapılandırılmış dağıtımlar** anlamına gelir. Çalışan bir uzak yığına ve durdurulmuş bir yerel yığına sahip bir proje `1/2 stacks`, her iki yığında da bildirilen altı uygulama ise `6/12 apps` olarak görünür. Yalnızca yerel yığının seçilmesi `0/1` ve `0/6` sonuçlarını verir. Alt bilgi ve pano, yığınları ve uygulamaları aynı envanter yanıtından okur; geç gelen yanıtlar başka bir çalışma alanının sayaçlarının yerini alamaz. Başarısız gözlemler, sayılarını bir bayatlık işaretiyle birlikte korur. Çalışma alanı menüsü, gözlemlenmemiş durumu canlı gibi sunmak yerine etkin olmayan projeler için yapılandırılmış yığın toplamlarını gösterir.

Yerel bir yığının sürüm kartı, kalıcı seçimini **Sonraki başlatma için sürüm** olarak etiketler. Bir sürümü denetlemek için **Sürümü dağıt…** seçeneğini açın. **Sürümü hazırla**, bir bakım penceresinden önce dosyalarını doğrular. Aday sürümün bildirimleri eksik veya bayatsa, bir yönetici o sürüm ve yığın için **Bildirimleri güncelle…** seçeneğini seçebilir. İletişim kutusu, yakalama işleminden sonra kabul koşullarını yeniden denetler. **Yığını incele**, mevcut süreçlerinin durdurulması gerektiğinde hedefi açar. Onaylanmış bir durdurmanın ardından **Dağıt**, seçili kodu başlatır. **Çalışma ağacını kullan…**, kaynak koddan başlatmaya izin veren durdurulmuş yerel yığınlarda görünür. Yığını kayıtlı dizininden başlatır ve gelecekteki yeniden başlatmalar için seçimi değiştirir.

**Durdurmayı incele…** içinde yalnızca uygulamaları durdurmak için **Altyapıyı koru** seçeneğini etkinleştirin. Onay düğmesi **Uygulamaları durdur** olur ve envanter, korunan kaynakları **Korunan konteynerler** olarak etiketler. Seçenek kapalıyken **Yığını durdur**, uygulamalar sonlandıktan sonra **Kaldırılacak konteynerler** altında listelenenleri kaldırır. Mod değiştirmek önceki incelemeyi geçersiz kılar ve yeni bir özet (digest) alır; yedek inceleme yüklenirken, eksikken veya denetleyici tarafından desteklenmiyorsa onay devre dışı kalır. Bir izleyici aynı envanteri inceleyebilir ancak her iki durdurma işlemini de yürütemez. Korunan konteynerler, uygulama durumu **Durduruldu** olsa bile çalışma zamanı tanılama ekranında görünür kalır. Her iki mod da seçili sürümü temizlemez ve ikisi de açık bir başlatma yapılana kadar otomatik uygulama sürdürmeyi devre dışı bırakır.

Seçili kimlik (ID) yalnızca başlatma niyetini ifade eder. Gerçek yürütmeyi, güncel uygulama sağlığı ve yürütme sahibinden gelen sürüm kanıtları tanımlar. Tek başına bir aktarım kaydı veya seçili kimlik, çalışan her sürecin o sürümü yüklediğini kanıtlayamaz. CLI ve veri kurtarma sınırları için bkz. [Yerel bir yığını sabitle](./releases.md#pin-a-local-stack).

### Günlükler {#logs}

Genel görüntüleyici, yerel ve çoğaltılmış uygulama günlüklerini içerir. Tam bir uygulama tanıtıcısı ve isteğe bağlı olarak kayıtlı bir uzak düğüm seçin. Varsayılan olarak daemon günlüğü gösterilmeye devam eder; **Tüm Uygulamalar** seçildiğinde bu uygulama filtresi kaldırılır.

**Düğümler → Tanılama → Bu düğümde çalışanlar → Günlükler** yolu hem uygulamayı hem de kayıt defteri düğümünü `/logs?app=…&node=…` adresine taşır. Bu, üretim projesi yerel makinede kayıtlı olmayan uygulamalar için de çalışır. Aynı tanılama görünümü, her uygulamanın sağlık kararını ve bireysel kontrollerini süreç durumundan ayrı olarak gösterir: çevrimiçi bir sürecin hâlâ sağlıksız bir posta kuyruğu olabilir.

Tanılama; RPC aktarımını, kimlik doğrulamayı, nabız (heartbeat) güncelliğini ve yeniden deneme zamanlamasını, çoğaltma birikiminden ve onaylardan ayrı olarak raporlar. Okuma hataları, boş bir kuyruk veya incelenmemiş bir düğüm gibi görünmek yerine kendi nedenlerini korur. Geçmişe dönük onarımlar doğrulanan ve geri yüklenen sayıları ayrı ayrı gösterir; okunamayan bir uzlaştırma günlüğü uyarı olarak kalır. Aynı yorumlama `omnitron node check <id>` üzerinden de kullanılabilir; bkz. [operasyonel tanılama](./diagnostics.md#rpc-connection-and-replication).

Tanılama, çoğaltma kanalını isteğe bağlı telemetri aktarıcısından (telemetry relay) ayırır. Güncellenmiş her düğüm kendi aktarıcı gözlemini sunar: bir denetleyici yerel bir veritabanı toplayıcısı bildirebilir; bir çalışan düğüm ise açıkça **uygulanamaz** bildirir ve kalıcı çoğaltmaya işaret eder. Daha eski bir arka uçtaki eksik bir uç nokta, kimlik doğrulama ve bağlantı hataları gibi **kullanılamıyor** durumunda kalır. CLI ve Console aynı sözleşmeyi yorumlar; veri yokluğu hiçbir zaman uydurulmuş bir sağlıklı veya sıfır kayıplı okuma hâline gelmez.

Canlı mod `OmnitronLogs.streamLogs` uç noktasını yoklar (polling); zaman aralıkları ve daha eski sayfalar `queryLogs` kullanır. Her ikisi de aynı düğüm, uygulama, seviye ve etiket filtrelerini uygular. Geçmiş sayfalama işlemi hem `from` hem de `to` sınırlarını dondurur ve her sayfada sınır satırını yeniden okur; geçmiş, imlecin altında kayarsa Console, girdileri atlamak veya yinelemek yerine yenileme yapmanızı ister. Filtreleri temizlemek seçili proje ve yığın (stack) URL parametrelerini korur. Uygulama, düğüm ve mesaj araması görünür kalır. **Filtreler**; etiketleri, seviyeleri, zaman aralıklarını ve kopyalanabilir CLI komutunu genişletir; üzerindeki sayaç daraltılmış durumdayken bile etkin gelişmiş filtre gruplarını gösterir. Bu paneli daraltmak sorguyu sıfırlamaz. Mesajlar dar ekranlarda ayrı bir satır kaplar ve yapılandırılmış üst veri içermeyen girdiler dahil olmak üzere Enter, Space veya bir işaretçiyle genişletilebilir. Metin ve önem derecesi renkleri etkin açık veya koyu temayı takip eder.
Arama, saklanan kayıtlardaki birebir mesaj metniyle eşleşir. Seviye filtresi, canlı ve geçmiş görünümlerde seçilen her seviyeyi tam olarak eşleştirir. Kaynağı tanınabilir bir önem derecesi sağlamamış mesajları bulmak için `unknown` seçeneğini kullanın. Uzak bir düğümde aynı seçimi yapmak için `omnitron logs <app> --node <node> --level unknown` komutunu kullanın. `--level warn` gibi dereceli bir CLI filtresi daha yüksek önem derecelerini de içerir. Kaynak düğümünü ve yapılandırılmış üst verisini incelemek için bir satırı genişletin.

Kopyalama denetimi, seçili uygulama/düğüm kapsamı için `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` komutunu sağlar. Arama, seviye ve zaman filtreleri bu temel komuta dahil edilmez; CLI `--grep` parametresi bir düzenli ifadedir (regular expression).

### Metrikler {#metrics}

**Metrikler**, CPU ve yerleşik bellek (resident memory) için 5 dakikalık, 15 dakikalık ve 1 saatlik pencerelerle Prism grafiklerini kullanır. Zaman dilimleri (buckets) sırasıyla 10 saniyelik, 30 saniyelik ve 1 dakikalık ortalamalardır. Zaman etiketleri tarayıcının yerel saat dilimini kullanır; bayt değerleri ikili birimler (KiB, MiB, GiB) kullanır. CPU %100 ile sınırlandırılmaz.

Sistem çalışma alanında kartlar denetleyicinin süreçlerini özetler. Bir projede ise **Uygulamalar** ile aynı envanteri kullanarak seçili yığınlardaki uygulamaları sayarlar. Geçmiş veriler metrik, uygulama ve raporlayan düğüm kimliğini korur. Uzak yığın takma adları (aliases) yığın dağıtımlarından ve düğüm kayıt defterinden çözümlenir; başka bir makinedeki eşleşen bir uygulama adı dahil edilmez. Uygulama toplamları varsayılandır; alt süreç satırları isteğe bağlı olarak etkinleştirilir ve üst toplamlara eklenmemelidir.

- Gizlemek veya göstermek için işaretçi ya da klavye ile bir seri yongasını (chip) seçin.
- **Veri**, en son değer, ortalama, tepe değer, örnek sayısı ve son örnek zamanını içeren klavye ile kaydırılabilir bir tablo açar. Ortalama ve tepe değer, ham olay düzeyindeki uç değerleri değil, döndürülen zaman dilimlerini (buckets) tanımlar.
- Eksik zaman dilimleri çizgiyi keser. Boş bir pencere ile başarısız bir sorgunun farklı durumları vardır; başarısız yenilemeler önceki grafiği görünür bir uyarı ile korur.
- **Canlı**, 10 saniyelik yoklamayı kontrol eder. Elle yenileme kullanılabilir durumda kalır. Kapsam veya pencere değiştirildiğinde, Canlı mod duraklatılmış olsa bile bu seçim bir kez yüklenir.
- Günlük alımı açıkça daemon genelindedir. İsteğe bağlı **Günlük deposu** paneli, seçilen zaman penceresinden bağımsız olarak tüm projeler için kümülatif sayıları gösterir. Depo taraması yalnızca panel genişletilmişken ve otomatik olarak en fazla dakikada bir kez çalışır.

Paneller oluşturmak için her iki çalışma alanında da [Pano Oluşturucu](#dashboard-builder) aracını kullanın. CPU ve bellek grafikleri, projenin **Metrikler** sayfasıyla aynı saklanan gözlemleri kullanır.

### Topoloji {#topology}

**Çalışma Alanı** eylemi [hedef düzenleyiciyi](./topology.md) açar: sürümlenmiş taslaklar, yerleşim doğrulaması, bağlantı kanıtları ve gözden geçirilmiş onay. Kabul edilen hedefler dağıtım ve yeniden başlatma yapılandırmasından ayrıdır; çalışma zamanı geçişleri düzenleyici tarafından yürütülmez.

`/topology`, `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` ve `OmnitronInfra.listContainers` çağrılarından oluşturulan bir dağıtım diyagramıdır. Seçili yığının makinelerini, uygulamalarını, sağlanan hizmetlerini ve ağ geçidini (gateway) gösterir. Kenarlar gözlemlenen ağ trafiğini değil, beyan edilen hizmet sahipliğini/bağımlılıklarını temsil eder. Eksik bir okuma açıkça etiketlenir.

Grafik, her dağıtımı pencereye sığdırmak için küçültmek yerine okunabilir bir ölçekte (bir kart sığdığında %100) açılır. Kompakt Prism kartları bir ad, durum ve temel okumaları gösterir; süreç listeleri, imaj tanımlayıcıları ve tam yapılandırma denetçide (inspector) kalır. Bağımlılık grafikleri, net bir yönlendirme boşluğuna sahip tüketici/sağlayıcı şeritleri kullanır; dar ekranlarda tek sütuna dönüşürler. Bağımlılık kanıtı olmayan grafikler kompakt bir ızgara kullanır. Bağlantılar denetçisi her bağlantının kanıtını açıklar.

Araç çubuğu düğüm arama, grafik ve liste görünümleri, yakınlaştırma, yerleşim kilidi, tam ekran ve yenileme seçenekleri sunar. **Grafiği sığdır** tüm düğümleri gösterir. Okunabilir bir ölçeğe dönmek için yüzde değerine tıklayın. Kaydırmak için tuvali sürükleyin, yakınlaştırmak için kıstırma hareketi yapın veya Ctrl/Command tuşunu basılı tutarak kaydırın. Tuval odaklandığında ok tuşları kaydırma yapar, `+` ve `-` yakınlaştırır/uzaklaştırır, `0` grafiği sığdırır ve `1` okunabilir görünümü geri yükler. Mini harita (minimap), görünüm alanının etrafında bir iç boşluğa sahiptir ve bir denetçi açıkken dahil olmak üzere tuvalde yeterli alan olduğunda görünür.

Konumunu değiştirmek için bir kartı sürükleyin. Odaklanmış bir kart ok tuşlarıyla hareket eder. Daha uzağa taşımak için Shift tuşunu basılı tutun. **Düğüm konumlarını kilitle**, kazara yapılan hareketleri önler. Yerleşimler, seçili proje ve yığın için bu tarayıcıdaki yoklamalar ve yeniden yüklemeler boyunca kalıcıdır. **Düğümleri düzenle** bu yerleşimleri temizler ve duyarlı (responsive) düzeni geri yükler. Bir düğümü aramak veya seçmek onu okunabilir bir ölçekte görünüme getirir. Bir kartı taşımak yalnızca harita üzerindeki konumunu değiştirir.

Beyan edilen bağlantılar ayrı portlar kullanır ve araya giren kartların etrafından dolaşır. Paylaşılan bağımlılıklar ayrı hatlar kullanır. Aynı sütundaki kartlar arasındaki bağlantılar yanlarındaki boş alanı kullanır. Geniş tuvaller dağıtım gruplarını yan yana yerleştirir. Dar ekranlar tek sütun sunar. Doğrudan bağlantılarını vurgulamak için bir düğüm seçin veya bunları izole etmek için **Bağlantılara odaklan** seçeneğini kullanın. Kayıtlı kanıtlar için **Bağlantılar** sekmesini açın. Bir kart bir rotayı engelliyorsa, ilişkisi bu listede kullanılabilir kalır.

Bir düğüm seçmek, geniş pencerelerde grafiğin yanında bir denetçi, dar pencerelerde ise bir modal pencere (sheet) açar. Prism sekmeleri mevcut genel bakış, bağlantılar, yapılandırma, metrikler ve günlükler görünümlerini sunar. Yerel uygulamalar için CPU/bellek geçmişi, çekmece açıldığında uydurulan örneklerden değil, metrik hizmetinden gelir. Okumalar yoklama ile güncellenir; kapsam değiştirmek eski seçimi temizler. Bilinmeyen ana bilgisayar kapasitesi bir gösterge (gauge) olarak işlenmez. Yerel yaşam döngüsü denetimleri Console izinlerini takip eder; uzak uygulamalar ise kendi bağlı oldukları yığın üzerinden yönetilmeye devam eder.

### Konteynerler {#containers}

Omnitron çalışma alanındaki `/containers` sayfası, kontrol düzlemi (control-plane) ve atanmamış konteynerler dahil olmak üzere bu denetleyicinin Docker envanterini gösterir. Bir projede **Tüm yığınlar**, o projeye ait yerel konteynerleri gösterir ve uzak yığınlarına bağlantı verir. Yerel bir yığın seçimi, tabloyu kayıtlı sahiplik etiketleriyle daraltır. **Yerel toplam** bu kapsamdaki satırları sayar.

Uzak veya küme (cluster) yığını seçildiğinde, yığın ayrıntı sayfasıyla aynı gözlemlerle düğüme göre gruplandırılmış salt okunur altyapı gösterilir. Kullanılabilir her satır, bildirilen portları, yaşam döngüsü, sağlığı ve kurulumu ile birlikte hizmeti ve konteyneri gösterir. Bir düğüm boş bir envanter bildirebilir. Kullanılamayan bir envanter kapsamını ve bildirilen varsa nedenini gösterir. Çalışma zamanı durumu henüz gözlemlenmemiş beyanları incelemek için **Yapılandırılmış hizmetler** bölümünü genişletin.

Doğrudan giriş, eksik yığın konumlarını paylaşılan proje deposu üzerinden yükler. Bilinmeyen konumlar bir yükleme durumu gösterir; başarısız okumalar hatayı açıklar ve Yeniden Dene seçeneği sunar. Sayfa, kullanılamayan yığın üst verilerini hiçbir zaman uzak yığınların bulunmadığının kanıtı olarak değerlendirmez. Durum çubuğu sürekli yenilemeyi yönetir ve eşzamanlı okuyucular tek bir isteği paylaşır.

Envanter; gözlemlenen durumu, imajı, sağlığı, yayımlanan portları ve kapsamı gösterir. **Bildirilmedi** durumu sağlık kanıtı oluşturmaz. Bir satırdan günlükleri inceleyin. Başlatma, durdurma, kaldırma ve günlük yükleme işlemleri etkilenen konteyner üzerinde ilerlemeyi gösterir ve eşzamanlı yinelenen eylemleri engeller. Bir yaşam döngüsü isteğinden sonra Console, başka bir eylemi etkinleştirmeden önce gözlemlenen envanteri yeniler. Zaman aşımı veya bağlantısı kesilmiş bir RPC, onayın alınamadığı anlamına gelir: işlem zaten tamamlanmış olabilir. Console bu belirsizliği gösterir ve değişikliği hiçbir zaman otomatik olarak yeniden yürütmez. Yenileme de başarısız olursa tablo son envanteri ayrı bir okuma hatasıyla korur; yeniden denemeden önce mevcut durumu inceleyin. Diğer hatalar bildirilen nedenlerini korur. Yaşam döngüsü eylemleri yine de rollere ve sahipliğe uyar. **Salt okunur** göstergesi küme veya platform kısıtlamalarını açıklar; nedenini incelemek için üzerine odaklanın.

### Dağıtımlar {#deployments}

Projeler genelindeki aktarımları ve kayıtlı başlatmaları görmek için sistem çalışma alanında **Dağıtımlar** bölümünü açın. Tabloyu daraltmak için bir proje veya yığın seçin. Bilinen bir sahibine sahip kayıtlı bir yığın, o projenin yığınına bağlantı verir. Mevcut durumunu incelemek için **Yığınlar**, bir derleme seçmek için **Sürümler** veya tam olay geçmişi için **Denetim** bölümünü açın.

Varsayılan tablo, kaydedildiğinde kaynağı, aktörü ve sürümü dahil olmak üzere yığın başına kaydedilen en son başlatmayı gösterir. Şu anda neyin çalıştığını kanıtlamaz. Ayrı eski uygulama tablosu, istenen sürüm etiketleri ve başarı durumları bir yapıt (artifact) dağıtımını doğrulamayan daha eski kayıtları korur. Eski değişiklik yolu Console'da olduğu gibi RPC'de de devre dışı bırakılmıştır; dağıtım veya önceki bir sürüme dönmek için sürüm/yığın iş akışını kullanın.

Aktarım gözlemleri, içe aktarılan yapılandırmalar dahil olmak üzere seçili proje ve yığını takip eder. Her satır düğümü, uygulamayı, son aşamayı ve tanılama mesajını gösterir. **Aktarım ayrıntıları** işlem kimliğini (ID), gözlem zamanını ve varsa sürüm kimliğini ortaya koyar. Bayat veya kesintiye uğramış bir gözlem, tamamlanma durumunun bilinmediğini gösterir. Daha eski denetleyiciler, ayrı bir genişletilebilir listeye sahip olan ilişkilendirilmemiş (unattributed) gözlemler döndürebilir. Sayfa yalnızca geçerli kullanıcı için izin verilen görünümleri ister. CLI aynı gözlemleri `omnitron stack progress` üzerinden sunar.

### Uyarılar {#alerts}

Tüm çalışma alanlarındaki uyarıları görüntülemek için genel gezinme menüsünden **Uyarılar** bölümünü açın. Durum çubuğunda tetiklenen uyarı sayısı gösterildiğinde, doğrudan `/alerts#firing` adresindeki **Aktif Uyarılar** bölümüne gitmek için bu sayıyı seçin. Bu işlem bir proje çalışma alanından da çalışır. Durum çubuğu bağlantısı; uyarı özetini, aktif uyarıları ve kuralları okuma izni gerektirir.

Masaüstü ve sesli bildirimler, aktif uyarı okuma iznini kullanır. İlk başarılı okuma, halihazırda tetiklenmiş olan uyarıları kaydeder. Sonrasında **Ayarlar** bölümünde seçilen önem düzeyinde veya bunun üzerindeki uyarılar, arka plan sekmesi dahil olmak üzere herhangi bir sayfadan size bildirim gönderebilir. Erişimi iptal etmek veya oturumu kapatmak bekleyen okumaları siler. Yeni yetkilendirilmiş bir oturum kendi aktif uyarı listesiyle başlar.

Aktif liste, en son tetiklenen en fazla 100 uyarıyı önem düzeyleri, mesajları ve tetiklenme zamanlarıyla birlikte gösterir. Onaylanmış (acknowledged) bir uyarı, çözülene kadar listede kalır. Bağlantıyı açmadan önce uyarılar temizlenirse, bu bölüm aktif uyarı olmadığını gösterir. Bir uyarıyı onaylamak ve kuralını düzenlemek, her biri için ilgili izni gerektirir.

### İşlem Hatları {#pipelines}

Tanımları düzenlemek için **İşlem Hatları** bölümünü, kaydedilmiş bir çalıştırmanın adımlarını incelemek için **Çalıştırmalar** bölümünü açın. 0.4.13 sürümünden itibaren seçili çalışma alanı, tanımları mevcut hedeflerine göre, çalıştırmaları ise kabul sırasında kaydedilen hedeflere göre filtreler. Birden fazla yığında hedefi olan bir tanım, eşleşen her çalışma alanında görünür. Yalnızca bir proje içeren eski bir alındı (receipt), o proje için **Tüm yığınlar** altında görünür. Kesintiye uğramış bir çalıştırmada hedefi kontrol etmek için **Uzak alındıları incele** seçeneğini veya incelenen işi sürdürmek için **Kalan adımlara devam et** seçeneğini kullanın.

### İzler {#traces}

`/traces`, `OmnitronTraces.queryTraces` ve `OmnitronTraces.getServiceMap` tarafından desteklenen sistem kapsamlı dağıtık iz (trace) görüntüleyicisidir. Her iki RPC de 15 saniyelik bir yoklama döngüsünde `Promise.allSettled` aracılığıyla paralel olarak çalışır (araç çubuğu düğmesi veya `R` tuşu ile manuel yenileme yapılabilir); böylece bir uç noktadaki hata diğer görünümü boş bırakmadan bir uyarı gösterir.

Son iz listesini (`AdminDataTable` üzerinden sayfalanan en fazla 50 eşleşen iz) **Servis**, **İşlem** ve **Min. süre (ms)** ölçütlerine göre filtreleyin veya tek tıkla tüm filtreleri sıfırlayın. Bir iz satırını genişletmek; her span'ın servisini, işlemini, göreceli zaman çizelgesi çubuğunu, süresini ve `ok` / `error` durum etiketini gösteren **SpanWaterfall** hiyerarşisini açar. Listenin yanında **Servis Haritası**, kaynaktan hedefe çağrı sayılarını, ortalama gecikmeyi ve hata yüzdesini (hata oranı %5'i aştığında vurgulanır) tablolar.

### Düğümler {#nodes}

`/nodes` — filo düğüm envanteri. Düğüm başına:
- Durum, ana bilgisayar adı, son görülme zaman damgası.
- Çalışma süresi çubuğu (`getUptimeBar` tarafından desteklenen 90 günlük yeşil/sarı/kırmızı segmentler).
- Kaydedilen en son sağlık kontrolü zamanı, daha yavaş olan geçmiş toplama işleminden bağımsız olarak düğüm durumuyla birlikte yenilenir. Kullanılamayan bir geçmiş okuması son kanıtı korur ve bir uyarı gösterir.
- SSH bağlantı testi.
- Düğüm bazında eylemler: boşalt (drain), kaldır, düzenle.
- Bir düğümün ana bilgisayarını, SSH portunu, kullanıcısını veya kimlik doğrulama yöntemini düzenlemek, girilmiş olan tüm SSH kimlik bilgisi taslaklarını temizler ve yeni hedef için listeden bir anahtar veya parola açıkça seçilene kadar **Kaydet** düğmesini engeller; keşfedilen anahtarlar hiçbir zaman otomatik olarak seçilmez. Bir düğümü yeniden adlandırmak, kayıtlı kimlik bilgilerini korur. Şifreli bir anahtarı değiştirmek için ya yeni bir parola cümlesi girilmesi ya da kayıtlı parola cümlesini kaldırma seçeneğinin açıkça işaretlenmesi gerekir. Anahtar keşfi erişiminin kaybedilmesi yalnızca anahtar ve parola cümlesi alanlarını temizler.
- **Tanıla**, küme katılımını ve o arka uç tarafından duyurulan alıcı işlemlerini raporlar. Daha eski bir arka plan programından (daemon) kaynaklanan eksik katılım kanıtı bilinmiyor olarak gösterilir.

**Düğümler → Yönetilen arka uç güncellemeleri** bölümünde bir yönetici, derlemeyi ve sunucu sırasını seçer. **Denetleyici kataloğundan hazırla**, eşleşen mühürlü bir çalışma zamanını her sunucuya dağıtır. Hazırlık hemen bir bağlantı döndürür ve nitelendirme ilerlemesini gösterir. **İncelenen planı uygula** seçeneğini seçmeden önce her sunucunun adayını, sahibini ve geri alma hedefini gözden geçirin. İzleyiciler, nelerin tamamlandığını ve yürütmenin nerede durduğunu görmek için alındıyı yeniden açabilir. Yapıt hazırlama, CLI komutları ve kurtarma için [filo devri](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) belgesine bakın.

### Yedeklemeler {#backups}

Değişiklik (mutation) çalıştırmadan yedekleme kapsamını, arşiv kayıtlarını ve işlem alındılarını incelemek için **Altyapı → Yedeklemeler** (`/backups`, sistem kapsamı) bölümünü açın. Sayfa `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` veya `OmnitronBackups.listOperations` izinlerinden en az birini gerektirir. Her sekme açılışta manuel **Yenile** düğmesiyle bağımsız olarak yüklenir ve bir okuma başarısız olursa önceki satırları gizler:

- **Kapsam** (`getBackupStatus`): kabul duraklatma veya doğrulanmamış işlem uyarıları, yapılandırılmış zamanlamalar (sonraki çalıştırma, son geçiş sonucu, hatalar, atlanan ve hariç tutulan sayılar), zamanlanmış hariç tutmalar ve yığın bazında kapsam.
- **Arşivler** (`listBackups`): kaynak, veritabanı, bucket veya arşiv kimliğine göre aranabilen, UTC tarihi ve boyutunu içeren, ayrıca kayıt altına alınmamış eski kaynakları ve nesne gövdesi kapsamını açıkça belirten tablo.
- **İşlemler** (`listOperations`): işlem kimliklerini ve `Reviewed · outcome still unknown` durumlarını içeren bekleyen ve incelenen yedekleme/geri yükleme alındıları.

Görüntülenen arşiv kayıtları ve zamanlama adları denetleyici dizininden gelir; hedefe erişilebilirliği doğrulamazlar veya geri yüklemeye hazır olunduğunu kanıtlamazlar. Değişiklikler ve operasyonel kurtarma için [`omnitron backup`](./cli.md#backups) komutunu kullanın.

### Projeler {#projects}

`/projects`, sekme görünür olduğu sürece her 15 saniyede bir yenilenen ve üst çubuktaki çalışma alanı değiştiricisiyle senkronize edilen sistem kapsamlı proje kayıt defteridir. Her kart projenin görünen adını ve kayıt tanımlayıcısını, etkin yığın sayısına karşılık toplam kayıtlı yığın sayısını (birincil ve içe aktarılan yapılandırma kaynaklarını ayırarak), mutlak dizin yolunu, etkinleştirilmiş yığınları ve kayıt yaşını gösterir; kartı seçmek o projenin çalışma alanını açar.

Kullanılabilir eylemler `OmnitronProject` izinlerini izler:

- **Proje oluştur** (`reviewProjectCreation` ve `createProject`) — incelenmiş bir başlangıç projesinin iskeletini oluşturur.
- **Mevcut projeyi ekle** (`addProject`) — Omnitron yapılandırması içeren mevcut bir depo dizinini kaydeder (`omnitron init --existing --check` ile önizleme yaptıktan sonra).
- **Yığınları içe aktar** (`importConfiguration`) — alt dizin yığın yapılandırmalarını seçili projeye ekler.
- **Proje ayarları** (`updateProject`) — kayıtlı depo yolunu günceller ve ekli yığın yapılandırmalarını listeler.
- **Projeyi kaldır** (`removeProject`) — diskteki hiçbir dosyayı silmeden projenin kaydını kaldırır. `runningStacks > 0` olduğu sürece, o projedeki tüm çalışan yığınlar durdurulana kadar kaldırma işlemi devre dışı kalır.

### Sistem {#system}

Bir arka plan programını (daemon) çalıştıran ana bilgisayarı incelemek için `/system` sayfasını açın. Rolünüz uzaktan okumalara izin verdiğinde **Ana Bilgisayar**, bağlı arka plan programını veya kayıtlı bir mesh düğümünü seçer. Seçili düğüm ve ayrıntı sekmesi URL'de yer alır. Her ölçüm raporlayan ana bilgisayarı, toplama zamanını ve süresini belirtir. **Canlı**, sekme görünür olduğu sürece her beş saniyede bir yoklama yapar. Sayıları karşılaştırmak için duraklatın veya tek bir gözlem için **Sistem anlık görüntüsünü yenile** seçeneğini kullanın.

Omnitron 0.4.15'te, seçili ana bilgisayar bir arıza bildirdiğinde **Depolamayı incele** seçeneği donanım okumalarını açar. **Depolama** sekmesinde donanım durumu ve dosya sistemi kapasitesi birbirinden bağımsız olarak görünür kalır. Bir dosya sisteminde bol miktarda boş alan olsa bile kaç yansı (mirror) üyesinin senkronize olduğunu görebilirsiniz. Bkz. [Bozulmuş bir yansıyı tanılama](diagnostics.md#host-storage-health).

Denetleyici, kimliği doğrulanmış mesh üzerinden seçili düğümden kendi anlık görüntüsünü ister. Her iki ucun da bu okumayı desteklemesi gerekir. Daha eski bir düğüm mesh kimlik bilgisini reddederse, sayfa düğümün adını ve kontrol edilmesi gereken izni belirtir. Bir izleyici bir düğüm seçebilir. Düğüm kimlik bilgisi yalnızca kendi ana bilgisayarı için yanıt verebilir.

CPU yükü, ayrılmış bellek, en dolu bağlama noktası (mount) ve ağ aktarım hızı kompakt bir özette paylaşılır. **Genel Bakış**; ana bilgisayar ve arka plan programı çalışma süresini, süreç belleğini, raporlanan derlemeyi ve genişletilebilir çekirdek başına yükü içerir. **Depolama**, raporlanan tüm bağlama noktalarını kullanım oranına göre kullanılabilir bayt miktarlarıyla listeler. **Ağ**, raporlanan harici arayüzleri her iki IP ailesi ve bağlantı hızıyla birlikte listeler. Güncellenmiş eşlerde (peer) hız, örnekler kullanılabilir olduğunda etkin harici arayüzleri toplar. Daha eski eşler kendi orijinal ağ örnekleme kapsamlarını raporlar.

Kısmi bir anlık görüntü, eksik olan her toplayıcının adını ve nedenini belirtir. Kullanılamayan bir eş, kendi son gözlemini bir uyarıyla birlikte korur. Ana bilgisayar değiştirmek önceki okumayı temizler. 15 saniyeden eski bir anlık görüntü bayat (stale) olarak işaretlenir. 15 saniyeden fazla ileride olan bir uzak saat ayrıca raporlanır. CLI ve ajanlar aynı anlık görüntüyü `omnitron --json system --node <id>` komutuyla alabilir.

### Pano Oluşturucu {#dashboard-builder}

`/dashboard-builder` sayfasını açın, bir pano seçin ve ardından **Düzeni düzenle** seçeneğini seçin. **Panel ekle**, uygulama sayılarını ve kaynak toplamlarını, tutulan CPU veya bellek geçmişini, hataları ve yeniden başlatmaları, denetleyici çalışma zamanını ya da tetiklenen uyarıları seçmenizi sağlar. Başlığı, genişliği ve isteğe bağlı tam uygulama adını ayarlayın. Bir uygulama paneli seçili projeyi ve yığını izler. Denetleyici panelleri kapsamlarını açıkça belirtir.

Bir paneli düzenlemek, öne veya arkaya taşımak ya da kaldırmak için panelin seçeneklerini kullanın. Bu eylemler klavyeden de çalışır. Kartlar dar ekranlarda tek sütuna akacak şekilde yeniden hizalanır. Bir grafiğin **Veri** eylemi, arkasındaki kesin gözlemleri açar. Geçmiş grafikleri, tutulan örnekleri orijinal zaman damgalarıyla kullanır. Eksik örnekler boşluk bırakır. Kullanılamayan bir kaynak veya eksik izin etkilenen panelde görünür. Başarısız bir uyarı isteği sıfır sayısına dönüşemez.

**Canlı** duraklatılmışken başka bir veri kaynağı veya geçmiş penceresi seçmek onu bir kez okur. **Yenile** başka bir gözlem ister.

**Pano seçenekleri → Ayarlar** adı, yenileme aralığını ve geçmiş penceresini değiştirir. **Yeni pano** boş bir pano başlatır. **Çoğalt** bağımsız bir düzen oluşturur. **Düzeni dışa aktar** ve **Düzeni içe aktar** tarayıcılar arasında sürümlenmiş JSON aktarır. İçe aktarma işlemleri düzeni doğrular ve ayrı bir pano oluşturur. Düzen düzenlemeleri bu tarayıcıda kaydedilir. Depolama yazmayı reddederse, kapatmadan önce oturum düzenini dışa aktarın. Belge, panel tanımlarını ve filtreleri içerir. Ölçümler ve izinler alıcı Konsoldan gelir.

### Ayarlar {#settings}

`/settings`, oturum açmış hesap ve tarayıcıya yerel uyarı tercihleri için dört Prism sekmesi kullanır:

- **Genel** — **Arka uç çalışma zamanı** kartının (`BackendRuntimeCard`) yanında mevcut hesap profilini (kullanıcı adı, görünen ad, rol, kullanıcı kimliği) gösterir.
- **Güvenlik** — `OmnitronAuth.changePassword` çağrılmadan önce istemci tarafında `consolePasswordError` ile doğrulanan self-servis parola değişikliği.
- **Oturumlar** — `OmnitronAuth.getActiveSessions` üzerinden aktif oturumları listeler, `current` oturumu işaretler, mevcut olmayan tekil oturumları `OmnitronAuth.signOut` aracılığıyla iptal eder ve birden fazla başka oturum aktif olduğunda **Diğerlerinin Tümünü İptal Et** seçeneğini sunar.
- **Bildirimler** — masaüstü bildirimleri (etkinleştirildiğinde tarayıcının `Notification` iznini ister), sesli uyarılar ve minimum önem eşiği (`ALERT_SEVERITIES`: `info`, `warning`, `critical`) için tarayıcıya yerel (`localStorage`) açma/kapama anahtarları.

Tema seçimi (**Açık**, **Koyu**, **Sistem temasını kullan**), ayrı bir Ayarlar sekmesi yerine üst çubuktaki **Hesap** menüsünde yer alır.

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

Erişim belirteci `sessionStorage` içinde `omnitron_token` anahtarı altında tutulur (Prism'in `SessionTokenStorage` aracıyla). Oturumu kapatma işlemi bu anahtarı temizler ve `OmnitronAuth.signOut({ sessionId })` metodunu çağırır. `signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` metotları anonim aktarım erişimi beyan eder. Oturum kimlikleri taşıyıcı (bearer) kimlik bilgileri olarak kalır; kimliği doğrulanmış oturum kapatma işlemi ek olarak sahipliği de denetler.

## Arayüzde RBAC {#rbac-in-the-ui}

Web uygulaması, daemon'ın üç insan rolünü (`viewer`, `operator`, `admin`) `OmnitronAccess.describe()` üzerinden kullanır. Yanıt, etkin RPC dekoratörlerinden ve yetkilendirme kurallarından oluşturulur. Tarayıcıda bağımsız olarak sürdürülen bir rol matrisi yoktur.

| Yüzey | Davranış |
| --- | --- |
| Gezinme ve korumalı sayfalar | Yalnızca arka plandaki okuma metoduna izin verildiğinde gösterilir (`/audit` hem `OmnitronAudit.available` hem de `OmnitronAudit.list` gerektirir; proje `/pipelines` sayfası `OmnitronPipelines.listWorkspace` gerektirir; `/backups` herhangi bir `OmnitronBackups` okuma izni gerektirir) |
| Değişiklik kontrolleri ve iletişim kutuları | İlgili RPC yetkinliği olmadığında gizlenir |
| Erişim | Mevcut hesabın metot izinlerini gösterir; yönetici hesabı kontrolleri kendi izinlerini gerektirir |
| SSH çalışma alanı | Yalnızca yönetici içindir; her işlemde canlı oturum ve sahiplik denetimleri yapılır |
| Ayarlar | Mevcut hesap/oturum tercihleri ve parola değişiklikleri |

`useAccess()` ve `Can`, tiplenmiş `service.method` yetkinliklerini tüketir; `AccessBoundary`, Prism'in yalnızca koruma (guard-only) kimlik doğrulama girişini kullanır. Eksik veya başarısız doğrulama hiçbir izin vermez. Daemon her isteği bağımsız olarak denetler. Sınırlar ve genişletme noktaları için [Console erişimi](./access.md) belgesine bakın.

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

Console, tek bir Netron API'si için iki aktarım katmanı kullanır. `OmnitronLogs.queryLogs` ve `OmnitronNodes.getKernelRollout` gibi tiplenmiş çağrılar `/netron/` altındaki HTTP aktarımını kullanır. Anlık iletim (push) olayları `/ws` adresindeki WebSocket aktarımını kullanır. Tarayıcı, Netron eşinin (peer) kimliğini doğrular ve `OmnitronEvents` üzerinden abone olur.

Web uygulaması, paylaşılan gerçek zamanlı depoyu besleyen tek bir `DaemonWsClient`
(`src/netron/ws-client.ts`) üzerinden abone olur.
Durum çubuğu; Erişim, Dosyalar veya Terminal'e doğrudan girişler dahil olmak üzere
kimliği doğrulanmış Console oturumu boyunca bir abonelik tutar. Sayfa abonelikleri
aynı bağlantıyı paylaşır; bir sayfadan ayrılmak durum çubuğunun bağlantısını kesmez.

**Live** (Canlı), hem kimlik doğrulamanın hem de olay aboneliğinin başarılı olduğu anlamına gelir.
**Polling** (Yoklama), anlık iletimin kullanılamadığı ve güncellemelerin sınırlı yoklama ile sağlandığı anlamına gelir.
Son tüketicinin serbest bırakılması bağlantı durumunu hemen sıfırlar; önceden
bağlı olan bir sayfa geride bayat bir Live göstergesi bırakamaz. Oturum kapatma ve iptal edilen
oturumlar aboneliklerini sonlandırır. Bu kurallar tüm yetkili roller için geçerlidir.

## Derleme / çalıştırma modları {#build--run-modes}

### Geliştirme modu {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC istemcisi göreli bir `baseUrl` kullanır; bu nedenle Vite geliştirme sunucusu
onun için daemon'a proxy yönlendirmesi yapar (bkz. `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (daemon HTTP) ve `/ws` → daemon'ın
`:9802` üzerindeki Netron WebSocket aktarımı. Daemon halihazırda
çalışıyor olmalıdır (`omnitron up`).

Geliştirme sunucusu kasıtlı olarak `9800`–`9803` aralığının dışında, `9810` portunda yer alır.
Eskiden daemon'ın WebSocket portu olan `9802`'yi istiyordu; bu yüzden
iletişim kurmak için var olduğu daemon çalışırken başlatılamıyordu
ve kendi `/ws` proxy'si tekrar kendisine yönleniyordu. Üretim derlemesinde kullandığınız
aynı hesapla oturum açın — `001_initial_schema` geçişi, ilk daemon başlatılışında
`admin` parolasına sahip tek bir `admin` kullanıcısı oluşturur ve
parola dış erişime açılmadan önce Ayarlar → Güvenlik üzerinden değiştirilmelidir. Bu başlangıç parolası kullanımda olduğu sürece Console başlatması loopback adresine geri döner. Bir master, kimlik bilgisi denetimi başlangıç parolasının artık kabul edilmediğini doğrulayana kadar herkese açık TCP/HTTP/WebSocket kaydını reddeder; kullanılamayan bir denetim de yayımlamayı reddeder.

### Üretim derlemesi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Derlenen paket `webapp/dist/` dizinine çıkarılır. Doğrudan daemon tarafından
**sunulmaz** — `omnitron webapp start`, `dist/` dizinini bağlayan, `:9800` üzerinden sunan
ve `/netron/*` isteklerini daemon'ın HTTP dinleyicisine (`:9801`), `/ws` isteklerini ise
WebSocket aktarımına (`:9802`) ters proxy ile yönlendiren bir
`omnitron-nginx` konteyneri başlatır.

Çalışan bir nginx konteyneri bu dizini doğrudan okuyabilir. Console trafik sunarken
doğrulama yapmak için Omni depo kökünden [yalıtılmış derlemeyi](#publishing-console-updates)
kullanın. Çıktı dizini yeni olmalıdır.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Bir değişiklik RPC servisleri eklediğinde arka ucu ve ön ucu birlikte etkinleştirin.
`OmnitronAccess` ve `OmnitronTerminal` master başlatılması sırasında kaydedilir;
tarayıcı varlıklarını kopyalamak bunları etkinleştiremez. Daemon yeniden başlatmasını
denetlenen iş yüklerine göre planlayın, yeni servisleri CLI üzerinden doğrulayın, ardından
sunulan varlıkları değiştirin. Geri alma için önceki ön ucu erişilebilir tutun.

Yeniden başlatmadan önce yalnızca toplam çevrimiçi sayısını değil, her uygulamanın
durumunu ve alt süreç (child-process) durumunu kaydedin. Yerel çalıştırılabilir dosyaların hâlâ mevcut olduğunu,
kurulu bağımlılık grafiğinin hedeflenen Titan örneğini çözümlediğini ve
değişmez çalışma zamanı denetimlerinin geçtiğini doğrulayın. Uzun süre çalışan süreçler,
diskteki bağımlılıkları temiz bir başlatmayla uyumsuz hale geldikten sonra da sağlıklı kalmaya devam edebilir.

Önceki arka ucu, ön ucu, yapılandırmayı, tutarlı veritabanı anlık görüntüsünü,
kilit dosyalarını (lockfile) ve gerçek bağımlılık yapılarını koruyun. Tek başına bir kaynak revizyonu veya
karma (hash) bildirimi, arşivlenmemiş bir geliştirme bağlantılı çalışma zamanını yeniden oluşturamaz.
Yeni bağımlılıkları kabul etmek için bir deneyin eski bütünlük karmasını değiştirmeyin;
ayrı bir devam kaydı oluşturun ve önceki sonuçlarını saklayın.

Etkinleştirmeden sonra `omnitron access show` ile geçerli izinleri doğrulayın,
önceden çalışan her süreci temel durumla karşılaştırın ve süreç durumuna ek olarak
uygulama sağlığını da kontrol edin. Yönetici, operatör ve izleyici görünümlerini,
oturum iptalini ve bağımsız olarak doğrulanmış bir SSH bağlantısını test edin. Güven
değişikliklerinin ve terminal yaşam döngüsü olaylarının Denetim (Audit) içinde göründüğünü doğrulayın. Doğrulamadan sonra geçici test hesaplarını kaldırın ve test kabuklarını kapatın.

### Web uygulamasını açma {#open-the-webapp}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | Paketi derler (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Statik dosyaları ve ağ geçidini sunan `omnitron-nginx` konteynerini başlatır (`-f`/`--force` yeniden oluşturur) |
| `omnitron webapp stop` | nginx konteynerini durdurur ve kaldırır |
| `omnitron webapp status` | Console konteynerinin çalışıp çalışmadığını / sağlıklı olup olmadığını raporlar |
| `omnitron webapp open` | Çalışan web uygulamasını sistem tarayıcısında açar (durmuşsa önce başlatır) |

Tüm Console yaşam döngüsü komutları, ilerleme metni olmadan tek bir yapılandırılmış sonuç döndüren `--json` seçeneğini destekler.
Başarılı bir başlatmanın ardından gelen başarısız bir takip işlemi, Console'un tekrar durdurulduğunu ima etmek yerine
`outcome: "applied"` olarak raporlanır.
Gözlemlenen konteyner durumunu incelemek için `omnitron --json webapp status` kullanın;
bkz. [CLI çıktısı ve yaşam döngüsü sonuçları](./cli.md#webapp-console-ui).


## Proje değiştirici {#project-switcher}

Üst bilgi, geçerli URL tarafından belirtilen çalışma alanını gösterir. Bir projeyi yeniden ziyaret etmek için çalışma alanı menüsünü kullanın. Başka bir projeye giden bir bağlantıyı açmak, yeni bir sekmede bile sizi kaynağın sahibi olan projeye götürür. Tarayıcıda Geri gitmek önceki adrese ve o adresin yığın (stack) filtresine döner.

## Boş ve erişilemeyen veriler {#empty--error-states}

Sıfır kayıtla tamamlanan bir envanter boş durum (empty state) gösterir. İlk okuma
hatası, hatayı ve bir yeniden deneme eylemini görüntüler. Önceki bir başarının ardından
yenileme başarısız olduğunda, son gözlemi koruyan sayfalar bunu bayat (stale) olarak etiketler.
Erişim reddi, etkilenen görünümdeki korumalı okumaları temizler. Önceki görünümden
geç gelen bir yanıt onu yeniden dolduramaz. Yeniden denemeden önce geçerli çalışma alanını
ve izni kontrol edin.

## Performans özellikleri {#performance-characteristics}

- **Kod bölme (Code-splitting)** — her sayfa `React.lazy` ile yüklenir.
- **HMR** — Vite + SWC; geliştirme modunda anlıktır.
- **Yoklama + anlık iletim (Polling + push)** — sayfalar daemon'ı belirli aralıklarla yoklar ve
  paylaşılan `zustand` gerçek zamanlı deposu iletilen olayları uygular;
  TanStack/React Query önbellek katmanı yoktur.
- `OmnitronEvents` aboneleri için **WebSocket** — sekme başına bir
  `DaemonWsClient` soketi.

## Yeni sayfa ekleme {#adding-a-new-page}

1. Sayfayı `src/pages/` altına yerleştirin ve tembel (lazy) rotasını `src/routes/index.tsx` içine kaydedin.
2. Sayfanın sistem veya proje kapsamını, gerekli RPC izinlerini ve yığın filtresi desteğini `src/routes/navigation.tsx` içinde bildirin. Kenar çubuğu, komut paleti ve rota koruması aynı tanımı okur. Kaynaklara giden bağlantılar için paylaşılan çalışma alanı URL oluşturucusunu kullanın.
3. `src/netron/client.ts` içindeki tiplenmiş Netron servisi üzerinden okuma yapın. Proje verileri için paylaşılan envanteri, bağımsız olarak yenilenen okumalar için ise `usePolledResource` kancasını yeniden kullanın.
4. Doğrudan girişi, çalışma alanı değişikliklerini ve sayfayı kullanabilecek en az ayrıcalıklı rolü test edin.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Gizli bilgileri `localStorage` içinde saklamak.** Yalnızca kimlik doğrulama belirtecini (token) kullanın;
  gerçek gizli bilgiler için doğru yer daemon'ın `OmnitronSecrets`
  servisidir.
- **Abone olmak yerine yoklama yapmak.** `OmnitronEvents`
  değişikliği zaten yayımlıyorsa onu kullanın — daemon'ı birçok
  RPC gidiş-dönüşünden kurtarır.
- **`AuthGuard`'ı atlamak.** Her korumalı rota `<AuthGuard>`
  sarmalayıcısının altında yer almalıdır; sayfa başına özel (ad-hoc) kimlik doğrulama denetimleri
  zamanla tutarsızlaşır.
- **Daemon'ı doğrudan `fetch` ile çağırmak.** `src/netron/client.ts` içindeki tiplenmiş
  servis vekillerini (proxy) kullanın — bunlar taşıyıcı belirteci (bearer token)
  iletir ve daemon DTO'larından uçtan uca tipler sağlar.

## SSH ve rol yönetimi {#ssh-and-role-administration}

[SSH çalışma alanı](./terminal.md), Xec aracılığıyla bağımsız terminal sekmeleri, bölünmüş görünüm, arama, yapıştırma incelemesi ve paylaşılan bir CLI/arka uç yaşam döngüsü sağlar. Tembel (lazy) olarak yüklenir ve ilk kullanımdan sonra gezinme boyunca bağlı (mounted) kalır.

[Erişim](./access.md), çalışan daemon'ın politikasını her insan rolüne gösterir. Yöneticiler hesap oluşturabilir, rolleri değiştirebilir ve oturumları iptal edebilir. Hesap değişiklikleri ve bunların denetim satırları birlikte işlenir (commit); hesap dizini sorguları hiçbir zaman parola karmalarını veya ikinci faktör gizli anahtarlarını döndürmez.

## Kompakt gezinme ve kaydırma {#compact-navigation-and-scrolling}

Console sayfaları konum ve gezinme için tek bir gezinti yolu (breadcrumb) kullanır. Gizli bir birinci düzey başlık ve tarayıcı sekmesi başlığı, erişilebilirlik amacıyla sayfa adını korur. Üst gezinti adımları istemci tarafı yönlendirme kullandığından, bölümler arasında gezinmek bağlı çalışma alanlarını ve SSH oturumlarını korur. Sayfa eylemleri gezinti yolunun yanında kalır; içerik başlıkları kartları ve alt bölümleri tanımlamaya devam eder.

Etkin kenar çubuğu öğesi, açık kaynağın ait olduğu bölümü gösterir. Üst gezinti bağlantıları, operatörün okuyabileceği envanterlere yönlendirir. Tarayıcının Geri düğmesi, yönlendiren sayfayı özgün çalışma alanı ve filtresiyle geri yükler.

Uygulama kabuğu kullanılabilir görünüm alanını (viewport) kaplar. Üst bilgisi, gezinme alanı ve durum çubuğu pencere içinde sabit kalırken, standart sayfalar ana bölgede kaydırılır. SSH bölmeleri ve topoloji tuvali kendi iç kaydırma davranışına sahiptir. Durum çubuğu dar ekranlarda bağlantı ve uygulama sağlığını korurken ikincil ayrıntıları kademeli olarak gizler. Prism tema belirteçleri terminal arka plan, metin, imleç ve seçim renklerini sağlar.


### İşlemler için geri bildirim {#feedback-for-operations}

Kullanıcı tarafından tetiklenen işlemler, eylem noktasında anında yanıt verir. Console'un paylaşılan `OperationStatus` bileşeni işlem adını, ilgili bağlamı ve geçen bekleme süresini gösterir; MUI yükleme düğmeleri yinelenen gönderimleri engeller. On saniyenin ardından durum, hâlâ onay beklendiğini açıkça belirtir. Bunlar ilerleme tahmini değil, bekleme göstergeleridir. Ekran okuyucular her saniye sesli güncelleme almaksızın işlem durumunu edinir; azaltılmış hareket (reduced-motion) tercihlerine uyulur.

SSH bağlantısı/kapatma, dosya açma ve kaydetme, aktarım denetimleri, hesap ve rol değişiklikleri, yığın içe aktarmaları, topoloji okumaları/planları/değişiklikleri, otomasyon tanımı kayıtları, sürüm temizliği ve elle düğüm yenileme işlemleri bu geri bildirimi kullanır. Hatalar, işlemin istendiği iletişim kutusunda veya çalışma alanında kalır. Durum değiştiren işlemler (mutasyonlar) otomatik olarak yeniden denenmez. Bir istek zaman aşımı, uzak işlemin başarısız olduğunun veya iptal edildiğinin kanıtı olarak gösterilmemelidir.

Arka plan yenilemesi sırasında geçerli yetkili görünüm son başarılı okumayı koruyabilir. Açıkça başlatılan bir yenileme kendi bekleme durumunu gösterir. Aktarımlar daemon'dan gelen bayt/dosya ilerlemesini korur; yayınlanmayı bekleyen bir yükleme, yalnızca tüm baytlar iletildiği için tamamlanmış sayılmaz.

Her yeni eylem için tasarım sözleşmesi aynıdır: anında alındı bildirimi, gerçeği yansıtan bir bekleme durumu, onaylanmış bir sonuç veya eyleme geçirilebilir bir hata ve istendiğinde ayrıntılar. Birincil geri bildirimi başlatan denetimin yanında tutun; yinelenen başlık şeritlerinden ve iletişim kutularından kaçının. Bilinmeyen tamamlanma durumu ayrı bir durumdur; asla başarı veya uydurulmuş bir yüzde değildir. Klavye odağı ve erişilebilir durum duyuruları ek bir etkileşim modu değil, eylemin ayrılmaz bir parçasıdır.

CLI ve ajanlar, Console ile aynı sonuç kategorilerini ve tanılama kimliklerini almalıdır. HTTP RPC'de kararlı sayısal hatalar; reddedilen erişimi (403), kaybedilen kimliği (401), çakışmaları (409) ve erişilemeyen yetkiyi (503) birbirinden ayırır. Ne bir yükleme göstergesi ne de İngilizce bir hata dizesi bir otomasyon sözleşmesidir.

### Genişletilmiş bir günlük olayını okuma {#reading-an-expanded-log-event}

Genişletilmiş bir olay, seçili satırı ince ayırıcılarla bölünmüş hizalı bağlam ve dar bir düzey vurgusuyla tek bir yüzey üzerinde sürdürür. Çok satırlı iletiler satır sonlarını korur ve uzun belirteçler görünüm alanı içinde alt satıra kaydırılır. Dar pencerelerde ileti; zaman, uygulama ve düzey alanlarının altına taşınır ve üstveri alanları alt alta yığılır.

Satır üzerinde **Enter** veya **Space** tuşuna basmak olayı genişletir. **Escape** olayı daraltır ve odağı açma/kapama denetimine geri döndürür. Uygulama alanları, olay ve yakalama zamanları, kaynak akışı, iz (trace) ve etiketler bir JSON kartı açmaya gerek kalmadan okunabilir durumda kalır. **Ham olay**, yakalama sırası ve alındı üstverileri dahil olmak üzere özgün kaydın tamamını gösterir. **JSON kopyala** bu kaydı kopyalar ve pano hatası durumunda seçilebilir metin yedeği ile durumu bildirir.

### Tablolar, filtreler ve katmanlar {#tables-filters-and-overlays}

Paylaşılan Prism `Table` ve `AdminDataTable` bileşenleri yatay kaydırmayı `TableViewport` içinde sınırlar. Klavyeyle kaydırmak için adlandırılmış bir tablo bölgesine odaklanın; `onRowClick` içeren satırlar iç içe geçmiş bağlantıları veya düğmeleri engellemeden Enter ve Space tuşlarını da kabul eder. Sayfalama, kaydırılan satırların dışında kalır ve kapsayıcısı daraldığında düzenini yeniden ayarlar. `maxHeight` sayfalamayı değil, yalnızca satırları sınırlar. Console, sütunlarını pencereye sıkıştırmak yerine geniş operasyonel tablolara okunabilir bir minimum genişlik verir.

Denetim (Audit), projeler genelindeki kontrol düzlemi eylemlerinin yalnızca yöneticilere açık geçmişidir; çalışma alanı seçicisi bu görünümü daraltmaz. Kaynak, eylem ve aktör filtreleri açıkça sunulur. Her satır kompakt bir zaman damgası, eylem, sonuç ve aktör gösterir. Uygulama günlükleriyle aynı alan oluşturucu üzerinden tam zamanı, kaynağı, kökeni ve yapılandırılmış ayrıntıları okumak için satırı tıklayarak, Enter veya Space tuşuyla genişletin. Escape ayrıntıları daraltır. Uzun tanımlayıcılar satır içinde alt satıra kaydırılır.

Aktör rozetleri; **Yerel istemci** (özel Unix soketi üzerinden kabul edilen `omnitron-local`, CLI veya MCP), **Sistem** (daemon'ın kendi eylemi), **Servis** (başka bir kontrol düzlemi yetkilisi) ve **Kullanıcı** (bir Console hesabı) arasındaki ayrımı korur. Depolanan tam kimlik ayrıntılarda erişilebilir kalır; bir rozet kullanıcı adı uydurmaz veya farklı yetkilileri birleştirmez.

**Daha eskileri yükle** görünür sayfayı dondurur ve son kaydın kimliğini (ID) izler. Sunucu, zaman damgası eşitliklerini kimliğe göre sıralar ve zaman damgalarını PostgreSQL içinde karşılaştırır; böylece JavaScript'in daha düşük zaman damgası hassasiyeti kayıtların atlanmasına yol açamaz. **Sürdür** veya **Yenile** en yeni sayfaya döner. Silinmiş bir imleç yenileme gerektirir; erişilemeyen bir geçmiş, sağlıklı ve boş bir denetim izi olarak gösterilmez. Yapılandırılmış ayrıntılar sınırlandırılmıştır ve kimlik bilgileri, eski kayıtlardaki iç içe diziler dahil olmak üzere hem yazma hem de okuma sırasında gizlenir. Geçmişteki `[object]` yer tutucuları, hiçbir zaman depolanmamış bilgileri geri getiremez.

Erişim bölümü; kompakt bir hesap eylemleri menüsü, daraltılabilir bir rol başvurusu ve açık bir eşleşme yok durumuna sahip temizlenebilir bir izin araması kullanır. İzinler daemon'dan gelmeye devam eder; görsel yeniden düzenleme ilkeyi değiştirmez.

Formlar ve menüler Prism'in MUI geçersiz kılmalarını devralır. İletişim kutuları `100dvh` kullanarak küçük görünüm alanlarını doldurur; eylem düğmeleri erişilebilir kalırken içerikleri kaydırılır. Uzun menü etiketleri alt satıra geçer, form çiftleri küçük pencerelerde alt alta yığılır ve ikincil hesap eylemleri kapatıldığında klavye odağını tetikleyicilerine geri döndürür. Bir işlemi gözden geçirmek için onay iletişim kutusu açılır; yalnızca bir menü veya form açmak işlemi yürütmez.

Çalışma alanı seçimi; satır eylemleri, Select denetimleri ve bağlam menüleriyle aynı MUI menüsünü ve Prism boşluk düzenini kullanır. Menü grupları simetrik ayırıcı boşluklarına sahiptir ve menü görünüm alanı içinde tek bir klavye bölgesi olarak kaydırılır. Ok tuşları öğeler arasında gezinir; Home/End tuşları menünün başına ve sonuna ulaşır. **Proje ekle**, mevcut kayıt formunu açar ve yalnızca `OmnitronProject.addProject` izniyle sunulur; formu açmak herhangi bir kayıt oluşturmaz.

Tüm Console testlerini `pnpm --dir apps/omnitron/webapp test` komutuyla çalıştırın. Bu komut, gerçek topoloji düğümü bağlantı noktaları da dahil olmak üzere, paket test grubuyla aynı takma adları (aliases) kullanarak hem `test/webapp` hem de yan yana konumlandırılmış `webapp/src` testlerini içerir.

Console, Prism'den gelen paylaşılan `omnitronTheme` temasını `PrismProvider` bileşenine iletir. Tema açık ve koyu yüzeyleri, bileşen geometrisini ve etkileşim durumlarını sağlar.

## Otomasyon çalışma alanı {#automation-workspace}

Yöneticiler görev bağımlılıklarını düzenlemek, yürütme hedeflerini seçmek ve bir çalıştırmayı başlatmadan önce tam tanımı gözden geçirmek için **Pipelines** bölümünü kullanır. Adımlarını ve çıktısını incelemek için kayıtlı bir çalıştırmayı açın. [Pipeline yürütme ve kurtarma](./automation.md)

**Flows** kaynakları, kararları ve çıktıları birbirine bağlar. Bir yönetici, seçili çalışma alanında grafiği etkinleştirmeden önce örnek bir olayı test edebilir ve önerilen etkiyi inceleyebilir. [Olay akışı oluşturma](./flows.md)

**Agent Studio**, yerel abonelik bağlayıcıları aracılığıyla bir operatörü bir ekiple buluşturur. Sistem çalışma alanında bir görüşme, proje başlangıç şablonu önerebilir. Proje çalışma alanında ise konuşma o projeye aittir ve tek bir yığınla sınırlandırılabilir. Operatör öneriyi inceler. Dosya oluşturma ve dağıtım işlemleri, ilgili servislerin izinlerini ve inceleme sürecini kullanır. [Agent Studio'yu deneyin](./studio.md#try-agent-studio)

## İzleme yapılandırması {#watch-configuration}

İzlemeyi yeniden etkinleştirmek, kayıtlı bir projeden seçilen bir yapılandırma dahil olmak üzere daemon'ın son kabul ettiği önyükleme veya yeniden yükleme yapılandırmasını kullanır. Çağıranın çalışma dizininden ilgisiz bir yapılandırmayı yeniden keşfetmez. Kayıtlı uygulamalar için derleme izleyicileri, klasik dosya izleyicileriyle aynı izleme durumunda görünür.

Tanım okumaları, ilk derlemeler ve izleme yeniden derlemeleri; derleyici kaynak etiketlerini ve tanılamalarını kaynak girişine göre çözümler. Denetleyici sürecinin çalışma dizinine bağlı değildirler. Çalışma alanı paket kaynak kodu aynı çözümleme ilkesi altında derlenir; kurulu paketler çalışma zamanı bağımlılık kimliklerini korur.


## Dosya çalışma alanı {#file-workspace}

[Dosyalar](./files.md); iki bağımsız, sekmeli düğüm konumu, sürüm denetimli metin düzenleme ve dayanıklı düğümler arası kopyalama sağlar. Prism sekmeleri ve tablo görünüm alanları Console kabuğunu paylaşır; CodeMirror yalnızca bir belge açıldığında yüklenir. Dar pencereler her iki paneli de bir A/B anahtarının arkasında korur. Varsayılan dışa aktarma yolu `/`'dır ve yönetici yetkilendirmesi ile daemon işletim sistemi hesabı tarafından sınırlandırılır; düğüm yapılandırması kök dizinleri kısıtlayabilir, salt okunur yapabilir veya erişimi devre dışı bırakabilir. Tek bir dizin seçildiğinde, biçimleri seçilen düğümlerde yoklanan açık arşiv dosyası ve paketle-ve-geri-yükle modları sunulur. Aktarım ilerlemesi anlık görüntüleri, kodlamayı, ağ baytlarını, geri yüklemeyi ve tamamlanmamış yayınlamayı birbirinden ayırır; temizleme hataları için özel bir yeniden deneme eylemi korunur.


## Paylaşılan API sözleşmeleri {#shared-api-contracts}

Console ve CLI, `@omnitron-dev/omnitron/dto/services` tarafından dışa aktarılan iletişim sözleşmelerini paylaşır. Yedekleme kapsamı, denetim sorguları, düğüm sağlığı, yaygınlaştırma ilerlemesi ve sürüm derleme ilerlemesi ortak DTO katmanında tanımlanır; daemon uygulamaları da aynı tanımları kullanır. Mevcut servis türü dışa aktarımları uyumluluk amacıyla kullanılabilir kalır. Console tür denetimi; daemon, veritabanı veya servis uygulamalarını yüklemez ve bu sınırı bir derleyici grafiği regresyon testi zorunlu kılar.

## Console güncellemelerini yayınlama {#publishing-console-updates}

Bir kaynak kod kopyasından (source checkout) çalıştırıldığında `pnpm --filter @omnitron/console build` yayınlamadan önce tür denetimini yapar ve geçici bir dizine derler. `omnitron webapp build` aynı yolu kullanır. Vite'ın nginx'in sunduğu dizini boşaltmasına asla izin vermez.

Bağlı (mounted) dizin yerinde kalırken, yeni HTML atomik olarak değiştirilmeden önce hash'lenmiş varlıklar (assets) kabul edilir. Mevcut URL'lerin bayt içeriği değişemez. Yayımcı en az üç nesli ve yedi günlük bir geçiş süresini (grace period) saklar; temizleme işlemi yalnızca yayın defterinde (publication ledger) kayıtlı olan ve baytları değişmemiş dosyaları kaldırır. İlgisiz dosyaları asla temizlemez. Yayın defteri ve özel bir yazıcı kilidi (exclusive writer lock), web kök dizininin dışında `dist` yanında yer alır. Sonlandırılmış (killed) bir yayımcı, inceleme için PID'sini içeren bir kilit bırakır; kilidi kaldırmadan önce sürecin durduğunu doğrulayın.

Çalışma zamanı dondurucusu (runtime freezer), içinde `webapp/dist/index.html` bulunmayan bir `webapp` dizini içeren paketi reddeder. Dondurmadan önce önceden derlenmiş tam Console'u dahil edin; bilerek başsız (headless) bırakılan bir paket `webapp` dizinini tamamen dışarıda bırakır. Eksik varlıkları eklemek için mühürlenmiş bir çalışma zamanını asla değiştirmeyin: eksiksiz bir yapay olgu (artifact) hazırlayın, doğrulayın, ardından bunu [arka uç devri](./backend-handoff.md) iş akışı üzerinden etkinleştirin ve Console konteynerini `omnitron webapp start` ile uzlaştırın.

Yalnızca başarılı varlık yanıtları önbelleğe alınır: içerik hash'li URL'ler değişmezdir (immutable); hash'lenmemiş varlıklar bir saat sonra yeniden doğrulama gerektirir. Eksik parçalar (404) dahil olmak üzere başarısız yanıtlar `Cache-Control: no-store` kullanır. Bu, geçici bir eksik dosyanın kurtarma sonrasında tarayıcıyı başarısız bir rotada tutmasını önler. Eski sürümlerden bu tür hataları önbelleğe almış tarayıcılar için zorla yenileme (hard reload) gerekebilir.

Açık bir sekme, yüklü derlemesini korur. Console, [Prism güncelleme izleyicisini](../frontend/prism/components.md#update-notices) kullanarak kendi derleme kimliğini `/console-version.json` içindeki sürümle karşılaştırır. İki farklı bildirim, farklı nedenlerle **Reload** seçeneği sunar.

- **Console update available.** Sunucu farklı bir derleme kimliği bildirdi.
- **This page could not load.** Bir kaynak yüklenemedi. Yeni bir derlemenin mevcut olduğunu varsaymadan önce bağlantıyı kontrol edin.

Başarısız bir rota, açık düzenleyicileri ve terminalleri bağlı (mounted) halde bırakır. **Reload** seçeneğini seçmeden önce taslağınızı kaydedin ve bekleyen işlemleri kontrol edin. Dosya düzenleyicisinin kaydedilmemiş değişiklik koruması, açıkça yapılan bir yeniden yükleme için de geçerlidir. Console sayfayı otomatik olarak yenilemez veya bir komutu tekrarlamaz.

Omni kaynak kök dizininden bir adayı denetlemek, paketlemek ve damgalamak için yeni bir hedefle `pnpm exec xec build-console --out-dir` komutunu kullanın. İncelenmiş bir kaynak kod kopyasından yayınlamak için aşağıdaki komutu çalıştırın. Komut yeniden derleme yapar ve o kopyanın `webapp/dist` dizinini günceller.

```bash
pnpm exec xec build-console
```

Kurtarma için önceki incelenmiş kaynak kod kopyasını, kilidi ve varlıkları saklayın. Yalnızca Console'u kapsayan bir güncelleme arka plan servisini (daemon), uygulamaları veya deney işçilerini (experiment workers) yeniden başlatmaz. Arka uç kodunu güncellemek ayrı bir [arka plan servisi bakım işlemi](./daemon.md#updating-a-source-runtime) olarak kalır.

Console, Prism tarafından kullanılan grafik motorunu çizgi/alan ve çubuk oluşturucular, açıklamalar (legends), klavye etkileşimi, araç çubuğu, dışa aktarımlar ve ek açıklamalarla (annotations) yapılandırır. Diğer Prism tüketicileri varsayılan motorlarını korur. Başka bir grafik türü eklerken ek grafik içe aktarımlarını Console'un `src/charts.ts` dosyasına ekleyin. MUI/Emotion parçaları (chunks) kaynak başlatma sırasını korur; parçalama kurallarını değiştirdikten sonra yalnızca paketleyicinin başarılı çıkış koduyla yetinmeyip derlenmiş uygulamayı bir tarayıcıda test edin.

Yayımcı regresyon paketi kesintiye uğramış HTML değişimini, mevcut açık sekme varlıklarını, değişmez URL çakışmalarını ve sınırlı saklama süresini kapsar. Bunu `pnpm --filter @omnitron-dev/omnitron test:console-publication` ile çalıştırın.

### Düğüm tanılama ekranında geçmiş kapsama durumu {#historical-coverage-in-node-diagnostics}

Çoğaltma (replication) okuması, sağlıklı bir mevcut kuyruğu kalıcı teslim alındı belgelerinin (durable receipts) var olmadığı dönemdeki kapsamdan ayırır. Denetlenen her kaynak aralığı, kontrol edilen/beklenen satırlar, mevcut ve geri yüklenen kayıtlar, doğrulama zamanı, saklanan duyarlılık ve erişilemeyen daha eski geçmiş için **History before receipts · coverage and gaps** bölümünü genişletin. Bu bölüm `omnitron node check` ile aynı kanıtları kullanır; bkz. [kurtarma prosedürü](./cluster.md#history-before-delivery-receipts).

İncelenmiş bir kurtarma işlemi bilinen bir boşluğu kapattığında, açılır bölümde açıklaması, doğrulama zamanı ve ayrı kanıt kaynağı gösterilir. Orijinal denetim erişilebilir kalır; çözülmemiş hiçbir uyarı, başarılı bir mevcut kuyruk okumasıyla temizlenmez.


### Canlı günlük akışı ve tam geçmiş {#live-log-tail-and-complete-history}

Uygulama kartı en fazla 200 günlük kaydıyla başlar. Bir imleç (cursor) ile canlı takip (live tail), iki saniyelik aralıklarla sorgulama başına en fazla 50 eşleşen olaylık sınırlı bir pencereyle yoklama yapar ve tarayıcıda en fazla 2.000 satır tutar. Dolan bir pencere açıkça işaretlenir: ani bir yük artışı (burst), canlı takibin gösterebildiğinden fazlasını üretebilir. Daha eski kaynak zaman damgalarına sahip geç ulaşan olaylar dahil olmak üzere saklanan tüm veritabanı kayıtları için geçmiş zaman aralığı ve sayfalama kullanın. Yakalama/günlük (capture/journal) ve veritabanı onay göstergeleri, bu sınırlı görünümden bağımsız olarak kalıcı depolamayı ifade eder. Sağlıklı bir veri alım göstergesi, depolanan her satırın o anda ekranda olduğu anlamına gelmez.


### Sürümler ve mevcut dağıtımlar {#releases-and-current-deployments}

Sürümler (Releases) ve yığın (stack) ayrıntılarındaki **Deployment state** görünümü, mevcut proje envanterini dağıtım geçmişiyle birleştirir. Her yığının gerçek çalışan/yapılandırılmış uygulama sayısını ve düğüm erişilebilirliğini gösterir. Kaydedilen son dağıtım ayrı olarak tarihlendirilir ve bağlantılandırılır. Denetleyicinin sakladığı yapay olgu (artifact) sayısı seçili proje filtresini kullanır. Bir yapay olgu derlemek bir yığını başlatmaz.

**History: test** nötr bir geçmiş etiketidir. **Git: no remote branch** yerel bir dağıtımı değil, derleme zamanına ait bir kaynak kontrol gözlemini açıklar. Mevcut sürümlerini beyan etmeyen süreçler **Current release not reported** olarak görünür. Başarısız okumalar ve erişilemeyen düğümler bilinmiyor olarak kalır. Envanter yenilemeleri paylaşılan çalışma alanı deposunu (workspace store) yeniden kullanır; proje değiştirmek eski çalışma alanından gelen geç yanıtları eler.

Doğrulanmış başlatma alındı belgeleri (launch receipts), düğüm bazında kapsam ve eksik veya çelişkili kanıtların somut nedenleriyle birlikte dağıtım geçmişinden ayrı olarak görünür. **Inspect installed files**, saklanan arşivlerle açık ve salt okunur bir karşılaştırma başlatır. Bu eylem ilerlemeyi gösterir ve zaman damgalı sonucunu başlatma kimliğinden ayrı tutar: değiştirilmiş kurulu dosyalar, belirsiz temel sürümler ve desteklenmeyen düğüm arka uçları doğrulanmış bir çalışan sürüm haline gelmez. Eşleşen giriş noktaları tam kurulum bütünlüğü olarak değil, kısmi denetim olarak etiketlenir.

`omnitron release status <project>` aynı okuma modelini kullanır; aynı isteğe bağlı disk karşılaştırması için `--inspect-installed` bayrağını ekleyin. Kanıt sınırları, JSON çıktısı ve çıkış kodları için [Sürümler ve doğrulama](./releases.md#understand-what-is-built-and-what-is-running) sayfasına bakın.

## Ayrıca bakınız {#see-also}

- [CLI](./cli.md) — terminalden aynı operatör arayüzü
- [Servis referansı](./services-reference.md) — web uygulamasının tükettiği her RPC
- [Mimari](./architecture.md) — web uygulamasının konumlandığı yer
- [Prism](../frontend/prism/index.md) — web uygulamasının kullandığı `@omnitron-dev/prism/netron` RPC istemcisini ve seçili kullanıcı arayüzü bileşenlerini sağlar (arayüzün büyük bölümü MUI'dir)
- [netron-browser](../frontend/netron/browser.md) — Prism'in netron istemcisinin üzerine inşa edildiği temel tarayıcı RPC aktarım katmanı
