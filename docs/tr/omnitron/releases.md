---
id: "tr/omnitron/releases"
slug: "/tr/docs/omnitron/releases"
title: "Sürümler ve doğrulama"
description: "Sabitlenmiş proje ve çalışma zamanı commit'lerinden derleyin, yapıtları doğrulayın, bir yığın üzerinde onaylayın ve bir kurtarma yolu saklayın."
locale: "tr"
canonicalId: "omnitron/releases"
canonicalSha256: "2c9bfb708dd27015"
---

# Sürümler ve doğrulama {#releases-and-verification}

`omnitron release`, bir yapıtı derleme işlemini dağıtmaktan ayırır. Bir sürüm,
uygulamalarını derlemek için kullanılan **proje commit'ini** ve **Omnitron
commit'ini** kaydeder. Derleme temiz klonlarda çalışır ve kapılarını, yapıtlarını
ve manifestini saklar.

## Yerel SDK geliştirme ve kayıt defteri dağıtımları {#local-sdk-development-and-registry-deployments}

Çalışma alanınız için [kayıt defterini yapılandırın](../getting-started/package-registry.md#project). Derleme çalıştırıcısına ayrı bir okuyucu verin. Bir sürüm oluşturmadan önce sabitlenmiş sürümlerin erişilebilir olduğunu doğrulayın.

pnpm kataloğunuzda kesin platform sürümlerini ve ortaya çıkan kayıt defteri
kilit dosyasını commit edin. Yerel bir framework kopyasıyla `omnitron sdk init`,
tüketici deposu için küçük bir pnpm kancası (hook) hazırlar. Bu kancayı ve
güncellenmiş kilit dosyasını commit edin. Kurulu bağımlılıklarını değiştirmeden
önce çalışma ağacı uygulamalarını durdurun. Tüketici çalışma alanından:

```sh
omnitron sdk dev /work/framework --stack dev
```

Komut, seçilen paketleri derler ve çalışma alanı içe aktarıcıları genelinde
fiziksel çözümlemelerini doğrular. `.omnitron/dev-sdk` altındaki özel bir
profil, normal kurulumlara, test komutlarına ve IDE'lere yerel geçersiz
kılmaları ve pnpm kilidini sağlar. Platformu düzenlerken komutu çalışır
durumda tutun. Kaynak değişikliklerini izler, başarılı derlemeleri bekler,
ardından adlandırılmış yerel yığında izleme politikası etkin olan etkilenen
çevrimiçi uygulamaları yeniler. Bir Vite ön ucu, seçilen paketlerin derlenmiş
modüllerini normal HMR yolu üzerinden sunabilir. Uygulama yeniden yüklemesini
kendiniz yönetmek için `--stack` seçeneğini atlayın. Profili ayrı olarak kurmak
için `--no-watch` kullanın. `omnitron sdk dev --stack dev` ile devam edin.
Kaydedilen seçim kalıcıdır, ancak izleyici bir ön plan sürecidir: bu komut
sonlandığında durur.

Seçimi değiştirmek, öncelikle mevcut bağımlılık kurulumunu ve derleme
çıktılarını `OMNITRON_DEV_CACHE` içinde saklar. Bu kurtarma kopyası uygulama
veritabanı yedeklerinden ayrıdır: `sdk recover` komutunun yeniden derleme veya
başka bir bağımlılık çözümlemesi olmadan önceki SDK baytlarını birebir geri
yüklemesine olanak tanır. Önbelleği, bildirilen saklanan baytlar için yeterli
alana sahip bir geliştirme birimine yerleştirin. Seçim zaten etkinken yapılan
açık bir tek seferlik yeniden derleme veya incelenmiş başlatma da bir kurtarma
kopyası saklar. Bir Turbo önbellek isabeti yine de çıktı dizinindeki
dosyaların yerini alabilir.

Omnitron 0.4.13'ten itibaren her SDK ilerleme satırı bir sonraki aşamayı
adlandırır ve tamamlanan aşamanın süresini toplam geçen süreyle birlikte verir.
Envanter aşaması seçilen dosyaları ölçer. Saklama aşaması bunları kopyalar ve
kopyaları kontrol eder. Doğrulama aşaması orijinal dosyaları yeniden kontrol
eder ve kurtarma kanıtını kaydeder. Bildirilen MiB miktarı bağımlılıkları ve
oluşturulan çıktıları kapsar.

Dosya okumaları, girdi kontrolleri ve bağımsız kopyalamalar sınırlı
eşzamanlılıkla çalışır. Kanıt; içeriği, kip bitlerini ve sembolik bağlantıları
deterministik sırada kaydeder. Kopyalama başarısız olursa, özel hazırlık dizini
kaldırılmadan önce tüm etkin yazıcılar tamamlanır. Kurtarma, harici
düzenlemeleri veya sahipliği belirlenemeyen kesintiye uğramış bir yazmayı
reddeder. Kurtarmadan önce kaynak tüketicilerini durdurun; bir zaman aşımı
eski bir yazıcının durduğunun kanıtı değildir.

Kasıtlı olarak durdurulmuş bir çalışma ağacı yığını için, önce son durdurmanın
altyapıyı koruduğunu doğrulayın. Bu durdurulmuş durum üzerinde yeni bir başlatma
incelemesi alın, ardından özetini (digest) SDK izleyicisine verin:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

İzleyici, SDK'yı derler ve bu durdurma için tek bir başlatma ister. Onaylanan
ilk uygulama nesilleri SDK alındılarını oluşturur. Yanıt kaybolursa, tekrar
denemeden önce bildirilen durumu inceleyin. Kendi HMR'sini yöneten uygulamalar
(`watch: false`) ayrı olarak bildirilir. Tek bir incelenmiş başlatma için
`--no-watch` ekleyin.

`omnitron --json sdk status` etkin kaynağı ve doğrulanmış içe aktarma sayısını
bildirir. Mevcut alındıları sahibin güncel nesillerine göre kontrol etmek için
`--stack dev` ekleyin.
Geliştirme SDK'sını kullanan uygulamaları durdurduktan sonra, proje kilit dosyasındaki dağıtımla eşleşen komutu seçin.

| Proje dağıtımı | Geliştirmeden dönüş | Doğrulama |
| --- | --- | --- |
| npm paketleri | `omnitron sdk registry` | Kurulu sürümler ve SHA-512 değerleri dondurulmuş kayıt defteri kilit dosyasıyla eşleşir. |
| Commit edilmiş SDK arşivleri | `omnitron sdk vendored` | Arşiv Git blob'ları, kilit dosyası karmaları (hash), kurulu paket dosyaları ve geçişli framework bağımlılıkları eşleşir. |

Sürüm derlemeleri için bu girdiyi zorunlu kılmak üzere kök paket manifestinde `omnitron.release.frameworkInput` değerini `"registry"` veya `"vendored"` olarak ayarlayın. Satıcıya dahil edilmiş (vendored) bir sürüm için, `--omni-commit` ile tam framework revizyonunu ve yeniden üretim için kaynak deposunu sağlayın. Derleyici, projeyi kurmadan önce arşivleri kontrol eder. Bir dağıtım geçişi kesintiye uğradıysa `omnitron sdk recover` kullanın.

## Bir yapıtı yeniden derleme {#rebuilding-an-artifact}

Hedeflenmiş bir derleme, arka plan servisi (daemon) ile aynı yığın adlarını
çözümler. Temiz kopyadaki kayıtlı dizinden `omnitron.stacks.json` dosyasını
okur, ardından ad çakışmalarında öncelik vererek ekosistem dosyasındaki
bildirimleri uygular. Yapıt seçimi, veritabanı geçiş programları ve ağ geçidi
statik dosyaları bu çözümlenmiş eşlemeyi kullanır. Geçersiz bir yığın dosyası
derlemeyi durdurur.

Ekosistem yapılandırmasını içeren dizini kaydedin. Derleyici, seçilen
commit'te tüm depoyu klonlar ve bu yapılandırmayı kayıtlı yolundan okur. Oradan
başlayarak depo köküne kadar en yakın commit edilmiş `pnpm-lock.yaml` dosyasını
bulur. Bu kilit dosyasının dizini; bağımlılık kurulumunun, çalışma alanı
derlemelerinin ve kapıların sahibidir. İç içe geçmiş bir yapılandırma monorepo
kilit dosyasını paylaşabilir. Manifest, göreli yolunu `project.directory`
içinde kaydeder.

`@omnitron-dev/titan` paketini her önyükleme (bootstrap) uygulamasının çalışma
zamanı bağımlılığı olarak bildirin. Paketleme sırasında derleyici, bunun genel
giriş noktasını kurulu uygulama grafiği içinde çözümler. Yalnızca bir üst
çalışma alanı tarafından sağlanan bir Titan bağımlılığı, bir arşiv yazılmadan
önce bu kontrolden geçemez.

Depoya eklenmiş kilit dosyaları ve bunların sabitlenmiş paket yöneticisiyle
temiz proje ve framework commit'lerinden derleyin. Temiz bir framework
paketindeki derleme zaman damgası commit zamanıdır; sürüm kaydı ise derlemenin
gerçekte ne zaman çalıştığını kaydeder. Git meta verisi olmayan bir kaynak dışa
aktarımı, derleme damgası için tam Unix saniyesi cinsinden
`SOURCE_DATE_EPOCH` sağlayabilir. CI, bağımsız olarak derlenmiş ve paketlenmiş
iki arşivin SHA-256 değerlerini karşılaştırır ve dosya içeriklerini veya
çalıştırılabilir izinlerini değiştirmenin karmayı (hash) değiştirdiğini doğrular.

Eşit arşiv karmaları teslim edilen baytları tanımlar. Tek başlarına çalışan bir
süreci tanımlamazlar veya macOS için derlenmiş yerel bağımlılıkların Linux
üzerinde çalışacağını kanıtlamazlar. Bir yığını kontrol ederken başlatma
alındısını ve hedefin çalışma zamanını kullanın.

### Derleme depolama alanını seçme {#choose-build-storage}

Yerel derleyici, sürüm kataloğu, yapıt incelemesi ve temizleme (pruning)
işlemleri aynı `OMNITRON_RELEASES_DIR` dizinini kullanır. Bu değişken olmadan
sürümler `$OMNITRON_HOME/releases` içinde yer alır (varsayılan:
`~/.omnitron/releases`). Kaynak kopyalarını, kurulu derleme bağımlılıklarını,
günlükleri ve yapıtları özel bir diske yerleştirmek için bu değişkeni hem
denetleyicinin hem de CLI'ın ortamında ayarlayın.

Önce bağlanmış (mounted) bir derleme diskinde dizinleri oluşturun. Örneğin:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Sürüm dizini mutlak bir yol olmalı ve zaten var olmalıdır. Kullanılamayan bir
disk işlemi başarısız kılar; Omnitron yedek bir bağlama yolu oluşturmaz veya
sistem diskine geri dönmez. Geçici derleme çıktıları, işletim sistemi geçici
kökü (macOS/Linux'ta `TMPDIR`, Windows'ta `TEMP`/`TMP`) altında benzersiz bir
özel dizin kullanır. Her alt süreç bu özel dizini alır; normal tamamlanma,
başarısızlık ve iptal durumlarında bu dizin kaldırılır. Derleme sürecinin ani
sonlanması geride geçici veriler bırakabilir. Testler Unix soketleri
oluşturduğunda geçici kök yolunu kısa tutun. `--keep-source` kaynak kopyalarını
saklar, ancak geçici dosyaları saklamaz.

Depolama seçimi ana makineye aittir. Derleme başına ortam geçersiz kılmaları bu
yolları değiştiremez. Dizini değiştirmek mevcut bir kataloğu taşımaz:
yapıtlarını ve kayıtlarını koruyun ve her türlü yer değişikliğini etkin
derlemeler ve dağıtımlarla koordine edin. Çalışan bir denetleyici aynı ayarı
normal, incelenmiş etkinleştirmesi aracılığıyla almalıdır.

### Ayrı bir çalışma kopyasını doğrulama {#qualify-a-separate-working-copy}

Her kopyada bağımlılıkları proje tarafından sabitlenen Node hedefini ve pnpm
sürümünü kullanarak kurun. `verifyDepsBeforeRun: error` ayarını koruyun. Başka
bir kopyanın tüm `node_modules` dizinine yapılan bir sembolik bağlantı, o
kopyanın çalışma alanı durumunu ve bağlantılarını da yeniden kullanır; eşleşen
kilit dosyaları tek başına bunu bu kopyanın kurulumu haline getirmez. Bunun
yerine paket yöneticisinin [içerik adreslenebilir deposunu](https://pnpm.io/symlinked-node-modules-structure)
paylaşın. Temiz bir kopyada projenin bildirilen kontrollerini normal şekilde
çalıştırın:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Depo halihazırda gerekli her paketi içerdiğinde kurulum için `--offline`
kullanın. Eksik bir paket başarısız olmuş bir ön koşuldur. Kilit dosyasını,
arşiv bütünlük kontrollerini ve izin verilen derleme betiklerini bozulmadan
koruyun. Altta yatan bir test ikili dosyasını doğrudan çalıştırmak bir hatayı
teşhis etmeye yardımcı olabilir, ancak normal paket yöneticisi giriş noktasının
geçtiğini kanıtlamaz. Yerel bağımlılıklar seçilen Node, işletim sistemi ve
mimariyle eşleşmelidir.

Çalışma kopyası kontrolleri o çalıştırma sırasında mevcut olan dosyaları
kapsar. Bir sürüm için amaçlanan kaynağı commit edin ve mevcut derleyiciyi
kullanın. Derleyici temiz klonlar oluşturur, dondurulmuş kilit dosyasından
kurulum yapar ve bildirilen kapıları ile yapıtları kaydeder. Satıcıya dahil
edilmiş (vendored) framework arşivleri için bunların tam kaynak revizyonunu ve
bunu içeren bir yerel depoyu sağlayın; derleyici bunların baytlarını yeniden
üretir ve doğrular. Yeniden üretim, Turbo önbellek okumaları devre dışı
bırakılmış olarak herhangi bir yardımcı oluşturma/bildirim adımı da dahil olmak
üzere framework'ün bildirilen `pnpm run build` komutunu çalıştırır. Kısmi bir
görev listesini bunun yerine koymaz. Uygulama kurulumu veya kapılar çalışmadan
önce sonuç, commit edilmiş her arşivin SHA-512 değeriyle eşleşmelidir. Yerel
bir Git deposu desteklenen bir kaynaktır ve push gerektirmez.

Güncel SDK paket derlemeleri derleyiciyi çalışma alanı kilit dosyasından
çözümler. Geçmiş bir SDK için, o revizyonun gerektirdiği derleme araçlarını
yalıtılmış derleyicinin `PATH` değişkeninde tutun. Derleme betikleri `npx`
çağırıyorsa, sabitlenmiş Node.js dağıtımıyla birlikte gelen npm CLI'ı dahil
edin. Tam sürümü doğrulamadan önce paketin bildirilen derlemesini aynı imajda,
aynı `PATH` ve ağ politikasıyla çalıştırın. Tam derlemenin alındısı ortaya
çıkan yapıtları tanımlar.

Yalıtılmış bir denetleyici dizini, doğrulama kayıtlarını ve çıktılarını çalışan
bir denetleyicinin kayıt defterinden uzak tutar. Deneme için yeni bir dizin
oluşturun, arka plan servisini durdurulmuş bırakın ve her iki komut için de aynı
dizini kullanın:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Bir monorepo içinde iç içe olabilen `omnitron.config.ts` dosyasını içeren
dizini kaydedin. Kapıları çalışma alanının `package.json` dosyasındaki
`omnitron.release.gates` aracılığıyla veya mevcut `scripts/gates.mjs` dosyası
aracılığıyla bildirin; asla her ikisini birden kullanmayın. İkisi de yoksa
manifest `not-run` kaydeder; bir yapıt, testlerin geçtiğinin kanıtı değildir.
`OMNITRON_HOME` denetleyici durumunu yalıtır; test veritabanlarını, uygulama
portlarını veya harici hizmetleri yalıtmaz. Bunları projenin kontrolleri için
ayrı olarak yapılandırın.

### Paket yöneticisi çözümleme semantiğini koruyun {#keep-package-manager-resolution-semantics}

Doğrulanmış bir sürüm, dondurulmuş kilit dosyasından (lockfile) kurulan üretim
bağımlılık grafiğini korur. Derleme yeniden kullanımı; geçerli pnpm geçersiz
kılma (override) kurallarını, bunların sırasını ve yerel geçersiz kılma
arşivlerinin içeriğini özetler (hash). Bu nedenle sürümle nitelenmiş dosyalar,
takma adlar (aliases), üst pakete özgü seçiciler ve bağımlılık kaldırma
işlemleri, başka bir paket yöneticisinin kurallarına dönüştürülmeden aynı derleme
kimliğine dahil olur. Aynı yoldaki arşiv baytlarının değiştirilmesi yeniden
kullanımı geçersiz kılar; başka bir geçici yoldaki birebir aynı checkout ise
geçersiz kılmaz. Yerel geçersiz kılma arşivleri seçili çalışma alanı
(workspace) içinde kalmalı ve doğrulanmış baytlarını korumalıdır.

npm ile kurulabilir bir kaynak paketi farklı bir çıktıdır. Desteklediği
geçersiz kılma biçimleri daha dardır. Özellikle pnpm'deki `parent>child` yalnızca
doğrudan alt bağımlılığı hedeflerken, npm'deki iç içe geçersiz kılma daha alt
düzeydeki bağımlılıkları da etkiler. Omnitron, etkisini genişletmek yerine
desteklenmeyen bir dönüştürmeyi reddeder. Sürümle nitelenmiş yerel arşivler de
doğrulanmış sürüm yolunu gerektirir:

```bash
omnitron release build <project>
```

Bu işlem, seçilen hedef için doğrulanmış kurulu bağımlılık grafiğini paketler.
Kaynak, kilit dosyası, arşiv veya çalışma zamanı kabul denetimlerini esnetmez.
Yerel [pnpm geçersiz kılma semantiğine](https://pnpm.io/settings/dependency-resolution#overrides)
ve [npm paket geçersiz kılma semantiğine](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) bakın.

### Depo kimliğini kimlik bilgilerinden ayrı tutun {#keep-repository-identity-separate-from-credentials}

Depo adresleri CLI, Console ve dışa aktarılan bildirimlerde (manifest) genel
derleme köken bilgisinin parçası haline gelir. Kimlik doğrulama için bir Git
kimlik bilgisi yardımcısı veya SSH aracısı (agent) kullanın. Sürüm derlemeleri;
HTTP kullanıcı bilgisi, parola, sorgu parametresi veya URL parçası (fragment)
içeren uzak depo URL'lerini, klonlama veya bu adresleri kaydetme aşamasından
önce reddeder. Standart SSH kullanıcı adları ve yerel depo yolları
desteklenmeye devam eder.

Mevcut güvensiz veya hatalı biçimlendirilmiş bir bildirim, güvenli bir ret
gerekçesiyle birlikte **geçersiz bildirim** (**invalid manifest**) olarak
raporlanır; tamamlanmamış bir derleme gibi sunulmaz. Katalog, gömülü üretici
bildirimleri dahil olmak üzere ham üstveriyi gizli tutar. Kabul denetimi,
sabitlenmiş baytları değiştirmeden aynı kimlikleri doğrular. Doğrulanmış özgün
bir bildirimi geri yükleyin veya kimlik bilgisi içermeyen bir uzak depo ile yeni
bir sürüm oluşturun; seçili bir bildirimi düzenlemek özetini (digest) geçersiz kılar.

### Bağımsız proje işlemleri {#independent-project-operations}

Bir proje ekibi, CLI üzerinden veya Console'da **Releases → Build** (Sürümler → Derle) üzerinden bir denetleyici derlemesi gönderebilir. Her ikisi de aynı Netron servisine gönderim yapar. Döndürülen iş kimliği (job ID), işi istemciler arasında tanımlar. İstemciyi kapatmak işi denetleyici gözetimi altında bırakır.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Kurulu araçları, derleme yuvalarını ve yayınlama desteğini incelemek için `omnitron --json release preflight` komutunu çalıştırın. Console derleme iletişim kutusu da aynı yetenekleri okur ve tek bir özel derleyiciye sahip eski denetleyicilere uyum sağlar. Farklı projeler eşzamanlı olarak derlenebilir. Yinelenen bir gönderim, mevcut iş kimliği ile reddedilir. İşi takip etmek veya iptal etmek için bu kimliği kullanın. Denetleyici varsayılan olarak en fazla iki derleme veya tek CPU'lu bir derleyicide bir derleme başlatır. Örnek yapılandırmasında `releaseBuildConcurrency` değerini CPU, bellek, disk ve test servisi kapasitesine uygun şekilde ayarlayın. Diğer projeler gönderim sırasına göre bekler. Kuyruktaki bir işi iptal etmek, kurulumdan veya yürütmeden önce işi kaldırır. Çalışan her işin kendi kaynak dizini, günlükleri, süreç grupları ve iptal sinyali vardır.

Kuyruktaki ve çalışan işler projenin **Releases** (Sürümler) görünümünde listelenir. Genel çalışma alanı, projeler genelindeki etkin işleri gösterir. Operatörler bir işi iptal edebilir. İzleyiciler işin ilerlemesini inceleyebilir. Ortam değişkeni geçersiz kılmaları yönetici erişimi gerektirir. İş geçmişi ortam değişkeni adlarını saklar, değerlerini ise dışarıda bırakır. Bir denetleyici yeniden başlatmasının ardından nihai bildirim sonucu kurtarır. Tamamlanmamış bir iş kesintiye uğramış olarak tanımlanır ve inceleme için erişilebilir olur. Yeniden denemek için yeni bir gönderim başlatın.

#### Nitelikli bir sürümü dağıtın {#deploy-a-qualified-release}

Node yürütülebilir dosyası, ABI ve libc dahil olmak üzere yürütme hedefiyle eşleşen bir makinede derleme yapın. Ön planda çalışan `release build` giriş noktası, çalışan bir denetleyicisi olmayan yalıtılmış CI derleyicilerini destekler. Yapılandırılmış, paylaşılan bir S3 uyumlu sürüm deposu, nitelikli sürümleri bir derleyici ile bir denetleyici arasında taşır. Dizin, tüm baytlar ulaştıktan sonra yayınlanır. Güncel yazıcılar her yükü (payload) SHA-256 ile adresler ve koşullu bir S3 PUT kullanarak format 2 dizini işler. Aynı kimlik altında farklı derlemelere sahip eşzamanlı yayıncılar, kazanan yükün üzerine yazamaz. Aynı derlemenin eşzamanlı ölçümleri mevcut dizinle birleştirilir. Okuyucular sürümü kurmadan önce her yükü ve bildirimi doğrular.

Format 2 yazımlarını etkinleştirmeden önce paylaşılan bir depoya yayın yapan veya buradan çekme işlemi gerçekleştiren denetleyicileri yükseltin. Güncel okuyucular format 1'i de kabul eder. Değiştirilmemiş eski bir dizin format 1'de kalır. İçeriğini güncellemek veya bir onarım çalıştırmak, doğrulanmış bir format 2 anlık görüntüsü yayınlar. Halihazırda kurulu uygulamalar kendi yerel seçimlerini kullanır. S3 uç noktasının koşullu PUT işlemlerini ve güçlü ETag'leri desteklemesi gerekir.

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

Denetleyici yapılandırılmış bir hedef bildirdiğinde **Releases → Build a release** (Sürümler → Sürüm derle) ekranı **Publish verified build to shared store** (Doğrulanmış derlemeyi paylaşılan depoya yayınla) seçeneğini sunar. Her iki istemci de aynı işi gönderir. Yayınlama, tüm kapılar (gates) geçildikten ve istenen yapıtlar (artifacts) derlendikten sonra başlar. Nihai alındı, dizin SHA-256 özetini içerir. Bir denetleyici yanıtı kaybederse işi inceleyin ve tamamlanan derlemeyi uzlaştırmak için `release push <id>` komutunu kullanın. Yalıtılmış bir derleyici yine de ön planda bir derleme çalıştırabilir ve doğrulanmış dizinini yapılandırılmış bir makineden `release push` ile yayınlayabilir.

**Releases → Deploy** (Sürümler → Dağıt) ve yığının (stack) sürüm iletişim kutusu, bir katalog seçimini veya tam bir sürüm kimliğini kabul eder. İlk denetim salt okunurdur. **Fetch and verify** (Getir ve doğrula), eksik bir sürümü denetleyici kataloğuna aktarır ve hedef kabulünü yineler. Hazırlık aşaması ayrıca yerel bir yığın için kurulu arşivleri de hazırlar. Aynı eksik sürümü isteyen farklı yığınlardaki operatörler indirmeyi paylaşır. Tamamlanmamış bir yerel dizin inceleme amacıyla bozulmadan bırakılır. Açıkça belirtilen bir `stack start --release` komutu, yapılandırılmış depodan doğrudan kendisi getirme işlemi yapabilir. Otomatik devam ettirme kurulu seçimi kullanır.

Başlatma sırasında etkileşimli CLI ve Console; seçilen proje, yığın ve sürüm için değişen düğüm ve uygulama gözlemlerini gösterir. Yürütme devam ederken iletişim kutusu yığını açabilir. Tamamlanmış bir aktarım veya kullanılamayan bir ilerleme akışı başlatmayı sonuçlandırmaz. Dağıtımdan sonra başlatma alındılarını ve uygulama hazırlık durumunu inceleyin. Geri alma (rollback), aynı kabul ve başlatma işlemleri aracılığıyla bir önceki doğrulanmış sürümü kullanır. Bir geçiş kalıcı verileri değiştirdiğinde veritabanı uyumluluğunu denetleyin ve yığına özgü bir kurtarma noktası saklayın.

Derleme yuvaları ve dağıtım kiraları (leases) farklı kaynakları korur. Ayrık düğümlerde projeler bağımsız olarak dağıtılır. Değişmez (immutable) dağıtımlar, paylaşılan bir düğümdeki tanımlanmış bir yazıcı için beş dakikaya kadar bekler. Yığın bildiriminde `settings.deploymentLeaseWaitSeconds` ayarını 0 ile 1800 arasında belirleyin. Sıfır değeri çekişmeyi (contention) hemen raporlar. `stack progress` ve Console dağıtım görünümü, meşgul düğümü ve onu tutan yığını gösterir. Bekleme sırasında edinilen diğer düğümler serbest bırakılır. Çekişmeden sonraki ilk değişiklikten önce yeni bir kabul denetimi yapılır. Çözümlenmemiş bir uzak komut inceleme gerektirir. Değişmez bir dağıtım için kiralarını edinebilmek üzere tüm hedef düğümlerin erişilebilir olması gerekir.

Denetim düzlemi tasarımı, paylaşılan ana makineler için sahiplik sınırlarını ve hata senaryolarını açıklar. [Çoklu proje dağıtım denetimi ve tasarımı](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Geçiş kökenini inceleyin {#inspect-migration-provenance}

Bir uygulama yapıtı, sahip olduğu Git paketini `artifacts[].packageSource`
içinde kaydeder. `migrations` haritası izlenen geçiş dosyalarını tanımlar;
`migrationPrograms` ise dosya adlarında `migrations` geçmeyen kayıt defterleri
(registries) dahil olmak üzere açıkça bildirilen giriş modüllerini tanımlar.

Bildirilen her giriş; kaynak yolunu, Git blob'unu ve SHA-256 özetini, ayrıca
gerçek paketlenmiş kapanımdan (closure) gelen derlenmiş yolu ve SHA-256 özetini
kaydeder. Derleyici, dağıtımla aynı veritabanı sahipliğini ve yığın geçersiz
kılmalarını kullanır. `--for <stack>` ile yalnızca o yığının bildirimlerini
kaydeder. Seçili bir yığın olmadığında yapılandırılmış yığınları birleştirir ve
çakışan bağlamaları reddeder. Uygulama veya geçiş kodunu çalıştırmadan fiziksel
dosyaları ve işlenmiş (committed) kaynak baytlarını doğrular.

Program kökeni, bir veritabanında hangi geçişlerin çalıştırıldığını kanıtlamaz
ve içe aktarılan her kaynak dosyanın envanterini de çıkarmaz. Bir geçiş
eklendiğinde kayıt defteri değişebilir; parmak izi, değişmez geçiş-dosyası
haritasından ayrıdır. Paylaşılan Kysera çalıştırıcısı, uygulanan geçiş
gövdelerini veritabanı geçmişiyle karşılaştırmaktan sorumlu olmaya devam eder.
İçe aktarılan uygulamalar üreticinin kayıtlarını korur. Eski bir yapıttaki eksik
kayıtlar **bilinmiyor** anlamına gelir ve boş bir geçiş-dosyası haritası, geçiş
programlarının bulunmadığını kanıtlamaz.

### Bir arşivi çalıştırmadan inceleyin {#inspect-an-archive-without-running-it}

Araçların derlenmiş modülleri, yerel ikili dosyaları veya statik varlıkları
çevrimdışı olarak incelemesi gerektiğinde genel
`@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın:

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

`trustedManifestSha256` değerini incelenen depodan bağımsız olarak, gözden
geçirilmiş sürüm seçiminden edinin. Sonuç; tüketici yapıtını, özgün üreticisini
ve hedefini, doğrulanmış kapanımı ve istenen her dosyanın boyutunu ve SHA-256
özetini içerir. Varsayılan depo `releasesRoot` ile geçersiz kılınabilir.

İnceleme işlemi sürüm yüklemeyi, sınırlı çıkarmayı ve tam kapanım
doğrulamasını yeniden kullanır. İnceleme makinesinden farklı bir hedefi kabul
eder ve hiçbir zaman uygulama kodunu içe aktarmaz, bir sahip başlatmaz veya
kurulum kaydetmez. İstenen dosyalar fiziksel olağan üyeler olmalıdır. Özet
hesaplama akış (stream) halinde yapılır; `includeContents` dosya başına en fazla
4 MiB ve istek başına en fazla 16 MiB içeriği dahil etmeyi sağlar. Başlatma
girişine ek olarak en fazla 64 dosya istenebilir. Özel geçici kopyalar başarı
ve hata durumlarında silinir. Mevcut tam ağaç doğrulayıcının kaynak sınırları
geçerliliğini korur.

Bu işlem; dağıtım iznini, geçilen sürüm kapılarını, uygulama davranışını veya
geçiş güvenliğini değil, güvenilen bildirime karşı bütünlüğü kanıtlar.
Kaydedilmiş bir derlenmiş başlatma, kapanım veya hedef bilgisi içermeyen eski
bir arşiv reddedilir. Paylaşılan yükleyici, seçilen sürümdeki tüm arşivleri
doğrular; bu nedenle eksik veya bozuk bir kardeş yapıt da incelemeyi reddeder.

### Çalıştırma hedefini eşleştirme {#match-the-execution-target}

Doğrulanmış bir uygulama arşivi; derlenmiş kodunu, üretim bağımlılıklarını, kurulu isteğe bağlı paketleri ve çözümlenmiş eş bağımlılıkları (peers) içerir. Arşivi hedef işletim sistemi, mimari, Node ikilisi ve libc ile derleyin. `omnitron release show <release>` ve **Releases → Built with** hedefi görüntüler. Eski manifestler *Target not recorded* gösterir. JSON çıktısı ayrıca Node çalıştırılabilir dosyasının özetini (digest) de içerir.

Uygulama, kendi eksiksiz SDK'sına ve önyükleme (bootstrap) bağdaştırıcısına sahiptir. Yerel ve uzak kurulum aynı arşivlenmiş bağımlılık grafiğini korur: paket baytları, eş bağımlılıklar, isteğe bağlı bağımlılıklar ve modül kimlikleri derleme tarafından kabul edilenlerle aynı kalır. Bağımsız olarak güncellenen bir sahip (owner), süreç denetimini ve birebir aynı Node çalıştırılabilir dosyasını sağlar; uygulamanın Titan veya Omnitron paketlerinin yerini almaz. Uygulama SDK commit'i ile sahip commit'i ayrı kimliklerdir ve farklılık gösterebilir.

Her iki yol da aynı sınırlı arşiv çıkarma ve kapanış (closure) doğrulamasını kullanır. Çalıştırmadan önce arşiv özetini ve boyutunu, derlenmiş başlatma girişini, özel paket grafiğini, eksiksiz yükü (payload), hedefi ve izin verilen Node seçeneklerini doğrularlar. Doğrulanmış teslimat, bağımlılıkları kurmadan veya grafiği yeniden bağlamadan çevrimdışı çalışır. Bir uyuşmazlık durumunda işlem nedeni belirtilerek reddedilir; kurulu bir arşivi değiştirmek yerine gereken hedef için yeniden derleyin veya bildirilen girdiyi onarın.

Uzak kabul (admission) ve doğrulanmış teslimat aynı kimliği doğrulanmış yerel sahip yoklamasını (probe) kullanır. Bu yoklama kayıtlı denetleyiciyi (supervisor), canlı süreci, mühürlü çalışma zamanını ve özel Netron yerleşik yürütme protokolü 1'i doğrular. Yoklama, hedefi denetleyiciden (controller) ve SSH oturum açma kabuğundan bağımsız olarak sahibin gerçek Node çalıştırılabilir dosyasıyla ölçer. Kabul aşaması platformu, mimariyi, Node sürümünü, yerel ABI'yi, çalıştırılabilir SHA-256'yı ve libc'yi her bir yapıtın (artifact) üreticisiyle karşılaştırır. Eşleşen bir çerçeve (framework) commit'i bu kanıtın yerine geçemez; farklı çerçeve commit'leri geçerlidir.

Alıcı arka uç (backend) çıkarıcıyı onaylı çalışma zamanından sağlar; sahip ise yürütme bağlamasını (execution binding) sağlar. Teslimat, kayıt ve başlatma öncesinde sahip kimliği, PID ve denetleyici dönemi (epoch) kontrol edilir. Bilinmeyen bir protokol, bağlı bir daemon veya değişmiş bir yetki (grant) işlemi reddeder. Bu kontroller mevcut rol ve alıcı yalıtımı (recipient-fencing) gereksinimlerini korur; düğümler arası bir işlem (transaction) değildir. Daha eski bir sahip, daha yeni başlatma makbuzu (launch-receipt) yeteneklerini talep etmeden kendi uygulamasının uyumlu SDK'sını çalıştırabilir.

İsteğe bağlı `NODE_OPTIONS=--max-old-space-size=<MiB>` ayarı arşivde kayıtlı değerle eşleşmelidir. Ek modül yolları, yükleyiciler (loaders) ve ön yüklemeler (preloads) onaylanamaz. Başlatma sonrasında sahip; uygulama giriş noktasını, çalışma zamanını ve kurulu dosya ağacını doğrular. Başlatma makbuzu, CLI ve Console'un teslimat geçmişini bir sürecin fiilen çalıştırdığı sürümden ayırt etmesini sağlar.

### Kayıp bir yanıt sonrasında uzak başlatmayı yorumlama {#remote-start-evidence}

Kesintiye uğramış bir bağlantı iki ayrı soru bırakır. Alıcı düğüm uygulamayı başlattı mı? Denetleyici hangi sürümün çalıştığını doğrulayabiliyor mu? Başlatmayı tekrarlamadan önce alıcının başlatma makbuzunu, çevrimiçi uygulama sayısını ve uygulama sağlığını kontrol edin.

Denetleyici, bir SSH yanıtı kaybolduktan sonra alıcının kapsamlı tanılama bilgisini okuyabilir. Bekleyen bir sonucu, zaman aşımını, kopan bir daemon bağlantısını ve değişmiş bir yapılandırmayı birbirinden ayırır. Kısmi bir başlatma, çevrimiçi uygulama sayısını içerebilir. Ham CLI çıktısı alıcı düğümde kalır.

Tamamlanmamış tek kontroller ilk Docker sağlık yoklamaları olduğunda sağlama (provisioning) işlemi iki dakikaya kadar bekleyebilir. Uygulama kurulumundan önce aynı kapsayıcı kimliklerini ve eksiksiz sağlama sonucunu kontrol eder.

### Yerel bir yığını sabitleme {#pin-a-local-stack}

Yerel bir yığın, uygulama kodunu geliştirici çalışma kopyasından (checkout) ayrı tutabilir. Seçilen sürümü, gelecekteki başlatmalarda kullanılacak arşivi ve manifesti tanımlar. Kayıtlı projenin yapılandırması yine çalışma dizinlerini, ortamını, veri konumlarını ve altyapısını sağlamaya devam eder. Hiç sürüm seçmemiş bir yığın çalışma ağacından başlatılmaya devam eder.

Kabul aşaması, yapılandırmanın kaynak girdilerini sürüm commit'i ile karşılaştırır. Göreli içe aktarmalar (relative imports) aynı depo içindeki herhangi bir yerdeki kardeş yapılandırmalara veya paylaşılan dosyalara ulaşabilir; bu dosyalar ve gönderilen yapılandırma dizinleri kontrole dahil edilir. Kullanılan bir sembolik bağlantı ve çözümlenen hedefi birlikte değerlendirilir: yalnızca bağlantıyı değiştirmek, mevcut baytları birebir aynı olan başka bir yapılandırmayı sessizce seçemez. Dizin yollarındaki bağlantılar dahil olmak üzere kullanılan her bağlantı izleniyor olmalıdır; çözümlenen hedefi aynı depo içinde kalmalı ve yoksayılan (ignored) bir kaynak girdi olmamalıdır. Aynı kurallar gönderilen yapılandırma dosyalarının kullandığı bağlantılar için de geçerlidir. İzlenmeyen veya depo dışına çıkan bağlantılar, yoksayılan hedefler, depo dışından içe aktarılan kodlar ve kendi doğrulanmış bağlaması olmayan bir Git alt modülü (submodule) içindeki kaynaklar kabulü reddeder.

Bir girdi envanteri hatası hazırlığı durdurur; kontrol edilen dosya kümesini sessizce daraltmaz. Yapılandırma tarafından açıkça okunan makineye özgü gizli bilgiler (secrets) gibi sıradan yoksayılan çalışma zamanı dosyaları, baytları sürüm commit'ine göre doğrulanmayan çalışma zamanı girdileri olarak kalır. Bu istisna, yoksayılan içe aktarılmış kodu veya kullanılan bir sembolik bağlantının yoksayılan hedefini kabul edilebilir kılmaz. Bir kaynak makbuzu, güvenilir yapılandırma kodunun okuyabileceği her harici dosyayı veya hizmeti onaylamaz.

1. Proje sürümünü yerel çalıştırma hedefi için derleyin. Her uygulamanın paketlenmiş
   bir giriş noktasına ve eksiksiz bir üretim bağımlılığı grafiğine ihtiyacı vardır.
   Önyükleme (bootstrap) uygulamaları kendi uyumlu Titan ve Omnitron bağdaştırıcılarını
   çözümlemelidir. Varsayılan olarak paketlenmiş önyükleme `dist/bootstrap.js`
   dosyasıdır. Paket içinde farklı bir derlenmiş JavaScript dosyası seçmek için
   uygulamanın `releaseEntry` alanını ayarlayın.
2. `omnitron --json stack prepare-release <project> <stack> <release>` komutunu
   çalıştırın. Hazırlık aşaması arşivleri doğrular ve özel bir dizinde aşamalandırır
   (stage). Bu işlem yığın trafik sunarken çalışabilir. Başarılı bir hazırlık
   `prepared: true`, `ok: false`, `state: "requires-stop"` bildirebilir. Dosyalar
   hazırdır ancak etkin uygulamalar hâlâ önceki kodu kullanmaktadır. Bağımsız
   sahipliğe sahip bir yerel yığın için `declarations: "refresh-required"`,
   denetleyicinin korumayı (preservation) gözden geçirebilmesi için bu aday sürümden
   bildirimlere (declarations) ihtiyaç duyduğu anlamına gelir. Bir yönetici,
   mevcut dağıtım hizmet verirken `omnitron topology refresh <project> <stack>
   --release <release>` komutunu çalıştırır. Uygulama bazlı yakalama hatalarını
   inceleyin. Kabulü tekrar kontrol edin ve durdurmayı planlamadan önce gerçek
   kaynakları gözden geçirmek için `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` komutunu çalıştırın. Durdurma gerektiren
   bir yerleşim yine o durumu raporlayacaktır.
3. `omnitron --json stack status <project> <stack>` çıktısından mevcut seçimi
   kaydedin ve bir uygulama bakım penceresi üzerinde mutabık kalın. Veritabanlarını
   ve diğer yığın kapsayıcılarını çalışır durumda tutmak için
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` çıktısını
   inceleyin, ardından aynı modu `--review <digest>` ile yürütün. Bu işlem
   uygulamaları durdurur, otomatik sürdürmeyi devre dışı bırakır ve altyapı sahipliği
   ile seçilen sürümü korur. İlerlemeden önce her durdurma makbuzunu onaylayın.
   `--keep-infrastructure` bayrağını yalnızca gözden geçirilen plan kapsayıcı
   kaldırmayı içerdiğinde atlayın. Kurtarma için önceki sürümü veya çalışma ağacını
   erişilebilir tutun.
4. `omnitron stack start <project> <stack> --release <release>` komutunu çalıştırın.
   Uygulama hazırlık durumunu ve kaynağa özgü sağlık kontrollerini doğrulayın.
   Denetleyici kurtarma dahil sonraki sade bir başlatma aynı manifesti seçer.
   Proje yeniden yüklemeleri fiziksel sürüm girişini korur.

Denetleyici seçilen kimliği ve manifest SHA-256 değerini SQLite içinde saklar. Sahip, tanımları değişirken uygulamaları yalıtılmış (fenced) halde tutar. Sahip geçiş sırasında bir onay (acknowledgement) kaybederse, işlemi tamamlamak için açık bir başlatma vermeden önce yığını inceleyin. Değişmiş veya eksik sürüm içerikleri başlatmayı engeller.

Denetleyici çökme kurtarmasını test etmeden önce yeni nesil için `execution.recovery.status` değerinin `ready` olduğunu kontrol edin. Bir uygulamayı durdurmak veya başlatmak önceki sertifikayı geçersiz kılar. Bir sonraki sertifika öncesinde yaşanacak bir çökme, yerleşik sahibin uygulamalarına hizmet vermeye devam etmesine ve denetleyicinin (supervisor) uzlaştırma beklemesine yol açar. Bkz. [Arka uç çökmesinden sonra kurtarma](./backend-handoff.md#recovery-after-a-backend-crash).

Geri almak (roll back) için etkilenen uygulamaların durduğunu doğrulayın ve önceki sürüm kimliğiyle aynı başlatma komutunu çalıştırın. Özgün kaynak çalışma ağacıysa `omnitron stack start <project> <stack> --working-tree` komutunu kullanın. Bu seçim sonraki yeniden başlatmaları etkiler. Kesinti sırasında gerçekleşen veritabanı geçişleri (migrations), harici yazma işlemleri ve gelen olaylar kendi uyumluluk ve kurtarma planını gerektirir. Kod geri alma işlemi bu verileri geri yüklemez.

Yerel bir sabitleme, macOS veya Linux üzerinde bağlı bir bağımsız yürütme sahibi ve derleme sırasında kaydedilmiş Node çalıştırılabilir özetini gerektirir. Başka bir denetleyiciye ait bir tahsis (allocation), sürümünü o denetleyiciden alır. Değişebilir bir çalışma ağacı statik dizinini sunan yerel bir ağ geçidi (gateway) bu sürüm seçimini kullanamaz. Arşiv dışındaki bir betiğe veya sembolik bağlantıya dayanan bir uygulamanın sabitlenebilmesi için önce o bağımlılığı paketlemesi gerekir.

### Yerel bir yığının uygulamalarını değiştirme {#changing-a-local-stacks-applications}

Yerel bir yığına uygulama eklendiğinde veya çıkarıldığında aynı sürüm hazırlığı, gözden geçirilmiş durdurma ve açık başlatma akışını kullanın. Sabitlenmemiş bir geliştirme yığını, kayıtlı yapılandırmasıyla aynı sahip (owner) sözleşmesini kullanır. Sahip `stoppedStackReconciliation@1` yeteneğini bildirmelidir. CLI `stack prepare-release` komutu ve Console'un sürüm kabul ekranı, tutulan kayıtlardan hangilerinin kullanımdan kaldırılacağını gösterir. Daha eski bir sahip, seçili sürüm değişmeden önce gerekli sahip yükseltmesini bildirir.

1. Önceki yapılandırmayı, sürümü ve veri kurtarma planını saklayın. İçe aktarılan tüm uygulamalar için eksiksiz üretici arşivleri de dahil olmak üzere yeni yapılandırmayı ve sürümü hazırlayın. Paylaşılan bir worker'ın betik karması tek başına içe aktardığı SDK'yı sabitlemez.
2. **Eski yığının tamamının** durdurulmasını gözden geçirip tamamlayın. Tutulan envanteri, hedef yapılandırmadan halihazırda çıkarılmış uygulamaları da içerir. Veritabanlarının ve diğer konteynerlerin kalması gerektiğinde `--keep-infrastructure` kullanın.
3. Yeni sürümü açıkça başlatın. Sahip, durdurulan kesin nesilleri (generations) doğrular, geçersiz hale gelmiş kaynak izlemelerini sonlandırır, tutulan tanımları günceller ve hedef grafın dışında kalan kayıtları kullanımdan kaldırır. Ardından normal bağımlılık sıralı başlatmayı kabul eder. Günlükler, yapıtlar ve altyapı korunur.
4. Her uygulamanın gözlemlenen sürümünü ve sağlık durumunu doğrulayın. Bir denetleyici (controller) kesintisinden sonra gerçek sahip durumunu inceleyin ve seçili başlatmayı açıkça yeniden deneyin. Soğuk kurtarma aynı SQLite seçimini okur. Önyükleme ve otomatik sürdürme, tutulan uygulamaları hiçbir zaman kendiliğinden kaldırmaz.

Geri alma (rollback) için mevcut yığını durdurun, önceki yapılandırmayı geri yükleyin ve önceki sürümünü açıkça seçin. Daha önce kullanımdan kaldırılmış kayıtlar, o özgün mühürlü yapıtlardan oluşturulur. Bayatlamış bir plan, doğrulanmamış bir süreç çıkışı, tamamlanmamış bir işlem veya başarısız bir kalıcı yazma işlemi geçişi engeller; başarılı bir kaldırma işlemi olarak değerlendirilmez.

Böylece paylaşılan hizmetler yığını kendi mühürlü üretici grafını korurken ayrı bir geliştirme yığını HMR sağlayabilir. Mevcut karma bir yığını bölmek yine de o eski yığına ait tüm uygulamaların gözden geçirilmiş tek bir durdurma işlemini gerektirir. Bu durum uygulama bazında kalıcı genel durdurma veya kaynak seçimi sunmaz ve etkilediği paylaşılan hizmetler gözden geçirilmeden tüm yığının değiştirilmesini güvenli kılmaz.

### Geliştirme modu ve seçili bir sürüm {#development-mode-and-a-selected-release}

Yerel bir yığın kayıtlı çalışma ağacını ya da seçili bir sürümü çalıştırabilir. Yerel bir ana makine, `cwd` olarak kullanılan bir proje çalışma kopyası ve `watch: true`, çalışan kodun o çalışma kopyasından geldiği anlamına gelmez. Her uygulamanın gözlemlenen sürüm kimliğini ve giriş noktasını inceleyin. Paketlenmiş bir statik web sunucusu Vite çalıştırmaz veya HMR sağlamaz; çalışma kopyasını düzenlemek bu sunucuyu güncelleyemez.

Mevcut kalıcı seçim **tüm yığın** için geçerlidir. `stack start --working-tree` komutu sonraki başlatmaları tüm uygulamaları için değiştirir ve o yığının gözden geçirilmiş bir durdurmasını gerektirir. `project reread` seçili bir sürümü korur. Şu anda çalışma ağacı ile sürüm kodu arasında uygulama bazında kalıcı bir geçiş bulunmamaktadır. Bunu simüle etmek için kurulu bir yükü değiştirmeyin veya bir sahip girişini özel olarak yeniden tanımlamayın: bu işlem seçimi atlar ve kurtarma sırasında kaybolabilir.

Uygulama bazında güvenilir bir geçiş; başlatma, yeniden okuma ve tanılama süreçlerinde aynı kalıcı kaynak seçimini ve seçili uygulamalara kapsamlandırılmış bir sahip geçişini gerektirir. Diğer süreç kimliklerini korumalı, bir denetleyici kesintisini atlatabilmeli ve geri alma için önceki kaynağı saklamalıdır. Bu sözleşme uygulanıp nitelendirilene kadar, paylaşılan bilimsel hizmetler veya üretim hizmetleri içeren bir yığın önyüz düzeltmesi olarak geliştirme moduna geçirilmemelidir.

### Başka bir projeden uygulama kullanma {#use-an-application-from-another-project}

Bir tüketici, bağımsız olarak derlenmiş bir üretici sürümünden tek bir uygulamayı sabitleyebilir. Üretici sürümü denetleyici sürüm deposunda zaten mevcut olmalıdır. Kimliğini ve tam `manifestSha256` değerini `omnitron --json release show <release-id>` komutuyla alın; Console aynı özeti **Releases → Built with → Manifest SHA-256** altında gösterir. Her iki değeri de tüketici yapılandırmasına kaydedin:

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

Tüketiciyi olağan `omnitron release build` komutuyla derleyin. Bu komut üretici kapılarını, arşiv boyutunu ve özetini, dondurulmuş giriş noktasını, paket kaynağını ve yürütme hedefini denetler. Bu kayıtlara sahip olmayan eski bir arşiv içe aktarılamaz. Bir tüketici takma adı (alias), uygulamanın kendi yığınındaki adını değiştirir; arşivi yeniden derlemez veya üreticinin SDK'sını değiştirmez. Tüketici, üreticinin tam bildirim (manifest) baytlarını ve arşivini taşır; böylece tek başına üretici sürümü daha sonra depodan kaldırılsa bile kendi kendine yeterli kalır. İç içe aktarımlar her üretici referansını ve bağımsız kapı sonuçlarını korur.

**Releases → Artifacts** bölümünde bir uygulamanın kaynağını genişleterek üretici deposunu ve commit'ini, SDK commit'ini, hedefini ve bildirim zincirini görebilirsiniz. CLI metni ve JSON çıktısı da aynı uygulama bazlı köken bilgisini gösterir. Tüketicinin üst düzey kaynak alanları hâlâ kendi derlemesini tanımlar. Bunlar kaydedilmiş derleme girdileridir; güncel başlatma gözlemleri **Deployment state** içinde kalır.

İçe aktarılan uygulamalar şu anda doğrulanmış **yerel** sürüm kurulumunu kullanır. Tüketici sürümünü yukarıda açıklandığı gibi hazırlayın ve seçin. Üreticinin Node yürütülebilir dosyası, ABI'si ve platformu yerel yürütme sahibiyle eşleşmeli ve kendi bağdaştırıcısı ile bağımlılıkları arşiv içinde kalmalıdır. Varsayılan çalışma dizini kurulu pakettir. Açık bir `cwd`, harici değiştirilebilir verileri belirtebilir ancak bir geliştirme çalışma kopyasından çalışma zamanı kodu veya bağımlılıkları yeniden devreye sokmamalıdır. Bir `releaseFrom` girişi ayrıca `bootstrap`, `script`, `releaseEntry`, `releaseRoot` alanlarını geçersiz kılamaz veya bir izleyici etkinleştiremez.

Hazırlık aşaması, üretici önyüklemesini çalıştırmadan kodu doğrular. Ön koşul ve topoloji ayrıntıları, bildirimi normal uygulama yaşam döngüsü aracılığıyla kullanılabilir olana kadar bilinmez; çözümlenmemiş bir içe aktarım açıkça bildirilir. Seçili bir sürüm değiştirilirken geçiş denetimleri gerçek üretici paketini ve mevcut geçiş dosyalarını karşılaştırır. Önceki köken bilgisinin eksik olması veya uygulanmış geçişlerin değişmiş olması güncellemeyi engeller.

İçe aktarılan bir uygulamanın uzak dağıtımı, kaynak sağlama veya kayıt değişikliklerinden önce reddedilir. Üretici tarafından yakalanmış dağıtım bildirimleri ve uyumlu bir uzak sahip gerektirir; yerel bir içe aktarım bu yetenekleri kazandırmaz. Daha eski yerel sahipler, başlatma alındısı bildirmeden doğrulanmış paketi çalıştırabilir. Seçili sürüm ve incelenen dosyalar yararlı kanıtlar olmaya devam eder, ancak hiçbiri doğrulanmış bir güncel süreç kimliği olarak sunulmaz.

### Bir sürüm yapıtını yerel bir Docker servisine bağlama {#mount-a-release-artifact-in-a-local-docker-service}

Bir ağ geçidi (gateway) gibi bir servis, bir uygulama yapıtı içinde gönderilen dosyalara ihtiyaç duyduğunda `infrastructure.artifactVolumes` kullanın. Örneğin, bir ağ geçidi `web` adlı sabitlenmiş bir uygulamanın `dist/public` dizinini sunabilir:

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

`apps` içinde `web` uygulamasını bildirin. Ağ geçidi dosyalarını sunduğunda ve yığının web süreci başlatmaması gerektiğinde `enabled: false` olarak ayarlayın. Sürüm derleyicisi başvurulan yapıtı dahil eder, bağlama (mount) bildirimini denetler ve bildirilen tüm geçiş programlarını kaydeder. İlk tüketici sürümünü derlemek için çalışan bir yığın veya mevcut bir tüketici kurulumu gerekmez.

Yığını başlatmadan önce tüketici sürümünü hazırlayın ve seçin. Omnitron kurulu yükü doğrular ve dizinini `target` konumuna salt okunur olarak bağlar. CLI ve Console'daki yığın tanılaması, hâlâ seçim bekleyen uygulamayı, servisi ve hedefi adlandırır. Topoloji, yapıtı kurulmadan önce bile bildirilen servisi gösterebilir.

### Çalışan uygulamanın kökenini okuma {#read-the-executing-applications-origin}

Paketlenmiş bir uygulama, kalıcı çıktısını başlatılması için kabul edilen baytlarla ilişkilendirmek üzere genel `@omnitron-dev/omnitron/runtime` giriş noktasını kullanabilir. Normal Omnitron önyüklemesi, erken (eager) sağlayıcılar başlatılmadan önce Titan bağımlılık enjeksiyonu aracılığıyla `RUNTIME_CONTEXT` sağlar. Bu durum Titan'ın kendisine bir Omnitron bağımlılığı eklemez.

`InstalledRuntimeContext` iki açık duruma sahiptir:

| Durum | Anlamı | Uygulama davranışı |
| --- | --- | --- |
| `verified` | Derlenen giriş, kurulu yük, SDK bağlaması, Node yürütülebilir dosyası ve izin verilen seçenekler özel kurulum alındısıyla eşleşiyor. | Üretici ve tüketici kimliğini yeni çıktıyla birlikte kaydedin. |
| `unavailable` | Geliştirme veya eski bir kurulumda uyumlu bir köken sözleşmesi yok. | Bilinmeyen köken bildirin veya bunu gerektiren bir işlemi reddedin. |

Bozuk üstveri, değiştirilmiş bir yük veya uyumsuz bir çalışma zamanı `RuntimeOriginVerificationError` fırlatır. Bu hatalar hiçbir zaman kullanılamaz bir bağlama dönüşmez. Doğrulanmış önyükleme alt süreçleri, derlenmiş modülleri aynı denetlenmiş kurulumdan yüklemelidir. Çalışma ağacı geliştirmesi olağan yükleme yolunu korur.

Doğrulanmış bağlam `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` ve `observedAt` alanlarını içerir. İçe aktarılan yapıtlar özgün üreticinin sürümünü, bildirimini, arşivini, proje commit'ini ve SDK commit'ini korur. Tüketici, seçili sürümü ve uygulama takma adını ayrı olarak kaydeder. Yerel hazırlık ve uzak alındı üretimi aynı köken eşlemesini kullanır. Uyumlu bir sahip bir tüketici bağlamasını doğruladığında, CLI ve Console uygulamalarını o seçili sürüm altında gruplar ve genişletilmiş kanıtlar içinde her özgün üreticiyi korur. Bu nedenle tek bir tüketici sürümü içindeki farklı üreticiler çakışan dağıtımlarla karıştırılmaz. Eksik veya bozuk tüketici kanıtı hiçbir zaman doğrulanmış bir seçime dönüşmez; eski başlatma alındıları özgün anlamlarını korur.
Uzak içe aktarımlar yukarıda açıklanan dağıtım kısıtlamalarına tabi olmaya devam eder.

`ownerAttestation` açıkça `null` değerindedir: başlangıç yükü doğrulaması bir süreç sahibi başlatma alındısı veya çalışan belleğin sürekli doğrulaması değildir. Daha eski bir sahip, başlatma kimliği bildirilmeden uygulamayı yürütebilir. Uygulama SDK'sı desteklenmeyen sahip yetenekleri ekleyemez.

Tek başına derlenmiş bir betik için çalışmaya başlamadan önce `verifyInstalledRuntime(new URL(import.meta.url))` çağrısı yapın. Bu işlem gerçek betik girişini doğrular; ortam değişkenleri, bir kaynak çalışma kopyasının Git HEAD'i ve paket sürümü bunun yerine geçmez. Tarayıcı DTO'ları, dosya sistemi veya süreç API'lerini içe aktarmadan `@omnitron-dev/omnitron/runtime/identity` içinden `ArtifactIdentity`, `assertArtifactIdentity` ve `parseArtifactIdentity` öğelerini kullanabilir. Ayrıştırma altı kimlik alanını doğrular; bir yapıtı kabul etmez veya çağıranın doğru üstveri sağladığını kanıtlamaz.

Bir veri toplayıcı için, harici bir akış açmadan önce bu bağlamla bir veri alım (ingestion) oturumu kaydedin ve bu oturum kimliğini aşağı yönlü işleme boyunca koruyun. Geçmiş satırları veya başka bir üreticinin mesajlarını mevcut toplayıcının çalışma zamanıyla yeniden etiketlemeyin. Eksik geçmiş kanıtları açıkça belirtin.

### Projeye özgü bir sürümü paketleme {#package-a-project-specific-release}

Bir proje kendi imzalı bildirimini veya yerel (native) yapıtlarını eklediğinde başsız `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın. Yeni bir hazırlık (staging) dizinini onaylı dosyalarla doldurun, ardından bildiriminizi eklemeden önce karmaları oluşturun.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sembolik bağlantıları reddeder. Arşiv yazıcısı ayrıca bağımlılık grafları için dahili göreceli bağlantıları destekler, girişleri sıralar, çalıştırılabilir bitlerini korur ve dosya sistemi zaman damgalarını kaldırır. Özel (exclusive) oluşturma, iki derleyici aynı anda tamamlandığında mevcut bir sürümü korur.

## Derleyin ve inceleyin {#build-and-inspect}

Projeyi kaydedin ve `pnpm-lock.yaml` dosyasını commit edin. Seçilen proje commit'i, denetleyicinin (controller) framework'ü nasıl edineceğini belirler.

- **Paket kayıt defteri (Package registry).** Bir çalışma alanı importer'ında `@omnitron-dev/omnitron` paketini bildirin. Denetleyici, projenin kayıt defteri yapılandırmasını çözer, orijinal arşivleri kilit dosyasındaki SHA-512 özetleriyle karşılaştırır, ortak kaynak commit'lerini doğrular ve kurulu paket dosyalarını kontrol eder. Kardeş bir Omnitron çalışma kopyası (checkout) gerekmez. Arşivler tam bir `gitHead` içermelidir; bu kanıtı taşımayan daha eski paketler framework commit'ini doğrulayamaz. Kayıt defteri kimlik bilgileri sürüm bildirimine (release manifest) değil, paket yöneticisi yapılandırmasına aittir.
- **Commit edilmiş framework arşivleri.** Bir çalışma alanı, yerel framework tarball dosyalarını Git'e sabitleyebilir. Tam kaynak commit'ini `--omni-commit <sha>` ile belirtin. Sürüm oluşturucu (release builder), seçilen kaynaktan o commit'i bağımsız olarak derler, paket içeriklerini arşivlerle karşılaştırır, kilit dosyasındaki SHA-512 özetlerini kontrol eder ve kurulu paket dosyalarını doğrular. Herhangi bir barındırma sağlayıcısı veya dal adı zorunlu değildir. Tüketici proje tarafından yazılan bir bildirim, paket kökenini tek başına kanıtlayamaz.
- **Bağlı çalışma kopyası (Linked checkout).** Framework geliştirme için çalışma alanı bağlantılarını tek bir Omnitron çalışma kopyasına yönlendirin. Denetleyici, bağlı paketleri temiz klonundan derler. Bağlı paketlerle kayıt defteri framework paketlerini karıştırmak derlemenin başarısız olmasına yol açar.

### Derleme sonucunu okuyun {#read-the-build-result}

Saklanan bir bildirim, paketlemenin tamamlandığı anlamına gelir; sürümün kontrollerden geçtiği anlamına gelmez. CLI ve Console, kaydedilmiş aynı kapı (gate) ve yapıt (artifact) sonuçlarını yorumlar. `release build` yalnızca kaydedilen tüm kontroller geçtiğinde ve hiçbir yapıt başarısız olmadığında **0**, başarısız bir kontrol veya yapıt olduğunda **1**, kontroller olmadığında veya tamamlanmadığında (`--skip-gates`, zaman aşımları ve sonlandırılan kontroller dahil) **2** çıkış koduyla sonlanır. Bir başarısızlık, tamamlanmamış kontrollere göre önceliklidir. Sinyaller ve daha erken derleme istisnaları, olağan sıfır olmayan çıkış kodlarını korur.

Console, başarısız bir derlemeyi başarısız olarak işaretler, ilgili kapı veya yapıt nedenini görüntüler ve tanı koymak için sürüm kimliğini (release ID), bildirimi, günlükleri ve tekil sonuçları saklar. Başarılı derleme kontrolleri dağıtım yetkisi vermez: sürüm seçilirken hedef, kaynak, çalışma zamanı, rol ve yaşam döngüsü kabulü yine çalıştırılır.

### Bir SDK kaynağı seçin {#choose-an-sdk-source}

Depo konumu ve güven ayrı konulardır. Omnitron, kaynak geçmişini incelemek için bir barındırma sağlayıcısının API'si yerine Git kullanır. GitHub, GitLab, özel sunucular, aynalar ve yerel depolar aynı sözleşmeyi kullanır. Resmi paketin deposu, metadata tarafından sağlanan bir varsayılandır; bir platform gereksinimi değildir.

Proje varsayılanlarını çalışma alanının `package.json` dosyasındaki mevcut sürüm kapılarının yanında tutun:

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

`repository` gerçek SDK kaynağını seçer. `ref` isteğe bağlıdır: tam bir `refs/heads/...` değeri, ilgili commit'in o dala ait olmasını gerektirir; tam bir `refs/tags/...` değeri ise o etiketle eşleşmesini gerektirir. Belirtilmemesi `main` anlamına gelmez. Yapılandırma, seçilen proje commit'inden okunur. Seçim tek bir sırayı izler: derleme geçersiz kılması (override), commit edilmiş `omnitron.framework`, ardından kilitli framework paketinin depo metadata'sı. Depo metadata'sı olmayan eski paketler, derleyici paketinin bildirilen deposunu kullanır. Bağlı geliştirme, açık bir kaynak seçilmediği sürece bağlı çalışma kopyasını kullanır. Geçersiz açık yapılandırma, sessizce başka bir kaynak seçmek yerine başarısız olur.

Kasıtlı bir derleme başına geçersiz kılma, bu seçimin yerini alır:

Console veya RPC üzerinden başka bir SDK deposu seçmek ya da boş olmayan herhangi bir ortam değişkeni geçersiz kılması sağlamak, derleme başlamadan önce geçerli bir yönetici oturumu ve kalıcı bir denetim amacı gerektirir. Kaynak betikleri ile Git, paket yöneticileri veya yorumlayıcılar için ortam ayarları, denetleyicinin işletim sistemi kullanıcısı olarak kod çalıştırabilir. Denetim, ortam değişkenlerinin değerlerini değil yalnızca adlarını kaydeder. Boş bir ortam nesnesi geçersiz kılma sayılmaz. Operatörler, commit edilmiş kaynak ayarlarını ve mevcut denetleyici ortamını kullanarak kayıtlı projeleri yine de derleyebilir. Yerel CLI, çağıran işletim sistemi kullanıcısının mevcut erişimiyle çalışır; ortam doğrulaması yine uygulanır.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Entegrasyonlar ve tarayıcı formları, aynı isteği `@omnitron-dev/omnitron/release-source` içindeki saf `parseFrameworkSource` fonksiyonuyla doğrulayabilir. Bu fonksiyon `FrameworkSource` sözleşmesini döndürür; bilinmeyen alanları, belirsiz ref'leri ve kimlik bilgilerini reddeder; kod getirmez veya derleme izni vermez.

Console derleme iletişim kutusu aynı seçenekleri **SDK source** altında sunar. Olağan derlemeler için ekstra alan gerekmez. CLI ve Console, derleme ilerleyişinde seçilen depoyu, ref'i ve tam commit'i raporlar. Geçersiz kılmalar derleme isteğiyle birlikte kaydedilir ve ortaya çıkan bildirim çözümlenen depoyu, tam commit'i ve gerekli ref'leri saklar. Console, geçerli yönetici erişimi olmadığında veya daha eski bir denetleyici destek bildirmediğinde geçersiz kılmaları devre dışı bırakır; bu denetleyiciler önceki kaynak seçimi davranışını korur.
Kimlik bilgileri Git'in SSH aracısında veya kimlik bilgisi yardımcısında (credential helper) kalmalıdır; parola veya HTTP belirteci içeren URL'ler istek günlüğe kaydedilmeden önce reddedilir.

Kayıt defteri indirmeleri pnpm'in kendi yapılandırmasını, kimlik doğrulamasını ve HTTP istemcisini kullanır. Seçilen temiz çalışma alanı `pnpm-workspace.yaml` ve `.npmrc` dosyalarını sağlar; kullanıcı yapılandırması ise yalnızca kullanıcıya özel `tokenHelper` komutları dahil kimlik bilgilerini sağlar. Kapsam (scope) kayıt defterleri, TLS ve proxy seçenekleri, dondurulmuş kurulumla (frozen install) aynı öncelik sırasını izler. İndirme doğrulaması hiçbir zaman paket yaşam döngüsü veya `.pnpmfile` kancalarını çalıştırmaz. İçeriklerin paket kimliğini doğrulayabilmesi için orijinal sıkıştırılmış baytların commit edilmiş SHA-512 ile eşleşmesi gerekir.

Denetleyiciyi `GIT_DIR` veya `GIT_OBJECT_DIRECTORY` gibi Git depo/nesne yönlendirmeleri olmadan olağan bir ortamda çalıştırın. Kaynak doğrulaması, hangi deponun incelendiğini değiştirebilecekleri için bu geçersiz kılmaları reddeder. Sürüm yürütücüsü ortam anahtarlarını devralır. Bir anahtarın kaldırılmasını gerektiren dahili bir kayıt defteri isteği, bir worker başlatılmadan önce reddedilir; kısmi bir ortam, yalıtılmış bir süreç ortamı olarak ele alınmaz. Git kimlik bilgisi yardımcıları ve SSH yapılandırması kullanılabilir kalır.

### Yerel kaynaklardan derleyin {#build-from-local-sources}

Kayıtlı projenin yerel Git çalışma kopyası seçilen commit'ini sağlar; bu yerel girdileri klonlamak için erişilebilir bir proje barındırma hizmeti gerekmez. Commit'i yalnızca derleme makinesinde mevcut olduğunda yerel bir SDK deposunu açıkça kullanın:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Derleyici yine temiz klonlar oluşturur, dondurulmuş kurulumu ve bildirilen kapıları çalıştırır ve arşiv içeriklerini doğrular. Hazırlanmış bağımlılıklar veya erişilebilir bir kayıt defteri gereklidir; yerel Git seçmek eksik paketleri erişilebilir kılmaz. Tamamen çevrimdışı bir derleme için önce bu bağımlılıkları ve varsa kapı test verilerini (fixture) hazırlayın.

Kaynak yayımlama, derleme zamanında yapılan ayrı bir gözlemdir. Yerel bir depo, uzaktan yayımlanmamış olsa bile geçerli bir derleme girdisi olabilir. Ağ hatası veya erişilemeyen ata geçmişi, bir commit'in yayımlanmadığının kanıtı değil, **doğrulanmamış** durumudur. Yalnızca önbelleğe alınmış uzak izleme dalları yayımlamayı kanıtlamaz. Yığının `release.requireOnRemote` politikası, dağıtım için onaylı uzak yayımlamanın gerekli olup olmadığına karar verir. Belirtilmediğinde veya `false` olduğunda yayımlama bir ön koşul değildir; ancak bir sürüm diğer tüm gereksinimleri yine karşılamalıdır. Açık bir `true` değeri, içe aktarılan üreticiler dahil olmak üzere zorunlu tutulur. Kaynak geçersiz kılmaları kapıları, sağlama toplamı kontrollerini veya bu politikayı atlamaz. Bu durumlar hiçbir zaman bir uygulamanın nerede çalıştığını göstermez. Çevrimdışı kullanım ayrıca seçilen kaynakların, bağımlılıkların ve bildirilen kapıların o ortamda mevcut olmasını gerektirir.

Console'da **Releases → Built with** ve CLI komutu `omnitron release show`, framework kaynağını ve paket sayısını tanımlar. Kaydedilen npm sürümlerini ve bütünlük özetlerini incelemek için CLI'da `--json` kullanın. Uzak bir yığında, bir kayıt defteri sürümü doğrulanmış bir yürütme sahibi (execution owner) ve uyumlu bir Node hedefi gerektirir. Uygulama SDK'sı, üretici tarafından tanımlanan tam paketlenmiş grafik (packed graph) olarak kalır; yürütme sahibinin SDK commit'ini paylaşmak zorunda değildir. Tek başına bir arka uç yükseltmesi, uygulamaların sorumluluğunu daha eski bir yürütme sahibinde bırakabilir.

Sürüm kabulü, kurulumla aynı kayıtlı SSH kimlik bilgilerini, ana bilgisayar doğrulamasını ve özel Netron uç noktasını kullanarak yerel kanıt elde eder. Uyumluluğu herkese açık daemon sürümünden çıkarmaz veya bir uygulamanın denetleyicinin SDK'sını kullanmasını talep etmez. Mevcut uzak yönetilen yürütme sahibi yoklaması Linux systemd kurulumlarını destekler; yerel kurulum, yerleşik yürütme sahibini ve yerel çalıştırılabilir dosyayı yerel ana bilgisayarda doğrular. Değişen bir yürütme sahibi veya denetleyici yetkisi kanıtı geçersiz kılar. Erişilemeyen bir yürütme sahibi, eksik bir hedef veya bağımlı (coupled) bir daemon, herhangi bir geçiş veya uygulama yeniden başlatmasından önce reddedilmeye yol açar. Belirtilen koşulu onarın ve sürüm kontrolünü tekrarlayın; bir derleme damgasını değiştirmek uyumluluk sağlamaz.

Bir derlemeyi yeniden üretmek için `--project-commit` değerini sabitleyin. Bağlı kaynaklar için `--omni-commit` bir revizyon seçer. Kayıt defteri paketleri için ise arşivleri tarafından zaten sabitlenmiş olan tam commit'i kontrol eder.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>`, o yığının ağ geçidi (gateway) ortamı için statik paketi dahil eder. Dağıtım, bir derlemeyi doğrudan bağlayan eski ağ geçitleri dahil olmak üzere çalışan ve durdurulmuş ağ geçitleri tarafından bağlanan derleme dizinlerini korur. Eksik bir `current-<project>-<stack>` bağlantısı başka bir derlemeyi işaret etmez: orijinal bağlama noktası saklama temizliğinden korunmaya devam eder. Daha yeni bir derleme yayımlandığında mevcut tarayıcı sekmeleri içerik özetli (content-hashed) varlıklarına erişimini sürdürür.

`--keep-source`, başarıdan sonra derleme klonlarını saklar. `--skip-gates`, kapıları çalıştırılmadı olarak kaydeder; bu kapıları gerektiren bir yığın için uygun, doğrulanmış bir sürüm üretmez.

Çalışma alanının mevcut kontrollerini sürüm kapıları olarak çalıştırmak için bunların betik adlarını çalışma alanının `package.json` dosyasında bildirin. Örneğin, her iki betik de mevcut olduğunda `"omnitron": {"release": {"gates": ["typecheck", "test"]}}` ayarını yapın. Her biri sırayla `pnpm run` üzerinden çalışır. Başarısız olan veya kesintiye uğrayan bir betik, sonraki her kapıyı `not-run` olarak işaretli bırakır. Çalışma alanı başına tek bir kapı tanımı kullanın. Hem bu listeyi hem de `scripts/gates.mjs` dosyasını sağlayan bir proje doğrulamada başarısız olur.

Dağıtımdan önce kapı sonuçlarını ve yapıt listesini okuyun. Bildirim neyin derlendiğini açıklar; daemon'ın denetim izi ise bir yığının hangi sürümü aldığını açıklar.

## Neyin derlendiğini ve neyin çalıştığını anlama {#understand-what-is-built-and-what-is-running}

Bir proje birden fazla yığına (stack) sahiptir. Sürüm (release), birkaç yığına dağıtılabilen depolanmış bir derlemedir; onu derlemek veya indirmek herhangi bir uygulamayı başlatmaz. Bu gözlemleri ayrı tutun:

| Kanıt | Neyi ortaya koyar |
| --- | --- |
| Sürüm manifesti | Kaynak commit'leri, derleme kapıları (build gates) ve paketlenmiş artifaktlar |
| Mevcut yığın envanteri | Gözlemlenen süreç durumu, uygulama sayıları ve düğüm erişilebilirliği |
| Kaydedilen son dağıtım | O yığın için en son `stack.start` denetim kaydı |
| Kanıtlama (attestation) | Probların hangi yığında ve hangi zamanda ne ölçtüğü |
| Git yayın anlık görüntüsü | Derleme zamanında kaydedilen kaynak-yayın sonucu; yeni derlemeler bildirilen origin'i sorgular |

Console'da projeyi seçin ve **Releases** bölümünü açın. **Deployment state**, yığınlarını, yerleşimini, çalışan/yapılandırılmış uygulama sayılarını ve kaydedilen son dağıtımı listeler. Aynı görünüm sürüm ve yığın ayrıntılarında da yer alır. Yığın ve sürüm bağlantıları bu görünümleri birbirine bağlar. Artifakt listesi, seçili proje filtresi dahilinde denetleyici (controller) üzerindeki depolamayı sayar. Bu, aktif dağıtımların bir sayısı değildir. **High host load**, kontroller tamamlandığında bir derleme ana bilgisayarının beş dakikalık yük ortalamasının CPU çekirdek sayısının üzerine çıktığını kaydeder; kapı (gate) sonuçları ayrı kalır.

Örneğin `dev: stopped, Apps 0/6` ve `test: running, Apps 6/6`, yalnızca uzak yığının çalıştığı iki yapılandırılmış yığını tanımlar. `test` yanında görünen geçmiş bir sürüm, sonraki güncellemelerden sonra o süreçlerin hâlâ o derlemeyi kullandığını kanıtlamaz. Güncel sahipler (owners) doğrulanmış başlatma makbuzları (launch receipts) bildirir: sürüm kimliği, orijinal manifest SHA-256'sı, artifakt SHA-256'sı, başlatma kimliği ve doğrulama zamanı her süreç gözlemiyle birlikte taşınır. Console yalnızca gözlemlenen çalışan her uygulamanın eksiksiz ve tutarlı başlatma kanıtına sahip olması durumunda **Launch release verified** gösterir. Eksik eşler (peers), eski sahipler, çakışan manifestler ve karışık sürümler açıkça belirtilmeye devam eder. Bir makbuz başlatma sırasında kabul edilen artifaktı tanımlar; belleğe zaten yüklenmiş kodu sürekli olarak incelemez. Başlatma kimliğini asla son denetim kaydından, bir dizin adından veya bir derleme önbelleği işaretçisinden çıkarmayın. Erişilemeyen bir düğüm veya başarısız bir envanter isteği durdurulmuş veya boş değil, bilinmeyen olarak kalır. Başlatma makbuzları düğüme, süreç sahibine ve yerel dosya sistemine güvenir; ele geçirilmiş bir ana bilgisayara veya aynı işletim sistemi kullanıcısı ayrıcalıklarına sahip başka bir sürece karşı imzalı uzak kanıtlamalar değildir.

Sahip ayrıca, makbuzunun `launchId` değerinden bağımsız olarak uygulamanın mevcut `generation` değerini de bildirir. Paylaşılan okuyucu, sahip bir generation sağladığında bunların eşleşmesini gerektirir. Bu; iş parçacığı işçilerini (thread workers), süreç havuzlarını ve tek bir ana PID'si olmayan yalnızca işçi uygulamalarını kapsar; `pid: null` böyle bir uygulamanın durduğu anlamına gelmez. Bir alt sürecin değiştirilmesi mevcut makbuzu geçersiz kılar. Kurulu uygulamalar için otomatik değiştirme, yeni süreç başlatmadan önce orijinal yürütülebilir dosya ve yükleyici-ortam doğrulamasını tekrarlar. Üyelik oturduktan sonra sahip kurulu sürümü yeniden kontrol eder ve yalnızca o kontrol boyunca gözlemlenen kesin, canlı gözetmen (supervisor) alt süreçlerini ve havuz işçilerini onaylar. Değiştirilmiş bir dosya, başarısız kabul, eksik işçi veya eşzamanlı durdurma, nedeni açıkça **unreported** olarak tutar. Dolayısıyla normal işçi geri dönüşümü (worker recycling), uygulamanın tamamını yeniden başlatmadan doğrulanmış bir makbuzu yeniden kazanabilir. Kısmen tamamlanmış bir yeniden boyutlandırma gerçek üyeleri onaylayabilir; hazır olma durumu ve istenen işçi sayısı ayrı gözlemler olarak kalır.

Eski veya bozuk biçimli bir generation, pozitif bir PID ile kurtarılamaz. generation bilgisi olmayan eski sahipler PID tabanlı okumalarını korur; ana PID'si olmayan uygulamalar, güncel bir sahip başlatmalarını gözlemleyene kadar **unreported** kalır. Tek başına bir backend güncellemesi bu eksik kanıtı üretemez. Dağıtık yığınlar için her fiziksel kopya (replica) kendi generation bilgisini ve makbuzunu taşır; toplulaştırılmış bir satır asla erişilemeyen bir kopyanın yerini almaz.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Bu salt okunur komut, Console ile aynı modeli kullanır. Çıkış kodu `0`, mevcut gözlemlerin raporu çözümlediği anlamına gelir; `2`, bildirilmemiş mevcut bir sürüm veya erişilemeyen geçmiş/envanter dahil olmak üzere eksik kanıt anlamına gelir; `1`, komut hatası anlamına gelir. JSON; `inventory`, `history` ve yığın başına `runningRelease` alanlarını ayırır. Daha eski `list` ve `show` JSON çıktıları uyumluluk için `deployedOn` alanını korur ve anlamını `deploymentEvidence: "audit-history"` ile tanımlar.

Başlatma kanıtı eksik olduğunda veya bir kurulum değişmiş olabileceğinde, yığının Deployment state satırındaki **Inspect installed files** seçeneğini veya CLI'da `--inspect-installed` bayrağını kullanın. Bu, görüntüleyicilerin (viewers) kullanımına açık, açıkça tetiklenen, salt okunur bir işlemdir; durum yoklaması sırasında asla çalışmaz ve uygulamaları asla yeniden başlatmaz. Düğüm; okumasını sürecin, başlangıç zamanının ve giriş noktasının taze sahip gözlemlerine bağlar, ardından saklanan arşivlerin ve mevcut önyüklemenin (bootstrap) karma değerini (hash) hesaplar. Denetleyici, arşiv SHA-256 değerini **ve bayt sayısını** eşleşen her proje manifestiyle karşılaştırır.

Sonuç, saklanan bir temel sürümü kurulu değişikliklerden ayırır. Değiştirilmiş bir önyükleme veya bildirilen farklı bir framework derlemesi **modified** olarak işaretlenir. Yeniden kullanılan artifaktlar birden fazla sürümle eşleşebilir: tüm adaylar belirsiz (ambiguous) olarak görünür kalır. Eşleşen bir önyükleme yalnızca kısmi bir kurulum kontrolüdür; diğer dosyalar ve belleğe yüklenmiş içerik kanıtlanmamıştır. Disk gözlemleri asla başlatma makbuzu oluşturmaz. Eksik arşivler, desteklenmeyen düğüm backend'leri, erişilemeyen derleme damgaları, katalog hataları ve inceleme sırasındaki değişiklikler, yanlış bir eşleşmeye dönüşmek yerine açıkça gösterilir. JSON, `runningRelease` alanını değiştirmeden ayrı bir `installed` koleksiyonu ekler; değişiklikler, belirsizlik veya tamamlanmamış inceleme de `2` çıkış kodunu döndürür.

İnceleme sınırlıdır: düğüm başına bir tarama, en fazla 32 uygulama tanıtıcısı (handle), kurulum başına sekiz arşiv, arşiv başına 512 MiB ve düğüm başına 2 GiB arşiv girdisi. Arşiv alt süreçlerinin on saniyelik süre sınırı ve sınırlı çıktısı vardır; düğümün disk çalışması 45 saniyelik bir süre sınırına sahiptir. Bir yığın, dört eşzamanlı istekle en fazla 16 düğümü inceler ve süre bütçesi nedeniyle hariç tutulan düğümleri raporlar. Daha büyük kurulumlar veya eksik kaynaklar ayrı bir bütünlük araştırması gerektirir. Görüntüleyiciden hiçbir dosya yolu, ortam değişkeni veya arşiv içeriği kabul edilmez.

Nötr **History: test** etiketi kaydedilmiş bir dağıtım anlamına gelir. **Git: publication recorded**, manifestin olumlu bir kaynak-yayın sonucu kaydettiği anlamına gelir. **Git: unpublished source**, açıkça yerel olan bir kaynak dahil olmak üzere olumsuz bir sonuç kaydettiği anlamına gelir. **Git: unverified**, derleyicinin yayınlamayı doğrulayamadığı anlamına gelir. Bu etiketler; localhost üzerinde çalıştırmayı, artifakt deposu yükleme durumunu veya bir Git sunucusunun mevcut erişilebilirliğini değil, kaynak kanıtını tanımlar.

Yeni derlemeler, bildirilen origin'in mevcut dallarını ve etiketlerini sorgular. Önbelleğe alınmış uzak referanslar tek başına yayınlamayı kanıtlayamaz. Daha eski manifestler, kendi derleyicileri tarafından yapılan daha zayıf uzak-izleme (remote-tracking) gözlemini korur; Console'u yükseltmek bu makbuzları güçlendirmez veya yeniden yazmaz. Yeni gözlemi elde etmek için yeniden derleyin. Mevcut `requireOnRemote` yığın ilkesi, bir yükseltmenin sabitlenmiş sürümleri veya geri almayı (rollback) sessizce geçersiz kılmaması için kaydedilen sonucu değerlendirmeye devam eder.

İçe aktarılan yapılandırmalar çalışma zamanı ad alanlarını (runtime namespace) korur. Dağıtım durumu bu ad alanını kanonik proje/yığın ile birleştirir ve en yeni kaydı seçer. Çakışan kayıtlar veya geçersiz zaman damgaları açık belirsizlik olarak kalır; ek bir proje kaydına gerek yoktur.

Tarayıcı güvenli `@omnitron-dev/omnitron/release-reading` giriş noktası, diğer istemciler için `readReleaseDeploymentState`, `stackDeploymentHistory` ve `readSourcePublication` işlevlerini dışa aktarır. Herhangi bir kaynak sağlama, başlatma, durdurma veya dağıtım yapmadan mevcut yığın ve denetim API'lerini birleştirir.

## Bağımlılık kimliği {#dependency-identity}

Yerel SDK geliştirme için yönetilen pnpm kancasını (hook) kurmak veya yükseltmek üzere `omnitron sdk init` komutunu çalıştırın. Göreli `file:` ve `link:` geçersiz kılmaları (overrides), geliştirme profilinde geçişli bağımlılıklar dahil olmak üzere tüketici çalışma alanından çözümlenir. Yayınlanmış paketler için `omnitron sdk registry` veya commit edilmiş arşivler için `omnitron sdk vendored` kullanın.

Yerel paket (bundle), çalışma alanı paketlerini ve yerel `file:` arşiv geçersiz kılmalarını taşır. pnpm'den etkin geçersiz kılmaları ister, her arşivin paket adını doğrular ve sürümünü ile SHA-256 değerini `BUNDLE.json` dosyasına kaydeder. Hedef, aynı baytları kurar. Eksik bir arşiv veya kaynak çalışma alanının dışındaki bir arşiv, sessizce yayınlanmış paketi seçmek yerine derlemeyi başarısız kılar. Paket tamamlanmadan önce kopya yeniden doğrulanır; paketleme sırasında bir arşivi değiştirmek derlemeyi başarısız kılar. Arşiv içerikleri, çözümleme yapılandırması ve kilit dosyaları (lockfiles) da aynı sürüm değiştirmeleri dahil olmak üzere uygulama derleme önbelleğine katılır.

Doğrudan bağımlılıklar ve isteğe bağlı bağımlılıklar, geçişli tüketicilerle aynı geçersiz kılmayı kullanır. Kayıt defteri (registry) sürüm geçersiz kılmaları da korunur. Platforma özgü ikili dosyalar hedefte kurulur; bir macOS `node_modules` ağacı asla Linux'a kopyalanmaz. Bir bağımlılığı npm'e yayınladıktan sonra sürümünü ve kilit dosyasını güncelleyin, yerel arşiv geçersiz kılmasını kaldırın ve dağıtımdan önce temiz bir kurulum doğrulayın.

### Kayıt defterinden bir bağımlılığı doğrulama {#promoting-a-dependency-from-npm}

Koordineli bir Xec veya Kysera sürümü için her tam sürümü yayıncının kaydettiği SHA-512 değeriyle karşılaştırın. Kabul edilen bir yükleme, bir dağıtım etiketi ve indirilebilir bir tarball farklı zamanlarda görünür hale gelebilir. Bir kurulumla aynı dizini (index) kullanmak için temiz bir önbellekten paket adı ve tam sürümle indirme yapın. npm yüklemeyi kabul ettikten sonra bu okuma `ETARGET` döndürürse orijinal makbuzu saklayın ve kayıt defteri dizini güncellendikçe okumayı yeniden deneyin.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

İndirilen baytların SHA-512 değerini hem kayıt defteri bütünlüğüyle hem de hazırlık makbuzuyla karşılaştırın. Tüm toplu iş eşleştiğinde manifestleri ve kilit dosyasını birlikte güncelleyin. Herhangi bir minimum-sürüm-yaşı (minimum-release-age) istisnasını tam ve doğrulanmış bir paket sürümüyle sınırlı tutun. Aynı Node yürütülebilir dosyası, pnpm sürümü ve hedefiyle iki ayrı temiz checkout'tan iki derleme çalıştırın. Çalışma zamanını, uygulama arşivlerini ve statik varlıkları karşılaştırın, ardından ortaya çıkan arşivlerin hedef çalışma zamanına kabulünü test edin. Canlı sürüm kayıtları orijinal özet (digest) değerlerine başvurmaya devam eder.

### Uzak aktarımı izleme {#following-a-remote-transfer}

Proje çalışma alanında **Deployments** bölümünü açın veya `omnitron --json stack progress <project> [stack]` komutunu çalıştırın. Her uzak yığın başlatması, düğümleri genelinde kaynak sağlama ve teslimat için bir işlem kimliği atar. Bu kimliği, zaman damgasını veya seçilen sürümü kopyalamak için **Transfer details** bölümünü genişletin. Bir ana bilgisayarı ve bir uygulama adını paylaşan iki yığının ayrı gözlemleri vardır. Her yığın, düğüm ve uygulama için en son rapor denetleyici belleğinde tutulur. Daha eski bir denetleyici çalışma alanı kimliği olmadan raporlar sağlayabilir. Console bunları açık bir denetimin arkasında tutar. Kaydedilen başlatmalar için **Audit** bölümünü ve bir sürecin hangi artifaktı yüklediğine dair kanıt için **Releases** bölümünü kullanın.

## Bağlı kaynak checkout'larını doğrulama {#validate-linked-source-checkouts}

Geliştirme uygulamaları kardeş bir Omnitron checkout'unu paylaşabilir. Sürüm derleyicisi bu göreli düzeni sabitlenmiş commit'lerin temiz klonlarıyla yeniden üretir. Uygulama araçları, yalnızca Node'a özel `@omnitron-dev/omnitron/source-layout` giriş noktası aracılığıyla aynı doğrulamayı kullanabilir:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planlayıcı birden fazla harici kaynak kökünü, çalışma alanı dışı hedefleri ve yalıtılmış derleme dizininin dışına çıkan düzenleri reddeder. Araçlar ayrıca kurulu bağlantıların ve paket manifestlerinin var olduğunu da kontrol etmelidir. Yayınlanmış bağımlılıklar kardeş-checkout düzenine ihtiyaç duymaz. Bu doğrulamayı izin verilen bir bağlantı sayısıyla değiştirmeyin: bir framework modülü eklemek, bir düzenin yeniden üretilebilir olup olmadığını değiştirmez.

## Dağıtılan sistemi doğrulayın {#verify-the-deployed-system}

Bir doğrulama kaydı (attestation), probların adlandırılmış bir yığın üzerinde bir sürüm hakkında neleri ölçtüğünü kaydeder.
Derlemenin başarılı olması tek başına dağıtılan uygulamanın çalıştığını kanıtlamaz.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node`, sürümün kendi problarını yığının düğümüne hazırlar ve bunları
dağıtım kirası (deployment lease) altında çalıştırır. Prob uygulamasını proje sağlar.
Daemon, sonuçları ve prob kaynaklarının kökenini kaydeder.

Bunun yerine önceden toplanmış bir sonucu göndermek için:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Tek bir giriş modu kullanın: `--on-node` veya `--from`. Daemon, doğrulama kaydı
güncelliğini dağıtım geçmişine göre denetler. Kaydedilen bir prob hatası başarısızlık
olarak kalır; sonucu saklamak onu geçen bir kapıya (gate) dönüştürmez.

## Sürümü makineler arasında taşıyın {#move-a-release-between-machines}

Daemon yapılandırmasında `releaseStore` ayarını yapılandırın ve kimlik bilgisini
kasada (vault) saklayın. Aktarım komutları yapıt deposunu kullanır:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Bir pull işlemi, alınan sürümü yerel olarak kullanılabilir hale getirmeden önce denetler.
`--root <dir>` yerel sürüm kök dizinini değiştirir. `push --repair`, bir deponun
hasarlı olduğu tespit edildiğinde nesneleri yeniden yazar; açık bir onarım işlemidir.

### Derleme düğümünde özel S3 {#private-s3-on-a-build-node}

Tek bir S3 kovası (bucket) farklı makinelerdeki derleyicilere (builder) hizmet verebilir. Derleyiciler doğrudan erişebiliyorsa HTTPS uç noktasını kullanın. Loopback arayüzüne bağlı bir MinIO hizmeti için, depolama ana bilgisayarındaki derleyiciyi yerel uç noktasıyla yapılandırın. Diğer derleyicilerde, daemon yapılandırmasına aynı kovaya giden bir SSH rotası ekleyin. Omnitron, her aktarım için özel bir yönlendirme soketi açmak üzere Xec kullanır. CLI, derleme işleri ve Console aynı yapılandırmayı kullanır.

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

SSH hizmet hesabının yalnızca bildirilen sayısal loopback adresine ve portuna yerel yönlendirme yapması gerekir. Anahtarını yalnızca bu hedefle kısıtlayın. Kabuk oturumlarını, aracı yönlendirmeyi (agent forwarding), PTY'leri ve uzak yönlendirmeyi devre dışı bırakın. Şifrelenmiş bir özel anahtar, `ssh.passphrase` içinde bir kasa (vault) girdisi belirtebilir. Rotayı etkinleştirmeden önce, düğüm kaydı veya başka bir güvenilir kanal üzerinden SSH sunucu parmak izini doğrulayın. S3 anahtarı erişimi bağımsız olarak kontrol eder. Bir yazıcıyı kendi projesinin nesneleriyle sınırlandırın ve okuyuculara yalnızca doğrulanmış sürümleri çekmek için gereken erişimi verin.

Yapılandırılan hedefi görmek için `omnitron release preflight` komutunu çalıştırın veya **Releases → Build a release** ekranını açın. Bu inceleme yapılandırmayı okur. Denetlenmiş bir sürümü yayınlayarak, başka bir ana bilgisayarda çekerek ve indeks SHA-256 değerini karşılaştırarak gerçek teslimatı doğrulayın. Kapalı bir SSH rotası aktarımı iptal eder. İşlemi tekrarlamak S3 indeksini denetler. Rota yapılandırılmadığı sürece farklı makinelerdeki loopback uç noktaları ayrı hizmetlere işaret eder. İsteğe bağlı SSH yapılandırmasını devreye almadan veya paylaşılan bir kovaya format 2 indeksleri yazmadan önce katılan tüm istemcileri yükseltin.

Paylaşılan bir depo için, her projenin öneki (prefix) adına bağımsız yazıcı kimlik bilgileri ve tüketicilerine salt okunur kimlik bilgileri verin. Yazıcılara proje nesneleri üzerinde koşullu PUT ve GET yetkisi tanıyın. Yönetici kimliğini depolama ana bilgisayarında tutun. Çalışan bir profil atamadan önce sentetik bir sürümle erişimi doğrulayın. Bir okuyucu yazamamalı, bir derleyici başka bir projenin önekine yazamamalı ve bilinen bir indeks için anonim GET isteği başarısız olmalıdır. Katılan her ana bilgisayardaki bir pull işleminden sonra ve kesintiye uğramış bir aktarımın ardından gerçek indeks özetini (digest) ve arşiv baytlarını karşılaştırın.

Yalnızca yönlendirme yapan bir OpenSSH hesabı `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` ve `MaxSessions 0` ayarlarını kullanabilir. Bu hesap için Unix soket ve ters yönlendirmeyi, aracı yönlendirmeyi, X11 ve PTY tahsisini devre dışı bırakın. Düğüm başına ayrı bir anahtar düzenleyin ve yetkilendirilmiş açık anahtarları hesap tarafından okunabilir yapın. Etkin `sshd -T -C` ilkesini doğrulayın ve izin verilen ile reddedilen bir hedefi test edin. SSH kimlik bilgilerini ve S3 kimlik bilgilerini kendi düğüm kasalarında saklayın.

S3 sunucusunun koşullu yazma uyumluluğunun yanı sıra güvenlik desteğini de kontrol edin. Eylül 2025 tarihli arşivlenmiş MinIO Community imajı, satıcı bildiriminde belgelenen koşullar altında sahte imzasız son ek (unsigned-trailer) yazma işlemlerini kabul etmektedir. İzole edilmiş bir kova ve özel ağ, istek imzasını doğrulamaz. [MinIO güvenlik bildirimi](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Kurtarılabilir yapıtları saklayın {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

`--yes` olmadan budama (prune), neleri kaldıracağını raporlar. Uygulanan budama,
en son dağıtım kayıtlarında adı geçen sürümleri korur. Bu geçmiş kullanılamıyorsa
veya kaydedilen bir sürümün kimliği yoksa, normal uygulanan budama işlemi reddedilir. Bu
koruma mevcut süreç kimliğini doğrulamaz; kurtarma yapıtlarını açıkça saklayın
ve silme işleminden önce bant dışı (out-of-band) dağıtımları inceleyin.

Bir yapıtı saklamak kurtarmanın yalnızca bir parçasıdır. Önceki bir uygulama
mevcut şemayla hâlâ uyumlu olmalıdır. Bkz.
[Üretime hazırlık](../deployment/production-readiness.md).

## Proje aracı entegrasyonu {#project-tool-integration}

Uygulamaya özgü problar ve hesap araçları uygulama deposuna aittir.
Omnitron düğüm aktarımını, dağıtım koordinasyonunu ve
konteyner adreslerini sağlar.

Konteyner ortamı `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` ve `<PROJECT>_GATEWAY_CONTAINER` değişkenlerini kullanır. Ad alanı,
kayıtlı proje adının büyük harfe çevrilip noktalama işaretlerinin alt çizgiyle
değiştirilmesinden elde edilir. Değerler yığının gerçek konteyner önekini kullanır. Bu nedenle
`sample` adlı bir proje, konteynerleri özel bir önek kullansa bile
`SAMPLE_PG_CONTAINER` değişkenini alır.

Bu sözleşme, özel bir uygulamanın kimliğini çerçevenin bir parçası haline getirmeden
entegrasyon test ortamı olarak kalmasını sağlar.

Operatör tarafındaki TypeScript araçları `@omnitron-dev/omnitron/operations` paketinden
`createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` ve
`StackInfrastructureManager` bileşenlerini içe aktarabilir.
Bu bir sunucu/CLI giriş noktasıdır: tarayıcı paketlerinin dışında tutun ve
daemon'ın aktarım kimlik bilgilerini kasasında saklamasına izin verin. Normal CLI ve Console
ardışık düzenleri (pipeline), dağıtımları çalıştırmak ve izlemek için arayüz olmaya devam eder.

### Dağıtım makbuzunu doğrulayın {#deployment-target}

Bir Pipeline, bir derlemeyi hazırladıktan sonra başarıyla tamamlanabilir. Hedeflenen
uygulamayı da etkinleştirip etkinleştirmediğini anlamak için kayıtlı hedefi ve
yürütme makbuzunu ayrı ayrı kontrol edin. `@omnitron-dev/omnitron/deployment-target`
içindeki yardımcılar üç soruyu yanıtlar.

| Soru | Denetim |
| --- | --- |
| Bu hedeflenen rota mı? | `registeredDeploymentTarget`, yeniden deneme veya bağımlılık olmaksızın tek bir koşulsuz Xec adımından `OMNITRON_DEPLOYMENT_TARGET` değerini okur. Hedef; projeyi, yığını, düğüm kimliğini, operatör commit'ini, revizyonu ve yapıt özetini (digest) bağlar. Düğüm adımla eşleşmelidir. |
| Bu incelenen istek miydi? | `matchesDeploymentRequest` çalıştırma ve Pipeline kimliklerini, beklenen tanım revizyonunu, hedefi ve isteğe bağlı inceleme özetini karşılaştırır. Parametreli bir çalıştırma nitelik kazanamaz. |
| Etkinleştirme bildirdi mi? | `deploymentConfirmed`, çalıştırma ve tek Xec adımı için başarı, sıfır çıkış kodu ve yalnızca `status: "confirmed"` ile eşleşen `deployment` alanını içeren son bir JSON satırı gerektirir. |

Kapsamlı keşfin ilk iki sonucunda `checkedDeploymentCatalog` kullanın.
Kapsamı yok sayan eski denetleyicilerden gelen ilgisiz satırları reddeder.
Kayıtlı bir rota yetki vermez. Mevcut süreç durumu için
[çalışan sürüm](#understand-what-is-built-and-what-is-running) bölümünü izleyin.

## Komut referansı {#command-reference}

| Komut | Amaç |
| --- | --- |
| `omnitron release build <project>` | Sabitlenmiş proje ve çalışma zamanı commit'lerini derle |
| `omnitron release list` | Denetleyici yapıtlarını ve kaydedilmiş dağıtım geçmişini listele |
| `omnitron release status <project>` | Yığın yerleşimini, süreç durumunu ve ayrı dağıtım geçmişini gözlemle |
| `omnitron release show <id>` | Commit'leri, kapıları ve yapıtları incele |
| `omnitron release attest <id>` | Bir yığın için prob sonuçlarını kaydet |
| `omnitron release push <id>` | Yapılandırılmış yapıt deposuna yükle |
| `omnitron release pull <id>` | Depolanan bir sürümü çek ve doğrula |
| `omnitron release prune` | Saklama politikasını önizle veya uygula |

Tam seçenek kümesi için bir komutta `--help` kullanın.

## Çalışan sürümü bozmadan hazırlık yapma {#prepare-without-damaging-the-running-release}

Uzak uygulama kurulumu, paket sürümü ve yapıt özeti (artifact digest) ile tanımlanan ayrı bir dizin kullanır. Bir paket sürümünü yeniden kurmak, o anda çalışan dizini temizlemez. Başarısız bir aktarım, arşiv doğrulaması veya hedef kontrolü mevcut uygulama dosyalarını olduğu yerde bırakır. Denetlenen (checked) sürümler varışta hiçbir zaman paket kurulumu yapmaz. Açıkça belirtilen eski geliştirme paketi (bundle) yolu ayrı kurulum ve motor kontrollerine sahiptir; reddedilen bir denetlenen sürüm için geri dönüş (fallback) yolu değildir.

Kurulum makbuzu (receipt), değiştirilmemiş uygulama SDK'sını ve yükünü (payload), üretici ve tüketici kimliklerini, tam yürütme hedefini ve fiziksel sahip (owner) bağlamasını kaydeder. SDK baytları eşleşse bile başka bir sahibin makbuzunun yeniden kullanılması reddedilir. Hazırlık aşaması bir uygulama modülünü değerlendirmez. Kurulmuş bir girdi, önyükleme içebakışı (bootstrap introspection) veya betik yürütme öncesinde makbuz kontrolünden geçmelidir; eksik veya değiştirilmiş bir makbuz onu sessizce bir geliştirme uygulamasına dönüştüremez.

Her düğüm için, yeni önyükleme tanımları yayımlanmadan önce seçilen tüm yapıtların başarıyla kurulması ve göç (migration) işlemlerini tamamlaması gerekir. Hazırlıklardan biri başarısız olursa, o düğümdeki hiçbir aday etkinleştirilmez. Daha önce başarıyla tamamlanan göçler zaten işlenmiş (commit) olabilir: bu, uygulama veritabanları genelinde tek bir işlem (transaction) değildir. Geriye dönük uyumlu şema değişiklikleri ve doğrulanmış veritabanı yedekleri kullanın.

Yayımlama işlemi, seçili dağıtım dışındaki uygulamaların tanımlarını korur, kancalarını muhafaza ederek açık konak yükseltme (host-upgrade) sözleşmesinin sürüm yollarını günceller ve özel önyükleme dosyalarını atomik dosya değiştirme yoluyla yazar. Düğüm üzerindeki özel bir kayıt anlık görüntüsü (registration snapshot), bir yayımlama/kayıt hatası sonrasında önceki yapılandırmanın geri yüklenmesini destekler. Çok dosyalı bir yayımlama kesintiye uğrayabilir; konak yükseltme ön kontrolü (preflight) tutarsız yapılandırmayı reddeder. Yapılandırmanın geri yüklenmesi tek başına çalışan süreçlerin geri alındığını kanıtlamaz; uygulama sağlığını ve dağıtım sonucunu inceleyin.

### Çalışan checkout'un ilerisinden derleme {#published-source}

Temiz bir kayıtlı checkout'un A revizyonunda kalması gerekirken yayımlanmış dalının B revizyonuna hazır olduğunu varsayalım. Tek bir `xec update stack-auto` işlemi için, ayrı bir özel politikada `builder` altına bir `publishedSource` nesnesi ekleyin. Bu nesne tam olarak üç alan alır.

| Alan | Gerekli kanıt |
| --- | --- |
| `localCommit` | A'nın tam SHA değeri. Checkout edilmiş dal, yerel dal referansı ve HEAD birbiriyle uyuşmalıdır. |
| `commit` | A'dan türeyen farklı bir commit olan B'nin tam SHA değeri. Hem yerel uzak takip referansı (remote-tracking ref) hem de uzak depo tarafından duyurulan dal B'yi göstermelidir. |
| `remoteSha256` | Onaylanmış fetch URL'sinin sonunda yeni satır karakteri olmadan küçük harfli SHA-256 özeti. Uzak deponun bir fetch URL'sine ve onunla birebir aynı bir push URL'sine sahip olması gerekir. |

Dağıtıcı (issuer), kayıtlı checkout'u ve bağımlılıklarını yerinde bırakarak doğrulanan takip referansından temiz bir anlık görüntü (snapshot) derler. Gönderim (dispatch) öncesinde her iki revizyondan birinde veya uzak depoda yapılan bir değişiklik güncellemeyi engeller. İnceleme, hazırlık, etkinleştirme ve kaybolan bir yanıt sonrası mutabakat (reconciliation) için aynı politikayı kullanmaya devam edin. Sonradan yapılan bir dal değişikliği, gönderilmiş bir işlemin çalışıp çalışmadığını size söyleyemez. Başka bir karar vermeden önce makbuzunu inceleyin.

Bu mod `--watch` bayrağını kapsamaz. Yerel dalı takip etmek için `publishedSource` alanını belirtmeyin. Bir arka uç devri (handoff) için tüm [geçmiş bağlama makbuzlarını](./backend-handoff.md#historical-mounts) ayrıca doğrulayın.

### Eski site trafik sunarken bir ağ geçidini hazırlama {#prepare-gateway}

Doğrudan bir ağ geçidi (direct gateway) için, **ilk** Files teslimatı sırasında hazırlık aşamalaması (staging) isteyin. İncelenmiş bir uygulama politikasına sahip derlenmiş bir denetleyici (controller) checkout'undan başlayarak, geçiş yapmadan önce sonucu incelemek üzere hazırlık aşamasında durun.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Hazırlık aşaması, özgün site canlı kalırken aday ağacı doğrular. Mevcut bir hazırlık, özgün girdilerini korur. Etkinleştirme sırasında `preserve` geçişi, çalışan altyapıyı ve incelenmiş kaynak ile hedef ağaçlarını kontrol eder. Bir geri dönüş (return) işlemi seçilen nesli (generation) de kontrol eder.

Sürüm mevcut bir OpenResty modülünü değiştiriyorsa, her iki eşin (peer) de `--stage-gateway-lua` bayrağını desteklemesi gerekir. İlk hazırlıkta bunu `--stage-direct-gateway` ile birlikte ekleyin. Bağlanmış (mounted) ağaçta yalnızca `0644` kipine sahip tek bir normal `lua/<name>.lua` dosyası değişebilir. Dizin, aynı ağ geçidi kapsayıcısında (container) salt okunur olarak bağlı kalmalıdır.

Tutulan durdurma (retained stop) sırasında alıcı, bağlı baytları doğrular, yapılandırmayı test eder ve doğrulamadan sonra tek bir yeniden yüklemeye (reload) izin verir. Aynı ana süreç (master) altında kararlı yedek çalışan (worker) süreçler gözlemlemelidir. Bir yanıt eksikse veya çalışan süreçlerde sapma varsa, her iki derlemeyi, durdurma kaydını ve alıcı günlüğünü (journal) saklayın. Başka bir işlem yapmadan önce işlemin mutabakatını sağlayın. Yeniden yüklemeyi tekrarlamayın.

Doğrudan ağ geçidi yüklemesi yayımlanmadan önce reddedilirse, alıcı CLI `GATEWAY_UPLOAD_REFUSED` koduyla çıkar ve canlı seçiciyi (selector) veya çalışan uygulamaları değiştirmeden alıcı günlüğünü korur. Hem denetleyici hem de alıcı CLI, yalnızca statik içerikli tek bir yeniden denemeyi inceleyebilir:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

İnceleme ve yeniden deneme sırasında `--stage-direct-gateway` ve `--stage-gateway-lua` bayraklarını vermeyin; Xec özgün aşamalama girdilerini hazırlık günlüğünden kurtarır. İnceleme; özgün isteği, alıcıdaki her iki kurulu uygulama ağacını, canlı seçiciyi ve ret kanıtını doğrular (protokol 1, arşiv boyutu ve SHA-256 ile eşleşen dokunulmamış tek reddedilen yüklemeyi kontrol eder; protokol 2 ise tipli ret mührünü doğrular). Yeniden deneme; uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik ağacı aşamalar.

Korunan kapsayıcılara sahip yerel bir çalışma ağacı (working-tree) yığını için, tek bir yerel `lua/*.lua` değişikliğini Git commit'leri ve canlı bağlı dosyalarla karşılaştırarak incelemek ve tasdik etmek üzere [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) komutuna bakın.

`omnitron fleet publish-assets` değişmez (immutable) genel varlıkları ayrı olarak muhafaza eder. Bir düğüm kimliği veya `--local` seçin ve sahip ile sabitlenmiş kaynak envanterlerini içeren `--request` parametresini sağlayın. Makbuz, eklenen ve yeniden kullanılan dosyaları raporlar. Bu, bir geçiş boyunca eski karma (hash) özetli yığınların tarayıcılar için erişilebilir kalmasını sağlayabilir.

Dağıtım protokolü, kayıtlı servis hesabı olarak çalıştırılan ve yayımlama öncesinde özel `0600` arşiv tanımlayıcıları (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB sınırı) ile tanımlayıcı-kimlik kontrolleri kullanan gizli alıcı komutlarından yararlanır: `omnitron fleet verify-published` her iki kurulu uygulama ağacını ve sahip kanıtını doğrular, `omnitron fleet probe-static` servis hesabını ve özel kilit dizinini kontrol eder, `omnitron fleet receive-static` arşivi stdin üzerinden aktarır ve doğrular, `omnitron fleet review-static` ret kanıtını salt okunur olarak inceler, `omnitron fleet select-static` doğrudan seçiciyi kontrol eder veya değiştirir ve `omnitron fleet gateway-operation` onaylanmış bir yayımlamayı yürütür. Bu yardımcı komutları manuel olarak çağırmak yerine incelenmiş dağıtım iş akışını çalıştırın. Bkz. [konak yükseltme kılavuzu](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md).

### Bir sonraki daemon başlatmasını doğrulama {#verify-daemon-startup}

Kontrollü bir daemon yükseltmesinden önce Omnitron, hizmet veren envanteri yeni bir daemon'ın diskten yükleyeceği yapılandırmayla karşılaştırır. Eksik uygulamalar veya güncel olmayan sürüm yolları, daemon durdurulmadan önce ön kontrolü (preflight) başarısız kılar. Çatallanmış (forked) bir daemon'ın gerçek Node çalıştırılabilir dosyası yakalanır ve konağın genel Node bağlantısını değiştirmeden kontrollü yeniden başlatma için yeniden kullanılır. Systemd yükseltmeleri, yakalanan birimin çalışma zamanı bağlamasını korur. Geri yükleme sonrasında uygulamaya özgü sağlık kontrolleri başarılı olmalıdır.

Çalışma zamanı bulunmayan yeni düğümler varsayılan olarak Node 22.23.4 kullanır. Mevcut çalışma zamanları bir dağıtım tarafından genel olarak değiştirilmez. Başka yazılımlar çalıştıran bir konağı yükseltirken uygulama motoru uyumluluğunu kontrol edin ve kapsamı açıkça belirlenmiş bir çalışma zamanı veya denetleyici (supervisor) yapılandırması kullanın.
