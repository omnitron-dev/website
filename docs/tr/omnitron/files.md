---
id: "tr/omnitron/files"
slug: "/tr/docs/omnitron/files"
title: "Dosya çalışma alanı"
description: "Aynı denetlenen Console ve CLI sözleşmesi üzerinden Omnitron düğümleri arasında dosyalarda gezinin, dosyaları düzenleyin ve aktarın."
locale: "tr"
canonicalId: "omnitron/files"
canonicalSha256: "6c07a0cf0c1b5f45"
---

# Dosya çalışma alanı {#file-workspace}

Console'da **Files** bölümünü açın. **A** ve **B** panellerinin ikisi de yerel daemon üzerinde açılır. Her panel yerel ve uzak konumlar için sekmeler barındırabilir. Files'ı açmak uzak bir dosya sistemine bağlanmaz. Bir düğümün uyumlu bir Omnitron daemon'u çalıştırması gerekir. Bir düğüm yükseltmesi veya politika değişikliğinden sonra, kullanılabilir köklerini ve dizin listesini yeniden yüklemek için panelin **Refresh** düğmesini kullanın. Bağlantı ve izin hataları başarılı bir yeniden denemeye kadar görünür kalır; erişilemeyen bir düğüm boş bir dosya sistemi olarak ele alınmaz. Dosya işlemleri kimliği doğrulanmış Netron mesh yapısını kullanır; SFTP sunucusu veya tarayıcıda tutulan SSH kimlik bilgisi gerekmez.

**Yerel, daemon ana bilgisayarını ifade eder.** Upload ve Download, tarayıcınızı çalıştıran bilgisayara karşılık gelir. Bir proje seçmek dosya sistemi yetkisini kısıtlamaz: burası bir yönetici çalışma alanıdır.

## Bir konumla başlayın {#start-with-a-location}

1. Yerel olarak çalışmak için her iki panelde de doğrudan gezinin. Başka bir konum açmak için o panelde **+** düğmesine basın ve bir düğüm seçin. Aynı düğümdeki iki dizini karşılaştırmak için o düğümü tekrar seçin. Escape, bir sekme açmadan veya uzak dosya sistemini okumadan işlemi iptal eder.
2. Tek bir dosya alanı dışa aktaran bir düğüm bunu doğrudan açar. Varsayılan **Filesystem**, daemon ana bilgisayarındaki işletim sistemi izinleri dahilinde `/` konumudur. Bir düğüm birden fazla alan dışa aktarıyorsa birini seçin; salt okunur alanlar işaretlenmiştir. Sekme kendi düğüm, alan ve dizin geçmişini korur. Düğümü veya alanı değiştirmek için başka bir sekme açın. Bir alana erişim iptal edilirse sekme bunu bildirir ve farklı bir alana geçmez.
3. Bir dizini adıyla, Enter veya Sağ ok tuşuyla açın. Kök olmayan her listeleme **..** öğesini içerir; bunun üzerindeyken Enter veya Sol ok tuşu üst dizine döner. Üst dizin satırı boş veya filtrelenmiş dizinlerde de kullanılabilir kalır ve hiçbir zaman seçim ya da değişiklik hedefi değildir. Gezinmek için yol kırıntılarını (breadcrumbs), Back/Forward, Parent veya yol düzenleyiciyi kullanın. Her panel bağımsız olarak gezilebilen sekiz sekmeyi destekler.
4. Öğeleri onay kutuları veya Space tuşuyla seçin; Shift+tıklama bir aralık seçer. Kompakt gezinme araç çubuğu kopyalama yönünü **A → B** veya **B → A** olarak görünür tutar ve New folder, Upload ile panel odağı için adlandırılmış simge eylemleri sunar. Copy, bir daemon işi başlatmadan önce tam kaynağı ve hedefi gözden geçirir.
5. Aşama, dosya/bayt ilerlemesi, geçerli yol, hatalar ve Pause/Resume/Cancel için **Transfers** bölümünü açın. Seçili bir dizin için kopyalama iletişim kutusu ayrıca Archive ve Pack & restore seçeneklerini de sunar. Kuyruk; kaynak anlık görüntüsü, kodlama, kodlanmış bayt aktarımı, geri yükleme ve yayınlama aşamalarını birbirinden ayırır; yalnızca baytların aktarılmış olması hedefin hazır olduğu anlamına gelmez.

