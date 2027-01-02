---
sidebar_position: 11
id: "tr/omnitron/console"
slug: "/tr/docs/omnitron/console"
title: "Web konsolu"
description: "Doğru uygulamayı bulun, hazırlık durumunu ve metrikleri birlikte okuyun ve bir Console görünümünü salt okunur bir CLI kontrolüyle karşılaştırın."
locale: "tr"
canonicalId: "omnitron/console"
canonicalSha256: "a8c1f10d2ba67e43"
---

# Web konsolu {#web-console}

Console iki farklı soruyu yanıtlamanıza yardımcı olur. **Süreç çevrimiçi mi?**
Örneğini (instance) ve neslini (generation) kontrol edin. **Trafiğe hizmet verebilir mi?**
Uygulamanın hazırlık kontrollerini ve bunların en son gözlemini inceleyin.

İşlettiğiniz bir kurulumda önce `omnitron webapp status` komutunu çalıştırın.
Console çalışıyorsa rapordaki URL'yi açın ve oturum açın. `omnitron webapp open`
kısayolu, durdurulmuşsa geçici bir Console da başlatabilir.
Salt okunur bir kontrol için status komutunu kullanın.

Bu kılavuz [0.4.49 Console](https://github.com/omnitron-dev/omni/tree/v0.4.49/apps/omnitron/webapp) sürümünü temel alır.
CLI ile aynı Netron RPC hizmetlerini kullanır. Hangi verilerin ve
eylemlerin kullanılabilir olduğunu seçili çalışma alanı ve izinleriniz belirler.

## Bir uyarıyı okuma {#read-a-warning}

Ekran görüntüleri, Console'un bir önizleme derlemesinden örnek veriler kullanır.
Yığını, hazırlık durumunu ve metrikleri karşılaştırın. Tam boyutta açmak için bir görsel seçin.

<ConsoleGuide hydrate="visible" locale="tr" />

1. **Sample → staging → Overview** bölümünde, `search` için **Process** ve **Health**
   değerlerini karşılaştırın. Yedi uygulamanın tümü çevrimiçidir. Biri bir uyarı bildirir.
2. **search → Overview** bölümünü açın. Beş kontrolden dördü geçer. Dizin kuyruğu
   bekleyen 42 belge olduğunu ve en eskisinin 35 saniye önce kuyruğa alındığını bildirir.
3. **Metrics** sekmesini açın. Süreç başladığından beri üç istek 5xx döndürmüştür.
   Gecikme kutucuğu 60 saniyeyi kapsar ve grafikler beş dakikayı gösterir.
   Yalnızca bu toplamdan hataların zamanını belirleyemezsiniz.
4. Uyarı çevresindeki aralığı incelemek için uygulama genel bakışındaki **View logs**
   düğmesini kullanın. Yeniden başlatmayı düşünmeden önce kuyruğun boşalıp boşalmadığını
   kontrol edin. Sayı tek başına dizinlemenin durup durmadığını size söyleyemez.

Aynı yığının ikinci bir görünümü için `sample` projesi ve `staging` yığınıyla
[salt okunur komut oluşturucuyu](./cli.md#inspect-one-stack) kullanın.
Her iki addan biri geçerli hedefinizden farklıysa önce çalışma alanlarını değiştirin.

### Hangi başlatmayı okuyorum? {#which-launch}

Yerel uygulama kartında, denetleyici tanıtıcısı (handle) ve süreç kimliği (PID) ile
birlikte **Runtime → Generation** değerini okuyun. Bir uygulama yeniden başlatma sonrasında da
adını koruyabilir. Bir sonuca varmadan önce bu üç paneli kontrol edin.

| Panel | Okumanın kapsadığı alan | Sonraki adım |
| --- | --- | --- |
| **Overview** | Süreç durumu ve hazırlık durumu birbirinden ayrıdır. Farklı bir nesle ait bir rapor bu başlatmayı doğrulayamaz. | Önce uyarıları ve başarısızlıkları okuyun. Raporun süresi dolduysa veya yenileme başarısız olduysa, önceki sonuçlara güvenmeden önce zaman damgasını kontrol edin. |
| **Logs** | Kuyruk (tail) yerel uygulama tanıtıcısını izler. Başlatmalar arasında devam edebilir. | Zamanları başlatma ile karşılaştırın. Sabit bir pencere okumak için **Pause**, bir kez getirmek için **Refresh logs** kullanın. |
| **Metrics** | Toplam değer yerel tanıtıcı içindir. CPU ve bellek geçmişi ayrı bir izin gerektirir. | En son, ortalama ve tepe değerler için önce **History**, ardından **Data** seçeneğini belirleyin. Tire işareti geçerli örnek olmadığını, sıfır ise ölçülmüş sıfır değerini ifade eder. |

**View logs**, odağı Logs sekmesine taşır. Uygulama URL'sini `?tab=logs` veya
`?tab=metrics` ile yer imlerine ekleyin. Arama metni URL dışında kalır.
Panel değiştirmek önceki panelin arka plan okumalarını durdurur.

## Çalışma alanı ve yığın kapsamı {#workspace-and-stack-scope}

**Omnitron** denetleyiciyi ve yerel süreçlerini gösterir. **Projects** kayıt defterini açar. Yığınları, uygulamaları ve dağıtımlarıyla çalışmak için bir proje seçin. **Logs** ve **Topology** gibi sayfalar her iki çalışma alanında da mevcuttur ve ilgili envanteri gösterir.

Örneğin, `reports` ve `billing` projelerinin ikisinin de `dev` yığınında `api` adlı bir uygulama çalıştırdığını varsayın. Sistem **Overview** sayfasından `reports/dev/api` satırını açın. Hedef adres `/projects/reports/apps/dev/api` olur. Üstbilgi projeyi tanımlar ve kenar çubuğunda **Applications** etkin olur. Envanter erişimiyle, üst içerik haritası (breadcrumb) uygulama listesini açar. Paylaşılan bir bağlantı, yeni bir sekme ve sayfa yenileme aynı uygulamayı tanımlar. Tarayıcı Geri düğmesi geldiğiniz çalışma alanına döner.

Bir projenin tam envanteri için **All stacks** seçeneğini seçin. Listeleri daraltmak için bir yığın seçin; örneğin `/projects/reports/apps?stack=dev`. Yığın ayrıntılarının `/projects/reports/stacks/dev` gibi kendi adresi vardır. Bir sürüm derleme projesine aittir ve çeşitli yığınlardan gözlemlere sahip olabilir. Bir yığın seçmek bu gözlemleri daraltır ve ilk dağıtım hedefini belirler.

Çalışma alanı rozeti projenin yığınlarını sayar. Altbilgi geçerli kapsamı özetler. Dar ekranlarda üstbilgi yalnızca yığın adını gösterir. Uzun bir adı tam olarak okumak için seçiciyi açın.

## Tutarlı eylem yerleşimi {#consistent-action-placement}

Yatay kart ve satır kontrolleri, kaldırma işlemini başlangıç kenarına yerleştirir ve
olağan komutlardan önce fazladan boşluk bırakır. Kart altbilgileri bu olağan komutları
bitiş kenarında bir arada tutar ve gruplar dar ekranlarda alt satıra geçer. Yalnızca simge
içeren kontroller, yardımcı teknolojiler için eylemlerini ve kaynaklarını tanımlar.

Taşma menüleri paylaşılan `RowActions` bileşenini kullanır: önce olağan komutlar,
bir ayırıcının ardından en sonda yıkıcı komutlar yer alır. Klavye gezinimi bu sırayı
izler ve Escape tetikleyicisine geri döner. Onay iletişim kutuları, açık yıkıcı onaydan
önce İptal (Cancel) düğmesini tutar. Kontrolleri yeniden sıralamak hiçbir zaman
rol kontrollerini, sahiplik kısıtlamalarını, devre dışı durumları veya onay adımlarını kaldırmaz.

## Tek klavye modeli {#one-keyboard-model}

Console üç odak düzeyi kullanır: **Console → çalışma alanı bölgesi → kontrol**.
Görünür odak halkası etkin kontrolü işaretler; dosya seçimi imleçten bağımsızdır.
Komut paleti, kenar çubuğuyla aynı yetkilendirilmiş gezinmeyi kullanır.
Klavye komutları mevcut eylemleri çağırır ve izin kontrollerini, onay iletişim kutularını
ve devre dışı durumları korur.

| Kapsam | Tuşlar | Eylem |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Kullanılabilir bir sayfa veya komut bulun |
| Console | Ctrl/Cmd+/ | Klavye kılavuzunu açın |
| Bölgeler | F6 / Shift+F6 | Gezinme, araçlar, tablolar ve çalışma alanları arasında ileri / geri gidin |
| Geçerli görünüm | `/`, R | Kullanılabilir aramaya odaklanın; geçerli görünümü yenileyin |
| Kontroller | Tab / Shift+Tab | Kontroller arasında gezinin; ok tuşları sekmeleri ve menüleri çalıştırır |
| Tablolar | Up/Down, Home/End, Page Up/Down | Satırlara göz atın; Enter açar, Space seçer, Escape görünüm alanına döner |
| Dosya listesi | Tab / Shift+Tab | Bir panele dosya listesi üzerinden girin; dar ekranlar dahil A/B panelleri arasında geçiş yapın |
| Dosyalar | Escape | Dosya listesi ile kontrolleri arasında geçiş yapın |
| Dosya listesi | Shift+Up/Down, Space, Ctrl/Cmd+A | Seçimi genişletin, bir dosyanın seçimini değiştirin, yüklenen girişleri seçin |
| Dosyalar | Enter, Left/Right, Alt+Left/Right | Açın, üst/seçili dizine gidin, dizin geçmişinde gezinin |
| Dosyalar | Ctrl/Cmd+L | Geçerli yolu düzenleyin |
| Dosyalar | F2, F4, F5, Delete | Yeniden adlandırın, açın/düzenleyin, diğer panele kopyalayın, çöp kutusuna taşıyın |
| Günlükler | Home | Görüntülenen en son günlüklere atlayın |
| Topoloji | 0, 1 | Grafiği sığdırın, okunabilir ölçeği geri yükleyin |

Bir dosya paneline kenar çubuğundan Tab ile, F6 ile veya programatik odaklanmayla girildiğinde,
tıpkı işaretçiyle bir satır seçilmiş gibi doğrudan dosya listesine odaklanılır. Ardından Tab tuşu
A/B panelleri arasında geçiş yapar. Escape, olağan Tab gezinmesinin kullanılabildiği panel araçlarına
girer; Escape tekrar listeye döner. Bir giriş alanına veya seçiciye tıklamak kasıtlı olarak yerel
davranışını korur. F6, iç içe içerik haritaları hariç çalışma alanı bölgeleri arasında geçiş yapar.
Ayrıca SSH girişinden çıkar; bir düzenleyici iletişim kutusunda ise arka plan kontrolleri yerine
yalnızca o iletişim kutusunun sekmeleri, araçları ve belgesi arasında döngü kurar. Bunların diğer
kısayolları ve metin girişleri o yüzeyde kalır; Console yazılan komutları, birleştirme (IME) metnini
veya işlenmiş tuş olaylarını engellemez. İletişim kutuları arka plan komutlarını askıya alır.
Arka planda tutulan gizli bir Files veya SSH çalışma alanı başka bir sayfanın kısayollarını çalıştıramaz.

Komut paleti Prism `CommandPalette` bileşenini kullanır; paylaşılan tablo ve arama davranışı
ise Prism `TableViewport` ve `SearchInput` bileşenlerinden gelir. Yeni Console bölümleri anlamlı
bölgeler için bu temel bileşenleri ve `data-keyboard-region` özniteliğini kullanmalıdır. Mevcut
arama/yenileme düğmeleri `data-console-command` özniteliğini sunabilir; özelleşmiş çalışma alanları
yalnızca görünürken etkinleştirilen bağlam eylemlerini `useConsoleActions` ile kaydeder.
Başka bir genel keydown dinleyicisi eklemekten kaçının. Her komutun geri çağırımını (callback)
işaretçi kontrolüyle paylaşın ve izinleri RPC sınırında yeniden kontrol edin.

## Topolojide bağımlılık kanıtı {#dependency-evidence-in-topology}

Topoloji, ölçülen süreç/konteyner durumunu yapılandırılmış ilişkilerle birleştirir.
`OmnitronProject.getTopology`, başlatma oluşturucuyla aynı uygulama tanımlarını, altyapı
çözümleyicisini, ortam önceliğini ve yığın kasası (vault) referanslarını kullanır.
Salt okunur tanılamalar yakalanmış önyükleme üst verilerini ve yapılandırma dosyalarını kullanır;
hiçbir zaman uygulama önyüklemelerini içe aktarmaz veya uygulama kaynağını derlemez. Üst veriler
arka uç devirleri boyunca korunur. Yakalanmış bir bildirim bulunmadığında dosya/ortam
bağımlılıkları yine de gösterilir ve kapsam eksik olarak işaretlenir.
Veritabanı, Redis, S3 ve bildirilen hizmet uç noktalarının yanı sıra `dependsOn` ilişkilerini çıkarır.
Ayrı bir grafik yapılandırması gerekmez. Paylaşılan hizmetler her tüketiciden bağlantı alır;
harici uç noktalar, bağımsız çalışma zamanı kanıtı elde edilene kadar **configured / unknown**
durumunda ayrı düğümler olarak yer alır.
Yerel bir loopback uç noktası, hizmeti ve yayımlanan bağlantı noktası tam olarak tek bir sağlayıcıyı
tanımladığında aynı daemon üzerindeki başka bir projedeki paylaşılan konteynerle eşleşebilir.
Uzak loopback adresleri kendi fiziksel düğümlerinde kalır; belirsiz eşleşmeler yapılandırılmış
uç nokta olarak kalır. Sistem görünümü uygulamaya özgü kapsam uyarılarını görüntülediği
uygulamalarla sınırlarken, proje görünümleri kendi yığın kapsamını korur.

Sağlayıcıları, tüketicileri ve her ilişkiyi kuran yapılandırma anahtarlarını incelemek için bir
düğüm seçip **Connections** bölümünü açın. Oklar tüketiciden sağlayıcıya doğru yönelir; sahiplik
bağlantıları **Provisioned for** olarak etiketlenir. Kesikli bağımlılık bağlantıları ölçülen trafiği
değil yapılandırmayı açıklar. Kullanıcı bilgileri, URL yolları, sorgu parametreleri, karmalar (hash)
ve kimlik bilgileri bu topoloji yanıtına hiçbir zaman girmez. Eksik tanımlar veya kullanılamayan
arka uç desteği, eksiksiz gibi görünen boş bir grafik yerine eksik veri mesajı üretir.

Sistem çalışma alanı, bu daemon'ın uygulamalarını ve konteynerlerini projeler genelindeki uzak
yığın gözlemleriyle birleştirir; bir proje çalışma alanı ise bu envanteri daraltır. Bu bir paket
izleme (packet trace) değildir: yalnızca uygulama kodu içinde oluşturulan rastgele bağlantılar
çıkarılmaz ve geçerli yapılandırma henüz yeniden başlatılmamış bir süreçten farklılık gösterebilir.
Yeşil bir konteyner her tüketicinin ona olan bağlantısını değil, yalnızca kendi bildirdiği sağlığı doğrular.

CLI aynı kanıtı döndürür:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Tüketici/sağlayıcı kulvarları bağlantılar için yer bırakır ve dar ekranlarda tek sütuna akıtılır.
Bir düğümün seçilmesi bağlantılarını vurgular; denetçi (inspector) metinsel bir gösterim de sunar.
Kontrol düzlemi, boş bir uygulama projesi olarak değil, sistem çalışma alanı olarak bir kez görünür.
Paket kimliği, onu tesadüfen `omnitron` olarak adlandırılmış bir kullanıcı uygulamasından ayırt eder.

## Teknoloji yığını {#tech-stack}

| Katman | Seçim |
| ----- | ------ |
| Çerçeve | React 19 |
| Derleme | `@vitejs/plugin-react-swc` ile Vite 8 |
| Yönlendirme | `react-router-dom` 7 |
| Arayüz bileşenleri | `@mui/material` (Emotion) ve `@omnitron-dev/prism` paketinden seçili bileşenler |
| RPC istemcisi | HTTP + WebSocket üzerinden `@omnitron-dev/prism/netron` (`createMultiBackendClient`) |
| Grafikler | Prism `Chart` / `useChart` (gecikmeli yüklenen ApexCharts) |
| Çizgeler | `@xyflow/react` v13 (topoloji, bağımlılık çizgeleri) |
| Durum | `src/stores/` içindeki `zustand` depoları |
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
  - `pages/` — Gecikmeli yüklenen Console bölümleri
  - `components/` — paylaşılan arayüz yapı taşları
  - `hooks/` — özel React hook'ları
  - `netron/` — Netron istemcisi ve tipli daemon hizmet bağlamaları
  - `auth/` — oturum, etkin izinler ve sayfa erişimi
  - `stores/` — zustand durum depoları
  - `assets/` — simgeler
  - `utils/`
  - `stubs/` — Prism tarafından dahil edilen Node yerleşikleri için fs/path taslakları (stub)
:::

## Rota haritası {#route-map}

Kenar çubuğu ve komut paleti aynı hedefleri, izinleri ve beş görev grubunu
(**Çalışma Alanı**, **Teslimat**, **Gözlemlenebilirlik**, **Altyapı** ve
**Yönetim**) kullanır. Üst bilgi, etiketli bir **Komutlar** tetikleyicisi
(`Ctrl/Cmd+K`) ile kullanıcı adınızı ve rolünüzü, açık tema seçeneklerini
(**Açık**, **Koyu**, **Sistem temasını kullan**), **Klavye kısayolları** ve
**Çıkış yap** seçeneklerini gösteren bir **Hesap** menüsü sunar. Arka plan
servisi, Console her çağırdığında ilgili okuma veya eylemi denetler. Oturum
açtıktan sonra bir kaynağı çalışma alanına ve genel adına göre açın. Geçersiz
veya yetkisiz adresler, reddedilen sorguları yeniden yürütmeden erişilebilir ilk
açılış sayfasına doğrudan bağlantı içeren bir kullanılamıyor bildirimi gösterir;
kayıtlı yer imleri gezinmeden önce izinleri ve mevcut yığınları doğrular.

| Konum | Bölümler | Örnek URL'ler |
| --- | --- | --- |
| Sistem | Projeler, Düğümler, Yedeklemeler, SSH çalışma alanı, Dosyalar, İzlemeler, Uyarılar, Erişim, Denetim, Sistem, Ayarlar ve Sahip kurtarma | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proje | Uygulamalar ve Yığınlar | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Her ikisi | Genel bakış, Agent Studio, Akışlar, Sürümler, Dağıtımlar, İşlem Hatları, Günlükler, Metrikler, Topoloji, Konteynerler ve Pano Oluşturucu | `/` ve `/projects/reports`, `/flows` ve `/projects/reports/flows`, `/metrics` ve `/projects/reports/metrics?stack=dev` |

Yerel bir proje uygulaması, kendi projesinin **Uygulamalar** bölümünde açılır. Uzak bir dağıtım, onu bildiren yığını açar. Bağımsız bir işlem denetleyiciye aittir ve sistem **Genel bakış** sayfasından incelenebilir. Bir hesabın bir işlemi inceleme izni ile onu başlatma veya durdurma izni ayrı ayrı denetlenir.

## Sayfa sayfa {#page-by-page}

### Genel bakış {#dashboard}

Uzak bir düğümde gözlemlenenler de dahil olmak üzere uygulamalarını görmek için bir
proje ve yığın seçin. Sistem çalışma alanında envanter bu arka plan servisinin
işlemlerini kapsar; kayıtlı projeye göre daraltılabilir **Projeye göre**
satırlarında (proje başına sorun sayılarını ve çevrimiçi toplamları gösterir;
ayrıca ayrı bir **Atanmamış işlemler** grubu bulunur) gruplanır ve her uygulamayı
kaynak kullanımına göre yan yana karşılaştırmak için bir **Liste** geçişi sunar.
Bir uygulama ayrıntı sayfasından geri dönüldüğünde çalışma alanı, satır,
arama/filtreler, görünüm modu ve daraltılmış gruplar geri yüklenir.
Özet bölümü çevrimiçi uygulamaları ve çalışan yığınları sayar; seçim için
bildirilen CPU ve yerleşik bellek değerlerini toplar.

**İşlem** ve **Sağlık** alanlarını birlikte okuyun. Bir uygulama, sağlık
yoklaması başarısız olurken çevrimiçi olabilir. **Sağlık bilinmiyor**,
denetleyicinin hiçbir gözleme sahip olmadığı anlamına gelir. Doğrulanmış hatalar
ve performansı düşmüş uygulamalar ilk sırada görünür. Tabloyu daraltmak için
uygulama arama alanını (**Uygulamaları filtrele**, Escape odağı koruyarak
temizler) **Dikkat gerektiriyor** ile birlikte kullanın. Durdurulmuş uygulamalar
yer tutucu sıfır CPU, bellek, çalışma süresi ve yeniden başlatma sayılarını
gizler; **Kaynak dağılımı** yalnızca çevrimiçi uygulamaları kapsar. URL projede
artık bulunmayan bir yığını seçerse Genel bakış, **Tüm yığınları görüntüle**
içeren bir uyarı gösterir. **Metrikler** ayrıca doğrudan sistem çalışma
alanından da bağlantılıdır. Uygun erişime sahipken yerel bir ad o uygulamayı,
uzak bir ad ise onu bildiren yığını açar.

Seçimdeki en büyük altı CPU veya bellek okumasını karşılaştırmak için **Kaynak
dağılımı** bölümünü genişletin. Console 0.4.13 itibarıyla başlık ve ok simgesi
tek bir geçişi paylaşır. Klavye kullanıcıları Tab ile üzerine odaklanabilir ve
Enter veya Space ile açıp kapatabilir. Ölçek en büyük okumayı takip eder.
Birden fazla çekirdek kullanıldığında CPU %100'ü aşabilir. Başarısız bir
yenileme kaynağı tanımlar ve mevcut son okumaları korur. İlk başarılı envanter
okumasından önce Console hatayı gösterir ve **Yeniden dene** seçeneğini sunar.
Periyodik yoklama gizli bir sekmede duraklatılır.

### Uygulama listesi ve ayrıntıları {#apps-list--detail}

Bir projede **Uygulamalar** bölümünü açın. Her satır bir dağıtımı ve onun yığınını, işlem durumunu, gözlemlenen sağlığını, örnek sayısını, PID'sini, çalışma süresini, CPU ve bellek kullanımını tanımlar. Uygulama veya yığın adına göre arama yapın ya da işlem durumuna göre filtreleyin. Bu filtreleri temizlemek, seçili yığın içindeki envanteri geri yükler.

Yerel bir uygulama için **Genel bakış**; işlem ölçümlerini, bildirilen işlem havuzlarını, izleme derleme durumunu (**İzleme kapalı**, **İzleme doğrulanmadı**, kabul edilen nesle karşılık derleme girişimi ve kurtarma sonrasında **Burada görülen son başarısız güncelleme**) ve sağlık kontrollerini gösterir. **Günlükler**, seçili çalışma zamanı için doğrudan açılarak ve geri döndüğünüzde önceki liste filtrelerinizi koruyarak günlük kayıtlarını ve düzey filtrelerini gösterir. **Metrikler** açıldığında geçmişini yükler. İlgili izinlere sahip operatörler durdurulmuş bir uygulamayı başlatabilir, çalışan bir uygulamayı yeniden başlatabilir veya durdurabilir ya da gözlemleri yenileyebilir. Sekme içi paylaşılan bir bekleyen komut koruması **Uygulamalar**, uygulama ayrıntısı ve **Topoloji** bölümlerini kapsar (tek bir işlemdeki eşzamanlı tıklamaların komutları çoğaltamaması için tanıtıcı başına yürütme içi bir kilit tutar ve **Yeniden başlat** eylemini doğrulamak için yalnızca PID değişikliğini değil yeni bir başlatma neslini gerektirir); hatalar o proje, yığın ve tanıtıcı kapsamında kalır. Bir komut zaman aşımına uğrarsa veya RPC onayını kaybederse Console, başarısızlığı kesin bir durum gibi bildirmek yerine yeniden denemeden önce işlemi kontrol etmeyi önerir ve envanteri yeniler. Uzak yaşam döngüsü eylemleri hedef yığına aittir.

### Yığınlar {#stacks}

**Yığınlar**, çalışma zamanı durumu, çevrimiçi ve yapılandırılmış uygulamalar
ile düğüm sayısı dahil olmak üzere geçerli kapsam için kartlar gösterir.

Çalışma zamanını incelemek için bir yığın açın. Özet bölümü hazırlık durumunu,
kapsamı (uygulama envanteri kısmi olduğunda `X/Y nodes observed` dahil),
çoğaltma sağlığını (bir düğüm güncel bir kuyrukla bile önem derecesi veya son
bir hata bildirdiğinde `Check replication on N node(s)` uyarısı vererek) ve
gözlemlenen tüm başarısızlık ya da koruma sorunlarını (`Not ready`) gösterir.
**Çalışma zamanı**, talep edilene kadar PID, çalışma süresi ve tek örnek
sütunlarını daraltılmış halde tutan bir **İşlem ayrıntıları** geçişiyle birlikte
uygulamaları ve altyapıyı listeler. **Sürümler ve geçmiş** açıldığında başlatma
kanıtlarını ve kaydedilen sonuçları tembel olarak yükler ve sürüm durumunu
yalnızca etkinken yoklar. **Yapılandırma**, bildirimi ve altyapı politikasını
gösterir. İzin verilen bir değişikliğe sahip bir operatör için bu sekme
**Yapılandırma ve eylemler** olarak görünür. Başlatma, dağıtma ve durdurma normal
inceleme ve yetkilendirme yollarını kullanır.

Doğrulanmış imzalı bir durdurmaya sahip bir yığın, operatörlere **Kurulu uygulamaları sürdür** seçeneğini sunar. Ayrıntı sayfası her hedefin makbuzunu, doğrulanan uygulamalarını ve başarısızlık nedenini gösterir. Kısmi bir kurtarmadan veya eski bir makbuzdan sonra **Yeni durdurmayı incele…**, yeni bir inceleme için envanteri açar. Bkz. [Kurulu uygulamaları sürdür](./projects.md#resume-installed-applications).

Bir yığın kartındaki veya ayrıntı sayfasındaki **Tanıla**, isteğe bağlı bir
hazırlık raporu açar. Başlatma işleminden ayrıdır: hiçbir zaman hizmet
sağlamaz, uygulama başlatmaz, konteyner sağlık komutları çalıştırmaz veya
geçişleri uygulamaz. İlerleme göstergesi hemen görünür; sonuçlar bir gözlem
zamanı, tekil nedenler ve sonraki eylemler taşır. **Dikkat gerektiriyor**,
doğrulanmış kontrolleri gizler. Başarısız bir yenileme önceki raporu korur ve
eski olarak işaretler.

Rapor **Doğrulandı**, **Planlanan değişiklik**, **Engellendi** ve
**Doğrulanmadı** durumlarını birbirinden ayırır. Mevcut olmayan bir PostgreSQL
konteyneri planlanan bir oluşturma olabilir; başka bir yığına ait bir ad veya
dolu bir bağlantı noktası engelleyicidir. Eksik imajlar bir çekme (pull)
gerektirir; eksik adlandırılmış birimler boş olarak başlatılır. Eksik bağlama
noktaları (bind mount), kullanılabilir boş bir yapılandırma dizini olarak
değerlendirilmek yerine başlatmayı engeller.

Salt okunur tanılama, kayıtlı önyükleme bildirimlerini ve geçerli statik uygulama
yapılandırmasını kullanır. Eksik veya değişmiş bildirimler doğrulanmamış olarak
kalır. Yöneticiler, güvenilir proje kodunu yalıtılmış işlemlerde açıkça içe
aktaran **Bildirimleri yenile…** seçeneğini kullanabilir ve ardından tanılamayı
tekrarlayabilir. Bu, raporu görüntülemekten bağımsız bir izindir.

İlk uygulama yerel Docker önkoşullarını denetler. Uzak yığınlar için
yapılandırmayı ve yerleşimi doğrular ancak hedef ana bilgisayar önkoşullarını
açıkça doğrulanmamış bırakır; uzak bir düğüm için hiçbir zaman bu iş
istasyonunun Docker'ını kanıt olarak kullanmaz. Tamamlayıcı RPC ve ana
bilgisayar hizmeti kanıtları için Düğümler tanılamasını ve
`omnitron infra inspect project/stack` komutunu kullanın. Veritabanı kimlik
bilgileri, şema, geçişler ve başarılı uygulama başlatma bu denetimin dışında
kalır.

Yığın ve uygulama oranları sırasıyla **çalışan / yapılandırılmış** ve
**çevrimiçi / yapılandırılmış dağıtımlar** anlamına gelir. Bir çalışan uzak
yığına ve bir durdurulmuş yerel yığına sahip bir proje `1/2 stacks` gösterir ve
her iki yığında da bildirilen altı uygulama `6/12 apps` olarak görünür.
Yalnızca yerel yığını seçmek `0/1` ve `0/6` sonucunu verir. Alt bilgi ve pano,
yığınları ve uygulamaları aynı envanter yanıtından okur; geç gelen yanıtlar
başka bir çalışma alanının sayaçlarını değiştiremez. Başarısız gözlemler,
sayılarını eski işaretçisiyle birlikte korur. Çalışma alanı menüsü,
gözlemlenmemiş durumu canlı gibi sunmak yerine etkin olmayan projeler için
yapılandırılmış yığın toplamlarını gösterir.

Yerel bir yığının sürüm kartı, kalıcı seçimini **Sonraki başlatma için sürüm**
olarak etiketler. Bir sürümü denetlemek için **Sürümü dağıt…** seçeneğini açın.
**Sürümü hazırla**, bir bakım penceresinden önce dosyalarını doğrular. Adayın
bildirimleri eksik veya eskiyse, bir yönetici o sürüm ve yığın için **Bildirimleri
güncelle…** seçeneğini seçebilir. İletişim kutusu, yakalamadan sonra kabul
durumunu yeniden denetler. **Yığını incele**, mevcut işlemlerinin
durdurulması gerektiğinde hedefi açar.
Doğrulanmış bir durdurmadan sonra **Dağıt**, seçilen kodu başlatır. Bir başlatma
devam ederken yinelenen başlatmaları veya yanlışlıkla yapılan yeniden denemeleri
önlemek için sürüm dağıtım iletişim kutusu, senkron bir gönderim referansını
sekme başına ve operatör başına bir `sessionStorage` işaretçisiyle
(`omnitron.submitted.*`) birleştirir ve canlı bir geçen süre sayacı
(`aria-live="off"` ile `role="timer"`, belirsiz aşamaları `aria-valuetext`
aracılığıyla duyurur) görüntüler. Bir başlatma
`outcome.state === 'unconfirmed'` döndürdüğünde iletişim kutusu, 64 karakterlik
onaltılık `review.digest`, `nodeId`, `releaseId`, `rollbackRelease`,
`recoveryRunId` ve `manifestSha256` değerlerine bağlı bir
`DeploymentObservation` kaydeder, her 5 saniyede bir yığın durumunu yoklar ve
başlatmayı yeniden göndermeden çalışan yığını doğrulamak için **Başlatma
durumunu denetle** seçeneğini sunar. Yazma sonrası kurtarma yoklama commit'leri
tam küçük harfli Git OID'lerini (40 karakterlik SHA-1 veya 64 karakterlik
SHA-256) kabul eder ve hem üst bilgideki **Yığın filtresi** hem de kurtarma
girişleri, etiketlerin %200 tarayıcı metin boyutunda kırpılmadan kalması için
`rem` ölçekli yükseklikler ve boşluklar kullanır. **Çalışma ağacını kullan…**,
kaynak başlatmalara izin veren durdurulmuş yerel yığınlarda görünür. Yığını
kayıtlı dizininden başlatır ve gelecekteki yeniden başlatmalar için seçimi
değiştirir.

**Durdurmayı incele…** içinde yalnızca uygulamaları durdurmak için **Altyapıyı
koru** seçeneğini etkinleştirin. Onay **Uygulamaları durdur** haline gelir ve
envanter korunan kaynakları **Korunan konteynerler** olarak etiketler. Seçenek
kapalıyken **Yığını durdur**, uygulama çıkışından sonra listelenen
**Kaldırılacak konteynerler** öğelerini kaldırır. Mod değiştirmek önceki
incelemeyi atar ve yeni bir özet (digest) alır; yedek inceleme yüklenirken,
eksik kaldığında veya denetleyici tarafından desteklenmediğinde onay devre dışı
kalır. Bir görüntüleyici aynı envanteri inceleyebilir ancak iki durdurma
eyleminden hiçbirini yürütemez. Korunan konteynerler, uygulama durumu
**Durduruldu** olduğunda bile çalışma zamanı tanılamalarında görünür kalır.
Her iki mod da seçilen sürümü temizlemez ve her ikisi de açık bir başlatmaya
kadar otomatik uygulama sürdürmeyi devre dışı bırakır.

Seçilen kimlik (ID), başlatma niyetidir. Mevcut uygulama sağlığı ve sahipten
gelen tüm sürüm kanıtları gerçek yürütmeyi tanımlar. Bir aktarım kaydı veya
seçilen bir kimlik tek başına çalışan her işlemin o sürümü yüklediğini
kanıtlayamaz. CLI ve veri kurtarma sınırları için bkz.
[Yerel bir yığını sabitle](./releases.md#pin-a-local-stack).

### Günlükler {#logs}

Genel görüntüleyici yerel ve çoğaltılmış uygulama günlüklerini içerir. Tam bir uygulama
tanıtıcısı ve isteğe bağlı olarak kayıtlı bir uzak düğüm seçin. Varsayılan olarak
daemon'ın günlüğü gösterilir; **Tüm Uygulamalar** seçildiğinde bu uygulama filtresi kaldırılır.

**Düğümler → Tanılama → Bu düğümde çalışan → Günlükler** yolu hem uygulamayı
hem de kayıt defteri düğümünü `/logs?app=…&node=…` adresine taşır. Bu, üretim
projesi yerel makinede kayıtlı olmayan uygulamalar için de çalışır. Aynı tanılama
ekranı her uygulamanın sağlık kararını ve bireysel kontrollerini işlem durumundan
ayrı olarak gösterir: çevrimiçi bir işlemin yine de sağlıksız bir posta kuyruğu olabilir.

Tanılama; RPC aktarımını, kimlik doğrulamasını, nabız (heartbeat) güncelliğini ve yeniden deneme zamanlamasını, çoğaltma birikiminden ve alındı onaylarından ayrı olarak raporlar. Okuma hataları, boş bir kuyruk veya incelenmemiş bir düğüm gibi görünmek yerine nedenlerini korur. Geçmişe yönelik onarımlar ayrı doğrulanmış/geri yüklenmiş sayıları gösterir; okunamayan bir mutabakat günlüğü uyarı olarak kalır. Aynı yorumlama `omnitron node check <id>` üzerinden de kullanılabilir; bkz. [operasyonel tanılama](./diagnostics.md#rpc-connection-and-replication).

Tanılama, çoğaltma kanalını isteğe bağlı telemetri aktarıcısından (relay) ayırır.
Güncellenmiş her düğüm aktarıcı gözlemini dışa aktarır: bir denetleyici yerel bir
veritabanı toplayıcısı bildirebilir; bir çalışan açıkça **uygulanamaz** bildirir ve
dayanıklı çoğaltmaya işaret eder. Daha eski bir arka uçtaki eksik bir uç nokta, kimlik
doğrulama ve bağlantı hatalarında olduğu gibi **kullanılamaz** durumunda kalır. CLI ve
Console aynı sözleşmeyi yorumlar; yokluk hiçbir zaman uydurulmuş bir sağlıklı veya
sıfır kayıplı okuma hâline gelmez.

Canlı mod `OmnitronLogs.streamLogs` uç noktasını yoklar; zaman aralıkları ve eski sayfalar
`queryLogs` kullanır. Her ikisi de aynı düğüm, uygulama, seviye ve etiket filtrelerini uygular.
Geçmiş sayfalandırması hem `from` hem de `to` sınırlarını dondurur ve her sayfada sınır
satırını yeniden okur; imlecin altındaki geçmiş kayarsa Console, kayıtları atlamak veya
çoğaltmak yerine sayfayı yenilemenizi ister. Filtrelerin temizlenmesi seçili proje ve
yığın URL parametrelerini korur. Uygulama, düğüm ve ileti araması görünür kalır. **Filtreler**;
etiketleri, seviyeleri, zaman aralıklarını ve kopyalanabilir CLI komutunu genişletir; sayacı
daraltılmış durumdayken bile etkin gelişmiş filtre gruplarını gösterir. Bu paneli daraltmak
sorguyu sıfırlamaz. İletiler dar ekranlarda ayrı bir satır kaplar ve yapılandırılmış meta
verisi olmayan kayıtlar da dahil olmak üzere Enter, Boşluk (Space) veya işaretçi ile genişletilir.
Metin ve önem derecesi renkleri etkin açık veya koyu temayı izler.
Arama, depolanmış kayıtlardaki tam ileti metniyle eşleşir. Seviye filtresi, canlı ve geçmiş görünümlerde seçilen her seviyeyle birebir eşleşir. Kaynağının tanınabilir bir önem derecesi sağlamadığı iletileri bulmak için `unknown` seçeneğini seçin. Uzak bir düğümde aynı seçim için `omnitron logs <app> --node <node> --level unknown` komutunu kullanın. `--level warn` gibi dereceli bir CLI filtresi daha yüksek önem derecelerini de içerir. Kaynak düğümünü ve yapılandırılmış meta verilerini incelemek ve —bir `traceId` mevcut olduğunda— günlük filtrelerinizi kaybetmeden **İzler** bölümündeki ilgili dağıtık ize doğrudan geçmek için bir satırı genişletin.

Kopyalama denetimi, seçili uygulama/düğüm kapsamı için
`omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` komutunu sağlar.
Arama, seviye ve zaman filtreleri bu temel komuta dahil edilmez; CLI `--grep`
parametresi bir düzenli ifadedir. Seçili çalışma alanını kaybetmeden etkin günlük
filtrelerini temizlemek için **Filtreleri temizle** seçeneğini kullanın.

Rolünde `OmnitronTelemetry.previewReset` ve `OmnitronTelemetry.resetHistory`
izinleri bulunan yöneticiler **Günlükler** sayfasında **Geçmişi sıfırla** seçeneğini
de görür. Onay işlemi, yazılan bir onay ifadesiyle (`RESET LOGS` veya `RESET BOTH`)
Prism'in `ReviewDialog` bileşenini kullanır ve onay yanıtı kaybolursa
[`omnitron telemetry reset`](./cli.md#telemetry-reset) ile uyumlu şekilde **Denetim kaydını kontrol et** seçeneğini sunar.

### Metrikler {#metrics}

**Metrikler**, CPU ve yerleşik bellek için 5 dakikalık, 15 dakikalık ve 1 saatlik
pencerelerle Prism grafiklerini kullanır. Zaman dilimleri sırasıyla 10 saniyelik,
30 saniyelik ve 1 dakikalık ortalamalardır. Zaman etiketleri tarayıcının yerel
saat dilimini kullanır; bayt değerleri ikili birimler (KiB, MiB, GiB) kullanır.
CPU %100 ile sınırlandırılmaz.

Sistem çalışma alanında kartlar denetleyicinin işlemlerini özetler. Bir projede ise
**Uygulamalar** ile aynı envanteri kullanarak seçili yığınlardaki uygulamaları sayar.
Geçmiş verileri metrik, uygulama ve raporlayan düğüm kimliğini korur. Uzak yığın takma
adları yığın dağıtımlarından ve düğüm kayıt defterinden çözümlenir; başka bir makinedeki
eşleşen bir uygulama adı dahil edilmez. Uygulama toplamları varsayılandır; alt işlem
satırları isteğe bağlıdır ve üst toplamlara eklenmemelidir.

- Bir seri yongasını gizlemek/göstermek için işaretçi veya klavye ile seçin ve etiketli CPU ile bellek kaynaklarını doğrudan karşılaştırın (mobil görünüm alanlarındaki erişilebilir kompakt okumalar dahil).
- **Veri**, klavye ile kaydırılabilen; en son değer, ortalama, tepe değeri, örnek
  sayısı ve son örnek zamanını içeren bir tablo açar. Ortalama ve tepe değeri,
  ham olay düzeyindeki uç değerleri değil, döndürülen zaman dilimlerini tanımlar.
- Eksik zaman dilimleri çizgiyi keser. Boş bir pencere ile başarısız bir sorgu farklı
  durumlara sahiptir; başarısız yenilemeler önceki grafiği görünür bir uyarı ile korur.
  Depolama tanılaması ayrıca disk baskısı altındaki kasıtlı arşiv kısıtlamasını (uyarı
  olmadan durum ayrıntısında gösterilen `sampledOut`) arabellek taşması kayıplarından
  (`droppedSamples`) ayırır.
- **Canlı**, 10 saniyelik yoklamayı kontrol eder. Manuel yenileme kullanılabilir durumda kalır.
  Kapsam veya pencere değiştirildiğinde, Canlı duraklatılmış olsa bile bu seçim bir kez yüklenir.
- Günlük alımı açıkça daemon genelindedir. İsteğe bağlı **Günlük deposu** paneli,
  seçilen zaman penceresinden bağımsız olarak tüm projeler için kümülatif sayıları gösterir.
  Depo taraması yalnızca panel genişletilmişken ve otomatik olarak dakikada en fazla bir kez çalışır.
- `OmnitronTelemetry.previewReset` ve `OmnitronTelemetry.resetHistory` izinlerine
  sahip yöneticiler, denetleyici metrik geçmişini önizlemek ve kesmek için **Metrikler**
  bölümünden **Geçmişi sıfırla** seçeneğini açabilir (`ReviewDialog` içinde `RESET METRICS`
  veya `RESET BOTH`); yanıt bilinmiyorsa **Denetim kaydını kontrol et** seçeneği kullanılabilir.

Paneller oluşturmak için her iki çalışma alanında da [Pano Oluşturucu](#dashboard-builder)
aracını kullanın. **Metrikler** ve **Pano Oluşturucu** tek bir geçmiş okuyucusunu paylaşır;
bu nedenle zaman aralığını değiştirmek işlem envanterini, günlük sayılarını veya depolama
durumunu yeniden getirmez.

### Topoloji {#topology}

**Çalışma Alanı** eylemi [hedef düzenleyiciyi](./topology.md) açar: sürümlendirilmiş taslaklar,
yerleşim doğrulaması, **Çoğaltma kapasitesi** paneli (yığın `capacity` değeri bildirildiğinde
**Taslağa replika ekle** ile birlikte), bağlantı kanıtları ve gözden geçirilmiş kabul. Kabul
edilen hedefler dağıtım ve yeniden başlatma yapılandırmasından ayrıdır; çalışma zamanı geçişleri
düzenleyici tarafından yürütülmez.

`/topology`, `OmnitronProject.listStacks`, `OmnitronProject.getTopology`,
`OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` ve
`OmnitronInfra.listContainers` üzerinden oluşturulan bir dağıtım diyagramıdır. Seçilen
yığının makinelerini, uygulamalarını, sağlanan hizmetlerini ve ağ geçidini gösterir. Kenarlar
gözlemlenen ağ trafiğini değil, bildirilen hizmet sahipliğini/bağımlılıklarını temsil eder.
Eksik bir okuma açıkça etiketlenir.

Grafik, her dağıtımı pencereye sığacak şekilde küçültmek yerine okunabilir bir ölçekte
(tek bir kart sığdığında %100) açılır. Kompakt Prism kartları bir ad, durum ve temel
okumaları gösterir; işlem listeleri, imaj tanımlayıcıları ve tam yapılandırma denetçide
kalır. Bağımlılık grafikleri, net bir yönlendirme oluğuna sahip tüketici/sağlayıcı şeritleri
kullanır; dar ekranlarda tek sütuna dönüşürler. Bağımlılık kanıtı olmayan grafikler kompakt
bir ızgara kullanır. Bağlantılar denetçisi her bağlantının kanıtını açıklar.

Araç çubuğu; düğüm arama, grafik ve liste görünümleri, yakınlaştırma, yerleşim kilidi,
tam ekran ve yenileme işlevlerini sunar. **Grafiği sığdır** her düğümü gösterir. Okunabilir
bir ölçeğe dönmek için yüzde değerine tıklayın. Kaydırmak için tuvali sürükleyin, yakınlaştırmak
için kıstırma hareketi yapın veya kaydırırken Ctrl/Command tuşunu basılı tutarak yakınlaştırın.
Tuval odaktayken ok tuşları kaydırır, `+` ve `-` yakınlaştırır/uzaklaştırır, `0` grafiği sığdırır
ve `1` okunabilir görünümü geri yükler. Küçük harita (minimap) görünüm alanının etrafında bir
iç boşluğa sahiptir ve bir denetçi açıkken dahil olmak üzere tuvalde yeterli alan olduğunda görünür.

Bir kartı yeniden konumlandırmak için sürükleyin. Odaklanmış bir kart ok tuşlarıyla hareket eder.
Daha uzağa taşımak için Shift tuşunu basılı tutun. **Düğüm konumlarını kilitle**, yanlışlıkla
yapılan hareketleri önler. Yerleşimler, seçilen proje ve yığın için bu tarayıcıdaki yoklamalar ve
yeniden yüklemeler boyunca kalıcı olur. **Düğümleri düzenle** bu yerleşimleri temizler ve duyarlı
düzeni geri yükler. Bir düğümü aramak veya seçmek onu okunabilir bir ölçekte görünüme getirir.
Bir kartı taşımak yalnızca haritadaki konumunu değiştirir.

Bildirilen bağlantılar ayrı portlar kullanır ve araya giren kartların etrafından kıvrılır.
Paylaşılan bağımlılıklar ayrı yollar kullanır. Aynı sütundaki kartlar arasındaki bağlantılar
yanlarındaki boş alanı kullanır. Geniş tuvaller dağıtım gruplarını yan yana yerleştirir. Dar
ekranlar tek sütun sunar. Doğrudan bağlantılarını vurgulamak için bir düğüm seçin veya bunları
izole etmek için **Bağlantılara odaklan** seçeneğini seçin. Kaydedilen kanıtlar için **Bağlantılar**
panelini açın. Bir kart bir rotayı engellerse ilişkisi bu listede erişilebilir kalır.

Bir düğüm seçmek, geniş pencerelerde grafiğin yanında bir denetçi, dar pencerelerde ise
bir modal sayfa açar. Prism sekmeleri mevcut genel bakış, bağlantılar, yapılandırma, metrikler
ve günlükler görünümlerini sunar. Yerel uygulamalar için CPU/bellek geçmişi, çekmece açıldığında
uydurulan örneklerden değil metrik hizmetinden gelir. Okumalar yoklama ile güncellenir; kapsamı
değiştirmek eski seçimi temizler. Bilinmeyen ana bilgisayar kapasitesi bir gösterge olarak çizilmez.
Yerel yaşam döngüsü denetimleri Console izinlerini izler; uzak uygulamalar sahip oldukları yığın
üzerinden yönetilmeye devam eder.

### Konteynerler {#containers}

Omnitron çalışma alanındaki `/containers`, kontrol düzlemi ve atanmamış konteynerler
dahil olmak üzere bu denetleyicinin Docker envanterini gösterir. Bir projede **Tüm yığınlar**,
o projeye ait yerel konteynerleri gösterir ve uzak yığınlarına bağlantılar sunar. Yerel
bir yığın seçimi, tabloyu o yığının kayıtlı sahiplik etiketleriyle daraltır. **Yerel toplam**,
bu kapsamdaki satırları sayar.

Uzak veya küme yığını seçmek, yığın ayrıntı sayfasıyla aynı gözlemleri sunarak düğüme
göre gruplanmış salt okunur altyapıyı gösterir. Kullanılabilir her satır, bildirilen portları,
yaşam döngüsü, sağlığı ve kurulumuyla birlikte hizmeti ve konteyneri gösterir. Bir düğüm boş
bir envanter bildirebilir. Kullanılamayan bir envanter kapsamını ve bildirilen herhangi bir
nedeni gösterir. Çalışma zamanı durumu henüz gözlemlenmemiş bildirimleri incelemek için
**Yapılandırılmış hizmetler** bölümünü genişletin.

Doğrudan giriş, eksik yığın konumlarını paylaşılan proje deposu üzerinden yükler.
Bilinmeyen konumlar yükleniyor durumunu gösterir; başarısız okumalar hatayı açıklar ve
**Yeniden dene** seçeneğini sunar. Sayfa, kullanılamayan yığın meta verilerini hiçbir zaman
uzak yığın bulunmadığının kanıtı olarak değerlendirmez. Durum çubuğu sürekli yenilemeyi
yönetir ve eşzamanlı okuyucular tek bir isteği paylaşır.

Envanter; gözlemlenen durumu, imajı, sağlığı, yayımlanan portları ve kapsamı gösterir.
**Bildirilmedi** durumu sağlık durumunu doğrulamaz ve **Hazır değil**, toplu Docker
sağlığından bağımsız olarak en son yerel konteyner yoklamasını (`probeIssue`) inceler.
Ana bilgisayar birim marjlarını, MinIO yazma sınırlarını (eski tahminlerin yeniden kullanılmasını
önlemek için süresi dolmuş anlık görüntü korumalarıyla) ve etkin ya da duraklatılmış depolama
toplu rezervasyonlarını incelemek için **Alanı kontrol et** seçeneğini açın. Bir satırdan
günlükleri inceleyin. Başlatma, durdurma, kaldırma ve günlük yükleme işlemleri her değişikliği
incelenen konteynerin tam Docker kimliğine (`expectedContainerId`) bağlar, etkilenen konteyner
üzerinde ilerlemeyi gösterir, onaylanmamış yanıtları yenilemeler arasında mutabık kılar ve eski
bir tıklamanın yeniden oluşturulmuş bir konteyner üzerinde işlem yapamaması için eşzamanlı
yinelenen eylemleri önler. Bir yaşam döngüsü isteğinden sonra Console, başka bir eylemi
etkinleştirmeden önce gözlemlenen envanteri yeniler. Zaman aşımı veya bağlantısı kesilmiş RPC,
alındı onayının kullanılamadığı anlamına gelir: işlem zaten tamamlanmış olabilir. Console bu
belirsizliği gösterir ve değişikliği asla otomatik olarak yeniden oynatmaz. Yenileme de
başarısız olursa tablo ayrı bir okuma hatasıyla birlikte son envanteri korur; yeniden denemeden
önce mevcut durumu inceleyin. Diğer hatalar bildirilen nedenlerini korur. Yaşam döngüsü eylemleri
yine de rollere ve sahipliğe tabidir. **Salt okunur** göstergesi küme veya platform
kısıtlamalarını açıklar; nedeni incelemek için üzerine odaklanın.

### Dağıtımlar {#deployments}

Projeler genelindeki aktarımları ve kaydedilen başlatmaları görmek için sistem çalışma alanında **Dağıtımlar** sayfasını açın. Tabloyu daraltmak için bir proje veya yığın seçin. Sahibi bilinen kayıtlı bir yığın, ilgili projenin yığınına bağlantı verir. Güncel durumunu incelemek için **Yığınlar**, bir derleme seçmek için **Sürümler** veya tam olay geçmişi için **Denetim** sayfasını açın.

Varsayılan tablo, kaydedilmişse kaynağı, aktörü ve sürümü dahil olmak üzere yığın başına en son kaydedilen başlatmayı gösterir. Şu anda neyin çalıştığını kanıtlamaz. Ayrı tutulan eski uygulama tablosu, istenen sürüm etiketlerinin ve başarı durumlarının bir yapıt dağıtımı oluşturmadığı daha eski kayıtları korur. Bu tablonun eski mutasyon yolu hem RPC'de hem de Console'da devre dışı bırakılmıştır; dağıtım yapmak veya önceki bir sürüme dönmek için sürüm/yığın iş akışını kullanın.

Aktarım gözlemleri, içe aktarılan yapılandırmalar dahil olmak üzere seçilen projeyi ve yığını izler. Her satır düğümü, uygulamayı, son aşamayı ve tanılama mesajını gösterir. **Aktarım ayrıntıları** işlem kimliğini, gözlem zamanını ve varsa sürüm kimliğini ortaya koyar. Bayat veya kesintiye uğramış bir gözlem, tamamlanma durumunun bilinmediğini gösterir. Daha eski denetleyiciler, ayrı bir genişletilebilir listeye sahip ilişkilendirilmemiş gözlemler döndürebilir. Sayfa yalnızca geçerli kullanıcı için izin verilen görünümleri ister. CLI aynı gözlemleri `omnitron stack progress` aracılığıyla sunar.

### Uyarılar {#alerts}

Tüm çalışma alanlarındaki uyarıları görüntülemek için genel gezinme menüsünden **Uyarılar** sayfasını açın. Durum çubuğu tetiklenen uyarı sayısını gösterdiğinde, doğrudan `/alerts#firing` adresindeki **Etkin Uyarılar** bölümüne gitmek için bu sayıyı seçin. Bu işlem bir proje çalışma alanından da çalışır. Durum çubuğu bağlantısı; uyarı özetini, etkin uyarıları ve kuralları okuma izni gerektirir.

Masaüstü ve sesli bildirimler etkin uyarı okuma iznini kullanır. İlk başarılı okuma, halihazırda tetiklenmekte olanları kaydeder. **Ayarlar** bölümünde seçilen önem derecesi veya üzerindeki sonraki uyarılar, arka plan sekmesi dahil herhangi bir sayfadan size bildirim gönderebilir. Erişimi iptal etmek veya oturumu kapatmak bekleyen okumaları atar. Yeni yetkilendirilmiş bir oturum kendi etkin uyarı listesiyle başlar.

Etkin liste, önem dereceleri, mesajları ve tetiklenme zamanlarıyla birlikte en güncel 100 adede kadar tetiklenen uyarıyı gösterir. Onaylanan bir uyarı çözülene kadar listede kalır. Siz bağlantıyı açmadan önce uyarılar temizlenirse, bölümde etkin uyarı olmadığı gösterilir. Bir uyarıyı onaylamak ve kuralını düzenlemek ilgili izni gerektirir; kural güncellemeleri ve silme işlemleri iyimser bir `expectedRevision` değeri iletir, böylece eşzamanlı düzenlemeler sessizce birbirinin üzerine yazmak yerine temiz bir şekilde başarısız olur.

Birleşik **Bildirimler** çekmecesi (Prism'in `NotificationCenter` bileşeniyle oluşturulmuştur) uyarı ve akış bildirimlerini tek bir akışta birleştirir ve hesap başına özel okundu bilgilerini `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` ve `daemon.inbox_changed` anlık olayı üzerinden sekmeler arasında senkronize eder. İnceleme iletişim kutuları Prism'in `ReviewDialog` bileşenini kullanır; böylece uzun envanterler kaydırılırken başlıklar ve onay eylemleri görünür kalır.

### İşlem Hatları {#pipelines}

Tanımları düzenlemek için **İşlem Hatları** sayfasını, kaydedilmiş bir çalıştırmanın adımlarını incelemek için **Çalıştırmalar** sayfasını açın. Seçilen çalışma alanı, tanımları geçerli hedeflerine göre ve çalıştırmaları kabul sırasında kaydedilen hedeflere göre filtreler; çalıştırmaları doğrudan arayabilir ve her çalıştırmanın hedef kapsamıyla birlikte orijinal otomasyon adını inceleyebilirsiniz. Birden fazla yığında hedefi bulunan bir tanım, eşleşen her çalışma alanında görünür. Yalnızca bir projeye sahip eski bir alındı, o projenin **Tüm yığınlar** görünümü altında yer alır. Sonraki sayfalardaki başarısız okumalar `AdminDataTable` içinde geçerli `page` değerini korur, böylece **Önceki sayfa** erişilebilir kalır.

**Çalıştırmayı iptal et**, operatörlere iptalden sonra uzak bir işlemin devam edebileceğini ve iptalin uzak değişiklikleri geri almadığını hatırlatan bir iptal öncesi uyarı gösterir. İptal RPC yanıtı kaybolursa veya başarısız olursa Console, orijinal çalıştırma kimliğini ve işlem hattını yeniler (iptali asla otomatik olarak yeniden denemez) ve düğümdeki uzak çalışmayı kontrol etme uyarısıyla birlikte gözlemlenen durumu veya erişilemezlik bilgisini görüntüler. Hem çalıştırma geçmişi satırları (ayrıntı erişimi olmasa bile) hem de çalıştırma ayrıntıları; `cancelling`, `cancelled` ve `interrupted` çalıştırmalar için uzak çalışma kontrolü uyarısı gösterir. Herhangi bir adımında `remoteOutcome === 'unconfirmed'` bildirilen çalıştırmalar uyarı durumuna düşürülür, derleme ve dağıtım onay alındılarını bekletir (dağıtım etkinliğinde **Doğrulanmamış** olarak gösterir), doğrulanmamış derleme adımlarını son tamamlanan derleme adımının dışında bırakır ve adım sonuçlarını etiketler (`· Script exited`, `· Remote command exited` veya `· Remote command unconfirmed`). Kesintiye uğramış bir çalıştırmada, hedefi kontrol etmek için **Uzak alındıları incele** veya incelenen işi sürdürmek için **Kalan adımlara devam et** seçeneğini kullanın. Arka plan yoklaması çalıştırmayı etkin bir filtreden kaldırdığında çalıştırma ayrıntısı çekmecesini kapatmak klavye odağını çalıştırma geçmişi tablosu görünüm alanına (veya arama alanına) geri yükler ve `prefers-reduced-motion: reduce` altında kayma animasyonunu atlar.

### İzler {#traces}

`/traces`, `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` ve `OmnitronTraces.getServiceMap` tarafından desteklenen sistem kapsamlı dağıtık iz görüntüleyicisidir. Bir günlük kaydının `traceId` değerinden geçiş yapmak, gezinme bağlamını koruyarak eşleşen izleri doğrudan tek bir sorguda açar ve yükler. İz listesi her 15 saniyede bir `queryTraces` sorgusunu yoklar (iz ayrıntısı iletişim kutusu açıkken duraklatılır; araç çubuğu düğmesi veya `R` ile manuel olarak yenilenebilir).

Son iz listesini (`AdminDataTable` aracılığıyla sayfa başına 10 satır olarak sayfalandırılmış en fazla 50 eşleşen iz) **Servis**, **İşlem** ve **Min süre (ms)** ölçütlerine göre filtreleyin veya tek tıklamayla tüm filtreleri sıfırlayın. Bir iz satırı seçmek, her bir span'in servisini, işlemini, göreli zaman çizelgesi çubuğunu, süresini ve `ok` / `error` durum etiketini gösteren **`TraceTimeline`** bileşenini işleyen kalıcı bir **İz ayrıntıları** iletişim kutusu açar. Listenin üzerinde yer alan **Servis haritası** varsayılan olarak açma/kapatma düğmesinin arkasında daraltılmış durumdadır; genişletildiğinde kendi 15 saniyelik `getServiceMap` yoklamasını çalıştırır ve kaynaktan hedefe çağrı sayılarını, ortalama gecikmeyi ve hata yüzdesini (`row.errorRate > 0` olduğunda vurgulanır) tablo halinde sunar.

### Düğümler {#nodes}

`/nodes` — filo düğüm envanteri. Düğüm başına:
- Durum, ana bilgisayar adı, son görülme zaman damgası.
- Çalışma süresi çubuğu (90 günlük yeşil/sarı/kırmızı segmentler — `getUptimeBar` tarafından desteklenir).
- En son kaydedilen sağlık kontrolü zamanı, daha yavaş çalışan geçmiş veri toplamadan bağımsız olarak düğüm durumuyla birlikte yenilenir. Kullanılamayan bir geçmiş okuması son kanıtı korur ve bir uyarı gösterir.
- SSH bağlantı testi.
- Düğüm başına eylemler: boşalt, kaldır, düzenle.
- Bir düğümün ana bilgisayarını, SSH portunu, kullanıcısını veya kimlik doğrulama yöntemini düzenlemek girilmiş tüm SSH kimlik bilgisi taslaklarını temizler ve yeni hedef için listelenen bir anahtar veya parola açıkça seçilene kadar **Kaydet** düğmesini engeller; keşfedilen anahtarlar asla otomatik olarak seçilmez. Bir düğümü yeniden adlandırmak saklanan kimlik bilgilerini korur. Şifreli bir anahtarı değiştirmek yeni bir parola ifadesi girilmesini veya saklanan parola ifadesini kaldırma seçeneğinin açıkça işaretlenmesini gerektirir. Anahtar keşif erişiminin kaybedilmesi yalnızca anahtar ve parola ifadesi alanlarını temizler.
- **Tanıla**, küme katılımını, sağlıksız düğüm uygulamalarını (eski başarılı kontrolleri güncelmiş gibi sunmak yerine bayat hazırlık kontrollerinin süresini doldurarak) ve bu arka uç tarafından duyurulan alıcı işlemlerini raporlar; sağlıksız düğüm filtreleri kapsamlı tanılamalar incelenirken odağı korur. Daha eski bir arka plan programından eksik olan katılım kanıtı bilinmiyor olarak gösterilir.

**Düğümler → Yönetilen arka uç güncellemeleri** bölümünde bir yönetici, derlemeyi ve sunucu sırasını seçer. **Denetleyici kataloğundan hazırla**, her sunucuya eşleşen mühürlü bir çalışma zamanı dağıtır. Hazırlık işlemi hemen bir bağlantı döndürür ve **Sahip ve geri alma ayrıntıları** altında yeterlilik ilerlemesini, canlı bir geçen süre sayacını, **Ön kontrolde güncel** etiketlerini ve `preflightSelectionRevision` değerini gösterir. **İncelenen planı uygula** seçeneğini seçmeden önce her sunucunun adayını, sahibini ve geri alma hedefini inceleyin. Tekrarlanan veya boş `?rollout=` URL parametreleri **En son dağıtım** sıfırlamasıyla reddedilir; sekme başına `sessionStorage` + devam eden işlem koruması mutabakat sırasında yinelenen plan/uygula tıklamalarını engeller, bayat veya geriye giden alındıları (`discardSuperseded`) atar, **Durumu kontrol et** ve **İsteği takip et** denetimlerini sunar ve bir dağıtım son duruma ulaştığında düğüm tablosunu otomatik olarak yeniler. Görüntüleyiciler neyin tamamlandığını ve yürütmenin nerede durduğunu görmek için alındıyı yeniden açabilir. Yapıt hazırlama, CLI komutları ve kurtarma için [filo devri](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) bölümüne bakın.

### Yedekler {#backups}

Mutasyon çalıştırmadan yedekleme kapsamını, arşiv kayıtlarını ve işlem alındılarını incelemek için **Altyapı → Yedekler** (`/backups`, sistem kapsamı) sayfasını açın. Sayfa, `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` veya `OmnitronBackups.listOperations` izinlerinden en az birini gerektirir. Hem **Yedekler** (`/backups?tab=archives|operations`) hem de **Ayarlar** (`/settings?tab=sessions|security|notifications`) yer imlerine eklenebilir `?tab=` URL'lerini, tarayıcı Geri/İleri geçmişini ve izne duyarlı geri dönüşü destekler; **Ayarlar** etkin oturumları isteğe bağlı olarak yükler. Her sekme açıldığında manuel bir **Yenile** düğmesiyle bağımsız olarak yüklenir ve bir okuma başarısız olursa önceki satırları gizler:

- **Kapsam** (`getBackupStatus`): kabul duraklatma veya doğrulanmamış işlem uyarıları, yapılandırılmış zamanlamalar (sonraki çalıştırma, son geçiş sonucu, hatalar, atlanan ve hariç tutulan sayılar), zamanlanmış hariç tutmalar ve yığın başına kapsam.
- **Arşivler** (`listBackups`): eski kaydedilmemiş kökenleri ve nesne gövdesi kapsamını açıkça belirterek köken, veritabanı, bucket veya arşiv kimliğine göre aranabilir, UTC tarihi ve boyutu içeren tablo.
- **İşlemler** (`listOperations`): işlem kimlikleri ve `Reviewed · outcome still unknown` durumları dahil olmak üzere bekleyen ve incelenen yedekleme/geri yükleme alındıları.

Görüntülenen arşiv kayıtları ve zamanlama adları denetleyici dizininden gelir; hedef erişilebilirliğini doğrulamaz veya geri yükleme hazırlığını kanıtlamaz. Mutasyonlar ve operasyonel kurtarma için [`omnitron backup`](./cli.md#backups) komutunu kullanın.

### Projeler {#projects}

`/projects`, sekme görünür olduğu sürece her 15 saniyede bir yenilenen ve üst başlıktaki çalışma alanı değiştirici ile yansıtılan sistem kapsamlı proje kayıt defteridir. Kayıtlı projeleri ad veya yol bazında arayın; her kart projenin görünen adını ve kayıt tanımlayıcısını, etkin ve toplam kayıtlı yığın sayılarını (birincil ve içe aktarılmış yapılandırma kaynaklarını ayırarak), mutlak dizin yolunu, etkinleştirilmiş yığınları ve kayıt yaşını gösterir; kartı seçmek o projenin çalışma alanını açar. Kayıt düzenlemeleri, proje üst verileri eşzamanlı olarak değiştiğinde bayatlamış incelemelere karşı koruma sağlar.

Kullanılabilir eylemler `OmnitronProject` izinlerini izler:

- **Proje oluştur** (`reviewProjectCreation` ve `createProject`) — incelenmiş bir başlangıç projesi iskeleti oluşturur.
- **Mevcut proje ekle** (`addProject`) — (`omnitron init --existing --check` ile önizledikten sonra) bir Omnitron yapılandırması içeren mevcut depo dizinini kaydeder.
- **Yığınları içe aktar** (`importConfiguration`) — alt dizin yığın yapılandırmalarını seçili projeye bağlar.
- **Proje ayarları** (`updateProject`) — kayıtlı depo yolunu günceller ve bağlı yığın yapılandırmalarını listeler.
- **Kaydı kaldır** (`removeProject`) — diskteki herhangi bir dosyayı veya saklanan kaynakları silmeden projenin kaydını kaldırır; kaldırma engellendiğinde engelleyici nedenleri (`runningStacks > 0` dahil) gösterir.

### Sistem {#system}

Bir daemon çalıştıran ana bilgisayarı incelemek için `/system` sayfasını açın. Rolünüz uzak okumalara izin verdiğinde **Ana bilgisayar**, bağlı daemon'u veya kayıtlı bir mesh düğümünü seçer. Seçili düğüm ve ayrıntı sekmesi URL'de yer alır. Her ölçüm, raporu gönderen ana bilgisayarı, toplama zamanını ve süresini belirtir. **Canlı**, sekme görünür olduğu sürece her beş saniyede bir yoklama yapar. Değerleri karşılaştırmak için duraklatın veya tek bir gözlem için **Sistem anlık görüntüsünü yenile** seçeneğini kullanın.

Omnitron 0.4.15'te, seçili ana bilgisayar bir arıza bildirdiğinde **Depolamayı incele** donanım ölçümlerini açar. **Depolama** sekmesinde donanım durumu ve dosya sistemi kapasitesi birbirinden bağımsız olarak görünür kalır. Dosya sisteminde bol miktarda boş alan olsa bile kaç ayna (mirror) üyesinin senkronize durumda olduğunu görebilirsiniz. Bkz. [Bozulmuş bir aynayı tanılama](diagnostics.md#host-storage-health).

Denetleyici, kimliği doğrulanmış mesh üzerinden seçili düğümden kendi anlık görüntüsünü ister. Her iki ucun da bu okumayı desteklemesi gerekir. Daha eski bir düğüm mesh kimlik bilgisini reddederse, sayfa düğümün adını ve kontrol edilmesi gereken izni belirtir. Bir görüntüleyici düğüm seçebilir. Düğüm kimlik bilgisi yalnızca kendi ana bilgisayarı için yanıt verebilir.

CPU yükü, ayrılmış bellek, en dolu bağlama noktası ve ağ aktarım hızı kompakt bir özette paylaşılır. **Genel Bakış**, ana bilgisayar ve daemon çalışma süresini, süreç belleğini, bildirilen derlemeyi ve genişletilebilir çekirdek başına yükü içerir. **Depolama**, bildirilen tüm bağlama noktalarını kullanım oranına göre kullanılabilir bayt miktarlarıyla birlikte listeler. **Ağ**, bildirilen harici arayüzleri her iki IP ailesi ve bağlantı hızıyla birlikte listeler. Güncellenmiş eşlerde hız, örnekler kullanılabilir olduğunda etkin harici arayüzleri toplar. Daha eski eşler kendi orijinal ağ örnekleme kapsamlarını raporlar.

Kısmi bir anlık görüntü, eksik olan her toplayıcıyı ve nedenini adlandırır. Kullanılamayan bir eş, bir uyarı ile kendi son gözlemini korur. Ana bilgisayar değiştirmek önceki ölçümü temizler. 15 saniyeden eski bir anlık görüntü bayat (stale) olarak işaretlenir. 15 saniyeden daha ileride olan bir uzak saat ayrıca bildirilir. CLI ve ajanlar aynı anlık görüntüyü `omnitron --json system --node <id>` ile alabilir.

### Pano Oluşturucu {#dashboard-builder}

`/dashboard-builder` sayfasını açın, bir pano seçin ve ardından **Düzeni düzenle** seçeneğini seçin. **Panel ekle**; uygulama sayıları ve kaynak toplamları, saklanan CPU veya bellek geçmişi, hatalar ve yeniden başlatmalar, denetleyici çalışma zamanı ya da tetiklenen uyarılar arasından seçim yapmanızı sağlar. Başlığı, genişliği ve isteğe bağlı tam uygulama adını ayarlayın. Bir uygulama paneli seçili projeyi ve yığını takip eder. Denetleyici panelleri kapsamlarını açıkça belirtir.

Bir panelin seçeneklerini kullanarak paneli düzenleyin, daha öne veya daha arkaya taşıyın (eşzamanlı düzen değişikliklerine karşı çakışma korumalı doğrudan klavye taşımaları dahil) ya da kaldırın. Bu eylemler klavyeden de çalışır. Kartlar dar ekranlarda tek sütuna akacak şekilde yeniden düzenlenir. Bir grafiğin **Veri** eylemi, arkasındaki kesin gözlemleri açar. Geçmiş grafikleri, orijinal zaman damgalarına sahip saklanan örnekleri kullanır. Eksik örnekler boşluk bırakır. Kullanılamayan bir kaynak veya eksik izin, etkilenen panelde görünür. Başarısız bir uyarı isteği sıfır sayısına dönüşemez.

**Canlı** duraklatılmışken başka bir veri kaynağı veya geçmiş penceresi seçmek bunu bir kez okur. **Yenile** yeni bir gözlem ister.

**Pano seçenekleri → Ayarlar**; adı, yenileme aralığını ve geçmiş penceresini değiştirir. **Yeni pano** boş bir pano başlatır. **Çoğalt** bağımsız bir düzen oluşturur. **Düzeni dışa aktar** ve **Düzeni içe aktar**, tarayıcılar arasında sürümlenmiş JSON aktarımı yapar. İçe aktarmalar düzeni doğrular ve ayrı bir pano oluşturur. Düzen değişiklikleri bu tarayıcıda kaydedilir. Depolama bir yazma işlemini reddederse kapatmadan önce oturum düzenini dışa aktarın. Belge, panel tanımlarını ve filtreleri içerir. Ölçümler ve izinler alıcı Konsol'dan gelir.

### Ayarlar {#settings}

`/settings`, oturum açmış hesap ve tarayıcıya yerel uyarı tercihleri için dört Prism sekmesi kullanır:

- **Genel** — mevcut hesap profilini (kullanıcı adı, görünen ad, rol, kullanıcı kimliği) **Arka uç çalışma zamanı** kartıyla (`BackendRuntimeCard`) birlikte gösterir.
- **Güvenlik** — `OmnitronAuth.changePassword` çağrılmadan önce istemci tarafında `consolePasswordError` ile doğrulanan self-servis parola değişikliği.
- **Oturumlar** — `OmnitronAuth.getActiveSessions` üzerinden etkin oturumları listeler, `current` oturumunu işaretler, `OmnitronAuth.signOut` aracılığıyla geçerli olmayan oturumları tek tek iptal eder ve birden fazla başka oturum etkin olduğunda **Diğer Tümünü İptal Et** seçeneğini sunar.
- **Bildirimler** — masaüstü bildirimleri (etkinleştirildiğinde tarayıcı `Notification` izni ister), sesli uyarılar ve minimum önem eşiği (`ALERT_SEVERITIES`: `info`, `warning`, `critical`) için tarayıcıya yerel (`localStorage`) anahtarlar.

Tema seçimi (**Açık**, **Koyu**, **Sistem temasını kullan**), ayrı bir Ayarlar sekmesi yerine üst başlıktaki **Hesap** menüsünde yer alır.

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

Erişim belirteci, `sessionStorage` içinde `omnitron_token` anahtarı altında tutulur (Prism'in `SessionTokenStorage` bileşeni aracılığıyla). Oturumu kapatma işlemi bunu temizler ve `OmnitronAuth.signOut({ sessionId })` çağrısını yapar. `signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` yöntemleri anonim aktarım erişimi tanımlar. Oturum kimlikleri taşıyıcı kimlik bilgileri olarak kalır; kimliği doğrulanmış oturum kapatma işlemi ek olarak sahipliği kontrol eder.

## Kullanıcı arayüzünde RBAC {#rbac-in-the-ui}

Web uygulaması, daemon'un üç insan rolünü (`viewer`, `operator`, `admin`) `OmnitronAccess.describe()` üzerinden kullanır. Yanıt, etkin RPC dekoratörlerinden ve yetkilendirme kurallarından oluşturulur. Tarayıcıda bağımsız olarak tutulan ayrı bir rol matrisi yoktur.

| Yüzey | Davranış |
| --- | --- |
| Gezinme ve korumalı sayfalar | Yalnızca destekleyen okuma yöntemi yetkilendirildiğinde gösterilir (`/audit` hem `OmnitronAudit.available` hem de `OmnitronAudit.list` gerektirir; proje `/pipelines` sayfası `OmnitronPipelines.listWorkspace` gerektirir; `/backups` herhangi bir `OmnitronBackups` okuma izni gerektirir) |
| Değişiklik kontrolleri ve iletişim kutuları | Karşılık gelen RPC yeteneği yoksa gizlenir |
| Erişim | Geçerli hesabın yöntem izinlerini gösterir; yönetici hesap kontrolleri kendi izinlerini gerektirir |
| SSH çalışma alanı | Yalnızca yöneticiye özeldir; her işlemde canlı oturum ve sahiplik kontrolleri uygulanır |
| Ayarlar | Geçerli hesap/oturum tercihleri ve parola değişiklikleri |

`useAccess()` ve `Can`, tipli `service.method` yeteneklerini tüketir; `AccessBoundary`, Prism'in yalnızca koruma (guard-only) kimlik doğrulama girişini kullanır. Eksik veya başarısız doğrulama hiçbir yetki vermez. Daemon her isteği bağımsız olarak zorunlu kılar. Sınırlar ve genişletme noktaları için bkz. [Konsol erişimi](./access.md).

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

Kanallar `ALL_EVENT_CHANNELS` listesine göre doğrulanır (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` vb. — bilinmeyen adlar `400 Bad Request` döndürür) ve `unsubscribe()` çağıran eşin aboneliğini serbest bıraktığı için argüman almaz. Konsol, tek bir Netron API'si için iki aktarım katmanı kullanır. `OmnitronLogs.queryLogs` ve `OmnitronNodes.getKernelRollout` gibi tipli çağrılar `/netron/` altındaki HTTP aktarımını kullanır (belirsiz aktarım kopmalarını doğrulanmış hatalardan `@omnitron-dev/omnitron/dto/services` içindeki `isLostRpcAcknowledgement` ile ayırt eder). Anlık itme (push) olayları `/ws` adresindeki WebSocket aktarımını kullanır. Tarayıcı, Netron eşinin kimliğini doğrular ve `OmnitronEvents` üzerinden abone olur.

Web uygulaması, paylaşılan gerçek zamanlı depoyu besleyen tek bir `DaemonWsClient` (`src/netron/ws-client.ts`) üzerinden abone olur. Durum çubuğu; Erişim, Dosyalar veya Terminal sayfalarına doğrudan giriş dahil olmak üzere kimliği doğrulanmış Konsol boyunca bir aboneliği açık tutar. Sayfa abonelikleri aynı bağlantıyı paylaşır; bir sayfadan ayrılmak durum çubuğunun bağlantısını kesmez.

**Canlı**, hem kimlik doğrulamanın hem de olay aboneliğinin başarılı olduğu anlamına gelir. **Yoklama**, push mekanizmasının kullanılamadığı ve güncellemelerin sınırlı yoklama ile sağlandığı anlamına gelir. Son tüketiciyi serbest bırakmak bağlantı durumunu hemen sıfırlar; önceden bağlı bir sayfa geride bayat bir Canlı göstergesi bırakamaz. Oturum kapatma ve iptal edilen oturumlar kendi aboneliklerini kapatır. Bu kurallar her yetkili rol için geçerlidir.

## Derleme / çalışma modları {#build--run-modes}

### Geliştirme modu {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC istemcisi göreli bir `baseUrl` kullanır; bu nedenle Vite geliştirme sunucusu onun yerine daemon'a proxy yönlendirmesi yapar (bkz. `vite.config.ts`): `/netron/*` → `http://localhost:9801` (daemon HTTP) ve `/ws` → `:9802` üzerindeki daemon Netron WebSocket aktarımı. Daemon halihazırda çalışıyor olmalıdır (`omnitron up`).

Geliştirme sunucusu kasıtlı olarak `9800`–`9803` aralığının dışında, `9810` portunda çalışır. Eskiden daemon'ın WebSocket portu olan `9802` portunu istediği için konuşmak üzere var olduğu daemon çalışırken başlatılamıyordu ve kendi `/ws` proxy'si yine kendisine yönleniyordu. Üretim derlemesinde kullandığınız aynı hesapla oturum açın — `001_initial_schema` geçişi (migration) daemon ilk başlatıldığında `admin` parolasına sahip tek bir `admin` kullanıcısı oluşturur ve dışarıya açılmadan önce parola Ayarlar → Güvenlik üzerinden değiştirilmelidir. Bu başlangıç kimlik bilgisi kullanımda olduğu sürece Console başlatma işlemi loopback adresine geri döner. Bir master, kimlik bilgisi doğrulaması bu başlangıç parolasının artık kabul edilmediğini onaylayana kadar herkese açık TCP/HTTP/WebSocket kaydını reddeder; doğrulama erişilemez durumda olduğunda da yayımlamayı reddeder.

### Üretim derlemesi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Derlenen paket `webapp/dist/` dizinine çıkar. Doğrudan daemon tarafından **sunulmaz** — `omnitron webapp start`, `dist/` dizinini bağlayan (mount), onu `:9800` portunda sunan ve `/netron/*` isteklerini daemon'ın HTTP dinleyicisine (`:9801`), `/ws` isteklerini ise WebSocket aktarımına (`:9802`) ters proxy ile yönlendiren bir `omnitron-nginx` konteyneri başlatır.

Çalışan bir nginx konteyneri bu dizini doğrudan okuyabilir. Console trafik sunarken doğrulama yapmak için Omni depo kök dizininden [izole derlemeyi](#publishing-console-updates) kullanın. Çıktı dizini yeni olmalıdır.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Bir değişiklik RPC servisleri eklediğinde arka ucu ve ön ucu birlikte etkinleştirin. `OmnitronAccess` ve `OmnitronTerminal` master başlatılırken kaydedilir; tarayıcı varlıklarını kopyalamak bunları etkinleştiremez. Daemon yeniden başlatmasını denetlenen iş yüklerine göre planlayın, yeni servisleri CLI üzerinden doğrulayın ve ardından sunulan varlıkları değiştirin. Geri alma (rollback) için önceki ön ucu erişilebilir tutun.

Yeniden başlatmadan önce yalnızca toplam çevrimiçi sayısını değil, her uygulamanın durumunu ve alt süreç (child-process) durumunu kaydedin. Yerel çalıştırılabilir dosyaların hâlâ mevcut olduğunu, kurulu bağımlılık grafiğinin hedeflenen Titan örneğini çözümlediğini ve değişmez (immutable) çalışma zamanı kontrollerinin geçtiğini doğrulayın. Uzun süredir çalışan süreçler, disk üzerindeki bağımlılıkları temiz bir başlatmayla uyumsuz hale geldikten sonra bile sağlıklı kalabilir.

Önceki arka ucu, ön ucu, yapılandırmayı, tutarlı veritabanı anlık görüntüsünü, kilit dosyalarını (lockfile) ve gerçek bağımlılık artifaktlarını koruyun. Tek başına bir kaynak revizyonu veya karma (hash) manifesti, arşivlenmemiş bir geliştirme bağlantılı (development-linked) çalışma zamanını yeniden oluşturamaz. Yeni bağımlılıkları kabul etmek için bir deneyin eski bütünlük karmasını (integrity hash) değiştirmeyin; ayrı bir devamlılık kaydı oluşturun ve önceki sonuçlarını saklayın.

Etkinleştirmeden sonra `omnitron access show` ile etkin izinleri doğrulayın, önceden çalışan her süreci temel durumla (baseline) karşılaştırın ve süreç durumuna ek olarak uygulama sağlığını da kontrol edin. Yönetici (admin), operatör ve izleyici (viewer) görünümlerini, oturum iptalini ve bağımsız olarak doğrulanmış bir SSH bağlantısını test edin. Güven değişikliklerinin ve terminal yaşam döngüsü olaylarının Denetim'de (Audit) göründüğünü doğrulayın. Doğrulamadan sonra geçici test hesaplarını kaldırın ve test kabuklarını kapatın.

### Web uygulamasını açma {#open-the-webapp}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | Paketi derler (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Statik dosyalar + ağ geçidini sunan `omnitron-nginx` konteynerini başlatır (`-f`/`--force` yeniden oluşturur) |
| `omnitron webapp stop` | nginx konteynerini durdurur ve kaldırır |
| `omnitron webapp status` | Console konteynerinin çalışır / sağlıklı olup olmadığını bildirir |
| `omnitron webapp open` | Çalışan web uygulamasını sistem tarayıcısında açar (durmuşsa önce başlatır) |

Tüm Console yaşam döngüsü komutları, ilerleme metni olmadan tek bir yapılandırılmış sonuç döndüren `--json` seçeneğini destekler. Başarılı başlatma sonrasındaki başarısız bir takip adımı, Console'un tekrar durdurulduğunu ima etmek yerine `outcome: "applied"` olarak raporlanır. Gözlemlenen konteyner durumunu incelemek için `omnitron --json webapp status` komutunu kullanın; bkz. [CLI çıktısı ve yaşam döngüsü sonuçları](./cli.md#webapp-console-ui).


## Proje değiştirici {#project-switcher}

Üst bilgi (header), geçerli URL tarafından adlandırılan çalışma alanını gösterir. Bir projeyi yeniden ziyaret etmek için çalışma alanı menüsünü kullanın. Başka bir projeye ait bir bağlantıyı açmak, yeni bir sekmede bile sizi kaynağın sahibine götürür. Tarayıcının Geri düğmesi önceki adrese ve onun yığın (stack) filtresine döner.

## Boş ve erişilemeyen veriler {#empty--error-states}

Sıfır kayıtla tamamlanan bir envanter boş durum (empty state) gösterir. İlk okuma hatası, hatayı ve yeniden deneme eylemini gösterir. Önceki bir başarının ardından yenileme başarısız olduğunda, son gözlemi koruyan sayfalar bunu bayat (stale) olarak etiketler. Erişim reddi, etkilenen görünümdeki korumalı okumaları temizler. Önceki görünümden geç gelen bir yanıt onu yeniden dolduramaz. Yeniden denemeden önce geçerli çalışma alanını ve izni kontrol edin.

## Performans özellikleri {#performance-characteristics}

- **Kod bölme (Code-splitting)** — her sayfa `React.lazy` ile yüklenir.
- **HMR** — Vite + SWC; geliştirme ortamında anlık güncellenir.
- **Yoklama (Polling) + itme (Push)** — sayfalar belirli aralıklarla daemon'ı yoklar ve paylaşılan `zustand` gerçek zamanlı deposu itilen olayları uygular; TanStack/React Query önbellek katmanı yoktur. `usePolledResource` ve `usePollingEffect`, yoklamayı `useLayoutEffect` içinde bağlar (geri çağırma referanslarını yalnızca işlenmiş render'lardan sonra günceller), böylece React `<Suspense>` bir görünüm askıya alındığında veya gizlendiğinde zamanlayıcıları keser ve arka plan okumalarını duraklatır; ayrıca bağlı envanter okuyucuları düzen (layout) aşaması yoklamaları sırasında erişilebilir kalır.
- `OmnitronEvents` aboneleri için **WebSocket** — sekme başına bir `DaemonWsClient` soketi.

## Yeni sayfa ekleme {#adding-a-new-page}

1. Sayfayı `src/pages/` altına yerleştirin ve tembel (lazy) rotasını `src/routes/index.tsx` içine kaydedin.
2. Sayfanın sistem veya proje kapsamını, gerekli RPC izinlerini ve yığın filtresi desteğini `src/routes/navigation.tsx` içinde bildirin. Kenar çubuğu, komut paleti ve rota koruması aynı tanımı okur. Kaynaklara verilen bağlantılar için paylaşılan çalışma alanı URL oluşturucusunu kullanın.
3. `src/netron/client.ts` içindeki tiplendirilmiş Netron servisi üzerinden okuma yapın. Proje verileri için paylaşılan envanteri, bağımsız olarak yenilenen okumalar için ise `usePolledResource` kancasını yeniden kullanın.
4. Doğrudan girişi, çalışma alanı değişikliklerini ve sayfayı kullanabilen en az ayrıcalıklı rolü test edin.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Gizli bilgileri `localStorage` içinde saklamak.** Yalnızca kimlik doğrulama belirtecini (token) kullanın; gerçek gizli bilgiler için doğru yer daemon'ın `OmnitronSecrets` bileşenidir.
- **Abone olmak yerine yoklama (polling) yapmak.** `OmnitronEvents` değişikliği zaten yayımlıyorsa onu kullanın — daemon'ı birçok RPC gidiş-dönüşünden kurtarır.
- **`AuthGuard` bileşenini atlamak.** Her korumalı rota `<AuthGuard>` sarmalayıcısının altında yer almalıdır; sayfa bazlı geçici kimlik doğrulama kontrolleri tutarsızlığa yol açar.
- **Daemon'ı doğrudan `fetch` ile çağırmak.** `src/netron/client.ts` içindeki tiplendirilmiş servis proxy'lerini kullanın — bearer belirtecini taşırlar ve daemon DTO'larından uçtan uca tip güvenliği sağlarlar.

## SSH ve rol yönetimi {#ssh-and-role-administration}

[SSH çalışma alanı](./terminal.md); bağımsız terminal sekmeleri, bölünmüş görünüm, arama, yapıştırma incelemesi ve Xec üzerinden paylaşılan bir CLI/arka uç yaşam döngüsü sağlar. Tembel yüklenir (lazily loaded) ve ilk kullanımdan sonra gezinme boyunca bağlı (mounted) kalır.

[Erişim](./access.md), çalışan daemon'ın ilkesini her insan rolüne gösterir. Yöneticiler hesap oluşturabilir, rolleri değiştirebilir ve oturumları iptal edebilir. Hesap değişiklikleri ve bunların denetim satırları birlikte işlenir (commit); hesap dizini sorguları hiçbir zaman parola karmalarını (hash) veya ikinci faktör gizli bilgilerini döndürmez.

## Kompakt gezinme ve kaydırma {#compact-navigation-and-scrolling}

Console sayfaları konum ve gezinme için tek bir gezinti izi (breadcrumb) kullanır. Gizli bir birinci düzey başlık ve tarayıcı sekme başlığı, erişilebilirlik için sayfa adını korur. Üst gezinti öğeleri istemci taraflı yönlendirme kullanır; bu nedenle bölümler arasında gezinmek bağlı çalışma alanlarını ve SSH oturumlarını korur. Sayfa eylemleri gezinti izinin yanında kalır; içerik başlıkları kartları ve alt bölümleri tanımlamayı sürdürür.

Etkin kenar çubuğu öğesi, açık kaynağın ait olduğu bölümü belirtir. Üst gezinti izleri, operatörün okuyabildiği envanterlere bağlantı verir. Tarayıcının Geri düğmesi, yönlendiren sayfayı özgün çalışma alanı ve filtresiyle geri yükler.

Uygulama kabuğu kullanılabilir görünüm alanını kaplar. Üst bilgi, gezinme ve durum çubuğu pencere içinde sabit kalırken normal sayfalar ana bölgede kaydırılır. SSH bölmeleri ve topoloji tuvali kendi iç kaydırmalarını yönetir. Durum çubuğu, dar ekranlarda bağlantı ve uygulama sağlığını korurken ikincil ayrıntıları aşamalı olarak gizler. Prism tema belirteçleri terminal arka plan, metin, imleç ve seçim renklerini sağlar.


### İşlemler için geri bildirim {#feedback-for-operations}

Kullanıcı tarafından tetiklenen işler, eylemin gerçekleştiği noktada anında yanıt verir. Console'un paylaşılan
`OperationStatus` bileşeni işlem adını, ilgili bağlamı ve geçen bekleme süresini gösterir;
MUI yükleme düğmeleri yinelenen gönderimleri engeller. On saniyenin ardından durum, hâlâ onay
beklendiğini açıkça belirtir. Bunlar ilerleme tahmini değil, bekleme göstergeleridir.
Ekran okuyucular, her saniye sesli güncelleme yapılmadan işlem durumunu alır; azaltılmış
hareket tercihlerine saygı gösterilir.

SSH bağlantısı kurma/kapatma, dosya açma ve kaydetme, aktarım denetimleri, hesap ve
rol değişiklikleri, yığın içe aktarımları, topoloji okuma/planlama/değişiklikleri, otomasyon
tanımı kayıtları, sürüm temizliği ve manuel düğüm yenileme bu geri bildirimi kullanır.
Hatalar, işlemin istendiği iletişim kutusunda veya çalışma alanında kalır. Mutasyonlar
otomatik olarak yeniden denenmez. Bir istek zaman aşımı, uzak işlemin başarısız
olduğunun veya iptal edildiğinin kanıtı olarak sunulmamalıdır.

Arka plan yenilemesi sırasında geçerli yetkili görünüm son başarılı okumayı koruyabilir.
Açıkça tetiklenen bir yenileme kendi bekleme durumunu gösterir. Aktarımlar, arka plan
servisinden gelen bayt/dosya ilerlemesini korur; yayımlanmayı bekleyen bir yükleme,
yalnızca tüm baytlar iletildiği için tamamlanmış sayılmaz.

Her yeni eylem için tasarım sözleşmesi aynıdır: anında alındı bildirimi, gerçeği yansıtan
bir bekleme durumu, doğrulanmış bir sonuç veya aksiyon alınabilir bir başarısızlık ve talep
üzerine ayrıntılar. Birincil geri bildirimi başlatan denetimin yanında tutun; yinelenen
afişlerden ve iletişim kutularından kaçının. Bilinmeyen tamamlanma durumu ayrı bir durumdur;
asla başarı veya uydurulmuş bir yüzde değildir. Klavye odağı ve erişilebilir durum duyuruları
ek bir etkileşim modu değil, eylemin ayrılmaz bir parçasıdır.

CLI ve ajanlar, Console ile aynı sonuç kategorilerini ve tanılama kimliklerini almalıdır.
HTTP RPC'de kararlı sayısal hatalar; reddedilen erişimi (403), kaybedilen kimliği (401),
çakışmaları (409) ve kullanılamayan yetkiyi (503) ayırt eder. Ne bir döndürme göstergesi
(spinner) ne de İngilizce bir hata dizesi bir otomasyon sözleşmesidir.

### Genişletilmiş bir günlük olayını okuma {#reading-an-expanded-log-event}

Genişletilmiş bir olay, ince ayırıcılarla ayrılmış dar bir düzey vurgusu ve hizalanmış
bağlam ile seçilen satırı tek bir yüzeyde sürdürür. Çok satırlı iletiler satır sonlarını
korur ve uzun belirteçler görünüm alanı içinde kaydırılır. Dar pencerelerde ileti; zaman,
uygulama ve düzey alanlarının altına taşınır ve üst veri alanları alt alta sıralanır.

Satır üzerindeyken **Enter** veya **Space** tuşu olayı genişletir. **Escape** olayı daraltır
ve odağı açma denetimine geri döndürür. Uygulama alanları, olay ve yakalama zamanları,
kaynak akışı, iz ve etiketler bir JSON kartı açılmadan okunabilir kalır.
**Ham olay**, yakalama sırası ve alındı üst verileri dahil olmak üzere özgün kaydın
tamamını gösterir. **JSON kopyala** bu kaydı kopyalar ve pano hatasını seçilebilir
metin yedeğiyle bildirir.

### Tablolar, filtreler ve katmanlar {#tables-filters-and-overlays}

Paylaşılan Prism `Table` ve `AdminDataTable` bileşenleri, yatay kaydırmayı
`TableViewport` içinde tutar. Klavye ile kaydırmak için adlandırılmış bir tablo bölgesine
odaklanın; `onRowClick` özelliğine sahip satırlar da iç içe bağlantıları veya düğmeleri
engellemeden Enter ve Space tuşlarını kabul eder. Sayfalama, kaydırılan satırların dışında
kalır ve kapsayıcısı daraldığında yeniden düzenlenir. `maxHeight` sayfalama bölümünü değil,
satırları sınırlar. Console, geniş operasyonel tablolara sütunlarını pencereye sıkıştırmak
yerine minimum bir okunabilir genişlik verir.

Denetim (Audit), projeler genelindeki kontrol düzlemi eylemlerinin yalnızca yöneticilere
açık bir geçmişidir; çalışma alanı seçicisi bunu daraltmaz. Kaynak, eylem ve aktör filtreleri
açıkça belirtilir. Her satır kompakt bir zaman damgası, eylem, sonuç ve aktör gösterir.
Tam zamanı, kaynağı, kökeni ve yapılandırılmış ayrıntıları uygulama günlükleriyle aynı alan
oluşturucu üzerinden okumak için satırı tıklayarak, Enter veya Space ile genişletin.
Escape ayrıntıları daraltır. Uzun tanımlayıcılar satır içinde alt satıra kaydırılır.

Aktör rozetleri; **Yerel istemci** (özel Unix soketi üzerinden kabul edilen
`omnitron-local`, CLI veya MCP), **Sistem** (arka plan servisinin kendi eylemi),
**Servis** (başka bir kontrol düzlemi sorumlusu) ve **Kullanıcı** (bir Console hesabı)
arasındaki ayrımı korur. Depolanan tam kimlik ayrıntılarda erişilebilir kalır; bir rozet
kullanıcı adı uydurmaz veya farklı sorumluları birleştirmez.

**Daha eskileri yükle** görünür sayfayı dondurur ve son girdinin kimliğini (ID) izler.
Sunucu, zaman damgası eşitliklerini kimliğe göre sıralar ve zaman damgalarını PostgreSQL
içinde karşılaştırır; böylece JavaScript'in daha düşük zaman damgası duyarlılığı kayıtları
atlayamaz. **Sürdür** veya **Yenile** en yeni sayfaya geri döner. Silinmiş bir imleç
yenileme gerektirir; erişilemeyen bir geçmiş, boş ve sağlıklı bir iz gibi gösterilmez.
Yapılandırılmış ayrıntılar sınırlandırılır ve kimlik bilgileri hem yazma hem de okuma
sırasında, eski kayıtlardaki iç içe diziler dahil olmak üzere sansürlenir. Geçmişe dönük
`[object]` yer tutucuları, hiçbir zaman depolanmamış bilgileri kurtaramaz.

Erişim bölümü kompakt bir hesap eylem menüsü, daraltılabilir bir rol referansı ve
açık bir eşleşme yok durumuna sahip temizlenebilir bir izin araması kullanır. İzinler
arka plan servisinden gelmeye devam eder; görsel yeniden düzenleme politikayı değiştirmez.

Formlar ve menüler Prism'in MUI geçersiz kılmalarını devralır. İletişim kutuları `100dvh`
kullanarak küçük görünüm alanlarını doldurur; eylem düğmeleri erişilebilir kalırken
içerikleri kaydırılır. Uzun menü etiketleri alt satıra kayar, form çiftleri küçük
pencerelerde alt alta sıralanır ve ikincil hesap eylemleri kapatıldığında klavye odağını
kendi tetikleyicisine geri döndürür. Bir işlemi gözden geçirmek için bir onay iletişim
kutusu açın; yalnızca bir menü veya form açmak işlemi yürütmez.

Çalışma alanı seçimi; satır eylemleri, Select denetimleri ve bağlam menüleriyle aynı
MUI menüsünü ve Prism boşluk düzenini kullanır. Menü grupları simetrik ayırıcı
boşluklarına sahiptir ve menü görünüm alanı içinde tek bir klavye bölgesi olarak
kaydırılır. Ok tuşları öğeler arasında gezinir; Home/End tuşları menünün uçlarına ulaşır.
**Proje ekle** mevcut kayıt formunu açar ve yalnızca `OmnitronProject.addProject`
yetkisiyle sunulur; formu açmak herhangi bir kayıt işlemi gerçekleştirmez.

Tüm Console testlerini `pnpm --dir apps/omnitron/webapp test` komutuyla çalıştırın.
Bu komut, gerçek topoloji düğümü bağlantı noktaları dahil olmak üzere paket test takımıyla
aynı takma adları kullanarak hem `test/webapp` testlerini hem de `webapp/src` içindeki
ilgili testleri kapsar.

Console, Prism'den gelen paylaşılan `omnitronTheme` temasını `PrismProvider` bileşenine aktarır. Tema; açık ve koyu yüzeyleri, bileşen geometrisini ve etkileşim durumlarını sağlar.

## Otomasyon çalışma alanı {#automation-workspace}

Yöneticiler görev bağımlılıklarını düzenlemek, yürütme hedeflerini seçmek ve bir çalıştırmayı başlatmadan önce tam tanımı gözden geçirmek için **Pipelines** bölümünü kullanır. Adımlarını ve çıktısını incelemek için kayıtlı bir çalıştırmayı açın. [Ardışık düzen yürütme ve kurtarma](./automation.md)

**Flows** kaynakları, kararları ve çıktıları birbirine bağlar. Bir yönetici, seçili çalışma alanında grafiği etkinleştirmeden önce örnek bir olayı test edebilir ve önerilen etkiyi inceleyebilir. [Olay akışı oluşturma](./flows.md)

**Agent Studio**, bir operatörü yerel abonelik bağlayıcıları aracılığıyla bir ekibe bağlar. Sistem çalışma alanında bir görüşme, proje başlangıç şablonu önerebilir. Bir proje çalışma alanında konuşma o projeye aittir ve tek bir yığınla sınırlandırılabilir. Taslaklar, ekler ve bekleyen gönderimler özgün konuşmalarına yalıtılmış kalır ve yinelenen sorgu hedefi kimlikleri reddedilir. Operatör öneriyi gözden geçirir. Dosya oluşturma ve dağıtım, ilgili servislerin izinlerini ve inceleme sürecini kullanır. [Agent Studio'yu deneyin](./studio.md#try-agent-studio)

## İzleme yapılandırması {#watch-configuration}

İzlemeyi yeniden etkinleştirmek, kayıtlı bir projeden seçilen bir yapılandırma da dahil olmak üzere arka plan servisinin son kabul edilen önyükleme veya yeniden yükleme yapılandırmasını kullanır. Çağıranın çalışma dizininden ilgisiz bir yapılandırmayı yeniden keşfetmez. Kayıtlı uygulamalar için derleme izleyicileri, klasik dosya izleyicileriyle aynı izleme durumunda görünür.

Tanım okumaları, ilk derlemeler ve izleme yeniden derlemeleri, derleyici kaynak etiketlerini
ve tanılamaları kaynak girdisine göre çözümler. Denetleyici işleminin çalışma dizinine
bağlı değillerdir. Çalışma alanı paket kaynağı aynı çözümleme politikası altında derlenir;
kurulu paketler çalışma zamanı bağımlılık kimliklerini korur.


## Dosya çalışma alanı {#file-workspace}

[Dosyalar](./files.md), iki bağımsız sekmeli düğüm konumu, sürüm denetimli metin düzenleme ve dayanıklı düğümler arası kopyalama sağlar. Prism sekmeleri ve tablo görünüm alanları Console kabuğunu paylaşır; CodeMirror yalnızca bir belge açıldığında yüklenir. Dar pencereler her iki paneli de bir A/B anahtarının arkasında tutar. Varsayılan dışa aktarım, yönetici yetkilendirmesi ve arka plan servisi işletim sistemi hesabıyla sınırlandırılmış `/` dizinidir; düğüm yapılandırması kökleri kısıtlayabilir, salt okunur hale getirebilir veya erişimi devre dışı bırakabilir. Tek bir dizin seçildiğinde, seçilen düğümlerde biçimleri yoklanan açık arşiv dosyası ve paketle-ve-geri-yükle modları sunulur. Aktarım ilerlemesi anlık görüntüleri, kodlamayı, ağ baytlarını, geri yüklemeyi ve tamamlanmamış yayımlamayı birbirinden ayırır; temizlik hataları için özel bir yeniden deneme eylemi korunur.


## Paylaşılan API sözleşmeleri {#shared-api-contracts}

Console ve CLI, yalıtılmış dahili servis başlatma sözleşmelerinin (`shared/dto/internal-service.ts` içindeki `InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin`) yanı sıra `@omnitron-dev/omnitron/dto/services` tarafından dışa aktarılan aktarım (wire) sözleşmelerini paylaşır. Yedekleme kapsamı, denetim sorguları, düğüm sağlığı, kademeli dağıtım (rollout) ilerlemesi ve sürüm derleme ilerlemesi ortak DTO katmanında bildirilir; arka plan servisi uygulamaları da aynı tanımları tüketir. Mevcut servis türü dışa aktarımları uyumluluk amacıyla kullanılabilir kalır. Console tür denetimi; arka plan servisi, veritabanı, komut, servis veya çalışma zamanı uygulama modüllerini yüklemez ve bir derleyici grafiği gerileme testi, `build-console` tarafından çağrılan aynı `@typescript/native` derleyicisini kullanarak Console'un çözümlenmiş tam dosya grafiğini doğrular.

## Console güncellemelerini yayımlama {#publishing-console-updates}

Bir kaynak kod kopyasından çalıştırıldığında `pnpm --filter @omnitron/console build` komutu yayımlamadan önce tür denetimi yapar ve geçici bir dizine derler. `omnitron webapp build` de aynı yolu kullanır. Vite'ın nginx'in sunduğu dizini boşaltmasına asla izin vermez.

Hashlenmiş varlıklar, bağlanmış dizin yerinde kalırken yeni HTML atomik olarak değiştirilmeden önce kabul edilir. Mevcut URL'lerin baytları değişemez. Yayımlayıcı en az üç nesil ve yedi günlük bir ek süre saklar; temizlik işlemi yalnızca yayım defterinde (publication ledger) kayıtlı olan ve baytları değişmemiş dosyaları kaldırır. İlgisiz dosyaları asla budamaz. Defter ve münhasır yazıcı kilidi web kökünün dışında, `dist` dizininin yanında yer alır. Sonlandırılan bir yayımlayıcı, inceleme için PID'sini içeren bir kilit bırakır; kilidi kaldırmadan önce işlemin durduğundan emin olun.

Çalışma zamanı dondurucusu, `webapp/dist/index.html` olmadan bir `webapp` dizini içeren paketleri reddeder. Dondurmadan önce önceden derlenmiş tam Console'u ekleyin; kasıtlı olarak başsız (headless) bir paket `webapp` dizinini tamamen dışarıda bırakır. Eksik varlıkları eklemek için mühürlenmiş bir çalışma zamanını asla değiştirmeyin: eksiksiz bir yapay nesne (artifact) hazırlayın, doğrulayın, ardından [arka uç devri](./backend-handoff.md) iş akışı üzerinden etkinleştirin ve Console kapsayıcısını `omnitron webapp start` ile uzlaştırın.

Yalnızca başarılı varlık yanıtları önbelleğe alınır: içerik hash'li URL'ler değişmezdir (immutable); hash'lenmemiş varlıklar bir saat sonra yeniden doğrulama gerektirir. Eksik parçalar (404) dahil başarısız yanıtlar `Cache-Control: no-store` kullanır. Bu, geçici olarak eksik bir dosyanın kurtarma sonrasında tarayıcıyı başarısız bir rotada tutmasını önler. Eski sürümlerden bu tür hataları önbelleğe almış tarayıcılar için zorla yenileme (hard reload) gerekebilir.

Açık bir sekme yüklediği derlemeyi korur. Console, [Prism güncelleme izleyicisini](../frontend/prism/components.md#update-notices) kullanarak kendi derleme kimliğini `/console-version.json` içindeki sürümle karşılaştırır. İki bildirim farklı nedenlerle **Yeniden Yükle** seçeneği sunar.

- **Console güncellemesi mevcut.** Sunucu farklı bir derleme kimliği bildirdi.
- **Bu sayfa yüklenemedi.** Bir kaynak yüklenemedi. Yeni bir derlemenin mevcut olduğunu varsaymadan önce bağlantıyı kontrol edin.

Başarısız bir rota açık düzenleyicileri ve terminalleri bağlı bırakır. **Yeniden Yükle**'yi seçmeden önce taslağınızı kaydedin ve bekleyen tüm işlemleri kontrol edin. Dosya düzenleyicisinin kaydedilmemiş değişiklik koruması açık bir yeniden yükleme için de geçerlidir. Console sayfayı otomatik olarak yenilemez veya bir komutu yinelemez.

Omni kaynak kökünden bir adayı denetlemek, paketlemek ve damgalamak için yeni bir hedefle `pnpm exec xec build-console --out-dir` komutunu kullanın. İncelenmiş bir kaynak kod kopyasından yayımlamak için aşağıdaki komutu çalıştırın. Bu komut yeniden derler ve söz konusu kopyanın `webapp/dist` dizinini günceller.

```bash
pnpm exec xec build-console
```

Kurtarma amacıyla önceki incelenmiş kaynak kod kopyasını, kilidi ve varlıkları saklayın. Yalnızca Console'u kapsayan bir güncelleme arka plan servisini (daemon), uygulamaları veya deney çalışanlarını yeniden başlatmaz. Arka uç kodunu güncellemek ayrı bir [daemon bakım işlemi](./daemon.md#updating-a-source-runtime) olarak kalır.

Console, Prism tarafından kullanılan grafik motorunu çizgi/alan ve çubuk oluşturucular, göstergeler (legend), klavye etkileşimi, araç çubuğu, dışa aktarımlar ve ek açıklamalarla yapılandırır. Diğer Prism tüketicileri varsayılan motorlarını korur. Başka bir grafik türü eklerken Console'un `src/charts.ts` dosyasına ek grafik içe aktarımları ekleyin. MUI/Emotion parçaları kaynak başlatma sırasını korur; parçalama kurallarını değiştirdikten sonra derlenen uygulamayı yalnızca paketleyicinin başarılı çıkış koduyla değil, bir tarayıcıda da test edin.

Yayımlayıcı regresyon paketi; kesintiye uğramış HTML değiştirmeyi, mevcut açık sekme varlıklarını, değişmez URL çakışmalarını ve sınırlı saklamayı kapsar. Paketi `pnpm --filter @omnitron-dev/omnitron test:console-publication` komutuyla çalıştırın.

### Düğüm tanılarında geçmiş kapsamı {#historical-coverage-in-node-diagnostics}

Çoğaltma okuması, sağlıklı bir geçerli kuyruğu kalıcı alındılar (durable receipts) mevcut olmadan önceki kapsamdan ayırır. Denetlenen her kaynak aralığı, kontrol edilen/beklenen satırlar, mevcut ve geri yüklenen kayıtlar, doğrulama zamanı, korunan hassasiyet ve erişilemeyen daha eski geçmiş için **Alındılar öncesi geçmiş · kapsam ve boşluklar** bölümünü genişletin. Bu, `omnitron node check` ile aynı kanıtı kullanır; bkz. [kurtarma prosedürü](./cluster.md#history-before-delivery-receipts).

İncelenmiş bir kurtarma bilinen bir boşluğu kapattığında, açılır bölümde açıklaması, doğrulama zamanı ve ayrı kanıt kaynağı gösterilir. Özgün denetim erişilebilir kalır; çözümlenmemiş hiçbir uyarı başarılı bir geçerli kuyruk okuması tarafından temizlenmez.


### Canlı günlük kuyruğu ve tam geçmiş {#live-log-tail-and-complete-history}

Uygulama kartı en fazla 200 günlük kaydıyla başlar. Bir imleçle canlı kuyruk, yoklama başına en fazla 50 eşleşen olay içeren sınırlı bir pencereyle iki saniyelik aralıklarla yoklama yapar ve tarayıcıda en fazla 2.000 satır tutar. Dolan bir pencere açıkça işaretlenir: ani bir yoğunluk kuyruğun görüntüleyebildiğini aşabilir. Daha erken kaynak zaman damgalarına sahip geç gelen olaylar da dahil olmak üzere saklanan veritabanı kaydının tamamı için geçmiş zaman aralığı ve sayfalama kullanın. Yakalama/günlük (capture/journal) ve veritabanı onay göstergeleri, bu sınırlı görünümden bağımsız olarak kalıcı depolamayı tanımlar. Sağlıklı bir alım (ingestion) göstergesi, depolanan her satırın o anda ekranda olduğu anlamına gelmez.


### Sürümler ve güncel dağıtımlar {#releases-and-current-deployments}

Sürümler ve yığın ayrıntılarındaki **Dağıtım durumu** görünümü, mevcut proje envanterini dağıtım geçmişiyle birleştirir. Her yığının gerçek çalışan/yapılandırılmış uygulama sayısını ve düğüm erişilebilirliğini gösterir. Kaydedilen son dağıtım tarihlenir ve ayrı olarak bağlanır. Denetleyicinin depolanan yapay nesne sayısı seçilen proje filtresini kullanır. Bir yapay nesne derlemek bir yığını başlatmaz. Yöneticiler, proje kapsamlı veya sistem genelinde budamayı önizlemek (etkin yığın seçimlerini koruyarak) ve önizlemenin incelenmiş SHA-256 `review` özetiyle silmeyi onaylamak için **Sürümler → Budama**'yı açabilir. **Sürümler → Derle** (`Project commit` ve `Compare with`) ve düzenleyici sürüm hazırlığı, tam küçük harfli Git OID'lerini (40 karakterli SHA-1 veya 64 karakterli SHA-256) doğrular, proje işlemi (commit) ile karşılaştırma tabanı arasında eşleşen Git nesne biçimleri gerektirir ve adımları `remoteOutcome === 'unconfirmed'` bildiren derleme veya dağıtım alındılarını bekletir.

**Geçmiş: test** tarafsız bir geçmiş etiketidir. **Git: uzak dal yok**, yerel bir dağıtımı değil, derleme zamanı kaynak denetimi gözlemini tanımlar. Mevcut sürümlerini doğrulamayan işlemler **Geçerli sürüm bildirilmedi** gösterir. Başarısız okumalar ve erişilemeyen düğümler bilinmeyen olarak kalır. Envanter yenilemeleri paylaşılan çalışma alanı deposunu yeniden kullanır; proje değiştirmek eski çalışma alanından geç gelen yanıtları atar.

Doğrulanmış başlatma alındıları, düğüm bazında kapsam ve eksik veya çelişkili kanıtlar için somut nedenlerle birlikte dağıtım geçmişinden ayrı görünür. **Kurulu dosyaları incele**, saklanan arşivlerle açık bir salt okunur karşılaştırma başlatır. Eylem ilerlemeyi gösterir ve zaman damgalı sonucunu başlatma kimliğinden ayrı tutar: değiştirilmiş kurulu dosyalar, belirsiz temel sürümler ve desteklenmeyen düğüm arka uçları doğrulanmış çalışan bir sürüme dönüşmez. Eşleşen giriş noktaları tam kurulum bütünlüğü değil, kısmi denetimler olarak etiketlenir.

`omnitron release status <project>` aynı okuma modelini kullanır; aynı isteğe bağlı disk karşılaştırması için `--inspect-installed` ekleyin. Kanıt sınırları, JSON ve çıkış kodları için [Sürümler ve doğrulama](./releases.md#understand-what-is-built-and-what-is-running) bölümüne bakın.

## Ayrıca bkz. {#see-also}

- [CLI](./cli.md) — terminalden aynı operatör yüzeyi
- [Hizmetler referansı](./services-reference.md) — web uygulamasının tükettiği her RPC
- [Mimari](./architecture.md) — web uygulamasının konumlandığı yer
- [Prism](../frontend/prism/index.md) — web uygulamasının kullandığı `@omnitron-dev/prism/netron` RPC istemcisini ve seçili kullanıcı arayüzü bileşenlerini sağlar (arayüzün büyük bölümü MUI'dir)
- [netron-browser](../frontend/netron/browser.md) — Prism'in netron istemcisinin üzerine inşa edildiği temel tarayıcı RPC aktarımı
