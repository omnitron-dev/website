---
sidebar_position: 11
id: "tr/omnitron/console"
slug: "/tr/docs/omnitron/console"
title: "Web konsolu"
description: "Doğru uygulamayı bulun, hazırlık durumunu ve metrikleri birlikte okuyun ve bir Console görünümünü salt okunur CLI kontrolüyle karşılaştırın."
locale: "tr"
canonicalId: "omnitron/console"
canonicalSha256: "8f85991071dfe884"
---

# Web konsolu {#web-console}

Console iki farklı soruyu yanıtlamanıza yardımcı olur. **Süreç çevrimiçi mi?**
Örneğini ve neslini kontrol edin. **Trafik sunabiliyor mu?** Uygulamanın
hazırlık kontrollerini ve en son gözlemlerini inceleyin.

İşlettiğiniz bir kurulumda önce `omnitron webapp status` komutunu çalıştırın.
Console çalışıyorken rapordaki URL'yi açın ve oturum açın. Durdurulmuşsa
`omnitron webapp open` kısayolu geçici bir Console da başlatabilir.
Salt okunur bir kontrol için status komutunu kullanın.

Bu kılavuz [0.4.46 Console](https://github.com/omnitron-dev/omni/tree/v0.4.46/apps/omnitron/webapp)
sürümünü temel alır. CLI ile aynı Netron RPC servislerini kullanır. Hangi
verilerin ve işlemlerin kullanılabilir olduğunu seçili çalışma alanı ve
izinleriniz belirler.

## Uyarıyı okuma {#read-a-warning}

Ekran görüntüleri, Console'un bir önizleme derlemesinden alınan örnek verileri
kullanır. Yığını, hazırlık durumunu ve metrikleri karşılaştırın. Tam boyutta
açmak için bir görsel seçin.

<ConsoleGuide hydrate="visible" locale="tr" />

1. **Sample → staging → Overview** görünümünde `search` için **Process** ve
   **Health** değerlerini karşılaştırın. Yedi uygulamanın tamamı çevrimiçidir.
   Biri bir uyarı bildirmektedir.
2. **search → Overview** bölümünü açın. Beş kontrolden dördü geçmektedir.
   Dizin kuyruğu, en eskisi 35 saniye önce kuyruğa alınmış 42 belgenin
   beklediğini bildirir.
3. **Metrics** sekmesini açın. Süreç başladığından beri üç istek 5xx
   döndürmüştür. Gecikme kutucuğu 60 saniyeyi kapsar ve grafikler beş dakikayı
   gösterir. Yalnızca bu toplam sayıya bakarak hataların zamanını
   belirleyemezsiniz.
4. Uyarı çevresindeki zaman aralığını incelemek için uygulama genel
   bakışındaki **View logs** seçeneğini kullanın. Yeniden başlatmayı
   düşünmeden önce kuyruğun boşalıp boşalmadığını kontrol edin. Tek başına
   sayı, dizinlemenin durup durmadığını söyleyemez.

Aynı yığının ikinci bir görünümü için `sample` projesi ve `staging` yığını ile
[salt okunur komut oluşturucuyu](./cli.md#inspect-one-stack) kullanın.
Adlardan herhangi biri mevcut hedefinizden farklıysa önce çalışma alanını
değiştirin.

### Hangi başlatmayı okuyorum? {#which-launch}

Yerel uygulama kartında, denetleyici tanıtıcısı (handle) ve süreç kimliğinin
yanında **Runtime → Generation** bilgisini okuyun. Bir uygulama yeniden
başlatmalar arasında adını koruyabilir. Bir sonuca varmadan önce bu üç
paneli kontrol edin.

| Panel | Okumanın kapsadığı alan | Sonraki adım |
| --- | --- | --- |
| **Overview** | Süreç durumu ve hazırlık durumu ayrıdır. Farklı bir nesilden gelen rapor bu başlatmayı doğrulayamaz. | Önce uyarıları ve başarısızlıkları okuyun. Raporun süresi dolduysa veya yenileme başarısız olduysa, önceki sonuçlara güvenmeden önce zaman damgasını kontrol edin. |
| **Logs** | Günlük akışı (tail) yerel uygulama tanıtıcısını izler. Birden fazla başlatmayı kapsayabilir. | Zamanları başlatma zamanıyla karşılaştırın. Kararlı bir pencere okumak için **Pause**, tek seferlik veri çekmek için **Refresh logs** kullanın. |
| **Metrics** | Toplu metrikler yerel tanıtıcı içindir. CPU ve bellek geçmişi ayrı bir izin gerektirir. | En güncel, ortalama ve tepe değerler için önce **History**, ardından **Data** seçin. Tire işareti mevcut bir örnek olmadığını, sıfır ise ölçülen bir sıfır değerini ifade eder. |

**View logs** odağı Logs sekmesine taşır. Uygulama URL'sini `?tab=logs`
veya `?tab=metrics` ile yer imlerinize ekleyebilirsiniz. Arama metni URL'de
yer almaz. Panel değiştirmek, önceki panelin arka plan okumalarını durdurur.

## Çalışma alanı ve yığın kapsamı {#workspace-and-stack-scope}

**Omnitron** denetleyiciyi ve yerel süreçlerini gösterir. **Projects** kayıt defterini açar. Yığınları, uygulamaları ve dağıtımlarıyla çalışmak için bir proje seçin. **Logs** ve **Topology** gibi sayfalar her iki çalışma alanında da kullanılabilir ve ilgili envanteri gösterir.

Örneğin `reports` ve `billing` projelerinin her ikisinin de bir `dev` yığınında `api` adlı bir uygulama çalıştırdığını varsayalım. Sistem **Overview** görünümünden `reports/dev/api` satırını açın. Hedef `/projects/reports/apps/dev/api` adresidir. Üst bilgi projeyi tanımlar ve kenar çubuğunda **Applications** etkindir. Envanter erişiminiz varsa üst içerik kırıntısı (breadcrumb) uygulama listesini açar. Paylaşılan bir bağlantı, yeni bir sekme ve sayfa yenileme aynı uygulamayı işaret eder. Tarayıcının Geri düğmesi geldiğiniz çalışma alanına döner.

Bir projenin tam envanteri için **All stacks** seçeneğini belirleyin. Listeleri daraltmak için bir yığın seçin; örneğin `/projects/reports/apps?stack=dev`. Yığın ayrıntılarının `/projects/reports/stacks/dev` gibi kendi adresi vardır. Bir sürüm, derleme projesine aittir ve birden fazla yığından gözlemlere sahip olabilir. Bir yığın seçmek bu gözlemleri daraltır ve başlangıç dağıtım hedefini ayarlar.

Çalışma alanı rozeti projenin yığın sayısını gösterir. Alt bilgi geçerli kapsamı özetler. Dar ekranlarda üst bilgi yalnızca yığın adını gösterir. Uzun bir adı tam olarak okumak için seçiciyi açın.

## Tutarlı eylem yerleşimi {#consistent-action-placement}

Yatay kart ve satır denetimleri kaldırma işlemini baş tarafa yerleştirir ve
olağan komutlardan önce ek boşluk bırakır. Kart alt bilgileri bu olağan
komutları son tarafta bir arada tutar ve gruplar dar ekranlarda alt satıra
kayar. Yalnızca simgeden oluşan denetimler, yardımcı teknolojiler için
eylemlerini ve kaynaklarını tanımlar.

Taşma menüleri paylaşılan `RowActions` bileşenini kullanır: önce olağan
komutlar, ardından bir ayırıcının arkasında yıkıcı komutlar yer alır.
Klavye gezinmesi bu sırayı izler ve Escape tetikleyicisine geri döner. Onay
iletişim kutuları İptal seçeneğini açık yıkıcı onaydan önce tutar.
Denetimlerin sırasını değiştirmek rol kontrollerini, sahiplik
kısıtlamalarını, devre dışı durumları veya onay adımlarını asla kaldırmaz.

## Tek bir klavye modeli {#one-keyboard-model}

Console üç odak düzeyi kullanır: **Console → çalışma alanı bölgesi → denetim**.
Görünür odak halkası etkin denetimi işaretler; dosya seçimi imleçten
bağımsızdır. Komut paleti, kenar çubuğuyla aynı yetkili gezinmeyi kullanır.
Klavye komutları mevcut eylemleri çağırır ve izin kontrollerini, onay
iletişim kutularını ve devre dışı durumları korur.

| Kapsam | Tuşlar | Eylem |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Kullanılabilir bir sayfa veya komut bul |
| Console | Ctrl/Cmd+/ | Klavye kılavuzunu aç |
| Bölgeler | F6 / Shift+F6 | Gezinme, araçlar, tablolar ve çalışma alanları arasında ileri / geri hareket et |
| Geçerli görünüm | `/`, R | Kullanılabilir aramaya odaklan; geçerli görünümü yenile |
| Denetimler | Tab / Shift+Tab | Denetimler arasında geçiş yap; ok tuşları sekmeleri ve menüleri çalıştırır |
| Tablolar | Up/Down, Home/End, Page Up/Down | Satırlara göz at; Enter açar, Space seçer, Escape görüntü alanına döner |
| Dosya listesi | Tab / Shift+Tab | Bir panele dosya listesinden gir; dar ekranlar dahil A/B arasında geçiş yap |
| Dosyalar | Escape | Dosya listesi ile denetimleri arasında geçiş yap |
| Dosya listesi | Shift+Up/Down, Space, Ctrl/Cmd+A | Seçimi genişlet, bir dosyayı seç/bırak, yüklenmiş girdileri seç |
| Dosyalar | Enter, Left/Right, Alt+Left/Right | Aç, üst/seçili dizin, dizin geçmişi |
| Dosyalar | Ctrl/Cmd+L | Geçerli yolu düzenle |
| Dosyalar | F2, F4, F5, Delete | Yeniden adlandır, aç/düzenle, diğer panele kopyala, çöp kutusuna taşı |
| Günlükler | Home | Görüntülenen en son günlüklere atla |
| Topoloji | 0, 1 | Grafiği sığdır, okunabilir ölçeği geri yükle |

Kenar çubuğundan Tab ile, F6 ile veya programatik odakla bir dosya paneline
girmek, tıpkı işaretçiyle bir satır seçmek gibi doğrudan dosya listesine
odaklanır. Ardından Tab, A/B arasında geçiş yapar. Escape, olağan Tab
gezinmesinin kullanılabildiği panel araçlarına girer; Escape tekrar listeye
döner. Bir girdi alanına veya seçiciye tıklamak kendi yerel davranışını
kasıtlı olarak korur. F6, iç içe içerik kırıntıları hariç çalışma alanı
bölgeleri arasında hareket eder. Ayrıca SSH girdisinden çıkar; bir
düzenleyici iletişim kutusunda asla arka plan denetimlerine geçmeden o
iletişim kutusunun sekmeleri, araçları ve belgesi arasında döner. Diğer
kısayolları ve metin girdisi o yüzeyde kalır; Console yazılan komutları,
birleştirilen metni veya işlenmiş tuş olaylarını yakalamaz. İletişim
kutuları arka plan komutlarını askıya alır. Bellekte tutulan gizli bir Files
veya SSH çalışma alanı başka bir sayfanın kısayollarını çalıştıramaz.

Komut paleti Prism `CommandPalette` bileşenini kullanır; paylaşılan tablo ve
arama davranışı Prism `TableViewport` ve `SearchInput` bileşenlerinden
gelir. Yeni Console bölümleri anlamlı bölgeler için bu temel bileşenleri ve
`data-keyboard-region` özniteliğini kullanmalıdır. Mevcut arama/yenileme
düğmeleri `data-console-command` özniteliğini sunabilir; özelleşmiş çalışma
alanları bağlam eylemlerini `useConsoleActions` ile kaydeder ve bunlar
yalnızca görünürken etkinleştirilir. Başka bir genel keydown dinleyicisi
eklemekten kaçının. Her komutun geri çağırımını (callback) işaretçi
denetimiyle paylaşın ve izinleri RPC sınırında yeniden kontrol edin.

## Topolojide bağımlılık kanıtları {#dependency-evidence-in-topology}

Topoloji, ölçülen süreç/konteyner durumunu yapılandırılmış ilişkilerle
birleştirir. `OmnitronProject.getTopology` başlatma oluşturucuyla aynı
uygulama tanımlarını, altyapı çözümleyicisini, ortam önceliğini ve yığın
kasası (vault) referanslarını kullanır. Salt okunur tanılama yakalanmış
önyükleme üst verilerini ve yapılandırma dosyalarını kullanır; uygulama
önyüklemelerini hiçbir zaman içe aktarmaz veya uygulama kaynağını derlemez.
Üst veriler arka uç aktarımları boyunca korunur. Yakalanmış bir bildirim
bulunmadığında dosya/ortam bağımlılıkları yine gösterilir ve kapsam eksik
olarak işaretlenir. Veritabanı, Redis, S3 ve bildirilen servis uç
noktalarının yanı sıra `dependsOn` bilgisini çıkarır. Ayrı bir grafik
yapılandırması gerekmez. Paylaşılan servisler her tüketiciden bağlantı
alır; harici uç noktalar, bağımsız bir çalışma zamanı kanıtı olana kadar
**configured / unknown** durumuna sahip ayrı düğümlerdir. Yerel bir geri
döngü (loopback) uç noktası, servisi ve yayınlanan bağlantı noktası tam
olarak tek bir sağlayıcıyı tanımladığında aynı arka plan servisindeki
(daemon) başka bir projede bulunan paylaşılan bir konteynerle eşleşebilir.
Uzak geri döngü adresleri kendi fiziksel düğümlerinde kalır; belirsiz
eşleşmeler yapılandırılmış uç nokta olarak kalır. Sistem görünümü
uygulamaya özgü kapsam uyarılarını yalnızca görüntülediği uygulamalarla
sınırlandırırken, proje görünümleri yığın kapsamlarını korur.

Sağlayıcıları, tüketicileri ve her ilişkiyi kuran yapılandırma anahtarlarını
incelemek için bir düğüm seçin ve **Connections** bölümünü açın. Oklar
tüketiciden sağlayıcıya doğru işaret eder; sahiplik bağlantıları
**Provisioned for** etiketini taşır. Kesikli bağımlılık bağlantıları ölçülen
trafiği değil yapılandırmayı tanımlar. Kullanıcı bilgileri, URL yolları,
sorgu parametreleri, hash'ler ve kimlik bilgileri hiçbir zaman bu topoloji
yanıtına girmez. Eksik tanımlar veya kullanılamayan arka uç desteği,
eksiksiz görünen boş bir grafik yerine eksik veri mesajı üretir.

Sistem çalışma alanı bu arka plan servisinin uygulamalarını ve
konteynerlerini projeler genelindeki uzak yığın gözlemleriyle birleştirir;
proje çalışma alanı ise bu envanteri daraltır. Bu bir paket izleme
değildir: yalnızca uygulama kodu içinde oluşturulan keyfi bağlantılar
çıkarılmaz ve mevcut yapılandırma henüz yeniden başlatılmamış bir süreçten
farklı olabilir. Yeşil bir konteyner, her tüketicinin ona olan bağlantısını
değil, kendi bildirilen sağlığını doğrular.

CLI aynı kanıtları döndürür:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Tüketici/sağlayıcı şeritleri bağlantılar için boşluk bırakır ve dar
ekranlarda tek sütuna geçer. Bir düğümü seçmek bağlantılarını vurgular;
denetçi ayrıca metinsel bir gösterim de sunar. Kontrol düzlemi, boş bir
uygulama projesi olarak değil, sistem çalışma alanı olarak bir kez görünür.
Paket kimliği, onu tesadüfen `omnitron` olarak adlandırılmış bir kullanıcı
uygulamasından ayırır.

## Teknoloji yığını {#tech-stack}

| Katman | Seçim |
| ----- | ------ |
| Çatı | React 19 |
| Derleme | `@vitejs/plugin-react-swc` ile Vite 8 |
| Yönlendirme | `react-router-dom` 7 |
| Arayüz bileşenleri | `@mui/material` (Emotion) ve `@omnitron-dev/prism` içinden seçili bileşenler |
| RPC istemcisi | HTTP + WebSocket üzerinden `@omnitron-dev/prism/netron` (`createMultiBackendClient`) |
| Grafikler (Charts) | Prism `Chart` / `useChart` (tembel yüklenen ApexCharts) |
| Çizgeler (Graphs) | `@xyflow/react` v13 (topoloji, bağımlılık çizgeleri) |
| Durum yönetimi | `src/stores/` içinde `zustand` depoları |
| Kod bölme | Sayfa başına `React.lazy()`; xterm SSH ile yüklenir; Prism bileşenleri açık alt yolları kullanır |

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
  - `netron/` — Netron istemcisi ve tipli arka plan servisi (daemon) bağlamaları
  - `auth/` — oturum, geçerli izinler ve sayfa erişimi
  - `stores/` — zustand durum depoları
  - `assets/` — simgeler
  - `utils/`
  - `stubs/` — Prism tarafından içeri çekilen Node yerleşik modülleri için fs/path taslakları
:::

## Rota haritası {#route-map}

Kenar çubuğu ve komut paleti aynı hedefleri, izinleri ve beş görev grubunu (**Workspace**, **Delivery**, **Observability**, **Infrastructure** ve **Administration**) kullanır. Üst bilgi çubuğu, etiketli bir **Commands** tetikleyicisi (`Ctrl/Cmd+K`) ile kullanıcı adınızı ve rolünüzü, açık tema seçeneklerini (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts** ve **Sign out** öğelerini gösteren bir **Account** menüsü sunar. Console bir okuma veya eylem çağırdığında daemon her birini kontrol eder. Oturum açtıktan sonra bir kaynağı çalışma alanına ve genel adına göre açın. Geçersiz veya yetkisiz adresler, reddedilen sorguları yeniden yürütmeden ilk erişilebilir açılış sayfasına doğrudan bağlantı içeren bir kullanılamıyor bildirimi gösterir; kayıtlı yer imleri yönlendirmeden önce izinleri ve mevcut yığınları doğrular.

| Konum | Bölümler | Örnek URL'ler |
| --- | --- | --- |
| Sistem | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings ve Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Proje | Applications ve Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Her ikisi | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers ve Dashboard Builder | `/` ve `/projects/reports`, `/flows` ve `/projects/reports/flows`, `/metrics` ve `/projects/reports/metrics?stack=dev` |

Yerel bir proje uygulaması, kendi projesinin **Applications** bölümünde açılır. Uzak bir dağıtım, kendisini bildiren yığını açar. Bağımsız bir süreç denetleyiciye aittir ve sistem **Overview** ekranından incelenebilir. Bir hesabın bir süreci inceleme izni ile onu başlatma veya durdurma izni ayrı ayrı denetlenir.

## Sayfa sayfa {#page-by-page}

### Genel bakış {#dashboard}

Uzak bir düğümde gözlemlenenler dahil olmak üzere uygulamalarını görmek için bir proje ve yığın seçin. Sistem çalışma alanında envanter, bu daemon'ın süreçlerini daraltılabilir **By project** satırlarında kayıtlı projeye göre gruplanmış biçimde (proje başına sorun sayılarını ve çevrimiçi toplamları göstererek, ayrıca ayrı bir **Unassigned processes** grubuyla birlikte) ve her uygulamayı kaynak kullanımına göre yan yana karşılaştırmak için bir **List** geçişiyle kapsar. Bir uygulama detay sayfasından geri dönüldüğünde çalışma alanı, satır, arama/filtreler, görünüm modu ve daraltılmış gruplar geri yüklenir.
Özet bölümü çevrimiçi uygulamaları ve çalışan yığınları sayar; seçim için bildirilen CPU ve yerleşik bellek değerlerini toplar.

**Process** ve **Health** alanlarını birlikte okuyun. Bir uygulama çevrimiçiyken sağlık yoklaması başarısız oluyor olabilir. **Health unknown**, denetleyicinin elinde bir gözlem olmadığı anlamına gelir. Doğrulanmış hatalar ve performansı düşmüş uygulamalar ilk sırada görünür. Tabloyu daraltmak için uygulama arama alanını (**Filter applications**; Escape tuşu odağı koruyarak temizler) **Needs attention** ile birlikte kullanın. Durdurulmuş uygulamalar yer tutucu sıfır CPU, bellek, çalışma süresi ve yeniden başlatma sayılarını gizler; **Resource distribution** yalnızca çevrimiçi uygulamaları kapsar. URL projede artık bulunmayan bir yığını seçerse, Genel bakış sayfası **View all stacks** düğmesiyle bir uyarı gösterir. **Metrics** sayfasına sistem çalışma alanından da doğrudan bağlantı verilir. Uygun erişim yetkisiyle yerel bir ad ilgili uygulamayı, uzak bir ad ise onu bildiren yığını açar.

Seçimdeki en yüksek altı CPU veya bellek okumasını karşılaştırmak için **Resource distribution** bölümünü genişletin. Console 0.4.13 sürümünden itibaren başlık ve açılır ok simgesi tek bir geçiş kontrolünü paylaşır. Klavye kullanıcıları Tab ile üzerine odaklanabilir ve Enter veya Space ile açıp kapatabilir. Ölçek en büyük okumayı temel alır. Birden fazla çekirdek kullanıldığında CPU %100'ü aşabilir. Başarısız bir yenileme kaynağı belirtir ve mevcut son okumaları korur. İlk başarılı envanter okumasından önce hata oluşursa Console hatayı gösterir ve **Retry** seçeneğini sunar. Sekme gizlendiğinde periyodik yoklama duraklatılır.

### Uygulama listesi ve detayı {#apps-list--detail}

Bir projede **Applications** bölümünü açın. Her satır bir dağıtımı ve yığınını, süreç durumunu, gözlemlenen sağlığını, örnek sayısını, PID değerini, çalışma süresini, CPU ve bellek kullanımını gösterir. Uygulama veya yığın adına göre arama yapın ya da süreç durumuna göre filtreleyin. Bu filtreleri temizlemek, seçili yığın içindeki envanteri geri yükler.

Yerel bir uygulama için **Overview**; süreç ölçümlerini, bildirilen süreç havuzlarını, izleme derleme durumunu (**Watch off**, **Watch unconfirmed**, kabul edilen nesle karşılık derleme girişimi ve kurtarma sonrasında **Last failed update seen here**) ve sağlık kontrollerini gösterir. **Logs** günlük kayıtlarını ve seviye filtrelerini sunar; doğrudan seçili çalışma zamanı için açılır ve geri döndüğünüzde önceki liste filtrelerinizi korur. **Metrics** açıldığında geçmiş verilerini yükler. İlgili izinlere sahip operatörler durdurulmuş bir uygulamayı başlatabilir, çalışan bir uygulamayı yeniden başlatabilir veya durdurabilir ya da gözlemleri yenileyebilir. Sekme içi paylaşılan bekleyen komut koruması **Applications**, uygulama detayı ve **Topology** sayfalarını kapsar (tek bir süreç üzerindeki eşzamanlı tıklamaların komutları çoğaltamaması için tanıtıcı başına devam eden bir kilit tutar ve **Restart** işlemini onaylamak için tek başına PID değişikliğini değil yeni bir başlatma nesli gerektirir); hatalar ilgili proje, yığın ve tanıtıcı kapsamıyla sınırlı kalır. Bir komut zaman aşımına uğrarsa veya RPC onayını kaybederse Console, hatayı kesinmiş gibi bildirmek yerine yeniden denemeden önce süreci kontrol etmeyi önerir ve envanteri yeniler. Uzak yaşam döngüsü eylemleri hedef yığına aittir.

### Yığınlar {#stacks}

**Stacks**; çalışma zamanı durumu, çevrimiçi ve yapılandırılmış uygulamalar ile düğüm sayısı dahil olmak üzere geçerli kapsam için kartlar gösterir.

Çalışma zamanını incelemek için bir yığını açın. Özet bölümü hazır olma durumunu, kapsamı (uygulama envanteri kısmi olduğunda `X/Y nodes observed` dahil), çoğaltma sağlığını (kuyruk güncel olsa bile bir düğüm önem derecesi veya son bir hata bildirdiğinde `Check replication on N node(s)` uyarısı vererek) ve gözlemlenen tüm arıza veya koruma sorunlarını (`Not ready`) gösterir. **Runtime**, uygulamaları ve altyapıyı, istenene kadar PID, çalışma süresi ve tekil örnek sütunlarını daraltılmış tutan bir **Process details** geçişiyle birlikte listeler. **Releases & history** açıldığında başlatma kanıtlarını ve kaydedilmiş sonuçları tembel olarak yükler ve sürüm durumunu yalnızca etkinken yoklar. **Configuration** bildirimi ve altyapı ilkesini gösterir. İzin verilen bir değişikliğe sahip bir operatör için bu sekme **Configuration & actions** olarak görünür. Başlatma, dağıtım ve durdurma işlemleri normal inceleme ve yetkilendirme yollarını kullanır.

Onaylanmış imzalı bir durdurmaya sahip yığın, operatörlere **Resume installed apps** seçeneğini sunar. Detay sayfası her hedefin alındısını, onaylanan uygulamaları ve başarısızlık nedenini gösterir. Kısmi bir kurtarma veya eski bir alındı sonrasında **Review new stop…**, yeni bir inceleme için envanteri açar. Bkz. [Kurulu uygulamaları sürdür](./projects.md#resume-installed-applications).

Bir yığın kartındaki veya detay sayfasındaki **Diagnose**, isteğe bağlı bir hazır olma raporu açar. Başlatma işleminden ayrıdır: hiçbir zaman servis sağlamaz, uygulama başlatmaz, konteyner sağlık komutları çalıştırmaz veya veritabanı geçişleri uygulamaz. İlerleme göstergesi hemen görünür; sonuçlar bir gözlem zamanı, tekil nedenler ve sonraki eylemleri içerir. **Needs attention** doğrulanmış kontrolleri gizler. Başarısız bir yenileme önceki raporu korur ve eski olarak işaretler.

Rapor **Verified**, **Planned change**, **Blocked** ve **Not verified** durumlarını ayırt eder. Eksik bir PostgreSQL konteyneri planlanan bir oluşturma olabilir; başka bir yığına ait bir ad veya dolu bir bağlantı noktası ise engelleyicidir. Eksik imajlar indirme gerektirir; eksik adlandırılmış birimler boş olarak başlar. Eksik bağlama noktaları, kullanılabilir boş bir yapılandırma dizini gibi ele alınmak yerine başlatmayı engeller.

Salt okunur tanılama, kayıtlı önyükleme bildirimlerini ve geçerli statik uygulama yapılandırmasını kullanır. Eksik veya değişmiş bildirimler doğrulanmamış olarak kalır. Yöneticiler, güvenilen proje kodunu yalıtılmış süreçlerde açıkça içe aktaran **Refresh declarations…** seçeneğini kullanabilir ve ardından tanılamayı tekrarlayabilir. Bu, raporu görüntülemekten bağımsız bir izindir.

İlk uygulama yerel Docker ön koşullarını denetler. Uzak yığınlar için yapılandırmayı ve yerleşimi doğrular ancak hedef ana bilgisayar ön koşullarını açıkça doğrulanmamış bırakır; uzak bir düğüm için hiçbir zaman bu iş istasyonunun Docker'ını kanıt olarak kullanmaz. Tamamlayıcı RPC ve ana bilgisayar servisi kanıtları için Nodes tanılamasını ve `omnitron infra inspect project/stack` komutunu kullanın. Veritabanı kimlik bilgileri, şema, geçişler ve başarılı uygulama başlatma bu kontrolün kapsamı dışındadır.

Yığın ve uygulama oranları sırasıyla **çalışan / yapılandırılmış** ve **çevrimiçi / yapılandırılmış dağıtımlar** anlamına gelir. Bir çalışan uzak yığına ve bir durdurulmuş yerel yığına sahip bir proje `1/2 stacks`, her iki yığında da bildirilen altı uygulama ise `6/12 apps` olarak gösterilir. Yalnızca yerel yığının seçilmesi `0/1` ve `0/6` değerlerini verir. Alt bilgi ve gösterge paneli yığınları ve uygulamaları aynı envanter yanıtından okur; geç gelen yanıtlar başka bir çalışma alanının sayaçlarının yerini alamaz. Başarısız gözlemler sayılarını eski işaretiyle korur. Çalışma alanı menüsü, gözlemlenmemiş durumu canlı gibi sunmak yerine etkin olmayan projeler için yapılandırılmış yığın toplamlarını gösterir.

Yerel bir yığının sürüm kartı kalıcı seçimini **Release for next start** olarak etiketler. Bir sürümü kontrol etmek için **Deploy release…** seçeneğini açın. **Prepare release**, bir bakım penceresinden önce dosyalarını doğrular. Adayın bildirimleri eksik veya eskiyse, bir yönetici o sürüm ve yığın için **Update declarations…** seçeneğini seçebilir. İletişim kutusu yakalama sonrasında kabulü yeniden denetler. Mevcut süreçlerinin durdurulması gerektiğinde **Inspect stack** hedefi açar. Onaylanmış bir durdurmadan sonra **Deploy** seçilen kodu başlatır. **Use working tree…**, kaynaktan başlatmaya izin veren durdurulmuş yerel yığınlarda görünür. Yığını kayıtlı dizininden başlatır ve gelecekteki yeniden başlatmalar için seçimi değiştirir.

**Review stop…** içinde yalnızca uygulamaları durdurmak için **Keep infrastructure** seçeneğini etkinleştirin. Onay düğmesi **Stop applications** haline gelir ve envanter tutulan kaynakları **Containers kept** olarak etiketler. Seçenek kapalıyken **Stop stack**, uygulamalar kapandıktan sonra listelenen **Containers to remove** öğelerini kaldırır. Mod değiştirmek önceki incelemeyi geçersiz kılar ve yeni bir özet alır; yeni inceleme yüklenirken, eksik kaldığında veya denetleyici tarafından desteklenmediğinde onay düğmesi devre dışı kalır. Görüntüleyici aynı envanteri inceleyebilir ancak her iki durdurma işlemini de yürütemez. Tutulan konteynerler, uygulama durumu **Stopped** olduğunda bile çalışma zamanı tanılamalarında görünür kalır. Her iki mod da seçili sürümü temizlemez ve açık bir başlatma yapılana kadar otomatik uygulama sürdürmeyi devre dışı bırakır.

Seçilen kimlik başlatma niyetidir. Gerçek yürütmeyi geçerli uygulama sağlığı ve yürütme sahibinden gelen sürüm kanıtları tanımlar. Bir aktarım kaydı veya tek başına seçilen kimlik, çalışan her sürecin o sürümü yüklediğini kanıtlayamaz. CLI ve veri kurtarma sınırları için bkz. [Yerel bir yığını sabitleme](./releases.md#pin-a-local-stack).

### Günlükler {#logs}

Genel görüntüleyici, yerel ve çoğaltılmış uygulama günlüklerini içerir. Tam bir uygulama tanıtıcısı ve isteğe bağlı olarak kayıtlı bir uzak düğüm seçin. Varsayılan olarak arka plan servisinin (daemon) günlüğü gösterilmeye devam eder; **Tüm Uygulamalar** seçeneğini belirlemek bu uygulama filtresini kaldırır.

**Düğümler → Tanılama → Bu düğümde çalışanlar → Günlükler** yolu hem uygulamayı hem de kayıt defteri düğümünü `/logs?app=…&node=…` adresine taşır. Bu özellik, üretim projesi yerel makinede kayıtlı olmayan uygulamalar için de çalışır. Aynı tanılama ekranı, her uygulamanın sağlık kararını ve tekil kontrollerini süreç durumundan ayrı olarak gösterir: çevrimiçi bir süreç yine de sağlıksız bir posta kuyruğuna sahip olabilir.

Tanılama; RPC aktarımını, kimlik doğrulamayı, nabız (heartbeat) güncelliğini ve yeniden deneme zamanlamasını çoğaltma birikiminden ve onaylardan (acknowledgements) ayrı olarak raporlar. Okuma hataları, boş bir kuyruk veya incelenmemiş bir düğüm gibi görünmek yerine nedenlerini korur. Geçmişe yönelik onarımlar doğrulanan ve geri yüklenen sayıları ayrı ayrı gösterir; okunamayan bir uzlaştırma günlüğü (reconciliation journal) uyarı olarak kalır. Aynı yorumlama `omnitron node check <id>` komutu aracılığıyla da kullanılabilir; bkz. [operasyonel tanılama](./diagnostics.md#rpc-connection-and-replication).

Tanılama, çoğaltma kanalını isteğe bağlı telemetri aktarıcısından (telemetry relay) ayırır. Güncellenmiş her düğüm kendi aktarıcı gözlemini sunar: bir denetleyici yerel bir veritabanı toplayıcısı (aggregator) raporlayabilir; bir çalışan (worker) açıkça **uygulanamaz** raporlar ve kalıcı çoğaltmaya işaret eder. Daha eski bir arka uçtaki eksik uç nokta, kimlik doğrulama ve bağlantı hataları gibi **kullanılamıyor** durumunda kalır. CLI ve Console aynı sözleşmeyi yorumlar; yokluk hiçbir zaman uydurma bir sağlıklı veya sıfır kayıplı okuma değerine dönüşmez.

Canlı mod `OmnitronLogs.streamLogs` uç noktasını yoklar; zaman aralıkları ve daha eski sayfalar `queryLogs` kullanır. Her ikisi de aynı düğüm, uygulama, seviye ve etiket filtrelerini uygular. Geçmiş sayfalama işlemi hem `from` hem de `to` sınırlarını dondurur ve her sayfada sınır satırını yeniden okur; imlecin altında geçmiş kayarsa, Console kayıtları atlamak veya çoğaltmak yerine yenileme yapmanızı ister. Filtreleri temizlemek seçili proje ve yığın URL parametrelerini korur. Uygulama, düğüm ve ileti araması görünür kalır. **Filtreler** etiketleri, seviyeleri, zaman aralıklarını ve kopyalanabilir CLI komutunu genişletir; sayacı daraltılmış durumdayken bile etkin gelişmiş filtre gruplarını gösterir. Bu paneli daraltmak sorguyu sıfırlamaz. İletiler dar ekranlarda ayrı bir satır kaplar ve yapılandırılmış meta verisi olmayan kayıtlar da dahil olmak üzere Enter, Space veya bir işaretçi ile genişletilir. Metin ve önem derecesi renkleri etkin açık veya koyu temayı izler.
Arama, depolanan kayıtlardaki tam metin ileti içeriğiyle eşleşir. Seviye filtresi, canlı ve geçmiş görünümlerde seçilen her seviyeyi tam olarak eşleştirir. Kaynağının tanınabilir bir önem derecesi sağlamadığı iletileri bulmak için `unknown` seçeneğini seçin. Uzak bir düğümde aynı seçim için `omnitron logs <app> --node <node> --level unknown` komutunu kullanın. `--level warn` gibi dereceli bir CLI filtresi daha yüksek önem derecelerini de içerir. Kaynak düğümünü, yapılandırılmış meta verilerini incelemek ve — bir `traceId` mevcut olduğunda — günlük filtrelerinizi kaybetmeden **İzler** görünümünde doğrudan o dağıtık ize atlamak için bir satırı genişletin.

Kopyalama denetimi, seçili uygulama/düğüm kapsamı için `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` komutunu sağlar. Arama, seviye ve zaman filtreleri bu temel komuta dahil edilmez; CLI `--grep` parametresi bir düzenli ifadedir. Seçili çalışma alanını kaybetmeden etkin günlük filtrelerini temizlemek için **Filtreleri temizle** seçeneğini kullanın.

Rolü `OmnitronTelemetry.previewReset` ve `OmnitronTelemetry.resetHistory` izinlerini içeren yöneticiler, **Günlükler** sayfasında **Geçmişi sıfırla** düğmesini de görür. Onay işlemi, yazılan bir onay ifadesiyle (`RESET LOGS` veya `RESET BOTH`) Prism'in `ReviewDialog` bileşenini kullanır ve [`omnitron telemetry reset`](./cli.md#telemetry-reset) komutuyla uyumlu olarak onay yanıtı kaybolursa **Denetim kaydını kontrol et** seçeneğini sunar.

### Metrikler {#metrics}

**Metrikler**, 5 dakikalık, 15 dakikalık ve 1 saatlik pencerelerle CPU ve yerleşik bellek (resident memory) için Prism grafiklerini kullanır. Demetler (buckets) sırasıyla 10 saniyelik, 30 saniyelik ve 1 dakikalık ortalamalardır. Zaman etiketleri tarayıcının yerel saat dilimini kullanır; bayt değerleri ikili birimler (KiB, MiB, GiB) kullanır. CPU değeri %100 ile sınırlandırılmaz.

Sistem çalışma alanında kartlar denetleyicinin süreçlerini özetler. Bir projede ise **Uygulamalar** sayfasıyla aynı envanteri kullanarak seçili yığınlardaki uygulamaları sayar. Geçmiş kayıtları metrik, uygulama ve raporlayan düğüm kimliğini korur. Uzak yığın takma adları (aliases) yığın dağıtımlarından ve düğüm kayıt defterinden çözümlenir; başka bir makinedeki eşleşen bir uygulama adı dahil edilmez. Uygulama toplamları varsayılandır; alt süreç (child-process) satırları isteğe bağlıdır ve üst toplamlara eklenmemelidir.

- Bir seri çipini işaretçi veya klavyeyle seçerek gizleyin/gösterin ve etiketli CPU ile bellek kaynaklarını doğrudan karşılaştırın (mobil görünüm alanlarında erişilebilir kompakt okumalar dahil).
- **Veri**, en son değer, ortalama, tepe değeri, örnek sayısı ve son örnek zamanını içeren klavyeyle kaydırılabilir bir tablo açar. Ortalama ve tepe değeri, ham olay düzeyindeki uç değerleri değil, döndürülen demetleri tanımlar.
- Eksik demetler çizgiyi keser. Boş bir pencere ile başarısız bir sorgu farklı durumlara sahiptir; başarısız yenilemeler önceki grafiği görünür bir uyarı ile korur. Depolama tanılaması ayrıca disk baskısı altındaki kasıtlı arşiv kısıtlamasını (uyarı olmadan durum ayrıntısında gösterilen `sampledOut`) arabellek taşması kayıplarından (`droppedSamples`) ayırır.
- **Canlı**, 10 saniyelik yoklamayı kontrol eder. Manuel yenileme her zaman kullanılabilir. Kapsamı veya pencereyi değiştirmek, Canlı duraklatılmış olsa bile o seçimi bir kez yükler.
- Günlük alımı (ingestion) açıkça arka plan servisi genelindedir. İsteğe bağlı **Günlük deposu** paneli, seçilen zaman penceresinden bağımsız olarak tüm projeler için kümülatif sayıları gösterir. Depo taraması yalnızca panel genişletilmişken ve otomatik olarak dakikada en fazla bir kez çalışır.
- `OmnitronTelemetry.previewReset` ve `OmnitronTelemetry.resetHistory` izinlerine sahip yöneticiler, denetleyici metrik geçmişini önizlemek ve kesmek için (`ReviewDialog` içinde `RESET METRICS` veya `RESET BOTH`) **Metrikler** sayfasından **Geçmişi sıfırla** seçeneğini açabilir; yanıt bilinmiyorsa **Denetim kaydını kontrol et** seçeneği kullanılabilir.

Paneller oluşturmak için her iki çalışma alanında da [Pano Oluşturucu](#dashboard-builder) aracını kullanın. **Metrikler** ve **Pano Oluşturucu** tek bir geçmiş okuyucusunu paylaşır; dolayısıyla zaman aralığını değiştirmek süreç envanterini, günlük sayılarını veya depolama durumunu yeniden getirmez.

### Topoloji {#topology}

**Çalışma Alanı** eylemi [hedef düzenleyiciyi](./topology.md) açar: sürümlenmiş taslaklar, yerleşim doğrulaması, **Replika kapasitesi** paneli (yığın `capacity` değeri bildirildiğinde **Taslağa replika ekle** ile birlikte), bağlantı kanıtları ve gözden geçirilmiş kabul. Kabul edilen hedefler dağıtım ve yeniden başlatma yapılandırmasından ayrıdır; çalışma zamanı geçişleri düzenleyici tarafından yürütülmez.

`/topology`, `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` ve `OmnitronInfra.listContainers` üzerinden oluşturulan bir dağıtım diyagramıdır. Seçilen yığının makinelerini, uygulamalarını, sağlanan (provisioned) servislerini ve ağ geçidini gösterir. Kenarlar gözlemlenen ağ trafiğini değil, bildirilen servis sahipliğini/bağımlılıklarını temsil eder. Eksik bir okuma açıkça etiketlenir.

Grafik, her dağıtımı pencereye sığdırmak için küçültmek yerine okunabilir bir ölçekte (tek kart sığdığında %100) açılır. Kompakt Prism kartları bir ad, durum ve temel okumaları gösterir; süreç listeleri, imaj tanımlayıcıları ve tam yapılandırma denetçide (inspector) kalır. Bağımlılık grafikleri, net bir yönlendirme oluğuna sahip tüketici/sağlayıcı şeritleri kullanır; dar ekranlarda tek sütuna dönüşür. Bağımlılık kanıtı olmayan grafikler kompakt bir ızgara kullanır. Bağlantılar denetçisi her bağlantının kanıtını açıklar.

Araç çubuğu düğüm arama, grafik ve liste görünümleri, yakınlaştırma, yerleşim kilidi, tam ekran ve yenileme işlevlerini sağlar. **Grafiği sığdır** her düğümü gösterir. Okunabilir bir ölçeğe dönmek için yüzde değerine tıklayın. Kaydırmak için tuvali sürükleyin, yakınlaştırmak için kıstırın veya kaydırırken Ctrl/Command tuşunu basılı tutun. Tuval odaktayken ok tuşları kaydırır, `+` ve `-` yakınlaştırıp uzaklaştırır, `0` grafiği sığdırır ve `1` okunabilir görünümü geri yükler. Mini harita görünüm alanının çevresinde bir iç boşluğa sahiptir ve bir denetçi açıkken bile tuvalde yeterli alan olduğunda görünür.

Bir kartı yeniden konumlandırmak için sürükleyin. Odaklanılan bir kart ok tuşlarıyla hareket eder. Daha uzağa taşımak için Shift tuşunu basılı tutun. **Düğüm konumlarını kilitle** yanlışlıkla yapılan hareketleri önler. Yerleşimler, seçilen proje ve yığın için bu tarayıcıda yoklamalar ve yeniden yüklemeler boyunca kalıcıdır. **Düğümleri düzenle** bu yerleşimleri temizler ve duyarlı (responsive) düzeni geri yükler. Bir düğümü aramak veya seçmek onu okunabilir bir ölçekte görünüme getirir. Bir kartı taşımak yalnızca haritadaki konumunu değiştirir.

Bildirilen bağlantılar farklı portlar kullanır ve araya giren kartların etrafından kıvrılır. Paylaşılan bağımlılıklar ayrı hatlar kullanır. Aynı sütundaki kartlar arasındaki bağlantılar yanlarındaki boş alanı kullanır. Geniş tuvaller dağıtım gruplarını yan yana yerleştirir. Dar ekranlar tek sütun sunar. Doğrudan bağlantılarını vurgulamak için bir düğüm seçin veya bunları izole etmek için **Bağlantılara odaklan** seçeneğini kullanın. Kayıtlı kanıtlar için **Bağlantılar** sekmesini açın. Bir kart bir rotayı engelliyorsa, ilişkisi bu listede erişilebilir kalır.

Bir düğüm seçmek, geniş pencerelerde grafiğin yanında bir denetçi, dar pencerelerde ise bir modal sayfa (sheet) açar. Prism sekmeleri kullanılabilir genel bakış, bağlantılar, yapılandırma, metrikler ve günlükleri sunar. Yerel uygulamalar için CPU/bellek geçmişi çekmece açıldığında üretilen örneklerden değil, metrik servisinden gelir. Okumalar yoklama ile güncellenir; kapsamı değiştirmek eski seçimi temizler. Bilinmeyen ana makine kapasitesi bir gösterge (gauge) olarak işlenmez. Yerel yaşam döngüsü denetimleri Console izinlerini izler; uzak uygulamalar sahip oldukları yığın üzerinden yönetilmeye devam eder.

### Konteynerler {#containers}

Omnitron çalışma alanındaki `/containers` sayfası, kontrol düzlemi (control-plane) ve atanmamış konteynerler dahil olmak üzere bu denetleyicinin Docker envanterini gösterir. Bir projede **Tüm yığınlar**, o projeye ait yerel konteynerleri gösterir ve uzak yığınlarına bağlantı verir. Yerel bir yığın seçimi, tabloyu kayıtlı sahiplik etiketleriyle daraltır. **Yerel toplam** bu kapsamdaki satırları sayar.

Uzak bir yığın veya küme yığını seçmek, yığın ayrıntı sayfasıyla aynı gözlemlere sahip, düğüme göre gruplandırılmış salt okunur altyapıyı gösterir. Kullanılabilir her satır, bildirilen portları, yaşam döngüsü, sağlığı ve kurulumuyla birlikte servisi ve konteyneri gösterir. Bir düğüm boş bir envanter bildirebilir. Kullanılamayan bir envanter, kapsamını ve bildirilen herhangi bir nedeni gösterir. Çalışma zamanı durumu henüz gözlemlenmemiş bildirimleri incelemek için **Yapılandırılmış servisler** bölümünü genişletin.

Doğrudan giriş, eksik yığın konumlarını paylaşılan proje deposu üzerinden yükler. Bilinmeyen konumlar yükleme durumu gösterir; başarısız okumalar hatayı açıklar ve Yeniden Dene seçeneğini sunar. Sayfa, kullanılamayan yığın meta verilerini hiçbir zaman uzak yığınların bulunmadığının kanıtı olarak değerlendirmez. Durum çubuğu sürekli yenilemeyi yönetir ve eşzamanlı okuyucular tek bir isteği paylaşır.

Envanter; gözlemlenen durumu, imajı, sağlığı, yayımlanan portları ve kapsamı gösterir. **Bildirilmedi** durumu sağlık durumunu kesinleştirmez ve **Hazır değil** durumu, toplu Docker sağlığından bağımsız olarak en son yerel konteyner yoklamasını (`probeIssue`) inceler. Ana makine birim (volume) marjlarını, MinIO yazma sınırlarını (eski tahminlerin yeniden kullanılmaması için süresi dolmuş anlık görüntü korumalarıyla) ve etkin veya duraklatılmış depolama toplu rezervasyonlarını incelemek için **Alanı kontrol et** seçeneğini açın. Bir satırdan günlükleri inceleyin. Başlatma, durdurma, kaldırma ve günlük yükleme işlemleri her değişikliği incelenen konteynerin tam Docker kimliğine (`expectedContainerId`) bağlar, etkilenen konteyner üzerinde ilerlemeyi gösterir, onaylanmamış yanıtları yenilemeler boyunca uzlaştırır ve eski bir tıklamanın yeniden oluşturulmuş bir konteyner üzerinde işlem yapamaması için eşzamanlı yinelenen eylemleri önler. Bir yaşam döngüsü isteğinden sonra Console, başka bir eylemi etkinleştirmeden önce gözlemlenen envanteri yeniler. Zaman aşımı veya bağlantısı kesilmiş bir RPC, onayın kullanılamadığı anlamına gelir: işlem zaten tamamlanmış olabilir. Console bu belirsizliği gösterir ve değişikliği asla otomatik olarak yeniden yürütmez. Yenileme de başarısız olursa tablo ayrı bir okuma hatasıyla son envanteri korur; yeniden denemeden önce mevcut durumu inceleyin. Diğer hatalar bildirilen nedenlerini korur. Yaşam döngüsü eylemleri yine de rollere ve sahipliğe uyar. **Salt okunur** göstergesi küme veya platform kısıtlamalarını açıklar; nedenini incelemek için üzerine odaklanın.

### Dağıtımlar {#deployments}

Projeler genelindeki aktarımları ve kaydedilmiş başlatmaları görmek için sistem çalışma alanında **Dağıtımlar** bölümünü açın. Tabloyu daraltmak için bir proje veya yığın seçin. Sahibi bilinen kayıtlı bir yığın, o projenin yığınına bağlantı verir. Geçerli durumunu incelemek için **Yığınlar**, bir derleme seçmek için **Sürümler** veya tam olay geçmişi için **Denetim** bölümünü açın.

Varsayılan tablo, kaydedildiğinde kaynağı, aktörü ve sürümüyle birlikte yığın başına en son kaydedilen başlatmayı gösterir. Şu anda neyin çalıştığını kanıtlamaz. Ayrı eski uygulama tablosu, istenen sürüm etiketleri ve başarı durumları bir yapıt dağıtımı oluşturmamış olan daha eski kayıtları korur. Eski mutasyon yolu hem RPC'de hem de Console'da devre dışı bırakılmıştır; dağıtım yapmak veya önceki bir sürüme dönmek için sürüm/yığın iş akışını kullanın.

Aktarım gözlemleri, içe aktarılan yapılandırmalar dahil olmak üzere seçilen projeyi ve yığını izler. Her satır düğümü, uygulamayı, son aşamayı ve tanılama iletisini gösterir. **Aktarım ayrıntıları**, işlem kimliğini, gözlem zamanını ve varsa sürüm kimliğini ortaya koyar. Bayat veya kesintiye uğramış bir gözlem, tamamlanma durumunun bilinmediğini gösterir. Daha eski denetleyiciler ilişkilendirilmemiş gözlemler döndürebilir; bunlar için ayrı, genişletilebilir bir liste bulunur. Sayfa yalnızca geçerli kullanıcı için izin verilen görünümleri ister. CLI aynı gözlemleri `omnitron stack progress` aracılığıyla sunar.

### Uyarılar {#alerts}

Tüm çalışma alanlarındaki uyarıları görüntülemek için genel gezinme menüsünde **Uyarılar** bölümünü açın. Durum çubuğu tetiklenen bir sayı gösterdiğinde, doğrudan `/alerts#firing` adresindeki **Etkin Uyarılar** bölümüne gitmek için bu sayıyı seçin. Bu, bir proje çalışma alanından da çalışır. Durum çubuğu bağlantısı; uyarı özetini, etkin uyarıları ve kuralları okuma izni gerektirir.

Masaüstü ve sesli bildirimler etkin uyarı okuma iznini kullanır. İlk başarılı okuma, halihazırda tetiklenmekte olanları kaydeder. **Ayarlar** içinde seçilen önem derecesinde veya bunun üzerindeki sonraki uyarılar, arka plan sekmesi dahil herhangi bir sayfadan size bildirim gönderebilir. Erişimi iptal etmek veya oturumu kapatmak bekleyen okumaları atar. Yeni yetkilendirilmiş bir oturum kendi etkin uyarı listesiyle başlar.

Etkin liste, önem dereceleri, iletileri ve tetiklenme zamanlarıyla birlikte en son tetiklenen 100 uyarıya kadar gösterir. Onaylanmış bir uyarı, çözülene kadar listede kalır. Siz bağlantıyı açmadan önce uyarılar temizlenirse bölüm, etkin uyarı olmadığını gösterir. Bir uyarıyı onaylamak ve kuralını düzenlemek ilgili izni gerektirir; kural güncellemeleri ve silme işlemleri iyimser bir `expectedRevision` geçirir, böylece eşzamanlı düzenlemeler sessizce birbirinin üzerine yazmak yerine temiz bir şekilde başarısız olur.

Birleşik bir **Bildirimler** çekmecesi (Prism'in `NotificationCenter` bileşeniyle oluşturulmuştur), uyarı ve akış bildirimlerini tek bir akışta birleştirir ve hesap başına özel okundu bilgilerini `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` ve `daemon.inbox_changed` anlık olayı aracılığıyla sekmeler arasında senkronize eder. İnceleme iletişim kutuları Prism'in `ReviewDialog` bileşenini kullanır; böylece uzun envanterler kaydırılırken başlıklar ve onay eylemleri görünür kalır.

### İş Hatları {#pipelines}

Tanımları düzenlemek için **İş Hatları**'nı, kaydedilmiş bir çalıştırmanın adımlarını incelemek için **Çalıştırmalar**'ı açın. Seçilen çalışma alanı, tanımları geçerli hedeflerine göre, çalıştırmaları ise kabul sırasında kaydedilen hedeflere göre filtreler; çalıştırmaları doğrudan arayabilir ve her çalıştırmanın özgün otomasyon adını hedef kapsamıyla birlikte inceleyebilirsiniz. Birden fazla yığında hedefleri olan bir tanım, eşleşen her çalışma alanında görünür. Yalnızca bir projeye sahip eski bir alındı, o proje için **Tüm yığınlar** altında görünür. Kesintiye uğramış bir çalıştırmada, hedefi kontrol etmek için **Uzak alındıları incele**'yi veya incelenen işe devam etmek için **Kalan adımlara devam et**'i kullanın.

### İzler {#traces}

`/traces`, `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` ve `OmnitronTraces.getServiceMap` tarafından desteklenen sistem kapsamlı dağıtık iz görüntüleyicisidir. Bir günlük kaydının `traceId` alanından gezinmek, gezinme bağlamını korurken eşleşen izleri doğrudan tek bir sorguda açar ve yükler. Hem liste hem de hizmet haritası RPC'leri 15 saniyelik bir yoklamada `Promise.allSettled` aracılığıyla paralel olarak çalışır (araç çubuğu düğmesi veya `R` ile manuel yenileme desteklenir); böylece bir uç noktadaki hata, diğer görünümü boş bırakmadan bir uyarı gösterir.

Son iz listesini (`AdminDataTable` üzerinden sayfalanan en fazla 50 eşleşen iz) **Hizmet**, **İşlem** ve **En az süre (ms)** ölçütlerine göre filtreleyin veya tek tıklamayla tüm filtreleri sıfırlayın. Bir iz satırını genişletmek, her span'ın hizmetini, işlemini, göreli zaman çizelgesi çubuğunu, süresini ve `ok` / `error` durum etiketini gösteren **SpanWaterfall** hiyerarşisini açar. Listenin yanında **Hizmet Haritası**, kaynaktan hedefe çağrı sayılarını, ortalama gecikmeyi ve hata yüzdesini (hata oranı %5'i aştığında vurgulanır) tablolaştırır.

### Düğümler {#nodes}

`/nodes` — filo düğüm envanteri. Düğüm başına:
- Durum, ana bilgisayar adı, son görülme zaman damgası.
- Çalışma süresi çubuğu (90 günlük yeşil/sarı/kırmızı segmentler — `getUptimeBar` tarafından desteklenir).
- Kaydedilen en son sağlık kontrolü zamanı, daha yavaş olan geçmiş toplamasından bağımsız olarak düğüm durumuyla birlikte yenilenir. Kullanılamayan bir geçmiş okuması son kanıtı korur ve bir uyarı gösterir.
- SSH bağlantı testi.
- Düğüm başına eylemler: boşalt, kaldır, düzenle.
- Bir düğümün ana bilgisayarını, SSH bağlantı noktasını, kullanıcısını veya kimlik doğrulama yöntemini düzenlemek, girilen tüm SSH kimlik bilgisi taslaklarını temizler ve yeni hedef için listelenen bir anahtar veya parola açıkça seçilene kadar **Kaydet**'i engeller; keşfedilen anahtarlar hiçbir zaman otomatik olarak seçilmez. Bir düğümü yeniden adlandırmak, depolanmış kimlik bilgilerini korur. Şifreli bir anahtarı değiştirmek, ya yeni bir parola cümlesi ya da depolanan parola cümlesini kaldırma seçeneğinin açıkça işaretlenmesini gerektirir. Anahtar keşfi erişiminin kaybedilmesi yalnızca anahtar ve parola cümlesi alanlarını temizler.
- **Tanıla**, küme katılımını, sağlıksız düğüm uygulamalarını (eski başarılı sonuçları güncel gibi sunmak yerine bayat hazırlık kontrollerinin süresini doldurarak) ve o arka uç tarafından duyurulan alıcı işlemlerini raporlar; sağlıksız düğüm filtreleri kapsamlı tanılamalar incelenirken odağı korur. Eski bir arka plan programından eksik kalan katılım kanıtı bilinmiyor olarak gösterilir.

**Düğümler → Yönetilen arka uç güncellemeleri** bölümünde bir yönetici, derlemeyi ve sunucu sırasını seçer. **Denetleyici kataloğundan hazırla**, her sunucuya eşleşen mühürlü bir çalışma zamanı dağıtır. Hazırlık hemen bir bağlantı döndürür ve yeterlilik ilerlemesini gösterir. **İncelenen planı uygula**'yı seçmeden önce her sunucunun adayını, sahibini ve geri alma hedefini inceleyin. İzleyiciler, nelerin tamamlandığını ve yürütmenin nerede durduğunu görmek için alındıyı yeniden açabilir. Yapıt hazırlama, CLI komutları ve kurtarma için [filo devri](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) belgesine bakın.

### Yedeklemeler {#backups}

Mutasyon çalıştırmadan yedekleme kapsamını, arşiv kayıtlarını ve işlem alındılarını incelemek için **Altyapı → Yedeklemeler** (`/backups`, sistem kapsamı) bölümünü açın. Sayfa, `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` veya `OmnitronBackups.listOperations` izinlerinden en az birini gerektirir. Hem **Yedeklemeler** (`/backups?tab=archives|operations`) hem de **Ayarlar** (`/settings?tab=sessions|security|notifications`) yer imlerine eklenebilir `?tab=` URL'lerini, tarayıcı Geri/İleri geçmişini ve izne duyarlı geri dönüşü destekler; **Ayarlar** etkin oturumları isteğe bağlı olarak yükler. Her sekme açılışta manuel bir **Yenile** düğmesiyle bağımsız olarak yüklenir ve bir okuma başarısız olursa önceki satırları gizler:

- **Kapsam** (`getBackupStatus`): kabul duraklatma veya doğrulanmamış işlem uyarıları, yapılandırılmış zamanlamalar (sonraki çalıştırma, son geçiş sonucu, hatalar, atlanan ve hariç tutulan sayılar), zamanlanmış hariç tutmalar ve yığın başına kapsam.
- **Arşivler** (`listBackups`): köken, veritabanı, paket veya arşiv kimliğine göre aranabilir, UTC tarihi ve boyutu içeren, eski kaydedilmemiş kökenleri ve nesne gövdesi kapsamını açıkça belirten tablo.
- **İşlemler** (`listOperations`): işlem kimlikleri ve `Reviewed · outcome still unknown` durumları dahil bekleyen ve incelenmiş yedekleme/geri yükleme alındıları.

Görüntülenen arşiv kayıtları ve zamanlama adları denetleyici dizininden gelir; hedef erişilebilirliğini doğrulamaz veya geri yükleme hazırlığını kanıtlamaz. Mutasyonlar ve operasyonel kurtarma için [`omnitron backup`](./cli.md#backups) komutunu kullanın.

### Projeler {#projects}

`/projects`, sekme görünür durumdayken her 15 saniyede bir yenilenen ve üstbilgi çalışma alanı değiştiricisi tarafından yansıtılan sistem kapsamlı proje kayıt defteridir. Kayıtlı projeleri ada veya yola göre arayın; her kart projenin görünen adını ve kayıt defteri tanımlayıcısını, etkin ve toplam kayıtlı yığın sayılarını (birincil ve içe aktarılan yapılandırma kaynaklarını ayırarak), mutlak dizin yolunu, etkinleştirilmiş yığınları ve kayıt yaşını görüntüler; kartı seçmek o projenin çalışma alanını açar. Kayıt düzenlemeleri, proje meta verileri eşzamanlı olarak değiştiğinde bayat incelemelere karşı koruma sağlar.

Kullanılabilir eylemler `OmnitronProject` izinlerini izler:

- **Proje oluştur** (`reviewProjectCreation` ve `createProject`) — incelenmiş bir başlangıç projesi iskelesi oluşturur.
- **Mevcut projeyi ekle** (`addProject`) — bir Omnitron yapılandırması içeren mevcut bir depo dizinini (`omnitron init --existing --check` ile önizledikten sonra) kaydeder.
- **Yığınları içe aktar** (`importConfiguration`) — alt dizin yığın yapılandırmalarını seçilen projeye ekler.
- **Proje ayarları** (`updateProject`) — kayıtlı depo yolunu günceller ve ekli yığın yapılandırmalarını listeler.
- **Kaydı kaldır** (`removeProject`) — diskteki hiçbir dosyayı veya korunan kaynağı silmeden projenin kaydını kaldırır ve kaldırma engellendiğinde (`runningStacks > 0` dahil) engelleme nedenlerini gösterir.

### Sistem {#system}

Bir daemon çalıştıran ana bilgisayarı incelemek için `/system` sayfasını açın. Rolünüz uzaktan okumalara izin verdiğinde **Host**, bağlı daemon'ı veya kayıtlı bir mesh düğümünü seçer. Seçilen düğüm ve ayrıntı sekmesi URL'de yer alır. Her ölçüm; raporu gönderen ana bilgisayarı, toplama zamanını ve süreyi belirtir. **Live**, sekme görünür olduğu sürece her beş saniyede bir yoklama yapar. Değerleri karşılaştırmak için duraklatın veya tek bir gözlem almak için **Refresh system snapshot** seçeneğini kullanın.

Omnitron 0.4.15 sürümünde **Inspect storage**, seçili ana bilgisayar bir arıza bildirdiğinde donanım ölçümlerini açar. **Storage** sekmesinde donanım durumu ve dosya sistemi kapasitesi birbirinden bağımsız olarak görünür kalır. Bir dosya sisteminde bolca boş alan olsa bile kaç mirror üyesinin senkronize durumda olduğunu görebilirsiniz. Bkz. [Bozulmuş bir mirror'ı tanılama](diagnostics.md#host-storage-health).

Denetleyici, kimliği doğrulanmış mesh üzerinden seçilen düğümden kendi anlık görüntüsünü ister. Her iki ucun da bu okumayı desteklemesi gerekir. Daha eski bir düğüm mesh kimlik bilgisini reddederse, sayfa kontrol edilecek düğümün adını ve izni belirtir. Bir viewer düğüm seçebilir. Düğüm kimlik bilgisi yalnızca kendi ana bilgisayarı için yanıt verebilir.

CPU yükü, ayrılmış (committed) bellek, en dolu bağlama noktası (mount) ve ağ aktarım hızı kompakt bir özette paylaşılır. **Overview**; ana bilgisayar ve daemon çalışma süresini, işlem belleğini, bildirilen derlemeyi ve genişletilebilir çekirdek bazlı yükü içerir. **Storage**, bildirilen tüm bağlama noktalarını kullanım oranına göre kullanılabilir bayt miktarlarıyla birlikte listeler. **Network**, bildirilen harici arayüzleri her iki IP ailesi ve bağlantı hızıyla birlikte listeler. Güncel eşlerde (peers) örnekler mevcut olduğunda hız, etkin harici arayüzleri toplu olarak hesaplar. Daha eski eşler ise kendi özgün ağ örnekleme kapsamlarını bildirir.

Kısmi bir anlık görüntü, eksik olan her toplayıcıyı ve nedenini adıyla belirtir. Erişilemeyen bir eş, kendi son gözlemini bir uyarıyla birlikte korur. Ana bilgisayar değiştirmek önceki ölçümü temizler. 15 saniyeden eski bir anlık görüntü bayat (stale) olarak işaretlenir. 15 saniyeden fazla ileride olan bir uzak saat ayrı olarak bildirilir. CLI ve ajanlar aynı anlık görüntüyü `omnitron --json system --node <id>` komutuyla alabilir.

### Pano Oluşturucu {#dashboard-builder}

`/dashboard-builder` sayfasını açın, bir pano seçin ve ardından **Edit layout** seçeneğini belirleyin. **Add panel**; uygulama sayılarını ve kaynak toplamlarını, saklanan CPU veya bellek geçmişini, hataları ve yeniden başlatmaları, denetleyici çalışma zamanını ya da tetiklenen uyarıları seçmenize olanak tanır. Başlığı, genişliği ve isteğe bağlı olarak tam uygulama adını ayarlayın. Bir uygulama paneli seçili projeyi ve yığını takip eder. Denetleyici panelleri kapsamlarını açıkça belirtir.

Bir paneli düzenlemek, daha öne veya arkaya taşımak (eşzamanlı düzen düzenlemelerine karşı çakışma korumalı doğrudan klavye taşımaları dahil) ya da kaldırmak için panelin seçeneklerini kullanın. Bu eylemler klavyeden çalışır. Kartlar dar ekranlarda tek sütuna akacak şekilde yeniden hizalanır. Bir grafiğin **Data** eylemi, arkasındaki kesin gözlemleri açar. Geçmiş grafikleri, özgün zaman damgalarıyla saklanan örnekleri kullanır. Eksik örnekler boşluk bırakır. Erişilemeyen bir kaynak veya eksik izin, etkilenen panelde görünür. Başarısız bir uyarı isteği sıfır sayımına dönüştürülemez.

**Live** duraklatılmışken başka bir veri kaynağı veya geçmiş penceresi seçmek onu bir kez okur. **Refresh** başka bir gözlem ister.

**Dashboard options → Settings**; adı, yenileme aralığını ve geçmiş penceresini değiştirir. **New dashboard** boş bir pano başlatır. **Duplicate** bağımsız bir düzen oluşturur. **Export layout** ve **Import layout**, tarayıcılar arasında sürümlenmiş JSON aktarır. İçe aktarmalar düzeni doğrular ve ayrı bir pano oluşturur. Düzen değişiklikleri bu tarayıcıda kaydedilir. Depolama bir yazma işlemini reddederse, kapatmadan önce oturum düzenini dışa aktarın. Belge, panel tanımlarını ve filtreleri içerir. Ölçümler ve izinler alıcı Console'dan gelir.

### Ayarlar {#settings}

`/settings`, oturum açmış hesap ve tarayıcıya yerel uyarı tercihleri için dört Prism sekmesi kullanır:

- **General** — mevcut hesap profilini (kullanıcı adı, görünen ad, rol, kullanıcı kimliği) **Backend runtime** kartının (`BackendRuntimeCard`) yanında görüntüler.
- **Security** — `OmnitronAuth.changePassword` çağrılmadan önce istemci tarafında `consolePasswordError` ile doğrulanan self-servis parola değişikliği.
- **Sessions** — `OmnitronAuth.getActiveSessions` üzerinden etkin oturumları listeler, `current` oturumu işaretler, `OmnitronAuth.signOut` aracılığıyla mevcut olmayan tekil oturumları iptal eder ve birden fazla başka oturum etkin olduğunda **Revoke All Others** seçeneğini sunar.
- **Notifications** — masaüstü bildirimleri (etkinleştirildiğinde tarayıcıdan `Notification` izni ister), sesli uyarılar ve minimum önem derecesi eşiği (`ALERT_SEVERITIES`: `info`, `warning`, `critical`) için tarayıcıya yerel (`localStorage`) anahtarlar.

Tema seçimi (**Light**, **Dark**, **Use system theme**), ayrı bir Settings sekmesi yerine üst başlıktaki **Account** menüsünde yer alır.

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

Erişim belirteci (access token), `sessionStorage` içinde `omnitron_token` anahtarı altında tutulur (Prism'in `SessionTokenStorage` bileşeni aracılığıyla). Oturum kapatma işlemi bunu temizler ve `OmnitronAuth.signOut({ sessionId })` yöntemini çağırır. `signIn`, `validateToken`, `validateSession`, `refreshSession` ve `signOut` yöntemleri anonim aktarım erişimi tanımlar. Oturum kimlikleri taşıyıcı kimlik bilgisi (bearer credential) olmaya devam eder; kimliği doğrulanmış oturum kapatma ek olarak sahipliği kontrol eder.

## Arayüzde RBAC {#rbac-in-the-ui}

Web uygulaması, daemon'ın üç insan rolünü (`viewer`, `operator`, `admin`) `OmnitronAccess.describe()` aracılığıyla kullanır. Yanıt, etkin RPC dekoratörlerinden ve yetkilendirme kurallarından oluşturulur. Tarayıcıda bağımsız olarak sürdürülen bir rol matrisi yoktur.

| Yüzey | Davranış |
| --- | --- |
| Gezinme ve korumalı sayfalar | Yalnızca destekleyen okuma yöntemi yetkilendirildiğinde gösterilir (`/audit` hem `OmnitronAudit.available` hem de `OmnitronAudit.list` gerektirir; proje `/pipelines` için `OmnitronPipelines.listWorkspace` gerekir; `/backups` için herhangi bir `OmnitronBackups` okuma yetkisi gerekir) |
| Değişiklik kontrolleri ve iletişim kutuları | İlgili RPC yeteneği bulunmadığında gizlenir |
| Erişim (Access) | Mevcut hesabın yöntem yetkilerini gösterir; yönetici hesap kontrolleri kendi yetkilerini gerektirir |
| SSH çalışma alanı | Yalnızca yöneticilere özeldir; her işlemde canlı oturum ve sahiplik kontrolleri uygulanır |
| Ayarlar (Settings) | Mevcut hesap/oturum tercihleri ve parola değişiklikleri |

`useAccess()` ve `Can`, tipli `service.method` yeteneklerini tüketir; `AccessBoundary`, Prism'in yalnızca koruma amaçlı (guard-only) kimlik doğrulama girişini kullanır. Eksik veya başarısız doğrulama hiçbir yetki vermez. Daemon her isteği bağımsız olarak uygular. Sınırlar ve genişletme noktaları için bkz. [Console erişimi](./access.md).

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

Kanallar `ALL_EVENT_CHANNELS` üzerinden doğrulanır (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` vb. — bilinmeyen adlar `400 Bad Request` döndürür) ve `unsubscribe()`, çağıran eşin aboneliğini sonlandırdığı için argüman almaz. Console, tek bir Netron API'si için iki aktarım kullanır. `OmnitronLogs.queryLogs` ve `OmnitronNodes.getKernelRollout` gibi tipli çağrılar `/netron/` altında HTTP aktarımını kullanır (belirsiz aktarım kopmalarını doğrulanmış hatalardan `@omnitron-dev/omnitron/dto/services` içindeki `isLostRpcAcknowledgement` ile ayırt eder). Anlık bildirim (push) olayları `/ws` adresindeki WebSocket aktarımını kullanır. Tarayıcı, Netron eşinin kimliğini doğrular ve `OmnitronEvents` üzerinden abone olur.

Web uygulaması, paylaşılan gerçek zamanlı depoyu (store) besleyen tek bir `DaemonWsClient` (`src/netron/ws-client.ts`) üzerinden abone olur. Durum çubuğu; Access, Files veya Terminal sayfalarına doğrudan girişler de dahil olmak üzere kimliği doğrulanmış Console boyunca bir aboneliği sürdürür. Sayfa abonelikleri aynı bağlantıyı paylaşır; bir sayfadan ayrılmak durum çubuğunun bağlantısını kesmez.

**Live**, hem kimlik doğrulamanın hem de olay aboneliğinin başarılı olduğu anlamına gelir. **Polling**, anlık bildirimin kullanılamadığı ve güncellemelerin sınırlı yoklama ile sağlandığı anlamına gelir. Son tüketiciyi serbest bırakmak bağlantı durumunu hemen sıfırlar; önceden bağlı olan bir sayfa geride bayat bir Live göstergesi bırakamaz. Oturum kapatma ve iptal edilen oturumlar aboneliklerini sonlandırır. Bu kurallar yetkili her rol için geçerlidir.

## Derleme / çalıştırma modları {#build--run-modes}

### Geliştirme modu {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC istemcisi göreli bir `baseUrl` kullanır; bu nedenle Vite geliştirme sunucusu daemon için vekil (proxy) görevi görür (bkz. `vite.config.ts`): `/netron/*` → `http://localhost:9801` (daemon HTTP) ve `/ws` → `:9802` portundaki daemon'ın Netron WebSocket aktarımı. Daemon halihazırda çalışıyor olmalıdır (`omnitron up`).

Geliştirme sunucusu kasıtlı olarak `9800`–`9803` aralığının dışında, `9810` portunda çalışır. Eskiden daemon'ın WebSocket portu olan `9802` portunu istiyordu; bu yüzden iletişim kurmak için var olduğu daemon çalışırken başlatılamıyordu ve kendi `/ws` vekili doğrudan kendisine işaret ediyordu. Üretim derlemesine karşı kullandığınız aynı hesapla oturum açın — `001_initial_schema` geçişi (migration) ilk daemon başlangıcında `admin` parolasına sahip tek bir `admin` kullanıcısı oluşturur ve dışa açılmadan önce parola Settings → Security üzerinden değiştirilmelidir. Bu başlangıç parolası kullanımda kaldığı sürece Console başlatma işlemi loopback arayüzüne geri döner. Bir master, kimlik bilgisi denetimi başlangıç parolasının artık kabul edilmediğini doğrulayana kadar genel TCP/HTTP/WebSocket kaydını reddeder; denetimin yapılamaması da yayınlamayı reddeder.

### Üretim derlemesi {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Derlenen paket `webapp/dist/` dizinine çıkarılır. Doğrudan daemon tarafından **sunulmaz** — `omnitron webapp start`, `dist/` dizinini bağlayan, bunu `:9800` portunda sunan ve `/netron/*` yolunu daemon'ın HTTP dinleyicisine (`:9801`), `/ws` yolunu ise WebSocket aktarımına (`:9802`) ters vekilleyen (reverse-proxy) bir `omnitron-nginx` konteyneri başlatır.

Çalışan bir nginx konteyneri bu dizini doğrudan okuyabilir. Console trafik sunarken doğrulama yapmak için Omni deposunun kök dizininden [izole derlemeyi](#publishing-console-updates) kullanın. Çıktı dizini yeni olmalıdır.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Bir değişiklik yeni RPC hizmetleri eklediğinde arka ucu ve ön ucu birlikte etkinleştirin. `OmnitronAccess` ve `OmnitronTerminal` master başlatma sırasında kaydedilir; tarayıcı varlıklarını kopyalamak bunları etkinleştiremez. Daemon yeniden başlatmasını denetlenen iş yüklerine göre planlayın, yeni hizmetleri CLI üzerinden doğrulayın ve ardından sunulan varlıkları değiştirin. Önceki ön ucu geri alma (rollback) için erişilebilir tutun.

Yeniden başlatmadan önce yalnızca toplam çevrimiçi sayısını değil, her uygulamanın durumunu ve alt işlem (child-process) durumunu kaydedin. Yerel çalıştırılabilir dosyaların hâlâ mevcut olduğunu, kurulu bağımlılık grafiğinin hedeflenen Titan örneğini çözümlediğini ve değişmez (immutable) çalışma zamanı kontrollerinin geçtiğini doğrulayın. Uzun süre çalışan işlemler, disk üzerindeki bağımlılıkları yeni bir başlatmayla uyumsuz hale geldikten sonra bile sağlıklı kalmaya devam edebilir.

Önceki arka ucu, ön ucu, yapılandırmayı, tutarlı veritabanı anlık görüntüsünü, kilit dosyalarını (lockfiles) ve gerçek bağımlılık artefaktlarını koruyun. Tek başına bir kaynak revizyonu veya özet (hash) manifestosu, arşivlenmemiş ve geliştirme bağlantılı bir çalışma zamanını yeniden oluşturamaz. Yeni bağımlılıkları kabul etmek için bir deneyin eski bütünlük özetini değiştirmeyin; ayrı bir devam kaydı oluşturun ve önceki sonuçlarını saklayın.

Etkinleştirmeden sonra `omnitron access show` ile etkin izinleri doğrulayın, önceden çalışan her işlemi temel çizgiyle (baseline) karşılaştırın ve işlem durumuna ek olarak uygulama sağlığını kontrol edin. Admin, operator ve viewer görünümlerini, oturum iptalini ve bağımsız olarak doğrulanmış bir SSH bağlantısını test edin. Güven değişikliklerinin ve terminal yaşam döngüsü olaylarının Audit kaydında göründüğünü doğrulayın. Doğrulamadan sonra geçici test hesaplarını kaldırın ve test kabuklarını (shells) kapatın.

### Web uygulamasını açma {#open-the-webapp}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | Paketi derler (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Statik dosyaları + ağ geçidini sunan `omnitron-nginx` konteynerini başlatır (`-f`/`--force` yeniden oluşturur) |
| `omnitron webapp stop` | Nginx konteynerini durdurur ve kaldırır |
| `omnitron webapp status` | Console konteynerinin çalışıp çalışmadığını / sağlıklı olup olmadığını bildirir |
| `omnitron webapp open` | Çalışan web uygulamasını sistem tarayıcısında açar (durdurulmuşsa önce başlatır) |

Tüm Console yaşam döngüsü komutları, ilerleme metni olmadan tek bir yapılandırılmış sonuçla `--json` bayrağını destekler. Başarılı bir başlatmanın ardından gelen başarısız bir takip adımı, Console'un yeniden durdurulduğunu ima etmek yerine `outcome: "applied"` olarak bildirilir. Gözlemlenen konteyner durumunu incelemek için `omnitron --json webapp status` komutunu kullanın; bkz. [CLI çıktısı ve yaşam döngüsü sonuçları](./cli.md#webapp-console-ui).

## Proje değiştirici {#project-switcher}

Üst bilgi, geçerli URL tarafından belirtilen çalışma alanını gösterir. Bir projeyi yeniden ziyaret etmek için çalışma alanı menüsünü kullanın. Başka bir projeye giden bir bağlantıyı açtığınızda, yeni bir sekmede bile olsanız kaynağın sahibi olan projeye yönlendirilirsiniz. Tarayıcının Geri düğmesi sizi önceki adrese ve ilgili yığın filtresine döndürür.

## Boş ve erişilemeyen veriler {#empty--error-states}

Sıfır kayıt içeren tamamlanmış bir envanter boş durum gösterir. İlk okuma
başarısız olduğunda hatayı ve bir yeniden deneme eylemini görüntüler. Önceki bir
başarılı okumadan sonra yenileme başarısız olursa, son gözlemi koruyan sayfalar
bunu bayat olarak etiketler. Erişim reddi, etkilenen görünümdeki korumalı
verileri temizler. Önceki görünümden geç gelen bir yanıt bu verileri yeniden
dolduramaz. Yeniden denemeden önce geçerli çalışma alanını ve izinleri kontrol
edin.

## Performans özellikleri {#performance-characteristics}

- **Kod bölme (Code-splitting)** — her sayfa `React.lazy` ile yüklenir.
- **HMR** — Vite + SWC; geliştirme ortamında anında güncellenir.
- **Yoklama + itme (Polling + push)** — sayfalar belirli aralıklarla arka plan
  servisini yoklar ve paylaşılan `zustand` gerçek zamanlı deposu itilen olayları
  uygular; TanStack/React Query önbellek katmanı yoktur. `usePolledResource` ve
  `usePollingEffect`, yoklamayı `useLayoutEffect` içinde bağlar (geri çağırma
  referanslarını yalnızca işlenmiş render'lardan sonra güncelleyerek); böylece bir
  görünüm askıya alındığında veya gizlendiğinde React `<Suspense>` zamanlayıcıları
  keser ve arka plan okumalarını duraklatır, bağlı envanter okuyucuları ise yerleşim
  aşamasındaki yoklamalar sırasında kullanılabilir kalır.
- `OmnitronEvents` aboneleri için **WebSocket** — sekme başına bir
  `DaemonWsClient` soketi.

## Yeni bir sayfa ekleme {#adding-a-new-page}

1. Sayfayı `src/pages/` altına yerleştirin ve tembel yüklenen (lazy) rotasını `src/routes/index.tsx` dosyasına kaydedin.
2. Sayfanın sistem veya proje kapsamını, gerekli RPC izinlerini ve yığın filtresi desteğini `src/routes/navigation.tsx` içinde tanımlayın. Kenar çubuğu, komut paleti ve rota koruması aynı tanımı okur. Kaynaklara giden bağlantılar için paylaşılan çalışma alanı URL oluşturucusunu kullanın.
3. Okuma işlemlerini `src/netron/client.ts` içindeki tipli Netron servisi üzerinden yapın. Proje verileri için paylaşılan envanteri, bağımsız olarak yenilenen okumalar için ise `usePolledResource`'ı yeniden kullanın.
4. Doğrudan girişi, çalışma alanı değişikliklerini ve sayfayı kullanabilen en az yetkili rolü test edin.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Gizli bilgileri `localStorage` içinde saklamak.** Yalnızca kimlik doğrulama
  belirtecini (auth token) kullanın; gerçek gizli bilgiler için doğru yer arka
  plan servisinin `OmnitronSecrets` bileşenidir.
- **Abone olmak yerine yoklama yapmak.** `OmnitronEvents` değişikliği zaten
  yayınlıyorsa onu kullanın — arka plan servisini çok sayıda gereksiz RPC
  gidiş-dönüşünden kurtarır.
- **`AuthGuard`'ı atlamak.** Her korumalı rota `<AuthGuard>` sarmalayıcısının
  altında yer almalıdır; sayfa başına gelişigüzel yapılan kimlik doğrulama
  kontrolleri zamanla tutarsızlaşır.
- **Arka plan servisini doğrudan `fetch` ile çağırmak.** `src/netron/client.ts`
  içindeki tipli servis vekillerini (proxy) kullanın — bunlar bearer belirtecini
  taşır ve arka plan servisi DTO'larından uçtan uca tip güvenliği sağlar.

## SSH ve rol yönetimi {#ssh-and-role-administration}

[SSH çalışma alanı](./terminal.md), Xec aracılığıyla bağımsız terminal sekmeleri, bölünmüş görünüm, arama, yapıştırma incelemesi ve paylaşılan bir CLI/arka uç yaşam döngüsü sağlar. Tembel olarak (lazy) yüklenir ve ilk kullanımdan sonra gezinmeler boyunca bağlı kalır.

[Erişim](./access.md), çalışan arka plan servisinin politikasını tüm insan rollerine gösterir. Yöneticiler hesap oluşturabilir, rolleri değiştirebilir ve oturumları iptal edebilir. Hesap değişiklikleri ve denetim satırları birlikte işlenir (commit); hesap dizini sorguları hiçbir zaman parola özetlerini veya ikinci faktör gizli anahtarlarını döndürmez.

## Kompakt gezinme ve kaydırma {#compact-navigation-and-scrolling}

Konsol sayfaları konum ve gezinme için tek bir içerik haritası (breadcrumb) izi kullanır. Gizli bir birinci düzey başlık ve tarayıcı sekmesi başlığı, erişilebilirlik için sayfa adını korur. Üst içerik haritası öğeleri istemci tarafı yönlendirmeyi kullanır; böylece bölümler arasında gezinmek bağlı çalışma alanlarını ve bunların SSH oturumlarını korur. Sayfa eylemleri izin yanında kalır; içerik başlıkları ise kartları ve alt bölümleri tanımlamaya devam eder.

Etkin kenar çubuğu öğesi, açık kaynağın sahibi olan bölümü tanımlar. Üst içerik haritası öğeleri, operatörün okuyabileceği envanterlere bağlantı verir. Tarayıcının Geri düğmesi, yönlendiren sayfayı özgün çalışma alanı ve filtresiyle geri yükler.

Uygulama kabuğu kullanılabilir görünüm alanını kaplar. Üst bilgisi, gezinme alanı ve durum çubuğu pencere içinde sabit kalırken, sıradan sayfalar ana bölgede kaydırılır. SSH bölmeleri ve topoloji tuvali kendi dahili kaydırmalarına sahiptir. Durum çubuğu, dar ekranlarda ikincil ayrıntıları aşamalı olarak gizlerken bağlantı ve uygulama sağlığı bilgilerini korur. Prism tema belirteçleri (tokens) terminal arka planı, metin, imleç ve seçim renklerini sağlar.


### İşlemler için geri bildirim {#feedback-for-operations}

Kullanıcı tarafından tetiklenen işler, eylemin gerçekleştiği noktada anında yanıt
verir. Konsolun paylaşılan `OperationStatus` bileşeni işlem adını, ilgili
bağlamı ve geçen bekleme süresini gösterir; MUI yükleme düğmeleri tekrarlanan
gönderimleri engeller. On saniye sonra durum, hâlâ onay beklendiğini açıkça
belirtir. Bunlar ilerleme tahmini değil, bekleme göstergesidir. Ekran
okuyucular, her saniye sesli güncelleme almadan işlem durumunu alır; azaltılmış
hareket (reduced-motion) tercihlerine saygı gösterilir.

SSH bağlantısı/kapatılması, dosya açma ve kaydetme, aktarım denetimleri, hesap ve
rol değişiklikleri, yığın içe aktarımları, topoloji okumaları/planları/değişiklikleri,
otomasyon tanımı kayıtları, sürüm temizliği ve manuel düğüm yenileme bu geri
bildirimi kullanır. Hatalar, işlemin istendiği iletişim kutusunda veya çalışma
alanında kalır. Değişiklik (mutation) işlemleri otomatik olarak yeniden denenmez.
Bir istek zaman aşımı, uzak işlemin başarısız olduğunun veya iptal edildiğinin
kanıtı olarak tanımlanmamalıdır.

Arka plan yenilemesi sırasında geçerli yetkili görünüm son başarılı okumayı
koruyabilir. Açıkça başlatılan bir yenileme kendi bekleme durumunu gösterir.
Aktarımlar, arka plan servisinden gelen bayt/dosya ilerlemesini korur;
yayınlanmayı bekleyen bir yükleme, yalnızca tüm baytlar iletildiği için
tamamlandığı anlamına gelmez.

Her yeni eylem için tasarım sözleşmesi aynıdır: anında onay, gerçeği yansıtan
bir bekleme durumu, doğrulanmış bir sonuç veya eyleme dönüştürülebilir bir hata ve
talep üzerine ayrıntılar. Birincil geri bildirimi başlatan denetimin yanında
tutun; yinelenen afişlerden ve iletişim kutularından kaçının. Bilinmeyen
tamamlanma durumu ayrı bir durumdur; asla başarı veya uydurulmuş bir yüzde
değildir. Klavye odağı ve erişilebilir durum bildirimleri ek bir etkileşim modu
değil, eylemin bir parçasıdır.

CLI ve ajanlar, Konsol ile aynı sonuç kategorilerini ve tanılama kimliklerini
almalıdır. HTTP RPC'de kararlı sayısal hatalar; reddedilen erişimi (403),
kaybedilen kimliği (401), çakışmaları (409) ve kullanılamayan yetkiyi (503) ayırt
eder. Ne bir döndürücü (spinner) ne de İngilizce bir hata dizesi bir otomasyon
sözleşmesidir.

### Genişletilmiş bir günlük olayını okuma {#reading-an-expanded-log-event}

Genişletilmiş bir olay, seçili satırı tek bir yüzeyde, dar bir seviye vurgusu ve
ince ayırıcılarla ayrılmış hizalı bağlamla sürdürür. Çok satırlı mesajlar satır
sonlarını korur ve uzun belirteçler görünüm alanı içinde alt satıra kaydırılır.
Dar pencerelerde mesaj; zaman, uygulama ve seviye bilgilerinin altına taşınır ve
meta veri alanları alt alta dizilir.

Satır üzerindeyken **Enter** veya **Space** tuşu olayı genişletir. **Escape**
olayı daraltır ve odağı açma/kapama denetimine döndürür. Uygulama alanları, olay
ve yakalama zamanları, kaynak akış, iz (trace) ve etiketler bir JSON kartı açmaya
gerek kalmadan okunabilir kalır. **Raw event**, yakalama sırası ve alındı meta
verileri dahil olmak üzere eksiksiz özgün kaydı gösterir. **Copy JSON** bu kaydı
kopyalar ve pano hatası durumunda seçilebilir metin yedeği ile durumu bildirir.

### Tablolar, filtreler ve katmanlar {#tables-filters-and-overlays}

Paylaşılan Prism `Table` ve `AdminDataTable` bileşenleri yatay kaydırmayı
`TableViewport` içinde sınırlar. Klavyeyle kaydırmak için adlandırılmış bir tablo
bölgesine odaklanın; `onRowClick` özelliğine sahip satırlar, iç içe bağlantıları
veya düğmeleri engellemeden Enter ve Space tuşlarını da kabul eder. Sayfalama,
kaydırılan satırların dışında kalır ve kapsayıcısı dar olduğunda yeniden
düzenlenir. `maxHeight` sayfalamayı değil, satırları kısıtlar. Konsol, geniş
operasyonel tabloların sütunlarını pencereye sıkıştırmak yerine onlara minimum
okunabilir bir genişlik verir.

Denetim (Audit), projeler genelindeki kontrol düzlemi eylemlerinin yalnızca
yöneticilere açık geçmişidir; çalışma alanı seçicisi bunu daraltmaz. Kaynak,
eylem ve aktör filtreleri açıktır. Her satır kompakt bir zaman damgası, eylem,
sonuç ve aktör gösterir. Tıklayarak, Enter veya Space ile genişleterek uygulama
günlükleriyle aynı alan oluşturucu aracılığıyla tam zamanı, kaynağı, kökeni ve
yapılandırılmış ayrıntıları okuyabilirsiniz. Escape ayrıntıları daraltır. Uzun
tanımlayıcılar satır içinde alt satıra kaydırılır.

Aktör rozetleri; **Local client** (özel Unix soketi üzerinden kabul edilen
`omnitron-local`, CLI veya MCP), **System** (arka plan servisinin kendi
eylemi), **Service** (başka bir kontrol düzlemi sorumlusu) ve **User** (bir
Konsol hesabı) arasındaki ayrımı korur. Depolanan tam kimlik ayrıntılarda
erişilebilir kalır; bir rozet kullanıcı adı uydurmaz veya farklı sorumluları
birleştirmez.

**Load older** görünür sayfayı dondurur ve son girdinin kimliğini takip eder.
Sunucu, zaman damgası eşitliklerini kimliğe göre sıralar ve zaman damgalarını
PostgreSQL içinde karşılaştırır; böylece JavaScript'in daha düşük zaman damgası
hassasiyeti kayıtları atlayamaz. **Resume** veya **Refresh** en yeni sayfaya
döner. Silinmiş bir imleç yenileme gerektirir; kullanılamayan bir geçmiş, boş ama
sağlıklı bir kayıt izi olarak gösterilmez. Yapılandırılmış ayrıntılar
sınırlandırılmıştır ve eski kayıtlardaki iç içe diziler dahil olmak üzere kimlik
bilgileri hem yazma hem okuma sırasında sansürlenir. Geçmişe ait `[object]` yer
tutucuları, hiç depolanmamış bilgileri geri getiremez.

Erişim görünümü kompakt bir hesap eylemi menüsü, daraltılabilir bir rol referansı
ve açık bir eşleşme yok durumuna sahip temizlenebilir bir izin araması kullanır.
İzinler arka plan servisinden gelmeye devam eder; görsel yeniden düzenleme
politikayı değiştirmez.

Formlar ve menüler Prism'in MUI geçersiz kılmalarını devralır. İletişim kutuları
`100dvh` kullanarak küçük görünüm alanlarını doldurur; eylem düğmeleri
erişilebilir kalırken içerikleri kaydırılır. Uzun menü etiketleri alt satıra kayar,
form çiftleri küçük pencerelerde alt alta dizilir ve ikincil hesap eylemleri
kapatıldığında klavye odağını tetikleyicisine geri döndürür. Bir işlemi gözden
geçirmek için onay iletişim kutusunu açın; yalnızca bir menü veya form açmak
işlemi yürütmez.

Çalışma alanı seçimi, satır eylemleri, Select denetimleri ve bağlam menüleriyle
aynı MUI menüsünü ve Prism boşluk düzenini kullanır. Menü grupları simetrik
ayırıcı boşluklarına sahiptir ve menü, görünüm alanı içinde tek bir klavye
bölgesi olarak kaydırılır. Ok tuşları öğeler arasında gezinir; Home/End uçlara
ulaşır. **Add project** mevcut kayıt formunu açar ve yalnızca
`OmnitronProject.addProject` ile sunulur; formu açmak herhangi bir kayıt işlemi
gerçekleştirmez.

Tüm Konsol testlerini `pnpm --dir apps/omnitron/webapp test` ile çalıştırın. Bu
komut, gerçek topoloji düğümü bağlantı noktaları dahil olmak üzere paket
süitiyle aynı takma adları kullanarak hem `test/webapp` hem de yan yana
konumlandırılmış `webapp/src` testlerini içerir.

Konsol, Prism'den gelen paylaşılan `omnitronTheme` temasını `PrismProvider`'a iletir. Tema açık ve koyu yüzeyleri, bileşen geometrisini ve etkileşim durumlarını sağlar.

## Otomasyon çalışma alanı {#automation-workspace}

Yöneticiler görev bağımlılıklarını düzenlemek, yürütme hedeflerini seçmek ve bir çalıştırma başlatmadan önce kesin tanımı gözden geçirmek için **Pipelines**'ı kullanır. Adımlarını ve çıktısını incelemek için kaydedilmiş bir çalıştırmayı açın. [Ardışık düzen yürütme ve kurtarma](./automation.md)

**Flows** kaynakları, kararları ve çıktıları birbirine bağlar. Bir yönetici, seçilen çalışma alanında grafiği etkinleştirmeden önce örnek bir olayı test edebilir ve önerilen etkiyi inceleyebilir. [Olay akışı oluşturma](./flows.md)

**Agent Studio**, yerel abonelik bağlayıcıları aracılığıyla bir operatörü bir ekibe bağlar. Sistem çalışma alanında bir görüşme, bir proje başlangıç şablonu önerebilir. Proje çalışma alanında ise konuşma o projeye aittir ve tek bir yığınla sınırlandırılabilir. Taslaklar, ekler ve bekleyen gönderimler özgün konuşmalarına yalıtılmış olarak kalır ve yinelenen sorgu hedef kimlikleri reddedilir. Operatör öneriyi gözden geçirir. Dosya oluşturma ve dağıtım, ilgili servislerin izinlerini ve inceleme sürecini kullanır. [Agent Studio'yu deneyin](./studio.md#try-agent-studio)

## İzleme yapılandırması {#watch-configuration}

İzlemeyi yeniden etkinleştirmek, kayıtlı bir projeden seçilen yapılandırma da dahil olmak üzere daemon'ın son kabul edilen önyükleme veya yeniden yükleme yapılandırmasını kullanır. Çağıranın çalışma dizininden ilgisiz bir yapılandırmayı yeniden keşfetmez. Kayıtlı uygulamalar için derleme izleyicileri, klasik dosya izleyicileriyle aynı izleme durumunda görünür.

Tanım okumaları, ilk derlemeler ve izleme yeniden derlemeleri, derleyici kaynak etiketlerini ve tanılamaları kaynak girişine göre çözümler. Denetleyici sürecinin çalışma dizinine bağlı değildirler. Çalışma alanı paket kaynakları aynı çözümleme politikası altında derlenir; kurulu paketler çalışma zamanı bağımlılık kimliklerini korur.


## Dosya çalışma alanı {#file-workspace}

[Dosyalar](./files.md), iki bağımsız sekmeli düğüm konumu, sürüm denetimli metin düzenleme ve dayanıklı düğümler arası kopyalama sağlar. Prism sekmeleri ve tablo görünümleri Console kabuğunu paylaşır; CodeMirror yalnızca bir belge açıldığında yüklenir. Dar pencereler her iki paneli de bir A/B anahtarının arkasında tutar. Varsayılan dışa aktarma konumu `/`'dır ve yönetici yetkilendirmesi ile daemon işletim sistemi hesabı tarafından sınırlandırılır; düğüm yapılandırması kökleri kısıtlayabilir, salt okunur yapabilir veya erişimi devre dışı bırakabilir. Tek bir dizin seçmek, seçilen düğümlerde biçimleri yoklanan açık arşiv dosyası ve paketle-ve-geri-yükle modlarını kullanıma sunar. Aktarım ilerlemesi anlık görüntüleri, kodlamayı, ağ baytlarını, geri yüklemeyi ve tamamlanmamış yayınlamayı birbirinden ayırır; temizleme hataları için özel bir yeniden deneme eylemi korunur.


## Paylaşılan API sözleşmeleri {#shared-api-contracts}

Console ve CLI, `@omnitron-dev/omnitron/dto/services` tarafından dışa aktarılan iletişim sözleşmelerini paylaşır. Yedekleme kapsamı, denetim sorguları, düğüm sağlığı, dağıtım (rollout) ilerlemesi ve sürüm derleme ilerlemesi ortak DTO katmanında bildirilir; daemon uygulamaları aynı tanımları tüketir. Mevcut servis türü dışa aktarımları uyumluluk için kullanılabilir kalır. Console tür denetimi daemon, veritabanı veya servis uygulamalarını yüklemez ve bir derleyici grafiği regresyon testi bu sınırı zorunlu kılar.

## Console güncellemelerini yayınlama {#publishing-console-updates}

Bir kaynak kod kopyasından çalıştırıldığında `pnpm --filter @omnitron/console build`, yayınlamadan önce tür denetimi yapar ve geçici bir dizine derler. `omnitron webapp build` de aynı yolu kullanır. Vite'ın nginx'in sunduğu dizini boşaltmasına asla izin vermez.

Karma (hash) değerine sahip varlıklar, bağlı dizin yerinde kalırken yeni HTML atomik olarak değiştirilmeden önce kabul edilir. Mevcut URL'lerin baytları değişemez. Yayıncı en az üç nesli ve yedi günlük bir ek süreyi saklar; temizleme işlemi yalnızca yayınlama defterinde (publication ledger) kayıtlı olan ve baytları değişmemiş dosyaları kaldırır. İlgisiz dosyaları asla budamaz. Defter ve özel bir yazıcı kilidi, web kökünün dışında `dist` yanında yer alır. Sonlandırılmış bir yayıncı, inceleme için PID değerini içeren bir kilit bırakır; kilidi kaldırmadan önce sürecin durduğunu doğrulayın.

Çalışma zamanı dondurucusu, `webapp/dist/index.html` olmadan bir `webapp` dizini içeren paketi reddeder. Dondurmadan önce önceden derlenmiş eksiksiz Console'u dahil edin; kasıtlı olarak başsız (headless) olan bir paket `webapp` dizinini tamamen dışarıda bırakır. Eksik varlıkları eklemek için mühürlenmiş bir çalışma zamanını asla değiştirmeyin: eksiksiz bir yapıt hazırlayın, doğrulayın, ardından [arka uç devri](./backend-handoff.md) iş akışı üzerinden etkinleştirin ve Console konteynerini `omnitron webapp start` ile uzlaştırın.

Yalnızca başarılı varlık yanıtları önbelleğe alınır: içerik karmalı URL'ler değişmezdir; karmasız varlıklar bir saat sonra yeniden doğrulama gerektirir. Eksik parçalar (404) dahil başarısız yanıtlar `Cache-Control: no-store` kullanır. Bu, geçici olarak eksik olan bir dosyanın kurtarma sonrasında tarayıcıyı başarısız bir rotada tutmasını önler. Eski sürümlerden bu tür hataları önbelleğe almış tarayıcılar için zorla yenileme (hard reload) gerekebilir.

Açık bir sekme yüklenmiş derlemesini korur. Console, [Prism güncelleme izleyicisini](../frontend/prism/components.md#update-notices) kullanarak kendi derleme kimliğini `/console-version.json` içindeki sürümle karşılaştırır. İki farklı bildirim farklı nedenlerle **Yeniden Yükle** (**Reload**) seçeneği sunar.

- **Console güncellemesi mevcut.** Sunucu farklı bir derleme kimliği bildirdi.
- **Bu sayfa yüklenemedi.** Bir kaynak yüklenemedi. Yeni bir derlemenin mevcut olduğunu varsaymadan önce bağlantıyı kontrol edin.

Başarısız bir rota, açık düzenleyicileri ve terminalleri bağlı durumda bırakır. **Yeniden Yükle**'yi seçmeden önce taslağınızı kaydedin ve bekleyen işlemleri kontrol edin. Dosya düzenleyicinin kaydedilmemiş değişiklik koruması, açık bir yeniden yükleme için de geçerlidir. Console sayfayı otomatik olarak yenilemez veya bir komutu tekrarlamaz.

Omni kaynak kökünden, bir adayı denetlemek, paketlemek ve damgalamak için yeni bir hedefle `pnpm exec xec build-console --out-dir` komutunu kullanın. İncelenmiş bir çalışma kopyasından yayınlamak için aşağıdaki komutu çalıştırın. Komut yeniden derleme yapar ve ilgili çalışma kopyasının `webapp/dist` dizinini günceller.

```bash
pnpm exec xec build-console
```

Kurtarma için önceki incelenmiş çalışma kopyasını, kilidi ve varlıkları saklayın. Yalnızca Console'u kapsayan bir güncelleme daemon'ı, uygulamaları veya deney çalışanlarını (experiment workers) yeniden başlatmaz. Arka uç kodunu güncellemek ayrı bir [daemon bakım işlemi](./daemon.md#updating-a-source-runtime) olarak kalır.

Console, Prism tarafından kullanılan grafik motorunu çizgi/alan ve çubuk oluşturucular, göstergeler, klavye etkileşimi, araç çubuğu, dışa aktarımlar ve ek açıklamalarla yapılandırır. Diğer Prism tüketicileri varsayılan motorlarını korur. Başka bir grafik türü eklerken Console'un `src/charts.ts` dosyasına ek grafik içe aktarımları ekleyin. MUI/Emotion parçaları kaynak başlatma sırasını korur; parçalama kurallarını değiştirdikten sonra derlenmiş uygulamayı yalnızca başarılı bir paketleyici çıkış koduyla değil, bir tarayıcıda da test edin.

Yayıncı regresyon paketi; kesintiye uğramış HTML değiştirmeyi, mevcut açık sekme varlıklarını, değişmez URL çakışmalarını ve sınırlı saklamayı içerir. Paketi `pnpm --filter @omnitron-dev/omnitron test:console-publication` ile çalıştırın.

### Düğüm tanılamalarında geçmiş kapsamı {#historical-coverage-in-node-diagnostics}

Çoğaltma okuması, sağlıklı bir geçerli kuyruğu kalıcı alındılar (receipts) var olmadan önceki kapsamdan ayırır. Denetlenen her kaynak aralığı, denetlenen/beklenen satırlar, mevcut ve geri yüklenen kayıtlar, doğrulama zamanı, saklanan duyarlılık ve erişilemeyen daha eski geçmiş için **Alındı öncesi geçmiş · kapsam ve boşluklar** bölümünü genişletin. Bu, `omnitron node check` ile aynı kanıtları kullanır; bkz. [kurtarma prosedürü](./cluster.md#history-before-delivery-receipts).

İncelenmiş bir kurtarma bilinen bir boşluğu kapattığında, açılır bölüm açıklamasını, doğrulama zamanını ve ayrı kanıt kaynağını gösterir. Orijinal denetim kullanılabilir kalır; çözümlenmemiş hiçbir uyarı, başarılı bir geçerli kuyruk okumasıyla temizlenmez.


### Canlı günlük takibi ve eksiksiz geçmiş {#live-log-tail-and-complete-history}

Uygulama kartı en fazla 200 günlük girişiyle başlar. Bir imleç (cursor) ile canlı takip, yoklama başına en fazla 50 eşleşen olaydan oluşan sınırlı bir pencereyle iki saniyelik aralıklarla yoklama yapar ve tarayıcıda en fazla 2.000 satır tutar. Dolan bir pencere açıkça işaretlenir: ani bir yük artışı takibin görüntüleyebileceğinden fazlasını aşabilir. Daha önceki kaynak zaman damgalarına sahip geç gelen olaylar da dahil olmak üzere saklanan eksiksiz veritabanı kaydı için geçmiş zaman aralığı ve sayfalama kullanın. Yakalama/günlük ve veritabanı onay göstergeleri, bu sınırlı görünümden bağımsız olarak kalıcı depolamayı tanımlar. Sağlıklı bir veri alımı göstergesi, depolanan her satırın o anda ekranda olduğu iddiasını taşımaz.


### Sürümler ve mevcut dağıtımlar {#releases-and-current-deployments}

Sürümler ve yığın (stack) ayrıntılarındaki **Dağıtım durumu** görünümü, mevcut proje envanterini dağıtım geçmişiyle birleştirir. Her yığının gerçek çalışan/yapılandırılmış uygulama sayısını ve düğüm erişilebilirliğini gösterir. Kaydedilen son dağıtım ayrı olarak tarihlenir ve bağlanır. Denetleyicinin depolanan yapıt sayısı seçilen proje filtresini kullanır. Bir yapıt derlemek yığını başlatmaz. Yöneticiler, proje kapsamlı veya sistem genelinde temizlemeyi önizlemek (etkin yığın seçimlerini koruyarak) ve önizlemenin incelenmiş SHA-256 `review` özetiyle silmeyi onaylamak için **Sürümler → Temizle** (**Releases → Prune**) menüsünü açabilir.

**History: test** tarafsız bir geçmiş etiketidir. **Git: no remote branch**, yerel bir dağıtımı değil, derleme zamanı kaynak kontrolü gözlemini tanımlar. Mevcut sürümlerini doğrulamayan süreçler **Current release not reported** durumunu gösterir. Başarısız okumalar ve erişilemeyen düğümler bilinmeyen olarak kalır. Envanter yenilemeleri paylaşılan çalışma alanı deposunu yeniden kullanır; proje değiştirmek eski çalışma alanından gelen geç yanıtları atar.

Doğrulanmış başlatma alındıları, düğüm bazında kapsam ve eksik veya çakışan kanıtlar için somut nedenlerle birlikte dağıtım geçmişinden ayrı olarak görünür. **Kurulu dosyaları incele** (**Inspect installed files**), saklanan arşivlerle açık ve salt okunur bir karşılaştırma başlatır. Eylem ilerlemeyi gösterir ve zaman damgalı sonucunu başlatma kimliğinden ayrı tutar: değiştirilmiş kurulu dosyalar, belirsiz temel sürümler ve desteklenmeyen düğüm arka uçları doğrulanmış bir çalışan sürüme dönüşmez. Eşleşen giriş noktaları tam kurulum bütünlüğü olarak değil, kısmi denetimler olarak etiketlenir.

`omnitron release status <project>` aynı okuma modelini kullanır; aynı isteğe bağlı disk karşılaştırması için `--inspect-installed` ekleyin. Kanıt sınırları, JSON ve çıkış kodları için [Sürümler ve doğrulama](./releases.md#understand-what-is-built-and-what-is-running) sayfasına bakın.

## Ayrıca bkz. {#see-also}

- [CLI](./cli.md) — terminal üzerinden aynı operatör yüzeyi
- [Servisler referansı](./services-reference.md) — web uygulamasının tükettiği her RPC
- [Mimari](./architecture.md) — web uygulamasının konumu
- [Prism](../frontend/prism/index.md) — web uygulamasının kullandığı `@omnitron-dev/prism/netron` RPC istemcisini ve seçili arayüz bileşenlerini sağlar (arayüzün büyük bölümü MUI kullanır)
- [netron-browser](../frontend/netron/browser.md) — Prism'in netron istemcisinin üzerine inşa edildiği temel tarayıcı RPC aktarımı
