---
id: "tr/omnitron/files"
slug: "/tr/docs/omnitron/files"
title: "Dosya çalışma alanı"
description: "Aynı denetlenen Console ve CLI sözleşmesi üzerinden Omnitron düğümlerindeki dosyalara göz atın, bunları düzenleyin ve aktarın."
locale: "tr"
canonicalId: "omnitron/files"
canonicalSha256: "22694c56932a3b14"
---

# Dosya çalışma alanı {#file-workspace}

Console'da **Files** bölümünü açın. **A** ve **B** panellerinin her ikisi de yerel daemon üzerinde açılır. Her panel yerel ve uzak konumlar için sekmeler barındırabilir. Files görünümünü açmak uzak bir dosya sistemine bağlanmaz. Bir düğümün uyumlu bir Omnitron daemon çalıştırması gerekir. Bir düğüm yükseltmesi veya ilke değişikliğinden sonra, kullanılabilir kök dizinlerini ve dizin listesini yeniden yüklemek için panelin **Refresh** düğmesini kullanın. Bağlantı ve izin hataları başarılı bir yeniden denemeye kadar görünür kalır; erişilemeyen bir düğüm boş bir dosya sistemi olarak değerlendirilmez. Dosya işlemleri kimliği doğrulanmış Netron ağını kullanır; bir SFTP sunucusuna veya tarayıcıda tutulan SSH kimlik bilgilerine gerek yoktur.

**Yerel, daemon ana makinesini ifade eder.** Upload ve Download, tarayıcınızı çalıştıran bilgisayarı ifade eder. Bir proje seçmek dosya sistemi yetkisini kısıtlamaz: burası bir yönetici çalışma alanıdır.

## Bir konumla başlayın {#start-with-a-location}

1. Yerel olarak çalışmak için hemen her iki panelden birinde gezinin. Başka bir konum açmak için o panelde **+** düğmesine basın ve bir düğüm seçin. Aynı düğümdeki iki dizini karşılaştırmak için o düğümü tekrar seçin. Escape, bir sekme açmadan veya uzak dosya sistemini okumadan işlemi iptal eder.
2. Tek bir dosya alanı dışa aktaran bir düğüm bunu doğrudan açar. Varsayılan **Filesystem**, işletim sistemi izinleri dahilinde daemon ana makinesindeki `/` konumudur. Bir düğüm birden fazla alan dışa aktarıyorsa birini seçin; salt okunur alanlar işaretlenmiştir. Sekme kendi düğüm, alan ve dizin geçmişini korur. Düğüm veya alan değiştirmek için başka bir sekme açın. Bir alana erişim iptal edilirse sekme bunu bildirir ve farklı bir alana geçmez.
3. Bir dizini adına tıklayarak, Enter veya Right tuşuyla açın. Kök olmayan her listeleme **..** öğesini içerir; üzerinde Enter'a basmak veya Left tuşu üst dizine döner. Üst dizin satırı boş/filtrelenmiş dizinlerde de kullanılabilir kalır ve hiçbir zaman seçim veya değişiklik hedefi olmaz. Gezinme için yol içerik haritasını (breadcrumbs), Back/Forward, Parent veya yol düzenleyicisini kullanın. Her panel bağımsız olarak gezilebilen sekiz sekmeyi destekler.
4. Girişleri onay kutularıyla veya Space tuşuyla seçin; Shift+tıklama bir aralık seçer. Kompakt gezinme araç çubuğu kopyalama yönünü **A → B** veya **B → A** olarak görünür tutar ve New folder, Upload ile panel odağı için adlandırılmış simge eylemleri sunar. Copy, bir daemon işi başlatmadan önce tam kaynak ve hedefi incelemenizi sağlar.
5. Aşama, dosya/bayt ilerlemesi, geçerli yol, hatalar ve Pause/Resume/Cancel işlemleri için **Transfers** bölümünü açın. Seçili bir dizin için kopyalama iletişim kutusu ayrıca Archive ve Pack & restore seçeneklerini de sunar. Kuyruk; kaynak anlık görüntüsü (snapshot), kodlama, kodlanmış bayt aktarımı, geri yükleme ve yayımlama aşamalarını birbirinden ayırır; yalnızca baytların aktarılmış olması hedefin hazır olduğu anlamına gelmez.

