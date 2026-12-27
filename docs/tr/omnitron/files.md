---
id: "tr/omnitron/files"
slug: "/tr/docs/omnitron/files"
title: "Dosya çalışma alanı"
description: "Aynı denetlenmiş Console ve CLI sözleşmesi üzerinden Omnitron düğümlerinde dosyalara göz atın, dosyaları düzenleyin ve aktarın."
locale: "tr"
canonicalId: "omnitron/files"
canonicalSha256: "360aee628c3d4629"
---

# Dosya çalışma alanı {#file-workspace}

Console'da **Files** bölümünü açın. **A** ve **B** panellerinin ikisi de yerel daemon üzerinde açılır. Her panel hem yerel hem de uzak konumlar için sekmeler barındırabilir. Files'ı açmak uzak bir dosya sistemine bağlanmaz. Bir düğümün uyumlu bir Omnitron daemon çalıştırması gerekir. Bir düğüm yükseltmesi veya ilke değişikliğinden sonra, kullanılabilir köklerini ve dizin listesini yeniden yüklemek için panelin **Refresh** düğmesini kullanın. Bağlantı ve izin hataları başarılı bir yeniden denemeye kadar görünür kalır; erişilemeyen bir düğüm boş bir dosya sistemi gibi ele alınmaz. Dosya işlemleri kimliği doğrulanmış Netron ağını kullanır; SFTP sunucusu veya tarayıcıda tutulan SSH kimlik bilgisi gerekmez.

**Yerel, daemon ana bilgisayarını ifade eder.** Upload ve Download, tarayıcınızı çalıştıran bilgisayarı ifade eder. Bir proje seçmek dosya sistemi yetkisini kısıtlamaz: burası bir yönetici çalışma alanıdır.

## Bir konumla başlayın {#start-with-a-location}

1. Yerel olarak çalışmak için her iki panelden birinde hemen gezinin. Başka bir konum açmak için o paneldeki **+** düğmesine basın ve bir düğüm seçin. Aynı düğümdeki iki dizini karşılaştırmak için o düğümü tekrar seçin. Escape, bir sekme açmadan veya uzak dosya sistemini okumadan işlemi iptal eder.
2. Tek bir dosya alanı dışa aktaran bir düğüm bunu doğrudan açar. Varsayılan **Filesystem**, işletim sistemi izinleri dahilinde daemon ana bilgisayarındaki `/` konumudur. Bir düğüm birden fazla alan dışa aktarıyorsa birini seçin; salt okunur alanlar işaretlenmiştir. Sekme kendi düğümünü, alanını ve dizin geçmişini korur. Düğüm veya alan değiştirmek için başka bir sekme açın. Bir alana erişim iptal edilirse sekme bunu bildirir ve farklı bir alana geçmez.
3. Bir dizini adına tıklayarak, Enter veya Sağ ok tuşuyla açın. Kök olmayan her listelemede **..** yer alır; üzerinde Enter veya Sol ok tuşuna basmak üst dizine döner. Üst dizin satırı boş veya filtrelenmiş dizinlerde de kullanılabilir kalır ve hiçbir zaman seçim ya da değişiklik hedefi olmaz. Gezinmek için yol kırıntılarını, Back/Forward, Parent düğmelerini veya yol düzenleyicisini kullanın. Her panel bağımsız olarak gezilebilen sekiz sekmeyi destekler.
4. Öğeleri onay kutularıyla veya Space tuşuyla seçin; Shift+tıklama bir aralık seçer. Kompakt gezinme araç çubuğu; New folder, Upload ve panel odağı için adlandırılmış simge eylemleriyle birlikte kopyalama yönünü **A → B** veya **B → A** olarak görünür tutar. Kopyalama, bir daemon işi başlatmadan önce tam kaynak ve hedefi gözden geçirir.
5. Aşama, dosya/bayt ilerlemesi, geçerli yol, hatalar ve Pause/Resume/Cancel işlemleri için **Transfers** bölümünü açın. Seçili bir dizin için kopyalama iletişim kutusu Archive ve Pack & restore seçeneklerini de sunar. Kuyruk; kaynak anlık görüntüsü (snapshot), kodlama, kodlanmış bayt aktarımı, geri yükleme ve yayımlama aşamalarını birbirinden ayırır; yalnızca baytların aktarılmış olması hedefin hazır olduğu anlamına gelmez.

