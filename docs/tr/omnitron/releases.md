---
id: "tr/omnitron/releases"
slug: "/tr/docs/omnitron/releases"
title: "Sürümler ve doğrulama"
description: "Sabitlenmiş proje ve çalışma zamanı commit'lerinden derleyin, artifaktları doğrulayın, bir yığında tasdikleyin ve bir kurtarma yolu koruyun."
locale: "tr"
canonicalId: "omnitron/releases"
canonicalSha256: "e028a816d5103a3f"
---

# Sürümler ve doğrulama {#releases-and-verification}

`omnitron release`, bir artifaktı derlemeyi onu dağıtmaktan ayırır. Bir sürüm,
uygulamalarını derlemek için kullanılan **proje commit'ini** ve **Omnitron commit'ini**
kaydeder. Derleme temiz klonlarda çalışır; geçitlerini, artifaktlarını ve
manifestini saklar.

## Yerel SDK geliştirme ve kayıt defteri dağıtımları {#local-sdk-development-and-registry-deployments}

Çalışma alanınız için [kayıt defterini yapılandırın](../getting-started/package-registry.md#project). Derleme çalıştırıcısına ayrı bir okuyucu verin. Bir sürüm oluşturmadan önce sabitlenmiş sürümlerin erişilebilir olduğunu doğrulayın.

Tam platform sürümlerini pnpm kataloğunuza ve bunun sonucunda oluşan kayıt defteri
kilit dosyasına (lockfile) commit'leyin. Yerel bir çerçeve (framework) çalışma
kopyasıyla `omnitron sdk init`, tüketici deposu için küçük bir pnpm kancası (hook)
hazırlar. Bu kancayı ve güncellenmiş kilit dosyasını commit'leyin. Yüklü
bağımlılıklarını değiştirmeden önce çalışma ağacındaki uygulamaları durdurun.
Tüketici çalışma alanından:

```sh
omnitron sdk dev /work/framework --stack dev
```

Komut, seçilen paketleri derler ve çalışma alanı içe aktarıcıları (importers)
arasındaki fiziksel çözümlemelerini doğrular. `.omnitron/dev-sdk` altındaki özel
bir profil, normal kurulumlara, test komutlarına ve IDE'lere yerel geçersiz
kılmaları ve pnpm kilidini sağlar. Platformu düzenlerken komutu çalışır durumda
tutun. Kaynak değişikliklerini izler, başarılı derlemeleri bekler, ardından
adlandırılmış yerel yığında izleme politikası etkin olan etkilenmiş çevrimiçi
uygulamaları yeniler. Bir Vite önyüzü, seçilen paketlerin derlenmiş modüllerini
normal HMR yolu üzerinden sunabilir. Uygulama yeniden yüklemesini kendiniz
yönetmek için `--stack` seçeneğini atlayın. Profili ayrı olarak yüklemek için
`--no-watch` kullanın. `omnitron sdk dev --stack dev` ile devam edin. Kaydedilen
seçim kalıcıdır, ancak izleyici bir ön plan sürecidir: bu komut sonlandığında
durur.

Seçimi değiştirmek, önce mevcut bağımlılık kurulumunu ve derleme çıktılarını
`OMNITRON_DEV_CACHE` içinde saklar. Bu kurtarma kopyası uygulama veritabanı
yedeklerinden ayrıdır: `sdk recover` komutunun yeniden derleme veya başka bir
bağımlılık çözümlemesi olmadan tam olarak önceki SDK baytlarını geri yüklemesini
sağlar. Önbelleği, bildirilen saklanan bayt miktarı için yeterli alana sahip bir
geliştirme birimine yerleştirin. Seçim zaten etkinken yapılan açık bir tek seferlik
yeniden derleme veya incelenmiş başlatma da bir kurtarma kopyası saklar. Bir Turbo
önbellek isabeti yine de çıktı dizinindeki dosyaların üzerine yazabilir.

Omnitron 0.4.13'ten itibaren her SDK ilerleme satırı bir sonraki aşamayı
adlandırır ve tamamlanan aşamanın süresini toplam geçen süreyle birlikte verir.
Envanter (inventory), seçilen dosyaları ölçer. Saklama (retention), bunları
kopyalar ve kopyaları denetler. Doğrulama (verification), özgün dosyaları yeniden
denetler ve kurtarma kanıtını kaydeder. Bildirilen MiB sayısı bağımlılıkları ve
üretilen çıktıları kapsar.

Dosya okumaları, girdi denetimleri, makbuz özetleme (hashing), arşiv doğrulaması
ve bağımsız kopyalar sınırlı eşzamanlılıkla çalışır (paylaşılan hatlar üzerinde
paralel kardeş ağaç kopyaları, önemsiz olmayan ağaçlar için iptal edilebilir
worker-thread özetleme ve kurulu çerçeve arşivi doğrulaması sırasında paylaşılan
bir dosya tanımlayıcı bütçesi). İlerleme satırları, tamamlanan normal dosyaları,
sembolik bağlantıları ve mantıksal MiB değerini `retain` sırasında en fazla 2
saniyede bir ve `verify` aşamasında bir kez bildirir (fiziksel disk kullanımını
değil, atılan önbellek adayları ve klonlanmış dosyalar dahil mantıksal baytları
kapsar). Kanıt; içeriği, izin modlarını ve sembolik bağlantıları deterministik
sırada kaydeder. Kopyalama başarısız olursa, özel hazırlama (staging) dizini
kaldırılmadan önce tüm etkin yazıcılar tamamlanır. Kurtarma; dış müdahaleleri
veya sahipliği belirlenemeyen kesintiye uğramış bir yazmayı reddeder. Kurtarmadan
önce kaynak tüketicilerini durdurun; zaman aşımı, eski bir yazıcının durduğunun
kanıtı değildir.

Kasıtlı olarak durdurulmuş bir çalışma ağacı yığını için, önce son durdurmanın
altyapıyı koruduğunu onaylayın. Durdurulmuş bu durum üzerinde yeni bir başlatma
incelemesi alın, ardından özetini (digest) SDK izleyicisine verin:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

İzleyici SDK'yı derler ve o durdurma için tek bir başlatma ister. İlk onaylanan
uygulama nesilleri SDK makbuzlarını oluşturur. Yanıt kaybolursa, yeniden
denemeden önce bildirilen durumu inceleyin. Kendi HMR'ını yöneten uygulamalar
(`watch: false`) ayrı olarak bildirilir. Tek bir incelenmiş başlatma için
`--no-watch` ekleyin.

`omnitron --json sdk status`, etkin kaynağı ve doğrulanmış içe aktarma sayısını
bildirir. Yürütme sahibine başvurmadan (`admission: "not-checked"`) yerel kayıt
defteri üstverisini, çalışma kopyası revizyonunu/ağacını, kilit dosyasını/girdileri,
çözümlenen SDK sürümlerini ve `previous.identity` bilgisini (eski macOS
makbuzlarını `device-changed-without-uuid` olarak tanımlayarak — yeni macOS
makbuzları APFS birim UUID + inode değerini bağlar, böylece yeniden bağlamalar
doğrulanabilir kalır ve `verifyPreparedRegistryInputs` eski aygıt numaralı
makbuzlardan geçişi destekler) karşılaştıran çevrimdışı bir tanılama için
`--explain` ekleyin.
Mevcut makbuzları sahibinin güncel nesilleriyle — incelenmiş yerel çalışma zamanı
hazırlığı sırasında kaydedilen salt okunur `registrySdk` taban çizgisi üzerinden
doğrulanan kabul edilmiş `local-sync` çalışma zamanı güncellemeleri zincirleri
dahil (bağlantılı bir `registeredPath` sınırını fiziksel `root` yoluna çözümler ve
kurulum makbuzlarını asla değiştirmez veya SDK seçimine/kurtarmasına yetki
vermez) — denetlemek için `--stack dev` ekleyin.
Diğer yığınlara dokunmadan, değişmemiş ve kabul edilmiş bir kayıt defteri SDK'sı
üzerinde tek bir yeni `preserve` başlatmasını (veya yalnızca bildirilen
`staticCheckoutFiles` ile sınırlı bir değişikliği) onaylamak için
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(veya `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`)
komutunu çalıştırın.
`sdk registry --prepare/--check/--review` sırasında farklı bir pnpm sürümünü
sabitleyen eş yerel projeleri incelerken, `OMNITRON_SDK_INSPECTION_PNPM`
değişkenini mutlak bir pnpm yürütülebilir dosya yoluna ayarlayın. Bkz.
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/SDK-REATTEST.md).
Geliştirme SDK'sını kullanan uygulamaları durdurduktan sonra, proje kilit
dosyasındaki dağıtımla eşleşen komutu seçin.

| Proje dağıtımı | Geliştirmeden dönüş | Doğrulama |
| --- | --- | --- |
| npm paketleri | `omnitron sdk registry` | Kurulu sürümler ve SHA-512, dondurulmuş kayıt defteri kilit dosyasıyla eşleşir. |
| Commit'lenmiş SDK arşivleri | `omnitron sdk vendored` | Arşiv Git blob'ları, kilit dosyası özetleri (hash), kurulu paket dosyaları ve geçişli çerçeve bağımlılıkları eşleşir. |

Sürüm derlemeleri için bu girdiyi zorunlu kılmak üzere kök paket manifestindeki `omnitron.release.frameworkInput` değerini `"registry"` veya `"vendored"` olarak ayarlayın. Vendored (depo içi arşivlenmiş) bir sürüm için `--omni-commit` ile tam çerçeve revizyonunu ve yeniden üretim için kaynak deposunu sağlayın. Derleyici, projeyi kurmadan önce arşivleri denetler. Bir dağıtım geçişi kesintiye uğradıysa `omnitron sdk recover` kullanın.

## Bir artifaktı yeniden derleme {#rebuilding-an-artifact}

Hedefli bir derleme, arka plan servisiyle (daemon) aynı yığın adlarını çözümler.
Temiz çalışma kopyasındaki kayıtlı dizinden `omnitron.stacks.json` dosyasını
okur, ardından ad çakışmalarında öncelik vererek ekosistem dosyasındaki
bildirimleri uygular. Artifakt seçimi, veritabanı geçiş (migration) programları
ve ağ geçidi statik dosyaları bu çözümlenmiş eşlemeyi kullanır. Geçersiz bir
yığın dosyası derlemeyi durdurur.

Ekosistem yapılandırmasını içeren dizini kaydedin. Derleyici tüm depoyu seçilen
commit'te klonlar ve bu yapılandırmayı kayıtlı yolundan okur. Oradan başlayarak
depo köküne doğru en yakın commit'lenmiş `pnpm-lock.yaml` dosyasını bulur. Bu
kilit dosyasının dizini bağımlılık kurulumunun, çalışma alanı derlemelerinin ve
geçitlerin sahibidir. İç içe bir yapılandırma monorepo kilit dosyasını
paylaşabilir. Manifest, göreli yolunu `project.directory` içinde kaydeder.

Her önyükleme (bootstrap) uygulamasının çalışma zamanı bağımlılığı olarak
`@omnitron-dev/titan` bildirin. Paketleme sırasında derleyici, kurulu uygulama
grafiği içinde bunun genel giriş noktasını çözümler. Yalnızca bir üst çalışma
alanı tarafından sağlanan bir Titan bağımlılığı, bir arşiv yazılmadan önce bu
denetimden geçemez.

Depoya işlenmiş kilit dosyaları ve sabitlenmiş paket yöneticileriyle temiz proje
ve çerçeve commit'lerinden derleyin. Temiz bir çerçeve paketindeki derleme zaman
damgası commit zamanıdır; sürüm kaydı ise derlemenin gerçekte ne zaman
çalıştırıldığını kaydeder. Git üstverisi olmayan bir kaynak dışa aktarımı,
derleme damgası için tam Unix saniyesi cinsinden `SOURCE_DATE_EPOCH`
sağlayabilir. CI, bağımsız olarak derlenip paketlenmiş iki arşivin SHA-256
değerlerini karşılaştırır ve dosya içeriğini ya da çalıştırılabilirlik iznini
değiştirmenin özeti (hash) değiştirdiğini doğrular.

Eşit arşiv özetleri teslim edilen baytları tanımlar. Tek başlarına çalışan bir
süreci tanımlamazlar veya macOS için derlenmiş yerel bağımlılıkların Linux'ta
çalışacağını kanıtlamazlar. Bir yığını denetlerken başlatma makbuzunu ve hedefin
çalışma zamanını kullanın.

### Derleme depolamasını seçme {#choose-build-storage}

Yerel derleyici, sürüm kataloğu, artifakt incelemesi ve temizleme (pruning)
aynı `OMNITRON_RELEASES_DIR` dizinini kullanır. Bu değişken olmadan sürümler
`$OMNITRON_HOME/releases` (varsayılan: `~/.omnitron/releases`) altında tutulur.
Kaynak çalışma kopyalarını, kurulu derleme bağımlılıklarını, günlükleri ve
artifaktları adanmış bir diske yerleştirmek için bu değişkeni hem denetleyicinin
hem de CLI'ın ortamında ayarlayın.

Önce bağlı bir derleme diskinde dizinleri oluşturun. Örneğin:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Sürüm dizini mutlak bir yol olmalı ve halihazırda mevcut olmalıdır. Erişilemeyen
bir disk işlemi başarısız kılar; Omnitron yedek bir bağlama yolu oluşturmaz veya
sistem diskine geri düşmez. Geçici derleme çıktıları, işletim sisteminin geçici
kökü altında (macOS/Linux'ta `TMPDIR`, Windows'ta `TEMP`/`TMP`) benzersiz ve
özel bir dizin kullanır. Her alt süreç bu özel dizini alır; normal tamamlanma,
hata ve iptal durumları bu dizini kaldırır. Derleme sürecinin ani sonlanması
geride geçici çalışma verileri bırakabilir. Testler Unix soketleri oluşturduğunda
geçici kökü kısa tutun. `--keep-source`, kaynak çalışma kopyalarını korur ancak
geçici dosyaları korumaz.

Depolama seçimi ana makineye (host) aittir. Derleme başına ortam geçersiz
kılmaları bu yolları değiştiremez. Dizini değiştirmek mevcut bir kataloğu
taşımaz: artifaktlarını ve kayıtlarını koruyun ve her türlü yer değiştirmeyi
etkin derlemeler ve dağıtımlarla koordine edin. Çalışan bir denetleyici, aynı
ayarı normal ve incelenmiş etkinleştirmesi aracılığıyla almalıdır.

### Ayrı bir çalışma kopyasını nitelendirme {#qualify-a-separate-working-copy}

Her checkout işleminde bağımlılıkları, projenin sabitlediği Node hedefini ve pnpm sürümünü kullanarak kurun. `verifyDepsBeforeRun: error` ayarını koruyun. Başka bir checkout'un tüm `node_modules` dizinine sembolik bağ (symlink) oluşturmak, o checkout'un çalışma alanı durumunu ve bağlantılarını da yeniden kullanır; eşleşen kilit dosyaları (lockfile) tek başına bunu bu checkout'un kurulumu hâline getirmez. Bunun yerine paket yöneticisinin [içerik adreslemeli deposunu](https://pnpm.io/symlinked-node-modules-structure) paylaşın. Temiz bir checkout üzerinde projenin tanımlı kontrollerini normal şekilde çalıştırın:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Depo gerekli tüm paketleri zaten içeriyorsa kurulum için `--offline` kullanın. Eksik bir paket, başarısız olmuş bir ön koşuldur. Kilit dosyasını, arşiv bütünlük denetimlerini ve izin verilen derleme betiklerini bozulmadan koruyun. Altta yatan bir test ikili dosyasını doğrudan çalıştırmak bir hatayı teşhis etmeye yardımcı olabilir, ancak normal paket yöneticisi giriş noktasının geçtiğini kanıtlamaz. Yerel (native) bağımlılıklar seçilen Node, işletim sistemi ve mimariyle eşleşmelidir.

