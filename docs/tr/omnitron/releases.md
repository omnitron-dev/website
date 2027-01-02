---
id: "tr/omnitron/releases"
slug: "/tr/docs/omnitron/releases"
title: "Sürümler ve doğrulama"
description: "Sabitlenmiş proje ve çalışma zamanı commit'lerinden derleyin, artifaktları doğrulayın, bir yığın üzerinde tasdik edin ve bir kurtarma yolu saklayın."
locale: "tr"
canonicalId: "omnitron/releases"
canonicalSha256: "4c7f32cea79de756"
---

# Sürümler ve doğrulama {#releases-and-verification}

`omnitron release`, bir artifaktı derlemeyi onu dağıtmaktan ayırır. Bir sürüm, uygulamalarını derlemek için kullanılan **proje commit'ini** ve **Omnitron commit'ini** kaydeder. Derleme temiz klonlarda çalışır; geçitlerini, artifaktlarını ve manifest'ini saklar.

## Yerel SDK geliştirme ve kayıt defteri dağıtımları {#local-sdk-development-and-registry-deployments}

Çalışma alanınız için [kayıt defterini yapılandırın](../getting-started/package-registry.md#project). Derleme çalıştırıcısına ayrı bir okuyucu (reader) verin. Bir sürüm oluşturmadan önce sabitlenmiş sürümlerin erişilebilir olduğunu doğrulayın.

pnpm kataloğunuzda tam platform sürümlerini ve bunun sonucunda oluşan kayıt defteri kilit dosyasını (lockfile) commit'leyin. Yerel bir framework checkout'u ile `omnitron sdk init`, tüketici deposu için küçük bir pnpm kancası (hook) hazırlar. Bu kancayı ve güncellenmiş kilit dosyasını commit'leyin. Kurulu bağımlılıklarını değiştirmeden önce çalışma ağacındaki uygulamaları durdurun. Tüketici çalışma alanından:

```sh
omnitron sdk dev /work/framework --stack dev
```

Bu komut seçili paketleri derler ve çalışma alanı içe aktarıcıları (importers) genelinde fiziksel çözümlemelerini doğrular. `.omnitron/dev-sdk` altındaki özel bir profil, normal kurulumlara, test komutlarına ve IDE'lere yerel geçersiz kılmaları (overrides) ve pnpm kilidini sağlar. Platformu düzenlerken komutu çalışır durumda tutun. Kaynak değişikliklerini izler, başarılı derlemeleri bekler ve ardından belirtilen yerel yığında izleme politikası etkin olan etkilenmiş çevrimiçi uygulamaları yeniler. Bir Vite ön yüzü, seçili paketlerin derlenmiş modüllerini normal HMR yolu üzerinden sunabilir. Uygulama yeniden yüklemesini kendiniz yönetmek için `--stack` seçeneğini atlayın. Profili ayrı olarak kurmak için `--no-watch` kullanın. `omnitron sdk dev --stack dev` ile devam edin. Kaydedilen seçim kalıcıdır, ancak izleyici (watcher) bir ön plan sürecidir: bu komut sonlandığında durur.

Seçimi değiştirmek, önce mevcut bağımlılık kurulumunu ve derleme çıktılarını `OMNITRON_DEV_CACHE` içinde saklar. Bu kurtarma kopyası, uygulama veritabanı yedeklerinden ayrıdır: `sdk recover` komutunun yeniden derleme veya başka bir bağımlılık çözümlemesi yapmadan birebir önceki SDK baytlarını geri yüklemesini sağlar. Önbelleği, bildirilen saklanan baytlar için yeterli alana sahip bir geliştirme birimine yerleştirin. Seçim zaten etkinken yapılan açık bir tek seferlik yeniden derleme veya incelenmiş başlatma da bir kurtarma kopyası saklar. Bir Turbo önbellek isabeti yine de çıktı dizinindeki dosyaların yerini değiştirebilir.

`8 MiB` veya daha büyük `node_modules` ağaçları için geliştirme ve kayıt defteri kurtarma anlık görüntüleri **SDK kurtarma imaj formatı 1**'i kullanır — iki özel dosya (sıralı akış olarak `data` ve sayfa başına SHA-256 özetlerini, dosya özetlerini, kipleri, zaman damgalarını, dizinleri ve sembolik bağlantıları kaydeden `index`). Format-1 anlık görüntülerini geri yüklemek, imaj formatı 1'i destekleyen bir CLI gerektirir (önceki dizin anlık görüntüleri okunabilir kalır). `omnitron sdk dev --prepared`, canlı kurulumu ve kurtarma imajını eşzamanlı olarak okur; `preflightRuntimeRegistrySdks` Git durumunu en başta kontrol eder, her tamamlanmada ve her yeni yuvadan önce eşler arası kayıt bağlantısı yeniden kontrolleriyle en fazla üç bağımsız SDK kökünü eşzamanlı olarak doğrular (`REGISTRY_PROJECT_CONCURRENCY = 3`), deterministik olarak ayrıştırılmış arşiv kanıtlarını (`archiveScope`) okuyucular arasında paylaşır ve daha kısa kontroller bittikçe uzun dizin taramalarının çalışma sınırlarında (`>= 128` girdi kaldığında) boşta kalan iş parçacıklarını dinamik olarak ödünç almasına izin verir.

Omnitron 0.4.13'ten itibaren her SDK ilerleme satırı bir sonraki aşamayı adlandırır ve tamamlanan aşamanın süresini toplam geçen süreyle birlikte verir. Envanter aşaması seçili dosyaları ölçer. Saklama aşaması bunları kopyalar ve kopyaları kontrol eder. Doğrulama aşaması özgün dosyaları yeniden kontrol eder ve kurtarma kanıtını kaydeder. Bildirilen MiB sayısı bağımlılıkları ve üretilen çıktıları kapsar.

Dosya okumaları, girdi kontrolleri, makbuz (receipt) özetleme, arşiv doğrulama ve bağımsız kopyalar sınırlı eşzamanlılıkla çalışır (paylaşılan şeritler arasında paralel kardeş ağaç kopyaları, önemsiz olmayan ağaçlar için iptal edilebilir iş parçacığı özetlemesi ve kurulu framework arşivi doğrulaması sırasında paylaşılan bir dosya tanımlayıcı bütçesi). İlerleme satırları tamamlanan normal dosyaları, sembolik bağlantıları ve mantıksal MiB'ı `retain` sırasında en fazla 2 saniyede bir ve `verify` sırasında bir kez bildirir (fiziksel disk kullanımını değil, elenen önbellek adayları ve klonlanmış dosyalar dahil mantıksal baytları kapsar). Kanıt; içeriği, kipleri ve sembolik bağlantıları deterministik sırayla kaydeder. Kopyalama başarısız olursa, özel hazırlık (staging) dizini kaldırılmadan önce tüm etkin yazıcılar tamamlanır. Kurtarma, dış müdahaleleri veya sahipliği tespit edilemeyen yarıda kalmış bir yazmayı reddeder. Kurtarmadan önce kaynak tüketicilerini durdurun; zaman aşımı, eski bir yazıcının durduğunun kanıtı değildir.

Kasıtlı olarak durdurulmuş bir çalışma ağacı yığını için önce son durdurmanın altyapıyı koruduğunu doğrulayın. Durdurulmuş bu durum üzerinde yeni bir başlatma incelemesi alın, ardından özetini (digest) SDK izleyicisine verin:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

İzleyici SDK'yı derler ve söz konusu durdurma için tek bir başlatma ister. Onaylanan ilk uygulama nesilleri (generations) SDK makbuzlarını oluşturur. Yanıt kaybolursa, yeniden denemeden önce bildirilen durumu inceleyin. Kendi HMR'ını yöneten uygulamalar (`watch: false`) ayrı olarak bildirilir. Tek bir incelenmiş başlatma için `--no-watch` ekleyin.

`omnitron --json sdk status`, etkin kaynağı ve doğrulanmış içe aktarma (import) sayısını bildirir. Yürütme sahibine bağlanmadan (`admission: "not-checked"`) yerel kayıt defteri üst verilerini, checkout revizyonunu/ağacını, kilit dosyasını/girdilerini, çözümlenmiş SDK sürümlerini ve `previous.identity` değerini karşılaştıran çevrimdışı bir tanılama için `--explain` ekleyin (eski macOS makbuzlarını `device-changed-without-uuid` olarak tanımlar — yeni macOS makbuzları yeniden bağlamaların doğrulanabilir kalması için APFS birim UUID'si + inode bağlar ve `verifyPreparedRegistryInputs` eski aygıt numaralı makbuzlardan geçişi destekler). Mevcut makbuzları, incelenmiş yerel çalışma zamanı hazırlığı sırasında kaydedilen salt okunur `registrySdk` temel çizgisi (bağlı bir `registeredPath` sınırını fiziksel `root` konumuna çözen ve kurulum makbuzlarını asla değiştirmeyen ya da SDK seçimini/kurtarmasını yetkilendirmeyen) aracılığıyla doğrulanmış kabul edilen `local-sync` çalışma zamanı güncellemeleri zincirleri dahil olmak üzere sahibin mevcut nesillerine karşı kontrol etmek için `--stack dev` ekleyin. Değişmemiş, kabul edilmiş bir kayıt defteri SDK'sı üzerinde diğer yığınlara dokunmadan yeni bir `preserve` başlatmasını (veya yalnızca bildirilen `staticCheckoutFiles` ile sınırlı bir değişikliği) onaylamak için `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]` (veya `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`) çalıştırın. `sdk reattest` ve SDK geçişlerindeki tüketici deposu revizyonları, `--show-object-format=storage` ile eşleşen **SHA-1 (40 hex)** veya **SHA-256 (64 hex)** biçiminde tam küçük harfli Git nesne kimliklerini kabul eder — kısaltılmış özetler ve etiketler reddedilir, bir geçişteki veya statik incelemedeki her iki checkout da aynı tüketici nesne formatını kullanmalıdır ve framework/çalışma zamanı revizyonları (`--omni-commit`, `--reader-commit`, `framework`) 40 karakterlik SHA-1 olarak kalır. `sdk registry --prepare/--check/--review` sırasında farklı bir pnpm sürümü sabitleyen eş yerel projeleri incelerken, `OMNITRON_SDK_INSPECTION_PNPM` değerini mutlak bir pnpm yürütülebilir dosya yoluna ayarlayın. Kapsamlı **ilk** bir kayıt defteri geçişinde (`--prepare` veya `--prepared --start-stopped` ile ve öncesinde SDK başlatma makbuzu olmadan `omnitron sdk registry --previous-registry-artifacts --stack <name>`), planlayıcı en fazla 16 `dist/**/*.js` / `dist/**/*.d.ts` dosyası (toplam `<= 8 MiB`) üzerinde tam LF metin değiştirmelerinin sıkı bellek içi doğrulamasından sonra geri alma için `patches/<name>.patch` altında commit'lenmiş tam bir `@omnitron-dev/prism@<semver>` yamasını (`pnpm-workspace.yaml` tarafından referans verilen ve kilit dosyasında SHA-256 ile sabitlenmiş `<= 1 MiB` boyutunda normal Git blob'u) saklayabilir; doğrulanan yama `plan.before.rollbackPatch` altında görünür (inceleme özeti kapsamındadır), aday sürüm ise **hiçbir** `@omnitron-dev/*` yaması olmadan farklı bir `@omnitron-dev/prism` sürümüne ve framework commit'ine geçmelidir. Bkz. [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/SDK-REATTEST.md). Dev SDK'sını kullanan uygulamaları durdurduktan sonra, proje kilit dosyasındaki dağıtıma karşılık gelen komutu seçin.

| Proje dağıtımı | Geliştirmeden dönüş | Doğrulama |
| --- | --- | --- |
| npm paketleri | `omnitron sdk registry` | Kurulu sürümler ve SHA-512, dondurulmuş kayıt defteri kilit dosyasıyla eşleşir. |
| Commit'lenmiş SDK arşivleri | `omnitron sdk vendored` | Arşiv Git blob'ları, kilit dosyası özetleri, kurulu paket dosyaları ve geçişli framework bağımlılıkları eşleşir. |

Sürüm derlemeleri için ilgili girdiyi zorunlu kılmak üzere kök paket manifest'inde `omnitron.release.frameworkInput` değerini `"registry"` veya `"vendored"` olarak ayarlayın. Vendored (yerel depoya dahil edilmiş) bir sürüm için `--omni-commit` ile tam framework revizyonunu ve yeniden üretim (reproduction) için kaynak deposunu sağlayın. Derleyici, projeyi kurmadan önce arşivleri kontrol eder. Bir dağıtım geçişi yarıda kesildiyse `omnitron sdk recover` kullanın.

## Bir artifaktı yeniden derleme {#rebuilding-an-artifact}

Hedefli bir derleme, arka plan servisi (daemon) ile aynı yığın adlarını çözümler. Temiz checkout'taki kayıtlı dizinden `omnitron.stacks.json` dosyasını okur, ardından ad çakışmalarında öncelik vererek ekosistem dosyasındaki bildirimleri uygular. Artifakt seçimi, veritabanı geçiş (migration) programları ve ağ geçidi (gateway) statik dosyaları bu çözümlenmiş eşlemeyi kullanır. Geçersiz bir yığın dosyası derlemeyi durdurur.

Ekosistem yapılandırmasını içeren dizini kaydedin. Derleyici, seçilen commit'te tüm depoyu klonlar ve bu yapılandırmayı kayıtlı yolundan okur. Oradan başlayarak depo köküne kadar en yakın commit'lenmiş `pnpm-lock.yaml` dosyasını bulur. Bu kilit dosyasının dizini bağımlılık kurulumunu, çalışma alanı derlemelerini ve geçitleri yönetir. İç içe bir yapılandırma monorepo kilit dosyasını paylaşabilir. Manifest, göreli yolunu `project.directory` içinde kaydeder.

`@omnitron-dev/titan` paketini her önyükleme (bootstrap) uygulamasının çalışma zamanı bağımlılığı olarak bildirin. Paketleme sırasında derleyici, kurulu uygulama grafiği içinde onun genel giriş noktasını çözümler. Yalnızca bir üst çalışma alanı tarafından sağlanan bir Titan bağımlılığı, bir arşiv yazılmadan önce bu kontrolden kalır.

Depoya işlenmiş kilit dosyaları ve sabitlenmiş paket yöneticisiyle temiz proje ve framework commit'lerinden derleyin. Derlemeler, çalışma alanı çözümlemesi, test önizlemeleri (`previewTests`), artifakt incelemesi, kurtarma yeterliliği (`probeCommit`), uzak yerleştirme ve Console iletişim kutuları genelindeki proje commit'leri, `--no-replace-objects`, tam commit eşitliği (böylece 40 hex'lik bir SHA-1, 64 hex'lik bir SHA-256 commit'le önek eşleşmesi yapamaz) ve `projectCommit` ile `testBase` arasında eşleşen nesne formatları ile zorlanan **SHA-1 (40 hex)** veya **SHA-256 (64 hex)** biçiminde tam küçük harfli Git OID'lerini (`@omnitron-dev/omnitron/release-reading` üzerinden dışa aktarılan `isGitOid`) kabul eder; framework commit'leri 40 karakterlik SHA-1 olarak kalır. Temiz bir framework paketindeki derleme zaman damgası commit zamanıdır; sürüm kaydı ise derlemenin gerçekte ne zaman çalıştığını kaydeder. Git üst verisi olmayan bir kaynak dışa aktarımı, derleme damgası için tam Unix saniyeleri cinsinden `SOURCE_DATE_EPOCH` sağlayabilir. CI, bağımsız olarak derlenip paketlenmiş iki arşivin SHA-256 özetlerini karşılaştırır ve dosya içeriğini veya çalıştırma iznini değiştirmenin özeti değiştirdiğini doğrular.

Eşit arşiv özetleri teslim edilen baytları tanımlar. Tek başlarına çalışan bir süreci tanımlamazlar veya macOS için derlenmiş yerel (native) bağımlılıkların Linux üzerinde çalışacağını kanıtlamazlar. Bir yığını kontrol ederken başlatma makbuzunu ve hedefin çalışma zamanını kullanın.

### Derleme depolama alanını seçin {#choose-build-storage}

Yerel derleyici, sürüm kataloğu, yapıt incelemesi ve budama işlemleri aynı
`OMNITRON_RELEASES_DIR` değişkenini kullanır. Bu değişken ayarlanmadığında sürümler
`$OMNITRON_HOME/releases` (varsayılan: `~/.omnitron/releases`) konumunda tutulur. Kaynak kod kopyalarını,
kurulu derleme bağımlılıklarını, günlükleri ve yapıtları ayrı bir diske yerleştirmek için
bu değişkeni hem denetleyicinin hem de CLI'ın ortamında tanımlayın.

Öncelikle bağlı (mounted) bir derleme diskinde dizinleri oluşturun. Örneğin:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Sürüm dizini mutlak bir yol olmalı ve halihazırda mevcut olmalıdır. Erişilemeyen bir disk
işlemin başarısız olmasına neden olur; Omnitron yedek bir bağlama yolu oluşturmaz veya
sistem diskine geri dönüş (fallback) yapmaz. Geçici derleme çıktıları, işletim sisteminin geçici kök dizini
(macOS/Linux üzerinde `TMPDIR`, Windows üzerinde `TEMP`/`TMP`) altında benzersiz ve özel bir dizin kullanır.
Her alt süreç bu özel dizini alır; normal tamamlanma, başarısızlık ve
iptal durumlarında bu dizin silinir. Derleme sürecinin ani şekilde sonlandırılması geride
geçici (scratch) veriler bırakabilir. Testler Unix soketleri oluşturduğunda geçici kök dizin yolunu kısa
tutun. `--keep-source` kaynak kod kopyalarını korur, ancak geçici dosyaları korumaz.

Depolama alanı seçimi ana makineye (host) aittir. Derleme bazlı ortam değişkeni geçersiz kılmaları (override)
bu yolları değiştiremez. Dizini değiştirmek mevcut bir kataloğu taşımaz:
yapıtlarını ve kayıtlarını koruyun ve herhangi bir yer değişikliğini etkin
derlemeler ve dağıtımlarla (deployment) koordine edin. Çalışan bir denetleyici aynı ayarı
normal ve gözden geçirilmiş etkinleştirme süreci üzerinden almalıdır.

### Ayrı bir çalışma kopyasının yeterliliğini doğrulayın {#qualify-a-separate-working-copy}

Her çalışma kopyasında bağımlılıkları, proje tarafından sabitlenen Node hedefini ve pnpm sürümünü
kullanarak kurun. `verifyDepsBeforeRun: error` ayarını koruyun. Başka bir
çalışma kopyasının tüm `node_modules` dizinine verilen bir sembolik bağlantı (symlink), o çalışma kopyasının çalışma alanı durumunu ve
bağlantılarını da yeniden kullanır; kilit dosyalarının (lockfile) eşleşmesi tek başına bunu mevcut çalışma kopyasının kurulumu haline getirmez.
Bunun yerine paket yöneticisinin [içerik adreslemeli deposunu (content-addressable store)](https://pnpm.io/symlinked-node-modules-structure)
paylaşın. Temiz bir çalışma kopyasında, projenin tanımlı kontrollerini normal şekilde çalıştırın:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Depo halihazırda gerekli tüm paketleri içeriyorsa kurulum için `--offline`
kullanın. Eksik bir paket, karşılanmamış bir ön koşul hatası sayılır. Kilit dosyasını, arşiv
bütünlüğü kontrollerini ve izin verilen derleme betiklerini değiştirmeden koruyun. Altta yatan bir test
ikili dosyasını (binary) doğrudan çalıştırmak bir hatayı teşhis etmeye yardımcı olabilir, ancak normal
paket yöneticisi giriş noktasının başarıyla geçtiğini kanıtlamaz. Yerel (native) bağımlılıklar seçilen
Node sürümü, işletim sistemi ve mimariyle eşleşmelidir.

Çalışma kopyası kontrolleri yalnızca o çalıştırma sırasında mevcut olan dosyaları kapsar. Bir sürüm için
hedeflenen kaynak kodunu commit edin ve mevcut derleyiciyi kullanın. Derleyici temiz klonlar oluşturur,
dondurulmuş kilit dosyasından kurulum yapar ve tanımlı kapıları (gate) ile yapıtları kaydeder.
Projeye dahil edilmiş (vendored) framework arşivleri için bunların tam kaynak revizyonunu ve bu revizyonu
içeren yerel bir depoyu sağlayın; derleyici bunların baytlarını yeniden üretir ve doğrular.
Yeniden üretim işlemi, Turbo önbellek okumaları devre dışı bırakılmış halde, tüm yardımcı
üretim/bildirim adımları dahil olmak üzere framework'ün tanımlı `pnpm run build` komutunu çalıştırır.
Bunun yerine kısmi bir görev listesi koymaz. Uygulama kurulumu veya kapılar çalıştırılmadan önce
sonuç, commit edilmiş her arşivin SHA-512 değeriyle eşleşmelidir.
Yerel bir Git deposu desteklenen bir kaynaktır ve push gerektirmez.

Güncel SDK paketi derlemeleri derleyiciyi çalışma alanı kilit dosyasından çözümler. Eski (historical)
bir SDK için, o revizyonun gerektirdiği derleme araçlarını yalıtılmış derleyicinin `PATH` değişkeninde
bulundurun. Derleme betikleri `npx` çağırıyorsa, sabitlenmiş Node.js dağıtımıyla birlikte gelen npm CLI'ı
dahil edin. Tam sürümün yeterliliğini doğrulamadan önce paketin tanımlı derlemesini
aynı imajda, aynı `PATH` ve ağ politikasıyla çalıştırın.
Tam derlemeye ait alındı (receipt), oluşan yapıtları tanımlar.

Yalıtılmış bir denetleyici dizini, yeterlilik doğrulama kayıtlarını ve çıktılarını çalışan bir denetleyicinin
kayıt defterinden ayrı tutar. Deneme için yeni bir dizin oluşturun, arka plan sürecini (daemon)
durdurulmuş halde bırakın ve her iki komut için de aynı dizini kullanın:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Bir monorepo içinde iç içe bulunabilen `omnitron.config.ts` dosyasını içeren dizini
kaydedin. Kapıları çalışma alanının `package.json` dosyasındaki `omnitron.release.gates` üzerinden veya
mevcut `scripts/gates.mjs` dosyası (sabitlenmiş commit içinde normal bir Git blob nesnesi olmalıdır)
üzerinden tanımlayın; hiçbir zaman ikisini birden kullanmayın. İsteğe bağlı
`omnitron.release.gateTimeoutMinutes`, tanımlı `omnitron.release.gates` adlarını
tam dakika cinsinden zaman aşımlarıyla (`1..1440`, varsayılan `120` dakika, her
`GateOutcome.timeoutMs` alanında kaydedilir) eşler. Derleyici; kurulumdan sonra ve **her** kapı betiğinden
önce `package.json` kapı adlarını, zaman aşımlarını, `omnitronEsbuildRecovery` Git girdilerini ve betik
gövdelerini — ayrıca `scripts/gates.mjs` dosyasının varlığını/türünü — sabitlenmiş Git commit'ine karşı doğrular;
böylece yaşam döngüsü kancaları (lifecycle hook) checkout sonrasında kapı politikasını değiştiremez.
İkisi de tanımlı değilse bildirim (manifest) `not-run` değerini kaydeder; bir yapıtın varlığı testlerin geçtiğine dair kanıt değildir.
`OMNITRON_HOME` denetleyici durumunu yalıtır; test veritabanlarını, uygulama portlarını
veya harici servisleri yalıtmaz. Bunları projenin kontrolleri için ayrı olarak yapılandırın.

### Paket yöneticisi çözümleme semantiğini koruyun {#keep-package-manager-resolution-semantics}

Doğrulanmış bir sürüm, dondurulmuş kilit dosyasından (lockfile) kurulan üretim bağımlılık grafiğini korur. Derleme yeniden kullanımı, geçerli pnpm override kurallarını, sıralamalarını ve yerel override arşivi içeriklerini özetler (hash'ler). Bu sayede sürümle nitelenmiş dosyalar, takma adlar (alias), üst pakete özgü seçiciler ve bağımlılık kaldırmaları, başka bir paket yöneticisinin kurallarına dönüştürülmeden aynı derleme kimliğine dahil olur. Aynı yoldaki arşiv baytlarının değişmesi yeniden kullanımı geçersiz kılar; başka bir geçici yoldaki özdeş bir checkout ise geçersiz kılmaz. Yerel override arşivleri seçili çalışma alanı içinde kalmalı ve doğrulanmış baytlarını korumalıdır.

npm ile kurulabilir bir kaynak paketi farklı bir çıktıdır. Desteklediği override biçimleri daha sınırlıdır. Özellikle pnpm'in `parent>child` sözdizimi yalnızca doğrudan alt paketi hedeflerken, iç içe geçmiş bir npm override'ı daha derindeki alt bağımlılıkları da etkiler. Omnitron, etkisini genişletmek yerine desteklenmeyen bir dönüştürmeyi reddeder. Sürümle nitelenmiş yerel arşivler de doğrulanmış sürüm yolunu gerektirir:

```bash
omnitron release build <project>
```

Bu işlem, seçili hedef için doğrulanmış kurulu grafiği paketler. Kaynak, kilit dosyası, arşiv veya çalışma zamanı kabul kontrollerini gevşetmez. Yerel [pnpm override semantiğine](https://pnpm.io/settings/dependency-resolution#overrides) ve [npm paket override semantiğine](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) göz atın.

### Depo kimliğini kimlik bilgilerinden ayrı tutun {#keep-repository-identity-separate-from-credentials}

Depo adresleri CLI, Console ve dışa aktarılan manifestlerde herkese açık derleme kökeni (provenance) bilgisi haline gelir. Kimlik doğrulama için bir Git kimlik bilgisi yardımcısı veya SSH aracısı (agent) kullanın. Sürüm derlemeleri, HTTP kullanıcı bilgisi, parola, sorgu parametresi veya parça (fragment) içeren uzak depo URL'lerini klonlamadan ya da bu adresleri kaydetmeden önce reddeder. Standart SSH kullanıcı adları ve yerel depo yolları desteklenmeye devam eder.

Mevcut güvensiz veya hatalı biçimlendirilmiş bir manifest, güvenli bir ret nedeni ile **invalid manifest** olarak raporlanır; tamamlanmamış bir derleme gibi sunulmaz. Katalog, gömülü üretici manifestleri dahil olmak üzere ham üst verilerini gizli tutar. Kabul kontrolü, sabitlenmiş baytlarını değiştirmeden aynı kimlikleri doğrular. Doğrulanmış özgün bir manifesti geri yükleyin veya kimlik bilgisi içermeyen bir uzak depo ile yeni bir sürüm oluşturun; seçili bir manifesti düzenlemek özetini (digest) geçersiz kılar.

### Bağımsız proje operasyonları {#independent-project-operations}

Bir proje ekibi CLI üzerinden veya Console'daki **Releases → Build** üzerinden denetleyici (controller) derlemesi gönderebilir. Her ikisi de aynı Netron servisine gönderim yapar. Döndürülen iş kimliği (job ID), işi tüm istemciler genelinde tanımlar. İstemci kapatıldığında iş denetleyici gözetiminde çalışmayı sürdürür.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Kurulu araçları, derleme yuvalarını ve yayınlama desteğini incelemek için `omnitron --json release preflight` komutunu çalıştırın. Console derleme penceresi de aynı yetenekleri okur ve tek bir özel derleyiciye sahip eski denetleyicilere uyum sağlar. Farklı projeler eşzamanlı olarak derlenebilir. Yinelenen bir gönderim mevcut iş kimliği ile reddedilir. İşi takip etmek veya iptal etmek için bu kimliği kullanın. Denetleyici varsayılan olarak en fazla iki derleme başlatır; tek CPU'lu bir derleyicide ise bir derleme başlatır. CPU, bellek, disk ve test servisi kapasitesine uygun olacak şekilde örnek yapılandırmasında `releaseBuildConcurrency` değerini ayarlayın. Diğer projeler gönderim sırasına göre bekler. Kuyruktaki bir işi iptal etmek, kurulum veya yürütme başlamadan önce işi kaldırır. Çalışan her işin kendi kaynak dizini, günlükleri, süreç grupları ve iptal sinyali vardır.

Kuyruktaki ve çalışan işler projenin **Releases** görünümünde listelenir. Genel çalışma alanı tüm projelerdeki etkin işleri gösterir. Operatörler bir işi iptal edebilir. İzleyiciler işin ilerleyişini inceleyebilir. Ortam değişkeni geçersiz kılmaları (environment overrides) yönetici erişimi gerektirir. İş geçmişi ortam değişkeni adlarını saklar ancak değerlerini tutmaz. Bir denetleyici yeniden başlatıldıktan sonra nihai manifest sonucu kurtarır. Tamamlanmamış bir iş kesintiye uğramış (interrupted) olarak işaretlenir ve incelemeye açık kalır. Yeniden denemek için yeni bir gönderim başlatın.

#### Nitelikli bir sürümü dağıtın {#deploy-a-qualified-release}

Node çalıştırılabilir dosyası, ABI ve libc dahil olmak üzere yürütme hedefiyle eşleşen bir makinede derleme yapın. Ön plan `release build` giriş noktası, çalışan bir denetleyicisi olmayan yalıtılmış CI derleyicilerini destekler. Yapılandırılmış, paylaşımlı S3 uyumlu bir sürüm deposu, nitelikli sürümleri bir derleyici ile bir denetleyici arasında taşır. Dizin, tüm baytlar ulaştıktan sonra yayınlanır. Güncel yazıcılar her yükü (payload) SHA-256 ile adresler ve koşullu S3 PUT kullanarak format 2 dizinini işler (commit). Aynı kimlik altında farklı derlemelere sahip eşzamanlı yayıncılar kazanan yükün üzerine yazamaz. Aynı derlemenin eşzamanlı ölçümleri mevcut dizinle birleştirilir. Okuyucular sürümü kurmadan önce her yükü ve manifesti doğrular.

Format 2 yazımlarını etkinleştirmeden önce paylaşımlı bir depoya yayın yapan veya buradan çekim yapan denetleyicileri yükseltin. Güncel okuyucular format 1'i de kabul eder. Değiştirilmemiş eski bir dizin format 1'de kalır. İçeriğini güncellemek veya bir onarım başlatmak doğrulanmış bir format 2 anlık görüntüsü yayınlar. Halihazırda kurulu uygulamalar yerel seçimlerini kullanır. S3 uç noktası koşullu PUT işlemlerini ve güçlü ETag'leri desteklemelidir.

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

Denetleyici yapılandırılmış bir hedef bildirdiğinde **Releases → Build a release** seçeneği **Publish verified build to shared store** ayarını sunar. Her iki istemci de aynı işi gönderir. Yayınlama, tüm geçitler (gate) geçtikten ve istenen artefaktlar derlendikten sonra başlar. Nihai alındı dizin SHA-256 değerini içerir. Bir denetleyici yanıtı kaybederse işi inceleyin ve tamamlanan derlemeyi uzlaştırmak için `release push <id>` komutunu kullanın. Yalıtılmış bir derleyici yine de ön plan derlemesi çalıştırabilir ve doğrulanmış dizinini yapılandırılmış bir makineden `release push` ile yayınlayabilir.

**Releases → Deploy** ve yığının (stack) sürüm iletişim penceresi, bir katalog seçimini veya tam bir sürüm kimliğini kabul eder. İlk kontrol salt okunurdur. **Fetch and verify** eksik bir sürümü denetleyici kataloğuna aktarır ve hedef kabul kontrolünü yineler. Hazırlık aşaması yerel bir yığın için kurulu arşivleri de hazırlar (stage). Aynı eksik sürümü isteyen farklı yığınlardaki operatörler indirmeyi paylaşır. Tamamlanmamış bir yerel dizin inceleme için bozulmadan bırakılır. Açık bir `stack start --release` komutu yapılandırılmış depodan doğrudan indirme yapabilir. Otomatik sürdürme kurulu seçimi kullanır.

Başlatma sırasında etkileşimli CLI ve Console, seçili proje, yığın ve sürüm için değişen düğüm (node) ve uygulama gözlemlerini gösterir. Yürütme devam ederken iletişim penceresinden yığın açılabilir. Tamamlanmış bir aktarım veya erişilemeyen bir ilerleme akışı başlatmayı sonuçlandırmaz. Dağıtımdan sonra başlatma alındılarını ve uygulama hazırlık durumunu inceleyin. Geri alma (rollback), aynı kabul ve başlatma işlemleri aracılığıyla bir önceki doğrulanmış sürümü kullanır. Bir migrasyon kalıcı verileri değiştirdiğinde veritabanı uyumluluğunu kontrol edin ve yığına özgü bir kurtarma noktası saklayın.

Derleme yuvaları ve dağıtım kiralamaları (deployment leases) farklı kaynakları korur. Ayrık düğümlerde projeler bağımsız olarak dağıtılır. Değişmez (immutable) dağıtımlar paylaşımlı bir düğümde tanımlanmış bir yazıcı için beş dakikaya kadar bekler. Yığın bildiriminde `settings.deploymentLeaseWaitSeconds` değerini 0 ile 1800 arasında ayarlayın. Sıfır değeri çakışmayı hemen raporlar. `stack progress` ve Console dağıtım görünümü, meşgul düğümü ve onu tutan yığını gösterir. Bekleme sırasında edinilmiş diğer düğümler serbest bırakılır. Çakışma sonrasında ilk değişiklikten önce yeni bir kabul kontrolü yapılır. Çözümlenmemiş bir uzak komut inceleme gerektirir. Değişmez bir dağıtım için kiralamalarını edinebilmek adına tüm hedef düğümlerin erişilebilir olması gerekir.

Kontrol düzlemi tasarımı, paylaşımlı sunucular için sahiplik sınırlarını ve hata senaryolarını açıklar. [Çok projeli dağıtım denetimi ve tasarımı](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrasyon kökenini inceleyin {#inspect-migration-provenance}

Bir uygulama artefaktı, sahibi olan Git paketini `artifacts[].packageSource` içinde kaydeder. `migrations` eşlemi izlenen migrasyon dosyalarını tanımlar; `migrationPrograms` ise dosya adlarında `migrations` geçmeyen kayıt defterleri (registry) dahil olmak üzere açıkça bildirilen giriş modüllerini tanımlar.

Bildirilen her giriş; kaynak yolunu, Git blob'unu ve SHA-256 değerini, ayrıca gerçek paketlenmiş kapanıştan (packed closure) alınan derlenmiş yolu ve SHA-256 değerini kaydeder. Derleyici, dağıtımla aynı veritabanı sahipliğini ve yığın geçersiz kılmalarını kullanır. `--for <stack>` ile yalnızca o yığının bildirimlerini kaydeder. Seçili bir yığın olmadığında yapılandırılmış yığınları birleştirir ve çakışan bağlamaları reddeder. Uygulama veya migrasyon kodunu çalıştırmadan fiziksel dosyaları ve commit edilmiş kaynak baytlarını doğrular.

Program kökeni, bir veritabanında hangi migrasyonların çalıştırıldığını kanıtlamaz ve içe aktarılan her kaynak dosyanın envanterini çıkarmaz. Bir migrasyon eklendiğinde kayıt defteri değişebilir; parmak izi, değişmez migrasyon dosyası eşleminden ayrıdır. Uygulanan migrasyon gövdelerini veritabanı geçmişiyle karşılaştırmaktan paylaşımlı Kysera çalıştırıcısı sorumlu olmaya devam eder. İçe aktarılan uygulamalar üreticinin kayıtlarını korur. Eski bir artefakttaki eksik kayıtlar **unknown** (bilinmiyor) anlamına gelir ve boş bir migrasyon dosyası eşlemi migrasyon programlarının bulunmadığını kanıtlamaz.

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

`trustedManifestSha256` değerini, incelenen depodan bağımsız olarak gözden geçirilmiş sürüm seçiminden edinin. Sonuç; tüketici artefaktını, özgün üreticisini ve hedefini, doğrulanmış kapanışını ve istenen her dosyanın boyutunu ve SHA-256 değerini içerir. Varsayılan depo `releasesRoot` ile geçersiz kılınabilir.

İnceleme işlemi sürüm yüklemeyi, sınırlı çıkarmayı ve tam kapanış doğrulamasını yeniden kullanır. İnceleme makinesinden farklı bir hedefi kabul eder ve asla uygulama kodunu içe aktarmaz, bir sahip başlatmaz veya kurulum kaydetmez. İstenen dosyalar fiziksel normal üyeler olmalıdır. Özetleme (hashing) akış halinde yapılır; `includeContents` dosya başına en fazla 4 MiB ve istek başına en fazla 16 MiB içerecek şekilde seçilebilir. Başlatma girişine ek olarak en fazla 64 dosya istenebilir. Özel geçici kopyalar hem başarı hem de başarısızlık durumunda silinir. Mevcut tam ağaç doğrulayıcısının kaynak sınırları geçerli olmaya devam eder.

Bu işlem dağıtım iznini, geçilen sürüm geçitlerini, uygulama davranışını veya migrasyon güvenliğini değil, güvenilen manifeste göre bütünlüğü kanıtlar. Kaydedilmiş bir derlenmiş başlatma, kapanış veya hedef içermeyen eski bir arşiv reddedilir. Paylaşımlı yükleyici seçili sürümdeki tüm arşivleri doğrular; bu nedenle eksik veya bozuk bir kardeş artefakt da incelemenin reddedilmesine yol açar.

### Yürütme hedefini eşleştirin {#match-the-execution-target}

Doğrulanmış bir uygulama arşivi; derlenmiş kodunu, üretim bağımlılıklarını,
kurulu isteğe bağlı paketlerini ve çözümlenmiş eş (peer) bağımlılıklarını içerir. Arşivi hedef işletim
sistemi, mimari, Node ikili dosyası ve libc ile derleyin. `omnitron release show <release>` komutu ve
**Releases → Built with** bölümü hedefi görüntüler. Daha eski manifestlerde *Target not
recorded* görünür. JSON çıktısı ayrıca Node çalıştırılabilir dosyasının özetini (digest) de içerir.

Uygulama kendi tam SDK'sının ve bootstrap adaptörünün sahibidir. Yerel ve uzak
kurulum aynı arşivlenmiş bağımlılık grafiğini korur: paket baytları, eş bağımlılıklar,
isteğe bağlı bağımlılıklar ve modül kimlikleri derleme tarafından kabul edilenlerle aynı kalır.
Bağımsız olarak güncellenen bir sahip (owner), süreç denetimini ve birebir Node
çalıştırılabilir dosyasını sağlar; uygulamanın Titan veya Omnitron paketlerinin yerini almaz.
Uygulama SDK commit'i ve sahip commit'i ayrı kimliklerdir ve farklı olabilir.

Her iki yol da aynı sınırlı arşiv çıkarma ve kapanış (closure) doğrulamasını kullanır.
Yürütmeden önce arşiv özetini ve boyutunu, derlenmiş başlatma girişini,
özel paket grafiğini, eksiksiz yükü (payload), hedefi ve izin verilen Node seçeneklerini doğrularlar. Doğrulanmış
teslimat; bağımlılık kurmadan veya grafiği yeniden bağlamadan çevrimdışı çalışır.
Bir uyuşmazlık işlemi nedeni ile birlikte reddeder; kurulu bir arşivi değiştirmek yerine gerekli hedef
için yeniden derleyin veya bildirilen girdiyi onarın.

Uzak kabul ve doğrulanmış teslimat aynı kimliği doğrulanmış yerel (native) sahip
yoklamasını (probe) kullanır. Kayıtlı denetleyiciyi (supervisor), canlı süreci, mühürlü çalışma zamanını ve
özel Netron yerleşik yürütme protokolü 1'i doğrular. Yoklama, hedefi
denetleyiciden (controller) ve SSH oturum kabuğundan bağımsız olarak sahibin gerçek Node çalıştırılabilir dosyasıyla
ölçer. Kabul aşaması; platform, mimari, Node sürümü, yerel ABI,
çalıştırılabilir dosya SHA-256'sı ve libc değerlerini her artifaktın üreticisiyle karşılaştırır. Eşleşen bir framework
commit'i bu kanıtın yerini tutamaz; farklı framework commit'leri geçerlidir.

Alıcı arka uç (backend), çıkarıcıyı onaylanmış çalışma zamanından sağlar;
sahip ise yürütme bağlamasını (binding) sağlar. Teslimat, kayıt ve başlatma öncesinde sahip kimliği (Owner ID), PID ve denetleyici dönemi (controller epoch)
kontrol edilir.
Bilinmeyen bir protokol, bağımlı (coupled) bir daemon veya değişmiş bir yetki işlemi reddeder.
Bu kontroller mevcut rol ve alıcı yalıtımı (recipient-fencing) gereksinimlerini korur;
düğümler arasında bir işlem (transaction) değildir. Daha eski bir sahip, daha yeni başlatma makbuzu (launch-receipt) yetenekleri talep etmeden
uygulamasının kendi uyumlu SDK'sını çalıştırabilir.

İsteğe bağlı `NODE_OPTIONS=--max-old-space-size=<MiB>` ayarı arşivde
kayıtlı değerle eşleşmelidir. Ek modül yolları, yükleyiciler ve ön yüklemeler (preloads)
onaylanamaz. Sürüm bootstrap doğrulaması Git ağaçlarını sınırlı
yığınlar halinde inceler, dondurulmuş uygulama doğrulaması `treeSha256` değerini tek geçişte hesaplar
(ve klasik başlatmalar gereksiz ön içebakış doğrulamasını atlar) ve başlatma
sonrasında sahip; uygulama giriş noktasını, çalışma zamanını ve kurulu dosya
ağacını doğrular. Başlatma makbuzu, CLI ve Console'un teslimat geçmişi ile
bir sürecin fiilen çalıştırdığı sürümü birbirinden ayırmasını sağlar.

### Kaybolan yanıt sonrası uzak başlatmayı yorumlayın {#remote-start-evidence}

Kesintiye uğrayan bir bağlantı iki ayrı soru bırakır. Alıcı düğüm uygulamayı başlattı mı? Denetleyici hangi sürümün çalıştığını doğrulayabiliyor mu? Başlatmayı tekrarlamadan önce alıcının başlatma makbuzunu, çevrimiçi uygulama sayısını ve uygulama sağlığını kontrol edin.

Denetleyici, bir SSH yanıtı kaybolduktan sonra alıcının kapsamlı tanılama bilgisini (diagnostic) okuyabilir. Bekleyen bir sonucu, zaman aşımını, kopan daemon bağlantısını ve değişen yapılandırmayı birbirinden ayırt eder. Kısmi bir başlatma, çevrimiçi uygulamaların sayısını içerebilir. Ham CLI çıktısı alıcı düğümde kalır.

Tamamlanmamış tek kontroller ilk Docker sağlık yoklamaları olduğunda sağlama (provisioning) işlemi iki dakikaya kadar bekleyebilir. Uygulama kurulumundan önce aynı konteyner kimliklerini ve tam sağlama sonucunu kontrol eder.

### Yerel bir yığını sabitleyin {#pin-a-local-stack}

Yerel bir yığın, uygulama kodunu geliştirici çalışma kopyasından (checkout) ayrı tutabilir.
Seçilen sürümü, gelecekteki başlatmalar için kullanılacak arşivi ve manifesti belirler.
Kayıtlı projenin yapılandırması çalışma dizinlerini,
ortamı, veri konumlarını ve altyapıyı sağlamaya devam eder. Hiç sürüm seçmemiş bir yığın,
çalışma ağacından (working tree) başlatılmaya devam eder.

Kabul aşaması, yapılandırmanın kaynak girdilerini sürüm commit'i ile karşılaştırır.
Göreli içe aktarmalar aynı depodaki kardeş yapılandırmalara veya paylaşılan dosyalara herhangi bir yerden ulaşabilir;
bu dosyalar ve gönderilen yapılandırma dizinleri
kontrole dahil edilir. Kullanılan bir sembolik bağlantı ve çözümlenmiş hedefi birlikte değerlendirilir:
yalnızca bağlantıyı değiştirmek, mevcut baytları birebir aynı olan başka bir yapılandırmayı sessizce seçemez.
Dizin yollarındaki bağlantılar dahil kullanılan her bağlantı izlenmelidir (tracked);
çözümlenmiş hedefi aynı depo içinde kalmalı ve yoksayılan (ignored) bir
kaynak girdisi olmamalıdır. Aynı kurallar gönderilen yapılandırma dosyalarının kullandığı bağlantıları da kapsar.
İzlenmeyen veya depo dışına taşan bağlantılar, yoksayılan hedefler, depo dışından içe aktarılan kod
ve kendi doğrulanmış bağlamasına sahip olmayan bir Git alt modülü (submodule) içindeki kaynaklar kabulü reddeder.

Bir girdi envanteri hatası hazırlığı durdurur; kontrol edilen dosya kümesini
sessizce daraltmaz. Yapılandırma tarafından açıkça okunan makineye özgü gizli anahtarlar (secrets) gibi sıradan yoksayılan çalışma zamanı dosyaları,
baytları sürüm commit'ine karşı doğrulanmayan çalışma zamanı girdileri olarak kalır.
Bu istisna, yoksayılan içe aktarılmış kodu veya kullanılan bir sembolik bağlantının yoksayılan hedefini kabul edilebilir kılmaz.
Bir kaynak makbuzu, güvenilir yapılandırma kodunun okuyabileceği her harici dosyayı veya hizmeti onaylamaz.

1. Proje sürümünü yerel yürütme hedefi için derleyin. Her uygulamanın
   paketlenmiş bir giriş noktasına ve eksiksiz bir üretim bağımlılık grafiğine ihtiyacı vardır. Bootstrap
   uygulamaları kendi uyumlu Titan ve Omnitron adaptörlerini çözümlemelidir. Varsayılan olarak
   paketlenmiş bootstrap `dist/bootstrap.js` dosyasıdır. Paketi içinde farklı bir derlenmiş JavaScript dosyası
   seçmek için uygulamanın `releaseEntry` ayarını belirleyin.
2. `omnitron --json stack prepare-release <project> <stack> <release>` komutunu çalıştırın.
   Hazırlık işlemi arşivleri doğrular ve özel bir dizinde aşamalandırır (stage).
   Yığın trafik sunarken çalışabilir. Başarılı bir hazırlık
   `prepared: true`, `ok: false`, `state: "requires-stop"` bildirebilir. Dosyalar
   hazırdır, ancak etkin uygulamalar hâlâ önceki kodu kullanmaktadır.
   Bağımsız sahipliğe sahip yerel bir yığın için `declarations: "refresh-required"`,
   denetleyicinin korumayı gözden geçirebilmesi için önce bu belirli adaydan bildirimlere (declarations) ihtiyaç duyduğu anlamına gelir.
   Bir yönetici, mevcut dağıtım hizmet verirken
   `omnitron topology refresh <project> <stack> --release <release>` komutunu çalıştırır.
   Uygulama bazındaki yakalama hatalarını inceleyin.
   Kabulü tekrar kontrol edin ve durdurmayı planlamadan önce gerçek kaynakları gözden geçirmek için
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` komutunu çalıştırın.
   Durdurma gerektiren bir yerleşim yine bu durumu bildirmeye devam eder.
3. `omnitron --json stack status <project> <stack>` çıktısından mevcut seçimi kaydedin
   ve bir uygulama bakım penceresi üzerinde mutabık kalın. Veritabanlarını ve diğer
   yığın konteynerlerini çalışır durumda tutmak için
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` komutunu inceleyin, ardından
   aynı modu `--review <digest>` ile yürütün. Bu işlem uygulamaları durdurur,
   otomatik devam etmeyi devre dışı bırakır ve altyapı sahipliği ile
   seçilen sürümü korur. İlerlemeden önce her durdurma makbuzunu doğrulayın.
   `--keep-infrastructure` bayrağını yalnızca gözden geçirilen plan konteyner kaldırmayı içerdiğinde atlayın.
   Kurtarma için önceki sürümü veya çalışma ağacını erişilebilir tutun.
4. `omnitron stack start <project> <stack> --release <release>` komutunu çalıştırın. Uygulama
   hazırlığını ve kaynağa özgü sağlık kontrollerini doğrulayın. Denetleyici kurtarması dahil sonraki sade bir
   başlatma, aynı manifesti seçer. Proje yeniden yüklemeleri fiziksel sürüm girişini korur.

Denetleyici seçilen kimliği ve manifest SHA-256 değerini SQLite içinde saklar. Sahip,
tanımları değişirken uygulamaları yalıtılmış (fenced) tutar. Geçiş sırasında sahip
bir onay (acknowledgement) kaybederse, işlemi tamamlamak için açık bir başlatma komutu vermeden önce yığını inceleyin.
Değiştirilmiş veya eksik sürüm içerikleri başlatmayı engeller.

Denetleyici çökme kurtarmasını test etmeden önce, yeni nesil için
`execution.recovery.status` değerinin `ready` olduğunu kontrol edin. Bir uygulamayı durdurmak veya
başlatmak önceki sertifikayı geçersiz kılar. Sonraki sertifikadan önce meydana gelen bir çökme,
yerleşik sahibinin uygulamalarına hizmet vermeye devam etmesine ve
denetleyicinin (supervisor) uzlaştırma (reconciliation) beklemesine neden olur. Bkz. [Arka uç çökmesinden sonra kurtarma](./backend-handoff.md#recovery-after-a-backend-crash).

Geri almak (roll back) için etkilenen uygulamaların durduğunu doğrulayın ve önceki sürüm kimliğiyle aynı
başlatma komutunu çalıştırın. Orijinal kaynak çalışma ağacıysa
`omnitron stack start <project> <stack> --working-tree` kullanın.
Bu seçim sonraki yeniden başlatmaları etkiler. Kesinti sırasında gerçekleşen veritabanı geçişleri (migrations), harici yazmalar ve
gelen olaylar kendi uyumluluk ve kurtarma planını gerektirir.
Kod geri alma işlemi bu verileri geri yüklemez.

Yerel bir sabitleme, macOS veya Linux üzerinde bağlı bir bağımsız yürütme sahibi
ve derleme zamanında kaydedilmiş Node çalıştırılabilir dosya özetini gerektirir. Başka bir denetleyiciye ait bir tahsis (allocation),
sürümünü o denetleyiciden alır. Değiştirilebilir bir çalışma ağacı statik dizinini sunan yerel bir ağ geçidi (gateway)
bu sürüm seçimini kullanamaz. Arşiv dışındaki bir betiğe veya sembolik bağlantıya dayanan bir uygulama,
sabitlenebilmeden önce bu bağımlılığı paketlemelidir.

### Yerel bir yığının uygulamalarını değiştirme {#changing-a-local-stacks-applications}

Yerel bir yığın uygulama eklediğinde veya kaldırdığında aynı sürüm hazırlığını, gözden geçirilmiş durdurmayı ve açık başlatmayı kullanın.
Sabitlenmemiş bir geliştirme yığını, kayıtlı yapılandırmasıyla aynı
sahip sözleşmesini kullanır. Sahip `stoppedStackReconciliation@1` özelliğini duyurmalıdır.
CLI'deki `stack prepare-release` komutu ve Console'un sürüm kabulü,
korunan hangi kayıtların emekliye ayrılacağını gösterir. Daha eski bir sahip,
seçilen sürüm değişmeden önce gerekli sahip yükseltmesini bildirir.

1. Önceki yapılandırmayı, sürümü ve veri kurtarma planını saklayın. İçe aktarılan tüm uygulamalar için
   eksiksiz üretici arşivleri dahil olmak üzere yeni yapılandırmayı ve sürümü hazırlayın.
   Paylaşılan bir worker'ın yalnızca betik karması (script hash), içe aktardığı SDK'yı sabitlemez.
2. **Tüm eski yığının** durdurulmasını gözden geçirin ve tamamlayın. Korunan envanteri,
   hedef yapılandırmadan halihazırda kaldırılmış uygulamaları da içerir. Veritabanlarının ve diğer konteynerlerin
   kalması gerektiğinde `--keep-infrastructure` kullanın.
3. Yeni sürümü açıkça başlatın. Sahip birebir durdurulan nesilleri doğrular,
   geçersiz hale gelmiş kaynak izleyicilerini (source watches) sonlandırır, korunan tanımları günceller
   ve hedef grafiğin dışındaki kayıtları emekliye ayırır. Ardından normal bağımlılık sıralı başlatmayı kabul eder.
   Günlükler (logs), artifaktlar ve altyapı korunur.
4. Her uygulamanın gözlemlenen sürümünü ve sağlığını doğrulayın. Bir denetleyici kesintisinden sonra
   gerçek sahip durumunu inceleyin ve seçilen başlatmayı açıkça yeniden deneyin.
   Soğuk kurtarma aynı SQLite seçimini okur. Önyükleme (boot) ve otomatik devam etme,
   korunan uygulamaları kendi başına asla kaldırmaz.

Geri alma için mevcut yığını durdurun, önceki yapılandırmayı geri yükleyin ve
önceki sürümünü açıkça seçin. Daha önce emekliye ayrılmış kayıtlar
o orijinal mühürlü artifaktlardan oluşturulur. Bayat (stale) bir plan, doğrulanmamış bir süreç çıkışı,
tamamlanmamış bir işlem veya başarısız kalıcı yazma geçişi engeller;
başarılı bir kaldırma olarak değerlendirilmez.

`stoppedStackReconciliation` özelliğini duyuran bir alıcı üzerinde geri alınabilir tek uygulamalı genişletmeler için
`omnitron stack check-release` ve `omnitron stack start` komutları,
(başlatma bağımlılığı veya geçişi olmayan tek bir bağımsız uygulama için) `--infrastructure preserve --add-application <name>` ve
temiz bir şekilde geri dönmek için (`--deployment-review` ile birlikte) `--return-expansion <digest>` seçeneklerini kabul eder.

Böylece ayrı bir geliştirme yığını HMR sağlarken, paylaşılan hizmetler yığını
mühürlü üretici grafiğini koruyabilir. Mevcut karma bir yığını bölmek yine de
o eski yığına ait tüm uygulamaların gözden geçirilmiş tek bir durdurmasını gerektirir. Bu,
uygulama bazında kalıcı genel durdurma veya kaynak seçimi sağlamaz ve
etkilediği paylaşılan hizmetleri gözden geçirmeden tam yığın geçişini güvenli hale getirmez.

### Geliştirme modu ve seçili bir sürüm {#development-mode-and-a-selected-release}

Yerel bir yığın, kayıtlı çalışma ağacını ya da seçili bir sürümü çalıştırabilir.
Yerel bir ana bilgisayar, `cwd` olarak kullanılan bir proje çalışma kopyası ve
`watch: true`, çalışan kodun o çalışma kopyasından geldiği anlamına gelmez. Her
uygulamanın gözlemlenen sürüm kimliğini ve giriş noktasını inceleyin. Paketlenmiş
bir statik web sunucusu Vite çalıştırmaz veya HMR sağlamaz; çalışma kopyasını
düzenlemek o sunucuyu güncelleyemez.

Mevcut kalıcı seçim **tüm yığın** için geçerlidir.
`stack start --working-tree`, tüm uygulamalarının sonraki başlatmalarını
değiştirir ve o yığının gözden geçirilerek durdurulmasını gerektirir.
`project reread` seçili bir sürümü korur. Şu anda çalışma ağacı ile sürüm kodu
arasında uygulama bazında kalıcı bir geçiş yoktur. Bunu taklit etmek için
kurulu bir yükü değiştirmeyin veya bir yürütme sahibi girdisini özel olarak
yeniden tanımlamayın: bu durum seçimi atlar ve kurtarma sırasında kaybolabilir.

Güvenilir bir uygulama bazlı geçiş; başlatma, yeniden okuma ve tanılama
süreçlerinde aynı kalıcı kaynak seçiminin kullanılmasını ve seçilen
uygulamalarla sınırlı bir yürütme sahibi geçişini gerektirir. Diğer süreç
kimliklerini korumalı, bir denetleyici kesintisini atlatmalı ve geri alma için
önceki kaynağı saklamalıdır. Bu sözleşme uygulanıp doğrulanana kadar, paylaşılan
bilimsel hizmetler veya üretim hizmetleri içeren bir yığın bir önyüz düzeltmesi
amacıyla geliştirme moduna geçirilmemelidir.

### Başka bir projeden bir uygulama kullanma {#use-an-application-from-another-project}

Bir tüketici, bağımsız olarak derlenmiş bir üretici sürümünden tek bir
uygulamayı sabitleyebilir. Üretici sürümünün denetleyici sürüm deposunda zaten
mevcut olması gerekir. Kimliğini ve tam `manifestSha256` değerini
`omnitron --json release show <release-id>` komutuyla alın; Console aynı özeti
**Releases → Built with → Manifest SHA-256** altında gösterir. Her iki değeri de
tüketici yapılandırmasına kaydedin:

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

Tüketiciyi olağan `omnitron release build` komutuyla derleyin. Bu komut üretici
kapılarını, arşiv boyutunu ve özetini, dondurulmuş giriş noktasını, paket
kaynağını ve yürütme hedefini denetler. Bu kayıtlara sahip olmayan eski bir arşiv
içe aktarılamaz. Bir tüketici takma adı, kendi yığınındaki uygulama adını
değiştirir; arşivi yeniden derlemez veya üreticinin SDK'sını değiştirmez.
Tüketici, üretici bildiriminin tam baytlarını ve arşivini taşır; dolayısıyla
bağımsız üretici sürümü daha sonra depodan kaldırılsa bile kendi kendine yeterli
kalır. İç içe aktarımlar her üretici referansını ve bağımsız kapı sonuçlarını
korur.

**Releases → Artifacts** bölümünde bir uygulamanın kaynağını genişleterek
üretici deposunu ve işlemesini, SDK işlemesini, hedefini ve bildirim zincirini
görebilirsiniz. CLI metni ve JSON çıktısı da aynı uygulama bazlı köken bilgisini
gösterir. Tüketicinin üst düzey kaynak alanları yine kendi derlemesini tanımlar.
Bunlar kaydedilmiş derleme girdileridir; güncel başlatma gözlemleri
**Deployment state** bölümünde kalır.

İçe aktarılan uygulamalar şu anda doğrulanmış **yerel** sürüm kurulumunu
kullanır. Tüketici sürümünü yukarıda açıklandığı şekilde hazırlayın ve seçin.
Üreticinin Node yürütülebilir dosyası, ABI'si ve platformu yerel yürütme
sahibiyle eşleşmeli, kendi bağdaştırıcısı ve bağımlılıkları arşivin içinde
kalmalıdır. Varsayılan çalışma dizini kurulu pakettir. Açıkça belirtilen bir
`cwd`, harici değiştirilebilir verileri işaret edebilir ancak bir geliştirme
çalışma kopyasından çalışma zamanı kodunu veya bağımlılıklarını yeniden dahil
etmemelidir. Bir `releaseFrom` girdisi aynı zamanda `bootstrap`, `script`,
`releaseEntry`, `releaseRoot` değerlerini geçersiz kılamaz veya bir izleyiciyi
etkinleştiremez.

Hazırlık aşaması, üretici önyüklemesini çalıştırmadan kodu doğrular. Önkoşul ve
topoloji ayrıntıları, bildirimi normal uygulama yaşam döngüsü aracılığıyla
kullanılabilir hale gelene kadar bilinmez; çözümlenemeyen bir içe aktarım açıkça
raporlanır. Seçili bir sürüm değiştirilirken geçiş denetimleri gerçek üretici
paketini ve mevcut geçiş dosyalarını karşılaştırır. Önceki köken bilgisinin
eksik olması veya uygulanmış geçişlerin değişmiş olması güncellemeyi engeller.

İçe aktarılan bir uygulamanın uzak dağıtımı, kaynak sağlama veya kayıt
değişikliklerinden önce reddedilir. Bunun için üretici tarafından yakalanmış
dağıtım bildirimleri ve uyumlu bir uzak yürütme sahibi gerekir; yerel bir içe
aktarım bu yetenekleri kazandırmaz. Daha eski yerel yürütme sahipleri
doğrulanmış paketi çalıştırabilir ancak bir başlatma makbuzu bildirmeyebilir.
Seçili sürüm ve incelenen dosyalar yararlı kanıtlar olmaya devam eder, ancak
hiçbiri doğrulanmış güncel bir süreç kimliği olarak sunulmaz.

### Yerel bir Docker hizmetinde sürüm yapıtı bağlama {#mount-a-release-artifact-in-a-local-docker-service}

Bir ağ geçidi gibi bir hizmetin uygulama yapıtıyla gönderilen dosyalara ihtiyaç
duyması durumunda `infrastructure.artifactVolumes` kullanın. Örneğin bir ağ
geçidi, `web` adlı sabitlenmiş bir uygulamanın `dist/public` dizinini
sunabilir:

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

`web` uygulamasını `apps` içinde bildirin. Dosyalarını ağ geçidi sunuyorsa ve
yığın herhangi bir web süreci başlatmamalıysa `enabled: false` olarak ayarlayın.
Sürüm oluşturucu başvurulan yapıtı dahil eder, bağlama bildirimini denetler ve
bildirilen tüm geçiş programlarını kaydeder. İlk tüketici sürümünü derlemek için
çalışan bir yığın veya mevcut bir tüketici kurulumu gerekmez.

Yığını başlatmadan önce tüketici sürümünü hazırlayın ve seçin. Omnitron kurulu
yükü doğrular ve dizinini `target` konumuna salt okunur olarak bağlar. CLI ve
Console'daki yığın tanılaması, hâlâ seçim bekleyen uygulamayı, hizmeti ve
hedefi adıyla belirtir. Topoloji, yapıtı kurulmadan önce bildirilen hizmeti
gösterebilir.

### Çalışan uygulamanın kökenini okuma {#read-the-executing-applications-origin}

Paketlenmiş bir uygulama, kalıcı çıktısını başlatılması için onaylanan baytlarla
ilişkilendirmek üzere herkese açık `@omnitron-dev/omnitron/runtime` giriş
noktasını kullanabilir. Normal Omnitron önyüklemesi, istekli sağlayıcılar
başlatılmadan önce Titan bağımlılık enjeksiyonu aracılığıyla `RUNTIME_CONTEXT`
değerini sağlar. Bu işlem Titan'ın kendisine Omnitron bağımlılığı eklemez.

`InstalledRuntimeContext` iki açık duruma sahiptir:

| Durum | Anlam | Uygulama davranışı |
| --- | --- | --- |
| `verified` | Derlenmiş giriş noktası, kurulu yük, SDK bağlaması, Node yürütülebilir dosyası ve izin verilen seçenekler özel kurulum makbuzuyla eşleşir. | Üretici ve tüketici kimliğini yeni çıktıyla birlikte kaydedin. |
| `unavailable` | Geliştirme ortamında veya eski bir kurulumda uyumlu bir köken sözleşmesi yoktur. | Bilinmeyen köken bildirin veya bunu gerektiren bir işlemi reddedin. |

Bozuk üst veri, değişmiş bir yük veya uyumsuz bir çalışma zamanı
`RuntimeOriginVerificationError` hatası fırlatır. Bu hatalar hiçbir zaman
kullanılamaz bir bağlama dönüşmez. Doğrulanmış önyükleme alt süreçleri,
derlenmiş modülleri aynı denetlenmiş kurulumdan yüklemelidir. Çalışma ağacı
geliştirmesi olağan yükleme yolunu korur.

Doğrulanmış bağlam `producer` (`ArtifactIdentity`), `consumer`, `entry`,
`payloadSha256`, `executableSha256` ve `observedAt` alanlarını içerir. İçe
aktarılan yapıtlar özgün üreticinin sürümünü, bildirimini, arşivini, proje
işlemesini ve SDK işlemesini korur. Tüketici, seçili sürümü ve uygulama takma
adını ayrı olarak kaydeder. Yerel hazırlık ve uzak makbuz üretimi aynı köken
eşlemesini kullanır. Uyumlu bir yürütme sahibi bir tüketici bağlamasını
doğruladığında, CLI ve Console bu uygulamaları seçili sürüm altında gruplar ve
genişletilmiş kanıtlarda her bir özgün üreticiyi korur. Dolayısıyla tek bir
tüketici sürümü içindeki farklı üreticiler çakışan dağıtımlarla karıştırılmaz.
Eksik veya bozuk tüketici kanıtı hiçbir zaman doğrulanmış bir seçime dönüşmez;
eski başlatma makbuzları özgün anlamlarını korur.
Uzak içe aktarımlar yukarıda açıklanan dağıtım kısıtlamalarına tabi olmaya devam eder.

`ownerAttestation` açıkça `null` değerindedir: başlangıç yükü doğrulaması, bir
süreç sahibi başlatma makbuzu veya çalışan belleğin sürekli doğrulanması
değildir. Daha eski bir yürütme sahibi, başlatma kimliği bildirilmeden
uygulamayı yürütebilir. Uygulama SDK'sı desteklenmeyen yürütme sahibi yetenekleri
ekleyemez.

Tek başına çalışan derlenmiş bir betik için işe başlamadan önce
`verifyInstalledRuntime(new URL(import.meta.url))` çağrısı yapın. Bu, gerçek
betik giriş noktasını doğrular; ortam değişkenleri, bir kaynak çalışma
kopyasının Git HEAD'i ve bir paket sürümü bunun yerine geçemez. Tarayıcı
DTO'ları, dosya sistemi veya süreç API'lerini içe aktarmadan
`@omnitron-dev/omnitron/runtime/identity` modülünden `ArtifactIdentity`,
`assertArtifactIdentity` ve `parseArtifactIdentity` öğelerini kullanabilir.
Ayrıştırma altı kimlik alanını doğrular; bir yapıtı onaylamaz veya çağıranın
doğru üst veri sağladığını kanıtlamaz.

Bir veri toplayıcı için, harici bir akışı açmadan önce bu bağlamla bir veri alım
oturumu işleyin ve bu oturum kimliğini sonraki işleme adımları boyunca koruyun.
Geçmiş satırları veya başka bir üreticinin mesajlarını geçerli toplayıcının
çalışma zamanıyla yeniden etiketlemeyin. Eksik geçmiş kanıtları açıkça belirtin.

### Projeye özgü bir sürümü paketleme {#package-a-project-specific-release}

Bir proje kendi imzalı bildirimini veya yerel yapıtlarını eklediğinde başsız
`@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın. Yeni bir
hazırlama dizinini onaylanmış dosyalarla doldurun, ardından bildiriminizi
eklemeden önce özetleri üretin.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sembolik bağlantıları reddeder. Arşiv yazıcısı ayrıca
bağımlılık grafikleri için dahili göreli bağlantıları destekler, girdileri
sıralar, çalıştırılabilirlik bitlerini korur ve dosya sistemi zaman damgalarını
kaldırır. İki oluşturucu aynı anda tamamlandığında özel oluşturma mevcut bir
sürümü korur.

## Derleme ve inceleme {#build-and-inspect}

Projeyi kaydedin ve `pnpm-lock.yaml` dosyasını commit edin. Seçilen proje commit'i, denetleyicinin (controller) framework'ü nasıl edineceğini belirler.

- **Paket kayıt defteri (registry).** Çalışma alanı içe aktarıcısında (workspace importer) `@omnitron-dev/omnitron` paketini bildirin. Denetleyici, projenin kayıt defteri yapılandırmasını çözümler, özgün arşivleri kilit dosyasındaki SHA-512 özetleriyle karşılaştırır, ortak kaynak commit'lerini doğrular ve kurulu paket dosyalarını kontrol eder. Yanında ayrı bir Omnitron çalışma kopyası (checkout) bulunması gerekmez. Arşivlerin tam bir `gitHead` alanı içermesi gerekir; bu kanıta sahip olmayan eski paketler framework commit'ini doğrulayamaz. Kayıt defteri kimlik bilgileri sürüm manifestine değil, paket yöneticisi yapılandırmasına aittir.
- **Commit edilmiş framework arşivleri.** Bir çalışma alanı, yerel framework tarball arşivlerini Git içinde sabitleyebilir. Tam kaynak commit'ini `--omni-commit <sha>` ile belirtin. Sürüm derleyicisi, seçilen kaynaktan bu commit'i bağımsız olarak derler, paket içeriklerini arşivlerle karşılaştırır, kilit dosyasındaki SHA-512 özetlerini kontrol eder ve kurulu paket dosyalarını doğrular. Herhangi bir barındırma sağlayıcısı veya dal (branch) adı zorunlu değildir. Tüketici proje tarafından yazılmış bir manifest, tek başına paket kaynağını kanıtlayamaz.
- **Bağlı çalışma kopyası (linked checkout).** Framework geliştirme için çalışma alanı bağlantılarını tek bir Omnitron çalışma kopyasına yönlendirin. Denetleyici, bağlı paketleri temiz bir klondan derler. Bağlı ve kayıt defteri kaynaklı framework paketlerinin karıştırılması derlemeyi başarısız kılar.

### Derleme sonucunu okuma {#read-the-build-result}

Saklanan bir manifest paketlemenin tamamlandığı anlamına gelir; sürümün kontrollerden geçtiği anlamına gelmez. CLI ve Console, kaydedilen aynı kapı ve yapıt (artifact) sonuçlarını yorumlar. `release build`, yalnızca kaydedilen her kontrol geçtiğinde ve hiçbir yapıt başarısız olmadığında **0**, başarısız bir kontrol veya yapıt olduğunda **1**, kontroller eksik veya tamamlanmamış olduğunda ise (`--skip-gates`, zaman aşımları ve sonlandırılan kontroller dahil) **2** çıkış koduyla sonlanır. Bir başarısızlık, tamamlanmamış kontrollere göre önceliklidir. Sinyaller ve daha önceki derleme istisnaları kendi olağan sıfır olmayan çıkış kodlarını korur.

Console, başarısız bir derlemeyi başarısız olarak işaretler, ilgili kapı veya yapıt nedenini görüntüler ve tanı koymak için sürüm kimliğini, manifesti, günlükleri ve tekil sonuçları saklar. Başarılı derleme kontrolleri dağıtım için yetki vermez: sürüm seçilirken hedef, kaynak, çalışma zamanı, rol ve yaşam döngüsü kabul (admission) kontrolleri yine de çalıştırılır.

### SDK kaynağı seçme {#choose-an-sdk-source}

Depo konumu ve güven ayrı konulardır. Omnitron, kaynak geçmişini incelemek için bir barındırma sağlayıcısının API'si yerine Git'i kullanır. GitHub, GitLab, özel sunucular, yansılar (mirrors) ve yerel depolar aynı sözleşmeyi kullanır. Resmi paketin deposu, üst verileri tarafından sağlanan bir varsayılandır; bir platform gereksinimi değildir.

Proje varsayılanlarını çalışma alanı `package.json` dosyasındaki mevcut sürüm kapılarının yanında tutun:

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

`repository` gerçek SDK kaynağını seçer. `ref` isteğe bağlıdır: tam bir `refs/heads/...` değeri ilgili commit'in o dala ait olmasını gerektirir; tam bir `refs/tags/...` değeri ise o etiketle eşleşmesini gerektirir. Belirtilmemesi `main` dalını ima etmez. Yapılandırma, seçilen proje commit'inden okunur. Seçim tek bir sırayı izler: derleme geçersiz kılması (override), commit edilmiş `omnitron.framework`, ardından kilitlenmiş framework paketinin depo üst verisi. Depo üst verisi olmayan eski paketler, derleyici paketinin bildirdiği depoyu kullanır. Bağlı geliştirme, açıkça bir kaynak seçilmediği sürece kendi bağlı çalışma kopyasını kullanır. Geçersiz açık yapılandırma, sessizce başka bir kaynak seçmek yerine başarısız olur.

Derleme bazlı kasıtlı bir geçersiz kılma bu seçimin yerini alır:

Console veya RPC aracılığıyla başka bir SDK deposu seçmek ya da boş olmayan herhangi bir ortam değişkeni geçersiz kılması sağlamak, derleme başlamadan önce geçerli bir yönetici oturumu ve kalıcı bir denetim amacı (audit intent) gerektirir. Git, paket yöneticileri veya yorumlayıcılar için kaynak betikleri ve ortam ayarları, denetleyicinin işletim sistemi kullanıcısı olarak kod çalıştırabilir. Denetim kaydı yalnızca ortam değişkeni adlarını saklar, değerlerini asla kaydetmez. Boş bir ortam nesnesi geçersiz kılma sayılmaz. Operatörler, commit edilmiş kaynak ayarlarını ve mevcut denetleyici ortamını kullanarak kayıtlı projeleri derlemeye devam edebilir. Yerel CLI, komutu çağıran işletim sistemi kullanıcısının mevcut erişimiyle çalışır; ortam doğrulaması yine de uygulanır.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Entegrasyonlar ve tarayıcı formları, aynı isteği `@omnitron-dev/omnitron/release-source` modülündeki saf `parseFrameworkSource` işleviyle doğrulayabilir. Bu işlev `FrameworkSource` sözleşmesini döndürür ve bilinmeyen alanları, belirsiz ref değerlerini ve kimlik bilgilerini reddeder; kod çekmez veya derleme izni vermez.

Console derleme iletişim kutusu, aynı seçenekleri **SDK source** altında sunar. Olağan derlemeler için ek alan gerekmez. CLI ve Console, derleme ilerlemesinde seçilen depoyu, ref değerini ve tam commit'i raporlar. Geçersiz kılmalar derleme isteğiyle birlikte kaydedilir ve ortaya çıkan manifest çözümlenen depoyu, tam commit'i ve gerekli ref değerini saklar. Console, geçerli yönetici erişimi olmadığında veya daha eski bir denetleyici destek bildirmediğinde geçersiz kılmaları devre dışı bırakır; bu denetleyiciler önceki kaynak seçimi davranışlarını korur. Kimlik bilgileri Git'in SSH aracısında (agent) veya kimlik bilgisi yardımcısında (credential helper) kalmalıdır; parola veya HTTP belirteci (token) içeren URL'ler, istek günlüğe kaydedilmeden önce reddedilir.

Kayıt defteri indirmeleri, pnpm'in kendi yapılandırmasını, kimlik doğrulamasını ve HTTP istemcisini kullanır. Seçilen temiz çalışma alanı `pnpm-workspace.yaml` ve `.npmrc` dosyalarını sağlar; kullanıcı yapılandırması ise yalnızca kullanıcıya özgü `tokenHelper` komutları dahil olmak üzere kimlik bilgilerini sağlar. Kapsam (scope) kayıt defterleri, TLS ve vekil sunucu (proxy) seçenekleri, dondurulmuş kurulumla (frozen install) aynı öncelik sırasını izler. İndirme doğrulaması asla paket yaşam döngüsü veya `.pnpmfile` kancalarını (hooks) çalıştırmaz. Özgün sıkıştırılmış baytlar, içerikleri paket kimliğini doğrulamadan önce commit edilmiş SHA-512 özetiyle eşleşmelidir.

Denetleyiciyi `GIT_DIR` veya `GIT_OBJECT_DIRECTORY` gibi Git depo/nesne yönlendirmeleri olmadan olağan bir ortamda çalıştırın. Kaynak doğrulama, hangi deponun incelendiğini değiştirebilecekleri için bu geçersiz kılmaları reddeder. Sürüm yürütücüsü ortam değişkeni anahtarlarını devralır. Bir anahtarın kaldırılmasını gerektiren dahili bir kayıt defteri isteği, bir işçi (worker) başlatılmadan önce reddedilir; kısmi bir ortam, yalıtılmış bir işlem ortamı olarak değerlendirilmez. Git kimlik bilgisi yardımcıları ve SSH yapılandırması kullanılabilir kalır.

### Yerel kaynaklardan derleme {#build-from-local-sources}

Kayıtlı projenin yerel Git çalışma kopyası, seçilen commit'ini sağlar; bu yerel girdileri klonlamak için erişilebilir bir proje barındırma hizmeti gerekmez. Commit'i yalnızca derleme makinesinde mevcut olduğunda yerel bir SDK deposunu açıkça kullanın:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Derleyici yine de temiz klonlar oluşturur, dondurulmuş kurulumu ve bildirilen kapıları çalıştırır ve arşiv içeriklerini doğrular. Hazırlanmış bağımlılıklar veya erişilebilir bir kayıt defteri gereklidir; yerel Git seçmek eksik paketleri erişilebilir hale getirmez. Tamamen çevrimdışı bir derleme için önce bu bağımlılıkları ve tüm kapı test verilerini (fixtures) hazırlayın.

Kaynak yayınlanması, derleme zamanında yapılan ayrı bir gözlemdir. Yerel bir depo, uzakta yayınlanmamış olsa bile geçerli bir derleme girdisi olabilir. Bir ağ arızası veya erişilemeyen geçmiş soyu (ancestry), bir commit'in yayınlanmadığının kanıtı değil, **doğrulanmamış** durumudur. Yalnızca önbelleğe alınmış uzak izleme dalları (remote-tracking branches) yayınlanmayı kanıtlamaz. Dağıtım için onaylanmış uzak yayınlamanın gerekip gerekmediğine yığının (stack) `release.requireOnRemote` ilkesi karar verir. Belirtilmediğinde veya `false` olduğunda yayınlanma bir ön koşul değildir; ancak bir sürüm diğer tüm gereksinimleri yine de karşılamalıdır. İçe aktarılan üreticiler (producers) dahil olmak üzere açık bir `true` değeri zorunlu tutulmaya devam eder. Kaynak geçersiz kılmaları kapıları, sağlama toplamı kontrollerini veya bu ilkeyi atlamaz. Bu durumlar hiçbir zaman bir uygulamanın nerede çalıştığını göstermez. Çevrimdışı kullanım ayrıca seçilen kaynakların, bağımlılıkların ve bildirilen kapıların o ortamda mevcut olmasını gerektirir.

Console'da **Releases → Built with** bölümü ve CLI komutu `omnitron release show`, framework kaynağını ve paket sayısını belirtir. Kaydedilen npm sürümlerini ve bütünlük (integrity) özetlerini incelemek için CLI'da `--json` kullanın. Uzak bir yığında, kayıt defteri kaynaklı bir sürüm doğrulanmış bir yürütme sahibi (execution owner) ve uyumlu bir Node hedefi gerektirir. Uygulama SDK'sı, üretici tarafından tanımlanan tam paketlenmiş graf olarak kalır; yürütme sahibinin SDK commit'ini paylaşması gerekmez. Tek başına bir arka uç (backend) yükseltmesi, uygulamaların yönetiminde daha eski bir yürütme sahibini bırakabilir.

Sürüm kabulü (admission), yerel kanıtları kurulumla aynı kayıtlı SSH kimlik bilgileri, ana bilgisayar doğrulaması ve özel Netron uç noktası üzerinden elde eder. Uyumluluğu genel daemon sürümünden çıkarmaz veya bir uygulamanın denetleyicinin SDK'sını kullanmasını zorunlu kılmaz. Mevcut uzak yönetilen sahip yoklaması (managed-owner probe) Linux systemd kurulumlarını destekler; yerel kurulum ise yerel ana bilgisayardaki yerleşik sahibini ve yerel çalıştırılabilir dosyasını doğrular. Değişen bir yürütme sahibi veya denetleyici yetkisi kanıtı geçersiz kılar. Erişilemeyen bir sahip, eksik bir hedef veya bağlı (coupled) bir daemon, herhangi bir geçiş veya uygulama yeniden başlatmasından önce redde yol açar. Belirtilen durumu onarın ve sürüm kontrolünü tekrarlayın; bir derleme damgasını değiştirmek uyumluluk sağlamaz.

Bir derlemeyi yeniden üretmek için `--project-commit` parametresini sabitleyin. Bağlı kaynaklar için `--omni-commit` bir revizyon seçer. Kayıt defteri paketleri için ise arşivleri tarafından zaten sabitlenmiş olan tam commit'i kontrol eder.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>`, o yığının ağ geçidi (gateway) ortamı için statik paketi (bundle) dahil eder. Dağıtım, bir derlemeyi doğrudan bağlayan (mount) eski ağ geçitleri de dahil olmak üzere, çalışan ve durdurulmuş ağ geçitleri tarafından bağlanmış derleme dizinlerini korur. Eksik bir `current-<project>-<stack>` bağlantısı başka bir derlemeyi işaret etmez: özgün bağlama (mount), saklama temizliğinden korunmaya devam eder. Daha yeni bir derleme yayınlandığında mevcut tarayıcı sekmeleri içerik özetli (content-hashed) varlıklarına erişimi sürdürür.

`--keep-source`, başarı sonrasında derleme klonlarını saklar. `--skip-gates`, kapıları çalıştırılmadı olarak kaydeder; bu kapıları gerektiren bir yığın için uygun, doğrulanmış bir sürüm üretmez.

Çalışma alanının mevcut kontrollerini sürüm kapıları olarak çalıştırmak için, bunların betik adlarını çalışma alanı `package.json` dosyasında bildirin. Örneğin, her iki betik de mevcut olduğunda `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` ayarını yapın. Her biri, kapı başına bir zaman sınırı ile (`1..1440` tam dakika; listelenmemiş kapılar varsayılan olarak `120` dakikadır ve her `GateOutcome` `timeoutMs` değerini kaydeder) sırayla `pnpm run` üzerinden çalıştırılır. Bilinmeyen kapı adları veya aralık dışı zaman aşımları hem önizlemeyi (preview) hem de derlemeyi başarısız kılar ve derleyici her kapıdan önce Git ile sabitlenmiş kapı ilkesini ve betik gövdelerini yeniden doğrular. Başarısız olan veya kesintiye uğrayan bir betik, sonraki her kapıyı `not-run` olarak işaretli bırakır. Çalışma alanı başına tek bir kapı tanımı kullanın. Hem bu listeyi (veya `gateTimeoutMinutes` alanını) hem de `scripts/gates.mjs` dosyasını sağlayan bir proje doğrulamada başarısız olur.

Dağıtımdan önce kapı sonuçlarını ve yapıt listesini okuyun. Manifest neyin derlendiğini açıklar; daemon'ın denetim izi (audit trail) ise bir yığının hangi sürümü aldığını açıklar.

## Ne derlendiğini ve ne çalıştığını anlayın {#understand-what-is-built-and-what-is-running}

Bir proje birden fazla yığına (stack) sahiptir. Bir sürüm (release), birkaç yığına dağıtılabilen saklanmış bir derlemedir; onu derlemek veya indirmek hiçbir uygulamayı başlatmaz. Bu gözlemleri birbirinden ayrı tutun:

| Kanıt | Neyi doğrular |
| --- | --- |
| Sürüm manifesti | Kaynak commit'leri, derleme geçitleri (build gates) ve paketlenmiş yapıtlar (artifacts) |
| Mevcut yığın envanteri | Gözlemlenen süreç durumu, uygulama sayıları ve düğüm erişilebilirliği |
| Kaydedilen son dağıtım | O yığın için en son `stack.start` denetim kaydı |
| Kanıtlama (Attestation) | Probların hangi yığında ve hangi saatte neleri ölçtüğü |
| Git yayınlama anlık görüntüsü | Derleme sırasında kaydedilen kaynak yayınlama sonucu; yeni derlemeler bildirilen origin'i sorgular |

Console'da projeyi seçin ve **Releases** bölümünü açın. **Deployment state**, projenin yığınlarını, yerleşimini, çalışan/yapılandırılmış uygulama sayılarını ve kaydedilen son dağıtımı listeler. Aynı görünüm sürüm ve yığın ayrıntılarında da yer alır. Yığın ve sürüm bağlantıları bu görünümleri birbirine bağlar. Yapıt listesi, seçili proje filtresi kapsamında denetleyici (controller) üzerindeki depolamayı sayar; aktif dağıtımların bir sayımı değildir. **High host load**, kontroller tamamlandığında bir derleme sunucusunun beş dakikalık yük ortalamasının CPU çekirdek sayısının üzerinde olmasını kaydeder; geçit (gate) sonuçları ayrı tutulur.

Örneğin, `dev: stopped, Apps 0/6` ve `test: running, Apps 6/6`, yalnızca uzak yığının çalıştığı iki yapılandırılmış yığını tanımlar. `test` yanında görünen geçmiş bir sürüm, sonraki güncellemelerden sonra o süreçlerin hâlâ o derlemeyi kullandığını kanıtlamaz. Güncel süreç sahipleri (owners) doğrulanmış başlatma makbuzları bildirir: sürüm kimliği, orijinal manifest SHA-256 değeri, yapıt SHA-256 değeri, başlatma kimliği ve doğrulama zamanı her süreç gözlemiyle birlikte taşınır. Console, yalnızca gözlemlenen tüm çalışan uygulamalar eksiksiz ve tutarlı başlatma kanıtlarına sahip olduğunda **Launch release verified** durumunu gösterir. Eksik eşler (peers), eski süreç sahipleri, çakışan manifestler ve karma sürümler açıkça belirtilmeye devam eder. Bir makbuz, başlatma sırasında kabul edilen yapıtı tanımlar; belleğe halihazırda yüklenmiş kodu sürekli olarak denetlemez. Başlatma kimliğini asla son denetim kaydından, bir dizin adından veya bir derleme önbelleği işaretçisinden çıkarmaya çalışmayın. Erişilemeyen bir düğüm veya başarısız bir envanter isteği durdurulmuş veya boş olarak değil, bilinmiyor olarak kalır. Başlatma makbuzları düğüme, süreç sahibine ve yerel dosya sistemine güvenir; ele geçirilmiş bir ana bilgisayara veya aynı işletim sistemi kullanıcısı ayrıcalıklarına sahip başka bir sürece karşı imzalanmış uzak kanıtlamalar (remote attestations) değildir.

Süreç sahibi, makbuzdaki `launchId` değerinden bağımsız olarak uygulamanın mevcut `generation` bilgisini de bildirir. Paylaşılan okuyucu, süreç sahibi bir nesil (generation) sağladığında bunların eşleşmesini gerektirir. Bu durum, tek bir ana PID'si olmayan iş parçacığı çalışanlarını (thread workers), süreç havuzlarını ve yalnızca çalışanlardan (worker-only) oluşan uygulamaları kapsar; `pid: null` böyle bir uygulamanın durduğu anlamına gelmez. Bir alt sürecin değiştirilmesi mevcut makbuzu geçersiz kılar. Kurulu uygulamalar için otomatik değiştirme, yeni süreç oluşturmadan (spawning) önce orijinal yürütülebilir dosya ve yükleyici ortamı doğrulamasını tekrarlar. Üyelik oturduktan sonra süreç sahibi kurulu sürümü yeniden kontrol eder ve yalnızca bu kontrol boyunca gözlemlenen kesin, canlı gözetleyici (supervisor) alt süreçlerini ve havuz çalışanlarını onaylar. Değiştirilmiş bir dosya, başarısız kabul, eksik çalışan veya eşzamanlı durdurma, nedeni açıkça **unreported** olarak tutar. Bu nedenle normal çalışan yenilenmesi (recycling), tüm uygulamayı yeniden başlatmadan doğrulanmış bir makbuzu yeniden kazanabilir. Kısmen tamamlanmış bir yeniden boyutlandırma gerçek üyeleri onaylayabilir; hazır olma durumu (readiness) ve istenen çalışan sayısı ayrı gözlemler olarak kalır.

Eski veya hatalı biçimlendirilmiş bir nesil pozitif bir PID ile kurtarılamaz. Nesil bilgisi olmayan daha eski süreç sahipleri PID tabanlı okumalarını korur; ana PID'si olmayan uygulamalar ise güncel bir süreç sahibi başlatmalarını gözlemleyebilene kadar **unreported** kalır. Tek başına bir arka uç (backend) güncellemesi bu eksik kanıtı üretemez. Dağıtık yığınlar için her fiziksel replika kendi nesil ve makbuz bilgisini taşır; toplu (aggregate) bir satır hiçbir zaman erişilemeyen bir replikanın yerini tutmaz.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Bu salt okunur komut Console ile aynı modeli kullanır. Çıkış kodu `0`, mevcut gözlemlerin raporu çözümlediği anlamına gelir; `2`, bildirilmemiş mevcut sürüm veya erişilemeyen geçmiş/envanter dahil eksik kanıt anlamına gelir; `1` ise komut hatası anlamına gelir. JSON çıktısı `inventory`, `history` ve yığın başına `runningRelease` alanlarını ayırır. Daha eski `list` ve `show` JSON çıktıları uyumluluk için `deployedOn` alanını korur ve anlamını `deploymentEvidence: "audit-history"` ile tanımlar.

Başlatma kanıtı eksik olduğunda veya bir kurulum değişmiş olabileceğinde, yığının Deployment state satırındaki **Inspect installed files** seçeneğini veya CLI'da `--inspect-installed` bayrağını kullanın. Bu, görüntüleyicilerin (viewers) kullanımına sunulan açık, salt okunur bir işlemdir; durum yoklaması (polling) sırasında asla çalışmaz ve uygulamaları asla yeniden başlatmaz. Düğüm, okuma işlemini süreç, başlangıç zamanı ve giriş noktasına ilişkin güncel süreç sahibi gözlemlerine bağlar; ardından saklanan arşivlerin ve mevcut önyüklemenin (bootstrap) özetini (hash) hesaplar. Denetleyici, arşiv SHA-256 değerini **ve bayt sayısını** eşleşen her proje manifesti ile karşılaştırır.

Sonuç, saklanan bir temel sürümü kurulu değişikliklerden ayırır. Değiştirilmiş bir önyükleme (bootstrap) veya bildirilen farklı bir çerçeve (framework) derlemesi **modified** olarak işaretlenir. Yeniden kullanılan yapıtlar birden fazla sürümle eşleşebilir: tüm adaylar belirsiz (ambiguous) olarak görünür kalır. Dondurulmuş kurulumlarda `InstalledArtifactObservation`, yalnızca pozitif saklama ipuçları olarak (`changed-during-inspection` durumunda temizlenen, özel v2 makbuzundan gelen `{ releaseId, manifestSha256 }` biçiminde) en fazla iki adet `retentionPins` taşıyabilir — bu asla yüklenmiş kodun kanıtı değildir ve sabitlenmemiş sürümleri silmek için izin anlamına gelmez. Eşleşen bir önyükleme yalnızca kısmi bir kurulum kontrolüdür; diğer dosyalar ve belleğe yüklenmiş içerik doğrulanmış olmaz. Disk gözlemleri asla başlatma makbuzu oluşturmaz. Eksik arşivler, desteklenmeyen düğüm arka uçları, erişilemeyen derleme damgaları, katalog hataları ve inceleme sırasındaki değişiklikler yanlış bir eşleşmeye dönüşmek yerine açıkça raporlanır. JSON, `runningRelease` alanını değiştirmeden ayrı bir `installed` koleksiyonu ekler; değişiklikler, belirsizlik veya tamamlanmamış inceleme de çıkış kodu `2` ile sonuçlanır.

İnceleme sınırlandırılmıştır: düğüm başına bir tarama, en fazla 32 uygulama tanıtıcısı (handle), kurulum başına sekiz arşiv, arşiv başına 512 MiB ve düğüm başına 2 GiB arşiv girdisi. Arşiv alt süreçlerinin on saniyelik zaman sınırı ve sınırlı çıktısı vardır; düğümün disk çalışması için 45 saniyelik bir zaman sınırı uygulanır. Bir yığın, dört eşzamanlı istekle en fazla 16 düğümü inceler ve zaman bütçesi nedeniyle hariç tutulan düğümleri raporlar. Daha büyük kurulumlar veya eksik kaynaklar ayrı bir bütünlük araştırması gerektirir. Görüntüleyiciden hiçbir dosya yolu, ortam değişkeni veya arşiv içeriği kabul edilmez.

Nötr **History: test** etiketi kaydedilmiş bir dağıtım anlamına gelir. **Git: publication recorded**, manifestin pozitif bir kaynak yayınlama sonucu kaydettiği anlamına gelir. **Git: unpublished source**, açıkça yerel olan bir kaynak da dahil olmak üzere negatif bir sonuç kaydettiği anlamına gelir. **Git: unverified**, derleyicinin (builder) yayınlamayı doğrulayamadığı anlamına gelir. Bu etiketler kaynak kanıtını tanımlar; localhost üzerinde yürütmeyi, yapıt deposu yükleme durumunu veya bir Git sunucusunun mevcut erişilebilirliğini ifade etmez.

Yeni derlemeler, bildirilen origin'in mevcut dallarını (branches) ve etiketlerini (tags) sorgular. Tek başına önbelleğe alınmış uzak referanslar yayınlamayı doğrulayamaz. Daha eski manifestler, kendi derleyicilerinin yaptığı daha zayıf uzak izleme (remote-tracking) gözlemini korur; Console'u yükseltmek bu makbuzları güçlendirmez veya yeniden yazmaz. Yeni gözlemi elde etmek için yeniden derleyin. Mevcut `requireOnRemote` yığın politikası kaydedilen sonucu değerlendirmeye devam eder; böylece bir yükseltme sabitlenmiş sürümleri veya geri almayı (rollback) sessizce geçersiz kılmaz.

İçe aktarılan yapılandırmalar kendi çalışma zamanı ad alanlarını (runtime namespace) korur. Dağıtım durumu bu ad alanını kurallı (canonical) proje/yığın ile birleştirir ve en yeni kaydı seçer. Çakışan kayıtlar veya geçersiz zaman damgaları açık bir belirsizlik olarak kalır; ek bir proje kaydı gerekmez.

Tarayıcı güvenli `@omnitron-dev/omnitron/release-reading` giriş noktası, diğer istemciler için `isGitOid`, `readReleaseDeploymentState`, `stackDeploymentHistory` ve `readSourcePublication` öğelerini dışa aktarır. Herhangi bir kaynak sağlama, başlatma, durdurma veya dağıtım yapmadan mevcut yığın ve denetim API'lerini birleştirir; `preparationFromRun` ve `deploymentConfirmed`, adımları `remoteOutcome === 'unconfirmed'` bildiren yayımlayıcı (issuer) veya dağıtım çalıştırmalarını reddeder.

## Bağımlılık kimliği {#dependency-identity}

Yerel SDK geliştirme için, yönetilen pnpm kancasını (hook) yüklemek veya yükseltmek üzere `omnitron sdk init` komutunu çalıştırın. Göreli `file:` ve `link:` geçersiz kılmaları (overrides), geçişli (transitive) bağımlılıklar dahil olmak üzere geliştirme profilinde tüketici çalışma alanından çözümlenir. Yayımlanmış paketler için `omnitron sdk registry` veya depoya işlenmiş (committed) arşivler için `omnitron sdk vendored` komutunu kullanın.

Yerel paket demeti (bundle), çalışma alanı paketlerini ve yerel `file:` arşiv geçersiz kılmalarını taşır. Etkin geçersiz kılmaları pnpm'den ister, her arşivin paket adını doğrular ve sürümü ile SHA-256 değerini `BUNDLE.json` dosyasına kaydeder. Hedef ortam aynı baytları kurar. Eksik bir arşiv veya kaynak çalışma alanı dışındaki bir arşiv, yayımlanmış paketi sessizce seçmek yerine derlemeyi başarısız kılar. Paket demeti tamamlanmadan önce kopya yeniden doğrulanır; paketleme sırasında bir arşivin değiştirilmesi derlemeyi başarısızlığa uğratır. Arşiv içerikleri, çözümleme yapılandırması ve kilit dosyaları (lockfiles), aynı sürümle değiştirmeler dahil olmak üzere uygulama derleme önbelleğine de katılır.

Doğrudan bağımlılıklar ve isteğe bağlı bağımlılıklar, geçişli tüketicilerle aynı geçersiz kılmayı kullanır. Kayıt defteri (registry) sürüm geçersiz kılmaları da korunur. Platforma özgü ikili dosyalar hedefte kurulur; bir macOS `node_modules` ağacı asla Linux'a kopyalanmaz. Bir bağımlılığı npm'e yayımladıktan sonra sürümünü ve kilit dosyasını güncelleyin, yerel arşiv geçersiz kılmasını kaldırın ve dağıtımdan önce temiz bir kurulumu doğrulayın.

### Kayıt defterinden bir bağımlılığı doğrulama {#promoting-a-dependency-from-npm}

Koordineli bir Xec veya Kysera sürümü için her tam sürümü yayıncının kaydettiği SHA-512 değeriyle karşılaştırın. Kabul edilen bir yükleme, bir dağıtım etiketi (dist-tag) ve indirilebilir bir tarball farklı zamanlarda görünür hale gelebilir. Kurulumla aynı dizini (index) kullanmak için temiz bir önbellekten paket adı ve tam sürüm ile indirme yapın. npm yüklemeyi kabul ettikten sonra bu okuma `ETARGET` döndürürse, orijinal makbuzu saklayın ve kayıt defteri dizini güncellendikçe okumayı yeniden deneyin.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

İndirilen baytların SHA-512 değerini hem kayıt defteri bütünlüğü (registry integrity) hem de hazırlık makbuzu ile karşılaştırın (Omnitron 0.4.49, Xec `0.13.11` ve Kysera `0.10.8` sürümlerini sabitler). Tüm grup eşleştiğinde manifestleri ve kilit dosyasını birlikte güncelleyin. Herhangi bir minimum sürüm yaşı (minimum-release-age) istisnasını tam ve doğrulanmış bir paket sürümüyle sınırlı tutun. Aynı Node yürütülebilir dosyası, pnpm sürümü ve hedefiyle iki ayrı temiz kopyadan (clean checkout) iki derleme çalıştırın. Çalışma zamanını, uygulama arşivlerini ve statik varlıkları karşılaştırın, ardından ortaya çıkan arşivlerin hedef çalışma zamanına kabulünü test edin. Canlı sürüm kayıtları orijinal özetlerine (digests) atıfta bulunmaya devam eder.

### Uzak bir aktarımı izleme {#following-a-remote-transfer}

Proje çalışma alanında **Deployments** bölümünü açın veya `omnitron --json stack progress <project> [stack]` komutunu çalıştırın. Her uzak yığın başlatma işlemi, düğümleri genelindeki kaynak sağlama ve teslimat için tek bir işlem kimliği atar. Bu kimliği, zaman damgasını veya seçili sürümü kopyalamak için **Transfer details** bölümünü genişletin. Bir ana bilgisayarı ve bir uygulama adını paylaşan iki yığının ayrı gözlemleri vardır. Her yığın, düğüm ve uygulama için en son rapor denetleyici belleğinde tutulur. Daha eski bir denetleyici, çalışma alanı kimliği olmayan raporlar sağlayabilir; Console bunları açık bir denetim (control) arkasında tutar. Kaydedilen başlatmalar için **Audit** bölümünü, bir sürecin hangi yapıtı yüklediğine dair kanıtlar için ise **Releases** bölümünü kullanın.

## Bağlı kaynak checkout'larını doğrulama {#validate-linked-source-checkouts}

Geliştirme uygulamaları kardeş bir Omnitron checkout'unu paylaşabilir. Sürüm
derleyicisi, sabitlenmiş commit'lerin temiz klonlarıyla bu göreli düzeni yeniden
oluşturur. Uygulama araçları yalnızca Node'a yönelik
`@omnitron-dev/omnitron/source-layout` giriş noktası üzerinden aynı doğrulamayı
kullanabilir:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planlayıcı birden fazla harici kaynak kökünü, çalışma alanı (workspace) dışı
hedefleri ve yalıtılmış derleme dizininin dışına çıkan düzenleri reddeder.
Araçlar ayrıca kurulu bağlantıların ve paket bildirimlerinin (manifest) mevcut
olduğunu da denetlemelidir. Yayımlanmış bağımlılıklar için kardeş checkout
düzeni gerekmez. Bu doğrulamayı izin verilen bir bağlantı sayısıyla değiştirmeyin:
yeni bir framework modülü eklemek, bir düzenin yeniden üretilebilir olup olmadığını
değiştirmez.

İlk kapsamlı (scoped) kayıt defteri geçişi sırasında yamalı bir önceki kilit
dosyasını (lockfile) doğrularken `@omnitron-dev/omnitron/source-layout` ayrıca
`previousPrismLayout(lockfile, selector, digest)` işlevini de dışa aktarır
(tam bir `'@omnitron-dev/prism@<semver>'` seçicisi ve kilit dosyasının
`patchedDependencies` alanıyla her Prism anlık görüntüsünün `patch_hash`
değeriyle eşleşen 64 onaltılık karakterli bir SHA-256 özeti gerektirir).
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

## Dağıtılan sistemi doğrulama {#verify-the-deployed-system}

Bir doğrulama kaydı (attestation), yoklamaların (probe) adlandırılmış bir yığın
üzerindeki bir sürüm hakkında ölçtüklerini kaydeder. Tek başına derleme başarısı,
dağıtılan uygulamanın çalıştığını kanıtlamaz.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node`, sürümün kendi yoklamalarını yığının düğümünde hazırlar ve bunları
dağıtım kiralaması (deployment lease) altında çalıştırır. Yoklama uygulamasını
proje sağlar. Arka plan servisi (daemon), sonuçları ve yoklama kaynaklarının
köken bilgisini (provenance) kaydeder.

Bunun yerine önceden toplanmış bir sonucu göndermek için:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Tek bir girdi modu kullanın: `--on-node` veya `--from`. Arka plan servisi,
doğrulama kaydının güncelliğini dağıtım geçmişine göre denetler. Kaydedilen bir
yoklama başarısızlığı başarısızlık olarak kalır; sonucu saklamak onu geçen bir
kapıya dönüştürmez.

## Bir sürümü makineler arasında taşıma {#move-a-release-between-machines}

Arka plan servisi yapılandırmasında `releaseStore` ayarını yapılandırın ve
kimlik bilgisini kasada (vault) tutun. Aktarım komutları yapıt deposunu kullanır:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Bir çekme (`pull`) işlemi, alınan sürümü yerel olarak kullanılabilir hale
getirmeden önce denetler. `--root <dir>` yerel sürüm kökünü değiştirir.
`push --repair`, bir deponun hasarlı olduğu tespit edildiğinde nesneleri yeniden
yazar; bu açık bir onarım işlemidir.

### Derleme düğümünde özel S3 {#private-s3-on-a-build-node}

Tek bir S3 paketi (bucket) farklı makinelerdeki derleyicilere hizmet verebilir. Derleyiciler doğrudan erişebildiğinde HTTPS uç noktasını kullanın. Geri döngüye (loopback) bağlı bir MinIO hizmeti için depolama ana bilgisayarındaki derleyiciyi yerel uç noktasıyla yapılandırın. Diğer derleyicilerde, arka plan servisi yapılandırmasına aynı pakete giden bir SSH rotası ekleyin. Omnitron, her aktarım için özel bir yönlendirme soketi açmak amacıyla Xec kullanır. CLI, derleme işleri ve Console aynı yapılandırmayı kullanır.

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

SSH hizmet hesabının yalnızca bildirilen sayısal geri döngü adresine ve bağlantı noktasına yerel yönlendirme (local forwarding) yapması gerekir. Anahtarını yalnızca bu hedefle sınırlandırın. Kabuk oturumlarını, aracı yönlendirmeyi (agent forwarding), PTY'leri ve uzak yönlendirmeyi (remote forwarding) devre dışı bırakın. Şifreli bir özel anahtar, `ssh.passphrase` içinde bir kasa girdisini adlandırabilir. Rotayı etkinleştirmeden önce SSH sunucusunun parmak izini düğüm kaydı veya başka bir güvenilir kanal üzerinden doğrulayın. S3 anahtarı erişimi bağımsız olarak denetler. Bir yazıcının kapsamını kendi projesinin nesneleriyle sınırlayın ve okuyuculara yalnızca doğrulanmış sürümleri getirmek için gereken erişimi verin.

Yapılandırılan hedefi görmek için `omnitron release preflight` komutunu çalıştırın veya **Releases → Build a release** bölümünü açın. Bu inceleme yapılandırmayı okur. Gerçek teslimatı doğrulamak için denetlenmiş bir sürümü yayımlayın, başka bir ana bilgisayarda çekin ve dizin SHA-256 değerini karşılaştırın. Kapalı bir SSH rotası aktarımı iptal eder. İşlemi tekrarlamak S3 dizinini denetler. Rota yapılandırılmadığı sürece farklı makinelerdeki geri döngü uç noktaları ayrı hizmetlere işaret eder. İsteğe bağlı SSH yapılandırmasını kullanıma sunmadan veya paylaşılan bir pakete biçim 2 (format 2) dizinleri yazmadan önce katılımcı tüm istemcileri yükseltin.

Paylaşılan bir depo için, her projenin ön ekine (prefix) özel bağımsız yazıcı kimlik bilgileri ve tüketicilerine salt okunur kimlik bilgileri verin. Yazıcılara kendi proje nesneleri üzerinde koşullu PUT ve GET yetkisi tanımlayın. Yönetici kimliğini depolama ana bilgisayarında tutun. Bir çalışma profili atamadan önce erişimi yapay bir sürümle doğrulayın. Bir okuyucu yazamıyor olmalı, bir derleyici başka bir projenin ön ekine yazamıyor olmalı ve bilinen bir dizin için anonim GET isteği başarısız olmalıdır. Katılımcı her ana bilgisayarda yapılan bir çekme işleminden ve kesintiye uğrayan bir aktarımdan sonra gerçek dizin özetini ve arşiv baytlarını karşılaştırın.

Yalnızca yönlendirme amaçlı bir OpenSSH hesabı `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` ve `MaxSessions 0` ayarlarını kullanabilir. Bu hesap için Unix soketi ve ters yönlendirmeyi, aracı yönlendirmeyi, X11'i ve PTY atamasını devre dışı bırakın. Her düğüm için ayrı bir anahtar düzenleyin ve yetkili açık anahtarları hesap tarafından okunabilir hale getirin. Etkin `sshd -T -C` ilkesini onaylayın ve hem izin verilen hem de reddedilen bir hedefle test edin. SSH kimlik bilgilerini ve S3 kimlik bilgilerini ilgili düğüm kasalarında saklayın.

S3 sunucusunun koşullu yazma uyumluluğunun yanı sıra güvenlik desteğini de denetleyin. Eylül 2025 tarihli arşivlenmiş MinIO Community görüntüsü, satıcı güvenlik bildiriminde belgelenen koşullar altında sahte imzasız altbilgi (unsigned-trailer) yazmalarını kabul etmektedir. Yalıtılmış bir paket ve özel bir ağ, istek imzasını doğrulamaz. [MinIO güvenlik bildirimi](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Kurtarılabilir yapıtları saklama {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

`--yes` olmadan budama (`prune`) komutu neleri kaldıracağını raporlar. RPC
üzerinden (`OmnitronRelease.prune`) ve Console'daki **Releases → Prune**
bölümünde silme işlemi, önizleme tarafından döndürülen 64 karakterli onaltılık
`review` özetini gerektirir (eski `apply: true` reddedilir) ve proje bazlı
kapsamlandırmayı destekler. Uygulanan budama, en son dağıtım kayıtları ve etkin
yığın seçimleri (`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease` ve çalışan ya da tüketici kanıtları)
tarafından adlandırılan sürümleri korur. Bu geçmişe ulaşılamıyorsa veya kayıtlı
bir sürümün kimliği yoksa, normal uygulamalı budama işlemi reddeder. Bu koruma
mevcut süreç kimliğini doğrulamaz; silme işleminden önce kurtarma yapıtlarını
açıkça saklayın ve bant dışı (out-of-band) dağıtımları inceleyin.

Bir yapıtı saklamak kurtarmanın yalnızca bir parçasıdır. Önceki bir uygulama
mevcut şemayla hâlâ uyumlu olmalıdır. Bkz.
[Üretim hazırlığı](../deployment/production-readiness.md).

### Onay sonrası arşivlerin kullanımdan kaldırılması {#post-confirmation-archive-retirement}

Denetleyicinin varsayılan arka plan servisine özel sürüm deposunda (`OMNITRON_RELEASES_DIR`
ayarlandığında, derlemeler çalışırken veya kuyrukta beklerken, denetim (audit)
kullanılamadığında ya da herhangi bir yığında tamamlanmamış işlemler, eksik
yerleşim kanıtı veya onaylanmamış uygulama sürümleri bulunduğunda atlanır), yeni
bir onaylanmış dağıtım veya devir işlemi, başvurulmayan eski uygulama arşivlerini
otomatik olarak kullanımdan kaldırır:

- **Korunan kümeler:** fiziksel proje başına (`project` + `omni` kimliği) en yeni
  5 eksiksiz derlemeyi, etkin yığın seçimlerini, başlatma onaylarını, etkin dağıtım
  hedeflerini ve geri alma (rollback) sürümlerini, çalışan/tüketici sürümlerini,
  içe aktarılan üretici zincirlerini, `src/` içeren checkout'ları ve etkin
  `files:job:*` aktarımlarını korur.
- **Tüketilen yetki serbest bırakma:** tüketilmiş bir Files yayımlama yetkisini
  (grant) yalnızca kesintisiz onaylanmış bir dağıtım zincirinde geriye doğru en az
  iki onaylanmış değişim (`depth >= 2`, geri almayı koruyarak) yürüdükten ve
  tamamlanmış tek aktarım işini fiziksel sürüm dizini inode'u ile doğruladıktan
  sonra serbest bırakır.
- **Atomik ayırma ve alıcı geri kazanımı:** SQLite yazıcı kilidi altında
  sahipliği yeniden denetler, `<release>/artifacts` dizinini atomik olarak
  `<release>/.retired-artifacts` şeklinde yeniden adlandırır ve yalnızca
  doğrulanmış `.tar.gz` arşivlerinin bağlantısını kaldırır (doğrulanmamış baytları
  silmek yerine hasarlı veya eksik arşivleri yalıtır). Sürüm dizini, `statics/`
  ağ geçidi yolları, `manifest.json` ve hazırlık günlükleri bozulmadan kalır;
  kurulu çalışan (worker) ağaçlarına dokunulmaz; kullanımdan kaldırılan sürümler
  dağıtılabilir listelerden çıkar (`loadRelease`, `'The release archives have been
  retired'` hatasıyla reddeder) ve sonuç `release.retention.archived` veya
  `release.retention.deferred` olarak denetim kaydına (audit) işlenir.
  Onaylanmış denetleyici yükseltmesi eski bir arşivi yerel olarak kullanımdan
  kaldırdıktan sonra denetleyici, (`OMNITRON_RELEASES_DIR` ayarlanmamışsa) boşta
  bekleyen alıcı ikincil düğümlere de `OmnitronFileNode.confirmArchiveRetirement`
  aracılığıyla bildirim göndererek doğrulanmış eski sürüm arşivlerini ve durduğu
  kanıtlanmış kurulum ağaçlarını `O_NOFOLLOW` tanımlayıcı taramalarıyla güvenli
  biçimde ayırıp kaldırmalarını sağlar (`release.retention.recipient-archived`
  veya `release.retention.recipient-deferred` olarak denetim kaydına işler) ve
  sonraki onaylanmış başlatmalarda en eski en fazla 4 ertelenmiş alıcı temizliğini
  yeniden ziyaret eder.

## Proje aracı entegrasyonu {#project-tool-integration}

Uygulamaya özgü yoklamalar ve hesap araçları uygulama deposuna aittir. Omnitron
düğüm aktarımını, dağıtım koordinasyonunu ve kapsayıcı (container) adreslerini sağlar.

Kapsayıcı ortamı `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` ve
`<PROJECT>_GATEWAY_CONTAINER` değişkenlerini kullanır. Ad alanı, noktalama
işaretleri alt çizgiyle değiştirilmiş ve büyük harfe çevrilmiş kayıtlı proje
adından gelir. Değerler yığının gerçek kapsayıcı ön ekini kullanır. Bu nedenle
`sample` adlı bir proje, kapsayıcıları özel bir ön ek kullansa bile
`SAMPLE_PG_CONTAINER` değişkenini alır.

Bu sözleşme, özel bir uygulamanın kimliğini framework'ün parçası haline
getirmeden bir entegrasyon test ortamı olarak kalmasını sağlar.

Operatör tarafındaki TypeScript araçları `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` ve
`StackInfrastructureManager` öğelerini `@omnitron-dev/omnitron/operations`
modülünden içe aktarabilir. Bu bir sunucu/CLI giriş noktasıdır: tarayıcı
paketlerinden (bundle) uzak tutun ve arka plan servisinin aktarım kimlik
bilgilerini kendi kasasında saklamasına izin verin. Dağıtımları çalıştırmak ve
izlemek için arayüz olarak standart CLI ve Console ardışık düzenleri (pipeline)
kullanılmaya devam eder.

### Dağıtım makbuzunu doğrulama {#deployment-target}

Bir Pipeline, bir derlemeyi hazırladıktan sonra başarıyla tamamlanabilir.
Amaçlanan uygulamayı da etkinleştirip etkinleştirmediğini anlamak için kayıtlı
hedefi ve yürütme makbuzunu ayrı ayrı denetleyin.
`@omnitron-dev/omnitron/deployment-target` içindeki yardımcılar üç soruyu yanıtlar.

| Soru | Denetim |
| --- | --- |
| Bu amaçlanan rota mı? | `registeredDeploymentTarget`, yeniden deneme veya bağımlılık olmaksızın tek bir koşulsuz Xec adımından `OMNITRON_DEPLOYMENT_TARGET` değerini okur. Hedef; proje, yığın, düğüm kimliği, operatör commit'i, revizyon ve yapıt özetini bağlar. Düğüm, adımla eşleşmelidir. |
| Bu gözden geçirilmiş istek miydi? | `matchesDeploymentRequest`, çalıştırma ve Pipeline kimliklerini, beklenen tanım revizyonunu, hedefi ve isteğe bağlı inceleme (review) özetini karşılaştırır. Parametreli bir çalıştırma nitelik kazanamaz. |
| Etkinleştirme bildirdi mi? | `deploymentConfirmed`, çalıştırma ve tek Xec adımı için başarı, sıfır çıkış kodu ve yalnızca `status: "confirmed"` ile eşleşen `deployment` değerini içeren bir son JSON satırı gerektirir. |

Kapsamlı keşfin ilk iki sonucunda `checkedDeploymentCatalog` kullanın. Bu işlev,
kapsamı yok sayan eski denetleyicilerden gelen ilgisiz satırları reddeder.
Kayıtlı bir rota hiçbir yetki vermez. Mevcut süreç durumu için
[çalışan sürüm](#understand-what-is-built-and-what-is-running) bölümünü izleyin.

## Komut referansı {#command-reference}

| Komut | Amaç |
| --- | --- |
| `omnitron release build <project>` | Sabitlenmiş proje ve çalışma zamanı commit'lerini derle |
| `omnitron release list` | Denetleyici yapıtlarını ve kayıtlı dağıtım geçmişini listele |
| `omnitron release status <project>` | Yığın yerleşimini, süreç durumunu ve ayrı dağıtım geçmişini gözlemle |
| `omnitron release show <id>` | Commit'leri, kapıları ve yapıtları incele |
| `omnitron release attest <id>` | Bir yığın için yoklama sonuçlarını kaydet |
| `omnitron release push <id>` | Yapılandırılan yapıt deposuna yükle |
| `omnitron release pull <id>` | Depolanan bir sürümü getir ve doğrula |
| `omnitron release prune` | Saklama ilkesini önizle veya uygula |

Bir komutun tüm seçenek kümesi için `--help` kullanın.

## Çalışan sürüme zarar vermeden hazırlık yapma {#prepare-without-damaging-the-running-release}

Uzak uygulama kurulumu, paket sürümü ve artefakt özetiyle tanımlanan ayrı bir dizin kullanır. Bir paket sürümünü yeniden kurmak o anda çalışan dizini temizlemez. Önceden hazırlanmış bir uzak yayını yeniden açmak, kayıtlı uygulama yollarını (hem birincil `directory`/`treeSha256` hem de yönetilen devir için `requestDirectory`/`requestTreeSha256` ile `installationDigest`) yeniden kullanır ve herhangi bir uygulamayı dışa aktarmadan veya ona dokunmadan **önce** tüm dizini, hesabı ve çift eşlemesini doğrular — ek UUID çakışma dizinleri ayırmak yerine değişmiş bir çifti veya dizin uyuşmazlığını reddeder. Başarısız bir aktarım, arşiv doğrulaması veya hedef kontrolü mevcut uygulama dosyalarını yerinde bırakır. Denetimli sürümler varışta hiçbir zaman paket kurmaz. Açık eski geliştirme paketi yolunun ayrı kurulum ve motor kontrolleri vardır; reddedilmiş bir denetimli sürüm için geri dönüş yolu değildir.

Kurulum makbuzu; değiştirilmemiş uygulama SDK'sını ve yükünü, üretici ve tüketici kimliklerini, tam yürütme hedefini ve fiziksel sahip bağlamasını kaydeder. Başka bir sahibin makbuzunun yeniden kullanılması, SDK baytları eşleşse bile reddedilir. Hazırlık aşaması bir uygulama modülünü değerlendirmez. Kurulu bir girdi, önyükleme içebakışı veya betik yürütülmesinden önce makbuz kontrolünden geçmelidir; eksik veya değiştirilmiş bir makbuz onu sessizce bir geliştirme uygulamasına dönüştüremez.

Her düğüm için, yeni önyükleme tanımları yayınlanmadan önce seçilen tüm artefaktların başarıyla kurulması ve geçiş işlemlerini tamamlaması gerekir. Bir hazırlık başarısız olursa, o düğümdeki hiçbir aday etkinleştirilmez. Daha önceki başarılı geçişler halihazırda onaylanmış olabilir: bu, uygulama veritabanları genelinde tek bir işlem değildir. Geriye dönük uyumlu şema değişiklikleri ve doğrulanmış veritabanı yedekleri kullanın.

Yayınlama işlemi, seçili dağıtımın dışındaki uygulamaların tanımlarını korur, kancalarını muhafaza ederek açık konak yükseltme sözleşmesinin sürüm yollarını günceller ve özel önyükleme dosyalarını atomik dosya değişimiyle yazar. Düğüm üzerindeki özel bir kayıt anlık görüntüsü, bir yayınlama/kayıt hatasının ardından önceki yapılandırmanın geri yüklenmesini destekler. Çok dosyalı bir yayınlama kesintiye uğrayabilir; konak yükseltme ön kontrolü tutarsız yapılandırmayı reddeder. Yapılandırmanın geri yüklenmesi tek başına çalışan süreçlerin geri alındığını kanıtlamaz; uygulama sağlığını ve dağıtım sonucunu inceleyin.

### Çalışan çalışma kopyasının ilerisinden derleme {#published-source}

Temiz bir kayıtlı çalışma kopyasının A revizyonunda kalması gerekirken yayınlanan dalının B revizyonu için hazır olduğunu varsayalım. Tek bir `xec update stack-auto` işlemi için, ayrı bir özel politikada `builder` altına bir `publishedSource` nesnesi yerleştirin. Bu nesne tam olarak üç alan alır.

| Alan | Gerekli kanıt |
| --- | --- |
| `localCommit` | A'nın tam SHA değeri. Kontrol edilen dal, yerel dal referansı ve HEAD birbiriyle uyuşmalıdır. |
| `commit` | A'dan türetilmiş farklı bir commit olan B'nin tam SHA değeri. Hem yerel uzak-izleme referansı hem de uzak depo tarafından duyurulan dal B'yi göstermelidir. |
| `remoteSha256` | Sonda yeni satır karakteri olmadan onaylanmış fetch URL'sinin küçük harfli SHA-256 özeti. Uzak deponun tek bir fetch URL'sine ve onunla özdeş tek bir push URL'sine sahip olması gerekir. |

Yayıncı, kayıtlı çalışma kopyasını ve bağımlılıklarını yerinde bırakarak doğrulanan izleme referansından temiz bir anlık görüntü derler. Gönderim öncesinde revizyonlardan birinde veya uzak depoda yapılan bir değişiklik güncellemeyi engeller. İnceleme, hazırlık, etkinleştirme ve kayıp bir yanıt sonrası uzlaştırma için aynı politikayı koruyun. Sonradan yapılan bir dal değişikliği, gönderilmiş bir işlemin çalışıp çalışmadığını size söyleyemez. Başka bir karar vermeden önce makbuzunu inceleyin.

Bu mod `--watch` seçeneğini dışlar. Yerel dalı takip etmek için `publishedSource` alanını çıkarın. Bir arka uç devri için, tüm [geçmiş bağlama makbuzlarını](./backend-handoff.md#historical-mounts) ayrıca doğrulayın.

### Seçici testler, yayıncı derlemeleri ve çevrimdışı paketler {#selective-tests-and-issuer-builds}

- **Seçici test önizlemesi ve yürütmesi:** bir derlemeyi başlatmadan önce sabitlenmiş bir revizyonda hangi test geçitlerini çalıştıracağını önizleyin:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (döndürülen `--test-scope <digest>` değerini iletmek derlemeyi tam olarak o seçime bağlar; `--test-base` geçmişi olmayan sığ klonların etkilenen bir kümeyi kanıtlayamayacağını unutmayın). Seçici geçitleri uygulayan projeler `scripts/gates.mjs --only=...` sunar. Üretici artefaktlarını içe aktaran yığınlar ayrıca `StackReleaseRequirements` içinde `release.requiredProducerGates` kuralını zorunlu kılabilir.
- **Yayıncı derlemeleri ve çevrimdışı kayıt defteri paketleri:** sürüm derlemeyi kayıtlı bir yayıncı düğümüne `omnitron release build ... --issuer <node-id> --run-id <uuid>` ile devredin (test temel çizgilerini çözmeden önce `--run-id` doğrulaması yaparak, yayıncı derleme makbuzlarını doğrulamadan önce tüm stdout akışını boşaltarak ve uzak bir adım `remoteOutcome === 'unconfirmed'` ile sonlandığında `releaseBuild` çıktısını tutarak; veya `omnitron release plan-build ... --capture-for --workflow --issuer ...` ile derleme planını inceleyin). Canlı kayıt defteri erişimi olmayan Linux x64 yayıncı derlemeleri için `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` aracılığıyla doğrulanmış bir çevrimdışı yansı sağlayın.
- **Çevrimdışı web alt ağacı ve yerel `sourceStamp` doğrulaması:**
  `inspectReleaseArtifact`, hem statik web derlemeleri için `subtree: { directory, manifestSha256, artifactSha256 }` hem de yerel artefaktlar için `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) doğrulamasını yapar.
- **Satıcıya eklenmiş SDK benimsemesi ve geri alma hazırlığı:** temiz bir Omnitron revizyonunu `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` ile satıcı dizinine alın ve `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` üzerinden benimseyin. Bir tüketici yığınını yeni bir kayıt defteri SDK sürümüne geçirmeden önce, geri alma anlık görüntüsünü `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>` ile hazırlayın, ardından oluşan hazırlanmış belirteci `omnitron sdk registry --prepared <token> [--start-stopped] --check` ile inceleyin (`--prepare` ve `--check` birbirini dışlar ve `--previous` seçeneği `--registry-artifacts` gerektirir).

### Değişmez statik varlık havuzları {#immutable-static-asset-pools}

Kullanıcılar ön yüz dağıtımları boyunca sekmeleri açık tuttuğunda `ChunkLoadError` oluşmasını önlemek için, önceki karma değerli varlıkları konağın `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` konumundaki değişmez varlık havuzunda saklayın:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Her istek `(project, stack, app)` sahibini ve tam dizin SHA-256 bildirimini beyan eder. Yayınlama işlemi farklı baytlara sahip URL çakışmalarını reddeder, çökme kurtarma için kalıcı bir bekleyen bildirim kaydeder ve bulunmayan varlıklar için (asla bir SPA HTML geri dönüşü değil) `Cache-Control: no-store` ile gerçek `404` yanıtları sunar. Sunucu tarafı dağıtım betikleri `@omnitron-dev/omnitron/operations` içinden `RemoteDeployer.carryPreviousBuildForward` (sahip kapsamlı), `immutableAssetsRoot(owner)`, `publishLocalAssets` ve `verifyLocalAssets` (`LocalAssetProof`) öğelerini kullanabilir.

### Eski site trafik sunarken bir ağ geçidini hazırlama {#prepare-gateway}

Doğrudan bir ağ geçidi için, **ilk** Files teslimatı sırasında hazırlama isteyin. İncelenmiş bir uygulama politikasına sahip derlenmiş bir denetleyici çalışma kopyasından, geçiş yapmadan önce sonucu incelemek için hazırlık aşamasında durun.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Hazırlık, orijinal site yayında kalırken aday ağacı doğrular. Mevcut bir hazırlık orijinal girdilerini korur. Etkinleştirme sırasında `preserve` geçişi, çalışan altyapıyı ve incelenen kaynak ile hedef ağaçları kontrol eder. Bir geri dönüş ayrıca seçili nesli de kontrol eder.

Sürüm mevcut bir OpenResty modülünü değiştiriyorsa, her iki eşin de `--stage-gateway-lua` desteğine sahip olması gerekir. Bunu ilk hazırlıkta `--stage-direct-gateway` ile birlikte ekleyin. Bağlanmış ağaçta yalnızca `0644` moduna sahip tek bir normal `lua/<name>.lua` dosyası değişebilir. Dizin aynı ağ geçidi kapsayıcısında salt okunur olarak bağlı kalmalıdır.

Alıkonulan durdurma sırasında alıcı, bağlanmış baytları doğrular, yapılandırmayı test eder ve doğrulamadan sonra tek bir yeniden yüklemeye izin verir. Aynı ana süreç altında kararlı çalışan yedekleri gözlemlemelidir. Ağ geçidi bakım çitlemesi, dağıtım ve bildirim anahtarları üzerinde Redis Lua karşılaştır-ve-ayarla kullanır; hem konak yükseltmeleri hem de uygulama dağıtımları, tek bir ağ geçidi nesli ve yoklama belirteci altında `/` ve `/api/main/health` uç noktalarını doğrular (JSON `status: "online"` gerektirir ve SPA HTML geri dönüşünü reddeder). Uygulama dağıtım gönderimi `OmnitronProject.dispatchReviewedRelease` kullanır (kesintiye uğramış bir gönderimin bir kez güvenle devam edebilmesi için tek kullanımlık denetleyici deneme sayaçlarını bağlar, en az 5 saniye arayla 3 yeni sağlıklı gözlem gerektirir ve `builder.sdk` ile çalışan havuzu tanıtıcılarını doğrular); gözetimsiz Linux dağıtımları `pnpm exec xec update deploy <policy>` üzerinden de yürütülebilir. Bir yanıt eksikse veya çalışanlarda sapma varsa, her iki derlemeyi, durdurma kaydını ve alıcı günlüğünü saklayın. Başka bir işlem yapmadan önce işlemi uzlaştırın. Yeniden yüklemeyi tekrarlamayın.

Doğrudan bir ağ geçidi yüklemesi yayınlamadan önce reddedilirse, alıcı CLI `GATEWAY_UPLOAD_REFUSED` ile çıkar ve canlı seçiciyi veya çalışan uygulamaları değiştirmeden alıcı günlüğünü korur. Hem denetleyici hem de alıcı CLI, yalnızca statik olan tek bir yeniden denemeyi inceleyebilir:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

İnceleme ve yeniden denemede `--stage-direct-gateway` ve `--stage-gateway-lua` seçeneklerini hariç tutun; Xec orijinal hazırlama girdilerini hazırlık günlüğünden kurtarır. İnceleme; orijinal isteği, alıcıdaki her iki kurulu uygulama ağacını, canlı seçiciyi ve ret kanıtını doğrular (protokol 1, arşiv boyutu ve SHA-256 ile eşleşen dokunulmamış tek reddedilen yüklemeyi kontrol eder; protokol 2 türlendirilmiş ret mührünü doğrular). Yeniden deneme, uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik ağacı hazırlar.

Korunmuş kapsayıcılara sahip yerel bir çalışma ağacı yığını için, tek bir yerel `lua/*.lua` değişikliğini Git commit'lerine ve canlı bağlı dosyalara karşı incelemek ve tasdik etmek üzere [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) bölümüne bakın. Etkin altyapı izleyicisi olmayan devre dışı bırakılmış bir yerel yığında soğuk önyükleme sonrasında, önce alıkonulan kapsayıcıları `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` ile inceleyin (bu komut `coldGateway: true` olarak işaretler ve `retainedGatewaySha256` kaydı için açık bir `--review <digest>` gerektirir), ardından `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` komutunu çalıştırın. Soğuk ağ geçidini onaylamak uygulamaları durdurulmuş halde tutar (`savedStart: null`, `launch: "separate-review-required"`) ve başlatma, SDK güncellemesi, yedekleme veya veritabanı geçişi için yetki vermez.

`omnitron fleet publish-assets` değişmez genel varlıkları ayrıca saklar. Bir düğüm kimliği veya `--local` seçin ve sahip ile sabitlenmiş kaynak envanterlerini içeren `--request` parametresini sağlayın. Makbuz, eklenen ve yeniden kullanılan dosyaları bildirir. Bu, bir geçiş boyunca eski karma değerli parçaların tarayıcılar için erişilebilir kalmasını sağlayabilir.

Dağıtım protokolü, yayınlamadan önce özel `0600` arşiv tanımlayıcıları (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB sınırı) ve tanımlayıcı-kimlik kontrolleriyle kayıtlı hizmet hesabı olarak çalıştırılan gizli alıcı komutları kullanır: `omnitron fleet verify-published` hem kurulu uygulama ağaçlarını hem de sahip kanıtını doğrular, `omnitron fleet probe-static` hizmet hesabını ve özel kilit dizinini kontrol eder, `omnitron fleet receive-static` arşivi stdin üzerinden aktarır ve doğrular, `omnitron fleet review-static` ret kanıtını salt okunur olarak inceler, `omnitron fleet select-static` doğrudan seçiciyi kontrol eder veya değiştirir ve `omnitron fleet gateway-operation` onaylanmış bir yayını yönetir. Bu çalışanları elle çağırmak yerine incelenmiş dağıtım iş akışını çalıştırın. [Konak yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md) bakın.

Uyumlu aynı SDK'lı bir geri dönüş sürümü hazırlamayı (`xec recovery-handlers`), geçmiş kayıt defteri geçiş programlarını doğrulamayı (`reviewRegistryCliRelease`) ve kayıtlı bir PostgreSQL veri sahibini koordine etmeyi (`xec migrate-release`) gerektiren eklemeli PostgreSQL geçişleri için [İncelenmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations) bölümüne bakın.

### Bir sonraki daemon başlatmasını doğrulayın {#verify-daemon-startup}

Kontrollü bir daemon yükseltmesinden önce Omnitron, hizmet veren envanteri yeni bir daemon'ın diskten yükleyeceği yapılandırmayla karşılaştırır. Eksik uygulamalar veya güncelliğini yitirmiş sürüm yolları, daemon'ı durdurmadan önce ön kontrol aşamasında hata verir. Çatallanmış bir daemon'ın gerçek Node çalıştırılabilir dosyası yakalanır ve ana makinenin genel Node bağlantısı değiştirilmeden kontrollü yeniden başlatma için yeniden kullanılır. Systemd yükseltmeleri, yakalanan birimin çalışma zamanı bağlamasını korur. Geri yüklemeden sonra uygulamaya özgü sağlık kontrolleri başarılı olmalıdır.

Çalışma zamanı bulunmayan yeni düğümler varsayılan olarak Node 22.23.4 kullanır. Mevcut çalışma zamanları bir dağıtım tarafından genel olarak değiştirilmez. Başka yazılımların çalıştığı bir ana makineyi yükseltirken uygulama motoru uyumluluğunu kontrol edin ve kapsamı açıkça belirlenmiş bir çalışma zamanı veya supervisor yapılandırması kullanın.
