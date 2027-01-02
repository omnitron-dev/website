---
id: "tr/omnitron/files"
slug: "/tr/docs/omnitron/files"
title: "Dosya çalışma alanı"
description: "Aynı denetlenen Console ve CLI sözleşmesi üzerinden Omnitron düğümleri arasında dosyalarda gezinin, dosyaları düzenleyin ve aktarın."
locale: "tr"
canonicalId: "omnitron/files"
canonicalSha256: "6e49e64f20ff2a74"
---

# Dosya çalışma alanı {#file-workspace}

Console'da **Dosyalar**'ı açın. Hem **A** hem de **B** panelleri yerel daemon üzerinde açılır. Her panel yerel ve uzak konumlar için sekmeler barındırabilir. Dosyalar'ı açmak uzak bir dosya sistemine bağlanmaz. Bir düğümün uyumlu bir Omnitron daemon'u çalıştırması gerekir. Bir düğüm yükseltmesinden veya politika değişikliğinden sonra, kullanılabilir köklerini ve dizin listesini yeniden yüklemek için panelin **Yenile** düğmesini kullanın. Bağlantı ve izin hataları başarılı bir yeniden denemeye kadar görünür kalır; erişilemeyen bir düğüm boş bir dosya sistemi olarak değerlendirilmez. Dosya işlemleri kimliği doğrulanmış Netron ağını kullanır; SFTP sunucusu veya tarayıcıda tutulan SSH kimlik bilgisi gerekmez.

**Yerel, daemon ana makinesini ifade eder.** Yükleme ve İndirme işlemleri tarayıcınızı çalıştıran bilgisayarı ifade eder. Bir proje seçmek dosya sistemi yetkisini kısıtlamaz: burası bir yönetici çalışma alanıdır.

## Bir konumla başlayın {#start-with-a-location}

1. Yerel olarak çalışmak için her iki panelde de hemen gezinebilirsiniz. Başka bir konum açmak için o panelde **+** düğmesine basın ve bir düğüm seçin. Aynı düğümdeki iki dizini karşılaştırmak için o düğümü tekrar seçin. Escape, sekme açmadan veya uzak dosya sistemini okumadan iptal eder.
2. Tek bir dosya alanı dışa aktaran bir düğüm doğrudan o alanı açar. Varsayılan **Dosya Sistemi**, işletim sistemi izinleri dahilinde daemon ana makinesindeki `/` dizinidir. Bir düğüm birden fazla alan dışa aktarıyorsa birini seçin; salt okunur alanlar işaretlenir. Sekme kendi düğüm, alan ve dizin geçmişini korur. Düğüm veya alan değiştirmek için başka bir sekme açın. Bir alana erişim iptal edilirse sekme bunu bildirir ve farklı bir alana geçmez.
3. Bir dizini adına tıklayarak, Enter veya Sağ ok tuşuyla açın. Kök olmayan her listeleme **..** öğesini içerir; bunun üzerinde Enter veya Sol ok tuşu üst dizine döner. Üst dizin satırı boş veya filtrelenmiş dizinlerde de erişilebilir kalır ve hiçbir zaman seçim ya da değiştirme hedefi olmaz. Gezinme için yol kırıntılarını (breadcrumbs), Geri/İleri, Üst dizin düğmelerini veya yol düzenleyicisini kullanın. Her panel bağımsız olarak gezilebilen sekiz sekmeyi destekler.
4. Öğeleri onay kutularıyla veya Space tuşuyla seçin; Shift+tıklama bir aralık seçer. Kompakt gezinme araç çubuğu kopyalama yönünü **A → B** veya **B → A** olarak görünür tutar ve Yeni klasör, Yükle ile panel odağı için adlandırılmış simge eylemleri sunar. Kopyalama, bir daemon işi başlatmadan önce tam kaynak ve hedefi gözden geçirir.
5. Aşama, dosya/bayt ilerlemesi, geçerli yol, hatalar ve Duraklat/Sürdür/İptal seçenekleri için **Aktarımlar**'ı açın. Seçili bir dizin için kopyalama iletişim kutusu ayrıca Arşivle ve Paketle ve geri yükle seçeneklerini de sunar. Kuyruk; kaynak anlık görüntüsü, kodlama, kodlanmış bayt aktarımı, geri yükleme ve yayınlama aşamalarını birbirinden ayırır; yalnızca baytların aktarılmış olması hedefin hazır olduğu anlamına gelmez.

