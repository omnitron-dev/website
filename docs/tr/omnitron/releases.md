---
id: "tr/omnitron/releases"
slug: "/tr/docs/omnitron/releases"
title: "Sürümler ve doğrulama"
description: "Sabitlenmiş proje ve çalışma zamanı commit'lerinden derleyin, derleme çıktılarını doğrulayın, bir yığın üzerinde tasdikleyin ve bir kurtarma yolu saklayın."
locale: "tr"
canonicalId: "omnitron/releases"
canonicalSha256: "5ddac7f63569c6ef"
---

# Sürümler ve doğrulama {#releases-and-verification}

`omnitron release`, bir derleme çıktısı oluşturmayı onu dağıtmaktan ayırır. Bir sürüm,
uygulamalarını derlemek için kullanılan **proje commit'ini** ve **Omnitron commit'ini**
kaydeder. Derleme temiz klonlarda çalışır ve geçitlerini, çıktılarını ve
manifest'ini saklar.

## Yerel SDK geliştirme ve kayıt defteri dağıtımları {#local-sdk-development-and-registry-deployments}

Çalışma alanınız için [kayıt defterini yapılandırın](../getting-started/package-registry.md#project). Derleme çalıştırıcısına ayrı bir okuyucu verin. Bir sürüm oluşturmadan önce sabitlenmiş sürümlerin erişilebilir olduğunu doğrulayın.

Tam platform sürümlerini pnpm kataloğunuza ve bunun sonucunda oluşan kayıt defteri
kilit dosyasına commit'leyin. Yerel bir framework checkout'u ile `omnitron sdk init`,
tüketici deposu için küçük bir pnpm kancası hazırlar. Bu kancayı ve güncellenmiş
kilit dosyasını commit'leyin. Kurulu bağımlılıklarını değiştirmeden önce çalışma ağacı
uygulamalarını durdurun. Tüketici çalışma alanından:

```sh
omnitron sdk dev /work/framework --stack dev
```

Komut seçilen paketleri derler ve bunların çalışma alanı içe aktarıcıları
arasındaki fiziksel çözümlenmesini doğrular. `.omnitron/dev-sdk` altındaki özel bir
profil; normal kurulumlara, test komutlarına ve IDE'lere yerel geçersiz kılmaları
ve pnpm kilidini sağlar. Platformu düzenlerken komutu çalışır durumda tutun. Komut
kaynak değişikliklerini izler, başarılı derlemeleri bekler, ardından adı belirtilen yerel
yığında izleme politikası etkinleştirilmiş etkilenen çevrimiçi uygulamaları yeniler. Bir
Vite ön yüzü, seçilen paketlerin derlenmiş modüllerini normal HMR yolu üzerinden sunabilir.
Uygulama yeniden yüklemesini kendiniz yönetmek için `--stack` seçeneğini atlayın. Profili
ayrı kurmak için `--no-watch` kullanın. `omnitron sdk dev --stack dev` ile devam edin.
Kaydedilen seçim kalıcıdır, ancak izleyici bir ön plan işlemidir: bu komut sonlandığında
durur.

Seçimi değiştirmek önce mevcut bağımlılık kurulumunu ve derleme çıktılarını
`OMNITRON_DEV_CACHE` içinde saklar. Bu kurtarma kopyası, uygulama veritabanı
yedeklerinden ayrıdır: `sdk recover` komutunun yeniden derleme veya başka bir
bağımlılık çözümlemesi yapmadan birebir önceki SDK baytlarını geri yüklemesini
sağlar. Önbelleği, bildirilen saklanan baytlar için yeterli alana sahip bir geliştirme
birimine koyun. Açık bir tek seferlik yeniden derleme veya incelenmiş başlatma da
seçim zaten etkinken bir kurtarma kopyası saklar. Bir Turbo önbellek isabeti yine de
çıktı dizinindeki dosyaların yerini alabilir.

`8 MiB` veya daha büyük `node_modules` ağaçları için geliştirme ve kayıt defteri kurtarma
anlık görüntüleri **SDK kurtarma imaj biçimi 1**'i kullanır — iki özel dosya (sıralı bir
akış olarak `data` ve sayfa başına SHA-256 özetlerini, dosya özetlerini, kipleri, zaman
damgalarını, dizinleri ve sembolik bağlantıları kaydeden `index`). Biçim-1 anlık
görüntülerini geri yüklemek, imaj biçimi 1'i destekleyen bir CLI gerektirir (daha önceki
dizin anlık görüntüleri okunabilir kalır).
`omnitron sdk dev --prepared` canlı kurulumu ve kurtarma imajını eşzamanlı olarak
okur; `preflightRuntimeRegistrySdks` ise Git durumunu önceden kontrol eder, en fazla iki
SDK kökünü eşzamanlı olarak doğrular ve deterministik ayrıştırılmış arşiv kanıtını
(`archiveScope`) okuyucular arasında paylaşır.

Omnitron 0.4.13 sürümünden itibaren her SDK ilerleme satırı bir sonraki aşamayı
adlandırır ve toplam geçen süreyle birlikte tamamlanan aşamanın süresini verir.
Envanter, seçilen dosyaları ölçer. Saklama, bunları kopyalar ve kopyaları
kontrol eder. Doğrulama, özgün dosyaları yeniden kontrol eder ve kurtarma kanıtını
kaydeder. Bildirilen MiB sayısı bağımlılıkları ve üretilen çıktıları kapsar.

Dosya okumaları, girdi kontrolleri, alındı özetleme, arşiv doğrulama ve bağımsız
kopyalar sınırlı eşzamanlılıkla çalışır (paylaşılan şeritler boyunca paralel kardeş ağaç
kopyaları, önemsiz olmayan ağaçlar için iptal edilebilir worker-thread özetleme ve kurulu
framework arşivi doğrulaması sırasında paylaşılan dosya tanımlayıcı bütçesi). İlerleme
satırları, tamamlanan normal dosyaları, sembolik bağlantıları ve mantıksal MiB'yi
`retain` sırasında en fazla 2 saniyede bir ve `verify` sırasında bir kez bildirir (fiziksel
disk kullanımını değil, atılan önbellek adayları ve klonlanmış dosyalar dahil mantıksal
baytları kapsar). Kanıt içeriği, kipleri ve sembolik bağlantıları deterministik sırada
kaydeder. Kopyalama başarısız olursa, özel hazırlama dizini kaldırılmadan önce
tüm etkin yazıcılar tamamlanır. Kurtarma, sahipliği belirlenemeyen yabancı düzenlemeleri
veya kesintiye uğramış bir yazmayı reddeder. Kurtarmadan önce kaynak tüketicilerini
durdurun; bir zaman aşımı eski bir yazıcının durduğunun kanıtı değildir.

Kasıtlı olarak durdurulmuş bir çalışma ağacı yığını için önce son durdurmanın altyapıyı
koruduğunu doğrulayın. Bu durdurulmuş durum üzerinde yeni bir başlatma incelemesi alın,
ardından bunun özetini SDK izleyicisine verin:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

İzleyici SDK'yı derler ve bu durdurma için bir başlatma ister. İlk onaylanan uygulama
nesilleri SDK alındılarını oluşturur. Yanıt kaybolursa, tekrar denemeden önce bildirilen
durumu inceleyin. Kendi HMR'sini yöneten uygulamalar (`watch: false`) ayrı bildirilir.
Tek bir incelenmiş başlatma için `--no-watch` ekleyin.

`omnitron --json sdk status` etkin kaynağı ve doğrulanan içe aktarma sayısını bildirir.
Yürütme sahibiyle (`admission: "not-checked"`) iletişim kurmadan yerel kayıt defteri
meta verilerini, checkout revizyonunu/ağacını, kilit dosyasını/girdileri, çözümlenmiş
SDK sürümlerini ve `previous.identity` değerini (eski macOS alındılarını
`device-changed-without-uuid` olarak tanımlayarak — yeni macOS alındıları, yeniden
bağlamaların doğrulanabilir kalması için APFS birim UUID + inode bağlar ve
`verifyPreparedRegistryInputs` eski aygıt numarası alındılarından geçişi destekler)
karşılaştıran çevrimdışı bir tanılama için `--explain` ekleyin.
İncelenen yerel çalışma zamanı hazırlığı sırasında kaydedilen salt okunur `registrySdk`
temel çizgisi üzerinden doğrulanan kabul edilmiş `local-sync` çalışma zamanı güncellemeleri
zincirleri dahil olmak üzere, mevcut alındıların sahibin güncel nesilleriyle uyumluluğunu
kontrol etmek için `--stack dev` ekleyin (bu temel çizgi, bağlantılı bir `registeredPath`
sınırını fiziksel `root` konumuna çözümler ve kurulum alındılarını asla değiştirmez veya
SDK seçimine/kurtarmasına yetki vermez).
Diğer yığınlara dokunmadan, değişmemiş ve kabul edilmiş bir kayıt defteri SDK'sı üzerinde
tek bir temiz `preserve` başlatmasını (veya yalnızca bildirilen `staticCheckoutFiles`
dosyalarıyla sınırlı bir değişikliği) onaylamak için
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(veya `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`)
komutunu çalıştırın.
`sdk reattest` ve SDK geçişlerindeki tüketici deposu revizyonları, `--show-object-format=storage`
ile eşleşen **SHA-1 (40 hex)** veya **SHA-256 (64 hex)** biçiminde tam küçük harfli
Git nesne kimliklerini kabul eder — kısaltılmış özetler ve etiketler reddedilir, bir geçiş
veya statik incelemedeki her iki checkout aynı tüketici nesne biçimini kullanmalıdır ve
framework/çalışma zamanı revizyonları (`--omni-commit`, `--reader-commit`, `framework`)
40 karakterli SHA-1 olarak kalır.
`sdk registry --prepare/--check/--review` sırasında farklı bir pnpm sürümünü sabitleyen
eş yerel projeleri incelerken `OMNITRON_SDK_INSPECTION_PNPM` değişkenini mutlak bir pnpm
çalıştırılabilir dosya yoluna ayarlayın. **İlk** kapsamlı bir kayıt defteri geçişinde
(`--prepare` veya `--prepared --start-stopped` ile ve öncesinde SDK başlatma alındısı
olmadan `omnitron sdk registry --previous-registry-artifacts --stack <name>`), planlayıcı
en fazla 16 `dist/**/*.js` / `dist/**/*.d.ts` dosyasında (toplam `<= 8 MiB`) tam LF metin
değiştirmelerinin katı bellek içi doğrulamasının ardından geri alma için `patches/<name>.patch`
altında (`pnpm-workspace.yaml` tarafından başvurulan ve kilit dosyasında SHA-256 ile
sabitlenmiş `<= 1 MiB` normal Git blob'u) tam bir commit'lenmiş `@omnitron-dev/prism@<semver>`
yamasını saklayabilir; doğrulanan yama `plan.before.rollbackPatch` altında görünür (inceleme
özeti tarafından kapsanır), aday sürüm ise **hiç** `@omnitron-dev/*` yaması olmadan farklı
bir `@omnitron-dev/prism` sürümüne ve framework commit'ine geçmelidir. Bkz.
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/SDK-REATTEST.md).
Dev SDK'yı kullanan uygulamaları durdurduktan sonra, proje kilit dosyasındaki dağıtımla
eşleşen komutu seçin.

| Proje dağıtımı | Geliştirmeden dönüş | Doğrulama |
| --- | --- | --- |
| npm paketleri | `omnitron sdk registry` | Kurulu sürümler ve SHA-512, dondurulmuş kayıt defteri kilit dosyasıyla eşleşir. |
| Commit'lenmiş SDK arşivleri | `omnitron sdk vendored` | Arşiv Git blob'ları, kilit dosyası özetleri, kurulu paket dosyaları ve geçişli framework bağımlılıkları eşleşir. |

Sürüm derlemeleri için bu girdiyi zorunlu kılmak amacıyla kök paket manifest'inde `omnitron.release.frameworkInput` değerini `"registry"` veya `"vendored"` olarak ayarlayın. Vendored bir sürüm için `--omni-commit` ile tam framework revizyonunu ve yeniden üretim için kaynak deposunu sağlayın. Derleyici, projeyi kurmadan önce arşivleri kontrol eder. Bir dağıtım geçişi kesintiye uğradıysa `omnitron sdk recover` kullanın.

## Bir derleme çıktısını yeniden oluşturma {#rebuilding-an-artifact}

Hedeflenmiş bir derleme, arka plan servisiyle aynı yığın adlarını çözümler.
Temiz checkout'taki kayıtlı dizinden `omnitron.stacks.json` dosyasını okur, ardından
ad çakışmalarında öncelikle ekosistem dosyasındaki bildirimleri uygular. Çıktı seçimi,
veritabanı geçiş programları ve ağ geçidi statik dosyaları bu çözümlenmiş eşlemeyi
kullanır. Geçersiz bir yığın dosyası derlemeyi durdurur.

Ekosistem yapılandırmasını içeren dizini kaydedin. Derleyici seçilen commit'te tüm depoyu
klonlar ve bu yapılandırmayı kayıtlı yolundan okur. Oradan başlayarak depo köküne kadar
en yakın commit'lenmiş `pnpm-lock.yaml` dosyasını bulur. Bu kilit dosyasının dizini
bağımlılık kurulumunun, çalışma alanı derlemelerinin ve geçitlerin sahibi olur. İç içe
bir yapılandırma, monorepo kilit dosyasını paylaşabilir. Manifest, göreli yolunu
`project.directory` içinde kaydeder.

Her önyükleme uygulamasının çalışma zamanı bağımlılığı olarak `@omnitron-dev/titan`
bildirin. Paketleme sırasında derleyici, kurulu uygulama grafiği içinde genel giriş noktasını
çözümler. Yalnızca bir üst çalışma alanı tarafından sağlanan Titan bağımlılığı, bir arşiv
yazılmadan önce bu kontrolü başarısızlığa uğratır.

Temiz proje ve framework commit'lerinden, depoya işlenmiş kilit dosyaları ve bunların
sabitlenmiş paket yöneticisiyle derleyin. Temiz bir framework paketindeki derleme zaman
damgası commit zamanıdır; sürüm kaydı ise derlemenin gerçekte ne zaman çalıştığını
kaydeder. Git meta verileri olmayan bir kaynak dışa aktarımı, derleme damgası için tam
Unix saniyesi cinsinden `SOURCE_DATE_EPOCH` sağlayabilir. CI, bağımsız olarak derlenmiş
ve paketlenmiş iki arşivin SHA-256 değerlerini karşılaştırır ve dosya içeriğinin veya
çalıştırılabilir izninin değiştirilmesinin özeti değiştirdiğini doğrular.

Eşit arşiv özetleri teslim edilen baytları tanımlar. Tek başlarına çalışan bir süreci
tanımlamazlar veya macOS için derlenen yerel bağımlılıkların Linux'ta çalışacağını
kanıtlamazlar. Bir yığını kontrol ederken başlatma alındısını ve hedefin çalışma zamanını
kullanın.

### Derleme depolamasını seçme {#choose-build-storage}

Yerel derleyici, sürüm kataloğu, çıktı incelemesi ve budama aynı `OMNITRON_RELEASES_DIR`
değişkenini kullanır. Bu değişken olmadan sürümler `$OMNITRON_HOME/releases`
(varsayılan: `~/.omnitron/releases`) içinde yaşar. Kaynak checkout'larını, kurulu derleme
bağımlılıklarını, günlükleri ve derleme çıktılarını özel bir diske yerleştirmek için bu
değişkeni hem denetleyicinin hem de CLI'ın ortamında ayarlayın.

