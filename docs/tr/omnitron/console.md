---
sidebar_position: 11
id: "tr/omnitron/console"
slug: "/tr/docs/omnitron/console"
title: "Web konsolu"
description: "Doğru uygulamayı bulun, hazırlık durumu ile metrikleri birlikte okuyun ve bir Console görünümünü salt okunur bir CLI denetimiyle karşılaştırın."
locale: "tr"
canonicalId: "omnitron/console"
canonicalSha256: "72416ecc39e01b49"
---

# Web konsolu {#web-console}

Console iki farklı soruyu yanıtlamanıza yardımcı olur. **Süreç çevrimiçi mi?**
Örneğini ve neslini kontrol edin. **Trafiğe hizmet verebilir mi?** Uygulamanın
hazırlık denetimlerini ve en son gözlemini inceleyin.

Yönettiğiniz bir kurulumda önce `omnitron webapp status` komutunu çalıştırın.
Console çalışıyorken rapordaki URL'yi açın ve oturum açın. `omnitron webapp open`
kısayolu da durdurulmuşsa geçici bir Console başlatabilir. Salt okunur bir denetim
için status komutunu kullanın.

Bu kılavuz [0.4.41 Console](https://github.com/omnitron-dev/omni/tree/v0.4.41/apps/omnitron/webapp) sürümünü temel alır.
CLI ile aynı Netron RPC servislerini kullanır. Hangi verilerin ve eylemlerin
kullanılabilir olduğunu seçili çalışma alanı ve izinleriniz belirler.

## Bir uyarıyı okuma {#read-a-warning}

Ekran görüntüleri Console'un bir önizleme derlemesinden alınan örnek verileri kullanır.
Yığını, hazırlık durumunu ve metrikleri karşılaştırın. Tam boyutta açmak için bir görsel seçin.

<ConsoleGuide hydrate="visible" locale="tr" />

1. **Sample → staging → Overview** bölümünde `search` için **Process** ve **Health**
   değerlerini karşılaştırın. Yedi uygulamanın tümü çevrimiçidir. Biri uyarı bildirir.
2. **search → Overview** sayfasını açın. Beş denetimden dördü geçer. Dizin kuyruğu,
   en eskisi 35 saniye önce kuyruğa alınmış 42 belgenin beklediğini bildirir.
3. **Metrics** sekmesini açın. Süreç başladığından beri üç istek 5xx döndürmüştür.
   Gecikme kutucuğu 60 saniyeyi kapsar ve grafikler beş dakikayı gösterir.
   Yalnızca bu toplamdan hataların zamanını belirleyemezsiniz.
4. Uyarı civarındaki zaman aralığını incelemek için uygulama genel bakışındaki
   **View logs** düğmesini kullanın. Yeniden başlatmayı düşünmeden önce kuyruğun
   boşalıp boşalmadığını kontrol edin. Tek başına sayı, dizinlemenin durup
   durmadığını size söyleyemez.

Aynı yığının ikinci bir görünümü için `sample` projesi ve `staging` yığını ile
[salt okunur komut oluşturucuyu](./cli.md#inspect-one-stack) kullanın. Her iki
addan biri mevcut hedefinizden farklıysa önce çalışma alanlarını değiştirin.

### Hangi başlatmayı okuyorum? {#which-launch}

Yerel uygulama kartında, denetleyici tanıtıcısı ve süreç kimliği ile birlikte
**Runtime → Generation** değerini okuyun. Bir uygulama yeniden başlatmalar
arasında adını koruyabilir. Bir sonuca varmadan önce şu üç paneli kontrol edin.

| Panel | Okumanın kapsadığı alan | Sonraki adım |
| --- | --- | --- |
| **Overview** | Süreç durumu ve hazırlık durumu ayrıdır. Farklı bir nesilden gelen bir rapor bu başlatmayı doğrulayamaz. | Önce uyarıları ve hataları okuyun. Raporun süresi dolmuşsa veya yenileme başarısız olmuşsa önceki sonuçlara güvenmeden önce zaman damgasını kontrol edin. |
| **Logs** | Kuyruk yerel uygulama tanıtıcısını izler. Birden fazla başlatmaya yayılabilir. | Zamanları başlatma zamanıyla karşılaştırın. Kararlı bir pencereyi okumak için **Pause** düğmesini, tek seferlik getirmek için **Refresh logs** düğmesini kullanın. |
| **Metrics** | Toplam değerler yerel tanıtıcı içindir. CPU ve bellek geçmişi ayrı bir izin gerektirir. | En son, ortalama ve tepe değerler için **History** ardından **Data** seçeneğini seçin. Kısa çizgi geçerli örnek olmadığı anlamına gelir. Sıfır, ölçülmüş sıfır anlamına gelir. |

**View logs** odağı Logs sekmesine taşır. Uygulama URL'sini `?tab=logs` veya
`?tab=metrics` ile yer imlerine ekleyin. Arama metni URL'nin dışında kalır.
Panel değiştirmek önceki panelin arka plan okumalarını durdurur.

## Çalışma alanı ve yığın kapsamı {#workspace-and-stack-scope}

**Omnitron** denetleyiciyi ve yerel süreçlerini gösterir. **Projects** kayıt defterini açar. Yığınları, uygulamaları ve dağıtımlarıyla çalışmak için bir proje seçin. **Logs** ve **Topology** gibi sayfalar her iki çalışma alanında da kullanılabilir ve ilgili envanteri gösterir.

Örneğin, hem `reports` hem de `billing` projelerinin bir `dev` yığınında `api` adlı bir uygulama çalıştırdığını varsayalım. Sistem **Overview** görünümünden `reports/dev/api` satırını açın. Hedef adres `/projects/reports/apps/dev/api` olur. Üst bilgi projeyi tanımlar ve kenar çubuğunda **Applications** etkin olur. Envanter erişimiyle, üst içerik kırıntısı uygulama listesini açar. Paylaşılan bir bağlantı, yeni bir sekme ve sayfa yenileme hep aynı uygulamayı tanımlar. Tarayıcının Geri düğmesi geldiğiniz çalışma alanına döner.

Bir projenin tam envanteri için **All stacks** seçeneğini seçin. Listeleri daraltmak için bir yığın seçin; örneğin `/projects/reports/apps?stack=dev`. Yığın ayrıntılarının `/projects/reports/stacks/dev` gibi kendi adresi vardır. Bir sürüm, derleme projesine aittir ve birden fazla yığından gözlemlere sahip olabilir. Bir yığın seçmek bu gözlemleri daraltır ve ilk dağıtım hedefini belirler.

Çalışma alanı rozeti projenin yığın sayısını gösterir. Alt bilgi mevcut kapsamı özetler. Dar ekranlarda üst bilgi yalnızca yığın adını gösterir. Uzun bir adı tam olarak okumak için seçiciyi açın.

## Tutarlı eylem yerleşimi {#consistent-action-placement}

Yatay kart ve satır denetimleri kaldırma eylemini başlangıç kenarına yerleştirir
ve olağan komutlardan önce fazladan boşluk bırakır. Kart alt bilgileri bu olağan
komutları bitiş kenarında bir arada tutar ve gruplar dar ekranlarda alt satıra
kayar. Yalnızca simge içeren denetimler, yardımcı teknolojiler için eylemlerini ve
kaynaklarını tanımlar.

Taşma menüleri paylaşılan `RowActions` bileşenini kullanır: olağan komutlar ilk
sırada, yıkıcı komutlar ise bir ayırıcının arkasında son sırada yer alır. Klavye
gezintisi bu sırayı izler ve Escape tuşu tetikleyicisine geri döner. Onay iletişim
kutuları, İptal düğmesini açık yıkıcı onaydan önce tutar. Denetimlerin yeniden
sıralanması rol denetimlerini, sahiplik kısıtlamalarını, devre dışı durumları veya
onay adımlarını hiçbir zaman kaldırmaz.

## Tek klavye modeli {#one-keyboard-model}

Console üç odak düzeyi kullanır: **Console → çalışma alanı bölgesi → denetim**.
Görünür odak halkası etkin denetimi işaretler; dosya seçimi imleçten bağımsızdır.
Komut paleti kenar çubuğuyla aynı yetkilendirilmiş gezinmeyi kullanır.
Klavye komutları mevcut eylemleri çağırır ve izin denetimlerini, onay iletişim
kutularını ve devre dışı durumları korur.

| Kapsam | Tuşlar | Eylem |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Kullanılabilir bir sayfa veya komut bulun |
| Console | Ctrl/Cmd+/ | Klavye kılavuzunu açın |
| Bölgeler | F6 / Shift+F6 | Gezinme, araçlar, tablolar ve çalışma alanları arasında ileri / geri gidin |
| Geçerli görünüm | `/`, R | Kullanılabilir aramaya odaklanın; geçerli görünümü yenileyin |
| Denetimler | Tab / Shift+Tab | Denetimler arasında gezinin; ok tuşları sekmeleri ve menüleri çalıştırır |
| Tablolar | Up/Down, Home/End, Page Up/Down | Satırlara göz atın; Enter açar, Space seçer, Escape görünüm alanına döner |
| Dosya listesi | Tab / Shift+Tab | Bir panele dosya listesinden girin; dar ekranlar dahil A/B arasında geçiş yapın |
| Dosyalar | Escape | Dosya listesi ile denetimleri arasında geçiş yapın |
| Dosya listesi | Shift+Up/Down, Space, Ctrl/Cmd+A | Seçimi genişletin, bir dosyanın seçimini değiştirin, yüklenen girişleri seçin |
| Dosyalar | Enter, Left/Right, Alt+Left/Right | Açın, üst/seçili dizine gidin, dizin geçmişi |
| Dosyalar | Ctrl/Cmd+L | Geçerli yolu düzenleyin |
| Dosyalar | F2, F4, F5, Delete | Yeniden adlandırın, açın/düzenleyin, diğer panele kopyalayın, çöp kutusuna taşıyın |
| Günlükler | Home | Görüntülenen en son günlüklere atlayın |
| Topoloji | 0, 1 | Grafiği sığdırın, okunabilir ölçeği geri yükleyin |

Kenar çubuğundan Tab, F6 veya programatik odakla bir dosya paneline girmek, tıpkı
işaretçiyle bir satır seçmek gibi doğrudan dosya listesine odaklanır. Ardından Tab
ile A/B arasında geçiş yapılır. Escape tuşu, olağan Tab gezintisinin kullanılabildiği
panel araçlarına girer; Escape tekrar listeye döner. Bir girdi veya seçiciye tıklamak
kasıtlı olarak yerel davranışını korur. F6, iç içe geçmiş içerik kırıntıları hariç
çalışma alanı bölgeleri arasında hareket eder. Ayrıca SSH girdisinden çıkar; bir
düzenleyici iletişim kutusunda ise arka plan denetimlerini değil, yalnızca o iletişim
kutusunun sekmeleri, araçları ve belgesi arasında döngü yapar. Bunların diğer kısayolları
ve metin girişleri o yüzeyde kalır; Console yazılan komutları, metin oluşturmayı veya
işlenmiş tuş olaylarını kesmez. İletişim kutuları arka plan komutlarını askıya alır.
Bellekte tutulan gizli bir Files veya SSH çalışma alanı başka bir sayfanın kısayollarını
çalıştıramaz.

Komut paleti Prism `CommandPalette` bileşenini kullanır; paylaşılan tablo ve arama
davranışı Prism `TableViewport` ve `SearchInput` bileşenlerinden gelir. Yeni Console
bölümleri anlamlı bölgeler için bu temel bileşenleri ve `data-keyboard-region`
özniteliğini kullanmalıdır. Mevcut arama/yenileme düğmeleri `data-console-command`
özniteliğini açığa çıkarabilir; özelleşmiş çalışma alanları yalnızca görünürken etkin
olan bağlam eylemlerini `useConsoleActions` ile kaydeder. Başka bir genel keydown
dinleyicisi eklemekten kaçının. Her komutun geri çağırma işlevini işaretçi
denetimiyle ortak tutun ve izinleri RPC sınırında yeniden denetleyin.

## Topolojide bağımlılık kanıtları {#dependency-evidence-in-topology}

Topoloji, ölçülen süreç/konteyner durumunu yapılandırılmış ilişkilerle birleştirir.
`OmnitronProject.getTopology`, başlatma oluşturucuyla aynı uygulama tanımlarını,
altyapı çözümleyicisini, ortam önceliğini ve yığın kasa referanslarını kullanır.
Salt okunur tanılama, yakalanan önyükleme üst verilerini ve yapılandırma dosyalarını
kullanır; hiçbir zaman uygulama önyüklemelerini içe aktarmaz veya uygulama kaynak
kodunu derlemez. Üst veriler arka uç devirleri boyunca korunur. Yakalanmış bir bildirim
olmadığında, dosya/ortam bağımlılıkları yine gösterilir ve kapsam eksik olarak
işaretlenir. Veritabanı, Redis, S3 ve bildirilen servis uç noktalarının yanı sıra
`dependsOn` bilgilerini çıkarır. Ayrı bir grafik yapılandırması gerekmez. Paylaşılan
servisler her tüketiciden bağlantı alır; harici uç noktalar, bağımsız çalışma zamanı
kanıtı elde edilene kadar **configured / unknown** durumunda ayrı düğümler olarak
yer alır. Yerel bir geri döngü uç noktası, servisi ve yayımlanan bağlantı noktası
tam olarak tek bir sağlayıcıyı tanımladığında aynı daemon üzerindeki başka bir
projedeki paylaşılan bir konteynerle eşleşebilir. Uzak geri döngü adresleri fiziksel
düğümlerinde kalır; belirsiz eşleşmeler yapılandırılmış uç nokta olarak kalır.
Sistem görünümü uygulamaya özgü kapsam uyarılarını görüntülediği uygulamalarla
sınırlarken, proje görünümleri kendi yığın kapsamlarını korur.

Sağlayıcıları, tüketicileri ve her ilişkiyi kuran yapılandırma anahtarlarını incelemek
için bir düğüm seçin ve **Connections** sekmesini açın. Oklar tüketiciden sağlayıcıya
doğru yönelir; sahiplik bağlantılarında **Provisioned for** yazar. Kesikli bağımlılık
bağlantıları ölçülen trafiği değil yapılandırmayı tanımlar. Kullanıcı bilgileri, URL
yolları, sorgu parametreleri, karmalar ve kimlik bilgileri bu topoloji yanıtına
hiçbir zaman girmez. Eksik tanımlar veya kullanılamayan arka uç desteği, eksiksiz
gibi görünen boş bir grafik yerine eksik veri mesajı üretir.

Sistem çalışma alanı, bu daemon'ın uygulamalarını ve konteynerlerini projeler
genelindeki uzak yığın gözlemleriyle birleştirir; proje çalışma alanı ise bu envanteri
daraltır. Bu bir paket izleme aracı değildir: yalnızca uygulama kodu içinde
oluşturulan keyfi bağlantılar çıkarılmaz ve geçerli yapılandırma henüz yeniden
başlatılmamış bir süreçten farklı olabilir. Yeşil bir konteyner her tüketicinin ona
olan bağlantısını değil, kendi bildirilen sağlığını doğrular.

CLI da aynı kanıtları döndürür:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Tüketici/sağlayıcı şeritleri bağlantılar için boşluk bırakır ve dar ekranlarda tek
sütuna yeniden akar. Bir düğümü seçmek bağlantılarını vurgular; denetçi ayrıca metinsel
bir gösterim de sağlar. Kontrol düzlemi boş bir uygulama projesi olarak değil, sistem
çalışma alanı olarak bir kez görünür. Paket kimliği, onu tesadüfen `omnitron` adını
taşıyan bir kullanıcı uygulamasından ayırır.

## Teknoloji yığını {#tech-stack}

| Katman | Seçim |
| ----- | ------ |
| Çerçeve | React 19 |
| Derleme | `@vitejs/plugin-react-swc` ile Vite 8 |
| Yönlendirme | `react-router-dom` 7 |
| Arayüz bileşenleri | `@mui/material` (Emotion), `@omnitron-dev/prism` paketinden seçili bileşenlerle |
| RPC istemcisi | HTTP + WebSocket üzerinden `@omnitron-dev/prism/netron` (`createMultiBackendClient`) |
| Grafikler | Prism `Chart` / `useChart` (tembel yüklenen ApexCharts) |
| Çizgeler | `@xyflow/react` (topoloji, bağımlılık çizgeleri) |
| Durum yönetimi | `src/stores/` içindeki `zustand` depoları |
| Kod bölme | Sayfa başına `React.lazy()`; xterm SSH ile yüklenir; Prism bileşenleri açık alt yollar kullanır |

## Dosya sistemi düzeni {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — olduğu gibi gönderilen statik varlıklar
- `src/`
  - `main.tsx` — giriş noktası
  - `app.tsx` — <App/> kökü
  - `routes/` — yönlendirici tanımı
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — Tembel yüklenen Console bölümleri
  - `components/` — paylaşılan arayüz yapı taşları
  - `hooks/` — özel React kancaları
  - `netron/` — Netron istemcisi ve tipli daemon servis bağlamaları
  - `auth/` — oturum, etkin izinler ve sayfa erişimi
  - `stores/` — zustand durum depoları
  - `assets/` — simgeler
  - `utils/`
  - `stubs/` — Prism tarafından çekilen Node yerleşikleri için fs/path saplamaları
:::

## Rota haritası {#route-map}

Kenar çubuğu ve komut paleti aynı hedefleri, izinleri ve beş görev grubunu
(**Çalışma Alanı**, **Teslimat**, **Gözlemlenebilirlik**, **Altyapı** ve
**Yönetim**) kullanır. Üst çubuk, etiketli bir **Komutlar** tetikleyicisi
(`Ctrl/Cmd+K`) ve kullanıcı adınız ile rolünüzü, açık tema seçeneklerini
(**Açık**, **Koyu**, **Sistem temasını kullan**), **Klavye kısayolları** ve
**Oturumu kapat** öğelerini gösteren bir **Hesap** menüsü sunar. Arka plan
servisi (daemon), Console tarafından çağrılan her okuma veya işlemi denetler.
Oturum açtıktan sonra bir kaynağı çalışma alanına ve genel adına göre
açabilirsiniz. Geçersiz veya yetkisiz adresler, reddedilen sorguları yeniden
çalıştırmadan erişilebilen ilk açılış sayfasına doğrudan bağlantı içeren bir
kullanılamıyor bildirimi gösterir; kayıtlı yer imleri gezinmeden önce izinleri ve
mevcut yığınları doğrular.

| Konum | Bölümler | Örnek URL'ler |
| --- | --- | --- |
| Sistem | Projeler, Düğümler, Yedeklemeler, SSH çalışma alanı, Dosyalar, İzlemeler, Uyarılar, Erişim, Denetim, Sistem ve Ayarlar | `/projects`, `/nodes`, `/backups`, `/audit` |
| Proje | Uygulamalar ve Yığınlar | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Her İkisi | Genel Bakış, Agent Studio, Sürümler, Dağıtımlar, İşlem Hatları, Günlükler, Metrikler, Topoloji, Konteynerler ve Pano Oluşturucu | `/` ve `/projects/reports`, `/metrics` ve `/projects/reports/metrics?stack=dev` |

Yerel bir proje uygulaması, kendi projesinin **Uygulamalar** bölümünde açılır. Uzak bir dağıtım, onu bildiren yığını açar. Tek başına çalışan bir süreç denetleyiciye aittir ve sistem **Genel Bakış** sayfasından incelenebilir. Bir hesabın süreci inceleme izni ile onu başlatma veya durdurma izni ayrı ayrı denetlenir.

## Sayfa sayfa {#page-by-page}

### Genel Bakış {#dashboard}

Uzak bir düğümde gözlemlenenler de dahil olmak üzere uygulamalarını görmek için bir
proje ve yığın seçin. Sistem çalışma alanında envanter, bu arka plan servisinin
süreçlerini kapsar. Özet bölümü çevrimiçi uygulamaları ve çalışan yığınları sayar;
seçim için bildirilen CPU ve yerleşik bellek (resident memory) kullanımını toplar.

**Süreç** ve **Sağlık** durumlarını birlikte okuyun. Sağlık yoklaması başarısız
olurken bir uygulama çevrimiçi görünebilir. **Sağlık bilinmiyor**, denetleyicinin
herhangi bir gözlemine sahip olmadığı anlamına gelir. Doğrulanmış hatalar ve
performansı düşmüş uygulamalar en üstte yer alır. Tabloyu daraltmak için uygulama
arama alanını (**Uygulamaları filtrele**, Escape tuşu odağı koruyarak temizler)
**İlgilenilmesi gerekenler** filtresiyle birlikte kullanın. Durdurulmuş uygulamalar
yer tutucu sıfır CPU, bellek, çalışma süresi ve yeniden başlatma sayılarını gizler;
**Kaynak dağılımı** yalnızca çevrimiçi uygulamaları kapsar. URL artık projede
bulunmayan bir yığını seçiyorsa, Genel Bakış **Tüm yığınları görüntüle**
bağlantısını içeren bir uyarı gösterir. **Metrikler** sayfasına sistem çalışma
alanından da doğrudan bağlantı verilir. Uygun erişim yetkisiyle yerel bir ad o
uygulamayı, uzak bir ad ise onu bildiren yığını açar.

Seçimdeki en yüksek altı CPU veya bellek ölçümünü karşılaştırmak için **Kaynak
dağılımı** bölümünü genişletin. Console 0.4.13 sürümünden itibaren başlık ve
açma/kapama oku tek bir geçiş düğmesini paylaşır. Klavye kullanıcıları Tab ile
buraya odaklanabilir ve Enter veya Boşluk tuşuyla durumu değiştirebilir. Ölçek, en
büyük ölçümü temel alır. Birden fazla çekirdek kullanıldığında CPU %100'ü
aşabilir. Başarısız bir yenileme kaynağı belirtir ve erişilebilen son ölçümleri
korur. İlk başarılı envanter okumasından önce hata oluşursa Console hatayı gösterir
ve **Yeniden dene** seçeneğini sunar. Periyodik yoklama, sekme gizli olduğunda
duraklatılır.

### Uygulama listesi ve detayı {#apps-list--detail}

Bir projede **Uygulamalar** bölümünü açın. Her satır bir dağıtımı ve onun yığınını, süreç durumunu, gözlemlenen sağlığını, örnek (instance) sayısını, PID değerini, çalışma süresini, CPU ve bellek kullanımını gösterir. Uygulama veya yığın adına göre arama yapın ya da süreç durumuna göre filtreleyin. Bu filtreleri temizlemek, seçili yığın içindeki envanteri geri yükler.

Yerel bir uygulama için **Genel Bakış** sekmesi süreç ölçümlerini, tanımlanan süreç havuzlarını ve sağlık kontrollerini gösterir. **Günlükler** sekmesi günlük kayıtlarını ve seviye filtrelerini görüntüler; seçilen çalışma zamanı için doğrudan açılır ve geri döndüğünüzde önceki liste filtrelerinizi korur. **Metrikler** açıldığında geçmiş verilerini yükler. İlgili izinlere sahip operatörler durdurulmuş bir uygulamayı başlatabilir, çalışan bir uygulamayı yeniden başlatabilir veya durdurabilir ya da gözlemleri yenileyebilir. Her satır kendi tam nitelikli uygulama tanıtıcısını (handle) doğrular ve tanıtıcı başına eşzamanlı devam eden işlem kilidi tutar; böylece tek bir sürece yapılan ardışık tıklamalar komutları yinelemezken diğer satırlar yanıt vermeye devam eder; hatalar o proje, yığın ve tanıtıcı kapsamında kalır. Bir komut zaman aşımına uğrarsa veya RPC onayını kaybederse Console, başarısızlığı kesinmiş gibi bildirmek yerine yeniden denemeden önce süreci kontrol etmeyi önerir ve envanteri yeniler. Uzak yaşam döngüsü eylemleri hedef yığına aittir.

### Yığınlar {#stacks}

**Yığınlar**, çalışma zamanı durumu, çevrimiçi ve yapılandırılmış uygulamalar ile
düğüm sayısı dahil olmak üzere geçerli kapsam için kartlar gösterir.

Çalışma zamanını incelemek için bir yığını açın. Özet bölümü hazır olma durumunu,
kapsamı (uygulama envanteri kısmi olduğunda `X/Y nodes observed` ifadesi dahil),
replikasyon sağlığını (bir düğümde kuyruk güncel olsa bile önem derecesi veya son
hata bildirildiğinde `Check replication on N node(s)` uyarısıyla işaretleyerek) ve
gözlemlenen arıza ya da koruma sorunlarını (`Not ready`) gösterir. **Çalışma
Zamanı**, uygulamaları ve altyapıyı, istenene kadar PID, çalışma süresi ve tek
örnek sütunlarını daraltılmış halde tutan **Süreç ayrıntıları** geçişiyle birlikte
listeler. **Sürümler ve geçmiş**, açıldığında başlatma kanıtlarını ve kaydedilmiş
sonuçları tembel (lazy) olarak yükler ve yalnızca etkinken sürüm durumunu yoklar.
**Yapılandırma**, bildirimi ve altyapı ilkesini gösterir. İzin verilen bir
değişikliğe sahip bir operatör için bu sekme **Yapılandırma ve eylemler** adını
alır. Başlatma, dağıtım ve durdurma işlemleri normal inceleme ve yetkilendirme
yollarını kullanır.

Onaylanmış imzalı bir durdurmaya sahip yığın, operatörlere **Kurulu uygulamaları sürdür** seçeneğini sunar. Detay sayfası her hedefin alındısını, onaylanan uygulamalarını ve başarısızlık nedenini gösterir. Kısmi bir kurtarma veya eski biçimli bir alındı sonrasında **Yeni durdurmayı incele…** seçeneği, yeni bir inceleme için envanteri açar. Bkz. [Kurulu uygulamaları sürdür](./projects.md#resume-installed-applications).

Yığın kartında veya detay sayfasında bulunan **Tanıla**, isteğe bağlı bir hazırlık
raporu açar. Başlat işleminden ayrıdır: hiçbir zaman servis provizyonu yapmaz,
uygulama başlatmaz, konteyner sağlık komutlarını çalıştırmaz veya veritabanı
geçişlerini uygulamaz. İlerleme göstergesi hemen görünür; sonuçlar bir gözlem
zamanı, tekil nedenler ve sonraki adımları içerir. **İlgilenilmesi gerekenler**
doğrulanmış kontrolleri gizler. Başarısız bir yenileme önceki raporu korur ve eski
(stale) olarak işaretler.

Rapor **Doğrulandı**, **Planlanan değişiklik**, **Engellendi** ve **Doğrulanmadı**
durumlarını birbirinden ayırır. Mevcut olmayan bir PostgreSQL konteyneri planlanan
bir oluşturma olabilir; başka bir yığına ait bir ad veya dolu bir port ise
engelleyicidir. Eksik imajlar indirme (pull) gerektirir; eksik adlandırılmış
birimler (named volumes) boş olarak başlar. Eksik bağlama noktaları (bind
mounts), kullanılabilir boş bir yapılandırma dizini gibi ele alınmak yerine
başlatmayı engeller.

Salt okunur tanılama, kayıtlı önyükleme bildirimlerini ve geçerli statik uygulama
yapılandırmasını kullanır. Eksik veya değişmiş bildirimler doğrulanmamış olarak
kalır. Yöneticiler, güvenilen proje kodunu yalıtılmış süreçlerde açıkça içe aktaran
**Bildirimleri yenile…** seçeneğini kullanabilir ve ardından tanılamayı
tekrarlayabilir. Bu işlem, raporu görüntüleme izninden bağımsız bir izne tabidir.

İlk uygulama yerel Docker ön koşullarını denetler. Uzak yığınlar için
yapılandırmayı ve yerleşimi doğrular ancak hedef ana makine ön koşullarını açıkça
doğrulanmamış bırakır; bu iş istasyonunun Docker'ını hiçbir zaman uzak bir düğüm
için kanıt olarak kullanmaz. Tamamlayıcı RPC ve ana makine servisi kanıtları için
Düğümler tanılamasını ve `omnitron infra inspect project/stack` komutunu kullanın.
Veritabanı kimlik bilgileri, şema, geçişler ve başarılı uygulama başlatma bu
kontrolün kapsamı dışındadır.

Yığın ve uygulama oranları sırasıyla **çalışan / yapılandırılmış** ve **çevrimiçi
/ yapılandırılmış dağıtımlar** anlamına gelir. Çalışan bir uzak yığına ve
durdurulmuş bir yerel yığına sahip bir proje `1/2 stacks` gösterir; her iki
yığında da tanımlı altı uygulama ise `6/12 apps` olarak görünür. Yalnızca yerel
yığının seçilmesi `0/1` ve `0/6` değerlerini verir. Alt bilgi ve pano, yığınları ve
uygulamaları aynı envanter yanıtından okur; geç gelen yanıtlar başka bir çalışma
alanının sayaçlarının üzerine yazılamaz. Başarısız gözlemler, eski (stale)
işaretiyle birlikte mevcut sayılarını korur. Çalışma alanı menüsü, gözlemlenmemiş
durumu canlı gibi sunmak yerine etkin olmayan projeler için yapılandırılmış toplam
yığın sayılarını gösterir.

Yerel bir yığının sürüm kartı, kalıcı seçimini **Sonraki başlatma için sürüm**
olarak etiketler. Bir sürümü kontrol etmek için **Sürümü dağıt…** seçeneğini açın.
**Sürümü hazırla**, bakım penceresinden önce dosyalarını doğrular. Adayın
bildirimleri eksik veya eskiyse, bir yönetici o sürüm ve yığın için **Bildirimleri
güncelle…** seçeneğini kullanabilir. İletişim kutusu, yakalama işleminden sonra
kabul koşullarını yeniden denetler. Mevcut süreçlerin durdurulması gerektiğinde
**Yığını incele** hedefi açar. Onaylanmış bir durdurmanın ardından **Dağıt** seçili
kodu başlatır. **Çalışma ağacını kullan…**, kaynak koddan başlatmaya izin veren
durdurulmuş yerel yığınlarda görünür. Yığını kayıtlı dizininden başlatır ve sonraki
yeniden başlatmalar için seçimi değiştirir.

**Durdurmayı incele…** ekranında yalnızca uygulamaları durdurmak için **Altyapıyı
koru** seçeneğini etkinleştirin. Onay düğmesi **Uygulamaları durdur** olur ve
envanter, korunan kaynakları **Korunan konteynerler** olarak etiketler. Seçenek
kapalıyken **Yığını durdur**, uygulama çıkış yaptıktan sonra listelenen
**Kaldırılacak konteynerler** öğelerini siler. Modlar arasında geçiş yapmak önceki
incelemeyi iptal eder ve yeni bir özet (digest) alır; yedek inceleme yüklenirken,
eksik kaldığında veya denetleyici tarafından desteklenmediğinde onay devre dışı
kalır. İzleyici rolündeki bir kullanıcı aynı envanteri inceleyebilir ancak her iki
durdurma işlemini de yürütemez. Korunan konteynerler, uygulama durumu
**Durduruldu** olduğunda bile çalışma zamanı tanılamalarında görünür kalır. Her
iki mod da seçili sürümü temizlemez ve açık bir başlatma yapılıncaya kadar otomatik
uygulama sürdürmeyi devre dışı bırakır.

Seçili kimlik, başlatma niyetini ifade eder. Güncel uygulama sağlığı ve sahipten
gelen her türlü sürüm kanıtı ise fiili yürütmeyi açıklar. Tek başına bir aktarım
kaydı veya seçili kimlik, çalışan her sürecin o sürümü yüklediğini kanıtlayamaz.
CLI ve veri kurtarma sınırları için bkz.
[Yerel bir yığını sabitleme](./releases.md#pin-a-local-stack).

### Günlükler {#logs}

Genel görüntüleyici, yerel ve çoğaltılmış uygulama günlüklerini içerir. Tam bir uygulama tanımlayıcısı ve isteğe bağlı olarak kayıtlı bir uzak düğüm seçin. Varsayılan olarak daemon günlüğü kalır; **Tüm Uygulamalar** seçeneğini seçmek bu uygulama filtresini kaldırır.

**Düğümler → Tanılama → Bu düğümde çalışanlar → Günlükler**, hem uygulamayı hem de kayıt defteri düğümünü `/logs?app=…&node=…` adresine taşır. Bu, üretim projesi yerel makinede kayıtlı olmayan uygulamalar için de çalışır. Aynı tanılama ekranı, her uygulamanın sağlık kararını ve tekil kontrollerini süreç durumundan ayrı olarak gösterir: çevrimiçi bir süreç yine de sağlıksız bir posta kuyruğuna sahip olabilir.

Tanılama; RPC aktarımını, kimlik doğrulamayı, sinyal (heartbeat) güncelliğini ve yeniden deneme zamanlamasını, çoğaltma birikiminden ve onaylarından ayrı olarak raporlar. Okuma hataları, boş bir kuyruk veya incelenmemiş bir düğüm gibi görünmek yerine nedenlerini korur. Geçmişe yönelik onarımlar, doğrulanan ve geri yüklenen sayıları ayrı ayrı gösterir; okunamayan bir uzlaştırma günlüğü uyarı olarak kalır. Aynı yorumlama `omnitron node check <id>` komutuyla da kullanılabilir; bkz. [operasyonel tanılama](./diagnostics.md#rpc-connection-and-replication).

Tanılama, çoğaltma kanalını isteğe bağlı telemetri aktarıcısından ayırır. Güncellenen her düğüm kendi aktarıcı gözlemini sunar: bir denetleyici yerel bir veritabanı toplayıcısı raporlayabilir; bir çalışan açıkça **geçerli değil** bildirir ve kalıcı çoğaltmaya işaret eder. Daha eski bir arka uçtaki eksik uç nokta, tıpkı kimlik doğrulama ve bağlantı hataları gibi **kullanılamıyor** olarak kalır. CLI ve Console aynı sözleşmeyi yorumlar; yokluk hiçbir zaman uydurulmuş bir sağlıklı veya sıfır kayıplı okuma haline gelmez.

Canlı mod `OmnitronLogs.streamLogs` yöntemini yoklar; zaman aralıkları ve daha eski sayfalar `queryLogs` kullanır. Her ikisi de aynı düğüm, uygulama, seviye ve etiket filtrelerini uygular. Geçmiş sayfalama, hem `from` hem de `to` sınırlarını dondurur ve her sayfada sınır satırını yeniden okur; imlecin altında geçmiş kayarsa Console, girdileri atlamak veya yinelemek yerine sayfayı yenilemenizi ister. Filtreleri temizlemek, seçili proje ve yığın URL parametrelerini korur. Uygulama, düğüm ve ileti araması görünür kalır. **Filtreler**; etiketleri, seviyeleri, zaman aralıklarını ve kopyalanabilir CLI komutunu genişletir; sayacı, daraltılmış durumdayken bile etkin gelişmiş filtre gruplarını gösterir. Bu paneli daraltmak sorguyu sıfırlamaz. İletiler dar ekranlarda ayrı bir satır kaplar ve yapılandırılmış meta verisi olmayan girdiler dahil olmak üzere Enter, Boşluk veya işaretçi ile genişletilir. Metin ve önem derecesi renkleri etkin açık veya koyu temayı izler.
Arama, depolanan kayıtlardaki birebir ileti metniyle eşleşir. Seviye filtresi, canlı ve geçmiş görünümlerde seçilen her seviyeyle tam olarak eşleşir. Kaynağının tanınabilir bir önem derecesi sağlamadığı iletileri bulmak için `unknown` seçeneğini seçin. Uzak bir düğümde aynı seçim için `omnitron logs <app> --node <node> --level unknown` komutunu kullanın. `--level warn` gibi dereceli bir CLI filtresi daha yüksek önem derecelerini de içerir. Kaynak düğümünü, yapılandırılmış meta verilerini incelemek ve bir `traceId` mevcut olduğunda günlük filtrelerinizi kaybetmeden **İzler** görünümünde doğrudan ilgili dağıtık ize atlamak için bir satırı genişletin.

Kopyalama denetimi, seçili uygulama/düğüm kapsamı için `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` komutunu sağlar. Arama, seviye ve zaman filtreleri bu temel komuta dahil edilmez; CLI'daki `--grep` bir düzenli ifadedir.

### Metrikler {#metrics}

**Metrikler**, CPU ve yerleşik bellek için 5 dakikalık, 15 dakikalık ve 1 saatlik pencerelerle Prism grafiklerini kullanır. Zaman dilimleri sırasıyla 10 saniyelik, 30 saniyelik ve 1 dakikalık ortalamalardır. Zaman etiketleri tarayıcının yerel saat dilimini kullanır; bayt değerleri ikili birimleri (KiB, MiB, GiB) kullanır. CPU %100 ile sınırlandırılmaz.

Sistem çalışma alanında kartlar denetleyicinin süreçlerini özetler. Bir projede ise **Uygulamalar** ile aynı envanteri kullanarak seçili yığınlardaki uygulamaları sayarlar. Geçmişler; metrik, uygulama ve raporlayan düğüm kimliğini korur. Uzak yığın takma adları, yığın dağıtımlarından ve düğüm kayıt defterinden çözümlenir; başka bir makinedeki eşleşen bir uygulama adı dahil edilmez. Uygulama toplamları varsayılandır; alt süreç satırları isteğe bağlıdır ve üst toplamlara eklenmemelidir.

- Bir seri etiketini gizlemek/göstermek için işaretçi veya klavyeyle seçin ve etiketli CPU ile bellek kaynaklarını doğrudan karşılaştırın (mobil görünüm alanlarındaki erişilebilir kompakt okumalar dahil).
- **Veri**; son değer, ortalama, tepe değeri, örnek sayısı ve son örnek zamanını içeren klavyeyle kaydırılabilir bir tablo açar. Ortalama ve tepe değeri, ham olay düzeyindeki uç değerleri değil döndürülen zaman dilimlerini tanımlar.
- Eksik zaman dilimleri çizgiyi kesintiye uğratır. Boş bir pencere ile başarısız bir sorgunun farklı durumları vardır; başarısız yenilemeler önceki grafiği görünür bir uyarıyla korur.
- **Canlı**, 10 saniyelik yoklamayı denetler. Elle yenileme kullanılabilir kalır. Kapsam veya pencere değiştirildiğinde, Canlı duraklatılmış olsa bile bu seçim bir kez yüklenir.
- Günlük alımı açıkça daemon genelindedir. İsteğe bağlı **Günlük deposu** paneli, seçili zaman penceresinden bağımsız olarak tüm projeler için kümülatif sayıları gösterir. Depo taraması yalnızca panel genişletilmişken ve otomatik olarak dakikada en fazla bir kez çalışır.

Her iki çalışma alanında da paneller oluşturmak için [Pano Oluşturucu](#dashboard-builder) aracını kullanın. CPU ve bellek grafikleri, projenin **Metrikler** sayfasıyla aynı saklanan gözlemleri kullanır.

### Topoloji {#topology}

**Çalışma Alanı** eylemi [hedef düzenleyiciyi](./topology.md) açar: sürümlenmiş taslaklar, yerleşim doğrulaması, bağlantı kanıtları ve gözden geçirilmiş onay. Onaylanan hedefler, dağıtım ve yeniden başlatma yapılandırmasından ayrıdır; çalışma zamanı geçişleri düzenleyici tarafından yürütülmez.

`/topology`, `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` ve `OmnitronInfra.listContainers` üzerinden oluşturulan bir dağıtım diyagramıdır. Seçili yığının makinelerini, uygulamalarını, sağlanan servislerini ve ağ geçidini gösterir. Kenarlar gözlemlenen ağ trafiğini değil, bildirilen servis sahipliğini/bağımlılıklarını temsil eder. Eksik bir okuma açıkça etiketlenir.

Grafik, her dağıtımı pencereye sığdırmak için küçültmek yerine okunabilir bir ölçekte (tek bir kart sığdığında %100) açılır. Kompakt Prism kartları bir ad, durum ve temel okumaları gösterir; süreç listeleri, imaj tanımlayıcıları ve tam yapılandırma denetçide kalır. Bağımlılık grafikleri, net bir yönlendirme oluğuna sahip tüketici/sağlayıcı şeritleri kullanır; dar ekranlarda tek sütuna dönüşürler. Bağımlılık kanıtı olmayan grafikler kompakt bir ızgara kullanır. Bağlantılar denetçisi her bağlantının kanıtını açıklar.

Araç çubuğu; düğüm araması, grafik ve liste görünümleri, yakınlaştırma, yerleşim kilidi, tam ekran ve yenileme seçenekleri sunar. **Grafiği sığdır** her düğümü gösterir. Okunabilir bir ölçeğe dönmek için yüzde değerine tıklayın. Kaydırmak için tuvali sürükleyin, yakınlaştırmak için parmaklarınızla kıstırın veya kaydırırken Ctrl/Command tuşunu basılı tutun. Tuval odaklandığında ok tuşları kaydırır, `+` ve `-` yakınlaştırır/uzaklaştırır, `0` grafiği sığdırır ve `1` okunabilir görünümü geri yükler. Küçük harita, görünüm alanı çevresinde bir iç boşluğa sahiptir ve bir denetçi açıkken bile tuvalde yeterli alan olduğunda görünür.

Bir kartı yeniden konumlandırmak için sürükleyin. Odaklanmış bir kart ok tuşlarıyla hareket eder. Daha uzağa taşımak için Shift tuşunu basılı tutun. **Düğüm konumlarını kilitle** yanlışlıkla yapılan hareketleri önler. Yerleşimler, seçili proje ve yığın için bu tarayıcıdaki yoklamalar ve yeniden yüklemeler boyunca kalıcıdır. **Düğümleri düzenle** bu yerleşimleri temizler ve duyarlı düzeni geri yükler. Bir düğümü aramak veya seçmek onu okunabilir bir ölçekte görünüme getirir. Bir kartı taşımak yalnızca haritadaki konumunu değiştirir.

Bildirilen bağlantılar ayrı portlar kullanır ve araya giren kartların etrafından dolaşır. Paylaşılan bağımlılıklar ayrı hatlar kullanır. Aynı sütundaki kartlar arasındaki bağlantılar yanlarındaki boş alanı kullanır. Geniş tuvaller dağıtım gruplarını yan yana yerleştirir. Dar ekranlar tek sütun sunar. Doğrudan bağlantılarını vurgulamak için bir düğüm seçin veya bunları yalıtmak için **Bağlantılara odaklan** seçeneğini seçin. Kaydedilen kanıtlar için **Bağlantılar** sekmesini açın. Bir kart bir rotayı engellerse ilişkisi bu listede erişilebilir kalır.

Bir düğüm seçmek, geniş pencerelerde grafiğin yanında bir denetçi, dar pencerelerde ise bir kalıcı sayfa açar. Prism sekmeleri mevcut genel bakış, bağlantılar, yapılandırma, metrikler ve günlükleri sunar. Yerel uygulamalar için CPU/bellek geçmişi, çekmece açıldığında uydurulan örneklerden değil metrik servisinden gelir. Okumalar yoklamayla güncellenir; kapsam değiştirmek eski seçimi temizler. Bilinmeyen ana makine kapasitesi bir gösterge olarak çizilmez. Yerel yaşam döngüsü denetimleri Console izinlerini izler; uzak uygulamalar sahip oldukları yığın üzerinden yönetilmeye devam eder.

### Konteynerler {#containers}

Omnitron çalışma alanındaki `/containers`, kontrol düzlemi ve atanmamış konteynerler dahil olmak üzere bu denetleyicinin Docker envanterini gösterir. Bir projede **Tüm yığınlar**, o projeye ait yerel konteynerleri gösterir ve uzak yığınlarına bağlantı verir. Yerel bir yığın seçimi, tabloyu kayıtlı sahiplik etiketleriyle sınırlar. **Yerel toplam**, bu kapsamdaki satırları sayar.

Bir uzak veya küme yığını seçildiğinde, yığın ayrıntı sayfasıyla aynı gözlemlere sahip, düğüme göre gruplanmış salt okunur altyapı gösterilir. Mevcut her satır servisi ve konteyneri; bildirilen portları, yaşam döngüsü, sağlığı ve kurulumuyla birlikte gösterir. Bir düğüm boş bir envanter bildirebilir. Kullanılamayan bir envanter, kapsamını ve bildirilen herhangi bir nedeni gösterir. Çalışma zamanı durumu henüz gözlemlenmemiş bildirimleri incelemek için **Yapılandırılmış servisler** bölümünü genişletin.

Doğrudan giriş, eksik yığın konumlarını paylaşılan proje deposu üzerinden yükler. Bilinmeyen konumlar bir yükleme durumu gösterir; başarısız okumalar hatayı açıklar ve Yeniden Dene seçeneği sunar. Sayfa, kullanılamayan yığın meta verilerini hiçbir zaman uzak yığın bulunmadığının kanıtı olarak değerlendirmez. Durum çubuğu sürekli yenilemeyi yönetir ve eşzamanlı okuyucular tek bir isteği paylaşır.

Envanter; gözlemlenen durumu, imajı, sağlığı, yayımlanan portları ve kapsamı gösterir. **Bildirilmedi** durumu sağlık kanıtı oluşturmaz. Bir satırdan günlükleri inceleyin. Başlatma, durdurma, kaldırma ve günlük yükleme işlemleri her değişikliği incelenen konteynerin tam Docker kimliğine (`expectedContainerId`) bağlar, etkilenen konteynerde ilerlemeyi gösterir ve eski bir tıklamanın yeniden oluşturulmuş bir konteyner üzerinde işlem yapamaması için eşzamanlı yinelenen eylemleri önler. Bir yaşam döngüsü isteğinden sonra Console, başka bir eylemi etkinleştirmeden önce gözlemlenen envanteri yeniler. Zaman aşımı veya bağlantısı kesilmiş RPC, onayın alınamadığı anlamına gelir: işlem zaten tamamlanmış olabilir. Console bu belirsizliği gösterir ve değişikliği hiçbir zaman otomatik olarak yeniden yürütmez. Yenileme de başarısız olursa tablo ayrı bir okuma hatasıyla son envanteri korur; yeniden denemeden önce geçerli durumu inceleyin. Diğer hatalar bildirilen nedenlerini korur. Yaşam döngüsü eylemleri yine de rollere ve sahipliğe uyar. **Salt okunur** göstergesi küme veya platform kısıtlamalarını açıklar; nedenini incelemek için üzerine odaklanın.

### Dağıtımlar {#deployments}

Projeler genelindeki aktarımları ve kaydedilen başlatmaları görmek için sistem çalışma alanında **Dağıtımlar** sayfasını açın. Tabloyu daraltmak için bir proje veya yığın seçin. Sahibi bilinen kayıtlı bir yığın, o projenin yığınına bağlanır. Geçerli durumunu incelemek için **Yığınlar**, bir derleme seçmek için **Sürümler** veya tam olay geçmişi için **Denetim** sayfasını açın.

Varsayılan tablo, kaydedilmişse kaynağı, aktörü ve sürümü dahil olmak üzere yığın başına kaydedilen son başlatmayı gösterir. Şu anda neyin çalıştığını kanıtlamaz. Ayrı eski uygulama tablosu; istenen sürüm etiketleri ve başarı durumları bir yapıt dağıtımını doğrulamayan daha eski kayıtları korur. Eski değişiklik yolu hem RPC'de hem de Console'da devre dışı bırakılmıştır; dağıtım veya önceki bir sürüme dönmek için sürüm/yığın iş akışını kullanın.

Aktarım gözlemleri, içe aktarılan yapılandırmalar dahil olmak üzere seçili proje ve yığını izler. Her satır düğümü, uygulamayı, son aşamayı ve tanılama iletisini gösterir. **Aktarım ayrıntıları**; işlem kimliğini, gözlem zamanını ve varsa sürüm kimliğini sunar. Eski veya kesintiye uğramış bir gözlem, tamamlanma durumunun bilinmediğini gösterir. Daha eski denetleyiciler, ayrı bir genişletilebilir listeye sahip olan ilişkilendirilmemiş gözlemler döndürebilir. Sayfa yalnızca geçerli kullanıcı için izin verilen görünümleri ister. CLI aynı gözlemleri `omnitron stack progress` üzerinden sunar.

### Uyarılar {#alerts}

Tüm çalışma alanlarındaki uyarıları görüntülemek için genel gezinme menüsünden **Uyarılar**'ı açın. Durum çubuğunda tetiklenen uyarı sayısı gösterildiğinde, doğrudan `/alerts#firing` adresindeki **Etkin Uyarılar** bölümüne gitmek için bu sayıyı seçin. Bu işlem bir proje çalışma alanından da çalışır. Durum çubuğu bağlantısı; uyarı özetini, etkin uyarıları ve kuralları okuma izni gerektirir.

Masaüstü ve ses bildirimleri, etkin uyarı okuma iznini kullanır. İlk başarılı okuma, halihazırda tetiklenmiş olanları kaydeder. **Ayarlar** bölümünde seçilen önem düzeyinde veya bunun üzerindeki sonraki uyarılar, arka plan sekmesi dahil herhangi bir sayfadan size bildirim gönderebilir. Erişimi iptal etmek veya oturumu kapatmak bekleyen okumaları siler. Yeni yetkilendirilen bir oturum, kendi etkin uyarı listesiyle başlar.

Etkin liste, önem düzeyi, mesajı ve tetiklenme zamanıyla birlikte en son tetiklenen 100 adede kadar uyarıyı gösterir. Onaylanan bir uyarı, çözülene kadar listede kalır. Bağlantıyı açmadan önce uyarılar temizlenirse bölüm, etkin uyarı olmadığını gösterir. Bir uyarıyı onaylamak ve kuralını düzenlemek ilgili izni gerektirir; kural güncellemeleri ve silme işlemleri iyimser bir `expectedRevision` değeri iletilerek gerçekleştirilir, böylece eşzamanlı düzenlemeler birbirinin üzerine sessizce yazmak yerine temiz bir şekilde başarısız olur.

Birleşik **Bildirimler** çekmecesi (Prism'in `NotificationCenter` bileşeni ile oluşturulmuştur), uyarı ve akış bildirimlerini tek bir akışta birleştirir ve `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` ve `daemon.inbox_changed` anlık olayı aracılığıyla sekmeler arasında hesap bazlı özel okundu bilgilerini senkronize eder. İnceleme iletişim kutuları Prism'in `ReviewDialog` bileşenini kullanır; böylece uzun envanterlerde kaydırma yaparken başlıklar ve onay eylemleri görünür kalır.

### Pipeline'lar {#pipelines}

Tanımları düzenlemek için **Pipeline'lar**'ı, kaydedilmiş bir çalıştırmanın adımlarını incelemek için **Çalıştırmalar**'ı açın. Seçili çalışma alanı tanımları mevcut hedeflerine, çalıştırmaları ise kabul sırasında kaydedilen hedeflere göre filtreler; çalıştırmaları doğrudan arayabilir ve her çalıştırmanın orijinal otomasyon adını hedef kapsamıyla birlikte inceleyebilirsiniz. Birden fazla yığında hedefleri olan bir tanım, eşleşen her çalışma alanında görünür. Yalnızca bir projeye sahip eski bir alındı, o proje için **Tüm yığınlar** altında görünür. Kesintiye uğramış bir çalıştırmadan hedefi kontrol etmek için **Uzak alındıları incele**'yi veya incelenen işi sürdürmek için **Kalan adımlara devam et**'i kullanabilirsiniz.

### İzler {#traces}

`/traces`, `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` ve `OmnitronTraces.getServiceMap` tarafından desteklenen sistem kapsamlı dağıtık iz görüntüleyicisidir. Bir günlük kaydının `traceId` değerinden gezinmek, gezinme bağlamını koruyarak eşleşen izleri tek bir sorguda doğrudan açar ve yükler. Hem liste hem de servis haritası RPC'leri, 15 saniyelik bir yoklama döngüsünde `Promise.allSettled` aracılığıyla paralel olarak çalışır (araç çubuğu düğmesi veya `R` ile manuel yenileme desteklenir), bu nedenle bir uç noktadaki hata diğer görünümü karartmadan bir uyarı gösterir.

Son iz listesini (`AdminDataTable` üzerinden sayfalanan en fazla 50 eşleşen iz) **Servis**, **İşlem** ve **Min. süre (ms)** ölçütlerine göre filtreleyin veya tüm filtreleri tek tıkla sıfırlayın. Bir iz satırını genişletmek, her bir span'in servisini, işlemini, göreli zaman çizelgesi çubuğunu, süresini ve `ok` / `error` durum etiketini gösteren **SpanWaterfall** hiyerarşisini açar. Listenin yanında yer alan **Servis Haritası**, kaynaktan hedefe çağrı sayılarını, ortalama gecikme süresini ve hata yüzdesini (hata oranı %5'i aştığında vurgulanır) tablolar.

### Düğümler {#nodes}

`/nodes` — filo düğüm envanteri. Düğüm başına sunulanlar:
- Durum, ana bilgisayar adı, son görülme zaman damgası.
- Çalışma süresi çubuğu (90 günlük yeşil/sarı/kırmızı segmentler — `getUptimeBar` tarafından desteklenir).
- Kaydedilen son sağlık kontrolü zamanı, daha yavaş olan geçmiş veri toplama işleminden bağımsız olarak düğüm durumuyla birlikte yenilenir. Kullanılamayan bir geçmiş okuması son kanıtı korur ve bir uyarı gösterir.
- SSH bağlantı testi.
- Düğüm bazlı eylemler: boşalt, kaldır, düzenle.
- Bir düğümün ana bilgisayarını, SSH portunu, kullanıcısını veya kimlik doğrulama yöntemini düzenlemek, girilen tüm SSH kimlik bilgisi taslaklarını temizler ve yeni hedef için listelenen bir anahtar veya parola açıkça seçilene kadar **Kaydet** düğmesini engeller; keşfedilen anahtarlar hiçbir zaman otomatik olarak seçilmez. Bir düğümü yeniden adlandırmak saklanan kimlik bilgilerini korur. Şifreli bir anahtarı değiştirmek için yeni bir parola ifadesi girilmesi veya saklanan parola ifadesini kaldırma seçeneğinin açıkça işaretlenmesi gerekir. Anahtar keşif erişiminin kaybedilmesi yalnızca anahtar ve parola ifadesi alanlarını temizler.
- **Tanıla**, küme katılımını, sağlıksız düğüm uygulamalarını (eski başarıları güncel gibi sunmak yerine bayatlamış hazırlık kontrollerinin süresini dolmuş olarak işaretleyerek) ve söz konusu arka uç tarafından duyurulan alıcı işlemlerini raporlar; sağlıksız düğüm filtreleri kapsamlı tanılamalar incelenirken odağı korur. Eski bir daemon'dan eksik olan katılım kanıtı bilinmiyor olarak gösterilir.

**Düğümler → Yönetilen arka uç güncellemeleri** bölümünde bir yönetici, derlemeyi ve sunucu sırasını seçer. **Denetleyici kataloğundan hazırla**, eşleşen mühürlü bir çalışma zamanını her sunucuya dağıtır. Hazırlık hemen bir bağlantı döndürür ve nitelik doğrulama ilerlemesini gösterir. **İncelenen planı uygula** seçeneğini seçmeden önce her sunucunun adayını, sahibini ve geri alma hedefini gözden geçirin. İzleyiciler, neyin tamamlandığını ve yürütmenin nerede durduğunu görmek için alındıyı yeniden açabilir. Yapıt hazırlama, CLI komutları ve kurtarma için [filo devri](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) belgesine bakın.

### Yedeklemeler {#backups}

Değişiklik çalıştırmadan yedekleme kapsamını, arşiv kayıtlarını ve işlem aldılarını incelemek için **Altyapı → Yedeklemeler** (`/backups`, sistem kapsamı) bölümünü açın. Sayfa; `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` veya `OmnitronBackups.listOperations` izinlerinden en az birini gerektirir. Her sekme açılışta manuel bir **Yenile** düğmesiyle bağımsız olarak yüklenir ve bir okuma başarısız olursa önceki satırları gizler:

- **Kapsam** (`getBackupStatus`): kabul duraklatma veya onaylanmamış işlem uyarıları, yapılandırılmış zamanlamalar (sonraki çalıştırma, son geçiş sonucu, başarısızlıklar, atlanan ve hariç tutulan sayılar), zamanlanmış hariç tutmalar ve yığın bazlı kapsam.
- **Arşivler** (`listBackups`): kaynak, veritabanı, bucket veya arşiv kimliğine göre aranabilir, UTC tarihi ve boyutu içeren tablo; eski kaydedilmemiş kaynakları ve nesne gövdesi kapsamını açıkça belirtir.
- **İşlemler** (`listOperations`): işlem kimlikleri ve `Reviewed · outcome still unknown` durumları dahil olmak üzere bekleyen ve incelenen yedekleme/geri yükleme alındıları.

Görüntülenen arşiv kayıtları ve zamanlama adları denetleyici dizininden gelir; hedef erişilebilirliğini doğrulamaz veya geri yükleme hazırlığını kanıtlamaz. Değişiklikler ve operasyonel kurtarma için [`omnitron backup`](./cli.md#backups) komutunu kullanın.

### Projeler {#projects}

`/projects`, sekme görünür olduğu sürece 15 saniyede bir yenilenen ve üst çubuktaki çalışma alanı değiştiricisiyle yansıtılan sistem kapsamlı proje kayıt defteridir. Kayıtlı projeleri ada veya yola göre arayın; her kart projenin görünen adını ve kayıt tanımlayıcısını, etkin ve toplam kayıtlı yığın sayılarını (birincil ve içe aktarılan yapılandırma kaynaklarını ayırarak), mutlak dizin yolunu, etkinleştirilmiş yığınları ve kayıt yaşını gösterir; kartı seçmek o projenin çalışma alanını açar. Kayıt düzenlemeleri, proje meta verileri eşzamanlı olarak değiştiğinde bayat incelemelere karşı koruma sağlar.

Kullanılabilir eylemler `OmnitronProject` izinlerini izler:

- **Proje oluştur** (`reviewProjectCreation` ve `createProject`) — incelenmiş bir başlangıç projesinin iskeletini oluşturur.
- **Mevcut projeyi ekle** (`addProject`) — bir Omnitron yapılandırması içeren mevcut bir depo dizinini kaydeder (`omnitron init --existing --check` ile önizledikten sonra).
- **Yığınları içe aktar** (`importConfiguration`) — alt dizin yığın yapılandırmalarını seçili projeye ekler.
- **Proje ayarları** (`updateProject`) — kayıtlı depo yolunu günceller ve ekli yığın yapılandırmalarını listeler.
- **Projeyi kaldır** (`removeProject`) — diskteki hiçbir dosyayı silmeden projenin kaydını kaldırır. `runningStacks > 0` olduğu sürece, söz konusu projedeki çalışan tüm yığınlar durdurulana kadar kaldırma işlemi devre dışı kalır.

### Sistem {#system}

Bir daemon çalıştıran ana bilgisayarı incelemek için `/system` adresini açın. **Ana Bilgisayar**, rolünüz uzak okumalara izin verdiğinde bağlı daemon'ı veya kayıtlı bir mesh düğümünü seçer. Seçili düğüm ve ayrıntı sekmesi URL'de yer alır. Her okuma, raporlayan ana bilgisayarı, toplama zamanını ve süresini belirtir. **Canlı**, sekme görünür olduğu sürece beş saniyede bir yoklama yapar. Değerleri karşılaştırmak için duraklatın veya tek bir gözlem için **Sistem anlık görüntüsünü yenile**'yi kullanın.

Omnitron 0.4.15'te, seçili ana bilgisayar bir arıza bildirdiğinde **Depolamayı incele** donanım okumalarını açar. **Depolama** sekmesinde, donanım durumu ve dosya sistemi kapasitesi bağımsız olarak görünür kalır. Bir dosya sisteminde bol miktarda boş alan olsa bile kaç yansı üyesinin senkronize durumda olduğunu görebilirsiniz. Bkz. [Bozulmuş bir yansıyı tanılama](diagnostics.md#host-storage-health).

Denetleyici, kimliği doğrulanmış mesh üzerinden seçili düğümden kendi anlık görüntüsünü ister. Her iki ucun da bu okumayı desteklemesi gerekir. Eski bir düğüm mesh kimlik bilgisini reddederse, sayfa düğümü ve kontrol edilecek izni belirtir. Bir izleyici bir düğüm seçebilir. Düğüm kimlik bilgisi yalnızca kendi ana bilgisayarı için yanıt verebilir.

CPU yükü, ayrılmış bellek, en dolu bağlama noktası ve ağ aktarım hızı kompakt bir özeti paylaşır. **Genel Bakış**; ana bilgisayar ve daemon çalışma süresini, işlem belleğini, raporlanan derlemeyi ve genişletilebilir çekirdek bazlı yükü içerir. **Depolama**, raporlanan tüm bağlama noktalarını kullanılabilir baytlarıyla birlikte kullanım oranına göre listeler. **Ağ**, raporlanan harici arayüzleri her iki IP ailesi ve bağlantı hızıyla birlikte listeler. Güncellenmiş eşlerde hız, örnekler kullanılabilir hale geldiğinde etkin harici arayüzleri toplar. Eski eşler orijinal ağ örnekleme kapsamını raporlar.

Kısmi bir anlık görüntü, eksik her toplayıcıyı ve nedenini adlandırır. Kullanılamayan bir eş, bir uyarıyla birlikte kendi son gözlemini korur. Ana bilgisayar değiştirmek önceki okumayı temizler. 15 saniyeden eski bir anlık görüntü bayat olarak işaretlenir. 15 saniyeden fazla ileride olan uzak bir saat ayrı olarak raporlanır. CLI ve ajanlar aynı anlık görüntüyü `omnitron --json system --node <id>` komutuyla alabilir.

### Pano Oluşturucu {#dashboard-builder}

`/dashboard-builder` sayfasını açın, bir pano seçin ve ardından **Edit layout** seçeneğini belirleyin. **Add panel**, uygulama sayılarını ve kaynak toplamlarını, saklanan CPU veya bellek geçmişini, hataları ve yeniden başlatmaları, denetleyici çalışma zamanını ya da tetiklenen uyarıları seçmenizi sağlar. Başlığı, genişliği ve isteğe bağlı tam uygulama adını ayarlayın. Bir uygulama paneli, seçili proje ve yığını takip eder. Denetleyici panelleri kapsamlarını açıkça belirtir.

Bir paneli düzenlemek, öne veya arkaya taşımak (eşzamanlı düzen değişikliklerine karşı çakışma korumalı doğrudan klavye taşımaları dahil) ya da kaldırmak için panelin seçeneklerini kullanın. Bu işlemler klavyeden çalışır. Kartlar dar ekranlarda tek sütuna göre yeniden düzenlenir. Bir grafiğin **Data** eylemi, grafiğin arkasındaki tam gözlemleri açar. Geçmişe dönük grafikler, orijinal zaman damgalarıyla saklanan örnekleri kullanır. Eksik örnekler boşluk bırakır. Kullanılamayan bir kaynak veya eksik izin, ilgili panelde görüntülenir. Başarısız bir uyarı isteği sıfır sayısına dönüşemez.

**Live** duraklatılmışken başka bir veri kaynağı veya geçmiş penceresi seçmek bunu bir kez okur. **Refresh** başka bir gözlem ister.

**Dashboard options → Settings** adı, yenileme aralığını ve geçmiş penceresini değiştirir. **New dashboard** boş bir pano başlatır. **Duplicate** bağımsız bir düzen oluşturur. **Export layout** ve **Import layout**, tarayıcılar arasında sürümlenmiş JSON aktarır. İçe aktarma işlemleri düzeni doğrular ve ayrı bir pano oluşturur. Düzen değişiklikleri bu tarayıcıda kaydedilir. Depolama yazmayı reddederse kapatmadan önce oturum düzenini dışa aktarın. Belge, panel tanımlarını ve filtreleri içerir. Ölçümler ve izinler alıcı Console'dan gelir.

### Ayarlar {#settings}

`/settings`, oturum açmış hesap ve tarayıcıya özel uyarı tercihleri için dört Prism sekmesi kullanır:

- **General** — mevcut hesap profilini (kullanıcı adı, görünen ad, rol, kullanıcı kimliği) **Backend runtime** kartının (`BackendRuntimeCard`) yanında görüntüler.
- **Security** — `OmnitronAuth.changePassword` çağrılmadan önce istemci tarafında `consolePasswordError` ile doğrulanan self-servis parola değişikliği.
- **Sessions** — `OmnitronAuth.getActiveSessions` üzerinden etkin oturumları listeler, `current` oturumu işaretler, mevcut olmayan tekil oturumları `OmnitronAuth.signOut` aracılığıyla iptal eder ve birden fazla başka oturum etkinken **Revoke All Others** seçeneğini sunar.
- **Notifications** — masaüstü bildirimleri (etkinleştirildiğinde tarayıcıdan `Notification` izni ister), sesli uyarılar ve minimum önem eşiği (`ALERT_SEVERITIES`: `info`, `warning`, `critical`) için tarayıcıya özel (`localStorage`) anahtarlar.

Tema seçimi (**Light**, **Dark**, **Use system theme**) ayrı bir Ayarlar sekmesi yerine üst bilgideki **Account** menüsünde yer alır.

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

Erişim belirteci, `sessionStorage` içinde `omnitron_token` anahtarı altında tutulur (Prism'in `SessionTokenStorage` bileşeni aracılığıyla). Çıkış yapıldığında bu anahtar temizlenir ve `OmnitronAuth.signOut({ sessionId })` çağrılır. `signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` yöntemleri anonim aktarım erişimi tanımlar. Oturum kimlikleri taşıyıcı (bearer) kimlik bilgisi olarak kalır; kimliği doğrulanmış oturum kapatma işlemi ayrıca sahiplik kontrolü de yapar.

## Kullanıcı arayüzünde RBAC {#rbac-in-the-ui}

Web uygulaması, daemon'ın üç insan rolünü (`viewer`, `operator`, `admin`) `OmnitronAccess.describe()` üzerinden kullanır. Yanıt, etkin RPC dekoratörlerinden ve yetkilendirme kurallarından oluşturulur. Tarayıcıda bağımsız olarak tutulan ayrı bir rol matrisi yoktur.

| Yüzey | Davranış |
| --- | --- |
| Gezinme ve korumalı sayfalar | Yalnızca destekleyici okuma yöntemi izni verildiğinde gösterilir (`/audit` hem `OmnitronAudit.available` hem de `OmnitronAudit.list` gerektirir; proje `/pipelines` sayfası `OmnitronPipelines.listWorkspace` gerektirir; `/backups` herhangi bir `OmnitronBackups` okuma izni gerektirir) |
| Değişiklik denetimleri ve iletişim kutuları | İlgili RPC yeteneği bulunmadığında gizlenir |
| Access | Mevcut hesabın yöntem izinlerini gösterir; yönetici hesap denetimleri kendi izinlerini gerektirir |
| SSH çalışma alanı | Yalnızca yönetici içindir; her işlemde canlı oturum ve sahiplik denetimleri yapılır |
| Ayarlar | Mevcut hesap/oturum tercihleri ve parola değişiklikleri |

`useAccess()` ve `Can`, tipli `service.method` yeteneklerini tüketir; `AccessBoundary` ise Prism'in yalnızca koruma (guard) amaçlı kimlik doğrulama girişini kullanır. Eksik veya başarısız doğrulama hiçbir yetki vermez. Daemon her isteği bağımsız olarak zorunlu kılar. Sınırlar ve genişletme noktaları için [Konsol erişimi](./access.md) belgesine bakın.

## Gerçek zamanlı olay akışı {#real-time-event-flow}

Web uygulaması, canlı güncellemeler için `OmnitronEvents` kullanır:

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

Console, tek bir Netron API'si için iki aktarım katmanı kullanır. `OmnitronLogs.queryLogs` ve `OmnitronNodes.getKernelRollout` gibi tipli çağrılar `/netron/` altındaki HTTP aktarımını kullanır. Anlık gönderilen (push) olaylar `/ws` adresindeki WebSocket aktarımını kullanır. Tarayıcı, Netron eşinin kimliğini doğrular ve `OmnitronEvents` üzerinden abone olur.

Web uygulaması, paylaşılan gerçek zamanlı depoyu besleyen tek bir `DaemonWsClient` (`src/netron/ws-client.ts`) üzerinden abone olur. Durum çubuğu; Access, Files veya Terminal sayfalarına doğrudan girişler dahil olmak üzere kimliği doğrulanmış Console boyunca bir abonelik tutar. Sayfa abonelikleri aynı bağlantıyı paylaşır; bir sayfadan ayrılmak durum çubuğunun bağlantısını kesmez.

**Live**, hem kimlik doğrulamanın hem de olay aboneliğinin başarılı olduğu anlamına gelir. **Polling**, anlık gönderimin kullanılamadığı ve güncellemelerin sınırlı yoklama (polling) ile sağlandığı anlamına gelir. Son tüketicinin bırakılması bağlantı durumunu hemen sıfırlar; önceden bağlanmış bir sayfa geride bayat bir Live göstergesi bırakamaz. Oturum kapatma ve iptal edilen oturumlar aboneliklerini sonlandırır. Bu kurallar tüm yetkili roller için geçerlidir.

## Derleme / çalıştırma modları {#build--run-modes}

### Geliştirme modu {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC istemcisi göreli bir `baseUrl` kullanır; bu nedenle Vite geliştirme sunucusu onun için daemon'a vekillik (proxy) yapar (`vite.config.ts` dosyasına bakın): `/netron/*` → `http://localhost:9801` (daemon HTTP) ve `/ws` → daemon'ın `:9802` üzerindeki Netron WebSocket aktarımı. Daemon halihazırda çalışıyor olmalıdır (`omnitron up`).

Geliştirme sunucusu kasıtlı olarak `9800`–`9803` aralığının dışında, `9810` portunda çalışır. Eskiden daemon'ın WebSocket portu olan `9802`'yi istiyordu; bu yüzden iletişim kurmak için var olduğu daemon çalışırken başlatılamıyordu ve kendi `/ws` vekil sunucusu doğrudan kendisine yönleniyordu. Üretim derlemesinde kullandığınız hesapla oturum açın — `001_initial_schema` geçişi (migration) ilk daemon başlangıcında parolası `admin` olan tek bir `admin` kullanıcısı oluşturur ve dış erişime açılmadan önce parola Settings → Security üzerinden değiştirilmelidir. Bu başlangıç parolası kullanımda kaldığı sürece Console başlatma işlemi loopback adresine geri düşer. Bir master, kimlik bilgisi denetimi başlangıç parolasının artık kabul edilmediğini doğrulayana kadar herkese açık TCP/HTTP/WebSocket kaydını reddeder; kullanılamayan bir denetim de yayınlamayı reddeder.

### Üretim derlemesi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Derlenen paket `webapp/dist/` dizinine çıkar. Doğrudan daemon tarafından **sunulmaz** — `omnitron webapp start`, `dist/` dizinini bağlayan, bunu `:9800` portunda sunan ve `/netron/*` yolunu daemon'ın HTTP dinleyicisine (`:9801`), `/ws` yolunu ise WebSocket aktarımına (`:9802`) ters vekillik (reverse-proxy) yapan bir `omnitron-nginx` konteyneri başlatır.

Çalışan bir nginx konteyneri bu dizini doğrudan okuyabilir. Console trafik sunarken doğrulama yapmak için Omni depo kökünden [yalıtılmış derlemeyi](#publishing-console-updates) kullanın. Çıktı dizini yeni olmalıdır.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Bir değişiklik RPC hizmetleri eklediğinde arka ucu ve ön ucu birlikte etkinleştirin. `OmnitronAccess` ve `OmnitronTerminal` master başlangıcı sırasında kaydedilir; tarayıcı varlıklarını kopyalamak bunları etkinleştiremez. Daemon yeniden başlatmasını denetlenen iş yüklerine göre planlayın, yeni hizmetleri CLI üzerinden doğrulayın ve ardından sunulan varlıkları değiştirin. Önceki ön ucu geri alma (rollback) için hazır tutun.

Yeniden başlatmadan önce yalnızca toplam çevrimiçi sayısını değil, her uygulamanın durumunu ve alt süreç (child-process) durumunu kaydedin. Yerel çalıştırılabilir dosyaların hâlâ mevcut olduğunu, kurulu bağımlılık grafiğinin hedeflenen Titan örneğini çözümlediğini ve değişmez çalışma zamanı denetimlerinin geçtiğini doğrulayın. Uzun süredir çalışan süreçler, diskteki bağımlılıkları yeni bir başlangıçla uyumsuz hale geldikten sonra bile sağlıklı kalmaya devam edebilir.

Önceki arka ucu, ön ucu, yapılandırmayı, tutarlı veritabanı anlık görüntüsünü, kilit dosyalarını (lockfile) ve gerçek bağımlılık artifaktlarını koruyun. Tek başına bir kaynak revizyonu veya karma (hash) manifestosu, arşivlenmemiş ve geliştirmeye bağlı bir çalışma zamanını yeniden oluşturamaz. Yeni bağımlılıkları kabul etmek için bir deneyin eski bütünlük karmasını değiştirmeyin; bunun yerine ayrı bir devam kaydı oluşturun ve önceki sonuçlarını saklayın.

Etkinleştirmeden sonra `omnitron access show` ile geçerli izinleri doğrulayın, önceden çalışan her süreci temel durumla karşılaştırın ve süreç durumuna ek olarak uygulama sağlığını da kontrol edin. `admin`, `operator` ve `viewer` görünümlerini, oturum iptalini ve bağımsız olarak doğrulanmış bir SSH bağlantısını test edin. Güven değişikliklerinin ve terminal yaşam döngüsü olaylarının Denetim (Audit) kayıtlarında göründüğünü doğrulayın. Doğrulamadan sonra geçici test hesaplarını kaldırın ve test kabuklarını kapatın.

### Web uygulamasını açma {#open-the-webapp}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | Paketi derler (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Statik dosyaları + ağ geçidini sunan `omnitron-nginx` konteynerini başlatır (`-f`/`--force` yeniden oluşturur) |
| `omnitron webapp stop` | nginx konteynerini durdurur ve kaldırır |
| `omnitron webapp status` | Konsol konteynerinin çalışıp çalışmadığını / sağlıklı olup olmadığını bildirir |
| `omnitron webapp open` | Çalışan web uygulamasını sistem tarayıcısında açar (durmuşsa önce başlatır) |

Tüm Console yaşam döngüsü komutları, ilerleme metni olmadan tek bir yapılandırılmış sonuç döndüren `--json` seçeneğini destekler. Başarılı bir başlatmanın ardından gelen başarısız bir takip adımı, Console'un tekrar durdurulduğunu ima etmek yerine `outcome: "applied"` olarak bildirilir. Gözlemlenen konteyner durumunu incelemek için `omnitron --json webapp status` kullanın; bkz. [CLI çıktısı ve yaşam döngüsü sonuçları](./cli.md#webapp-console-ui).


## Proje değiştirici {#project-switcher}

Üst bilgi, geçerli URL tarafından belirtilen çalışma alanını gösterir. Bir projeyi yeniden ziyaret etmek için çalışma alanı menüsünü kullanın. Başka bir projeye giden bir bağlantıyı açmak, yeni bir sekmede bile sizi kaynağın sahibine götürür. Tarayıcıda Geri düğmesi, önceki adrese ve o adresin yığın filtresine geri döner.

## Boş ve kullanılamayan veriler {#empty--error-states}

Sıfır kayıtla tamamlanan bir envanter boş durum (empty state) gösterir. İlk okuma hatası, kendi hatasını ve yeniden deneme eylemini görüntüler. Önceki bir başarının ardından yenileme başarısız olduğunda, son gözlemi koruyan sayfalar bunu bayat (stale) olarak etiketler. Erişim reddi, etkilenen görünümdeki korumalı okumaları temizler. Önceki görünümden geç gelen bir yanıt onu yeniden dolduramaz. Yeniden denemeden önce geçerli çalışma alanını ve izni kontrol edin.

## Performans özellikleri {#performance-characteristics}

- **Kod bölme (Code-splitting)** — her sayfa `React.lazy` ile yüklenir.
- **HMR** — Vite + SWC; geliştirmede anlıktır.
- **Yoklama + anlık gönderim (Polling + push)** — sayfalar belirli aralıklarla daemon'ı yoklar ve paylaşılan `zustand` gerçek zamanlı deposu anlık gelen olayları uygular; TanStack/React Query önbellek katmanı yoktur.
- `OmnitronEvents` aboneleri için **WebSocket** — sekme başına bir `DaemonWsClient` soketi.

## Yeni bir sayfa ekleme {#adding-a-new-page}

1. Sayfayı `src/pages/` altına yerleştirin ve tembel (lazy) rotasını `src/routes/index.tsx` içine kaydedin.
2. Sayfanın sistem veya proje kapsamını, gerekli RPC izinlerini ve yığın filtresi desteğini `src/routes/navigation.tsx` içinde bildirin. Kenar çubuğu, komut paleti ve rota koruması aynı tanımı okur. Kaynaklara giden bağlantılar için paylaşılan çalışma alanı URL oluşturucusunu kullanın.
3. `src/netron/client.ts` içindeki tipli Netron hizmeti üzerinden okuma yapın. Proje verileri için paylaşılan envanteri, bağımsız olarak yenilenen okumalar için `usePolledResource` kancasını yeniden kullanın.
4. Doğrudan girişi, çalışma alanı değişikliklerini ve sayfayı kullanabilen en az ayrıcalıklı rolü test edin.

## Anti-pattern'ler {#anti-patterns}

- **Gizli bilgileri `localStorage` içinde saklamak.** Yalnızca kimlik doğrulama belirtecini kullanın; gerçek gizli bilgiler için doğru yer daemon'ın `OmnitronSecrets` hizmetidir.
- **Abone olmak yerine yoklama yapmak.** `OmnitronEvents` değişikliği zaten yayımlıyorsa onu kullanın — bu, daemon'ı birçok RPC gidiş-dönüşünden kurtarır.
- **`AuthGuard` korumasını atlamak.** Her korumalı rota `<AuthGuard>` sarmalayıcısının altında yer almalıdır; sayfa başına özel (ad-hoc) kimlik doğrulama kontrolleri zamanla tutarsızlaşır.
- **Daemon'ı doğrudan `fetch` ile çağırmak.** `src/netron/client.ts` içindeki tipli hizmet vekillerini (proxy) kullanın — bunlar taşıyıcı belirteci taşır ve size daemon DTO'larından uçtan uca tipler sağlar.

## SSH ve rol yönetimi {#ssh-and-role-administration}

[SSH çalışma alanı](./terminal.md); Xec aracılığıyla bağımsız terminal sekmeleri, bölünmüş görünüm, arama, yapıştırma incelemesi ve paylaşılan bir CLI/arka uç yaşam döngüsü sağlar. Tembel yükleme (lazy loading) ile yüklenir ve ilk kullanımdan sonra sayfalar arası gezinmelerde bağlı (mounted) kalır.

[Erişim](./access.md) bölümü, çalışan daemon'ın ilkesini her insan rolüne gösterir. Yöneticiler hesap oluşturabilir, rolleri değiştirebilir ve oturumları sonlandırabilir. Hesap değişiklikleri ve bunların denetim satırları birlikte işlenir (commit edilir); hesap dizini sorguları hiçbir zaman parola karma değerlerini (hash) veya ikinci faktör gizli anahtarlarını döndürmez.

## Kompakt gezinme ve kaydırma {#compact-navigation-and-scrolling}

Console sayfaları konum ve gezinme için tek bir içerik haritası (breadcrumb) izi kullanır. Gizli bir birinci düzey başlık ve tarayıcı sekmesi başlığı, erişilebilirlik için sayfa adını korur. Üst içerik haritası öğeleri istemci tarafı yönlendirme (client-side routing) kullanır; böylece bölümler arasında gezinirken bağlı çalışma alanları ve bunların SSH oturumları korunur. Sayfa eylemleri izin yanında kalır; içerik başlıkları ise kartları ve alt bölümleri tanımlamaya devam eder.

Etkin kenar çubuğu öğesi, açık kaynağın sahibi olan bölümü tanımlar. Üst içerik haritaları, operatörün okuyabileceği envanterlere bağlantı verir. Tarayıcının Geri düğmesi, yönlendiren sayfayı özgün çalışma alanı ve filtresiyle geri yükler.

Uygulama kabuğu kullanılabilir görünüm alanını (viewport) kaplar. Başlık, gezinme ve durum çubuğu pencere içinde sabit kalırken, normal sayfalar ana bölgede kaydırılır. SSH bölmeleri ve topoloji tuvali kendi iç kaydırmasına sahiptir. Durum çubuğu, bağlantı ve uygulama sağlığını korurken dar ekranlarda ikincil ayrıntıları kademeli olarak gizler. Terminal arka planı, metin, imleç ve seçim renkleri Prism tema belirteçleri (tokens) tarafından sağlanır.


### İşlemler için geri bildirim {#feedback-for-operations}

Kullanıcı tarafından tetiklenen işler, eylemin gerçekleştiği noktada anında yanıt verir. Console'un paylaşılan
`OperationStatus` bileşeni işlem adını, ilgili bağlamı ve geçen bekleme
süresini gösterir; MUI yükleme düğmeleri tekrarlanan gönderimleri önler. On saniyenin ardından
durum göstergesi, hâlâ onay beklendiğini açıkça belirtir. Bunlar ilerleme tahminleri değil, bekleme
göstergeleridir. Ekran okuyucular her saniye sesli bir güncelleme almadan işlem durumunu
öğrenir; azaltılmış hareket (reduced-motion) tercihlerine saygı duyulur.

SSH bağlantısı/kapatma, dosya açma ve kaydetme, aktarım denetimleri, hesap ve
rol değişiklikleri, yığın (stack) içe aktarmaları, topoloji okumaları/planları/değişiklikleri, otomasyon tanımı
kayıtları, sürüm temizleme ve manuel düğüm yenileme işlemleri bu geri bildirimi kullanır. Hatalar,
işlemin istendiği iletişim kutusunda veya çalışma alanında kalır. Mutasyonlar otomatik olarak
yeniden denenmez. Bir istek zaman aşımı, uzak işlemin başarısız olduğunun veya
iptal edildiğinin kanıtı olarak açıklanmamalıdır.

Arka plan yenilemesi sırasında geçerli yetkili görünüm son başarılı okumayı
koruyabilir. Açıkça tetiklenen bir yenileme kendi bekleme durumunu gösterir. Aktarımlar
daemon'dan gelen bayt/dosya ilerlemesini korur; yayınlanmayı bekleyen bir yükleme,
yalnızca tüm baytlar iletildiği için tamamlanmış sayılmaz.

Her yeni eylem için tasarım sözleşmesi aynıdır: anında bildirim,
doğruyu yansıtan bir bekleme durumu, onaylanmış bir sonuç veya eyleme dönüştürülebilir bir hata ve istendiğinde
ayrıntılar. Birincil geri bildirimi başlatan denetimin yanında tutun; yinelenen başlık
şeritlerinden ve iletişim kutularından kaçının. Bilinmeyen tamamlanma durumu ayrı bir durumdur; hiçbir zaman başarı veya
uydurulmuş bir yüzde değildir. Klavye odağı ve erişilebilir durum duyuruları,
ek bir etkileşim modu değil, eylemin bir parçasıdır.

CLI ve ajanlar, Console ile aynı sonuç kategorilerini ve tanılama kimliklerini
almalıdır. HTTP RPC'de kararlı sayısal hatalar; reddedilen erişimi (403), kaybedilen
kimliği (401), çakışmaları (409) ve kullanılamayan yetkiyi (503) ayırt eder. Ne bir döndürücü (spinner)
ne de İngilizce bir hata dizesi otomasyon sözleşmesi değildir.

### Genişletilmiş bir günlük olayını okuma {#reading-an-expanded-log-event}

Genişletilmiş bir olay, seçili satırı tek bir yüzeyde sürdürür; dar bir düzey
vurgusuna ve ince ayırıcılarla ayrılmış hizalı bağlama sahiptir. Çok satırlı iletiler
satır sonlarını korur ve uzun belirteçler görünüm alanı içinde kaydırılarak alt satıra geçer. Dar pencerelerde
ileti, zaman, uygulama ve düzey alanlarının altına taşınır ve meta veri alanları alt alta dizilir.

Satır üzerinde **Enter** veya **Space** tuşuna basmak olayı genişletir. **Escape** tuşu olayı daraltır ve
odağı açma/kapama denetimine geri döndürür. Uygulama alanları, olay ve yakalama zamanları,
kaynak akışı, iz (trace) ve etiketler bir JSON kartı açmaya gerek kalmadan okunabilir kalır.
**Raw event**, yakalama sırası ve alındı meta verileri dahil olmak üzere eksiksiz özgün kaydı
gösterir. **Copy JSON** bu kaydı kopyalar ve pano hatası durumunda seçilebilir metin
alternatifiyle durumu bildirir.

### Tablolar, filtreler ve katmanlar {#tables-filters-and-overlays}

Paylaşılan Prism `Table` ve `AdminDataTable` bileşenleri, yatay kaydırmayı
`TableViewport` içinde tutar. Klavye ile kaydırmak için adlandırılmış bir tablo bölgesine odaklanın; `onRowClick`
özelliğine sahip satırlar da iç içe geçmiş bağlantıları veya düğmeleri engellemeden Enter ve Space tuşlarını kabul eder. Sayfalama, kaydırılan satırların dışında kalır ve kapsayıcısı
daraldığında yeniden düzenlenir. `maxHeight` sayfalamayı değil, satırları sınırlar. Console,
geniş operasyonel tabloların sütunlarını pencereye sıkıştırmak yerine okunabilir bir minimum genişlik verir.

Denetim (Audit), projeler genelindeki kontrol düzlemi eylemlerinin yalnızca yöneticilere açık bir geçmişidir;
çalışma alanı seçicisi bunu daraltmaz. Kaynak, eylem ve aktör filtreleri
açıktır. Her satır kompakt bir zaman damgası, eylem, sonuç ve aktör gösterir.
Tam zamanı, kaynağı, kökeni ve yapılandırılmış ayrıntıları uygulama günlükleriyle aynı alan oluşturucu üzerinden okumak için satırı tıklayarak, Enter veya Space ile
genişletin. Escape ayrıntıları daraltır. Uzun tanımlayıcılar satır içinde alt satıra geçer.

Aktör rozetleri; **Local client** (özel Unix soketi üzerinden kabul edilen `omnitron-local`,
CLI veya MCP), **System** (daemon'ın
kendi eylemi), **Service** (başka bir kontrol düzlemi sorumlusu) ve **User** (bir Console
hesabı) arasındaki ayrımı korur. Depolanan tam kimlik ayrıntılarda erişilebilir kalır; bir rozet
kullanıcı adı uydurmaz veya farklı sorumluları birleştirmez.

**Load older** görünür sayfayı dondurur ve son girdinin kimliğini izler.
Sunucu, zaman damgası eşitliklerini kimliğe göre sıralar ve zaman damgalarını PostgreSQL içinde karşılaştırır;
böylece JavaScript'in daha düşük zaman damgası duyarlılığı kayıtları atlayamaz. **Resume** veya
**Refresh** en yeni sayfaya döndürür. Silinmiş bir imleç yenileme gerektirir;
kullanılamayan bir geçmiş, boş ve sağlıklı bir iz olarak gösterilmez. Yapılandırılmış
ayrıntılar sınırlandırılmıştır ve kimlik bilgileri, eski kayıtlardaki iç içe geçmiş diziler dahil olmak üzere hem yazma hem de okuma sırasında
sansürlenir. Geçmişteki `[object]` yer tutucuları,
hiç depolanmamış bilgileri kurtaramaz.

Erişim bölümü; kompakt bir hesap-eylem menüsü, daraltılabilir bir rol referansı ve
eşleşme olmadığında açık bir durum gösteren temizlenebilir bir izin araması kullanır. İzinler daemon'dan gelmeye devam eder;
görsel yeniden düzenleme ilkeyi değiştirmez.

Formlar ve menüler, Prism'in MUI geçersiz kılmalarını devralır. İletişim kutuları `100dvh` kullanarak küçük görünüm alanlarını doldurur;
eylem düğmeleri erişilebilir kalırken içerikleri kaydırılır. Uzun menü
etiketleri alt satıra geçer, form çiftleri küçük pencerelerde alt alta dizilir ve ikincil hesap eylemleri
kapatıldığında klavye odağını tetikleyicisine geri döndürür. Bir işlemi gözden geçirmek için onay iletişim kutusunu açın;
yalnızca bir menü veya form açmak işlemi yürütmez.

Çalışma alanı seçimi; satır eylemleri, Select denetimleri ve bağlam menüleriyle aynı MUI menüsünü ve Prism boşluk düzenini kullanır. Menü grupları simetrik ayırıcı boşluklarına sahiptir
ve menü, görünüm alanı içinde tek bir klavye bölgesi olarak kaydırılır. Ok tuşları
öğeler arasında gezinir; Home/End tuşları uçlara ulaşır. **Add project** mevcut
kayıt formunu açar ve yalnızca `OmnitronProject.addProject` ile sunulur; formun açılması
hiçbir şey kaydetmez.

Tüm Console testlerini `pnpm --dir apps/omnitron/webapp test` komutuyla çalıştırın. Bu komut,
gerçek topoloji düğümü bağlantı noktaları da dahil olmak üzere paket paketiyle aynı takma adları kullanarak hem `test/webapp` hem de yan yana yerleşik `webapp/src` testlerini
içerir.

Console, Prism'den gelen paylaşılan `omnitronTheme` temasını `PrismProvider`'a iletir. Tema; açık ve koyu yüzeyleri, bileşen geometrisini ve etkileşim durumlarını sağlar.

## Otomasyon çalışma alanı {#automation-workspace}

Yöneticiler görev bağımlılıklarını düzenlemek, yürütme hedeflerini seçmek ve bir çalıştırmayı başlatmadan önce tam tanımı gözden geçirmek için **Pipelines**'ı kullanır. Adımlarını ve çıktısını incelemek için kaydedilmiş bir çalıştırmayı açın. [Ardışık düzen yürütme ve kurtarma](./automation.md)

**Flows**; kaynakları, kararları ve çıktıları birbirine bağlar. Bir yönetici, seçilen çalışma alanında grafiği etkinleştirmeden önce örnek bir olayı test edebilir ve önerilen bir etkiyi inceleyebilir. [Bir olay akışı oluşturun](./flows.md)

**Agent Studio**, yerel abonelik bağlayıcıları aracılığıyla bir operatörü bir ekibe bağlar. Sistem çalışma alanında bir görüşme, proje başlangıcı önerebilir. Bir proje çalışma alanında konuşma o projeye aittir ve tek bir yığınla sınırlandırılabilir. Operatör öneriyi inceler. Dosya oluşturma ve dağıtım işlemleri, ilgili hizmetlerinin izinlerini ve inceleme sürecini kullanır. [Agent Studio'yu deneyin](./studio.md#try-agent-studio)

## İzleme yapılandırması {#watch-configuration}

İzlemeyi yeniden etkinleştirmek, kayıtlı bir projeden seçilen yapılandırma da dahil olmak üzere daemon'ın son kabul edilen önyükleme veya yeniden yükleme yapılandırmasını kullanır. Çağıranın çalışma dizininden ilgisiz bir yapılandırmayı yeniden keşfetmez. Kayıtlı uygulamalar için derleme izleyicileri, klasik dosya izleyicileriyle aynı izleme durumunda görünür.

Tanım okumaları, ilk derlemeler ve izleme yeniden derlemeleri; derleyici kaynak etiketlerini
ve tanılamaları kaynak girdisine göre çözümler. Denetleyici sürecinin çalışma dizinine
bağlı değildirler. Çalışma alanı paket kaynağı aynı çözümleme ilkesi altında derlenir;
yüklü paketler çalışma zamanı bağımlılık kimliklerini korur.


## Dosya çalışma alanı {#file-workspace}

[Dosyalar](./files.md); iki bağımsız, sekmeli düğüm konumu, sürüm denetimli metin düzenleme ve düğümler arası dayanıklı kopyalama sağlar. Prism sekmeleri ve tablo görünüm alanları Console kabuğunu paylaşır; CodeMirror yalnızca bir belge açıldığında yüklenir. Dar pencereler her iki paneli de bir A/B anahtarının arkasında tutar. Varsayılan dışa aktarma `/`'dır ve yönetici yetkilendirmesi ile daemon işletim sistemi hesabı tarafından sınırlandırılır; düğüm yapılandırması kökleri kısıtlayabilir, salt okunur yapabilir veya erişimi devre dışı bırakabilir. Tek bir dizin seçildiğinde, seçilen düğümlerde biçimleri yoklanan açık arşiv dosyası ve paketle-ve-geri-yükle modları sunulur. Aktarım ilerlemesi anlık görüntüleri, kodlamayı, ağ baytlarını, geri yüklemeyi ve tamamlanmamış yayını ayırt eder; temizleme hataları özel bir yeniden deneme eylemi sunar.


## Paylaşılan API sözleşmeleri {#shared-api-contracts}

Console ve CLI, `@omnitron-dev/omnitron/dto/services` tarafından dışa aktarılan aktarım (wire) sözleşmelerini paylaşır. Yedekleme kapsamı, denetim sorguları, düğüm sağlığı, dağıtım ilerlemesi ve sürüm derleme ilerlemesi ortak DTO katmanında bildirilmiştir; daemon uygulamaları aynı tanımları tüketir. Mevcut hizmet türü dışa aktarımları uyumluluk için erişilebilir kalır. Console tür denetimi daemon, veritabanı veya hizmet uygulamalarını yüklemez ve bir derleyici grafiği gerileme testi bu sınırı zorunlu kılar.

## Console güncellemelerini yayınlama {#publishing-console-updates}

Bir kaynak kod kopyasından (source checkout), `pnpm --filter @omnitron/console build` yayınlamadan önce tür denetimi yapar ve çıktıyı geçici bir dizine derler. `omnitron webapp build` aynı yolu kullanır. Vite'ın nginx'in sunduğu dizini boşaltmasına asla izin vermez.

Bağlı dizin yerinde kalırken, yeni HTML atomik olarak değiştirilmeden önce hash'lenmiş varlıklar kabul edilir. Mevcut URL'lerin baytları değişemez. Yayımcı en az üç nesli ve yedi günlük bir ek süreyi (grace period) korur; temizlik yalnızca yayın defterinde (publication ledger) kayıtlı olan ve baytları değişmemiş dosyaları kaldırır. İlgisiz dosyaları asla temizlemez. Yayın defteri ve özel bir yazıcı kilidi, web kök dizininin dışında, `dist` yanında yer alır. Sonlandırılmış (killed) bir yayımcı, inceleme için PID'sini içeren bir kilit bırakır; kilidi kaldırmadan önce işlemin durduğundan emin olun.

Çalışma zamanı dondurucusu (runtime freezer), içinde `webapp/dist/index.html` bulunmayan bir `webapp` dizini içeren paketi reddeder. Dondurmadan önce önceden derlenmiş Console'un tamamını dahil edin; kasıtlı olarak başsız (headless) olan bir paket `webapp` dizinini tamamen hariç tutar. Eksik varlıkları eklemek için mühürlenmiş bir çalışma zamanını asla değiştirmeyin: eksiksiz bir yapıt (artifact) hazırlayın, doğrulayın, ardından [arka uç devir teslimi](./backend-handoff.md) iş akışı üzerinden etkinleştirin ve `omnitron webapp start` ile Console konteynerini uzlaştırın.

Yalnızca başarılı varlık yanıtları önbelleğe alınır: içerik hash'li URL'ler değişmezdir (immutable); hash'siz varlıklar bir saat sonra yeniden doğrulama gerektirir. Eksik parçalar (404) dahil olmak üzere başarısız yanıtlar `Cache-Control: no-store` kullanır. Bu, geçici olarak eksik kalan bir dosyanın kurtarma sonrasında tarayıcıyı başarısız bir rotada tutmasını önler. Eski sürümlerden bu tür hataları önbelleğe almış tarayıcılar için zorunlu yenileme (hard reload) gerekebilir.

Açık bir sekme yüklenmiş derlemesini korur. Console, [Prism güncelleme izleyicisini](../frontend/prism/components.md#update-notices) kullanarak kendi derleme kimliğini `/console-version.json` içindeki sürümle karşılaştırır. İki bildirim farklı nedenlerle **Yeniden yükle** (Reload) seçeneği sunar.

- **Console güncellemesi mevcut.** Sunucu farklı bir derleme kimliği bildirdi.
- **Bu sayfa yüklenemedi.** Bir kaynak yüklenemedi. Yeni bir derlemenin mevcut olduğunu varsaymadan önce bağlantıyı kontrol edin.

Başarısız bir rota, açık düzenleyicileri ve terminalleri bağlı (mounted) halde bırakır. **Yeniden yükle** seçeneğini seçmeden önce taslağınızı kaydedin ve bekleyen işlemleri kontrol edin. Dosya düzenleyicisinin kaydedilmemiş değişiklik koruması açık bir yeniden yükleme için de geçerlidir. Console sayfayı otomatik olarak yenilemez veya bir komutu tekrarlamaz.

Omni kaynak kök dizininden, bir adayı kontrol etmek, paketlemek ve damgalamak için yeni bir hedefle `pnpm exec xec build-console --out-dir` komutunu kullanın. Gözden geçirilmiş bir kaynak kod kopyasından yayınlamak için aşağıdaki komutu çalıştırın. Komut yeniden derleme yapar ve o kopyanın `webapp/dist` dizinini günceller.

```bash
pnpm exec xec build-console
```

Kurtarma için gözden geçirilmiş önceki kaynak kod kopyasını, kilidi ve varlıkları saklayın. Yalnızca Console'u içeren bir güncelleme daemon'ı, uygulamaları veya deney çalışanlarını (experiment workers) yeniden başlatmaz. Arka uç kodunu güncellemek ayrı bir [daemon bakım işlemi](./daemon.md#updating-a-source-runtime) olarak kalır.

Console, Prism tarafından kullanılan grafik motorunu çizgi/alan ve çubuk işleyicileri, göstergeler (legends), klavye etkileşimi, araç çubuğu, dışa aktarımlar ve ek açıklamalarla yapılandırır. Diğer Prism tüketicileri varsayılan motorlarını korur. Başka bir grafik türü eklerken Console'un `src/charts.ts` dosyasına ek grafik içe aktarımları ekleyin. MUI/Emotion parçaları (chunks) kaynak başlatma sırasını korur; parçalama (chunking) kurallarını değiştirdikten sonra yalnızca paketleyicinin başarılı çıkış koduna güvenmeyin, derlenmiş uygulamayı bir tarayıcıda da test edin.

Yayımcı regresyon paketi kesintiye uğramış HTML değişimini, mevcut açık sekme varlıklarını, değişmez URL çakışmalarını ve sınırlı saklama süresini (bounded retention) kapsar. Paketi `pnpm --filter @omnitron-dev/omnitron test:console-publication` komutuyla çalıştırın.

### Düğüm tanılamasında geçmiş kapsamı {#historical-coverage-in-node-diagnostics}

Çoğaltma okuması, sağlıklı bir mevcut kuyruğu kalıcı alındılar (durable receipts) var olmadan önceki kapsamdan ayırır. Denetlenen her kaynak aralığı, kontrol edilen/beklenen satırlar, mevcut ve geri yüklenen kayıtlar, doğrulama zamanı, korunan hassasiyet ve erişilemeyen daha eski geçmiş için **Alındılar öncesi geçmiş · kapsam ve boşluklar** (History before receipts · coverage and gaps) bölümünü genişletin. Bu bölüm `omnitron node check` ile aynı kanıtları kullanır; bkz. [kurtarma prosedürü](./cluster.md#history-before-delivery-receipts).

Gözden geçirilmiş bir kurtarma bilinen bir boşluğu kapattığında, açılır bölüm açıklamasını, doğrulama zamanını ve ayrı kanıt kaynağını gösterir. Orijinal denetim erişilebilir kalır; çözümlenmemiş hiçbir uyarı, başarılı bir mevcut kuyruk okumasıyla temizlenmez.


### Canlı günlük akışı ve tam geçmiş {#live-log-tail-and-complete-history}

Uygulama kartı en fazla 200 günlük kaydıyla başlar. Bir imleç (cursor) ile canlı akış (live tail), iki saniyelik aralıklarla yoklama başına en fazla 50 eşleşen olay içeren sınırlı bir pencereyle sorgulama yapar ve tarayıcıda en fazla 2.000 satır tutar. Dolmuş bir pencere açıkça işaretlenir: ani bir yük artışı (burst), akışın görüntüleyebileceğini aşabilir. Daha erken kaynak zaman damgalarına sahip geç ulaşan olaylar da dahil olmak üzere saklanan tam veritabanı kaydı için geçmiş zaman aralığı ve sayfalama kullanın. Yakalama/günlük (capture/journal) ve veritabanı onay göstergeleri, bu sınırlı görünümden bağımsız olarak kalıcı depolamayı tanımlar. Sağlıklı bir veri alım (ingestion) göstergesi, depolanan her satırın o anda ekranda olduğu anlamına gelmez.


### Sürümler ve mevcut dağıtımlar {#releases-and-current-deployments}

Sürümler ve yığın (stack) ayrıntılarındaki **Dağıtım durumu** (Deployment state) görünümü, mevcut proje envanterini dağıtım geçmişiyle birleştirir. Her yığının gerçek çalışan/yapılandırılmış uygulama sayısını ve düğüm erişilebilirliğini gösterir. Kaydedilen son dağıtım ayrı olarak tarihlenir ve bağlantılandırılır. Denetleyicinin depolanan yapıt sayısı seçili proje filtresini kullanır. Bir yapıt derlemek bir yığını başlatmaz.

**Geçmiş: test** (History: test) tarafsız bir geçmiş etiketidir. **Git: uzak dal yok** (Git: no remote branch) yerel bir dağıtımı değil, derleme zamanındaki bir kaynak kontrolü gözlemini tanımlar. Mevcut sürümünü beyan etmeyen işlemler **Mevcut sürüm bildirilmedi** (Current release not reported) gösterir. Başarısız okumalar ve erişilemeyen düğümler bilinmeyen olarak kalır. Envanter yenilemeleri paylaşılan çalışma alanı deposunu yeniden kullanır; proje değiştirmek eski çalışma alanından geç gelen yanıtları yok sayar.

Doğrulanmış başlatma alındıları (launch receipts), düğüm bazında kapsam ve eksik ya da çelişen kanıtlar için somut nedenlerle birlikte dağıtım geçmişinden ayrı olarak görünür. **Kurulu dosyaları incele** (Inspect installed files), saklanan arşivlerle açık bir salt okunur karşılaştırma başlatır. Bu eylem ilerlemeyi gösterir ve zaman damgalı sonucunu başlatma kimliğinden ayrı tutar: değiştirilmiş kurulu dosyalar, belirsiz temel sürümler ve desteklenmeyen düğüm arka uçları doğrulanmış bir çalışan sürüme dönüşmez. Eşleşen giriş noktaları tam kurulum bütünlüğü olarak değil, kısmi kontroller olarak etiketlenir.

`omnitron release status <project>` aynı okuma modelini kullanır; aynı isteğe bağlı disk karşılaştırması için `--inspect-installed` bayrağını ekleyin. Kanıt sınırları, JSON çıktısı ve çıkış kodları için [Sürümler ve doğrulama](./releases.md#understand-what-is-built-and-what-is-running) sayfasına bakın.

## Ayrıca bakınız {#see-also}

- [CLI](./cli.md) — terminalden erişilen aynı operatör yüzeyi
- [Hizmet referansı](./services-reference.md) — web uygulamasının tükettiği tüm RPC'ler
- [Mimari](./architecture.md) — web uygulamasının konumlandığı yer
- [Prism](../frontend/prism/index.md) — web uygulamasının kullandığı `@omnitron-dev/prism/netron` RPC istemcisini ve seçili arayüz bileşenlerini sağlar (arayüzün büyük bölümü MUI'dir)
- [netron-browser](../frontend/netron/browser.md) — Prism'in netron istemcisinin üzerine inşa edildiği temel tarayıcı RPC aktarım katmanı