Çalışma kopyası kontrolleri yalnızca o çalıştırma sırasında mevcut olan dosyaları kapsar. Bir sürüm (release) için hedeflenen kaynak kodu commit edin ve mevcut derleyiciyi (builder) kullanın. Derleyici temiz klonlar oluşturur, dondurulmuş kilit dosyasından kurulum yapar ve tanımlı geçitleri (gates) ile yapay nesneleri (artifacts) kaydeder. Depoya dahil edilmiş (vendored) framework arşivleri için tam kaynak revizyonunu ve bu revizyonu içeren yerel bir depoyu sağlayın; derleyici bunların baytlarını yeniden üretir ve doğrular. Yeniden üretim, Turbo önbellek okumaları devre dışı bırakılmış hâlde, yardımcı üretim/bildirim adımları dahil olmak üzere framework'ün tanımlı `pnpm run build` komutunu çalıştırır. Bunun yerine kısmi bir görev listesi ikame etmez. Uygulama kurulumu veya geçitler çalışmadan önce sonuç, commit edilmiş her arşivin SHA-512 değeriyle eşleşmelidir. Yerel bir Git deposu desteklenen bir kaynaktır ve push işlemi gerektirmez.

Güncel SDK paket derlemeleri, derleyiciyi çalışma alanı kilit dosyasından çözümler. Eski (historical) bir SDK için o revizyonun gerektirdiği derleme araçlarını yalıtılmış derleyicinin `PATH` değişkeninde tutun. Derleme betikleri `npx` çağırıyorsa sabitlenmiş Node.js dağıtımıyla birlikte gelen npm CLI'ını dahil edin. Tam sürümü nitelendirmeden önce, paketin tanımlı derlemesini aynı imajda, aynı `PATH` ve ağ politikasıyla çalıştırın. Tam derlemeye ait alındı (receipt), ortaya çıkan yapay nesneleri tanımlar.