Dar pencerelerde A/B anahtarı diğer paneli atmadan aynı anda tek bir paneli gösterir. Daha geniş pencerelerde genişlikleri ayarlamak için ayırıcıyı sürükleyin veya üzerine odaklanıp Sol/Sağ ok tuşlarına basın. Listeler panel içinde kaydırılır. Dizin sayfaları en fazla 200 öğe içerir; **Load next 200 entries** geçerli listeyi genişletir. Filtreleme ve sıralama yüklenen öğelere uygulanır; dizinler ilk sırada yer alır. Gizli öğelere panel menüsünden erişilebilir.

| Odak panel içindeyken kısayol | Eylem |
| --- | --- |
| Tab / Shift+Tab | Klavye veya işaretçi ile giriş yaptıktan sonra dosya panelleri arasında geçiş yap |
| Escape | Liste ile panel araçları arasında geçiş yap; araçlarda Tab normal denetimleri izler |
| F6 / Shift+F6 | Sonraki/önceki Console bölgesine geçmek için panelden çık |
| Enter / Space | Odaklanılan öğeyi aç / seç |
| Left / Right | Üst dizin / odaklanılan dizini aç |
| Up / Down | Satır odağını taşı |
| Alt+Left / Alt+Right / Alt+Up | Geri / ileri / üst dizin |
| Ctrl/Command+L | Köke göreli yolu düzenle |
| F2 / F4 / F5 | Yeniden adlandır / düzenle / diğer panele kopyalamayı gözden geçir |
| Delete | Seçili öğeleri çöp kutusuna taşımayı gözden geçir |

Kenar çubuğundan klavye ile giriş yapmak, işaretçi ile girişle aynı liste odak hedefine ulaşır. Bir alana veya seçiciye tıklamak yerel giriş davranışını korur; iletişim kutuları ve düzenleyici kendi tuşlarını yönetir. Etkin imleç, seçili dosyalardan bağımsız olarak yalnızca ait olduğu panelde gösterilir. Gezinme tuşlarını basılı tutmak satır hareketini tekrarlar.

Panel menüleri ayrıca New file, New folder, Upload, Download ve Restore from trash işlemlerini sunar. Sembolik bağlantılar (symlink) görüntülenir ancak izlenmez; gerçek hedef yola gidin. Özel dosyalar, soketler ve aygıtlar normal içerik olarak açılmaz.

## Başka bir yazarın değişikliğini kaybetmeden düzenleyin {#edit-without-losing-another-writers-change}

Düzenleyici isteğe bağlı olarak yüklenir ve 1 MiB'a kadar UTF-8 dosyalarını, sekiz arabelleği, arama/değiştirmeyi, geri almayı, satır numaralarını ve JSON/JavaScript/TypeScript sözdizimi vurgulamayı destekler. Ctrl/Command+S, değiştirilmiş yazılabilir bir arabelleği kaydeder. Tema, satır kaydırma, dil etiketi ve salt okunur değişiklikleri CodeMirror örneğini, imleci ve geri alma geçmişini korur. Düzenleyici etkin belgeye odaklanır, satır/sütun ve seçim uzunluğunu gösterir ve uzun satırlar için bir Wrap denetimi sunar. F6 iletişim kutusu içinde sekmeler, araçlar ve belge arasında döngü yapar; Escape arabellekleri atmadan düzenleyiciyi simge durumuna küçültebilir. Düzenleyici küçültüldüğünde veya başka bir Console bölümüne geçtiğinizde arabellekler bellekte kalır; sayfadan ayrılma işlemi kaydedilmemiş arabellekler konusunda uyarır. Arabellekler oturum kapatıldığında temizlenir ve tarayıcı depolamasında saklanmaz.

Kaydetme işlemi okuma sırasında döndürülen sürümü gerektirir. Eski (stale) bir sürüm reddedilir ve arabellek olduğu gibi bırakılır. **Save copy**, üzerine yazmadan farklı bir dosya adı oluşturur. **Reload**, geçerli arabelleği değiştirmeden önce onay gerektirir. Değiştirilmiş (dirty) bir arabelleği kapatmak onay gerektirir. Çalışma alanı içinde bir dosyayı veya üst dizinini yeniden adlandırmak, kaydedilmemiş metni kaybetmeden açık arabellek konumlarını günceller; halihazırda eski olan bir sürüm eski kalmaya devam eder. UTF-8 BOM ve tek tip LF/CRLF/CR satır sonları korunur. Karışık satır sonları salt okunur olarak önizlenir. İkili (binary) veriler ve daha büyük dosyalar bunun yerine aktarımları/indirmeyi kullanır.