Dar pencerelerde A/B anahtarı diğer paneli atmadan aynı anda tek bir paneli gösterir. Daha geniş pencerelerde genişlikleri ayarlamak için ayırıcıyı sürükleyin veya üzerine odaklanıp Left/Right tuşlarına basın. Listeler panel içinde kaydırılır. Dizin sayfaları en fazla 200 giriş içerir; **Load next 200 entries** geçerli listeyi genişletir. Filtreleme ve sıralama yüklenmiş girişlere uygulanır; dizinler ilk sırada yer alır. Gizli girişlere panel menüsünden erişilebilir.

| Odak bir panel içindeyken kısayol | Eylem |
| --- | --- |
| Tab / Shift+Tab | Klavye veya işaretçi ile girildikten sonra dosya panelleri arasında geçiş yap |
| Escape | Liste ile panel araçları arasında geçiş yap; araçlarda Tab normal denetimleri izler |
| F6 / Shift+F6 | Sonraki/önceki Console bölgesine geçmek için panelden çık |
| Enter / Space | Odaklanılan girişi aç / seç |
| Left / Right | Üst dizin / odaklanılan dizini aç |
| Up / Down | Satır odağını taşı |
| Alt+Left / Alt+Right / Alt+Up | Geri / ileri / üst dizin |
| Ctrl/Command+L | Kök dizine göreli yolu düzenle |
| F2 / F4 / F5 | Yeniden adlandır / düzenle / diğer panele kopyalamayı incele |
| Delete | Seçili girişleri çöp kutusuna taşımayı incele |

Kenar çubuğundan klavye ile giriş, işaretçi girişiyle aynı liste odak hedefine ulaşır. Bir alana veya seçiciye tıklamak yerel giriş davranışını korur; iletişim kutuları ve düzenleyici kendi tuşlarına sahiptir. Etkin imleç, seçili dosyalardan bağımsız olarak yalnızca ait olduğu panelde gösterilir. Gezinme tuşlarını basılı tutmak satır hareketini tekrarlar.

Panel menüleri ayrıca New file, New folder, Upload, Download ve Restore from trash seçeneklerini de sunar. Sembolik bağlantılar (symlinks) görüntülenir ancak takip edilmez; gerçek hedef yola gidin. Özel dosyalar, soketler ve aygıtlar normal içerik olarak açılmaz.

## Başka bir yazıcının değişikliğini kaybetmeden düzenleyin {#edit-without-losing-another-writers-change}

Düzenleyici isteğe bağlı olarak yüklenir ve 1 MiB boyutuna kadar UTF-8 dosyalarını, sekiz arabelleği (buffer), bul/değiştir, geri alma, satır numaralarını ve JSON/JavaScript/TypeScript sözdizimi vurgulamasını destekler. Ctrl/Command+S değiştirilmiş yazılabilir bir arabelleği kaydeder. Tema, satır kaydırma, dil etiketi ve salt okunur değişiklikleri CodeMirror örneğini, imleci ve geri alma geçmişini korur. Düzenleyici etkin belgeye odaklanır, satır/sütun ve seçim uzunluğunu gösterir ve uzun satırlar için bir Wrap denetimi sunar. F6 iletişim kutusu içinde sekmeler, araçlar ve belge arasında döngü yapar; Escape arabellekleri atmadan düzenleyiciyi simge durumuna küçültebilir. Düzenleyici küçültüldüğünde veya başka bir Console bölümüne geçtiğinizde arabellekler bellekte kalır; sayfa kapatılırken kaydedilmemiş arabellekler hakkında uyarı verilir. Oturum kapatıldığında temizlenirler ve tarayıcı depolamasında saklanmazlar.

