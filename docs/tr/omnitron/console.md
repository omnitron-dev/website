---
sidebar_position: 11
id: "tr/omnitron/console"
slug: "/tr/docs/omnitron/console"
title: "Web konsolu"
description: "Doğru uygulamayı bulun, hazırlık durumu ile metrikleri birlikte okuyun ve bir Console görünümünü salt okunur bir CLI denetimiyle karşılaştırın."
locale: "tr"
canonicalId: "omnitron/console"
canonicalSha256: "b5590473f3db9f96"
---

# Web konsolu {#web-console}

Console iki farklı soruyu yanıtlamanıza yardımcı olur. **Süreç çevrimiçi mi?**
Örneğini (instance) ve neslini (generation) kontrol edin. **Trafik karşılayabiliyor mu?**
Uygulamanın hazırlık denetimlerini ve en son gözlemlerini inceleyin.

İşlettiğiniz bir kurulumda ilk olarak `omnitron webapp status` komutunu çalıştırın.
Console çalışıyorsa bu rapordaki URL'yi açın ve oturum açın. `omnitron webapp open`
kısayolu, durdurulmuşsa geçici bir Console da başlatabilir. Salt okunur bir denetim
için status komutunu kullanın.

Bu kılavuz [0.4.43 Console](https://github.com/omnitron-dev/omni/tree/v0.4.43/apps/omnitron/webapp)
sürümünü esas alır. CLI ile aynı Netron RPC servislerini kullanır. Hangi verilere
ve eylemlere erişebileceğinizi seçili çalışma alanı ve izinleriniz belirler.

## Bir uyarıyı okuma {#read-a-warning}

Ekran görüntüleri Console'un bir önizleme derlemesinden alınan örnek verileri kullanır.
Yığını, hazırlık durumunu ve metrikleri karşılaştırın. Tam boyutta açmak için bir görsele tıklayın.

<ConsoleGuide hydrate="visible" locale="tr" />

1. **Sample → staging → Overview** içinde `search` için **Process** ve **Health**
   değerlerini karşılaştırın. Yedi uygulamanın tümü çevrimiçidir. Biri uyarı bildirir.
2. **search → Overview** bölümünü açın. Beş denetimden dördü geçer. Dizin kuyruğu
   bekleyen 42 belge bildirir ve kuyruktaki en eski belge 35 saniye önce eklenmiştir.
3. **Metrics** sekmesini açın. Süreç başladığından beri üç istek 5xx döndürmüştür.
   Gecikme kutucuğu 60 saniyeyi kapsar ve grafikler beş dakikayı gösterir. Yalnızca
   bu toplam sayıya bakarak hataların zamanını belirleyemezsiniz.
4. Uyarı zamanı civarındaki aralığı incelemek için uygulama genel bakışında **View logs**
   seçeneğini kullanın. Yeniden başlatmayı düşünmeden önce kuyruğun eriyip erimediğini
   kontrol edin. Tek başına sayı, dizinlemenin durup durmadığını size söyleyemez.

Aynı yığına ikinci bir açıdan bakmak için `sample` projesi ve `staging` yığınıyla
[salt okunur komut oluşturucuyu](./cli.md#inspect-one-stack) kullanın. Bu adlardan
biri geçerli hedefinizden farklıysa önce çalışma alanını değiştirin.

### Hangi başlatmayı okuyorum? {#which-launch}

Yerel uygulama kartında denetleyici tanıtıcısı (handle) ve süreç kimliği (PID) ile
birlikte **Runtime → Generation** bilgisini okuyun. Bir uygulama yeniden başlatma
sonrasında adını koruyabilir. Bir sonuca varmadan önce şu üç paneli kontrol edin.

| Panel | Ölçümün kapsadığı alan | Sonraki adım |
| --- | --- | --- |
| **Overview** | Süreç durumu ve hazırlık durumu ayrıdır. Farklı bir nesilden gelen bir rapor bu başlatmayı doğrulayamaz. | Önce uyarıları ve hataları okuyun. Raporun süresi dolmuşsa veya yenileme başarısız olmuşsa önceki sonuçlara güvenmeden önce zaman damgasını kontrol edin. |
| **Logs** | Kuyruk (tail), yerel uygulama tanıtıcısını izler. Birden fazla başlatmayı kapsayabilir. | Zamanları başlatma zamanıyla karşılaştırın. Kararlı bir pencere okumak için **Pause**, tek seferlik getirmek için **Refresh logs** kullanın. |
| **Metrics** | Toplu değerler yerel tanıtıcı içindir. CPU ve bellek geçmişi ayrı bir izin gerektirir. | En son, ortalama ve tepe değerler için **History**, ardından **Data** seçeneğini seçin. Tire işareti geçerli bir örnek olmadığını, sıfır ise ölçülen sıfır değerini gösterir. |

**View logs** odağı Logs sekmesine taşır. Uygulama URL'sini `?tab=logs` veya
`?tab=metrics` ile yer imlerine ekleyin. Arama metni URL'nin dışında tutulur.
Panel değiştirmek önceki panelin arka plan okumalarını durdurur.

## Çalışma alanı ve yığın kapsamı {#workspace-and-stack-scope}

**Omnitron** denetleyiciyi ve yerel süreçlerini gösterir. **Projects** kayıt defterini açar. Yığınları, uygulamaları ve dağıtımlarıyla çalışmak için bir proje seçin. **Logs** ve **Topology** gibi sayfalar her iki çalışma alanında da kullanılabilir ve ilgili envanteri gösterir.

Örneğin, hem `reports` hem de `billing` projelerinin `dev` yığınında `api` adlı bir uygulama çalıştırdığını varsayalım. Sistem **Overview** sayfasından `reports/dev/api` satırını açın. Hedef adres `/projects/reports/apps/dev/api` olur. Üst bilgi projeyi belirtir ve kenar çubuğunda **Applications** etkinleşir. Envanter erişiminiz varsa üst içerik kırıntısı (breadcrumb) uygulama listesini açar. Paylaşılan bir bağlantı, yeni bir sekme ve sayfa yenileme hep aynı uygulamayı gösterir. Tarayıcının Geri düğmesi geldiğiniz çalışma alanına döner.

Bir projenin tüm envanterini görmek için **All stacks** seçeneğini seçin. Listeleri daraltmak için örneğin `/projects/reports/apps?stack=dev` gibi bir yığın seçin. Yığın ayrıntılarının `/projects/reports/stacks/dev` gibi kendi adresleri vardır. Bir sürüm, derlendiği projeye aittir ve birden fazla yığından gözlemlere sahip olabilir. Bir yığın seçmek bu gözlemleri daraltır ve başlangıç dağıtım hedefini belirler.

Çalışma alanı rozeti projenin yığın sayısını gösterir. Alt bilgi geçerli kapsamı özetler. Dar ekranlarda üst bilgi yalnızca yığın adını gösterir. Uzun bir adı tam okumak için seçiciyi açın.

## Tutarlı eylem yerleşimi {#consistent-action-placement}

Yatay kart ve satır kontrolleri, kaldırma eylemini başlangıç kenarına yerleştirir ve
olağan komutlardan önce ek boşluk bırakır. Kart alt bilgileri bu olağan komutları
bitiş kenarında bir arada tutar ve gruplar dar ekranlarda alt satıra kayar. Yalnızca
simge içeren kontroller, yardımcı teknolojiler için eylemlerini ve kaynaklarını tanımlar.

Taşma menüleri paylaşılan `RowActions` bileşenini kullanır: önce olağan komutlar,
ardından bir ayırıcının arkasında yıkıcı komutlar yer alır. Klavye gezinmesi bu
sırayı izler ve Escape tetikleyiciye geri döner. Onay iletişim kutuları açık yıkıcı
onaydan önce Cancel düğmesini tutar. Kontrollerin yeniden sıralanması rol denetimlerini,
sahiplik kısıtlamalarını, devre dışı durumları veya onay adımlarını asla kaldırmaz.

## Tek klavye modeli {#one-keyboard-model}

Console üç odak düzeyi kullanır: **Console → çalışma alanı bölgesi → kontrol**.
Görünür odak halkası etkin kontrolü işaretler; dosya seçimi imleçten bağımsızdır.
Komut paleti kenar çubuğuyla aynı yetkilendirilmiş gezinmeyi kullanır. Klavye
komutları mevcut eylemleri çağırır ve izin denetimlerini, onay iletişim kutularını
ve devre dışı durumları korur.

| Kapsam | Tuşlar | Eylem |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Kullanılabilir bir sayfa veya komut bulun |
| Console | Ctrl/Cmd+/ | Klavye kılavuzunu açın |
| Bölgeler | F6 / Shift+F6 | Gezinme, araçlar, tablolar ve çalışma alanları arasında ileri / geri gidin |
| Geçerli görünüm | `/`, R | Kullanılabilir aramaya odaklanın; geçerli görünümü yenileyin |
| Kontroller | Tab / Shift+Tab | Kontroller arasında gezinin; ok tuşları sekmeleri ve menüleri çalıştırır |
| Tablolar | Up/Down, Home/End, Page Up/Down | Satırlara göz atın; Enter açar, Space seçer, Escape görünüm alanına döner |
| Dosya listesi | Tab / Shift+Tab | Bir panele dosya listesinden girin; dar ekranlar dahil A/B arasında geçiş yapın |
| Dosyalar | Escape | Dosya listesi ile kontrolleri arasında geçiş yapın |
| Dosya listesi | Shift+Up/Down, Space, Ctrl/Cmd+A | Seçimi genişletin, bir dosyanın seçimini değiştirin, yüklenen öğeleri seçin |
| Dosyalar | Enter, Left/Right, Alt+Left/Right | Açın, üst/seçili dizin, dizin geçmişi |
| Dosyalar | Ctrl/Cmd+L | Geçerli yolu düzenleyin |
| Dosyalar | F2, F4, F5, Delete | Yeniden adlandırın, açın/düzenleyin, diğer panele kopyalayın, çöp kutusuna taşıyın |
| Logs | Home | Görüntülenen en son günlüklere atlayın |
| Topology | 0, 1 | Çizgeyi sığdırın, okunabilir ölçeği geri yükleyin |

Bir dosya paneline kenar çubuğundan Tab ile, F6 ile veya programatik odakla girmek,
tıpkı işaretçiyle bir satır seçmek gibi doğrudan dosya listesine odaklanır. Ardından
Tab tuşu A/B arasında geçiş yapar. Escape, olağan Tab gezinmesinin kullanılabildiği
panel araçlarına girer; Escape listeye geri döner. Bir giriş alanına veya seçiciye
tıklamak kasıtlı olarak yerel davranışını korur. F6, iç içe içerik kırıntıları
(breadcrumb) hariç çalışma alanı bölgeleri arasında geçiş yapar. Ayrıca SSH
girişinden çıkar; bir düzenleyici iletişim kutusunda ise arka plan kontrolleri
yerine yalnızca o iletişim kutusunun sekmeleri, araçları ve belgesi arasında döngü
yapar. Diğer kısayolları ve metin girişleri o yüzeyde kalır; Console yazılan
komutları, birleştirilen metni (IME) veya işlenmiş tuş olaylarını kesmez. İletişim
kutuları arka plan komutlarını askıya alır. Bellekte tutulan gizli bir Files veya
SSH çalışma alanı başka bir sayfa için kısayol çalıştıramaz.

Komut paleti Prism `CommandPalette` bileşenini kullanır; paylaşılan tablo ve arama
davranışı Prism `TableViewport` ve `SearchInput` bileşenlerinden gelir. Yeni Console
bölümleri bu temel bileşenleri ve anlamlı bölgeler için `data-keyboard-region`
özniteliğini kullanmalıdır. Mevcut arama/yenileme düğmeleri `data-console-command`
sunabilir; özelleşmiş çalışma alanları bağlam eylemlerini yalnızca görünürken
etkin olacak şekilde `useConsoleActions` ile kaydeder. Başka bir genel keydown
dinleyicisi eklemekten kaçının. Her komutun geri çağırımını (callback) işaretçi
kontrolüyle paylaşın ve izinleri RPC sınırında yeniden denetleyin.

## Topolojide bağımlılık kanıtları {#dependency-evidence-in-topology}

Topology, ölçülen süreç/konteyner durumunu yapılandırılmış ilişkilerle birleştirir.
`OmnitronProject.getTopology`, başlatma oluşturucuyla aynı uygulama tanımlarını,
altyapı çözümleyicisini, ortam önceliğini ve yığın kasa (vault) referanslarını
kullanır. Salt okunur tanılama, yakalanmış önyükleme üst verilerini ve yapılandırma
dosyalarını kullanır; uygulama önyükleme kodlarını asla içe aktarmaz veya uygulama
kaynağını derlemez. Üst veriler arka uç aktarımları boyunca korunur. Yakalanmış bir
bildirim olmadığında dosya/ortam bağımlılıkları yine gösterilir ve kapsam eksik
olarak işaretlenir. Veritabanı, Redis, S3 ve bildirilen servis uç noktalarının yanı
sıra `dependsOn` bilgilerini çıkarır. Ayrı bir çizge yapılandırması gerekmez.
Paylaşılan servisler her tüketiciden bağlantı alır; harici uç noktalar, bağımsız
çalışma zamanı kanıtı elde edilene kadar **configured / unknown** durumunda ayrı
düğümler olarak yer alır. Yerel bir loopback uç noktası, servisi ve yayımlanan
portu tam olarak tek bir sağlayıcıyı tanımladığında aynı daemon üzerindeki başka
bir projedeki paylaşılan bir konteynerle eşleşebilir. Uzak loopback adresleri kendi
fiziksel düğümlerinde kalır; belirsiz eşleşmeler yapılandırılmış uç nokta olarak
kalır. Sistem görünümü uygulamaya özgü kapsam uyarılarını görüntülediği uygulamalarla
sınırlarken, proje görünümleri yığın kapsamını korur.

Sağlayıcıları, tüketicileri ve her ilişkiyi kuran yapılandırma anahtarlarını incelemek
için bir düğüm seçip **Connections** sekmesini açın. Oklar tüketiciden sağlayıcıya
doğru yönelir; sahiplik bağlantıları **Provisioned for** etiketini taşır. Kesikli
bağımlılık bağlantıları ölçülen trafiği değil, yapılandırmayı tanımlar. Kullanıcı
bilgileri (userinfo), URL yolları, sorgu parametreleri, hash'ler ve kimlik bilgileri
bu topoloji yanıtına asla girmez. Eksik tanımlar veya kullanılamayan arka uç desteği,
eksiksizmiş gibi görünen boş bir çizge yerine eksik veri mesajı üretir.

Sistem çalışma alanı bu daemon'ın uygulamalarını ve konteynerlerini projeler
genelindeki uzak yığın gözlemleriyle birleştirir; proje çalışma alanı ise bu
envanteri daraltır. Bu bir paket izleme aracı değildir: yalnızca uygulama kodu
içinde oluşturulan keyfi bağlantılar çıkarılmaz ve geçerli yapılandırma henüz
yeniden başlatılmamış bir süreçten farklı olabilir. Yeşil bir konteyner, her
tüketicinin ona olan bağlantısını değil, kendi bildirdiği sağlığı doğrular.

CLI aynı kanıtları döndürür:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Tüketici/sağlayıcı şeritleri bağlantılar için boşluk bırakır ve dar ekranlarda tek
sütuna yeniden akar. Bir düğümü seçmek bağlantılarını vurgular; denetleyici (inspector)
ayrıca metinsel bir gösterim de sunar. Kontrol düzlemi, boş bir uygulama projesi
olarak değil, sistem çalışma alanı olarak bir kez görünür. Paket kimliği, onu
tesadüfen `omnitron` olarak adlandırılmış bir kullanıcı uygulamasından ayırt eder.

## Teknoloji yığını {#tech-stack}

| Katman | Seçim |
| ----- | ------ |
| Çatı | React 19 |
| Derleme | `@vitejs/plugin-react-swc` ile Vite 8 |
| Yönlendirme | `react-router-dom` 7 |
| Arayüz bileşenleri | `@mui/material` (Emotion) ve `@omnitron-dev/prism` paketinden seçili bileşenler |
| RPC istemcisi | HTTP + WebSocket üzerinden `@omnitron-dev/prism/netron` (`createMultiBackendClient`) |
| Grafikler | Prism `Chart` / `useChart` (gerektiğinde yüklenen ApexCharts) |
| Çizgeler | `@xyflow/react` (topoloji, bağımlılık çizgeleri) |
| Durum yönetimi | `src/stores/` altında `zustand` store'ları |
| Kod bölme | Sayfa bazında `React.lazy()`; xterm, SSH ile yüklenir; Prism bileşenleri açık alt yollar kullanır |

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
  - `pages/` — Gerektiğinde yüklenen Console bölümleri
  - `components/` — paylaşılan arayüz yapı taşları
  - `hooks/` — özel React hook'ları
  - `netron/` — Netron istemcisi ve tipli daemon servis bağlamaları
  - `auth/` — oturum, etkin izinler ve sayfa erişimi
  - `stores/` — zustand durum store'ları
  - `assets/` — simgeler
  - `utils/`
  - `stubs/` — Prism tarafından çekilen Node yerleşik modülleri için fs/path taslakları (stub)
:::

## Rota haritası {#route-map}

Kenar çubuğu ve komut paleti aynı hedefleri, izinleri ve beş görev grubunu (**Çalışma Alanı**, **Teslimat**, **Gözlemlenebilirlik**, **Altyapı** ve **Yönetim**) kullanır. Üst bilgi, etiketli bir **Komutlar** tetikleyicisi (`Ctrl/Cmd+K`) ile kullanıcı adınızı ve rolünüzü, açık tema seçeneklerini (**Açık**, **Koyu**, **Sistem temasını kullan**), **Klavye kısayolları** ve **Oturumu kapat** öğelerini gösteren bir **Hesap** menüsü sunar. Console bir okuma veya eylem çağırdığında arka plan servisi (daemon) her birini kontrol eder. Oturum açtıktan sonra bir kaynağı çalışma alanına ve genel adına göre açın. Geçersiz veya yetkisiz adresler, reddedilen sorguları yeniden yürütmeden erişilebilen ilk açılış sayfasına doğrudan bağlantı içeren bir kullanılamıyor bildirimi gösterir; kayıtlı yer imleri gezinmeden önce izinleri ve mevcut yığınları doğrular.

| Konum | Bölümler | Örnek URL'ler |
| --- | --- | --- |
| Sistem | Projeler, Düğümler, Yedekler, SSH çalışma alanı, Dosyalar, İzler, Uyarılar, Erişim, Denetim, Sistem, Ayarlar ve Sahip kurtarma | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proje | Uygulamalar ve Yığınlar | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Her ikisi | Genel Bakış, Agent Studio, Akışlar, Sürümler, Dağıtımlar, İşlem Hatları, Günlükler, Metrikler, Topoloji, Konteynerler ve Pano Oluşturucu | `/` ve `/projects/reports`, `/flows` ve `/projects/reports/flows`, `/metrics` ve `/projects/reports/metrics?stack=dev` |

Yerel bir proje uygulaması, kendi projesinin **Uygulamalar** bölümünde açılır. Uzak bir dağıtım, onu bildiren yığını açar. Bağımsız bir süreç denetleyiciye aittir ve sistem **Genel Bakış** sayfasından incelenebilir. Bir hesabın bir süreci inceleme izni ile onu başlatma veya durdurma izni ayrı ayrı kontrol edilir.

## Sayfa sayfa {#page-by-page}

### Genel Bakış {#dashboard}

Uzak bir düğümde gözlemlenenler dahil olmak üzere uygulamalarını görmek için bir proje ve yığın seçin. Sistem çalışma alanında envanter bu arka plan servisinin süreçlerini kapsar. Özet, çevrimiçi uygulamaları ve çalışan yığınları sayar; seçim için bildirilen CPU ve yerleşik bellek (resident memory) değerlerini toplar.

**Süreç** ve **Sağlık** sütunlarını birlikte okuyun. Bir uygulama, sağlık yoklaması başarısız olurken çevrimiçi olabilir. **Sağlık bilinmiyor**, denetleyicinin herhangi bir gözlemi olmadığı anlamına gelir. Doğrulanmış arızalar ve performansı düşmüş uygulamalar ilk sırada görünür. Tabloyu daraltmak için uygulama arama alanını (**Uygulamaları filtrele**, Escape tuşu odağı koruyarak temizler) **Dikkat gerektiriyor** seçeneğiyle birlikte kullanın. Durdurulmuş uygulamalar yer tutucu sıfır CPU, bellek, çalışma süresi ve yeniden başlatma sayılarını gizler; **Kaynak dağılımı** yalnızca çevrimiçi uygulamaları kapsar. URL projede artık bulunmayan bir yığını seçerse, Genel Bakış **Tüm yığınları görüntüle** düğmesiyle bir uyarı gösterir. **Metrikler** sayfasına sistem çalışma alanından da doğrudan bağlantı verilir. Uygun erişimle, yerel bir ad o uygulamayı, uzak bir ad ise onu bildiren yığını açar.

Seçimdeki en yüksek altı CPU veya bellek ölçümünü karşılaştırmak için **Kaynak dağılımı** bölümünü genişletin. Console 0.4.13 sürümünden itibaren başlık ve açma oku tek bir geçiş düğmesini paylaşır. Klavye kullanıcıları Tab ile odaklanabilir ve Enter veya Boşluk tuşuyla açıp kapatabilir. Ölçek en büyük ölçümü takip eder. Birden fazla çekirdek kullanıldığında CPU %100'ü aşabilir. Başarısız bir yenileme kaynağı belirtir ve mevcut son ölçümleri korur. İlk başarılı envanter okumasından önce Console hatayı gösterir ve **Yeniden dene** seçeneğini sunar. Periyodik yoklama gizli bir sekmede duraklatılır.

### Uygulama listesi ve ayrıntıları {#apps-list--detail}

Bir projede **Uygulamalar** bölümünü açın. Her satır bir dağıtımı ve yığınını, süreç durumunu, gözlemlenen sağlığını, örnek sayısını, PID'yi, çalışma süresini, CPU'yu ve belleği tanımlar. Uygulama veya yığın adına göre arama yapın ya da süreç durumuna göre filtreleyin. Bu filtreleri temizlemek, seçili yığın içindeki envanteri geri yükler.

Yerel bir uygulama için **Genel Bakış**; süreç ölçümlerini, bildirilen süreç havuzlarını ve sağlık kontrollerini gösterir. **Günlükler**; günlük kayıtlarını ve seviye filtrelerini gösterir, doğrudan seçili çalışma zamanı için açılır ve geri döndüğünüzde önceki liste filtrelerinizi korur. **Metrikler** açıldığında geçmişini yükler. İlgili izinlere sahip operatörler durdurulmuş bir uygulamayı başlatabilir, çalışan bir uygulamayı yeniden başlatabilir veya durdurabilir ya da gözlemleri yenileyebilir. Her satır, tam nitelikli uygulama tanıtıcısını (handle) doğrular ve tanıtıcı başına eşzamanlı bir devam eden işlem kilidi tutar; böylece tek bir süreç üzerindeki eşzamanlı tıklamalar komutları çoğaltamazken diğer satırlar yanıt vermeye devam eder; hatalar o proje, yığın ve tanıtıcı kapsamıyla sınırlı kalır. Bir komut zaman aşımına uğrarsa veya RPC onayını kaybederse Console, hatayı kesinmiş gibi bildirmek yerine yeniden denemeden önce süreci kontrol etmenizi önerir ve envanteri yeniler. Uzak yaşam döngüsü eylemleri hedef yığına aittir.

### Yığınlar {#stacks}

**Yığınlar**, çalışma zamanı durumu, çevrimiçi ve yapılandırılmış uygulamalar ile düğüm sayısı dahil olmak üzere geçerli kapsam için kartlar gösterir.

Çalışma zamanını incelemek için bir yığını açın. Özet; hazır olma durumunu, kapsamı (uygulama envanteri kısmi olduğunda `X/Y nodes observed` dahil), çoğaltma sağlığını (bir düğüm güncel bir kuyruğa sahip olsa bile önem derecesi veya son hata bildirdiğinde `Check replication on N node(s)` uyarısını işaretleyerek) ve gözlemlenen herhangi bir arıza veya koruma sorununu (`Not ready`) gösterir. **Çalışma Zamanı**, uygulamaları ve altyapıyı, istenene kadar PID, çalışma süresi ve tek örnek sütunlarını daraltılmış halde tutan **Süreç ayrıntıları** anahtarıyla birlikte listeler. **Sürümler ve geçmiş**, açıldığında başlatma kanıtlarını ve kaydedilen sonuçları tembel olarak yükler ve sürüm durumunu yalnızca etkinken yoklar. **Yapılandırma**, bildirimi ve altyapı ilkesini gösterir. İzin verilen bir değişikliğe sahip operatörler için bu sekme **Yapılandırma ve eylemler** adını alır. Başlatma, dağıtma ve durdurma işlemleri normal inceleme ve yetkilendirme yollarını kullanır.

Doğrulanmış imzalı bir durdurmaya sahip yığın, operatörlere **Kurulu uygulamaları sürdür** seçeneğini sunar. Ayrıntı sayfası her hedefin alındısını, onaylanan uygulamalarını ve başarısızlık nedenini gösterir. Kısmi bir kurtarma veya eski bir alındıdan sonra **Yeni durdurmayı incele…**, yeni bir inceleme için envanteri açar. Bkz. [Kurulu uygulamaları sürdür](./projects.md#resume-installed-applications).

Bir yığın kartında veya ayrıntı sayfasında bulunan **Tanıla**, isteğe bağlı bir hazırlık raporu açar. Başlatma işleminden ayrıdır: asla servis sağlamaz, uygulama başlatmaz, konteyner sağlık komutlarını çalıştırmaz veya geçiş (migration) uygulamaz. İlerleme göstergesi hemen görünür; sonuçlar bir gözlem zamanı, tekil nedenler ve sonraki eylemleri içerir. **Dikkat gerektiriyor**, doğrulanmış kontrolleri gizler. Başarısız bir yenileme önceki raporu korur ve eski olarak işaretler.

Rapor; **Doğrulandı**, **Planlanan değişiklik**, **Engellendi** ve **Doğrulanmadı** durumlarını ayırt eder. Mevcut olmayan bir PostgreSQL konteyneri planlı bir oluşturma olabilir; başka bir yığına ait bir ad veya dolu bir bağlantı noktası ise engelleyicidir. Eksik imajlar çekilmeyi (pull) gerektirir; eksik adlandırılmış birimler (named volumes) boş olarak başlatılır. Eksik bağlama noktaları (bind mounts), kullanılabilir boş bir yapılandırma dizini olarak ele alınmak yerine başlatmayı engeller.

Salt okunur tanılama, kayıtlı önyükleme bildirimlerini ve geçerli statik uygulama yapılandırmasını kullanır. Eksik veya değişmiş bildirimler doğrulanmamış olarak kalır. Yöneticiler, güvenilir proje kodunu yalıtılmış süreçlerde açıkça içe aktaran **Bildirimleri yenile…** seçeneğini kullanabilir ve ardından tanılamayı tekrarlayabilir. Bu, raporu görüntülemekten bağımsız bir izindir.

İlk uygulama yerel Docker önkoşullarını kontrol eder. Uzak yığınlar için yapılandırmayı ve yerleşimi doğrular ancak hedef ana bilgisayar önkoşullarını açıkça doğrulanmamış bırakır; bu iş istasyonunun Docker'ını asla uzak bir düğüm için kanıt olarak kullanmaz. Tamamlayıcı RPC ve ana bilgisayar servisi kanıtları için Düğümler tanılamasını ve `omnitron infra inspect project/stack` komutunu kullanın. Veritabanı kimlik bilgileri, şema, geçişler ve başarılı uygulama başlatma bu kontrolün kapsamı dışındadır.

Yığın ve uygulama oranları sırasıyla **çalışan / yapılandırılmış** ve **çevrimiçi / yapılandırılmış dağıtımlar** anlamına gelir. Çalışan bir uzak yığına ve durdurulmuş bir yerel yığına sahip bir proje `1/2 stacks`, her iki yığında da bildirilen altı uygulama ise `6/12 apps` gösterir. Yalnızca yerel yığını seçmek `0/1` ve `0/6` verir. Alt bilgi ve pano, yığınları ve uygulamaları aynı envanter yanıtından okur; geç gelen yanıtlar başka bir çalışma alanının sayaçlarının yerini alamaz. Başarısız gözlemler, sayılarını eski işaretiyle korur. Çalışma alanı menüsü, gözlemlenmemiş durumu canlı gibi sunmak yerine etkin olmayan projeler için yapılandırılmış yığın toplamlarını gösterir.

Yerel bir yığının sürüm kartı, kalıcı seçimini **Sonraki başlatma için sürüm** olarak etiketler. Bir sürümü kontrol etmek için **Sürümü dağıt…** öğesini açın. **Sürümü hazırla**, bakım penceresinden önce dosyalarını doğrular. Adayın bildirimleri eksik veya eskiyse, bir yönetici o sürüm ve yığın için **Bildirimleri güncelle…** seçeneğini seçebilir. İletişim kutusu yakalama sonrasında kabulü yeniden kontrol eder. Mevcut süreçlerinin durdurulması gerektiğinde **Yığını incele** hedefi açar. Onaylanmış bir durdurmanın ardından **Dağıt**, seçilen kodu başlatır. **Çalışma ağacını kullan…**, kaynak koddan başlatmaya izin veren durdurulmuş yerel yığınlarda görünür. Yığını kayıtlı dizininden başlatır ve gelecekteki yeniden başlatmalar için seçimi değiştirir.

**Durdurmayı incele…** içinde yalnızca uygulamaları durdurmak için **Altyapıyı koru** seçeneğini etkinleştirin. Onay düğmesi **Uygulamaları durdur** olur ve envanter korunan kaynakları **Korunan konteynerler** olarak etiketler. Seçenek kapalıyken **Yığını durdur**, uygulama çıkışından sonra listelenen **Kaldırılacak konteynerler** öğelerini kaldırır. Mod değiştirmek önceki incelemeyi atar ve yeni bir özet (digest) alır; yedek inceleme yüklenirken, eksik kaldığında veya denetleyici tarafından desteklenmediğinde onay devre dışı kalır. Bir izleyici aynı envanteri inceleyebilir ancak her iki durdurma işlemini de yürütemez. Korunan konteynerler, uygulama durumu **Durduruldu** olduğunda bile çalışma zamanı tanılamasında görünür kalır. Her iki mod da seçilen sürümü temizlemez ve her ikisi de açık bir başlatma yapılana kadar otomatik uygulama sürdürmeyi devre dışı bırakır.

Seçilen kimlik (ID) başlatma niyetidir. Güncel uygulama sağlığı ve sahipten (owner) gelen herhangi bir sürüm kanıtı gerçek yürütmeyi tanımlar. Bir aktarım kaydı veya seçilen bir kimlik tek başına çalışan her sürecin o sürümü yüklediğini kanıtlayamaz. CLI ve veri kurtarma sınırları için bkz. [Yerel bir yığını sabitle](./releases.md#pin-a-local-stack).

### Günlükler {#logs}

Genel görüntüleyici, yerel ve çoğaltılmış uygulama günlüklerini içerir. Tam bir uygulama
tanıtıcısı ve isteğe bağlı olarak kayıtlı bir uzak düğüm seçin. Varsayılan olarak
arka plan servisi günlüğü gösterilir; **Tüm Uygulamalar** seçildiğinde bu uygulama filtresi kaldırılır.

**Düğümler → Tanılama → Bu düğümde çalışan → Günlükler**, hem uygulamayı
hem de kayıt defteri düğümünü `/logs?app=…&node=…` adresine taşır. Bu özellik,
üretim projesi yerel makinede kayıtlı olmayan uygulamalar için de çalışır. Aynı tanılama
ekranı, her uygulamanın sağlık kararını ve tekil kontrollerini süreç durumundan
ayrı olarak gösterir: çevrimiçi bir süreç yine de sağlıksız bir posta kuyruğuna sahip olabilir.

Tanılama; RPC aktarımını, kimlik doğrulamayı, sinyal (heartbeat) güncelliğini ve yeniden deneme zamanlamasını, çoğaltma birikiminden ve onaylardan ayrı olarak raporlar. Okuma hataları, boş bir kuyruk veya incelenmemiş bir düğüm gibi görünmek yerine kendi nedenini korur. Geçmiş onarımları doğrulanan ve geri yüklenen sayıları ayrı ayrı gösterir; okunamayan bir mutabakat günlüğü uyarı olarak kalır. Aynı yorumlama `omnitron node check <id>` komutuyla da kullanılabilir; bkz. [operasyonel tanılama](./diagnostics.md#rpc-connection-and-replication).

Tanılama, çoğaltma kanalını isteğe bağlı telemetri aktarımından ayırır.
Güncellenmiş her düğüm aktarım gözlemini dışa aktarır: bir denetleyici yerel bir
veritabanı toplayıcısı bildirebilir; bir çalışan düğüm ise açıkça **uygulanamaz** bildirimi yapar ve
kalıcı çoğaltmayı işaret eder. Eski bir arka uçta eksik olan bir uç nokta,
kimlik doğrulama ve bağlantı hataları gibi **kullanılamıyor** durumunda kalır. CLI ve Console aynı
sözleşmeyi yorumlar; veri yokluğu hiçbir zaman uydurma bir sağlıklı veya sıfır kayıplı okuma değerine dönüşmez.

Canlı mod `OmnitronLogs.streamLogs` uç noktasını yoklar; zaman aralıkları ve eski sayfalar
`queryLogs` kullanır. Her ikisi de aynı düğüm, uygulama, seviye ve etiket filtrelerini uygular.
Geçmiş sayfalama hem `from` hem de `to` sınırlarını dondurur ve her sayfada sınır
satırını yeniden okur; geçmiş, imlecin altında kayarsa Console girdileri atlamak veya
yinelemek yerine sayfayı yenilemenizi ister. Filtreleri temizlemek, seçili
proje ve yığın URL parametrelerini korur. Uygulama, düğüm ve ileti araması görünür kalır. **Filtreler**; etiketleri,
seviyeleri, zaman aralıklarını ve kopyalanabilir CLI komutunu genişletir; sayacı, daraltılmış
durumdayken bile etkin gelişmiş filtre gruplarını gösterir. Bu paneli daraltmak sorguyu sıfırlamaz.
İletiler dar ekranlarda ayrı bir satır kaplar ve yapılandırılmış meta verisi olmayan girdiler
dahil olmak üzere Enter, Space veya işaretçiyle genişletilebilir. Metin ve önem derecesi renkleri
etkin açık veya koyu temayı izler.
Arama, depolanan kayıtlardaki düz ileti metniyle eşleşir. Seviye filtresi, canlı ve geçmiş görünümlerde seçilen her seviyeyi birebir eşleştirir. Kaynağı tanınabilir bir önem derecesi sağlamayan iletileri bulmak için `unknown` seçeneğini kullanın. Uzak bir düğümde aynı seçimi yapmak için `omnitron logs <app> --node <node> --level unknown` komutunu kullanın. `--level warn` gibi sıralı bir CLI filtresi daha yüksek önem derecelerini de içerir. Kaynak düğümünü, yapılandırılmış meta verileri incelemek ve—bir `traceId` mevcut olduğunda—günlük filtrelerinizi kaybetmeden doğrudan **İzler** bölümündeki o dağıtık ize atlamak için bir satırı genişletin.

Kopyalama denetimi, seçili uygulama/düğüm kapsamı için `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
komutunu sağlar. Arama, seviye ve zaman filtreleri bu temel komuta
dahil edilmez; CLI `--grep` seçeneği bir düzenli ifadedir. Seçili çalışma alanını
kaybetmeden etkin günlük filtrelerini temizlemek için **Filtreleri temizle** seçeneğini kullanın.

Rolü `OmnitronTelemetry.previewReset` ve `OmnitronTelemetry.resetHistory`
izinlerini içeren yöneticiler **Günlükler** sayfasında **Geçmişi sıfırla** seçeneğini de görür.
Onay işlemi, yazılan bir onay ifadesiyle (`RESET LOGS` veya `RESET BOTH`) Prism'in `ReviewDialog`
bileşenini kullanır ve onay yanıtı kaybolursa [`omnitron telemetry reset`](./cli.md#telemetry-reset)
komutuyla uyumlu olarak **Denetim kaydını kontrol et** seçeneğini sunar.

### Metrikler {#metrics}

**Metrikler**, CPU ve yerleşik bellek için 5 dakikalık, 15 dakikalık ve 1 saatlik pencerelerle
Prism grafiklerini kullanır. Dilimler sırasıyla 10 saniyelik, 30 saniyelik ve 1 dakikalık
ortalamalardan oluşur. Zaman etiketleri tarayıcının yerel saat dilimini kullanır; bayt değerleri
ikili birimleri (KiB, MiB, GiB) kullanır. CPU %100 ile sınırlandırılmamıştır.

Sistem çalışma alanında kartlar denetleyicinin süreçlerini özetler. Bir projede ise **Uygulamalar** ile aynı envanteri kullanarak seçili yığınlardaki uygulamaları sayar. Geçmişler metrik, uygulama ve
raporlayan düğüm kimliğini korur. Uzak yığın takma adları yığın dağıtımlarından
ve düğüm kayıt defterinden çözümlenir; başka bir makinedeki eşleşen bir uygulama adı
dahil edilmez. Uygulama toplamları varsayılandır; alt süreç satırları isteğe bağlıdır ve
üst toplamlara eklenmemelidir.

- Bir seri etiketini gizlemek/göstermek için işaretçi veya klavyeyle seçin ve etiketlenmiş CPU ile bellek kaynaklarını doğrudan karşılaştırın (mobil görünüm alanlarında erişilebilir kompakt okumalar dahil).
- **Veri**, en son değer, ortalama, tepe değeri, örnek sayısı ve son örnek zamanını gösteren
  klavyeyle kaydırılabilir bir tablo açar. Ortalama ve tepe değeri, ham olay düzeyindeki
  uç değerleri değil, döndürülen dilimleri tanımlar.
- Eksik dilimler çizgiyi keser. Boş bir pencere ile başarısız bir sorgu farklı
  durumlara sahiptir; başarısız yenilemeler önceki grafiği görünür bir uyarıyla birlikte korur.
- **Canlı**, 10 saniyelik yoklamayı denetler. Elle yenileme kullanılabilir kalır. Kapsam
  veya pencere değiştirildiğinde, Canlı duraklatılmış olsa bile bu seçim bir kez yüklenir.
- Günlük alımı açıkça arka plan servisi genelindedir. İsteğe bağlı **Günlük deposu** paneli,
  seçili zaman penceresinden bağımsız olarak tüm projeler için kümülatif sayıları gösterir.
  Depo taraması yalnızca panel genişletilmişken ve otomatik olarak dakikada en fazla bir kez çalışır.
- `OmnitronTelemetry.previewReset` ve `OmnitronTelemetry.resetHistory`
  izinlerine sahip yöneticiler, denetleyici metrik geçmişini önizlemek ve kesmek için
  (`ReviewDialog` içinde `RESET METRICS` veya `RESET BOTH`) **Metrikler** bölümünden
  **Geçmişi sıfırla** seçeneğini açabilir; yanıt bilinmiyorsa **Denetim kaydını kontrol et**
  seçeneği kullanılabilir.

Paneller oluşturmak için her iki çalışma alanında da [Pano Oluşturucu](#dashboard-builder) aracını kullanın.
CPU ve bellek grafikleri, projenin **Metrikler** sayfasıyla aynı saklanan gözlemleri kullanır.

### Topoloji {#topology}

**Çalışma Alanı** eylemi [hedef düzenleyiciyi](./topology.md) açar: sürümlü taslaklar,
yerleşim doğrulaması, bağlantı kanıtları ve gözden geçirilmiş kabul. Kabul edilen hedefler
dağıtım ve yeniden başlatma yapılandırmasından ayrıdır; çalışma zamanı geçişleri
düzenleyici tarafından yürütülmez.

`/topology`, `OmnitronProject.listStacks`, `OmnitronProject.getTopology`,
`OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` ve
`OmnitronInfra.listContainers` üzerinden oluşturulan bir dağıtım diyagramıdır. Seçili
yığının makinelerini, uygulamalarını, sağlanan hizmetlerini ve ağ geçidini gösterir.
Kenarlar gözlemlenen ağ trafiğini değil, bildirilen hizmet sahipliğini/bağımlılıklarını
temsil eder. Eksik bir okuma açıkça etiketlenir.

Grafik, her dağıtımı pencereye sığacak şekilde küçültmek yerine okunabilir bir ölçekte
(tek bir kart sığdığında %100) açılır. Kompakt Prism kartları bir ad,
durum ve temel okumaları gösterir; süreç listeleri, imaj tanımlayıcıları ve tam yapılandırma
denetçide kalır. Bağımlılık grafikleri, net bir yönlendirme oluğuna sahip tüketici/sağlayıcı şeritleri kullanır;
dar ekranlarda tek sütuna dönüşürler. Bağımlılık kanıtı olmayan grafikler
kompakt bir ızgara kullanır. Bağlantılar denetçisi her bağlantının kanıtını açıklar.

Araç çubuğu düğüm araması, grafik ve liste görünümleri, yakınlaştırma, yerleşim kilidi,
tam ekran ve yenileme işlevlerini sağlar. **Grafiği sığdır** her düğümü gösterir. Okunabilir
bir ölçeğe dönmek için yüzde değerine tıklayın. Kaydırmak için tuvali sürükleyin, yakınlaştırmak için
kıstırma hareketi yapın veya kaydırırken Ctrl/Command tuşunu basılı tutun. Tuval odaktayken
ok tuşları kaydırır, `+` ve `-` yakınlaştırıp uzaklaştırır, `0` grafiği sığdırır ve `1` okunabilir görünümü geri yükler.
Mini harita görünüm alanının çevresinde bir iç boşluğa sahiptir ve bir denetçi açıkken dahil olmak üzere
tuvalde yeterli alan olduğunda görünür.

Yeniden konumlandırmak için bir kartı sürükleyin. Odaklanılan bir kart ok tuşlarıyla hareket eder.
Daha uzağa taşımak için Shift tuşunu basılı tutun. **Düğüm konumlarını kilitle** yanlışlıkla hareket ettirmeyi önler.
Yerleşimler, seçili proje ve yığın için bu tarayıcıda yoklamalar ve yeniden yüklemeler boyunca
kalıcı olur. **Düğümleri düzenle** bu yerleşimleri temizler ve duyarlı düzeni geri yükler.
Bir düğümü aramak veya seçmek onu okunabilir bir ölçekte görünüme getirir. Bir kartı taşımak yalnızca haritadaki konumunu değiştirir.

Bildirilen bağlantılar farklı bağlantı noktaları kullanır ve araya giren kartların etrafından kıvrılır.
Paylaşılan bağımlılıklar ayrı hatlar kullanır. Aynı sütundaki kartlar arasındaki bağlantılar
yanlarındaki boş alanı kullanır. Geniş tuvaller dağıtım gruplarını yan yana yerleştirir.
Dar ekranlar tek sütun sunar. Doğrudan bağlantılarını vurgulamak için bir düğüm seçin veya bunları yalıtmak için
**Bağlantılara odaklan** seçeneğini kullanın. Kayıtlı kanıtlar için **Bağlantılar** sekmesini açın. Bir kart bir
rotayı engelliyorsa ilişkisi bu listede erişilebilir kalır.

Bir düğüm seçmek, geniş pencerelerde grafiğin yanında bir denetçi, dar pencerelerde ise
bir kalıcı sayfa (modal sheet) açar. Prism sekmeleri kullanılabilir genel bakış, bağlantılar, yapılandırma, metrikler
ve günlükleri sunar. Yerel uygulamalar için CPU/bellek geçmişi, çekmece açıldığında uydurulan
örneklerden değil, metrik servisinden gelir. Okumalar yoklamayla güncellenir; kapsam değiştirmek
eski seçimi temizler. Bilinmeyen ana makine kapasitesi gösterge olarak işlenmez.
Yerel yaşam döngüsü denetimleri Console izinlerini izler; uzak uygulamalar sahip oldukları yığın üzerinden yönetilmeye devam eder.

### Konteynerler {#containers}

Omnitron çalışma alanındaki `/containers`, kontrol düzlemi ve atanmamış konteynerler dahil bu denetleyicinin Docker envanterini gösterir. Bir projede **Tüm yığınlar**, o projeye ait yerel konteynerleri gösterir ve uzak yığınlarına bağlantılar sunar. Yerel bir yığın seçimi, tabloyu kayıtlı sahiplik etiketleriyle daraltır. **Yerel toplam** ise bu kapsamdaki satır sayısını belirtir.

Uzak veya küme yığını seçildiğinde, yığın detay sayfasındaki gözlemlerle aynı şekilde düğüme göre gruplanmış salt okunur altyapı görüntülenir. Kullanılabilir her satır servisi ve konteyneri; bildirilen bağlantı noktaları, yaşam döngüsü, sağlık durumu ve kurulumuyla birlikte gösterir. Bir düğüm boş envanter bildirebilir. Kullanılamayan bir envanter, kapsamını ve bildirilen varsa nedenini gösterir. Çalışma zamanı durumu henüz gözlemlenmemiş bildirimleri incelemek için **Yapılandırılmış servisler** bölümünü genişletin.

Doğrudan giriş yapıldığında, eksik yığın konumları paylaşılan proje deposu üzerinden yüklenir. Bilinmeyen konumlar bir yükleme durumu gösterir; başarısız okumalar hatayı açıklar ve Yeniden Dene seçeneği sunar. Sayfa, kullanılamayan yığın üst verilerini hiçbir zaman uzak yığın bulunmadığının kanıtı olarak değerlendirmez. Sürekli yenileme durum çubuğu tarafından yönetilir ve eşzamanlı okuyucular tek bir isteği paylaşır.

Envanter; gözlemlenen durumu, imajı, sağlık durumunu, yayımlanan bağlantı noktalarını ve kapsamı gösterir. **Bildirilmedi** ifadesi sağlık durumunun doğrulandığı anlamına gelmez. Bir satırdan günlükleri inceleyebilirsiniz. Başlatma, durdurma, kaldırma ve günlük yükleme işlemleri her değişikliği incelenen konteynerin tam Docker kimliğine (`expectedContainerId`) bağlar, etkilenen konteyner üzerinde ilerlemeyi gösterir ve eşzamanlı mükerrer işlemleri engelleyerek bayat bir tıklamanın yeniden oluşturulmuş bir konteyner üzerinde işlem yapmasını önler. Bir yaşam döngüsü isteğinden sonra Console, başka bir eylemi etkinleştirmeden önce gözlemlenen envanteri yeniler. Zaman aşımı veya bağlantısı kesilen bir RPC, onayın alınamadığı anlamına gelir: işlem zaten tamamlanmış olabilir. Console bu belirsizliği gösterir ve değişikliği asla otomatik olarak yeniden yürütmez. Yenileme de başarısız olursa, tablo son envanteri ayrı bir okuma hatasıyla birlikte korur; yeniden denemeden önce mevcut durumu inceleyin. Diğer hatalar bildirilen nedenlerini korur. Yaşam döngüsü eylemleri yine de rollere ve sahipliğe tabidir. **Salt okunur** göstergesi küme veya platform kısıtlamalarını açıklar; nedeni incelemek için üzerine odaklanın.

### Dağıtımlar {#deployments}

Projeler genelindeki aktarımları ve kayıtlı başlatmaları görmek için sistem çalışma alanında **Dağıtımlar**'ı açın. Tabloyu daraltmak için bir proje veya yığın seçin. Sahibi bilinen kayıtlı bir yığın, o projenin yığınına bağlantı verir. Mevcut durumunu incelemek için **Yığınlar**'ı, bir derleme seçmek için **Sürümler**'i veya tam olay geçmişi için **Denetim**'i açın.

Varsayılan tablo, yığın başına en son kaydedilen başlatmayı; kaydedilmişse kaynağı, aktörü ve sürümüyle birlikte gösterir. Bu kayıt, şu anda neyin çalıştığını kanıtlamaz. Ayrı olan eski uygulama tablosu, istenen sürüm etiketleri ve başarı durumları bir yapıt dağıtımı doğrulamayan daha eski kayıtları korur. Eski değişiklik yolu hem RPC'de hem de Console'da devre dışı bırakılmıştır; dağıtım veya önceki bir sürüme geri dönüş için sürüm/yığın iş akışını kullanın.

Aktarım gözlemleri, içe aktarılan yapılandırmalar dahil olmak üzere seçilen projeyi ve yığını izler. Her satır düğümü, uygulamayı, son aşamayı ve tanılama mesajını gösterir. **Aktarım ayrıntıları**, işlem kimliğini, gözlem zamanını ve varsa sürüm kimliğini sunar. Bayat veya kesintiye uğramış bir gözlem, tamamlanma durumunun bilinmediğini gösterir. Daha eski denetleyiciler, ayrı bir genişletilebilir listeye sahip ilişkilendirilmemiş gözlemler döndürebilir. Sayfa yalnızca mevcut kullanıcı için izin verilen görünümleri ister. CLI aynı gözlemleri `omnitron stack progress` aracılığıyla sunar.

### Uyarılar {#alerts}

Tüm çalışma alanlarındaki uyarıları görüntülemek için genel gezinme menüsünden **Uyarılar**'ı açın. Durum çubuğu tetiklenen bir uyarı sayısı gösterdiğinde, doğrudan `/alerts#firing` adresindeki **Etkin Uyarılar** bölümüne gitmek için bunu seçin. Bu işlem bir proje çalışma alanından da çalışır. Durum çubuğu bağlantısı; uyarı özetini, etkin uyarıları ve kuralları okuma izni gerektirir.

Masaüstü ve sesli bildirimler etkin uyarı okuma iznini kullanır. İlk başarılı okuma, halihazırda tetiklenmiş olanları kaydeder. **Ayarlar**'da seçilen önem düzeyinde veya daha yüksek düzeydeki sonraki uyarılar, arka plan sekmesi dahil herhangi bir sayfadan size bildirim gönderebilir. Erişimin iptal edilmesi veya oturumun kapatılması bekleyen okumaları atar. Yeni yetkilendirilen bir oturum kendi etkin uyarı listesiyle başlar.

Etkin liste; önem dereceleri, mesajları ve tetiklenme zamanlarıyla birlikte en son tetiklenen 100 adede kadar uyarıyı gösterir. Onaylanan bir uyarı, çözülene kadar listede kalır. Siz bağlantıyı açmadan önce uyarılar temizlenirse, bölümde etkin uyarı bulunmadığı gösterilir. Bir uyarıyı onaylamak ve kuralını düzenlemek ilgili izni gerektirir; kural güncellemeleri ve silme işlemleri iyimser bir `expectedRevision` değeri iletir, böylece eşzamanlı düzenlemeler sessizce birbirinin üzerine yazmak yerine temiz bir şekilde başarısız olur.

Birleştirilmiş bir **Bildirimler** çekmecesi (Prism'in `NotificationCenter` bileşeniyle oluşturulmuştur), uyarı ve akış bildirimlerini tek bir akışta bir araya getirir ve `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` ve `daemon.inbox_changed` anlık olayı üzerinden sekmeler arasında hesap başına özel okundu bilgilerini senkronize eder. İnceleme iletişim kutuları Prism'in `ReviewDialog` bileşenini kullanır; böylece uzun envanterler kaydırılırken başlıklar ve onay eylemleri görünür kalır.

### Ardışık Düzenler {#pipelines}

Tanımları düzenlemek için **Ardışık Düzenler**'i, kayıtlı bir çalıştırmanın adımlarını incelemek için **Çalıştırmalar**'ı açın. Seçilen çalışma alanı, tanımları mevcut hedeflerine göre, çalıştırmaları ise kabul sırasında kaydedilen hedeflere göre filtreler; çalıştırmaları doğrudan arayabilir ve her çalıştırmanın orijinal otomasyon adını hedef kapsamıyla birlikte inceleyebilirsiniz. Birden fazla yığında hedefleri bulunan bir tanım, eşleşen her çalışma alanında görünür. Yalnızca bir projeye sahip eski bir alındı, o proje için **Tüm yığınlar** altında görünür. Kesintiye uğramış bir çalıştırmada hedefi denetlemek için **Uzak alındıları incele**'yi veya incelenen işi sürdürmek için **Kalan adımlara devam et**'i kullanın.

### İzler {#traces}

`/traces`, `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` ve `OmnitronTraces.getServiceMap` tarafından desteklenen sistem kapsamlı dağıtık iz görüntüleyicisidir. Bir günlük kaydının `traceId` değerinden gezinmek, gezinme bağlamını korurken eşleşen izleri doğrudan tek bir sorguda açar ve yükler. Hem liste hem de servis haritası RPC'leri, 15 saniyelik bir yoklama döngüsünde `Promise.allSettled` aracılığıyla paralel olarak çalışır (araç çubuğu düğmesi veya `R` ile manuel yenileme desteklenir); böylece bir uç noktadaki hata diğer görünümü karartmadan bir uyarı gösterir.

Son iz listesini (`AdminDataTable` üzerinden sayfalanan en fazla 50 eşleşen iz) **Servis**, **İşlem** ve **Min. süre (ms)** ölçütlerine göre filtreleyin veya tek tıklamayla tüm filtreleri sıfırlayın. Bir iz satırını genişletmek; her bir span'ın servisini, işlemini, göreli zaman çizelgesi çubuğunu, süresini ve `ok` / `error` durum etiketini gösteren **SpanWaterfall** hiyerarşisini açar. Listenin yanında yer alan **Servis Haritası**, kaynaktan hedefe çağrı sayılarını, ortalama gecikmeyi ve hata yüzdesini (hata oranı %5'i aştığında vurgulanır) tablolar.

### Düğümler {#nodes}

`/nodes` — filo düğüm envanteri. Düğüm başına:
- Durum, ana bilgisayar adı, son görülme zaman damgası.
- Çalışma süresi çubuğu (`getUptimeBar` tarafından desteklenen 90 günlük yeşil/sarı/kırmızı segmentler).
- En son kaydedilen sağlık denetimi zamanı, daha yavaş olan geçmiş toplamasından bağımsız olarak düğüm durumuyla birlikte yenilenir. Kullanılamayan bir geçmiş okuması son kanıtı korur ve bir uyarı gösterir.
- SSH bağlantı testi.
- Düğüm başına eylemler: boşalt, kaldır, düzenle.
- Bir düğümün ana bilgisayarını, SSH bağlantı noktasını, kullanıcısını veya kimlik doğrulama yöntemini düzenlemek, girilmiş tüm SSH kimlik bilgisi taslaklarını temizler ve yeni hedef için listelenen bir anahtar veya parola açıkça seçilene kadar **Kaydet** düğmesini engeller; keşfedilen anahtarlar hiçbir zaman otomatik seçilmez. Bir düğümü yeniden adlandırmak, depolanmış kimlik bilgilerini korur. Şifreli bir anahtarı değiştirmek, yeni bir parola ifadesi girilmesini veya depolanan parola ifadesini kaldırma seçeneğinin açıkça işaretlenmesini gerektirir. Anahtar keşif erişiminin kaybedilmesi yalnızca anahtar ve parola ifadesi alanlarını temizler.
- **Tanıla**; küme katılımını, sağlıksız düğüm uygulamalarını (eski başarılı sonuçları güncelmiş gibi sunmak yerine bayat hazırlık denetimlerinin süresini dolmuş sayarak) ve o arka uç tarafından duyurulan alıcı işlemlerini raporlar; kapsamlı tanılamalar incelenirken sağlıksız düğüm filtreleri odağı korur. Daha eski bir arka plan programından eksik kalan katılım kanıtı bilinmiyor olarak gösterilir.

**Düğümler → Yönetilen arka uç güncellemeleri** bölümünde bir yönetici, derlemeyi ve sunucu sırasını seçer. **Denetleyici kataloğundan hazırla**, her sunucuya eşleşen mühürlü bir çalışma zamanı dağıtır. Hazırlık hemen bir bağlantı döndürür ve yeterlilik ilerlemesini gösterir. **İncelenen planı uygula**'yı seçmeden önce her sunucunun adayını, sahibini ve geri alma hedefini inceleyin. Görüntüleyiciler, nelerin tamamlandığını ve yürütmenin nerede durduğunu görmek için alındıyı yeniden açabilir. Yapıt hazırlama, CLI komutları ve kurtarma için [filo devri](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) belgesine bakın.

### Yedeklemeler {#backups}

Değişiklik çalıştırmadan yedekleme kapsamını, arşiv kayıtlarını ve işlem alındılarını incelemek için **Altyapı → Yedeklemeler**'i (`/backups`, sistem kapsamı) açın. Sayfa, `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` veya `OmnitronBackups.listOperations` izinlerinden en az birini gerektirir. Her sekme açılışta manuel bir **Yenile** düğmesiyle bağımsız olarak yüklenir ve bir okuma başarısız olursa önceki satırları gizler:

- **Kapsam** (`getBackupStatus`): kabul duraklatma veya onaylanmamış işlem uyarıları, yapılandırılmış zamanlamalar (sonraki çalıştırma, son geçiş sonucu, hatalar, atlanan ve hariç tutulan sayıları), zamanlanmış hariç tutmalar ve yığın başına kapsam.
- **Arşivler** (`listBackups`): UTC tarihi ve boyutuyla birlikte kaynağa, veritabanına, kovaya veya arşiv kimliğine göre aranabilir tablo; eski kaydedilmemiş kaynakları ve nesne gövdesi kapsamını açıkça belirtir.
- **İşlemler** (`listOperations`): işlem kimliklerini ve `Reviewed · outcome still unknown` durumlarını içeren bekleyen ve incelenen yedekleme/geri yükleme alındıları.

Görüntülenen arşiv kayıtları ve zamanlama adları denetleyici dizininden gelir; hedef erişilebilirliğini doğrulamaz veya geri yüklemeye hazır olunduğunu kanıtlamaz. Değişiklikler ve operasyonel kurtarma için [`omnitron backup`](./cli.md#backups) komutunu kullanın.

### Projeler {#projects}

`/projects`, sekme görünür olduğu sürece her 15 saniyede bir yenilenen ve üst çubuktaki çalışma alanı değiştiricisiyle senkronize edilen sistem kapsamlı proje kayıt defteridir. Kayıtlı projeleri ada veya yola göre arayabilirsiniz; her kart projenin görünen adını ve kayıt tanımlayıcısını, etkin ve toplam kayıtlı yığın sayılarını (birincil ve içe aktarılmış yapılandırma kaynaklarını ayırarak), mutlak dizin yolunu, etkinleştirilmiş yığınları ve kayıt yaşını gösterir; kartı seçmek o projenin çalışma alanını açar. Kayıt düzenlemeleri, proje üst verileri eşzamanlı olarak değiştiğinde eski incelemelere karşı koruma sağlar.

Kullanılabilir eylemler `OmnitronProject` izinlerini izler:

- **Proje oluştur** (`reviewProjectCreation` ve `createProject`) — incelenmiş bir başlangıç projesi iskeleti oluşturur.
- **Mevcut projeyi ekle** (`addProject`) — Omnitron yapılandırması içeren mevcut bir depo dizinini kaydeder (`omnitron init --existing --check` ile önizledikten sonra).
- **Yığınları içe aktar** (`importConfiguration`) — alt dizin yığın yapılandırmalarını seçili projeye bağlar.
- **Proje ayarları** (`updateProject`) — kayıtlı depo yolunu günceller ve bağlı yığın yapılandırmalarını listeler.
- **Projeyi kaldır** (`removeProject`) — diskteki hiçbir dosyayı silmeden projenin kaydını siler. `runningStacks > 0` olduğu sürece, o projedeki çalışan tüm yığınlar durdurulana kadar kaldırma işlemi devre dışı kalır.

### Sistem {#system}

Bir arka plan servisini çalıştıran ana makineyi incelemek için `/system` sayfasını açın. **Host** (Ana makine), rolünüz uzak okumalara izin verdiğinde bağlı arka plan servisini veya kayıtlı bir ağ düğümünü seçer. Seçili düğüm ve ayrıntı sekmesi URL'de yer alır. Her ölçüm, raporu gönderen ana makineyi, toplama zamanını ve süreyi belirtir. **Live** (Canlı), sekme görünür olduğu sürece her beş saniyede bir yoklama yapar. Değerleri karşılaştırmak için duraklatın veya tek bir gözlem için **Refresh system snapshot** (Sistem anlık görüntüsünü yenile) seçeneğini kullanın.

Omnitron 0.4.15'te, seçili ana makine bir arıza bildirdiğinde **Inspect storage** (Depolamayı incele) donanım ölçümlerini açar. **Storage** (Depolama) sekmesinde donanım durumu ve dosya sistemi kapasitesi birbirinden bağımsız olarak görünür kalır. Dosya sisteminde bolca boş alan olduğunda bile kaç ayna üyesinin senkronize olduğunu görebilirsiniz. Bkz. [Bozulmuş bir aynayı tanılama](diagnostics.md#host-storage-health).

Denetleyici, kimliği doğrulanmış ağ üzerinden seçili düğümden kendi anlık görüntüsünü ister. Her iki ucun da bu okumayı desteklemesi gerekir. Daha eski bir düğüm ağ kimlik bilgisini reddederse, sayfa düğümün adını ve kontrol edilmesi gereken izni belirtir. Bir `viewer` rolü düğüm seçebilir. Düğüm kimlik bilgisi yalnızca kendi ana makinesi için yanıt verebilir.

CPU yükü, ayrılmış bellek, en dolu bağlama noktası ve ağ aktarım hızı kompakt bir özette birlikte gösterilir. **Overview** (Genel Bakış), ana makine ve arka plan servisi çalışma süresini, işlem belleğini, bildirilen derlemeyi ve genişletilebilir çekirdek başına yükü içerir. **Storage** (Depolama), bildirilen tüm bağlama noktalarını kullanım oranına göre kullanılabilir bayt miktarlarıyla listeler. **Network** (Ağ), bildirilen harici arayüzleri her iki IP ailesi ve bağlantı hızıyla birlikte listeler. Güncellenmiş eşlerde örnekler hazır olduğunda hız, etkin harici arayüzleri toplar. Daha eski eşler özgün ağ örnekleme kapsamlarını bildirir.

Kısmi bir anlık görüntü, her eksik toplayıcıyı ve nedenini adıyla belirtir. Erişilemeyen bir eş, bir uyarıyla birlikte kendi son gözlemini korur. Ana makine değiştirmek önceki ölçümü temizler. 15 saniyeden eski bir anlık görüntü bayat olarak işaretlenir. 15 saniyeden fazla ileride olan bir uzak saat ayrıca bildirilir. CLI ve ajanlar aynı anlık görüntüyü `omnitron --json system --node <id>` ile alabilir.

### Pano Oluşturucu {#dashboard-builder}

`/dashboard-builder` sayfasını açın, bir pano seçin ve ardından **Edit layout** (Düzeni düzenle) seçeneğine tıklayın. **Add panel** (Panel ekle); uygulama sayılarını ve kaynak toplamlarını, saklanan CPU veya bellek geçmişini, hataları ve yeniden başlatmaları, denetleyici çalışma zamanını ya da tetiklenen uyarıları seçmenizi sağlar. Başlığı, genişliği ve isteğe bağlı tam uygulama adını ayarlayın. Bir uygulama paneli seçili proje ve yığını izler. Denetleyici panelleri kapsamlarını açıkça belirtir.

Bir paneli düzenlemek, öne veya arkaya taşımak (eşzamanlı düzen değişikliklerine karşı çakışma korumalı doğrudan klavye taşımaları dahil) ya da kaldırmak için panelin seçeneklerini kullanın. Bu eylemler klavyeden çalışır. Kartlar dar ekranlarda tek sütuna göre yeniden düzenlenir. Bir grafiğin **Data** (Veri) eylemi, arkasındaki kesin gözlemleri açar. Geçmiş grafikleri, özgün zaman damgalarıyla saklanan örnekleri kullanır. Eksik örnekler boşluk bırakır. Erişilemeyen bir kaynak veya eksik izin, etkilenen panelde görünür. Başarısız bir uyarı isteği sıfır sayısına dönüşemez.

**Live** (Canlı) duraklatılmışken başka bir veri kaynağı veya geçmiş penceresi seçmek bunu bir kez okur. **Refresh** (Yenile) başka bir gözlem ister.

**Dashboard options → Settings** (Pano seçenekleri → Ayarlar) adı, yenileme aralığını ve geçmiş penceresini değiştirir. **New dashboard** (Yeni pano) boş bir pano başlatır. **Duplicate** (Çoğalt) bağımsız bir düzen oluşturur. **Export layout** (Düzeni dışa aktar) ve **Import layout** (Düzeni içe aktar), tarayıcılar arasında sürümlenmiş JSON aktarır. İçe aktarma işlemleri düzeni doğrular ve ayrı bir pano oluşturur. Düzen değişiklikleri bu tarayıcıda kaydedilir. Depolama bir yazma işlemini reddederse kapatmadan önce oturum düzenini dışa aktarın. Belge, panel tanımlarını ve filtreleri içerir. Ölçümler ve izinler alıcı Console'dan gelir.

### Ayarlar {#settings}

`/settings`, oturum açmış hesap ve tarayıcıya yerel uyarı tercihleri için dört Prism sekmesi kullanır:

- **General** (Genel) — geçerli hesap profilini (kullanıcı adı, görünen ad, rol, kullanıcı kimliği) **Backend runtime** kartının (`BackendRuntimeCard`) yanında gösterir.
- **Security** (Güvenlik) — `OmnitronAuth.changePassword` çağrılmadan önce istemci tarafında `consolePasswordError` ile doğrulanan self-servis parola değişikliği.
- **Sessions** (Oturumlar) — `OmnitronAuth.getActiveSessions` üzerinden etkin oturumları listeler, `current` oturumu işaretler, geçerli olmayan tekil oturumları `OmnitronAuth.signOut` aracılığıyla iptal eder ve birden fazla başka oturum etkinken **Revoke All Others** (Diğer Tümünü İptal Et) seçeneğini sunar.
- **Notifications** (Bildirimler) — masaüstü bildirimleri (etkinleştirildiğinde tarayıcıdan `Notification` izni ister), sesli uyarılar ve minimum önem eşiği (`ALERT_SEVERITIES`: `info`, `warning`, `critical`) için tarayıcıya yerel (`localStorage`) geçiş düğmeleri.

Tema seçimi (**Light**, **Dark**, **Use system theme**), ayrı bir Ayarlar sekmesi yerine üst çubuktaki **Account** (Hesap) menüsünde yer alır.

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

Erişim belirteci `sessionStorage` içinde `omnitron_token` anahtarı altında tutulur (Prism'in `SessionTokenStorage` aracıyla). Oturum kapatma bunu temizler ve `OmnitronAuth.signOut({ sessionId })` çağrısını yapar. `signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` yöntemleri anonim aktarım erişimi bildirir. Oturum kimlikleri taşıyıcı (bearer) kimlik bilgileri olarak kalır; kimliği doğrulanmış oturum kapatma ek olarak sahipliği kontrol eder.

## Kullanıcı arayüzünde RBAC {#rbac-in-the-ui}

Web uygulaması, arka plan servisinin üç insan rolünü (`viewer`, `operator`, `admin`) `OmnitronAccess.describe()` üzerinden kullanır. Yanıt, etkin RPC dekoratörlerinden ve yetkilendirme kurallarından oluşturulur. Tarayıcıda bağımsız olarak tutulan bir rol matrisi yoktur.

| Yüzey | Davranış |
| --- | --- |
| Gezinme ve korumalı sayfalar | Yalnızca destekleyen okuma yöntemi yetkilendirildiğinde gösterilir (`/audit` hem `OmnitronAudit.available` hem de `OmnitronAudit.list` gerektirir; proje `/pipelines` sayfası `OmnitronPipelines.listWorkspace` gerektirir; `/backups` herhangi bir `OmnitronBackups` okuma izni gerektirir) |
| Değişiklik denetimleri ve iletişim kutuları | İlgili RPC yeteneği bulunmadığında gizlenir |
| Erişim | Geçerli hesabın yöntem izinlerini gösterir; yönetici hesap denetimleri kendi izinlerini gerektirir |
| SSH çalışma alanı | Yalnızca yönetici içindir; her işlemde canlı oturum ve sahiplik kontrolleri yapılır |
| Ayarlar | Geçerli hesap/oturum tercihleri ve parola değişiklikleri |

`useAccess()` ve `Can`, tiplenmiş `service.method` yeteneklerini tüketir; `AccessBoundary` ise Prism'in yalnızca koruma (guard-only) kimlik doğrulama girişini kullanır. Eksik veya başarısız doğrulama hiçbir yetki vermez. Arka plan servisi her isteği bağımsız olarak zorunlu kılar. Sınırlar ve genişletme noktaları için [Console erişimi](./access.md) belgesine bakın.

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

Kanallar `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` vb. — bilinmeyen adlar `400 Bad Request` döndürür) listesine göre doğrulanır ve `unsubscribe()` çağıran eşin aboneliğini serbest bıraktığı için argüman almaz. Console, tek bir Netron API'si için iki aktarım kullanır. `OmnitronLogs.queryLogs` ve `OmnitronNodes.getKernelRollout` gibi tiplenmiş çağrılar `/netron/` altındaki HTTP aktarımını kullanır (belirsiz aktarım kopmalarını doğrulanmış hatalardan `@omnitron-dev/omnitron/dto/services` içindeki `isLostRpcAcknowledgement` ile ayırt eder). İtme (push) olayları `/ws` adresindeki WebSocket aktarımını kullanır. Tarayıcı, Netron eşinin kimliğini doğrular ve `OmnitronEvents` üzerinden abone olur.

Web uygulaması, paylaşılan gerçek zamanlı depoyu besleyen tek bir `DaemonWsClient` (`src/netron/ws-client.ts`) üzerinden abone olur. Durum çubuğu; Access, Files veya Terminal sayfalarına doğrudan giriş dahil olmak üzere kimliği doğrulanmış Console boyunca bir abonelik tutar. Sayfa abonelikleri aynı bağlantıyı paylaşır; bir sayfadan ayrılmak durum çubuğunun bağlantısını kesmez.

**Live** (Canlı), hem kimlik doğrulamanın hem de olay aboneliğinin başarılı olduğu anlamına gelir. **Polling** (Yoklama), itme (push) mekanizmasının kullanılamadığı ve güncellemelerin sınırlı yoklama ile sağlandığı anlamına gelir. Son tüketiciyi serbest bırakmak bağlantı durumunu hemen sıfırlar; önceden bağlı olan bir sayfa geride bayat bir Live göstergesi bırakamaz. Oturum kapatma ve iptal edilen oturumlar kendi aboneliklerini kapatır. Bu kurallar yetkili her rol için geçerlidir.

## Derleme / çalıştırma modları {#build--run-modes}

### Geliştirme modu {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC istemcisi göreli bir `baseUrl` kullandığından Vite geliştirme sunucusu bunun için daemon'a proxy yönlendirmesi yapar (bkz. `vite.config.ts`): `/netron/*` → `http://localhost:9801` (daemon HTTP) ve `/ws` → `:9802` üzerindeki daemon Netron WebSocket aktarımı. Daemon halihazırda çalışıyor olmalıdır (`omnitron up`).

Geliştirme sunucusu kasıtlı olarak `9800`–`9803` aralığının dışında, `9810` portunda çalışır. Eskiden daemon'ın WebSocket portu olan `9802` portunu talep ediyordu; bu nedenle iletişim kurmak için var olduğu daemon çalışırken başlatılamıyordu ve kendi `/ws` proxy'si yine kendisine yönleniyordu. Üretim derlemesinde kullandığınız hesapla oturum açın — `001_initial_schema` geçişi ilk daemon başlangıcında parolası `admin` olan tek bir `admin` kullanıcısı oluşturur ve bu parolanın dış erişime açılmadan önce Ayarlar → Güvenlik üzerinden değiştirilmesi gerekir. Bu başlangıç parolası kullanımda olduğu sürece Console başlatma işlemi loopback'e geri döner. Bir master düğüm, kimlik bilgisi denetimi başlangıç parolasının artık kabul edilmediğini doğrulayana kadar herkese açık TCP/HTTP/WebSocket kaydını reddeder; denetimin kullanılamadığı durumlarda da yayınlama reddedilir.

### Üretim derlemesi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Derlenen paket `webapp/dist/` dizinine çıkarılır. Doğrudan daemon tarafından **sunulmaz** — `omnitron webapp start` komutu `dist/` dizinini bağlayan, onu `:9800` portunda sunan ve `/netron/*` isteklerini daemon'ın HTTP dinleyicisine (`:9801`), `/ws` isteklerini ise WebSocket aktarımına (`:9802`) ters proxy ile yönlendiren bir `omnitron-nginx` konteyneri başlatır.

Çalışan bir nginx konteyneri bu dizini doğrudan okuyabilir. Console trafik sunarken doğrulama yapmak için Omni depo kök dizininden [yalıtılmış derlemeyi](#publishing-console-updates) kullanın. Çıktı dizini yeni olmalıdır.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Bir değişiklik yeni RPC servisleri eklediğinde arka ucu ve ön ucu birlikte etkinleştirin. `OmnitronAccess` ve `OmnitronTerminal` master başlatma sırasında kaydedilir; tarayıcı varlıklarını kopyalamak bunları etkinleştiremez. Daemon yeniden başlatmasını denetlenen iş yüklerine göre planlayın, yeni servisleri CLI üzerinden doğrulayın ve ardından sunulan varlıkları değiştirin. Geri alma için önceki ön ucu erişilebilir tutun.

Yeniden başlatmadan önce yalnızca toplam çevrimiçi sayısını değil, her uygulamanın durumunu ve alt süreç durumunu kaydedin. Yerel yürütülebilir dosyaların hâlâ mevcut olduğunu, kurulu bağımlılık grafiğinin hedeflenen Titan örneğini çözümlediğini ve değişmez çalışma zamanı denetimlerinin geçtiğini kontrol edin. Uzun süreli çalışan süreçler, diskteki bağımlılıkları temiz bir başlatmayla uyumsuz hale geldikten sonra bile sağlıklı kalabilir.

Önceki arka ucu, ön ucu, yapılandırmayı, tutarlı veritabanı anlık görüntüsünü, kilit dosyalarını ve gerçek bağımlılık artefaktlarını koruyun. Tek başına bir kaynak revizyonu veya hash manifesti, arşivlenmemiş ve geliştirmeye bağlı bir çalışma zamanını yeniden oluşturamaz. Yeni bağımlılıkları kabul etmek için bir deneyin eski bütünlük hash'ini değiştirmeyin; bunun yerine ayrı bir devam kaydı oluşturun ve önceki sonuçlarını saklayın.

Etkinleştirmeden sonra etkin izinleri `omnitron access show` ile doğrulayın, önceden çalışan her süreci temel durumla karşılaştırın ve süreç durumuna ek olarak uygulama sağlığını kontrol edin. Yönetici, operatör ve izleyici görünümlerini, oturum iptalini ve bağımsız olarak doğrulanmış bir SSH bağlantısını test edin. Güven değişikliklerinin ve terminal yaşam döngüsü olaylarının Denetim (Audit) kayıtlarında göründüğünü doğrulayın. Doğrulamadan sonra geçici test hesaplarını kaldırın ve test kabuklarını kapatın.

### Web uygulamasını açma {#open-the-webapp}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | Paketi derler (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Statik dosyaları ve ağ geçidini sunan `omnitron-nginx` konteynerini başlatır (`-f`/`--force` yeniden oluşturur) |
| `omnitron webapp stop` | nginx konteynerini durdurur ve kaldırır |
| `omnitron webapp status` | Console konteynerinin çalışıp çalışmadığını / sağlıklı olup olmadığını bildirir |
| `omnitron webapp open` | Çalışan web uygulamasını sistem tarayıcısında açar (durdurulmuşsa önce başlatır) |

Tüm Console yaşam döngüsü komutları, ilerleme metni olmadan tek bir yapılandırılmış sonuç döndüren `--json` seçeneğini destekler. Başarılı bir başlatmanın ardından gerçekleşen başarısız bir takip işlemi, Console'un tekrar durdurulduğunu ima etmek yerine `outcome: "applied"` olarak bildirilir. Gözlemlenen konteyner durumunu incelemek için `omnitron --json webapp status` komutunu kullanın; bkz. [CLI çıktısı ve yaşam döngüsü sonuçları](./cli.md#webapp-console-ui).


## Proje değiştirici {#project-switcher}

Üst bilgi, geçerli URL tarafından adlandırılan çalışma alanını gösterir. Bir projeyi yeniden ziyaret etmek için çalışma alanı menüsünü kullanın. Başka bir projeye ait bir bağlantıyı açmak, yeni bir sekmede bile sizi kaynağın sahibine götürür. Tarayıcının Geri düğmesi önceki adrese ve yığın (stack) filtresine döner.

## Boş ve erişilemeyen veriler {#empty--error-states}

Sıfır kayıtla tamamlanan bir envanter boş durum (empty state) gösterir. İlk okuma hatası, hatayı ve yeniden deneme eylemini görüntüler. Önceki bir başarının ardından yenileme başarısız olduğunda, son gözlemi koruyan sayfalar bunu bayat (stale) olarak etiketler. Erişim reddi, etkilenen görünümdeki korumalı okumaları temizler. Önceki görünümden gelen geç bir yanıt bu görünümü yeniden dolduramaz. Yeniden denemeden önce geçerli çalışma alanını ve izni kontrol edin.

## Performans özellikleri {#performance-characteristics}

- **Kod bölme (Code-splitting)** — her sayfa `React.lazy` ile yüklenir.
- **HMR** — Vite + SWC; geliştirme modunda anlık yenileme.
- **Yoklama + itme (Polling + push)** — sayfalar daemon'ı belirli aralıklarla yoklar ve paylaşılan `zustand` gerçek zamanlı deposu itilen olayları uygular; TanStack/React Query önbellek katmanı yoktur. `usePolledResource` ve `usePollingEffect`, yoklamayı `useLayoutEffect` içinde bağlar (geri çağırma referanslarını yalnızca işlenen render'lardan sonra günceller); böylece React `<Suspense>`, bir görünüm askıya alındığında veya gizlendiğinde zamanlayıcıları keser ve arka plan okumalarını duraklatır; ayrıca bağlı envanter okuyucuları düzen (layout) aşaması yoklamaları sırasında kullanılabilir kalır.
- **`OmnitronEvents` aboneleri için WebSocket** — sekme başına bir `DaemonWsClient` soketi.

## Yeni bir sayfa ekleme {#adding-a-new-page}

1. Sayfayı `src/pages/` altına yerleştirin ve tembel yüklenen (lazy) rotasını `src/routes/index.tsx` içinde kaydedin.
2. Sayfanın sistem veya proje kapsamını, gerekli RPC izinlerini ve yığın filtresi desteğini `src/routes/navigation.tsx` içinde bildirin. Kenar çubuğu, komut paleti ve rota koruması aynı tanımı okur. Kaynaklara giden bağlantılar için paylaşılan çalışma alanı URL oluşturucusunu kullanın.
3. `src/netron/client.ts` içindeki tipli Netron servisi üzerinden okuma yapın. Proje verileri için paylaşılan envanteri, bağımsız olarak yenilenen okumalar için ise `usePolledResource` kancasını yeniden kullanın.
4. Doğrudan girişi, çalışma alanı değişikliklerini ve sayfayı kullanabilecek en düşük ayrıcalıklı rolü test edin.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Sırları `localStorage` içinde saklamak.** Yalnızca kimlik doğrulama belirtecini (auth token) kullanın; gerçek sırlar için daemon'ın `OmnitronSecrets` servisi doğru yerdir.
- **Abone olmak yerine yoklama yapmak.** `OmnitronEvents` değişikliği zaten yayımlıyorsa onu kullanın — daemon'ı birçok RPC gidiş-dönüşünden kurtarır.
- **`AuthGuard` korumasını atlamak.** Her korumalı rota `<AuthGuard>` sarmalayıcısı altında yer almalıdır; sayfa başına özel (ad-hoc) kimlik doğrulama denetimleri zamanla tutarsızlaşır.
- **Daemon'ı doğrudan `fetch` ile çağırmak.** `src/netron/client.ts` içindeki tipli servis proxy'lerini kullanın — bunlar bearer belirtecini taşır ve daemon DTO'larından uçtan uca tipler sağlar.

## SSH ve rol yönetimi {#ssh-and-role-administration}

[SSH çalışma alanı](./terminal.md); bağımsız terminal sekmeleri, bölünmüş görünüm, arama, yapıştırma incelemesi ve Xec üzerinden paylaşılan bir CLI/arka uç yaşam döngüsü sağlar. Tembel yüklenir (lazily loaded) ve ilk kullanımdan sonra gezinme boyunca bağlı kalır.

[Erişim](./access.md), çalışan daemon'ın politikasını her insan rolüne gösterir. Yöneticiler hesap oluşturabilir, rolleri değiştirebilir ve oturumları iptal edebilir. Hesap değişiklikleri ve denetim satırları birlikte işlenir (commit); hesap dizini sorguları hiçbir zaman parola hash'lerini veya ikinci faktör sırlarını döndürmez.

## Kompakt gezinme ve kaydırma {#compact-navigation-and-scrolling}

Console sayfaları konum ve gezinme için tek bir gezinme izi (breadcrumb) kullanır. Gizli bir birinci düzey başlık ve tarayıcı sekme başlığı, erişilebilirlik amacıyla sayfa adını korur. Üst düzey adımlar istemci tarafı yönlendirme kullandığından bölümler arasında gezinirken bağlı çalışma alanları ve SSH oturumları korunur. Sayfa eylemleri bu izin yanında kalır; içerik başlıkları kartları ve alt bölümleri tanımlamayı sürdürür.

Etkin kenar çubuğu öğesi, açık kaynağın ait olduğu bölümü belirtir. Üst düzey gezinme izleri, operatörün okuyabileceği envanterlere bağlantı verir. Tarayıcının Geri düğmesi, yönlendiren sayfayı özgün çalışma alanı ve filtresiyle geri yükler.

Uygulama kabuğu kullanılabilir görünüm alanını kaplar. Üst bilgi, gezinme ve durum çubuğu pencere içinde sabit kalırken normal sayfalar ana bölgede kaydırılır. SSH bölmeleri ve topoloji tuvali kendi iç kaydırmalarını yönetir. Durum çubuğu, bağlantı ve uygulama sağlığını korurken dar ekranlarda ikincil ayrıntıları kademeli olarak gizler. Prism tema belirteçleri terminal arka planı, metin, imleç ve seçim renklerini sağlar.


### İşlemler için geri bildirim {#feedback-for-operations}

Kullanıcı tarafından tetiklenen işlemler, eylemin gerçekleştiği noktada hemen yanıt verir. Console'un paylaşılan `OperationStatus` bileşeni işlem adını, ilgili bağlamı ve geçen bekleme süresini gösterir; MUI yükleme düğmeleri yinelenen gönderimleri engeller. On saniyenin ardından durum, hâlâ onay beklendiğini açıkça belirtir. Bunlar ilerleme tahmini değil, bekleme göstergeleridir. Ekran okuyucular, her saniye sesli güncelleme yapılmadan işlem durumunu alır; azaltılmış hareket tercihlerine uyulur.

SSH bağlantısı/kapatılması, dosya açma ve kaydetme, aktarım kontrolleri, hesap ve rol değişiklikleri, yığın içe aktarımları, topoloji okumaları/planları/değişiklikleri, otomasyon tanımı kayıtları, sürüm temizliği ve manuel düğüm yenileme işlemleri bu geri bildirimi kullanır. Hatalar, işlemin istendiği iletişim kutusunda veya çalışma alanında kalır. Değişiklik işlemleri otomatik olarak yeniden denenmez. Bir istek zaman aşımı, uzak işlemin başarısız olduğunun veya iptal edildiğinin kanıtı olarak gösterilmemelidir.

Arka plan yenilemesi sırasında geçerli yetkili görünüm son başarılı okumayı koruyabilir. Açıkça tetiklenen bir yenileme kendi bekleme durumunu gösterir. Aktarımlar daemon'dan gelen bayt/dosya ilerlemesini korur; yayınlanmayı bekleyen bir yükleme, yalnızca tüm baytlar iletildiği için tamamlandığı anlamına gelmez.

Her yeni eylem için tasarım sözleşmesi aynıdır: anında alındı bildirimi, gerçeği yansıtan bir bekleme durumu, onaylanmış bir sonuç veya eyleme dönüştürülebilir bir hata ve istendiğinde ayrıntılar. Birincil geri bildirimi başlatan kontrolün yanında tutun; yinelenen afişlerden ve iletişim kutularından kaçının. Bilinmeyen tamamlanma durumu ayrı bir durumdur; hiçbir zaman başarı ya da uydurma bir yüzde değildir. Klavye odağı ve erişilebilir durum duyuruları ek bir etkileşim modu değil, eylemin bir parçasıdır.

CLI ve aracılar, Console ile aynı sonuç kategorilerini ve tanılama kimliklerini almalıdır. HTTP RPC'de kararlı sayısal hatalar; reddedilen erişimi (403), kaybedilen kimliği (401), çakışmaları (409) ve kullanılamayan yetkiliyi (503) ayırt eder. Ne bir yükleme göstergesi ne de İngilizce bir hata dizesi otomasyon sözleşmesi yerine geçer.

### Genişletilmiş bir günlük olayını okuma {#reading-an-expanded-log-event}

Genişletilmiş bir olay, ince ayırıcılarla ayrılmış hizalanmış bağlam ve dar bir düzey vurgusuyla seçili satırı tek bir yüzeyde sürdürür. Çok satırlı iletiler satır sonlarını korur ve uzun belirteçler görünüm alanı içinde alt satıra kaydırılır. Dar pencerelerde ileti; zaman, uygulama ve düzey bilgilerinin altına taşınır ve üstveri alanları dikey olarak sıralanır.

Satır üzerinde **Enter** veya **Space** tuşuna basmak olayı genişletir. **Escape** olayı daraltır ve odağı açma/kapama kontrolüne geri döndürür. Uygulama alanları, olay ve yakalama zamanları, kaynak akışı, iz ve etiketler bir JSON kartı açmaya gerek kalmadan okunabilir kalır. **Raw event**, yakalama sırası ve alındı üstverisi dahil olmak üzere özgün kaydın tamamını gösterir. **Copy JSON** bu kaydı kopyalar ve pano hatası durumunda seçilebilir metin yedeğiyle birlikte hata bildirir.

### Tablolar, filtreler ve katmanlar {#tables-filters-and-overlays}

Paylaşılan Prism `Table` ve `AdminDataTable` bileşenleri, yatay kaydırmayı `TableViewport` içinde tutar. Klavyeyle kaydırmak için adlandırılmış bir tablo bölgesine odaklanın; `onRowClick` özelliğine sahip satırlar, iç içe bağlantıları veya düğmeleri engellemeden Enter ve Space tuşlarını da kabul eder. Sayfalama, kaydırılan satırların dışında kalır ve kapsayıcısı dar olduğunda yeniden düzenlenir. `maxHeight` sayfalamayı değil, satırları sınırlar. Console, geniş operasyonel tabloların sütunlarını pencereye sıkıştırmak yerine onlara okunabilir bir minimum genişlik verir.

Denetim (Audit), projeler genelindeki kontrol düzlemi eylemlerinin yalnızca yöneticilere açık bir geçmişidir; çalışma alanı seçicisi bunu daraltmaz. Kaynak, eylem ve aktör filtreleri açıktır. Her satır kompakt bir zaman damgası, eylem, sonuç ve aktör gösterir. Tıklama, Enter veya Space ile satırı genişleterek tam zamanı, kaynağı, kökeni ve yapılandırılmış ayrıntıları uygulama günlükleriyle aynı alan oluşturucusu üzerinden okuyabilirsiniz. Escape ayrıntıları daraltır. Uzun tanımlayıcılar satır içinde alt satıra kaydırılır.

Aktör rozetleri **Local client** (özel Unix soketi üzerinden kabul edilen `omnitron-local`, CLI veya MCP), **System** (daemon'ın kendi eylemi), **Service** (başka bir kontrol düzlemi sorumlusu) ve **User** (bir Console hesabı) arasındaki ayrımı korur. Depolanan tam kimlik ayrıntılarda erişilebilir kalır; bir rozet kullanıcı adı uydurmaz veya farklı sorumluları birleştirmez.

**Load older** görünür sayfayı dondurur ve son girdinin kimliğini (ID) takip eder. Sunucu, zaman damgası eşitliklerini kimliğe göre sıralar ve zaman damgalarını PostgreSQL içinde karşılaştırır; böylece JavaScript'in daha düşük zaman damgası hassasiyeti kayıtların atlanmasına yol açmaz. **Resume** veya **Refresh** en yeni sayfaya döner. Silinmiş bir imleç yenileme gerektirir; kullanılamayan bir geçmiş, sağlıklı bir boş kayıt izi gibi gösterilmez. Yapılandırılmış ayrıntılar sınırlandırılır ve kimlik bilgileri, eski kayıtlardaki iç içe diziler dahil olmak üzere hem yazma hem de okuma sırasında sansürlenir. Geçmişteki `[object]` yer tutucuları, hiç depolanmamış bilgileri kurtaramaz.

Erişim bölümü kompakt bir hesap eylemi menüsü, daraltılabilir bir rol başvurusu ve açık bir eşleşme yok durumuna sahip temizlenebilir bir izin araması kullanır. İzinler daemon'dan gelmeye devam eder; görsel yeniden düzenleme ilkeyi değiştirmez.

Formlar ve menüler Prism'in MUI geçersiz kılmalarını devralır. İletişim kutuları `100dvh` kullanarak küçük görünüm alanlarını doldurur; eylem düğmeleri erişilebilir kalırken içerikleri kaydırılır. Uzun menü etiketleri alt satıra kayar, form çiftleri küçük pencerelerde dikey olarak sıralanır ve ikincil hesap eylemleri kapatıldığında klavye odağını tetikleyicilerine geri döndürür. Bir işlemi gözden geçirmek için onay iletişim kutusunu açın; yalnızca bir menü veya form açmak işlemi yürütmez.

Çalışma alanı seçimi; satır eylemleri, Select kontrolleri ve bağlam menüleriyle aynı MUI menüsünü ve Prism boşluk düzenini kullanır. Menü grupları simetrik ayırıcı boşluklarına sahiptir ve menü, görünüm alanı içinde tek bir klavye bölgesi olarak kaydırılır. Ok tuşları öğeler arasında gezinir; Home/End tuşları menünün uçlarına ulaşır. **Add project** mevcut kayıt formunu açar ve yalnızca `OmnitronProject.addProject` ile sunulur; formun açılması herhangi bir kayıt oluşturmaz.

Tüm Console testlerini `pnpm --dir apps/omnitron/webapp test` komutuyla çalıştırın. Bu komut, gerçek topoloji düğümü bağlantı noktaları dahil olmak üzere paket süitiyle aynı takma adları kullanarak hem `test/webapp` hem de yan yana konumlandırılmış `webapp/src` testlerini içerir.

Console, Prism'den gelen paylaşılan `omnitronTheme` temasını `PrismProvider` bileşenine aktarır. Tema; açık ve koyu yüzeyleri, bileşen geometrisini ve etkileşim durumlarını sağlar.

## Otomasyon çalışma alanı {#automation-workspace}

Yöneticiler, bir çalıştırma başlatmadan önce görev bağımlılıklarını düzenlemek, yürütme hedeflerini seçmek ve kesin bir tanımı gözden geçirmek için **Pipelines** bölümünü kullanır. Adımlarını ve çıktısını incelemek için kayıtlı bir çalıştırmayı açın. [İşlem hattı yürütme ve kurtarma](./automation.md)

**Flows** kaynakları, kararları ve çıktıları birbirine bağlar. Bir yönetici, seçili çalışma alanında grafiği etkinleştirmeden önce örnek bir olayı test edebilir ve önerilen etkiyi inceleyebilir. [Olay akışı oluşturma](./flows.md)

**Agent Studio**, bir operatörü yerel abonelik bağlayıcıları aracılığıyla bir ekibe bağlar. Sistem çalışma alanında bir görüşme, proje başlangıç şablonu önerebilir. Proje çalışma alanında ise konuşma o projeye aittir ve tek bir yığınla sınırlandırılabilir. Operatör öneriyi inceler. Dosya oluşturma ve dağıtım, ilgili hizmetlerin izinlerini ve inceleme sürecini kullanır. [Agent Studio'yu deneyin](./studio.md#try-agent-studio)

## İzleme yapılandırması {#watch-configuration}

İzlemeyi yeniden etkinleştirmek, kayıtlı bir projeden seçilen bir yapılandırma dahil olmak üzere daemon'ın son kabul ettiği önyükleme veya yeniden yükleme yapılandırmasını kullanır. Çağıranın çalışma dizininden ilgisiz bir yapılandırmayı yeniden keşfetmez. Kayıtlı uygulamalar için derleme izleyicileri, klasik dosya izleyicileriyle aynı izleme durumunda görünür.

Tanım okumaları, ilk derlemeler ve izleme yeniden derlemeleri, derleyici kaynak etiketlerini ve tanılamaları kaynak girdisine göre çözümler. Denetleyici sürecinin çalışma dizinine bağlı değildirler. Çalışma alanı paket kaynağı da aynı çözümleme ilkesi altında derlenir; kurulu paketler çalışma zamanı bağımlılık kimliklerini korur.


## Dosya çalışma alanı {#file-workspace}

[Dosyalar](./files.md), iki bağımsız ve sekmeli düğüm konumu, sürüm denetimli metin düzenleme ve dayanıklı düğümler arası kopyalama sağlar. Prism sekmeleri ve tablo görünüm alanları Console kabuğunu paylaşır; CodeMirror yalnızca bir belge açıldığında yüklenir. Dar pencereler her iki paneli de bir A/B anahtarının arkasında tutar. Varsayılan dışa aktarma yolu `/` olup yönetici yetkilendirmesi ve daemon işletim sistemi hesabı ile sınırlandırılmıştır; düğüm yapılandırması kök dizinleri kısıtlayabilir, salt okunur yapabilir veya erişimi devre dışı bırakabilir. Tek bir dizinin seçilmesi, seçilen düğümlerde biçimleri yoklanan açık arşiv dosyası ve paketle-ve-geri-yükle modlarını kullanıma sunar. Aktarım ilerlemesi; anlık görüntüleri, kodlamayı, ağ baytlarını, geri yüklemeyi ve eksik yayınlamayı birbirinden ayırır; temizleme hataları özel bir yeniden deneme eylemini korur.


## Paylaşılan API sözleşmeleri {#shared-api-contracts}

Console ve CLI, `@omnitron-dev/omnitron/dto/services` tarafından dışa aktarılan iletişim sözleşmelerini paylaşır. Yedekleme kapsamı, denetim sorguları, düğüm sağlığı, dağıtım ilerlemesi ve sürüm derleme ilerlemesi ortak DTO katmanında bildirilir; daemon uygulamaları da aynı tanımları tüketir. Mevcut hizmet türü dışa aktarımları uyumluluk için kullanılabilir kalır. Console tür denetimi daemon, veritabanı veya hizmet uygulamalarını yüklemez ve bir derleyici grafiği regresyon testi bu sınırı zorunlu kılar.

## Console güncellemelerini yayınlama {#publishing-console-updates}

Bir kaynak kod çalışma kopyasından çalıştırıldığında `pnpm --filter @omnitron/console build`, yayınlamadan önce tür denetimi yapar ve çıktıyı geçici bir dizine derler. `omnitron webapp build` de aynı yolu kullanır. Vite'ın nginx'in sunduğu dizini boşaltmasına asla izin vermez.

Hash'lenmiş varlıklar, bağlı dizin yerinde kalırken yeni HTML atomik olarak değiştirilmeden önce kabul edilir. Mevcut URL'lerin bayt içeriği değiştirilemez. Yayınlayıcı en az üç nesli ve yedi günlük bir ek süreyi korur; temizleme işlemi yalnızca yayın defterinde kayıtlı olan ve baytları değişmemiş dosyaları kaldırır. İlgisiz dosyaları asla temizlemez. Defter ve münhasır bir yazıcı kilidi, web kökünün dışında `dist` dizininin yanında bulunur. Sonlandırılmış bir yayınlayıcı, inceleme için PID değerini içeren bir kilit bırakır; kilidi kaldırmadan önce sürecin durduğundan emin olun.

Çalışma zamanı dondurucusu, `webapp/dist/index.html` dosyası olmadan `webapp` dizini içeren bir paketi reddeder. Dondurma işleminden önce önceden derlenmiş tam Console'u ekleyin; kasıtlı olarak başsız (headless) bırakılan bir paket `webapp` dizinini tamamen dışarıda bırakır. Eksik varlıkları eklemek için mühürlenmiş bir çalışma zamanını asla değiştirmeyin: eksiksiz bir yapay nesne hazırlayın, doğrulayın, ardından [arka uç devri](./backend-handoff.md) iş akışı üzerinden etkinleştirin ve `omnitron webapp start` ile Console kapsayıcısını uzlaştırın.

Yalnızca başarılı varlık yanıtları önbelleğe alınır: içerik hash'li URL'ler değişmezdir (immutable); hash'siz varlıklar bir saat sonra yeniden doğrulama gerektirir. Eksik parçalar (404) dahil olmak üzere başarısız yanıtlar `Cache-Control: no-store` kullanır. Bu, geçici olarak eksik bir dosyanın kurtarma sonrasında tarayıcıyı başarısız bir rotada tutmasını önler. Eski sürümlerden bu tür hataları önbelleğe almış tarayıcılar için zorla yenileme (hard reload) gerekebilir.

Açık bir sekme yüklü derlemesini korur. Console, [Prism güncelleme izleyicisini](../frontend/prism/components.md#update-notices) kullanarak kendi derleme kimliğini `/console-version.json` içindeki sürümle karşılaştırır. İki farklı bildirim, farklı nedenlerle **Reload** seçeneği sunar.

- **Console update available.** Sunucu farklı bir derleme kimliği bildirdi.
- **This page could not load.** Bir kaynak yüklenemedi. Yeni bir derlemenin mevcut olduğunu varsaymadan önce bağlantıyı kontrol edin.

Başarısız bir rota, açık düzenleyicileri ve terminalleri bağlı durumda bırakır. **Reload** seçeneğini seçmeden önce taslağınızı kaydedin ve bekleyen işlemleri kontrol edin. Dosya düzenleyicinin kaydedilmemiş değişiklik koruması açık bir yeniden yükleme için de geçerlidir. Console sayfayı otomatik olarak yenilemez veya bir komutu tekrarlamaz.

Omni kaynak kökünden, bir adayı denetlemek, paketlemek ve damgalamak için yeni bir hedefle `pnpm exec xec build-console --out-dir` komutunu kullanın. Gözden geçirilmiş bir çalışma kopyasından yayınlamak için aşağıdaki komutu çalıştırın. Bu komut yeniden derleme yapar ve o çalışma kopyasının `webapp/dist` dizinini günceller.

```bash
pnpm exec xec build-console
```

Kurtarma için önceki gözden geçirilmiş çalışma kopyasını, kilidi ve varlıkları saklayın. Yalnızca Console'u içeren bir güncelleme daemon'u, uygulamaları veya deney çalışanlarını yeniden başlatmaz. Arka uç kodunu güncellemek ayrı bir [daemon bakım işlemi](./daemon.md#updating-a-source-runtime) olmaya devam eder.

Console; Prism tarafından kullanılan grafik motorunu çizgi/alan ve çubuk oluşturucular, göstergeler, klavye etkileşimi, araç çubuğu, dışa aktarımlar ve açıklamalar ile yapılandırır. Diğer Prism tüketicileri kendi varsayılan motorlarını korur. Başka bir grafik türü eklerken ek grafik içe aktarımlarını Console'un `src/charts.ts` dosyasına ekleyin. MUI/Emotion parçaları kaynak başlatma sırasını korur; parçalama kurallarını değiştirdikten sonra derlenen uygulamayı yalnızca başarılı bir paketleyici çıkış koduyla değil, bir tarayıcıda da test edin.

Yayınlayıcı regresyon paketi; kesintiye uğramış HTML değiştirmeyi, mevcut açık sekme varlıklarını, değişmez URL çakışmalarını ve sınırlı saklamayı kapsar. `pnpm --filter @omnitron-dev/omnitron test:console-publication` ile çalıştırın.

### Düğüm tanılamasında geçmiş kapsamı {#historical-coverage-in-node-diagnostics}

Çoğaltma okuması, sağlıklı bir mevcut kuyruğu dayanıklı makbuzlar var olmadan önceki kapsamdan ayırır. Denetlenen her kaynak aralığı, kontrol edilen/beklenen satırlar, mevcut ve geri yüklenen kayıtlar, doğrulama zamanı, korunan hassasiyet ve erişilemeyen daha eski geçmiş için **History before receipts · coverage and gaps** bölümünü genişletin. Bu, `omnitron node check` ile aynı kanıtı kullanır; bkz. [kurtarma prosedürü](./cluster.md#history-before-delivery-receipts).

Gözden geçirilmiş bir kurtarma bilinen bir boşluğu kapattığında, açıklama bölümü bunun açıklamasını, doğrulama zamanını ve ayrı kanıt kaynağını gösterir. Orijinal denetim erişilebilir kalır; çözümlenmemiş hiçbir uyarı başarılı bir mevcut kuyruk okumasıyla temizlenmez.


### Canlı günlük takibi ve tam geçmiş {#live-log-tail-and-complete-history}

Uygulama kartı en fazla 200 günlük kaydıyla başlar. Bir imleçle canlı takip, iki saniyelik aralıklarla yoklama yaparak yoklama başına en fazla 50 eşleşen olaylık sınırlı bir pencere alır ve tarayıcıda en fazla 2.000 satır tutar. Dolan bir pencere açıkça işaretlenir: ani bir yoğunluk, takibin görüntüleyebileceğinden fazlasını aşabilir. Daha eski kaynak zaman damgalarına sahip geç ulaşan olaylar da dahil olmak üzere saklanan veritabanı kayıtlarının tamamı için geçmiş zaman aralığı ve sayfalama kullanın. Yakalama/günlük (capture/journal) ve veritabanı onay göstergeleri, kalıcı depolamayı bu sınırlı görünümden bağımsız olarak açıklar. Sağlıklı bir alım göstergesi, saklanan her satırın o anda ekranda olduğu anlamına gelmez.


### Sürümler ve mevcut dağıtımlar {#releases-and-current-deployments}

Releases ve yığın ayrıntılarındaki **Deployment state** görünümü, mevcut proje envanterini dağıtım geçmişiyle birleştirir. Her yığının gerçek çalışan/yapılandırılmış uygulama sayısını ve düğüm erişilebilirliğini gösterir. Kaydedilen son dağıtım ayrı olarak tarihlenir ve bağlanır. Denetleyicinin sakladığı yapay nesne sayısı seçili proje filtresini kullanır. Bir yapay nesne derlemek bir yığını başlatmaz.

**History: test** nötr bir geçmiş etiketidir. **Git: no remote branch**, yerel bir dağıtımı değil, derleme zamanındaki bir kaynak denetimi gözlemini açıklar. Mevcut sürümünü beyan etmeyen süreçler **Current release not reported** olarak görünür. Başarısız okumalar ve erişilemeyen düğümler bilinmiyor olarak kalır. Envanter yenilemeleri paylaşılan çalışma alanı deposunu yeniden kullanır; proje değiştirmek, eski çalışma alanından gelen geç yanıtları atar.

Doğrulanmış başlatma makbuzları, düğüm başına kapsam ve eksik veya çelişkili kanıtlar için somut nedenlerle birlikte dağıtım geçmişinden ayrı olarak görünür. **Inspect installed files**, korunan arşivlerle açık bir salt okunur karşılaştırma başlatır. Eylem ilerlemeyi gösterir ve zaman damgalı sonucunu başlatma kimliğinden ayrı tutar: değiştirilmiş kurulu dosyalar, belirsiz temel sürümler ve desteklenmeyen düğüm arka uçları doğrulanmış bir çalışan sürüme dönüşmez. Eşleşen giriş noktaları tam kurulum bütünlüğü olarak değil, kısmi denetimler olarak etiketlenir.

`omnitron release status <project>` aynı okuma modelini kullanır; isteğe bağlı aynı disk karşılaştırması için `--inspect-installed` ekleyin. Kanıt sınırları, JSON ve çıkış kodları için bkz. [Sürümler ve doğrulama](./releases.md#understand-what-is-built-and-what-is-running).

## Ayrıca bkz. {#see-also}

- [CLI](./cli.md) — terminalden aynı operatör yüzeyi
- [Servisler referansı](./services-reference.md) — web uygulamasının tükettiği her RPC
- [Mimari](./architecture.md) — web uygulamasının konumlandığı yer
- [Prism](../frontend/prism/index.md) — web uygulamasının kullandığı `@omnitron-dev/prism/netron` RPC istemcisini ve seçili UI bileşenlerini sağlar (UI'ın büyük kısmı MUI'dır)
- [netron-browser](../frontend/netron/browser.md) — Prism'in netron istemcisinin üzerine kurulduğu temel tarayıcı RPC aktarımı