Hazırlanan (staged) normal bir dosya, atomik yayımlamadan önce senkronize edilir. Mevcut metin dosyaları sahip/grup ve temel izin bitlerini korur. ACL'ler, genişletilmiş öznitelikler, seyrek (sparse) düzen ve sabit bağlantı (hard-link) ilişkileri metin değiştirme veya kopyalama ile korunmaz. Sürüm kontrolleri Omnitron yazma işlemlerini sıralar; ilgisiz işlemlere karşı işletim sistemi düzeyinde bir compare-and-swap sağlamaz. Bir dosyayı başka bir ayrıcalıklı program üzerinden eşzamanlı olarak düzenlemekten kaçının.

## Düğüm başına erişimi yapılandırın {#configure-access-per-node}

Varsayılan `/` dışa aktarımı daemon'ı root yetkisine yükseltmez. Okunamayan dizinler ve dosyalar izin hataları döndürür. Her düğümü `~/.omnitron/config.json` dosyasında bağımsız olarak yapılandırın, normal kontrollü dağıtımınız (rollout) üzerinden yeniden başlatın ve **Files → Node → Root** yolunu inceleyin. `files` alanını mevcut JSON nesnesiyle birleştirin; rol, kimlik doğrulama ve aktarım ayarlarını koruyun. Bu bir daemon yapılandırmasıdır; bir projenin `omnitron.config.ts` dosyasındaki `daemon` bloğu değildir.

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
| `files` belirtilmemiş veya `files: { enabled: true }` | `/` dosya sistemi köküne yönetici erişimi |
| `files.roots: [...]` | Varsayılanı en fazla 32 köke kadar açık dışa aktarımlarla değiştirir |
| Bir kökte `readOnly: true` | Düzenleme, yükleme, kopyalama hedefi, yeniden adlandırma, çöp kutusu ve geri yükleme işlemlerini reddeder |
| `files.roots: []` veya `files.enabled: false` | Hiçbir dizini dışa aktarmaz |

Kök kimlikleri (Root ID) kararlı API tanımlayıcılarıdır; etiketler sunum amaçlıdır. Yollar mutlak olmalıdır. Köke göreli istek yolları üst dizine çıkışı (traversal), ayrılmış hazırlama adlarını, denetim karakterlerini ve sembolik bağlantı bileşenlerini reddeder. Kökler, daemon ömrü boyunca kurallı (canonical) yollarına ve dosya sistemi kimliklerine sabitlenir. Sabitlenmiş bir dizini değiştirmek yapılandırma incelemesi ve yeniden başlatma gerektirir. Bu kontroller API istemcilerini sınırlar; dizin değiştirme yarışına giren ayrıcalıklı bir yerel işleme karşı işletim sistemi korumalı alanı (sandbox) oluşturmaz. Kötü niyetli yerel iş yükleri için işletim sistemi kimliklerini/bağlama (mount) izolasyonunu kullanın.

Yapısal güvenlik, Console'dan bağımsız olarak her düğümde uygulanır. Dışa aktarılan kök ve sabit kritik ana bilgisayar dizinleri (`/etc`, `/usr`, `/var`, macOS `/System` ve `/Users` ile bunların yapısal takma adları/alt dizinleri dahil) yeniden adlandırılamaz veya çöp kutusuna taşınamaz. Uygulamaya özgü öğeler için köke göreli yollar kullanarak bir köke `protectedPaths` ekleyin. Korunan bir öğe ve üst dizinleri taşınamaz; sıradan alt öğeler mevcut kök izinlerine göre göz atılabilir, düzenlenebilir ve yeniden adlandırılabilir kalır. Bu, kapsamlı bir dosya sistemi yazma kilidi veya işletim sistemi korumalı alanı değil, yapısal bir korumadır. Özel yollar sabit güvenlik önlemlerine eklenir.

