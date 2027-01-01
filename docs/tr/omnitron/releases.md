---
id: "tr/omnitron/releases"
slug: "/tr/docs/omnitron/releases"
title: "Sürümler ve doğrulama"
description: "Sabitlenmiş proje ve çalışma zamanı commit'lerinden derleyin, artefaktları doğrulayın, bir stack üzerinde onaylayın ve bir kurtarma yolu saklayın."
locale: "tr"
canonicalId: "omnitron/releases"
canonicalSha256: "c4dc8d1fb979b6c7"
---

# Sürümler ve doğrulama {#releases-and-verification}

`omnitron release`, bir artefaktı derleme işlemini dağıtma işleminden ayırır. Bir sürüm,
uygulamalarını derlemek için kullanılan **proje commit'ini** ve **Omnitron commit'ini**
kaydeder. Derleme temiz klonlarda çalışır ve geçitlerini, artefaktlarını ve manifestini
saklar.

## Yerel SDK geliştirme ve registry dağıtımları {#local-sdk-development-and-registry-deployments}

Çalışma alanınız için [registry'yi yapılandırın](../getting-started/package-registry.md#project). Derleme çalıştırıcısına ayrı bir okuyucu verin. Bir sürüm oluşturmadan önce sabitlenmiş sürümlerin mevcut olduğunu doğrulayın.

Tam platform sürümlerini pnpm kataloğunuza ve ortaya çıkan registry kilit dosyasına
(lockfile) commit'leyin. Yerel bir framework checkout'u ile `omnitron sdk init`,
tüketici deposu için küçük bir pnpm kancası (hook) hazırlar. Bu kancayı ve güncellenmiş
kilit dosyasını commit'leyin. Kurulu bağımlılıklarını değiştirmeden önce çalışma ağacı
uygulamalarını durdurun. Tüketici çalışma alanından:

```sh
omnitron sdk dev /work/framework --stack dev
```

Bu komut seçilen paketleri derler ve çalışma alanı içe aktarıcıları (importer)
genelinde fiziksel çözümlemelerini doğrular. `.omnitron/dev-sdk` altındaki özel bir
profil, normal kurulumlara, test komutlarına ve IDE'lere yerel geçersiz kılmaları
(override) ve pnpm kilidini sağlar. Platformu düzenlerken komutu çalışır durumda tutun.
Komut kaynak değişikliklerini izler, başarılı derlemeleri bekler ve ardından
adlandırılmış yerel stack'te izleme ilkesi etkinleştirilmiş, etkilenen çevrimiçi
uygulamaları yeniler. Bir Vite ön yüzü, seçilen paketlerin derlenmiş modüllerini
normal HMR yolu üzerinden sunabilir. Uygulamayı yeniden yüklemeyi kendiniz yönetmek
için `--stack` seçeneğini çıkarın. Profili ayrı olarak kurmak için `--no-watch`
kullanın. `omnitron sdk dev --stack dev` ile devam edin. Kaydedilen seçim kalıcıdır,
ancak izleyici bir ön plan sürecidir: bu komut sonlandığında durur.

Seçimi değiştirmek, öncelikle mevcut bağımlılık kurulumunu ve derleme çıktılarını
`OMNITRON_DEV_CACHE` içinde saklar. Bu kurtarma kopyası uygulama veritabanı
yedeklerinden ayrıdır: `sdk recover` komutunun yeniden derlemeye veya başka bir
bağımlılık çözümlemesine gerek kalmadan önceki SDK baytlarını birebir geri yüklemesini
sağlar. Önbelleği, bildirilen saklanan bayt miktarı için yeterli alana sahip bir
geliştirme birimine yerleştirin. Seçim zaten etkinken açıkça yapılan tek seferlik bir
yeniden derleme veya incelenmiş başlatma da bir kurtarma kopyası saklar. Bir Turbo
önbellek isabeti (cache hit) çıktı dizinindeki dosyaların üzerine yazabilir.

Omnitron 0.4.13 sürümünden itibaren her SDK ilerleme satırı bir sonraki aşamayı
adlandırır ve toplam geçen sürenin yanı sıra tamamlanan aşamanın süresini verir.
Envanter, seçilen dosyaları ölçer. Saklama aşaması bunları kopyalar ve kopyaları
kontrol eder. Doğrulama, özgün dosyaları yeniden kontrol eder ve kurtarma kanıtını
kaydeder. Bildirilen MiB miktarı bağımlılıkları ve oluşturulan çıktıları kapsar.

Dosya okumaları, girdi kontrolleri, makbuz (receipt) özetleme, arşiv doğrulama ve
bağımsız kopyalamalar sınırlı eşzamanlılıkla çalışır (paylaşılan hatlar boyunca paralel
kardeş ağaç kopyaları, önemsiz olmayan ağaçlar için iptal edilebilir işçi iş parçacığı
özetlemesi ve kurulu framework arşiv doğrulaması sırasında paylaşılan bir dosya
tanımlayıcısı bütçesi). İlerleme satırları, `retain` sırasında en fazla 2 saniyede bir ve
`verify` sırasında bir kez olmak üzere tamamlanan normal dosyaları, sembolik bağlantıları
ve mantıksal MiB miktarını bildirir (fiziksel disk kullanımını değil; atılan önbellek
adayları ve klonlanmış dosyalar dahil mantıksal baytları kapsar). Kanıt; içeriği, izin
modlarını ve sembolik bağlantıları deterministik sırada kaydeder. Kopyalama başarısız
olursa, özel hazırlık dizini kaldırılmadan önce tüm etkin yazıcılar tamamlanır. Kurtarma
işlemi, harici düzenlemeleri veya sahipliği belirlenemeyen yarıda kesilmiş bir yazmayı
reddeder. Kurtarmadan önce kaynak tüketicilerini durdurun; zaman aşımı, eski bir
yazıcının durduğunun kanıtı değildir.

Kasıtlı olarak durdurulmuş bir çalışma ağacı stack'i için önce son durdurmanın
altyapıyı koruduğunu doğrulayın. Durdurulmuş bu durum üzerinde yeni bir başlatma
incelemesi alın, ardından özetini (digest) SDK izleyicisine verin:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

İzleyici SDK'yı derler ve bu durdurma için tek bir başlatma ister. İlk onaylanan
uygulama nesilleri (generation) SDK makbuzlarını oluşturur. Yanıt kaybolursa, tekrar
denemeden önce bildirilen durumu inceleyin. Kendi HMR'ını yöneten uygulamalar
(`watch: false`) ayrı olarak bildirilir. Tek bir incelenmiş başlatma için `--no-watch`
ekleyin.

`omnitron --json sdk status`, etkin kaynağı ve doğrulanmış içe aktarma sayısını
bildirir. Yürütme sahibiyle (`admission: "not-checked"`) iletişime geçmeden yerel
registry üstverilerini, checkout revizyonunu/ağacını, kilit dosyasını/girdileri,
çözümlenen SDK sürümlerini ve `previous.identity` değerini (eski macOS makbuzlarını
`device-changed-without-uuid` olarak tanımlayarak — yeni macOS makbuzları yeniden
bağlamaların doğrulanabilir kalması için APFS birim UUID + inode eşlemesi yapar ve
`verifyPreparedRegistryInputs` eski aygıt numaralı makbuzlardan geçişi destekler)
karşılaştıran çevrimdışı bir tanılama için `--explain` ekleyin.
İncelenmiş yerel çalışma zamanı hazırlığı sırasında kaydedilen salt okunur
`registrySdk` temel çizgisi üzerinden doğrulanan kabul edilmiş `local-sync` çalışma
zamanı güncelleme zincirleri dahil olmak üzere mevcut makbuzları sahibin geçerli
nesillerine göre kontrol etmek için `--stack dev` ekleyin (bu temel çizgi bağlantılı bir
`registeredPath` sınırını fiziksel `root` konumuna çözümler ve kurulum makbuzlarını
asla değiştirmez ya da SDK seçimi/kurtarma yetkisi vermez).
Diğer stack'lere dokunmadan, değişmemiş ve kabul edilmiş bir registry SDK üzerinde yeni
bir `preserve` başlatmayı (veya yalnızca bildirilen `staticCheckoutFiles` ile sınırlı
bir değişikliği) onaylamak için
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(veya `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`)
komutunu çalıştırın.
`sdk reattest` ve SDK geçişlerindeki tüketici deposu revizyonları,
`--show-object-format=storage` ile eşleşen **SHA-1 (40 hex)** veya **SHA-256 (64 hex)**
biçimindeki tam küçük harfli Git nesne kimliklerini kabul eder — kısaltılmış özetler
ve etiketler reddedilir, bir geçişteki veya statik incelemedeki her iki checkout aynı
tüketici nesne biçimini kullanmalıdır ve framework/çalışma zamanı revizyonları
(`--omni-commit`, `--reader-commit`, `framework`) 40 karakterlik SHA-1 olarak kalır.
`sdk registry --prepare/--check/--review` sırasında farklı bir pnpm sürümünü sabitleyen
eş yerel projeleri incelerken, `OMNITRON_SDK_INSPECTION_PNPM` değişkenini mutlak bir
pnpm çalıştırılabilir dosya yoluna ayarlayın. **İlk** kapsamlı registry geçişinde
(`--prepare` veya `--prepared --start-stopped` ile ve önceden SDK başlatma makbuzu
olmadan `omnitron sdk registry --previous-registry-artifacts --stack <name>`), planlayıcı
en fazla 16 `dist/**/*.js` / `dist/**/*.d.ts` dosyasında (toplam `<= 8 MiB`) tam LF
metin değiştirmelerinin katı bellek içi doğrulamasının ardından geri alma için
`patches/<name>.patch` altında commit'lenmiş tam bir `@omnitron-dev/prism@<semver>`
yamasını (`pnpm-workspace.yaml` tarafından referans verilen ve kilit dosyasında SHA-256
ile sabitlenen `<= 1 MiB` boyutunda normal Git blob'u) saklayabilir; doğrulanan yama
`plan.before.rollbackPatch` altında görünür (inceleme özeti kapsamındadır), aday sürüm
ise **hiç** `@omnitron-dev/*` yaması olmadan farklı bir `@omnitron-dev/prism` sürümüne
ve framework commit'ine geçmelidir. Bkz.
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md).
Geliştirme SDK'sını kullanan uygulamaları durdurduktan sonra, proje kilit dosyasındaki
dağıtımla eşleşen komutu seçin.

| Proje dağıtımı | Geliştirmeden dönüş | Doğrulama |
| --- | --- | --- |
| npm paketleri | `omnitron sdk registry` | Kurulu sürümler ve SHA-512, dondurulmuş registry kilit dosyasıyla eşleşir. |
| Commit'lenmiş SDK arşivleri | `omnitron sdk vendored` | Arşiv Git blob'ları, kilit dosyası özetleri, kurulu paket dosyaları ve geçişli framework bağımlılıkları eşleşir. |

Sürüm derlemelerinde bu girdiyi zorunlu kılmak için kök paket manifestindeki `omnitron.release.frameworkInput` alanını `"registry"` veya `"vendored"` olarak ayarlayın. Vendored bir sürüm için `--omni-commit` ile tam framework revizyonunu ve yeniden üretim için kaynak depoyu sağlayın. Derleyici, projeyi kurmadan önce arşivleri kontrol eder. Bir dağıtım geçişi yarıda kesildiyse `omnitron sdk recover` komutunu kullanın.

## Bir artefaktı yeniden derleme {#rebuilding-an-artifact}

Hedefli bir derleme, arka plan servisi (daemon) ile aynı stack adlarını çözümler.
Temiz checkout'taki kayıtlı dizinden `omnitron.stacks.json` dosyasını okur, ardından
ad çakışmalarında öncelik vererek ekosistem dosyasındaki bildirimleri uygular. Artefakt
seçimi, veritabanı geçiş (migration) programları ve ağ geçidi statik dosyaları bu
çözümlenmiş eşlemeyi kullanır. Geçersiz bir stack dosyası derlemeyi durdurur.

Ekosistem yapılandırmasını içeren dizini kaydedin. Derleyici, seçilen commit'te tüm
depoyu klonlar ve bu yapılandırmayı kayıtlı yolundan okur. Oradan başlayarak depo
köküne kadar en yakın commit'lenmiş `pnpm-lock.yaml` dosyasını bulur. Bu kilit
dosyasının bulunduğu dizin; bağımlılık kurulumunun, çalışma alanı derlemelerinin ve
geçitlerin sahibidir. İç içe geçmiş bir yapılandırma monorepo kilit dosyasını
paylaşabilir. Manifest, göreli yolunu `project.directory` alanında kaydeder.

`@omnitron-dev/titan` paketini her önyükleme (bootstrap) uygulamasının çalışma zamanı
bağımlılığı olarak bildirin. Paketleme sırasında derleyici, bunun genel giriş
noktasını kurulu uygulama grafiği içinde çözümler. Yalnızca bir üst çalışma alanı
tarafından sağlanan bir Titan bağımlılığı, bir arşiv yazılmadan önce bu kontrolden
geçemez.

Depoya işlenmiş kilit dosyaları ve sabitlenmiş paket yöneticisiyle temiz proje ve
framework commit'lerinden derleyin. Temiz bir framework paketindeki derleme zaman
damgası commit zamanıdır; sürüm kaydı ise derlemenin fiilen ne zaman çalıştırıldığını
kaydeder. Git üstverisi olmayan bir kaynak dışa aktarımı, derleme damgası için tam
Unix saniyesi cinsinden `SOURCE_DATE_EPOCH` sağlayabilir. CI, bağımsız olarak derlenmiş
ve paketlenmiş iki arşivin SHA-256 değerlerini karşılaştırır ve dosya içeriğini ya da
çalıştırılabilir iznini değiştirmenin özeti değiştirdiğini doğrular.

Eşit arşiv özetleri teslim edilen baytları tanımlar. Tek başlarına çalışan bir süreci
tanımlamazlar veya macOS için derlenmiş yerel bağımlılıkların Linux üzerinde
çalışacağını kanıtlamazlar. Bir stack'i kontrol ederken başlatma makbuzunu ve hedefin
çalışma zamanını kullanın.

### Derleme depolamasını seçme {#choose-build-storage}

Yerel derleyici, sürüm kataloğu, artefakt inceleme ve budama işlemleri aynı
`OMNITRON_RELEASES_DIR` değişkenini kullanır. Bu değişken olmadan sürümler
`$OMNITRON_HOME/releases` altında bulunur (varsayılan: `~/.omnitron/releases`). Kaynak
checkout'larını, kurulu derleme bağımlılıklarını, günlükleri ve artefaktları özel bir
diske yerleştirmek için bu değişkeni hem denetleyicinin (controller) hem de CLI'ın
ortamında ayarlayın.

Önce bağlı bir derleme diskinde dizinleri oluşturun. Örneğin:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Sürüm dizini mutlak bir yol olmalı ve halihazırda mevcut olmalıdır. Erişilemeyen bir
disk işlemin başarısız olmasına yol açar; Omnitron yedek bir bağlama yolu oluşturmaz
veya sistem diskine geri dönmez. Geçici derleme çıktıları, işletim sisteminin geçici
kök dizini (macOS/Linux'ta `TMPDIR`, Windows'ta `TEMP`/`TMP`) altında benzersiz bir
özel dizin kullanır. Her alt süreç bu özel dizini alır; normal tamamlanma, başarısızlık
ve iptal durumlarında bu dizin kaldırılır. Derleme sürecinin ani sonlanması geride
geçici veriler bırakabilir. Testler Unix soketleri oluşturduğunda geçici kök yolu kısa
tutun. `--keep-source` kaynak checkout'larını saklar ancak geçici dosyaları saklamaz.

Depolama seçimi ana makineye (host) aittir. Derleme bazlı ortam geçersiz kılmaları bu
yolları değiştiremez. Dizini değiştirmek mevcut bir kataloğu taşımaz: artefaktlarını
ve kayıtlarını koruyun ve herhangi bir yer değişikliğini etkin derlemeler ve
dağıtımlarla koordine edin. Çalışan bir denetleyici, aynı ayarı normal ve incelenmiş
etkinleştirme yoluyla almalıdır.

### Ayrı bir çalışma kopyasını doğrulama {#qualify-a-separate-working-copy}

Her çalışma kopyasında (checkout) bağımlılıkları, projenin sabitlediği Node hedefini ve pnpm sürümünü kullanarak kurun. `verifyDepsBeforeRun: error` ayarını koruyun. Başka bir çalışma kopyasının tüm `node_modules` dizinine verilen bir sembolik bağ, o çalışma kopyasının çalışma alanı durumunu ve bağlantılarını da yeniden kullanır; yalnızca eşleşen kilit dosyaları (lockfile) bunu bu çalışma kopyasının kurulumu haline getirmez. Bunun yerine paket yöneticisinin [içerik adreslemeli deposunu](https://pnpm.io/symlinked-node-modules-structure) paylaşın. Temiz bir çalışma kopyasında projenin tanımlı kontrollerini normal şekilde çalıştırın:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Depoda gereken tüm paketler zaten mevcut olduğunda kurulum için `--offline` kullanın. Eksik bir paket, başarısız olmuş bir ön koşuldur. Kilit dosyasını, arşiv bütünlüğü kontrollerini ve izin verilen derleme betiklerini olduğu gibi koruyun. Altta yatan bir test ikili dosyasını doğrudan çalıştırmak bir hatayı teşhis etmeye yardımcı olabilir, ancak normal paket yöneticisi giriş noktasının başarılı olduğunu kanıtlamaz. Yerel (native) bağımlılıklar seçilen Node sürümü, işletim sistemi ve mimari ile eşleşmelidir.

Çalışma kopyası kontrolleri yalnızca o çalıştırma sırasında mevcut olan dosyaları kapsar. Bir sürüm için hedeflenen kaynak kodu commit'leyin ve mevcut derleyiciyi (builder) kullanın. Derleyici temiz klonlar oluşturur, dondurulmuş kilit dosyasından kurulum yapar ve tanımlı kapıları (gate) ile yapıtları (artifact) kaydeder. Depoya dahil edilmiş (vendored) framework arşivleri için tam kaynak revizyonunu ve bunu içeren bir yerel depoyu sağlayın; derleyici bunların baytlarını yeniden üretir ve doğrular. Yeniden üretim işlemi, Turbo önbellek okumaları devre dışı bırakılmış şekilde, yardımcı üretim/bildirim adımları dahil olmak üzere framework'ün tanımlı `pnpm run build` komutunu çalıştırır. Bunun yerine kısmi bir görev listesi geçirmez. Uygulama kurulumundan veya kapılar çalıştırılmadan önce sonuç, commit'lenmiş her arşivin SHA-512 değeriyle eşleşmelidir. Yerel bir Git deposu desteklenen bir kaynaktır ve push gerektirmez.

Güncel SDK paketi derlemeleri, derleyiciyi çalışma alanı kilit dosyasından çözümler. Eski bir SDK için o revizyonun gerektirdiği derleme araçlarını yalıtılmış derleyicinin `PATH` değişkeninde bulundurun. Derleme betikleri `npx` çağırıyorsa, sabitlenen Node.js dağıtımıyla birlikte gelen npm CLI'ını dahil edin. Tam sürümü doğrulamadan önce paketin tanımlı derlemesini aynı imajda, aynı `PATH` ve ağ politikasıyla çalıştırın. Tam derlemenin alındısı (receipt), ortaya çıkan yapıtları tanımlar.

Yalıtılmış bir denetleyici (controller) dizini, doğrulama kayıtlarını ve çıktılarını çalışan bir denetleyicinin kayıt defterinden uzak tutar. Deneme için yeni bir dizin oluşturun, arka plan servisini (daemon) durdurulmuş halde bırakın ve her iki komut için de aynı dizini kullanın:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Bir monorepo içinde iç içe yer alabilen `omnitron.config.ts` dosyasını içeren dizini kaydedin. Kapıları çalışma alanının `package.json` dosyasındaki `omnitron.release.gates` üzerinden veya mevcut `scripts/gates.mjs` dosyası (sabitlenen commit'te normal bir Git blob'u olmalıdır) üzerinden tanımlayın; asla ikisini birden kullanmayın. İsteğe bağlı `omnitron.release.gateTimeoutMinutes`, tanımlı `omnitron.release.gates` adlarını tam dakika cinsinden zaman aşımlarına eşler (`1..1440`, varsayılan `120` dakika, her `GateOutcome.timeoutMs` içinde kaydedilir). Derleyici; kurulumdan sonra ve **her** kapı betiğinden önce `package.json` kapı adlarını, zaman aşımlarını, `omnitronEsbuildRecovery` Git girdilerini ve betik gövdelerini — ayrıca `scripts/gates.mjs` dosyasının varlığını/türünü — sabitlenen Git commit'ine karşı doğrular; böylece yaşam döngüsü kancaları (lifecycle hooks) checkout sonrasında kapı politikasını değiştiremez. İkisi de tanımlı değilse manifest `not-run` olarak kaydeder; bir yapıtın varlığı testlerin geçtiğine dair kanıt değildir. `OMNITRON_HOME` yalnızca denetleyici durumunu yalıtır; test veritabanlarını, uygulama portlarını veya harici servisleri yalıtmaz. Bunları projenin kontrolleri için ayrı olarak yapılandırın.

### Paket yöneticisi çözümleme semantiğini koruma {#keep-package-manager-resolution-semantics}

Kontrol edilmiş bir sürüm, dondurulmuş kilit dosyasından kurulan üretim bağımlılık grafiğini korur. Derleme yeniden kullanımı; etkin pnpm geçersiz kılma (override) kurallarını, bunların sıralamasını ve yerel geçersiz kılma arşiv içeriklerini hash'ler. Bu nedenle sürüm nitelikli dosyalar, takma adlar (alias), üst pakete özgü seçiciler ve bağımlılık kaldırmalar başka bir paket yöneticisinin kurallarına dönüştürülmeden aynı derleme kimliğine dahil edilir. Aynı yoldaki arşiv baytlarının değiştirilmesi yeniden kullanımı geçersiz kılar; başka bir geçici yoldaki özdeş bir çalışma kopyası ise geçersiz kılmaz. Yerel geçersiz kılma arşivleri seçilen çalışma alanı içinde kalmalı ve doğrulanmış baytlarını korumalıdır.

npm ile kurulabilir bir kaynak paketi (source bundle) farklı bir çıktıdır. Desteklediği geçersiz kılma biçimleri daha dardır. Özellikle, pnpm'in `parent>child` söz dizimi yalnızca doğrudan alt bağımlılığı hedeflerken, iç içe bir npm geçersiz kılması daha derin alt bağımlılıkları da etkiler. Omnitron, etkisini genişletmek yerine desteklenmeyen bir dönüştürmeyi reddeder. Sürüm nitelikli yerel arşivler de kontrol edilmiş sürüm yolunu gerektirir:

```bash
omnitron release build <project>
```

Bu işlem, seçilen hedef için doğrulanmış kurulu grafiği paketler. Kaynak, kilit dosyası, arşiv veya çalışma zamanı kabul (admission) kontrollerini gevşetmez. Yerel [pnpm geçersiz kılma semantiğine](https://pnpm.io/settings/dependency-resolution#overrides) ve [npm paket geçersiz kılma semantiğine](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) bakın.

### Depo kimliğini kimlik bilgilerinden ayrı tutma {#keep-repository-identity-separate-from-credentials}

Depo adresleri CLI, Console ve dışa aktarılan manifestlerde herkese açık derleme kökeni (provenance) bilgisinin bir parçası olur. Kimlik doğrulama için bir Git kimlik bilgisi yardımcısı (credential helper) veya SSH aracısı (agent) kullanın. Sürüm derlemeleri; HTTP kullanıcı bilgisi, parola, sorgu parametresi veya parça (fragment) içeren uzak URL'leri klonlamadan ya da bu adresleri kaydetmeden önce reddeder. Sıradan SSH kullanıcı adları ve yerel depo yolları desteklenmeye devam eder.

Mevcut, güvenli olmayan veya hatalı biçimlendirilmiş bir manifest, güvenli bir ret nedeni ile **geçersiz manifest** olarak raporlanır; tamamlanmamış bir derleme olarak gösterilmez. Katalog, gömülü üretici manifestleri dahil olmak üzere bunun ham meta verilerini gizler. Kabul kontrolü, sabitlenmiş baytlarını değiştirmeden aynı kimlikleri denetler. Doğrulanmış bir orijinal manifesti geri yükleyin veya kimlik bilgisi içermeyen bir uzak depo ile yeni bir sürüm oluşturun; seçilmiş bir manifesti düzenlemek özetini (digest) geçersiz kılar.

### Bağımsız proje işlemleri {#independent-project-operations}

Bir proje ekibi, CLI üzerinden veya Console'daki **Sürümler → Derle** bölümünden bir denetleyici derlemesi gönderebilir. Her ikisi de aynı Netron servisine gönderim yapar. Döndürülen iş kimliği (job ID), çalışmayı istemciler genelinde tanımlar. İstemciyi kapatmak işi denetleyici gözetimi altında bırakır.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Kurulu araçları, derleme yuvalarını (slot) ve yayınlama desteğini incelemek için `omnitron --json release preflight` komutunu çalıştırın. Console derleme iletişim kutusu aynı yetenekleri okur ve tek bir özel derleyiciye sahip daha eski denetleyicilere uyum sağlar. Farklı projeler eşzamanlı olarak derlenebilir. Yinelenen bir gönderim, mevcut iş kimliği ile reddedilir. İşi takip etmek veya iptal etmek için bu kimliği kullanın. Denetleyici varsayılan olarak en fazla iki derleme başlatır; tek CPU'lu bir derleyicide ise bir derleme başlatır. CPU, bellek, disk ve test servisi kapasitesiyle eşleşmesi için örnek yapılandırmasında `releaseBuildConcurrency` değerini ayarlayın. Diğer projeler gönderim sırasına göre bekler. Kuyruğa alınmış bir işi iptal etmek, kurulumdan veya yürütmeden önce işi kaldırır. Çalışan her işin kendi kaynak dizini, günlükleri, süreç grupları ve iptal sinyali vardır.

Kuyruktaki ve çalışan işler projenin **Sürümler** görünümünde yer alır. Genel çalışma alanı, projeler genelindeki etkin işleri gösterir. Operatörler bir işi iptal edebilir. İzleyiciler ilerlemesini inceleyebilir. Ortam değişkeni geçersiz kılmaları yönetici erişimi gerektirir. İş geçmişi ortam değişkeni adlarını saklar ve değerlerini hariç tutar. Bir denetleyici yeniden başlatıldıktan sonra son manifest sonucu kurtarır. Tamamlanmamış bir iş kesintiye uğramış olarak tanımlanır ve incelemeye açıktır. Yeniden denemek için yeni bir gönderim kullanın.

#### Doğrulanmış bir sürümü dağıtma {#deploy-a-qualified-release}

Node yürütülebilir dosyası, ABI ve libc dahil olmak üzere yürütme hedefiyle eşleşen bir makinede derleme yapın. Ön plan `release build` giriş noktası, çalışan bir denetleyiciye sahip olmayan yalıtılmış CI derleyicilerini destekler. Yapılandırılmış, paylaşılan S3 uyumlu bir sürüm deposu, doğrulanmış sürümleri bir derleyici ile bir denetleyici arasında taşır. Dizin (index), tüm baytlar ulaştıktan sonra yayınlanır. Güncel yazıcılar her yükü (payload) SHA-256 ile adresler ve koşullu bir S3 PUT kullanarak format 2 dizinini işler (commit). Aynı kimlik altında farklı derlemelere sahip eşzamanlı yayıncılar kazanan yükün üzerine yazamaz. Aynı derlemenin eşzamanlı ölçümleri mevcut dizinle birleştirilir. Okuyucular sürümü kurmadan önce her yükü ve manifesti doğrular.

Format 2 yazımlarını etkinleştirmeden önce paylaşılan bir depoya yayın yapan veya buradan çekim yapan denetleyicileri yükseltin. Güncel okuyucular format 1'i de kabul eder. Değiştirilmemiş eski bir dizin format 1'de kalır. İçeriğinin güncellenmesi veya bir onarım çalıştırılması doğrulanmış bir format 2 anlık görüntüsü (snapshot) yayınlar. Halihazırda kurulu olan uygulamalar yerel seçimlerini kullanır. S3 uç noktası koşullu PUT işlemlerini ve güçlü ETag'leri (strong ETag) desteklemelidir.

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

Denetleyici yapılandırılmış bir hedef bildirdiğinde **Sürümler → Sürüm derle** seçeneği **Doğrulanmış derlemeyi paylaşılan depoya yayınla** seçeneğini sunar. Her iki istemci de aynı işi gönderir. Yayınlama, tüm kapılar geçtikten ve istenen yapıtlar derlendikten sonra başlar. Son alındı, dizin SHA-256 değerini içerir. Bir denetleyici yanıtı kaybederse işi inceleyin ve tamamlanan derlemeyi mutabık kılmak için `release push <id>` komutunu kullanın. Yalıtılmış bir derleyici yine de bir ön plan derlemesi çalıştırabilir ve kontrol edilmiş dizinini yapılandırılmış bir makineden `release push` ile yayınlayabilir.

**Sürümler → Dağıt** ve yığının (stack) sürüm iletişim kutusu bir katalog seçimini veya tam bir sürüm kimliğini kabul eder. İlk kontrol salt okunurdur. **Getir ve doğrula**, eksik bir sürümü denetleyici kataloğuna aktarır ve hedef kabul kontrolünü yineler. Hazırlık adımı ayrıca yerel bir yığın için kurulu arşivleri de aşamalandırır (stage). Aynı eksik sürümü isteyen farklı yığınlardaki operatörler indirmeyi paylaşır. Tamamlanmamış bir yerel dizin inceleme için olduğu gibi bırakılır. Açık bir `stack start --release` komutu, yapılandırılmış deponun kendisinden getirme işlemi yapabilir. Otomatik sürdürme (resumption), kurulu seçimi kullanır.

Başlatma sırasında etkileşimli CLI ve Console, seçilen proje, yığın ve sürüm için değişen düğüm (node) ve uygulama gözlemlerini gösterir. Yürütme devam ederken iletişim kutusu yığını açabilir. Tamamlanmış bir aktarım veya kullanılamayan bir ilerleme akışı başlatmayı sonlandırmaz. Dağıtımdan sonra başlatma aldılarını ve uygulama hazırlık durumunu inceleyin. Geri alma (rollback), aynı kabul ve başlatma işlemleri aracılığıyla bir önceki doğrulanmış sürümü kullanır. Bir geçiş (migration) kalıcı verileri değiştirdiğinde veritabanı uyumluluğunu kontrol edin ve yığına özgü bir kurtarma noktası saklayın.

Derleme yuvaları ve dağıtım kiraları (lease) farklı kaynakları korur. Ayrık düğümlerde projeler birbirinden bağımsız olarak dağıtılır. Değişmez (immutable) dağıtımlar, paylaşılan bir düğümdeki tanımlanmış bir yazıcı için beş dakikaya kadar bekler. Yığın bildiriminde `settings.deploymentLeaseWaitSeconds` değerini 0 ile 1800 arasında ayarlayın. Sıfır değeri çekişmeyi (contention) hemen raporlar. `stack progress` ve Console dağıtım görünümü, meşgul düğümü ve onu tutan yığını gösterir. Beklerken edinilmiş diğer düğümler serbest bırakılır. Çekişmenin ardından ilk değişiklikten önce yeni bir kabul kontrolü yapılır. Çözümlenmemiş bir uzak komut inceleme gerektirir. Değişmez bir dağıtım için kiralarını edinebilmek adına tüm hedef düğümlerin erişilebilir olması gerekir.

Kontrol düzlemi tasarımı, paylaşılan ana bilgisayarlar (host) için sahiplik sınırlarını ve hata senaryolarını açıklar. [Çoklu proje dağıtım denetimi ve tasarımı](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrasyon kökenini inceleyin {#inspect-migration-provenance}

Bir uygulama artefaktı, ait olduğu Git paketini `artifacts[].packageSource`
alanında kaydeder. `migrations` eşlemi izlenen migrasyon dosyalarını tanımlarken;
`migrationPrograms`, dosya adlarında `migrations` geçmeyen kayıt defterleri
(registry) dahil olmak üzere açıkça bildirilmiş giriş modüllerini tanımlar.

Bildirilen her giriş, kaynak yolunu, Git blob'unu ve SHA-256 özetini; ayrıca
fiilen paketlenmiş kapanıştaki (closure) derlenmiş yolu ve SHA-256 özetini
kaydeder. Derleyici (builder), dağıtımla aynı veritabanı sahipliğini ve yığın
geçersiz kılmalarını (stack overrides) kullanır. `--for <stack>` ile yalnızca
o yığının bildirimlerini kaydeder. Seçili bir yığın olmadığında yapılandırılmış
yığınları birleştirir ve çakışan bağlamaları reddeder. Uygulama veya migrasyon
kodunu değerlendirmeden fiziksel dosyaları ve commit edilmiş kaynak baytlarını
doğrular.

Program kökeni (provenance), bir veritabanında hangi migrasyonların
çalıştırıldığını kanıtlamaz ve içe aktarılan her kaynak dosyanın envanterini
çıkarmaz. Yeni bir migrasyon eklendiğinde bir kayıt defteri değişebilir; parmak
izi, değişmez migrasyon dosyası eşleminden ayrıdır. Uygulanan migrasyon
gövdelerini veritabanı geçmişiyle karşılaştırmaktan paylaşılan Kysera
çalıştırıcısı sorumlu olmaya devam eder. İçe aktarılan uygulamalar üreticinin
kayıtlarını korur. Eski bir artefakttaki eksik kayıtlar **bilinmiyor** anlamına
gelir ve boş bir migrasyon dosyası eşlemi, migrasyon programlarının yokluğunu
kanıtlamaz.

### Bir arşivi çalıştırmadan inceleyin {#inspect-an-archive-without-running-it}

Araçların derlenmiş modülleri, yerel (native) ikili dosyaları veya statik
varlıkları çevrimdışı olarak incelemesi gerektiğinde genel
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
üreticisini ve hedefini, doğrulanmış kapanışını ve istenen her dosyanın
boyutunu ve SHA-256 özetini içerir. Varsayılan depo `releasesRoot` ile
geçersiz kılınabilir.

İnceleme işlemi; sürüm yükleme, sınırlı çıkarma ve tam kapanış doğrulaması
mekanizmalarını yeniden kullanır. İnceleme makinesinden farklı bir hedefi kabul
eder ve hiçbir zaman uygulama kodunu içe aktarmaz, bir sahip (owner) başlatmaz
veya kurulum kaydetmez. İstenen dosyalar fiziksel normal üyeler (regular
members) olmalıdır. Özetleme (hashing) akış halinde yapılır; `includeContents`,
dosya başına en fazla 4 MiB ve istek başına en fazla 16 MiB içeriğin dahil
edilmesini sağlar. Başlatma girişine ek olarak en fazla 64 dosya istenebilir.
Özel geçici kopyalar hem başarı hem de başarısızlık durumunda silinir. Mevcut tam
ağaç doğrulayıcısının kaynak sınırları geçerliliğini korur.

Bu işlem dağıtım iznini, geçilen sürüm kapılarını, uygulama davranışını veya
migrasyon güvenliğini değil; güvenilen bildirime (manifest) göre bütünlüğü
kanıtlar. Kaydedilmiş bir derlenmiş başlatma girişi, kapanışı veya hedefi
olmayan eski bir arşiv reddedilir. Paylaşılan yükleyici seçili sürümdeki tüm
arşivleri doğrular; bu nedenle eksik veya bozuk bir kardeş artefakt da
incelemenin reddedilmesine yol açar.

### Çalıştırma hedefini eşleştirin {#match-the-execution-target}

Kontrol edilmiş bir uygulama arşivi; derlenmiş kodunu, üretim bağımlılıklarını,
kurulu isteğe bağlı paketlerini ve çözümlenmiş eş bağımlılıklarını (peers)
içerir. Arşivi hedef işletim sistemi, mimari, Node ikili dosyası ve libc ile
derleyin. `omnitron release show <release>` komutu ve **Releases → Built with**
alanı hedefi görüntüler. Daha eski bildirimlerde *Target not recorded* ifadesi
görünür. JSON çıktısı Node yürütülebilir dosyasının özetini (digest) de içerir.

Uygulama kendi eksiksiz SDK'sına ve önyükleme (bootstrap) bağdaştırıcısına
sahiptir. Yerel ve uzak kurulumlar aynı arşivlenmiş bağımlılık grafiğini korur:
paket baytları, eş bağımlılıklar, isteğe bağlı bağımlılıklar ve modül kimlikleri
derleme tarafından kabul edilenlerle aynı kalır. Bağımsız olarak güncellenen
bir sahip (owner), süreç denetimini (process supervision) ve birebir Node
yürütülebilir dosyasını sağlar; uygulamanın Titan veya Omnitron paketlerini
değiştirmez. Uygulama SDK commit'i ile sahip commit'i ayrı kimliklerdir ve
farklılık gösterebilir.

Her iki yol da aynı sınırlı arşiv çıkarma ve kapanış doğrulamasını kullanır.
Çalıştırmadan önce arşiv özetini ve boyutunu, derlenmiş başlatma girişini, özel
paket grafiğini, tüm yükü (payload), hedefi ve izin verilen Node seçeneklerini
doğrularlar. Kontrollü teslimat, bağımlılık kurmadan veya grafiği yeniden
bağlamadan çevrimdışı çalışır. Bir uyuşmazlık işlemi nedenini belirterek
reddeder; kurulu bir arşivi değiştirmek yerine gerekli hedef için yeniden
derleyin veya bildirilen girdiyi onarın.

Uzak kabul ve kontrollü teslimat, aynı kimlik doğrulamalı yerel sahip
yoklamasını (native owner probe) kullanır. Bu yoklama kayıtlı denetleyiciyi
(supervisor), canlı süreci, mühürlü çalışma zamanını ve özel Netron yerleşik
çalıştırma protokolü 1'i doğrular. Yoklama, hedefi denetleyiciden ve SSH oturum
kabuğundan bağımsız olarak sahibin fiili Node yürütülebilir dosyasıyla ölçer.
Kabul aşaması platformu, mimariyi, Node sürümünü, yerel ABI'yi, yürütülebilir
dosya SHA-256 özetini ve libc'yi her bir artefaktın üreticisiyle karşılaştırır.
Eşleşen bir framework commit'i bu kanıtın yerini tutamaz; farklı framework
commit'leri geçerlidir.

Alıcı arka uç, çıkarıcıyı onaylanmış çalışma zamanından sağlar; sahip ise
çalıştırma bağlamasını (execution binding) sağlar. Teslimat, kayıt ve başlatma
öncesinde sahip kimliği, PID ve denetleyici dönemi (controller epoch) kontrol
edilir. Bilinmeyen bir protokol, eşleşmiş arka plan süreci (coupled daemon)
veya değişmiş bir yetki (grant) işlemi reddeder. Bu kontroller mevcut rol ve
alıcı yalıtımı (recipient-fencing) gereksinimlerini korur; düğümler arasında bir
işlem (transaction) değildir. Daha eski bir sahip, daha yeni başlatma alındısı
(launch-receipt) yetenekleri talep etmeden uygulamasının kendi uyumlu SDK'sını
çalıştırabilir.

İsteğe bağlı `NODE_OPTIONS=--max-old-space-size=<MiB>` ayarı arşivde
kaydedilen değerle eşleşmelidir. Ek modül yolları, yükleyiciler (loaders) ve ön
yüklemeler (preloads) onaylanamaz. Başlatmadan sonra sahip; uygulama giriş
noktasını, çalışma zamanını ve kurulu dosya ağacını doğrular. Başlatma
alındısı, CLI ve Console'un teslimat geçmişi ile bir sürecin fiilen
çalıştırmakta olduğu sürümü birbirinden ayırt etmesini sağlar.

### Kaybolan bir yanıtın ardından uzak başlatmayı yorumlayın {#remote-start-evidence}

Kesilen bir bağlantı iki ayrı soru bırakır: Alıcı düğüm uygulamayı başlattı mı? Denetleyici hangi sürümün çalıştığını doğrulayabiliyor mu? Başlatmayı tekrarlamadan önce alıcının başlatma alındısını, çevrimiçi uygulama sayısını ve uygulama sağlığını kontrol edin.

Denetleyici, bir SSH yanıtı kaybolduktan sonra alıcının kapsamlı tanılamasını (scoped diagnostic) okuyabilir. Bekleyen bir sonucu, zaman aşımını, kaybolan arka plan süreci (daemon) bağlantısını ve değişen bir yapılandırmayı birbirinden ayırır. Kısmi bir başlatma, çevrimiçi uygulamaların sayısını içerebilir. Ham CLI çıktısı alıcı düğümde kalır.

Tamamlanmayan tek kontroller ilk Docker sağlık yoklamaları olduğunda, sağlama (provisioning) işlemi iki dakikaya kadar bekleyebilir. Uygulama kurulumundan önce aynı konteyner kimliklerini ve tam sağlama sonucunu kontrol eder.

### Yerel bir yığını sabitleyin {#pin-a-local-stack}

Yerel bir yığın, uygulama kodunu geliştirici çalışma kopyasından (checkout) ayrı
tutabilir. Seçili sürümü, gelecekteki başlatmalar için kullanılacak arşivi ve
bildirimi (manifest) belirler. Kayıtlı projenin yapılandırması çalışma
dizinlerini, ortamı, veri konumlarını ve altyapıyı sağlamaya devam eder. Hiç
sürüm seçmemiş bir yığın, çalışma ağacından (working tree) başlatılmaya devam
eder.

Kabul aşaması, yapılandırmanın kaynak girdilerini sürüm commit'iyle
karşılaştırır. Göreli içe aktarmalar (relative imports) aynı depo içindeki
herhangi bir kardeş yapılandırmaya veya paylaşılan dosyaya ulaşabilir; bu
dosyalar ve gönderilen yapılandırma dizinleri kontrole dahil edilir. Kullanılan
bir sembolik bağlantı ile çözümlenmiş hedefinin her ikisi de kontrole katılır:
yalnızca bağlantıyı değiştirmek, o anki baytları özdeş olan başka bir
yapılandırmayı sessizce seçemez. Dizin yollarındaki bağlantılar dahil olmak
üzere kullanılan her bağlantı izleniyor olmalıdır; çözümlenmiş hedefi aynı depo
içinde kalmalı ve yoksayılan (ignored) bir kaynak girdi olmamalıdır. Aynı
kurallar gönderilen yapılandırma dosyalarının kullandığı bağlantılar için de
geçerlidir. İzlenmeyen veya depo dışına taşan bağlantılar, yoksayılan hedefler,
depo dışından içe aktarılan kodlar ve kendi doğrulanmış bağlaması olmayan bir
Git alt modülü (submodule) içindeki kaynaklar kabulün reddedilmesine yol açar.

Bir girdi envanteri hatası hazırlığı durdurur; kontrol edilen dosyalar kümesini
sessizce daraltmaz. Yapılandırma tarafından açıkça okunan makineye özgü gizli
anahtarlar (secrets) gibi olağan yoksayılan çalışma zamanı dosyaları, baytları
sürüm commit'ine göre doğrulanmayan çalışma zamanı girdileri olarak kalır. Bu
istisna, yoksayılan içe aktarılmış kodu veya kullanılan bir sembolik
bağlantının yoksayılan hedefini kabul edilebilir kılmaz. Bir kaynak alındısı,
güvenilir yapılandırma kodunun okuyabileceği her harici dosyayı veya hizmeti
onaylamaz.

1. Proje sürümünü yerel çalıştırma hedefi için derleyin. Her uygulamanın
   paketlenmiş bir girişe ve eksiksiz bir üretim bağımlılığı grafiğine
   ihtiyacı vardır. Önyükleme (bootstrap) uygulamaları kendi uyumlu Titan ve
   Omnitron bağdaştırıcılarını çözümlemelidir. Varsayılan olarak paketlenmiş
   önyükleme dosyası `dist/bootstrap.js` şeklindedir. Paketi içinde farklı bir
   derlenmiş JavaScript dosyası seçmek için uygulamanın `releaseEntry` ayarını
   belirleyin.
2. `omnitron --json stack prepare-release <project> <stack> <release>` komutunu
   çalıştırın. Hazırlık işlemi arşivleri doğrular ve özel bir dizine aşamalar
   (stage). Yığın trafik sunarken çalıştırılabilir. Başarılı bir hazırlık
   `prepared: true`, `ok: false`, `state: "requires-stop"` bildirebilir.
   Dosyalar hazırdır ancak etkin uygulamalar hala önceki kodu kullanmaktadır.
   Bağımsız sahipli bir yerel yığın için `declarations: "refresh-required"`
   durumu, denetleyicinin koruma (preservation) incelemesi yapabilmeden önce bu
   spesifik adaydan bildirimlere ihtiyaç duyduğu anlamına gelir. Bir yönetici,
   mevcut dağıtım hizmet vermeye devam ederken
   `omnitron topology refresh <project> <stack> --release <release>` komutunu
   çalıştırır. Uygulama bazlı yakalama hatalarını inceleyin. Kabulü tekrar
   kontrol edin ve durdurmayı planlamadan önce fiili kaynakları gözden geçirmek
   için `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` komutunu çalıştırın. Durdurma
   gerektiren bir yerleştirme yine bu durumu bildirecektir.
3. `omnitron --json stack status <project> <stack>` çıktısından mevcut seçimi
   kaydedin ve bir uygulama bakım penceresi üzerinde uzlaşın. Veritabanlarını ve
   diğer yığın konteynerlerini çalışır durumda tutmak için
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`
   çıktısını inceleyin, ardından aynı modu `--review <digest>` ile yürütün. Bu
   işlem uygulamaları durdurur, otomatik devam ettirmeyi devre dışı bırakır ve
   altyapı sahipliği ile seçili sürümü korur. Devam etmeden önce her durdurma
   alındısını onaylayın. `--keep-infrastructure` seçeneğini yalnızca gözden
   geçirilen plan konteyner kaldırmayı içeriyorsa çıkarın. Kurtarma için önceki
   sürümü veya çalışma ağacını erişilebilir tutun.
4. `omnitron stack start <project> <stack> --release <release>` komutunu
   çalıştırın. Uygulama hazırlığını ve kaynağa özgü sağlık kontrollerini
   doğrulayın. Denetleyici kurtarma dahil sonraki sade bir başlatma işlemi aynı
   bildirimi (manifest) seçer. Proje yeniden yüklemeleri fiziksel sürüm girişini
   korur.

Denetleyici, seçili kimliği ve bildirim (manifest) SHA-256 özetini SQLite'ta
saklar. Sahip, tanımları değişirken uygulamaları yalıtılmış (fenced) tutar.
Geçiş sırasında sahip bir onay mesajını (acknowledgement) kaybederse, işlemi
tamamlamak üzere açık bir başlatma komutu vermeden önce yığını inceleyin.
Değişmiş veya eksik sürüm içerikleri başlatmayı engeller.

Denetleyici çökme kurtarmasını test etmeden önce yeni nesil için
`execution.recovery.status` değerinin `ready` olduğunu kontrol edin. Bir
uygulamayı durdurmak veya başlatmak önceki sertifikayı geçersiz kılar. Bir
sonraki sertifikadan önce yaşanacak bir çökme, yerleşik sahibin uygulamalarına
hizmet vermeye devam etmesine ve denetleyicinin (supervisor) uzlaştırma
beklemesine neden olur. Bkz. [Arka uç çökmesi sonrası
kurtarma](./backend-handoff.md#recovery-after-a-backend-crash).

Geri almak (rollback) için etkilenen uygulamaların durduğunu onaylayın ve aynı
başlatma komutunu önceki sürüm kimliğiyle çalıştırın. Orijinal kaynak çalışma
ağacıysa `omnitron stack start <project> <stack> --working-tree` komutunu
kullanın. Bu seçim sonraki yeniden başlatmaları etkiler. Veritabanı
migrasyonları, harici yazmalar ve kesinti sırasında gelen olaylar kendi
uyumluluk ve kurtarma planlarını gerektirir. Kod geri alımı bu verileri geri
yüklemez.

Yerel sabitleme, macOS veya Linux üzerinde bağlı bir bağımsız çalıştırma sahibi
ve derleme zamanında kaydedilmiş Node yürütülebilir dosyası özetini gerektirir.
Başka bir denetleyiciye ait bir tahsis (allocation), sürümünü o denetleyiciden
alır. Değişebilir bir çalışma ağacı statik dizini sunan yerel bir ağ geçidi
(gateway) bu sürüm seçimini kullanamaz. Arşiv dışındaki bir betiğe veya
sembolik bağlantıya dayanan bir uygulamanın sabitlenebilmesi için önce bu
bağımlılığı paketlemesi gerekir.

### Yerel bir yığının uygulamalarını değiştirme {#changing-a-local-stacks-applications}

Yerel bir yığın uygulama eklediğinde veya kaldırdığında aynı sürüm hazırlığını, gözden geçirilmiş durdurmayı ve açık başlatmayı kullanın. Sabitlenmemiş (unpinned) bir geliştirme yığını da kayıtlı yapılandırmasıyla aynı sahip sözleşmesini kullanır. Sahip, `stoppedStackReconciliation@1` bildiriminde bulunmalıdır. CLI `stack prepare-release` ve Console'un sürüm kabulü (release admission), korunan hangi kayıtların sonlandırılacağını gösterir. Daha eski bir sahip, seçilen sürüm değişmeden önce gereken sahip yükseltmesini raporlar.

1. Önceki yapılandırmayı, sürümü ve veri kurtarma planını saklayın. İçe aktarılan uygulamalar için eksiksiz üretici arşivleri de dahil olmak üzere yeni yapılandırmayı ve sürümü hazırlayın. Paylaşılan bir worker'ın betik hash'i tek başına içe aktardığı SDK'yı sabitlemez.
2. **Eski yığının tamamı** için bir durdurma işlemini gözden geçirin ve tamamlayın. Korunan envanteri, hedef yapılandırmadan halihazırda kaldırılmış olan uygulamaları da içerir. Veritabanlarının ve diğer konteynerlerin kalması gerektiğinde `--keep-infrastructure` kullanın.
3. Yeni sürümü açıkça başlatın. Sahip, tam olarak durdurulan nesilleri (generations) doğrular, geçersiz hale gelmiş kaynak izleyicilerini elden çıkarır, korunan tanımları günceller ve hedef grafik dışındaki kayıtları sonlandırır. Ardından normal bağımlılık sıralı başlatmayı kabul eder. Günlükler, yapıtlar (artifacts) ve altyapı korunur.
4. Her uygulamanın gözlemlenen sürümünü ve sağlığını doğrulayın. Bir denetleyici kesintisinden sonra gerçek sahip durumunu inceleyin ve seçilen başlatmayı açıkça yeniden deneyin. Soğuk kurtarma (cold recovery) aynı SQLite seçimini okur. Önyükleme ve otomatik devam ettirme, korunan uygulamaları hiçbir zaman kendi başına kaldırmaz.

Geri alma için geçerli yığını durdurun, önceki yapılandırmayı geri yükleyin ve önceki sürümünü açıkça seçin. Daha önce sonlandırılmış kayıtlar o orijinal mühürlü yapıtlardan oluşturulur. Bayat bir plan, onaylanmamış süreç çıkışı, tamamlanmamış işlem veya başarısız kalıcı yazma geçişi engeller; bu durum başarılı bir kaldırma olarak ele alınmaz.

`stoppedStackReconciliation` bildiren bir alıcıda geri döndürülebilir tek uygulamalı genişletmeler için `omnitron stack check-release` ve `omnitron stack start`, `--infrastructure preserve --add-application <name>` (başlatma bağımlılığı veya migrasyonu olmayan tek bir bağımsız uygulama için) ve temiz bir şekilde geri dönmek üzere `--return-expansion <digest>` (`--deployment-review` ile birlikte) seçeneklerini kabul eder.

Böylece ayrı bir geliştirme yığını HMR sağlarken, paylaşılan hizmetler yığını kendi mühürlü üretici grafiğini korur. Mevcut karma bir yığını bölmek yine de o eski yığına ait tüm uygulamaların gözden geçirilmiş tek bir durdurma işlemini gerektirir. Bu, kalıcı ve genel bir uygulama bazında durdurma veya kaynak seçimi sağlamaz ve etkilediği paylaşılan hizmetler gözden geçirilmeden tüm yığının değiştirilmesini güvenli hale getirmez.

### Geliştirme modu ve seçilen bir sürüm {#development-mode-and-a-selected-release}

Yerel bir yığın kayıtlı çalışma ağacını veya seçilen bir sürümü çalıştırabilir. Yerel bir ana bilgisayar, `cwd` olarak kullanılan bir proje çalışma kopyası (checkout) ve `watch: true`, çalışan kodun o çalışma kopyasından geldiği anlamına gelmez. Her uygulamanın gözlemlenen sürüm kimliğini ve giriş noktasını inceleyin. Paketlenmiş statik bir web sunucusu Vite çalıştırmaz veya HMR sağlamaz; çalışma kopyasını düzenlemek o sunucuyu güncelleyemez.

Geçerli kalıcı seçim **yığının tamamı** için geçerlidir. `stack start --working-tree`, tüm uygulamaları için sonraki başlatmaları değiştirir ve o yığının gözden geçirilmiş bir durdurma işlemini gerektirir. `project reread` seçilen bir sürümü korur. Şu anda çalışma ağacı ile sürüm kodu arasında uygulama bazında kalıcı bir geçiş yoktur. Bunu simüle etmek için kurulu bir yükü (payload) değiştirmeyin veya bir sahip girdisini özel olarak yeniden tanımlamayın: bu, seçimi atlar ve kurtarma sırasında kaybolabilir.

Güvenilir bir uygulama bazında geçiş; başlatma, yeniden okuma ve tanılama aşamalarında aynı kalıcı kaynak seçimini ve yalnızca seçilen uygulamalara kapsamı daraltılmış bir sahip geçişini gerektirir. Diğer süreç kimliklerini korumalı, bir denetleyici kesintisinden sağ çıkmalı ve geri alma için önceki kaynağı saklamalıdır. Bu sözleşme uygulanıp doğrulanana (qualified) kadar, paylaşılan bilimsel veya üretim hizmetleri içeren bir yığın bir önyüz (frontend) düzeltmesi olarak geliştirme moduna geçirilmemelidir.

### Başka bir projeden bir uygulama kullanma {#use-an-application-from-another-project}

Bir tüketici, bağımsız olarak derlenmiş bir üretici sürümünden tek bir uygulamayı sabitleyebilir. Üretici sürümü denetleyici sürüm deposunda zaten mevcut olmalıdır. Kimliğini ve tam `manifestSha256` değerini `omnitron --json release show <release-id>` ile alın; Console aynı özeti **Releases → Built with → Manifest SHA-256** altında gösterir. Her iki değeri de tüketici yapılandırmasına kaydedin:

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

Tüketiciyi olağan `omnitron release build` komutuyla derleyin. Bu komut üretici kapılarını (gates), arşiv boyutunu ve özetini, dondurulmuş girişi, paket kaynağını ve yürütme hedefini denetler. Bu kayıtlar olmadan eski bir arşiv içe aktarılamaz. Bir tüketici takma adı (alias), uygulamanın kendi yığınındaki adını değiştirir; arşivi yeniden derlemez veya üreticinin SDK'sını değiştirmez. Tüketici tam üretici bildirim baytlarını ve arşivini taşır; dolayısıyla bağımsız üretici sürümü daha sonra depodan kaldırılsa bile kendi kendine yeterli kalır. İç içe aktarmalar (nested imports) her üretici referansını ve bağımsız kapı sonuçlarını korur.

**Releases → Artifacts** bölümünde bir uygulamanın kaynağını genişleterek üretici deposunu ve commit'ini, SDK commit'ini, hedefini ve bildirim zincirini görün. CLI metin ve JSON çıktıları aynı uygulama bazında kökeni gösterir. Tüketicinin en üst düzey kaynak alanları hala kendi derlemesini tanımlar. Bunlar kaydedilmiş derleme girdileridir; geçerli başlatma gözlemleri **Deployment state** içinde kalır.

İçe aktarılan uygulamalar şu anda doğrulanmış **yerel** sürüm kurulumunu kullanır. Tüketici sürümünü yukarıda açıklandığı gibi hazırlayın ve seçin. Üreticinin Node çalıştırılabilir dosyası, ABI'si ve platformu yerel yürütme sahibiyle eşleşmelidir; kendi bağdaştırıcısı ve bağımlılıkları arşiv içinde kalmalıdır. Varsayılan çalışma dizini kurulu pakettir. Açık bir `cwd` harici değiştirilebilir verileri adlandırabilir, ancak bir geliştirme çalışma kopyasından çalışma zamanı kodunu veya bağımlılıklarını yeniden devreye sokmamalıdır. Bir `releaseFrom` girdisi ayrıca `bootstrap`, `script`, `releaseEntry`, `releaseRoot` değerlerini geçersiz kılamaz veya bir izleyiciyi etkinleştiremez.

Hazırlık, üretici önyüklemesini (bootstrap) yürütmeden kodu doğrular. Ön koşul ve topoloji ayrıntıları, bildirim normal uygulama yaşam döngüsü aracılığıyla kullanılabilir olana kadar bilinmez kalır; çözümlenmemiş bir içe aktarma açıkça raporlanır. Seçilen bir sürümü değiştirirken, migrasyon denetimleri gerçek üretici paketini ve mevcut migrasyon dosyalarını karşılaştırır. Eksik önceki köken bilgisi veya değiştirilmiş uygulanmış migrasyonlar güncellemeyi engeller.

İçe aktarılan bir uygulamanın uzak dağıtımı, sağlama (provisioning) veya kayıt değişikliklerinden önce reddedilir. Üretici tarafından yakalanmış dağıtım bildirimleri ve uyumlu bir uzak sahip gerektirir; yerel bir içe aktarma bu yetenekleri kazandırmaz. Daha eski yerel sahipler doğrulanmış paketi çalıştırırken hiçbir başlatma makbuzu raporlamayabilir. Seçilen sürüm ve incelenen dosyalar yararlı kanıtlar olmaya devam eder, ancak hiçbiri onaylanmış geçerli bir süreç kimliği olarak sunulmaz.

### Yerel bir Docker hizmetinde bir sürüm yapıtı bağlama {#mount-a-release-artifact-in-a-local-docker-service}

Bir ağ geçidi (gateway) gibi bir hizmetin bir uygulama yapıtında gönderilen dosyalara ihtiyacı olduğunda `infrastructure.artifactVolumes` kullanın. Örneğin bir ağ geçidi, `web` adlı sabitlenmiş bir uygulamanın `dist/public` dizinini sunabilir:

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

`apps` içinde `web` uygulamasını bildirin. Ağ geçidi dosyalarını sunduğunda ve yığın hiçbir web süreci başlatmamalıysa `enabled: false` ayarlayın. Sürüm oluşturucu referans verilen yapıtı dahil eder, bağlama (mount) bildirimini denetler ve bildirilen tüm migrasyon programlarını kaydeder. İlk tüketici sürümünü derlemek için çalışan bir yığın veya mevcut bir tüketici kurulumu gerekmez.

Yığını başlatmadan önce tüketici sürümünü hazırlayın ve seçin. Omnitron kurulu yükü doğrular ve dizinini `target` konumuna salt okunur olarak bağlar. CLI ve Console'daki yığın tanılaması, hala seçim bekleyen uygulamayı, hizmeti ve hedefi adlandırır. Topoloji, yapıtı kurulmadan önce bildirilen hizmeti gösterebilir.

### Yürütülen uygulamanın kökenini okuma {#read-the-executing-applications-origin}

Paketlenmiş bir uygulama, kalıcı çıktısını başlatılması için kabul edilen baytlarla ilişkilendirmek üzere genel `@omnitron-dev/omnitron/runtime` giriş noktasını kullanabilir. Normal Omnitron önyüklemesi, istekli (eager) sağlayıcılar başlatılmadan önce Titan bağımlılık enjeksiyonu aracılığıyla `RUNTIME_CONTEXT` sağlar. Bu, Titan'ın kendisine Omnitron bağımlılığı eklemez.

`InstalledRuntimeContext` iki açık duruma sahiptir:

| Durum | Anlamı | Uygulama davranışı |
| --- | --- | --- |
| `verified` | Derlenen giriş, kurulu yük, SDK bağlaması, Node çalıştırılabilir dosyası ve izin verilen seçenekler özel kurulum makbuzuyla eşleşir. | Üretici ve tüketici kimliğini yeni çıktıyla birlikte kaydedin. |
| `unavailable` | Geliştirme veya eski bir kurulumda uyumlu bir köken sözleşmesi yoktur. | Bilinmeyen kökeni raporlayın veya bunu gerektiren bir işlemi reddedin. |

Hatalı biçimlendirilmiş meta veriler, değiştirilmiş bir yük veya uyumsuz bir çalışma zamanı `RuntimeOriginVerificationError` fırlatır. Bu hatalar hiçbir zaman kullanılamayan (`unavailable`) bir bağlama dönüşmez. Doğrulanmış önyükleme alt süreçleri, derlenmiş modülleri aynı denetlenmiş kurulumdan yüklemelidir. Çalışma ağacı geliştirmesi olağan yükleme yolunu korur.

Doğrulanmış bağlam `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` ve `observedAt` alanlarını içerir. İçe aktarılan yapıtlar orijinal üreticinin sürümünü, bildirimini, arşivini, proje commit'ini ve SDK commit'ini korur. Tüketici, seçilen sürümü ve uygulama takma adını ayrı olarak kaydeder. Yerel hazırlık ve uzak makbuz oluşturma aynı köken eşlemesini kullanır. Uyumlu bir sahip bir tüketici bağlamasını doğruladığında CLI ve Console, uygulamalarını o seçilen sürüm altında gruplar ve genişletilmiş kanıtlarda her orijinal üreticiyi korur. Bu nedenle bir tüketici sürümü içindeki farklı üreticiler çakışan dağıtımlarla karıştırılmaz. Eksik veya hatalı biçimlendirilmiş tüketici kanıtları hiçbir zaman onaylanmış bir seçime dönüşmez; eski başlatma makbuzları orijinal anlamlarını korur.
Uzak içe aktarmalar yukarıda açıklanan dağıtım kısıtlamalarına tabi olmaya devam eder.

`ownerAttestation` açıkça `null` değerindedir: başlatma yükü doğrulaması, bir süreç sahibi başlatma makbuzu veya çalışan belleğin sürekli doğrulaması değildir. Daha eski bir sahip, başlatma kimliği raporlanmadan uygulamayı yürütebilir. Uygulama SDK'sı desteklenmeyen sahip yetenekleri ekleyemez.

Bağımsız derlenmiş bir betik için işe başlamadan önce `verifyInstalledRuntime(new URL(import.meta.url))` çağrısı yapın. Bu, gerçek betik girişini doğrular; ortam değişkenleri, bir kaynak çalışma kopyasının Git HEAD'i ve bir paket sürümü bunun yerine geçmez. Tarayıcı DTO'ları, dosya sistemi veya süreç API'lerini içe aktarmadan `@omnitron-dev/omnitron/runtime/identity` içinden `ArtifactIdentity`, `assertArtifactIdentity` ve `parseArtifactIdentity` öğelerini kullanabilir. Ayrıştırma altı kimlik alanını doğrular; bir yapıtı kabul etmez veya bir çağırıcının doğru meta veri sağladığını kanıtlamaz.

Bir veri toplayıcı için, harici bir akışı açmadan önce bu bağlamla bir veri alma (ingestion) oturumunu kesinleştirin ve bu oturum kimliğini alt akış (downstream) işleme boyunca koruyun. Geçmiş satırları veya başka bir üreticinin mesajlarını geçerli toplayıcının (aggregator) çalışma zamanıyla yeniden etiketlemeyin. Eksik geçmiş kanıtlarını açıkça belirtmeye devam edin.

### Projeye özgü bir sürüm paketleme {#package-a-project-specific-release}

Bir proje kendi imzalı bildirimini veya yerel (native) yapıtlarını eklediğinde arayüzsüz (headless) `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın. Onaylanmış dosyalarla yeni bir hazırlama (staging) dizini doldurun, ardından bildiriminizi eklemeden önce hash değerlerini oluşturun.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sembolik bağlantıları (symlinks) reddeder. Arşiv yazıcı ayrıca bağımlılık grafikleri için dahili göreli bağlantıları destekler, girdileri sıralar, çalıştırılabilir bitleri korur ve dosya sistemi zaman damgalarını kaldırır. Özel oluşturma (exclusive creation), iki oluşturucu aynı anda bitirdiğinde mevcut bir sürümü korur.

## Derleme ve inceleme {#build-and-inspect}

Projeyi kaydedin ve `pnpm-lock.yaml` dosyasını commit edin. Seçilen proje
commit'i, denetleyicinin framework'ü nasıl edineceğini belirler.

- **Paket kayıt defteri.** Çalışma alanı içe aktarıcılarından (workspace importer)
  birinde `@omnitron-dev/omnitron` bildirimini yapın. Denetleyici projenin kayıt
  defteri yapılandırmasını çözer, orijinal arşivleri kilit dosyasındaki SHA-512
  özetleriyle (digest) karşılaştırır, ortak kaynak commit'lerini doğrular ve
  kurulu paket dosyalarını denetler. Yanında ayrı bir Omnitron çalışma kopyası
  (checkout) bulunması gerekmez. Arşivlerin tam bir `gitHead` içermesi gerekir;
  bu kanıta sahip olmayan eski paketler framework commit'ini doğrulayamaz.
  Kayıt defteri kimlik bilgileri sürüm manifestine değil, paket yöneticisi
  yapılandırmasına aittir.
- **Commit edilmiş framework arşivleri.** Bir çalışma alanı, yerel framework
  tarball dosyalarını Git'e sabitleyebilir. `--omni-commit <sha>` ile tam kaynak
  commit'ini belirtin. Sürüm derleyicisi bu commit'i seçilen kaynaktan bağımsız
  olarak derler, paket içeriklerini arşivlerle karşılaştırır, kilit dosyasındaki
  SHA-512 özetlerini kontrol eder ve kurulu paket dosyalarını doğrular. Hiçbir
  barındırma sağlayıcısı veya dal (branch) adı zorunlu değildir. Tüketici proje
  tarafından yazılmış bir manifest tek başına paket kökenini kanıtlayamaz.
- **Bağlı çalışma kopyası.** Framework geliştirme için çalışma alanı
  bağlantılarını tek bir Omnitron çalışma kopyasına yönlendirin. Denetleyici,
  bağlı paketleri bu kopyanın temiz bir klonundan derler. Bağlı ve kayıt defteri
  kaynaklı framework paketlerini karıştırmak derlemenin başarısız olmasına yol
  açar.

### Derleme sonucunu okuma {#read-the-build-result}

Saklanan bir manifest paketlemenin tamamlandığı anlamına gelir; sürümün
denetimlerinden geçtiği anlamına gelmez. CLI ve Console, kaydedilmiş aynı kapı
(gate) ve çıktı (artifact) sonuçlarını yorumlar. `release build` yalnızca
kaydedilen tüm denetimler geçtiğinde ve hiçbir çıktı başarısız olmadığında
**0**, başarısız bir denetim veya çıktı durumunda **1**, denetimler mevcut
olmadığında veya tamamlanmadığında ise (`--skip-gates`, zaman aşımları ve
sonlandırılan denetimler dahil) **2** çıkış koduyla sonlanır. Bir başarısızlık
durumu, tamamlanmamış denetimlere göre önceliklidir. Sinyaller ve daha erken
aşamadaki derleme istisnaları kendi olağan sıfır dışı çıkış kodlarını korur.

Console başarısız bir derlemeyi başarısız olarak işaretler, ilgili kapı veya
çıktı nedenini gösterir ve tanılama amacıyla sürüm kimliğini, manifesti,
günlükleri ve tekil sonuçları saklar. Başarılı derleme denetimleri dağıtım
izni vermez: sürüm seçilirken hedef, kaynak, çalışma zamanı, rol ve yaşam
döngüsü kabul (admission) kontrolleri yine de çalıştırılır.

### SDK kaynağı seçme {#choose-an-sdk-source}

Depo konumu ve güven ayrı konulardır. Omnitron, kaynak geçmişini incelemek
için bir barındırma sağlayıcısının API'si yerine Git'i kullanır. GitHub, GitLab,
özel sunucular, yansılar (mirror) ve yerel depolar aynı sözleşmeyi kullanır.
Resmi paketin deposu, üstverileri (metadata) tarafından sağlanan bir
varsayılandır; bir platform zorunluluğu değildir.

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

`repository`, asıl SDK kaynağını seçer. `ref` isteğe bağlıdır: tam bir
`refs/heads/...` değeri ilgili commit'in o dala ait olmasını zorunlu kılar;
tam bir `refs/tags/...` değeri ise o etiketle eşleşmesini gerektirir.
Belirtilmemesi `main` anlamına gelmez. Yapılandırma, seçilen proje
commit'inden okunur. Seçim tek bir sırayı izler: derleme geçersiz kılması
(override), commit edilmiş `omnitron.framework` ve ardından kilitli framework
paketinin depo üstverisi. Depo üstverisi olmayan eski paketler, derleyici
paketinin bildirilmiş deposunu kullanır. Bağlı geliştirme modunda, açıkça başka
bir kaynak seçilmedikçe bağlı çalışma kopyası kullanılır. Geçersiz bir açık
yapılandırma, sessizce başka bir kaynak seçmek yerine başarısız olur.

Derleme başına bilinçli olarak yapılan bir geçersiz kılma bu seçimin yerini
alır:

Console veya RPC üzerinden başka bir SDK deposu seçmek ya da boş olmayan
herhangi bir ortam değişkeni geçersiz kılması sağlamak, derleme başlamadan
önce geçerli bir yönetici oturumu ve kalıcı bir denetim amacı (audit intent)
gerektirir. Git, paket yöneticileri veya yorumlayıcılar için kaynak betikleri ve
ortam ayarları, denetleyicinin işletim sistemi kullanıcısı olarak kod
çalıştırabilir. Denetim kaydı ortam değişkenlerinin adlarını kaydeder,
değerlerini asla kaydetmez. Boş bir ortam nesnesi bir geçersiz kılma sayılmaz.
Operatörler, commit edilmiş kaynak ayarlarını ve mevcut denetleyici ortamını
kullanarak kayıtlı projeleri derlemeye devam edebilir. Yerel CLI, komutu
çağıran işletim sistemi kullanıcısının mevcut erişim yetkileriyle çalışır; ortam
doğrulaması yine de uygulanır.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Entegrasyonlar ve tarayıcı formları aynı isteği
`@omnitron-dev/omnitron/release-source` içindeki saf `parseFrameworkSource`
fonksiyonuyla doğrulayabilir. Bu fonksiyon `FrameworkSource` sözleşmesini
döndürür; bilinmeyen alanları, belirsiz ref değerlerini ve kimlik bilgilerini
reddeder; kod çekmez veya derleme izni vermez.

Console derleme iletişim kutusu aynı seçenekleri **SDK source** altında sunar.
Olağan derlemeler ek alan gerektirmez. CLI ve Console, derleme ilerlemesinde
seçilen depoyu, ref değerini ve tam commit'i raporlar. Geçersiz kılmalar derleme
isteğiyle birlikte kaydedilir ve oluşan manifest çözümlenen depoyu, tam
commit'i ve gerekli ref değerlerini saklar. Console, geçerli yönetici erişimi
olmadığında veya eski bir denetleyici destek bildirmediğinde geçersiz kılmaları
devre dışı bırakır; bu denetleyiciler önceki kaynak seçimi davranışlarını korur.
Kimlik bilgileri Git'in SSH aracısında (agent) veya kimlik bilgisi yardımcısında
(credential helper) kalmalıdır; parola veya HTTP belirteci (token) içeren
URL'ler istek günlüğe kaydedilmeden önce reddedilir.

Kayıt defteri indirmeleri pnpm'in kendi yapılandırmasını, kimlik doğrulamasını
ve HTTP istemcisini kullanır. Temiz seçilmiş çalışma alanı
`pnpm-workspace.yaml` ve `.npmrc` dosyalarını sağlar; kullanıcı yapılandırması
ise yalnızca kullanıcıya özel `tokenHelper` komutları dahil kimlik bilgilerini
sağlar. Kapsam (scope) kayıt defterleri, TLS ve vekil sunucu (proxy) seçenekleri,
dondurulmuş kurulumla (frozen install) aynı öncelik sırasını izler. İndirme
doğrulaması asla paket yaşam döngüsü veya `.pnpmfile` kancalarını (hook)
çalıştırmaz. İçeriklerin paket kimliğini kanıtlayabilmesi için orijinal
sıkıştırılmış baytların commit edilmiş SHA-512 özetiyle eşleşmesi gerekir.

Denetleyiciyi `GIT_DIR` veya `GIT_OBJECT_DIRECTORY` gibi Git depo/nesne
yönlendirmeleri içermeyen olağan bir ortamda çalıştırın. Kaynak doğrulaması,
hangi deponun incelendiğini değiştirebildikleri için bu geçersiz kılmaları
reddeder. Sürüm yürütücüsü mevcut ortam anahtarlarını devralır. Bir anahtarın
kaldırılmasını gerektiren dahili bir kayıt defteri isteği, bir işçi (worker)
başlatılmadan önce reddedilir; kısmi bir ortam, yalıtılmış bir süreç ortamı
olarak kabul edilmez. Git kimlik bilgisi yardımcıları ve SSH yapılandırması
kullanılabilir durumda kalır.

### Yerel kaynaklardan derleme {#build-from-local-sources}

Kayıtlı projenin yerel Git çalışma kopyası seçilen commit'ini sağlar; bu yerel
girdileri klonlamak için erişilebilir bir proje barındırma hizmeti gerekmez.
Commit'i yalnızca derleme makinesinde bulunduğunda açıkça yerel bir SDK deposu
kullanın:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Derleyici yine de temiz klonlar oluşturur, dondurulmuş kurulumu ve bildirilen
kapıları çalıştırır ve arşiv içeriklerini doğrular. Hazırlanmış bağımlılıklar
veya erişilebilir bir kayıt defteri gereklidir; yerel Git seçmek eksik
paketleri kullanılabilir hale getirmez. Tamamen çevrimdışı bir derleme için önce
bu bağımlılıkları ve tüm kapı test verilerini (fixture) hazırlayın.

Kaynak yayımlama durumu, derleme zamanında yapılan ayrı bir gözlemdir. Yerel
bir depo, uzaktan yayımlanmış olmadan da geçerli bir derleme girdisi olabilir.
Bir ağ hatası veya erişilemeyen commit geçmişi, bir commit'in yayımlanmamış
olduğunun kanıtı değil, **doğrulanmamış** olduğunun göstergesidir. Önbelleğe
alınmış uzak izleme dalları (remote-tracking branch) tek başına yayımlanmayı
kanıtlamaz. Yığının `release.requireOnRemote` ilkesi, dağıtım için onaylanmış
uzak yayımlamanın zorunlu olup olmadığına karar verir. Belirtilmediğinde veya
`false` olduğunda yayımlama bir ön koşul değildir; ancak bir sürüm yine de diğer
tüm gereksinimleri karşılamalıdır. Açıkça belirtilen `true` değeri, içe
aktarılan üreticiler dahil olmak üzere zorunlu tutulur. Kaynak geçersiz kılmaları
kapıları, sağlama toplamı (checksum) kontrollerini veya bu ilkeyi atlamaz. Bu
durumlar bir uygulamanın nerede çalıştığını asla göstermez. Çevrimdışı kullanım
ayrıca seçilen kaynakların, bağımlılıkların ve bildirilen kapıların o ortamda
bulunmasını gerektirir.

Console'da **Releases → Built with** bölümü ve `omnitron release show` CLI
komutu framework kaynağını ve paket sayısını gösterir. Kaydedilen npm
sürümlerini ve bütünlük özetlerini incelemek için CLI'da `--json` seçeneğini
kullanın. Uzak bir yığında, kayıt defteri kaynaklı bir sürüm doğrulanmış bir
yürütme sahibi (execution owner) ve uyumlu bir Node hedefi gerektirir. Uygulama
SDK'sı, üretici tarafından belirlenen tam paketlenmiş bağımlılık grafiği olarak
kalır; yürütme sahibinin SDK commit'ini paylaşması gerekmez. Yalnızca arka uç
(backend) yükseltmesi yapmak, uygulamaların sorumluluğunu daha eski bir yürütme
sahibinde bırakabilir.

Sürüm kabulü (release admission), yerel (native) kanıtları kurulumla aynı
kayıtlı SSH kimlik bilgileri, ana bilgisayar doğrulaması ve özel Netron uç
noktası üzerinden alır. Uyumluluğu herkese açık daemon sürümünden çıkarmaz ve
bir uygulamanın denetleyicinin SDK'sını kullanmasını zorunlu kılmaz. Mevcut uzak
yönetilen sahip yoklaması (managed-owner probe) Linux systemd kurulumlarını
destekler; yerel kurulum ise yerel ana bilgisayardaki yerleşik yürütme sahibini
ve yerel çalıştırılabilir dosyayı doğrular. Değiştirilmiş bir sahip veya
denetleyici yetkisi bu kanıtı geçersiz kılar. Erişilemeyen bir yürütme sahibi,
eksik bir hedef veya bağlı (coupled) bir daemon, herhangi bir geçiş veya
uygulama yeniden başlatma işleminden önce reddedilmeye yol açar. Belirtilen
koşulu düzeltin ve sürüm denetimini tekrarlayın; bir derleme damgasını
(build stamp) değiştirmek uyumluluğu sağlamaz.

Bir derlemeyi yeniden üretmek için `--project-commit` değerini sabitleyin.
Bağlı kaynaklar için `--omni-commit` bir revizyon seçer. Kayıt defteri paketleri
içinse arşivleri tarafından zaten sabitlenmiş olan tam commit'i kontrol eder.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>`, o yığının ağ geçidi (gateway) ortamı için statik paketi
(bundle) dahil eder. Dağıtım, bir derlemeyi doğrudan bağlayan (mount) eski ağ
geçitleri dahil olmak üzere çalışan ve durdurulmuş ağ geçitleri tarafından
bağlanan derleme dizinlerini korur. Eksik bir `current-<project>-<stack>`
bağlantısı başka bir derlemeyi işaret etmez: orijinal bağlama noktası saklama
temizliğinden korunmaya devam eder. Daha yeni bir derleme yayımlandığında mevcut
tarayıcı sekmeleri içerik özetli (content-hashed) varlıklarına erişimi
sürdürür.

`--keep-source`, başarılı derleme sonrasında derleme klonlarını saklar.
`--skip-gates`, kapıları çalıştırılmamış olarak kaydeder; bu kapıları gerektiren
bir yığın için uygun doğrulanmış bir sürüm üretmez.

Çalışma alanının mevcut denetimlerini sürüm kapıları olarak çalıştırmak için
betik adlarını çalışma alanının `package.json` dosyasında bildirin. Örneğin,
her iki betik de mevcut olduğunda
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
ayarını yapın. Her biri, kapı başına belirlenen bir süre sınırı ile sırayla
`pnpm run` üzerinden çalıştırılır (`1..1440` tam dakika; listelenmeyen kapılar
varsayılan olarak `120` dakikadır ve her `GateOutcome` kaydı `timeoutMs`
bilgisini tutar). Bilinmeyen kapı adları veya aralık dışındaki zaman aşımları
hem önizlemeyi hem de derlemeyi başarısız kılar ve derleyici her kapıdan önce
Git'e sabitlenmiş kapı ilkesini ve betik gövdelerini yeniden doğrular. Başarısız
olan veya kesintiye uğrayan bir betik, kendisinden sonraki her kapıyı `not-run`
olarak işaretli bırakır. Çalışma alanı başına yalnızca bir kapı tanımı
kullanın. Hem bu listeyi (veya `gateTimeoutMinutes` ayarını) hem de
`scripts/gates.mjs` dosyasını sağlayan bir proje doğrulamadan geçemez.

Dağıtımdan önce kapı sonuçlarını ve çıktı listesini okuyun. Manifest neyin
derlendiğini açıklar; daemon'ın denetim izi (audit trail) ise bir yığının hangi
sürümü aldığını açıklar.

## Nelerin derlendiğini ve nelerin çalıştığını anlayın {#understand-what-is-built-and-what-is-running}

Bir proje birden fazla yığına (stack) sahip olabilir. Bir sürüm (release), birkaç yığına dağıtılabilen depolanmış bir derlemedir; sürümü derlemek veya indirmek herhangi bir uygulamayı başlatmaz. Bu gözlemleri birbirinden ayrı tutun:

| Kanıt | Neyi doğrular |
| --- | --- |
| Sürüm manifesti | Kaynak commit'leri, derleme kapıları (build gate) ve paketlenmiş artifact'lar |
| Güncel yığın envanteri | Gözlemlenen süreç durumu, uygulama sayıları ve düğüm erişilebilirliği |
| Son kaydedilen dağıtım | İlgili yığın için en son `stack.start` denetim kaydı |
| Onaylama (Attestation) | Probların hangi yığın üzerinde, ne zaman ve neyi ölçtüğü |
| Git yayınlama anlık görüntüsü | Derleme sırasında kaydedilen kaynak yayınlama sonucu; yeni derlemeler bildirilen origin'i sorgular |

Console içinde projeyi seçin ve **Releases** bölümünü açın. **Deployment state**, projenin yığınlarını, yerleşimini, çalışan/yapılandırılmış uygulama sayılarını ve son kaydedilen dağıtımı listeler. Aynı görünüm sürüm ve yığın ayrıntılarında da yer alır. Yığın ve sürüm bağlantıları bu görünümleri birbirine bağlar. Artifact listesi, seçili proje filtresi kapsamında denetleyici (controller) üzerindeki depolamayı sayar; aktif dağıtımların sayısını göstermez. **High host load**, kontroller tamamlandığında bir derleme ana bilgisayarının beş dakikalık yük ortalamasının CPU çekirdek sayısının üzerinde olduğunu kaydeder; kapı sonuçları ayrı tutulur.

Örneğin `dev: stopped, Apps 0/6` ve `test: running, Apps 6/6`, yalnızca uzak yığının çalıştığı iki yapılandırılmış yığını tanımlar. `test` yanında görünen geçmiş bir sürüm, daha sonraki güncellemelerden sonra bu süreçlerin hâlâ o derlemeyi kullandığını kanıtlamaz. Güncel süreç sahipleri (owner) doğrulanmış başlatma makbuzları (launch receipt) bildirir: sürüm kimliği, özgün manifest SHA-256 değeri, artifact SHA-256 değeri, başlatma kimliği (launch ID) ve doğrulama zamanı her süreç gözlemiyle birlikte taşınır. Console, yalnızca gözlemlenen tüm çalışan uygulamalar eksiksiz ve tutarlı başlatma kanıtına sahip olduğunda **Launch release verified** durumunu gösterir. Eksik eşler (peer), eski sürümlü süreç sahipleri, çakışan manifestler ve karma sürümler açıkça belirtilmeye devam eder. Bir makbuz, başlatma sırasında kabul edilen artifact'ı tanımlar; belleğe zaten yüklenmiş olan kodu sürekli olarak denetlemez. Başlatma kimliğini asla son denetim kaydından, bir dizin adından veya derleme önbelleği işaretçisinden çıkarmayın. Erişilemeyen bir düğüm veya başarısız bir envanter isteği, durdurulmuş veya boş olarak değil, bilinmeyen olarak kalır. Başlatma makbuzları düğüme, süreç sahibine ve yerel dosya sistemine güvenir; ele geçirilmiş bir ana bilgisayara veya aynı işletim sistemi kullanıcısı ayrıcalıklarına sahip başka bir sürece karşı imzalanmış uzak onaylamalar (attestation) değildir.

Süreç sahibi ayrıca, makbuzundaki `launchId` değerinden bağımsız olarak uygulamanın güncel `generation` bilgisini de bildirir. Ortak okuyucu, süreç sahibi bir generation sağladığında bunların eşleşmesini gerektirir. Bu durum iş parçacığı worker'larını (thread worker), süreç havuzlarını ve tek bir ana PID'si olmayan yalnızca worker tabanlı uygulamaları kapsar; `pid: null` böyle bir uygulamanın durduğu anlamına gelmez. Bir alt sürecin yenilenmesi mevcut makbuzu geçersiz kılar. Kurulu uygulamalar için otomatik yenileme, yeni süreç başlatılmadan (spawn) önce özgün çalıştırılabilir dosya ve yükleyici ortamı (loader-environment) doğrulamasını tekrarlar. Üyelik durumu oturduğunda, süreç sahibi kurulu sürümü yeniden kontrol eder ve yalnızca o kontrol boyunca gözlemlenen kesin ve canlı gözetmen (supervisor) alt süreçleri ile havuz worker'larını onaylar. Değiştirilmiş bir dosya, başarısız kabul, eksik bir worker veya eşzamanlı durdurma durumunda neden açıkça **unreported** olarak kalır. Dolayısıyla normal worker geri dönüşümü (recycling), uygulamanın tamamını yeniden başlatmadan yeniden doğrulanmış bir makbuz kazanabilir. Kısmen tamamlanmış bir yeniden boyutlandırma gerçek üyeleri doğrulayabilir; hazır olma durumu (readiness) ile istenen worker sayısı ayrı gözlemler olarak kalır.

Bayatlamış veya hatalı biçimlendirilmiş bir generation değeri, pozitif bir PID ile kurtarılamaz. Generation bilgisi olmayan eski süreç sahipleri PID tabanlı okumalarını korur; ana PID'si olmayan uygulamalar ise güncel bir süreç sahibi başlatmalarını gözlemleyebilene kadar **unreported** kalır. Tek başına bir arka uç (backend) güncellemesi bu eksik kanıtı üretemez. Dağıtık yığınlarda her fiziksel kopya (replica) kendi generation ve makbuzunu taşır; toplu (aggregate) bir satır hiçbir zaman erişilemeyen bir kopyanın yerine geçmez.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Bu salt okunur komut, Console ile aynı modeli kullanır. Çıkış kodu `0`, mevcut gözlemlerin raporu çözümlediği anlamına gelir; `2`, bildirilmemiş bir güncel sürüm veya erişilemeyen geçmiş/envanter dahil olmak üzere eksik kanıt anlamına gelir; `1` ise komut başarısızlığı demektir. JSON çıktısı `inventory`, `history` ve yığın başına `runningRelease` alanlarını ayırır. Eski `list` ve `show` JSON çıktıları uyumluluk için `deployedOn` alanını korur ve anlamını `deploymentEvidence: "audit-history"` ile belirtir.

Başlatma kanıtı eksik olduğunda veya bir kurulum değişmiş olabileceğinde, yığının Deployment state satırındaki **Inspect installed files** seçeneğini ya da CLI'da `--inspect-installed` bayrağını kullanın. Bu, görüntüleyicilerin (viewer) kullanımına açık, açıkça tetiklenen salt okunur bir işlemdir; durum yoklaması (polling) sırasında asla çalışmaz ve uygulamaları hiçbir zaman yeniden başlatmaz. Düğüm, okuma işlemini sürece, başlangıç zamanına ve giriş noktasına ait güncel süreç sahibi gözlemlerine bağlar; ardından saklanan arşivlerin ve güncel önyükleme (bootstrap) dosyasının özetini (hash) hesaplar. Denetleyici, arşiv SHA-256 özetini **ve bayt sayısını** eşleşen her proje manifestiyle karşılaştırır.

Sonuç, korunan bir temel sürümü kurulu değişikliklerden ayırır. Değiştirilmiş bir bootstrap veya farklı bildirilen bir framework derlemesi **modified** olarak işaretlenir. Yeniden kullanılan artifact'lar birden fazla sürümle eşleşebilir: tüm adaylar belirsiz (ambiguous) olarak görünür kalır. Eşleşen bir bootstrap yalnızca kısmi bir kurulum kontrolüdür; diğer dosyalar ve belleğe yüklenmiş kod henüz kanıtlanmış değildir. Disk gözlemleri asla başlatma makbuzu oluşturmaz. Eksik arşivler, desteklenmeyen düğüm arka uçları, erişilemeyen derleme damgaları, katalog hataları ve inceleme sırasındaki değişiklikler yanlış bir eşleşmeye dönüşmek yerine açıkça bildirilir. JSON, `runningRelease` alanını değiştirmeden ayrı bir `installed` koleksiyonu ekler; değişiklikler, belirsizlik veya eksik inceleme de `2` çıkış koduyla sonlanır.

İnceleme sınırlandırılmıştır: düğüm başına bir tarama, en fazla 32 uygulama tutamacı (handle), kurulum başına sekiz arşiv, arşiv başına 512 MiB ve düğüm başına 2 GiB arşiv girdisi. Arşiv alt süreçlerinin on saniyelik süre sınırı ve sınırlı çıktısı vardır; düğümün disk çalışması 45 saniyelik süre sınırına tabidir. Bir yığın, dört eşzamanlı istekle en fazla 16 düğümü inceler ve zaman bütçesi nedeniyle dışlanan düğümleri raporlar. Daha büyük kurulumlar veya eksik kaynaklar için ayrı bir bütünlük incelemesi gerekir. Görüntüleyiciden hiçbir dosya yolu, ortam değişkeni veya arşiv içeriği kabul edilmez.

Tarafsız **History: test** etiketi, kaydedilmiş bir dağıtım anlamına gelir. **Git: publication recorded**, manifestin olumlu bir kaynak yayınlama sonucu kaydettiği anlamına gelir. **Git: unpublished source**, açıkça yerel bir kaynak dahil olmak üzere olumsuz bir sonuç kaydettiği anlamına gelir. **Git: unverified**, derleyicinin yayınlama durumunu doğrulayamadığı anlamına gelir. Bu etiketler kaynak kanıtını tanımlar; localhost üzerinde çalıştırmayı, artifact deposuna yükleme durumunu veya bir Git sunucusunun o anki erişilebilirliğini ifade etmez.

Yeni derlemeler, bildirilen origin'in güncel dallarını ve etiketlerini sorgular. Önbelleğe alınmış uzak referanslar (remote ref) tek başına yayınlamayı kanıtlayamaz. Eski manifestler, kendi derleyicilerinin yaptığı daha zayıf uzak izleme (remote-tracking) gözlemini korur; Console'u yükseltmek bu makbuzları güçlendirmez veya yeniden yazmaz. Yeni gözlemi elde etmek için yeniden derleyin. Mevcut `requireOnRemote` yığın politikası kaydedilen sonucu değerlendirmeye devam eder; böylece bir yükseltme işlemi sabitlenmiş sürümleri veya geri almayı (rollback) sessizce geçersiz kılmaz.

İçe aktarılan yapılandırmalar kendi çalışma zamanı ad alanlarını (namespace) korur. Dağıtım durumu bu ad alanını kanonik proje/yığın ile birleştirir ve en yeni kaydı seçer. Çakışan kayıtlar veya geçersiz zaman damgaları açık bir belirsizlik olarak kalır; ek bir proje kaydı gerekmez.

Tarayıcı uyumlu `@omnitron-dev/omnitron/release-reading` giriş noktası, diğer istemciler için `readReleaseDeploymentState`, `stackDeploymentHistory` ve `readSourcePublication` işlevlerini dışa aktarır. Herhangi bir kaynak sağlama, başlatma, durdurma veya dağıtım işlemi yapmadan mevcut yığın ve denetim API'lerini bir araya getirir.

## Bağımlılık kimliği {#dependency-identity}

Yerel SDK geliştirme için yönetilen pnpm kancasını (hook) yüklemek veya yükseltmek üzere `omnitron sdk init` komutunu çalıştırın. Göreli `file:` ve `link:` geçersiz kılmaları (override), geçişli bağımlılıklar da dahil olmak üzere geliştirme profilinde tüketici çalışma alanından çözümlenir. Yayınlanmış paketler için `omnitron sdk registry`, depoya işlenmiş (committed) arşivler için `omnitron sdk vendored` kullanın.

Yerel paket (bundle), çalışma alanı paketlerini ve yerel `file:` arşiv geçersiz kılmalarını taşır. pnpm'den etkin geçersiz kılmaları ister, her arşivin paket adını doğrular ve sürümü ile SHA-256 değerini `BUNDLE.json` dosyasına kaydeder. Hedef ortam aynı baytları kurar. Eksik bir arşiv veya kaynak çalışma alanının dışındaki bir arşiv, yayınlanmış paketi sessizce seçmek yerine derlemeyi başarısız kılar. Paket tamamlanmadan önce kopya tekrar doğrulanır; paketleme sırasında bir arşivin değiştirilmesi derlemeyi başarısız kılar. Aynı sürümün değiştirildiği durumlar da dahil olmak üzere arşiv içerikleri, çözümleme yapılandırması ve kilit dosyaları (lockfile) uygulama derleme önbelleğine dahil edilir.

Doğrudan bağımlılıklar ve isteğe bağlı bağımlılıklar, geçişli tüketicilerle aynı geçersiz kılmayı kullanır. Kayıt defteri (registry) sürüm geçersiz kılmaları da korunur. Platforma özgü ikili dosyalar (binary) hedef üzerinde kurulur; bir macOS `node_modules` ağacı asla Linux'a kopyalanmaz. Bir bağımlılığı npm'e yayınladıktan sonra sürümünü ve kilit dosyasını güncelleyin, yerel arşiv geçersiz kılmasını kaldırın ve dağıtımdan önce temiz bir kurulumu doğrulayın.

### Kayıt defterinden bir bağımlılığı doğrulama {#promoting-a-dependency-from-npm}

Koordineli bir Xec veya Kysera sürümü için her kesin sürümü yayıncının kaydettiği SHA-512 değeriyle karşılaştırın. Kabul edilen bir yükleme, bir dağıtım etiketi (dist-tag) ve indirilebilir bir tarball farklı zamanlarda görünür hale gelebilir. Kurulumla aynı dizini (index) kullanmak için temiz bir önbellekten paket adı ve kesin sürümle indirme yapın. npm yüklemeyi kabul ettikten sonra bu okuma `ETARGET` döndürürse, özgün makbuzu saklayın ve kayıt defteri dizini güncellendikçe okumayı yeniden deneyin.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

İndirilen baytların SHA-512 değerini hem kayıt defteri bütünlük (integrity) değeriyle hem de hazırlık makbuzuyla karşılaştırın (Omnitron 0.4.46, Xec `0.13.11` ve Kysera `0.10.8` sürümlerini sabitler). Tüm grup eşleştiğinde manifestleri ve kilit dosyasını birlikte güncelleyin. Minimum sürüm yaşı (minimum-release-age) istisnalarını yalnızca kesin ve doğrulanmış bir paket sürümüyle sınırlı tutun. Aynı Node çalıştırılabilir dosyası, pnpm sürümü ve hedef ile iki ayrı temiz checkout üzerinden iki derleme çalıştırın. Çalışma zamanını, uygulama arşivlerini ve statik varlıkları (asset) karşılaştırın; ardından ortaya çıkan arşivlerin hedef çalışma zamanına kabulünü test edin. Canlı sürüm kayıtları özgün özetlerine (digest) başvurmaya devam eder.

### Uzak aktarımı izleme {#following-a-remote-transfer}

Proje çalışma alanında **Deployments** bölümünü açın veya `omnitron --json stack progress <project> [stack]` komutunu çalıştırın. Her uzak yığın başlatma işlemi, düğümleri genelindeki kaynak sağlama ve teslimat için tek bir işlem kimliği (operation ID) atar. Bu kimliği, zaman damgasını veya seçili sürümü kopyalamak için **Transfer details** bölümünü genişletin. Aynı ana bilgisayarı ve uygulama adını paylaşan iki yığının ayrı gözlemleri vardır. Her yığın, düğüm ve uygulama için en son rapor denetleyici belleğinde tutulur. Daha eski bir denetleyici, çalışma alanı kimliği olmayan raporlar sağlayabilir. Console bunları açık bir denetimin arkasında tutar. Kaydedilmiş başlatmalar için **Audit** bölümünü, bir sürecin hangi artifact'ı yüklediğine dair kanıt için ise **Releases** bölümünü kullanın.

## Bağlantılı kaynak checkout'larını doğrulama {#validate-linked-source-checkouts}

Geliştirme uygulamaları kardeş (sibling) bir Omnitron checkout'unu paylaşabilir. Sürüm derleyicisi, sabitlenmiş commit'lerin temiz klonlarıyla bu göreli yerleşimi yeniden üretir. Uygulama araçları yalnızca Node üzerinde çalışan `@omnitron-dev/omnitron/source-layout` giriş noktası üzerinden aynı doğrulamayı kullanabilir:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planlayıcı, birden fazla harici kaynak kökünü, çalışma alanı dışı hedefleri ve yalıtılmış derleme dizininin dışına çıkan yerleşimleri reddeder. Araçların ayrıca kurulu bağlantıların ve paket manifestlerinin mevcut olduğunu da kontrol etmesi gerekir. Yayınlanmış bağımlılıklar için kardeş-checkout yerleşimi gerekmez. Bu doğrulamayı izin verilen bir bağlantı sayısıyla değiştirmeyin: bir framework modülü eklemek, bir yerleşimin yeniden üretilebilir olup olmadığını değiştirmez.

İlk kapsamlı (scoped) kayıt defteri geçişi sırasında yamalanmış bir önceki kilit dosyasını doğrularken `@omnitron-dev/omnitron/source-layout`, `previousPrismLayout(lockfile, selector, digest)` işlevini de dışa aktarır (kilit dosyasının `patchedDependencies` alanıyla ve her Prism anlık görüntüsünün `patch_hash` değeriyle eşleşen kesin bir `'@omnitron-dev/prism@<semver>'` seçicisi ve 64 onaltılık karakterli SHA-256 özeti gerektirir). `readReleaseGraph` ve `readFrameworkLayout`, aday sürümlerdeki tüm yerel `@omnitron-dev/*` yamalarını reddetmeye devam eder.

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

Bir doğrulama kaydı (attestation), probların adlandırılmış bir yığın üzerindeki bir sürüm hakkında ölçtüğü verileri kaydeder.
Derlemenin başarılı olması tek başına dağıtılan uygulamanın çalıştığını kanıtlamaz.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node`, sürümün kendi problarını yığının düğümüne hazırlar ve bunları
dağıtım kirası (deployment lease) altında çalıştırır. Prob uygulamasını proje sağlar.
Arka plan servisi (daemon), sonuçları ve prob kaynaklarının köken bilgisini (provenance) kaydeder.

Bunun yerine önceden toplanmış bir sonucu göndermek için:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Tek bir giriş modu kullanın: `--on-node` veya `--from`. Arka plan servisi, doğrulama kaydının
güncelliğini dağıtım geçmişine göre kontrol eder. Kaydedilen bir prob hatası hata olarak
kalır; sonucun saklanması onu başarılı bir geçide dönüştürmez.

## Sürümü makineler arasında taşıyın {#move-a-release-between-machines}

Arka plan servisi yapılandırmasında `releaseStore` ayarını yapılandırın ve kimlik bilgisini
kasada (vault) saklayın. Aktarım komutları yapıt deposunu (artifact store) kullanır:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Bir pull işlemi, alınan sürümü yerel olarak kullanılabilir hale getirmeden önce kontrol eder.
`--root <dir>` yerel sürüm kök dizinini değiştirir. `push --repair`, bir deponun
hasarlı olduğu tespit edildiğinde nesneleri yeniden yazar; bu açıkça belirtilen bir onarım işlemidir.

### Derleme düğümünde özel S3 {#private-s3-on-a-build-node}

Tek bir S3 kovası (bucket) farklı makinelerdeki derleyicilere hizmet verebilir. Derleyiciler doğrudan erişebildiğinde HTTPS uç noktasını kullanın. Loopback arayüzüne bağlanmış bir MinIO hizmeti için, depolama ana bilgisayarındaki derleyiciyi yerel uç noktasıyla yapılandırın. Diğer derleyicilerde, arka plan servisi yapılandırmasına aynı kovaya giden bir SSH rotası ekleyin. Omnitron, her aktarım için özel bir yönlendirme soketi açmak amacıyla Xec kullanır. CLI, derleme işleri ve Console aynı yapılandırmayı kullanır.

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

SSH hizmet hesabının yalnızca bildirilen sayısal loopback adresine ve portuna yerel yönlendirme yapması yeterlidir. Anahtarını yalnızca bu hedefle sınırlandırın. Kabuk oturumlarını, ajan yönlendirmeyi (agent forwarding), PTY'leri ve uzak yönlendirmeyi devre dışı bırakın. Şifrelenmiş bir özel anahtar, `ssh.passphrase` içinde bir kasa girdisini adlandırabilir. Rotayı etkinleştirmeden önce SSH sunucusu parmak izini düğüm kaydı veya başka bir güvenilir kanal üzerinden doğrulayın. S3 anahtarı erişimi bağımsız olarak kontrol eder. Bir yazıcıyı kendi projesinin nesneleriyle sınırlandırın ve okuyuculara yalnızca doğrulanmış sürümleri almak için gereken erişimi verin.

Yapılandırılan hedefi görmek için `omnitron release preflight` komutunu çalıştırın veya **Sürümler → Sürüm derle** ekranını açın. Bu inceleme yapılandırmayı okur. Gerçek teslimatı, kontrol edilmiş bir sürümü yayımlayıp başka bir ana bilgisayarda çekerek ve indeks SHA-256 değerini karşılaştırarak doğrulayın. Kapalı bir SSH rotası aktarımı iptal eder. İşlemi tekrarlamak S3 indeksini kontrol eder. Rota yapılandırılmadığı sürece farklı makinelerdeki loopback uç noktaları ayrı hizmetlere işaret eder. İsteğe bağlı SSH yapılandırmasını kullanıma sunmadan veya paylaşılan bir kovaya format 2 indeksleri yazmadan önce katılımcı tüm istemcileri yükseltin.

Paylaşılan bir depo için her projenin ön ekine (prefix) özel bağımsız yazıcı kimlik bilgileri ve tüketicilerine salt okunur kimlik bilgileri verin. Yazıcılara proje nesneleri üzerinde koşullu PUT ve GET izinleri tanımlayın. Yönetici kimliğini depolama ana bilgisayarında tutun. Bir çalışma profili atamadan önce erişimi sentetik bir sürümle doğrulayın. Bir okuyucu yazma işleminde başarısız olmalı, bir derleyici başka bir projenin ön ekine yazamamalı ve bilinen bir indeksin anonim GET isteği başarısız olmalıdır. Katılımcı her ana bilgisayarda yapılan bir pull işleminden sonra ve kesintiye uğrayan bir aktarımdan sonra gerçek indeks özetini (digest) ve arşiv baytlarını karşılaştırın.

Yalnızca yönlendirme yapan bir OpenSSH hesabı `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` ve `MaxSessions 0` ayarlarını kullanabilir. Bu hesap için Unix-soket ve ters yönlendirmeyi, ajan yönlendirmeyi, X11'i ve PTY ayırmayı devre dışı bırakın. Her düğüm için ayrı bir anahtar oluşturun ve yetkilendirilmiş açık anahtarları hesabın okuyabileceği şekilde ayarlayın. Geçerli `sshd -T -C` ilkesini doğrulayın ve hem izin verilen hem de reddedilen bir hedefi test edin. SSH kimlik bilgilerini ve S3 kimlik bilgilerini ilgili düğüm kasalarında saklayın.

S3 sunucusunun koşullu yazma uyumluluğunun yanı sıra güvenlik desteğini de kontrol edin. Eylül 2025 tarihli arşivlenmiş MinIO Community imajı, satıcı uyarısında belgelenen koşullar altında sahte imzasız son ek (unsigned-trailer) yazma işlemlerini kabul etmektedir. İzole edilmiş bir kova ve özel ağ, istek imzasını doğrulamaz. [MinIO güvenlik uyarısı](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Kurtarılabilir yapıtları saklayın {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

`--yes` olmadan prune komutu neleri kaldıracağını raporlar. RPC üzerinden (`OmnitronRelease.prune`)
ve Console'daki **Sürümler → Temizle** bölümünde silme işlemi, önizleme tarafından döndürülen 64 karakterlik onaltılık (hex) `review`
özetini gerektirir (eski `apply: true` reddedilir) ve proje bazlı
kapsam belirlemeyi destekler. Uygulanan temizleme işlemi, en son dağıtım kayıtları
ve etkin yığın seçimleri (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`
ve worker veya tüketici kanıtları) tarafından adlandırılan sürümleri korur. Bu geçmiş
kullanılamıyorsa veya kayıtlı bir sürümün kimliği yoksa normal temizleme işlemi
reddedilir. Bu koruma mevcut işlem kimliğini doğrulamaz; silme işleminden önce
kurtarma yapıtlarını açıkça saklayın ve bant dışı (out-of-band) dağıtımları inceleyin.

Bir yapıtı saklamak kurtarma sürecinin yalnızca bir parçasıdır. Önceki bir uygulamanın
mevcut şema ile hâlâ uyumlu olması gerekir. Bkz.
[Üretime hazırlık](../deployment/production-readiness.md).

## Proje aracı entegrasyonu {#project-tool-integration}

Uygulamaya özel problar ve hesap araçları uygulama deposuna aittir.
Omnitron; düğüm aktarımını, dağıtım koordinasyonunu ve
konteyner adreslerini sağlar.

Konteyner ortamı `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER`
ve `<PROJECT>_GATEWAY_CONTAINER` değişkenlerini kullanır. Ad alanı, kayıtlı
proje adının büyük harfe çevrilip noktalama işaretlerinin alt çizgiyle
değiştirilmesiyle elde edilir. Değerler, yığının gerçek konteyner ön ekini kullanır.
Bu nedenle `sample` adlı bir proje, konteynerleri özel bir ön ek kullansa bile `SAMPLE_PG_CONTAINER` alır.

Bu sözleşme, özel bir uygulamanın kimliğini çerçevenin bir parçası haline getirmeden
entegrasyon test ortamı olarak kalmasını sağlar.

Operatör tarafındaki TypeScript araçları `@omnitron-dev/omnitron/operations`
modülünden `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`,
`archiveBundle` ve `StackInfrastructureManager` bileşenlerini içe aktarabilir.
Bu bir sunucu/CLI giriş noktasıdır: tarayıcı paketlerinden uzak tutun ve arka plan servisinin
aktarım kimlik bilgilerini kendi kasasında saklamasına izin verin. Dağıtımları çalıştırmak ve
izlemek için arayüz olarak standart CLI ve Console hatları kullanılmaya devam eder.

### Dağıtım alındısını doğrulayın {#deployment-target}

Bir Pipeline, derlemeyi hazırladıktan sonra başarıyla tamamlanabilir. Amaçlanan
uygulamayı da etkinleştirip etkinleştirmediğini anlamak için kaydedilen hedefi ve
yürütme alındısını ayrı ayrı kontrol edin.
`@omnitron-dev/omnitron/deployment-target` içindeki yardımcılar üç soruyu yanıtlar.

| Soru | Kontrol |
| --- | --- |
| Bu hedeflenen rota mı? | `registeredDeploymentTarget`, yeniden deneme veya bağımlılık olmadan tek bir koşulsuz Xec adımından `OMNITRON_DEPLOYMENT_TARGET` değerini okur. Hedef; proje, yığın, düğüm kimliği, operatör commit'i, revizyon ve yapıt özetini bağlar. Düğüm adımla eşleşmelidir. |
| Bu gözden geçirilen istek miydi? | `matchesDeploymentRequest`, çalıştırma ve Pipeline kimliklerini, beklenen tanım revizyonunu, hedefi ve isteğe bağlı inceleme özetini karşılaştırır. Parametreli bir çalıştırma bu koşulu sağlayamaz. |
| Etkinleştirmeyi bildirdi mi? | `deploymentConfirmed`, çalıştırma ve tek Xec adımı için başarı, sıfır çıkış kodu ve yalnızca `status: "confirmed"` ile eşleşen `deployment` bilgisini içeren son bir JSON satırı gerektirir. |

Kapsamlı keşfin ilk iki sonucu üzerinde `checkedDeploymentCatalog` kullanın.
Bu işlev, kapsamı yok sayan eski denetleyicilerden gelen ilgisiz satırları reddeder.
Kaydedilmiş bir rota hiçbir yetki vermez. Mevcut işlem durumu için
[çalışan sürüm](#understand-what-is-built-and-what-is-running) bölümünü izleyin.

## Komut referansı {#command-reference}

| Komut | Amaç |
| --- | --- |
| `omnitron release build <project>` | Sabitlenmiş proje ve çalışma zamanı commit'lerini derler |
| `omnitron release list` | Denetleyici yapıtlarını ve kayıtlı dağıtım geçmişini listeler |
| `omnitron release status <project>` | Yığın yerleşimini, işlem durumunu ve ayrı dağıtım geçmişini gözlemler |
| `omnitron release show <id>` | Commit'leri, geçitleri ve yapıtları inceler |
| `omnitron release attest <id>` | Bir yığın için prob sonuçlarını kaydeder |
| `omnitron release push <id>` | Yapılandırılmış yapıt deposuna yükler |
| `omnitron release pull <id>` | Saklanan bir sürümü alır ve doğrular |
| `omnitron release prune` | Saklama politikasını önizler veya uygular |

Tüm seçenek kümesini görmek için bir komutta `--help` parametresini kullanın.

## Çalışan sürümü bozmadan hazırlık yapma {#prepare-without-damaging-the-running-release}

Uzak uygulama kurulumu, paket sürümü ve yapıt (artifact) özetiyle tanımlanan ayrı bir dizin kullanır. Bir paket sürümünü yeniden kurmak, o anda çalışan dizini temizlemez. Başarısız bir aktarım, arşiv doğrulaması veya hedef denetimi mevcut uygulama dosyalarını yerinde bırakır. Denetlenmiş (checked) sürümler varışta hiçbir zaman paket kurmaz. Açıkça belirtilen eski geliştirme paketi (bundle) yolu ayrı kurulum ve motor (engine) denetimlerine sahiptir; reddedilen bir denetlenmiş sürüm için yedek (fallback) yolu değildir.

Kurulum makbuzu (receipt), değiştirilmemiş uygulama SDK'sını ve yükünü (payload), üretici ve tüketici kimliklerini, tam yürütme hedefini ve fiziksel sahip (owner) bağlamını kaydeder. SDK baytları eşleşse bile başka bir sahibin makbuzunun yeniden kullanılması reddedilir. Hazırlık aşaması bir uygulama modülünü değerlendirmez. Kurulu bir girdi, önyükleme (bootstrap) içgözlemi veya betik yürütmesi öncesinde makbuz denetimini geçmelidir; eksik veya değiştirilmiş bir makbuz, onu sessizce bir geliştirme uygulamasına dönüştüremez.

Her düğüm (node) için, yeni önyükleme (boot) tanımları yayınlanmadan önce seçilen tüm yapıtların başarıyla kurulması ve migrasyonların tamamlanması gerekir. Hazırlıklardan biri başarısız olursa, o düğümdeki hiçbir aday etkinleştirilmez. Daha önce başarıyla tamamlanan migrasyonlar veritabanına işlenmiş (commit) olabilir: bu işlem uygulama veritabanları arasında ortak bir transaction değildir. Geriye dönük uyumlu şema değişiklikleri ve doğrulanmış veritabanı yedekleri kullanın.

Yayınlama (publication), seçilen dağıtım dışındaki uygulamaların tanımlarını korur, açık konak yükseltme (host-upgrade) sözleşmesinin sürüm yollarını kancalarını (hooks) koruyarak günceller ve özel önyükleme dosyalarını atomik dosya değiştirme yoluyla yazar. Düğüm üzerindeki özel bir kayıt anlık görüntüsü (snapshot), yayınlama/kayıt başarısızlığından sonra önceki yapılandırmanın geri yüklenmesini destekler. Çok dosyalı bir yayınlama yarıda kesilebilir; konak yükseltme ön denetimi (preflight) tutarsız yapılandırmayı reddeder. Yapılandırmanın geri yüklenmesi tek başına çalışan süreçlerin geri alındığını kanıtlamaz; uygulama sağlığını ve dağıtım sonucunu inceleyin.

### Çalışan checkout'un ilerisinden derleme {#published-source}

Temiz ve kayıtlı bir checkout'un A revizyonunda kalması gerekirken yayınlanmış dalının (branch) B revizyonu için hazır olduğunu varsayalım. Tek bir `xec update stack-auto` işlemi için, ayrı bir özel politikada `builder` altına bir `publishedSource` nesnesi ekleyin. Bu nesne tam olarak üç alan alır.

| Alan | Gerekli kanıt |
| --- | --- |
| `localCommit` | A'nın tam SHA değeri. Checkout edilmiş dal, yerel dal referansı ve HEAD birbirleriyle uyuşmalıdır. |
| `commit` | A'dan türemiş farklı bir commit olan B'nin tam SHA değeri. Yerel uzak-izleme (remote-tracking) referansı ve uzak depo (remote) tarafından duyurulan dalın her ikisi de B'yi göstermelidir. |
| `remoteSha256` | Sonda yeni satır karakteri olmadan, onaylanmış getirme (fetch) URL'sinin küçük harfli SHA-256 özeti. Uzak deponun tek bir getirme URL'si ve onunla özdeş tek bir gönderme (push) URL'si olmalıdır. |

Yayınlayıcı (issuer), doğrulanmış izleme referansından temiz bir anlık görüntü derler ve kayıtlı checkout ile bağımlılıklarını yerinde bırakır. Gönderim (dispatch) öncesinde revizyonlardan birinde veya uzak depoda yapılacak bir değişiklik güncellemeyi engeller. İnceleme, hazırlık, etkinleştirme ve kaybolan bir yanıt sonrası mutabakat (reconciliation) için aynı politikayı koruyun. Sonradan yapılan bir dal değişikliği, gönderilmiş bir işlemin çalışıp çalışmadığını size söyleyemez. Başka bir karar vermeden önce makbuzunu inceleyin.

Bu mod `--watch` seçeneğini dışlar. Yerel dalı takip etmek için `publishedSource` alanını dahil etmeyin. Bir backend devri (handoff) için tüm [geçmiş bağlama (mount) makbuzlarını](./backend-handoff.md#historical-mounts) ayrıca doğrulayın.

### Seçici testler, issuer derlemeleri ve çevrimdışı paketler {#selective-tests-and-issuer-builds}

- **Seçici test önizlemesi ve yürütmesi:** bir derlemeyi başlatmadan önce sabitlenmiş bir revizyonda hangi test kapılarının (test gates) çalıştırılacağını önizleyin:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (döndürülen `--test-scope <digest>` parametresini iletmek derlemeyi tam olarak o seçime bağlar; `--test-base` geçmişi olmayan sığ klonların (shallow clones) etkilenen bir kümeyi kanıtlayamayacağını unutmayın). Seçici kapılar uygulayan projeler `scripts/gates.mjs --only=...` arayüzünü sunar. Üretici yapıtlarını içe aktaran yığınlar (stacks), `StackReleaseRequirements` içinde `release.requiredProducerGates` kuralını da zorunlu kılabilir.
- **Issuer derlemeleri ve çevrimdışı kayıt defteri paketleri:** sürüm derlemeyi `omnitron release build ... --issuer <node-id> --run-id <uuid>` ile kayıtlı (enrolled) bir issuer düğümüne devredin (veya derleme planını `omnitron release plan-build ... --capture-for --workflow --issuer ...` ile inceleyin). Canlı kayıt defteri (registry) erişimi olmayan Linux x64 issuer derlemeleri için `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` aracılığıyla doğrulanmış bir çevrimdışı yansı (mirror) sağlayın.
- **Çevrimdışı web alt ağacı ve yerel `sourceStamp` doğrulaması:**
  `inspectReleaseArtifact`, statik web derlemeleri için `subtree: { directory, manifestSha256, artifactSha256 }` ve yerel (native) yapıtlar için `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) alanlarının her ikisini de doğrular.
- **Vendored SDK benimsenmesi ve geri alma hazırlığı:** temiz bir Omnitron revizyonunu `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` ile vendor edin ve `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` aracılığıyla benimseyin. Bir tüketici yığınını yeni bir kayıt defteri SDK sürümüne geçirmeden önce, geri alma anlık görüntüsünü `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` ile hazırlayın.

### Değişmez statik varlık havuzları {#immutable-static-asset-pools}

Kullanıcılar frontend dağıtımları arasında sekmeleri açık tuttuğunda `ChunkLoadError` hatasını önlemek için, önceki karma (hashed) varlıkları konağın `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` konumundaki değişmez varlık havuzunda saklayın:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Her istek `(project, stack, app)` sahibini ve tam dizin SHA-256 bildirimini (manifest) beyan eder. Yayınlama, farklı baytlara sahip URL çakışmalarını reddeder, çökme kurtarması için kalıcı bir bekleyen bildirim kaydeder ve mevcut olmayan varlıklar için `Cache-Control: no-store` başlığıyla gerçek `404` yanıtları sunar (asla bir SPA HTML yedeği döndürmez). Sunucu tarafı dağıtım betikleri, `@omnitron-dev/omnitron/operations` içinden `RemoteDeployer.carryPreviousBuildForward` (sahip kapsamlı), `immutableAssetsRoot(owner)`, `publishLocalAssets` ve `verifyLocalAssets` (`LocalAssetProof`) işlevlerini kullanabilir.

### Eski site trafiğe hizmet verirken bir ağ geçidini aşamalandırma (staging) {#prepare-gateway}

Doğrudan ağ geçidi (direct gateway) için aşamalandırmayı **ilk** Files teslimatı sırasında isteyin. İncelenmiş bir uygulama politikasına sahip derlenmiş bir denetleyici checkout'undan, geçiş yapmadan önce sonucu incelemek üzere hazırlık aşamasında durun.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Hazırlık aşaması, özgün site canlı kalırken aday ağacı doğrular. Mevcut bir hazırlık özgün girdilerini korur. Etkinleştirme sırasında `preserve` geçişi, çalışan altyapıyı ve incelenmiş kaynak ile hedef ağaçlarını denetler. Bir geri dönüş (return) ayrıca seçilen nesli (generation) de denetler.

Sürüm mevcut bir OpenResty modülünü değiştiriyorsa, her iki uç (peer) da `--stage-gateway-lua` seçeneğini desteklemelidir. Bunu ilk hazırlıkta `--stage-direct-gateway` ile birlikte ekleyin. Bağlanmış (mounted) ağaçta yalnızca `0644` moduna sahip tek bir olağan `lua/<name>.lua` dosyası değişebilir. Dizin, aynı ağ geçidi konteynerinde salt okunur olarak bağlı kalmalıdır.

Tutulan duraklama (retained stop) sırasında alıcı, bağlı baytları doğrular, yapılandırmayı test eder ve doğrulamadan sonra tek bir yeniden yüklemeye (reload) izin verir. Aynı master süreç altında kararlı yedek işçi süreçler (workers) gözlemlemelidir. Ağ geçidi bakım çitlemesi (fencing), dağıtım ve bildirim anahtarlarında Redis Lua compare-and-set kullanır; hem konak yükseltmeleri hem de uygulama dağıtımları tek bir ağ geçidi nesli ve yoklama belirteci (probe token) altında `/` ve `/api/main/health` uç noktalarını doğrular (JSON `status: "online"` gerektirir ve bir SPA HTML yedeğini reddeder). Uygulama dağıtım gönderimi `OmnitronProject.dispatchReviewedRelease` kullanır (yarıda kesilen bir gönderimin bir kez güvenli şekilde devam edebilmesi için tek kullanımlık denetleyici deneme sayaçlarını bağlar, en az 5 saniye arayla 3 yeni sağlıklı gözlem gerektirir ve `builder.sdk` ile işçi havuzu tutamaçlarını doğrular); gözetimsiz Linux dağıtımları `pnpm exec xec update deploy <policy>` üzerinden de yürütülebilir. Bir yanıt eksikse veya işçi süreçler saparsa (drift), her iki derlemeyi, duraklama kaydını ve alıcı günlüğünü (journal) koruyun. Başka bir işlem yapmadan önce işlemi uzlaştırın (reconcile). Yeniden yüklemeyi tekrarlamayın.

Doğrudan ağ geçidi yüklemesi yayınlama öncesinde reddedilirse, alıcı CLI `GATEWAY_UPLOAD_REFUSED` ile çıkış yapar ve canlı seçiciyi (selector) veya çalışan uygulamaları değiştirmeden alıcı günlüğünü korur. Hem denetleyici hem de alıcı CLI, yalnızca statik içerik için tek bir yeniden denemeyi inceleyebilir:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

İnceleme ve yeniden deneme sırasında `--stage-direct-gateway` ve `--stage-gateway-lua` seçeneklerini atlayın; Xec özgün aşamalandırma girdilerini hazırlık günlüğünden kurtarır. İnceleme; özgün isteği, alıcıdaki kurulu her iki uygulama ağacını, canlı seçiciyi ve ret kanıtını doğrular (protokol 1 arşiv boyutu ve SHA-256 ile eşleşen dokunulmamış tek reddedilmiş yüklemeyi denetler; protokol 2 tipli ret mührünü doğrular). Yeniden deneme; uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik ağacı aşamalandırır.

Konteynerleri korunmuş yerel bir çalışma ağacı yığını için, tek bir yerel `lua/*.lua` değişikliğini Git commit'lerine ve canlı bağlı dosyalara karşı incelemek ve tasdik etmek üzere [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) komutuna bakın. Etkin altyapı izleyicisi olmayan devre dışı bırakılmış bir yerel yığında soğuk başlatma (cold boot) sonrasında, önce tutulan konteynerleri `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` ile inceleyin (bu komut `coldGateway: true` işaretini koyar ve `retainedGatewaySha256` değerini kaydetmek için açık bir `--review <digest>` gerektirir), ardından `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` komutunu çalıştırın. Soğuk ağ geçidini onaylamak uygulamaları durdurulmuş halde tutar (`savedStart: null`, `launch: "separate-review-required"`) ve bir başlatma, SDK güncellemesi, yedekleme veya veritabanı migrasyonu için yetki vermez.

`omnitron fleet publish-assets`, değişmez genel varlıkları ayrı olarak saklar. Bir düğüm kimliği veya `--local` seçin ve `--request` ile sahibi ve sabitlenmiş kaynak envanterlerini sağlayın. Makbuz, eklenen ve yeniden kullanılan dosyaları raporlar. Bu, geçiş sırasında eski karma parçaların (hashed chunks) tarayıcılar için erişilebilir kalmasını sağlayabilir.

Dağıtım protokolü, yayınlama öncesinde özel `0600` arşiv tanımlayıcıları (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB sınırı) ve tanımlayıcı-kimlik denetimleriyle kayıtlı hizmet hesabı olarak çalıştırılan gizli alıcı komutları kullanır: `omnitron fleet verify-published` her iki kurulu uygulama ağacını ve sahip kanıtını doğrular, `omnitron fleet probe-static` hizmet hesabını ve özel kilit dizinini denetler, `omnitron fleet receive-static` arşivi stdin üzerinden aktarır ve doğrular, `omnitron fleet review-static` ret kanıtını salt okunur olarak inceler, `omnitron fleet select-static` doğrudan seçiciyi denetler veya değiştirir ve `omnitron fleet gateway-operation` onaylanmış bir yayınlamayı işler. Bu alt komutları elle çağırmak yerine incelenmiş dağıtım iş akışını çalıştırın. [Konak yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md) bakın.

Uyumlu bir aynı-SDK geri dönüş sürümünü aşamalandırmayı (`xec recovery-handlers`), geçmiş kayıt defteri migrasyon programlarını doğrulamayı (`reviewRegistryCliRelease`) ve kayıtlı bir PostgreSQL veri sahibini koordine etmeyi (`xec migrate-release`) gerektiren eklemeli (additive) PostgreSQL migrasyonları için [İncelenmiş eklemeli PostgreSQL migrasyonları](./migrations.md#reviewed-additive-postgres-migrations) bölümüne bakın.

### Sonraki arka plan servisi (daemon) başlatmasını doğrulama {#verify-daemon-startup}

Kontrollü bir arka plan servisi (daemon) yükseltmesinden önce Omnitron, hizmet veren envanteri yeni bir daemon'un diskten yükleyeceği yapılandırmayla karşılaştırır. Eksik uygulamalar veya güncel olmayan sürüm yolları, daemon durdurulmadan önce ön denetimde başarısız olur. Çatallanmış (forked) bir daemon'un gerçek Node yürütülebilir dosyası yakalanır ve konağın genel Node bağlantısını değiştirmeden kontrollü yeniden başlatma için yeniden kullanılır. Systemd yükseltmeleri, yakalanan birimin (unit) çalışma zamanı bağlamını korur. Geri yükleme sonrasında uygulamaya özgü sağlık denetimleri geçmelidir.

Çalışma zamanı bulunmayan yeni düğümler varsayılan olarak Node 22.23.4 kullanır. Mevcut çalışma zamanları bir dağıtım tarafından genel olarak değiştirilmez. Başka yazılımlar çalıştıran bir konağı yükseltirken uygulama motoru (engine) uyumluluğunu denetleyin ve açıkça kapsamlandırılmış bir çalışma zamanı veya denetleyici (supervisor) yapılandırması kullanın.
