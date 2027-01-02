---
id: "tr/omnitron/releases"
slug: "/tr/docs/omnitron/releases"
title: "Sürümler ve doğrulama"
description: "Sabitlenmiş proje ve çalışma zamanı commit'lerinden derleyin, yapıtları doğrulayın, bir yığın üzerinde tasdikleyin ve bir kurtarma yolu saklayın."
locale: "tr"
canonicalId: "omnitron/releases"
canonicalSha256: "99ea618b5987f3ed"
---

# Sürümler ve doğrulama {#releases-and-verification}

`omnitron release`, bir yapıtı derlemeyi onu dağıtmaktan ayırır. Bir sürüm,
uygulamalarını derlemek için kullanılan **proje commit'ini** ve **Omnitron
commit'ini** kaydeder. Derleme temiz klonlarda çalışır ve kapılarını, yapıtlarını
ve manifestosunu saklar.

## Yerel SDK geliştirme ve kayıt defteri dağıtımları {#local-sdk-development-and-registry-deployments}

Çalışma alanınız için [kayıt defterini yapılandırın](../getting-started/package-registry.md#project). Derleme çalıştırıcısına ayrı bir okuyucu verin. Bir sürüm oluşturmadan önce sabitlenmiş sürümlerin erişilebilir olduğunu doğrulayın.

pnpm kataloğunuzda kesin platform sürümlerini ve ortaya çıkan kayıt defteri
kilit dosyasını commit'leyin. Yerel bir framework checkout'u ile `omnitron sdk init`,
tüketici deposu için küçük bir pnpm kancası hazırlar. Bu kancayı ve güncellenmiş
kilit dosyasını commit'leyin. Kurulu bağımlılıklarını değiştirmeden önce
çalışma ağacı uygulamalarını durdurun. Tüketici çalışma alanından:

```sh
omnitron sdk dev /work/framework --stack dev
```

Komut, seçili paketleri derler ve çalışma alanı içe aktarıcıları genelinde
fiziksel çözümlemelerini doğrular. `.omnitron/dev-sdk` altındaki özel bir profil,
normal kurulumlara, test komutlarına ve IDE'lere yerel geçersiz kılmaları ve
pnpm kilidini sağlar. Platformu düzenlerken komutu çalışır durumda tutun. Kaynak
değişikliklerini izler, başarılı derlemeleri bekler ve ardından adlandırılmış
yerel yığında izleme politikası etkinleştirilmiş etkilenen çevrimiçi uygulamaları
yeniler. Bir Vite ön yüzü, seçili paketlerin derlenmiş modüllerini normal HMR
yolu üzerinden sunabilir. Uygulama yeniden yüklemesini kendiniz yönetmek için
`--stack` seçeneğini çıkarın. Profili ayrı olarak kurmak için `--no-watch`
kullanın. `omnitron sdk dev --stack dev` ile devam edin. Kaydedilen seçim
kalıcıdır, ancak izleyici bir ön plan işlemidir: bu komut sonlandığında durur.

Seçimi değiştirmek, öncelikle mevcut bağımlılık kurulumunu ve derleme çıktılarını
`OMNITRON_DEV_CACHE` içinde saklar. Bu kurtarma kopyası uygulama veritabanı
yedeklerinden ayrıdır: `sdk recover` komutunun yeniden derleme veya başka bir
bağımlılık çözümlemesi yapmadan birebir önceki SDK baytlarını geri yüklemesini
sağlar. Önbelleği, bildirilen saklanan baytlar için yeterli alana sahip bir
geliştirme birimine koyun. Seçim zaten etkinken yapılan açık bir tek seferlik
yeniden derleme veya incelenmiş başlatma da bir kurtarma kopyası saklar. Bir
Turbo önbellek isabeti çıktı dizinindeki dosyaları yine de değiştirebilir.

`8 MiB` ve üzeri `node_modules` ağaçları için geliştirme ve kayıt defteri
kurtarma anlık görüntüleri **SDK kurtarma imaj biçimi 1**'i kullanır — iki
özel dosya (sıralı bir akış olarak `data` ve sayfa başına SHA-256 özetlerini,
dosya özetlerini, kipleri, zaman damgalarını, dizinleri ve sembolik bağlantıları
kaydeden `index`). Biçim-1 anlık görüntülerini geri yüklemek, imaj biçimi 1'i
destekleyen bir CLI gerektirir (önceki dizin anlık görüntüleri okunabilir kalır).
`omnitron sdk dev --prepared` canlı kurulumu ve kurtarma imajını eşzamanlı
olarak okur; `preflightRuntimeRegistrySdks` en başta Git durumunu kontrol eder,
her tamamlanmada ve her yeni yuvadan önce eşler arası kayıt bağlantısı yeniden
kontrolleriyle en fazla üç bağımsız SDK kökünü eşzamanlı olarak doğrular
(`REGISTRY_PROJECT_CONCURRENCY = 3`), deterministik ayrıştırılmış arşiv
kanıtını (`archiveScope`) okuyucular arasında paylaşır ve daha kısa kontroller
tamamlandıkça uzun dizin taramalarının çalışma sınırlarında (`>= 128` girdi
kaldığında) boşta kalan çalışan iş parçacıklarını dinamik olarak ödünç almasına
olanak tanır.

Omnitron 0.4.13'ten itibaren her SDK ilerleme satırı bir sonraki aşamayı
adlandırır ve tamamlanan aşamanın süresini toplam geçen süreyle birlikte verir.
Envanter seçili dosyaları ölçer. Saklama bunları kopyalar ve kopyaları kontrol
eder. Doğrulama özgün dosyaları yeniden kontrol eder ve kurtarma kanıtını
kaydeder. Bildirilen MiB sayısı bağımlılıkları ve üretilen çıktıları kapsar.

Dosya okumaları, girdi kontrolleri, alındı özetleme, arşiv doğrulama ve
bağımsız kopyalar sınırlı eşzamanlılıkla çalışır (paylaşılan şeritler boyunca
paralel kardeş ağaç kopyaları, önemsiz olmayan ağaçlar için iptal edilebilir
çalışan iş parçacığı özetleme ve kurulu framework arşivi doğrulaması sırasında
paylaşılan bir dosya tanımlayıcısı bütçesi). İlerleme satırları, tamamlanan
normal dosyaları, sembolik bağlantıları ve mantıksal MiB miktarını `retain`
sırasında en fazla 2 saniyede bir ve `verify` aşamasında bir kez bildirir
(fiziksel disk kullanımını değil, atılan önbellek adayları ve klonlanmış dosyalar
dahil mantıksal baytları kapsar). Kanıt; içeriği, kipleri ve sembolik
bağlantıları deterministik sırada kaydeder. Kopyalama başarısız olursa, özel
hazırlama dizini kaldırılmadan önce tüm etkin yazıcılar tamamlanır. Kurtarma,
dışarıdan yapılan düzenlemeleri veya sahipliği belirlenemeyen kesintiye uğramış
bir yazmayı reddeder. Kurtarmadan önce kaynak tüketicilerini durdurun; bir zaman
aşımı, eski bir yazıcının durduğunun kanıtı değildir.

Kasıtlı olarak durdurulmuş bir çalışma ağacı yığını için önce son durdurmanın
altyapıyı koruduğunu doğrulayın. Bu durdurulmuş durum üzerinde yeni bir
başlatma incelemesi alın, ardından özetini SDK izleyicisine verin:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

İzleyici SDK'yı derler ve bu durdurma için bir başlatma ister. Onaylanan ilk
uygulama nesilleri SDK alındılarını oluşturur. Yanıt kaybolursa, yeniden
denemeden önce bildirilen durumu inceleyin. Kendi HMR'sini yöneten uygulamalar
(`watch: false`) ayrı olarak bildirilir. Tek bir incelenmiş başlatma için
`--no-watch` ekleyin.

`omnitron --json sdk status`, etkin kaynağı ve doğrulanmış içe aktarma sayısını
bildirir. Yürütme sahibine başvurmadan (`admission: "not-checked"`) yerel kayıt
defteri meta verilerini, checkout revizyonunu/ağacını, kilit dosyasını/girdilerini,
çözümlenmiş SDK sürümlerini ve `previous.identity` değerini karşılaştıran
çevrimdışı bir tanılama için `--explain` ekleyin (eski macOS alındılarını
`device-changed-without-uuid` olarak tanımlar — yeni macOS alındıları APFS
birim UUID'si + inode bağladığından yeniden bağlamalar doğrulanabilir kalır ve
`verifyPreparedRegistryInputs` eski aygıt numaralı alındılardan geçişi destekler).
Mevcut alındıları, incelenmiş yerel çalışma zamanı hazırlığı sırasında
kaydedilen salt okunur `registrySdk` temel çizgisi üzerinden doğrulanan kabul
edilmiş `local-sync` çalışma zamanı güncelleme zincirleri dahil olmak üzere,
sahibin mevcut nesillerine karşı kontrol etmek için `--stack dev` ekleyin (bu
temel çizgi bağlantılı bir `registeredPath` sınırını fiziksel `root` dizinine
çözümler ve kurulum alındılarını asla değiştirmez ya da SDK
seçimini/kurtarmasını yetkilendirmez).
Diğer yığınlara dokunmadan, değişmemiş ve kabul edilmiş bir kayıt defteri SDK'sı
üzerinde tek bir yeni `preserve` başlatmayı (veya yalnızca bildirilen
`staticCheckoutFiles` ile sınırlı bir değişikliği) onaylamak için
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(veya `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`)
komutunu çalıştırın.
`sdk reattest` ve SDK geçişlerindeki tüketici deposu revizyonları,
`--show-object-format=storage` ile eşleşen **SHA-1 (40 onaltılık)** veya
**SHA-256 (64 onaltılık)** biçimindeki tam küçük harfli Git nesne kimliklerini
kabul eder — kısaltılmış özetler ve etiketler reddedilir, bir geçişteki veya
statik incelemedeki her iki checkout da aynı tüketici nesne biçimini kullanmalıdır
ve framework/çalışma zamanı revizyonları (`--omni-commit`, `--reader-commit`,
`framework`) 40 karakterlik SHA-1 olarak kalır.
`sdk registry --prepare/--check/--review` sırasında farklı bir pnpm sürümü
sabitleyen eş yerel projeleri incelerken `OMNITRON_SDK_INSPECTION_PNPM`
değişkenini mutlak bir pnpm yürütülebilir dosya yoluna ayarlayın. **İlk**
kapsamlı kayıt defteri geçişinde (`--prepare` veya `--prepared --start-stopped`
ile ve öncesinde SDK başlatma alındısı olmadan
`omnitron sdk registry --previous-registry-artifacts --stack <name>`), planlayıcı
en fazla 16 `dist/**/*.js` / `dist/**/*.d.ts` dosyasında (toplam `<= 8 MiB`)
kesin LF metin değiştirmelerinin sıkı bellek içi doğrulamasının ardından geri alma
için `patches/<name>.patch` altında commit'lenmiş tam bir
`@omnitron-dev/prism@<semver>` yamasını (`<= 1 MiB` normal Git blob'u,
`pnpm-workspace.yaml` tarafından başvurulan ve kilit dosyasında SHA-256 ile
sabitlenmiş) saklayabilir; doğrulanan yama `plan.before.rollbackPatch` altında
görünür (inceleme özeti tarafından kapsanır), aday sürüm ise **hiçbir**
`@omnitron-dev/*` yaması olmadan farklı bir `@omnitron-dev/prism` sürümüne ve
framework commit'ine geçmelidir. Bkz.
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/SDK-REATTEST.md).
Geliştirme SDK'sını kullanan uygulamaları durdurduktan sonra proje kilit
dosyasındaki dağıtımla eşleşen komutu seçin.

| Proje dağıtımı | Geliştirmeden dönüş | Doğrulama |
| --- | --- | --- |
| npm paketleri | `omnitron sdk registry` | Kurulu sürümler ve SHA-512, dondurulmuş kayıt defteri kilit dosyasıyla eşleşir. |
| Commit'lenmiş SDK arşivleri | `omnitron sdk vendored` | Arşiv Git blob'ları, kilit dosyası özetleri, kurulu paket dosyaları ve geçişli framework bağımlılıkları eşleşir. |

Sürüm derlemeleri için ilgili girdiyi zorunlu kılmak üzere kök paket
manifestosunda `omnitron.release.frameworkInput` değerini `"registry"` veya
`"vendored"` olarak ayarlayın. Vendored bir sürüm için `--omni-commit` ile tam
framework revizyonunu ve yeniden üretim için kaynak deposunu sağlayın.
Derleyici, projeyi kurmadan önce arşivleri kontrol eder. Bir dağıtım geçişi
kesintiye uğradıysa `omnitron sdk recover` kullanın.

## Bir yapıtı yeniden derleme {#rebuilding-an-artifact}

Hedeflenmiş bir derleme, arka plan programıyla aynı yığın adlarını çözümler.
Temiz checkout'taki kayıtlı dizinden `omnitron.stacks.json` dosyasını okur,
ardından ad çakışmalarında öncelik vererek ekosistem dosyasındaki bildirimleri
uygular. Yapıt seçimi, veritabanı geçiş programları ve ağ geçidi statik
dosyaları bu çözümlenmiş eşlemeyi kullanır. Geçersiz bir yığın dosyası derlemeyi
durdurur.

Ekosistem yapılandırmasını içeren dizini kaydedin. Derleyici, tüm depoyu
seçilen commit'te klonlar ve bu yapılandırmayı kayıtlı yolundan okur. Oradan
başlayarak depo köküne kadar en yakın commit'lenmiş `pnpm-lock.yaml` dosyasını
bulur. Bu kilit dosyasının dizini bağımlılık kurulumunu, çalışma alanı
derlemelerini ve kapıları sahiplenir. İç içe geçmiş bir yapılandırma monorepo
kilit dosyasını paylaşabilir. Manifesto göreli yolunu `project.directory` içinde
kaydeder.

`@omnitron-dev/titan` paketini her önyükleme uygulamasının çalışma zamanı
bağımlılığı olarak bildirin. Paketleme sırasında derleyici, kurulu uygulama
grafiği içinde onun genel giriş noktasını çözümler. Yalnızca bir üst çalışma
alanı tarafından sağlanan Titan bağımlılığı, bir arşiv yazılmadan önce bu
kontrolden geçemez.

Temiz proje ve framework commit'lerinden, depoya işlenmiş kilit dosyaları ve
sabitlenmiş paket yöneticileriyle derleyin. Temiz bir framework paketindeki
derleme zaman damgası commit zamanıdır; sürüm kaydı ise derlemenin fiilen ne
zaman çalıştırıldığını kaydeder. Git meta verisi olmayan bir kaynak dışa
aktarımı, derleme damgası için tam Unix saniyesi cinsinden `SOURCE_DATE_EPOCH`
sağlayabilir. CI, bağımsız olarak derlenmiş ve paketlenmiş iki arşivin SHA-256
değerlerini karşılaştırır ve dosya içeriğini veya çalıştırma iznini değiştirmenin
özeti değiştirdiğini doğrular.

Eşit arşiv özetleri teslim edilen baytları tanımlar. Tek başlarına çalışan bir
işlemi tanımlamazlar veya macOS için derlenmiş yerel bağımlılıkların Linux
üzerinde çalışacağını kanıtlamazlar. Bir yığını kontrol ederken başlatma
alındısını ve hedefin çalışma zamanını kullanın.

### Derleme depolamasını seçme {#choose-build-storage}

Yerel derleyici, sürüm kataloğu, yapıt inceleme ve budama aynı
`OMNITRON_RELEASES_DIR` değişkenini kullanır. Bu değişken olmadan sürümler
`$OMNITRON_HOME/releases` (varsayılan: `~/.omnitron/releases`) içinde tutulur.
Kaynak checkout'larını, kurulu derleme bağımlılıklarını, günlükleri ve
yapıtları adanmış bir diske yerleştirmek için bu değişkeni hem denetleyicinin
hem de CLI'nin ortamında ayarlayın.