Yeniden adlandırma, aynı üst dizin içindeki tek bir adı değiştirir. Hem kullanıcı arayüzü hem de düğüm; boş/ayrılmış adları, eğik çizgileri, denetim karakterlerini ve 255 UTF-8 baytını aşan adları reddeder. Form gönderimden önce doğrulama yapar; doğrudan API/CLI istekleri de aynı düğüm kontrollerinden geçer. Köklerle birlikte döndürülen `protectedPaths`, yetkilendirme değil bilgilendirici bir kullanıcı arayüzü yansıtmasıdır. Eski düğümlerin yeni ilkeyi uygulayabilmesi için arka uç güncellemesi gerekir.

Geçici yazma işlemleri ve kurtarılabilir çöp kutusu, hedef dosya sisteminde öğenin üst dizinindeki özel bir `.omnitron-files` dizininde bulunur. Bu dizin daemon kullanıcısına ait olmalı ve 0700 moduna sahip olmalıdır. Listelemelerden gizlidir ve API üzerinden adreslenemez. Bu, `/` konumunda yazma izni gerektirmeden `/` dışa aktarımına olanak tanır ve dosya sistemleri arası atomik yeniden adlandırma sorunlarını önler.

## Aktarım protokolü ve kurtarma {#transfer-protocol-and-recovery}

`OmnitronFiles`, Console ve CLI tarafından paylaşılan, kullanıcıya yönelik hizmettir. Her genel yöntem `admin` gerektirir; hassas çağrılar, önbelleğe alınmış aktarım yetkilendirmesinden bağımsız olarak geçerli insan oturumunu yeniden doğrular. İçerik okumaları ve yazma niyetleri denetlenir. Zorunlu niyet kalıcılığı fail-closed (hata durumunda kapalı) çalışır. Dosya içerikleri ve parça (chunk) yükleri denetim ayrıntılarına yazılmaz.

`OmnitronFileNode`, kimliği doğrulanmış ağ (mesh) uç noktasıdır. `mesh:` öznesine sahip imzalı bir `service_role` kimliği gerektirir ve yalnızca tipli v1 dosya isteği birleşimini (union) kabul eder; rastgele RPC adlarını veya kabuk komutlarını asla kabul etmez. Kontrol düzlemi eşi, aktör kimliğini ad alanına (namespace) ayırır; yükleme makbuzları ve çöp kutusu bu aktöre aittir. Ana düğüm (master), kayıtlı düğüm kimliklerini mevcut `SlaveConnector` üzerinden çözer. İnsan tarayıcı kimlik bilgileri bu dahili uç noktayı çağıramaz. Filo TCP aktarımı, doğrulanan eş kimliğini hizmet korumaları ve denetim tarafından kullanılan aynı çağrı bağlamına taşır; eksik kimlik fail-closed (hata durumunda kapalı) çalışır.

Yükleme kabulünde, kaybolan bir yanıtın başka bir oturum ayırmaması için uzak başlatma isteğinden önce kalıcı hale getirilen, çağıran tarafından oluşturulmuş bir idempotency (eşgüçlülük) anahtarı bulunur. Bir kopyalama işlemi önce sınırlı bir bildirim (manifest) oluşturur, ardından her seferinde bir doğrulanmış blok aktarır. Alıcı düğüm, kalıcı onayını ilerletmeden önce baytları senkronize eder. Yinelenen çerçeveler yalnızca halihazırda onaylanmış içerikleriyle eşleştiğinde kabul edilir. Her bloğu SHA-256 korur; işleme (commit) aşaması tam hedef özetini (hash) kaydeder. Normal dosya yayımlama, özel hazırlama (staging) alanından üzerine yazmayan (no-overwrite) bir bağlantı kullanır; böylece kısmi dosyalar son adları altında görünür olmaz. Kaybolan bir işleme (commit) yanıtı, körü körüne yeni bir kopya olarak tekrarlanmak yerine kaydedilen hedef inode ve makbuz ile uzlaştırılır.

Mevcut aktarım, var olan Netron RPC üzerinde 256 KiB base64 çerçeveleri kullanır. Yaklaşık üçte bir oranında kodlama ek yüküyle sınırlı bellek ve açık geri basınç (backpressure) sağlar. Düğümler arası baytlar şu anda tarayıcıdan değil, koordine eden arka plan programından (daemon) geçer. Doğrudan eşler arası ikili akışlar ve paralel uyarlanabilir aktarım hatları gelecekteki protokol iyileştirmeleridir, mevcut garantiler değildir.