Dar pencerelerde A/B anahtarı, diğer paneli atmadan tek seferde bir panel gösterir. Daha geniş pencerelerde genişlikleri ayarlamak için ayırıcıyı sürükleyin veya odağı ayırıcıya getirip Sol/Sağ ok tuşlarına basın. Listeler panel içinde kaydırılır. Dizin sayfaları en fazla 200 öğe içerir; **Load next 200 entries** geçerli listeyi genişletir. Filtreleme ve sıralama yüklenmiş öğelere uygulanır; dizinler önce sıralanır. Gizli öğeler panel menüsünden kullanılabilir.

| Odak bir panel içindeyken kısayol | Eylem |
| --- | --- |
| Tab / Shift+Tab | Klavye veya işaretçiyle girdikten sonra dosya panelleri arasında geçiş yapın |
| Escape | Liste ile panel araçları arasında geçiş yapın; araçlarda Tab normal denetimleri izler |
| F6 / Shift+F6 | Sonraki/önceki Console bölgesi için panelden çıkın |
| Enter / Space | Odaklanılan öğeyi açın / seçin |
| Left / Right | Üst dizin / odaklanılan dizini açın |
| Up / Down | Satır odağını taşıyın |
| Alt+Left / Alt+Right / Alt+Up | Geri / ileri / üst dizin |
| Ctrl/Command+L | Köke göreli yolu düzenleyin |
| F2 / F4 / F5 | Yeniden adlandırın / düzenleyin / diğer panele kopyalamayı gözden geçirin |
| Delete | Seçili öğeleri çöp kutusuna taşımayı gözden geçirin |

Kenar çubuğundan klavyeyle giriş, işaretçiyle girişle aynı liste odak hedefine ulaşır. Bir alana veya seçiciye tıklamak yerel giriş davranışını korur; iletişim kutuları ve düzenleyici kendi tuşlarını yönetir. Etkin imleç, seçili dosyalardan bağımsız olarak yalnızca ait olduğu panelde gösterilir. Gezinme tuşlarını basılı tutmak satır hareketini yineler.

Panel menüleri ayrıca New file, New folder, Upload, Download ve Restore from trash seçeneklerini sağlar. Sembolik bağlantılar görüntülenir ancak izlenmez; gerçek hedef yola gidin. Özel dosyalar, soketler ve aygıtlar normal içerik olarak açılmaz.

## Başka bir yazanın değişikliğini kaybetmeden düzenleyin {#edit-without-losing-another-writers-change}

Düzenleyici isteğe bağlı olarak yüklenir ve 1 MiB'a kadar UTF-8 dosyaları, sekiz arabelleği, bul/değiştir, geri alma, satır numaralarını ve JSON/JavaScript/TypeScript sözdizimi vurgulamayı destekler. Ctrl/Command+S değiştirilmiş yazılabilir bir arabelleği kaydeder. Tema, satır kaydırma, dil etiketi ve salt okunur değişiklikleri CodeMirror örneğini, imleci ve geri alma geçmişini korur. Düzenleyici etkin belgeye odaklanır, satır/sütun ve seçim uzunluğunu gösterir ve uzun satırlar için bir Wrap denetimi sunar. F6 iletişim kutusu içindeki sekmeler, araçlar ve belge arasında döngü yapar; Escape arabellekleri atmadan düzenleyiciyi küçültebilir. Düzenleyici küçültüldüğünde veya başka bir Console bölümüne geçtiğinizde arabellekler bellekte kalır; sayfa kapatılırken kaydedilmemiş arabellekler hakkında uyarı verilir. Oturum kapatıldığında temizlenirler ve tarayıcı depolamasında saklanmazlar.

Kaydetme işlemi, okuma tarafından döndürülen sürümü gerektirir. Eski (bayat) bir sürüm reddedilir ve arabellek bozulmadan bırakılır. **Save copy**, üzerine yazmadan farklı bir dosya adı oluşturur. **Reload**, geçerli arabelleği değiştirmeden önce onay gerektirir. Değişiklik yapılmış (kirli) bir arabelleği kapatmak onay gerektirir. Çalışma alanı içinde bir dosyanın veya üst dizininin yeniden adlandırılması, kaydedilmemiş metni kaybetmeden açık arabellek konumlarını günceller; zaten eski olan bir sürüm eski kalmaya devam eder. UTF-8 BOM ve tek tip LF/CRLF/CR satır sonları korunur. Karışık satır sonları salt okunur olarak önizlenir. İkili veriler ve daha büyük dosyalar bunun yerine aktarım/indirme işlemlerini kullanır.