Önce bağlı bir derleme diskinde dizinleri oluşturun. Örneğin:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Sürüm dizini mutlak bir yol olmalı ve zaten mevcut olmalıdır. Kullanılamayan bir
disk işlemi başarısız kılar; Omnitron yedek bir bağlama yolu oluşturmaz veya
sistem diskine geri düşmez. Geçici derleme çıktıları, işletim sistemi geçici
kökü (macOS/Linux'ta `TMPDIR`, Windows'ta `TEMP`/`TMP`) altında benzersiz özel
bir dizin kullanır. Her alt işlem bu özel dizini alır; normal tamamlanma,
başarısızlık ve iptal durumlarında bu dizin kaldırılır. Derleme işleminin ani
sonlandırılması geride geçici veriler bırakabilir. Testler Unix soketleri
oluşturduğunda geçici kök yolunu kısa tutun. `--keep-source` kaynak
checkout'larını korur, ancak geçici dosyaları korumaz.

Depolama seçimi ana makineye aittir. Derleme başına ortam geçersiz kılmaları
bu yolları değiştiremez. Dizini değiştirmek mevcut bir kataloğu taşımaz:
yapıtlarını ve kayıtlarını koruyun ve her türlü yer değişikliğini etkin
derlemeler ve dağıtımlarla koordine edin. Çalışan bir denetleyici, aynı ayarı
normal ve incelenmiş etkinleştirme süreci üzerinden almalıdır.

### Ayrı bir çalışma kopyasını doğrulama {#qualify-a-separate-working-copy}