Dar pencerelerde A/B anahtarı, diğer paneli atmadan aynı anda tek bir paneli gösterir. Daha geniş pencerelerde genişlikleri ayarlamak için ayırıcıyı sürükleyin veya odaklayıp Sol/Sağ ok tuşlarına basın. Listeler panel içinde kaydırılır. Dizin sayfaları en fazla 200 girdi içerir; **Sonraki 200 girdiyi yükle** geçerli listeyi genişletir. Filtreleme ve sıralama yüklenen girdilere uygulanır; dizinler önce sıralanır. Gizli girdilere panel menüsünden erişilebilir.

| Odak bir panelin içindeyken kısayol | Eylem |
| --- | --- |
| Tab / Shift+Tab | Klavye veya işaretçiyle giriş yaptıktan sonra dosya panelleri arasında geçiş yap |
| Escape | Liste ve panel araçları arasında geçiş yap; araçlarda Tab normal denetimleri izler |
| F6 / Shift+F6 | Sonraki/önceki Console bölgesi için panelden çık |
| Enter / Space | Odaklanılan girdiyi aç / seç |
| Left / Right | Üst dizin / odaklanılan dizini aç |
| Up / Down | Satır odağını taşı |
| Alt+Left / Alt+Right / Alt+Up | Geri / ileri / üst dizin |
| Ctrl/Command+L | Köke göreli yolu düzenle |
| F2 / F4 / F5 | Yeniden adlandır / düzenle / diğer panele kopyalamayı gözden geçir |
| Delete | Seçili girdileri çöp kutusuna taşımayı gözden geçir |

Kenar çubuğundan klavyeyle giriş, işaretçiyle girişle aynı liste odak hedefine ulaşır. Bir alana veya seçiciye tıklamak yerel giriş davranışını korur; iletişim kutuları ve düzenleyici kendi tuşlarını yönetir. Etkin imleç, seçili dosyalardan bağımsız olarak yalnızca ait olduğu panelde gösterilir. Gezinme tuşlarını basılı tutmak satır hareketini tekrarlar.

Panel menüleri ayrıca Yeni dosya, Yeni klasör, Yükle, İndir ve Çöp kutusundan geri yükle seçeneklerini de sunar. Sembolik bağlantılar görüntülenir ancak izlenmez; gerçek hedef yola gidin. Özel dosyalar, soketler ve aygıtlar normal içerik olarak açılmaz.

## Başka bir yazıcının değişikliğini kaybetmeden düzenleyin {#edit-without-losing-another-writers-change}

Düzenleyici isteğe bağlı olarak yüklenir ve 1 MiB'a kadar UTF-8 dosyalarını, sekiz arabelleği, bul/değiştir, geri alma, satır numaraları ve JSON/JavaScript/TypeScript sözdizimi vurgulamayı destekler. Ctrl/Command+S değiştirilmiş yazılabilir bir arabelleği kaydeder. Tema, satır kaydırma, dil etiketi ve salt okunur değişiklikleri CodeMirror örneğini, imleci ve geri alma geçmişini korur. Düzenleyici etkin belgeye odaklanır, satır/sütun ve seçim uzunluğunu gösterir ve uzun satırlar için bir Satır Kaydır denetimi sunar. F6 iletişim kutusu içindeki sekmeler, araçlar ve belge arasında döngü sağlar; Escape, arabellekleri atmadan düzenleyiciyi simge durumuna küçültebilir. Arabellekler düzenleyici küçültüldüğünde veya başka bir Console bölümüne geçtiğinizde bellekte kalır; sayfa kapatılırken kaydedilmemiş arabellekler konusunda uyarı verilir. Oturum kapatıldığında temizlenirler ve tarayıcı depolamasında saklanmazlar.

Kaydetme işlemi, okuma tarafından döndürülen sürümü gerektirir. Eski bir sürüm reddedilir ve arabelleğe dokunulmaz. **Kopyasını kaydet** üzerine yazmadan farklı bir dosya adı oluşturur. **Yeniden yükle**, geçerli arabelleği değiştirmeden önce onay gerektirir. Kaydedilmemiş değişikliği olan bir arabelleği kapatmak onay gerektirir. Çalışma alanı içinde bir dosyanın veya üst dizininin yeniden adlandırılması, kaydedilmemiş metni kaybetmeden açık arabellek konumlarını günceller; zaten eski olan bir sürüm eski kalmaya devam eder. UTF-8 BOM ve tek tip LF/CRLF/CR satır sonları korunur. Karışık satır sonları salt okunur olarak önizlenir. İkili veriler ve daha büyük dosyalar bunun yerine aktarım/indirme işlemlerini kullanır.