Kaydetme işlemi, okuma tarafından döndürülen sürümü gerektirir. Eski (stale) bir sürüm reddedilir ve arabellek olduğu gibi bırakılır. **Save copy** üzerine yazmadan farklı bir dosya adı oluşturur. **Reload** geçerli arabelleği değiştirmeden önce onay gerektirir. Değiştirilmiş (dirty) bir arabelleği kapatmak onay gerektirir. Çalışma alanı içinde bir dosyayı veya üst dizinini yeniden adlandırmak, kaydedilmemiş metni kaybetmeden açık arabellek konumlarını günceller; halihazırda eski olan bir sürüm eski kalmaya devam eder. UTF-8 BOM ve tekdüze LF/CRLF/CR satır sonları korunur. Karışık satır sonları salt okunur olarak önizlenir. İkili (binary) veriler ve daha büyük dosyalar bunun yerine aktarımları/indirmeyi kullanır.

Hazırlanan (staged) normal bir dosya, atomik yayımlamadan önce senkronize edilir. Mevcut metin dosyaları sahip/grup ve temel izin bitlerini korur. ACL'ler, genişletilmiş öznitelikler, seyrek (sparse) düzen ve sabit bağlantı (hard-link) ilişkileri metin değiştirme veya kopyalama ile korunmaz. Sürüm kontrolleri Omnitron yazma işlemlerini sıralar; bunlar ilgisiz işlemlere karşı bir işletim sistemi compare-and-swap mekanizması değildir. Bir dosyayı başka bir ayrıcalıklı program aracılığıyla eşzamanlı olarak düzenlemekten kaçının.

## Düğüm başına erişimi yapılandırın {#configure-access-per-node}

Varsayılan `/` dışa aktarımı daemon'ı root yetkisine yükseltmez. Okunamayan dizinler ve dosyalar izin hataları döndürür. Her düğümü `~/.omnitron/config.json` içinde bağımsız olarak yapılandırın, normal kontrollü dağıtım sürecinizle yeniden başlatın ve **Files → Node → Root** üzerinden inceleyin. `files` alanını mevcut JSON nesnesiyle birleştirin; rol, kimlik doğrulama ve aktarım ayarlarını koruyun. Bu bir daemon yapılandırmasıdır, bir projenin `omnitron.config.ts` dosyasındaki `daemon` bloğu değildir.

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
| `files.roots: [...]` | Varsayılanı en fazla 32 kök olmak üzere açık dışa aktarımlarla değiştir |
| Bir kökte `readOnly: true` | Düzenleme, yükleme, kopyalama hedefi, yeniden adlandırma, çöp kutusuna taşıma ve geri yüklemeyi reddet |
| `files.roots: []` veya `files.enabled: false` | Hiçbir dizini dışa aktarma |

Kök kimlikleri kararlı API tanımlayıcılarıdır; etiketler (labels) sunum amaçlıdır. Yollar mutlak olmalıdır. Kök dizine göreli istek yolları üst dizine geçişi (traversal), ayrılmış hazırlama adlarını, kontrol karakterlerini ve sembolik bağlantı bileşenlerini reddeder. Kökler, daemon ömrü boyunca kurallı (canonical) yollarına ve dosya sistemi kimliklerine sabitlenir. Sabitlenmiş bir dizini değiştirmek yapılandırma incelemesi ve yeniden başlatma gerektirir. Bu denetimler API istemcilerini kısıtlar; dizin değiştirme yarışına giren ayrıcalıklı bir yerel işleme karşı bir işletim sistemi korumalı alanı (sandbox) oluşturmaz. Güvenilmeyen yerel iş yükleri için işletim sistemi kimliklerini/bağlama (mount) izolasyonunu kullanın.

Yapısal güvenlik, Console'dan bağımsız olarak her düğümde zorunlu tutulur. Dışa aktarılan
kök dizin ve sabit kritik ana makine dizinleri (`/etc`, `/usr`, `/var`, macOS
`/System` ve `/Users` ile bunların yapısal takma adları/alt dizinleri dahil) yeniden
adlandırılamaz veya çöp kutusuna taşınamaz. Uygulamaya özgü girişler için kök dizine
göreli yollar kullanarak bir köke `protectedPaths` ekleyin. Korunan bir giriş ve üst
dizinleri taşınamaz; sıradan alt öğeler mevcut kök izinlerine göre göz atılabilir,
düzenlenebilir ve yeniden adlandırılabilir kalır. Bu yapısal bir korumadır; genel bir
dosya sistemi yazma kilidi veya işletim sistemi korumalı alanı değildir. Özel yollar sabit
güvencelere eklenir.