Bağımlılıkları her çalışma kopyasında proje tarafından sabitlenen Node hedefini ve pnpm sürümünü kullanarak kurun. `verifyDepsBeforeRun: error` ayarını koruyun. Başka bir çalışma kopyasının `node_modules` dizininin tamamına verilen bir sembolik bağlantı, o çalışma kopyasının çalışma alanı durumunu ve bağlantılarını da yeniden kullanır; yalnızca kilit dosyalarının eşleşmesi onu bu çalışma kopyasının kurulumu yapmaz. Bunun yerine paket yöneticisinin [içerik adreslemeli deposunu](https://pnpm.io/symlinked-node-modules-structure) paylaşın. Temiz bir çalışma kopyasında projenin tanımlı kontrollerini normal şekilde çalıştırın:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Depo gerekli tüm paketleri zaten içeriyorsa kurulum için `--offline` kullanın. Eksik bir paket, başarısız olmuş bir ön koşuldur. Kilit dosyasını, arşiv bütünlük kontrollerini ve izin verilen derleme betiklerini bozulmadan koruyun. Altta yatan bir test ikili dosyasını doğrudan çalıştırmak bir hatayı teşhis etmeye yardımcı olabilir, ancak normal paket yöneticisi giriş noktasının geçtiğini kanıtlamaz. Yerel (native) bağımlılıklar seçilen Node, işletim sistemi ve mimariyle eşleşmelidir.

Çalışma kopyası kontrolleri o çalıştırma sırasında mevcut olan dosyaları kapsar. Bir sürüm için hedeflenen kaynak kodu commit edin ve mevcut derleyiciyi kullanın. Derleyici temiz klonlar oluşturur, dondurulmuş kilit dosyasından kurulum yapar ve tanımlı kapıları (gates) ile derleme çıktılarını kaydeder. Depoya dahil edilmiş (vendored) framework arşivleri için bunların tam kaynak revizyonunu ve bu revizyonu içeren yerel bir depoyu sağlayın; derleyici bunların baytlarını yeniden üretir ve doğrular. Yeniden üretim, Turbo önbellek okumaları devre dışı bırakılmış olarak herhangi bir yardımcı üretim/bildirim adımı da dahil olmak üzere framework'ün tanımlı `pnpm run build` komutunu çalıştırır. Bunun yerine kısmi bir görev listesi koymaz. Uygulama kurulumundan veya kapılar çalıştırılmadan önce sonuç, commit edilmiş her arşivin SHA-512 değeriyle eşleşmelidir. Yerel bir Git deposu desteklenen bir kaynaktır ve push işlemi gerektirmez.

Güncel SDK paket derlemeleri derleyiciyi çalışma alanı kilit dosyasından çözümler. Geçmiş bir SDK için, o revizyonun gerektirdiği derleme araçlarını yalıtılmış derleyicinin `PATH` değişkeninde bulundurun. Derleme betikleri `npx` çağırıyorsa, sabitlenmiş Node.js dağıtımıyla birlikte gelen npm CLI'ını dahil edin. Tam sürümü doğrulamadan önce paketin tanımlı derlemesini aynı imajda, aynı `PATH` ve ağ politikasıyla çalıştırın. Tam derlemenin alındısı ortaya çıkan çıktıları tanımlar.

Yalıtılmış bir denetleyici dizini, doğrulama kayıtlarını ve çıktılarını çalışan bir denetleyicinin kayıt defterinin dışında tutar. Deneme için temiz bir dizin oluşturun, arka plan servisini durdurulmuş halde bırakın ve her iki komut için de aynı dizini kullanın:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Bir monorepo içinde iç içe bulunabilen `omnitron.config.ts` dosyasını içeren dizini kaydedin. Kapıları çalışma alanının `package.json` dosyasındaki `omnitron.release.gates` üzerinden veya mevcut `scripts/gates.mjs` dosyası (sabitlenen commit içinde sıradan bir Git blob'u olmalıdır) üzerinden tanımlayın; asla ikisini birden kullanmayın. İsteğe bağlı `omnitron.release.gateTimeoutMinutes`, tanımlı `omnitron.release.gates` adlarını tam dakika cinsinden zaman aşımlarına eşler (`1..1440`, varsayılan `120` dakika, her `GateOutcome.timeoutMs` alanına kaydedilir). Derleyici, yaşam döngüsü kancalarının checkout sonrasında kapı politikasını değiştirememesi için kurulumdan sonra ve **her** kapı betiğinden önce `package.json` kapı adlarını, zaman aşımlarını, `omnitronEsbuildRecovery` Git girdilerini ve betik gövdelerini — ayrıca `scripts/gates.mjs` varlığını/türünü — sabitlenen Git commit'ine göre doğrular. İkisi de yoksa manifest `not-run` kaydeder; bir çıktının varlığı testlerin geçtiğinin kanıtı değildir. `OMNITRON_HOME` denetleyici durumunu yalıtır; test veritabanlarını, uygulama portlarını veya harici servisleri yalıtmaz. Bunları projenin kontrolleri için ayrı olarak yapılandırın.

### Paket yöneticisi çözümleme semantiğini koruma {#keep-package-manager-resolution-semantics}

Kontrol edilmiş bir sürüm, dondurulmuş kilit dosyasından kurulan üretim bağımlılık grafiğini korur. Derleme yeniden kullanımı; etkin pnpm geçersiz kılma (override) kurallarını, sıralamalarını ve yerel geçersiz kılma arşiv içeriklerini özetler. Dolayısıyla sürüm nitelikli dosyalar, takma adlar, üst pakete özgü seçiciler ve bağımlılık kaldırma işlemleri başka bir paket yöneticisinin kurallarına dönüştürülmeden aynı derleme kimliğine katılır. Aynı yoldaki arşiv baytlarını değiştirmek yeniden kullanımı geçersiz kılar; başka bir geçici yoldaki birebir aynı çalışma kopyası ise geçersiz kılmaz. Yerel geçersiz kılma arşivleri seçilen çalışma alanı içinde kalmalı ve doğrulanmış baytlarını korumalıdır.

npm ile kurulabilir bir kaynak paketi farklı bir çıktıdır. Desteklediği geçersiz kılma biçimleri daha dardır. Özellikle pnpm'in `parent>child` sözdizimi doğrudan bir alt bağımlılığı hedeflerken, npm'deki iç içe geçersiz kılma daha derin alt bağımlılıkları da etkiler. Omnitron etkisini genişletmek yerine desteklenmeyen bir dönüşümü reddeder. Sürüm nitelikli yerel arşivler de kontrol edilmiş sürüm yolunu gerektirir:

```bash
omnitron release build <project>
```

Bu işlem seçilen hedef için doğrulanmış kurulu grafiği paketler. Kaynak, kilit dosyası, arşiv veya çalışma zamanı kabul kontrollerini gevşetmez. Yerel [pnpm geçersiz kılma semantiğine](https://pnpm.io/settings/dependency-resolution#overrides) ve [npm paket geçersiz kılma semantiğine](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) bakın.

### Depo kimliğini kimlik bilgilerinden ayrı tutma {#keep-repository-identity-separate-from-credentials}

Depo adresleri CLI, Console ve dışa aktarılan manifestlerde herkese açık derleme kökeni (provenance) haline gelir. Kimlik doğrulama için bir Git kimlik bilgisi yardımcısı veya SSH aracısı kullanın. Sürüm derlemeleri; HTTP kullanıcı bilgisi, parola, sorgu parametreleri veya parça (fragment) içeren uzak URL'leri klonlamadan veya bu adresleri kaydetmeden önce reddeder. Sıradan SSH kullanıcı adları ve yerel depo yolları desteklenmeye devam eder.

Mevcut güvensiz veya hatalı biçimlendirilmiş bir manifest, güvenli bir ret nedeni ile **invalid manifest** olarak raporlanır; tamamlanmamış bir derleme olarak sunulmaz. Katalog, gömülü üretici manifestleri dahil olmak üzere ham üst verilerini gizli tutar. Kabul kontrolü, sabitlenmiş baytlarını değiştirmeden aynı kimlikleri denetler. Doğrulanmış bir orijinal manifesti geri yükleyin veya kimlik bilgisi içermeyen bir uzak depo ile yeni bir sürüm oluşturun; seçilmiş bir manifesti düzenlemek özetini (digest) geçersiz kılar.

### Bağımsız proje işlemleri {#independent-project-operations}

Bir proje ekibi CLI'dan veya Console içindeki **Releases → Build** bölümünden bir denetleyici derlemesi gönderebilir. Her ikisi de aynı Netron servisine gönderim yapar. Döndürülen iş kimliği, işi tüm istemciler arasında tanımlar. İstemciyi kapatmak işi denetleyici gözetiminde bırakır.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Kurulu araçları, derleme yuvalarını ve yayınlama desteğini incelemek için `omnitron --json release preflight` komutunu çalıştırın. Console derleme penceresi aynı yetenekleri okur ve tek bir münhasır derleyiciye sahip eski denetleyicilere saygı gösterir. Farklı projeler eşzamanlı olarak derlenebilir. Mükerrer bir gönderim mevcut iş kimliği ile reddedilir. İşi takip etmek veya iptal etmek için bu kimliği kullanın. Denetleyici varsayılan olarak en fazla iki derleme veya tek CPU'lu bir derleyicide bir derleme başlatır. CPU, bellek, disk ve test servisi kapasitesiyle eşleşmesi için örnek yapılandırmasında `releaseBuildConcurrency` ayarını yapın. Diğer projeler gönderim sırasına göre bekler. Kuyruktaki bir işi iptal etmek, onu kurulum veya yürütme öncesinde kaldırır. Çalışan her işin kendi kaynak dizini, günlükleri, süreç grupları ve iptal sinyali vardır.

Kuyruktaki ve çalışan işler projenin **Releases** görünümünde yer alır. Genel çalışma alanı, projeler genelindeki etkin işleri gösterir. Operatörler bir işi iptal edebilir. İzleyiciler işin ilerlemesini inceleyebilir. Ortam değişkeni geçersiz kılmaları yönetici erişimi gerektirir. İş geçmişi ortam değişkeni adlarını saklar ve değerlerini hariç tutar. Bir denetleyici yeniden başlatmasından sonra nihai bir manifest sonucu kurtarır. Tamamlanmamış bir iş kesintiye uğramış olarak tanımlanır ve incelemeye açıktır. Yeniden denemek için yeni bir gönderim kullanın.

#### Doğrulanmış bir sürümü dağıtma {#deploy-a-qualified-release}

Node yürütülebilir dosyası, ABI ve libc dahil olmak üzere yürütme hedefiyle eşleşen bir makinede derleyin. Ön plandaki `release build` giriş noktası, çalışan bir denetleyicisi olmayan yalıtılmış CI derleyicilerini destekler. Yapılandırılmış, paylaşılan S3 uyumlu bir sürüm deposu, doğrulanmış sürümleri bir derleyici ile bir denetleyici arasında taşır. Dizin, tüm baytlar ulaştıktan sonra yayınlanır. Güncel yazıcılar her yükü SHA-256 ile adresler ve koşullu bir S3 PUT kullanarak format 2 dizini işler. Aynı kimlik altında farklı derlemelere sahip eşzamanlı yayıncılar kazanan yükün üzerine yazamaz. Aynı derlemenin eşzamanlı ölçümleri mevcut dizinle birleştirilir. Okuyucular sürümü kurmadan önce her yükü ve manifesti doğrular.

Format 2 yazımlarını etkinleştirmeden önce paylaşılan bir depoya yayın yapan veya oradan veri çeken denetleyicileri yükseltin. Güncel okuyucular format 1'i de kabul eder. Değiştirilmemiş eski bir dizin format 1'de kalır. İçeriğini güncellemek veya bir onarım komutu vermek doğrulanmış bir format 2 anlık görüntüsü yayınlar. Halihazırda kurulu uygulamalar kendi yerel seçimlerini kullanır. S3 uç noktası koşullu PUT işlemlerini ve güçlü ETag'leri desteklemelidir.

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

Denetleyici yapılandırılmış bir hedef bildirdiğinde **Releases → Build a release** seçeneği **Publish verified build to shared store** imkanını sunar. Her iki istemci de aynı işi gönderir. Yayınlama, tüm kapılar geçtikten ve istenen çıktılar derlendikten sonra başlar. Nihai alındı dizin SHA-256 değerini içerir. Bir denetleyici yanıtı kaybederse işi inceleyin ve tamamlanan derlemeyi uzlaştırmak için `release push <id>` komutunu kullanın. Yalıtılmış bir derleyici yine de ön planda bir derleme çalıştırabilir ve kontrol edilmiş dizinini yapılandırılmış bir makineden `release push` ile yayınlayabilir.

**Releases → Deploy** ve yığının sürüm iletişim kutusu bir katalog seçimini veya tam bir sürüm kimliğini kabul eder. İlk kontrol salt okunurdur. **Fetch and verify** eksik bir sürümü denetleyici kataloğuna aktarır ve hedef kabul kontrolünü yineler. Hazırlık aşaması, yerel bir yığın için kurulu arşivleri de hazırlar. Aynı eksik sürümü talep eden farklı yığınlardaki operatörler indirmeyi paylaşır. Tamamlanmamış bir yerel dizin inceleme için bozulmadan kalır. Açık bir `stack start --release` komutu yapılandırılmış deponun kendisinden veri çekebilir. Otomatik sürdürme kurulu seçimi kullanır.

Başlatma sırasında etkileşimli CLI ve Console, seçilen proje, yığın ve sürüm için değişen düğüm ve uygulama gözlemlerini görüntüler. İletişim kutusu yürütme devam ederken yığını açabilir. Tamamlanmış bir aktarım veya erişilemeyen bir ilerleme akışı başlatma işlemini sonlandırmaz. Dağıtımdan sonra başlatma alındılarını ve uygulama hazırlık durumunu inceleyin. Geri alma (rollback), aynı kabul ve başlatma işlemleri aracılığıyla önceki doğrulanmış sürümü kullanır. Veritabanı uyumluluğunu kontrol edin ve bir taşıma kalıcı verileri değiştirdiğinde yığına özgü bir kurtarma noktası saklayın.

Derleme yuvaları ve dağıtım kiralamaları farklı kaynakları korur. Ayrık düğümlerde projeler bağımsız olarak dağıtılır. Değişmez dağıtımlar paylaşılan bir düğümdeki tanımlı bir yazıcı için beş dakikaya kadar bekler. Yığın bildiriminde `settings.deploymentLeaseWaitSeconds` değerini 0 ile 1800 arasında ayarlayın. Sıfır değeri çakışmayı hemen bildirir. `stack progress` ve Console dağıtım görünümü meşgul düğümü ve onu tutan yığını gösterir. Beklerken edinilmiş diğer düğümler serbest bırakılır. Çakışma sonrasında ilk değişiklikten önce yeni bir kabul kontrolü yapılır. Çözümlenmemiş bir uzak komut inceleme gerektirir. Değişmez bir dağıtım için kiralamalarını edinebilmek adına tüm hedef düğümlerin erişilebilir olması gerekir.

Kontrol düzlemi tasarımı, paylaşılan ana makineler için sahiplik sınırlarını ve hata senaryolarını açıklar. [Çok projeli dağıtım denetimi ve tasarımı](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrasyon kökenini inceleyin {#inspect-migration-provenance}

Bir uygulama artefaktı, sahibi olduğu Git paketini `artifacts[].packageSource`
alanında kaydeder. `migrations` haritası izlenen migrasyon dosyalarını;
`migrationPrograms` ise dosya adlarında `migrations` geçmeyen kayıt defterleri
(registry) de dahil olmak üzere açıkça bildirilen giriş modüllerini tanımlar.

Bildirilen her giriş; kaynak yolunu, Git blob ve SHA-256 değerini, ayrıca
paketlenmiş fiili kapanıştan (closure) derlenmiş yolu ve SHA-256 değerini
kaydeder. Derleyici (builder), dağıtımla aynı veritabanı sahipliğini ve yığın
(stack) geçersiz kılmalarını kullanır. `--for <stack>` ile yalnızca o yığının
bildirimlerini kaydeder. Seçili bir yığın olmadığında yapılandırılmış
yığınları birleştirir ve çakışan bağlamaları (binding) reddeder. Uygulama veya
migrasyon kodunu çalıştırmadan fiziksel dosyaları ve commit edilmiş kaynak
baytlarını doğrular.

Program kökeni, bir veritabanında hangi migrasyonların çalıştırıldığını
kanıtlamaz ve içe aktarılan her kaynak dosyanın envanterini çıkarmaz. Bir
migrasyon eklendiğinde kayıt defteri değişebilir; parmak izi, değişmez
migrasyon dosyası haritasından ayrıdır. Uygulanan migrasyon gövdelerini
veritabanı geçmişiyle karşılaştırmaktan paylaşılan Kysera çalıştırıcısı sorumlu
olmaya devam eder. İçe aktarılan uygulamalar üreticinin kayıtlarını korur.
Daha eski bir artefakttaki eksik kayıtlar **bilinmiyor** anlamına gelir ve boş
bir migrasyon dosyası haritası, migrasyon programlarının bulunmadığını
kanıtlamaz.

### Bir arşivi çalıştırmadan inceleyin {#inspect-an-archive-without-running-it}

Araçların derlenmiş modülleri, yerel (native) ikili dosyaları veya statik
varlıkları çevrimdışı olarak incelemesi gerektiğinde herkese açık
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

`trustedManifestSha256` değerini, incelenen depodan bağımsız olarak gözden
geçirilmiş sürüm seçiminden edinin. Sonuç; tüketici artefaktını, orijinal
üreticisini ve hedefini, doğrulanmış kapanışı (closure) ve istenen her dosyanın
boyutu ile SHA-256 değerini içerir. Varsayılan depo `releasesRoot` ile geçersiz
kılınabilir.

İnceleme; sürüm yükleme, sınırlı çıkarma ve tam kapanış doğrulamasını yeniden
kullanır. İnceleme makinesinden farklı bir hedefi kabul eder ve asla uygulama
kodunu içe aktarmaz, bir sahip (owner) başlatmaz veya kurulum kaydetmez.
İstenen dosyalar fiziksel düzenli arşiv üyeleri olmalıdır. Özet (hash)
hesaplama akış (stream) halinde yapılır; `includeContents` etkinleştirildiğinde
dosya başına en fazla 4 MiB ve istek başına en fazla 16 MiB okunur. Başlatma
girişine ek olarak en fazla 64 dosya istenebilir. Özel geçici kopyalar hem
başarı hem de hata durumunda silinir. Mevcut tam ağaç doğrulayıcısının kaynak
sınırları geçerliliğini korur.

Bu işlem güvenilir manifeste karşı bütünlüğü kanıtlar; dağıtım iznini,
geçilmiş sürüm kapılarını (gate), uygulama davranışını veya migrasyon
güvenliğini kanıtlamaz. Kayıtlı bir derlenmiş başlatma girişi, kapanışı veya
hedefi olmayan eski bir arşiv reddedilir. Paylaşılan yükleyici seçili sürümdeki
tüm arşivleri doğrular; bu nedenle eksik veya bozuk bir kardeş artefakt da
incelemenin reddedilmesine yol açar.

### Çalıştırma hedefini eşleştirin {#match-the-execution-target}

Denetlenmiş bir uygulama arşivi; derlenmiş kodunu, üretim bağımlılıklarını,
kurulu isteğe bağlı paketleri ve çözümlenmiş eş (peer) bağımlılıkları içerir.
Arşivi hedef işletim sistemi, mimari, Node ikili dosyası ve libc ile derleyin.
`omnitron release show <release>` ve **Releases → Built with** hedefi gösterir.
Daha eski manifestler *Target not recorded* ifadesini gösterir. JSON çıktısı
ayrıca Node çalıştırılabilir dosyasının özetini (digest) içerir.

Uygulama kendi eksiksiz SDK ve bootstrap bağdaştırıcısına sahiptir. Yerel ve
uzak kurulum aynı arşivlenmiş bağımlılık grafiğini korur: paket baytları, eş
bağımlılıklar, isteğe bağlı bağımlılıklar ve modül kimlikleri derleme
tarafından kabul edilenlerle aynı kalır. Bağımsız olarak güncellenen bir sahip
(owner), süreç denetimini ve birebir Node çalıştırılabilir dosyasını sağlar;
uygulamanın Titan veya Omnitron paketlerini değiştirmez. Uygulama SDK commit'i
ile sahip commit'i ayrı kimliklerdir ve farklı olabilir.

Her iki yol da aynı sınırlı arşiv çıkarma ve kapanış doğrulamasını kullanır.
Çalıştırmadan önce arşiv özetini ve boyutunu, derlenmiş başlatma girişini,
özel paket grafiğini, tüm yükü (payload), hedefi ve izin verilen Node
seçeneklerini doğrularlar. Denetlenmiş teslimat bağımlılık kurmadan veya
grafiği yeniden bağlamadan çevrimdışı çalışır. Bir uyuşmazlık işlemi nedeni
ile birlikte reddeder; kurulu bir arşivi değiştirmek yerine gerekli hedef için
yeniden derleyin veya bildirilen girdiyi onarın.

Uzak kabul ve denetlenmiş teslimat aynı kimliği doğrulanmış yerel sahip
yoklamasını (probe) kullanır. Kayıtlı denetleyiciyi (supervisor), canlı süreci,
mühürlü çalışma zamanını ve özel Netron yerleşik çalıştırma protokolü 1'i
doğrular. Yoklama, hedefi denetleyici (controller) ve SSH oturum kabuğundan
bağımsız olarak sahibin fiili Node çalıştırılabilir dosyasıyla ölçer. Kabul
aşaması platform, mimari, Node sürümü, yerel ABI, çalıştırılabilir dosya
SHA-256 değeri ve libc'yi her artefaktın üreticisiyle karşılaştırır. Eşleşen
bir framework commit'i bu kanıtın yerini tutamaz; farklı framework commit'leri
geçerlidir.

Alıcı backend çıkarıcıyı kendi onaylı çalışma zamanından sağlar; sahip ise
çalıştırma bağlamasını sağlar. Teslimat, kayıt ve başlatma öncesinde sahip
kimliği, PID ve denetleyici dönemi (epoch) kontrol edilir. Bilinmeyen bir
protokol, eşleşik (coupled) daemon veya değişen yetki işlemi reddeder. Bu
kontroller mevcut rol ve alıcı yalıtımı (recipient-fencing) gereksinimlerini
korur; düğümler arası bir işlem (transaction) değildir. Daha eski bir sahip,
daha yeni başlatma makbuzu yeteneklerini talep etmeden uygulamasının kendi
uyumlu SDK'sını çalıştırabilir.

İsteğe bağlı `NODE_OPTIONS=--max-old-space-size=<MiB>` ayarı arşivde kayıtlı
değerle eşleşmelidir. Ek modül yolları, yükleyiciler (loader) ve ön yüklemeler
(preload) onaylanamaz. Sürüm bootstrap doğrulaması Git ağaçlarını sınırlı
toplu gruplar halinde inceler; dondurulmuş uygulama doğrulaması `treeSha256`
değerini tek geçişte hesaplar (ve klasik başlatmalar gereksiz iç gözlem öncesi
doğrulamayı atlar) ve başlatma sonrasında sahip uygulama giriş noktasını,
çalışma zamanını ve kurulu dosya ağacını doğrular. Başlatma makbuzu, CLI ve
Console'un teslimat geçmişini bir sürecin fiilen çalıştırdığı sürümden ayırt
etmesini sağlar.

### Yanıt kaybolduktan sonra uzak başlatmayı yorumlayın {#remote-start-evidence}

Kesintiye uğrayan bir bağlantı iki ayrı soru bırakır: Alıcı düğüm uygulamayı başlattı mı? Denetleyici hangi sürümün çalıştığını doğrulayabiliyor mu? Başlatmayı tekrarlamadan önce alıcının başlatma makbuzunu, çevrimiçi uygulama sayısını ve uygulama sağlığını kontrol edin.

Bir SSH yanıtı kaybolduktan sonra denetleyici alıcının kapsamlı tanılama çıktısını okuyabilir. Bekleyen bir sonucu, zaman aşımını, kopan daemon bağlantısını ve değişen yapılandırmayı birbirinden ayırt eder. Kısmi bir başlatma, çevrimiçi uygulama sayısını içerebilir. Ham CLI çıktısı alıcı düğümde kalır.

Tamamlanmamış tek kontroller ilk Docker sağlık yoklamaları olduğunda, sağlama (provisioning) işlemi iki dakikaya kadar bekleyebilir. Uygulama kurulumundan önce aynı konteyner kimliklerini ve eksiksiz sağlama sonucunu kontrol eder.

### Yerel bir yığını sabitleyin {#pin-a-local-stack}

Yerel bir yığın, uygulama kodunu geliştirici çalışma kopyasından ayrı
tutabilir. Seçilen sürümü, gelecekteki başlatmalarda kullanılacak arşivi ve
manifesti belirler. Kayıtlı projenin yapılandırması çalışma dizinlerini,
ortamı, veri konumlarını ve altyapıyı sağlamaya devam eder. Hiçbir zaman sürüm
seçmemiş bir yığın çalışma ağacından (working tree) başlatılmaya devam eder.

Kabul aşaması, yapılandırmanın kaynak girdilerini sürüm commit'i ile
karşılaştırır. Göreli içe aktarmalar aynı depodaki herhangi bir yerdeki kardeş
yapılandırmalara veya paylaşılan dosyalara ulaşabilir; bu dosyalar ve
gönderilen yapılandırma dizinleri kontrole dahil edilir. Kullanılan bir sembolik
bağlantı ve çözümlenen hedefinin her ikisi de kontrole katılır: yalnızca
bağlantıyı değiştirmek, aynı güncel baytlara sahip başka bir yapılandırmayı
sessizce seçemez. Dizin yollarındaki bağlantılar da dahil olmak üzere kullanılan
her bağlantı Git tarafından izlenmelidir; çözümlenen hedefi aynı depo içinde
kalmalı ve yoksayılan (ignored) bir kaynak girdisi olmamalıdır. Aynı kurallar
gönderilen yapılandırma dosyalarının kullandığı bağlantılar için de geçerlidir.
İzlenmeyen veya depo dışına taşan bağlantılar, yoksayılan hedefler, depo
dışından içe aktarılan kodlar ve kendi doğrulanmış bağlaması olmayan bir Git
alt modülü içindeki kaynaklar kabulü reddeder.

Bir girdi envanteri hatası hazırlığı durdurur; denetlenen dosya kümesini
sessizce daraltmaz. Yapılandırma tarafından açıkça okunan makineye yerel gizli
veriler (secrets) gibi sıradan yoksayılan çalışma zamanı dosyaları, baytları
sürüm commit'ine karşı doğrulanmayan çalışma zamanı girdileri olarak kalır. Bu
istisna, yoksayılan içe aktarılmış kodu veya kullanılan bir sembolik
bağlantının yoksayılan hedefini kabul edilebilir hale getirmez. Bir kaynak
makbuzu, güvenilir yapılandırma kodunun okuyabileceği her harici dosyayı veya
hizmeti onaylamaz.

1. Proje sürümünü yerel çalıştırma hedefi için derleyin. Her uygulamanın
   paketlenmiş bir girişe ve eksiksiz bir üretim bağımlılık grafiğine ihtiyacı
   vardır. Bootstrap uygulamaları kendi uyumlu Titan ve Omnitron
   bağdaştırıcısını çözümlemelidir. Varsayılan olarak paketlenmiş bootstrap
   dosyası `dist/bootstrap.js` şeklindedir. Paketi içinde farklı bir derlenmiş
   JavaScript dosyası seçmek için uygulamanın `releaseEntry` değerini
   ayarlayın.
2. `omnitron --json stack prepare-release <project> <stack> <release>` komutunu
   çalıştırın. Hazırlık işlemi arşivleri doğrular ve özel bir dizinde
   aşamalandırır (stage). Yığın trafik sunarken çalışabilir. Başarılı bir
   hazırlık `prepared: true`, `ok: false`, `state: "requires-stop"` bildirebilir.
   Dosyalar hazırdır ancak etkin uygulamalar hâlâ önceki kodu kullanmaktadır.
   Bağımsız sahipliğe sahip yerel bir yığın için
   `declarations: "refresh-required"`, denetleyicinin korumayı gözden
   geçirebilmesi için önce bu adaydan bildirimlere ihtiyaç duyduğu anlamına
   gelir. Bir yönetici, mevcut dağıtım hizmet verirken
   `omnitron topology refresh <project> <stack> --release <release>` komutunu
   çalıştırır. Uygulama bazlı yakalama hatalarını inceleyin. Kabulü tekrar
   kontrol edin ve durdurmayı planlamadan önce fiili kaynakları gözden
   geçirmek için `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` komutunu çalıştırın. Durdurma
   gerektiren bir yerleşim yine bu durumu bildirecektir.
3. `omnitron --json stack status <project> <stack>` çıktısından mevcut seçimi
   kaydedin ve bir uygulama bakım penceresi üzerinde mutabık kalın.
   Veritabanlarını ve diğer yığın konteynerlerini çalışır durumda tutmak için
   önce `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`
   çıktısını gözden geçirin, ardından aynı modu `--review <digest>` ile
   çalıştırın. Bu işlem uygulamaları durdurur, otomatik devam ettirmeyi devre
   dışı bırakır ve altyapı sahipliği ile seçili sürümü korur. İlerlemeden önce
   her durdurma makbuzunu doğrulayın. `--keep-infrastructure` bayrağını yalnızca
   gözden geçirilen plan konteyner kaldırmayı içerdiğinde çıkarın. Kurtarma için
   önceki sürümü veya çalışma ağacını erişilebilir tutun.
4. `omnitron stack start <project> <stack> --release <release>` komutunu
   çalıştırın. Uygulama hazır olma durumunu ve kaynağa özgü sağlık kontrollerini
   doğrulayın. Denetleyici kurtarması da dahil olmak üzere sonraki yalın bir
   başlatma aynı manifesti seçer. Proje yeniden yüklemeleri fiziksel sürüm
   girişini korur.

Denetleyici seçilen kimliği ve manifest SHA-256 değerini SQLite içinde saklar.
Tanımları değişirken sahip uygulamaları yalıtılmış (fenced) tutar. Geçiş
sırasında sahip bir onay (acknowledgement) kaybederse, işlemi tamamlamak
üzere açık bir başlatma komutu vermeden önce yığını inceleyin. Değiştirilmiş
veya eksik sürüm içerikleri başlatmayı engeller.

Denetleyici çökme kurtarmasını test etmeden önce yeni nesil için
`execution.recovery.status` değerinin `ready` olduğunu kontrol edin. Bir
uygulamayı durdurmak veya başlatmak önceki sertifikayı geçersiz kılar. Bir
sonraki sertifikadan önce meydana gelen bir çökme, yerleşik sahibin
uygulamalarına hizmet vermeye devam etmesine ve denetleyicinin (supervisor)
uzlaştırma beklemesine neden olur. Bkz. [Backend çökmesinden sonra
kurtarma](./backend-handoff.md#recovery-after-a-backend-crash).

Geri almak (rollback) için etkilenen uygulamaların durduğunu doğrulayın ve
önceki sürüm kimliğiyle aynı başlatma komutunu çalıştırın. Orijinal kaynak
çalışma ağacıysa `omnitron stack start <project> <stack> --working-tree`
komutunu kullanın. Bu seçim sonraki yeniden başlatmaları etkiler. Veritabanı
migrasyonları, harici yazmalar ve kesinti sırasında gelen olaylar kendi
uyumluluk ve kurtarma planlarını gerektirir. Kod geri alma işlemi o verileri
geri yüklemez.

Yerel bir sabitleme, macOS veya Linux üzerinde bağlı bir bağımsız çalıştırma
sahibini ve derleme zamanında kaydedilmiş Node çalıştırılabilir dosya özetini
gerektirir. Başka bir denetleyiciye ait bir tahsis (allocation), sürümünü o
denetleyiciden alır. Değiştirilebilir bir çalışma ağacı statik dizinine
hizmet veren yerel bir ağ geçidi (gateway) bu sürüm seçimini kullanamaz.
Arşiv dışındaki bir betiğe veya sembolik bağlantıya dayanan bir uygulamanın
sabitlenebilmesi için önce o bağımlılığı paketlemesi gerekir.

### Yerel bir yığının uygulamalarını değiştirme {#changing-a-local-stacks-applications}

Yerel bir yığın uygulama eklediğinde veya kaldırdığında aynı sürüm hazırlığını, gözden geçirilmiş durdurmayı ve açık başlatmayı kullanın. Sabitlenmemiş bir geliştirme yığını, kayıtlı yapılandırmasıyla aynı sahip (owner) sözleşmesini kullanır. Sahip, `stoppedStackReconciliation@1` yeteneğini duyurmalıdır. CLI'daki `stack prepare-release` ve Console'daki sürüm kabulü, korunan kayıtlardan hangilerinin kullanımdan kaldırılacağını gösterir. Daha eski bir sahip, seçili sürüm değişmeden önce gerekli sahip yükseltmesini bildirir.

1. Önceki yapılandırmayı, sürümü ve veri kurtarma planını saklayın. İçe aktarılan uygulamalar için eksiksiz üretici arşivleri de dahil olmak üzere yeni yapılandırmayı ve sürümü hazırlayın. Paylaşılan bir worker'ın yalnızca betik karması (hash), içe aktardığı SDK'yı tek başına sabitlemez.
2. **Tüm eski yığının** durdurulmasını gözden geçirin ve tamamlayın. Korunan envanteri, hedef yapılandırmadan halihazırda kaldırılmış uygulamaları da içerir. Veritabanlarının ve diğer konteynerlerin kalması gerektiğinde `--keep-infrastructure` kullanın.
3. Yeni sürümü açıkça başlatın. Sahip, tam olarak durdurulan nesilleri doğrular, geçersiz kaynak izleyicilerini (source watches) sonlandırır, korunan tanımları günceller ve hedef grafiğin dışındaki kayıtları kullanımdan kaldırır. Ardından bağımlılık sırasına göre normal başlatmayı kabul eder. Günlükler, yapıtlar (artifacts) ve altyapı korunur.
4. Her uygulamanın gözlemlenen sürümünü ve sağlığını doğrulayın. Bir denetleyici kesintisinden sonra gerçek sahip durumunu inceleyin ve seçili başlatmayı açıkça yeniden deneyin. Soğuk kurtarma aynı SQLite seçimini okur. Önyükleme ve otomatik devam ettirme, korunan uygulamaları asla kendi başına kaldırmaz.

Geri alma için mevcut yığını durdurun, önceki yapılandırmayı geri yükleyin ve önceki sürümünü açıkça seçin. Daha önce kullanımdan kaldırılmış kayıtlar, o orijinal mühürlü yapıtlardan oluşturulur. Bayat bir plan, onaylanmamış bir işlem çıkışı, tamamlanmamış bir operasyon veya başarısız bir kalıcı yazma işlemi geçişi engeller; başarılı bir kaldırma olarak değerlendirilmez.

`stoppedStackReconciliation` yeteneğini duyuran bir alıcı üzerinde geri döndürülebilir tek uygulamalı genişletmeler için `omnitron stack check-release` ve `omnitron stack start`, `--infrastructure preserve --add-application <name>` (başlatma bağımlılığı veya veritabanı göçü olmayan tek bir bağımsız uygulama için) ve temiz bir şekilde geri dönmek için (`--deployment-review` ile birlikte) `--return-expansion <digest>` parametrelerini kabul eder.

Böylece paylaşılan hizmetler yığını mühürlü üretici grafiğini korurken ayrı bir geliştirme yığını HMR sağlayabilir. Mevcut karma bir yığını bölmek yine de o eski yığına ait tüm uygulamaların gözden geçirilmiş tek bir durdurma işlemini gerektirir. Bu, uygulama bazında kalıcı genel bir durdurma veya kaynak seçimi sağlamaz ve etkilediği paylaşılan hizmetler gözden geçirilmeden tüm yığının değiştirilmesini güvenli hale getirmez.

### Geliştirme modu ve seçili bir sürüm {#development-mode-and-a-selected-release}

Yerel bir yığın, kayıtlı çalışma ağacını veya seçili bir sürümü çalıştırabilir. Yerel bir ana bilgisayar, `cwd` olarak kullanılan bir proje kopyası (checkout) ve `watch: true`, çalışan kodun o kopyadan geldiği anlamına gelmez. Her uygulamanın gözlemlenen sürüm kimliğini ve giriş noktasını inceleyin. Paketlenmiş statik bir web sunucusu Vite çalıştırmaz veya HMR sağlamaz; proje kopyasını düzenlemek o sunucuyu güncelleyemez.

Mevcut kalıcı seçim **tüm yığın** için geçerlidir. `stack start --working-tree`, yığının tüm uygulamaları için sonraki başlatmaları değiştirir ve o yığının gözden geçirilmiş bir durdurma işlemini gerektirir. `project reread`, seçili bir sürümü korur. Şu anda çalışma ağacı ile sürüm kodu arasında uygulama bazında kalıcı bir geçiş yoktur. Bunu taklit etmek için kurulu bir yükü değiştirmeyin veya bir sahip girişini özel olarak yeniden tanımlamayın: bu durum seçimi atlar ve kurtarma sırasında kaybolabilir.

Güvenilir bir uygulama bazlı geçiş; başlatma, yeniden okuma ve tanılamada aynı kalıcı kaynak seçimini ve seçili uygulamalara kapsamlı bir sahip geçişini gerektirir. Diğer işlem kimliklerini korumalı, bir denetleyici kesintisinden sağ çıkmalı ve geri alma için önceki kaynağı saklamalıdır. Bu sözleşme uygulanıp doğrulanana kadar, paylaşılan bilimsel veya üretim hizmetleri içeren bir yığın bir önyüz düzeltmesi olarak geliştirme moduna geçirilmemelidir.

### Başka bir projeden uygulama kullanma {#use-an-application-from-another-project}

Bir tüketici, bağımsız olarak derlenmiş bir üretici sürümünden bir uygulamayı sabitleyebilir. Üretici sürümü denetleyici sürüm deposunda halihazırda mevcut olmalıdır. Kimliğini ve tam `manifestSha256` değerini `omnitron --json release show <release-id>` komutuyla edinin; Console aynı özeti **Releases → Built with → Manifest SHA-256** altında gösterir. Her iki değeri de tüketici yapılandırmasına kaydedin:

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

Tüketiciyi olağan `omnitron release build` komutuyla derleyin. Bu komut üretici kapılarını, arşiv boyutunu ve özetini, dondurulmuş girişi, paket kaynağını ve yürütme hedefini denetler. Bu kayıtlara sahip olmayan eski bir arşiv içe aktarılamaz. Bir tüketici takma adı (alias), uygulamanın kendi yığınındaki adını değiştirir; arşivi yeniden derlemez veya üreticinin SDK'sını değiştirmez. Tüketici, tam üretici bildirim (manifest) baytlarını ve arşivini taşır; böylece bağımsız üretici sürümü daha sonra depodan kaldırılsa bile kendi kendine yeterli kalır. İç içe içe aktarmalar, her üretici referansını ve bağımsız kapı sonuçlarını korur.

**Releases → Artifacts** bölümünde bir uygulamanın kaynağını genişleterek üretici deposunu ve commit'ini, SDK commit'ini, hedefini ve bildirim zincirini görebilirsiniz. CLI metni ve JSON, uygulama bazında aynı kökeni gösterir. Tüketicinin üst düzey kaynak alanları hala kendi derlemesini tanımlar. Bunlar kaydedilmiş derleme girdileridir; güncel başlatma gözlemleri **Deployment state** içinde kalır.

İçe aktarılan uygulamalar şu anda doğrulanmış **yerel** sürüm kurulumunu kullanır. Tüketici sürümünü yukarıda açıklandığı gibi hazırlayın ve seçin. Üreticinin Node yürütülebilir dosyası, ABI'si ve platformu yerel yürütme sahibiyle eşleşmelidir; kendi bağdaştırıcısı ve bağımlılıkları da arşivin içinde kalmalıdır. Varsayılan çalışma dizini kurulu pakettir. Açıkça belirtilen bir `cwd`, harici değiştirilebilir verileri adlandırabilir, ancak bir geliştirme kopyasından çalışma zamanı kodunu veya bağımlılıklarını yeniden dahil etmemelidir. Bir `releaseFrom` girişi ayrıca `bootstrap`, `script`, `releaseEntry`, `releaseRoot` alanlarını geçersiz kılamaz veya bir izleyici etkinleştiremez.

Hazırlık, üretici önyüklemesini (bootstrap) yürütmeden kodu doğrular. Bildirimi normal uygulama yaşam döngüsü aracılığıyla kullanılabilir hale gelene kadar önkoşul ve topoloji ayrıntıları bilinmez; çözümlenemeyen bir içe aktarma açıkça raporlanır. Seçili bir sürümü değiştirirken, veritabanı göçü (migration) denetimleri gerçek üretici paketini ve mevcut göç dosyalarını karşılaştırır. Eksik önceki köken bilgisi veya değişmiş uygulanan göçler güncellemeyi engeller.

İçe aktarılan bir uygulamanın uzak dağıtımı, sağlama veya kayıt değişikliklerinden önce reddedilir. Üretici tarafından yakalanmış dağıtım bildirimleri ve uyumlu bir uzak sahip gerektirir; yerel bir içe aktarma bu yetenekleri sağlamaz. Daha eski yerel sahipler, hiçbir başlatma makbuzu bildirmeden doğrulanmış paketi çalıştırabilir. Seçili sürüm ve incelenen dosyalar yararlı kanıtlar olmaya devam eder, ancak hiçbiri onaylanmış bir güncel işlem kimliği olarak sunulmaz.

### Yerel bir Docker hizmetinde sürüm yapıtı bağlama {#mount-a-release-artifact-in-a-local-docker-service}

Bir ağ geçidi gibi bir hizmet, bir uygulama yapıtında gönderilen dosyalara ihtiyaç duyduğunda `infrastructure.artifactVolumes` kullanın. Örneğin, bir ağ geçidi `web` adlı sabitlenmiş bir uygulamanın `dist/public` dizinini sunabilir:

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

`web` uygulamasını `apps` içinde bildirin. Ağ geçidi dosyalarını sunduğunda ve yığın herhangi bir web işlemi başlatmaması gerektiğinde `enabled: false` olarak ayarlayın. Sürüm oluşturucu, referans verilen yapıtı dahil eder, bağlama bildirimini denetler ve bildirilen tüm göç programlarını kaydeder. İlk tüketici sürümünü oluşturmak için çalışan bir yığın veya mevcut bir tüketici kurulumu gerekmez.

Yığını başlatmadan önce tüketici sürümünü hazırlayın ve seçin. Omnitron kurulu yükü doğrular ve dizinini `target` konumuna salt okunur olarak bağlar. CLI ve Console'daki yığın tanılaması, hala seçim bekleyen uygulamayı, hizmeti ve hedefi adlandırır. Topoloji, yapıtı kurulmadan önce bildirilen hizmeti gösterebilir.

### Çalışan uygulamanın kökenini okuma {#read-the-executing-applications-origin}

Paketlenmiş bir uygulama, kalıcı çıktısını başlatması için kabul edilen baytlarla ilişkilendirmek üzere genel `@omnitron-dev/omnitron/runtime` giriş noktasını kullanabilir. Normal Omnitron önyüklemesi, hevesli sağlayıcılar başlatılmadan önce Titan bağımlılık enjeksiyonu aracılığıyla `RUNTIME_CONTEXT` sağlar. Bu durum, Titan'ın kendisine Omnitron üzerinde bir bağımlılık eklemez.

`InstalledRuntimeContext` iki açık duruma sahiptir:

| Durum | Anlamı | Uygulama davranışı |
| --- | --- | --- |
| `verified` | Derlenmiş giriş, kurulu yük, SDK bağlaması, Node yürütülebilir dosyası ve izin verilen seçenekler özel kurulum makbuzuyla eşleşir. | Üretici ve tüketici kimliğini yeni çıktıyla birlikte kaydedin. |
| `unavailable` | Geliştirme veya eski bir kurulumda uyumlu bir köken sözleşmesi yoktur. | Bilinmeyen kökeni bildirin veya bunu gerektiren bir işlemi reddedin. |

Bozuk üst veri (metadata), değişmiş bir yük veya uyuşmayan bir çalışma zamanı `RuntimeOriginVerificationError` fırlatır. Bu hatalar asla kullanılamayan bir bağlama dönüşmez. Doğrulanmış önyükleme alt işlemleri, derlenmiş modülleri aynı denetlenmiş kurulumdan yüklemelidir. Çalışma ağacı geliştirmesi olağan yükleme yolunu korur.

Doğrulanmış bağlam `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` ve `observedAt` alanlarını içerir. İçe aktarılan yapıtlar; orijinal üreticinin sürümünü, bildirimini, arşivini, proje commit'ini ve SDK commit'ini korur. Tüketici, seçili sürümü ve uygulama takma adını ayrı olarak kaydeder. Yerel hazırlık ve uzak makbuz üretimi aynı köken eşlemesini kullanır. Uyumlu bir sahip bir tüketici bağlamasını doğruladığında, CLI ve Console uygulamalarını o seçili sürüm altında gruplar ve genişletilmiş kanıtlarda her orijinal üreticiyi korur. Bu nedenle tek bir tüketici sürümü içindeki farklı üreticiler çakışan dağıtımlarla karıştırılmaz. Eksik veya bozuk tüketici kanıtı asla onaylanmış bir seçime dönüşmez; eski başlatma makbuzları orijinal anlamlarını korur.
Uzak içe aktarmalar yukarıda açıklanan dağıtım kısıtlamalarına tabi olmaya devam eder.

`ownerAttestation` açıkça `null` değerindedir: başlatma yükü doğrulaması bir işlem sahibi başlatma makbuzu veya çalışan belleğin sürekli doğrulaması değildir. Daha eski bir sahip, başlatma kimliği bildirilmeden uygulamayı yürütebilir. Uygulama SDK'sı desteklenmeyen sahip yetenekleri ekleyemez.

Tek başına derlenmiş bir betik için işe başlamadan önce `verifyInstalledRuntime(new URL(import.meta.url))` çağırın. Bu, gerçek betik girişini doğrular; ortam değişkenleri, bir kaynak kopyasının Git HEAD'i ve bir paket sürümü bunun yerini tutamaz. Tarayıcı DTO'ları, dosya sistemi veya işlem API'lerini içe aktarmadan `@omnitron-dev/omnitron/runtime/identity` içinden `ArtifactIdentity`, `assertArtifactIdentity` ve `parseArtifactIdentity` öğelerini kullanabilir. Ayrıştırma altı kimlik alanını doğrular; bir yapıtı kabul etmez veya çağıranın doğru üst veri sağladığını kanıtlamaz.

Bir veri toplayıcı için harici bir akış açmadan önce bu bağlamla bir veri alma oturumunu kaydedin ve bu oturum kimliğini sonraki işleme aşamaları boyunca koruyun. Geçmiş satırları veya başka bir üreticinin mesajlarını mevcut toplayıcının çalışma zamanıyla yeniden etiketlemeyin. Eksik geçmiş kanıtları açıkça belirtin.

### Projeye özel bir sürüm paketleme {#package-a-project-specific-release}

Bir proje kendi imzalı bildirimini veya yerel yapıtlarını eklediğinde başsız (headless) `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın. Onaylanmış dosyalarla yeni bir hazırlama dizini doldurun, ardından bildiriminizi eklemeden önce karmaları oluşturun.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sembolik bağlantıları (symlinks) reddeder. Arşiv yazıcısı ayrıca bağımlılık grafikleri için dahili göreli bağlantıları destekler, girişleri sıralar, çalıştırılabilir bitleri korur ve dosya sistemi zaman damgalarını kaldırır. İki derleyici aynı anda bitirdiğinde özel oluşturma (exclusive creation) mevcut bir sürümü korur.

## Derleme ve inceleme {#build-and-inspect}

Projeyi kaydedin ve `pnpm-lock.yaml` dosyasını commit'leyin. Seçilen proje commit'i,
denetleyicinin framework'ü nasıl edineceğini belirler.

- **Paket kayıt defteri.** Çalışma alanı içe aktarıcılarından birinde
  `@omnitron-dev/omnitron` bağımlılığını bildirin. Denetleyici, projenin kayıt
  defteri yapılandırmasını çözümler, orijinal arşivleri kilit dosyasındaki SHA-512
  özetleriyle karşılaştırır, ortak kaynak commit'ini doğrular ve kurulu paket
  dosyalarını kontrol eder. Yanında ayrı bir Omnitron deposu bulundurmak gerekli
  değildir. Arşivler tam bir `gitHead` bilgisi içermelidir; bu kanıta sahip
  olmayan eski paketler framework commit'ini doğrulayamaz. Kayıt defteri kimlik
  bilgileri sürüm bildirimine değil, paket yöneticisi yapılandırmasına aittir.
- **Commit'lenmiş framework arşivleri.** Bir çalışma alanı, yerel framework
  tarball arşivlerini Git içinde sabitleyebilir. Tam kaynak commit'ini
  `--omni-commit <sha>` ile sağlayın. Sürüm derleyicisi, seçilen kaynaktan söz
  konusu commit'i bağımsız olarak derler, paket içeriklerini arşivlerle
  karşılaştırır, kilit dosyasındaki SHA-512 özetlerini kontrol eder ve kurulu
  paket dosyalarını doğrular. Herhangi bir barındırma sağlayıcısı veya dal adı
  zorunlu değildir. Tüketici proje tarafından yazılmış bir bildirim, paket
  kökenini tek başına kanıtlayamaz.
- **Bağlı yerel depo.** Framework geliştirme için çalışma alanı bağlantılarını
  tek bir Omnitron deposuna yönlendirin. Denetleyici, bağlı paketleri temiz
  klonundan derler. Bağlı paketlerle kayıt defteri kaynaklı framework paketlerini
  karıştırmak derlemenin başarısız olmasına yol açar.

### Derleme sonucunu okuma {#read-the-build-result}

Saklanan bir bildirim, paketlemenin tamamlandığı anlamına gelir; sürümün
kontrollerden geçtiği anlamına gelmez. CLI ve Console, kaydedilen aynı kapı (gate)
ve yapıt (artifact) sonuçlarını yorumlar. `release build` yalnızca kaydedilen her
kontrol geçtiğinde ve hiçbir yapıt başarısız olmadığında **0**, başarısız bir
kontrol veya yapıt olduğunda **1**, kontroller eksik veya tamamlanmamış olduğunda
ise (`--skip-gates`, zaman aşımları ve sonlandırılan kontroller dahil) **2**
çıkış koduyla sonlanır. Bir başarısızlık, tamamlanmamış kontrollere göre
önceliklidir. Sinyaller ve daha önceki derleme istisnaları kendi olağan sıfır
dışı çıkış kodlarını korur.

Console, başarısız bir derlemeyi başarısız olarak işaretler, ilgili kapı veya
yapıt nedenini gösterir ve tanılama için sürüm kimliğini, bildirimini,
günlüklerini ve tekil sonuçlarını saklar. Başarılı derleme kontrolleri dağıtım
yetkisi vermez: sürüm seçilirken hedef, kaynak, çalışma zamanı, rol ve yaşam
döngüsü kabul kontrolleri yine çalıştırılır.

### SDK kaynağı seçme {#choose-an-sdk-source}

Depo konumu ve güven ayrı konulardır. Omnitron, kaynak geçmişini incelemek için
bir barındırma sağlayıcısının API'si yerine Git kullanır. GitHub, GitLab, özel
sunucular, yansılar ve yerel depolar aynı sözleşmeyi kullanır. Resmi paketin
deposu, üstverisi tarafından sağlanan bir varsayılandır; bir platform gereksinimi
değildir.

Proje varsayılanlarını çalışma alanının `package.json` dosyasındaki mevcut sürüm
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

`repository` gerçek SDK kaynağını seçer. `ref` isteğe bağlıdır: tam bir
`refs/heads/...` değeri, ilgili commit'in o dala ait olmasını gerektirir; tam bir
`refs/tags/...` değeri ise o etiketle eşleşmesini gerektirir. Belirtilmemesi
`main` anlamına gelmez. Yapılandırma, seçilen proje commit'inden okunur. Seçim
tek bir sırayı izler: derleme geçersiz kılması, commit'lenmiş
`omnitron.framework`, ardından kilitli framework paketinin depo üstverisi. Depo
üstverisi olmayan eski paketler, derleyici paketinin bildirdiği depoyu kullanır.
Bağlı geliştirme, açıkça başka bir kaynak seçilmediği sürece bağlı yerel
deposunu kullanır. Geçersiz bir açık yapılandırma, sessizce başka bir kaynak
seçmek yerine başarısız olur.

Derleme bazında kasıtlı bir geçersiz kılma bu seçimin yerini alır:

Console veya RPC üzerinden başka bir SDK deposu seçmek ya da boş olmayan
herhangi bir ortam değişkeni geçersiz kılması sağlamak, derleme başlamadan önce
geçerli bir yönetici oturumu ve kalıcı bir denetim amacı (audit intent)
gerektirir. Git, paket yöneticileri veya yorumlayıcılar için kaynak betikleri ve
ortam ayarları, denetleyicinin işletim sistemi kullanıcısı olarak kod
çalıştırabilir. Denetim kaydı ortam değişkeni adlarını saklar, asla değerlerini
saklamaz. Boş bir ortam nesnesi geçersiz kılma sayılmaz. Operatörler,
commit'lenmiş kaynak ayarlarını ve mevcut denetleyici ortamını kullanarak kayıtlı
projeleri yine de derleyebilir. Yerel CLI, komutu çağıran işletim sistemi
kullanıcısının mevcut erişim yetkileriyle çalışır; ortam doğrulaması yine de
uygulanır.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Entegrasyonlar ve tarayıcı formları aynı isteği
`@omnitron-dev/omnitron/release-source` içindeki saf `parseFrameworkSource`
fonksiyonuyla doğrulayabilir. Bu fonksiyon `FrameworkSource` sözleşmesini
döndürür ve bilinmeyen alanları, belirsiz ref değerlerini ve kimlik bilgilerini
reddeder; kod çekmez veya derleme izni vermez.

Console derleme iletişim kutusu aynı seçenekleri **SDK source** altında sunar.
Olağan derlemeler için ek alan gerekmez. CLI ve Console, derleme ilerleyişinde
seçilen depoyu, ref değerini ve tam commit'i raporlar. Geçersiz kılmalar derleme
isteğiyle birlikte kaydedilir ve ortaya çıkan bildirim çözümlenmiş depoyu, tam
commit'i ve gerekli ref değerini korur. Console, geçerli yönetici erişimi
olmadığında veya daha eski bir denetleyici destek bildirmediğinde geçersiz
kılmaları devre dışı bırakır; söz konusu denetleyiciler önceki kaynak seçimi
davranışlarını korur. Kimlik bilgileri Git'in SSH aracısında veya kimlik bilgisi
yardımcısında kalmalıdır; parola veya HTTP belirteci içeren URL'ler istek
günlüğe kaydedilmeden önce reddedilir.

Kayıt defteri indirmeleri pnpm'in kendi yapılandırmasını, kimlik doğrulamasını
ve HTTP istemcisini kullanır. Temiz seçilmiş çalışma alanı
`pnpm-workspace.yaml` ve `.npmrc` dosyalarını sağlar; kullanıcı yapılandırması
ise yalnızca kullanıcıya özel `tokenHelper` komutları dahil kimlik bilgilerini
sağlar. Kapsam kayıt defterleri, TLS ve vekil sunucu seçenekleri, dondurulmuş
kurulumla aynı öncelik sırasını izler. İndirme doğrulaması asla paket yaşam
döngüsü veya `.pnpmfile` kancalarını çalıştırmaz. İçeriklerin paket kimliğini
kanıtlayabilmesi için önce orijinal sıkıştırılmış baytların commit'lenmiş SHA-512
değeriyle eşleşmesi gerekir.

Denetleyiciyi `GIT_DIR` veya `GIT_OBJECT_DIRECTORY` gibi Git depo/nesne
yönlendirmeleri olmayan olağan bir ortamda çalıştırın. Kaynak doğrulaması, hangi
deponun incelendiğini değiştirebilecekleri için bu geçersiz kılmaları reddeder.
Sürüm yürütücüsü çevresel ortam anahtarlarını devralır. Bir anahtarın
kaldırılmasını gerektiren dahili bir kayıt defteri isteği, bir işçi
başlatılmadan önce reddedilir; kısmi bir ortam yalıtılmış bir süreç ortamı
olarak ele alınmaz. Git kimlik bilgisi yardımcıları ve SSH yapılandırması
kullanılabilir olmaya devam eder.

### Yerel kaynaklardan derleme {#build-from-local-sources}

Kayıtlı projenin yerel Git deposu seçilen commit'ini sağlar; bu yerel girdileri
klonlamak için erişilebilir bir proje barındırma hizmeti gerekmez. Commit'i
yalnızca derleme makinesinde bulunduğunda yerel bir SDK deposunu açıkça
kullanın:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Derleyici yine de temiz klonlar oluşturur, dondurulmuş kurulumu ve bildirilen
kapıları gerçekleştirir ve arşiv içeriklerini doğrular. Hazırlanmış
bağımlılıklar veya erişilebilir bir kayıt defteri gereklidir; yerel Git seçmek
eksik paketleri kullanılabilir hale getirmez. Tamamen çevrimdışı bir derleme için
önce bu bağımlılıkları ve kapı fikstürlerini hazırlayın.

Kaynak yayınlama, derleme zamanında yapılan ayrı bir gözlemdir. Yerel bir depo,
uzaktan yayınlanmamış olsa bile geçerli bir derleme girdisi olabilir. Bir ağ
hatası veya erişilemeyen geçmiş, bir commit'in yayınlanmadığının kanıtı değil
**doğrulanmamış** durumudur. Önbelleğe alınmış uzak izleme dalları tek başına
yayınlamayı kanıtlamaz. Yığının `release.requireOnRemote` ilkesi, dağıtım için
doğrulanmış uzak yayınlamanın gerekip gerekmediğine karar verir.
Belirtilmediğinde veya `false` olduğunda yayınlama bir önkoşul değildir; ancak
bir sürüm yine de diğer tüm gereksinimleri karşılamalıdır. Açık bir `true`
değeri, içe aktarılan üreticiler dahil olmak üzere zorunlu tutulmaya devam eder.
Kaynak geçersiz kılmaları kapıları, sağlama toplamı kontrollerini veya bu ilkeyi
atlamaz. Bu durumlar hiçbir zaman bir uygulamanın nerede çalıştığını göstermez.
Çevrimdışı kullanım ayrıca seçilen kaynakların, bağımlılıkların ve bildirilen
kapıların o ortamda mevcut olmasını gerektirir.

Console'da **Releases → Built with** bölümü ve `omnitron release show` CLI
komutu, framework kaynağını ve paket sayısını tanımlar. Kaydedilen npm
sürümlerini ve bütünlük özetlerini incelemek için CLI'da `--json` kullanın. Uzak
bir yığında kayıt defteri kaynaklı bir sürüm, doğrulanmış bir yürütme sahibi
(execution owner) ve uyumlu bir Node hedefi gerektirir. Uygulama SDK'sı, üretici
tarafından tanımlanan tam paketlenmiş graf olarak kalır; sahibin SDK commit'ini
paylaşması gerekmez. Yalnızca bir arka uç yükseltmesi, uygulamaların yönetiminde
daha eski bir yürütme sahibini bırakabilir.

Sürüm kabulü, yerel kanıtları kurulumla aynı kayıtlı SSH kimlik bilgileri, ana
bilgisayar doğrulaması ve özel Netron uç noktası üzerinden edinir. Uyumluluğu
genel daemon sürümünden çıkarsamaz veya bir uygulamanın denetleyicinin SDK'sını
kullanmasını şart koşmaz. Mevcut uzak yönetilen sahip yoklaması Linux systemd
kurulumlarını destekler; yerel kurulum ise yerel ana bilgisayardaki yerleşik
sahibini ve yerel çalıştırılabilir dosyasını doğrular. Değişmiş bir sahip veya
denetleyici yetkisi kanıtı geçersiz kılar. Erişilemeyen bir sahip, eksik bir
hedef veya bağlı bir daemon, herhangi bir geçiş veya uygulama yeniden
başlatmasından önce redde yol açar. Belirtilen koşulu onarın ve sürüm kontrolünü
tekrarlayın; derleme damgasını değiştirmek uyumluluk sağlamaz.

Bir derlemeyi yeniden üretmek için `--project-commit` değerini sabitleyin. Bağlı
kaynaklar için `--omni-commit` bir revizyon seçer. Kayıt defteri paketleri için
ise arşivleri tarafından zaten sabitlenmiş olan tam commit'i kontrol eder.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>`, o yığının ağ geçidi ortamı için statik paketi dahil eder.
Dağıtım, bir derlemeyi doğrudan bağlayan daha eski ağ geçitleri dahil olmak
üzere çalışan ve durdurulmuş ağ geçitleri tarafından bağlanan derleme
dizinlerini korur. Eksik bir `current-<project>-<stack>` bağlantısı başka bir
derlemeyi işaret etmez: orijinal bağlama, saklama temizliğinden korunmaya devam
eder. Daha yeni bir derleme yayınlandığında mevcut tarayıcı sekmeleri içerik
karmalı varlıklarına erişimi sürdürür.

`--keep-source`, başarıdan sonra derleme klonlarını saklar. `--skip-gates`
kapıları çalıştırılmadı olarak kaydeder; bu kapıları gerektiren bir yığın için
uygun, doğrulanmış bir sürüm üretmez.

Çalışma alanının mevcut kontrollerini sürüm kapıları olarak çalıştırmak için
betik adlarını çalışma alanı `package.json` dosyasında bildirin. Örneğin, her
iki betik de mevcut olduğunda
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
ayarını yapın. Her biri `pnpm run` aracılığıyla kapı başına belirlenen bir süre
sınırıyla (`1..1440` tam dakika; listelenmeyen kapılar varsayılan olarak `120`
dakikadır ve her `GateOutcome` `timeoutMs` değerini kaydeder) sırayla çalışır.
Bilinmeyen kapı adları veya aralık dışı zaman aşımları hem önizlemeyi hem de
derlemeyi başarısız kılar ve derleyici her kapıdan önce Git'e sabitlenmiş kapı
ilkesini ve betik gövdelerini yeniden doğrular. Başarısız olan veya kesintiye
uğrayan bir betik, sonraki her kapıyı `not-run` olarak işaretli bırakır. Çalışma
alanı başına tek bir kapı tanımı kullanın. Hem bu listeyi (veya
`gateTimeoutMinutes`) hem de `scripts/gates.mjs` dosyasını sağlayan bir proje
doğrulamada başarısız olur.

Dağıtımdan önce kapı sonuçlarını ve yapıt listesini okuyun. Bildirim neyin
derlendiğini açıklar; daemon'ın denetim izi ise bir yığının hangi sürümü aldığını
açıklar.

## Neyin derlendiğini ve neyin çalıştığını anlama {#understand-what-is-built-and-what-is-running}

Bir proje birden fazla yığına (stack) sahiptir. Bir sürüm (release), çeşitli yığınlara dağıtılabilen depolanmış bir derlemedir; onu derlemek veya indirmek hiçbir uygulamayı başlatmaz. Bu gözlemleri birbirinden ayrı tutun:

| Kanıt | Neyi ortaya koyar |
| --- | --- |
| Sürüm manifesti | Kaynak commit'leri, derleme kapıları (build gates) ve paketlenmiş yapılar (artifacts) |
| Mevcut yığın envanteri | Gözlemlenen süreç durumu, uygulama sayıları ve düğüm (node) erişilebilirliği |
| Kaydedilen son dağıtım | İlgili yığın için en son `stack.start` denetim (audit) kaydı |
| Doğrulama (Attestation) | Probların hangi yığında, ne zaman ve neyi ölçtüğü |
| Git yayınlama anlık görüntüsü | Derleme sırasındaki kayıtlı kaynak yayınlama sonucu; yeni derlemeler bildirilen origin'i sorgular |

Console'da projeyi seçin ve **Releases**'i açın. **Deployment state**, projenin yığınlarını, yerleşimini, çalışan/yapılandırılmış uygulama sayılarını ve kaydedilen son dağıtımı listeler. Aynı görünüm sürüm ve yığın ayrıntılarında da yer alır. Yığın ve sürüm bağlantıları bu görünümleri birbirine bağlar. Yapı (artifact) listesi, seçili proje filtresi kapsamında denetleyici (controller) üzerindeki depolamayı sayar; etkin dağıtımların bir sayımı değildir. **High host load**, kontroller tamamlandığında bir derleme ana bilgisayarının beş dakikalık yük ortalamasının CPU çekirdek sayısının üzerinde olduğunu kaydeder; kapı sonuçları ayrı kalır.

Örneğin, `dev: stopped, Apps 0/6` ve `test: running, Apps 6/6`, yalnızca uzak yığının çalıştığı iki yapılandırılmış yığını tanımlar. `test` yanında görünen geçmişe dönük bir sürüm, sonraki güncellemelerden sonra bu süreçlerin hâlâ o derlemeyi kullandığını kanıtlamaz. Güncel sahipler (owners) doğrulanmış başlatma makbuzları (launch receipts) bildirir: sürüm kimliği (release ID), özgün manifest SHA-256'sı, yapı SHA-256'sı, başlatma kimliği (launch ID) ve doğrulama zamanı her süreç gözlemiyle birlikte taşınır. Console, yalnızca gözlemlenen her çalışan uygulama eksiksiz ve tutarlı başlatma kanıtına sahip olduğunda **Launch release verified** gösterir. Eksik eşler (peers), eski sahipler, çakışan manifestler ve karma sürümler açıkça belirtilmeye devam eder. Bir makbuz, başlatma sırasında kabul edilen yapıyı tanımlar; belleğe halihazırda yüklenmiş kodu sürekli olarak denetlemez. Başlatma kimliğini hiçbir zaman son denetim kaydından, bir dizin adından veya bir derleme önbelleği işaretçisinden çıkarmaya çalışmayın. Erişilemeyen bir düğüm veya başarısız bir envanter isteği durdurulmuş ya da boş değil, bilinmiyor olarak kalır. Başlatma makbuzları düğüme, süreç sahibine ve yerel dosya sistemine güvenir; ele geçirilmiş bir ana bilgisayara veya aynı işletim sistemi kullanıcısı ayrıcalıklarına sahip başka bir sürece karşı imzalanmış uzak doğrulamalar değildir.

Sahip ayrıca, makbuzunun `launchId` değerinden bağımsız olarak uygulamanın mevcut `generation` bilgisini de bildirir. Ortak okuyucu, sahip bir generation sağladığında bunların eşleşmesini gerektirir. Bu durum, tek bir ana PID'i olmayan iş parçacığı işçilerini (thread workers), süreç havuzlarını (process pools) ve yalnızca işçilerden oluşan uygulamaları kapsar; `pid: null` böyle bir uygulamanın durduğu anlamına gelmez. Bir alt sürecin değiştirilmesi mevcut makbuzu geçersiz kılar. Kurulu uygulamalar için otomatik değiştirme, yeni süreci başlatmadan (spawning) önce özgün yürütülebilir dosya ve yükleyici-ortam doğrulamasını yineler. Üyelik oturduğunda sahip, kurulu sürümü yeniden kontrol eder ve yalnızca bu kontrol boyunca gözlemlenen birebir canlı denetleyici (supervisor) alt süreçlerini ve havuz işçilerini onaylar. Değiştirilmiş bir dosya, başarısız kabul, eksik bir işçi veya eşzamanlı durdurma, nedeni açıkça **unreported** olarak tutar. Bu nedenle normal işçi yenileme (recycling) işlemi, tüm uygulamayı yeniden başlatmadan doğrulanmış bir makbuzu yeniden kazanabilir. Kısmen tamamlanmış bir yeniden boyutlandırma gerçek üyeleri onaylayabilir; hazır olma durumu (readiness) ve istenen işçi sayısı ayrı gözlemler olarak kalır.

Eski veya hatalı biçimlendirilmiş bir generation değeri, pozitif bir PID ile kurtarılamaz. generation bilgisi olmayan eski sahipler PID tabanlı okumalarını korur; ana PID'i olmayan uygulamalar ise güncel bir sahip başlatmalarını gözlemleyebilene kadar **unreported** olarak kalır. Tek başına bir arka uç (backend) güncellemesi bu eksik kanıtı üretemez. Dağıtık yığınlar için her fiziksel kopya (replica) kendi generation ve makbuzunu taşır; toplu (aggregate) bir satır hiçbir zaman erişilemeyen bir kopyanın yerini tutmaz.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Bu salt okunur komut Console ile aynı modeli kullanır. Çıkış kodu `0`, mevcut gözlemlerin raporu çözümlediği anlamına gelir; `2`, bildirilmemiş bir güncel sürüm veya erişilemeyen geçmiş/envanter dahil olmak üzere eksik kanıt anlamına gelir; `1` ise komut hatası anlamına gelir. JSON çıktısı `inventory`, `history` ve yığın başına `runningRelease` alanlarını ayırır. Daha eski `list` ve `show` JSON çıktıları uyumluluk amacıyla `deployedOn` alanını korur ve anlamını `deploymentEvidence: "audit-history"` ile belirtir.

Başlatma kanıtı eksik olduğunda veya bir kurulumun değişmiş olabileceği durumlarda, yığının Deployment state satırındaki **Inspect installed files** seçeneğini ya da CLI'da `--inspect-installed` bayrağını kullanın. Bu, görüntüleyicilerin (viewers) kullanımına açık, açıkça tetiklenen salt okunur bir işlemdir; durum yoklaması (polling) sırasında asla çalışmaz ve uygulamaları hiçbir zaman yeniden başlatmaz. Düğüm, okumasını sürecin, başlangıç zamanının ve giriş noktasının güncel sahip gözlemlerine bağlar; ardından saklanan arşivlerin ve mevcut önyüklemenin (bootstrap) özetini (hash) hesaplar. Denetleyici, arşiv SHA-256'sını **ve bayt sayısını** eşleşen her proje manifestiyle karşılaştırır.

Sonuç, saklanan bir temel sürümü kurulu değişikliklerden ayırır. Değiştirilmiş bir önyükleme (bootstrap) veya farklı bildirilen bir çerçeve derlemesi **modified** olarak işaretlenir. Yeniden kullanılan yapılar birden fazla sürümle eşleşebilir: tüm adaylar belirsiz (ambiguous) olarak görünür kalır. Dondurulmuş kurulumlarda `InstalledArtifactObservation`, yalnızca pozitif saklama ipuçları olarak en fazla iki adet `retentionPins` (özel v2 makbuzundan gelen ve `changed-during-inspection` durumunda temizlenen `{ releaseId, manifestSha256 }`) de taşıyabilir — bunlar hiçbir zaman yüklenmiş kodun kanıtı değildir ve sabitlenmemiş (unpinned) sürümleri silme izni vermez. Eşleşen bir önyükleme yalnızca kısmi bir kurulum kontrolüdür; diğer dosyalar ve yüklenmiş bellek doğrulanmış olmaz. Disk gözlemleri asla başlatma makbuzu oluşturmaz. Eksik arşivler, desteklenmeyen düğüm arka uçları, erişilemeyen derleme damgaları, katalog hataları ve denetim sırasındaki değişiklikler hatalı bir eşleşmeye dönüşmek yerine açıkça bildirilir. JSON, `runningRelease` alanını değiştirmeden ayrı bir `installed` koleksiyonu ekler; değişiklikler, belirsizlik veya eksik denetim durumları da `2` çıkış koduyla sonlanır.

Denetim sınırlandırılmıştır: düğüm başına bir tarama, en fazla 32 uygulama tanıtıcısı (handle), kurulum başına sekiz arşiv, arşiv başına 512 MiB ve düğüm başına 2 GiB arşiv girdisi. Arşiv alt süreçlerinin on saniyelik zaman sınırı ve sınırlı çıktısı vardır; düğümün disk çalışması ise 45 saniyelik bir zaman sınırına tabidir. Bir yığın, dört eşzamanlı istekle en fazla 16 düğümü denetler ve zaman bütçesi nedeniyle hariç tutulan düğümleri raporlar. Daha büyük kurulumlar veya eksik kaynaklar ayrı bir bütünlük incelemesi gerektirir. Görüntüleyiciden hiçbir dosya yolu, ortam değişkeni veya arşiv içeriği kabul edilmez.

Tarafsız **History: test** etiketi, kaydedilmiş bir dağıtım anlamına gelir. **Git: publication recorded**, manifestin olumlu bir kaynak yayınlama sonucu kaydettiği anlamına gelir. **Git: unpublished source**, açıkça yerel bir kaynak dahil olmak üzere olumsuz bir sonuç kaydettiği anlamına gelir. **Git: unverified**, derleyicinin (builder) yayınlamayı doğrulayamadığı anlamına gelir. Bu etiketler localhost üzerindeki yürütmeyi, yapı deposu (artifact-store) yükleme durumunu veya bir Git sunucusunun mevcut erişilebilirliğini değil, kaynak kanıtını açıklar.

Yeni derlemeler, bildirilen origin'in mevcut dallarını (branches) ve etiketlerini (tags) sorgular. Önbelleğe alınmış uzak referanslar (remote refs) tek başına yayınlamayı doğrulayamaz. Daha eski manifestler, derleyicileri tarafından yapılan daha zayıf uzak izleme (remote-tracking) gözlemini korur; Console'u yükseltmek bu makbuzları güçlendirmez veya yeniden yazmaz. Yeni gözlemi elde etmek için yeniden derleme yapın. Mevcut `requireOnRemote` yığın ilkesi, bir yükseltmenin sabitlenmiş sürümleri veya geri almayı (rollback) sessizce geçersiz kılmaması için kayıtlı sonucu değerlendirmeye devam eder.

İçe aktarılan yapılandırmalar çalışma zamanı ad alanlarını (runtime namespace) korur. Dağıtım durumu, bu ad alanını kanonik proje/yığın ile birleştirir ve en yeni kaydı seçer. Çakışan kayıtlar veya geçersiz zaman damgaları açık bir belirsizlik olarak kalır; fazladan proje kaydı gerekmez.

Tarayıcı uyumlu `@omnitron-dev/omnitron/release-reading` giriş noktası, diğer istemciler için `readReleaseDeploymentState`, `stackDeploymentHistory` ve `readSourcePublication` işlevlerini dışa aktarır. Herhangi bir şey sağlamadan (provisioning), başlatmadan, durdurmadan veya dağıtmadan mevcut yığın ve denetim API'lerini birleştirir.

## Bağımlılık kimliği {#dependency-identity}

Yerel SDK geliştirme için yönetilen pnpm kancasını (hook) kurmak veya yükseltmek üzere `omnitron sdk init` komutunu çalıştırın. Göreli `file:` ve `link:` geçersiz kılmaları (overrides), geliştirme profilinde geçişli (transitive) bağımlılıklar dahil olmak üzere tüketici çalışma alanından (consumer workspace) çözümlenir. Yayınlanmış paketler için `omnitron sdk registry`, commit edilmiş arşivler için ise `omnitron sdk vendored` kullanın.

Yerel paket (bundle), çalışma alanı paketlerini ve yerel `file:` arşiv geçersiz kılmalarını taşır. pnpm'den etkin geçersiz kılmaları ister, her arşivin paket adını doğrular ve sürümü ile SHA-256 değerini `BUNDLE.json` içine kaydeder. Hedef, birebir aynı baytları kurar. Eksik bir arşiv veya kaynak çalışma alanının dışındaki bir arşiv, yayınlanmış paketi sessizce seçmek yerine derlemeyi başarısız kılar. Paket tamamlanmadan önce kopya yeniden doğrulanır; paketleme sırasında bir arşivi değiştirmek derlemeyi başarısız kılar. Arşiv içerikleri, çözümleme yapılandırması ve kilit dosyaları (lockfiles) da aynı sürüm değiştirmeleri dahil olmak üzere uygulama derleme önbelleğine katılır.

Doğrudan bağımlılıklar ve isteğe bağlı (optional) bağımlılıklar, geçişli tüketicilerle aynı geçersiz kılmayı kullanır. Kayıt defteri (registry) sürüm geçersiz kılmaları da korunur. Platforma özgü ikili dosyalar (binaries) hedefte kurulur; bir macOS `node_modules` ağacı asla Linux'a kopyalanmaz. Bir bağımlılığı npm'e yayınladıktan sonra sürümünü ve kilit dosyasını güncelleyin, yerel arşiv geçersiz kılmasını kaldırın ve dağıtımdan önce temiz bir kurulumu doğrulayın.

### Kayıt defterinden bir bağımlılığı doğrulama {#promoting-a-dependency-from-npm}

Eşgüdümlü bir Xec veya Kysera sürümü için her tam sürümü yayıncının kaydettiği SHA-512 ile karşılaştırın. Kabul edilmiş bir yükleme, bir dağıtım etiketi ve indirilebilir bir tarball farklı zamanlarda görünür hale gelebilir. Kurulumla aynı dizini (index) kullanmak için yeni bir önbellekten paket adı ve tam sürümle indirme yapın. npm yüklemeyi kabul ettikten sonra bu okuma `ETARGET` döndürürse, özgün makbuzu saklayın ve kayıt defteri dizini güncellendikçe okumayı yeniden deneyin.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

İndirilen baytların SHA-512 değerini hem kayıt defteri bütünlüğü (integrity) hem de hazırlık makbuzuyla karşılaştırın (Omnitron 0.4.48, Xec `0.13.11` ve Kysera `0.10.8` sürümlerini sabitler). Tüm grup eşleştiğinde manifestleri ve kilit dosyasını birlikte güncelleyin. Herhangi bir minimum sürüm yaşı (minimum-release-age) istisnasını tam ve doğrulanmış bir paket sürümüyle sınırlı tutun. Aynı Node çalıştırılabilir dosyası, pnpm sürümü ve hedefiyle iki ayrı temiz checkout üzerinden iki derleme çalıştırın. Çalışma zamanını, uygulama arşivlerini ve statik varlıkları karşılaştırın, ardından ortaya çıkan arşivlerin hedef çalışma zamanına kabulünü test edin. Canlı sürüm kayıtları özgün özetlerine (digest) başvurmaya devam eder.

### Uzak aktarımı takip etme {#following-a-remote-transfer}

Proje çalışma alanında **Deployments** bölümünü açın veya `omnitron --json stack progress <project> [stack]` komutunu çalıştırın. Her uzak yığın başlatma işlemi, düğümleri genelindeki sağlama (provisioning) ve teslimata tek bir işlem kimliği (operation ID) atar. Bu kimliği, zaman damgasını veya seçilen sürümü kopyalamak için **Transfer details** bölümünü genişletin. Aynı ana bilgisayarı ve uygulama adını paylaşan iki yığın ayrı gözlemlere sahiptir. Her yığın, düğüm ve uygulama için en son rapor denetleyici belleğinde tutulur. Daha eski bir denetleyici çalışma alanı kimliği olmadan raporlar sağlayabilir. Console bunları açık bir kontrolün arkasında tutar. Kaydedilmiş başlatmalar için **Audit**, bir sürecin hangi yapıyı yüklediğine dair kanıtlar için ise **Releases** bölümünü kullanın.

## Bağlı kaynak kopyalarını doğrulayın {#validate-linked-source-checkouts}

Geliştirme uygulamaları kardeş bir Omnitron kopyasını paylaşabilir. Sürüm
oluşturucu, sabitlenmiş commit'lerin temiz klonlarıyla bu göreli yerleşimi
yeniden üretir. Uygulama araçları yalnızca Node için olan
`@omnitron-dev/omnitron/source-layout` giriş noktası üzerinden aynı doğrulamayı
kullanabilir:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planlayıcı; birden fazla harici kaynak kökünü, çalışma alanı dışı hedefleri ve
yalıtılmış derleme dizininin dışına çıkan yerleşimleri reddeder. Araçlar ayrıca
kurulu bağlantıların ve paket manifestolarının mevcut olduğunu da kontrol
etmelidir. Yayınlanmış bağımlılıklar için kardeş kopya yerleşimi gerekmez. Bu
doğrulamayı izin verilen bir bağlantı sayısıyla değiştirmeyin: yeni bir çerçeve
modülü eklemek bir yerleşimin yeniden üretilebilir olup olmadığını değiştirmez.

İlk kapsamlı kayıt defteri geçişi sırasında yamalı bir önceki kilit dosyasını
doğrularken `@omnitron-dev/omnitron/source-layout` ayrıca
`previousPrismLayout(lockfile, selector, digest)` fonksiyonunu da dışa aktarır
(kilit dosyasının `patchedDependencies` alanıyla ve her Prism anlık
görüntüsünün `patch_hash` değeriyle eşleşen tam bir `'@omnitron-dev/prism@<semver>'`
seçicisi ve 64 onaltılık karakterli SHA-256 özeti gerektirir).
`readReleaseGraph` ve `readFrameworkLayout`, aday sürümlerdeki tüm yerel
`@omnitron-dev/*` yamalarını reddetmeye devam eder.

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

## Dağıtılan sistemi doğrulayın {#verify-the-deployed-system}

Bir doğrulama kaydı (attestation), probların adlandırılmış bir yığın (stack)
üzerindeki bir sürüm hakkında neleri ölçtüğünü kaydeder. Derleme başarısı tek
başına dağıtılan uygulamanın çalıştığını kanıtlamaz.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node`, sürümün kendi problarını yığının düğümüne hazırlar ve bunları
dağıtım kiralaması (deployment lease) altında çalıştırır. Prob uygulamasını
proje sağlar. Daemon, sonuçları ve prob kaynaklarının kökenini kaydeder.

Bunun yerine önceden toplanmış bir sonucu göndermek için:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Tek bir giriş modu kullanın: `--on-node` veya `--from`. Daemon, doğrulama
kaydının güncelliğini dağıtım geçmişine göre kontrol eder. Kaydedilmiş bir prob
hatası hata olarak kalır; sonucu saklamak onu başarılı bir kapıya (gate)
dönüştürmez.

## Sürümü makineler arasında taşıyın {#move-a-release-between-machines}

Daemon yapılandırmasında `releaseStore` ayarını yapılandırın ve kimlik
bilgisini kasada (vault) saklayın. Aktarım komutları yapıt deposunu kullanır:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Çekme işlemi, alınan sürümü yerel olarak kullanılabilir hale getirmeden önce
kontrol eder. `--root <dir>` yerel sürüm kök dizinini değiştirir.
`push --repair`, bir deponun hasarlı olduğu tespit edildiğinde nesneleri yeniden
yazar; bu açık bir onarım işlemidir.

### Derleme düğümünde özel S3 {#private-s3-on-a-build-node}

Tek bir S3 kovası farklı makinelerdeki derleyicilere hizmet verebilir. Derleyiciler doğrudan erişebiliyorsa HTTPS uç noktasını kullanın. Geri döngüye (loopback) bağlı bir MinIO hizmeti için depolama ana bilgisayarındaki derleyiciyi yerel uç noktasıyla yapılandırın. Diğer derleyicilerde, daemon yapılandırmasına aynı kovaya giden bir SSH rotası ekleyin. Omnitron, her aktarım için özel bir yönlendirme soketi açmak üzere Xec kullanır. CLI, derleme işleri ve Console aynı yapılandırmayı kullanır.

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

SSH hizmet hesabının yalnızca bildirilen sayısal geri döngü adresine ve bağlantı noktasına yerel yönlendirme yapması yeterlidir. Anahtarını yalnızca bu hedefle sınırlandırın. Kabuk oturumlarını, aracı (agent) yönlendirmeyi, PTY'leri ve uzak yönlendirmeyi devre dışı bırakın. Şifrelenmiş bir özel anahtar, `ssh.passphrase` içinde bir kasa girdisini belirtebilir. Rotayı etkinleştirmeden önce, düğüm kaydı veya başka bir güvenilir kanal üzerinden SSH sunucusunun parmak izini doğrulayın. S3 anahtarı erişimi bağımsız olarak denetler. Bir yazıcıyı kendi projesinin nesneleriyle sınırlandırın ve okuyuculara yalnızca doğrulanmış sürümleri getirmek için gereken erişimi verin.

Yapılandırılan hedefi görmek için `omnitron release preflight` komutunu çalıştırın veya **Releases → Build a release** bölümünü açın. Bu inceleme yapılandırmayı okur. Gerçek teslimatı; denetlenmiş bir sürümü yayınlayıp başka bir ana bilgisayarda çekerek ve dizin SHA-256 özetini karşılaştırarak doğrulayın. Kapalı bir SSH rotası aktarımı iptal eder. İşlemin tekrarlanması S3 dizinini kontrol eder. Rota yapılandırılmadığı sürece farklı makinelerdeki geri döngü uç noktaları ayrı hizmetlere karşılık gelir. İsteğe bağlı SSH yapılandırmasını devreye almadan veya paylaşılan bir kovaya format 2 dizinleri yazmadan önce katılan tüm istemcileri yükseltin.

Paylaşılan bir depo için, her projenin öneki için bağımsız yazıcı kimlik bilgileri ve tüketicilerine salt okunur kimlik bilgileri verin. Yazıcılara kendi proje nesneleri üzerinde koşullu PUT ve GET izinleri tanıyın. Yönetici kimliğini depolama ana bilgisayarında tutun. Bir çalışma profili atamadan önce erişimi sentetik bir sürümle doğrulayın. Bir okuyucu yazamamalı, bir derleyici başka bir projenin önekine yazamamalı ve bilinen bir dizine yapılan anonim GET isteği başarısız olmalıdır. Katılan her ana bilgisayarda çekme işleminden sonra ve kesintiye uğramış bir aktarımdan sonra gerçek dizin özetini ve arşiv baytlarını karşılaştırın.

Yalnızca yönlendirme yapan bir OpenSSH hesabı `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` ve `MaxSessions 0` ayarlarını kullanabilir. Bu hesap için Unix soketi ve ters yönlendirmeyi, aracı yönlendirmeyi, X11'i ve PTY tahsisini devre dışı bırakın. Düğüm başına ayrı bir anahtar verin ve yetkilendirilmiş açık anahtarları hesap tarafından okunabilir yapın. Etkin `sshd -T -C` ilkesini doğrulayın ve izin verilen ile reddedilen birer hedefi test edin. SSH kimlik bilgilerini ve S3 kimlik bilgilerini ilgili düğüm kasalarında saklayın.

S3 sunucusunun koşullu yazmalarla uyumluluğunun yanı sıra güvenlik desteğini de kontrol edin. Eylül 2025 tarihli arşivlenmiş MinIO Community imajı, satıcı uyarısında belgelenen koşullar altında sahte imzasız altbilgi (unsigned-trailer) yazmalarını kabul etmektedir. Yalıtılmış bir kova ve özel ağ, istek imzasını doğrulamaz. [MinIO güvenlik uyarısı](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Kurtarılabilir yapıtları saklayın {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

`--yes` olmadan budama, neleri kaldıracağını raporlar. RPC (`OmnitronRelease.prune`)
üzerinden ve Console'da **Releases → Prune** altında silme işlemi, önizleme
tarafından döndürülen 64 karakterlik onaltılık `review` özetini gerektirir
(eski `apply: true` reddedilir) ve proje bazlı kapsamlandırmayı destekler.
Uygulanan budama, en son dağıtım kayıtları ve etkin yığın seçimleri
(`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease` ve worker ya da tüketici
kanıtları) tarafından adlandırılan sürümleri korur. Bu geçmişe erişilemiyorsa
veya kayıtlı bir sürümün kimliği yoksa, normal uygulanan budama işlemi reddeder.
Bu koruma mevcut süreç kimliğini doğrulamaz; silmeden önce kurtarma yapıtlarını
açıkça saklayın ve bant dışı dağıtımları inceleyin.

Bir yapıtı saklamak kurtarmanın yalnızca bir parçasıdır. Önceki bir uygulama
mevcut şemayla hâlâ uyumlu olmalıdır. Bkz.
[Üretime hazırlık](../deployment/production-readiness.md).

### Onay sonrası arşiv emekliye ayırma {#post-confirmation-archive-retirement}

Denetleyicinin varsayılan daemon-özel sürüm deposunda (`OMNITRON_RELEASES_DIR`
ayarlandığında, derlemeler çalışırken veya kuyruktayken, denetim günlüğü
kullanılamadığında ya da herhangi bir yığında tamamlanmamış işlemler, eksik
yerleşim kanıtları veya onaylanmamış uygulama sürümleri bulunduğunda atlanır),
yeni bir onaylanmış dağıtım veya devir işlemi, referans verilmeyen eski
uygulama arşivlerini otomatik olarak emekliye ayırır:

- **Korunan kümeler:** fiziksel proje (`project` + `omni` kimliği) başına
  en yeni 5 tam derlemeyi, etkin yığın seçimlerini, başlatma onaylarını,
  etkin dağıtım hedeflerini ve geri alma sürümlerini, worker/tüketici
  sürümlerini, içe aktarılan üretici zincirlerini, `src/` içeren kopyaları ve
  etkin `files:job:*` aktarımlarını korur.
- **Tüketilen izin serbest bırakma:** tüketilen bir Files yayınlama iznini
  yalnızca kesintisiz onaylanmış dağıtım zincirinde en az iki onaylı değişim
  geriye gidip (`depth >= 2`, geri alma korunarak) tamamlanmış tek aktarım
  işini fiziksel sürüm dizini inode'una karşı doğruladıktan sonra serbest
  bırakır.
- **Atomik ayırma:** SQLite yazıcı kilidi altında sahipliği yeniden kontrol
  eder, `<release>/artifacts` dizinini atomik olarak
  `<release>/.retired-artifacts` olarak yeniden adlandırır ve yalnızca
  doğrulanmış `.tar.gz` arşivlerinin bağlantısını kaldırır. Sürüm dizini,
  `statics/` ağ geçidi yolları, `manifest.json` ve hazırlık günlükleri
  bozulmadan kalır, kurulu worker dizin ağaçlarına dokunulmaz, emekliye
  ayrılan sürümler dağıtılabilir listelerden düşer (`loadRelease`, `'The
  release archives have been retired'` ile reddeder) ve sonuç
  `release.retention.archived` veya `release.retention.deferred` olarak
  denetim günlüğüne kaydedilir.

## Proje araçları entegrasyonu {#project-tool-integration}

Uygulamaya özgü problar ve hesap araçları uygulama deposuna aittir. Omnitron
düğüm aktarımını, dağıtım koordinasyonunu ve konteyner adreslerini sağlar.

Konteyner ortamı `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` ve
`<PROJECT>_GATEWAY_CONTAINER` değişkenlerini kullanır. Ad alanı, kayıtlı
proje adının büyük harfe çevrilip noktalama işaretlerinin alt çizgiyle
değiştirilmesinden oluşur. Değerler, yığının gerçek konteyner önekini
kullanır. Bu nedenle `sample` adlı bir proje, konteynerleri özel bir önek
kullansa bile `SAMPLE_PG_CONTAINER` alır.

Bu sözleşme, özel bir uygulamanın kimliğini çerçevenin bir parçası haline
getirmeden bir entegrasyon test ortamı olarak kalmasını sağlar.

Operatör tarafındaki TypeScript araçları `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` ve
`StackInfrastructureManager` öğelerini `@omnitron-dev/omnitron/operations`
içinden içe aktarabilir. Bu bir sunucu/CLI giriş noktasıdır: bunu tarayıcı
paketlerinden uzak tutun ve aktarım kimlik bilgilerini daemon'un kasasında
saklamasına izin verin. Standart CLI ve Console boru hatları (pipelines),
dağıtımları çalıştırmak ve izlemek için arayüz olmaya devam eder.

### Dağıtım alındısını doğrulayın {#deployment-target}

Bir Pipeline, derlemeyi hazırladıktan sonra başarıyla tamamlanabilir. Amaçlanan
uygulamayı da etkinleştirip etkinleştirmediğini anlamak için kaydedilen hedefi
ve yürütme alındısını ayrı ayrı kontrol edin.
`@omnitron-dev/omnitron/deployment-target` içindeki yardımcılar üç soruyu
yanıtlar.

| Soru | Kontrol |
| --- | --- |
| Bu amaçlanan rota mı? | `registeredDeploymentTarget`, yeniden deneme veya bağımlılık olmadan tek bir koşulsuz Xec adımından `OMNITRON_DEPLOYMENT_TARGET` değerini okur. Hedef; proje, yığın, düğüm kimliği, operatör commit'i, revizyon ve yapıt özetini bağlar. Düğüm adımla eşleşmelidir. |
| Bu gözden geçirilmiş istek miydi? | `matchesDeploymentRequest`, çalıştırma ve Pipeline kimliklerini, beklenen tanım revizyonunu, hedefi ve isteğe bağlı inceleme özetini karşılaştırır. Parametreli bir çalıştırma uygun sayılmaz. |
| Etkinleştirme bildirdi mi? | `deploymentConfirmed`, çalıştırma ve tek Xec adımı için başarı, sıfır çıkış kodu ve yalnızca `status: "confirmed"` ile eşleşen `deployment` içeren son bir JSON satırı gerektirir. |

Kapsamlı keşfin ilk iki sonucu üzerinde `checkedDeploymentCatalog` kullanın.
Kapsamı yok sayan eski denetleyicilerden gelen ilgisiz satırları reddeder.
Kaydedilmiş bir rota yetki vermez. Mevcut süreç durumu için
[çalışan sürüm](#understand-what-is-built-and-what-is-running) bölümünü izleyin.

## Komut referansı {#command-reference}

| Komut | Amaç |
| --- | --- |
| `omnitron release build <project>` | Sabitlenmiş proje ve çalışma zamanı commit'lerini derler |
| `omnitron release list` | Denetleyici yapıtlarını ve kayıtlı dağıtım geçmişini listeler |
| `omnitron release status <project>` | Yığın yerleşimini, süreç durumunu ve ayrı dağıtım geçmişini gözlemler |
| `omnitron release show <id>` | Commit'leri, kapıları ve yapıtları inceler |
| `omnitron release attest <id>` | Bir yığın için prob sonuçlarını kaydeder |
| `omnitron release push <id>` | Yapılandırılmış yapıt deposuna yükler |
| `omnitron release pull <id>` | Depolanan bir sürümü getirir ve doğrular |
| `omnitron release prune` | Saklamayı önizler veya uygular |

Tam seçenek kümesi için bir komutta `--help` kullanın.

## Çalışan sürüme zarar vermeden hazırlama {#prepare-without-damaging-the-running-release}

Uzak uygulama kurulumu, paket sürümü ve yapıt özetiyle tanımlanan ayrı bir dizin kullanır. Bir paket sürümünü yeniden kurmak, o anda çalışmakta olan dizini temizlemez. Zaten hazırlanmış bir uzak yayını yeniden açmak, kayıtlı uygulama yollarını (hem birincil `directory`/`treeSha256` hem de yönetilen devir `requestDirectory`/`requestTreeSha256` ile `installationDigest`) yeniden kullanır ve herhangi bir uygulamayı çıkarmadan ya da ona dokunmadan **önce** tüm dizini, hesabı ve çift eşlemesini (pair map) doğrular; fazladan UUID çakışma dizinleri ayırmak yerine değişmiş herhangi bir çifti veya dizin uyuşmazlığını reddeder. Başarısız bir aktarım, arşiv doğrulaması veya hedef kontrolü mevcut uygulama dosyalarını yerinde bırakır. Denetlenmiş sürümler varışta asla paket kurmaz. Açıkça belirtilen eski geliştirme paketi yolunun ayrı kurulum ve motor kontrolleri vardır; reddedilmiş bir denetlenmiş sürüm için yedek (fallback) değildir.

Kurulum makbuzu; değiştirilmemiş uygulama SDK'sını ve yükünü, üretici ve tüketici kimliklerini, tam yürütme hedefini ve fiziksel sahip bağlamasını kaydeder. SDK baytları eşleşse bile başka bir sahibin makbuzunun yeniden kullanılması reddedilir. Hazırlık aşaması bir uygulama modülünü değerlendirmez. Kurulu bir girdi, önyükleme içebakışı (introspection) veya betik yürütme öncesinde makbuz kontrolünden geçmelidir; eksik veya değiştirilmiş bir makbuz onu sessizce bir geliştirme uygulamasına dönüştüremez.

Her düğüm için, yeni önyükleme tanımları yayınlanmadan önce seçilen tüm yapıtların başarıyla kurulması ve veritabanı taşıma (migration) işlemlerini tamamlaması gerekir. Hazırlıklardan biri başarısız olursa o düğümdeki hiçbir aday etkinleştirilmez. Daha önce başarıyla tamamlanan taşıma işlemleri hâlihazırda işlenmiş (commit edilmiş) olabilir: bu, uygulama veritabanları genelinde tek bir işlem (transaction) değildir. Geriye dönük uyumlu şema değişiklikleri ve doğrulanmış veritabanı yedekleri kullanın.

Yayınlama işlemi, seçilen dağıtımın dışındaki uygulamaların tanımlarını korur, açık konak yükseltme (host-upgrade) sözleşmesinin sürüm yollarını kancalarını (hooks) koruyarak günceller ve özel önyükleme dosyalarını atomik dosya değişimiyle yazar. Düğüm içi özel bir kayıt anlık görüntüsü, bir yayınlama/kayıt hatası sonrasında önceki yapılandırmanın geri yüklenmesini destekler. Çok dosyalı bir yayınlama kesintiye uğrayabilir; konak yükseltme ön kontrolü tutarsız yapılandırmayı reddeder. Yapılandırmanın geri yüklenmesi tek başına çalışan süreçlerin geri alındığını kanıtlamaz; uygulama sağlığını ve dağıtım sonucunu inceleyin.

### Çalışan çalışma kopyasının ilerisinde derleme {#published-source}

Temiz bir kayıtlı çalışma kopyasının (checkout) A revizyonunda kalması gerekirken yayınlanan dalının B revizyonuna hazır olduğunu varsayalım. Tek bir `xec update stack-auto` işlemi için, ayrı bir özel ilkede `builder` altına bir `publishedSource` nesnesi ekleyin. Bu nesne tam olarak üç alan alır.

| Alan | Gerekli kanıt |
| --- | --- |
| `localCommit` | A'nın tam SHA değeri. Çekilmiş dal, yerel dal referansı ve HEAD birbiriyle uyuşmalıdır. |
| `commit` | A'dan türemiş farklı bir commit olan B'nin tam SHA değeri. Hem yerel uzak izleme referansı hem de uzak depo tarafından duyurulan dal B'yi göstermelidir. |
| `remoteSha256` | Onaylı getirme (fetch) URL'sinin sonda yeni satır olmadan küçük harfli SHA-256 özeti. Uzak deponun bir getirme URL'si ve onunla aynı bir gönderme (push) URL'si olmalıdır. |

Düzenleyici (issuer), kayıtlı çalışma kopyasını ve bağımlılıklarını olduğu gibi bırakarak doğrulanmış izleme referansından temiz bir anlık görüntü derler. Dağıtım öncesinde revizyonlardan birinde veya uzak depoda yapılan bir değişiklik güncellemeyi engeller. İnceleme, hazırlık, etkinleştirme ve kayıp bir yanıt sonrası mutabakat için aynı ilkeyi koruyun. Daha sonraki bir dal değişikliği, gönderilmiş bir işlemin çalışıp çalışmadığını size söyleyemez. Başka bir karar vermeden önce makbuzunu inceleyin.

Bu mod `--watch` seçeneğini dışlar. Yerel dalı izlemek için `publishedSource` alanını çıkarın. Bir arka uç devri için [tarihsel bağlama makbuzlarını](./backend-handoff.md#historical-mounts) ayrıca doğrulayın.

### Seçici testler, düzenleyici derlemeleri ve çevrimdışı paketler {#selective-tests-and-issuer-builds}

- **Seçici test önizlemesi ve yürütülmesi:** Bir derlemeyi başlatmadan önce sabitlenmiş bir revizyonda hangi test kapılarını çalıştıracağını önizleyin:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (döndürülen `--test-scope <digest>` parametresini iletmek derlemeyi tam olarak o seçime bağlar; `--test-base` geçmişi olmayan sığ klonların etkilenen kümeyi kanıtlayamayacağını unutmayın). Seçici kapılar uygulayan projeler `scripts/gates.mjs --only=...` arayüzünü sunar. Üretici yapıtlarını içe aktaran yığınlar, `StackReleaseRequirements` içinde `release.requiredProducerGates` kuralını da zorunlu kılabilir.
- **Düzenleyici derlemeleri ve çevrimdışı kayıt defteri paketleri:** Sürüm derleme işini `omnitron release build ... --issuer <node-id> --run-id <uuid>` komutuyla kayıtlı bir düzenleyici düğüme devredin (veya derleme planını `omnitron release plan-build ... --capture-for --workflow --issuer ...` ile inceleyin). Canlı kayıt defteri erişimi olmayan Linux x64 düzenleyici derlemeleri için `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` aracılığıyla doğrulanmış bir çevrimdışı yansı sağlayın.
- **Çevrimdışı web alt ağacı ve yerel `sourceStamp` doğrulaması:**
  `inspectReleaseArtifact`, hem statik web derlemeleri için `subtree: { directory, manifestSha256, artifactSha256 }` yapısını hem de yerel yapıtlar için `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) bilgisini doğrular.
- **Gömülü (vendored) SDK benimseme ve geri alma hazırlığı:** Temiz bir Omnitron revizyonunu `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` ile gömülü hale getirin ve `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` üzerinden benimseyin. Bir tüketici yığınını yeni bir kayıt defteri SDK sürümüne geçirmeden önce, geri alma anlık görüntüsünü `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>` ile hazırlayın, ardından oluşan hazırlık belirtecini `omnitron sdk registry --prepared <token> [--start-stopped] --check` ile inceleyin (`--prepare` ve `--check` birbirini dışlar ve `--previous` seçeneği `--registry-artifacts` gerektirir).

### Değişmez statik varlık havuzları {#immutable-static-asset-pools}

Kullanıcılar ön uç dağıtımları boyunca açık sekmeleri tuttuğunda `ChunkLoadError` hatasını önlemek için, önceki karmalanmış (hashed) varlıkları konağın `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` konumundaki değişmez varlık havuzunda saklayın:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Her istek `(project, stack, app)` sahibini ve tam dizin SHA-256 bildirimini beyan eder. Yayınlama işlemi farklı baytlara sahip URL çakışmalarını reddeder, çökme kurtarma için kalıcı bir bekleyen bildirim kaydeder ve mevcut olmayan varlıklar için (asla bir SPA HTML geri dönüşü olmadan) `Cache-Control: no-store` başlığıyla gerçek `404` yanıtları sunar. Sunucu tarafı dağıtım betikleri `@omnitron-dev/omnitron/operations` modülünden `RemoteDeployer.carryPreviousBuildForward` (sahip kapsamlı), `immutableAssetsRoot(owner)`, `publishLocalAssets` ve `verifyLocalAssets` (`LocalAssetProof`) işlevlerini kullanabilir.

### Eski site trafik sunarken ağ geçidini hazırlama {#prepare-gateway}

Doğrudan ağ geçidi için hazırlamayı **ilk** Files teslimatı sırasında isteyin. İncelenmiş bir uygulama ilkesine sahip derlenmiş bir denetleyici çalışma kopyasından geçiş yapmadan önce sonucu incelemek için hazırlık aşamasında durun.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Hazırlık aşaması, özgün site yayında kalırken aday ağacı doğrular. Mevcut bir hazırlık özgün girdilerini korur. Etkinleştirme sırasında `preserve` geçişi çalışan altyapıyı ve incelenen kaynak ile hedef ağaçlarını kontrol eder. Geri dönüş de seçilen nesli kontrol eder.

Sürüm mevcut bir OpenResty modülünü değiştiriyorsa her iki eş de `--stage-gateway-lua` seçeneğini desteklemelidir. İlk hazırlıkta bunu `--stage-direct-gateway` ile birlikte ekleyin. Bağlı ağaçta yalnızca `0644` moduna sahip tek bir normal `lua/<name>.lua` dosyası değişebilir. Dizin aynı ağ geçidi kapsayıcısında salt okunur olarak bağlı kalmalıdır.

Korunan durdurma (retained stop) sırasında alıcı, bağlı baytları doğrular, yapılandırmayı test eder ve doğrulamadan sonra tek bir yeniden yüklemeye izin verir. Aynı ana süreç (master) altında kararlı yedek çalışan (worker) süreçler gözlemlemelidir. Ağ geçidi bakım çitlemesi, dağıtım ve bildirim anahtarlarında Redis Lua compare-and-set kullanır; hem konak yükseltmeleri hem de uygulama dağıtımları tek bir ağ geçidi nesli ve yoklama belirteci altında `/` ve `/api/main/health` uç noktalarını doğrular (JSON `status: "online"` gerektirir ve SPA HTML geri dönüşünü reddeder). Uygulama dağıtım sevkiyatı `OmnitronProject.dispatchReviewedRelease` kullanır (kesintiye uğrayan bir sevkiyatın bir kez güvenli biçimde devam edebilmesi için tek kullanımlık denetleyici deneme sayaçlarını bağlar, en az 5 saniye arayla 3 taze sağlıklı gözlem gerektirir ve `builder.sdk` ile çalışan havuzu tanıtıcılarını doğrular); katılımsız Linux dağıtımları ayrıca `pnpm exec xec update deploy <policy>` üzerinden yürütülebilir. Bir yanıt eksikse veya çalışanlar sapma gösterirse, her iki derlemeyi, durdurma kaydını ve alıcı günlüğünü koruyun. Başka bir işlem yapmadan önce işlemin mutabakatını yapın. Yeniden yüklemeyi tekrarlamayın.

Doğrudan ağ geçidi yüklemesi yayınlama öncesinde reddedilirse, alıcı CLI `GATEWAY_UPLOAD_REFUSED` ile çıkar ve canlı seçiciyi veya çalışan uygulamaları değiştirmeden alıcı günlüğünü korur. Hem denetleyici hem de alıcı CLI, yalnızca statik dosyaları kapsayan tek bir yeniden denemeyi inceleyebilir:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

İnceleme ve yeniden deneme sırasında `--stage-direct-gateway` ve `--stage-gateway-lua` seçeneklerini kullanmayın; Xec özgün hazırlama girdilerini hazırlık günlüğünden kurtarır. İnceleme; özgün isteği, alıcıdaki her iki kurulu uygulama ağacını, canlı seçiciyi ve ret kanıtını doğrular (protokol 1, arşiv boyutu ve SHA-256 ile eşleşen dokunulmamış tek reddedilmiş yüklemeyi kontrol eder; protokol 2 tiplendirilmiş ret mührünü doğrular). Yeniden deneme; uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik ağacı hazırlar.

Kapsayıcıları korunmuş yerel bir çalışma ağacı yığını için, yerel bir `lua/*.lua` değişikliğini Git commit'leri ve canlı bağlı dosyalarla karşılaştırarak incelemek ve onaylamak üzere [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) bölümüne bakın. Etkin altyapı izleyicisi olmayan devre dışı bırakılmış bir yerel yığında soğuk önyükleme sonrasında, önce korunan kapsayıcıları `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` ile inceleyin (bu komut `coldGateway: true` işaretler ve `retainedGatewaySha256` kaydetmek için açık bir `--review <digest>` gerektirir), ardından `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` komutunu çalıştırın. Soğuk ağ geçidini onaylamak uygulamaları durdurulmuş halde tutar (`savedStart: null`, `launch: "separate-review-required"`) ve başlatma, SDK güncellemesi, yedekleme ya da veritabanı taşıma yetkisi vermez.

`omnitron fleet publish-assets` değişmez genel varlıkları ayrı olarak saklar. Bir düğüm kimliği veya `--local` seçin ve sahip ile sabitlenmiş kaynak envanterlerini içeren `--request` parametresini sağlayın. Makbuz, eklenen ve yeniden kullanılan dosyaları bildirir. Bu, bir geçiş boyunca eski karmalanmış parçaların tarayıcılar için erişilebilir kalmasını sağlayabilir.

Dağıtım protokolü, yayınlama öncesinde özel `0600` arşiv tanımlayıcıları (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB sınırı) ve tanımlayıcı-kimlik kontrolleriyle kayıtlı hizmet hesabı olarak çalıştırılan gizli alıcı komutlarını kullanır: `omnitron fleet verify-published` her iki kurulu uygulama ağacını ve sahip kanıtını doğrular, `omnitron fleet probe-static` hizmet hesabını ve özel kilit dizinini kontrol eder, `omnitron fleet receive-static` arşivi stdin üzerinden aktarır ve doğrular, `omnitron fleet review-static` ret kanıtını salt okunur olarak inceler, `omnitron fleet select-static` doğrudan seçiciyi kontrol eder veya değiştirir ve `omnitron fleet gateway-operation` onaylanmış bir yayını işler. Bu çalışanları el ile çağırmak yerine incelenmiş dağıtım iş akışını çalıştırın. [Konak yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md) bakın.

Uyumlu bir aynı-SDK dönüş sürümü hazırlamayı (`xec recovery-handlers`), tarihsel kayıt defteri taşıma programlarını doğrulamayı (`reviewRegistryCliRelease`) ve kayıtlı bir PostgreSQL veri sahibini koordine etmeyi (`xec migrate-release`) gerektiren eklemeli (additive) PostgreSQL taşımaları için [İncelenmiş eklemeli PostgreSQL taşımaları](./migrations.md#reviewed-additive-postgres-migrations) bölümüne bakın.

### Bir sonraki daemon başlatmasını doğrulayın {#verify-daemon-startup}

Kontrollü bir daemon yükseltmesinden önce Omnitron, hizmet veren envanteri yeni bir daemon'ın diskten yükleyeceği yapılandırmayla karşılaştırır. Eksik uygulamalar veya güncel olmayan sürüm yolları, daemon durdurulmadan önce ön kontrolün başarısız olmasına neden olur. Çatallanmış bir daemon'ın gerçek Node çalıştırılabilir dosyası yakalanır ve ana makinenin genel Node bağlantısı değiştirilmeden kontrollü yeniden başlatma için yeniden kullanılır. Systemd yükseltmeleri, yakalanan birimin çalışma zamanı bağlamasını korur. Geri yükleme sonrasında uygulamaya özgü sağlık kontrollerinin başarıyla geçmesi gerekir.

Çalışma zamanı bulunmayan yeni düğümler varsayılan olarak Node 22.23.4 kullanır. Mevcut çalışma zamanları bir dağıtım tarafından genel düzeyde değiştirilmez. Başka yazılımların da çalıştığı bir ana makineyi yükseltirken uygulama motoru uyumluluğunu kontrol edin ve kapsamı açıkça belirlenmiş bir çalışma zamanı veya supervisor yapılandırması kullanın.