Hazırlanan normal bir dosya atomik yayınlamadan önce senkronize edilir. Mevcut metin dosyaları sahip/grup ve temel izin bitlerini korur. ACL'ler, genişletilmiş öznitelikler, seyrek düzen ve sabit bağlantı ilişkileri metin değiştirme veya kopyalama tarafından korunmaz. Sürüm denetimleri Omnitron yazma işlemlerini sıraya sokar; bunlar ilgisiz süreçlere karşı işletim sistemi düzeyinde bir compare-and-swap değildir. Bir dosyayı başka bir ayrıcalıklı program aracılığıyla eşzamanlı olarak düzenlemekten kaçının.

## Düğüm başına erişimi yapılandırın {#configure-access-per-node}

Varsayılan `/` dışa aktarımı daemon'u root yetkisine yükseltmez. Okunamayan dizinler ve dosyalar izin hataları döndürür. Her düğümü `~/.omnitron/config.json` içinde bağımsız olarak yapılandırın, normal kontrollü dağıtımınız aracılığıyla yeniden başlatın ve **Dosyalar → Düğüm → Kök** yolunu inceleyin. `files` alanını mevcut JSON nesnesiyle birleştirin; rol, kimlik doğrulama ve aktarım ayarlarını koruyun. Bu bir daemon yapılandırmasıdır; bir projenin `omnitron.config.ts` dosyasındaki bir `daemon` bloğu değildir.

```json
{
  "files": {
    "enabled": true,
    "roots": [
      { "id": "projects", "label": "Projects", "path": "/srv/projects", "protectedPaths": ["production/shared-data"] },
      { "id": "logs", "label": "Logs", "path": "/var/log", "readOnly": true }
    ]
  }
}
```

| Yapılandırma | Etki |
| --- | --- |
| `files` atlanmış veya `files: { enabled: true }` | `/` dosya sistemi köküne yönetici erişimi |
| `files.roots: [...]` | Varsayılanı en fazla 32 kök olmak üzere açık dışa aktarımlarla değiştirir |
| Bir kökte `readOnly: true` | Düzenleme, yükleme, kopyalama hedefi, yeniden adlandırma, çöp kutusuna taşıma ve geri yüklemeyi reddeder |
| `files.roots: []` veya `files.enabled: false` | Hiçbir dizin dışa aktarılmaz |

Kök kimlikleri kararlı API tanımlayıcılarıdır; etiketler ise sunum amaçlıdır. Yollar mutlak olmalıdır. Köke göreli istek yolları dizin geçişini, ayrılmış hazırlama adlarını, denetim karakterlerini ve sembolik bağlantı bileşenlerini reddeder. Kökler, daemon ömrü boyunca kanonik yollarına ve dosya sistemi kimliklerine sabitlenir. Sabitlenmiş bir dizini değiştirmek yapılandırma incelemesi ve yeniden başlatma gerektirir. Bu denetimler API istemcilerini kısıtlar; dizin değiştirmeyle yarışan ayrıcalıklı bir yerel sürece karşı bir işletim sistemi sanal alanı (sandbox) oluşturmazlar. Düşmanca yerel iş yükleri için işletim sistemi kimliklerini/bağlama yalıtımını kullanın.

Yapısal güvenlik, Console'dan bağımsız olarak her düğümde zorunlu kılınır. Dışa aktarılan
kök ve sabit kritik ana makine dizinleri (`/etc`, `/usr`, `/var`, macOS
`/System` ve `/Users` ile bunların yapısal takma adları/alt dizinleri dahil)
yeniden adlandırılamaz veya çöp kutusuna taşınamaz. Uygulamaya özgü
girdiler için köke göreli yollar kullanarak bir köke `protectedPaths` ekleyin. Korumalı bir girdi ve üst dizinleri
yeniden konumlandırılamaz; sıradan alt öğeler mevcut kök izinlerine göre
göz atılabilir, düzenlenebilir ve yeniden adlandırılabilir kalır. Bu yapısal bir korumadır; genel bir
dosya sistemi yazma kilidi veya işletim sistemi sanal alanı değildir. Özel yollar sabit güvencelere eklenir.

Yeniden adlandırma, aynı üst dizin içindeki tek bir adı değiştirir. Hem kullanıcı arayüzü hem de düğüm;
boş/ayrılmış adları, eğik çizgileri, denetim karakterlerini ve 255 UTF-8
baytını aşan adları reddeder. Form gönderilmeden önce doğrular; doğrudan API/CLI istekleri de
aynı düğüm denetimlerini alır. Köklerle birlikte döndürülen `protectedPaths` bir yetkilendirme değil,
yol gösterici bir kullanıcı arayüzü yansıtmasıdır. Eski düğümlerin yeni politikayı zorunlu kılmak için arka uç güncellemesine ihtiyacı vardır.

