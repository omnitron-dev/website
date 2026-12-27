---
id: "tr/omnitron/releases"
slug: "/tr/docs/omnitron/releases"
title: "Sürümler ve doğrulama"
description: "Sabitlenmiş proje ve çalışma zamanı commit'lerinden derleyin, artifact'ları doğrulayın, bir stack üzerinde onaylayın ve kurtarma yolunu koruyun."
locale: "tr"
canonicalId: "omnitron/releases"
canonicalSha256: "833598c43be96c95"
---

# Sürümler ve doğrulama {#releases-and-verification}

`omnitron release`, bir artifact'ı derlemeyi onu dağıtmaktan ayırır. Bir sürüm,
uygulamalarını derlemek için kullanılan **proje commit'ini** ve **Omnitron commit'ini**
kaydeder. Derleme temiz klonlarda çalışır; gate'lerini, artifact'larını ve
manifestini saklar.

## Yerel SDK geliştirme ve registry dağıtımları {#local-sdk-development-and-registry-deployments}

Çalışma alanınız için [registry'yi yapılandırın](../getting-started/package-registry.md#project). Derleme çalıştırıcısına ayrı bir okuyucu verin. Bir sürüm oluşturmadan önce sabitlenmiş sürümlerin erişilebilir olduğunu doğrulayın.

Tam platform sürümlerini pnpm kataloğunuza ve ortaya çıkan registry kilit
dosyasına (lockfile) commit'leyin. Yerel bir framework checkout'u ile `omnitron sdk init`,
tüketici deposu için küçük bir pnpm kancası (hook) hazırlar. Bu kancayı ve
güncellenmiş kilit dosyasını commit'leyin. Kurulu bağımlılıklarını değiştirmeden
önce çalışma ağacındaki uygulamaları durdurun. Tüketici çalışma alanından:

```sh
omnitron sdk dev /work/framework --stack dev
```

Komut, seçilen paketleri derler ve çalışma alanı içe aktarıcıları (importers)
genelinde fiziksel çözümlenmelerini doğrular. `.omnitron/dev-sdk` altındaki
özel bir profil, normal kurulumlara, test komutlarına ve IDE'lere yerel geçersiz
kılmaları (overrides) ve pnpm kilidini sağlar. Platformu düzenlerken komutu
çalışır durumda tutun. Kaynak değişikliklerini izler, başarılı derlemeleri bekler
ve ardından adlandırılmış yerel stack'te izleme politikası etkin olan etkilenmiş
çevrimiçi uygulamaları yeniler. Bir Vite önyüzü, seçilen paketlerin derlenmiş
modüllerini normal HMR yolu üzerinden sunabilir. Uygulama yeniden yüklemesini
kendiniz yönetmek için `--stack` seçeneğini atlayın. Profili ayrı olarak kurmak
için `--no-watch` kullanın. `omnitron sdk dev --stack dev` ile devam edin.
Kaydedilen seçim kalıcıdır, ancak izleyici bir ön plan sürecidir: komut
sonlandığında durur.

Seçimi değiştirmek, öncelikle mevcut bağımlılık kurulumunu ve derleme çıktılarını
`OMNITRON_DEV_CACHE` içinde saklar. Bu kurtarma kopyası uygulama veritabanı
yedeklerinden ayrıdır: `sdk recover` komutunun yeniden derleme veya başka bir
bağımlılık çözümlemesi olmadan birebir önceki SDK baytlarını geri yüklemesini
sağlar. Önbelleği, bildirilen saklanan baytlar için yeterli alana sahip bir
geliştirme birimine yerleştirin. Seçim zaten etkinken açık bir tek seferlik
yeniden derleme veya gözden geçirilmiş başlatma da bir kurtarma kopyası saklar.
Bir Turbo önbellek isabeti çıktı dizinindeki dosyaları yine de değiştirebilir.

Omnitron 0.4.13'ten itibaren her SDK ilerleme satırı bir sonraki aşamayı
adlandırır ve tamamlanan aşamanın süresini toplam geçen süreyle birlikte verir.
Envanter aşaması seçilen dosyaları ölçer. Saklama aşaması bunları kopyalar ve
kopyaları kontrol eder. Doğrulama aşaması özgün dosyaları yeniden kontrol eder
ve kurtarma kanıtını kaydeder. Bildirilen MiB değeri bağımlılıkları ve üretilen
çıktıları kapsar.

Dosya okumaları, girdi kontrolleri ve bağımsız kopyalamalar sınırlı eşzamanlılıkla
çalışır. Kanıt, içeriği, modları ve sembolik bağlantıları deterministik sırada
kaydeder. Kopyalama başarısız olursa, özel hazırlık (staging) dizini kaldırılmadan
önce tüm aktif yazıcılar işini bitirir. Kurtarma işlemi, dışarıdan yapılan
düzenlemeleri veya sahipliği belirlenemeyen yarıda kesilmiş bir yazma işlemini
reddeder. Kurtarmadan önce kaynak tüketicilerini durdurun; bir zaman aşımı,
eski bir yazıcının durduğunun kanıtı değildir.

Kasıtlı olarak durdurulmuş bir çalışma ağacı stack'i için, öncelikle son
durdurma işleminin altyapıyı koruduğunu onaylayın. Durdurulmuş bu durum için
yeni bir başlatma incelemesi alın, ardından özetini (digest) SDK izleyicisine
verin:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

İzleyici SDK'yı derler ve o durdurma için tek bir başlatma ister. İlk onaylanan
uygulama nesilleri (generations) SDK makbuzlarını oluşturur. Yanıt kaybolursa,
yeniden denemeden önce bildirilen durumu inceleyin. Kendi HMR'ını yöneten
uygulamalar (`watch: false`) ayrı olarak raporlanır. Tek bir gözden geçirilmiş
başlatma için `--no-watch` ekleyin.

`omnitron --json sdk status` etkin kaynağı (origin) ve doğrulanmış içe aktarma
sayısını raporlar. Mevcut makbuzları sahibin (owner) geçerli nesilleriyle
karşılaştırmak için `--stack dev` ekleyin.
Geliştirme SDK'sını kullanan uygulamaları durdurduktan sonra, proje kilit dosyasındaki dağıtımla eşleşen komutu seçin.

| Proje dağıtımı | Geliştirmeden çıkış | Doğrulama |
| --- | --- | --- |
| npm paketleri | `omnitron sdk registry` | Kurulu sürümler ve SHA-512 değerleri dondurulmuş registry kilit dosyasıyla eşleşir. |
| Commit'lenmiş SDK arşivleri | `omnitron sdk vendored` | Arşiv Git blob'ları, kilit dosyası hash'leri, kurulu paket dosyaları ve geçişli framework bağımlılıkları eşleşir. |

Sürüm derlemelerinde bu girdiyi zorunlu kılmak için kök paket manifestindeki `omnitron.release.frameworkInput` değerini `"registry"` veya `"vendored"` olarak ayarlayın. Vendored bir sürüm için `--omni-commit` ile tam framework revizyonunu ve yeniden üretim (reproduction) için kaynak deposunu sağlayın. Derleyici, projeyi kurmadan önce arşivleri kontrol eder. Bir dağıtım geçişi yarıda kesildiyse `omnitron sdk recover` kullanın.

## Bir artifact'ı yeniden derleme {#rebuilding-an-artifact}

Hedefli bir derleme, arka plan servisiyle (daemon) aynı stack adlarını çözümler.
Temiz checkout'taki kayıtlı dizinden `omnitron.stacks.json` dosyasını okur,
ardından ad çakışmalarında öncelikli olmak üzere ekosistem dosyasındaki
bildirimleri uygular. Artifact seçimi, veritabanı taşıma (migration) programları
ve gateway statik dosyaları bu çözümlenmiş eşlemeyi kullanır. Geçersiz bir
stack dosyası derlemeyi durdurur.

Ekosistem yapılandırmasını içeren dizini kaydedin. Derleyici tüm depoyu seçilen
commit'te klonlar ve bu yapılandırmayı kayıtlı yolundan okur. Oradan başlayarak
depo köküne kadar en yakın commit'lenmiş `pnpm-lock.yaml` dosyasını bulur. Bu
kilit dosyasının dizini bağımlılık kurulumunu, çalışma alanı derlemelerini ve
gate'leri sahiplenir. İç içe geçmiş bir yapılandırma monorepo kilit dosyasını
paylaşabilir. Manifest, göreli yolunu `project.directory` içinde kaydeder.

Her önyükleme (bootstrap) uygulamasının çalışma zamanı bağımlılığı olarak
`@omnitron-dev/titan` paketini bildirin. Paketleme sırasında derleyici, kurulu
uygulama grafiği içindeki genel giriş noktasını çözümler. Yalnızca bir üst
çalışma alanı tarafından sağlanan bir Titan bağımlılığı, bir arşiv yazılmadan
önce bu kontrolde başarısız olur.

Depoya eklenmiş kilit dosyaları ve bunların sabitlenmiş paket yöneticisiyle
temiz proje ve framework commit'lerinden derleyin. Temiz bir framework
paketindeki derleme zaman damgası commit zamanıdır; sürüm kaydı ise derlemenin
gerçekte ne zaman çalıştığını kaydeder. Git meta verisi olmayan bir kaynak dışa
aktarımı, derleme damgası için tam Unix saniyesi cinsinden `SOURCE_DATE_EPOCH`
sağlayabilir. CI, bağımsız olarak derlenmiş ve paketlenmiş iki arşivin SHA-256
değerlerini karşılaştırır ve dosya içeriğini veya çalıştırma iznini değiştirmenin
hash'i değiştirdiğini doğrular.

Eşit arşiv hash'leri teslim edilen baytları tanımlar. Tek başlarına çalışan bir
süreci tanımlamazlar veya macOS için derlenmiş yerel bağımlılıkların Linux'ta
çalışacağını kanıtlamazlar. Bir stack'i kontrol ederken başlatma makbuzunu ve
hedefin çalışma zamanını kullanın.

### Derleme depolama alanını seçme {#choose-build-storage}

Yerel derleyici, sürüm kataloğu, artifact inceleme ve budama (pruning) aynı
`OMNITRON_RELEASES_DIR` değişkenini kullanır. Bu olmadan sürümler
`$OMNITRON_HOME/releases` içinde yer alır (varsayılan: `~/.omnitron/releases`).
Kaynak checkout'larını, kurulu derleme bağımlılıklarını, günlükleri ve
artifact'ları özel bir diske yerleştirmek için bu değişkeni hem denetleyicinin
(controller) hem de CLI'nin ortamında ayarlayın.

Önce bağlı (mounted) bir derleme diskinde dizinleri oluşturun. Örneğin:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Sürüm dizini mutlak (absolute) olmalı ve halihazırda var olmalıdır.
Kullanılamayan bir disk işlemi başarısız kılar; Omnitron yedek bir bağlama yolu
oluşturmaz veya sistem diskine geri düşmez. Geçici derleme çıktıları, işletim
sisteminin geçici kök dizini altında (macOS/Linux'ta `TMPDIR`, Windows'ta
`TEMP`/`TMP`) benzersiz ve özel bir dizin kullanır. Her alt süreç bu özel dizini
alır; normal tamamlanma, başarısızlık ve iptal durumlarında dizin kaldırılır.
Derleme sürecinin ani sonlandırılması geride geçici veriler bırakabilir. Testler
Unix soketleri oluşturduğunda geçici kök yolu kısa tutun. `--keep-source` kaynak
checkout'larını korur, ancak geçici dosyaları korumaz.

Depolama seçimi ana makineye (host) aittir. Derleme başına ortam geçersiz
kılmaları bu yolları değiştiremez. Dizini değiştirmek mevcut bir kataloğu
taşımaz: artifact'larını ve kayıtlarını koruyun ve her türlü taşıma işlemini
aktif derlemeler ve dağıtımlarla koordine edin. Çalışan bir denetleyici aynı
ayarı normal, gözden geçirilmiş etkinleştirme süreci üzerinden almalıdır.

### Ayrı bir çalışma kopyasını kalifiye etme {#qualify-a-separate-working-copy}

Her checkout'ta proje tarafından sabitlenmiş Node hedefini ve pnpm sürümünü
kullanarak bağımlılıkları kurun. `verifyDepsBeforeRun: error` ayarını koruyun.
Başka bir checkout'ın tüm `node_modules` dizinine verilen bir sembolik bağlantı,
o checkout'ın çalışma alanı durumunu ve bağlantılarını da yeniden kullanır;
yalnızca kilit dosyalarının eşleşmesi bunu bu checkout'ın kurulumu haline
getirmez. Bunun yerine paket yöneticisinin
[içerik adreslenebilir deposunu (content-addressable store)](https://pnpm.io/symlinked-node-modules-structure)
paylaşın. Temiz bir checkout üzerinde projenin bildirilen kontrollerini normal
şekilde çalıştırın:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Depo gereken tüm paketleri zaten içeriyorsa kurulum için `--offline` kullanın.
Eksik bir paket başarısız bir ön koşuldur. Kilit dosyasını, arşiv bütünlüğü
kontrollerini ve izin verilen derleme betiklerini bozulmadan koruyun. Altta yatan
bir test ikili dosyasını doğrudan çalıştırmak bir hatayı teşhis etmeye yardımcı
olabilir, ancak normal paket yöneticisi giriş noktasının geçtiğini kanıtlamaz.
Yerel (native) bağımlılıklar seçilen Node, işletim sistemi ve mimariyle
eşleşmelidir.

Çalışma kopyası kontrolleri o çalıştırma sırasında mevcut olan dosyaları kapsar.
Bir sürüm için hedeflenen kaynağı commit'leyin ve mevcut derleyiciyi kullanın.
Derleyici temiz klonlar oluşturur, dondurulmuş kilit dosyasından kurulum yapar ve
bildirilen gate'leri ile artifact'ları kaydeder. Vendored framework arşivleri
için tam kaynak revizyonunu ve bunu içeren yerel bir depoyu sağlayın; derleyici
bunların baytlarını yeniden üretir ve doğrular. Yeniden üretim, Turbo önbellek
okumaları devre dışı bırakılmış şekilde, tüm yardımcı üretim/bildirim adımları
dahil olmak üzere framework'ün bildirilen `pnpm run build` komutunu çalıştırır.
Bunun yerine kısmi bir görev listesi koymaz. Sonuç, uygulama kurulumu veya
gate'ler çalışmadan önce commit'lenmiş her arşivin SHA-512 değeriyle eşleşmelidir.
Yerel bir Git deposu desteklenen bir kaynaktır ve push gerektirmez.

Güncel SDK paketi derlemeleri derleyiciyi çalışma alanı kilit dosyasından
çözümler. Eski bir SDK için o revizyonun gerektirdiği derleme araçlarını yalıtılmış
derleyicinin `PATH` değişkeninde tutun. Derleme betikleri `npx` çağırıyorsa,
sabitlenmiş Node.js dağıtımıyla birlikte gelen npm CLI'ını dahil edin. Tam sürümü
kalifiye etmeden önce paketin bildirilen derlemesini aynı imajda, aynı `PATH` ve
ağ politikasıyla çalıştırın. Tam derlemenin makbuzu ortaya çıkan artifact'ları
tanımlar.

Yalıtılmış bir denetleyici dizini, kalifikasyon kayıtlarını ve çıktılarını
çalışan bir denetleyicinin kayıt defterinden uzak tutar. Deneme için yeni bir
dizin oluşturun, arka plan servisini (daemon) durdurulmuş halde bırakın ve her iki
komut için de aynı dizini kullanın:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Bir monorepo içinde iç içe bulunabilen `omnitron.config.ts` dosyasını içeren
dizini kaydedin. Gate'leri çalışma alanının `package.json` dosyasındaki
`omnitron.release.gates` üzerinden veya mevcut `scripts/gates.mjs` dosyası
üzerinden bildirin; asla her ikisini birden kullanmayın. İkisi de yoksa manifest
`not-run` kaydeder; bir artifact testlerin geçtiğinin kanıtı değildir.
`OMNITRON_HOME` denetleyici durumunu yalıtır; test veritabanlarını, uygulama
portlarını veya harici servisleri yalıtmaz. Projenin kontrolleri için bunları
ayrı olarak yapılandırın.

### Paket yöneticisi çözümleme semantiğini koruyun {#keep-package-manager-resolution-semantics}

Doğrulanmış bir sürüm, dondurulmuş kilit dosyasından (lockfile) yüklenen üretim bağımlılık grafiğini korur. Derleme yeniden kullanımı; etkin pnpm override kurallarını, bunların sıralamasını ve yerel override arşiv içeriklerini hash'ler. Bu nedenle sürüm nitelikli dosyalar, takma adlar (aliases), üst pakete özgü seçiciler ve bağımlılık kaldırma işlemleri, başka bir paket yöneticisinin kurallarına dönüştürülmeden aynı derleme kimliğine katılır. Aynı yoldaki arşiv baytlarının değiştirilmesi yeniden kullanımı geçersiz kılar; başka bir geçici yoldaki özdeş bir checkout ise geçersiz kılmaz. Yerel override arşivleri seçilen çalışma alanı içinde kalmalı ve doğrulanmış baytlarını korumalıdır.

npm ile yüklenebilir bir kaynak paketi farklı bir çıktıdır. Desteklediği override biçimleri daha dardır. Özellikle, pnpm'in `parent>child` sözdizimi yalnızca doğrudan alt bağımlılığı hedeflerken, iç içe geçmiş bir npm override'ı daha derin alt bağımlılıkları da etkiler. Omnitron, etkisini genişletmek yerine desteklenmeyen bir dönüştürmeyi reddeder. Sürüm nitelikli yerel arşivler de doğrulanmış sürüm yolunu gerektirir:

```bash
omnitron release build <project>
```

Bu işlem, seçilen hedef için doğrulanmış yüklü grafiği paketler. Kaynak, kilit dosyası, arşiv veya çalışma zamanı kabul denetimlerini gevşetmez. Yerel [pnpm override semantiğine](https://pnpm.io/settings/dependency-resolution#overrides) ve [npm paket override semantiğine](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides) bakın.

### Depo kimliğini kimlik bilgilerinden ayrı tutun {#keep-repository-identity-separate-from-credentials}

Depo adresleri; CLI, Console ve dışa aktarılan manifestlerde herkese açık derleme köken bilgisinin parçası haline gelir. Kimlik doğrulama için bir Git kimlik bilgisi yardımcısı (credential helper) veya SSH aracısı (agent) kullanın. Sürüm derlemeleri; HTTP kullanıcı bilgisi, parola, sorgu parametresi veya parça (fragment) içeren uzak URL'leri klonlamadan veya bu adresleri kaydetmeden önce reddeder. Standart SSH kullanıcı adları ve yerel depo yolları desteklenmeye devam eder.

Mevcut, güvenli olmayan veya hatalı biçimlendirilmiş bir manifest, güvenli bir ret nedeni ile birlikte **geçersiz manifest** olarak raporlanır; tamamlanmamış bir derleme olarak sunulmaz. Katalog, gömülü üretici manifestleri dahil olmak üzere ham meta verilerini saklı tutar. Kabul denetimi, sabitlenmiş baytlarını değiştirmeden aynı kimlikleri doğrular. Doğrulanmış özgün bir manifesti geri yükleyin veya kimlik bilgisi içermeyen bir uzak depo ile yeni bir sürüm oluşturun; seçili bir manifesti düzenlemek özetini (digest) geçersiz kılar.

### Bağımsız proje işlemleri {#independent-project-operations}

Bir proje ekibi, CLI üzerinden veya Console'daki **Sürümler → Derle** bölümünden bir denetleyici derlemesi gönderebilir. Her ikisi de aynı Netron servisine gönderim yapar. Döndürülen iş kimliği (job ID), işi istemciler genelinde tanımlar. İstemcinin kapatılması, işi denetleyici gözetiminde bırakır.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Yüklü araçları, derleme yuvalarını ve yayımlama desteğini incelemek için `omnitron --json release preflight` komutunu çalıştırın. Console derleme iletişim kutusu aynı yetenekleri okur ve tek bir özel derleyiciye sahip daha eski denetleyicilere saygı gösterir. Farklı projeler eşzamanlı olarak derlenebilir. Yinelenen bir gönderim, mevcut iş kimliği ile reddedilir. İşi takip etmek veya iptal etmek için bu kimliği kullanın. Denetleyici varsayılan olarak en fazla iki derleme veya tek CPU'lu bir derleyicide bir derleme başlatır. CPU, bellek, disk ve test servisi kapasitesiyle eşleşmesi için örnek yapılandırmasında `releaseBuildConcurrency` değerini ayarlayın. Sonraki projeler gönderim sırasına göre bekler. Kuyruğa alınmış bir işi iptal etmek, onu kurulum veya yürütmeden önce kaldırır. Çalışan her işin kendi kaynak dizini, günlükleri, işlem grupları ve iptal sinyali vardır.

Kuyruğa alınmış ve çalışan işler projenin **Sürümler** görünümünde yer alır. Genel çalışma alanı ise projeler genelindeki etkin işleri gösterir. Operatörler bir işi iptal edebilir. İzleyiciler işin ilerleyişini inceleyebilir. Ortam (environment) geçersiz kılmaları yönetici erişimi gerektirir. İş geçmişi ortam değişkeni adlarını saklar ve değerlerini çıkarır. Bir denetleyici yeniden başlatmasından sonra nihai manifest sonucu kurtarır. Tamamlanmamış bir iş kesintiye uğramış olarak tanımlanır ve incelemeye açıktır. Yeniden denemek için yeni bir gönderim yapın.

#### Nitelikli bir sürümü dağıtın {#deploy-a-qualified-release}

Derlemeyi; Node yürütülebilir dosyası, ABI ve libc dahil olmak üzere yürütme hedefiyle eşleşen bir makinede yapın. Ön plan `release build` giriş noktası, çalışan bir denetleyicisi olmayan yalıtılmış CI derleyicilerini destekler. Yapılandırılmış, paylaşılan S3 uyumlu bir sürüm deposu, nitelikli sürümleri bir derleyici ile bir denetleyici arasında taşır. Dizin (index), tüm baytlar ulaştıktan sonra yayımlanır. Güncel yazıcılar her yükü (payload) SHA-256 ile adresler ve koşullu bir S3 PUT kullanarak format 2 dizini işler (commit). Aynı kimlik altında farklı derlemelere sahip eşzamanlı yayıncılar, kazanan yükün üzerine yazamaz. Aynı derlemenin eşzamanlı ölçümleri mevcut dizinle birleştirilir. Okuyucular, sürümü yüklemeden önce her yükü ve manifesti doğrular.

Format 2 yazımlarını etkinleştirmeden önce paylaşılan bir depodan yayımlama veya çekme yapan denetleyicileri yükseltin. Güncel okuyucular format 1'i de kabul eder. Değiştirilmemiş eski bir dizin format 1'de kalır. İçeriğinin güncellenmesi veya bir onarım başlatılması doğrulanmış bir format 2 anlık görüntüsü yayımlar. Halihazırda yüklü olan uygulamalar kendi yerel seçimlerini kullanır. S3 uç noktası koşullu PUT işlemlerini ve güçlü ETag'leri desteklemelidir.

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

Denetleyici yapılandırılmış bir hedef bildirdiğinde, **Sürümler → Bir sürüm derle** seçeneği **Doğrulanmış derlemeyi paylaşılan depoya yayımla** olanağını sunar. Her iki istemci de aynı işi gönderir. Yayımlama, tüm kapılar (gates) geçildikten ve istenen yapıtlar (artifacts) derlendikten sonra başlar. Nihai makbuz dizinin SHA-256 değerini içerir. Bir denetleyici yanıtı kaybederse işi inceleyin ve tamamlanan derlemeyi uzlaştırmak için `release push <id>` komutunu kullanın. Yalıtılmış bir derleyici yine de bir ön plan derlemesi çalıştırabilir ve doğrulanmış dizinini yapılandırılmış bir makineden `release push` ile yayımlayabilir.

**Sürümler → Dağıt** ve yığının (stack) sürüm iletişim kutusu, bir katalog seçimini veya tam bir sürüm kimliğini kabul eder. İlk denetim salt okunurdur. **Getir ve doğrula**, eksik bir sürümü denetleyici kataloğuna aktarır ve hedef kabulünü yineler. Hazırlık aşaması ayrıca yerel bir yığın için yüklü arşivleri aşamalandırır (stage). Aynı eksik sürümü isteyen farklı yığınlardaki operatörler indirmeyi paylaşır. Tamamlanmamış bir yerel dizin, inceleme için bozulmadan kalır. Açıkça belirtilen bir `stack start --release` komutu, yapılandırılmış deponun kendisinden getirme yapabilir. Otomatik sürdürme ise yüklü seçimi kullanır.

Başlatma sırasında etkileşimli CLI ve Console; seçilen proje, yığın ve sürüm için değişen düğüm ve uygulama gözlemlerini görüntüler. İletişim kutusu, yürütme devam ederken yığını açabilir. Tamamlanmış bir aktarım veya kullanılamayan bir ilerleme akışı başlatmayı sonlandırmaz. Dağıtımdan sonra başlatma makbuzlarını ve uygulama hazır olma durumunu inceleyin. Geri alma (rollback), aynı kabul ve başlatma işlemleri aracılığıyla önceki doğrulanmış sürümü kullanır. Bir migrasyon kalıcı verileri değiştirdiğinde veritabanı uyumluluğunu denetleyin ve yığına özgü bir kurtarma noktası saklayın.

Derleme yuvaları ve dağıtım kiralamaları (leases) farklı kaynakları korur. Ayrık düğümlerde projeler bağımsız olarak dağıtılır. Değişmez (immutable) dağıtımlar, paylaşılan bir düğümde tanımlanmış bir yazıcı için beş dakikaya kadar bekler. Yığın bildiriminde `settings.deploymentLeaseWaitSeconds` değerini 0 ile 1800 arasında ayarlayın. Sıfır değeri çekişmeyi (contention) hemen bildirir. `stack progress` ve Console dağıtım görünümü, meşgul edilen düğümü ve onu tutan yığını gösterir. Bekleme sırasında edinilen diğer düğümler serbest bırakılır. Çekişmeden sonraki ilk değişiklikten önce yeni bir kabul denetimi yapılır. Çözümlenmemiş bir uzak komut inceleme gerektirir. Değişmez bir dağıtım için kiralamalarını edinmek üzere tüm hedef düğümlerin erişilebilir olması gerekir.

Kontrol düzlemi tasarımı, paylaşılan ana bilgisayarlar için sahiplik sınırlarını ve hata senaryolarını açıklar. [Çok projeli dağıtım denetimi ve tasarımı](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrasyon kökenini inceleyin {#inspect-migration-provenance}

Bir uygulama yapıtı, sahip olduğu Git paketini `artifacts[].packageSource` içinde kaydeder. `migrations` eşlemesi izlenen migrasyon dosyalarını tanımlar; `migrationPrograms` ise dosya adlarında `migrations` geçmeyen kayıt defterleri (registries) dahil olmak üzere açıkça bildirilen giriş modüllerini tanımlar.

Bildirilen her giriş; kaynak yolunu, Git blob'unu ve SHA-256 değerini, ayrıca gerçek paketlenmiş kapanımdaki (closure) derlenmiş yolu ve SHA-256 değerini kaydeder. Derleyici, dağıtımla aynı veritabanı sahipliğini ve yığın geçersiz kılmalarını kullanır. `--for <stack>` ile yalnızca o yığının bildirimlerini kaydeder. Seçili bir yığın olmadığında yapılandırılmış yığınları birleştirir ve çakışan bağlamaları (bindings) reddeder. Uygulama veya migrasyon kodunu çalıştırmadan fiziksel dosyaları ve işlenmiş (committed) kaynak baytlarını doğrular.

Program kökeni, bir veritabanında hangi migrasyonların çalıştığını kanıtlamaz ve içe aktarılan her kaynak dosyanın envanterini çıkarmaz. Bir migrasyon eklendiğinde bir kayıt defteri değişebilir; parmak izi, değişmez migrasyon dosyası eşlemesinden ayrıdır. Uygulanan migrasyon gövdelerini veritabanı geçmişiyle karşılaştırmaktan paylaşılan Kysera çalıştırıcısı sorumlu olmaya devam eder. İçe aktarılan uygulamalar üreticinin kayıtlarını korur. Daha eski bir yapıttaki eksik kayıtlar **bilinmiyor** anlamına gelir ve boş bir migrasyon dosyası eşlemesi, migrasyon programlarının olmadığını kanıtlamaz.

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

`trustedManifestSha256` değerini, incelenen depodan bağımsız olarak, gözden geçirilmiş sürüm seçiminden edinin. Sonuç; tüketici yapıtını, özgün üreticisini ve hedefini, doğrulanmış kapanımını ve istenen her dosyanın boyutunu ve SHA-256 değerini içerir. Varsayılan depo `releasesRoot` ile geçersiz kılınabilir.

İnceleme; sürüm yükleme, sınırlı çıkarma ve tam kapanım doğrulaması işlemlerini yeniden kullanır. İnceleme makinesinden farklı bir hedefi kabul eder ve hiçbir zaman uygulama kodunu içe aktarmaz, bir sahip başlatmaz veya bir kurulum kaydetmez. İstenen dosyalar fiziksel normal üyeler olmalıdır. Hash hesaplama akış (stream) halinde yapılır; `includeContents`, dosya başına en fazla 4 MiB ve istek başına en fazla 16 MiB içeriğe izin verir. Başlatma girişine ek olarak en fazla 64 dosya istenebilir. Özel geçici kopyalar hem başarı hem de başarısızlık durumunda kaldırılır. Mevcut tam ağaç doğrulayıcısının kaynak sınırları geçerliliğini korur.

Bu işlem güvenilir manifeste göre bütünlüğü kanıtlar; dağıtım iznini, geçilmiş sürüm kapılarını, uygulama davranışını veya migrasyon güvenliğini kanıtlamaz. Kayıtlı bir derlenmiş başlatması, kapanımı veya hedefi olmayan eski bir arşiv reddedilir. Paylaşılan yükleyici, seçilen sürümdeki tüm arşivleri doğrular; bu nedenle eksik veya bozuk bir kardeş yapıt da incelemenin reddedilmesine neden olur.

### Çalıştırma hedefini eşleştirme {#match-the-execution-target}

Denetlenmiş bir uygulama arşivi; derlenmiş kodunu, üretim bağımlılıklarını, kurulu isteğe bağlı paketlerini ve çözümlenmiş eş bağımlılıklarını (peers) içerir. Arşivi hedef işletim sistemi, mimari, Node ikilisi ve libc ile derleyin. `omnitron release show <release>` komutu ve **Releases → Built with** bölümü hedefi gösterir. Daha eski bildirimler (manifest) *Target not recorded* ifadesini gösterir. JSON çıktısı ayrıca Node çalıştırılabilir dosyasının özetini (digest) içerir.

Uygulama, eksiksiz SDK ve önyükleme (bootstrap) bağdaştırıcısına kendi içinde sahiptir. Yerel ve uzak kurulum aynı arşivlenmiş bağımlılık grafiğini korur: paket baytları, eş bağımlılıklar, isteğe bağlı bağımlılıklar ve modül kimlikleri derleme tarafından kabul edilenlerle aynı kalır. Bağımsız olarak güncellenen bir sahip (owner), süreç denetimini ve birebir aynı Node çalıştırılabilir dosyasını sağlar; uygulamanın Titan veya Omnitron paketlerinin yerini almaz. Uygulama SDK commit'i ve sahip commit'i ayrı kimliklerdir ve farklı olabilir.

Her iki yol da aynı sınırlı arşiv çıkarma ve kapanış (closure) doğrulamasını kullanır. Çalıştırmadan önce arşiv özetini ve boyutunu, derlenmiş başlatma giriş noktasını, özel paket grafiğini, tüm yükü (payload), hedefi ve izin verilen Node seçeneklerini doğrularlar. Denetlenmiş teslimat, bağımlılıkları kurmadan veya grafiği yeniden bağlamadan çevrimdışı çalışır. Bir uyuşmazlık durumunda işlem nedenini belirterek reddedilir; kurulu bir arşivi değiştirmek yerine gerekli hedef için yeniden derleyin veya bildirilen girdiyi onarın.

Uzak kabul (remote admission) ve denetlenmiş teslimat aynı kimliği doğrulanmış yerel (native) sahip yoklamasını (probe) kullanır. Bu yoklama; kayıtlı denetleyiciyi (supervisor), canlı süreci, mühürlü çalışma zamanını ve özel Netron yerleşik çalıştırma protokolü 1'i doğrular. Yoklama, hedefi denetleyiciden ve SSH oturum açma kabuğundan bağımsız olarak sahibin gerçek Node çalıştırılabilir dosyasıyla ölçer. Kabul aşaması platformu, mimariyi, Node sürümünü, yerel ABI'yi, çalıştırılabilir dosya SHA-256 değerini ve libc'yi her bir yapının (artifact) üreticisiyle karşılaştırır. Eşleşen bir çatı (framework) commit'i bu kanıtın yerini tutamaz; farklı çatı commit'leri geçerlidir.

Alıcı arka uç (backend), kanıtlanmış (attested) çalışma zamanından çıkarıcıyı sağlar; sahip ise çalıştırma bağlamasını sağlar. Teslimat, kayıt ve başlatma öncesinde sahip kimliği (Owner ID), PID ve denetleyici dönemi (epoch) kontrol edilir. Bilinmeyen bir protokol, eşleşmiş (coupled) bir arka plan servisi veya değişmiş bir yetki işlemi reddeder. Bu kontroller mevcut rol ve alıcı yalıtımı (recipient-fencing) gereksinimlerini korur; düğümler arası bir işlem (transaction) değildir. Daha eski bir sahip, daha yeni başlatma makbuzu (launch-receipt) yeteneklerini talep etmeden uygulamasının kendi uyumlu SDK'sını çalıştırabilir.

İsteğe bağlı `NODE_OPTIONS=--max-old-space-size=<MiB>` ayarı arşivde kaydedilen değerle eşleşmelidir. Ek modül yolları, yükleyiciler (loaders) ve ön yüklemeler (preloads) kanıtlanamaz. Başlatmadan sonra sahip, uygulama giriş noktasını, çalışma zamanını ve kurulu dosya ağacını doğrular. Başlatma makbuzu, CLI ve Console'un teslimat geçmişi ile bir sürecin gerçekte çalıştırdığı sürümü ayırt etmesini sağlar.

### Kayıp bir yanıtın ardından uzak başlatmayı yorumlama {#remote-start-evidence}

Kesilen bir bağlantı iki ayrı soru bırakır. Alıcı düğüm uygulamayı başlattı mı? Denetleyici hangi sürümün çalıştığını doğrulayabilir mi? Bir başlatmayı tekrarlamadan önce alıcının başlatma makbuzunu, çevrimiçi uygulama sayısını ve uygulama sağlığını kontrol edin.

Denetleyici, bir SSH yanıtı kaybolduktan sonra alıcının kapsamlı tanılama bilgisini okuyabilir. Bekleyen bir sonucu, zaman aşımını, kayıp bir arka plan servisi bağlantısını ve değişmiş bir yapılandırmayı birbirinden ayırt eder. Kısmi bir başlatma, çevrimiçi uygulamaların sayısını içerebilir. Ham CLI çıktısı alıcı düğümde kalır.

Tamamlanmamış tek kontroller ilk Docker sağlık yoklamaları olduğunda sağlama (provisioning) işlemi iki dakikaya kadar bekleyebilir. Uygulama kurulumundan önce aynı konteyner kimliklerini ve tam sağlama sonucunu kontrol eder.

### Yerel bir yığını sabitleme {#pin-a-local-stack}

Yerel bir yığın, uygulama kodunu geliştirici çalışma kopyasından (checkout) ayrı tutabilir. Seçili sürümü, gelecekteki başlatmalar için kullanılan arşivi ve bildirimi (manifest) tanımlar. Kayıtlı projenin yapılandırması hâlâ çalışma dizinlerini, ortamı, veri konumlarını ve altyapıyı sağlar. Hiç sürüm seçmemiş bir yığın, çalışma ağacından başlatılmaya devam eder.

Kabul aşaması, yapılandırmanın kaynak girdilerini sürüm commit'i ile karşılaştırır. Göreli içe aktarmalar (relative imports) aynı depo içindeki herhangi bir yerdeki kardeş yapılandırmalara veya paylaşılan dosyalara ulaşabilir; bu dosyalar ve gönderilen yapılandırma dizinleri kontrole dahil edilir. Kullanılan bir sembolik bağlantı ve çözümlenmiş hedefi birlikte değerlendirilir: yalnızca bağlantıyı değiştirmek, mevcut baytları özdeş olan başka bir yapılandırmayı sessizce seçemez. Dizin yollarındaki bağlantılar da dahil olmak üzere kullanılan her bağlantı izlenmelidir (tracked); çözümlenmiş hedefi aynı depo içinde kalmalı ve yok sayılan (ignored) bir kaynak girdi olmamalıdır. Aynı kurallar gönderilen yapılandırma dosyaları tarafından kullanılan bağlantıları da kapsar. İzlenmeyen veya depo dışına taşan bağlantılar, yok sayılan hedefler, depo dışında içe aktarılan kodlar ve kendi doğrulanmış bağlaması olmayan bir Git alt modülü (submodule) içindeki kaynaklar kabulü reddeder.

Bir girdi envanteri hatası hazırlığı durdurur; kontrol edilen dosya kümesini sessizce daraltmaz. Yapılandırma tarafından açıkça okunan makineye özgü gizli anahtarlar (secrets) gibi sıradan yok sayılan çalışma zamanı dosyaları, baytları sürüm commit'ine karşı doğrulanmayan çalışma zamanı girdileri olarak kalır. Bu istisna, yok sayılan içe aktarılmış kodu veya kullanılan bir sembolik bağlantının yok sayılan hedefini kabul edilebilir kılmaz. Bir kaynak makbuzu, güvenilen yapılandırma kodunun okuyabileceği her harici dosyayı veya hizmeti kanıtlamaz.

1. Proje sürümünü yerel çalıştırma hedefi için derleyin. Her uygulamanın paketlenmiş bir giriş noktasına ve eksiksiz bir üretim bağımlılık grafiğine ihtiyacı vardır. Önyükleme (bootstrap) uygulamaları kendi uyumlu Titan ve Omnitron bağdaştırıcılarını çözümlemelidir. Varsayılan olarak paketlenmiş önyükleme `dist/bootstrap.js` dosyasıdır. Paket içinde farklı bir derlenmiş JavaScript dosyası seçmek için uygulamanın `releaseEntry` ayarını yapın.
2. `omnitron --json stack prepare-release <project> <stack> <release>` komutunu çalıştırın. Hazırlık aşaması arşivleri doğrular ve onları özel bir dizinde aşamalandırır (stage). Yığın trafik sunarken çalıştırılabilir. Başarılı bir hazırlık `prepared: true`, `ok: false`, `state: "requires-stop"` bildirebilir. Dosyalar hazırdır, ancak etkin uygulamalar hâlâ önceki kodu kullanmaktadır. Bağımsız sahipliğe sahip yerel bir yığın için `declarations: "refresh-required"`, denetleyicinin korumayı gözden geçirebilmesi için bu özel adaydan bildirimlere (declarations) ihtiyaç duyduğu anlamına gelir. Bir yönetici, mevcut dağıtım hizmet verirken `omnitron topology refresh <project> <stack> --release <release>` komutunu çalıştırır. Uygulama bazlı yakalama hatalarını inceleyin. Kabulü tekrar kontrol edin ve durdurmayı planlamadan önce gerçek kaynakları gözden geçirmek için `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` komutunu çalıştırın. Durdurma gerektiren bir yerleştirme hâlâ bu durumu bildirir.
3. `omnitron --json stack status <project> <stack>` çıktısından mevcut seçimi kaydedin ve bir uygulama bakım penceresi üzerinde anlaşın. Veritabanlarını ve diğer yığın konteynerlerini çalışır durumda tutmak için `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` komutunu gözden geçirin, ardından aynı modu `--review <digest>` ile çalıştırın. Bu işlem uygulamaları durdurur, otomatik devam etmeyi devre dışı bırakır ve altyapı sahipliği ile seçili sürümü korur. Devam etmeden önce her durdurma makbuzunu onaylayın. `--keep-infrastructure` seçeneğini yalnızca gözden geçirilen plan konteyner kaldırmayı içerdiğinde çıkarın. Kurtarma için önceki sürümü veya çalışma ağacını erişilebilir tutun.
4. `omnitron stack start <project> <stack> --release <release>` komutunu çalıştırın. Uygulama hazırlığını ve kaynağa özgü sağlık kontrollerini doğrulayın. Denetleyici kurtarması da dahil olmak üzere sonraki sade bir başlatma aynı bildirimi seçer. Proje yeniden yüklemeleri fiziksel sürüm girişini korur.

Denetleyici, seçilen kimliği ve bildirim SHA-256 değerini SQLite içinde saklar. Sahip, tanımları değişirken uygulamaları yalıtılmış (fenced) tutar. Geçiş sırasında sahip bir onay (acknowledgement) kaybederse, işlemi tamamlamak için açık bir başlatma komutu vermeden önce yığını inceleyin. Değiştirilmiş veya eksik sürüm içerikleri başlatmayı engeller.

Denetleyici çökme kurtarmasını test etmeden önce, yeni nesil için `execution.recovery.status` değerinin `ready` olduğunu kontrol edin. Bir uygulamayı durdurmak veya başlatmak önceki sertifikayı geçersiz kılar. Bir sonraki sertifikadan önce meydana gelen bir çökme, yerleşik sahibin uygulamalarına hizmet vermeye devam etmesine ve denetleyicinin (supervisor) mutabakat (reconciliation) beklemesine neden olur. Bkz. [Arka uç çökmesi sonrası kurtarma](./backend-handoff.md#recovery-after-a-backend-crash).

Geri almak (rollback) için etkilenen uygulamaların durduğunu doğrulayın ve önceki sürüm kimliğiyle aynı başlatma komutunu çalıştırın. Özgün kaynak çalışma ağacıysa `omnitron stack start <project> <stack> --working-tree` komutunu kullanın. Bu seçim sonraki yeniden başlatmaları etkiler. Veritabanı geçişleri (migrations), harici yazmalar ve kesinti sırasında gelen olaylar kendi uyumluluk ve kurtarma planlarına ihtiyaç duyar. Kod geri alma işlemi bu verileri geri yüklemez.

Yerel bir sabitleme, macOS veya Linux üzerinde bağlı bir bağımsız çalıştırma sahibi ve derleme sırasında kaydedilmiş Node çalıştırılabilir dosyası özetini gerektirir. Başka bir denetleyiciye ait bir tahsis (allocation), sürümünü o denetleyiciden alır. Değiştirilebilir bir çalışma ağacı statik dizini sunan yerel bir ağ geçidi (gateway) bu sürüm seçimini kullanamaz. Arşiv dışındaki bir betiğe veya sembolik bağlantıya dayanan bir uygulama, sabitlenebilmesi için önce o bağımlılığı paketlemelidir.

### Yerel bir yığının uygulamalarını değiştirme {#changing-a-local-stacks-applications}

Yerel bir yığın uygulama eklediğinde veya kaldırdığında aynı sürüm hazırlama, gözden geçirilmiş durdurma ve açık başlatma adımlarını kullanın. Sabitlenmemiş bir geliştirme yığını, kayıtlı yapılandırmasıyla aynı sahip sözleşmesini kullanır. Sahibin `stoppedStackReconciliation@1` yeteneğini duyurması gerekir. CLI `stack prepare-release` komutu ve Console'un sürüm kabul ekranı, tutulan kayıtlardan hangilerinin emekliye ayrılacağını gösterir. Daha eski bir sahip, seçili sürüm değişmeden önce gereken sahip yükseltmesini bildirir.

1. Önceki yapılandırmayı, sürümü ve veri kurtarma planını saklayın. İçe aktarılan tüm uygulamalar için eksiksiz üretici arşivleri dahil olmak üzere yeni yapılandırmayı ve sürümü hazırlayın. Paylaşılan bir worker'ın betik özeti tek başına içe aktardığı SDK'yı sabitlemez.
2. **Tüm eski yığının** durdurulmasını gözden geçirin ve tamamlayın. Tutulan envanteri, hedef yapılandırmadan halihazırda çıkarılmış uygulamaları da içerir. Veritabanlarının ve diğer konteynerlerin kalması gerektiğinde `--keep-infrastructure` bayrağını kullanın.
3. Yeni sürümü açıkça başlatın. Sahip, durdurulmuş tam nesilleri doğrular, geçerliliğini yitirmiş kaynak izlemelerini sonlandırır, tutulan tanımları günceller ve hedef grafiğin dışındaki kayıtları emekliye ayırır. Ardından normal bağımlılık sıralı başlatmayı kabul eder. Günlükler, yapıtlar ve altyapı korunur.
4. Her uygulamanın gözlemlenen sürümünü ve sağlık durumunu doğrulayın. Bir denetleyici kesintisinin ardından gerçek sahip durumunu inceleyin ve seçili başlatmayı açıkça yeniden deneyin. Soğuk kurtarma aynı SQLite seçimini okur. Önyükleme ve otomatik devam etme, tutulan uygulamaları asla kendi başına kaldırmaz.

Geri alma işlemi için mevcut yığını durdurun, önceki yapılandırmayı geri yükleyin ve önceki sürümü açıkça seçin. Daha önce emekliye ayrılmış kayıtlar, bu özgün mühürlenmiş yapıtlardan yeniden oluşturulur. Bayat bir plan, doğrulanmamış süreç çıkışı, tamamlanmamış işlem veya başarısız kalıcı yazma işlemi geçişi engeller; başarılı bir kaldırma olarak değerlendirilmez.

Böylece paylaşılan hizmetler yığını mühürlenmiş üretici grafiğini korurken ayrı bir geliştirme yığını HMR sağlayabilir. Mevcut karma bir yığını bölmek yine de o eski yığına ait tüm uygulamaların gözden geçirilmiş tek bir durdurma işlemini gerektirir. Bu durum uygulama başına kalıcı, herkese açık durdurma veya kaynak seçimi sunmaz ve etkilediği paylaşılan hizmetler gözden geçirilmeden tüm yığının değiştirilmesini güvenli hale getirmez.

### Geliştirme modu ve seçili sürüm {#development-mode-and-a-selected-release}

Yerel bir yığın, kayıtlı çalışma ağacını veya seçili bir sürümü çalıştırabilir. Yerel bir ana makine, `cwd` olarak kullanılan bir proje çalışma kopyası ve `watch: true`, çalışan kodun o çalışma kopyasından geldiği anlamına gelmez. Her uygulamanın gözlemlenen sürüm kimliğini ve giriş noktasını inceleyin. Paketlenmiş bir statik web sunucusu Vite çalıştırmaz veya HMR sağlamaz; çalışma kopyasını düzenlemek o sunucuyu güncelleyemez.

Mevcut kalıcı seçim **tüm yığın** için geçerlidir. `stack start --working-tree`, sonraki başlatmaları yığındaki tüm uygulamalar için değiştirir ve o yığının gözden geçirilmiş bir durdurma işlemini gerektirir. `project reread` seçili bir sürümü korur. Şu anda çalışma ağacı ile sürüm kodu arasında uygulama başına kalıcı bir geçiş yoktur. Böyle bir geçişi simüle etmek için kurulu bir yükü değiştirmeyin veya sahip girişini özel olarak yeniden tanımlamayın: bu işlem seçimi atlar ve kurtarma sırasında kaybolabilir.

Uygulama başına güvenilir bir geçiş; başlatma, yeniden okuma ve tanılama aşamalarında aynı kalıcı kaynak seçimini ve seçili uygulamalarla sınırlandırılmış bir sahip geçişini gerektirir. Diğer süreç kimliklerini korumalı, bir denetleyici kesintisini atlatmalı ve geri alma için önceki kaynağı saklamalıdır. Bu sözleşme uygulanıp doğrulanana kadar, paylaşılan bilimsel veya üretim hizmetleri içeren bir yığın önyüz düzeltmesi amacıyla geliştirme moduna geçirilmemelidir.

### Başka bir projeden uygulama kullanma {#use-an-application-from-another-project}

Bir tüketici, bağımsız olarak derlenmiş bir üretici sürümünden bir uygulamayı sabitleyebilir. Üretici sürümü denetleyici sürüm deposunda halihazırda mevcut olmalıdır. Kimliğini ve tam `manifestSha256` değerini `omnitron --json release show <release-id>` komutuyla alın; Console aynı özeti **Releases → Built with → Manifest SHA-256** altında gösterir. Her iki değeri de tüketici yapılandırmasına kaydedin:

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

Tüketiciyi olağan `omnitron release build` komutuyla derleyin. Bu komut üretici kapılarını, arşiv boyutunu ve özetini, dondurulmuş girişi, paket kaynağını ve yürütme hedefini denetler. Bu kayıtları içermeyen eski bir arşiv içe aktarılamaz. Bir tüketici takma adı, kendi yığınındaki uygulama adını değiştirir; arşivi yeniden derlemez veya üreticinin SDK'sını değiştirmez. Tüketici, üretici bildiriminin tam baytlarını ve arşivini taşır; dolayısıyla bağımsız üretici sürümü daha sonra depodan kaldırılsa bile kendi kendine yetmeye devam eder. İç içe geçmiş içe aktarmalar her üretici referansını ve bağımsız kapı sonuçlarını korur.

**Releases → Artifacts** bölümünde bir uygulamanın kaynağını genişleterek üretici deposunu ve işlemesini (commit), SDK işlemesini, hedefini ve bildirim zincirini görebilirsiniz. CLI metin ve JSON çıktıları da uygulama başına aynı köken bilgisini gösterir. Tüketicinin üst düzey kaynak alanları yine kendi derlemesini tanımlar. Bunlar kaydedilmiş derleme girdileridir; güncel başlatma gözlemleri **Deployment state** bölümünde yer alır.

İçe aktarılan uygulamalar şu anda doğrulanmış **yerel** sürüm kurulumunu kullanır. Tüketici sürümünü yukarıda açıklandığı gibi hazırlayın ve seçin. Üreticinin Node çalıştırılabilir dosyası, ABI'si ve platformu yerel yürütme sahibiyle eşleşmeli; kendi bağdaştırıcısı ve bağımlılıkları arşiv içinde kalmalıdır. Varsayılan çalışma dizini kurulu pakettir. Açıkça belirtilen bir `cwd`, harici değiştirilebilir verileri işaret edebilir ancak bir geliştirme çalışma kopyasından çalışma zamanı kodunu veya bağımlılıklarını yeniden içeri sokmamalıdır. Bir `releaseFrom` girdisi ayrıca `bootstrap`, `script`, `releaseEntry`, `releaseRoot` alanlarını geçersiz kılamaz veya bir izleyiciyi etkinleştiremez.

Hazırlık aşaması, üretici önyüklemesini çalıştırmadan kodu doğrular. Ön koşul ve topoloji ayrıntıları, bildirimi normal uygulama yaşam döngüsü aracılığıyla erişilebilir olana kadar bilinmez; çözümlenemeyen bir içe aktarma açıkça bildirilir. Seçili bir sürüm değiştirilirken geçiş (migration) denetimleri gerçek üretici paketini ve mevcut geçiş dosyalarını karşılaştırır. Önceki köken bilgisinin eksik olması veya uygulanmış geçişlerin değiştirilmiş olması güncellemeyi engeller.

İçe aktarılan bir uygulamanın uzak dağıtımı, kaynak sağlama veya kayıt değişikliklerinden önce reddedilir. Bunun için üretici tarafından yakalanmış dağıtım bildirimleri ve uyumlu bir uzak sahip gerekir; yerel bir içe aktarma bu yetenekleri kazandırmaz. Daha eski yerel sahipler, doğrulanmış paketi çalıştırabilir ancak başlatma makbuzu bildirmeyebilir. Seçili sürüm ve incelenen dosyalar yararlı kanıt olmayı sürdürür, ancak hiçbiri doğrulanmış bir güncel süreç kimliği olarak sunulmaz.

### Yerel bir Docker hizmetinde sürüm yapıtı bağlama {#mount-a-release-artifact-in-a-local-docker-service}

Bir ağ geçidi gibi bir hizmetin bir uygulama yapıtında gönderilen dosyalara ihtiyacı olduğunda `infrastructure.artifactVolumes` kullanın. Örneğin bir ağ geçidi, `web` adlı sabitlenmiş bir uygulamanın `dist/public` dizinini sunabilir:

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

`web` uygulamasını `apps` içinde bildirin. Ağ geçidi bu uygulamanın dosyalarını sunuyor ve yığın hiçbir web süreci başlatmamalıysa `enabled: false` ayarlayın. Sürüm derleyicisi başvurulan yapıtı dahil eder, bağlama bildirimini denetler ve bildirilen tüm geçiş programlarını kaydeder. İlk tüketici sürümünü derlemek için çalışan bir yığın veya mevcut bir tüketici kurulumu gerekmez.

Yığını başlatmadan önce tüketici sürümünü hazırlayın ve seçin. Omnitron kurulu yükü doğrular ve dizinini `target` konumuna salt okunur olarak bağlar. CLI ve Console'daki yığın tanılaması, hâlâ seçim bekleyen uygulamayı, hizmeti ve hedefi adlandırır. Topoloji, yapıtı kurulmadan önce bile bildirilen hizmeti gösterebilir.

### Çalışan uygulamanın kökenini okuma {#read-the-executing-applications-origin}

Paketlenmiş bir uygulama, kalıcı çıktısını başlatılması için kabul edilen baytlarla ilişkilendirmek amacıyla herkese açık `@omnitron-dev/omnitron/runtime` giriş noktasını kullanabilir. Normal Omnitron önyüklemesi, istekli (eager) sağlayıcılar başlatılmadan önce Titan bağımlılık enjeksiyonu aracılığıyla `RUNTIME_CONTEXT` sağlar. Bu, Titan'ın kendisine Omnitron bağımlılığı eklemez.

`InstalledRuntimeContext` iki açık duruma sahiptir:

| Durum | Anlam | Uygulama davranışı |
| --- | --- | --- |
| `verified` | Derlenmiş giriş, kurulu yük, SDK bağlaması, Node çalıştırılabilir dosyası ve izin verilen seçenekler özel kurulum makbuzuyla eşleşir. | Yeni çıktıyla birlikte üretici ve tüketici kimliğini kaydedin. |
| `unavailable` | Geliştirme ortamında veya eski bir kurulumda uyumlu bir köken sözleşmesi yoktur. | Bilinmeyen köken bildirin veya bunu gerektiren bir işlemi reddedin. |

Bozuk üst veri, değiştirilmiş bir yük veya uyumsuz bir çalışma zamanı `RuntimeOriginVerificationError` fırlatır. Bu hatalar hiçbir zaman kullanılamayan (unavailable) bir bağlama dönüşmez. Doğrulanmış önyükleme alt süreçleri, derlenmiş modülleri aynı denetlenmiş kurulumdan yüklemelidir. Çalışma ağacı geliştirmesi olağan yükleme yolunu korur.

Doğrulanmış bağlam `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` ve `observedAt` alanlarını içerir. İçe aktarılan yapıtlar özgün üreticinin sürümünü, bildirimini, arşivini, proje işlemesini ve SDK işlemesini korur. Tüketici, seçili sürümü ve uygulama takma adını ayrı ayrı kaydeder. Yerel hazırlık ve uzak makbuz üretimi aynı köken eşlemesini kullanır. Uyumlu bir sahip bir tüketici bağlamasını doğruladığında, CLI ve Console bu tüketicinin uygulamalarını o seçili sürüm altında gruplar ve genişletilmiş kanıtlarda her özgün üreticiyi korur. Bu nedenle tek bir tüketici sürümü içindeki farklı üreticiler çakışan dağıtımlarla karıştırılmaz. Eksik veya bozuk tüketici kanıtı hiçbir zaman doğrulanmış bir seçime dönüşmez; eski başlatma makbuzları özgün anlamlarını korur. Uzak içe aktarmalar yukarıda açıklanan dağıtım kısıtlamalarına tabi olmayı sürdürür.

`ownerAttestation` açıkça `null` değerindedir: başlatma yükü doğrulaması, süreç sahibine ait bir başlatma makbuzu veya çalışan belleğin sürekli doğrulanması değildir. Daha eski bir sahip, başlatma kimliği bildirilmeden uygulamayı çalıştırabilir. Uygulama SDK'sı desteklenmeyen sahip yetenekleri ekleyemez.

Bağımsız derlenmiş bir betik için işe başlamadan önce `verifyInstalledRuntime(new URL(import.meta.url))` çağrısı yapın. Bu çağrı gerçek betik girişini doğrular; ortam değişkenleri, bir kaynak çalışma kopyasının Git HEAD'i ve bir paket sürümü bunun yerine geçemez. Tarayıcı DTO'ları, dosya sistemi veya süreç API'lerini içe aktarmadan `@omnitron-dev/omnitron/runtime/identity` modülünden `ArtifactIdentity`, `assertArtifactIdentity` ve `parseArtifactIdentity` kullanabilir. Ayrıştırma altı kimlik alanını doğrular; bir yapıtı kabul etmez veya çağırıcının doğru üst veri sağladığını kanıtlamaz.

Bir veri toplayıcı için, harici bir akış açmadan önce bu bağlamla bir veri alma (ingestion) oturumunu kesinleştirin ve bu oturum kimliğini sonraki işleme aşamaları boyunca koruyun. Geçmiş satırları veya başka bir üreticinin iletilerini mevcut toplayıcının çalışma zamanıyla yeniden etiketlemeyin. Eksik geçmiş kanıtlarını açıkça belirtmeye devam edin.

### Projeye özel bir sürüm paketleme {#package-a-project-specific-release}

Bir proje kendi imzalı bildirimini veya yerel (native) yapıtlarını eklediğinde başsız (headless) `@omnitron-dev/omnitron/release-archive` giriş noktasını kullanın. Temiz bir hazırlık dizinini onaylanmış dosyalarla doldurun, ardından bildiriminizi eklemeden önce özetleri oluşturun.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` sembolik bağlantıları reddeder. Arşiv yazıcısı ayrıca bağımlılık grafikleri için dahili göreli bağlantıları destekler, girdileri sıralar, çalıştırılabilir bitleri korur ve dosya sistemi zaman damgalarını kaldırır. İki derleyici aynı anda tamamlandığında münhasır oluşturma mevcut bir sürümü korur.

## Derleme ve inceleme {#build-and-inspect}

Projeyi kaydedin ve `pnpm-lock.yaml` dosyasını commit edin. Seçilen proje commit'i, controller'ın framework'ü nasıl edineceğini belirler.

- **Paket registry'si.** Bir çalışma alanı importer'ında `@omnitron-dev/omnitron` bağımlılığını bildirin. Controller projenin registry yapılandırmasını çözümler, orijinal arşivleri kilit dosyasının SHA-512 özetleriyle karşılaştırır, ortak kaynak commit'lerini doğrular ve kurulu paket dosyalarını denetler. Eş düzeyde ayrı bir Omnitron çalışma kopyası (checkout) gerekmez. Arşivler tam bir `gitHead` içermelidir; bu kanıta sahip olmayan eski paketler framework commit'lerini belirleyemez. Registry kimlik bilgileri sürüm manifestine değil, paket yöneticisi yapılandırmasına aittir.
- **Commit edilmiş framework arşivleri.** Bir çalışma alanı, yerel framework tarball dosyalarını Git'e sabitleyebilir. `--omni-commit <sha>` ile tam kaynak commit'ini belirtin. Sürüm derleyicisi (release builder), seçilen kaynaktan bu commit'i bağımsız olarak derler, paket içeriklerini arşivlerle karşılaştırır, kilit dosyasındaki SHA-512 özetlerini denetler ve kurulu paket dosyalarını doğrular. Hiçbir barındırma sağlayıcısı veya dal (branch) adı zorunlu değildir. Tüketici proje tarafından yazılmış bir manifest tek başına paket kökenini kanıtlayamaz.
- **Bağlı çalışma kopyası (linked checkout).** Framework geliştirme için çalışma alanı bağlantılarını tek bir Omnitron çalışma kopyasına yönlendirin. Controller, bağlı paketleri temiz bir klondan derler. Bağlı paketlerle registry framework paketlerini karıştırmak derlemenin başarısız olmasına yol açar.

### Derleme sonucunu okuma {#read-the-build-result}

Saklanan bir manifest paketlemenin tamamlandığı anlamına gelir; sürümün denetimlerden geçtiği anlamına gelmez. CLI ve Console, kaydedilmiş aynı kapı (gate) ve çıktı (artifact) sonuçlarını yorumlar. `release build`, yalnızca kaydedilen tüm denetimler geçtiğinde ve hiçbir çıktı başarısız olmadığında **0**, başarısız bir denetim veya çıktı durumunda **1**, denetimler eksik veya tamamlanmamış olduğunda ise (`--skip-gates`, zaman aşımları ve sonlandırılan denetimler dahil) **2** çıkış koduyla sonlanır. Başarısız bir durum, tamamlanmamış denetimlere göre önceliklidir. Sinyaller ve daha erken derleme istisnaları kendi olağan sıfır olmayan çıkış kodlarını korur.

Console başarısız bir derlemeyi başarısız olarak işaretler, ilgili kapı veya çıktı nedenini gösterir ve tanılama için sürüm kimliğini, manifesti, günlükleri (logları) ve tekil sonuçları saklar. Başarılı derleme denetimleri dağıtım yetkisi vermez: sürüm seçildiğinde hedef, kaynak, çalışma zamanı, rol ve yaşam döngüsü kabul (admission) denetimleri yine çalıştırılır.

### Bir SDK kaynağı seçme {#choose-an-sdk-source}

Depo konumu ve güven birbirinden ayrı konulardır. Omnitron, kaynak geçmişini incelemek için bir barındırma sağlayıcısının API'si yerine Git'i kullanır. GitHub, GitLab, özel sunucular, yansılar (mirrors) ve yerel depolar aynı sözleşmeyi kullanır. Resmi paketin deposu, platform zorunluluğu değil, paketin üst verileri (metadata) tarafından sağlanan bir varsayılandır.

Proje varsayılanlarını çalışma alanının `package.json` dosyasında mevcut sürüm kapılarının yanında tutun:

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

`repository`, gerçek SDK kaynağını seçer. `ref` isteğe bağlıdır: tam bir `refs/heads/...` değeri, ilgili commit'in mutlaka o dala ait olmasını gerektirir; tam bir `refs/tags/...` değeri ise bu etiketle eşleşmesini gerektirir. Belirtilmemesi `main` anlamına gelmez. Yapılandırma, seçilen proje commit'inden okunur. Seçim tek bir sıra izler: derleme geçersiz kılması (override), commit edilmiş `omnitron.framework` ve ardından kilitlenmiş framework paketinin depo üst verileri. Depo üst verisi olmayan eski paketler, derleyici paketinin bildirdiği depoyu kullanır. Bağlı geliştirme, açıkça başka bir kaynak seçilmediği sürece kendi bağlı çalışma kopyasını kullanır. Geçersiz bir açık yapılandırma, sessizce başka bir kaynak seçmek yerine başarısız olur.

Derleme bazında bilinçli bir geçersiz kılma (override) bu seçimin yerini alır:

Console veya RPC üzerinden başka bir SDK deposu seçmek ya da boş olmayan herhangi bir ortam geçersiz kılması sağlamak, derleme başlamadan önce geçerli bir yönetici (administrator) oturumu ve kalıcı bir denetim amacı (audit intent) gerektirir. Git, paket yöneticileri veya yorumlayıcılar için kaynak betikleri ve ortam ayarları, controller'ın işletim sistemi kullanıcısı olarak kod çalıştırabilir. Denetim kaydı ortam değişkeni adlarını kaydeder, değerlerini asla kaydetmez. Boş bir ortam nesnesi geçersiz kılma sayılmaz. Operatörler, commit edilmiş kaynak ayarlarını ve mevcut controller ortamını kullanarak kayıtlı projeleri yine de derleyebilir. Yerel CLI, komutu çağıran işletim sistemi kullanıcısının mevcut erişimiyle çalışır; ortam doğrulaması yine uygulanır.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Entegrasyonlar ve tarayıcı formları, `@omnitron-dev/omnitron/release-source` içindeki saf `parseFrameworkSource` fonksiyonu ile aynı isteği doğrulayabilir. Bu fonksiyon `FrameworkSource` sözleşmesini döndürür; bilinmeyen alanları, belirsiz referansları (refs) ve kimlik bilgilerini reddeder; kod çekmez veya derleme izni vermez.

Console derleme iletişim kutusu aynı seçenekleri **SDK source** altında sunar. Olağan derlemeler ek alan gerektirmez. CLI ve Console, derleme ilerlemesinde seçilen depoyu, ref'i ve tam commit'i raporlar. Geçersiz kılmalar derleme isteğiyle birlikte kaydedilir ve ortaya çıkan manifest çözümlenen depoyu, tam commit'i ve varsa gerekli ref'i korur. Console, geçerli yönetici erişimi olmadığında veya daha eski bir controller destek bildirmediğinde geçersiz kılmaları devre dışı bırakır; bu controller'lar önceki kaynak seçimi davranışlarını korur.
Kimlik bilgileri Git'in SSH ajanında veya kimlik bilgisi yardımcısında (credential helper) kalmalıdır; parola veya HTTP belirteci (token) içeren URL'ler istek günlüğe kaydedilmeden önce reddedilir.

Registry indirmeleri pnpm'in kendi yapılandırmasını, kimlik doğrulamasını ve HTTP istemcisini kullanır. Temiz seçilmiş çalışma alanı `pnpm-workspace.yaml` ve `.npmrc` dosyalarını sağlar; kullanıcı yapılandırması ise yalnızca kullanıcıya özel `tokenHelper` komutları dahil kimlik bilgilerini sağlar. Kapsam (scope) registry'leri, TLS ve proxy seçenekleri dondurulmuş kurulumla (frozen install) aynı öncelik sırasını izler. İndirme doğrulaması hiçbir zaman paket yaşam döngüsü veya `.pnpmfile` kancalarını çalıştırmaz. İçeriklerin paket kimliğini doğrulayabilmesi için orijinal sıkıştırılmış baytların commit edilmiş SHA-512 özetiyle eşleşmesi gerekir.

Controller'ı `GIT_DIR` veya `GIT_OBJECT_DIRECTORY` gibi Git depo/nesne yönlendirmeleri olmayan olağan bir ortamda çalıştırın. Kaynak doğrulaması, hangi deponun incelendiğini değiştirebilecekleri için bu geçersiz kılmaları reddeder. Sürüm yürütücüsü (release executor) çevresel ortam anahtarlarını devralır. Bir anahtarın kaldırılmasını gerektiren dahili bir registry isteği, bir worker başlatılmadan önce reddedilir; kısmi bir ortam, izole edilmiş bir işlem ortamı olarak ele alınmaz. Git kimlik bilgisi yardımcıları ve SSH yapılandırması kullanılabilir kalır.

### Yerel kaynaklardan derleme {#build-from-local-sources}

Kayıtlı projenin yerel Git çalışma kopyası seçilen commit'ini sağlar; bu yerel girdileri klonlamak için erişilebilir bir proje barındırma hizmeti gerekmez. Commit'i yalnızca derleme makinesinde mevcut olduğunda yerel bir SDK deposunu açıkça kullanın:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Derleyici yine temiz klonlar oluşturur, dondurulmuş kurulumu ve bildirilen kapıları gerçekleştirir ve arşiv içeriklerini doğrular. Hazırlanmış bağımlılıklar veya erişilebilir bir registry gereklidir; yerel Git seçmek eksik paketleri erişilebilir kılmaz. Tamamen çevrimdışı bir derleme için önce bu bağımlılıkları ve tüm kapı fikstürlerini (fixtures) hazırlayın.

Kaynak yayını (publication), derleme zamanında yapılan ayrı bir gözlemdir. Yerel bir depo, uzaktan yayınlanmamış olsa bile geçerli bir derleme girdisi olabilir. Bir ağ arızası veya erişilemeyen soy geçmişi (ancestry), bir commit'in yayınlanmadığının kanıtı değil **doğrulanmamış (unverified)** durumudur. Önbelleğe alınmış uzak izleme dalları (remote-tracking branches) tek başına yayınlandığını kanıtlamaz. Dağıtım için onaylanmış uzak yayının gerekip gerekmediğine yığının (stack) `release.requireOnRemote` politikası karar verir. Belirtilmediğinde veya `false` olduğunda yayınlama bir ön koşul değildir; bir sürümün yine de diğer tüm gereksinimleri karşılaması gerekir. İçe aktarılan üreticiler dahil olmak üzere açık bir `true` değeri uygulanmaya devam eder. Kaynak geçersiz kılmaları kapıları, sağlama toplamı (checksum) denetimlerini veya bu politikayı atlamaz. Bu durumlar hiçbir zaman bir uygulamanın nerede çalıştığını göstermez. Çevrimdışı kullanım ayrıca seçilen kaynakların, bağımlılıkların ve bildirilen kapıların o ortamda mevcut olmasını gerektirir.

Console'da **Releases → Built with** bölümü ve `omnitron release show` CLI komutu, framework kaynağını ve paket sayısını belirtir. Kaydedilen npm sürümlerini ve bütünlük (integrity) özetlerini incelemek için CLI'da `--json` kullanın. Uzak bir yığında, bir registry sürümü doğrulanmış bir yürütme sahibi (execution owner) ve uyumlu bir Node hedefi gerektirir. Uygulama SDK'sı, üretici tarafından tanımlanan tam paketlenmiş grafik (packed graph) olarak kalır; yürütme sahibinin SDK commit'ini paylaşması gerekmez. Tek başına bir arka uç yükseltmesi, eski bir yürütme sahibini uygulamaların başında bırakabilir.

Sürüm kabulü (release admission), kurulumla aynı kayıtlı SSH kimlik bilgileri, ana bilgisayar doğrulaması ve özel Netron uç noktası üzerinden yerel (native) kanıt elde eder. Uyumluluğu genel daemon sürümünden çıkarmaz veya bir uygulamanın controller'ın SDK'sını kullanmasını şart koşmaz. Mevcut uzak yönetilen sahip (managed-owner) yoklaması Linux systemd kurulumlarını destekler; yerel kurulum ise yerel ana bilgisayardaki yerleşik yürütme sahibini ve yerel çalıştırılabilir dosyayı doğrular. Değişmiş bir yürütme sahibi veya controller izni (grant) kanıtı geçersiz kılar. Erişilemeyen bir yürütme sahibi, eksik bir hedef veya bağlı (coupled) bir daemon, herhangi bir geçiş (migration) veya uygulama yeniden başlatması öncesinde reddedilmeye yol açar. Belirtilen koşulu onarın ve sürüm denetimini tekrarlayın; bir derleme damgasını (build stamp) değiştirmek uyumluluğu sağlamaz.

Bir derlemeyi yeniden üretmek için `--project-commit` parametresini sabitleyin. Bağlı kaynaklar için `--omni-commit` bir revizyon seçer. Registry paketleri için ise arşivleri tarafından zaten sabitlenmiş olan tam commit'i denetler.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>`, o yığının ağ geçidi (gateway) ortamı için statik paketi (static bundle) dahil eder. Dağıtım, bir derlemeyi doğrudan bağlayan eski ağ geçitleri de dahil olmak üzere, çalışan ve durdurulmuş ağ geçitleri tarafından bağlanmış derleme dizinlerini korur. Eksik bir `current-<project>-<stack>` bağlantısı başka bir derlemeyi işaret etmez: orijinal bağlama (mount) saklama temizliğinden korunmaya devam eder. Daha yeni bir derleme yayınlandığında mevcut tarayıcı sekmeleri içerik özetli (content-hashed) varlıklarına erişimi sürdürür.

`--keep-source`, başarıdan sonra derleme klonlarını saklar. `--skip-gates` kapıları çalıştırılmadı olarak kaydeder; bu kapıları gerektiren bir yığın için uygun doğrulanmış bir sürüm üretmez.

Çalışma alanının mevcut denetimlerini sürüm kapıları olarak çalıştırmak için betik adlarını çalışma alanının `package.json` dosyasında bildirin. Örneğin, her iki betik de mevcutsa `"omnitron": {"release": {"gates": ["typecheck", "test"]}}` değerini ayarlayın. Her biri sırayla `pnpm run` üzerinden çalışır. Başarısız olan veya kesintiye uğrayan bir betik, sonraki her kapıyı `not-run` olarak işaretli bırakır. Her çalışma alanı için tek bir kapı tanımı kullanın. Hem bu listeyi hem de `scripts/gates.mjs` dosyasını sağlayan bir proje doğrulamada başarısız olur.

Dağıtımdan önce kapı sonuçlarını ve çıktı listesini okuyun. Manifest neyin derlendiğini açıklar; daemon'ın denetim izi (audit trail) ise bir yığının hangi sürümü aldığını açıklar.

## Neyin derlendiğini ve neyin çalıştığını anlama {#understand-what-is-built-and-what-is-running}

Bir projenin birden fazla stack'i olabilir. Sürüm (release), birkaç stack'e dağıtılabilen depolanmış bir derlemedir; derlenmesi veya indirilmesi herhangi bir uygulamayı başlatmaz. Şu gözlemleri birbirinden ayrı tutun:

| Kanıt | Neyi doğrular |
| --- | --- |
| Sürüm manifestosu | Kaynak commit'leri, derleme geçitleri (build gates) ve paketlenmiş artifaktlar |
| Güncel stack envanteri | Gözlemlenen süreç durumu, uygulama sayıları ve node erişilebilirliği |
| Son kaydedilen dağıtım | İlgili stack için en son `stack.start` denetim kaydı |
| Doğrulama beyanı (Attestation) | Probların hangi stack üzerinde, hangi zamanda ne ölçtüğü |
| Git yayınlama anlık görüntüsü | Derleme anında kaydedilen kaynak yayınlama sonucu; yeni derlemeler tanımlı origin'i sorgular |

Console'da projeyi seçin ve **Releases** bölümünü açın. **Deployment state**; projenin stack'lerini, yerleşimini, çalışan/yapılandırılmış uygulama sayılarını ve son kaydedilen dağıtımı listeler. Aynı görünüm sürüm ve stack detaylarında da yer alır. Stack ve sürüm bağlantıları bu görünümleri birbirine bağlar. Artifakt listesi, seçili proje filtresi kapsamında denetleyici üzerindeki depolamayı sayar; aktif dağıtımların sayısını vermez. **High host load**, kontroller tamamlandığında bir derleme ana makinesinin beş dakikalık yük ortalamasının CPU çekirdek sayısının üzerinde olduğunu kaydeder; geçit sonuçları bundan ayrı tutulur.

Örneğin, `dev: stopped, Apps 0/6` ve `test: running, Apps 6/6` yalnızca uzak stack'in çalıştığı iki yapılandırılmış stack'i tanımlar. `test` yanında görünen geçmiş bir sürüm, sonraki güncellemelerin ardından bu süreçlerin hâlâ o derlemeyi kullandığını kanıtlamaz. Güncel süreç sahipleri (owners) doğrulanmış başlatma makbuzları bildirir: sürüm kimliği, orijinal manifesto SHA-256 değeri, artifakt SHA-256 değeri, başlatma kimliği ve doğrulama zamanı her süreç gözlemiyle birlikte iletilir. Console, yalnızca gözlemlenen çalışan her uygulamanın eksiksiz ve tutarlı başlatma kanıtına sahip olduğu durumlarda **Launch release verified** bilgisini gösterir. Eksik eşler, eski sürüm süreç sahipleri, çakışan manifestolar ve karma sürümler açıkça görünür kalır. Bir makbuz, başlatma sırasında kabul edilen artifaktı tanımlar; belleğe halihazırda yüklenmiş kodu sürekli olarak denetlemez. Başlatma kimliğini asla son denetim kaydından, bir dizin adından veya derleme önbelleği işaretçisinden çıkarmaya çalışmayın. Erişilemeyen bir node veya başarısız envanter isteği durdurulmuş ya da boş olarak değil, bilinmeyen olarak kalır. Başlatma makbuzları node'a, süreç sahibine ve yerel dosya sistemine güvenir; ele geçirilmiş bir ana makineye veya aynı işletim sistemi kullanıcısı ayrıcalıklarına sahip başka bir sürece karşı imzalanmış uzak doğrulama beyanları değildir.

Süreç sahibi, makbuzdaki `launchId` değerinden bağımsız olarak uygulamanın güncel `generation` bilgisini de bildirir. Ortak okuyucu, süreç sahibi bir generation sağladığında bunların eşleşmesini gerektirir. Bu durum iş parçacığı worker'larını, süreç havuzlarını ve tek bir ana PID'si olmayan yalnızca-worker uygulamalarını da kapsar; `pid: null` böyle bir uygulamanın durduğu anlamına gelmez. Bir alt sürecin yenilenmesi mevcut makbuzu geçersiz kılar. Kurulu uygulamalar için otomatik yenileme, yeni süreci başlatmadan önce orijinal yürütülebilir dosya ve yükleyici ortamı doğrulamasını yineler. Üyelik kararlı hale geldiğinde süreç sahibi kurulu sürümü yeniden kontrol eder ve yalnızca bu kontrol boyunca gözlemlenen birebir canlı supervisor alt süreçlerini ve havuz worker'larını onaylar. Değişmiş bir dosya, başarısız kabul, eksik worker veya eşzamanlı durdurma durumunda neden açıkça **unreported** olarak kalır. Dolayısıyla normal worker geri dönüşümü, uygulamanın tamamını yeniden başlatmadan yeniden doğrulanmış bir makbuz kazanabilir. Kısmen tamamlanmış bir yeniden boyutlandırma gerçek üyeleri doğrulayabilir; hazırlık durumu ve istenen worker sayısı ayrı gözlemler olarak kalır.

Eski veya hatalı biçimlendirilmiş bir generation, pozitif bir PID ile kurtarılamaz. Generation bilgisi olmayan eski süreç sahipleri PID tabanlı okumalarını korur; ana PID'si olmayan uygulamalar ise güncellenmiş bir süreç sahibi başlatmalarını gözlemleyebilene kadar **unreported** kalır. Tek başına bir arka uç güncellemesi bu eksik kanıtı üretemez. Dağıtık stack'ler için her fiziksel kopya kendi generation ve makbuzunu taşır; toplulaştırılmış bir satır, erişilemeyen bir kopyanın yerine asla geçmez.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Bu salt okunur komut Console ile aynı modeli kullanır. Çıkış kodu `0`, mevcut gözlemlerin raporu çözümlediği anlamına gelir; `2`, bildirilmemiş güncel bir sürüm veya erişilemeyen geçmiş/envanter dahil olmak üzere eksik kanıt anlamına gelir; `1` ise komut hatasıdır. JSON çıktısı `inventory`, `history` ve stack başına `runningRelease` alanlarını ayırır. Daha eski `list` ve `show` JSON çıktıları uyumluluk için `deployedOn` alanını korur ve anlamını `deploymentEvidence: "audit-history"` ile belirtir.

Başlatma kanıtı eksik olduğunda veya bir kurulum değişmiş olabileceğinde, stack'in Deployment state satırındaki **Inspect installed files** seçeneğini ya da CLI'da `--inspect-installed` bayrağını kullanın. Bu, görüntüleyicilerin erişebildiği açık ve salt okunur bir işlemdir; durum yoklaması sırasında asla çalışmaz ve uygulamaları asla yeniden başlatmaz. Node, okumasını süreç, başlangıç zamanı ve giriş noktasına ilişkin güncel süreç sahibi gözlemlerine bağlar; ardından saklanan arşivlerin ve mevcut önyükleyicinin (bootstrap) özetini çıkarır. Denetleyici, arşiv SHA-256 değerini **ve bayt sayısını** eşleşen her proje manifestosu ile karşılaştırır.

Sonuç, saklanan temel bir sürümü kurulu değişikliklerden ayırır. Değişmiş bir önyükleyici veya farklı bildirilen bir framework derlemesi **modified** olarak işaretlenir. Yeniden kullanılan artifaktlar birden fazla sürümle eşleşebilir: tüm adaylar belirsiz olarak görünür kalır. Eşleşen bir önyükleyici yalnızca kısmi bir kurulum kontrolüdür; diğer dosyalar ve belleğe yüklenmiş içerik kanıtlanmış olmaz. Disk gözlemleri asla başlatma makbuzu oluşturmaz. Eksik arşivler, desteklenmeyen node arka uçları, erişilemeyen derleme damgaları, katalog hataları ve inceleme sırasındaki değişiklikler hatalı bir eşleşmeye dönüşmek yerine açıkça raporlanır. JSON çıktısı `runningRelease` alanını değiştirmeden ayrı bir `installed` koleksiyonu ekler; değişiklikler, belirsizlik veya eksik inceleme de `2` çıkış kodunu döndürür.

İnceleme sınırlıdır: node başına bir tarama, en fazla 32 uygulama tanıtıcısı, kurulum başına sekiz arşiv, arşiv başına 512 MiB ve node başına 2 GiB arşiv girdisi. Arşiv alt süreçlerinin on saniyelik zaman sınırı ve sınırlı çıktısı vardır; node'un disk işi 45 saniyelik zaman sınırına tabidir. Bir stack, dört eşzamanlı istekle en fazla 16 node'u inceler ve zaman bütçesi nedeniyle hariç tutulan node'ları bildirir. Daha büyük kurulumlar veya eksik kaynaklar ayrı bir bütünlük incelemesi gerektirir. Görüntüleyiciden hiçbir dosya yolu, ortam değişkeni veya arşiv içeriği kabul edilmez.

Nötr **History: test** etiketi kaydedilmiş bir dağıtımı ifade eder. **Git: publication recorded** etiketi, manifestonun olumlu bir kaynak yayınlama sonucu kaydettiği anlamına gelir. **Git: unpublished source** açıkça yerel bir kaynak dahil olmak üzere olumsuz bir sonuç kaydettiği anlamına gelir. **Git: unverified** ise derleyicinin yayınlama durumunu doğrulayamadığı anlamına gelir. Bu etiketler kaynak kanıtını tanımlar; localhost üzerinde çalışmayı, artifakt deposu yükleme durumunu veya bir Git sunucusunun mevcut erişilebilirliğini ifade etmez.

Yeni derlemeler tanımlı origin'in güncel dallarını ve etiketlerini sorgular. Yalnızca önbelleğe alınmış uzak referanslar yayınlamayı doğrulayamaz. Daha eski manifestolar, derleyicileri tarafından yapılan daha zayıf uzak izleme gözlemini korur; Console'u yükseltmek bu makbuzları güçlendirmez veya yeniden yazmaz. Yeni gözlemi elde etmek için yeniden derleyin. Mevcut `requireOnRemote` stack ilkesi kaydedilen sonucu değerlendirmeye devam eder; böylece bir yükseltme sabitlenmiş sürümleri veya geri almayı sessizce geçersiz kılmaz.

İçe aktarılan yapılandırmalar kendi çalışma zamanı ad alanını korur. Dağıtım durumu bu ad alanını kanonik proje/stack ile birleştirir ve en yeni kaydı seçer. Çakışan kayıtlar veya geçersiz zaman damgaları açık belirsizlik olarak kalır; ek bir proje kaydına gerek yoktur.

Tarayıcı güvenli `@omnitron-dev/omnitron/release-reading` giriş noktası, diğer istemciler için `readReleaseDeploymentState`, `stackDeploymentHistory` ve `readSourcePublication` işlevlerini dışa aktarır. Herhangi bir kaynak sağlama, başlatma, durdurma veya dağıtım işlemi yapmadan mevcut stack ve denetim API'lerini birleştirir.

## Bağımlılık kimliği {#dependency-identity}

Yerel SDK geliştirme için yönetilen pnpm kancasını kurmak veya yükseltmek amacıyla `omnitron sdk init` komutunu çalıştırın. Göreli `file:` ve `link:` geçersiz kılmaları, geliştirme profilinde geçişli bağımlılıklar dahil olmak üzere tüketici çalışma alanından çözümlenir. Yayınlanmış paketler için `omnitron sdk registry` veya depoya işlenmiş arşivler için `omnitron sdk vendored` komutunu kullanın.

Yerel paket (bundle), çalışma alanı paketlerini ve yerel `file:` arşiv geçersiz kılmalarını taşır. Geçerli geçersiz kılmaları pnpm'den alır, her arşivin paket adını doğrular ve sürümü ile SHA-256 değerini `BUNDLE.json` dosyasına kaydeder. Hedef ortam bu aynı baytları kurar. Eksik bir arşiv veya kaynak çalışma alanının dışındaki bir arşiv, yayınlanmış paketi sessizce seçmek yerine derlemeyi başarısız kılar. Paket tamamlanmadan önce kopya tekrar doğrulanır; paketleme sırasında bir arşivin değiştirilmesi derlemeyi başarısız kılar. Arşiv içerikleri, çözümleme yapılandırması ve kilit dosyaları, aynı sürüm değişiklikleri de dahil olmak üzere uygulama derleme önbelleğine katılır.

Doğrudan bağımlılıklar ve isteğe bağlı bağımlılıklar, geçişli tüketicilerle aynı geçersiz kılmayı kullanır. Kayıt defteri sürüm geçersiz kılmaları da korunur. Platforma özgü ikili dosyalar hedef ortamda kurulur; bir macOS `node_modules` ağacı asla Linux'a kopyalanmaz. Bir bağımlılığı npm'e yayınladıktan sonra sürümünü ve kilit dosyasını güncelleyin, yerel arşiv geçersiz kılmasını kaldırın ve dağıtımdan önce temiz bir kurulumu doğrulayın.

### Bir bağımlılığı kayıt defterinden doğrulama {#promoting-a-dependency-from-npm}

Koordineli bir Xec veya Kysera sürümü için her bir tam sürümü yayıncının kaydettiği SHA-512 değeriyle karşılaştırın. Kabul edilen bir yükleme, bir dağıtım etiketi ve indirilebilir bir tarball farklı zamanlarda görünür hale gelebilir. Kurulumla aynı indeksi test etmek için temiz bir önbellekten paket adı ve tam sürüm ile indirme yapın. npm yüklemeyi kabul ettikten sonra bu okuma `ETARGET` döndürürse orijinal makbuzu saklayın ve kayıt defteri indeksi güncellendikçe okumayı yeniden deneyin.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

İndirilen baytların SHA-512 değerini hem kayıt defteri bütünlüğüyle hem de hazırlık makbuzuyla karşılaştırın. Tüm parti eşleştiğinde manifestoları ve kilit dosyasını birlikte güncelleyin. Herhangi bir minimum sürüm yaşı istisnasını yalnızca tam ve doğrulanmış bir paket sürümüyle sınırlı tutun. Aynı Node yürütülebilir dosyası, pnpm sürümü ve hedef ile ayrı temiz kopyalardan iki derleme çalıştırın. Çalışma zamanını, uygulama arşivlerini ve statik varlıkları karşılaştırın; ardından ortaya çıkan arşivlerin hedef çalışma zamanına kabulünü test edin. Canlı sürüm kayıtları kendi orijinal özet değerlerine atıfta bulunmaya devam eder.

### Uzak aktarımı takip etme {#following-a-remote-transfer}

Proje çalışma alanında **Deployments** bölümünü açın veya `omnitron --json stack progress <project> [stack]` komutunu çalıştırın. Her uzak stack başlatma işlemi, kendi node'ları genelindeki kaynak sağlama ve teslimat için tek bir işlem kimliği atar. Bu kimliği, zaman damgasını veya seçilen sürümü kopyalamak için **Transfer details** bölümünü genişletin. Aynı ana makineyi ve uygulama adını paylaşan iki stack ayrı gözlemlere sahiptir. Her stack, node ve uygulama için en son rapor denetleyici belleğinde tutulur. Daha eski bir denetleyici çalışma alanı kimliği olmadan raporlar sağlayabilir; Console bunları açık bir denetimin arkasında tutar. Kaydedilmiş başlatmalar için **Audit** bölümünü, bir sürecin hangi artifaktı yüklediğine dair kanıtlar için **Releases** bölümünü kullanın.

## Bağlı kaynak kopyalarını doğrulama {#validate-linked-source-checkouts}

Geliştirme uygulamaları kardeş bir Omnitron kopyasını paylaşabilir. Sürüm derleyicisi, sabitlenmiş commit'lerin temiz klonlarıyla bu göreli yerleşimi yeniden üretir. Uygulama araçları da yalnızca Node'a özgü `@omnitron-dev/omnitron/source-layout` giriş noktası aracılığıyla aynı doğrulamayı kullanabilir:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planlayıcı; birden fazla harici kaynak kökünü, çalışma alanı dışı hedefleri ve yalıtılmış derleme dizininin dışına taşan yerleşimleri reddeder. Araçlar ayrıca kurulu bağlantıların ve paket manifestolarının var olduğunu da kontrol etmelidir. Yayınlanmış bağımlılıklar kardeş kopya yerleşimi gerektirmez. Bu doğrulamayı izin verilen bir bağlantı sayısıyla değiştirmeyin: yeni bir framework modülü eklemek, bir yerleşimin yeniden üretilebilir olup olmadığını değiştirmez.

## Dağıtılan sistemi doğrulama {#verify-the-deployed-system}

Bir doğrulama kaydı (attestation), probların adlandırılmış bir yığın üzerinde bir sürüm hakkında ölçtüklerini kaydeder.
Tek başına derlemenin başarılı olması, dağıtılan uygulamanın çalıştığını kanıtlamaz.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node`, sürümün kendi problarını yığının düğümüne hazırlar ve bunları dağıtım
kiralaması (deployment lease) altında çalıştırır. Prob implementasyonunu proje sağlar.
Arka plan servisi (daemon), sonuçları ve prob kaynaklarının kökenini (provenance) kaydeder.

Bunun yerine önceden toplanmış bir sonucu göndermek için:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Tek bir giriş modu kullanın: `--on-node` veya `--from`. Arka plan servisi, doğrulama
güncelliğini dağıtım geçmişine göre kontrol eder. Kaydedilen bir prob başarısızlığı
başarısızlık olarak kalır; sonucu saklamak onu geçerli bir kapıya (passing gate) dönüştürmez.

## Bir sürümü makineler arasında taşıma {#move-a-release-between-machines}

Arka plan servisi yapılandırmasında `releaseStore` ayarını yapılandırın ve kimlik
bilgisini kasada (vault) saklayın. Aktarım komutları yapıt deposunu (artifact store) kullanır:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Bir pull işlemi, alınan sürümü yerel olarak kullanılabilir hale getirmeden önce kontrol eder.
`--root <dir>` yerel sürüm kök dizinini değiştirir. `push --repair`, bir deponun hasarlı
olduğu tespit edildiğinde nesneleri yeniden yazar; bu, açıkça başlatılan bir onarım işlemidir.

### Derleme düğümünde özel S3 {#private-s3-on-a-build-node}

Tek bir S3 paketi (bucket), farklı makinelerdeki derleyicilere (builder) hizmet verebilir. Derleyiciler doğrudan ulaşabiliyorsa HTTPS uç noktasını kullanın. Loopback arayüzüne bağlanmış bir MinIO servisi için depolama ana makinesindeki derleyiciyi yerel uç noktasıyla yapılandırın. Diğer derleyicilerde, arka plan servisi yapılandırmasına aynı paket için bir SSH rotası ekleyin. Omnitron, her aktarım için özel bir yönlendirme soketi açmak üzere Xec kullanır. CLI, derleme işleri ve Console aynı yapılandırmayı kullanır.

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

SSH servis hesabı yalnızca bildirilen sayısal loopback adresine ve bağlantı noktasına yerel yönlendirmeye ihtiyaç duyar. Anahtarını bu hedefle sınırlandırın. Kabuk oturumlarını, ajan yönlendirmeyi (agent forwarding), PTY'leri ve uzak yönlendirmeyi devre dışı bırakın. Şifrelenmiş bir özel anahtar, `ssh.passphrase` içinde bir kasa (vault) kaydı belirtebilir. Rotayı etkinleştirmeden önce SSH sunucusunun parmak izini düğüm kaydı veya başka bir güvenilir kanal üzerinden doğrulayın. S3 anahtarı erişimi bağımsız olarak kontrol eder. Bir yazıcıyı (writer) kendi projesinin nesneleriyle sınırlandırın ve okuyuculara yalnızca doğrulanmış sürümleri çekmek için gereken erişimi verin.

Yapılandırılan hedefi görmek için `omnitron release preflight` komutunu çalıştırın veya **Releases → Build a release** bölümünü açın. Bu inceleme yapılandırmayı okur. Kontrol edilmiş bir sürümü yayımlayarak, başka bir ana makinede çekerek ve dizin SHA-256 özetini karşılaştırarak gerçek teslimatı doğrulayın. Kapalı bir SSH rotası aktarımı iptal eder. İşlemi tekrarlamak S3 dizinini kontrol eder. Rota yapılandırılmadığı sürece farklı makinelerdeki loopback uç noktaları ayrı servislere işaret eder. İsteğe bağlı SSH yapılandırmasını devreye almadan veya paylaşılan bir pakete biçim 2 (format 2) dizinleri yazmadan önce katılımcı tüm istemcileri yükseltin.

Paylaşılan bir depo için her projenin ön eki için bağımsız yazıcı kimlik bilgileri, tüketicilerine ise salt okunur kimlik bilgileri verin. Yazıcılara kendi proje nesneleri üzerinde koşullu PUT ve GET yetkisi tanımlayın. Yönetici kimliğini depolama ana makinesinde tutun. Çalışan bir profil atamadan önce erişimi sentetik bir sürümle doğrulayın. Bir okuyucu yazma işleminde başarısız olmalı, bir derleyici başka bir projenin ön ekine yazamamalı ve bilinen bir dizine yapılan anonim GET isteği başarısız olmalıdır. Katılımcı her ana makinedeki bir pull işleminden sonra ve kesintiye uğramış bir aktarımdan sonra gerçek dizin özetini ve arşiv baytlarını karşılaştırın.

Yalnızca yönlendirme amaçlı bir OpenSSH hesabı `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` ve `MaxSessions 0` ayarlarını kullanabilir. Bu hesap için Unix soketi ve ters yönlendirmeyi, ajan yönlendirmeyi, X11'i ve PTY tahsisini devre dışı bırakın. Düğüm başına ayrı bir anahtar düzenleyin ve yetkilendirilmiş açık anahtarları hesap tarafından okunabilir hale getirin. Geçerli `sshd -T -C` ilkesini doğrulayın ve hem izin verilen hem de reddedilen bir hedefi test edin. SSH kimlik bilgilerini ve S3 kimlik bilgilerini ilgili düğüm kasalarında (vault) saklayın.

S3 sunucusunun koşullu yazmalarla uyumluluğunun yanı sıra güvenlik desteğini de kontrol edin. Eylül 2025 tarihli arşivlenmiş MinIO Community imajı, üretici güvenlik bildiriminde belgelenen koşullar altında sahte imzasız son ek (unsigned-trailer) yazmalarını kabul etmektedir. İzole bir paket ve özel ağ, istek imzasını doğrulamaz. [MinIO güvenlik bildirimi](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Kurtarılabilir yapıtları saklama {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

`--yes` olmadan prune, neleri kaldıracağını raporlar. Uygulanan budama (pruning), en son
dağıtım kayıtlarında adı geçen sürümleri korur. Bu geçmiş kullanılamıyorsa veya kaydedilen
bir sürümün kimliği yoksa, normal uygulanan budama işlemi reddeder. Bu koruma mevcut
süreç kimliğini doğrulamaz; kurtarma yapıtlarını açıkça saklayın ve silme işleminden önce
bant dışı (out-of-band) dağıtımları inceleyin.

Bir yapıtı saklamak kurtarmanın yalnızca bir parçasıdır. Önceki bir uygulamanın
mevcut şemayla hâlâ uyumlu olması gerekir. Bkz.
[Üretime hazırlık](../deployment/production-readiness.md).

## Proje aracı entegrasyonu {#project-tool-integration}

Uygulamaya özgü problar ve hesap araçları uygulama deposuna aittir.
Omnitron düğüm aktarımını, dağıtım koordinasyonunu ve konteyner
adreslerini sağlar.

Konteyner ortamı `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` ve
`<PROJECT>_GATEWAY_CONTAINER` değişkenlerini kullanır. Ad alanı, kayıtlı proje
adından büyük harfe çevrilerek ve noktalama işaretleri alt çizgiyle değiştirilerek
türetilir. Değerler, yığının gerçek konteyner ön ekini kullanır. Bu nedenle `sample`
adlı bir proje, konteynerleri özel bir ön ek kullansa bile `SAMPLE_PG_CONTAINER`
değişkenini alır.

Bu sözleşme, özel bir uygulamanın kimliğini çatının (framework) bir parçası
haline getirmeden bir entegrasyon test ortamı olarak kalmasını sağlar.

Operatör tarafındaki TypeScript araçları `@omnitron-dev/omnitron/operations`
üzerinden `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`,
`archiveBundle` ve `StackInfrastructureManager` bileşenlerini içe aktarabilir.
Bu bir sunucu/CLI giriş noktasıdır: tarayıcı paketlerinin dışında tutun ve
aktarım kimlik bilgilerinin arka plan servisinin kasasında saklanmasına izin verin.
Dağıtımları çalıştırmak ve takip etmek için olağan arayüz olarak standart CLI ve
Console Pipeline'ları kullanılmaya devam eder.

### Dağıtım makbuzunu doğrulama {#deployment-target}

Bir Pipeline, derlemeyi hazırladıktan sonra başarıyla tamamlanabilir. Amaçlanan
uygulamayı da etkinleştirip etkinleştirmediğini anlamak için kaydedilen hedefi ve
yürütme makbuzunu ayrı ayrı kontrol edin. `@omnitron-dev/omnitron/deployment-target`
içindeki yardımcılar üç soruyu yanıtlar.

| Soru | Kontrol |
| --- | --- |
| Bu amaçlanan rota mı? | `registeredDeploymentTarget`, yeniden deneme veya bağımlılık içermeyen tek bir koşulsuz Xec adımından `OMNITRON_DEPLOYMENT_TARGET` değerini okur. Hedef; projeyi, yığını, düğüm kimliğini (node ID), operatör commit'ini, revizyonu ve yapıt özetini (digest) bağlar. Düğüm, adımla eşleşmelidir. |
| Bu incelenen istek miydi? | `matchesDeploymentRequest`, çalıştırma ve Pipeline kimliklerini, beklenen tanım revizyonunu, hedefi ve isteğe bağlı inceleme özetini karşılaştırır. Parametreli bir çalıştırma geçerli sayılmaz. |
| Etkinleştirme bildirdi mi? | `deploymentConfirmed`, çalıştırmanın ve tek Xec adımının başarılı olmasını, sıfır çıkış kodunu ve yalnızca `status: "confirmed"` ile eşleşen `deployment` alanını içeren son bir JSON satırını gerektirir. |

Kapsamlı keşfin (scoped discovery) ilk iki sonucunda `checkedDeploymentCatalog` kullanın.
Bu, kapsamı yok sayan eski denetleyicilerden gelen ilgisiz satırları reddeder.
Kaydedilmiş bir rota hiçbir yetki vermez. Mevcut süreç durumu için
[çalışan sürüm](#understand-what-is-built-and-what-is-running) bölümünü izleyin.

## Komut referansı {#command-reference}

| Komut | Amaç |
| --- | --- |
| `omnitron release build <project>` | Sabitlenmiş proje ve çalışma zamanı commit'lerini derler |
| `omnitron release list` | Denetleyici yapıtlarını ve kaydedilen dağıtım geçmişini listeler |
| `omnitron release status <project>` | Yığın yerleşimini, süreç durumunu ve ayrı dağıtım geçmişini gözlemler |
| `omnitron release show <id>` | Commit'leri, kapıları (gates) ve yapıtları inceler |
| `omnitron release attest <id>` | Bir yığın için prob sonuçlarını kaydeder |
| `omnitron release push <id>` | Yapılandırılan yapıt deposuna yükler |
| `omnitron release pull <id>` | Depolanan bir sürümü çeker ve doğrular |
| `omnitron release prune` | Saklama politikasını önizler veya uygular |

Tam seçenek kümesini görmek için bir komutta `--help` parametresini kullanın.

## Çalışan sürümü bozmadan hazırlık yapın {#prepare-without-damaging-the-running-release}

Uzak uygulama kurulumu, paket sürümü ve yapaylık özetiyle (digest) tanımlanan ayrı bir dizin kullanır. Bir paket sürümünü yeniden kurmak, o anda çalışan dizini temizlemez. Başarısız bir aktarım, arşiv doğrulaması veya hedef denetimi, mevcut uygulama dosyalarını olduğu gibi bırakır. Denetlenmiş sürümler (checked releases) varışta asla paket kurmaz. Açıkça belirtilen eski geliştirme paketi yolunun ayrı kurulum ve motor denetimleri vardır; reddedilen bir denetlenmiş sürüm için yedek (fallback) değildir.

Kurulum makbuzu, değiştirilmemiş uygulama SDK'sını ve yükünü, üretici ve tüketici kimliklerini, tam yürütme hedefini ve fiziksel sahip bağlamasını kaydeder. SDK baytları eşleşse bile başka bir sahibin makbuzunun yeniden kullanılması reddedilir. Hazırlık aşaması bir uygulama modülünü değerlendirmez. Kurulu bir girdi, önyükleme içebakışı (bootstrap introspection) veya betik yürütme öncesinde makbuz denetiminden geçmelidir; eksik veya değiştirilmiş bir makbuz, onu sessizce bir geliştirme uygulamasına dönüştüremez.

Her düğüm için, yeni önyükleme tanımları yayımlanmadan önce seçilen tüm yapaylıkların başarıyla kurulması ve geçişlerinin (migration) tamamlanması gerekir. Bir hazırlık başarısız olursa, o düğümdeki hiçbir aday etkinleştirilmez. Daha önce başarılı olan geçişler halihazırda işlenmiş (committed) olabilir: bu, uygulama veritabanları arasında kapsayıcı bir işlem (transaction) değildir. Geriye dönük uyumlu şema değişiklikleri ve doğrulanmış veritabanı yedekleri kullanın.

Yayımlama, seçilen dağıtımın dışındaki uygulamaların tanımlarını korur; kancalarını (hooks) muhafaza ederek açık ana bilgisayar yükseltme sözleşmesinin sürüm yollarını günceller ve özel önyükleme dosyalarını atomik dosya değişimiyle yazar. Düğüm üzerindeki özel bir kayıt anlık görüntüsü, bir yayımlama/kayıt hatasının ardından önceki yapılandırmanın geri yüklenmesini destekler. Çok dosyalı bir yayımlama yarıda kesilebilir; ana bilgisayar yükseltme ön denetimi (preflight) tutarsız yapılandırmayı reddeder. Yapılandırmanın geri yüklenmesi, çalışan süreçlerin geri alındığını tek başına kanıtlamaz; uygulama sağlığını ve dağıtım sonucunu inceleyin.

### Çalışan çalışma kopyasının ilerisinde derleyin {#published-source}

Temiz ve kayıtlı bir çalışma kopyasının A revizyonunda kalması gerekirken yayımlanan dalının B revizyonuna hazır olduğunu varsayalım. Tek bir `xec update stack-auto` işlemi için, ayrı bir özel ilkede `builder` altına bir `publishedSource` nesnesi ekleyin. Bu nesne tam olarak üç alan alır.

| Alan | Gerekli kanıt |
| --- | --- |
| `localCommit` | A'nın tam SHA değeri. Alınmış (checked-out) dal, yerel dal referansı ve HEAD birbiriyle uyuşmalıdır. |
| `commit` | A'dan türeyen farklı bir commit olan B'nin tam SHA değeri. Hem yerel uzak izleme referansı (remote-tracking ref) hem de uzak depo tarafından duyurulan dal B'yi işaret etmelidir. |
| `remoteSha256` | Onaylanmış getirme (fetch) URL'sinin sonda yeni satır olmadan küçük harfli SHA-256 değeri. Uzak deponun tek bir getirme URL'si ve onunla birebir aynı tek bir gönderme (push) URL'si olmalıdır. |

Yayımlayıcı, doğrulanmış izleme referansından temiz bir anlık görüntü derleyerek kayıtlı çalışma kopyasını ve bağımlılıklarını olduğu gibi bırakır. Gönderimden önce her iki revizyondan birinde veya uzak depoda yapılan bir değişiklik güncellemeyi engeller. İnceleme, hazırlık, etkinleştirme ve kaybolan bir yanıt sonrası mutabakat (reconciliation) işlemleri için aynı ilkeyi koruyun. Sonraki bir dal değişikliği, gönderilmiş bir işlemin çalışıp çalışmadığını size söyleyemez. Başka bir karar vermeden önce makbuzunu inceleyin.

Bu mod `--watch` seçeneğini dışlar. Yerel dalı takip etmek için `publishedSource` alanını çıkarın. Bir arka uç devri (backend handoff) için, varsa [geçmiş bağlama makbuzlarını](./backend-handoff.md#historical-mounts) ayrıca doğrulayın.

### Eski site trafiğe hizmet verirken bir ağ geçidini aşamalandırın {#prepare-gateway}

Doğrudan bir ağ geçidi için, **ilk** Files teslimatı sırasında aşamalandırma isteyin. Gözden geçirilmiş bir uygulama ilkesine sahip derlenmiş bir denetleyici çalışma kopyasından başlayarak, geçiş yapmadan önce sonucu incelemek üzere hazırlık aşamasında durun.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Hazırlık aşaması, özgün site yayında kalırken aday ağacı doğrular. Mevcut bir hazırlık, özgün girdilerini korur. Etkinleştirme sırasında `preserve` geçişi, çalışan altyapıyı ve gözden geçirilmiş kaynak ve hedef ağaçlarını denetler. Bir geri dönüş de seçilen nesli (generation) denetler.

Sürüm mevcut tek bir OpenResty modülünü değiştiriyorsa, her iki eşin de `--stage-gateway-lua` seçeneğini desteklemesi gerekir. İlk hazırlıkta bunu `--stage-direct-gateway` ile birlikte ekleyin. Bağlanmış ağaçta yalnızca `0644` kipine sahip tek bir normal `lua/<name>.lua` dosyası değişebilir. Dizin, aynı ağ geçidi kapsayıcısında (container) salt okunur olarak bağlı kalmalıdır.

Korunan durdurma sırasında alıcı, bağlı baytları doğrular, yapılandırmayı test eder ve doğrulamadan sonra tek bir yeniden yüklemeye (reload) izin verir. Aynı ana süreç (master) altında kararlı yedek çalışan süreçler (workers) gözlemlemelidir. Bir yanıt eksikse veya çalışan süreçler saparsa, her iki derlemeyi, durdurma kaydını ve alıcı günlüğünü (journal) saklayın. Başka bir işlem yapmadan önce işlemi mutabakata bağlayın. Yeniden yüklemeyi tekrarlamayın.

Doğrudan bir ağ geçidi yüklemesi yayımlamadan önce reddedilirse, alıcı CLI `GATEWAY_UPLOAD_REFUSED` ile çıkar ve canlı seçiciyi veya çalışan uygulamaları değiştirmeden alıcı günlüğünü korur. Hem denetleyici hem de alıcı CLI, yalnızca statik dosyalara yönelik tek bir yeniden denemeyi gözden geçirebilir:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Gözden geçirme ve yeniden deneme sırasında `--stage-direct-gateway` ve `--stage-gateway-lua` seçeneklerini hariç tutun; Xec, özgün aşamalandırma girdilerini hazırlık günlüğünden kurtarır. Gözden geçirme; özgün isteği, alıcıdaki her iki kurulu uygulama ağacını, canlı seçiciyi ve ret kanıtını doğrular (protokol 1, arşiv boyutu ve SHA-256 ile eşleşen dokunulmamış tek reddedilen yüklemeyi denetler; protokol 2, tipli ret mührünü doğrular). Yeniden deneme; uygulamaları yeniden kurmadan, seçiciyi değiştirmeden veya ağ geçidini yeniden yüklemeden yalnızca statik ağacı aşamalandırır.

Kapsayıcıları korunan bir yerel çalışma ağacı yığını için, tek bir yerel `lua/*.lua` değişikliğini Git commit'lerine ve canlı bağlı dosyalara karşı gözden geçirmek ve onaylamak üzere [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) komutuna bakın.

`omnitron fleet publish-assets`, değişmez genel varlıkları (immutable public assets) ayrı olarak muhafaza eder. Bir düğüm kimliği veya `--local` seçin ve sahip ile sabitlenmiş kaynak envanterlerini içeren `--request` parametresini sağlayın. Makbuz, eklenen ve yeniden kullanılan dosyaları bildirir. Bu, bir geçiş boyunca eski karmalı (hashed) parçaların tarayıcılar için erişilebilir kalmasını sağlayabilir.

Dağıtım protokolü, yayımlama öncesinde özel `0600` arşiv tanımlayıcıları (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB sınırı) ve tanımlayıcı kimlik denetimleriyle kayıtlı hizmet hesabı olarak çalıştırılan gizli alıcı komutlarını kullanır:
`omnitron fleet verify-published` her iki kurulu uygulama ağacını ve sahip kanıtını doğrular, `omnitron fleet probe-static` hizmet hesabını ve özel kilit dizinini denetler, `omnitron fleet receive-static` arşivi stdin üzerinden akıtır ve doğrular, `omnitron fleet review-static` ret kanıtını salt okunur olarak inceler, `omnitron fleet select-static` doğrudan seçiciyi denetler veya değiştirir ve `omnitron fleet gateway-operation` onaylanmış bir yayımlamayı işler. Bu çalışanları elle çağırmak yerine gözden geçirilmiş dağıtım iş akışını çalıştırın. [Ana bilgisayar yükseltme kılavuzuna](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-UPGRADES.md) bakın.

Uyumlu aynı SDK'lı bir geri dönüş sürümünü aşamalandırmayı (`xec recovery-handlers`), geçmiş kayıt defteri geçiş programlarını doğrulamayı (`reviewRegistryCliRelease`) ve kayıtlı bir PostgreSQL veri sahibini koordine etmeyi (`xec migrate-release`) gerektiren eklemeli PostgreSQL geçişleri için [Gözden geçirilmiş eklemeli PostgreSQL geçişleri](./migrations.md#reviewed-additive-postgres-migrations) bölümüne bakın.

### Sonraki daemon başlatmasını doğrulayın {#verify-daemon-startup}

Kontrollü bir daemon yükseltmesinden önce Omnitron, hizmet veren envanteri yeni bir daemon'ın diskten yükleyeceği yapılandırmayla karşılaştırır. Eksik uygulamalar veya güncel olmayan sürüm yolları, daemon durdurulmadan önce ön denetimde (preflight) başarısız olur. Çatallanmış (forked) bir daemon'ın gerçek Node çalıştırılabilir dosyası yakalanır ve ana bilgisayarın genel Node bağlantısı değiştirilmeden kontrollü yeniden başlatma için yeniden kullanılır. Systemd yükseltmeleri, yakalanan birimin (unit) çalışma zamanı bağlamasını korur. Geri yüklemenin ardından uygulamaya özgü sağlık denetimleri geçmelidir.

Çalışma zamanı bulunmayan yeni düğümler varsayılan olarak Node 22.23.4 kullanır. Mevcut çalışma zamanları bir dağıtım tarafından genel olarak değiştirilmez. Başka yazılımlar çalıştıran bir ana bilgisayarı yükseltirken uygulama motoru uyumluluğunu denetleyin ve açıkça kapsamı belirlenmiş bir çalışma zamanı veya gözetmen (supervisor) yapılandırması kullanın.