Koordinatör, bildirimleri ve ilerlemeyi mevcut arka plan programı (daemon) durum deposunda kalıcı hale getirir. Yeniden başlatılan işler **kesintiye uğramış** (**interrupted**) durumuna geçer ve açıkça Devam Et (Resume) gerektirir. Yeni işler orijinal isteklerini kalıcı olarak saklar; böylece açık Devam Et işlemi kesintiye uğrayan planlamayı yeniden deneyebilir. Bu isteğe sahip olmayan eski işler yeni bir kopyalama gerektirir. Halihazırda kaydedilmiş bir arşiv planı, değişen kaynak dosyaları sessizce yeniden yakalamak yerine her zaman kabul edilmiş değişmez anlık görüntüsünü yeniden kullanır. Duraklatma bir sonraki kontrol noktasında geçerli olur; aktarımdaki blok tamamlanabilir. Geçerli yetki, planlama sırasında ve aktarım blokları arasında yeniden denetlenir. İptal, sonucu bilindiğinde tamamlanmamış hazırlama (staging) alanını kaldırır; halihazırda yayımlanmış dosyaları asla geri almaz. Belirsiz bir işleme (commit), iptalden önce uzlaştırılmalıdır.

Sıradan **Dosyalar** (**Files**) modunda, mevcut hedef dosyaların üzerine asla yazılmaz ve mevcut dizinler ek kopyalanan girdileri alabilir. Kopyalama, işlemsel bir ağaç anlık görüntüsü değil, dosya bazlı bir işlemdir: kaynak değişiklikleri ilgili dosyanın sürüm denetiminde başarısız olur ve daha önce tamamlanan dosyalar kalır. Bildirim oluşturulduktan sonra değişen bir kaynak dizin, bildirimi canlı bir yansımaya dönüştürmez.

| Sınır | Mevcut değer |
| --- | --- |
| Metin düzenleyici | 1 MiB UTF-8, 8 tarayıcı arabelleği |
| Dizin | 10.000 girdi; sayfa başına 200 |
| Kopyalama bildirimi | 200 seçili kaynak, 10.000 girdi, 32 yol bileşeni |
| Dosya / kopyalama yükü | 100 GiB |
| Eşzamanlı koordinatör işi | 4 |
| Düğüm başına arşiv hazırlama / geri yükleme | 2 / 2 |
| Eşzamanlı düğüm isteği / tamamlanmamış yazma | 32 / 32 |
| Saklanan iş | 100; temizliği onaylanmış tamamlanan/iptal edilen işler yer açar |
| Düğüm yükleme/çöp kutusu makbuzu | Her biri 1.000; tamamlanmamış yazmalar ve geri yüklenmemiş çöp kutusu öğelerinin süresi asla otomatik dolmaz |
| Taşınabilir tarayıcı indirmesi | 32 MiB; daha büyük dosyalar için CLI kullanın |

Koordinatör, son makbuzları yalnızca bir sonraki imlecini kalıcı hale getirdikten sonra onaylar; bu işlem yayımlanan dosyaları silmeden makbuz kapasitesini serbest bırakır. Tarayıcı ve CLI yüklemeleri başarılı bir işleme (commit) aldıktan sonra onaylar. Onaylanmamış tamamlanan/durdurulan makbuzlar, günlük dolduğunda 30 gün sonra geri kazanılabilir. Geri yüklenen çöp kutusu makbuzları dolduğunda geri kazanılabilir. Geri kazanılabilir kayıt olmadan sınıra ulaşılması açıkça hata verir; dosyalar sessizce kalıcı olarak silinmez. Geri yükleme, günlük onayı başarısız olmadan önce başarılı olan bir taşımayı orijinal dosya sistemi kimliğini kullanarak uzlaştırır; ilgisiz bir hedef çakışma olarak kalır. Çöp kutusu, geri yüklenene veya çalışma alanı dışında bir yönetici tarafından ele alınana kadar disk alanı tüketir. Kalıcı silme ve yapılandırılabilir disk kotaları henüz uygulanmamıştır. Çalışma alanını yedekleme sistemi olarak kullanmayın.

