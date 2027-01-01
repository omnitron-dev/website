---
id: "tr/omnitron/releases"
slug: "/tr/docs/omnitron/releases"
title: "Sürümler ve doğrulama"
description: "Sabitlenmiş proje ve çalışma zamanı commit'lerinden derleyin, artifact'ları doğrulayın, bir stack üzerinde tasdikleyin ve bir kurtarma yolu saklayın."
locale: "tr"
canonicalId: "omnitron/releases"
canonicalSha256: "be73707090a3aaf6"
---

# Sürümler ve doğrulama {#releases-and-verification}

`omnitron release`, bir artifact'ı derlemeyi onu dağıtmaktan ayırır. Bir sürüm,
uygulamalarını derlemek için kullanılan **proje commit'ini** ve **Omnitron commit'ini**
kaydeder. Derleme temiz klonlarda çalışır ve gate'lerini, artifact'larını
ve manifestini depolar.

## Yerel SDK geliştirme ve registry dağıtımları {#local-sdk-development-and-registry-deployments}

Çalışma alanınız için [registry'yi yapılandırın](../getting-started/package-registry.md#project). Derleme çalıştırıcısına ayrı bir okuyucu (reader) verin. Bir sürüm oluşturmadan önce sabitlenmiş sürümlerin erişilebilir olduğunu doğrulayın.

pnpm kataloğunuzda tam platform sürümlerini ve ortaya çıkan registry
lockfile'ını commit'leyin. Yerel bir framework checkout'u ile `omnitron sdk init`,
tüketici deposu için küçük bir pnpm hook'u hazırlar. Bu hook'u ve güncellenmiş
lockfile'ını commit'leyin. Yüklü bağımlılıklarını değiştirmeden önce çalışma
ağacındaki (working-tree) uygulamaları durdurun. Tüketici çalışma alanından:

```sh
omnitron sdk dev /work/framework --stack dev
```

Komut seçili paketleri derler ve çalışma alanı içe aktarıcıları (workspace importers)
arasında fiziksel çözümlemelerini doğrular. `.omnitron/dev-sdk` altındaki özel bir
profil, normal kurulumlara, test komutlarına ve IDE'lere yerel geçersiz kılmaları
(override) ve pnpm kilidini sağlar. Platformu düzenlerken komutu çalışır durumda
tutun. Kaynak değişikliklerini izler, başarılı derlemeleri bekler ve ardından
belirtilen yerel stack'te izleme politikası etkinleştirilmiş etkilenen çevrimiçi
uygulamaları yeniler. Bir Vite ön yüzü (frontend), seçili paketlerin derlenmiş
modüllerini normal HMR yolu üzerinden sunabilir. Uygulama yeniden yüklemesini
kendiniz yönetmek için `--stack` seçeneğini atlayın. Profili ayrı olarak yüklemek
için `--no-watch` kullanın. `omnitron sdk dev --stack dev` ile devam edin.
Kaydedilen seçim kalıcıdır, ancak izleyici (watcher) bir ön plan işlemidir:
bu komut sonlandığında durur.

Seçimi değiştirmek öncelikle mevcut bağımlılık kurulumunu ve derleme çıktılarını
`OMNITRON_DEV_CACHE` içinde saklar. Bu kurtarma kopyası uygulama veritabanı
yedeklerinden ayrıdır: `sdk recover` komutunun yeniden derleme veya başka bir
bağımlılık çözümlemesi olmadan birebir önceki SDK baytlarını geri yüklemesini sağlar.
Önbelleği, bildirilen saklanan baytlar için yeterli alana sahip bir geliştirme
birimine yerleştirin. Seçim zaten etkinken açık bir tek seferlik yeniden derleme
veya incelenmiş başlatma (reviewed start) da bir kurtarma kopyası saklar. Bir
Turbo önbellek isabeti, çıktı dizinindeki dosyaları yine de değiştirebilir.

Omnitron 0.4.13 sürümünden itibaren her SDK ilerleme satırı bir sonraki aşamayı
adlandırır ve toplam geçen sürenin yanında tamamlanan aşamanın süresini verir.
Envanter seçili dosyaları ölçer. Saklama bunları kopyalar ve kopyaları kontrol
eder. Doğrulama özgün dosyaları yeniden kontrol eder ve kurtarma kanıtını kaydeder.
Bildirilen MiB sayısı bağımlılıkları ve üretilen çıktıları kapsar.

Dosya okumaları, girdi kontrolleri, alındı (receipt) hash'lemesi, arşiv doğrulaması
ve bağımsız kopyalamalar sınırlı eşzamanlılıkla (paylaşılan hatlar boyunca paralel
kardeş ağaç kopyaları, önemsiz olmayan ağaçlar için iptal edilebilir worker-thread
hash'lemesi ve yüklü framework arşivi doğrulaması sırasında paylaşılan bir dosya
tanımlayıcısı bütçesi) çalışır. İlerleme satırları, tamamlanan normal dosyaları,
sembolik bağlantıları ve mantıksal MiB miktarını `retain` sırasında en fazla 2
saniyede bir kez ve `verify` aşamasında bir kez bildirir (fiziksel disk kullanımını
değil, atılan önbellek adayları ve klonlanmış dosyalar dahil mantıksal baytları
kapsar). Kanıt, içeriği, dosya modlarını ve sembolik bağlantıları deterministik
sırada kaydeder. Kopyalama başarısız olursa, özel hazırlık (staging) dizini
kaldırılmadan önce tüm etkin yazıcılar tamamlanır. Kurtarma, yabancı düzenlemeleri
veya sahipliği belirlenemeyen kesintiye uğramış bir yazmayı reddeder. Kurtarmadan
önce kaynak tüketicilerini durdurun; zaman aşımı, eski bir yazıcının durduğunun
kanıtı değildir.

Kasıtlı olarak durdurulmuş bir çalışma ağacı (working-tree) stack'i için öncelikle
son durdurmanın altyapıyı koruduğunu onaylayın. Bu durdurulmuş durum üzerinde yeni
bir başlatma incelemesi (start review) alın, ardından özetini (digest) SDK
izleyicisine verin:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

İzleyici SDK'yı derler ve o durdurma için tek bir başlatma ister. İlk onaylanan
uygulama nesilleri (generations) SDK alındılarını oluşturur. Yanıt kaybolursa,
yeniden denemeden önce bildirilen durumu inceleyin. Kendi HMR'ını yöneten
uygulamalar (`watch: false`) ayrı olarak raporlanır. Tek bir incelenmiş başlatma
için `--no-watch` ekleyin.

`omnitron --json sdk status`, etkin kaynağı ve doğrulanmış içe aktarma sayısını
bildirir. Yürütme sahibine başvurmadan (`admission: "not-checked"`) yerel
registry meta verilerini, checkout revizyonunu/ağacını, lockfile/girdileri,
çözümlenen SDK sürümlerini ve `previous.identity` değerini (eski macOS alındıları
`device-changed-without-uuid` olarak tanımlar — yeni macOS alındıları yeniden
bağlamaların doğrulanabilir kalması için APFS birim UUID'si + inode bağlar ve
`verifyPreparedRegistryInputs` eski aygıt numaralı alındılardan geçişi destekler)
karşılaştıran çevrimdışı bir tanılama için `--explain` ekleyin.
İncelenmiş yerel çalışma zamanı hazırlığı sırasında kaydedilen salt okunur
`registrySdk` temel çizgisi (bağlantılı bir `registeredPath` sınırını fiziksel
`root` konumuna çözümler ve kurulum alındılarını asla değiştirmez veya SDK
seçimine/kurtarmasına yetki vermez) aracılığıyla doğrulanan kabul edilmiş
`local-sync` çalışma zamanı güncellemeleri zincirleri dahil olmak üzere, mevcut
alındıları yürütme sahibinin güncel nesillerine karşı kontrol etmek için
`--stack dev` ekleyin.
Diğer stack'lere dokunmadan, değişmemiş ve kabul edilmiş bir registry SDK üzerinde
tek bir yeni `preserve` başlatmasını (veya bildirilen `staticCheckoutFiles` ile
sınırlı bir değişikliği) onaylamak için
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(veya `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`)
komutunu çalıştırın.
`sdk reattest` ve SDK geçişlerindeki tüketici deposu revizyonları,
`--show-object-format=storage` ile eşleşen **SHA-1 (40 hex)** veya
**SHA-256 (64 hex)** biçiminde tam küçük harfli Git nesne kimliklerini kabul eder —
kısaltılmış hash'ler ve etiketler reddedilir, bir geçişteki veya statik
incelemedeki her iki checkout aynı tüketici nesne biçimini kullanmalıdır ve
framework/çalışma zamanı revizyonları (`--omni-commit`, `--reader-commit`,
`framework`) 40 karakterlik SHA-1 olarak kalır.
`sdk registry --prepare/--check/--review` sırasında farklı bir pnpm sabitleyen
eş yerel projeleri incelerken, `OMNITRON_SDK_INSPECTION_PNPM` değişkenini mutlak
bir pnpm çalıştırılabilir dosya yoluna ayarlayın. **İlk** kapsamlı registry geçişinde
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` ile birlikte
`--prepare` veya `--prepared --start-stopped` ve önceden SDK başlatma alındısı
olmadan), planlayıcı en fazla 16 `dist/**/*.js` / `dist/**/*.d.ts` dosyası
(`<= 8 MiB` toplam) üzerinde tam LF metin değiştirmelerinin katı bellek içi
doğrulamasının ardından geri alma (rollback) için `patches/<name>.patch` altında
commit'lenmiş tam bir `@omnitron-dev/prism@<semver>` yamasını (`<= 1 MiB`
normal Git blob'u, `pnpm-workspace.yaml` tarafından referans verilen ve lockfile
içinde SHA-256 ile sabitlenmiş) saklayabilir; doğrulanan yama
`plan.before.rollbackPatch` altında görünür (inceleme özeti kapsamındadır), aday
sürüm ise **hiçbir** `@omnitron-dev/*` yaması olmadan farklı bir `@omnitron-dev/prism`
sürümüne ve framework commit'ine geçmelidir. Bkz.
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md).
Dev SDK'yı kullanan uygulamaları durdurduktan sonra, proje lockfile'ındaki dağıtımla
eşleşen komutu seçin.

| Proje dağıtımı | Geliştirmeden dönüş | Doğrulama |
| --- | --- | --- |
| npm paketleri | `omnitron sdk registry` | Yüklü sürümler ve SHA-512, dondurulmuş registry lockfile'ı ile eşleşir. |
| Commit'lenmiş SDK arşivleri | `omnitron sdk vendored` | Arşiv Git blob'ları, lockfile hash'leri, yüklü paket dosyaları ve geçişli framework bağımlılıkları eşleşir. |

Sürüm derlemeleri için bu girdiyi zorunlu kılmak üzere kök paket manifestinde `omnitron.release.frameworkInput` değerini `"registry"` veya `"vendored"` olarak ayarlayın. Vendored bir sürüm için `--omni-commit` ile tam framework revizyonunu ve yeniden üretim için kaynak deposunu sağlayın. Derleyici, projeyi kurmadan önce arşivleri kontrol eder. Bir dağıtım geçişi kesintiye uğradıysa `omnitron sdk recover` komutunu kullanın.

## Bir artifact'ı yeniden derleme {#rebuilding-an-artifact}

Hedefli bir derleme, daemon ile aynı stack adlarını çözümler. Temiz checkout
içindeki kayıtlı dizinden `omnitron.stacks.json` dosyasını okur, ardından ad
çakışmalarında öncelik vererek ekosistem dosyasındaki bildirimleri uygular.
Artifact seçimi, veritabanı migrasyon programları ve gateway statik dosyaları
bu çözümlenmiş eşlemeyi kullanır. Geçersiz bir stack dosyası derlemeyi durdurur.

Ekosistem yapılandırmasını içeren dizini kaydedin. Derleyici tüm depoyu seçilen
commit'te klonlar ve bu yapılandırmayı kayıtlı yolundan okur. Oradan başlayarak
depo köküne kadar en yakın commit'lenmiş `pnpm-lock.yaml` dosyasını bulur.
Bağımlılık kurulumu, çalışma alanı derlemeleri ve gate'ler bu lockfile'ın
bulunduğu dizine aittir. İç içe geçmiş bir yapılandırma monorepo lockfile'ını
paylaşabilir. Manifest, göreli yolunu `project.directory` içinde kaydeder.

`@omnitron-dev/titan` paketini her önyükleme (bootstrap) uygulamasının çalışma zamanı
bağımlılığı olarak bildirin. Paketleme sırasında derleyici, bunun genel giriş
noktasını yüklü uygulama grafiği içinde çözümler. Yalnızca bir üst çalışma alanı
tarafından sağlanan bir Titan bağımlılığı, bir arşiv yazılmadan önce bu kontrolde
başarısız olur.

Temiz proje ve framework commit'lerinden, depoya işlenmiş lockfile'lar ve bunların
sabitlenmiş paket yöneticisiyle derleyin. Temiz bir framework paketindeki derleme
zaman damgası commit zamanıdır; sürüm kaydı ise derlemenin gerçekte ne zaman
çalıştırıldığını kaydeder. Git meta verisi olmayan bir kaynak dışa aktarımı, derleme
damgası için tam Unix saniyesi cinsinden `SOURCE_DATE_EPOCH` sağlayabilir. CI,
bağımsız olarak derlenip paketlenmiş iki arşivin SHA-256 değerlerini karşılaştırır
ve dosya içeriğini ya da çalıştırılabilirlik iznini değiştirmenin hash'i
değiştirdiğini doğrular.

Eşit arşiv hash'leri teslim edilen baytları tanımlar. Tek başlarına çalışan bir
işlemi tanımlamazlar veya macOS için derlenmiş yerel (native) bağımlılıkların
Linux üzerinde çalışacağını kanıtlamazlar. Bir stack'i kontrol ederken başlatma
alındısını ve hedefin çalışma zamanını kullanın.

### Derleme depolamasını seçme {#choose-build-storage}

Yerel derleyici, sürüm kataloğu, artifact incelemesi ve budama (pruning) aynı
`OMNITRON_RELEASES_DIR` değişkenini kullanır. Bu değişken olmadan sürümler
`$OMNITRON_HOME/releases` altında (varsayılan: `~/.omnitron/releases`) yer alır.
Kaynak checkout'larını, yüklü derleme bağımlılıklarını, günlükleri ve artifact'ları
özel bir diske yerleştirmek için bu değişkeni hem denetleyicinin (controller) hem de
CLI'ın ortamında ayarlayın.

Önce dizinleri bağlanmış (mounted) bir derleme diskinde oluşturun. Örneğin:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Sürüm dizini mutlak bir yol olmalı ve zaten mevcut olmalıdır. Erişilemeyen bir
disk işlemi başarısız kılar; Omnitron yedek bir bağlama yolu oluşturmaz veya
sistem diskine geri dönmez. Geçici derleme çıktıları, işletim sisteminin geçici
kök dizini (macOS/Linux'ta `TMPDIR`, Windows'ta `TEMP`/`TMP`) altında benzersiz
bir özel dizin kullanır. Her alt işlem bu özel dizini alır; normal tamamlanma,
başarısızlık ve iptal durumunda dizin kaldırılır. Derleme işleminin ani
sonlanması geride geçici veri bırakabilir. Testler Unix soketleri oluşturduğunda
geçici kök yolunu kısa tutun. `--keep-source` kaynak checkout'larını saklar,
ancak geçici dosyaları saklamaz.

Depolama seçimi ana makineye (host) aittir. Derleme bazlı ortam geçersiz kılmaları
bu yolları değiştiremez. Dizini değiştirmek mevcut bir kataloğu taşımaz:
artifact'larını ve kayıtlarını koruyun ve herhangi bir yer değişikliğini etkin
derlemeler ve dağıtımlarla koordine edin. Çalışan bir denetleyici aynı ayarı
normal, incelenmiş etkinleştirme yoluyla almalıdır.

### Ayrı bir çalışma kopyasını doğrulama {#qualify-a-separate-working-copy}

Her checkout'ta bağımlılıkları, projenin sabitlediği Node hedefini ve pnpm sürümünü kullanarak kurun. `verifyDepsBeforeRun: error` ayarını koruyun. Başka bir checkout'un tüm `node_modules` dizinine verilen bir sembolik bağ, o checkout'un çalışma alanı durumunu ve bağlantılarını da yeniden kullanır; kilit dosyalarının eşleşmesi tek başına bunu bu checkout'un kurulumu hâline getirmez. Bunun yerine paket yöneticisinin [içerik adreslenebilir deposunu](https://pnpm.io/symlinked-node-modules-structure) paylaşın. Temiz bir checkout üzerinde projenin tanımlı kontrollerini normal şekilde çalıştırın:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Depo gerekli tüm paketleri zaten içeriyorsa kurulum için `--offline` kullanın. Eksik bir paket, başarısız olmuş bir ön koşuldur. Kilit dosyasını, arşiv bütünlük kontrollerini ve izin verilen derleme betiklerini bozmadan koruyun. Altta yatan bir test ikili dosyasını doğrudan çalıştırmak bir hatayı teşhis etmeye yardımcı olabilir, ancak normal paket yöneticisi giriş noktasının başarılı olduğunu kanıtlamaz. Yerel (native) bağımlılıklar seçilen Node, işletim sistemi ve mimari ile eşleşmelidir.

Çalışma kopyası kontrolleri, o çalıştırma sırasında mevcut olan dosyaları kapsar. Bir sürüm için hedeflenen kaynağı commit'leyin ve mevcut derleyiciyi (builder) kullanın. Derleyici temiz klonlar oluşturur, dondurulmuş kilit dosyasından kurulum yapar ve tanımlı geçitleri (gates) ve yapıtları kaydeder. Satıcı tarafından sağlanmış (vendored) framework arşivleri için tam kaynak revizyonunu ve bunu içeren yerel bir depoyu sağlayın; derleyici bunların baytlarını yeniden üretir ve doğrular. Yeniden üretim, Turbo önbellek okumaları devre dışı bırakılmış hâlde framework'ün tanımlı `pnpm run build` komutunu (tüm yardımcı üretim/bildirim adımları dâhil) yürütür. Kısmi bir görev listesini bunun yerine koymaz. Uygulama kurulumu veya geçitler çalıştırılmadan önce sonucun, commit'lenmiş her arşivin SHA-512 değeriyle eşleşmesi gerekir. Yerel bir Git deposu desteklenen bir kaynaktır ve push gerektirmez.

Mevcut SDK paketi derlemeleri, derleyiciyi (compiler) çalışma alanı kilit dosyasından çözümler. Geçmiş bir SDK için, o revizyonun gerektirdiği derleme araçlarını yalıtılmış derleyicinin `PATH` değişkeninde bulundurun. Derleme betikleri `npx` çağırıyorsa, sabitlenmiş Node.js dağıtımıyla birlikte gelen npm CLI'ını dâhil edin. Tam sürümü doğrulamadan önce paketin tanımlı derlemesini aynı imajda, aynı `PATH` ve ağ politikasıyla çalıştırın. Tam derlemenin alındısı, ortaya çıkan yapıtları tanımlar.

Yalıtılmış bir denetleyici (controller) dizini, doğrulama kayıtlarını ve çıktılarını çalışan bir denetleyicinin kayıt defterinden uzak tutar. Deneme için yeni bir dizin oluşturun, daemon'ını durdurulmuş hâlde bırakın ve her iki komut için de aynı dizini kullanın:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Bir monorepo içinde iç içe olabilen, `omnitron.config.ts` dosyasını içeren dizini kaydedin. Geçitleri (gates) çalışma alanının `package.json` dosyasındaki `omnitron.release.gates` üzerinden veya mevcut `scripts/gates.mjs` dosyası üzerinden (sabitlenmiş commit'te normal bir Git blob'u olmalıdır) tanımlayın; ikisini birden asla kullanmayın. İsteğe bağlı `omnitron.release.gateTimeoutMinutes`, tanımlı `omnitron.release.gates` adlarını tam dakikalık zaman sınırlarıyla eşler (`1..1440`, varsayılan `120` dakika, her `GateOutcome.timeoutMs` içinde kaydedilir). Derleyici; yaşam döngüsü kancalarının checkout sonrası geçit politikasını değiştirememesi için kurulumdan sonra ve **her** geçit betiğinden önce `package.json` geçit adlarını, zaman aşımlarını, `omnitronEsbuildRecovery` Git girdilerini ve betik gövdelerini — ayrıca `scripts/gates.mjs` varlığını/türünü — sabitlenmiş Git commit'ine karşı doğrular. İkisi de yoksa bildirim (manifest) `not-run` kaydı düşer; bir yapıtın varlığı testlerin geçtiğine dair kanıt değildir. `OMNITRON_HOME` denetleyici durumunu yalıtır; test veritabanlarını, uygulama portlarını veya harici servisleri yalıtmaz. Bunları projenin kontrolleri için ayrıca yapılandırın.

### Paket yöneticisi çözümleme semantiğini koruma {#keep-package-manager-resolution-semantics}

Denetlenmiş bir sürüm, dondurulmuş kilit dosyasından kurulan üretim bağımlılık grafiğini korur. Derleme yeniden kullanımı; etkin pnpm geçersiz kılma (override) kurallarını, bunların sıralamasını ve yerel geçersiz kılma arşiv içeriklerini hash'ler. Bu nedenle sürüm nitelikli dosyalar, takma adlar (aliases), üst öğeye özgü seçiciler ve bağımlılık kaldırmaları, başka bir paket yöneticisinin kurallarına dönüştürülmeden aynı derleme kimliğine katılır. Aynı yoldaki arşiv baytlarının değiştirilmesi yeniden kullanımı geçersiz kılar; başka bir geçici yoldaki özdeş bir checkout ise geçersiz kılmaz. Yerel geçersiz kılma arşivleri seçili çalışma alanı içinde kalmalı ve doğrulanmış baytlarını korumalıdır.

npm ile kurulabilir bir kaynak paketi farklı bir çıktıdır. Desteklenen geçersiz kılma biçimleri daha dardır. Özellikle pnpm'in `parent>child` seçicisi doğrudan bir alt öğeyi hedeflerken, npm'deki iç içe bir geçersiz kılma daha derin alt öğeleri de etkiler. Omnitron, etkisini genişletmek yerine desteklenmeyen bir dönüştürmeyi reddeder. Sürüm nitelikli yerel arşivler de denetlenmiş sürüm yolunu gerektirir:

```bash
omnitron release build <project>
```

Bu işlem, seçilen hedef için doğrulanmış kurulu grafiği paketler. Kaynak, kilit dosyası, arşiv veya çalışma zamanı kabul (admission) kontrollerini gevşetmez. Yerel [pnpm geçersiz kılma semantiğine](https://pnpm.io/settings/dependency-resolution#overrides) ve [npm paket geçersiz kılma semantiğine](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) bakın.

### Depo kimliğini kimlik bilgilerinden ayrı tutma {#keep-repository-identity-separate-from-credentials}

Depo adresleri CLI, Console ve dışa aktarılan bildirimlerde (manifest) herkese açık derleme kökeni (provenance) hâline gelir. Kimlik doğrulama için bir Git kimlik bilgisi yardımcısı veya SSH aracısı (agent) kullanın. Sürüm derlemeleri; HTTP kullanıcı bilgisi, parola, sorgu parametresi veya parça (fragment) içeren uzak URL'leri klonlamadan veya bu adresleri kaydetmeden önce reddeder. Olağan SSH kullanıcı adları ve yerel depo yolları desteklenmeye devam eder.

Mevcut güvenli olmayan veya hatalı biçimlendirilmiş bir bildirim, tamamlanmamış bir derleme olarak sunulmaz; güvenli bir reddetme nedeni ile **invalid manifest** (geçersiz bildirim) olarak raporlanır. Katalog, gömülü üretici bildirimleri dâhil olmak üzere ham meta verilerini gizli tutar. Kabul (admission) işlemi, sabitlenmiş baytlarını değiştirmeden aynı kimlikleri kontrol eder. Doğrulanmış özgün bir bildirimi geri yükleyin veya kimlik bilgisi içermeyen bir uzak depo ile yeni bir sürüm oluşturun; seçili bir bildirimi düzenlemek özetini (digest) geçersiz kılar.

### Bağımsız proje işlemleri {#independent-project-operations}

Bir proje ekibi CLI üzerinden veya Console'daki **Releases → Build** bölümünden bir denetleyici derlemesi gönderebilir. Her ikisi de aynı Netron servisine gönderim yapar. Döndürülen iş kimliği (job ID), işi istemciler genelinde tanımlar. İstemciyi kapatmak, işi denetleyici gözetimi altında bırakır.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Kurulu araçları, derleme yuvalarını ve yayımlama desteğini incelemek için `omnitron --json release preflight` komutunu çalıştırın. Console derleme iletişim kutusu aynı yetenekleri okur ve tek bir özel derleyiciye sahip eski denetleyicilere saygı duyar. Farklı projeler eşzamanlı olarak derlenebilir. Yinelenen bir gönderim mevcut iş kimliği ile reddedilir. İşi takip etmek veya iptal etmek için bu kimliği kullanın. Denetleyici varsayılan olarak en fazla iki derleme veya tek CPU'lu bir derleyicide bir derleme başlatır. CPU, bellek, disk ve test servisi kapasitesiyle eşleşmesi için örnek yapılandırmasında `releaseBuildConcurrency` değerini ayarlayın. Diğer projeler gönderim sırasına göre bekler. Kuyruğa alınmış bir işi iptal etmek, onu kurulum veya yürütme öncesinde kaldırır. Çalışan her işin kendi kaynak dizini, günlükleri, süreç grupları ve iptal sinyali vardır.

Kuyruktaki ve çalışan işler projenin **Releases** görünümünde görünür. Genel çalışma alanı projeler genelindeki etkin işleri gösterir. Operatörler bir işi iptal edebilir. İzleyiciler (viewers) ilerlemesini inceleyebilir. Ortam geçersiz kılmaları yönetici erişimi gerektirir. İş geçmişi ortam adlarını korur ancak değerlerini gizler. Bir denetleyici yeniden başlatıldıktan sonra nihai bir bildirim sonucu kurtarır. Tamamlanmamış bir iş kesintiye uğramış olarak tanımlanır ve inceleme için erişilebilir durumdadır. Yeniden denemek için yeni bir gönderim yapın.

#### Doğrulanmış bir sürümü dağıtma {#deploy-a-qualified-release}

Node çalıştırılabilir dosyası, ABI ve libc dâhil olmak üzere yürütme hedefiyle eşleşen bir makinede derleyin. Ön plan `release build` giriş noktası, çalışan bir denetleyicisi olmayan yalıtılmış CI derleyicilerini destekler. Yapılandırılmış, paylaşılan S3 uyumlu bir sürüm deposu, doğrulanmış sürümleri bir derleyici ile denetleyici arasında taşır. Dizin (index), tüm baytlar ulaştıktan sonra yayımlanır. Güncel yazıcılar her yükü (payload) SHA-256 ile adresler ve koşullu bir S3 PUT kullanarak format 2 dizini işler (commit). Aynı kimlik altında farklı derlemelere sahip eşzamanlı yayıncılar kazanan yükün üzerine yazamaz. Aynı derlemenin eşzamanlı ölçümleri mevcut dizinle birleştirilir. Okuyucular sürümü kurmadan önce her yükü ve bildirimi doğrular.

Format 2 yazma işlemlerini etkinleştirmeden önce paylaşılan bir depodan yayımlama veya çekme yapan denetleyicileri yükseltin. Güncel okuyucular format 1'i de kabul eder. Değiştirilmemiş eski bir dizin format 1'de kalır. İçeriğinin güncellenmesi veya bir onarım başlatılması doğrulanmış bir format 2 anlık görüntüsü yayımlar. Hâlihazırda kurulu olan uygulamalar yerel seçimlerini kullanır. S3 uç noktası koşullu PUT'ları ve güçlü ETag'leri desteklemelidir.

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

Denetleyici yapılandırılmış bir hedef bildirdiğinde, **Releases → Build a release** seçeneği **Publish verified build to shared store** seçeneğini sunar. Her iki istemci de aynı işi gönderir. Yayımlama, tüm geçitler geçtikten ve istenen yapıtlar derlendikten sonra başlar. Nihai alındı dizin SHA-256 değerini içerir. Bir denetleyici yanıtı kaybederse, işi inceleyin ve tamamlanan derlemeyi uzlaştırmak için `release push <id>` komutunu kullanın. Yalıtılmış bir derleyici hâlâ ön plan derlemesi çalıştırabilir ve denetlenmiş dizinini yapılandırılmış bir makineden `release push` ile yayımlayabilir.

**Releases → Deploy** ve yığının (stack) sürüm iletişim kutusu bir katalog seçimini veya tam bir sürüm kimliğini kabul eder. İlk kontrol salt okunurdur. **Fetch and verify**, eksik bir sürümü denetleyici kataloğuna aktarır ve hedef kabulünü (admission) yineler. Hazırlık aşaması ayrıca yerel bir yığın için kurulu arşivleri hazırlar (stage). Aynı eksik sürümü isteyen farklı yığınlardaki operatörler indirmeyi paylaşır. Tamamlanmamış bir yerel dizin inceleme amacıyla olduğu gibi bırakılır. Açık bir `stack start --release` komutu, yapılandırılmış depodan kendisi çekme işlemi yapabilir. Otomatik sürdürme kurulu seçimi kullanır.

Başlatma sırasında etkileşimli CLI ve Console, seçili proje, yığın ve sürüm için değişen düğüm (node) ve uygulama gözlemlerini gösterir. Yürütme devam ederken iletişim kutusu yığını açabilir. Tamamlanmış bir aktarım veya erişilemeyen bir ilerleme akışı başlatmayı sonlandırmaz. Dağıtımdan sonra başlatma alındılarını ve uygulama hazırlık durumunu inceleyin. Geri alma (rollback), aynı kabul ve başlatma işlemleri aracılığıyla önceki doğrulanmış sürümü kullanır. Bir geçiş (migration) kalıcı verileri değiştirdiğinde veritabanı uyumluluğunu kontrol edin ve yığına özgü bir kurtarma noktası saklayın.

Derleme yuvaları ve dağıtım kiralamaları (leases) farklı kaynakları korur. Ayrık düğümlerde projeler bağımsız olarak dağıtılır. Değişmez (immutable) dağıtımlar, paylaşılan bir düğümdeki tanımlı bir yazıcı için beş dakikaya kadar bekler. Yığın bildiriminde `settings.deploymentLeaseWaitSeconds` değerini 0 ile 1800 arasında ayarlayın. Sıfır değeri çekişmeyi hemen bildirir. `stack progress` ve Console dağıtım görünümü meşgul düğümü ve onu tutan yığını gösterir. Bekleme sırasında edinilen diğer düğümler serbest bırakılır. Çekişmeden sonraki ilk değişiklikten önce yeni bir kabul kontrolü yapılır. Çözümlenmemiş bir uzak komut inceleme gerektirir. Değişmez bir dağıtımın kiralamalarını edinmek için tüm hedef düğümler erişilebilir olmalıdır.

Kontrol düzlemi tasarımı, paylaşılan ana makineler için sahiplik sınırlarını ve hata senaryolarını açıklar. [Çoklu proje dağıtım denetimi ve tasarımı](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrasyon kökenini inceleyin {#inspect-migration-provenance}

Bir uygulama artefaktı, sahip olduğu Git paketini `artifacts[].packageSource` alanında kaydeder. `migrations` eşlemi izlenen migrasyon dosyalarını tanımlar; `migrationPrograms` ise dosya adlarında `migrations` geçmeyen kayıt defterleri dahil olmak üzere açıkça bildirilen giriş modüllerini tanımlar.

Bildirilen her giriş; kaynak yolunu, Git blob'unu ve SHA-256 özetini, ayrıca fiilen paketlenen kapanıştan (closure) derlenen yolu ve SHA-256 özetini kaydeder. Derleyici (builder), dağıtımla aynı veritabanı sahipliğini ve yığın geçersiz kılmalarını kullanır. `--for <stack>` ile yalnızca o yığının bildirimlerini kaydeder. Seçili bir yığın olmadığında yapılandırılmış yığınları birleştirir ve çakışan bağlamaları reddeder. Uygulama veya migrasyon kodunu değerlendirmeden fiziksel dosyaları ve commit edilmiş kaynak baytlarını doğrular.

Program kökeni, bir veritabanında hangi migrasyonların çalıştırıldığını kanıtlamaz ve içe aktarılan her kaynak dosyanın envanterini de çıkarmaz. Bir migrasyon eklendiğinde kayıt defteri değişebilir; parmak izi, değişmez migrasyon dosyası eşleminden ayrıdır. Uygulanan migrasyon gövdelerini veritabanı geçmişiyle karşılaştırma sorumluluğu yine paylaşılan Kysera çalıştırıcısındadır. İçe aktarılan uygulamalar üreticinin kayıtlarını korur. Eski bir artefakttaki eksik kayıtlar **bilinmiyor** anlamına gelir ve boş bir migrasyon dosyası eşlemi, migrasyon programlarının bulunmadığını kanıtlamaz.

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

`trustedManifestSha256` değerini, incelenen depodan bağımsız olarak gözden geçirilmiş sürüm seçiminden edinin. Sonuç; tüketici artefaktını, özgün üreticisini ve hedefini, doğrulanmış kapanışı ve istenen her dosyanın boyutu ile SHA-256 özetini içerir. Varsayılan depo `releasesRoot` ile geçersiz kılınabilir.

İnceleme; sürüm yükleme, sınırlı arşiv çıkarma ve eksiksiz kapanış doğrulaması mekanizmalarını yeniden kullanır. İnceleme makinesinden farklı bir hedefi kabul eder ve hiçbir zaman uygulama kodunu içe aktarmaz, bir sahip (owner) başlatmaz veya kurulum kaydı tutmaz. İstenen dosyalar fiziksel normal arşiv üyeleri olmalıdır. Özet hesaplama akış (stream) üzerinden yapılır; `includeContents` dosya başına en fazla 4 MiB ve istek başına en fazla 16 MiB içeriğe izin verir. Başlatma girişine ek olarak en fazla 64 dosya istenebilir. Özel geçici kopyalar hem başarı hem de başarısızlık durumunda silinir. Mevcut tam ağaç doğrulayıcısının kaynak sınırları geçerliliğini korur.

Bu işlem dağıtım iznini, geçilen sürüm kapılarını, uygulama davranışını veya migrasyon güvenliğini değil; güvenilen bildirim belgesine (manifest) karşı bütünlüğü kanıtlar. Kayıtlı bir derlenmiş başlatma girişi, kapanışı veya hedefi olmayan eski bir arşiv reddedilir. Paylaşılan yükleyici, seçilen sürümdeki tüm arşivleri doğrular; dolayısıyla eksik veya bozuk bir kardeş artefakt da incelemenin reddedilmesine yol açar.

### Çalıştırma hedefini eşleştirin {#match-the-execution-target}

Denetlenmiş bir uygulama arşivi; derlenmiş kodunu, üretim bağımlılıklarını, kurulu isteğe bağlı paketlerini ve çözümlenmiş eş (peer) bağımlılıklarını içerir. Arşivi hedef işletim sistemi, mimari, Node ikili dosyası ve libc ile derleyin. `omnitron release show <release>` ve **Releases → Built with** hedefi görüntüler. Daha eski bildirim belgeleri *Target not recorded* gösterir. JSON çıktısı Node yürütülebilir dosyasının özetini (digest) de içerir.

Uygulama kendi eksiksiz SDK'sına ve önyükleme (bootstrap) bağdaştırıcısına sahiptir. Yerel ve uzak kurulum aynı arşivlenmiş bağımlılık grafiğini korur: paket baytları, eş bağımlılıklar, isteğe bağlı bağımlılıklar ve modül kimlikleri derleme tarafından kabul edilenlerle aynı kalır. Bağımsız olarak güncellenen bir sahip, süreç denetimini ve birebir aynı Node yürütülebilir dosyasını sağlar; uygulamanın Titan veya Omnitron paketlerini değiştirmez. Uygulama SDK commit'i ile sahip commit'i ayrı kimliklerdir ve farklı olabilir.

Her iki yol da aynı sınırlı arşiv çıkarma ve kapanış doğrulamasını kullanır. Çalıştırmadan önce arşiv özetini ve boyutunu, derlenmiş başlatma girişini, özel paket grafiğini, tüm yükü, hedefi ve izin verilen Node seçeneklerini doğrularlar. Denetlenmiş teslimat, bağımlılıkları kurmadan veya grafiği yeniden bağlamadan çevrimdışı çalışır. Bir uyuşmazlık işlemi nedeni ile birlikte reddeder; kurulu bir arşivi değiştirmek yerine gereken hedef için yeniden derleyin veya bildirilen girdiyi onarın.

Uzak kabul ve denetlenmiş teslimat aynı kimliği doğrulanmış yerel sahip yoklamasını (probe) kullanır. Bu yoklama kayıtlı denetleyiciyi (supervisor), çalışan süreci, mühürlü çalışma zamanını ve özel Netron yerleşik çalıştırma protokolü 1'i doğrular. Yoklama, hedefi denetleyiciden ve SSH oturum kabuğundan bağımsız olarak sahibin gerçek Node yürütülebilir dosyasıyla ölçer. Kabul aşaması platformu, mimariyi, Node sürümünü, yerel ABI'yi, yürütülebilir dosya SHA-256 özetini ve libc'yi her artefaktın üreticisiyle karşılaştırır. Eşleşen bir çerçeve (framework) commit'i bu kanıtın yerini tutamaz; farklı çerçeve commit'leri geçerlidir.

Alıcı arka uç, onaylanmış çalışma zamanından çıkarıcıyı (extractor) sağlar; sahip ise çalıştırma bağlamasını sağlar. Sahip kimliği, PID ve denetleyici dönemi (epoch) teslimat, kayıt ve başlatma öncesinde denetlenir. Bilinmeyen bir protokol, eşleşmiş (coupled) arka plan servisi veya değişmiş yetki işlemi reddeder. Bu denetimler mevcut rol ve alıcı yalıtımı (recipient-fencing) gereksinimlerini korur; düğümler arası bir işlem (transaction) değildir. Daha eski bir sahip, daha yeni başlatma makbuzu yeteneklerini talep etmeden uygulamasının kendi uyumlu SDK'sını çalıştırabilir.

İsteğe bağlı `NODE_OPTIONS=--max-old-space-size=<MiB>` ayarı arşivde kayıtlı değerle eşleşmelidir. Ek modül yolları, yükleyiciler (loader) ve ön yüklemeler (preload) onaylanamaz. Başlatma sonrasında sahip; uygulama giriş noktasını, çalışma zamanını ve kurulu dosya ağacını doğrular. Başlatma makbuzu, CLI ve Console'un teslimat geçmişini bir sürecin fiilen çalıştırdığı sürümden ayırt etmesini sağlar.

### Kaybolan yanıt sonrası uzak başlatmayı yorumlayın {#remote-start-evidence}

Kesintiye uğrayan bir bağlantı iki ayrı soru bırakır. Alıcı düğüm uygulamayı başlattı mı? Denetleyici hangi sürümün çalıştığını doğrulayabiliyor mu? Başlatmayı tekrarlamadan önce alıcının başlatma makbuzunu, çevrimiçi uygulama sayısını ve uygulama sağlığını kontrol edin.

Denetleyici, bir SSH yanıtı kaybolduktan sonra alıcının kapsamlandırılmış tanılama bilgisini okuyabilir. Bekleyen bir sonucu, zaman aşımını, kopan arka plan servisi bağlantısını ve değişen yapılandırmayı ayırt eder. Kısmi bir başlatma, çevrimiçi uygulama sayısını içerebilir. Ham CLI çıktısı alıcı düğümde kalır.

Tamamlanmamış tek denetimler ilk Docker sağlık yoklamaları olduğunda, hazırlama (provisioning) işlemi iki dakikaya kadar bekleyebilir. Uygulama kurulumundan önce aynı kapsayıcı (container) kimliklerini ve eksiksiz hazırlama sonucunu denetler.

### Yerel bir yığını sabitleyin {#pin-a-local-stack}

Yerel bir yığın, uygulama kodunu geliştirici çalışma kopyasından (checkout) ayrı tutabilir. Seçilen sürümü, gelecekteki başlatmalarda kullanılacak arşivi ve bildirim belgesini tanımlar. Kayıtlı projenin yapılandırması yine çalışma dizinlerini, ortamı, veri konumlarını ve altyapıyı sağlar. Hiç sürüm seçmemiş bir yığın, çalışma ağacından başlatılmaya devam eder.

Kabul aşaması, yapılandırmanın kaynak girdilerini sürüm commit'i ile karşılaştırır. Göreli içe aktarmalar aynı depo içindeki herhangi bir yerdeki kardeş yapılandırmalara veya paylaşılan dosyalara ulaşabilir; bu dosyalar ve gönderilen yapılandırma dizinleri denetime katılır. Kullanılan bir sembolik bağlantı ile çözümlenen hedefinin her ikisi de denetime katılır: yalnızca bağlantıyı değiştirmek, aynı güncel baytlara sahip başka bir yapılandırmayı sessizce seçemez. Dizin yollarındaki bağlantılar dahil olmak üzere kullanılan her bağlantı izlenmelidir; çözümlenen hedefi aynı depo içinde kalmalı ve yoksayılan (ignored) bir kaynak girdi olmamalıdır. Aynı kurallar gönderilen yapılandırma dosyalarının kullandığı bağlantılar için de geçerlidir. İzlenmeyen veya depo dışına taşan bağlantılar, yoksayılan hedefler, depo dışından içe aktarılan kodlar ve kendi doğrulanmış bağlaması olmayan bir Git alt modülü içindeki kaynaklar kabulü reddeder.

Bir girdi envanteri hatası hazırlığı durdurur; denetlenen dosya kümesini sessizce daraltmaz. Yapılandırma tarafından açıkça okunan makineye özgü gizli bilgiler gibi sıradan yoksayılan çalışma zamanı dosyaları, baytları sürüm commit'ine karşı doğrulanmayan çalışma zamanı girdileri olarak kalır. Bu istisna, yoksayılan içe aktarılmış kodu veya kullanılan bir sembolik bağlantının yoksayılan hedefini kabul edilebilir kılmaz. Bir kaynak makbuzu, güvenilen yapılandırma kodunun okuyabileceği her harici dosyayı veya hizmeti onaylamaz.

1. Proje sürümünü yerel çalıştırma hedefi için derleyin. Her uygulamanın paketlenmiş bir girişe ve eksiksiz bir üretim bağımlılık grafiğine ihtiyacı vardır. Önyükleme uygulamaları kendi uyumlu Titan ve Omnitron bağdaştırıcısını çözümlemelidir. Varsayılan olarak paketlenen önyükleme `dist/bootstrap.js` dosyasıdır. Paket içinde farklı bir derlenmiş JavaScript dosyası seçmek için uygulamanın `releaseEntry` ayarını belirleyin.
2. `omnitron --json stack prepare-release <project> <stack> <release>` komutunu çalıştırın. Hazırlama, arşivleri doğrular ve bunları özel bir dizinde aşamalandırır. Yığın trafik sunarken çalışabilir. Başarılı bir hazırlama `prepared: true`, `ok: false`, `state: "requires-stop"` bildirebilir. Dosyalar hazırdır, ancak etkin uygulamalar hala önceki kodu kullanmaktadır. Bağımsız sahipliğe sahip yerel bir yığın için `declarations: "refresh-required"`, denetleyicinin korumayı gözden geçirebilmesi için bu spesifik adaydan bildirimlere ihtiyaç duyduğu anlamına gelir. Bir yönetici, mevcut dağıtım hizmet verirken `omnitron topology refresh <project> <stack> --release <release>` komutunu çalıştırır. Uygulama bazındaki yakalama hatalarını inceleyin. Kabulü tekrar denetleyin ve durdurmayı planlamadan önce gerçek kaynakları gözden geçirmek için `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` komutunu çalıştırın. Durdurma gerektiren bir yerleştirme yine bu durumu bildirir.
3. `omnitron --json stack status <project> <stack>` çıktısından mevcut seçimi kaydedin ve bir uygulama bakım penceresi üzerinde mutabık kalın. Veritabanlarını ve diğer yığın kapsayıcılarını çalışır durumda tutmak için `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` çıktısını gözden geçirin, ardından aynı modu `--review <digest>` ile çalıştırın. Bu işlem uygulamaları durdurur, otomatik devam ettirmeyi devre dışı bırakır ve altyapı sahipliği ile seçilen sürümü korur. İlerlemeden önce her durdurma makbuzunu onaylayın. `--keep-infrastructure` bayrağını yalnızca gözden geçirilen plan kapsayıcıların kaldırılmasını içeriyorsa çıkarın. Kurtarma için önceki sürümü veya çalışma ağacını erişilebilir tutun.
4. `omnitron stack start <project> <stack> --release <release>` komutunu çalıştırın. Uygulama hazırlığını ve kaynağa özgü sağlık denetimlerini doğrulayın. Denetleyici kurtarması dahil olmak üzere sonraki yalın bir başlatma aynı bildirim belgesini seçer. Proje yeniden yüklemeleri fiziksel sürüm girişini korur.

Denetleyici seçilen kimliği ve bildirim belgesi SHA-256 özetini SQLite'ta saklar. Sahip, tanımları değişirken uygulamaları yalıtılmış (fenced) tutar. Geçiş sırasında sahip bir onay (acknowledgement) kaybederse, işlemi tamamlamak için açık bir başlatma komutu vermeden önce yığını inceleyin. Değişmiş veya eksik sürüm içerikleri başlatmayı engeller.

Denetleyici çökmesi sonrası kurtarmayı test etmeden önce, yeni nesil için `execution.recovery.status` değerinin `ready` olduğunu doğrulayın. Bir uygulamayı durdurmak veya başlatmak önceki sertifikayı geçersiz kılar. Bir sonraki sertifikadan önce meydana gelen bir çökme, yerleşik sahibin uygulamalarına hizmet vermeye devam etmesine ve denetleyicinin (supervisor) mutabakat için beklemesine yol açar. Bkz. [Arka uç çökmesi sonrası kurtarma](./backend-handoff.md#recovery-after-a-backend-crash).

Geri almak (rollback) için etkilenen uygulamaların durduğunu doğrulayın ve önceki sürüm kimliğiyle aynı başlatma komutunu çalıştırın. Özgün kaynak çalışma ağacıysa `omnitron stack start <project> <stack> --working-tree` kullanın. Bu seçim sonraki yeniden başlatmaları etkiler. Kesinti sırasında gerçekleşen veritabanı migrasyonları, harici yazma işlemleri ve gelen olaylar kendi uyumluluk ve kurtarma planını gerektirir. Kod geri alması bu verileri geri yüklemez.

Yerel sabitleme, macOS veya Linux üzerinde bağlı bir bağımsız çalıştırma sahibini ve derleme zamanında kaydedilen Node yürütülebilir dosya özetini gerektirir. Başka bir denetleyiciye ait bir tahsis, sürümünü o denetleyiciden alır. Değişebilir bir çalışma ağacı statik dizini sunan yerel bir ağ geçidi (gateway) bu sürüm seçimini kullanamaz. Arşiv dışındaki bir betiğe veya sembolik bağlantıya dayanan bir uygulama, sabitlenebilmek için önce o bağımlılığı paketlemelidir.

### Yerel bir yığının uygulamalarını değiştirme {#changing-a-local-stacks-applications}

Yerel bir yığına uygulama eklendiğinde veya yığından uygulama kaldırıldığında da aynı sürüm hazırlığını, gözden geçirilmiş durdurmayı ve açık başlatmayı kullanın. Sabitlenmemiş (unpinned) bir geliştirme yığını, kayıtlı yapılandırmasıyla aynı sahip sözleşmesini kullanır. Sahip `stoppedStackReconciliation@1` yeteneğini duyurmalıdır. CLI `stack prepare-release` komutu ve Console'un sürüm kabulü ekranı, korunan hangi kayıtların kullanımdan kaldırılacağını gösterir. Daha eski bir sahip, seçilen sürüm değişmeden önce gerekli sahip yükseltmesini bildirir.

1. Önceki yapılandırmayı, sürümü ve veri kurtarma planını saklayın. İçe aktarılan uygulamalar için eksiksiz üretici arşivleri dahil olmak üzere yeni yapılandırmayı ve sürümü hazırlayın. Paylaşılan bir worker'ın yalnızca betik karması (hash), içe aktardığı SDK'yı sabitlemez.
2. **Eski yığının tamamının** durdurulmasını gözden geçirin ve tamamlayın. Korunan envanteri, hedef yapılandırmadan halihazırda kaldırılmış uygulamaları da içerir. Veritabanlarının ve diğer konteynerlerin kalması gerektiğinde `--keep-infrastructure` bayrağını kullanın.
3. Yeni sürümü açıkça başlatın. Sahip, durdurulan nesilleri (generations) bire bir doğrular, geçersiz hale gelmiş kaynak izleyicilerini (source watches) sonlandırır, korunan tanımları günceller ve hedef grafiğin dışındaki kayıtları kullanımdan kaldırır. Ardından normal bağımlılık sırasına göre başlatmayı kabul eder. Günlükler, yapıtlar ve altyapı korunur.
4. Her uygulamanın gözlemlenen sürümünü ve sağlık durumunu doğrulayın. Bir denetleyici (controller) kesintisinden sonra gerçek sahip durumunu inceleyin ve seçilen başlatmayı açıkça yeniden deneyin. Soğuk kurtarma aynı SQLite seçimini okur. Önyükleme ve otomatik devam etme, korunan uygulamaları kendi başına asla kaldırmaz.

Geri alma (rollback) için mevcut yığını durdurun, önceki yapılandırmayı geri yükleyin ve önceki sürümünü açıkça seçin. Daha önce kullanımdan kaldırılmış kayıtlar bu orijinal mühürlü yapıtlardan yeniden oluşturulur. Bayatlamış bir plan, onaylanmamış süreç çıkışı, tamamlanmamış işlem veya başarısız kalıcı yazma işlemi geçişi engeller; bu durum başarılı bir kaldırma olarak değerlendirilmez.

`stoppedStackReconciliation` duyuran bir alıcı üzerinde geri alınabilir tek uygulamalı genişletmeler için `omnitron stack check-release` ve `omnitron stack start`, temiz bir şekilde geri dönmek amacıyla `--infrastructure preserve --add-application <name>` (başlatma bağımlılığı veya migrasyonu olmayan bağımsız tek bir uygulama için) ve `--return-expansion <digest>` (`--deployment-review` ile birlikte) seçeneklerini kabul eder.

Böylece paylaşılan hizmetler yığını mühürlü üretici grafiğini korurken ayrı bir geliştirme yığını HMR sağlayabilir. Mevcut karma bir yığını bölmek yine de o eski yığına ait tüm uygulamaların gözden geçirilmiş tek bir durdurma işlemini gerektirir. Bu yöntem, uygulama bazında kalıcı genel durdurma veya kaynak seçimi sağlamaz ve etkilediği paylaşılan hizmetler gözden geçirilmeden tüm yığının değiştirilmesini güvenli hale getirmez.

### Geliştirme modu ve seçilen sürüm {#development-mode-and-a-selected-release}

Yerel bir yığın, kayıtlı çalışma ağacını ya da seçilen bir sürümü çalıştırabilir. Yerel bir ana bilgisayar (host), `cwd` olarak kullanılan bir proje çalışma kopyası ve `watch: true` ayarı, çalışan kodun o çalışma kopyasından geldiği anlamına gelmez. Her uygulamanın gözlemlenen sürüm kimliğini ve giriş noktasını inceleyin. Paketlenmiş bir statik web sunucusu Vite çalıştırmaz veya HMR sağlamaz; çalışma kopyasını düzenlemek bu sunucuyu güncelleyemez.

Mevcut kalıcı seçim **tüm yığın** için geçerlidir. `stack start --working-tree` tüm uygulamaları için sonraki başlatmaları değiştirir ve bu yığının gözden geçirilmiş bir durdurma işlemini gerektirir. `project reread` seçilen sürümü korur. Şu anda çalışma ağacı ile sürüm kodu arasında uygulama bazında kalıcı bir geçiş mekanizması yoktur. Bunu taklit etmek için kurulu bir yükü (payload) değiştirmeyin veya bir sahip girişini özel olarak yeniden tanımlamayın: bu durum seçimi atlar ve kurtarma sırasında kaybolabilir.

Güvenilir bir uygulama bazlı geçiş; başlatma, yeniden okuma ve tanılamada aynı kalıcı kaynak seçiminin yanı sıra yalnızca seçilen uygulamaları kapsayan bir sahip geçişi gerektirir. Diğer süreç kimliklerini korumalı, bir denetleyici kesintisinden sağ çıkmalı ve geri alma için önceki kaynağı saklamalıdır. Bu sözleşme uygulanıp doğrulanana kadar, paylaşılan bilimsel hizmetler veya üretim hizmetleri içeren bir yığın bir önyüz (frontend) düzeltmesi amacıyla geliştirme moduna geçirilmemelidir.

### Başka bir projeden uygulama kullanma {#use-an-application-from-another-project}

Bir tüketici, bağımsız olarak derlenmiş bir üretici sürümünden tek bir uygulamayı sabitleyebilir. Üretici sürümü denetleyici sürüm deposunda halihazırda mevcut olmalıdır. Kimliğini ve tam `manifestSha256` değerini `omnitron --json release show <release-id>` komutuyla edinin; Console aynı özeti **Releases → Built with → Manifest SHA-256** altında gösterir. Her iki değeri de tüketici yapılandırmasına kaydedin:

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

Tüketiciyi olağan `omnitron release build` komutuyla derleyin. Bu komut üretici kapılarını, arşiv boyutunu ve özetini, dondurulmuş giriş noktasını, paket kaynağını ve yürütme hedefini kontrol eder. Bu kayıtlara sahip olmayan eski bir arşiv içe aktarılamaz. Bir tüketici takma adı (alias), uygulamanın kendi yığınındaki adını değiştirir; arşivi yeniden derlemez veya üreticinin SDK'sını değiştirmez. Tüketici, üretici manifestinin bire bir baytlarını ve arşivini taşır; dolayısıyla tek başına duran üretici sürümü daha sonra depodan kaldırılsa bile kendi kendine yeterli kalır. İç içe geçmiş içe aktarmalar, her üretici referansını ve bağımsız kapı sonuçlarını korur.

**Releases → Artifacts** bölümünde bir uygulamanın kaynağını genişleterek üretici deposunu ve commit'ini, SDK commit'ini, hedefini ve manifest zincirini görebilirsiniz. CLI metin ve JSON çıktıları da uygulama bazında aynı köken bilgisini gösterir. Tüketicinin üst düzey kaynak alanları yine kendi derlemesini tanımlar. Bunlar kaydedilmiş derleme girdileridir; güncel başlatma gözlemleri **Deployment state** içinde kalır.

İçe aktarılan uygulamalar şu anda doğrulanmış **yerel** sürüm kurulumunu kullanır. Tüketici sürümünü yukarıda açıklandığı şekilde hazırlayın ve seçin. Üreticinin Node çalıştırılabilir dosyası, ABI'si ve platformu yerel yürütme sahibiyle eşleşmeli; kendi bağdaştırıcısı (adapter) ve bağımlılıkları arşiv içinde kalmalıdır. Varsayılan çalışma dizini kurulu pakettir. Açıkça belirtilen bir `cwd`, harici değiştirilebilir verileri işaret edebilir ancak bir geliştirme çalışma kopyasından çalışma zamanı kodunu veya bağımlılıkları yeniden dahil etmemelidir. Bir `releaseFrom` girdisi aynı zamanda `bootstrap`, `script`, `releaseEntry`, `releaseRoot` alanlarını geçersiz kılamaz veya bir izleyiciyi etkinleştiremez.

Hazırlık aşaması, üretici önyüklemesini (bootstrap) çalıştırmadan kodu doğrular. Ön koşul ve topoloji ayrıntıları, normal uygulama yaşam döngüsü üzerinden bildirimi erişilebilir olana kadar bilinmez; çözümlenemeyen bir içe aktarma açıkça raporlanır. Seçili bir sürüm değiştirilirken, migrasyon kontrolleri gerçek üretici paketini ve mevcut migrasyon dosyalarını karşılaştırır. Önceki köken bilgisinin eksik olması veya uygulanmış migrasyonların değişmiş olması güncellemeyi engeller.

İçe aktarılan bir uygulamanın uzak dağıtımı, sağlama (provisioning) veya kayıt değişikliklerinden önce reddedilir. Bunun için üretici tarafından yakalanmış dağıtım bildirimleri ve uyumlu bir uzak sahip gerekir; yerel bir içe aktarma bu yetenekleri kazandırmaz. Daha eski yerel sahipler, hiçbir başlatma makbuzu (launch receipt) bildirmeden doğrulanmış paketi çalıştırabilir. Seçili sürüm ve incelenen dosyalar yararlı kanıtlar olmaya devam eder, ancak hiçbiri onaylanmış bir güncel süreç kimliği olarak sunulmaz.

### Yerel bir Docker hizmetine sürüm yapıtı bağlama {#mount-a-release-artifact-in-a-local-docker-service}

Ağ geçidi (gateway) gibi bir hizmet, bir uygulama yapıtında sunulan dosyalara ihtiyaç duyduğunda `infrastructure.artifactVolumes` seçeneğini kullanın. Örneğin bir ağ geçidi, `web` adlı sabitlenmiş bir uygulamanın `dist/public` dizinini sunabilir:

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

`web` uygulamasını `apps` içinde bildirin. Dosyalarını ağ geçidi sunuyorsa ve yığının bir web süreci başlatmaması gerekiyorsa `enabled: false` olarak ayarlayın. Sürüm derleyicisi başvurulan yapıtı dahil eder, bağlama (mount) bildirimini kontrol eder ve bildirilen migrasyon programlarını kaydeder. İlk tüketici sürümünü derlemek için çalışan bir yığın veya mevcut bir tüketici kurulumu gerekmez.

Yığını başlatmadan önce tüketici sürümünü hazırlayın ve seçin. Omnitron kurulu yükü doğrular ve dizinini `target` konumuna salt okunur olarak bağlar. CLI ve Console'daki yığın tanılaması, hala seçim bekleyen uygulamayı, hizmeti ve hedefi adlandırır. Topoloji, yapıtı kurulmadan önce bile bildirilen hizmeti gösterebilir.

### Çalışan uygulamanın kökenini okuma {#read-the-executing-applications-origin}

Paketlenmiş bir uygulama, kalıcı çıktısını başlatması için kabul edilen baytlarla ilişkilendirmek üzere genel `@omnitron-dev/omnitron/runtime` giriş noktasını kullanabilir. Normal Omnitron önyüklemesi, hevesli (eager) sağlayıcılar başlatılmadan önce Titan bağımlılık enjeksiyonu aracılığıyla `RUNTIME_CONTEXT` sağlar. Bu, Titan'ın kendisine Omnitron bağımlılığı eklemez.

`InstalledRuntimeContext` iki açık duruma sahiptir:

| Durum | Anlam | Uygulama davranışı |
| --- | --- | --- |
| `verified` | Derlenmiş giriş noktası, kurulu yük, SDK bağlaması, Node çalıştırılabilir dosyası ve izin verilen seçenekler özel kurulum makbuzuyla eşleşir. | Yeni çıktıyla birlikte üretici ve tüketici kimliğini kaydedin. |
| `unavailable` | Geliştirme ortamı veya eski bir kurulum uyumlu bir köken sözleşmesine sahip değildir. | Bilinmeyen köken bildirin veya bunu gerektiren bir işlemi reddedin. |

Bozuk üst veri, değiştirilmiş bir yük veya uyumsuz bir çalışma zamanı `RuntimeOriginVerificationError` fırlatır. Bu hatalar hiçbir zaman kullanılamaz (unavailable) bir bağlama dönüşmez. Doğrulanmış önyükleme alt süreçleri, derlenmiş modülleri aynı denetlenmiş kurulumdan yüklemelidir. Çalışma ağacı geliştirmesi olağan yükleme yolunu korur.

Doğrulanmış bağlam `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` ve `observedAt` alanlarını içerir. İçe aktarılan yapıtlar orijinal üreticinin sürümünü, manifestini, arşivini, proje commit'ini ve SDK commit'ini korur. Tüketici, seçilen sürümü ve uygulama takma adını ayrı ayrı kaydeder. Yerel hazırlık ve uzak makbuz oluşturma aynı köken eşlemesini kullanır. Uyumlu bir sahip bir tüketici bağlamasını doğruladığında, CLI ve Console uygulamalarını bu seçilen sürüm altında gruplar ve genişletilmiş kanıtlarda her orijinal üreticiyi korur. Bu nedenle, tek bir tüketici sürümü içindeki farklı üreticiler çakışan dağıtımlarla karıştırılmaz. Eksik veya bozuk tüketici kanıtı hiçbir zaman onaylanmış bir seçime dönüşmez; eski başlatma makbuzları orijinal anlamlarını korur.
Uzak içe aktarmalar yukarıda açıklanan dağıtım kısıtlamalarına tabi kalır.

`ownerAttestation` açıkça `null` değerindedir: başlatma sırasındaki yük doğrulaması, bir süreç sahibi başlatma makbuzu veya çalışan belleğin sürekli doğrulaması değildir. Daha eski bir sahip, başlatma kimliği bildirilmeden uygulamayı çalıştırabilir. Uygulama SDK'sı desteklenmeyen sahip yetenekleri ekleyemez.

Tek başına çalışan derlenmiş bir betik için işe başlamadan önce `verifyInstalledRuntime(new URL(import.meta.url))` çağrısı yapın. Bu, gerçek betik giriş noktasını doğrular; ortam değişkenleri, bir kaynak çalışma kopyasının Git HEAD'i ve bir paket sürümü bunun yerini tutmaz. Tarayıcı DTO'ları, dosya sistemi veya süreç API'lerini içe aktarmadan `@omnitron-dev/omnitron/runtime/identity` üzerinden `ArtifactIdentity`, `assertArtifactIdentity` ve `parseArtifactIdentity` öğelerini kullanabilir. Ayrıştırma (parsing) altı kimlik alanını doğrular; bir yapıtı kabul etmez veya çağıranın doğru üst veri sağladığını kanıtlamaz.

Bir veri toplayıcı için, harici bir akış açmadan önce bu bağlamla bir alım (ingestion) oturumunu kesinleştirin ve bu oturum kimliğini sonraki (downstream) işlemler boyunca koruyun. Geçmiş satırları veya başka bir üreticinin mesajlarını mevcut toplayıcının çalışma zamanıyla yeniden etiketlemeyin. Eksik olan geçmiş kanıtları açıkça belirtmeye devam edin.

### Projeye özel bir sürüm paketleme {#package-a-project-specific-release}

Bir proje kendi imzalı manifestini veya yerel (native) yapıtlarını eklediğinde başsız (headless) `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın. Temiz bir hazırlık dizinini onaylı dosyalarla doldurun, ardından manifestinizi eklemeden önce karmaları (hash) oluşturun.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sembolik bağlantıları (symlink) reddeder. Arşiv yazıcısı ayrıca bağımlılık grafikleri için dahili göreli bağlantıları destekler, girdileri sıralar, çalıştırılabilirlik bitlerini korur ve dosya sistemi zaman damgalarını kaldırır. Özel oluşturma (exclusive creation), iki derleyici aynı anda tamamlandığında mevcut bir sürümü korur.

## Derleme ve inceleme {#build-and-inspect}

Projeyi kaydedin ve `pnpm-lock.yaml` dosyasını commit edin. Seçilen proje
commit'i, controller'ın framework'ü nasıl edineceğini belirler.

- **Paket registry'si.** Bir workspace importer içinde `@omnitron-dev/omnitron`
  bildirimini yapın. Controller, projenin registry yapılandırmasını çözümler,
  orijinal arşivleri lockfile'daki SHA-512 özetleriyle (digest) karşılaştırır,
  ortak kaynak commit'lerini doğrular ve kurulu paket dosyalarını denetler.
  Yanında ayrı bir Omnitron checkout'u bulunması gerekmez. Arşivler tam bir
  `gitHead` içermelidir; bu kanıta sahip olmayan daha eski paketler framework
  commit'lerini doğrulayamaz. Registry kimlik bilgileri sürüm manifest'ine
  değil, paket yöneticisi yapılandırmasına aittir.
- **Git'e eklenmiş framework arşivleri.** Bir workspace, yerel framework
  tarball'larını Git'te sabitleyebilir. `--omni-commit <sha>` ile tam kaynak
  commit'ini belirtin. Release builder, bu commit'i seçilen kaynaktan bağımsız
  olarak derler, paket içeriklerini arşivlerle karşılaştırır, lockfile
  SHA-512 özetlerini denetler ve kurulu paket dosyalarını doğrular. Herhangi
  bir barındırma sağlayıcısı veya dal (branch) adı zorunlu değildir. Tüketici
  proje tarafından yazılan bir manifest, paket kökenini tek başına kanıtlayamaz.
- **Bağlantılı (linked) checkout.** Framework geliştirme için workspace
  bağlantılarını tek bir Omnitron checkout'una yönlendirin. Controller,
  bağlantılı paketleri temiz klonundan derler. Bağlantılı ve registry kaynaklı
  framework paketlerini karıştırmak derlemenin başarısız olmasına yol açar.

### Derleme sonucunu okuma {#read-the-build-result}

Saklanan bir manifest paketlemenin tamamlandığı anlamına gelir; sürümün
kontrollerden geçtiği anlamına gelmez. CLI ve Console, kaydedilen aynı gate ve
artifact sonuçlarını yorumlar. `release build`, yalnızca kaydedilen tüm
kontroller başarılı olduğunda ve hiçbir artifact başarısız olmadığında **0**;
başarısız bir kontrol veya artifact durumunda **1**; kontroller bulunmadığında
veya tamamlanmadığında ise (`--skip-gates`, zaman aşımları ve sonlandırılan
kontroller dahil) **2** çıkış koduyla sonlanır. Bir başarısızlık durumu,
tamamlanmamış kontrollere göre önceliklidir. Sinyaller ve daha erken aşamadaki
derleme istisnaları olağan sıfır dışı çıkış kodlarını korur.

Console, başarısız bir derlemeyi hatalı (failed) olarak işaretler, ilgili
gate veya artifact nedenini gösterir ve tanılama amacıyla sürüm kimliğini
(release ID), manifest'i, günlükleri ve tekil sonuçları saklar. Başarılı
derleme kontrolleri dağıtım (deployment) yetkisi vermez: sürüm seçilirken
hedef, kaynak, çalışma zamanı (runtime), rol ve yaşam döngüsü kabul
(admission) kontrolleri yine de çalıştırılır.

### SDK kaynağı seçimi {#choose-an-sdk-source}

Depo (repository) konumu ve güven ayrı konulardır. Omnitron, kaynak
geçmişini incelemek için bir barındırma sağlayıcısının API'si yerine Git
kullanır. GitHub, GitLab, özel sunucular, yansılar (mirror) ve yerel depolar
aynı sözleşmeyi kullanır. Resmi paketin deposu, bir platform gereksinimi değil,
üstverisi (metadata) tarafından sağlanan bir varsayılandır.

Proje varsayılanlarını, workspace `package.json` dosyasında mevcut release
gate'lerinin yanında tutun:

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
`refs/heads/...` değeri, ilgili commit'in mutlaka o dala ait olmasını
gerektirir; tam bir `refs/tags/...` değeri ise o etiketle eşleşmesini zorunlu
kılar. Belirtilmemesi `main` anlamına gelmez. Yapılandırma, seçilen proje
commit'inden okunur. Seçim tek bir sırayı izler: derleme geçersiz kılması
(override), commit edilmiş `omnitron.framework` ayarı ve ardından kilitli
(locked) framework paketinin depo üstverisi. Depo üstverisi bulunmayan eski
paketler, builder paketinin bildirdiği depoyu kullanır. Bağlantılı geliştirme
(linked development), açıkça başka bir kaynak seçilmediği sürece kendi
bağlantılı checkout'unu kullanır. Geçersiz bir açık yapılandırma, sessizce başka
bir kaynak seçmek yerine başarısız olur.

Derleme bazlı kasıtlı bir geçersiz kılma (override), bu seçimin yerine geçer:

Console veya RPC üzerinden başka bir SDK deposu seçmek ya da boş olmayan
herhangi bir ortam değişkeni geçersiz kılması sağlamak, derleme başlamadan önce
geçerli bir yönetici oturumu ve kalıcı bir denetim amacı (audit intent)
gerektirir. Git, paket yöneticileri veya yorumlayıcılar için kaynak betikleri
ve ortam ayarları, controller'ın işletim sistemi kullanıcısı olarak kod
çalıştırabilir. Denetim kaydı yalnızca ortam değişkenlerinin adlarını kaydeder,
değerlerini asla kaydetmez. Boş bir ortam nesnesi geçersiz kılma sayılmaz.
Operatörler, commit edilmiş kaynak ayarlarını ve mevcut controller ortamını
kullanarak kayıtlı projeleri yine de derleyebilir. Yerel CLI, komutu çağıran
işletim sistemi kullanıcısının mevcut erişim haklarıyla çalışır; ortam
doğrulaması yine de uygulanır.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Entegrasyonlar ve tarayıcı formları, aynı isteği
`@omnitron-dev/omnitron/release-source` içindeki saf `parseFrameworkSource`
fonksiyonu ile doğrulayabilir. Bu fonksiyon `FrameworkSource` sözleşmesini
döndürür ve bilinmeyen alanları, belirsiz ref'leri ve kimlik bilgilerini
reddeder; kod çekmez veya derleme izni vermez.

Console derleme iletişim kutusu aynı seçenekleri **SDK source** altında sunar.
Olağan derlemeler ek alan gerektirmez. CLI ve Console, derleme ilerlemesinde
seçilen depoyu, ref'i ve tam commit'i raporlar. Geçersiz kılmalar derleme
isteğiyle birlikte kaydedilir ve oluşan manifest; çözümlenen depoyu, tam
commit'i ve varsa gerekli ref'i korur. Console, geçerli yönetici erişimi
olmadığında veya daha eski bir controller destek bildirmediğinde geçersiz
kılmaları devre dışı bırakır; bu controller'lar önceki kaynak seçimi
davranışlarını korur. Kimlik bilgileri Git'in SSH agent'ında veya credential
helper'ında kalmalıdır; parola veya HTTP token içeren URL'ler istek günlüğe
kaydedilmeden önce reddedilir.

Registry indirmeleri pnpm'nin kendi yapılandırmasını, kimlik doğrulamasını ve
HTTP istemcisini kullanır. Seçilen temiz workspace `pnpm-workspace.yaml` ve
`.npmrc` dosyalarını sağlar; kullanıcı yapılandırması ise yalnızca kullanıcıya
özel `tokenHelper` komutları dahil kimlik bilgilerini sağlar. Scope
registry'leri, TLS ve proxy seçenekleri frozen kurulumla aynı öncelik sırasını
izler. İndirme doğrulaması hiçbir zaman paket yaşam döngüsü veya `.pnpmfile`
kancalarını (hook) çalıştırmaz. İçeriklerin paket kimliğini kanıtlayabilmesi
için orijinal sıkıştırılmış baytların commit edilmiş SHA-512 ile eşleşmesi
gerekir.

Controller'ı `GIT_DIR` veya `GIT_OBJECT_DIRECTORY` gibi Git depo/nesne
yönlendirmeleri olmayan olağan bir ortamda çalıştırın. Kaynak doğrulaması,
hangi deponun incelendiğini değiştirebilecekleri için bu geçersiz kılmaları
reddeder. Sürüm yürütücüsü (release executor) mevcut ortam anahtarlarını
devralır. Bir anahtarın kaldırılmasını gerektiren dahili bir registry isteği,
bir worker başlatılmadan önce reddedilir; kısmi bir ortam, yalıtılmış bir süreç
ortamı olarak ele alınmaz. Git credential helper'ları ve SSH yapılandırması
kullanılabilir durumda kalır.

### Yerel kaynaklardan derleme {#build-from-local-sources}

Kayıtlı projenin yerel Git checkout'u seçilen commit'ini sağlar; bu yerel
girdileri klonlamak için erişilebilir bir proje barındırma hizmeti gerekmez.
Commit'i yalnızca derleme makinesinde bulunuyorsa yerel bir SDK deposunu
açıkça kullanın:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Builder yine de temiz klonlar oluşturur, frozen kurulumu ve bildirilen
gate'leri gerçekleştirir ve arşiv içeriklerini doğrular. Hazırlanmış
bağımlılıklar veya erişilebilir bir registry gereklidir; yerel Git seçmek
eksik paketleri erişilebilir kılmaz. Tamamen çevrimdışı bir derleme için önce
bu bağımlılıkları ve tüm gate fikstürlerini hazırlayın.

Kaynak yayımlanması (source publication), derleme zamanında yapılan ayrı bir
gözlemdir. Yerel bir depo, uzakta yayımlanmış olmadan da geçerli bir derleme
girdisi olabilir. Bir ağ hatası veya erişilemeyen geçmiş soyu (ancestry), bir
commit'in yayımlanmadığının kanıtı değil, **doğrulanmamış** (**unverified**)
durumudur. Önbelleğe alınmış remote-tracking dalları tek başına yayımlanmayı
kanıtlamaz. Dağıtım için onaylanmış uzak yayımlanmanın gerekip gerekmediğine
stack'in `release.requireOnRemote` politikası karar verir. Belirtilmediğinde
veya `false` olduğunda yayımlanma bir önkoşul değildir; ancak bir sürüm yine de
diğer tüm gereksinimleri karşılamalıdır. Açıkça `true` ayarlandığında ise içe
aktarılan üreticiler (imported producers) dahil olmak üzere uygulanmaya devam
eder. Kaynak geçersiz kılmaları gate'leri, sağlama toplamı (checksum)
kontrollerini veya bu politikayı atlamaz. Bu durumlar bir uygulamanın nerede
çalıştığını asla göstermez. Çevrimdışı kullanım ayrıca seçilen kaynakların,
bağımlılıkların ve bildirilen gate'lerin o ortamda mevcut olmasını gerektirir.

Console'da **Releases → Built with** bölümü ve `omnitron release show` CLI
komutu, framework kaynağını ve paket sayısını belirtir. Kaydedilen npm
sürümlerini ve bütünlük (integrity) özetlerini incelemek için CLI'da `--json`
kullanın. Uzak bir stack'te registry tabanlı bir sürüm, doğrulanmış bir
yürütme sahibi (execution owner) ve uyumlu bir Node hedefi gerektirir.
Uygulamanın SDK'sı, üretici tarafından belirlenen tam paketlenmiş graf olarak
kalır; yürütme sahibinin SDK commit'ini paylaşmak zorunda değildir. Tek başına
bir backend yükseltmesi, uygulamaların yönetiminde daha eski bir yürütme
sahibini bırakabilir.

Sürüm kabulü (release admission), yerel (native) kanıtları kurulumla aynı
kayıtlı SSH kimlik bilgileri, sunucu (host) doğrulaması ve özel Netron uç
noktası üzerinden alır. Uyumluluğu genel daemon sürümünden çıkarsamaz veya bir
uygulamanın controller'ın SDK'sını kullanmasını şart koşmaz. Mevcut uzak
yönetilen sahip (managed-owner) yoklaması Linux systemd kurulumlarını
destekler; yerel kurulum ise yerel ana bilgisayardaki yerleşik yürütme
sahibini ve yerel çalıştırılabilir dosyayı doğrular. Değişen bir sahip veya
controller yetkisi kanıtı geçersiz kılar. Erişilemeyen bir sahip, eksik bir
hedef veya bağlı (coupled) bir daemon, herhangi bir geçiş veya uygulama
yeniden başlatmasından önce reddedilmeye yol açar. Belirtilen koşulu düzeltin
ve sürüm kontrolünü tekrarlayın; bir derleme damgasını değiştirmek uyumluluk
sağlamaz.

Bir derlemeyi yeniden üretmek için `--project-commit` parametresini sabitleyin.
Bağlantılı kaynaklar için `--omni-commit` bir revizyon seçer. Registry
paketleri için ise arşivleri tarafından zaten sabitlenmiş olan tam commit'i
kontrol eder.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>`, o stack'in gateway ortamı için statik paketi (static bundle)
dahil eder. Dağıtım, bir derlemeyi doğrudan bağlayan (mount) daha eski
gateway'ler de dahil olmak üzere, çalışan ve durdurulmuş gateway'ler
tarafından bağlanan derleme dizinlerini korur. Eksik bir
`current-<project>-<stack>` bağlantısı başka bir derlemeyi işaret etmez:
orijinal bağlama (mount), saklama temizliğinden (retention cleanup) korunmaya
devam eder. Daha yeni bir derleme yayımlandığında, açık olan tarayıcı
sekmeleri içerik özetli (content-hashed) varlıklarına erişimi korur.

`--keep-source`, derleme başarılı olduktan sonra derleme klonlarını saklar.
`--skip-gates`, gate'leri çalıştırılmadı olarak kaydeder; bu gate'leri
gerektiren bir stack için uygun, doğrulanmış bir sürüm üretmez.

Workspace'in mevcut kontrollerini release gate'leri olarak çalıştırmak için,
bunların betik adlarını workspace `package.json` dosyasında bildirin. Örneğin,
her iki betik de mevcut olduğunda
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
ayarını yapın. Her biri gate başına bir süre sınırı ile sırayla `pnpm run`
üzerinden çalıştırılır (`1..1440` tam dakika; listelenmeyen gate'ler varsayılan
olarak `120` dakikadır ve her `GateOutcome`, `timeoutMs` değerini kaydeder).
Bilinmeyen gate adları veya aralık dışındaki zaman aşımları hem önizlemenin hem
de derlemenin başarısız olmasına neden olur ve builder her gate'ten önce Git'e
sabitlenmiş gate politikasını ve betik gövdelerini yeniden doğrular. Başarısız
olan veya kesintiye uğrayan bir betik, sonraki her gate'in `not-run` olarak
işaretlenmesine yol açar. Workspace başına tek bir gate tanımı kullanın. Hem
bu listeyi (veya `gateTimeoutMinutes` ayarını) hem de `scripts/gates.mjs`
dosyasını sağlayan bir proje doğrulamadan geçemez.

Dağıtımdan önce gate sonuçlarını ve artifact listesini inceleyin. Manifest
neyin derlendiğini açıklar; daemon'ın denetim izi (audit trail) ise bir
stack'in hangi sürümü aldığını belirtir.

## Neyin derlendiğini ve neyin çalıştığını anlayın {#understand-what-is-built-and-what-is-running}

Bir proje birden fazla stack'e sahiptir. Sürüm (release), birkaç stack'e dağıtılabilen depolanmış bir derlemedir; onu derlemek veya indirmek herhangi bir uygulamayı başlatmaz.
Bu gözlemleri birbirinden ayrı tutun:

| Kanıt | Neyi kanıtlar |
| --- | --- |
| Sürüm manifestosu | Kaynak commit'ler, derleme kapıları (build gate) ve paketlenmiş artifact'lar |
| Güncel stack envanteri | Gözlemlenen süreç durumu, uygulama sayıları ve düğüm (node) erişilebilirliği |
| Son kaydedilen dağıtım | İlgili stack için en son `stack.start` denetim kaydı |
| Doğrulama (Attestation) | Yoklamaların (probe) neyi, hangi stack üzerinde ve hangi zamanda ölçtüğü |
| Git yayınlama anlık görüntüsü | Derleme zamanında kaydedilen kaynak yayınlama sonucu; yeni derlemeler bildirilen origin'i sorgular |

Console'da projeyi seçin ve **Sürümler**'i (Releases) açın. **Dağıtım durumu**,
projenin stack'lerini, yerleşimini, çalışan/yapılandırılmış uygulama sayılarını ve son kaydedilen
dağıtımı listeler. Aynı görünüm sürüm ve stack ayrıntılarında da yer alır. Stack ve sürüm
bağlantıları bu görünümleri birbirine bağlar. Artifact listesi, seçili proje filtresi
dahilinde denetleyici (controller) üzerindeki depolamayı sayar; aktif dağıtımların sayısı değildir.
**Yüksek ana bilgisayar yükü**, kontroller tamamlandığında bir derleme ana bilgisayarının beş dakikalık yük ortalamasının CPU
çekirdek sayısının üzerinde olduğunu kaydeder; kapı (gate) sonuçları ayrı kalır.

Örneğin `dev: stopped, Apps 0/6` ve `test: running, Apps 6/6`, yalnızca uzak stack'in çalıştığı iki
yapılandırılmış stack'i tanımlar. `test` yanında görünen geçmiş bir sürüm,
sonraki güncellemelerden sonra bu süreçlerin hâlâ o derlemeyi kullandığını kanıtlamaz.
Güncellenmiş sahipler (owner) doğrulanmış başlatma makbuzları (launch receipt) raporlar: sürüm kimliği, orijinal manifesto
SHA-256'sı, artifact SHA-256'sı, başlatma kimliği ve doğrulama zamanı her süreç
gözlemiyle birlikte taşınır. Console, yalnızca gözlemlenen çalışan her uygulamanın
eksiksiz ve tutarlı başlatma kanıtı olduğunda **Başlatma sürümü doğrulandı** gösterir. Eksik eşler (peer),
eski sahipler, çakışan manifestolar ve karışık sürümler açıkça belirtilmeye devam eder. Makbuz,
başlatma sırasında kabul edilen artifact'ı tanımlar; belleğe halihazırda yüklenmiş kodu
sürekli olarak incelemez. Başlatma kimliğini hiçbir zaman son denetim kaydından,
bir dizin adından veya bir derleme önbelleği işaretçisinden çıkarmayın. Erişilemeyen bir düğüm veya başarısız envanter
isteği durdurulmuş veya boş değil, bilinmiyor olarak kalır. Başlatma makbuzları düğüme,
süreç sahibine ve yerel dosya sistemine güvenir; ele geçirilmiş bir ana bilgisayara
veya aynı işletim sistemi kullanıcısı ayrıcalıklarına sahip başka bir sürece karşı imzalı uzaktan doğrulamalar değildir.

Sahip ayrıca makbuzundaki `launchId` değerinden bağımsız olarak uygulamanın güncel `generation` bilgisini de raporlar.
Paylaşılan okuyucu, sahip bir generation sağladığında bunların eşleşmesini gerektirir. Bu durum, iş parçacığı worker'larını, süreç havuzlarını ve
tek bir ana PID'si olmayan yalnızca worker uygulamalarını kapsar; `pid: null` böyle bir
uygulamanın durduğu anlamına gelmez. Bir alt sürecin değiştirilmesi mevcut makbuzu geçersiz kılar.
Kurulu uygulamalar için otomatik değiştirme, yeni süreç başlatmadan önce orijinal yürütülebilir dosya
ve yükleyici ortamı doğrulamasını tekrarlar. Üyelik oturduğunda,
sahip kurulu sürümü yeniden kontrol eder ve yalnızca bu kontrol boyunca gözlemlenen birebir, canlı
supervisor alt süreçlerini ve havuz worker'larını onaylar. Değiştirilmiş bir
dosya, başarısız kabul, eksik worker veya eşzamanlı durdurma, nedeni
açıkça **raporlanmamış** (unreported) olarak tutar. Dolayısıyla normal worker yenilemesi (recycling),
tüm uygulamayı yeniden başlatmadan doğrulanmış bir makbuzu yeniden kazanabilir. Kısmen tamamlanmış bir yeniden boyutlandırma
gerçek üyeleri onaylayabilir; hazır olma durumu ile istenen worker sayısı
ayrı gözlemler olarak kalır.

Bayat veya hatalı biçimlendirilmiş bir generation, pozitif bir PID ile kurtarılamaz.
Generation içermeyen eski sahipler PID tabanlı okumalarını korur; ana PID'si olmayan uygulamalar,
güncellenmiş bir sahip başlatmalarını gözlemleyebilene kadar **raporlanmamış** kalır.
Yalnızca bir arka uç (backend) güncellemesi bu eksik kanıtı uyduramaz. Dağıtık
stack'ler için her fiziksel replika kendi generation ve makbuzunu taşır; toplu bir
satır hiçbir zaman erişilemeyen bir replikanın yerini tutmaz.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Bu salt okunur komut, Console ile aynı modeli kullanır. `0` çıkış kodu mevcut
gözlemlerin raporu çözümlediği anlamına gelir; `2`, raporlanmamış bir güncel sürüm veya
erişilemeyen geçmiş/envanter dahil olmak üzere eksik kanıt anlamına gelir; `1` ise komut
hatası anlamına gelir. JSON çıktısı `inventory`, `history` ve stack bazında `runningRelease` alanlarını ayırır.
Eski `list` ve `show` JSON çıktıları uyumluluk amacıyla `deployedOn` alanını korur ve
anlamını `deploymentEvidence: "audit-history"` ile tanımlar.

Başlatma kanıtı eksik olduğunda veya bir kurulum değişmiş olabileceğinde, stack'in Dağıtım durumu satırındaki **Kurulu dosyaları incele**
seçeneğini veya CLI'da `--inspect-installed` bayrağını kullanın. Bu, görüntüleyicilerin (viewer) erişebildiği açık, salt okunur bir işlemdir;
durum yoklaması sırasında asla çalışmaz ve uygulamaları asla yeniden başlatmaz. Düğüm, okumasını
süreç, başlangıç zamanı ve giriş noktasına ilişkin taze sahip gözlemlerine bağlar,
ardından saklanan arşivlerin ve güncel bootstrap'in hash'ini alır. Denetleyici,
arşiv SHA-256'sını **ve bayt sayısını** eşleşen her proje manifestosuyla karşılaştırır.

Sonuç, saklanan bir temel sürümü kurulu değişikliklerden ayırır. Değiştirilmiş bir
bootstrap veya farklı raporlanan bir framework derlemesi **değiştirilmiş** (modified) olarak işaretlenir. Yeniden kullanılan
artifact'lar birden fazla sürümle eşleşebilir: tüm adaylar belirsiz (ambiguous) olarak görünür kalır.
Eşleşen bir bootstrap yalnızca kısmi bir kurulum kontrolüdür; diğer dosyalar ve yüklenen
bellek kanıtlanmış değildir. Disk gözlemleri hiçbir zaman başlatma makbuzu oluşturmaz.
Eksik arşivler, desteklenmeyen düğüm arka uçları, erişilemeyen derleme damgaları, katalog
hataları ve inceleme sırasındaki değişiklikler yanlış bir eşleşmeye dönüşmek yerine açıkça belirtilir.
JSON, `runningRelease` alanını değiştirmeden ayrı bir `installed` koleksiyonu ekler;
değişiklikler, belirsizlik veya tamamlanmamış inceleme de `2` çıkış koduyla sonlanır.

İnceleme sınırlandırılmıştır: düğüm başına bir tarama, en fazla 32 uygulama tutamacı (handle), kurulum başına
sekiz arşiv, arşiv başına 512 MiB ve düğüm başına 2 GiB arşiv girdisi.
Arşiv alt süreçlerinin on saniyelik zaman sınırı ve sınırlı çıktısı vardır; düğümün
disk çalışmasının 45 saniyelik bir zaman sınırı vardır. Bir stack dört eşzamanlı istekle en fazla 16 düğümü inceler
ve zaman bütçesi nedeniyle hariç tutulan tüm düğümleri raporlar. Daha büyük
kurulumlar veya eksik kaynaklar ayrı bir bütünlük incelemesi gerektirir. Görüntüleyiciden hiçbir
dosya yolu, ortam değişkeni veya arşiv içeriği kabul edilmez.

Nötr **Geçmiş: test** etiketi kaydedilmiş bir dağıtım anlamına gelir. **Git:
yayınlama kaydedildi** etiketi, manifestonun olumlu bir kaynak yayınlama
sonucu kaydettiğini ifade eder. **Git: yayınlanmamış kaynak**, açıkça yerel bir kaynak dahil olmak üzere
olumsuz bir sonuç kaydettiğini gösterir. **Git: doğrulanmamış**, derleyicinin
yayınlamayı tespit edemediği anlamına gelir. Bu etiketler localhost üzerinde çalışmayı,
artifact deposu yükleme durumunu veya bir Git sunucusunun mevcut erişilebilirliğini değil, kaynak kanıtını tanımlar.

Yeni derlemeler, bildirilen origin'in güncel dallarını (branch) ve etiketlerini (tag) sorgular. Önbelleğe alınmış uzak
referanslar tek başına yayınlamayı kanıtlayamaz. Eski manifestolar, kendi derleyicileri tarafından yapılan daha zayıf
uzak takip (remote-tracking) gözlemini korur; Console'u yükseltmek
bu makbuzları güçlendirmez veya yeniden yazmaz. Yeni gözlemi elde etmek için yeniden derleyin.
Mevcut `requireOnRemote` stack ilkesi, bir yükseltmenin sabitlenmiş sürümleri veya geri almayı sessizce geçersiz kılmaması için
kaydedilen sonucu değerlendirmeye devam eder.

İçe aktarılan yapılandırmalar çalışma zamanı ad alanlarını (namespace) korur. Dağıtım durumu,
bu ad alanını kanonik proje/stack ile birleştirir ve en yeni kaydı seçer.
Çakışan kayıtlar veya geçersiz zaman damgaları açık bir belirsizlik olarak kalır; ek bir
proje kaydına gerek yoktur.

Tarayıcı uyumlu `@omnitron-dev/omnitron/release-reading` giriş noktası, diğer istemciler için
`readReleaseDeploymentState`, `stackDeploymentHistory` ve
`readSourcePublication` işlevlerini dışa aktarır. Herhangi bir şey sağlamadan, başlatmadan,
durdurmadan veya dağıtmadan mevcut stack ve denetim API'lerini birleştirir.

## Bağımlılık kimliği {#dependency-identity}

Yerel SDK geliştirme için yönetilen pnpm kancasını (hook) kurmak veya yükseltmek amacıyla `omnitron sdk init` komutunu çalıştırın. Göreli `file:` ve `link:` geçersiz kılmaları (override), geçişli bağımlılıklar da dahil olmak üzere geliştirme profilinde tüketici çalışma alanından çözümlenir. Yayınlanmış paketler için `omnitron sdk registry` veya depoya işlenmiş (committed) arşivler için `omnitron sdk vendored` komutunu kullanın.

Yerel paket (bundle), çalışma alanı paketlerini ve yerel `file:` arşiv geçersiz kılmalarını taşır.
Etkin geçersiz kılmalar için pnpm'e sorar, her arşivin paket adını doğrular
ve sürümü ile SHA-256 değerini `BUNDLE.json` içine kaydeder. Hedef ortam
aynı baytları kurar. Eksik bir arşiv veya kaynak çalışma alanı dışındaki bir arşiv,
yayınlanmış paketi sessizce seçmek yerine derlemeyi başarısız kılar. Kopya,
paket tamamlanmadan önce tekrar doğrulanır; paketleme sırasında bir arşivi değiştirmek
derlemeyi başarısız kılar. Aynı sürüm değiştirmeleri de dahil olmak üzere arşiv içerikleri, çözümleme yapılandırması ve kilit dosyaları (lockfile) da
uygulama derleme önbelleğine katılır.

Doğrudan bağımlılıklar ve isteğe bağlı bağımlılıklar, geçişli tüketicilerle aynı geçersiz kılmayı kullanır.
Kayıt defteri (registry) sürüm geçersiz kılmaları da korunur. Platforma özgü ikili dosyalar
hedefte kurulur; bir macOS `node_modules` ağacı hiçbir zaman Linux'a kopyalanmaz.
Bir bağımlılığı npm'e yayınladıktan sonra sürümünü ve kilit dosyasını güncelleyin,
yerel arşiv geçersiz kılmasını kaldırın ve dağıtımdan önce temiz bir kurulumu doğrulayın.

### Kayıt defterinden bir bağımlılığı doğrulama {#promoting-a-dependency-from-npm}

Koordineli bir Xec veya Kysera sürümü için her tam sürümü yayıncının
kaydedilmiş SHA-512 değeriyle karşılaştırın. Kabul edilen bir yükleme, bir dağıtım etiketi ve
indirilebilir bir tarball farklı zamanlarda görünür hale gelebilir. Bir kurulumla aynı dizini (index) kullanmak için
taze bir önbellekten paket adı ve tam sürümle indirin.
npm yüklemeyi kabul ettikten sonra bu okuma `ETARGET` döndürürse orijinal
makbuzu saklayın ve kayıt defteri dizini güncellendikçe okumayı yeniden deneyin.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

İndirilen baytların SHA-512 değerini hem kayıt defteri bütünlüğü
hem de hazırlık makbuzuyla karşılaştırın (Omnitron 0.4.46, Xec `0.13.11` ve Kysera
`0.10.8` sürümlerini sabitler). Tüm grup eşleştiğinde
manifestoları ve kilit dosyasını birlikte güncelleyin. Herhangi bir minimum sürüm yaşı (minimum-release-age) istisnasını
tam ve doğrulanmış bir paket sürümüyle sınırlı tutun. Aynı Node yürütülebilir dosyası, pnpm sürümü ve hedefle
iki ayrı temiz checkout'tan iki derleme çalıştırın.
Çalışma zamanını, uygulama arşivlerini ve statik varlıkları karşılaştırın, ardından oluşan
arşivlerin hedef çalışma zamanına kabulünü test edin. Canlı sürüm
kayıtları orijinal özetlerine (digest) atıfta bulunmaya devam eder.

### Uzaktan aktarımı takip etme {#following-a-remote-transfer}

Proje çalışma alanında **Dağıtımlar**'ı (Deployments) açın veya
`omnitron --json stack progress <project> [stack]` komutunu çalıştırın. Her uzak stack başlatma işlemi,
düğümleri genelindeki sağlama ve teslimat için tek bir işlem kimliği atar.
Bu kimliği, zaman damgasını veya seçilen sürümü kopyalamak için **Aktarım ayrıntıları**'nı (Transfer details) genişletin.
Bir ana bilgisayarı ve uygulama adını paylaşan iki stack ayrı gözlemlere sahiptir.
Her stack, düğüm ve uygulama için en son rapor denetleyici
belleğinde tutulur. Daha eski bir denetleyici çalışma alanı kimliği olmadan raporlar sağlayabilir.
Console bunları açık bir denetimin arkasında tutar. Kaydedilen başlatmalar için **Denetim**'i (Audit),
bir sürecin hangi artifact'ı yüklediğine dair kanıtlar için ise **Sürümler**'i (Releases) kullanın.

## Bağlı kaynak checkout'larını doğrulama {#validate-linked-source-checkouts}

Geliştirme uygulamaları kardeş (sibling) bir Omnitron checkout'unu paylaşabilir. Sürüm
derleyicisi, bu göreli düzeni sabitlenmiş commit'lerin temiz klonlarıyla yeniden üretir.
Uygulama araçları, yalnızca Node'a özgü
`@omnitron-dev/omnitron/source-layout` giriş noktası aracılığıyla aynı doğrulamayı kullanabilir:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planlayıcı birden fazla harici kaynak kökünü, çalışma alanı dışı hedefleri ve
yalıtılmış derleme dizininin dışına çıkan düzenleri reddeder. Araçlar ayrıca kurulu
bağlantıların ve paket manifestolarının mevcut olduğunu da kontrol etmelidir. Yayınlanmış bağımlılıklar için
kardeş checkout düzeni gerekmez. Bu doğrulamayı izin verilen bir bağlantı sayısıyla
değiştirmeyin: bir framework modülü eklemek, bir düzenin yeniden üretilebilir olup olmadığını değiştirmez.

İlk kapsamlı kayıt defteri geçişi sırasında yamalanmış (patched) bir öncül kilit dosyasını doğrularken
`@omnitron-dev/omnitron/source-layout` ayrıca `previousPrismLayout(lockfile, selector, digest)` işlevini de dışa aktarır
(kilit dosyasının `patchedDependencies` alanıyla ve her Prism anlık görüntüsünün `patch_hash` değeriyle eşleşen tam bir
`'@omnitron-dev/prism@<semver>'` seçicisi ve 64 hex karakterli SHA-256 özeti gerektirir).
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

## Dağıtılmış sistemi doğrulama {#verify-the-deployed-system}

Bir onay kaydı (attestation), adlandırılmış bir yığın üzerinde bir sürüm hakkında probların ne ölçtüğünü kaydeder.
Derleme başarısı tek başına dağıtılmış uygulamanın çalıştığını kanıtlamaz.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node`, sürümün kendi problarını yığının düğümünde hazırlar ve bunları
dağıtım kirası (deployment lease) altında çalıştırır. Prob uygulamasını proje sağlar.
Daemon, sonuçları ve prob kaynaklarının köken bilgilerini (provenance) kaydeder.

Bunun yerine halihazırda toplanmış bir sonucu göndermek için:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Yalnızca bir giriş modu kullanın: `--on-node` veya `--from`. Daemon, onay kaydı
tazeliğini dağıtım geçmişine göre kontrol eder. Kaydedilmiş bir prob hatası hata
olarak kalır; sonucu saklamak onu geçen bir kapıya (gate) dönüştürmez.

## Bir sürümü makineler arasında taşıma {#move-a-release-between-machines}

Daemon yapılandırmasında `releaseStore` ayarını yapın ve kimlik bilgilerini
kasada (vault) tutun. Aktarım komutları yapay nesne deposunu (artifact store) kullanır:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Pull işlemi, alınan sürümü yerel olarak kullanılabilir hale getirmeden önce kontrol eder.
`--root <dir>` yerel sürüm kök dizinini değiştirir. `push --repair`, bir deponun
hasarlı bulunduğu durumlarda nesneleri yeniden yazar; bu açık bir onarım işlemidir.

### Bir derleme düğümünde özel S3 {#private-s3-on-a-build-node}

Tek bir S3 kovası (bucket), farklı makinelerdeki derleyicilere (builders) hizmet verebilir. Derleyiciler doğrudan erişebildiğinde HTTPS uç noktasını kullanın. Loopback arayüzüne bağlı bir MinIO hizmeti için, depolama ana bilgisayarındaki derleyiciyi yerel uç noktasıyla yapılandırın. Diğer derleyicilerde, daemon yapılandırmasında aynı kovaya bir SSH rotası ekleyin. Omnitron, her aktarım için özel bir yönlendirme soketi açmak üzere Xec kullanır. CLI, derleme işleri ve Console aynı yapılandırmayı kullanır.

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

SSH hizmet hesabının yalnızca bildirilen sayısal loopback adresine ve bağlantı noktasına yerel yönlendirme yapması gerekir. Anahtarını o hedefle kısıtlayın. Kabuk oturumlarını, ajan yönlendirmeyi (agent forwarding), PTY'leri ve uzak yönlendirmeyi (remote forwarding) devre dışı bırakın. Şifrelenmiş bir özel anahtar, `ssh.passphrase` içinde bir kasa girdisi belirtebilir. Rotayı etkinleştirmeden önce, düğüm kaydı veya başka bir güvenilir kanal aracılığıyla SSH sunucusunun parmak izini doğrulayın. S3 anahtarı erişimi bağımsız olarak kontrol eder. Bir yazıcıyı (writer) kendi projesinin nesneleriyle kapsamlandırın ve okuyuculara yalnızca doğrulanmış sürümleri getirmek için gereken erişimi verin.

Yapılandırılmış hedefi görmek için `omnitron release preflight` komutunu çalıştırın veya **Releases → Build a release** bölümünü açın. Bu inceleme yapılandırmayı okur. Gerçek teslimatı, kontrol edilmiş bir sürüm yayımlayarak, onu başka bir ana bilgisayarda çekerek (pull) ve indeks SHA-256 değerini karşılaştırarak doğrulayın. Kapalı bir SSH rotası aktarımı durdurur. İşlemi tekrarlamak S3 indeksini kontrol eder. Farklı makinelerdeki loopback uç noktaları, rota yapılandırılmadığı sürece ayrı hizmetlere işaret eder. İsteğe bağlı SSH yapılandırmasını tanıtmadan veya paylaşılan bir kovaya biçim 2 (format 2) indeksleri yazmadan önce katılımcı tüm istemcileri yükseltin.

Paylaşılan bir depo için, her projenin öneki (prefix) adına bağımsız yazıcı kimlik bilgileri ve tüketicilerine salt okunur kimlik bilgileri verin. Yazıcılara proje nesneleri üzerinde koşullu PUT ve GET yetkisi verin. Yönetici kimliğini depolama ana bilgisayarında tutun. Bir çalışma profili atamadan önce sentetik bir sürümle erişimi doğrulayın. Bir okuyucu yazma işleminde başarısız olmalı, bir derleyici başka bir projenin önekine yazma işleminde başarısız olmalı ve bilinen bir indeksin anonim GET isteği başarısız olmalıdır. Katılımcı her ana bilgisayarda çekme işleminden sonra ve kesintiye uğramış bir aktarımın ardından gerçek indeks özetini (digest) ve arşiv baytlarını karşılaştırın.

Yalnızca yönlendirme yapan bir OpenSSH hesabı `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` ve `MaxSessions 0` ayarlarını kullanabilir. Bu hesap için Unix soketi ve ters yönlendirmeyi (reverse forwarding), ajan yönlendirmeyi, X11'i ve PTY tahsisini devre dışı bırakın. Düğüm başına ayrı bir anahtar oluşturun ve yetkili açık anahtarları hesap tarafından okunabilir hale getirin. Etkin `sshd -T -C` ilkesini doğrulayın ve hem izin verilen hem de reddedilen bir hedefi test edin. SSH kimlik bilgilerini ve S3 kimlik bilgilerini ilgili düğüm kasalarında saklayın.

S3 sunucusunun güvenlik desteğinin yanı sıra koşullu yazma işlemlerine uyumluluğunu da kontrol edin. Eylül 2025 tarihli arşivlenmiş MinIO Community imajı, üretici danışma belgesinde belgelenen koşullar altında sahte imzasız son ek (unsigned-trailer) yazma işlemlerini kabul etmektedir. Yalıtılmış bir kova ve özel bir ağ, istek imzasını doğrulamaz. [MinIO güvenlik uyarısı](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Kurtarılabilir yapay nesneleri saklama {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

`--yes` olmadan prune komutu neleri kaldıracağını raporlar. RPC (`OmnitronRelease.prune`) üzerinden
ve Console'daki **Releases → Prune** altında, silme işlemi önizleme tarafından döndürülen 64 karakterlik
onaltılık `review` özetini gerektirir (eski `apply: true` reddedilir) ve proje bazında
kapsamlandırmayı destekler. Uygulanan budama (pruning), en son dağıtım kayıtları ve etkin
yığın seçimleri (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`
ve worker veya tüketici kanıtları) tarafından adlandırılan sürümleri korur. Bu geçmiş
kullanılamıyorsa veya kaydedilen bir sürümün kimliği yoksa, normal uygulanan budama işlemi reddedilir.
Bu koruma mevcut süreç kimliğini doğrulamaz; silme işleminden önce kurtarma yapay nesnelerini
açıkça saklayın ve bant dışı (out-of-band) dağıtımları inceleyin.

Bir yapay nesneyi saklamak kurtarmanın yalnızca bir parçasıdır. Önceki bir uygulamanın
mevcut şemayla da uyumlu olması gerekir. Bkz.
[Üretime hazırlık](../deployment/production-readiness.md).

## Proje aracı entegrasyonu {#project-tool-integration}

Uygulamaya özgü problar ve hesap araçları uygulama deposuna aittir.
Omnitron; düğüm aktarımını, dağıtım koordinasyonunu ve
konteyner adreslerini sağlar.

Konteyner ortamı `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` ve `<PROJECT>_GATEWAY_CONTAINER` değişkenlerini kullanır. Ad alanı,
kayıtlı proje adından türetilir; büyük harfe dönüştürülür ve noktalama işaretleri alt çizgiyle
değiştirilir. Değerler, yığının gerçek konteyner önekini kullanır. Bu nedenle `sample` adlı
bir proje, konteynerleri özel bir önek kullansa bile `SAMPLE_PG_CONTAINER` alır.

Bu sözleşme, özel bir uygulamanın kimliğini çerçevenin bir parçası haline getirmeden
bir entegrasyon test ortamı olarak kalmasını sağlar.

Operatör tarafı TypeScript araçları `@omnitron-dev/omnitron/operations` üzerinden `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` ve
`StackInfrastructureManager` bileşenlerini içe aktarabilir.
Bu bir sunucu/CLI giriş noktasıdır: tarayıcı paketlerinden uzak tutun ve
daemon'ın aktarım kimlik bilgilerini kasasında saklamasına izin verin. Normal CLI ve Console
ardışık düzenleri (pipelines), dağıtımları çalıştırmak ve izlemek için arayüz olmaya devam eder.

### Bir dağıtım makbuzunu doğrulama {#deployment-target}

Bir Pipeline, derlemeyi hazırladıktan sonra başarıyla tamamlanabilir. Amaçlanan uygulamayı
etkinleştirip etkinleştirmediğini anlamak için, kaydedilen hedefi ve yürütme makbuzunu
ayrı ayrı kontrol edin. `@omnitron-dev/omnitron/deployment-target` içindeki yardımcılar
üç soruyu yanıtlar.

| Soru | Kontrol |
| --- | --- |
| Bu amaçlanan rota mı? | `registeredDeploymentTarget`, yeniden deneme veya bağımlılık olmadan tek bir koşulsuz Xec adımından `OMNITRON_DEPLOYMENT_TARGET` değerini okur. Hedef; projeyi, yığını, düğüm kimliğini, operatör commit'ini, revizyonu ve yapay nesne özetini bağlar. Düğüm adımla eşleşmelidir. |
| Bu gözden geçirilmiş istek miydi? | `matchesDeploymentRequest`, çalıştırma ve Pipeline kimliklerini, beklenen tanım revizyonunu, hedefi ve isteğe bağlı inceleme özetini karşılaştırır. Parametreli bir çalıştırma uygun kabul edilemez. |
| Etkinleştirme bildirdi mi? | `deploymentConfirmed`, çalıştırma ve tek Xec adımı için başarı, sıfır çıkış kodu ve yalnızca `status: "confirmed"` ile eşleşen `deployment` içeren bir son JSON satırı gerektirir. |

Kapsamlı keşfin (scoped discovery) ilk iki sonucunda `checkedDeploymentCatalog` kullanın.
Kapsamı yoksayarak daha eski denetleyicilerden (controllers) gelen ilgisiz satırları reddeder.
Kaydedilmiş bir rota yetki vermez. Mevcut süreç durumu için
[çalışan sürüm](#understand-what-is-built-and-what-is-running) bölümünü izleyin.

## Komut referansı {#command-reference}

| Komut | Amaç |
| --- | --- |
| `omnitron release build <project>` | Sabitlenmiş proje ve çalışma zamanı commit'lerini derler |
| `omnitron release list` | Denetleyici yapay nesnelerini ve kaydedilmiş dağıtım geçmişini listeler |
| `omnitron release status <project>` | Yığın yerleşimini, süreç durumunu ve ayrı dağıtım geçmişini gözlemler |
| `omnitron release show <id>` | Commit'leri, kapıları (gates) ve yapay nesneleri inceler |
| `omnitron release attest <id>` | Bir yığın için prob sonuçlarını kaydeder |
| `omnitron release push <id>` | Yapılandırılmış yapay nesne deposuna yükler |
| `omnitron release pull <id>` | Depolanmış bir sürümü getirir ve doğrular |
| `omnitron release prune` | Saklama işlemini önizler veya uygular |

Tam seçenek kümesi için bir komutta `--help` kullanın.

## Çalışan sürüme zarar vermeden hazırlık yapma {#prepare-without-damaging-the-running-release}

Uzak uygulama kurulumu, paket sürümü ve yapay nesne özeti ile tanımlanan ayrı bir dizin
kullanır. Bir paket sürümünü yeniden yüklemek, halihazırda çalışan dizini temizlemez.
Başarısız bir aktarım, arşiv doğrulaması veya hedef kontrolü, mevcut uygulama dosyalarını
yerinde bırakır. Kontrol edilmiş sürümler (checked releases), varışta asla paket yüklemez.
Açık eski geliştirme paketi yolu ayrı kurulum ve motor kontrollerine sahiptir; reddedilmiş
bir kontrol edilmiş sürüm için geri dönüş (fallback) yolu değildir.

Kurulum makbuzu; değişmemiş uygulama SDK'sını ve yükünü (payload), üretici ve tüketici
kimliklerini, tam yürütme hedefini ve fiziksel sahip bağlamasını (owner binding) kaydeder.
SDK baytları eşleşse bile başka bir sahibin makbuzunun yeniden kullanılması reddedilir.
Hazırlık aşaması bir uygulama modülünü değerlendirmez. Kurulu bir girdi, önyükleme
içgözleminden (bootstrap introspection) veya betik yürütmeden önce makbuz kontrolünü
geçmelidir; eksik veya değiştirilmiş bir makbuz onu sessizce bir geliştirme uygulamasına
dönüştüremez.

Her düğüm için, yeni önyükleme (boot) tanımlarını yayımlamadan önce seçilen tüm yapay nesnelerin başarıyla kurulması ve geçişinin (migrate) tamamlanması gerekir. Bir hazırlık başarısız olursa, o düğümdeki hiçbir aday etkinleştirilmez. Daha önce başarılı olan geçişler halihazırda işlenmiş (committed) olabilir: bu, uygulama veritabanları genelinde bir işlem (transaction) değildir. Geriye dönük uyumlu şema değişiklikleri ve doğrulanmış veritabanı yedekleri kullanın.

Yayımlama işlemi, seçilen dağıtımın dışındaki uygulamaların tanımlarını korur, açık ana bilgisayar yükseltme sözleşmesinin (host-upgrade contract) sürüm yollarını kancalarını (hooks) muhafaza ederek günceller ve özel önyükleme dosyalarını atomik dosya değiştirme yoluyla yazar. Düğüm içi özel bir kayıt anlık görüntüsü (snapshot), bir yayımlama/kayıt hatasının ardından önceki yapılandırmayı geri yüklemeyi destekler. Çok dosyalı bir yayımlama kesintiye uğrayabilir; ana bilgisayar yükseltme ön kontrolü (preflight) tutarsız yapılandırmayı reddeder. Yapılandırmanın geri yüklenmesi tek başına çalışan süreçlerin geri alındığını kanıtlamaz; uygulama sağlığını ve dağıtım sonucunu inceleyin.

### Çalışan checkout'un ilerisinde derleme {#published-source}

Temiz bir kayıtlı checkout'un A revizyonunda kalması gerekirken yayımlanan dalının B revizyonu
için hazır olduğunu varsayalım. Tek bir `xec update stack-auto` işlemi için, ayrı bir özel
ilkede `builder` altına bir `publishedSource` nesnesi koyun. Bu nesne tam olarak üç alan alır.

| Alan | Gerekli kanıt |
| --- | --- |
| `localCommit` | A'nın tam SHA değeri. Checkout edilmiş dal, yerel dal referansı ve HEAD uyuşmalıdır. |
| `commit` | B'nin tam SHA değeri; A'dan türemiş farklı bir commit. Yerel uzak izleme referansı (remote-tracking ref) ve uzak depo (remote) tarafından duyurulan dalın her ikisi de B'yi göstermelidir. |
| `remoteSha256` | Onaylanmış fetch URL'sinin sonunda yeni satır olmadan küçük harfli SHA-256 değeri. Uzak deponun tek bir fetch URL'si ve onunla özdeş tek bir push URL'si olmalıdır. |

Yayımlayıcı (issuer), kayıtlı checkout'u ve bağımlılıklarını yerinde bırakarak doğrulanmış
izleme referansından temiz bir anlık görüntü derler. Dağıtımdan önce her iki revizyonda veya
uzak depoda yapılan bir değişiklik güncellemeyi engeller. Kayıp bir yanıt sonrasında inceleme,
hazırlık, etkinleştirme ve mutabakat (reconciliation) için aynı ilkeyi koruyun. Sonraki bir
dal değişikliği, gönderilmiş bir işlemin çalışıp çalışmadığını size söyleyemez. Başka bir
karar vermeden önce makbuzunu inceleyin.

Bu mod `--watch` seçeneğini dışlar. Yerel dalı izlemek için `publishedSource` alanını
belirtmeyin. Bir arka uç devri (backend handoff) için, varsa
[geçmiş bağlama makbuzlarını](./backend-handoff.md#historical-mounts) ayrı olarak doğrulayın.

### Seçici testler, issuer derlemeleri ve çevrimdışı paketler {#selective-tests-and-issuer-builds}

- **Seçici test önizlemesi ve çalıştırma:** Başlatmadan önce bir derlemenin sabitlenmiş bir revizyonda hangi test kapılarını çalıştıracağını önizleyin:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (döndürülen `--test-scope <digest>` değerini iletmek derlemeyi tam olarak bu seçime bağlar; `--test-base` geçmişi olmayan sığ klonların etkilenen bir kümeyi kanıtlayamayacağını unutmayın). Seçici kapıları uygulayan projeler `scripts/gates.mjs --only=...` komutunu sunar. Üretici yapıtlarını içe aktaran yığınlar da `StackReleaseRequirements` içinde `release.requiredProducerGates` kuralını zorunlu kılabilir.
- **Issuer derlemeleri ve çevrimdışı kayıt defteri paketleri:** Sürüm derlemesini `omnitron release build ... --issuer <node-id> --run-id <uuid>` ile kayıtlı bir issuer düğümüne devredin (veya `omnitron release plan-build ... --capture-for --workflow --issuer ...` ile derleme planını inceleyin). Canlı kayıt defteri erişimi olmayan Linux x64 issuer derlemeleri için `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` aracılığıyla doğrulanmış bir çevrimdışı yansıma sağlayın.
- **Çevrimdışı web alt ağacı ve yerel `sourceStamp` doğrulaması:**
  `inspectReleaseArtifact`, statik web derlemeleri için `subtree: { directory, manifestSha256, artifactSha256 }` yapısını ve yerel yapıtlar için `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) yapısını doğrular.
- **Vendor edilmiş SDK benimsemesi ve geri alma hazırlığı:** Temiz bir Omnitron revizyonunu `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` ile vendor edin ve `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` üzerinden benimseyin. Bir tüketici yığınını yeni bir kayıt defteri SDK sürümüne geçirmeden önce geri alma anlık görüntüsünü
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`
  komutuyla hazırlayın, ardından ortaya çıkan hazırlanmış belirteci
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  ile inceleyin (`--prepare` ve `--check` birbirini dışlar ve `--previous` seçeneği `--registry-artifacts` gerektirir).

### Değişmez statik varlık havuzları {#immutable-static-asset-pools}

Kullanıcılar önyüz dağıtımları sırasında açık sekmeler tuttuğunda `ChunkLoadError` hatasını önlemek için önceki karma özetli varlıkları ana makinenin `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` konumundaki değişmez varlık havuzunda saklayın:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Her istek `(project, stack, app)` sahibini ve eksiksiz bir dizin SHA-256 bildirimini beyan eder. Yayınlama, farklı baytlara sahip URL çakışmalarını reddeder, çökme kurtarma için kalıcı bir bekleyen bildirim kaydeder ve mevcut olmayan varlıklar için `Cache-Control: no-store` ile gerçek `404` yanıtları sunar (asla bir SPA HTML geri dönüşü değil). Sunucu tarafı dağıtım betikleri `@omnitron-dev/omnitron/operations` içinden `RemoteDeployer.carryPreviousBuildForward` (sahip kapsamlı), `immutableAssetsRoot(owner)`, `publishLocalAssets` ve `verifyLocalAssets` (`LocalAssetProof`) öğelerini kullanabilir.

### Eski site trafik sunarken bir ağ geçidini hazırlama {#prepare-gateway}

Doğrudan bir ağ geçidi için **ilk** Dosya teslimatı sırasında hazırlama (staging) talep edin. İncelenmiş bir uygulama politikasına sahip derlenmiş bir denetleyici çalışma kopyasından, geçiş yapmadan önce sonucu incelemek için hazırlama aşamasında durun.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Hazırlama, orijinal site canlı kalırken aday ağacı doğrular. Mevcut bir hazırlama orijinal girdilerini korur. Etkinleştirme sırasında `preserve` geçişi çalışan altyapıyı ve incelenmiş kaynak ile hedef ağaçları kontrol eder. Bir geri dönüş ayrıca seçilen nesli de kontrol eder.

Sürüm mevcut bir OpenResty modülünü değiştiriyorsa, her iki eşin de `--stage-gateway-lua` seçeneğini desteklemesi gerekir. İlk hazırlamada bunu `--stage-direct-gateway` ile birlikte ekleyin. Bağlı ağaçta `0644` moduna sahip yalnızca tek bir normal `lua/<name>.lua` dosyası değişebilir. Dizin, aynı ağ geçidi kapsayıcısında salt okunur olarak bağlı kalmalıdır.

Korunan durdurma sırasında alıcı, bağlı baytları doğrular, yapılandırmayı test eder ve doğrulamadan sonra bir kez yeniden yüklemeye izin verir. Aynı ana süreç altında kararlı yedek çalışanlar (workers) gözlemlemelidir. Ağ geçidi bakım çitlemesi (fencing), dağıtım ve bildirim anahtarlarında Redis Lua compare-and-set kullanır ve hem ana makine yükseltmeleri hem de uygulama dağıtımları tek bir ağ geçidi nesli ve yoklama belirteci altında `/` ile `/api/main/health` uç noktalarını doğrular (JSON `status: "online"` gerektirir ve bir SPA HTML geri dönüşünü reddeder). Uygulama dağıtımı sevkiyatı `OmnitronProject.dispatchReviewedRelease` kullanır (kesintiye uğramış bir sevkiyatın bir kez güvenli bir şekilde devam edebilmesi için tek kullanımlık denetleyici deneme sayaçlarını bağlar, en az 5 saniye arayla 3 taze sağlıklı gözlem gerektirir ve `builder.sdk` ile çalışan havuzu tanıtıcılarını doğrular); gözetimsiz Linux dağıtımları `pnpm exec xec update deploy <policy>` üzerinden de yürütülebilir. Bir yanıt eksikse veya çalışanlar kayarsa, her iki derlemeyi, durdurma kaydını ve alıcı günlüğünü saklayın. Başka bir işlem yapmadan önce işlemi uzlaştırın. Yeniden yüklemeyi tekrarlamayın.

Doğrudan bir ağ geçidi yüklemesi yayınlanmadan önce reddedilirse, alıcı CLI `GATEWAY_UPLOAD_REFUSED` ile çıkar ve canlı seçiciyi veya çalışan uygulamaları değiştirmeden alıcı günlüğünü korur. Hem denetleyici hem de alıcı CLI yalnızca statik tek bir yeniden denemeyi inceleyebilir:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

İnceleme ve yeniden deneme sırasında `--stage-direct-gateway` ve `--stage-gateway-lua` seçeneklerini atlayın; Xec orijinal hazırlama girdilerini hazırlama günlüğünden kurtarır. İnceleme; orijinal isteği, alıcıdaki her iki kurulu uygulama ağacını, canlı seçiciyi ve ret kanıtını doğrular (protokol 1 arşiv boyutu ve SHA-256 ile eşleşen dokunulmamış tek reddedilmiş yüklemeyi kontrol eder; protokol 2 tipli ret mührünü doğrular). Yeniden deneme; uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik ağacı hazırlar.

Korunmuş kapsayıcılara sahip yerel bir çalışma ağacı yığını için, yerel bir `lua/*.lua` değişikliğini Git commit'lerine ve canlı bağlı dosyalara karşı incelemek ve onaylamak üzere [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) komutuna bakın. Etkin bir altyapı izleyicisi olmayan devre dışı bırakılmış yerel bir yığında soğuk önyüklemeden sonra, önce korunan kapsayıcıları `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` ile inceleyin (bu komut `coldGateway: true` olarak işaretler ve `retainedGatewaySha256` kaydını oluşturmak için açık bir `--review <digest>` gerektirir), ardından `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` komutunu çalıştırın. Soğuk ağ geçidini onaylamak uygulamaları durdurulmuş durumda tutar (`savedStart: null`, `launch: "separate-review-required"`) ve başlatmaya, SDK güncellemesine, yedeklemeye veya veritabanı geçişine yetki vermez.

`omnitron fleet publish-assets` değişmez genel varlıkları ayrı olarak saklar. Bir düğüm kimliği veya `--local` seçin ve sahip ile sabitlenmiş kaynak envanterlerini içeren `--request` sağlayın. Alındı belgesi eklenen ve yeniden kullanılan dosyaları raporlar. Bu, bir geçiş sırasında eski karma özetli parçaların tarayıcılar için erişilebilir kalmasını sağlayabilir.

Dağıtım protokolü, yayınlamadan önce özel `0600` arşiv tanımlayıcıları (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB sınırı) ve tanımlayıcı-kimlik kontrolleriyle kayıtlı hizmet hesabı olarak çalıştırılan gizli alıcı komutlarını kullanır:
`omnitron fleet verify-published` her iki kurulu uygulama ağacını ve sahip kanıtını doğrular, `omnitron fleet probe-static` hizmet hesabını ve özel kilit dizinini kontrol eder, `omnitron fleet receive-static` arşivi stdin üzerinden aktarır ve doğrular, `omnitron fleet review-static` ret kanıtını salt okunur olarak inceler, `omnitron fleet select-static` doğrudan seçiciyi kontrol eder veya değiştirir ve `omnitron fleet gateway-operation` onaylanmış bir yayınlamayı yürütür. Bu çalışanları manuel olarak çağırmak yerine incelenmiş dağıtım iş akışını çalıştırın. [Ana makine yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md) bakın.

Uyumlu bir aynı SDK geri dönüş sürümünü hazırlamayı (`xec recovery-handlers`), geçmiş kayıt defteri geçiş programlarını doğrulamayı (`reviewRegistryCliRelease`) ve kayıtlı bir PostgreSQL veri sahibini koordine etmeyi (`xec migrate-release`) gerektiren eklemeli PostgreSQL geçişleri için [İncelenmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations) bölümüne bakın.

### Bir sonraki arka plan hizmeti başlatmasını doğrulama {#verify-daemon-startup}

Kontrollü bir arka plan hizmeti (daemon) yükseltmesinden önce Omnitron, sunulan envanteri yeni bir arka plan hizmetinin diskten yükleyeceği yapılandırmayla karşılaştırır. Eksik uygulamalar veya bayat sürüm yolları, arka plan hizmetini durdurmadan önce ön kontrolde başarısız olur. Çatallanmış bir arka plan hizmetinin gerçek Node yürütülebilir dosyası yakalanır ve ana makinenin genel Node bağlantısı değiştirilmeden kontrollü yeniden başlatma için yeniden kullanılır. Systemd yükseltmeleri yakalanan birimin çalışma zamanı bağlamasını korur. Geri yüklemeden sonra uygulamaya özgü sağlık kontrollerinin geçmesi gerekir.

Çalışma zamanı olmayan yeni düğümler varsayılan olarak Node 22.23.4 sürümünü kullanır. Mevcut çalışma zamanları bir dağıtım tarafından genel olarak değiştirilmez. Başka yazılımlar çalıştıran bir ana makineyi yükseltirken uygulama motoru uyumluluğunu kontrol edin ve açıkça kapsamı belirlenmiş bir çalışma zamanı veya denetleyici yapılandırması kullanın.