Yeniden adlandırma, aynı üst dizin içinde tek bir adı değiştirir. Hem kullanıcı arayüzü hem de düğüm; boş/ayrılmış adları, eğik çizgileri, kontrol karakterlerini ve 255 UTF-8 baytını aşan adları reddeder. Form gönderilmeden önce doğrulama yapar; doğrudan API/CLI istekleri de aynı düğüm denetimlerinden geçer. Köklerle birlikte döndürülen `protectedPaths` yetkilendirme değil, bilgilendirici bir kullanıcı arayüzü projeksiyonudur. Eski düğümlerin yeni ilkeyi uygulayabilmesi için arka uç güncellemesine ihtiyacı vardır.

Geçici yazma işlemleri ve kurtarılabilir çöp kutusu, hedef dosya sistemindeki öğenin üst dizininde bulunan özel bir `.omnitron-files` dizininde yer alır. Bu dizin daemon kullanıcısına ait olmalı ve 0700 moduna sahip olmalıdır. Listelemelerden gizlenir ve API aracılığıyla adreslenemez. Bu, `/` konumunda yazma izni gerektirmeden `/` dışa aktarımına olanak tanır ve dosya sistemleri arası atomik yeniden adlandırma sorunlarını önler.

## Aktarım protokolü ve kurtarma {#transfer-protocol-and-recovery}

`OmnitronFiles`, Console ve CLI tarafından paylaşılan insan arayüzüne yönelik servistir. Her açık metot `admin` yetkisi gerektirir; hassas çağrılar, önbelleğe alınmış aktarım yetkilendirmesinden bağımsız olarak mevcut insan oturumunu yeniden doğrular. İçerik okumaları ve yazma niyetleri denetim kaydına alınır. Zorunlu niyet kalıcılığı fail-closed (hata durumunda kapalı) çalışır. Dosya içerikleri ve parça yükleri denetim ayrıntılarına yazılmaz.

`OmnitronFileNode`, kimliği doğrulanmış mesh uç noktasıdır. `mesh:` öznesine sahip imzalı bir `service_role` kimliği gerektirir ve yalnızca tiplendirilmiş v1 dosya isteği birleşimini kabul eder; hiçbir zaman keyfi RPC adlarını veya kabuk komutlarını kabul etmez. Kontrol düzlemi eş ucu (peer), aktör kimliğini ad alanına (namespace) ayırır; yükleme makbuzları ve çöp kutusu bu aktöre aittir. Ana düğüm (master), kayıtlı düğüm kimliklerini mevcut `SlaveConnector` üzerinden çözer. İnsan tarayıcı kimlik bilgileri bu dahili uç noktayı çağıramaz. Filo TCP aktarımı, doğrulanmış eş kimliğini servis korumaları ve denetim tarafından kullanılan aynı çağrı bağlamına taşır; eksik kimlik fail-closed olarak reddedilir.

Yükleme kabulü, kaybolan bir yanıtın yeni bir oturum ayırmaması için uzak başlatma isteğinden önce kalıcı hale getirilen, çağıran tarafından oluşturulmuş bir idempotency anahtarına sahiptir. Kopyalama önce sınırlandırılmış bir bildirim (manifest) oluşturur, ardından her seferinde doğrulanmış bir blok aktarır. Alıcı düğüm, kalıcı onayını ilerletmeden önce baytları senkronize eder. Yinelenen çerçeveler yalnızca daha önce onaylanmış içerikleriyle eşleştiğinde kabul edilir. Her bloğu SHA-256 korur; kesinleştirme (commit) işlemi tam hedef özetini (hash) kaydeder. Normal dosya yayını, özel hazırlık (staging) alanından üzerine yazmayan bir bağlantı kullanır; böylece kısmi dosyalar nihai adları altında görünür olmaz. Kaybolan bir kesinleştirme yanıtı, körü körüne yeni bir kopyalama olarak tekrarlanmak yerine kaydedilmiş hedef inode ve makbuzla mutabık kılınır.