Hazırlanan (staged) normal bir dosya, atomik yayınlamadan önce senkronize edilir. Mevcut metin dosyaları sahip/grup bilgilerini ve temel izin bitlerini korur. ACL'ler, genişletilmiş öznitelikler, seyrek (sparse) yerleşim ve sabit bağlantı (hard-link) ilişkileri metin değiştirme veya kopyalama ile korunmaz. Sürüm kontrolleri Omnitron yazma işlemlerini sıralar; bunlar ilgisiz işlemlere karşı işletim sistemi düzeyinde bir compare-and-swap değildir. Bir dosyayı başka bir ayrıcalıklı program üzerinden eşzamanlı olarak düzenlemekten kaçının.

## Düğüm başına erişimi yapılandırın {#configure-access-per-node}

Varsayılan `/` dışa aktarımı daemon'u root yetkisine yükseltmez. Okunamayan dizinler ve dosyalar izin hataları döndürür. Her düğümü `~/.omnitron/config.json` içinde bağımsız olarak yapılandırın, normal kontrollü dağıtımınız (rollout) aracılığıyla yeniden başlatın ve **Files → Node → Root** bölümünü inceleyin. `files` alanını mevcut JSON nesnesiyle birleştirin; rol, kimlik doğrulama ve aktarım ayarlarını koruyun. Bu bir daemon yapılandırmasıdır; bir projenin `omnitron.config.ts` dosyasındaki bir `daemon` bloğu değildir.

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
| `files.roots: [...]` | Varsayılanı en fazla 32 kök ile açık dışa aktarımlarla değiştirin |
| Bir kök üzerinde `readOnly: true` | Düzenleme, yükleme, kopyalama hedefi, yeniden adlandırma, çöp kutusu ve geri yüklemeyi reddedin |
| `files.roots: []` veya `files.enabled: false` | Hiçbir dizini dışa aktarmayın |

