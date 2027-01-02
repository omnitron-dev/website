---
sidebar_position: 11
id: "tr/omnitron/console"
slug: "/tr/docs/omnitron/console"
title: "Web konsolu"
description: "Doğru uygulamayı bulun, hazırlık durumu ile metrikleri birlikte okuyun ve bir Console görünümünü salt okunur CLI kontrolüyle karşılaştırın."
locale: "tr"
canonicalId: "omnitron/console"
canonicalSha256: "2c4ba039f41c1cdb"
---

# Web konsolu {#web-console}

Console iki farklı soruyu yanıtlamanıza yardımcı olur. **Süreç çevrimiçi mi?**
Örneğini ve neslini kontrol edin. **Trafiğe hizmet verebilir mi?** Uygulamanın
hazırlık kontrollerini ve en son gözlemlerini inceleyin.

İşlettiğiniz bir kurulumda önce `omnitron webapp status` komutunu çalıştırın.
Console çalışıyorken rapordaki URL'yi açın ve oturum açın. `omnitron webapp open`
kısayolu, durdurulmuş durumdaysa geçici bir Console da başlatabilir.
Salt okunur bir kontrol için status komutunu kullanın.

Bu kılavuz [0.4.51 Console](https://github.com/omnitron-dev/omni/tree/v0.4.51/apps/omnitron/webapp) sürümünü temel alır.
CLI ile aynı Netron RPC servislerini kullanır. Seçili çalışma alanı
ve izinleriniz hangi veri ve eylemlerin kullanılabilir olduğunu belirler.

## Uyarıyı okuma {#read-a-warning}

Ekran görüntüleri Console'un bir önizleme derlemesinden alınan örnek verileri kullanır.
Yığını, hazırlık durumunu ve metrikleri karşılaştırın. Tam boyutta açmak için bir görsel seçin.

<ConsoleGuide hydrate="visible" locale="tr" />

1. **Sample → staging → Overview** görünümünde `search` için **Process** ve **Health**
   durumlarını karşılaştırın. Yedi uygulamanın tümü çevrimiçidir. Biri uyarı bildirir.
2. **search → Overview** sayfasını açın. Beş kontrolden dördü geçer. Dizin kuyruğu,
   en eskisi 35 saniye önce kuyruğa alınmış 42 belgenin beklediğini bildirir.
3. **Metrics** sekmesini açın. Süreç başladığından beri üç istek 5xx döndürmüştür.
   Gecikme kutucuğu 60 saniyeyi kapsar ve grafikler beş dakikayı gösterir.
   Yalnızca bu toplamdan hataların zamanını belirleyemezsiniz.
4. Uyarı civarındaki zaman aralığını incelemek için uygulama genel bakışında
   **View logs** düğmesini kullanın. Yeniden başlatmayı düşünmeden önce kuyruğun
   boşalıp boşalmadığını kontrol edin. Sayı tek başına dizinlemenin durup durmadığını söyleyemez.

Aynı yığının ikinci bir görünümü için `sample` projesi ve `staging` yığını ile
[salt okunur komut oluşturucuyu](./cli.md#inspect-one-stack) kullanın.
İsimlerden biri geçerli hedefinizden farklıysa önce çalışma alanını değiştirin.

### Hangi başlatmayı okuyorum? {#which-launch}

Yerel uygulama kartında, denetleyici tanıtıcısı (handle) ve süreç kimliği (PID) ile birlikte
**Runtime → Generation** alanını okuyun. Bir uygulama yeniden başlatmalar arasında aynı adı
koruyabilir. Bir sonuca varmadan önce bu üç paneli kontrol edin.

| Panel | Okunan bilginin kapsamı | Sonraki adım |
| --- | --- | --- |
| **Overview** | Süreç durumu ve hazırlık durumu ayrıdır. Farklı bir nesle ait rapor bu başlatmayı doğrulayamaz. | Önce uyarıları ve hataları okuyun. Raporun süresi dolmuşsa veya yenileme başarısız olduysa, önceki sonuçlara güvenmeden önce zaman damgasını kontrol edin. |
| **Logs** | Günlük akışı yerel uygulama tanıtıcısını takip eder. Başlatmalar arasında devam edebilir. | Zamanları başlatma zamanıyla karşılaştırın. Kararlı bir pencere okumak için **Pause**, tek seferlik veri çekmek için **Refresh logs** kullanın. |
| **Metrics** | Toplu metrikler yerel tanıtıcı içindir. CPU ve bellek geçmişi ayrı bir izin gerektirir. | En son, ortalama ve tepe değerler için önce **History**, ardından **Data** seçeneğini seçin. Tire işareti geçerli örnek olmadığını, sıfır ise ölçülen değerin sıfır olduğunu gösterir. |

**View logs**, odağı Logs sekmesine taşır. Uygulama URL'sini `?tab=logs` veya
`?tab=metrics` ile yer imlerine ekleyebilirsiniz. Arama metni URL'de tutulmaz.
Panel değiştirmek önceki panelin arka plan okumalarını durdurur.

## Çalışma alanı ve yığın kapsamı {#workspace-and-stack-scope}

**Omnitron**, denetleyiciyi ve yerel süreçlerini gösterir. **Projects** kayıt defterini açar. Yığınları, uygulamaları ve dağıtımlarıyla çalışmak için bir proje seçin. **Logs** ve **Topology** gibi sayfalar her iki çalışma alanında da kullanılabilir ve ilgili envanteri gösterir.

Örneğin, hem `reports` hem de `billing` projelerinin `dev` yığınında `api` adlı bir uygulama çalıştırdığını varsayalım. Sistem **Overview** sayfasından `reports/dev/api` satırını açın. Hedef adres `/projects/reports/apps/dev/api` olur. Üst bilgi projeyi belirtir ve kenar çubuğunda **Applications** etkin olur. Envanter erişiminiz varsa, üst içerik haritası (breadcrumb) uygulama listesini açar. Paylaşılan bir bağlantı, yeni bir sekme ve sayfa yenileme işlemlerinin tümü aynı uygulamayı tanımlar. Tarayıcının Geri düğmesi geldiğiniz çalışma alanına döner.

Bir projenin tam envanteri için **All stacks** seçeneğini seçin. Listeleri daraltmak için bir yığın seçin; örneğin `/projects/reports/apps?stack=dev`. Yığın ayrıntılarının `/projects/reports/stacks/dev` gibi kendi adresi vardır. Bir sürüm, derleme projesine aittir ve birden fazla yığından gözlemlere sahip olabilir. Bir yığın seçmek bu gözlemleri daraltır ve başlangıç dağıtım hedefini ayarlar.

Çalışma alanı rozeti projenin yığın sayısını gösterir. Alt bilgi geçerli kapsamı özetler. Dar ekranlarda üst bilgi yalnızca yığın adını gösterir. Uzun bir adı tam olarak okumak için seçiciyi açın.

## Tutarlı eylem yerleşimi {#consistent-action-placement}

Yatay kart ve satır denetimleri kaldırma eylemini başlangıç kenarına yerleştirir
ve olağan komutlardan önce fazladan boşluk bırakır. Kart alt bilgileri bu olağan
komutları bitiş kenarında bir arada tutar ve gruplar dar ekranlarda alt satıra kayar.
Yalnızca simge içeren denetimler, yardımcı teknolojiler için eylemlerini ve kaynaklarını tanımlar.

Taşma menüleri paylaşılan `RowActions` bileşenini kullanır: önce olağan komutlar,
ardından bir ayırıcının arkasında yıkıcı komutlar yer alır. Klavye gezinmesi bu sırayı
izler ve Escape tuşu tetikleyicisine geri döner. Onay iletişim kutuları, açık yıkıcı
onaydan önce İptal düğmesini konumlandırır. Denetimlerin yeniden sıralanması rol
kontrollerini, sahiplik kısıtlamalarını, devre dışı durumları veya onay adımlarını hiçbir zaman kaldırmaz.

## Tek klavye modeli {#one-keyboard-model}

Console üç odak düzeyi kullanır: **Console → çalışma alanı bölgesi → denetim**.
Görünür odak halkası etkin denetimi işaretler; dosya seçimi imleçten bağımsızdır.
Komut paleti kenar çubuğuyla aynı yetkili gezinmeyi kullanır.
Klavye komutları mevcut eylemleri çağırır ve izin kontrollerini, onay iletişim kutularını ve devre dışı durumları korur.

| Kapsam | Tuşlar | Eylem |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Kullanılabilir bir sayfa veya komut bul |
| Console | Ctrl/Cmd+/ | Klavye kılavuzunu aç |
| Bölgeler | F6 / Shift+F6 | Gezinme, araçlar, tablolar ve çalışma alanları arasında ileri / geri git |
| Geçerli görünüm | `/`, R | Kullanılabilir aramaya odaklan; geçerli görünümü yenile |
| Denetimler | Tab / Shift+Tab | Denetimler arasında gezin; ok tuşları sekmeleri ve menüleri kontrol eder |
| Tablolar | Yukarı/Aşağı, Home/End, Page Up/Down | Satırlara göz at; Enter açar, Space seçer, Escape görünüm alanına döner |
| Dosya listesi | Tab / Shift+Tab | Bir panele dosya listesinden gir; dar ekranlar dahil A/B arasında geçiş yap |
| Dosyalar | Escape | Dosya listesi ile denetimleri arasında geçiş yap |
| Dosya listesi | Shift+Yukarı/Aşağı, Space, Ctrl/Cmd+A | Seçimi genişlet, bir dosyanın seçimini değiştir, yüklenen girişleri seç |
| Dosyalar | Enter, Sol/Sağ, Alt+Sol/Sağ | Aç, üst/seçili dizin, dizin geçmişi |
| Dosyalar | Ctrl/Cmd+L | Geçerli yolu düzenle |
| Dosyalar | F2, F4, F5, Delete | Yeniden adlandır, aç/düzenle, diğer panele kopyala, çöp kutusuna taşı |
| Günlükler | Home | Görüntülenen en son günlüklere atla |
| Topoloji | 0, 1 | Grafiği sığdır, okunabilir ölçeği geri yükle |

Kenar çubuğundan Tab ile, F6 ile veya programatik odakla bir dosya paneline girmek,
tıpkı işaretçiyle bir satır seçmek gibi doğrudan dosya listesine odaklanır. Ardından Tab
ile A/B arasında geçiş yapılır. Escape, normal Tab gezinmesinin kullanılabildiği panel
araçlarına girer; tekrar Escape ise listeye döner. Bir giriş alanına veya seçiciye tıklamak
kasıtlı olarak yerel davranışını korur. F6, iç içe geçmiş içerik haritaları hariç
çalışma alanı bölgeleri arasında hareket eder. Ayrıca SSH girişinden çıkar; bir düzenleyici
iletişim kutusunda arka plan denetimlerine geçmeden yalnızca o kutunun sekmeleri, araçları ve
belgesi arasında döner. Bunların diğer kısayolları ve metin girişleri o yüzeyde kalır;
Console yazılan komutları, birleştirilen metni veya işlenmiş tuş olaylarını kesmez.
İletişim kutuları arka plan komutlarını askıya alır. Bellekte tutulan gizli bir Files
veya SSH çalışma alanı başka bir sayfa için kısayol çalıştıramaz.

Komut paleti Prism `CommandPalette` bileşenini kullanır; paylaşılan tablo ve arama
davranışları ise Prism `TableViewport` ve `SearchInput` bileşenlerinden gelir. Yeni Console
bölümleri anlamlı bölgeler için bu temel bileşenleri ve `data-keyboard-region` özniteliğini
kullanmalıdır. Mevcut arama/yenileme düğmeleri `data-console-command` özniteliğini dışa
açabilir; özelleşmiş çalışma alanları yalnızca görünürken etkin olan bağlam eylemlerini
`useConsoleActions` ile kaydeder. Yeni bir genel keydown dinleyicisi eklemekten kaçının.
Her komutun geri çağırımını (callback) işaretçi denetimiyle ortak tutun ve izinleri RPC sınırında yeniden kontrol edin.

## Topolojide bağımlılık kanıtları {#dependency-evidence-in-topology}

Topoloji, ölçülen süreç/kapsayıcı durumunu yapılandırılmış ilişkilerle birleştirir.
`OmnitronProject.getTopology`, başlatma oluşturucuyla aynı uygulama tanımlarını,
altyapı çözümleyicisini, ortam önceliğini ve yığın kasa (vault) referanslarını kullanır.
Salt okunur tanılama yakalanmış önyükleme üst verilerini ve yapılandırma dosyalarını
kullanır; uygulama önyüklemelerini hiçbir zaman içe aktarmaz veya uygulama kaynağını
derlemez. Üst veriler arka uç aktarımları boyunca korunur. Yakalanmış bir bildirim
olmadığında dosya/ortam bağımlılıkları yine gösterilir ve kapsam eksik olarak işaretlenir.
Veritabanı, Redis, S3 ve bildirilen servis uç noktalarının yanı sıra `dependsOn`
bağımlılıklarını çıkarır. Ayrı bir grafik yapılandırması gerekmez. Paylaşılan servisler
her tüketiciden bağlantı alır; harici uç noktalar, bağımsız bir çalışma zamanı kanıtı
bulunana kadar **configured / unknown** durumunda ayrı düğümler olarak yer alır.
Yerel bir geri döngü (loopback) uç noktası, servisi ve yayımlanan bağlantı noktası tam
olarak tek bir sağlayıcıyı tanımladığında aynı arka plan programındaki başka bir projede
bulunan paylaşılan bir kapsayıcıyla eşleşebilir. Uzak loopback adresleri fiziksel
düğümlerinde kalır; belirsiz eşleşmeler yapılandırılmış uç nokta olarak kalır. Sistem
görünümü uygulamaya özgü kapsam uyarılarını görüntülediği uygulamalarla sınırlar;
proje görünümleri ise yığın kapsamlarını korur.

Sağlayıcıları, tüketicileri ve her ilişkiyi kuran yapılandırma anahtarlarını incelemek için
bir düğüm seçin ve **Connections** sekmesini açın. Oklar tüketiciden sağlayıcıya doğrudur;
sahiplik bağlantıları **Provisioned for** etiketini taşır. Kesikli bağımlılık bağlantıları
ölçülen trafiği değil yapılandırmayı tanımlar. Kullanıcı bilgileri, URL yolları, sorgu
parametreleri, karmalar (hash) ve kimlik bilgileri hiçbir zaman bu topoloji yanıtına girmez.
Eksik tanımlar veya kullanılamayan arka uç desteği, eksiksiz görünen boş bir grafik
yerine eksik veri mesajı üretir.

Sistem çalışma alanı bu arka plan programının uygulamalarını ve kapsayıcılarını projeler
genelindeki uzak yığın gözlemleriyle birleştirir; bir proje çalışma alanı ise bu envanteri
daraltır. Bu bir paket izleme değildir: yalnızca uygulama kodu içinde oluşturulan keyfi
bağlantılar çıkarılmaz ve geçerli yapılandırma henüz yeniden başlatılmamış bir süreçten
farklı olabilir. Yeşil bir kapsayıcı, her tüketicinin ona olan bağlantısını değil, kendi
bildirdiği sağlık durumunu doğrular.

CLI aynı kanıtları döndürür:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Tüketici/sağlayıcı şeritleri bağlantılar için boşluk bırakır ve dar ekranlarda tek sütuna
iner. Bir düğüm seçmek bağlantılarını vurgular; denetçi ayrıca metinsel bir gösterim de
sağlar. Denetim düzlemi, boş bir uygulama projesi olarak değil, sistem çalışma alanı olarak
bir kez görünür. Paket kimliği, onu tesadüfen `omnitron` adını taşıyan bir kullanıcı
uygulamasından ayırt eder.

## Teknoloji yığını {#tech-stack}

| Katman | Seçim |
| ----- | ------ |
| Çatı (Framework) | React 19 |
| Derleme | `@vitejs/plugin-react-swc` ile Vite 8 |
| Yönlendirme | `react-router-dom` 7 |
| Arayüz bileşenleri | `@mui/material` (Emotion) ve `@omnitron-dev/prism` içinden seçili bileşenler |
| RPC istemcisi | HTTP + WebSocket üzerinden `@omnitron-dev/prism/netron` (`createMultiBackendClient`) |
| Grafikler | Prism `Chart` / `useChart` (geç yüklenen ApexCharts) |
| Çizgeler (Graphs) | `@xyflow/react` v13 (topoloji, bağımlılık çizgeleri) |
| Durum yönetimi | `src/stores/` içinde `zustand` depoları |
| Kod bölme | Sayfa bazında `React.lazy()`; xterm SSH ile yüklenir; Prism bileşenleri açık alt yollar kullanır |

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
  - `hooks/` — özel React hook'ları
  - `netron/` — Netron istemcisi ve tipli arka plan programı servis bağlamaları
  - `auth/` — oturum, etkin izinler ve sayfa erişimi
  - `stores/` — zustand durum depoları
  - `assets/` — simgeler
  - `utils/`
  - `stubs/` — Prism tarafından dahil edilen Node yerleşik modülleri için fs/path taslakları (stub)
:::

## Yol haritası {#route-map}

Kenar çubuğu ve komut paleti aynı hedefleri, izinleri ve beş görev grubunu
(**Çalışma Alanı**, **Teslimat**, **Gözlemlenebilirlik**, **Altyapı** ve
**Yönetim**) kullanır. Üst bilgi; etiketli bir **Komutlar** tetikleyicisi
(`Ctrl/Cmd+K`) ile kullanıcı adınızı ve rolünüzü, açık tema seçeneklerini
(**Açık**, **Koyu**, **Sistem temasını kullan**), **Klavye kısayolları** ve
**Oturumu kapat** seçeneklerini gösteren bir **Hesap** menüsü sunar. Console
her okuma veya eylem çağrısı yaptığında daemon bunu denetler. Oturum açtıktan
sonra bir kaynağı çalışma alanına ve herkese açık adına göre açabilirsiniz.
Geçersiz veya yetkisiz adresler, reddedilen sorguları yeniden çalıştırmadan
erişilebilir ilk açılış sayfasına doğrudan bir bağlantı içeren bir kullanılamıyor
bildirimi gösterir; kaydedilmiş yer imleri gezinmeden önce izinleri ve mevcut
yığınları doğrular.

| Konum | Bölümler | Örnek URL'ler |
| --- | --- | --- |
| Sistem | Projeler, Düğümler, Yedeklemeler, SSH çalışma alanı, Dosyalar, İzler, Uyarılar, Erişim, Denetim, Sistem, Ayarlar ve Sahip kurtarma | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proje | Uygulamalar ve Yığınlar | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Her ikisi | Genel Bakış, Agent Studio, Akışlar, Sürümler, Dağıtımlar, İş Hatları, Günlükler, Metrikler, Topoloji, Konteynerler ve Pano Oluşturucu | `/` ve `/projects/reports`, `/flows` ve `/projects/reports/flows`, `/metrics` ve `/projects/reports/metrics?stack=dev` |

Yerel bir proje uygulaması, kendi projesinin **Uygulamalar** bölümünde açılır.
Uzak bir dağıtım ise kendisini bildiren yığını açar. Bağımsız bir süreç
denetleyiciye aittir ve sistem **Genel Bakış** sayfasından incelenebilir. Bir
hesabın bir süreci inceleme izni ile o süreci başlatma veya durdurma izni ayrı
ayrı denetlenir.

## Sayfa sayfa {#page-by-page}

### Genel Bakış {#dashboard}

Uzak bir düğümde gözlemlenenler de dahil olmak üzere uygulamalarını görmek için
bir proje ve yığın seçin. Sistem çalışma alanında envanter, bu daemon'un
süreçlerini kapsar; bunlar daraltılabilir **Projeye göre** satırlarında kayıtlı
projeye göre gruplanır (proje bazında sorun sayılarını ve çevrimiçi toplamları,
ayrı bir **Atanmamış süreçler** grubuyla birlikte gösterir) ve her uygulamayı
kaynak kullanımına göre yan yana karşılaştırmak için bir **Liste** geçişi
sunar. Bir uygulama ayrıntı sayfasından dönüldüğünde çalışma alanı, satır,
arama/filtreler, görünüm modu ve daraltılmış gruplar geri yüklenir.
Özet; çevrimiçi uygulamalarla çalışan yığınları sayar ve seçim için bildirilen
CPU ile yerleşik bellek toplamını hesaplar.

**Süreç** ve **Sağlık** sütunlarını birlikte değerlendirin. Bir uygulama, sağlık
yoklaması başarısız olurken çevrimiçi olabilir. **Sağlık durumu bilinmiyor**,
denetleyicinin elinde bir gözlem olmadığı anlamına gelir. Doğrulanmış hatalar ve
performansı düşmüş uygulamalar ilk sırada görünür. Tabloyu daraltmak için
**Dikkat gerektiriyor** seçeneğiyle birlikte uygulama arama alanını
(**Uygulamaları filtrele**, Escape tuşu odağı koruyarak temizler) kullanın.
Durdurulmuş uygulamalar yer tutucu sıfır CPU, bellek, çalışma süresi ve
yeniden başlatma sayılarını gizler; **Kaynak dağılımı** yalnızca çevrimiçi
uygulamaları kapsar. URL projede artık bulunmayan bir yığını seçerse Genel Bakış,
**Tüm yığınları görüntüle** bağlantısını içeren bir uyarı gösterir. **Metrikler**
de doğrudan sistem çalışma alanından bağlantılanır. Uygun erişimle, yerel bir ad
o uygulamayı açar ve uzak bir ad kendisini bildiren yığını açar.

Seçimdeki en yüksek altı CPU veya bellek okumasını karşılaştırmak için
**Kaynak dağılımı** bölümünü genişletin. Console 0.4.13 sürümünden itibaren
başlık ve açılır ok tek bir düğmeyi paylaşır. Klavye kullanıcıları Tab ile odağı
buraya taşıyıp Enter veya Boşluk tuşuyla açıp kapatabilir. Ölçek en yüksek
okumayı izler. Birden fazla çekirdek kullanıldığında CPU %100'ü aşabilir.
Başarısız bir yenileme kaynağı belirtir ve kullanılabilir son okumaları korur.
İlk başarılı envanter okumasından önce Console hatayı gösterir ve **Yeniden dene**
seçeneğini sunar. Gizli bir sekmede periyodik yoklama duraklatılır.

### Uygulama listesi ve ayrıntısı {#apps-list--detail}

Bir projede **Uygulamalar** bölümünü açın. Her satır bir dağıtımı ve yığınını,
süreç durumunu, gözlemlenen sağlığı, örnek sayısını, PID değerini, çalışma
süresini, CPU ve bellek kullanımını belirtir. Uygulama veya yığın adına göre
arama yapın ya da süreç durumuna göre filtreleyin. Bu filtreleri temizlemek,
seçili yığın içindeki envanteri geri yükler.

Yerel bir uygulama için **Genel Bakış**; süreç ölçümlerini, bildirilen süreç
havuzlarını, izleme derleme durumunu (**İzleme kapalı**, **İzleme doğrulanmadı**,
kabul edilen nesle karşı derleme denemesi ve kurtarma sonrası **Burada görülen
son başarısız güncelleme**) ve sağlık kontrollerini gösterir. **Günlükler**;
doğrudan seçili çalışma zamanı için açılarak ve geri döndüğünüzde önceki liste
filtrelerinizi koruyarak günlük kayıtlarını ve düzey filtrelerini gösterir.
**Metrikler** açıldığında geçmişini yükler. İlgili izinlere sahip operatörler
durdurulmuş bir uygulamayı başlatabilir, çalışan bir uygulamayı yeniden
başlatabilir veya durdurabilir ya da gözlemleri yenileyebilir. Sekme içi paylaşılan
bir bekleyen komut koruması **Uygulamalar**, uygulama ayrıntısı ve **Topoloji**
sayfalarını kapsar (tek bir sürece yapılan eşzamanlı tıklamaların komutları
çoğaltmasını önlemek için tanıtıcı başına işlem içi bir kilit tutar ve **Yeniden
başlat** işlemini doğrulamak için yalnızca PID değişikliğini değil yeni bir
başlatma neslini gerektirir); hatalar o proje, yığın ve tanıtıcı kapsamında
kalır. Bir komut zaman aşımına uğrarsa veya RPC onayını kaybederse Console,
hatayı kesinlik olarak bildirmek yerine yeniden denemeden önce süreci kontrol
etmenizi önerir ve envanteri yeniler. Uzak yaşam döngüsü eylemleri hedef yığına
aittir.

### Yığınlar {#stacks}

**Yığınlar**; çalışma zamanı durumu, çevrimiçi ve yapılandırılmış uygulamalar ve
düğüm sayısı dahil olmak üzere geçerli kapsam için kartlar gösterir.

Çalışma zamanını incelemek için bir yığın açın. Özet; hazır olma durumunu,
kapsamı (uygulama envanteri kısmi olduğunda `X/Y nodes observed` dahil),
çoğaltma sağlığını (güncel bir kuyruk olsa bile bir düğüm önem düzeyi veya son
hata bildirdiğinde `Check replication on N node(s)` uyarısını işaretler) ve
gözlemlenen tüm hata veya koruma sorunlarını (`Not ready`) gösterir. **Çalışma
Zamanı**; istenene kadar PID, çalışma süresi ve tek örnek sütunlarını daraltılmış
tutan bir **Süreç ayrıntıları** geçişiyle birlikte uygulamaları ve altyapıyı
listeler. **Sürümler ve geçmiş** açıldığında başlatma kanıtlarını ve kaydedilen
sonuçları tembel yükler ve sürüm durumunu yalnızca etkinken yoklar.
**Yapılandırma**, bildirimi ve altyapı ilkesini gösterir. İzin verilen bir
değişikliğe sahip bir operatör için bu sekme **Yapılandırma ve eylemler** adını
alır. Başlatma, dağıtma ve durdurma normal inceleme ve yetkilendirme yollarını
kullanır.

Onaylanmış imzalı bir durdurmaya sahip bir yığın, operatörlere **Kurulu
uygulamaları sürdür** seçeneğini sunar. Ayrıntı sayfası her hedefin alındısını,
onaylanan uygulamaları ve başarısızlık nedenini gösterir. Kısmi bir kurtarmadan
veya eski bir alındıdan sonra **Yeni durdurmayı incele…**, yeni bir inceleme için
envanteri açar. Bkz. [Kurulu uygulamaları sürdür](./projects.md#resume-installed-applications).

Bir yığın kartındaki veya ayrıntı sayfasındaki **Tanıla** düğmesi, isteğe bağlı
bir hazır olma raporu açar. Başlatma işleminden ayrıdır: hiçbir zaman hizmet
sağlamaz, uygulama başlatmaz, konteyner sağlık komutları çalıştırmaz veya göç
işlemleri uygulamaz. İlerleme göstergesi hemen görünür; sonuçlar bir gözlem
zamanı, tekil nedenler ve sonraki eylemleri taşır. **Dikkat gerektiriyor**,
doğrulanmış kontrolleri gizler. Başarısız bir yenileme önceki raporu korur ve
eski olarak işaretler.

Rapor **Doğrulandı**, **Planlanan değişiklik**, **Engellendi** ve
**Doğrulanmadı** durumlarını ayırt eder. Eksik bir PostgreSQL konteyneri
planlanan bir oluşturma olabilir; başka bir yığına ait bir ad veya dolu bir
bağlantı noktası ise engelleyicidir. Eksik imajlar çekilme gerektirir; eksik
adlandırılmış birimler boş başlar. Eksik bağlama noktaları, kullanılabilir boş
bir yapılandırma dizini olarak ele alınmak yerine başlatmayı engeller.

Salt okunur tanılama, kayıtlı önyükleme bildirimlerini ve geçerli statik
uygulama yapılandırmasını kullanır. Eksik veya değişmiş bildirimler doğrulanmamış
kalır. Yöneticiler, güvenilen proje kodunu yalıtılmış süreçlerde açıkça içe
aktaran **Bildirimleri yenile…** seçeneğini kullanabilir ve ardından tanılamayı
tekrarlayabilir. Bu, raporu görüntülemekten bağımsız bir izindir.

İlk uygulama yerel Docker ön koşullarını denetler. Uzak yığınlar için
yapılandırmayı ve yerleşimi doğrular ancak hedef ana bilgisayar ön koşullarını
açıkça doğrulanmamış bırakır; uzak bir düğüm için asla bu iş istasyonunun
Docker'ını kanıt olarak kullanmaz. Tamamlayıcı RPC ve ana bilgisayar hizmeti
kanıtları için Düğümler tanılamasını ve `omnitron infra inspect project/stack`
komutunu kullanın. Veritabanı kimlik bilgileri, şema, göçler ve başarılı uygulama
başlatma bu denetimin dışında kalır.

Yığın ve uygulama oranları sırasıyla **çalışan / yapılandırılmış** ve
**çevrimiçi / yapılandırılmış dağıtımlar** anlamına gelir. Çalışan bir uzak
yığına ve durdurulmuş bir yerel yığına sahip bir proje `1/2 stacks`, her iki
yığında da bildirilen altı uygulama ise `6/12 apps` olarak görünür. Yalnızca
yerel yığını seçmek `0/1` ve `0/6` sonucunu verir. Alt bilgi ve pano, yığınları
ve uygulamaları aynı envanter yanıtından okur; geç gelen yanıtlar başka bir
çalışma alanının sayaçlarının yerini alamaz. Başarısız gözlemler, eski
işaretiyle birlikte sayılarını korur. Çalışma alanı menüsü, gözlemlenmemiş
durumu canlı gibi sunmak yerine etkin olmayan projeler için yapılandırılmış
yığın toplamlarını gösterir.

Yerel bir yığının sürüm kartı, kalıcı seçimini **Sonraki başlatma için sürüm**
olarak etiketler. Bir sürümü kontrol etmek için **Sürüm dağıt…** seçeneğini açın.
**Sürümü hazırla**, bir bakım penceresinden önce dosyalarını doğrular. Adayın
bildirimleri eksik veya eskiyse bir yönetici o sürüm ve yığın için **Bildirimleri
güncelle…** seçeneğini belirleyebilir. İletişim kutusu, yakalamadan sonra
kabulü yeniden denetler. Mevcut süreçlerin durması gerektiğinde **Yığını
incele** hedefi açar.
Onaylanmış bir durdurmadan sonra **Dağıt**, seçili kodu başlatır. Bir başlatma
devam ederken yinelenen başlatmaları veya yanlışlıkla yeniden denemeleri önlemek
için sürüm dağıtım iletişim kutusu, eşzamanlı bir gönderim ref'ini sekme ve
operatör başına bir `sessionStorage` işaretçisiyle (`omnitron.submitted.*`)
birleştirir ve canlı bir geçen süre sayacı gösterir (`aria-live="off"` ile
`role="timer"`, belirsiz aşamaları `aria-valuetext` aracılığıyla duyurur). Bir
başlatma `outcome.state === 'unconfirmed'` döndürdüğünde iletişim kutusu, 64
onaltılık `review.digest`, `nodeId`, `releaseId`, `rollbackRelease`,
`recoveryRunId` ve `manifestSha256` değerlerine bağlı bir `DeploymentObservation`
kaydeder, her 5 saniyede bir yığın durumunu yoklar ve başlatmayı yeniden
göndermeden çalışan yığını doğrulamak için **Başlatma durumunu kontrol et**
seçeneğini sunar. Yazma sonrası kurtarma yoklama commit'leri tam küçük harfli
Git OID'lerini (40 karakterlik SHA-1 veya 64 karakterlik SHA-256) kabul eder ve
hem üst bilgi **Yığın filtresi** hem de kurtarma girişleri `rem` ölçekli
yükseklik ve boşluk kullanır; böylece etiketler %200 tarayıcı metin boyutunda
kırpılmadan kalır. **Çalışma ağacını kullan…**, kaynak başlatmalarına izin veren
durdurulmuş yerel yığınlarda görünür. Yığını kayıtlı dizininden başlatır ve
gelecekteki yeniden başlatmalar için seçimi değiştirir.

**Durdurmayı incele…** içinde yalnızca uygulamaları durdurmak için **Altyapıyı
koru** seçeneğini etkinleştirin. Onay düğmesi **Uygulamaları durdur** olur ve
envanter korunan kaynakları **Korunan konteynerler** olarak etiketler. Seçenek
kapalıyken **Yığını durdur**, uygulama çıkışından sonra listelenen
**Kaldırılacak konteynerler** öğelerini kaldırır. Modları değiştirmek önceki
incelemeyi atar ve yeni bir özet alır; yedek inceleme yüklenirken, eksik
olduğunda veya denetleyici tarafından desteklenmediğinde onay devre dışı kalır.
Bir izleyici aynı envanteri inceleyebilir ancak her iki durdurmayı da
çalıştıramaz. Korunan konteynerler, uygulama durumu **Durduruldu** olduğunda
bile çalışma zamanı tanılamasında görünür kalır. Her iki mod da seçili sürümü
temizlemez ve açık bir başlatmaya kadar otomatik uygulama sürdürmeyi devre dışı
bırakır.

Seçili kimlik başlatma niyetidir. Mevcut uygulama sağlığı ve sahipten gelen her
türlü sürüm kanıtı gerçek yürütmeyi tanımlar. Bir aktarım kaydı veya seçili bir
kimlik tek başına çalışan her sürecin o sürümü yüklediğini kanıtlayamaz. CLI ve
veri kurtarma sınırları için [Yerel bir yığını sabitle](./releases.md#pin-a-local-stack)
bölümüne bakın.

### Günlükler {#logs}

Genel görüntüleyici, yerel ve çoğaltılmış uygulama günlüklerini içerir. Kesin bir uygulama tutamacı ve isteğe bağlı olarak kayıtlı bir uzak düğüm seçin. Varsayılan olarak daemon günlüğü kalır; **Tüm Uygulamalar** seçeneğini belirlemek bu uygulama filtresini kaldırır.

**Düğümler → Tanılama → Bu düğümde çalışanlar → Günlükler** yolu, hem uygulamayı hem de kayıt defteri düğümünü `/logs?app=…&node=…` adresine taşır. Bu, üretim projesi yerel makinede kayıtlı olmayan uygulamalar için de çalışır. Aynı tanılama görünümü, her uygulamanın sağlık kararını ve tekil kontrollerini işlem durumundan ayrı olarak gösterir: çevrimiçi bir işlem hâlâ sağlıksız bir posta kuyruğuna sahip olabilir.

Tanılama; RPC aktarımını, kimlik doğrulamayı, sinyal (heartbeat) güncelliğini ve yeniden deneme zamanlamasını, çoğaltma birikiminden (backlog) ve onaylardan ayrı olarak raporlar. Okuma hataları, boş bir kuyruk veya incelenmemiş bir düğüm gibi görünmek yerine nedenlerini korur. Geçmişe yönelik onarımlar, doğrulanan ve geri yüklenen sayıları ayrı ayrı gösterir; okunamayan bir uzlaştırma günlüğü uyarı olarak kalır. Aynı yorumlama `omnitron node check <id>` komutu üzerinden de kullanılabilir; bkz. [operasyonel tanılama](./diagnostics.md#rpc-connection-and-replication).

Tanılama, çoğaltma kanalını isteğe bağlı telemetri aktarıcısından (telemetry relay) ayırır. Güncellenmiş her düğüm aktarıcı gözlemini dışa vurur: bir denetleyici (controller) yerel bir veritabanı toplayıcısı raporlayabilir; bir işçi düğüm (worker) açıkça **uygulanamaz** bildirir ve kalıcı çoğaltmaya işaret eder. Daha eski bir arka uçtaki eksik uç nokta, kimlik doğrulama ve bağlantı hatalarında olduğu gibi **kullanılamaz** durumunda kalır. CLI ve Console aynı sözleşmeyi yorumlar; veri yokluğu hiçbir zaman uydurulmuş bir sağlıklı veya sıfır kayıplı okuma değerine dönüşmez.

Canlı mod `OmnitronLogs.streamLogs` yöntemini yoklar; zaman aralıkları ve daha eski sayfalar `queryLogs` kullanır. Her ikisi de aynı düğüm, uygulama, seviye ve etiket filtrelerini uygular. Geçmiş sayfalandırması hem `from` hem de `to` sınırlarını dondurur ve her sayfada sınır satırını yeniden okur; geçmiş imlecin altında kayarsa Console, girdileri atlamak veya çoğaltmak yerine sayfayı yenilemenizi ister. Filtreleri temizlemek seçili proje ve yığın URL parametrelerini korur. Uygulama, düğüm ve mesaj araması görünür kalır. **Filtreler**; etiketleri, seviyeleri, zaman aralıklarını ve kopyalanabilir CLI komutunu genişletir; sayacı, daraltılmış durumdayken bile etkin gelişmiş filtre gruplarını gösterir. Bu paneli daraltmak sorguyu sıfırlamaz. Mesajlar dar ekranlarda ayrı bir satır kaplar ve yapılandırılmış meta verisi olmayan girdiler dahil Enter, Boşluk (Space) veya işaretçi ile genişletilir. Metin ve önem derecesi renkleri etkin açık veya koyu temayı takip eder.
Arama, depolanan kayıtlardaki birebir mesaj metnini eşleştirir. Seviye filtresi, hem canlı hem de geçmiş görünümlerinde seçilen her seviyeyi birebir eşleştirir. Kaynağının tanınabilir bir önem derecesi sağlamadığı mesajları bulmak için `unknown` seçeneğini belirleyin. Uzak bir düğümde aynı seçimi yapmak için `omnitron logs <app> --node <node> --level unknown` komutunu kullanın. `--level warn` gibi dereceli bir CLI filtresi daha yüksek önem derecelerini de içerir. Kaynak düğümünü, yapılandırılmış meta verilerini incelemek ve—bir `traceId` mevcut olduğunda—günlük filtrelerinizi kaybetmeden doğrudan **İzler** görünümündeki dağıtık ize atlamak için bir satırı genişletin.

Kopyalama denetimi, seçili uygulama/düğüm kapsamı için `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` komutunu sağlar. Arama, seviye ve zaman filtreleri bu temel komuta dahil edilmez; CLI `--grep` parametresi bir düzenli ifadedir (regular expression). Seçili çalışma alanını kaybetmeden etkin günlük filtrelerini temizlemek için **Filtreleri temizle** düğmesini kullanın.

Rolü `OmnitronTelemetry.previewReset` ve `OmnitronTelemetry.resetHistory` izinlerini içeren yöneticiler **Günlükler** sayfasında **Geçmişi sıfırla** seçeneğini de görür. Onay işlemi, yazılan bir onay ifadesiyle (`RESET LOGS` veya `RESET BOTH`) Prism'in `ReviewDialog` bileşenini kullanır ve [`omnitron telemetry reset`](./cli.md#telemetry-reset) ile uyumlu olacak şekilde onay yanıtının kaybolması durumunda **Denetim kaydını kontrol et** seçeneğini sunar.

### Metrikler {#metrics}

**Metrikler**, 5 dakikalık, 15 dakikalık ve 1 saatlik pencerelerle CPU ve yerleşik bellek (resident memory) için Prism grafiklerini kullanır. Zaman dilimleri (bucket) sırasıyla 10 saniyelik, 30 saniyelik ve 1 dakikalık ortalamalardır. Zaman etiketleri tarayıcının yerel saat dilimini; bayt değerleri ise ikili birimleri (KiB, MiB, GiB) kullanır. CPU değeri %100 ile sınırlandırılmamıştır.

Sistem çalışma alanında kartlar denetleyicinin işlemlerini özetler. Bir projede ise **Uygulamalar** ile aynı envanteri kullanarak seçili yığınlardaki uygulamaları sayarlar. Geçmiş verileri metrik, uygulama ve raporlayan düğüm kimliğini korur. Uzak yığın takma adları (alias) yığın dağıtımlarından ve düğüm kayıt defterinden çözümlenir; başka bir makinedeki eşleşen bir uygulama adı dahil edilmez. Uygulama toplamları varsayılandır; alt işlem satırları isteğe bağlıdır (opt-in) ve üst toplamlara eklenmemelidir.

- Gizlemek/göstermek için işaretçi veya klavyeyle bir seri yongasını (chip) seçin ve etiketlenmiş CPU ile bellek kaynaklarını doğrudan karşılaştırın (mobil görünüm alanlarındaki erişilebilir kompakt okumalar dahil).
- **Veri**; son değer, ortalama, tepe değer (peak), örnek sayısı ve son örnek zamanını içeren klavyeyle kaydırılabilir bir tablo açar. Ortalama ve tepe değer, ham olay düzeyindeki uç değerleri değil döndürülen zaman dilimlerini tanımlar.
- Eksik zaman dilimleri çizgiyi keser. Boş bir pencere ile başarısız bir sorgu farklı durumlara sahiptir; başarısız yenilemeler önceki grafiği görünür bir uyarı ile korur. Depolama tanılaması ayrıca disk baskısı altında kasıtlı arşiv kısıtlamasını (`sampledOut`, uyarı olmadan durum ayrıntısında gösterilir) arabellek taşması kayıplarından (`droppedSamples`) ayırır.
- **Canlı**, 10 saniyelik yoklamayı kontrol eder. Manuel yenileme kullanılabilir durumda kalır. Kapsam veya pencere değiştirildiğinde, Canlı duraklatılmış olsa bile bu seçim bir kez yüklenir.
- Günlük alımı (ingestion) açıkça daemon genelindedir. İsteğe bağlı **Günlük deposu** paneli, seçili zaman penceresinden bağımsız olarak tüm projeler için kümülatif sayıları gösterir. Depo taraması yalnızca panel genişletilmişken ve otomatik olarak dakikada en fazla bir kez çalışır.
- `OmnitronTelemetry.previewReset` ve `OmnitronTelemetry.resetHistory` izinlerine sahip yöneticiler, yanıtın bilinmediği durumlarda **Denetim kaydını kontrol et** seçeneği mevcut olacak şekilde denetleyici metrik geçmişini önizlemek ve kesmek (`ReviewDialog` içinde `RESET METRICS` veya `RESET BOTH`) için **Metrikler** üzerinden **Geçmişi sıfırla** işlemini açabilir.

Her iki çalışma alanında da paneller oluşturmak için [Pano Oluşturucu](#dashboard-builder) aracını kullanın. **Metrikler** ve **Pano Oluşturucu** tek bir geçmiş okuyucuyu paylaşır; bu nedenle zaman aralığını değiştirmek işlem envanterini, günlük sayılarını veya depolama durumunu yeniden getirmez.

### Topoloji {#topology}

**Çalışma alanı** eylemi [hedef düzenleyiciyi](./topology.md) açar: sürümlenmiş taslaklar, yerleşim doğrulaması, **Replika kapasitesi** paneli (yığın `capacity` bildirildiğinde **Taslağa replika ekle** ile), bağlantı kanıtları ve gözden geçirilmiş onay. Onaylanan hedefler, dağıtım ve yeniden başlatma yapılandırmasından ayrıdır; çalışma zamanı geçişleri düzenleyici tarafından yürütülmez.

`/topology`, `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` ve `OmnitronInfra.listContainers` üzerinden oluşturulan bir dağıtım diyagramıdır. Seçili yığının makinelerini, uygulamalarını, sağlanan servislerini ve ağ geçidini gösterir. Kenarlar, gözlemlenen ağ trafiğini değil bildirilen servis sahipliğini/bağımlılıklarını temsil eder. Eksik bir okuma açıkça etiketlenir.

Grafik, her dağıtımı pencereye sığdırmak için küçültmek yerine okunabilir bir ölçekte (bir kart sığdığında %100) açılır. Kompakt Prism kartları bir ad, durum ve temel okumaları gösterir; işlem listeleri, imaj tanımlayıcıları ve tam yapılandırma denetçide (inspector) kalır. Bağımlılık grafikleri, net bir yönlendirme koridoru ile tüketici/sağlayıcı şeritlerini kullanır; dar ekranlarda tek sütuna dönüşür. Bağımlılık kanıtı olmayan grafikler kompakt bir ızgara kullanır. Bağlantılar denetçisi her bağlantının kanıtını açıklar.

Araç çubuğu; düğüm arama, grafik ve liste görünümleri, yakınlaştırma, yerleşim kilidi, tam ekran ve yenileme işlevlerini sağlar. **Grafiği sığdır** tüm düğümleri gösterir. Okunabilir bir ölçeğe dönmek için yüzde değerine tıklayın. Kaydırmak için tuvali sürükleyin, yakınlaştırmak için kıstırma hareketi yapın veya kaydırma tekerleğini kullanırken Ctrl/Command tuşunu basılı tutun. Tuval odaktayken ok tuşları kaydırır, `+` ve `-` yakınlaştırır/uzaklaştırır, `0` grafiği sığdırır ve `1` okunabilir görünümü geri yükler. Mini harita (minimap) görünüm alanı çevresinde bir iç boşluğa sahiptir ve bir denetçi açık olduğunda dahi tuvalde yeterli alan varsa görünür.

Bir kartı yeniden konumlandırmak için sürükleyin. Odaklanmış bir kart ok tuşlarıyla hareket eder. Daha uzağa taşımak için Shift tuşunu basılı tutun. **Düğüm konumlarını kilitle** yanlışlıkla hareket ettirmeyi önler. Yerleşimler, seçili proje ve yığın için bu tarayıcıdaki yoklamalar ve yeniden yüklemeler boyunca kalıcıdır. **Düğümleri düzenle** bu yerleşimleri temizler ve duyarlı (responsive) düzeni geri yükler. Bir düğümü aramak veya seçmek, düğümü okunabilir bir ölçekte görünür alana getirir. Bir kartı taşımak yalnızca haritadaki konumunu değiştirir.

Bildirilen bağlantılar ayrı portlar kullanır ve araya giren kartların etrafından dolaşır. Paylaşılan bağımlılıklar ayrı hatlar kullanır. Aynı sütundaki kartlar arasındaki bağlantılar yanlarındaki boş alanı kullanır. Geniş tuvaller dağıtım gruplarını yan yana yerleştirir. Dar ekranlar tek sütun sunar. Doğrudan bağlantılarını vurgulamak için bir düğüm seçin veya bunları yalıtmak için **Bağlantılara odaklan** seçeneğini belirleyin. Kayıtlı kanıtlar için **Bağlantılar** sekmesini açın. Bir kart bir rotayı engellerse ilişkisi bu listede kullanılabilir olmaya devam eder.

Bir düğüm seçmek, geniş pencerelerde grafiğin yanında bir denetçi, dar pencerelerde ise kalıcı bir sayfa (modal sheet) açar. Prism sekmeleri kullanılabilir genel bakış, bağlantılar, yapılandırma, metrikler ve günlükler görünümlerini sunar. Yerel uygulamalar için CPU/bellek geçmişi, çekmece açıldığında uydurulan örneklerden değil metrik servisinden gelir. Okumalar yoklama ile güncellenir; kapsamı değiştirmek eski seçimi temizler. Bilinmeyen ana bilgisayar kapasitesi bir gösterge (gauge) olarak işlenmez. Yerel yaşam döngüsü denetimleri Console izinlerini takip eder; uzak uygulamalar ise sahip oldukları yığın üzerinden yönetilmeye devam eder.

### Konteynerler {#containers}

Omnitron çalışma alanındaki `/containers` sayfası, kontrol düzlemi (control-plane) ve atanmamış konteynerler dahil bu denetleyicinin Docker envanterini gösterir. Bir projede **Tüm yığınlar**, o projenin sahip olduğu yerel konteynerleri gösterir ve uzak yığınlarına bağlantı verir. Yerel bir yığın seçimi, tabloyu kayıtlı sahiplik etiketleriyle daraltır. **Yerel toplam** bu kapsamdaki satırları sayar.

Uzak veya küme (cluster) yığını seçmek, yığın ayrıntı sayfasıyla aynı gözlemleri sunarak düğüme göre gruplandırılmış salt okunur altyapıyı gösterir. Kullanılabilir her satır, bildirilen portları, yaşam döngüsü, sağlığı ve kurulumuyla birlikte servisi ve konteyneri gösterir. Bir düğüm boş bir envanter raporlayabilir. Kullanılamayan bir envanter, kapsamını ve bildirilen herhangi bir nedeni gösterir. Çalışma zamanı durumu henüz gözlemlenmemiş bildirimleri incelemek için **Yapılandırılmış servisler** bölümünü genişletin.

Doğrudan erişim, eksik yığın konumlarını paylaşılan proje deposu üzerinden yükler. Bilinmeyen konumlar bir yükleme durumu gösterir; başarısız okumalar hatayı açıklar ve Yeniden Dene (Retry) seçeneğini sunar. Sayfa, kullanılamayan yığın meta verilerini hiçbir zaman uzak yığın bulunmadığının kanıtı olarak ele almaz. Durum çubuğu sürekli yenilemeyi yönetir ve eşzamanlı okuyucular tek bir isteği paylaşır.

Envanter; gözlemlenen durumu, imajı, sağlığı, yayınlanan portları ve kapsamı gösterir. **Bildirilmedi** sağlık durumunu doğrulamaz ve **Hazır değil**, en son yerel konteyner yoklamasını (`probeIssue`) toplam Docker sağlığından bağımsız olarak inceler. Ana bilgisayar birim (volume) marjlarını, MinIO yazma limitlerini (eski tahminlerin yeniden kullanılamaması için süresi dolmuş anlık görüntü korumalarıyla) ve etkin veya duraklatılmış depolama toplu iş rezervasyonlarını incelemek için **Alanı kontrol et** seçeneğini açın. Bir satırdan günlükleri inceleyin. Başlatma, durdurma, kaldırma ve günlük yükleme işlemleri her değişikliği incelenen konteynerin tam Docker kimliğine (`expectedContainerId`) bağlar, etkilenen konteynerde ilerlemeyi gösterir, yenilemeler boyunca onaylanmamış yanıtları uzlaştırır ve eski bir tıklamanın yeniden oluşturulan bir konteyner üzerinde işlem yapamaması için eşzamanlı yinelenen eylemleri önler. Bir yaşam döngüsü isteğinden sonra Console, başka bir eylemi etkinleştirmeden önce gözlemlenen envanteri yeniler. Zaman aşımı veya bağlantısı kesilmiş RPC, onayın alınamadığı anlamına gelir: işlem zaten tamamlanmış olabilir. Console bu belirsizliği gösterir ve değişikliği asla otomatik olarak yeniden oynatmaz. Yenileme de başarısız olursa tablo son envanteri ayrı bir okuma hatasıyla korur; yeniden denemeden önce mevcut durumu inceleyin. Diğer hatalar bildirilen nedenlerini korur. Yaşam döngüsü eylemleri hâlâ rollere ve sahipliğe uyar. **Salt okunur** göstergesi küme veya platform kısıtlamalarını açıklar; nedeni incelemek için üzerine odaklanın.

### Dağıtımlar {#deployments}

Projeler genelindeki aktarımları ve kaydedilen başlatmaları görmek için sistem çalışma alanında **Dağıtımlar** bölümünü açın. Tabloyu daraltmak için bir proje veya yığın seçin. Sahibi bilinen kayıtlı bir yığın, o projenin yığınına bağlantı verir. Geçerli durumunu incelemek için **Yığınlar**, bir derleme seçmek için **Sürümler** veya tam olay geçmişi için **Denetim** bölümünü açın.

Varsayılan tablo, kaydedildiğinde kaynağı, aktörü ve sürümü dahil olmak üzere yığın başına en son kaydedilen başlatmayı gösterir. Şu anda neyin çalıştığını kanıtlamaz. Ayrı eski uygulama tablosu, istenen sürüm etiketleri ve başarı durumları bir yapı çıktısı dağıtımı oluşturmamış daha eski kayıtları korur. Eski değişiklik yolu hem RPC'de hem de Console'da devre dışı bırakılmıştır; dağıtım veya önceki bir sürüme dönmek için sürüm/yığın iş akışını kullanın.

Aktarım gözlemleri, içe aktarılan yapılandırmalar dahil olmak üzere seçilen projeyi ve yığını izler. Her satır düğümü, uygulamayı, son aşamayı ve tanılama iletisini gösterir. **Aktarım ayrıntıları** işlem kimliğini, gözlem zamanını ve varsa sürüm kimliğini sunar. Eski veya kesintiye uğramış bir gözlem, tamamlanma durumunun bilinmediğini gösterir. Daha önceki denetleyiciler ilişkilendirilmemiş gözlemler döndürebilir; bunlar için ayrı bir genişletilebilir liste bulunur. Sayfa yalnızca geçerli kullanıcı için izin verilen görünümleri ister. CLI aynı gözlemleri `omnitron stack progress` aracılığıyla sunar.

### Uyarılar {#alerts}

Tüm çalışma alanlarındaki uyarıları görüntülemek için genel gezinme menüsünden **Uyarılar** bölümünü açın. Durum çubuğu tetiklenen uyarı sayısını gösterdiğinde, doğrudan `/alerts#firing` adresindeki **Etkin Uyarılar** bölümüne gitmek için onu seçin. Bu, bir proje çalışma alanından da çalışır. Durum çubuğu bağlantısı uyarı özetini, etkin uyarıları ve kuralları okuma izni gerektirir.

Masaüstü ve sesli bildirimler etkin uyarı okuma iznini kullanır. İlk başarılı okuma halihazırda tetiklenmiş olanları kaydeder. **Ayarlar** bölümünde seçilen önem derecesindeki veya üzerindeki sonraki uyarılar, arka plan sekmesi dahil herhangi bir sayfadan size bildirim gönderebilir. Erişimi iptal etmek veya oturumu kapatmak bekleyen okumaları atar. Yeni yetkilendirilmiş bir oturum, kendi etkin uyarılar listesiyle başlar.

Etkin liste, önem derecesi, iletisi ve tetiklenme zamanıyla birlikte en son tetiklenen en fazla 100 uyarıyı gösterir. Onaylanan bir uyarı, çözülene kadar listede kalır. Siz bağlantıyı açmadan önce uyarılar temizlenirse, bölümde etkin uyarı olmadığı gösterilir. Bir uyarıyı onaylamak ve kuralını düzenlemek için ayrı ayrı ilgili izin gerekir; kural güncellemeleri ve silme işlemleri iyimser bir `expectedRevision` değeri iletir, böylece eşzamanlı düzenlemeler sessizce birbirinin üzerine yazmak yerine temiz bir şekilde başarısız olur.

Birleşik bir **Bildirimler** çekmecesi (Prism'in `NotificationCenter` bileşeniyle oluşturulmuştur) uyarı ve akış bildirimlerini tek bir akışta birleştirir ve hesap başına özel okundu bilgilerini `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` ve `daemon.inbox_changed` anlık olayı aracılığıyla sekmeler arasında senkronize eder. İnceleme iletişim kutuları Prism'in `ReviewDialog` bileşenini kullanır; böylece uzun envanterlerde kaydırma yapılırken başlıklar ve onay eylemleri görünür kalır.

### İş Hatları {#pipelines}

Tanımları düzenlemek için **İş Hatları** bölümünü, kaydedilmiş bir çalıştırmanın adımlarını incelemek için **Çalıştırmalar** bölümünü açın. Seçilen çalışma alanı tanımları geçerli hedeflerine göre, çalıştırmaları ise kabul sırasında kaydedilen hedeflere göre filtreler; çalıştırmaları doğrudan arayabilir ve her çalıştırmanın özgün otomasyon adını hedef kapsamıyla birlikte inceleyebilirsiniz. Birden fazla yığında hedefleri olan bir tanım, eşleşen her çalışma alanında görünür. Yalnızca bir proje içeren eski bir makbuz, o proje için **Tüm yığınlar** altında görünür. Sonraki sayfalardaki başarısız okumalar `AdminDataTable` içinde geçerli `page` değerini korur, böylece **Önceki sayfa** erişilebilir kalır.

**Çalıştırmayı iptal et**, operatörlere iptal sonrasında uzak bir işlemin devam edebileceğini ve iptalin uzak değişiklikleri geri almadığını hatırlatan bir iptal öncesi uyarısı görüntüler. İptal RPC yanıtı kaybolursa veya başarısız olursa, Console özgün çalıştırma kimliğini ve iş hattını yeniler (iptali asla otomatik olarak yeniden denemez) ve düğümdeki uzak işi kontrol etmeleri için bir uyarıyla birlikte gözlemlenen durumu veya erişilemezliği gösterir. Hem çalıştırma geçmişi satırları (ayrıntı erişimi olmasa bile) hem de çalıştırma ayrıntıları `cancelling`, `cancelled` ve `interrupted` durumundaki çalıştırmalar için uzak iş kontrolü uyarısı gösterir. Herhangi bir adımı `remoteOutcome === 'unconfirmed'` bildiren çalıştırmalar uyarı durumuna düşer, derleme ve dağıtım onay makbuzlarını tutar (dağıtım etkinliğinde **Onaylanmamış** gösterir), onaylanmamış derleme adımlarını son tamamlanan derleme adımının dışında bırakır ve adım sonuçlarını etiketler (`· Script exited`, `· Remote command exited` veya `· Remote command unconfirmed`). Kesintiye uğramış bir çalıştırmadan hedefi kontrol etmek için **Uzak makbuzları incele** veya incelenen işi sürdürmek için **Kalan adımlara devam et** seçeneğini kullanın. Arka plan yoklaması çalıştırmayı etkin bir filtreden kaldırdığında çalıştırma ayrıntısı çekmecesini kapatmak klavye odağını çalıştırma geçmişi tablosu görünüm alanına (veya arama alanına) geri yükler ve `prefers-reduced-motion: reduce` altında kaydırma animasyonunu atlar.

### İzlemeler {#traces}

`/traces`, `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` ve `OmnitronTraces.getServiceMap` tarafından desteklenen sistem kapsamlı dağıtık izleme görüntüleyicisidir. Bir günlük girişinin `traceId` değerinden gezinmek, gezinme bağlamını korurken eşleşen izlemeleri tek bir sorguda doğrudan açar ve yükler. İzleme listesi her 15 saniyede bir `queryTraces` yoklaması yapar (izleme ayrıntısı iletişim kutusu açıkken duraklatılır; araç çubuğu düğmesi veya `R` ile el ile yenilenebilir).

Son izleme listesini (`AdminDataTable` üzerinden sayfa başına 10 satır olarak sayfalanan en fazla 50 eşleşen izleme) **Hizmet**, **İşlem** ve **Min. süre (ms)** ölçütlerine göre filtreleyin veya tek tıklamayla tüm filtreleri sıfırlayın. Bir izleme satırı seçmek, her span'in hizmetini, işlemini, göreli zaman çizelgesi çubuğunu, süresini ve `ok` / `error` durum etiketini gösteren **`TraceTimeline`** bileşenini işleyen kalıcı bir **İzleme ayrıntıları** iletişim kutusu açar. Listenin üzerinde, **Hizmet haritası** varsayılan olarak açma/kapatma düğmesinin arkasında daraltılmış durumdadır; genişletildiğinde kendi 15 saniyelik `getServiceMap` yoklamasını çalıştırır ve kaynaktan hedefe çağrı sayılarını, ortalama gecikmeyi ve hata yüzdesini (`row.errorRate > 0` olduğunda vurgulanır) tablolaştırır.

### Düğümler {#nodes}

`/nodes` — filo düğüm envanteri. Düğüm başına:
- Durum, ana bilgisayar adı, son görülme zaman damgası.
- Çalışma süresi çubuğu (90 günlük yeşil/sarı/kırmızı segmentler — `getUptimeBar` tarafından desteklenir).
- Kaydedilen en son sağlık denetimi zamanı, daha yavaş olan geçmiş toplama işleminden bağımsız olarak düğüm durumuyla birlikte yenilenir. Kullanılamayan bir geçmiş okuması son kanıtı korur ve bir uyarı gösterir.
- SSH bağlantı testi.
- Düğüm başına eylemler: boşaltma (drain), kaldırma, düzenleme.
- Bir düğümün ana bilgisayarını, SSH bağlantı noktasını, kullanıcısını veya kimlik doğrulama yöntemini düzenlemek, girilmiş tüm SSH kimlik bilgisi taslaklarını temizler ve yeni hedef için listelenen bir anahtar veya parola açıkça seçilene kadar **Kaydet** düğmesini engeller; keşfedilen anahtarlar asla otomatik olarak seçilmez. Bir düğümü yeniden adlandırmak depolanan kimlik bilgilerini korur. Şifreli bir anahtarı değiştirmek, ya yeni bir parola tümceciği gerektirir ya da depolanan parola tümceciğini kaldırma seçeneğinin açıkça işaretlenmesini gerektirir. Anahtar keşif erişimini kaybetmek yalnızca anahtar ve parola tümceciği alanlarını temizler.
- **Tanıla** küme katılımını, sağlıksız düğüm uygulamalarını (eski başarılı sonuçları güncelmiş gibi sunmak yerine bayat hazırlık denetimlerinin süresini dolmuş sayarak) ve o arka uç tarafından duyurulan alıcı işlemlerini bildirir; sağlıksız düğüm filtreleri kapsamlı tanılamalar incelenirken odağı korur. Daha eski bir arka plan programından eksik katılım kanıtı bilinmiyor olarak gösterilir.

- **Omnitron Kur** (`InitialInstallDialog`, `OmnitronNodes.installInitialNode` / `getInitialNodeInstall`): etkin Omnitron bulunmayan, yerel olmayan ve bağlantısı kesilmiş Linux x86-64 düğümlerinde `admin` kullanıcılarına gösterilir (bir istek sürerken **Kurulum durumu** görünümüne geçer). İletişim kutusunu açmak, herhangi bir değişiklik yapmadan denetleyicinin mevcut `InitialNodeInstall` kaydını pasif olarak okur; **Kur** işlemini onaylamak yalnızca kayıtlı `nodeId` değerini ve istemci tarafından oluşturulan bir UUIDv4 istek kimliğini gönderir (asla yollar, komutlar, hesaplar veya URL'ler göndermez) ve hiçbir uygulama kurmaz. Denetleyici, kendi temiz commit'inin yayımlanmış Linux x64 `v24.10.0` dağıtımını (`xec publish-initial-runtime`) seçer, paketleri/hesabı/diski/systemd'yi denetler, `Owner PID`, `Guardian PID` ve `Backend PID` ile birlikte yönetilen güncellemeleri kurup doğrular ve önyükleme başlatmayı etkinleştirir. İletişim kutusu etkin isteği sekme başına `sessionStorage` içinde izler (güvenli bağlam gerektirir), her 2 saniyede bir aşamalar arasında (`inspecting` → `preparing` → `transferring` → `installing` → `registering` → `starting` → `verifying` → `ready` / `blocked`) yoklama yapar, yalnızca hazırlık öncesi `retryable: true` reddinde **Yeniden dene** sunar, daraltılabilir **Kurulum ayrıntıları** (`Node`, `Request`, `Commit`, `Artifact SHA-256`, `Updated`) bölümünü korur, kapatıldığında etkin kurulumu muhafaza eder (yeniden açıldığında özgün denetleyici kaydını okur), uyarılarda/engellemelerde **Durumu kontrol et** seçeneğini sağlar ve tamamlandığında düğüm dizinini otomatik olarak yeniler.

**Düğümler → Yönetilen arka uç güncellemeleri** bölümünde bir yönetici derlemeyi ve sunucu sırasını seçer. **Denetleyici kataloğundan hazırla**, eşleşen mühürlü bir çalışma zamanını her sunucuya dağıtır. Hazırlık hemen bir bağlantı döndürür ve **Sahip ve geri alma ayrıntıları** altında yeterlilik ilerlemesini, canlı geçen süre sayacını, **Ön kontrolde güncel** etiketlerini ve `preflightSelectionRevision` değerini gösterir. **İncelenen planı uygula** seçeneğini seçmeden önce her sunucunun adayını, sahibini ve geri alma hedefini inceleyin. Dar düzenler uzun yayılım ve hedef durum etiketlerini (`multilineChipSx`) kaydırır, **Durumu kontrol et** düğmesini **Son yayılım** öncesine yerleştirir ve gönderim sırasında **İncelenen planı uygula** veya **Düğüm durumunu uzlaştır** devre dışı kalmadan ya da kaybolmadan önce klavye odağını **Yönetilen arka uç güncellemeleri** başlığına taşır (basılı tutulan bir Enter tuşunun bitişik bir denetimi etkinleştirmesini önler). Yinelenen veya boş `?rollout=` URL parametreleri bir **Son yayılım** sıfırlamasıyla reddedilir; sekme başına `sessionStorage` + devam eden işlem koruması uzlaştırma sırasında yinelenen planlama/uygulama tıklamalarını engeller, eski veya geriye giden makbuzları (`discardSuperseded`) atar, **Durumu kontrol et** ve **İsteği izle** denetimlerini sunar ve bir yayılım uç duruma ulaştığında düğüm tablosunu otomatik olarak yeniler. İzleyiciler nelerin tamamlandığını ve yürütmenin nerede durduğunu görmek için makbuzu yeniden açabilir. Yapı çıktısı hazırlama, CLI komutları ve kurtarma için [filo devri](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) belgesine bakın.

### Yedekler {#backups}

Herhangi bir değişiklik (mutasyon) çalıştırmadan yedekleme kapsamını, arşiv kayıtlarını ve işlem alındılarını incelemek için **Altyapı → Yedekler** (`/backups`, sistem kapsamı) sayfasını açın. Sayfa, `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` veya `OmnitronBackups.listOperations` izinlerinden en az birini gerektirir. Hem **Yedekler** (`/backups?tab=archives|operations`) hem de **Ayarlar** (`/settings?tab=sessions|security|notifications`) yer imlerine eklenebilir `?tab=` URL'lerini, tarayıcı Geri/İleri geçmişini ve izne duyarlı geri dönüşü (fallback) destekler; **Ayarlar**, etkin oturumları isteğe bağlı olarak yükler. Her sekme açıldığında manuel bir **Yenile** düğmesiyle bağımsız olarak yüklenir ve bir okuma başarısız olursa önceki satırları gizler:

- **Kapsam** (`getBackupStatus`): kabul duraklatma veya onaylanmamış işlem uyarıları, yapılandırılmış zamanlamalar (sonraki çalıştırma, son geçiş sonucu, hatalar, atlanan ve hariç tutulan sayıları), zamanlanmış hariç tutmalar ve yığın (stack) bazında kapsam.
- **Arşivler** (`listBackups`): köken (origin), veritabanı, bucket veya arşiv kimliğine göre aranabilir, UTC tarihi ve boyutunu içeren ve eski kaydedilmemiş kökenler ile nesne gövdesi (object-body) kapsamını açıkça belirten tablo.
- **İşlemler** (`listOperations`): işlem kimlikleri ve `Reviewed · outcome still unknown` durumları dahil olmak üzere bekleyen ve incelenmiş yedekleme/geri yükleme alındıları.

Görüntülenen arşiv kayıtları ve zamanlama adları denetleyici (controller) dizininden gelir; hedefe erişilebilirliği doğrulamaz veya geri yüklemeye hazır olduğunu kanıtlamaz. Değişiklikler ve operasyonel kurtarma için [`omnitron backup`](./cli.md#backups) komutunu kullanın.

### Projeler {#projects}

`/projects`, sekme görünür olduğu sürece her 15 saniyede bir yenilenen ve üst çubuktaki çalışma alanı değiştirici tarafından yansıtılan sistem kapsamlı proje kayıt defteridir. Kayıtlı projeleri ada veya yola göre arayın; her kart projenin görünen adını ve kayıt tanımlayıcısını, etkin ve toplam kayıtlı yığın (stack) sayılarını (birincil ve içe aktarılmış yapılandırma kaynaklarını ayırarak), mutlak dizin yolunu, etkin yığınları ve kayıt yaşını gösterir; kartı seçmek o projenin çalışma alanını açar. Kayıt düzenlemeleri, proje üst verileri eşzamanlı olarak değiştiğinde bayat (stale) incelemelere karşı koruma sağlar.

Kullanılabilir eylemler `OmnitronProject` izinlerini izler:

- **Proje oluştur** (`reviewProjectCreation` ve `createProject`) — incelenmiş bir başlangıç projesinin iskeletini oluşturur.
- **Mevcut projeyi ekle** (`addProject`) — bir Omnitron yapılandırması içeren mevcut bir depo (repository) dizinini (`omnitron init --existing --check` ile önizledikten sonra) kaydeder.
- **Yığınları içe aktar** (`importConfiguration`) — alt dizin yığın yapılandırmalarını seçilen projeye bağlar.
- **Proje ayarları** (`updateProject`) — kayıtlı depo yolunu günceller ve bağlı yığın yapılandırmalarını listeler.
- **Kaydı kaldır** (`removeProject`) — diskteki hiçbir dosyayı veya tutulan kaynağı silmeden projenin kaydını kaldırır; kaldırma işlemi engellendiğinde engelleme nedenlerini (`runningStacks > 0` dahil) gösterir.

### Sistem {#system}

Bir arka plan servisini (daemon) çalıştıran ana bilgisayarı (host) incelemek için `/system` sayfasını açın. **Ana bilgisayar**, rolünüz uzaktan okumalara izin verdiğinde bağlı daemon'ı veya kayıtlı bir mesh düğümünü seçer. Seçili düğüm ve ayrıntı sekmesi URL'de yer alır. Her ölçüm, raporlayan ana bilgisayarı, toplama zamanını ve süreyi belirtir. **Canlı**, sekme görünür olduğu sürece her beş saniyede bir yoklama yapar. Sayıları karşılaştırmak için duraklatın veya tek bir gözlem için **Sistem anlık görüntüsünü yenile** seçeneğini kullanın.

Omnitron 0.4.15 sürümünde, seçili ana bilgisayar bir arıza bildirdiğinde **Depolamayı incele** donanım ölçümlerini açar. **Depolama** sekmesinde donanım durumu ve dosya sistemi kapasitesi birbirinden bağımsız olarak görünür kalır. Bir dosya sisteminde bol miktarda boş alan olsa bile kaç yansı (mirror) üyesinin senkronize olduğunu görebilirsiniz. Bkz. [Bozulmuş bir yansıyı tanılama](diagnostics.md#host-storage-health).

Denetleyici, kimliği doğrulanmış mesh ağı üzerinden seçili düğümden kendi anlık görüntüsünü ister. Her iki ucun da bu okumayı desteklemesi gerekir. Daha eski bir düğüm mesh kimlik bilgisini reddederse sayfa, düğümün adını ve kontrol edilmesi gereken izni belirtir. Bir görüntüleyici (viewer) düğüm seçebilir. Düğüm kimlik bilgisi yalnızca kendi ana bilgisayarı için yanıt verebilir.

CPU yükü, ayrılmış bellek (committed memory), en dolu bağlama noktası (mount) ve ağ aktarım hızı kompakt bir özette paylaşılır. **Genel Bakış**; ana bilgisayar ve daemon çalışma süresini, işlem belleğini, raporlanan derlemeyi ve genişletilebilir çekirdek başına yükü içerir. **Depolama**, raporlanan tüm bağlama noktalarını kullanım oranına göre kullanılabilir baytlarıyla birlikte listeler. **Ağ**, raporlanan harici arayüzleri her iki IP ailesi ve bağlantı hızıyla birlikte listeler. Güncellenmiş eşlerde (peer) örnekler kullanılabilir hale geldiğinde hız, etkin harici arayüzleri toplar. Daha eski eşler ise orijinal ağ örnekleme kapsamlarını raporlar.

Kısmi bir anlık görüntü, eksik olan her toplayıcıyı ve nedenini adlandırır. Kullanılamayan bir eş, bir uyarı ile kendi son gözlemini korur. Ana bilgisayar değiştirmek önceki ölçümü temizler. 15 saniyeden eski bir anlık görüntü bayat (stale) olarak işaretlenir. 15 saniyeden fazla ileride olan uzak bir saat ayrı olarak raporlanır. CLI ve ajanlar aynı anlık görüntüyü `omnitron --json system --node <id>` komutuyla alabilir.

### Pano Oluşturucu {#dashboard-builder}

`/dashboard-builder` sayfasını açın, bir pano seçin ve ardından **Düzeni düzenle** seçeneğini seçin. **Panel ekle**, uygulama sayılarını ve kaynak toplamlarını, tutulan CPU veya bellek geçmişini, hataları ve yeniden başlatmaları, denetleyici çalışma zamanını veya tetiklenen uyarıları seçmenize olanak tanır. Başlığı, genişliği ve isteğe bağlı tam uygulama adını ayarlayın. Bir uygulama paneli seçilen projeyi ve yığını izler. Denetleyici panelleri kapsamlarını açıkça belirtir.

Bir paneli düzenlemek, öne veya arkaya taşımak (eşzamanlı düzen değişikliklerine karşı çakışma korumalı doğrudan klavye taşımaları dahil) ya da kaldırmak için panel seçeneklerini kullanın. Bu eylemler klavyeden çalışır. Kartlar dar ekranlarda tek sütuna akacak şekilde yeniden düzenlenir. Bir grafiğin **Veri** eylemi, arkasındaki kesin gözlemleri açar. Geçmiş grafikleri, orijinal zaman damgalarıyla tutulan örnekleri kullanır. Eksik örnekler boşluk bırakır. Kullanılamayan bir kaynak veya eksik izin etkilenen panelde görünür. Başarısız bir uyarı isteği sıfır sayısına dönüştürülemez.

**Canlı** duraklatılmışken başka bir veri kaynağı veya geçmiş penceresi seçmek bunu bir kez okur. **Yenile** başka bir gözlem ister.

**Pano seçenekleri → Ayarlar** adı, yenileme aralığını ve geçmiş penceresini değiştirir. **Yeni pano** boş bir pano başlatır. **Çoğalt** bağımsız bir düzen oluşturur. **Düzeni dışa aktar** ve **Düzeni içe aktar**, tarayıcılar arasında sürümlenmiş JSON aktarır. İçe aktarmalar düzeni doğrular ve ayrı bir pano oluşturur. Düzen değişiklikleri bu tarayıcıda kaydedilir. Depolama bir yazma işlemini reddederse kapatmadan önce oturum düzenini dışa aktarın. Belge, panel tanımlarını ve filtrelerini içerir. Ölçümler ve izinler alıcı Console'dan gelir.

### Ayarlar {#settings}

`/settings`, oturum açmış hesap ve tarayıcıya yerel uyarı tercihleri için dört Prism sekmesi kullanır:

- **Genel** — mevcut hesap profilini (kullanıcı adı, görünen ad, rol, kullanıcı kimliği) **Arka uç çalışma zamanı** (`BackendRuntimeCard`) kartıyla birlikte görüntüler.
- **Güvenlik** — `OmnitronAuth.changePassword` çağrılmadan önce istemci tarafında `consolePasswordError` ile doğrulanan self-servis parola değişikliği.
- **Oturumlar** — `OmnitronAuth.getActiveSessions` üzerinden etkin oturumları listeler, `current` oturumu işaretler, geçerli olmayan tekil oturumları `OmnitronAuth.signOut` aracılığıyla iptal eder ve birden fazla başka oturum etkinken **Diğer Tümünü İptal Et** seçeneğini sunar.
- **Bildirimler** — masaüstü bildirimleri (etkinleştirildiğinde tarayıcının `Notification` iznini ister), sesli uyarılar ve minimum önem eşiği (`ALERT_SEVERITIES`: `info`, `warning`, `critical`) için tarayıcıya yerel (`localStorage`) anahtarlar.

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

Erişim belirteci (token), `sessionStorage` içinde `omnitron_token` anahtarı altında tutulur (Prism'in `SessionTokenStorage` sınıfı aracılığıyla). Oturumu kapatma bunu temizler ve `OmnitronAuth.signOut({ sessionId })` çağrısını yapar. `signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` yöntemleri anonim aktarım erişimi bildirir. Oturum kimlikleri taşıyıcı (bearer) kimlik bilgileri olarak kalır; kimliği doğrulanmış oturum kapatma ek olarak sahipliği kontrol eder.

## Arayüzde RBAC {#rbac-in-the-ui}

Web uygulaması, daemon'ın üç insan rolünü (`viewer`, `operator`, `admin`) `OmnitronAccess.describe()` aracılığıyla kullanır. Yanıt, etkin RPC dekoratörlerinden ve yetkilendirme kurallarından oluşturulur. Tarayıcıda bağımsız olarak sürdürülen bir rol matrisi yoktur.

| Yüzey | Davranış |
| --- | --- |
| Gezinme ve korumalı sayfalar | Yalnızca destekleyen okuma yöntemi izni verildiğinde gösterilir (`/audit` hem `OmnitronAudit.available` hem de `OmnitronAudit.list` gerektirir; proje `/pipelines` için `OmnitronPipelines.listWorkspace` gerekir; `/backups` için herhangi bir `OmnitronBackups` okuma izni gerekir) |
| Değişiklik (mutasyon) kontrolleri ve iletişim kutuları | İlgili RPC yeteneği mevcut olmadığında gizlenir |
| Erişim | Mevcut hesabın yöntem izinlerini gösterir; yönetici hesap kontrolleri kendi izinlerini gerektirir |
| SSH çalışma alanı | Yalnızca yöneticiye açıktır; her işlemde canlı oturum ve sahiplik kontrolleri yapılır |
| Ayarlar | Mevcut hesap/oturum tercihleri ve parola değişiklikleri |

`useAccess()` ve `Can`, tiplenmiş `service.method` yeteneklerini tüketir; `AccessBoundary` ise Prism'in yalnızca koruma (guard-only) kimlik doğrulama girişini kullanır. Eksik veya başarısız doğrulama hiçbir izin vermez. Daemon her isteği bağımsız olarak zorunlu kılar. Sınırlar ve genişletme noktaları için [Console erişimi](./access.md) belgesine bakın.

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

Kanallar `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` vb. — bilinmeyen adlar `400 Bad Request` döndürür) listesine göre doğrulanır ve `unsubscribe()` çağıran eşin aboneliğini serbest bıraktığı için hiçbir argüman almaz. Console, tek bir Netron API'si için iki aktarım (transport) kullanır. `OmnitronLogs.queryLogs` ve `OmnitronNodes.getKernelRollout` gibi tiplenmiş çağrılar `/netron/` altındaki HTTP aktarımını kullanır (belirsiz aktarım kesintilerini onaylanmış başarısızlıklardan `@omnitron-dev/omnitron/dto/services` içindeki `isLostRpcAcknowledgement` ile ayırt eder). İtme (push) olayları `/ws` adresindeki WebSocket aktarımını kullanır. Tarayıcı, Netron eşinin kimliğini doğrular ve `OmnitronEvents` üzerinden abone olur.

Web uygulaması, paylaşılan gerçek zamanlı depoyu besleyen tek bir `DaemonWsClient` (`src/netron/ws-client.ts`) üzerinden abone olur. Durum çubuğu; Erişim, Dosyalar veya Terminal'e doğrudan giriş dahil olmak üzere kimliği doğrulanmış Console boyunca bir abonelik tutar. Sayfa abonelikleri aynı bağlantıyı paylaşır; bir sayfadan ayrılmak durum çubuğunun bağlantısını kesmez.

**Canlı**, hem kimlik doğrulamanın hem de olay aboneliğinin başarılı olduğu anlamına gelir. **Yoklama**, itmenin kullanılamadığı ve sınırlı yoklamanın güncellemeleri sağladığı anlamına gelir. Son tüketiciyi serbest bırakmak bağlantı durumunu hemen sıfırlar; önceden bağlanmış bir sayfa geride bayat bir Canlı göstergesi bırakamaz. Oturum kapatma ve iptal edilen oturumlar aboneliklerini kapatır. Bu kurallar yetkili her rol için geçerlidir.

## Derleme / çalışma modları {#build--run-modes}

### Geliştirme modu {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC istemcisi göreli bir `baseUrl` kullanır; bu nedenle Vite geliştirme sunucusu bunun için daemon'a proxy yönlendirmesi yapar (bkz. `vite.config.ts`): `/netron/*` → `http://localhost:9801` (daemon HTTP) ve `/ws` → `:9802` portundaki daemon Netron WebSocket aktarımı. Daemon halihazırda çalışıyor olmalıdır (`omnitron up`).

Geliştirme sunucusu kasıtlı olarak `9800`–`9803` aralığının dışında, `9810` portunda çalışır. Eskiden daemon'ın WebSocket portu olan `9802`'yi istiyordu; bu yüzden iletişim kurmak için var olduğu daemon çalışırken başlatılamıyordu ve kendi `/ws` proxy'si de yine kendisine yönleniyordu. Üretim derlemesinde kullandığınız aynı hesapla oturum açın — `001_initial_schema` migrasyonu, ilk daemon başlatılışında parolası `admin` olan tek bir `admin` kullanıcısı oluşturur ve dış erişime açmadan önce bu parolanın Ayarlar → Güvenlik üzerinden değiştirilmesi gerekir. Bu başlangıç kimlik bilgisi kullanımda olduğu sürece Console başlangıcı loopback adresine geri düşer. Bir master, kimlik bilgisi denetimi bu başlangıç parolasının artık kabul edilmediğini doğrulayana kadar herkese açık TCP/HTTP/WebSocket kaydını reddeder; denetimin erişilemez olması da yayınlamayı reddeder.

### Üretim derlemesi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Derlenen paket `webapp/dist/` dizinine çıkar. Doğrudan daemon tarafından sunul**maz** — `omnitron webapp start`, `dist/` dizinini bağlayan, bunu `:9800` üzerinde sunan ve `/netron/*` isteklerini daemon'ın HTTP dinleyicisine (`:9801`), `/ws` isteklerini ise WebSocket aktarımına (`:9802`) ters proxy ile yönlendiren bir `omnitron-nginx` konteyneri başlatır.

Çalışan bir nginx konteyneri bu dizini doğrudan okuyabilir. Console trafik sunarken doğrulama yapmak için Omni depo kök dizininden [izole derlemeyi](#publishing-console-updates) kullanın. Çıktı dizini yeni olmalıdır.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Bir değişiklik yeni RPC servisleri eklediğinde backend ve frontend'i birlikte etkinleştirin. `OmnitronAccess` ve `OmnitronTerminal` master başlangıcı sırasında kaydedilir; tarayıcı varlıklarını kopyalamak bunları etkinleştiremez. Daemon yeniden başlatmasını denetlenen iş yüklerine göre planlayın, yeni servisleri CLI üzerinden doğrulayın ve ardından sunulan varlıkları değiştirin. Geri alma işlemi için önceki frontend'i erişilebilir durumda tutun.

Yeniden başlatmadan önce yalnızca toplam çevrimiçi sayısını değil, her uygulamanın durumunu ve alt süreç (child-process) durumunu kaydedin. Yerel çalıştırılabilir dosyaların hâlâ mevcut olduğunu, kurulu bağımlılık grafiğinin hedeflenen Titan örneğini çözümlediğini ve değişmez çalışma zamanı denetimlerinin geçtiğini kontrol edin. Uzun süre çalışan süreçler, diskteki bağımlılıkları temiz bir başlangıçla uyumsuz hale geldikten sonra bile sağlıklı görünmeye devam edebilir.

Önceki backend'i, frontend'i, yapılandırmayı, tutarlı veritabanı anlık görüntüsünü, kilit dosyalarını (lockfile) ve gerçek bağımlılık çıktılarını koruyun. Tek başına bir kaynak revizyonu veya karma (hash) manifesti, arşivlenmemiş ve geliştirme bağlantılı bir çalışma zamanını yeniden oluşturamaz. Yeni bağımlılıkları kabul etmek için bir deneyin eski bütünlük karmasını değiştirmeyin; ayrı bir devam kaydı oluşturun ve önceki sonuçlarını saklayın.

Etkinleştirmeden sonra `omnitron access show` ile etkin izinleri doğrulayın, önceden çalışan her süreci temel referansla (baseline) karşılaştırın ve süreç durumuna ek olarak uygulama sağlığını kontrol edin. Yönetici (admin), operatör (operator) ve izleyici (viewer) görünümlerini, oturum iptalini ve bağımsız olarak doğrulanan bir SSH bağlantısını test edin. Güven değişikliklerinin ve terminal yaşam döngüsü olaylarının Denetim (Audit) kayıtlarında göründüğünü doğrulayın. Doğrulamadan sonra geçici test hesaplarını kaldırın ve test kabuklarını kapatın.

### Web uygulamasını açma {#open-the-webapp}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | Paketi derle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Statik dosyaları ve ağ geçidini sunan `omnitron-nginx` konteynerini başlat (`-f`/`--force` yeniden oluşturur) |
| `omnitron webapp stop` | Nginx konteynerini durdur ve kaldır |
| `omnitron webapp status` | Console konteynerinin çalışıp çalışmadığını / sağlıklı olup olmadığını raporla |
| `omnitron webapp open` | Çalışan web uygulamasını sistem tarayıcısında aç (durmuşsa önce başlatır) |

Tüm Console yaşam döngüsü komutları, ilerleme metni olmadan tek bir yapılandırılmış sonuç üreten `--json` bayrağını destekler. Başarılı bir başlangıçtan sonraki başarısız bir takip adımı, Console'un yeniden durdurulduğunu ima etmek yerine `outcome: "applied"` olarak raporlanır. Gözlemlenen konteyner durumunu incelemek için `omnitron --json webapp status` komutunu kullanın; bkz. [CLI çıktısı ve yaşam döngüsü sonuçları](./cli.md#webapp-console-ui).


## Proje değiştirici {#project-switcher}

Üst bilgi (header), geçerli URL tarafından adlandırılan çalışma alanını gösterir. Bir projeyi yeniden ziyaret etmek için çalışma alanı menüsünü kullanın. Başka bir projeye giden bir bağlantıyı açmak, yeni bir sekmede bile sizi kaynağın sahibine götürür. Tarayıcının Geri düğmesi önceki adrese ve onun yığın filtresine döner.

## Boş ve erişilemeyen veriler {#empty--error-states}

Sıfır kayıtla tamamlanan bir envanter boş durum (empty state) gösterir. İlk okuma hatası, kendi hatasını ve yeniden deneme eylemini görüntüler. Önceki başarılı bir okumanın ardından yenileme başarısız olduğunda, son gözlemi koruyan sayfalar bunu bayat (stale) olarak etiketler. Erişim reddi, etkilenen görünümdeki korumalı okumaları temizler. Önceki görünümden geç gelen bir yanıt burayı yeniden dolduramaz. Yeniden denemeden önce geçerli çalışma alanını ve izni kontrol edin.

## Performans özellikleri {#performance-characteristics}

- **Kod bölme (Code-splitting)** — her sayfa `React.lazy` ile yüklenir.
- **HMR** — Vite + SWC; geliştirme modunda anlıktır.
- **Yoklama (Polling) + itme (push)** — sayfalar belirli aralıklarla daemon'ı yoklar ve paylaşılan `zustand` gerçek zamanlı deposu itilen olayları uygular; TanStack/React Query önbellek katmanı yoktur. `usePolledResource` ve `usePollingEffect`, yoklamayı `useLayoutEffect` içinde bağlar (geri çağırım referanslarını yalnızca kesinleşmiş render'lardan sonra güncelleyerek); böylece bir görünüm askıya alındığında veya gizlendiğinde React `<Suspense>` zamanlayıcıları ayırır ve arka plan okumalarını duraklatır, bağlı envanter okuyucuları ise yerleşim aşaması (layout-phase) yoklamaları sırasında kullanılabilir kalır.
- `OmnitronEvents` aboneleri için **WebSocket** — sekme başına bir `DaemonWsClient` soketi.

## Yeni sayfa ekleme {#adding-a-new-page}

1. Sayfayı `src/pages/` altına yerleştirin ve tembel (lazy) rotasını `src/routes/index.tsx` içinde kaydedin.
2. Sayfanın sistem veya proje kapsamını, gerekli RPC izinlerini ve yığın filtresi desteğini `src/routes/navigation.tsx` içinde bildirin. Kenar çubuğu, komut paleti ve rota koruyucusu (route guard) aynı tanımı okur. Kaynaklara giden bağlantılar için paylaşılan çalışma alanı URL oluşturucusunu kullanın.
3. `src/netron/client.ts` içindeki tipli Netron servisi üzerinden okuma yapın. Proje verileri için paylaşılan envanteri ve bağımsız olarak yenilenen okumalar için `usePolledResource` kancasını yeniden kullanın.
4. Doğrudan girişi, çalışma alanı değişikliklerini ve sayfayı kullanabilen en az ayrıcalıklı rolü test edin.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Gizli bilgileri `localStorage` içinde saklamak.** Yalnızca kimlik doğrulama belirtecini (auth token) kullanın; gerçek gizli bilgiler için doğru yer daemon'ın `OmnitronSecrets` servisidir.
- **Abone olmak yerine yoklama (polling) yapmak.** `OmnitronEvents` değişikliği zaten yayımlıyorsa onu kullanın — daemon'ı birçok gereksiz RPC gidiş-dönüşünden kurtarır.
- **`AuthGuard`'ı atlamak.** Her korumalı rota `<AuthGuard>` sarmalayıcısının altında yer almalıdır; sayfa başına özel (ad-hoc) kimlik doğrulama kontrolleri zamanla tutarsızlaşır.
- **Daemon'ı doğrudan `fetch` ile çağırmak.** `src/netron/client.ts` içindeki tipli servis vekillerini (proxy) kullanın — bunlar taşıyıcı belirteci (bearer token) taşır ve daemon DTO'larından uçtan uca tip güvenliği sağlar.

## SSH ve rol yönetimi {#ssh-and-role-administration}

[SSH çalışma alanı](./terminal.md); Xec aracılığıyla bağımsız terminal sekmeleri, bölünmüş görünüm, arama, yapıştırma incelemesi ve paylaşılan bir CLI/backend yaşam döngüsü sağlar. Tembel (lazy) olarak yüklenir ve ilk kullanımdan sonra gezinme boyunca bağlı (mounted) kalır.

[Erişim](./access.md), çalışan daemon'ın ilkesini her insan rolüne gösterir. Yöneticiler hesap oluşturabilir, rolleri değiştirebilir ve oturumları iptal edebilir. Hesap değişiklikleri ve bunların denetim (audit) satırları birlikte işlenir (commit); hesap dizini sorguları hiçbir zaman parola karmalarını veya ikinci faktör gizli bilgilerini döndürmez.

## Kompakt gezinme ve kaydırma {#compact-navigation-and-scrolling}

Console sayfaları konum ve gezinme için tek bir breadcrumb (gezinti yolu) izi kullanır. Gizli bir birinci düzey başlık ve tarayıcı sekmesi başlığı, erişilebilirlik için sayfa adını korur. Üst düzey breadcrumb öğeleri istemci tarafı yönlendirme (client-side routing) kullanır; böylece bölümler arasında gezinirken bağlı çalışma alanları ve bunların SSH oturumları korunur. Sayfa eylemleri gezinti izinin yanında kalır; içerik başlıkları ise kartları ve alt bölümleri tanımlamaya devam eder.

Etkin kenar çubuğu öğesi, açık kaynağın ait olduğu bölümü belirtir. Üst düzey breadcrumb öğeleri, operatörün okuyabileceği envanterlere bağlantı verir. Tarayıcının Geri düğmesi, yönlendiren sayfayı özgün çalışma alanı ve filtresiyle geri yükler.

Uygulama kabuğu kullanılabilir görünüm alanını (viewport) kaplar. Üst bilgisi, gezinme alanı ve durum çubuğu pencere içinde sabit kalırken, sıradan sayfalar ana bölgede kaydırılır. SSH bölmeleri ve topoloji tuvali kendi iç kaydırma davranışına sahiptir. Durum çubuğu dar ekranlarda bağlantı ve uygulama sağlığını korurken ikincil ayrıntıları kademeli olarak gizler. Prism tema belirteçleri (token) terminal arka planı, metin, imleç ve seçim renklerini sağlar.


### İşlemler için geri bildirim {#feedback-for-operations}

Kullanıcı tarafından tetiklenen işlemler, eylemin gerçekleştiği noktada anında yanıt verir. Console'un paylaşılan `OperationStatus` bileşeni işlem adını, ilgili bağlamı ve geçen bekleme süresini gösterir; MUI yükleme düğmeleri yinelenen gönderimleri engeller. On saniyenin ardından durum, hâlâ onay beklendiğini açıkça belirtir. Bunlar ilerleme tahmini değil, bekleme göstergeleridir. Ekran okuyucular, her saniye sesli güncelleme yapmadan işlem durumunu alır; azaltılmış hareket (reduced-motion) tercihlerine saygı duyulur.

SSH bağlantısı kurma/kapatma, dosya açma ve kaydetme, aktarım kontrolleri, hesap ve rol değişiklikleri, yığın (stack) içe aktarmaları, topoloji okuma/planlama/değişiklikleri, otomasyon tanımı kaydetme, sürüm temizliği ve manuel düğüm yenileme işlemleri bu geri bildirimi kullanır. Hatalar, işlemin istendiği iletişim kutusunda veya çalışma alanında kalır. Mutasyonlar otomatik olarak yeniden denenmez. Bir istek zaman aşımı, uzak işlemin başarısız olduğunun veya iptal edildiğinin kanıtı olarak gösterilmemelidir.

Arka plan yenilemesi sırasında geçerli yetkili görünüm, son başarılı okumayı koruyabilir. Açıkça başlatılan bir yenileme kendi bekleme durumunu gösterir. Aktarımlar daemon'dan gelen bayt/dosya ilerlemesini korur; yayınlanmayı bekleyen bir yükleme, yalnızca tüm baytlar iletilmiş olduğu için tamamlandığı anlamına gelmez.

Her yeni eylem için tasarım sözleşmesi aynıdır: anında alındı bildirimi, gerçeği yansıtan bir bekleme durumu, onaylanmış bir sonuç veya eyleme geçirilebilir bir hata ve isteğe bağlı ayrıntılar. Birincil geri bildirimi işlemi başlatan kontrolün yanında tutun; yinelenen başlık şeritlerinden (banner) ve iletişim kutularından kaçının. Bilinmeyen tamamlanma durumu ayrı bir durumdur; asla başarı ya da uydurma bir yüzde değildir. Klavye odağı ve erişilebilir durum duyuruları ek bir etkileşim modu değil, eylemin ayrılmaz bir parçasıdır.

CLI ve ajanlar, Console ile aynı sonuç kategorilerini ve tanılama kimliklerini almalıdır. HTTP RPC'de kararlı sayısal hata kodları; reddedilen erişimi (403), kaybedilen kimliği (401), çakışmaları (409) ve erişilemeyen yetkiyi (503) birbirinden ayırır. Ne bir yükleme simgesi ne de İngilizce bir hata metni bir otomasyon sözleşmesidir.

### Genişletilmiş bir günlük olayını okuma {#reading-an-expanded-log-event}

Genişletilmiş bir olay, seçili satırı ince ayırıcılarla bölünmüş hizalı bir bağlam ve dar bir seviye vurgusuyla tek bir yüzey üzerinde sürdürür. Çok satırlı iletiler satır sonlarını korur ve uzun belirteçler (token) görünüm alanı içinde alt satıra kaydırılır. Dar pencerelerde ileti; zaman, uygulama ve seviye bilgilerinin altına taşınır ve meta veri alanları dikey olarak sıralanır.

Satır üzerinde **Enter** veya **Space** tuşu olayı genişletir. **Escape** tuşu olayı daraltır ve odağı açma/kapama kontrolüne geri döndürür. Uygulama alanları, olay ve yakalama zamanları, kaynak akışı, izleme (trace) ve etiketler bir JSON kartı açmaya gerek kalmadan okunabilir kalır. **Raw event** (Ham olay), yakalama sırası ve alındı meta verileri dahil olmak üzere özgün kaydın tamamını gösterir. **Copy JSON** (JSON kopyala) bu kaydı panoya kopyalar ve pano hatası durumunda seçilebilir metin yedeğiyle durumu bildirir.

### Tablolar, filtreler ve katmanlar {#tables-filters-and-overlays}

Paylaşılan Prism `Table` ve `AdminDataTable` bileşenleri yatay kaydırmayı `TableViewport` içinde sınırlar. Klavye ile kaydırmak için adlandırılmış bir tablo bölgesine odaklanın; `onRowClick` özelliğine sahip satırlar, iç içe bağlantıları veya düğmeleri engellemeden Enter ve Space tuşlarını da kabul eder. Sayfalama, kaydırılan satırların dışında kalır ve kapsayıcısı daraldığında yeniden düzenlenir. `maxHeight` sayfalamayı değil, yalnızca satırları sınırlar. Console, geniş operasyonel tabloların sütunlarını pencereye sıkıştırmak yerine onlara okunabilir bir minimum genişlik verir.

Denetim (Audit), projeler genelindeki kontrol düzlemi eylemlerinin yalnızca yöneticilere açık geçmişidir; çalışma alanı seçicisi onu daraltmaz. Kaynak, eylem ve aktör filtreleri açıkça sunulur. Her satır kompakt bir zaman damgası, eylem, sonuç ve aktör gösterir. Tam zamanı, kaynağı, kökeni ve yapılandırılmış ayrıntıları uygulama günlükleriyle aynı alan oluşturucu üzerinden okumak için satırı tıklayarak, Enter veya Space tuşuyla genişletin. Escape ayrıntıları daraltır. Uzun tanımlayıcılar satır içinde alt satıra kaydırılır.

Aktör rozetleri; **Local client** (özel Unix soketi üzerinden kabul edilen `omnitron-local`, CLI veya MCP), **System** (daemon'ın kendi eylemi), **Service** (başka bir kontrol düzlemi sorumlusu) ve **User** (bir Console hesabı) arasındaki ayrımı korur. Saklanan tam kimlik ayrıntılarda erişilebilir kalır; bir rozet kullanıcı adı uydurmaz veya farklı sorumluları birleştirmez.

**Load older** (Daha eskileri yükle) görünür sayfayı dondurur ve son girdinin kimliğini takip eder. Sunucu, aynı zaman damgasına sahip kayıtları kimliğe göre sıralar ve zaman damgalarını PostgreSQL içinde karşılaştırır; böylece JavaScript'in daha düşük zaman damgası hassasiyeti kayıtların atlanmasına yol açmaz. **Resume** (Devam et) veya **Refresh** (Yenile) en yeni sayfaya döner. Silinmiş bir imleç yenileme gerektirir; erişilemeyen bir geçmiş, sağlıklı bir boş iz olarak gösterilmez. Yapılandırılmış ayrıntılar sınırlandırılır ve kimlik bilgileri hem yazma hem de okuma sırasında — eski kayıtlardaki iç içe diziler dahil — gizlenir. Geçmişteki `[object]` yer tutucuları, hiç saklanmamış bilgileri kurtaramaz.

Erişim (Access) bölümü kompakt bir hesap eylemleri menüsü, daraltılabilir bir rol referansı ve açık bir eşleşme yok durumuna sahip temizlenebilir bir izin araması kullanır. İzinler daemon'dan gelmeye devam eder; görsel düzen değişikliği politikayı değiştirmez.

Formlar ve menüler Prism'in MUI geçersiz kılmalarını (override) devralır. İletişim kutuları `100dvh` kullanarak küçük görünüm alanlarını doldurur; eylem düğmeleri erişilebilir kalırken içerikleri kaydırılır. Uzun menü etiketleri alt satıra kaydırılır, form çiftleri küçük pencerelerde dikey olarak sıralanır ve ikincil hesap eylemleri kapatıldığında klavye odağını kendi tetikleyicisine geri döndürür. Bir işlemi gözden geçirmek için onay iletişim kutusunu açın; yalnızca bir menü veya form açmak işlemi yürütmez.

Çalışma alanı seçimi; satır eylemleri, Select kontrolleri ve bağlam menüleriyle aynı MUI menüsünü ve Prism boşluk düzenini kullanır. Menü grupları simetrik ayırıcı boşluklarına sahiptir ve menü, tek bir klavye bölgesi olarak görünüm alanı içinde kaydırılır. Ok tuşları öğeler arasında gezinir; Home/End tuşları menünün başına ve sonuna ulaşır. **Add project** (Proje ekle) mevcut kayıt formunu açar ve yalnızca `OmnitronProject.addProject` yetkisiyle sunulur; formu açmak tek başına herhangi bir kayıt işlemi yapmaz.

Tüm Console testlerini `pnpm --dir apps/omnitron/webapp test` komutuyla çalıştırın. Bu komut, gerçek topoloji düğüm bağlantı noktaları da dahil olmak üzere paket test paketiyle aynı takma adları (alias) kullanarak hem `test/webapp` hem de aynı konumda bulunan `webapp/src` testlerini içerir.

Console, Prism'den gelen paylaşılan `omnitronTheme` temasını `PrismProvider`'a iletir. Bu tema açık ve koyu yüzeyleri, bileşen geometrisini ve etkileşim durumlarını sağlar.

## Otomasyon çalışma alanı {#automation-workspace}

Yöneticiler görev bağımlılıklarını düzenlemek, çalıştırma hedeflerini seçmek ve bir çalıştırmayı başlatmadan önce kesin tanımı gözden geçirmek için **Pipelines** bölümünü kullanır. Adımlarını ve çıktısını incelemek için kayıtlı bir çalıştırmayı açın. [Pipeline çalıştırma ve kurtarma](./automation.md)

**Flows** kaynakları, kararları ve çıktıları birbirine bağlar. Bir yönetici, seçilen çalışma alanında grafiği etkinleştirmeden önce örnek bir olayı test edebilir ve önerilen etkiyi inceleyebilir. [Olay akışı oluşturma](./flows.md)

**Agent Studio**, yerel abonelik bağlayıcıları aracılığıyla bir operatörü bir ekiple buluşturur. Sistem çalışma alanında bir görüşme, proje başlangıç şablonu önerebilir. Proje çalışma alanında ise sohbet o projeye ait olur ve tek bir yığınla sınırlandırılabilir. Taslaklar, ekler ve bekleyen gönderimler özgün sohbetlerine yalıtılmış kalır; yinelenen sorgu hedef kimlikleri reddedilir. Operatör öneriyi inceler. Dosya oluşturma ve dağıtım işlemleri, ilgili servislerin izinlerini ve inceleme süreçlerini kullanır. [Agent Studio'yu deneyin](./studio.md#try-agent-studio)

## İzleme yapılandırması {#watch-configuration}

İzlemeyi yeniden etkinleştirmek, kayıtlı bir projeden seçilen yapılandırma da dahil olmak üzere daemon'ın kabul ettiği son başlatma veya yeniden yükleme yapılandırmasını kullanır. Çağıranın çalışma dizininden ilgisiz bir yapılandırmayı yeniden keşfetmez. Kayıtlı uygulamalar için derleme izleyicileri, klasik dosya izleyicileriyle aynı izleme durumunda görünür.

Tanım okumaları, ilk derlemeler ve izleme yeniden derlemeleri, derleyici kaynak etiketlerini ve tanılamaları kaynak girişine göre çözümler. Denetleyici sürecinin çalışma dizinine bağlı değildirler. Çalışma alanı paket kaynakları da aynı çözümleme politikası altında derlenir; kurulu paketler ise çalışma zamanı bağımlılık kimliklerini korur.


## Dosya çalışma alanı {#file-workspace}

[Dosyalar](./files.md); iki bağımsız sekmeli düğüm konumu, sürüm denetimli metin düzenleme ve dayanıklı düğümler arası kopyalama imkanı sunar. Prism sekmeleri ve tablo görünüm alanları Console kabuğunu paylaşır; CodeMirror yalnızca bir belge açıldığında yüklenir. Dar pencereler her iki paneli de bir A/B anahtarının arkasında korur. Varsayılan dışa aktarma yolu `/` olup yönetici yetkilendirmesi ve daemon işletim sistemi hesabıyla sınırlandırılmıştır; düğüm yapılandırması kök dizinleri kısıtlayabilir, salt okunur yapabilir veya erişimi devre dışı bırakabilir. Tek bir dizin seçildiğinde, seçilen düğümlerde biçimleri yoklanan açık arşiv dosyası ve paketle-ve-geri-yükle modları sunulur. Aktarım ilerlemesi anlık görüntüleri, kodlamayı, ağ baytlarını, geri yüklemeyi ve tamamlanmamış yayınlamayı birbirinden ayırır; temizlik hataları için özel bir yeniden deneme eylemi sunulur.


## Paylaşılan API sözleşmeleri {#shared-api-contracts}

Console ve CLI, yalıtılmış dahili servis başlatma sözleşmelerinin (`shared/dto/internal-service.ts` içindeki `InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin`) yanı sıra `@omnitron-dev/omnitron/dto/services` tarafından dışa aktarılan aktarım sözleşmelerini paylaşır. Yedekleme kapsamı, denetim sorguları, düğüm sağlığı, kademeli dağıtım ilerlemesi ve sürüm derleme ilerlemesi ortak DTO katmanında bildirilir; daemon uygulamaları da aynı tanımları kullanır. Mevcut servis türü dışa aktarımları uyumluluk amacıyla kullanılabilir kalır. Console tür denetimi; daemon, veritabanı, komut, servis veya çalışma zamanı uygulama modüllerini yüklemez ve bir derleyici grafiği regresyon testi, `build-console` tarafından çağrılan aynı `@typescript/native` derleyicisini kullanarak Console'un çözümlenmiş tam dosya grafiğini doğrular.

## Console güncellemelerini yayımlama {#publishing-console-updates}

Bir kaynak kod kopyasından çalıştırıldığında `pnpm --filter @omnitron/console build`, yayımlamadan önce tür denetimi yapar ve geçici bir dizine derler. `omnitron webapp build` de aynı yolu kullanır. Vite'ın nginx'in sunduğu dizini boşaltmasına asla izin vermez.

Hash'lenmiş varlıklar, bağlı dizin yerinde kalırken yeni HTML atomik olarak değiştirilmeden önce kabul edilir. Mevcut URL'lerin bayt içeriği değişemez. Yayımlayıcı en az üç nesli ve yedi günlük bir geçiş süresini saklar; temizleme işlemi yalnızca yayım defterinde kayıtlı ve baytları değişmemiş dosyaları kaldırır. İlgisiz dosyaları asla temizlemez. Defter ve özel bir yazıcı kilidi, web kökünün dışında, `dist` yanında bulunur. Sonlandırılmış bir yayımlayıcı, inceleme için PID değerini içeren bir kilit bırakır; kilidi kaldırmadan önce sürecin durduğunu doğrulayın.

Çalışma zamanı dondurucusu, `webapp/dist/index.html` olmadan `webapp` dizini içeren bir paketi reddeder. Dondurma işleminden önce önceden derlenmiş eksiksiz Console'u dahil edin; kasıtlı olarak arayüzsüz olan bir paket `webapp` dizinini tamamen dışarıda bırakır. Eksik varlıkları eklemek için mühürlenmiş bir çalışma zamanını asla değiştirmeyin: eksiksiz bir yapıt hazırlayın, doğrulayın, ardından bunu [arka uç devri](./backend-handoff.md) iş akışı üzerinden etkinleştirin ve Console kapsayıcısını `omnitron webapp start` ile uzlaştırın.

Yalnızca başarılı varlık yanıtları önbelleğe alınır: içerik hash'li URL'ler değişmezdir; hash'lenmemiş varlıklar ise bir saat sonra yeniden doğrulama gerektirir. Eksik parçalar (404) dahil olmak üzere başarısız yanıtlar `Cache-Control: no-store` kullanır. Bu, geçici bir eksik dosyanın kurtarma sonrasında tarayıcıyı başarısız bir rotada tutmasını önler. Eski sürümlerden bu tür hataları önbelleğe almış tarayıcılar için zorunlu yenileme gerekebilir.

Açık bir sekme kendi yüklü derlemesini korur. Console, [Prism güncelleme izleyicisini](../frontend/prism/components.md#update-notices) kullanarak kendi derleme kimliğini `/console-version.json` içindeki sürümle karşılaştırır. İki bildirim, farklı nedenlerle **Yeniden yükle** seçeneğini sunar.

- **Console güncellemesi mevcut.** Sunucu farklı bir derleme kimliği bildirdi.
- **Bu sayfa yüklenemedi.** Bir kaynak yüklenemedi. Yeni bir derlemenin mevcut olduğunu varsaymadan önce bağlantıyı kontrol edin.

Başarısız bir rota, açık düzenleyicileri ve terminalleri bağlı bırakır. **Yeniden yükle** seçeneğini seçmeden önce taslağınızı kaydedin ve bekleyen işlemleri kontrol edin. Dosya düzenleyicisinin kaydedilmemiş değişiklik koruması açık bir yeniden yükleme için de geçerlidir. Console sayfayı otomatik olarak yenilemez veya bir komutu tekrarlamaz.

Omni kaynak kökünden bir adayı denetlemek, paketlemek ve damgalamak için yeni bir hedefle `pnpm exec xec build-console --out-dir` komutunu kullanın. İncelenmiş bir kaynak kopyasından yayımlamak için aşağıdaki komutu çalıştırın. Komut yeniden derleme yapar ve o kopyadaki `webapp/dist` dizinini günceller.

```bash
pnpm exec xec build-console
```

Kurtarma için önceki incelenmiş kaynak kopyasını, kilidi ve varlıkları saklayın. Yalnızca Console'u kapsayan bir güncelleme arka plan servisini, uygulamaları veya deney çalışanlarını yeniden başlatmaz. Arka uç kodunu güncellemek ayrı bir [arka plan servisi bakım işlemi](./daemon.md#updating-a-source-runtime) olarak kalır.

Console, Prism tarafından kullanılan grafik motorunu çizgi/alan ve çubuk oluşturucular, açıklamalar, klavye etkileşimi, araç çubuğu, dışa aktarımlar ve ek açıklamalar ile yapılandırır. Diğer Prism tüketicileri varsayılan motorlarını korur. Başka bir grafik türü eklerken Console'un `src/charts.ts` dosyasına ek grafik içe aktarımları ekleyin. MUI/Emotion parçaları kaynak başlatma sırasını korur; parçalama kurallarını değiştirdikten sonra derlenen uygulamayı yalnızca başarılı bir paketleyici çıkış koduyla değil, bir tarayıcıda da test edin.

Yayımlayıcı regresyon test paketi kesintiye uğramış HTML değiştirmeyi, mevcut açık sekme varlıklarını, değişmez URL çakışmalarını ve sınırlı saklama süresini kapsar. Paketi `pnpm --filter @omnitron-dev/omnitron test:console-publication` ile çalıştırın.

### Düğüm tanılama verilerinde geçmiş kapsamı {#historical-coverage-in-node-diagnostics}

Çoğaltma okuması, sağlıklı bir mevcut kuyruğu kalıcı alındılar var olmadan önceki kapsamdan ayırır. Denetlenen her kaynak aralığı, kontrol edilen/beklenen satırlar, mevcut ve geri yüklenen kayıtlar, doğrulama zamanı, saklanan duyarlılık ve erişilemeyen daha eski geçmiş için **Alındılardan önceki geçmiş · kapsam ve boşluklar** bölümünü genişletin. Bu, `omnitron node check` ile aynı kanıtları kullanır; bkz. [kurtarma prosedürü](./cluster.md#history-before-delivery-receipts).

İncelenmiş bir kurtarma bilinen bir boşluğu kapattığında, açıklama bölümü bunun gerekçesini, doğrulama zamanını ve ayrı kanıt kaynağını gösterir. Özgün denetim erişilebilir kalır; çözümlenmemiş hiçbir uyarı başarılı bir mevcut kuyruk okumasıyla temizlenmez.

### Canlı günlük takibi ve tam geçmiş {#live-log-tail-and-complete-history}

Uygulama kartı en fazla 200 günlük kaydı ile başlar. Bir imleçle canlı takip, iki saniyelik aralıklarla sorgulama başına en fazla 50 eşleşen olaylık sınırlı bir pencereyle yoklama yapar ve tarayıcıda en fazla 2.000 satır tutar. Dolan bir pencere açıkça işaretlenir: ani bir trafik artışı takibin görüntüleyebileceğini aşabilir. Daha eski kaynak zaman damgalarına sahip geç gelen olaylar da dahil olmak üzere saklanan tam veritabanı kaydı için geçmiş zaman aralığı ve sayfalama kullanın. Yakalama/günlük ve veritabanı onay göstergeleri, bu sınırlı görünümden bağımsız olarak kalıcı depolamayı tanımlar. Sağlıklı bir alım göstergesi, depolanan her satırın o anda ekranda olduğu anlamına gelmez.

### Sürümler ve mevcut dağıtımlar {#releases-and-current-deployments}

Sürümler ve yığın ayrıntılarındaki **Dağıtım durumu** görünümü, mevcut proje envanterini dağıtım geçmişiyle birleştirir. Her yığının gerçek çalışan/yapılandırılmış uygulama sayısını ve düğüm erişilebilirliğini gösterir. Kaydedilen son dağıtım ayrı olarak tarihlenir ve bağlanır. Denetleyicinin depolanan yapıt sayısı seçili proje filtresini kullanır. Bir yapıt derlemek bir yığını başlatmaz. Yöneticiler, proje kapsamlı veya sistem genelinde temizlemeyi önizlemek (etkin yığın seçimlerini koruyarak) ve önizlemenin incelenmiş SHA-256 `review` özetiyle silmeyi onaylamak için **Sürümler → Temizle** yolunu açabilir. **Sürümler → Derle** (`Project commit` ve `Compare with`) ile yayımlayıcı sürüm hazırlama süreci, tam küçük harfli Git OID'lerini (40 karakterli SHA-1 veya 64 karakterli SHA-256) doğrular, proje commit'i ile karşılaştırma tabanı arasında eşleşen Git nesne biçimleri gerektirir ve adımları `remoteOutcome === 'unconfirmed'` bildiren derleme veya dağıtım alındılarını bekletir.

**Geçmiş: test** tarafsız bir geçmiş etiketidir. **Git: uzak dal yok**, yerel bir dağıtımı değil, derleme zamanındaki bir kaynak denetimi gözlemini tanımlar. Mevcut sürümünü doğrulamayan süreçler **Mevcut sürüm bildirilmedi** gösterir. Başarısız okumalar ve erişilemeyen düğümler bilinmeyen olarak kalır. Envanter yenilemeleri paylaşılan çalışma alanı deposunu yeniden kullanır; proje değiştirmek eski çalışma alanından geç gelen yanıtları atar.

Doğrulanmış başlatma alındıları, düğüm başına kapsam ve eksik veya çelişen kanıtlar için somut nedenlerle birlikte dağıtım geçmişinden ayrı olarak görünür. **Yüklü dosyaları incele**, saklanan arşivlerle açık ve salt okunur bir karşılaştırma başlatır. Bu eylem ilerlemeyi gösterir ve zaman damgalı sonucunu başlatma kimliğinden ayrı tutar: değiştirilmiş yüklü dosyalar, belirsiz temel sürümler ve desteklenmeyen düğüm arka uçları doğrulanmış çalışan bir sürüme dönüşmez. Eşleşen giriş noktaları tam kurulum bütünlüğü olarak değil, kısmi kontroller olarak etiketlenir.

`omnitron release status <project>` aynı okuma modelini kullanır; aynı isteğe bağlı disk karşılaştırması için `--inspect-installed` ekleyin. Kanıt sınırları, JSON ve çıkış kodları için bkz. [Sürümler ve doğrulama](./releases.md#understand-what-is-built-and-what-is-running).

## Ayrıca bakınız {#see-also}

- [CLI](./cli.md) — terminalden aynı operatör arayüzü
- [Servis referansı](./services-reference.md) — web uygulamasının tükettiği her RPC
- [Mimari](./architecture.md) — web uygulamasının konumu
- [Prism](../frontend/prism/index.md) — web uygulamasının kullandığı `@omnitron-dev/prism/netron` RPC istemcisini ve seçili kullanıcı arayüzü bileşenlerini sağlar (arayüzün büyük bölümü MUI'dır)
- [netron-browser](../frontend/netron/browser.md) — Prism'in netron istemcisinin üzerine inşa edildiği temel tarayıcı RPC taşıma katmanı
