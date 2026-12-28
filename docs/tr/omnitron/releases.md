---
id: "tr/omnitron/releases"
slug: "/tr/docs/omnitron/releases"
title: "Sürümler ve doğrulama"
description: "Sabitlenmiş proje ve çalışma zamanı commit'lerinden derleyin, yapıtları doğrulayın, bir yığın üzerinde onaylayın ve bir kurtarma yolu saklayın."
locale: "tr"
canonicalId: "omnitron/releases"
canonicalSha256: "27bfe82204c9fa07"
---

# Sürümler ve doğrulama {#releases-and-verification}

`omnitron release`, bir yapıtı derleme aşamasını dağıtımdan ayırır. Bir sürüm,
uygulamalarını derlemek için kullanılan **proje commit'ini** ve **Omnitron commit'ini**
kaydeder. Derleme temiz klonlarda çalışır ve kapılarını, yapıtlarını ve
manifest dosyasını saklar.

## Yerel SDK geliştirme ve kayıt defteri dağıtımları {#local-sdk-development-and-registry-deployments}

Çalışma alanınız için [kayıt defterini yapılandırın](../getting-started/package-registry.md#project). Derleme çalıştırıcısına ayrı bir okuyucu verin. Bir sürüm oluşturmadan önce sabitlenmiş sürümlerin erişilebilir olduğunu doğrulayın.

pnpm kataloğunuzdaki tam platform sürümlerini ve ortaya çıkan kayıt defteri
kilit dosyasını commit'leyin. Yerel bir framework çalışma kopyasıyla `omnitron sdk init`,
tüketici deposu için küçük bir pnpm kancası hazırlar. Bu kancayı ve güncellenmiş
kilit dosyasını commit'leyin. Kurulu bağımlılıklarını değiştirmeden önce çalışma
ağacındaki uygulamaları durdurun. Tüketici çalışma alanından:

```sh
omnitron sdk dev /work/framework --stack dev
```

Bu komut seçili paketleri derler ve çalışma alanı içe aktarıcıları genelinde
fiziksel çözümlemelerini doğrular. `.omnitron/dev-sdk` altındaki özel bir profil,
normal kurulumlara, test komutlarına ve IDE'lere yerel geçersiz kılmaları ve
pnpm kilidini sağlar. Platformu düzenlerken komutu çalışır durumda tutun.
Kaynak değişikliklerini izler, başarılı derlemeleri bekler, ardından adı
belirtilen yerel yığında izleme politikası etkinleştirilmiş etkilenen çevrimiçi
uygulamaları yeniler. Bir Vite ön yüzü, seçili paketlerin derlenmiş modüllerini
normal HMR yolu üzerinden sunabilir. Uygulama yeniden yüklemesini kendiniz
yönetmek için `--stack` seçeneğini kullanmayın. Profili ayrı olarak kurmak için
`--no-watch` kullanın. `omnitron sdk dev --stack dev` ile devam edin. Kaydedilen
seçim kalıcıdır, ancak izleyici bir ön plan işlemidir: bu komut sonlandığında
durur.

Seçimi değiştirmek öncelikle mevcut bağımlılık kurulumunu ve derleme çıktılarını
`OMNITRON_DEV_CACHE` içinde saklar. Bu kurtarma kopyası, uygulama veritabanı
yedeklerinden ayrıdır: `sdk recover` komutunun yeniden derleme veya başka bir
bağımlılık çözümlemesi olmadan önceki SDK baytlarını birebir geri yüklemesini
sağlar. Önbelleği, bildirilen saklanan bayt miktarı için yeterli alana sahip
bir geliştirme birimine yerleştirin. Seçim zaten etkinken açıkça yapılan tek
seferlik bir yeniden derleme veya gözden geçirilmiş başlatma da bir kurtarma
kopyası saklar. Bir Turbo önbellek isabeti yine de çıktı dizinindeki dosyaların
yerini alabilir.

Omnitron 0.4.13 sürümünden itibaren her SDK ilerleme satırı bir sonraki aşamayı
adlandırır ve toplam geçen sürenin yanında tamamlanan aşamanın süresini verir.
Envanter aşaması seçili dosyaları ölçer. Saklama aşaması bunları kopyalar ve
kopyaları denetler. Doğrulama aşaması özgün dosyaları yeniden denetler ve
kurtarma kanıtını kaydeder. Bildirilen MiB miktarı bağımlılıkları ve üretilen
çıktıları kapsar.

Dosya okumaları, girdi denetimleri ve bağımsız kopyalamalar sınırlı eşzamanlılıkla
çalışır. Kanıt; içeriği, dosya kiplerini ve sembolik bağlantıları belirlenimci
sırada kaydeder. Kopyalama başarısız olursa, özel hazırlık dizini silinmeden önce
tüm etkin yazıcılar tamamlanır. Kurtarma; dışarıdan yapılan düzenlemeleri veya
sahipliği belirlenemeyen yarıda kesilmiş bir yazma işlemini reddeder. Kurtarmadan
önce kaynak tüketicilerini durdurun; bir zaman aşımı, eski bir yazıcının
durduğunun kanıtı değildir.

Kasıtlı olarak durdurulmuş bir çalışma ağacı yığını için, önce son durdurmanın
altyapıyı koruduğunu doğrulayın. Bu durdurulmuş durum üzerinde yeni bir başlatma
incelemesi alın, ardından özetini SDK izleyicisine verin:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

İzleyici SDK'yı derler ve o durdurma için tek bir başlatma ister. İlk onaylanan
uygulama nesilleri SDK makbuzlarını oluşturur. Yanıt kaybolursa, yeniden
denemeden önce bildirilen durumu inceleyin. Kendi HMR'ını yöneten uygulamalar
(`watch: false`) ayrı olarak bildirilir. Tek bir gözden geçirilmiş başlatma için
`--no-watch` ekleyin.

`omnitron --json sdk status`, etkin kaynağı ve doğrulanan içe aktarma sayısını
bildirir. Mevcut makbuzları sahibin güncel nesilleriyle karşılaştırmak için
`--stack dev` ekleyin.
Geliştirme SDK'sını kullanan uygulamaları durdurduktan sonra, proje kilit
dosyasındaki dağıtım türüyle eşleşen komutu seçin.

| Proje dağıtımı | Geliştirmeden dönüş | Doğrulama |
| --- | --- | --- |
| npm paketleri | `omnitron sdk registry` | Kurulu sürümler ve SHA-512 değerleri dondurulmuş kayıt defteri kilit dosyasıyla eşleşir. |
| Commit'lenmiş SDK arşivleri | `omnitron sdk vendored` | Arşiv Git blob'ları, kilit dosyası karmaları, kurulu paket dosyaları ve geçişli framework bağımlılıkları eşleşir. |

Sürüm derlemelerinde bu girdiyi zorunlu kılmak için kök paket manifestinde `omnitron.release.frameworkInput` değerini `"registry"` veya `"vendored"` olarak ayarlayın. Vendored bir sürüm için, `--omni-commit` ile tam framework revizyonunu ve yeniden üretim için kaynak deposunu sağlayın. Derleyici, projeyi kurmadan önce arşivleri denetler. Bir dağıtım geçişi yarıda kesildiyse `omnitron sdk recover` kullanın.

## Bir yapıtı yeniden derleme {#rebuilding-an-artifact}

Hedefli bir derleme, arka plan süreciyle aynı yığın adlarını çözümler. Temiz
çalışma kopyasındaki kayıtlı dizinden `omnitron.stacks.json` dosyasını okur,
ardından ad çakışmalarında öncelik tanıyarak ekosistem dosyasındaki bildirimleri
uygular. Yapıt seçimi, veritabanı taşıma programları ve ağ geçidi statikleri
bu çözümlenmiş eşlemeyi kullanır. Geçersiz bir yığın dosyası derlemeyi durdurur.

Ekosistem yapılandırmasını içeren dizini kaydedin. Derleyici tüm depoyu seçilen
commit'te klonlar ve bu yapılandırmayı kayıtlı yolundan okur. Oradan başlayarak
depo köküne doğru en yakın commit'lenmiş `pnpm-lock.yaml` dosyasını bulur.
Bağımlılık kurulumu, çalışma alanı derlemeleri ve kapılar o kilit dosyasının
bulunduğu dizine aittir. İç içe geçmiş bir yapılandırma monorepo kilit dosyasını
paylaşabilir. Manifest, göreli yolunu `project.directory` içinde kaydeder.

`@omnitron-dev/titan` paketini her önyükleme uygulamasının çalışma zamanı
bağımlılığı olarak bildirin. Paketleme sırasında derleyici, bunun genel giriş
noktasını kurulu uygulama grafiği içinde çözümler. Yalnızca bir üst çalışma
alanı tarafından sağlanan bir Titan bağımlılığı, bir arşiv yazılmadan önce
bu denetimden geçemez.

Depoya işlenmiş kilit dosyaları ve sabitlenmiş paket yöneticisi ile temiz proje
ve framework commit'lerinden derleyin. Temiz bir framework paketindeki derleme
zaman damgası commit zamanıdır; sürüm kaydı ise derlemenin gerçekte ne zaman
çalıştığını kaydeder. Git meta verisi olmayan bir kaynak dışa aktarımı, derleme
damgası için tam Unix saniyesi cinsinden `SOURCE_DATE_EPOCH` sağlayabilir. CI,
bağımsız olarak derlenip paketlenmiş iki arşivin SHA-256 değerlerini karşılaştırır
ve dosya içeriğini veya çalıştırılabilirlik iznini değiştirmenin karmayı
değiştirdiğini doğrular.

Eşit arşiv karmaları teslim edilen baytları tanımlar. Tek başlarına çalışan bir
işlemi tanımlamazlar veya macOS için derlenen yerel bağımlılıkların Linux'ta
çalışacağını kanıtlamazlar. Bir yığını denetlerken başlatma makbuzunu ve hedef
ortamın çalışma zamanını kullanın.

### Derleme depolamasını seçme {#choose-build-storage}

Yerel derleyici, sürüm kataloğu, yapıt inceleme ve temizleme işlemleri aynı
`OMNITRON_RELEASES_DIR` değerini kullanır. Bu değişken olmadan sürümler
`$OMNITRON_HOME/releases` içinde tutulur (varsayılan: `~/.omnitron/releases`).
Kaynak çalışma kopyalarını, kurulu derleme bağımlılıklarını, günlükleri ve
yapıtları özel bir diske yerleştirmek için bu değişkeni hem denetleyicinin hem
de CLI'ın ortamında ayarlayın.

Önce dizinleri bağlanmış bir derleme diski üzerinde oluşturun. Örneğin:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Sürüm dizini mutlak bir yol olmalı ve halihazırda var olmalıdır. Erişilemeyen
bir disk işlemi başarısız kılar; Omnitron yedek bir bağlama yolu oluşturmaz
veya sistem diskine geri dönmez. Geçici derleme çıktıları, işletim sisteminin
geçici kök dizini (macOS/Linux'ta `TMPDIR`, Windows'ta `TEMP`/`TMP`) altında
benzersiz bir özel dizin kullanır. Her alt işlem bu özel dizini alır; normal
tamamlanma, başarısızlık ve iptal durumlarında dizin silinir. Derleme işleminin
ani sonlanması geride geçici veriler bırakabilir. Testler Unix soketleri
oluşturduğunda geçici kök yolunu kısa tutun. `--keep-source` kaynak çalışma
kopyalarını korur, ancak geçici dosyaları korumaz.

Depolama seçimi ana makineye aittir. Derleme başına ortam geçersiz kılmaları
bu yolları değiştiremez. Dizini değiştirmek mevcut bir kataloğu taşımaz:
yapıtlarını ve kayıtlarını koruyun ve herhangi bir yer değişikliğini etkin
derlemeler ve dağıtımlarla koordine edin. Çalışan bir denetleyici aynı ayarı
normal, gözden geçirilmiş etkinleştirme yoluyla almalıdır.

### Ayrı bir çalışma kopyasını nitelendirme {#qualify-a-separate-working-copy}

Her çalışma kopyasında bağımlılıkları projenin sabitlediği Node hedefini ve
pnpm sürümünü kullanarak kurun. `verifyDepsBeforeRun: error` ayarını koruyun.
Başka bir çalışma kopyasının tüm `node_modules` dizinine verilen sembolik bir
bağlantı, o çalışma kopyasının çalışma alanı durumunu ve bağlantılarını da
yeniden kullanır; yalnızca eşleşen kilit dosyaları onu bu çalışma kopyasının
kurulumu haline getirmez. Bunun yerine paket yöneticisinin
[içerik adresli deposunu](https://pnpm.io/symlinked-node-modules-structure)
paylaşın. Temiz bir çalışma kopyasında, projenin bildirilen denetimlerini normal
şekilde çalıştırın:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Depo gerekli tüm paketleri zaten içeriyorsa kurulum için `--offline` kullanın.
Eksik bir paket, başarısız bir ön koşuldur. Kilit dosyasını, arşiv bütünlüğü
denetimlerini ve izin verilen derleme betiklerini bozulmadan koruyun. Altta
yatan bir test ikili dosyasını doğrudan çalıştırmak bir hatayı teşhis etmeye
yardımcı olabilir, ancak normal paket yöneticisi giriş noktasının geçtiğini
kanıtlamaz. Yerel bağımlılıklar seçilen Node, işletim sistemi ve mimariyle
eşleşmelidir.

Çalışma kopyası denetimleri o çalıştırma sırasında mevcut olan dosyaları kapsar.
Bir sürüm için hedeflediğiniz kaynağı commit'leyin ve mevcut derleyiciyi
kullanın. Derleyici temiz klonlar oluşturur, dondurulmuş kilit dosyasından
kurulum yapar ve bildirilen kapılar ile yapıtları kaydeder. Vendored framework
arşivleri için bunların tam kaynak revizyonunu ve bunu içeren yerel bir depoyu
sağlayın; derleyici baytlarını yeniden üretir ve doğrular. Yeniden üretim,
Turbo önbellek okumaları devre dışı bırakılmış olarak, yardımcı üretim/bildirim
adımları da dahil olmak üzere framework'ün bildirilen `pnpm run build` komutunu
yürütür. Kısmi bir görev listesini bunun yerine koymaz. Sonuç, uygulama kurulumu
veya kapılar çalışmadan önce commit'lenmiş her arşivin SHA-512 değeriyle
eşleşmelidir.
Yerel bir Git deposu desteklenen bir kaynaktır ve push işlemi gerektirmez.

Güncel SDK paketi derlemeleri derleyiciyi çalışma alanı kilit dosyasından
çözümler. Geçmiş bir SDK için, o revizyonun gerektirdiği derleme araçlarını
yalıtılmış derleyicinin `PATH` değişkeninde tutun. Derleme betikleri `npx`
çağırıyorsa, sabitlenmiş Node.js dağıtımıyla birlikte gelen npm CLI'ını dahil
edin. Tam sürümü nitelendirmeden önce, paketin bildirilen derlemesini aynı
imajda, aynı `PATH` ve ağ politikasıyla çalıştırın. Tam derlemenin makbuzu
ortaya çıkan yapıtları tanımlar.

Yalıtılmış bir denetleyici dizini, nitelendirme kayıtlarını ve çıktısını çalışan
bir denetleyicinin kayıt defterinden ayrı tutar. Deneme için yeni bir dizin
oluşturun, arka plan sürecini durdurulmuş halde bırakın ve her iki komut için de
aynı dizini kullanın:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Bir monorepo içinde iç içe bulunabilen `omnitron.config.ts` dosyasını içeren
dizini kaydedin. Kapıları çalışma alanının `package.json` dosyasındaki
`omnitron.release.gates` üzerinden veya mevcut `scripts/gates.mjs` dosyası
üzerinden bildirin; hiçbir zaman ikisini birden kullanmayın. İkisi de yoksa
manifest `not-run` kaydı düşer; bir yapıt, testlerin geçtiğinin kanıtı
değildir. `OMNITRON_HOME` denetleyici durumunu yalıtır; test veritabanlarını,
uygulama bağlantı noktalarını veya harici servisleri yalıtmaz. Bunları projenin
denetimleri için ayrı olarak yapılandırın.

### Paket yöneticisi çözümleme semantiğini koruyun {#keep-package-manager-resolution-semantics}

Denetlenmiş bir sürüm, dondurulmuş kilit dosyasından (lockfile) yüklenen üretim bağımlılık grafiğini korur. Derleme yeniden kullanımı, geçerli pnpm override kurallarını, sıralamalarını ve yerel override arşiv içeriklerini karma (hash) işlemine tabi tutar. Bu nedenle sürüm nitelikli dosyalar, takma adlar (aliases), üst pakete özgü seçiciler ve bağımlılık kaldırma işlemleri, başka bir paket yöneticisinin kurallarına dönüştürülmeden aynı derleme kimliğine dahil edilir. Aynı yoldaki arşiv baytlarının değiştirilmesi yeniden kullanımı geçersiz kılar; başka bir geçici yoldaki özdeş bir checkout ise geçersiz kılmaz. Yerel override arşivleri seçili çalışma alanı içinde kalmalı ve doğrulanmış baytlarını korumalıdır.

npm ile kurulabilir bir kaynak paketi farklı bir çıktıdır. Desteklediği override biçimleri daha dardır. Özellikle, pnpm'deki `parent>child` yalnızca doğrudan alt öğeyi hedeflerken, npm'deki iç içe override daha derin alt öğeleri de etkiler. Omnitron, etkisini genişletmek yerine desteklenmeyen bir dönüştürmeyi reddeder. Sürüm nitelikli yerel arşivler de denetlenmiş sürüm yolunu gerektirir:

```bash
omnitron release build <project>
```

Bu işlem, seçili hedef için doğrulanmış kurulu grafiği paketler. Kaynak, kilit dosyası, arşiv veya çalışma zamanı kabul denetimlerini gevşetmez. Bkz. yerel [pnpm override semantiği](https://pnpm.io/settings/dependency-resolution#overrides) ve [npm paket override semantiği](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Depo kimliğini kimlik bilgilerinden ayrı tutun {#keep-repository-identity-separate-from-credentials}

Depo adresleri CLI, Console ve dışa aktarılan manifestlerde herkese açık derleme kökeni (provenance) bilgisine dönüşür. Kimlik doğrulaması için bir Git credential helper veya SSH agent kullanın. Sürüm derlemeleri, HTTP kullanıcı bilgisi, parola, sorgu parametresi veya parça (fragment) içeren uzak URL'leri klonlama ya da bu adresleri kaydetme öncesinde reddeder. Standart SSH kullanıcı adları ve yerel depo yolları desteklenmeye devam eder.

Mevcut güvensiz veya hatalı biçimlendirilmiş bir manifest, güvenli bir ret nedeni ile **geçersiz manifest (invalid manifest)** olarak raporlanır; tamamlanmamış bir derleme olarak sunulmaz. Katalog, gömülü üretici manifestleri dahil olmak üzere ham üst verilerini gizli tutar. Kabul denetimi, sabitlenmiş baytlarını değiştirmeden aynı kimlikleri doğrular. Doğrulanmış özgün bir manifesti geri yükleyin veya kimlik bilgisi içermeyen bir uzak depo ile yeni bir sürüm oluşturun; seçili bir manifesti düzenlemek özetini (digest) geçersiz kılar.

### Bağımsız proje işlemleri {#independent-project-operations}

Bir proje ekibi, CLI üzerinden veya Console'daki **Releases → Build** üzerinden bir denetleyici derlemesi gönderebilir. Her ikisi de aynı Netron servisine gönderim yapar. Döndürülen iş kimliği (job ID), istemciler genelinde işi tanımlar. İstemci kapatıldığında iş denetleyici gözetiminde çalışmaya devam eder.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Kurulu araçları, derleme yuvalarını (build slots) ve yayınlama desteğini incelemek için `omnitron --json release preflight` komutunu çalıştırın. Console derleme iletişim kutusu da aynı yetenekleri okur ve tek bir münhasır derleyiciye sahip eski denetleyicilere saygı gösterir. Farklı projeler eşzamanlı olarak derlenebilir. Yinelenen bir gönderim, mevcut iş kimliği ile reddedilir. İşi takip etmek veya iptal etmek için bu kimliği kullanın. Denetleyici varsayılan olarak en fazla iki derleme veya tek CPU'lu bir derleyicide bir derleme başlatır. CPU, bellek, disk ve test servisi kapasitesine uygun olacak şekilde örnek yapılandırmasında `releaseBuildConcurrency` değerini ayarlayın. Diğer projeler gönderim sırasına göre bekler. Kuyruktaki bir işi iptal etmek, kurulum veya yürütme öncesinde işi kaldırır. Çalışan her işin kendi kaynak dizini, günlükleri, süreç grupları ve iptal sinyali vardır.

Kuyruktaki ve çalışan işler projenin **Releases** görünümünde listelenir. Genel çalışma alanı, projeler genelindeki etkin işleri gösterir. Operatörler bir işi iptal edebilir. İzleyiciler ilerlemesini inceleyebilir. Ortam değişkeni geçersiz kılmaları yönetici erişimi gerektirir. İş geçmişi ortam adlarını saklar ancak değerlerini tutmaz. Bir denetleyici yeniden başlatmasının ardından, nihai manifest sonucu kurtarır. Tamamlanmamış bir iş kesintiye uğramış olarak işaretlenir ve incelemeye açık kalır. Yeniden denemek için yeni bir gönderim başlatın.

#### Onaylanmış bir sürümü dağıtma {#deploy-a-qualified-release}

Derlemeyi; Node yürütülebilir dosyası, ABI ve libc dahil olmak üzere yürütme hedefiyle eşleşen bir makinede yapın. Ön plan `release build` giriş noktası, çalışan bir denetleyici olmadan yalıtılmış CI derleyicilerini destekler. Yapılandırılmış, paylaşılan S3 uyumlu bir sürüm deposu, onaylanmış sürümleri derleyici ile denetleyici arasında taşır. Dizin (index), tüm baytlar ulaştıktan sonra yayınlanır. Güncel yazıcılar her yükü (payload) SHA-256 ile adresler ve koşullu S3 PUT kullanarak format 2 dizinini işler. Aynı kimlik altında farklı derlemelere sahip eşzamanlı yayıncılar, kazanan yükün üzerine yazamaz. Aynı derlemenin eşzamanlı ölçümleri mevcut dizinle birleştirilir. Okuyucular sürümü kurmadan önce her yükü ve manifesti doğrular.

Format 2 yazımlarını etkinleştirmeden önce paylaşılan bir depoya yayın yapan veya buradan çekim yapan denetleyicileri yükseltin. Güncel okuyucular format 1'i de kabul eder. Değiştirilmemiş eski bir dizin format 1'de kalır. İçeriğini güncellemek veya bir onarım (repair) başlatmak doğrulanmış bir format 2 anlık görüntüsü yayınlar. Halihazırda kurulu uygulamalar yerel seçimlerini kullanır. S3 uç noktası koşullu PUT işlemlerini ve güçlü ETag'leri desteklemelidir.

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

**Releases → Build a release**, denetleyici yapılandırılmış bir hedef bildirdiğinde **Publish verified build to shared store** seçeneğini sunar. Her iki istemci de aynı işi gönderir. Yayınlama, tüm kapılar (gates) geçildikten ve istenen yapılar (artifacts) derlendikten sonra başlar. Nihai alındı, dizin SHA-256 değerini içerir. Bir denetleyici yanıtı kaybederse işi inceleyin ve tamamlanan derlemeyi uzlaştırmak için `release push <id>` komutunu kullanın. Yalıtılmış bir derleyici yine de ön planda derleme çalıştırabilir ve denetlenmiş dizinini yapılandırılmış bir makineden `release push` ile yayınlayabilir.

**Releases → Deploy** ve yığının (stack) sürüm iletişim kutusu, bir katalog seçimi veya tam bir sürüm kimliği kabul eder. İlk denetim salt okunurdur. **Fetch and verify**, eksik bir sürümü denetleyici kataloğuna aktarır ve hedef kabul denetimini yineler. Hazırlık aşaması ayrıca yerel bir yığın için kurulu arşivleri hazırlar. Aynı eksik sürümü isteyen farklı yığınlardaki operatörler indirmeyi paylaşır. Tamamlanmamış bir yerel dizin inceleme amacıyla bozulmadan bırakılır. Açık bir `stack start --release` komutu, yapılandırılmış deponun kendisinden getirme yapabilir. Otomatik sürdürme ise kurulu seçimi kullanır.

Başlatma sırasında etkileşimli CLI ve Console; seçili proje, yığın ve sürüm için değişen düğüm (node) ve uygulama gözlemlerini görüntüler. İletişim kutusu yürütme devam ederken yığını açabilir. Tamamlanmış bir aktarım veya erişilemeyen bir ilerleme akışı başlatmayı sonuçlandırmış sayılmaz. Dağıtımdan sonra başlatma alındılarını ve uygulama hazırlık durumunu inceleyin. Geri alma (rollback), aynı kabul ve başlatma işlemleri aracılığıyla önceki doğrulanmış sürümü kullanır. Bir geçiş (migration) kalıcı verileri değiştirdiğinde veritabanı uyumluluğunu kontrol edin ve yığına özgü bir kurtarma noktası saklayın.

Derleme yuvaları ve dağıtım kiralamaları (deployment leases) farklı kaynakları korur. Ayrık düğümlerde projeler bağımsız olarak dağıtılır. Değişmez (immutable) dağıtımlar, paylaşılan bir düğümde tanımlı bir yazıcı için beş dakikaya kadar bekler. Yığın bildiriminde `settings.deploymentLeaseWaitSeconds` değerini 0 ile 1800 arasında ayarlayın. Sıfır değeri çekişmeyi (contention) anında raporlar. `stack progress` ve Console dağıtım görünümü, meşgul düğümü ve onu tutan yığını gösterir. Bekleme sırasında edinilen diğer düğümler serbest bırakılır. Çekişme sonrasında ilk değişiklikten önce yeni bir kabul denetimi gerçekleştirilir. Çözümlenmemiş bir uzak komut inceleme gerektirir. Değişmez bir dağıtım için kiralamalarını edinmek üzere tüm hedef düğümlerin erişilebilir olması gerekir.

Kontrol düzlemi tasarımı, paylaşılan ana bilgisayarlar için sahiplik sınırlarını ve arıza senaryolarını açıklar. [Çoklu proje dağıtım denetimi ve tasarımı](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Geçiş kökenini inceleyin {#inspect-migration-provenance}

Bir uygulama yapısı, sahip olduğu Git paketini `artifacts[].packageSource` içinde kaydeder. `migrations` eşlemesi izlenen geçiş (migration) dosyalarını tanımlar; `migrationPrograms` ise dosya adlarında `migrations` geçmeyen kayıt defterleri dahil olmak üzere açıkça bildirilen giriş modüllerini tanımlar.

Bildirilen her giriş; kaynak yolunu, Git blob ve SHA-256 değerlerini, ayrıca gerçek paketlenmiş kapanıştan (closure) derlenen yolu ve SHA-256 değerini kaydeder. Derleyici, dağıtımla aynı veritabanı sahipliğini ve yığın geçersiz kılmalarını kullanır. `--for <stack>` ile yalnızca o yığının bildirimlerini kaydeder. Seçili bir yığın olmadan, yapılandırılmış yığınları birleştirir ve çakışan bağlamaları reddeder. Uygulama veya geçiş kodunu çalıştırmadan fiziksel dosyaları ve commit edilmiş kaynak baytlarını doğrular.

Program kökeni, bir veritabanında hangi geçişlerin çalıştığını kanıtlamaz ve içe aktarılan her kaynak dosyanın envanterini çıkarmaz. Bir geçiş eklenirken kayıt defteri değişebilir; parmak izi, değişmez geçiş dosyası eşlemesinden ayrıdır. Paylaşılan Kysera çalıştırıcısı, uygulanan geçiş gövdelerini veritabanı geçmişiyle karşılaştırmaktan sorumlu olmaya devam eder. İçe aktarılan uygulamalar üreticinin kayıtlarını korur. Eski bir yapıdaki eksik kayıtlar **bilinmiyor (unknown)** anlamına gelir ve boş bir geçiş dosyası eşlemesi, geçiş programlarının bulunmadığını kanıtlamaz.

### Bir arşivi çalıştırmadan inceleyin {#inspect-an-archive-without-running-it}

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

`trustedManifestSha256` değerini, incelenen depodan bağımsız olarak gözden geçirilmiş sürüm seçiminden edinin. Sonuç; tüketici yapısını, özgün üreticisini ve hedefini, doğrulanmış kapanışını ve istenen her dosyanın boyutu ile SHA-256 değerini içerir. Varsayılan depo `releasesRoot` ile geçersiz kılınabilir.

İnceleme; sürüm yükleme, sınırlı çıkarma ve tam kapanış doğrulaması mekanizmalarını yeniden kullanır. İnceleme makinesinden farklı bir hedefi kabul eder ve hiçbir zaman uygulama kodunu içe aktarmaz, bir sahip süreç başlatmaz veya bir kurulum kaydetmez. İstenen dosyalar fiziksel olağan üyeler olmalıdır. Karma (hashing) işlemi akış (stream) halinde yapılır; `includeContents` dosya başına en fazla 4 MiB ve istek başına en fazla 16 MiB içeriğe izin verir. Başlatma girişine ek olarak en fazla 64 dosya istenebilir. Özel geçici kopyalar başarı ve başarısızlık durumlarında silinir. Mevcut tam ağaç doğrulayıcının kaynak sınırları geçerliliğini korur.

Bu işlem; dağıtım iznini, geçilen sürüm kapılarını, uygulama davranışını veya geçiş güvenliğini değil, güvenilen manifeste karşı bütünlüğü kanıtlar. Kayıtlı bir derlenmiş başlatma bilgisi, kapanışı veya hedefi olmayan eski bir arşiv reddedilir. Paylaşılan yükleyici, seçili sürümdeki tüm arşivleri doğrular; bu nedenle eksik veya bozuk bir kardeş yapı da incelemenin reddedilmesine yol açar.

### Yürütme hedefini eşleştirme {#match-the-execution-target}

Denetlenmiş bir uygulama arşivi; derlenmiş kodunu, üretim bağımlılıklarını,
kurulu isteğe bağlı paketlerini ve çözümlenmiş eş (peer) bağımlılıklarını içerir. Arşivi hedef işletim
sistemi, mimari, Node ikili dosyası ve libc ile derleyin. `omnitron release show <release>` ve
**Sürümler → Derlendiği ortam** hedefi görüntüler. Daha eski bildirimler *Hedef kaydedilmedi*
uyarısını gösterir. JSON çıktısı ayrıca Node çalıştırılabilir dosyasının özetini (digest) de içerir.

Uygulama, kendi tam SDK'sına ve önyükleme (bootstrap) bağdaştırıcısına sahiptir. Yerel ve uzak
kurulum, arşivlenmiş aynı bağımlılık grafiğini korur: paket baytları, eş bağımlılıklar,
isteğe bağlı bağımlılıklar ve modül kimlikleri derleme tarafından kabul edilenlerle aynı kalır.
Bağımsız olarak güncellenen bir sahip (owner), süreç denetimini ve tam olarak ilgili Node
çalıştırılabilir dosyasını sağlar; uygulamanın Titan veya Omnitron paketlerini değiştirmez.
Uygulama SDK commit'i ve sahip commit'i ayrı kimliklerdir ve farklı olabilir.

Her iki yol da aynı sınırlı arşiv çıkarma ve kapanış (closure) doğrulamasını kullanır.
Yürütmeden önce arşiv özetini ve boyutunu, derlenmiş başlatma girişini,
özel paket grafiğini, tüm yükü (payload), hedefi ve izin verilen Node seçeneklerini doğrularlar. Denetlenmiş
dağıtım çevrimdışı çalışır; bağımlılıkları kurmaz veya grafiği yeniden bağlamaz.
Bir uyuşmazlık, nedenini belirterek işlemi reddeder; kurulu bir arşivi değiştirmek yerine
gerekli hedef için yeniden derleyin veya bildirilen girdiyi onarın.

Uzak kabul ve denetlenmiş dağıtım, aynı kimliği doğrulanmış yerel (native) sahip
yoklamasını (probe) kullanır. Bu yoklama kayıtlı denetleyiciyi (supervisor), canlı süreci, mühürlü çalışma zamanını ve
özel Netron yerleşik yürütme protokolü 1'i doğrular. Yoklama, hedefi denetleyici (controller) ve SSH
oturum açma kabuğundan bağımsız olarak sahibin gerçek Node çalıştırılabilir dosyasıyla ölçer. Kabul aşaması platformu, mimariyi, Node sürümünü, yerel ABI'yi,
çalıştırılabilir dosya SHA-256 özetini ve libc'yi her bir yapıtın üreticisiyle karşılaştırır. Eşleşen bir çerçeve (framework)
commit'i bu kanıtın yerine geçemez; farklı çerçeve commit'leri geçerlidir.

Alıcı arka uç, çıkarıcıyı kendi onaylanmış çalışma zamanından sağlar;
sahip ise yürütme bağlamasını sağlar. Sahip kimliği, PID ve denetleyici dönemi (epoch),
dağıtım, kayıt ve başlatma öncesinde denetlenir.
Bilinmeyen bir protokol, eşleşmiş arka plan servisi veya değişmiş izin (grant) işlemi reddeder.
Bu denetimler mevcut rol ve alıcı yalıtımı (recipient-fencing) gereksinimlerini korur;
düğümler arası bir işlem (transaction) değildir. Daha eski bir sahip, daha yeni başlatma makbuzu (launch-receipt)
yetenekleri talep etmeden uygulamasının kendi uyumlu SDK'sını çalıştırabilir.

İsteğe bağlı `NODE_OPTIONS=--max-old-space-size=<MiB>` ayarı arşivde kaydedilen
değerle eşleşmelidir. Ek modül yolları, yükleyiciler ve ön yüklemeler
onaylanamaz. Başlatmadan sonra sahip, uygulama giriş noktasını, çalışma zamanını ve
kurulu dosya ağacını doğrular. Başlatma makbuzu, CLI ve Console'un dağıtım
geçmişini bir sürecin fiilen çalıştırdığı sürümden ayırt etmesini sağlar.

### Kaybolan yanıt sonrası uzak başlatmayı yorumlama {#remote-start-evidence}

Kesintiye uğrayan bir bağlantı iki ayrı soru bırakır: Alıcı düğüm uygulamayı başlattı mı? Denetleyici hangi sürümün çalıştığını doğrulayabiliyor mu? Başlatmayı tekrarlamadan önce alıcının başlatma makbuzunu, çevrimiçi uygulama sayısını ve uygulama sağlığını denetleyin.

Denetleyici, bir SSH yanıtı kaybolduktan sonra alıcının kapsamlı tanılamasını okuyabilir. Bekleyen bir sonucu, zaman aşımını, kopan bir arka plan servisi bağlantısını ve değişen bir yapılandırmayı birbirinden ayırt eder. Kısmi bir başlatma, çevrimiçi uygulama sayısını içerebilir. Ham CLI çıktısı alıcı düğümde kalır.

Tamamlanmamış tek denetimler ilk Docker sağlık yoklamaları olduğunda, kaynak sağlama (provisioning) iki dakikaya kadar bekleyebilir. Uygulama kurulumundan önce aynı konteyner kimliklerini ve tam kaynak sağlama sonucunu denetler.

### Yerel bir yığını sabitleme {#pin-a-local-stack}

Yerel bir yığın, uygulama kodunu geliştirici çalışma kopyasından (checkout) ayrı tutabilir.
Seçilen sürümü, gelecekteki başlatmalar için kullanılacak arşivi ve bildirimi (manifest) tanımlar.
Kayıtlı projenin yapılandırması çalışma dizinlerini, ortamını, veri konumlarını ve altyapısını
sağlamaya devam eder. Hiçbir zaman bir sürüm seçmemiş olan bir yığın, çalışma ağacından
başlatılmaya devam eder.

Kabul aşaması, yapılandırmanın kaynak girdilerini sürüm commit'i ile karşılaştırır.
Göreli içe aktarmalar aynı depo içindeki herhangi bir yerdeki kardeş yapılandırmalara
veya paylaşılan dosyalara ulaşabilir; bu dosyalar ve gönderilen yapılandırma dizinleri denetime
katılır. Kullanılan bir sembolik bağlantı ve çözümlenen hedefinin her ikisi de denetime katılır:
yalnızca bağlantıyı değiştirmek, mevcut baytları birebir aynı olan başka bir yapılandırmayı sessizce seçemez.
Dizin yollarındaki bağlantılar dahil olmak üzere kullanılan her bağlantı Git tarafından izlenmelidir;
çözümlenen hedefi aynı depo içinde kalmalı ve yoksayılan (ignored) bir kaynak girdisi olmamalıdır.
Aynı kurallar gönderilen yapılandırma dosyalarının kullandığı bağlantıları da kapsar.
İzlenmeyen veya depo dışına çıkan bağlantılar, yoksayılan hedefler, depo dışından içe aktarılan kodlar
ve kendi doğrulanmış bağlaması olmayan bir Git alt modülü içindeki kaynaklar kabulü reddeder.

Bir girdi envanteri hatası hazırlığı durdurur; denetlenen dosyalar kümesini sessizce
daraltmaz. Yapılandırma tarafından açıkça okunan makineye özgü gizli bilgiler gibi
olağan yoksayılan çalışma zamanı dosyaları, baytları sürüm commit'ine göre doğrulanmayan
çalışma zamanı girdileri olarak kalır. Bu istisna, yoksayılan içe aktarılmış kodu veya
kullanılan bir sembolik bağlantının yoksayılan hedefini kabul edilebilir kılmaz. Bir kaynak makbuzu,
güvenilen yapılandırma kodunun okuyabileceği her harici dosyayı veya hizmeti onaylamaz.

1. Proje sürümünü yerel yürütme hedefi için derleyin. Her uygulamanın paketlenmiş
   bir giriş noktasına ve eksiksiz bir üretim bağımlılık grafiğine ihtiyacı vardır. Önyükleme
   uygulamaları kendi uyumlu Titan ve Omnitron bağdaştırıcılarını çözümlemelidir. Varsayılan olarak
   paketlenmiş önyükleme `dist/bootstrap.js` dosyasıdır. Paketi içindeki farklı bir derlenmiş
   JavaScript dosyasını seçmek için uygulamanın `releaseEntry` ayarını yapın.
2. `omnitron --json stack prepare-release <project> <stack> <release>` komutunu çalıştırın.
   Hazırlık arşivleri doğrular ve onları özel bir dizine hazırlar.
   Yığın trafik sunarken çalışabilir. Başarılı bir hazırlık işlemi
   `prepared: true`, `ok: false`, `state: "requires-stop"` bildirebilir. Dosyalar
   hazırdır ancak etkin uygulamalar hala önceki kodu kullanmaktadır.
   Bağımsız bir sahibe sahip yerel bir yığın için `declarations: "refresh-required"` ifadesi,
   denetleyicinin koruma incelemesi yapabilmeden önce bu belirli adaydan
   bildirimlere ihtiyaç duyduğu anlamına gelir. Bir yönetici, mevcut dağıtım hizmet
   verirken `omnitron topology refresh <project> <stack> --release <release>` komutunu çalıştırır.
   Uygulama bazındaki yakalama hatalarını inceleyin. Kabulü tekrar denetleyin ve durdurmayı
   planlamadan önce gerçek kaynakları gözden geçirmek için `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` komutunu çalıştırın. Durdurma gerektiren bir yerleşim yine bu durumu bildirir.
3. `omnitron --json stack status <project> <stack>` komutundan mevcut seçimi kaydedin
   ve bir uygulama bakım penceresi üzerinde anlaşın. Veritabanlarını ve diğer yığın
   konteynerlerini çalışır durumda tutmak için
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` çıktısını gözden geçirin, ardından
   aynı modu `--review <digest>` ile yürütün. Bu işlem uygulamaları durdurur,
   otomatik devam etmeyi devre dışı bırakır ve altyapı sahipliği ile seçili sürümü korur.
   Devam etmeden önce her durdurma makbuzunu doğrulayın. Yalnızca gözden geçirilen plan konteyner
   kaldırmayı içeriyorsa `--keep-infrastructure` bayrağını kaldırın. Kurtarma için önceki
   sürümü veya çalışma ağacını erişilebilir tutun.
4. `omnitron stack start <project> <stack> --release <release>` komutunu çalıştırın.
   Uygulama hazır olma durumunu ve kaynağa özgü sağlık denetimlerini doğrulayın. Denetleyici kurtarması da
   dahil olmak üzere sonraki yalın bir başlatma aynı bildirimi seçer. Proje yeniden yüklemeleri
   fiziksel sürüm girişini korur.

Denetleyici seçilen kimliği ve bildirim SHA-256 özetini SQLite içinde saklar. Sahip,
tanımları değişirken uygulamaları yalıtılmış (fenced) halde tutar. Geçiş sırasında sahip bir
onay kaybederse, işlemi tamamlamak için açık bir başlatma komutu vermeden önce
yığını inceleyin. Değişmiş veya eksik sürüm içerikleri başlatmayı engeller.

Denetleyici çökme kurtarmasını test etmeden önce yeni nesil için
`execution.recovery.status` değerinin `ready` olduğunu doğrulayın. Bir uygulamayı durdurmak veya
başlatmak önceki sertifikayı geçersiz kılar. Bir sonraki sertifikadan önce gerçekleşen bir çökme,
yerleşik sahibin uygulamalarına hizmet vermeye devam etmesine ve denetleyicinin (supervisor) uzlaştırma
beklemesine neden olur. Bkz. [Arka uç çökmesi sonrası kurtarma](./backend-handoff.md#recovery-after-a-backend-crash).

Geri almak için etkilenen uygulamaların durduğunu onaylayın ve aynı
başlatma komutunu önceki sürüm kimliğiyle çalıştırın. Orijinal kaynak çalışma
ağacıysa `omnitron stack start <project> <stack> --working-tree` kullanın.
Bu seçim sonraki yeniden başlatmaları etkiler. Veritabanı geçişleri, harici yazmalar
ve kesinti sırasında gelen olaylar kendi uyumluluk ve kurtarma planını gerektirir.
Kod geri alma işlemi bu verileri geri yüklemez.

Yerel sabitleme; macOS veya Linux üzerinde bağlı bir bağımsız yürütme sahibini
ve derleme zamanında kaydedilmiş Node çalıştırılabilir dosyası özetini gerektirir. Başka bir denetleyiciye ait bir tahsis,
sürümünü o denetleyiciden alır. Değiştirilebilir bir çalışma ağacı statik dizinine hizmet veren
yerel bir ağ geçidi bu sürüm seçimini kullanamaz. Arşiv dışındaki bir betiğe veya
sembolik bağlantıya dayanan bir uygulama, sabitlenebilmeden önce o bağımlılığı paketlemelidir.

### Yerel bir yığının uygulamalarını değiştirme {#changing-a-local-stacks-applications}

Yerel bir yığın uygulama eklediğinde veya kaldırdığında aynı sürüm hazırlığını, gözden geçirilmiş durdurmayı ve açık başlatmayı kullanın. Sabitlenmemiş bir geliştirme yığını, kayıtlı yapılandırmasıyla aynı sahip sözleşmesini kullanır. Sahibin `stoppedStackReconciliation@1` yeteneğini bildirmesi gerekir. CLI `stack prepare-release` komutu ve Console'un sürüm kabulü, korunan hangi kayıtların kullanımdan kaldırılacağını gösterir. Daha eski bir sahip, seçili sürüm değişmeden önce gereken sahip yükseltmesini raporlar.

1. Önceki yapılandırmayı, sürümü ve veri kurtarma planını saklayın. İçe aktarılan uygulamalar için eksiksiz üretici arşivleri dahil olmak üzere yeni yapılandırmayı ve sürümü hazırlayın. Paylaşılan bir worker'ın yalnızca betik karması, içe aktardığı SDK'yı sabitlemez.
2. **Eski yığının tamamının** durdurulmasını gözden geçirin ve tamamlayın. Korunan envanteri, hedef yapılandırmadan zaten kaldırılmış uygulamaları da içerir. Veritabanlarının ve diğer konteynerlerin kalması gerektiğinde `--keep-infrastructure` kullanın.
3. Yeni sürümü açıkça başlatın. Sahip, tam olarak durdurulan nesilleri doğrular, geçersiz kaynak izlemelerini elden çıkarır, korunan tanımları günceller ve hedef grafiğin dışındaki kayıtları kullanımdan kaldırır. Ardından normal bağımlılık sırasına göre başlatmayı kabul eder. Günlükler, yapıtlar ve altyapı korunur.
4. Her uygulamanın gözlemlenen sürümünü ve sağlığını doğrulayın. Bir denetleyici kesintisinden sonra gerçek sahip durumunu inceleyin ve seçili başlatmayı açıkça yeniden deneyin. Soğuk kurtarma aynı SQLite seçimini okur. Önyükleme ve otomatik devam ettirme, korunan uygulamaları kendi başına asla kaldırmaz.

Geri alma için mevcut yığını durdurun, önceki yapılandırmayı geri yükleyin ve önceki sürümünü açıkça seçin. Daha önce kullanımdan kaldırılan kayıtlar, o özgün mühürlü yapıtlardan oluşturulur. Bayat bir plan, doğrulanmamış süreç çıkışı, tamamlanmamış işlem veya başarısız kalıcı yazma geçişi engeller; başarılı bir kaldırma işlemi olarak değerlendirilmez.

Böylece ayrı bir geliştirme yığını HMR sağlarken, paylaşılan servisler yığını mühürlü üretici grafiğini korur. Mevcut karma bir yığının bölünmesi yine de o eski yığına ait tüm uygulamaların tek bir gözden geçirilmiş durdurma işlemini gerektirir. Bu durum uygulama başına kalıcı herkese açık durdurma veya kaynak seçimi sağlamaz ve etkilediği paylaşılan servisleri gözden geçirmeden tüm yığın genelinde bir geçişi güvenli hale getirmez.

### Geliştirme modu ve seçili sürüm {#development-mode-and-a-selected-release}

Yerel bir yığın kayıtlı çalışma ağacını veya seçili bir sürümü çalıştırabilir. Yerel bir ana makine, `cwd` olarak kullanılan bir proje kopyası ve `watch: true`, çalışan kodun o kopyadan geldiği anlamına gelmez. Her uygulamanın gözlemlenen sürüm kimliğini ve giriş noktasını inceleyin. Paketlenmiş statik bir web sunucusu Vite çalıştırmaz veya HMR sağlamaz; kopyayı düzenlemek o sunucuyu güncelleyemez.

Mevcut kalıcı seçim **tüm yığın** için geçerlidir. `stack start --working-tree` tüm uygulamaları için sonraki başlatmaları değiştirir ve o yığının gözden geçirilmiş bir durdurma işlemini gerektirir. `project reread` seçili bir sürümü korur. Şu anda çalışma ağacı ile sürüm kodu arasında uygulama başına kalıcı bir geçiş yoktur. Bunu taklit etmek için kurulu bir yükü değiştirmeyin veya bir sahip girdisini özel olarak yeniden tanımlamayın: bu durum seçimi atlar ve kurtarma sırasında kaybolabilir.

Güvenilir bir uygulama bazlı geçiş; başlatma, yeniden okuma ve tanılama süreçlerinde aynı kalıcı kaynak seçiminin yanı sıra seçili uygulamalarla sınırlı bir sahip geçişi gerektirir. Diğer süreç kimliklerini korumalı, bir denetleyici kesintisini atlatmalı ve geri alma için önceki kaynağı muhafaza etmelidir. Bu sözleşme uygulanıp nitelendirilene kadar, paylaşılan bilimsel veya üretim servislerini içeren bir yığın bir önyüz düzeltmesi olarak geliştirme moduna geçirilmemelidir.

### Başka bir projeden uygulama kullanma {#use-an-application-from-another-project}

Bir tüketici, bağımsız olarak derlenmiş bir üretici sürümünden tek bir uygulamayı sabitleyebilir. Üretici sürümü denetleyici sürüm deposunda zaten mevcut olmalıdır. Kimliğini ve tam `manifestSha256` değerini `omnitron --json release show <release-id>` ile alın; Console aynı özeti **Releases → Built with → Manifest SHA-256** altında gösterir. Her iki değeri tüketici yapılandırmasına kaydedin:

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

Tüketiciyi olağan `omnitron release build` komutuyla derleyin. Bu komut üretici kapılarını, arşiv boyutunu ve özetini, dondurulmuş girişi, paket kaynağını ve yürütme hedefini denetler. Bu kayıtlara sahip olmayan eski bir arşiv içe aktarılamaz. Bir tüketici takma adı, yığınındaki uygulama adını değiştirir; arşivi yeniden derlemez veya üreticinin SDK'sını değiştirmez. Tüketici tam üretici bildirim baytlarını ve arşivini taşır; dolayısıyla bağımsız üretici sürümü daha sonra depodan kaldırılsa bile kendi kendine yeterli kalır. İç içe aktarmalar her üretici referansını ve bağımsız kapı sonuçlarını korur.

**Releases → Artifacts** bölümünde, üretici deposunu ve işleme (commit) kimliğini, SDK işleme kimliğini, hedefi ve bildirim zincirini görmek için bir uygulamanın kaynağını genişletin. CLI metni ve JSON çıktısı aynı uygulama bazlı kökeni gösterir. Tüketicinin en üst düzey kaynak alanları hâlâ kendi derlemesini tanımlar. Bunlar kaydedilmiş derleme girdileridir; güncel başlatma gözlemleri **Deployment state** içinde kalır.

İçe aktarılan uygulamalar şu anda doğrulanmış **yerel** sürüm kurulumunu kullanır. Tüketici sürümünü yukarıda açıklandığı şekilde hazırlayın ve seçin. Üreticinin Node yürütülebilir dosyası, ABI'si ve platformu yerel yürütme sahibiyle eşleşmeli ve kendi bağdaştırıcısı ile bağımlılıkları arşivin içinde kalmalıdır. Varsayılan çalışma dizini kurulu pakettir. Açık bir `cwd` harici değiştirilebilir verileri adlandırabilir, ancak bir geliştirme kopyasından çalışma zamanı kodunu veya bağımlılıkları yeniden dahil etmemelidir. Bir `releaseFrom` girdisi ayrıca `bootstrap`, `script`, `releaseEntry`, `releaseRoot` değerlerini geçersiz kılamaz veya bir izleyiciyi etkinleştiremez.

Hazırlık, üretici önyüklemesini yürütmeden kodu doğrular. Ön koşul ve topoloji ayrıntıları, bildirimi normal uygulama yaşam döngüsü üzerinden erişilebilir olana kadar bilinmez; çözümlenemeyen bir içe aktarma açıkça bildirilir. Seçili bir sürüm değiştirilirken geçiş denetimleri gerçek üretici paketini ve mevcut geçiş dosyalarını karşılaştırır. Eksik önceki köken bilgisi veya değiştirilmiş uygulanmış geçişler güncellemeyi engeller.

İçe aktarılan bir uygulamanın uzak dağıtımı, sağlama veya kayıt değişikliklerinden önce reddedilir. Üretici tarafından yakalanmış dağıtım bildirimleri ve uyumlu bir uzak sahip gerektirir; yerel bir içe aktarma bu yetenekleri sağlamaz. Daha eski yerel sahipler doğrulanmış paketi çalıştırırken başlatma makbuzu bildirmeyebilir. Seçili sürüm ve incelenen dosyalar yararlı kanıtlar olmaya devam eder, ancak hiçbiri doğrulanmış bir güncel süreç kimliği olarak sunulmaz.

### Sürüm yapıtını yerel bir Docker servisine bağlama {#mount-a-release-artifact-in-a-local-docker-service}

Bir ağ geçidi gibi bir servisin bir uygulama yapıtında gönderilen dosyalara ihtiyaç duyması durumunda `infrastructure.artifactVolumes` kullanın. Örneğin, bir ağ geçidi `web` adlı sabitlenmiş bir uygulamanın `dist/public` dizinini sunabilir:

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

`apps` içinde `web` uygulamasını bildirin. Ağ geçidi dosyalarını sunduğunda ve yığının hiçbir web süreci başlatmaması gerektiğinde `enabled: false` ayarlayın. Sürüm oluşturucu başvurulan yapıtı dahil eder, bağlama bildirimini denetler ve bildirilen tüm geçiş programlarını kaydeder. İlk tüketici sürümünü derlemek için çalışan bir yığın veya mevcut bir tüketici kurulumu gerekmez.

Yığını başlatmadan önce tüketici sürümünü hazırlayın ve seçin. Omnitron kurulu yükü doğrular ve dizinini `target` konumuna salt okunur olarak bağlar. CLI ve Console'daki yığın tanılaması, hâlâ seçim bekleyen uygulamayı, servisi ve hedefi adlandırır. Topoloji, yapıtı kurulmadan önce bildirilen servisi gösterebilir.

### Çalışan uygulamanın kökenini okuma {#read-the-executing-applications-origin}

Paketlenmiş bir uygulama, kalıcı çıktısını başlatılması için kabul edilen baytlarla ilişkilendirmek üzere genel `@omnitron-dev/omnitron/runtime` giriş noktasını kullanabilir. Normal Omnitron önyüklemesi, hevesli (eager) sağlayıcılar başlatılmadan önce Titan bağımlılık enjeksiyonu aracılığıyla `RUNTIME_CONTEXT` sağlar. Bu, Titan'ın kendisine Omnitron bağımlılığı eklemez.

`InstalledRuntimeContext` iki açık duruma sahiptir:

| Durum | Anlamı | Uygulama davranışı |
| --- | --- | --- |
| `verified` | Derlenmiş giriş, kurulu yük, SDK bağlaması, Node yürütülebilir dosyası ve izin verilen seçenekler özel kurulum makbuzuyla eşleşir. | Üretici ve tüketici kimliğini yeni çıktıyla birlikte kaydedin. |
| `unavailable` | Geliştirme ortamı veya eski bir kurulum uyumlu bir köken sözleşmesine sahip değildir. | Bilinmeyen köken bildirin veya bunu gerektiren bir işlemi reddedin. |

Hatalı biçimlendirilmiş üst veri, değiştirilmiş bir yük veya uyumsuz bir çalışma zamanı `RuntimeOriginVerificationError` fırlatır. Bu hatalar hiçbir zaman kullanılamayan (`unavailable`) bir bağlama dönüşmez. Doğrulanmış önyükleme alt süreçleri, derlenmiş modülleri aynı denetlenmiş kurulumdan yüklemelidir. Çalışma ağacı geliştirmesi olağan yükleme yolunu korur.

Doğrulanmış bağlam `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` ve `observedAt` alanlarını içerir. İçe aktarılan yapıtlar özgün üreticinin sürümünü, bildirimini, arşivini, proje işleme kimliğini ve SDK işleme kimliğini korur. Tüketici, seçili sürümü ve uygulama takma adını ayrı olarak kaydeder. Yerel hazırlık ve uzak makbuz oluşturma aynı köken eşlemesini kullanır. Uyumlu bir sahip bir tüketici bağlamasını doğruladığında, CLI ve Console uygulamalarını o seçili sürüm altında gruplar ve her özgün üreticiyi genişletilmiş kanıtlarda saklar. Bu nedenle tek bir tüketici sürümü içindeki farklı üreticiler çakışan dağıtımlarla karıştırılmaz. Eksik veya hatalı biçimlendirilmiş tüketici kanıtı hiçbir zaman doğrulanmış bir seçime dönüşmez; eski başlatma makbuzları özgün anlamlarını korur.
Uzak içe aktarmalar yukarıda açıklanan dağıtım kısıtlamalarına tabi kalır.

`ownerAttestation` açıkça `null` değerindedir: başlangıç yükü doğrulaması bir süreç sahibi başlatma makbuzu veya çalışan belleğin sürekli doğrulanması değildir. Daha eski bir sahip, başlatma kimliği bildirilmemiş halde kalırken uygulamayı çalıştırabilir. Uygulama SDK'sı desteklenmeyen sahip yetenekleri ekleyemez.

Tek başına derlenmiş bir betik için işe başlamadan önce `verifyInstalledRuntime(new URL(import.meta.url))` çağırın. Bu, gerçek betik girişini doğrular; ortam değişkenleri, bir kaynak kopyasının Git HEAD'i ve paket sürümü bunun yerini tutmaz. Tarayıcı DTO'ları, dosya sistemi veya süreç API'lerini içe aktarmadan `@omnitron-dev/omnitron/runtime/identity` içinden `ArtifactIdentity`, `assertArtifactIdentity` ve `parseArtifactIdentity` öğelerini kullanabilir. Ayrıştırma altı kimlik alanını doğrular; bir yapıtı kabul etmez veya bir çağıranın doğru üst veri sağladığını kanıtlamaz.

Bir veri toplayıcı için harici bir akışı açmadan önce bir veri alım oturumunu bu bağlamla işleyin ve bu oturum kimliğini alt akış işleme boyunca koruyun. Geçmiş satırları veya başka bir üreticinin mesajlarını mevcut toplayıcının çalışma zamanıyla yeniden etiketlemeyin. Eksik geçmiş kanıtlarını açık tutun.

### Projeye özgü bir sürüm paketleme {#package-a-project-specific-release}

Bir proje kendi imzalı bildirimini veya yerel yapıtlarını eklediğinde başsız (headless) `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın. Yeni bir hazırlık dizinini onaylı dosyalarla doldurun, ardından bildiriminizi eklemeden önce karmaları oluşturun.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sembolik bağlantıları reddeder. Arşiv yazıcısı ayrıca bağımlılık grafikleri için dahili göreli bağlantıları destekler, girdileri sıralar, çalıştırılabilir bitleri korur ve dosya sistemi zaman damgalarını kaldırır. Münhasır oluşturma, iki derleyici aynı anda tamamlandığında mevcut bir sürümü korur.

## Derleme ve inceleme {#build-and-inspect}

Projeyi kaydedin ve `pnpm-lock.yaml` dosyasını commit edin. Seçilen proje commit'i, denetleyicinin framework'ü nasıl edineceğini belirler.

- **Paket kayıt defteri (registry).** Bir workspace importer içinde `@omnitron-dev/omnitron` paketini bildirin. Denetleyici projenin kayıt defteri yapılandırmasını çözümler, orijinal arşivleri lockfile'daki SHA-512 özetleriyle (digest) karşılaştırarak denetler, ortak kaynak commit'ini doğrular ve kurulu paket dosyalarını kontrol eder. Yanında ayrı bir Omnitron çalışma kopyasının bulunması gerekmez. Arşivler tam bir `gitHead` içermelidir; bu kanıta sahip olmayan daha eski paketler kendi framework commit'lerini kanıtlayamaz. Kayıt defteri kimlik bilgileri release manifestine değil, paket yöneticisi yapılandırmasına aittir.
- **Commit edilmiş framework arşivleri.** Bir workspace, yerel framework tarball'larını Git'te sabitleyebilir. `--omni-commit <sha>` ile tam kaynak commit'ini belirtin. Release derleyicisi seçilen kaynaktan bu commit'i bağımsız olarak derler, paket içeriklerini arşivlerle karşılaştırır, lockfile SHA-512 özetlerini denetler ve kurulu paket dosyalarını doğrular. Herhangi bir barındırma sağlayıcısı veya dal (branch) adı zorunlu değildir. Tüketici proje tarafından yazılan bir manifest tek başına paket kökenini kanıtlayamaz.
- **Bağlı çalışma kopyası (linked checkout).** Framework geliştirme için workspace bağlantılarını tek bir Omnitron çalışma kopyasına yönlendirin. Denetleyici bağlı paketleri kendi temiz klonundan derler. Bağlı ve kayıt defterinden gelen framework paketlerini karıştırmak derlemenin başarısız olmasına neden olur.

### Derleme sonucunu okuma {#read-the-build-result}

Saklanan bir manifest paketlemenin tamamlandığı anlamına gelir; release'in kontrollerinden geçtiği anlamına gelmez. CLI ve Console kaydedilen aynı geçit (gate) ve artifact sonuçlarını yorumlar. `release build`, yalnızca kaydedilen her kontrol geçtiğinde ve hiçbir artifact başarısız olmadığında **0**, bir kontrol veya artifact başarısız olduğunda **1**, kontroller olmadığında veya tamamlanmadığında (`--skip-gates`, zaman aşımları ve sonlandırılan kontroller dahil) **2** çıkış koduyla sonlanır. Bir başarısızlık, tamamlanmamış kontrollere göre önceliklidir. Sinyaller ve daha erken derleme istisnaları kendi olağan sıfır olmayan çıkış kodlarını korur.

Console başarısız bir derlemeyi başarısız olarak işaretler, belirli geçit veya artifact nedenini gösterir ve tanılama için release kimliğini, manifesti, günlükleri ve tekil sonuçları saklar. Başarılı derleme kontrolleri dağıtım yetkisi vermez: release seçilirken hedef, kaynak, çalışma zamanı, rol ve yaşam döngüsü kabul (admission) kontrolleri yine çalıştırılır.

### SDK kaynağı seçme {#choose-an-sdk-source}

Depo konumu ve güven ayrı konulardır. Omnitron, kaynak geçmişini incelemek için bir barındırma sağlayıcısının API'si yerine Git kullanır. GitHub, GitLab, özel sunucular, yansılar (mirror) ve yerel depolar aynı sözleşmeyi kullanır. Resmi paketin deposu, meta verileri tarafından sağlanan bir varsayılandır; bir platform gereksinimi değildir.

Proje varsayılanlarını workspace `package.json` dosyasındaki mevcut release geçitlerinin yanında tutun:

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

`repository` gerçek SDK kaynağını seçer. `ref` isteğe bağlıdır: tam bir `refs/heads/...` değeri, tam olarak o commit'in söz konusu dala ait olmasını gerektirir; tam bir `refs/tags/...` değeri ise o etiketle eşleşmesini gerektirir. Belirtilmemesi `main` anlamına gelmez. Yapılandırma seçilen proje commit'inden okunur. Seçim tek bir sırayı izler: bir derleme geçersiz kılması (override), commit edilmiş `omnitron.framework`, ardından kilitli framework paketinin depo meta verileri. Depo meta verisi olmayan eski paketler derleyici paketinin bildirdiği depoyu kullanır. Bağlı geliştirme, açıkça başka bir kaynak seçilmedikçe bağlı çalışma kopyasını kullanır. Geçersiz açık yapılandırma, sessizce başka bir kaynak seçmek yerine başarısız olur.

Derleme başına yapılan bilinçli bir geçersiz kılma bu seçimin yerini alır:

Console veya RPC üzerinden başka bir SDK deposu seçmek ya da boş olmayan herhangi bir ortam değişkeni geçersiz kılması sağlamak, derleme başlamadan önce geçerli bir yönetici oturumu ve kalıcı bir denetim amacı (audit intent) gerektirir. Kaynak betikleri ve Git, paket yöneticileri veya yorumlayıcılar için ortam ayarları denetleyicinin işletim sistemi kullanıcısı olarak kod çalıştırabilir. Denetim kaydı ortam değişkeni adlarını kaydeder, değerlerini asla kaydetmez. Boş bir ortam nesnesi geçersiz kılma sayılmaz. Operatörler kayıtlı projeleri commit edilmiş kaynak ayarlarını ve mevcut denetleyici ortamını kullanarak derlemeye devam edebilir. Yerel CLI, çağıran işletim sistemi kullanıcısının mevcut erişimiyle çalışır; ortam doğrulaması yine uygulanır.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Entegrasyonlar ve tarayıcı formları aynı isteği `@omnitron-dev/omnitron/release-source` içindeki saf `parseFrameworkSource` işleviyle doğrulayabilir. Bu işlev `FrameworkSource` sözleşmesini döndürür ve bilinmeyen alanları, belirsiz ref'leri ve kimlik bilgilerini reddeder; kod getirmez veya derleme izni vermez.

Console derleme iletişim kutusu aynı seçenekleri **SDK source** altında sunar. Olağan derlemeler ek alan gerektirmez. CLI ve Console, derleme ilerlemesinde seçilen depoyu, ref'i ve tam commit'i raporlar. Geçersiz kılmalar derleme isteğiyle birlikte kaydedilir ve ortaya çıkan manifest çözümlenen depoyu, tam commit'i ve varsa gerekli ref'i saklar. Geçerli yönetici erişimi olmadığında veya daha eski bir denetleyici destek bildirmediğinde Console geçersiz kılmaları devre dışı bırakır; bu denetleyiciler önceki kaynak seçimi davranışlarını korur.
Kimlik bilgileri Git'in SSH agent'ında veya credential helper'ında kalmalıdır; parola veya HTTP belirteci içeren URL'ler istek günlüğe kaydedilmeden önce reddedilir.

Kayıt defteri indirmeleri pnpm'in kendi yapılandırmasını, kimlik doğrulamasını ve HTTP istemcisini kullanır. Seçilen temiz workspace `pnpm-workspace.yaml` ve `.npmrc` dosyalarını sağlar; kullanıcı yapılandırması ise yalnızca kullanıcıya özel `tokenHelper` komutları dahil kimlik bilgilerini sağlar. Kapsam (scope) kayıt defterleri, TLS ve proxy seçenekleri dondurulmuş (frozen) kurulumla aynı öncelik sırasını izler. İndirme doğrulaması hiçbir zaman paket yaşam döngüsü veya `.pnpmfile` kancalarını (hook) çalıştırmaz. İçeriklerinin paket kimliğini kanıtlayabilmesi için orijinal sıkıştırılmış baytların commit edilmiş SHA-512 ile eşleşmesi gerekir.

Denetleyiciyi `GIT_DIR` veya `GIT_OBJECT_DIRECTORY` gibi Git depo/nesne yönlendirmeleri olmadan olağan bir ortamda çalıştırın. Kaynak doğrulaması bu geçersiz kılmaları reddeder çünkü hangi deponun incelendiğini değiştirebilirler. Release yürütücüsü çevresel ortam anahtarlarını devralır. Bir anahtarın kaldırılmasını gerektiren dahili bir kayıt defteri isteği, bir worker başlatılmadan önce reddedilir; kısmi bir ortam yalıtılmış bir süreç ortamı olarak ele alınmaz. Git credential helper'ları ve SSH yapılandırması kullanılabilir kalır.

### Yerel kaynaklardan derleme {#build-from-local-sources}

Kayıtlı projenin yerel Git çalışma kopyası seçilen commit'ini sağlar; bu yerel girdileri klonlamak için erişilebilir bir proje barındırma hizmeti gerekmez. Commit'i yalnızca derleme makinesinde bulunduğunda yerel bir SDK deposunu açıkça kullanın:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Derleyici yine temiz klonlar oluşturur, dondurulmuş kurulumu ve bildirilen geçitleri çalıştırır ve arşiv içeriklerini doğrular. Hazırlanmış bağımlılıklar veya erişilebilir bir kayıt defteri gereklidir; yerel Git'i seçmek eksik paketleri erişilebilir hale getirmez. Tamamen çevrimdışı bir derleme için önce bu bağımlılıkları ve tüm geçit fixture'larını hazırlayın.

Kaynak yayını (publication) derleme zamanında yapılan ayrı bir gözlemdir. Yerel bir depo, uzakta yayınlanmamış olsa bile geçerli bir derleme girdisi olabilir. Bir ağ hatası veya erişilemeyen geçmiş, bir commit'in yayınlanmadığının kanıtı değil, **doğrulanmamış** durumudur. Yalnızca önbelleğe alınmış uzak izleme dalları (remote-tracking branches) yayını kanıtlamaz. Yığının (stack) `release.requireOnRemote` ilkesi, dağıtım için onaylanmış uzak yayının gerekip gerekmediğine karar verir. Belirtilmediğinde veya `false` olduğunda yayın bir ön koşul değildir; bir release yine de diğer tüm gereksinimleri karşılamalıdır. Açık bir `true` değeri, içe aktarılan üreticiler (imported producers) dahil olmak üzere uygulanmaya devam eder. Kaynak geçersiz kılmaları geçitleri, sağlama toplamı (checksum) kontrollerini veya bu ilkeyi atlamaz. Bu durumlar hiçbir zaman bir uygulamanın nerede çalıştığını göstermez. Çevrimdışı kullanım ayrıca seçilen kaynakların, bağımlılıkların ve bildirilen geçitlerin o ortamda bulunmasını gerektirir.

Console'da **Releases → Built with** ve CLI komutu `omnitron release show`, framework kaynağını ve paket sayısını tanımlar. Kaydedilen npm sürümlerini ve bütünlük özetlerini incelemek için CLI'da `--json` kullanın. Uzak bir yığında, bir kayıt defteri release'i doğrulanmış bir yürütme sahibi (execution owner) ve uyumlu Node hedefi gerektirir. Uygulama SDK'sı üretici tarafından tanımlanan tam paketlenmiş grafik olarak kalır; sahibinin SDK commit'ini paylaşmak zorunda değildir. Tek başına bir arka uç yükseltmesi, uygulamaların yönetimini daha eski bir sahibe bırakabilir.

Release kabulü (admission), kurulumla aynı kayıtlı SSH kimlik bilgilerini, ana bilgisayar doğrulamasını ve özel Netron uç noktasını kullanarak yerel (native) kanıt elde eder. Uyumluluğu genel daemon sürümünden çıkarsamaz veya bir uygulamanın denetleyicinin SDK'sını kullanmasını talep etmez. Mevcut uzak yönetilen sahip yoklaması (probe) Linux systemd kurulumlarını destekler; yerel kurulum, yerel ana bilgisayardaki yerleşik sahibini ve yerel çalıştırılabilir dosyasını doğrular. Değişen bir sahip veya denetleyici yetkisi kanıtı geçersiz kılar. Erişilemeyen bir sahip, eksik bir hedef veya bağlı (coupled) bir daemon, herhangi bir geçiş (migration) veya uygulama yeniden başlatmasından önce reddedilmeye yol açar. Belirtilen koşulu onarın ve release kontrolünü tekrarlayın; bir derleme damgasını değiştirmek uyumluluk sağlamaz.

Bir derlemeyi yeniden üretmek için `--project-commit` değerini sabitleyin. Bağlı kaynaklar için `--omni-commit` bir revizyon seçer. Kayıt defteri paketleri için ise arşivleri tarafından zaten sabitlenmiş olan tam commit'i denetler.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` o yığının gateway ortamı için statik paketi (bundle) dahil eder. Dağıtım, bir derlemeyi doğrudan bağlayan (mount) daha eski gateway'ler dahil olmak üzere çalışan ve durdurulmuş gateway'ler tarafından bağlanan derleme dizinlerini korur. Eksik bir `current-<project>-<stack>` bağlantısı başka bir derlemeyi işaret etmez: orijinal bağlama (mount) saklama temizliğinden korunmaya devam eder. Daha yeni bir derleme yayınlandığında mevcut tarayıcı sekmeleri içerik özetli (content-hashed) varlıklarına erişimi korur.

`--keep-source` başarıdan sonra derleme klonlarını saklar. `--skip-gates` geçitleri çalıştırılmadı olarak kaydeder; bu geçitleri gerektiren bir yığın için uygun, doğrulanmış bir release üretmez.

Workspace'in mevcut kontrollerini release geçitleri olarak çalıştırmak için betik adlarını workspace `package.json` dosyasında bildirin. Örneğin, her iki betik de mevcut olduğunda `"omnitron": {"release": {"gates": ["typecheck", "test"]}}` ayarını yapın. Her biri sırayla `pnpm run` üzerinden çalışır. Başarısız olan veya kesintiye uğrayan bir betik, sonraki her geçidi `not-run` olarak işaretli bırakır. Workspace başına tek bir geçit tanımı kullanın. Hem bu listeyi hem de `scripts/gates.mjs` dosyasını sağlayan bir proje doğrulamada başarısız olur.

Dağıtımdan önce geçit sonuçlarını ve artifact listesini okuyun. Manifest neyin derlendiğini açıklar; daemon'un denetim izi (audit trail) ise bir yığının hangi release'i aldığını açıklar.

## Neyin derlendiğini ve neyin çalıştığını anlama {#understand-what-is-built-and-what-is-running}

Bir proje birden fazla yığına (stack) sahiptir. Bir sürüm (release), birkaç yığına dağıtılabilen depolanmış bir derlemedir; bunu derlemek veya indirmek herhangi bir uygulamayı başlatmaz. Şu gözlemleri birbirinden ayrı tutun:

| Kanıt | Neyi doğrular |
| --- | --- |
| Sürüm manifestosu | Kaynak commit'leri, derleme kapıları (build gates) ve paketlenmiş artifaktlar |
| Mevcut yığın envanteri | Gözlemlenen süreç durumu, uygulama sayıları ve düğüm (node) erişilebilirliği |
| Son kaydedilen dağıtım | O yığın için en son `stack.start` denetim kaydı |
| Tasdik (Attestation) | Probların hangi yığında, ne zaman ve ne ölçtüğü |
| Git yayın anlık görüntüsü | Derleme zamanında kaydedilen kaynak yayınlama sonucu; yeni derlemeler bildirilen origin'i sorgular |

Console'da projeyi seçin ve **Releases** bölümünü açın. **Deployment state**, yığınlarını, yerleşimini, çalışan/yapılandırılmış uygulama sayılarını ve son kaydedilen dağıtımı listeler. Aynı görünüm sürüm ve yığın ayrıntılarında da yer alır. Yığın ve sürüm bağlantıları bu görünümleri birbirine bağlar. Artifakt listesi, seçilen proje filtresi dahilinde denetleyicideki (controller) depolamayı sayar; aktif dağıtımların sayısı değildir. **High host load**, kontroller tamamlandığında bir derleme ana bilgisayarının (host) beş dakikalık yük ortalamasının CPU çekirdek sayısının üzerinde olmasını kaydeder; kapı (gate) sonuçları ayrı kalır.

Örneğin, `dev: stopped, Apps 0/6` ve `test: running, Apps 6/6`, yalnızca uzak yığının çalıştığı iki yapılandırılmış yığını tanımlar. `test` yanında görünen geçmiş bir sürüm, sonraki güncellemelerden sonra bu süreçlerin hâlâ o derlemeyi kullandığını kanıtlamaz. Güncel sahipler (owners) doğrulanmış başlatma makbuzları (launch receipts) bildirir: sürüm kimliği (release ID), orijinal manifesto SHA-256'sı, artifakt SHA-256'sı, başlatma kimliği (launch ID) ve doğrulama zamanı her süreç gözlemiyle birlikte taşınır. Console, yalnızca gözlemlenen tüm çalışan uygulamalar eksiksiz ve tutarlı başlatma kanıtına sahip olduğunda **Launch release verified** gösterir. Eksik eşler (peers), eski (legacy) sahipler, çakışan manifestolar ve karışık sürümler açıkça belirtilmeye devam eder. Bir makbuz başlatma sırasında kabul edilen artifaktı tanımlar; belleğe halihazırda yüklenmiş kodu sürekli olarak incelemez. Başlatma kimliğini asla son denetim kaydından, bir dizin adından veya bir derleme önbelleği işaretçisinden çıkarmayın. Erişilemeyen bir düğüm veya başarısız bir envanter isteği durdurulmuş veya boş değil, bilinmiyor olarak kalır. Başlatma makbuzları düğüme, süreç sahibine ve yerel dosya sistemine güvenir; ele geçirilmiş bir ana bilgisayara veya aynı işletim sistemi kullanıcısı ayrıcalıklarına sahip başka bir sürece karşı imzalanmış uzak tasdikler değildir.

Sahip (owner) ayrıca, makbuzunun `launchId` değerinden bağımsız olarak uygulamanın mevcut `generation` bilgisini bildirir. Sahip bir generation sağladığında paylaşılan okuyucu bunların eşleşmesini gerektirir. Bu durum iş parçacığı (thread) worker'larını, süreç havuzlarını (process pools) ve tek bir ana PID'si olmayan yalnızca-worker (worker-only) uygulamaları kapsar; `pid: null`, böyle bir uygulamanın durduğu anlamına gelmez. Bir alt sürecin (child) değiştirilmesi mevcut makbuzu geçersiz kılar. Kurulu uygulamalar için otomatik değiştirme, yeni süreç oluşturmadan (spawning) önce orijinal yürütülebilir dosya ve yükleyici-ortam doğrulamasını tekrarlar. Üyelik oturduğunda, sahip kurulu sürümü yeniden kontrol eder ve yalnızca o kontrol boyunca gözlemlenen kesin, canlı denetleyici (supervisor) alt süreçlerini ve havuz worker'larını onaylar. Değişen bir dosya, başarısız kabul, eksik worker veya eşzamanlı durdurma, nedeni açıkça **unreported** (bildirilmemiş) olarak tutar. Bu nedenle normal worker geri dönüşümü (recycling), tüm uygulamayı yeniden başlatmadan doğrulanmış bir makbuzu yeniden kazanabilir. Kısmen tamamlanmış bir yeniden boyutlandırma gerçek üyeleri doğrulayabilir; hazırlık durumu (readiness) ve istenen worker sayısı ayrı gözlemler olarak kalır.

Bayat veya hatalı biçimlendirilmiş bir generation, pozitif bir PID ile kurtarılamaz. Generation bilgisi olmayan eski sahipler PID tabanlı okumalarını korur; ana PID'si olmayan uygulamalar, güncel bir sahip başlatmalarını gözlemleyene kadar **unreported** kalır. Tek başına bir backend güncellemesi bu eksik kanıtı üretemez. Dağıtık yığınlar için her fiziksel kopya (replica) kendi generation ve makbuzunu taşır; toplu (aggregate) bir satır asla erişilemeyen bir kopyanın yerini tutmaz.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Bu salt okunur komut Console ile aynı modeli kullanır. Çıkış kodu `0`, mevcut gözlemlerin raporu çözümlediği anlamına gelir; `2`, bildirilmemiş bir mevcut sürüm veya erişilemeyen geçmiş/envanter dahil olmak üzere eksik kanıt anlamına gelir; `1`, komut hatası anlamına gelir. JSON çıktısı `inventory`, `history` ve yığın başına `runningRelease` alanlarını ayırır. Eski `list` ve `show` JSON çıktıları uyumluluk için `deployedOn` alanını korur ve anlamını `deploymentEvidence: "audit-history"` ile belirtir.

Başlatma kanıtı eksik olduğunda veya bir kurulum değişmiş olabileceğinde, yığının Deployment state satırındaki **Inspect installed files** seçeneğini veya CLI'da `--inspect-installed` bayrağını kullanın. Bu, görüntüleyicilerin (viewers) kullanımına açık, açıkça tetiklenen salt okunur bir işlemdir; durum yoklaması (status polling) sırasında asla çalışmaz ve uygulamaları asla yeniden başlatmaz. Düğüm, okumasını süreç, başlangıç zamanı ve giriş noktasına dair taze sahip gözlemlerine bağlar, ardından saklanan arşivlerin ve mevcut önyüklemenin (bootstrap) karma (hash) değerini alır. Denetleyici, arşiv SHA-256'sını **ve bayt sayısını** eşleşen her proje manifestosuyla karşılaştırır.

Sonuç, saklanan bir temel sürümü kurulu değişikliklerden ayırır. Değişmiş bir bootstrap veya farklı bildirilen bir framework derlemesi **modified** (değiştirilmiş) olarak işaretlenir. Yeniden kullanılan artifaktlar birden fazla sürümle eşleşebilir: tüm adaylar belirsiz (ambiguous) olarak görünür kalır. Eşleşen bir bootstrap yalnızca kısmi bir kurulum kontrolüdür; diğer dosyalar ve yüklü bellek doğrulanmış değildir. Disk gözlemleri asla başlatma makbuzu oluşturmaz. Eksik arşivler, desteklenmeyen düğüm backend'leri, erişilemeyen derleme damgaları, katalog hataları ve inceleme sırasındaki değişiklikler hatalı bir eşleşmeye dönüşmek yerine açıkça raporlanır. JSON, `runningRelease` alanını değiştirmeden ayrı bir `installed` koleksiyonu ekler; değişiklikler, belirsizlik veya tamamlanmamış inceleme de `2` çıkış koduyla sonlanır.

İnceleme sınırlandırılmıştır: düğüm başına bir tarama, en fazla 32 uygulama tanıtıcısı (handle), kurulum başına sekiz arşiv, arşiv başına 512 MiB ve düğüm başına 2 GiB arşiv girdisi. Arşiv alt süreçlerinin on saniyelik zaman sınırı ve sınırlı çıktısı vardır; düğümün disk çalışması için 45 saniyelik zaman sınırı bulunur. Bir yığın, dört eşzamanlı istekle en fazla 16 düğümü inceler ve zaman bütçesi nedeniyle hariç tutulan düğümleri bildirir. Daha büyük kurulumlar veya eksik kaynaklar ayrı bir bütünlük araştırması gerektirir. Görüntüleyiciden hiçbir dosya yolu, ortam değişkeni veya arşiv içeriği kabul edilmez.

Nötr **History: test** etiketi kaydedilmiş bir dağıtım anlamına gelir. **Git: publication recorded**, manifestonun olumlu bir kaynak yayınlama sonucu kaydettiği anlamına gelir. **Git: unpublished source**, açıkça yerel bir kaynak dahil olmak üzere olumsuz bir sonuç kaydettiği anlamına gelir. **Git: unverified**, derleyicinin yayınlamayı doğrulayamadığı anlamına gelir. Bu etiketler kaynak kanıtını tanımlar; localhost üzerinde yürütmeyi, artifakt deposu yükleme durumunu veya bir Git sunucusunun mevcut erişilebilirliğini ifade etmez.

Yeni derlemeler, bildirilen origin'in mevcut dallarını (branches) ve etiketlerini (tags) sorgular. Yalnızca önbelleğe alınmış uzak referanslar (remote refs) yayınlamayı kanıtlayamaz. Eski manifestolar, kendi derleyicileri tarafından yapılan daha zayıf uzak izleme (remote-tracking) gözlemini korur; Console'u yükseltmek bu makbuzları güçlendirmez veya yeniden yazmaz. Yeni gözlemi elde etmek için yeniden derleyin. Mevcut `requireOnRemote` yığın politikası, bir yükseltmenin sabitlenmiş (pinned) sürümleri veya geri almayı (rollback) sessizce geçersiz kılmaması için kaydedilen sonucu değerlendirmeye devam eder.

İçe aktarılan yapılandırmalar kendi çalışma zamanı ad alanlarını (runtime namespace) korur. Dağıtım durumu bu ad alanını kanonik proje/yığın ile birleştirir ve en yeni kaydı seçer. Çakışan kayıtlar veya geçersiz zaman damgaları açık bir belirsizlik olarak kalır; ek bir proje kaydı gerekmez.

Tarayıcı uyumlu `@omnitron-dev/omnitron/release-reading` giriş noktası, diğer istemciler için `readReleaseDeploymentState`, `stackDeploymentHistory` ve `readSourcePublication` işlevlerini dışa aktarır. Herhangi bir provizyonlama, başlatma, durdurma veya dağıtım yapmadan mevcut yığın ve denetim API'lerini bir araya getirir.

## Bağımlılık kimliği {#dependency-identity}

Yerel SDK geliştirme için yönetilen pnpm kancasını (hook) kurmak veya yükseltmek üzere `omnitron sdk init` komutunu çalıştırın. Göreceli `file:` ve `link:` geçersiz kılmaları (overrides), geliştirme profilinde geçişli (transitive) bağımlılıklar dahil olmak üzere tüketici çalışma alanından (workspace) çözümlenir. Yayınlanmış paketler için `omnitron sdk registry` veya depoya işlenmiş (committed) arşivler için `omnitron sdk vendored` kullanın.

Yerel paket (local bundle), çalışma alanı paketlerini ve yerel `file:` arşiv geçersiz kılmalarını taşır. Etkin geçersiz kılmalar için pnpm'i sorgular, her arşivin paket adını doğrular ve sürümü ile SHA-256 değerini `BUNDLE.json` içine kaydeder. Hedef ortam aynı baytları kurar. Eksik bir arşiv veya kaynak çalışma alanı dışındaki bir arşiv, sessizce yayınlanmış paketi seçmek yerine derlemeyi başarısız kılar. Kopya, paket tamamlanmadan önce yeniden doğrulanır; paketleme sırasında bir arşivin değiştirilmesi derlemeyi başarısız kılar. Arşiv içerikleri, çözümleme yapılandırması ve kilit dosyaları (lockfiles), aynı sürümlü değiştirmeler dahil olmak üzere uygulama derleme önbelleğine dahil edilir.

Doğrudan bağımlılıklar ve isteğe bağlı bağımlılıklar, geçişli tüketicilerle aynı geçersiz kılmayı kullanır. Kayıt defteri (registry) sürüm geçersiz kılmaları da korunur. Platforma özgü ikili dosyalar hedefte kurulur; bir macOS `node_modules` ağacı asla Linux'a kopyalanmaz. Bir bağımlılığı npm'e yayınladıktan sonra sürümünü ve kilit dosyasını güncelleyin, yerel arşiv geçersiz kılmasını kaldırın ve dağıtımdan önce temiz bir kurulumu doğrulayın.

### Kayıt defterinden bir bağımlılığı doğrulama {#promoting-a-dependency-from-npm}

Eşgüdümlü bir Xec veya Kysera sürümü için her tam sürümü yayıncının kaydettiği SHA-512 ile karşılaştırın. Kabul edilmiş bir yükleme, bir dağıtım etiketi (dist-tag) ve indirilebilir bir tarball farklı zamanlarda görünür hale gelebilir. Kurulumla aynı dizini (index) sınamak için temiz bir önbellekten paket adı ve tam sürümle indirme yapın. npm yüklemeyi kabul ettikten sonra bu okuma `ETARGET` döndürürse, orijinal makbuzu saklayın ve kayıt defteri dizini güncellendikçe okumayı yeniden deneyin.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

İndirilen baytların SHA-512 değerini hem kayıt defteri bütünlüğüyle hem de hazırlık makbuzuyla karşılaştırın. Tüm parti eşleştiğinde, manifestoları ve kilit dosyasını birlikte güncelleyin. Herhangi bir minimum sürüm yaşı (minimum-release-age) istisnasını tam ve doğrulanmış bir paket sürümüyle sınırlı tutun. Aynı Node yürütülebilir dosyası, pnpm sürümü ve hedef ile iki ayrı temiz checkout'tan iki derleme çalıştırın. Çalışma zamanını, uygulama arşivlerini ve statik varlıkları karşılaştırın, ardından ortaya çıkan arşivlerin hedef çalışma zamanına kabulünü test edin. Canlı sürüm kayıtları orijinal özet (digest) değerlerine başvurmaya devam eder.

### Uzak aktarımı izleme {#following-a-remote-transfer}

Proje çalışma alanında **Deployments** bölümünü açın veya `omnitron --json stack progress <project> [stack]` komutunu çalıştırın. Her uzak yığın başlatması, düğümleri genelindeki provizyonlama ve teslimata tek bir işlem kimliği (operation ID) atar. Bu kimliği, zaman damgasını veya seçilen sürümü kopyalamak için **Transfer details** bölümünü genişletin. Bir ana bilgisayarı ve uygulama adını paylaşan iki yığın ayrı gözlemlere sahiptir. Her yığın, düğüm ve uygulama için en son rapor denetleyici belleğinde tutulur. Daha eski bir denetleyici çalışma alanı kimliği olmadan raporlar sağlayabilir; Console bunları açık bir denetimin arkasında tutar. Kaydedilen başlatmalar için **Audit** bölümünü ve bir sürecin hangi artifaktı yüklediğine dair kanıt için **Releases** bölümünü kullanın.

## Bağlı kaynak checkout'larını doğrulama {#validate-linked-source-checkouts}

Geliştirme uygulamaları kardeş (sibling) bir Omnitron checkout'unu paylaşabilir. Sürüm oluşturucu, sabitlenmiş commit'lerin temiz klonlarıyla bu göreceli düzeni yeniden üretir. Uygulama araçları yalnızca Node'a özel `@omnitron-dev/omnitron/source-layout` giriş noktası aracılığıyla aynı doğrulamayı kullanabilir:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planlayıcı birden fazla harici kaynak kökünü, çalışma alanı dışındaki hedefleri ve yalıtılmış derleme dizininden dışarı taşan düzenleri reddeder. Araçlar ayrıca kurulu bağlantıların ve paket manifestolarının mevcut olduğunu da kontrol etmelidir. Yayınlanmış bağımlılıklar kardeş-checkout düzenine ihtiyaç duymaz. Bu doğrulamayı izin verilen bir bağlantı sayısıyla değiştirmeyin: bir framework modülü eklemek, bir düzenin yeniden üretilebilir olup olmadığını değiştirmez.

## Dağıtılan sistemi doğrulayın {#verify-the-deployed-system}

Bir doğrulama kaydı (attestation), adlandırılmış bir yığın üzerindeki bir sürüm hakkında yoklamaların (probe) neleri ölçtüğünü kaydeder.
Derlemenin başarılı olması tek başına dağıtılan uygulamanın çalıştığını kanıtlamaz.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node`, sürümün kendi yoklamalarını yığının düğümünde hazırlar ve bunları
dağıtım kirası (deployment lease) altında çalıştırır. Proje kendi yoklama
uygulamasını sağlar. Arka plan servisi sonuçları ve yoklama kaynaklarının
kökenini (provenance) kaydeder.

Bunun yerine önceden toplanmış bir sonucu göndermek için:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Tek bir giriş modu kullanın: `--on-node` veya `--from`. Arka plan servisi,
doğrulama kaydının güncelliğini dağıtım geçmişine göre denetler. Kaydedilmiş
bir yoklama başarısızlığı başarısızlık olarak kalır; sonucu saklamak onu
geçen bir kapıya (gate) dönüştürmez.

## Bir sürümü makineler arasında taşıyın {#move-a-release-between-machines}

Arka plan servisi yapılandırmasında `releaseStore` ayarını yapılandırın ve kimlik
bilgisini kasada (vault) saklayın. Aktarım komutları yapıt deposunu (artifact store) kullanır:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Bir `pull` işlemi, alınan sürümü yerel olarak kullanılabilir hale getirmeden önce
denetler. `--root <dir>` yerel sürüm kök dizinini değiştirir. `push --repair`,
bir deponun hasarlı olduğu tespit edildiğinde nesneleri yeniden yazar; bu, açık
bir onarım işlemidir.

### Derleme düğümünde özel S3 {#private-s3-on-a-build-node}

Tek bir S3 kovası (bucket), farklı makinelerdeki derleyicilere (builder) hizmet verebilir. Derleyiciler doğrudan erişebiliyorsa HTTPS uç noktasını kullanın. Geri döngüye (loopback) bağlı bir MinIO servisi için, depolama ana bilgisayarındaki derleyiciyi yerel uç noktasıyla yapılandırın. Diğer derleyicilerde, arka plan servisi yapılandırmasına aynı kovaya giden bir SSH rotası ekleyin. Omnitron, her aktarım için özel bir yönlendirme soketi açmak üzere Xec kullanır. CLI, derleme işleri ve Console aynı yapılandırmayı kullanır.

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

SSH servis hesabı yalnızca bildirilen sayısal geri döngü adresine ve bağlantı noktasına yerel yönlendirmeye ihtiyaç duyar. Anahtarını bu hedefle sınırlandırın. Kabuk oturumlarını, aracı yönlendirmeyi (agent forwarding), PTY'leri ve uzak yönlendirmeyi devre dışı bırakın. Şifreli bir özel anahtar, `ssh.passphrase` içinde bir kasa (vault) girdisi adlandırabilir. Rotayı etkinleştirmeden önce SSH sunucusu parmak izini düğüm kaydı veya başka bir güvenilir kanal üzerinden doğrulayın. S3 anahtarı erişimi bağımsız olarak kontrol eder. Bir yazıcıyı (writer) kendi projesinin nesneleriyle sınırlandırın ve okuyuculara yalnızca doğrulanmış sürümleri almak için gereken erişimi verin.

Yapılandırılan hedefi görmek için `omnitron release preflight` komutunu çalıştırın veya **Sürümler → Sürüm derle** (**Releases → Build a release**) ekranını açın. Bu inceleme yapılandırmayı okur. Denetlenmiş bir sürümü yayımlayarak, başka bir ana bilgisayarda çekerek ve indeks SHA-256 değerini karşılaştırarak gerçek teslimatı onaylayın. Kapalı bir SSH rotası aktarımı iptal eder. İşlemi tekrarlamak S3 indeksini denetler. Rota yapılandırılmadığı sürece farklı makinelerdeki geri döngü uç noktaları ayrı servislere işaret eder. İsteğe bağlı SSH yapılandırmasını devreye almadan veya paylaşılan bir kovaya format 2 indeksleri yazmadan önce katılımcı tüm istemcileri yükseltin.

Paylaşılan bir depo için, her projenin öneki (prefix) adına bağımsız yazıcı kimlik bilgileri ve tüketicilerine salt okunur kimlik bilgileri verin. Yazıcılara kendi proje nesneleri üzerinde koşullu PUT ve GET izinleri tanıyın. Yönetici kimliğini depolama ana bilgisayarında tutun. Bir çalışma profili atamadan önce erişimi sentetik bir sürümle doğrulayın. Bir okuyucu yazamamalı, bir derleyici başka bir projenin önekine yazamamalı ve bilinen bir indeks için anonim GET isteği başarısız olmalıdır. Katılımcı her ana bilgisayardaki çekme (pull) işleminden sonra ve kesintiye uğramış bir aktarımdan sonra gerçek indeks özetini (digest) ve arşiv baytlarını karşılaştırın.

Yalnızca yönlendirme yapan bir OpenSSH hesabı `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` ve `MaxSessions 0` ayarlarını kullanabilir. Bu hesap için Unix soketi ve ters yönlendirmeyi, aracı yönlendirmeyi, X11'i ve PTY tahsisini devre dışı bırakın. Düğüm başına ayrı bir anahtar düzenleyin ve yetkilendirilmiş açık anahtarları hesap tarafından okunabilir yapın. Etkin `sshd -T -C` ilkesini doğrulayın ve hem izin verilen hem de reddedilen bir hedefi test edin. SSH kimlik bilgilerini ve S3 kimlik bilgilerini ilgili düğüm kasalarında saklayın.

S3 sunucusunun koşullu yazma işlemlerine uyumluluğunun yanı sıra güvenlik desteğini de kontrol edin. Eylül 2025 tarihli arşivlenmiş MinIO Community imajı, satıcı bülteninde belgelenen koşullar altında sahte imzasız sonbilgi (unsigned-trailer) yazma işlemlerini kabul etmektedir. İzole edilmiş bir kova ve özel bir ağ, istek imzasını doğrulamaz. [MinIO güvenlik bülteni](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Kurtarılabilir yapıtları saklayın {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

`--yes` olmadan budama (`prune`) komutu neleri kaldıracağını raporlar. Uygulanan
budama, en son dağıtım kayıtlarında adı geçen sürümleri korur. Bu geçmiş
kullanılamıyorsa veya kayıtlı bir sürümün kimliği yoksa, normal uygulanan budama
işlemi reddedilir. Bu koruma geçerli süreç kimliğini doğrulamaz; kurtarma
yapıtlarını açıkça koruyun ve silme işleminden önce bant dışı (out-of-band)
dağıtımları inceleyin.

Bir yapıtı saklamak kurtarmanın yalnızca bir parçasıdır. Önceki bir uygulama
hala geçerli şema ile uyumlu olmalıdır. Bkz.
[Üretime hazırlık](../deployment/production-readiness.md).

## Proje aracı entegrasyonu {#project-tool-integration}

Uygulamaya özgü yoklamalar ve hesap araçları uygulama deposuna aittir. Omnitron
düğüm aktarımını, dağıtım koordinasyonunu ve kapsayıcı (container) adreslerini
sağlar.

Kapsayıcı ortamı `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` ve
`<PROJECT>_GATEWAY_CONTAINER` değişkenlerini kullanır. Ad alanı, noktalama
işaretleri alt çizgiyle değiştirilmiş ve büyük harfe çevrilmiş kayıtlı proje
adından gelir. Değerler yığının gerçek kapsayıcı önekini kullanır. Bu nedenle
`sample` adlı bir proje, kapsayıcıları özel bir önek kullansa bile
`SAMPLE_PG_CONTAINER` değerini alır.

Bu sözleşme, özel bir uygulamanın kimliğini çerçevenin (framework) bir parçası
haline getirmeden bir entegrasyon test ortamı olarak kalmasını sağlar.

Operatör tarafındaki TypeScript araçları `@omnitron-dev/omnitron/operations`
paketinden `createDaemonClient`, `ExecutionService`, `RemoteDeployer`,
`buildBundle`, `archiveBundle` ve `StackInfrastructureManager` öğelerini içe
aktarabilir. Bu bir sunucu/CLI giriş noktasıdır: tarayıcı paketlerinin dışında
tutun ve arka plan servisinin aktarım kimlik bilgilerini kasasında saklamasına
izin verin. Dağıtımları çalıştırmak ve izlemek için arayüz olarak normal CLI ve
Console ardışık düzenleri (pipeline) kullanılmaya devam eder.

### Dağıtım alındısını doğrulayın {#deployment-target}

Bir Pipeline, bir derlemeyi hazırladıktan (staging) sonra başarıyla
tamamlanabilir. Amaçlanan uygulamayı da etkinleştirip etkinleştirmediğini anlamak
için kaydedilen hedefi ve yürütme alındısını (receipt) ayrı ayrı denetleyin.
`@omnitron-dev/omnitron/deployment-target` içindeki yardımcılar üç soruyu
yanıtlar.

| Soru | Denetim |
| --- | --- |
| Bu amaçlanan rota mı? | `registeredDeploymentTarget`, yeniden deneme veya bağımlılık olmaksızın tek bir koşulsuz Xec adımından `OMNITRON_DEPLOYMENT_TARGET` değişkenini okur. Hedef; projeyi, yığını, düğüm kimliğini, operatör commit'ini, revizyonu ve yapıt özetini (digest) bağlar. Düğüm adımla eşleşmelidir. |
| Bu incelenen istek miydi? | `matchesDeploymentRequest`, çalıştırma ve Pipeline kimliklerini, beklenen tanım revizyonunu, hedefi ve isteğe bağlı inceleme özetini karşılaştırır. Parametreli bir çalıştırma geçerli sayılmaz. |
| Etkinleştirme bildirdi mi? | `deploymentConfirmed`, çalıştırmanın ve tek Xec adımının başarılı olmasını, sıfır çıkış kodunu ve yalnızca `status: "confirmed"` ile eşleşen `deployment` bilgisini içeren son bir JSON satırını gerektirir. |

Kapsamlı keşfin (scoped discovery) ilk iki sonucunda `checkedDeploymentCatalog`
kullanın. Bu işlev, kapsamı yok sayan eski denetleyicilerden gelen ilgisiz
satırları reddeder. Kaydedilmiş bir rota hiçbir yetki vermez. Geçerli süreç
durumu için [çalışan sürüm](#understand-what-is-built-and-what-is-running)
bölümünü izleyin.

## Komut referansı {#command-reference}

| Komut | Amaç |
| --- | --- |
| `omnitron release build <project>` | Sabitlenmiş proje ve çalışma zamanı commit'lerini derler |
| `omnitron release list` | Denetleyici yapıtlarını ve kayıtlı dağıtım geçmişini listeler |
| `omnitron release status <project>` | Yığın yerleşimini, süreç durumunu ve ayrı dağıtım geçmişini gözlemler |
| `omnitron release show <id>` | Commit'leri, kapıları ve yapıtları inceler |
| `omnitron release attest <id>` | Bir yığın için yoklama sonuçlarını kaydeder |
| `omnitron release push <id>` | Yapılandırılan yapıt deposuna yükler |
| `omnitron release pull <id>` | Depolanan bir sürümü alır ve doğrular |
| `omnitron release prune` | Saklama politikasını önizler veya uygular |

Tüm seçenek kümesini görmek için bir komutta `--help` parametresini kullanın.

## Çalışan sürümü bozmadan hazırlık yapma {#prepare-without-damaging-the-running-release}

Uzak uygulama kurulumu, paket sürümü ve yapıt özetiyle tanımlanan ayrı bir dizin kullanır. Bir paket sürümünü yeniden kurmak, halihazırda çalışan dizini temizlemez. Başarısız bir aktarım, arşiv doğrulaması veya hedef kontrolü, mevcut uygulama dosyalarını olduğu gibi yerinde bırakır. Denetlenmiş sürümler varışta hiçbir zaman paket kurulumu yapmaz. Açık eski geliştirme paketi yolu ayrı kurulum ve motor kontrollerine sahiptir; reddedilen bir denetlenmiş sürüm için geri dönüş yolu değildir.

Kurulum makbuzu; değişmemiş uygulama SDK'sını ve yükünü, üretici ve tüketici kimliklerini, tam yürütme hedefini ve fiziksel sahip bağlamasını kaydeder. SDK baytları eşleşse bile başka bir sahibe ait makbuzun yeniden kullanılması reddedilir. Hazırlık aşaması bir uygulama modülünü değerlendirmez. Kurulmuş bir girdi, önyükleme içgözlemi veya betik yürütmesinden önce makbuz kontrolünden geçmelidir; eksik veya değiştirilmiş bir makbuz, onu sessizce bir geliştirme uygulamasına dönüştüremez.

Her düğüm için, yeni önyükleme tanımları yayınlanmadan önce seçilen tüm yapıtların başarıyla kurulması ve göç işlemlerinin tamamlanması gerekir. Hazırlıklardan biri başarısız olursa, o düğümdeki hiçbir aday etkinleştirilmez. Daha önce başarılı olmuş göçler zaten işlenmiş olabilir: bu işlem uygulama veritabanları arasında kapsayıcı bir işlem (transaction) değildir. Geriye dönük uyumlu şema değişiklikleri ve doğrulanmış veritabanı yedekleri kullanın.

Yayınlama işlemi, seçili dağıtımın dışındaki uygulamaların tanımlarını korur, kancalarını muhafaza ederken açık ana makine yükseltme sözleşmesinin sürüm yollarını günceller ve özel önyükleme dosyalarını atomik dosya değişimi yoluyla yazar. Düğüm üzerindeki özel bir kayıt anlık görüntüsü, bir yayınlama/kayıt hatasının ardından önceki yapılandırmanın geri yüklenmesini destekler. Çok dosyalı bir yayınlama kesintiye uğrayabilir; ana makine yükseltme ön kontrolü tutarsız yapılandırmayı reddeder. Yapılandırmanın geri yüklenmesi tek başına çalışan süreçlerin geri alındığını kanıtlamaz; uygulama sağlığını ve dağıtım sonucunu inceleyin.

### Çalışan çalışma kopyasının ilerisinden derleme {#published-source}

Temiz ve kayıtlı bir çalışma kopyasının A revizyonunda kalması gerekirken yayınlanan dalının B revizyonu için hazır olduğunu varsayalım. Tek bir `xec update stack-auto` işlemi için, ayrı bir özel ilkede `builder` altına bir `publishedSource` nesnesi yerleştirin. Bu nesne tam olarak üç alan alır.

| Alan | Gerekli kanıt |
| --- | --- |
| `localCommit` | A'nın tam SHA değeri. Üzerinde bulunulan dal, yerel dal referansı ve HEAD birbiriyle uyuşmalıdır. |
| `commit` | A'dan türeyen farklı bir commit olan B'nin tam SHA değeri. Yerel uzak takip referansı ve uzak deponun duyurduğu dalın her ikisi de B'yi göstermelidir. |
| `remoteSha256` | Onaylanmış getirme URL'sinin sonunda yeni satır olmayan küçük harfli SHA-256 özeti. Uzak deponun tek bir getirme URL'si ve bununla birebir aynı tek bir gönderme URL'si olmalıdır. |

Yayınlayıcı, kayıtlı çalışma kopyasını ve bağımlılıklarını yerinde bırakarak doğrulanmış takip referansından temiz bir anlık görüntü derler. Gönderim öncesinde revizyonlardan birinde veya uzak depoda yapılacak bir değişiklik güncellemeyi engeller. Kaybolan bir yanıtın ardından inceleme, hazırlık, etkinleştirme ve mutabakat için aynı ilkeyi koruyun. Daha sonraki bir dal değişikliği, gönderilmiş bir işlemin çalışıp çalışmadığını size söyleyemez. Başka bir karar vermeden önce makbuzunu inceleyin.

Bu kip `--watch` seçeneğini dışlar. Yerel dalı takip etmek için `publishedSource` alanını hariç bırakın. Bir arka uç devri için [geçmiş bağlama makbuzlarını](./backend-handoff.md#historical-mounts) ayrıca doğrulayın.

### Seçmeli testler, yayınlayıcı derlemeleri ve çevrimdışı paketler {#selective-tests-and-issuer-builds}

- **Seçmeli test önizlemesi ve yürütülmesi:** bir derlemeyi başlatmadan önce sabitlenmiş bir revizyonda hangi test kapılarını çalıştıracağını önizleyin:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (döndürülen `--test-scope <digest>` değerini iletmek, derlemeyi tam olarak o seçime bağlar; `--test-base` geçmişi olmayan sığ klonların etkilenen bir kümeyi kanıtlayamayacağını unutmayın). Seçmeli kapıları uygulayan projeler `scripts/gates.mjs --only=...` arayüzünü sunar. Üretici yapıtlarını içe aktaran yığınlar ayrıca `StackReleaseRequirements` içinde `release.requiredProducerGates` kuralını zorunlu kılabilir.
- **Yayınlayıcı derlemeleri ve çevrimdışı kayıt defteri paketleri:** sürüm derlemesini
  `omnitron release build ... --issuer <node-id> --run-id <uuid>` komutuyla kayıtlı bir yayınlayıcı düğüme devredin
  (veya `omnitron release plan-build ... --capture-for --workflow --issuer ...` ile derleme planını inceleyin).
  Canlı kayıt defteri erişimi olmayan Linux x64 yayınlayıcı derlemeleri için `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` üzerinden doğrulanmış bir çevrimdışı yansı sağlayın.
- **Çevrimdışı web alt ağacı ve yerel `sourceStamp` doğrulaması:**
  `inspectReleaseArtifact`, hem statik web derlemeleri için `subtree: { directory, manifestSha256, artifactSha256 }`
  yapısını hem de yerel yapıtlar için `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) yapısını doğrular.
- **Yerelleştirilmiş SDK benimseme ve geri alma hazırlığı:** temiz bir Omnitron revizyonunu
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` ile yerelleştirin
  ve `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` üzerinden benimseyin.
  Bir tüketici yığınını yeni bir kayıt defteri SDK sürümüne geçirmeden önce, geri alma anlık görüntüsünü
  `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` ile hazırlayın.

### Değişmez statik varlık havuzları {#immutable-static-asset-pools}

Kullanıcılar ön yüz dağıtımları sırasında açık sekmeler tuttuğunda `ChunkLoadError` oluşmasını önlemek için, önceki karma özetli varlıkları ana makinenin `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` konumundaki değişmez varlık havuzunda saklayın:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Her istek, `(project, stack, app)` sahibini ve eksiksiz dizin SHA-256 bildirimini beyan eder. Yayınlama işlemi farklı baytlara sahip URL çakışmalarını reddeder, çökme kurtarma için kalıcı bir bekleyen bildirim kaydeder ve mevcut olmayan varlıklar için `Cache-Control: no-store` başlığıyla gerçek `404` yanıtları sunar (asla bir SPA HTML geri dönüşü sunmaz). Sunucu tarafı dağıtım betikleri `@omnitron-dev/omnitron/operations` içindeki `RemoteDeployer.carryPreviousBuildForward` (sahip kapsamlı), `immutableAssetsRoot(owner)` ve `publishLocalAssets` bileşenlerini kullanabilir.

### Eski site trafik sunarken yeni bir ağ geçidi hazırlama {#prepare-gateway}

Doğrudan bir ağ geçidi için, **ilk** Files teslimatı sırasında hazırlama isteyin. İncelenmiş bir uygulama ilkesine sahip derlenmiş bir denetleyici çalışma kopyasından, geçiş yapmadan önce sonucu incelemek için hazırlık aşamasında durun.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Hazırlık aşaması, özgün site canlı kalırken aday ağacı doğrular. Mevcut bir hazırlık, özgün girdilerini korur. Etkinleştirme sırasında `preserve` geçişi çalışan altyapıyı ve incelenmiş kaynak ile hedef ağaçlarını kontrol eder. Bir geri dönüş ayrıca seçilen nesli de kontrol eder.

Sürüm mevcut bir OpenResty modülünü değiştiriyorsa, her iki eş de `--stage-gateway-lua` seçeneğini desteklemelidir. İlk hazırlıkta bunu `--stage-direct-gateway` ile birlikte ekleyin. Bağlanmış ağaçta yalnızca `0644` kipine sahip tek bir normal `lua/<name>.lua` dosyası değişebilir. Dizin, aynı ağ geçidi kapsayıcısında salt okunur olarak bağlı kalmalıdır.

Korunan durdurma sırasında alıcı, bağlı baytları doğrular, yapılandırmayı test eder ve doğrulamanın ardından tek bir yeniden yüklemeye izin verir. Aynı ana süreç altında kararlı yedek işçi süreçler gözlemlemelidir. Bir yanıt eksikse veya işçiler sapma gösterirse, her iki derlemeyi, durdurma kaydını ve alıcı günlüğünü saklayın. Başka bir eylem yapmadan önce işlemi mutabık kılın. Yeniden yüklemeyi tekrarlamayın.

Doğrudan bir ağ geçidi yüklemesi yayınlamadan önce reddedilirse, alıcı CLI `GATEWAY_UPLOAD_REFUSED` hatasıyla çıkar ve canlı seçiciyi veya çalışan uygulamaları değiştirmeden alıcı günlüğünü korur. Hem denetleyici hem de alıcı CLI, yalnızca statik içeriği kapsayan tek bir yeniden denemeyi inceleyebilir:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

İnceleme ve yeniden deneme sırasında `--stage-direct-gateway` ve `--stage-gateway-lua` seçeneklerini hariç bırakın; Xec, özgün hazırlama girdilerini hazırlık günlüğünden kurtarır. İnceleme; özgün isteği, alıcı üzerindeki her iki kurulu uygulama ağacını, canlı seçiciyi ve ret kanıtını doğrular (protokol 1, arşiv boyutu ve SHA-256 ile eşleşen dokunulmamış tek reddedilen yüklemeyi kontrol eder; protokol 2, türlendirilmiş ret mührünü doğrular). Yeniden deneme; uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik ağacı hazırlar.

Korunmuş kapsayıcılara sahip yerel bir çalışma ağacı yığını için, tek bir yerel `lua/*.lua` değişikliğini Git commit'lerine ve canlı bağlı dosyalara göre incelemek ve onaylamak üzere [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) bölümüne bakın. Etkin altyapı izleyicisi olmayan devre dışı bırakılmış bir yerel yığında soğuk başlatma sonrasında, önce korunan kapsayıcıları `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` ile inceleyin (bu komut `coldGateway: true` işaretler ve `retainedGatewaySha256` değerini kaydetmek için açık bir `--review <digest>` gerektirir), ardından `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` komutunu çalıştırın. Soğuk ağ geçidinin onaylanması uygulamaları durdurulmuş halde tutar (`savedStart: null`, `launch: "separate-review-required"`) ve bir başlatma, SDK güncellemesi, yedekleme veya veritabanı göçü için yetki vermez.

`omnitron fleet publish-assets` değişmez genel varlıkları ayrıca korur. Bir düğüm kimliği veya `--local` seçin ve sahip ile sabitlenmiş kaynak envanterlerini içeren `--request` parametresini sağlayın. Makbuz, eklenen ve yeniden kullanılan dosyaları raporlar. Bu sayede bir geçiş boyunca eski karma özetli parçalar tarayıcılar için erişilebilir kalabilir.

Dağıtım protokolü, yayınlama öncesinde özel `0600` arşiv tanımlayıcılarıyla (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB sınırı) ve tanımlayıcı-kimlik kontrolleriyle kayıtlı hizmet hesabı olarak çalıştırılan gizli alıcı komutları kullanır: `omnitron fleet verify-published` her iki kurulu uygulama ağacını ve sahip kanıtını doğrular, `omnitron fleet probe-static` hizmet hesabını ve özel kilit dizinini kontrol eder, `omnitron fleet receive-static` arşivi stdin üzerinden aktarır ve doğrular, `omnitron fleet review-static` ret kanıtını salt okunur olarak inceler, `omnitron fleet select-static` doğrudan seçiciyi kontrol eder veya değiştirir ve `omnitron fleet gateway-operation` onaylanmış bir yayınlamayı yürütür. Bu işçileri elle çağırmak yerine incelenmiş dağıtım iş akışını çalıştırın. [Ana makine yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md) bakın.

Uyumlu bir aynı-SDK dönüş sürümünün hazırlanmasını (`xec recovery-handlers`), geçmiş kayıt defteri göç programlarının doğrulanmasını (`reviewRegistryCliRelease`) ve kayıtlı bir PostgreSQL veri sahibinin koordine edilmesini (`xec migrate-release`) gerektiren eklemeli PostgreSQL göçleri için [İncelenmiş eklemeli PostgreSQL göçleri](./migrations.md#reviewed-additive-postgres-migrations) bölümüne bakın.

### Sonraki arka plan servisi başlatmasını doğrulama {#verify-daemon-startup}

Kontrollü bir arka plan servisi yükseltmesinden önce Omnitron, hizmet veren envanteri yeni bir arka plan servisinin diskten yükleyeceği yapılandırmayla karşılaştırır. Eksik uygulamalar veya bayatlamış sürüm yolları, arka plan servisini durdurmadan önce ön kontrolde başarısız olur. Çatallanmış bir arka plan servisinin gerçek Node yürütülebilir dosyası yakalanır ve ana makinenin genel Node bağlantısı değiştirilmeden kontrollü yeniden başlatma için yeniden kullanılır. Systemd yükseltmeleri, yakalanan birimin çalışma zamanı bağlamasını korur. Geri yüklemenin ardından uygulamaya özgü sağlık kontrolleri başarılı olmalıdır.

Çalışma zamanı olmayan yeni düğümler varsayılan olarak Node 22.23.4 kullanır. Mevcut çalışma zamanları bir dağıtım tarafından genel olarak değiştirilmez. Başka yazılımlar çalıştıran bir ana makineyi yükseltirken uygulama motoru uyumluluğunu kontrol edin ve açıkça kapsamlandırılmış bir çalışma zamanı veya denetleyici yapılandırması kullanın.
