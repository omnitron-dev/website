---
id: "tr/omnitron/releases"
slug: "/tr/docs/omnitron/releases"
title: "Sürümler ve doğrulama"
description: "Sabitlenmiş proje ve çalışma zamanı commit'lerinden derleyin, yapıtları doğrulayın, bir yığın üzerinde onaylayın ve bir kurtarma yolu saklayın."
locale: "tr"
canonicalId: "omnitron/releases"
canonicalSha256: "c3fba497bf794aaa"
---

# Sürümler ve doğrulama {#releases-and-verification}

`omnitron release`, bir yapıtı derlemeyi onu dağıtmaktan ayırır. Bir sürüm,
uygulamalarını derlemek için kullanılan **proje commit'ini** ve **Omnitron
commit'ini** kaydeder. Derleme temiz klonlarda çalışır ve kapılarını, yapıtlarını
ve manifestini saklar.

## Yerel SDK geliştirme ve kayıt defteri dağıtımları {#local-sdk-development-and-registry-deployments}

Çalışma alanınız için [kayıt defterini yapılandırın](../getting-started/package-registry.md#project). Derleme çalıştırıcısına ayrı bir okuyucu verin. Bir sürüm oluşturmadan önce sabitlenmiş sürümlerin erişilebilir olduğunu doğrulayın.

pnpm kataloğunuzdaki tam platform sürümlerini ve ortaya çıkan kayıt defteri kilit
dosyasını commit'leyin. Yerel bir framework checkout'u ile `omnitron sdk init`,
tüketici deposu için küçük bir pnpm kancası (hook) hazırlar. Bu kancayı ve
güncellenmiş kilit dosyasını commit'leyin. Kurulu bağımlılıklarını değiştirmeden
önce çalışma ağacındaki uygulamaları durdurun. Tüketici çalışma alanından:

```sh
omnitron sdk dev /work/framework --stack dev
```

Bu komut seçili paketleri derler ve bunların çalışma alanı içe aktarıcıları
(workspace importers) genelindeki fiziksel çözümlemesini doğrular.
`.omnitron/dev-sdk` altındaki özel bir profil, normal kurulumlara, test
komutlarına ve IDE'lere yerel geçersiz kılmaları (overrides) ve pnpm kilidini
sağlar. Platformu düzenlerken komutu çalışır durumda tutun. Kaynak değişikliklerini
izler, başarılı derlemeleri bekler ve ardından belirtilen yerel yığında izleme
politikası etkinleştirilmiş olan etkilenen çevrimiçi uygulamaları yeniler. Bir
Vite ön ucu, seçili paketlerin derlenmiş modüllerini normal HMR yolu üzerinden
sunabilir. Uygulama yeniden yüklemesini kendiniz yönetmek için `--stack`
seçeneğini çıkarın. Profili ayrı olarak kurmak için `--no-watch` kullanın.
`omnitron sdk dev --stack dev` ile devam edin. Kaydedilen seçim kalıcıdır,
ancak izleyici bir ön plan işlemidir: bu komut sonlandığında durur.

Seçimi değiştirmek öncelikle mevcut bağımlılık kurulumunu ve derleme çıktılarını
`OMNITRON_DEV_CACHE` içinde saklar. Bu kurtarma kopyası, uygulama veritabanı
yedeklerinden ayrıdır: `sdk recover` komutunun yeniden derleme veya başka bir
bağımlılık çözümlemesi yapmadan önceki SDK baytlarını birebir geri yüklemesini
sağlar. Önbelleği, bildirilen saklanan bayt miktarı için yeterli alana sahip bir
geliştirme birimine yerleştirin. Seçim zaten etkinken yapılan açık bir tek
seferlik yeniden derleme veya incelenmiş başlatma da bir kurtarma kopyası saklar.
Bir Turbo önbellek isabeti yine de çıktı dizinindeki dosyaların yerini alabilir.

Omnitron 0.4.13'ten itibaren her SDK ilerleme satırı sonraki aşamayı adlandırır
ve tamamlanan aşamanın süresini toplam geçen süreyle birlikte verir. Envanter
seçili dosyaları ölçer. Saklama bunları kopyalar ve kopyaları kontrol eder.
Doğrulama orijinal dosyaları yeniden kontrol eder ve kurtarma kanıtını kaydeder.
Bildirilen MiB sayısı bağımlılıkları ve üretilen çıktıları kapsar.

Dosya okumaları, girdi kontrolleri ve bağımsız kopyalamalar sınırlı eşzamanlılıkla
çalışır. Kanıt; içeriği, kipleri ve sembolik bağlantıları deterministik sırada
kaydeder. Kopyalama başarısız olursa, özel hazırlık (staging) dizini
kaldırılmadan önce tüm aktif yazıcılar işini bitirir. Kurtarma; dışarıdan
yapılan düzenlemeleri veya sahipliği tespit edilemeyen kesintiye uğramış bir
yazma işlemini reddeder. Kurtarma öncesinde kaynak tüketicilerini durdurun; bir
zaman aşımı, eski bir yazıcının durduğunun kanıtı değildir.

Kasıtlı olarak durdurulmuş bir çalışma ağacı yığını için, önce son durdurmanın
altyapıyı koruduğunu onaylayın. Bu durdurulmuş durum üzerinde yeni bir başlatma
incelemesi alın, ardından özetini (digest) SDK izleyicisine verin:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

İzleyici SDK'yı derler ve söz konusu durdurma için tek bir başlatma ister. İlk
onaylanan uygulama nesilleri (generations) SDK makbuzlarını (receipts) oluşturur.
Yanıt kaybolursa, yeniden denemeden önce bildirilen durumu inceleyin. Kendi
HMR'sini yöneten uygulamalar (`watch: false`) ayrı olarak bildirilir. Tek bir
incelenmiş başlatma için `--no-watch` ekleyin.

`omnitron --json sdk status`, etkin kaynağı ve doğrulanmış içe aktarma sayısını
bildirir. Mevcut makbuzları sahibin güncel nesillerine göre kontrol etmek için
`--stack dev` ekleyin.
Geliştirme SDK'sını kullanan uygulamaları durdurduktan sonra, proje kilit
dosyasındaki dağıtımla eşleşen komutu seçin.

| Proje dağıtımı | Geliştirmeden dönüş | Doğrulama |
| --- | --- | --- |
| npm paketleri | `omnitron sdk registry` | Kurulu sürümler ve SHA-512, dondurulmuş kayıt defteri kilit dosyasıyla eşleşir. |
| Commit'lenmiş SDK arşivleri | `omnitron sdk vendored` | Arşiv Git blob'ları, kilit dosyası özetleri, kurulu paket dosyaları ve geçişli (transitive) framework bağımlılıkları eşleşir. |

Sürüm derlemelerinde bu girdiyi zorunlu kılmak için kök paket manifestindeki `omnitron.release.frameworkInput` değerini `"registry"` veya `"vendored"` olarak ayarlayın. Vendored bir sürüm için `--omni-commit` ile tam framework revizyonunu ve yeniden üretim için kaynak deposunu sağlayın. Derleyici, projeyi kurmadan önce arşivleri kontrol eder. Dağıtım geçişi kesintiye uğradıysa `omnitron sdk recover` kullanın.

## Bir yapıtı yeniden derleme {#rebuilding-an-artifact}

Hedefli bir derleme, daemon ile aynı yığın adlarını çözümler. Temiz checkout'taki
kayıtlı dizinden `omnitron.stacks.json` dosyasını okur, ardından ad çakışmalarında
önceliğe sahip olacak şekilde ekosistem dosyasındaki bildirimleri uygular. Yapıt
seçimi, veritabanı geçiş (migration) programları ve ağ geçidi statik dosyaları
bu çözümlenmiş eşlemeyi kullanır. Geçersiz bir yığın dosyası derlemeyi durdurur.

Ekosistem yapılandırmasını içeren dizini kaydedin. Derleyici, seçili commit'teki
tüm depoyu klonlar ve bu yapılandırmayı kayıtlı yolundan okur. Buradan başlayarak
depo köküne doğru en yakın commit'lenmiş `pnpm-lock.yaml` dosyasını bulur. Bu
kilit dosyasının dizini bağımlılık kurulumunun, çalışma alanı derlemelerinin ve
kapıların sahibidir. İç içe geçmiş bir yapılandırma monorepo kilit dosyasını
paylaşabilir. Manifest, göreli yolunu `project.directory` içinde kaydeder.

Her önyükleme (bootstrap) uygulamasının çalışma zamanı bağımlılığı olarak
`@omnitron-dev/titan` bildirin. Paketleme sırasında derleyici, bunun genel giriş
noktasını kurulu uygulama grafiği içinde çözümler. Yalnızca bir üst çalışma
alanı tarafından sağlanan Titan bağımlılığı, bir arşiv yazılmadan önce bu
kontrolde başarısız olur.

Depoya işlenmiş kilit dosyaları ve sabitlenmiş paket yöneticileriyle temiz proje
ve framework commit'lerinden derleyin. Temiz bir framework paketindeki derleme
zaman damgası commit zamanıdır; sürüm kaydı ise derlemenin gerçekte ne zaman
çalıştığını kaydeder. Git meta verisi olmayan bir kaynak dışa aktarımı, derleme
damgası için tam Unix saniyesi cinsinden `SOURCE_DATE_EPOCH` sağlayabilir. CI,
bağımsız olarak derlenip paketlenmiş iki arşivin SHA-256 değerlerini karşılaştırır
ve dosya içeriğini veya çalıştırma iznini değiştirmenin özeti değiştirdiğini
doğrular.

Eşit arşiv özetleri teslim edilen baytları tanımlar. Tek başlarına çalışan bir
işlemi tanımlamazlar veya macOS için derlenmiş yerel bağımlılıkların Linux
üzerinde çalışacağını kanıtlamazlar. Bir yığını kontrol ederken başlatma
makbuzunu ve hedefin çalışma zamanını kullanın.

### Derleme depolamasını seçme {#choose-build-storage}

Yerel derleyici, sürüm kataloğu, yapıt incelemesi ve budama (pruning) aynı
`OMNITRON_RELEASES_DIR` değişkenini kullanır. Bu olmadan sürümler
`$OMNITRON_HOME/releases` (varsayılan: `~/.omnitron/releases`) altında tutulur.
Kaynak checkout'larını, kurulu derleme bağımlılıklarını, günlükleri ve yapıtları
ayrılmış bir diske koymak için bu değişkeni hem denetleyicinin hem de CLI'ın
ortamında ayarlayın.

Önce bağlanmış (mounted) bir derleme diskinde dizinleri oluşturun. Örneğin:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Sürüm dizini mutlak bir yol olmalı ve zaten mevcut olmalıdır. Erişilemeyen bir
disk işlemi başarısız kılar; Omnitron yedek bir bağlama yolu oluşturmaz veya
sistem diskine geri dönmez. Geçici derleme çıktıları, işletim sisteminin geçici
kökü (macOS/Linux'ta `TMPDIR`, Windows'ta `TEMP`/`TMP`) altında benzersiz bir
özel dizin kullanır. Her alt işlem bu özel dizini alır; normal tamamlanma, hata
ve iptal durumları bu dizini kaldırır. Derleme işleminin aniden sonlandırılması
geride geçici çalışma verileri bırakabilir. Testler Unix soketleri
oluşturduğunda geçici kök yolunu kısa tutun. `--keep-source` kaynak
checkout'larını korur, ancak geçici dosyaları korumaz.

Depolama seçimi ana makineye aittir. Derleme bazlı ortam geçersiz kılmaları bu
yolları değiştiremez. Dizini değiştirmek mevcut bir kataloğu taşımaz: yapıtlarını
ve kayıtlarını koruyun ve her türlü taşımayı aktif derlemeler ve dağıtımlarla
koordine edin. Çalışan bir denetleyici aynı ayarı normal, incelenmiş
etkinleştirme yoluyla almalıdır.

### Ayrı bir çalışma kopyasını nitelendirme {#qualify-a-separate-working-copy}

Her checkout'ta proje tarafından sabitlenen Node hedefini ve pnpm sürümünü
kullanarak bağımlılıkları kurun. `verifyDepsBeforeRun: error` ayarını koruyun.
Başka bir checkout'ın tüm `node_modules` dizinine yapılan bir sembolik bağlantı,
o checkout'ın çalışma alanı durumunu ve bağlantılarını da yeniden kullanır;
yalnızca eşleşen kilit dosyaları onu bu checkout'ın kurulumu haline getirmez.
Bunun yerine paket yöneticisinin [içerik adreslenebilir deposunu](https://pnpm.io/symlinked-node-modules-structure)
paylaşın. Temiz bir checkout üzerinde projenin bildirilen kontrollerini normal
şekilde çalıştırın:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Depo zaten gerekli tüm paketleri içeriyorsa kurulum için `--offline` kullanın.
Eksik bir paket, başarısız olmuş bir ön koşuldur. Kilit dosyasını, arşiv
bütünlük kontrollerini ve izin verilen derleme betiklerini bozulmadan koruyun.
Altta yatan bir test ikili dosyasını doğrudan çalıştırmak bir hatayı teşhis
etmeye yardımcı olabilir, ancak normal paket yöneticisi giriş noktasının
geçtiğini kanıtlamaz. Yerel bağımlılıklar seçili Node, işletim sistemi ve mimari
ile eşleşmelidir.

Çalışma kopyası kontrolleri o çalıştırma sırasında mevcut olan dosyaları kapsar.
Bir sürüm için amaçlanan kaynağı commit'leyin ve mevcut derleyiciyi kullanın.
Temiz klonlar oluşturur, dondurulmuş kilit dosyasından kurulum yapar ve
bildirilen kapılar ile yapıtları kaydeder. Vendored framework arşivleri için tam
kaynak revizyonlarını ve bunu içeren yerel bir depoyu sağlayın; derleyici
bunların baytlarını yeniden üretir ve doğrular. Yeniden üretim, Turbo önbellek
okumaları devre dışı bırakılmış olarak framework'ün bildirdiği `pnpm run build`
komutunu (tüm yardımcı üretim/bildirim adımları dahil) yürütür. Kısmi bir görev
listesini onun yerine koymaz. Uygulama kurulumu veya kapılar çalışmadan önce
sonuç, commit'lenmiş her arşivin SHA-512 değeriyle eşleşmelidir.
Yerel bir Git deposu desteklenen bir kaynaktır ve push gerektirmez.

Mevcut SDK paket derlemeleri derleyiciyi çalışma alanı kilit dosyasından
çözümler. Geçmiş bir SDK için o revizyonun gerektirdiği derleme araçlarını
yalıtılmış derleyicinin `PATH` değişkeninde tutun. Derleme betikleri `npx`
çağırıyorsa, sabitlenmiş Node.js dağıtımıyla birlikte gelen npm CLI'ı dahil
edin. Tam sürümü nitelendirmeden önce paketin bildirilen derlemesini aynı
imajda, aynı `PATH` ve ağ politikasıyla çalıştırın. Tam derlemenin makbuzu,
ortaya çıkan yapıtları tanımlar.

Yalıtılmış bir denetleyici dizini, nitelendirme kayıtlarını ve çıktılarını çalışan
bir denetleyicinin kayıt defterinin dışında tutar. Deneme için yeni bir dizin
oluşturun, daemon'ını durdurulmuş halde bırakın ve her iki komut için de aynı
dizini kullanın:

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
üzerinden bildirin; asla her ikisini birden kullanmayın. İkisi de yoksa manifest
`not-run` kaydeder; bir yapıt testlerin geçtiğinin kanıtı değildir.
`OMNITRON_HOME` denetleyici durumunu yalıtır; test veritabanlarını, uygulama
portlarını veya harici hizmetleri yalıtmaz. Bunları projenin kontrolleri için
ayrıca yapılandırın.

### Paket yöneticisi çözümleme semantiğini koruma {#keep-package-manager-resolution-semantics}

Denetlenmiş bir sürüm, dondurulmuş kilit dosyasından (lockfile) kurulan üretim bağımlılık grafiğini korur. Derleme yeniden kullanımı, etkin pnpm geçersiz kılma (override) kurallarını, sıralamasını ve yerel geçersiz kılma arşivi içeriklerini özetler (hash). Bu nedenle sürümle nitelenmiş dosyalar, takma adlar (alias), ebeveyne özgü seçiciler ve bağımlılık kaldırma işlemleri başka bir paket yöneticisinin kurallarına dönüştürülmeden aynı derleme kimliğine dahil olur. Aynı yoldaki arşiv baytlarının değişmesi yeniden kullanımı geçersiz kılar; başka bir geçici yoldaki özdeş bir checkout ise geçersiz kılmaz. Yerel geçersiz kılma arşivleri seçili çalışma alanı içinde kalmalı ve doğrulanmış baytlarını korumalıdır.

npm ile kurulabilir bir kaynak paketi (source bundle) farklı bir çıktıdır. Desteklediği geçersiz kılma biçimleri daha dardır. Özellikle pnpm'deki `parent>child` doğrudan bir alt öğeyi hedeflerken, npm'deki iç içe geçersiz kılma daha derin alt öğeleri de etkiler. Omnitron, etkisini genişletmek yerine desteklenmeyen bir dönüştürmeyi reddeder. Sürümle nitelenmiş yerel arşivler de denetlenmiş sürüm yolunu gerektirir:

```bash
omnitron release build <project>
```

Bu işlem, seçili hedef için doğrulanmış kurulu grafiği paketler. Kaynak, kilit dosyası, arşiv veya çalışma zamanı kabul denetimlerini esnetmez. Yerel [pnpm geçersiz kılma semantiğine](https://pnpm.io/settings/dependency-resolution#overrides) ve [npm paket geçersiz kılma semantiğine](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) bakın.

### Depo kimliğini kimlik bilgilerinden ayrı tutma {#keep-repository-identity-separate-from-credentials}

Depo adresleri CLI, Console ve dışa aktarılan bildirimlerde (manifest) genel derleme kökeni (provenance) bilgisinin parçası haline gelir. Kimlik doğrulama için bir Git kimlik bilgisi yardımcısı veya SSH aracısı (agent) kullanın. Sürüm derlemeleri, klonlama veya adresleri kaydetme öncesinde HTTP kullanıcı bilgisi, parola, sorgu parametresi veya parça (fragment) içeren uzak URL'leri reddeder. Olağan SSH kullanıcı adları ve yerel depo yolları desteklenmeye devam eder.

Mevcut güvensiz veya hatalı biçimlendirilmiş bir bildirim, güvenli bir ret nedeni ile birlikte **geçersiz bildirim** olarak raporlanır; tamamlanmamış bir derleme olarak gösterilmez. Katalog, gömülü üretici bildirimleri de dahil olmak üzere bu bildirimin ham üst verilerini gizler. Kabul süreci, sabitlenmiş baytlarını değiştirmeden aynı kimlikleri denetler. Doğrulanmış özgün bir bildirimi geri yükleyin veya kimlik bilgisi içermeyen bir uzak depo ile yeni bir sürüm oluşturun; seçili bir bildirimi düzenlemek özetini (digest) geçersiz kılar.

### Bağımsız proje işlemleri {#independent-project-operations}

Bir proje ekibi, CLI üzerinden veya Console'daki **Sürümler → Derle** bölümünden bir denetleyici derlemesi gönderebilir. Her ikisi de aynı Netron servisine gönderim yapar. Döndürülen iş kimliği (job ID), işi istemciler genelinde tanımlar. İstemcinin kapatılması, işi denetleyici gözetiminde çalışır durumda bırakır.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Kurulu araçları, derleme yuvalarını (build slots) ve yayınlama desteğini incelemek için `omnitron --json release preflight` komutunu çalıştırın. Console derleme penceresi aynı yetenekleri okur ve tek bir özel derleyiciye sahip eski denetleyicilere uyum sağlar. Farklı projeler eşzamanlı olarak derlenebilir. Yinelenen bir gönderim, mevcut iş kimliği ile reddedilir. İşi takip etmek veya iptal etmek için bu kimliği kullanın. Denetleyici varsayılan olarak en fazla iki derleme veya tek CPU'lu bir derleyicide bir derleme başlatır. CPU, bellek, disk ve test servisi kapasitesiyle eşleşmesi için örnek yapılandırmasında `releaseBuildConcurrency` değerini ayarlayın. Diğer projeler gönderim sırasına göre bekler. Kuyruktaki bir işi iptal etmek, kurulumdan veya yürütmeden önce işi kaldırır. Çalışan her işin kendi kaynak dizini, günlükleri (log), süreç grupları ve iptal sinyali vardır.

Kuyruktaki ve çalışan işler projenin **Sürümler** görünümünde yer alır. Genel çalışma alanı tüm projelerdeki etkin işleri gösterir. Operatörler bir işi iptal edebilir. İzleyiciler ilerlemesini inceleyebilir. Ortam değişkeni geçersiz kılmaları yönetici erişimi gerektirir. İş geçmişi ortam değişkeni adlarını saklar, ancak değerlerini hariç tutar. Denetleyici yeniden başlatıldıktan sonra nihai bildirim sonucu kurtarır. Tamamlanmamış bir iş kesintiye uğramış olarak tanımlanır ve incelemeye açıktır. Yeniden denemek için yeni bir gönderim başlatın.

#### Nitelikli bir sürümü dağıtma {#deploy-a-qualified-release}

Node çalıştırılabilir dosyası, ABI ve libc dahil olmak üzere yürütme hedefiyle eşleşen bir makinede derleme yapın. Ön plan `release build` giriş noktası, çalışan bir denetleyici olmadan yalıtılmış CI derleyicilerini destekler. Yapılandırılmış, paylaşılan S3 uyumlu bir sürüm deposu, nitelikli sürümleri bir derleyici ile denetleyici arasında taşır. Dizin (index), tüm baytlar ulaştıktan sonra yayınlanır. Mevcut yazıcılar her yükü (payload) SHA-256 ile adresler ve koşullu bir S3 PUT kullanarak format 2 dizini işler. Aynı kimlik altında farklı derlemelere sahip eşzamanlı yayıncılar, kazanan yükün üzerine yazamaz. Aynı derlemenin eşzamanlı ölçümleri mevcut dizinle birleştirilir. Okuyucular, sürümü kurmadan önce her yükü ve bildirimi doğrular.

Format 2 yazımlarını etkinleştirmeden önce paylaşılan bir depodan yayın yapan veya veri çeken denetleyicileri yükseltin. Mevcut okuyucular format 1'i de kabul eder. Değiştirilmemiş eski bir dizin format 1'de kalır. İçeriğinin güncellenmesi veya bir onarım (repair) başlatılması, doğrulanmış bir format 2 anlık görüntüsü yayınlar. Halihazırda kurulu uygulamalar yerel seçimlerini kullanır. S3 uç noktasının koşullu PUT işlemlerini ve güçlü ETag'leri desteklemesi gerekir.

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

Denetleyici yapılandırılmış bir hedef bildirdiğinde, **Sürümler → Sürüm derle** altında **Doğrulanmış derlemeyi paylaşılan depoda yayınla** seçeneği sunulur. Her iki istemci de aynı işi gönderir. Yayınlama, tüm kapılar (gate) geçtikten ve istenen yapıtlar (artifact) derlendikten sonra başlar. Nihai alındı (receipt) dizin SHA-256 değerini içerir. Bir denetleyici yanıtı kaybederse işi inceleyin ve tamamlanan derlemeyi uzlaştırmak için `release push <id>` komutunu kullanın. Yalıtılmış bir derleyici yine de ön plan derlemesi çalıştırabilir ve denetlenmiş dizinini yapılandırılmış bir makineden `release push` ile yayınlayabilir.

**Sürümler → Dağıt** ve yığının (stack) sürüm iletişim penceresi bir katalog seçimini veya tam bir sürüm kimliğini kabul eder. İlk denetim salt okunurdur. **Al ve doğrula**, eksik bir sürümü denetleyici kataloğuna aktarır ve hedef kabulünü tekrarlar. Hazırlık aşaması ayrıca yerel bir yığın için kurulu arşivleri hazırlar. Aynı eksik sürümü isteyen farklı yığınlardaki operatörler indirmeyi paylaşır. Tamamlanmamış bir yerel dizin inceleme için bozulmadan kalır. Açık bir `stack start --release` komutu yapılandırılmış deponun kendisinden veri çekebilir. Otomatik devam ettirme ise kurulu seçimi kullanır.

Başlatma sırasında etkileşimli CLI ve Console; seçili proje, yığın ve sürüm için değişen düğüm (node) ve uygulama gözlemlerini gösterir. Yürütme devam ederken iletişim penceresi yığını açabilir. Tamamlanmış bir aktarım veya erişilemeyen bir ilerleme akışı başlatma işlemini sonlandırmaz. Dağıtım sonrasında başlatma alındılarını ve uygulama hazırlık durumunu inceleyin. Geri alma (rollback), aynı kabul ve başlatma işlemleri aracılığıyla önceki doğrulanmış sürümü kullanır. Bir geçiş (migration) kalıcı verileri değiştirdiğinde veritabanı uyumluluğunu denetleyin ve yığına özgü bir kurtarma noktası saklayın.

Derleme yuvaları ve dağıtım kiraları (deployment lease) farklı kaynakları korur. Ayrık düğümlerde projeler bağımsız olarak dağıtılır. Değişmez (immutable) dağıtımlar, paylaşılan bir düğümde tanımlanmış bir yazıcı için beş dakikaya kadar bekler. Yığın bildiriminde `settings.deploymentLeaseWaitSeconds` değerini 0 ile 1800 arasında ayarlayın. Sıfır değeri çakışmayı anında bildirir. `stack progress` ve Console dağıtım görünümü, meşgul düğümü ve onu tutan yığını gösterir. Bekleme sırasında edinilen diğer düğümler serbest bırakılır. Çakışma sonrası ilk değişiklikten önce yeni bir kabul denetimi yapılır. Çözümlenmemiş bir uzak komut inceleme gerektirir. Değişmez bir dağıtım için kiralarını edinebilmek adına tüm hedef düğümlerin erişilebilir olması gerekir.

Kontrol düzlemi tasarımı, paylaşılan ana bilgisayarlar için sahiplik sınırlarını ve hata senaryolarını açıklar. [Çoklu proje dağıtım denetimi ve tasarımı](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Geçiş kökenini inceleme {#inspect-migration-provenance}

Bir uygulama yapıtı, sahip olduğu Git paketini `artifacts[].packageSource` içinde kaydeder. `migrations` eşlemi izlenen geçiş dosyalarını tanımlar; `migrationPrograms` ise dosya adlarında `migrations` geçmeyen kayıtlar (registry) dahil olmak üzere açıkça bildirilen giriş modüllerini tanımlar.

Bildirilen her giriş; kaynak yolunu, Git blob'unu ve SHA-256 değerini, ayrıca gerçek paketlenmiş kapanımdan (closure) gelen derlenmiş yolu ve SHA-256 değerini kaydeder. Derleyici, dağıtımla aynı veritabanı sahipliğini ve yığın geçersiz kılmalarını kullanır. `--for <stack>` ile o yığının bildirimlerini kaydeder. Seçili bir yığın olmadan yapılandırılmış yığınları birleştirir ve çakışan bağlamaları reddeder. Uygulama veya geçiş kodunu çalıştırmadan fiziksel dosyaları ve işlenmiş (committed) kaynak baytlarını doğrular.

Program kökeni, bir veritabanında hangi geçişlerin çalıştığını kanıtlamaz ve içe aktarılan her kaynak dosyanın envanterini çıkarmaz. Bir geçiş eklendiğinde bir kayıt değişebilir; bunun parmak izi değişmez geçiş dosyası eşleminden ayrıdır. Uygulanan geçiş gövdelerini veritabanı geçmişiyle karşılaştırmaktan paylaşılan Kysera çalıştırıcısı sorumlu olmaya devam eder. İçe aktarılan uygulamalar üreticinin kayıtlarını korur. Eski bir yapıttaki eksik kayıtlar **bilinmiyor** anlamına gelir ve boş bir geçiş dosyası eşlemi geçiş programlarının yokluğunu kanıtlamaz.

### Bir arşivi çalıştırmadan inceleme {#inspect-an-archive-without-running-it}

Araçların derlenmiş modülleri, yerel ikili dosyaları veya statik varlıkları çevrimdışı olarak incelemesi gerektiğinde genel `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın:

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

`trustedManifestSha256` değerini, incelenen depodan bağımsız olarak gözden geçirilmiş sürüm seçiminden edinin. Sonuç; tüketici yapıtını, özgün üreticisini ve hedefini, doğrulanmış kapanımı (closure) ve istenen her dosyanın boyutunu ve SHA-256 değerini içerir. Varsayılan depo `releasesRoot` ile geçersiz kılınabilir.

İnceleme; sürüm yükleme, sınırlı çıkarma ve tam kapanım doğrulamasını yeniden kullanır. İnceleme makinesinden farklı bir hedefi kabul eder ve hiçbir zaman uygulama kodunu içe aktarmaz, bir sahip (owner) başlatmaz veya bir kurulum kaydetmez. İstenen dosyalar fiziksel olağan üyeler (regular members) olmalıdır. Özetleme (hashing) akış halinde yapılır; `includeContents`, dosya başına en fazla 4 MiB ve istek başına en fazla 16 MiB içeriğe izin verir. Başlatma girişine ek olarak en fazla 64 dosya istenebilir. Özel geçici kopyalar hem başarı hem de başarısızlık durumunda kaldırılır. Mevcut tam ağaç doğrulayıcısının kaynak sınırları hâlâ geçerlidir.

Bu işlem güvenilen bildirime karşı bütünlüğü kanıtlar; dağıtım iznini, geçilmiş sürüm kapılarını, uygulama davranışını veya geçiş güvenliğini kanıtlamaz. Kayıtlı bir derlenmiş başlatma, kapanım veya hedef içermeyen eski bir arşiv reddedilir. Paylaşılan yükleyici seçili sürümdeki tüm arşivleri doğrular; dolayısıyla eksik veya bozuk bir kardeş yapıt da incelemenin reddedilmesine yol açar.

### Yürütme hedefini eşleştirme {#match-the-execution-target}

Doğrulanmış bir uygulama arşivi; derlenmiş kodunu, üretim bağımlılıklarını,
kurulu isteğe bağlı paketleri ve çözümlenmiş eş (peer) bağımlılıkları içerir. Arşivi
hedef işletim sistemi, mimari, Node ikili dosyası ve libc ile oluşturun. `omnitron release show <release>`
ve **Releases → Built with** hedefi görüntüler. Daha eski manifestler *Target not
recorded* gösterir. JSON çıktısı ayrıca Node çalıştırılabilir dosyasının özetini (digest) de içerir.

Uygulama kendi eksiksiz SDK'sına ve bootstrap bağdaştırıcısına sahiptir. Yerel ve
uzak kurulum aynı arşivlenmiş bağımlılık grafiğini korur: paket baytları, eş
bağımlılıklar, isteğe bağlı bağımlılıklar ve modül kimlikleri derleme tarafından kabul
edilenlerle aynı kalır. Bağımsız olarak güncellenen bir sahip (owner), süreç denetimini
ve birebir aynı Node çalıştırılabilir dosyasını sağlar; uygulamanın Titan veya Omnitron
paketlerinin yerini almaz. Uygulama SDK commit'i ve sahip commit'i ayrı kimliklerdir ve farklı olabilir.

Her iki yol da aynı sınırlı arşiv çıkarma ve kapanış (closure) doğrulamasını kullanır.
Yürütmeden önce arşiv özetini ve boyutunu, derlenmiş başlatma giriş noktasını,
özel paket grafiğini, tüm yükü (payload), hedefi ve izin verilen Node seçeneklerini doğrularlar.
Doğrulanmış teslimat, bağımlılıkları kurmadan veya grafiği yeniden bağlamadan çevrimdışı çalışır.
Bir uyuşmazlık durumunda işlem nedenini belirterek reddedilir; kurulu bir arşivi değiştirmek
yerine gerekli hedef için yeniden derleyin veya bildirilen girdiyi onarın.

Uzak kabul (remote admission) ve doğrulanmış teslimat aynı kimliği doğrulanmış
yerel sahip yoklamasını (native owner probe) kullanır. Bu yoklama; kayıtlı denetleyiciyi
(supervisor), çalışan süreci, mühürlü çalışma zamanını ve özel Netron yerleşik yürütme
protokolü 1'i doğrular. Yoklama, hedefi denetleyiciden (controller) ve SSH oturum açma
kabuğundan bağımsız olarak sahibin gerçek Node çalıştırılabilir dosyasıyla ölçer.
Kabul aşaması platform, mimari, Node sürümü, yerel ABI, çalıştırılabilir dosya
SHA-256'sı ve libc değerlerini her yapıtın (artifact) üreticisiyle karşılaştırır.
Eşleşen bir framework commit'i bu kanıtın yerini tutamaz; farklı framework commit'leri geçerlidir.

Alıcı backend, çıkarıcıyı onaylı çalışma zamanından sağlar; sahip ise yürütme bağlamasını
(execution binding) sağlar. Teslimat, kayıt ve başlatma öncesinde sahip kimliği (Owner ID),
PID ve denetleyici dönemi (controller epoch) kontrol edilir. Bilinmeyen bir protokol, bağımlı
bir daemon veya değişen bir izin işlemi reddeder. Bu kontroller mevcut rol ve alıcı yalıtımı
(recipient-fencing) gereksinimlerini korur; düğümler arası bir işlem (transaction) değildir.
Daha eski bir sahip, daha yeni başlatma makbuzu (launch-receipt) yeteneklerini talep etmeden
uygulamasının kendi uyumlu SDK'sını çalıştırabilir.

İsteğe bağlı `NODE_OPTIONS=--max-old-space-size=<MiB>` ayarı arşivde kaydedilen değerle
eşleşmelidir. Ek modül yolları, yükleyiciler (loaders) ve ön yüklemeler (preloads)
onaylanamaz. Başlatmadan sonra sahip, uygulama giriş noktasını, çalışma zamanını ve kurulu
dosya ağacını doğrular. Başlatma makbuzu, CLI ve Console'un teslimat geçmişini bir sürecin
fiilen çalıştırdığı sürümden ayırt etmesini sağlar.

### Kaybolan bir yanıt sonrasında uzak başlatmayı yorumlama {#remote-start-evidence}

Kesintiye uğrayan bir bağlantı iki ayrı soru bırakır: Alıcı düğüm uygulamayı başlattı mı? Denetleyici hangi sürümün çalıştığını doğrulayabiliyor mu? Başlatmayı tekrarlamadan önce alıcının başlatma makbuzunu, çevrimiçi uygulama sayısını ve uygulama sağlığını kontrol edin.

**0.4.16 sürümünde mevcuttur.** Denetleyici, bir SSH yanıtı kaybolduktan sonra alıcının kapsamlı tanılamasını (scoped diagnostic) okuyabilir. Bekleyen bir sonucu, zaman aşımını, kopan daemon bağlantısını ve değişen yapılandırmayı birbirinden ayırır. Kısmi bir başlatma, çevrimiçi uygulamaların sayısını içerebilir. Ham CLI çıktısı alıcı düğümde kalır. [Uygulama](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b126370b38d207a3a7e07)

Aynı kaynak revizyonunda, tamamlanmamış tek kontroller ilk Docker sağlık yoklamaları olduğunda sağlama (provisioning) iki dakikaya kadar bekleyebilir. Uygulama kurulumundan önce aynı konteyner kimliklerini ve eksiksiz sağlama sonucunu kontrol eder. [Sağlama değişikliği](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### Yerel bir yığını sabitleme {#pin-a-local-stack}

Yerel bir yığın (stack), uygulama kodunu geliştirici çalışma kopyasından (checkout) ayrı tutabilir.
Seçilen sürüm, gelecekteki başlatmalar için kullanılacak arşivi ve manifesti belirler.
Kayıtlı projenin yapılandırması çalışma dizinlerini, ortamı, veri konumlarını ve altyapıyı
sağlamaya devam eder. Hiç sürüm seçmemiş bir yığın, çalışma ağacından başlatılmaya devam eder.

Kabul aşaması, yapılandırmanın kaynak girdilerini sürüm commit'i ile karşılaştırır.
Göreli içe aktarmalar (relative imports) aynı depo içindeki herhangi bir kardeş yapılandırmaya
veya paylaşılan dosyaya ulaşabilir; bu dosyalar ve gönderilen yapılandırma dizinleri kontrole
dahil edilir. Kullanılan bir sembolik bağlantı ve çözümlenmiş hedefi birlikte değerlendirilir:
yalnızca bağlantıyı değiştirmek, mevcut baytları birebir aynı olan başka bir yapılandırmayı
sessizce seçemez. Dizin yollarındaki bağlantılar dahil olmak üzere kullanılan her bağlantı
izleniyor olmalıdır; çözümlenmiş hedefi aynı depo içinde kalmalı ve yoksayılan (ignored) bir
kaynak girdisi olmamalıdır. Aynı kurallar gönderilen yapılandırma dosyalarının kullandığı
bağlantılar için de geçerlidir. İzlenmeyen veya depo dışına taşan bağlantılar, yoksayılan
hedefler, depo dışından içe aktarılan kodlar ve kendi doğrulanmış bağlaması olmayan bir Git
alt modülü içindeki kaynaklar kabulü reddeder.

Bir girdi envanteri hatası hazırlığı durdurur; kontrol edilen dosya kümesini sessizce daraltmaz.
Yapılandırma tarafından açıkça okunan makineye özgü gizli anahtarlar (secrets) gibi sıradan
yoksayılan çalışma zamanı dosyaları, baytları sürüm commit'ine göre doğrulanmayan çalışma zamanı
girdileri olarak kalır. Bu istisna, yoksayılan içe aktarılmış kodu veya kullanılan bir sembolik
bağlantının yoksayılan hedefini kabul edilebilir kılmaz. Bir kaynak makbuzu, güvenilir yapılandırma
kodunun okuyabileceği her harici dosyayı veya hizmeti onaylamaz.

1. Proje sürümünü yerel yürütme hedefi için derleyin. Her uygulamanın paketlenmiş bir
   giriş noktasına ve eksiksiz bir üretim bağımlılığı grafiğine ihtiyacı vardır. Bootstrap
   uygulamaları kendi uyumlu Titan ve Omnitron bağdaştırıcılarını çözümlemelidir. Varsayılan
   olarak paketlenmiş bootstrap `dist/bootstrap.js` dosyasıdır. Paketi içinde farklı bir
   derlenmiş JavaScript dosyası seçmek için uygulamanın `releaseEntry` değerini ayarlayın.
2. `omnitron --json stack prepare-release <project> <stack> <release>` komutunu çalıştırın.
   Hazırlık işlemi arşivleri doğrular ve bunları özel bir dizine aşamalar (stage).
   Yığın trafik sunarken çalışabilir. Başarılı bir hazırlık işlemi
   `prepared: true`, `ok: false`, `state: "requires-stop"` bildirebilir. Dosyalar
   hazırdır, ancak etkin uygulamalar hâlâ önceki kodu kullanmaktadır.
   Bağımsız bir sahibe sahip yerel bir yığın için `declarations: "refresh-required"`,
   denetleyicinin korumayı (preservation) inceleyebilmeden önce bu adaydan
   bildirimlere (declarations) ihtiyaç duyduğu anlamına gelir. Bir yönetici, mevcut
   dağıtım hizmet verirken `omnitron topology refresh <project> <stack> --release <release>`
   komutunu çalıştırır. Uygulama bazlı yakalama hatalarını inceleyin.
   Kabul durumunu tekrar kontrol edin ve durdurmayı planlamadan önce gerçek
   kaynakları gözden geçirmek için `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` komutunu çalıştırın. Durdurma gerektiren
   bir yerleşim (placement) bu durumu bildirmeye devam eder.
3. `omnitron --json stack status <project> <stack>` çıktısından mevcut seçimi
   kaydedin ve bir uygulama bakım penceresi üzerinde mutabık kalın. Veritabanlarını
   ve diğer yığın konteynerlerini çalışır durumda tutmak için
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` çıktısını
   inceleyin, ardından aynı modu `--review <digest>` ile yürütün. Bu işlem uygulamaları
   durdurur, otomatik devam ettirmeyi devre dışı bırakır ve altyapı sahipliği ile
   seçilen sürümü korur. İlerlemeden önce her durdurma makbuzunu doğrulayın.
   `--keep-infrastructure` bayrağını yalnızca incelenen plan konteyner kaldırmayı
   içeriyorsa çıkarın. Kurtarma için önceki sürümü veya çalışma ağacını hazır tutun.
4. `omnitron stack start <project> <stack> --release <release>` komutunu çalıştırın.
   Uygulama hazırlığını ve kaynağa özgü sağlık kontrollerini doğrulayın. Denetleyici
   kurtarması da dahil olmak üzere sonraki yalın bir başlatma aynı manifesti seçer.
   Proje yeniden yüklemeleri fiziksel sürüm girişini korur.

Denetleyici, seçilen kimliği (ID) ve manifest SHA-256 özetini SQLite'ta saklar. Sahip,
tanımları değişirken uygulamaları yalıtılmış (fenced) durumda tutar. Geçiş sırasında sahip
bir onay (acknowledgement) kaybederse, işlemi tamamlamak için açık bir başlatma komutu
vermeden önce yığını inceleyin. Değiştirilmiş veya eksik sürüm içerikleri başlatmayı engeller.

Denetleyici çökme kurtarmasını test etmeden önce yeni nesil için
`execution.recovery.status` değerinin `ready` olduğunu kontrol edin. Bir uygulamayı
durdurmak veya başlatmak önceki sertifikayı geçersiz kılar. Bir sonraki sertifikadan önce
meydana gelen bir çökme, yerleşik sahibin uygulamalarına hizmet vermeye devam etmesine ve
denetleyicinin (supervisor) mutabakat (reconciliation) beklemesine neden olur. Bkz. [Backend çökmesi
sonrası kurtarma](./backend-handoff.md#recovery-after-a-backend-crash).

Geri almak (roll back) için etkilenen uygulamaların durduğunu doğrulayın ve aynı başlatma
komutunu önceki sürüm kimliğiyle çalıştırın. Orijinal kaynak çalışma ağacıysa
`omnitron stack start <project> <stack> --working-tree` komutunu kullanın.
Bu seçim sonraki yeniden başlatmaları etkiler. Kesinti sırasında gerçekleşen veritabanı
geçişleri (migrations), harici yazmalar ve gelen olaylar kendi uyumluluk ve kurtarma
planını gerektirir. Kod geri alma işlemi bu verileri geri yüklemez.

Yerel bir sabitleme (pin), macOS veya Linux üzerinde bağlı bir bağımsız yürütme sahibini
ve derleme sırasında kaydedilen Node çalıştırılabilir dosya özetini gerektirir. Başka bir
denetleyiciye ait bir tahsis (allocation), sürümünü o denetleyiciden alır. Değiştirilebilir
bir çalışma ağacı statik dizini sunan yerel bir ağ geçidi (gateway) bu sürüm seçimini
kullanamaz. Arşiv dışındaki bir betiğe veya sembolik bağlantıya dayanan bir uygulama,
sabitlenebilmeden önce o bağımlılığı paketlemelidir.

### Yerel bir yığının uygulamalarını değiştirme {#changing-a-local-stacks-applications}

Yerel bir yığına uygulama eklendiğinde veya yığından uygulama kaldırıldığında da aynı sürüm hazırlığı, gözden geçirilmiş durdurma ve açık başlatma adımlarını izleyin. Sabitlenmemiş bir geliştirme yığını, kayıtlı yapılandırmasıyla aynı sahip sözleşmesini kullanır. Sahip, `stoppedStackReconciliation@1` desteğini bildirmelidir. CLI üzerindeki `stack prepare-release` komutu ve Console'daki sürüm kabul ekranı, korunan hangi kayıtların kullanımdan kaldırılacağını gösterir. Daha eski bir sahip, seçili sürüm değişmeden önce gereken sahip yükseltmesini raporlar.

1. Önceki yapılandırma, sürüm ve veri kurtarma planını saklayın. İçe aktarılan tüm uygulamalar için eksiksiz üretici arşivleri de dahil olmak üzere yeni yapılandırmayı ve sürümü hazırlayın. Paylaşılan bir worker'ın yalnızca betik karması (hash), içe aktardığı SDK'yı sabitlemez.
2. **Eski yığının tamamının** durdurulmasını gözden geçirin ve tamamlayın. Yığının korunan envanteri, hedef yapılandırmadan halihazırda çıkarılmış uygulamaları da içerir. Veritabanlarının ve diğer kapsayıcıların çalışmaya devam etmesi gerekiyorsa `--keep-infrastructure` bayrağını kullanın.
3. Yeni sürümü açıkça başlatın. Sahip; durdurulan nesilleri birebir doğrular, geçerliliğini yitirmiş kaynak izleyicilerini elden çıkarır, korunan tanımları günceller ve hedef grafın dışında kalan kayıtları kullanımdan kaldırır. Ardından normal bağımlılık sıralı başlatmayı kabul eder. Günlükler, yapıtlar ve altyapı korunur.
4. Her uygulamanın gözlemlenen sürümünü ve sağlık durumunu doğrulayın. Bir denetleyici kesintisinden sonra gerçek sahip durumunu inceleyin ve seçili başlatmayı açıkça yeniden deneyin. Soğuk kurtarma aynı SQLite seçimini okur. Önyükleme ve otomatik devam ettirme işlemleri korunan uygulamaları kendi başına asla kaldırmaz.

Geri alma için mevcut yığını durdurun, önceki yapılandırmayı geri yükleyin ve önceki sürümünü açıkça seçin. Daha önce kullanımdan kaldırılan kayıtlar o özgün mühürlü yapıtlardan yeniden oluşturulur. Bayat bir plan, doğrulanmamış süreç çıkışı, tamamlanmamış bir işlem veya başarısız bir kalıcı yazma işlemi geçişi engeller; başarılı bir kaldırma olarak değerlendirilmez.

Böylece ayrı bir geliştirme yığını HMR sağlarken paylaşılan servisler yığını mühürlü üretici grafını koruyabilir. Mevcut karma bir yığını bölmek yine de o eski yığına ait tüm uygulamaların gözden geçirilmiş tek bir durdurma işlemini gerektirir. Bu durum uygulama bazında kalıcı genel bir durdurma veya kaynak seçimi sunmaz ve etkilediği paylaşılan servisleri gözden geçirmeden tüm yığını kapsayan bir geçişi güvenli hale getirmez.

### Geliştirme modu ve seçili bir sürüm {#development-mode-and-a-selected-release}

Yerel bir yığın kayıtlı çalışma ağacını ya da seçili bir sürümü çalıştırabilir. Yerel bir ana bilgisayar, `cwd` olarak kullanılan bir proje çalışma kopyası ve `watch: true` ayarı, çalışan kodun o çalışma kopyasından geldiği anlamına gelmez. Her uygulamanın gözlemlenen sürüm kimliğini ve giriş noktasını inceleyin. Paketlenmiş statik bir web sunucusu Vite çalıştırmaz veya HMR sağlamaz; çalışma kopyasını düzenlemek o sunucuyu güncelleyemez.

Mevcut kalıcı seçim **yığının tamamı** için geçerlidir. `stack start --working-tree` komutu, yığındaki tüm uygulamalar için sonraki başlatmaları değiştirir ve bu yığının gözden geçirilmiş bir durdurmasını gerektirir. `project reread` seçili bir sürümü korur. Şu anda çalışma ağacı ile sürüm kodu arasında uygulama bazında kalıcı bir geçiş yoktur. Bunu taklit etmek için kurulu bir yükü değiştirmeyin veya bir sahip girdisini özel olarak yeniden tanımlamayın: bu işlem seçimi atlar ve kurtarma sırasında kaybolabilir.

Güvenilir bir uygulama bazlı geçiş; başlatma, yeniden okuma ve tanılama aşamalarında aynı kalıcı kaynak seçimini ve yalnızca seçilen uygulamaları kapsayan bir sahip geçişini gerektirir. Diğer süreç kimliklerini korumalı, denetleyici kesintilerini atlatmalı ve geri alma için önceki kaynağı saklamalıdır. Bu sözleşme uygulanıp doğrulanana kadar, paylaşılan bilimsel servisler veya üretim servisleri içeren bir yığın bir önyüz düzeltmesi amacıyla geliştirme moduna geçirilmemelidir.

### Başka bir projeden uygulama kullanma {#use-an-application-from-another-project}

Bir tüketici, bağımsız olarak derlenmiş bir üretici sürümünden tek bir uygulamayı sabitleyebilir. Üretici sürümü denetleyici sürüm deposunda zaten mevcut olmalıdır. Kimliğini ve tam `manifestSha256` değerini `omnitron --json release show <release-id>` komutuyla alın; Console aynı özeti **Sürümler → Derleme Kaynağı → Manifest SHA-256** altında gösterir. Her iki değeri de tüketici yapılandırmasına kaydedin:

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

Tüketiciyi olağan `omnitron release build` komutuyla derleyin. Bu komut üretici kapılarını, arşiv boyutunu ve özetini, dondurulmuş giriş noktasını, paket kaynağını ve yürütme hedefini denetler. Bu kayıtlara sahip olmayan eski bir arşiv içe aktarılamaz. Bir tüketici takma adı, uygulamanın kendi yığınındaki adını değiştirir; arşivi yeniden derlemez veya üreticinin SDK'sını değiştirmez. Tüketici, üretici manifestinin tam baytlarını ve arşivini taşır; dolayısıyla bağımsız üretici sürümü daha sonra depodan silinse bile kendi kendine yeterli kalır. İç içe içe aktarmalar her üretici referansını ve onun bağımsız kapı sonuçlarını korur.

**Sürümler → Yapıtlar** bölümünde, üretici deposunu ve commit'ini, SDK commit'ini, hedefi ve manifest zincirini görmek için bir uygulamanın kaynağını genişletin. CLI metin ve JSON çıktıları da aynı uygulama bazlı köken bilgisini gösterir. Tüketicinin üst düzey kaynak alanları yine kendi derlemesini tanımlar. Bunlar kaydedilmiş derleme girdileridir; güncel başlatma gözlemleri **Dağıtım durumu** bölümünde yer almaya devam eder.

İçe aktarılan uygulamalar şu anda doğrulanmış **yerel** sürüm kurulumunu kullanır. Tüketici sürümünü yukarıda açıklandığı gibi hazırlayın ve seçin. Üreticinin Node çalıştırılabilir dosyası, ABI'si ve platformu yerel yürütme sahibiyle eşleşmelidir; kendi bağdaştırıcısı ve bağımlılıkları da arşiv içinde kalmalıdır. Varsayılan çalışma dizini kurulu pakettir. Açık bir `cwd` harici değiştirilebilir verileri işaret edebilir, ancak bir geliştirme çalışma kopyasından çalışma zamanı kodu veya bağımlılıkları yeniden dahil etmemelidir. Bir `releaseFrom` girdisi ayrıca `bootstrap`, `script`, `releaseEntry`, `releaseRoot` alanlarını geçersiz kılamaz veya bir izleyici etkinleştiremez.

Hazırlık aşaması, üretici önyüklemesini çalıştırmadan kodu doğrular. Önkoşul ve topoloji ayrıntıları, normal uygulama yaşam döngüsü aracılığıyla bildirimi kullanılabilir olana kadar bilinmez; çözümlenmemiş bir içe aktarma açıkça raporlanır. Seçili bir sürüm değiştirilirken, taşıma denetimleri gerçek üretici paketini ve mevcut taşıma dosyalarını karşılaştırır. Eksik önceki köken bilgisi veya değiştirilmiş uygulanmış taşımalar güncellemeyi engeller.

İçe aktarılan bir uygulamanın uzak ortama dağıtımı, kaynak sağlama veya kayıt değişikliklerinden önce reddedilir. Bunun için üretici tarafından yakalanmış dağıtım bildirimleri ve uyumlu bir uzak sahip gerekir; yerel bir içe aktarma bu yetenekleri sağlamaz. Daha eski yerel sahipler doğrulanmış paketi çalıştırabilir ancak başlatma makbuzu raporlamaz. Seçili sürüm ve incelenen dosyalar yararlı kanıt olmaya devam eder, ancak hiçbiri onaylanmış bir güncel süreç kimliği olarak sunulmaz.

### Yerel bir Docker servisinde sürüm yapıtı bağlama {#mount-a-release-artifact-in-a-local-docker-service}

Bir ağ geçidi gibi bir servisin uygulama yapıtında gönderilen dosyalara ihtiyacı olduğunda `infrastructure.artifactVolumes` kullanın. Örneğin bir ağ geçidi, `web` adlı sabitlenmiş bir uygulamanın `dist/public` dizinini sunabilir:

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

`web` uygulamasını `apps` içinde bildirin. Dosyalarını ağ geçidi sunuyorsa ve yığının bir web süreci başlatmaması gerekiyorsa `enabled: false` ayarlayın. Sürüm oluşturucu, başvurulan yapıtı dahil eder, bağlama bildirimini denetler ve bildirilen tüm taşıma programlarını kaydeder. İlk tüketici sürümünü derlemek için çalışan bir yığın veya mevcut bir tüketici kurulumu gerekmez.

Yığını başlatmadan önce tüketici sürümünü hazırlayın ve seçin. Omnitron kurulu yükü doğrular ve dizinini `target` yoluna salt okunur olarak bağlar. CLI ve Console'daki yığın tanılaması, hala seçim bekleyen uygulamayı, servisi ve hedefi adlandırır. Topoloji, yapıtı kurulmadan önce de bildirilen servisi gösterebilir.

### Yürütülen uygulamanın kökenini okuma {#read-the-executing-applications-origin}

Paketlenmiş bir uygulama, kalıcı çıktısını başlatılması için kabul edilen baytlarla ilişkilendirmek üzere herkese açık `@omnitron-dev/omnitron/runtime` giriş noktasını kullanabilir. Normal Omnitron önyüklemesi, erken başlatılan sağlayıcılar ilklendirilmeden önce Titan bağımlılık enjeksiyonu aracılığıyla `RUNTIME_CONTEXT` değerini sağlar. Bu durum Titan'ın kendisine Omnitron bağımlılığı eklemez.

`InstalledRuntimeContext` iki açık duruma sahiptir:

| Durum | Anlamı | Uygulama davranışı |
| --- | --- | --- |
| `verified` | Derlenmiş giriş noktası, kurulu yük, SDK bağlaması, Node çalıştırılabilir dosyası ve izin verilen seçenekler özel kurulum makbuzuyla eşleşir. | Yeni çıktıyla birlikte üretici ve tüketici kimliğini kaydedin. |
| `unavailable` | Geliştirme ortamında veya eski bir kurulumda uyumlu bir köken sözleşmesi yoktur. | Bilinmeyen köken bildirin veya bunu gerektiren bir işlemi reddedin. |

Hatalı biçimlendirilmiş üst veri, değiştirilmiş bir yük veya uyumsuz bir çalışma zamanı `RuntimeOriginVerificationError` hatası fırlatır. Bu hatalar hiçbir zaman kullanılamaz bir bağlama dönüşmez. Doğrulanmış önyükleme alt süreçleri, derlenmiş modülleri aynı denetlenmiş kurulumdan yüklemelidir. Çalışma ağacı geliştirmesi olağan yükleme yolunu korur.

Doğrulanmış bağlam `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` ve `observedAt` alanlarını içerir. İçe aktarılan yapıtlar özgün üreticinin sürüm, manifest, arşiv, proje commit'i ve SDK commit'i bilgilerini korur. Tüketici, seçili sürümü ve uygulama takma adını ayrı olarak kaydeder. Yerel hazırlık ve uzak makbuz üretimi aynı köken eşlemesini kullanır. Uyumlu bir sahip bir tüketici bağlamasını doğruladığında, CLI ve Console bu uygulamaları o seçili sürüm altında gruplar ve genişletilmiş kanıtta her bir özgün üreticiyi korur. Bu nedenle tek bir tüketici sürümü içindeki farklı üreticiler çakışan dağıtımlarla karıştırılmaz. Eksik veya hatalı biçimlendirilmiş tüketici kanıtı hiçbir zaman onaylanmış bir seçime dönüşmez; eski başlatma makbuzları özgün anlamlarını korur.
Uzak içe aktarmalar yukarıda açıklanan dağıtım kısıtlamalarına tabi olmaya devam eder.

`ownerAttestation` açıkça `null` değerindedir: başlatma sırasındaki yük doğrulaması, bir süreç sahibinin başlatma makbuzu veya çalışan belleğin sürekli doğrulaması değildir. Daha eski bir sahip uygulamayı çalıştırabilir ancak başlatma kimliği raporlanmadan kalır. Uygulama SDK'sı desteklenmeyen sahip yetenekleri ekleyemez.

Tek başına derlenmiş bir betik için çalışmaya başlamadan önce `verifyInstalledRuntime(new URL(import.meta.url))` çağrısı yapın. Bu çağrı gerçek betik girişini doğrular; ortam değişkenleri, bir kaynak çalışma kopyasının Git HEAD değeri ve bir paket sürümü bunun yerini tutmaz. Tarayıcı DTO'ları, dosya sistemi veya süreç API'lerini içe aktarmadan `@omnitron-dev/omnitron/runtime/identity` modülünden `ArtifactIdentity`, `assertArtifactIdentity` ve `parseArtifactIdentity` öğelerini kullanabilir. Ayrıştırma altı kimlik alanını doğrular; bir yapıtı kabul etmez veya çağırıcının doğru üst veri sağladığını kanıtlamaz.

Bir veri toplayıcı için harici bir akış açmadan önce bu bağlamla bir veri alma oturumu kesinleştirin ve bu oturum kimliğini alt akış işleme boyunca koruyun. Geçmiş satırları veya başka bir üreticinin mesajlarını geçerli toplayıcının çalışma zamanıyla yeniden etiketlemeyin. Eksik geçmiş kanıtları açıkça belirtmeye devam edin.

### Projeye özgü bir sürüm paketleme {#package-a-project-specific-release}

Bir proje kendi imzalı manifestini veya yerel yapıtlarını eklediğinde başsız `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın. Yeni bir hazırlık dizinini onaylı dosyalarla doldurun, ardından manifestinizi eklemeden önce karmaları oluşturun.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sembolik bağlantıları reddeder. Arşiv yazıcı ayrıca bağımlılık grafları için dahili göreli bağlantıları destekler, girdileri sıralar, çalıştırılabilir bitleri korur ve dosya sistemi zaman damgalarını kaldırır. Özel oluşturma, iki oluşturucu aynı anda tamamladığında mevcut bir sürümü korur.

## Derleme ve inceleme {#build-and-inspect}

Projeyi kaydedin ve `pnpm-lock.yaml` dosyasını commit edin. Seçilen proje commit'i, denetleyicinin framework'ü nasıl edineceğini belirler.

- **Paket kayıt defteri (registry).** Çalışma alanı (workspace) importer'larından birinde `@omnitron-dev/omnitron` bağımlılığını bildirin.
  Denetleyici projenin registry yapılandırmasını çözümler, orijinal arşivleri
  lockfile'daki SHA-512 özetleriyle (digest) karşılaştırır, ortak kaynak
  commit'lerini doğrular ve kurulu paket dosyalarını kontrol eder. Yan yana duran
  bir Omnitron checkout'una gerek yoktur. Arşivler eksiksiz bir `gitHead`
  içermelidir; bu kanıta sahip olmayan eski paketler framework commit'lerini
  doğrulayamaz. Registry kimlik bilgileri sürüm manifestosuna değil, paket
  yöneticisi yapılandırmasına aittir.
- **Commit edilmiş framework arşivleri.** Bir çalışma alanı, yerel framework
  tarball'larını Git'te sabitleyebilir. `--omni-commit <sha>` ile tam kaynak
  commit'ini belirtin. Sürüm derleyicisi, seçilen kaynaktan bu commit'i bağımsız
  olarak derler, paket içeriklerini arşivlerle karşılaştırır, lockfile SHA-512
  özetlerini kontrol eder ve kurulu paket dosyalarını doğrular. Herhangi bir
  barındırma sağlayıcısı veya dal (branch) adı zorunlu değildir. Tüketici proje
  tarafından yazılan bir manifesto tek başına paket kökenini kanıtlayamaz.
- **Bağlı (linked) checkout.** Framework geliştirme için çalışma alanı
  bağlantılarını tek bir Omnitron checkout'una yönlendirin. Denetleyici, bağlı
  paketleri kendi temiz klonundan derler. Bağlı ve registry kaynaklı framework
  paketlerini karıştırmak derlemenin başarısız olmasına yol açar.

### Derleme sonucunu okuma {#read-the-build-result}

Saklanan bir manifesto paketlemenin tamamlandığı anlamına gelir; sürümün
kontrollerden geçtiği anlamına gelmez. CLI ve Console, kaydedilmiş aynı kapı
(gate) ve çıktı (artifact) sonuçlarını yorumlar. `release build`, yalnızca
kaydedilen tüm kontroller geçtiğinde ve hiçbir çıktı başarısız olmadığında
**0**, başarısız bir kontrol veya çıktı durumunda **1**, kontroller eksik veya
tamamlanmamış olduğunda (`--skip-gates`, zaman aşımları ve sonlandırılan
kontroller dahil) ise **2** çıkış koduyla sonlanır. Bir başarısızlık durumu
tamamlanmamış kontrollere göre önceliklidir. Sinyaller ve daha erken aşamadaki
derleme istisnaları olağan sıfır dışı çıkış kodlarını korur.

Console, başarısız bir derlemeyi başarısız olarak işaretler, ilgili kapı veya
çıktı nedenini gösterir ve tanılama için sürüm kimliğini, manifestoyu, günlükleri
ve tekil sonuçları saklar. Başarılı derleme kontrolleri dağıtım yetkisi vermez:
sürüm seçildiğinde hedef, kaynak, çalışma zamanı, rol ve yaşam döngüsü kabul
(admission) kontrolleri yine çalıştırılır.

### Bir SDK kaynağı seçme {#choose-an-sdk-source}

Depo konumu ve güven ayrı konulardır. Omnitron, kaynak geçmişini incelemek için
bir barındırma sağlayıcısının API'si yerine Git'i kullanır. GitHub, GitLab, özel
sunucular, yansılar (mirror) ve yerel depolar aynı sözleşmeyi kullanır. Resmî
paketin deposu, meta verileri tarafından sağlanan bir varsayılandır; bir platform
zorunluluğu değildir.

Proje varsayılanlarını çalışma alanı `package.json` dosyasındaki mevcut sürüm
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
`refs/heads/...` değeri, ilgili commit'in o dala ait olmasını gerektirir; tam bir
`refs/tags/...` değeri ise o etiketle eşleşmesini gerektirir. Belirtilmemesi
`main` anlamına gelmez. Yapılandırma, seçilen proje commit'inden okunur. Seçim
tek bir sırayı izler: derleme geçersiz kılması (override), commit edilmiş
`omnitron.framework`, ardından kilitli framework paketinin depo meta verileri.
Depo meta verisi olmayan eski paketler, derleyici paketinin bildirdiği depoyu
kullanır. Bağlı geliştirme, açıkça başka bir kaynak seçilmedikçe bağlı
checkout'unu kullanır. Geçersiz açık yapılandırma, sessizce başka bir kaynak
seçmek yerine hata verir.

Derleme bazında kasıtlı bir geçersiz kılma bu seçimin yerini alır:

Console veya RPC üzerinden başka bir SDK deposu seçmek ya da boş olmayan
herhangi bir ortam değişkeni geçersiz kılması sağlamak, derleme başlamadan önce
geçerli bir yönetici oturumu ve kalıcı bir denetim kaydı niyeti (audit intent)
gerektirir. Git, paket yöneticileri veya yorumlayıcılar için kaynak betikleri ve
ortam ayarları, denetleyicinin işletim sistemi kullanıcısı olarak kod
çalıştırabilir. Denetim kaydı yalnızca ortam değişkeni adlarını kaydeder,
değerlerini asla kaydetmez. Boş bir ortam nesnesi geçersiz kılma sayılmaz.
Operatörler, commit edilmiş kaynak ayarlarını ve mevcut denetleyici ortamını
kullanarak kayıtlı projeleri derlemeye devam edebilir. Yerel CLI, komutu çağıran
işletim sistemi kullanıcısının mevcut erişimiyle çalışır; ortam doğrulaması yine
uygulanır.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Entegrasyonlar ve tarayıcı formları, aynı isteği
`@omnitron-dev/omnitron/release-source` içindeki saf `parseFrameworkSource`
fonksiyonuyla doğrulayabilir. Bu fonksiyon `FrameworkSource` sözleşmesini
döndürür ve bilinmeyen alanları, belirsiz ref'leri ve kimlik bilgilerini
reddeder; kod çekmez veya derleme izni vermez.

Console derleme penceresi aynı seçenekleri **SDK source** altında sunar. Olağan
derlemeler ek alan gerektirmez. CLI ve Console, derleme ilerlemesinde seçilen
depoyu, ref'i ve tam commit'i raporlar. Geçersiz kılmalar derleme isteğiyle
birlikte kaydedilir ve ortaya çıkan manifesto çözümlenen depoyu, tam commit'i ve
gerekli ref'leri saklar. Console, geçerli yönetici erişimi olmadığında veya eski
bir denetleyici destek bildirmediğinde geçersiz kılmaları devre dışı bırakır; bu
denetleyiciler önceki kaynak seçimi davranışlarını korur. Kimlik bilgileri
Git'in SSH agent'ında veya kimlik bilgisi yardımcısında (credential helper)
kalmalıdır; parola veya HTTP belirteci içeren URL'ler istek günlüğe
kaydedilmeden önce reddedilir.

Registry indirmeleri pnpm'in kendi yapılandırmasını, kimlik doğrulamasını ve HTTP
istemcisini kullanır. Seçilen temiz çalışma alanı `pnpm-workspace.yaml` ve
`.npmrc` dosyalarını sağlar; kullanıcı yapılandırması ise yalnızca kullanıcıya
özel `tokenHelper` komutları da dahil olmak üzere kimlik bilgilerini sağlar.
Kapsam (scope) registry'leri, TLS ve proxy seçenekleri frozen kurulumla aynı
öncelik sırasını izler. İndirme doğrulaması hiçbir zaman paket yaşam döngüsü
veya `.pnpmfile` kancalarını (hook) çalıştırmaz. İçeriklerin paket kimliğini
kanıtlayabilmesi için orijinal sıkıştırılmış baytların commit edilmiş SHA-512
değeriyle eşleşmesi gerekir.

Denetleyiciyi `GIT_DIR` veya `GIT_OBJECT_DIRECTORY` gibi Git depo/nesne
yönlendirmeleri olmayan olağan bir ortamda çalıştırın. Kaynak doğrulaması,
hangi deponun incelendiğini değiştirebilecekleri için bu geçersiz kılmaları
reddeder. Sürüm yürütücüsü mevcut ortam anahtarlarını devralır. Bir anahtarın
kaldırılmasını gerektiren dahili bir registry isteği, bir worker başlatılmadan
önce reddedilir; kısmi bir ortam, yalıtılmış bir süreç ortamı olarak ele
alınmaz. Git kimlik bilgisi yardımcıları ve SSH yapılandırması kullanılabilir
durumda kalır.

### Yerel kaynaklardan derleme {#build-from-local-sources}

Kayıtlı projenin yerel Git checkout'u seçilen commit'ini sağlar; bu yerel
girdileri klonlamak için erişilebilir bir proje barındırma hizmetine gerek
yoktur. Commit'i yalnızca derleme makinesinde mevcut olduğunda açıkça yerel bir
SDK deposu kullanın:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Derleyici yine temiz klonlar oluşturur, frozen kurulumu ve bildirilen kapıları
çalıştırır ve arşiv içeriklerini doğrular. Hazırlanmış bağımlılıklar veya
erişilebilir bir registry gereklidir; yerel Git seçmek eksik paketleri
erişilebilir kılmaz. Tamamen çevrimdışı bir derleme için önce bu bağımlılıkları
ve kapı test verilerini (fixture) hazırlayın.

Kaynak yayımlanması ayrı bir derleme zamanı gözlemidir. Yerel bir depo, uzakta
yayımlanmış olmadan da geçerli bir derleme girdisi olabilir. Ağ hatası veya
erişilemeyen ata geçmişi (ancestry) **unverified** (doğrulanmamış) durumudur;
bir commit'in yayımlanmadığının kanıtı değildir. Yalnızca önbelleğe alınmış uzak
izleme (remote-tracking) dalları yayımlanmayı kanıtlamaz. Dağıtım için
onaylanmış uzak yayımlamanın gerekli olup olmadığına yığının
`release.requireOnRemote` ilkesi karar verir. Belirtilmediğinde veya `false`
olduğunda yayımlama ön koşul değildir; ancak bir sürüm diğer tüm gereksinimleri
karşılamalıdır. Açık `true` değeri, içe aktarılan üreticiler (producer) dahil
olmak üzere uygulanmaya devam eder. Kaynak geçersiz kılmaları kapıları, sağlama
toplamı (checksum) kontrollerini veya bu ilkeyi atlamaz. Bu durumlar bir
uygulamanın nerede çalıştığını hiçbir zaman göstermez. Çevrimdışı kullanım ayrıca
seçilen kaynakların, bağımlılıkların ve bildirilen kapıların o ortamda mevcut
olmasını gerektirir.

Console'da **Releases → Built with** ve CLI komutu `omnitron release show`,
framework kaynağını ve paket sayısını gösterir. Kaydedilen npm sürümlerini ve
bütünlük (integrity) özetlerini incelemek için CLI'da `--json` kullanın. Uzak bir
yığında, registry tabanlı bir sürüm doğrulanmış bir yürütme sahibi (execution
owner) ve uyumlu bir Node hedefi gerektirir. Uygulama SDK'sı, üretici tarafından
tanımlanan tam paketlenmiş grafik olarak kalır; yürütme sahibinin SDK
commit'ini paylaşmak zorunda değildir. Tek başına bir arka uç (backend)
yükseltmesi, uygulamaların yönetiminde daha eski bir yürütme sahibini
bırakabilir.

Sürüm kabulü (admission), yerel (native) kanıtları kurulumla aynı kayıtlı SSH
kimlik bilgileri, ana bilgisayar doğrulaması ve özel Netron uç noktası üzerinden
edinir. Uyumluluğu herkese açık daemon sürümünden çıkarmaz veya bir uygulamanın
denetleyicinin SDK'sını kullanmasını şart koşmaz. Mevcut uzak yönetilen sahip
yoklaması (probe) Linux systemd kurulumlarını destekler; yerel kurulum ise
yerel ana bilgisayardaki yerleşik yürütme sahibini ve yerel çalıştırılabilir
dosyayı doğrular. Değişen bir yürütme sahibi veya denetleyici izni kanıtı
geçersiz kılar. Erişilemeyen bir yürütme sahibi, eksik bir hedef veya bağlı
(coupled) bir daemon, herhangi bir geçiş veya uygulama yeniden başlatmasından
önce reddedilmeye yol açar. Belirtilen koşulu onarın ve sürüm kontrolünü
tekrarlayın; bir derleme damgasını değiştirmek uyumluluğu sağlamaz.

Bir derlemeyi yeniden üretmek için `--project-commit` değerini sabitleyin. Bağlı
kaynaklar için `--omni-commit` bir revizyon seçer. Registry paketleri için ise
arşivleri tarafından zaten sabitlenmiş olan tam commit'i kontrol eder.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>`, o yığının ağ geçidi (gateway) ortamı için statik paketi
(bundle) dahil eder. Dağıtım, bir derlemeyi doğrudan bağlayan eski ağ geçitleri
de dahil olmak üzere çalışan ve durdurulmuş ağ geçitleri tarafından bağlanan
derleme dizinlerini korur. Eksik bir `current-<project>-<stack>` bağlantısı
başka bir derlemeyi işaret etmez: orijinal bağlama noktası saklama (retention)
temizliğinden korunmaya devam eder. Daha yeni bir derleme yayımlandığında mevcut
tarayıcı sekmeleri içerik özetli (content-hashed) varlıklarına erişmeyi
sürdürür.

`--keep-source`, başarı sonrasında derleme klonlarını korur. `--skip-gates`,
kapıları çalıştırılmamış olarak kaydeder; bu kapıları gerektiren bir yığın için
uygun doğrulanmış bir sürüm üretmez.

Çalışma alanının mevcut kontrollerini sürüm kapıları olarak çalıştırmak için
betik adlarını çalışma alanı `package.json` dosyasında bildirin. Örneğin, her
iki betik de mevcutsa `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`
ayarını yapın. Her biri sırayla `pnpm run` üzerinden çalıştırılır. Başarısız
olan veya kesintiye uğrayan bir betik, sonraki her kapıyı `not-run` olarak
işaretli bırakır. Çalışma alanı başına tek bir kapı tanımı kullanın. Hem bu
listeyi hem de `scripts/gates.mjs` dosyasını sağlayan bir proje doğrulamada
başarısız olur.

Dağıtımdan önce kapı sonuçlarını ve çıktı listesini okuyun. Manifesto neyin
derlendiğini; daemon'ın denetim izi ise bir yığının hangi sürümü aldığını
açıklar.

## Ne derlendiğini ve neyin çalıştığını anlama {#understand-what-is-built-and-what-is-running}

Bir proje birden fazla yığına (stack) sahiptir. Bir sürüm (release), birkaç yığına dağıtılabilen depolanmış bir derlemedir; onu derlemek veya indirmek herhangi bir uygulamayı başlatmaz. Bu gözlemleri birbirinden ayrı tutun:

| Kanıt | Neyi kanıtlar |
| --- | --- |
| Sürüm manifestosu | Kaynak commit'leri, derleme kapıları ve paketlenmiş yapıtlar |
| Mevcut yığın envanteri | Gözlemlenen süreç durumu, uygulama sayıları ve düğüm erişilebilirliği |
| Son kaydedilen dağıtım | O yığın için en son `stack.start` denetim kaydı |
| Doğrulama kanıtı (Attestation) | Probların hangi yığında ve ne zaman ne ölçtüğü |
| Git yayınlama anlık görüntüsü | Derleme zamanında kaydedilen kaynak yayınlama sonucu; yeni derlemeler bildirilen origin'i sorgular |

Console'da projeyi seçin ve **Releases** bölümünü açın. **Deployment state**, projenin yığınlarını, yerleşimini, çalışan/yapılandırılmış uygulama sayılarını ve son kaydedilen dağıtımı listeler. Aynı görünüm sürüm ve yığın ayrıntılarında da yer alır. Yığın ve sürüm bağlantıları bu görünümleri birbirine bağlar. Yapıt listesi, seçili proje filtresi dahilinde denetleyici üzerindeki depolama alanını sayar; etkin dağıtımların sayısını göstermez. **High host load**, kontroller tamamlandığında bir derleme ana bilgisayarının beş dakikalık yük ortalamasının CPU çekirdek sayısının üzerinde olmasını kaydeder; kapı sonuçları bundan ayrı tutulur.

Örneğin, `dev: stopped, Apps 0/6` ve `test: running, Apps 6/6` ifadeleri, yalnızca uzak yığının çalıştığı iki yapılandırılmış yığını tanımlar. `test` yanındaki geçmiş bir sürüm, sonraki güncellemelerden sonra bu süreçlerin hâlâ o derlemeyi kullandığını kanıtlamaz. Güncel sahipler, doğrulanmış başlatma makbuzları raporlar: sürüm kimliği, özgün manifesto SHA-256 değeri, yapıt SHA-256 değeri, başlatma kimliği ve doğrulama zamanı her süreç gözlemiyle birlikte taşınır. Console, yalnızca gözlemlenen her çalışan uygulamanın eksiksiz ve tutarlı başlatma kanıtına sahip olması durumunda **Launch release verified** durumunu gösterir. Eksik eşler, eski sahipler, çakışan manifestolar ve karışık sürümler açıkça belirtilir. Bir makbuz, başlatma sırasında kabul edilen yapıtı tanımlar; belleğe halihazırda yüklenmiş kodu sürekli olarak incelemez. Başlatma kimliğini asla son denetim kaydından, bir dizin adından veya bir derleme önbelleği işaretçisinden çıkarsamayın. Erişilemeyen bir düğüm veya başarısız bir envanter isteği durdurulmuş veya boş olarak değil, bilinmeyen olarak kalır. Başlatma makbuzları düğüme, süreç sahibine ve yerel dosya sistemine güvenir; ele geçirilmiş bir ana bilgisayara veya aynı işletim sistemi kullanıcı ayrıcalıklarına sahip başka bir sürece karşı imzalı uzak onaylar değildir.

Sahip ayrıca, makbuzun `launchId` değerinden bağımsız olarak uygulamanın mevcut `generation` bilgisini raporlar. Sahip bir nesil (generation) bilgisi sağladığında ortak okuyucu bunların eşleşmesini gerektirir. Bu durum, iş parçacığı worker'larını, süreç havuzlarını ve tek bir ana PID'si olmayan yalnızca worker tabanlı uygulamaları kapsar; `pid: null` böyle bir uygulamanın durduğu anlamına gelmez. Bir alt sürecin değiştirilmesi mevcut makbuzu geçersiz kılar. Kurulu uygulamalar için otomatik değiştirme, yeni süreç oluşturmadan önce özgün çalıştırılabilir dosya ve yükleyici ortamı doğrulamasını yineler. Üyelik oturduğunda, sahip kurulu sürümü yeniden kontrol eder ve yalnızca bu kontrol boyunca gözlemlenen kesin, canlı denetleyici alt süreçlerini ve havuz worker'larını onaylar. Değiştirilmiş bir dosya, başarısız kabul, eksik worker veya eşzamanlı durdurma, nedeni açıkça **unreported** olarak tutar. Dolayısıyla normal worker yenilemesi, tüm uygulamayı yeniden başlatmadan doğrulanmış bir makbuzu yeniden kazanabilir. Kısmen tamamlanmış bir yeniden boyutlandırma gerçek üyeleri onaylayabilir; hazır olma durumu ve istenen worker sayısı ayrı gözlemler olarak kalır.

Eskimiş veya hatalı biçimlendirilmiş bir nesil, pozitif bir PID ile kurtarılamaz. Nesil bilgisi olmayan daha eski sahipler PID tabanlı okumalarını korur; ana PID'si olmayan uygulamalar, güncel bir sahip başlatmalarını gözlemleyene kadar **unreported** kalır. Tek başına bir arka uç güncellemesi bu eksik kanıtı üretemez. Dağıtık yığınlar için her fiziksel kopya kendi nesil ve makbuz bilgisini taşır; toplu bir satır, erişilemeyen bir kopyanın yerini asla almaz.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Bu salt okunur komut, Console ile aynı modeli kullanır. Çıkış kodu `0`, mevcut gözlemlerin raporu çözümlediğini; `2`, bildirilmemiş mevcut sürüm veya erişilemeyen geçmiş/envanter dahil olmak üzere eksik kanıtı; `1` ise komut başarısızlığını ifade eder. JSON çıktısı `inventory`, `history` ve yığın başına `runningRelease` alanlarını ayırır. Daha eski `list` ve `show` JSON çıktıları uyumluluk için `deployedOn` alanını korur ve anlamını `deploymentEvidence: "audit-history"` ile tanımlar.

Başlatma kanıtı eksik olduğunda veya bir kurulum değişmiş olabileceğinde, yığının Deployment state satırındaki **Inspect installed files** seçeneğini veya CLI'da `--inspect-installed` bayrağını kullanın. Bu, görüntüleyicilerin kullanımına açık, açıkça tetiklenen salt okunur bir işlemdir; durum yoklaması sırasında asla çalışmaz ve uygulamaları asla yeniden başlatmaz. Düğüm, okumasını sürecin, başlangıç zamanının ve giriş noktasının güncel sahip gözlemlerine bağlar; ardından saklanan arşivlerin ve mevcut önyükleme dosyasının özetini alır. Denetleyici, arşiv SHA-256 değerini **ve bayt sayısını** eşleşen her proje manifestosuyla karşılaştırır.

Sonuç, saklanan bir temel sürümü kurulu değişikliklerden ayırır. Değiştirilmiş bir önyükleme dosyası veya farklı raporlanan bir framework derlemesi **modified** olarak işaretlenir. Yeniden kullanılan yapıtlar birden fazla sürümle eşleşebilir: tüm adaylar belirsiz olarak görünür kalır. Eşleşen bir önyükleme dosyası yalnızca kısmi bir kurulum kontrolüdür; diğer dosyalar ve yüklenen bellek kanıtlanmış değildir. Disk gözlemleri asla başlatma makbuzu oluşturmaz. Eksik arşivler, desteklenmeyen düğüm arka uçları, erişilemeyen derleme damgaları, katalog hataları ve inceleme sırasındaki değişiklikler yanlış bir eşleşmeye dönüşmek yerine açıkça raporlanır. JSON çıktısı, `runningRelease` alanını değiştirmeden ayrı bir `installed` koleksiyonu ekler; değişiklikler, belirsizlik veya eksik inceleme durumları da `2` koduyla çıkış yapar.

İnceleme sınırlandırılmıştır: düğüm başına bir tarama, en fazla 32 uygulama tutamacı, kurulum başına sekiz arşiv, arşiv başına 512 MiB ve düğüm başına 2 GiB arşiv girdisi. Arşiv alt süreçlerinin on saniyelik zaman sınırı ve sınırlı çıktısı vardır; düğümün disk çalışması 45 saniyelik bir zaman sınırına sahiptir. Bir yığın, dört eşzamanlı istekle en fazla 16 düğümü inceler ve zaman bütçesi nedeniyle hariç tutulan düğümleri raporlar. Daha büyük kurulumlar veya eksik kaynaklar ayrı bir bütünlük incelemesi gerektirir. Görüntüleyiciden hiçbir dosya yolu, ortam değişkeni veya arşiv içeriği kabul edilmez.

Nötr **History: test** etiketi kaydedilmiş bir dağıtımı ifade eder. **Git: publication recorded**, manifestonun olumlu bir kaynak yayınlama sonucu kaydettiği anlamına gelir. **Git: unpublished source**, açıkça yerel bir kaynak dahil olmak üzere olumsuz bir sonuç kaydettiği anlamına gelir. **Git: unverified**, derleyicinin yayınlama durumunu doğrulayamadığı anlamına gelir. Bu etiketler localhost üzerinde yürütmeyi, yapıt deposu yükleme durumunu veya bir Git sunucusunun mevcut erişilebilirliğini değil, kaynak kanıtını tanımlar.

Yeni derlemeler, bildirilen origin'in mevcut dallarını ve etiketlerini sorgular. Tek başına önbelleğe alınmış uzak referanslar yayınlamayı kanıtlayamaz. Daha eski manifestolar, derleyicileri tarafından yapılan daha zayıf uzak izleme gözlemini korur; Console'u yükseltmek bu makbuzları güçlendirmez veya yeniden yazmaz. Yeni gözlemi elde etmek için yeniden derleyin. Mevcut `requireOnRemote` yığın ilkesi, bir yükseltmenin sabitlenmiş sürümleri veya geri almayı sessizce geçersiz kılmaması için kaydedilen sonucu değerlendirmeye devam eder.

İçe aktarılan yapılandırmalar kendi çalışma zamanı ad alanlarını korur. Dağıtım durumu, bu ad alanını kanonik proje/yığın ile birleştirir ve en yeni kaydı seçer. Çakışan kayıtlar veya geçersiz zaman damgaları açık bir belirsizlik olarak kalır; ek bir proje kaydı gerekmez.

Tarayıcı uyumlu `@omnitron-dev/omnitron/release-reading` giriş noktası, diğer istemciler için `readReleaseDeploymentState`, `stackDeploymentHistory` ve `readSourcePublication` işlevlerini dışa aktarır. Herhangi bir kaynak sağlama, başlatma, durdurma veya dağıtım yapmadan mevcut yığın ve denetim API'lerini bir araya getirir.

## Bağımlılık kimliği {#dependency-identity}

Yerel SDK geliştirme için yönetilen pnpm kancasını yüklemek veya yükseltmek üzere `omnitron sdk init` komutunu çalıştırın. Göreli `file:` ve `link:` geçersiz kılmaları, geliştirme profilinde geçişli bağımlılıklar dahil olmak üzere tüketici çalışma alanından çözümlenir. Yayınlanmış paketler için `omnitron sdk registry` veya commit edilmiş arşivler için `omnitron sdk vendored` komutunu kullanın.

Yerel paket demeti, çalışma alanı paketlerini ve yerel `file:` arşiv geçersiz kılmalarını taşır. Etkin geçersiz kılmaları pnpm'den alır, her arşivin paket adını doğrular ve sürümü ile SHA-256 değerini `BUNDLE.json` dosyasına kaydeder. Hedef ortam aynı baytları kurar. Eksik bir arşiv veya kaynak çalışma alanının dışındaki bir arşiv, yayınlanmış paketi sessizce seçmek yerine derlemeyi başarısızlığa uğratır. Demet tamamlanmadan önce kopya yeniden doğrulanır; paketleme sırasında bir arşivin değiştirilmesi derlemeyi başarısız kılar. Arşiv içerikleri, çözümleme yapılandırması ve kilit dosyaları da aynı sürüm değiştirmeleri dahil olmak üzere uygulama derleme önbelleğine katılır.

Doğrudan bağımlılıklar ve isteğe bağlı bağımlılıklar, geçişli tüketicilerle aynı geçersiz kılmayı kullanır. Kayıt defteri sürüm geçersiz kılmaları da korunur. Platforma özgü ikili dosyalar hedefte kurulur; bir macOS `node_modules` ağacı asla Linux'a kopyalanmaz. Bir bağımlılığı npm'e yayınladıktan sonra sürümünü ve kilit dosyasını güncelleyin, yerel arşiv geçersiz kılmasını kaldırın ve dağıtımdan önce temiz bir kurulumu doğrulayın.

### Kayıt defterinden bir bağımlılığı doğrulama {#promoting-a-dependency-from-npm}

Koordineli bir Xec veya Kysera sürümü için her tam sürümü yayıncının kaydettiği SHA-512 değeriyle karşılaştırın. Kabul edilmiş bir yükleme, bir dağıtım etiketi ve indirilebilir bir tarball farklı zamanlarda görünür hale gelebilir. Kurulumla aynı dizini kullanmak için yeni bir önbellekten paket adı ve tam sürümle indirme yapın. npm yüklemeyi kabul ettikten sonra bu okuma `ETARGET` döndürürse, özgün makbuzu saklayın ve kayıt defteri dizini güncellendikçe okumayı yeniden deneyin.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

İndirilen baytların SHA-512 değerini hem kayıt defteri bütünlüğüyle hem de hazırlık makbuzuyla karşılaştırın. Tüm parti eşleştiğinde manifestoları ve kilit dosyasını birlikte güncelleyin. Tüm minimum sürüm yaşı istisnalarını tam ve doğrulanmış bir paket sürümüyle sınırlı tutun. Aynı Node çalıştırılabilir dosyası, pnpm sürümü ve hedefle ayrı temiz kopyalardan iki derleme çalıştırın. Çalışma zamanını, uygulama arşivlerini ve statik varlıkları karşılaştırın; ardından ortaya çıkan arşivlerin hedef çalışma zamanına kabulünü test edin. Canlı sürüm kayıtları özgün özet değerlerine atıfta bulunmaya devam eder.

### Uzaktan aktarımı takip etme {#following-a-remote-transfer}

Proje çalışma alanında **Deployments** bölümünü açın veya `omnitron --json stack progress <project> [stack]` komutunu çalıştırın. Her uzak yığın başlatma işlemi, düğümleri genelindeki kaynak sağlama ve teslimat için tek bir işlem kimliği atar. Bu kimliği, zaman damgasını veya seçilen sürümü kopyalamak için **Transfer details** bölümünü genişletin. Bir ana bilgisayarı ve uygulama adını paylaşan iki yığının ayrı gözlemleri vardır. Her yığın, düğüm ve uygulama için en son rapor denetleyici belleğinde tutulur. Daha eski bir denetleyici, çalışma alanı kimliği olmadan raporlar sağlayabilir; Console bunları açık bir denetimin arkasında tutar. Kaydedilen başlatmalar için **Audit**, bir sürecin hangi yapıtı yüklediğine dair kanıtlar için ise **Releases** bölümünü kullanın.

## Bağlı kaynak kopyalarını doğrulama {#validate-linked-source-checkouts}

Geliştirme uygulamaları kardeş bir Omnitron kopyasını paylaşabilir. Sürüm oluşturucu, bu göreli yerleşimi sabitlenmiş commit'lerin temiz klonlarıyla yeniden üretir. Uygulama araçları aynı doğrulamayı yalnızca Node ortamına yönelik `@omnitron-dev/omnitron/source-layout` giriş noktası üzerinden kullanabilir:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planlayıcı; birden fazla harici kaynak kökünü, çalışma alanı dışı hedefleri ve yalıtılmış derleme dizininin dışına taşan yerleşimleri reddeder. Araçlar ayrıca kurulu bağlantıların ve paket manifestolarının mevcut olduğunu da kontrol etmelidir. Yayınlanmış bağımlılıklar kardeş kopya yerleşimine ihtiyaç duymaz. Bu doğrulamayı izin verilen bir bağlantı sayısıyla değiştirmeyin: bir framework modülü eklemek, bir yerleşimin yeniden üretilebilir olup olmadığını değiştirmez.

## Dağıtılan sistemi doğrulayın {#verify-the-deployed-system}

Bir doğrulama kaydı, adlandırılmış bir yığın üzerindeki bir sürüm hakkında probların neleri ölçtüğünü kaydeder. Derleme başarısı tek başına dağıtılan uygulamanın çalıştığını kanıtlamaz.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node`, sürümün kendi problarını yığının düğümünde hazırlar ve bunları dağıtım kirası altında çalıştırır. Proje kendi prob uygulamasını sağlar. Arka plan servisi, sonuçları ve prob kaynaklarının köken bilgisini kaydeder.

Bunun yerine halihazırda toplanmış bir sonucu göndermek için:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Tek bir girdi modu kullanın: `--on-node` veya `--from`. Arka plan servisi, doğrulama kaydının güncelliğini dağıtım geçmişine göre kontrol eder. Kaydedilmiş bir prob hatası hata olarak kalır; sonucun saklanması onu başarılı bir kapıya dönüştürmez.

## Bir sürümü makineler arasında taşıyın {#move-a-release-between-machines}

Arka plan servisi yapılandırmasında `releaseStore` ayarını yapılandırın ve kimlik bilgisini kasada saklayın. Aktarım komutları yapıt deposunu kullanır:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Bir çekme işlemi, alınan sürümü yerel olarak kullanıma sunmadan önce kontrol eder. `--root <dir>` yerel sürüm kök dizinini değiştirir. `push --repair`, bir deponun hasarlı olduğu tespit edildiğinde nesneleri yeniden yazar; bu açık bir onarım işlemidir.

### Derleme düğümünde özel S3 {#private-s3-on-a-build-node}

Tek bir S3 kovası, farklı makinelerdeki derleyicilere hizmet verebilir. Derleyiciler doğrudan erişebiliyorsa HTTPS uç noktasını kullanın. Loopback arayüzüne bağlı bir MinIO servisi için, depolama ana bilgisayarındaki derleyiciyi yerel uç noktasıyla yapılandırın. Diğer derleyicilerde, arka plan servisi yapılandırmasına aynı kovaya giden bir SSH rotası ekleyin. Omnitron, her aktarım için özel bir yönlendirme soketi açmak üzere Xec kullanır. CLI, derleme işleri ve Console aynı yapılandırmayı kullanır.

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

SSH servis hesabının yalnızca bildirilen sayısal loopback adresine ve bağlantı noktasına yerel yönlendirme yapması gerekir. Anahtarını yalnızca bu hedefle sınırlandırın. Kabuk oturumlarını, aracı yönlendirmesini, PTY'leri ve uzak yönlendirmeyi devre dışı bırakın. Şifrelenmiş bir özel anahtar, `ssh.passphrase` içinde bir kasa girdisi belirtebilir. Rotayı etkinleştirmeden önce, düğüm kaydı veya başka bir güvenilir kanal üzerinden SSH sunucusunun parmak izini doğrulayın. S3 anahtarı erişimi bağımsız olarak denetler. Bir yazıcının yetkisini kendi projesinin nesneleriyle sınırlandırın ve okuyuculara yalnızca doğrulanmış sürümleri almak için gereken erişimi verin.

Yapılandırılan hedefi görmek için `omnitron release preflight` komutunu çalıştırın veya **Releases → Build a release** ekranını açın. Bu inceleme yapılandırmayı okur. Gerçek teslimatı doğrulamak için kontrol edilmiş bir sürüm yayımlayın, bunu başka bir ana bilgisayarda çekin ve dizin SHA-256 özetini karşılaştırın. Kapalı bir SSH rotası aktarımı iptal eder. İşlemin tekrarlanması S3 dizinini kontrol eder. Rota yapılandırılmadığı sürece farklı makinelerdeki loopback uç noktaları ayrı servislere işaret eder. İsteğe bağlı SSH yapılandırmasını devreye almadan veya paylaşılan bir kovaya format 2 dizinleri yazmadan önce katılımcı tüm istemcileri yükseltin.

Paylaşılan bir depo için her projenin ön eki adına bağımsız yazıcı kimlik bilgileri, tüketicilerine ise salt okunur kimlik bilgileri tanımlayın. Yazıcılara kendi proje nesneleri üzerinde koşullu PUT ve GET yetkisi verin. Yönetici kimliğini depolama ana bilgisayarında tutun. Bir çalışma profili atamadan önce erişimi yapay bir sürümle doğrulayın. Bir okuyucu yazma girişiminde başarısız olmalı, bir derleyici başka bir projenin ön ekine yazamamalı ve bilinen bir dizine yapılan anonim GET isteği reddedilmelidir. Katılımcı her ana bilgisayarda yapılan bir çekme işleminden ve kesintiye uğramış bir aktarımdan sonra gerçek dizin özetini ve arşiv baytlarını karşılaştırın.

Yalnızca yönlendirme yapan bir OpenSSH hesabı `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` ve `MaxSessions 0` ayarlarını kullanabilir. Bu hesap için Unix soketi ve ters yönlendirmeyi, aracı yönlendirmesini, X11 ve PTY tahsisini devre dışı bırakın. Düğüm başına ayrı bir anahtar düzenleyin ve yetkilendirilmiş açık anahtarları hesap tarafından okunabilir hale getirin. Etkin `sshd -T -C` ilkesini onaylayın; izin verilen ve reddedilen birer hedefi deneyerek doğrulayın. SSH kimlik bilgilerini ve S3 kimlik bilgilerini ilgili düğüm kasalarında saklayın.

S3 sunucusunun koşullu yazma uyumluluğunun yanı sıra güvenlik desteğini de kontrol edin. Eylül 2025 tarihli arşivlenmiş MinIO Community imajı, satıcı güvenlik bülteninde belgelenen koşullar altında sahte imzasız son ek yazma işlemlerini kabul etmektedir. İzole edilmiş bir kova ve özel bir ağ, istek imzasını doğrulamaz. [MinIO güvenlik bülteni](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Kurtarılabilir yapıtları saklayın {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

`--yes` olmadan budama komutu neleri kaldıracağını raporlar. Uygulanan budama, en son dağıtım kayıtlarında adı geçen sürümleri korur. Bu geçmişe erişilemiyorsa veya kayıtlı bir sürümün kimliği yoksa, normal uygulanan budama işlemi reddedilir. Bu koruma mevcut işlem kimliğini doğrulamaz; silme işleminden önce kurtarma yapıtlarını açıkça saklayın ve bant dışı dağıtımları inceleyin.

Bir yapıtı saklamak kurtarmanın yalnızca bir parçasıdır. Önceki bir uygulamanın mevcut şemayla hâlâ uyumlu olması gerekir. Bkz. [Üretime hazırlık](../deployment/production-readiness.md).

## Proje aracı entegrasyonu {#project-tool-integration}

Uygulamaya özgü problar ve hesap araçları uygulama deposuna aittir. Omnitron düğüm aktarımını, dağıtım koordinasyonunu ve konteyner adreslerini sağlar.

Konteyner ortamı `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` ve `<PROJECT>_GATEWAY_CONTAINER` değişkenlerini kullanır. Ad alanı, noktalama işaretlerinin alt çizgiyle değiştirildiği ve büyük harfe çevrildiği kayıtlı proje adından gelir. Değerler, yığının gerçek konteyner ön ekini kullanır. Bu nedenle `sample` adlı bir proje, konteynerleri özel bir ön ek kullansa bile `SAMPLE_PG_CONTAINER` değişkenini alır.

Bu sözleşme, özel bir uygulamanın kimliğini çerçevenin bir parçası haline getirmeden bir entegrasyon test ortamı olarak kalmasını sağlar.

Operatör tarafındaki TypeScript araçları `@omnitron-dev/omnitron/operations` üzerinden `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` ve `StackInfrastructureManager` bileşenlerini içe aktarabilir. Bu bir sunucu/CLI giriş noktasıdır: bunu tarayıcı paketlerinin dışında tutun ve aktarım kimlik bilgilerini arka plan servisinin kasasında saklamasına izin verin. Dağıtımları çalıştırmak ve izlemek için olağan arayüz olarak standart CLI ve Console ardışık düzenleri kullanılmaya devam eder.

### Dağıtım alındısını doğrulayın {#deployment-target}

Bir Pipeline, bir derlemeyi hazırladıktan sonra başarıyla tamamlanabilir. Amaçlanan uygulamayı da etkinleştirip etkinleştirmediğini anlamak için kaydedilen hedefi ve yürütme alındısını ayrı ayrı kontrol edin. `@omnitron-dev/omnitron/deployment-target` içindeki yardımcılar üç soruyu yanıtlar.

| Soru | Kontrol |
| --- | --- |
| Bu amaçlanan rota mı? | `registeredDeploymentTarget`, yeniden deneme veya bağımlılık olmaksızın tek bir koşulsuz Xec adımından `OMNITRON_DEPLOYMENT_TARGET` değerini okur. Hedef; projeyi, yığını, düğüm kimliğini, operatör commit'ini, revizyonu ve yapıt özetini bağlar. Düğüm, adımla eşleşmelidir. |
| Bu gözden geçirilmiş istek miydi? | `matchesDeploymentRequest` çalıştırma ve Pipeline kimliklerini, beklenen tanım revizyonunu, hedefi ve isteğe bağlı inceleme özetini karşılaştırır. Parametreli bir çalıştırma geçerli kabul edilemez. |
| Etkinleştirme bildirildi mi? | `deploymentConfirmed`, çalıştırma ve tek Xec adımı için başarı, sıfır çıkış kodu ve yalnızca `status: "confirmed"` ile eşleşen `deployment` içeren son bir JSON satırı gerektirir. |

Kapsamlı keşfin ilk iki sonucunda `checkedDeploymentCatalog` kullanın. Kapsamı yok sayan eski denetleyicilerden gelen ilgisiz satırları reddeder. Kaydedilmiş bir rota herhangi bir yetki vermez. Mevcut işlem durumu için [çalışan sürüm](#understand-what-is-built-and-what-is-running) bölümünü izleyin.

## Komut referansı {#command-reference}

| Komut | Amaç |
| --- | --- |
| `omnitron release build <project>` | Sabitlenmiş proje ve çalışma zamanı commit'lerini derler |
| `omnitron release list` | Denetleyici yapıtlarını ve kayıtlı dağıtım geçmişini listeler |
| `omnitron release status <project>` | Yığın yerleşimini, işlem durumunu ve ayrı dağıtım geçmişini gözlemler |
| `omnitron release show <id>` | Commit'leri, kapıları ve yapıtları inceler |
| `omnitron release attest <id>` | Bir yığın için prob sonuçlarını kaydeder |
| `omnitron release push <id>` | Yapılandırılan yapıt deposuna yükler |
| `omnitron release pull <id>` | Depolanmış bir sürümü çeker ve doğrular |
| `omnitron release prune` | Saklama politikasını önizler veya uygular |

Tam seçenek kümesi için bir komutta `--help` parametresini kullanın.

## Çalışan sürüme zarar vermeden hazırlama {#prepare-without-damaging-the-running-release}

Uzak uygulama kurulumu, paket sürümü ve yapıt özetiyle (artifact digest) tanımlanan ayrı bir dizin kullanır. Bir paket sürümünü yeniden kurmak, o anda çalışan dizini temizlemez. Başarısız bir aktarım, arşiv doğrulaması veya hedef kontrolü, mevcut uygulama dosyalarını olduğu gibi bırakır. Denetlenmiş sürümler (checked releases), hedefe ulaştığında asla paket kurulumu yapmaz. Açıkça belirtilen eski geliştirme paketi (legacy development bundle) yolu ayrı kurulum ve motor kontrollerine sahiptir; reddedilen bir denetlenmiş sürüm için yedek bir yol değildir.

Kurulum makbuzu; değişmemiş uygulama SDK'sını ve yükünü, üretici ve tüketici kimliklerini, tam yürütme hedefini ve fiziksel sahip (owner) bağlamasını kaydeder. SDK baytları eşleşse bile başka bir sahibin makbuzunun yeniden kullanılması reddedilir. Hazırlık aşaması bir uygulama modülünü değerlendirmez. Kurulmuş bir girdi, önyükleme içebakışı (bootstrap introspection) veya betik yürütmesinden önce makbuz kontrolünden geçmelidir; eksik veya değiştirilmiş bir makbuz, onu sessizce bir geliştirme uygulamasına dönüştüremez.

Her düğüm için, yeni önyükleme tanımları yayınlanmadan önce seçilen tüm yapıtların başarıyla kurulması ve geçişlerinin (migration) tamamlanması gerekir. Hazırlıklardan biri başarısız olursa o düğümdeki hiçbir aday etkinleştirilmez. Daha önce başarılı olan geçişler halihazırda veritabanına işlenmiş (commit) olabilir: bu işlem uygulama veritabanları arasında tek bir atomik işlem (transaction) değildir. Geriye dönük uyumlu şema değişiklikleri ve doğrulanmış veritabanı yedekleri kullanın.

Yayınlama işlemi, seçili dağıtım dışındaki uygulamaların tanımlarını korur, açık konak-yükseltme (host-upgrade) sözleşmesinin sürüm yollarını kancalarını koruyarak günceller ve özel önyükleme dosyalarını atomik dosya değişimiyle yazar. Düğüm üzerindeki özel bir kayıt anlık görüntüsü (snapshot), yayınlama veya kayıt başarısızlığı sonrasında önceki yapılandırmanın geri yüklenmesini destekler. Çok dosyalı bir yayınlama kesintiye uğrayabilir; konak-yükseltme ön kontrolü (preflight) tutarsız yapılandırmayı reddeder. Yapılandırmanın geri yüklenmesi tek başına çalışan süreçlerin geri alındığını kanıtlamaz; uygulama sağlığını ve dağıtım sonucunu inceleyin.

### Çalışan çalışma kopyasının ilerisinden derleme {#published-source}

Temiz ve kayıtlı bir çalışma kopyasının A revizyonunda kalması gerekirken yayınlanan dalının (branch) B revizyonu için hazır olduğunu varsayalım. Tek bir `xec update stack-auto` işlemi için, ayrı bir özel politikada `builder` altına bir `publishedSource` nesnesi ekleyin. Bu nesne tam olarak üç alan alır.

| Alan | Gerekli kanıt |
| --- | --- |
| `localCommit` | A'nın tam SHA değeri. Alınan (checked-out) dal, yerel dal referansı ve HEAD birbiriyle uyuşmalıdır. |
| `commit` | A'dan türeyen farklı bir commit olan B'nin tam SHA değeri. Yerel uzak-izleme (remote-tracking) referansı ve uzak depo tarafından duyurulan dalın her ikisi de B'yi göstermelidir. |
| `remoteSha256` | Onaylanmış getirme (fetch) URL'sinin sondaki yeni satır karakteri olmadan küçük harfli SHA-256 özeti. Uzak deponun tek bir getirme URL'si ve bununla birebir aynı tek bir gönderme (push) URL'si olmalıdır. |

Başlatıcı (issuer), doğrulanan izleme referansından temiz bir anlık görüntü derler ve kayıtlı çalışma kopyası ile bağımlılıklarını olduğu gibi bırakır. Gönderimden (dispatch) önce revizyonlardan herhangi birinde veya uzak depoda yapılan bir değişiklik güncellemeyi engeller. İnceleme, hazırlık, etkinleştirme ve kaybolan bir yanıt sonrası mutabakat (reconciliation) işlemleri için aynı politikayı koruyun. Daha sonra dalda yapılan bir değişiklik, gönderilmiş bir işlemin çalışıp çalışmadığını size söyleyemez. Başka bir karar vermeden önce makbuzunu inceleyin.

Bu mod `--watch` seçeneğini dışlar. Yerel dalı izlemek için `publishedSource` alanını çıkarın. Bir backend devri (handoff) için, [geçmiş bağlama makbuzlarını](./backend-handoff.md#historical-mounts) ayrıca doğrulayın.

### Eski site trafik sunarken ağ geçidini hazırlama {#prepare-gateway}

Doğrudan bir ağ geçidi (direct gateway) için, **ilk** Files teslimatı sırasında hazırlama (staging) isteyin. İncelenmiş bir uygulama politikasına sahip derlenmiş bir denetleyici çalışma kopyasından, geçiş yapmadan önce sonucu incelemek için hazırlık aşamasında durun.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Hazırlık aşaması, özgün site canlı kalırken aday ağacı doğrular. Mevcut bir hazırlık, özgün girdilerini korur. Etkinleştirme sırasında `preserve` geçişi, çalışan altyapıyı ve incelenen kaynak ile hedef ağaçlarını kontrol eder. Geri dönüş (return) işlemi de seçilen nesli (generation) kontrol eder.

Sürüm mevcut bir OpenResty modülünü değiştiriyorsa, her iki eş (peer) de `--stage-gateway-lua` seçeneğini desteklemelidir. Bunu ilk hazırlıkta `--stage-direct-gateway` ile birlikte ekleyin. Bağlı (mounted) ağaçta yalnızca `0644` kipine sahip tek bir normal `lua/<name>.lua` dosyası değişebilir. Dizin, aynı ağ geçidi konteynerinde salt okunur (read-only) olarak bağlı kalmalıdır.

Bekletilen duraklama (retained stop) sırasında alıcı, bağlı baytları doğrular, yapılandırmayı test eder ve doğrulamanın ardından tek bir yeniden yüklemeye (reload) izin verir. Aynı ana süreç (master) altında kararlı yedek çalışan süreçlerin (workers) oluştuğunu gözlemlemelidir. Bir yanıt eksikse veya çalışan süreçler sapma gösteriyorsa, her iki derlemeyi, duraklama kaydını ve alıcı günlüğünü (journal) saklayın. Başka bir işlem yapmadan önce bu işlemin mutabakatını yapın. Yeniden yüklemeyi tekrarlamayın.

`omnitron fleet publish-assets` değişmez herkese açık varlıkları (immutable public assets) ayrı olarak korur. Bir düğüm kimliği (node ID) veya `--local` seçin ve sahip ile sabitlenmiş kaynak envanterlerini içeren `--request` parametresini sağlayın. Makbuz, eklenen ve yeniden kullanılan dosyaları raporlar. Bu sayede eski hash'lenmiş parçalar (chunks) bir geçiş boyunca tarayıcılar için erişilebilir kalabilir.

Dağıtım protokolü üç gizli alıcı komutu kullanır. `omnitron fleet stage-static` yüklenen bir ağacı doğrular, `omnitron fleet select-static` doğrudan seçiciyi kontrol eder veya değiştirir ve `omnitron fleet gateway-operation` onaylanmış bir yayınlamayı yürütür. Bu yardımcı komutları elle çağırmak yerine incelenmiş dağıtım iş akışını çalıştırın. Bkz. [konak yükseltme kılavuzu](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/HOST-UPGRADES.md).

### Sonraki arka plan hizmeti başlangıcını doğrulama {#verify-daemon-startup}

Kontrollü bir arka plan hizmeti (daemon) yükseltmesinden önce Omnitron, hizmet veren envanteri yeni bir arka plan hizmetinin diskten yükleyeceği yapılandırmayla karşılaştırır. Eksik uygulamalar veya güncel olmayan sürüm yolları, arka plan hizmeti durdurulmadan önce ön kontrolün (preflight) başarısız olmasına neden olur. Çatallanan (forked) bir arka plan hizmetinin gerçek Node yürütülebilir dosyası yakalanır ve konağın genel Node bağlantısını değiştirmeden kontrollü yeniden başlatma için yeniden kullanılır. Systemd yükseltmeleri, yakalanan birimin çalışma zamanı bağlamasını korur. Geri yükleme sonrasında uygulamaya özgü sağlık kontrolleri geçmelidir.

Çalışma zamanı olmayan yeni düğümler varsayılan olarak Node 22.23.4 kullanır. Mevcut çalışma zamanları bir dağıtım tarafından genel olarak değiştirilmez. Başka yazılımlar çalıştıran bir konağı yükseltirken uygulama motoru uyumluluğunu kontrol edin ve kapsamı açıkça belirlenmiş bir çalışma zamanı veya denetleyici (supervisor) yapılandırması kullanın.