Kök kimlikleri (ID'leri) kararlı API tanımlayıcılarıdır; etiketler sunum amaçlıdır. Yollar mutlak olmalıdır. Köke göreli istek yolları dizin geçişini (traversal), ayrılmış hazırlama adlarını, denetim karakterlerini ve sembolik bağlantı bileşenlerini reddeder. Kökler, daemon yaşam süresi boyunca kurallı (canonical) yollarına ve dosya sistemi kimliklerine sabitlenir. Sabitlenmiş bir dizini değiştirmek yapılandırma incelemesi ve yeniden başlatma gerektirir. Bu kontroller API istemcilerini kısıtlar; dizin değiştirmeyle yarışan ayrıcalıklı bir yerel işleme karşı bir işletim sistemi sanal alanı (sandbox) oluşturmazlar. Düşmanca yerel iş yükleri için işletim sistemi kimliklerini/bağlama (mount) yalıtımını kullanın.

Yapısal güvenlik, Console'dan bağımsız olarak her düğümde uygulanır. Dışa aktarılan
kök ve sabit kritik ana bilgisayar dizinleri (`/etc`, `/usr`, `/var`, macOS
`/System` ve `/Users` ile bunların yapısal takma adları/alt dizinleri dahil) yeniden
adlandırılamaz veya çöp kutusuna taşınamaz. Uygulamaya özgü öğeler için köke göreli
yollar kullanarak bir köke `protectedPaths` ekleyin. Korumalı bir öğe ve üst öğeleri
taşınamaz; sıradan alt öğeler mevcut kök izinlerine göre göz atılabilir, düzenlenebilir
ve yeniden adlandırılabilir kalır. Bu yapısal bir korumadır; kapsamlı bir dosya sistemi
yazma kilidi veya işletim sistemi sanal alanı (sandbox) değildir. Özel yollar sabit
güvenlik önlemlerine eklenir.

Yeniden adlandırma, aynı üst dizin içinde tek bir adı değiştirir. Hem UI hem de düğüm;
boş/ayrılmış adları, eğik çizgileri, denetim karakterlerini ve 255 UTF-8 baytını aşan
adları reddeder. Form gönderilmeden önce doğrulama yapar; doğrudan API/CLI istekleri de
aynı düğüm kontrollerini alır. Köklerle birlikte döndürülen `protectedPaths`, yetkilendirme
değil bilgilendirici bir UI projeksiyonudur. Eski düğümlerin yeni politikayı uygulaması
için arka uç güncellemesi gerekir.

Geçici yazmalar ve kurtarılabilir çöp kutusu, hedef dosya sisteminde öğenin üst dizinindeki özel bir `.omnitron-files` dizininde bulunur. Dizin daemon kullanıcısına ait olmalı ve 0700 moduna sahip olmalıdır. Listelemelerden gizlenir ve API üzerinden adreslenemez. Bu, `/` konumunda yazma izni gerektirmeden bir `/` dışa aktarımına izin verir ve dosya sistemleri arası atomik yeniden adlandırma sorunlarını önler.

## Aktarım protokolü ve kurtarma {#transfer-protocol-and-recovery}

`OmnitronFiles`, Console ve CLI tarafından paylaşılan kullanıcıya dönük servistir. Her genel metot `admin` gerektirir; hassas çağrılar, önbelleğe alınmış aktarım yetkilendirmesinden bağımsız olarak mevcut kullanıcı oturumunu yeniden doğrular. İçerik okumaları ve yazma niyetleri denetim kaydına alınır. Zorunlu niyet kalıcılığı fail-closed çalışır. Dosya içerikleri ve parça yükleri denetim ayrıntılarına yazılmaz.

`OmnitronFileNode`, kimliği doğrulanmış ağ (mesh) uç noktasıdır. `mesh:` öznesine sahip imzalı bir `service_role` kimliği gerektirir ve yalnızca tiplenmiş v1 dosya isteği birleşimini kabul eder; keyfi RPC adlarını veya kabuk komutlarını asla kabul etmez. Kontrol düzlemi eşi, aktör kimliğini ad alanına ayırır; yükleme makbuzları ve çöp kutusu bu aktöre aittir. Master, kayıtlı düğüm kimliklerini mevcut `SlaveConnector` üzerinden çözümler. Kullanıcı tarayıcı kimlik bilgileri bu dahili uç noktayı çağıramaz. Filo TCP aktarımı, doğrulanmış eş kimliğini servis korumaları ve denetim tarafından kullanılan aynı çağrı bağlamına taşır; eksik kimlik fail-closed olarak reddedilir.

Yükleme kabulü, çağıran tarafından üretilen bir eşgüçlülük (idempotency) anahtarına sahiptir ve kaybolan bir yanıtın başka bir oturum ayırmaması için uzak başlatma isteğinden önce kalıcı olarak kaydedilir. Kopyalama işlemi önce sınırlandırılmış bir bildirim (manifest) oluşturur, ardından her seferinde doğrulanmış bir blok aktarır. Alıcı düğüm, kalıcı onayını ilerletmeden önce baytları senkronize eder. Yinelenen çerçeveler yalnızca daha önce onaylanmış içerikleriyle eşleştiğinde kabul edilir. Her bloğu SHA-256 korur; kesinleştirme (commit) işlemi tam hedef özetini kaydeder. Normal dosya yayını, özel hazırlık (staging) alanından üzerine yazmayan bir bağlantı kullanır; böylece kısmi dosyalar nihai adları altında görünür olmaz. Kaybolan bir kesinleştirme yanıtı, körü körüne yeni bir kopya olarak tekrarlanmaz; kayıtlı hedef inode ve makbuzla mutabakatı sağlanır.

Normal dosya aktarımları, mevcut Netron RPC (`capacity = 1`) üzerinden seri 256 KiB base64 çerçeveleri kullanır; yaklaşık üçte bir kodlama ek yüküyle sınırlandırılmış bellek ve açık geri basınç (backpressure) sağlar. Kabul edilmiş yerel değişmez arşiv aktarımları, 2 MiB'a kadar base64 çerçevelerini (sıralı kalıcı tamamlama ile `min(6, floor(4 MiB / limit))` adede kadar eşzamanlı yürütülen RPC hattı üzerinden) ve alıcı tarafında 8 MiB'a kadar yalnızca özet tabanlı TAR üyesi yeniden kullanımını (`reuseArchiveChunk`) müzakere eder. Düğümler arası baytlar şu anda tarayıcıdan değil, koordine eden daemon üzerinden geçer. Doğrudan eşler arası ikili akışlar mevcut garantiler değil, gelecekteki protokol optimizasyonları olarak kalmaktadır.

Koordinatör, bildirimleri ve ilerlemeyi mevcut daemon durum deposunda kalıcı hale getirir. Yeniden başlatılan işler **kesintiye uğramış** durumuna geçer ve açıkça Devam Et işlemi gerektirir. Yeni işler özgün isteklerini kalıcı olarak saklar; böylece açık Devam Et komutu kesintiye uğrayan planlamayı yeniden deneyebilir. Bu isteğe sahip olmayan eski işler yeni bir kopyalama gerektirir. Önceden kaydedilmiş bir arşiv planı, değişen kaynak dosyaları sessizce yeniden yakalamak yerine her zaman kabul edilmiş değişmez anlık görüntüsünü yeniden kullanır. Duraklatma bir sonraki kontrol noktasında devreye girer; o anda aktarılmakta olan blok tamamlanabilir. Mevcut yetki, planlama sırasında ve aktarım blokları arasında yeniden denetlenir. İptal işlemi, sonucu bilindiğinde tamamlanmamış hazırlık alanını kaldırır; önceden yayınlanmış dosyaları asla geri almaz. Belirsiz bir kesinleştirme, iptalden önce mutabakatla çözümlenmelidir.

Normal **Dosyalar** modunda, mevcut hedef dosyaların üzerine asla yazılmaz ve mevcut dizinler kopyalanan ek girdileri alabilir. Kopyalama, işlemsel bir ağaç anlık görüntüsü değil, dosya bazlı bir işlemdir: kaynak değişiklikleri ilgili dosyanın sürüm denetimini başarısız kılar ve daha önce tamamlanan dosyalar korunur. Bildirim oluşturulduktan sonra kaynak dizinin değişmesi, bildirimi canlı bir aynaya dönüştürmez.

| Sınır | Güncel değer |
| --- | --- |
| Metin düzenleyici | 1 MiB UTF-8, 8 tarayıcı arabelleği |
| Dizin | 10.000 girdi; sayfa başına 200 |
| Kopyalama bildirimi | 200 seçili kaynak, 10.000 girdi, 32 yol bileşeni |
| Dosya / kopyalama yükü | 100 GiB |
| Eşzamanlı koordinatör işi | 4 |
| Düğüm başına arşiv hazırlama / geri yükleme | 2 / 2 |
| Eşzamanlı düğüm isteği / tamamlanmamış yazma | 32 / 32 |
| Saklanan iş | 100; temizliği onaylanmış tamamlanan/iptal edilen işler yer açar |
| Düğüm yükleme/çöp kutusu makbuzu | Her biri 1.000; tamamlanmamış yazmalar ve geri yüklenmemiş çöp öğeleri otomatik olarak zaman aşımına uğramaz |
| Taşınabilir tarayıcı indirmesi | 32 MiB; daha büyük dosyalar için CLI kullanın |

Koordinatör, son makbuzları yalnızca bir sonraki imlecini kalıcı hale getirdikten sonra onaylar; bu, yayınlanmış dosyaları silmeden makbuz kapasitesini serbest bırakır. Tarayıcı ve CLI yüklemeleri, başarılı bir kesinleştirme aldıktan sonra onaylanır. Onaylanmamış tamamlanan/iptal edilen makbuzlar, günlük dolduğunda 30 gün sonra geri kazanılabilir. Geri yüklenmiş çöp kutusu makbuzları da dolduğunda geri kazanılabilir. Geri kazanılabilir kayıt olmadan sınıra ulaşılması açıkça hata verir; dosyalar sessizce kalıcı olarak silinmez. Geri yükleme, günlük onayı başarısız olmadan önce tamamlanmış bir taşıma işlemini özgün dosya sistemi kimliğini kullanarak mutabakatla çözümler; ilgisiz bir hedef ise çakışma olarak kalır. Çöp kutusu, geri yüklenene veya çalışma alanı dışında bir yönetici tarafından işlenene kadar disk alanı tüketir. Kalıcı silme ve yapılandırılabilir disk kotaları henüz uygulanmamıştır. Çalışma alanını yedekleme sistemi olarak kullanmayın.

Tarayıcı yükleme/indirme ilerlemesi ilgili sayfaya aittir; sayfadan ayrılmak veya sayfayı kapatmak bu işlemleri kesintiye uğratabilir ve çalışma alanının bağlantısını kesmek (erişim iptalinden sonraki durumlar dahil) aktarım kabulünü eşzamanlı olarak kapatır; böylece bekleyen promise'ler takip çağrıları başlatmaz. Çoklu öğe çöp kutusuna taşıma işlemi, toplu işlem ortasında bir girdi başarısız olursa kesin kısmi ilerlemeyi (`Moved to trash: X of Y confirmed... Z not attempted`) bildirir. Tarayıcı indirmeleri, katı EOF ve boyut sınırlarıyla boş (0 bayt) dosyalar için bile ilk parçayı okur ve doğrular. Düğümden düğüme aktarımlar daemon sahipliğindedir. Bir tarayıcı yüklemesi yayın yanıtını kaybettikten sonra yeniden denemeden önce görüntülenen makbuzunu inceleyin. Ağ hatasının hiçbir dosyanın yayınlanmadığı anlamına geldiğini varsaymayın.

## Bir dizini arşiv üzerinden kopyalama {#copy-a-directory-through-an-archive}

Tam olarak bir dizin seçin, diğer panelin hedefini belirleyin ve Kopyala'yı açın.
Çıktı modu açıktır:

| Mod | Sonuç |
| --- | --- |
| **Dosyalar** | Normal özyinelemeli kopyalama; her dosya ayrı ayrı yayınlanır |
| **Arşiv** | Hedefte, dışa çıkarılmadan yeni bir arşiv dosyası oluşturulur |
| **Paketle ve geri yükle** | Kaynak arşivi aktarılır ve doğrulanır, ardından yeni bir hedef klasöre geri yüklenir |

Biçim seçici, seçilen düğümlerde yapılan bir yetenek yoklamasından sonra görünür. Desteklenen
bağdaştırıcılar, gerekli kodekler yoklamayı geçtiğinde TAR, gzip/bzip2/xz/Zstandard TAR, ZIP ve 7-Zip biçimlerini kapsar. Arşiv kullanılabilirliği kaynakta denetlenir;
geri yükleme için hedefteki çözücü de gerekir. Mevcut hedef yoklaması çalışan bir yerel kodlayıcı/çözücü çifti gerektirir; yalnızca çözücü içeren kurulumlar duyurulmaz. 7-Zip şu anda yalnızca arşiv dosyaları üretir. Biçimler hiçbir zaman
dosya uzantılarından çıkarılmaz veya yalnızca bir çalıştırılabilir dosya mevcut olduğu için kullanılabilir olarak gösterilmez.
Seçilen arşiv dosya adı biçimin uzantısıyla bitmelidir; geri yüklenen klasör
düz ve doğrulanmış bir ad kullanır. Yetenekler gözlem zamanlarını gösterir ve erişilemeyen bir düğümden sonra
yeniden denenebilir; normal kopyalama kullanılabilir kalır.

Kaynak, sınırlandırılmış bir bildirimle özel bir anlık görüntü oluşturur, her dosyayı doğrular
ve kodlamadan önce ağacı yeniden denetler. Yalnızca normal dosyalar ve dizinler
kabul edilir: sembolik bağlantılar, aygıtlar, dışa aktarılan kökler veya korunan yapısal ağaçlar kabul edilmez. Sınırlar;
10.000 girdi, 32 yol bileşeni ve kaynak ile kodlanmış baytların her biri için
100 GiB'dır. Kaynak anlık görüntü depolaması ve kodlanmış veriler, tamamlanana veya
iptal edilene kadar disk alanı tüketir. Duraklatma, koordinatör çalışmasını kontrol noktalarında durdurur; bir düğümde önceden kabul edilmiş
anlık görüntü/geri yükleme işleri tamamlanabilir. Etkin yerel arşiv görevleri de arka uç devrini engeller; kapatma işlemi günlüklerini serbest bırakmadan önce bunları iptal eder ve boşaltır. İptal, temizlik talep eder ve
çözümlenmemiş bir yayını açık kurtarma için korur.

Arşiv dosyaları normal atomik dosya yayınlama makbuzunu kullanır. Geri yüklenen dizinler
özel bir hedef rezervasyonu ve kayıtlı dosya sistemi kimliklerini kullanır:
mevcut girdiler hiçbir zaman değiştirilmez ve doğrulanmış içerikleri yayınlanırken klasör görünür hale gelebilir. Bu, atomik bir ağaç yeniden adlandırması **değildir**. Kuyruk
tamamlanmamış yayını işaretler; Devam Et, başka bir kopya başlatmak yerine aynı makbuzla mutabakat sağlar. Tüketiciler bu klasörü kullanmadan önce **tamamlandı** durumunu beklemelidir. Arşiv yardımcı programları yalnızca bayt üretir; dosya sistemi yollarını seçmez veya arşiv girdilerini genel dizinlere çıkarmaz. Yolları, uzunlukları ve özetleri kabul edilen bildirim belirler. Geri yüklenen dosyalar bildirimin temel izin bitlerini korur. Taşınabilir arşiv kodlaması; dosyalar için sahip okuma, dizinler için sahip okuma/yazma/arama izinlerini sağlarken çalıştırılabilir/grup/diğer bitlerini korur; sahiplik, ACL'ler ve genişletilmiş öznitelikler taşınmaz.

Kopyalama veya iptal tamamlanmış ancak kaynak anlık görüntünün kaldırılması ya da hedef
makbuz temizliği onaylanamıyorsa, sonuç **temizleme bekleniyor** durumuyla tamamlandı/iptal edildi olarak
kalır. **Temizlemeyi yeniden dene** (CLI `files resume`) yalnızca bu temizliği yeniden dener. Aktarımı tekrarlamaz
veya hedefin üzerine yazmaz. Bu tür işler temizlik
onaylanana kadar saklanır.

## CLI {#cli}

`omnitron files` aynı servisi kullanır. Tüm komutlar genel `--json` modunu destekler. Yerel CLI güvenilir yerel soket kimliğine sahiptir; tarayıcı hesabını devralmaz, bu nedenle aktarım/çöp kutusu sahipliği ayrıdır.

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

`files list --after <name> --revision <version>` bir sonraki dizin sayfasını ister. `files save <path> --from <local-file> --version <version>` denetimli bir kaydetme gerçekleştirir; `--version new` mevcut olanı değiştirmeden oluşturur. Başarılı bir `omnitron --json files save` çağrısı, yeni revizyonuyla birlikte dosya üstverisini döndürür. Bir sonraki denetimli düzenleme için bu revizyonu kullanın. `files rename <path> --to <root-relative-path> --version <version>` ve `files trash <path> --version <version>` açık bir gözlemlenen sürüm gerektirir; yeniden adlandırma hedefi aynı üst dizini korumalıdır. Kurtarma için `files trash-list --root <id>` ve `files restore <trash-id> --node <id>` komutlarını kullanın. `files mkdir <path> --root <id>` bir dizin oluşturur.

`files upload <path> --from <local-file> --root <id>` doğrulanmış parçaları akış halinde yükler. `files download <path> --to <new-local-file> --root <id>` yerel olarak hazırlar ve üzerine yazmayı reddeder. Belirsiz bir yüklemeden sonra `files upload-status <id>`, `files upload-finish <id>` ve `files upload-abort <id>` seçilen `--node` üzerindeki makbuzunu inceler/mutabakatını sağlar. Bitirme komutu eksik veriyi yayınlayamaz; iptal komutu ise kesinleştirme aşamasındaki çözümlenmemiş bir makbuzu göz ardı edemez.

## Tiplenmiş API istemcileri {#typed-api-clients}

Kimliği doğrulanmış aynı servis, `@omnitron-dev/omnitron/dto/services` içindeki
`IOmnitronFilesService` üzerinden kullanılabilir. `OmnitronFiles` vekilini kimliği doğrulanmış
mevcut Netron bağlantınız üzerinden edinin; kullanıcı çağrıları Console ile aynı canlı admin
oturumunu gerektirir. Dahili ağ (mesh) uç noktasını doğrudan çağırmayın.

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

Döndürülen iş, bir tamamlanma makbuzu değil, kabul sonucudur. Duraklatmak, devam ettirmek veya
iptal etmek için `transfers` değerini okuyun ve `controlTransfer` metodunu kullanın. **Tamamlandı** durumunu bekleyin ve
`cleanupPending` alanını ayrıca inceleyin; `bytes === totalBytes` eşitliği geri yüklemeyi veya yayınlamayı doğrulamaz. Yetenekler gözlemden sonra değişebilir; bu nedenle kabul
ve yürütme aşamaları seçilen biçimi yeniden doğrular.

| Sözleşme | Anlamı |
| --- | --- |
| `FileLocation` | Kayıtlı düğüm, dışa aktarılan kök ve köke göreli yol |
| `FileRoot`, `FileEntry` | Kök politikası ve gözlemlenen üstveri/sürüm; üstveri yetki vermez |
| `FileDocument` | Denetimli kaydetmeler için kullanılan sınırlandırılmış UTF-8 içeriği, BOM ve sürüm |
| `FileArchiveCapabilities` | Gözlemlenen düğüm biçimleri, desteklenen çıktı modları ve kısıtlamalar |
| `FileTransfer` | Kalıcı aşama, ilerleme, yayın kanıtı, hatalar ve temizlik durumu |

`FILE_ARCHIVE_FORMATS` protokol biçimlerini listeler; bunların bir düğümde kurulu olduğunu iddia
etmez. `fileNameError` ve `fileStructureError` tavsiye niteliğindeki kullanıcı arayüzü doğrulamasını destekler;
düğüm ad, yapısal ve yetkilendirme denetimlerini bağımsız olarak uygular.

## Tasarım referansları ve genişletme noktaları {#design-references-and-extension-points}

Etkileşim modeli masaüstü, terminal ve tarayıcı ortamlarındaki temsili yöneticileri karşılaştırır; her dosya yöneticisinin envanterini çıkarma iddiası taşımaz.

| Referans | Uygulanan ilke |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) ve [aktarım kuyruğu](https://winscp.net/eng/docs/ui_queue) | Bağımsız paneller, açık kaynak/hedef, arka plan ilerlemesi |
| [Total Commander](https://www.ghisler.com/featurel.htm) | İki panelli işlemler ve sunucudan sunucuya çalışma |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Verimli klavye gezintisi ve tümleşik düzenleme |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Sekmeler, hızlı gezinti ve aşamalı ayrıntı |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Kaynak/hedef netliği ve bağımsız görünümler |
| [File Browser](https://github.com/filebrowser/filebrowser) ve [Filestash](https://www.filestash.app/sftp-client.html) | Gezinti, aktarım ve düzenlemeyi birleştiren tarayıcı çalışma alanı |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Düzenleme sırasında görünür uzak kimlik |

Prism; ayrı kapatma kontrollerine sahip sekmeleri, tablo görüntü alanlarını, onay iletişim kutularını, temayı ve uygulama düzenini sağlar. MUI; tabloları, menüleri, gezinti izlerini (breadcrumb), duyarlı iletişim kutularını ve erişilebilir kontrolleri sağlar. CodeMirror, ikinci bir zengin metin düzenleyici yerine tembel yüklenen kod düzenleme motorunu sağlar. Çalışma alanını eklemek için hiçbir paylaşılan Titan/Prism paketi yeniden derlenmez.

Gelecek çalışmalar v1 sözleşmesinden bilinçli olarak ayrılmıştır: doğrudan kimlik doğrulamalı ikili aktarım, kalıcı tarayıcı yükleme mutabakatı, dizin karşılaştırma/eşitleme, özyinelemeli dizinlenmiş arama, yapılandırılabilir çöp kutusu saklama süresi/kotaları, daha zengin önizleme kodekleri ve kök bazında isteğe bağlı devredilmiş ajan yetkileri. Ajan erişimi, bir sağlayıcı SDK'sına teslim edilen bir yönetici belirteci değil, insan yetkisinin açık bir daraltması olmalıdır. Bkz. [ajan mimarisi](./agents.md) ve [erişim](./access.md).

Etkin arşiv anlık görüntüleri ve geri yükleme görevleri sonuçlanana kadar arka uç devrini engeller. Daemon kapatılırken özel hazırlık (staging) deposunu kapatmadan önce bunların alt süreçlerini iptal eder ve boşaltır.