Mevcut aktarım, mevcut Netron RPC üzerinden 256 KiB base64 çerçeveleri kullanır. Yaklaşık üçte bir kodlama ek yüküyle sınırlandırılmış bellek ve açık geri basınç (backpressure) sağlar. Düğümler arası baytlar şu anda tarayıcıdan değil, koordine edici arka plan servisinden (daemon) geçer. Doğrudan eşler arası ikili akışlar ve paralel uyarlanabilir aktarım şeritleri mevcut garantiler değil, gelecekteki protokol optimizasyonlarıdır.

Koordinatör, bildirimleri ve ilerlemeyi mevcut arka plan servisi durum deposunda kalıcı hale getirir. Yeniden başlatılan işler **interrupted** (kesintiye uğramış) durumuna geçer ve açıkça Devam Et (Resume) gerektirir. Yeni işler özgün isteklerini kalıcı hale getirir, böylece açıkça Devam Et komutu kesintiye uğrayan planlamayı yeniden deneyebilir. Bu isteğe sahip olmayan eski işler yeni bir kopyalama gerektirir. Halihazırda kaydedilmiş bir arşiv planı, değişen kaynak dosyaları sessizce yeniden yakalamak yerine her zaman kabul edilmiş değişmez anlık görüntüsünü yeniden kullanır. Duraklatma bir sonraki kontrol noktasında geçerli olur; aktarım halindeki blok tamamlanabilir. Mevcut yetki, planlama sırasında ve aktarım blokları arasında yeniden denetlenir. İptal, sonucu bilindiğinde tamamlanmamış hazırlık verilerini kaldırır; halihazırda yayınlanmış dosyaları asla geri almaz. Belirsiz bir kesinleştirme, iptal öncesinde mutabık kılınmalıdır.

Normal **Files** kipinde mevcut hedef dosyaların üzerine asla yazılmaz ve mevcut dizinler kopyalanan ek girdileri alabilir. Kopyalama, işlemsel (transactional) bir ağaç anlık görüntüsü değil, dosya bazlı bir işlemdir: kaynak değişiklikleri ilgili dosyanın sürüm denetiminin başarısız olmasına yol açar ve daha önce tamamlanmış dosyalar yerinde kalır. Bildirim oluşturulduktan sonra değişen bir kaynak dizin, bildirimi canlı bir yansımaya dönüştürmez.

| Sınır | Mevcut değer |
| --- | --- |
| Metin düzenleyici | 1 MiB UTF-8, 8 tarayıcı arabelleği |
| Dizin | 10.000 girdi; sayfa başına 200 |
| Kopyalama bildirimi | 200 seçili kaynak, 10.000 girdi, 32 yol bileşeni |
| Dosya / kopyalama yükü | 100 GiB |
| Eşzamanlı koordinatör işleri | 4 |
| Düğüm başına arşiv hazırlama / geri yükleme | 2 / 2 |
| Eşzamanlı düğüm istekleri / tamamlanmamış yazmalar | 32 / 32 |
| Tutulan işler | 100; temizliği onaylanan tamamlanmış/iptal edilmiş işler yer açar |
| Düğüm yükleme/çöp makbuzları | Her biri 1.000; tamamlanmamış yazmalar ve geri yüklenmemiş çöpler hiçbir zaman otomatik olarak sona ermez |
| Taşınabilir tarayıcı indirmesi | 32 MiB; daha büyük dosyalar için CLI kullanın |

Koordinatör, nihai makbuzları yalnızca bir sonraki imlecini kalıcı hale getirdikten sonra onaylar; bu, yayınlanmış dosyaları silmeden makbuz kapasitesini boşaltır. Tarayıcı ve CLI yüklemeleri başarılı bir kesinleştirme aldıktan sonra onaylanır. Onaylanmamış tamamlanmış/durdurulmuş makbuzlar, günlük (journal) dolduğunda 30 gün sonra geri kazanılabilir. Geri yüklenmiş çöp makbuzları dolduğunda geri kazanılabilir. Geri kazanılabilir kayıt olmadan sınıra ulaşılması açıkça hata verir; dosyalar sessizce temizlenmez. Geri yükleme, günlük onayı başarısız olmadan önce tamamlanmış bir taşıma işlemini özgün dosya sistemi kimliğini kullanarak mutabık kılar; ilgisiz bir hedef ise çakışma olarak kalır. Çöp kutusu, geri yüklenene veya çalışma alanı dışında bir yönetici tarafından ele alınana kadar disk alanı tüketir. Kalıcı silme ve yapılandırılabilir disk kotaları henüz uygulanmamıştır. Çalışma alanını yedekleme sistemi olarak kullanmayın.