Geçici yazma işlemleri ve kurtarılabilir çöp kutusu, hedef dosya sisteminde öğenin üst dizini içindeki özel bir `.omnitron-files` dizininde bulunur. Bu dizin daemon kullanıcısına ait olmalı ve 0700 moduna sahip olmalıdır. Listelemelerden gizlidir ve API üzerinden adreslenemez. Bu, `/` konumunda yazma izni gerektirmeden `/` dışa aktarımına olanak tanır ve dosya sistemleri arası atomik yeniden adlandırma sorunlarını önler.

## Aktarım protokolü ve kurtarma {#transfer-protocol-and-recovery}

`OmnitronFiles`, Console ve CLI tarafından paylaşılan, kullanıcıya yönelik servistir. Her herkese açık yöntem `admin` yetkisi gerektirir; hassas çağrılar, önbelleğe alınmış aktarım yetkilendirmesinden bağımsız olarak geçerli kullanıcı oturumunu yeniden doğrular. İçerik okumaları ve yazma niyetleri denetim kaydına alınır. Zorunlu niyet kalıcılığı fail-closed (hata durumunda erişimi kapatacak şekilde) çalışır. Dosya içerikleri ve parça yükleri denetim ayrıntılarına yazılmaz.

`OmnitronFileNode`, kimliği doğrulanmış ağ örgüsü (mesh) uç noktasıdır. `mesh:` öznesine sahip imzalı bir `service_role` kimliği gerektirir ve `invoke` (tiplenmiş v1 dosya istek birleşimi; asla keyfi RPC adları veya kabuk komutları değil) ile `confirmArchiveRetirement` (onaylanmış denetleyici sürüm yükseltmesinden sonra kullanımdan kaldırılan aktarım arşivlerini doğrulayan yalnızca slave'e özgü alıcı bildirimi) yöntemlerini sunar. Kontrol düzlemi eşi, aktör kimliğini ad alanına ayırır; yükleme makbuzları ve çöp kutusu bu aktöre aittir. Master, kayıtlı düğüm kimliklerini mevcut `SlaveConnector` üzerinden çözer. Kullanıcı tarayıcı kimlik bilgileri bu mesh uç noktasını çağıramaz. Filo TCP aktarımı, doğrulanan eş kimliğini servis korumaları ve denetim tarafından kullanılan aynı çağrı bağlamına taşır; eksik kimlik durumunda fail-closed başarısız olur.

Yükleme kabulü, kaybolan bir yanıtın yeni bir oturum ayırmaması için uzak başlatma isteğinden önce kalıcı hale getirilen, çağrıcı tarafından oluşturulmuş bir idempotency anahtarına sahiptir. Kopyalama işlemi önce sınırlı bir bildirim (manifest) oluşturur, ardından her seferinde doğrulanmış bir blok aktarır. Alıcı düğüm, kalıcı onayını ilerletmeden önce baytları senkronize eder. Yinelenen çerçeveler yalnızca daha önce onaylanmış içerikleriyle eşleştiğinde kabul edilir. Her bloğu SHA-256 korur; kesinleştirme (commit) işlemi tam hedef karma değerini (hash) kaydeder. Normal dosya yayını, özel hazırlık (staging) alanından üzerine yazma olmayan bir bağlantı kullanır; böylece kısmi dosyalar son adlarıyla görünür olmaz. Kaybolan bir kesinleştirme yanıtı, körü körüne yeni bir kopya olarak tekrarlanmak yerine kayıtlı hedef inode ve makbuz ile uzlaştırılır.

Sıradan dosya aktarımları, mevcut Netron RPC (`capacity = 1`) üzerinden seri 256 KiB base64 çerçeveleri kullanır; bu da yaklaşık üçte bir kodlama ek yüküyle sınırlı bellek ve açık geri basınç (backpressure) sağlar. Kabul edilen yerel değişmez arşiv aktarımları, 2 MiB'a kadar base64 çerçeveleri (sıralı kalıcı kullanımdan kaldırma ile en fazla `min(6, floor(4 MiB / limit))` adet eşzamanlı yürütülen RPC'ye kadar ardışık düzenlenmiş) ve 8 MiB'a kadar yalnızca özet (digest) tabanlı alıcı tarafı TAR üyesi yeniden kullanımını (`reuseArchiveChunk`) müzakere eder. Düğümler arası baytlar şu anda tarayıcıdan değil, koordine eden daemon üzerinden geçer. Doğrudan eş ikili (binary) akışları mevcut garantiler değil, gelecekteki protokol optimizasyonlarıdır.