Yalıtılmış bir denetleyici (controller) dizini, nitelendirme kayıtlarını ve çıktılarını çalışan bir denetleyicinin kayıt defterinden ayrı tutar. Deneme için temiz bir dizin oluşturun, arka plan servisini (daemon) durdurulmuş hâlde bırakın ve her iki komut için de aynı dizini kullanın:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Bir monorepo içinde iç içe bulunabilen `omnitron.config.ts` dosyasını içeren dizini kaydedin. Geçitleri çalışma alanının `package.json` dosyasındaki `omnitron.release.gates` aracılığıyla veya mevcut `scripts/gates.mjs` dosyası (sabitlenmiş commit içinde normal bir Git blob'u olmalıdır) aracılığıyla bildirin; hiçbir zaman ikisini birden kullanmayın. İsteğe bağlı `omnitron.release.gateTimeoutMinutes`, bildirilen `omnitron.release.gates` adlarını tam dakika cinsinden zaman aşımlarına eşler (`1..1440`, varsayılan `120` dakika, her `GateOutcome.timeoutMs` alanına kaydedilir). Yaşam döngüsü kancalarının (lifecycle hooks) checkout sonrasında geçit politikasını değiştirememesi için derleyici; kurulumdan sonra ve **her** geçit betiğinden önce `package.json` geçit adlarını, zaman aşımlarını, `omnitronEsbuildRecovery` Git girdilerini ve betik gövdelerini — ayrıca `scripts/gates.mjs` varlığını/türünü — sabitlenmiş Git commit'ine karşı doğrular. İkisi de tanımlı değilse bildirim (manifest) `not-run` kaydeder; bir yapay nesne, testlerin geçtiğine dair kanıt değildir. `OMNITRON_HOME` yalnızca denetleyici durumunu yalıtır; test veritabanlarını, uygulama portlarını veya harici servisleri yalıtmaz. Bunları projenin kontrolleri için ayrı olarak yapılandırın.

### Paket yöneticisi çözümleme semantiğini koruma {#keep-package-manager-resolution-semantics}

Denetlenmiş bir sürüm, dondurulmuş kilit dosyasından kurulan üretim bağımlılık grafiğini korur. Derleme yeniden kullanımı; etkin pnpm override kurallarını, bunların sırasını ve yerel override arşiv içeriklerini özetler (hash). Bu nedenle sürümle nitelenmiş dosyalar, takma adlar (aliases), üst pakete özgü seçiciler ve bağımlılık kaldırma işlemleri, başka bir paket yöneticisinin kurallarına dönüştürülmeden aynı derleme kimliğine katılır. Aynı yoldaki arşiv baytlarının değişmesi yeniden kullanımı geçersiz kılar; başka bir geçici yoldaki özdeş bir checkout ise geçersiz kılmaz. Yerel override arşivleri seçili çalışma alanının içinde kalmalı ve doğrulanmış baytlarını korumalıdır.

npm ile kurulabilir bir kaynak paketi (source bundle) farklı bir çıktıdır. Desteklediği override biçimleri daha dardır. Özellikle pnpm'in `parent>child` sözdizimi yalnızca doğrudan alt bağımlılığı hedeflerken, iç içe bir npm override'ı daha derindeki alt bağımlılıkları da etkiler. Omnitron, etkisini genişletmek yerine desteklenmeyen bir dönüştürmeyi reddeder. Sürümle nitelenmiş yerel arşivler de denetlenmiş sürüm yolunu gerektirir:

```bash
omnitron release build <project>
```

Bu işlem, seçili hedef için doğrulanmış kurulu grafiği paketler. Kaynak, kilit dosyası, arşiv veya çalışma zamanı kabul (admission) kontrollerini gevşetmez. Yerel [pnpm override semantiği](https://pnpm.io/settings/dependency-resolution#overrides) ve [npm bundle override semantiği](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) belgelerine bakın.

### Depo kimliğini kimlik bilgilerinden ayrı tutma {#keep-repository-identity-separate-from-credentials}

Depo adresleri CLI, Console ve dışa aktarılan bildirimlerde herkese açık derleme kökeni (provenance) hâline gelir. Kimlik doğrulama için bir Git kimlik bilgisi yardımcısı (credential helper) veya SSH aracısı (SSH agent) kullanın. Sürüm derlemeleri; HTTP kullanıcı bilgisi, parola, sorgu parametresi veya parça (fragment) içeren uzak URL'leri, bu adresleri klonlamadan veya kaydetmeden önce reddeder. Olağan SSH kullanıcı adları ve yerel depo yolları desteklenmeye devam eder.

Mevcut güvensiz veya hatalı biçimlendirilmiş bir bildirim, güvenli bir ret nedeni ile **invalid manifest** olarak raporlanır; tamamlanmamış bir derleme olarak sunulmaz. Katalog, gömülü üretici bildirimleri dahil olmak üzere ham üst verilerini saklı tutar. Kabul denetimi, sabitlenmiş baytlarını değiştirmeden aynı kimlikleri kontrol eder. Doğrulanmış bir orijinal bildirimi geri yükleyin veya kimlik bilgisi içermeyen bir uzak depo ile yeni bir sürüm oluşturun; seçilmiş bir bildirimi düzenlemek özetini (digest) geçersiz kılar.

### Bağımsız proje işlemleri {#independent-project-operations}

Bir proje ekibi, CLI üzerinden veya Console'daki **Releases → Build** üzerinden bir denetleyici derlemesi gönderebilir. Her ikisi de aynı Netron servisine gönderim yapar. Döndürülen iş kimliği (job ID), işi istemciler arasında tanımlar. İstemciyi kapatmak, işi denetleyici gözetimi altında bırakır.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Kurulu araçları, derleme yuvalarını (slots) ve yayınlama desteğini incelemek için `omnitron --json release preflight` komutunu çalıştırın. Console derleme iletişim kutusu aynı yetenekleri okur ve tek bir özel (exclusive) derleyiciye sahip eski denetleyicilere uyum sağlar. Farklı projeler eşzamanlı olarak derlenebilir. Yinelenen bir gönderim, mevcut iş kimliği ile reddedilir. İşi takip etmek veya iptal etmek için bu kimliği kullanın. Denetleyici varsayılan olarak en fazla iki derleme veya tek CPU'lu bir derleyicide bir derleme başlatır. Örnek yapılandırmasında `releaseBuildConcurrency` değerini CPU, bellek, disk ve test servisi kapasitesine uyacak şekilde ayarlayın. Sonraki projeler gönderim sırasına göre bekler. Kuyruktaki bir işi iptal etmek, onu kurulum veya çalıştırma öncesinde kaldırır. Çalışan her işin kendi kaynak dizini, günlükleri, işlem grupları ve iptal sinyali vardır.

Kuyruktaki ve çalışan işler projenin **Releases** görünümünde yer alır. Genel çalışma alanı, projeler genelindeki etkin işleri gösterir. Operatörler bir işi iptal edebilir. Görüntüleyiciler ilerleyişini inceleyebilir. Ortam değişkeni geçersiz kılmaları (environment overrides) yönetici erişimi gerektirir. İş geçmişi ortam değişkeni adlarını saklar ancak değerlerini gizler. Bir denetleyici yeniden başlatmasının ardından son bildirim (final manifest) sonucu kurtarır. Tamamlanmamış bir iş kesintiye uğramış olarak işaretlenir ve incelemeye açık kalır. Yeniden denemek için yeni bir gönderim başlatın.

#### Nitelendirilmiş bir sürümü dağıtma {#deploy-a-qualified-release}

Node yürütülebilir dosyası, ABI ve libc dahil olmak üzere yürütme hedefiyle eşleşen bir makinede derleyin. Ön plan `release build` giriş noktası, çalışan bir denetleyicisi olmayan yalıtılmış CI derleyicilerini destekler. Yapılandırılmış, paylaşılan S3 uyumlu bir sürüm deposu, nitelendirilmiş sürümleri derleyici ile denetleyici arasında taşır. Dizin (index), tüm baytlar ulaştıktan sonra yayınlanır. Güncel yazıcılar her yükü (payload) SHA-256 ile adresler ve koşullu S3 PUT kullanarak format 2 dizinini işler (commit). Aynı kimlik altında farklı derlemelere sahip eşzamanlı yayıncılar, kazanan yükün üzerine yazamaz. Aynı derlemenin eşzamanlı ölçümleri mevcut dizinle birleştirilir. Okuyucular, sürümü kurmadan önce her yükü ve bildirimi doğrular.

Format 2 yazımlarını etkinleştirmeden önce, paylaşılan depoya yayın yapan veya buradan çekim yapan denetleyicileri yükseltin. Güncel okuyucular format 1'i de kabul eder. Değiştirilmemiş eski bir dizin format 1'de kalır. İçeriğinin güncellenmesi veya onarım (repair) çalıştırılması doğrulanmış bir format 2 anlık görüntüsü yayınlar. Zaten kurulu olan uygulamalar yerel seçimlerini kullanır. S3 uç noktası koşullu PUT işlemlerini ve güçlü ETag'leri (strong ETags) desteklemelidir.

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

Denetleyici yapılandırılmış bir hedef bildirdiğinde **Releases → Build a release**, **Publish verified build to shared store** seçeneğini sunar. Her iki istemci de aynı işi gönderir. Yayınlama, tüm geçitler geçtikten ve istenen yapay nesneler derlendikten sonra başlar. Son alındı, dizin SHA-256 değerini içerir. Bir denetleyici yanıtı kaybederse işi inceleyin ve tamamlanan derlemeyi uzlaştırmak için `release push <id>` komutunu kullanın. Yalıtılmış bir derleyici yine de ön plan derlemesi çalıştırabilir ve denetlenmiş dizinini yapılandırılmış bir makineden `release push` ile yayınlayabilir.

**Releases → Deploy** ve yığının (stack) sürüm iletişim kutusu bir katalog seçimini veya tam bir sürüm kimliğini kabul eder. İlk kontrol salt okunurdur. **Fetch and verify**, eksik bir sürümü denetleyici kataloğuna aktarır ve hedef kabulünü tekrarlar. Hazırlık aşaması, yerel bir yığın için kurulu arşivleri de hazırlar (stage). Aynı eksik sürümü isteyen farklı yığınlardaki operatörler indirmeyi paylaşır. Tamamlanmamış bir yerel dizin inceleme için bozulmadan bırakılır. Açık bir `stack start --release` komutu, yapılandırılmış depodan kendisi çekim yapabilir. Otomatik devam ettirme kurulu seçimi kullanır.

Başlatma sırasında etkileşimli CLI ve Console; seçilen proje, yığın ve sürüm için değişen düğüm (node) ve uygulama gözlemlerini gösterir. Yürütme devam ederken iletişim kutusu yığını açabilir. Tamamlanmış bir aktarım veya erişilemeyen bir ilerleme akışı başlatmayı sonuçlandırmaz. Dağıtımdan sonra başlatma alındılarını ve uygulama hazırlık durumunu (readiness) inceleyin. Geri alma (rollback), aynı kabul ve başlatma işlemleri üzerinden önceki doğrulanmış sürümü kullanır. Bir geçiş (migration) kalıcı verileri değiştirdiğinde veritabanı uyumluluğunu kontrol edin ve yığına özgü bir kurtarma noktası saklayın.

Derleme yuvaları ve dağıtım kiraları (deployment leases) farklı kaynakları korur. Ayrık düğümlerde projeler bağımsız olarak dağıtılır. Değişmez (immutable) dağıtımlar, paylaşılan bir düğümde tanımlanmış bir yazıcı için beş dakikaya kadar bekler. Yığın bildiriminde `settings.deploymentLeaseWaitSeconds` değerini 0 ile 1800 arasında ayarlayın. Sıfır değeri çekişmeyi (contention) hemen raporlar. `stack progress` ve Console dağıtım görünümü, meşgul olan düğümü ve onu tutan yığını gösterir. Bekleme sırasında edinilen diğer düğümler serbest bırakılır. Çekişmeden sonraki ilk değişiklikten önce yeni bir kabul denetimi yapılır. Çözümlenmemiş bir uzak komut inceleme gerektirir. Değişmez bir dağıtım için kiralarının alınabilmesi adına tüm hedef düğümlerin erişilebilir olması gerekir.

Kontrol düzlemi tasarımı, paylaşılan ana bilgisayarlar için sahiplik sınırlarını ve arıza senaryolarını açıklar. [Çoklu proje dağıtım denetimi ve tasarımı](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrasyon kökenini inceleyin {#inspect-migration-provenance}

Bir uygulama artifaktı, kendisine sahip olan Git paketini
`artifacts[].packageSource` alanında kaydeder. `migrations` eşlemi takip edilen
migrasyon dosyalarını tanımlar; `migrationPrograms` ise dosya adlarında
`migrations` geçmeyen kayıt dosyaları dahil olmak üzere açıkça bildirilen giriş
modüllerini tanımlar.

Bildirilen her giriş; kaynak yolunu, Git blob'unu ve SHA-256 değerini, ayrıca
fiilen paketlenmiş kapanıştaki derlenmiş yolu ve SHA-256 değerini kaydeder.
Derleyici, dağıtımla aynı veritabanı sahipliğini ve yığın geçersiz kılmalarını
kullanır. `--for <stack>` ile yalnızca o yığının bildirimlerini kaydeder. Seçili
bir yığın olmadığında yapılandırılmış yığınları birleştirir ve çakışan
bağlamaları reddeder. Uygulama veya migrasyon kodunu çalıştırmadan fiziksel
dosyaları ve commit edilmiş kaynak baytlarını doğrular.

Program kökeni, bir veritabanında hangi migrasyonların çalıştığını kanıtlamaz ve
içe aktarılan her kaynak dosyasının envanterini çıkarmaz. Bir migrasyon
eklendiğinde kayıt dosyası değişebilir; parmak izi, değişmez migrasyon dosyası
eşleminden ayrıdır. Paylaşılan Kysera çalıştırıcısı, uygulanan migrasyon
gövdelerini veritabanı geçmişiyle karşılaştırmaktan sorumlu olmaya devam eder.
İçe aktarılan uygulamalar üreticinin kayıtlarını korur. Daha eski bir artifaktta
eksik kayıtlar **bilinmiyor** anlamına gelir ve boş bir migrasyon dosyası eşlemi,
migrasyon programlarının yokluğunu kanıtlamaz.

### Bir arşivi çalıştırmadan inceleyin {#inspect-an-archive-without-running-it}

Araçların derlenmiş modülleri, yerel ikili dosyaları veya statik varlıkları
çevrimdışı olarak incelemesi gerektiğinde herkese açık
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
geçirilmiş sürüm seçiminden edinin. Sonuç; tüketici artifaktını, orijinal
üreticisini ve hedefini, doğrulanmış kapanışı ve istenen her dosyanın boyutu
ile SHA-256 değerini içerir. Varsayılan depo `releasesRoot` ile geçersiz
kılınabilir.

İnceleme; sürüm yüklemeyi, sınırlı çıkarmayı ve tam kapanış doğrulamasını
yeniden kullanır. İnceleme makinesinden farklı bir hedefi kabul eder ve hiçbir
zaman uygulama kodunu içe aktarmaz, bir sahip başlatmaz veya bir kurulum
kaydetmez. İstenen dosyalar fiziksel normal üyeler olmalıdır. Karma hesaplama
akışlı olarak yapılır; `includeContents` dosya başına en fazla 4 MiB ve istek
başına 16 MiB içeriğe izin verir. Başlatma girişine ek olarak en fazla 64 dosya
istenebilir. Özel geçici kopyalar hem başarı hem de başarısızlık durumunda
silinir. Mevcut tam ağaç doğrulayıcısının kaynak sınırları geçerliliğini korur.

Bu işlem güvenilir manifeste karşı bütünlüğü kanıtlar; dağıtım iznini, geçilen
sürüm kapılarını, uygulama davranışını veya migrasyon güvenliğini kanıtlamaz.
Kayıtlı bir derlenmiş başlatma girişi, kapanış veya hedef içermeyen eski bir
arşiv reddedilir. Paylaşılan yükleyici seçili sürümdeki tüm arşivleri doğrular;
bu nedenle eksik veya bozuk bir kardeş artifakt da incelemenin reddedilmesine
yol açar.

### Çalıştırma hedefini eşleştirin {#match-the-execution-target}

Kontrol edilmiş bir uygulama arşivi; derlenmiş kodunu, üretim bağımlılıklarını,
kurulu isteğe bağlı paketlerini ve çözümlenmiş eş bağımlılıklarını içerir.
Arşivi hedef işletim sistemi, mimari, Node ikili dosyası ve libc ile derleyin.
`omnitron release show <release>` ve **Releases → Built with** hedefi
gösterir. Daha eski manifestler *Target not recorded* görüntüler. JSON çıktısı
Node çalıştırılabilir dosyasının özetini de içerir.

Uygulama, eksiksiz SDK ve bootstrap bağdaştırıcısının sahibidir. Yerel ve uzak
kurulum, arşivlenmiş aynı bağımlılık grafiğini korur: paket baytları, eş
bağımlılıklar, isteğe bağlı bağımlılıklar ve modül kimlikleri derleme
tarafından kabul edilenlerle aynı kalır. Bağımsız olarak güncellenen bir sahip,
süreç gözetimini ve tam Node çalıştırılabilir dosyasını sağlar; uygulamanın
Titan veya Omnitron paketlerini değiştirmez. Uygulama SDK commit'i ile sahip
commit'i ayrı kimliklerdir ve farklı olabilirler.

Her iki yol da aynı sınırlı arşiv çıkarmayı ve kapanış doğrulamasını kullanır.
Çalıştırmadan önce arşiv özetini ve boyutunu, derlenmiş başlatma girişini, özel
paket grafiğini, tam yükü, hedefi ve izin verilen Node seçeneklerini
doğrularlar. Kontrol edilmiş teslimat, bağımlılıkları kurmadan veya grafiği
yeniden bağlamadan çevrimdışı çalışır. Bir uyuşmazlık işlemi nedeni ile
birlikte reddeder; kurulu bir arşivi değiştirmek yerine gereken hedef için
yeniden derleyin veya bildirilen girdiyi onarın.

Uzak kabul ve kontrol edilmiş teslimat, aynı kimlik doğrulamalı yerel sahip
yoklamasını kullanır. Kayıtlı gözetmeni, canlı süreci, mühürlenmiş çalışma
zamanını ve özel Netron yerleşik çalıştırma protokolü 1'i doğrular. Yoklama,
hedefi denetleyiciden ve SSH oturum açma kabuğundan bağımsız olarak sahibin
gerçek Node çalıştırılabilir dosyasıyla ölçer. Kabul; platform, mimari, Node
sürümü, yerel ABI, çalıştırılabilir dosya SHA-256 değeri ve libc'yi her
artifaktın üreticisiyle karşılaştırır. Eşleşen bir çerçeve commit'i bu kanıtın
yerine geçemez; farklı çerçeve commit'leri geçerlidir.

Alıcı backend, onaylanmış çalışma zamanından çıkarıcıyı sağlar; sahip ise
çalıştırma bağlamasını sağlar. Teslimat, kayıt ve başlatma öncesinde sahip
kimliği, PID ve denetleyici dönemi kontrol edilir. Bilinmeyen bir protokol,
eşleşik daemon veya değişmiş yetki işlemi reddeder. Bu kontroller mevcut rol ve
alıcı çitleme gereksinimlerini korur; düğümler arası bir işlem değildir. Daha
eski bir sahip, daha yeni başlatma makbuzu yetenekleri talep etmeden kendi
uygulamasının uyumlu SDK'sını çalıştırabilir.

İsteğe bağlı `NODE_OPTIONS=--max-old-space-size=<MiB>` ayarı arşivde kaydedilen
değerle eşleşmelidir. Ek modül yolları, yükleyiciler ve ön yüklemeler
onaylanamaz. Başlatma sonrasında sahip, uygulama giriş noktasını, çalışma
zamanını ve kurulu dosya ağacını doğrular. Başlatma makbuzu, CLI ve Console'un
teslimat geçmişini bir sürecin fiilen çalıştırdığı sürümden ayırt etmesini
sağlar.

### Kayıp bir yanıtın ardından uzak başlatmayı yorumlayın {#remote-start-evidence}

Kesilen bir bağlantı iki ayrı soru bırakır. Alıcı düğüm uygulamayı başlattı mı? Denetleyici hangi sürümün çalıştığını doğrulayabilir mi? Bir başlatmayı tekrarlamadan önce alıcının başlatma makbuzunu, çevrimiçi uygulama sayısını ve uygulama sağlığını kontrol edin.

Denetleyici, bir SSH yanıtı kaybolduktan sonra alıcının kapsamlı tanılama bilgisini okuyabilir. Bekleyen bir sonucu, zaman aşımını, kopan bir daemon bağlantısını ve değişmiş bir yapılandırmayı birbirinden ayırt eder. Kısmi bir başlatma, çevrimiçi uygulamaların sayısını içerebilir. Ham CLI çıktısı alıcı düğümde kalır.

Sağlama, tamamlanmamış tek kontroller ilk Docker sağlık yoklamaları olduğunda iki dakikaya kadar bekleyebilir. Uygulama kurulumundan önce aynı konteyner kimliklerini ve eksiksiz sağlama sonucunu kontrol eder.

### Yerel bir yığını sabitleyin {#pin-a-local-stack}

Yerel bir yığın, uygulama kodunu geliştirici çalışma kopyasından ayrı
tutabilir. Seçili sürümü, gelecekteki başlatmalar için kullanılacak arşivi ve
manifesti belirler. Kayıtlı projenin yapılandırması hâlâ çalışma dizinlerini,
ortamını, veri konumlarını ve altyapısını sağlar. Hiçbir zaman sürüm seçmemiş
bir yığın, çalışma ağacından başlamaya devam eder.

Kabul, yapılandırmanın kaynak girdilerini sürüm commit'i ile karşılaştırır.
Göreli içe aktarmalar aynı depo içindeki herhangi bir yerdeki kardeş
yapılandırmalara veya paylaşılan dosyalara erişebilir; bu dosyalar ve gönderilen
yapılandırma dizinleri kontrole katılır. Kullanılan bir sembolik bağlantı ve
çözümlenmiş hedefi birlikte değerlendirilir: yalnızca bağlantıyı değiştirmek,
mevcut baytları özdeş olan başka bir yapılandırmayı sessizce seçemez. Dizin
yollarındaki bağlantılar dahil kullanılan her bağlantı takip ediliyor olmalıdır;
çözümlenmiş hedefi aynı depo içinde kalmalı ve yoksayılan bir kaynak girdisi
olmamalıdır. Aynı kurallar gönderilen yapılandırma dosyalarının kullandığı
bağlantılar için de geçerlidir. Takip edilmeyen veya dışarı taşan bağlantılar,
yoksayılan hedefler, depo dışından içe aktarılan kodlar ve kendi doğrulanmış
bağlaması olmayan bir Git alt modülü içindeki kaynaklar kabulü reddeder.

Bir girdi envanteri hatası hazırlığı durdurur; kontrol edilen dosyalar kümesini
sessizce daraltmaz. Yapılandırma tarafından açıkça okunan makineye özel sırlar
gibi sıradan yoksayılan çalışma zamanı dosyaları, baytları sürüm commit'ine
karşı doğrulanmayan çalışma zamanı girdileri olarak kalır. Bu istisna, yoksayılan
içe aktarılmış kodu veya kullanılan bir sembolik bağlantının yoksayılan hedefini
kabul edilebilir kılmaz. Bir kaynak makbuzu, güvenilir yapılandırma kodunun
okuyabileceği her harici dosyayı veya hizmeti doğrulamaz.

1. Proje sürümünü yerel çalıştırma hedefi için derleyin. Her uygulamanın
   paketlenmiş bir girişe ve eksiksiz bir üretim bağımlılık grafiğine ihtiyacı
   vardır. Bootstrap uygulamaları kendi uyumlu Titan ve Omnitron
   bağdaştırıcısını çözümlemelidir. Varsayılan olarak paketlenmiş bootstrap
   `dist/bootstrap.js` dosyasıdır. Paketi içindeki farklı bir derlenmiş
   JavaScript dosyasını seçmek için uygulamanın `releaseEntry` değerini
   ayarlayın.
2. `omnitron --json stack prepare-release <project> <stack> <release>` komutunu
   çalıştırın. Hazırlık arşivleri doğrular ve onları özel bir dizinde
   hazırlar. Yığın trafik sunarken çalışabilir. Başarılı bir hazırlık
   `prepared: true`, `ok: false`, `state: "requires-stop"` bildirebilir. Dosyalar
   hazırdır, ancak etkin uygulamalar hâlâ önceki kodu kullanmaktadır.
   Bağımsız sahipliğe sahip bir yerel yığın için `declarations:
   "refresh-required"`, denetleyicinin korumayı gözden geçirebilmesi için bu
   özel adaydan bildirimlere ihtiyaç duyduğu anlamına gelir. Bir yönetici,
   mevcut dağıtım hizmet verirken `omnitron topology refresh <project> <stack>
   --release <release>` komutunu çalıştırır. Uygulama bazındaki yakalama
   hatalarını inceleyin. Kabulü tekrar kontrol edin ve durdurmayı planlamadan
   önce gerçek kaynakları gözden geçirmek için `stack start <project> <stack>
   --release <release> --infrastructure preserve --dry-run` komutunu
   çalıştırın. Durdurma gerektiren bir yerleşim yine de bu durumu bildirir.
3. `omnitron --json stack status <project> <stack>` çıktısından mevcut seçimi
   kaydedin ve bir uygulama bakım penceresi üzerinde anlaşın. Veritabanlarını ve
   diğer yığın konteynerlerini çalışır durumda tutmak için `omnitron stack stop
   <project> <stack> --keep-infrastructure --dry-run` komutunu gözden geçirin,
   ardından aynı modu `--review <digest>` ile çalıştırın. Bu işlem uygulamaları
   durdurur, otomatik sürdürmeyi devre dışı bırakır ve altyapı sahipliği ile
   seçili sürümü korur. Devam etmeden önce her durdurma makbuzunu onaylayın.
   `--keep-infrastructure` bayrağını yalnızca gözden geçirilen plan konteyner
   kaldırmayı içerdiğinde atlayın. Kurtarma için önceki sürümü veya çalışma
   ağacını erişilebilir tutun.
4. `omnitron stack start <project> <stack> --release <release>` komutunu
   çalıştırın. Uygulama hazırlığını ve kaynağa özgü sağlık kontrollerini
   doğrulayın. Denetleyici kurtarma dahil sonraki düz bir başlatma aynı
   manifesti seçer. Proje yeniden yüklemeleri fiziksel sürüm girişini korur.

Denetleyici, seçilen kimliği ve manifest SHA-256 değerini SQLite'da saklar.
Sahip, tanımları değişirken uygulamaları çitlenmiş halde tutar. Sahip geçiş
sırasında bir onay kaybederse, işlemi tamamlamak için açık bir başlatma
vermeden önce yığını inceleyin. Değişmiş veya eksik sürüm içerikleri başlatmayı
engeller.

Denetleyici çökmesinden kurtarmayı test etmeden önce, yeni nesil için
`execution.recovery.status` değerinin `ready` olduğunu kontrol edin. Bir
uygulamayı durdurmak veya başlatmak önceki sertifikayı geçersiz kılar. Bir
sonraki sertifikadan önce yaşanan bir çökme, yerleşik sahibin uygulamalarına
hizmet vermeye devam etmesine ve gözetmenin uzlaştırma beklemesine yol açar.
Bkz. [Backend çökmesinden sonra kurtarma](./backend-handoff.md#recovery-after-a-backend-crash).

Geri almak için, etkilenen uygulamaların durduğunu doğrulayın ve önceki sürüm
kimliği ile aynı başlatma komutunu çalıştırın. Orijinal kaynak çalışma
ağacıysa `omnitron stack start <project> <stack> --working-tree` komutunu
kullanın. Bu seçim sonraki yeniden başlatmaları etkiler. Kesinti sırasında gelen
veritabanı migrasyonları, harici yazmalar ve olaylar kendi uyumluluk ve
kurtarma planına ihtiyaç duyar. Bir kod geri alma işlemi bu verileri geri
yüklemez.

Yerel bir sabitleme, macOS veya Linux üzerinde bağlı bir bağımsız çalıştırma
sahibini ve derleme zamanında kaydedilen Node çalıştırılabilir dosya özetini
gerektirir. Başka bir denetleyiciye ait bir tahsis, sürümünü o denetleyiciden
alır. Değişebilir bir çalışma ağacı statik dizinine hizmet veren yerel bir ağ
geçidi bu sürüm seçimini kullanamaz. Arşiv dışındaki bir betiğe veya sembolik
bağlantıya dayanan bir uygulama, sabitlenebilmesi için önce bu bağımlılığı
paketlemelidir.

### Yerel bir yığının uygulamalarını değiştirme {#changing-a-local-stacks-applications}

Yerel bir yığına uygulama eklendiğinde veya yığından uygulama kaldırıldığında da aynı sürüm hazırlığı, gözden geçirilmiş durdurma ve açık başlatma adımlarını kullanın. Sabitlenmemiş bir geliştirme yığını, kayıtlı yapılandırmasıyla aynı sahip sözleşmesini kullanır. Sahibin `stoppedStackReconciliation@1` yeteneğini bildirmesi gerekir. CLI'daki `stack prepare-release` komutu ve Console'daki sürüm kabulü ekranı, korunan kayıtlardan hangilerinin sonlandırılacağını gösterir. Daha eski bir sahip, seçili sürüm değişmeden önce gerekli sahip yükseltmesini raporlar.

1. Önceki yapılandırmayı, sürümü ve veri kurtarma planını koruyun. İçe aktarılan uygulamalar için eksiksiz üretici arşivleri dahil olmak üzere yeni yapılandırmayı ve sürümü hazırlayın. Paylaşılan bir worker'ın betik özeti tek başına içe aktardığı SDK'yı sabitlemez.
2. **Eski yığının tamamı** için durdurma işlemini gözden geçirip tamamlayın. Korunan envanter, hedef yapılandırmadan halihazırda çıkarılmış uygulamaları da içerir. Veritabanlarının ve diğer konteynerlerin kalması gerektiğinde `--keep-infrastructure` bayrağını kullanın.
3. Yeni sürümü açıkça başlatın. Sahip, durdurulmuş tam nesilleri doğrular, geçersiz hale gelmiş kaynak izleyicilerini elden çıkarır, korunan tanımları günceller ve hedef grafın dışında kalan kayıtları sonlandırır. Ardından normal bağımlılık sırasına göre başlatmayı kabul eder. Günlükler, yapıtlar ve altyapı korunur.
4. Her uygulamanın gözlemlenen sürümünü ve sağlığını doğrulayın. Bir denetleyici kesintisinden sonra gerçek sahip durumunu inceleyin ve seçili başlatmayı açıkça yeniden deneyin. Soğuk kurtarma aynı SQLite seçimini okur. Önyükleme ve otomatik devam ettirme işlemleri korunan uygulamaları kendi başına asla kaldırmaz.

Geri alma için mevcut yığını durdurun, önceki yapılandırmayı geri yükleyin ve önceki sürümünü açıkça seçin. Daha önce sonlandırılmış kayıtlar, söz konusu özgün mühürlü yapıtlardan yeniden oluşturulur. Güncelliğini yitirmiş bir plan, doğrulanmamış bir süreç çıkışı, tamamlanmamış bir işlem veya başarısız olmuş kalıcı bir yazma işlemi geçişi engeller; başarılı bir kaldırma olarak değerlendirilmez.

`stoppedStackReconciliation` bildiren bir alıcı üzerinde geri alınabilir tek uygulamalı genişletmeler için `omnitron stack check-release` ve `omnitron stack start`, `--infrastructure preserve --add-application <name>` (başlatma bağımlılığı veya migrasyonu olmayan tek bir bağımsız uygulama için) ve temiz bir şekilde geri dönmek amacıyla `--return-expansion <digest>` (`--deployment-review` ile birlikte) seçeneklerini kabul eder.

Böylece ayrı bir geliştirme yığını HMR sağlarken, paylaşılan hizmetler yığını mühürlü üretici grafını koruyabilir. Mevcut karma bir yığını bölmek yine de o eski yığına ait tüm uygulamalar için gözden geçirilmiş tek bir durdurma işlemi gerektirir. Bu durum, uygulama bazında kalıcı ve genel bir durdurma veya kaynak seçimi sunmaz ve etkilediği paylaşılan hizmetleri gözden geçirmeden tüm yığını değiştirme işlemini güvenli hale getirmez.

### Geliştirme modu ve seçili sürüm {#development-mode-and-a-selected-release}

Yerel bir yığın, kayıtlı çalışma ağacını ya da seçili bir sürümü çalıştırabilir. Yerel bir ana bilgisayar, `cwd` olarak kullanılan bir proje çalışma kopyası ve `watch: true` ayarı, çalışan kodun o çalışma kopyasından geldiği anlamına gelmez. Her uygulamanın gözlemlenen sürüm kimliğini ve giriş noktasını inceleyin. Paketlenmiş bir statik web sunucusu Vite çalıştırmaz veya HMR sağlamaz; çalışma kopyasını düzenlemek o sunucuyu güncelleyemez.

Mevcut kalıcı seçim **yığının tamamı** için geçerlidir. `stack start --working-tree`, sonraki başlatmaları yığındaki tüm uygulamalar için değiştirir ve o yığının gözden geçirilmiş bir şekilde durdurulmasını gerektirir. `project reread`, seçili bir sürümü korur. Şu anda çalışma ağacı ile sürüm kodu arasında uygulama bazında kalıcı bir geçiş mekanizması bulunmamaktadır. Bunu simüle etmek için kurulu bir yükü değiştirmeyin veya bir sahip girdisini özel olarak yeniden tanımlamayın: bu durum seçimi atlar ve kurtarma sırasında kaybolabilir.

Güvenilir bir uygulama bazlı geçiş; başlatma, yeniden okuma ve tanılama süreçlerinde aynı kalıcı kaynak seçiminin yanı sıra yalnızca seçili uygulamalara kapsamlı bir sahip geçişini gerektirir. Diğer süreç kimliklerini korumalı, bir denetleyici kesintisinden sağ çıkmalı ve geri alma için önceki kaynağı saklamalıdır. Bu sözleşme uygulanıp doğrulanana kadar, paylaşılan bilimsel hizmetler veya üretim hizmetleri içeren bir yığın bir önyüz düzeltmesi olarak geliştirme moduna geçirilmemelidir.

### Başka bir projedeki uygulamayı kullanma {#use-an-application-from-another-project}

Bir tüketici, bağımsız olarak derlenmiş bir üretici sürümünden bir uygulamayı sabitleyebilir. Üretici sürümü denetleyici sürüm deposunda zaten mevcut olmalıdır. Kimliğini ve tam `manifestSha256` değerini `omnitron --json release show <release-id>` komutuyla alın; Console aynı özeti **Releases → Built with → Manifest SHA-256** altında gösterir. Her iki değeri de tüketici yapılandırmasına kaydedin:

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

Tüketiciyi olağan `omnitron release build` komutuyla derleyin. Bu komut üretici kapılarını, arşiv boyutunu ve özetini, dondurulmuş girişi, paket kaynağını ve yürütme hedefini kontrol eder. Bu kayıtlara sahip olmayan eski bir arşiv içe aktarılamaz. Bir tüketici takma adı, uygulamanın kendi yığınındaki adını değiştirir; arşivi yeniden derlemez veya üreticinin SDK'sını değiştirmez. Tüketici, üretici manifestinin tam baytlarını ve arşivini taşır; bu sayede bağımsız üretici sürümü daha sonra depodan kaldırılsa bile kendi kendine yeterli kalır. İç içe geçmiş içe aktarmalar, her üretici referansını ve bağımsız kapı sonuçlarını korur.

**Releases → Artifacts** bölümünde bir uygulamanın kaynağını genişleterek üretici deposunu ve commit'ini, SDK commit'ini, hedefini ve manifest zincirini görebilirsiniz. CLI metin ve JSON çıktıları uygulama bazında aynı köken bilgilerini gösterir. Tüketicinin üst düzey kaynak alanları yine kendi derlemesini tanımlar. Bunlar kaydedilmiş derleme girdileridir; güncel başlatma gözlemleri **Deployment state** bölümünde yer alır.

İçe aktarılan uygulamalar şu anda doğrulanmış **yerel** sürüm kurulumunu kullanır. Tüketici sürümünü yukarıda açıklandığı şekilde hazırlayın ve seçin. Üreticinin Node çalıştırılabilir dosyası, ABI'si ve platformu yerel yürütme sahibiyle eşleşmelidir; kendi bağdaştırıcısı ve bağımlılıkları da arşivin içinde kalmalıdır. Varsayılan çalışma dizini kurulu pakettir. Açık bir `cwd`, harici değiştirilebilir verileri işaret edebilir; ancak bir geliştirme çalışma kopyasından çalışma zamanı kodu veya bağımlılıkları yeniden içeri sokmamalıdır. Bir `releaseFrom` girdisi aynı zamanda `bootstrap`, `script`, `releaseEntry`, `releaseRoot` alanlarını geçersiz kılamaz veya bir izleyiciyi etkinleştiremez.

Hazırlık aşaması, üretici önyüklemesini çalıştırmadan kodu doğrular. Ön koşul ve topoloji ayrıntıları, bildirimi normal uygulama yaşam döngüsü üzerinden erişilebilir olana kadar bilinmez; çözümlenemeyen bir içe aktarma açıkça raporlanır. Seçili bir sürüm değiştirilirken migrasyon kontrolleri gerçek üretici paketini ve mevcut migrasyon dosyalarını karşılaştırır. Önceki köken bilgisinin eksik olması veya uygulanmış migrasyonların değişmiş olması güncellemeyi engeller.

İçe aktarılan bir uygulamanın uzak dağıtımı, kaynak sağlama veya kayıt değişikliklerinden önce reddedilir. Bunun için üretici tarafından yakalanmış dağıtım bildirimleri ve uyumlu bir uzak sahip gerekir; yerel bir içe aktarma bu yetenekleri kazandırmaz. Daha eski yerel sahipler doğrulanmış paketi çalıştırabilir ancak bir başlatma alındısı raporlamayabilir. Seçili sürüm ve incelenen dosyalar faydalı kanıtlar olmaya devam eder; ancak hiçbiri doğrulanmış mevcut bir süreç kimliği olarak sunulmaz.

### Yerel bir Docker hizmetinde sürüm yapıtı bağlama {#mount-a-release-artifact-in-a-local-docker-service}

Bir ağ geçidi gibi bir hizmetin bir uygulama yapıtı içinde gönderilen dosyalara ihtiyaç duyması durumunda `infrastructure.artifactVolumes` kullanın. Örneğin bir ağ geçidi, `web` adlı sabitlenmiş bir uygulamanın `dist/public` dizinini sunabilir:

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

`web` uygulamasını `apps` içinde bildirin. Dosyalarını ağ geçidi sunuyorsa ve yığının bir web süreci başlatmaması gerekiyorsa `enabled: false` ayarlayın. Sürüm oluşturucu başvurulan yapıtı dahil eder, bağlama bildirimini kontrol eder ve bildirilen tüm migrasyon programlarını kaydeder. İlk tüketici sürümünü derlemek için çalışan bir yığın veya mevcut bir tüketici kurulumu gerekmez.

Yığını başlatmadan önce tüketici sürümünü hazırlayın ve seçin. Omnitron kurulu yükü doğrular ve dizinini `target` konumuna salt okunur olarak bağlar. CLI ve Console'daki yığın tanılaması, hâlâ seçim bekleyen uygulamayı, hizmeti ve hedefi adıyla belirtir. Topoloji, bildirilen hizmeti yapıtı kurulmadan önce bile gösterebilir.

### Çalışan uygulamanın kökenini okuma {#read-the-executing-applications-origin}

Paketlenmiş bir uygulama, kalıcı çıktısını başlatılması için kabul edilen baytlarla ilişkilendirmek üzere herkese açık `@omnitron-dev/omnitron/runtime` giriş noktasını kullanabilir. Normal Omnitron önyüklemesi, erken sağlayıcılar başlatılmadan önce Titan bağımlılık enjeksiyonu aracılığıyla `RUNTIME_CONTEXT` sağlar. Bu, Titan'ın kendisine Omnitron bağımlılığı eklemez.

`InstalledRuntimeContext` iki açık duruma sahiptir:

| Durum | Anlam | Uygulama davranışı |
| --- | --- | --- |
| `verified` | Derlenmiş giriş, kurulu yük, SDK bağlaması, Node çalıştırılabilir dosyası ve izin verilen seçenekler özel kurulum alındısıyla eşleşiyor. | Üretici ve tüketici kimliğini yeni çıktıyla birlikte kaydedin. |
| `unavailable` | Geliştirme ortamı veya eski bir kurulum uyumlu bir köken sözleşmesine sahip değil. | Bilinmeyen kökeni raporlayın veya bunu gerektiren bir işlemi reddedin. |

Hatalı biçimlendirilmiş üst veri, değişmiş bir yük veya uyumsuz bir çalışma zamanı `RuntimeOriginVerificationError` fırlatır. Bu hatalar hiçbir zaman kullanılamaz bir bağlama dönüşmez. Doğrulanmış önyükleme alt süreçleri, derlenmiş modülleri aynı kontrol edilmiş kurulumdan yüklemelidir. Çalışma ağacı geliştirmesi olağan yükleme yolunu korur.

Doğrulanmış bağlam `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` ve `observedAt` alanlarını içerir. İçe aktarılan yapıtlar özgün üreticinin sürümünü, manifestini, arşivini, proje commit'ini ve SDK commit'ini korur. Tüketici, seçili sürümü ve uygulama takma adını ayrı ayrı kaydeder. Yerel hazırlık ve uzak alındı üretimi aynı köken eşlemesini kullanır. Uyumlu bir sahip bir tüketici bağlamasını doğruladığında, CLI ve Console uygulamalarını bu seçili sürüm altında gruplar ve genişletilmiş kanıtlarda her özgün üreticiyi korur. Bu nedenle tek bir tüketici sürümü içindeki farklı üreticiler, çakışan dağıtımlarla karıştırılmaz. Eksik veya hatalı biçimlendirilmiş tüketici kanıtları asla doğrulanmış bir seçime dönüşmez; eski başlatma alındıları özgün anlamlarını korur.
Uzak içe aktarmalar yukarıda açıklanan dağıtım kısıtlamalarına tabi olmaya devam eder.

`ownerAttestation` açıkça `null` değerindedir: başlatma yükü doğrulaması, süreç sahibine ait bir başlatma alındısı veya çalışan belleğin sürekli doğrulanması değildir. Daha eski bir sahip, başlatma kimliği raporlanmadan uygulamayı çalıştırabilir. Uygulama SDK'sı desteklenmeyen sahip yetenekleri ekleyemez.

Tek başına derlenmiş bir betik için çalışmaya başlamadan önce `verifyInstalledRuntime(new URL(import.meta.url))` çağrısı yapın. Bu çağrı gerçek betik girişini doğrular; ortam değişkenleri, bir kaynak çalışma kopyasının Git HEAD'i ve paket sürümü bunun yerini tutmaz. Tarayıcı DTO'ları, dosya sistemi veya süreç API'lerini içe aktarmadan `@omnitron-dev/omnitron/runtime/identity` içinden `ArtifactIdentity`, `assertArtifactIdentity` ve `parseArtifactIdentity` öğelerini kullanabilir. Ayrıştırma altı kimlik alanını doğrular; bir yapıtı kabul etmez veya çağırıcının doğru üst veri sağladığını kanıtlamaz.

Bir veri toplayıcı için, harici bir akış açmadan önce bu bağlamla bir veri alma oturumu kaydedin ve bu oturum kimliğini sonraki işleme aşamaları boyunca koruyun. Geçmiş satırları veya başka bir üreticinin mesajlarını mevcut toplayıcının çalışma zamanıyla yeniden etiketlemeyin. Eksik geçmiş kanıtları açık biçimde belirtin.

### Projeye özgü bir sürüm paketleme {#package-a-project-specific-release}

Bir proje kendi imzalı manifestini veya yerel yapıtlarını eklediğinde başsız `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın. Yeni bir hazırlık dizinini onaylanmış dosyalarla doldurun, ardından manifestinizi eklemeden önce özetleri oluşturun.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sembolik bağları reddeder. Arşiv yazıcısı ayrıca bağımlılık grafları için dahili göreceli bağları destekler, girdileri sıralar, çalıştırılabilir bitleri korur ve dosya sistemi zaman damgalarını kaldırır. Münhasır oluşturma, iki derleyici aynı anda tamamlandığında mevcut bir sürümü korur.

## Derleme ve inceleme {#build-and-inspect}

Projeyi kaydedin ve `pnpm-lock.yaml` dosyasını commit edin. Seçilen proje commit'i,
denetleyicinin framework'ü nasıl edineceğini belirler.

- **Paket kayıt defteri.** Bir çalışma alanı importer'ında `@omnitron-dev/omnitron`
  paketini bildirin. Denetleyici projenin kayıt defteri yapılandırmasını çözümler,
  orijinal arşivleri kilit dosyasının SHA-512 özetleriyle karşılaştırır, ortak
  kaynak commit'ini doğrular ve kurulu paket dosyalarını kontrol eder. Kardeş bir
  Omnitron checkout'u gerekli değildir. Arşivler tam bir `gitHead` içermelidir; bu
  kanıta sahip olmayan eski paketler framework commit'lerini doğrulayamaz. Kayıt
  defteri kimlik bilgileri sürüm bildirimine değil, paket yöneticisi
  yapılandırmasına aittir.
- **Commit edilmiş framework arşivleri.** Bir çalışma alanı, yerel framework
  tarball'larını Git'e sabitleyebilir. Kesin kaynak commit'ini `--omni-commit <sha>`
  ile belirtin. Sürüm derleyicisi bu commit'i seçilen kaynaktan bağımsız olarak
  derler, paket içeriklerini arşivlerle karşılaştırır, kilit dosyasının SHA-512
  özetlerini kontrol eder ve kurulu paket dosyalarını doğrular. Herhangi bir
  barındırma sağlayıcısı veya dal adı zorunlu değildir. Tüketici proje tarafından
  yazılan bir bildirim tek başına paket kökenini doğrulayamaz.
- **Bağlı checkout.** Framework geliştirme için çalışma alanı bağlantılarını tek
  bir Omnitron checkout'una yönlendirin. Denetleyici bağlı paketleri temiz
  klonundan derler. Bağlı ve kayıt defteri framework paketlerini karıştırmak
  derlemenin başarısız olmasına neden olur.

### Derleme sonucunu okuma {#read-the-build-result}

Saklanan bir bildirim paketlemenin tamamlandığı anlamına gelir; sürümün
kontrollerinden geçtiği anlamına gelmez. CLI ve Console, kaydedilen aynı kapı (gate)
ve yapay nesne (artifact) sonuçlarını yorumlar. `release build` yalnızca kaydedilen
tüm kontroller geçtiğinde ve hiçbir yapay nesne başarısız olmadığında **0**,
başarısız bir kontrol veya yapay nesne durumunda **1**, kontroller mevcut
olmadığında veya tamamlanmadığında ise (`--skip-gates`, zaman aşımları ve
sonlandırılan kontroller dahil) **2** çıkış koduyla sonlanır. Bir başarısızlık,
tamamlanmamış kontrollere göre önceliklidir. Sinyaller ve daha erken derleme
istisnaları kendi olağan sıfır olmayan çıkış kodlarını korur.

Console başarısız bir derlemeyi başarısız olarak işaretler, ilgili kapı veya yapay
nesne nedenini görüntüler ve teşhis için sürüm kimliğini, bildirimini, günlüklerini
ve tekil sonuçlarını saklar. Başarılı derleme kontrolleri dağıtıma yetki vermez:
hedef, kaynak, çalışma zamanı, rol ve yaşam döngüsü kabul kontrolleri sürüm
seçilirken yine de çalıştırılır.

### Bir SDK kaynağı seçme {#choose-an-sdk-source}

Depo konumu ve güven ayrı konulardır. Omnitron kaynak geçmişini incelemek için
bir barındırma sağlayıcısının API'si yerine Git'i kullanır. GitHub, GitLab, özel
sunucular, yansılar ve yerel depolar aynı sözleşmeyi kullanır. Resmi paketin
deposu, bir platform gereksinimi değil, üstverisi tarafından sağlanan bir
varsayılandır.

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

`repository` gerçek SDK kaynağını seçer. `ref` isteğe bağlıdır: tam bir
`refs/heads/...` değeri kesin commit'in o dala ait olmasını gerektirir; tam bir
`refs/tags/...` değeri ise o etiketle eşleşmesini gerektirir. Belirtilmemesi
`main` anlamına gelmez. Yapılandırma seçilen proje commit'inden okunur. Seçim
tek bir sırayı izler: derleme geçersiz kılması, commit edilmiş `omnitron.framework`,
ardından kilitli framework paketinin depo üstverisi. Depo üstverisi olmayan eski
paketler derleyici paketinin bildirdiği depoyu kullanır. Bağlı geliştirme, açıkça
başka bir kaynak seçilmediği sürece bağlı checkout'unu kullanır. Geçersiz açık
yapılandırma sessizce başka bir kaynak seçmek yerine başarısız olur.

Derleme başına bilinçli bir geçersiz kılma bu seçimin yerini alır:

Console veya RPC üzerinden başka bir SDK deposu seçmek ya da boş olmayan herhangi
bir ortam değişkeni geçersiz kılması sağlamak, derleme başlamadan önce geçerli bir
yönetici oturumu ve kalıcı bir denetim amacı (audit intent) gerektirir. Git, paket
yöneticileri veya yorumlayıcılar için kaynak betikler ve ortam ayarları,
denetleyicinin işletim sistemi kullanıcısı olarak kod çalıştırabilir. Denetim
kaydı ortam değişkeni adlarını tutar, değerlerini asla kaydetmez. Boş bir ortam
nesnesi geçersiz kılma oluşturmaz. Operatörler, commit edilmiş kaynak ayarlarını ve
mevcut denetleyici ortamını kullanarak kayıtlı projeleri derlemeye devam edebilir.
Yerel CLI çağıran işletim sistemi kullanıcısının mevcut erişimiyle çalışır; ortam
doğrulaması yine de uygulanır.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Entegrasyonlar ve tarayıcı formları aynı isteği
`@omnitron-dev/omnitron/release-source` içindeki saf `parseFrameworkSource`
işleviyle doğrulayabilir. Bu işlev `FrameworkSource` sözleşmesini döndürür ve
bilinmeyen alanları, belirsiz ref'leri ve kimlik bilgilerini reddeder; kod çekmez
veya derleme izni vermez.

Console derleme iletişim kutusu aynı seçenekleri **SDK source** altında sunar.
Olağan derlemeler ek alan gerektirmez. CLI ve Console, derleme ilerlemesinde
seçilen depoyu, ref'i ve kesin commit'i raporlar. Geçersiz kılmalar derleme
isteğiyle birlikte kaydedilir ve ortaya çıkan bildirim çözümlenen depoyu, kesin
commit'i ve gerekli tüm ref'leri saklar. Console, geçerli yönetici erişimi
olmadığında veya daha eski bir denetleyici destek bildirmediğinde geçersiz
kılmaları devre dışı bırakır; bu denetleyiciler önceki kaynak seçimi davranışlarını
korur. Kimlik bilgileri Git'in SSH aracısında veya kimlik bilgisi yardımcısında
kalmalıdır; parola veya HTTP belirteci içeren URL'ler istek günlüğe
kaydedilmeden önce reddedilir.

Kayıt defteri indirmeleri pnpm'in kendi yapılandırmasını, kimlik doğrulamasını ve
HTTP istemcisini kullanır. Seçilen temiz çalışma alanı `pnpm-workspace.yaml` ve
`.npmrc` dosyalarını sağlar; kullanıcı yapılandırması ise yalnızca kullanıcıya özel
`tokenHelper` komutları dahil kimlik bilgilerini sağlar. Kapsam kayıt defterleri,
TLS ve vekil sunucu seçenekleri dondurulmuş kurulumla aynı öncelik sırasını izler.
İndirme doğrulaması hiçbir zaman paket yaşam döngüsü veya `.pnpmfile` kancalarını
çalıştırmaz. İçeriklerin paket kimliğini doğrulayabilmesi için orijinal
sıkıştırılmış baytların commit edilmiş SHA-512 özetiyle eşleşmesi gerekir.

Denetleyiciyi `GIT_DIR` veya `GIT_OBJECT_DIRECTORY` gibi Git depo/nesne
yönlendirmeleri olmayan olağan bir ortamda çalıştırın. Kaynak doğrulaması, hangi
deponun incelendiğini değiştirebilecekleri için bu geçersiz kılmaları reddeder.
Sürüm yürütücüsü çevresel ortam anahtarlarını devralır. Bir anahtarın
kaldırılmasını gerektiren dahili bir kayıt defteri isteği, bir çalışan
başlatılmadan önce reddedilir; kısmi bir ortam yalıtılmış bir süreç ortamı olarak
değerlendirilmez. Git kimlik bilgisi yardımcıları ve SSH yapılandırması
kullanılabilir kalır.

### Yerel kaynaklardan derleme {#build-from-local-sources}

Kayıtlı projenin yerel Git checkout'u seçilen commit'ini sağlar; bu yerel
girdileri klonlamak için erişilebilir bir proje barındırma hizmeti gerekmez.
Commit'i yalnızca derleme makinesinde mevcut olduğunda açıkça yerel bir SDK
deposu kullanın:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Derleyici yine de temiz klonlar oluşturur, dondurulmuş kurulumu ve bildirilen
kapıları gerçekleştirir ve arşiv içeriklerini doğrular. Hazırlanmış
bağımlılıklar veya erişilebilir bir kayıt defteri gereklidir; yerel Git'i seçmek
eksik paketleri kullanılabilir hale getirmez. Tamamen çevrimdışı bir derleme için
önce bu bağımlılıkları ve tüm kapı test verilerini (fixtures) hazırlayın.

Kaynak yayınlama ayrı, derleme zamanında yapılan bir gözlemdir. Yerel bir depo,
uzakta yayınlanmamış olsa bile geçerli bir derleme girdisi olabilir. Ağ hatası
veya erişilemeyen soy geçmişi, bir commit'in yayınlanmadığının kanıtı değil,
**doğrulanmamış** durumudur. Tek başına önbelleğe alınmış uzak izleme dalları
yayınlamayı kanıtlamaz. Yığının `release.requireOnRemote` ilkesi, dağıtım için
onaylanmış uzak yayınlamanın gerekip gerekmediğine karar verir. Belirtilmediğinde
veya `false` olduğunda yayınlama bir ön koşul değildir; bir sürüm yine de diğer
tüm gereksinimleri karşılamalıdır. Açık bir `true` değeri, içe aktarılan
üreticiler dahil olmak üzere uygulanmaya devam eder. Kaynak geçersiz kılmaları
kapıları, sağlama toplamı kontrollerini veya bu ilkeyi atlamaz. Bu durumlar hiçbir
zaman bir uygulamanın nerede çalıştığını göstermez. Çevrimdışı kullanım ayrıca
seçilen kaynakların, bağımlılıkların ve bildirilen kapıların o ortamda mevcut
olmasını gerektirir.

Console'da **Releases → Built with** ve `omnitron release show` CLI komutu,
framework kaynağını ve paket sayısını tanımlar. Kaydedilen npm sürümlerini ve
bütünlük özetlerini incelemek için CLI'da `--json` kullanın. Uzak bir yığında,
kayıt defteri tabanlı bir sürüm doğrulanmış bir yürütme sahibi ve uyumlu bir Node
hedefi gerektirir. Uygulama SDK'sı üretici tarafından tanımlanan kesin paketlenmiş
graf olarak kalır; sahibin SDK commit'ini paylaşması gerekmez. Tek başına bir
arka uç yükseltmesi, uygulamaların yönetiminde daha eski bir yürütme sahibi
bırakabilir.

Sürüm kabulü, yerel kanıtları kurulumla aynı kayıtlı SSH kimlik bilgileri, ana
makine doğrulaması ve özel Netron uç noktası üzerinden elde eder. Uyumluluğu
herkese açık arka plan programı (daemon) sürümünden çıkarmaz veya bir uygulamanın
denetleyicinin SDK'sını kullanmasını şart koşmaz. Mevcut uzak yönetilen sahip
sondası Linux systemd kurulumlarını destekler; yerel kurulum ise yerel ana
makinedeki yerleşik sahibini ve yerel çalıştırılabilir dosyasını doğrular.
Değişen bir sahip veya denetleyici yetkisi kanıtı geçersiz kılar. Erişilemeyen
bir sahip, eksik hedef veya eşleşmiş arka plan programı, herhangi bir geçiş veya
uygulama yeniden başlatması öncesinde reddedilmeye yol açar. Belirtilen durumu
onarın ve sürüm kontrolünü tekrarlayın; bir derleme damgasını değiştirmek
uyumluluk sağlamaz.

Bir derlemeyi yeniden üretmek için `--project-commit` parametresini sabitleyin.
Bağlı kaynaklar için `--omni-commit` bir revizyon seçer. Kayıt defteri paketleri
için ise arşivleri tarafından zaten sabitlenmiş olan kesin commit'i kontrol eder.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` o yığının ağ geçidi ortamı için statik paketi (bundle) dahil
eder. Dağıtım, doğrudan bir derlemeyi bağlayan eski ağ geçitleri dahil olmak
üzere çalışan ve durdurulmuş ağ geçitleri tarafından bağlanan derleme dizinlerini
korur. Eksik bir `current-<project>-<stack>` bağlantısı başka bir derlemeyi işaret
etmez: orijinal bağlama noktası saklama temizliğinden korunmaya devam eder. Daha
yeni bir derleme yayınlandığında mevcut tarayıcı sekmeleri içerik özetli
(content-hashed) varlıklarına erişimini korur.

`--keep-source` başarı sonrasında derleme klonlarını saklar. `--skip-gates`
kapıları çalıştırılmadı olarak kaydeder; bu kapıları gerektiren bir yığın için
uygun doğrulanmış bir sürüm üretmez.

Çalışma alanının mevcut kontrollerini sürüm kapıları olarak çalıştırmak için
betik adlarını çalışma alanı `package.json` dosyasında bildirin. Örneğin her iki
betik de mevcut olduğunda
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
ayarını yapın. Her biri `pnpm run` üzerinden kapı başına bir süre sınırıyla
(`1..1440` tam dakika; listelenmeyen kapılar varsayılan olarak `120` dakikadır ve
her `GateOutcome` kaydı `timeoutMs` değerini içerir) sırayla çalışır. Bilinmeyen
kapı adları veya aralık dışı zaman aşımları hem önizlemeyi hem de derlemeyi
başarısız kılar ve derleyici her kapıdan önce Git'e sabitlenmiş kapı ilkesini ve
betik gövdelerini yeniden doğrular. Başarısız olan veya kesintiye uğrayan bir
betik, sonraki her kapıyı `not-run` olarak işaretli bırakır. Çalışma alanı başına
tek bir kapı tanımı kullanın. Hem bu listeyi (veya `gateTimeoutMinutes` ayarını)
hem de `scripts/gates.mjs` dosyasını sağlayan bir proje doğrulamadan geçemez.

Dağıtımdan önce kapı sonuçlarını ve yapay nesne listesini okuyun. Bildirim neyin
derlendiğini; arka plan programının denetim izi ise bir yığının hangi sürümü
aldığını açıklar.

## Neyin derlendiğini ve neyin çalıştığını anlama {#understand-what-is-built-and-what-is-running}

Bir proje birden fazla yığına (stack) sahiptir. Sürüm (release), çeşitli yığınlara dağıtılabilen depolanmış bir derlemedir; onu derlemek veya indirmek herhangi bir uygulamayı başlatmaz. Bu gözlemleri birbirinden ayrı tutun:

| Kanıt | Neyi ortaya koyar |
| --- | --- |
| Sürüm bildirimi | Kaynak commit'leri, derleme geçitleri ve paketlenmiş yapıtlar |
| Güncel yığın envanteri | Gözlemlenen süreç durumu, uygulama sayıları ve düğüm erişilebilirliği |
| Son kaydedilen dağıtım | Söz konusu yığın için en son `stack.start` denetim kaydı |
| Doğrulama kanıtı (attestation) | Probların hangi yığında, ne zaman ve neyi ölçtüğü |
| Git yayınlama anlık görüntüsü | Derleme zamanında kaydedilen kaynak yayınlama sonucu; yeni derlemeler tanımlı origin'i sorgular |

Console'da projeyi seçin ve **Sürümler** bölümünü açın. **Dağıtım durumu**; yığınları, yerleşimi, çalışan/yapılandırılmış uygulama sayılarını ve son kaydedilen dağıtımı listeler. Aynı görünüm sürüm ve yığın ayrıntılarında da yer alır. Yığın ve sürüm bağlantıları bu görünümleri birbirine bağlar. Yapıt listesi, seçili proje filtresi kapsamında denetleyici üzerindeki depolamayı sayar; etkin dağıtımların sayısını göstermez. **Yüksek ana makine yükü**, kontroller tamamlandığında derleme ana makinesinin beş dakikalık yük ortalamasının CPU çekirdeği sayısının üzerinde olduğunu kaydeder; geçit sonuçları ayrı tutulur.

Örneğin, `dev: stopped, Apps 0/6` ve `test: running, Apps 6/6`, yalnızca uzak yığının çalıştığı iki yapılandırılmış yığını tanımlar. `test` yanında görünen geçmiş bir sürüm, sonraki güncellemelerden sonra bu süreçlerin hâlâ o derlemeyi kullandığını kanıtlamaz. Güncel süreç sahipleri (owners) doğrulanmış başlatma makbuzları (launch receipts) bildirir: sürüm kimliği, özgün bildirim SHA-256'sı, yapıt SHA-256'sı, başlatma kimliği ve doğrulama zamanı her süreç gözlemiyle birlikte taşınır. Console, yalnızca gözlemlenen her çalışan uygulamanın eksiksiz ve tutarlı başlatma kanıtına sahip olması durumunda **Başlatma sürümü doğrulandı** durumunu gösterir. Eksik eşler, eski sahipler, çakışan bildirimler ve karışık sürümler açıkça belirtilmeye devam eder. Bir makbuz başlatma sırasında kabul edilen yapıtı tanımlar; belleğe halihazırda yüklenmiş kodu sürekli olarak denetlemez. Başlatma kimliğini asla son denetim kaydından, bir dizin adından veya bir derleme önbelleği işaretçisinden çıkarmaya çalışmayın. Erişilemeyen bir düğüm veya başarısız envanter isteği durdurulmuş ya da boş olarak değil, bilinmeyen olarak kalır. Başlatma makbuzları düğüme, süreç sahibine ve yerel dosya sistemine güvenir; ele geçirilmiş bir ana makineye veya aynı işletim sistemi kullanıcısı ayrıcalıklarına sahip başka bir sürece karşı imzalanmış uzak doğrulamalar değildir.

Sahip ayrıca, makbuzdaki `launchId` değerinden bağımsız olarak uygulamanın güncel `generation` bilgisini bildirir. Sahip bir `generation` sağladığında, paylaşılan okuyucu bunların eşleşmesini gerektirir. Bu durum iş parçacığı çalışanlarını, süreç havuzlarını ve tek bir ana PID'si olmayan yalnızca çalışan (worker-only) uygulamaları da kapsar; `pid: null` böyle bir uygulamanın durduğu anlamına gelmez. Bir alt sürecin yenilenmesi mevcut makbuzu geçersiz kılar. Kurulu uygulamalar için otomatik yenileme, yeni süreç başlatmadan önce özgün yürütülebilir dosya ve yükleyici ortamı doğrulamasını tekrarlar. Üyelik oturduktan sonra sahip kurulu sürümü yeniden denetler ve yalnızca bu kontrol boyunca gözlemlenen kesin, canlı denetleyici alt süreçlerini ve havuz çalışanlarını onaylar. Değiştirilmiş bir dosya, başarısız kabul, eksik çalışan veya eşzamanlı durdurma durumları nedeni açıkça **bildirilmemiş** olarak tutar. Dolayısıyla normal çalışan yenilemesi, tüm uygulamayı yeniden başlatmaya gerek kalmadan yeniden doğrulanmış bir makbuz alabilir. Kısmen tamamlanmış bir yeniden boyutlandırma gerçek üyeleri doğrulayabilir; hazır olma durumu ile istenen çalışan sayısı ayrı gözlemler olarak kalır.

Eski veya hatalı biçimlendirilmiş bir nesil, pozitif bir PID ile kurtarılamaz. Nesil bilgisi olmayan eski sahipler PID tabanlı okumalarını korur; ana PID'si olmayan uygulamalar ise güncel bir sahip başlatmalarını gözlemleyebilene kadar **bildirilmemiş** olarak kalır. Yalnızca arka uç güncellemesi bu eksik kanıtı üretemez. Dağıtık yığınlarda her fiziksel kopya kendi nesil ve makbuz bilgisini taşır; toplu bir özet satırı asla erişilemeyen bir kopyanın yerine geçmez.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Bu salt okunur komut, Console ile aynı modeli kullanır. `0` çıkış kodu mevcut gözlemlerin raporu çözümlediğini; `2` bildirilmemiş güncel bir sürüm veya erişilemeyen geçmiş/envanter dahil eksik kanıt olduğunu; `1` ise komut başarısızlığını ifade eder. JSON çıktısı `inventory`, `history` ve yığın başına `runningRelease` alanlarını ayırır. Daha eski `list` ve `show` JSON çıktıları uyumluluk için `deployedOn` alanını korur ve anlamını `deploymentEvidence: "audit-history"` ile belirtir.

Başlatma kanıtı eksik olduğunda veya bir kurulumun değişmiş olabileceği durumlarda, yığının Dağıtım durumu satırındaki **Kurulu dosyaları incele** seçeneğini veya CLI'da `--inspect-installed` bayrağını kullanın. Bu işlem görüntüleyicilere açık, açıkça tetiklenen salt okunur bir işlemdir; durum yoklaması sırasında asla çalışmaz ve uygulamaları hiçbir zaman yeniden başlatmaz. Düğüm, okuma işlemini sürecin, başlangıç zamanının ve giriş noktasının güncel sahip gözlemlerine bağlar; ardından saklanan arşivlerin ve güncel önyükleyicinin (bootstrap) özetini çıkarır. Denetleyici, arşiv SHA-256 değerini **ve bayt sayısını** eşleşen her proje bildirimiyle karşılaştırır.

Sonuç, saklanan bir temel sürümü kurulu değişikliklerden ayırır. Değiştirilmiş bir önyükleyici veya farklı bildirilen bir çerçeve derlemesi **değiştirilmiş** olarak işaretlenir. Yeniden kullanılan yapıtlar birden fazla sürümle eşleşebilir: tüm adaylar belirsiz olarak görünür kalır. Eşleşen bir önyükleyici yalnızca kısmi bir kurulum kontrolüdür; diğer dosyalar ve belleğe yüklenmiş içerik doğrulanmış sayılmaz. Disk gözlemleri asla başlatma makbuzu oluşturmaz. Eksik arşivler, desteklenmeyen düğüm arka uçları, erişilemeyen derleme damgaları, katalog hataları ve inceleme sırasındaki değişiklikler sahte bir eşleşmeye dönüşmek yerine açıkça raporlanır. JSON çıktısı `runningRelease` alanını değiştirmeden ayrı bir `installed` koleksiyonu ekler; değişiklikler, belirsizlik veya tamamlanmamış inceleme durumları da `2` çıkış koduyla sonlanır.

İnceleme sınırlandırılmıştır: düğüm başına bir tarama, en fazla 32 uygulama tanıtıcısı, kurulum başına sekiz arşiv, arşiv başına 512 MiB ve düğüm başına 2 GiB arşiv girdisi. Arşiv alt süreçlerinin on saniyelik zaman aşımı ve sınırlı çıktısı vardır; düğümün disk çalışması ise 45 saniyelik bir zaman sınırına tabidir. Bir yığın, dört eşzamanlı istekle en fazla 16 düğümü inceler ve zaman bütçesi nedeniyle hariç tutulan düğümleri raporlar. Daha büyük kurulumlar veya eksik kaynaklar ayrı bir bütünlük incelemesi gerektirir. Görüntüleyiciden hiçbir dosya yolu, ortam değişkeni veya arşiv içeriği kabul edilmez.

Nötr **Geçmiş: test** etiketi kaydedilmiş bir dağıtımı ifade eder. **Git: yayınlama kaydedildi** etiketi, bildirimin olumlu bir kaynak yayınlama sonucu kaydettiğini gösterir. **Git: yayınlanmamış kaynak** etiketi, açıkça yerel bir kaynak dahil olmak üzere olumsuz bir sonuç kaydettiğini ifade eder. **Git: doğrulanmamış** etiketi ise derleyicinin yayınlama durumunu doğrulayamadığını belirtir. Bu etiketler kaynak kanıtını tanımlar; localhost üzerinde çalıştırmayı, yapıt deposu yükleme durumunu veya bir Git sunucusunun güncel erişilebilirliğini ifade etmez.

Yeni derlemeler, tanımlı origin'in güncel dallarını ve etiketlerini sorgular. Yalnızca önbelleğe alınmış uzak referanslar yayınlamayı kanıtlayamaz. Daha eski bildirimler, kendi derleyicilerinin yaptığı daha zayıf uzak izleme gözlemini korur; Console'u yükseltmek bu makbuzları güçlendirmez veya yeniden yazmaz. Yeni gözlemi elde etmek için yeniden derleme yapın. Mevcut `requireOnRemote` yığın politikası kaydedilen sonucu değerlendirmeye devam eder; böylece bir yükseltme, sabitlenmiş sürümleri veya geri almayı sessizce geçersiz kılmaz.

İçe aktarılan yapılandırmalar çalışma zamanı ad alanlarını (namespace) korur. Dağıtım durumu bu ad alanını kanonik proje/yığın ile birleştirir ve en yeni kaydı seçer. Çakışan kayıtlar veya geçersiz zaman damgaları açık bir belirsizlik olarak kalır; ek bir proje kaydı gerekmez.

Tarayıcı uyumlu `@omnitron-dev/omnitron/release-reading` giriş noktası, diğer istemciler için `readReleaseDeploymentState`, `stackDeploymentHistory` ve `readSourcePublication` işlevlerini dışa aktarır. Herhangi bir kaynak sağlama, başlatma, durdurma veya dağıtım yapmadan mevcut yığın ve denetim API'lerini birleştirir.

## Bağımlılık kimliği {#dependency-identity}

Yerel SDK geliştirme için yönetilen pnpm kancasını (hook) yüklemek veya yükseltmek amacıyla `omnitron sdk init` komutunu çalıştırın. Göreli `file:` ve `link:` geçersiz kılmaları, geçişli bağımlılıklar dahil olmak üzere geliştirme profilindeki tüketici çalışma alanından çözümlenir. Yayınlanmış paketler için `omnitron sdk registry`, depoya eklenmiş arşivler için `omnitron sdk vendored` komutunu kullanın.

Yerel paket demeti, çalışma alanı paketlerini ve yerel `file:` arşiv geçersiz kılmalarını taşır. pnpm'den etkin geçersiz kılmaları ister, her arşivin paket adını doğrular ve sürümü ile SHA-256 özetini `BUNDLE.json` dosyasına kaydeder. Hedef ortam aynı baytları kurar. Eksik bir arşiv veya kaynak çalışma alanının dışındaki bir arşiv, sessizce yayınlanmış paketi seçmek yerine derlemenin başarısız olmasına yol açar. Kopya, paket demeti tamamlanmadan önce yeniden doğrulanır; paketleme sırasında bir arşivin değiştirilmesi derlemeyi başarısız kılar. Aynı sürümdeki değiştirmeler dahil olmak üzere arşiv içerikleri, çözümleme yapılandırması ve kilit dosyaları da uygulama derleme önbelleğine dahil edilir.

Doğrudan bağımlılıklar ve isteğe bağlı bağımlılıklar, geçişli tüketicilerle aynı geçersiz kılmayı kullanır. Kayıt defteri sürüm geçersiz kılmaları da korunur. Platforma özgü ikili dosyalar hedefte kurulur; bir macOS `node_modules` ağacı asla Linux'a kopyalanmaz. Bir bağımlılığı npm'e yayınladıktan sonra sürümünü ve kilit dosyasını güncelleyin, yerel arşiv geçersiz kılmasını kaldırın ve dağıtımdan önce temiz bir kurulumu doğrulayın.

### Kayıt defterinden bir bağımlılığı doğrulama {#promoting-a-dependency-from-npm}

Eşgüdümlü bir Xec veya Kysera sürümü için her tam sürümü yayıncının kaydettiği SHA-512 değeriyle karşılaştırın. Kabul edilmiş bir yükleme, bir dağıtım etiketi ve indirilebilir bir tarball farklı zamanlarda görünür hale gelebilir. Kurulumla aynı dizini test etmek için yeni bir önbellekten paket adı ve tam sürümle indirme yapın. npm yüklemeyi kabul ettikten sonra bu okuma `ETARGET` döndürürse, özgün makbuzu saklayın ve kayıt defteri dizini güncellendikçe okumayı yeniden deneyin.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

İndirilen baytların SHA-512 özetini hem kayıt defteri bütünlüğüyle hem de hazırlık makbuzuyla karşılaştırın (Omnitron 0.4.45, Xec `0.13.11` ve Kysera `0.10.8` sürümlerini sabitler). Tüm grup eşleştiğinde, bildirimleri ve kilit dosyasını birlikte güncelleyin. Herhangi bir minimum sürüm yaşı istisnasını kesin, doğrulanmış bir paket sürümüyle sınırlı tutun. Aynı Node yürütülebilir dosyası, pnpm sürümü ve hedefle ayrı temiz çalışma kopyalarından iki derleme çalıştırın. Çalışma zamanını, uygulama arşivlerini ve statik varlıkları karşılaştırın; ardından ortaya çıkan arşivlerin hedef çalışma zamanına kabulünü test edin. Canlı sürüm kayıtları özgün özetlerine başvurmaya devam eder.

### Uzak bir aktarımı izleme {#following-a-remote-transfer}

Proje çalışma alanında **Dağıtımlar** bölümünü açın veya `omnitron --json stack progress <project> [stack]` komutunu çalıştırın. Her uzak yığın başlatması, düğümleri genelindeki kaynak sağlama ve teslimat için tek bir işlem kimliği atar. Bu kimliği, zaman damgasını veya seçili sürümü kopyalamak için **Aktarım ayrıntıları** bölümünü genişletin. Aynı ana makineyi ve uygulama adını paylaşan iki yığın ayrı gözlemlere sahiptir. Her yığın, düğüm ve uygulama için en son rapor denetleyici belleğinde tutulur. Daha eski bir denetleyici, çalışma alanı kimliği olmayan raporlar sağlayabilir; Console bunları açık bir denetim öğesinin arkasında tutar. Kaydedilmiş başlatmalar için **Denetim**, bir sürecin hangi yapıtı yüklediğine dair kanıtlar için **Sürümler** bölümünü kullanın.

## Bağlı kaynak çalışma kopyalarını doğrulama {#validate-linked-source-checkouts}

Geliştirme uygulamaları kardeş (sibling) bir Omnitron çalışma kopyasını paylaşabilir. Sürüm derleyicisi bu göreli yerleşimi, sabitlenmiş commit'lerin temiz klonlarıyla yeniden üretir. Uygulama araçları yalnızca Node için sunulan `@omnitron-dev/omnitron/source-layout` giriş noktası üzerinden aynı doğrulamayı kullanabilir:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planlayıcı birden fazla harici kaynak kökünü, çalışma alanı dışı hedefleri ve yalıtılmış derleme dizininin dışına çıkan yerleşimleri reddeder. Araçlar ayrıca kurulu bağlantıların ve paket bildirimlerinin var olduğunu da doğrulamalıdır. Yayınlanmış bağımlılıklar kardeş çalışma kopyası yerleşimine ihtiyaç duymaz. Bu doğrulamayı izin verilen bir bağlantı sayısı sınırıyla değiştirmeyin: bir çerçeve modülü eklemek, bir yerleşimin yeniden üretilebilir olup olmadığını değiştirmez.

## Dağıtılan sistemi doğrulama {#verify-the-deployed-system}

Bir doğrulama kaydı (attestation), probların belirli bir yığın üzerindeki bir sürüm hakkında neleri ölçtüğünü kaydeder.
Derleme başarısı tek başına dağıtılan uygulamanın çalıştığını kanıtlamaz.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node`, sürümün kendi problarını yığının düğümüne hazırlar ve bunları
dağıtım kiralaması (deployment lease) altında çalıştırır. Prob uygulamasını proje sağlar.
Daemon, sonuçları ve prob kaynaklarının köken bilgilerini kaydeder.

Bunun yerine önceden toplanmış bir sonucu göndermek için:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Tek bir giriş modu kullanın: `--on-node` veya `--from`. Daemon, doğrulama kaydının
güncelliğini dağıtım geçmişine göre kontrol eder. Kaydedilmiş bir prob başarısızlığı
başarısızlık olarak kalır; sonucun saklanması onu geçen bir kapıya dönüştürmez.

## Bir sürümü makineler arasında taşıma {#move-a-release-between-machines}

Daemon yapılandırmasında `releaseStore` ayarını yapılandırın ve kimlik bilgisini
kasada (vault) saklayın. Aktarım komutları artifakt deposunu kullanır:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Bir çekme (pull) işlemi, alınan sürümü yerel olarak kullanılabilir hale getirmeden önce kontrol eder.
`--root <dir>` yerel sürüm kök dizinini değiştirir. `push --repair`, bir deponun
hasarlı olduğu tespit edildiğinde nesneleri yeniden yazar; bu açıkça belirtilen bir onarım işlemidir.

### Derleme düğümünde özel S3 {#private-s3-on-a-build-node}

Tek bir S3 kovası (bucket), farklı makinelerdeki derleyicilere hizmet verebilir. Derleyiciler doğrudan ulaşabiliyorsa HTTPS uç noktasını kullanın. Loopback arayüzüne bağlanmış bir MinIO hizmeti için, depolama ana bilgisayarındaki derleyiciyi yerel uç noktasıyla yapılandırın. Diğer derleyicilerde ise daemon yapılandırmasına aynı kovaya giden bir SSH rotası ekleyin. Omnitron, her aktarım için özel bir yönlendirme soketi açmak üzere Xec kullanır. CLI, derleme işleri ve Console aynı yapılandırmayı kullanır.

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

SSH hizmet hesabının yalnızca bildirilen sayısal loopback adresine ve bağlantı noktasına yerel yönlendirme yapabilmesi yeterlidir. Anahtarını yalnızca bu hedefle kısıtlayın. Kabuk oturumlarını, ajan yönlendirmeyi, PTY'leri ve uzak yönlendirmeyi devre dışı bırakın. Şifrelenmiş bir özel anahtar, `ssh.passphrase` alanında bir kasa (vault) girdisini adlandırabilir. Rotayı etkinleştirmeden önce, düğüm kaydı veya başka bir güvenilir kanal üzerinden SSH sunucu parmak izini doğrulayın. S3 anahtarı erişimi bağımsız olarak kontrol eder. Bir yazıcıyı (writer) kendi projesinin nesneleriyle sınırlandırın ve okuyuculara yalnızca doğrulanmış sürümleri çekmek için gereken erişimi verin.

Yapılandırılmış hedefi görmek için `omnitron release preflight` komutunu çalıştırın veya **Sürümler → Sürüm derle** ekranını açın. Bu inceleme yapılandırmayı okur. Gerçek teslimatı; kontrol edilmiş bir sürümü yayımlayarak, başka bir ana bilgisayarda çekerek ve indeks SHA-256 özetini karşılaştırarak doğrulayın. Kapalı bir SSH rotası aktarımı iptal eder. İşlemin tekrarlanması S3 indeksini kontrol eder. Rota yapılandırılmadığı sürece farklı makinelerdeki loopback uç noktaları ayrı hizmetlere işaret eder. İsteğe bağlı SSH yapılandırmasını devreye almadan veya paylaşılan bir kovaya format 2 indeksleri yazmadan önce tüm katılımcı istemcileri yükseltin.

Paylaşılan bir depo için her projenin öneki (prefix) adına bağımsız yazıcı kimlik bilgileri, tüketicilere ise salt okunur kimlik bilgileri verin. Yazıcılara kendi proje nesneleri üzerinde koşullu PUT ve GET yetkisi tanımlayın. Yönetici kimliğini depolama ana bilgisayarında tutun. Bir çalışma profili atamadan önce sentetik bir sürümle erişimi doğrulayın. Bir okuyucu yazma işleminde başarısız olmalı, bir derleyici başka bir projenin önekine yazamamalı ve bilinen bir indeks için yapılan anonim GET isteği başarısız olmalıdır. Katılımcı her ana bilgisayarda yapılan bir çekme işleminden ve kesintiye uğramış bir aktarımdan sonra gerçek indeks özetini ve arşiv baytlarını karşılaştırın.

Yalnızca yönlendirme yapan bir OpenSSH hesabı `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` ve `MaxSessions 0` ayarlarını kullanabilir. Bu hesap için Unix-soket ve ters yönlendirmeyi, ajan yönlendirmeyi, X11'i ve PTY atamasını devre dışı bırakın. Düğüm başına ayrı bir anahtar düzenleyin ve yetkilendirilmiş açık anahtarları hesap tarafından okunabilir yapın. Geçerli `sshd -T -C` ilkesini doğrulayın ve izin verilen ile reddedilen bir hedefi test edin. SSH kimlik bilgilerini ve S3 kimlik bilgilerini ilgili düğüm kasalarında saklayın.

S3 sunucusunun koşullu yazma işlemlerine uyumluluğunun yanı sıra güvenlik desteğini de kontrol edin. Eylül 2025 tarihli arşivlenmiş MinIO Community imajı, satıcı güvenlik duyurusunda belgelenen koşullar altında sahte imzasız-kuyruk (unsigned-trailer) yazma işlemlerini kabul etmektedir. İzole edilmiş bir kova ve özel ağ bir istek imzasını doğrulamaz. [MinIO güvenlik duyurusu](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Kurtarılabilir artifaktları saklama {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

`--yes` olmadan temizleme (prune) komutu neleri kaldıracağını raporlar. RPC (`OmnitronRelease.prune`)
üzerinden ve Console **Sürümler → Temizle** ekranında silme işlemi, önizleme tarafından döndürülen
64 karakterlik onaltılık `review` özetini gerektirir (eski `apply: true` reddedilir) ve proje bazlı
kapsamlandırmayı destekler. Uygulanan temizleme; en son dağıtım kayıtları ve etkin yığın seçimleri
(`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` ve
worker veya consumer kanıtları) tarafından belirtilen sürümleri korur. Bu geçmişe ulaşılamıyorsa
veya kaydedilmiş bir sürümün kimliği yoksa, normal uygulanan temizleme işlemi reddeder. Bu koruma
mevcut süreç kimliğini doğrulamaz; silme işleminden önce kurtarma artifaktlarını açıkça saklayın ve
bant dışı dağıtımları inceleyin.

Bir artifaktı saklamak kurtarmanın yalnızca bir parçasıdır. Önceki bir uygulamanın
mevcut şemayla hâlâ uyumlu olması gerekir. Bkz.
[Üretime hazırlık](../deployment/production-readiness.md).

## Proje aracı entegrasyonu {#project-tool-integration}

Uygulamaya özgü problar ve hesap araçları uygulama deposuna aittir.
Omnitron düğüm aktarımını, dağıtım koordinasyonunu ve
konteyner adreslerini sağlar.

Konteyner ortamı `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` ve `<PROJECT>_GATEWAY_CONTAINER` değişkenlerini kullanır. Ad alanı
kayıtlı proje adından gelir; büyük harfe çevrilir ve noktalama işaretleri alt çizgiyle
değiştirilir. Değerler yığının gerçek konteyner önekini kullanır. Bu nedenle
`sample` adlı bir proje, konteynerleri özel bir önek kullansa bile `SAMPLE_PG_CONTAINER`
değişkenini alır.

Bu sözleşme, özel bir uygulamanın kimliğini çerçevenin bir parçası haline getirmeden
bir entegrasyon test ortamı olarak kalmasını sağlar.

Operatör tarafındaki TypeScript araçları `@omnitron-dev/omnitron/operations` altından
`createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` ve
`StackInfrastructureManager` bileşenlerini içe aktarabilir.
Bu bir sunucu/CLI giriş noktasıdır: tarayıcı paketlerinin dışında tutun ve
daemon'ın aktarım kimlik bilgilerini kasasında saklamasına izin verin. Standart CLI ve Console
hatları, dağıtımları çalıştırmak ve takip etmek için ana arayüz olmaya devam eder.

### Dağıtım makbuzunu doğrulama {#deployment-target}

Bir Pipeline, bir derlemeyi hazırladıktan (staging) sonra başarıyla tamamlanabilir. Amaçlanan
uygulamayı da etkinleştirip etkinleştirmediğini anlamak için kaydedilen hedefi ve
yürütme makbuzunu ayrı ayrı kontrol edin.
`@omnitron-dev/omnitron/deployment-target` içindeki yardımcılar üç soruyu yanıtlar.

| Soru | Kontrol |
| --- | --- |
| Bu hedeflenen rota mı? | `registeredDeploymentTarget`, yeniden deneme veya bağımlılık olmadan tek bir koşulsuz Xec adımından `OMNITRON_DEPLOYMENT_TARGET` değerini okur. Hedef; proje, yığın, düğüm kimliği, operatör commit'i, revizyon ve artifakt özetini bağlar. Düğüm, adımla eşleşmelidir. |
| Bu incelenen istek miydi? | `matchesDeploymentRequest`, çalıştırma ve Pipeline kimliklerini, beklenen tanım revizyonunu, hedefi ve isteğe bağlı inceleme özetini karşılaştırır. Parametreli bir çalıştırma bu koşulu sağlayamaz. |
| Etkinleştirme bildirdi mi? | `deploymentConfirmed`, çalıştırmanın ve tekil Xec adımının başarılı olmasını, çıkış kodunun sıfır olmasını ve yalnızca `status: "confirmed"` ile eşleşen `deployment` alanını içeren bir son JSON satırını gerektirir. |

Kapsamlı keşfin ilk iki sonucu üzerinde `checkedDeploymentCatalog` kullanın.
Kapsamı yok sayan eski denetleyicilerden gelen ilgisiz satırları reddeder.
Kaydedilmiş bir rota yetki vermez. Mevcut süreç durumu için
[çalışan sürüm](#understand-what-is-built-and-what-is-running) bölümünü inceleyin.

## Komut referansı {#command-reference}

| Komut | Amaç |
| --- | --- |
| `omnitron release build <project>` | Sabitlenmiş proje ve çalışma zamanı commit'lerini derle |
| `omnitron release list` | Denetleyici artifaktlarını ve kaydedilmiş dağıtım geçmişini listele |
| `omnitron release status <project>` | Yığın yerleşimini, süreç durumunu ve ayrı dağıtım geçmişini gözlemle |
| `omnitron release show <id>` | Commit'leri, kapıları ve artifaktları incele |
| `omnitron release attest <id>` | Bir yığın için prob sonuçlarını kaydet |
| `omnitron release push <id>` | Yapılandırılmış artifakt deposuna yükle |
| `omnitron release pull <id>` | Depolanmış bir sürümü çek ve doğrula |
| `omnitron release prune` | Saklama temizliğini önizle veya uygula |

Tam seçenek kümesini görmek için bir komutta `--help` kullanın.

## Çalışan sürüme zarar vermeden hazırlık yapın {#prepare-without-damaging-the-running-release}

Uzak uygulama kurulumu, paket sürümü ve artifact özetiyle (digest) tanımlanan ayrı bir dizin kullanır. Bir paket sürümünün yeniden kurulması o anda çalışmakta olan dizini temizlemez. Başarısız bir aktarım, arşiv doğrulaması veya hedef kontrolü mevcut uygulama dosyalarını olduğu yerde bırakır. Denetlenen (checked) sürümler varışta hiçbir zaman paket kurulumu yapmaz. Açık eski geliştirme paketi (legacy development bundle) yolunun ayrı kurulum ve motor kontrolleri vardır; reddedilen bir denetlenen sürüm için geri dönüş (fallback) yolu değildir.

Kurulum makbuzu (installation receipt); değiştirilmemiş uygulama SDK'sını ve yükünü (payload), üretici ve tüketici kimliklerini, tam yürütme hedefini ve fiziksel sahip (owner) bağlamasını kaydeder. SDK baytları eşleşse bile başka bir sahibin makbuzunun yeniden kullanılması reddedilir. Hazırlık aşaması bir uygulama modülünü değerlendirmez (evaluate). Kurulmuş bir girdi, önyükleme içebakışı (bootstrap introspection) veya betik yürütülmesinden önce makbuz kontrolünden geçmelidir; eksik veya değiştirilmiş bir makbuz onu sessizce bir geliştirme uygulamasına dönüştüremez.

Her düğüm (node) için, yeni önyükleme (boot) tanımları yayımlanmadan önce seçilen tüm artifact'lerin başarıyla kurulması ve geçişlerinin (migration) tamamlanması gerekir. Bir hazırlık başarısız olursa o düğümdeki hiçbir aday etkinleştirilmez. Daha önceki başarılı geçişler zaten işlenmiş (commit) olabilir: bu işlem, uygulama veritabanları genelinde tek bir işlem (transaction) değildir. Geriye dönük uyumlu şema değişiklikleri ve doğrulanmış veritabanı yedekleri kullanın.

Yayımlama (publication) işlemi, seçilen dağıtımın dışındaki uygulamaların tanımlarını korur, açık konak yükseltme (host-upgrade) sözleşmesinin kancalarını (hooks) muhafaza ederken sürüm yollarını günceller ve özel önyükleme dosyalarını atomik dosya değiştirme yoluyla yazar. Düğüm içi özel bir kayıt anlık görüntüsü (registration snapshot), bir yayımlama/kayıt hatasının ardından önceki yapılandırmanın geri yüklenmesini destekler. Çok dosyalı bir yayımlama kesintiye uğrayabilir; konak yükseltme ön kontrolü (preflight) tutarsız yapılandırmayı reddeder. Yapılandırmanın geri yüklenmesi tek başına çalışan süreçlerin geri alındığını kanıtlamaz; uygulama sağlığını ve dağıtım sonucunu inceleyin.

### Çalışan checkout'un ilerisinde derleme yapın {#published-source}

Temiz ve kayıtlı bir checkout'un A revizyonunda kalması gerekirken yayımlanmış dalının B revizyonu için hazır olduğunu varsayalım. Tek bir `xec update stack-auto` işlemi için, ayrı bir özel ilkede `builder` altına bir `publishedSource` nesnesi ekleyin. Bu nesne tam olarak üç alan alır.

| Alan | Gerekli kanıt |
| --- | --- |
| `localCommit` | A'nın tam SHA değeri. Checkout edilen dal, yerel dal referansı ve HEAD birbiriyle uyuşmalıdır. |
| `commit` | B'nin tam SHA değeri; A'dan türeyen farklı bir commit olmalıdır. Hem yerel uzak-izleme (remote-tracking) referansı hem de uzak depo (remote) tarafından duyurulan dal B'yi işaret etmelidir. |
| `remoteSha256` | Onaylı getirme (fetch) URL'sinin sonunda yeni satır olmadan küçük harfli SHA-256 değeri. Uzak deponun tek bir getirme URL'si ve onunla birebir aynı tek bir gönderme (push) URL'si olmalıdır. |

Düzenleyici (issuer), kayıtlı checkout'u ve bağımlılıklarını olduğu yerde bırakarak doğrulanmış izleme referansından temiz bir anlık görüntü derler. Gönderimden (dispatch) önce revizyonlardan birinde veya uzak depoda yapılan bir değişiklik güncellemeyi engeller. İnceleme, hazırlık, etkinleştirme ve kaybolan bir yanıt sonrası mutabakat için aynı ilkeyi koruyun. Sonradan yapılan bir dal değişikliği, gönderilmiş bir işlemin çalışıp çalışmadığını size söyleyemez. Başka bir karar vermeden önce makbuzunu inceleyin.

Bu mod `--watch` seçeneğini dışlar. Yerel dalı izlemek için `publishedSource` alanını atlayın. Bir arka uç devri (backend handoff) için [geçmiş bağlama makbuzlarını](./backend-handoff.md#historical-mounts) ayrıca doğrulayın.

### Seçici testler, issuer derlemeleri ve çevrimdışı paketler {#selective-tests-and-issuer-builds}

- **Seçici test önizlemesi ve yürütmesi:** bir derlemeyi başlatmadan önce sabitlenmiş bir revizyonda hangi test kapılarının (test gates) çalıştırılacağını önizleyin:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (döndürülen `--test-scope <digest>` parametresinin iletilmesi derlemeyi tam olarak bu seçime bağlar; `--test-base` geçmişi olmayan sığ klonların etkilenen bir kümeyi kanıtlayamayacağını unutmayın). Seçici kapılar uygulayan projeler `scripts/gates.mjs --only=...` arayüzünü sunar. Üretici artifact'lerini içe aktaran yığınlar (stacks), `StackReleaseRequirements` içinde `release.requiredProducerGates` gereksinimini de zorunlu kılabilir.
- **Issuer derlemeleri ve çevrimdışı kayıt defteri paketleri:** sürüm derlemesini
  `omnitron release build ... --issuer <node-id> --run-id <uuid>` ile kayıtlı (enrolled) bir issuer düğümüne devredin (veya derleme planını `omnitron release plan-build ... --capture-for --workflow --issuer ...` ile inceleyin). Canlı kayıt defteri (registry) erişimi olmayan Linux x64 issuer derlemeleri için `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` aracılığıyla doğrulanmış bir çevrimdışı yansı (offline mirror) sağlayın.
- **Çevrimdışı web alt ağacı ve yerel (native) `sourceStamp` doğrulaması:**
  `inspectReleaseArtifact`, hem statik web derlemeleri için `subtree: { directory, manifestSha256, artifactSha256 }` alanını hem de yerel artifact'ler için `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) alanını doğrular.
- **Vendor'lanmış SDK benimseme ve geri alma hazırlığı:** temiz bir Omnitron revizyonunu
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` ile vendor'layın ve `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` aracılığıyla benimseyin. Bir tüketici yığınını yeni bir kayıt defteri SDK sürümüne geçirmeden önce, geri alma anlık görüntüsünü `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` ile hazırlayın.

### Değişmez statik varlık havuzları {#immutable-static-asset-pools}

Kullanıcılar ön yüz dağıtımları sırasında açık sekmeler tuttuğunda `ChunkLoadError` hatasını önlemek için, önceki karma değerli (hashed) varlıkları konağın `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` konumundaki değişmez varlık havuzunda saklayın:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Her istek, `(project, stack, app)` sahibini ve tam dizin SHA-256 bildirimini (manifest) beyan eder. Yayımlama işlemi, farklı baytlara sahip URL çakışmalarını reddeder, çökme kurtarması için kalıcı bir bekleyen bildirim kaydeder ve mevcut olmayan varlıklar için (asla bir SPA HTML geri dönüşü değil) `Cache-Control: no-store` üstbilgisiyle gerçek `404` yanıtları sunar. Sunucu tarafı dağıtım betikleri `@omnitron-dev/omnitron/operations` içinden `RemoteDeployer.carryPreviousBuildForward` (sahip kapsamlı), `immutableAssetsRoot(owner)`, `publishLocalAssets` ve `verifyLocalAssets` (`LocalAssetProof`) öğelerini kullanabilir.

### Eski site trafik sunarken ağ geçidini hazırlayın {#prepare-gateway}

Doğrudan bir ağ geçidi (direct gateway) için hazırlamayı (staging) **ilk** Files teslimatı sırasında isteyin. İncelenmiş bir uygulama ilkesine sahip derlenmiş bir denetleyici (controller) checkout'undan, geçiş yapmadan önce sonucu incelemek için hazırlık aşamasında durun.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Hazırlık aşaması, özgün site canlı kalmaya devam ederken aday ağacı doğrular. Mevcut bir hazırlık, özgün girdilerini korur. Etkinleştirmede `preserve` geçişi çalışan altyapıyı ve incelenen kaynak ile hedef ağaçlarını kontrol eder. Bir geri dönüş (return) de seçilen nesli (generation) kontrol eder.

Sürüm mevcut bir OpenResty modülünü değiştiriyorsa, her iki eşin de `--stage-gateway-lua` seçeneğini desteklemesi gerekir. İlk hazırlıkta bunu `--stage-direct-gateway` ile birlikte ekleyin. Bağlanmış (mounted) ağaçta yalnızca `0644` moduna sahip tek bir normal `lua/<name>.lua` dosyası değişebilir. Dizin aynı ağ geçidi kapsayıcısında (container) salt okunur olarak bağlı kalmalıdır.

Korunan durdurma (retained stop) sırasında alıcı, bağlı baytları doğrular, yapılandırmayı test eder ve doğrulamanın ardından bir kez yeniden yüklemeye (reload) izin verir. Aynı ana süreç (master) altında kararlı yedek çalışan süreçler (workers) gözlemlemelidir. Ağ geçidi bakım çitlemesi (fencing), deploy ve notice anahtarlarında Redis Lua compare-and-set kullanır; hem konak yükseltmeleri hem de uygulama dağıtımları tek bir ağ geçidi nesli ve yoklama belirteci (probe token) altında `/` ve `/api/main/health` uç noktalarını doğrular (JSON `status: "online"` gerektirir ve SPA HTML geri dönüşünü reddeder). Uygulama dağıtım gönderimi `OmnitronProject.dispatchReviewedRelease` kullanır (kesintiye uğrayan bir gönderimin güvenli şekilde bir kez devam edebilmesi için tek kullanımlık denetleyici deneme sayaçlarını bağlar, en az 5 saniye arayla 3 yeni sağlıklı gözlem gerektirir ve `builder.sdk` ile çalışan havuzu tanıtıcılarını doğrular); katılımsız Linux dağıtımları `pnpm exec xec update deploy <policy>` üzerinden de yürütülebilir. Bir yanıt eksikse veya çalışan süreçler saparsa her iki derlemeyi, durdurma kaydını ve alıcı günlüğünü (journal) saklayın. Başka bir işlem yapmadan önce işlemin mutabakatını sağlayın. Yeniden yüklemeyi tekrarlamayın.

Doğrudan bir ağ geçidi yüklemesi yayımlamadan önce reddedilirse, alıcı CLI `GATEWAY_UPLOAD_REFUSED` ile çıkış yapar ve canlı seçiciyi (selector) veya çalışan uygulamaları değiştirmeden alıcı günlüğünü korur. Hem denetleyici hem de alıcı CLI, yalnızca statik tek bir yeniden denemeyi inceleyebilir:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

İnceleme ve yeniden denemede `--stage-direct-gateway` ve `--stage-gateway-lua` seçeneklerini atlayın; Xec özgün hazırlık girdilerini hazırlık günlüğünden kurtarır. İnceleme; özgün isteği, alıcıdaki her iki kurulu uygulama ağacını, canlı seçiciyi ve ret kanıtını doğrular (protokol 1, arşiv boyutu ve SHA-256 ile eşleşen dokunulmamış tek reddedilen yüklemeyi kontrol eder; protokol 2 ise tiplenmiş ret mührünü doğrular). Yeniden deneme; uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik ağacı hazırlar.

Korunan kapsayıcılara sahip yerel bir çalışma ağacı yığını için, tek bir yerel `lua/*.lua` değişikliğini Git commit'lerine ve canlı bağlı dosyalara karşı incelemek ve onaylamak üzere [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) bölümüne bakın. Etkin bir altyapı izleyicisi olmayan devre dışı bırakılmış bir yerel yığında soğuk önyükleme (cold boot) sonrasında, önce `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` ile korunan kapsayıcıları inceleyin (bu işlem `coldGateway: true` işaretini koyar ve `retainedGatewaySha256` kaydı için açık bir `--review <digest>` gerektirir), ardından `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` komutunu çalıştırın. Soğuk ağ geçidini onaylamak uygulamaları durdurulmuş halde tutar (`savedStart: null`, `launch: "separate-review-required"`) ve başlatma, SDK güncellemesi, yedekleme ya da veritabanı geçişi için yetki vermez.

`omnitron fleet publish-assets` değişmez genel varlıkları ayrıca saklar. Bir düğüm kimliği veya `--local` seçin ve `--request` ile sahibi ve sabitlenmiş kaynak envanterlerini sağlayın. Makbuz, eklenen ve yeniden kullanılan dosyaları raporlar. Bu, bir geçiş boyunca eski karma değerli parçaların (chunks) tarayıcılar için erişilebilir kalmasını sağlayabilir.

Dağıtım protokolü, yayımlamadan önce özel `0600` arşiv tanımlayıcıları (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB sınırı) ve tanımlayıcı-kimlik kontrolleriyle kayıtlı hizmet hesabı olarak çalıştırılan gizli alıcı komutları kullanır: `omnitron fleet verify-published` her iki kurulu uygulama ağacını ve sahip kanıtını doğrular, `omnitron fleet probe-static` hizmet hesabını ve özel kilit dizinini kontrol eder, `omnitron fleet receive-static` arşivi stdin üzerinden aktarır ve doğrular, `omnitron fleet review-static` ret kanıtını salt okunur olarak inceler, `omnitron fleet select-static` doğrudan seçiciyi kontrol eder veya değiştirir ve `omnitron fleet gateway-operation` onaylı bir yayımlamayı yönetir. Bu çalışanları elle çağırmak yerine incelenen dağıtım iş akışını çalıştırın. [Konak yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-UPGRADES.md) bakın.

Uyumlu bir aynı-SDK geri dönüş sürümünü hazırlamayı (`xec recovery-handlers`), geçmiş kayıt defteri geçiş programlarını doğrulamayı (`reviewRegistryCliRelease`) ve kayıtlı bir PostgreSQL veri sahibini koordine etmeyi (`xec migrate-release`) gerektiren eklemeli (additive) PostgreSQL geçişleri için [İncelenmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations) bölümüne bakın.

### Bir sonraki daemon başlangıcını doğrulayın {#verify-daemon-startup}

Kontrollü bir daemon yükseltmesinden önce Omnitron, hizmet veren envanteri yeni bir daemon'ın diskten yükleyeceği yapılandırmayla karşılaştırır. Eksik uygulamalar veya eskimiş sürüm yolları, daemon durdurulmadan önce ön kontrolü (preflight) başarısız kılar. Çatallanmış (forked) bir daemon'ın gerçek Node yürütülebilir dosyası yakalanır ve konağın genel Node bağlantısını değiştirmeden kontrollü yeniden başlatma için yeniden kullanılır. Systemd yükseltmeleri, yakalanan birimin çalışma zamanı bağlamasını korur. Geri yüklemenin ardından uygulamaya özgü sağlık kontrolleri geçmelidir.

Çalışma zamanı bulunmayan yeni düğümler varsayılan olarak Node 22.23.4 kullanır. Mevcut çalışma zamanları bir dağıtım tarafından genel olarak değiştirilmez. Başka yazılımlar çalıştıran bir konağı yükseltirken uygulama motoru uyumluluğunu kontrol edin ve açıkça kapsamlandırılmış bir çalışma zamanı veya denetleyici (supervisor) yapılandırması kullanın.