Tarayıcı yükleme/indirme ilerlemesi o sayfaya aittir; sayfadan ayrılmak veya sayfayı kapatmak bu işlemleri kesintiye uğratabilir. Düğümden düğüme aktarımlar arka plan servisi tarafından sahiplenilir. Bir tarayıcı yüklemesi yayın yanıtını kaybettiğinde, yeniden denemeden önce görüntülenen makbuzunu inceleyin. Ağ hatasının hiçbir dosyanın yayınlanmadığı anlamına geldiğini varsaymayın.

## Bir dizini arşiv üzerinden kopyalama {#copy-a-directory-through-an-archive}

Tam olarak bir dizin seçin, diğer panelin hedefini belirleyin ve Kopyala'yı açın.
Çıktı kipi açıktır:

| Kip | Sonuç |
| --- | --- |
| **Files** | Normal özyinelemeli kopyalama; her dosya ayrı ayrı yayınlanır |
| **Archive** | Çıkarma yapılmadan hedefte yeni bir arşiv dosyası |
| **Pack & restore** | Aktarılıp doğrulanan, ardından yeni bir hedef klasöre geri yüklenen kaynak arşiv |

Biçim seçici, seçilen düğümlerde yapılan bir yetenek yoklamasının (probe) ardından görünür. Desteklenen bağdaştırıcılar, gerekli kodekler yoklamadan geçtiğinde TAR, gzip/bzip2/xz/Zstandard TAR, ZIP ve 7-Zip biçimlerini kapsar. Arşiv kullanılabilirliği kaynakta denetlenir; geri yükleme ise hedefte de çözücü (decoder) gerektirir. Mevcut hedef yoklaması çalışan bir yerel kodlayıcı/çözücü çifti gerektirir; yalnızca çözücü içeren kurulumlar duyurulmaz. 7-Zip şu anda yalnızca arşiv dosyaları üretir. Biçimler hiçbir zaman dosya uzantılarından çıkarılmaz veya yalnızca çalıştırılabilir bir dosya mevcut olduğu için kullanılabilir olarak gösterilmez. Seçilen arşiv dosya adı biçimin uzantısıyla bitmelidir; geri yüklenen bir klasör ise doğrulanmış düz bir ad kullanır. Yetenekler gözlemlenme zamanlarını gösterir ve ulaşılamayan bir düğümden sonra yeniden denenebilir; normal kopyalama kullanılabilir kalır.

Kaynak, sınırlandırılmış bir bildirimle özel bir anlık görüntü oluşturur, her dosyayı doğrular ve kodlamadan önce ağacı yeniden denetler. Yalnızca normal dosyalar ve dizinler kabul edilir: sembolik bağlantılar, aygıtlar, dışa aktarılan kökler veya korunan yapısal ağaçlar kabul edilmez. Sınırlar 10.000 girdi, 32 yol bileşeni ve hem kaynak hem de kodlanmış baytlar için 100 GiB'dir. Kaynak anlık görüntü depolaması ve kodlanmış veriler, tamamlanana veya iptal edilene kadar disk tüketir. Duraklatma, koordinatör çalışmasını kontrol noktalarında durdurur; bir düğümde halihazırda kabul edilmiş anlık görüntü/geri yükleme işi tamamlanabilir. Etkin yerel arşiv görevleri arka uç devrini (handoff) de engeller; kapatma işlemi günlüğü serbest bırakmadan önce bunları iptal eder ve boşaltır. İptal, temizlik ister ve çözümlenmemiş bir yayını açık kurtarma için korur.