Koordinatör, bildirimleri (manifest) ve ilerlemeyi mevcut daemon durum deposunda kalıcı hale getirir. Yeniden başlatılan işler **kesintiye uğramış** durumuna geçer ve açıkça Devam Et (Resume) gerektirir. Yeni işler özgün isteklerini kalıcı olarak saklar; böylece açık Devam Et komutu kesintiye uğrayan planlamayı yeniden deneyebilir. Bu isteğe sahip olmayan eski işler yeni bir kopyalama gerektirir. Halihazırda kaydedilmiş bir arşiv planı, değişen kaynak dosyaları sessizce yeniden yakalamak yerine her zaman kabul edilmiş değişmez anlık görüntüsünü yeniden kullanır. Duraklatma bir sonraki kontrol noktasında geçerli olur; aktarılmakta olan blok tamamlanabilir. Mevcut yetki, planlama sırasında ve aktarım blokları arasında yeniden denetlenir. İptal işlemi, sonucu bilindiğinde tamamlanmamış hazırlık (staging) dosyalarını kaldırır; halihazırda yayınlanmış dosyaları asla geri almaz. Belirsiz bir kesinleştirme, iptalden önce uzlaştırılmalıdır.

Sıradan **Dosyalar** (Files) modunda, mevcut hedef dosyaların üzerine asla yazılmaz ve mevcut dizinler ek kopyalanan girdileri alabilir. Kopyalama, işlemsel (transactional) bir ağaç anlık görüntüsü değil, dosya bazlı bir işlemdir: kaynak değişiklikleri ilgili dosyanın sürüm denetiminde başarısız olur ve daha önce tamamlanan dosyalar kalır. Bildirim oluşturulduktan sonra kaynak dizinin değişmesi, bildirimi canlı bir aynaya dönüştürmez.

| Sınır | Geçerli değer |
| --- | --- |
| Metin düzenleyici | 1 MiB UTF-8, 8 tarayıcı arabelleği |
| Dizin | 10.000 girdi; sayfa başına 200 |
| Kopyalama bildirimi | 200 seçili kaynak, 10.000 girdi, 32 yol bileşeni |
| Dosya / kopya yükü | 100 GiB |
| Eşzamanlı koordinatör işleri | 4 |
| Düğüm başına arşiv hazırlama / geri yükleme | 2 / 2 |
| Eşzamanlı düğüm istekleri / tamamlanmamış yazmalar | 32 / 32 |
| Saklanan işler | 100; temizliği onaylanmış tamamlanan/iptal edilen işler yer açar (bekleyen dizin-aktarım makbuzları çıkarma sırasında korunur) |
| Düğüm yükleme/çöp kutusu makbuzları | Her biri 1.000; tamamlanmamış yazmalar ve geri yüklenmemiş çöpler asla otomatik olarak zaman aşımına uğramaz |
| Taşınabilir tarayıcı indirmesi | 32 MiB; daha büyük dosyalar için CLI kullanın |

Koordinatör, son makbuzları yalnızca bir sonraki imlecini kalıcı hale getirdikten sonra onaylar; bu işlem, yayınlanmış dosyaları silmeden makbuz kapasitesini serbest bırakır. Tarayıcı ve CLI yüklemeleri, başarılı bir kesinleştirme aldıktan sonra onaylanır. Günlük (journal) dolduğunda, onaylanmamış tamamlanan/durdurulan makbuzlar 30 gün sonra geri kazanılabilir. Geri yüklenen çöp kutusu makbuzları dolduğunda geri kazanılabilir. Geri kazanılabilir kayıt olmadan sınıra ulaşılması açıkça hata verir; dosyalar sessizce temizlenmez. Geri yükleme, günlük onayı başarısız olmadan önce başarılı olmuş bir taşıma işlemini özgün dosya sistemi kimliğini kullanarak uzlaştırır; ilgisiz bir hedef ise çakışma olarak kalır. Çöp kutusu, geri yüklenene veya çalışma alanı dışında bir yönetici tarafından ele alınana kadar disk alanı tüketir. Kalıcı silme ve yapılandırılabilir disk kotaları henüz uygulanmamıştır. Çalışma alanını yedekleme sistemi olarak kullanmayın.

Tarayıcı yükleme/indirme ilerlemesi o sayfaya aittir; sayfadan ayrılmak veya sayfayı kapatmak bu işlemleri kesintiye uğratabilir ve çalışma alanının bağlantısını kesmek (erişim iptalinden sonra dahil), bekleyen promise'lerin takip çağrıları yapmaması için aktarım kabulünü eşzamanlı olarak kapatır. Çok öğeli çöp kutusu işlemi, bir girdi toplu işlem ortasında başarısız olursa kesin kısmi ilerlemeyi (`Moved to trash: X of Y confirmed... Z not attempted`) bildirir. Tarayıcı indirmeleri, katı EOF ve boyut sınırlarıyla boş (0 bayt) dosyalar için bile ilk parçayı okur ve doğrular. Düğümden düğüme aktarımlar daemon'a aittir. Bir tarayıcı yüklemesi yayın yanıtını kaybettikten sonra, yeniden denemeden önce görüntülenen makbuzunu inceleyin. Bir ağ hatasının hiçbir dosyanın yayınlanmadığı anlamına geldiğini varsaymayın.