Tarayıcı yükleme/indirme ilerlemesi o sayfaya aittir; sayfadan ayrılmak veya sayfayı kapatmak bu işlemleri kesintiye uğratabilir ve çalışma alanının bağlantısını kesmek (erişim iptalinden sonrası dahil) aktarım kabulünü eşzamanlı olarak kapatır; böylece bekleyen promise'ler takip çağrıları yapmaz. Çoklu öğe çöp kutusuna taşıma işlemi, toplu iş ortasında bir girdi başarısız olursa kesin kısmi ilerlemeyi (`Moved to trash: X of Y confirmed... Z not attempted`) bildirir. Tarayıcı indirmeleri, katı EOF ve boyut sınırlarıyla boş (0 baytlık) dosyalar için bile ilk parçayı okur ve doğrular. Düğümden düğüme aktarımlar arka plan programı (daemon) sahipliğindedir. Bir tarayıcı yüklemesi yayımlama yanıtını kaybettikten sonra, yeniden denemeden önce görüntülenen makbuzu inceleyin. Bir ağ hatasının hiçbir dosyanın yayımlanmadığı anlamına geldiğini varsaymayın.

## Bir dizini arşiv üzerinden kopyalama {#copy-a-directory-through-an-archive}

Tam olarak bir dizin seçin, diğer panelin hedefini belirleyin ve Kopyala'yı (Copy) açın.
Çıktı modu açıktır:

| Mod | Sonuç |
| --- | --- |
| **Dosyalar (Files)** | Sıradan özyinelemeli kopyalama; her dosya ayrı ayrı yayımlanır |
| **Arşiv (Archive)** | Çıkarma yapılmadan hedefte yeni bir arşiv dosyası |
| **Paketle ve geri yükle (Pack & restore)** | Aktarılıp doğrulanan, ardından yeni bir hedef klasöre geri yüklenen bir kaynak arşivi |

Biçim seçici, seçilen düğümlerde yapılan bir yetenek yoklamasından sonra görünür. Desteklenen bağdaştırıcılar, gerekli kodekler yoklamayı geçtiğinde TAR, gzip/bzip2/xz/Zstandard TAR, ZIP ve 7-Zip biçimlerini kapsar. Arşiv kullanılabilirliği kaynakta denetlenir; geri yükleme ise hedef kod çözücüyü de gerektirir. Mevcut hedef yoklaması çalışan bir yerel kodlayıcı/kod çözücü çifti gerektirir; yalnızca kod çözücü içeren kurulumlar duyurulmaz. 7-Zip şu anda yalnızca arşiv dosyaları üretir. Biçimler asla dosya uzantılarından çıkarılmaz veya yalnızca bir çalıştırılabilir dosya mevcut olduğu için kullanılabilir olarak gösterilmez. Seçilen arşiv dosya adı biçimin uzantısıyla bitmelidir; geri yüklenen bir klasör ise doğrulanmış düz bir ad kullanır. Yetenekler gözlem zamanlarını gösterir ve erişilemeyen bir düğümün ardından yeniden denenebilir; sıradan kopyalama kullanılabilir kalır.

Kaynak, sınırlı bir bildirimle özel bir anlık görüntü oluşturur, her dosyayı doğrular ve kodlamadan önce ağacı yeniden denetler. Yalnızca normal dosyalar ve dizinler kabul edilir: sembolik bağlantılar, aygıtlar, dışa aktarılan kökler veya korunan yapısal ağaçlar kabul edilmez. Sınırlar kaynak ve kodlanmış baytların her biri için 10.000 girdi, 32 yol bileşeni ve 100 GiB'dır. Kaynak anlık görüntü depolaması ve kodlanmış veriler, tamamlanana veya iptal edilene kadar disk tüketir. Duraklatma, koordinatör çalışmasını kontrol noktalarında durdurur; bir düğümde halihazırda kabul edilmiş anlık görüntü/geri yükleme çalışması tamamlanabilir. Etkin yerel arşiv görevleri de arka uç (backend) devrini engeller; kapatma işlemi, günlüklerini serbest bırakmadan önce bunları iptal eder ve boşaltır. İptal, temizlik ister ve çözümlenmemiş bir yayımlamayı açık kurtarma için korur.