Arşiv dosyaları normal atomik dosya yayın makbuzunu kullanır. Geri yüklenen dizinler özel bir hedef rezervasyonu ve kaydedilmiş dosya sistemi kimlikleri kullanır: mevcut girdiler hiçbir zaman değiştirilmez ve doğrulanmış içerikleri yayınlanırken klasör görünür hale gelebilir. Bu atomik bir ağaç yeniden adlandırması **değildir**. Kuyruk tamamlanmamış yayını işaretler; Devam Et (Resume), başka bir kopyalama başlatmak yerine aynı makbuzu mutabık kılar. Tüketiciler bu klasörü kullanmadan önce **completed** (tamamlandı) durumunu beklemelidir. Arşiv yardımcı programları yalnızca bayt üretir; dosya sistemi yollarını seçmez veya arşiv girdilerini herkese açık dizinlere çıkarmaz. Yolları, uzunlukları ve özetleri (hash) kabul edilen bildirim belirler. Geri yüklenen dosyalar bildirimin temel izin bitlerini korur. Taşınabilir arşiv kodlaması, dosyalar için sahip okuma ve dizinler için sahip okuma/yazma/arama izinlerini sağlarken çalıştırılabilir/grup/genel bitlerini korur; sahiplik, ACL'ler ve genişletilmiş öznitelikler taşınmaz.

Kopyalama veya iptal tamamlanmış ancak kaynak anlık görüntü kaldırma ya da hedef makbuz temizliği onaylanamıyorsa, sonuç **cleanup pending** (temizlik bekliyor) durumuyla tamamlanmış/iptal edilmiş olarak kalır. **Retry cleanup** (temizliği yeniden dene; CLI `files resume`) yalnızca bu temizliği yeniden dener. Aktarımı tekrarlamaz veya hedefin üzerine yazmaz. Bu tür işler temizlik onaylanana kadar tutulur.

## CLI {#cli}

`omnitron files` aynı servisi kullanır. Tüm komutlar genel `--json` kipini destekler. Yerel CLI güvenilir yerel soket kimliğine sahiptir; tarayıcı hesabını devralmaz, bu nedenle aktarım/çöp sahipliği ayrıdır.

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

`files list --after <name> --revision <version>` sonraki dizin sayfasını ister. `files save <path> --from <local-file> --version <version>` denetimli bir kaydetme gerçekleştirir; `--version new` değiştirme yapmadan oluşturur. Başarılı bir `omnitron --json files save` komutu yeni revizyonuyla birlikte dosya meta verilerini döndürür. Sonraki denetimli düzenleme için bu revizyonu kullanın. `files rename <path> --to <root-relative-path> --version <version>` ve `files trash <path> --version <version>` açık bir gözlemlenmiş sürüm gerektirir; yeniden adlandırma hedefi aynı üst dizini korumalıdır. Kurtarma için `files trash-list --root <id>` ve `files restore <trash-id> --node <id>` komutlarını kullanın. `files mkdir <path> --root <id>` bir dizin oluşturur.

`files upload <path> --from <local-file> --root <id>` doğrulanmış parçaları akışla aktarır. `files download <path> --to <new-local-file> --root <id>` yerel olarak hazırlık yapar ve üzerine yazmayı reddeder. Belirsiz bir yüklemenin ardından `files upload-status <id>`, `files upload-finish <id>` ve `files upload-abort <id>` komutları seçili `--node` üzerindeki makbuzu inceler/mutabık kılar. Bitirme (finish) komutu eksik verileri yayınlayamaz; iptal (abort) komutu çözümlenmemiş, kesinleştirme aşamasındaki bir makbuzu göz ardı edemez.

## Tiplendirilmiş API istemcileri {#typed-api-clients}

Kimliği doğrulanmış aynı servis, `@omnitron-dev/omnitron/dto/services` içindeki `IOmnitronFilesService` üzerinden kullanılabilir. `OmnitronFiles` vekil nesnesini (proxy) mevcut kimliği doğrulanmış Netron bağlantınız üzerinden edinin; insan çağrıları Console ile aynı canlı yönetici (admin) oturumunu gerektirir. Dahili mesh uç noktasını doğrudan çağırmayın.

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