Önce bağlı bir derleme diskinde dizinleri oluşturun. Örneğin:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Sürüm dizini mutlak olmalı ve halihazırda var olmalıdır. Kullanılamayan bir disk işlemi
başarısız kılar; Omnitron yedek bir bağlama yolu oluşturmaz veya sistem diskine geri
dönmez. Geçici derleme çıktıları, işletim sistemi geçici kökü altında (macOS/Linux'ta
`TMPDIR`, Windows'ta `TEMP`/`TMP`) benzersiz bir özel dizin kullanır. Her alt işlem bu
özel dizini alır; normal tamamlanma, başarısızlık ve iptal bunu kaldırır. Derleme işleminin
ani sonlandırılması geride geçici veriler bırakabilir. Testler Unix soketleri oluşturduğunda
geçici kökü kısa tutun. `--keep-source` kaynak checkout'larını saklar, ancak geçici
dosyaları saklamaz.

Depolama seçimi konağa aittir. Derleme başına ortam geçersiz kılmaları bu yolları
değiştiremez. Dizini değiştirmek mevcut bir kataloğu taşımaz: çıktılarını ve kayıtlarını
koruyun ve herhangi bir yer değişikliğini etkin derlemeler ve dağıtımlarla koordine edin.
Çalışan bir denetleyici aynı ayarı normal, incelenmiş etkinleştirme yoluyla almalıdır.

### Ayrı bir çalışma kopyasını nitelendirme {#qualify-a-separate-working-copy}

Her checkout kopyasında bağımlılıkları, projenin sabitlediği Node hedefini ve pnpm sürümünü kullanarak kurun. `verifyDepsBeforeRun: error` ayarını koruyun. Başka bir checkout kopyasının tüm `node_modules` dizinine verilen bir sembolik bağ (symlink), o kopyanın çalışma alanı durumunu ve bağlantılarını da yeniden kullanır; yalnızca eşleşen kilit dosyaları (lockfile) onu bu checkout kopyasının kurulumu hâline getirmez. Bunun yerine paket yöneticisinin [içerik adreslemeli deposunu](https://pnpm.io/symlinked-node-modules-structure) paylaşın. Temiz bir checkout kopyasında projenin tanımlı kontrollerini normal şekilde çalıştırın:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Depo gerekli tüm paketleri zaten içeriyorsa kurulum için `--offline` kullanın. Eksik bir paket, başarısız olmuş bir ön koşuldur. Kilit dosyasını, arşiv bütünlüğü kontrollerini ve izin verilen derleme betiklerini olduğu gibi koruyun. Altta yatan bir test ikilisini doğrudan çalıştırmak bir hatayı teşhis etmeye yardımcı olabilir, ancak normal paket yöneticisi giriş noktasının başarılı olduğunu kanıtlamaz. Yerel (native) bağımlılıklar seçilen Node, işletim sistemi ve mimari ile eşleşmelidir.

Çalışma kopyası kontrolleri yalnızca o çalıştırma sırasında mevcut olan dosyaları kapsar. Bir sürüm için hedeflenen kaynak kodunu commit edin ve mevcut derleyiciyi (builder) kullanın. Derleyici temiz klonlar oluşturur, dondurulmuş kilit dosyasından kurulum yapar ve tanımlı kapıları (gates) ile yapıtları (artifacts) kaydeder. Depoya dahil edilmiş (vendored) framework arşivleri için tam kaynak revizyonunu ve bunu içeren yerel bir depoyu sağlayın; derleyici bunların baytlarını yeniden üretir ve doğrular. Yeniden üretim, Turbo önbellek okumaları devre dışı bırakılmış hâlde, tüm yardımcı üretim/bildirim adımları dahil olmak üzere framework'ün tanımlı `pnpm run build` komutunu çalıştırır. Bunun yerine kısmi bir görev listesi ikame etmez. Uygulama kurulumu veya kapılar çalıştırılmadan önce sonucun, commit edilmiş her arşivin SHA-512 özetiyle eşleşmesi gerekir. Yerel bir Git deposu desteklenen bir kaynaktır ve push gerektirmez.

Güncel SDK paketi derlemeleri, derleyiciyi çalışma alanı kilit dosyasından çözümler. Eski bir SDK sürümü için o revizyonun gerektirdiği derleme araçlarını yalıtılmış derleyicinin `PATH` değişkeninde bulundurun. Derleme betikleri `npx` çağırıyorsa, sabitlenmiş Node.js dağıtımıyla birlikte gelen npm CLI'ını dahil edin. Tam sürümü nitelendirmeden önce paketin tanımlı derlemesini aynı imajda, aynı `PATH` ve ağ politikasıyla çalıştırın. Tam derlemenin alındısı, ortaya çıkan yapıtları tanımlar.

Yalıtılmış bir denetleyici dizini, nitelendirme kayıtlarını ve çıktılarını çalışan bir denetleyicinin kayıt defterinin dışında tutar. Deneme için yeni bir dizin oluşturun, arka plan servisini (daemon) durdurulmuş hâlde bırakın ve her iki komut için de aynı dizini kullanın:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Bir monorepo içinde iç içe bulunabilen `omnitron.config.ts` dosyasını içeren dizini kaydedin. Kapıları çalışma alanının `package.json` dosyasındaki `omnitron.release.gates` aracılığıyla veya mevcut `scripts/gates.mjs` dosyasıyla (sabitlenmiş commit'te sıradan bir Git blob'u olmalıdır) tanımlayın; ikisini birden asla kullanmayın. İsteğe bağlı `omnitron.release.gateTimeoutMinutes`, tanımlı `omnitron.release.gates` adlarını tam dakika cinsinden zaman aşımlarına eşler (`1..1440`, varsayılan `120` dakika, her `GateOutcome.timeoutMs` alanına kaydedilir). Yaşam döngüsü kancalarının checkout sonrası kapı politikasını değiştirememesi için derleyici; kurulumdan sonra ve **her** kapı betiğinden önce `package.json` kapı adlarını, zaman aşımlarını, `omnitronEsbuildRecovery` Git girdilerini ve betik gövdelerini — ayrıca `scripts/gates.mjs` dosyasının varlığını/türünü — sabitlenmiş Git commit'ine göre doğrular. İkisi de yoksa manifest `not-run` kaydını tutar; bir yapıtın varlığı testlerin geçtiğinin kanıtı değildir. `OMNITRON_HOME` yalnızca denetleyici durumunu yalıtır; test veritabanlarını, uygulama portlarını veya harici servisleri yalıtmaz. Bunları projenin kontrolleri için ayrı olarak yapılandırın.

### Paket yöneticisi çözümleme semantiğini koruma {#keep-package-manager-resolution-semantics}

Denetlenmiş bir sürüm, dondurulmuş kilit dosyasından kurulan üretim bağımlılık grafiğini korur. Derleme yeniden kullanımı; etkin pnpm override kurallarını, bunların sıralamasını ve yerel override arşiv içeriklerini özetler (hash). Bu nedenle sürüm nitelikli dosyalar, takma adlar (aliases), üst pakete özgü seçiciler ve bağımlılık kaldırma işlemleri başka bir paket yöneticisinin kurallarına dönüştürülmeden aynı derleme kimliğine dahil edilir. Aynı yoldaki arşiv baytlarının değişmesi yeniden kullanımı geçersiz kılar; başka bir geçici yoldaki birebir aynı checkout kopyası ise geçersiz kılmaz. Yerel override arşivleri seçilen çalışma alanının içinde kalmalı ve doğrulanmış baytlarını korumalıdır.

npm ile kurulabilen bir kaynak paketi (source bundle) farklı bir çıktıdır. Desteklediği override biçimleri daha dardır. Özellikle, pnpm'deki `parent>child` doğrudan alt bağımlılığı hedeflerken, iç içe geçmiş bir npm override'ı daha derin alt bağımlılıkları da etkiler. Omnitron, etkisini genişletmek yerine desteklenmeyen bir dönüştürmeyi reddeder. Sürüm nitelikli yerel arşivler de denetlenmiş sürüm yolunu gerektirir:

```bash
omnitron release build <project>
```

Bu, doğrulanmış kurulu grafiği seçilen hedef için paketler. Kaynak, kilit dosyası, arşiv veya çalışma zamanı kabul kontrollerini gevşetmez. Doğal [pnpm override semantiği](https://pnpm.io/settings/dependency-resolution#overrides) ve [npm paket override semantiği](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) belgelerine bakın.

### Depo kimliğini kimlik bilgilerinden ayrı tutma {#keep-repository-identity-separate-from-credentials}

Depo adresleri; CLI, Console ve dışa aktarılan manifestlerde herkese açık derleme köken (provenance) bilgisi hâline gelir. Kimlik doğrulama için bir Git credential helper veya SSH agent kullanın. Sürüm derlemeleri; HTTP kullanıcı bilgisi, parola, sorgu parametreleri veya URL parçaları (fragment) içeren uzak depo URL'lerini, bu adresleri klonlamadan veya kaydetmeden önce reddeder. Sıradan SSH kullanıcı adları ve yerel depo yolları desteklenmeye devam eder.

Mevcut güvensiz veya hatalı biçimlendirilmiş bir manifest, güvenli bir reddetme nedeni ile **geçersiz manifest** (invalid manifest) olarak raporlanır; tamamlanmamış bir derleme olarak gösterilmez. Katalog, gömülü üretici manifestleri dahil olmak üzere ham üst verilerini gizler. Kabul denetimi, sabitlenmiş baytlarını değiştirmeden aynı kimlikleri kontrol eder. Doğrulanmış bir orijinal manifesti geri yükleyin veya kimlik bilgisi içermeyen bir uzak depo ile yeni bir sürüm oluşturun; seçilmiş bir manifesti düzenlemek özetini (digest) geçersiz kılar.

### Bağımsız proje işlemleri {#independent-project-operations}

Bir proje ekibi denetleyici derlemesini CLI'dan veya Console içindeki **Releases → Build** üzerinden gönderebilir. Her ikisi de aynı Netron servisine gönderim yapar. Döndürülen iş kimliği (job ID), işi tüm istemciler arasında tanımlar. İstemci kapatılsa bile iş denetleyici gözetiminde kalmaya devam eder.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Kurulu araçları, derleme yuvalarını ve yayımlama desteğini incelemek için `omnitron --json release preflight` komutunu çalıştırın. Console derleme penceresi de aynı yetenekleri okur ve tek bir münhasır derleyiciye sahip eski denetleyicilere uyum sağlar. Farklı projeler eşzamanlı olarak derlenebilir. Yinelenen bir gönderim mevcut iş kimliği ile reddedilir. İşi takip etmek veya iptal etmek için bu kimliği kullanın. Denetleyici varsayılan olarak en fazla iki derleme başlatır; tek CPU'lu bir derleyicide ise bir derleme başlatır. CPU, bellek, disk ve test servisi kapasitesiyle eşleşmesi için örnek yapılandırmasında `releaseBuildConcurrency` ayarını yapın. Diğer projeler gönderim sırasına göre bekler. Kuyruktaki bir işi iptal etmek, onu kurulumdan veya yürütmeden önce kaldırır. Çalışan her işin kendi kaynak dizini, günlükleri, süreç grupları ve iptal sinyali vardır.

Kuyruktaki ve çalışan işler projenin **Releases** görünümünde listelenir. Genel çalışma alanı ise tüm projelerdeki etkin işleri gösterir. Operatörler bir işi iptal edebilir. İzleyiciler ilerleyişini inceleyebilir. Ortam değişkeni geçersiz kılmaları (environment overrides) yönetici erişimi gerektirir. İş geçmişi ortam değişkeni adlarını saklar ancak değerlerini tutmaz. Denetleyici yeniden başlatıldıktan sonra nihai bir manifest sonucu kurtarır. Tamamlanmamış bir iş kesintiye uğramış olarak işaretlenir ve incelemeye açık kalır. Yeniden denemek için yeni bir gönderim başlatın.

#### Nitelendirilmiş bir sürümü dağıtma {#deploy-a-qualified-release}

Node yürütülebilir dosyası, ABI ve libc dahil olmak üzere yürütme hedefiyle eşleşen bir makinede derleme yapın. Ön plan `release build` giriş noktası, çalışan bir denetleyici olmadan yalıtılmış CI derleyicilerini destekler. Yapılandırılmış, paylaşılan S3 uyumlu bir sürüm deposu, nitelendirilmiş sürümleri derleyici ile denetleyici arasında taşır. Dizin (index), tüm baytlar ulaştıktan sonra yayımlanır. Güncel yazıcılar her yükü (payload) SHA-256 ile adresler ve koşullu S3 PUT kullanarak biçim 2 (format 2) dizini işler. Aynı kimlik altında farklı derlemelere sahip eşzamanlı yayımlayıcılar, kazanan yükün üzerine yazamaz. Aynı derlemenin eşzamanlı ölçümleri mevcut dizinle birleştirilir. Okuyucular sürümü kurmadan önce her yükü ve manifesti doğrular.

Biçim 2 yazma işlemlerini etkinleştirmeden önce paylaşılan bir depoya yayımlama yapan veya buradan çeken denetleyicileri yükseltin. Güncel okuyucular biçim 1'i de kabul eder. Değiştirilmemiş eski bir dizin biçim 1'de kalır. İçeriğini güncellemek veya bir onarım komutu çalıştırmak, doğrulanmış bir biçim 2 anlık görüntüsü yayımlar. Halihazırda kurulu uygulamalar kendi yerel seçimlerini kullanır. S3 uç noktası koşullu PUT işlemlerini ve güçlü ETag'leri desteklemelidir.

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

Denetleyici yapılandırılmış bir hedef bildirdiğinde **Releases → Build a release**, **Publish verified build to shared store** seçeneğini sunar. Her iki istemci de aynı işi gönderir. Yayımlama, tüm kapılar geçtikten ve istenen yapıtlar derlendikten sonra başlar. Nihai alındı, dizinin SHA-256 özetini içerir. Bir denetleyici yanıtı kaybederse işi inceleyin ve tamamlanan derlemeyi uzlaştırmak için `release push <id>` komutunu kullanın. Yalıtılmış bir derleyici yine de ön plan derlemesi çalıştırabilir ve denetlenmiş dizinini yapılandırılmış bir makineden `release push` ile yayımlayabilir.

**Releases → Deploy** ve yığının (stack) sürüm iletişim kutusu bir katalog seçimi veya tam bir sürüm kimliği kabul eder. İlk kontrol salt okunurdur. **Fetch and verify** (Getir ve doğrula), eksik bir sürümü denetleyici kataloğuna aktarır ve hedef kabul denetimini tekrarlar. Hazırlık aşaması ayrıca yerel bir yığın için kurulu arşivleri de hazırlar (stage). Farklı yığınlarda aynı eksik sürümü talep eden operatörler indirmeyi paylaşır. Tamamlanmamış yerel bir dizin inceleme amacıyla bozulmadan bırakılır. Açık bir `stack start --release` komutu, yapılandırılmış depodan kendisi indirme yapabilir. Otomatik devam ettirme işlemi ise kurulu seçimi kullanır.

Başlatma sırasında etkileşimli CLI ve Console; seçilen proje, yığın ve sürüm için değişen düğüm (node) ve uygulama gözlemlerini gösterir. Yürütme devam ederken iletişim kutusu yığını açabilir. Tamamlanmış bir aktarım veya kullanılamayan bir ilerleme akışı başlatmayı sonlandırmaz. Dağıtım sonrasında başlatma alındılarını ve uygulama hazırlık durumunu inceleyin. Geri alma (rollback), aynı kabul ve başlatma işlemleri aracılığıyla önceki doğrulanmış sürümü kullanır. Bir veritabanı taşıması (migration) kalıcı verileri değiştirdiğinde veritabanı uyumluluğunu kontrol edin ve yığına özgü bir kurtarma noktası saklayın.

Derleme yuvaları ve dağıtım kiralamaları (deployment leases) farklı kaynakları korur. Ayrık düğümlerde projeler birbirinden bağımsız olarak dağıtılır. Değişmez (immutable) dağıtımlar, paylaşılan bir düğümdeki tanımlanmış bir yazıcı için en fazla beş dakika bekler. Yığın bildiriminde `settings.deploymentLeaseWaitSeconds` değerini 0 ile 1800 arasında ayarlayın. Sıfır değeri çakışmayı hemen bildirir. `stack progress` ve Console dağıtım görünümü, meşgul düğümü ve onu tutan yığını gösterir. Bekleme sırasında edinilen diğer düğümler serbest bırakılır. Çakışmanın ardından ilk değişiklikten önce yeni bir kabul denetimi yapılır. Çözümlenmemiş bir uzak komut inceleme gerektirir. Değişmez bir dağıtım için kiralamaların alınabilmesi adına tüm hedef düğümler erişilebilir olmalıdır.

Kontrol düzlemi (control-plane) tasarımı, paylaşılan ana makineler için sahiplik sınırlarını ve hata senaryolarını açıklar. [Çoklu proje dağıtım denetimi ve tasarımı](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrasyon kökenini inceleyin {#inspect-migration-provenance}

Bir uygulama yapıtı, sahip olduğu Git paketini `artifacts[].packageSource`
alanında kaydeder. `migrations` haritası izlenen migrasyon dosyalarını tanımlar;
`migrationPrograms` ise dosya adlarında `migrations` geçmeyen kayıt
defterleri dahil olmak üzere açıkça bildirilen giriş modüllerini tanımlar.

Bildirilen her giriş; kaynak yolunu, Git blob'unu ve SHA-256 değerini, ayrıca
gerçek paketlenmiş kapanımdan alınan derlenmiş yolu ve SHA-256 değerini
kaydeder. Oluşturucu, dağıtımla aynı veritabanı sahipliğini ve yığın
geçersiz kılmalarını kullanır. `--for <stack>` ile o yığının bildirimlerini
kaydeder. Seçili bir yığın olmadan yapılandırılmış yığınları birleştirir ve
çakışan bağlamaları reddeder. Uygulama veya migrasyon kodunu çalıştırmadan
fiziksel dosyaları ve commit edilmiş kaynak baytlarını doğrular.

Program kökeni, bir veritabanında hangi migrasyonların çalıştığını kanıtlamaz;
içe aktarılan her kaynak dosyanın envanterini de çıkarmaz. Bir migrasyon
eklendiğinde kayıt defteri değişebilir; parmak izi, değişmez migrasyon
dosyası haritasından ayrıdır. Paylaşılan Kysera çalıştırıcısı, uygulanan
migrasyon gövdelerini veritabanı geçmişiyle karşılaştırmaktan sorumlu olmaya
devam eder. İçe aktarılan uygulamalar üreticinin kayıtlarını korur. Eski bir
yapıtta eksik kayıtlar **bilinmiyor** anlamına gelir ve boş bir migrasyon
dosyası haritası, migrasyon programlarının bulunmadığını kanıtlamaz.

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

`trustedManifestSha256` değerini, incelenen depodan bağımsız olarak gözden
geçirilmiş sürüm seçiminden edinin. Sonuç; tüketici yapıtını, orijinal
üreticisini ve hedefini, doğrulanmış kapanımı ve istenen her dosyanın boyutunu
ile SHA-256 değerini içerir. Varsayılan depo `releasesRoot` ile geçersiz
kılınabilir.

İnceleme; sürüm yüklemeyi, sınırlı çıkarmayı ve tam kapanım doğrulamasını
yeniden kullanır. İnceleme makinesinden farklı bir hedefi kabul eder ve asla
uygulama kodunu içe aktarmaz, bir sahip başlatmaz veya kurulum kaydetmez.
İstenen dosyalar fiziksel düzenli üyeler olmalıdır. Özet çıkarma akışlıdır;
`includeContents` dosya başına en fazla 4 MiB ve istek başına 16 MiB içeriğe
izin verir. Başlatma girişine ek olarak en fazla 64 dosya istenebilir. Özel
geçici kopyalar hem başarı hem de başarısızlık durumunda silinir. Mevcut tam
ağaç doğrulayıcısının kaynak sınırları geçerliliğini korur.

Bu işlem dağıtım iznini, geçilmiş sürüm kapılarını, uygulama davranışını veya
migrasyon güvenliğini değil, güvenilen manifestoya karşı bütünlüğü kanıtlar.
Kaydedilmiş bir derlenmiş başlatma, kapanım veya hedef içermeyen eski bir
arşiv reddedilir. Paylaşılan yükleyici seçili sürümdeki tüm arşivleri
doğruladığından, eksik veya bozuk bir kardeş yapıt da incelemeyi reddeder.

### Çalıştırma hedefini eşleştirin {#match-the-execution-target}

Doğrulanmış bir uygulama arşivi; derlenmiş kodunu, üretim bağımlılıklarını,
kurulu isteğe bağlı paketlerini ve çözümlenmiş eş bağımlılıklarını içerir.
Arşivi hedef işletim sistemi, mimari, Node ikili dosyası ve libc ile derleyin.
`omnitron release show <release>` ve **Sürümler → Derleme ortamı**
(`Releases → Built with`) hedefi görüntüler. Eski manifestolar *Hedef
kaydedilmedi* mesajını görüntüler. JSON çıktısı ayrıca Node yürütülebilir
dosyasının özetini içerir.

Uygulama, eksiksiz SDK'sına ve önyükleme bağdaştırıcısına sahiptir. Yerel ve
uzak kurulum aynı arşivlenmiş bağımlılık grafiğini korur: paket baytları, eş
bağımlılıklar, isteğe bağlı bağımlılıklar ve modül kimlikleri derleme
tarafından kabul edilenlerle aynı kalır. Bağımsız olarak güncellenen bir
sahip, süreç denetimini ve tam Node yürütülebilir dosyasını sağlar;
uygulamanın Titan veya Omnitron paketlerini değiştirmez. Uygulama SDK
commit'i ve sahip commit'i ayrı kimliklerdir ve farklı olabilirler.

Her iki yol da aynı sınırlı arşiv çıkarmayı ve kapanım doğrulamasını
kullanır. Yürütmeden önce arşiv özetini ve boyutunu, derlenmiş başlatma
girişini, özel paket grafiğini, tam yükü, hedefi ve izin verilen Node
seçeneklerini doğrularlar. Doğrulanmış teslimat, bağımlılıkları kurmadan veya
grafiği yeniden bağlamadan çevrimdışı çalışır. Bir uyuşmazlık, işlemi
nedeniyle birlikte reddeder; kurulu bir arşivi değiştirmek yerine gereken
hedef için yeniden derleyin veya bildirilen girdiyi onarın.

Uzak kabul ve doğrulanmış teslimat aynı kimlik doğrulamalı yerel sahip
yoklamasını kullanır. Kayıtlı denetleyiciyi, canlı süreci, mühürlenmiş
çalışma zamanını ve özel Netron yerleşik yürütme protokolü 1'i doğrular.
Yoklama, hedefi denetleyiciden ve SSH oturum açma kabuğundan bağımsız
olarak sahibin gerçek Node yürütülebilir dosyasıyla ölçer. Kabul aşaması;
platformu, mimariyi, Node sürümünü, yerel ABI'yi, yürütülebilir SHA-256
değerini ve libc'yi her yapıtın üreticisiyle karşılaştırır. Eşleşen bir
çerçeve commit'i bu kanıtın yerini tutamaz; farklı çerçeve commit'leri
geçerlidir.

Alıcı arka uç, çıkarıcıyı kendi tasdiklenmiş çalışma zamanından sağlar; sahip
ise yürütme bağlamasını sağlar. Teslimat, kayıt ve başlatma öncesinde sahip
kimliği, PID ve denetleyici dönemi kontrol edilir. Bilinmeyen bir protokol,
bağlı bir arka plan programı veya değişmiş bir yetki işlemi reddeder. Bu
kontroller mevcut rol ve alıcı yalıtımı gereksinimlerini korur; düğümler arası
bir işlem değildirler. Daha eski bir sahip, daha yeni başlatma alındısı
yeteneklerini talep etmeden uygulamasının kendi uyumlu SDK'sını
çalıştırabilir.

İsteğe bağlı `NODE_OPTIONS=--max-old-space-size=<MiB>` ayarı, arşivde
kaydedilen değerle eşleşmelidir. Ek modül yolları, yükleyiciler ve ön
yüklemeler tasdik edilemez. Sürüm önyükleme doğrulaması Git ağaçlarını sınırlı
yığınlar halinde inceler, dondurulmuş uygulama doğrulaması `treeSha256`
değerini tek geçişte hesaplar (ve klasik başlatmalar gereksiz ön inceleme
doğrulamasını atlar) ve başlatma sonrasında sahip uygulama giriş noktasını,
çalışma zamanını ve kurulu dosya ağacını doğrular. Başlatma alındısı, CLI ve
Console'un teslimat geçmişini bir sürecin gerçekte çalıştırdığı sürümden
ayırt etmesini sağlar.

### Kayıp bir yanıtın ardından uzak başlatmayı yorumlayın {#remote-start-evidence}

Kesintiye uğrayan bir bağlantı iki ayrı soruyu geride bırakır. Alıcı düğüm
uygulamayı başlattı mı? Denetleyici hangi sürümün çalıştığını doğrulayabilir
mi? Bir başlatmayı tekrarlamadan önce alıcının başlatma alındısını, çevrimiçi
uygulama sayısını ve uygulama sağlığını kontrol edin.

Denetleyici, bir SSH yanıtı kaybolduktan sonra alıcının kapsamlı tanısını
okuyabilir. Bekleyen bir sonucu, zaman aşımını, kopmuş bir arka plan
programı bağlantısını ve değişmiş bir yapılandırmayı ayırt eder. Kısmi bir
başlatma çevrimiçi uygulamaların sayısını içerebilir. Ham CLI çıktısı alıcı
düğümde kalır.

Sağlama işlemi, tamamlanmamış tek kontroller ilk Docker sağlık yoklamaları
olduğunda iki dakikaya kadar bekleyebilir. Uygulama kurulumundan önce aynı
kapsayıcı kimliklerini ve eksiksiz sağlama sonucunu kontrol eder.

### Yerel bir yığını sabitleyin {#pin-a-local-stack}

Yerel bir yığın, uygulama kodunu geliştirici çalışma kopyasından ayrı
tutabilir. Seçili sürümü, gelecekteki başlatmalar için kullanılacak arşivi ve
manifestoyu tanımlar. Kayıtlı projenin yapılandırması yine de çalışma
dizinlerini, ortamını, veri konumlarını ve altyapısını sağlar. Hiç sürüm
seçmemiş bir yığın, çalışma ağacından başlamaya devam eder.

Kabul aşaması, yapılandırmanın kaynak girdilerini sürüm commit'i ile
karşılaştırır. Göreli içe aktarmalar aynı depodaki herhangi bir yerde bulunan
kardeş yapılandırmalara veya paylaşılan dosyalara ulaşabilir; bu dosyalar ve
gönderilen yapılandırma dizinleri kontrole katılır. Kullanılan bir sembolik
bağlantı ve çözümlenmiş hedefinin her ikisi de katılır: yalnızca bağlantıyı
değiştirmek, aynı güncel baytlara sahip başka bir yapılandırmayı sessizce
seçemez. Dizin yollarındaki bağlantılar dahil olmak üzere kullanılan her
bağlantı izlenmelidir; çözümlenmiş hedefi aynı depo içinde kalmalı ve yok
sayılan bir kaynak girdi olmamalıdır. Aynı kurallar gönderilen yapılandırma
dosyaları tarafından kullanılan bağlantıları da kapsar. İzlenmeyen veya dışarı
taşan bağlantılar, yok sayılan hedefler, depo dışından içe aktarılan kodlar
ve kendi doğrulanmış bağlaması olmayan bir Git alt modülü içindeki kaynaklar
kabulü reddeder.

Bir girdi envanteri hatası hazırlığı durdurur; kontrol edilen dosyalar
kümesini sessizce küçültmez. Yapılandırma tarafından açıkça okunan makineye
özel sırlar gibi sıradan yok sayılan çalışma zamanı dosyaları, baytları
sürüm commit'ine karşı doğrulanmayan çalışma zamanı girdileri olarak kalır.
Bu istisna, yok sayılan içe aktarılmış kodu veya kullanılan bir sembolik
bağlantının yok sayılan hedefini kabul edilebilir kılmaz. Bir kaynak
alındısı, güvenilen yapılandırma kodunun okuyabileceği her harici dosyayı veya
hizmeti tasdik etmez.

1. Proje sürümünü yerel yürütme hedefi için derleyin. Her uygulamanın
   paketlenmiş bir girişe ve eksiksiz bir üretim bağımlılığı grafiğine
   ihtiyacı vardır. Önyükleme uygulamaları kendi uyumlu Titan ve Omnitron
   bağdaştırıcılarını çözümlemelidir. Varsayılan olarak paketlenmiş önyükleme
   `dist/bootstrap.js` dosyasıdır. Paketi içindeki farklı bir derlenmiş
   JavaScript dosyasını seçmek için uygulamanın `releaseEntry` ayarını
   yapılandırın.
2. `omnitron --json stack prepare-release <project> <stack> <release>`
   komutunu çalıştırın. Hazırlık aşaması arşivleri doğrular ve özel bir
   dizinde hazır bekletir. Yığın trafik sunarken çalışabilir. Başarılı bir
   hazırlık `prepared: true`, `ok: false`, `state: "requires-stop"` raporlayabilir.
   Dosyalar hazırdır, ancak etkin uygulamalar hâlâ önceki kodu
   kullanmaktadır. Bağımsız olarak sahip olunan bir yerel yığın için
   `declarations: "refresh-required"`, denetleyicinin korumayı gözden
   geçirebilmesi için bu özel adaydan bildirimlere ihtiyaç duyduğu anlamına
   gelir. Bir yönetici, mevcut dağıtım hizmet verirken `omnitron topology
   refresh <project> <stack> --release <release>` komutunu çalıştırır.
   Uygulama bazlı yakalama hatalarını inceleyin. Kabulü tekrar kontrol edin ve
   durdurmayı planlamadan önce gerçek kaynakları gözden geçirmek için `stack
   start <project> <stack> --release <release> --infrastructure preserve
   --dry-run` komutunu çalıştırın. Durdurma gerektiren bir yerleşim yine de
   bu durumu raporlar.
3. `omnitron --json stack status <project> <stack>` çıktısından mevcut
   seçimi kaydedin ve bir uygulama bakım penceresi üzerinde anlaşın.
   Veritabanlarını ve diğer yığın kapsayıcılarını çalışır durumda tutmak için
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`
   komutunu gözden geçirin, ardından aynı modu `--review <digest>` ile
   çalıştırın. Bu işlem uygulamaları durdurur, otomatik sürdürmeyi devre dışı
   bırakır ve altyapı sahipliği ile seçili sürümü korur. İlerlemeden önce her
   durdurma alındısını onaylayın. `--keep-infrastructure` seçeneğini yalnızca
   gözden geçirilen plan kapsayıcı kaldırmayı içerdiğinde atlayın. Kurtarma
   için önceki sürümü veya çalışma ağacını erişilebilir tutun.
4. `omnitron stack start <project> <stack> --release <release>` komutunu
   çalıştırın. Uygulama hazırlığını ve kaynağa özgü sağlık kontrollerini
   doğrulayın. Denetleyici kurtarması dahil olmak üzere sonraki düz bir
   başlatma aynı manifestoyu seçer. Proje yeniden yüklemeleri fiziksel sürüm
   girişini korur.

Denetleyici, seçilen kimliği ve manifesto SHA-256 değerini SQLite içinde
saklar. Sahip, tanımları değişirken uygulamaları yalıtılmış durumda tutar.
Sahip geçiş sırasında bir onayı kaybederse, işlemi tamamlamak için açık bir
başlatma vermeden önce yığını inceleyin. Değişmiş veya eksik sürüm içerikleri
başlatmayı engeller.

Denetleyici çökmesi kurtarmasını test etmeden önce, yeni nesil için
`execution.recovery.status` değerinin `ready` olduğunu kontrol edin. Bir
uygulamayı durdurmak veya başlatmak önceki sertifikayı geçersiz kılar. Bir
sonraki sertifikadan önceki bir çökme, yerleşik sahibi uygulamalarına hizmet
verirken ve denetleyiciyi mutabakat beklerken bırakır. Bkz. [Arka uç çökmesi
sonrası kurtarma](./backend-handoff.md#recovery-after-a-backend-crash).

Geri almak için etkilenen uygulamaların durduğunu doğrulayın ve önceki sürüm
kimliğiyle aynı başlatma komutunu çalıştırın. Orijinal kaynak çalışma ağacı
idiyse `omnitron stack start <project> <stack> --working-tree` komutunu
kullanın. Bu seçim sonraki yeniden başlatmaları etkiler. Kapalı kalma süresi
boyunca gelen veritabanı migrasyonları, harici yazmalar ve olaylar kendi
uyumluluk ve kurtarma planlarına ihtiyaç duyar. Bir kod geri alması bu
verileri geri yüklemez.

Yerel bir sabitleme, macOS veya Linux üzerinde bağlı bir bağımsız yürütme
sahibi ve derleme zamanında kaydedilmiş Node yürütülebilir dosyası özetini
gerektirir. Başka bir denetleyicinin sahip olduğu bir tahsis, sürümünü o
denetleyiciden alır. Değiştirilebilir bir çalışma ağacı statik dizini sunan
yerel bir ağ geçidi bu sürüm seçimini kullanamaz. Arşiv dışındaki bir betiğe
veya sembolik bağlantıya dayanan bir uygulama, sabitlenebilmesi için önce bu
bağımlılığı paketlemelidir.

### Yerel bir yığının uygulamalarını değiştirme {#changing-a-local-stacks-applications}

Yerel bir yığına uygulama eklendiğinde veya çıkarıldığında da aynı sürüm hazırlığı, gözden geçirilmiş durdurma ve açık başlatma adımlarını uygulayın. Sabitlenmemiş bir geliştirme yığını da kayıtlı yapılandırmasıyla aynı sahip (owner) sözleşmesini kullanır. Sahip bileşen `stoppedStackReconciliation@1` desteğini duyurmalıdır. CLI'daki `stack prepare-release` komutu ve Console'daki sürüm kabul ekranı (release admission), korunan hangi kayıtların kullanımdan kaldırılacağını gösterir. Daha eski bir sahip, seçili sürüm değişmeden önce gereken sahip yükseltmesini bildirir.

1. Önceki yapılandırmayı, sürümü ve veri kurtarma planını saklayın. İçe aktarılan uygulamalar için eksiksiz üretici (producer) arşivleri de dahil olmak üzere yeni yapılandırmayı ve sürümü hazırlayın. Paylaşılan bir worker'ın betik karması (script hash) tek başına içe aktardığı SDK'yı sabitlemez.
2. **Tüm eski yığının** durdurulmasını gözden geçirin ve tamamlayın. Eski yığının korunan envanteri, hedef yapılandırmadan halihazırda çıkarılmış olan uygulamaları da içerir. Veritabanlarının ve diğer konteynerlerin kalması gerektiğinde `--keep-infrastructure` bayrağını kullanın.
3. Yeni sürümü açıkça başlatın. Sahip bileşen durdurulan kesin nesilleri (generations) doğrular, geçersiz hale gelen kaynak izleyicilerini (source watches) sonlandırır, korunan tanımları günceller ve hedef grafın dışında kalan kayıtları kullanımdan kaldırır. Ardından normal bağımlılık sırasına göre başlatmayı onaylar. Günlükler (logs), artifaktlar ve altyapı korunur.
4. Her uygulamanın gözlemlenen sürümünü ve sağlığını doğrulayın. Bir denetleyici (controller) kesintisinden sonra gerçek sahip durumunu inceleyin ve seçili başlatmayı açıkça yeniden deneyin. Soğuk kurtarma (cold recovery) aynı SQLite seçimini okur. Önyükleme (boot) ve otomatik sürdürme (automatic resume) korunan uygulamaları kendi başına asla kaldırmaz.

Geri alma (rollback) için mevcut yığını durdurun, önceki yapılandırmayı geri yükleyin ve önceki sürümünü açıkça seçin. Daha önce kullanımdan kaldırılan kayıtlar, o özgün mühürlü artifaktlardan yeniden oluşturulur. Bayat bir plan, doğrulanmamış bir süreç çıkışı, tamamlanmamış bir işlem veya başarısız bir kalıcı yazma işlemi geçişi engeller; bu durum başarılı bir kaldırma olarak değerlendirilmez.

`stoppedStackReconciliation` özelliğini duyuran bir alıcı üzerinde geri alınabilir tek uygulamalı genişletmeler için `omnitron stack check-release` ve `omnitron stack start` komutları `--infrastructure preserve --add-application <name>` (başlatma bağımlılığı veya migrasyonu olmayan tek bir bağımsız uygulama için) ve temiz bir şekilde geri dönmek üzere `--return-expansion <digest>` (`--deployment-review` ile birlikte) seçeneklerini kabul eder.

Böylece ayrı bir geliştirme yığını HMR sağlarken, paylaşılan servisler yığını mühürlü üretici grafını koruyabilir. Mevcut karma bir yığını bölmek yine de o eski yığına ait tüm uygulamaların gözden geçirilmiş tek bir durdurma işlemini gerektirir. Bu yöntem kalıcı ve herkese açık uygulama bazlı durdurma veya kaynak seçimi sağlamaz ve etkilediği paylaşılan servisleri gözden geçirmeden tüm yığını kapsayan bir geçişi güvenli hale getirmez.

### Geliştirme modu ve seçili bir sürüm {#development-mode-and-a-selected-release}

Yerel bir yığın, kayıtlı çalışma ağacını (working tree) ya da seçili bir sürümü çalıştırabilir. Yerel bir ana bilgisayar, `cwd` olarak kullanılan bir proje çalışma kopyası (checkout) ve `watch: true` ayarı, çalışan kodun o çalışma kopyasından geldiği anlamına gelmez. Her uygulamanın gözlemlenen sürüm kimliğini ve giriş noktasını inceleyin. Paketlenmiş bir statik web sunucusu Vite çalıştırmaz veya HMR sağlamaz; çalışma kopyasını düzenlemek o sunucuyu güncelleyemez.

Mevcut kalıcı seçim **tüm yığın** için geçerlidir. `stack start --working-tree` komutu o yığının tüm uygulamaları için sonraki başlatmaları değiştirir ve o yığının gözden geçirilmiş bir şekilde durdurulmasını gerektirir. `project reread` seçili bir sürümü korur. Şu anda çalışma ağacı ile sürüm kodu arasında kalıcı, uygulama bazlı bir geçiş yoktur. Böyle bir geçişi taklit etmek için kurulu bir yükü (payload) değiştirmeyin veya bir sahip girişini özel olarak yeniden tanımlamayın: bu durum seçimi atlar ve kurtarma sırasında kaybolabilir.

Güvenilir bir uygulama bazlı geçiş; başlatma, yeniden okuma (reread) ve tanılama süreçlerinde aynı kalıcı kaynak seçiminin kullanılmasını ve yalnızca seçilen uygulamaları kapsayan bir sahip geçişini gerektirir. Diğer süreç kimliklerini korumalı, bir denetleyici kesintisinden etkilenmemeli ve geri alma için önceki kaynağı saklamalıdır. Bu sözleşme uygulanıp nitelendirilene kadar, paylaşılan bilimsel veya üretim servislerini içeren bir yığın bir önyüz (frontend) düzeltmesi olarak geliştirme moduna geçirilmemelidir.

### Başka bir projeden bir uygulama kullanma {#use-an-application-from-another-project}

Bir tüketici (consumer), bağımsız olarak derlenmiş bir üretici (producer) sürümünden tek bir uygulamayı sabitleyebilir. Üretici sürümü, denetleyici sürüm deposunda zaten mevcut olmalıdır. Kimliğini (ID) ve tam `manifestSha256` değerini `omnitron --json release show <release-id>` komutuyla edinin; Console aynı özeti **Releases → Built with → Manifest SHA-256** altında gösterir. Her iki değeri de tüketici yapılandırmasına kaydedin:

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

Tüketiciyi olağan `omnitron release build` komutuyla derleyin. Bu komut üretici kapılarını (gates), arşiv boyutunu ve özetini (digest), dondurulmuş girişi, paket kaynağını ve yürütme hedefini kontrol eder. Bu kayıtları içermeyen eski bir arşiv içe aktarılamaz. Bir tüketici takma adı (alias) kendi yığınındaki uygulama adını değiştirir; arşivi yeniden derlemez veya üreticinin SDK'sını değiştirmez. Tüketici, tam üretici manifest baytlarını ve arşivini taşır; dolayısıyla bağımsız üretici sürümü daha sonra depodan kaldırılsa bile kendi kendine yetmeye devam eder. İç içe içe aktarmalar (nested imports) her üretici referansını ve bağımsız kapı sonuçlarını korur.

**Releases → Artifacts** bölümünde bir uygulamanın kaynağını genişleterek üretici deposunu (repository) ve commit'ini, SDK commit'ini, hedefini ve manifest zincirini görebilirsiniz. CLI metin ve JSON çıktıları da aynı uygulama bazlı köken bilgisini gösterir. Tüketicinin üst düzey kaynak alanları yine kendi derlemesini tanımlar. Bunlar kaydedilmiş derleme girdileridir; güncel başlatma gözlemleri **Deployment state** içinde kalır.

İçe aktarılan uygulamalar şu anda doğrulanmış **yerel** sürüm kurulumunu kullanır. Tüketici sürümünü yukarıda açıklandığı gibi hazırlayın ve seçin. Üreticinin Node çalıştırılabilir dosyası, ABI'si ve platformu yerel yürütme sahibiyle eşleşmelidir; kendi adaptörü ve bağımlılıkları da arşivin içinde kalmalıdır. Varsayılan çalışma dizini kurulu pakettir. Açık bir `cwd` ayarı harici değiştirilebilir verileri işaret edebilir, ancak bir geliştirme çalışma kopyasından çalışma zamanı kodunu veya bağımlılıklarını yeniden devreye sokmamalıdır. Bir `releaseFrom` girişi ayrıca `bootstrap`, `script`, `releaseEntry`, `releaseRoot` alanlarını geçersiz kılamaz veya bir izleyici (watcher) etkinleştiremez.

Hazırlık aşaması, üretici önyüklemesini (bootstrap) çalıştırmadan kodu doğrular. Ön koşul ve topoloji ayrıntıları, normal uygulama yaşam döngüsü aracılığıyla bildirimi kullanılabilir olana kadar bilinmez; çözümlenmemiş bir içe aktarma açıkça raporlanır. Seçili bir sürüm değiştirilirken, migrasyon kontrolleri gerçek üretici paketini ve mevcut migrasyon dosyalarını karşılaştırır. Eksik önceki köken (provenance) bilgisi veya değişmiş uygulanmış migrasyonlar güncellemeyi engeller.

İçe aktarılan bir uygulamanın uzak dağıtımı (remote deployment), sağlama (provisioning) veya kayıt değişikliklerinden önce reddedilir. Bunun için üretici tarafından yakalanmış dağıtım bildirimleri ve uyumlu bir uzak sahip gerekir; yerel bir içe aktarma bu yetenekleri sağlamaz. Daha eski yerel sahipler doğrulanmış paketi çalıştırabilir ancak başlatma makbuzu (launch receipt) bildirmeyebilir. Seçili sürüm ve incelenen dosyalar yararlı kanıtlar olmaya devam eder, ancak hiçbiri onaylanmış güncel bir süreç kimliği olarak sunulmaz.

### Yerel bir Docker servisinde bir sürüm artifaktını bağlama {#mount-a-release-artifact-in-a-local-docker-service}

Bir ağ geçidi (gateway) gibi bir servisin bir uygulama artifaktı içinde gönderilen dosyalara ihtiyacı olduğunda `infrastructure.artifactVolumes` ayarını kullanın. Örneğin, bir ağ geçidi `web` adlı sabitlenmiş bir uygulamanın `dist/public` dizinini sunabilir:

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

`web` uygulamasını `apps` içinde bildirin. Ağ geçidi bu uygulamanın dosyalarını sunduğunda ve yığının bir web süreci başlatmaması gerektiğinde `enabled: false` ayarını yapın. Sürüm derleyicisi başvurulan artifaktı dahil eder, bağlama (mount) bildirimini denetler ve bildirilen tüm migrasyon programlarını kaydeder. İlk tüketici sürümünü derlemek için çalışan bir yığın veya mevcut bir tüketici kurulumu gerekmez.

Yığını başlatmadan önce tüketici sürümünü hazırlayın ve seçin. Omnitron kurulu yükü doğrular ve dizinini `target` konumuna salt okunur olarak bağlar. CLI ve Console'daki yığın tanılaması, hâlâ seçilmeyi bekleyen uygulamayı, servisi ve hedefi adlandırır. Topoloji, bildirilen servisi artifaktı kurulmadan önce gösterebilir.

### Çalışan uygulamanın kökenini okuma {#read-the-executing-applications-origin}

Paketlenmiş bir uygulama, kalıcı çıktısını başlatılması için kabul edilen baytlarla ilişkilendirmek amacıyla herkese açık `@omnitron-dev/omnitron/runtime` giriş noktasını kullanabilir. Normal Omnitron önyüklemesi, eager sağlayıcılar (eager providers) başlatılmadan önce Titan bağımlılık enjeksiyonu aracılığıyla `RUNTIME_CONTEXT` değerini sağlar. Bu durum Titan'ın kendisine Omnitron bağımlılığı eklemez.

`InstalledRuntimeContext` iki açık duruma sahiptir:

| Durum | Anlamı | Uygulama davranışı |
| --- | --- | --- |
| `verified` | Derlenmiş giriş, kurulu yük, SDK bağlaması (binding), Node çalıştırılabilir dosyası ve izin verilen seçenekler özel kurulum makbuzuyla eşleşir. | Üretici ve tüketici kimliğini yeni çıktıyla birlikte kaydedin. |
| `unavailable` | Geliştirme ortamında veya eski bir kurulumda uyumlu bir köken sözleşmesi yoktur. | Bilinmeyen köken bildirin veya bunu gerektiren bir işlemi reddedin. |

Hatalı biçimlendirilmiş üst veri, değişmiş bir yük veya uyumsuz bir çalışma zamanı `RuntimeOriginVerificationError` hatası fırlatır. Bu hatalar asla `unavailable` bağlamına dönüşmez. Doğrulanmış önyükleme alt süreçleri, derlenmiş modülleri aynı denetlenmiş kurulumdan yüklemelidir. Çalışma ağacı geliştirmesi olağan yükleme yolunu korur.

Doğrulanmış bağlam `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` ve `observedAt` alanlarını içerir. İçe aktarılan artifaktlar özgün üreticinin sürümünü, manifestini, arşivini, proje commit'ini ve SDK commit'ini korur. Tüketici ise seçili sürümü ve uygulama takma adını ayrı olarak kaydeder. Yerel hazırlık ve uzak makbuz üretimi aynı köken eşlemesini kullanır. Uyumlu bir sahip bir tüketici bağlamasını doğruladığında, CLI ve Console bu uygulamaları o seçili sürüm altında gruplar ve genişletilmiş kanıtlarda her özgün üreticiyi korur. Bu nedenle tek bir tüketici sürümü içindeki farklı üreticiler çakışan dağıtımlar sanılmaz. Eksik veya hatalı biçimlendirilmiş tüketici kanıtı asla onaylanmış bir seçime dönüşmez; eski başlatma makbuzları özgün anlamlarını korur.
Uzak içe aktarmalar yukarıda açıklanan dağıtım kısıtlamalarına tabi olmaya devam eder.

`ownerAttestation` açıkça `null` değerindedir: başlatma yükü doğrulaması, bir süreç sahibinin başlatma makbuzu veya çalışan belleğin sürekli doğrulanması değildir. Daha eski bir sahip uygulamayı çalıştırabilirken başlatma kimliği bildirilmemiş kalabilir. Uygulama SDK'sı desteklenmeyen sahip yetenekleri ekleyemez.

Bağımsız olarak derlenmiş bir betik için, çalışmaya başlamadan önce `verifyInstalledRuntime(new URL(import.meta.url))` çağrısını yapın. Bu çağrı gerçek betik girişini doğrular; ortam değişkenleri, bir kaynak çalışma kopyasının Git HEAD'i ve bir paket sürümü bunun yerine geçmez. Tarayıcı DTO'ları, dosya sistemi veya süreç API'lerini içe aktarmadan `@omnitron-dev/omnitron/runtime/identity` içinden `ArtifactIdentity`, `assertArtifactIdentity` ve `parseArtifactIdentity` öğelerini kullanabilir. Ayrıştırma (parsing) altı kimlik alanını doğrular; bir artifaktı kabul etmez veya çağrıyı yapanın doğru üst veri sağladığını kanıtlamaz.

Bir veri toplayıcı (data collector) için, harici bir akışı açmadan önce bu bağlamla bir veri alma oturumu (ingestion session) kesinleştirin (commit) ve bu oturum kimliğini aşağı akış (downstream) işleme boyunca koruyun. Geçmiş satırları veya başka bir üreticinin mesajlarını mevcut toplayıcının (aggregator) çalışma zamanıyla yeniden etiketlemeyin. Eksik geçmiş kanıtları açıkça belirtmeye devam edin.

### Projeye özgü bir sürüm paketleme {#package-a-project-specific-release}

Bir proje kendi imzalı manifestini veya yerel (native) artifaktlarını eklediğinde başsız (headless) `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın. Yeni bir hazırlık (staging) dizinini onaylı dosyalarla doldurun, ardından manifestinizi eklemeden önce karmaları (hashes) oluşturun.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sembolik bağlantıları (symlinks) reddeder. Arşiv yazıcısı ayrıca bağımlılık grafları için dahili göreceli bağlantıları destekler, girdileri sıralar, çalıştırılabilir bitleri (executable bits) korur ve dosya sistemi zaman damgalarını kaldırır. Münhasır oluşturma (exclusive creation), iki derleyici aynı anda tamamlandığında mevcut bir sürümü korur.

## Derleme ve inceleme {#build-and-inspect}

Projeyi kaydedin ve `pnpm-lock.yaml` dosyasını commit'leyin. Seçilen proje commit'i, denetleyicinin (controller) framework'ü nasıl edineceğini belirler.

- **Paket kayıt defteri.** Bir çalışma alanı (workspace) içe aktarıcısında `@omnitron-dev/omnitron` bağımlılığını bildirin. Denetleyici projenin kayıt defteri yapılandırmasını çözer, orijinal arşivleri lockfile'daki SHA-512 özetleriyle (digest) karşılaştırır, ortak kaynak commit'lerini doğrular ve kurulu paket dosyalarını kontrol eder. Eşlik eden bir Omnitron çalışma kopyası gerekmez. Arşivler eksiksiz bir `gitHead` içermelidir; bu kanıta sahip olmayan daha eski paketler framework commit'ini doğrulayamaz. Kayıt defteri kimlik bilgileri sürüm bildirimine (release manifest) değil, paket yöneticisi yapılandırmasına aittir.
- **Commit'lenmiş framework arşivleri.** Bir çalışma alanı yerel framework tarball'larını Git'te sabitleyebilir. `--omni-commit <sha>` ile kesin kaynak commit'ini belirtin. Sürüm oluşturucu (release builder) bu commit'i seçilen kaynaktan bağımsız olarak derler, paket içeriklerini arşivlerle karşılaştırır, lockfile SHA-512 özetlerini denetler ve kurulu paket dosyalarını doğrular. Herhangi bir barındırma sağlayıcısı veya dal (branch) adı zorunlu değildir. Tüketici proje tarafından yazılan bir bildirim tek başına paket kökenini doğrulayamaz.
- **Bağlantılı çalışma kopyası.** Framework geliştirme için çalışma alanı bağlantılarını tek bir Omnitron çalışma kopyasına yönlendirin. Denetleyici bağlantılı paketleri bu kopyanın temiz bir klonundan derler. Bağlantılı ve kayıt defterinden gelen framework paketlerini karıştırmak derlemeyi başarısız kılar.

### Derleme sonucunu okuma {#read-the-build-result}

Saklanan bir bildirim (manifest) paketlemenin tamamlandığı anlamına gelir; sürümün kontrollerden geçtiği anlamına gelmez. CLI ve Console, kaydedilmiş aynı kapı (gate) ve yapay nesne (artifact) sonuçlarını yorumlar. `release build` yalnızca kaydedilmiş her kontrol geçtiğinde ve hiçbir yapay nesne başarısız olmadığında **0**, başarısız bir kontrol veya yapay nesne olduğunda **1**, kontroller eksik veya tamamlanmamış olduğunda (`--skip-gates`, zaman aşımları ve sonlandırılan kontroller dahil) **2** çıkış kodunu döndürür. Başarısızlık, tamamlanmamış kontrollere göre önceliklidir. Sinyaller ve daha erken aşamadaki derleme istisnaları kendi olağan sıfır dışı çıkış kodlarını korur.

Console başarısız bir derlemeyi başarısız olarak işaretler, ilgili kapı veya yapay nesne nedenini gösterir ve tanılama amacıyla sürüm kimliğini (release ID), bildirimi, günlükleri ve tekil sonuçları saklar. Başarılı derleme kontrolleri dağıtım yetkisi vermez: sürüm seçilirken hedef, kaynak, çalışma zamanı, rol ve yaşam döngüsü kabulü (admission) yine de çalıştırılır.

### Bir SDK kaynağı seçme {#choose-an-sdk-source}

Depo konumu ve güven ayrı konulardır. Omnitron kaynak geçmişini incelemek için bir barındırma sağlayıcısının API'si yerine Git'i kullanır. GitHub, GitLab, özel sunucular, aynalar (mirror) ve yerel depolar aynı sözleşmeyi kullanır. Resmi paketin deposu, kendi meta verileri tarafından sağlanan bir varsayılandır; platform gereksinimi değildir.

Proje varsayılanlarını, çalışma alanının `package.json` dosyasındaki mevcut sürüm kapılarının (release gates) yanında tutun:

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

`repository` gerçek SDK kaynağını seçer. `ref` isteğe bağlıdır: tam bir `refs/heads/...` kesin commit'in o dala ait olmasını gerektirir; tam bir `refs/tags/...` ise o etiketle eşleşmesini gerektirir. Belirtilmemesi `main` anlamına gelmez. Yapılandırma seçilen proje commit'inden okunur. Seçim tek bir sırayı izler: derleme geçersiz kılması (build override), commit'lenmiş `omnitron.framework`, ardından kilitli framework paketinin depo meta verileri. Depo meta verisi olmayan eski paketler, oluşturucu (builder) paketinin bildirdiği depoyu kullanır. Bağlantılı geliştirme, açık bir kaynak seçilmedikçe kendi bağlantılı çalışma kopyasını kullanır. Geçersiz açık yapılandırma, sessizce başka bir kaynak seçmek yerine başarısız olur.

Kasıtlı bir derleme bazlı geçersiz kılma (per-build override) bu seçimin yerini alır:

Console veya RPC aracılığıyla başka bir SDK deposu seçmek ya da boş olmayan herhangi bir ortam geçersiz kılması (environment override) sağlamak, derleme başlamadan önce geçerli bir yönetici oturumu ve kalıcı bir denetim amacı (durable audit intent) gerektirir. Kaynak betikleri ve Git, paket yöneticileri veya yorumlayıcılar için ortam ayarları, denetleyicinin işletim sistemi kullanıcısı olarak kod çalıştırabilir. Denetim kaydı ortam değişkenlerinin adlarını kaydeder, değerlerini asla kaydetmez. Boş bir ortam nesnesi bir geçersiz kılma sayılmaz. Operatörler kayıtlı projeleri commit'lenmiş kaynak ayarlarını ve mevcut denetleyici ortamını kullanarak derlemeye devam edebilir. Yerel CLI, çağıran işletim sistemi kullanıcısının mevcut erişimiyle çalışır; ortam doğrulaması yine de uygulanır.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Entegrasyonlar ve tarayıcı formları aynı isteği `@omnitron-dev/omnitron/release-source` içindeki saf `parseFrameworkSource` işleviyle doğrulayabilir. Bu işlev `FrameworkSource` sözleşmesini döndürür ve bilinmeyen alanları, belirsiz ref'leri ve kimlik bilgilerini reddeder; kod çekmez veya derleme izni vermez.

Console derleme iletişim kutusu aynı seçenekleri **SDK source** altında sunar. Olağan derlemeler için ekstra alan gerekmez. CLI ve Console, derleme ilerlemesinde seçilen depoyu, ref'i ve kesin commit'i bildirir. Geçersiz kılmalar derleme isteğiyle birlikte kaydedilir ve ortaya çıkan bildirim çözümlenen depoyu, kesin commit'i ve gereken tüm ref'leri saklar. Console, geçerli yönetici erişimi olmadığında veya daha eski bir denetleyici destek bildirmediğinde geçersiz kılmaları devre dışı bırakır; bu denetleyiciler önceki kaynak seçimi davranışlarını korur.
Kimlik bilgileri Git'in SSH aracısında veya kimlik bilgisi yardımcısında (credential helper) kalmalıdır; parola veya HTTP belirteci içeren URL'ler istek günlüğe kaydedilmeden önce reddedilir.

Kayıt defteri indirmeleri pnpm'in kendi yapılandırmasını, kimlik doğrulamasını ve HTTP istemcisini kullanır. Seçilen temiz çalışma alanı `pnpm-workspace.yaml` ve `.npmrc` dosyalarını sağlar; kullanıcı yapılandırması ise yalnızca kullanıcıya özel `tokenHelper` komutları dahil kimlik bilgilerini sağlar. Kapsam (scope) kayıt defterleri, TLS ve proxy seçenekleri frozen install ile aynı öncelik sırasını izler. İndirme doğrulaması hiçbir zaman paket yaşam döngüsü veya `.pnpmfile` kancalarını (hook) çalıştırmaz. İçeriklerin paket kimliğini doğrulayabilmesi için orijinal sıkıştırılmış baytların commit'lenmiş SHA-512 ile eşleşmesi gerekir.

Denetleyiciyi `GIT_DIR` veya `GIT_OBJECT_DIRECTORY` gibi Git depo/nesne yönlendirmeleri olmadan olağan bir ortamda çalıştırın. Kaynak doğrulaması, hangi deponun incelendiğini değiştirebilecekleri için bu geçersiz kılmaları reddeder. Sürüm yürütücüsü (release executor) çevresel ortam anahtarlarını devralır. Bir anahtarın kaldırılmasını gerektiren dahili kayıt defteri isteği bir worker başlatılmadan önce reddedilir; kısmi bir ortam yalıtılmış bir süreç ortamı olarak değerlendirilmez. Git kimlik bilgisi yardımcıları ve SSH yapılandırması kullanılabilir durumda kalır.

### Yerel kaynaklardan derleme {#build-from-local-sources}

Kayıtlı projenin yerel Git çalışma kopyası seçilen commit'ini sağlar; bu yerel girdileri klonlamak için erişilebilir bir proje barındırma hizmeti gerekmez. Commit'i yalnızca derleme makinesinde mevcut olduğunda yerel bir SDK deposunu açıkça kullanın:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Oluşturucu yine de temiz klonlar oluşturur, frozen install ve bildirilen kapıları gerçekleştirir ve arşiv içeriklerini doğrular. Hazırlanmış bağımlılıklar veya erişilebilir bir kayıt defteri gereklidir; yerel Git seçmek eksik paketleri erişilebilir hale getirmez. Tamamen çevrimdışı bir derleme için önce bu bağımlılıkları ve kapı fikstürlerini (fixture) hazırlayın.

Kaynak yayını (source publication) ayrı, derleme zamanı bir gözlemdir. Yerel bir depo, uzaktan yayınlanmamış olsa bile geçerli bir derleme girdisi olabilir. Bir ağ hatası veya erişilemeyen geçmiş, bir commit'in yayınlanmadığına dair kanıt değil, **doğrulanmamış (unverified)** bir durumdur. Önbelleğe alınmış uzak izleme dalları (remote-tracking branches) tek başına yayını doğrulamaz. Dağıtım için onaylanmış uzak yayının gerekip gerekmediğine yığının (stack) `release.requireOnRemote` politikası karar verir. Belirtilmediğinde veya `false` olduğunda yayın ön koşul değildir; bir sürümün yine de diğer tüm gereksinimleri karşılaması gerekir. Açık bir `true` değeri, içe aktarılan üreticiler (imported producers) dahil olmak üzere zorunlu tutulur. Kaynak geçersiz kılmaları kapıları, sağlama toplamı (checksum) kontrollerini veya bu politikayı atlamaz. Bu durumlar hiçbir zaman bir uygulamanın nerede çalıştığını göstermez. Çevrimdışı kullanım ayrıca seçilen kaynakların, bağımlılıkların ve bildirilen kapıların o ortamda mevcut olmasını gerektirir.

Console'da **Releases → Built with** ve CLI komutu `omnitron release show`, framework kaynağını ve paket sayısını tanımlar. Kaydedilen npm sürümlerini ve bütünlük özetlerini (integrity digest) incelemek için CLI'da `--json` kullanın. Uzak bir yığında, bir kayıt defteri sürümü doğrulanmış bir yürütme sahibi (execution owner) ve uyumlu Node hedefi gerektirir. Uygulama SDK'sı, üretici tarafından tanımlanan tam paketlenmiş grafik olarak kalır; yürütme sahibinin SDK commit'ini paylaşmak zorunda değildir. Tek başına bir arka uç (backend) yükseltmesi, uygulamaların yönetiminde daha eski bir yürütme sahibini bırakabilir.

Sürüm kabulü (release admission), yerel kanıtları kurulumla aynı kayıtlı SSH kimlik bilgileri, ana bilgisayar doğrulaması ve özel Netron uç noktası üzerinden elde eder. Uyumluluğu genel daemon sürümünden çıkarsamaz veya bir uygulamanın denetleyicinin SDK'sını kullanmasını şart koşmaz. Mevcut uzak yönetilen yürütme sahibi (managed-owner) yoklaması Linux systemd kurulumlarını destekler; yerel kurulum ise yerleşik yürütme sahibini ve yerel ana bilgisayardaki yerel çalıştırılabilir dosyayı (native executable) doğrular. Değişen bir yürütme sahibi veya denetleyici izni (controller grant) kanıtı geçersiz kılar. Erişilemeyen bir yürütme sahibi, eksik hedef veya bağlı (coupled) daemon, herhangi bir geçiş veya uygulama yeniden başlatması öncesinde reddedilmeye yol açar. Belirtilen koşulu onarın ve sürüm kontrolünü tekrarlayın; bir derleme damgasını (build stamp) değiştirmek uyumluluk sağlamaz.

Bir derlemeyi yeniden üretmek için `--project-commit` bayrağını sabitleyin. Bağlantılı kaynaklar için `--omni-commit` bir revizyon seçer. Kayıt defteri paketleri içinse arşivleri tarafından zaten sabitlenmiş olan kesin commit'i kontrol eder.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>`, o yığının ağ geçidi (gateway) ortamı için statik paketi dahil eder. Dağıtım, bir derlemeyi doğrudan bağlayan (mount) daha eski ağ geçitleri de dahil olmak üzere çalışan ve durdurulmuş ağ geçitleri tarafından bağlanan derleme dizinlerini saklar. Eksik bir `current-<project>-<stack>` bağlantısı başka bir derlemeyi tanımlamaz: orijinal bağlama (mount), saklama temizliğinden korunmaya devam eder. Daha yeni bir sürüm yayınlandığında mevcut tarayıcı sekmeleri içerik özetli (content-hashed) varlıklarına erişimi sürdürür.

`--keep-source`, başarıdan sonra derleme klonlarını saklar. `--skip-gates`, kapıları çalıştırılmadı olarak kaydeder; bu kapıları gerektiren bir yığın için uygun doğrulanmış bir sürüm üretmez.

Çalışma alanının mevcut kontrollerini sürüm kapıları (release gates) olarak çalıştırmak için, betik adlarını çalışma alanının `package.json` dosyasında bildirin. Örneğin, her iki betik de mevcut olduğunda `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` ayarını yapın. Her biri, kapı başına belirlenen bir süre sınırıyla (`1..1440` tam dakika; listede olmayan kapılar varsayılan olarak `120` dakikadır ve her `GateOutcome` `timeoutMs` değerini kaydeder) `pnpm run` üzerinden sırayla çalışır. Bilinmeyen kapı adları veya aralık dışı zaman aşımları hem önizlemeyi hem de derlemeyi başarısız kılar ve oluşturucu her kapıdan önce Git ile sabitlenmiş kapı politikasını ve betik gövdelerini yeniden doğrular. Başarısız olan veya kesintiye uğrayan bir betik, sonraki her kapıyı `not-run` olarak işaretli bırakır. Çalışma alanı başına tek bir kapı tanımı kullanın. Hem bu listeyi (veya `gateTimeoutMinutes` ayarını) hem de `scripts/gates.mjs` dosyasını sağlayan bir proje doğrulamada başarısız olur.

Dağıtımdan önce kapı sonuçlarını ve yapay nesne listesini okuyun. Bildirim neyin derlendiğini açıklar; daemon'ın denetim izi (audit trail) ise bir yığının hangi sürümü aldığını açıklar.

## Neyin derlendiğini ve neyin çalıştığını anlama {#understand-what-is-built-and-what-is-running}

Bir proje birden fazla yığına (stack) sahiptir. Bir sürüm (release), çeşitli yığınlara dağıtılabilen depolanmış bir derlemedir; onu derlemek veya indirmek hiçbir uygulamayı başlatmaz. Şu gözlemleri birbirinden ayrı tutun:

| Kanıt | Neyi doğruladığı |
| --- | --- |
| Sürüm manifesti | Kaynak commit'ler, derleme kapıları (build gate) ve paketlenmiş artifaktlar |
| Güncel yığın envanteri | Gözlemlenen süreç durumu, uygulama sayıları ve düğüm erişilebilirliği |
| Son kaydedilen dağıtım | İlgili yığın için en son `stack.start` denetim kaydı |
| Doğrulama kanıtı (Attestation) | Probların hangi yığında, ne zaman ve ne ölçtüğü |
| Git yayınlama anlık görüntüsü | Derleme zamanında kaydedilen kaynak yayınlama sonucu; yeni derlemeler bildirilen origin kaynağını sorgular |

Console içinde projeyi seçin ve **Releases** bölümünü açın. **Deployment state**, projenin yığınlarını, yerleşimini, çalışan/yapılandırılmış uygulama sayılarını ve son kaydedilen dağıtımı listeler. Aynı görünüm sürüm ve yığın ayrıntılarında da yer alır. Yığın ve sürüm bağlantıları bu görünümleri birbirine bağlar. Artifakt listesi, seçili proje filtresi kapsamında denetleyici (controller) üzerindeki depolamayı sayar; etkin dağıtımların bir sayısı değildir. **High host load**, kontroller tamamlandığında bir derleme ana makinesinin beş dakikalık yük ortalamasının CPU çekirdek sayısının üzerine çıktığını kaydeder; kapı sonuçları ayrı kalır.

Örneğin, `dev: stopped, Apps 0/6` ve `test: running, Apps 6/6` yalnızca uzak yığının çalıştığı iki yapılandırılmış yığını tanımlar. `test` yanında görünen geçmişe dönük bir sürüm, sonraki güncellemelerden sonra bu süreçlerin hâlâ o derlemeyi kullandığını kanıtlamaz. Güncel sahipler (owner) doğrulanmış başlatma makbuzları (launch receipt) raporlar: sürüm kimliği, özgün manifest SHA-256 değeri, artifakt SHA-256 değeri, başlatma kimliği ve doğrulama zamanı her süreç gözlemiyle birlikte taşınır. Console, yalnızca gözlemlenen tüm çalışan uygulamalar eksiksiz ve tutarlı başlatma kanıtlarına sahip olduğunda **Launch release verified** gösterir. Eksik eşler (peer), eski sahipler, çakışan manifestler ve karışık sürümler açıkça belirtilir. Bir makbuz, başlatma sırasında kabul edilen artifaktı tanımlar; belleğe zaten yüklenmiş kodu sürekli olarak denetlemez. Başlatma kimliğini asla son denetim kaydından, bir dizin adından veya derleme önbelleği işaretçisinden çıkarmayın. Erişilemeyen bir düğüm veya başarısız envanter isteği, durdurulmuş veya boş değil, bilinmeyen olarak kalır. Başlatma makbuzları düğüme, süreç sahibine ve yerel dosya sistemine güvenir; ele geçirilmiş bir ana makineye veya aynı işletim sistemi kullanıcısı yetkilerine sahip başka bir sürece karşı imzalanmış uzak doğrulama kanıtları değildir.

Sahip ayrıca, makbuzdaki `launchId` değerinden bağımsız olarak uygulamanın güncel `generation` değerini de raporlar. Paylaşılan okuyucu, sahip bir `generation` sağladığında bunların eşleşmesini zorunlu kılar. Bu durum, tek bir ana PID'si olmayan iş parçacığı işçilerini (thread worker), süreç havuzlarını ve yalnızca işçi çalıştıran uygulamaları da kapsar; `pid: null` böyle bir uygulamanın durduğu anlamına gelmez. Bir alt sürecin yenilenmesi mevcut makbuzu geçersiz kılar. Kurulu uygulamalar için otomatik yenileme, yeni süreci başlatmadan önce özgün çalıştırılabilir dosya ve yükleyici ortamı doğrulamasını tekrarlar. Üyelik oturduğunda sahip kurulu sürümü yeniden kontrol eder ve yalnızca o kontrol boyunca gözlemlenen kesin, canlı gözetmen (supervisor) alt süreçlerini ve havuz işçilerini onaylar. Değişmiş bir dosya, başarısız kabul, eksik bir işçi veya eşzamanlı durdurma, nedeni açıkça **unreported** (bildirilmemiş) olarak tutar. Bu sayede normal işçi döngüsü (worker recycling), uygulamanın tamamını yeniden başlatmadan doğrulanmış bir makbuzu yeniden kazanabilir. Kısmen tamamlanmış bir yeniden boyutlandırma gerçek üyeleri onaylayabilir; hazır olma durumu ve istenen işçi sayısı ayrı gözlemler olarak kalır.

Eski veya bozuk biçimli bir `generation` değeri pozitif bir PID ile kurtarılamaz. `generation` bilgisi olmayan eski sahipler PID tabanlı okumalarını korur; ana PID'si olmayan uygulamalar güncel bir sahip başlatmalarını gözlemleyebilene kadar **unreported** kalır. Tek başına bir arka uç güncellemesi bu eksik kanıtı üretemez. Dağıtık yığınlarda her fiziksel kopya (replica) kendi `generation` değerini ve makbuzunu taşır; toplu bir satır, erişilemeyen bir kopyanın yerini asla tutmaz.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Bu salt okunur komut Console ile aynı modeli kullanır. Çıkış kodu `0`, mevcut gözlemlerin raporu çözümlediği; `2`, bildirilmemiş bir güncel sürüm veya erişilemeyen geçmiş/envanter dahil olmak üzere eksik kanıt bulunduğu; `1` ise komut başarısızlığı anlamına gelir. JSON çıktısı `inventory`, `history` ve yığın bazlı `runningRelease` alanlarını ayırır. Daha eski `list` ve `show` JSON çıktıları uyumluluk için `deployedOn` alanını korur ve anlamını `deploymentEvidence: "audit-history"` ile belirtir.

Başlatma kanıtı eksik olduğunda veya bir kurulumun değişmiş olabileceği durumlarda yığının Deployment state satırındaki **Inspect installed files** seçeneğini ya da CLI'da `--inspect-installed` bayrağını kullanın. Bu, görüntüleyicilerin kullanımına açık, açıkça tetiklenen salt okunur bir işlemdir; durum yoklaması sırasında asla çalışmaz ve uygulamaları hiçbir zaman yeniden başlatmaz. Düğüm, okumasını süreç, başlangıç zamanı ve giriş noktasına ilişkin güncel sahip gözlemlerine bağlar; ardından saklanan arşivlerin ve mevcut önyükleyicinin (bootstrap) özetini (hash) çıkarır. Denetleyici, arşiv SHA-256 değerini **ve bayt sayısını** eşleşen her proje manifestiyle karşılaştırır.

Sonuç, saklanan bir temel sürümü kurulu değişikliklerden ayırır. Değiştirilmiş bir önyükleyici veya farklı bildirilen bir çerçeve derlemesi **modified** (değiştirilmiş) olarak işaretlenir. Yeniden kullanılan artifaktlar birden fazla sürümle eşleşebilir: tüm adaylar belirsiz (ambiguous) olarak görünür kalır. Eşleşen bir önyükleyici yalnızca kısmi bir kurulum kontrolüdür; diğer dosyalar ve yüklenmiş bellek doğrulanmış olmaz. Disk gözlemleri asla başlatma makbuzu oluşturmaz. Eksik arşivler, desteklenmeyen düğüm arka uçları, erişilemeyen derleme damgaları, katalog hataları ve denetim sırasındaki değişiklikler hatalı bir eşleşmeye dönüşmek yerine açıkça raporlanır. JSON çıktısı `runningRelease` alanını değiştirmeden ayrı bir `installed` koleksiyonu ekler; değişiklikler, belirsizlik veya eksik denetim de çıkış kodu `2` döndürür.

Denetim sınırlandırılmıştır: düğüm başına bir tarama, en fazla 32 uygulama tanıtıcısı (handle), kurulum başına sekiz arşiv, arşiv başına 512 MiB ve düğüm başına 2 GiB arşiv girdisi. Arşiv alt süreçlerinin on saniyelik zaman sınırı ve sınırlı çıktısı vardır; düğümün disk çalışması için 45 saniyelik bir zaman sınırı bulunur. Bir yığın dört eşzamanlı istekle en fazla 16 düğümü denetler ve zaman bütçesi nedeniyle hariç tutulan düğümleri raporlar. Daha büyük kurulumlar veya eksik kaynaklar ayrı bir bütünlük incelemesi gerektirir. Görüntüleyiciden hiçbir dosya yolu, ortam değişkeni veya arşiv içeriği kabul edilmez.

Tarafsız **History: test** etiketi kaydedilmiş bir dağıtımı ifade eder. **Git: publication recorded** manifestin olumlu bir kaynak yayınlama sonucu kaydettiği anlamına gelir. **Git: unpublished source** açıkça yerel bir kaynak da dahil olmak üzere olumsuz bir sonuç kaydettiği anlamına gelir. **Git: unverified** ise derleyicinin yayınlamayı doğrulayamadığı anlamına gelir. Bu etiketler kaynak kanıtını tanımlar; localhost üzerinde çalışmayı, artifakt deposu yükleme durumunu veya bir Git sunucusunun güncel erişilebilirliğini ifade etmez.

Yeni derlemeler, bildirilen origin kaynağının güncel dallarını ve etiketlerini sorgular. Tek başına önbelleğe alınmış uzak referanslar (remote ref) yayınlamayı kanıtlayamaz. Daha eski manifestler kendi derleyicilerinin yaptığı daha zayıf uzak izleme gözlemini korur; Console yükseltmesi bu makbuzları güçlendirmez veya yeniden yazmaz. Yeni gözlemi elde etmek için yeniden derleme yapın. Mevcut `requireOnRemote` yığın politikası kaydedilen sonucu değerlendirmeye devam eder; böylece bir yükseltme, sabitlenmiş sürümleri veya geri almayı sessizce geçersiz kılmaz.

İçe aktarılan yapılandırmalar çalışma zamanı ad alanlarını (namespace) korur. Dağıtım durumu bu ad alanını kanonik proje/yığın ile birleştirir ve en yeni kaydı seçer. Çakışan kayıtlar veya geçersiz zaman damgaları açık belirsizlik olarak kalır; fazladan bir proje kaydı gerekmez.

Tarayıcı uyumlu `@omnitron-dev/omnitron/release-reading` giriş noktası diğer istemciler için `readReleaseDeploymentState`, `stackDeploymentHistory` ve `readSourcePublication` işlevlerini dışa aktarır. Hiçbir şeyi sağlamadan, başlatmadan, durdurmadan veya dağıtmadan mevcut yığın ve denetim API'lerini bir araya getirir.

## Bağımlılık kimliği {#dependency-identity}

Yerel SDK geliştirme için yönetilen pnpm kancasını (hook) kurmak veya yükseltmek üzere `omnitron sdk init` komutunu çalıştırın. Göreli `file:` ve `link:` geçersiz kılmaları (override), geçişli bağımlılıklar dahil olmak üzere geliştirme profilindeki tüketici çalışma alanından çözümlenir. Yayınlanmış paketler için `omnitron sdk registry`, depoya işlenmiş arşivler için `omnitron sdk vendored` kullanın.

Yerel paket (bundle), çalışma alanı paketlerini ve yerel `file:` arşiv geçersiz kılmalarını taşır. pnpm'den etkin geçersiz kılmaları ister, her arşivin paket adını doğrular ve sürümü ile SHA-256 değerini `BUNDLE.json` dosyasına kaydeder. Hedef ortam aynı baytları kurar. Eksik bir arşiv veya kaynak çalışma alanının dışındaki bir arşiv, sessizce yayınlanmış paketi seçmek yerine derlemenin başarısız olmasına yol açar. Paketleme tamamlanmadan önce kopya tekrar doğrulanır; paketleme sırasında bir arşivin değiştirilmesi derlemeyi başarısız kılar. Arşiv içerikleri, çözümleme yapılandırması ve kilit dosyaları (lockfile) da aynı sürüm değişimleri dahil olmak üzere uygulama derleme önbelleğine dahil edilir.

Doğrudan bağımlılıklar ve isteğe bağlı bağımlılıklar, geçişli tüketicilerle aynı geçersiz kılmayı kullanır. Kayıt defteri (registry) sürüm geçersiz kılmaları da korunur. Platforma özgü ikili dosyalar hedefte kurulur; bir macOS `node_modules` ağacı asla Linux'a kopyalanmaz. Bir bağımlılığı npm'e yayınladıktan sonra sürümünü ve kilit dosyasını güncelleyin, yerel arşiv geçersiz kılmasını kaldırın ve dağıtımdan önce temiz bir kurulum doğrulaması yapın.

### Kayıt defterinden bir bağımlılığı doğrulama {#promoting-a-dependency-from-npm}

Koordineli bir Xec veya Kysera sürümü için her kesin sürümü yayıncının kaydettiği SHA-512 değeriyle karşılaştırın. Kabul edilmiş bir yükleme, bir dağıtım etiketi (distribution tag) ve indirilebilir bir tarball farklı zamanlarda görünür hale gelebilir. Kurulumla aynı dizini (index) kullanmak için temiz bir önbellekten paket adı ve kesin sürümle indirme yapın. npm yüklemeyi kabul ettikten sonra bu okuma `ETARGET` döndürürse, özgün makbuzu saklayın ve kayıt defteri dizini güncellendikçe okumayı yeniden deneyin.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

İndirilen baytların SHA-512 değerini hem kayıt defteri bütünlüğüyle hem de hazırlık makbuzuyla karşılaştırın (Omnitron 0.4.47, Xec `0.13.11` ve Kysera `0.10.8` sürümlerini sabitler). Tüm grup eşleştiğinde manifestleri ve kilit dosyasını birlikte güncelleyin. Minimum sürüm yaşı (minimum-release-age) istisnasını yalnızca kesin ve doğrulanmış bir paket sürümüyle sınırlı tutun. Aynı Node yürütülebilir dosyası, pnpm sürümü ve hedefiyle iki ayrı temiz çalışma kopyasından (checkout) iki derleme çalıştırın. Çalışma zamanını, uygulama arşivlerini ve statik varlıkları karşılaştırın, ardından ortaya çıkan arşivlerin hedef çalışma zamanına kabulünü test edin. Canlı sürüm kayıtları özgün özetlerine (digest) başvurmaya devam eder.

### Uzak aktarımı izleme {#following-a-remote-transfer}

Proje çalışma alanında **Deployments** bölümünü açın veya `omnitron --json stack progress <project> [stack]` komutunu çalıştırın. Her uzak yığın başlatma işlemi, düğümleri genelindeki sağlama ve teslimat için tek bir işlem kimliği atar. Bu kimliği, zaman damgasını veya seçilen sürümü kopyalamak için **Transfer details** bölümünü genişletin. Aynı ana makineyi ve uygulama adını paylaşan iki yığın ayrı gözlemlere sahiptir. Her yığın, düğüm ve uygulama için en son rapor denetleyici belleğinde tutulur. Daha eski bir denetleyici çalışma alanı kimliği olmayan raporlar sağlayabilir; Console bunları açık bir denetimin arkasında tutar. Kaydedilmiş başlatmalar için **Audit**, bir sürecin hangi artifaktı yüklediğine dair kanıtlar için **Releases** bölümünü kullanın.

## Bağlı kaynak çalışma kopyalarını doğrulama {#validate-linked-source-checkouts}

Geliştirme uygulamaları kardeş (sibling) bir Omnitron çalışma kopyasını paylaşabilir. Sürüm derleyicisi, sabitlenmiş commit'lerin temiz klonlarıyla bu göreli yerleşimi yeniden üretir. Uygulama araçları aynı doğrulamayı yalnızca Node ortamına yönelik `@omnitron-dev/omnitron/source-layout` giriş noktası aracılığıyla kullanabilir:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planlayıcı birden fazla harici kaynak kökünü, çalışma alanı dışı hedefleri ve yalıtılmış derleme dizininin dışına taşan yerleşimleri reddeder. Araçlar ayrıca kurulu bağlantıların ve paket manifestlerinin mevcut olduğunu da doğrulamalıdır. Yayınlanmış bağımlılıklar kardeş çalışma kopyası yerleşimine ihtiyaç duymaz. Bu doğrulamayı izin verilen bir bağlantı sayısıyla değiştirmeyin: bir çerçeve modülü eklemek bir yerleşimin yeniden üretilebilir olup olmadığını değiştirmez.

İlk kapsamlı kayıt defteri geçişi sırasında yamalanmış bir önceki kilit dosyasını doğrularken, `@omnitron-dev/omnitron/source-layout` ayrıca `previousPrismLayout(lockfile, selector, digest)` işlevini de dışa aktarır (kilit dosyasının `patchedDependencies` alanı ve her Prism anlık görüntüsünün `patch_hash` değeriyle eşleşen kesin bir `'@omnitron-dev/prism@<semver>'` seçicisi ve 64 onaltılık karakterli SHA-256 özeti gerektirir). `readReleaseGraph` ve `readFrameworkLayout`, aday sürümlerdeki tüm yerel `@omnitron-dev/*` yamalarını reddetmeye devam eder.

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

Bir tasdik (attestation), probların adlandırılmış bir yığın (stack) üzerindeki bir sürüm hakkında ölçtüklerini kaydeder.
Derleme başarısı tek başına dağıtılan uygulamanın çalıştığını kanıtlamaz.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node`, sürümün kendi problarını yığının düğümüne yerleştirir ve bunları
dağıtım kirası (deployment lease) altında çalıştırır. Prob uygulamasını proje sağlar.
Daemon, sonuçları ve prob kaynaklarının kökenini kaydeder.

Bunun yerine önceden toplanmış bir sonucu göndermek için:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Tek bir giriş modu kullanın: `--on-node` veya `--from`. Daemon, tasdik
güncelliğini dağıtım geçmişine göre denetler. Kaydedilmiş bir prob hatası hata
olarak kalır; sonucu saklamak onu geçen bir kapıya (gate) dönüştürmez.

## Sürümü makineler arasında taşıma {#move-a-release-between-machines}

Daemon yapılandırmasında `releaseStore` seçeneğini yapılandırın ve kimlik bilgisini
kasada (vault) saklayın. Aktarım komutları yapıt deposunu (artifact store) kullanır:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Çekme (`pull`) işlemi, alınan sürümü yerel olarak kullanılabilir hale getirmeden önce denetler.
`--root <dir>` yerel sürüm kök dizinini değiştirir. `push --repair`, bir deponun
hasarlı olduğu tespit edildiğinde nesneleri yeniden yazar; açık bir onarım işlemidir.

### Derleme düğümünde özel S3 {#private-s3-on-a-build-node}

Tek bir S3 kovası (bucket) farklı makinelerdeki derleyicilere (builder) hizmet verebilir. Derleyiciler doğrudan erişebildiğinde HTTPS uç noktasını kullanın. Loopback arayüzüne bağlanmış bir MinIO hizmeti için, depolama ana bilgisayarındaki derleyiciyi yerel uç noktasıyla yapılandırın. Diğer derleyicilerde, daemon yapılandırmasına aynı kovaya giden bir SSH rotası ekleyin. Omnitron, her aktarım için özel bir yönlendirme soketi açmak üzere Xec kullanır. CLI, derleme işleri ve Console aynı yapılandırmayı kullanır.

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

SSH hizmet hesabının yalnızca bildirilen sayısal loopback adresine ve portuna yerel yönlendirme (local forwarding) yapabilmesi yeterlidir. Anahtarını yalnızca bu hedefle kısıtlayın. Kabuk oturumlarını, aracı yönlendirmeyi (agent forwarding), PTY'leri ve uzak yönlendirmeyi (remote forwarding) devre dışı bırakın. Şifreli bir özel anahtar, `ssh.passphrase` alanında bir kasa (vault) girdisini belirtebilir. Rotayı etkinleştirmeden önce, SSH sunucusunun parmak izini düğüm kaydı veya başka bir güvenilir kanal üzerinden doğrulayın. S3 anahtarı erişimi bağımsız olarak kontrol eder. Bir yazıcının kapsamını kendi projesinin nesneleriyle sınırlayın ve okuyuculara yalnızca doğrulanmış sürümleri getirmek için gereken erişimi verin.

Yapılandırılmış hedefi görmek için `omnitron release preflight` komutunu çalıştırın veya **Sürümler → Sürüm oluştur** ekranını açın. Bu inceleme yapılandırmayı okur. Gerçek teslimatı, denetlenmiş (checked) bir sürümü yayınlayarak, başka bir ana bilgisayara çekerek ve dizin (index) SHA-256 özetini karşılaştırarak doğrulayın. Kapalı bir SSH rotası aktarımı iptal eder. İşlemin tekrarlanması S3 dizinini denetler. Rota yapılandırılmadığı sürece farklı makinelerdeki loopback uç noktaları ayrı hizmetlere işaret eder. İsteğe bağlı SSH yapılandırmasını kullanıma sunmadan veya paylaşılan bir kovaya biçim 2 (format 2) dizinleri yazmadan önce katılımcı tüm istemcileri yükseltin.

Paylaşılan bir depo için, her projenin öneki (prefix) için bağımsız yazıcı kimlik bilgileri ve tüketicilerine salt okunur kimlik bilgileri verin. Yazıcılara proje nesneleri üzerinde koşullu PUT ve GET yetkisi tanımlayın. Yönetici kimliğini depolama ana bilgisayarında tutun. Bir çalışma profili atamadan önce erişimi sentetik bir sürümle doğrulayın. Bir okuyucu yazma işleminde başarısız olmalı, bir derleyici başka bir projenin önekine yazamamalı ve bilinen bir dizine yapılan anonim GET isteği başarısız olmalıdır. Katılımcı her ana bilgisayarda gerçekleştirilen bir çekme (pull) işleminden sonra ve kesintiye uğramış bir aktarımın ardından gerçek dizin özetini ve arşiv baytlarını karşılaştırın.

Yalnızca yönlendirme yapan bir OpenSSH hesabı `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` ve `MaxSessions 0` ayarlarını kullanabilir. Bu hesap için Unix soketi ve ters yönlendirmeyi, aracı yönlendirmeyi, X11'i ve PTY tahsisini devre dışı bırakın. Düğüm başına ayrı bir anahtar verin ve yetkili açık anahtarları hesap tarafından okunabilir hale getirin. Etkin `sshd -T -C` ilkesini doğrulayın ve hem izin verilen hem de reddedilen bir hedefi test edin. SSH kimlik bilgilerini ve S3 kimlik bilgilerini kendi düğüm kasalarında saklayın.

Koşullu yazmalarla uyumluluğunun yanı sıra S3 sunucusunun güvenlik desteğini de kontrol edin. Eylül 2025 tarihli arşivlenmiş MinIO Community imajı, satıcı uyarısında belgelenen koşullar altında sahte imzasız son ek (unsigned-trailer) yazmalarını kabul etmektedir. İzole bir kova ve özel bir ağ, istek imzasını doğrulamaz. [MinIO güvenlik uyarısı](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Kurtarılabilir yapıtları saklama {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

`--yes` olmadan budama (`prune`), neleri kaldıracağını raporlar. RPC (`OmnitronRelease.prune`) üzerinden
ve Console'daki **Sürümler → Budama** bölümünde silme işlemi, önizleme tarafından döndürülen
64 karakterlik onaltılık (hex) `review` özetini gerektirir (eski `apply: true` reddedilir) ve
proje bazında kapsam belirlemeyi destekler. Uygulanan budama; en son dağıtım kayıtları ve etkin
yığın seçimleri (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`
ve worker veya tüketici kanıtları) tarafından adlandırılan sürümleri korur. Bu geçmişe
ulaşılamıyorsa veya kayıtlı bir sürümün kimliği yoksa, normal uygulanan budama işlemi reddeder.
Bu koruma mevcut süreç kimliğini tasdik etmez; silme işleminden önce kurtarma yapıtlarını
açıkça saklayın ve bant dışı (out-of-band) dağıtımları inceleyin.

Bir yapıtı saklamak kurtarmanın yalnızca bir parçasıdır. Önceki bir uygulama
mevcut şema ile hâlâ uyumlu olmalıdır. Bkz.
[Üretime hazırlık](../deployment/production-readiness.md).

## Proje aracı entegrasyonu {#project-tool-integration}

Uygulamaya özgü problar ve hesap araçları uygulama deposuna aittir.
Omnitron; düğüm aktarımını, dağıtım koordinasyonunu ve konteyner
adreslerini sağlar.

Konteyner ortamı `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` ve
`<PROJECT>_GATEWAY_CONTAINER` değişkenlerini kullanır. Ad alanı, kayıtlı
proje adının büyük harfe çevrilip noktalama işaretlerinin alt çizgiyle
değiştirilmesiyle oluşturulur. Değerler yığının gerçek konteyner önekini
kullanır. Bu nedenle `sample` adlı bir proje, konteynerleri özel bir önek
kullansa bile `SAMPLE_PG_CONTAINER` değişkenini alır.

Bu sözleşme, özel bir uygulamanın kimliğini çerçevenin bir parçası haline
getirmeden bir entegrasyon test ortamı olarak kalmasını sağlar.

Operatör tarafındaki TypeScript araçları; `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` ve
`StackInfrastructureManager` bileşenlerini `@omnitron-dev/omnitron/operations`
altından içe aktarabilir. Bu bir sunucu/CLI giriş noktasıdır: tarayıcı
paketlerinin (bundle) dışında tutun ve aktarım kimlik bilgilerini daemon'ın
kasasında saklamasına izin verin. Dağıtımları çalıştırmak ve izlemek için
standart CLI ve Console işlem hatları (pipeline) arayüz olmaya devam eder.

### Dağıtım makbuzunu doğrulama {#deployment-target}

Bir Pipeline, derlemeyi hazırladıktan (staging) sonra başarıyla tamamlanabilir.
Amaçlanan uygulamayı da etkinleştirip etkinleştirmediğini anlamak için
kaydedilen hedefi ve yürütme makbuzunu ayrı ayrı kontrol edin.
`@omnitron-dev/omnitron/deployment-target` içindeki yardımcılar üç soruyu yanıtlar.

| Soru | Denetim |
| --- | --- |
| Bu amaçlanan rota mı? | `registeredDeploymentTarget`, yeniden deneme veya bağımlılık içermeyen tek bir koşulsuz Xec adımından `OMNITRON_DEPLOYMENT_TARGET` değerini okur. Hedef; proje, yığın, düğüm kimliği (ID), operatör işleme (commit) kimliği, revizyon ve yapıt özetini birbirine bağlar. Düğüm adımla eşleşmelidir. |
| Bu gözden geçirilmiş istek miydi? | `matchesDeploymentRequest`; çalıştırma ve Pipeline kimliklerini, beklenen tanım revizyonunu, hedefi ve isteğe bağlı inceleme özetini karşılaştırır. Parametreli bir çalıştırma geçerli sayılmaz. |
| Etkinleştirmeyi bildirdi mi? | `deploymentConfirmed`, çalıştırmanın ve tekil Xec adımının başarılı olmasını, çıkış kodunun sıfır olmasını ve son JSON satırının yalnızca `status: "confirmed"` ile eşleşen `deployment` bilgisini içermesini gerektirir. |

Kapsamlı keşfin (scoped discovery) ilk iki sonucu üzerinde `checkedDeploymentCatalog` kullanın.
Bu işlev, kapsamı yok sayan eski denetleyicilerden (controller) gelen ilgisiz satırları reddeder.
Kaydedilmiş bir rota hiçbir yetki vermez. Mevcut süreç durumu için
[çalışan sürüm](#understand-what-is-built-and-what-is-running) bölümünü izleyin.

## Komut referansı {#command-reference}

| Komut | Amaç |
| --- | --- |
| `omnitron release build <project>` | Sabitlenmiş proje ve çalışma zamanı işlemelerini (commit) derler |
| `omnitron release list` | Denetleyici yapıtlarını ve kayıtlı dağıtım geçmişini listeler |
| `omnitron release status <project>` | Yığın yerleşimini, süreç durumunu ve ayrı dağıtım geçmişini gözlemler |
| `omnitron release show <id>` | İşlemeleri, kapıları (gate) ve yapıtları inceler |
| `omnitron release attest <id>` | Bir yığın için prob sonuçlarını kaydeder |
| `omnitron release push <id>` | Yapılandırılmış yapıt deposuna yükler |
| `omnitron release pull <id>` | Saklanan bir sürümü getirir ve doğrular |
| `omnitron release prune` | Saklama politikasını önizler veya uygular |

Tam seçenek kümesi için bir komutta `--help` parametresini kullanın.

## Çalışan sürüme zarar vermeden hazırlama {#prepare-without-damaging-the-running-release}

Uzak uygulama kurulumu, paket sürümü ve yapıt özetiyle tanımlanan ayrı bir dizin kullanır.
Bir paket sürümünü yeniden yüklemek, o anda çalışmakta olan dizini temizlemez.
Başarısız bir aktarım, arşiv doğrulaması veya hedef denetimi mevcut uygulama dosyalarını
yerinde bırakır. Denetlenmiş (checked) sürümler varışta hiçbir zaman paket kurmaz.
Açık eski geliştirme paketi (development bundle) yolu ayrı kurulum ve motor denetimlerine
sahiptir; reddedilmiş bir denetlenmiş sürüm için yedek (fallback) değildir.

Kurulum makbuzu; değiştirilmemiş uygulama SDK'sını ve yükünü (payload), üretici ve
tüketici kimliklerini, tam yürütme hedefini ve fiziksel sahip (owner) bağlamasını kaydeder.
SDK baytları eşleşse bile başka bir sahibin makbuzunun yeniden kullanılması reddedilir.
Hazırlık aşaması bir uygulama modülünü değerlendirmez. Kurulmuş bir girdi, önyükleme
iç gözlemi (bootstrap introspection) veya betik yürütülmesinden önce makbuz denetiminden
geçmelidir; eksik veya değiştirilmiş bir makbuz onu sessizce bir geliştirme uygulamasına dönüştüremez.

Her düğüm için, yeni önyükleme tanımları yayınlanmadan önce seçilen tüm yapıtların kurulması ve geçişlerinin (migration) tamamlanması gerekir. Hazırlıklardan biri başarısız olursa, o düğümdeki hiçbir aday etkinleştirilmez. Daha önceki başarılı geçişler zaten işlenmiş (commit) olabilir: bu işlem uygulama veritabanları arasında bir işlem (transaction) değildir. Geriye dönük uyumlu şema değişiklikleri ve doğrulanmış veritabanı yedekleri kullanın.

Yayınlama işlemi; seçilen dağıtımın dışındaki uygulamaların tanımlarını korur, kancalarını (hook) muhafaza ederek açık ana bilgisayar yükseltme (host-upgrade) sözleşmesinin sürüm yollarını günceller ve özel önyükleme dosyalarını atomik dosya değiştirme yöntemiyle yazar. Düğüm üzerindeki özel bir kayıt anlık görüntüsü (snapshot), yayınlama/kayıt hatasının ardından önceki yapılandırmanın geri yüklenmesini destekler. Çok dosyalı bir yayınlama kesintiye uğrayabilir; ana bilgisayar yükseltme ön denetimi (preflight) tutarsız yapılandırmayı reddeder. Yapılandırmanın geri yüklenmesi tek başına çalışan süreçlerin geri alındığını kanıtlamaz; uygulama sağlığını ve dağıtım sonucunu inceleyin.

### Çalışan kopyadan ileride derleme {#published-source}

Kayıtlı temiz bir çalışma kopyasının (checkout) A revizyonunda kalması gerekirken
yayınlanan dalının (branch) B revizyonu için hazır olduğunu varsayalım. Tek bir
`xec update stack-auto` işlemi için, ayrı bir özel ilke içinde `builder` altına bir
`publishedSource` nesnesi ekleyin. Bu nesne tam olarak üç alan alır.

| Alan | Gerekli kanıt |
| --- | --- |
| `localCommit` | A'nın tam SHA değeri. Kontrol edilen (checked-out) dal, yerel dal referansı ve HEAD birbiriyle uyumlu olmalıdır. |
| `commit` | B'nin tam SHA değeri; A'dan türeyen farklı bir işleme (commit). Yerel uzak izleme referansı (remote-tracking ref) ve uzak depo tarafından bildirilen dal her ikisi de B'yi göstermelidir. |
| `remoteSha256` | Onaylanmış getirme (fetch) URL'sinin sonunda yeni satır olmayan küçük harfli SHA-256 özeti. Uzak deponun tek bir getirme URL'si ve onunla özdeş tek bir gönderme (push) URL'si olmalıdır. |

Yayınlayıcı (issuer), kayıtlı çalışma kopyasını ve bağımlılıklarını yerinde bırakarak
doğrulanmış izleme referansından temiz bir anlık görüntü derler. Gönderim (dispatch)
öncesinde revizyonlardan herhangi birinde veya uzak depoda yapılan bir değişiklik güncellemeyi
engeller. İnceleme, hazırlık, etkinleştirme ve kaybolan bir yanıtın ardından yapılan uzlaştırma
(reconciliation) için aynı ilkeyi koruyun. Daha sonra dalda yapılan bir değişiklik, gönderilmiş
bir işlemin çalışıp çalışmadığını size söyleyemez. Başka bir karar vermeden önce makbuzunu inceleyin.

Bu mod `--watch` seçeneğini dışlar. Yerel dalı izlemek için `publishedSource` alanını
belirtmeyin. Bir arka uç devri (backend handoff) için
[geçmiş bağlama makbuzlarını](./backend-handoff.md#historical-mounts) ayrı olarak doğrulayın.

### Seçici testler, issuer derlemeleri ve çevrimdışı paketler {#selective-tests-and-issuer-builds}

- **Seçici test önizlemesi ve çalıştırma:** bir derlemeyi başlatmadan önce
  sabitlenmiş bir revizyonda hangi test kapılarının çalıştırılacağını önizleyin:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (döndürülen `--test-scope <digest>` değerini geçmek derlemeyi tam olarak bu
  seçime bağlar; `--test-base` geçmişi olmayan sığ klonların etkilenen bir
  kümeyi kanıtlayamayacağını unutmayın). Seçici kapılar uygulayan projeler
  `scripts/gates.mjs --only=...` arayüzünü sunar. Üretici yapıtlarını içe
  aktaran yığınlar da `StackReleaseRequirements` içinde
  `release.requiredProducerGates` alanını zorunlu kılabilir.
- **Issuer derlemeleri ve çevrimdışı kayıt defteri paketleri:** sürüm derlemesini
  `omnitron release build ... --issuer <node-id> --run-id <uuid>` komutuyla
  kayıtlı bir issuer düğümüne devredin (veya derleme planını
  `omnitron release plan-build ... --capture-for --workflow --issuer ...` ile
  inceleyin). Canlı kayıt defteri erişimi olmayan Linux x64 issuer derlemeleri
  için `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`
  aracılığıyla doğrulanmış bir çevrimdışı yansı sağlayın.
- **Çevrimdışı web alt ağacı ve yerel `sourceStamp` doğrulaması:**
  `inspectReleaseArtifact` hem statik web derlemeleri için
  `subtree: { directory, manifestSha256, artifactSha256 }` alanını hem de yerel
  yapıtlar için `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) alanını doğrular.
- **Vendor edilmiş SDK benimsemesi ve geri alma hazırlığı:** temiz bir Omnitron
  revizyonunu `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  ile vendor edin ve `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`
  aracılığıyla benimseyin. Bir tüketici yığınını yeni bir kayıt defteri SDK
  sürümüne geçirmeden önce geri alma anlık görüntüsünü
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`
  ile hazırlayın, ardından oluşan hazırlanmış belirteci
  `omnitron sdk registry --prepared <token> [--start-stopped] --check` ile
  inceleyin (`--prepare` ve `--check` birbirini dışlar ve `--previous` seçeneği
  `--registry-artifacts` gerektirir).

### Değişmez statik varlık havuzları {#immutable-static-asset-pools}

Kullanıcılar önyüz dağıtımları sırasında sekmeleri açık tuttuğunda
`ChunkLoadError` hatasını önlemek için önceki özetlenmiş (hashed) varlıkları
ana makinenin
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`
konumundaki değişmez varlık havuzunda saklayın:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Her istek `(project, stack, app)` sahibini ve tam dizin SHA-256 manifestini
bildirir. Yayınlama işlemi farklı baytlara sahip URL çakışmalarını reddeder,
çökme kurtarma için kalıcı bir bekleyen manifest kaydeder ve bulunmayan
varlıklar için `Cache-Control: no-store` başlığıyla gerçek `404` yanıtları
sunar (asla bir SPA HTML geri dönüşü sunmaz). Sunucu tarafı dağıtım betikleri
`@omnitron-dev/omnitron/operations` içinden `RemoteDeployer.carryPreviousBuildForward`
(sahip kapsamlı), `immutableAssetsRoot(owner)`, `publishLocalAssets` ve
`verifyLocalAssets` (`LocalAssetProof`) API'lerini kullanabilir.

### Eski site trafik sunarken bir ağ geçidini hazırlama {#prepare-gateway}

Doğrudan bir ağ geçidi için, **ilk** Files teslimatı sırasında hazırlamayı
(staging) isteyin. Gözden geçirilmiş bir uygulama ilkesine sahip derlenmiş bir
denetleyici çalışma kopyasından geçiş yapmadan önce sonucu incelemek için
hazırlık aşamasında durun.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Hazırlık aşaması, özgün site canlı kalırken aday ağacı doğrular. Mevcut bir
hazırlık özgün girdilerini korur. Etkinleştirme sırasında `preserve` geçişi,
çalışan altyapıyı ve gözden geçirilmiş kaynak ve hedef ağaçları denetler.
Bir geri dönüş işlemi de seçili nesli denetler.

Sürüm mevcut tek bir OpenResty modülünü değiştiriyorsa, her iki eş de
`--stage-gateway-lua` seçeneğini desteklemelidir. İlk hazırlıkta bunu
`--stage-direct-gateway` ile birlikte ekleyin. Bağlanmış ağaçta `0644`
iznine sahip yalnızca bir normal `lua/<name>.lua` dosyası değişebilir. Dizin,
aynı ağ geçidi kapsayıcısında salt okunur olarak bağlı kalmalıdır.

Korunan durdurma sırasında alıcı, bağlanan baytları doğrular, yapılandırmayı
test eder ve doğrulamanın ardından tek bir yeniden yüklemeye izin verir. Aynı
ana süreç (master) altında kararlı yedek çalışanlar (workers) gözlemlemelidir.
Ağ geçidi bakım çitlemesi (fencing), dağıtım ve bildirim anahtarlarında Redis
Lua compare-and-set kullanır; hem sunucu yükseltmeleri hem de uygulama
dağıtımları tek bir ağ geçidi nesli ve yoklama belirteci altında `/` ve
`/api/main/health` uç noktalarını doğrular (JSON `status: "online"` gerektirir
ve SPA HTML geri dönüşünü reddeder). Uygulama dağıtım gönderimi
`OmnitronProject.dispatchReviewedRelease` kullanır (kesintiye uğrayan bir
gönderimin güvenli bir şekilde bir kez devam edebilmesi için tek kullanımlık
denetleyici deneme sayaçlarını bağlar, en az 5 saniye arayla 3 yeni sağlıklı
gözlem gerektirir ve `builder.sdk` ile çalışan havuzu tanıtıcılarını doğrular);
katılımsız Linux dağıtımları da `pnpm exec xec update deploy <policy>` üzerinden
yürütülebilir. Bir yanıt eksikse veya çalışanlar saparsa, her iki derlemeyi,
durdurma kaydını ve alıcı günlüğünü saklayın. Başka bir işlem yapmadan önce
işlemi uzlaştırın. Yeniden yüklemeyi tekrarlamayın.

Doğrudan ağ geçidi yüklemesi yayınlanmadan önce reddedilirse, alıcı CLI
`GATEWAY_UPLOAD_REFUSED` ile çıkar ve canlı seçiciyi veya çalışan uygulamaları
değiştirmeden alıcı günlüğünü korur. Hem denetleyici hem de alıcı CLI, yalnızca
statik dosyaları içeren tek bir yeniden denemeyi gözden geçirebilir:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Gözden geçirme ve yeniden deneme sırasında `--stage-direct-gateway` ve
`--stage-gateway-lua` seçeneklerini kullanmayın; Xec özgün hazırlama girdilerini
hazırlık günlüğünden kurtarır. Gözden geçirme işlemi özgün isteği, alıcıdaki her
iki kurulu uygulama ağacını, canlı seçiciyi ve ret kanıtını doğrular (protokol 1,
arşiv boyutu ve SHA-256 ile eşleşen dokunulmamış tek reddedilen yüklemeyi
denetler; protokol 2 türlendirilmiş ret mührünü doğrular). Yeniden deneme,
uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden
yüklemeden yalnızca statik ağacı hazırlar.

Kapsayıcıları korunmuş yerel bir çalışma ağacı yığını için, tek bir yerel
`lua/*.lua` değişikliğini Git commit'lerine ve canlı bağlı dosyalara göre
gözden geçirmek ve onaylamak üzere
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) bölümüne bakın.
Etkin bir altyapı izleyicisi olmayan devre dışı bırakılmış bir yerel yığında
soğuk önyükleme sonrasında, önce korunan kapsayıcıları
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` ile
gözden geçirin (bu komut `coldGateway: true` işaretler ve
`retainedGatewaySha256` değerini kaydetmek için açık bir `--review <digest>`
gerektirir), ardından
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`
komutunu çalıştırın. Soğuk ağ geçidini onaylamak uygulamaları durdurulmuş halde
tutar (`savedStart: null`, `launch: "separate-review-required"`) ve başlatma,
SDK güncellemesi, yedekleme ya da veritabanı geçişi için yetki vermez.

`omnitron fleet publish-assets`, değişmez genel (public) varlıkları ayrı olarak
saklar. Bir düğüm kimliği veya `--local` seçin ve sahip ile sabitlenmiş kaynak
envanterlerini içeren `--request` parametresini sağlayın. Alındı, eklenen ve
yeniden kullanılan dosyaları raporlar. Bu sayede eski özetlenmiş parçalar bir
geçiş sonrasında da tarayıcılar için erişilebilir kalabilir.

Dağıtım protokolü, yayınlamadan önce özel `0600` arşiv tanımlayıcıları
(`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB sınırı) ve tanımlayıcı-kimlik denetimleriyle
kayıtlı hizmet hesabı olarak çalıştırılan gizli alıcı komutları kullanır:
`omnitron fleet verify-published` her iki kurulu uygulama ağacını ve sahip
kanıtını doğrular, `omnitron fleet probe-static` hizmet hesabını ve özel kilit
dizinini denetler, `omnitron fleet receive-static` arşivi stdin üzerinden
akışla alır ve doğrular, `omnitron fleet review-static` ret kanıtını salt okunur
olarak inceler, `omnitron fleet select-static` doğrudan seçiciyi denetler veya
değiştirir ve `omnitron fleet gateway-operation` onaylanmış bir yayınlamayı
işler. Bu çalışan komutları elle çağırmak yerine gözden geçirilmiş dağıtım iş
akışını çalıştırın. Bkz.
[sunucu yükseltme kılavuzu](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md).

Aynı SDK ile uyumlu bir geri dönüş sürümü hazırlamayı (`xec recovery-handlers`),
geçmiş kayıt defteri geçiş programlarını doğrulamayı (`reviewRegistryCliRelease`)
ve kayıtlı bir PostgreSQL veri sahibini koordine etmeyi (`xec migrate-release`)
gerektiren eklemeli PostgreSQL geçişleri için bkz.
[Gözden geçirilmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations).

### Bir sonraki daemon başlangıcını doğrulama {#verify-daemon-startup}

Kontrollü bir daemon yükseltmesinden önce Omnitron, hizmet veren envanteri yeni bir daemon'ın diskten yükleyeceği yapılandırmayla karşılaştırır. Eksik uygulamalar veya güncel olmayan sürüm yolları, daemon durdurulmadan önce ön kontrolü (preflight) başarısız kılar. Çatallanmış (forked) bir daemon'ın gerçek Node çalıştırılabilir dosyası yakalanır ve ana makinenin genel Node bağlantısı değiştirilmeden kontrollü yeniden başlatma için yeniden kullanılır. Systemd yükseltmeleri yakalanan birimin çalışma zamanı bağlamasını korur. Geri yükleme sonrasında uygulamaya özgü sağlık denetimleri geçmelidir.

Çalışma zamanı bulunmayan yeni düğümler varsayılan olarak Node 22.23.4 kullanır. Mevcut çalışma zamanları bir dağıtım tarafından genel olarak değiştirilmez. Başka yazılımlar çalıştıran bir ana makineyi yükseltirken uygulama motoru uyumluluğunu kontrol edin ve açıkça kapsamlandırılmış bir çalışma zamanı veya süpervizör yapılandırması kullanın.