## Bir dizini arşiv üzerinden kopyalama {#copy-a-directory-through-an-archive}

Tam olarak bir dizin seçin, diğer panelin hedefini belirleyin ve Kopyala'yı (Copy) açın.
Çıktı modu açıktır:

| Mod | Sonuç |
| --- | --- |
| **Files** | Sıradan özyinelemeli kopyalama; her dosya ayrı ayrı yayınlanır |
| **Archive** | Çıkartma yapılmadan hedefte yeni bir arşiv dosyası |
| **Pack & restore** | Aktarılıp doğrulanan bir kaynak arşiv, ardından yeni bir hedef klasöre geri yüklenir |

Biçim seçici, seçilen düğümlerde yapılan bir yetenek yoklamasının ardından görünür. Desteklenen
bağdaştırıcılar, gerekli kodekler yoklamadan geçtiğinde TAR, gzip/bzip2/xz/Zstandard TAR, ZIP ve 7-Zip'i kapsar. Arşiv kullanılabilirliği kaynakta denetlenir;
geri yükleme işleminde hedefteki çözücü de gereklidir. Geçerli hedef yoklaması çalışan bir yerel kodlayıcı/çözücü çifti gerektirir; yalnızca çözücü içeren kurulumlar ilan edilmez. 7-Zip şu anda yalnızca arşiv dosyaları üretir. Biçimler asla
dosya uzantılarından çıkarılmaz veya yalnızca bir çalıştırılabilir dosya mevcut olduğu için kullanılabilir olarak gösterilmez.
Seçilen arşiv dosya adı biçimin uzantısıyla bitmelidir; geri yüklenen bir klasör
düz, doğrulanmış bir ad kullanır. Yetenekler gözlem zamanlarını gösterir ve ulaşılamayan bir düğüm sonrasında
yeniden denenebilir; sıradan kopyalama kullanılabilir kalır.

Kaynak, sınırlı bir bildirimle özel bir anlık görüntü oluşturur, her dosyayı doğrular
ve kodlamadan önce ağacı yeniden denetler. Yalnızca normal dosyalar ve dizinler
kabul edilir: sembolik bağlantılar, aygıtlar, dışa aktarılan kökler veya korunan yapısal ağaçlar kabul edilmez. Sınırlar
10.000 girdi, 32 yol bileşeni ve kaynak ile kodlanmış baytların her biri için 100 GiB'dir. Kaynak anlık görüntü depolaması ve kodlanmış veriler, tamamlanana veya
iptal edilene kadar disk tüketir. Duraklatma, koordinatör çalışmasını kontrol noktalarında durdurur; bir düğümde halihazırda kabul edilmiş
anlık görüntü/geri yükleme işleri tamamlanabilir. Etkin yerel arşiv görevleri arka uç devrini (handoff) de engeller; kapatma işlemi günlüğü serbest bırakmadan önce bunları iptal eder ve boşaltır. İptal, temizlik ister ve
açık kurtarma için çözülmemiş bir yayını korur.

Arşiv dosyaları, düzenli atomik dosya yayınlama makbuzunu kullanır. Geri yüklenen dizinler,
münhasır bir hedef rezervasyonu ve kayıtlı dosya sistemi kimlikleri kullanır:
mevcut girdiler asla değiştirilmez ve doğrulanmış içerikleri yayınlanırken klasör görünür hale gelebilir. Bu atomik bir ağaç yeniden adlandırması **değildir**. `~/.omnitron/releases/<release>` içine (`OMNITRON_RELEASES_DIR` ayarlanmadığında) yapılan onaylanmış
mesh dizin yüklemeleri de özel fiziksel yayın makbuzları
(`files:release-ack:<uploadId>`) kaydeder; böylece denetleyici daha sonra boşta olan slave'lere
`OmnitronFileNode.confirmArchiveRetirement` aracılığıyla bildirimde bulunarak, onaylanmış sürüm yükseltmesinin ardından yerini yenisine bırakmış sürüm
arşivlerini güvenle geri kazanabilir. Kuyruk,
eksik yayını işaretler; Devam Et, yeni bir kopya başlatmak yerine aynı makbuzu uzlaştırır. Tüketiciler, bu klasörü kullanmadan önce **tamamlandı** (completed) durumunu beklemelidir. Arşiv yardımcı programları yalnızca bayt üretir; dosya sistemi yollarını seçmez veya
arşiv girdilerini herkese açık dizinlere çıkartmaz. Yolları, uzunlukları ve karma değerlerini kabul edilen bildirim belirler. Geri yüklenen dosyalar bildirimin temel izin bitlerini korur. Taşınabilir arşiv kodlaması, dosyalar için sahip okuma ve dizinler için sahip okuma/yazma/arama izinlerini sağlarken çalıştırılabilir/grup/diğer (world) bitlerini korur; sahiplik, ACL'ler ve genişletilmiş öznitelikler taşınmaz.