Döndürülen iş bir tamamlanma makbuzu değil, bir kabul sonucudur. Duraklatmak, devam ettirmek veya iptal etmek için `transfers` alanını okuyun ve `controlTransfer` kullanın. **completed** durumunu bekleyin ve `cleanupPending` alanını ayrıca inceleyin; `bytes === totalBytes` olması geri yüklemeyi veya yayını doğrulamaz. Yetenekler gözlemden sonra değişebilir; bu nedenle kabul ve yürütme aşamaları seçilen biçimi yeniden doğrular.

| Sözleşme | Anlam |
| --- | --- |
| `FileLocation` | Kayıtlı düğüm, dışa aktarılan kök ve köke göreli yol |
| `FileRoot`, `FileEntry` | Kök politikası ve gözlemlenen meta veri/sürüm; meta veri yetki vermez |
| `FileDocument` | Denetimli kaydetmeler için kullanılan sınırlandırılmış UTF-8 içerik, BOM ve sürüm |
| `FileArchiveCapabilities` | Gözlemlenen düğüm biçimleri, desteklenen çıktı kipleri ve kısıtlamalar |
| `FileTransfer` | Kalıcı aşama, ilerleme, yayın kanıtı, hatalar ve temizlik durumu |

`FILE_ARCHIVE_FORMATS` protokol biçimlerini listeler; bunların bir düğümde kurulu olduğunu iddia etmez. `fileNameError` ve `fileStructureError` tavsiye niteliğinde UI doğrulamasını destekler; düğüm ad, yapı ve yetkilendirme denetimlerini bağımsız olarak uygular.

## Tasarım referansları ve genişletme noktaları {#design-references-and-extension-points}

Etkileşim modeli masaüstü, terminal ve tarayıcı ortamlarındaki temsili yöneticileri karşılaştırır; her dosya yöneticisinin envanterini çıkarma iddiasında değildir.

| Referans | Uygulanan ilke |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) ve [aktarım kuyruğu](https://winscp.net/eng/docs/ui_queue) | Bağımsız bölmeler, açık kaynak/hedef ayrımı, arka plan ilerlemesi |
| [Total Commander](https://www.ghisler.com/featurel.htm) | İki panelli işlemler ve sunucudan sunucuya çalışma |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Verimli klavye gezintisi ve entegre düzenleme |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Sekmeler, hızlı gezinme ve kademeli detay |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Kaynak/hedef netliği ve bağımsız görünümler |
| [File Browser](https://github.com/filebrowser/filebrowser) ve [Filestash](https://www.filestash.app/sftp-client.html) | Gezinme, aktarım ve düzenlemeyi birleştiren tarayıcı çalışma alanı |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Düzenleme sırasında görünür uzak kimlik |

Prism; her biri ayrı kapatma denetimine sahip sekmeler, tablo görüntüleme alanları (viewport), onay iletişim kutuları, tema ve uygulama düzeni sağlar. MUI; tablolar, menüler, içerik haritaları (breadcrumb), duyarlı iletişim kutuları ve erişilebilir denetimler sağlar. CodeMirror, ikinci bir zengin metin düzenleyici yerine geç yüklenen (lazily loaded) kod düzenleme motorunu sağlar. Çalışma alanını eklemek için hiçbir ortak Titan/Prism paketi yeniden derlenmez.

Gelecek çalışmalar v1 sözleşmesinden bilinçli olarak ayrılmıştır: doğrudan kimlik doğrulamalı ikili aktarım, kalıcı tarayıcı yükleme mutabakatı, dizin karşılaştırma/senkronizasyon, özyinelemeli dizinlenmiş arama, yapılandırılabilir çöp kutusu saklama süresi/kotalar, daha zengin önizleme kodekleri ve isteğe bağlı kök başına yetki devredilmiş ajan izinleri. Ajan erişimi, bir sağlayıcı SDK'sına teslim edilen bir yönetici belirteci değil, insan yetkisinin açık bir daraltması olmalıdır. Bkz. [ajan mimarisi](./agents.md) ve [erişim](./access.md).

Etkin arşiv anlık görüntüleri ve geri yükleme görevleri, tamamlanana kadar arka uç devrini engeller. Daemon kapatma işlemi, özel hazırlık deposunu kapatmadan önce bunların alt süreçlerini iptal eder ve boşaltır.
