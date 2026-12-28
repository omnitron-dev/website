---
sidebar_position: 11
id: "tr/omnitron/console"
slug: "/tr/docs/omnitron/console"
title: "Web konsolu"
description: "Doğru uygulamayı bulun, hazırlık durumunu ve metrikleri birlikte okuyun ve bir Console görünümünü salt okunur bir CLI denetimiyle karşılaştırın."
locale: "tr"
canonicalId: "omnitron/console"
canonicalSha256: "9387b667b80ddd36"
---

# Web konsolu {#web-console}

Console iki farklı soruyu yanıtlamanıza yardımcı olur. **Süreç çevrimiçi mi?**
Örnek (instance) ve nesil (generation) değerlerini kontrol edin. **Trafiğe hizmet verebilir mi?** Uygulamanın
hazırlık (readiness) denetimlerini ve en son gözlemlerini inceleyin.

Yönettiğiniz bir kurulumda ilk olarak `omnitron webapp status` komutunu çalıştırın.
Console çalışıyorken, bu rapordaki URL'yi açın ve oturum açın. `omnitron webapp open`
kısayolu da Console durdurulmuşsa geçici bir Console başlatabilir.
Salt okunur bir denetim için status komutunu kullanın.

Bu kılavuz [0.4.41 Console](https://github.com/omnitron-dev/omni/tree/v0.4.41/apps/omnitron/webapp) sürümünü temel alır.
CLI ile aynı Netron RPC servislerini kullanır. Seçili çalışma alanı (workspace)
ve izinleriniz hangi veri ve eylemlerin kullanılabilir olduğunu belirler.

## Bir uyarıyı okuma {#read-a-warning}

Ekran görüntüleri Console'un bir önizleme derlemesinden alınan örnek verileri kullanır.
Yığını (stack), hazırlık durumunu ve metrikleri karşılaştırın. Tam boyutta açmak için bir görsel seçin.

<ConsoleGuide hydrate="visible" locale="tr" />

1. **Sample → staging → Overview** içinde `search` için **Process** ve **Health**
   durumlarını karşılaştırın. Yedi uygulamanın tümü çevrimiçidir. Biri uyarı bildirir.
2. **search → Overview** görünümünü açın. Beş denetimden dördü başarılıdır. İndeks kuyruğu
   bekleyen 42 belge bildirir; kuyruktaki en eski belge 35 saniye önce eklenmiştir.
3. **Metrics** sekmesini açın. Süreç başladığından beri üç istek 5xx döndürmüştür.
   Gecikme (latency) kutucuğu 60 saniyeyi kapsar ve grafikler beş dakikayı
   gösterir. Hataların zamanını yalnızca bu toplamdan çıkaramazsınız.
4. Uyarı civarındaki zaman aralığını incelemek için uygulama genel görünümünde **View logs**
   düğmesini kullanın. Yeniden başlatmayı düşünmeden önce kuyruğun boşalıp
   boşalmadığını kontrol edin. Tek başına sayı, indekslemenin duraksayıp
   duraksamadığını size söyleyemez.

Aynı yığının ikinci bir görünümü için `sample` projesi ve `staging` yığınıyla
[salt okunur komut oluşturucuyu](./cli.md#inspect-one-stack) kullanın.
İki addan biri mevcut hedefinizden farklıysa önce çalışma alanını değiştirin.

### Hangi başlatmayı okuyorum? {#which-launch}

Yerel uygulama kartında, denetleyici tutamacı (controller handle) ve süreç kimliğinin (process ID)
yanında **Runtime → Generation** değerini okuyun. Bir uygulama yeniden başlatma sonrasında
adını koruyabilir. Bir sonuca varmadan önce bu üç paneli kontrol edin.

| Panel | Okunan verinin kapsamı | Sonraki adım |
| --- | --- | --- |
| **Overview** | Süreç durumu ve hazırlık durumu ayrıdır. Farklı bir nesle ait bir rapor bu başlatmayı doğrulayamaz. | Önce uyarıları ve hataları okuyun. Raporun süresi dolduysa veya yenileme başarısız olduysa, önceki sonuçlara güvenmeden önce zaman damgasını kontrol edin. |
| **Logs** | Günlük akışı (tail) yerel uygulama tutamacını izler. Başlatmalar arasında süreklilik gösterebilir. | Zamanları başlatma zamanıyla karşılaştırın. Kararlı bir pencere okumak için **Pause** düğmesini, tek seferlik veri çekmek için **Refresh logs** düğmesini kullanın. |
| **Metrics** | Toplam değerler yerel tutamaca aittir. CPU ve bellek geçmişi ayrı bir izin gerektirir. | En son, ortalama ve tepe değerler için **History** ve ardından **Data** sekmesini seçin. Tire işareti mevcut örnek olmadığını, sıfır ise ölçülmüş bir sıfır değerini ifade eder. |

**View logs**, odağı Logs sekmesine taşır. Uygulama URL'sini `?tab=logs` veya
`?tab=metrics` ile yer imlerinize ekleyin. Arama metni URL'nin dışında tutulur.
Panel değiştirmek önceki panelin arka plan okumalarını durdurur.

## Çalışma alanı ve yığın kapsamı {#workspace-and-stack-scope}

**Omnitron**, denetleyiciyi ve yerel süreçlerini gösterir. **Projects** kayıt defterini (registry) açar. Yığınları, uygulamaları ve dağıtımlarıyla (deployments) çalışmak için bir proje seçin. **Logs** ve **Topology** gibi sayfalar her iki çalışma alanında da kullanılabilir ve ilgili envanteri gösterir.

Örneğin, `reports` ve `billing` projelerinin ikisinin de `dev` yığınında `api` adlı bir uygulama çalıştırdığını varsayalım. Sistem **Overview** görünümünden `reports/dev/api` satırını açın. Hedef adres `/projects/reports/apps/dev/api` olur. Üst bilgi projeyi tanımlar ve kenar çubuğunda **Applications** etkindir. Envanter erişimiyle, üst içerik haritası (breadcrumb) uygulama listesini açar. Paylaşılan bir bağlantı, yeni bir sekme ve sayfa yenileme işlemlerinin tümü aynı uygulamayı tanımlar. Tarayıcıda Geri düğmesi geldiğiniz çalışma alanına döner.

Bir projenin tam envanteri için **All stacks** seçeneğini seçin. Listeleri daraltmak için bir yığın seçin; örneğin `/projects/reports/apps?stack=dev`. Yığın ayrıntılarının `/projects/reports/stacks/dev` gibi kendi adresi vardır. Bir sürüm (release) kendi derleme projesine aittir ve birkaç yığından gözlemlere sahip olabilir. Bir yığın seçmek bu gözlemleri daraltır ve ilk dağıtım hedefini belirler.

Çalışma alanı rozeti projenin yığınlarını sayar. Alt bilgi mevcut kapsamı özetler. Dar ekranlarda üst bilgi yalnızca yığın adını gösterir. Uzun bir adı tam olarak okumak için seçiciyi açın.

## Tutarlı eylem yerleşimi {#consistent-action-placement}

Yatay kart ve satır denetimleri, kaldırma eylemini baş tarafa koyar ve sıradan
komutlardan önce fazladan boşluk bırakır. Kart alt bilgileri bu sıradan komutları
son tarafta bir arada tutar ve gruplar dar ekranlarda alt satıra kayar. Yalnızca simgeden
oluşan denetimler, yardımcı teknolojiler için eylemlerini ve kaynaklarını tanımlar.

Taşma menüleri ortak `RowActions` bileşenini kullanır: önce sıradan komutlar,
ardından bir ayırıcının arkasında yıkıcı komutlar yer alır. Klavye gezinmesi bu sırayı
izler ve Escape tetikleyicisine geri döner. Onay iletişim kutuları, açık yıkıcı
onaydan önce Cancel düğmesini tutar. Denetimlerin yeniden sıralanması rol denetimlerini,
sahiplik kısıtlamalarını, devre dışı durumları veya onay adımlarını asla kaldırmaz.

## Tek klavye modeli {#one-keyboard-model}

Console üç odak düzeyi kullanır: **Console → çalışma alanı bölgesi → denetim**.
Görünür odak halkası etkin denetimi işaretler; dosya seçimi imleçten
bağımsızdır. Komut paleti kenar çubuğuyla aynı yetkilendirilmiş gezinmeyi kullanır.
Klavye komutları mevcut eylemleri çağırır ve izin denetimlerini,
onay iletişim kutularını ve devre dışı durumları korur.

| Kapsam | Tuşlar | Eylem |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Kullanılabilir bir sayfa veya komut bul |
| Console | Ctrl/Cmd+/ | Klavye kılavuzunu aç |
| Bölgeler | F6 / Shift+F6 | Gezinme, araçlar, tablolar ve çalışma alanları arasında ileri / geri git |
| Mevcut görünüm | `/`, R | Kullanılabilir aramaya odaklan; mevcut görünümü yenile |
| Denetimler | Tab / Shift+Tab | Denetimler arasında geçiş yap; ok tuşları sekmeleri ve menüleri yönetir |
| Tablolar | Up/Down, Home/End, Page Up/Down | Satırlara göz at; Enter açar, Space seçer, Escape görünüm alanına döner |
| Dosya listesi | Tab / Shift+Tab | Bir panele dosya listesinden gir; dar ekranlar dahil A/B arasında geçiş yap |
| Dosyalar | Escape | Dosya listesi ile denetimleri arasında geçiş yap |
| Dosya listesi | Shift+Up/Down, Space, Ctrl/Cmd+A | Seçimi genişlet, dosyayı seç/bırak, yüklenen girdileri seç |
| Dosyalar | Enter, Left/Right, Alt+Left/Right | Aç, üst/seçili dizine git, dizin geçmişi |
| Dosyalar | Ctrl/Cmd+L | Mevcut yolu düzenle |
| Dosyalar | F2, F4, F5, Delete | Yeniden adlandır, aç/düzenle, diğer panele kopyala, çöp kutusuna taşı |
| Logs | Home | Görüntülenen en son günlüklere atla |
| Topology | 0, 1 | Grafiği sığdır, okunabilir ölçeği geri yükle |

Kenar çubuğundan Tab ile, F6 ile veya programatik odakla bir dosya paneline girildiğinde,
tıpkı işaretçiyle bir satır seçmek gibi doğrudan dosya listesine odaklanılır. Ardından Tab
A/B panelleri arasında geçiş yapar. Escape, olağan Tab gezinmesinin kullanılabildiği panel
araçlarına girer; Escape tekrar listeye döner. Bir girdi alanına veya seçiciye tıklamak,
doğal davranışını bilinçli olarak korur. F6, iç içe içerik haritaları hariç çalışma alanı
bölgeleri arasında geçiş yapar. Ayrıca SSH girdisinden çıkar; bir düzenleyici iletişim
kutusunda ise asla arka plan denetimlerine değil, yalnızca o iletişim kutusunun sekmeleri,
araçları ve belgesi arasında döner. Diğer kısayolları ve metin girdileri o yüzeyde kalır;
Console yazılan komutları, birleştirilen metni (IME) veya işlenmiş tuş olaylarını kesmez.
İletişim kutuları arka plan komutlarını askıya alır. Korunan, gizli bir Files veya SSH
çalışma alanı başka bir sayfa için kısayol çalıştıramaz.

Komut paleti Prism `CommandPalette` bileşenini kullanır; ortak tablo ve arama davranışı
Prism `TableViewport` ve `SearchInput` bileşenlerinden gelir. Yeni Console bölümleri
bu temel bileşenleri ve anlamlı bölgeler için `data-keyboard-region` niteliğini kullanmalıdır.
Mevcut arama/yenileme düğmeleri `data-console-command` niteliğini sunabilir; özelleşmiş
çalışma alanları bağlam eylemlerini `useConsoleActions` ile kaydeder ve bunlar yalnızca
görünürken etkinleştirilir. Başka bir genel keydown dinleyicisi eklemekten kaçının.
Her komutun geri çağırma işlevini (callback) işaretçi denetimiyle paylaşın ve izinleri
RPC sınırında yeniden denetleyin.

## Topolojide bağımlılık kanıtları {#dependency-evidence-in-topology}

Topoloji, ölçülen süreç/konteyner durumunu yapılandırılmış ilişkilerle birleştirir.
`OmnitronProject.getTopology`, başlatma oluşturucuyla aynı uygulama tanımlarını,
altyapı çözümleyicisini, ortam önceliğini ve yığın kasa (vault) başvurularını kullanır.
Salt okunur tanılamalar yakalanmış önyükleme (bootstrap) üst verilerini ve yapılandırma
dosyalarını kullanır; hiçbir zaman uygulama önyüklemelerini içe aktarmaz veya uygulama
kaynak kodunu derlemez. Üst veriler arka uç aktarımları boyunca korunur. Yakalanmış bir
bildirim olmadığında dosya/ortam bağımlılıkları yine de gösterilir ve kapsam eksik olarak
işaretlenir. `dependsOn` alanının yanı sıra veritabanı, Redis, S3 ve bildirilen servis
uç noktalarını çıkarır. Ayrı bir grafik yapılandırması gerekmez. Paylaşılan servisler
her tüketiciden bağlantılar alır; harici uç noktalar, bağımsız bir çalışma zamanı kanıtı
olana kadar **configured / unknown** durumunda ayrı düğümler olarak yer alır.
Yerel bir geri döngü (loopback) uç noktası, servisi ve yayımlanan bağlantı noktası tam
olarak tek bir sağlayıcıyı tanımladığında aynı daemon üzerindeki başka bir projede
bulunan paylaşılan bir konteynerle eşleşebilir. Uzak geri döngü adresleri kendi fiziksel
düğümlerinde kalır; belirsiz eşleşmeler yapılandırılmış uç noktalar olarak kalır. Sistem
görünümü uygulamaya özgü kapsam uyarılarını görüntülediği uygulamalarla sınırlandırırken,
proje görünümleri kendi yığın kapsamlarını korur.

Sağlayıcıları, tüketicileri ve her ilişkiyi kuran yapılandırma anahtarlarını incelemek için
bir düğüm seçin ve **Connections** sekmesini açın. Oklar tüketiciden sağlayıcıya doğru
uzanır; sahiplik bağlantıları **Provisioned for** yazar. Kesikli bağımlılık bağlantıları
ölçülen trafiği değil yapılandırmayı tanımlar. Kullanıcı bilgileri (userinfo), URL yolları,
sorgu parametreleri, karma değerler (hash) ve kimlik bilgileri bu topoloji yanıtına asla girmez.
Eksik tanımlar veya kullanılamayan arka uç desteği, tam görünür boş bir grafik yerine
eksik veri mesajı üretir.

Sistem çalışma alanı bu daemon'ın uygulamalarını ve konteynerlerini projeler genelindeki uzak
yığın gözlemleriyle birleştirir; bir proje çalışma alanı bu envanteri daraltır. Bu bir paket
izleme (packet trace) değildir: yalnızca uygulama kodu içinde oluşturulan keyfi bağlantılar
çıkarılmaz ve mevcut yapılandırma henüz yeniden başlatılmamış bir süreçten farklı olabilir.
Yeşil bir konteyner her tüketicinin ona olan bağlantısını değil, kendi bildirdiği sağlığı doğrular.

CLI da aynı kanıtları döndürür:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Tüketici/sağlayıcı şeritleri bağlantılar için boşluk bırakır ve dar ekranlarda tek sütuna
dönüşür. Bir düğüm seçmek bağlantılarını vurgular; denetçi ayrıca metinsel bir gösterim de
sunar. Kontrol düzlemi (control plane) boş bir uygulama projesi olarak değil, sistem çalışma
alanı olarak bir kez görünür. Paket kimliği, onu tesadüfen `omnitron` olarak adlandırılmış
bir kullanıcı uygulamasından ayırır.

## Teknoloji yığını {#tech-stack}

| Katman | Seçim |
| ----- | ------ |
| Çatı (Framework) | React 19 |
| Derleme | `@vitejs/plugin-react-swc` ile Vite 8 |
| Yönlendirme | `react-router-dom` 7 |
| Arayüz bileşenleri | `@mui/material` (Emotion), `@omnitron-dev/prism` paketinden seçili bileşenlerle |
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
  - `routes/` — yönlendirici (router) tanımı
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — Geç yüklenen Console bölümleri
  - `components/` — ortak arayüz yapı taşları
  - `hooks/` — özel React hook'ları
  - `netron/` — Netron istemcisi ve tipli daemon servis bağlamaları
  - `auth/` — oturum, etkin izinler ve sayfa erişimi
  - `stores/` — zustand durum depoları
  - `assets/` — simgeler
  - `utils/`
  - `stubs/` — Prism tarafından çekilen Node yerleşik modülleri için fs/path taslakları (stub)
:::

## Rota haritası {#route-map}

Kenar çubuğu ve komut paleti aynı hedefleri, izinleri ve beş görev grubunu (**Çalışma Alanı**, **Teslimat**, **Gözlemlenebilirlik**, **Altyapı** ve **Yönetim**) kullanır. Üst bilgi çubuğu, etiketli bir **Komutlar** tetikleyicisi (`Ctrl/Cmd+K`) ve kullanıcı adınız ile rolünüzü, açık tema seçeneklerini (**Açık**, **Koyu**, **Sistem temasını kullan**), **Klavye kısayolları** ve **Oturumu kapat** seçeneklerini gösteren bir **Hesap** menüsü sunar. Daemon, Console her okuma veya işlem çağrısı yaptığında ilgili yetkiyi denetler. Oturum açtıktan sonra bir kaynağı çalışma alanı ve genel adıyla açabilirsiniz. Geçersiz veya yetkisiz adresler, reddedilen sorguları yeniden oynatmadan erişilebilen ilk açılış sayfasına doğrudan bağlantı içeren bir kullanılamıyor bildirimi gösterir; kayıtlı yer imleri ise gezinmeden önce izinleri ve mevcut yığınları (stack) doğrular.

| Nerede | Bölümler | Örnek URL'ler |
| --- | --- | --- |
| Sistem | Projeler, Düğümler, Yedeklemeler, SSH çalışma alanı, Dosyalar, İzler, Uyarılar, Erişim, Denetim, Sistem, Ayarlar ve Sahip kurtarma | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proje | Uygulamalar ve Yığınlar | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Her ikisi | Genel Bakış, Agent Studio, Akışlar, Sürümler, Dağıtımlar, İşlem Hatları, Günlükler, Metrikler, Topoloji, Konteynerler ve Pano Oluşturucu | `/` ve `/projects/reports`, `/flows` ve `/projects/reports/flows`, `/metrics` ve `/projects/reports/metrics?stack=dev` |

Yerel bir proje uygulaması, kendi projesinin **Uygulamalar** bölümünde açılır. Uzak bir dağıtım, kendisini bildiren yığını açar. Bağımsız bir süreç denetleyiciye (controller) aittir ve sistem **Genel Bakış** ekranından incelenebilir. Bir hesabın bir süreci inceleme izni ile onu başlatma veya durdurma izni ayrı ayrı denetlenir.

## Sayfa sayfa {#page-by-page}

### Genel Bakış {#dashboard}

Uzak bir düğümde (node) gözlemlenenler de dahil olmak üzere uygulamalarını görmek için bir proje ve yığın seçin. Sistem çalışma alanında envanter, bu daemon'ın süreçlerini kapsar. Özet bölümü çevrimiçi uygulamaları ve çalışan yığınları sayar; seçim için bildirilen CPU ve yerleşik bellek (resident memory) değerlerini toplar.

**Süreç** ve **Sağlık** sütunlarını birlikte değerlendirin. Bir uygulama çevrimiçiyken sağlık yoklaması (health probe) başarısız oluyor olabilir. **Sağlık bilinmiyor**, denetleyicinin herhangi bir gözleme sahip olmadığı anlamına gelir. Doğrulanmış arızalar ve performansı düşmüş uygulamalar en üstte listelenir. Tabloyu daraltmak için uygulama arama alanını (**Uygulamaları filtrele**, Escape tuşu odağı koruyarak aramayı temizler) **İlgilenilmesi gerekiyor** filtresiyle birlikte kullanın. Durdurulmuş uygulamalar yer tutucu sıfır CPU, bellek, çalışma süresi ve yeniden başlatma sayılarını gizler; **Kaynak dağılımı** yalnızca çevrimiçi uygulamaları kapsar. URL projede artık mevcut olmayan bir yığını seçerse, Genel Bakış **Tüm yığınları görüntüle** bağlantısını içeren bir uyarı gösterir. **Metrikler** sayfasına sistem çalışma alanından da doğrudan bağlantı verilir. Uygun erişim yetkisiyle, yerel bir ad doğrudan o uygulamayı, uzak bir ad ise onu bildiren yığını açar.

Seçimdeki en yüksek altı CPU veya bellek ölçümünü karşılaştırmak için **Kaynak dağılımı** bölümünü genişletin. Console 0.4.13 sürümünden itibaren başlık ve açılır ok simgesi tek bir geçiş denetimini paylaşır. Klavye kullanıcıları Tab tuşuyla bu denetime odaklanabilir ve Enter veya Space tuşuyla açıp kapatabilir. Ölçek, en büyük ölçüm değerini takip eder. Birden fazla çekirdek kullanımda olduğunda CPU kullanımı %100'ü aşabilir. Başarısız bir yenileme, kaynağı belirtir ve erişilebilen son ölçümleri korur. İlk başarılı envanter okumasından önce Console hatayı gösterir ve **Yeniden dene** seçeneğini sunar. Gizli bir sekmede periyodik yoklama (polling) duraklatılır.

### Uygulama listesi ve detayı {#apps-list--detail}

Bir projede **Uygulamalar** bölümünü açın. Her satır bir dağıtımı ve ilgili yığını, süreç durumunu, gözlemlenen sağlığı, örnek (instance) sayısını, PID değerini, çalışma süresini, CPU ve bellek kullanımını gösterir. Uygulama veya yığın adına göre arama yapın ya da süreç durumuna göre filtreleyin. Bu filtrelerin temizlenmesi, seçili yığın içindeki envanteri geri yükler.

Yerel bir uygulama için **Genel Bakış** sekmesi süreç ölçümlerini, bildirilen süreç havuzlarını (process pool) ve sağlık denetimlerini gösterir. **Günlükler**, seçili çalışma zamanı (runtime) için doğrudan açılır ve günlük kayıtları ile seviye filtrelerini gösterir; geri döndüğünüzde önceki liste filtrelerinizi korur. **Metrikler** açıldığında geçmiş verileri yükler. İlgili izinlere sahip operatörler durdurulmuş bir uygulamayı başlatabilir, çalışan bir uygulamayı yeniden başlatabilir veya durdurabilir ya da gözlemleri yenileyebilir. Her satır, tam nitelikli uygulama tanıtıcısını (handle) doğrular ve tanıtıcı başına eşzamanlı bir işlem kilidi (in-flight lock) tutar; böylece tek bir süreç üzerindeki eşzamanlı tıklamalar komutların yinelenmesine yol açmazken diğer satırlar yanıt vermeye devam eder ve hatalar yalnızca ilgili proje, yığın ve tanıtıcıyla sınırlı kalır. Bir komut zaman aşımına uğrarsa veya RPC onayını (acknowledgement) kaybederse Console, başarısızlığı kesin bir sonuç olarak bildirmek yerine yeniden denemeden önce sürecin kontrol edilmesini önerir ve envanteri yeniler. Uzak yaşam döngüsü eylemleri hedef yığına aittir.

### Yığınlar {#stacks}

**Yığınlar**, mevcut kapsam için çalışma zamanı durumunu, çevrimiçi ve yapılandırılmış uygulamaları ve düğüm sayısını içeren kartları gösterir.

Çalışma zamanını incelemek için bir yığını açın. Özet alanı hazırlık durumunu, kapsamı (uygulama envanteri kısmi olduğunda `X/Y nodes observed` bilgisi dahil), çoğaltma (replication) sağlığını (bir düğüm güncel bir kuyruğa sahip olsa bile önem derecesi veya son hata bildirdiğinde `Check replication on N node(s)` uyarısı ile işaretleyerek) ve gözlemlenen tüm arıza veya koruma sorunlarını (`Not ready`) gösterir. **Çalışma Zamanı** sekmesi uygulamaları ve altyapıyı, talep edilene kadar PID, çalışma süresi ve tek örnek sütunlarını daraltılmış halde tutan **Süreç ayrıntıları** geçişiyle birlikte listeler. **Sürümler ve geçmiş**, açıldığında başlatma kanıtlarını ve kaydedilen sonuçları tembel yükleme (lazy loading) ile getirir ve sürüm durumunu yalnızca etkinken yoklar. **Yapılandırma**, bildirimi ve altyapı ilkesini gösterir. Değişiklik iznine sahip bir operatör için bu sekme **Yapılandırma ve eylemler** adını alır. Başlatma, dağıtım ve durdurma işlemleri normal inceleme ve yetkilendirme yollarını kullanır.

Onaylanmış imzalı bir durdurma kaydına sahip yığın, operatörlere **Yüklü uygulamaları sürdür** seçeneğini sunar. Ayrıntı sayfası her hedefin alındısını (receipt), onaylanan uygulamaları ve başarısızlık nedenini gösterir. Kısmi bir kurtarma veya eski biçimli bir alındının ardından **Yeni durdurmayı incele…** seçeneği, yeni bir inceleme için envanteri açar. Bkz. [Yüklü uygulamaları sürdür](./projects.md#resume-installed-applications).

Bir yığın kartında veya ayrıntı sayfasında bulunan **Tanıla**, isteğe bağlı bir hazırlık raporu açar. Başlatma işleminden ayrıdır: hiçbir zaman servis sağlamaz, uygulama başlatmaz, konteyner sağlık komutları çalıştırmaz veya veritabanı geçişleri (migration) uygulamaz. İlerleme göstergesi anında görünür; sonuçlar gözlem zamanını, tekil nedenleri ve sonraki eylemleri taşır. **İlgilenilmesi gerekiyor** filtresi doğrulanmış kontrolleri gizler. Başarısız bir yenileme önceki raporu korur ve bayat (stale) olarak işaretler.

Rapor **Doğrulandı**, **Planlanan değişiklik**, **Engellendi** ve **Doğrulanmadı** durumlarını birbirinden ayırır. Mevcut olmayan bir PostgreSQL konteyneri planlanan bir oluşturma işlemi olabilir; başka bir yığına ait bir ad veya dolu bir port ise engelleyici bir durumdur. Eksik imajlar çekme (pull) gerektirir; eksik adlandırılmış birimler (named volume) boş olarak başlatılır. Eksik bağlama noktaları (bind mount) ise kullanılabilir boş bir yapılandırma dizini gibi ele alınmak yerine başlatmayı engeller.

Salt okunur tanılama, kayıtlı önyükleme (bootstrap) bildirimlerini ve geçerli statik uygulama yapılandırmasını kullanır. Eksik veya değişmiş bildirimler doğrulanmamış olarak kalır. Yöneticiler, güvenilir proje kodunu yalıtılmış süreçlerde açıkça içe aktaran **Bildirimleri yenile…** eylemini kullanabilir ve ardından tanılamayı tekrarlayabilir. Bu izin, raporu görüntüleme izninden bağımsızdır.

İlk sürüm uygulaması yerel Docker ön koşullarını denetler. Uzak yığınlar için yapılandırmayı ve yerleşimi doğrular ancak hedef ana bilgisayar (host) ön koşullarını açıkça doğrulanmamış bırakır; uzak bir düğüm için hiçbir zaman bu iş istasyonundaki Docker'ı kanıt olarak kullanmaz. Tamamlayıcı RPC ve ana bilgisayar servisi kanıtları için Düğümler tanılamasını ve `omnitron infra inspect project/stack` komutunu kullanın. Veritabanı kimlik bilgileri, şema, geçişler ve uygulamanın başarıyla başlatılması bu denetimin kapsamı dışındadır.

Yığın ve uygulama oranları sırasıyla **çalışan / yapılandırılmış** ve **çevrimiçi / yapılandırılmış dağıtımlar** anlamına gelir. Çalışan bir uzak yığına ve durdurulmuş bir yerel yığına sahip bir proje `1/2 stacks` gösterir ve her iki yığında da tanımlı altı uygulama varsa `6/12 apps` görünür. Yalnızca yerel yığını seçmek `0/1` ve `0/6` sonucunu verir. Alt bilgi (footer) ve pano, yığınları ve uygulamaları aynı envanter yanıtından okur; geç gelen yanıtlar başka bir çalışma alanının sayaçlarının üzerine yazılamaz. Başarısız gözlemler, sayılarını bayat işaretiyle birlikte korur. Çalışma alanı menüsü, gözlemlenmemiş durumu canlı gibi sunmak yerine etkin olmayan projeler için yapılandırılmış yığın toplamlarını gösterir.

Yerel bir yığının sürüm kartı, kalıcı seçimini **Sonraki başlatma için sürüm** olarak etiketler. Bir sürümü kontrol etmek için **Sürümü dağıt…** seçeneğini açın. **Sürümü hazırla**, bir bakım penceresinden önce sürümün dosyalarını doğrular. Adayın bildirimleri eksik veya bayat ise, bir yönetici o sürüm ve yığın için **Bildirimleri güncelle…** seçeneğini kullanabilir. İletişim kutusu, yakalama işleminden sonra kabul (admission) koşullarını yeniden denetler. Mevcut süreçlerin durdurulması gerektiğinde **Yığını incele** hedefi açar. Onaylanmış bir durdurmanın ardından **Dağıt** seçili kodu başlatır. **Çalışma ağacını kullan…** seçeneği, kaynak koddan başlatmaya izin veren durdurulmuş yerel yığınlarda görünür. Yığını kayıtlı dizininden başlatır ve gelecekteki yeniden başlatmalar için seçimi değiştirir.

**Durdurmayı incele…** ekranında yalnızca uygulamaları durdurmak için **Altyapıyı koru** seçeneğini etkinleştirin. Onay düğmesi **Uygulamaları durdur** haline gelir ve envanter, korunan kaynakları **Korunan konteynerler** olarak etiketler. Seçenek kapalıyken, **Yığını durdur**, uygulamalar çıkış yaptıktan sonra listelenen **Kaldırılacak konteynerler** öğelerini kaldırır. Mod değiştirmek önceki incelemeyi geçersiz kılar ve yeni bir özet (digest) alır; yedek inceleme yüklenirken, eksik kaldığında veya denetleyici tarafından desteklenmediğinde onaylama devre dışı kalır. İzleyici (viewer) rolündeki bir kullanıcı aynı envanteri inceleyebilir ancak her iki durdurma işlemini de yürütemez. Korunan konteynerler, uygulama durumu **Durduruldu** olduğunda bile çalışma zamanı tanılamasında görünür kalır. Her iki mod da seçili sürümü temizlemez ve açık bir başlatma işlemi yapılana kadar otomatik uygulama sürdürmeyi devre dışı bırakır.

Seçilen kimlik (ID), başlatma niyetini ifade eder. Güncel uygulama sağlığı ve yürütme sahibinden (owner) gelen sürüm kanıtları ise fiili çalışmayı tanımlar. Tek başına bir aktarım kaydı veya seçilen bir kimlik, çalışan her sürecin o sürümü yüklediğini kanıtlayamaz. CLI ve veri kurtarma sınırları için bkz. [Yerel bir yığını sabitle](./releases.md#pin-a-local-stack).

### Günlükler {#logs}

Genel görüntüleyici yerel ve çoğaltılmış uygulama günlüklerini içerir. Tam bir uygulama tanıtıcısı ve isteğe bağlı olarak kayıtlı bir uzak düğüm seçin. Varsayılan olarak daemon günlüğü gösterilmeye devam eder; **Tüm Uygulamalar** seçildiğinde bu uygulama filtresi kaldırılır.

**Düğümler → Tanılama → Bu düğümde çalışıyor → Günlükler** yolu hem uygulamayı hem de kayıt defteri düğümünü `/logs?app=…&node=…` adresine taşır. Bu özellik, üretim projesi yerel makinede kayıtlı olmayan uygulamalar için de çalışır. Aynı tanılama ekranı, her uygulamanın sağlık kararını ve tekil kontrollerini süreç durumundan ayrı olarak gösterir: çevrimiçi bir süreç yine de sağlıksız bir posta kuyruğuna sahip olabilir.

Tanılama; RPC aktarımını, kimlik doğrulamayı, sinyal (heartbeat) tazeliğini ve yeniden deneme zamanlamasını, çoğaltma birikiminden ve onaylardan ayrı olarak raporlar. Okuma hataları, boş bir kuyruk veya incelenmemiş bir düğüm gibi görünmek yerine kendi nedenini korur. Geçmişe yönelik onarımlar doğrulanan ve geri yüklenen sayıları ayrı gösterir; okunamayan bir mutabakat günlüğü uyarı olarak kalır. Aynı yorumlama `omnitron node check <id>` komutuyla da kullanılabilir; bkz. [operasyonel tanılama](./diagnostics.md#rpc-connection-and-replication).

Tanılama, çoğaltma kanalını isteğe bağlı telemetri aktarıcısından (relay) ayırır. Güncellenmiş her düğüm kendi aktarıcı gözlemini dışa aktarır: bir denetleyici yerel bir veritabanı toplayıcısı raporlayabilir; bir çalışan (worker) açıkça **uygulanamaz** bildirir ve kalıcı çoğaltmaya işaret eder. Daha eski bir arka uçtaki eksik uç nokta, tıpkı kimlik doğrulama ve bağlantı hataları gibi **kullanılamıyor** olarak kalır. CLI ve Console aynı sözleşmeyi yorumlar; yokluk hiçbir zaman uydurulmuş bir sağlıklı veya sıfır kayıplı okuma değerine dönüşmez.

Canlı mod `OmnitronLogs.streamLogs` çağrısını yoklar; zaman aralıkları ve eski sayfalar `queryLogs` kullanır. Her ikisi de aynı düğüm, uygulama, düzey ve etiket filtrelerini uygular. Geçmiş sayfalama hem `from` hem de `to` sınırlarını dondurur ve her sayfada sınır satırını yeniden okur; imlecin altındaki geçmiş kayarsa Console, kayıtları atlamak veya çoğaltmak yerine sizden yenilemenizi ister. Filtreleri temizlemek seçili proje ve yığın URL parametrelerini korur. Uygulama, düğüm ve ileti araması görünür kalır. **Filtreler** bölümü etiketleri, düzeyleri, zaman aralıklarını ve kopyalanabilir CLI komutunu genişletir; sayacı daraltılmış haldeyken bile etkin gelişmiş filtre gruplarını gösterir. Bu paneli daraltmak sorguyu sıfırlamaz. İletiler dar ekranlarda ayrı bir satır kaplar ve yapılandırılmış üstveri içermeyen kayıtlar dahil Enter, Boşluk veya işaretçi ile genişletilir. Metin ve önem derecesi renkleri etkin açık veya koyu temayı izler.
Arama, depolanan kayıtlardaki birebir ileti metnini eşleştirir. Düzey filtresi hem canlı hem de geçmiş görünümlerinde seçilen her düzeyi tam olarak eşleştirir. Kaynağı tanınabilir bir önem derecesi sağlamamış iletileri bulmak için `unknown` seçeneğini seçin. Uzak bir düğümde aynı seçim için `omnitron logs <app> --node <node> --level unknown` komutunu kullanın. `--level warn` gibi dereceli bir CLI filtresi daha yüksek önem derecelerini de içerir. Kaynak düğümünü ve yapılandırılmış üstverisini incelemek için bir satırı genişletin ve bir `traceId` bulunduğunda günlük filtrelerinizi kaybetmeden doğrudan **İzler** bölümündeki o dağıtık ize atlayın.

Kopyalama denetimi, seçili uygulama/düğüm kapsamı için `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` komutunu sağlar. Arama, düzey ve zaman filtreleri bu temel komuta dahil değildir; CLI `--grep` seçeneği bir düzenli ifadedir.

### Metrikler {#metrics}

**Metrikler**, CPU ve yerleşik bellek için 5 dakikalık, 15 dakikalık ve 1 saatlik pencerelerle Prism grafiklerini kullanır. Dilimler sırasıyla 10 saniyelik, 30 saniyelik ve 1 dakikalık ortalamalardır. Zaman etiketleri tarayıcının yerel saat dilimini; bayt değerleri ise ikili birimleri (KiB, MiB, GiB) kullanır. CPU %100 ile sınırlandırılmaz.

Sistem çalışma alanında kartlar denetleyicinin süreçlerini özetler. Bir projede ise **Uygulamalar** ile aynı envanteri kullanarak seçili yığınlardaki uygulamaları sayar. Geçmişler metrik, uygulama ve raporlayan düğüm kimliğini korur. Uzak yığın takma adları yığın dağıtımlarından ve düğüm kayıt defterinden çözümlenir; başka bir makinedeki eşleşen bir uygulama adı buna dahil edilmez. Varsayılan olarak uygulama toplamları gösterilir; alt süreç satırları isteğe bağlıdır ve üst toplamlara eklenmemelidir.

- Bir seri etiketini gizlemek/göstermek için işaretçi veya klavyeyle seçin ve etiketlenmiş CPU ile bellek kaynaklarını doğrudan karşılaştırın (mobil görünüm alanlarındaki erişilebilir kompakt okumalar dahil).
- **Veri**, en son değer, ortalama, tepe değeri, örnek sayısı ve son örnek zamanını içeren klavyeyle kaydırılabilir bir tablo açar. Ortalama ve tepe değeri, ham olay düzeyindeki uç değerleri değil döndürülen dilimleri tanımlar.
- Eksik dilimler çizgiyi keser. Boş bir pencere ile başarısız bir sorgu farklı durumlara sahiptir; başarısız yenilemeler önceki grafiği görünür bir uyarı ile korur.
- **Canlı**, 10 saniyelik yoklamayı denetler. El ile yenileme kullanılabilir olmaya devam eder. Kapsam veya pencere değiştirildiğinde, Canlı mod duraklatılmış olsa bile bu seçim bir kez yüklenir.
- Günlük alımı açıkça daemon genelindedir. İsteğe bağlı **Günlük deposu** paneli, seçili zaman penceresinden bağımsız olarak tüm projeler için kümülatif sayıları gösterir. Depo taraması yalnızca panel genişletilmişken ve otomatik olarak dakikada en fazla bir kez çalışır.

Her iki çalışma alanında da paneller oluşturmak için [Pano Oluşturucu](#dashboard-builder) aracını kullanın. CPU ve bellek grafikleri, projenin **Metrikler** sayfasıyla aynı saklanan gözlemleri kullanır.

### Topoloji {#topology}

**Çalışma Alanı** eylemi [hedef düzenleyiciyi](./topology.md) açar: sürümlü taslaklar, yerleşim doğrulaması, bağlantı kanıtları ve gözden geçirilmiş onay. Onaylanan hedefler dağıtım ve yeniden başlatma yapılandırmasından ayrıdır; çalışma zamanı geçişleri düzenleyici tarafından yürütülmez.

`/topology`, `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` ve `OmnitronInfra.listContainers` çağrılarından oluşturulan bir dağıtım diyagramıdır. Seçili yığının makinelerini, uygulamalarını, sağlanan hizmetlerini ve ağ geçidini gösterir. Kenarlar gözlemlenen ağ trafiğini değil, bildirilen hizmet sahipliğini/bağımlılıklarını temsil eder. Eksik bir okuma açıkça etiketlenir.

Grafik, her dağıtımı pencereye sığdırmak için küçültmek yerine okunabilir bir ölçekte (bir kart sığdığında %100) açılır. Kompakt Prism kartları bir ad, durum ve temel okumaları gösterir; süreç listeleri, imaj tanımlayıcıları ve tam yapılandırma denetçide kalır. Bağımlılık grafikleri, net bir yönlendirme oluğuna sahip tüketici/sağlayıcı şeritleri kullanır; dar ekranlarda tek sütuna dönüşür. Bağımlılık kanıtı olmayan grafikler kompakt bir ızgara kullanır. Bağlantılar denetçisi her bağlantının kanıtını açıklar.

Araç çubuğu düğüm arama, grafik ve liste görünümleri, yakınlaştırma, yerleşim kilidi, tam ekran ve yenileme seçeneklerini sunar. **Grafiği sığdır** her düğümü gösterir. Okunabilir bir ölçeğe dönmek için yüzde değerine tıklayın. Kaydırmak için tuvali sürükleyin, yakınlaştırmak için kıstırma hareketi yapın veya kaydırırken Ctrl/Command tuşunu basılı tutun. Tuval odaktayken ok tuşları kaydırır, `+` ve `-` yakınlaştırıp uzaklaştırır, `0` grafiği sığdırır ve `1` okunabilir görünümü geri yükler. Mini haritanın görünüm alanı çevresinde bir iç boşluğu vardır ve bir denetçi açıkken bile tuvalde yeterli alan olduğunda görünür.

Konumunu değiştirmek için bir kartı sürükleyin. Odaklanılmış bir kart ok tuşlarıyla hareket eder. Daha uzağa taşımak için Shift tuşunu basılı tutun. **Düğüm konumlarını kilitle**, yanlışlıkla yapılan hareketleri önler. Yerleşimler, seçili proje ve yığın için bu tarayıcıda yoklama ve yeniden yüklemeler boyunca kalıcı olur. **Düğümleri düzenle**, bu yerleşimleri temizler ve duyarlı düzeni geri yükler. Bir düğümü aramak veya seçmek onu okunabilir bir ölçekte görünüme getirir. Bir kartı taşımak yalnızca haritadaki konumunu değiştirir.

Bildirilen bağlantılar ayrı bağlantı noktaları kullanır ve araya giren kartların etrafından dolaşır. Paylaşılan bağımlılıklar ayrı hatlar kullanır. Aynı sütundaki kartlar arasındaki bağlantılar yanlarındaki boş alanı kullanır. Geniş tuvaller dağıtım gruplarını yan yana yerleştirir. Dar ekranlar tek sütun sunar. Doğrudan bağlantılarını vurgulamak için bir düğüm seçin veya bunları yalıtmak için **Bağlantılara odaklan** seçeneğini seçin. Kaydedilen kanıtlar için **Bağlantılar** sekmesini açın. Bir kart bir rotayı engellerse ilişkisi bu listede erişilebilir kalır.

Bir düğüm seçildiğinde, geniş pencerelerde grafiğin yanında bir denetçi, dar pencerelerde ise kalıcı bir alt sayfa açılır. Prism sekmeleri mevcut genel bakış, bağlantılar, yapılandırma, metrikler ve günlükleri sunar. Yerel uygulamalar için CPU/bellek geçmişi, çekmece açıldığında uydurulan örneklerden değil metrik hizmetinden gelir. Okumalar yoklama ile güncellenir; kapsam değiştirmek eski seçimi temizler. Bilinmeyen ana bilgisayar kapasitesi bir gösterge olarak işlenmez. Yerel yaşam döngüsü denetimleri Console izinlerini izler; uzak uygulamalar ise sahip oldukları yığın üzerinden yönetilmeye devam eder.

### Konteynerler {#containers}

Omnitron çalışma alanındaki `/containers`, denetim düzlemi ve atanmamış konteynerler dahil olmak üzere bu denetleyicinin Docker envanterini gösterir. Bir projede **Tüm yığınlar**, o projenin sahip olduğu yerel konteynerleri gösterir ve uzak yığınlarına bağlantı verir. Yerel bir yığın seçimi, tabloyu kayıtlı sahiplik etiketleriyle daraltır. **Yerel toplam** bu kapsamdaki satırları sayar.

Uzak veya küme yığını seçildiğinde, yığın ayrıntı sayfasıyla aynı gözlemlere sahip, düğüme göre gruplandırılmış salt okunur altyapı gösterilir. Kullanılabilir her satır, bildirilen bağlantı noktaları, yaşam döngüsü, sağlığı ve kurulumu ile birlikte hizmeti ve konteyneri gösterir. Bir düğüm boş bir envanter bildirebilir. Kullanılamayan bir envanter, kapsamını ve bildirilen herhangi bir nedeni gösterir. Çalışma zamanı durumu henüz gözlemlenmemiş bildirimleri incelemek için **Yapılandırılmış hizmetler** bölümünü genişletin.

Doğrudan giriş, eksik yığın konumlarını paylaşılan proje deposu üzerinden yükler. Bilinmeyen konumlar bir yükleme durumu gösterir; başarısız okumalar hatayı açıklar ve Yeniden Dene seçeneğini sunar. Sayfa, kullanılamayan yığın üstverisini hiçbir zaman uzak yığın bulunmadığının kanıtı olarak değerlendirmez. Durum çubuğu sürekli yenilemeyi yönetir ve eşzamanlı okuyucular tek bir isteği paylaşır.

Envanter gözlemlenen durumu, imajı, sağlığı, yayımlanan bağlantı noktalarını ve kapsamı gösterir. **Bildirilmedi** durumu sağlığı doğrulamaz. Günlükleri bir satırdan inceleyin. Başlatma, durdurma, kaldırma ve günlük yükleme işlemleri her değişikliği incelenen konteynerin tam Docker kimliğine (`expectedContainerId`) bağlar, etkilenen konteynerde ilerlemeyi gösterir ve eski bir tıklamanın yeniden oluşturulan bir konteyner üzerinde işlem yapamaması için eşzamanlı yinelenen eylemleri engeller. Bir yaşam döngüsü isteğinden sonra Console, başka bir eylemi etkinleştirmeden önce gözlemlenen envanteri yeniler. Zaman aşımı veya bağlantısı kesilmiş RPC, onayın alınamadığı anlamına gelir: işlem zaten tamamlanmış olabilir. Console bu belirsizliği gösterir ve değişikliği hiçbir zaman otomatik olarak yeniden yürütmez. Yenileme de başarısız olursa tablo, ayrı bir okuma hatasıyla birlikte son envanteri korur; yeniden denemeden önce geçerli durumu inceleyin. Diğer hatalar bildirilen nedenlerini korur. Yaşam döngüsü eylemleri yine de rollere ve sahipliğe uyar. **Salt okunur** göstergesi küme veya platform kısıtlamalarını açıklar; nedenini incelemek için üzerine odaklanın.

### Dağıtımlar {#deployments}

Projeler genelindeki aktarımları ve kaydedilen başlatmaları görmek için sistem çalışma alanında **Dağıtımlar** sayfasını açın. Tabloyu daraltmak için bir proje veya yığın seçin. Sahibi bilinen kayıtlı bir yığın, o projenin yığınına bağlantı verir. Geçerli durumunu incelemek için **Yığınlar**, bir derleme seçmek için **Sürümler** veya tam olay geçmişi için **Denetim** sayfasını açın.

Varsayılan tablo, kaydedildiğinde kaynağı, aktörü ve sürümü dahil olmak üzere yığın başına en son kaydedilen başlatmayı gösterir. Şu anda neyin çalıştığını kanıtlamaz. Ayrı eski uygulama tablosu, istenen sürüm etiketleri ve başarı durumları bir yapıt dağıtımı oluşturmamış daha eski kayıtları korur. Eski değişiklik yolu Console'un yanı sıra RPC'de de devre dışıdır; dağıtım yapmak veya önceki bir sürüme dönmek için sürüm/yığın iş akışını kullanın.

Aktarım gözlemleri, içe aktarılan yapılandırmalar dahil olmak üzere seçili projeyi ve yığını izler. Her satır düğümü, uygulamayı, son aşamayı ve tanılama iletisini gösterir. **Aktarım ayrıntıları** işlem kimliğini, gözlem zamanını ve varsa sürüm kimliğini ortaya koyar. Eski veya kesintiye uğramış bir gözlem, tamamlama durumunun bilinmediğini gösterir. Daha eski denetleyiciler, ayrı bir genişletilebilir listeye sahip ilişkilendirilmemiş gözlemler döndürebilir. Sayfa yalnızca geçerli kullanıcı için izin verilen görünümleri ister. CLI aynı gözlemleri `omnitron stack progress` aracılığıyla sunar.

### Uyarılar {#alerts}

Tüm çalışma alanlarındaki uyarıları görüntülemek için genel gezinmede **Alerts** bölümünü açın. Durum çubuğunda tetiklenen uyarı sayısı gösterildiğinde, doğrudan `/alerts#firing` adresindeki **Active Alerts** bölümüne gitmek için bu sayıyı seçin. Bu işlem bir proje çalışma alanından da çalışır. Durum çubuğu bağlantısı; uyarı özetini, etkin uyarıları ve kuralları okuma izni gerektirir.

Masaüstü ve sesli bildirimler, etkin uyarı okuma iznini kullanır. İlk başarılı okuma, halihazırda tetiklenmiş olan uyarıları kaydeder. **Settings** içinde seçilen önem düzeyinde veya bunun üzerinde oluşan sonraki uyarılar, arka plan sekmesi dahil herhangi bir sayfadan size bildirim gönderebilir. Erişimi iptal etmek veya oturumu kapatmak bekleyen okumaları siler. Yeni yetkilendirilmiş bir oturum, kendi etkin uyarı listesiyle başlar.

Etkin liste, en son tetiklenen 100 uyarıya kadar; önem düzeyleri, mesajları ve tetiklenme zamanlarıyla birlikte gösterir. Onaylanan (acknowledged) bir uyarı, çözülene kadar listede kalır. Siz bağlantıyı açmadan önce uyarılar temizlenirse bölüm, etkin uyarı olmadığını gösterir. Bir uyarıyı onaylamak ve kuralını düzenlemek ayrı ayrı ilgili izinleri gerektirir; kural güncellemeleri ve silme işlemleri iyimser bir `expectedRevision` değeri iletir, böylece eşzamanlı düzenlemeler sessizce birbirinin üzerine yazılmak yerine temiz bir şekilde başarısız olur.

Birleştirilmiş **Notifications** çekmecesi (Prism'in `NotificationCenter` bileşeni ile oluşturulmuştur), uyarı ve akış bildirimlerini tek bir akışta toplar ve `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` ile `daemon.inbox_changed` anlık olayı üzerinden sekmeler arasında hesaba özel okundu bilgilerini senkronize eder. İnceleme iletişim kutuları Prism'in `ReviewDialog` bileşenini kullanır; böylece uzun envanterlerde kaydırma yaparken başlıklar ve onay eylemleri görünür kalır.

### İşlem Hatları {#pipelines}

Tanımları düzenlemek için **Pipelines** bölümünü, kaydedilmiş bir çalıştırmanın adımlarını incelemek için ise **Runs** bölümünü açın. Seçili çalışma alanı, tanımları mevcut hedeflerine göre ve çalıştırmaları kabul (admission) sırasında kaydedilen hedeflere göre filtreler; çalıştırmaları doğrudan arayabilir ve her çalıştırmanın hedef kapsamıyla birlikte orijinal otomasyon adını inceleyebilirsiniz. Birden fazla yığında hedefleri bulunan bir tanım, eşleşen her çalışma alanında görünür. Yalnızca bir projeye sahip eski bir alındı (receipt), o proje için **All stacks** altında görünür. Kesintiye uğramış bir çalıştırmadan hedefi kontrol etmek için **Inspect remote receipts** seçeneğini veya incelenen işi sürdürmek için **Continue remaining steps** seçeneğini kullanın.

### İzler {#traces}

`/traces`, `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` ve `OmnitronTraces.getServiceMap` tarafından desteklenen sistem kapsamlı dağıtık iz görüntüleyicisidir. Bir günlük kaydının `traceId` değerinden geçiş yapmak, gezinme bağlamını koruyarak eşleşen izleri tek bir sorguda doğrudan açar ve yükler. Hem liste hem de servis haritası RPC'leri, 15 saniyelik bir yoklama (poll) döngüsünde (araç çubuğu düğmesi veya `R` ile manuel yenileme seçeneğiyle) `Promise.allSettled` aracılığıyla paralel olarak çalışır; böylece bir uç noktadaki hata diğer görünümü boşaltmadan bir uyarı gösterir.

Son iz listesini (`AdminDataTable` üzerinden sayfalandırılan en fazla 50 eşleşen iz) **Service**, **Operation** ve **Min duration (ms)** ölçütlerine göre filtreleyin veya tek tıkla tüm filtreleri sıfırlayın. Bir iz satırını genişletmek; her bir span'in servisini, işlemini, göreceli zaman çizelgesi çubuğunu, süresini ve `ok` / `error` durum etiketini gösteren **SpanWaterfall** hiyerarşisini açar. Listenin yanında yer alan **Service Map**, kaynaktan hedefe çağrı sayılarını, ortalama gecikmeyi ve hata yüzdesini (hata oranı %5'i aştığında vurgulanır) tablo halinde sunar.

### Düğümler {#nodes}

`/nodes` — filo düğüm envanteri. Düğüm başına:
- Durum, ana bilgisayar adı (hostname), son görülme zaman damgası.
- Çalışma süresi çubuğu (yeşil/sarı/kırmızı segmentlerden oluşan 90 günlük görünüm — `getUptimeBar` tarafından desteklenir).
- Kaydedilen en son sağlık kontrolü zamanı, daha yavaş olan geçmiş veri toplama işleminden bağımsız olarak düğüm durumuyla birlikte yenilenir. Kullanılamayan bir geçmiş okuması son kanıtı korur ve bir uyarı gösterir.
- SSH bağlantı testi.
- Düğüm bazlı eylemler: boşaltma (drain), kaldırma (remove), düzenleme (edit).
- Bir düğümün ana bilgisayarını, SSH portunu, kullanıcısını veya kimlik doğrulama yöntemini düzenlemek girilmiş tüm SSH kimlik bilgisi taslaklarını temizler ve yeni hedef için listelenen bir anahtar veya parola açıkça seçilene kadar **Save** düğmesini engeller; keşfedilen anahtarlar hiçbir zaman otomatik olarak seçilmez. Bir düğümü yeniden adlandırmak, kayıtlı kimlik bilgilerini korur. Şifrelenmiş bir anahtarı değiştirmek, yeni bir parola ifadesi (passphrase) girilmesini veya kayıtlı parola ifadesini kaldırma seçeneğinin açıkça işaretlenmesini gerektirir. Anahtar keşif erişiminin kaybedilmesi yalnızca anahtar ve parola ifadesi alanlarını temizler.
- **Diagnose**, küme katılımını, sağlıksız düğüm uygulamalarını (eski başarılı sonuçları güncelmiş gibi göstermek yerine bayatlamış hazırlık kontrollerinin süresini dolmuş sayarak) ve o arka uç tarafından duyurulan alıcı işlemlerini raporlar; kapsamlı tanılamalar incelenirken sağlıksız düğüm filtreleri odağı korur. Eski bir daemon'dan gelen eksik katılım kanıtı bilinmiyor (unknown) olarak gösterilir.

**Nodes → Managed backend updates** bölümünde bir yönetici, derlemeyi (build) ve sunucu sırasını seçer. **Stage from controller catalog**, her sunucuya eşleşen mühürlü bir çalışma zamanı dağıtır. Hazırlık aşaması hemen bir bağlantı döndürür ve yeterlilik ilerlemesini gösterir. **Apply reviewed plan** seçeneğini seçmeden önce her sunucunun adayını, sahibini ve geri alma hedefini gözden geçirin. İzleyiciler, nelerin tamamlandığını ve yürütmenin nerede durduğunu görmek için alındıyı yeniden açabilir. Yapıt hazırlama (staging), CLI komutları ve kurtarma işlemleri için [filo devri](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) belgesine bakın.

### Yedeklemeler {#backups}

Değişiklik (mutation) çalıştırmadan yedekleme kapsamını, arşiv kayıtlarını ve işlem alındılarını incelemek için **Infrastructure → Backups** (`/backups`, sistem kapsamı) bölümünü açın. Sayfa; `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` veya `OmnitronBackups.listOperations` izinlerinden en az birini gerektirir. Her sekme açılışta manuel bir **Refresh** düğmesiyle bağımsız olarak yüklenir ve bir okuma başarısız olursa önceki satırları gizler:

- **Coverage** (`getBackupStatus`): kabul duraklatma veya onaylanmamış işlem uyarıları, yapılandırılmış zamanlamalar (sonraki çalıştırma, son geçiş sonucu, hatalar, atlanan ve hariç tutulan sayıları), zamanlanmış hariç tutmalar ve yığın bazlı kapsam.
- **Archives** (`listBackups`): UTC tarihi ve boyutuyla birlikte köken (origin), veritabanı, paket (bucket) veya arşiv kimliğine göre aranabilir tablo; kaydedilmemiş eski kökenleri ve nesne gövdesi kapsamını açıkça belirtir.
- **Operations** (`listOperations`): işlem kimlikleri ve `Reviewed · outcome still unknown` durumları dahil olmak üzere bekleyen ve incelenen yedekleme/geri yükleme alındıları.

Görüntülenen arşiv kayıtları ve zamanlama adları denetleyici dizininden gelir; hedefe ulaşılabilirliği doğrulamaz veya geri yükleme hazırlığını kanıtlamaz. Değişiklikler ve operasyonel kurtarma için [`omnitron backup`](./cli.md#backups) komutunu kullanın.

### Projeler {#projects}

`/projects`, sekme görünür olduğu sürece her 15 saniyede bir yenilenen ve üst çubuktaki çalışma alanı değiştirici tarafından yansıtılan sistem kapsamlı proje kayıt defteridir. Kayıtlı projeleri ada veya yola göre arayın; her kart projenin görünen adını ve kayıt tanımlayıcısını, etkin ve toplam kayıtlı yığın sayılarını (birincil ve içe aktarılmış yapılandırma kaynaklarını ayırarak), mutlak dizin yolunu, etkinleştirilmiş yığınları ve kayıt yaşını gösterir; kartı seçmek o projenin çalışma alanını açar. Kayıt düzenlemeleri, proje üst verileri eşzamanlı olarak değiştiğinde bayatlamış incelemelere karşı koruma sağlar.

Kullanılabilir eylemler `OmnitronProject` izinlerini izler:

- **Create project** (`reviewProjectCreation` ve `createProject`) — incelenmiş bir başlangıç projesinin iskeletini oluşturur.
- **Add existing project** (`addProject`) — (`omnitron init --existing --check` ile önizleme yaptıktan sonra) bir Omnitron yapılandırması içeren mevcut bir depo dizinini kaydeder.
- **Import stacks** (`importConfiguration`) — alt dizin yığın yapılandırmalarını seçili projeye ekler.
- **Project settings** (`updateProject`) — kayıtlı depo yolunu günceller ve ekli yığın yapılandırmalarını listeler.
- **Remove project** (`removeProject`) — diskteki hiçbir dosyayı silmeden projenin kaydını kaldırır. Kaldırma işlemi, `runningStacks > 0` olduğu sürece o projedeki tüm çalışan yığınlar durdurulana kadar devre dışı kalır.

### Sistem {#system}

Bir daemon çalıştıran ana bilgisayarı incelemek için `/system` adresini açın. **Host**, rolünüz uzaktan okumalara izin verdiğinde bağlı daemon'ı veya kayıtlı bir ağ (mesh) düğümünü seçer. Seçilen düğüm ve ayrıntı sekmesi URL'de yer alır. Her okuma raporlayan ana bilgisayarı, toplama zamanını ve süreyi tanımlar. **Live**, sekme görünür olduğu sürece her beş saniyede bir yoklama yapar. Sayıları karşılaştırmak için duraklatın veya tek bir gözlem almak için **Refresh system snapshot** düğmesini kullanın.

Omnitron 0.4.15'te, seçili ana bilgisayar bir arıza bildirdiğinde **Inspect storage** donanım okumalarını açar. **Storage** sekmesinde donanım durumu ve dosya sistemi kapasitesi birbirinden bağımsız olarak görünür kalır. Bir dosya sisteminde bol miktarda boş alan olsa bile kaç ayna (mirror) üyesinin senkronize olduğunu görebilirsiniz. Bkz. [Bozulmuş bir aynayı tanılama](diagnostics.md#host-storage-health).

Denetleyici, kimliği doğrulanmış ağ (mesh) üzerinden seçili düğümden kendi anlık görüntüsünü ister. Her iki ucun da bu okumayı desteklemesi gerekir. Eski bir düğüm ağ kimlik bilgisini reddederse sayfa, düğümün adını ve kontrol edilmesi gereken izni belirtir. Bir izleyici bir düğüm seçebilir. Düğüm kimlik bilgisi yalnızca kendi ana bilgisayarı adına yanıt verebilir.

CPU yükü, ayrılmış bellek (committed memory), en dolu bağlama noktası (mount) ve ağ aktarım hızı kompakt bir özette paylaşılır. **Overview**; ana bilgisayar ve daemon çalışma süresini, işlem belleğini, raporlanan derlemeyi ve genişletilebilir çekirdek başına yükü içerir. **Storage**, raporlanan tüm bağlama noktalarını kullanım oranlarına göre kullanılabilir bayt miktarlarıyla birlikte listeler. **Network**, raporlanan harici arayüzleri her iki IP ailesi ve bağlantı hızıyla birlikte listeler. Güncellenmiş eşlerde (peers) hız, örnekler kullanılabilir olduğunda etkin harici arayüzleri toplar. Eski eşler ise orijinal ağ örnekleme kapsamlarını raporlar.

Kısmi bir anlık görüntü, her eksik toplayıcıyı ve nedenini adlandırır. Ulaşılamayan bir eş, bir uyarı ile kendi son gözlemini korur. Ana bilgisayar değiştirmek önceki okumayı temizler. 15 saniyeden daha eski bir anlık görüntü bayat (stale) olarak işaretlenir. 15 saniyeden daha ileride olan bir uzak saat ayrı olarak raporlanır. CLI ve ajanlar aynı anlık görüntüyü `omnitron --json system --node <id>` komutuyla alabilir.

### Pano Oluşturucu {#dashboard-builder}

`/dashboard-builder` sayfasını açın, bir pano seçin ve ardından **Düzeni düzenle**'yi seçin. **Panel ekle**; uygulama sayılarını ve kaynak toplamlarını, saklanan CPU veya bellek geçmişini, hataları ve yeniden başlatmaları, denetleyici çalışma zamanını ya da tetiklenen uyarıları seçmenizi sağlar. Başlığı, genişliği ve isteğe bağlı kesin uygulama adını ayarlayın. Uygulama paneli, seçili projeyi ve yığını (stack) takip eder. Denetleyici panelleri kapsamlarını açıkça belirtir.

Bir panelin seçeneklerini kullanarak paneli düzenleyebilir, öne veya arkaya taşıyabilir (eşzamanlı düzen değişikliklerine karşı çakışma korumalı doğrudan klavye taşımaları dahil) ya da kaldırabilirsiniz. Bu eylemler klavyeden çalışır. Kartlar dar ekranlarda tek sütuna göre yeniden dizilir. Bir grafiğin **Veri** eylemi, arkasındaki kesin gözlemleri açar. Geçmişe dönük grafikler, orijinal zaman damgalarıyla saklanan örnekleri kullanır. Eksik örnekler boşluk bırakır. Kullanılamayan bir kaynak veya eksik izin, etkilenen panelde görünür. Başarısız olan bir uyarı isteği sıfır sayısına dönüşemez.

**Canlı** duraklatılmışken başka bir veri kaynağı veya geçmiş penceresi seçmek veriyi bir kez okur. **Yenile**, yeni bir gözlem ister.

**Pano seçenekleri → Ayarlar**; adı, yenileme aralığını ve geçmiş penceresini değiştirir. **Yeni pano**, boş bir pano başlatır. **Çoğalt**, bağımsız bir düzen oluşturur. **Düzeni dışa aktar** ve **Düzeni içe aktar**, tarayıcılar arasında sürümlenmiş JSON aktarımı yapar. İçe aktarma işlemleri düzeni doğrular ve ayrı bir pano oluşturur. Düzen değişiklikleri bu tarayıcıda kaydedilir. Depolama alanı yazmayı reddederse, kapatmadan önce oturum düzenini dışa aktarın. Belge, panel tanımlarını ve filtreleri içerir. Ölçümler ve izinler, alıcı Console'dan gelir.

### Ayarlar {#settings}

`/settings`, oturum açmış hesap ve tarayıcıya yerel uyarı tercihleri için dört Prism sekmesi kullanır:

- **Genel** — mevcut hesap profilini (kullanıcı adı, görünen ad, rol, kullanıcı kimliği) **Backend çalışma zamanı** kartıyla (`BackendRuntimeCard`) birlikte görüntüler.
- **Güvenlik** — `OmnitronAuth.changePassword` çağrılmadan önce istemci tarafında `consolePasswordError` ile doğrulanan self-servis parola değişikliği.
- **Oturumlar** — `OmnitronAuth.getActiveSessions` üzerinden etkin oturumları listeler, `current` oturumu işaretler, mevcut olmayan tekil oturumları `OmnitronAuth.signOut` aracılığıyla iptal eder ve birden fazla başka oturum etkin olduğunda **Diğer Tümünü İptal Et** seçeneğini sunar.
- **Bildirimler** — masaüstü bildirimleri (etkinleştirildiğinde tarayıcının `Notification` iznini ister), sesli uyarılar ve minimum önem eşiği (`ALERT_SEVERITIES`: `info`, `warning`, `critical`) için tarayıcıya yerel (`localStorage`) anahtarlar.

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

Erişim belirteci, `sessionStorage` içinde `omnitron_token` anahtarı altında tutulur (Prism'in `SessionTokenStorage` sınıfı aracılığıyla). Çıkış işlemi belirteci temizler ve `OmnitronAuth.signOut({ sessionId })` çağrısını yapar. `signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` yöntemleri anonim aktarım erişimi tanımlar. Oturum kimlikleri taşıyıcı kimlik bilgileri (bearer credentials) olarak kalır; kimliği doğrulanmış çıkış işlemi ek olarak sahipliği de denetler.

## Kullanıcı arayüzünde RBAC {#rbac-in-the-ui}

Web uygulaması, daemon'ın üç insan rolünü (`viewer`, `operator`, `admin`) `OmnitronAccess.describe()` aracılığıyla kullanır. Yanıt, etkin RPC dekoratörlerinden ve yetkilendirme kurallarından oluşturulur. Tarayıcıda bağımsız olarak tutulan bir rol matrisi yoktur.

| Yüzey | Davranış |
| --- | --- |
| Gezinme ve korumalı sayfalar | Yalnızca destekleyici okuma yöntemi yetkilendirildiğinde gösterilir (`/audit`, hem `OmnitronAudit.available` hem de `OmnitronAudit.list` gerektirir; proje `/pipelines` sayfası `OmnitronPipelines.listWorkspace` gerektirir; `/backups`, herhangi bir `OmnitronBackups` okuma izni gerektirir) |
| Değişiklik denetimleri ve iletişim kutuları | İlgili RPC yeteneği bulunmadığında gizlenir |
| Erişim | Mevcut hesabın yöntem izinlerini gösterir; yönetici hesap denetimleri kendi izinlerini gerektirir |
| SSH çalışma alanı | Yalnızca yöneticiye özeldir; her işlemde canlı oturum ve sahiplik denetimi yapılır |
| Ayarlar | Mevcut hesap/oturum tercihleri ve parola değişiklikleri |

`useAccess()` ve `Can`, tiplenmiş `service.method` yeteneklerini tüketir; `AccessBoundary` ise Prism'in yalnızca koruma amaçlı (guard-only) kimlik doğrulama girişini kullanır. Eksik veya başarısız doğrulama hiçbir yetki vermez. Daemon her isteği bağımsız olarak zorunlu kılar. Sınırlar ve genişletme noktaları için [Console erişimi](./access.md) sayfasına bakın.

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

Console, tek bir Netron API'si için iki aktarım kullanır. `OmnitronLogs.queryLogs` ve `OmnitronNodes.getKernelRollout` gibi tiplenmiş çağrılar `/netron/` altındaki HTTP aktarımını kullanır. Anlık itilen (push) olaylar `/ws` adresindeki WebSocket aktarımını kullanır. Tarayıcı, Netron eşinin (peer) kimliğini doğrular ve `OmnitronEvents` üzerinden abone olur.

Web uygulaması, paylaşılan gerçek zamanlı depoyu besleyen tek bir `DaemonWsClient` (`src/netron/ws-client.ts`) üzerinden abone olur. Durum çubuğu, Access, Files veya Terminal sayfalarına doğrudan giriş dahil olmak üzere kimliği doğrulanmış Console boyunca bir abonelik tutar. Sayfa abonelikleri aynı bağlantıyı paylaşır; bir sayfadan ayrılmak durum çubuğunun bağlantısını kesmez.

**Canlı**, hem kimlik doğrulamanın hem de olay aboneliğinin başarılı olduğu anlamına gelir. **Yoklama (Polling)**, push aktarımının kullanılamadığı ve güncellemelerin sınırlı yoklama ile sağlandığı anlamına gelir. Son tüketicinin serbest bırakılması bağlantı durumunu anında sıfırlar; önceden bağlanmış bir sayfa geride bayat bir Canlı göstergesi bırakamaz. Oturum kapatma ve iptal edilen oturumlar aboneliklerini kapatır. Bu kurallar tüm yetkili roller için geçerlidir.

## Derleme / çalıştırma modları {#build--run-modes}

### Geliştirme modu {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC istemcisi göreli bir `baseUrl` kullanır; bu nedenle Vite geliştirme sunucusu onun için daemon'a vekillik (proxy) yapar (bkz. `vite.config.ts`): `/netron/*` → `http://localhost:9801` (daemon HTTP) ve `/ws` → daemon'ın `:9802` portundaki Netron WebSocket aktarımı. Daemon halihazırda çalışıyor olmalıdır (`omnitron up`).

Geliştirme sunucusu kasıtlı olarak `9800`–`9803` aralığının dışında, `9810` portunda çalışır. Eskiden daemon'ın WebSocket portu olan `9802`'yi istiyordu; bu yüzden konuşmak için var olduğu daemon çalışırken başlayamıyordu ve kendi `/ws` vekili yine kendisine yönleniyordu. Üretim derlemesine karşı kullandığınız aynı hesapla oturum açın — `001_initial_schema` geçişi, ilk daemon başlangıcında `admin` parolasına sahip tek bir `admin` kullanıcısı oluşturur ve dışarıya açılmadan önce parolanın Ayarlar → Güvenlik üzerinden değiştirilmesi gerekir. Bu başlangıç kullanıcısı kullanımda kaldığı sürece Console başlangıcı loopback adresine geri düşer. Bir master, kimlik bilgisi denetimi bu başlangıç parolasının artık kabul edilmediğini doğrulayana kadar herkese açık TCP/HTTP/WebSocket kaydını reddeder; kullanılamayan bir denetim de yayınlamayı reddeder.

### Üretim derlemesi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Derlenen paket `webapp/dist/` dizinine çıkar. Doğrudan daemon tarafından **sunulmaz** — `omnitron webapp start`, `dist/` dizinini bağlayan, `:9800` portunda sunan ve `/netron/*` isteklerini daemon'ın HTTP dinleyicisine (`:9801`), `/ws` isteklerini ise WebSocket aktarımına (`:9802`) ters vekillikle yönlendiren bir `omnitron-nginx` kapsayıcısı (container) başlatır.

Çalışan bir nginx kapsayıcısı bu dizini doğrudan okuyabilir. Console trafik sunarken doğrulama yapmak için Omni depo kök dizininden [yalıtılmış derlemeyi](#publishing-console-updates) kullanın. Çıktı dizini yeni olmalıdır.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Bir değişiklik yeni RPC hizmetleri eklediğinde backend ve frontend'i birlikte etkinleştirin. `OmnitronAccess` ve `OmnitronTerminal` master başlangıcı sırasında kaydedilir; tarayıcı varlıklarını kopyalamak bunları etkinleştiremez. Daemon yeniden başlatmasını denetlenen iş yüklerine göre planlayın, yeni hizmetleri CLI üzerinden doğrulayın ve ardından sunulan varlıkları değiştirin. Geri alma için önceki frontend'i hazır tutun.

Yeniden başlatmadan önce yalnızca toplam çevrimiçi sayısını değil, her uygulamanın durumunu ve alt süreç durumunu kaydedin. Yerel çalıştırılabilir dosyaların hala mevcut olduğunu, yüklü bağımlılık grafiğinin hedeflenen Titan örneğini çözümlediğini ve değişmez çalışma zamanı denetimlerinin geçtiğini kontrol edin. Uzun süredir çalışan süreçler, diskteki bağımlılıkları yeni bir başlangıçla uyumsuz hale geldikten sonra bile sağlıklı kalabilir.

Önceki backend'i, frontend'i, yapılandırmayı, tutarlı veritabanı anlık görüntüsünü, kilit dosyalarını ve gerçek bağımlılık yapıtlarını koruyun. Tek başına bir kaynak revizyonu veya karma (hash) bildirimi, arşivlenmemiş ve geliştirmeye bağlı bir çalışma zamanını yeniden oluşturamaz. Yeni bağımlılıkları kabul etmek için bir deneyin eski bütünlük karmasını değiştirmeyin; ayrı bir devam kaydı oluşturun ve önceki sonuçlarını koruyun.

Etkinleştirmeden sonra `omnitron access show` ile etkin izinleri doğrulayın, önceden çalışan her süreci temel durumla karşılaştırın ve süreç durumuna ek olarak uygulama sağlığını kontrol edin. Yönetici, operatör ve izleyici görünümlerini, oturum iptalini ve bağımsız olarak doğrulanmış bir SSH bağlantısını test edin. Güven değişikliklerinin ve terminal yaşam döngüsü olaylarının Denetim (Audit) içinde göründüğünü doğrulayın. Doğrulamadan sonra geçici test hesaplarını kaldırın ve test kabuklarını kapatın.

### Web uygulamasını açma {#open-the-webapp}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | Paketi derle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Statik dosyaları ve ağ geçidini sunan `omnitron-nginx` kapsayıcısını başlat (`-f`/`--force` yeniden oluşturur) |
| `omnitron webapp stop` | nginx kapsayıcısını durdur ve kaldır |
| `omnitron webapp status` | Console kapsayıcısının çalışıp çalışmadığını / sağlıklı olup olmadığını bildir |
| `omnitron webapp open` | Çalışan web uygulamasını sistem tarayıcısında aç (durdurulmuşsa önce başlatır) |

Tüm Console yaşam döngüsü komutları, ilerleme metni olmadan tek bir yapılandırılmış sonuçla `--json` seçeneğini destekler. Başarılı bir başlatmanın ardından başarısız olan bir takip adımı, Console'un tekrar durdurulduğunu ima etmek yerine `outcome: "applied"` olarak raporlanır. Gözlemlenen kapsayıcı durumunu incelemek için `omnitron --json webapp status` komutunu kullanın; bkz. [CLI çıktısı ve yaşam döngüsü sonuçları](./cli.md#webapp-console-ui).


## Proje değiştirici {#project-switcher}

Üst başlık, geçerli URL ile adlandırılan çalışma alanını gösterir. Bir projeyi yeniden ziyaret etmek için çalışma alanı menüsünü kullanın. Başka bir projeye giden bir bağlantıyı açmak, yeni bir sekmede bile olsa sizi kaynağın sahibine götürür. Tarayıcının Geri düğmesi, önceki adrese ve onun yığın filtresine döner.

## Boş ve kullanılamayan veriler {#empty--error-states}

Sıfır kayıtla tamamlanan bir envanter, boş durum (empty state) görüntüler. İlk okuma başarısızlığı, hatasını ve bir yeniden deneme eylemini gösterir. Önceki bir başarının ardından yenileme başarısız olduğunda, son gözlemi koruyan sayfalar bunu bayat (stale) olarak etiketler. Erişim reddi, etkilenen görünümdeki korumalı okumaları temizler. Önceki görünümden geç gelen bir yanıt burayı yeniden dolduramaz. Yeniden denemeden önce geçerli çalışma alanını ve izni kontrol edin.

## Performans özellikleri {#performance-characteristics}

- **Kod bölme (Code-splitting)** — her sayfa `React.lazy` ile yüklenir.
- **HMR** — Vite + SWC; geliştirmede anlıktır.
- **Yoklama + push** — sayfalar daemon'ı belirli aralıklarla yoklar ve paylaşılan `zustand` gerçek zamanlı deposu itilen olayları uygular; TanStack/React Query önbellek katmanı yoktur.
- `OmnitronEvents` aboneleri için **WebSocket** — sekme başına bir `DaemonWsClient` soketi.

## Yeni sayfa ekleme {#adding-a-new-page}

1. Sayfayı `src/pages/` altına yerleştirin ve tembel rotasını `src/routes/index.tsx` içinde kaydedin.
2. Sayfanın sistem veya proje kapsamını, gerekli RPC izinlerini ve yığın filtresi desteğini `src/routes/navigation.tsx` içinde bildirin. Kenar çubuğu, komut paleti ve rota koruması aynı tanımı okur. Kaynaklara giden bağlantılar için paylaşılan çalışma alanı URL oluşturucusunu kullanın.
3. `src/netron/client.ts` içindeki tiplenmiş Netron hizmeti üzerinden okuma yapın. Proje verileri için paylaşılan envanteri ve bağımsız olarak yenilenen okumalar için `usePolledResource` kancasını yeniden kullanın.
4. Doğrudan girişi, çalışma alanı değişikliklerini ve sayfayı kullanabilen en düşük ayrıcalıklı rolü test edin.

## Kaçınılması gereken pratikler {#anti-patterns}

- **Gizli verileri `localStorage` içinde saklamak.** Yalnızca kimlik doğrulama belirtecini kullanın; gerçek gizli veriler için daemon'ın `OmnitronSecrets` hizmeti doğru yerdir.
- **Abone olmak yerine yoklama (polling) yapmak.** `OmnitronEvents` değişikliği zaten yayımlıyorsa onu kullanın — daemon'ı birçok gereksiz RPC gidiş-dönüşünden kurtarır.
- **`AuthGuard`'ı atlamak.** Her korumalı rota `<AuthGuard>` sarmalayıcısının altında yer almalıdır; sayfa bazlı geçici kimlik doğrulama denetimleri zamanla tutarsızlaşır.
- **Daemon'ı doğrudan `fetch` ile çağırmak.** `src/netron/client.ts` içindeki tiplenmiş hizmet vekillerini kullanın — taşıyıcı belirteci taşırlar ve size daemon DTO'larından uçtan uca tipler sunarlar.

## SSH ve rol yönetimi {#ssh-and-role-administration}

[SSH çalışma alanı](./terminal.md), Xec üzerinden bağımsız terminal sekmeleri, bölünmüş görünüm, arama, yapıştırma incelemesi ve paylaşılan bir CLI/arka uç yaşam döngüsü sağlar. İhtiyaç anında yüklenir ve ilk kullanımdan sonra gezinme boyunca bağlı (mounted) kalır.

[Erişim](./access.md), çalışan daemon'ın ilkesini her insan rolüne gösterir. Yöneticiler hesap oluşturabilir, rolleri değiştirebilir ve oturumları iptal edebilir. Hesap değişiklikleri ve bunların denetim satırları birlikte işlenir; hesap dizini sorguları hiçbir zaman parola özetlerini veya ikinci faktör gizli anahtarlarını döndürmez.

## Kompakt gezinme ve kaydırma {#compact-navigation-and-scrolling}

Konsol sayfaları, konum ve gezinme için tek bir içerik haritası (breadcrumb) izi kullanır. Erişilebilirlik için gizli bir birinci düzey başlık ve tarayıcı sekmesi başlığı sayfa adını korur. Üst öğe bağlantıları istemci tarafı yönlendirmesi kullandığından, bölümler arasında gezinmek bağlı çalışma alanlarını ve SSH oturumlarını korur. Sayfa eylemleri izin yanında kalır; içerik başlıkları ise kartları ve alt bölümleri tanımlamaya devam eder.

Etkin kenar çubuğu öğesi, açık kaynağın ait olduğu bölümü belirtir. Üst içerik haritası bağlantıları, operatörün okuyabileceği envanterlere yönlendirir. Tarayıcı Geri düğmesi, yönlendiren sayfayı özgün çalışma alanı ve filtresiyle geri yükler.

Uygulama kabuğu mevcut görüntü alanını kaplar. Üst bilgi, gezinme ve durum çubuğu pencere içinde sabit kalırken normal sayfalar ana bölgede kaydırılır. SSH bölmeleri ve topoloji tuvali kendi iç kaydırma alanlarına sahiptir. Durum çubuğu, dar ekranlarda ikincil ayrıntıları kademeli olarak gizlerken bağlantı ve uygulama sağlığını korumaya devam eder. Prism tema belirteçleri terminal arka planı, metin, imleç ve seçim renklerini sağlar.


### İşlemler için geri bildirim {#feedback-for-operations}

Kullanıcı tarafından tetiklenen işler, eylem noktasında anında yanıt verir. Konsol'un paylaşılan
`OperationStatus` bileşeni işlem adını, ilgili bağlamı ve geçen bekleme süresini gösterir;
MUI yükleme düğmeleri tekrarlanan gönderimleri engeller. On saniyenin ardından durum,
hâlâ onay beklendiğini açıkça belirtir. Bunlar ilerleme tahminleri değil, bekleme
göstergeleridir. Ekran okuyucular, her saniye sesli bir güncelleme almadan işlem durumunu
alır; azaltılmış hareket tercihlerine saygı gösterilir.

SSH bağlantısı/kapatma, dosya açma ve kaydetme, aktarım denetimleri, hesap ve
rol değişiklikleri, yığın içe aktarımları, topoloji okumaları/planları/değişiklikleri, otomasyon tanımı
kayıtları, sürüm temizleme ve manuel düğüm yenileme işlemleri bu geri bildirimi kullanır. Hatalar,
işlemin istendiği iletişim kutusunda veya çalışma alanında kalır. Değişiklik işlemleri otomatik olarak
yeniden denenmez. Bir istek zaman aşımı, uzak işlemin başarısız olduğunun veya
iptal edildiğinin kanıtı olarak gösterilmemelidir.

Arka plan yenilemesi sırasında geçerli yetkili görünüm, son başarılı okumayı
koruyabilir. Açık bir yenileme işlemi ise kendi bekleme durumunu gösterir. Aktarımlar,
daemon'dan gelen bayt/dosya ilerlemesini korur; yayınlanmayı bekleyen bir yükleme,
yalnızca tüm baytlar iletilmiş olduğu için tamamlandığı anlamına gelmez.

Her yeni eylem için tasarım sözleşmesi aynıdır: anında bildirim,
gerçeği yansıtan bir bekleme durumu, onaylanmış bir sonuç veya eyleme dönüştürülebilir bir hata ve
isteğe bağlı ayrıntılar. Birincil geri bildirimi işlemi başlatan denetimin yanında tutun; yinelenen
afişlerden ve iletişim kutularından kaçının. Bilinmeyen tamamlanma durumu ayrı bir durumdur; hiçbir zaman başarı veya
uydurma bir yüzde olarak gösterilmez. Klavye odağı ve erişilebilir durum duyuruları,
ek bir etkileşim modu değil, eylemin bir parçasıdır.

CLI ve ajanlar, Konsol ile aynı sonuç kategorilerini ve tanılama kimliklerini
almalıdır. HTTP RPC'de kararlı sayısal hatalar; reddedilen erişimi (403), kayıp
kimliği (401), çakışmaları (409) ve kullanılamayan yetkiliyi (503) ayırt eder. Ne bir yükleme simgesi
ne de İngilizce bir hata dizesi bir otomasyon sözleşmesidir.

### Genişletilmiş bir günlük olayını okuma {#reading-an-expanded-log-event}

Genişletilmiş bir olay, ince ayırıcılarla bölünmüş hizalı bağlam ve dar bir seviye
vurgusuyla seçili satırı tek bir yüzeyde sürdürür. Çok satırlı iletiler satır sonlarını
korur ve uzun belirteçler görüntü alanı içinde alt satıra sarılır. Dar pencerelerde
ileti; zaman, uygulama ve seviye bilgilerinin altına taşınır ve meta veri alanları üst üste dizilir.

Satır üzerindeyken **Enter** veya **Space** tuşu olayı genişletir. **Escape** olayı daraltır ve
odağı açma/kapama denetimine geri döndürür. Uygulama alanları, olay ve yakalama zamanları,
kaynak akışı, iz ve etiketler bir JSON kartı açmaya gerek kalmadan okunabilir kalır.
**Ham olay**, yakalama sırası ve alındı meta verileri dahil olmak üzere özgün kaydın tamamını
gösterir. **JSON Kopyala** bu kaydı kopyalar ve pano hatası durumunda seçilebilir metin
yedeğiyle bunu bildirir.

### Tablolar, filtreler ve katmanlar {#tables-filters-and-overlays}

Paylaşılan Prism `Table` ve `AdminDataTable` bileşenleri yatay kaydırmayı
`TableViewport` içinde tutar. Klavyeyle kaydırmak için adlandırılmış bir tablo bölgesine odaklanın;
`onRowClick` özelliğine sahip satırlar, iç içe geçmiş bağlantıları veya düğmeleri engellemeden
Enter ve Space tuşlarını da kabul eder. Sayfalama, kaydırılan satırların dışında kalır ve kapsayıcısı
daraldığında düzenini yeniden ayarlar. `maxHeight` sayfalamayı değil, satırları sınırlar. Konsol,
geniş operasyonel tabloların sütunlarını pencereye sıkıştırmak yerine onlara okunabilir bir minimum genişlik verir.

Denetim, projeler genelindeki kontrol düzlemi eylemlerinin yalnızca yöneticilere açık geçmişidir;
çalışma alanı seçici bu görünümü daraltmaz. Kaynak, eylem ve aktör filtreleri
açıktır. Her satır kompakt bir zaman damgası, eylem, sonuç ve aktör gösterir.
Tıklayarak, Enter veya Space tuşuna basarak satırı genişletip tam zamanı, kaynağı, kökeni ve
yapılandırılmış ayrıntıları uygulama günlükleriyle aynı alan oluşturucu üzerinden okuyabilirsiniz. Escape
ayrıntıları daraltır. Uzun tanımlayıcılar satır içinde alt satıra sarılır.

Aktör rozetleri **Yerel istemci** (özel Unix soketi üzerinden kabul edilen `omnitron-local`,
CLI veya MCP), **Sistem** (daemon'ın kendi eylemi), **Servis** (başka bir kontrol düzlemi sorumlusu)
ve **Kullanıcı** (bir Konsol hesabı) arasındaki ayrımı korur. Depolanan tam kimlik
ayrıntılarda erişilebilir kalır; bir rozet kullanıcı adı uydurmaz veya farklı sorumluları birleştirmez.

**Daha eskileri yükle** görünür sayfayı dondurur ve son girdinin kimliğini takip eder. Sunucu,
zaman damgası eşitliklerini kimliğe göre sıralar ve zaman damgalarını PostgreSQL içinde karşılaştırır;
böylece JavaScript'in daha düşük zaman damgası duyarlılığı kayıtların atlanmasına yol açmaz. **Sürdür** veya
**Yenile** en yeni sayfaya döner. Silinmiş bir imleç yenileme gerektirir;
kullanılamayan bir geçmiş, boş ve sağlıklı bir iz olarak gösterilmez. Yapılandırılmış
ayrıntılar sınırlandırılır ve eski kayıtlardaki iç içe diziler dahil olmak üzere kimlik bilgileri
hem yazma hem okuma sırasında sansürlenir. Geçmişe ait `[object]` yer tutucuları,
hiçbir zaman depolanmamış bilgileri kurtaramaz.

Erişim, kompakt bir hesap eylemleri menüsü, daraltılabilir bir rol referansı ve
açık bir eşleşme yok durumuna sahip temizlenebilir bir izin araması kullanır. İzinler daemon'dan
gelmeye devam eder; görsel yeniden düzenleme ilkeyi değiştirmez.

Formlar ve menüler Prism'in MUI geçersiz kılmalarını devralır. İletişim kutuları `100dvh` kullanarak
küçük görüntü alanlarını doldurur; eylem düğmeleri erişilebilir kalırken içerikleri kaydırılır. Uzun menü
etiketleri alt satıra sarılır, form çiftleri küçük pencerelerde üst üste dizilir ve ikincil hesap eylemleri
kapatıldığında klavye odağını tetikleyicisine geri döndürür. Bir işlemi gözden geçirmek için onay iletişim kutusu açılır;
yalnızca bir menü veya form açmak işlemi yürütmez.

Çalışma alanı seçimi; satır eylemleri, Select denetimleri ve bağlam menüleriyle aynı MUI menü ve
Prism boşluk düzenini kullanır. Menü grupları simetrik ayırıcı boşluklarına sahiptir ve menü,
görüntü alanı içinde tek bir klavye bölgesi olarak kaydırılır. Ok tuşları öğeler arasında gezinir;
Home/End tuşları menünün uçlarına ulaşır. **Proje ekle** mevcut kayıt formunu açar ve yalnızca
`OmnitronProject.addProject` yetkisiyle sunulur; formu açmak herhangi bir kayıt oluşturmaz.

Tüm Konsol testlerini `pnpm --dir apps/omnitron/webapp test` komutuyla çalıştırın. Bu komut,
gerçek topoloji düğümü bağlantı noktaları dahil olmak üzere paket test takımıyla aynı takma adları
kullanarak hem `test/webapp` hem de eş konumlu `webapp/src` testlerini kapsar.

Konsol, Prism'deki paylaşılan `omnitronTheme` temasını `PrismProvider` bileşenine aktarır. Tema; açık ve koyu yüzeyleri, bileşen geometrisini ve etkileşim durumlarını sağlar.

## Otomasyon çalışma alanı {#automation-workspace}

Yöneticiler görev bağımlılıklarını düzenlemek, yürütme hedeflerini seçmek ve bir çalıştırmayı başlatmadan önce kesin tanımı incelemek için **Pipelines** bölümünü kullanır. Adımlarını ve çıktısını incelemek için kayıtlı bir çalıştırmayı açın. [Boru hattı yürütme ve kurtarma](./automation.md)

**Flows**, kaynakları, kararları ve çıktıları birbirine bağlar. Bir yönetici, seçilen çalışma alanında grafiği etkinleştirmeden önce örnek bir olayı test edebilir ve önerilen etkiyi inceleyebilir. [Olay akışı oluşturma](./flows.md)

**Agent Studio**, bir operatörü yerel abonelik bağlayıcıları aracılığıyla bir ekibe bağlar. Sistem çalışma alanında bir görüşme, proje başlangıç şablonu önerebilir. Proje çalışma alanında ise konuşma o projeye aittir ve tek bir yığınla sınırlandırılabilir. Operatör öneriyi inceler. Dosya oluşturma ve dağıtım işlemleri, ilgili servislerin izinlerini ve inceleme süreçlerini kullanır. [Agent Studio'yu deneyin](./studio.md#try-agent-studio)

## İzleme yapılandırması {#watch-configuration}

İzlemeyi yeniden etkinleştirmek, kayıtlı bir projeden seçilen yapılandırma da dahil olmak üzere daemon'ın son kabul edilen önyükleme veya yeniden yükleme yapılandırmasını kullanır. Çağıranın çalışma dizininden ilgisiz bir yapılandırmayı yeniden keşfetmez. Kayıtlı uygulamalar için derleme izleyicileri, klasik dosya izleyicileriyle aynı izleme durumunda görünür.

Tanım okumaları, ilk derlemeler ve izleme yeniden derlemeleri, derleyici kaynak etiketlerini ve
tanılamaları kaynak girişine göre çözümler. Denetleyici sürecinin çalışma dizinine
bağlı değildirler. Çalışma alanı paket kaynak kodu aynı çözümleme ilkesi altında derlenir;
kurulu paketler ise çalışma zamanı bağımlılık kimliklerini korur.


## Dosya çalışma alanı {#file-workspace}

[Dosyalar](./files.md), sekmeli iki bağımsız düğüm konumu, sürüm denetimli metin düzenleme ve düğümler arası dayanıklı kopyalama sağlar. Prism sekmeleri ve tablo görüntü alanları Konsol kabuğunu paylaşır; CodeMirror yalnızca bir belge açıldığında yüklenir. Dar pencereler her iki paneli de bir A/B anahtarı arkasında tutar. Varsayılan dışa aktarma konumu `/`, yönetici yetkilendirmesi ve daemon işletim sistemi hesabıyla sınırlandırılmıştır; düğüm yapılandırması kök dizinleri kısıtlayabilir, salt okunur yapabilir veya erişimi devre dışı bırakabilir. Tek bir dizinin seçilmesi, seçilen düğümlerde yoklanan biçimlerle açık arşiv dosyası ve paketle-ve-geri-yükle modlarını sunar. Aktarım ilerlemesi anlık görüntüleri, kodlamayı, ağ baytlarını, geri yüklemeyi ve tamamlanmamış yayınlamayı birbirinden ayırır; temizleme hataları özel bir yeniden deneme eylemi sunar.


## Paylaşılan API sözleşmeleri {#shared-api-contracts}

Konsol ve CLI, `@omnitron-dev/omnitron/dto/services` tarafından dışa aktarılan ağ iletişim sözleşmelerini paylaşır. Yedekleme kapsamı, denetim sorguları, düğüm sağlığı, yaygınlaştırma ilerlemesi ve sürüm derleme ilerlemesi ortak DTO katmanında bildirilir; daemon uygulamaları da aynı tanımları kullanır. Mevcut servis türü dışa aktarımları uyumluluk amacıyla erişilebilir kalır. Konsol tür denetimi; daemon, veritabanı veya servis uygulamalarını yüklemez ve bir derleyici grafiği regresyon testi bu sınırı zorunlu kılar.

## Console güncellemelerini yayınlama {#publishing-console-updates}

Bir kaynak kod kopyasından çalıştırıldığında `pnpm --filter @omnitron/console build` komutu, yayınlamadan önce tür denetimi yapar ve geçici bir dizine derler. `omnitron webapp build` aynı yolu kullanır. Vite'ın, nginx'in sunduğu dizini boşaltmasına asla izin vermez.

Hash'lenmiş varlıklar, bağlı dizin yerinde kalırken yeni HTML atomik olarak değiştirilmeden önce kabul edilir. Mevcut URL'lerin bayt içeriği değişemez. Yayıncı en az üç nesli ve yedi günlük bir geçiş süresini saklar; temizlik işlemi yalnızca yayın defterinde kayıtlı olan ve baytları değişmemiş dosyaları siler. İlgisiz dosyaları asla temizlemez. Defter ve münhasır yazıcı kilidi, web kök dizininin dışında, `dist` dizininin yanında yer alır. Sonlandırılmış bir yayıncı, inceleme için PID değerini içeren bir kilit bırakır; kilidi kaldırmadan önce işlemin durduğundan emin olun.

Çalışma zamanı dondurucusu, `webapp/dist/index.html` dosyası olmadan `webapp` dizini içeren bir paketi reddeder. Dondurmadan önce önceden derlenmiş tam Console'u ekleyin; kasıtlı olarak arayüzsüz (headless) olan bir paket `webapp` dizinini tamamen dışarıda bırakır. Eksik varlıkları eklemek için mühürlenmiş bir çalışma zamanını asla değiştirmeyin: eksiksiz bir artefakt hazırlayın, doğrulayın, ardından [arka uç devri](./backend-handoff.md) iş akışı üzerinden etkinleştirin ve `omnitron webapp start` ile Console konteynerini uzlaştırın.

Yalnızca başarılı varlık yanıtları önbelleğe alınır: içerik hash'li URL'ler değişmezdir (immutable); hash'lenmemiş varlıklar bir saat sonra yeniden doğrulama gerektirir. Eksik parçalar (404) dahil olmak üzere başarısız yanıtlar `Cache-Control: no-store` kullanır. Bu, geçici olarak eksik kalan bir dosyanın kurtarma sonrasında tarayıcıyı hatalı bir rotada tutmasını önler. Eski sürümlerden bu tür hataları önbelleğe almış tarayıcılar için zorla yenileme (hard reload) gerekebilir.

Açık bir sekme yüklenmiş olan derlemesini korur. Console, [Prism güncelleme izleyicisini](../frontend/prism/components.md#update-notices) kullanarak kendi derleme kimliğini `/console-version.json` içindeki sürümle karşılaştırır. İki bildirim farklı nedenlerle **Reload** seçeneğini sunar.

- **Console update available.** Sunucu farklı bir derleme kimliği bildirdi.
- **This page could not load.** Bir kaynak yüklenemedi. Yeni bir derlemenin mevcut olduğunu varsaymadan önce bağlantıyı kontrol edin.

Başarısız bir rota, açık düzenleyicileri ve terminalleri bağlı durumda bırakır. **Reload** seçeneğini seçmeden önce taslağınızı kaydedin ve bekleyen işlemleri kontrol edin. Dosya düzenleyicinin kaydedilmemiş değişiklik koruması açıkça yapılan bir yeniden yükleme için de geçerlidir. Console, sayfayı otomatik olarak yenilemez veya bir komutu tekrarlamaz.

Omni kaynak kök dizininden bir adayı denetlemek, paketlemek ve damgalamak için yeni bir hedef dizinle birlikte `pnpm exec xec build-console --out-dir` komutunu kullanın. İncelenmiş bir kaynak kopyasından yayınlamak için aşağıdaki komutu çalıştırın. Bu komut yeniden derleme yapar ve söz konusu kopyanın `webapp/dist` dizinini günceller.

```bash
pnpm exec xec build-console
```

Kurtarma için önceki incelenmiş kaynak kopyasını, kilidi ve varlıkları saklayın. Yalnızca Console içeren bir güncelleme daemon'ı, uygulamaları veya deney çalışanlarını yeniden başlatmaz. Arka uç kodunu güncellemek ayrı bir [daemon bakım işlemi](./daemon.md#updating-a-source-runtime) olarak kalır.

Console, Prism tarafından kullanılan grafik motorunu çizgi/alan ve çubuk oluşturucular, göstergeler (legends), klavye etkileşimi, araç çubuğu, dışa aktarımlar ve ek açıklamalarla yapılandırır. Diğer Prism tüketicileri varsayılan motorlarını korur. Başka bir grafik türü eklerken ilgili grafik içe aktarımlarını Console'un `src/charts.ts` dosyasına ekleyin. MUI/Emotion parçaları kaynak başlatma sırasını korur; parçalama (chunking) kurallarını değiştirdikten sonra yalnızca paketleyicinin başarılı çıkış koduna güvenmeyin, derlenmiş uygulamayı bir tarayıcıda test edin.

Yayıncı regresyon paketi; kesintiye uğramış HTML değiştirmeyi, mevcut açık sekme varlıklarını, değişmez URL çakışmalarını ve sınırlı saklamayı kapsar. `pnpm --filter @omnitron-dev/omnitron test:console-publication` komutuyla çalıştırın.

### Düğüm tanılarında geçmiş kapsamı {#historical-coverage-in-node-diagnostics}

Çoğaltma okuması, sağlıklı bir mevcut kuyruğu kalıcı alındılar (durable receipts) var olmadan önceki kapsamdan ayırır. Denetlenen her kaynak aralığı, kontrol edilen/beklenen satırlar, mevcut ve geri yüklenen kayıtlar, doğrulama zamanı, saklanan duyarlılık ve erişilemeyen daha eski geçmiş için **History before receipts · coverage and gaps** bölümünü genişletin. Bu görünüm `omnitron node check` ile aynı kanıtı kullanır; [kurtarma prosedürüne](./cluster.md#history-before-delivery-receipts) bakın.

İncelenmiş bir kurtarma bilinen bir boşluğu kapattığında, açılır bölümde bunun açıklaması, doğrulama zamanı ve ayrı kanıt kaynağı gösterilir. Orijinal denetim erişilebilir kalır; çözümlenmemiş hiçbir uyarı, başarılı bir mevcut kuyruk okumasıyla temizlenmez.


### Canlı günlük takibi ve tam geçmiş {#live-log-tail-and-complete-history}

Uygulama kartı en fazla 200 günlük kaydıyla başlar. Bir imleç (cursor) ile canlı takip, iki saniyelik aralıklarla sorgulama yaparak sorgu başına en fazla 50 eşleşen olaylık sınırlı bir pencere çeker ve tarayıcıda en fazla 2.000 satır tutar. Dolan bir pencere açıkça işaretlenir: ani bir trafik artışı, canlı takibin görüntüleyebileceğini aşabilir. Daha eski kaynak zaman damgalarına sahip geç ulaşan olaylar dahil olmak üzere saklanan veritabanı kayıtlarının tamamı için geçmişe dönük bir zaman aralığı ve sayfalama kullanın. Yakalama/günlük (capture/journal) ve veritabanı onay göstergeleri, bu sınırlı görünümden bağımsız olarak kalıcı depolamayı ifade eder. Sağlıklı bir veri alma (ingestion) göstergesi, depolanan her satırın o anda ekranda olduğu anlamına gelmez.


### Sürümler ve mevcut dağıtımlar {#releases-and-current-deployments}

Sürümler ve yığın ayrıntılarındaki **Deployment state** görünümü, mevcut proje envanterini dağıtım geçmişiyle birleştirir. Her yığının gerçekte çalışan/yapılandırılmış uygulama sayısını ve düğüm erişilebilirliğini gösterir. Kaydedilen son dağıtım ayrı olarak tarihlenir ve bağlanır. Denetleyicinin depolanan artefakt sayısı seçili proje filtresini kullanır. Bir artefakt derlemek bir yığını başlatmaz.

**History: test** tarafsız bir geçmiş etiketidir. **Git: no remote branch**, yerel bir dağıtımı değil, derleme zamanı kaynak kontrolü gözlemini ifade eder. Mevcut sürümünü beyan etmeyen işlemler **Current release not reported** olarak görünür. Başarısız okumalar ve erişilemeyen düğümler bilinmiyor olarak kalır. Envanter yenilemeleri paylaşılan çalışma alanı deposunu yeniden kullanır; proje değiştirmek eski çalışma alanından geç gelen yanıtları yoksayar.

Doğrulanmış başlatma alındıları, düğüm bazında kapsam ve eksik ya da çelişkili kanıtların somut nedenleriyle birlikte dağıtım geçmişinden ayrı olarak görünür. **Inspect installed files**, saklanan arşivlerle açık bir salt okunur karşılaştırma başlatır. Bu eylem ilerlemeyi gösterir ve zaman damgalı sonucunu başlatma kimliğinden ayrı tutar: değiştirilmiş kurulu dosyalar, belirsiz temel sürümler ve desteklenmeyen düğüm arka uçları doğrulanmış çalışan bir sürüm haline gelmez. Eşleşen giriş noktaları tam kurulum bütünlüğü olarak değil, kısmi denetimler olarak etiketlenir.

`omnitron release status <project>` aynı okuma modelini kullanır; aynı isteğe bağlı disk karşılaştırması için `--inspect-installed` seçeneğini ekleyin. Kanıt sınırları, JSON ve çıkış kodları için [Sürümler ve doğrulama](./releases.md#understand-what-is-built-and-what-is-running) sayfasına bakın.

## Ayrıca bakınız {#see-also}

- [CLI](./cli.md) — terminalden aynı operatör yüzeyi
- [Hizmet referansı](./services-reference.md) — web uygulamasının tükettiği her RPC
- [Mimari](./architecture.md) — web uygulamasının konumlandığı yer
- [Prism](../frontend/prism/index.md) — web uygulamasının kullandığı
  `@omnitron-dev/prism/netron` RPC istemcisini ve seçili kullanıcı arayüzü bileşenlerini sağlar
  (arayüzün büyük bölümü MUI ile oluşturulmuştur)
- [netron-browser](../frontend/netron/browser.md) — Prism'in netron istemcisinin üzerine inşa edildiği
  temel tarayıcı RPC taşıma katmanı
