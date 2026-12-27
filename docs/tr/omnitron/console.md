---
sidebar_position: 11
id: "tr/omnitron/console"
slug: "/tr/docs/omnitron/console"
title: "Web konsolu"
description: "Doğru uygulamayı bulun, hazırlık durumu ile metrikleri birlikte okuyun ve bir Console görünümünü salt okunur bir CLI kontrolüyle karşılaştırın."
locale: "tr"
canonicalId: "omnitron/console"
canonicalSha256: "4e9cc27616ecb443"
---

# Web konsolu {#web-console}

Console iki farklı soruyu yanıtlamanıza yardımcı olur. **Süreç çevrimiçi mi?**
Örneğini (instance) ve neslini (generation) kontrol edin. **Trafiğe hizmet verebilir mi?**
Uygulamanın hazırlık durumu kontrollerini ve en son gözlemlerini inceleyin.

Yönettiğiniz bir kurulumda ilk olarak `omnitron webapp status` komutunu çalıştırın.
Console çalışıyorken rapordaki URL'yi açın ve oturum açın. `omnitron webapp open`
kısayolu, durdurulmuş durumdaysa geçici bir Console da başlatabilir. Salt okunur
bir kontrol için status komutunu kullanın.

Bu kılavuz [0.4.40 Console](https://github.com/omnitron-dev/omni/tree/v0.4.40/apps/omnitron/webapp)
sürümünü temel alır. CLI ile aynı Netron RPC servislerini kullanır. Seçili çalışma
alanı ve izinleriniz hangi veri ve işlemlerin kullanılabilir olduğunu belirler.

## Uyarı okuma {#read-a-warning}

Ekran görüntüleri Console'un önizleme derlemesinden alınan örnek verileri kullanır.
Yığını, hazırlık durumunu ve metrikleri karşılaştırın. Tam boyutta açmak için bir görsel seçin.

<ConsoleGuide hydrate="visible" locale="tr" />

1. **Sample → staging → Overview** altında `search` için **Process** ve **Health**
   alanlarını karşılaştırın. Yedi uygulamanın tümü çevrimiçidir. Biri uyarı bildirir.
2. **search → Overview** görünümünü açın. Beş kontrolden dördü geçer. Dizin kuyruğu,
   en eskisi 35 saniye önce kuyruğa alınmış 42 belgenin beklediğini bildirir.
3. **Metrics** sekmesini açın. Süreç başladığından beri üç istek 5xx döndürmüştür.
   Gecikme kartı 60 saniyeyi kapsar ve grafikler beş dakikayı gösterir. Hataların
   zamanını yalnızca bu toplam değerden çıkaramazsınız.
4. Uyarı civarındaki zaman aralığını incelemek için uygulama genel bakışında
   **View logs** seçeneğini kullanın. Yeniden başlatmayı düşünmeden önce kuyruğun
   boşalıp boşalmadığını kontrol edin. Tek başına sayı, dizinlemenin durup
   durmadığını söyleyemez.

Aynı yığının ikinci bir görünümü için `sample` projesi ve `staging` yığını ile
[salt okunur komut oluşturucuyu](./cli.md#inspect-one-stack) kullanın. Her iki
addan biri mevcut hedefinizden farklıysa önce çalışma alanını değiştirin.

### Hangi başlatmayı okuyorum? {#which-launch}

Yerel uygulama kartında, denetleyici tanıtıcısı (handle) ve süreç kimliğinin (PID)
yanında **Runtime → Generation** değerini okuyun. Bir uygulama yeniden başlatma
sonrasında da adını koruyabilir. Bir sonuca varmadan önce şu üç paneli kontrol edin.

| Panel | Okumanın kapsadığı alan | Sonraki adım |
| --- | --- | --- |
| **Overview** | Süreç durumu ve hazırlık durumu ayrıdır. Farklı bir nesle ait rapor bu başlatmayı doğrulayamaz. | Önce uyarıları ve hataları okuyun. Raporun süresi dolmuşsa veya yenileme başarısız olduysa, önceki sonuçlara güvenmeden önce zaman damgasını kontrol edin. |
| **Logs** | Kuyruk (tail) yerel uygulama tanıtıcısını izler. Birden fazla başlatmayı kapsayabilir. | Zamanları başlatma zamanıyla karşılaştırın. Kararlı bir pencere okumak için **Pause**, tek seferlik veri çekmek için **Refresh logs** kullanın. |
| **Metrics** | Toplam değer yerel tanıtıcı içindir. CPU ve bellek geçmişi ayrı bir izin gerektirir. | En son, ortalama ve tepe değerler için önce **History**, ardından **Data** seçin. Tire işareti güncel örnek olmadığını, sıfır ise ölçülmüş sıfır değerini gösterir. |

**View logs**, odağı Logs sekmesine taşır. Uygulama URL'sini `?tab=logs` veya
`?tab=metrics` ile yer imlerine ekleyin. Arama metni URL'nin dışında tutulur.
Panel değiştirmek önceki panelin arka plan okumalarını durdurur.

## Çalışma alanı ve yığın kapsamı {#workspace-and-stack-scope}

**Omnitron** denetleyiciyi ve yerel süreçlerini gösterir. **Projects** kayıt defterini açar. Yığınları, uygulamaları ve dağıtımlarıyla çalışmak için bir proje seçin. **Logs** ve **Topology** gibi sayfalar her iki çalışma alanında da kullanılabilir ve ilgili envanteri gösterir.

Örneğin, `reports` ve `billing` projelerinin her ikisinin de bir `dev` yığınında `api` adlı bir uygulama çalıştırdığını varsayalım. Sistem **Overview** görünümünden `reports/dev/api` satırını açın. Hedef adres `/projects/reports/apps/dev/api` olur. Üstbilgi projeyi belirtir ve kenar çubuğunda **Applications** etkindir. Envanter erişiminiz varsa üst içerik haritası (breadcrumb) uygulama listesini açar. Paylaşılan bir bağlantı, yeni bir sekme ve sayfa yenileme aynı uygulamayı tanımlar. Tarayıcıda Geri tuşu geldiğiniz çalışma alanına döner.

Bir projenin tam envanteri için **All stacks** seçeneğini seçin. Listeleri daraltmak için bir yığın seçin; örneğin `/projects/reports/apps?stack=dev`. Yığın ayrıntılarının `/projects/reports/stacks/dev` gibi kendi adresi vardır. Bir sürüm (release) kendi derleme projesine aittir ve birkaç yığından gözlemlere sahip olabilir. Bir yığın seçmek bu gözlemleri daraltır ve başlangıç dağıtım hedefini belirler.

Çalışma alanı rozeti projenin yığın sayısını gösterir. Altbilgi mevcut kapsamı özetler. Dar ekranlarda üstbilgi yalnızca yığın adını gösterir. Uzun bir adı tam olarak okumak için seçiciyi açın.

## Tutarlı eylem yerleşimi {#consistent-action-placement}

Yatay kart ve satır denetimleri kaldırma işlemini baştaki kenara koyar ve olağan
komutlardan önce ek boşluk bırakır. Kart altbilgileri bu olağan komutları sondaki
kenarda bir arada tutar ve gruplar dar ekranlarda alt satıra sarılır. Yalnızca simge
içeren denetimler, yardımcı teknolojiler için eylemlerini ve kaynaklarını tanımlar.

Taşma (overflow) menüleri paylaşılan `RowActions` bileşenini kullanır: önce
olağan komutlar, en sonda ise bir ayırıcının arkasında yıkıcı komutlar yer alır.
Klavye gezintisi bu sırayı izler ve Escape tuşu tetikleyicisine geri döner. Onay
iletişim kutuları İptal seçeneğini açık yıkıcı onaydan önce tutar. Denetimlerin
sırasını değiştirmek hiçbir zaman rol kontrollerini, sahiplik kısıtlamalarını,
devre dışı durumları veya onay adımlarını kaldırmaz.

## Tek klavye modeli {#one-keyboard-model}

Console üç odak düzeyi kullanır: **Console → çalışma alanı bölgesi → denetim**.
Görünür odak halkası etkin denetimi işaretler; dosya seçimi imleçten bağımsızdır.
Komut paleti kenar çubuğuyla aynı yetkilendirilmiş gezintiyi kullanır. Klavye
komutları mevcut eylemleri çağırır ve izin kontrollerini, onay iletişim
kutularını ve devre dışı durumları korur.

| Kapsam | Tuşlar | Eylem |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Kullanılabilir bir sayfa veya komut bul |
| Console | Ctrl/Cmd+/ | Klavye kılavuzunu aç |
| Bölgeler | F6 / Shift+F6 | Gezinti, araçlar, tablolar ve çalışma alanları arasında ileri / geri git |
| Mevcut görünüm | `/`, R | Mevcut aramaya odaklan; mevcut görünümü yenile |
| Denetimler | Tab / Shift+Tab | Denetimler arasında gezin; ok tuşları sekmeleri ve menüleri çalıştırır |
| Tablolar | Up/Down, Home/End, Page Up/Down | Satırlara göz at; Enter açar, Space seçer, Escape görünüm alanına döner |
| Dosya listesi | Tab / Shift+Tab | Dosya listesinden panele gir; dar ekranlar dahil A/B arasında geçiş yap |
| Dosyalar | Escape | Dosya listesi ile denetimleri arasında geçiş yap |
| Dosya listesi | Shift+Up/Down, Space, Ctrl/Cmd+A | Seçimi genişlet, dosyayı seç/kaldır, yüklenen girdileri seç |
| Dosyalar | Enter, Left/Right, Alt+Left/Right | Aç, üst/seçili dizin, dizin geçmişi |
| Dosyalar | Ctrl/Cmd+L | Mevcut yolu düzenle |
| Dosyalar | F2, F4, F5, Delete | Yeniden adlandır, aç/düzenle, diğer panele kopyala, çöp kutusuna taşı |
| Günlükler | Home | Görüntülenen en son günlüklere atla |
| Topoloji | 0, 1 | Grafiği sığdır, okunabilir ölçeği geri yükle |

Bir dosya paneline kenar çubuğundan Tab ile, F6 ile veya programatik odakla
girmek, tıpkı işaretçiyle bir satır seçmek gibi doğrudan dosya listesine iner.
Ardından Tab tuşu A/B arasında geçiş yapar. Escape tuşu, olağan Tab
gezintisinin kullanılabildiği panel araçlarına girer; Escape tekrar listeye döner.
Bir giriş alanına veya seçiciye tıklamak yerel davranışını bilinçli olarak korur.
F6 tuşu iç içe içerik haritaları (breadcrumb) hariç çalışma alanı bölgeleri
arasında geçiş yapar. Ayrıca SSH girdisinden çıkar; bir düzenleyici iletişim
kutusunda yalnızca o iletişim kutusunun sekmeleri, araçları ve belgesi arasında
döngü yapar, arka plan denetimlerine geçmez. Diğer kısayolları ve metin girdileri
o yüzeyde kalır; Console yazılan komutları, metin birleştirmeyi (composition) veya
işlenmiş tuş olaylarını kesmez. İletişim kutuları arka plan komutlarını askıya
alır. Tutulan ve gizli durumdaki bir Files veya SSH çalışma alanı başka bir sayfa
için kısayol çalıştıramaz.

Komut paleti Prism `CommandPalette` bileşenini kullanır; paylaşılan tablo ve
arama davranışı Prism `TableViewport` ve `SearchInput` bileşenlerinden gelir.
Yeni Console bölümleri bu temel bileşenleri ve anlamlı bölgeler için
`data-keyboard-region` niteliğini kullanmalıdır. Mevcut arama/yenileme düğmeleri
`data-console-command` niteliğini sunabilir; özelleştirilmiş çalışma alanları
yalnızca görünürken etkin olan bağlam eylemlerini `useConsoleActions` ile
kaydeder. Başka bir genel keydown dinleyicisi eklemekten kaçının. Her komutun
geri çağırımını işaretçi denetimiyle ortak tutun ve izinleri RPC sınırında
yeniden kontrol edin.

## Topolojide bağımlılık kanıtları {#dependency-evidence-in-topology}

Topoloji, ölçülen süreç/konteyner durumunu yapılandırılmış ilişkilerle birleştirir.
`OmnitronProject.getTopology`, başlatma oluşturucuyla aynı uygulama tanımlarını,
altyapı çözümleyicisini, ortam önceliğini ve yığın kasası (vault) referanslarını
kullanır. Salt okunur tanılamalar yakalanmış önyükleme meta verilerini ve
yapılandırma dosyalarını kullanır; hiçbir zaman uygulama önyüklemelerini (bootstrap)
içe aktarmaz veya uygulama kaynağını derlemez. Meta veriler arka uç aktarımları
boyunca korunur. Yakalanmış bir bildirim olmadığında dosya/ortam bağımlılıkları
yine de gösterilir ve kapsam eksik olarak işaretlenir. Veritabanı, Redis, S3 ve
bildirilmiş servis uç noktalarının yanı sıra `dependsOn` ilişkilerini çıkarır.
Ayrı bir grafik yapılandırması gerekmez. Paylaşılan servisler her tüketiciden
bağlantı alır; harici uç noktalar, bağımsız bir çalışma zamanı kanıtı olana kadar
**configured / unknown** durumunda ayrı düğümler olarak yer alır.
Yerel bir loopback uç noktası, servisi ve yayımlanan portu tam olarak bir
sağlayıcıyı tanımladığında aynı daemon üzerindeki başka bir projedeki
paylaşılan bir konteynerle eşleşebilir. Uzak loopback adresleri kendi fiziksel
düğümünde kalır; belirsiz eşleşmeler yapılandırılmış uç nokta olarak kalır.
Sistem görünümü uygulamaya özgü kapsam uyarılarını görüntülediği uygulamalarla
sınırlandırırken, proje görünümleri kendi yığın kapsamlarını korur.

Sağlayıcıları, tüketicileri ve her ilişkiyi kuran yapılandırma anahtarlarını
incelemek için bir düğüm seçip **Connections** sekmesini açın. Oklar tüketiciden
sağlayıcıya doğru yönelir; sahiplik bağlantılarında **Provisioned for** yazar.
Kesikli bağımlılık bağlantıları ölçülen trafiği değil, yapılandırmayı tanımlar.
Kullanıcı bilgileri, URL yolları, sorgu parametreleri, karmalar (hash) ve kimlik
bilgileri hiçbir zaman bu topoloji yanıtına girmez. Eksik tanımlar veya
kullanılamayan arka uç desteği, eksiksiz gibi görünen boş bir grafik yerine
eksik veri mesajı üretir.

Sistem çalışma alanı, bu daemon'ın uygulamalarını ve konteynerlerini projeler
genelindeki uzak yığın gözlemleriyle birleştirir; bir proje çalışma alanı bu
envanteri daraltır. Bu bir paket izleme (packet trace) değildir: yalnızca uygulama
kodunun içinde oluşturulan keyfi bağlantılar çıkarılmaz ve mevcut yapılandırma,
henüz yeniden başlatılmamış bir süreçten farklı olabilir. Yeşil bir konteyner
her tüketicinin ona olan bağlantısını değil, kendi bildirdiği sağlığı doğrular.

CLI aynı kanıtları döndürür:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Tüketici/sağlayıcı şeritleri bağlantılar için boşluk bırakır ve dar ekranlarda tek
sütuna yeniden akar. Bir düğüm seçmek bağlantılarını vurgular; denetçi ayrıca
metinsel bir temsil de sunar. Kontrol düzlemi boş bir uygulama projesi olarak
değil, sistem çalışma alanı olarak bir kez görünür. Paket kimliği onu tesadüfen
`omnitron` olarak adlandırılmış bir kullanıcı uygulamasından ayırt eder.

## Teknoloji yığını {#tech-stack}

| Katman | Seçim |
| ----- | ------ |
| Çatı (Framework) | React 19 |
| Derleme | `@vitejs/plugin-react-swc` ile Vite 8 |
| Yönlendirme | `react-router-dom` 7 |
| Kullanıcı arayüzü bileşenleri | `@mui/material` (Emotion), `@omnitron-dev/prism` içinden seçili bileşenlerle |
| RPC istemcisi | HTTP + WebSocket üzerinden `@omnitron-dev/prism/netron` (`createMultiBackendClient`) |
| Grafikler | Prism `Chart` / `useChart` (gecikmeli yüklenen ApexCharts) |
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
  - `pages/` — Gecikmeli yüklenen Console bölümleri
  - `components/` — paylaşılan arayüz yapı taşları
  - `hooks/` — özel React kancaları (hooks)
  - `netron/` — Netron istemcisi ve tiplendirilmiş daemon servis bağlamaları
  - `auth/` — oturum, etkin izinler ve sayfa erişimi
  - `stores/` — zustand durum depoları
  - `assets/` — simgeler
  - `utils/`
  - `stubs/` — Prism tarafından çekilen Node yerleşikleri için fs/path taslakları (stubs)
:::

## Rota haritası {#route-map}

Kenar çubuğu ve komut paleti aynı hedefleri, izinleri ve beş görev grubunu (**Çalışma Alanı**, **Teslimat**, **Gözlemlenebilirlik**, **Altyapı** ve **Yönetim**) kullanır. Üst çubukta etiketli bir **Komutlar** tetikleyicisi (`Ctrl/Cmd+K`) ile kullanıcı adınızı ve rolünüzü, açık tema seçeneklerini (**Açık**, **Koyu**, **Sistem temasını kullan**), **Klavye kısayolları** ve **Çıkış yap** öğelerini gösteren bir **Hesap** menüsü bulunur. Daemon, Console çağrı yaptığında her okuma veya işlemi denetler. Oturum açtıktan sonra bir kaynağı çalışma alanına ve genel adına göre açabilirsiniz. Geçersiz veya yetkisiz adresler, reddedilen sorguları yeniden çalıştırmadan erişilebilen ilk açılış sayfasına doğrudan bağlantı içeren bir kullanılamıyor bildirimi gösterir; kayıtlı yer imleri gezinmeden önce izinleri ve mevcut yığınları doğrular.

| Konum | Bölümler | Örnek URL'ler |
| --- | --- | --- |
| Sistem | Projeler, Düğümler, Yedekler, SSH çalışma alanı, Dosyalar, İzler, Uyarılar, Erişim, Denetim, Sistem ve Ayarlar | `/projects`, `/nodes`, `/backups`, `/audit` |
| Proje | Uygulamalar ve Yığınlar | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Her ikisi | Genel Bakış, Agent Studio, Sürümler, Dağıtımlar, İşlem Hatları, Günlükler, Metrikler, Topoloji, Konteynerler ve Pano Oluşturucu | `/` ve `/projects/reports`, `/metrics` ve `/projects/reports/metrics?stack=dev` |

Yerel bir proje uygulaması, kendi projesinin **Uygulamalar** bölümünde açılır. Uzak bir dağıtım ise onu bildiren yığını açar. Bağımsız bir süreç denetleyiciye (controller) aittir ve sistem **Genel Bakış** bölümünden incelenebilir. Bir hesabın bir süreci inceleme izni ile onu başlatma veya durdurma izni ayrı ayrı denetlenir.

## Sayfa sayfa {#page-by-page}

### Genel Bakış {#dashboard}

Uzak bir düğümde gözlemlenenler de dahil olmak üzere uygulamalarını görmek için bir proje ve yığın seçin. Sistem çalışma alanında envanter bu daemon'ın süreçlerini kapsar. Özet bölümü çevrimiçi uygulamaları ve çalışan yığınları sayar; seçim için bildirilen CPU ve yerleşik bellek (resident memory) kullanımını toplar.

**Süreç** ve **Sağlık** alanlarını birlikte okuyun. Bir uygulama çevrimiçi olduğu halde sağlık yoklaması (health probe) başarısız olabilir. **Sağlık bilinmiyor**, denetleyicinin herhangi bir gözlemine sahip olmadığı anlamına gelir. Doğrulanmış hatalar ve performansı düşmüş uygulamalar en üstte görünür. Tabloyu daraltmak için uygulama arama alanını (**Uygulamaları filtrele**, Escape tuşu odağı koruyarak temizler) **Dikkat gerektiriyor** seçeneğiyle birlikte kullanın. Durdurulmuş uygulamalar yer tutucu sıfır CPU, bellek, çalışma süresi ve yeniden başlatma sayılarını gizler; **Kaynak dağılımı** yalnızca çevrimiçi uygulamaları kapsar. URL, projede artık mevcut olmayan bir yığını seçerse Genel Bakış, **Tüm yığınları görüntüle** bağlantısını içeren bir uyarı gösterir. **Metrikler** bölümüne sistem çalışma alanından da doğrudan bağlantı verilir. Uygun erişim izniyle, yerel bir ad o uygulamayı açar; uzak bir ad ise onu bildiren yığını açar.

Seçimdeki en yüksek altı CPU veya bellek ölçümünü karşılaştırmak için **Kaynak dağılımı** bölümünü genişletin. Console 0.4.13 sürümünden itibaren başlık ve açılır ok simgesi tek bir açma/kapama kontrolünü paylaşır. Klavye kullanıcıları Tab ile bu kontrole odaklanabilir ve Enter veya Boşluk tuşuyla açıp kapatabilir. Ölçek en büyük ölçümü temel alır. Birden fazla çekirdek kullanıldığında CPU kullanımı %100'ü aşabilir. Başarısız bir yenileme, hatanın kaynağını belirtir ve mevcut son ölçümleri korur. İlk başarılı envanter okumasından önce Console hatayı gösterir ve **Yeniden dene** seçeneğini sunar. Periyodik yoklama (polling), sekme arka planda gizlendiğinde duraklatılır.

### Uygulama listesi ve ayrıntıları {#apps-list--detail}

Bir projede **Uygulamalar** bölümünü açın. Her satır bir dağıtımı ve onun yığınını, süreç durumunu, gözlemlenen sağlığını, örnek sayısını, PID değerini, çalışma süresini, CPU ve bellek kullanımını gösterir. Uygulama veya yığın adına göre arama yapın ya da süreç durumuna göre filtreleyin. Bu filtrelerin temizlenmesi, seçili yığın içindeki envanteri geri yükler.

Yerel bir uygulama için **Genel Bakış**, süreç ölçümlerini ve sağlık denetimlerini gösterir. **Günlükler**, günlük kayıtlarını ve seviye filtrelerini görüntüler. **Metrikler** ise açıldığında geçmiş verileri yükler. İlgili izinlere sahip operatörler durdurulmuş bir uygulamayı başlatabilir, çalışan bir uygulamayı yeniden başlatabilir veya durdurabilir ya da gözlemleri yenileyebilir. Her satır kendi tam nitelikli uygulama tutamacını (handle) doğrular ve tutamaç başına senkron bir işlem içi (in-flight) kilit tutar; böylece tek bir süreç üzerindeki eşzamanlı tıklamalar komutların yinelenmesine yol açmazken diğer satırlar yanıt vermeye devam eder; hatalar yalnızca o proje, yığın ve tutamaç kapsamında kalır. Bir komut zaman aşımına uğrar veya RPC onayını (acknowledgement) kaybederse Console, başarısızlığı kesin bir sonuç gibi bildirmek yerine yeniden denemeden önce süreci kontrol etmenizi önerir ve envanteri yeniler. Uzak yaşam döngüsü eylemleri hedef yığına aittir.

### Yığınlar {#stacks}

**Yığınlar**, geçerli kapsam için çalışma zamanı durumunu, çevrimiçi ve yapılandırılmış uygulamaları ve düğüm sayısını içeren kartları gösterir.

Çalışma zamanını incelemek için bir yığını açın. Özet bölümü hazır olma durumunu, kapsamı (uygulama envanteri kısmi olduğunda `X/Y nodes observed` dahil), çoğaltma (replication) sağlığını (mevcut bir kuyruk olsa bile bir düğüm önem derecesi veya son hata bildirdiğinde `Check replication on N node(s)` uyarısını işaretleyerek) ve gözlemlenen hata ya da koruma sorunlarını (`Not ready`) gösterir. **Çalışma zamanı** sekmesi, istenene kadar PID, çalışma süresi ve tekil örnek sütunlarını daraltılmış halde tutan **Süreç ayrıntıları** anahtarıyla birlikte uygulamaları ve altyapıyı listeler. **Sürümler ve geçmiş** sekmesi başlatma kanıtlarını ve kaydedilmiş sonuçları açıldığında tembel olarak (lazily) yükler ve sürüm durumunu yalnızca etkinken yoklar. **Yapılandırma** sekmesi bildirimi ve altyapı politikasını gösterir. İzin verilen bir değişiklik yetkisine sahip bir operatör için bu sekme **Yapılandırma ve eylemler** olarak görünür. Başlatma, dağıtma ve durdurma işlemleri normal inceleme ve yetkilendirme yollarını kullanır.

Onaylanmış imzalı bir durdurmaya sahip yığın, operatörlere **Kurulu uygulamaları sürdür** seçeneğini sunar. Ayrıntı sayfası her hedefin makbuzunu (receipt), onaylanmış uygulamalarını ve hata nedenini gösterir. Kısmi bir kurtarmadan veya eski bir makbuzdan sonra **Yeni durdurmayı incele…** seçeneği, yeni bir inceleme için envanteri açar. Bkz. [Kurulu uygulamaları sürdür](./projects.md#resume-installed-applications).

Bir yığın kartındaki veya ayrıntı sayfasındaki **Tanıla**, isteğe bağlı bir hazır olma raporu açar. Başlatma işleminden bağımsızdır: hiçbir zaman servis sağlamaz, uygulama başlatmaz, konteyner sağlık komutları çalıştırmaz veya veritabanı geçişleri (migration) uygulamaz. İlerleme göstergesi hemen görünür; sonuçlar bir gözlem zamanı, tekil nedenler ve sonraki eylemleri içerir. **Dikkat gerektiriyor**, doğrulanmış denetimleri gizler. Başarısız bir yenileme önceki raporu korur ve eski (stale) olarak işaretler.

Rapor **Doğrulandı**, **Planlanan değişiklik**, **Engellendi** ve **Doğrulanmadı** durumlarını birbirinden ayırır. Mevcut olmayan bir PostgreSQL konteyneri planlanan bir oluşturma olabilir; başka bir yığına ait bir ad veya kullanımda olan bir port ise engelleyicidir. Eksik imajlar çekilmeyi (pull) gerektirir; eksik adlandırılmış birimler (named volumes) boş olarak başlar. Eksik bağlama noktaları (bind mounts) kullanılabilir boş bir yapılandırma dizini olarak ele alınmak yerine başlatmayı engeller.

Salt okunur tanılama, kayıtlı önyükleme (bootstrap) bildirimlerini ve mevcut statik uygulama yapılandırmasını kullanır. Eksik veya değişmiş bildirimler doğrulanmamış olarak kalır. Yöneticiler, güvenilir proje kodunu yalıtılmış süreçlerde açıkça içe aktaran **Bildirimleri yenile…** seçeneğini kullanabilir ve ardından tanılamayı tekrarlayabilir. Bu işlem, raporu görüntüleme izninden bağımsız bir izne tabidir.

İlk uygulama yerel Docker ön koşullarını denetler. Uzak yığınlar için yapılandırmayı ve yerleşimi doğrular ancak hedef ana bilgisayar ön koşullarını açıkça doğrulanmamış bırakır; bu iş istasyonunun Docker'ını hiçbir zaman uzak bir düğüm için kanıt olarak kullanmaz. Tamamlayıcı RPC ve ana bilgisayar servisi kanıtları için Düğümler tanılamasını ve `omnitron infra inspect project/stack` komutunu kullanın. Veritabanı kimlik bilgileri, şema, geçişler ve uygulamanın başarılı şekilde başlatılması bu denetimin kapsamı dışındadır.

Yığın ve uygulama oranları sırasıyla **çalışan / yapılandırılmış** ve **çevrimiçi / yapılandırılmış dağıtımlar** anlamına gelir. Çalışan bir uzak yığına ve durdurulmuş bir yerel yığına sahip bir proje `1/2 stacks` gösterir ve her iki yığında bildirilen altı uygulama `6/12 apps` olarak görünür. Yalnızca yerel yığını seçmek `0/1` ve `0/6` değerlerini verir. Alt bilgi ve pano, yığınları ve uygulamaları aynı envanter yanıtından okur; geç gelen yanıtlar başka bir çalışma alanının sayaçlarının yerini alamaz. Başarısız gözlemler, eski (stale) işaretiyle birlikte kendi sayılarını korur. Çalışma alanı menüsü, gözlemlenmemiş durumu canlı gibi sunmak yerine etkin olmayan projeler için yapılandırılmış yığın toplamlarını gösterir.

Yerel bir yığının sürüm kartı, kalıcı seçimini **Sonraki başlatma için sürüm** olarak etiketler. Bir sürümü kontrol etmek için **Sürümü dağıt…** seçeneğini açın. **Sürümü hazırla**, bakım penceresinden önce dosyalarını doğrular. Aday sürümün bildirimleri eksik veya eskiyse bir yönetici o sürüm ve yığın için **Bildirimleri güncelle…** seçeneğini kullanabilir. İletişim kutusu, yakalamadan sonra kabul (admission) kontrolünü yeniden yapar. Mevcut süreçlerinin durdurulması gerektiğinde **Yığını incele** hedefi açar. Onaylanmış bir durdurmanın ardından **Dağıt**, seçilen kodu başlatır. **Çalışma ağacını kullan…**, kaynak koddan başlatmaya izin veren durdurulmuş yerel yığınlarda görünür. Yığını kayıtlı dizininden başlatır ve sonraki yeniden başlatmalar için seçimi değiştirir.

**Durdurmayı incele…** içinde yalnızca uygulamaları durdurmak için **Altyapıyı koru** seçeneğini etkinleştirin. Onay düğmesi **Uygulamaları durdur** olur ve envanter, korunan kaynakları **Korunan konteynerler** olarak etiketler. Seçenek kapalıyken **Yığını durdur**, uygulamalar kapandıktan sonra listelenen **Kaldırılacak konteynerler** öğelerini kaldırır. Mod değiştirmek önceki incelemeyi geçersiz kılar ve yeni bir özet (digest) alır; yedek inceleme yüklenirken, eksik kaldığında veya denetleyici tarafından desteklenmediğinde onay devre dışı kalır. Görüntüleyici (viewer) rolündeki bir kullanıcı aynı envanteri inceleyebilir ancak iki durdurma işlemini de yürütemez. Korunan konteynerler, uygulama durumu **Durduruldu** olduğunda bile çalışma zamanı tanılamasında görünür kalır. Her iki mod da seçili sürümü temizlemez ve açık bir başlatma yapılana kadar otomatik uygulama sürdürmeyi devre dışı bırakır.

Seçilen kimlik (ID), başlatma niyetini ifade eder. Mevcut uygulama sağlığı ve sahipten (owner) gelen sürüm kanıtları ise fiili çalışmayı tanımlar. Tek başına bir aktarım kaydı veya seçilen bir kimlik, çalışan her sürecin o sürümü yüklediğini kanıtlayamaz. CLI ve veri kurtarma sınırları için bkz. [Yerel bir yığını sabitle](./releases.md#pin-a-local-stack).

### Günlükler {#logs}

Genel görüntüleyici, yerel ve çoğaltılmış uygulama günlüklerini içerir. Tam bir uygulama tanıtıcısı ve isteğe bağlı olarak kayıtlı bir uzak düğüm seçin. Varsayılan olarak daemon günlüğü kalır; **Tüm Uygulamalar** seçildiğinde bu uygulama filtresi kaldırılır.

**Düğümler → Tanılama → Bu düğümde çalışanlar → Günlükler**, hem uygulamayı hem de kayıt defteri düğümünü `/logs?app=…&node=…` adresine taşır. Bu, üretim projesi yerel makinede kayıtlı olmayan uygulamalar için de çalışır. Aynı tanılama görünümü, her uygulamanın sağlık kararını ve tekil kontrollerini süreç durumundan ayrı olarak gösterir: çevrimiçi bir süreç yine de sağlıksız bir posta kuyruğuna sahip olabilir.

Tanılama; RPC aktarımını, kimlik doğrulamayı, sinyal (heartbeat) güncelliğini ve yeniden deneme zamanlamasını, çoğaltma birikimi ve onaylardan ayrı olarak raporlar. Okuma hataları, boş bir kuyruk veya incelenmemiş bir düğüm gibi görünmek yerine kendi nedenini korur. Geçmişe yönelik onarımlar doğrulanmış/geri yüklenmiş sayıları ayrı ayrı gösterir; okunamayan bir uzlaştırma günlüğü uyarı olarak kalır. Aynı yorumlama `omnitron node check <id>` komutu üzerinden de edinilebilir; bkz. [operasyonel tanılama](./diagnostics.md#rpc-connection-and-replication).

Tanılama, çoğaltma kanalını isteğe bağlı telemetri aktarıcısından (relay) ayırır. Güncel her düğüm aktarıcı gözlemini dışa sunar: bir denetleyici yerel bir veritabanı toplayıcısı raporlayabilir; bir çalışan (worker) açıkça **uygulanamaz** (not applicable) bildirir ve kalıcı çoğaltmayı işaret eder. Eski bir arka uçta eksik olan uç nokta, kimlik doğrulama ve bağlantı hatalarında olduğu gibi **kullanılamıyor** (unavailable) durumunda kalır. CLI ve Konsol aynı sözleşmeyi yorumlar; veri yokluğu hiçbir zaman uydurma bir sağlıklı veya sıfır kayıplı okuma değerine dönüştürülmez.

Canlı mod `OmnitronLogs.streamLogs` uç noktasını yoklar; zaman aralıkları ve daha eski sayfalar `queryLogs` kullanır. Her ikisi de aynı düğüm, uygulama, seviye ve etiket filtrelerini uygular. Geçmiş sayfalama işlemi hem `from` hem de `to` sınırlarını dondurur ve her sayfada sınır satırını yeniden okur; imlecin altında geçmiş veriler kayarsa Konsol, girdileri atlamak veya yinelemek yerine yenileme yapmanızı ister. Filtrelerin temizlenmesi seçili proje ve yığın URL parametrelerini korur. Uygulama, düğüm ve ileti araması görünür kalır. **Filtreler**, etiketleri, seviyeleri, zaman aralıklarını ve kopyalanabilir CLI komutunu genişletir; sayacı, panel daraltılmışken bile etkin gelişmiş filtre gruplarını gösterir. Bu paneli daraltmak sorguyu sıfırlamaz. İletiler dar ekranlarda ayrı bir satır kaplar ve yapılandırılmış meta verisi olmayan girdiler dahil Enter, Boşluk (Space) veya işaretçi ile genişletilebilir. Metin ve önem derecesi renkleri etkin açık veya koyu temayı izler.
Arama, saklanan kayıtlardaki birebir (literal) ileti metniyle eşleşir. Seviye filtresi, canlı ve geçmiş görünümlerde seçilen her seviyeyi tam olarak eşleştirir. Kaynağı tanınabilir bir önem derecesi sağlamamış iletileri bulmak için `unknown` seçeneğini kullanın. Uzak bir düğümde aynı seçim için `omnitron logs <app> --node <node> --level unknown` komutunu kullanın. `--level warn` gibi dereceli bir CLI filtresi daha yüksek önem derecelerini de içerir. Kaynak düğümünü ve yapılandırılmış meta verilerini incelemek için bir satırı genişletin.

Kopyalama denetimi, seçili uygulama/düğüm kapsamı için `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` komutunu sağlar. Arama, seviye ve zaman filtreleri bu temel komuta dahil değildir; CLI `--grep` parametresi bir düzenli ifadedir.

### Metrikler {#metrics}

**Metrikler**, CPU ve yerleşik bellek için 5 dakikalık, 15 dakikalık ve 1 saatlik pencerelerle Prism grafiklerini kullanır. Zaman dilimleri sırasıyla 10 saniyelik, 30 saniyelik ve 1 dakikalık ortalamalardır. Zaman etiketleri tarayıcının yerel saat dilimini kullanır; bayt değerleri ikili birimleri (KiB, MiB, GiB) kullanır. CPU %100 ile sınırlandırılmaz.

Sistem çalışma alanında kartlar denetleyicinin süreçlerini özetler. Bir projede ise, **Uygulamalar** ile aynı envanteri kullanarak seçili yığınlardaki uygulamaları sayarlar. Geçmiş veriler metrik, uygulama ve raporlayan düğüm kimliğini korur. Uzak yığın takma adları yığın dağıtımlarından ve düğüm kayıt defterinden çözümlenir; başka bir makinedeki eşleşen bir uygulama adı dahil edilmez. Uygulama toplamları varsayılandır; alt süreç satırları isteğe bağlıdır ve üst toplamlara eklenmemelidir.

- Bir seriyi gizlemek/göstermek için işaretçi veya klavyeyle seri yongasını (chip) seçin.
- **Veri**, en son değer, ortalama, tepe değeri, örnek sayısı ve son örnek zamanını içeren klavyeyle kaydırılabilir bir tablo açar. Ortalama ve tepe değerleri, ham olay düzeyindeki uç değerleri değil, döndürülen zaman dilimlerini tanımlar.
- Eksik zaman dilimleri çizgide kopukluk oluşturur. Boş bir pencere ile başarısız bir sorgu farklı durumlara sahiptir; başarısız yenilemeler görünür bir uyarı ile önceki grafiği korur.
- **Canlı**, 10 saniyelik yoklamayı denetler. El ile yenileme kullanılabilir kalır. Kapsamı veya pencereyi değiştirmek, Canlı duraklatılmış olsa bile bu seçimi bir kez yükler.
- Günlük alımı açıkça daemon genelindedir. İsteğe bağlı **Günlük deposu** paneli, seçilen zaman penceresinden bağımsız olarak tüm projeler için kümülatif sayıları gösterir. Depo taraması yalnızca panel genişletilmişken ve otomatik olarak dakikada en fazla bir kez çalışır.

Paneller oluşturmak için her iki çalışma alanında da [Pano Oluşturucu](#dashboard-builder) aracını kullanın. CPU ve bellek grafikleri, projenin **Metrikler** sayfasıyla aynı saklanan gözlemleri kullanır.

### Topoloji {#topology}

**Çalışma Alanı** eylemi [hedef düzenleyiciyi](./topology.md) açar: sürümlenmiş taslaklar, yerleşim doğrulaması, bağlantı kanıtları ve gözden geçirilmiş onay. Kabul edilen hedefler, dağıtım ve yeniden başlatma yapılandırmasından ayrıdır; çalışma zamanı geçişleri düzenleyici tarafından yürütülmez.

`/topology`; `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` ve `OmnitronInfra.listContainers` çağrılarından oluşturulan bir dağıtım diyagramıdır. Seçili yığının makinelerini, uygulamalarını, sağlanan hizmetlerini ve ağ geçidini (gateway) gösterir. Kenarlar, gözlemlenen ağ trafiğini değil, beyan edilen hizmet sahipliğini/bağımlılıklarını temsil eder. Eksik bir okuma açıkça etiketlenir.

Grafik, her dağıtımı pencerenin içine sığacak şekilde küçültmek yerine okunabilir bir ölçekte (bir kart sığdığında %100) açılır. Kompakt Prism kartları bir ad, durum ve temel okumaları gösterir; süreç listeleri, imaj tanımlayıcıları ve tam yapılandırma denetçide (inspector) kalır. Bağımlılık grafikleri, net bir yönlendirme oluğuna sahip tüketici/sağlayıcı şeritleri kullanır; dar ekranlarda tek sütuna dönüşürler. Bağımlılık kanıtı olmayan grafikler kompakt bir ızgara kullanır. Bağlantılar denetçisi her bağlantının kanıtını açıklar.

Araç çubuğu düğüm arama, grafik ve liste görünümleri, yakınlaştırma, yerleşim kilidi, tam ekran ve yenileme işlevlerini sunar. **Grafiği sığdır**, her düğümü gösterir. Okunabilir bir ölçeğe dönmek için yüzde değerine tıklayın. Kaydırmak için tuvali sürükleyin, yakınlaştırmak için kıstırma hareketi yapın veya kaydırırken Ctrl/Command tuşunu basılı tutun. Tuval odaktayken ok tuşları kaydırır, `+` ve `-` yakınlaştırır/uzaklaştırır, `0` grafiği sığdırır ve `1` okunabilir görünümü geri yükler. Küçük harita, görünüm alanının çevresinde bir iç boşluğa sahiptir ve bir denetçi açıkken bile tuvalde yeterli alan olduğunda görünür.

Konumunu değiştirmek için bir kartı sürükleyin. Odaklanmış bir kart ok tuşlarıyla hareket eder. Daha uzağa taşımak için Shift tuşunu basılı tutun. **Düğüm konumlarını kilitle**, yanlışlıkla yapılan hareketleri önler. Yerleşimler, seçili proje ve yığın için bu tarayıcıdaki yoklamalar ve yeniden yüklemeler boyunca kalıcıdır. **Düğümleri düzenle**, bu yerleşimleri temizler ve duyarlı düzeni geri yükler. Bir düğümü aramak veya seçmek onu okunabilir bir ölçekte görünüme getirir. Bir kartı taşımak yalnızca harita üzerindeki konumunu değiştirir.

Beyan edilen bağlantılar farklı bağlantı noktaları kullanır ve araya giren kartların etrafından dolaşır. Paylaşılan bağımlılıklar ayrı hatlar kullanır. Aynı sütundaki kartlar arasındaki bağlantılar, yanlarındaki boş alanı kullanır. Geniş tuvaller dağıtım gruplarını yan yana yerleştirir. Dar ekranlar tek sütun sunar. Doğrudan bağlantılarını vurgulamak için bir düğüm seçin veya bunları izole etmek için **Bağlantılara odaklan** seçeneğini kullanın. Kayıtlı kanıtlar için **Bağlantılar** sekmesini açın. Bir kart bir rotayı engelliyorsa, ilişkisi bu listede erişilebilir kalır.

Bir düğüm seçildiğinde, geniş pencerelerde grafiğin yanında bir denetçi, dar pencerelerde ise bir modal sayfa açılır. Prism sekmeleri mevcut genel bakış, bağlantılar, yapılandırma, metrikler ve günlükleri sunar. Yerel uygulamalar için CPU/bellek geçmişi, çekmece açıldığında uydurulan örneklerden değil metrik hizmetinden gelir. Okumalar yoklama ile güncellenir; kapsamı değiştirmek eski seçimi temizler. Bilinmeyen ana bilgisayar kapasitesi bir gösterge (gauge) olarak işlenmez. Yerel yaşam döngüsü denetimleri Konsol izinlerini izler; uzak uygulamalar sahip oldukları yığın üzerinden yönetilmeye devam eder.

### Konteynerler {#containers}

Omnitron çalışma alanındaki `/containers`, denetim düzlemi (control-plane) ve atanmamış konteynerler dahil olmak üzere bu denetleyicinin Docker envanterini gösterir. Bir projede **Tüm yığınlar**, o projeye ait yerel konteynerleri ve uzak yığınlarına giden bağlantıları gösterir. Yerel bir yığın seçimi, tabloyu o yığının kayıtlı sahiplik etiketleriyle daraltır. **Yerel toplam**, bu kapsamdaki satırları sayar.

Uzak veya küme yığını seçildiğinde, yığın ayrıntı sayfasıyla aynı gözlemlere sahip, düğüme göre gruplandırılmış salt okunur altyapı gösterilir. Mevcut her satır hizmeti ve konteyneri; bildirilen bağlantı noktaları, yaşam döngüsü, sağlık durumu ve kurulumu ile birlikte gösterir. Bir düğüm boş bir envanter bildirebilir. Kullanılamayan bir envanter ise kapsamını ve bildirilen varsa nedenini gösterir. Çalışma zamanı durumu henüz gözlemlenmemiş beyanları incelemek için **Yapılandırılmış hizmetler** bölümünü genişletin.

Doğrudan erişim, eksik yığın konumlarını paylaşılan proje deposu üzerinden yükler. Bilinmeyen konumlar bir yükleniyor durumu gösterir; başarısız okumalar hatayı açıklar ve Yeniden Dene seçeneğini sunar. Sayfa, kullanılamayan yığın meta verilerini hiçbir zaman uzak yığın bulunmadığının kanıtı olarak değerlendirmez. Durum çubuğu sürekli yenilemeyi yönetir ve eşzamanlı okuyucular tek bir isteği paylaşır.

Envanter gözlemlenen durumu, imajı, sağlık durumunu, yayımlanan bağlantı noktalarını ve kapsamı gösterir. **Bildirilmedi** durumu sağlık durumunu kesinleştirmez. Bir satırdan günlükleri inceleyebilirsiniz. Başlatma, durdurma, kaldırma ve günlük yükleme işlemleri etkilenen konteyner üzerinde ilerleme durumunu gösterir ve eşzamanlı yinelenen eylemleri engeller. Bir yaşam döngüsü isteğinden sonra Konsol, başka bir eylemi etkinleştirmeden önce gözlemlenen envanteri yeniler. Zaman aşımı veya bağlantısı kesilmiş RPC, onayın alınamadığı anlamına gelir: işlem zaten tamamlanmış olabilir. Konsol bu belirsizliği gösterir ve değişikliği asla otomatik olarak yeniden yürütmez. Yenileme de başarısız olursa, tablo ayrı bir okuma hatasıyla birlikte son envanteri korur; yeniden denemeden önce mevcut durumu inceleyin. Diğer hatalar bildirilen nedenlerini korur. Yaşam döngüsü eylemleri yine de rollere ve sahipliğe tabidir. Bir **Salt okunur** göstergesi küme veya platform kısıtlamalarını açıklar; nedenini incelemek için üzerine odaklanın.

### Dağıtımlar {#deployments}

Projeler genelindeki aktarımları ve kayıtlı başlatmaları görmek için sistem çalışma alanında **Dağıtımlar** bölümünü açın. Tabloyu daraltmak için bir proje veya yığın seçin. Sahibi bilinen kayıtlı bir yığın, o projenin yığınına bağlantı verir. Mevcut durumunu incelemek için **Yığınlar**, bir derleme seçmek için **Sürümler** veya tam olay geçmişi için **Denetim** bölümünü açın.

Varsayılan tablo, kaydedildiğinde kaynağı, aktörü ve sürümü dahil olmak üzere yığın başına en son kayıtlı başlatmayı gösterir. Şu anda neyin çalıştığını kanıtlamaz. Ayrı eski uygulama tablosu, istenen sürüm etiketleri ve başarı durumları bir yapıt (artifact) dağıtımını kesinleştirmeyen daha eski kayıtları korur. Bunun eski değişiklik yolu Konsol'un yanı sıra RPC'de de devre dışı bırakılmıştır; dağıtım yapmak veya önceki bir sürüme dönmek için sürüm/yığın iş akışını kullanın.

Aktarım gözlemleri, içe aktarılan yapılandırmalar dahil olmak üzere seçili proje ve yığını izler. Her satır düğümü, uygulamayı, son aşamayı ve tanılama iletisini gösterir. **Aktarım ayrıntıları**, işlem kimliğini, gözlem zamanını ve varsa sürüm kimliğini ortaya koyar. Eski veya kesintiye uğramış bir gözlem, tamamlanma durumunun bilinmediğini gösterir. Daha eski denetleyiciler, ayrı bir genişletilebilir listeye sahip olan ilişkilendirilmemiş gözlemler döndürebilir. Sayfa yalnızca geçerli kullanıcı için izin verilen görünümleri ister. CLI aynı gözlemleri `omnitron stack progress` üzerinden sunar.

### Uyarılar {#alerts}

Tüm çalışma alanlarındaki uyarıları görüntülemek için genel gezinmede **Uyarılar**'ı açın. Durum çubuğu tetiklenmiş bir uyarı sayısı gösterdiğinde, doğrudan `/alerts#firing` adresindeki **Etkin Uyarılar** bölümüne gitmek için bunu seçin. Bu işlem bir proje çalışma alanından da çalışır. Durum çubuğu bağlantısı; uyarı özetini, etkin uyarıları ve kuralları okuma izni gerektirir.

Masaüstü ve sesli bildirimler etkin uyarı okuma iznini kullanır. İlk başarılı okuma, halihazırda tetiklenmekte olanları kaydeder. **Ayarlar** bölümünde seçilen önem düzeyindeki veya bunun üzerindeki sonraki uyarılar, arka plan sekmesi dahil herhangi bir sayfadan size bildirim gönderebilir. Erişimin iptal edilmesi veya oturumun kapatılması bekleyen okumaları atar. Yeni yetkilendirilmiş bir oturum kendi etkin uyarı listesiyle başlar.

Etkin liste; önem düzeyleri, mesajları ve tetiklenme zamanlarıyla birlikte en son tetiklenen en fazla 100 uyarıyı gösterir. Onaylanan bir uyarı, çözülene kadar listede kalır. Bağlantıyı açmadan önce uyarılar temizlenirse bölümde etkin uyarı olmadığı gösterilir. Bir uyarıyı onaylamak ve kuralını düzenlemek için ilgili izinlerin her birine sahip olmak gerekir.

### Pipeline'lar {#pipelines}

Tanımları düzenlemek için **Pipeline'lar**'ı, kaydedilmiş bir çalıştırmanın adımlarını incelemek için **Çalıştırmalar**'ı açın. 0.4.13 sürümünden itibaren, seçili çalışma alanı tanımları mevcut hedeflerine göre, çalıştırmaları ise kabul sırasında kaydedilen hedeflere göre filtreler. Birden fazla yığında hedefleri bulunan bir tanım, eşleşen her çalışma alanında görünür. Yalnızca bir projeye sahip eski bir alındı, o proje için **Tüm yığınlar** altında görünür. Kesintiye uğramış bir çalıştırmadan, hedefi kontrol etmek için **Uzak alındıları incele** seçeneğini veya gözden geçirilen işi sürdürmek için **Kalan adımlara devam et** seçeneğini kullanın.

### İzler {#traces}

`/traces` — dağıtık iz görüntüleyici. Filtreli iz listesi, tekil iz şelale görünümü, servis haritası görünümü. `OmnitronTraces` tarafından desteklenir.

### Düğümler {#nodes}

`/nodes` — filo düğüm envanteri. Düğüm başına:
- Durum, ana bilgisayar adı, son görülme zaman damgası.
- Çalışma süresi çubuğu (90 günlük yeşil/sarı/kırmızı segmentler — `getUptimeBar` tarafından desteklenir).
- Kaydedilen son sağlık kontrolü zamanı, daha yavaş olan geçmiş veri toplama işleminden bağımsız olarak düğüm durumuyla birlikte yenilenir. Kullanılamayan bir geçmiş okuması son kanıtı korur ve bir uyarı gösterir.
- SSH bağlantı testi.
- Düğüm bazlı eylemler: boşalt (drain), kaldır, düzenle.
- Bir düğümün ana bilgisayarını, SSH portunu, kullanıcısını veya kimlik doğrulama yöntemini düzenlemek, girilmiş tüm SSH kimlik bilgisi taslaklarını temizler ve yeni hedef için listelenen bir anahtar veya parola açıkça seçilene kadar **Kaydet** düğmesini engeller; keşfedilen anahtarlar hiçbir zaman otomatik olarak seçilmez. Bir düğümü yeniden adlandırmak saklanan kimlik bilgilerini korur. Şifreli bir anahtarı değiştirmek için ya yeni bir parola cümlesi girilmesi ya da saklanan parola cümlesini kaldırma seçeneğinin açıkça işaretlenmesi gerekir. Anahtar keşfi erişiminin kaybedilmesi yalnızca anahtar ve parola cümlesi alanlarını temizler.
- **Tanıla**, küme katılımını ve söz konusu backend tarafından duyurulan alıcı işlemlerini raporlar. Daha eski bir arka plan programından (daemon) gelen eksik katılım kanıtı bilinmiyor olarak gösterilir.

**Düğümler → Yönetilen backend güncellemeleri** bölümünde, bir yönetici derlemeyi ve sunucu sırasını seçer. **Denetleyici kataloğundan hazırla**, her sunucuya eşleşen mühürlü bir çalışma zamanı dağıtır. Hazırlık hemen bir bağlantı döndürür ve nitelendirme ilerlemesini gösterir. **Gözden geçirilmiş planı uygula** seçeneğini seçmeden önce her sunucunun adayını, sahibini ve geri alma hedefini gözden geçirin. İzleyiciler, nelerin tamamlandığını ve yürütmenin nerede durduğunu görmek için alındıyı yeniden açabilir. Yapı hazırlama, CLI komutları ve kurtarma için [filo devri](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) belgesine bakın.

### Yedeklemeler {#backups}

Değişiklik çalıştırmadan yedekleme kapsamını, arşiv kayıtlarını ve işlem aldılarını incelemek için **Altyapı → Yedeklemeler** (`/backups`, sistem kapsamı) bölümünü açın. Sayfa; `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` veya `OmnitronBackups.listOperations` yöntemlerinden en az birini gerektirir. Her sekme açılışta manuel bir **Yenile** düğmesiyle bağımsız olarak yüklenir ve bir okuma başarısız olursa önceki satırları gizler:

- **Kapsam** (`getBackupStatus`): kabul duraklatma veya onaylanmamış işlem uyarıları, yapılandırılmış zamanlamalar (sonraki çalıştırma, son geçiş sonucu, hatalar, atlanan ve hariç tutulan sayılar), zamanlanmış hariç tutmalar ve yığın bazlı kapsam.
- **Arşivler** (`listBackups`): kaynak, veritabanı, paket veya arşiv kimliğine göre aranabilir, UTC tarih ve boyut içeren tablo; eski kaydedilmemiş kaynakları ve nesne gövdesi kapsamını açıkça belirtir.
- **İşlemler** (`listOperations`): işlem kimlikleri ve `Reviewed · outcome still unknown` durumları dahil olmak üzere bekleyen ve gözden geçirilmiş yedekleme/geri yükleme alındıları.

Görüntülenen arşiv kayıtları ve zamanlama adları denetleyici dizininden gelir; hedef erişilebilirliğini doğrulamaz veya geri yüklemeye hazır olduğunu kanıtlamaz. Değişiklikler ve operasyonel kurtarma için [`omnitron backup`](./cli.md#backups) komutunu kullanın.

### Projeler {#projects}

`/projects` — kayıtlı proje listesi. Proje ekleyin / tarayın / kaldırın. Üst bilgi değiştiricisi bu projeleri listeler.

### Sistem {#system}

Bir arka plan programını çalıştıran ana bilgisayarı incelemek için `/system` adresini açın. **Ana Bilgisayar**, rolünüz uzak okumalara izin verdiğinde bağlı arka plan programını veya kayıtlı bir mesh düğümünü seçer. Seçilen düğüm ve ayrıntı sekmesi URL'de yer alır. Her okuma raporlayan ana bilgisayarı, toplama zamanını ve süreyi tanımlar. **Canlı**, sekme görünür olduğu sürece her beş saniyede bir yoklama yapar. Sayıları karşılaştırmak için duraklatın veya tek bir gözlem için **Sistem anlık görüntüsünü yenile**'yi kullanın.

Omnitron 0.4.15'te, seçilen ana bilgisayar bir arıza bildirdiğinde **Depolamayı incele** donanım okumalarını açar. **Depolama** sekmesinde donanım durumu ve dosya sistemi kapasitesi bağımsız olarak görünür kalır. Bir dosya sisteminde bol miktarda boş alan olsa bile kaç tane ayna üyesinin senkronize olduğunu görebilirsiniz. Bkz. [Bozulmuş bir aynayı tanılama](diagnostics.md#host-storage-health).

Denetleyici, kimliği doğrulanmış mesh üzerinden seçilen düğümden kendi anlık görüntüsünü ister. Her iki ucun da bu okumayı desteklemesi gerekir. Daha eski bir düğüm mesh kimlik bilgisini reddederse, sayfa düğümü ve kontrol edilecek izni belirtir. Bir izleyici düğüm seçebilir. Düğüm kimlik bilgisi yalnızca kendi ana bilgisayarı adına yanıt verebilir.

CPU yükü, ayrılmış bellek, en dolu bağlama noktası ve ağ aktarım hızı kompakt bir özette paylaşılır. **Genel Bakış**; ana bilgisayar ve arka plan programı çalışma süresini, işlem belleğini, raporlanan derlemeyi ve genişletilebilir çekirdek bazlı yükü içerir. **Depolama**, raporlanan tüm bağlama noktalarını kullanılabilir baytlarıyla birlikte kullanım oranına göre listeler. **Ağ**, raporlanan harici arayüzleri her iki IP ailesi ve bağlantı hızıyla birlikte listeler. Güncellenmiş eşlerde, örnekler kullanılabilir olduğunda hız etkin harici arayüzleri toplar. Daha eski eşler kendi orijinal ağ örnekleme kapsamlarını raporlar.

Kısmi bir anlık görüntü, eksik olan her toplayıcıyı ve nedenini adlandırır. Erişilemeyen bir eş kendi son gözlemini bir uyarıyla birlikte korur. Ana bilgisayar değiştirmek önceki okumayı temizler. 15 saniyeden daha eski bir anlık görüntü bayat olarak işaretlenir. 15 saniyeden daha ileri olan bir uzak saat ayrıca raporlanır. CLI ve ajanlar aynı anlık görüntüyü `omnitron --json system --node <id>` komutuyla alabilir.

### Pano Oluşturucu {#dashboard-builder}

`/dashboard-builder` adresini açın, bir pano seçin ve ardından **Düzeni düzenle**'yi seçin. **Panel ekle**; uygulama sayılarını ve kaynak toplamlarını, tutulan CPU veya bellek geçmişini, hataları ve yeniden başlatmaları, denetleyici çalışma zamanını ya da tetiklenen uyarıları seçmenizi sağlar. Başlığı, genişliği ve isteğe bağlı tam uygulama adını ayarlayın. Bir uygulama paneli seçilen projeyi ve yığını takip eder. Denetleyici panelleri kapsamlarını açıkça tanımlar.

Bir paneli düzenlemek, öne veya arkaya taşımak ya da kaldırmak için panelin seçeneklerini kullanın. Bu eylemler klavyeden çalışır. Kartlar dar ekranlarda tek sütuna göre yeniden akar. Bir grafiğin **Veri** eylemi, arkasındaki kesin gözlemleri açar. Geçmiş grafikleri orijinal zaman damgalarıyla birlikte tutulan örnekleri kullanır. Eksik örnekler boşluk bırakır. Erişilemeyen bir kaynak veya eksik izin etkilenen panelde görünür. Başarısız bir uyarı isteği sıfır sayımına dönüşemez.

**Canlı** duraklatılmışken başka bir veri kaynağı veya geçmiş penceresi seçmek bunu bir kez okur. **Yenile** başka bir gözlem ister.

**Pano seçenekleri → Ayarlar** adı, yenileme aralığını ve geçmiş penceresini değiştirir. **Yeni pano** boş bir pano başlatır. **Çoğalt** bağımsız bir düzen oluşturur. **Düzeni dışa aktar** ve **Düzeni içe aktar**, tarayıcılar arasında sürümlenmiş JSON aktarır. İçe aktarmalar düzeni doğrular ve ayrı bir pano oluşturur. Düzenlemeler bu tarayıcıda kaydedilir. Depolama yazmayı reddederse, kapatmadan önce oturum düzenini dışa aktarın. Belge panel tanımlarını ve filtreleri içerir. Ölçümler ve izinler alıcı Console'dan gelir.

### Ayarlar {#settings}

`/settings` — mevcut hesap, parola değiştirme, sistem tercihleri.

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

Erişim belirteci, `sessionStorage` içinde `omnitron_token` anahtarı altında tutulur (Prism'in `SessionTokenStorage` sınıfı aracılığıyla). Oturum kapatma işlemi bunu temizler ve `OmnitronAuth.signOut({ sessionId })` yöntemini çağırır. `signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` yöntemleri anonim aktarım erişimi bildirir. Oturum kimlikleri taşıyıcı kimlik bilgileri olarak kalır; kimliği doğrulanmış oturum kapatma işlemi ek olarak sahipliği de kontrol eder.

## Kullanıcı arayüzünde RBAC {#rbac-in-the-ui}

Web uygulaması, arka plan programının üç insan rolünü (`viewer`, `operator`, `admin`) `OmnitronAccess.describe()` üzerinden kullanır. Yanıt, etkin RPC dekoratörlerinden ve yetkilendirme kurallarından oluşturulur. Tarayıcıda bağımsız olarak tutulan bir rol matrisi yoktur.

| Yüzey | Davranış |
| --- | --- |
| Gezinme ve korumalı sayfalar | Yalnızca destekleyici okuma yöntemi izni verildiğinde gösterilir (`/audit` hem `OmnitronAudit.available` hem de `OmnitronAudit.list` gerektirir; proje `/pipelines` yolu `OmnitronPipelines.listWorkspace` gerektirir; `/backups` herhangi bir `OmnitronBackups` okuma izni gerektirir) |
| Değişiklik kontrolleri ve iletişim kutuları | İlgili RPC yeteneği bulunmadığında gizlenir |
| Erişim | Mevcut hesabın yöntem izinlerini gösterir; yönetici hesap kontrolleri kendi izinlerini gerektirir |
| SSH çalışma alanı | Yalnızca yöneticiye açıktır; her işlemde canlı oturum ve sahiplik kontrolleri yapılır |
| Ayarlar | Mevcut hesap/oturum tercihleri ve parola değişiklikleri |

`useAccess()` ve `Can`, tipli `service.method` yeteneklerini tüketir; `AccessBoundary`, Prism'in yalnızca koruma amaçlı kimlik doğrulama girişini kullanır. Eksik veya başarısız doğrulama hiçbir izin vermez. Arka plan programı her isteği bağımsız olarak zorunlu kılar. Sınırlar ve genişletme noktaları için [Console erişimi](./access.md) belgesine bakın.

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

Console, tek bir Netron API'si için iki aktarım kullanır. `OmnitronLogs.queryLogs` ve `OmnitronNodes.getKernelRollout` gibi tipli çağrılar `/netron/` altındaki HTTP aktarımını kullanır. Anlık iletim olayları `/ws` adresindeki WebSocket aktarımını kullanır. Tarayıcı, Netron eşinin kimliğini doğrular ve `OmnitronEvents` aracılığıyla abone olur.

Web uygulaması, paylaşılan gerçek zamanlı depoyu besleyen tek bir `DaemonWsClient` (`src/netron/ws-client.ts`) aracılığıyla abone olur. Durum çubuğu; Erişim, Dosyalar veya Terminal bölümlerine doğrudan giriş dahil olmak üzere kimliği doğrulanmış Console boyunca bir abonelik tutar. Sayfa abonelikleri aynı bağlantıyı paylaşır; bir sayfadan ayrılmak durum çubuğunun bağlantısını kesmez.

**Canlı**, hem kimlik doğrulamanın hem de olay aboneliğinin başarılı olduğu anlamına gelir. **Yoklama**, anlık iletimin kullanılamadığı ve güncellemelerin sınırlı yoklama ile sağlandığı anlamına gelir. Son tüketicinin serbest bırakılması bağlantı durumunu hemen sıfırlar; önceden bağlanmış bir sayfa geride bayat bir Canlı göstergesi bırakamaz. Oturum kapatma ve iptal edilen oturumlar aboneliklerini kapatır. Bu kurallar yetkilendirilmiş her rol için geçerlidir.

## Derleme / çalıştırma modları {#build--run-modes}

### Geliştirme modu {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC istemcisi göreli bir `baseUrl` kullanır; bu nedenle Vite geliştirme sunucusu onun yerine daemon'a proxy yönlendirmesi yapar (bkz. `vite.config.ts`): `/netron/*` → `http://localhost:9801` (daemon HTTP) ve `/ws` → `:9802` üzerindeki daemon Netron WebSocket aktarımı. Daemon'ın halihazırda çalışıyor olması gerekir (`omnitron up`).

Geliştirme sunucusu kasıtlı olarak `9800`–`9803` aralığının dışında, `9810` portunda çalışır. Eskiden `9802` portunu — daemon'ın WebSocket portunu — istiyordu; bu yüzden iletişim kurmak için var olduğu daemon çalışırken başlayamıyordu ve kendi `/ws` proxy'si de dönüp dolaşıp kendisini işaret ediyordu. Üretim derlemesine karşı kullandığınız aynı hesapla oturum açın — `001_initial_schema` geçişi, daemon ilk kez başlatıldığında `admin` parolasına sahip tek bir `admin` kullanıcısı oluşturur ve dış erişime açılmadan önce parolanın Ayarlar → Güvenlik üzerinden değiştirilmesi gerekir. Bu başlangıç hesabı kullanımda kaldığı sürece Console başlatma işlemi loopback'e geri düşer. Kimlik bilgisi denetimi başlangıç parolasının artık kabul edilmediğini doğrulayana kadar bir master, herkese açık TCP/HTTP/WebSocket kaydını reddeder; denetimin kullanılamadığı durumlarda da yayına izin verilmez.

### Üretim derlemesi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Derlenen paket `webapp/dist/` dizinine çıkar. Doğrudan daemon tarafından sunul**maz** — `omnitron webapp start` komutu, `dist/` dizinini bağlayan, onu `:9800` üzerinden sunan ve `/netron/*` isteklerini daemon'ın HTTP dinleyicisine (`:9801`), `/ws` isteklerini ise WebSocket aktarımına (`:9802`) ters proxy ile yönlendiren bir `omnitron-nginx` konteyneri başlatır.

Çalışmakta olan bir nginx konteyneri bu dizini doğrudan okuyabilir. Console trafik sunarken doğrulama yapmak için Omni deposunun kök dizininden [izole derlemeyi](#publishing-console-updates) kullanın. Çıktı dizini yeni olmalıdır.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Bir değişiklik yeni RPC servisleri eklediğinde arka ucu ve ön ucu birlikte etkinleştirin. `OmnitronAccess` ve `OmnitronTerminal` master başlatılırken kaydedilir; tarayıcı varlıklarını kopyalamak bunları etkinleştiremez. Daemon yeniden başlatmasını denetlenen iş yüklerine göre planlayın, yeni servisleri CLI üzerinden doğrulayın ve ardından sunulan varlıkları değiştirin. Geri alma için önceki ön ucu erişilebilir tutun.

Yeniden başlatmadan önce yalnızca toplam çevrimiçi sayıyı değil, her uygulamanın durumunu ve alt süreç durumunu kaydedin. Yerel çalıştırılabilir dosyaların hâlâ mevcut olduğunu, kurulu bağımlılık grafiğinin hedeflenen Titan örneğini çözümlediğini ve değişmez çalışma zamanı denetimlerinin geçtiğini kontrol edin. Uzun süredir çalışan süreçler, diskteki bağımlılıkları temiz bir başlangıçla uyumsuz hale geldikten sonra bile sağlıklı kalmaya devam edebilir.

Önceki arka ucu, ön ucu, yapılandırmayı, tutarlı veritabanı anlık görüntüsünü, kilit dosyalarını ve gerçek bağımlılık yapılarını koruyun. Tek başına bir kaynak revizyonu veya karma manifesti, arşivlenmemiş ve geliştirme bağlantılı bir çalışma zamanını yeniden oluşturamaz. Yeni bağımlılıkları kabul etmek için bir deneyin eski bütünlük karmasını değiştirmeyin; ayrı bir devam kaydı oluşturun ve önceki sonuçlarını saklayın.

Etkinleştirmeden sonra `omnitron access show` ile geçerli izinleri doğrulayın, önceden çalışan her süreci temel durumla karşılaştırın ve süreç durumuna ek olarak uygulama sağlığını kontrol edin. Yönetici, operatör ve izleyici görünümlerini, oturum iptalini ve bağımsız olarak doğrulanmış bir SSH bağlantısını test edin. Güven değişikliklerinin ve terminal yaşam döngüsü olaylarının Denetim (Audit) kaydında göründüğünü doğrulayın. Doğrulamadan sonra geçici test hesaplarını kaldırın ve test kabuklarını kapatın.

### Web uygulamasını açma {#open-the-webapp}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | Paketi derle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Statik dosyaları ve ağ geçidini sunan `omnitron-nginx` konteynerini başlat (`-f`/`--force` yeniden oluşturur) |
| `omnitron webapp stop` | Nginx konteynerini durdur ve kaldır |
| `omnitron webapp status` | Console konteynerinin çalışıp çalışmadığını / sağlıklı olup olmadığını raporla |
| `omnitron webapp open` | Çalışan web uygulamasını sistem tarayıcısında aç (durmuşsa önce başlatır) |

Tüm Console yaşam döngüsü komutları, ilerleme metni olmadan tek bir yapılandırılmış sonuç döndüren `--json` seçeneğini destekler. Başarılı bir başlatmanın ardından gelen başarısız bir takip işlemi, Console'un yeniden durdurulduğunu ima etmek yerine `outcome: "applied"` olarak raporlanır. Gözlemlenen konteyner durumunu incelemek için `omnitron --json webapp status` komutunu kullanın; bkz. [CLI çıktısı ve yaşam döngüsü sonuçları](./cli.md#webapp-console-ui).


## Proje değiştirici {#project-switcher}

Üst çubuk, geçerli URL tarafından adlandırılan çalışma alanını gösterir. Bir projeye yeniden gitmek için çalışma alanı menüsünü kullanın. Başka bir projeye giden bir bağlantıyı açmak, yeni bir sekmede bile sizi kaynağın sahibine götürür. Tarayıcının Geri düğmesi önceki adrese ve yığın filtresine geri döner.

## Boş ve erişilemeyen veriler {#empty--error-states}

Sıfır kayıtla tamamlanan bir envanter boş durum gösterir. İlk okuma hatası kendi hatasını ve yeniden deneme eylemini görüntüler. Önceki bir başarıdan sonra yenileme başarısız olduğunda, son gözlemi koruyan sayfalar bunu bayat (stale) olarak etiketler. Erişim reddi, etkilenen görünümdeki korumalı verileri temizler. Önceki görünümden geç gelen bir yanıt onu yeniden dolduramaz. Yeniden denemeden önce geçerli çalışma alanını ve izni kontrol edin.

## Performans özellikleri {#performance-characteristics}

- **Kod bölme (Code-splitting)** — her sayfa `React.lazy` ile yüklenir.
- **HMR** — Vite + SWC; geliştirme modunda anlıktır.
- **Yoklama + itme (Polling + push)** — sayfalar belirli aralıklarla daemon'ı yoklar ve paylaşılan `zustand` gerçek zamanlı deposu itilen olayları uygular; ayrı bir TanStack/React Query önbellek katmanı yoktur.
- **WebSocket** (`OmnitronEvents` aboneleri için) — sekme başına bir `DaemonWsClient` soketi.

## Yeni sayfa ekleme {#adding-a-new-page}

1. Sayfayı `src/pages/` altına yerleştirin ve tembel yüklenen (lazy) rotasını `src/routes/index.tsx` dosyasına kaydedin.
2. Sayfanın sistem veya proje kapsamını, gerekli RPC izinlerini ve yığın filtresi desteğini `src/routes/navigation.tsx` dosyasında bildirin. Kenar çubuğu, komut paleti ve rota koruması aynı tanımı okur. Kaynaklara giden bağlantılar için paylaşılan çalışma alanı URL oluşturucusunu kullanın.
3. `src/netron/client.ts` içindeki tiplenmiş Netron servisi üzerinden okuma yapın. Proje verileri için paylaşılan envanteri, bağımsız olarak yenilenen okumalar için ise `usePolledResource` kancasını yeniden kullanın.
4. Doğrudan erişimi, çalışma alanı değişikliklerini ve sayfayı kullanabilecek en az ayrıcalıklı rolü test edin.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Gizli bilgileri `localStorage` içinde saklamak.** Yalnızca kimlik doğrulama belirtecini kullanın; gerçek gizli bilgiler için doğru yer daemon'ın `OmnitronSecrets` servisidir.
- **Abone olmak yerine yoklama (polling) yapmak.** `OmnitronEvents` değişikliği zaten yayımlıyorsa bunu kullanın — daemon'ı birçok gereksiz RPC gidiş-dönüşünden kurtarır.
- **`AuthGuard` bileşenini atlamak.** Her korumalı rota `<AuthGuard>` sarmalayıcısı altında yer almalıdır; sayfa bazında gelişigüzel yapılan kimlik doğrulama kontrolleri zamanla tutarsızlığa yol açar.
- **Daemon'ı doğrudan `fetch` ile çağırmak.** `src/netron/client.ts` içindeki tiplenmiş servis proxy'lerini kullanın — bunlar bearer belirtecini taşır ve daemon DTO'larından uçtan uca tipler sağlar.

## SSH ve rol yönetimi {#ssh-and-role-administration}

[SSH çalışma alanı](./terminal.md); Xec aracılığıyla bağımsız terminal sekmeleri, bölünmüş görünüm, arama, yapıştırma incelemesi ve paylaşılan bir CLI/arka uç yaşam döngüsü sunar. İlk kullanımda tembel yüklenir ve gezinme boyunca bağlı (mounted) kalır.

[Erişim](./access.md), çalışan daemon'ın ilkesini her insan rolüne gösterir. Yöneticiler hesap oluşturabilir, rolleri değiştirebilir ve oturumları iptal edebilir. Hesap değişiklikleri ve denetim satırları birlikte işlenir (commit); hesap dizini sorguları hiçbir zaman parola karmalarını veya ikinci faktör gizli bilgilerini döndürmez.

## Kompakt gezinme ve kaydırma {#compact-navigation-and-scrolling}

Console sayfaları konum ve gezinme için tek bir içerik haritası (breadcrumb) izi kullanır. Gizli bir birinci düzey başlık ve tarayıcı sekmesi başlığı, erişilebilirlik için sayfa adını korur. Üst düzey ögeler istemci tarafı yönlendirme kullanır; bu nedenle bölümler arasında gezinmek bağlı çalışma alanlarını ve bunların SSH oturumlarını korur. Sayfa eylemleri iz yanında kalır; içerik başlıkları ise kartları ve alt bölümleri tanımlamayı sürdürür.

Etkin kenar çubuğu ögesi, açık kaynağın ait olduğu bölümü belirtir. Üst içerik haritası ögeleri, operatörün okuyabileceği envanterlere bağlantı verir. Tarayıcının Geri düğmesi, yönlendiren sayfayı özgün çalışma alanı ve filtresiyle geri yükler.

Uygulama kabuğu kullanılabilir görünüm alanını kaplar. Üst bilgisi, gezinme alanı ve durum çubuğu pencere içinde kalırken olağan sayfalar ana bölgede kaydırılır. SSH bölmeleri ve topoloji tuvali kendi iç kaydırmalarına sahiptir. Durum çubuğu, dar ekranlarda bağlantı ve uygulama sağlığını korurken ikincil ayrıntıları kademeli olarak gizler. Prism tema belirteçleri terminal arka planını, metnini, imleç ve seçim renklerini sağlar.


### İşlemler için geri bildirim {#feedback-for-operations}

Kullanıcı tarafından tetiklenen işler, eylem noktasında anında yanıt verir. Console'un paylaşılan `OperationStatus` bileşeni işlem adını, ilgili bağlamı ve geçen bekleme süresini gösterir; MUI yükleme düğmeleri tekrarlanan gönderimleri engeller. On saniye sonra durum, hâlâ onay beklendiğini açıkça belirtir. Bunlar ilerleme tahminleri değil, bekleme göstergeleridir. Ekran okuyucular, her saniye sesli bir güncelleme yapılmadan işlem durumunu alır; azaltılmış hareket tercihlerine saygı gösterilir.

SSH bağlantısı kurma/kapatma, dosya açma ve kaydetme, aktarım denetimleri, hesap ve rol değişiklikleri, yığın içe aktarmaları, topoloji okumaları/planları/değişiklikleri, otomasyon tanımı kayıtları, sürüm temizliği ve manuel düğüm yenileme bu geri bildirimi kullanır. Hatalar, işlemin istendiği iletişim kutusunda veya çalışma alanında kalır. Değişiklik işlemleri otomatik olarak yeniden denenmez. Bir istek zaman aşımı, uzak işlemin başarısız olduğunun veya iptal edildiğinin kanıtı olarak gösterilmemelidir.

Arka plan yenilemesi sırasında geçerli yetkili görünüm son başarılı okumayı koruyabilir. Açık bir yenileme kendi bekleme durumunu gösterir. Aktarımlar daemon'dan gelen bayt/dosya ilerlemesini korur; yayımlanmayı bekleyen bir yükleme, yalnızca tüm baytlar iletilmiş olduğu için tamamlandığı anlamına gelmez.

Her yeni eylem için tasarım sözleşmesi aynıdır: anında alındı bildirimi, gerçeği yansıtan bir bekleme durumu, onaylanmış bir sonuç veya eyleme dönüştürülebilir bir hata ve istendiğinde ayrıntılar. Birincil geri bildirimi başlatan denetimin yanında tutun; yinelenen başlık şeritlerinden ve iletişim kutularından kaçının. Bilinmeyen tamamlanma durumu ayrı bir durumdur; hiçbir zaman başarı veya uydurulmuş bir yüzde değildir. Klavye odağı ve erişilebilir durum duyuruları ek bir etkileşim modu değil, eylemin bir parçasıdır.

CLI ve ajanlar, Console ile aynı sonuç kategorilerini ve tanılama kimliklerini almalıdır. HTTP RPC'de kararlı sayısal hatalar; reddedilen erişimi (403), kaybedilen kimliği (401), çakışmaları (409) ve kullanılamayan yetkiyi (503) ayırt eder. Ne bir döndürücü (spinner) ne de İngilizce bir hata dizesi otomasyon sözleşmesi değildir.

### Genişletilmiş bir günlük olayını okuma {#reading-an-expanded-log-event}

Genişletilmiş bir olay, seçilen satırı ince ayırıcılarla bölünmüş hizalı bağlam ve dar bir düzey vurgusuyla tek bir yüzeyde sürdürür. Çok satırlı iletiler satır sonlarını korur ve uzun belirteçler görünüm alanı içinde kaydırılır. Dar pencerelerde ileti; zaman, uygulama ve düzey bilgisinin altına geçer ve üstveri alanları alt alta sıralanır.

Satır üzerinde **Enter** veya **Boşluk** tuşuna basmak satırı genişletir. **Escape** olayı daraltır ve odağı açma/kapama denetimine döndürür. Uygulama alanları, olay ve yakalama zamanları, kaynak akışı, izleme ve etiketler bir JSON kartı açmadan okunabilir kalır. **Ham olay**, yakalama sırası ve alındı üstverileri dahil olmak üzere eksiksiz özgün kaydı gösterir. **JSON'u kopyala**, bu kaydı kopyalar ve pano hatası durumunda seçilebilir metin yedeği ile durumu bildirir.

### Tablolar, filtreler ve katmanlar {#tables-filters-and-overlays}

Paylaşılan Prism `Table` ve `AdminDataTable` bileşenleri yatay kaydırmayı `TableViewport` içinde sınırlar. Klavyeyle kaydırmak için adlandırılmış bir tablo bölgesine odaklanın; `onRowClick` içeren satırlar, iç içe bağlantıları veya düğmeleri engellemeden Enter ve Boşluk tuşlarını da kabul eder. Sayfalama, kaydırılan satırların dışında kalır ve kapsayıcısı daraldığında yeniden düzenlenir. `maxHeight` sayfalamayı değil, satırları kısıtlar. Console, geniş operasyonel tabloların sütunlarını pencereye sıkıştırmak yerine onlara minimum okunabilir bir genişlik verir.

Denetim (Audit), projeler genelindeki kontrol düzlemi eylemlerinin yalnızca yöneticilere açık geçmişidir; çalışma alanı seçicisi bunu daraltmaz. Kaynak, eylem ve aktör filtreleri açıktır. Her satır kompakt bir zaman damgası, eylem, sonuç ve aktör gösterir. Tıklayarak, Enter veya Boşluk tuşlarıyla genişletip uygulama günlükleriyle aynı alan oluşturucusu aracılığıyla tam zamanı, kaynağı, kökeni ve yapılandırılmış ayrıntıları okuyabilirsiniz. Escape ayrıntıları daraltır. Uzun tanımlayıcılar satır içinde kaydırılır.

Aktör rozetleri; **Yerel istemci** (özel Unix soketi üzerinden kabul edilen `omnitron-local`, CLI veya MCP), **Sistem** (daemon'ın kendi eylemi), **Servis** (başka bir kontrol düzlemi sorumlusu) ve **Kullanıcı** (bir Console hesabı) arasındaki ayrımı korur. Depolanan tam kimlik ayrıntılarda erişilebilir kalır; bir rozet kullanıcı adı uydurmaz veya farklı sorumluları birleştirmez.

**Daha eskileri yükle**, görünür sayfayı dondurur ve son girdinin kimliğini izler. Sunucu, zaman damgası eşitliklerini kimliğe göre sıralar ve zaman damgalarını PostgreSQL içinde karşılaştırır; böylece JavaScript'in daha düşük zaman damgası duyarlılığı kayıtların atlanmasına yol açamaz. **Sürdür** veya **Yenile** en yeni sayfaya döner. Silinmiş bir imleç yenileme gerektirir; kullanılamayan bir geçmiş, boş ve sağlıklı bir iz olarak gösterilmez. Yapılandırılmış ayrıntılar sınırlandırılmıştır ve eski kayıtlardaki iç içe diziler dahil olmak üzere kimlik bilgileri hem yazma hem de okuma sırasında sansürlenir. Tarihsel `[object]` yer tutucuları, hiçbir zaman depolanmamış bilgileri geri getiremez.

Erişim bölümü; kompakt bir hesap-eylem menüsü, daraltılabilir bir rol başvurusu ve açık bir eşleşme yok durumuna sahip temizlenebilir bir izin araması kullanır. İzinler daemon'dan gelmeye devam eder; görsel yeniden düzenleme politikayı değiştirmez.

Formlar ve menüler, Prism'in MUI geçersiz kılmalarını devralır. İletişim kutuları `100dvh` kullanarak küçük görünüm alanlarını doldurur; eylem düğmeleri erişilebilir kalırken içerikleri kaydırılır. Uzun menü etiketleri alt satıra geçer, form çiftleri küçük pencerelerde alt alta sıralanır ve ikincil hesap eylemleri kapatıldığında klavye odağını tetikleyicisine döndürür. Bir işlemi gözden geçirmek için onay iletişim kutusunu açın; yalnızca bir menü veya form açmak işlemi yürütmez.

Çalışma alanı seçimi; satır eylemleri, Select denetimleri ve bağlam menüleriyle aynı MUI menüsünü ve Prism aralığını kullanır. Menü grupları simetrik ayırıcı boşluklarına sahiptir ve menü, görünüm alanı içinde tek bir klavye bölgesi olarak kaydırılır. Ok tuşları ögeler arasında gezinir; Home/End tuşları menünün uçlarına ulaşır. **Proje ekle**, mevcut kayıt formunu açar ve yalnızca `OmnitronProject.addProject` ile sunulur; formun açılması herhangi bir kayıt gerçekleştirmez.

Tüm Console testlerini `pnpm --dir apps/omnitron/webapp test` ile çalıştırın. Bu komut, gerçek topoloji düğüm bağlantı noktaları dahil olmak üzere paket test paketiyle aynı takma adları kullanarak hem `test/webapp` hem de yan yana konumlandırılmış `webapp/src` testlerini içerir.

Console, Prism'den gelen paylaşılan `omnitronTheme` temasını `PrismProvider` bileşenine geçirir. Tema; açık ve koyu yüzeyleri, bileşen geometrisini ve etkileşim durumlarını sağlar.

## Otomasyon çalışma alanı {#automation-workspace}

Yöneticiler, bir çalıştırmayı başlatmadan önce görev bağımlılıklarını düzenlemek, yürütme hedeflerini seçmek ve kesin bir tanımı gözden geçirmek için **Ardışık Düzenler (Pipelines)** bölümünü kullanır. Adımlarını ve çıktısını incelemek için kayıtlı bir çalıştırmayı açın. [Ardışık düzen yürütme ve kurtarma](./automation.md)

**Akışlar (Flows)** kaynakları, kararları ve çıktıları birbirine bağlar. Bir yönetici, seçilen çalışma alanında grafiği etkinleştirmeden önce örnek bir olayı test edebilir ve önerilen etkiyi inceleyebilir. [Olay akışı oluşturma](./flows.md)

**Agent Studio**, bir operatörü yerel abonelik bağlayıcıları aracılığıyla bir ekibe bağlar. Sistem çalışma alanında bir görüşme, proje başlangıç şablonu önerebilir. Proje çalışma alanında ise konuşma o projeye aittir ve tek bir yığınla sınırlandırılabilir. Operatör öneriyi gözden geçirir. Dosya oluşturma ve dağıtım, ilgili servislerin izinlerini ve inceleme sürecini kullanır. [Agent Studio'yu deneyin](./studio.md#try-agent-studio)

## İzleme yapılandırması {#watch-configuration}

İzlemeyi yeniden etkinleştirmek, kayıtlı bir projeden seçilen bir yapılandırma da dahil olmak üzere daemon'ın son kabul ettiği önyükleme veya yeniden yükleme yapılandırmasını kullanır. Çağıranın çalışma dizininden ilgisiz bir yapılandırmayı yeniden keşfetmez. Kayıtlı uygulamalar için derleme izleyicileri, klasik dosya izleyicileriyle aynı izleme durumunda görünür.

Tanım okumaları, ilk derlemeler ve izleme yeniden derlemeleri, derleyici kaynak etiketlerini ve tanılamaları kaynak girişine göre çözümler. Denetleyici işleminin çalışma dizinine bağlı değildirler. Çalışma alanı paket kaynağı aynı çözümleme politikası altında derlenir; kurulu paketler çalışma zamanı bağımlılık kimliklerini korur.


## Dosya çalışma alanı {#file-workspace}

[Dosyalar](./files.md), iki bağımsız, sekmeli düğüm konumu, sürüm denetimli metin düzenleme ve dayanıklı düğümler arası kopyalama sağlar. Prism sekmeleri ve tablo görünüm alanları Console kabuğunu paylaşır; CodeMirror yalnızca bir belge açıldığında yüklenir. Dar pencereler her iki paneli de bir A/B anahtarının arkasında tutar. Varsayılan dışa aktarma konumu `/` olup yönetici yetkilendirmesi ve daemon işletim sistemi hesabıyla sınırlandırılmıştır; düğüm yapılandırması kök dizinleri kısıtlayabilir, salt okunur yapabilir veya erişimi devre dışı bırakabilir. Tek bir dizin seçildiğinde, seçilen düğümlerde biçimleri yoklanan açık arşiv dosyası ve paketle-ve-geri-yükle modları sunulur. Aktarım ilerlemesi anlık görüntüleri, kodlamayı, ağ baytlarını, geri yüklemeyi ve tamamlanmamış yayımlamayı birbirinden ayırır; temizlik hataları için özel bir yeniden deneme eylemi korunur.


## Paylaşılan API sözleşmeleri {#shared-api-contracts}

Console ve CLI, `@omnitron-dev/omnitron/dto/services` tarafından dışa aktarılan iletişim sözleşmelerini paylaşır. Yedekleme kapsamı, denetim sorguları, düğüm sağlığı, kademeli dağıtım ilerlemesi ve sürüm derleme ilerlemesi ortak DTO katmanında bildirilir; daemon uygulamaları aynı tanımları tüketir. Mevcut servis türü dışa aktarımları uyumluluk için kullanılabilir kalır. Console tür denetimi; daemon, veritabanı veya servis uygulamalarını yüklemez ve bir derleyici grafiği regresyon testi bu sınırı zorunlu kılar.

## Console güncellemelerini yayımlama {#publishing-console-updates}

Bir kaynak kod kopyasından `pnpm --filter @omnitron/console build` komutu, yayımlamadan önce tür denetimi yapar ve geçici bir dizine derler. `omnitron webapp build` komutu da aynı yolu kullanır. Vite'ın nginx tarafından sunulan dizini boşaltmasına hiçbir zaman izin vermez.

Bağlı dizin yerinde kalırken, karma (hash) uygulanmış varlıklar yeni HTML atomik olarak değiştirilmeden önce kabul edilir. Mevcut URL'lerin baytları değiştirilemez. Yayımlayıcı en az üç nesil ve yedi günlük bir ek süre saklar; temizleme işlemi yalnızca yayım defterinde (publication ledger) kayıtlı olan ve baytları değişmemiş dosyaları kaldırır. İlgisiz dosyaları asla budamaz. Yayım defteri ve münhasır yazıcı kilidi web kökünün dışında, `dist` dizininin yanında yer alır. Sonlandırılan bir yayımlayıcı, inceleme için PID'sini içeren bir kilit bırakır; kilidi kaldırmadan önce işlemin durduğunu doğrulayın.

Çalışma zamanı dondurucusu (runtime freezer), `webapp/dist/index.html` dosyasını içermeden `webapp` dizini barındıran bir paketi reddeder. Dondurmadan önce önceden derlenmiş eksiksiz Console'u ekleyin; kasıtlı olarak başsız (headless) hazırlanan bir paket `webapp` dizinini tamamen dışarıda bırakır. Eksik varlıkları eklemek için mühürlenmiş bir çalışma zamanını asla değiştirmeyin: eksiksiz bir yapıt hazırlayın, doğrulayın, ardından [arka uç devri](./backend-handoff.md) iş akışı üzerinden etkinleştirin ve Console kapsayıcısını `omnitron webapp start` ile uzlaştırın.

Yalnızca başarılı varlık yanıtları önbelleğe alınır: içerik karmalı (content-hashed) URL'ler değişmezdir (immutable); karma uygulanmamış varlıklar bir saat sonra yeniden doğrulama gerektirir. Eksik parçalar (404) dahil başarısız yanıtlar `Cache-Control: no-store` kullanır. Bu, geçici bir eksik dosyanın kurtarma sonrasında tarayıcıyı başarısız bir rotada tutmasını önler. Eski sürümlerden bu tür hataları önbelleğe almış tarayıcılar için zorunlu yenileme (hard reload) gerekebilir.

Açık bir sekme yüklü derlemesini korur. Console, [Prism güncelleme izleyicisini](../frontend/prism/components.md#update-notices) kullanarak kendi derleme kimliğini `/console-version.json` içindeki sürümle karşılaştırır. İki bildirim farklı nedenlerle **Reload** seçeneği sunar.

- **Console update available.** Sunucu farklı bir derleme kimliği bildirdi.
- **This page could not load.** Bir kaynak yüklenemedi. Yeni bir derlemenin mevcut olduğunu varsaymadan önce bağlantıyı kontrol edin.

Başarısız olan bir rota, açık düzenleyicileri ve terminalleri bağlı bırakır. **Reload** seçeneğini seçmeden önce taslağınızı kaydedin ve bekleyen işlemleri kontrol edin. Dosya düzenleyicisinin kaydedilmemiş değişiklik koruması açıkça yapılan bir yeniden yükleme için de geçerlidir. Console sayfayı otomatik olarak yenilemez veya bir komutu tekrarlamaz.

Omni kaynak kökünden, bir adayı denetlemek, paketlemek ve damgalamak için yeni bir hedefle `pnpm exec xec build-console --out-dir` komutunu kullanın. Gözden geçirilmiş bir kaynak kopyasından yayımlamak için aşağıdaki komutu çalıştırın. Komut yeniden derleme yapar ve o kopyanın `webapp/dist` dizinini günceller.

```bash
pnpm exec xec build-console
```

Kurtarma için önceki gözden geçirilmiş kaynak kopyasını, kilidi ve varlıkları saklayın. Yalnızca Console'u kapsayan bir güncelleme daemon'ı, uygulamaları veya deney çalışanlarını yeniden başlatmaz. Arka uç kodunu güncellemek ayrı bir [daemon bakım işlemi](./daemon.md#updating-a-source-runtime) olarak kalır.

Console, Prism tarafından kullanılan grafik motorunu çizgi/alan ve çubuk oluşturucular, göstergeler, klavye etkileşimi, araç çubuğu, dışa aktarımlar ve ek açıklamalar ile yapılandırır. Diğer Prism tüketicileri varsayılan motorlarını korur. Başka bir grafik türü eklerken ek grafik içe aktarımlarını Console'un `src/charts.ts` dosyasına ekleyin. MUI/Emotion parçaları kaynak başlatma sırasını korur; parçalama (chunking) kurallarını değiştirdikten sonra yalnızca paketleyicinin başarılı çıkış koduyla yetinmeyip derlenmiş uygulamayı tarayıcıda test edin.

Yayımlayıcı regresyon paketi; kesintiye uğramış HTML değiştirmeyi, mevcut açık sekme varlıklarını, değişmez URL çakışmalarını ve sınırlı saklamayı kapsar. `pnpm --filter @omnitron-dev/omnitron test:console-publication` komutuyla çalıştırabilirsiniz.

### Düğüm tanılama verilerinde geçmiş kapsamı {#historical-coverage-in-node-diagnostics}

Çoğaltma okuması, sağlıklı bir güncel kuyruğu kalıcı alındılar mevcut olmadan önceki kapsamdan ayırır. Denetlenen her kaynak aralığı, kontrol edilen/beklenen satırlar, mevcut ve geri yüklenen kayıtlar, doğrulama zamanı, saklanan duyarlılık ve erişilemeyen daha eski geçmiş için **History before receipts · coverage and gaps** bölümünü genişletin. Bu, `omnitron node check` ile aynı kanıtı kullanır; bkz. [kurtarma prosedürü](./cluster.md#history-before-delivery-receipts).

Gözden geçirilmiş bir kurtarma bilinen bir boşluğu kapattığında, açılır bölüm açıklamasını, doğrulama zamanını ve ayrı kanıt kaynağını gösterir. Özgün denetim erişilebilir kalır; çözülmemiş hiçbir uyarı, başarılı bir güncel kuyruk okumasıyla temizlenmez.


### Canlı günlük takibi ve tam geçmiş {#live-log-tail-and-complete-history}

Uygulama kartı en fazla 200 günlük kaydıyla başlar. Bir imleçle canlı takip (live tail), iki saniyelik aralıklarla sorgulama başına en fazla 50 eşleşen olaylık sınırlı bir pencereyle yoklama yapar ve tarayıcıda en fazla 2.000 satır tutar. Dolan bir pencere açıkça işaretlenir: ani bir yük artışı takibin görüntüleyebileceğini aşabilir. Daha eski kaynak zaman damgalarına sahip geç gelen olaylar da dahil olmak üzere saklanan eksiksiz veritabanı kaydı için geçmiş tarih aralığı ve sayfalama kullanın. Yakalama/günlük (capture/journal) ve veritabanı onay göstergeleri, bu sınırlı görünümden bağımsız olarak kalıcı depolamayı açıklar. Sağlıklı bir veri alım göstergesi, depolanan her satırın o anda ekranda olduğu anlamına gelmez.


### Sürümler ve güncel dağıtımlar {#releases-and-current-deployments}

Releases ve yığın (stack) ayrıntılarındaki **Deployment state** görünümü, mevcut proje envanterini dağıtım geçmişiyle birleştirir. Her yığının gerçek çalışan/yapılandırılmış uygulama sayısını ve düğüm erişilebilirliğini gösterir. Kaydedilen son dağıtım ayrı olarak tarihlenir ve bağlanır. Denetleyicinin depoladığı yapıt sayısı seçili proje filtresini kullanır. Bir yapıt derlemek bir yığını başlatmaz.

**History: test** nötr bir geçmiş etiketidir. **Git: no remote branch** yerel bir dağıtımı değil, derleme zamanı kaynak kontrol gözlemini açıklar. Güncel sürümünü doğrulamayan işlemler **Current release not reported** gösterir. Başarısız okumalar ve erişilemeyen düğümler bilinmiyor olarak kalır. Envanter yenilemeleri paylaşılan çalışma alanı deposunu yeniden kullanır; proje değiştirmek eski çalışma alanından gelen geç yanıtları atar.

Doğrulanmış başlatma alındıları, düğüm bazlı kapsam ve eksik ya da çelişkili kanıtların somut nedenleriyle birlikte dağıtım geçmişinden ayrı olarak görünür. **Inspect installed files**, saklanan arşivlerle açık bir salt okunur karşılaştırma başlatır. Bu eylem ilerlemeyi gösterir ve zaman damgalı sonucunu başlatma kimliğinden ayrı tutar: değiştirilmiş kurulu dosyalar, belirsiz temel sürümler ve desteklenmeyen düğüm arka uçları doğrulanmış bir çalışan sürüme dönüşmez. Eşleşen giriş noktaları tam kurulum bütünlüğü olarak değil, kısmi denetimler olarak etiketlenir.

`omnitron release status <project>` komutu da aynı okuma modelini kullanır; isteğe bağlı aynı disk karşılaştırması için `--inspect-installed` ekleyin. Kanıt sınırları, JSON çıktısı ve çıkış kodları için [Sürümler ve doğrulama](./releases.md#understand-what-is-built-and-what-is-running) belgesine bakın.

## Ayrıca bkz. {#see-also}

- [CLI](./cli.md) — terminalden aynı operatör arayüzü
- [Hizmetler referansı](./services-reference.md) — web uygulamasının tükettiği her RPC
- [Mimari](./architecture.md) — web uygulamasının konumu
- [Prism](../frontend/prism/index.md) — web uygulamasının kullandığı `@omnitron-dev/prism/netron` RPC istemcisini ve seçili kullanıcı arayüzü bileşenlerini sağlar (arayüzün büyük bölümü MUI'dir)
- [netron-browser](../frontend/netron/browser.md) — Prism'in netron istemcisinin üzerine inşa edildiği temel tarayıcı RPC aktarım katmanı
