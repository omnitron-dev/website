---
id: "tr/omnitron/releases"
slug: "/tr/docs/omnitron/releases"
title: "Sürümler ve doğrulama"
description: "Sabitlenmiş proje ve çalışma zamanı commit'lerinden derleme alın, yapıtları doğrulayın, bir yığın üzerinde onaylayın ve kurtarma yolunu koruyun."
locale: "tr"
canonicalId: "omnitron/releases"
canonicalSha256: "d2c0f743769c5519"
---

# Sürümler ve doğrulama {#releases-and-verification}

`omnitron release`, bir yapıtı derlemeyi dağıtmaktan ayırır. Bir sürüm,
uygulamalarını derlemek için kullanılan **proje commit'ini** ve **Omnitron commit'ini**
kaydeder. Derleme temiz klonlarda çalışır; kapılarını, yapıtlarını ve manifest
dosyasını saklar.

## Yerel SDK geliştirme ve kayıt defteri dağıtımları {#local-sdk-development-and-registry-deployments}

Çalışma alanınız için [kayıt defterini yapılandırın](../getting-started/package-registry.md#project). Derleme çalıştırıcısına ayrı bir okuyucu verin. Bir sürüm oluşturmadan önce sabitlenmiş sürümlerin erişilebilir olduğunu doğrulayın.

pnpm kataloğunuzdaki tam platform sürümlerini ve ortaya çıkan kayıt defteri kilit
dosyasını commit'leyin. Yerel bir framework çalışma kopyasıyla `omnitron sdk init`,
tüketici deposu için küçük bir pnpm kancası hazırlar. Bu kancayı ve güncellenmiş
kilit dosyasını commit'leyin. Kurulu bağımlılıklarını değiştirmeden önce çalışma
ağacı uygulamalarını durdurun. Tüketici çalışma alanından:

```sh
omnitron sdk dev /work/framework --stack dev
```

Bu komut seçili paketleri derler ve çalışma alanı içe aktarıcıları genelinde
fiziksel çözümlenmelerini doğrular. `.omnitron/dev-sdk` altındaki özel bir
profil; normal kurulumlara, test komutlarına ve IDE'lere yerel geçersiz kılmaları
ve pnpm kilidini sağlar. Platformu düzenlerken komutu çalışır durumda tutun.
Kaynak değişikliklerini izler, başarılı derlemeleri bekler ve ardından adlandırılmış
yerel yığında izleme ilkesi etkin olan etkilenmiş çevrimiçi uygulamaları yeniler.
Bir Vite önyüzü, seçili paketlerin derlenmiş modüllerini kendi normal HMR yolu
üzerinden sunabilir. Uygulama yeniden yüklemesini kendiniz yönetmek için
`--stack` seçeneğini atlayın. Profili ayrı olarak kurmak için `--no-watch`
kullanın. `omnitron sdk dev --stack dev` ile devam edin. Kaydedilen seçim
kalıcıdır, ancak izleyici bir ön plan sürecidir: bu komut sonlandığında durur.

Seçimi değiştirmek öncelikle mevcut bağımlılık kurulumunu ve derleme çıktılarını
`OMNITRON_DEV_CACHE` içinde saklar. Bu kurtarma kopyası, uygulama veritabanı
yedeklerinden ayrıdır: `sdk recover` komutunun yeniden derleme veya başka bir
bağımlılık çözümlemesi yapmadan önceki SDK baytlarını birebir geri yüklemesini
sağlar. Önbelleği, bildirilen saklanan bayt miktarı için yeterli alana sahip
bir geliştirme birimine yerleştirin. Seçim zaten etkinken açık bir tek seferlik
yeniden derleme veya incelenmiş başlatma da bir kurtarma kopyası saklar. Bir
Turbo önbellek isabeti yine de çıktı dizinindeki dosyaları değiştirebilir.

Omnitron 0.4.13 sürümünden itibaren her SDK ilerleme satırı bir sonraki aşamayı
adlandırır ve toplam geçen sürenin yanında tamamlanan aşamanın süresini verir.
Envanter seçili dosyaları ölçer. Saklama aşaması bunları kopyalar ve kopyaları
denetler. Doğrulama aşaması özgün dosyaları yeniden denetler ve kurtarma
kanıtını kaydeder. Bildirilen MiB değeri bağımlılıkları ve üretilen çıktıları
kapsar.

Dosya okumaları, girdi denetimleri, alındı kaydı özeti hesaplama, arşiv doğrulama
ve bağımsız kopyalamalar sınırlı eşzamanlılıkla çalışır (paylaşılan hatlar
üzerinde paralel kardeş ağaç kopyaları, önemsiz olmayan ağaçlar için iptal
edilebilir işçi iş parçacığı özet hesaplaması ve kurulu framework arşiv doğrulaması
sırasında paylaşılan bir dosya tanımlayıcı bütçesi). İlerleme satırları,
tamamlanan normal dosyaları, sembolik bağlantıları ve mantıksal MiB miktarını
`retain` sırasında en fazla 2 saniyede bir ve `verify` aşamasında bir kez
bildirir (fiziksel disk kullanımını değil, atılan önbellek adayları ve klonlanmış
dosyalar dahil mantıksal baytları kapsar). Kanıt; içeriği, kip izinlerini ve
sembolik bağlantıları deterministik sırada kaydeder. Kopyalama başarısız olursa,
özel hazırlık dizini kaldırılmadan önce tüm etkin yazıcılar tamamlanır. Kurtarma,
dışarıdan yapılan düzenlemeleri veya sahipliği belirlenemeyen yarıda kesilmiş bir
yazma işlemini reddeder. Kurtarmadan önce kaynak tüketicilerini durdurun; bir
zaman aşımı, eski bir yazıcının durduğunun kanıtı değildir.

Kasıtlı olarak durdurulmuş bir çalışma ağacı yığını için önce son durdurmanın
altyapıyı koruduğunu doğrulayın. Durdurulmuş bu durum üzerinde yeni bir başlatma
incelemesi alın, ardından özetini SDK izleyicisine verin:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

İzleyici SDK'yı derler ve o durdurma için tek bir başlatma ister. İlk onaylanan
uygulama nesilleri SDK alındı kayıtlarını oluşturur. Yanıt kaybolursa, yeniden
denemeden önce bildirilen durumu inceleyin. Kendi HMR'sini yöneten uygulamalar
(`watch: false`) ayrı olarak bildirilir. Tek bir incelenmiş başlatma için
`--no-watch` ekleyin.

`omnitron --json sdk status` etkin kaynağı ve doğrulanmış içe aktarma sayısını
bildirir. Mevcut alındı kayıtlarını sahibin güncel nesillerine karşı denetlemek
için `--stack dev` ekleyin; buna, incelenmiş yerel çalışma zamanı hazırlığı
sırasında kaydedilen salt okunur `registrySdk` taban çizgisi üzerinden
doğrulanan kabul edilmiş `local-sync` çalışma zamanı güncelleme zincirleri de
dahildir (bu taban çizgisi, bağlı bir `registeredPath` sınırını fiziksel
`root` konumuna çözümler ve kurulum alındı kayıtlarını asla değiştirmez ya da
SDK seçimi/kurtarması için yetki vermez).
Dev SDK'yı kullanan uygulamaları durdurduktan sonra, proje kilit dosyasındaki
dağıtımla eşleşen komutu seçin.

| Proje dağıtımı | Geliştirmeden dönüş | Doğrulama |
| --- | --- | --- |
| npm paketleri | `omnitron sdk registry` | Kurulu sürümler ve SHA-512, dondurulmuş kayıt defteri kilit dosyasıyla eşleşir. |
| Commit'lenmiş SDK arşivleri | `omnitron sdk vendored` | Arşiv Git blob'ları, kilit dosyası özetleri, kurulu paket dosyaları ve geçişli framework bağımlılıkları eşleşir. |

Sürüm derlemeleri için bu girdiyi zorunlu kılmak üzere kök paket manifestindeki `omnitron.release.frameworkInput` alanını `"registry"` veya `"vendored"` olarak ayarlayın. Vendored bir sürüm için `--omni-commit` ile tam framework revizyonunu ve yeniden üretim için kaynak depoyu sağlayın. Derleyici, projeyi kurmadan önce arşivleri denetler. Bir dağıtım geçişi yarıda kesildiyse `omnitron sdk recover` kullanın.

## Bir yapıtı yeniden derleme {#rebuilding-an-artifact}

Hedefli bir derleme, daemon ile aynı yığın adlarını çözümler. Temiz çalışma
kopyasındaki kayıtlı dizinden `omnitron.stacks.json` dosyasını okur, ardından
ad çakışmalarında öncelik vererek ekosistem dosyasındaki bildirimleri uygular.
Yapıt seçimi, veritabanı taşıma programları ve ağ geçidi statik dosyaları bu
çözümlenmiş eşlemeyi kullanır. Geçersiz bir yığın dosyası derlemeyi durdurur.

Ekosistem yapılandırmasını içeren dizini kaydedin. Derleyici tüm depoyu seçilen
commit'te klonlar ve bu yapılandırmayı kayıtlı yolundan okur. Oradan başlayarak
depo köküne doğru en yakın commit'lenmiş `pnpm-lock.yaml` dosyasını bulur.
Bağımlılık kurulumu, çalışma alanı derlemeleri ve kapılar o kilit dosyasının
bulunduğu dizine aittir. İç içe geçmiş bir yapılandırma monorepo kilit dosyasını
paylaşabilir. Manifest, göreli yolunu `project.directory` alanında kaydeder.

Her önyükleme uygulamasının çalışma zamanı bağımlılığı olarak
`@omnitron-dev/titan` paketini bildirin. Paketleme sırasında derleyici, bunun
genel giriş noktasını kurulu uygulama grafiği içinde çözümler. Yalnızca bir üst
çalışma alanı tarafından sağlanan bir Titan bağımlılığı, bir arşiv yazılmadan
önce bu denetimde başarısız olur.

Depoya işlenmiş kilit dosyaları ve sabitlenmiş paket yöneticisi ile temiz proje
ve framework commit'lerinden derleyin. Temiz bir framework paketindeki derleme
zaman damgası commit zamanıdır; sürüm kaydı ise derlemenin fiilen ne zaman
çalıştığını kaydeder. Git meta verisi olmayan bir kaynak dışa aktarımı, derleme
damgası için tam Unix saniyesi cinsinden `SOURCE_DATE_EPOCH` sağlayabilir. CI,
bağımsız olarak derlenmiş ve paketlenmiş iki arşivin SHA-256 değerlerini
karşılaştırır ve dosya içeriğinin ya da çalıştırılabilir izinlerin değişmesinin
özeti değiştirdiğini doğrular.

Eşit arşiv özetleri teslim edilen baytları tanımlar. Tek başlarına çalışan bir
süreci tanımlamazlar veya macOS için derlenen yerel bağımlılıkların Linux'ta
çalışacağını kanıtlamazlar. Bir yığını denetlerken başlatma alındı kaydını ve
hedefin çalışma zamanını kullanın.

### Derleme depolamasını seçme {#choose-build-storage}

Yerel derleyici, sürüm kataloğu, yapıt incelemesi ve budama aynı
`OMNITRON_RELEASES_DIR` değişkenini kullanır. Bu değişken olmadan sürümler
`$OMNITRON_HOME/releases` (varsayılan: `~/.omnitron/releases`) altında tutulur.
Kaynak çalışma kopyalarını, kurulu derleme bağımlılıklarını, günlükleri ve
yapıtları ayrılmış bir diske yerleştirmek için bu değişkeni hem denetleyicinin
hem de CLI'nin ortamında ayarlayın.

Önce bağlanmış bir derleme diskinde dizinleri oluşturun. Örneğin:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Sürüm dizini mutlak bir yol olmalı ve halihazırda mevcut olmalıdır. Erişilemeyen
bir disk işlemi başarısız kılar; Omnitron yedek bir bağlama yolu oluşturmaz veya
sistem diskine geri dönmez. Geçici derleme çıktıları, işletim sisteminin geçici
kökü altında (macOS/Linux'ta `TMPDIR`, Windows'ta `TEMP`/`TMP`) benzersiz ve
özel bir dizin kullanır. Her alt süreç bu özel dizini alır; normal tamamlanma,
hata ve iptal durumlarında bu dizin kaldırılır. Derleme sürecinin ani
sonlanması geride geçici veriler bırakabilir. Testler Unix soketleri
oluşturduğunda geçici kök yolunu kısa tutun. `--keep-source` kaynak çalışma
kopyalarını saklar, ancak geçici dosyaları saklamaz.

Depolama seçimi ana makineye aittir. Derleme başına ortam geçersiz kılmaları bu
yolları değiştiremez. Dizini değiştirmek mevcut bir kataloğu taşımaz: yapıtlarını
ve kayıtlarını koruyun ve her türlü yer değişikliğini etkin derlemeler ve
dağıtımlarla koordine edin. Çalışan bir denetleyici aynı ayarı normal,
incelenmiş etkinleştirme yoluyla almalıdır.

### Ayrı bir çalışma kopyasını nitelendirme {#qualify-a-separate-working-copy}

Her çalışma kopyasında bağımlılıkları, proje tarafından sabitlenmiş Node hedefi
ve pnpm sürümünü kullanarak kurun. `verifyDepsBeforeRun: error` ayarını koruyun.
Başka bir çalışma kopyasının tüm `node_modules` dizinine verilen bir sembolik
bağlantı, o çalışma kopyasının çalışma alanı durumunu ve bağlantılarını da
yeniden kullanır; yalnızca kilit dosyalarının eşleşmesi bunu bu çalışma
kopyasının kurulumu yapmaz. Bunun yerine paket yöneticisinin
[içerik adresli deposunu](https://pnpm.io/symlinked-node-modules-structure)
paylaşın. Yeni bir çalışma kopyasında, projenin ilan edilmiş denetimlerini
normal şekilde çalıştırın:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Depo gerekli tüm paketleri zaten içeriyorsa kurulum için `--offline` kullanın.
Eksik bir paket, başarısız olmuş bir ön koşuldur. Kilit dosyasını, arşiv
bütünlüğü denetimlerini ve izin verilen derleme betiklerini bozulmadan koruyun.
Temel bir test ikilisini doğrudan çalıştırmak bir hatayı teşhis etmeye yardımcı
olabilir, ancak normal paket yöneticisi giriş noktasının geçtiğini kanıtlamaz.
Yerel bağımlılıklar seçilen Node, işletim sistemi ve mimariyle eşleşmelidir.

Çalışma kopyası denetimleri o çalıştırma sırasında mevcut olan dosyaları kapsar.
Bir sürüm için hedeflenen kaynağı commit'leyin ve mevcut derleyiciyi kullanın.
Bu derleyici yeni klonlar oluşturur, dondurulmuş kilit dosyasından kurulum yapar
ve ilan edilen kapıları ve yapıtları kaydeder. Vendored framework arşivleri için
tam kaynak revizyonlarını ve bunu içeren yerel bir depoyu sağlayın; derleyici
baytlarını yeniden üretir ve doğrular. Yeniden üretim, Turbo önbellek okumaları
devre dışı bırakılmış olarak herhangi bir yardımcı üretim/bildirim adımı dahil
framework'ün ilan ettiği `pnpm run build` komutunu çalıştırır. Bunun yerine
kısmi bir görev listesi kullanmaz. Uygulama kurulumu veya kapılar çalışmadan
önce sonuç, commit'lenmiş her arşivin SHA-512 değeriyle eşleşmelidir.
Yerel bir Git deposu desteklenen bir kaynaktır ve push gerektirmez.

Güncel SDK paket derlemeleri, derleyiciyi çalışma alanı kilit dosyasından
çözümler. Geçmiş bir SDK için, o revizyonun gerektirdiği derleme araçlarını
yalıtılmış derleyicinin `PATH` değişkeninde tutun. Derleme betikleri `npx`
çağırıyorsa, sabitlenmiş Node.js dağıtımıyla birlikte gelen npm CLI'yi dahil
edin. Tam sürümü nitelendirmeden önce paketin ilan edilen derlemesini aynı
imajda, aynı `PATH` ve ağ ilkesiyle çalıştırın. Tam derlemenin alındı kaydı,
ortaya çıkan yapıtları tanımlar.

Yalıtılmış bir denetleyici dizini, nitelendirme kayıtlarını ve çıktısını çalışan
bir denetleyicinin kayıt defterinin dışında tutar. Deneme için yeni bir dizin
oluşturun, daemon'ını durdurulmuş bırakın ve her iki komut için de aynı dizini
kullanın:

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
(sabitlenmiş commit'te normal bir Git blob'u olmalıdır) üzerinden ilan edin; asla
ikisini birden kullanmayın. İsteğe bağlı `omnitron.release.gateTimeoutMinutes`,
ilan edilen `omnitron.release.gates` adlarını tam dakika cinsinden sürelere
(`1..1440`, varsayılan `120` dakika, her `GateOutcome.timeoutMs` içinde
kaydedilir) eşler. Derleyici, kurulumdan sonra ve **her** kapı betiğinden önce
`package.json` kapı adlarını, zaman aşımlarını ve betik gövdelerini — ve
`scripts/gates.mjs` varlığını/türünü — sabitlenmiş Git commit'ine karşı doğrular;
böylece yaşam döngüsü kancaları checkout sonrasında kapı ilkesini değiştiremez.
İkisi de yoksa manifest `not-run` kaydeder; bir yapıt, testlerin geçtiğinin
kanıtı değildir. `OMNITRON_HOME` denetleyici durumunu yalıtır; test
veritabanlarını, uygulama portlarını veya harici servisleri yalıtmaz. Bunları
projenin denetimleri için ayrı olarak yapılandırın.

### Paket yöneticisi çözümleme semantiğini koruyun {#keep-package-manager-resolution-semantics}

Denetlenmiş bir sürüm, dondurulmuş kilit dosyasından (lockfile) kurulan üretim bağımlılık grafiğini korur. Derleme yeniden kullanımı, geçerli pnpm geçersiz kılma (override) kurallarını, bunların sırasını ve yerel geçersiz kılma arşivi içeriklerini özetler (hash). Bu nedenle sürüm nitelikli dosyalar, takma adlar (aliases), üst pakete özgü seçiciler ve bağımlılık kaldırma işlemleri, başka bir paket yöneticisinin kurallarına dönüştürülmeden aynı derleme kimliğine dahil olur. Aynı yoldaki arşiv baytlarının değiştirilmesi yeniden kullanımı geçersiz kılar; başka bir geçici yoldaki özdeş bir checkout ise geçersiz kılmaz. Yerel geçersiz kılma arşivleri seçili çalışma alanı (workspace) içinde kalmalı ve doğrulanmış baytlarını korumalıdır.

npm ile kurulabilir bir kaynak paketi (source bundle) farklı bir çıktıdır. Desteklediği geçersiz kılma biçimleri daha dardır. Özellikle pnpm'in `parent>child` sözdizimi yalnızca doğrudan alt bağımlılığı hedeflerken, iç içe geçmiş bir npm geçersiz kılması daha derin alt bağımlılıkları da etkiler. Omnitron, etkisini genişletmek yerine desteklenmeyen bir dönüştürmeyi reddeder. Sürüm nitelikli yerel arşivler de denetlenmiş sürüm yolunu gerektirir:

```bash
omnitron release build <project>
```

Bu işlem, seçili hedef için doğrulanmış kurulu grafiği paketler. Kaynak, kilit dosyası, arşiv veya çalışma zamanı kabul (admission) kontrollerini gevşetmez. Doğal [pnpm geçersiz kılma semantiğine](https://pnpm.io/settings/dependency-resolution#overrides) ve [npm paketi geçersiz kılma semantiğine](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) bakın.

### Depo kimliğini kimlik bilgilerinden ayrı tutun {#keep-repository-identity-separate-from-credentials}

Depo adresleri CLI, Console ve dışa aktarılan bildirimlerde (manifest) genel derleme kökeni (provenance) bilgisine dönüşür. Kimlik doğrulama için bir Git kimlik bilgisi yardımcısı (credential helper) veya SSH aracısı (SSH agent) kullanın. Sürüm derlemeleri, HTTP kullanıcı bilgisi, parola, sorgu parametreleri veya parça tanımlayıcıları (fragment) içeren uzak URL'leri, bu adresleri klonlamadan veya kaydetmeden önce reddeder. Sıradan SSH kullanıcı adları ve yerel depo yolları desteklenmeye devam eder.

Mevcut güvenli olmayan veya hatalı biçimlendirilmiş bir bildirim, güvenli bir ret nedeni ile birlikte **invalid manifest** (geçersiz bildirim) olarak raporlanır; tamamlanmamış bir derleme gibi sunulmaz. Katalog, gömülü üretici bildirimleri dahil olmak üzere bu bildirimin ham üst verilerini (metadata) gizler. Kabul denetimi, sabitlenmiş baytlarını değiştirmeden aynı kimlikleri kontrol eder. Doğrulanmış bir özgün bildirimi geri yükleyin veya kimlik bilgisi içermeyen bir uzak depo ile yeni bir sürüm oluşturun; seçilmiş bir bildirimi düzenlemek özetini (digest) geçersiz kılar.

### Bağımsız proje işlemleri {#independent-project-operations}

Bir proje ekibi CLI üzerinden veya Console içindeki **Releases → Build** bölümünden bir denetleyici derlemesi gönderebilir. Her ikisi de aynı Netron servisine gönderim yapar. Döndürülen iş kimliği (job ID), çalışmayı tüm istemciler genelinde tanımlar. İstemciyi kapatmak, işi denetleyici gözetiminde bırakır.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Kurulu araçları, derleme yuvalarını (build slots) ve yayınlama desteğini incelemek için `omnitron --json release preflight` komutunu çalıştırın. Console derleme iletişim kutusu aynı yetenekleri okur ve tek bir özel derleyiciye sahip eski denetleyicilere uyum sağlar. Farklı projeler eşzamanlı olarak derleme yapabilir. Yinelenen bir gönderim, mevcut iş kimliği ile reddedilir. İşi takip etmek veya iptal etmek için bu kimliği kullanın. Denetleyici varsayılan olarak en fazla iki derleme veya tek CPU'lu bir derleyicide bir derleme başlatır. Örnek yapılandırmasındaki `releaseBuildConcurrency` ayarını CPU, bellek, disk ve test servisi kapasitesine uygun olacak şekilde belirleyin. Ek projeler gönderim sırasına göre bekler. Kuyruktaki bir işi iptal etmek, kurulum veya yürütme öncesinde işi kaldırır. Çalışan her işin kendi kaynak dizini, günlükleri, süreç grupları ve iptal sinyali vardır.

Kuyruktaki ve çalışan işler projenin **Releases** görünümünde listelenir. Genel çalışma alanı, projeler genelindeki etkin işleri gösterir. Operatörler bir işi iptal edebilir. İzleyiciler (viewers) işin ilerleyişini inceleyebilir. Ortam geçersiz kılmaları yönetici erişimi gerektirir. İş geçmişi ortam adlarını saklar ancak değerlerini tutmaz. Denetleyici yeniden başlatıldıktan sonra, nihai bir bildirim sonucu kurtarır. Tamamlanmamış bir iş kesintiye uğramış (interrupted) olarak tanımlanır ve incelemeye açıktır. Yeniden denemek için yeni bir gönderim kullanın.

#### Nitelikli bir sürümü dağıtın {#deploy-a-qualified-release}

Node çalıştırılabilir dosyası, ABI ve libc dahil olmak üzere yürütme hedefiyle eşleşen bir makinede derleme yapın. Ön plan `release build` giriş noktası, çalışan bir denetleyici olmaksızın yalıtılmış CI derleyicilerini destekler. Yapılandırılmış, paylaşılan S3 uyumlu bir sürüm deposu, nitelikli sürümleri bir derleyici ile denetleyici arasında taşır. Dizin (index), tüm baytlar ulaştıktan sonra yayınlanır. Güncel yazıcılar her yükü (payload) SHA-256 ile adresler ve koşullu bir S3 PUT kullanarak format 2 dizini işler (commit). Aynı kimlik altında farklı derlemelere sahip eşzamanlı yayıncılar, kazanan yükün üzerine yazamaz. Aynı derlemenin eşzamanlı ölçümleri mevcut dizin ile birleştirilir. Okuyucular, sürümü kurmadan önce her yükü ve bildirimi doğrular.

Format 2 yazımlarını etkinleştirmeden önce paylaşılan bir depoya yayın yapan veya buradan çekim yapan denetleyicileri yükseltin. Güncel okuyucular format 1'i de kabul eder. Değiştirilmemiş eski bir dizin format 1'de kalır. İçeriğini güncellemek veya bir onarım başlatmak doğrulanmış bir format 2 anlık görüntüsü yayınlar. Halihazırda kurulu uygulamalar yerel seçimlerini kullanır. S3 uç noktası koşullu PUT işlemlerini ve güçlü ETag'leri desteklemelidir.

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

Denetleyici yapılandırılmış bir hedef bildirdiğinde **Releases → Build a release** ekranı **Publish verified build to shared store** seçeneğini sunar. Her iki istemci de aynı işi gönderir. Yayınlama, tüm kapılar (gates) geçildikten ve istenen yapıtlar (artifacts) derlendikten sonra başlar. Nihai alındı (receipt), dizin SHA-256 değerini içerir. Bir denetleyici yanıtı kaybederse, işi inceleyin ve tamamlanan derlemeyi uzlaştırmak için `release push <id>` komutunu kullanın. Yalıtılmış bir derleyici yine ön plan derlemesi çalıştırabilir ve denetlenmiş dizinini yapılandırılmış bir makineden `release push` ile yayınlayabilir.

**Releases → Deploy** ve yığının (stack) sürüm iletişim kutusu bir katalog seçimini veya tam bir sürüm kimliğini kabul eder. İlk kontrol salt okunurdur. **Fetch and verify**, eksik bir sürümü denetleyici kataloğuna aktarır ve hedef kabul denetimini yineler. Hazırlık aşaması, yerel bir yığın için kurulu arşivleri de aşamalandırır (stage). Aynı eksik sürümü isteyen farklı yığınlardaki operatörler indirmeyi paylaşır. Tamamlanmamış yerel bir dizin inceleme amacıyla olduğu gibi bırakılır. Açık bir `stack start --release` komutu yapılandırılmış deponun kendisinden veri çekebilir. Otomatik devam ettirme kurulu seçimi kullanır.

Başlatma sırasında etkileşimli CLI ve Console, seçili proje, yığın ve sürüm için değişen düğüm (node) ve uygulama gözlemlerini gösterir. Yürütme devam ederken iletişim kutusu yığını açabilir. Tamamlanmış bir aktarım veya erişilemeyen bir ilerleme akışı başlatma işlemini sonuçlandırmaz. Dağıtım sonrasında başlatma alındılarını ve uygulama hazırlık durumunu (readiness) inceleyin. Geri alma (rollback), aynı kabul ve başlatma işlemleri aracılığıyla önceki doğrulanmış sürümü kullanır. Bir migrasyon kalıcı verileri değiştirdiğinde veritabanı uyumluluğunu kontrol edin ve yığına özgü bir kurtarma noktası saklayın.

Derleme yuvaları ve dağıtım kiralamaları (deployment leases) farklı kaynakları korur. Ayrık düğümlerde projeler bağımsız olarak dağıtılır. Değişmez (immutable) dağıtımlar, paylaşılan bir düğümde tanımlanmış bir yazıcı için beş dakikaya kadar bekler. Yığın bildiriminde `settings.deploymentLeaseWaitSeconds` değerini 0 ile 1800 arasında ayarlayın. Sıfır değeri çekişmeyi (contention) anında raporlar. `stack progress` ve Console dağıtım görünümü, meşgul olan düğümü ve onu tutan yığını gösterir. Bekleme sırasında edinilen diğer düğümler serbest bırakılır. Çekişme sonrasında ilk değişiklikten önce yeni bir kabul denetimi yapılır. Çözümlenmemiş bir uzak komut inceleme gerektirir. Değişmez bir dağıtım için kiralamalarını edinebilmek amacıyla tüm hedef düğümlerin erişilebilir olması gerekir.

Kontrol düzlemi tasarımı, paylaşılan ana bilgisayarlar (hosts) için sahiplik sınırlarını ve hata senaryolarını açıklar. [Çok projeli dağıtım denetimi ve tasarımı](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrasyon kökenini inceleyin {#inspect-migration-provenance}

Bir uygulama yapıtı, sahibi olan Git paketini `artifacts[].packageSource` alanında kaydeder. `migrations` eşlemesi izlenen migrasyon dosyalarını tanımlar; `migrationPrograms` ise dosya adlarında `migrations` geçmeyen kayıt defterleri (registries) dahil olmak üzere açıkça bildirilen giriş modüllerini tanımlar.

Bildirilen her giriş, kaynak yolunu, Git blob'unu ve SHA-256 değerini; ayrıca gerçek paketlenmiş kapanıştan (packed closure) gelen derlenmiş yolu ve SHA-256 değerini kaydeder. Derleyici, dağıtımla aynı veritabanı sahipliğini ve yığın geçersiz kılmalarını kullanır. `--for <stack>` ile yalnızca o yığının bildirimlerini kaydeder. Seçili bir yığın olmadığında yapılandırılmış yığınları birleştirir ve çakışan bağlamaları reddeder. Uygulama veya migrasyon kodunu değerlendirmeden fiziksel dosyaları ve işlenmiş (committed) kaynak baytlarını doğrular.

Program kökeni, bir veritabanında hangi migrasyonların çalıştırıldığını kanıtlamaz ve içe aktarılan her kaynak dosyanın envanterini çıkarmaz. Bir migrasyon eklendiğinde kayıt defteri değişebilir; parmak izi, değişmez migrasyon dosyası eşlemesinden ayrıdır. Paylaşılan Kysera çalıştırıcısı, uygulanan migrasyon gövdelerini veritabanı geçmişiyle karşılaştırmaktan sorumlu olmaya devam eder. İçe aktarılan uygulamalar üreticinin kayıtlarını korur. Daha eski bir yapıttaki eksik kayıtlar **unknown** (bilinmiyor) anlamına gelir ve boş bir migrasyon dosyası eşlemesi, migrasyon programlarının yokluğunu kanıtlamaz.

### Bir arşivi çalıştırmadan inceleyin {#inspect-an-archive-without-running-it}

Araçların derlenmiş modülleri, yerel ikili dosyaları (native binaries) veya statik varlıkları çevrimdışı olarak incelemesi gerektiğinde genel `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın:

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

`trustedManifestSha256` değerini incelenen depodan bağımsız olarak, gözden geçirilmiş sürüm seçiminden edinin. Sonuç; tüketici yapıtını, özgün üreticisini ve hedefini, doğrulanmış kapanışı ve istenen her dosyanın boyutu ile SHA-256 değerini içerir. Varsayılan depo `releasesRoot` ile geçersiz kılınabilir.

İnceleme; sürüm yükleme, sınırlı açma (bounded extraction) ve tam kapanış doğrulaması mekanizmalarını yeniden kullanır. İnceleme makinesinden farklı bir hedefi kabul eder ve hiçbir zaman uygulama kodunu içe aktarmaz, bir sahip süreç başlatmaz veya kurulum kaydetmez. İstenen dosyalar fiziksel düzenli üyeler olmalıdır. Özetleme (hashing) akış halinde yapılır; `includeContents` dosya başına en fazla 4 MiB ve istek başına en fazla 16 MiB içerecek şekilde isteğe bağlı olarak etkinleştirilir. Başlatma girişine ek olarak en fazla 64 dosya istenebilir. Özel geçici (scratch) kopyalar hem başarı hem de başarısızlık durumunda silinir. Mevcut tam ağaç doğrulayıcısının kaynak sınırları geçerliliğini korur.

Bu işlem; dağıtım iznini, geçilmiş sürüm kapılarını, uygulama davranışını veya migrasyon güvenliğini değil, güvenilen bildirime karşı bütünlüğü kanıtlar. Kayıtlı bir derlenmiş başlatma, kapanış veya hedef içermeyen eski bir arşiv reddedilir. Paylaşılan yükleyici seçili sürümdeki tüm arşivleri doğrular; dolayısıyla eksik veya bozuk bir kardeş yapıt da incelemenin reddedilmesine yol açar.

### Yürütme hedefini eşleştirin {#match-the-execution-target}

Doğrulanmış bir uygulama arşivi; derlenmiş kodunu, üretim bağımlılıklarını, kurulu isteğe bağlı paketlerini ve çözümlenmiş eş bağımlılıklarını (peers) içerir. Arşivi hedef işletim sistemi, mimari, Node ikili dosyası ve libc ile derleyin. `omnitron release show <release>` komutu ve **Releases → Built with** alanı hedefi gösterir. Daha eski bildirimler *Target not recorded* ifadesini görüntüler. JSON çıktısı ayrıca Node yürütülebilir dosyasının özetini (digest) de içerir.

Uygulama, kendi tam SDK'sının ve önyükleme (bootstrap) bağdaştırıcısının sahibidir. Yerel ve uzak kurulum, aynı arşivlenmiş bağımlılık grafiğini korur: paket baytları, eş bağımlılıklar (peers), isteğe bağlı bağımlılıklar ve modül kimlikleri derleme tarafından kabul edilenlerle aynı kalır. Bağımsız olarak güncellenen bir sahip (owner), süreç denetimini ve tam olarak ilgili Node yürütülebilir dosyasını sağlar; uygulamanın Titan veya Omnitron paketlerini değiştirmez. Uygulama SDK commit'i ile sahip commit'i ayrı kimliklerdir ve farklılık gösterebilir.

Her iki yol da aynı sınırlı arşiv çıkarma ve kapanış (closure) doğrulamasını kullanır. Yürütmeden önce arşiv özetini (digest) ve boyutunu, derlenmiş başlatma giriş noktasını, özel paket grafiğini, eksiksiz yükü (payload), hedefi ve izin verilen Node seçeneklerini doğrularlar. Doğrulanmış teslimat, bağımlılık kurmadan veya grafiği yeniden bağlamadan çevrimdışı çalışır. Bir uyuşmazlık durumunda işlem nedenini belirterek reddedilir; kurulu bir arşivi değiştirmek yerine gereken hedef için yeniden derleyin veya bildirilen girdiyi onarın.

Uzak kabul (admission) ve doğrulanmış teslimat, aynı kimliği doğrulanmış yerel (native) sahip yoklamasını (probe) kullanır. Bu yoklama; kayıtlı denetleyiciyi (supervisor), canlı süreci, mühürlü çalışma zamanını ve özel Netron yerleşik yürütme protokolü 1'i doğrular. Yoklama, hedefi denetleyiciden (controller) ve SSH oturum açma kabuğundan bağımsız olarak sahibin gerçek Node yürütülebilir dosyasıyla ölçer. Kabul aşaması platform, mimari, Node sürümü, yerel ABI, yürütülebilir dosya SHA-256 değeri ve libc bilgilerini her bir yapıtın (artifact) üreticisiyle karşılaştırır. Eşleşen bir çerçeve (framework) commit'i bu kanıtın yerini tutamaz; farklı çerçeve commit'leri geçerlidir.

Alıcı arka uç (backend), çıkarıcıyı kendi onaylanmış (attested) çalışma zamanından sağlar; sahip ise yürütme bağlamasını (binding) sağlar. Teslimat, kayıt ve başlatma öncesinde sahip kimliği (owner ID), PID ve denetleyici dönemi (controller epoch) denetlenir. Bilinmeyen bir protokol, bağımlı (coupled) bir artalan süreci (daemon) veya değişmiş bir yetki (grant) işlemi reddeder. Bu denetimler mevcut rol ve alıcı yalıtımı (recipient-fencing) gereksinimlerini korur; düğümler arasında bir işlem (transaction) niteliği taşımazlar. Daha eski bir sahip, daha yeni başlatma makbuzu (launch-receipt) yetenekleri talep etmeden uygulamasının kendi uyumlu SDK'sını çalıştırabilir.

İsteğe bağlı `NODE_OPTIONS=--max-old-space-size=<MiB>` ayarı arşivde kaydedilen değerle eşleşmelidir. Ek modül yolları, yükleyiciler (loaders) ve ön yüklemeler (preloads) onaylanamaz. Başlatmanın ardından sahip; uygulama giriş noktasını, çalışma zamanını ve kurulu dosya ağacını doğrular. Başlatma makbuzu (launch receipt), CLI ve Console'un teslimat geçmişini bir sürecin fiilen çalıştırdığı sürümden ayırt etmesini sağlar.

### Kayıp bir yanıtın ardından uzak başlatmayı yorumlayın {#remote-start-evidence}

Kesintiye uğrayan bir bağlantı iki ayrı soru bırakır: Alıcı düğüm uygulamayı başlattı mı? Denetleyici hangi sürümün çalıştığını doğrulayabilir mi? Bir başlatmayı yinelemeden önce alıcının başlatma makbuzunu, çevrimiçi uygulama sayısını ve uygulama sağlığını kontrol edin.

Bir SSH yanıtı kaybolduktan sonra denetleyici, alıcının kapsamlı (scoped) tanılama bilgisini okuyabilir. Bekleyen bir sonucu, zaman aşımını, kaybolan bir artalan süreci (daemon) bağlantısını ve değişmiş bir yapılandırmayı birbirinden ayırt eder. Kısmi bir başlatma, çevrimiçi uygulamaların sayısını içerebilir. Ham CLI çıktısı alıcı düğümde kalır.

Tamamlanmamış tek denetimler ilk Docker sağlık yoklamaları (health probes) olduğunda sağlama (provisioning) iki dakikaya kadar bekleyebilir. Uygulama kurulumundan önce aynı kapsayıcı (container) kimliklerini ve eksiksiz sağlama sonucunu denetler.

### Yerel bir yığını sabitleyin {#pin-a-local-stack}

Yerel bir yığın (stack), uygulama kodunu geliştirici çalışma kopyasından (checkout) ayrı tutabilir. Seçilen sürüm, gelecekteki başlatmalar için kullanılacak arşivi ve bildirimi (manifest) tanımlar. Kayıtlı projenin yapılandırması çalışma dizinlerini, ortamı, veri konumlarını ve altyapıyı sağlamaya devam eder. Hiçbir zaman bir sürüm seçmemiş olan bir yığın, çalışma ağacından (working tree) başlatılmaya devam eder.

Kabul (admission) aşaması, yapılandırmanın kaynak girdilerini sürüm commit'i ile karşılaştırır. Göreli içe aktarmalar (relative imports) aynı depo içindeki herhangi bir yerdeki kardeş yapılandırmalara veya paylaşılan dosyalara ulaşabilir; bu dosyalar ve gönderilen yapılandırma dizinleri denetime dahil edilir. Kullanılan bir sembolik bağlantı ve çözümlenen hedefi birlikte denetime katılır: yalnızca bağlantıyı değiştirmek, o anki baytları aynı olan başka bir yapılandırmayı sessizce seçemez. Dizin yollarındaki bağlantılar dahil olmak üzere kullanılan her bağlantı izlenmelidir (tracked); çözümlenen hedefi aynı depo içinde kalmalı ve yoksayılan (ignored) bir kaynak girdisi olmamalıdır. Aynı kurallar gönderilen yapılandırma dosyaları tarafından kullanılan bağlantıları da kapsar. İzlenmeyen veya depo dışına taşan bağlantılar, yoksayılan hedefler, depo dışından içe aktarılan kodlar ve kendi doğrulanmış bağlaması (binding) olmayan bir Git alt modülü içindeki kaynaklar kabulü reddeder.

Bir girdi envanteri (input-inventory) hatası hazırlığı durdurur; denetlenen dosya kümesini sessizce daraltmaz. Yapılandırma tarafından açıkça okunan makineye yerel gizli anahtarlar (secrets) gibi sıradan yoksayılan çalışma zamanı dosyaları, baytları sürüm commit'ine göre doğrulanmayan çalışma zamanı girdileri olarak kalır. Bu istisna, yoksayılan içe aktarılmış kodu veya kullanılan bir sembolik bağlantının yoksayılan hedefini kabul edilebilir kılmaz. Bir kaynak makbuzu (source receipt), güvenilen yapılandırma kodunun okuyabileceği her harici dosyayı veya hizmeti onaylamaz.

1. Proje sürümünü yerel yürütme hedefi için derleyin. Her uygulamanın paketlenmiş bir giriş noktasına ve eksiksiz bir üretim bağımlılık grafiğine ihtiyacı vardır. Önyükleme (bootstrap) uygulamaları kendi uyumlu Titan ve Omnitron bağdaştırıcılarını çözümlemelidir. Varsayılan olarak paketlenmiş önyükleme dosyası `dist/bootstrap.js` konumundadır. Paketi içinde farklı bir derlenmiş JavaScript dosyası seçmek için uygulamanın `releaseEntry` ayarını belirleyin.
2. `omnitron --json stack prepare-release <project> <stack> <release>` komutunu çalıştırın. Hazırlık aşaması arşivleri doğrular ve onları özel bir dizine hazırlar (stage). Yığın trafik sunarken çalıştırılabilir. Başarılı bir hazırlık `prepared: true`, `ok: false`, `state: "requires-stop"` bildirebilir. Dosyalar hazırdır, ancak etkin uygulamalar hala önceki kodu kullanmaktadır. Bağımsız sahipli yerel bir yığın için `declarations: "refresh-required"` ifadesi, denetleyicinin korumayı (preservation) gözden geçirebilmesi için önce bu aday sürümden bildirimlere (declarations) ihtiyaç duyduğu anlamına gelir. Bir yönetici, mevcut dağıtım hizmet verirken `omnitron topology refresh <project> <stack> --release <release>` komutunu çalıştırır. Uygulama bazındaki yakalama (capture) hatalarını inceleyin. Kabulü (admission) yeniden denetleyin ve durdurmayı zamanlamadan önce gerçek kaynakları gözden geçirmek için `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` komutunu çalıştırın. Durdurma gerektiren bir yerleşim (placement) bu durumu bildirmeye devam eder.
3. `omnitron --json stack status <project> <stack>` çıktısından mevcut seçimi kaydedin ve bir uygulama bakım penceresi üzerinde mutabık kalın. Veritabanlarını ve diğer yığın kapsayıcılarını çalışır durumda tutmak için `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` komutunu inceleyin, ardından aynı modu `--review <digest>` ile yürütün. Bu işlem uygulamaları durdurur, otomatik sürdürmeyi devre dışı bırakır ve altyapı sahipliği ile seçilen sürümü korur. İlerlemeden önce her durdurma makbuzunu (stop receipt) doğrulayın. Yalnızca gözden geçirilen plan kapsayıcı kaldırmayı içeriyorsa `--keep-infrastructure` seçeneğini çıkarın. Kurtarma için önceki sürümü veya çalışma ağacını kullanılabilir durumda tutun.
4. `omnitron stack start <project> <stack> --release <release>` komutunu çalıştırın. Uygulama hazırlığını ve kaynağa özgü sağlık denetimlerini doğrulayın. Denetleyici kurtarması da dahil olmak üzere sonraki yalın bir başlatma aynı bildirimi (manifest) seçer. Proje yeniden yüklemeleri fiziksel sürüm girişini korur.

Denetleyici, seçilen kimliği (ID) ve bildirim SHA-256 değerini SQLite içinde saklar. Sahip (owner), tanımları değişirken uygulamaları yalıtılmış (fenced) halde tutar. Geçiş sırasında sahip bir onay (acknowledgement) kaybederse, işlemi tamamlamak için açık bir başlatma komutu vermeden önce yığını inceleyin. Değişmiş veya eksik sürüm içerikleri başlatmayı engeller.

Denetleyici çökme kurtarmasını test etmeden önce yeni nesil için `execution.recovery.status` değerinin `ready` olduğunu kontrol edin. Bir uygulamayı durdurmak veya başlatmak önceki sertifikayı geçersiz kılar. Bir sonraki sertifikadan önce meydana gelen bir çökme, yerleşik (resident) sahibin uygulamalarına hizmet vermeye devam etmesine ve denetleyicinin (supervisor) mutabakat (reconciliation) beklemesine neden olur. Bkz. [Arka uç çökmesinden sonra kurtarma](./backend-handoff.md#recovery-after-a-backend-crash).

Geri almak (roll back) için etkilenen uygulamaların durduğunu doğrulayın ve aynı başlatma komutunu önceki sürüm kimliğiyle çalıştırın. Özgün kaynak çalışma ağacıysa `omnitron stack start <project> <stack> --working-tree` komutunu kullanın. Bu seçim sonraki yeniden başlatmaları etkiler. Kesinti süresi boyunca gerçekleşen veritabanı geçişleri (migrations), harici yazma işlemleri ve gelen olaylar için kendi uyumluluk ve kurtarma planları gerekir. Kod geri alma işlemi bu verileri geri yüklemez.

Yerel bir sabitleme, macOS veya Linux üzerinde bağlı bir bağımsız yürütme sahibi (independent execution owner) ve derleme zamanında kaydedilmiş Node yürütülebilir dosyası özetini (digest) gerektirir. Başka bir denetleyiciye ait bir tahsis (allocation), sürümünü o denetleyiciden alır. Değiştirilebilir bir çalışma ağacı statik dizinine hizmet veren yerel bir ağ geçidi (gateway) bu sürüm seçimini kullanamaz. Arşiv dışındaki bir betiğe veya sembolik bağlantıya dayanan bir uygulama, sabitlenebilmesi için önce bu bağımlılığı paketlemelidir.

### Yerel bir yığının uygulamalarını değiştirme {#changing-a-local-stacks-applications}

Yerel bir yığına uygulama eklendiğinde veya yığından uygulama kaldırıldığında aynı sürüm hazırlama, gözden geçirilmiş durdurma ve açıkça başlatma adımlarını uygulayın. Sabitlenmemiş (unpinned) bir geliştirme yığını, kayıtlı yapılandırmasıyla aynı sahip (owner) sözleşmesini kullanır. Sahibin `stoppedStackReconciliation@1` yeteneğini bildirmesi gerekir. CLI üzerindeki `stack prepare-release` komutu ve Console'daki sürüm kabul ekranı, korunan kayıtlardan hangilerinin kullanımdan kaldırılacağını gösterir. Daha eski bir sahip, seçili sürüm değişmeden önce gereken sahip yükseltmesini raporlar.

1. Önceki yapılandırmayı, sürümü ve veri kurtarma planını saklayın. İçe aktarılan uygulamalar için eksiksiz üretici arşivleri de dahil olmak üzere yeni yapılandırmayı ve sürümü hazırlayın. Paylaşılan bir worker'ın yalnızca betik özeti (script hash), içe aktardığı SDK'yı sabitlemez.
2. **Eski yığının tamamı** için durdurma işlemini gözden geçirip tamamlayın. Korunan envanter, hedef yapılandırmadan halihazırda kaldırılmış uygulamaları da içerir. Veritabanlarının ve diğer konteynerlerin kalması gerektiğinde `--keep-infrastructure` bayrağını kullanın.
3. Yeni sürümü açıkça başlatın. Sahip, durdurulmuş tam nesilleri (generations) doğrular, geçersiz hale gelmiş kaynak izleyicilerini (watches) sonlandırır, korunan tanımları günceller ve hedef grafiğin dışında kalan kayıtları kullanımdan kaldırır. Ardından olağan bağımlılık sırasına göre başlatmayı kabul eder. Günlükler, yapıtlar (artifacts) ve altyapı korunur.
4. Her uygulamanın gözlemlenen sürümünü ve sağlık durumunu doğrulayın. Bir denetleyici (controller) kesintisinden sonra gerçek sahip durumunu inceleyin ve seçili başlatma işlemini açıkça yeniden deneyin. Soğuk kurtarma (cold recovery) aynı SQLite seçimini okur. Önyükleme (boot) ve otomatik devam etme, korunan uygulamaları kendi başına asla kaldırmaz.

Geri alma (rollback) için mevcut yığını durdurun, önceki yapılandırmayı geri yükleyin ve önceki sürümü açıkça seçin. Daha önce kullanımdan kaldırılmış kayıtlar, söz konusu orijinal mühürlü yapıtlardan yeniden oluşturulur. Güncelliğini yitirmiş bir plan, doğrulanmamış bir süreç çıkışı, tamamlanmamış bir işlem veya başarısız olmuş bir kalıcı yazma işlemi geçişi engeller; başarılı bir kaldırma olarak değerlendirilmez.

Böylece ayrı bir geliştirme yığını HMR sağlarken, paylaşılan hizmetler yığını kendi mühürlü üretici grafiğini koruyabilir. Mevcut bir karma yığını bölmek için yine de o eski yığına ait tüm uygulamaların gözden geçirilmiş bir durdurma işlemiyle durdurulması gerekir. Bu yaklaşım, uygulama bazında kalıcı genel durdurma veya kaynak seçimi sağlamaz ve etkilediği paylaşılan hizmetleri gözden geçirmeden tüm yığını kapsayan bir geçişi güvenli hale getirmez.

### Geliştirme modu ve seçili bir sürüm {#development-mode-and-a-selected-release}

Yerel bir yığın, kayıtlı çalışma ağacından (working tree) ya da seçili bir sürümden çalıştırılabilir. Yerel bir ana makine (host), `cwd` olarak kullanılan bir proje çalışma kopyası (checkout) ve `watch: true` ayarı, çalışan kodun o çalışma kopyasından geldiği anlamına gelmez. Her uygulamanın gözlemlenen sürüm kimliğini ve giriş noktasını inceleyin. Paketlenmiş statik bir web sunucusu Vite çalıştırmaz veya HMR sağlamaz; çalışma kopyasını düzenlemek o sunucuyu güncelleyemez.

Mevcut kalıcı seçim **tüm yığın** için geçerlidir. `stack start --working-tree` komutu, yığındaki tüm uygulamaların sonraki başlatmalarını değiştirir ve o yığın için gözden geçirilmiş bir durdurma gerektirir. `project reread` ise seçili bir sürümü korur. Şu anda çalışma ağacı ile sürüm kodu arasında uygulama bazında kalıcı bir geçiş mekanizması yoktur. Böyle bir geçişi simüle etmek için kurulu bir yükü (payload) değiştirmeyin veya bir sahip girişini özel olarak yeniden tanımlamayın: bu işlem seçimi atlar ve kurtarma sırasında kaybolabilir.

Güvenilir bir uygulama bazlı geçiş; başlatma, yeniden okuma ve tanılama aşamalarında kalıcı hale getirilmiş aynı kaynak seçiminin yanı sıra yalnızca seçilen uygulamaları kapsayan bir sahip geçişi gerektirir. Diğer süreç kimliklerini korumalı, bir denetleyici kesintisinden etkilenmemeli ve geri alma için önceki kaynağı saklamalıdır. Bu sözleşme uygulanıp doğrulanana kadar, paylaşılan bilimsel veya üretim hizmetleri içeren bir yığın, ön yüz (frontend) düzeltmesi amacıyla geliştirme moduna geçirilmemelidir.

### Başka bir projedeki uygulamayı kullanma {#use-an-application-from-another-project}

Bir tüketici (consumer), bağımsız olarak derlenmiş bir üretici (producer) sürümünden tek bir uygulamayı sabitleyebilir. Üretici sürümünün denetleyici sürüm deposunda zaten mevcut olması gerekir. `omnitron --json release show <release-id>` komutuyla kimliğini ve tam `manifestSha256` değerini alın; Console aynı özet değerini **Releases → Built with → Manifest SHA-256** altında gösterir. Her iki değeri de tüketici yapılandırmasına kaydedin:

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

Tüketiciyi olağan `omnitron release build` komutuyla derleyin. Bu komut üretici kapılarını (gates), arşiv boyutunu ve özetini, dondurulmuş girişi, paket kaynağını ve yürütme hedefini denetler. Bu kayıtlara sahip olmayan eski bir arşiv içe aktarılamaz. Bir tüketici takma adı (alias), uygulamanın kendi yığınındaki adını değiştirir; arşivi yeniden derlemez veya üreticinin SDK'sını değiştirmez. Tüketici, tam üretici bildirim (manifest) baytlarını ve arşivini taşır; dolayısıyla bağımsız üretici sürümü daha sonra depodan kaldırılsa bile kendi kendine yeterli kalır. İç içe aktarmalar, her üretici referansını ve bağımsız kapı sonuçlarını korur.

**Releases → Artifacts** bölümünde bir uygulamanın kaynağını genişleterek üretici deposunu ve commit'ini, SDK commit'ini, hedefini ve bildirim zincirini görebilirsiniz. CLI metin ve JSON çıktıları uygulama bazında aynı köken bilgilerini gösterir. Tüketicinin üst düzey kaynak alanları hâlâ kendi derlemesini tanımlar. Bunlar kaydedilmiş derleme girdileridir; güncel başlatma gözlemleri **Deployment state** bölümünde kalır.

İçe aktarılan uygulamalar şu anda doğrulanmış **yerel** sürüm kurulumunu kullanır. Tüketici sürümünü yukarıda açıklandığı şekilde hazırlayın ve seçin. Üreticinin Node çalıştırılabilir dosyası, ABI'si ve platformu yerel yürütme sahibiyle eşleşmeli; kendi bağdaştırıcısı (adapter) ve bağımlılıkları arşiv içinde kalmalıdır. Varsayılan çalışma dizini kurulu pakettir. Açıkça belirtilen bir `cwd`, harici değiştirilebilir verileri işaret edebilir; ancak bir geliştirme çalışma kopyasından çalışma zamanı kodu veya bağımlılıkları yeniden dahil etmemelidir. Bir `releaseFrom` girdisi ayrıca `bootstrap`, `script`, `releaseEntry`, `releaseRoot` alanlarını geçersiz kılamaz veya bir izleyici (watcher) etkinleştiremez.

Hazırlık aşaması, üretici önyüklemesini (bootstrap) çalıştırmadan kodu doğrular. Ön koşul ve topoloji ayrıntıları, bildirimi olağan uygulama yaşam döngüsü üzerinden erişilebilir olana kadar bilinmez; çözümlenemeyen bir içe aktarma açıkça raporlanır. Seçili bir sürüm değiştirilirken, geçiş (migration) denetimleri gerçek üretici paketini ve mevcut geçiş dosyalarını karşılaştırır. Önceki köken bilgisinin eksik olması veya uygulanmış geçişlerin değişmiş olması güncellemeyi engeller.

İçe aktarılan bir uygulamanın uzak (remote) dağıtımı, kaynak sağlama (provisioning) veya kayıt değişiklikleri yapılmadan önce reddedilir. Bunun için üretici tarafından yakalanmış dağıtım bildirimleri ve uyumlu bir uzak sahip gerekir; yerel bir içe aktarma bu yetenekleri kazandırmaz. Daha eski yerel sahipler doğrulanmış paketi çalıştırabilir ancak herhangi bir başlatma makbuzu (launch receipt) raporlamayabilir. Seçili sürüm ve incelenen dosyalar yararlı kanıtlar olmaya devam eder, ancak ikisi de doğrulanmış güncel bir süreç kimliği olarak sunulmaz.

### Yerel bir Docker hizmetinde sürüm yapıtı bağlama {#mount-a-release-artifact-in-a-local-docker-service}

Bir ağ geçidi (gateway) gibi bir hizmet, uygulama yapıtı içinde gönderilen dosyalara ihtiyaç duyduğunda `infrastructure.artifactVolumes` ayarını kullanın. Örneğin bir ağ geçidi, `web` adlı sabitlenmiş bir uygulamanın `dist/public` dizinini sunabilir:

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

`web` uygulamasını `apps` içinde bildirin. Dosyalarını ağ geçidi sunuyorsa ve yığının bir web süreci başlatmaması gerekiyorsa `enabled: false` olarak ayarlayın. Sürüm derleyicisi referans verilen yapıtı dahil eder, bağlama (mount) bildirimini denetler ve bildirilen geçiş programlarını kaydeder. İlk tüketici sürümünü derlemek için çalışan bir yığın veya mevcut bir tüketici kurulumu gerekmez.

Yığını başlatmadan önce tüketici sürümünü hazırlayın ve seçin. Omnitron kurulu yükü doğrular ve dizinini `target` konumuna salt okunur olarak bağlar. CLI ve Console'daki yığın tanılaması, hâlâ seçim bekleyen uygulamayı, hizmeti ve hedefi adlandırır. Topoloji, yapıtı kurulmadan önce bile bildirilen hizmeti gösterebilir.

### Çalışan uygulamanın kökenini okuma {#read-the-executing-applications-origin}

Paketlenmiş bir uygulama, kalıcı çıktısını başlatılması için kabul edilen baytlarla ilişkilendirmek üzere genel `@omnitron-dev/omnitron/runtime` giriş noktasını kullanabilir. Olağan Omnitron önyüklemesi, erken (eager) sağlayıcılar başlatılmadan önce Titan bağımlılık enjeksiyonu aracılığıyla `RUNTIME_CONTEXT` değerini sağlar. Bu, Titan'ın kendisine Omnitron bağımlılığı eklemez.

`InstalledRuntimeContext` iki açık duruma sahiptir:

| Durum | Anlamı | Uygulama davranışı |
| --- | --- | --- |
| `verified` | Derlenmiş giriş, kurulu yük, SDK bağlaması (binding), Node çalıştırılabilir dosyası ve izin verilen seçenekler özel kurulum makbuzuyla eşleşir. | Üretici ve tüketici kimliğini yeni çıktıyla birlikte kaydedin. |
| `unavailable` | Geliştirme ortamı veya eski bir kurulum uyumlu bir köken sözleşmesine sahip değildir. | Bilinmeyen köken (provenance) bildirin veya bunu gerektiren işlemi reddedin. |

Hatalı biçimlendirilmiş üst veri, değişmiş bir yük veya uyuşmayan bir çalışma zamanı `RuntimeOriginVerificationError` hatası fırlatır. Bu hatalar hiçbir zaman `unavailable` bağlamına dönüşmez. Doğrulanmış önyükleme alt süreçleri, derlenmiş modülleri denetlenmiş aynı kurulumdan yüklemelidir. Çalışma ağacı geliştirme modu ise olağan yükleme yolunu korur.

Doğrulanmış bağlam; `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` ve `observedAt` alanlarını içerir. İçe aktarılan yapıtlar; orijinal üreticinin sürümünü, bildirimini, arşivini, proje commit'ini ve SDK commit'ini korur. Tüketici ise seçili sürümü ve uygulama takma adını ayrı olarak kaydeder. Yerel hazırlık ve uzak makbuz üretimi aynı köken eşlemesini kullanır. Uyumlu bir sahip bir tüketici bağlamasını doğruladığında, CLI ve Console uygulamalarını o seçili sürüm altında gruplar ve genişletilmiş kanıtlarda her bir orijinal üreticiyi korur. Bu sayede tek bir tüketici sürümü içindeki farklı üreticiler çakışan dağıtımlarla karıştırılmaz. Eksik veya hatalı biçimlendirilmiş tüketici kanıtı hiçbir zaman onaylanmış bir seçime dönüşmez; eski başlatma makbuzları orijinal anlamlarını korur.
Uzak içe aktarmalar yukarıda açıklanan dağıtım kısıtlamalarına tabi kalmaya devam eder.

`ownerAttestation` açıkça `null` değerindedir: başlangıç yükü doğrulaması, süreç sahibine ait bir başlatma makbuzu veya çalışan belleğin sürekli doğrulaması değildir. Daha eski bir sahip, başlatma kimliği raporlanmadan uygulamayı çalıştırabilir. Uygulama SDK'sı desteklenmeyen sahip yetenekleri ekleyemez.

Tek başına derlenmiş bir betik için, işe başlamadan önce `verifyInstalledRuntime(new URL(import.meta.url))` çağrısı yapın. Bu çağrı gerçek betik girişini doğrular; ortam değişkenleri, bir kaynak çalışma kopyasının Git HEAD değeri ve bir paket sürümü bunun yerini tutamaz. Tarayıcı DTO'ları, dosya sistemi veya süreç API'lerini içe aktarmadan `@omnitron-dev/omnitron/runtime/identity` modülünden `ArtifactIdentity`, `assertArtifactIdentity` ve `parseArtifactIdentity` öğelerini kullanabilir. Ayrıştırma (parsing) altı kimlik alanını doğrular; bir yapıtı kabul etmez veya çağıranın doğru üst veri sağladığını kanıtlamaz.

Bir veri toplayıcı (data collector) için, harici bir akış açmadan önce bu bağlamla bir veri alma (ingestion) oturumu kaydedin ve bu oturum kimliğini sonraki işleme aşamaları boyunca koruyun. Geçmiş satırları veya başka bir üreticinin mesajlarını mevcut toplayıcının çalışma zamanıyla yeniden etiketlemeyin. Eksik olan geçmiş kanıtları açıkça belirtin.

### Projeye özgü bir sürümü paketleme {#package-a-project-specific-release}

Bir proje kendi imzalı bildirimini veya yerel (native) yapıtlarını eklediğinde başsız (headless) `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın. Temiz bir hazırlık (staging) dizinini onaylanmış dosyalarla doldurun, ardından bildiriminizi eklemeden önce özetleri (hashes) oluşturun.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sembolik bağlantıları (symlinks) reddeder. Arşiv yazıcısı ayrıca bağımlılık grafikleri için dahili göreli bağlantıları destekler, girdileri sıralar, çalıştırılabilir bitleri korur ve dosya sistemi zaman damgalarını kaldırır. Özel oluşturma (exclusive creation), iki derleyici aynı anda tamamlandığında mevcut bir sürümü korur.

## Derleme ve inceleme {#build-and-inspect}

Projeyi kaydedin ve `pnpm-lock.yaml` dosyasını commit'leyin. Seçilen proje commit'i,
denetleyicinin (controller) çatıyı nasıl edineceğini belirler.

- **Paket kayıt defteri (registry).** Bir çalışma alanı içe aktarıcısında (workspace importer)
  `@omnitron-dev/omnitron` paketini bildirin. Denetleyici, projenin kayıt defteri
  yapılandırmasını çözümler, orijinal arşivleri kilit dosyasındaki SHA-512 özetleriyle
  karşılaştırır, ortak kaynak commit'ini doğrular ve kurulu paket dosyalarını kontrol eder.
  Kardeş (sibling) bir Omnitron çalışma kopyasına gerek yoktur. Arşivler eksiksiz bir
  `gitHead` içermelidir; bu kanıta sahip olmayan eski paketler kendi çatı commit'ini
  belirleyemez. Kayıt defteri kimlik bilgileri sürüm manifestosuna değil, paket yöneticisi
  yapılandırmasına aittir.
- **Commit'lenmiş çatı arşivleri.** Bir çalışma alanı yerel çatı tarball'larını Git'te
  sabitleyebilir. Tam kaynak commit'ini `--omni-commit <sha>` ile belirtin.
  Sürüm oluşturucu (release builder) bu commit'i seçilen kaynaktan bağımsız olarak derler,
  paket içeriklerini arşivlerle karşılaştırır, kilit dosyasındaki SHA-512 özetlerini
  kontrol eder ve kurulu paket dosyalarını doğrular. Herhangi bir barındırma sağlayıcısı
  veya dal (branch) adı zorunlu değildir. Tüketici proje tarafından yazılan bir manifesto
  tek başına paket kökenini kanıtlayamaz.
- **Bağlı çalışma kopyası (linked checkout).** Çatı geliştirme için çalışma alanı
  bağlantılarını tek bir Omnitron çalışma kopyasına yönlendirin. Denetleyici bağlı
  paketleri temiz bir klondan derler. Bağlı çatı paketleri ile kayıt defteri paketlerini
  bir arada kullanmak derlemenin başarısız olmasına yol açar.

### Derleme sonucunu okuma {#read-the-build-result}

Saklanan bir manifesto, paketlemenin tamamlandığı anlamına gelir; sürümün kontrollerden
geçtiği anlamına gelmez. CLI ve Console, kaydedilen aynı kapı (gate) ve yapay çıktı
(artifact) sonuçlarını yorumlar. `release build` yalnızca kaydedilen tüm kontroller
geçtiğinde ve hiçbir yapay çıktı başarısız olmadığında **0**, başarısız bir kontrol veya
yapay çıktı olduğunda **1**, kontroller olmadığında veya tamamlanmadığında ise
(`--skip-gates`, zaman aşımları ve sonlandırılan kontroller dahil) **2** çıkış koduyla
sonlanır. Bir başarısızlık, tamamlanmamış kontrollere göre önceliklidir. Sinyaller ve
daha erken derleme istisnaları kendi olağan sıfır olmayan çıkış kodlarını korur.

Console, başarısız bir derlemeyi başarısız olarak işaretler, ilgili kapı veya yapay
çıktı nedenini gösterir ve tanılama için sürüm kimliğini, manifestoyu, günlükleri ve
tekil sonuçları saklar. Başarılı derleme kontrolleri dağıtım yetkisi vermez: sürüm
seçilirken hedef, kaynak, çalışma zamanı, rol ve yaşam döngüsü kabul (admission)
kontrolleri yine çalıştırılır.

### Bir SDK kaynağı seçme {#choose-an-sdk-source}

Depo konumu ve güven ayrı konulardır. Omnitron, kaynak geçmişini incelemek için bir
barındırma sağlayıcısının API'si yerine Git kullanır. GitHub, GitLab, özel sunucular,
yansılar (mirror) ve yerel depolar aynı sözleşmeyi kullanır. Resmi paketin deposu,
üstverisi tarafından sağlanan bir varsayılandır; bir platform gereksinimi değildir.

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

`repository` gerçek SDK kaynağını seçer. `ref` isteğe bağlıdır: tam bir `refs/heads/...`
değeri tam commit'in o dala ait olmasını gerektirir; tam bir `refs/tags/...` değeri ise
o etiketle eşleşmesini gerektirir. Bunun belirtilmemesi `main` anlamına gelmez.
Yapılandırma, seçilen proje commit'inden okunur. Seçim tek bir sırayı izler: derleme
geçersiz kılması (override), commit'lenmiş `omnitron.framework`, ardından kilitli çatı
paketinin depo üstverisi. Depo üstverisi olmayan eski paketler, oluşturucu (builder)
paketinin bildirdiği depoyu kullanır. Bağlı geliştirme, açıkça başka bir kaynak
seçilmedikçe bağlı çalışma kopyasını kullanır. Geçersiz bir açık yapılandırma, sessizce
başka bir kaynak seçmek yerine başarısız olur.

Derlemeye özel kasıtlı bir geçersiz kılma bu seçimin yerini alır:

Console veya RPC üzerinden başka bir SDK deposu seçmek ya da boş olmayan herhangi bir
ortam değişkeni geçersiz kılması sağlamak, derleme başlamadan önce geçerli bir yönetici
oturumu ve kalıcı bir denetim (audit) kaydı niyeti gerektirir. Git, paket yöneticileri
veya yorumlayıcılar için kaynak betikleri ve ortam ayarları, denetleyicinin işletim
sistemi kullanıcısı olarak kod çalıştırabilir. Denetim kaydı ortam değişkeni adlarını
saklar, değerlerini asla saklamaz. Boş bir ortam nesnesi geçersiz kılma sayılmaz.
Operatörler, commit'lenmiş kaynak ayarlarını ve mevcut denetleyici ortamını kullanarak
kayıtlı projeleri derlemeye devam edebilir. Yerel CLI, çağrıyı yapan işletim sistemi
kullanıcısının mevcut erişimiyle çalışır; ortam doğrulaması yine uygulanır.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Entegrasyonlar ve tarayıcı formları aynı isteği `@omnitron-dev/omnitron/release-source`
içindeki saf (pure) `parseFrameworkSource` işleviyle doğrulayabilir. Bu işlev
`FrameworkSource` sözleşmesini döndürür; bilinmeyen alanları, belirsiz ref değerlerini
ve kimlik bilgilerini reddeder; kod çekmez veya derleme izni vermez.

Console derleme iletişim kutusu aynı seçenekleri **SDK source** altında sunar. Olağan
derlemeler ek alan gerektirmez. CLI ve Console, derleme ilerlemesinde seçilen depoyu,
ref değerini ve tam commit'i bildirir. Geçersiz kılmalar derleme isteğiyle birlikte
kaydedilir ve ortaya çıkan manifesto çözümlenen depoyu, tam commit'i ve gerekli ref
değerini saklar. Console, geçerli yönetici erişimi olmadığında veya daha eski bir
denetleyici destek bildirmediğinde geçersiz kılmaları devre dışı bırakır; bu
denetleyiciler önceki kaynak seçimi davranışlarını korur. Kimlik bilgileri Git'in SSH
aracısında (agent) veya kimlik bilgisi yardımcısında kalmalıdır; parola veya HTTP
belirteci (token) içeren URL'ler istek günlüğe kaydedilmeden önce reddedilir.

Kayıt defteri indirmeleri pnpm'in kendi yapılandırmasını, kimlik doğrulamasını ve HTTP
istemcisini kullanır. Seçilen temiz çalışma alanı `pnpm-workspace.yaml` ve `.npmrc`
dosyalarını sağlar; kullanıcı yapılandırması ise yalnızca kullanıcıya özel `tokenHelper`
komutları dahil kimlik bilgilerini sağlar. Kapsam (scope) kayıt defterleri, TLS ve vekil
sunucu (proxy) seçenekleri, dondurulmuş (frozen) kurulumla aynı öncelik sırasını izler.
İndirme doğrulaması hiçbir zaman paket yaşam döngüsü veya `.pnpmfile` kancalarını (hook)
çalıştırmaz. İçeriklerin paket kimliğini belirleyebilmesi için orijinal sıkıştırılmış
baytların commit'lenmiş SHA-512 özetiyle eşleşmesi gerekir.

Denetleyiciyi `GIT_DIR` veya `GIT_OBJECT_DIRECTORY` gibi Git depo/nesne yönlendirmeleri
olmayan olağan bir ortamda çalıştırın. Kaynak doğrulaması, hangi deponun incelendiğini
değiştirebilecekleri için bu geçersiz kılmaları reddeder. Sürüm yürütücüsü (release
executor) çevresel ortam anahtarlarını devralır. Bir anahtarın kaldırılmasını gerektiren
dahili bir kayıt defteri isteği, bir işçi (worker) başlatılmadan önce reddedilir; kısmi
bir ortam, yalıtılmış bir süreç ortamı olarak ele alınmaz. Git kimlik bilgisi yardımcıları
ve SSH yapılandırması kullanılabilir durumda kalır.

### Yerel kaynaklardan derleme {#build-from-local-sources}

Kayıtlı projenin yerel Git çalışma kopyası seçilen commit'i sağlar; bu yerel girdileri
klonlamak için erişilebilir bir proje barındırma hizmeti gerekmez. Commit'i yalnızca
derleme makinesinde bulunduğunda yerel bir SDK deposunu açıkça kullanın:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Oluşturucu yine temiz klonlar oluşturur, dondurulmuş kurulumu ve bildirilen kapıları
gerçekleştirir ve arşiv içeriklerini doğrular. Hazırlanmış bağımlılıklar veya
erişilebilir bir kayıt defteri gereklidir; yerel Git seçmek eksik paketleri erişilebilir
hale getirmez. Tamamen çevrimdışı bir derleme için önce bu bağımlılıkları ve varsa kapı
fikstürlerini (fixture) hazırlayın.

Kaynak yayınlanması (publication), derleme zamanında yapılan ayrı bir gözlemdir. Yerel
bir depo, uzaktan yayınlanmamış olsa bile geçerli bir derleme girdisi olabilir. Ağ hatası
veya erişilemeyen soy geçmişi (ancestry), bir commit'in yayınlanmadığının kanıtı değil,
**doğrulanmamış** (**unverified**) durumudur. Tek başına önbelleğe alınmış uzak izleme
dalları (remote-tracking branch) yayınlanmayı kanıtlamaz. Yığının
`release.requireOnRemote` politikası, dağıtım için onaylanmış uzak yayınlamanın gerekip
gerekmediğine karar verir. Belirtilmediğinde veya `false` olduğunda yayınlanma bir ön
koşul değildir; ancak bir sürüm yine de diğer tüm gereksinimleri karşılamalıdır. İçe
aktarılan üreticiler (imported producer) dahil olmak üzere açık bir `true` değeri
uygulanmaya devam eder. Kaynak geçersiz kılmaları kapıları, sağlama toplamı (checksum)
kontrollerini veya bu politikayı atlamaz. Bu durumlar hiçbir zaman bir uygulamanın nerede
çalıştığını göstermez. Çevrimdışı kullanım ayrıca seçilen kaynakların, bağımlılıkların ve
bildirilen kapıların o ortamda mevcut olmasını gerektirir.

Console'da **Releases → Built with** bölümü ve CLI komutu `omnitron release show`, çatı
kaynağını ve paket sayısını belirtir. Kaydedilen npm sürümlerini ve bütünlük (integrity)
özetlerini incelemek için CLI'da `--json` kullanın. Uzak bir yığında, kayıt defteri
tabanlı bir sürüm doğrulanmış bir yürütme sahibi (execution owner) ve uyumlu bir Node
hedefi gerektirir. Uygulama SDK'sı, üretici tarafından belirlenen tam paketlenmiş çizge
(packed graph) olarak kalır; yürütme sahibinin SDK commit'ini paylaşmak zorunda değildir.
Tek başına bir arka uç (backend) yükseltmesi, uygulamaların yönetiminde daha eski bir
yürütme sahibini bırakabilir.

Sürüm kabulü (release admission), yerel (native) kanıtları kurulumla aynı kayıtlı SSH
kimlik bilgileri, ana bilgisayar doğrulaması ve özel Netron uç noktası üzerinden alır.
Uyumluluğu herkese açık daemon sürümünden çıkarmaz veya bir uygulamanın denetleyicinin
SDK'sını kullanmasını şart koşmaz. Mevcut uzak yönetilen sahip yoklaması (managed-owner
probe) Linux systemd kurulumlarını destekler; yerel kurulum ise yerleşik sahibini ve
yerel çalıştırılabilir dosyayı yerel ana bilgisayarda doğrular. Değişmiş bir sahip veya
denetleyici yetkisi (grant) kanıtı geçersiz kılar. Erişilemeyen bir sahip, eksik bir
hedef veya bağlı (coupled) bir daemon, herhangi bir geçiş veya uygulama yeniden
başlatmasından önce reddedilmeye yol açar. Belirtilen durumu onarın ve sürüm kontrolünü
tekrarlayın; bir derleme damgasını değiştirmek uyumluluk sağlamaz.

Bir derlemeyi yeniden üretmek için `--project-commit` parametresini sabitleyin. Bağlı
kaynaklar için `--omni-commit` bir revizyon seçer. Kayıt defteri paketleri içinse
arşivleri tarafından zaten sabitlenmiş olan tam commit'i kontrol eder.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` o yığının ağ geçidi (gateway) ortamı için statik paketi (bundle) dahil
eder. Dağıtım, bir derlemeyi doğrudan bağlayan (mount) eski ağ geçitleri dahil olmak
üzere çalışan ve durdurulmuş ağ geçitleri tarafından bağlanmış derleme dizinlerini korur.
Eksik bir `current-<project>-<stack>` bağlantısı başka bir derlemeyi işaret etmez:
orijinal bağlama (mount), saklama temizliğinden korunmaya devam eder. Daha yeni bir
derleme yayınlandığında mevcut tarayıcı sekmeleri içerik özetli (content-hashed)
varlıklarına erişimi sürdürür.

`--keep-source` başarı sonrasında derleme klonlarını korur. `--skip-gates` kapıları
çalıştırılmadı olarak kaydeder; bu kapıları gerektiren bir yığın için uygun, doğrulanmış
bir sürüm üretmez.

Çalışma alanının mevcut kontrollerini sürüm kapıları olarak çalıştırmak için betik
adlarını çalışma alanının `package.json` dosyasında bildirin. Örneğin, her iki betik de
mevcut olduğunda `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
ayarını yapın. Her biri kapı başına bir süre sınırı ile (`1..1440` tam dakika;
listelenmemiş kapılar varsayılan olarak `120` dakikadır ve her `GateOutcome` `timeoutMs`
değerini kaydeder) `pnpm run` üzerinden sırayla çalışır. Bilinmeyen kapı adları veya
aralık dışındaki zaman aşımları hem önizlemeyi hem de derlemeyi başarısız kılar ve
oluşturucu her kapıdan önce Git'te sabitlenmiş kapı politikasını ve betik gövdelerini
yeniden doğrular. Başarısız olan veya kesintiye uğrayan bir betik, sonraki her kapıyı
`not-run` olarak işaretli bırakır. Çalışma alanı başına tek bir kapı tanımı kullanın. Hem
bu listeyi (veya `gateTimeoutMinutes`) hem de `scripts/gates.mjs` dosyasını sağlayan
bir proje doğrulamadan geçemez.

Dağıtımdan önce kapı sonuçlarını ve yapay çıktı listesini okuyun. Manifesto neyin
derlendiğini açıklar; daemon'un denetim izi ise bir yığının hangi sürümü aldığını belirtir.

## Neyin derlendiğini ve neyin çalıştığını anlayın {#understand-what-is-built-and-what-is-running}

Bir proje birden fazla yığına (stack) sahip olabilir. Sürüm (release), birden fazla yığına dağıtılabilen depolanmış bir derlemedir; onu derlemek veya indirmek herhangi bir uygulamayı başlatmaz. Şu gözlemleri birbirinden ayrı tutun:

| Kanıt | Neyi doğrular |
| --- | --- |
| Sürüm manifestosu | Kaynak commit'leri, derleme geçitleri ve paketlenmiş artifaktlar |
| Mevcut yığın envanteri | Gözlemlenen süreç durumu, uygulama sayıları ve düğüm (node) erişilebilirliği |
| Son kaydedilen dağıtım | İlgili yığın için en güncel `stack.start` denetim (audit) kaydı |
| Doğrulama (Attestation) | Probların neyi, hangi yığında ve ne zaman ölçtüğü |
| Git yayın anlık görüntüsü | Derleme sırasındaki kayıtlı kaynak yayınlama sonucu; yeni derlemeler bildirilen origin'i sorgular |

Console'da projeyi seçin ve **Releases** bölümünü açın. **Deployment state**, projenin yığınlarını, yerleşimini, çalışan/yapılandırılmış uygulama sayılarını ve son kaydedilen dağıtımı listeler. Aynı görünüm sürüm ve yığın ayrıntılarında da yer alır. Yığın ve sürüm bağlantıları bu görünümleri birbirine bağlar. Artifakt listesi, seçili proje filtresi dahilinde denetleyici (controller) üzerindeki depolamayı sayar; bu, etkin dağıtımların sayısı değildir. **High host load**, kontroller tamamlandığında bir derleme ana bilgisayarının beş dakikalık yük ortalamasının CPU çekirdek sayısının üzerinde olduğunu kaydeder; geçit (gate) sonuçları bundan ayrı tutulur.

Örneğin, `dev: stopped, Apps 0/6` ve `test: running, Apps 6/6` ifadeleri, yalnızca uzak yığının çalıştığı iki yapılandırılmış yığını tanımlar. `test` yanında görünen geçmiş bir sürüm, sonraki güncellemelerin ardından bu süreçlerin hâlâ o derlemeyi kullandığını kanıtlamaz. Güncel süreç sahipleri (owners) doğrulanmış başlatma makbuzları (launch receipts) bildirir: sürüm kimliği (release ID), özgün manifesto SHA-256'sı, artifakt SHA-256'sı, başlatma kimliği ve doğrulama zamanı her süreç gözlemiyle birlikte taşınır. Console, yalnızca gözlemlenen çalışan her uygulamanın eksiksiz ve tutarlı başlatma kanıtına sahip olduğu durumlarda **Launch release verified** gösterir. Eksik eşler (peers), eski sahipler, çakışan manifestolar ve karma sürümler açıkça belirtilmeye devam eder. Bir makbuz başlatma sırasında kabul edilen artifaktı tanımlar; belleğe yüklenmiş olan kodu sürekli olarak denetlemez. Başlatma kimliğini asla son denetim kaydından, bir dizin adından veya bir derleme önbelleği işaretçisinden çıkarmaya çalışmayın. Erişilemeyen bir düğüm veya başarısız bir envanter isteği durdurulmuş ya da boş olarak değil, bilinmeyen olarak kalır. Başlatma makbuzları düğüme, süreç sahibine ve yerel dosya sistemine güvenir; ele geçirilmiş bir ana bilgisayara veya aynı işletim sistemi kullanıcısı ayrıcalıklarına sahip başka bir sürece karşı imzalanmış uzak doğrulamalar değildir.

Süreç sahibi ayrıca makbuzdaki `launchId` değerinden bağımsız olarak uygulamanın mevcut `generation` değerini bildirir. Ortak okuyucu, sahip bir generation sağladığında bunların eşleşmesini gerektirir. Bu durum iş parçacığı (thread) çalışanlarını, süreç havuzlarını ve tek bir ana PID'si olmayan yalnızca çalışan (worker-only) uygulamaları kapsar; `pid: null` böyle bir uygulamanın durduğu anlamına gelmez. Bir alt sürecin değiştirilmesi mevcut makbuzu geçersiz kılar. Kurulu uygulamalar için otomatik değiştirme, yeni süreci başlatmadan önce özgün yürütülebilir dosya ve yükleyici ortamı doğrulamasını yineler. Üyelik oturduğunda sahip kurulu sürümü yeniden kontrol eder ve yalnızca bu kontrol boyunca gözlemlenen birebir canlı supervisor alt süreçlerini ve havuz çalışanlarını onaylar. Değiştirilmiş bir dosya, başarısız kabul, eksik çalışan veya eşzamanlı durdurma durumunda neden açıkça **unreported** olarak kalır. Bu nedenle normal çalışan yenilenmesi (recycling), tüm uygulamayı yeniden başlatmadan doğrulanmış bir makbuzu yeniden kazanabilir. Kısmen tamamlanmış bir yeniden boyutlandırma gerçek üyeleri onaylayabilir; hazır olma durumu ile istenen çalışan sayısı ayrı gözlemler olarak kalır.

Eski veya hatalı biçimlendirilmiş bir generation, pozitif bir PID ile kurtarılamaz. generation bildirmeyen eski sahipler PID tabanlı okumalarını korur; ana PID'si olmayan uygulamalar ise güncel bir sahip başlatmalarını gözlemleyebilene kadar **unreported** olarak kalır. Tek başına bir arka uç (backend) güncellemesi bu eksik kanıtı üretemez. Dağıtık yığınlarda her fiziksel kopya (replica) kendi generation ve makbuzunu taşır; toplu (aggregate) bir satır hiçbir zaman erişilemeyen bir kopyanın yerine geçmez.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Bu salt okunur komut Console ile aynı modeli kullanır. Çıkış kodu `0`, mevcut gözlemlerin raporu çözümlediği; `2`, bildirilmemiş mevcut sürüm veya erişilemeyen geçmiş/envanter dahil olmak üzere eksik kanıt olduğu; `1` ise komut hatası anlamına gelir. JSON çıktısı `inventory`, `history` ve yığın başına `runningRelease` alanlarını ayırır. Daha eski `list` ve `show` JSON çıktıları uyumluluk amacıyla `deployedOn` alanını korur ve anlamını `deploymentEvidence: "audit-history"` ile belirtir.

Başlatma kanıtı eksik olduğunda veya bir kurulumun değişmiş olabileceğinden şüphelenildiğinde, yığının Deployment state satırındaki **Inspect installed files** seçeneğini ya da CLI'da `--inspect-installed` bayrağını kullanın. Bu, görüntüleyicilere (viewers) açık, salt okunur bir işlemdir; durum yoklaması (polling) sırasında asla çalışmaz ve uygulamaları asla yeniden başlatmaz. Düğüm, okumasını süreç, başlangıç zamanı ve giriş noktasına ilişkin güncel sahip gözlemlerine bağlar; ardından saklanan arşivlerin ve mevcut önyükleme (bootstrap) dosyasının özetini (hash) alır. Denetleyici, arşiv SHA-256'sını **ve bayt sayısını** eşleşen her proje manifestosuyla karşılaştırır.

Sonuç, saklanan temel sürümü kurulu değişikliklerden ayırır. Değiştirilmiş bir bootstrap veya farklı bildirilen bir framework derlemesi **modified** olarak işaretlenir. Yeniden kullanılan artifaktlar birden fazla sürümle eşleşebilir: tüm adaylar belirsiz (ambiguous) olarak görünür kalır. Eşleşen bir bootstrap yalnızca kısmi bir kurulum kontrolüdür; diğer dosyalar ve belleğe yüklenen içerik kanıtlanmış olmaz. Disk gözlemleri asla başlatma makbuzu oluşturmaz. Eksik arşivler, desteklenmeyen düğüm arka uçları, erişilemeyen derleme damgaları, katalog hataları ve denetim sırasındaki değişiklikler yanlış bir eşleşmeye dönüşmek yerine açıkça bildirilir. JSON çıktısı `runningRelease` alanını değiştirmeden ayrı bir `installed` koleksiyonu ekler; değişiklikler, belirsizlik veya eksik denetim de `2` çıkış koduyla sonlanır.

Denetim sınırlandırılmıştır: düğüm başına bir tarama, en fazla 32 uygulama tanıtıcısı (handle), kurulum başına sekiz arşiv, arşiv başına 512 MiB ve düğüm başına 2 GiB arşiv girdisi. Arşiv alt süreçlerinin on saniyelik zaman aşımı ve sınırlandırılmış çıktısı vardır; düğümün disk işi için 45 saniyelik bir süre sınırı uygulanır. Bir yığın, dört eşzamanlı istekle en fazla 16 düğümü denetler ve süre bütçesi nedeniyle hariç tutulan düğümleri raporlar. Daha büyük kurulumlar veya eksik kaynaklar ayrı bir bütünlük incelemesi gerektirir. Görüntüleyiciden hiçbir dosya yolu, ortam değişkeni veya arşiv içeriği kabul edilmez.

Tarafsız **History: test** etiketi kayıtlı bir dağıtım anlamına gelir. **Git: publication recorded**, manifestonun olumlu bir kaynak yayınlama sonucu kaydettiğini ifade eder. **Git: unpublished source**, açıkça yerel bir kaynak dahil olmak üzere olumsuz bir sonuç kaydettiğini belirtir. **Git: unverified** ise derleyicinin yayınlama durumunu doğrulayamadığı anlamına gelir. Bu etiketler localhost üzerinde çalışmayı, artifakt deposu yükleme durumunu veya bir Git sunucusunun mevcut erişilebilirliğini değil, kaynak kanıtını tanımlar.

Yeni derlemeler bildirilen origin'in mevcut dallarını (branches) ve etiketlerini (tags) sorgular. Yalnızca önbelleğe alınmış uzak referanslar (remote refs) yayınlamayı kanıtlayamaz. Daha eski manifestolar, derleyicileri tarafından yapılan daha zayıf uzak izleme gözlemini korur; Console'u yükseltmek bu makbuzları güçlendirmez veya yeniden yazmaz. Yeni gözlemi elde etmek için yeniden derleme yapın. Mevcut `requireOnRemote` yığın ilkesi kaydedilen sonucu değerlendirmeye devam eder; böylece bir yükseltme sabitlenmiş sürümleri veya geri almayı (rollback) sessizce geçersiz kılmaz.

İçe aktarılan yapılandırmalar çalışma zamanı ad alanlarını (namespace) korur. Dağıtım durumu bu ad alanını kanonik proje/yığın ile birleştirir ve en yeni kaydı seçer. Çakışan kayıtlar veya geçersiz zaman damgaları açık bir belirsizlik olarak kalır; ek bir proje kaydına gerek yoktur.

Tarayıcı uyumlu `@omnitron-dev/omnitron/release-reading` giriş noktası, diğer istemciler için `readReleaseDeploymentState`, `stackDeploymentHistory` ve `readSourcePublication` işlevlerini dışa aktarır. Herhangi bir kaynak sağlama, başlatma, durdurma veya dağıtım işlemi yapmadan mevcut yığın ve denetim API'lerini bir araya getirir.

## Bağımlılık kimliği {#dependency-identity}

Yerel SDK geliştirme için yönetilen pnpm kancasını (hook) yüklemek veya yükseltmek üzere `omnitron sdk init` komutunu çalıştırın. Göreli `file:` ve `link:` geçersiz kılmaları (overrides), geçişli (transitive) bağımlılıklar dahil olmak üzere geliştirme profilindeki tüketici çalışma alanından çözümlenir. Yayınlanmış paketler için `omnitron sdk registry`, depoya işlenmiş (committed) arşivler için `omnitron sdk vendored` komutunu kullanın.

Yerel paket (bundle), çalışma alanı paketlerini ve yerel `file:` arşiv geçersiz kılmalarını taşır. pnpm'den geçerli geçersiz kılmaları alır, her arşivin paket adını doğrular ve sürümü ile SHA-256 değerini `BUNDLE.json` dosyasına kaydeder. Hedef ortam aynı baytları kurar. Eksik bir arşiv veya kaynak çalışma alanının dışındaki bir arşiv, sessizce yayınlanmış paketi seçmek yerine derlemenin başarısız olmasına neden olur. Paket tamamlanmadan önce kopya tekrar doğrulanır; paketleme sırasında bir arşivin değiştirilmesi derlemeyi başarısız kılar. Arşiv içerikleri, çözümleme yapılandırması ve kilit dosyaları (lockfiles) da aynı sürümdeki değiştirmeler dahil olmak üzere uygulama derleme önbelleğine dahil edilir.

Doğrudan bağımlılıklar ve isteğe bağlı bağımlılıklar, geçişli tüketicilerle aynı geçersiz kılmayı kullanır. Kayıt defteri (registry) sürüm geçersiz kılmaları da korunur. Platforma özgü ikili dosyalar hedefte kurulur; bir macOS `node_modules` ağacı asla Linux'a kopyalanmaz. Bir bağımlılığı npm'e yayınladıktan sonra sürümünü ve kilit dosyasını güncelleyin, yerel arşiv geçersiz kılmasını kaldırın ve dağıtımdan önce temiz bir kurulumu doğrulayın.

### Bir bağımlılığı kayıt defterinden doğrulama {#promoting-a-dependency-from-npm}

Koordineli bir Xec veya Kysera sürümü için her tam sürümü yayıncının kaydettiği SHA-512 değeriyle karşılaştırın. Kabul edilen bir yükleme, bir dağıtım etiketi ve indirilebilir bir tarball farklı zamanlarda görünür hale gelebilir. Kurulumla aynı dizini (index) kullanmak için temiz bir önbellekten paket adı ve tam sürümle indirme yapın. npm yüklemeyi kabul ettikten sonra bu okuma `ETARGET` döndürürse özgün makbuzu saklayın ve kayıt defteri dizini güncellendikçe okumayı yeniden deneyin.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

İndirilen baytların SHA-512 değerini hem kayıt defteri bütünlüğüyle hem de hazırlık makbuzuyla karşılaştırın. Tüm grup eşleştiğinde manifestoları ve kilit dosyasını birlikte güncelleyin. Minimum sürüm yaşı istisnalarını yalnızca tam ve doğrulanmış bir paket sürümüyle sınırlı tutun. Aynı Node yürütülebilir dosyası, pnpm sürümü ve hedefle ayrı temiz checkout'lardan iki derleme çalıştırın. Çalışma zamanını, uygulama arşivlerini ve statik varlıkları karşılaştırın; ardından ortaya çıkan arşivlerin hedef çalışma zamanına kabulünü test edin. Canlı sürüm kayıtları özgün özetlerine (digest) başvurmaya devam eder.

### Uzak aktarımı izleme {#following-a-remote-transfer}

Proje çalışma alanında **Deployments** bölümünü açın veya `omnitron --json stack progress <project> [stack]` komutunu çalıştırın. Her uzak yığın başlatma işlemi, düğümleri genelindeki kaynak sağlama ve teslimat için tek bir işlem kimliği atar. Bu kimliği, zaman damgasını veya seçilen sürümü kopyalamak için **Transfer details** bölümünü genişletin. Aynı ana bilgisayarı ve uygulama adını paylaşan iki yığının ayrı gözlemleri vardır. Her yığın, düğüm ve uygulama için en son rapor denetleyici belleğinde tutulur. Daha eski bir denetleyici, çalışma alanı kimliği olmadan raporlar sağlayabilir; Console bunları açık bir denetimin arkasında tutar. Kaydedilmiş başlatmalar için **Audit**, bir sürecin hangi artifaktı yüklediğine dair kanıtlar için ise **Releases** bölümünü kullanın.

## Bağlı kaynak checkout'larını doğrulama {#validate-linked-source-checkouts}

Geliştirme uygulamaları kardeş (sibling) bir Omnitron checkout'unu paylaşabilir. Sürüm derleyicisi, sabitlenmiş commit'lerin temiz klonlarıyla bu göreli yerleşimi yeniden üretir. Uygulama araçları yalnızca Node'a özgü `@omnitron-dev/omnitron/source-layout` giriş noktası aracılığıyla aynı doğrulamayı kullanabilir:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planlayıcı birden fazla harici kaynak kökünü, çalışma alanı dışı hedefleri ve yalıtılmış derleme dizininin dışına çıkan yerleşimleri reddeder. Araçların ayrıca kurulu bağlantıların ve paket manifestolarının mevcut olduğunu da doğrulaması gerekir. Yayınlanmış bağımlılıklar kardeş checkout yerleşimine ihtiyaç duymaz. Bu doğrulamayı izin verilen bir bağlantı sayısıyla değiştirmeyin: bir framework modülü eklemek bir yerleşimin yeniden üretilebilir olup olmadığını değiştirmez.

## Dağıtılan sistemi doğrulayın {#verify-the-deployed-system}

Bir tasdik (attestation), yoklamaların (probe) adlandırılmış bir yığında bir sürüm hakkında neleri ölçtüğünü kaydeder.
Tek başına derleme başarısı, dağıtılan uygulamanın çalıştığını kanıtlamaz.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node`, sürümün kendi yoklamalarını yığının düğümünde hazırlar ve bunları
dağıtım kiralaması (deployment lease) altında çalıştırır. Yoklama uygulamasını proje sağlar.
Daemon, sonuçları ve yoklama kaynaklarının kökenini (provenance) kaydeder.

Bunun yerine önceden toplanmış bir sonucu göndermek için:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Tek bir girdi modu kullanın: `--on-node` veya `--from`. Daemon, tasdik
güncelliğini dağıtım geçmişine göre kontrol eder. Kaydedilen bir yoklama hatası
hata olarak kalır; sonucu saklamak onu başarılı bir geçide dönüştürmez.

## Bir sürümü makineler arasında taşıyın {#move-a-release-between-machines}

Daemon yapılandırmasında `releaseStore` ayarını yapılandırın ve kimlik bilgisini
kasada (vault) saklayın. Aktarım komutları yapıt deposunu kullanır:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Bir pull işlemi, alınan sürümü yerel olarak kullanılabilir hale getirmeden önce doğrular.
`--root <dir>` yerel sürüm kök dizinini değiştirir. `push --repair`, bir deponun
hasarlı olduğu tespit edildiğinde nesneleri yeniden yazar; bu, açıkça başlatılan bir onarım işlemidir.

### Bir derleme düğümünde özel S3 {#private-s3-on-a-build-node}

Tek bir S3 paketi (bucket), farklı makinelerdeki derleyicilere hizmet verebilir. Derleyiciler doğrudan erişebildiğinde HTTPS uç noktasını kullanın. Loopback arayüzüne bağlı bir MinIO servisi için, depolama ana bilgisayarındaki derleyiciyi yerel uç noktasıyla yapılandırın. Diğer derleyicilerde ise daemon yapılandırmasına aynı pakete giden bir SSH rotası ekleyin. Omnitron, her aktarım için özel bir yönlendirme soketi açmak üzere Xec kullanır. CLI, derleme işleri ve Console aynı yapılandırmayı kullanır.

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

SSH servis hesabı yalnızca bildirilen sayısal loopback adresine ve bağlantı noktasına yerel yönlendirme iznine ihtiyaç duyar. Anahtarını bu hedefle kısıtlayın. Kabuk oturumlarını, ajan yönlendirmeyi (agent forwarding), PTY'leri ve uzak yönlendirmeyi devre dışı bırakın. Şifrelenmiş bir özel anahtar, `ssh.passphrase` içinde bir kasa girdisini adlandırabilir. Rotayı etkinleştirmeden önce, SSH sunucusu parmak izini düğüm kaydı veya başka bir güvenilir kanal üzerinden doğrulayın. S3 anahtarı erişimi bağımsız olarak kontrol eder. Bir yazıcının (writer) yetkisini kendi projesinin nesneleriyle sınırlayın ve okuyuculara yalnızca doğrulanmış sürümleri çekmek için gereken erişimi verin.

Yapılandırılan hedefi görmek için `omnitron release preflight` komutunu çalıştırın veya **Releases → Build a release** sayfasını açın. Bu inceleme yapılandırmayı okur. Gerçek teslimatı doğrulamak için kontrol edilmiş bir sürüm yayımlayın, başka bir ana bilgisayarda çekin ve indeks SHA-256 değerini karşılaştırın. Kapalı bir SSH rotası aktarımı iptal eder. İşlemi tekrarlamak S3 indeksini kontrol eder. Rota yapılandırılmadığı sürece farklı makinelerdeki loopback uç noktaları ayrı servislere işaret eder. İsteğe bağlı SSH yapılandırmasını devreye almadan veya paylaşılan bir pakete biçim 2 (format 2) indeksleri yazmadan önce katılımcı tüm istemcileri yükseltin.

Paylaşılan bir depo için her projenin ön eki (prefix) adına bağımsız yazıcı kimlik bilgileri, tüketicilerine ise salt okunur kimlik bilgileri verin. Yazıcılara kendi proje nesneleri üzerinde koşullu PUT ve GET yetkisi tanıyın. Yönetici kimliğini depolama ana bilgisayarında tutun. Bir çalışma profili atamadan önce erişimi sentetik bir sürümle doğrulayın. Bir okuyucu yazma işleminde başarısız olmalı, bir derleyici başka bir projenin ön ekine yazamamalı ve bilinen bir indekse yapılan anonim GET isteği başarısız olmalıdır. Katılımcı her ana bilgisayarda yapılan bir çekme işleminden ve kesintiye uğrayan bir aktarımdan sonra gerçek indeks özetini (digest) ve arşiv baytlarını karşılaştırın.

Yalnızca yönlendirme yapan bir OpenSSH hesabı `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` ve `MaxSessions 0` ayarlarını kullanabilir. Bu hesap için Unix soket ve ters yönlendirmeyi, ajan yönlendirmeyi, X11'i ve PTY tahsisini devre dışı bırakın. Düğüm başına ayrı bir anahtar verin ve yetkilendirilmiş açık anahtarları hesap tarafından okunabilir hale getirin. Etkin `sshd -T -C` politikasını doğrulayın ve hem izin verilen hem de reddedilen bir hedefi test edin. SSH kimlik bilgilerini ve S3 kimlik bilgilerini ilgili düğüm kasalarında saklayın.

S3 sunucusunun koşullu yazmalarla uyumluluğunun yanı sıra güvenlik desteğini de kontrol edin. Eylül 2025 tarihli arşivlenmiş MinIO Community imajı, satıcı bülteninde belgelenen koşullar altında sahte imzasız kuyruk (unsigned-trailer) yazmalarını kabul etmektedir. Yalıtılmış bir paket ve özel ağ, istek imzasını doğrulamaz. [MinIO güvenlik bülteni](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Kurtarılabilir yapıtları saklayın {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

`--yes` olmadan `prune` komutu neleri kaldıracağını raporlar. Uygulanan budama (pruning),
en son dağıtım kayıtlarında adı geçen sürümleri korur. Bu geçmiş kullanılamıyorsa
veya kayıtlı bir sürümün kimliği yoksa, normal uygulanan budama işlemi reddedilir. Bu
koruma mevcut süreç kimliğini tasdik etmez; silme işleminden önce kurtarma
yapıtlarını açıkça saklayın ve bant dışı (out-of-band) dağıtımları inceleyin.

Bir yapıtı saklamak kurtarmanın yalnızca bir parçasıdır. Önceki bir uygulamanın
mevcut şemayla hâlâ uyumlu olması gerekir. Bkz.
[Üretim hazırlığı](../deployment/production-readiness.md).

## Proje aracı entegrasyonu {#project-tool-integration}

Uygulamaya özgü yoklamalar ve hesap araçları uygulama
deposuna aittir. Omnitron; düğüm aktarımını, dağıtım koordinasyonunu ve
konteyner adreslerini sağlar.

Konteyner ortamı `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` ve `<PROJECT>_GATEWAY_CONTAINER` değişkenlerini kullanır. Ad alanı (namespace),
kayıtlı proje adının büyük harfe çevrilip noktalama işaretlerinin alt çizgiyle değiştirilmesiyle oluşturulur.
Değerler yığının gerçek konteyner ön ekini kullanır. Bu nedenle
`sample` adlı bir proje, konteynerleri özel bir ön ek kullansa bile
`SAMPLE_PG_CONTAINER` değişkenini alır.

Bu sözleşme, özel bir uygulamanın kimliğini çerçevenin bir parçası haline getirmeden
bir entegrasyon test ortamı olarak kalmasını sağlar.

Operatör tarafındaki TypeScript araçları; `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` ve
`StackInfrastructureManager` öğelerini `@omnitron-dev/omnitron/operations` paketinden içe aktarabilir.
Bu bir sunucu/CLI giriş noktasıdır: tarayıcı paketlerinin dışında tutun ve daemon'ın
aktarım kimlik bilgilerini kendi kasasında saklamasına izin verin. Dağıtımları çalıştırmak ve izlemek için
arayüz olarak standart CLI ve Console Pipeline'ları kullanılmaya devam eder.

### Bir dağıtım alındısını doğrulayın {#deployment-target}

Bir Pipeline, bir derlemeyi hazırladıktan (staging) sonra başarıyla tamamlanabilir. Amaçlanan
uygulamayı da etkinleştirip etkinleştirmediğini anlamak için kayıtlı hedefi ve
yürütme alındısını (execution receipt) ayrı ayrı kontrol edin.
`@omnitron-dev/omnitron/deployment-target` içindeki yardımcılar üç soruyu yanıtlar.

| Soru | Kontrol |
| --- | --- |
| Bu amaçlanan rota mı? | `registeredDeploymentTarget`, yeniden deneme veya bağımlılık olmaksızın koşulsuz tek bir Xec adımından `OMNITRON_DEPLOYMENT_TARGET` değerini okur. Hedef; projeyi, yığını, düğüm kimliğini, operatör commit'ini, revizyonu ve yapıt özetini (digest) bağlar. Düğüm, adımla eşleşmelidir. |
| Bu incelenen istek miydi? | `matchesDeploymentRequest`; çalıştırma ve Pipeline kimliklerini, beklenen tanım revizyonunu, hedefi ve isteğe bağlı inceleme özetini karşılaştırır. Parametreli bir çalıştırma geçerli sayılmaz. |
| Etkinleştirme bildirdi mi? | `deploymentConfirmed`; çalıştırmanın ve tek Xec adımının başarılı olmasını, çıkış kodunun sıfır olmasını ve son JSON satırının yalnızca `status: "confirmed"` ile eşleşen `deployment` bilgisini içermesini gerektirir. |

Kapsamlı keşfin (scoped discovery) ilk iki sonucunda `checkedDeploymentCatalog` kullanın.
Bu işlem, kapsamı yok sayan eski denetleyicilerden gelen ilgisiz satırları reddeder.
Kayıtlı bir rota hiçbir yetki vermez. Mevcut süreç durumu için
[çalışan sürüm](#understand-what-is-built-and-what-is-running) bölümünü izleyin.

## Komut referansı {#command-reference}

| Komut | Amaç |
| --- | --- |
| `omnitron release build <project>` | Sabitlenmiş proje ve çalışma zamanı commit'lerini derler |
| `omnitron release list` | Denetleyici yapıtlarını ve kayıtlı dağıtım geçmişini listeler |
| `omnitron release status <project>` | Yığın yerleşimini, süreç durumunu ve ayrı dağıtım geçmişini gözlemler |
| `omnitron release show <id>` | Commit'leri, geçitleri ve yapıtları inceler |
| `omnitron release attest <id>` | Bir yığın için yoklama sonuçlarını kaydeder |
| `omnitron release push <id>` | Yapılandırılan yapıt deposuna yükler |
| `omnitron release pull <id>` | Saklanan bir sürümü çeker ve doğrular |
| `omnitron release prune` | Saklama politikasını önizler veya uygular |

Bir komutun tüm seçeneklerini görmek için `--help` kullanın.

## Çalışan sürüme zarar vermeden hazırlama {#prepare-without-damaging-the-running-release}

Uzak uygulama kurulumu, paket sürümü ve artifact özeti (digest) ile tanımlanan ayrı bir dizin kullanır. Bir paket sürümünü yeniden kurmak, o anda çalışan dizini temizlemez. Başarısız bir aktarım, arşiv doğrulaması veya hedef denetimi, mevcut uygulama dosyalarını yerinde bırakır. Denetlenmiş sürümler (checked releases) varışta asla paket kurmaz. Açıkça belirtilen eski geliştirme paketi yolu (legacy development bundle path) ayrı kurulum ve motor denetimlerine sahiptir; reddedilmiş bir denetlenmiş sürüm için yedek (fallback) değildir.

Kurulum makbuzu; değiştirilmemiş uygulama SDK'sını ve yükünü (payload), üretici ve tüketici kimliklerini, tam yürütme hedefini ve fiziksel sahip (owner) bağlamasını kaydeder. SDK baytları eşleşse bile başka bir sahibin makbuzunun yeniden kullanılması reddedilir. Hazırlama aşaması bir uygulama modülünü değerlendirmez (evaluate). Kurulan bir girdi, bootstrap içebakışından (introspection) veya betik yürütülmesinden önce makbuz denetiminden geçmelidir; eksik veya değiştirilmiş bir makbuz, onu sessizce bir geliştirme uygulamasına dönüştüremez.

Her düğüm için, yeni önyükleme (boot) tanımları yayımlanmadan önce seçilen tüm artifact'ların başarıyla kurulması ve geçişlerinin (migration) tamamlanması gerekir. Hazırlama adımlarından biri başarısız olursa, o düğümdeki hiçbir aday etkinleştirilmez. Önceki başarılı geçişler halihazırda veritabanına işlenmiş (commit) olabilir: bu işlem uygulama veritabanları genelinde bir transaction değildir. Geriye dönük uyumlu şema değişiklikleri ve doğrulanmış veritabanı yedekleri kullanın.

Yayımlama (publication), seçilen dağıtım dışındaki uygulamaların tanımlarını korur, açık konak yükseltme (host-upgrade) sözleşmesinin sürüm yollarını kancalarını (hooks) koruyarak günceller ve özel önyükleme dosyalarını atomik dosya değiştirme yoluyla yazar. Düğüm üzerindeki özel bir kayıt anlık görüntüsü (registration snapshot), bir yayımlama/kayıt hatasının ardından önceki yapılandırmanın geri yüklenmesini destekler. Çok dosyalı bir yayımlama kesintiye uğrayabilir; konak yükseltme ön denetimi (preflight) tutarsız yapılandırmayı reddeder. Yapılandırmanın geri yüklenmesi tek başına çalışan süreçlerin geri alındığını kanıtlamaz; uygulama sağlığını ve dağıtım sonucunu inceleyin.

### Çalışan checkout'un ilerisinde derleme {#published-source}

Temiz bir kayıtlı checkout'un A revizyonunda kalması gerekirken yayımlanan dalının (published branch) B revizyonu için hazır olduğunu varsayalım. Tek bir `xec update stack-auto` işlemi için, ayrı bir özel politikada `builder` altına bir `publishedSource` nesnesi koyun. Bu nesne tam olarak üç alan alır.

| Alan | Gerekli kanıt |
| --- | --- |
| `localCommit` | A'nın tam SHA değeri. Checkout edilmiş dal, yerel dal referansı (ref) ve HEAD birbiriyle uyuşmalıdır. |
| `commit` | B'nin tam SHA değeri; A'dan türeyen farklı bir commit olmalıdır. Yerel uzak-izleme (remote-tracking) referansı ve uzak depo (remote) tarafından duyurulan dalın her ikisi de B'yi göstermelidir. |
| `remoteSha256` | Sonda yeni satır karakteri olmaksızın, onaylanmış fetch URL'sinin küçük harfli SHA-256 özeti. Uzak deponun bir fetch URL'si ve bununla birebir aynı bir push URL'si olmalıdır. |

Yayınlayıcı (issuer), kayıtlı checkout'u ve bağımlılıklarını yerinde bırakarak doğrulanmış izleme referansından temiz bir anlık görüntü derler. Gönderimden (dispatch) önce her iki revizyonda veya uzak depoda yapılan bir değişiklik güncellemeyi engeller. İnceleme, hazırlama, etkinleştirme ve kayıp bir yanıtın ardından uzlaştırma (reconciliation) işlemleri için aynı politikayı koruyun. Sonradan yapılan bir dal değişikliği, gönderilmiş bir işlemin çalışıp çalışmadığını size söyleyemez. Başka bir karar vermeden önce makbuzunu inceleyin.

Bu mod `--watch` bayrağını dışlar. Yerel dalı takip etmek için `publishedSource` alanını atlayın. Bir backend devri (handoff) için tüm [geçmiş bağlama makbuzlarını](./backend-handoff.md#historical-mounts) ayrı olarak doğrulayın.

### Seçici testler, yayınlayıcı derlemeleri ve çevrimdışı paketler {#selective-tests-and-issuer-builds}

- **Seçici test önizlemesi ve yürütülmesi:** bir derlemeyi başlatmadan önce sabitlenmiş (pinned) bir revizyonda hangi test kapılarının (test gates) çalışacağını önizleyin:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (döndürülen `--test-scope <digest>` değerini iletmek derlemeyi tam olarak o seçime bağlar; `--test-base` geçmişi olmayan sığ klonların (shallow clones) etkilenen bir kümeyi kanıtlayamayacağını unutmayın). Seçici kapılar uygulayan projeler `scripts/gates.mjs --only=...` arayüzünü sunar. Üretici artifact'larını içe aktaran yığınlar (stacks) da `StackReleaseRequirements` içinde `release.requiredProducerGates` kuralını zorunlu kılabilir.
- **Yayınlayıcı derlemeleri ve çevrimdışı kayıt defteri paketleri:** sürüm derlemesini `omnitron release build ... --issuer <node-id> --run-id <uuid>` ile kayıtlı (enrolled) bir yayınlayıcı (issuer) düğümüne devredin (veya derleme planını `omnitron release plan-build ... --capture-for --workflow --issuer ...` ile inceleyin). Canlı kayıt defteri (registry) erişimi olmayan Linux x64 yayınlayıcı derlemeleri için `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` aracılığıyla doğrulanmış bir çevrimdışı yansı (offline mirror) sağlayın.
- **Çevrimdışı web alt ağacı ve yerel (native) `sourceStamp` doğrulaması:**
  `inspectReleaseArtifact` hem statik web derlemeleri için `subtree: { directory, manifestSha256, artifactSha256 }` yapısını hem de yerel artifact'lar için `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) yapısını doğrular.
- **Satıcıya dahil edilmiş (vendored) SDK benimseme ve geri alma hazırlığı:** temiz bir Omnitron revizyonunu `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` ile vendored hale getirin ve `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` üzerinden benimseyin. Bir tüketici yığınını yeni bir kayıt defteri SDK sürümüne geçirmeden önce, geri alma anlık görüntüsünü `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` ile hazırlayın.

### Değişmez statik varlık havuzları {#immutable-static-asset-pools}

Kullanıcılar frontend dağıtımları boyunca açık sekmeleri tuttuğunda `ChunkLoadError` hatalarını önlemek için, önceki karma değerli (hashed) varlıkları konağın `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` konumundaki değişmez varlık havuzunda saklayın:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Her istek `(project, stack, app)` sahibini ve tam dizin SHA-256 manifestini bildirir. Yayımlama, farklı baytlara sahip URL çakışmalarını reddeder, çökme kurtarma (crash recovery) için kalıcı bir bekleyen manifest kaydeder ve mevcut olmayan varlıklar için `Cache-Control: no-store` başlığıyla gerçek `404` yanıtları sunar (asla bir SPA HTML yedeği sunmaz). Sunucu tarafı dağıtım betikleri `@omnitron-dev/omnitron/operations` paketinden `RemoteDeployer.carryPreviousBuildForward` (sahip kapsamlı), `immutableAssetsRoot(owner)` ve `publishLocalAssets` öğelerini kullanabilir.

### Eski site trafiğe hizmet verirken ağ geçidini hazırlama {#prepare-gateway}

Doğrudan bir ağ geçidi (direct gateway) için, **ilk** Files teslimatı sırasında hazırlama (staging) talep edin. İncelenmiş bir uygulama politikasına sahip derlenmiş bir denetleyici (controller) checkout'undan başlayarak, geçiş yapmadan önce sonucu incelemek üzere hazırlama aşamasında durun.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Hazırlama, orijinal site yayında kalırken aday ağacı doğrular. Mevcut bir hazırlama, orijinal girdilerini korur. Etkinleştirme sırasında `preserve` geçişi, çalışan altyapıyı ve incelenen kaynak ile hedef ağaçları denetler. Bir dönüş (return) işlemi seçilen nesli (generation) de denetler.

Sürüm mevcut bir OpenResty modülünü değiştiriyorsa, her iki eşin (peer) de `--stage-gateway-lua` seçeneğini desteklemesi gerekir. İlk hazırlamada bunu `--stage-direct-gateway` ile birlikte dahil edin. Bağlı ağaçta (mounted tree) yalnızca `0644` moduna sahip tek bir normal `lua/<name>.lua` dosyası değişebilir. Dizin, aynı ağ geçidi konteynerinde salt okunur olarak bağlı kalmalıdır.

Korunan durdurma (retained stop) sırasında alıcı, bağlı baytları doğrular, yapılandırmayı test eder ve doğrulamanın ardından bir kez yeniden yüklemeye (reload) izin verir. Aynı ana süreç (master) altında kararlı yedek çalışanlar (replacement workers) gözlemlemelidir. Bir yanıt eksikse veya çalışanlarda sapma varsa, her iki derlemeyi, durdurma kaydını ve alıcı günlüğünü (journal) saklayın. Başka bir işlem yapmadan önce işlemi uzlaştırın. Yeniden yüklemeyi tekrarlamayın.

Doğrudan bir ağ geçidi yüklemesi yayımlamadan önce reddedilirse, alıcı CLI `GATEWAY_UPLOAD_REFUSED` ile çıkar ve canlı seçiciyi veya çalışan uygulamaları değiştirmeden alıcı günlüğünü korur. Hem denetleyici hem de alıcı CLI, yalnızca statik tek bir yeniden denemeyi inceleyebilir:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

İnceleme ve yeniden deneme sırasında `--stage-direct-gateway` ve `--stage-gateway-lua` seçeneklerini atlayın; Xec, orijinal hazırlama girdilerini hazırlama günlüğünden kurtarır. İnceleme; orijinal isteği, alıcıda kurulu her iki uygulama ağacını, canlı seçiciyi ve ret kanıtını doğrular (protokol 1, arşiv boyutu ve SHA-256 ile eşleşen dokunulmamış tek reddedilen yüklemeyi denetler; protokol 2, tiplendirilmiş ret mührünü doğrular). Yeniden deneme; uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik ağacı hazırlar.

Korunmuş konteynerlere sahip yerel bir çalışma ağacı yığını için, tek bir yerel `lua/*.lua` değişikliğini Git commit'lerine ve canlı bağlı dosyalara karşı incelemek ve tasdik etmek üzere [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) komutuna bakın. Etkin bir altyapı izleyicisi olmayan devre dışı bırakılmış bir yerel yığında soğuk önyükleme (cold boot) sonrasında, önce korunmuş konteynerleri `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` ile inceleyin (bu işlem `coldGateway: true` işaretini koyar ve `retainedGatewaySha256` kaydı için açık bir `--review <digest>` gerektirir), ardından `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` komutunu çalıştırın. Soğuk ağ geçidini onaylamak uygulamaları durdurulmuş halde tutar (`savedStart: null`, `launch: "separate-review-required"`) ve başlatma, SDK güncellemesi, yedekleme veya veritabanı geçişi için yetki vermez.

`omnitron fleet publish-assets` değişmez genel varlıkları ayrı olarak saklar. Bir düğüm kimliği veya `--local` seçin ve sahip ile sabitlenmiş kaynak envanterlerini içeren `--request` parametresini sağlayın. Makbuz, eklenen ve yeniden kullanılan dosyaları raporlar. Bu, bir geçiş boyunca eski karma değerli parçaların (hashed chunks) tarayıcılar için erişilebilir kalmasını sağlayabilir.

Dağıtım protokolü, yayımlamadan önce özel `0600` arşiv tanımlayıcıları (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB sınırı) ve tanımlayıcı-kimlik denetimleriyle kayıtlı servis hesabı olarak çalıştırılan gizli alıcı komutlarını kullanır: `omnitron fleet verify-published` her iki kurulu uygulama ağacını ve sahip kanıtını doğrular, `omnitron fleet probe-static` servis hesabını ve özel kilit dizinini denetler, `omnitron fleet receive-static` arşivi stdin üzerinden aktarır ve doğrular, `omnitron fleet review-static` ret kanıtını salt okunur olarak inceler, `omnitron fleet select-static` doğrudan seçiciyi denetler veya değiştirir ve `omnitron fleet gateway-operation` onaylanmış bir yayımlamayı yönetir. Bu işçileri (workers) manuel olarak çağırmak yerine incelenmiş dağıtım iş akışını çalıştırın. Bkz. [konak yükseltme kılavuzu](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md).

Uyumlu aynı-SDK dönüş sürümü hazırlamayı (`xec recovery-handlers`), geçmiş kayıt defteri geçiş programlarını doğrulamayı (`reviewRegistryCliRelease`) ve kayıtlı bir PostgreSQL veri sahibini koordine etmeyi (`xec migrate-release`) gerektiren eklemeli (additive) PostgreSQL geçişleri için bkz. [İncelenmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations).

### Sonraki daemon başlangıcını doğrulama {#verify-daemon-startup}

Kontrollü bir daemon yükseltmesinden önce Omnitron, hizmet veren envanteri yeni bir daemon'ın diskten yükleyeceği yapılandırmayla karşılaştırır. Eksik uygulamalar veya bayatlamış sürüm yolları, daemon'ı durdurmadan önce ön denetimi (preflight) başarısız kılar. Çatallanmış (forked) bir daemon'ın gerçek Node çalıştırılabilir dosyası yakalanır ve konağın genel Node bağlantısı değiştirilmeden kontrollü yeniden başlatma için yeniden kullanılır. Systemd yükseltmeleri, yakalanan birimin çalışma zamanı (runtime) bağlamasını korur. Geri yüklemenin ardından uygulamaya özgü sağlık denetimleri geçmelidir.

Çalışma zamanı bulunmayan yeni düğümler varsayılan olarak Node 22.23.4 kullanır. Mevcut çalışma zamanları bir dağıtım tarafından genel olarak değiştirilmez. Başka yazılımlar çalıştıran bir konağı yükseltirken uygulama motoru uyumluluğunu denetleyin ve açıkça kapsamlandırılmış bir çalışma zamanı veya denetleyici (supervisor) yapılandırması kullanın.