Arşiv dosyaları normal atomik dosya yayımlama makbuzunu kullanır. Geri yüklenen dizinler özel bir hedef rezervasyonu ve kaydedilmiş dosya sistemi kimlikleri kullanır: mevcut girdiler asla değiştirilmez ve klasör, doğrulanmış içerikleri yayımlanırken görünür hale gelebilir. Bu atomik bir ağaç yeniden adlandırması **değildir**. Kuyruk, tamamlanmamış yayımlamayı işaretler; Devam Et (Resume), başka bir kopyalama başlatmak yerine aynı makbuzu uzlaştırır. Tüketiciler bu klasörü kullanmadan önce **tamamlandı** (**completed**) durumunu beklemelidir. Arşiv yardımcı programları yalnızca bayt üretir; dosya sistemi yollarını seçmez veya arşiv girdilerini genel dizinlere çıkarmaz. Yolları, uzunlukları ve özetleri kabul edilen bildirim belirler. Geri yüklenen dosyalar bildirimin temel izin bitlerini korur. Taşınabilir arşiv kodlaması, dosyalar için sahip okuma ve dizinler için sahip okuma/yazma/arama izinlerini sağlarken çalıştırılabilir/grup/diğer (world) bitlerini korur; sahiplik, ACL'ler ve genişletilmiş öznitelikler taşınmaz.

Kopyalama veya iptal tamamlanmış ancak kaynak anlık görüntü kaldırması ya da hedef makbuz temizliği onaylanamamışsa, sonuç **temizlik bekliyor** (**cleanup pending**) durumuyla tamamlandı/iptal edildi olarak kalır. **Temizliği yeniden dene** (**Retry cleanup**; CLI `files resume`) yalnızca bu temizliği yeniden dener. Aktarımı tekrarlamaz veya hedefin üzerine yazmaz. Bu tür işler temizlik onaylanana kadar saklanır.

## CLI {#cli}

`omnitron files` aynı hizmeti kullanır. Tüm komutlar genel `--json` modunu destekler. Yerel CLI güvenilir yerel yuva kimliğine sahiptir; tarayıcı hesabını devralmaz, bu nedenle aktarım/çöp kutusu sahipliği ayrıdır.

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

`files list --after <name> --revision <version>` bir sonraki dizin sayfasını ister. `files save <path> --from <local-file> --version <version>` denetimli bir kaydetme gerçekleştirir; `--version new` mevcut olanı değiştirmeden oluşturur. Başarılı bir `omnitron --json files save` komutu, yeni revizyonuyla birlikte dosya meta verilerini döndürür. Bir sonraki denetimli düzenleme için bu revizyonu kullanın. `files rename <path> --to <root-relative-path> --version <version>` ve `files trash <path> --version <version>` açıkça gözlemlenmiş bir sürüm gerektirir; yeniden adlandırma hedefi aynı üst dizini korumalıdır. Kurtarma için `files trash-list --root <id>` ve `files restore <trash-id> --node <id>` komutlarını kullanın. `files mkdir <path> --root <id>` bir dizin oluşturur.

`files upload <path> --from <local-file> --root <id>` doğrulanmış parçalar halinde akış gönderir. `files download <path> --to <new-local-file> --root <id>` yerel olarak hazırlar ve üzerine yazmayı reddeder. Belirsiz bir yüklemenin ardından `files upload-status <id>`, `files upload-finish <id>` ve `files upload-abort <id>` komutları seçilen `--node` üzerindeki makbuzunu inceler/uzlaştırır. Finish eksik verileri yayımlayamaz; abort ise çözümlenmemiş, işlenmekte olan (committing) bir makbuzu atamaz.

## Tipli API istemcileri {#typed-api-clients}

Kimliği doğrulanmış aynı hizmet, `@omnitron-dev/omnitron/dto/services` altındaki `IOmnitronFilesService` üzerinden kullanılabilir. `OmnitronFiles` vekilini (proxy) mevcut kimliği doğrulanmış Netron bağlantınız üzerinden edinin; kullanıcı çağrıları Console ile aynı canlı yönetici (admin) oturumunu gerektirir. Dahili ağ (mesh) uç noktasını doğrudan çağırmayın.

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