Kopyalama veya iptal işlemi tamamlanmış ancak kaynak anlık görüntü kaldırma veya hedef
makbuz temizliği onaylanamıyorsa, sonuç **temizlik bekliyor** (cleanup pending) durumuyla tamamlanmış/iptal edilmiş olarak kalır. **Temizliği yeniden dene** (Retry cleanup, CLI `files resume`) yalnızca bu temizliği yeniden dener. Aktarımı tekrarlamaz veya hedefin üzerine yazmaz. Bu tür işler, temizlik
onaylanana kadar saklanır.

## CLI {#cli}

`omnitron files` aynı servisi kullanır. Tüm komutlar genel `--json` modunu destekler. Yerel CLI, güvenilir yerel soket kimliğine sahiptir; tarayıcı hesabını devralmaz, bu nedenle aktarım/çöp kutusu sahipliği ayrıdır.

```bash
omnitron --json files roots --node local
omnitron --json files list srv --node local --root system
omnitron --json files stat srv/project/config.json --root system
omnitron --json files read srv/project/config.json --root system
omnitron --json files copy srv/project --root system \
  --to-node <registered-node-id> --to-root system --to-path srv/staging
omnitron --json files archive-formats --node <source-node> --to-node <destination-node>
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output archive --archive-name project.tar.gz
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output directory --archive-name restored-project
omnitron --json files transfers
omnitron --json files pause <transfer-id>
omnitron --json files resume <transfer-id>
omnitron --json files cancel <transfer-id>
```

`files list --after <name> --revision <version>` bir sonraki dizin sayfasını ister. `files save <path> --from <local-file> --version <version>` denetimli bir kaydetme gerçekleştirir; `--version new` mevcut dosyayı değiştirmeden oluşturur. Başarılı bir `omnitron --json files save` komutu, dosya üst verilerini yeni revizyonuyla birlikte döndürür. Bir sonraki denetimli düzenleme için bu revizyonu kullanın. `files rename <path> --to <root-relative-path> --version <version>` ve `files trash <path> --version <version>` açık bir gözlemlenen sürüm gerektirir; yeniden adlandırma hedefi aynı üst dizini korumalıdır. Kurtarma için `files trash-list --root <id>` ve `files restore <trash-id> --node <id>` kullanın. `files mkdir <path> --root <id>` bir dizin oluşturur.

`files upload <path> --from <local-file> --root <id>` doğrulanmış parçaları akış halinde yükler. `files download <path> --to <new-local-file> --root <id>` yerel olarak hazırlık (staging) yapar ve üzerine yazmayı reddeder. Belirsiz bir yüklemeden sonra `files upload-status <id>`, `files upload-finish <id>` ve `files upload-abort <id>` komutları, seçilen `--node` üzerindeki makbuzu inceler/uzlaştırır. Bitirme (finish) eksik veriyi yayınlayamaz; iptal (abort) ise çözülmemiş, kesinleştirilmekte olan bir makbuzu göz ardı edemez.

## Tiplenmiş API istemcileri {#typed-api-clients}

Aynı kimliği doğrulanmış servis, `@omnitron-dev/omnitron/dto/services` içindeki `IOmnitronFilesService` üzerinden kullanılabilir. `OmnitronFiles` proxy'sini mevcut kimliği doğrulanmış Netron bağlantınız üzerinden edinin; insan çağrıları, Console ile aynı canlı yönetici oturumunu gerektirir. Dahili mesh uç noktasını doğrudan çağırmayın.

```typescript
import type {
  IOmnitronFilesService,
  FileLocation,
  FileArchiveFormat,
  FileArchiveOptions,
  FileTransfer,
} from '@omnitron-dev/omnitron/dto/services';

async function copyFolder(
  files: IOmnitronFilesService,
  source: FileLocation,
  destination: FileLocation,
  format: FileArchiveFormat,
  name: string,
  output: FileArchiveOptions['output'],
): Promise<FileTransfer> {
  const entry = await files.stat(source);
  if (entry.kind !== 'directory') throw new Error('Select one directory');
  const capabilities = await files.archiveFormats({
    nodeId: source.nodeId, destinationNodeId: destination.nodeId,
  });
  if (!capabilities.formats.some(item => item.format === format && item.outputs.includes(output))) {
    throw new Error('The selected node pair does not support this format and output');
  }
  return files.copy({
    sources: [{ ...source, version: entry.version }],
    destination,
    archive: { format, name, output },
  });
}
```

