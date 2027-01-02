---
id: "tr/omnitron/releases"
slug: "/tr/docs/omnitron/releases"
title: "Sürümler ve doğrulama"
description: "Sabitlenmiş proje ve çalışma zamanı commit'lerinden derleyin, yapıtları doğrulayın, bir yığın üzerinde tasdik edin ve bir kurtarma yolu saklayın."
locale: "tr"
canonicalId: "omnitron/releases"
canonicalSha256: "d229b559ebb09879"
---

# Sürümler ve doğrulama {#releases-and-verification}

`omnitron release`, bir yapıtı derlemeyi onu dağıtmaktan ayırır. Bir sürüm,
uygulamalarını derlemek için kullanılan **proje commit'ini** ve **Omnitron commit'ini**
kaydeder. Derleme temiz klonlarda çalışır ve kapılarını, yapıtlarını ve
bildirimini (manifest) saklar.

## Yerel SDK geliştirme ve kayıt defteri dağıtımları {#local-sdk-development-and-registry-deployments}

Çalışma alanınız için [kayıt defterini yapılandırın](../getting-started/package-registry.md#project). Derleme çalıştırıcısına ayrı bir okuyucu verin. Bir sürüm oluşturmadan önce sabitlenmiş sürümlerin erişilebilir olduğunu doğrulayın.

Kesin platform sürümlerini pnpm kataloğunuza ve ortaya çıkan kayıt defteri kilit
dosyasına (lockfile) commit edin. Yerel bir framework çalışma kopyasıyla
`omnitron sdk init`, tüketici deposu için küçük bir pnpm kancası hazırlar.
Bu kancayı ve güncellenmiş kilit dosyasını commit edin. Kurulu bağımlılıklarını
değiştirmeden önce çalışma ağacındaki uygulamaları durdurun. Tüketici çalışma
alanından:

```sh
omnitron sdk dev /work/framework --stack dev
```

Komut, seçilen paketleri derler ve çalışma alanı içe aktarıcıları genelinde
fiziksel çözümlemelerini doğrular. `.omnitron/dev-sdk` altındaki özel bir profil,
normal kurulumlara, test komutlarına ve IDE'lere yerel geçersiz kılmaları ve
pnpm kilidini sağlar. Platformu düzenlerken komutu çalışır durumda tutun. Kaynak
değişikliklerini izler, başarılı derlemeleri bekler, ardından adlandırılmış
yerel yığında izleme politikası etkinleştirilmiş etkilenen çevrimiçi uygulamaları
yeniler. Bir Vite ön ucu, seçilen paketlerin derlenmiş modüllerini normal HMR
yolu üzerinden sunabilir. Uygulama yeniden yüklemesini kendiniz yönetmek için
`--stack` seçeneğini atlayın. Profili ayrı olarak kurmak için `--no-watch`
kullanın. `omnitron sdk dev --stack dev` ile devam edin. Kaydedilen seçim
kalıcıdır, ancak izleyici bir ön plan sürecidir: bu komut sonlandığında durur.

Seçimi değiştirmek, önce mevcut bağımlılık kurulumunu ve derleme çıktılarını
`OMNITRON_DEV_CACHE` içinde saklar. Bu kurtarma kopyası, uygulama veritabanı
yedeklerinden ayrıdır: `sdk recover` komutunun yeniden derleme veya başka bir
bağımlılık çözümlemesi olmadan birebir önceki SDK baytlarını geri yüklemesini
sağlar. Önbelleği, bildirilen saklanan baytlar için yeterli alana sahip bir
geliştirme birimine yerleştirin. Seçim zaten etkinken yapılan açık bir tek
seferlik yeniden derleme veya gözden geçirilmiş başlatma da bir kurtarma kopyası
saklar. Bir Turbo önbellek isabeti yine de çıktı dizinindeki dosyaların üzerine
yazabilir.

`8 MiB` veya daha büyük `node_modules` ağaçları için geliştirme ve kayıt defteri
kurtarma anlık görüntüleri **SDK kurtarma imaj biçimi 1**'i kullanır — iki özel
dosya (sıralı bir akış olarak `data` ve sayfa başına SHA-256 özetlerini, dosya
özetlerini, kipleri, zaman damgalarını, dizinleri ve sembolik bağlantıları
kaydeden `index`). Biçim-1 anlık görüntülerini geri yüklemek, imaj biçimi 1'i
destekleyen bir CLI gerektirir (daha önceki dizin anlık görüntüleri okunabilir
kalır). `omnitron sdk dev --prepared` canlı kurulumu ve kurtarma imajını eş
zamanlı olarak okur; `preflightRuntimeRegistrySdks` Git durumunu en başta
denetler, en fazla üç bağımsız SDK kökünü eş zamanlı olarak doğrular
(`REGISTRY_PROJECT_CONCURRENCY = 3`) ve her tamamlanmada ve her yeni yuvadan
önce çapraz eş kayıt bağlantısı yeniden denetimleri yapar, ayrıştırılmış
deterministik arşiv kanıtını (`archiveScope`) okuyucular arasında paylaşır ve
daha kısa denetimler bittikçe uzun dizin taramalarının çalışma sınırlarında
(`>= 128` girdi kaldığında) boşta kalan işçi iş parçacıklarını dinamik olarak
ödünç almasına olanak tanır.

Omnitron 0.4.13'ten itibaren her SDK ilerleme satırı bir sonraki aşamayı
adlandırır ve toplam geçen sürenin yanında tamamlanan aşamanın süresini verir.
Envanter, seçilen dosyaları ölçer. Saklama bunları kopyalar ve kopyaları
denetler. Doğrulama, özgün dosyaları yeniden denetler ve kurtarma kanıtını
kaydeder. Bildirilen MiB sayısı bağımlılıkları ve üretilen çıktıları kapsar.

Dosya okumaları, girdi denetimleri, makbuz özetleme, arşiv doğrulama ve
bağımsız kopyalar sınırlı eş zamanlılıkla çalışır (paylaşılan şeritler üzerinde
paralel kardeş ağaç kopyaları, önemsiz olmayan ağaçlar için iptal edilebilir
işçi iş parçacığı özetlemesi ve kurulu framework arşivi doğrulaması sırasında
paylaşılan dosya tanımlayıcısı bütçesi). İlerleme satırları, tamamlanan normal
dosyaları, sembolik bağlantıları ve mantıksal MiB miktarını `retain` sırasında
en fazla her 2 saniyede bir ve `verify` sırasında bir kez bildirir (fiziksel
disk kullanımını değil, atılan önbellek adayları ve klonlanmış dosyalar dahil
mantıksal baytları kapsar). Kanıt; içeriği, kipleri ve sembolik bağlantıları
deterministik sırada kaydeder. Kopyalama başarısız olursa, özel hazırlama dizini
kaldırılmadan önce tüm etkin yazıcılar tamamlanır. Kurtarma, yabancı
düzenlemeleri veya sahipliği belirlenemeyen kesintiye uğramış bir yazmayı
reddeder. Kurtarma öncesinde kaynak tüketicilerini durdurun; zaman aşımı eski
bir yazıcının durduğunun kanıtı değildir.

Kasıtlı olarak durdurulmuş bir çalışma ağacı yığını için, önce son durdurmanın
altyapıyı koruduğunu doğrulayın. Bu durdurulmuş durum üzerinde yeni bir
başlatma incelemesi alın, ardından özetini SDK izleyicisine verin:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
# Or wait for two distinct healthy observations of the same process generations:
omnitron stack start example dev --working-tree --infrastructure preserve --review <digest> --wait-healthy 120
```

İzleyici, SDK'yı derler ve o durdurma için tek bir başlatma ister. İlk onaylanan
uygulama nesilleri SDK makbuzlarını oluşturur. Yanıt kaybolursa, tekrar
denemeden önce bildirilen durumu inceleyin. Kendi HMR'sini yöneten uygulamalar
(`watch: false`) ayrı bildirilir. Tek bir gözden geçirilmiş başlatma için
`--no-watch` ekleyin.

`omnitron --json sdk status` etkin kaynağı ve doğrulanan içe aktarma sayısını
bildirir. Yürütme sahibine başvurmadan (`admission: "not-checked"`) yerel kayıt
defteri meta verilerini, checkout revizyonunu/ağacını, kilit dosyasını/girdileri,
çözümlenen SDK sürümlerini ve `previous.identity` değerini karşılaştıran
çevrimdışı bir tanılama için `--explain` ekleyin (eski macOS makbuzlarını
`device-changed-without-uuid` olarak tanımlar — yeni macOS makbuzları APFS
birimi UUID + inode bağladığından yeniden bağlamalar doğrulanabilir kalır ve
`verifyPreparedRegistryInputs` eski aygıt numaralı makbuzlardan geçişi
destekler).
Mevcut makbuzları, gözden geçirilmiş yerel çalışma zamanı hazırlığı sırasında
kaydedilen salt okunur `registrySdk` temel çizgisi (bağlı bir `registeredPath`
sınırını fiziksel `root` konumuna çözen ve hiçbir zaman kurulum makbuzlarını
değiştirmeyen veya SDK seçimine/kurtarmaya yetki vermeyen) üzerinden doğrulanan
kabul edilmiş `local-sync` çalışma zamanı güncellemeleri zincirleri dahil
yürütme sahibinin geçerli nesillerine karşı denetlemek için `--stack dev`
ekleyin.
Diğer yığınlara dokunmadan, değişmemiş ve kabul edilmiş bir kayıt defteri
SDK'sı üzerinde tek bir yeni `preserve` başlatmasını (veya bildirilen
`staticCheckoutFiles` ile sınırlı bir değişikliği) onaylamak için
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(veya `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`)
komutunu çalıştırın.
Kabul edilmiş bir `scopedReview` içeren bir tüketici çalışma kopyası temiz bir
commit'e ilerlediğinde, `xec update local-auto` da hazırlıktan önce ve etkinleştirme
öncesinde tekrar `omnitron --json sdk status --project-dir <root> --stack <stack>`
aracılığıyla aynı yürütme sahibi üzerinde bağımsız olarak kabul edilmiş bir
`stack-reattest` durumunu doğrulayabilir.
`sdk reattest` ve SDK geçişlerindeki tüketici deposu revizyonları,
`--show-object-format=storage` ile eşleşen **SHA-1 (40 hex)** veya **SHA-256 (64 hex)**
biçimindeki tam küçük harfli Git nesne kimliklerini kabul eder — kısaltılmış
özetler ve etiketler reddedilir, bir geçiş veya statik incelemedeki her iki
çalışma kopyası da aynı tüketici nesne biçimini kullanmalıdır ve framework/çalışma
zamanı revizyonları (`--omni-commit`, `--reader-commit`, `framework`) 40
karakterli SHA-1 olarak kalır.
`sdk registry --prepare/--check/--review` sırasında farklı bir pnpm sürümünü
sabitleyen eş yerel projeleri incelerken, `OMNITRON_SDK_INSPECTION_PNPM`
değişkenini mutlak bir pnpm yürütülebilir dosya yoluna ayarlayın. **İlk**
kapsamlı kayıt defteri geçişinde (`--prepare` veya `--prepared --start-stopped`
ile ve öncesinde SDK başlatma makbuzu olmadan
`omnitron sdk registry --previous-registry-artifacts --stack <name>`), planlayıcı
en fazla 16 `dist/**/*.js` / `dist/**/*.d.ts` dosyasında (toplam `<= 8 MiB`)
kesin LF metin değiştirmelerinin katı bellek içi doğrulamasının ardından geri
alma için `patches/<name>.patch` altında commit edilmiş kesin bir
`@omnitron-dev/prism@<semver>` yamasını (`<= 1 MiB` normal Git blob'u,
`pnpm-workspace.yaml` tarafından başvurulan ve kilit dosyasında SHA-256 ile
sabitlenen) saklayabilir; doğrulanan yama `plan.before.rollbackPatch` altında
görünür (inceleme özeti tarafından kapsanır), aday sürüm ise **hiçbir**
`@omnitron-dev/*` yaması olmadan farklı bir `@omnitron-dev/prism` sürümüne ve
framework commit'ine geçmelidir. Bkz.
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/SDK-REATTEST.md).
Geliştirme SDK'sını kullanan uygulamaları durdurduktan sonra, proje kilit
dosyasındaki dağıtımla eşleşen komutu seçin.

| Proje dağıtımı | Geliştirmeden dönüş | Doğrulama |
| --- | --- | --- |
| npm paketleri | `omnitron sdk registry` | Kurulu sürümler ve SHA-512, dondurulmuş kayıt defteri kilit dosyasıyla eşleşir. |
| Commit edilmiş SDK arşivleri | `omnitron sdk vendored` | Arşiv Git blob'ları, kilit dosyası özetleri, kurulu paket dosyaları ve geçişli framework bağımlılıkları eşleşir. |

Sürüm derlemeleri için bu girdiyi zorunlu kılmak amacıyla kök paket
bildiriminde `omnitron.release.frameworkInput` değerini `"registry"` veya
`"vendored"` olarak ayarlayın. Vendored bir sürüm için `--omni-commit` ile tam
framework revizyonunu ve yeniden üretim için kaynak deposunu sağlayın.
Derleyici, projeyi kurmadan önce arşivleri denetler. Bir dağıtım geçişi
kesintiye uğradıysa `omnitron sdk recover` kullanın.

## Bir yapıtı yeniden derleme {#rebuilding-an-artifact}

Hedefli bir derleme, daemon ile aynı yığın adlarını çözümler. Temiz çalışma
kopyasındaki kayıtlı dizinden `omnitron.stacks.json` dosyasını okur, ardından
ad çakışmalarında öncelik vererek ekosistem dosyasındaki bildirimleri uygular.
Yapıt seçimi, veritabanı geçiş programları ve ağ geçidi statikleri bu
çözümlenmiş eşlemeyi kullanır. Geçersiz bir yığın dosyası derlemeyi durdurur.

Ekosistem yapılandırmasını içeren dizini kaydedin. Derleyici, seçilen commit'te
tüm depoyu klonlar ve bu yapılandırmayı kayıtlı yolundan okur. Oradan başlayarak
depo köküne kadar en yakın commit edilmiş `pnpm-lock.yaml` dosyasını bulur.
Bu kilit dosyasının dizini; bağımlılık kurulumu, çalışma alanı derlemeleri ve
kapıların sahibidir. İç içe bir yapılandırma, monorepo kilit dosyasını
paylaşabilir. Bildirim, göreli yolunu `project.directory` içinde kaydeder.

Her önyükleme uygulamasının çalışma zamanı bağımlılığı olarak
`@omnitron-dev/titan` bildirin. Paketleme sırasında derleyici, kurulu uygulama
grafiği içinde bunun genel giriş noktasını çözümler. Yalnızca bir üst çalışma
alanı tarafından sağlanan bir Titan bağımlılığı, bir arşiv yazılmadan önce bu
denetimde başarısız olur.

Denetlenen kilit dosyaları ve bunların sabitlenmiş paket yöneticisiyle temiz
proje ve framework commit'lerinden derleyin. Derlemeler, çalışma alanı
çözümlemesi, test önizlemeleri (`previewTests`), yapıt incelemesi, kurtarma
nitelendirmesi (`probeCommit`), uzak yerleşim ve Console iletişim kutuları
genelindeki proje commit'leri; `--no-replace-objects`, kesin commit eşitliği
(böylece 40-hex bir SHA-1, 64-hex bir SHA-256 commit'iyle önek eşleşmesi
yapamaz) ve `projectCommit` ile `testBase` arasında eşleşen nesne biçimleriyle
uygulanan **SHA-1 (40 hex)** veya **SHA-256 (64 hex)** biçimindeki tam küçük
harfli Git OID'lerini (`@omnitron-dev/omnitron/release-reading` içinden dışa
aktarılan `isGitOid`) kabul eder; framework commit'leri 40 karakterli SHA-1
olarak kalır. Temiz bir framework paketindeki derleme zaman damgası commit
zamanıdır; sürüm kaydı, derlemenin gerçekte ne zaman çalıştığını kaydeder. Git
meta verisi olmayan bir kaynak dışa aktarımı, derleme damgası için tam Unix
saniyesi cinsinden `SOURCE_DATE_EPOCH` sağlayabilir. CI, bağımsız olarak
derlenmiş ve paketlenmiş iki arşivin SHA-256 değerini karşılaştırır ve dosya
içeriğini veya çalıştırılabilirlik iznini değiştirmenin özeti değiştirdiğini
doğrular.

Eşit arşiv özetleri teslim edilen baytları tanımlar. Tek başlarına çalışan bir
süreci tanımlamazlar veya macOS için derlenmiş yerel bağımlılıkların Linux'ta
çalışacağını kanıtlamazlar. Bir yığını denetlerken başlatma makbuzunu ve
hedefin çalışma zamanını kullanın.

### Derleme depolamasını seçin {#choose-build-storage}

Yerel derleyici, sürüm kataloğu, yapıt incelemesi ve budama işlemleri aynı
`OMNITRON_RELEASES_DIR` dizinini kullanır. Bu değişken tanımlanmadığında sürümler
`$OMNITRON_HOME/releases` (varsayılan: `~/.omnitron/releases`) altında tutulur.
Kaynak kod kopyalarını, kurulu derleme bağımlılıklarını, günlükleri ve yapıtları
ayrı bir diske yerleştirmek için bu değişkeni hem denetleyicinin hem de CLI'ın
ortamında ayarlayın.

Dizinleri önce bağlı bir derleme diski üzerinde oluşturun. Örneğin:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Sürüm dizini mutlak bir yol olmalı ve hâlihazırda mevcut olmalıdır.
Kullanılamayan bir disk işlemi başarısız kılar; Omnitron yedek bir bağlama yolu
oluşturmaz veya sistem diskine geri düşmez. Geçici derleme çıktıları, işletim
sisteminin geçici kök dizini (macOS/Linux üzerinde `TMPDIR`, Windows üzerinde
`TEMP`/`TMP`) altında benzersiz bir özel dizin kullanır. Her alt süreç bu özel
dizini alır; normal tamamlanma, başarısızlık ve iptal durumlarında dizin silinir.
Derleme sürecinin ani sonlanması geride geçici çalışma verileri bırakabilir.
Testler Unix soketleri oluşturduğunda geçici kök dizin yolunu kısa tutun.
`--keep-source` kaynak kod kopyalarını korur, ancak geçici dosyaları korumaz.

Depolama seçimi ana makineye aittir. Derleme bazlı ortam değişkeni geçersiz
kılmaları bu yolları değiştiremez. Dizini değiştirmek mevcut bir kataloğu
taşımaz: yapıtlarını ve kayıtlarını koruyun ve her türlü yer değişikliğini
etkin derlemeler ve dağıtımlarla koordine edin. Çalışan bir denetleyici, aynı
ayarı normal ve gözden geçirilmiş etkinleştirme süreci üzerinden almalıdır.

### Ayrı bir çalışma kopyasını doğrulayın {#qualify-a-separate-working-copy}

Her çalışma kopyasında bağımlılıkları, projenin sabitlediği Node hedefi ve pnpm
sürümüyle kurun. `verifyDepsBeforeRun: error` ayarını koruyun. Başka bir çalışma
kopyasının `node_modules` dizininin tamamına verilen bir sembolik bağlantı, o
kopyanın çalışma alanı durumunu ve bağlantılarını da yeniden kullanır; eşleşen
kilit dosyaları tek başına bu kurulumu bu çalışma kopyasına ait hâle getirmez.
Bunun yerine paket yöneticisinin [içerik adreslenebilir deposunu](https://pnpm.io/symlinked-node-modules-structure)
paylaşın. Temiz bir çalışma kopyasında, projenin tanımlı kontrollerini normal
şekilde çalıştırın:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Depo gereken tüm paketleri zaten içeriyorsa kurulum için `--offline` kullanın.
Eksik bir paket, başarısız bir ön koşul anlamına gelir. Kilit dosyasını, arşiv
bütünlüğü kontrollerini ve izin verilen derleme betiklerini bozulmadan koruyun.
Altta yatan bir test ikilisini doğrudan çalıştırmak bir hatayı teşhis etmeye
yardımcı olabilir, ancak normal paket yöneticisi giriş noktasının başarılı
olduğunu kanıtlamaz. Yerel bağımlılıklar seçilen Node sürümü, işletim sistemi ve
mimariyle eşleşmelidir.

Çalışma kopyası kontrolleri yalnızca o çalıştırma sırasında mevcut olan
dosyaları kapsar. Bir sürüm için hedeflediğiniz kaynak kodu commit edin ve
mevcut derleyiciyi kullanın. Derleyici temiz klonlar oluşturur, dondurulmuş kilit
dosyasından kurulum yapar ve tanımlı geçitler ile yapıtları kaydeder. Depo
içine alınmış (vendored) framework arşivleri için tam kaynak revizyonunu ve
bunu içeren yerel bir depoyu sağlayın; derleyici bunların baytlarını yeniden
üretir ve doğrular. Yeniden üretim işlemi, Turbo önbellek okumaları devre dışı
bırakılmış olarak herhangi bir yardımcı üretim/tanım adımı da dahil olmak üzere
framework'ün tanımlı `pnpm run build` komutunu çalıştırır. Bunun yerine kısmi
bir görev listesi ikame edilmez. Sonuç, uygulama kurulumu veya geçitler
çalışmadan önce commit edilmiş her arşivin SHA-512 değeriyle eşleşmelidir.
Yerel bir Git deposu desteklenen bir kaynaktır ve push gerektirmez.

Güncel SDK paketi derlemeleri derleyiciyi çalışma alanı kilit dosyasından
çözümler. Eski bir SDK için o revizyonun gerektirdiği derleme araçlarını
yalıtılmış derleyicinin `PATH` değişkeninde bulundurun. Derleme betikleri `npx`
çağırıyorsa, sabitlenen Node.js dağıtımıyla birlikte gelen npm CLI'ını dahil
edin. Tam sürümü doğrulamadan önce paketin tanımlı derlemesini aynı imajda, aynı
`PATH` ve ağ politikasıyla çalıştırın. Tam derlemeye ait makbuz (receipt),
ortaya çıkan yapıtları tanımlar.

Yalıtılmış bir denetleyici dizini, doğrulama kayıtlarını ve çıktılarını çalışan
bir denetleyicinin kayıt defterinden uzak tutar. Deneme için yeni bir dizin
oluşturun, arka plan servisini (daemon) durdurulmuş hâlde bırakın ve her iki
komut için de aynı dizini kullanın:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Bir monorepo içinde iç içe bulunabilen `omnitron.config.ts` dosyasını içeren
dizini kaydedin. Geçitleri çalışma alanının `package.json` dosyasındaki
`omnitron.release.gates` üzerinden ya da mevcut `scripts/gates.mjs` dosyası
(sabitlenen commit içinde normal bir Git blob'u olmalıdır) üzerinden tanımlayın;
asla ikisini birden kullanmayın. İsteğe bağlı `omnitron.release.gateTimeoutMinutes`,
tanımlanan `omnitron.release.gates` adlarını tam dakika cinsinden zaman
aşımlarına (`1..1440`, varsayılan `120` dakika, her `GateOutcome.timeoutMs`
alanına kaydedilir) eşler. Derleyici; kurulum sonrasında ve **her** geçit
betiğinden önce, yaşam döngüsü kancalarının checkout sonrasında geçit politikasını
değiştirememesi için `package.json` geçit adlarını, zaman aşımlarını,
`omnitronEsbuildRecovery` Git girdilerini ve betik gövdelerini — ayrıca
`scripts/gates.mjs` dosyasının varlığını ve türünü — sabitlenen Git commit'ine
karşı doğrular. İkisinden hiçbiri tanımlanmazsa manifest `not-run` kaydeder; bir
yapıtın varlığı testlerin geçtiğine dair kanıt değildir. `OMNITRON_HOME` yalnızca
denetleyici durumunu yalıtır; test veritabanlarını, uygulama portlarını veya
harici servisleri yalıtmaz. Bunları projenin kontrolleri için ayrı olarak
yapılandırın.

### Paket yöneticisi çözümleme semantiğini koruyun {#keep-package-manager-resolution-semantics}

Denetlenmiş bir sürüm, dondurulmuş kilit dosyasından (frozen lockfile) kurulan üretim bağımlılık grafiğini korur. Derleme yeniden kullanımı; geçerli pnpm override kurallarını, bunların sıralamasını ve yerel override arşiv içeriklerini özetler (hash). Bu nedenle sürümle nitelenmiş dosyalar, takma adlar (alias), üst pakete özgü seçiciler ve bağımlılık kaldırma kuralları, başka bir paket yöneticisinin kurallarına dönüştürülmeden aynı derleme kimliğine dahil edilir. Aynı yoldaki arşiv baytlarının değişmesi yeniden kullanımı geçersiz kılar; başka bir geçici yoldaki özdeş bir checkout ise geçersiz kılmaz. Yerel override arşivleri seçili çalışma alanı (workspace) içinde kalmalı ve doğrulanmış baytlarını korumalıdır.

npm ile kurulabilir bir kaynak paketi (source bundle) farklı bir çıktıdır. Desteklediği override biçimleri daha dardır. Özellikle, pnpm'deki `parent>child` yalnızca doğrudan alt bağımlılığı (immediate child) hedeflerken, iç içe geçmiş bir npm override'ı daha derindeki alt bağımlılıkları da etkiler. Omnitron, etkisini genişletmek yerine desteklenmeyen bir dönüştürmeyi reddeder. Sürümle nitelenmiş yerel arşivler de denetlenmiş sürüm yolunu gerektirir:

```bash
omnitron release build <project>
```

Bu işlem, seçilen hedef için doğrulanmış kurulu bağımlılık grafiğini paketler. Kaynak, kilit dosyası, arşiv veya çalışma zamanı kabul denetimlerini gevşetmez. Ayrıntılar için yerel [pnpm override semantiğine](https://pnpm.io/settings/dependency-resolution#overrides) ve [npm paket override semantiğine](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) bakın.

### Depo kimliğini kimlik bilgilerinden ayrı tutun {#keep-repository-identity-separate-from-credentials}

Depo adresleri CLI, Console ve dışa aktarılan manifestlerde herkese açık derleme köken bilgisinin (build provenance) bir parçası hâline gelir. Kimlik doğrulama için bir Git kimlik bilgisi yardımcısı (credential helper) veya SSH aracısı (SSH agent) kullanın. Sürüm derlemeleri; HTTP kullanıcı bilgisi, parola, sorgu parametresi veya URL parçası (fragment) içeren uzak depo URL'lerini, klonlama yapmadan veya bu adresleri kaydetmeden önce reddeder. Standart SSH kullanıcı adları ve yerel depo yolları desteklenmeye devam eder.

Mevcut güvensiz veya hatalı biçimlendirilmiş bir manifest, güvenli bir ret nedeni ile birlikte **invalid manifest** (geçersiz manifest) olarak raporlanır; tamamlanmamış bir derleme olarak sunulmaz. Katalog, gömülü üretici manifestleri dahil olmak üzere bu manifestin ham üst verilerini gizli tutar. Kabul denetimi, sabitlenmiş baytlarını değiştirmeden aynı kimlikleri doğrular. Doğrulanmış özgün bir manifesti geri yükleyin veya kimlik bilgisi içermeyen bir uzak depo adresiyle yeni bir sürüm oluşturun; seçili bir manifesti düzenlemek özetini (digest) geçersiz kılar.

### Bağımsız proje işlemleri {#independent-project-operations}

Bir proje ekibi, CLI üzerinden veya Console'daki **Releases → Build** bölümünden bir denetleyici (controller) derlemesi gönderebilir. Her ikisi de aynı Netron servisine gönderim yapar. Döndürülen iş kimliği (job ID), işi istemciler genelinde tanımlar. İstemci kapatılsa bile iş denetleyici gözetiminde çalışmaya devam eder.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Kurulu araçları, derleme yuvalarını ve yayınlama desteğini incelemek için `omnitron --json release preflight` komutunu çalıştırın. Console derleme iletişim kutusu da aynı yetenekleri okur ve tek bir münhasır derleyiciye sahip eski denetleyicilere uyum gösterir. Farklı projeler eşzamanlı olarak derlenebilir. Yinelenen bir gönderim, mevcut iş kimliğiyle birlikte reddedilir. İşi takip etmek veya iptal etmek için bu kimliği kullanın. Denetleyici varsayılan olarak en fazla iki derleme başlatır; tek CPU'lu bir derleyicide ise bir derleme başlatır. Örnek (instance) yapılandırmasında `releaseBuildConcurrency` ayarını CPU, bellek, disk ve test servisi kapasitesine uygun şekilde belirleyin. Ek projeler gönderim sırasına göre bekler. Kuyruktaki bir işi iptal etmek, kurulum veya çalıştırma başlamadan önce işi kaldırır. Çalışan her işin kendi kaynak dizini, günlükleri, süreç grupları ve iptal sinyali vardır.

Kuyruktaki ve çalışan işler projenin **Releases** görünümünde listelenir. Genel çalışma alanı tüm projelerdeki etkin işleri gösterir. Operatörler bir işi iptal edebilir. İzleyiciler (Viewer) ilerlemeyi inceleyebilir. Ortam değişkeni geçersiz kılmaları (environment overrides) yönetici erişimi gerektirir. İş geçmişi ortam değişkeni adlarını saklar ancak değerlerini tutmaz. Bir denetleyici yeniden başlatmasından sonra nihai manifest sonucu kurtarır. Tamamlanmamış bir iş kesintiye uğramış olarak işaretlenir ve incelemeye açık tutulur. Yeniden denemek için yeni bir gönderim başlatın.

#### Nitelikli bir sürümü dağıtın {#deploy-a-qualified-release}

Node çalıştırılabilir dosyası, ABI ve libc dahil olmak üzere yürütme hedefiyle eşleşen bir makinede derleme yapın. Ön plan `release build` giriş noktası, çalışan bir denetleyicisi olmayan yalıtılmış CI derleyicilerini destekler. Yapılandırılmış, paylaşılan S3 uyumlu bir sürüm deposu, nitelikli sürümleri derleyici ile denetleyici arasında taşır. Dizin (index), tüm baytlar ulaştıktan sonra yayınlanır. Güncel yazıcılar her yükü (payload) SHA-256 ile adresler ve koşullu bir S3 PUT kullanarak format 2 dizinini işler. Aynı kimlik altında farklı derlemelere sahip eşzamanlı yayıncılar, kazanan yükün üzerine yazamaz. Aynı derlemenin eşzamanlı ölçümleri mevcut dizinle birleştirilir. Okuyucular, sürümü kurmadan önce her yükü ve manifesti doğrular.

Format 2 yazımlarını etkinleştirmeden önce paylaşılan bir depoya yayın yapan veya buradan veri çeken denetleyicileri yükseltin. Güncel okuyucular format 1'i de kabul eder. Değiştirilmemiş eski bir dizin format 1'de kalır. İçeriğini güncellemek veya bir onarım başlatmak doğrulanmış bir format 2 anlık görüntüsü yayınlar. Halihazırda kurulu uygulamalar kendi yerel seçimlerini kullanır. S3 uç noktası koşullu PUT işlemlerini ve güçlü ETag'leri (strong ETags) desteklemelidir.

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

Denetleyici yapılandırılmış bir hedef bildirdiğinde **Releases → Build a release**, **Publish verified build to shared store** seçeneğini sunar. Her iki istemci de aynı işi gönderir. Tüm kapılar (gates) geçildikten ve istenen yapıtlar derlendikten sonra yayınlama başlar. Nihai alındı, dizin SHA-256 özetini içerir. Bir denetleyici yanıtı kaybederse, işi inceleyin ve tamamlanan derlemeyi uzlaştırmak için `release push <id>` komutunu kullanın. Yalıtılmış bir derleyici hâlâ ön plan derlemesi çalıştırabilir ve denetlenmiş dizinini yapılandırılmış bir makineden `release push` ile yayınlayabilir.

**Releases → Deploy** ve yığının (stack) sürüm iletişim kutusu bir katalog seçimini veya tam bir sürüm kimliğini kabul eder. İlk denetim salt okunurdur. **Fetch and verify**, eksik bir sürümü denetleyici kataloğuna aktarır ve hedef kabul denetimini yineler. Hazırlık aşaması, yerel bir yığın için kurulu arşivleri de aşamalandırır (stage). Aynı eksik sürümü isteyen farklı yığınlardaki operatörler indirmeyi paylaşır. Tamamlanmamış bir yerel dizin inceleme için olduğu gibi bırakılır. Açıkça belirtilen bir `stack start --release` komutu, yapılandırılmış deponun kendisinden getirme işlemi yapabilir. Otomatik sürdürme ise kurulu seçimi kullanır.

Başlatma sırasında etkileşimli CLI ve Console; seçilen proje, yığın ve sürüm için değişen düğüm (node) ve uygulama gözlemlerini görüntüler. İletişim kutusu, yürütme devam ederken yığını açabilir. Tamamlanmış bir aktarım veya kullanılamayan bir ilerleme akışı başlatmayı sonlandırmaz. Dağıtımdan sonra başlatma alındılarını ve uygulama hazırlık durumunu inceleyin. Geri alma (rollback), aynı kabul ve başlatma işlemleri aracılığıyla önceki doğrulanmış sürümü kullanır. Bir migration kalıcı verileri değiştirdiğinde veritabanı uyumluluğunu kontrol edin ve yığına özgü bir kurtarma noktası saklayın.

Derleme yuvaları ve dağıtım kiralamaları (deployment leases) farklı kaynakları korur. Ayrık düğümlerde projeler bağımsız olarak dağıtılır. Değişmez (immutable) dağıtımlar, paylaşılan bir düğümde tanımlanmış bir yazıcı için beş dakikaya kadar bekler. Yığın bildiriminde `settings.deploymentLeaseWaitSeconds` değerini 0 ile 1800 arasında ayarlayın. Sıfır değeri çakışmayı hemen bildirir. `stack progress` ve Console dağıtım görünümü, meşgul düğümü ve onu tutan yığını gösterir. Beklerken edinilmiş diğer düğümler serbest bırakılır. Çakışma sonrasındaki ilk değişiklikten önce yeni bir kabul denetimi yapılır. Çözümlenmemiş bir uzak komut inceleme gerektirir. Değişmez bir dağıtım için kiralamalarını edinebilmek üzere tüm hedef düğümlerin erişilebilir olması gerekir.

Kontrol düzlemi (control-plane) tasarımı, paylaşılan ana bilgisayarlar için sahiplik sınırlarını ve hata senaryolarını açıklar. [Çok projeli dağıtım denetimi ve tasarımı](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Geçiş (migration) köken bilgisini inceleyin {#inspect-migration-provenance}

Bir uygulama yapıtı, sahibi olan Git paketini `artifacts[].packageSource` içinde kaydeder. `migrations` eşlemesi izlenen migration dosyalarını tanımlar; `migrationPrograms` ise dosya adlarında `migrations` geçmeyen kayıt defterleri (registries) dahil olmak üzere açıkça bildirilen giriş modüllerini tanımlar.

Bildirilen her giriş; kaynak yolunu, Git blob'unu ve SHA-256 özetini, ayrıca gerçek paketlenmiş kapanımdan (closure) gelen derlenmiş yolu ve SHA-256 özetini kaydeder. Derleyici, dağıtımla aynı veritabanı sahipliğini ve yığın geçersiz kılmalarını kullanır. `--for <stack>` ile yalnızca o yığının bildirimlerini kaydeder. Seçili bir yığın olmadığında yapılandırılmış yığınları birleştirir ve çakışan bağlamaları reddeder. Uygulama veya migration kodunu çalıştırmadan fiziksel dosyaları ve commit edilmiş kaynak baytlarını doğrular.

Program köken bilgisi, bir veritabanında hangi migration'ların çalıştırıldığını kanıtlamaz ve içe aktarılan her kaynak dosyanın envanterini çıkarmaz. Yeni bir migration eklendiğinde bir kayıt defteri değişebilir; parmak izi, değişmez migration dosyası eşlemesinden ayrıdır. Uygulanan migration gövdelerini veritabanı geçmişiyle karşılaştırmaktan paylaşılan Kysera çalıştırıcısı sorumlu olmaya devam eder. İçe aktarılan uygulamalar üreticinin kayıtlarını korur. Eski bir yapıtta kayıtların eksik olması **bilinmiyor** (**unknown**) anlamına gelir ve boş bir migration dosyası eşlemesi, migration programlarının bulunmadığını kanıtlamaz.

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

`trustedManifestSha256` değerini, incelenen depodan bağımsız olarak gözden geçirilmiş sürüm seçiminden edinin. Sonuç; tüketici yapıtını, özgün üreticisini ve hedefini, doğrulanmış kapanımı ve istenen her dosyanın boyutu ile SHA-256 özetini içerir. Varsayılan depo `releasesRoot` ile geçersiz kılınabilir.

İnceleme; sürüm yükleme, sınırlı çıkarma ve tam kapanım doğrulaması mekanizmalarını yeniden kullanır. İnceleme makinesinden farklı bir hedefi kabul eder ve hiçbir zaman uygulama kodunu içe aktarmaz, bir sahip (owner) başlatmaz veya kurulum kaydetmez. İstenen dosyalar fiziksel normal üyeler olmalıdır. Özetleme (hashing) akış hâlinde yapılır; `includeContents` etkinleştirildiğinde dosya başına en fazla 4 MiB ve istek başına en fazla 16 MiB desteklenir. Başlatma girişine ek olarak en fazla 64 dosya istenebilir. Özel geçici kopyalar hem başarı hem de başarısızlık durumunda silinir. Mevcut tam ağaç doğrulayıcısının kaynak sınırları hâlâ geçerlidir.

Bu işlem; dağıtım iznini, geçilmiş sürüm kapılarını, uygulama davranışını veya migration güvenliğini değil, yalnızca güvenilir manifeste karşı bütünlüğü kanıtlar. Kaydedilmiş bir derlenmiş başlatması, kapanımı veya hedefi olmayan eski bir arşiv reddedilir. Paylaşılan yükleyici seçili sürümdeki tüm arşivleri doğrular; bu nedenle eksik veya bozuk bir kardeş yapıt da incelemenin reddedilmesine yol açar.

### Yürütme hedefini eşleştirin {#match-the-execution-target}

Doğrulanmış bir uygulama arşivi derlenmiş kodunu, üretim bağımlılıklarını,
kurulu isteğe bağlı paketlerini ve çözümlenmiş eş (peer) bağımlılıklarını içerir. Arşivi hedef işletim
sistemi, mimari, Node ikili dosyası ve libc ile derleyin. `omnitron release show <release>` ve
**Releases → Built with** hedefi gösterir. Daha eski bildirimler *Target not
recorded* ifadesini gösterir. JSON çıktısı ayrıca Node yürütülebilir dosyasının özetini (digest) de içerir.

Uygulama kendi eksiksiz SDK'sına ve önyükleme (bootstrap) bağdaştırıcısına sahiptir. Yerel ve uzak
kurulum aynı arşivlenmiş bağımlılık grafiğini korur: paket baytları, eş bağımlılıklar,
isteğe bağlı bağımlılıklar ve modül kimlikleri derleme tarafından kabul edilenlerle aynı kalır.
Bağımsız olarak güncellenen bir sahip (owner), süreç denetimini ve birebir Node
yürütülebilir dosyasını sağlar; uygulamanın Titan veya Omnitron paketlerini değiştirmez.
Uygulama SDK commit'i ile sahip commit'i ayrı kimliklerdir ve farklı olabilir.

Her iki yol da aynı sınırlı arşiv açma ve kapanış (closure) doğrulamasını kullanır.
Yürütmeden önce arşiv özetini ve boyutunu, derlenmiş başlatma giriş noktasını,
özel paket grafiğini, tüm yükü, hedefi ve izin verilen Node seçeneklerini doğrularlar. Doğrulanmış
teslimat, bağımlılıkları kurmadan veya grafiği yeniden bağlamadan çevrimdışı çalışır.
Bir uyuşmazlık işlemi nedeni ile birlikte reddeder; kurulu bir arşivi değiştirmek yerine
gerekli hedef için yeniden derleyin veya bildirilen girdiyi onarın.

Uzak kabul ve doğrulanmış teslimat aynı kimliği doğrulanmış yerel (native) sahip
yoklamasını (probe) kullanır. Bu yoklama kayıtlı denetleyiciyi (supervisor), canlı süreci, mühürlü çalışma zamanını ve
özel Netron yerleşik yürütme protokolü 1'i doğrular. Yoklama, hedefi
denetleyiciden ve SSH oturum açma kabuğundan bağımsız olarak sahibin gerçek Node yürütülebilir dosyasıyla ölçer.
Kabul aşaması; platformu, mimariyi, Node sürümünü, yerel ABI'yi,
yürütülebilir dosya SHA-256 özetini ve libc'yi her bir yapıtın (artifact) üreticisiyle karşılaştırır. Eşleşen bir çerçeve (framework)
commit'i bu kanıtın yerine geçemez; farklı çerçeve commit'leri geçerlidir.

Alıcı arka uç, çıkarıcıyı (extractor) onaylanmış çalışma zamanından sağlar;
sahip ise yürütme bağlamasını (execution binding) sağlar. Teslimat, kayıt ve başlatma öncesinde
sahip kimliği, PID ve denetleyici dönemi (epoch) kontrol edilir.
Bilinmeyen bir protokol, bağımlı (coupled) bir arka plan süreci veya değişen bir yetki (grant) işlemi reddeder.
Bu kontroller mevcut rol ve alıcı yalıtımı (recipient-fencing) gereksinimlerini korur;
düğümler arası bir işlem (transaction) değildir. Daha eski bir sahip, daha yeni başlatma alındı belgesi (launch-receipt)
yetenekleri talep etmeden uygulamasının kendi uyumlu SDK'sını çalıştırabilir.

İsteğe bağlı `NODE_OPTIONS=--max-old-space-size=<MiB>` ayarı arşivde
kayıtlı değerle eşleşmelidir. Ek modül yolları, yükleyiciler (loader) ve ön yüklemeler (preload)
onaylanamaz. Sürüm önyükleme doğrulaması Git ağaçlarını sınırlı
yığınlar halinde inceler, dondurulmuş uygulama doğrulaması `treeSha256` değerini tek geçişte hesaplar
(ve klasik başlatmalar gereksiz içebakış öncesi doğrulamayı atlar), başlatma sonrasında ise
sahip, uygulama giriş noktasını, çalışma zamanını ve kurulu dosya ağacını doğrular.
Başlatma alındı belgesi, CLI ve Console'un teslimat geçmişini
bir sürecin fiilen çalıştırdığı sürümden ayırt etmesini sağlar.

### Kayıp bir yanıt sonrasında uzak başlatmayı yorumlayın {#remote-start-evidence}

Kesintiye uğrayan bir bağlantı iki ayrı soru bırakır. Alıcı düğüm uygulamayı başlattı mı? Denetleyici hangi sürümün çalıştığını doğrulayabilir mi? Başlatmayı tekrarlamadan önce alıcının başlatma alındı belgesini, çevrimiçi uygulama sayısını ve uygulama sağlığını kontrol edin.

Denetleyici, bir SSH yanıtı kaybolduktan sonra alıcının kapsamlı tanılama bilgisini (scoped diagnostic) okuyabilir. Bekleyen bir sonucu, zaman aşımını, kopan bir arka plan süreci bağlantısını ve değişen bir yapılandırmayı birbirinden ayırt eder. Kısmi bir başlatma çevrimiçi uygulama sayısını içerebilir. Ham CLI çıktısı alıcı düğümde kalır.

Tamamlanmamış tek kontroller ilk Docker sağlık yoklamaları olduğunda sağlama (provisioning) iki dakikaya kadar bekleyebilir. Uygulama kurulumundan önce aynı kapsayıcı kimliklerini ve eksiksiz sağlama sonucunu kontrol eder.

### Yerel bir yığını sabitleyin {#pin-a-local-stack}

Yerel bir yığın, uygulama kodunu geliştirici çalışma kopyasından ayrı tutabilir.
Seçilen sürümü, gelecekteki başlatmalarda kullanılacak arşivi ve bildirimi belirler.
Kayıtlı projenin yapılandırması yine de çalışma dizinlerini,
ortamı, veri konumlarını ve altyapıyı sağlar. Hiçbir zaman sürüm seçmemiş bir yığın
çalışma ağacından başlatılmaya devam eder.

Kabul aşaması, yapılandırmanın kaynak girdilerini sürüm commit'i ile karşılaştırır.
Göreli içe aktarmalar aynı depo içindeki herhangi bir yerdeki kardeş yapılandırmalara veya paylaşılan dosyalara erişebilir;
bu dosyalar ve dağıtılan yapılandırma dizinleri kontrole dahil edilir.
Kullanılan bir sembolik bağlantı ve çözümlenmiş hedefinin her ikisi de kontrole katılır:
yalnızca bağlantıyı değiştirmek, mevcut baytları birebir aynı olan başka bir yapılandırmayı
sessizce seçemez. Dizin yollarındaki bağlantılar dahil kullanılan her bağlantı izlenmelidir;
çözümlenmiş hedefi aynı depo içinde kalmalıdır ve yok sayılan (ignored) bir kaynak girdisi olamaz.
Aynı kurallar dağıtılan yapılandırma dosyaları tarafından kullanılan bağlantılar için de geçerlidir.
İzlenmeyen veya depo dışına çıkan bağlantılar, yok sayılan hedefler, depo dışından içe aktarılan kod
ve kendi doğrulanmış bağlaması olmayan bir Git alt modülü içindeki kaynaklar kabulü reddeder.

Bir girdi envanteri hatası hazırlığı durdurur; kontrol edilen dosya kümesini sessizce küçültmez.
Yapılandırma tarafından açıkça okunan makineye özel gizli bilgiler (secret) gibi sıradan yok sayılan çalışma zamanı dosyaları,
baytları sürüm commit'ine göre doğrulanmayan çalışma zamanı girdileri olarak kalır.
Bu istisna, yok sayılan içe aktarılmış kodu veya kullanılan bir sembolik bağlantının yok sayılan hedefini kabul edilebilir hale getirmez.
Bir kaynak alındı belgesi, güvenilir yapılandırma kodunun okuyabileceği her harici dosyayı veya hizmeti onaylamaz.

1. Proje sürümünü yerel yürütme hedefi için derleyin. Her uygulamanın
   paketlenmiş bir giriş noktasına ve eksiksiz bir üretim bağımlılık grafiğine ihtiyacı vardır. Önyükleme (bootstrap)
   uygulamaları kendi uyumlu Titan ve Omnitron bağdaştırıcılarını çözümlemelidir. Varsayılan olarak
   paketlenmiş önyükleme `dist/bootstrap.js` dosyasıdır. Paketi içinde farklı bir derlenmiş JavaScript dosyası seçmek için
   uygulamanın `releaseEntry` ayarını belirleyin.
2. `omnitron --json stack prepare-release <project> <stack> <release>` komutunu çalıştırın.
   Hazırlık, arşivleri doğrular ve bunları özel bir dizinde aşamalandırır (stage).
   Yığın trafik sunarken çalışabilir. Başarılı bir hazırlık
   `prepared: true`, `ok: false`, `state: "requires-stop"` bildirebilir. Dosyalar
   hazırdır ancak etkin uygulamalar hâlâ önceki kodu kullanmaktadır.
   Bağımsız sahipli bir yerel yığın için `declarations: "refresh-required"`,
   denetleyicinin korumayı (preservation) gözden geçirebilmesi için önce bu özel adaydan bildirimlere (declaration) ihtiyaç duyduğu anlamına gelir.
   Bir yönetici, mevcut dağıtım hizmet verirken
   `omnitron topology refresh <project> <stack> --release <release>` komutunu çalıştırır.
   Uygulama bazlı yakalama hatalarını inceleyin.
   Kabulü tekrar kontrol edin ve durdurmayı planlamadan önce gerçek kaynakları gözden geçirmek için
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` komutunu çalıştırın.
   Durdurma gerektiren bir yerleştirme hâlâ bu durumu bildirir.
3. `omnitron --json stack status <project> <stack>` çıktısından mevcut seçimi kaydedin
   ve bir uygulama bakım penceresi üzerinde anlaşın. Veritabanlarını ve diğer
   yığın kapsayıcılarını çalışır durumda tutmak için
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` çıktısını gözden geçirin, ardından
   aynı modu `--review <digest>` ile yürütün. Bu işlem uygulamaları durdurur,
   otomatik devam etmeyi (automatic resume) devre dışı bırakır ve altyapı sahipliği ile
   seçilen sürümü korur. İlerlemeden önce her durdurma alındı belgesini onaylayın.
   `--keep-infrastructure` seçeneğini yalnızca gözden geçirilen plan kapsayıcı kaldırmayı içeriyorsa çıkarın.
   Kurtarma için önceki sürümü veya çalışma ağacını erişilebilir tutun.
4. `omnitron stack start <project> <stack> --release <release>` komutunu çalıştırın.
   Uygulama hazırlığını ve kaynağa özgü sağlık kontrollerini doğrulayın. Denetleyici kurtarması dahil sonraki yalın bir
   başlatma aynı bildirimi seçer. Proje yeniden yüklemeleri fiziksel sürüm girişini korur.

Denetleyici, seçilen kimliği ve bildirim SHA-256 özetini SQLite'ta saklar. Sahip,
tanımları değişirken uygulamaları yalıtılmış (fenced) tutar. Sahip geçiş sırasında bir onay (acknowledgement) kaybederse,
işlemi tamamlamak için açık bir başlatma komutu vermeden önce yığını inceleyin.
Değişen veya eksik sürüm içerikleri başlatmayı engeller.

Denetleyici çökme kurtarmasını test etmeden önce yeni nesil için
`execution.recovery.status` değerinin `ready` olduğunu kontrol edin. Bir uygulamayı durdurmak veya
başlatmak önceki sertifikayı geçersiz kılar. Bir sonraki sertifikadan önce gerçekleşen bir çökme,
yerleşik sahibin uygulamalarına hizmet vermeye devam etmesine ve
denetleyicinin (supervisor) uzlaştırma (reconciliation) beklemesine neden olur. Bkz. [Arka uç çökmesi sonrası kurtarma](./backend-handoff.md#recovery-after-a-backend-crash).

Geri almak (rollback) için etkilenen uygulamaların durduğunu doğrulayın ve önceki sürüm kimliği ile aynı
başlatma komutunu çalıştırın. Orijinal kaynak çalışma ağacıysa
`omnitron stack start <project> <stack> --working-tree` kullanın.
Bu seçim sonraki yeniden başlatmaları etkiler. Veritabanı geçişleri (migration), harici yazmalar ve
kesinti sırasında gelen olaylar kendi uyumluluk ve kurtarma planlarına ihtiyaç duyar.
Kod geri alması bu verileri geri yüklemez.

Yerel bir sabitleme, macOS veya Linux üzerinde bağlı bir bağımsız yürütme sahibi
ve derleme zamanında kaydedilmiş Node yürütülebilir dosyası özetini gerektirir. Başka bir denetleyicinin sahip olduğu bir tahsis (allocation)
sürümünü o denetleyiciden alır. Değiştirilebilir bir çalışma ağacı statik dizini sunan yerel bir ağ geçidi (gateway)
bu sürüm seçimini kullanamaz. Arşiv dışındaki bir betiğe veya sembolik bağlantıya dayanan bir uygulamanın
sabitlenebilmesi için önce bu bağımlılığı paketlemesi gerekir.

### Yerel bir yığının uygulamalarını değiştirme {#changing-a-local-stacks-applications}

Yerel bir yığın uygulama eklediğinde veya kaldırdığında aynı sürüm hazırlığını,
gözden geçirilmiş durdurmayı ve açık başlatmayı kullanın. Sabitlenmemiş bir geliştirme yığını,
kayıtlı yapılandırmasıyla aynı sahip sözleşmesini kullanır. Sahip
`stoppedStackReconciliation@1` yeteneğini bildirmelidir (advertise). CLI `stack prepare-release` komutu ve Console'un sürüm kabulü,
korunan hangi kayıtların kullanımdan kaldırılacağını gösterir. Daha eski bir sahip,
seçilen sürüm değişmeden önce gerekli sahip yükseltmesini bildirir.

1. Önceki yapılandırmayı, sürümü ve veri kurtarma planını saklayın. İçe aktarılan tüm uygulamalar için
   eksiksiz üretici arşivleri de dahil olmak üzere yeni yapılandırmayı ve sürümü hazırlayın.
   Paylaşılan bir worker'ın betik özeti (hash) tek başına içe aktardığı SDK'yı sabitlemez.
2. **Tüm eski yığının** durdurulmasını gözden geçirin ve tamamlayın. Korunan envanteri,
   hedef yapılandırmadan halihazırda kaldırılmış uygulamaları da içerir.
   Veritabanlarının ve diğer kapsayıcıların kalması gerektiğinde `--keep-infrastructure` kullanın.
3. Yeni sürümü açıkça başlatın. Sahip birebir durdurulan nesilleri doğrular,
   geçerliliğini yitirmiş kaynak izlemelerini (source watch) sonlandırır, korunan tanımları günceller
   ve hedef grafiğin dışındaki kayıtları kullanımdan kaldırır. Ardından normal
   bağımlılık sıralı başlatmayı kabul eder. Günlükler, yapıtlar ve altyapı korunur.
4. Her uygulamanın gözlemlenen sürümünü ve sağlığını doğrulayın. Bir denetleyici kesintisi sonrasında
   gerçek sahip durumunu inceleyin ve seçilen başlatmayı açıkça yeniden deneyin.
   Soğuk kurtarma (cold recovery) aynı SQLite seçimini okur. Önyükleme (boot) ve otomatik devam etme,
   korunan uygulamaları kendi başına asla kaldırmaz.

Geri alma için mevcut yığını durdurun, önceki yapılandırmayı geri yükleyin ve
önceki sürümünü açıkça seçin. Önceden kullanımdan kaldırılmış kayıtlar
bu orijinal mühürlü yapıtlardan oluşturulur. Bayat bir plan, doğrulanmamış süreç çıkışı,
tamamlanmamış işlem veya başarısız kalıcı yazma geçişi engeller;
başarılı bir kaldırma olarak değerlendirilmez.

`stoppedStackReconciliation` yeteneğini bildiren bir alıcıda geri döndürülebilir tek uygulamalı genişletmeler için
`omnitron stack check-release` ve `omnitron stack start`, temiz bir şekilde geri dönmek amacıyla
`--infrastructure preserve --add-application <name>` (başlatma bağımlılığı veya geçişi olmayan tek bir bağımsız uygulama için)
ve (`--deployment-review` ile birlikte) `--return-expansion <digest>` seçeneklerini kabul eder.

Böylece ayrı bir geliştirme yığını HMR sağlarken paylaşılan hizmetler yığını
mühürlü üretici grafiğini koruyabilir. Mevcut karma bir yığını bölmek yine de
o eski yığına ait tüm uygulamaların gözden geçirilmiş tek bir durdurmasını gerektirir. Bu durum
uygulama başına kalıcı genel durdurma veya kaynak seçimi sağlamaz ve
etkilediği paylaşılan hizmetleri gözden geçirmeden tüm yığın geçişini güvenli hale getirmez.

### Geliştirme modu ve seçili bir sürüm {#development-mode-and-a-selected-release}

Yerel bir yığın, kayıtlı çalışma ağacını ya da seçili bir sürümü çalıştırabilir. Yerel bir ana bilgisayar, `cwd` olarak kullanılan bir proje kopyası (checkout) ve `watch: true` ayarı, çalışan kodun bu kopyadan geldiğini göstermez. Her uygulamanın gözlemlenen sürüm kimliğini ve giriş noktasını inceleyin. Paketlenmiş statik bir web sunucusu Vite çalıştırmaz veya HMR sağlamaz; proje kopyasını düzenlemek o sunucuyu güncelleyemez.

Mevcut kalıcı seçim **tüm yığın** için geçerlidir. `stack start --working-tree`, tüm uygulamalar için sonraki başlatmaları değiştirir ve o yığının gözden geçirilmiş şekilde durdurulmasını gerektirir. `project reread` seçili bir sürümü korur. Şu anda çalışma ağacı ile sürüm kodu arasında uygulama bazında kalıcı bir geçiş yoktur. Bunu simüle etmek için kurulu bir yükü değiştirmeyin veya bir sahip (owner) girdisini özel olarak yeniden tanımlamayın: bu durum seçimi atlar ve kurtarma sırasında kaybolabilir.

Güvenilir bir uygulama bazlı geçiş; başlatma, yeniden okuma ve tanılama süreçlerinde aynı kalıcı kaynak seçiminin kullanılmasını ve seçili uygulamalara kapsamlandırılmış bir sahip geçişini gerektirir. Diğer süreç kimliklerini korumalı, denetleyici kesintilerine dayanıklı olmalı ve geri alma (rollback) için önceki kaynağı saklamalıdır. Bu sözleşme uygulanıp doğrulanana kadar, paylaşılan bilimsel servisler veya üretim servisleri içeren bir yığın, önyüz düzeltmesi amacıyla geliştirme moduna geçirilmemelidir.

### Başka bir projeden uygulama kullanma {#use-an-application-from-another-project}

Bir tüketici, bağımsız olarak derlenmiş bir üretici sürümünden tek bir uygulamayı sabitleyebilir. Üretici sürümü halihazırda denetleyici sürüm deposunda mevcut olmalıdır. Kimliğini ve tam `manifestSha256` değerini `omnitron --json release show <release-id>` ile alın; Console aynı özeti **Releases → Built with → Manifest SHA-256** altında gösterir. Her iki değeri de tüketici yapılandırmasına kaydedin:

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

Tüketiciyi olağan `omnitron release build` komutuyla derleyin. Bu komut üretici geçitlerini, arşiv boyutunu ve özetini, dondurulmuş giriş noktasını, paket kaynağını ve yürütme hedefini denetler. Bu kayıtlara sahip olmayan eski bir arşiv içe aktarılamaz. Bir tüketici takma adı (alias), uygulamanın yığındaki adını değiştirir; arşivi yeniden derlemez veya üreticinin SDK'sını değiştirmez. Tüketici, üretici bildiriminin tam baytlarını ve arşivini taşır; böylece bağımsız üretici sürümü daha sonra depodan kaldırılsa bile kendi kendine yeterli kalır. İç içe geçmiş içe aktarmalar her üretici referansını ve bağımsız geçit sonuçlarını korur.

**Releases → Artifacts** altında, bir uygulamanın kaynağını genişleterek üretici deposunu ve commit'ini, SDK commit'ini, hedefini ve bildirim zincirini görebilirsiniz. CLI metin ve JSON çıktıları da uygulama bazında aynı köken bilgisini gösterir. Tüketicinin üst düzey kaynak alanları hâlâ kendi derlemesini tanımlar. Bunlar kaydedilmiş derleme girdileridir; güncel başlatma gözlemleri **Deployment state** bölümünde kalır.

İçe aktarılan uygulamalar şu anda doğrulanmış **yerel** sürüm kurulumunu kullanır. Tüketici sürümünü yukarıda açıklandığı gibi hazırlayın ve seçin. Üreticinin Node çalıştırılabilir dosyası, ABI'si ve platformu yerel yürütme sahibiyle eşleşmeli, kendi bağdaştırıcısı ve bağımlılıkları ise arşiv içinde kalmalıdır. Varsayılan çalışma dizini kurulu pakettir. Açık bir `cwd`, harici değiştirilebilir verileri işaret edebilir ancak bir geliştirme kopyasından çalışma zamanı kodu veya bağımlılıkları yeniden dahil etmemelidir. Bir `releaseFrom` girdisi ayrıca `bootstrap`, `script`, `releaseEntry`, `releaseRoot` alanlarını geçersiz kılamaz veya bir izleyiciyi (watcher) etkinleştiremez.

Hazırlık aşaması, üretici önyüklemesini (bootstrap) çalıştırmadan kodu doğrular. Ön koşul ve topoloji ayrıntıları, bildirimi normal uygulama yaşam döngüsü üzerinden erişilebilir olana kadar bilinmez; çözümlenemeyen bir içe aktarma açıkça raporlanır. Seçili bir sürüm değiştirilirken, geçiş (migration) denetimleri gerçek üretici paketini ve mevcut geçiş dosyalarını karşılaştırır. Eksik önceki köken (provenance) bilgisi veya değişmiş uygulanmış geçişler güncellemeyi engeller.

İçe aktarılan bir uygulamanın uzak dağıtımı, sağlama (provisioning) veya kayıt değişikliklerinden önce reddedilir. Bunun için üretici tarafından yakalanmış dağıtım bildirimleri ve uyumlu bir uzak sahip gerekir; yerel bir içe aktarma bu yetenekleri sağlamaz. Daha eski yerel sahipler, başlatma makbuzu bildirmeden doğrulanmış paketi çalıştırabilir. Seçili sürüm ve incelenen dosyalar yararlı kanıtlar olmaya devam eder, ancak hiçbiri doğrulanmış güncel süreç kimliği olarak sunulmaz.

### Yerel bir Docker servisine sürüm yapıtı bağlama {#mount-a-release-artifact-in-a-local-docker-service}

Ağ geçidi (gateway) gibi bir servis, bir uygulama yapıtında (artifact) paketlenen dosyalara ihtiyaç duyduğunda `infrastructure.artifactVolumes` kullanın. Örneğin bir ağ geçidi, `web` adlı sabitlenmiş bir uygulamanın `dist/public` dizinini sunabilir:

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

`web` uygulamasını `apps` içinde tanımlayın. Dosyalarını ağ geçidi sunuyorsa ve yığının bir web süreci başlatmaması gerekiyorsa `enabled: false` ayarlayın. Sürüm oluşturucu, başvurulan yapıtı dahil eder, bağlama (mount) bildirimini denetler ve tanımlanan tüm geçiş programlarını kaydeder. İlk tüketici sürümünü derlemek için çalışan bir yığın veya mevcut bir tüketici kurulumu gerekmez.

Yığını başlatmadan önce tüketici sürümünü hazırlayın ve seçin. Omnitron kurulu yükü doğrular ve dizinini `target` konumuna salt okunur olarak bağlar. CLI ve Console'daki yığın tanılaması, hâlâ seçim bekleyen uygulamayı, servisi ve hedefi adıyla belirtir. Topoloji, tanımlanan servisi yapıtı kurulmadan önce de gösterebilir.

### Çalışan uygulamanın kökenini okuma {#read-the-executing-applications-origin}

Paketlenmiş bir uygulama, kalıcı çıktısını başlatılması için onaylanan baytlarla ilişkilendirmek amacıyla genel `@omnitron-dev/omnitron/runtime` giriş noktasını kullanabilir. Normal Omnitron önyüklemesi, erken (eager) sağlayıcılar başlatılmadan önce Titan bağımlılık enjeksiyonu üzerinden `RUNTIME_CONTEXT` sağlar. Bu durum Titan'ın kendisine Omnitron bağımlılığı eklemez.

`InstalledRuntimeContext` iki açık duruma sahiptir:

| Durum | Anlamı | Uygulama davranışı |
| --- | --- | --- |
| `verified` | Derlenmiş giriş noktası, kurulu yük, SDK bağlaması, Node çalıştırılabilir dosyası ve izin verilen seçenekler özel kurulum makbuzuyla eşleşir. | Yeni çıktıyla birlikte üretici ve tüketici kimliğini kaydedin. |
| `unavailable` | Geliştirme ortamı veya eski bir kurulum uyumlu bir köken sözleşmesine sahip değildir. | Bilinmeyen köken (provenance) bildirin veya bunu gerektiren bir işlemi reddedin. |

Hatalı biçimlendirilmiş üstveri, değiştirilmiş bir yük veya uyumsuz bir çalışma zamanı `RuntimeOriginVerificationError` fırlatır. Bu hatalar hiçbir zaman kullanılamaz (`unavailable`) bir bağlama dönüşmez. Doğrulanmış önyükleme alt süreçleri, derlenmiş modülleri aynı denetlenmiş kurulumdan yüklemelidir. Çalışma ağacı geliştirmesi olağan yükleme yolunu korur.

Doğrulanmış bağlam `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` ve `observedAt` alanlarını içerir. İçe aktarılan yapıtlar özgün üreticinin sürümünü, bildirimini, arşivini, proje commit'ini ve SDK commit'ini korur. Tüketici, seçili sürümü ve uygulama takma adını ayrı ayrı kaydeder. Yerel hazırlık ve uzak makbuz üretimi aynı köken eşlemesini kullanır. Uyumlu bir sahip bir tüketici bağlamasını doğruladığında, CLI ve Console uygulamalarını bu seçili sürüm altında gruplar ve genişletilmiş kanıtlarda her bir özgün üreticiyi korur. Bu nedenle tek bir tüketici sürümü içindeki farklı üreticiler çakışan dağıtımlar olarak yanlış yorumlanmaz. Eksik veya hatalı biçimlendirilmiş tüketici kanıtı hiçbir zaman onaylanmış bir seçime dönüşmez; eski başlatma makbuzları özgün anlamlarını korur.
Uzak içe aktarmalar yukarıda açıklanan dağıtım kısıtlamalarına tabi olmaya devam eder.

`ownerAttestation` açıkça `null` değerindedir: başlatma yükü doğrulaması, bir süreç sahibi başlatma makbuzu veya çalışan belleğin sürekli doğrulaması değildir. Daha eski bir sahip, başlatma kimliği bildirilmeden uygulamayı yürütebilir. Uygulama SDK'sı desteklenmeyen sahip yetenekleri ekleyemez.

Tek başına derlenmiş bir betik için işe başlamadan önce `verifyInstalledRuntime(new URL(import.meta.url))` çağırın. Bu, gerçek betik giriş noktasını doğrular; ortam değişkenleri, bir kaynak kopyasının Git HEAD'i ve bir paket sürümü bunun yerine geçemez. Tarayıcı DTO'ları, dosya sistemi veya süreç API'lerini içe aktarmadan `@omnitron-dev/omnitron/runtime/identity` konumundan `ArtifactIdentity`, `assertArtifactIdentity` ve `parseArtifactIdentity` öğelerini kullanabilir. Ayrıştırma altı kimlik alanını doğrular; bir yapıtı onaylamaz veya çağıranın doğru üstveri sağladığını kanıtlamaz.

Bir veri toplayıcı için, harici bir akışı açmadan önce bu bağlamla bir veri alım (ingestion) oturumunu kesinleştirin ve bu oturum kimliğini sonraki işleme aşamaları boyunca koruyun. Geçmiş satırları veya başka bir üreticinin mesajlarını geçerli toplayıcının çalışma zamanıyla yeniden etiketlemeyin. Eksik geçmiş kanıtlarını açıkça belirtin.

### Projeye özgü bir sürüm paketleme {#package-a-project-specific-release}

Bir proje kendi imzalı bildirimini veya yerel (native) yapıtlarını eklediğinde başsız (headless) `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın. Yeni bir hazırlık (staging) dizinini onaylı dosyalarla doldurun, ardından bildiriminizi eklemeden önce özetleri (hash) oluşturun.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sembolik bağlantıları (symlink) reddeder. Arşiv yazıcı ayrıca bağımlılık grafikleri için dahili göreli bağlantıları destekler, girdileri sıralar, çalıştırılabilirlik bitlerini korur ve dosya sistemi zaman damgalarını kaldırır. İki derleyici aynı anda tamamlandığında, münhasır oluşturma mevcut bir sürümü korur.

## Derleme ve inceleme {#build-and-inspect}

Projeyi kaydedin ve `pnpm-lock.yaml` dosyasını commit edin. Seçilen proje commit'i, denetleyicinin framework'ü nasıl edineceğini belirler.

- **Paket kayıt defteri.** Bir çalışma alanı importer'ında `@omnitron-dev/omnitron` bağımlılığını bildirin. Denetleyici, projenin kayıt defteri yapılandırmasını çözümler, orijinal arşivleri kilit dosyasındaki SHA-512 özetleriyle karşılaştırır, ortak kaynak commit'lerini doğrular ve kurulu paket dosyalarını kontrol eder. Yan yana bir Omnitron çalışma kopyası (checkout) gerekmez. Arşivler eksiksiz bir `gitHead` içermelidir; bu kanıtı taşımayan eski paketler kendi framework commit'lerini doğrulayamaz. Kayıt defteri kimlik bilgileri sürüm manifestosuna değil, paket yöneticisi yapılandırmasına aittir.
- **Commit edilmiş framework arşivleri.** Bir çalışma alanı yerel framework tarball'larını Git'e sabitleyebilir. Tam kaynak commit'ini `--omni-commit <sha>` ile sağlayın. Sürüm oluşturucu, seçilen kaynaktan bu commit'i bağımsız olarak derler, paket içeriklerini arşivlerle karşılaştırır, kilit dosyasındaki SHA-512 özetlerini kontrol eder ve kurulu paket dosyalarını doğrular. Herhangi bir barındırma sağlayıcısı veya dal (branch) adı zorunlu değildir. Tüketici proje tarafından yazılan bir manifesto tek başına paket kökenini kanıtlayamaz.
- **Bağlı çalışma kopyası.** Framework geliştirme için çalışma alanı bağlantılarını tek bir Omnitron çalışma kopyasına yönlendirin. Denetleyici, bağlı paketleri temiz bir klondan derler. Bağlı paketlerle kayıt defterinden gelen framework paketlerini karıştırmak derlemeyi başarısız kılar.

### Derleme sonucunu okuma {#read-the-build-result}

Saklanan bir manifesto paketlemenin tamamlandığı anlamına gelir; sürümün kontrollerden geçtiği anlamına gelmez. CLI ve Console, kaydedilmiş aynı kapı (gate) ve çıktı (artifact) sonuçlarını yorumlar. `release build` yalnızca kaydedilen her kontrol geçtiğinde ve hiçbir çıktı başarısız olmadığında **0**, başarısız bir kontrol veya çıktı olduğunda **1**, kontroller eksik veya tamamlanmamış olduğunda ise (`--skip-gates`, zaman aşımları ve sonlandırılan kontroller dahil) **2** çıkış koduyla sonlanır. Bir başarısızlık, tamamlanmamış kontrollere göre önceliklidir. Sinyaller ve daha önceki derleme istisnaları kendi olağan sıfır olmayan çıkış kodlarını korur.

Console başarısız bir derlemeyi başarısız olarak işaretler, ilgili kapı veya çıktı nedenini gösterir ve tanılama için sürüm kimliğini, manifestoyu, günlükleri ve tekil sonuçları saklar. Başarılı derleme kontrolleri dağıtım yetkisi vermez: sürüm seçilirken hedef, kaynak, çalışma zamanı, rol ve yaşam döngüsü kabul (admission) kontrolleri yine çalıştırılır.

### Bir SDK kaynağı seçme {#choose-an-sdk-source}

Depo konumu ve güven ayrı konulardır. Omnitron kaynak geçmişini incelemek için bir barındırma sağlayıcısının API'si yerine Git'i kullanır. GitHub, GitLab, özel sunucular, yansılar (mirror) ve yerel depolar aynı sözleşmeyi kullanır. Resmi paketin deposu, meta verileri tarafından sağlanan bir varsayılandır; bir platform gereksinimi değildir.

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

`repository` asıl SDK kaynağını seçer. `ref` isteğe bağlıdır: tam bir `refs/heads/...` ifadesi, tam commit'in o dala ait olmasını gerektirir; tam bir `refs/tags/...` ifadesi ise o etiketle eşleşmesini gerektirir. Belirtilmemesi `main` anlamına gelmez. Yapılandırma seçilen proje commit'inden okunur. Seçim tek bir sırayı izler: derleme geçersiz kılması (override), commit edilmiş `omnitron.framework` ve ardından kilitlenmiş framework paketinin depo meta verileri. Depo meta verisi olmayan eski paketler, derleyici paketinin bildirdiği depoyu kullanır. Bağlı geliştirme, açıkça başka bir kaynak seçilmediği sürece bağlı çalışma kopyasını kullanır. Geçersiz bir açık yapılandırma, sessizce başka bir kaynak seçmek yerine başarısız olur.

Derleme başına yapılan bilinçli bir geçersiz kılma (override) bu seçimin yerini alır:

Console veya RPC üzerinden başka bir SDK deposu seçmek ya da boş olmayan herhangi bir ortam değişkeni geçersiz kılması sağlamak, derleme başlamadan önce geçerli bir yönetici oturumu ve kalıcı bir denetim amacı (audit intent) gerektirir. Git, paket yöneticileri veya yorumlayıcılar için kaynak betikleri ve ortam ayarları, denetleyicinin işletim sistemi kullanıcısı olarak kod çalıştırabilir. Denetim kaydı ortam değişkeni adlarını saklar, değerlerini asla saklamaz. Boş bir ortam nesnesi geçersiz kılma sayılmaz. Operatörler, commit edilmiş kaynak ayarlarını ve mevcut denetleyici ortamını kullanarak kayıtlı projeleri derlemeye devam edebilir. Yerel CLI, çağrıyı yapan işletim sistemi kullanıcısının mevcut erişimiyle çalışır; ortam doğrulaması yine uygulanır.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Entegrasyonlar ve tarayıcı formları, aynı isteği `@omnitron-dev/omnitron/release-source` içindeki saf `parseFrameworkSource` işleviyle doğrulayabilir. Bu işlev `FrameworkSource` sözleşmesini döndürür ve bilinmeyen alanları, belirsiz ref'leri ve kimlik bilgilerini reddeder; kod çekmez veya derleme izni vermez.

Console derleme iletişim kutusu aynı seçenekleri **SDK source** altında sunar. Olağan derlemeler ek alan gerektirmez. CLI ve Console, derleme ilerlemesinde seçilen depoyu, ref'i ve tam commit'i raporlar. Geçersiz kılmalar derleme isteğiyle birlikte kaydedilir ve ortaya çıkan manifesto çözümlenen depoyu, tam commit'i ve varsa gerekli ref'i saklar. Console, geçerli yönetici erişimi olmadığında veya eski bir denetleyici destek bildirmediğinde geçersiz kılmaları devre dışı bırakır; bu denetleyiciler önceki kaynak seçimi davranışını korur. Kimlik bilgileri Git'in SSH aracısında veya kimlik bilgisi yardımcısında (credential helper) kalmalıdır; parola veya HTTP belirteci (token) içeren URL'ler istek günlüğe kaydedilmeden önce reddedilir.

Kayıt defteri indirmeleri pnpm'in kendi yapılandırmasını, kimlik doğrulamasını ve HTTP istemcisini kullanır. Seçilen temiz çalışma alanı `pnpm-workspace.yaml` ve `.npmrc` dosyalarını sağlar; kullanıcı yapılandırması ise yalnızca kullanıcıya özel `tokenHelper` komutları dahil kimlik bilgilerini sağlar. Kapsam (scope) kayıt defterleri, TLS ve proxy seçenekleri, dondurulmuş kurulumla (frozen install) aynı öncelik sırasını izler. İndirme doğrulaması asla paket yaşam döngüsü veya `.pnpmfile` kancalarını (hook) çalıştırmaz. İçeriklerinin paket kimliğini doğrulayabilmesi için önce orijinal sıkıştırılmış baytların commit edilmiş SHA-512 ile eşleşmesi gerekir.

Denetleyiciyi `GIT_DIR` veya `GIT_OBJECT_DIRECTORY` gibi Git depo/nesne yönlendirmeleri olmayan olağan bir ortamda çalıştırın. Kaynak doğrulaması, hangi deponun incelendiğini değiştirebilecekleri için bu geçersiz kılmaları reddeder. Sürüm yürütücüsü çevresel ortam anahtarlarını devralır. Bir anahtarın kaldırılmasını gerektiren dahili bir kayıt defteri isteği, bir işçi (worker) başlatılmadan önce reddedilir; kısmi bir ortam izole bir süreç ortamı olarak ele alınmaz. Git kimlik bilgisi yardımcıları ve SSH yapılandırması kullanılabilir kalır.

### Yerel kaynaklardan derleme {#build-from-local-sources}

Kayıtlı projenin yerel Git çalışma kopyası seçilen commit'ini sağlar; bu yerel girdileri klonlamak için erişilebilir bir proje barındırma hizmeti gerekmez. Commit'i yalnızca derleme makinesinde mevcut olduğunda yerel bir SDK deposunu açıkça kullanın:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Derleyici yine de temiz klonlar oluşturur, dondurulmuş kurulumu ve bildirilen kapıları gerçekleştirir ve arşiv içeriklerini doğrular. Hazırlanmış bağımlılıklar veya erişilebilir bir kayıt defteri gereklidir; yerel Git seçmek eksik paketleri erişilebilir hale getirmez. Tamamen çevrimdışı bir derleme için önce bu bağımlılıkları ve kapı fikstürlerini (fixture) hazırlayın.

Kaynak yayını (publication), derleme zamanında yapılan ayrı bir gözlemdir. Yerel bir depo, uzakta yayımlanmamış olsa bile geçerli bir derleme girdisi olabilir. Bir ağ hatası veya erişilemeyen geçmiş, bir commit'in yayımlanmadığının kanıtı değil **unverified** durumudur. Yalnızca önbelleğe alınmış uzak izleme dalları (remote-tracking branch) yayını doğrulamaz. Dağıtım için doğrulanmış uzak yayının gerekip gerekmediğine yığının `release.requireOnRemote` ilkesi karar verir. Belirtilmediğinde veya `false` olduğunda yayın bir ön koşul değildir; ancak bir sürüm yine de diğer tüm gereksinimleri karşılamalıdır. Açıkça `true` ayarlandığında, içe aktarılan üreticiler dahil her durumda zorunlu tutulur. Kaynak geçersiz kılmaları kapıları, sağlama toplamı kontrollerini veya bu ilkeyi atlamaz. Bu durumlar bir uygulamanın nerede çalıştığını asla göstermez. Çevrimdışı kullanım ayrıca seçilen kaynakların, bağımlılıkların ve bildirilen kapıların o ortamda mevcut olmasını gerektirir.

Console'da **Releases → Built with** bölümü ve `omnitron release show` CLI komutu, framework kaynağını ve paket sayısını belirtir. Kaydedilen npm sürümlerini ve bütünlük özetlerini incelemek için CLI'da `--json` kullanın. Uzak bir yığında, kayıt defteri tabanlı bir sürüm doğrulanmış bir yürütme sahibi (execution owner) ve uyumlu bir Node hedefi gerektirir. Uygulama SDK'sı, üretici tarafından tanımlanan tam paketlenmiş graf olarak kalır; sahibin SDK commit'ini paylaşması gerekmez. Tek başına bir arka uç (backend) yükseltmesi, uygulamaların başında daha eski bir yürütme sahibini bırakabilir.

Sürüm kabulü (release admission), yerel (native) kanıtları kurulumla aynı kayıtlı SSH kimlik bilgileri, ana bilgisayar doğrulaması ve özel Netron uç noktası üzerinden alır. Uyumluluğu genel daemon sürümünden çıkarmaz veya bir uygulamanın denetleyicinin SDK'sını kullanmasını şart koşmaz. Mevcut uzak yönetilen sahip yoklaması (probe) Linux systemd kurulumlarını destekler; yerel kurulum ise yerel ana bilgisayardaki yerleşik yürütme sahibini ve yerel çalıştırılabilir dosyayı doğrular. Değişen bir yürütme sahibi veya denetleyici yetkisi kanıtı geçersiz kılar. Erişilemeyen bir sahip, eksik bir hedef veya bağlı (coupled) bir daemon, herhangi bir geçiş veya uygulama yeniden başlatmasından önce redde yol açar. Belirtilen durumu onarın ve sürüm kontrolünü tekrarlayın; bir derleme damgasını değiştirmek uyumluluk sağlamaz.

Bir derlemeyi yeniden üretmek için `--project-commit` bayrağını sabitleyin. Bağlı kaynaklar için `--omni-commit` bir revizyon seçer. Kayıt defteri paketleri içinse arşivleri tarafından halihazırda sabitlenmiş olan tam commit'i kontrol eder.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>`, söz konusu yığının ağ geçidi (gateway) ortamı için statik paketi (bundle) dahil eder. Dağıtım, bir derlemeyi doğrudan bağlayan eski ağ geçitleri dahil olmak üzere çalışan ve durdurulmuş ağ geçitlerinin bağladığı derleme dizinlerini korur. Eksik bir `current-<project>-<stack>` bağlantısı başka bir derlemeyi işaret etmez: orijinal bağlama (mount) saklama temizliğinden korunmaya devam eder. Daha yeni bir derleme yayımlandığında mevcut tarayıcı sekmeleri içerik özetli (content-hashed) varlıklarına erişmeyi sürdürür.

`--keep-source` başarılı derlemeden sonra derleme klonlarını saklar. `--skip-gates` kapıları çalıştırılmadı olarak kaydeder; bu kapıları gerektiren bir yığın için uygun, doğrulanmış bir sürüm üretmez.

Çalışma alanının mevcut kontrollerini sürüm kapıları olarak çalıştırmak için betik adlarını çalışma alanının `package.json` dosyasında bildirin. Örneğin her iki betik de mevcut olduğunda `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` ayarını yapın. Her biri `pnpm run` üzerinden sırayla, kapı başına belirlenen süre sınırıyla (`1..1440` tam dakika; listelenmeyen kapılar varsayılan olarak `120` dakikadır ve her `GateOutcome` `timeoutMs` değerini kaydeder) çalışır. Bilinmeyen kapı adları veya aralık dışındaki zaman aşımları hem önizlemeyi hem de derlemeyi başarısız kılar ve derleyici her kapıdan önce Git'e sabitlenmiş kapı ilkesini ve betik gövdelerini yeniden doğrular. Başarısız olan veya kesintiye uğrayan bir betik, sonraki her kapıyı `not-run` olarak işaretli bırakır. Çalışma alanı başına tek bir kapı tanımı kullanın. Hem bu listeyi (veya `gateTimeoutMinutes` alanını) hem de `scripts/gates.mjs` dosyasını sağlayan bir proje doğrulamadan geçemez.

Dağıtımdan önce kapı sonuçlarını ve çıktı listesini okuyun. Manifesto neyin derlendiğini; daemon'ın denetim izi ise bir yığının hangi sürümü aldığını açıklar.

## Neyin derlendiğini ve neyin çalıştığını anlama {#understand-what-is-built-and-what-is-running}

Bir proje birden fazla yığına (stack) sahiptir. Bir sürüm, birden çok yığına dağıtılabilen depolanmış bir derlemedir; onu derlemek veya indirmek herhangi bir uygulamayı başlatmaz. Şu gözlemleri birbirinden ayrı tutun:

| Kanıt | Neyi kanıtlar |
| --- | --- |
| Sürüm manifesti | Kaynak commit'leri, derleme geçitleri (build gates) ve paketlenmiş artifact'ler |
| Güncel yığın envanteri | Gözlemlenen süreç durumu, uygulama sayıları ve düğüm erişilebilirliği |
| Son kaydedilen dağıtım | İlgili yığın için en güncel `stack.start` denetim kaydı |
| Doğrulama (Attestation) | Probların hangi yığında, ne zaman ve neyi ölçtüğü |
| Git yayın anlık görüntüsü | Derleme sırasındaki kayıtlı kaynak yayınlama sonucu; yeni derlemeler bildirilen origin'i sorgular |

Console'da projeyi seçin ve **Sürümler** bölümünü açın. **Dağıtım durumu**, yığınları, yerleşimi, çalışan/yapılandırılmış uygulama sayılarını ve son kaydedilen dağıtımı listeler. Aynı görünüm sürüm ve yığın ayrıntılarında da yer alır. Yığın ve sürüm bağlantıları bu görünümleri birbirine bağlar. Artifact listesi, seçili proje filtresi kapsamında denetleyici (controller) üzerindeki depolamayı sayar; etkin dağıtımların bir sayımı değildir. **Yüksek ana bilgisayar yükü**, kontroller tamamlandığında bir derleme ana bilgisayarının beş dakikalık yük ortalamasının CPU çekirdek sayısının üzerinde olmasını kaydeder; geçit sonuçları ayrı kalır.

Örneğin `dev: stopped, Apps 0/6` ve `test: running, Apps 6/6`, yalnızca uzak yığının çalıştığı iki yapılandırılmış yığını tanımlar. `test` yanında görünen geçmiş bir sürüm, sonraki güncellemelerin ardından o süreçlerin hâlâ o derlemeyi kullandığını kanıtlamaz. Güncellenmiş sahipler (owners) doğrulanmış başlatma makbuzları (launch receipts) bildirir: sürüm kimliği, özgün manifest SHA-256 değeri, artifact SHA-256 değeri, başlatma kimliği ve doğrulama zamanı her süreç gözlemiyle birlikte taşınır. Console, yalnızca gözlemlenen çalışan her uygulamanın eksiksiz ve tutarlı başlatma kanıtına sahip olduğu durumlarda **Başlatma sürümü doğrulandı** bilgisini gösterir. Eksik eşler (peers), eski sahipler, çakışan manifestler ve karma sürümler açıkça belirtilir. Bir makbuz, başlatma sırasında kabul edilen artifact'i tanımlar; belleğe zaten yüklenmiş olan kodu sürekli olarak denetlemez. Başlatma kimliğini hiçbir zaman son denetim kaydından, bir dizin adından veya bir derleme önbelleği işaretçisinden çıkarmaya çalışmayın. Erişilemeyen bir düğüm veya başarısız bir envanter isteği, durdurulmuş veya boş olarak değil, bilinmiyor olarak kalır. Başlatma makbuzları düğüme, süreç sahibine ve yerel dosya sistemine güvenir; ele geçirilmiş bir ana bilgisayara veya aynı işletim sistemi kullanıcısı ayrıcalıklarına sahip başka bir sürece karşı imzalı uzak doğrulamalar değildir.

Sahip ayrıca, makbuzun `launchId` değerinden bağımsız olarak uygulamanın güncel `generation` değerini de bildirir. Paylaşılan okuyucu, sahip bir generation sağladığında bunların eşleşmesini gerektirir. Bu durum, iş parçacığı worker'larını (thread workers), süreç havuzlarını ve tek bir ana PID'si olmayan yalnızca worker tabanlı uygulamaları kapsar; `pid: null` böyle bir uygulamanın durduğu anlamına gelmez. Bir alt sürecin değiştirilmesi mevcut makbuzu geçersiz kılar. Kurulu uygulamalar için otomatik değiştirme, yeni süreç başlatmadan (spawning) önce özgün yürütülebilir dosya ve yükleyici ortamı doğrulamasını yineler. Üyelik kararlı hâle geldiğinde sahip, kurulu sürümü yeniden kontrol eder ve yalnızca bu kontrol boyunca gözlemlenen birebir, canlı denetleyici alt süreçlerini ve havuz worker'larını onaylar. Değişmiş bir dosya, başarısız kabul, eksik bir worker veya eşzamanlı bir durdurma, nedeni açıkça **bildirilmedi** olarak tutar. Dolayısıyla normal worker yenilemesi, tüm uygulamayı yeniden başlatmadan yeniden doğrulanmış bir makbuz kazanabilir. Kısmen tamamlanmış bir yeniden boyutlandırma gerçek üyeleri onaylayabilir; hazır olma durumu ile istenen worker sayısı ayrı gözlemler olarak kalır.

Eski veya hatalı biçimlendirilmiş bir generation, pozitif bir PID ile kurtarılamaz. Generation bilgisi olmayan eski sahipler PID tabanlı okumalarını korur; ana PID'si olmayan uygulamalar, güncellenmiş bir sahip başlatmalarını gözlemleyebilene kadar **bildirilmedi** olarak kalır. Tek başına bir arka uç (backend) güncellemesi bu eksik kanıtı üretemez. Dağıtık yığınlarda her fiziksel replika kendi generation değerini ve makbuzunu taşır; toplu bir satır hiçbir zaman erişilemeyen bir replikanın yerini tutmaz.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Bu salt okunur komut Console ile aynı modeli kullanır. `0` çıkış kodu mevcut gözlemlerin raporu çözümlediği; `2` çıkış kodu bildirilmemiş bir güncel sürüm veya erişilemeyen geçmiş/envanter dâhil olmak üzere eksik kanıt bulunduğu; `1` çıkış kodu ise komutun başarısız olduğu anlamına gelir. JSON çıktısı `inventory`, `history` ve yığın başına `runningRelease` alanlarını ayırır. Eski `list` ve `show` JSON çıktıları uyumluluk için `deployedOn` alanını korur ve anlamını `deploymentEvidence: "audit-history"` ile tanımlar.

Başlatma kanıtı eksik olduğunda veya bir kurulum değişmiş olabileceğinde, yığının Dağıtım durumu satırındaki **Kurulu dosyaları incele** seçeneğini ya da CLI'da `--inspect-installed` bayrağını kullanın. Bu, görüntüleyicilerin kullanımına açık, açıkça tetiklenen ve salt okunur bir işlemdir; durum yoklaması sırasında hiçbir zaman çalışmaz ve uygulamaları asla yeniden başlatmaz. Düğüm, okumasını süreç, başlangıç zamanı ve giriş noktasına ilişkin güncel sahip gözlemlerine bağlar; ardından saklanan arşivlerin ve mevcut önyüklemenin (bootstrap) karma (hash) değerini hesaplar. Denetleyici, arşiv SHA-256 değerini **ve bayt sayısını** eşleşen her proje manifestiyle karşılaştırır.

Sonuç, saklanan bir temel sürümü kurulu değişikliklerden ayırır. Değişmiş bir önyükleme veya farklı bildirilen bir framework derlemesi **değiştirildi** olarak işaretlenir. Yeniden kullanılan artifact'ler birden fazla sürümle eşleşebilir: tüm adaylar belirsiz (ambiguous) olarak görünür kalır. Dondurulmuş kurulumlarda `InstalledArtifactObservation`, yalnızca olumlu saklama ipuçları olarak (özel v2 makbuzundan gelen ve `changed-during-inspection` durumunda temizlenen `{ releaseId, manifestSha256 }` değerlerinden) en fazla iki adet `retentionPins` taşıyabilir — bunlar hiçbir zaman yüklenmiş kodun kanıtı veya sabitlenmemiş sürümleri silme izni değildir. Eşleşen bir önyükleme yalnızca kısmi bir kurulum kontrolüdür; diğer dosyalar ve yüklü bellek doğrulanmış olmaz. Disk gözlemleri asla başlatma makbuzu oluşturmaz. Eksik arşivler, desteklenmeyen düğüm arka uçları, erişilemeyen derleme damgaları, katalog hataları ve inceleme sırasındaki değişiklikler hatalı bir eşleşmeye dönüşmek yerine açıkça belirtilir. JSON çıktısı `runningRelease` alanını değiştirmeden ayrı bir `installed` koleksiyonu ekler; değişiklikler, belirsizlik veya eksik inceleme de `2` çıkış koduyla sonlanır.

İnceleme sınırlandırılmıştır: düğüm başına bir tarama, en fazla 32 uygulama tanıtıcısı (handle), kurulum başına sekiz arşiv, arşiv başına 512 MiB ve düğüm başına 2 GiB arşiv girdisi. Arşiv alt süreçlerinin on saniyelik zaman sınırı ve sınırlı çıktısı vardır; düğümün disk işi için 45 saniyelik bir zaman sınırı uygulanır. Bir yığın en fazla 16 düğümü dört eşzamanlı istekle inceler ve zaman bütçesi nedeniyle dışarıda bırakılan düğümleri raporlar. Daha büyük kurulumlar veya eksik kaynaklar ayrı bir bütünlük incelemesi gerektirir. Görüntüleyiciden hiçbir dosya yolu, ortam değişkeni veya arşiv içeriği kabul edilmez.

Nötr **Geçmiş: test** etiketi kaydedilmiş bir dağıtım anlamına gelir. **Git: yayın kaydedildi**, manifestin olumlu bir kaynak yayınlama sonucu kaydettiğini ifade eder. **Git: yayınlanmamış kaynak**, açıkça yerel bir kaynak da dâhil olmak üzere olumsuz bir sonuç kaydettiği anlamına gelir. **Git: doğrulanmamış** ise derleyicinin yayını doğrulayamadığını gösterir. Bu etiketler localhost üzerinde yürütmeyi, artifact deposu yükleme durumunu veya bir Git sunucusunun mevcut erişilebilirliğini değil, kaynak kanıtını tanımlar.

Yeni derlemeler, bildirilen origin'in güncel dallarını ve etiketlerini sorgular. Önbelleğe alınmış uzak referanslar tek başına yayını kanıtlayamaz. Eski manifestler, derleyicileri tarafından yapılan daha zayıf uzak izleme (remote-tracking) gözlemini korur; Console'u yükseltmek bu makbuzları güçlendirmez veya yeniden yazmaz. Yeni gözlemi elde etmek için yeniden derleyin. Mevcut `requireOnRemote` yığın politikası kaydedilen sonucu değerlendirmeye devam eder; böylece bir yükseltme sabitlenmiş sürümleri veya geri almayı (rollback) sessizce geçersiz kılmaz.

İçe aktarılan yapılandırmalar çalışma zamanı ad alanlarını (namespace) korur. Dağıtım durumu bu ad alanını kurallı (canonical) proje/yığın ile birleştirir ve en yeni kaydı seçer. Çakışan kayıtlar veya geçersiz zaman damgaları açık belirsizlik olarak kalır; ek bir proje kaydına gerek yoktur.

Tarayıcı güvenli `@omnitron-dev/omnitron/release-reading` giriş noktası, diğer istemciler için `isGitOid`, `readReleaseDeploymentState`, `stackDeploymentHistory` ve `readSourcePublication` öğelerini dışa aktarır. Herhangi bir kaynak sağlama, başlatma, durdurma veya dağıtım yapmadan mevcut yığın ve denetim API'lerini birleştirir; `preparationFromRun` ve `deploymentConfirmed`, adımları `remoteOutcome === 'unconfirmed'` bildiren yayıncı (issuer) veya dağıtım çalıştırmalarını reddeder.

## Bağımlılık kimliği {#dependency-identity}

Yerel SDK geliştirme için yönetilen pnpm kancasını (hook) yüklemek veya yükseltmek üzere `omnitron sdk init` komutunu çalıştırın. Göreli `file:` ve `link:` geçersiz kılmaları (overrides), geliştirme profilinde geçişli bağımlılıklar dâhil olmak üzere tüketici çalışma alanından çözümlenir. Yayınlanmış paketler için `omnitron sdk registry` veya depoya işlenmiş (committed) arşivler için `omnitron sdk vendored` komutunu kullanın.

Yerel paket (bundle), çalışma alanı paketlerini ve yerel `file:` arşiv geçersiz kılmalarını taşır. Etkin geçersiz kılmalar için pnpm'i sorgular, her arşivin paket adını doğrular ve sürümü ile SHA-256 değerini `BUNDLE.json` dosyasına kaydeder. Hedef ortam bu aynı baytları kurar. Eksik bir arşiv veya kaynak çalışma alanının dışındaki bir arşiv, sessizce yayınlanmış paketi seçmek yerine derlemenin başarısız olmasına neden olur. Paket tamamlanmadan önce kopya yeniden doğrulanır; paketleme sırasında bir arşivin değiştirilmesi derlemeyi başarısız kılar. Arşiv içerikleri, çözümleme yapılandırması ve kilit dosyaları (lockfiles), aynı sürüm değişiklikleri de dâhil olmak üzere uygulama derleme önbelleğine katılır.

Doğrudan bağımlılıklar ve isteğe bağlı bağımlılıklar, geçişli tüketicilerle aynı geçersiz kılmayı kullanır. Kayıt defteri (registry) sürüm geçersiz kılmaları da korunur. Platforma özgü ikili dosyalar (binaries) hedef ortamda kurulur; bir macOS `node_modules` ağacı hiçbir zaman Linux'a kopyalanmaz. Bir bağımlılığı npm'e yayınladıktan sonra sürümünü ve kilit dosyasını güncelleyin, yerel arşiv geçersiz kılmasını kaldırın ve dağıtımdan önce temiz bir kurulumu doğrulayın.

### Kayıt defterinden bir bağımlılığı doğrulama {#promoting-a-dependency-from-npm}

Koordineli bir Xec veya Kysera sürümü için her tam sürümü yayıncının kaydettiği SHA-512 değeriyle karşılaştırın. Kabul edilmiş bir yükleme, bir dağıtım etiketi ve indirilebilir bir tarball farklı zamanlarda görünür hâle gelebilir. Bir kurulumla aynı dizini (index) kullanmak için yeni bir önbellekten paket adı ve tam sürümle indirme yapın. npm yüklemeyi kabul ettikten sonra bu okuma `ETARGET` döndürürse, özgün makbuzu saklayın ve kayıt defteri dizini güncellendikçe okumayı yeniden deneyin.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

İndirilen baytların SHA-512 değerini hem kayıt defteri bütünlüğüyle hem de hazırlık makbuzuyla karşılaştırın (Omnitron 0.4.51, Xec `0.13.11` ve Kysera `0.10.8` sürümlerini sabitler). Tüm grup eşleştiğinde, manifestleri ve kilit dosyasını birlikte güncelleyin. Minimum sürüm yaşı (minimum-release-age) istisnalarını tam ve doğrulanmış bir paket sürümüyle sınırlı tutun. Aynı Node yürütülebilir dosyası, pnpm sürümü ve hedefle ayrı temiz checkout'lardan iki derleme çalıştırın. Çalışma zamanını, uygulama arşivlerini ve statik varlıkları karşılaştırın; ardından ortaya çıkan arşivlerin hedef çalışma zamanına kabulünü test edin. Canlı sürüm kayıtları özgün özet değerlerine (digests) atıfta bulunmaya devam eder.

### Uzak bir aktarımı izleme {#following-a-remote-transfer}

Proje çalışma alanında **Dağıtımlar** bölümünü açın veya `omnitron --json stack progress <project> [stack]` komutunu çalıştırın. Her uzak yığın başlatma işlemi, düğümleri genelindeki kaynak sağlama ve teslimat için bir işlem kimliği atar. Bu kimliği, zaman damgasını veya seçilen sürümü kopyalamak için **Aktarım ayrıntıları** bölümünü genişletin. Aynı ana bilgisayarı ve uygulama adını paylaşan iki yığın ayrı gözlemlere sahiptir. Her yığın, düğüm ve uygulama için en güncel rapor denetleyici belleğinde tutulur. Daha eski bir denetleyici, çalışma alanı kimliği olmadan rapor sağlayabilir. Console bunları açık bir denetimin arkasında tutar. Kaydedilmiş başlatmalar için **Denetim** bölümünü, bir sürecin hangi artifact'i yüklediğine dair kanıt için ise **Sürümler** bölümünü kullanın.

## Bağlı kaynak checkout'larını doğrulama {#validate-linked-source-checkouts}

Geliştirme uygulamaları kardeş bir Omnitron checkout'unu paylaşabilir. Sürüm
oluşturucu, bu göreli düzeni sabitlenmiş commit'lerin temiz klonlarıyla yeniden
oluşturur. Uygulama araçları aynı doğrulamayı yalnızca Node'a özel
`@omnitron-dev/omnitron/source-layout` giriş noktası üzerinden kullanabilir:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planlayıcı; birden fazla harici kaynak kökünü, çalışma alanı dışı hedefleri ve
yalıtılmış derleme dizininin dışına taşan düzenleri reddeder. Araçlar ayrıca
kurulu bağlantıların ve paket bildirimlerinin mevcut olduğunu da doğrulamalıdır.
Yayınlanmış bağımlılıklar için kardeş checkout düzeni gerekmez. Bu doğrulamayı
izin verilen bir bağlantı sayısıyla değiştirmeyin: yeni bir framework modülü
eklemek, bir düzenin yeniden üretilebilir olup olmadığını değiştirmez.

İlk kapsamlı kayıt defteri geçişi sırasında yamalanmış bir öncül kilit
dosyasını doğrularken `@omnitron-dev/omnitron/source-layout` ayrıca
`previousPrismLayout(lockfile, selector, digest)` işlevini de dışa aktarır
(kilit dosyasının `patchedDependencies` alanıyla ve her Prism anlık
görüntüsünün `patch_hash` değeriyle eşleşen tam bir
`'@omnitron-dev/prism@<semver>'` seçicisi ve 64 hex karakterli SHA-256 özeti
gerektirir). `readReleaseGraph` ve `readFrameworkLayout`, aday sürümlerdeki tüm
yerel `@omnitron-dev/*` yamalarını reddetmeye devam eder.

```typescript
import { previousPrismLayout } from '@omnitron-dev/omnitron/source-layout';

export function verifyPatchedPredecessor(
  lockfileText: string,
  selector: string,
  patchSha256: string,
) {
  return previousPrismLayout(lockfileText, selector, patchSha256);
}
```

## Dağıtılan sistemi doğrulama {#verify-the-deployed-system}

Bir onay belgesi (attestation), probların adlandırılmış bir yığın üzerindeki bir
sürüm hakkında ölçtüğü verileri kaydeder. Yalnızca derleme başarısı, dağıtılan
uygulamanın çalıştığını kanıtlamaz.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node`, sürümün kendi problarını yığının düğümüne hazırlar ve bunları
dağıtım kiralaması altında çalıştırır. Prob uygulamasını proje sağlar. Arka plan
servisi, sonuçları ve prob kaynaklarının kökenini kaydeder.

Bunun yerine önceden toplanmış bir sonucu göndermek için:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Tek bir giriş modu kullanın: `--on-node` veya `--from`. Arka plan servisi,
onay belgesi güncelliğini dağıtım geçmişine göre denetler. Kaydedilen bir prob
hatası hata olarak kalır; sonucu saklamak onu geçer bir kapıya dönüştürmez.

## Bir sürümü makineler arasında taşıma {#move-a-release-between-machines}

Arka plan servisi yapılandırmasında `releaseStore` değerini yapılandırın ve
kimlik bilgisini kasada saklayın. Aktarım komutları artifact deposunu kullanır:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Çekme işlemi, yerel olarak kullanılabilir hale getirmeden önce alınan sürümü
denetler. `--root <dir>` yerel sürüm kökünü değiştirir. `push --repair`, bir
deponun hasarlı bulunduğu durumlarda nesneleri yeniden yazar; bu, açık bir
onarım işlemidir.

### Derleme düğümünde özel S3 {#private-s3-on-a-build-node}

Tek bir S3 kovası farklı makinelerdeki derleyicilere hizmet verebilir. Derleyiciler doğrudan erişebildiğinde HTTPS uç noktasını kullanın. Loopback adresine bağlı bir MinIO hizmeti için, depolama ana bilgisayarındaki derleyiciyi yerel uç noktasıyla yapılandırın. Diğer derleyicilerde, arka plan servisi yapılandırmasına aynı kovaya giden bir SSH rotası ekleyin. Omnitron, her aktarım için özel bir yönlendirme soketi açmak üzere Xec kullanır. CLI, derleme işleri ve Console aynı yapılandırmayı kullanır.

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

SSH hizmet hesabının yalnızca bildirilen sayısal loopback adresine ve bağlantı noktasına yerel yönlendirme yapması gerekir. Anahtarını bu hedefle kısıtlayın. Kabuk oturumlarını, aracı yönlendirmeyi, PTY'leri ve uzak yönlendirmeyi devre dışı bırakın. Şifrelenmiş bir özel anahtar `ssh.passphrase` içinde bir kasa girdisini adlandırabilir. Rotayı etkinleştirmeden önce SSH sunucu parmak izini düğüm kaydı veya güvenilir başka bir kanal aracılığıyla doğrulayın. S3 anahtarı erişimi bağımsız olarak denetler. Bir yazıcıyı kendi projesinin nesneleriyle sınırlandırın ve okuyuculara yalnızca doğrulanmış sürümleri getirmek için gereken erişimi verin.

Yapılandırılan hedefi görmek için `omnitron release preflight` komutunu çalıştırın veya **Sürümler → Sürüm derle** ekranını açın. Bu inceleme yapılandırmayı okur. Gerçek teslimatı doğrulamak için denetlenmiş bir sürümü yayınlayın, başka bir ana bilgisayarda çekin ve indeks SHA-256 değerini karşılaştırın. Kapalı bir SSH rotası aktarımı iptal eder. İşlemi tekrarlamak S3 indeksini denetler. Rota yapılandırılmadığı sürece farklı makinelerdeki loopback uç noktaları ayrı hizmetlere yönlenir. İsteğe bağlı SSH yapılandırmasını devreye almadan veya paylaşılan bir kovaya biçim 2 indeksleri yazmadan önce tüm katılımcı istemcileri yükseltin.

Paylaşılan bir depo için her projenin ön ekine bağımsız yazıcı kimlik bilgileri ve tüketicilerine salt okunur kimlik bilgileri verin. Yazıcılara proje nesneleri üzerinde koşullu PUT ve GET izni tanımlayın. Yönetici kimliğini depolama ana bilgisayarında tutun. Bir çalışma profili atamadan önce erişimi sentetik bir sürümle doğrulayın. Bir okuyucu yazmayı başaramamalı, bir derleyici başka bir projenin ön ekine yazamamalı ve bilinen bir indeksin anonim GET isteği başarısız olmalıdır. Her katılımcı ana bilgisayarda yapılan çekme işleminden ve kesintiye uğramış bir aktarımdan sonra gerçek indeks özetini ve arşiv baytlarını karşılaştırın.

Yalnızca yönlendirme yapan bir OpenSSH hesabı `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` ve `MaxSessions 0` ayarlarını kullanabilir. Bu hesap için Unix soketi ve ters yönlendirmeyi, aracı yönlendirmeyi, X11 ve PTY tahsisini devre dışı bırakın. Düğüm başına ayrı bir anahtar düzenleyin ve yetkili genel anahtarları hesap tarafından okunabilir hale getirin. Geçerli `sshd -T -C` ilkesini onaylayın ve izin verilen ile reddedilen bir hedef üzerinde test yapın. SSH kimlik bilgilerini ve S3 kimlik bilgilerini ilgili düğüm kasalarında saklayın.

Koşullu yazma uyumluluğunun yanı sıra S3 sunucusunun güvenlik desteğini de kontrol edin. Eylül 2025 tarihli arşivlenmiş MinIO Community görüntüsü, satıcı duyurusunda belgelenen koşullar altında sahte imzasız son ek yazmalarını kabul etmektedir. Yalıtılmış bir kova ve özel bir ağ, istek imzasını doğrulamaz. [MinIO güvenlik duyurusu](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Kurtarılabilir artifact'leri saklama {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

`--yes` olmadan prune, neleri kaldıracağını raporlar. RPC (`OmnitronRelease.prune`)
üzerinden ve Console'da **Sürümler → Temizle** altında silme işlemi, önizleme
tarafından döndürülen 64 karakterlik hex `review` özetini gerektirir (eski
`apply: true` reddedilir) ve proje bazlı kapsam belirlemeyi destekler. Uygulanan
temizleme; en son dağıtım kayıtları ve etkin yığın seçimleri (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` ile worker
veya tüketici kanıtları) tarafından adlandırılan sürümleri korur. Bu geçmiş
kullanılamıyorsa veya kaydedilen bir sürümün kimliği yoksa, normal uygulanan
temizleme işlemi reddedilir. Bu koruma geçerli süreç kimliğini onaylamaz; silme
işleminden önce kurtarma artifact'lerini açıkça saklayın ve bant dışı dağıtımları
inceleyin.

Bir artifact'i saklamak kurtarmanın yalnızca bir parçasıdır. Önceki bir
uygulamanın geçerli şemayla hâlâ uyumlu olması gerekir. Bkz.
[Üretime hazırlık](../deployment/production-readiness.md).

### Onay sonrası arşiv emekliye ayırma {#post-confirmation-archive-retirement}

Denetleyicinin varsayılan arka plan servisine özel sürüm deposunda
(`OMNITRON_RELEASES_DIR` ayarlandığında, derlemeler çalışırken veya kuyruktayken,
denetim kullanılamadığında ya da herhangi bir yığında tamamlanmamış işlemler,
eksik yerleşim kanıtları veya onaylanmamış uygulama sürümleri bulunduğunda
atlanır), yeni ve onaylanmış bir dağıtım veya devir işlemi, referans
verilmeyen eski uygulama arşivlerini otomatik olarak emekliye ayırır:

- **Korunan kümeler:** fiziksel proje (`project` + `omni` kimliği) başına en
  yeni 5 eksiksiz derlemeyi, etkin yığın seçimlerini, başlatma onaylarını,
  etkin dağıtım hedeflerini ve geri alma sürümlerini, worker/tüketici
  sürümlerini, içe aktarılan üretici zincirlerini, `src/` içeren checkout'ları
  ve etkin `files:job:*` aktarımlarını saklar.
- **Tüketilen hibe serbest bırakma:** tüketilen bir Files yayın hibesini yalnızca
  kesintisiz ve onaylanmış bir dağıtım zincirini en az iki onaylanmış değişim
  (`depth >= 2`, geri almayı koruyarak) geriye yürüyüp tamamlanmış tek aktarım
  işini fiziksel sürüm dizini inode'uyla doğruladıktan sonra serbest bırakır.
- **Atomik ayırma ve alıcı geri kazanımı:** SQLite yazıcı kilidi altında
  sahipliği yeniden denetler, `<release>/artifacts` dizinini atomik olarak
  `<release>/.retired-artifacts` olarak yeniden adlandırır ve yalnızca
  doğrulanmış `.tar.gz` arşivlerinin bağlantısını kaldırır (doğrulanmamış
  baytları silmek yerine hasarlı veya eksik arşivleri yalıtır). Sürüm dizini,
  `statics/` ağ geçidi yolları, `manifest.json` ve hazırlık günlükleri
  bozulmadan kalır, kurulu worker ağaçlarına dokunulmaz, emekliye ayrılan
  sürümler dağıtılabilir listelemelerden düşer (`loadRelease`, `'The release
  archives have been retired'` ile reddeder) ve sonuç
  `release.retention.archived` veya `release.retention.deferred` olarak denetim
  kaydına alınır. Onaylanmış denetleyici yükseltmesi eski bir arşivi yerel
  olarak emekliye ayırdıktan sonra, denetleyici ayrıca boşta bekleyen alıcı
  ikincil düğümleri `OmnitronFileNode.confirmArchiveRetirement` aracılığıyla
  bilgilendirerek (`OMNITRON_RELEASES_DIR` ayarlanmamışsa) doğrulanmış eski
  sürüm arşivlerini ve durdurulduğu kanıtlanmış kurulum ağaçlarını `O_NOFOLLOW`
  tanımlayıcı yürüyüşleriyle güvenli biçimde ayırıp kaldırır
  (`release.retention.recipient-archived` veya
  `release.retention.recipient-deferred` olarak denetim kaydına alınır) ve
  sonraki onaylanmış başlatmalarda ertelenmiş en eski 4 alıcı temizliğini
  yeniden ziyaret eder.

## Proje aracı entegrasyonu {#project-tool-integration}

Uygulamaya özgü problar ve hesap araçları uygulama deposuna aittir. Omnitron;
düğüm aktarımını, dağıtım koordinasyonunu ve kapsayıcı adreslerini sağlar.

Kapsayıcı ortamı `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` ve
`<PROJECT>_GATEWAY_CONTAINER` değişkenlerini kullanır. Ad alanı, kayıtlı proje
adından büyük harfe çevrilerek ve noktalama işaretleri alt çizgiyle
değiştirilerek türetilir. Değerler, yığının gerçek kapsayıcı ön ekini kullanır.
Bu nedenle `sample` adlı bir proje, kapsayıcıları özel bir ön ek kullansa bile
`SAMPLE_PG_CONTAINER` değerini alır.

Bu sözleşme, kimliğini framework'ün bir parçası haline getirmeden özel bir
uygulamanın entegrasyon test ortamı olarak kalmasını sağlar.

Operatör tarafındaki TypeScript araçları; `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` ve
`StackInfrastructureManager` bileşenlerini `@omnitron-dev/omnitron/operations`
üzerinden içe aktarabilir. Bu bir sunucu/CLI giriş noktasıdır: bunu tarayıcı
paketlerinden uzak tutun ve aktarım kimlik bilgilerini arka plan servisinin
kendi kasasında saklamasına izin verin. Standart CLI ve Console işlem hatları,
dağıtımları çalıştırmak ve izlemek için ana arayüz olmaya devam eder.

### Dağıtım makbuzunu doğrulama {#deployment-target}

Bir Pipeline, derlemeyi hazırladıktan sonra başarıyla tamamlanabilir.
Amaçlanan uygulamayı da etkinleştirip etkinleştirmediğini anlamak için kayıtlı
hedefi ve yürütme makbuzunu ayrı ayrı kontrol edin.
`@omnitron-dev/omnitron/deployment-target` içindeki yardımcılar üç soruyu
yanıtlar.

| Soru | Denetim |
| --- | --- |
| Bu amaçlanan rota mı? | `registeredDeploymentTarget`, yeniden deneme veya bağımlılık olmaksızın tek bir koşulsuz Xec adımından `OMNITRON_DEPLOYMENT_TARGET` değerini okur. Hedef; projeyi, yığını, düğüm kimliğini, operatör commit'ini, revizyonu ve artifact özetini bağlar. Düğüm, adımla eşleşmelidir. |
| Bu gözden geçirilmiş istek miydi? | `matchesDeploymentRequest`, çalıştırma ve Pipeline kimliklerini, beklenen tanım revizyonunu, hedefi ve isteğe bağlı inceleme özetini karşılaştırır. Parametreli bir çalıştırma geçerli sayılmaz. |
| Etkinleştirme bildirdi mi? | `deploymentConfirmed`, çalıştırma ve tek Xec adımı için başarı, sıfır çıkış kodu ve yalnızca `status: "confirmed"` ile eşleşen `deployment` içeren bir son JSON satırı gerektirir. |

Kapsamlı keşfin ilk iki sonucu üzerinde `checkedDeploymentCatalog` işlevini
kullanın. Bu işlev, kapsamı yok sayan eski denetleyicilerden gelen ilgisiz
satırları reddeder. Kayıtlı bir rota tek başına yetki vermez. Geçerli süreç
durumu için [çalışan sürüm](#understand-what-is-built-and-what-is-running)
bölümünü izleyin.

## Komut referansı {#command-reference}

| Komut | Amaç |
| --- | --- |
| `omnitron release build <project>` | Sabitlenmiş proje ve çalışma zamanı commit'lerini derle |
| `omnitron release list` | Denetleyici artifact'lerini ve kayıtlı dağıtım geçmişini listele |
| `omnitron release status <project>` | Yığın yerleşimini, süreç durumunu ve ayrı dağıtım geçmişini gözlemle |
| `omnitron release show <id>` | Commit'leri, kapıları ve artifact'leri incele |
| `omnitron release attest <id>` | Bir yığın için prob sonuçlarını kaydet |
| `omnitron release push <id>` | Yapılandırılan artifact deposuna yükle |
| `omnitron release pull <id>` | Saklanan bir sürümü getir ve doğrula |
| `omnitron release prune` | Saklama temizliğini önizle veya uygula |

Tam seçenek kümesi için herhangi bir komutta `--help` kullanın.

## Çalışan sürümü bozmadan hazırlık yapma {#prepare-without-damaging-the-running-release}

Uzak uygulama kurulumu, paket sürümü ve artifact özeti (digest) ile tanımlanan ayrı bir dizin kullanır. Bir paket sürümünü yeniden kurmak, o anda çalışan dizini temizlemez. Önceden hazırlanmış bir uzak yayının yeniden açılması, kayıtlı uygulama yollarını (hem birincil `directory`/`treeSha256` hem de yönetilen devir `requestDirectory`/`requestTreeSha256` ile birlikte `installationDigest`) yeniden kullanır ve herhangi bir uygulamayı dışarı çıkarmadan veya uygulamaya dokunmadan **önce** tüm dizin, hesap ve eşleştirme (pair) haritasını doğrular — ek UUID çakışma dizinleri ayırmak yerine değişen herhangi bir çifti veya dizin uyuşmazlığını reddeder. Başarısız bir aktarım, arşiv doğrulaması veya hedef kontrolü mevcut uygulama dosyalarını yerinde bırakır. Denetlenen sürümler (checked releases) varışta asla paket kurmaz. Açıkça belirtilen eski geliştirme paketi (bundle) yolunun ayrı kurulum ve motor kontrolleri vardır; reddedilen bir denetlenen sürüm için geri dönüş (fallback) yolu değildir.

Kurulum makbuzu (installation receipt), değişmemiş uygulama SDK'sını ve yükünü (payload), üretici ve tüketici kimliklerini, kesin çalıştırma hedefini ve fiziksel sahip bağlamasını kaydeder. SDK baytları eşleşse bile başka bir sahibin makbuzunun yeniden kullanılması reddedilir. Hazırlık aşaması bir uygulama modülünü değerlendirmez (evaluate). Kurulu bir girdi, önyükleme (bootstrap) içgözlemi veya betik çalıştırmasından önce makbuz kontrolünden geçmelidir; eksik veya değiştirilmiş bir makbuz onu sessizce bir geliştirme uygulamasına dönüştüremez.

Her düğüm (node) için, yeni önyükleme tanımları yayımlanmadan önce seçilen tüm artifact'ların başarıyla kurulması ve veritabanı taşıma (migration) işlemlerinin tamamlanması gerekir. Hazırlıklardan biri başarısız olursa, o düğümdeki hiçbir aday etkinleştirilmez. Önceki başarılı taşıma işlemleri çoktan onaylanmış (commit) olabilir: bu, uygulama veritabanları arasında dağıtık bir transaction değildir. Geriye dönük uyumlu şema değişiklikleri ve doğrulanmış veritabanı yedekleri kullanın.

Yayınlama işlemi, seçilen dağıtım (deployment) dışındaki uygulamaların tanımlarını korur, kancalarını (hooks) muhafaza ederek açık ana makine yükseltme (host-upgrade) sözleşmesinin sürüm yollarını günceller ve özel önyükleme dosyalarını atomik dosya değişimi ile yazar. Düğüm üzerindeki özel bir kayıt anlık görüntüsü (snapshot), yayınlama/kayıt hatası sonrasında önceki yapılandırmanın geri yüklenmesini destekler. Çok dosyalı bir yayınlama yarıda kesilebilir; ana makine yükseltme ön kontrolü (preflight) tutarsız yapılandırmayı reddeder. Yapılandırmanın geri yüklenmesi tek başına çalışan süreçlerin geri alındığını kanıtlamaz; uygulama sağlığını ve dağıtım sonucunu inceleyin.

### Çalışan çalışma kopyasının ilerisinden derleme {#published-source}

Temiz ve kayıtlı bir çalışma kopyasının (checkout) A revizyonunda kalması gerekirken yayımlanan dalının (branch) B revizyonu için hazır olduğunu varsayalım. Tek bir `xec update stack-auto` işlemi için, ayrı bir özel politikada `builder` altına bir `publishedSource` nesnesi yerleştirin. Tam olarak üç alan alır.

| Alan | Gerekli kanıt |
| --- | --- |
| `localCommit` | A'nın tam SHA değeri. Geçerli dal (checked-out branch), yerel dal referansı (ref) ve HEAD birbiriyle uyumlu olmalıdır. |
| `commit` | A'dan türemiş farklı bir commit olan B'nin tam SHA değeri. Yerel uzak izleme referansı (remote-tracking ref) ve uzak sunucunun duyurduğu dalın her ikisi de B'yi göstermelidir. |
| `remoteSha256` | Onaylı fetch URL'sinin sonunda yeni satır olmadan küçük harfli SHA-256 değeri. Uzak sunucuda tek bir fetch URL'si ve onunla birebir aynı tek bir push URL'si bulunmalıdır. |

Yayımlayıcı (issuer), doğrulanmış izleme referansından temiz bir anlık görüntü derler ve kayıtlı çalışma kopyası ile bağımlılıklarını yerinde bırakır. Gönderimden (dispatch) önce revizyonlardan herhangi birinde veya uzak sunucuda yapılacak bir değişiklik güncellemeyi engeller. Kaybolan bir yanıt sonrası inceleme, hazırlık, etkinleştirme ve mutabakat için aynı politikayı koruyun. Sonradan yapılan bir dal değişikliği, gönderilmiş bir işlemin çalışıp çalışmadığını söyleyemez. Başka bir karar vermeden önce makbuzunu inceleyin.

Bu mod `--watch` bayrağını hariç tutar. Yerel dalı takip etmek için `publishedSource` alanını eklemeyin. Bir backend devri (handoff) için tüm [geçmiş bağlama makbuzlarını (mount receipts)](./backend-handoff.md#historical-mounts) ayrıca doğrulayın.

### Seçici testler, yayımlayıcı derlemeleri ve çevrimdışı paketler {#selective-tests-and-issuer-builds}

- **Seçici test önizleme ve çalıştırma:** bir derlemeyi başlatmadan önce sabitlenmiş bir revizyonda hangi test kapılarının (test gates) çalışacağını önizleyin:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (döndürülen `--test-scope <digest>` değerini iletmek derlemeyi tam olarak o seçime bağlar; `--test-base` geçmişi olmayan sığ klonların (shallow clones) etkilenen kümeyi kanıtlayamayacağını unutmayın). Seçici kapıları uygulayan projeler `scripts/gates.mjs --only=...` arayüzünü sunar. Üretici artifact'larını içe aktaran yığınlar (stacks), `StackReleaseRequirements` içinde `release.requiredProducerGates` kuralını da zorunlu kılabilir.
- **Yayımlayıcı (issuer) derlemeleri ve çevrimdışı kayıt (registry) paketleri:** sürüm derleme işini `omnitron release build ... --issuer <node-id> --run-id <uuid>` ile kayıtlı bir yayımlayıcı düğüme devredin (test taban çizgilerini çözümlemeden önce `--run-id` doğrulanır, yayımlayıcı derleme makbuzlarını doğrulamadan önce stdout akışının tamamı boşaltılır ve uzak bir adım `remoteOutcome === 'unconfirmed'` ile sona erdiğinde `releaseBuild` bekletilir; veya derleme planını `omnitron release plan-build ... --capture-for --workflow --issuer ...` ile inceleyin). Canlı kayıt (registry) erişimi olmayan Linux x64 yayımlayıcı derlemeleri için `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` aracılığıyla doğrulanmış bir çevrimdışı yansı (mirror) sağlayın.
- **Çevrimdışı web alt ağacı ve yerel (native) `sourceStamp` doğrulaması:**
  `inspectReleaseArtifact`, statik web derlemeleri için `subtree: { directory, manifestSha256, artifactSha256 }` yapısını ve yerel artifact'lar için `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) yapısını doğrular.
- **Yerelleştirilmiş (vendored) SDK benimseme ve geri alma hazırlığı:** temiz bir Omnitron revizyonunu `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` ile yerelleştirin (vendor) ve `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` üzerinden benimseyin. Bir tüketici yığınını yeni bir registry SDK sürümüne geçirmeden önce geri alma anlık görüntüsünü `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>` ile hazırlayın, ardından oluşan hazırlık belirtecini (token) `omnitron sdk registry --prepared <token> [--start-stopped] --check` ile inceleyin (`--prepare` ve `--check` birbirini dışlar ve `--previous` seçeneği `--registry-artifacts` gerektirir).

### Değişmez statik varlık havuzları {#immutable-static-asset-pools}

Kullanıcılar önyüz dağıtımları sırasında açık sekmeler tuttuğunda `ChunkLoadError` oluşmasını önlemek için, önceki karma (hash) uygulanmış varlıkları ana makinenin `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` konumundaki değişmez varlık havuzunda saklayın:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Her istek, `(project, stack, app)` sahibini ve tam dizin SHA-256 bildirimini (manifest) beyan eder. Yayınlama işlemi, farklı baytlara sahip URL çakışmalarını reddeder, çökme kurtarma (crash recovery) için kalıcı bir bekleyen bildirim kaydeder ve mevcut olmayan varlıklar için `Cache-Control: no-store` başlığıyla gerçek `404` yanıtları döndürür (asla bir SPA HTML geri dönüşü yapmaz). Sunucu tarafı dağıtım betikleri `@omnitron-dev/omnitron/operations` altından `RemoteDeployer.carryPreviousBuildForward` (sahip kapsamlı), `immutableAssetsRoot(owner)`, `publishLocalAssets` ve `verifyLocalAssets` (`LocalAssetProof`) işlevlerini kullanabilir.

### Eski site trafik sunarken yeni ağ geçidini hazırlama {#prepare-gateway}

Doğrudan bir ağ geçidi (gateway) için, **ilk** Files teslimatı sırasında hazırlama (staging) isteyin. İncelenmiş bir uygulama politikasına sahip derlenmiş bir denetleyici çalışma kopyasından, geçiş yapmadan önce sonucu incelemek için hazırlık aşamasında durun.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Hazırlık, orijinal site canlı kalırken aday ağacı doğrular. Mevcut bir hazırlık, orijinal girdilerini korur. Etkinleştirme sırasında `preserve` geçişi çalışan altyapıyı ve incelenen kaynak ile hedef ağaçları kontrol eder. Bir geri dönüş (return) de seçilen nesli (generation) kontrol eder.

Sürüm mevcut bir OpenResty modülünü değiştiriyorsa, her iki uç (peer) da `--stage-gateway-lua` seçeneğini desteklemelidir. İlk hazırlıkta bunu `--stage-direct-gateway` ile birlikte ekleyin. Bağlı (mounted) ağaçta yalnızca `0644` kipine sahip tek bir normal `lua/<name>.lua` dosyası değişebilir. Dizin, aynı ağ geçidi konteynerinde salt okunur (read-only) olarak bağlı kalmalıdır.

Korunan durdurma (retained stop) sırasında alıcı, bağlı baytları doğrular, yapılandırmayı test eder ve doğrulamanın ardından tek bir yeniden yüklemeye (reload) izin verir. Aynı ana süreç (master) altında kararlı yedek işçi süreçler (replacement workers) gözlemlemelidir. Ağ geçidi bakım çitlemesi (maintenance fencing), deploy ve notice anahtarları üzerinde Redis Lua compare-and-set kullanır; hem ana makine yükseltmeleri hem de uygulama dağıtımları, tek bir ağ geçidi nesli ve yoklama belirteci (probe token) altında `/` ve `/api/main/health` uç noktalarını doğrular (JSON `status: "online"` gerektirir ve SPA HTML geri dönüşünü reddeder). Uygulama dağıtım gönderimi `OmnitronProject.dispatchReviewedRelease` kullanır (kesintiye uğrayan bir gönderimin tek seferde güvenli şekilde devam edebilmesi için tek kullanımlık denetleyici deneme sayaçlarını bağlar, en az 5 saniye arayla 3 taze sağlıklı gözlem gerektirir ve `builder.sdk` ile işçi havuzu tutamaçlarını doğrular); katılımsız Linux dağıtımları `pnpm exec xec update deploy <policy>` üzerinden de yürütülebilir. Bir yanıt eksikse veya işçiler sapma gösteriyorsa, her iki derlemeyi, durdurma kaydını ve alıcı günlüğünü (journal) koruyun. Başka bir işlem yapmadan önce işlemi mutabakatla sonuca bağlayın. Yeniden yüklemeyi tekrarlamayın.

Doğrudan bir ağ geçidi yüklemesi yayınlamadan önce reddedilirse, alıcı CLI `GATEWAY_UPLOAD_REFUSED` ile çıkar ve canlı seçiciyi (live selector) veya çalışan uygulamaları değiştirmeden alıcı günlüğünü korur. Hem denetleyici hem de alıcı CLI, yalnızca statik içerikli tek bir yeniden denemeyi inceleyebilir:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

İnceleme ve yeniden deneme sırasında `--stage-direct-gateway` ve `--stage-gateway-lua` bayraklarını eklemeyin; Xec orijinal hazırlık girdilerini hazırlık günlüğünden kurtarır. İnceleme; orijinal isteği, alıcıdaki her iki kurulu uygulama ağacını, canlı seçiciyi ve ret kanıtını doğrular (protokol 1 arşiv boyutu ve SHA-256 değeriyle eşleşen dokunulmamış tek reddedilmiş yüklemeyi kontrol eder; protokol 2 tipli ret mührünü doğrular). Yeniden deneme; uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik ağacı hazırlar.

Korunan konteynerlere sahip yerel bir çalışma ağacı yığını için, yerel bir `lua/*.lua` değişikliğini Git commit'lerine ve canlı bağlı dosyalara karşı incelemek ve onaylamak üzere [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) komutuna bakın. Etkin altyapı izleyicisi olmayan devre dışı bırakılmış bir yerel yığında soğuk başlatma (cold boot) sonrasında, önce `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` ile korunan konteynerleri inceleyin (bu komut `coldGateway: true` olarak işaretler ve `retainedGatewaySha256` kaydı için açık bir `--review <digest>` gerektirir), ardından `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` komutunu çalıştırın. Soğuk ağ geçidini onaylamak uygulamaları durdurulmuş halde tutar (`savedStart: null`, `launch: "separate-review-required"`) ve başlatma, SDK güncellemesi, yedekleme veya veritabanı taşıma (migration) yetkisi vermez.

`omnitron fleet publish-assets` değişmez genel varlıkları ayrıca korur. Bir düğüm kimliği veya `--local` seçin ve sahip ile sabitlenmiş kaynak envanterlerini içeren `--request` parametresini sağlayın. Makbuz, eklenen ve yeniden kullanılan dosyaları raporlar. Bu işlem, geçiş sırasında eski karma (hash) uygulanmış parçaların (chunks) tarayıcılar için erişilebilir kalmasını sağlayabilir.

Dağıtım protokolü, yayınlamadan önce özel `0600` arşiv tanımlayıcıları (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB sınırı) ve tanımlayıcı-kimlik kontrolleriyle kayıtlı hizmet hesabı olarak çalıştırılan gizli alıcı komutları kullanır: `omnitron fleet verify-published` her iki kurulu uygulama ağacını ve sahip kanıtını doğrular, `omnitron fleet probe-static` hizmet hesabını ve özel kilit dizinini kontrol eder, `omnitron fleet receive-static` arşivi stdin üzerinden aktarır ve doğrular, `omnitron fleet review-static` ret kanıtını salt okunur olarak inceler, `omnitron fleet select-static` doğrudan seçiciyi kontrol eder veya değiştirir ve `omnitron fleet gateway-operation` onaylanmış bir yayını işler. Bu işçileri (workers) elle çağırmak yerine incelenen dağıtım iş akışını çalıştırın. Bkz. [ana makine yükseltme kılavuzu](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md).

Uyumlu aynı SDK'ya sahip bir geri dönüş sürümü hazırlamayı (`xec recovery-handlers`), geçmiş kayıt (registry) taşıma programlarını doğrulamayı (`reviewRegistryCliRelease`) ve kayıtlı bir PostgreSQL veri sahibini koordine etmeyi (`xec migrate-release`) gerektiren eklemeli (additive) PostgreSQL taşıma işlemleri için [İncelenmiş eklemeli PostgreSQL taşıma işlemleri](./migrations.md#reviewed-additive-postgres-migrations) bölümüne bakın.

### Bir sonraki daemon başlatmasını doğrulayın {#verify-daemon-startup}

Kontrollü bir daemon yükseltmesinden önce Omnitron, hizmet veren envanteri yeni bir daemon'un diskten yükleyeceği yapılandırmayla karşılaştırır. Eksik uygulamalar veya güncel olmayan sürüm yolları, daemon durdurulmadan önce ön kontrolün başarısız olmasına neden olur. Çatallanan (forked) bir daemon'un gerçek Node yürütülebilir dosyası yakalanır ve ana makinenin global Node bağlantısı değiştirilmeden kontrollü yeniden başlatma için yeniden kullanılır. Systemd yükseltmeleri, yakalanan birimin çalışma zamanı bağlamasını korur. Geri yükleme sonrasında uygulamaya özgü sağlık kontrollerinin başarılı olması gerekir.

Çalışma zamanı bulunmayan yeni düğümler varsayılan olarak Node 22.23.4 kullanır. Mevcut çalışma zamanları bir dağıtım tarafından global olarak değiştirilmez. Başka yazılımlar çalıştıran bir ana makineyi yükseltirken uygulama motoru uyumluluğunu kontrol edin ve açıkça kapsamı belirlenmiş bir çalışma zamanı ya da supervisor yapılandırması kullanın.