Döndürülen iş bir tamamlanma makbuzu değil, bir kabul sonucudur. Duraklatmak, devam ettirmek veya iptal etmek için `transfers` alanını okuyun ve `controlTransfer` yöntemini kullanın. **Tamamlandı** (**completed**) durumunu bekleyin ve `cleanupPending` alanını ayrı olarak inceleyin; `bytes === totalBytes` olması geri yüklemeyi veya yayımlamayı doğrulamaz. Yetenekler gözlemden sonra değişebilir; bu nedenle kabul ve yürütme aşamaları seçilen biçimi yeniden doğrular.

| Sözleşme | Anlamı |
| --- | --- |
| `FileLocation` | Kayıtlı düğüm, dışa aktarılan kök ve köke göreli yol |
| `FileRoot`, `FileEntry` | Kök ilkesi ve gözlemlenen meta veri/sürüm; meta veriler yetki vermez |
| `FileDocument` | Denetimli kaydetmeler için kullanılan sınırlı UTF-8 içeriği, BOM ve sürüm |
| `FileArchiveCapabilities` | Gözlemlenen düğüm biçimleri, desteklenen çıktı modları ve sınırlamalar |
| `FileTransfer` | Kalıcı aşama, ilerleme, yayımlama kanıtı, hatalar ve temizlik durumu |

`FILE_ARCHIVE_FORMATS` protokol biçimlerini listeler; bunların bir düğümde kurulu olduğunu iddia etmez. `fileNameError` ve `fileStructureError` tavsiye niteliğindeki kullanıcı arayüzü doğrulamasını destekler; düğüm ad, yapı ve yetkilendirme denetimlerini bağımsız olarak uygular.

## Tasarım referansları ve genişletme noktaları {#design-references-and-extension-points}

Etkileşim modeli masaüstü, terminal ve tarayıcı ortamlarındaki temsili yöneticileri karşılaştırır; her dosya yöneticisinin envanterini çıkarma iddiası taşımaz.

| Referans | Uygulanan ilke |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) ve [aktarım kuyruğu](https://winscp.net/eng/docs/ui_queue) | Bağımsız bölmeler, açık kaynak/hedef ayrımı, arka planda ilerleme |
| [Total Commander](https://www.ghisler.com/featurel.htm) | İki panelli işlemler ve sunucudan sunucuya çalışma |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Verimli klavye gezinmesi ve tümleşik düzenleme |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Sekmeler, hızlı gezinme ve kademeli ayrıntı |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Kaynak/hedef netliği ve bağımsız görünümler |
| [File Browser](https://github.com/filebrowser/filebrowser) ve [Filestash](https://www.filestash.app/sftp-client.html) | Gezinme, aktarım ve düzenlemeyi birleştiren tarayıcı çalışma alanı |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Düzenleme sırasında görünür uzak sistem kimliği |

Prism, ayrı kapatma denetimlerine sahip sekmeleri, tablo görünüm alanlarını, onay iletişim kutularını, temayı ve uygulama yerleşimini sağlar. MUI; tabloları, menüleri, gezinti yollarını, duyarlı iletişim kutularını ve erişilebilir denetimleri sağlar. CodeMirror, ikinci bir zengin metin düzenleyici yerine gerektiğinde yüklenen kod düzenleme motorunu sağlar. Çalışma alanını eklemek için hiçbir paylaşılan Titan/Prism paketi yeniden oluşturulmaz.

Gelecek çalışmalar v1 sözleşmesinden bilinçli olarak ayrılmıştır: doğrudan kimlik doğrulamalı ikili aktarım, kalıcı tarayıcı yükleme mutabakatı, dizin karşılaştırma/eşitleme, özyinelemeli dizinlenmiş arama, yapılandırılabilir çöp kutusu saklama süresi/kotaları, daha zengin önizleme kodekleri ve isteğe bağlı kök bazında devredilmiş ajan yetkileri. Ajan erişimi, bir sağlayıcı SDK'sına teslim edilen bir yönetici belirteci değil, insan yetkisinin açık bir biçimde sınırlandırılmış hali olmalıdır. Bkz. [ajan mimarisi](./agents.md) ve [erişim](./access.md).

Etkin arşiv anlık görüntüleri ve geri yükleme görevleri tamamlanana kadar arka uç devrini engeller. Arka plan servisi kapatılırken, özel hazırlama deposunu kapatmadan önce bunların alt süreçlerini iptal eder ve boşaltır.
