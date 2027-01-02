---
sidebar_position: 11
id: "tr/omnitron/console"
slug: "/tr/docs/omnitron/console"
title: "Web konsolu"
description: "Doğru uygulamayı bulun, hazırlık durumunu ve metrikleri birlikte okuyun ve Console görünümünü salt okunur bir CLI denetimiyle karşılaştırın."
locale: "tr"
canonicalId: "omnitron/console"
canonicalSha256: "28c47afd7cadf1e6"
---

# Web konsolu {#web-console}

Console iki farklı soruyu yanıtlamanıza yardımcı olur. **Süreç çevrimiçi mi?**
Örneğini (instance) ve neslini (generation) kontrol edin. **Trafiğe hizmet verebilir mi?**
Uygulamanın hazırlık (readiness) denetimlerini ve en son gözlemlerini inceleyin.

İşlettiğiniz bir kurulumda önce `omnitron webapp status` komutunu çalıştırın.
Console çalışıyorken rapordaki URL'yi açın ve oturum açın. Durdurulmuşsa
`omnitron webapp open` kısayolu geçici bir Console da başlatabilir.
Salt okunur bir denetim için status komutunu kullanın.

Bu kılavuz [0.4.47 Console](https://github.com/omnitron-dev/omni/tree/v0.4.47/apps/omnitron/webapp) sürümünü temel alır.
CLI ile aynı Netron RPC servislerini kullanır. Seçili çalışma alanı
ve izinleriniz, hangi verilerin ve eylemlerin kullanılabilir olduğunu belirler.

## Bir uyarıyı okuma {#read-a-warning}

Ekran görüntüleri, Console'un bir önizleme derlemesinden alınan örnek verileri kullanır.
Yığını (stack), hazırlık durumunu ve metrikleri karşılaştırın. Tam boyutta açmak için bir görsele tıklayın.

<ConsoleGuide hydrate="visible" locale="tr" />

1. **Sample → staging → Overview** görünümünde `search` için **Process** ve **Health**
   durumlarını karşılaştırın. Yedi uygulamanın tümü çevrimiçidir. Biri uyarı bildirir.
2. **search → Overview** bölümünü açın. Beş denetimden dördü geçer. Dizin kuyruğu
   bekleyen 42 belge olduğunu ve en eskisinin 35 saniye önce kuyruğa alındığını bildirir.
3. **Metrics** sekmesini açın. Süreç başladığından beri üç istek 5xx döndürmüştür.
   Gecikme kutucuğu 60 saniyeyi kapsar ve grafikler beş dakikayı gösterir.
   Yalnızca bu toplam sayıya bakarak hataların zamanını belirleyemezsiniz.
4. Uyarı civarındaki zaman aralığını incelemek için uygulama genel bakışında
   **View logs** seçeneğini kullanın. Yeniden başlatmayı düşünmeden önce kuyruğun
   boşalıp boşalmadığını kontrol edin. Tek başına sayı, dizinlemenin durup
   durmadığını söyleyemez.

Aynı yığının ikinci bir görünümü için `sample` projesi ve `staging` yığını ile
[salt okunur komut oluşturucuyu](./cli.md#inspect-one-stack) kullanın.
Bu adlardan herhangi biri mevcut hedefinizden farklıysa önce çalışma alanlarını değiştirin.

### Hangi başlatmayı okuyorum? {#which-launch}

Yerel uygulama kartında denetleyici tanıtıcısı (controller handle) ve süreç kimliği (PID)
ile birlikte **Runtime → Generation** değerini okuyun. Bir uygulama yeniden başlatmalar
arasında adını koruyabilir. Bir sonuca varmadan önce şu üç paneli kontrol edin.

| Panel | Okumanın kapsamı | Sonraki adım |
| --- | --- | --- |
| **Overview** | Süreç durumu ve hazırlık durumu ayrıdır. Farklı bir nesilden (generation) gelen bir rapor bu başlatmayı doğrulayamaz. | Önce uyarıları ve hataları okuyun. Raporun süresi dolduysa veya yenileme başarısız olduysa, önceki sonuçlara güvenmeden önce zaman damgasını kontrol edin. |
| **Logs** | Günlük takibi (tail) yerel uygulama tanıtıcısını izler. Birden fazla başlatmayı kapsayabilir. | Zamanları başlatma zamanıyla karşılaştırın. Sabit bir pencereyi okumak için **Pause** düğmesini, tek seferlik getirmek için **Refresh logs** düğmesini kullanın. |
| **Metrics** | Toplu veriler yerel tanıtıcı içindir. CPU ve bellek geçmişi ayrı bir izin gerektirir. | En son, ortalama ve tepe değerler için **History**, ardından **Data** seçimini yapın. Tire işareti mevcut bir örnek olmadığını, sıfır ise ölçülen değerin sıfır olduğunu ifade eder. |

**View logs** odağı Logs sekmesine taşır. Uygulama URL'sini `?tab=logs` veya
`?tab=metrics` ile yer imlerine ekleyebilirsiniz. Arama metni URL'ye eklenmez.
Panel değiştirmek önceki panelin arka plan okumalarını durdurur.

## Çalışma alanı ve yığın kapsamı {#workspace-and-stack-scope}

**Omnitron** denetleyiciyi ve yerel süreçlerini gösterir. **Projects** kayıt defterini açar. Yığınları, uygulamaları ve dağıtımlarıyla çalışmak için bir proje seçin. **Logs** ve **Topology** gibi sayfalar her iki çalışma alanında da mevcuttur ve ilgili envanteri gösterir.

Örneğin, `reports` ve `billing` projelerinin her ikisinin de `dev` yığınında `api` adlı bir uygulama çalıştırdığını varsayalım. Sistem **Overview** görünümünden `reports/dev/api` satırını açın. Hedef adres `/projects/reports/apps/dev/api` olur. Üst bilgi projeyi tanımlar ve kenar çubuğunda **Applications** etkin olur. Envanter erişimiyle üst içerik haritası (breadcrumb) uygulama listesini açar. Paylaşılan bir bağlantı, yeni bir sekme ve sayfa yenileme aynı uygulamayı işaret eder. Tarayıcının Geri düğmesi geldiğiniz çalışma alanına döner.

Bir projenin tam envanteri için **All stacks** seçeneğini belirleyin. Listeleri daraltmak için bir yığın seçin, örneğin `/projects/reports/apps?stack=dev`. Yığın ayrıntılarının `/projects/reports/stacks/dev` gibi kendi adresi vardır. Bir sürüm (release), kendi derleme projesine aittir ve birden çok yığından gözlemlere sahip olabilir. Bir yığın seçmek bu gözlemleri daraltır ve başlangıç dağıtım hedefini belirler.

Çalışma alanı rozeti projenin yığın sayısını gösterir. Alt bilgi mevcut kapsamı özetler. Dar ekranlarda üst bilgi yalnızca yığın adını gösterir. Uzun bir adı tam olarak okumak için seçiciyi açın.

## Tutarlı eylem yerleşimi {#consistent-action-placement}

Yatay kart ve satır kontrolleri, kaldırma eylemini başlangıç kenarına yerleştirir
ve sıradan komutlardan önce ek boşluk bırakır. Kart alt bilgileri bu sıradan
komutları bitiş kenarında bir arada tutar ve gruplar dar ekranlarda alt satıra
kayar. Yalnızca simgeden oluşan kontroller, yardımcı teknolojiler için eylemlerini
ve kaynaklarını tanımlar.

Taşma menüleri paylaşılan `RowActions` bileşenini kullanır: önce sıradan komutlar,
bir ayırıcının ardından en sonda yıkıcı komutlar yer alır. Klavye gezinmesi bu
sırayı izler ve Escape tetikleyicisine geri döner. Onay iletişim kutuları, İptal
seçeneğini açık yıkıcı onaydan önce tutar. Kontrollerin yeniden sıralanması rol
denetimlerini, sahiplik kısıtlamalarını, devre dışı durumları veya onay adımlarını
hiçbir zaman ortadan kaldırmaz.

## Tek klavye modeli {#one-keyboard-model}

Console üç odak düzeyi kullanır: **Console → çalışma alanı bölgesi → kontrol**.
Görünür odak halkası etkin kontrolü işaretler; dosya seçimi imleçten bağımsızdır.
Komut paleti, kenar çubuğuyla aynı yetkilendirilmiş gezinmeyi kullanır.
Klavye komutları mevcut eylemleri çağırır ve izin denetimlerini, onay
iletişim kutularını ve devre dışı durumları korur.

| Kapsam | Tuşlar | Eylem |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Kullanılabilir bir sayfa veya komut bul |
| Console | Ctrl/Cmd+/ | Klavye kılavuzunu aç |
| Bölgeler | F6 / Shift+F6 | Gezinme, araçlar, tablolar ve çalışma alanları arasında ileri / geri git |
| Mevcut görünüm | `/`, R | Kullanılabilir aramaya odaklan; mevcut görünümü yenile |
| Kontroller | Tab / Shift+Tab | Kontroller arasında gezin; ok tuşları sekmeleri ve menüleri çalıştırır |
| Tablolar | Up/Down, Home/End, Page Up/Down | Satırlara göz at; Enter açar, Space seçer, Escape görünüm alanına döner |
| Dosya listesi | Tab / Shift+Tab | Bir panele dosya listesinden gir; dar ekranlar dahil A/B arasında geçiş yap |
| Dosyalar | Escape | Dosya listesi ile kontrolleri arasında geçiş yap |
| Dosya listesi | Shift+Up/Down, Space, Ctrl/Cmd+A | Seçimi genişlet, bir dosyanın seçimini değiştir, yüklenen girdileri seç |
| Dosyalar | Enter, Left/Right, Alt+Left/Right | Aç, üst/seçili dizin, dizin geçmişi |
| Dosyalar | Ctrl/Cmd+L | Mevcut yolu düzenle |
| Dosyalar | F2, F4, F5, Delete | Yeniden adlandır, aç/düzenle, diğer panele kopyala, çöp kutusuna taşı |
| Günlükler | Home | Görüntülenen en son günlüklere atla |
| Topoloji | 0, 1 | Grafiği sığdır, okunabilir ölçeği geri yükle |

Kenar çubuğundan Tab ile, F6 ile veya programatik odakla bir dosya paneline
girmek, tıpkı işaretçiyle bir satır seçmek gibi doğrudan dosya listesine
odaklanır. Ardından Tab ile A/B arasında geçiş yapılır. Escape, olağan Tab
gezinmesinin kullanılabildiği panel araçlarına girer; Escape tekrar listeye
döner. Bir giriş alanına veya seçiciye tıklamak kasıtlı olarak yerel
davranışını korur. F6, iç içe geçmiş içerik haritaları (breadcrumb) hariç
çalışma alanı bölgeleri arasında hareket eder. Ayrıca SSH girişinden çıkar;
bir düzenleyici iletişim kutusunda ise asla arka plan kontrollerine değil, o
iletişim kutusunun sekmeleri, araçları ve belgesi arasında döngü yapar. Bunların
diğer kısayolları ve metin girişleri o yüzeyde kalır; Console yazılan
komutları, birleştirilen metni (IME) veya işlenmiş tuş olaylarını kesmez.
İletişim kutuları arka plan komutlarını askıya alır. Bellekte tutulan gizli bir
Files veya SSH çalışma alanı başka bir sayfanın kısayollarını çalıştıramaz.

Komut paleti Prism `CommandPalette` bileşenini kullanır; paylaşılan tablo ve
arama davranışı Prism `TableViewport` ve `SearchInput` bileşenlerinden gelir.
Yeni Console bölümleri anlamlı bölgeler için bu temel bileşenleri ve
`data-keyboard-region` özniteliğini kullanmalıdır. Mevcut arama/yenileme
düğmeleri `data-console-command` özniteliğini sunabilir; özelleşmiş çalışma
alanları yalnızca görünürken etkin olan bağlam eylemlerini `useConsoleActions` ile
kaydeder. Başka bir genel keydown dinleyicisi eklemekten kaçının. Her komutun
geri çağırımını (callback) işaretçi kontrolüyle paylaşın ve izinleri RPC
sınırında yeniden doğrulayın.

## Topolojide bağımlılık kanıtları {#dependency-evidence-in-topology}

Topoloji, ölçülen süreç/kapsayıcı (container) durumunu yapılandırılmış
ilişkilerle birleştirir. `OmnitronProject.getTopology`, başlatma oluşturucuyla
aynı uygulama tanımlarını, altyapı çözümleyicisini, ortam önceliğini ve yığın
kasa (vault) referanslarını kullanır. Salt okunur tanılama, yakalanmış önyükleme
meta verilerini ve yapılandırma dosyalarını kullanır; uygulama önyüklemelerini
asla içe aktarmaz veya uygulama kaynak kodunu derlemez. Meta veriler arka uç
aktarımları boyunca korunur. Yakalanmış bir bildirim bulunmadığında
dosya/ortam bağımlılıkları yine de gösterilir ve kapsam eksik olarak işaretlenir.
Veritabanı, Redis, S3 ve bildirilen servis uç noktalarının yanı sıra `dependsOn`
ilişkilerini çıkarır. Ayrı bir grafik yapılandırması gerekmez. Paylaşılan
servisler her tüketiciden bağlantı alır; harici uç noktalar, bağımsız çalışma
zamanı kanıtı elde edilene kadar **configured / unknown** durumuna sahip ayrı
düğümlerdir. Yerel bir geri döngü (loopback) uç noktası, servisi ve yayımlanan
portu tam olarak tek bir sağlayıcıyı tanımladığında aynı daemon üzerindeki başka
bir projede bulunan paylaşılan bir kapsayıcıyla eşleşebilir. Uzak geri döngü
adresleri kendi fiziksel düğümlerinde kalır; belirsiz eşleşmeler yapılandırılmış
uç nokta olarak kalır. Sistem görünümü uygulamaya özgü kapsam uyarılarını
yalnızca görüntülediği uygulamalarla sınırlar; proje görünümleri ise kendi
yığın kapsamlarını korur.

Sağlayıcıları, tüketicileri ve her ilişkiyi kuran yapılandırma anahtarlarını
incelemek için bir düğüm seçin ve **Connections** sekmesini açın. Oklar
tüketiciden sağlayıcıya doğru yönelir; sahiplik bağlantılarında **Provisioned for**
yazar. Kesikli bağımlılık bağlantıları ölçülen trafiği değil yapılandırmayı
tanımlar. Kullanıcı bilgileri (userinfo), URL yolları, sorgu parametreleri,
hash'ler ve kimlik bilgileri bu topoloji yanıtına asla girmez. Eksik tanımlar
veya kullanılamayan arka uç desteği, eksiksiz gibi görünen boş bir grafik
yerine eksik veri mesajı üretir.

Sistem çalışma alanı bu daemon'ın uygulamalarını ve kapsayıcılarını projeler
genelindeki uzak yığın gözlemleriyle birleştirir; bir proje çalışma alanı bu
envanteri daraltır. Bu bir paket izleme (packet trace) değildir: yalnızca
uygulama kodu içinde oluşturulan keyfi bağlantılar çıkarılmaz ve mevcut
yapılandırma henüz yeniden başlatılmamış bir süreçten farklı olabilir. Yeşil bir
kapsayıcı, her tüketicinin ona olan bağlantısını değil, kendi bildirdiği sağlığı
doğrular.

CLI aynı kanıtları döndürür:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Tüketici/sağlayıcı şeritleri bağlantılar için yer bırakır ve dar ekranlarda tek
sütuna akacak şekilde yeniden düzenlenir. Bir düğümü seçmek bağlantılarını
vurgular; denetçi (inspector) ayrıca metinsel bir gösterim de sunar. Kontrol
düzlemi boş bir uygulama projesi olarak değil, sistem çalışma alanı olarak bir
kez görünür. Paket kimliği, onu tesadüfen `omnitron` olarak adlandırılmış bir
kullanıcı uygulamasından ayırt eder.

## Teknoloji yığını {#tech-stack}

| Katman | Seçim |
| ----- | ------ |
| Çatı | React 19 |
| Derleme | `@vitejs/plugin-react-swc` ile Vite 8 |
| Yönlendirme | `react-router-dom` 7 |
| Arayüz bileşenleri | `@mui/material` (Emotion) ve `@omnitron-dev/prism` paketinden seçili bileşenler |
| RPC istemcisi | HTTP + WebSocket üzerinden `@omnitron-dev/prism/netron` (`createMultiBackendClient`) |
| Grafikler | Prism `Chart` / `useChart` (gecikmeli yüklenen ApexCharts) |
| Çizgeler | `@xyflow/react` v13 (topoloji, bağımlılık çizgeleri) |
| Durum yönetimi | `src/stores/` içindeki `zustand` depoları |
| Kod bölme | Sayfa başına `React.lazy()`; xterm SSH ile yüklenir; Prism bileşenleri açık alt yollar kullanır |

## Dosya sistemi düzeni {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — olduğu gibi sunulan statik varlıklar
- `src/`
  - `main.tsx` — giriş noktası
  - `app.tsx` — <App/> kök bileşeni
  - `routes/` — yönlendirici tanımı
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — Gecikmeli yüklenen Console bölümleri
  - `components/` — paylaşılan arayüz yapı taşları
  - `hooks/` — özel React hook'ları
  - `netron/` — Netron istemcisi ve tiplenmiş daemon servis bağlamaları
  - `auth/` — oturum, etkin izinler ve sayfa erişimi
  - `stores/` — zustand durum depoları
  - `assets/` — simgeler
  - `utils/`
  - `stubs/` — Prism tarafından çekilen Node yerleşikleri için fs/path taslakları (stub)
:::

## Rota haritası {#route-map}

Kenar çubuğu ve komut paleti aynı hedefleri, izinleri ve beş görev grubunu
(**Workspace**, **Delivery**, **Observability**, **Infrastructure** ve
**Administration**) kullanır. Üst bilgi; etiketli bir **Commands** tetikleyicisi
(`Ctrl/Cmd+K`) ile kullanıcı adınızı ve rolünüzü, açık tema seçeneklerini
(**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts** ve
**Sign out** öğelerini gösteren bir **Account** menüsü sunar. Console her okuma
veya eylemi çağırdığında daemon bunu denetler. Oturum açtıktan sonra bir kaynağı
çalışma alanına ve genel adına göre açın. Geçersiz veya yetkisiz adresler,
reddedilen sorguları yeniden çalıştırmadan erişilebilen ilk açılış sayfasına
doğrudan bağlantı içeren bir kullanılamıyor bildirimi gösterir; kayıtlı yer imleri
gezinmeden önce izinleri ve mevcut yığınları doğrular.

| Nerede | Bölümler | Örnek URL'ler |
| --- | --- | --- |
| Sistem | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings ve Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proje | Applications ve Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Her ikisi | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers ve Dashboard Builder | `/` ve `/projects/reports`, `/flows` ve `/projects/reports/flows`, `/metrics` ve `/projects/reports/metrics?stack=dev` |

Yerel bir proje uygulaması, kendi projesinin **Applications** bölümünde açılır. Uzak bir dağıtım, kendisini raporlayan yığını açar. Bağımsız bir işlem denetleyiciye aittir ve sistem **Overview** sayfasından incelenebilir. Bir hesabın bir işlemi inceleme izni ile başlatma veya durdurma izni ayrı ayrı denetlenir.

## Sayfa bazında {#page-by-page}

### Genel Bakış {#dashboard}

Uzak bir düğümde gözlemlenenler de dahil olmak üzere uygulamalarını görmek için
bir proje ve yığın seçin. Sistem çalışma alanında envanter, bu daemon'ın
işlemlerini kapsar; işlemler kayıtlı projeye göre daraltılabilir **By project**
satırlarında (proje başına sorun sayılarını ve çevrimiçi toplamları gösterir,
ayrıca ayrı bir **Unassigned processes** grubu içerir) gruplanır ve her
uygulamayı kaynak kullanımına göre yan yana karşılaştırmak için bir **List**
geçişi sunar. Bir uygulama ayrıntı sayfasından dönüldüğünde çalışma alanı,
satır, arama/filtreler, görünüm modu ve daraltılmış gruplar geri yüklenir.
Özet, çevrimiçi uygulamaları ve çalışan yığınları sayar; seçim için raporlanan
CPU ve yerleşik bellek değerlerini toplar.

**Process** ve **Health** sütunlarını birlikte okuyun. Bir uygulama çevrimiçiyken
sağlık yoklaması başarısız oluyor olabilir. **Health unknown**, denetleyicinin
herhangi bir gözleme sahip olmadığı anlamına gelir. Doğrulanmış hatalar ve
performansı düşmüş uygulamalar ilk sırada listelenir. Tabloyu daraltmak için
uygulama arama alanını (**Filter applications**, Escape odağı koruyarak temizler)
**Needs attention** ile birlikte kullanın. Durdurulmuş uygulamalar yer tutucu
sıfır CPU, bellek, çalışma süresi ve yeniden başlatma sayılarını gizler;
**Resource distribution** yalnızca çevrimiçi uygulamaları kapsar. URL projede
artık bulunmayan bir yığını seçerse, Overview **View all stacks** seçeneğini
içeren bir uyarı gösterir. **Metrics** sayfasına doğrudan sistem çalışma alanından
da bağlantı verilir. Uygun erişimle, yerel bir ad o uygulamayı, uzak bir ad ise
kendisini raporlayan yığını açar.

Seçimdeki en yüksek altı CPU veya bellek ölçümünü karşılaştırmak için
**Resource distribution** bölümünü genişletin. Console 0.4.13 sürümünden itibaren
başlık ve açma/kapama oku tek bir geçiş öğesini paylaşır. Klavye kullanıcıları
Tab ile üzerine odaklanabilir ve Enter veya Space ile açıp kapatabilir. Ölçek en
büyük ölçümü takip eder. Birden fazla çekirdek kullanıldığında CPU %100'ü
aşabilir. Başarısız bir yenileme kaynağı belirtir ve son kullanılabilir
ölçümleri korur. İlk başarılı envanter okumasından önce Console hatayı gösterir ve
**Retry** seçeneğini sunar. Gizli bir sekmede periyodik yoklama duraklatılır.

### Uygulama listesi ve ayrıntıları {#apps-list--detail}

Bir projede **Applications** bölümünü açın. Her satır bir dağıtımı ve onun yığınını, işlem durumunu, gözlemlenen sağlığını, örneklerini, PID değerini, çalışma süresini, CPU ve bellek kullanımını tanımlar. Uygulama veya yığın adına göre arayın ya da işlem durumuna göre filtreleyin. Bu filtreleri temizlemek, seçili yığın içindeki envanteri geri yükler.

Yerel bir uygulama için **Overview**; işlem ölçümlerini, bildirilen işlem havuzlarını, izleme derleme durumunu (**Watch off**, **Watch unconfirmed**, kabul edilen nesle karşı derleme denemesi ve kurtarma sonrasında **Last failed update seen here**) ve sağlık kontrollerini gösterir. **Logs** günlük kayıtlarını ve düzey filtrelerini gösterir; doğrudan seçili çalışma zamanı için açılır ve geri döndüğünüzde önceki liste filtrelerinizi korur. **Metrics** açıldığında geçmişini yükler. İlgili izinlere sahip operatörler durdurulmuş bir uygulamayı başlatabilir, çalışan bir uygulamayı yeniden başlatabilir veya durdurabilir ya da gözlemleri yenileyebilir. Sekme içi paylaşılan bir bekleyen komut koruması **Applications**, uygulama ayrıntıları ve **Topology** görünümlerini kapsar (tek bir işleme yapılan eşzamanlı tıklamaların komutları yinelememesi için tanıtıcı başına devam eden bir kilit tutar ve **Restart** işlemini onaylamak için yalnızca bir PID değişikliği değil, yeni bir başlatma nesli gerektirir); hatalar o proje, yığın ve tanıtıcı kapsamıyla sınırlı kalır. Bir komut zaman aşımına uğrarsa veya RPC onayını kaybederse Console, hatayı kesinlik olarak bildirmek yerine yeniden denemeden önce işlemi kontrol etmenizi önerir ve envanteri yeniler. Uzak yaşam döngüsü eylemleri hedef yığına aittir.

### Yığınlar {#stacks}

**Stacks**, çalışma zamanı durumu, çevrimiçi ve yapılandırılmış uygulamalar ile
düğüm sayısı dahil olmak üzere geçerli kapsam için kartlar gösterir.

Çalışma zamanını incelemek için bir yığın açın. Özet bölümü hazır olma
durumunu, kapsamı (uygulama envanteri kısmi olduğunda `X/Y nodes observed` dahil),
çoğaltma sağlığını (bir düğüm güncel bir kuyrukla bile önem derecesi veya son
bir hata bildirdiğinde `Check replication on N node(s)` uyarısını işaretleyerek)
ve gözlemlenen herhangi bir arıza ya da koruma sorununu (`Not ready`) gösterir.
**Runtime**, uygulamaları ve altyapıyı, talep edilene kadar PID, çalışma süresi ve
tek örnek sütunlarını daraltılmış tutan bir **Process details** geçişiyle birlikte
listeler. **Releases & history** açıldığında başlatma kanıtlarını ve kaydedilen
sonuçları tembel (lazy) olarak yükler ve sürüm durumunu yalnızca etkinken yoklar.
**Configuration** bildirimi ve altyapı politikasını gösterir. İzin verilen bir
değişikliğe sahip bir operatör için bu sekme **Configuration & actions** olarak
görünür. Başlatma, dağıtım ve durdurma normal inceleme ve yetkilendirme yollarını
kullanır.

Onaylanmış imzalı durdurma işlemine sahip bir yığın, operatörlere **Resume installed apps** seçeneğini sunar. Ayrıntı sayfası her hedefin alındısını, onaylanan uygulamalarını ve başarısızlık nedenini gösterir. Kısmi bir kurtarma veya eski bir alındının ardından **Review new stop…** yeni bir inceleme için envanteri açar. Bkz. [Kurulu uygulamaları sürdürme](./projects.md#resume-installed-applications).

Bir yığın kartındaki veya ayrıntı sayfasındaki **Diagnose** seçeneği, isteğe bağlı
bir hazırlık raporu açar. Bu işlem Start'tan ayrıdır: hiçbir zaman hizmet
sağlamaz, uygulama başlatmaz, konteyner sağlık komutlarını çalıştırmaz veya
geçiş (migration) uygulamaz. İlerleme göstergesi hemen görünür; sonuçlar bir
gözlem zamanı, tekil nedenler ve sonraki eylemler içerir. **Needs attention**
doğrulanmış kontrolleri gizler. Başarısız bir yenileme önceki raporu korur ve
onu bayat olarak işaretler.

Rapor **Verified**, **Planned change**, **Blocked** ve **Not verified**
durumlarını birbirinden ayırır. Mevcut olmayan bir PostgreSQL konteyneri planlı
bir oluşturma olabilir; başka bir yığına ait bir ad veya dolu bir bağlantı noktası
engelleyicidir. Eksik görüntüler çekilmeyi (pull) gerektirir; eksik
adlandırılmış birimler boş olarak başlatılır. Eksik bağlama noktaları (bind mount),
kullanılabilir boş bir yapılandırma dizini olarak ele alınmak yerine başlatmayı
engeller.

Salt okunur tanılama, kayıtlı önyükleme bildirimlerini ve geçerli statik uygulama
yapılandırmasını kullanır. Eksik veya değişmiş bildirimler doğrulanmamış kalır.
Yöneticiler, güvenilen proje kodunu yalıtılmış işlemlerde açıkça içe aktaran
**Refresh declarations…** seçeneğini kullanabilir ve ardından tanılamayı
tekrarlayabilir. Bu, raporu görüntülemekten bağımsız bir izindir.

İlk uygulama yerel Docker önkoşullarını denetler. Uzak yığınlar için
yapılandırmayı ve yerleşimi doğrular ancak hedef ana bilgisayar önkoşullarını
açıkça doğrulanmamış bırakır; bu iş istasyonunun Docker ortamını hiçbir zaman uzak
bir düğüm için kanıt olarak kullanmaz. Tamamlayıcı RPC ve ana bilgisayar hizmeti
kanıtları için Nodes tanılamasını ve `omnitron infra inspect project/stack`
komutunu kullanın. Veritabanı kimlik bilgileri, şema, geçişler ve başarılı
uygulama başlatma bu denetimin kapsamı dışında kalır.

Yığın ve uygulama oranları sırasıyla **çalışan / yapılandırılmış** ve
**çevrimiçi / yapılandırılmış dağıtımlar** anlamına gelir. Çalışan bir uzak yığına
ve durdurulmuş bir yerel yığına sahip bir proje `1/2 stacks`, her iki yığında da
bildirilen altı uygulama ise `6/12 apps` gösterir. Yalnızca yerel yığını seçmek
`0/1` ve `0/6` verir. Alt bilgi ve pano, yığınları ve uygulamaları aynı envanter
yanıtından okur; geç gelen yanıtlar başka bir çalışma alanının sayaçlarının
yerini alamaz. Başarısız gözlemler, bayat işaretiyle sayılarını korur. Çalışma
alanı menüsü, gözlemlenmemiş durumu canlı gibi sunmak yerine etkin olmayan
projeler için yapılandırılmış yığın toplamlarını gösterir.

Yerel bir yığının sürüm kartı, kalıcı seçimini **Release for next start** olarak
etiketler. Bir sürümü kontrol etmek için **Deploy release…** seçeneğini açın.
**Prepare release** bir bakım penceresinden önce dosyalarını doğrular. Adayın
bildirimleri eksik veya bayatsa, bir yönetici o sürüm ve yığın için
**Update declarations…** seçeneğini seçebilir. İletişim kutusu yakalamadan sonra
kabulü tekrar denetler. **Inspect stack**, geçerli işlemlerinin durdurulması
gerektiğinde hedefi açar.
Onaylanmış bir durdurmanın ardından **Deploy** seçili kodu başlatır. Bir başlatma
devam ederken yinelenen başlatmaları veya yanlışlıkla yeniden denemeleri önlemek
için sürüm dağıtım iletişim kutusu, senkron bir gönderim referansını sekme ve
operatör başına bir `sessionStorage` işaretçisi (`omnitron.submitted.*`) ile
birleştirir ve canlı bir geçen süre zamanlayıcısı (`aria-live="off"` ile
`role="timer"`, belirsiz aşamaları `aria-valuetext` aracılığıyla duyurur)
görüntüler. Bir başlatma `outcome.state === 'unconfirmed'` döndürdüğünde iletişim
kutusu; 64 hex karakterlik `review.digest`, `nodeId`, `releaseId`,
`rollbackRelease`, `recoveryRunId` ve `manifestSha256` değerlerine bağlı bir
`DeploymentObservation` kaydeder, yığın durumunu her 5 saniyede bir yoklar ve
başlatmayı yeniden göndermeden çalışan yığını doğrulamak için
**Check launch status** seçeneğini sunar. **Use working tree…**, kaynak
başlatmalarına izin veren durdurulmuş yerel yığınlarda görünür. Yığını kayıtlı
dizininden başlatır ve gelecekteki yeniden başlatmalar için seçimi değiştirir.

**Review stop…** içinde yalnızca uygulamaları durdurmak için
**Keep infrastructure** seçeneğini etkinleştirin. Onay **Stop applications**
olur ve envanter korunan kaynakları **Containers kept** olarak etiketler. Seçenek
kapalıyken **Stop stack**, uygulama çıkışından sonra listelenen
**Containers to remove** öğelerini kaldırır. Mod değiştirmek önceki incelemeyi
atar ve yeni bir özet alır; yedek inceleme yüklenirken, eksik kaldığında veya
denetleyici tarafından desteklenmediğinde onay devre dışı kalır. Bir izleyici aynı
envanteri inceleyebilir ancak her iki durdurmayı da yürütemez. Korunan
konteynerler, uygulama durumu **Stopped** olduğunda bile çalışma zamanı
tanılamalarında görünür kalır. Her iki mod da seçili sürümü temizlemez ve ikisi
de açık bir başlatma yapılana kadar otomatik uygulama sürdürmeyi devre dışı
bırakır.

Seçili kimlik (ID) başlatma niyetidir. Geçerli uygulama sağlığı ve sahipten
gelen herhangi bir sürüm kanıtı gerçek yürütmeyi tanımlar. Tek başına bir aktarım
kaydı veya seçili bir kimlik, çalışan her işlemin o sürümü yüklediğini
kanıtlayamaz. CLI ve veri kurtarma sınırları için bkz.
[Yerel bir yığını sabitleme](./releases.md#pin-a-local-stack).

### Günlükler {#logs}

Genel görüntüleyici yerel ve çoğaltılmış uygulama günlüklerini içerir. Tam bir uygulama tanıtıcısı ve isteğe bağlı olarak kayıtlı bir uzak düğüm seçin. Varsayılan değer daemon günlüğü olarak kalır; **Tüm Uygulamalar** seçeneğini belirlemek bu uygulama filtresini kaldırır.

**Düğümler → Tanılama → Bu düğümde çalışanlar → Günlükler** yolu hem uygulamayı hem de kayıt defteri düğümünü `/logs?app=…&node=…` adresine taşır. Bu, üretim projesi yerel makinede kayıtlı olmayan uygulamalar için de çalışır. Aynı tanılama ekranı, her uygulamanın sağlık kararını ve tekil kontrollerini süreç durumundan ayrı olarak gösterir: çevrimiçi bir süreç yine de sağlıksız bir posta kuyruğuna sahip olabilir.

Tanılama; RPC aktarımını, kimlik doğrulamayı, sinyal (heartbeat) güncelliğini ve yeniden deneme zamanlamasını, çoğaltma birikiminden ve onaylardan ayrı olarak raporlar. Okuma hataları, boş bir kuyruk veya incelenmemiş bir düğüm gibi görünmek yerine nedenlerini korur. Geçmiş onarımlar ayrı doğrulanan/geri yüklenen sayıları gösterir; okunamayan bir mutabakat günlüğü uyarı olarak kalır. Aynı yorumlama `omnitron node check <id>` komutu üzerinden de kullanılabilir; bkz. [operasyonel tanılama](./diagnostics.md#rpc-connection-and-replication).

Tanılama, çoğaltma kanalını isteğe bağlı telemetri aktarıcısından (relay) ayırır. Güncellenmiş her düğüm aktarıcı gözlemini sunar: bir denetleyici yerel bir veritabanı toplayıcı bildirebilir; bir worker ise açıkça **uygulanamaz** bildirir ve kalıcı çoğaltmayı işaret eder. Eski bir arka uçtaki eksik uç nokta, kimlik doğrulama ve bağlantı hataları gibi **kullanılamıyor** durumunda kalır. CLI ve Console aynı sözleşmeyi yorumlar; veri yokluğu hiçbir zaman uydurma bir sağlıklı veya sıfır kayıplı okuma değerine dönüşmez.

Canlı mod `OmnitronLogs.streamLogs` yöntemini yoklar; zaman aralıkları ve eski sayfalar `queryLogs` kullanır. Her ikisi de aynı düğüm, uygulama, düzey ve etiket filtrelerini uygular. Geçmiş sayfalama işlemi hem `from` hem de `to` sınırlarını dondurur ve her sayfada sınır satırını yeniden okur; imlecin altındaki geçmiş kayarsa, Console kayıtları atlamak veya çoğaltmak yerine yenileme yapmanızı ister. Filtreleri temizlemek seçili proje ve yığın URL parametrelerini korur. Uygulama, düğüm ve ileti araması görünür kalır. **Filtreler** bölümü etiketleri, düzeyleri, zaman aralıklarını ve kopyalanabilir CLI komutunu genişletir; sayacı, daraltılmış durumdayken bile etkin gelişmiş filtre gruplarını gösterir. Bu paneli daraltmak sorguyu sıfırlamaz. İletiler dar ekranlarda ayrı bir satır kaplar ve yapılandırılmış üst verisi olmayan kayıtlar dahil olmak üzere Enter, Space veya bir işaretçi ile genişletilir. Metin ve önem derecesi renkleri etkin açık veya koyu temayı izler.
Arama, saklanan kayıtlardaki birebir ileti metniyle eşleşir. Düzey filtresi, canlı ve geçmiş görünümlerde seçilen her düzeyi tam olarak eşleştirir. Kaynağı tanınabilir bir önem derecesi sağlamamış iletileri bulmak için `unknown` seçeneğini belirleyin. Uzak bir düğümde aynı seçim için `omnitron logs <app> --node <node> --level unknown` komutunu kullanın. `--level warn` gibi dereceli bir CLI filtresi daha yüksek önem derecelerini de içerir. Kaynak düğümü, yapılandırılmış üst verileri incelemek ve —bir `traceId` mevcut olduğunda— günlük filtrelerinizi kaybetmeden **İzler** görünümünde doğrudan ilgili dağıtık ize atlamak için bir satırı genişletin.

Kopyalama denetimi, seçili uygulama/düğüm kapsamı için `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` komutunu sağlar. Arama, düzey ve zaman filtreleri bu temel komuta dahil edilmez; CLI `--grep` seçeneği bir düzenli ifadedir. Seçili çalışma alanını kaybetmeden etkin günlük filtrelerini temizlemek için **Filtreleri temizle** düğmesini kullanın.

Rolü `OmnitronTelemetry.previewReset` ve `OmnitronTelemetry.resetHistory` yetkilerini içeren yöneticiler **Günlükler** sayfasında **Geçmişi sıfırla** seçeneğini de görür. Onay işlemi, yazılan bir onay ifadesiyle (`RESET LOGS` veya `RESET BOTH`) Prism'in `ReviewDialog` bileşenini kullanır ve onay yanıtı kaybolursa [`omnitron telemetry reset`](./cli.md#telemetry-reset) ile eşleşecek şekilde **Denetim kaydını kontrol et** seçeneğini sunar.

### Metrikler {#metrics}

**Metrikler**, CPU ve yerleşik bellek için 5 dakikalık, 15 dakikalık ve 1 saatlik pencerelerle Prism grafiklerini kullanır. Zaman dilimleri sırasıyla 10 saniyelik, 30 saniyelik ve 1 dakikalık ortalamalardır. Zaman etiketleri tarayıcının yerel saat dilimini kullanır; bayt değerleri ikili birimler (KiB, MiB, GiB) cinsindendir. CPU %100 ile sınırlandırılmaz.

Sistem çalışma alanında kartlar denetleyicinin süreçlerini özetler. Bir projede ise **Uygulamalar** ile aynı envanteri kullanarak seçili yığınlardaki uygulamaları sayar. Geçmiş verileri metrik, uygulama ve raporlayan düğüm kimliğini korur. Uzak yığın takma adları yığın dağıtımlarından ve düğüm kayıt defterinden çözümlenir; başka bir makinedeki eşleşen bir uygulama adı dahil edilmez. Uygulama toplamları varsayılandır; alt süreç satırları isteğe bağlıdır ve üst toplamlara eklenmemelidir.

- İşaretçi veya klavye ile bir seri yongasını seçerek gizleyin/gösterin ve etiketli CPU ile bellek kaynaklarını doğrudan karşılaştırın (mobil görünüm alanlarındaki erişilebilir kompakt okumalar dahil).
- **Veri**, en son değer, ortalama, tepe değer, örnek sayısı ve son örnek zamanını içeren klavye ile kaydırılabilir bir tablo açar. Ortalama ve tepe değer, ham olay düzeyindeki uç değerleri değil döndürülen zaman dilimlerini tanımlar.
- Eksik zaman dilimleri çizgiyi keser. Boş bir pencere ile başarısız bir sorgu farklı durumlara sahiptir; başarısız yenilemeler önceki grafiği görünür bir uyarı ile korur. Depolama tanılaması ayrıca disk baskısı altındaki kasıtlı arşiv kısıtlamasını (uyarı olmadan durum ayrıntısında gösterilen `sampledOut`) arabellek taşması kayıplarından (`droppedSamples`) ayırır.
- **Canlı**, 10 saniyelik yoklamayı denetler. Elle yenileme kullanılabilir durumda kalır. Kapsam veya pencere değiştirmek, Canlı modu duraklatılmış olsa bile bu seçimi bir kez yükler.
- Günlük alımı açıkça daemon genelindedir. İsteğe bağlı **Günlük deposu** paneli, seçilen zaman penceresinden bağımsız olarak tüm projeler için kümülatif sayıları gösterir. Depo taraması yalnızca panel genişletilmişken ve otomatik olarak en fazla dakikada bir kez çalışır.
- `OmnitronTelemetry.previewReset` ve `OmnitronTelemetry.resetHistory` yetkilerine sahip yöneticiler, denetleyici metrik geçmişini önizlemek ve temizlemek için **Metrikler** üzerinden **Geçmişi sıfırla** seçeneğini açabilir (`ReviewDialog` içinde `RESET METRICS` veya `RESET BOTH`); yanıt bilinmiyorsa **Denetim kaydını kontrol et** seçeneği kullanılabilir.

Paneller oluşturmak için her iki çalışma alanında da [Pano Oluşturucu](#dashboard-builder) aracını kullanın. **Metrikler** ve **Pano Oluşturucu** tek bir geçmiş okuyucusunu paylaşır; bu nedenle zaman aralığını değiştirmek süreç envanterini, günlük sayılarını veya depolama durumunu yeniden getirmez.

### Topoloji {#topology}

**Çalışma Alanı** eylemi [hedef düzenleyiciyi](./topology.md) açar: sürümlendirilmiş taslaklar, yerleşim doğrulaması, **Replika kapasitesi** paneli (yığın `capacity` değeri bildirildiğinde **Taslağa replika ekle** ile), bağlantı kanıtları ve gözden geçirilmiş kabul. Kabul edilen hedefler dağıtım ve yeniden başlatma yapılandırmasından ayrıdır; çalışma zamanı geçişleri düzenleyici tarafından yürütülmez.

`/topology`, `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` ve `OmnitronInfra.listContainers` üzerinden oluşturulan bir dağıtım diyagramıdır. Seçili yığının makinelerini, uygulamalarını, sağlanan servislerini ve ağ geçidini gösterir. Kenarlar, gözlemlenen ağ trafiğini değil bildirilen servis sahipliğini/bağımlılıklarını temsil eder. Eksik bir okuma açıkça etiketlenir.

Grafik, her dağıtımı pencereye sığdırmak için küçültmek yerine okunabilir bir ölçekte (tek bir kart sığdığında %100) açılır. Kompakt Prism kartları bir ad, durum ve temel okumaları gösterir; süreç listeleri, imaj tanımlayıcıları ve tam yapılandırma denetçide yer alır. Bağımlılık grafikleri, net bir yönlendirme boşluğuyla tüketici/sağlayıcı şeritleri kullanır; dar ekranlarda tek sütuna dönüşür. Bağımlılık kanıtı olmayan grafikler kompakt bir ızgara kullanır. Bağlantılar denetçisi her bağlantı için kanıtları açıklar.

Araç çubuğu düğüm arama, grafik ve liste görünümleri, yakınlaştırma, yerleşim kilidi, tam ekran ve yenileme işlevlerini sunar. **Grafiği sığdır** her düğümü gösterir. Okunabilir bir ölçeğe dönmek için yüzde değerine tıklayın. Kaydırmak için tuvali sürükleyin, yakınlaştırmak için kıstırma hareketi yapın veya kaydırırken Ctrl/Command tuşunu basılı tutun. Tuval odaktayken ok tuşları kaydırır, `+` ve `-` yakınlaştırır/uzaklaştırır, `0` grafiği sığdırır ve `1` okunabilir görünümü geri yükler. Mini haritanın görünüm alanı çevresinde bir iç boşluğu vardır ve bir denetçi açıkken dahil olmak üzere tuvalde yeterli alan olduğunda görünür.

Yeniden konumlandırmak için bir kartı sürükleyin. Odaklanılmış bir kart ok tuşlarıyla hareket eder. Daha uzağa taşımak için Shift tuşunu basılı tutun. **Düğüm konumlarını kilitle** yanlışlıkla hareket ettirmeyi önler. Yerleşimler, seçili proje ve yığın için bu tarayıcıdaki yoklamalar ve sayfa yenilemeleri boyunca kalıcıdır. **Düğümleri düzenle** bu yerleşimleri temizler ve duyarlı düzeni geri yükler. Bir düğümü aramak veya seçmek onu okunabilir bir ölçekte görünüme getirir. Bir kartı taşımak yalnızca harita üzerindeki konumunu değiştirir.

Bildirilen bağlantılar ayrı portlar kullanır ve araya giren kartların etrafından kıvrılır. Paylaşılan bağımlılıklar ayrı hatlar kullanır. Aynı sütundaki kartlar arasındaki bağlantılar yanlarındaki boş alanı kullanır. Geniş tuvaller dağıtım gruplarını yan yana yerleştirir. Dar ekranlar tek sütun sunar. Doğrudan bağlantılarını vurgulamak için bir düğüm seçin veya bunları yalıtmak için **Bağlantılara odaklan** seçeneğini belirleyin. Kaydedilmiş kanıtlar için **Bağlantılar** sekmesini açın. Bir kart bir rotayı engellerse, ilişkisi bu listede kullanılabilir kalır.

Bir düğüm seçmek geniş pencerelerde grafiğin yanında bir denetçi, dar pencerelerde ise kalıcı bir alt sayfa açar. Prism sekmeleri mevcut genel bakış, bağlantılar, yapılandırma, metrikler ve günlükleri sunar. Yerel uygulamalar için CPU/bellek geçmişi, çekmece açıldığında uydurulan örneklerden değil metrik servisinden gelir. Okumalar yoklama ile güncellenir; kapsam değiştirmek eski seçimi temizler. Bilinmeyen ana bilgisayar kapasitesi bir gösterge olarak işlenmez. Yerel yaşam döngüsü denetimleri Console izinlerini izler; uzak uygulamalar sahip oldukları yığın üzerinden yönetilmeye devam eder.

### Konteynerler {#containers}

Omnitron çalışma alanındaki `/containers`, kontrol düzlemi ve atanmamış konteynerler dahil olmak üzere bu denetleyicinin Docker envanterini gösterir. Bir projede **Tüm yığınlar**, o projeye ait yerel konteynerleri gösterir ve uzak yığınlarına bağlantı verir. Yerel bir yığın seçimi, tabloyu kayıtlı sahiplik etiketleriyle daraltır. **Yerel toplam** bu kapsamdaki satırları sayar.

Uzak veya küme yığını seçmek, yığın ayrıntı sayfasıyla aynı gözlemlere sahip, düğüme göre gruplandırılmış salt okunur altyapıyı gösterir. Kullanılabilir her satır, bildirilen portları, yaşam döngüsü, sağlığı ve kurulumuyla birlikte servisi ve konteyneri gösterir. Bir düğüm boş bir envanter bildirebilir. Kullanılamayan bir envanter kapsamını ve bildirilen nedeni gösterir. Çalışma zamanı durumu henüz gözlemlenmemiş bildirimleri incelemek için **Yapılandırılmış servisler** bölümünü genişletin.

Doğrudan giriş, eksik yığın konumlarını paylaşılan proje deposu üzerinden yükler. Bilinmeyen konumlar yükleniyor durumunu gösterir; başarısız okumalar hatayı açıklar ve Yeniden Dene seçeneğini sunar. Sayfa, kullanılamayan yığın üst verilerini hiçbir zaman uzak yığın bulunmadığının kanıtı olarak değerlendirmez. Durum çubuğu sürekli yenilemeyi yönetir ve eşzamanlı okuyucular tek bir isteği paylaşır.

Envanter; gözlemlenen durumu, imajı, sağlığı, yayımlanan portları ve kapsamı gösterir. **Bildirilmedi** durumu sağlık oluşturmaz ve **Hazır değil** durumu, toplu Docker sağlığından bağımsız olarak en son yerel konteyner yoklamasını (`probeIssue`) inceler. Ana bilgisayar birim marjlarını, MinIO yazma sınırlarını (eski tahminlerin yeniden kullanılmasını önleyen süresi dolmuş anlık görüntü korumalarıyla) ve etkin veya duraklatılmış depolama toplu rezervasyonlarını incelemek için **Alanı kontrol et** seçeneğini açın. Bir satırdan günlükleri inceleyin. Başlatma, durdurma, kaldırma ve günlük yükleme işlemleri, her mutasyonu incelenen konteynerin tam Docker kimliğine (`expectedContainerId`) bağlar, etkilenen konteyner üzerinde ilerlemeyi gösterir, yenilemeler boyunca onaylanmamış yanıtları uzlaştırır ve eski bir tıklamanın yeniden oluşturulmuş bir konteyner üzerinde işlem yapamaması için eşzamanlı yinelenen eylemleri engeller. Bir yaşam döngüsü isteğinden sonra Console, başka bir eylemi etkinleştirmeden önce gözlemlenen envanteri yeniler. Zaman aşımı veya bağlantısı kesilmiş RPC, onayın kullanılamadığı anlamına gelir: işlem zaten tamamlanmış olabilir. Console bu belirsizliği gösterir ve mutasyonu hiçbir zaman otomatik olarak yeniden oynatmaz. Yenileme de başarısız olursa tablo son envanteri ayrı bir okuma hatasıyla birlikte korur; yeniden denemeden önce mevcut durumu inceleyin. Diğer hatalar bildirilen nedenlerini korur. Yaşam döngüsü eylemleri yine de rollere ve sahipliğe uyar. **Salt okunur** göstergesi küme veya platform kısıtlamalarını açıklar; nedeni incelemek için üzerine odaklanın.

### Dağıtımlar {#deployments}

Projeler genelindeki aktarımları ve kaydedilen başlatmaları görmek için sistem çalışma alanında **Dağıtımlar**'ı açın. Tabloyu daraltmak için bir proje veya yığın seçin. Sahibi bilinen kayıtlı bir yığın, ilgili projenin yığınına bağlanır. Güncel durumunu incelemek için **Yığınlar**'ı, bir derleme seçmek için **Sürümler**'i veya tam olay geçmişi için **Denetim**'i açın.

Varsayılan tablo; kaydedildiğinde kaynağı, aktörü ve sürümü dahil olmak üzere yığın başına en son kaydedilen başlatmayı gösterir. Şu anda neyin çalıştığını kanıtlamaz. Ayrı eski uygulama tablosu, istenen sürüm etiketleri ve başarı durumları bir yapıt dağıtımı oluşturmayan daha eski kayıtları korur. Eski mutasyon yolu hem RPC'de hem de Console'da devre dışı bırakılmıştır; dağıtım veya önceki bir sürüme dönme için sürüm/yığın iş akışını kullanın.

Aktarım gözlemleri, içe aktarılan yapılandırmalar dahil olmak üzere seçili proje ve yığını izler. Her satır düğümü, uygulamayı, son aşamayı ve tanılama mesajını gösterir. **Aktarım ayrıntıları** işlem kimliğini, gözlem zamanını ve varsa sürüm kimliğini ortaya koyar. Bayatlamış veya kesintiye uğramış bir gözlem, tamamlanma durumunun bilinmediğini gösterir. Daha eski denetleyiciler, ayrı bir genişletilebilir listeye sahip olan ilişkilendirilmemiş gözlemler döndürebilir. Sayfa yalnızca geçerli kullanıcı için izin verilen görünümleri ister. CLI aynı gözlemleri `omnitron stack progress` üzerinden sunar.

### Uyarılar {#alerts}

Tüm çalışma alanlarındaki uyarıları görüntülemek için genel gezinmede **Uyarılar**'ı açın. Durum çubuğu tetiklenen bir sayı gösterdiğinde, doğrudan `/alerts#firing` adresindeki **Etkin Uyarılar**'a gitmek için üzerine tıklayın. Bu, bir proje çalışma alanından da çalışır. Durum çubuğu bağlantısı uyarı özetini, etkin uyarıları ve kuralları okuma izni gerektirir.

Masaüstü ve sesli bildirimler etkin uyarı okuma iznini kullanır. İlk başarılı okuma, halihazırda tetiklenmekte olanları kaydeder. **Ayarlar**'da seçilen önem derecesinde veya bunun üzerindeki sonraki uyarılar, arka plan sekmesi dahil herhangi bir sayfadan size bildirim gönderebilir. Erişimi iptal etmek veya oturumu kapatmak bekleyen okumaları atar. Yeni yetkilendirilmiş bir oturum kendi etkin uyarı listesiyle başlar.

Etkin liste, önem dereceleri, mesajları ve tetiklenme zamanlarıyla birlikte en son tetiklenen en fazla 100 uyarıyı gösterir. Onaylanan bir uyarı çözülene kadar listede kalır. Siz bağlantıyı açmadan önce uyarılar temizlenirse, bölüm etkin uyarı olmadığını gösterir. Bir uyarıyı onaylamak ve kuralını düzenlemek ayrı ayrı ilgili izni gerektirir; kural güncellemeleri ve silmeleri iyimser bir `expectedRevision` geçirir, böylece eşzamanlı düzenlemeler sessizce birbirinin üzerine yazmak yerine temiz bir şekilde başarısız olur.

Birleşik bir **Bildirimler** çekmecesi (Prism'in `NotificationCenter` bileşeniyle oluşturulmuştur) uyarı ve akış bildirimlerini tek bir akışta birleştirir ve hesap başına özel okundu bilgilerini `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` ve `daemon.inbox_changed` anlık olayı aracılığıyla sekmeler arasında senkronize eder. İnceleme iletişim kutuları Prism'in `ReviewDialog` bileşenini kullanır; böylece uzun envanterler kaydırılırken başlıklar ve onay eylemleri görünür kalır.

### İşlem Hatları {#pipelines}

Tanımları düzenlemek için **İşlem Hatları**'nı, kaydedilen bir çalıştırmanın adımlarını incelemek için **Çalıştırmalar**'ı açın. Seçili çalışma alanı tanımları geçerli hedeflerine göre, çalıştırmaları ise kabul sırasında kaydedilen hedeflere göre filtreler; çalıştırmaları doğrudan arayabilir ve her çalıştırmanın hedef kapsamının yanında orijinal otomasyon adını inceleyebilirsiniz. Birden fazla yığında hedefi bulunan bir tanım, eşleşen her çalışma alanında görünür. Yalnızca bir projeye sahip eski bir alındı, o proje için **Tüm yığınlar** altında görünür. Sonraki sayfalardaki başarısız okumalar `AdminDataTable` içindeki geçerli `page` değerini korur, böylece **Önceki sayfa** erişilebilir kalır. Kesintiye uğramış bir çalıştırmadan hedefi kontrol etmek için **Uzak alındıları incele**'yi veya incelenen işi sürdürmek için **Kalan adımlara devam et**'i kullanın.

### İzler {#traces}

`/traces`, `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` ve `OmnitronTraces.getServiceMap` tarafından desteklenen sistem kapsamlı dağıtılmış iz görüntüleyicisidir. Bir günlük kaydının `traceId` değerinden gezinmek, gezinme bağlamını korurken eşleşen izleri tek bir sorguda doğrudan açar ve yükler. İz listesi her 15 saniyede bir `queryTraces` sorgusu yapar (iz ayrıntısı iletişim kutusu açıkken duraklatılır; araç çubuğu düğmesi veya `R` ile manuel yenileme yapılabilir).

Son iz listesini (`AdminDataTable` üzerinden sayfa başına 10 satır halinde sayfalandırılan en fazla 50 eşleşen iz) **Servis**, **İşlem** ve **Min süre (ms)** ölçütlerine göre filtreleyin veya tek tıkla tüm filtreleri sıfırlayın. Bir iz satırını seçmek, **`TraceTimeline`** bileşenini işleyen modal bir **İz ayrıntıları** iletişim kutusu açar ve her span'ın servisini, işlemini, göreli zaman çizelgesi çubuğunu, süresini ve `ok` / `error` durum etiketini gösterir. Listenin üstünde **Servis haritası** varsayılan olarak geçiş düğmesinin arkasında daraltılmıştır; genişletildiğinde kendi 15 saniyelik `getServiceMap` yoklamasını çalıştırır ve kaynaktan hedefe çağrı sayılarını, ortalama gecikmeyi ve hata yüzdesini (`row.errorRate > 0` olduğunda vurgulanır) tablolar.

### Düğümler {#nodes}

`/nodes` — filo düğüm envanteri. Düğüm başına:
- Durum, ana bilgisayar adı, son görülme zaman damgası.
- Çalışma süresi çubuğu (yeşil/sarı/kırmızı segmentlerden oluşan 90 gün — `getUptimeBar` tarafından desteklenir).
- En son kaydedilen sistem durumu denetimi zamanı, daha yavaş olan geçmiş toplamasından bağımsız olarak düğüm durumuyla birlikte yenilenir. Kullanılamayan bir geçmiş okuması son kanıtı korur ve bir uyarı gösterir.
- SSH bağlantı testi.
- Düğüm başına eylemler: boşaltma, kaldırma, düzenleme.
- Bir düğümün ana bilgisayarını, SSH portunu, kullanıcısını veya kimlik doğrulama yöntemini düzenlemek, girilen tüm SSH kimlik bilgisi taslaklarını temizler ve yeni hedef için listelenen bir anahtar veya parola açıkça seçilene kadar **Kaydet**'i engeller; keşfedilen anahtarlar hiçbir zaman otomatik seçilmez. Bir düğümü yeniden adlandırmak saklanan kimlik bilgilerini korur. Şifrelenmiş bir anahtarı değiştirmek yeni bir parola tümceciği veya saklanan parola tümceciğini kaldırma seçeneğinin açıkça işaretlenmesini gerektirir. Anahtar keşif erişimini kaybetmek yalnızca anahtar ve parola tümceciği alanlarını temizler.
- **Tanıla** küme katılımını, sağlıksız düğüm uygulamalarını (eski başarılı sonuçları güncelmiş gibi sunmak yerine bayatlamış hazırlık denetimlerinin süresini dolmuş sayarak) ve o arka uç tarafından duyurulan alıcı işlemlerini raporlar; sağlıksız düğüm filtreleri kapsamlı tanılamaları incelerken odağı korur. Daha eski bir arka plan programından eksik olan katılım kanıtı bilinmiyor olarak gösterilir.

**Düğümler → Yönetilen arka uç güncellemeleri** bölümünde bir yönetici derlemeyi ve sunucu sırasını seçer. **Denetleyici kataloğundan hazırla**, her sunucuya eşleşen mühürlü bir çalışma zamanı dağıtır. Hazırlık hemen bir bağlantı döndürür ve **Sahip ve geri alma ayrıntıları** altında yeterlilik ilerlemesini, canlı geçen süre sayacını, **Ön kontrolde güncel** etiketlerini ve `preflightSelectionRevision` değerini gösterir. **İncelenen planı uygula**'yı seçmeden önce her sunucunun adayını, sahibini ve geri alma hedefini inceleyin. Yinelenen veya boş `?rollout=` URL parametreleri bir **En son dağıtım** sıfırlamasıyla reddedilir; sekme başına `sessionStorage` + devam eden işlem koruması mutabakat sırasında yinelenen planlama/uygulama tıklamalarını engeller, bayatlamış veya gerileyen alındıları atar (`discardSuperseded`), **Durumu denetle** ve **İsteği izle** denetimlerini sunar ve bir dağıtım son duruma ulaştığında düğüm tablosunu otomatik olarak yeniler. İzleyiciler neyin tamamlandığını ve yürütmenin nerede durduğunu görmek için alındıyı yeniden açabilir. Yapıt hazırlama, CLI komutları ve kurtarma için [filo devri](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) bölümüne bakın.

### Yedeklemeler {#backups}

Mutasyon çalıştırmadan yedekleme kapsamını, arşiv kayıtlarını ve işlem alındılarını incelemek için **Altyapı → Yedeklemeler**'i (`/backups`, sistem kapsamı) açın. Sayfa `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` veya `OmnitronBackups.listOperations` izinlerinden en az birini gerektirir. Hem **Yedeklemeler** (`/backups?tab=archives|operations`) hem de **Ayarlar** (`/settings?tab=sessions|security|notifications`) yer imine eklenebilir `?tab=` URL'lerini, tarayıcı Geri/İleri geçmişini ve izne duyarlı geri dönüşü destekler; **Ayarlar** etkin oturumları isteğe bağlı olarak yükler. Her sekme açıldığında manuel bir **Yenile** düğmesiyle bağımsız olarak yüklenir ve bir okuma başarısız olursa önceki satırları gizler:

- **Kapsam** (`getBackupStatus`): kabul duraklatma veya onaylanmamış işlem uyarıları, yapılandırılmış zamanlamalar (sonraki çalıştırma, son geçiş sonucu, başarısızlıklar, atlanan ve hariç tutulan sayıları), zamanlanmış hariç tutmalar ve yığın başına kapsam.
- **Arşivler** (`listBackups`): UTC tarihi ve boyutuyla birlikte kaynak, veritabanı, kova veya arşiv kimliğine göre aranabilir tablo; eski kaydedilmemiş kaynakları ve nesne gövdesi kapsamını açıkça belirtir.
- **İşlemler** (`listOperations`): işlem kimliklerini ve `Reviewed · outcome still unknown` durumlarını içeren bekleyen ve incelenmiş yedekleme/geri yükleme alındıları.

Görüntülenen arşiv kayıtları ve zamanlama adları denetleyici dizininden gelir; hedef erişilebilirliğini doğrulamaz veya geri yükleme hazırlığını kanıtlamaz. Mutasyonlar ve operasyonel kurtarma için [`omnitron backup`](./cli.md#backups) komutunu kullanın.

### Projeler {#projects}

`/projects`, sekme görünürken her 15 saniyede bir yenilenen ve üstbilgi çalışma alanı değiştiricisi tarafından yansıtılan sistem kapsamlı proje kayıt defteridir. Kayıtlı projeleri ada veya yola göre arayın; her kart projenin görünen adını ve kayıt defteri tanımlayıcısını, etkin ve toplam kayıtlı yığın sayılarını (birincil ve içe aktarılan yapılandırma kaynaklarını ayırarak), mutlak dizin yolunu, etkinleştirilmiş yığınları ve kayıt yaşını görüntüler; kartı seçmek o projenin çalışma alanını açar. Kayıt düzenlemeleri, proje meta verileri eşzamanlı olarak değiştiğinde bayatlamış incelemelere karşı koruma sağlar.

Kullanılabilir eylemler `OmnitronProject` izinlerini izler:

- **Proje oluştur** (`reviewProjectCreation` ve `createProject`) — incelenmiş bir başlangıç projesi iskelesi kurar.
- **Mevcut projeyi ekle** (`addProject`) — bir Omnitron yapılandırması içeren mevcut bir depo dizinini kaydeder (`omnitron init --existing --check` ile önizledikten sonra).
- **Yığınları içe aktar** (`importConfiguration`) — alt dizin yığın yapılandırmalarını seçili projeye ekler.
- **Proje ayarları** (`updateProject`) — kayıtlı depo yolunu günceller ve ekli yığın yapılandırmalarını listeler.
- **Kaydı kaldır** (`removeProject`) — diskteki hiçbir dosyayı veya korunan kaynağı silmeden projenin kaydını siler; kaldırma engellendiğinde engelleme nedenlerini (`runningStacks > 0` dahil) gösterir.

### Sistem {#system}

Bir daemon çalıştıran ana makineyi incelemek için `/system` sayfasını açın. Rolünüz uzaktan okumalara izin verdiğinde **Host**, bağlı daemon'ı veya kayıtlı bir mesh düğümünü seçer. Seçilen düğüm ve ayrıntı sekmesi URL'de yer alır. Her ölçüm raporlayan ana makineyi, toplama zamanını ve süresini belirtir. **Live**, sekme görünür olduğu sürece her beş saniyede bir yoklama yapar. Değerleri karşılaştırmak için duraklatın veya tek bir gözlem almak için **Refresh system snapshot** seçeneğini kullanın.

Omnitron 0.4.15'te, seçilen ana makine bir arıza bildirdiğinde **Inspect storage** donanım ölçümlerini açar. **Storage** sekmesinde donanım durumu ve dosya sistemi kapasitesi birbirinden bağımsız olarak görünür kalır. Bir dosya sisteminde bol miktarda boş alan olsa bile kaç adet mirror üyesinin senkronize olduğunu görebilirsiniz. Bkz. [Bozulmuş bir mirror'ı tanılama](diagnostics.md#host-storage-health).

Denetleyici, kimliği doğrulanmış mesh üzerinden seçilen düğümden kendi anlık görüntüsünü ister. Her iki ucun da bu okumayı desteklemesi gerekir. Eski bir düğüm mesh kimlik bilgisini reddederse sayfa, düğümün adını ve kontrol edilmesi gereken izni belirtir. Bir `viewer` rolü düğüm seçebilir. Düğüm kimlik bilgisi yalnızca kendi ana makinesi için yanıt verebilir.

CPU yükü, ayrılmış bellek, en dolu bağlama noktası (mount) ve ağ aktarım hızı kompakt bir özet halinde sunulur. **Overview** sekmesi ana makine ve daemon çalışma süresini, süreç belleğini, raporlanan derlemeyi ve genişletilebilir çekirdek bazlı yükü içerir. **Storage** sekmesi raporlanan tüm bağlama noktalarını kullanım oranına göre kullanılabilir bayt miktarlarıyla birlikte listeler. **Network** sekmesi raporlanan harici arayüzleri her iki IP ailesi ve bağlantı hızıyla birlikte listeler. Güncellenmiş eşlerde (peer) örnekler kullanılabilir hale geldiğinde aktarım hızı etkin harici arayüzleri toplar. Daha eski eşler kendi özgün ağ örnekleme kapsamlarını raporlar.

Kısmi bir anlık görüntü, eksik olan her toplayıcıyı ve nedenini belirtir. Erişilemeyen bir eş kendi son gözlemini bir uyarıyla birlikte korur. Ana makine değiştirmek önceki ölçümü temizler. 15 saniyeden eski bir anlık görüntü bayat (stale) olarak işaretlenir. 15 saniyeden fazla ileride olan bir uzak sistem saati ayrıca raporlanır. CLI ve ajanlar aynı anlık görüntüyü `omnitron --json system --node <id>` komutuyla alabilir.

### Pano Oluşturucu {#dashboard-builder}

`/dashboard-builder` sayfasını açın, bir pano seçin ve ardından **Edit layout** seçeneğini seçin. **Add panel**; uygulama sayılarını ve kaynak toplamlarını, saklanan CPU veya bellek geçmişini, hataları ve yeniden başlatmaları, denetleyici çalışma zamanını ya da tetiklenen uyarıları seçmenize olanak tanır. Başlığı, genişliği ve isteğe bağlı kesin uygulama adını belirleyin. Bir uygulama paneli seçilen projeyi ve yığını takip eder. Denetleyici panelleri kapsamlarını açıkça belirtir.

Bir paneli düzenlemek, öne veya arkaya taşımak (eşzamanlı düzen değişikliklerine karşı çakışma korumalı doğrudan klavye taşımaları dahil) ya da kaldırmak için panelin seçeneklerini kullanın. Bu işlemler klavyeden de çalışır. Kartlar dar ekranlarda tek sütuna göre yeniden dizilir. Bir grafiğin **Data** eylemi, grafiğin arkasındaki kesin gözlemleri açar. Geçmiş grafikleri özgün zaman damgalarına sahip saklanan örnekleri kullanır. Eksik örnekler boşluk bırakır. Erişilemeyen bir kaynak veya eksik izin etkilenen panelde gösterilir. Başarısız bir uyarı isteği sıfır sayımına dönüştürülemez.

**Live** duraklatılmışken başka bir veri kaynağı veya geçmiş penceresi seçmek veriyi bir kez okur. **Refresh** yeni bir gözlem ister.

**Dashboard options → Settings** adı, yenileme aralığını ve geçmiş penceresini değiştirir. **New dashboard** boş bir pano başlatır. **Duplicate** bağımsız bir düzen oluşturur. **Export layout** ve **Import layout** tarayıcılar arasında sürümlenmiş JSON aktarır. İçe aktarmalar düzeni doğrular ve ayrı bir pano oluşturur. Düzen değişiklikleri bu tarayıcıda kaydedilir. Depolama yazmayı reddederse kapatmadan önce oturum düzenini dışa aktarın. Belge panel tanımlarını ve filtreleri içerir. Ölçümler ve izinler alıcı Console'dan gelir.

### Ayarlar {#settings}

`/settings`, oturum açmış hesap ve tarayıcıya özel uyarı tercihleri için dört Prism sekmesi kullanır:

- **General** — geçerli hesap profilini (kullanıcı adı, görünen ad, rol, kullanıcı kimliği) **Backend runtime** kartıyla (`BackendRuntimeCard`) birlikte görüntüler.
- **Security** — `OmnitronAuth.changePassword` çağrılmadan önce istemci tarafında `consolePasswordError` ile doğrulanan self-servis parola değişikliği.
- **Sessions** — `OmnitronAuth.getActiveSessions` üzerinden etkin oturumları listeler, `current` oturumu işaretler, `OmnitronAuth.signOut` aracılığıyla geçerli olmayan tekil oturumları iptal eder ve birden fazla başka oturum etkin olduğunda **Revoke All Others** seçeneğini sunar.
- **Notifications** — masaüstü bildirimleri (etkinleştirildiğinde tarayıcı `Notification` izni ister), sesli uyarılar ve minimum önem eşiği (`ALERT_SEVERITIES`: `info`, `warning`, `critical`) için tarayıcıya özel (`localStorage`) anahtarlar.

Tema seçimi (**Light**, **Dark**, **Use system theme**) ayrı bir Settings sekmesi yerine üst çubuktaki **Account** menüsünde yer alır.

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

Erişim belirteci (access token) `sessionStorage` içinde `omnitron_token` anahtarı altında tutulur (Prism'in `SessionTokenStorage` bileşeni aracılığıyla). Çıkış yapıldığında bu belirteç temizlenir ve `OmnitronAuth.signOut({ sessionId })` çağrılır. `signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` yöntemleri anonim aktarım erişimi tanımlar. Oturum kimlikleri taşıyıcı kimlik bilgisi (bearer credential) olmaya devam eder; kimliği doğrulanmış çıkış işlemi ek olarak sahiplik kontrolü yapar.

## Kullanıcı arayüzünde RBAC {#rbac-in-the-ui}

Web uygulaması, `OmnitronAccess.describe()` aracılığıyla daemon'ın üç insan rolünü (`viewer`, `operator`, `admin`) kullanır. Yanıt, etkin RPC dekoratörlerinden ve yetkilendirme kurallarından oluşturulur. Tarayıcıda bağımsız olarak tutulan bir rol matrisi yoktur.

| Yüzey | Davranış |
| --- | --- |
| Gezinme ve korumalı sayfalar | Yalnızca arkasındaki okuma yöntemi izni verildiğinde gösterilir (`/audit` hem `OmnitronAudit.available` hem de `OmnitronAudit.list` gerektirir; proje `/pipelines` sayfası `OmnitronPipelines.listWorkspace` gerektirir; `/backups` herhangi bir `OmnitronBackups` okuma izni gerektirir) |
| Değişiklik kontrolleri ve iletişim kutuları | Karşılık gelen RPC yeteneği bulunmadığında gizlenir |
| Erişim | Geçerli hesabın yöntem izinlerini gösterir; yönetici hesap kontrolleri kendi izinlerini gerektirir |
| SSH çalışma alanı | Yalnızca yöneticiye açıktır; her işlemde canlı oturum ve sahiplik kontrolleri yapılır |
| Ayarlar | Geçerli hesap/oturum tercihleri ve parola değişiklikleri |

`useAccess()` ve `Can` tür güvenli `service.method` yeteneklerini kullanır; `AccessBoundary` ise Prism'in yalnızca koruma amaçlı kimlik doğrulama girişini (guard-only auth entry) kullanır. Eksik veya başarısız doğrulama hiçbir yetki vermez. Daemon her isteği bağımsız olarak denetler. Sınırlar ve genişletme noktaları için bkz. [Console erişimi](./access.md).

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

Kanallar `ALL_EVENT_CHANNELS` karşısında doğrulanır (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` vb. — bilinmeyen adlar `400 Bad Request` döndürür) ve `unsubscribe()` çağıran eşin aboneliğini sonlandırdığı için argüman almaz. Console, tek bir Netron API'si için iki aktarım katmanı kullanır. `OmnitronLogs.queryLogs` ve `OmnitronNodes.getKernelRollout` gibi tür güvenli çağrılar `/netron/` altındaki HTTP aktarımını kullanır (belirsiz aktarım kopmalarını doğrulanmış hatalardan `@omnitron-dev/omnitron/dto/services` içindeki `isLostRpcAcknowledgement` ile ayırt eder). İtme (push) olayları `/ws` adresindeki WebSocket aktarımını kullanır. Tarayıcı kendi Netron eşinin kimliğini doğrular ve `OmnitronEvents` aracılığıyla abone olur.

Web uygulaması, paylaşılan gerçek zamanlı depoyu besleyen tek bir `DaemonWsClient` (`src/netron/ws-client.ts`) üzerinden abone olur. Durum çubuğu, Access, Files veya Terminal sayfalarına doğrudan girişler dahil olmak üzere kimliği doğrulanmış Console boyunca bir abonelik tutar. Sayfa abonelikleri aynı bağlantıyı paylaşır; bir sayfadan ayrılmak durum çubuğunun bağlantısını kesmez.

**Live**, hem kimlik doğrulamanın hem de olay aboneliğinin başarılı olduğu anlamına gelir. **Polling**, itme olaylarının kullanılamadığı ve güncellemelerin sınırlı yoklama ile sağlandığı anlamına gelir. Son tüketici serbest bırakıldığında bağlantı durumu hemen sıfırlanır; önceden bağlı olan bir sayfa geride bayat bir Live göstergesi bırakamaz. Oturum kapatma ve iptal edilen oturumlar kendi aboneliklerini kapatır. Bu kurallar yetkili her rol için geçerlidir.

## Derleme / çalıştırma modları {#build--run-modes}

### Geliştirme modu {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC istemcisi göreli bir `baseUrl` kullandığından Vite geliştirme sunucusu onun için daemon'a vekillik (proxy) yapar (bkz. `vite.config.ts`): `/netron/*` → `http://localhost:9801` (daemon HTTP) ve `/ws` → `:9802` üzerindeki daemon Netron WebSocket aktarımı. Daemon halihazırda çalışıyor olmalıdır (`omnitron up`).

Geliştirme sunucusu kasıtlı olarak `9800`–`9803` aralığının dışında, `9810` portunda çalışır. Eskiden daemon'ın WebSocket portu olan `9802` portunu isterdi; bu nedenle iletişim kurmak için var olduğu daemon çalışırken başlatılamıyordu ve kendi `/ws` vekili kendisine geri dönüyordu. Üretim derlemesine karşı kullandığınız aynı hesapla oturum açın — `001_initial_schema` geçişi ilk daemon başlatmasında parolası `admin` olan tek bir `admin` kullanıcısı oluşturur ve dışa açılmadan önce parola Settings → Security üzerinden değiştirilmelidir. Bu başlangıç parolası kullanımda kaldığı sürece Console başlangıcı loopback adresine geri döner. Bir master, kimlik bilgisi denetimi başlangıç parolasının artık kabul edilmediğini doğrulayana kadar herkese açık TCP/HTTP/WebSocket kaydını reddeder; denetimin kullanılamadığı durumlarda da yayınlama reddedilir.

### Üretim derlemesi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Derlenen paket `webapp/dist/` dizinine çıkar. Doğrudan daemon tarafından **sunulmaz** — `omnitron webapp start`, `dist/` dizinini bağlayan, onu `:9800` portunda sunan ve `/netron/*` isteklerini daemon'ın HTTP dinleyicisine (`:9801`), `/ws` isteklerini ise WebSocket aktarımına (`:9802`) ters vekil (reverse-proxy) olarak yönlendiren bir `omnitron-nginx` kapsayıcısı başlatır.

Çalışan bir nginx kapsayıcısı bu dizini doğrudan okuyabilir. Console trafik sunarken doğrulama yapmak için Omni depo kökünden [yalıtılmış derleme](#publishing-console-updates) yöntemini kullanın. Çıktı dizini yeni olmalıdır.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Bir değişiklik yeni RPC hizmetleri eklediğinde arka ucu ve ön ucu birlikte etkinleştirin. `OmnitronAccess` ve `OmnitronTerminal` master başlangıcı sırasında kaydedilir; tarayıcı varlıklarını kopyalamak bunları etkinleştiremez. Daemon yeniden başlatmasını denetlenen iş yüklerine göre planlayın, yeni hizmetleri CLI üzerinden doğrulayın ve ardından sunulan varlıkları değiştirin. Geri alma (rollback) için önceki ön ucu hazırda tutun.

Yeniden başlatmadan önce yalnızca toplam çevrimiçi sayısını değil, her uygulamanın durumunu ve alt süreç durumunu kaydedin. Yerel çalıştırılabilir dosyaların hâlâ mevcut olduğunu, kurulu bağımlılık grafiğinin hedeflenen Titan örneğini çözümlediğini ve değişmez çalışma zamanı denetimlerinin geçtiğini doğrulayın. Uzun süre çalışan süreçler, disk üzerindeki bağımlılıkları yeni bir başlangıçla uyumsuz hale geldikten sonra bile sağlıklı kalabilir.

Önceki arka ucu, ön ucu, yapılandırmayı, tutarlı veritabanı anlık görüntüsünü, kilit dosyalarını (lockfile) ve gerçek bağımlılık yapılarını koruyun. Tek başına bir kaynak revizyonu veya karma (hash) bildirimi, arşivlenmemiş ve geliştirmeye bağlı (development-linked) bir çalışma zamanını yeniden oluşturamaz. Yeni bağımlılıkları kabul etmek için bir deneyin eski bütünlük karmasını değiştirmeyin; ayrı bir devam kaydı oluşturun ve önceki sonuçlarını saklayın.

Etkinleştirmenin ardından etkin izinleri `omnitron access show` ile doğrulayın, önceden çalışan her süreci temel durumla karşılaştırın ve süreç durumuna ek olarak uygulama sağlığını da kontrol edin. `admin`, `operator` ve `viewer` görünümlerini, oturum iptalini ve bağımsız olarak doğrulanmış bir SSH bağlantısını test edin. Güven değişikliklerinin ve terminal yaşam döngüsü olaylarının Audit içinde göründüğünü doğrulayın. Doğrulamadan sonra geçici test hesaplarını kaldırın ve test kabuklarını kapatın.

### Web uygulamasını açma {#open-the-webapp}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | Paketi derle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Statik dosyaları ve ağ geçidini sunan `omnitron-nginx` kapsayıcısını başlat (`-f`/`--force` yeniden oluşturur) |
| `omnitron webapp stop` | nginx kapsayıcısını durdur ve kaldır |
| `omnitron webapp status` | Console kapsayıcısının çalışır / sağlıklı olup olmadığını raporla |
| `omnitron webapp open` | Çalışan web uygulamasını sistem tarayıcısında aç (durmuşsa önce başlatır) |

Tüm Console yaşam döngüsü komutları, ilerleme metni olmadan tek bir yapılandırılmış sonuç döndüren `--json` seçeneğini destekler. Başarılı bir başlatmanın ardından başarısız olan bir takip adımı, Console'un yeniden durdurulduğunu ima etmek yerine `outcome: "applied"` olarak raporlanır. Gözlemlenen kapsayıcı durumunu incelemek için `omnitron --json webapp status` komutunu kullanın; bkz. [CLI çıktısı ve yaşam döngüsü sonuçları](./cli.md#webapp-console-ui).

## Proje değiştirici {#project-switcher}

Üst bilgi, geçerli URL tarafından adlandırılan çalışma alanını gösterir. Bir projeyi yeniden ziyaret etmek için çalışma alanı menüsünü kullanın. Başka bir projeye giden bir bağlantıyı açmak, yeni bir sekmede bile olsa sizi kaynağın sahibine götürür. Tarayıcının Geri düğmesi, önceki adrese ve yığın filtresine geri döner.

## Boş ve erişilemeyen veriler {#empty--error-states}

Sıfır kayıtla tamamlanan bir envanter boş durum gösterir. İlk okuma
hatası, hatasını ve yeniden deneme eylemini görüntüler. Önceki bir başarının ardından
yenileme başarısız olduğunda, son gözlemi koruyan sayfalar bunu bayat olarak etiketler.
Erişim reddi, etkilenen görünümdeki korumalı okumaları temizler. Önceki görünümden
gelen geç bir yanıt burayı yeniden dolduramaz. Yeniden denemeden önce geçerli çalışma
alanını ve izni kontrol edin.

## Performans özellikleri {#performance-characteristics}

- **Kod bölme (Code-splitting)** — her sayfa `React.lazy` ile yüklenir.
- **HMR** — Vite + SWC; geliştirme ortamında anlık.
- **Yoklama + gönderim (Polling + push)** — sayfalar daemon'ı belirli aralıklarla yoklar ve
  paylaşılan `zustand` gerçek zamanlı deposu gönderilen olayları uygular;
  TanStack/React Query önbellek katmanı yoktur. `usePolledResource` ve
  `usePollingEffect`, yoklamayı `useLayoutEffect` içinde bağlar (geri çağırma referanslarını
  yalnızca kesinleşmiş işlemelerden sonra güncelleyerek); böylece bir görünüm askıya
  alındığında veya gizlendiğinde React `<Suspense>` zamanlayıcıları ayırır ve
  arka plan okumalarını duraklatırken, bağlı envanter okuyucuları yerleşim aşaması yoklamaları
  sırasında erişilebilir kalır.
- `OmnitronEvents` aboneleri için **WebSocket** — sekme başına bir
  `DaemonWsClient` soketi.

## Yeni bir sayfa ekleme {#adding-a-new-page}

1. Sayfayı `src/pages/` altına yerleştirin ve tembel rotasını `src/routes/index.tsx` dosyasına kaydedin.
2. Sayfanın sistem veya proje kapsamını, gerekli RPC izinlerini ve yığın filtresi desteğini `src/routes/navigation.tsx` içinde bildirin. Kenar çubuğu, komut paleti ve rota koruması aynı tanımı okur. Kaynaklara giden bağlantılar için paylaşılan çalışma alanı URL oluşturucusunu kullanın.
3. `src/netron/client.ts` içindeki tipli Netron servisi üzerinden okuma yapın. Proje verileri için paylaşılan envanteri, bağımsız olarak yenilenen okumalar için ise `usePolledResource` kancasını yeniden kullanın.
4. Doğrudan girişi, çalışma alanı değişikliklerini ve sayfayı kullanabilen en az ayrıcalıklı rolü test edin.

## Anti-desenler {#anti-patterns}

- **Gizli bilgileri `localStorage` içinde saklamak.** Yalnızca kimlik doğrulama belirtecini kullanın;
  gerçek gizli bilgiler için doğru yer daemon'ın `OmnitronSecrets` servisidir.
- **Abone olmak yerine yoklama yapmak.** `OmnitronEvents`
  değişikliği zaten yayımlıyorsa onu kullanın — bu, daemon'ı birçok RPC gidiş-dönüşünden
  kurtarır.
- **`AuthGuard`'ı atlamak.** Her korumalı rota `<AuthGuard>` sarmalayıcısının altında
  yer almalıdır; sayfa başına rastgele eklenen kimlik doğrulama kontrolleri zamanla tutarsızlaşır.
- **Daemon'ı doğrudan `fetch` ile çağırmak.** `src/netron/client.ts` dosyasındaki tipli
  servis vekillerini kullanın — bunlar bearer belirtecini taşır ve daemon DTO'larından
  uçtan uca tipler sağlar.

## SSH ve rol yönetimi {#ssh-and-role-administration}

[SSH çalışma alanı](./terminal.md), Xec üzerinden bağımsız terminal sekmeleri, bölünmüş görünüm, arama, yapıştırma incelemesi ve paylaşılan bir CLI/arka uç yaşam döngüsü sağlar. Tembel olarak yüklenir ve ilk kullanımdan sonra gezinme boyunca bağlı kalır.

[Erişim](./access.md), çalışan daemon'ın politikasını her insan rolüne gösterir. Yöneticiler hesap oluşturabilir, rolleri değiştirebilir ve oturumları iptal edebilir. Hesap değişiklikleri ve denetim satırları birlikte işlenir; hesap dizini sorguları hiçbir zaman parola özetlerini veya ikinci faktör gizli bilgilerini döndürmez.

## Kompakt gezinme ve kaydırma {#compact-navigation-and-scrolling}

Console sayfaları konum ve gezinme için tek bir içerik haritası (breadcrumb) izi kullanır. Gizli bir birinci düzey başlık ve tarayıcı sekme başlığı, erişilebilirlik için sayfa adını korur. Üst harita öğeleri istemci tarafı yönlendirmeyi kullanır, bu nedenle bölümler arasında gezinmek bağlı çalışma alanlarını ve bunların SSH oturumlarını korur. Sayfa eylemleri izin yanında kalır; içerik başlıkları yine de kartları ve alt bölümleri tanımlar.

Etkin kenar çubuğu öğesi, açık kaynağın sahibi olan bölümü tanımlar. Üst içerik haritaları, operatörün okuyabileceği envanterlere bağlanır. Tarayıcının Geri düğmesi, yönlendiren sayfayı orijinal çalışma alanı ve filtresiyle geri yükler.

Uygulama kabuğu kullanılabilir görünüm alanını kaplar. Üst bilgisi, gezinme alanı ve durum çubuğu pencere içinde kalırken, normal sayfalar ana bölgede kaydırılır. SSH bölmeleri ve topoloji tuvali kendi iç kaydırma alanlarına sahiptir. Durum çubuğu dar ekranlarda ikincil ayrıntıları kademeli olarak gizlerken bağlantı ve uygulama sağlığını korur. Prism tema belirteçleri terminal arka planı, metin, imleç ve seçim renklerini sağlar.


### İşlemler için geri bildirim {#feedback-for-operations}

Kullanıcı tarafından tetiklenen işler, eylem noktasında anında yanıt verir. Console'un paylaşılan
`OperationStatus` bileşeni işlem adını, ilgili bağlamı ve geçen bekleme
süresini gösterir; MUI yükleme düğmeleri tekrarlanan gönderimleri engeller. On saniye sonra
durum, hâlâ onay beklendiğini açıkça belirtir. Bunlar ilerleme tahminleri değil, bekleme
göstergeleridir. Ekran okuyucular işlem durumunu her saniye sesli güncelleme olmadan alır;
azaltılmış hareket tercihlerine saygı gösterilir.

SSH bağlantısı/kapanması, dosya açma ve kaydetme, aktarım kontrolleri, hesap ve
rol değişiklikleri, yığın içe aktarımları, topoloji okumaları/planları/değişiklikleri, otomasyon tanımı
kayıtları, sürüm temizliği ve manuel düğüm yenileme bu geri bildirimi kullanır. Hatalar,
işlemin istendiği iletişim kutusunda veya çalışma alanında kalır. Değişiklik işlemleri
otomatik olarak yeniden denenmez. Bir istek zaman aşımı, uzak işlemin başarısız olduğunun veya
iptal edildiğinin kanıtı olarak tanımlanmamalıdır.

Arka plan yenilemesi sırasında geçerli yetkili görünüm son başarılı okumayı koruyabilir.
Açık bir yenileme kendi bekleme durumunu gösterir. Aktarımlar daemon'dan gelen bayt/dosya
ilerlemesini korur; yayımlanmayı bekleyen bir yükleme, yalnızca tüm baytlar iletildiği için
tamamlandığı anlamına gelmez.

Her yeni eylem için tasarım sözleşmesi aynıdır: anında onay,
gerçekçi bir bekleme durumu, doğrulanmış bir sonuç veya eyleme geçirilebilir bir hata ve istendiğinde
ayrıntılar. Birincil geri bildirimi başlatan kontrolün yanında tutun; yinelenen
afişlerden ve iletişim kutularından kaçının. Bilinmeyen tamamlanma ayrı bir durumdur; asla başarı veya
uydurulmuş bir yüzde değildir. Klavye odağı ve erişilebilir durum duyuruları ek bir etkileşim
modu değil, eylemin bir parçasıdır.

CLI ve ajanlar, Console ile aynı sonuç kategorilerini ve tanılama kimliklerini
almalıdır. HTTP RPC'de kararlı sayısal hatalar; reddedilen erişimi (403), kaybedilen
kimliği (401), çakışmaları (409) ve erişilemeyen yetkiyi (503) birbirinden ayırır. Ne bir
yükleme göstergesi ne de İngilizce bir hata dizesi otomasyon sözleşmesi değildir.

### Genişletilmiş bir günlük olayını okuma {#reading-an-expanded-log-event}

Genişletilmiş bir olay, seçili satırı ince ayırıcılarla ayrılmış dar bir seviye
vurgusu ve hizalanmış bağlamla tek bir yüzeyde sürdürür. Çok satırlı iletiler satır
sonlarını korur ve uzun belirteçler görünüm alanı içinde alt satıra sarılır. Dar pencerelerde
ileti, zaman, uygulama ve seviyesinin altına taşınır ve meta veri alanları üst üste dizilir.

Satır üzerinde **Enter** veya **Space** tuşu olayı genişletir. **Escape** olayı daraltır ve
odağı açma/kapama kontrolüne geri döndürür. Uygulama alanları, olay ve yakalama zamanları,
kaynak akışı, izleme ve etiketler bir JSON kartı açmaya gerek kalmadan okunabilir kalır.
**Raw event**, yakalama sırası ve alındı meta verileri dahil olmak üzere eksiksiz orijinal kaydı gösterir.
**Copy JSON** bu kaydı kopyalar ve pano hatası durumunda seçilebilir metin yedeği ile hata bildirir.

### Tablolar, filtreler ve katmanlar {#tables-filters-and-overlays}

Paylaşılan Prism `Table` ve `AdminDataTable` bileşenleri yatay kaydırmayı
`TableViewport` içinde tutar. Klavyeyle kaydırmak için adlandırılmış bir tablo bölgesine odaklanın;
`onRowClick` içeren satırlar da iç içe bağlantıları veya düğmeleri engellemeden Enter ve Space tuşlarını
kabul eder. Sayfalama, kaydırılan satırların dışında kalır ve kapsayıcısı dar olduğunda
yeniden düzenlenir. `maxHeight` sayfalamayı değil, satırları sınırlar. Console, geniş operasyonel
tablolara sütunlarını pencereye sıkıştırmak yerine minimum okunabilir bir genişlik verir.

Denetim, projeler genelindeki kontrol düzlemi eylemlerinin yalnızca yöneticilere açık bir
geçmişidir; çalışma alanı seçicisi bunu daraltmaz. Kaynak, eylem ve aktör filtreleri
açıktır. Her satır kompakt bir zaman damgası, eylem, sonuç ve aktör gösterir.
Tam zamanı, kaynağı, kökeni ve yapılandırılmış ayrıntıları uygulama günlükleriyle aynı alan
işleyici üzerinden okumak için tıklayarak, Enter veya Space ile genişletin. Escape
ayrıntıları daraltır. Uzun tanımlayıcılar satır içinde alt satıra sarılır.

Aktör rozetleri **Local client** (özel Unix soketi üzerinden kabul edilen `omnitron-local`,
CLI veya MCP), **System** (daemon'ın kendi eylemi), **Service** (başka bir kontrol düzlemi
sorumlusu) ve **User** (bir Console hesabı) arasındaki ayrımı korur. Kaydedilen tam kimlik
ayrıntılarda erişilebilir kalır; bir rozet kullanıcı adı uydurmaz veya farklı sorumluları birleştirmez.

**Load older**, görünür sayfayı dondurur ve son girdinin kimliğini takip eder.
Sunucu zaman damgası eşitliklerini kimliğe göre sıralar ve zaman damgalarını PostgreSQL içinde karşılaştırır;
böylece JavaScript'in daha düşük zaman damgası hassasiyeti kayıtları atlayamaz. **Resume** veya
**Refresh** en yeni sayfaya döner. Silinen bir imleç yenileme gerektirir;
erişilemeyen bir geçmiş, boş ve sağlıklı bir iz olarak gösterilmez. Yapılandırılmış
ayrıntılar sınırlandırılmıştır ve kimlik bilgileri hem yazma hem de okuma sırasında
(eski kayıtlardaki iç içe diziler dahil) gizlenir. Geçmişteki `[object]` yer tutucuları
hiç kaydedilmemiş bilgileri kurtaramaz.

Erişim bölümü, kompakt bir hesap eylem menüsü, daraltılabilir bir rol referansı ve açık bir
eşleşme yok durumuna sahip temizlenebilir bir izin araması kullanır. İzinler daemon'dan
gelmeye devam eder; görsel yeniden düzenleme politikayı değiştirmez.

Formlar ve menüler Prism'in MUI geçersiz kılmalarını devralır. İletişim kutuları küçük görünüm
alanlarını `100dvh` kullanarak doldurur; eylem düğmeleri erişilebilir kalırken içerikleri kaydırılır. Uzun menü
etiketleri alt satıra sarılır, form çiftleri küçük pencerelerde üst üste dizilir ve ikincil hesap eylemleri
kapatıldığında klavye odağını tetikleyicisine geri döndürür. Bir işlemi gözden geçirmek için onay
iletişim kutusunu açın; yalnızca bir menü veya form açmak işlemi yürütmez.

Çalışma alanı seçimi; satır eylemleri, Select kontrolleri ve bağlam menüleriyle aynı MUI menüsünü ve
Prism boşluk düzenini kullanır. Menü grupları simetrik ayırıcı boşluklarına sahiptir
ve menü görünüm alanı içinde tek bir klavye bölgesi olarak kaydırılır. Ok tuşları
öğeler arasında hareket eder; Home/End uçlarına ulaşır. **Add project** mevcut kayıt
formunu açar ve yalnızca `OmnitronProject.addProject` ile sunulur; formun açılması
herhangi bir kayıt işlemi yapmaz.

Tüm Console testlerini `pnpm --dir apps/omnitron/webapp test` ile çalıştırın. Bu komut,
gerçek topoloji düğümü bağlantı noktaları dahil olmak üzere paket paketiyle aynı takma adları
kullanarak hem `test/webapp` hem de yan yana konumlandırılmış `webapp/src` testlerini içerir.

Console, Prism'den gelen paylaşılan `omnitronTheme` temasını `PrismProvider`'a iletir. Tema, açık ve koyu yüzeyleri, bileşen geometrisini ve etkileşim durumlarını sağlar.

## Otomasyon çalışma alanı {#automation-workspace}

Yöneticiler, görev bağımlılıklarını düzenlemek, yürütme hedeflerini seçmek ve bir çalıştırmayı başlatmadan önce kesin tanımı gözden geçirmek için **Pipelines** bölümünü kullanır. Adımlarını ve çıktısını incelemek için kaydedilmiş bir çalıştırmayı açın. [Ardışık düzen yürütme ve kurtarma](./automation.md)

**Flows**, kaynakları, kararları ve çıktıları birbirine bağlar. Bir yönetici, grafiği seçili çalışma alanında etkinleştirmeden önce örnek bir olayı test edebilir ve önerilen etkiyi inceleyebilir. [Olay akışı oluşturma](./flows.md)

**Agent Studio**, bir operatörü yerel abonelik bağlayıcıları aracılığıyla bir ekibe bağlar. Sistem çalışma alanında bir görüşme, proje başlangıç şablonu önerebilir. Proje çalışma alanında sohbet o projeye aittir ve tek bir yığınla sınırlandırılabilir. Taslaklar, ekler ve bekleyen gönderimler orijinal sohbetlerine izole kalır ve yinelenen sorgu hedef kimlikleri reddedilir. Operatör öneriyi gözden geçirir. Dosya oluşturma ve dağıtım, ilgili servislerin izinlerini ve inceleme sürecini kullanır. [Agent Studio'yu deneyin](./studio.md#try-agent-studio)

## İzleme yapılandırması {#watch-configuration}

İzlemeyi yeniden etkinleştirmek, kayıtlı bir projeden seçilen bir yapılandırma da dahil olmak üzere daemon'ın kabul ettiği son başlatma veya yeniden yükleme yapılandırmasını kullanır. Çağıranın çalışma dizininden ilgisiz bir yapılandırmayı yeniden keşfetmez. Kayıtlı uygulamalar için derleme izleyicileri, klasik dosya izleyicileriyle aynı izleme durumunda görünür.

Tanım okumaları, ilk derlemeler ve izleme yeniden derlemeleri, derleyici kaynak etiketlerini ve tanılamaları kaynak girişine göre çözümler. Denetleyici sürecinin çalışma dizinine bağlı değildirler. Çalışma alanı paket kaynakları aynı çözümleme politikası altında derlenir; kurulu paketler çalışma zamanı bağımlılık kimliklerini korur.


## Dosya çalışma alanı {#file-workspace}

[Dosyalar](./files.md), iki bağımsız ve sekmeli düğüm konumu, sürüm denetimli metin düzenleme ve düğümler arası kalıcı kopyalama sunar. Prism sekmeleri ve tablo görünüm alanları Console kabuğunu paylaşır; CodeMirror yalnızca bir belge açıldığında yüklenir. Dar pencerelerde her iki panel de bir A/B anahtarı arkasında tutulur. Varsayılan dışa aktarım yolu `/`'dir ve yönetici yetkilendirmesi ile daemon işletim sistemi hesabı tarafından sınırlandırılır; düğüm yapılandırması kök dizinleri kısıtlayabilir, salt okunur hale getirebilir veya erişimi devre dışı bırakabilir. Bir dizin seçildiğinde, biçimleri seçilen düğümler üzerinde yoklanan açık arşiv dosyası ve paketleyip geri yükleme modları sunulur. Aktarım ilerlemesi anlık görüntüleri, kodlamayı, ağ baytlarını, geri yüklemeyi ve tamamlanmamış yayınlamayı birbirinden ayırır; temizleme hataları için özel bir yeniden deneme eylemi sunulmaya devam eder.


## Paylaşılan API sözleşmeleri {#shared-api-contracts}

Console ve CLI, `@omnitron-dev/omnitron/dto/services` tarafından dışa aktarılan aktarım sözleşmelerini paylaşır. Yedekleme kapsamı, denetim sorguları, düğüm sağlığı, yayılım ilerlemesi ve sürüm derleme ilerlemesi ortak DTO katmanında bildirilir; daemon uygulamaları da aynı tanımları kullanır. Mevcut servis türü dışa aktarımları uyumluluk amacıyla kullanılabilir olmaya devam eder. Console tip denetimi daemon, veritabanı veya servis uygulamalarını yüklemez ve bir derleyici grafiği regresyon testi bu sınırı zorunlu kılar.

## Console güncellemelerini yayınlama {#publishing-console-updates}

Bir kaynak kod deposundan `pnpm --filter @omnitron/console build` komutu tip denetimini gerçekleştirir ve yayınlamadan önce geçici bir dizine derler. `omnitron webapp build` komutu da aynı yolu kullanır. Vite'ın nginx'in sunduğu dizini boşaltmasına hiçbir zaman izin vermez.

Bağlı dizin yerinde kalırken, yeni HTML atomik olarak değiştirilmeden önce karmalanmış varlıklar içeri alınır. Mevcut URL'lerin baytları değiştirilemez. Yayınlayıcı en az üç nesli ve yedi günlük bir bekleme süresini saklar; temizleme işlemi yalnızca yayın defterinde kayıtlı olan ve baytları değişmemiş dosyaları kaldırır. İlgisiz dosyaları asla budamaz. Defter ve özel yazıcı kilidi, web kökünün dışında, `dist` dizininin yanında yer alır. Sonlandırılan bir yayınlayıcı, inceleme için kendi PID'sini içeren bir kilit bırakır; kilidi kaldırmadan önce sürecin durduğunu doğrulayın.

Çalışma zamanı dondurucusu, `webapp/dist/index.html` dosyası olmadan `webapp` dizini içeren bir paketi reddeder. Dondurmadan önce önceden derlenmiş tam Console'u pakete dahil edin; kasıtlı olarak başsız bir paket `webapp` dizinini tamamen hariç tutar. Eksik varlıkları eklemek için mühürlenmiş bir çalışma zamanını asla değiştirmeyin: eksiksiz bir artefakt hazırlayın, doğrulayın, ardından bunu [arka uç devri](./backend-handoff.md) iş akışı üzerinden etkinleştirin ve `omnitron webapp start` ile Console konteynerini uzlaştırın.

Yalnızca başarılı varlık yanıtları önbelleğe alınır: içerik karmalı URL'ler değişmezdir; karmalanmamış varlıklar bir saatin ardından yeniden doğrulama gerektirir. Eksik parçalar (404) dahil olmak üzere başarısız yanıtlar `Cache-Control: no-store` kullanır. Bu, geçici olarak eksik bir dosyanın kurtarma sonrasında bir tarayıcıyı başarısız bir rotada tutmasını önler. Eski sürümlerden bu tür hataları önbelleğe almış tarayıcılar için zorla yenileme gerekebilir.

Açık bir sekme kendi yüklediği derlemeyi korur. Console, [Prism güncelleme izleyicisini](../frontend/prism/components.md#update-notices) kullanarak kendi derleme kimliğini `/console-version.json` içindeki sürümle karşılaştırır. İki farklı bildirim, farklı nedenlerle **Yeniden Yükle** seçeneğini sunar.

- **Console güncellemesi mevcut.** Sunucu farklı bir derleme kimliği bildirdi.
- **Bu sayfa yüklenemedi.** Bir kaynak yüklenemedi. Yeni bir derlemenin mevcut olduğunu varsaymadan önce bağlantıyı kontrol edin.

Başarısız bir rota, açık düzenleyicileri ve terminalleri bağlı bırakır. **Yeniden Yükle** seçeneğini seçmeden önce taslağınızı kaydedin ve bekleyen tüm işlemleri kontrol edin. Dosya düzenleyicinin kaydedilmemiş değişiklik koruması açık bir yeniden yükleme için de geçerlidir. Console sayfayı otomatik olarak yenilemez veya bir komutu tekrarlamaz.

Omni kaynak kök dizininden, bir adayı denetlemek, paketlemek ve damgalamak için yeni bir hedefle `pnpm exec xec build-console --out-dir` komutunu kullanın. İncelenmiş bir depodan yayınlamak için aşağıdaki komutu çalıştırın. Bu komut yeniden derleme yapar ve söz konusu deponun `webapp/dist` dizinini günceller.

```bash
pnpm exec xec build-console
```

Kurtarma için önceki incelenmiş depoyu, kilidi ve varlıkları saklayın. Yalnızca Console'u kapsayan bir güncelleme daemon'ı, uygulamaları veya deney çalışanlarını yeniden başlatmaz. Arka uç kodunu güncellemek ayrı bir [daemon bakım işlemi](./daemon.md#updating-a-source-runtime) olarak kalır.

Console, Prism tarafından kullanılan grafik motorunu çizgi/alan ve çubuk oluşturucular, göstergeler, klavye etkileşimi, araç çubuğu, dışa aktarımlar ve ek açıklamalarla yapılandırır. Diğer Prism tüketicileri kendi varsayılan motorlarını korur. Başka bir grafik türü eklerken ek grafik içe aktarımlarını Console'un `src/charts.ts` dosyasına ekleyin. MUI/Emotion parçaları kaynak başlatma sırasını korur; parçalama kurallarını değiştirdikten sonra derlenmiş uygulamayı yalnızca başarılı bir paketleyici çıkış koduyla değil, bir tarayıcıda da test edin.

Yayınlayıcı regresyon paketi; kesintiye uğramış HTML değiştirmeyi, mevcut açık sekme varlıklarını, değişmez URL çakışmalarını ve sınırlı saklamayı kapsar. `pnpm --filter @omnitron-dev/omnitron test:console-publication` komutuyla çalıştırın.

### Düğüm tanılamalarında geçmiş kapsam {#historical-coverage-in-node-diagnostics}

Çoğaltma okuması, sağlıklı bir mevcut kuyruğu kalıcı alındılar var olmadan önceki kapsamdan ayırır. Denetlenen her kaynak aralığı, kontrol edilen/beklenen satırlar, mevcut ve geri yüklenen kayıtlar, doğrulama zamanı, saklanan duyarlılık ve erişilemeyen daha eski geçmiş için **Alındılar öncesi geçmiş · kapsam ve boşluklar** bölümünü genişletin. Bu, `omnitron node check` ile aynı kanıtı kullanır; bkz. [kurtarma prosedürü](./cluster.md#history-before-delivery-receipts).

İncelenmiş bir kurtarma bilinen bir boşluğu kapattığında, açılır bölüm açıklamasını, doğrulama zamanını ve ayrı kanıt kaynağını gösterir. Özgün denetim erişilebilir kalır; çözümlenmemiş hiçbir uyarı başarılı bir mevcut kuyruk okumasıyla temizlenmez.


### Canlı günlük takibi ve tam geçmiş {#live-log-tail-and-complete-history}

Uygulama kartı en fazla 200 günlük girişiyle başlar. Bir imleçle canlı takip, yoklama başına en fazla 50 eşleşen olaydan oluşan sınırlı bir pencereyle iki saniyelik aralıklarla yoklama yapar ve tarayıcıda en fazla 2.000 satır tutar. Dolan bir pencere açıkça işaretlenir: ani bir yoğunluk, canlı takibin görüntüleyebildiğini aşabilir. Daha erken kaynak zaman damgalarına sahip geç gelen olaylar da dahil olmak üzere saklanan veritabanı kaydının tamamı için geçmiş bir zaman aralığı ve sayfalandırma kullanın. Yakalama/günlük ve veritabanı onay göstergeleri, kalıcı depolamayı bu sınırlı görünümden bağımsız olarak tanımlar. Sağlıklı bir veri alım göstergesi, saklanan her satırın o anda ekranda olduğu anlamına gelmez.


### Sürümler ve mevcut dağıtımlar {#releases-and-current-deployments}

Sürümler ve yığın ayrıntılarındaki **Dağıtım durumu** görünümü, mevcut proje envanterini dağıtım geçmişiyle birleştirir. Her yığının fiili çalışan/yapılandırılmış uygulama sayısını ve düğüm erişilebilirliğini gösterir. Kaydedilen son dağıtım ayrı olarak tarihlenir ve bağlantılandırılır. Denetleyicinin sakladığı artefakt sayısı seçili proje filtresini kullanır. Bir artefakt derlemek bir yığını başlatmaz. Yöneticiler, proje kapsamlı veya sistem genelinde budamayı önizlemek (etkin yığın seçimlerini koruyarak) ve önizlemenin incelenmiş SHA-256 `review` özetiyle silmeyi onaylamak için **Sürümler → Budama** sayfasını açabilir.

**Geçmiş: test** tarafsız bir geçmiş etiketidir. **Git: uzak dal yok**, yerel bir dağıtımı değil derleme zamanındaki bir kaynak denetimi gözlemini tanımlar. Mevcut sürümünü doğrulamayan süreçler **Mevcut sürüm bildirilmedi** ifadesini gösterir. Başarısız okumalar ve erişilemeyen düğümler bilinmeyen olarak kalır. Envanter yenilemeleri paylaşılan çalışma alanı deposunu yeniden kullanır; proje değiştirmek eski çalışma alanından geç gelen yanıtları yok sayar.

Doğrulanmış başlatma alındıları, düğüm bazında kapsam ve eksik veya çelişkili kanıtlar için somut nedenlerle birlikte dağıtım geçmişinden ayrı olarak görünür. **Kurulu dosyaları incele**, saklanan arşivlerle açık ve salt okunur bir karşılaştırma başlatır. Eylem ilerlemeyi gösterir ve zaman damgalı sonucunu başlatma kimliğinden ayrı tutar: değiştirilmiş kurulu dosyalar, belirsiz temel sürümler ve desteklenmeyen düğüm arka uçları doğrulanmış çalışan bir sürüme dönüşmez. Eşleşen giriş noktaları tam kurulum bütünlüğü olarak değil, kısmi denetimler olarak etiketlenir.

`omnitron release status <project>` aynı okuma modelini kullanır; aynı isteğe bağlı disk karşılaştırması için `--inspect-installed` ekleyin. Kanıt sınırları, JSON ve çıkış kodları için [Sürümler ve doğrulama](./releases.md#understand-what-is-built-and-what-is-running) belgesine bakın.

## Ayrıca bkz. {#see-also}

- [CLI](./cli.md) — terminalden erişilen aynı operatör yüzeyi
- [Servisler referansı](./services-reference.md) — web uygulamasının tükettiği her RPC
- [Mimari](./architecture.md) — web uygulamasının konumu
- [Prism](../frontend/prism/index.md) — web uygulamasının kullandığı `@omnitron-dev/prism/netron` RPC istemcisini ve seçili kullanıcı arayüzü bileşenlerini sağlar (arayüzün büyük bölümü MUI'dır)
- [netron-browser](../frontend/netron/browser.md) — Prism'in netron istemcisinin üzerine kurulduğu temel tarayıcı RPC aktarım katmanı