Döndürülen iş bir tamamlanma makbuzu değil, bir kabul sonucudur. Duraklatmak, sürdürmek veya iptal etmek için `transfers` alanını okuyun ve `controlTransfer` kullanın. **completed** durumunu bekleyin ve `cleanupPending` alanını ayrıca inceleyin; `bytes === totalBytes` olması geri yüklemeyi veya yayınlamayı doğrulamaz. Yetenekler gözlemden sonra değişebileceğinden kabul ve yürütme aşamaları seçilen biçimi yeniden doğrular.

| Sözleşme | Anlam |
| --- | --- |
| `FileLocation` | Kayıtlı düğüm, dışa aktarılan kök ve köke göreli yol |
| `FileRoot`, `FileEntry` | Kök politikası ve gözlemlenen üst veri/sürüm; üst veri yetki vermez |
| `FileDocument` | Denetimli kaydetmeler için kullanılan sınırlandırılmış UTF-8 içeriği, BOM ve sürüm |
| `FileArchiveCapabilities` | Gözlemlenen düğüm biçimleri, desteklenen çıktı modları ve sınırlamalar |
| `FileTransfer` | Kalıcı aşama, ilerleme, yayınlama kanıtı, hatalar ve temizleme durumu |

`FILE_ARCHIVE_FORMATS` protokol biçimlerini listeler; bunların bir düğümde kurulu olduğunu iddia etmez. `fileNameError` ve `fileStructureError` yol gösterici kullanıcı arayüzü doğrulamasını destekler; düğüm ad, yapısal ve yetkilendirme denetimlerini bağımsız olarak uygular.

## Tasarım referansları ve genişletme noktaları {#design-references-and-extension-points}

Etkileşim modeli masaüstü, terminal ve tarayıcı ortamlarındaki temsili yöneticileri karşılaştırır; her dosya yöneticisinin envanterini çıkarma iddiası taşımaz.

| Referans | Uygulanan ilke |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) ve [transfer kuyruğu](https://winscp.net/eng/docs/ui_queue) | Bağımsız bölmeler, açık kaynak/hedef, arka plan ilerlemesi |
| [Total Commander](https://www.ghisler.com/featurel.htm) | İki panelli işlemler ve sunucudan sunucuya çalışma |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Verimli klavye gezinmesi ve tümleşik düzenleme |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Sekmeler, hızlı gezinme ve kademeli ayrıntı |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Kaynak/hedef netliği ve bağımsız görünümler |
| [File Browser](https://github.com/filebrowser/filebrowser) ve [Filestash](https://www.filestash.app/sftp-client.html) | Gezinme, aktarım ve düzenlemeyi birleştiren tarayıcı çalışma alanı |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Düzenleme sırasında görünür uzak kimlik |

Prism; bağımsız kapatma denetimli sekmeleri, tablo görünüm alanlarını, onay iletişim kutularını, temayı ve uygulama düzenini sağlar. MUI; tabloları, menüleri, içerik haritası yollarını (breadcrumbs), duyarlı iletişim kutularını ve erişilebilir denetimleri sağlar. CodeMirror, ikinci bir zengin metin düzenleyici yerine geç yüklenen kod düzenleme motorunu sağlar. Çalışma alanını eklemek için hiçbir paylaşılan Titan/Prism paketi yeniden derlenmez.

Gelecekteki çalışmalar v1 sözleşmesinden kasıtlı olarak ayrılmıştır: doğrudan kimliği doğrulanmış ikili aktarım, kalıcı tarayıcı yükleme mutabakatı, dizin karşılaştırma/eşitleme, özyinelemeli dizinlenmiş arama, yapılandırılabilir çöp saklama/kotaları, daha zengin önizleme kodekleri ve isteğe bağlı kök başına devredilmiş ajan yetkileri. Ajan erişimi, bir sağlayıcı SDK'sına teslim edilen bir yönetici belirteci değil, insan yetkisinin açık bir daraltması olmalıdır. Bkz. [ajan mimarisi](./agents.md) ve [erişim](./access.md).

Etkin arşiv anlık görüntüleri ve geri yükleme görevleri sonuçlanana kadar arka uç devrini engeller. Daemon kapatma işlemi, özel hazırlama deposunu kapatmadan önce bunların alt süreçlerini iptal eder ve boşaltır.
