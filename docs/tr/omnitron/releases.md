---
id: "tr/omnitron/releases"
slug: "/tr/docs/omnitron/releases"
title: "Sürümler ve doğrulama"
description: "Sabitlenmiş proje ve çalışma zamanı commit'lerinden derleyin, artefaktları doğrulayın, bir yığın üzerinde kanıtlayın ve bir kurtarma yolunu koruyun."
locale: "tr"
canonicalId: "omnitron/releases"
canonicalSha256: "a23cd19decdfe9c2"
---

# Sürümler ve doğrulama {#releases-and-verification}

`omnitron release`, bir artefaktı derlemeyi onu dağıtmaktan ayırır. Bir sürüm,
uygulamalarını derlemek için kullanılan **proje commit'ini** ve **Omnitron commit'ini**
kaydeder. Derleme temiz klonlarda çalışır; geçitlerini, artefaktlarını ve
manifest dosyasını saklar.

## Yerel SDK geliştirme ve kayıt defteri dağıtımları {#local-sdk-development-and-registry-deployments}

Çalışma alanınız için [kayıt defterini yapılandırın](../getting-started/package-registry.md#project). Derleme çalıştırıcısına ayrı bir okuyucu tanımlayın. Bir sürüm oluşturmadan önce sabitlenmiş sürümlerin erişilebilir olduğunu doğrulayın.

Tam platform sürümlerini pnpm kataloğunuzda ve bunun sonucunda oluşan kayıt defteri
kilit dosyasında commit'leyin. Yerel bir framework çalışma kopyasıyla
`omnitron sdk init`, tüketici deposu için küçük bir pnpm kancası (hook) hazırlar.
Bu kancayı ve güncellenmiş kilit dosyasını commit'leyin. Kurulu bağımlılıklarını
değiştirmeden önce çalışma ağacındaki uygulamaları durdurun. Tüketici çalışma
alanından:

```sh
omnitron sdk dev /work/framework --stack dev
```

Komut seçilen paketleri derler ve bunların çalışma alanı içe aktarıcıları
genelindeki fiziksel çözümlemesini doğrular. `.omnitron/dev-sdk` altındaki özel
bir profil; normal kurulumlara, test komutlarına ve IDE'lere yerel geçersiz
kılmaları ve pnpm kilidini sağlar. Platformu düzenlerken komutu çalışır durumda
tutun. Kaynak değişikliklerini izler, başarılı derlemeleri bekler, ardından
adlandırılmış yerel yığında izleme politikası etkin olan etkilenmiş çevrimiçi
uygulamaları yeniler. Bir Vite ön yüzü, seçilen paketlerin derlenmiş modüllerini
normal HMR yolu üzerinden sunabilir. Uygulama yeniden yüklemesini kendiniz
yönetmek için `--stack` seçeneğini atlayın. Profili ayrı olarak kurmak için
`--no-watch` kullanın. `omnitron sdk dev --stack dev` ile devam edin. Kaydedilen
seçim kalıcıdır, ancak izleyici bir ön plan sürecidir: komut sonlandığında durur.

Seçimi değiştirmek öncelikle mevcut bağımlılık kurulumunu ve derleme çıktılarını
`OMNITRON_DEV_CACHE` içinde saklar. Bu kurtarma kopyası, uygulama veritabanı
yedeklerinden ayrıdır: `sdk recover` komutunun yeniden derleme veya başka bir
bağımlılık çözümlemesi yapmadan önceki SDK baytlarını birebir geri yüklemesini
sağlar. Önbelleği, bildirilen saklanan bayt miktarı için yeterli alana sahip bir
geliştirme birimine yerleştirin. Seçim zaten etkinken açıkça tetiklenen tek
seferlik bir yeniden derleme veya incelenmiş başlatma da bir kurtarma kopyası
saklar. Bir Turbo önbellek isabeti yine de çıktı dizinindeki dosyaların yerini
alabilir.

Omnitron 0.4.13 sürümünden itibaren her SDK ilerleme satırı bir sonraki aşamayı
adlandırır ve tamamlanan aşamanın süresini toplam geçen süreyle birlikte verir.
Envanter, seçilen dosyaları ölçer. Saklama, bunları kopyalar ve kopyaları kontrol
eder. Doğrulama, özgün dosyaları yeniden kontrol eder ve kurtarma kanıtını
kaydeder. Bildirilen MiB miktarı bağımlılıkları ve üretilen çıktıları kapsar.

Dosya okumaları, girdi kontrolleri ve bağımsız kopyalar sınırlı eşzamanlılıkla
çalışır. Kanıt; içeriği, izin modlarını ve sembolik bağlantıları deterministik
sırada kaydeder. Kopyalama başarısız olursa, özel hazırlama (staging) dizini
kaldırılmadan önce tüm etkin yazıcılar tamamlanır. Kurtarma, dışarıdan yapılan
düzenlemeleri veya sahipliği tespit edilemeyen kesintiye uğramış bir yazma
işlemini reddeder. Kurtarma öncesinde kaynak tüketicilerini durdurun; bir zaman
aşımı, eski bir yazıcının durduğunun kanıtı değildir.

Kasıtlı olarak durdurulmuş bir çalışma ağacı yığını için önce son durdurmanın
altyapıyı koruduğunu doğrulayın. Bu durdurulmuş durum üzerinde yeni bir
başlatma incelemesi alın, ardından özetini (digest) SDK izleyicisine verin:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

İzleyici SDK'yı derler ve bu durdurma için bir başlatma isteği gönderir. İlk
onaylanan uygulama nesilleri SDK makbuzlarını (receipts) oluşturur. Yanıt
kaybolursa yeniden denemeden önce bildirilen durumu inceleyin. Kendi HMR'ını
yöneten uygulamalar (`watch: false`) ayrı olarak raporlanır. Tek bir incelenmiş
başlatma için `--no-watch` ekleyin.

`omnitron --json sdk status` etkin kaynağı ve doğrulanmış içe aktarma sayısını
raporlar. Mevcut makbuzları sahibin güncel nesilleriyle karşılaştırmak için
`--stack dev` ekleyin.
Geliştirme SDK'sını kullanan uygulamaları durdurduktan sonra proje kilit
dosyasındaki dağıtımla eşleşen komutu seçin.

| Proje dağıtımı | Geliştirmeden dönüş | Doğrulama |
| --- | --- | --- |
| npm paketleri | `omnitron sdk registry` | Kurulu sürümler ve SHA-512, dondurulmuş kayıt defteri kilit dosyasıyla eşleşir. |
| Commit'lenmiş SDK arşivleri | `omnitron sdk vendored` | Arşiv Git blob'ları, kilit dosyası özetleri, kurulu paket dosyaları ve geçişli framework bağımlılıkları eşleşir. |

Sürüm derlemelerinde ilgili girdiyi zorunlu kılmak için kök paket manifestindeki `omnitron.release.frameworkInput` alanını `"registry"` veya `"vendored"` olarak ayarlayın. Vendored bir sürüm için tam framework revizyonunu `--omni-commit` ile ve yeniden üretim için kaynak deposunu sağlayın. Derleyici, projeyi kurmadan önce arşivleri kontrol eder. Bir dağıtım geçişi kesintiye uğradıysa `omnitron sdk recover` kullanın.

## Bir artefaktı yeniden derleme {#rebuilding-an-artifact}

Hedefli bir derleme, arka plan servisiyle (daemon) aynı yığın adlarını çözümler.
Temiz çalışma kopyasındaki kayıtlı dizinden `omnitron.stacks.json` dosyasını
okur, ardından ad çakışmalarında önceliğe sahip olacak şekilde ekosistem
dosyasındaki bildirimleri uygular. Artefakt seçimi, veritabanı geçiş programları
ve ağ geçidi statik dosyaları bu çözümlenmiş eşlemeyi kullanır. Geçersiz bir
yığın dosyası derlemeyi durdurur.

Ekosistem yapılandırmasını içeren dizini kaydedin. Derleyici tüm depoyu seçilen
commit'te klonlar ve bu yapılandırmayı kayıtlı yolundan okur. Buradan başlayarak
depo köküne doğru en yakın commit'lenmiş `pnpm-lock.yaml` dosyasını bulur.
Bağımlılık kurulumunun, çalışma alanı derlemelerinin ve geçitlerin sahibi o
kilit dosyasının bulunduğu dizindir. İç içe bir yapılandırma monorepo kilit
dosyasını paylaşabilir. Manifest, bunun göreli yolunu `project.directory` içinde
kaydeder.

Her önyükleme (bootstrap) uygulamasının çalışma zamanı bağımlılığı olarak
`@omnitron-dev/titan` paketini bildirin. Paketleme sırasında derleyici, bunun
herkese açık giriş noktasını kurulu uygulama grafiği içinde çözümler. Yalnızca
bir üst çalışma alanı tarafından sağlanan bir Titan bağımlılığı, arşiv
yazılmadan önce bu kontrolden geçemez.

Depoya işlenmiş kilit dosyaları ve sabitlenmiş paket yöneticisi ile temiz proje
ve framework commit'lerinden derleyin. Temiz bir framework paketindeki derleme
zaman damgası commit zamanıdır; sürüm kaydı ise derlemenin gerçekte ne zaman
çalıştığını kaydeder. Git üst verisi olmayan bir kaynak dışa aktarımı, derleme
damgası için tam Unix saniyesi cinsinden `SOURCE_DATE_EPOCH` sağlayabilir. CI,
bağımsız olarak derlenip paketlenmiş iki arşivin SHA-256 değerlerini karşılaştırır
ve dosya içeriğini ya da çalıştırılabilir iznini değiştirmenin özeti değiştirdiğini
doğrular.

Eşit arşiv özetleri teslim edilen baytları tanımlar. Tek başlarına çalışan bir
süreci tanımlamazlar ya da macOS için derlenmiş yerel bağımlılıkların Linux'ta
çalışacağını kanıtlamazlar. Bir yığını kontrol ederken başlatma makbuzunu ve
hedefin çalışma zamanını kullanın.

### Derleme depolamasını seçme {#choose-build-storage}

Yerel derleyici, sürüm kataloğu, artefakt incelemesi ve temizleme (pruning) aynı
`OMNITRON_RELEASES_DIR` değişkenini kullanır. Bu değişken olmadan sürümler
`$OMNITRON_HOME/releases` (varsayılan: `~/.omnitron/releases`) altında tutulur.
Kaynak çalışma kopyalarını, kurulu derleme bağımlılıklarını, günlükleri ve
artefaktları özel bir diske yerleştirmek için bu değişkeni hem denetleyicinin
hem de CLI'ın ortamında ayarlayın.

Önce bağlanmış bir derleme diskinde dizinleri oluşturun. Örneğin:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Sürüm dizini mutlak bir yol olmalı ve hâlihazırda mevcut olmalıdır. Erişilemeyen
bir disk işlemi başarısız kılar; Omnitron yedek bir bağlama yolu oluşturmaz veya
sistem diskine geri dönmez. Geçici derleme çıktıları, işletim sisteminin geçici
kök dizini altında (`TMPDIR` macOS/Linux'ta, `TEMP`/`TMP` Windows'ta) benzersiz
ve özel bir dizin kullanır. Her alt süreç bu özel dizini alır; normal tamamlanma,
hata ve iptal durumlarında bu dizin kaldırılır. Derleme sürecinin aniden
sonlandırılması geride geçici veriler bırakabilir. Testler Unix soketleri
oluşturduğunda geçici kök yolunu kısa tutun. `--keep-source` kaynak çalışma
kopyalarını korur, ancak geçici dosyaları korumaz.

Depolama seçimi ana makineye aittir. Derleme bazlı ortam geçersiz kılmaları bu
yolları değiştiremez. Dizini değiştirmek mevcut bir kataloğu taşımaz:
artefaktlarını ve kayıtlarını koruyun ve her türlü taşıma işlemini etkin
derlemeler ve dağıtımlarla koordine edin. Çalışan bir denetleyici aynı ayarı
normal, incelenmiş etkinleştirme yoluyla almalıdır.

### Ayrı bir çalışma kopyasını doğrulama {#qualify-a-separate-working-copy}

Her çalışma kopyasında bağımlılıkları, proje tarafından sabitlenen Node hedefini
ve pnpm sürümünü kullanarak kurun. `verifyDepsBeforeRun: error` ayarını koruyun.
Başka bir çalışma kopyasının tüm `node_modules` dizinine verilen bir sembolik
bağlantı, o çalışma kopyasının çalışma alanı durumunu ve bağlantılarını da
yeniden kullanır; yalnızca kilit dosyalarının eşleşmesi bunu bu çalışma
kopyasının kurulumu yapmaz. Bunun yerine paket yöneticisinin
[içerik adresli deposunu](https://pnpm.io/symlinked-node-modules-structure)
paylaşın. Temiz bir çalışma kopyasında projenin bildirdiği kontrolleri normal
şekilde çalıştırın:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Depo gerekli tüm paketleri zaten içeriyorsa kurulum için `--offline` kullanın.
Eksik bir paket, başarısız olmuş bir ön koşuldur. Kilit dosyasını, arşiv
bütünlüğü kontrollerini ve izin verilen derleme betiklerini bozulmadan koruyun.
Altta yatan bir test ikilisini doğrudan çalıştırmak bir hatayı teşhis etmeye
yardımcı olabilir, ancak normal paket yöneticisi giriş noktasının geçtiğini
kanıtlamaz. Yerel (native) bağımlılıklar seçilen Node, işletim sistemi ve
mimariyle eşleşmelidir.

Çalışma kopyası kontrolleri o çalıştırma sırasında mevcut olan dosyaları kapsar.
Bir sürüm için hedeflenen kaynağı commit'leyin ve mevcut derleyiciyi kullanın.
Temiz klonlar oluşturur, dondurulmuş kilit dosyasından kurulum yapar ve
bildirilen geçitler ile artefaktları kaydeder. Vendored framework arşivleri için
tam kaynak revizyonunu ve bunu içeren yerel bir depoyu sağlayın; derleyici
baytlarını yeniden üretir ve doğrular. Yeniden üretim, Turbo önbellek okumaları
devre dışı bırakılmış hâlde, yardımcı üretim/bildirim adımları dâhil olmak üzere
framework'ün bildirdiği `pnpm run build` komutunu çalıştırır. Kısmi bir görev
listesini bunun yerine ikame etmez. Sonuç, uygulama kurulumu veya geçitler
çalışmadan önce commit'lenmiş her arşivin SHA-512 değeriyle eşleşmelidir. Yerel
bir Git deposu desteklenen bir kaynaktır ve push gerektirmez.

Güncel SDK paketi derlemeleri derleyiciyi çalışma alanı kilit dosyasından
çözümler. Geçmişe dönük bir SDK için o revizyonun gerektirdiği derleme
araçlarını yalıtılmış derleyicinin `PATH` değişkeninde tutun. Derleme betikleri
`npx` çağırıyorsa, sabitlenmiş Node.js dağıtımıyla birlikte gelen npm CLI'ını
dâhil edin. Tam sürümü doğrulamadan önce paketin bildirdiği derlemeyi aynı
imajda, aynı `PATH` ve ağ politikasıyla çalıştırın. Tam derlemenin makbuzu
ortaya çıkan artefaktları tanımlar.

Yalıtılmış bir denetleyici dizini, doğrulama kayıtlarını ve çıktılarını çalışan
bir denetleyicinin kayıt defterinden uzak tutar. Deneme için yeni bir dizin
oluşturun, arka plan servisini durdurulmuş hâlde bırakın ve her iki komut için
de aynı dizini kullanın:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

`omnitron.config.ts` dosyasını içeren dizini kaydedin; bu dizin bir monorepo
içinde iç içe yer alabilir. Geçitleri çalışma alanının `package.json`
dosyasındaki `omnitron.release.gates` üzerinden veya mevcut `scripts/gates.mjs`
dosyası üzerinden bildirin, ancak asla ikisini birden kullanmayın. İkisi de
yoksa manifest `not-run` kaydeder; bir artefakt testlerin geçtiğinin kanıtı
değildir. `OMNITRON_HOME` yalnızca denetleyici durumunu yalıtır; test
veritabanlarını, uygulama portlarını veya harici servisleri yalıtmaz. Bunları
projenin kontrolleri için ayrı olarak yapılandırın.

### Paket yöneticisi çözümleme semantiğini koruyun {#keep-package-manager-resolution-semantics}

Denetlenmiş bir sürüm, dondurulmuş kilit dosyasından (lockfile) kurulan üretim bağımlılık grafiğini korur. Derleme yeniden kullanımı; etkin pnpm geçersiz kılma (override) kurallarının, bunların sıralamasının ve yerel geçersiz kılma arşivi içeriklerinin hash değerini hesaplar. Bu nedenle sürüm nitelikli dosyalar, takma adlar (alias), üst pakete özgü seçiciler ve bağımlılık kaldırma işlemleri, başka bir paket yöneticisinin kurallarına dönüştürülmeden aynı derleme kimliğine dahil edilir. Aynı yoldaki arşiv baytlarının değiştirilmesi yeniden kullanımı geçersiz kılar; başka bir geçici yoldaki özdeş bir checkout ise geçersiz kılmaz. Yerel geçersiz kılma arşivleri seçilen çalışma alanı içinde kalmalı ve doğrulanmış baytlarını korumalıdır.

npm ile kurulabilen bir kaynak paketi (source bundle) farklı bir çıktıdır. Desteklediği geçersiz kılma biçimleri daha sınırlıdır. Özellikle, pnpm'deki `parent>child` doğrudan alt bağımlılığı hedeflerken, npm'deki iç içe geçersiz kılma daha derin alt bağımlılıkları da etkiler. Omnitron, etkisini genişletmek yerine desteklenmeyen bir dönüştürmeyi reddeder. Sürüm nitelikli yerel arşivler de denetlenmiş sürüm yolunu gerektirir:

```bash
omnitron release build <project>
```

Bu işlem, seçilen hedef için doğrulanmış kurulu grafiği paketler. Kaynak, kilit dosyası, arşiv veya çalışma zamanı kabul denetimlerini gevşetmez. Bkz. yerel [pnpm geçersiz kılma semantiği](https://pnpm.io/settings/dependency-resolution#overrides) ve [npm paket geçersiz kılma semantiği](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Depo kimliğini kimlik bilgilerinden ayrı tutun {#keep-repository-identity-separate-from-credentials}

Depo adresleri; CLI, Console ve dışa aktarılan bildirimlerde (manifest) genel derleme kökeni (provenance) haline gelir. Kimlik doğrulama için bir Git kimlik bilgisi yardımcısı (credential helper) veya SSH aracısı (SSH agent) kullanın. Sürüm derlemeleri; HTTP kullanıcı bilgisi, parola, sorgu parametresi veya parça (fragment) içeren uzak URL'leri, bu adresleri klonlamadan veya kaydetmeden önce reddeder. Standart SSH kullanıcı adları ve yerel depo yolları desteklenmeye devam eder.

Mevcut, güvenli olmayan veya hatalı biçimlendirilmiş bir bildirim, güvenli bir ret nedeni ile birlikte **invalid manifest** (geçersiz bildirim) olarak raporlanır; tamamlanmamış bir derleme olarak gösterilmez. Katalog, gömülü üretici bildirimleri dahil olmak üzere ham üst verilerini gizli tutar. Kabul denetimi, sabitlenmiş baytlarını değiştirmeden aynı kimlikleri kontrol eder. Doğrulanmış bir orijinal bildirimi geri yükleyin veya kimlik bilgisi içermeyen bir uzak depo ile yeni bir sürüm oluşturun; seçilmiş bir bildirimi düzenlemek özet değerini (digest) geçersiz kılar.

### Bağımsız proje işlemleri {#independent-project-operations}

Bir proje ekibi, CLI üzerinden veya Console'da **Releases → Build** bölümünden bir denetleyici derlemesi gönderebilir. Her ikisi de aynı Netron servisine gönderim yapar. Döndürülen iş kimliği (job ID), işi istemciler genelinde tanımlar. İstemci kapatıldığında iş, denetleyici gözetiminde çalışmaya devam eder.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Kurulu araçları, derleme yuvalarını ve yayınlama desteğini incelemek için `omnitron --json release preflight` komutunu çalıştırın. Console derleme iletişim kutusu da aynı yetenekleri okur ve tek bir özel derleyiciye sahip eski denetleyicilere uyum sağlar. Farklı projeler eşzamanlı olarak derlenebilir. Yinelenen bir gönderim, mevcut iş kimliği ile reddedilir. İşi takip etmek veya iptal etmek için bu kimliği kullanın. Denetleyici varsayılan olarak en fazla iki derleme veya tek CPU'lu bir derleyicide bir derleme başlatır. Örnek (instance) yapılandırmasındaki `releaseBuildConcurrency` ayarını CPU, bellek, disk ve test servisi kapasitesine uygun şekilde belirleyin. Ek projeler gönderim sırasına göre bekler. Kuyruktaki bir işi iptal etmek, kurulum veya yürütme öncesinde onu kaldırır. Çalışan her işin kendi kaynak dizini, günlükleri (log), süreç grupları ve iptal sinyali vardır.

Kuyruktaki ve çalışan işler projenin **Releases** görünümünde listelenir. Genel çalışma alanı, projeler genelindeki etkin işleri gösterir. Operatörler bir işi iptal edebilir. İzleyiciler işin ilerlemesini inceleyebilir. Ortam değişkeni geçersiz kılmaları yönetici (administrator) erişimi gerektirir. İş geçmişi ortam değişkeni adlarını saklar ancak değerlerini hariç tutar. Bir denetleyici yeniden başlatıldıktan sonra nihai bildirim sonucu kurtarır. Tamamlanmamış bir iş kesintiye uğramış olarak işaretlenir ve inceleme için erişilebilir olur. Yeniden denemek için yeni bir gönderim başlatın.

#### Onaylı bir sürümü dağıtın {#deploy-a-qualified-release}

Node yürütülebilir dosyası, ABI ve libc dahil olmak üzere yürütme hedefiyle eşleşen bir makinede derleme yapın. Ön plan `release build` giriş noktası, çalışan bir denetleyiciye sahip olmayan yalıtılmış CI derleyicilerini destekler. Yapılandırılmış, paylaşılan S3 uyumlu bir sürüm deposu, bir derleyici ile denetleyici arasında onaylı sürümleri taşır. Dizin, tüm baytlar ulaştıktan sonra yayınlanır. Mevcut yazıcılar her yükü (payload) SHA-256 ile adresler ve koşullu bir S3 PUT kullanarak format 2 dizinini işler (commit eder). Aynı kimlik altında farklı derlemelere sahip eşzamanlı yayıncılar, kazanan yükün üzerine yazamaz. Aynı derlemenin eşzamanlı ölçümleri mevcut dizinle birleştirilir. Okuyucular, sürümü kurmadan önce her yükü ve bildirimi doğrular.

Format 2 yazımlarını etkinleştirmeden önce paylaşılan bir depoya yayın yapan veya buradan çekme işlemi gerçekleştiren denetleyicileri yükseltin. Mevcut okuyucular format 1'i de kabul eder. Değiştirilmemiş eski bir dizin format 1'de kalır. İçeriğinin güncellenmesi veya bir onarım başlatılması, doğrulanmış bir format 2 anlık görüntüsü yayınlar. Halihazırda kurulu uygulamalar yerel seçimlerini kullanır. S3 uç noktası koşullu PUT işlemlerini ve güçlü ETag'leri (strong ETag) desteklemelidir.

```bash
# On a controller running on the build target
omnitron --json release build example --for test --publish --detach
omnitron release job <job-id> --follow

# On the deployment controller
omnitron --json stack check-release example test <release-id>
omnitron --json stack prepare-release example test <release-id>
omnitron stack start example test --release <release-id>
omnitron stack progress example test
omnitron --json release status example
```

Denetleyici yapılandırılmış bir hedef bildirdiğinde, **Releases → Build a release** seçeneği **Publish verified build to shared store** imkanını sunar. Her iki istemci de aynı işi gönderir. Yayınlama, tüm kapılar (gate) geçildikten ve istenen yapıtlar (artifact) derlendikten sonra başlar. Nihai alındı, dizinin SHA-256 özetini içerir. Bir denetleyici yanıtı kaybederse, işi inceleyin ve tamamlanan derlemeyi uzlaştırmak için `release push <id>` komutunu kullanın. Yalıtılmış bir derleyici yine de bir ön plan derlemesi çalıştırabilir ve denetlenmiş dizinini yapılandırılmış bir makineden `release push` ile yayınlayabilir.

**Releases → Deploy** ve yığının (stack) sürüm iletişim kutusu, bir katalog seçimini veya tam bir sürüm kimliğini kabul eder. İlk kontrol salt okunurdur. **Fetch and verify**, eksik bir sürümü denetleyici kataloğuna aktarır ve hedef kabulünü tekrarlar. Hazırlık aşaması, yerel bir yığın için kurulu arşivleri de hazırlar (stage). Aynı eksik sürümü isteyen farklı yığınlardaki operatörler indirmeyi paylaşır. Tamamlanmamış bir yerel dizin inceleme için bozulmadan bırakılır. Açık bir `stack start --release` komutu, yapılandırılmış deponun kendisinden getirme işlemi yapabilir. Otomatik sürdürme (resumption), kurulu seçimi kullanır.

Başlatma sırasında etkileşimli CLI ve Console; seçilen proje, yığın ve sürüm için değişen düğüm (node) ve uygulama gözlemlerini gösterir. Yürütme devam ederken iletişim kutusu yığını açabilir. Tamamlanmış bir aktarım veya erişilemeyen bir ilerleme akışı başlatma işlemini sonlandırmaz. Dağıtımın ardından başlatma alındılarını ve uygulama hazırlık durumunu inceleyin. Geri alma (rollback), aynı kabul ve başlatma işlemleri aracılığıyla önceki doğrulanmış sürümü kullanır. Bir migrasyon kalıcı verileri değiştirdiğinde veritabanı uyumluluğunu kontrol edin ve yığına özgü bir kurtarma noktası saklayın.

Derleme yuvaları ve dağıtım kiraları (deployment lease) farklı kaynakları korur. Ayrık düğümlerde projeler bağımsız olarak dağıtılır. Değişmez (immutable) dağıtımlar, paylaşılan bir düğümde tanımlanmış bir yazıcı için beş dakikaya kadar bekler. Yığın bildiriminde `settings.deploymentLeaseWaitSeconds` değerini 0 ile 1800 arasında ayarlayın. Sıfır değeri çakışmayı (contention) hemen bildirir. `stack progress` komutu ve Console dağıtım görünümü, meşgul düğümü ve onu tutan yığını gösterir. Bekleme sırasında edinilmiş diğer düğümler serbest bırakılır. Çakışma sonrasında ilk değişiklikten önce yeni bir kabul denetimi yapılır. Çözümlenmemiş bir uzak komut inceleme gerektirir. Değişmez bir dağıtımın kiralarını edinebilmek için tüm hedef düğümlere erişilebilir olmalıdır.

Kontrol düzlemi tasarımı, paylaşılan ana makineler (host) için sahiplik sınırlarını ve hata senaryolarını açıklar. [Çok projeli dağıtım denetimi ve tasarımı](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrasyon kökenini inceleyin {#inspect-migration-provenance}

Bir uygulama yapıtı, sahip olduğu Git paketini `artifacts[].packageSource` alanında kaydeder. `migrations` eşlemesi izlenen migrasyon dosyalarını tanımlar; `migrationPrograms` ise dosya adlarında `migrations` geçmeyen kayıtlar (registry) dahil olmak üzere açıkça bildirilen giriş modüllerini tanımlar.

Bildirilen her giriş; kaynak yolunu, Git blob'unu ve SHA-256 özetini; ayrıca fiili paketlenmiş kapanımdan (packed closure) alınan derlenmiş yolu ve SHA-256 özetini kaydeder. Derleyici, dağıtımla aynı veritabanı sahipliğini ve yığın geçersiz kılmalarını kullanır. `--for <stack>` ile yalnızca o yığının bildirimlerini kaydeder. Seçili bir yığın olmadığında yapılandırılmış yığınları birleştirir ve çakışan bağlamaları reddeder. Uygulama veya migrasyon kodunu çalıştırmadan fiziksel dosyaları ve commit edilmiş kaynak baytlarını doğrular.

Program kökeni (provenance), bir veritabanında hangi migrasyonların çalıştırıldığını kanıtlamaz ve içe aktarılan her kaynak dosyanın envanterini çıkarmaz. Bir migrasyon eklendiğinde kayıt değişebilir; parmak izi, değişmez migrasyon dosyası eşlemesinden ayrıdır. Uygulanan migrasyon gövdelerini veritabanı geçmişiyle karşılaştırmaktan paylaşılan Kysera çalıştırıcısı sorumlu olmaya devam eder. İçe aktarılan uygulamalar üreticinin kayıtlarını korur. Eski bir yapıtta eksik kayıtlar **bilinmiyor** (unknown) anlamına gelir ve boş bir migrasyon dosyası eşlemesi, migrasyon programlarının yokluğunu kanıtlamaz.

### Bir arşivi çalıştırmadan inceleyin {#inspect-an-archive-without-running-it}

Araçların derlenmiş modülleri, yerel ikili dosyaları (native binary) veya statik varlıkları çevrimdışı olarak incelemesi gerektiğinde genel `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın:

```ts
import { inspectReleaseArtifact } from '@omnitron-dev/omnitron/release-archive';

const inspected = await inspectReleaseArtifact(releaseId, 'api', {
  files: [
    { path: 'dist/native/service' },
    { path: 'dist/native/asset.json', includeContents: true },
  ],
});
if (inspected.manifestSha256 !== trustedManifestSha256) {
  throw new Error('Release differs from the trusted selection');
}
```

`trustedManifestSha256` değerini, incelenen depodan bağımsız olarak gözden geçirilmiş sürüm seçiminden edinin. Sonuç; tüketici yapıtını, orijinal üreticisini ve hedefini, doğrulanmış kapanımı (closure) ve istenen her dosyanın boyutunu ve SHA-256 özetini içerir. Varsayılan depo `releasesRoot` ile geçersiz kılınabilir.

İnceleme işlemi; sürüm yüklemeyi, sınırlı arşiv çıkarmayı ve tam kapanım doğrulamasını yeniden kullanır. İnceleme makinesinden farklı bir hedefi kabul eder ve hiçbir zaman uygulama kodunu içe aktarmaz, bir sahip (owner) başlatmaz veya bir kurulum kaydetmez. İstenen dosyalar fiziksel normal üyeler (regular member) olmalıdır. Hash hesaplama akış (stream) halinde yapılır; `includeContents` seçildiğinde dosya başına en fazla 4 MiB ve istek başına en fazla 16 MiB içeriğe izin verilir. Başlatma girişine ek olarak en fazla 64 dosya istenebilir. Özel geçici kopyalar hem başarı hem de başarısızlık durumunda silinir. Mevcut tam ağaç doğrulayıcısının kaynak sınırları geçerliliğini korur.

Bu işlem; dağıtım iznini, geçilen sürüm kapılarını, uygulama davranışını veya migrasyon güvenliğini değil, güvenilen bildirime göre bütünlüğü kanıtlar. Kayıtlı bir derlenmiş başlatma, kapanım veya hedef içermeyen eski bir arşiv reddedilir. Paylaşılan yükleyici seçilen sürümdeki tüm arşivleri doğrular; dolayısıyla eksik veya bozuk bir kardeş yapıt da incelemenin reddedilmesine yol açar.

### Çalıştırma hedefini eşleştirin {#match-the-execution-target}

Denetlenmiş bir uygulama arşivi; derlenmiş kodunu, üretim bağımlılıklarını, kurulu isteğe bağlı paketlerini ve çözümlenmiş eş (peer) bağımlılıklarını içerir. Arşivi hedef işletim sistemi, mimari, Node ikili dosyası ve libc ile derleyin. `omnitron release show <release>` ve **Releases → Built with** hedefi görüntüler. Daha eski manifestler *Target not recorded* ifadesini gösterir. JSON çıktısı ayrıca Node çalıştırılabilir dosyasının özetini (digest) de içerir.

Uygulama, kendi tam SDK'sının ve önyükleme (bootstrap) bağdaştırıcısının sahibidir. Yerel ve uzak kurulumlar aynı arşivlenmiş bağımlılık grafiğini korur: paket baytları, eş bağımlılıklar, isteğe bağlı bağımlılıklar ve modül kimlikleri derleme tarafından kabul edilenlerle aynı kalır. Bağımsız olarak güncellenen bir sahip (owner), süreç denetimini ve birebir Node çalıştırılabilir dosyasını sağlar; uygulamanın Titan veya Omnitron paketlerinin yerini almaz. Uygulama SDK commit'i ile sahip commit'i ayrı kimliklerdir ve farklı olabilirler.

Her iki yol da aynı sınırlı arşiv çıkarma ve kapanış (closure) doğrulamasını kullanır. Çalıştırmadan önce arşiv özetini (digest) ve boyutunu, derlenmiş başlatma giriş noktasını, özel paket grafiğini, tam yükü (payload), hedefi ve izin verilen Node seçeneklerini doğrularlar. Denetlenmiş teslimat, bağımlılık kurmadan veya grafiği yeniden bağlamadan çevrimdışı çalışır. Bir uyuşmazlık işlemi nedeni ile birlikte reddeder; kurulu bir arşivi değiştirmek yerine gereken hedef için yeniden derleyin veya bildirilen girdiyi onarın.

Uzak kabul (admission) ve denetlenmiş teslimat aynı kimliği doğrulanmış yerel (native) sahip yoklamasını (probe) kullanır. Bu yoklama; kayıtlı denetleyiciyi (supervisor), canlı süreci, mühürlü çalışma zamanını ve özel Netron yerleşik çalıştırma protokolü 1'i doğrular. Yoklama, hedefi denetleyiciden ve SSH oturum açma kabuğundan bağımsız olarak sahibin gerçek Node çalıştırılabilir dosyasıyla ölçer. Kabul aşaması; platform, mimari, Node sürümü, yerel ABI, çalıştırılabilir dosya SHA-256 değeri ve libc'yi her bir yapıtın (artifact) üreticisiyle karşılaştırır. Eşleşen bir framework commit'i bu kanıtın yerini tutamaz; farklı framework commit'leri geçerlidir.

Alıcı arka uç, çıkarıcıyı (extractor) kendi onaylı çalışma zamanından sağlar; sahip ise çalıştırma bağlamasını (execution binding) sağlar. Teslimat, kayıt ve başlatma öncesinde sahip kimliği (Owner ID), PID ve denetleyici dönemi (epoch) kontrol edilir. Bilinmeyen bir protokol, bağlı daemon veya değişmiş bir izin (grant) işlemi reddeder. Bu kontroller mevcut rol ve alıcı çitleme (recipient-fencing) gereksinimlerini korur; düğümler arası bir işlem (transaction) değildirler. Daha eski bir sahip, daha yeni başlatma makbuzu (launch-receipt) yeteneklerini talep etmeden kendi uygulamasının uyumlu SDK'sını çalıştırabilir.

İsteğe bağlı `NODE_OPTIONS=--max-old-space-size=<MiB>` ayarı arşivde kaydedilen değerle eşleşmelidir. Ek modül yolları, yükleyiciler (loaders) ve ön yüklemeler (preloads) onaylanamaz. Başlatma sonrasında sahip; uygulama giriş noktasını, çalışma zamanını ve kurulu dosya ağacını doğrular. Başlatma makbuzu, CLI ve Console'un teslimat geçmişini bir sürecin fiilen çalıştırdığı sürümden ayırt etmesini sağlar.

### Kayıp bir yanıt sonrasında uzak başlatmayı yorumlayın {#remote-start-evidence}

Kesintiye uğrayan bir bağlantı iki ayrı soru bırakır. Alıcı düğüm uygulamayı başlattı mı? Denetleyici hangi sürümün çalıştığını doğrulayabiliyor mu? Başlatmayı tekrarlamadan önce alıcının başlatma makbuzunu, çevrimiçi uygulama sayısını ve uygulama sağlığını kontrol edin.

Denetleyici, bir SSH yanıtı kaybolduktan sonra alıcının kapsamlandırılmış tanılama bilgisini okuyabilir. Bekleyen bir sonucu, zaman aşımını, kaybolan bir daemon bağlantısını ve değişen bir yapılandırmayı ayırt eder. Kısmi bir başlatma, çevrimiçi uygulamaların sayısını içerebilir. Ham CLI çıktısı alıcı düğümde kalır.

Tamamlanmamış tek kontroller ilk Docker sağlık yoklamaları olduğunda sağlama (provisioning) işlemi iki dakikaya kadar bekleyebilir. Uygulama kurulumundan önce aynı kapsayıcı (container) kimliklerini ve tam sağlama sonucunu kontrol eder.

### Yerel bir yığını sabitleyin {#pin-a-local-stack}

Yerel bir yığın (stack), uygulama kodunu geliştirici çalışma kopyasından (checkout) ayrı tutabilir. Seçili sürümü, gelecekteki başlatmalar için kullanılan arşivi ve manifesti tanımlar. Kayıtlı projenin yapılandırması yine de çalışma dizinlerini, ortamı, veri konumlarını ve altyapıyı sağlar. Hiçbir zaman bir sürüm seçmemiş olan bir yığın, çalışma ağacından başlatılmaya devam eder.

Kabul aşaması, yapılandırmanın kaynak girdilerini sürüm commit'i ile karşılaştırır. Göreli içe aktarmalar (relative imports) aynı depodaki herhangi bir yerdeki kardeş yapılandırmalara veya paylaşılan dosyalara ulaşabilir; bu dosyalar ve gönderilen yapılandırma dizinleri kontrole dahil edilir. Kullanılan bir sembolik bağlantı ve çözümlenen hedefinin her ikisi de kontrole katılır: yalnızca bağlantıyı değiştirmek, mevcut baytları özdeş olan başka bir yapılandırmayı sessizce seçemez. Dizin yollarındaki bağlantılar da dahil olmak üzere kullanılan her bağlantı izlenmelidir (tracked); çözümlenen hedefi aynı deponun içinde kalmalı ve yoksayılan (ignored) bir kaynak girdi olmamalıdır. Aynı kurallar gönderilen yapılandırma dosyaları tarafından kullanılan bağlantılar için de geçerlidir. İzlenmeyen veya depo dışına taşan bağlantılar, yoksayılan hedefler, depo dışından içe aktarılan kod ve kendi doğrulanmış bağlaması olmayan bir Git alt modülü (submodule) içindeki kaynaklar kabulü reddeder.

Bir girdi envanteri hatası hazırlığı durdurur; kontrol edilen dosya kümesini sessizce daraltmaz. Yapılandırma tarafından açıkça okunan makineye özgü gizli bilgiler (secrets) gibi olağan yoksayılan çalışma zamanı dosyaları, baytları sürüm commit'ine göre doğrulanmayan çalışma zamanı girdileri olarak kalır. Bu istisna, yoksayılan içe aktarılmış kodu veya kullanılan bir sembolik bağlantının yoksayılan hedefini kabul edilebilir kılmaz. Bir kaynak makbuzu, güvenilir yapılandırma kodunun okuyabileceği her harici dosyayı veya hizmeti onaylamaz.

1. Proje sürümünü yerel çalıştırma hedefi için derleyin. Her uygulamanın paketlenmiş bir giriş noktasına ve eksiksiz bir üretim bağımlılık grafiğine ihtiyacı vardır. Önyükleme (bootstrap) uygulamaları kendi uyumlu Titan ve Omnitron bağdaştırıcılarını çözümlemelidir. Varsayılan olarak paketlenmiş önyükleme dosyası `dist/bootstrap.js` şeklindedir. Paketi içinde farklı bir derlenmiş JavaScript dosyası seçmek için uygulamanın `releaseEntry` ayarını belirleyin.
2. `omnitron --json stack prepare-release <project> <stack> <release>` komutunu çalıştırın. Hazırlık aşaması arşivleri doğrular ve bunları özel bir dizinde hazırlar (stage). Yığın trafik sunarken çalıştırılabilir. Başarılı bir hazırlık `prepared: true`, `ok: false`, `state: "requires-stop"` bildirebilir. Dosyalar hazırdır, ancak etkin uygulamalar hâlâ önceki kodu kullanmaktadır. Bağımsız sahipliğe sahip yerel bir yığın için `declarations: "refresh-required"`, denetleyicinin koruma (preservation) incelemesini yapabilmesi için bu özel adaydan bildirimlere (declarations) ihtiyaç duyduğu anlamına gelir. Bir yönetici, mevcut dağıtım hizmet verirken `omnitron topology refresh <project> <stack> --release <release>` komutunu çalıştırır. Uygulama bazlı yakalama hatalarını inceleyin. Kabulü tekrar kontrol edin ve durdurmayı planlamadan önce gerçek kaynakları gözden geçirmek için `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` komutunu çalıştırın. Durdurma gerektiren bir yerleştirme hâlâ bu durumu raporlamaya devam eder.
3. `omnitron --json stack status <project> <stack>` çıktısından mevcut seçimi kaydedin ve bir uygulama bakım penceresi üzerinde anlaşın. Veritabanlarını ve diğer yığın kapsayıcılarını çalışır durumda tutmak için `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` komutunu inceleyin, ardından aynı modu `--review <digest>` ile çalıştırın. Bu işlem uygulamaları durdurur, otomatik devam etmeyi devre dışı bırakır ve altyapı sahipliği ile seçili sürümü korur. İlerlemeden önce her durdurma makbuzunu onaylayın. `--keep-infrastructure` bayrağını yalnızca gözden geçirilen plan kapsayıcı kaldırmayı içeriyorsa çıkarın. Kurtarma için önceki sürümü veya çalışma ağacını erişilebilir tutun.
4. `omnitron stack start <project> <stack> --release <release>` komutunu çalıştırın. Uygulama hazırlığını ve kaynağa özgü sağlık kontrollerini doğrulayın. Denetleyici kurtarması da dahil olmak üzere sonraki yalın bir başlatma aynı manifesti seçer. Proje yeniden yüklemeleri fiziksel sürüm girişini korur.

Denetleyici, seçilen kimliği (ID) ve manifest SHA-256 değerini SQLite içinde saklar. Tanımları değişirken sahip uygulamaları çitlenmiş (fenced) halde tutar. Geçiş sırasında sahip bir onay (acknowledgement) kaybederse, işlemi tamamlamak için açık bir başlatma komutu vermeden önce yığını inceleyin. Değişmiş veya eksik sürüm içerikleri başlatmayı engeller.

Denetleyici çökme kurtarmasını test etmeden önce yeni nesil için `execution.recovery.status` değerinin `ready` olduğunu kontrol edin. Bir uygulamayı durdurmak veya başlatmak önceki sertifikayı geçersiz kılar. Bir sonraki sertifikadan önce gerçekleşen bir çökme, yerleşik sahibin uygulamalarına hizmet vermeye devam etmesine ve denetleyicinin (supervisor) uzlaştırma (reconciliation) beklemesine neden olur. Bkz. [Arka uç çökmesinden sonra kurtarma](./backend-handoff.md#recovery-after-a-backend-crash).

Geri almak (rollback) için etkilenen uygulamaların durduğunu doğrulayın ve önceki sürüm kimliğiyle aynı başlatma komutunu çalıştırın. Özgün kaynak çalışma ağacı idiyse `omnitron stack start <project> <stack> --working-tree` komutunu kullanın. Bu seçim sonraki yeniden başlatmaları etkiler. Veritabanı geçişleri (migrations), harici yazma işlemleri ve kesinti sırasında gelen olaylar kendi uyumluluk ve kurtarma planlarını gerektirir. Bir kod geri alması bu verileri geri yüklemez.

Yerel bir sabitleme (pin), macOS veya Linux üzerinde bağlı bir bağımsız çalıştırma sahibini ve derleme sırasında kaydedilmiş Node çalıştırılabilir dosya özetini gerektirir. Başka bir denetleyiciye ait bir tahsis (allocation), sürümünü o denetleyiciden alır. Değiştirilebilir bir çalışma ağacı statik dizini sunan yerel bir ağ geçidi (gateway) bu sürüm seçimini kullanamaz. Arşiv dışındaki bir betiğe veya sembolik bağlantıya dayanan bir uygulamanın sabitlenebilmesi için önce bu bağımlılığı paketlemesi gerekir.

### Yerel bir yığının uygulamalarını değiştirme {#changing-a-local-stacks-applications}

Yerel bir yığına uygulama eklendiğinde veya yığından uygulama kaldırıldığında aynı sürüm hazırlığı, gözden geçirilmiş durdurma ve açıkça başlatma adımlarını izleyin. Sabitlenmemiş bir geliştirme yığını da kayıtlı yapılandırmasıyla aynı sahip sözleşmesini kullanır. Sahip, `stoppedStackReconciliation@1` yeteneğini bildirmelidir. CLI `stack prepare-release` komutu ve Console'un sürüm kabul ekranı, tutulan kayıtlardan hangilerinin emekliye ayrılacağını gösterir. Daha eski bir sahip, seçilen sürüm değişmeden önce gerekli sahip yükseltmesini raporlar.

1. Önceki yapılandırmayı, sürümü ve veri kurtarma planını saklayın. İçe aktarılan tüm uygulamalar için eksiksiz üretici arşivleri dahil olmak üzere yeni yapılandırmayı ve sürümü hazırlayın. Paylaşılan bir worker betiğinin karması (hash) tek başına içe aktardığı SDK'yı sabitlemez.
2. **Eski yığının tamamının** durdurulmasını gözden geçirin ve tamamlayın. Tutulan envanter, hedef yapılandırmadan halihazırda kaldırılmış uygulamaları da içerir. Veritabanlarının ve diğer konteynerlerin kalması gerektiğinde `--keep-infrastructure` kullanın.
3. Yeni sürümü açıkça başlatın. Sahip, tam olarak durdurulmuş nesilleri doğrular, geçerliliğini yitirmiş kaynak izlemelerini sonlandırır, tutulan tanımları günceller ve hedef grafiğin dışındaki kayıtları emekliye ayırır. Ardından normal bağımlılık sıralı başlatmayı kabul eder. Günlükler, yapıtlar ve altyapı korunur.
4. Her uygulamanın gözlemlenen sürümünü ve sağlık durumunu doğrulayın. Bir denetleyici kesintisinden sonra gerçek sahip durumunu inceleyin ve seçilen başlatmayı açıkça yeniden deneyin. Soğuk kurtarma aynı SQLite seçimini okur. Önyükleme ve otomatik devam etme, tutulan uygulamaları hiçbir zaman kendi başına kaldırmaz.

Geri alma için geçerli yığını durdurun, önceki yapılandırmayı geri yükleyin ve önceki sürümünü açıkça seçin. Daha önce emekliye ayrılmış kayıtlar, o özgün mühürlü yapıtlardan oluşturulur. Bayat bir plan, onaylanmamış bir işlem çıkışı, tamamlanmamış bir operasyon veya başarısız bir kalıcı yazma geçişi engeller; başarılı bir kaldırma olarak değerlendirilmez.

Böylece paylaşılan hizmetler yığını mühürlü üretici grafiğini korurken ayrı bir geliştirme yığını HMR sağlayabilir. Mevcut karma bir yığını bölmek yine de o eski yığına ait tüm uygulamaların gözden geçirilmiş tek bir durdurmasını gerektirir. Bu işlem uygulama bazında kalıcı genel durdurma veya kaynak seçimi sağlamaz ve etkilediği paylaşılan hizmetler gözden geçirilmeden tüm yığının değiştirilmesini güvenli hale getirmez.

### Geliştirme modu ve seçilen sürüm {#development-mode-and-a-selected-release}

Yerel bir yığın kayıtlı çalışma ağacını ya da seçilen bir sürümü çalıştırabilir. Yerel bir ana bilgisayar, `cwd` olarak kullanılan bir proje çalışma kopyası (checkout) ve `watch: true`, çalışan kodun o çalışma kopyasından geldiği anlamına gelmez. Her uygulamanın gözlemlenen sürüm kimliğini ve giriş noktasını inceleyin. Paketlenmiş statik bir web sunucusu Vite çalıştırmaz veya HMR sağlamaz; çalışma kopyasını düzenlemek o sunucuyu güncelleyemez.

Mevcut kalıcı seçim **tüm yığın** için geçerlidir. `stack start --working-tree`, sonraki başlatmaları yığındaki tüm uygulamalar için değiştirir ve o yığının gözden geçirilmiş bir durdurmasını gerektirir. `project reread` seçilen sürümü korur. Şu anda çalışma ağacı ile sürüm kodu arasında uygulama bazında kalıcı bir geçiş yoktur. Bunu taklit etmek için kurulu bir yükü değiştirmeyin veya bir sahip girişini özel olarak yeniden tanımlamayın: bu durum seçimi atlar ve kurtarma sırasında kaybolabilir.

Güvenilir bir uygulama bazında geçiş, başlatma, yeniden okuma ve tanılamada aynı kalıcı kaynak seçiminin yanı sıra yalnızca seçilen uygulamalarla sınırlı bir sahip geçişi gerektirir. Diğer işlem kimliklerini korumalı, bir denetleyici kesintisinden sağ çıkmalı ve geri alma için önceki kaynağı saklamalıdır. Bu sözleşme uygulanıp doğrulanana kadar, paylaşılan bilimsel hizmetler veya üretim hizmetleri içeren bir yığın, önyüz düzeltmesi olarak geliştirme moduna geçirilmemelidir.

### Başka bir projeden uygulama kullanma {#use-an-application-from-another-project}

Bir tüketici, bağımsız olarak derlenmiş bir üretici sürümünden tek bir uygulamayı sabitleyebilir. Üretici sürümü denetleyici sürüm deposunda halihazırda mevcut olmalıdır. Kimliğini ve tam `manifestSha256` değerini `omnitron --json release show <release-id>` ile alın; Console aynı özeti **Releases → Built with → Manifest SHA-256** altında gösterir. Her iki değeri de tüketici yapılandırmasına kaydedin:

```ts
{
  name: 'collector',
  releaseFrom: {
    release: producerReleaseId,
    manifestSha256: producerManifestSha256,
    app: 'feed',
  },
  env: { CAPTURE_MODE: 'continuous' },
}
```

Tüketiciyi olağan `omnitron release build` komutuyla derleyin. Bu komut üretici kapılarını, arşiv boyutunu ve özetini, dondurulmuş girişi, paket kaynağını ve yürütme hedefini kontrol eder. Bu kayıtlara sahip olmayan eski bir arşiv içe aktarılamaz. Bir tüketici takma adı (alias), yığındaki uygulama adını değiştirir; arşivi yeniden derlemez veya üreticinin SDK'sını değiştirmez. Tüketici, üreticinin tam bildirim (manifest) baytlarını ve arşivini taşır; bu nedenle bağımsız üretici sürümü daha sonra depodan kaldırılsa bile kendi kendine yeterli kalır. İç içe içe aktarmalar her üretici referansını ve bağımsız kapı sonuçlarını korur.

**Releases → Artifacts** içinde bir uygulamanın kaynağını genişleterek üretici deposunu ve commit'ini, SDK commit'ini, hedefini ve bildirim zincirini görün. CLI metni ve JSON çıktısı aynı uygulama bazlı kökeni gösterir. Tüketicinin üst düzey kaynak alanları yine kendi derlemesini açıklar. Bunlar kaydedilmiş derleme girdileridir; geçerli başlatma gözlemleri **Deployment state** içinde kalır.

İçe aktarılan uygulamalar şu anda doğrulanmış **yerel** sürüm kurulumunu kullanır. Tüketici sürümünü yukarıda açıklandığı gibi hazırlayın ve seçin. Üreticinin Node yürütülebilir dosyası, ABI'si ve platformu yerel yürütme sahibiyle eşleşmeli; kendi bağdaştırıcısı ve bağımlılıkları arşivin içinde kalmalıdır. Varsayılan çalışma dizini kurulu pakettir. Açıkça belirtilen bir `cwd`, harici değiştirilebilir verileri adlandırabilir; ancak bir geliştirme çalışma kopyasından çalışma zamanı kodunu veya bağımlılıkları yeniden dahil etmemelidir. Bir `releaseFrom` girdisi ayrıca `bootstrap`, `script`, `releaseEntry`, `releaseRoot` alanlarını geçersiz kılamaz veya bir izleyici etkinleştiremez.

Hazırlık, üretici önyüklemesini çalıştırmadan kodu doğrular. Ön koşul ve topoloji ayrıntıları, bildirimi normal uygulama yaşam döngüsü aracılığıyla erişilebilir olana kadar bilinmez; çözümlenemeyen bir içe aktarma açıkça raporlanır. Seçilen bir sürüm değiştirilirken, geçiş denetimleri gerçek üretici paketini ve mevcut geçiş dosyalarını karşılaştırır. Eksik önceki köken bilgisi veya değiştirilmiş uygulanmış geçişler güncellemeyi engeller.

İçe aktarılan bir uygulamanın uzak dağıtımı, sağlama veya kayıt değişikliklerinden önce reddedilir. Üretici tarafından yakalanmış dağıtım bildirimleri ve uyumlu bir uzak sahip gerektirir; yerel bir içe aktarma bu yetenekleri sağlamaz. Daha eski yerel sahipler doğrulanmış paketi başlatma makbuzu bildirmeden çalıştırabilir. Seçilen sürüm ve incelenen dosyalar yararlı kanıtlar olmaya devam eder, ancak hiçbiri onaylanmış bir geçerli işlem kimliği olarak sunulmaz.

### Yerel bir Docker hizmetinde sürüm yapıtı bağlama {#mount-a-release-artifact-in-a-local-docker-service}

Bir ağ geçidi gibi bir hizmet, bir uygulama yapıtında gönderilen dosyalara ihtiyaç duyduğunda `infrastructure.artifactVolumes` kullanın. Örneğin bir ağ geçidi, `web` adlı sabitlenmiş bir uygulamanın `dist/public` dizinini sunabilir:

```ts
infrastructure: {
  services: {
    gateway: { ports: {}, env: {}, docker: { image: gatewayImage } },
  },
  artifactVolumes: {
    website: { service: 'gateway', app: 'web', directory: 'dist/public', target: '/srv/site' },
  },
}
```

`web` uygulamasını `apps` içinde bildirin. Dosyalarını ağ geçidi sunduğunda ve yığının bir web işlemi başlatmaması gerektiğinde `enabled: false` olarak ayarlayın. Sürüm oluşturucu referans verilen yapıtı dahil eder, bağlama bildirimini denetler ve bildirilen tüm geçiş programlarını kaydeder. İlk tüketici sürümünü derlemek için çalışan bir yığın veya mevcut bir tüketici kurulumu gerekmez.

Yığını başlatmadan önce tüketici sürümünü hazırlayın ve seçin. Omnitron kurulu yükü doğrular ve dizinini `target` konumuna salt okunur olarak bağlar. CLI ve Console'daki yığın tanılaması, hâlâ seçim bekleyen uygulamayı, hizmeti ve hedefi adlandırır. Topoloji, yapıtı kurulmadan önce de bildirilen hizmeti gösterebilir.

### Çalışan uygulamanın kökenini okuma {#read-the-executing-applications-origin}

Paketlenmiş bir uygulama, kalıcı çıktısını başlatılması için kabul edilen baytlarla ilişkilendirmek üzere genel `@omnitron-dev/omnitron/runtime` giriş noktasını kullanabilir. Normal Omnitron önyüklemesi, istekli (eager) sağlayıcılar başlatılmadan önce Titan bağımlılık enjeksiyonu aracılığıyla `RUNTIME_CONTEXT` sağlar. Bu durum Titan'ın kendisine Omnitron bağımlılığı eklemez.

`InstalledRuntimeContext` iki açık duruma sahiptir:

| Durum | Anlamı | Uygulama davranışı |
| --- | --- | --- |
| `verified` | Derlenmiş giriş, kurulu yük, SDK bağlaması, Node yürütülebilir dosyası ve izin verilen seçenekler özel kurulum makbuzuyla eşleşir. | Üretici ve tüketici kimliğini yeni çıktıyla birlikte kaydedin. |
| `unavailable` | Geliştirme ortamında veya eski bir kurulumda uyumlu bir köken sözleşmesi yoktur. | Bilinmeyen köken bildirin veya bunu gerektiren bir işlemi reddedin. |

Bozuk üst veri, değiştirilmiş bir yük veya uyumsuz bir çalışma zamanı `RuntimeOriginVerificationError` fırlatır. Bu hatalar hiçbir zaman kullanılamayan (`unavailable`) bir bağlama dönüşmez. Doğrulanmış önyükleme alt işlemleri, derlenmiş modülleri aynı denetlenmiş kurulumdan yüklemelidir. Çalışma ağacı geliştirmesi olağan yükleme yolunu korur.

Doğrulanmış bağlam `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` ve `observedAt` alanlarını içerir. İçe aktarılan yapıtlar özgün üreticinin sürümünü, bildirimini, arşivini, proje commit'ini ve SDK commit'ini korur. Tüketici, seçilen sürümü ve uygulama takma adını ayrı olarak kaydeder. Yerel hazırlık ve uzak makbuz üretimi aynı köken eşlemesini kullanır. Uyumlu bir sahip bir tüketici bağlamasını doğruladığında, CLI ve Console uygulamalarını o seçilen sürüm altında gruplar ve genişletilmiş kanıtlarda her özgün üreticiyi korur. Bu nedenle tek bir tüketici sürümü içindeki farklı üreticiler çakışan dağıtımlar olarak karıştırılmaz. Eksik veya bozuk tüketici kanıtı hiçbir zaman onaylanmış bir seçime dönüşmez; eski başlatma makbuzları özgün anlamlarını korur.
Uzak içe aktarmalar yukarıda açıklanan dağıtım kısıtlamalarına tabi kalır.

`ownerAttestation` açıkça `null` değerindedir: başlangıç yükü doğrulaması bir işlem-sahibi başlatma makbuzu veya çalışan belleğin sürekli doğrulaması değildir. Daha eski bir sahip, başlatma kimliği bildirilmeden uygulamayı yürütebilir. Uygulama SDK'sı desteklenmeyen sahip yetenekleri ekleyemez.

Tek başına derlenmiş bir betik için çalışmaya başlamadan önce `verifyInstalledRuntime(new URL(import.meta.url))` çağrısı yapın. Bu, gerçek betik girişini doğrular; ortam değişkenleri, bir kaynak çalışma kopyasının Git HEAD'i ve bir paket sürümü bunun yerini tutmaz. Tarayıcı DTO'ları, dosya sistemi veya işlem API'lerini içe aktarmadan `@omnitron-dev/omnitron/runtime/identity` içinden `ArtifactIdentity`, `assertArtifactIdentity` ve `parseArtifactIdentity` kullanabilir. Ayrıştırma altı kimlik alanını doğrular; bir yapıtı kabul etmez veya çağıranın doğru üst veri sağladığını kanıtlamaz.

Bir veri toplayıcı için harici bir akış açmadan önce bu bağlamla bir veri alım (ingestion) oturumunu işleyin ve o oturum kimliğini sonraki işleme boyunca koruyun. Geçmiş satırları veya başka bir üreticinin mesajlarını geçerli toplayıcının çalışma zamanıyla yeniden etiketlemeyin. Eksik geçmiş kanıtlarını açıkça koruyun.

### Projeye özgü bir sürümü paketleme {#package-a-project-specific-release}

Bir proje kendi imzalı bildirimini veya yerel (native) yapıtlarını eklediğinde başsız `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın. Yeni bir hazırlık dizinini onaylı dosyalarla doldurun, ardından bildiriminizi eklemeden önce karmaları oluşturun.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sembolik bağlantıları (symlinks) reddeder. Arşiv yazıcı ayrıca bağımlılık grafikleri için dahili göreli bağlantıları destekler, girdileri sıralar, çalıştırılabilir bitleri korur ve dosya sistemi zaman damgalarını kaldırır. Münhasır oluşturma, iki derleyici aynı anda tamamladığında mevcut bir sürümü korur.

## Derleme ve inceleme {#build-and-inspect}

Projeyi kaydedin ve `pnpm-lock.yaml` dosyasını commit edin. Seçilen proje
commit'i, denetleyicinin framework'ü nasıl edineceğini belirler.

- **Paket kayıt defteri.** Bir çalışma alanı içe aktarıcısında `@omnitron-dev/omnitron`
  bağımlılığını bildirin. Denetleyici projenin kayıt defteri yapılandırmasını çözümler,
  orijinal arşivleri kilit dosyasındaki SHA-512 özetleriyle karşılaştırır, ortak kaynak
  commit'lerini doğrular ve kurulu paket dosyalarını kontrol eder. Kardeş bir Omnitron
  çalışma kopyası gerekli değildir. Arşivler tam bir `gitHead` içermelidir; bu kanıta
  sahip olmayan eski paketler framework commit'ini doğrulayamaz. Kayıt defteri kimlik
  bilgileri sürüm manifestosuna değil, paket yöneticisi yapılandırmasına aittir.
- **Commit edilmiş framework arşivleri.** Bir çalışma alanı, yerel framework
  tarball'larını Git'te sabitleyebilir. Tam kaynak commit'ini `--omni-commit <sha>` ile
  belirtin. Sürüm derleyicisi seçilen kaynaktan bu commit'i bağımsız olarak derler, paket
  içeriklerini arşivlerle karşılaştırır, kilit dosyasındaki SHA-512 özetlerini kontrol
  eder ve kurulu paket dosyalarını doğrular. Herhangi bir barındırma sağlayıcısı veya dal
  adı zorunlu değildir. Tüketici proje tarafından yazılan bir manifesto tek başına paket
  kökenini kanıtlayamaz.
- **Bağlantılı çalışma kopyası.** Framework geliştirme için çalışma alanı bağlantılarını
  tek bir Omnitron çalışma kopyasına yönlendirin. Denetleyici, bağlantılı paketleri temiz
  klonundan derler. Bağlantılı ve kayıt defterinden gelen framework paketlerinin
  karıştırılması derlemenin başarısız olmasına yol açar.

### Derleme sonucunu okuma {#read-the-build-result}

Saklanan bir manifesto, paketlemenin tamamlandığı anlamına gelir; sürümün
kontrollerden geçtiği anlamına gelmez. CLI ve Console, aynı kayıtlı kapı ve yapıt
sonuçlarını yorumlar. `release build`, yalnızca kayıtlı tüm kontroller geçtiğinde ve
hiçbir yapıt başarısız olmadığında **0**, başarısız bir kontrol veya yapıt olduğunda
**1**, kontroller eksik veya tamamlanmamış olduğunda (`--skip-gates`, zaman aşımları ve
sonlandırılan kontroller dahil) **2** çıkış koduyla sonlanır. Bir başarısızlık,
tamamlanmamış kontrollere göre önceliklidir. Sinyaller ve daha erken aşamadaki derleme
istisnaları kendi olağan sıfır olmayan çıkış kodlarını korur.

Console, başarısız bir derlemeyi başarısız olarak işaretler, ilgili kapı veya yapıt
nedenini gösterir ve tanılama için sürüm kimliğini, manifestoyu, günlükleri ve tekil
sonuçları saklar. Başarılı derleme kontrolleri dağıtıma doğrudan izin vermez: sürüm
seçildiğinde hedef, kaynak, çalışma zamanı, rol ve yaşam döngüsü kabul kontrolleri yine
çalıştırılır.

### Bir SDK kaynağı seçme {#choose-an-sdk-source}

Depo konumu ve güven birbirinden ayrı konulardır. Omnitron, kaynak geçmişini incelemek
için bir barındırma sağlayıcısının API'si yerine Git'i kullanır. GitHub, GitLab, özel
sunucular, yansılar ve yerel depolar aynı sözleşmeyi kullanır. Resmi paketin deposu, bir
platform zorunluluğu değil, üstverisi tarafından sağlanan bir varsayılandır.

Proje varsayılanlarını çalışma alanının `package.json` dosyasında mevcut sürüm
kapılarının yanında tutun:

```json
{
  "omnitron": {
    "framework": {
      "repository": "ssh://git@forge.example/platform/omni.git",
      "ref": "refs/heads/stable"
    },
    "release": {
      "gates": ["typecheck", "test"]
    }
  }
}
```

`repository`, gerçek SDK kaynağını seçer. `ref` isteğe bağlıdır: tam bir
`refs/heads/...` değeri ilgili commit'in o dala ait olmasını gerektirir; tam bir
`refs/tags/...` değeri ise o etiketle eşleşmesini gerektirir. Belirtilmemesi `main`
anlamına gelmez. Yapılandırma, seçilen proje commit'inden okunur. Seçim tek bir sırayı
izler: derleme geçersiz kılması, commit edilmiş `omnitron.framework` ve ardından
kilitli framework paketinin depo üstverisi. Depo üstverisi olmayan eski paketler,
derleyici paketinin bildirdiği depoyu kullanır. Açık bir kaynak seçilmediği sürece
bağlantılı geliştirme kendi bağlantılı çalışma kopyasını kullanır. Geçersiz açık
yapılandırma, sessizce başka bir kaynak seçmek yerine başarısız olur.

Derleme başına yapılan bilinçli bir geçersiz kılma bu seçimin yerini alır:

Console veya RPC üzerinden başka bir SDK deposu seçmek ya da boş olmayan bir ortam
geçersiz kılması sağlamak, derleme başlamadan önce geçerli bir yönetici oturumu ve
kalıcı bir denetim kaydı amacı gerektirir. Git, paket yöneticileri veya yorumlayıcılar
için kaynak betikleri ve ortam ayarları, denetleyicinin işletim sistemi kullanıcısı
olarak kod çalıştırabilir. Denetim kaydı ortam değişkenlerinin adlarını saklar,
değerlerini asla saklamaz. Boş bir ortam nesnesi geçersiz kılma oluşturmaz. Operatörler,
commit edilmiş kaynak ayarlarını ve mevcut denetleyici ortamını kullanarak kayıtlı
projeleri derlemeye devam edebilir. Yerel CLI, komutu çağıran işletim sistemi
kullanıcısının mevcut erişim yetkileriyle çalışır; ortam doğrulaması yine uygulanır.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Entegrasyonlar ve tarayıcı formları, aynı isteği `@omnitron-dev/omnitron/release-source`
modülündeki saf `parseFrameworkSource` işleviyle doğrulayabilir. Bu işlev
`FrameworkSource` sözleşmesini döndürür ve bilinmeyen alanları, belirsiz ref'leri ve
kimlik bilgilerini reddeder; kod indirmez veya derleme izni vermez.

Console derleme penceresi aynı seçenekleri **SDK kaynağı** altında sunar. Olağan
derlemeler ek alan gerektirmez. CLI ve Console, derleme ilerlemesinde seçilen depoyu,
ref'i ve tam commit'i bildirir. Geçersiz kılmalar derleme isteğiyle birlikte kaydedilir
ve ortaya çıkan manifesto çözümlenen depoyu, tam commit'i ve varsa gerekli ref'i
saklar. Console, geçerli yönetici erişimi olmadığında veya eski bir denetleyici destek
bildirmediğinde geçersiz kılmaları devre dışı bırakır; bu denetleyiciler önceki kaynak
seçimi davranışlarını korur. Kimlik bilgileri Git'in SSH aracısında veya kimlik bilgisi
yardımcısında kalmalıdır; parola veya HTTP belirteci içeren URL'ler istek günlüğe
kaydedilmeden önce reddedilir.

Kayıt defteri indirmeleri pnpm'in kendi yapılandırmasını, kimlik doğrulamasını ve HTTP
istemcisini kullanır. Seçilen temiz çalışma alanı `pnpm-workspace.yaml` ve `.npmrc`
dosyalarını sağlar; kullanıcı yapılandırması ise yalnızca kullanıcıya özel `tokenHelper`
komutları dahil olmak üzere kimlik bilgilerini sağlar. Kapsam kayıt defterleri, TLS ve
proxy seçenekleri dondurulmuş kurulumla aynı öncelik sırasını izler. İndirme doğrulaması
hiçbir zaman paket yaşam döngüsü veya `.pnpmfile` kancalarını çalıştırmaz. İçeriklerinin
paket kimliğini kanıtlayabilmesi için orijinal sıkıştırılmış baytların commit edilmiş
SHA-512 özetiyle eşleşmesi gerekir.

Denetleyiciyi `GIT_DIR` veya `GIT_OBJECT_DIRECTORY` gibi Git depo/nesne
yönlendirmeleri içermeyen olağan bir ortamda çalıştırın. Kaynak doğrulaması, hangi
deponun incelendiğini değiştirebilecekleri için bu geçersiz kılmaları reddeder. Sürüm
yürütücüsü mevcut ortam anahtarlarını devralır. Bir anahtarın kaldırılmasını gerektiren
dahili bir kayıt defteri isteği, bir işçi başlatılmadan önce reddedilir; kısmi bir ortam
izole bir süreç ortamı olarak ele alınmaz. Git kimlik bilgisi yardımcıları ve SSH
yapılandırması kullanılabilir durumda kalır.

### Yerel kaynaklardan derleme {#build-from-local-sources}

Kayıtlı projenin yerel Git çalışma kopyası seçilen commit'ini sağlar; bu yerel girdileri
klonlamak için erişilebilir bir proje barındırma hizmeti gerekmez. Commit'i yalnızca
derleme makinesinde mevcut olduğunda açıkça yerel bir SDK deposu kullanın:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Derleyici yine de temiz klonlar oluşturur, dondurulmuş kurulumu ve bildirilen kapıları
gerçekleştirir ve arşiv içeriklerini doğrular. Hazırlanmış bağımlılıklar veya
erişilebilir bir kayıt defteri gereklidir; yerel Git seçilmesi eksik paketleri
kullanılabilir hale getirmez. Tamamen çevrimdışı bir derleme için önce bu bağımlılıkları
ve kapı test verilerini hazırlayın.

Kaynak yayınlanması, derleme zamanında yapılan ayrı bir gözlemdir. Yerel bir depo,
uzakta yayınlanmamış olsa bile geçerli bir derleme girdisi olabilir. Bir ağ hatası
veya erişilemeyen geçmiş soy bilgisi, bir commit'in yayınlanmadığının kanıtı değil,
**doğrulanmamış** durumdur. Önbelleğe alınmış uzak izleme dalları tek başına
yayınlanmayı kanıtlamaz. Dağıtım için onaylanmış uzak yayınlamanın gerekip gerekmediğine
yığının `release.requireOnRemote` politikası karar verir. Belirtilmediğinde veya `false`
olduğunda yayınlanma bir önkoşul değildir; ancak bir sürüm yine de diğer tüm
gereksinimleri karşılamalıdır. Açık bir `true` değeri, içe aktarılan üreticiler dahil
olmak üzere uygulanmaya devam eder. Kaynak geçersiz kılmaları kapıları, sağlama toplamı
kontrollerini veya bu politikayı atlamaz. Bu durumlar hiçbir zaman bir uygulamanın nerede
çalıştığını göstermez. Çevrimdışı kullanım ayrıca seçilen kaynakların, bağımlılıkların
ve bildirilen kapıların o ortamda mevcut olmasını gerektirir.

Console'da **Sürümler → Birlikte derlenenler** bölümü ve `omnitron release show` CLI
komutu, framework kaynağını ve paket sayısını belirtir. Kayıtlı npm sürümlerini ve
bütünlük özetlerini incelemek için CLI'da `--json` kullanın. Uzak bir yığında, kayıt
defterinden gelen bir sürüm doğrulanmış bir yürütme sahibi ve uyumlu bir Node hedefi
gerektirir. Uygulama SDK'sı, üretici tarafından belirlenen tam paketlenmiş bağımlılık
grafiği olarak kalır; yürütme sahibinin SDK commit'ini paylaşması gerekmez. Tek başına
bir arka uç yükseltmesi, uygulamaların yönetiminde daha eski bir yürütme sahibini
bırakabilir.

Sürüm kabulü, kurulumla aynı kayıtlı SSH kimlik bilgilerini, ana bilgisayar
doğrulamasını ve özel Netron uç noktasını kullanarak yerel kanıtları elde eder.
Uyumluluğu genel arka plan programı sürümünden çıkarmaz veya bir uygulamanın
denetleyicinin SDK'sını kullanmasını şart koşmaz. Mevcut uzak yönetilen sahip yoklaması
Linux systemd kurulumlarını destekler; yerel kurulum ise yerel ana bilgisayardaki
yerleşik sahibini ve yerel çalıştırılabilir dosyasını doğrular. Değiştirilmiş bir sahip
veya denetleyici yetkisi kanıtı geçersiz kılar. Kullanılamayan bir sahip, eksik bir
hedef veya eşleştirilmiş bir arka plan programı, herhangi bir göç veya uygulama yeniden
başlatmasından önce reddedilmeye yol açar. Belirtilen durumu onarın ve sürüm kontrolünü
tekrarlayın; bir derleme damgasını değiştirmek uyumluluk sağlamaz.

Bir derlemeyi yeniden üretmek için `--project-commit` parametresini sabitleyin.
Bağlantılı kaynaklar için `--omni-commit` bir revizyon seçer. Kayıt defteri paketleri
için ise arşivleri tarafından halihazırda sabitlenmiş olan tam commit'i kontrol eder.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>`, o yığının ağ geçidi ortamı için statik paketi dahil eder. Dağıtım, bir
derlemeyi doğrudan bağlayan eski ağ geçitleri de dahil olmak üzere çalışan ve
durdurulmuş ağ geçitleri tarafından bağlanmış derleme dizinlerini korur. Eksik bir
`current-<project>-<stack>` bağlantısı başka bir derlemeyi işaret etmez: orijinal bağlama
noktası saklama temizliğinden korunmaya devam eder. Daha yeni bir derleme
yayınlandığında, mevcut tarayıcı sekmeleri içerik özetli varlıklarına erişimi korur.

`--keep-source`, başarı sonrasında derleme klonlarını korur. `--skip-gates` kapıları
çalıştırılmamış olarak kaydeder; bu kapıları gerektiren bir yığın için uygun
doğrulanmış bir sürüm üretmez.

Çalışma alanının mevcut kontrollerini sürüm kapıları olarak çalıştırmak için bunların
betik adlarını çalışma alanının `package.json` dosyasında bildirin. Örneğin, her iki
betik de mevcutsa `"omnitron": {"release": {"gates": ["typecheck", "test"]}}` ayarını
yapın. Her biri sırayla `pnpm run` üzerinden çalıştırılır. Başarısız olan veya kesintiye
uğrayan bir betik, sonraki her kapıyı `not-run` olarak işaretli bırakır. Çalışma alanı
başına tek bir kapı tanımı kullanın. Hem bu listeyi hem de `scripts/gates.mjs` dosyasını
sağlayan bir proje doğrulamada başarısız olur.

Dağıtımdan önce kapı sonuçlarını ve yapıt listesini okuyun. Manifesto neyin
derlendiğini açıklar; arka plan programının denetim izi ise bir yığının hangi sürümü
aldığını açıklar.

## Neyin derlendiğini ve neyin çalıştığını anlama {#understand-what-is-built-and-what-is-running}

Bir proje birden fazla yığına sahip olabilir. Sürüm (release), birkaç yığına
dağıtılabilen depolanmış bir derlemedir; onu derlemek veya indirmek herhangi bir
uygulamayı başlatmaz. Şu gözlemleri birbirinden ayrı tutun:

| Kanıt | Neyi doğrular |
| --- | --- |
| Sürüm manifestosu | Kaynak commit'leri, derleme kapıları ve paketlenmiş artefaktlar |
| Mevcut yığın envanteri | Gözlemlenen süreç durumu, uygulama sayıları ve düğüm erişilebilirliği |
| Son kaydedilen dağıtım | İlgili yığın için en son `stack.start` denetim kaydı |
| Onaylama | Probların hangi yığında, ne zaman ve neyi ölçtüğü |
| Git yayınlama anlık görüntüsü | Derleme sırasındaki kayıtlı kaynak yayınlama sonucu; yeni derlemeler tanımlı origin'i sorgular |

Console'da projeyi seçin ve **Sürümler** bölümünü açın. **Dağıtım durumu**,
projenin yığınlarını, yerleşimini, çalışan/yapılandırılmış uygulama sayılarını ve
son kaydedilen dağıtımı listeler. Aynı görünüm sürüm ve yığın ayrıntılarında da
yer alır. Yığın ve sürüm bağlantıları bu görünümleri birbirine bağlar. Artefakt
listesi, seçili proje filtresi kapsamında denetleyici üzerindeki depolamayı
sayar; etkin dağıtımların sayısını vermez. **Yüksek ana makine yükü**,
kontroller tamamlandığında derleme ana makinesinin beş dakikalık yük
ortalamasının CPU çekirdek sayısının üzerinde olmasını kaydeder; kapı sonuçları
bundan ayrı tutulur.

Örneğin `dev: stopped, Apps 0/6` ve `test: running, Apps 6/6`, yalnızca uzak
yığının çalıştığı iki yapılandırılmış yığını tanımlar. `test` yanındaki geçmişe
ait bir sürüm, sonraki güncellemelerin ardından bu süreçlerin hâlâ o derlemeyi
kullandığını kanıtlamaz. Güncel sahipler doğrulanmış başlatma makbuzları
raporlar: sürüm kimliği, özgün manifesto SHA-256'sı, artefakt SHA-256'sı,
başlatma kimliği ve doğrulama zamanı her süreç gözlemiyle birlikte taşınır.
Console, **Başlatma sürümü doğrulandı** durumunu yalnızca gözlemlenen tüm
çalışan uygulamalar eksiksiz ve tutarlı başlatma kanıtına sahip olduğunda
gösterir. Eksik eşler, eski sahipler, çakışan manifestolar ve karma sürümler
açıkça belirtilmeye devam eder. Makbuz, başlatma sırasında kabul edilen
artefaktı tanımlar; belleğe hâlihazırda yüklenmiş kodu sürekli olarak
denetlemez. Başlatma kimliğini hiçbir zaman son denetim kaydından, bir dizin
adından veya bir derleme önbelleği işaretçisinden çıkarmaya çalışmayın.
Erişilemeyen bir düğüm veya başarısız bir envanter isteği, durdurulmuş veya boş
olarak değil, bilinmiyor olarak kalır. Başlatma makbuzları düğüme, süreç
sahibine ve yerel dosya sistemine güvenir; ele geçirilmiş bir ana makineye veya
aynı işletim sistemi kullanıcısı ayrıcalıklarına sahip başka bir sürece karşı
imzalanmış uzak onaylamalar değildir.

Sahip ayrıca, makbuzdaki `launchId` değerinden bağımsız olarak uygulamanın
mevcut `generation` bilgisini de raporlar. Paylaşılan okuyucu, sahip bir
generation sağladığında bunların eşleşmesini zorunlu kılar. Bu durum; iş
parçacığı çalışanlarını, süreç havuzlarını ve tek bir ana PID'ye sahip olmayan
yalnızca çalışan uygulamaları kapsar; `pid: null` böyle bir uygulamanın durduğu
anlamına gelmez. Bir alt sürecin değiştirilmesi mevcut makbuzu geçersiz kılar.
Kurulu uygulamalar için otomatik değiştirme, yeni süreç oluşturmadan önce özgün
yürütülebilir dosya ve yükleyici ortamı doğrulamasını tekrarlar. Üyelik
oturduğunda sahip, kurulu sürümü yeniden denetler ve yalnızca bu denetim
boyunca gözlemlenen birebir, canlı süpervizör alt süreçlerini ve havuz
çalışanlarını onaylar. Değişmiş bir dosya, başarısız kabul, eksik çalışan veya
eşzamanlı durdurma, nedeni açıkça **bildirilmemiş** olarak tutar. Dolayısıyla
normal çalışan döngüsü, tüm uygulamayı yeniden başlatmadan yeniden doğrulanmış
bir makbuz kazanabilir. Kısmen tamamlanmış bir yeniden boyutlandırma gerçek
üyeleri doğrulayabilir; hazır olma durumu ile istenen çalışan sayısı ayrı
gözlemler olarak kalır.

Eski veya hatalı biçimlendirilmiş bir generation değeri, pozitif bir PID ile
kurtarılamaz. generation bilgisi olmayan eski sahipler PID tabanlı okumalarını
korur; ana PID'si olmayan uygulamalar ise güncel bir sahip başlatmalarını
gözlemleyebilene kadar **bildirilmemiş** olarak kalır. Tek başına bir arka uç
güncellemesi bu eksik kanıtı üretemez. Dağıtık yığınlar için her fiziksel kopya
kendi generation ve makbuzunu taşır; toplu bir satır hiçbir zaman erişilemeyen
bir kopyanın yerini almaz.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Bu salt okunur komut, Console ile aynı modeli kullanır. Çıkış kodu `0`, mevcut
gözlemlerin raporu çözümlediğini; `2`, bildirilmemiş bir mevcut sürüm veya
erişilemeyen geçmiş/envanter dâhil olmak üzere eksik kanıt bulunduğunu; `1` ise
komut hatasını ifade eder. JSON çıktısı `inventory`, `history` ve yığın bazlı
`runningRelease` alanlarını ayırır. Daha eski `list` ve `show` JSON çıktıları
uyumluluk için `deployedOn` alanını korur ve anlamını
`deploymentEvidence: "audit-history"` ile belirtir.

Başlatma kanıtı eksik olduğunda veya bir kurulum değişmiş olabileceğinde,
yığının Dağıtım durumu satırındaki **Kurulu dosyaları incele** seçeneğini ya da
CLI'da `--inspect-installed` bayrağını kullanın. Bu, görüntüleyicilerin
erişebildiği açık ve salt okunur bir işlemdir; durum yoklaması sırasında asla
çalışmaz ve uygulamaları hiçbir zaman yeniden başlatmaz. Düğüm, okumasını süreç,
başlangıç zamanı ve giriş noktasına ilişkin güncel sahip gözlemlerine bağlar;
ardından saklanan arşivlerin ve mevcut önyüklemenin özetini alır. Denetleyici,
arşiv SHA-256 değerini **ve bayt sayısını** eşleşen her proje manifestosuyla
karşılaştırır.

Sonuç, korunan temel sürümü kurulu değişikliklerden ayırır. Değiştirilmiş bir
önyükleme veya farklı raporlanan bir framework derlemesi **değiştirilmiş**
olarak işaretlenir. Yeniden kullanılan artefaktlar birden fazla sürümle
eşleşebilir: tüm adaylar belirsiz olarak görünür kalır. Eşleşen bir önyükleme
yalnızca kısmi bir kurulum denetimidir; diğer dosyalar ve yüklü bellek
doğrulanmış sayılmaz. Disk gözlemleri hiçbir zaman başlatma makbuzu
oluşturmaz. Eksik arşivler, desteklenmeyen düğüm arka uçları, erişilemeyen
derleme damgaları, katalog hataları ve inceleme sırasındaki değişiklikler hatalı
bir eşleşmeye dönüşmek yerine açıkça raporlanır. JSON çıktısı,
`runningRelease` alanını değiştirmeden ayrı bir `installed` koleksiyonu ekler;
değişiklikler, belirsizlik veya tamamlanmamış inceleme de `2` çıkış kodunu
döndürür.

İnceleme sınırlandırılmıştır: düğüm başına bir tarama, en fazla 32 uygulama
tanıtıcısı, kurulum başına sekiz arşiv, arşiv başına 512 MiB ve düğüm başına
2 GiB arşiv girdisi. Arşiv alt süreçlerinin on saniyelik zaman aşımı ve sınırlı
çıktısı vardır; düğümün disk çalışması için 45 saniyelik bir süre sınırı
bulunur. Bir yığın, dört eşzamanlı istekle en fazla 16 düğümü inceler ve zaman
bütçesi nedeniyle hariç tutulan düğümleri raporlar. Daha büyük kurulumlar veya
eksik kaynaklar ayrı bir bütünlük araştırması gerektirir. Görüntüleyiciden
hiçbir dosya yolu, ortam değişkeni veya arşiv içeriği kabul edilmez.

Nötr **Geçmiş: test** etiketi kaydedilmiş bir dağıtım anlamına gelir. **Git:
yayınlama kaydedildi**, manifestonun olumlu bir kaynak yayınlama sonucu
kaydettiğini ifade eder. **Git: yayınlanmamış kaynak**, açıkça yerel bir kaynak
da dâhil olmak üzere olumsuz bir sonuç kaydettiğini belirtir. **Git:
doğrulanmamış**, derleyicinin yayınlamayı doğrulayamadığı anlamına gelir. Bu
etiketler kaynak kanıtını tanımlar; localhost üzerinde çalıştırmayı, artefakt
deposu yükleme durumunu veya bir Git sunucusunun mevcut erişilebilirliğini
göstermez.

Yeni derlemeler, tanımlı origin'in mevcut dallarını ve etiketlerini sorgular. Tek
başına önbelleğe alınmış uzak referanslar yayınlamayı doğrulayamaz. Eski
manifestolar, kendi derleyicileri tarafından yapılan daha zayıf uzak izleme
gözlemini korur; Console'u yükseltmek bu makbuzları güçlendirmez veya yeniden
yazmaz. Yeni gözlemi elde etmek için yeniden derleyin. Mevcut `requireOnRemote`
yığın politikası kaydedilen sonucu değerlendirmeye devam eder; böylece bir
yükseltme sabitlenmiş sürümleri veya geri almayı sessizce geçersiz kılmaz.

İçe aktarılan yapılandırmalar çalışma zamanı ad alanlarını korur. Dağıtım
durumu bu ad alanını kanonik proje/yığın ile birleştirir ve en yeni kaydı seçer.
Çakışan kayıtlar veya geçersiz zaman damgaları açık bir belirsizlik olarak
kalır; ek proje kaydına gerek yoktur.

Tarayıcı uyumlu `@omnitron-dev/omnitron/release-reading` giriş noktası, diğer
istemciler için `readReleaseDeploymentState`, `stackDeploymentHistory` ve
`readSourcePublication` işlevlerini dışa aktarır. Herhangi bir kaynak sağlama,
başlatma, durdurma veya dağıtım yapmadan mevcut yığın ve denetim API'lerini
birleştirir.

## Bağımlılık kimliği {#dependency-identity}

Yerel SDK geliştirme için, yönetilen pnpm kancasını kurmak veya yükseltmek üzere `omnitron sdk init` komutunu çalıştırın. Göreli `file:` ve `link:` geçersiz kılmaları, geçişli bağımlılıklar da dâhil olmak üzere geliştirme profilinde tüketici çalışma alanından çözümlenir. Yayınlanmış paketler için `omnitron sdk registry`, depoya işlenmiş arşivler için `omnitron sdk vendored` kullanın.

Yerel paket, çalışma alanı paketlerini ve yerel `file:` arşiv geçersiz
kılmalarını taşır. Etkin geçersiz kılmaları pnpm'den ister, her arşivin paket
adını doğrular ve sürümü ile SHA-256 özetini `BUNDLE.json` dosyasına kaydeder.
Hedef ortam aynı baytları kurar. Eksik bir arşiv veya kaynak çalışma alanı
dışındaki bir arşiv, yayınlanmış paketi sessizce seçmek yerine derlemeyi
başarısız kılar. Paket tamamlanmadan önce kopya yeniden doğrulanır; paketleme
sırasında bir arşivi değiştirmek derlemeyi başarısız kılar. Arşiv içerikleri,
çözümleme yapılandırması ve kilit dosyaları aynı sürümle yapılan değiştirmeler de
dâhil olmak üzere uygulama derleme önbelleğine katılır.

Doğrudan bağımlılıklar ve isteğe bağlı bağımlılıklar, geçişli tüketicilerle aynı
geçersiz kılmayı kullanır. Kayıt defteri sürüm geçersiz kılmaları da korunur.
Platforma özgü ikili dosyalar hedef ortamda kurulur; bir macOS `node_modules`
ağacı hiçbir zaman Linux'a kopyalanmaz. Bir bağımlılığı npm'e yayınladıktan
sonra sürümünü ve kilit dosyasını güncelleyin, yerel arşiv geçersiz kılmasını
kaldırın ve dağıtımdan önce temiz bir kurulumu doğrulayın.

### Kayıt defterinden bir bağımlılığı doğrulama {#promoting-a-dependency-from-npm}

Koordineli bir Xec veya Kysera sürümü için her tam sürümü yayınlayıcının
kaydettiği SHA-512 ile karşılaştırın. Kabul edilen bir yükleme, bir dağıtım
etiketi ve indirilebilir bir tarball farklı zamanlarda görünür hâle gelebilir.
Kurulumla aynı dizini kullanmak için temiz bir önbellekten paket adı ve tam
sürümle indirin. npm yüklemeyi kabul ettikten sonra bu okuma `ETARGET`
döndürürse, özgün makbuzu saklayın ve kayıt defteri dizini güncellendikçe
okumayı yeniden deneyin.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

İndirilen baytların SHA-512 özetini hem kayıt defteri bütünlüğüyle hem de
hazırlık makbuzuyla karşılaştırın. Tüm toplu grup eşleştiğinde manifestoları ve
kilit dosyasını birlikte güncelleyin. Minimum sürüm yaşı istisnalarını kesin ve
doğrulanmış bir paket sürümüyle sınırlı tutun. Aynı Node yürütülebilir dosyası,
pnpm sürümü ve hedefle iki ayrı temiz kopyadan iki derleme çalıştırın. Çalışma
zamanını, uygulama arşivlerini ve statik varlıkları karşılaştırın; ardından elde
edilen arşivlerin hedef çalışma zamanına kabulünü test edin. Canlı sürüm
kayıtları özgün özetlerine başvurmaya devam eder.

### Uzak aktarımı izleme {#following-a-remote-transfer}

Proje çalışma alanında **Dağıtımlar** bölümünü açın veya
`omnitron --json stack progress <project> [stack]` komutunu çalıştırın. Her uzak
yığın başlatma işlemi, düğümleri genelindeki kaynak sağlama ve teslimata tek bir
işlem kimliği atar. Bu kimliği, zaman damgasını veya seçili sürümü kopyalamak
için **Aktarım ayrıntıları** bölümünü genişletin. Aynı ana makineyi ve
uygulama adını paylaşan iki yığın ayrı gözlemlere sahip olur. Her yığın, düğüm ve
uygulama için en son rapor denetleyici belleğinde tutulur. Daha eski bir
denetleyici çalışma alanı kimliği olmadan raporlar sağlayabilir; Console bunları
açık bir denetimin arkasında tutar. Kayıtlı başlatmalar için **Denetim**, bir
sürecin hangi artefaktı yüklediğine dair kanıtlar için **Sürümler** bölümünü
kullanın.

## Bağlı kaynak kopyalarını doğrulama {#validate-linked-source-checkouts}

Geliştirme uygulamaları kardeş bir Omnitron kaynak kopyasını paylaşabilir.
Sürüm derleyicisi, sabitlenmiş commit'lerin temiz klonlarıyla bu göreli
yerleşimi yeniden üretir. Uygulama araçları aynı doğrulamayı yalnızca Node'a
özgü `@omnitron-dev/omnitron/source-layout` giriş noktası üzerinden
kullanabilir:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planlayıcı; birden fazla harici kaynak kökünü, çalışma alanı dışındaki
hedefleri ve yalıtılmış derleme dizininden dışarı taşan yerleşimleri reddeder.
Araçlar ayrıca kurulu bağlantıların ve paket manifestolarının mevcut olduğunu da
doğrulamalıdır. Yayınlanmış bağımlılıklar kardeş kopya yerleşimi gerektirmez.
Bu doğrulamayı izin verilen bir bağlantı sayısıyla değiştirmeyin: bir framework
modülü eklemek, bir yerleşimin yeniden üretilebilir olup olmadığını
değiştirmez.

## Dağıtılan sistemi doğrulayın {#verify-the-deployed-system}

Bir doğrulama kaydı (attestation), probların adlandırılmış bir yığın üzerinde bir sürüm hakkında neleri ölçtüğünü kaydeder.
Yalnızca derlemenin başarılı olması, dağıtılan uygulamanın çalıştığını kanıtlamaz.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node`, sürümün kendi problarını yığının düğümünde hazırlar ve bunları dağıtım kirası
altında çalıştırır. Prob uygulamasını proje sağlar.
Arka plan servisi (daemon), sonuçları ve prob kaynaklarının kökenini kaydeder.

Bunun yerine halihazırda toplanmış bir sonucu göndermek için:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Tek bir giriş modu kullanın: `--on-node` veya `--from`. Arka plan servisi, doğrulama kaydının
güncelliğini dağıtım geçmişine göre kontrol eder. Kaydedilmiş bir prob hatası
başarısızlık olarak kalır; sonucu saklamak onu başarılı bir geçide dönüştürmez.

## Sürümü makineler arasında taşıyın {#move-a-release-between-machines}

Arka plan servisi yapılandırmasında `releaseStore` ayarını yapılandırın ve kimlik bilgisini
kasada saklayın. Aktarım komutları yapı deposunu kullanır:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Çekme (pull) işlemi, alınan sürümü yerel olarak erişilebilir hale getirmeden önce kontrol eder.
`--root <dir>`, yerel sürüm kök dizinini değiştirir. `push --repair`, bir deponun hasarlı
olduğu tespit edildiğinde nesneleri yeniden yazar; bu, açık bir onarım işlemidir.

### Derleme düğümünde özel S3 {#private-s3-on-a-build-node}

Tek bir S3 kovası, farklı makinelerdeki derleyicilere hizmet verebilir. Derleyiciler doğrudan erişebildiğinde HTTPS uç noktasını kullanın. Geri döngüye (loopback) bağlanmış bir MinIO hizmeti için, depolama ana bilgisayarındaki derleyiciyi yerel uç noktasıyla yapılandırın. Diğer derleyicilerde, arka plan servisi yapılandırmasına aynı kovaya giden bir SSH rotası ekleyin. Omnitron, her aktarım için özel bir yönlendirme soketi açmak üzere Xec kullanır. CLI, derleme işleri ve Console aynı yapılandırmayı kullanır.

```json
{
  "releaseStore": {
    "endpoint": "http://127.0.0.1:9000",
    "bucket": "platform-releases",
    "accessKey": { "secret": "release.reader.id" },
    "secretKey": { "secret": "release.reader.secret" },
    "ssh": {
      "host": "storage.example.net",
      "port": 22,
      "username": "release-forward",
      "hostFingerprint": "<verified SHA256 host fingerprint>",
      "privateKey": { "secret": "release.forward.private-key" }
    }
  }
}
```

SSH hizmet hesabının yalnızca bildirilen sayısal geri döngü adresine ve portuna yerel yönlendirme yapabilmesi yeterlidir. Anahtarını yalnızca bu hedefle kısıtlayın. Kabuk oturumlarını, aracı yönlendirmesini, PTY'leri ve uzak yönlendirmeyi devre dışı bırakın. Şifrelenmiş bir özel anahtar, `ssh.passphrase` içinde bir kasa girdisini adlandırabilir. Rotayı etkinleştirmeden önce, düğüm kaydı veya başka bir güvenilir kanal üzerinden SSH sunucusu parmak izini doğrulayın. S3 anahtarı erişimi bağımsız olarak kontrol eder. Bir yazıcıyı kendi projesinin nesneleriyle sınırlandırın ve okuyuculara yalnızca doğrulanmış sürümleri getirmek için gereken erişimi verin.

Yapılandırılan hedefi görmek için `omnitron release preflight` komutunu çalıştırın veya **Releases → Build a release** bölümünü açın. Bu inceleme yapılandırmayı okur. Gerçek teslimatı, kontrol edilmiş bir sürümü yayımlayarak, başka bir ana bilgisayarda çekerek ve indeks SHA-256 değerini karşılaştırarak onaylayın. Kapalı bir SSH rotası aktarımı iptal eder. İşlemin tekrarlanması S3 indeksini kontrol eder. Rota yapılandırılmadığı sürece farklı makinelerdeki geri döngü uç noktaları ayrı hizmetlere işaret eder. İsteğe bağlı SSH yapılandırmasını devreye almadan veya paylaşılan bir kovaya format 2 indeksleri yazmadan önce katılımcı tüm istemcileri yükseltin.

Paylaşılan bir depo için her projenin ön ekine yönelik bağımsız yazıcı kimlik bilgileri ve tüketicilerine salt okunur kimlik bilgileri verin. Yazıcılara proje nesneleri üzerinde koşullu PUT ve GET yetkisi tanıyın. Yönetici kimliğini depolama ana bilgisayarında tutun. Bir çalışma profili atamadan önce erişimi sentetik bir sürümle doğrulayın. Bir okuyucu yazma işleminde başarısız olmalı, bir derleyici başka bir projenin ön ekine yazamamalı ve bilinen bir indekse yapılan anonim GET isteği başarısız olmalıdır. Katılımcı her ana bilgisayarda yapılan bir çekme işleminden ve kesintiye uğramış bir aktarımdan sonra gerçek indeks özetini ve arşiv baytlarını karşılaştırın.

Yalnızca yönlendirme amaçlı bir OpenSSH hesabı `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` ve `MaxSessions 0` ayarlarını kullanabilir. Bu hesap için Unix soketi ve ters yönlendirmeyi, aracı yönlendirmesini, X11 ve PTY tahsisini devre dışı bırakın. Düğüm başına ayrı bir anahtar düzenleyin ve yetkilendirilmiş açık anahtarları hesap tarafından okunabilir hale getirin. Geçerli `sshd -T -C` ilkesini onaylayın ve izin verilen bir hedef ile reddedilen bir hedefi test edin. SSH kimlik bilgilerini ve S3 kimlik bilgilerini ilgili düğüm kasalarında saklayın.

S3 sunucusunun koşullu yazmalarla uyumluluğunun yanı sıra güvenlik desteğini de kontrol edin. Eylül 2025 tarihli arşivlenmiş MinIO Community imajı, üretici danışma bildiriminde belgelenen koşullar altında sahte imzasız-kuyruk (unsigned-trailer) yazma işlemlerini kabul etmektedir. İzole edilmiş bir kova ve özel bir ağ, istek imzasını doğrulamaz. [MinIO güvenlik bildirimi](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Kurtarılabilir yapıları saklayın {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

`--yes` olmadan budama (prune) komutu neleri kaldıracağını raporlar. Uygulanan budama,
en son dağıtım kayıtları tarafından adlandırılan sürümleri korur. Bu geçmiş mevcut değilse
veya kayıtlı bir sürümün kimliği yoksa, normal uygulanan budama işlemi reddedilir.
Bu koruma mevcut süreç kimliğini doğrulamaz; silme işleminden önce kurtarma yapılarını
açıkça saklayın ve bant dışı (out-of-band) dağıtımları inceleyin.

Bir yapıyı saklamak kurtarmanın yalnızca bir parçasıdır. Önceki bir uygulamanın
mevcut şemayla hâlâ uyumlu olması gerekir. Bkz.
[Üretime hazırlık](../deployment/production-readiness.md).

## Proje aracı entegrasyonu {#project-tool-integration}

Uygulamaya özgü problar ve hesap araçları uygulama deposuna aittir.
Omnitron; düğüm aktarımını, dağıtım koordinasyonunu ve
konteyner adreslerini sağlar.

Konteyner ortamı `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` ve `<PROJECT>_GATEWAY_CONTAINER` değişkenlerini kullanır. Ad alanı,
kayıtlı proje adından türetilir; büyük harfe dönüştürülür ve noktalama işaretleri alt çizgiyle
değiştirilir. Değerler, yığının gerçek konteyner ön ekini kullanır. Dolayısıyla `sample`
adlı bir proje, konteynerleri özel bir ön ek kullansa bile `SAMPLE_PG_CONTAINER` alır.

Bu sözleşme, özel bir uygulamanın kimliğini çerçevenin bir parçası haline getirmeden
bir entegrasyon test ortamı olarak kalmasını sağlar.

Operatör tarafındaki TypeScript araçları; `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` ve
`StackInfrastructureManager` bileşenlerini `@omnitron-dev/omnitron/operations` üzerinden içe aktarabilir.
Bu bir sunucu/CLI giriş noktasıdır: bunu tarayıcı paketlerinden uzak tutun ve arka plan servisinin
aktarım kimlik bilgilerini kasasında tutmasına izin verin. Dağıtımları çalıştırmak ve izlemek için
standart CLI ve Console ardışık düzenleri arayüz olmaya devam eder.

### Dağıtım makbuzunu doğrulayın {#deployment-target}

Bir Pipeline, bir derlemeyi hazırladıktan sonra başarıyla tamamlanabilir. Amaçlanan
uygulamayı da etkinleştirip etkinleştirmediğini anlamak için, kaydedilen hedefi ve
yürütme makbuzunu ayrı ayrı kontrol edin. `@omnitron-dev/omnitron/deployment-target`
içindeki yardımcılar üç soruyu yanıtlar.

| Soru | Kontrol |
| --- | --- |
| Bu, amaçlanan rota mı? | `registeredDeploymentTarget`, yeniden deneme veya bağımlılık olmaksızın tek bir koşulsuz Xec adımından `OMNITRON_DEPLOYMENT_TARGET` değerini okur. Hedef; proje, yığın, düğüm kimliği, operatör commit'i, revizyon ve yapı özetini bağlar. Düğümün adımla eşleşmesi gerekir. |
| Bu, incelenen istek miydi? | `matchesDeploymentRequest`; çalıştırma ve Pipeline kimliklerini, beklenen tanım revizyonunu, hedefi ve isteğe bağlı inceleme özetini karşılaştırır. Parametrelendirilmiş bir çalıştırma geçerli sayılmaz. |
| Etkinleştirme bildirildi mi? | `deploymentConfirmed`; çalıştırma ve tek Xec adımı için başarı, sıfır çıkış kodu ve yalnızca `status: "confirmed"` ile eşleşen `deployment` bilgisini içeren bir son JSON satırı gerektirir. |

Kapsamlı keşfin ilk iki sonucunda `checkedDeploymentCatalog` kullanın.
Bu, kapsamı yok sayan eski denetleyicilerden gelen ilgisiz satırları reddeder.
Kaydedilmiş bir rota yetki sağlamaz. Mevcut süreç durumu için
[çalışan sürüm](#understand-what-is-built-and-what-is-running) bölümünü izleyin.

## Komut referansı {#command-reference}

| Komut | Amaç |
| --- | --- |
| `omnitron release build <project>` | Sabitlenmiş proje ve çalışma zamanı commit'lerini derler |
| `omnitron release list` | Denetleyici yapılarını ve kaydedilmiş dağıtım geçmişini listeler |
| `omnitron release status <project>` | Yığın yerleşimini, süreç durumunu ve ayrı dağıtım geçmişini gözlemler |
| `omnitron release show <id>` | Commit'leri, geçitleri ve yapıları inceler |
| `omnitron release attest <id>` | Bir yığın için prob sonuçlarını kaydeder |
| `omnitron release push <id>` | Yapılandırılan yapı deposuna yükler |
| `omnitron release pull <id>` | Saklanan bir sürümü getirir ve doğrular |
| `omnitron release prune` | Saklama politikasını önizler veya uygular |

Tam seçenek kümesi için bir komut üzerinde `--help` kullanın.

## Çalışan sürümü bozmadan hazırlama {#prepare-without-damaging-the-running-release}

Uzak uygulama kurulumu, paket sürümü ve yapıt özetiyle tanımlanan ayrı bir dizin kullanır. Bir paket sürümünü yeniden kurmak, o anda çalışan dizini temizlemez. Başarısız bir aktarım, arşiv doğrulaması veya hedef denetimi mevcut uygulama dosyalarını olduğu gibi bırakır. Denetlenmiş sürümler varışta hiçbir zaman paket kurmaz. Açık eski geliştirme paketi yolu ayrı kurulum ve motor denetimlerine sahiptir; reddedilmiş bir denetlenmiş sürüm için yedek geri dönüş yolu değildir.

Kurulum makbuzu, değişmemiş uygulama SDK'sını ve yükünü, üretici ve tüketici kimliklerini, tam yürütme hedefini ve fiziksel sahip bağlamasını kaydeder. SDK baytları eşleşse bile başka bir sahibin makbuzunun yeniden kullanılması reddedilir. Hazırlık aşaması bir uygulama modülünü değerlendirmez. Kurulu bir girdi, önyükleme içgözlemi veya betik yürütmesinden önce makbuz denetimini geçmelidir; eksik veya değiştirilmiş bir makbuz onu sessizce bir geliştirme uygulamasına dönüştüremez.

Her düğüm için, yeni önyükleme tanımları yayınlanmadan önce seçilen tüm yapıtların başarıyla kurulması ve göç işlemlerini tamamlaması gerekir. Bir hazırlık başarısız olursa o düğümdeki hiçbir aday etkinleştirilmez. Önceki başarılı göç işlemleri halihazırda kesinleşmiş olabilir: bu, uygulama veritabanları genelinde tek bir işlem değildir. Geriye dönük uyumlu şema değişiklikleri ve doğrulanmış veritabanı yedekleri kullanın.

Yayınlama, seçilen dağıtımın dışındaki uygulamaların tanımlarını korur, açık konak yükseltme sözleşmesinin sürüm yollarını kancalarını koruyarak günceller ve özel önyükleme dosyalarını atomik dosya değiştirme yoluyla yazar. Düğüm üzerindeki özel bir kayıt anlık görüntüsü, yayınlama/kayıt hatası sonrasında önceki yapılandırmanın geri yüklenmesini destekler. Çok dosyalı bir yayınlama kesintiye uğrayabilir; konak yükseltme ön denetimi tutarsız yapılandırmayı reddeder. Yapılandırmanın geri yüklenmesi tek başına çalışan süreçlerin geri alındığını kanıtlamaz; uygulama sağlığını ve dağıtım sonucunu inceleyin.

### Çalışan çalışma kopyasının ilerisinden derleme {#published-source}

Temiz ve kayıtlı bir çalışma kopyasının A revizyonunda kalması gerekirken yayınlanan dalının B revizyonu için hazır olduğunu varsayın. Tek bir `xec update stack-auto` işlemi için, ayrı bir özel ilke dosyasında `builder` altına bir `publishedSource` nesnesi ekleyin. Bu nesne tam olarak üç alan alır.

| Alan | Gerekli kanıt |
| --- | --- |
| `localCommit` | A'nın tam SHA değeri. Seçili dal, yerel dal referansı ve HEAD birbirleriyle uyumlu olmalıdır. |
| `commit` | B'nin tam SHA değeri; A'dan türemiş farklı bir commit olmalıdır. Yerel uzak-izleme referansı ve uzak depo tarafından duyurulan dalın her ikisi de B'yi göstermelidir. |
| `remoteSha256` | Onaylanmış getirme URL'sinin sonunda yeni satır karakteri olmayan küçük harfli SHA-256 özeti. Uzak deponun bir getirme URL'si ve bununla özdeş bir gönderme URL'si olmalıdır. |

Düzenleyici, kayıtlı çalışma kopyasını ve bağımlılıklarını yerinde bırakarak doğrulanan izleme referansından temiz bir anlık görüntü derler. Dağıtım öncesinde iki revizyondan birinde veya uzak depoda yapılan bir değişiklik güncellemeyi engeller. Yanıt kaybı sonrasında inceleme, hazırlık, etkinleştirme ve mutabakat işlemleri için aynı ilkeyi koruyun. Sonradan yapılan bir dal değişikliği, gönderilmiş bir işlemin çalışıp çalışmadığını size söyleyemez. Yeni bir karar vermeden önce makbuzunu inceleyin.

Bu kip `--watch` seçeneğini dışlar. Yerel dalı izlemek için `publishedSource` alanını atlayın. Arka uç devri için tüm [geçmiş bağlama makbuzlarını](./backend-handoff.md#historical-mounts) ayrıca doğrulayın.

### Seçici testler, düzenleyici derlemeleri ve çevrimdışı paketler {#selective-tests-and-issuer-builds}

- **Seçici test önizlemesi ve yürütmesi:** Bir derlemeyi başlatmadan önce sabitlenmiş bir revizyonda hangi test kapılarını çalıştıracağını önizleyin:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (döndürülen `--test-scope <digest>` parametresini geçirmek derlemeyi tam olarak o seçime bağlar; `--test-base` geçmişi olmayan sığ klonların etkilenen kümeyi kanıtlayamayacağını unutmayın). Seçici kapılar uygulayan projeler `scripts/gates.mjs --only=...` komutunu sunar. Üretici yapıtlarını içe aktaran yığınlar, `StackReleaseRequirements` içinde `release.requiredProducerGates` kuralını da zorunlu kılabilir.
- **Düzenleyici derlemeleri ve çevrimdışı kayıt defteri paketleri:** Sürüm derlemesini `omnitron release build ... --issuer <node-id> --run-id <uuid>` ile kayıtlı bir düzenleyici düğümüne devredin (veya derleme planını `omnitron release plan-build ... --capture-for --workflow --issuer ...` ile inceleyin). Canlı kayıt defteri erişimi olmayan Linux x64 düzenleyici derlemeleri için `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` aracılığıyla doğrulanmış bir çevrimdışı yansı sağlayın.
- **Çevrimdışı web alt ağacı ve yerel `sourceStamp` doğrulaması:**
  `inspectReleaseArtifact`, statik web derlemeleri için `subtree: { directory, manifestSha256, artifactSha256 }` ve yerel yapıtlar için `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) alanlarının her ikisini de doğrular.
- **Tedarik edilen SDK benimsemesi ve geri alma hazırlığı:** Temiz bir Omnitron revizyonunu `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` ile paketleyin ve `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` aracılığıyla benimseyin. Bir tüketici yığınını yeni bir kayıt defteri SDK sürümüne geçirmeden önce, geri alma anlık görüntüsünü `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` ile hazırlayın.

### Değişmez statik varlık havuzları {#immutable-static-asset-pools}

Kullanıcılar ön yüz dağıtımları arasında açık sekmeler tuttuğunda `ChunkLoadError` hatasını önlemek için, önceki karma değerli varlıkları konağın `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` dizinindeki değişmez varlık havuzunda saklayın:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Her istek `(project, stack, app)` sahibini ve tam dizin SHA-256 bildirimini beyan eder. Yayınlama, farklı baytlara sahip URL çakışmalarını reddeder, çökme kurtarması için kalıcı bir bekleyen bildirim kaydeder ve mevcut olmayan varlıklar için (hiçbir zaman bir SPA HTML geri dönüşü olmadan) `Cache-Control: no-store` başlığıyla gerçek `404` yanıtları sunar. Sunucu tarafı dağıtım betikleri `@omnitron-dev/omnitron/operations` modülünden `RemoteDeployer.carryPreviousBuildForward` (sahip kapsamlı), `immutableAssetsRoot(owner)` ve `publishLocalAssets` işlevlerini kullanabilir.

### Eski site trafik sunarken ağ geçidini hazırlama {#prepare-gateway}

Doğrudan bir ağ geçidi için, **ilk** Files teslimatı sırasında hazırlama isteğinde bulunun. İncelenmiş bir uygulama ilkesine sahip derlenmiş bir denetleyici çalışma kopyasından, geçiş yapmadan önce sonucu incelemek üzere hazırlık aşamasında durun.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Hazırlık, orijinal site yayında kalırken aday ağacı doğrular. Mevcut bir hazırlık özgün girdilerini korur. Etkinleştirme sırasında `preserve` geçişi çalışan altyapıyı ve incelenen kaynak ve hedef ağaçları denetler. Bir geri dönüş ayrıca seçilen nesli de denetler.

Sürüm mevcut tek bir OpenResty modülünü değiştiriyorsa, her iki eşin de `--stage-gateway-lua` seçeneğini desteklemesi gerekir. Bunu ilk hazırlıkta `--stage-direct-gateway` ile birlikte ekleyin. Bağlanmış ağaçta yalnızca `0644` kipine sahip tek bir normal `lua/<name>.lua` dosyası değişebilir. Dizin aynı ağ geçidi kapsayıcısında salt okunur olarak bağlı kalmalıdır.

Korunan durdurma sırasında alıcı, bağlı baytları doğrular, yapılandırmayı test eder ve doğrulamadan sonra bir kez yeniden yüklemeye izin verir. Aynı ana süreç altında kararlı yedek çalışan süreçler gözlemlemelidir. Bir yanıt eksikse veya çalışan süreçler saparsa her iki derlemeyi, durdurma kaydını ve alıcı günlüğünü saklayın. Başka bir eylemde bulunmadan önce işlemi mutabakatla doğrulayın. Yeniden yüklemeyi tekrarlamayın.

Doğrudan bir ağ geçidi yüklemesi yayınlamadan önce reddedilirse, alıcı CLI `GATEWAY_UPLOAD_REFUSED` ile çıkar ve canlı seçiciyi veya çalışan uygulamaları değiştirmeden alıcı günlüğünü korur. Hem denetleyici hem de alıcı CLI yalnızca statik öğeleri içeren tek bir yeniden denemeyi inceleyebilir:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

İnceleme ve yeniden denemede `--stage-direct-gateway` ve `--stage-gateway-lua` seçeneklerini atlayın; Xec özgün hazırlama girdilerini hazırlık günlüğünden kurtarır. İnceleme, özgün isteği, alıcıdaki her iki kurulu uygulama ağacını, canlı seçiciyi ve ret kanıtını doğrular (protokol 1 arşiv boyutu ve SHA-256 ile eşleşen tek dokunulmamış reddedilen yüklemeyi denetler; protokol 2 tipli ret mührünü doğrular). Yeniden deneme; uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik ağacı hazırlar.

Korunmuş kapsayıcılara sahip yerel bir çalışma ağacı yığını için, yerel tek bir `lua/*.lua` değişikliğini Git commit'lerine ve canlı bağlı dosyalara karşı incelemek ve tasdik etmek üzere [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) komutuna bakın.

`omnitron fleet publish-assets`, değişmez genel varlıkları ayrıca saklar. Bir düğüm kimliği veya `--local` seçin ve `--request` ile sahibi ve sabitlenmiş kaynak envanterlerini sağlayın. Makbuz, eklenen ve yeniden kullanılan dosyaları raporlar. Bu, bir geçiş boyunca eski karma değerli parçaların tarayıcılar için erişilebilir kalmasını sağlayabilir.

Dağıtım protokolü, yayınlamadan önce özel `0600` arşiv tanımlayıcıları (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB sınırı) ve tanımlayıcı-kimlik denetimleriyle kayıtlı hizmet hesabı olarak çalıştırılan gizli alıcı komutları kullanır: `omnitron fleet verify-published` her iki kurulu uygulama ağacını ve sahip kanıtını doğrular, `omnitron fleet probe-static` hizmet hesabını ve özel kilit dizinini denetler, `omnitron fleet receive-static` arşivi stdin üzerinden aktarır ve doğrular, `omnitron fleet review-static` ret kanıtını salt okunur olarak inceler, `omnitron fleet select-static` doğrudan seçiciyi denetler veya değiştirir ve `omnitron fleet gateway-operation` onaylı bir yayınlamayı yürütür. Bu çalışanları elle çağırmak yerine incelenen dağıtım iş akışını çalıştırın. Bkz. [konak yükseltme kılavuzu](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-UPGRADES.md).

Uyumlu aynı-SDK geri dönüş sürümü hazırlamayı (`xec recovery-handlers`), geçmiş kayıt defteri göç programlarını doğrulamayı (`reviewRegistryCliRelease`) ve kayıtlı bir PostgreSQL veri sahibini koordine etmeyi (`xec migrate-release`) gerektiren eklemeli PostgreSQL göçleri için bkz. [İncelenmiş eklemeli PostgreSQL göçleri](./migrations.md#reviewed-additive-postgres-migrations).

### Sonraki artalan süreci başlatmasını doğrulama {#verify-daemon-startup}

Kontrollü bir artalan süreci yükseltmesinden önce Omnitron, hizmet veren envanteri yeni bir artalan sürecinin diskten yükleyeceği yapılandırmayla karşılaştırır. Eksik uygulamalar veya bayat sürüm yolları, artalan süreci durdurulmadan önce ön denetimde başarısız olur. Çatallanan bir artalan sürecinin gerçek Node çalıştırılabilir dosyası yakalanır ve konağın genel Node bağlantısını değiştirmeden kontrollü yeniden başlatma için yeniden kullanılır. Systemd yükseltmeleri, yakalanan birimin çalışma zamanı bağlamasını korur. Geri yükleme sonrasında uygulamaya özgü sağlık denetimleri geçmelidir.

Çalışma zamanı olmayan yeni düğümler varsayılan olarak Node 22.23.4 kullanır. Mevcut çalışma zamanları bir dağıtım tarafından genel olarak değiştirilmez. Başka yazılımlar çalıştıran bir konağı yükseltirken uygulama motoru uyumluluğunu denetleyin ve açıkça kapsamlandırılmış bir çalışma zamanı veya denetleyici yapılandırması kullanın.
