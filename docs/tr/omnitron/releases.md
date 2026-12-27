---
id: "tr/omnitron/releases"
slug: "/tr/docs/omnitron/releases"
title: "Sürümler ve doğrulama"
description: "Sabitlenmiş proje ve çalışma zamanı commit'lerinden derleyin, artifact'ları doğrulayın, bir yığın üzerinde onaylayın ve kurtarma yolunu koruyun."
locale: "tr"
canonicalId: "omnitron/releases"
canonicalSha256: "a9e2452d7b24d583"
---

# Sürümler ve doğrulama {#releases-and-verification}

`omnitron release`, bir artifact'ı derleme işlemini dağıtma işleminden ayırır. Bir
sürüm, uygulamalarını derlemek için kullanılan **proje commit'ini** ve
**Omnitron commit'ini** kaydeder. Derleme temiz klonlarda çalışır; geçitlerini
(gates), artifact'larını ve manifest'ini saklar.

## Yerel SDK geliştirme ve kayıt defteri dağıtımları {#local-sdk-development-and-registry-deployments}

Çalışma alanınız için [kayıt defterini yapılandırın](../getting-started/package-registry.md#project). Derleme çalıştırıcısına ayrı bir okuyucu verin. Bir sürüm oluşturmadan önce sabitlenmiş sürümlerin erişilebilir olduğunu doğrulayın.

pnpm kataloğunuzda tam platform sürümlerini ve ortaya çıkan kayıt defteri kilit
dosyasını commit edin. Yerel bir framework checkout'u ile `omnitron sdk init`,
tüketici deposu için küçük bir pnpm hook'u hazırlar. Bu hook'u ve güncellenmiş
kilit dosyasını commit edin. Kurulu bağımlılıklarını değiştirmeden önce çalışma
ağacı uygulamalarını durdurun. Tüketici çalışma alanından şu komutu çalıştırın:

```sh
omnitron sdk dev /work/framework --stack dev
```

Bu komut seçili paketleri derler ve çalışma alanı içe aktarıcıları (importers)
genelinde fiziksel çözümlemelerini doğrular. `.omnitron/dev-sdk` altındaki özel
bir profil, normal kurulumlara, test komutlarına ve IDE'lere yerel geçersiz
kılmaları ve pnpm kilidini sağlar. Platformu düzenlerken komutu çalışır durumda
tutun. Kaynak değişikliklerini izler, başarılı derlemeleri bekler ve ardından
adlandırılmış yerel yığında izleme politikası etkinleştirilmiş etkilenen çevrimiçi
uygulamaları yeniler. Bir Vite ön yüzü, seçili paketlerin derlenmiş modüllerini
normal HMR yolu üzerinden sunabilir. Uygulama yeniden yüklemesini kendiniz
yönetmek için `--stack` bayrağını atlayın. Profili ayrı olarak kurmak için
`--no-watch` kullanın. `omnitron sdk dev --stack dev` ile devam edin. Kaydedilen
seçim kalıcıdır, ancak izleyici bir ön plan sürecidir: komut sonlandığında durur.

Seçimi değiştirmek öncelikle mevcut bağımlılık kurulumunu ve derleme çıktılarını
`OMNITRON_DEV_CACHE` içinde saklar. Bu kurtarma kopyası uygulama veritabanı
yedeklerinden ayrıdır: `sdk recover` komutunun yeniden derleme veya başka bir
bağımlılık çözümlemesi olmadan önceki tam SDK baytlarını geri yüklemesini sağlar.
Önbelleği, bildirilen saklanan baytlar için yeterli alana sahip bir geliştirme
birimine koyun. Açık bir tek seferlik yeniden derleme veya gözden geçirilmiş
başlatma da seçim zaten etkinken bir kurtarma kopyası saklar. Bir Turbo önbellek
isabeti yine de çıktı dizinindeki dosyaların yerini alabilir.

Omnitron 0.4.13'ten itibaren her SDK ilerleme satırı bir sonraki aşamayı adlandırır
ve tamamlanan aşamanın süresini toplam geçen süreyle birlikte verir. Envanter
seçili dosyaları ölçer. Saklama aşaması bunları kopyalar ve kopyaları kontrol
eder. Doğrulama ise özgün dosyaları yeniden kontrol eder ve kurtarma kanıtını
kaydeder. Bildirilen MiB miktarı bağımlılıkları ve üretilen çıktıları kapsar.

Dosya okumaları, girdi kontrolleri ve bağımsız kopyalamalar sınırlı eşzamanlılıkla
çalışır. Kanıt; içeriği, kip izinlerini (modes) ve sembolik bağlantıları
deterministik sırada kaydeder. Kopyalama başarısız olursa, özel hazırlık
(staging) dizini kaldırılmadan önce tüm aktif yazıcılar işini bitirir. Kurtarma,
yabancı düzenlemeleri veya sahipliği belirlenemeyen kesintiye uğramış bir yazma
işlemini reddeder. Kurtarmadan önce kaynak tüketicilerini durdurun; zaman aşımı,
eski bir yazıcının durduğunun kanıtı değildir.

Kasıtlı olarak durdurulmuş bir çalışma ağacı yığını için, önce son durdurmanın
altyapıyı koruduğunu doğrulayın. Bu durdurulmuş durum üzerinde yeni bir başlatma
incelemesi alın ve ardından özetini (digest) SDK izleyicisine verin:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

İzleyici SDK'yı derler ve o durdurma için tek bir başlatma ister. Onaylanan ilk
uygulama nesilleri SDK makbuzlarını (receipts) oluşturur. Yanıt kaybolursa,
yeniden denemeden önce bildirilen durumu inceleyin. Kendi HMR'ını yöneten
uygulamalar (`watch: false`) ayrı olarak raporlanır. Tek bir gözden geçirilmiş
başlatma için `--no-watch` ekleyin.

`omnitron --json sdk status` etkin kaynağı ve doğrulanmış içe aktarma sayısını
raporlar. Mevcut makbuzları sahibin geçerli nesilleriyle karşılaştırmak için
`--stack dev` ekleyin.
Geliştirme SDK'sını kullanan uygulamaları durdurduktan sonra, proje kilit
dosyasındaki dağıtımla eşleşen komutu seçin.

| Proje dağıtımı | Geliştirmeden dönüş | Doğrulama |
| --- | --- | --- |
| npm paketleri | `omnitron sdk registry` | Kurulu sürümler ve SHA-512 değerleri dondurulmuş kayıt defteri kilit dosyasıyla eşleşir. |
| Commit edilmiş SDK arşivleri | `omnitron sdk vendored` | Arşiv Git blob'ları, kilit dosyası hash'leri, kurulu paket dosyaları ve geçişli framework bağımlılıkları eşleşir. |

Sürüm derlemelerinde bu girdiyi zorunlu kılmak için kök paket manifest'inde `omnitron.release.frameworkInput` değerini `"registry"` veya `"vendored"` olarak ayarlayın. Vendored (depo içi) bir sürüm için, `--omni-commit` ile tam framework revizyonunu ve yeniden üretim için kaynak deposunu sağlayın. Derleyici, projeyi kurmadan önce arşivleri kontrol eder. Dağıtım geçişi kesintiye uğradıysa `omnitron sdk recover` kullanın.

## Bir artifact'ı yeniden derleme {#rebuilding-an-artifact}

Hedefli bir derleme, arka plan servisiyle (daemon) aynı yığın adlarını çözümler.
Temiz checkout içindeki kayıtlı dizinden `omnitron.stacks.json` dosyasını okur,
ardından ad çakışmalarında öncelik verecek şekilde ekosistem dosyasındaki
bildirimleri uygular. Artifact seçimi, veritabanı geçiş (migration) programları
ve ağ geçidi statik dosyaları bu çözümlenmiş eşlemeyi kullanır. Geçersiz bir
yığın dosyası derlemeyi durdurur.

Ekosistem yapılandırmasını içeren dizini kaydedin. Derleyici tüm depoyu seçilen
commit'te klonlar ve bu yapılandırmayı kayıtlı yolundan okur. Buradan başlayarak
depo köküne doğru en yakın commit edilmiş `pnpm-lock.yaml` dosyasını bulur.
Bağımlılık kurulumu, çalışma alanı derlemeleri ve geçitler o kilit dosyasının
dizinine aittir. İç içe geçmiş bir yapılandırma, monorepo kilit dosyasını
paylaşabilir. Manifest, göreli yolunu `project.directory` içinde kaydeder.

Her önyükleme (bootstrap) uygulamasının çalışma zamanı bağımlılığı olarak
`@omnitron-dev/titan` paketini bildirin. Paketleme sırasında derleyici, kurulu
uygulama grafiği içinde genel giriş noktasını çözümler. Yalnızca bir üst çalışma
alanı tarafından sağlanan bir Titan bağımlılığı, arşiv yazılmadan önce bu
kontrolü geçemez.

Depoya işlenmiş kilit dosyaları ve sabitlenmiş paket yöneticileriyle temiz proje
ve framework commit'lerinden derleyin. Temiz bir framework paketindeki derleme
zaman damgası commit zamanıdır; sürüm kaydı ise derlemenin gerçekte ne zaman
çalıştığını kaydeder. Git meta verisi olmayan bir kaynak dışa aktarımı, derleme
damgası için tam Unix saniyesi cinsinden `SOURCE_DATE_EPOCH` sağlayabilir. CI,
bağımsız olarak derlenmiş ve paketlenmiş iki arşivin SHA-256 değerlerini
karşılaştırır ve dosya içeriğinin veya çalıştırılabilir izinlerinin değişmesinin
hash'i değiştirdiğini doğrular.

Eşit arşiv hash'leri teslim edilen baytları tanımlar. Tek başlarına çalışan bir
süreci tanımlamazlar veya macOS için derlenmiş yerel bağımlılıkların Linux'ta
çalışacağını kanıtlamazlar. Bir yığını kontrol ederken başlatma makbuzunu ve
hedefin çalışma zamanını kullanın.

### Derleme depolamasını seçme {#choose-build-storage}

Yerel derleyici, sürüm kataloğu, artifact incelemesi ve budama işlemleri aynı
`OMNITRON_RELEASES_DIR` dizinini kullanır. Bu değişken olmadan sürümler
`$OMNITRON_HOME/releases` (varsayılan: `~/.omnitron/releases`) altında tutulur.
Kaynak checkout'larını, kurulu derleme bağımlılıklarını, günlükleri ve
artifact'ları ayrılmış bir diske yerleştirmek için bu değişkeni hem denetleyicinin
hem de CLI'ın ortamında ayarlayın.

Önce bağlı (mounted) bir derleme diskinde dizinleri oluşturun. Örneğin:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Sürüm dizini mutlak bir yol olmalı ve hâlihazırda mevcut olmalıdır. Erişilemeyen
bir disk işlemi başarısız kılar; Omnitron yedek bir bağlama yolu oluşturmaz veya
sistem diskine geri dönmez. Geçici derleme çıktıları, işletim sisteminin geçici
kök dizini (macOS/Linux'ta `TMPDIR`, Windows'ta `TEMP`/`TMP`) altında benzersiz ve
özel bir dizin kullanır. Her alt süreç bu özel dizini alır; normal tamamlanma,
başarısızlık ve iptal durumlarında bu dizin kaldırılır. Derleme sürecinin ani
sonlanması geride geçici veriler bırakabilir. Testler Unix soketleri
oluşturduğunda geçici kök yolunu kısa tutun. `--keep-source` kaynak
checkout'larını korur, ancak geçici dosyaları korumaz.

Depolama seçimi ana makineye (host) aittir. Derleme başına ortam geçersiz
kılmaları bu yolları değiştiremez. Dizini değiştirmek mevcut bir kataloğu taşımaz:
artifact'larını ve kayıtlarını koruyun ve herhangi bir yer değişikliğini aktif
derlemeler ve dağıtımlarla koordine edin. Çalışan bir denetleyici aynı ayarı
normal, gözden geçirilmiş etkinleştirme yoluyla almalıdır.

### Ayrı bir çalışma kopyasını doğrulama {#qualify-a-separate-working-copy}

Her checkout'ta proje tarafından sabitlenmiş Node hedefini ve pnpm sürümünü
kullanarak bağımlılıkları kurun. `verifyDepsBeforeRun: error` ayarını koruyun.
Başka bir checkout'ın tüm `node_modules` dizinine verilen bir sembolik bağlantı,
o checkout'ın çalışma alanı durumunu ve bağlantılarını da yeniden kullanır;
yalnızca eşleşen kilit dosyaları onu bu checkout'ın kurulumu yapmaz. Bunun yerine
paket yöneticisinin [içerik adreslemeli deposunu](https://pnpm.io/symlinked-node-modules-structure)
paylaşın. Temiz bir checkout üzerinde projenin bildirilen kontrollerini normal
şekilde çalıştırın:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Depo gerekli tüm paketleri zaten içeriyorsa kurulum için `--offline` kullanın.
Eksik bir paket, başarısız olmuş bir ön koşuldur. Kilit dosyasını, arşiv bütünlük
kontrollerini ve izin verilen derleme betiklerini bozulmadan koruyun. Altta yatan
bir test ikili dosyasını doğrudan çalıştırmak bir hatayı teşhis etmeye yardımcı
olabilir, ancak normal paket yöneticisi giriş noktasının geçtiğini kanıtlamaz.
Yerel bağımlılıklar seçilen Node, işletim sistemi ve mimari ile eşleşmelidir.

Çalışma kopyası kontrolleri o çalıştırma sırasında mevcut olan dosyaları kapsar.
Bir sürüm için amaçlanan kaynağı commit edin ve mevcut derleyiciyi kullanın.
Temiz klonlar oluşturur, dondurulmuş kilit dosyasından kurulum yapar ve
bildirilen geçitleri ve artifact'ları kaydeder. Vendored framework arşivleri
için tam kaynak revizyonunu ve bunu içeren yerel bir depoyu sağlayın; derleyici
bunların baytlarını yeniden üretir ve doğrular. Yeniden üretim, Turbo önbellek
okumaları devre dışı bırakılmış hâlde, yardımcı üretim/bildirim adımları dâhil
olmak üzere framework'ün bildirilen `pnpm run build` komutunu çalıştırır. Kısmi
bir görev listesini bunun yerine koymaz. Sonuç, uygulama kurulumu veya geçitler
çalıştırılmadan önce commit edilmiş her arşivin SHA-512 değeriyle eşleşmelidir.
Yerel bir Git deposu desteklenen bir kaynaktır ve push gerektirmez.

Güncel SDK paket derlemeleri derleyiciyi çalışma alanı kilit dosyasından çözümler.
Tarihsel bir SDK için, o revizyonun gerektirdiği derleme araçlarını yalıtılmış
derleyicinin `PATH` değişkeninde tutun. Derleme betikleri `npx` çağırıyorsa,
sabitlenmiş Node.js dağıtımıyla birlikte gelen npm CLI'ını dâhil edin. Tam
sürümü doğrulamadan önce paketin bildirilen derlemesini aynı imajda, aynı `PATH`
ve ağ politikasıyla çalıştırın. Tam derleme makbuzu ortaya çıkan artifact'ları
tanımlar.

Yalıtılmış bir denetleyici dizini, doğrulama kayıtlarını ve çıktıyı çalışan bir
denetleyicinin kayıt defterinin dışında tutar. Deneme için yeni bir dizin
oluşturun, arka plan servisini durdurulmuş hâlde bırakın ve her iki komut için de
aynı dizini kullanın:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Bir monorepo içinde iç içe bulunabilen `omnitron.config.ts` dosyasını içeren
dizini kaydedin. Geçitleri çalışma alanının `package.json` dosyasındaki
`omnitron.release.gates` aracılığıyla veya mevcut `scripts/gates.mjs` dosyasıyla
bildirin; asla her ikisini birden kullanmayın. İkisi de yoksa manifest `not-run`
kaydeder; bir artifact testlerin geçtiğinin kanıtı değildir. `OMNITRON_HOME`
denetleyici durumunu yalıtır; test veritabanlarını, uygulama portlarını veya
harici servisleri yalıtmaz. Bunları projenin kontrolleri için ayrıca yapılandırın.

### Paket yöneticisi çözümleme semantiğini koruyun {#keep-package-manager-resolution-semantics}

Doğrulanmış bir sürüm, dondurulmuş lockfile'ından yüklenen production bağımlılık grafiğini korur. Derleme yeniden kullanımı (build reuse), geçerli pnpm override kurallarını, sıralamalarını ve yerel override arşiv içeriklerini hash'ler. Bu sayede sürüm nitelikli dosyalar, takma adlar, üst pakete özgü seçiciler ve bağımlılık kaldırma işlemleri başka bir paket yöneticisinin kurallarına dönüştürülmeden aynı derleme kimliğine dahil olur. Aynı yoldaki arşiv baytlarını değiştirmek yeniden kullanımı geçersiz kılar; başka bir geçici yoldaki özdeş bir checkout ise geçersiz kılmaz. Yerel override arşivleri seçili çalışma alanı içinde kalmalı ve doğrulanmış baytlarını korumalıdır.

npm ile kurulabilir bir kaynak paketi farklı bir çıktıdır. Desteklenen override biçimleri daha dardır. Özellikle, pnpm'deki `parent>child` doğrudan alt bağımlılığı hedeflerken, iç içe geçmiş bir npm override'ı daha derin alt bağımlılıkları da etkiler. Omnitron, etkisini genişletmek yerine desteklenmeyen bir dönüştürmeyi reddeder. Sürüm nitelikli yerel arşivler de doğrulanmış sürüm yolunu gerektirir:

```bash
omnitron release build <project>
```

Bu işlem, seçilen hedef için doğrulanmış kurulu bağımlılık grafiğini paketler. Kaynak, lockfile, arşiv veya çalışma zamanı kabul kontrollerini gevşetmez. Doğal [pnpm override semantiğine](https://pnpm.io/settings/dependency-resolution#overrides) ve [npm paket override semantiğine](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) bakın.

### Depo kimliğini kimlik bilgilerinden ayrı tutun {#keep-repository-identity-separate-from-credentials}

Depo adresleri CLI, Console ve dışa aktarılan manifestlerde herkese açık derleme kökeni (provenance) bilgisine dönüşür. Kimlik doğrulama için bir Git credential helper veya SSH agent kullanın. Sürüm derlemeleri; klonlamadan veya bu adresleri kaydetmeden önce HTTP kullanıcı bilgisi, parola, sorgu parametreleri veya fragment içeren uzak URL'leri reddeder. Standart SSH kullanıcı adları ve yerel depo yolları desteklenmeye devam eder.

Mevcut güvenli olmayan veya hatalı biçimlendirilmiş bir manifest, güvenli bir ret nedeni ile **invalid manifest** (geçersiz manifest) olarak raporlanır; tamamlanmamış bir derleme olarak gösterilmez. Katalog, gömülü üretici manifestleri dahil olmak üzere ham üst verilerini gizli tutar. Kabul kontrolü, sabitlenmiş baytlarını değiştirmeden aynı kimlikleri doğrular. Doğrulanmış özgün bir manifesti geri yükleyin veya kimlik bilgisi içermeyen bir uzak depo ile yeni bir sürüm oluşturun; seçili bir manifesti düzenlemek özetini (digest) geçersiz kılar.

### Bağımsız proje işlemleri {#independent-project-operations}

Bir proje ekibi CLI'dan veya Console'daki **Releases → Build** üzerinden bir denetleyici derlemesi gönderebilir. Her ikisi de aynı Netron servisine gönderim yapar. Döndürülen iş kimliği, işi istemciler genelinde tanımlar. İstemciyi kapatmak işi denetleyici gözetiminde bırakır.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Kurulu araçları, derleme yuvalarını ve yayınlama desteğini incelemek için `omnitron --json release preflight` komutunu çalıştırın. Console derleme iletişim kutusu da aynı yetenekleri okur ve tek bir özel derleyiciye sahip eski denetleyicilerle uyumlu çalışır. Farklı projeler eşzamanlı olarak derlenebilir. Yinelenen bir gönderim mevcut iş kimliği ile reddedilir. İşi takip etmek veya iptal etmek için bu kimliği kullanın. Denetleyici varsayılan olarak en fazla iki derleme başlatır veya tek CPU'lu bir derleyicide bir derleme başlatır. CPU, bellek, disk ve test servisi kapasitesine uygun olacak şekilde örnek yapılandırmasında `releaseBuildConcurrency` değerini ayarlayın. Sonraki projeler gönderim sırasına göre bekler. Kuyruktaki bir işi iptal etmek, onu kurulum veya yürütme öncesinde kaldırır. Çalışan her işin kendi kaynak dizini, günlükleri, süreç grupları ve iptal sinyali vardır.

Kuyruktaki ve çalışan işler projenin **Releases** görünümünde listelenir. Genel çalışma alanı projeler genelindeki aktif işleri gösterir. Operatörler bir işi iptal edebilir. İzleyiciler ilerlemesini inceleyebilir. Ortam değişkeni override'ları yönetici erişimi gerektirir. İş geçmişi ortam değişkeni adlarını saklar ancak değerlerini hariç tutar. Denetleyici yeniden başlatıldıktan sonra, nihai bir manifest sonucu kurtarır. Tamamlanmamış bir iş kesintiye uğramış olarak tanımlanır ve inceleme için erişilebilir olur. Yeniden denemek için yeni bir gönderim başlatın.

#### Kalifiye bir sürümü dağıtma {#deploy-a-qualified-release}

Node yürütülebilir dosyası, ABI ve libc dahil olmak üzere yürütme hedefiyle eşleşen bir makinede derleme yapın. Ön plandaki `release build` giriş noktası, çalışan bir denetleyicisi olmayan izole CI derleyicilerini destekler. Yapılandırılmış, paylaşılan S3 uyumlu bir sürüm deposu, kalifiye sürümleri bir derleyici ile denetleyici arasında taşır. Dizin, tüm baytlar ulaştıktan sonra yayınlanır. Güncel yazıcılar her yükü SHA-256 ile adresler ve koşullu bir S3 PUT kullanarak format 2 dizini işler. Aynı kimlik altında farklı derlemelere sahip eşzamanlı yayıncılar, kazanan yükün üzerine yazamaz. Aynı derlemenin eşzamanlı ölçümleri mevcut dizinle birleştirilir. Okuyucular, sürümü kurmadan önce her yükü ve manifesti doğrular.

Format 2 yazmalarını etkinleştirmeden önce paylaşılan bir depoya yayın yapan veya oradan çeken denetleyicileri yükseltin. Güncel okuyucular format 1'i de kabul eder. Değiştirilmemiş eski bir dizin format 1'de kalır. İçeriğini güncellemek veya bir onarım başlatmak, doğrulanmış bir format 2 anlık görüntüsü yayınlar. Halihazırda kurulu uygulamalar yerel seçimlerini kullanır. S3 uç noktası koşullu PUT işlemlerini ve güçlü ETag'leri desteklemelidir.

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

Denetleyici yapılandırılmış bir hedef bildirdiğinde, **Releases → Build a release** ekranı **Publish verified build to shared store** seçeneğini sunar. Her iki istemci de aynı işi gönderir. Yayınlama, tüm kapılar geçildikten ve istenen artifact'ler derlendikten sonra başlar. Nihai alındı dizin SHA-256 özetini içerir. Bir denetleyici yanıtı kaybederse, işi inceleyin ve tamamlanan derlemeyi uzlaştırmak için `release push <id>` komutunu kullanın. İzole bir derleyici yine de ön planda bir derleme çalıştırabilir ve yapılandırılmış bir makineden `release push` ile doğrulanmış dizinini yayınlayabilir.

**Releases → Deploy** ve stack'in sürüm iletişim kutusu, bir katalog seçimini veya tam bir sürüm kimliğini kabul eder. İlk kontrol salt okunurdur. **Fetch and verify**, eksik bir sürümü denetleyici kataloğuna aktarır ve hedef kabul kontrolünü yineler. Hazırlık aşaması ayrıca yerel bir stack için kurulu arşivleri de hazırlar. Aynı eksik sürümü isteyen farklı stack'lerdeki operatörler indirmeyi paylaşır. Tamamlanmamış bir yerel dizin, inceleme için olduğu gibi bırakılır. Açıkça belirtilen bir `stack start --release` komutu yapılandırılmış deponun kendisinden getirme yapabilir. Otomatik sürdürme kurulu seçimi kullanır.

Başlatma sırasında etkileşimli CLI ve Console; seçilen proje, stack ve sürüm için değişen düğüm ve uygulama gözlemlerini gösterir. İletişim kutusu yürütme devam ederken stack'i açabilir. Tamamlanmış bir aktarım veya erişilemeyen bir ilerleme akışı başlatma işlemini sonlandırmaz. Dağıtımın ardından başlatma alındılarını ve uygulama hazır olma durumunu inceleyin. Geri alma, aynı kabul ve başlatma işlemleri aracılığıyla önceki doğrulanmış sürümü kullanır. Bir migration kalıcı verileri değiştirdiğinde veritabanı uyumluluğunu kontrol edin ve stack'e özgü bir kurtarma noktası saklayın.

Derleme yuvaları ve dağıtım kiralamaları farklı kaynakları korur. Ayrık düğümlerde projeler bağımsız olarak dağıtılır. Değişmez dağıtımlar, paylaşılan bir düğümdeki tanımlanmış bir yazıcı için beş dakikaya kadar bekler. Stack bildiriminde `settings.deploymentLeaseWaitSeconds` değerini 0 ile 1800 arasında ayarlayın. Sıfır değeri çakışmayı anında bildirir. `stack progress` ve Console dağıtım görünümü meşgul düğümü ve onu tutan stack'i gösterir. Bekleme sırasında edinilen diğer düğümler serbest bırakılır. Çakışma sonrası ilk değişiklikten önce yeni bir kabul kontrolü yapılır. Çözümlenmemiş bir uzak komut inceleme gerektirir. Değişmez bir dağıtım için kiralamalarını edinebilmek üzere tüm hedef düğümlerin erişilebilir olması gerekir.

Kontrol düzlemi tasarımı, paylaşılan ana makineler için sahiplik sınırlarını ve hata senaryolarını açıklar. [Çoklu proje dağıtım denetimi ve tasarımı](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migration kökenini inceleme {#inspect-migration-provenance}

Bir uygulama artifact'i, sahibi olan Git paketini `artifacts[].packageSource` içinde kaydeder. `migrations` haritası izlenen migration dosyalarını tanımlar; `migrationPrograms` ise dosya adları `migrations` içermeyen kayıtlar dahil olmak üzere açıkça bildirilen giriş modüllerini tanımlar.

Bildirilen her giriş; kaynak yolunu, Git blob'unu ve SHA-256 özetini, ayrıca gerçek paketlenmiş kapanımdan (closure) gelen derlenmiş yolu ve SHA-256 özetini kaydeder. Derleyici, dağıtımla aynı veritabanı sahipliğini ve stack override'larını kullanır. `--for <stack>` ile o stack'in bildirimlerini kaydeder. Seçili bir stack olmadığında, yapılandırılmış stack'leri birleştirir ve çakışan bağlamaları reddeder. Uygulama veya migration kodunu çalıştırmadan fiziksel dosyaları ve commit edilmiş kaynak baytlarını doğrular.

Program kökeni, bir veritabanında hangi migration'ların çalıştığını kanıtlamaz ve içe aktarılan her kaynak dosyanın envanterini çıkarmaz. Bir migration eklenirken kayıt (registry) değişebilir; parmak izi değişmez migration dosyası haritasından ayrıdır. Paylaşılan Kysera çalıştırıcısı, uygulanan migration gövdelerini veritabanı geçmişiyle karşılaştırmaktan sorumlu olmaya devam eder. İçe aktarılan uygulamalar üreticinin kayıtlarını korur. Eski bir artifact'teki eksik kayıtlar **unknown** (bilinmiyor) anlamına gelir ve boş bir migration dosyası haritası migration programlarının bulunmadığını kanıtlamaz.

### Bir arşivi çalıştırmadan inceleme {#inspect-an-archive-without-running-it}

Araçların derlenmiş modülleri, yerel ikili dosyaları veya statik varlıkları çevrimdışı olarak incelemesi gerektiğinde herkese açık `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın:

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

İncelenen depodan bağımsız olarak, gözden geçirilmiş sürüm seçiminden `trustedManifestSha256` değerini alın. Sonuç; tüketici artifact'ini, özgün üreticisini ve hedefini, doğrulanmış kapanımını ve istenen her dosyanın boyutunu ve SHA-256 özetini içerir. Varsayılan depo `releasesRoot` ile geçersiz kılınabilir.

İnceleme; sürüm yüklemeyi, sınırlı çıkarmayı ve tam kapanım doğrulamasını yeniden kullanır. İnceleme makinesinden farklı bir hedefi kabul eder ve asla uygulama kodunu içe aktarmaz, bir sahip başlatmaz veya bir kurulum kaydetmez. İstenen dosyalar fiziksel normal üyeler olmalıdır. Hash hesaplama akış üzerinden yapılır; `includeContents` seçimi dosya başına en fazla 4 MiB ve istek başına en fazla 16 MiB içeriğe izin verir. Başlatma girişine ek olarak en fazla 64 dosya istenebilir. Özel geçici kopyalar hem başarı hem de hata durumunda silinir. Mevcut tam ağaç doğrulayıcısının kaynak sınırları geçerliliğini korur.

Bu, dağıtım iznini, geçilen sürüm kapılarını, uygulama davranışını veya migration güvenliğini değil; güvenilen manifeste karşı bütünlüğü kanıtlar. Kayıtlı bir derlenmiş başlatma, kapanım veya hedef içermeyen eski bir arşiv reddedilir. Paylaşılan yükleyici seçili sürümdeki tüm arşivleri doğrular; bu nedenle eksik veya bozuk bir kardeş artifact de incelemenin reddedilmesine yol açar.

### Çalıştırma hedefini eşleştirin {#match-the-execution-target}

Doğrulanmış bir uygulama arşivi; derlenmiş kodunu, üretim bağımlılıklarını,
kurulu isteğe bağlı paketleri ve çözümlenmiş eş (peer) bağımlılıkları içerir. Arşivi hedef işletim
sistemi, mimari, Node ikili dosyası ve libc ile derleyin. `omnitron release show <release>` komutu ve
**Releases → Built with** alanı hedefi gösterir. Daha eski manifestler *Target not
recorded* ifadesini görüntüler. JSON çıktısı ayrıca Node çalıştırılabilir dosyasının özetini (digest) içerir.

Uygulama, kendi eksiksiz SDK'sına ve bootstrap adaptörüne sahiptir. Yerel ve uzak
kurulum aynı arşivlenmiş bağımlılık grafiğini korur: paket baytları, eş bağımlılıklar,
isteğe bağlı bağımlılıklar ve modül kimlikleri derleme tarafından kabul edilenlerle aynı kalır.
Bağımsız olarak güncellenen bir sahip (owner), süreç denetimini ve birebir aynı Node
çalıştırılabilir dosyasını sağlar; uygulamanın Titan veya Omnitron paketlerini değiştirmez.
Uygulama SDK commit'i ve sahip commit'i ayrı kimliklerdir ve farklı olabilir.

Her iki yol da aynı sınırlı arşiv açma ve kapanış (closure) doğrulamasını kullanır.
Çalıştırmadan önce arşiv özetini ve boyutunu, derlenmiş başlatma girişini,
özel paket grafiğini, tüm yükü (payload), hedefi ve izin verilen Node seçeneklerini doğrularlar. Doğrulanmış
teslimat, bağımlılık kurmadan veya grafiği yeniden bağlamadan çevrimdışı çalışır.
Bir uyuşmazlık, nedenini belirterek işlemi reddeder; kurulu bir arşivi değiştirmek yerine
gerekli hedef için yeniden derleyin veya bildirilen girdiyi onarın.

Uzak kabul ve doğrulanmış teslimat, aynı kimliği doğrulanmış yerel (native) sahip
yoklamasını kullanır. Bu yoklama kayıtlı denetleyiciyi (supervisor), canlı süreci, mühürlü çalışma zamanını ve
özel Netron yerleşik çalıştırma protokolü 1'i doğrular. Yoklama, hedefi
denetleyici ve SSH oturum açma kabuğundan bağımsız olarak sahibin gerçek Node çalıştırılabilir dosyasıyla ölçer.
Kabul süreci platform, mimari, Node sürümü, yerel ABI,
çalıştırılabilir dosya SHA-256 özeti ve libc değerlerini her bir yapının (artifact) üreticisiyle karşılaştırır. Eşleşen bir framework
commit'i bu kanıtın yerini tutamaz; farklı framework commit'leri geçerlidir.

Alıcı arka uç, arşiv çıkarıcıyı onaylanmış çalışma zamanından sağlar;
sahip ise çalıştırma bağlamasını (execution binding) sağlar. Teslimat, kayıt ve başlatma öncesinde sahip kimliği, PID ve denetleyici dönemi (epoch)
kontrol edilir.
Bilinmeyen bir protokol, bağımlı bir arka plan servisi (coupled daemon) veya değişmiş bir yetki işlemi reddeder.
Bu kontroller mevcut rol ve alıcı yalıtımı (recipient-fencing) gereksinimlerini korur;
düğümler arası bir işlem (transaction) değildir. Daha eski bir sahip, daha yeni başlatma makbuzu yetenekleri talep etmeden
uygulamasının kendi uyumlu SDK'sını çalıştırabilir.

İsteğe bağlı `NODE_OPTIONS=--max-old-space-size=<MiB>` ayarı arşivde kaydedilen
değerle eşleşmelidir. Ek modül yolları, yükleyiciler (loader) ve ön yüklemeler (preload)
onaylanamaz. Başlatmadan sonra sahip; uygulama giriş noktasını, çalışma zamanını ve
kurulu dosya ağacını doğrular. Başlatma makbuzu, CLI ve Console'un teslimat
geçmişini bir sürecin gerçekte çalıştırdığı sürümden ayırt etmesini sağlar.

### Yanıt kaybolduktan sonra uzak başlatmayı yorumlayın {#remote-start-evidence}

Kesintiye uğrayan bir bağlantı iki ayrı soru bırakır: Alıcı düğüm uygulamayı başlattı mı? Denetleyici hangi sürümün çalıştığını doğrulayabilir mi? Bir başlatmayı tekrarlamadan önce alıcının başlatma makbuzunu, çevrimiçi uygulama sayısını ve uygulama sağlığını kontrol edin.

**0.4.16 sürümünde kullanılabilir.** Denetleyici, bir SSH yanıtı kaybolduktan sonra alıcının kapsamlı tanılama bilgisini okuyabilir. Bekleyen bir sonucu, zaman aşımını, kopan bir arka plan servisi (daemon) bağlantısını ve değişmiş bir yapılandırmayı ayırt eder. Kısmi bir başlatma, çevrimiçi uygulama sayısını içerebilir. Ham CLI çıktısı alıcı düğümde kalır. [Uygulama](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b126370b38d207a3a7e07)

Aynı kaynak revizyonunda, tamamlanmamış tek kontroller ilk Docker sağlık yoklamaları olduğunda sağlama (provisioning) işlemi iki dakikaya kadar bekleyebilir. Uygulama kurulumundan önce aynı konteyner kimliklerini ve tüm sağlama sonucunu kontrol eder. [Sağlama değişikliği](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### Yerel bir yığını sabitleyin {#pin-a-local-stack}

Yerel bir yığın (stack), uygulama kodunu geliştirici çalışma kopyasından (checkout) ayrı tutabilir.
Seçili sürümü, sonraki başlatmalar için kullanılacak arşivi ve manifesti tanımlar.
Kayıtlı projenin yapılandırması çalışma dizinlerini,
ortam değişkenlerini, veri konumlarını ve altyapıyı sağlamaya devam eder. Hiç sürüm seçmemiş bir yığın,
çalışma ağacından (working tree) başlatılmaya devam eder.

Kabul süreci, yapılandırmanın kaynak girdilerini sürüm commit'i ile karşılaştırır.
Göreli içe aktarmalar (relative imports) aynı depodaki kardeş yapılandırmalara veya herhangi bir yerdeki paylaşılan dosyalara ulaşabilir;
bu dosyalar ve dağıtılan yapılandırma dizinleri kontrole dahil edilir.
Kullanılan bir sembolik bağlantı ve çözümlenmiş hedefi birlikte değerlendirilir:
yalnızca bağlantıyı değiştirmek, mevcut baytları birebir aynı olan başka bir yapılandırmayı sessizce seçemez.
Dizin yollarındaki bağlantılar dahil olmak üzere kullanılan her bağlantı izlenmelidir;
çözümlenmiş hedefi aynı depo içinde kalmalı ve yok sayılan (ignored) bir kaynak girdisi olmamalıdır.
Aynı kurallar dağıtılan yapılandırma dosyaları tarafından kullanılan bağlantılar için de geçerlidir.
İzlenmeyen veya depo dışına çıkan bağlantılar, yok sayılan hedefler, depo dışından içe aktarılan kodlar
ve kendi doğrulanmış bağlaması olmayan bir Git alt modülü içindeki kaynaklar kabul edilmez.

Bir girdi envanteri hatası hazırlığı durdurur; kontrol edilen dosya kümesini sessizce
daraltmaz. Yapılandırma tarafından açıkça okunan makineye özel gizli anahtarlar (secrets) gibi sıradan yok sayılan çalışma zamanı dosyaları,
baytları sürüm commit'ine göre doğrulanmayan çalışma zamanı girdileri olarak kalır.
Bu istisna, yok sayılan içe aktarılmış kodu veya kullanılan bir sembolik bağlantının yok sayılan hedefini kabul edilebilir kılmaz.
Bir kaynak makbuzu, güvenilir yapılandırma kodunun okuyabileceği her harici dosyayı veya hizmeti onaylamaz.

1. Proje sürümünü yerel çalıştırma hedefi için derleyin. Her uygulamanın
   paketlenmiş bir giriş noktasına ve eksiksiz bir üretim bağımlılık grafiğine ihtiyacı vardır. Bootstrap
   uygulamaları kendi uyumlu Titan ve Omnitron adaptörlerini çözümlemelidir. Varsayılan olarak
   paketlenmiş bootstrap dosyası `dist/bootstrap.js` şeklindedir. Paketi içinde farklı bir
   derlenmiş JavaScript dosyası seçmek için uygulamanın `releaseEntry` alanını ayarlayın.
2. `omnitron --json stack prepare-release <project> <stack> <release>` komutunu çalıştırın.
   Hazırlık işlemi arşivleri doğrular ve onları özel bir dizinde aşamalandırır.
   Yığın trafik sunarken çalıştırılabilir. Başarılı bir hazırlık işlemi
   `prepared: true`, `ok: false`, `state: "requires-stop"` bildirebilir. Dosyalar
   hazırdır ancak etkin uygulamalar hâlâ önceki kodu kullanmaktadır.
   Bağımsız sahiplenilen bir yerel yığın için `declarations: "refresh-required"`,
   denetleyicinin korumayı gözden geçirebilmeden önce bu belirli adaydan bildirimlere (declarations)
   ihtiyaç duyduğu anlamına gelir. Bir yönetici, mevcut dağıtım hizmet verirken
   `omnitron topology refresh <project> <stack> --release <release>` komutunu çalıştırır.
   Uygulama bazındaki yakalama hatalarını inceleyin.
   Kabul durumunu tekrar kontrol edin ve durdurmayı planlamadan önce gerçek kaynakları
   gözden geçirmek için `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` komutunu çalıştırın. Durdurma gerektiren bir
   yerleştirme bu durumu bildirmeye devam eder.
3. `omnitron --json stack status <project> <stack>` çıktısından mevcut seçimi kaydedin
   ve bir uygulama bakım penceresi üzerinde mutabık kalın. Veritabanlarını ve diğer
   yığın konteynerlerini çalışır durumda tutmak için
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` komutunu inceleyin, ardından
   aynı modu `--review <digest>` ile çalıştırın. Bu işlem uygulamaları durdurur,
   otomatik devam etmeyi devre dışı bırakır ve altyapı sahipliği ile
   seçili sürümü korur. Devam etmeden önce her durdurma makbuzunu onaylayın.
   `--keep-infrastructure` bayrağını yalnızca gözden geçirilen plan konteyner kaldırmayı içerdiğinde atlayın.
   Kurtarma için önceki sürümü veya çalışma ağacını kullanılabilir durumda tutun.
4. `omnitron stack start <project> <stack> --release <release>` komutunu çalıştırın.
   Uygulama hazır olma durumunu ve kaynağa özgü sağlık kontrollerini doğrulayın. Denetleyici
   kurtarması dahil olmak üzere sonraki yalın bir başlatma aynı manifesti seçer. Proje
   yeniden yüklemeleri fiziksel sürüm girişini korur.

Denetleyici, seçili kimliği ve manifest SHA-256 özetini SQLite'ta saklar. Sahip,
tanımları değişirken uygulamaları yalıtılmış (fenced) halde tutar. Sahip geçiş sırasında
bir onayı (acknowledgement) kaybederse, işlemi tamamlamak için açık bir başlatma komutu vermeden
önce yığını inceleyin. Değişmiş veya eksik sürüm içerikleri başlatmayı engeller.

Denetleyici çökme kurtarmasını test etmeden önce, yeni nesil (generation) için
`execution.recovery.status` değerinin `ready` olduğunu kontrol edin. Bir uygulamayı durdurmak veya
başlatmak önceki sertifikayı geçersiz kılar. Bir sonraki sertifikadan önce meydana gelen bir çökme,
yerleşik sahibin uygulamalarına hizmet vermeye devam etmesine ve denetleyicinin (supervisor)
mutabakat beklemesine neden olur. Bkz. [Arka uç çökmesi sonrası
kurtarma](./backend-handoff.md#recovery-after-a-backend-crash).

Geri almak (rollback) için, etkilenen uygulamaların durduğunu onaylayın ve aynı
başlatma komutunu önceki sürüm kimliğiyle çalıştırın. Orijinal kaynak çalışma
ağacıydıysa `omnitron stack start <project> <stack> --working-tree` kullanın.
Bu seçim sonraki yeniden başlatmaları etkiler. Kesinti sırasında gerçekleşen veritabanı göçleri (migrations),
harici yazma işlemleri ve olaylar kendi uyumluluk ve kurtarma planlarını gerektirir.
Kod geri alma işlemi bu verileri geri yüklemez.

Yerel sabitleme, macOS veya Linux üzerinde bağlı bir bağımsız çalıştırma sahibinin bulunmasını
ve derleme sırasında kaydedilmiş Node çalıştırılabilir dosya özetini gerektirir. Başka bir denetleyiciye ait olan bir tahsis (allocation),
sürümünü o denetleyiciden alır. Değiştirilebilir bir çalışma ağacı statik dizinine hizmet veren yerel bir ağ geçidi (gateway)
bu sürüm seçimini kullanamaz. Arşiv dışındaki bir betiğe veya sembolik bağlantıya dayanan bir uygulama,
sabitlenebilmeden önce bu bağımlılığı paketlemelidir.

### Yerel bir yığının uygulamalarını değiştirme {#changing-a-local-stacks-applications}

Yerel bir yığına uygulama eklendiğinde veya yığından uygulama kaldırıldığında aynı sürüm hazırlığı, gözden geçirilmiş durdurma ve açık başlatma adımlarını kullanın. Sabitlenmemiş bir geliştirme yığını, kayıtlı yapılandırmasıyla aynı sahip (owner) sözleşmesini kullanır. Sahibin `stoppedStackReconciliation@1` yeteneğini duyurması gerekir. CLI `stack prepare-release` komutu ve Console'daki sürüm kabulü ekranı, korunan kayıtlardan hangilerinin kullanımdan kaldırılacağını gösterir. Daha eski bir sahip, seçili sürüm değişmeden önce gereken sahip yükseltmesini bildirir.

1. Önceki yapılandırmayı, sürümü ve veri kurtarma planını saklayın. İçe aktarılan uygulamalar için eksiksiz üretici arşivleri dahil olmak üzere yeni yapılandırmayı ve sürümü hazırlayın. Paylaşılan bir worker'ın yalnızca betik karması, içe aktardığı SDK'yı sabitlemez.
2. **Eski yığının tamamının** durdurulmasını gözden geçirin ve tamamlayın. Korunan envanteri, hedef yapılandırmadan halihazırda kaldırılmış uygulamaları da içerir. Veritabanlarının ve diğer konteynerlerin kalması gerektiğinde `--keep-infrastructure` kullanın.
3. Yeni sürümü açıkça başlatın. Sahip, durdurulan kesin nesilleri doğrular, geçersiz hale gelmiş kaynak izleyicilerini sonlandırır, korunan tanımları günceller ve hedef grafiğin dışında kalan kayıtları kullanımdan kaldırır. Ardından bağımlılık sırasına göre normal başlatmayı kabul eder. Günlükler, yapıtlar ve altyapı korunur.
4. Her uygulamanın gözlemlenen sürümünü ve sağlık durumunu doğrulayın. Bir denetleyici kesintisinden sonra gerçek sahip durumunu inceleyin ve seçilen başlatmayı açıkça yeniden deneyin. Soğuk kurtarma aynı SQLite seçimini okur. Önyükleme ve otomatik devam ettirme işlemleri korunan uygulamaları kendi başına asla kaldırmaz.

Geri alma için mevcut yığını durdurun, önceki yapılandırmayı geri yükleyin ve önceki sürümü açıkça seçin. Daha önce kullanımdan kaldırılmış kayıtlar, söz konusu orijinal mühürlü yapıtlardan yeniden oluşturulur. Güncelliğini yitirmiş bir plan, doğrulanmamış bir süreç çıkışı, tamamlanmamış bir işlem veya başarısız bir kalıcı yazma işlemi geçişi engeller; başarılı bir kaldırma olarak değerlendirilmez.

Böylece ayrı bir geliştirme yığını HMR sağlarken, paylaşılan servisler yığını mühürlü üretici grafiğini koruyabilir. Mevcut karma bir yığını bölmek için yine de o eski yığına ait tüm uygulamaların tek bir gözden geçirilmiş durdurma işlemiyle durdurulması gerekir. Bu durum uygulama bazında kalıcı genel durdurma veya kaynak seçimi sağlamaz ve etkilediği paylaşılan servisleri gözden geçirmeden tüm yığını değiştirme işlemini güvenli hale getirmez.

### Geliştirme modu ve seçili bir sürüm {#development-mode-and-a-selected-release}

Yerel bir yığın, kayıtlı çalışma ağacını veya seçili bir sürümü çalıştırabilir. Yerel bir ana bilgisayar, `cwd` olarak kullanılan bir proje çalışma kopyası ve `watch: true` ayarı, çalışan kodun o çalışma kopyasından geldiği anlamına gelmez. Her uygulamanın gözlemlenen sürüm kimliğini ve giriş noktasını inceleyin. Paketlenmiş bir statik web sunucusu Vite çalıştırmaz veya HMR sağlamaz; çalışma kopyasını düzenlemek o sunucuyu güncelleyemez.

Mevcut kalıcı seçim **tüm yığın** için geçerlidir. `stack start --working-tree`, sonraki başlatmaları yığındaki tüm uygulamalar için değiştirir ve o yığının gözden geçirilmiş bir durdurma işlemiyle durdurulmasını gerektirir. `project reread` seçili bir sürümü korur. Şu anda çalışma ağacı ile sürüm kodu arasında uygulama bazında kalıcı bir geçiş mekanizması yoktur. Bunu taklit etmek için kurulu bir yükü değiştirmeyin veya bir sahip girişini özel olarak yeniden tanımlamayın: bu yaklaşım seçimi atlar ve kurtarma sırasında kaybolabilir.

Güvenilir bir uygulama bazlı geçiş; başlatma, yeniden okuma ve tanılama adımlarında aynı kalıcı kaynak seçiminin yanı sıra yalnızca seçilen uygulamaları kapsayan bir sahip geçişini gerektirir. Diğer süreç kimliklerini korumalı, bir denetleyici kesintisini atlatabilmeli ve geri alma için önceki kaynağı saklamalıdır. Bu sözleşme uygulanıp doğrulanana kadar, paylaşılan bilimsel veya üretim servislerini içeren bir yığın önyüz düzeltmesi amacıyla geliştirme moduna geçirilmemelidir.

### Başka bir projeden uygulama kullanma {#use-an-application-from-another-project}

Bir tüketici, bağımsız olarak derlenmiş bir üretici sürümünden bir uygulamayı sabitleyebilir. Üretici sürümü denetleyici sürüm deposunda halihazırda mevcut olmalıdır. Kimliğini ve tam `manifestSha256` değerini `omnitron --json release show <release-id>` ile alın; Console aynı özeti **Releases → Built with → Manifest SHA-256** altında gösterir. Her iki değeri de tüketici yapılandırmasına kaydedin:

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

Tüketiciyi normal `omnitron release build` komutuyla derleyin. Bu komut üretici kapılarını, arşiv boyutunu ve özetini, dondurulmuş girişi, paket kaynağını ve yürütme hedefini kontrol eder. Bu kayıtları içermeyen eski bir arşiv içe aktarılamaz. Bir tüketici takma adı, uygulamanın kendi yığınındaki adını değiştirir; arşivi yeniden derlemez veya üreticinin SDK'sını değiştirmez. Tüketici, üretici bildirim baytlarının birebir aynısını ve arşivini taşır; dolayısıyla bağımsız üretici sürümü daha sonra depodan kaldırılsa bile kendi kendine yeterli kalır. İç içe aktarmalar her üretici referansını ve bağımsız kapı sonuçlarını korur.

**Releases → Artifacts** altında, bir uygulamanın kaynağını genişleterek üretici deposunu ve commit bilgisini, SDK commit'ini, hedefini ve bildirim zincirini görebilirsiniz. CLI metin ve JSON çıktıları da aynı uygulama bazlı köken bilgisini gösterir. Tüketicinin en üst düzey kaynak alanları yine kendi derlemesini tanımlar. Bunlar kaydedilmiş derleme girdileridir; güncel başlatma gözlemleri **Deployment state** altında kalır.

İçe aktarılan uygulamalar şu anda doğrulanmış **yerel** sürüm kurulumunu kullanır. Tüketici sürümünü yukarıda açıklandığı şekilde hazırlayın ve seçin. Üreticinin Node yürütülebilir dosyası, ABI'si ve platformu yerel yürütme sahibiyle eşleşmeli; kendi bağdaştırıcısı ve bağımlılıkları arşiv içinde kalmalıdır. Varsayılan çalışma dizini kurulu pakettir. Açık bir `cwd`, harici değiştirilebilir verileri işaret edebilir ancak bir geliştirme çalışma kopyasından çalışma zamanı kodunu veya bağımlılıkları yeniden dahil etmemelidir. Bir `releaseFrom` girişi ayrıca `bootstrap`, `script`, `releaseEntry`, `releaseRoot` alanlarını geçersiz kılamaz veya bir izleyiciyi etkinleştiremez.

Hazırlık aşaması, üretici önyüklemesini çalıştırmadan kodu doğrular. Ön koşul ve topoloji ayrıntıları, normal uygulama yaşam döngüsü aracılığıyla bildirimi kullanılabilir olana kadar bilinmez; çözümlenemeyen bir içe aktarma açıkça raporlanır. Seçili bir sürüm değiştirilirken, geçiş kontrolleri gerçek üretici paketini ve mevcut geçiş dosyalarını karşılaştırır. Önceki köken bilgisinin eksik olması veya uygulanmış geçişlerin değişmiş olması güncellemeyi engeller.

İçe aktarılan bir uygulamanın uzak dağıtımı, sağlama veya kayıt değişikliklerinden önce reddedilir. Bunun için üretici tarafından yakalanmış dağıtım bildirimleri ve uyumlu bir uzak sahip gerekir; yerel bir içe aktarma bu yetenekleri sağlamaz. Daha eski yerel sahipler doğrulanmış paketi çalıştırabilir ancak başlatma makbuzu bildirmeyebilir. Seçili sürüm ve incelenen dosyalar yararlı kanıt olmaya devam eder, ancak hiçbiri doğrulanmış mevcut bir süreç kimliği olarak sunulmaz.

### Yerel bir Docker servisinde sürüm yapıtı bağlama {#mount-a-release-artifact-in-a-local-docker-service}

Bir ağ geçidi gibi bir servisin uygulama yapıtı içinde gönderilen dosyalara ihtiyacı olduğunda `infrastructure.artifactVolumes` kullanın. Örneğin, bir ağ geçidi `web` adlı sabitlenmiş bir uygulamanın `dist/public` dizinini sunabilir:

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

`web` uygulamasını `apps` içinde bildirin. Dosyaları ağ geçidi sunuyorsa ve yığının bir web süreci başlatmaması gerekiyorsa `enabled: false` ayarlayın. Sürüm oluşturucu referans verilen yapıtı dahil eder, bağlama bildirimini kontrol eder ve bildirilen tüm geçiş programlarını kaydeder. İlk tüketici sürümünü derlemek için çalışan bir yığın veya mevcut bir tüketici kurulumu gerekmez.

Yığını başlatmadan önce tüketici sürümünü hazırlayın ve seçin. Omnitron kurulu yükü doğrular ve dizinini `target` konumuna salt okunur olarak bağlar. CLI ve Console'daki yığın tanılaması, hâlâ seçim bekleyen uygulamayı, servisi ve hedefi adlandırır. Topoloji, bildirilen servisi yapıtı kurulmadan önce gösterebilir.

### Çalışan uygulamanın kökenini okuma {#read-the-executing-applications-origin}

Paketlenmiş bir uygulama, kalıcı çıktısını başlatılması için kabul edilen baytlarla ilişkilendirmek üzere genel `@omnitron-dev/omnitron/runtime` giriş noktasını kullanabilir. Normal Omnitron önyüklemesi, istekli sağlayıcılar başlatılmadan önce Titan bağımlılık enjeksiyonu aracılığıyla `RUNTIME_CONTEXT` sağlar. Bu durum Titan'ın kendisine Omnitron bağımlılığı eklemez.

`InstalledRuntimeContext` iki açık duruma sahiptir:

| Durum | Anlamı | Uygulama davranışı |
| --- | --- | --- |
| `verified` | Derlenmiş giriş, kurulu yük, SDK bağlaması, Node yürütülebilir dosyası ve izin verilen seçenekler özel kurulum makbuzuyla eşleşiyor. | Üretici ve tüketici kimliğini yeni çıktıyla birlikte kaydedin. |
| `unavailable` | Geliştirme ortamı veya eski bir kurulumda uyumlu bir köken sözleşmesi yok. | Bilinmeyen köken bildirin veya bunu gerektiren bir işlemi reddedin. |

Hatalı biçimlendirilmiş meta veriler, değişmiş bir yük veya uyumsuz bir çalışma zamanı `RuntimeOriginVerificationError` fırlatır. Bu hatalar asla `unavailable` bir bağlama dönüşmez. Doğrulanmış önyükleme alt süreçleri, derlenmiş modülleri aynı denetlenmiş kurulumdan yüklemelidir. Çalışma ağacı geliştirmesi normal yükleme yolunu korur.

Doğrulanmış bağlam `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` ve `observedAt` alanlarını içerir. İçe aktarılan yapıtlar orijinal üreticinin sürümünü, bildirimini, arşivini, proje commit'ini ve SDK commit'ini korur. Tüketici, seçili sürümü ve uygulama takma adını ayrı olarak kaydeder. Yerel hazırlık ve uzak makbuz oluşturma aynı köken eşlemesini kullanır. Uyumlu bir sahip bir tüketici bağlamasını doğruladığında, CLI ve Console bu uygulamaları seçili sürüm altında gruplar ve genişletilmiş kanıtlarda her orijinal üreticiyi korur. Bu nedenle tek bir tüketici sürümü içindeki farklı üreticiler çakışan dağıtımlarla karıştırılmaz. Eksik veya hatalı biçimlendirilmiş tüketici kanıtı asla doğrulanmış bir seçim haline gelmez; eski başlatma makbuzları orijinal anlamlarını korur.
Uzak içe aktarmalar yukarıda açıklanan dağıtım kısıtlamalarına tabi kalmaya devam eder.

`ownerAttestation` açıkça `null` değerindedir: başlangıç yükü doğrulaması bir süreç sahibi başlatma makbuzu veya çalışan belleğin sürekli doğrulaması değildir. Daha eski bir sahip, başlatma kimliği bildirilmeden uygulamayı yürütebilir. Uygulama SDK'sı desteklenmeyen sahip yetenekleri ekleyemez.

Tek başına derlenmiş bir betik için işe başlamadan önce `verifyInstalledRuntime(new URL(import.meta.url))` çağrısı yapın. Bu, gerçek betik girişini doğrular; ortam değişkenleri, bir kaynak çalışma kopyasının Git HEAD'i ve bir paket sürümü bunun yerine geçmez. Tarayıcı DTO'ları dosya sistemi veya süreç API'lerini içe aktarmadan `@omnitron-dev/omnitron/runtime/identity` üzerinden `ArtifactIdentity`, `assertArtifactIdentity` ve `parseArtifactIdentity` öğelerini kullanabilir. Ayrıştırma altı kimlik alanını doğrular; bir yapıtı kabul etmez veya çağırıcının doğru meta veri sağladığını kanıtlamaz.

Bir veri toplayıcı için harici bir akış açmadan önce bu bağlamla bir veri alım oturumu kaydedin ve alt akış işleme boyunca bu oturum kimliğini koruyun. Geçmiş satırları veya başka bir üreticinin mesajlarını mevcut toplayıcının çalışma zamanıyla yeniden etiketlemeyin. Eksik geçmiş kanıtları açıkça belirtmeye devam edin.

### Projeye özel bir sürümü paketleme {#package-a-project-specific-release}

Bir proje kendi imzalı bildirimini veya yerel yapıtlarını eklediğinde başsız `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın. Yeni bir hazırlık dizinini onaylanmış dosyalarla doldurun, ardından bildiriminizi eklemeden önce karmaları oluşturun.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sembolik bağlantıları reddeder. Arşiv yazıcı ayrıca bağımlılık grafikleri için dahili göreli bağlantıları destekler, girişleri sıralar, çalıştırılabilir bitleri korur ve dosya sistemi zaman damgalarını kaldırır. Münhasır oluşturma, iki derleyici aynı anda tamamladığında mevcut bir sürümü korur.

## Derle ve incele {#build-and-inspect}

Projeyi kaydedin ve `pnpm-lock.yaml` dosyasını commit edin. Seçilen proje
commit'i, denetleyicinin framework'ü nasıl edineceğini belirler.

- **Paket kayıt defteri (registry).** Bir çalışma alanı içe aktarıcısında `@omnitron-dev/omnitron`
  paketini bildirin. Denetleyici projenin registry yapılandırmasını çözer, orijinal
  arşivleri lockfile'daki SHA-512 özetleriyle karşılaştırır, ortak kaynak
  commit'lerini doğrular ve kurulu paket dosyalarını denetler. Yan yana bir Omnitron
  checkout'una gerek yoktur. Arşivler tam bir `gitHead` içermelidir; bu kanıta sahip
  olmayan eski paketler framework commit'lerini belirleyemez. Registry kimlik bilgileri
  sürüm bildirimine (manifest) değil, paket yöneticisi yapılandırmasına aittir.
- **Commit edilmiş framework arşivleri.** Bir çalışma alanı, yerel framework tarball
  dosyalarını Git'e sabitleyebilir. Tam kaynak commit'ini `--omni-commit <sha>` ile
  sağlayın. Sürüm derleyicisi, bu commit'i seçilen kaynaktan bağımsız olarak derler,
  paket içeriklerini arşivlerle karşılaştırır, lockfile SHA-512 özetlerini denetler
  ve kurulu paket dosyalarını doğrular. Herhangi bir barındırma sağlayıcısı veya dal
  (branch) adı zorunlu değildir. Tüketici proje tarafından yazılan bir bildirim
  (manifest), paket kökenini tek başına kanıtlayamaz.
- **Bağlı checkout (linked checkout).** Framework geliştirme için çalışma alanı
  bağlantılarını tek bir Omnitron checkout'una yönlendirin. Denetleyici, bağlı
  paketleri temiz klonundan derler. Bağlı ve registry kaynaklı framework paketlerini
  karıştırmak derlemeyi başarısız kılar.

### Derleme sonucunu okuyun {#read-the-build-result}

Saklanan bir bildirim (manifest) paketlemenin tamamlandığı anlamına gelir; sürümün
kontrollerden geçtiği anlamına gelmez. CLI ve Console, kaydedilmiş aynı kapı (gate)
ve yapıt (artifact) sonuçlarını yorumlar. `release build`, yalnızca kaydedilmiş her
kontrol geçtiğinde ve hiçbir yapıt başarısız olmadığında **0**, başarısız bir kontrol
veya yapıt için **1**, kontroller eksik veya tamamlanmamış olduğunda (`--skip-gates`,
zaman aşımları ve sonlandırılan kontroller dahil) **2** çıkış koduyla sonlanır. Bir
başarısızlık, tamamlanmamış kontrollere göre önceliklidir. Sinyaller ve daha önceki
derleme istisnaları kendi olağan sıfırdan farklı çıkış kodlarını korur.

Console, başarısız bir derlemeyi başarısız olarak işaretler, ilgili kapı veya
yapıt nedenini görüntüler ve tanı koymak için sürüm kimliğini (release ID),
bildirimi, günlükleri ve tekil sonuçları saklar. Başarılı derleme kontrolleri
dağıtım yetkisi vermez: sürüm seçilirken hedef, kaynak, çalışma zamanı, rol ve
yaşam döngüsü kabul (admission) kontrolleri yine çalıştırılır.

### Bir SDK kaynağı seçin {#choose-an-sdk-source}

Depo (repository) konumu ve güven ayrı konulardır. Omnitron, kaynak geçmişini
incelemek için bir barındırma sağlayıcısının API'si yerine Git kullanır. GitHub,
GitLab, özel sunucular, yansılar (mirrors) ve yerel depolar aynı sözleşmeyi
kullanır. Resmi paketin deposu, üst verileri (metadata) tarafından sağlanan bir
varsayılandır; bir platform gereksinimi değildir.

Proje varsayılanlarını çalışma alanının `package.json` dosyasındaki mevcut
sürüm kapılarının yanında tutun:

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

`repository` gerçek SDK kaynağını seçer. `ref` isteğe bağlıdır: tam bir
`refs/heads/...` değeri, ilgili commit'in o dala ait olmasını gerektirir; tam bir
`refs/tags/...` değeri ise o etiketle eşleşmesini gerektirir. Belirtilmemesi
`main` anlamına gelmez. Yapılandırma, seçilen proje commit'inden okunur. Seçim
tek bir sırayı izler: bir derleme geçersiz kılması (build override), commit edilmiş
`omnitron.framework`, ardından kilitlenmiş framework paketinin depo üst verileri.
Depo üst verisi olmayan eski paketler, derleyici paketinin bildirilen deposunu
kullanır. Bağlı geliştirme, açıkça bir kaynak seçilmediği sürece kendi bağlı
checkout'unu kullanır. Geçersiz açık yapılandırma, sessizce başka bir kaynak
seçmek yerine başarısız olur.

Derleme başına kasıtlı bir geçersiz kılma (override) bu seçimin yerini alır:

Console veya RPC üzerinden başka bir SDK deposu seçmek ya da boş olmayan herhangi
bir ortam değişkeni geçersiz kılması sağlamak, derleme başlamadan önce geçerli bir
yönetici oturumu ve kalıcı bir denetim amacı (audit intent) gerektirir. Git, paket
yöneticileri veya yorumlayıcılar için kaynak betikleri ve ortam ayarları,
denetleyicinin işletim sistemi kullanıcısı olarak kod çalıştırabilir. Denetim kaydı
ortam değişkeni adlarını saklar, değerlerini asla saklamaz. Boş bir ortam nesnesi
geçersiz kılma sayılmaz. Operatörler, commit edilmiş kaynak ayarlarını ve mevcut
denetleyici ortamını kullanarak kayıtlı projeleri derlemeye devam edebilir. Yerel
CLI, çağrıyı yapan işletim sistemi kullanıcısının mevcut erişim haklarıyla çalışır;
ortam doğrulaması yine uygulanır.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Entegrasyonlar ve tarayıcı formları, aynı isteği `@omnitron-dev/omnitron/release-source`
içindeki saf `parseFrameworkSource` işleviyle doğrulayabilir. Bu işlev
`FrameworkSource` sözleşmesini döndürür; bilinmeyen alanları, belirsiz ref
değerlerini ve kimlik bilgilerini reddeder; kod çekmez ve derleme izni vermez.

Console derleme iletişim kutusu aynı seçenekleri **SDK source** altında sunar.
Olağan derlemeler ek alan gerektirmez. CLI ve Console, derleme ilerlemesinde seçilen
depoyu, ref değerini ve tam commit'i raporlar. Geçersiz kılmalar derleme isteğiyle
birlikte kaydedilir ve ortaya çıkan bildirim çözümlenen depoyu, tam commit'i ve
gerekli tüm ref değerlerini saklar. Console, geçerli yönetici erişimi olmadan veya
eski bir denetleyici destek bildirmediğinde geçersiz kılmaları devre dışı bırakır;
bu denetleyiciler önceki kaynak seçme davranışlarını korur.
Kimlik bilgileri Git'in SSH aracısında veya kimlik bilgisi yardımcısında (credential
helper) kalmalıdır; parola veya HTTP belirteci (token) içeren URL'ler istek
günlüğe kaydedilmeden önce reddedilir.

Registry indirmeleri pnpm'in kendi yapılandırmasını, kimlik doğrulamasını ve HTTP
istemcisini kullanır. Temiz seçilmiş çalışma alanı `pnpm-workspace.yaml` ve `.npmrc`
dosyalarını sağlar; kullanıcı yapılandırması ise yalnızca kullanıcıya özel
`tokenHelper` komutları dahil kimlik bilgilerini sağlar. Kapsam (scope) registry'leri,
TLS ve proxy seçenekleri, dondurulmuş kurulumla (frozen install) aynı öncelik
sırasını izler. İndirme doğrulaması hiçbir zaman paket yaşam döngüsü veya `.pnpmfile`
kancalarını (hooks) çalıştırmaz. İçeriklerinin paket kimliğini belirleyebilmesi için
orijinal sıkıştırılmış baytların commit edilmiş SHA-512 ile eşleşmesi gerekir.

Denetleyiciyi `GIT_DIR` veya `GIT_OBJECT_DIRECTORY` gibi Git depo/nesne
yönlendirmeleri olmayan olağan bir ortamda çalıştırın. Kaynak doğrulaması, hangi
deponun incelendiğini değiştirebilecekleri için bu geçersiz kılmaları reddeder. Sürüm
yürütücüsü (release executor) çevresel ortam anahtarlarını devralır. Bir anahtarın
kaldırılmasını gerektiren dahili bir registry isteği, bir çalışan (worker)
başlatılmadan önce reddedilir; kısmi bir ortam, yalıtılmış bir süreç ortamı olarak
değerlendirilmez. Git kimlik bilgisi yardımcıları ve SSH yapılandırması kullanılabilir
durumda kalır.

### Yerel kaynaklardan derleyin {#build-from-local-sources}

Kayıtlı projenin yerel Git checkout'u seçilen commit'i sağlar; bu yerel girdileri
klonlamak için erişilebilir bir proje barındırma hizmeti gerekmez. Commit yalnızca
derleme makinesinde mevcut olduğunda yerel bir SDK deposunu açıkça kullanın:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Derleyici yine temiz klonlar oluşturur, dondurulmuş kurulumu (frozen install) ve
bildirilen kapıları gerçekleştirir ve arşiv içeriklerini doğrular. Hazırlanmış
bağımlılıklar veya erişilebilir bir registry gereklidir; yerel Git seçmek eksik
paketleri erişilebilir kılmaz. Tamamen çevrimdışı bir derleme için önce bu
bağımlılıkları ve tüm kapı fikstürlerini hazırlayın.

Kaynak yayınlanması (publication), derleme zamanında yapılan ayrı bir gözlemdir.
Yerel bir depo, uzaktan yayınlanmamış olsa bile geçerli bir derleme girdisi
olabilir. Ağ hatası veya erişilemeyen ata geçmişi (ancestry), bir commit'in
yayınlanmadığının kanıtı değil, **doğrulanmamış** durumdur. Önbelleğe alınmış uzak
izleme dalları (remote-tracking branches) tek başına yayınlanmayı kanıtlamaz.
Dağıtım için onaylanmış uzak yayınlamanın gerekip gerekmediğine yığının (stack)
`release.requireOnRemote` politikası karar verir. Belirtilmediğinde veya `false`
olduğunda yayınlanma bir ön koşul değildir; sürüm yine de diğer tüm gereksinimleri
karşılamalıdır. Açıkça belirtilen `true` değeri, içe aktarılan üreticiler (imported
producers) dahil olmak üzere uygulanmaya devam eder. Kaynak geçersiz kılmaları
kapıları, sağlama toplamı (checksum) kontrollerini veya bu politikayı atlamaz. Bu
durumlar hiçbir zaman bir uygulamanın nerede çalıştığını göstermez. Çevrimdışı
kullanım ayrıca seçilen kaynakların, bağımlılıkların ve bildirilen kapıların o
ortamda mevcut olmasını gerektirir.

Console'da **Releases → Built with** ve CLI komutu `omnitron release show`,
framework kaynağını ve paket sayısını tanımlar. Kaydedilen npm sürümlerini ve
bütünlük (integrity) özetlerini incelemek için CLI'da `--json` kullanın. Uzak bir
yığında, bir registry sürümü doğrulanmış bir yürütme sahibi (execution owner) ve
uyumlu bir Node hedefi gerektirir. Uygulama SDK'sı, üretici tarafından tanımlanan
tam paketlenmiş grafik olarak kalır; sahibin SDK commit'ini paylaşmak zorunda
değildir. Tek başına bir arka uç (backend) yükseltmesi, eski bir sahibi uygulamaların
yönetiminde bırakabilir.

Sürüm kabulü (release admission), yerel (native) kanıtları kurulumla aynı kayıtlı
SSH kimlik bilgileri, ana bilgisayar doğrulaması ve özel Netron uç noktası
aracılığıyla elde eder. Uyumluluğu genel daemon sürümünden çıkarmaz veya bir
uygulamanın denetleyicinin SDK'sını kullanmasını şart koşmaz. Mevcut uzak yönetilen
sahip yoklaması (managed-owner probe) Linux systemd kurulumlarını destekler;
yerel kurulum ise yerel ana bilgisayardaki yerleşik sahibini ve yerel yürütülebilir
dosyasını doğrular. Değiştirilmiş bir sahip veya denetleyici yetkisi kanıtı geçersiz
kılar. Erişilemeyen bir sahip, eksik bir hedef veya bağlı (coupled) bir daemon,
herhangi bir geçiş veya uygulama yeniden başlatmasından önce reddedilmeye yol açar.
Belirtilen durumu onarın ve sürüm kontrolünü tekrarlayın; bir derleme damgasını
(build stamp) değiştirmek uyumluluk sağlamaz.

Bir derlemeyi yeniden üretmek için `--project-commit` parametresini sabitleyin.
Bağlı kaynaklar için `--omni-commit` bir revizyon seçer. Registry paketleri için
ise arşivleri tarafından zaten sabitlenmiş olan tam commit'i denetler.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>`, o yığının ağ geçidi (gateway) ortamı için statik paketi (static
bundle) dahil eder. Dağıtım, bir derlemeyi doğrudan bağlayan (mount) eski ağ
geçitleri dahil olmak üzere, çalışan ve durdurulmuş ağ geçitleri tarafından bağlanan
derleme dizinlerini korur. Eksik bir `current-<project>-<stack>` bağlantısı başka
bir derlemeyi işaret etmez: orijinal bağlama noktası (mount) saklama temizliğinden
korunmaya devam eder. Daha yeni bir derleme yayınlandığında mevcut tarayıcı
sekmeleri içerik karmalı (content-hashed) varlıklarına erişimi sürdürür.

`--keep-source`, başarıdan sonra derleme klonlarını saklar. `--skip-gates`,
kapıları çalıştırılmadı olarak kaydeder; bu kapıları gerektiren bir yığın için
uygun, doğrulanmış bir sürüm üretmez.

Çalışma alanının mevcut kontrollerini sürüm kapıları olarak çalıştırmak için betik
adlarını çalışma alanının `package.json` dosyasında bildirin. Örneğin, her iki
betik de mevcut olduğunda `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`
ayarını yapın. Her biri sırayla `pnpm run` üzerinden çalışır. Başarısız olan veya
kesintiye uğrayan bir betik, sonraki her kapıyı `not-run` olarak işaretli bırakır.
Çalışma alanı başına tek bir kapı tanımı kullanın. Hem bu listeyi hem de
`scripts/gates.mjs` dosyasını sağlayan bir proje doğrulamada başarısız olur.

Dağıtımdan önce kapı sonuçlarını ve yapıt listesini okuyun. Bildirim (manifest)
neyin derlendiğini açıklar; daemon'un denetim izi (audit trail) bir yığının hangi
sürümü aldığını açıklar.

## Neyin derlendiğini ve neyin çalıştığını anlama {#understand-what-is-built-and-what-is-running}

Bir proje birden fazla yığına (stack) sahiptir. Bir sürüm (release), birden fazla yığına dağıtılabilen saklanmış bir derlemedir; onu derlemek veya indirmek herhangi bir uygulamayı başlatmaz. Şu gözlemleri birbirinden ayrı tutun:

| Kanıt | Neyi doğrular |
| --- | --- |
| Sürüm manifestosu | Kaynak commit'leri, derleme kapıları (build gates) ve paketlenmiş yapıtlar (artifacts) |
| Güncel yığın envanteri | Gözlemlenen süreç durumu, uygulama sayıları ve düğüm erişilebilirliği |
| Son kaydedilen dağıtım | O yığın için en son `stack.start` denetim kaydı |
| Onaylama (Attestation) | Probların neyi, hangi yığında ve ne zaman ölçtüğü |
| Git yayınlama anlık görüntüsü | Derleme sırasındaki kayıtlı kaynak yayınlama sonucu; yeni derlemeler bildirilen origin'i sorgular |

Console'da projeyi seçin ve **Releases** bölümünü açın. **Deployment state**, projenin yığınlarını, yerleşimini, çalışan/yapılandırılmış uygulama sayılarını ve son kaydedilen dağıtımı listeler. Aynı görünüm sürüm ve yığın ayrıntılarında da yer alır. Yığın ve sürüm bağlantıları bu görünümleri birbirine bağlar. Yapıt listesi, seçili proje filtresi kapsamında denetleyici (controller) üzerindeki depolamayı sayar; etkin dağıtımların sayısını göstermez. **High host load**, kontroller tamamlandığında bir derleme ana bilgisayarının beş dakikalık yük ortalamasının CPU çekirdek sayısının üzerinde olduğunu kaydeder; kapı sonuçları ayrı kalır.

Örneğin, `dev: stopped, Apps 0/6` ve `test: running, Apps 6/6`, yalnızca uzak yığının çalıştığı iki yapılandırılmış yığını tanımlar. `test` yanındaki geçmiş bir sürüm, daha sonraki güncellemelerden sonra bu süreçlerin hâlâ o derlemeyi kullandığını kanıtlamaz. Güncel sahipler (owners) doğrulanmış başlatma makbuzları (launch receipts) bildirir: sürüm kimliği, özgün manifesto SHA-256'sı, yapıt SHA-256'sı, başlatma kimliği ve doğrulama zamanı her süreç gözlemiyle birlikte taşınır. Console, yalnızca gözlemlenen her çalışan uygulamanın eksiksiz ve tutarlı başlatma kanıtına sahip olması durumunda **Launch release verified** gösterir. Eksik eşler (peers), eski sahipler, çakışan manifestolar ve karma sürümler açıkça belirtilmeye devam eder. Bir makbuz, başlatma sırasında kabul edilen yapıtı tanımlar; belleğe zaten yüklenmiş olan kodu sürekli olarak denetlemez. Başlatma kimliğini hiçbir zaman son denetim kaydından, bir dizin adından veya bir derleme önbelleği işaretçisinden çıkarmaya çalışmayın. Erişilemeyen bir düğüm veya başarısız olan bir envanter isteği durdurulmuş veya boş olarak değil, bilinmeyen olarak kalır. Başlatma makbuzları düğüme, süreç sahibine ve yerel dosya sistemine güvenir; ele geçirilmiş bir ana bilgisayara veya aynı işletim sistemi kullanıcısı ayrıcalıklarına sahip başka bir sürece karşı imzalanmış uzaktan onaylamalar değildir.

Sahip ayrıca, makbuzunun `launchId` değerinden bağımsız olarak uygulamanın güncel `generation` değerini de bildirir. Paylaşılan okuyucu, sahip bir generation sağladığında bunların eşleşmesini gerektirir. Bu durum, tek bir ana PID'ye sahip olmayan iş parçacığı işçilerini (thread workers), süreç havuzlarını (process pools) ve yalnızca işçiden oluşan uygulamaları kapsar; `pid: null` böyle bir uygulamanın durduğu anlamına gelmez. Bir alt sürecin değiştirilmesi güncel makbuzu geçersiz kılar. Kurulu uygulamalar için otomatik değiştirme, yeni süreç oluşturmadan (spawning) önce özgün yürütülebilir dosya ve yükleyici ortamı doğrulamasını yineler. Üyelik oturduğunda sahip, kurulu sürümü yeniden kontrol eder ve yalnızca bu kontrol boyunca gözlemlenen birebir canlı gözetmen alt süreçlerini (supervisor children) ve havuz işçilerini onaylar. Değişen bir dosya, başarısız kabul, eksik işçi veya eşzamanlı durdurma, nedeni açıkça **unreported** (bildirilmemiş) olarak tutar. Bu nedenle normal işçi yenileme (recycling) işlemi, uygulamanın tamamını yeniden başlatmadan doğrulanmış bir makbuzu yeniden kazanabilir. Kısmen tamamlanmış bir yeniden boyutlandırma gerçek üyeleri onaylayabilir; hazır olma durumu (readiness) ile istenen işçi sayısı ayrı gözlemler olarak kalır.

Bayat veya hatalı biçimlendirilmiş bir generation pozitif bir PID ile kurtarılamaz. generation bildirmeyen eski sahipler PID tabanlı okumalarını korur; ana PID'si olmayan uygulamalar, güncel bir sahip başlatmalarını gözlemleyene kadar **unreported** olarak kalır. Yalnızca bir arka uç güncellemesi bu eksik kanıtı üretemez. Dağıtık yığınlar için her fiziksel kopya (replica) kendi generation ve makbuzunu taşır; toplu bir satır hiçbir zaman erişilemeyen bir kopyanın yerine geçmez.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Bu salt okunur komut Console ile aynı modeli kullanır. Çıkış kodu `0`, mevcut gözlemlerin raporu çözümlediği; `2`, bildirilmemiş bir güncel sürüm veya erişilemeyen geçmiş/envanter dahil olmak üzere eksik kanıt olduğu; `1` ise komut başarısızlığı anlamına gelir. JSON çıktısı `inventory`, `history` ve yığın başına `runningRelease` alanlarını ayırır. Eski `list` ve `show` JSON çıktıları uyumluluk için `deployedOn` alanını korur ve anlamını `deploymentEvidence: "audit-history"` ile belirtir.

Başlatma kanıtı eksik olduğunda veya bir kurulumun değişmiş olabileceği durumlarda, yığının Deployment state satırındaki **Inspect installed files** seçeneğini veya CLI'da `--inspect-installed` bayrağını kullanın. Bu, görüntüleyicilerin kullanabileceği açık ve salt okunur bir işlemdir; durum yoklaması sırasında hiçbir zaman çalışmaz ve uygulamaları asla yeniden başlatmaz. Düğüm, okumasını sürece, başlangıç zamanına ve giriş noktasına ilişkin taze sahip gözlemlerine bağlar; ardından saklanan arşivlerin ve güncel önyüklemenin (bootstrap) özetini (hash) alır. Denetleyici, arşiv SHA-256'sını **ve bayt sayısını** eşleşen her proje manifestosuyla karşılaştırır.

Sonuç, saklanan bir temel sürümü kurulu değişikliklerden ayırır. Değişmiş bir önyükleme veya farklı bildirilen bir çerçeve (framework) derlemesi **modified** (değiştirilmiş) olarak işaretlenir. Yeniden kullanılan yapıtlar birden fazla sürümle eşleşebilir: tüm adaylar belirsiz (ambiguous) olarak görünür kalır. Eşleşen bir önyükleme yalnızca kısmi bir kurulum kontrolüdür; diğer dosyalar ve belleğe yüklenen içerik kanıtlanmış sayılmaz. Disk gözlemleri hiçbir zaman başlatma makbuzu oluşturmaz. Eksik arşivler, desteklenmeyen düğüm arka uçları, erişilemeyen derleme damgaları, katalog hataları ve inceleme sırasındaki değişiklikler hatalı bir eşleşmeye dönüşmek yerine açıkça bildirilir. JSON, `runningRelease` alanını değiştirmeden ayrı bir `installed` koleksiyonu ekler; değişiklikler, belirsizlik veya eksik inceleme de `2` çıkış koduyla sonlanır.

İnceleme sınırlandırılmıştır: düğüm başına bir tarama, en fazla 32 uygulama tanıtıcısı (handle), kurulum başına sekiz arşiv, arşiv başına 512 MiB ve düğüm başına 2 GiB arşiv girdisi. Arşiv alt süreçlerinin on saniyelik süre sınırı ve sınırlı çıktısı vardır; düğümün disk işi için süre sınırı 45 saniyedir. Bir yığın, dört eşzamanlı istekle en fazla 16 düğümü inceler ve süre bütçesi nedeniyle hariç tutulan düğümleri bildirir. Daha büyük kurulumlar veya eksik kaynaklar ayrı bir bütünlük araştırması gerektirir. Görüntüleyiciden hiçbir dosya yolu, ortam değişkeni veya arşiv içeriği kabul edilmez.

Nötr **History: test** etiketi kaydedilmiş bir dağıtımı ifade eder. **Git: publication recorded**, manifestonun olumlu bir kaynak yayınlama sonucu kaydettiği anlamına gelir. **Git: unpublished source**, açıkça yerel bir kaynak dahil olmak üzere olumsuz bir sonuç kaydettiği anlamına gelir. **Git: unverified**, derleyicinin yayınlamayı doğrulayamadığı anlamına gelir. Bu etiketler localhost üzerindeki yürütmeyi, yapıt deposu yükleme durumunu veya bir Git sunucusunun güncel erişilebilirliğini değil, kaynak kanıtını tanımlar.

Yeni derlemeler, bildirilen origin'in güncel dallarını ve etiketlerini sorgular. Önbelleğe alınmış uzak referanslar tek başına yayınlamayı doğrulayamaz. Eski manifestolar, kendi derleyicileri tarafından yapılan daha zayıf uzak izleme gözlemini korur; Console'u yükseltmek bu makbuzları güçlendirmez veya yeniden yazmaz. Yeni gözlemi elde etmek için yeniden derleme yapın. Mevcut `requireOnRemote` yığın ilkesi, bir yükseltmenin sabitlenmiş sürümleri veya geri almayı (rollback) sessizce geçersiz kılmaması için kaydedilen sonucu değerlendirmeye devam eder.

İçe aktarılan yapılandırmalar kendi çalışma zamanı ad alanlarını (runtime namespace) korur. Dağıtım durumu, bu ad alanını kanonik proje/yığın ile birleştirir ve en yeni kaydı seçer. Çakışan kayıtlar veya geçersiz zaman damgaları açık bir belirsizlik olarak kalır; ek bir proje kaydı gerekmez.

Tarayıcı güvenli `@omnitron-dev/omnitron/release-reading` giriş noktası, diğer istemciler için `readReleaseDeploymentState`, `stackDeploymentHistory` ve `readSourcePublication` işlevlerini dışa aktarır. Herhangi bir provizyon yapmadan, başlatmadan, durdurmadan veya dağıtmadan mevcut yığın ve denetim API'lerini bir araya getirir.

## Bağımlılık kimliği {#dependency-identity}

Yerel SDK geliştirme için yönetilen pnpm kancasını (hook) kurmak veya yükseltmek üzere `omnitron sdk init` komutunu çalıştırın. Göreli `file:` ve `link:` geçersiz kılmaları (overrides), geliştirme profilinde geçişli bağımlılıklar dahil olmak üzere tüketici çalışma alanından çözümlenir. Yayınlanmış paketler için `omnitron sdk registry`, depoya işlenmiş (committed) arşivler için `omnitron sdk vendored` kullanın.

Yerel paket (bundle), çalışma alanı paketlerini ve yerel `file:` arşiv geçersiz kılmalarını taşır. Etkin geçersiz kılmaları pnpm'den ister, her arşivin paket adını doğrular ve sürümünü ile SHA-256 özetini `BUNDLE.json` dosyasına kaydeder. Hedef, aynı baytları kurar. Eksik bir arşiv veya kaynak çalışma alanının dışındaki bir arşiv, yayınlanmış paketi sessizce seçmek yerine derlemeyi başarısız kılar. Paket tamamlanmadan önce kopya yeniden doğrulanır; paketleme sırasında bir arşivi değiştirmek derlemeyi başarısız kılar. Arşiv içerikleri, çözümleme yapılandırması ve kilit dosyaları (lockfiles), aynı sürümün değiştirilmesi dahil olmak üzere uygulama derleme önbelleğine de katılır.

Doğrudan bağımlılıklar ve isteğe bağlı bağımlılıklar, geçişli tüketicilerle aynı geçersiz kılmayı kullanır. Kayıt defteri (registry) sürüm geçersiz kılmaları da korunur. Platforma özgü ikili dosyalar hedefte kurulur; bir macOS `node_modules` ağacı hiçbir zaman Linux'a kopyalanmaz. Bir bağımlılığı npm'e yayınladıktan sonra sürümünü ve kilit dosyasını güncelleyin, yerel arşiv geçersiz kılmasını kaldırın ve dağıtımdan önce temiz bir kurulumu doğrulayın.

### Kayıt defterinden bir bağımlılığı doğrulama {#promoting-a-dependency-from-npm}

Koordineli bir Xec veya Kysera sürümü için her tam sürümü yayıncının kaydettiği SHA-512 ile karşılaştırın. Kabul edilen bir yükleme, bir dağıtım etiketi (distribution tag) ve indirilebilir bir tarball farklı zamanlarda görünür hâle gelebilir. Bir kurulumla aynı dizini (index) kullanmak için taze bir önbellekten paket adı ve tam sürümle indirin. npm yüklemeyi kabul ettikten sonra bu okuma `ETARGET` döndürürse özgün makbuzu saklayın ve kayıt defteri dizini güncellendikçe okumayı yeniden deneyin.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

İndirilen baytların SHA-512 özetini hem kayıt defteri bütünlüğü (registry integrity) hem de hazırlık makbuzuyla karşılaştırın. Tüm parti eşleştiğinde manifestoları ve kilit dosyasını birlikte güncelleyin. Minimum sürüm yaşı istisnalarını yalnızca tam ve doğrulanmış bir paket sürümüyle sınırlı tutun. Aynı Node yürütülebilir dosyası, pnpm sürümü ve hedef ile ayrı temiz kopyalardan (clean checkouts) iki derleme çalıştırın. Çalışma zamanını, uygulama arşivlerini ve statik varlıkları karşılaştırın; ardından ortaya çıkan arşivlerin hedef çalışma zamanına kabulünü test edin. Canlı sürüm kayıtları özgün özetlerine (digests) atıfta bulunmaya devam eder.

### Uzaktan aktarımı takip etme {#following-a-remote-transfer}

Proje çalışma alanında **Deployments** bölümünü açın veya `omnitron --json stack progress <project> [stack]` komutunu çalıştırın. Her uzak yığın başlatma işlemi, düğümleri genelindeki provizyon ve teslimat için tek bir işlem kimliği atar. Bu kimliği, zaman damgasını veya seçilen sürümü kopyalamak için **Transfer details** bölümünü genişletin. Bir ana bilgisayarı ve uygulama adını paylaşan iki yığın ayrı gözlemlere sahiptir. Her yığın, düğüm ve uygulama için en son rapor denetleyici belleğinde tutulur. Daha eski bir denetleyici çalışma alanı kimliği olmadan raporlar sağlayabilir; Console bunları açık bir denetimin arkasında tutar. Kaydedilmiş başlatmalar için **Audit** bölümünü, bir sürecin hangi yapıtı yüklediğine dair kanıt için ise **Releases** bölümünü kullanın.

## Bağlantılı kaynak kopyalarını doğrulama {#validate-linked-source-checkouts}

Geliştirme uygulamaları kardeş bir Omnitron kopyasını (checkout) paylaşabilir. Sürüm derleyicisi, bu göreli yerleşimi sabitlenmiş commit'lerin temiz klonlarıyla yeniden üretir. Uygulama araçları aynı doğrulamayı yalnızca Node ortamına yönelik `@omnitron-dev/omnitron/source-layout` giriş noktası üzerinden kullanabilir:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planlayıcı, birden fazla harici kaynak kökünü, çalışma alanı dışı hedefleri ve yalıtılmış derleme dizininin dışına çıkan yerleşimleri reddeder. Araçlar ayrıca kurulu bağlantıların ve paket manifestolarının mevcut olduğunu da kontrol etmelidir. Yayınlanmış bağımlılıklar kardeş kopya yerleşimine ihtiyaç duymaz. Bu doğrulamayı izin verilen bir bağlantı sayısıyla değiştirmeyin: bir çerçeve modülü eklemek, bir yerleşimin yeniden üretilebilir olup olmadığını değiştirmez.

## Dağıtılan sistemi doğrulayın {#verify-the-deployed-system}

Bir doğrulama kaydı (attestation), probların adlandırılmış bir yığın üzerinde bir sürüm hakkında neleri ölçtüğünü kaydeder.
Derlemenin başarılı olması tek başına dağıtılan uygulamanın çalıştığını kanıtlamaz.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` bayrağı, sürümün kendi problarını yığının düğümüne hazırlar ve bunları dağıtım kiralaması (deployment lease) altında çalıştırır. Proje kendi prob uygulamasını sağlar.
Arka plan servisi (daemon), sonuçları ve prob kaynaklarının köken bilgisini (provenance) kaydeder.

Bunun yerine önceden toplanmış bir sonucu göndermek için:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Tek bir giriş modu kullanın: `--on-node` veya `--from`. Arka plan servisi, doğrulama kaydının güncelliğini dağıtım geçmişine göre kontrol eder. Kaydedilen bir prob hatası başarısızlık olarak kalır; sonucun saklanması onu başarılı bir kapıya (gate) dönüştürmez.

## Bir sürümü makineler arasında taşıyın {#move-a-release-between-machines}

Arka plan servisi yapılandırmasında `releaseStore` ayarını yapılandırın ve kimlik bilgisini kasada (vault) saklayın. Aktarım komutları yapıt deposunu (artifact store) kullanır:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Bir `pull` işlemi, alınan sürümü yerelde kullanılabilir hale getirmeden önce kontrol eder.
`--root <dir>` yerel sürüm kök dizinini değiştirir. `push --repair`, bir deponun hasarlı olduğu tespit edildiğinde nesneleri yeniden yazar; bu açıkça belirtilen bir onarım işlemidir.

### Bir derleme düğümünde özel S3 {#private-s3-on-a-build-node}

Tek bir S3 kovası (bucket), farklı makinelerdeki derleyicilere hizmet verebilir. Derleyiciler doğrudan ulaşabiliyorsa HTTPS uç noktasını kullanın. Loopback arayüzüne bağlı bir MinIO servisi için, depolama ana bilgisayarındaki derleyiciyi yerel uç noktasıyla yapılandırın. Diğer derleyicilerde ise arka plan servisi yapılandırmasına aynı kovaya giden bir SSH rotası ekleyin. Omnitron, her aktarım için özel bir yönlendirme soketi açmak üzere Xec kullanır. CLI, derleme işleri ve Console aynı yapılandırmayı kullanır.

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

SSH servis hesabının yalnızca bildirilen sayısal loopback adresine ve bağlantı noktasına yerel yönlendirme yapabilmesi yeterlidir. Anahtarını bu hedefle kısıtlayın. Kabuk oturumlarını, aracı yönlendirmeyi (agent forwarding), PTY'leri ve uzak yönlendirmeyi devre dışı bırakın. Şifrelenmiş bir özel anahtar, `ssh.passphrase` içinde bir kasa girdisini adlandırabilir. Rotayı etkinleştirmeden önce, SSH sunucusu parmak izini düğüm kaydı veya başka bir güvenilir kanal üzerinden doğrulayın. S3 anahtarı erişimi bağımsız olarak denetler. Bir yazıcıyı kendi projesinin nesneleriyle sınırlayın ve okuyuculara yalnızca doğrulanmış sürümleri getirmek için gereken erişimi verin.

Yapılandırılmış hedefi görmek için `omnitron release preflight` komutunu çalıştırın veya **Releases → Build a release** ekranını açın. Bu inceleme yapılandırmayı okur. Gerçek teslimatı doğrulamak için kontrol edilmiş bir sürüm yayımlayın, başka bir ana bilgisayarda çekin ve dizin SHA-256 değerini karşılaştırın. Kapalı bir SSH rotası aktarımı iptal eder. İşlemi tekrarlamak S3 dizinini kontrol eder. Rota yapılandırılmadığı sürece farklı makinelerdeki loopback uç noktaları ayrı servislere işaret eder. İsteğe bağlı SSH yapılandırmasını devreye almadan veya paylaşılan bir kovaya format 2 dizinleri yazmadan önce katılımcı tüm istemcileri yükseltin.

Paylaşılan bir depo için her projenin ön ekine (prefix) özel bağımsız yazıcı kimlik bilgileri, tüketicilerine ise salt okunur kimlik bilgileri verin. Yazıcılara proje nesneleri üzerinde koşullu PUT ve GET izni tanımlayın. Yönetici kimliğini depolama ana bilgisayarında tutun. Bir çalışma profili atamadan önce erişimi yapay bir sürümle doğrulayın. Bir okuyucu yazamamalı, bir derleyici başka bir projenin ön ekine yazamamalı ve bilinen bir dizine yapılan anonim GET isteği başarısız olmalıdır. Katılımcı her ana bilgisayarda yapılan bir çekme işleminden ve kesintiye uğrayan bir aktarımdan sonra gerçek dizin özetini (digest) ve arşiv baytlarını karşılaştırın.

Yalnızca yönlendirme yapan bir OpenSSH hesabı `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` ve `MaxSessions 0` ayarlarını kullanabilir. Bu hesap için Unix soketi ve ters yönlendirmeyi, aracı yönlendirmeyi, X11 ve PTY tahsisini devre dışı bırakın. Düğüm başına ayrı bir anahtar verin ve yetkilendirilmiş açık anahtarları hesap tarafından okunabilir hale getirin. Etkin `sshd -T -C` politikasını doğrulayın ve izin verilen bir hedef ile reddedilen bir hedefi test edin. SSH kimlik bilgilerini ve S3 kimlik bilgilerini ilgili düğüm kasalarında saklayın.

S3 sunucusunun koşullu yazma uyumluluğunun yanı sıra güvenlik desteğini de kontrol edin. Eylül 2025 tarihli arşivlenmiş MinIO Community imajı, satıcı bülteninde belgelenen koşullar altında sahte imzasız son ek (unsigned-trailer) yazma işlemlerini kabul etmektedir. Yalıtılmış bir kova ve özel bir ağ, bir istek imzasını doğrulamaz. [MinIO güvenlik bülteni](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Kurtarılabilir yapıtları saklayın {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

`--yes` olmadan `prune` komutu neleri kaldıracağını raporlar. Uygulanan budama (pruning), en son dağıtım kayıtları tarafından adlandırılan sürümleri korur. Bu geçmiş kullanılamıyorsa veya kayıtlı bir sürümün kimliği yoksa, normal uygulanan budama işlemi reddedilir. Bu koruma mevcut süreç kimliğini doğrulamaz; kurtarma yapıtlarını açıkça saklayın ve silmeden önce bant dışı (out-of-band) dağıtımları inceleyin.

Bir yapıtı saklamak kurtarmanın yalnızca bir parçasıdır. Önceki bir uygulamanın mevcut şema ile hâlâ uyumlu olması gerekir. Bkz.
[Üretime hazırlık](../deployment/production-readiness.md).

## Proje aracı entegrasyonu {#project-tool-integration}

Uygulamaya özgü problar ve hesap araçları uygulama deposuna aittir. Omnitron düğüm aktarımını, dağıtım koordinasyonunu ve konteyner adreslerini sağlar.

Konteyner ortamı `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` ve `<PROJECT>_GATEWAY_CONTAINER` değişkenlerini kullanır. Ad alanı, kayıtlı proje adından türetilir; büyük harfe çevrilir ve noktalama işaretleri alt çizgiyle değiştirilir. Değerler yığının gerçek konteyner ön ekini kullanır. Bu nedenle `sample` adlı bir proje, konteynerleri özel bir ön ek kullansa bile `SAMPLE_PG_CONTAINER` değişkenini alır.

Bu sözleşme, özel bir uygulamanın kimliğini çerçevenin bir parçası haline getirmeden bir entegrasyon test ortamı olarak kalmasını sağlar.

Operatör tarafındaki TypeScript araçları `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` ve `StackInfrastructureManager` öğelerini `@omnitron-dev/omnitron/operations` üzerinden içe aktarabilir.
Bu bir sunucu/CLI giriş noktasıdır: tarayıcı paketlerinden uzak tutun ve aktarım kimlik bilgilerinin arka plan servisi tarafından kasasında saklanmasını sağlayın. Dağıtımları çalıştırmak ve izlemek için arayüz olarak standart CLI ve Console işlem hatları (pipelines) kullanılmaya devam eder.

### Dağıtım alındısını doğrulayın {#deployment-target}

Bir Pipeline, bir derlemeyi hazırladıktan (staging) sonra başarıyla tamamlanabilir. Amaçlanan uygulamayı da etkinleştirip etkinleştirmediğini anlamak için kayıtlı hedefi ve yürütme alındısını ayrı ayrı kontrol edin. `@omnitron-dev/omnitron/deployment-target` içindeki yardımcılar üç soruyu yanıtlar.

| Soru | Kontrol |
| --- | --- |
| Bu amaçlanan rota mı? | `registeredDeploymentTarget`, yeniden denemesi veya bağımlılığı olmayan tek bir koşulsuz Xec adımından `OMNITRON_DEPLOYMENT_TARGET` değerini okur. Hedef; proje, yığın, düğüm kimliği, operatör commit'i, revizyon ve yapıt özetini (digest) bağlar. Düğüm adımla eşleşmelidir. |
| Bu incelenen istek miydi? | `matchesDeploymentRequest`, çalıştırma ve Pipeline kimliklerini, beklenen tanım revizyonunu, hedefi ve isteğe bağlı inceleme özetini karşılaştırır. Parametreli bir çalıştırma geçerli sayılamaz. |
| Etkinleştirmeyi bildirdi mi? | `deploymentConfirmed`, çalıştırma ve tek Xec adımı için başarı, sıfır çıkış kodu ve yalnızca `status: "confirmed"` ile eşleşen `deployment` içeren bir son JSON satırı gerektirir. |

Kapsamlı keşfin ilk iki sonucunda `checkedDeploymentCatalog` kullanın.
Kapsamı yok sayan eski denetleyicilerden gelen ilgisiz satırları reddeder.
Kayıtlı bir rota herhangi bir yetki vermez. Mevcut süreç durumu için [çalışan sürümü](#understand-what-is-built-and-what-is-running) takip edin.

## Komut referansı {#command-reference}

| Komut | Amaç |
| --- | --- |
| `omnitron release build <project>` | Sabitlenmiş proje ve çalışma zamanı commit'lerini derler |
| `omnitron release list` | Denetleyici yapıtlarını ve kayıtlı dağıtım geçmişini listeler |
| `omnitron release status <project>` | Yığın yerleşimini, süreç durumunu ve ayrı dağıtım geçmişini gözlemler |
| `omnitron release show <id>` | Commit'leri, kapıları (gates) ve yapıtları inceler |
| `omnitron release attest <id>` | Bir yığın için prob sonuçlarını kaydeder |
| `omnitron release push <id>` | Yapılandırılmış yapıt deposuna yükler |
| `omnitron release pull <id>` | Saklanan bir sürümü getirir ve doğrular |
| `omnitron release prune` | Saklama politikasını önizler veya uygular |

Tam seçenek kümesini görmek için bir komutta `--help` kullanın.

## Çalışan sürümü bozmadan hazırlık yapma {#prepare-without-damaging-the-running-release}

Uzak uygulama kurulumu, paket sürümü ve yapıt özetiyle tanımlanan ayrı bir dizin kullanır. Bir paket sürümünü yeniden kurmak, o anda çalışan dizini temizlemez. Başarısız bir aktarım, arşiv doğrulaması veya hedef kontrolü mevcut uygulama dosyalarını yerinde bırakır. Denetimli sürümler varışta hiçbir zaman paket kurmaz. Açık eski geliştirme paketi yolu ayrı kurulum ve motor kontrollerine sahiptir; reddedilen bir denetimli sürüm için geri dönüş yolu değildir.

Kurulum makbuzu değişmemiş uygulama SDK'sını ve yükünü, üretici ve tüketici kimliklerini, tam yürütme hedefini ve fiziksel sahip bağlamasını kaydeder. SDK baytları eşleşse bile başka bir sahibin makbuzunu yeniden kullanmak reddedilir. Hazırlık bir uygulama modülünü değerlendirmez. Kurulu bir girdi, önyükleme içebakışı veya betik yürütmesinden önce makbuz kontrolünden geçmelidir; eksik veya değiştirilmiş bir makbuz onu sessizce bir geliştirme uygulamasına dönüştüremez.

Her düğüm için, yeni önyükleme tanımları yayımlanmadan önce seçilen tüm yapıtlar başarıyla kurulmalı ve geçiş (migration) işlemlerini tamamlamalıdır. Bir hazırlık başarısız olursa o düğümdeki hiçbir aday etkinleştirilmez. Daha önceki başarılı geçişler zaten işlenmiş olabilir: bu, uygulama veritabanları genelinde tek bir işlem (transaction) değildir. Geriye dönük uyumlu şema değişiklikleri ve doğrulanmış veritabanı yedekleri kullanın.

Yayımlama, seçilen dağıtımın dışındaki uygulamaların tanımlarını korur, açık ana bilgisayar yükseltme sözleşmesinin sürüm yollarını kancalarını muhafaza ederek günceller ve özel önyükleme dosyalarını atomik dosya değişimiyle yazar. Düğüm üzerindeki özel bir kayıt anlık görüntüsü, yayımlama/kayıt hatası sonrasında önceki yapılandırmanın geri yüklenmesini destekler. Çok dosyalı bir yayımlama kesintiye uğrayabilir; ana bilgisayar yükseltme ön kontrolü tutarsız yapılandırmayı reddeder. Yapılandırmanın geri yüklenmesi tek başına çalışan süreçlerin geri alındığını kanıtlamaz; uygulama sağlığını ve dağıtım sonucunu inceleyin.

### Çalışan çalışma kopyasının ilerisinden derleme {#published-source}

Temiz ve kayıtlı bir çalışma kopyasının A revizyonunda kalması gerekirken yayımlanan dalının B revizyonu için hazır olduğunu varsayalım. Tek bir `xec update stack-auto` işlemi için, ayrı bir özel ilkede `builder` altına bir `publishedSource` nesnesi ekleyin. Bu nesne tam olarak üç alan alır.

| Alan | Gerekli kanıt |
| --- | --- |
| `localCommit` | A'nın tam SHA değeri. Geçiş yapılmış dal, yerel dal referansı ve HEAD uyuşmalıdır. |
| `commit` | A'dan türeyen farklı bir işleme olan B'nin tam SHA değeri. Yerel uzak-izleme referansı ve uzak depo tarafından duyurulan dalın her ikisi de B'yi göstermelidir. |
| `remoteSha256` | Onaylı getirme (fetch) URL'sinin sonunda yeni satır olmayan küçük harfli SHA-256 özeti. Uzak deponun tek bir getirme URL'si ve bununla birebir aynı olan tek bir gönderme (push) URL'si olmalıdır. |

Yayımlayıcı, doğrulanan izleme referansından temiz bir anlık görüntü derleyerek kayıtlı çalışma kopyasını ve bağımlılıklarını yerinde bırakır. Gönderim öncesinde her iki revizyonda veya uzak depoda yapılan bir değişiklik güncellemeyi engeller. Kayıp bir yanıt sonrasında inceleme, hazırlık, etkinleştirme ve mutabakat için aynı ilkeyi koruyun. Sonradan yapılan bir dal değişikliği, gönderilmiş bir işlemin çalışıp çalışmadığını size söyleyemez. Başka bir karar vermeden önce makbuzunu inceleyin.

Bu mod `--watch` seçeneğini dışlar. Yerel dalı takip etmek için `publishedSource` alanını atlayın. Bir arka uç devri için, varsa [tarihsel bağlama makbuzlarını](./backend-handoff.md#historical-mounts) ayrıca doğrulayın.

### Eski site trafiğe hizmet verirken ağ geçidini hazırlama {#prepare-gateway}

Doğrudan bir ağ geçidi için, **ilk** Files teslimatı sırasında hazırlama (staging) isteyin. İncelenmiş bir uygulama ilkesine sahip derlenmiş bir denetleyici çalışma kopyasından, geçiş yapmadan önce sonucu incelemek için hazırlık aşamasında durun.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Hazırlık, orijinal site canlı kalırken aday ağacı doğrular. Mevcut bir hazırlık kendi orijinal girdilerini korur. Etkinleştirme sırasında `preserve` geçişi, çalışan altyapıyı ve incelenmiş kaynak ile hedef ağaçları kontrol eder. Bir geri dönüş de seçili nesli kontrol eder.

Sürüm mevcut bir OpenResty modülünü değiştiriyorsa, her iki eşin de `--stage-gateway-lua` seçeneğini desteklemesi gerekir. İlk hazırlıkta bunu `--stage-direct-gateway` ile birlikte ekleyin. Bağlanan ağaçta yalnızca `0644` kipine sahip tek bir olağan `lua/<name>.lua` dosyası değişebilir. Dizin, aynı ağ geçidi kapsayıcısında salt okunur olarak bağlı kalmalıdır.

Tutulan durdurma sırasında alıcı, bağlı baytları doğrular, yapılandırmayı test eder ve doğrulamanın ardından tek bir yeniden yüklemeye izin verir. Aynı ana süreç altında kararlı yedek işçi süreçleri gözlemlemelidir. Bir yanıt eksikse veya işçiler sapma gösteriyorsa, her iki derlemeyi, durdurma kaydını ve alıcı günlüğünü saklayın. Başka bir eylemde bulunmadan önce işlemin mutabakatını yapın. Yeniden yüklemeyi tekrarlamayın.

Doğrudan bir ağ geçidi yüklemesi yayımlamadan önce reddedilirse, alıcı CLI `GATEWAY_UPLOAD_REFUSED` ile çıkar ve canlı seçiciyi ya da çalışan uygulamaları değiştirmeden alıcı günlüğünü korur. Hem denetleyici hem de alıcı CLI, yalnızca statik içerikli tek bir yeniden denemeyi inceleyebilir:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

İnceleme ve yeniden deneme sırasında `--stage-direct-gateway` ve `--stage-gateway-lua` seçeneklerini atlayın; Xec, orijinal hazırlama girdilerini hazırlık günlüğünden kurtarır. İnceleme; orijinal isteği, alıcıdaki her iki kurulu uygulama ağacını, canlı seçiciyi ve ret kanıtını doğrular (protokol 1 arşiv boyutu ve SHA-256 ile eşleşen dokunulmamış tek reddedilen yüklemeyi kontrol eder; protokol 2 tipli ret mührünü doğrular). Yeniden deneme; uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik ağacı hazırlar.

Kapsayıcıları korunan bir yerel çalışma ağacı yığını için, tek bir yerel `lua/*.lua` değişikliğini Git işlemelerine ve canlı bağlı dosyalara göre incelemek ve tasdik etmek üzere [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) komutuna bakın.

`omnitron fleet publish-assets`, değişmez herkese açık varlıkları ayrı olarak saklar. Bir düğüm kimliği veya `--local` seçin ve sahip ile sabitlenmiş kaynak envanterlerini içeren `--request` parametresini sağlayın. Makbuz, eklenen ve yeniden kullanılan dosyaları raporlar. Bu, geçiş sırasında eski özetlenmiş (hashed) parçaların tarayıcılar için erişilebilir kalmasını sağlayabilir.

Dağıtım protokolü, yayımlamadan önce kayıtlı hizmet hesabı olarak özel `0600` arşiv tanımlayıcıları (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB sınırı) ve tanımlayıcı-kimlik kontrolleriyle çalıştırılan gizli alıcı komutlarını kullanır: `omnitron fleet verify-published` her iki kurulu uygulama ağacını ve sahip kanıtını doğrular, `omnitron fleet probe-static` hizmet hesabını ve özel kilit dizinini kontrol eder, `omnitron fleet receive-static` arşivi stdin üzerinden aktarır ve doğrular, `omnitron fleet review-static` ret kanıtını salt okunur olarak inceler, `omnitron fleet select-static` doğrudan seçiciyi kontrol eder veya değiştirir ve `omnitron fleet gateway-operation` onaylanmış bir yayımlamayı yönetir. Bu işçileri elle çağırmak yerine incelenmiş dağıtım iş akışını çalıştırın. Bkz. [ana bilgisayar yükseltme kılavuzu](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md).

### Sonraki arka plan hizmeti başlatmasını doğrulama {#verify-daemon-startup}

Kontrollü bir arka plan hizmeti (daemon) yükseltmesinden önce Omnitron, hizmet veren envanteri yeni bir arka plan hizmetinin diskten yükleyeceği yapılandırmayla karşılaştırır. Eksik uygulamalar veya bayat sürüm yolları, arka plan hizmetini durdurmadan önce ön kontrolde başarısız olur. Çatallanmış bir arka plan hizmetinin gerçek Node yürütülebilir dosyası yakalanır ve ana bilgisayarın genel Node bağlantısı değiştirilmeden kontrollü yeniden başlatma için yeniden kullanılır. Systemd yükseltmeleri yakalanan birimin çalışma zamanı bağlamasını korur. Geri yüklemenin ardından uygulamaya özgü sağlık kontrollerinin geçmesi gerekir.

Çalışma zamanı bulunmayan yeni düğümler varsayılan olarak Node 22.23.4 sürümünü kullanır. Mevcut çalışma zamanları bir dağıtım tarafından genel olarak değiştirilmez. Başka yazılımlar çalıştıran bir ana bilgisayarı yükseltirken uygulama motoru uyumluluğunu kontrol edin ve açıkça kapsamlandırılmış bir çalışma zamanı veya denetleyici (supervisor) yapılandırması kullanın.
