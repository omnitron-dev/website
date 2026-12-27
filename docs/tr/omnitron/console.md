---
sidebar_position: 11
id: "tr/omnitron/console"
slug: "/tr/docs/omnitron/console"
title: "Web konsolu"
description: "Doğru uygulamayı bulun, hazırlık durumunu ve metrikleri birlikte okuyun ve bir Console görünümünü salt okunur bir CLI denetimiyle karşılaştırın."
locale: "tr"
canonicalId: "omnitron/console"
canonicalSha256: "a61177c13680448f"
---

# Web konsolu {#web-console}

Console iki farklı soruyu yanıtlamanıza yardımcı olur. **Süreç çevrimiçi mi?**
Örneğini (instance) ve neslini (generation) kontrol edin. **Trafiğe hizmet verebilir mi?**
Uygulamanın hazırlık denetimlerini ve en son gözlemlerini inceleyin.

Yönettiğiniz bir kurulumda önce `omnitron webapp status` komutunu çalıştırın.
Console çalışıyorken rapordaki URL'yi açın ve oturum açın. `omnitron webapp open`
kısayolu da durdurulmuşsa geçici bir Console başlatabilir. Salt okunur bir denetim
için status komutunu kullanın.

Bu kılavuz [0.4.39 Console](https://github.com/omnitron-dev/omni/tree/v0.4.39/apps/omnitron/webapp)
sürümünü temel alır. CLI ile aynı Netron RPC servislerini kullanır. Seçili çalışma
alanı ve izinleriniz hangi veri ve eylemlerin kullanılabilir olduğunu belirler.

## Bir uyarıyı okuma {#read-a-warning}

Ekran görüntüleri Console'un bir önizleme derlemesinden örnek veriler kullanır.
Yığını, hazırlık durumunu ve metrikleri karşılaştırın. Tam boyutta açmak için bir görsel seçin.

<ConsoleGuide hydrate="visible" locale="tr" />

1. **Sample → staging → Overview** bölümünde `search` için **Process** ve **Health**
   değerlerini karşılaştırın. Yedi uygulamanın tümü çevrimiçidir. Biri uyarı bildiriyor.
2. **search → Overview** sayfasını açın. Beş denetimden dördü geçiyor. Dizin kuyruğu
   bekleyen 42 belge bildiriyor; en eskisi 35 saniye önce kuyruğa alınmış.
3. **Metrics** sekmesini açın. Süreç başladığından beri üç istek 5xx döndürmüş.
   Gecikme kartı 60 saniyeyi kapsar ve grafikler beş dakikayı gösterir. Hataların
   zamanını yalnızca bu toplamdan çıkaramazsınız.
4. Uyarı etrafındaki zaman aralığını incelemek için uygulama genel bakışındaki
   **View logs** seçeneğini kullanın. Yeniden başlatmayı düşünmeden önce kuyruğun
   boşalıp boşalmadığını kontrol edin. Tek başına sayı, indekslemenin durup
   durmadığını söyleyemez.

Aynı yığının ikinci bir görünümü için `sample` projesi ve `staging` yığınıyla
[salt okunur komut oluşturucuyu](./cli.md#inspect-one-stack) kullanın. Adlardan
biri geçerli hedefinizden farklıysa önce çalışma alanını değiştirin.

### Hangi başlatmayı okuyorum? {#which-launch}

Yerel uygulama kartında denetleyici tutamacı (handle) ve süreç kimliği (PID) ile
birlikte **Runtime → Generation** bilgisini okuyun. Bir uygulama yeniden başlatma
sonrasında adını koruyabilir. Bir sonuca varmadan önce bu üç paneli kontrol edin.

| Panel | Okumanın kapsadığı alan | Sonraki adım |
| --- | --- | --- |
| **Overview** | Süreç durumu ve hazırlık durumu birbirinden ayrıdır. Farklı bir nesle ait rapor bu başlatmayı doğrulayamaz. | Önce uyarıları ve hataları okuyun. Raporun süresi dolmuşsa veya yenileme başarısız olduysa önceki sonuçlara güvenmeden önce zaman damgasını kontrol edin. |
| **Logs** | Kuyruk (tail) yerel uygulama tutamacını izler. Birden fazla başlatmayı kapsayabilir. | Zamanları başlatma zamanıyla karşılaştırın. Sabit bir pencereyi okumak için **Pause**, tek seferlik veri çekmek için **Refresh logs** kullanın. |
| **Metrics** | Toplam değerler yerel tutamaca aittir. CPU ve bellek geçmişi ayrı bir izin gerektirir. | En son, ortalama ve tepe değerler için **History**, ardından **Data** seçeneğini seçin. Tire işareti geçerli örnek olmadığını, sıfır ise ölçülmüş sıfır değerini ifade eder. |

**View logs** odağı Logs sekmesine taşır. Uygulama URL'sini `?tab=logs` veya
`?tab=metrics` ile yer imlerinize ekleyebilirsiniz. Arama metni URL'de tutulmaz.
Panel değiştirmek önceki panelin arka plan okumalarını durdurur.

## Çalışma alanı ve yığın kapsamı {#workspace-and-stack-scope}

**Omnitron** denetleyiciyi ve yerel süreçlerini gösterir. **Projects** kayıt defterini açar. Yığınları, uygulamaları ve dağıtımlarıyla çalışmak için bir proje seçin. **Logs** ve **Topology** gibi sayfalar her iki çalışma alanında da kullanılabilir ve ilgili envanteri gösterir.

Örneğin `reports` ve `billing` projelerinin her ikisinin de `dev` yığınında `api` adlı bir uygulama çalıştırdığını varsayalım. Sistem **Overview** sayfasından `reports/dev/api` satırını açın. Hedef adres `/projects/reports/apps/dev/api` olur. Üstbilgi projeyi tanımlar ve kenar çubuğunda **Applications** etkin olur. Envanter erişiminiz varsa üst içerik haritası (breadcrumb) uygulama listesini açar. Paylaşılan bir bağlantı, yeni bir sekme ve sayfa yenileme aynı uygulamayı tanımlar. Tarayıcının Geri düğmesi geldiğiniz çalışma alanına döner.

Bir projenin tam envanteri için **All stacks** seçeneğini seçin. Listeleri daraltmak için bir yığın seçin; örneğin `/projects/reports/apps?stack=dev`. Yığın ayrıntılarının `/projects/reports/stacks/dev` gibi kendi adresleri vardır. Bir sürüm kendi derleme projesine aittir ve birkaç yığından gözlemler içerebilir. Bir yığın seçmek bu gözlemleri daraltır ve başlangıç dağıtım hedefini belirler.

Çalışma alanı rozeti projenin yığın sayısını gösterir. Altbilgi geçerli kapsamı özetler. Dar ekranlarda üstbilgi yalnızca yığın adını gösterir. Uzun bir adı tam okumak için seçiciyi açın.

## Tutarlı eylem yerleşimi {#consistent-action-placement}

Yatay kart ve satır denetimleri, kaldırma işlemini baştaki kenara yerleştirir ve
olağan komutlardan önce fazladan boşluk bırakır. Kart altbilgileri olağan komutları
sondaki kenarda bir arada tutar ve gruplar dar ekranlarda alt satıra kayar. Yalnızca
simge içeren denetimler, yardımcı teknolojiler için eylemlerini ve kaynaklarını tanımlar.

Taşma menüleri paylaşılan `RowActions` bileşenini kullanır: önce olağan komutlar,
ardından bir ayırıcı arkasında yıkıcı komutlar gelir. Klavye gezintisi bu sırayı
izler ve Escape tetikleyicisine geri döner. Onay iletişim kutuları açık yıkıcı
onaydan önce Cancel seçeneğini tutar. Denetimlerin yeniden sıralanması rol
denetimlerini, sahiplik kısıtlamalarını, devre dışı durumları veya onay adımlarını
hiçbir zaman kaldırmaz.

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
| Geçerli görünüm | `/`, R | Kullanılabilir aramaya odaklan; geçerli görünümü yenile |
| Denetimler | Tab / Shift+Tab | Denetimler arasında gezin; ok tuşları sekmeleri ve menüleri çalıştırır |
| Tablolar | Up/Down, Home/End, Page Up/Down | Satırlara göz at; Enter açar, Space seçer, Escape görünüm alanına döner |
| Dosya listesi | Tab / Shift+Tab | Bir panele dosya listesinden gir; dar ekranlar dahil A/B arasında geçiş yap |
| Dosyalar | Escape | Dosya listesi ile denetimleri arasında geçiş yap |
| Dosya listesi | Shift+Up/Down, Space, Ctrl/Cmd+A | Seçimi genişlet, bir dosyayı seç/bırak, yüklü girişleri seç |
| Dosyalar | Enter, Left/Right, Alt+Left/Right | Aç, üst/seçili dizin, dizin geçmişi |
| Dosyalar | Ctrl/Cmd+L | Geçerli yolu düzenle |
| Dosyalar | F2, F4, F5, Delete | Yeniden adlandır, aç/düzenle, diğer panele kopyala, çöp kutusuna taşı |
| Günlükler | Home | Görüntülenen en son günlüklere atla |
| Topoloji | 0, 1 | Grafiği sığdır, okunabilir ölçeği geri yükle |

Kenar çubuğundan Tab ile, F6 ile veya programatik odakla bir dosya paneline girmek,
tıpkı işaretçiyle bir satır seçmek gibi doğrudan dosya listesine odaklanır. Ardından
Tab, A/B arasında geçiş yapar. Escape, olağan Tab gezintisinin kullanılabildiği
panel araçlarına girer; Escape listeye geri döner. Bir giriş alanına veya seçiciye
tıklamak yerel davranışını kasıtlı olarak korur. F6, iç içe içerik haritaları hariç
çalışma alanı bölgeleri arasında hareket eder. Ayrıca SSH girişinden de çıkar; bir
düzenleyici iletişim kutusunda ise arka plan denetimlerini değil, o iletişim kutusunun
sekmelerini, araçlarını ve belgesini döngüye sokar. Diğer kısayolları ve metin
girişleri o yüzeyde kalır; Console yazılan komutları, bileşik metin girişini (IME)
veya işlenmiş tuş olaylarını yakalamaz. İletişim kutuları arka plan komutlarını askıya
alır. Korunan gizli bir Files veya SSH çalışma alanı başka bir sayfa için kısayol
çalıştıramaz.

Komut paleti Prism `CommandPalette` bileşenini kullanır; paylaşılan tablo ve arama
davranışı Prism `TableViewport` ve `SearchInput` bileşenlerinden gelir. Yeni Console
bölümleri anlamlı bölgeler için bu temel bileşenleri ve `data-keyboard-region`
özniteliğini kullanmalıdır. Mevcut arama/yenileme düğmeleri `data-console-command`
tanımlayabilir; özelleşmiş çalışma alanları yalnızca görünürken etkin olan bağlam
eylemlerini `useConsoleActions` ile kaydeder. Başka bir genel keydown dinleyicisi
eklemekten kaçının. Her komutun geri çağırımını (callback) işaretçi denetimiyle
ortak tutun ve izinleri RPC sınırında yeniden denetleyin.

## Topolojide bağımlılık kanıtları {#dependency-evidence-in-topology}

Topoloji ölçülen süreç/konteyner durumunu yapılandırılmış ilişkilerle birleştirir.
`OmnitronProject.getTopology`, başlatma oluşturucuyla aynı uygulama tanımları,
altyapı çözümleyicisi, ortam önceliği ve yığın kasası (vault) başvurularını kullanır.
Salt okunur tanılama, yakalanmış önyükleme üstverilerini ve yapılandırma dosyalarını
kullanır; hiçbir zaman uygulama önyüklemelerini içe aktarmaz veya uygulama kaynağını
derlemez. Üstveriler arka uç devirleri (handoff) boyunca korunur. Yakalanmış bir
bildirim olmadığında dosya/ortam bağımlılıkları yine gösterilir ve kapsam eksik
olarak işaretlenir. Veritabanı, Redis, S3 ve bildirilen servis uç noktalarının yanı
sıra `dependsOn` ilişkilerini çıkarır. Ayrı bir grafik yapılandırması gerekmez.
Paylaşılan servisler her tüketiciden bağlantı alır; harici uç noktalar, bağımsız
bir çalışma zamanı kanıtı oluşana kadar **configured / unknown**
durumunda ayrı düğümler olarak yer alır.
Yerel bir loopback uç noktası, servisi ve yayımlanan bağlantı noktası tam olarak
tek bir sağlayıcıyı tanımladığında aynı daemon üzerindeki başka bir projedeki
paylaşılan bir konteynerle eşleşebilir. Uzak loopback adresleri kendi fiziksel
düğümlerinde kalır; belirsiz eşleşmeler yapılandırılmış uç noktalar olarak kalır.
Sistem görünümü uygulamaya özgü kapsam uyarılarını görüntülediği uygulamalarla
sınırlarken proje görünümleri yığın kapsamlarını korur.

Sağlayıcıları, tüketicileri ve her ilişkiyi kuran yapılandırma anahtarlarını
incelemek için bir düğüm seçip **Connections** sekmesini açın. Oklar tüketiciden
sağlayıcıya doğru işaret eder; sahiplik bağlantıları **Provisioned for** olarak
etiketlenir. Kesikli bağımlılık bağlantıları ölçülen trafiği değil yapılandırmayı
tanımlar. Kullanıcı bilgileri, URL yolları, sorgu parametreleri, karma değerleri
ve kimlik bilgileri bu topoloji yanıtına asla girmez. Eksik tanımlar veya
kullanılamayan arka uç desteği, eksiksiz gibi görünen boş bir grafik yerine eksik
veri mesajı üretir.

Sistem çalışma alanı bu daemon'ın uygulama ve konteynerlerini projeler genelindeki
uzak yığın gözlemleriyle birleştirir; proje çalışma alanı bu envanteri daraltır. Bu
bir paket izleme (packet trace) değildir: yalnızca uygulama kodu içinde oluşturulan
rastgele bağlantılar çıkarılmaz ve geçerli yapılandırma henüz yeniden başlatılmamış
bir süreçten farklı olabilir. Yeşil bir konteyner her tüketicinin ona olan bağlantısını
değil, kendi bildirdiği sağlığı doğrular.

CLI aynı kanıtları döndürür:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Tüketici/sağlayıcı şeritleri bağlantılar için boşluk bırakır ve dar ekranlarda tek
sütuna yeniden akar. Bir düğüm seçmek bağlantılarını vurgular; denetçi ayrıca metinsel
bir gösterim de sunar. Kontrol düzlemi boş bir uygulama projesi olarak değil, sistem
çalışma alanı olarak bir kez görünür. Paket kimliği onu tesadüfen `omnitron` olarak
adlandırılmış bir kullanıcı uygulamasından ayırır.

## Teknoloji yığını {#tech-stack}

| Katman | Seçim |
| ----- | ------ |
| Çatı (Framework) | React 19 |
| Derleme | `@vitejs/plugin-react-swc` ile Vite 8 |
| Yönlendirme | `react-router-dom` 7 |
| Arayüz bileşenleri | `@mui/material` (Emotion) ve `@omnitron-dev/prism` içinden seçili bileşenler |
| RPC istemcisi | HTTP + WebSocket üzerinden `@omnitron-dev/prism/netron` (`createMultiBackendClient`) |
| Grafikler | Prism `Chart` / `useChart` (geç yüklenen ApexCharts) |
| Çizgeler | `@xyflow/react` (topoloji, bağımlılık çizgeleri) |
| Durum yönetimi | `src/stores/` içinde `zustand` depoları |
| Kod bölme | Sayfa başına `React.lazy()`; xterm SSH ile yüklenir; Prism bileşenleri açık alt yollar kullanır |

## Dosya sistemi düzeni {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — olduğu gibi paketlenen statik varlıklar
- `src/`
  - `main.tsx` — giriş noktası
  - `app.tsx` — <App/> kökü
  - `routes/` — yönlendirici tanımı
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — Geç yüklenen Console bölümleri
  - `components/` — paylaşılan arayüz yapı taşları
  - `hooks/` — özel React hook'ları
  - `netron/` — Netron istemcisi ve tipli daemon servis bağlamaları
  - `auth/` — oturum, etkin izinler ve sayfa erişimi
  - `stores/` — zustand durum depoları
  - `assets/` — simgeler
  - `utils/`
  - `stubs/` — Prism tarafından çekilen Node yerleşikleri için fs/path saplamaları (stub)
:::

## Rota haritası {#route-map}

Kenar çubuğu ve komut paleti aynı hedefleri ve izinleri kullanır. Console her okuma veya eylem çağrısı yaptığında daemon bunları denetler. Oturum açtıktan sonra bir kaynağı çalışma alanı ve genel adıyla açabilirsiniz.

| Nerede | Bölümler | Örnek URL'ler |
| --- | --- | --- |
| Sistem | Projeler, Düğümler, SSH çalışma alanı, Dosyalar, İzler, Uyarılar, Erişim, Denetim, Sistem ve Ayarlar | `/projects`, `/nodes`, `/audit` |
| Proje | Uygulamalar ve Yığınlar | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Her ikisi | Genel Bakış, Agent Studio, Sürümler, Dağıtımlar, İşlem Hatları, Günlükler, Metrikler, Topoloji, Konteynerler ve Pano Oluşturucu | `/` ve `/projects/reports`, `/metrics` ve `/projects/reports/metrics?stack=dev` |

Yerel bir proje uygulaması, kendi projesinin **Uygulamalar** bölümünde açılır. Uzak bir dağıtım ise kendisini bildiren yığını açar. Bağımsız bir süreç denetleyiciye aittir ve sistemdeki **Genel Bakış** üzerinden incelenebilir. Bir hesabın bir süreci inceleme izni ile onu başlatma veya durdurma izni ayrı ayrı denetlenir.

## Sayfa sayfa {#page-by-page}

### Genel Bakış {#dashboard}

Uzak bir düğümde gözlemlenenler de dahil olmak üzere uygulamalarını görmek için bir proje ve yığın seçin. Sistem çalışma alanında envanter, bu daemon'ın süreçlerini kapsar. Özet bölümü, çevrimiçi uygulamalar ile çalışan yığınları sayar ve seçim için bildirilen CPU ile yerleşik bellek (resident memory) değerlerini toplar.

**Süreç** ve **Sağlık** durumlarını birlikte okuyun. Bir uygulama çevrimiçi görünürken sağlık yoklaması başarısız oluyor olabilir. **Sağlık bilinmiyor**, denetleyicinin elinde bir gözlem bulunmadığı anlamına gelir. Onaylanmış hatalar ve performansı düşmüş uygulamalar en üstte listelenir. **İlgi gerektiriyor** filtresi yalnızca bu satırları gösterir. Tam tablo çalışma süresini (uptime) ve yeniden başlatma sayılarını da içerir. Uygun erişim yetkisiyle yerel bir ad ilgili uygulamayı, uzak bir ad ise kendisini bildiren yığını açar.

Seçimdeki en yüksek altı CPU veya bellek kullanımını karşılaştırmak için **Kaynak dağılımı** bölümünü genişletin. Console 0.4.13 sürümünden itibaren başlık ve açılır ok tek bir geçiş düğmesini paylaşır. Klavye kullanıcıları Tab ile bu öğeye odaklanıp Enter veya Space ile açıp kapatabilir. Ölçek en yüksek okumayı temel alır. Birden fazla çekirdek kullanıldığında CPU kullanımı %100'ü aşabilir. Başarısız bir yenileme, kaynağı belirtir ve erişilebilen son okumaları korur. İlk başarılı envanter okumasından önce Console hatayı gösterir ve **Yeniden dene** seçeneğini sunar. Sekme arka planda kaldığında periyodik yoklama duraklatılır.

### Uygulama listesi ve detayı {#apps-list--detail}

Bir projede **Uygulamalar** bölümünü açın. Her satır bir dağıtımı ve onun yığınını, süreç durumunu, gözlemlenen sağlığını, örneklerini, PID değerini, çalışma süresini, CPU ve bellek kullanımını belirtir. Uygulama veya yığın adına göre arama yapın ya da süreç durumuna göre filtreleyin. Bu filtreleri temizlemek, seçili yığın içindeki envanteri eski haline döndürür.

Yerel bir uygulama için **Genel Bakış** süreç ölçümlerini ve sağlık kontrollerini gösterir. **Günlükler**, uygulamanın günlük kayıtlarını ve seviye filtrelerini gösterir. **Metrikler** açıldığında geçmiş verilerini yükler. İlgili izinlere sahip operatörler durdurulmuş bir uygulamayı başlatabilir, çalışan bir uygulamayı yeniden başlatabilir veya durdurabilir ya da gözlemleri yenileyebilir. Uzak yaşam döngüsü eylemleri hedef yığına aittir.

### Yığınlar {#stacks}

**Yığınlar**, çalışma zamanı durumu, çevrimiçi ve yapılandırılmış uygulama sayıları ile düğüm sayısı dahil olmak üzere geçerli kapsam için kartlar gösterir.

Çalışma zamanını incelemek için bir yığını açın. Özet bölümü hazır olma durumunu, kapsamı ve gözlemlenen hata nedenlerini gösterir. **Çalışma zamanı**, uygulamaları ve altyapıyı birlikte listeler. **Sürümler ve geçmiş** açıldığında başlatma kanıtlarını ve kaydedilen sonuçları yükler. **Yapılandırma**, bildirimi ve altyapı ilkesini gösterir. İzin verilen bir değişiklik yetkisine sahip bir operatör için bu sekme **Yapılandırma ve eylemler** olarak görünür. Başlatma, dağıtım ve durdurma işlemleri normal inceleme ve yetkilendirme yollarını izler.

Onaylanmış imzalı bir durdurma işlemine sahip bir yığın, operatörlere **Kurulu uygulamaları sürdür** seçeneğini sunar. Detay sayfası her hedefin makbuzunu, onaylanan uygulamaları ve hata nedenini gösterir. Kısmi bir kurtarma veya eski bir makbuz sonrasında **Yeni durdurma incele…** seçeneği, yeni bir inceleme için envanteri açar. Bkz. [Kurulu uygulamaları sürdür](./projects.md#resume-installed-applications).

Bir yığın kartındaki veya detay sayfasındaki **Tanıla**, isteğe bağlı bir hazırlık raporu açar. Başlatma işleminden bağımsızdır: hiçbir zaman hizmet sağlamaz, uygulama başlatmaz, konteyner sağlık komutlarını çalıştırmaz veya geçiş (migration) uygulamaz. İlerleme göstergesi hemen görünür; sonuçlar bir gözlem zamanı, tekil nedenler ve sonraki eylemleri içerir. **İlgi gerektiriyor**, doğrulanmış kontrolleri gizler. Başarısız bir yenileme önceki raporu korur ve onu bayat (stale) olarak işaretler.

Rapor **Doğrulandı**, **Planlanan değişiklik**, **Engellendi** ve **Doğrulanmadı** durumlarını birbirinden ayırır. Eksik bir PostgreSQL konteyneri planlanan bir oluşturma işlemi olabilir; başka bir yığına ait bir ad veya dolu bir port ise engelleyicidir. Eksik imajlar çekilmeyi (pull) gerektirir; eksik adlandırılmış birimler (named volumes) boş olarak başlar. Eksik bağlama noktaları (bind mounts), kullanılabilir boş bir yapılandırma dizini olarak ele alınmak yerine başlatmayı engeller.

Salt okunur tanılama, kaydedilmiş önyükleme bildirimlerini ve geçerli statik uygulama yapılandırmasını kullanır. Eksik veya değişmiş bildirimler doğrulanmamış olarak kalır. Yöneticiler, güvenilen proje kodunu yalıtılmış süreçlerde açıkça içe aktaran **Bildirimleri yenile…** seçeneğini kullanabilir ve ardından tanılamayı tekrarlayabilir. Bu, raporu görüntüleme izninden bağımsız bir izindir.

İlk uygulama sürümü yerel Docker önkoşullarını denetler. Uzak yığınlar için yapılandırmayı ve yerleşimi doğrular ancak hedef ana makine önkoşullarını açıkça doğrulanmamış bırakır; uzak bir düğüm için hiçbir zaman bu iş istasyonunun Docker ortamını kanıt olarak kullanmaz. Tamamlayıcı RPC ve ana makine hizmeti kanıtları için Düğümler tanılamasını ve `omnitron infra inspect project/stack` komutunu kullanın. Veritabanı kimlik bilgileri, şema, geçişler ve uygulamanın başarılı şekilde başlatılması bu kontrolün kapsamı dışındadır.

Yığın ve uygulama oranları sırasıyla **çalışan / yapılandırılmış** ve **çevrimiçi / yapılandırılmış dağıtımlar** anlamına gelir. Çalışan bir uzak yığına ve durdurulmuş bir yerel yığına sahip bir proje `1/2 stacks` gösterir; her iki yığında da bildirilen altı uygulama ise `6/12 apps` olarak görünür. Yalnızca yerel yığının seçilmesi `0/1` ve `0/6` değerlerini verir. Altbilgi ve pano, yığınları ve uygulamaları aynı envanter yanıtından okur; geç gelen yanıtlar başka bir çalışma alanının sayaçlarının üzerine yazılamaz. Başarısız gözlemler, bayat (stale) işaretçisiyle birlikte mevcut sayılarını korur. Çalışma alanı menüsü, gözlemlenmemiş durumu canlı gibi sunmak yerine etkin olmayan projeler için yapılandırılmış yığın toplamlarını gösterir.

Yerel bir yığının sürüm kartı, kalıcı seçimini **Seçili** olarak etiketler. Bir sürümü kontrol etmek için **Sürümü dağıt…** seçeneğini açın. **Sürümü hazırla**, bir bakım penceresinden önce sürümün dosyalarını doğrular. Adayın bildirimleri eksik veya bayatsa, bir yönetici o sürüm ve yığın için **Bildirimleri güncelle…** seçeneğini belirleyebilir. İletişim kutusu, yakalamadan sonra kabul (admission) durumunu yeniden denetler. Mevcut süreçlerinin durması gerektiğinde **Yığını incele** hedefi açar.
Onaylanmış bir durdurmanın ardından **Dağıt**, seçili kodu başlatır. **Çalışma ağacını kullan…** seçeneği, kaynak koddan başlatmaya izin veren durdurulmuş yerel yığınlarda görünür. Yığını kayıtlı dizininden başlatır ve gelecekteki yeniden başlatmalar için seçimi değiştirir.

**Durdurmayı incele…** içinde yalnızca uygulamaları durdurmak için **Altyapıyı koru** seçeneğini etkinleştirin. Onay düğmesi **Uygulamaları durdur** olur ve envanter, tutulan kaynakları **Korunan konteynerler** olarak etiketler. Seçenek kapalıyken **Yığını durdur**, uygulama çıkış yaptıktan sonra listelenen **Kaldırılacak konteynerler** öğelerini kaldırır. Mod değiştirmek önceki incelemeyi geçersiz kılar ve yeni bir özet (digest) alır; yeni inceleme yüklenirken, eksik kaldığında veya denetleyici tarafından desteklenmediğinde onay düğmesi devre dışı kalır. Bir izleyici aynı envanteri inceleyebilir ancak her iki durdurma işlemini de yürütemez. Tutulan konteynerler, uygulama durumu **Durduruldu** olsa bile çalışma zamanı tanılamasında görünür kalır. Her iki mod da seçili sürümü temizlemez ve açık bir başlatma yapılana kadar otomatik uygulama sürdürmeyi devre dışı bırakır.

Seçili kimlik (ID), başlatma niyetidir. Güncel uygulama sağlığı ve sahipten (owner) gelen her türlü sürüm kanıtı ise fiili yürütmeyi açıklar. Bir aktarım kaydı veya tek başına seçili bir kimlik, çalışan her sürecin o sürümü yüklediğini tek başına kanıtlayamaz. CLI ve veri kurtarma sınırları için bkz. [Yerel bir yığını sabitleme](./releases.md#pin-a-local-stack).

### Günlükler {#logs}

Genel görüntüleyici, yerel ve çoğaltılmış uygulama günlüklerini içerir. Tek bir kesin uygulama tanıtıcısı (handle) ve isteğe bağlı olarak kayıtlı bir uzak düğüm seçin. Varsayılan olarak daemon günlüğü kalır; **Tüm Uygulamalar** seçimi bu uygulama filtresini kaldırır.

**Düğümler → Tanılama → Bu düğümde çalışıyor → Günlükler** yolu, hem uygulamayı hem de kayıt defteri düğümünü `/logs?app=…&node=…` adresine taşır. Bu, üretim projesi yerel makinede kayıtlı olmayan uygulamalar için de çalışır. Aynı tanılama, her uygulamanın sağlık kararını ve tekil kontrollerini süreç durumundan ayrı olarak gösterir: çevrimiçi bir süreç yine de sağlıksız bir posta kuyruğuna sahip olabilir.

Tanılama; RPC aktarımını, kimlik doğrulamayı, nabız (heartbeat) tazeliğini ve yeniden deneme zamanlamasını çoğaltma birikiminden (backlog) ve onaylardan (acknowledgements) ayrı olarak bildirir. Okuma hataları, boş bir kuyruk veya incelenmemiş bir düğüm gibi görünmek yerine kendi nedenlerini korur. Geçmiş onarımlar ayrı doğrulanmış/geri yüklenmiş sayıları gösterir; okunamayan bir mutabakat (reconciliation) günlüğü uyarı olarak kalır. Aynı yorumlama `omnitron node check <id>` üzerinden de alınabilir; bkz. [operasyonel tanılama](./diagnostics.md#rpc-connection-and-replication).

Tanılama, çoğaltma kanalını isteğe bağlı telemetri aktarıcısından (telemetry relay) ayırır. Güncellenmiş her düğüm kendi aktarıcı gözlemini sunar: bir denetleyici yerel bir veritabanı toplayıcısı (aggregator) bildirebilir; bir çalışan (worker) düğüm ise açıkça **uygulanamaz** (not applicable) bildirir ve dayanıklı çoğaltmaya işaret eder. Eski bir arka uçta eksik olan bir uç nokta, kimlik doğrulama ve bağlantı hatalarında olduğu gibi **kullanılamaz** (unavailable) olarak kalır. CLI ve Console aynı sözleşmeyi yorumlar; veri yokluğu hiçbir zaman uydurulmuş sağlıklı veya sıfır kayıplı bir okumaya dönüşmez.

Canlı mod `OmnitronLogs.streamLogs` yöntemini yoklar; zaman aralıkları ve daha eski sayfalar `queryLogs` kullanır. Her ikisi de aynı düğüm, uygulama, seviye ve etiket filtrelerini uygular. Uygulama, düğüm ve ileti araması görünür kalır. **Filtreler** bölümü etiketleri, seviyeleri, zaman aralıklarını ve kopyalanabilir CLI komutunu genişletir; üzerindeki sayaç, panel daraltılmış olsa bile etkin gelişmiş filtre gruplarını gösterir. Bu paneli daraltmak sorguyu sıfırlamaz. İletiler dar ekranlarda ayrı bir satır kaplar ve yapılandırılmış üst verisi olmayan kayıtlar dahil olmak üzere Enter, Space veya bir işaretçi ile genişletilir. Metin ve önem derecesi renkleri etkin açık veya koyu temayı takip eder.
Arama, depolanan kayıtlardaki tam ileti metnini (literal) eşleştirir. Seviye filtresi, hem canlı hem de geçmiş görünümlerde seçilen her seviyeyi birebir eşleştirir. Kaynağı tanınabilir bir önem derecesi sağlamamış iletileri bulmak için `unknown` seçeneğini belirleyin. Uzak bir düğümde aynı seçim için `omnitron logs <app> --node <node> --level unknown` komutunu kullanın. `--level warn` gibi sıralı bir CLI filtresi daha yüksek önem derecelerini de içerir. Kaynak düğümünü ve yapılandırılmış üst verilerini incelemek için bir satırı genişletin.

Kopyalama denetimi, seçilen uygulama/düğüm kapsamı için `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` komutunu sağlar. Arama, seviye ve zaman filtreleri bu temel komuta dahil edilmez; CLI `--grep` parametresi bir düzenli ifadedir.

### Metrikler {#metrics}

**Metrikler**, CPU ve yerleşik bellek için 5 dakikalık, 15 dakikalık ve 1 saatlik pencereler sunan Prism grafiklerini kullanır. Veri dilimleri sırasıyla 10 saniyelik, 30 saniyelik ve 1 dakikalık ortalamalardan oluşur. Zaman etiketleri tarayıcının yerel saat dilimini; bayt değerleri ise ikili birimleri (KiB, MiB, GiB) kullanır. CPU değeri %100 ile sınırlandırılmaz.

Sistem çalışma alanında kartlar, denetleyicinin süreçlerini özetler. Bir projede ise **Uygulamalar** ile aynı envanteri kullanarak seçili yığınlardaki uygulamaları sayar. Geçmiş verileri; metrik, uygulama ve raporlayan düğüm kimliğini korur. Uzak yığın takma adları yığın dağıtımlarından ve düğüm kayıt defterinden çözümlenir; başka bir makinedeki eşleşen bir uygulama adı buna dahil edilmez. Varsayılan olarak uygulama toplamları gösterilir; alt süreç satırları isteğe bağlı olarak açılır ve üst toplamların üzerine eklenmemelidir.

- Bir seriyi gizlemek veya göstermek için işaretçi ya da klavye ile seri etiketini seçin.
- **Veri**, en son değer, ortalama, tepe değeri, örnek sayısı ve son örnek zamanını içeren, klavyeyle kaydırılabilir bir tablo açar. Ortalama ve tepe değerleri, ham olay düzeyindeki uç değerleri değil, dönen veri dilimlerini tanımlar.
- Eksik veri dilimleri çizgiyi keser. Boş bir pencere ile başarısız bir sorgu farklı durumlara sahiptir; başarısız yenilemeler önceki grafiği görünür bir uyarı ile birlikte korur.
- **Canlı**, 10 saniyelik yoklamayı kontrol eder. Manuel yenileme her zaman kullanılabilir. Kapsam veya pencere değiştirildiğinde, Canlı modu duraklatılmış olsa bile bu seçim bir kez yüklenir.
- Günlük alımı açıkça daemon genelindedir. İsteğe bağlı **Günlük deposu** paneli, seçilen zaman penceresinden bağımsız olarak tüm projeler için kümülatif sayımları gösterir. Depo taraması yalnızca panel genişletildiğinde ve otomatik olarak en fazla dakikada bir kez çalışır.

Her iki çalışma alanında da paneller oluşturmak için [Pano Oluşturucu](#dashboard-builder) aracını kullanın. Bu aracın CPU ve bellek grafikleri, projenin **Metrikler** sayfasıyla aynı saklanan gözlemleri kullanır.

### Topoloji {#topology}

**Çalışma Alanı** eylemi [hedef düzenleyiciyi](./topology.md) açar: sürümlendirilmiş taslaklar, yerleşim doğrulaması, bağlantı kanıtları ve gözden geçirilmiş onay. Onaylanan hedefler, dağıtım ve yeniden başlatma yapılandırmasından ayrıdır; çalışma zamanı geçişleri düzenleyici tarafından yürütülmez.

`/topology`, `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` ve `OmnitronInfra.listContainers` kullanılarak oluşturulan bir dağıtım diyagramıdır. Seçilen yığının makinelerini, uygulamalarını, sağlanan servislerini ve ağ geçidini gösterir. Kenarlar, gözlemlenen ağ trafiğini değil, beyan edilen servis sahipliğini veya bağımlılıklarını temsil eder. Eksik bir okuma açıkça etiketlenir.

Grafik, tüm dağıtımları pencereye sığdırmak için küçültmek yerine okunabilir bir ölçekte (tek bir kart sığdığında %100) açılır. Kompakt Prism kartları bir ad, durum ve temel ölçümleri gösterir; süreç listeleri, imaj tanımlayıcıları ve tam yapılandırma inceleme panelinde kalır. Bağımlılık grafikleri, net bir yönlendirme boşluğuna sahip tüketici/sağlayıcı şeritleri kullanır; dar ekranlarda tek sütuna dönüşür. Bağımlılık kanıtı olmayan grafikler kompakt bir ızgara kullanır. Bağlantılar inceleme paneli her bir bağlantı için kanıtı açıklar.

Araç çubuğu düğüm arama, grafik ve liste görünümleri, yakınlaştırma, yerleşim kilidi, tam ekran ve yenileme seçenekleri sunar. **Grafiği sığdır**, her düğümü gösterir. Okunabilir bir ölçeğe dönmek için yüzde değerine tıklayın. Kaydırmak için tuvali sürükleyin, yakınlaştırmak için kıstırma hareketi yapın veya kaydırırken Ctrl/Command tuşunu basılı tutun. Tuval odaktayken ok tuşları kaydırır, `+` ve `-` yakınlaştırır/uzaklaştırır, `0` grafiği sığdırır ve `1` okunabilir görünümü geri yükler. Mini haritanın görünüm penceresi etrafında bir iç boşluğu vardır ve bir inceleme paneli açıkken dahi tuvalde yeterli alan olduğunda görünür.

Yeniden konumlandırmak için bir kartı sürükleyin. Odaklanılan bir kart ok tuşlarıyla hareket eder. Daha uzağa taşımak için Shift tuşunu basılı tutun. **Düğüm konumlarını kilitle**, kazara hareket ettirmeyi önler. Yerleşimler, seçilen proje ve yığın için bu tarayıcıda yoklama ve yeniden yüklemeler boyunca kalıcı olur. **Düğümleri düzenle**, bu yerleşimleri temizler ve duyarlı düzeni geri yükler. Bir düğümü aramak veya seçmek onu okunabilir bir ölçekte görünüme getirir. Bir kartı taşımak yalnızca harita üzerindeki konumunu değiştirir.

Beyan edilen bağlantılar farklı portlar kullanır ve araya giren kartların etrafından dolaşır. Paylaşılan bağımlılıklar ayrı hatlar kullanır. Aynı sütundaki kartlar arasındaki bağlantılar yanlarındaki boş alanı kullanır. Geniş tuvaller dağıtım gruplarını yan yana yerleştirir. Dar ekranlar tek bir sütun sunar. Doğrudan bağlantılarını vurgulamak için bir düğüm seçin veya bunları izole etmek için **Bağlantılara odaklan** seçeneğini kullanın. Kaydedilen kanıtlar için **Bağlantılar** bölümünü açın. Bir kart bir rotayı engellerse, ilişkisi bu listede erişilebilir kalır.

Bir düğümü seçmek, geniş pencerelerde grafiğin yanında bir inceleme paneli, dar pencerelerde ise bir modal sayfa açar. Prism sekmeleri mevcut genel bakış, bağlantılar, yapılandırma, metrikler ve günlükler görünümlerini sunar. Yerel uygulamaların CPU/bellek geçmişi, panel açıldığında uydurulan örneklerden değil, metrik servisinden gelir. Ölçümler yoklama ile güncellenir; kapsamı değiştirmek eski seçimi temizler. Bilinmeyen ana bilgisayar kapasitesi bir gösterge olarak çizilmez. Yerel yaşam döngüsü kontrolleri Console izinlerini izler; uzak uygulamalar ise kendilerine sahip olan yığın üzerinden yönetilmeye devam eder.

### Konteynerler {#containers}

Omnitron çalışma alanındaki `/containers`, kontrol düzlemi ve atanmamış konteynerler dahil olmak üzere bu denetleyicinin Docker envanterini gösterir. Bir projede **Tüm yığınlar**, o projeye ait yerel konteynerleri gösterir ve uzak yığınlarına bağlantılar sunar. Yerel bir yığın seçimi, tabloyu o yığının kayıtlı sahiplik etiketleriyle sınırlandırır. **Yerel toplam**, bu kapsamdaki satırları sayar.

Uzak bir yığın veya küme yığını seçildiğinde, düğüme göre gruplandırılmış salt okunur altyapı, yığın ayrıntı sayfasıyla aynı gözlemlerle birlikte gösterilir. Kullanılabilir her satır; bildirilen portları, yaşam döngüsü, sağlığı ve kurulumuyla birlikte servisi ve konteyneri gösterir. Bir düğüm boş bir envanter bildirebilir. Kullanılamayan bir envanter, kapsamını ve bildirilen herhangi bir nedeni gösterir. Çalışma zamanı durumu henüz gözlemlenmemiş beyanları incelemek için **Yapılandırılmış servisler** bölümünü genişletin.

Doğrudan giriş, eksik yığın konumlarını paylaşılan proje deposu üzerinden yükler. Bilinmeyen konumlar yükleniyor durumunu gösterir; başarısız okumalar hatayı açıklar ve Yeniden Dene seçeneği sunar. Sayfa, kullanılamayan yığın üst verilerini hiçbir zaman uzak yığınların bulunmadığının kanıtı olarak değerlendirmez. Durum çubuğu sürekli yenilemeyi yönetir ve eşzamanlı okuyucular tek bir isteği paylaşır.

Envanter; gözlemlenen durumu, imajı, sağlığı, yayımlanan portları ve kapsamı gösterir. **Bildirilmedi** ifadesi sağlık durumunun iyi olduğu anlamına gelmez. Bir satırdan günlükleri inceleyebilirsiniz. Başlatma, durdurma, kaldırma ve günlük yükleme işlemleri etkilenen konteyner üzerinde ilerleme durumunu gösterir ve eşzamanlı yinelenen eylemleri engeller. Bir yaşam döngüsü isteğinin ardından Console, başka bir eylemi etkinleştirmeden önce gözlemlenen envanteri yeniler. Zaman aşımı veya bağlantısı kesilmiş bir RPC, onay bilgisinin alınamadığı anlamına gelir: işlem zaten tamamlanmış olabilir. Console bu belirsizliği gösterir ve değişikliği hiçbir zaman otomatik olarak yeniden yürütmez. Yenileme de başarısız olursa tablo son envanteri ayrı bir okuma hatasıyla birlikte korur; yeniden denemeden önce mevcut durumu inceleyin. Diğer hatalar ise bildirilen nedenlerini korur. Yaşam döngüsü eylemleri yine de rollere ve sahipliğe tabidir. Bir **Salt okunur** göstergesi küme veya platform kısıtlamalarını açıklar; nedenini incelemek için üzerine odaklanın.

### Dağıtımlar {#deployments}

Projeler genelindeki aktarımları ve kaydedilen başlatmaları görmek için sistem çalışma alanında **Dağıtımlar** bölümünü açın. Tabloyu daraltmak için bir proje veya yığın seçin. Bilinen bir sahibine sahip kayıtlı bir yığın, ilgili projenin yığınına bağlantı verir. Mevcut durumunu incelemek için **Yığınlar**, bir derleme seçmek için **Sürümler** veya tam olay geçmişi için **Denetim** bölümünü açın.

Varsayılan tablo, kaydedildiğinde kaynağı, aktörü ve sürümü dahil olmak üzere yığın başına en son kaydedilen başlatmayı gösterir. Şu anda neyin çalıştığını kanıtlamaz. Ayrı eski uygulama tablosu, istenen sürüm etiketleri ve başarı durumları bir yapıt dağıtımını doğrulamayan daha eski kayıtları korur. Eski değişiklik yolu hem RPC'de hem de Console'da devre dışı bırakılmıştır; dağıtım veya önceki bir sürüme dönme işlemleri için sürüm/yığın iş akışını kullanın.

Aktarım gözlemleri, içe aktarılan yapılandırmalar dahil olmak üzere seçilen projeyi ve yığını izler. Her satır düğümü, uygulamayı, son aşamayı ve tanılama mesajını gösterir. **Aktarım ayrıntıları**, işlem kimliğini (ID), gözlem zamanını ve varsa sürüm kimliğini açığa çıkarır. Eski veya kesintiye uğramış bir gözlem, tamamlanma durumunun bilinmediğini gösterir. Daha eski denetleyiciler, ayrı bir genişletilebilir listeye sahip olan ilişkilendirilmemiş gözlemler döndürebilir. Sayfa yalnızca geçerli kullanıcı için izin verilen görünümleri ister. CLI, aynı gözlemleri `omnitron stack progress` üzerinden sunar.

### Uyarılar {#alerts}

Tüm çalışma alanlarındaki uyarıları görüntülemek için genel gezinmede **Uyarılar** bölümünü açın. Durum çubuğu tetiklenen bir uyarı sayısı gösterdiğinde, doğrudan `/alerts#firing` adresindeki **Etkin Uyarılar** bölümüne gitmek için bu sayıyı seçin. Bu işlem bir proje çalışma alanından da çalışır. Durum çubuğu bağlantısı; uyarı özetini, etkin uyarıları ve kuralları okuma izni gerektirir.

Masaüstü ve ses bildirimleri, etkin uyarı okuma iznini kullanır. İlk başarılı okuma, halihazırda tetiklenmekte olanları kaydeder. **Ayarlar** bölümünde seçilen önem derecesinde veya üzerindeki sonraki uyarılar, arka plan sekmesi dahil herhangi bir sayfadan size bildirim gönderebilir. Erişimi iptal etmek veya oturumu kapatmak bekleyen okumaları siler. Yeni yetkilendirilmiş bir oturum, kendi etkin uyarılar listesiyle başlar.

Etkin liste; önem derecesi, mesajı ve tetiklenme zamanı ile birlikte en son tetiklenen en fazla 100 uyarıyı gösterir. Onaylanan (acknowledged) bir uyarı, çözülene kadar listede kalır. Siz bağlantıyı açmadan önce uyarılar temizlenirse, bölümde etkin uyarı olmadığı gösterilir. Bir uyarıyı onaylamak ve kuralını düzenlemek ilgili izinleri gerektirir.

### İşlem Hatları {#pipelines}

Tanımları düzenlemek için **İşlem Hatları**, kaydedilen bir çalıştırmanın adımlarını incelemek için ise **Çalıştırmalar** bölümünü açın. 0.4.13 sürümünden itibaren seçilen çalışma alanı, tanımları mevcut hedeflerine göre, çalıştırmaları ise kabul sırasında kaydedilen hedeflere göre filtreler. Birden fazla yığında hedefleri bulunan bir tanım, eşleşen her çalışma alanında görünür. Yalnızca bir projeye sahip eski bir makbuz (receipt), o proje için **Tüm yığınlar** altında görünür. Kesintiye uğramış bir çalıştırmadan hedefi kontrol etmek için **Uzak makbuzları incele** veya gözden geçirilen işe devam etmek için **Kalan adımlara devam et** seçeneğini kullanın.

### İzler {#traces}

`/traces` — dağıtık iz görüntüleyici. Filtreli iz listesi, tekil iz şelale görünümü ve servis haritası görünümü. `OmnitronTraces` tarafından desteklenir.

### Düğümler {#nodes}

`/nodes` — filo düğüm envanteri. Düğüm başına:
- Durum, ana bilgisayar adı, son görülme zaman damgası.
- Çalışma süresi çubuğu (90 günlük yeşil/sarı/kırmızı segmentler — `getUptimeBar` tarafından desteklenir).
- Kaydedilen en son sağlık kontrolü zamanı, daha yavaş olan geçmiş toplama işleminden bağımsız olarak düğüm durumuyla birlikte yenilenir. Kullanılamayan bir geçmiş okuması son kanıtı korur ve bir uyarı gösterir.
- SSH bağlantı testi.
- Düğüm başına eylemler: boşalt (drain), kaldır, düzenle.
- **Tanıla**, küme katılımını ve o arka uç tarafından duyurulan alıcı işlemlerini raporlar. Daha eski bir daemon'dan eksik katılım kanıtı bilinmiyor olarak gösterilir.

**Düğümler → Yönetilen arka uç güncellemeleri** bölümünde bir yönetici, derlemeyi ve sunucu sırasını seçer. **Denetleyici kataloğundan hazırla**, her sunucuya eşleşen mühürlü bir çalışma zamanı dağıtır. Hazırlık aşaması hemen bir bağlantı döndürür ve uygunluk ilerlemesini gösterir. **İncelenen planı uygula** seçeneğini belirlemeden önce her sunucunun adayını, sahibini ve geri alma hedefini gözden geçirin. Görüntüleyiciler, nelerin tamamlandığını ve yürütmenin nerede durduğunu görmek için makbuzu yeniden açabilir. Yapıt hazırlama, CLI komutları ve kurtarma işlemleri için [filo devri](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) belgesine bakın.

### Projeler {#projects}

`/projects` — kayıtlı proje listesi. Projeleri ekleyin, tarayın veya kaldırın. Üst başlıktaki değiştirici bu projeleri listeler.

### Sistem {#system}

Bir daemon çalıştıran ana makineyi incelemek için `/system` sayfasını açın. Rolünüz uzaktan okumalara izin verdiğinde **Host**, bağlı daemon'ı veya kayıtlı bir mesh düğümünü seçer. Seçili düğüm ve ayrıntı sekmesi URL'de yer alır. Her ölçüm, raporu gönderen ana makineyi, toplama zamanını ve süresini belirtir. **Live**, sekme görünür olduğu sürece her beş saniyede bir yoklama yapar. Sayıları karşılaştırmak için duraklatın veya tek bir gözlem almak için **Refresh system snapshot** seçeneğini kullanın.

Omnitron 0.4.15 sürümünde, seçili ana makine bir arıza bildirdiğinde **Inspect storage** donanım ölçümlerini açar. **Storage** sekmesinde donanım durumu ve dosya sistemi kapasitesi birbirinden bağımsız olarak görünür kalır. Bir dosya sisteminde bol miktarda boş alan olsa bile kaç yansı (mirror) üyesinin senkronize olduğunu görebilirsiniz. Bkz. [Bozulmuş bir yansıyı tanılama](diagnostics.md#host-storage-health).

Denetleyici, kimliği doğrulanmış mesh üzerinden seçili düğümden kendi anlık görüntüsünü ister. Her iki ucun da bu okumayı desteklemesi gerekir. Daha eski bir düğüm mesh kimlik bilgisini reddederse sayfa, düğümün adını ve kontrol edilmesi gereken izni belirtir. Bir görüntüleyici düğüm seçebilir. Düğüm kimlik bilgisi yalnızca kendi ana makinesi için yanıt verebilir.

CPU yükü, ayrılmış bellek, en dolu bağlama noktası (mount) ve ağ aktarım hızı kompakt bir özette paylaşılır. **Overview**; ana makine ve daemon çalışma süresini, süreç belleğini, bildirilen derlemeyi ve genişletilebilir çekirdek bazlı yükü içerir. **Storage**, bildirilen tüm bağlama noktalarını kullanım oranına göre kullanılabilir bayt miktarlarıyla birlikte listeler. **Network**, bildirilen harici arayüzleri her iki IP ailesi ve bağlantı hızıyla birlikte listeler. Güncellenmiş eşlerde (peer) örnekler kullanılabilir olduğunda hız, etkin harici arayüzleri birleştirerek toplar. Daha eski eşler ise kendi özgün ağ örnekleme kapsamlarını bildirir.

Kısmi bir anlık görüntü, eksik olan her toplayıcının adını ve nedenini belirtir. Erişilemeyen bir eş, kendi son gözlemini bir uyarıyla birlikte korur. Ana makine değiştirmek önceki ölçümü temizler. 15 saniyeden eski bir anlık görüntü bayat (stale) olarak işaretlenir. 15 saniyeden fazla ileri olan bir uzak saat ayrıca bildirilir. CLI ve ajanlar aynı anlık görüntüyü `omnitron --json system --node <id>` komutuyla alabilir.

### Pano Oluşturucu {#dashboard-builder}

`/dashboard-builder` sayfasını açın, bir pano seçin ve ardından **Edit layout** seçeneğine tıklayın. **Add panel**, uygulama sayılarını ve kaynak toplamlarını, saklanan CPU veya bellek geçmişini, hataları ve yeniden başlatmaları, denetleyici çalışma zamanını ya da tetiklenen uyarıları seçmenize olanak tanır. Başlığı, genişliği ve isteğe bağlı kesin uygulama adını ayarlayın. Bir uygulama paneli seçili projeyi ve yığını takip eder. Denetleyici panelleri kapsamlarını açıkça belirtir.

Bir paneli düzenlemek, sırasını öne veya arkaya almak ya da kaldırmak için panelin seçeneklerini kullanın. Bu işlemler klavyeden de çalışır. Kartlar dar ekranlarda tek sütuna akacak şekilde yeniden yerleşir. Bir grafiğin **Data** eylemi, grafiğin arkasındaki kesin gözlemleri açar. Geçmiş grafikleri, saklanan örnekleri özgün zaman damgalarıyla kullanır. Eksik örnekler boşluk bırakır. Erişilemeyen bir kaynak veya eksik bir izin etkilenen panelde görünür. Başarısız bir uyarı isteği sıfır sayımına dönüşemez.

**Live** duraklatılmışken başka bir veri kaynağı veya geçmiş penceresi seçmek veriyi bir kez okur. **Refresh** yeni bir gözlem ister.

**Dashboard options → Settings**; adı, yenileme aralığını ve geçmiş penceresini değiştirir. **New dashboard** boş bir pano başlatır. **Duplicate** bağımsız bir yerleşim oluşturur. **Export layout** ve **Import layout**, tarayıcılar arasında sürümlenmiş JSON aktarır. İçe aktarma işlemleri yerleşimi doğrular ve ayrı bir pano oluşturur. Yerleşim düzenlemeleri bu tarayıcıda kaydedilir. Depolama yazmayı reddederse kapatmadan önce oturum yerleşimini dışa aktarın. Belge, panel tanımlarını ve filtreleri içerir. Ölçümler ve izinler alıcı Console'dan gelir.

### Ayarlar {#settings}

`/settings` — geçerli hesap, parola değiştirme, sistem tercihleri.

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

Erişim belirteci, `sessionStorage` içinde `omnitron_token` anahtarı altında tutulur (Prism'in `SessionTokenStorage` sınıfı aracılığıyla). Oturum kapatma bu belirteci temizler ve `OmnitronAuth.signOut({ sessionId })` yöntemini çağırır. `signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` yöntemleri anonim aktarım erişimi bildirir. Oturum kimlikleri taşıyıcı (bearer) kimlik bilgileri olarak kalır; kimliği doğrulanmış oturum kapatma ek olarak sahipliği de denetler.

## Kullanıcı arayüzünde RBAC {#rbac-in-the-ui}

Web uygulaması, `OmnitronAccess.describe()` üzerinden daemon'ın üç insan rolünü (`viewer`, `operator`, `admin`) kullanır. Yanıt, etkin RPC dekoratörlerinden ve yetkilendirme kurallarından oluşturulur. Tarayıcıda bağımsız olarak tutulan bir rol matrisi yoktur.

| Yüzey | Davranış |
| --- | --- |
| Gezinme ve korumalı sayfalar | Yalnızca destekleyen okuma yöntemi yetkilendirildiğinde gösterilir |
| Değişiklik denetimleri ve iletişim kutuları | İlgili RPC yeteneği bulunmadığında gizlenir |
| Erişim | Geçerli hesabın yöntem izinlerini gösterir; yönetici hesap denetimleri kendi izinlerini gerektirir |
| SSH çalışma alanı | Yalnızca yönetici içindir; her işlemde canlı oturum ve sahiplik denetimleri yapılır |
| Ayarlar | Geçerli hesap/oturum tercihleri ve parola değişiklikleri |

`useAccess()` ve `Can`, tipli `service.method` yeteneklerini tüketir; `AccessBoundary` ise Prism'in yalnızca koruma amaçlı (guard-only) kimlik doğrulama girişini kullanır. Eksik veya başarısız doğrulama hiçbir yetki vermez. Daemon her isteği bağımsız olarak zorunlu kılar. Sınırlar ve genişletme noktaları için [Console erişimi](./access.md) belgesine bakın.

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

Console, tek bir Netron API'si için iki aktarım katmanı kullanır. `OmnitronLogs.queryLogs` ve `OmnitronNodes.getKernelRollout` gibi tipli çağrılar `/netron/` altındaki HTTP aktarımını kullanır. Anlık itme (push) olayları `/ws` adresindeki WebSocket aktarımını kullanır. Tarayıcı, Netron eşinin kimliğini doğrular ve `OmnitronEvents` üzerinden abone olur.

Web uygulaması, paylaşılan gerçek zamanlı depoyu besleyen tek bir `DaemonWsClient` (`src/netron/ws-client.ts`) üzerinden abone olur. Durum çubuğu; Access, Files veya Terminal sayfalarına doğrudan giriş dahil olmak üzere, kimliği doğrulanmış Console boyunca bir aboneliği açık tutar. Sayfa abonelikleri aynı bağlantıyı paylaşır; bir sayfadan ayrılmak durum çubuğunun bağlantısını kesmez.

**Live**, hem kimlik doğrulamanın hem de olay aboneliğinin başarılı olduğu anlamına gelir. **Polling**, anlık itmenin kullanılamadığı ve güncellemelerin sınırlı yoklama ile sağlandığı anlamına gelir. Son tüketiciyi serbest bırakmak bağlantı durumunu hemen sıfırlar; önceden bağlı olan bir sayfa geride bayat bir Live göstergesi bırakamaz. Oturum kapatma ve iptal edilen oturumlar kendi aboneliklerini kapatır. Bu kurallar her yetkili rol için geçerlidir.

## Derleme / çalıştırma modları {#build--run-modes}

### Geliştirme modu {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC istemcisi göreli bir `baseUrl` kullanır; bu nedenle Vite geliştirme sunucusu daemon için vekil (proxy) görevi görür (bkz. `vite.config.ts`): `/netron/*` → `http://localhost:9801` (daemon HTTP) ve `/ws` → `:9802` portundaki daemon'ın Netron WebSocket aktarımı. Daemon halihazırda çalışıyor olmalıdır (`omnitron up`).

Geliştirme sunucusu kasıtlı olarak `9800`–`9803` aralığının dışında, `9810` portunda çalışır. Eskiden daemon'ın WebSocket portu olan `9802` portunu istiyordu; bu yüzden konuşmak için var olduğu daemon çalışırken başlayamıyor ve kendi `/ws` vekili yine kendisine işaret ediyordu. Üretim derlemesine karşı kullandığınız aynı hesapla oturum açın — `001_initial_schema` geçişi (migration), daemon ilk kez başlatıldığında `admin` parolasına sahip tek bir `admin` kullanıcısı oluşturur ve dışa açılmadan önce parola Settings → Security üzerinden değiştirilmelidir. Bu başlangıç parolası kullanımda kaldığı sürece Console başlatma işlemi loopback adresine geri döner. Bir ana süreç (master), kimlik bilgisi denetimi başlangıç parolasının artık kabul edilmediğini doğrulayana kadar herkese açık TCP/HTTP/WebSocket kaydını reddeder; erişilemeyen bir denetim de yayımlamayı reddeder.

### Üretim derlemesi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Derlenen paket `webapp/dist/` dizinine çıkar. Doğrudan daemon tarafından **sunulmaz** — `omnitron webapp start` komutu, `dist/` dizinini bağlayan, `:9800` portunda sunan ve `/netron/*` isteklerini daemon'ın HTTP dinleyicisine (`:9801`), `/ws` isteklerini ise WebSocket aktarımına (`:9802`) ters vekil (reverse-proxy) ile yönlendiren bir `omnitron-nginx` konteyneri başlatır.

Çalışan bir nginx konteyneri bu dizini doğrudan okuyabilir. Console trafik sunarken doğrulama yapmak için Omni depo kökünden [yalıtılmış derlemeyi](#publishing-console-updates) kullanın. Çıktı dizini yeni olmalıdır.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Bir değişiklik yeni RPC hizmetleri eklediğinde arka ucu ve ön ucu birlikte etkinleştirin. `OmnitronAccess` ve `OmnitronTerminal` ana süreç (master) başlatılırken kaydedilir; tarayıcı varlıklarını kopyalamak bunları etkinleştiremez. Daemon yeniden başlatmasını denetlenen iş yüklerine göre planlayın, yeni hizmetleri CLI üzerinden doğrulayın ve ardından sunulan varlıkları değiştirin. Geri alma (rollback) için önceki ön ucu erişilebilir tutun.

Yeniden başlatmadan önce yalnızca toplam çevrimiçi sayısını değil, her uygulamanın durumunu ve alt süreç durumunu kaydedin. Yerel çalıştırılabilir dosyaların hâlâ mevcut olduğunu, kurulu bağımlılık grafiğinin hedeflenen Titan örneğini çözümlediğini ve değişmez çalışma zamanı denetimlerinin geçtiğini doğrulayın. Uzun süre çalışan süreçler, disk üzerindeki bağımlılıkları yeni bir başlatmayla uyumsuz hale geldikten sonra bile sağlıklı kalabilir.

Önceki arka ucu, ön ucu, yapılandırmayı, tutarlı veritabanı anlık görüntüsünü, kilit dosyalarını (lockfile) ve gerçek bağımlılık yapılarını koruyun. Yalnızca bir kaynak revizyonu veya karma (hash) manifestosu, arşivlenmemiş ve geliştirme bağlantılı bir çalışma zamanını yeniden oluşturamaz. Yeni bağımlılıkları kabul etmek için bir deneyin eski bütünlük karmasını değiştirmeyin; ayrı bir devam kaydı oluşturun ve önceki sonuçlarını saklayın.

Etkinleştirmenin ardından etkin izinleri `omnitron access show` ile doğrulayın, önceden çalışan her süreci temel durumla karşılaştırın ve süreç durumuna ek olarak uygulama sağlığını da kontrol edin. `admin`, `operator` ve `viewer` görünümlerini, oturum iptalini ve bağımsız olarak doğrulanmış bir SSH bağlantısını test edin. Güven değişikliklerinin ve terminal yaşam döngüsü olaylarının Denetim (Audit) kaydında göründüğünü doğrulayın. Doğrulamadan sonra geçici test hesaplarını kaldırın ve test kabuklarını kapatın.

### Web uygulamasını açma {#open-the-webapp}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | Paketi derler (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Statik dosyaları ve ağ geçidini sunan `omnitron-nginx` konteynerini başlatır (`-f`/`--force` yeniden oluşturur) |
| `omnitron webapp stop` | nginx konteynerini durdurur ve kaldırır |
| `omnitron webapp status` | Konsol konteynerinin çalışıp çalışmadığını / sağlıklı olup olmadığını bildirir |
| `omnitron webapp open` | Çalışan web uygulamasını sistem tarayıcısında açar (durdurulmuşsa önce başlatır) |

Tüm Console yaşam döngüsü komutları, ilerleme metni olmadan tek bir yapılandırılmış sonuçla `--json` seçeneğini destekler. Başarılı bir başlatmanın ardından başarısız olan bir sonraki adım, Console'un tekrar durdurulduğunu ima etmek yerine `outcome: "applied"` olarak bildirilir. Gözlemlenen konteyner durumunu incelemek için `omnitron --json webapp status` komutunu kullanın; bkz. [CLI çıktısı ve yaşam döngüsü sonuçları](./cli.md#webapp-console-ui).

## Proje değiştirici {#project-switcher}

Üst başlık, geçerli URL tarafından belirtilen çalışma alanını gösterir. Bir projeyi yeniden ziyaret etmek için çalışma alanı menüsünü kullanın. Başka bir projeye giden bir bağlantıyı açmak, yeni bir sekmede bile sizi kaynağın sahibine götürür. Tarayıcının Geri düğmesi önceki adrese ve onun yığın filtresine döner.

## Boş ve erişilemeyen veriler {#empty--error-states}

Sıfır kayıtla tamamlanan bir envanter boş durum (empty state) gösterir. İlk okuma hatası, hatasını ve bir yeniden deneme eylemi görüntüler. Daha önceki bir başarıdan sonra yenileme başarısız olduğunda, son gözlemi koruyan sayfalar bunu bayat (stale) olarak etiketler. Erişim reddi, etkilenen görünümdeki korumalı ölçümleri temizler. Önceki görünümden geç gelen bir yanıt görünümü yeniden dolduramaz. Yeniden denemeden önce geçerli çalışma alanını ve izni kontrol edin.

## Performans özellikleri {#performance-characteristics}

- **Kod bölme (Code-splitting)** — her sayfa `React.lazy` ile yüklenir.
- **HMR** — Vite + SWC; geliştirmede anlıktır.
- **Yoklama + anlık itme (Polling + push)** — sayfalar belirli aralıklarla daemon'ı yoklar ve paylaşılan `zustand` gerçek zamanlı deposu itilen olayları uygular; TanStack/React Query önbellek katmanı yoktur.
- `OmnitronEvents` aboneleri için **WebSocket** — sekme başına bir `DaemonWsClient` soketi.

## Yeni bir sayfa ekleme {#adding-a-new-page}

1. Sayfayı `src/pages/` altına yerleştirin ve lazy rotasını `src/routes/index.tsx` içinde kaydedin.
2. Sayfanın sistem veya proje kapsamını, gerekli RPC izinlerini ve yığın filtresi desteğini `src/routes/navigation.tsx` içinde bildirin. Kenar çubuğu, komut paleti ve rota koruması aynı tanımı okur. Kaynaklara giden bağlantılar için paylaşılan çalışma alanı URL oluşturucusunu kullanın.
3. `src/netron/client.ts` içindeki tipli Netron servisi üzerinden okuma yapın. Proje verileri için paylaşılan envanteri, bağımsız olarak yenilenen okumalar için ise `usePolledResource` hook'unu yeniden kullanın.
4. Doğrudan girişi, çalışma alanı değişikliklerini ve sayfayı kullanabilecek en düşük yetkili rolü test edin.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Gizli bilgileri `localStorage` içinde saklamak.** Yalnızca kimlik doğrulama belirtecini kullanın; gerçek gizli bilgiler için doğru yer daemon'ın `OmnitronSecrets` bileşenidir.
- **Abone olmak yerine yoklama (polling) yapmak.** `OmnitronEvents` değişikliği zaten yayımlıyorsa onu kullanın — daemon'ı çok sayıda RPC gidiş-dönüşünden kurtarır.
- **`AuthGuard` bileşenini atlamak.** Korunan her rota `<AuthGuard>` sarmalayıcısının altında yer almalıdır; sayfa başına rastgele eklenen kimlik doğrulama kontrolleri zamanla tutarsızlaşır.
- **Daemon'ı doğrudan `fetch` ile çağırmak.** `src/netron/client.ts` içindeki tipli servis vekillerini kullanın — bunlar bearer belirtecini taşır ve daemon DTO'larından uçtan uca tipler sağlar.

## SSH ve rol yönetimi {#ssh-and-role-administration}

[SSH çalışma alanı](./terminal.md); Xec aracılığıyla bağımsız terminal sekmeleri, bölünmüş görünüm, arama, yapıştırma incelemesi ve paylaşılan bir CLI/arka uç yaşam döngüsü sunar. Tembel (lazy) olarak yüklenir ve ilk kullanımdan sonra gezinme boyunca bağlı kalır.

[Erişim](./access.md), çalışan daemon'ın ilkesini her insan rolüne gösterir. Yöneticiler hesap oluşturabilir, rolleri değiştirebilir ve oturumları iptal edebilir. Hesap değişiklikleri ve denetim satırları birlikte işlenir (commit); hesap dizini sorguları hiçbir zaman parola özetlerini (hash) veya ikinci faktör gizli bilgilerini döndürmez.

## Kompakt gezinme ve kaydırma {#compact-navigation-and-scrolling}

Console sayfaları konum ve gezinme için tek bir breadcrumb izi kullanır. Gizli bir birinci düzey başlık ve tarayıcı sekme başlığı, erişilebilirlik için sayfa adını korur. Üst breadcrumb öğeleri istemci tarafı yönlendirme kullanır; böylece bölümler arasında gezinmek bağlı çalışma alanlarını ve SSH oturumlarını korur. Sayfa eylemleri izin yanında kalır; içerik başlıkları kartları ve alt bölümleri tanımlamaya devam eder.

Etkin kenar çubuğu öğesi, açık kaynağın sahibi olan bölümü belirtir. Üst breadcrumb öğeleri, operatörün okuyabildiği envanterlere bağlantı verir. Tarayıcının Geri düğmesi, yönlendiren sayfayı özgün çalışma alanı ve filtresiyle geri yükler.

Uygulama kabuğu kullanılabilir görünüm alanını kaplar. Üst bilgisi, gezinme alanı ve durum çubuğu pencere içinde kalırken sıradan sayfalar ana bölgede kaydırılır. SSH bölmeleri ve topoloji tuvali kendi iç kaydırmalarına sahiptir. Durum çubuğu, bağlantı ve uygulama sağlığını korurken dar ekranlarda ikincil ayrıntıları kademeli olarak gizler. Prism tema belirteçleri terminal arka planı, metin, imleç ve seçim renklerini sağlar.


### İşlemler için geri bildirim {#feedback-for-operations}

Kullanıcı tarafından tetiklenen işler eylem noktasında anında yanıt verir. Console'un paylaşılan `OperationStatus` bileşeni işlem adını, ilgili bağlamı ve geçen bekleme süresini gösterir; MUI yükleme düğmeleri tekrarlanan gönderimleri önler. On saniyenin ardından durum, hâlâ onay beklendiğini açıkça belirtir. Bunlar ilerleme tahmini değil, bekleme göstergeleridir. Ekran okuyucular her saniye sesli güncelleme almadan işlem durumunu alır; azaltılmış hareket tercihlerine saygı gösterilir.

SSH bağlantısı/kapanışı, dosya açma ve kaydetme, aktarım kontrolleri, hesap ve rol değişiklikleri, yığın içe aktarımları, topoloji okumaları/planları/değişiklikleri, otomasyon tanımı kayıtları, sürüm temizliği ve manuel düğüm yenileme bu geri bildirimi kullanır. Hatalar, işlemin istendiği iletişim kutusunda veya çalışma alanında kalır. Değişiklik (mutation) işlemleri otomatik olarak yeniden denenmez. Bir istek zaman aşımı, uzak işlemin başarısız olduğunun veya iptal edildiğinin kanıtı olarak tanımlanmamalıdır.

Arka plan yenilemesi sırasında mevcut yetkili görünüm son başarılı okumayı koruyabilir. Açıkça tetiklenen bir yenileme kendi bekleme durumunu gösterir. Aktarımlar daemon'dan gelen bayt/dosya ilerlemesini korur; yayımlanmayı bekleyen bir yükleme, yalnızca tüm baytlar iletilmiş olduğu için tamamlandığı anlamına gelmez.

Her yeni eylem için tasarım sözleşmesi aynıdır: anında alındı bildirimi, gerçeği yansıtan bir bekleme durumu, onaylanmış bir sonuç veya eyleme geçirilebilir bir başarısızlık ve talep üzerine ayrıntılar. Birincil geri bildirimi başlatıcı denetimin yanında tutun; yinelenen afişlerden ve iletişim kutularından kaçının. Bilinmeyen tamamlanma ayrı bir durumdur; asla başarı veya uydurma bir yüzde değildir. Klavye odağı ve erişilebilir durum duyuruları ek bir etkileşim modu değil, eylemin bir parçasıdır.

CLI ve ajanlar, Console ile aynı sonuç kategorilerini ve tanılama kimliklerini almalıdır. HTTP RPC içinde kararlı sayısal hatalar; reddedilen erişimi (403), kaybedilen kimliği (401), çakışmaları (409) ve kullanılamayan yetkili servisi (503) ayırt eder. Ne bir döndürme göstergesi (spinner) ne de İngilizce bir hata dizesi bir otomasyon sözleşmesidir.

### Genişletilmiş bir günlük olayını okuma {#reading-an-expanded-log-event}

Genişletilmiş bir olay, seçilen satırı tek bir yüzeyde sürdürür; dar bir düzey vurgusu ve ince ayırıcılarla ayrılmış hizalı bağlam içerir. Çok satırlı iletiler satır sonlarını korur ve uzun belirteçler görünüm alanı içinde alt satıra sarılır. Dar pencerelerde ileti; zaman, uygulama ve düzey bilgilerinin altına taşınır ve meta veri alanları dikey olarak sıralanır.

Satır üzerinde **Enter** veya **Space** tuşu olayı genişletir. **Escape** olayı daraltır ve odağı açma denetimine geri döndürür. Uygulama alanları, olay ve yakalama zamanları, kaynak akışı, izleme ve etiketler bir JSON kartı açmadan okunabilir kalır. **Raw event**, yakalama sırası ve alındı meta verileri dahil olmak üzere eksiksiz özgün kaydı gösterir. **Copy JSON** bu kaydı kopyalar ve pano hatası durumunda seçilebilir metin yedeği ile durumu bildirir.

### Tablolar, filtreler ve katmanlar {#tables-filters-and-overlays}

Paylaşılan Prism `Table` ve `AdminDataTable` bileşenleri yatay kaydırmayı `TableViewport` içinde tutar. Klavye ile kaydırmak için adlandırılmış bir tablo bölgesine odaklanın; `onRowClick` özelliğine sahip satırlar, iç içe bağlantıları veya düğmeleri engellemeden Enter ve Space tuşlarını da kabul eder. Sayfalama, kayan satırların dışında kalır ve kapsayıcısı dar olduğunda yeniden düzenlenir. `maxHeight` sayfalamayı değil, satırları sınırlar. Console, geniş operasyonel tabloların sütunlarını pencereye sıkıştırmak yerine onlara okunabilir bir minimum genişlik verir.

Denetim (Audit), projeler genelindeki kontrol düzlemi eylemlerinin yalnızca yöneticilere açık geçmişidir; çalışma alanı seçici onu daraltmaz. Kaynak, eylem ve aktör filtreleri açıktır. Her satır kompakt bir zaman damgası, eylem, sonuç ve aktör gösterir. Tıklama, Enter veya Space ile genişleterek uygulama günlükleriyle aynı alan oluşturucusu üzerinden kesin zamanı, kaynağı, kökeni ve yapılandırılmış ayrıntıları okuyabilirsiniz. Escape ayrıntıları daraltır. Uzun tanımlayıcılar satır içinde alt satıra sarılır.

Aktör rozetleri **Local client** (özel Unix soketi üzerinden kabul edilen `omnitron-local`, CLI veya MCP), **System** (daemon'ın kendi eylemi), **Service** (başka bir kontrol düzlemi sorumlusu) ve **User** (bir Console hesabı) arasındaki ayrımı korur. Depolanan tam kimlik ayrıntılarda erişilebilir kalır; bir rozet kullanıcı adı uydurmaz veya farklı sorumluları birleştirmez.

**Load older**, görünür sayfayı dondurur ve son girdinin kimliğini takip eder. Sunucu, zaman damgası eşitliklerini kimliğe göre sıralar ve zaman damgalarını PostgreSQL içinde karşılaştırır; böylece JavaScript'in daha düşük zaman damgası duyarlılığı kayıtların atlanmasına yol açmaz. **Resume** veya **Refresh** en yeni sayfaya döner. Silinmiş bir imleç yenileme gerektirir; kullanılamayan bir geçmiş, boş ve sağlıklı bir iz olarak gösterilmez. Yapılandırılmış ayrıntılar sınırlandırılmıştır ve kimlik bilgileri hem yazma hem de okuma sırasında, eski kayıtlardaki iç içe diziler dahil olmak üzere sansürlenir. Tarihsel `[object]` yer tutucuları hiç depolanmamış bilgileri kurtaramaz.

Erişim sayfası kompakt bir hesap eylemi menüsü, daraltılabilir bir rol referansı ve açık bir eşleşme yok durumuna sahip temizlenebilir bir izin araması kullanır. İzinler daemon'dan gelmeye devam eder; görsel yeniden düzenleme ilkeyi değiştirmez.

Formlar ve menüler Prism'in MUI geçersiz kılmalarını devralır. İletişim kutuları `100dvh` kullanarak küçük görünüm alanlarını doldurur; eylem düğmeleri erişilebilir kalırken içerikleri kaydırılır. Uzun menü etiketleri alt satıra sarılır, form çiftleri küçük pencerelerde dikey sıralanır ve ikincil hesap eylemleri kapatıldığında klavye odağını tetikleyicisine geri döndürür. Bir işlemi gözden geçirmek için onay iletişim kutusunu açın; yalnızca bir menü veya form açmak işlemi yürütmez.

Çalışma alanı seçimi; satır eylemleri, Select denetimleri ve bağlam menüleriyle aynı MUI menüsünü ve Prism aralığını kullanır. Menü grupları simetrik ayırıcı aralığına sahiptir ve menü görünüm alanı içinde tek bir klavye bölgesi olarak kaydırılır. Ok tuşları öğeler arasında gezinir; Home/End tuşları uç noktalara ulaşır. **Add project**, mevcut kayıt formunu açar ve yalnızca `OmnitronProject.addProject` ile sunulur; formu açmak hiçbir şeyi kaydetmez.

Tüm Console testlerini `pnpm --dir apps/omnitron/webapp test` ile çalıştırın. Bu komut, gerçek topoloji düğümü bağlantı noktaları dahil olmak üzere paket paketiyle aynı takma adları kullanarak hem `test/webapp` hem de yan yana yerleştirilmiş `webapp/src` testlerini içerir.

Console, Prism'den paylaşılan `omnitronTheme` temasını `PrismProvider` bileşenine iletir. Tema açık ve koyu yüzeyleri, bileşen geometrisini ve etkileşim durumlarını sağlar.

## Otomasyon çalışma alanı {#automation-workspace}

Yöneticiler görev bağımlılıklarını düzenlemek, yürütme hedeflerini seçmek ve bir çalıştırmayı başlatmadan önce kesin bir tanımı gözden geçirmek için **Pipelines** bölümünü kullanır. Adımlarını ve çıktısını incelemek için kayıtlı bir çalıştırmayı açın. [Boru hattı yürütme ve kurtarma](./automation.md)

**Flows** kaynakları, kararları ve çıktıları birbirine bağlar. Bir yönetici, seçili çalışma alanında grafiği etkinleştirmeden önce örnek bir olayı test edebilir ve önerilen etkiyi inceleyebilir. [Olay akışı oluşturma](./flows.md)

**Agent Studio**, bir operatörü yerel abonelik bağlayıcıları aracılığıyla bir ekibe bağlar. Sistem çalışma alanında bir görüşme, proje başlangıcı önerebilir. Proje çalışma alanında ise görüşme o projeye aittir ve tek bir yığınla sınırlandırılabilir. Operatör öneriyi inceler. Dosya oluşturma ve dağıtım, ilgili servislerin izinlerini ve inceleme sürecini kullanır. [Agent Studio'yu deneyin](./studio.md#try-agent-studio)

## İzleme yapılandırması {#watch-configuration}

İzlemeyi yeniden etkinleştirmek, kayıtlı bir projeden seçilen bir yapılandırma da dahil olmak üzere daemon'ın son kabul edilen önyükleme veya yeniden yükleme yapılandırmasını kullanır. Çağıranın çalışma dizininden ilgisiz bir yapılandırmayı yeniden keşfetmez. Kayıtlı uygulamalar için derleme izleyicileri, klasik dosya izleyicileriyle aynı izleme durumunda görünür.

Tanım okumaları, ilk derlemeler ve izleme yeniden derlemeleri; derleyici kaynak etiketlerini ve tanılamaları kaynak girişine göre çözümler. Denetleyici sürecinin çalışma dizinine bağlı değildirler. Çalışma alanı paket kaynağı da aynı çözümleme ilkesi altında derlenir; kurulu paketler çalışma zamanı bağımlılık kimliğini korur.


## Dosya çalışma alanı {#file-workspace}

[Dosyalar](./files.md); iki bağımsız, sekmeli düğüm konumu, sürüm denetimli metin düzenleme ve düğümler arası dayanıklı kopyalama sağlar. Prism sekmeleri ve tablo görünüm alanları Console kabuğunu paylaşır; CodeMirror yalnızca bir belge açıldığında yüklenir. Dar pencereler her iki paneli de bir A/B anahtarının arkasında tutar. Varsayılan dışa aktarma yolu `/`'dir ve yönetici yetkilendirmesi ile daemon işletim sistemi hesabı tarafından sınırlandırılır; düğüm yapılandırması kök dizinleri kısıtlayabilir, salt okunur yapabilir veya erişimi devre dışı bırakabilir. Bir dizin seçildiğinde, seçilen düğümlerde biçimleri yoklanan açık arşiv dosyası ve paketle-geri yükle modları sunulur. Aktarım ilerlemesi anlık görüntüleri, kodlamayı, ağ baytlarını, geri yüklemeyi ve tamamlanmamış yayımlamayı ayırt eder; temizleme hataları özel bir yeniden deneme eylemini korur.


## Paylaşılan API sözleşmeleri {#shared-api-contracts}

Console ve CLI, `@omnitron-dev/omnitron/dto/services` tarafından dışa aktarılan aktarım (wire) sözleşmelerini paylaşır. Yedekleme kapsamı, denetim sorguları, düğüm sağlığı, yayılım ilerlemesi ve sürüm derleme ilerlemesi ortak DTO katmanında bildirilir; daemon uygulamaları da aynı tanımları kullanır. Mevcut servis tipi dışa aktarmaları uyumluluk için kullanılabilir kalır. Console tip denetimi daemon, veritabanı veya servis uygulamalarını yüklemez ve bir derleyici grafiği regresyon testi bu sınırı zorunlu kılar.

## Console güncellemelerini yayınlama {#publishing-console-updates}

Kaynak kod deposundan çalıştırıldığında `pnpm --filter @omnitron/console build` komutu, yayınlamadan önce tür denetimini (typecheck) yapar ve derlemeyi geçici bir dizine alır. `omnitron webapp build` komutu da aynı yolu kullanır. Vite'ın, nginx'in sunduğu dizini boşaltmasına hiçbir zaman izin vermez.

Hash eklenmiş varlıklar (hashed assets), yeni HTML atomik olarak değiştirilmeden önce sisteme alınır ve bu sırada bağlı dizin yerinde kalır. Mevcut URL'lerin bayt içerikleri değişemez. Yayıncı en az üç nesli ve yedi günlük bir ek süreyi (grace period) saklar; temizleme işlemi yalnızca yayın defterinde kayıtlı olan ve baytları değişmemiş dosyaları kaldırır. İlgisiz dosyaları asla budamaz. Defter ve özel (exclusive) yazıcı kilidi, web kök dizininin dışında, `dist` dizininin yanında bulunur. Sonlandırılmış bir yayıncı, inceleme için PID değerini içeren bir kilit bırakır; kilidi kaldırmadan önce sürecin durduğundan emin olun.

Çalışma zamanı dondurucusu (runtime freezer), `webapp/dist/index.html` dosyası olmadan `webapp` dizini içeren bir paketi reddeder. Dondurma işleminden önce önceden derlenmiş eksiksiz Console'u dahil edin; bilerek başsız (headless) olarak hazırlanan bir paket ise `webapp` dizinini tamamen dışarıda bırakır. Eksik varlıkları eklemek için mühürlenmiş bir çalışma zamanını asla değiştirmeyin: eksiksiz bir yapıt (artifact) hazırlayın, doğrulayın, ardından [arka uç devri](./backend-handoff.md) iş akışı üzerinden etkinleştirin ve `omnitron webapp start` ile Console konteynerini uzlaştırın.

Yalnızca başarılı varlık yanıtları önbelleğe alınır: içerik hash'li URL'ler değişmezdir (immutable); hash'siz varlıklar bir saat sonra yeniden doğrulama gerektirir. Eksik parçalar (404) dahil olmak üzere başarısız yanıtlar `Cache-Control: no-store` kullanır. Bu, geçici olarak eksik bir dosyanın, kurtarma sonrasında tarayıcıyı başarısız bir rotada tutmasını önler. Eski sürümlerden bu tür hataları önbelleğe almış tarayıcılar için zorla yenileme (hard reload) gerekebilir.

Açık bir sekme, yüklü olduğu derlemeyi korur. Console, [Prism güncelleme izleyicisini](../frontend/prism/components.md#update-notices) kullanarak kendi derleme kimliğini `/console-version.json` içindeki sürümle karşılaştırır. İki farklı bildirim, farklı nedenlerle **Yeniden Yükle** seçeneğini sunar:

- **Console güncellemesi mevcut.** Sunucu farklı bir derleme kimliği bildirdi.
- **Bu sayfa yüklenemedi.** Bir kaynak yüklenemedi. Yeni bir derlemenin mevcut olduğunu varsaymadan önce bağlantıyı kontrol edin.

Başarısız bir rota, açık düzenleyicileri ve terminalleri bağlı (mounted) durumda bırakır. **Yeniden Yükle** seçeneğini seçmeden önce taslağınızı kaydedin ve bekleyen işlemleri kontrol edin. Dosya düzenleyicinin kaydedilmemiş değişiklik koruması, açıkça yapılan yeniden yükleme işlemleri için de geçerlidir. Console sayfayı otomatik olarak yenilemez veya bir komutu tekrarlamaz.

Omni kaynak kök dizininden, bir adayı denetlemek, paketlemek ve damgalamak için yeni bir hedef dizinle `pnpm exec xec build-console --out-dir` komutunu kullanın. Gözden geçirilmiş bir çalışma kopyasından yayınlamak için aşağıdaki komutu çalıştırın. Bu komut yeniden derleme yapar ve söz konusu çalışma kopyasının `webapp/dist` dizinini günceller.

```bash
pnpm exec xec build-console
```

Kurtarma için önceki gözden geçirilmiş çalışma kopyasını, kilidi ve varlıkları saklayın. Yalnızca Console'u kapsayan bir güncelleme arka plan sürecini (daemon), uygulamaları veya deney çalışanlarını (workers) yeniden başlatmaz. Arka uç kodunun güncellenmesi ayrı bir [arka plan süreci bakım işlemi](./daemon.md#updating-a-source-runtime) olarak kalır.

Console; Prism tarafından kullanılan grafik motorunu çizgi/alan ve çubuk oluşturucular, göstergeler (legends), klavye etkileşimi, araç çubuğu, dışa aktarmalar ve ek açıklamalar ile yapılandırır. Diğer Prism tüketicileri kendi varsayılan motorlarını korur. Yeni bir grafik türü eklerken ek grafik içe aktarmalarını Console'un `src/charts.ts` dosyasına ekleyin. MUI/Emotion parçaları (chunks) kaynak başlatma sırasını korur; paketleme (chunking) kurallarını değiştirdikten sonra derlenen uygulamayı yalnızca paketleyicinin başarılı çıkış koduyla değil, bir tarayıcıda da test edin.

Yayıncı regresyon test paketi; kesintiye uğrayan HTML değişimini, mevcut açık sekme varlıklarını, değişmez URL çakışmalarını ve sınırlı saklama süresini kapsar. Bu paketi `pnpm --filter @omnitron-dev/omnitron test:console-publication` komutuyla çalıştırın.

### Düğüm tanılamasında geçmiş kapsamı {#historical-coverage-in-node-diagnostics}

Çoğaltma okuması (replication reading), sağlıklı bir güncel kuyruğu kalıcı alındılar (durable receipts) var olmadan önceki kapsamdan ayırır. Denetlenen her kaynak aralığı, kontrol edilen/beklenen satırlar, mevcut ve geri yüklenen kayıtlar, doğrulama zamanı, korunan hassasiyet ve erişilemeyen daha eski geçmiş bilgileri için **Alındılar öncesi geçmiş · kapsam ve boşluklar** bölümünü genişletin. Bu bölüm `omnitron node check` ile aynı kanıtları kullanır; bkz. [kurtarma prosedürü](./cluster.md#history-before-delivery-receipts).

Gözden geçirilmiş bir kurtarma işlemi bilinen bir boşluğu kapattığında, bu açılır bölüm açıklamasını, doğrulama zamanını ve ayrı kanıt kaynağını gösterir. Orijinal denetim erişilebilir kalır; çözümlenmemiş hiçbir uyarı, başarılı bir güncel kuyruk okuması ile temizlenmez.

### Canlı günlük takibi ve tam geçmiş {#live-log-tail-and-complete-history}

Uygulama kartı en fazla 200 günlük kaydı ile başlar. Bir imleç (cursor) ile canlı takip, iki saniyelik aralıklarla sorgulama yaparak sorgu başına en fazla 50 eşleşen olaydan oluşan sınırlı bir pencere getirir ve tarayıcıda en fazla 2.000 satır tutar. Dolan bir pencere açıkça işaretlenir: ani bir yük artışı (burst), canlı takibin gösterebileceğinden fazlasını üretebilir. Daha eski kaynak zaman damgalarına sahip geç gelen olaylar da dahil olmak üzere saklanan tüm veritabanı kayıtları için geçmiş zaman aralığını ve sayfalandırmayı kullanın. Yakalama/günlük (capture/journal) ve veritabanı onay göstergeleri, bu sınırlı görünümden bağımsız olarak kalıcı depolamayı açıklar. Sağlıklı bir veri alımı (ingestion) göstergesi, depolanan her satırın o anda ekranda olduğu anlamına gelmez.

### Sürümler ve güncel dağıtımlar {#releases-and-current-deployments}

Sürümler (Releases) ve yığın (stack) ayrıntılarındaki **Dağıtım durumu** görünümü, mevcut proje envanterini dağıtım geçmişiyle birleştirir. Her yığının gerçek çalışan/yapılandırılmış uygulama sayısını ve düğüm erişilebilirliğini gösterir. Kaydedilen son dağıtım ayrı olarak tarihlenir ve bağlanır. Denetleyicinin depolanmış yapıt (artifact) sayısı seçili proje filtresini kullanır. Bir yapıt oluşturmak bir yığını başlatmaz.

**Geçmiş: test** nötr bir geçmiş etiketidir. **Git: uzak dal yok**, yerel bir dağıtımı değil, derleme zamanındaki bir kaynak kontrol gözlemini tanımlar. Mevcut sürümlerini doğrulamayan (attest) süreçler **Mevcut sürüm bildirilmedi** ifadesini gösterir. Başarısız okumalar ve erişilemeyen düğümler bilinmeyen olarak kalır. Envanter yenilemeleri paylaşılan çalışma alanı deposunu (workspace store) yeniden kullanır; proje değiştirmek eski çalışma alanından gelen geç yanıtları atar.

Doğrulanmış başlatma alındıları, düğüm bazında kapsam ve eksik veya çelişen kanıtlar için somut nedenlerle birlikte dağıtım geçmişinden ayrı olarak görünür. **Kurulu dosyaları incele**, saklanan arşivlerle açık ve salt okunur bir karşılaştırma başlatır. Bu eylem ilerlemeyi gösterir ve zaman damgalı sonucunu başlatma kimliğinden ayrı tutar: değiştirilmiş kurulu dosyalar, belirsiz temel sürümler ve desteklenmeyen düğüm arka uçları doğrulanmış çalışan bir sürüm haline gelmez. Eşleşen giriş noktaları, tam kurulum bütünlüğü olarak değil, kısmi denetimler olarak etiketlenir.

`omnitron release status <project>` aynı okuma modelini kullanır; aynı isteğe bağlı disk karşılaştırması için `--inspect-installed` seçeneğini ekleyin. Kanıt sınırları, JSON çıktısı ve çıkış kodları için [Sürümler ve doğrulama](./releases.md#understand-what-is-built-and-what-is-running) bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [CLI](./cli.md) — terminalden aynı operatör arayüzü
- [Hizmetler referansı](./services-reference.md) — web uygulamasının tükettiği her RPC
- [Mimari](./architecture.md) — web uygulamasının konumlandığı yer
- [Prism](../frontend/prism/index.md) — web uygulamasının kullandığı `@omnitron-dev/prism/netron` RPC istemcisini ve seçili UI bileşenlerini sağlar (UI'ın büyük bölümü MUI'dır)
- [netron-browser](../frontend/netron/browser.md) — Prism'in netron istemcisinin üzerine inşa edildiği temel tarayıcı RPC aktarım katmanı
