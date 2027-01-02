---
sidebar_position: 1
id: "tr/community/contributing"
slug: "/tr/docs/community/contributing"
title: "Katkıda Bulunma"
description: "Kaynak veya dokümantasyon deposunu kurun ve odaklı bir değişikliği doğrulayın."
locale: "tr"
canonicalId: "community/contributing"
canonicalSha256: "382c21a6b36fbe49"
---

# Katkıda Bulunma {#contributing}

Omnitron herkese açık iki depo sürdürür:

| Depo | İçerik |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Çalışma zamanı, paketler, supervisor, CLI ve web konsolu |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Bu dokümantasyon sitesi |

Her deponun kendi paket manifesti ve kilit dosyası (lockfile) vardır. Konumlarını birbirinden bağımsız olarak seçin. Dokümantasyon kaynak kontrolleri, ayrı olarak edinilmiş bir Omni kopyasının (checkout) yolunu açık bir argüman olarak alır; web sitesi bunu üst dizinden otomatik olarak keşfetmez. Aşağıdaki örnek mutlak yolları kendi yollarınızla değiştirin.

## Çalışma zamanı üzerinde çalışma {#work-on-the-runtime}

Derlediğiniz paketler için [çalışma zamanı gereksinimlerini](../getting-started/installation.md#prerequisites) ve çalışma alanı `package.json` dosyasında bildirilen pnpm sürümünü kullanın. Harici servisleri kullanan testler için Docker gereklidir. Kurulumdan önce [paket erişimini kontrol edin](../getting-started/package-registry.md#access). Proje, platform paketlerini ve üçüncü taraf bağımlılıkları Omnitron kayıt defteri (registry) üzerinden yönlendirir. Olağan kurulumlar için hesap gerekmez.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Geniş kapsamlı çalışma alanı kontrollerinden önce ilgili paket kontrollerini çalıştırın:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron'daki `pnpm -F @omnitron-dev/omnitron typecheck` komutu Node.js uygulamasını ve tüm sunucu testlerini kontrol eder. `typecheck:tests` yalnızca ikinci kontrolü tek başına çalıştırır. Sunucu fikstürleri, Vitest tarafından kullanılan modül çözümlemesiyle birlikte arka ucun katı ayarlarını korur. `pnpm -F @omnitron/console typecheck` komutu tarayıcı uygulamasını ve tüm Console testlerini aynı Prism ve tarayıcı sözleşmelerine karşı kontrol eder. Bu komutlar çalışma alanı CI typecheck işinde çalıştırılır. Başarıyla yürütülen bir test, mevcut genel (public) tiplerini de sağlamalıdır; geçerliliğini yitirmiş fikstür alanlarını veya eksik kanıtları tür dönüşümleri (cast) arkasına gizlemeyin.

Test yollarını doğrudan pnpm betiklerine geçirin, örneğin:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Kök dizindeki `pnpm test` komutu çalışma alanı test paketini çalıştırır. `pnpm test:ci` özel bir Compose projesi başlatır, bu test paketini çalıştırır ve başarı ya da başarısızlık durumunda test kaynaklarını temizler. CI, odaklı sürüm ve güvenlik kapılarına ek olarak tüm test paketini çalıştırır; odaklı bir kapıdan geçmek tam çalıştırmanın yerini tutmaz. Tekrarlanan yerel testler için bunun yerine `pnpm test:up` ve `pnpm test:down` komutlarını kullanın. Redis destekli test paketleri CI'da da gerçek test altyapısını kullanır. `USE_MOCK_REDIS=true` yalnızca birim testlerine yönelik açık bir moddur; erişilemeyen bir Redis bunu sessizce seçmez. Birim, entegrasyon ve çalışma zamanları arası testler arasındaki farklar için [Test Etme](../testing/index.md) sayfasını okuyun.

## Bağımlılıkları birlikte güncelleme {#update-dependencies-together}

Çalışan bir dağıtımı değiştirmeden önce yalıtılmış bir kopyada manifestleri ve kilit dosyasını güncelleyin, ardından derleyip test edin. `package.json` dosyasında sabitlenen paket yöneticisi sürümünü kullanın; daha eski bir pnpm sürümü, pnpm 12 tarafından üretilen her kilit dosyasını okuyamaz. Çalışma alanı; çözümleme kurallarını, yamaları ve açık yaşam döngüsü betiği izinlerini `pnpm-workspace.yaml` dosyasında tutar.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Ana sürüm (major-version) geçişlerini ve eş bağımlılık (peer) aralıklarını gözden geçirin. Ana sürüm sınırını aşan bir geçişli (transitive) güvenlik geçersiz kılma (override) işlemi, bunu gerçekten tüketen API için uyumluluk kontrolleri gerektirir; yalnızca çözümlemesini değiştirmek uyumluluk sağlamaz. Paket yöneticisinin tedarik zinciri kontrollerini koruyun ve sürüme özgü istisnaları gözden geçirin. Etkilenen çalışma zamanı, tarayıcı ve CLI yolları için kontrolleri çalıştırın.

Çalışma alanı, `pnpm-workspace.yaml` dosyasında bildirilen hoisted pnpm düzenini kullanır (`package.json` içinde pnpm `12.31.0` sabitlenmiştir; isteğe bağlı Bun uyumluluğu için kök `workspaces` ve `overrides` tanımlıdır). KB çıkarım araç zinciri için standart `bundledDependencies` arşivlerini etkinleştirir: `ts-morph` ve bağımlılık ağacı test edilmiş kilit dosyasından paketlenir. Bu, düzeltilmiş glob uygulamasını yayımlanan pakette korur. Tüketiciler kendi kurulum düzenlerini seçer ve Omnitron'un çalışma alanı geçersiz kılmalarına ihtiyaç duymaz. Çalışma alanı düzenini değiştirirken `pnpm install --frozen-lockfile` ile yeniden kurulum yapın; yerel bir paket yöneticisi yapılandırması izlenen düzeni geçersiz kılmamalıdır.

Çalışma alanı, yerel TypeScript 7 derleyicisini `@typescript/native` olarak ve güncel uyumlu Compiler API'yi `@typescript/typescript6` npm takma adı üzerinden `typescript` olarak kurar. `tsc` yerel derleyiciyi; ESLint ve API tabanlı araçlar ise uyumluluk paketini kullanır. Her ikisi de geliştirme aracıdır, uygulamalar için çalışma zamanı gereksinimi değildir.

`pnpm check:packages` komutu her herkese açık çalışma alanını paketler ve bildirilen tüm dışa aktarmaların (export), tiplerin, bağımsız kaynak haritalarının (source map) ve komut giriş noktalarının arşivde mevcut olduğunu doğrular (`pnpm exec xec check-packages --archives <inventory.json>` ise önceden paketlenmiş bir sürüm envanterini yeniden paketlemeden doğrular). CI bunu derlemeden sonra çalıştırır. Arşivleri üç bağımsız kurulumda test etmek için `--install-consumer /absolute/new/directory` bayrağını ekleyin. CLI çalışma zamanı ve Lumen'in her biri olağan `npm install` kullanır. Tam SDK ise temiz bir kilit dosyasından `npm ci` ile kurulur. Her kurulum arşivleri doğrular ve üretim bağımlılıklarını denetler (audit). Sürüm hazırlığı bu denetimi ve TypeScript çıkarımı ile SQLite günlük yazma/okuma dahil herkese açık çalışma zamanı kontrollerini gerektirir. Erişilemeyen bir denetim veya bildirilen bir güvenlik açığı hazırlığı başarısız kılar; temiz bir çalışma alanı denetimi bu tüketici kontrolünün yerini tutamaz.

Bir kütüphane bir geliştirme bağımlılığını içine gömdüğünde, tam adını `package.json#tsup.noExternal` içinde listeleyin ve bu listeyi tsup derlemesinde kullanın. Kaynak kontrolü bu derleme girdisini kabul eder; arşiv kontrolü ise tüketicinin makinesinde hâlâ paketi gerektirecek bir JavaScript içe aktarımını (import) veya tip bildirimini reddeder.

Netron React hem ESM hem de CommonJS bildirimleri sağlar. Test paketi, CommonJS giriş koşulları için Node.js 22.12+ yerel `require(esm)` desteğini kullanır. Tüketici uygulamalarını aynı paket yapıtlarına (artifact) karşı doğrulayın ve Titan'ın uygulama başına tek bir örnek (instance) olarak çözümlendiğinden emin olun. Geri alma (rollback) için önceki kilit dosyasını, yapıtları ve durum anlık görüntüsünü koruyun. Daha eski bir çalışma zamanını sabitleyen değişmez (immutable) bir deney, yükseltilmiş bir ortam için ayrı bir kayıt gerektirir; kayıtlı karma değerlerinin (hash) değiştirilmesi deneyi yeniden üretmek yerine deneyi değiştirir.

Omnitron çalışma alanı, kök manifestinde Xec sürümünü sabitler. Paket manifestleri ve commit edilmiş kilit dosyası her bağımlılığı ve bütünlüğünü tanımlar. Çalışma alanı yapılandırması geçersiz kılmaları (overrides) ve yamaları bildirir. `vendor/` altında kayıtlı arşivler dahil olmak üzere eski derlemeleri yeniden üretirken etiketlenmiş (tagged) sürümü kontrol edin. Bu girdileri güncellerken bağımlılık ve paket-tüketici kontrollerini çalıştırın; Omnitron'a ikinci bir SSH aktarımı (transport) eklemeyin.

Omnitron 0.4.13'ten itibaren yedek kurtarma, Xec Core 0.13.2 yürütme sahipliği (execution-ownership) sözleşmesini gerektirir. Sürüm hazırlığı, sürümleri değiştirmeden veya derlemeyi başlatmadan önce hem bildirilen uygulama bağımlılığını hem de kurulu paketi kontrol eder. Yerel yalıtılmış derlemeler, dondurulmuş kurulumdan (frozen install) sonra bu kontrolü yineler. Bu sözleşmeyi güncellerken hazırlıktan önce gerekli Xec paketini yayımlayın ve kilit dosyasını güncelleyin; eksik bir sözleşme açıkça hata verir. Mevcut mühürlü arşivler yeniden derlenmeden hâlâ incelenebilir veya yayımlanabilir. Depo sürücüsü sabitlenmiş yayımlı CLI olmaya devam eder; yerel olarak derlenmiş bir Xec ikilisi, gerekli bir yayımlı çalışma zamanı sözleşmesinin yerini tutmaz.

Omnitron kaynağına karşı geliştirme yapan bir tüketici, tek bir kopyaya göreli `link:` bağımlılıkları kullanabilir. Manifestlerini ve çalışma alanı geçersiz kılmalarını uyumlu tutun. Sürüm derleyicisi bu düzeni temiz Git klonlarıyla yeniden üretir ve her çerçeve bağlantısının seçilen klona çözümlendiğini kontrol eder. pnpm 12 kilit dosyaları, araçlar ve uygulama paketleri için ayrı YAML belgeleri içerir; sürüm araçları bu belgeler genelindeki uygulama içe aktarıcı (importer) grafiğini okur.

## Dokümantasyon üzerinde çalışma {#work-on-the-documentation}

Web sitesini seçtiğiniz bir dizine klonlayın. Siteyi yayımlanmış oluşturucusuyla (renderer) kurmak, önizlemek veya derlemek için bir Omni kopyası gerekli değildir:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Geliştirme sunucusu yerel URL'sini yazdırır. Bir değişiklik göndermeden önce web sitesi deposunun kök dizininden aşağıdaki kontrolleri çalıştırın:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Üretim derlemesi bozuk sayfa bağlantılarını ve çapa (anchor) hedeflerini reddeder. Aramayı `pnpm serve` ile bir üretim derlemesi üzerinde test edin; yerel arama dizini derleme sırasında oluşturulur.

Kaynak envanteri kontrolleri ayrıca `src/data/api-index.json` içinde kayıtlı Omni kaynak revizyonuna ihtiyaç duyar. Yalnızca metin içeren bir değişiklik için aşağıdaki komutlar bu revizyonda ayrı bir kaynak kopyası oluşturur. Bunları web sitesi kökünden çalıştırın ve `OMNI_SOURCE_DIR` için kullanılmayan bir hedef seçin; web sitesiyle aynı üst dizini paylaşması gerekmez:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Bu envanter kontrolleri Omni çalışma zamanının kurulmasını veya derlenmesini gerektirmez. Mevcut bir kaynak kopyası için `OMNI_SOURCE_DIR` değişkenini mutlak yoluna ayarlayın ve web sitesi kökünden `pnpm check:source "$OMNI_SOURCE_DIR"` komutunu çalıştırmadan önce commit değerini `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` ile doğrulayın.

Bu kontroller envanterleri, CLI komutlarını, paket alt yollarını, varsayılanları, servis adlarını ve katalog kapsamını kaynak kodla karşılaştırır. Ayrıca oluşturulan API dizinini bu kopyanın tam commit'ine karşı doğrularlar. Her dokümantasyon örneğinin çalıştığını garanti etmezler; değiştirdiğiniz örnekleri kendiniz çalıştırın.

Daha yeni herkese açık API'leri belgelerken `OMNI_SOURCE_DIR` değişkenini bu değişiklikleri içeren temiz, commit edilmiş platform kopyasına ayarlayın. Web sitesi kökünden `pnpm docs:api "$OMNI_SOURCE_DIR"` komutunu çalıştırın ve oluşturulan dizini kılavuz değişiklikleriyle birlikte gözden geçirin. Web sitesini push etmeden önce bu tam Omni commit'ini push edin: CI, dokümantasyonu doğrulamadan önce bu commit'i alır (checkout) ve bildirim bağlantıları da ona işaret eder. Yayımlanmamış bir kaynak revizyonu checkout sırasında `upload-pack: not our ref` hatasıyla başarısız olur; gözden geçirilen kaynağı push edin ve sabitlemeyi (pin) değiştirmeden kontrolü yeniden çalıştırın. Site oluşturucusu ve canlı örnekler hâlâ web sitesi kilit dosyasındaki yayımlanmış Lumen ve Prism sürümlerini kullanır.

## Yararlı bir sayfa yazma {#write-a-useful-page}

Önce sonucu ve ön koşulları belirtin. Çalıştırılabilir örnekler için tam dosya adları kullanın ve kesitleri kesit olarak etiketleyin. Okuyucuyu etkilediği yerlerde yapılandırma varsayılanlarını, hataları, yaşam döngüsü davranışını ve bir sonraki operasyonel adımı açıklayın.

- Cümle düzeni büyük/küçük harf kullanımı (sentence case), açık kod dilleri ve göreli bağlantılar kullanın.
- Üçüncü taraf referanslarını gerçek bağımlılıklar veya entegrasyonlarla ilgili tutun.
- Tarafsız örnek adları ve ayrılmış örnek alan adları kullanın.
- Temiz bir kopyanın çözümleyebileceği herkese açık kaynak yollarına bağlantı verin.
- Önerileri **Design RFC** olarak işaretleyin ve yayımlanmış API'lerden ayırt edin.
- Okuyucuların sayfayı keşfedebilmesi için `src/data/sidebars.json` dosyasına ekleyin.

## Kodu değiştirme {#change-the-code}

Paketin mevcut kurallarına ve depo talimatlarına uyun. Yeniden düzenleme (refactoring) sırasında, yerini yenisine bırakan uygulamaları, takma adları ve bunların çağıranlarını aynı değişiklik içinde kaldırın. Herkese açık dışa aktarmaları, testleri ve dokümantasyonu birlikte güncelleyin ve herkese açık sözleşme değiştiğinde geçişi belgeleyin. Bir hata düzeltmesi için başarısız davranışı test eden bir gerileme (regression) testi ekleyin.

Yalnızca tip (type-only) içe aktarmaları açık tutun ve göreli ESM içe aktarmaları için `.js` uzantıları kullanın. Deponun lint ve biçimlendirme yapılandırmasını kullanın.

## Değişiklik gönderme {#submit-a-change}

Değişiklik yaptığınız depoda odaklı bir pull request açın. Sorunu, ortaya çıkan davranışı ve gerçekten çalıştırdığınız kontrolleri açıklayın. Kod ve kılavuzun birlikte değişmesi gerektiğinde ilgili dokümantasyon PR'ını bağlayın.

`fix(titan-cache): invalidate tagged entries` veya `docs(netron): explain HTTP startup` gibi açıklayıcı bir conventional commit başlığı kullanın.

## Sürüm süreci {#release-process}

Depo, betik motoru olarak Xec kullanır. Depoda kayıtlı tarifleri
`pnpm install --frozen-lockfile` tarafından kurulan sabitlenmiş CLI üzerinden
çalıştırın; `pnpm release`, `pnpm exec xec release` ile aynı giriş noktasıdır.
Geçici bir yayıncı veya kişisel kabuk kurulumu gerekmez.

Uygulamalar `.xec/commands/` altında yer alır: `release`, `release-build`,
`check-packages`, `reproduce` ve `update`. Seçeneklerini, argümanlarını ve
güncelleme alt komutlarını doğrudan Xec'e kaydederler; ikinci bir argüman
ayrıştırıcı veya alternatif bir sürüm betiği yoktur. `pnpm exec xec release --help`,
`pnpm exec xec update --help` veya belirli bir alt komutun `--help` seçeneğini
kullanın. Bilinmeyen seçenekler, fazla argümanlar ve çakışan sürüm işlemleri
eylem başlamadan önce hata verir.

Temiz bir `main` dalından, kullanılmamış kararlı bir `VERSION` seçin ve
değişiklikleri `CHANGELOG.md` içindeki `## [Unreleased]` başlığı altına kaydedin.
Paket envanterini ve planı inceleyin.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Prova çalıştırması (dry run), sürümü rezerve etmeden uzak etiket ve paket
kullanılabilirliğini kontrol eder. Tam bir sürüm için yetkili yayıncı sonraki
komutu operatör makinesinde çalıştırır. **Bu işlem kaynak kodu ve bir etiketi
iter, paketleri yayımlar ve GitHub sürümünü oluşturur.** Çalışan servislere
dokunmaz.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` GitHub üzerinde Linux hazırlığı ister ve tam olarak o commit
üzerindeki zorunlu kaynak CI işlerini bekler. Xec, yerel yayıncı yükleme
yapabilmeden önce mühürlenmiş yığını (batch) ve etiketi doğrular. Nihai
`complete: true` alındısı; arşiv, sürüm, Git revizyonu ve sürüm notu
kontrollerinin ardından oluşturulur. `--published`, genel kayıt defteri
(registry) üst verilerini yerel arşivlerden bağımsız olarak GitHub etiketi
ve envanteriyle karşılaştırır.

### Yerel olarak hazırlama {#prepare-a-release-locally}

Ayrı bir yerel hazırlık ve daha sonra yayımlama için tam olarak ilgili
kaynak commit ile başlayın.

```sh
pnpm exec xec release <version> --prepare
```

Bu komut senkronize edilmiş genel sürümleri commit eder, paket arşivlerini
yalıtılmış bir kaynak dışa aktarımında derleyip kontrol eder ve tüketici
kabulünden sonra yerel bir açıklamalı etiket (annotated tag) oluşturur.
Yayımlama bu kabul edilen arşivleri kullanır. Bağımsız derleme karşılaştırması,
CI ve yerel (native) geçiş/geri alma işlemleri aşağıdaki ayrı çalışma zamanı
yeterliliğine (runtime qualification) aittir; npm yayımlaması bu yeterliliği
gerektirmez veya bir kurulumu etkinleştirmez.

Üretici çalışma zamanını bir kez derler ve dondurur. Xec her genel paketi bir
kez paketler, tam kaynak kökenini (provenance) ekler, doğrular (paketlenmiş
arşivlerin içindeki bağımsız source map'ler dahil) ve oluşan değişmez yığını
tüketici kabulünden önce saklar. Tüketici kontrolleri aynı arşiv baytlarını
okur; asla yerine yeni bir paket üretmez. Bu sözleşme yayımlanmış Xec Ops
gerektirir. Omnitron 0.4.49 için çalışma alanı ve CLI, uyumlu Xec paketlerini
`^0.13.11` aralığında sabitler. Depodaki lockfile dosyasını koruyun.

Kabul başarısız olursa, `--prepare` adımını aynı temiz commit ve girdilerle
tekrarlayın. Xec, `producer.json` dosyasını ve her arşivi doğrular, ardından
kabul testlerini yalnızca kaynak içeren temiz bir anlık görüntüde (snapshot)
çalıştırır. Doğrulama araçlarını kurar ancak üreticiyi yeniden derlemez. Nihai
`release.json` yalnızca kabul ve temizlik başarılı olduktan sonra yazılır.
Değişmiş bir girdi veya hasarlı bir arşiv, sessizce başka bir derleme başlatan
bir önbellek ıskası değil, açık bir reddetme nedenidir.

Çalışma zamanı yeterliliği, kabul edilen ilk derlemeyi doğrular ve temiz bir
checkout ile dondurulmuş bir kurulumdan bir derleme daha gerçekleştirir.
Dolayısıyla hazırlık ve çalışma zamanı yeterliliği toplamda iki bağımsız temiz
derleme kullanır. Her ikisi de aynı commit'i, Node sürümünü, platformu,
mimariyi, sabitlenmiş pnpm sürümünü ve derleme politikasını kullanır; derleme
önbelleği okumaları devre dışıdır. Ortam değişkenleri üstüne yazılmak yerine
açıkça değiştirilir: gerekli sistem/araç/önbellek ayarları ve genel Vite
girdileri seçilir; daemon yetkisi ve ortamdaki Turbo kimlik bilgileri hariç
tutulur. Alındılar; kimlik bilgisi değerlerini kaydetmeden ortam ve
yapılandırma özetlerini (digest), dondurulmuş lockfile'ı ve kurulu Xec sürücü
kapanımını (closure) birbirine bağlar. `NODE_OPTIONS` kaynak ve tanılama
sınırları belirleyebilir, ancak üreticiye harici yükleyiciler (loader) enjekte
edemez. Her iki üretici de bekleyen bağımlılık derlemelerini yerel yan etki
önbelleklerini geri yüklemeden depodaki pnpm politikası altında çalıştırır.
Mühürlenmiş çalışma zamanı, Console ve normalize edilmiş paket arşivleri
eşleşmelidir. Eksik, değişmiş veya uyumsuz hazırlık kanıtı yeterlilik sürecini
durdurur.
CI ve yerel (native) işler yine de kendi hedefe özgü derlemelerini
gerçekleştirir. Bağımsız `pnpm check:reproducibility` kapısı, herhangi bir
hazırlık sağlanmadığında iki temiz derleme gerçekleştirir.

Her çalışma alanı derlemesinde `pnpm build`, `scripts/ci/workspace-build.mjs`
betiğini çalıştırarak tek bir Turbo grafiğinde `build` ve `build:titan`
görevlerini ister ve planlanan görevler ile girdi özetlerini
`.turbo/runs/*.json` ile doğrular; böylece bildirilen sıralama korunurken
paylaşılan önkoşullar yalnızca bir kez çalıştırılır. `pnpm exec xec verify --ci --serial`,
kısıtlı derleyicileri yalıtırken doğrulama paketini `--concurrency=1` ve
`--workspace-concurrency=1` ile çalıştırır. Tam çalışma alanı test işi,
`TURBO_FORCE=true` ile `pnpm test:ci --only` çalıştırmadan önce bu derlemeyi
tamamlar: her normal paket testi önbelleğe alınmış sonuçları geri yüklemeden
yürütülür ve derleme önkoşulları zaten mevcuttur. Sıradan geliştirici komutu
`pnpm test:ci` ise önkoşulları derlemeye devam eder. Bu değişiklikler mükerrer
işi ortadan kaldırır; geçen sürüm süresi tamamlanan yerel ve uzak
çalıştırmalara bağlıdır.

CI yeniden üretilebilirlik işi, sabitlenmiş Xec motorunu çağıran
`pnpm check:reproducibility` komutunu çalıştırmadan önce aynı dondurulmuş
çalışma alanını kurar. Temiz bir runner, global olarak kurulmuş bir Xec'e veya
başka bir işin derleme çıktısına bağımlı değildir.

Yönetilen bir kurulumun geçişi için çalışma zamanı yeterliliğini çalıştırın:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` yalnızca CI için tam kaynak dalını iter; Git yayımlaması ayrı
olarak yürütülüyorsa bunu atlayın. Bağımsız derleme karşılaştırması, CI ve
yerel (native) geçiş/geri alma eşzamanlı olarak çalışır. `.xec/release-policy.mjs`,
CI yürütücüsünü ve tam Node sürümlerini seçer. Bu depo GitHub Actions kullanır;
uygulama dağıtımı GitHub gerektirmez.

Yeterlilik süreci her sonucu aday commit'e, önceki backend'e, politikaya ve
derleme Node sürümüne bağlar. Yapılandırılmış tüm CI işlerini ve
yapılandırılmış her Node sürümünde yerel (native) geçiş ile geri almayı
gerektirir. Bu kontroller çalışma zamanı güncellemelerine onay verir; tek
başına npm kabulü bunları karşılamaz. Kaybolan bir iş akışı tetikleme
(workflow dispatch) yanıtı, kaydedilen niyet üzerinden uzlaştırılır; komutu
tekrarlamak mükerrer bir tetikleme göndermez. Başarısız olan bir yerel
çalıştırma başarısız kalır. GitHub çalıştırmasını açıkça yeniden denemeden
önce inceleyin; yeterlilik devam ettirildiğinde Xec yeni denemeyi gözlemler.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Hazırlık kanıtları `.release-artifacts/qualification/<commit>/preparation/`
altında saklanır: çalışma zamanının `BUILD.json` dosyası üretimi kaydederken,
`PREPARATION.json`, `sdk/` ve `sdk-inventory.json` yalnızca Xec kabul edilen
yığını mühürledikten sonra kesinleştirilir. `BUILD.json` tek başına tüketici
kabulü veya yayımlama yetkisi değildir. Yeterlilik dizini, her aşamanın
kanıtlarını içeren `qualification.json` dosyasının yanı sıra kabul edilen
bağımsız derlemenin `QUALIFICATION.json`, çalışma zamanı ve SDK arşivlerini
saklar. Devam ettirildiğinde, tamamlanan aşamalar yeniden doğrulanır ve
yeniden kullanılır. Kısmi bir derleme dizini tamamlanmış bir alındı değildir.
`--qualify` komutunu tekrarlamak bu çalışma zamanı yeterliliğini devam ettirir;
paketleri yayımlamaz.

`pnpm exec xec release <version> --status`, derleme, iş akışı tetiklemesi veya
alındı değişikliği yapmadan kabul edilen npm arşivlerini ve yayımlama
alındılarını kontrol eder. Çalışma zamanı etkinleştirme hazırlığını değil,
yayımlama hazırlığını raporlar.

Yerel CI, test edilen gerçek Linux çalışma zamanlarını saklar. Xec bunları
indirir; kaynağını, çalıştırmasını, denemesini, arşiv sağlama toplamını ve
çalışma zamanı özetini doğrular ve Omnitron'un arşiv doğrulayıcısı ile çıkarır.
Harici bir derleme birimi (volume) kullanmak için sürüm checkout'unu, geçici
dizini ve paket yöneticisi önbelleklerini o birime koyun. Unix üzerinde Xec,
`.release-artifacts` ve sürüm dizininin sürüm operatörüne ait `0700` kipinde
gerçek dizinler olmasını gerektirir. İşlemi `origin` uzak deposu proje
deposunu gösterecek şekilde o checkout üzerinden tamamlayın.

Paket hazırlığı CLI ile Netron React'i birlikte, eksiksiz genel SDK'yı ve
Lumen'i tek başına test eder. Lumen'in SSR, MCP ve tarayıcı kontrolleri kurulu
paketi ve isteğe bağlı bağımlılıklarını kullanır. `.release-artifacts/<version>/<commit>/`
altındaki `release.json`, SHA-512 özetlerini ve `NOTES.md` dosyasını inceleyin.

Mühürlenmiş yığını yayımlayın:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Yayımlama; kabul edilen arşiv envanterini, kanonik üretici ve kabul
alındılarını, kaynak commit'ini, tarifi, politikayı ve bağımlılık lockfile'ını
doğrular. Eksik kabul, tamamlanmamış temizlik veya değişmiş kanıtlar
yayımlamayı engeller. Derlemeleri, tüketici kontrollerini veya çalışma zamanı
ağacı özetlemesini (hashing) tekrarlamaz; yayımlama süreci kaydedilen
üreticiden farklı bir Node sürümü veya ortam kullanabilir.

Mühürlenmiş arşivleri yalnızca yönetilen yayıncı yükleyebilir. GitHub iş akışı
bağımlılıkları anonim olarak indirir ve yayımlama yapamaz. Yerel operatörün,
ayrı olarak hazırlanmış bir yığın için bile `main` üzerindeki tam revizyon
için başarılı kaynak CI itmesine ihtiyacı vardır.

### Kayıt defteri erişimi ve kurtarma {#browser-approval-for-a-package-batch}

Orijinal sürüm commit'ini, açıklamalı etiketi (annotated tag) ve `.release-artifacts/`
dizinini koruyun. Geriye ne kaldığını belirlemek için
`pnpm exec xec release "$VERSION" --status` komutunu kullanın.

| Gözlem | Sonraki adım |
| --- | --- |
| `waiting-for-preparation` | Kayıtlı GitHub isteğini bulmak için aynı commit üzerinde orijinal `--ship --managed-registry` komutunu tekrarlayın. |
| `awaiting-acceptance` | Yerel bir hazırlık için `--prepare` komutunu tekrarlayın. Xec mühürlü arşivleri yeniden kullanır. |
| `prepared` | `--finish --managed-registry` kullanın. Xec etiketi göndermeden (push) önce tüm toplu paketi kontrol eder. |
| `partial-publication` | Orijinal yükleme makbuzlarını kontrol edin. Herhangi bir belirsizliği giderdikten sonra, tam uzak etiket ile `--resume --managed-registry` kullanın. |
| `registry-receipts-complete` | `--published` ile doğrulayın. Eksikse GitHub sürümünü ayrı olarak kurtarın. |

Belirsiz bir yükleme zaten başarıyla tamamlanmış olabilir. Devam etmeden önce
depolanan sürümü kayıt defteri operatörüyle doğrulayın. Günlüğü (journal) bozulmadan
koruyun. Test amaçlı ikinci bir yükleme yapmak güvenli değildir.

Eksik bir GitHub sürümünü kurtarmak için `CHECKOUT` değişkenini, orijinal arşivleri,
notları ve makbuzlarıyla birlikte orijinal etiketin temiz bir checkout köküne ayarlayın.
Mevcut sürücü etiketi ve indirilen arşivleri doğrular ve GitHub sürümünü oluşturabilir.
Paket yükleyemez veya mevcut bir sürümü değiştiremez.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Gönderilmemiş bir taslağı düzeltme {#correct-an-unsubmitted-draft}

Yerel hazırlıktan sonra doğrulama (qualification) bir kusur bulursa, hazırlanan commit'i
orijinal arşivleriyle birlikte aynı deponun temiz bir checkout'unda koruyun.
Düzeltmeyi `main` üzerinde commit'leyin, ardından `main` üzerinden
`pnpm exec xec release <version> --supersede <old-checkout>` komutunu çalıştırın.
Xec eski mühürlü yapıları (artifact) doğrular, herhangi bir yayın günlüğünü veya uzak
etiketi reddeder ve eski yerel etiketi compare-and-swap ile kaldırmadan önce açıklamalı
nesneyi `refs/release-attempts/` altında korur. Hiçbir zaman bir npm sürümünü veya
uzak referansı değiştirmez. Ardından yeni commit üzerinde hazırlığı tekrarlayın. Zaten
gönderilmiş bir sürüm tam olarak aynı baytlarla devam ettirilmeli veya yeni bir sürüm
kullanmalıdır.

### Yönetilen denetleyici güncellemeleri {#managed-controller-updates}

Xec, güncellemeyi Omnitron'un mevcut yaşam döngüsü API'si üzerinden koordine eder.
Arka plan servisi (daemon); rol kontrollerini, değişmez çalışma zamanı sabitlemelerini (pin),
işlem kilitlerini, ilerlemeyi ve geri almayı (rollback) üstlenir. Xec, SSH üzerinden
servisleri durdurmaz veya başka bir süreç sahibi uygulamaz.

Doğrulanmış checkout üzerinden, seçili kayıtlı uzak düğümleri yayımlanmış bir
sürüm için hazırlayın:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Reçete, saklanan yerel çalışma zamanlarını (native runtime) içe aktarır, eşleşen
varyantları aşamalandırır (stage) ve kalıcı Omnitron planını döndürür. Bunları
etkinleştirmez. Planı uygulamadan önce planı ve etkisini gözden geçirin (gözden
geçirilen planla eşleşmesi için `--release <version>` parametresini ve yönetilen bir
kayıt defterinden çekiyorsanız `--managed-registry` parametresini sağlayın):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Planlama öncesinde yayımlanmış bir sürümü doğrulamak veya bir commit çalışma zamanını
getirmek için `pnpm exec xec update qualify <version>` ya da
`pnpm exec xec update fetch <commit>` komutunu kullanın.

Engellenen veya belirsiz bir işlem makbuzunu korur ve denetleyicinin gerekçesiyle
birlikte sıfır olmayan bir çıkış durumu döndürür. Migrasyon uyumsuzluğu ayrı bir
veritabanı geçişi gerektirir; reçete bu reddi atlamaz.

Bilinen bir planlama isteğini yeniden kullanmak için `--request-id <uuid>` kullanın.
Kaybolan bir etkinleştirme yanıtının ardından söz konusu kimliği inceleyin veya
uzlaştırın (reconcile); etkinleştirmeyi asla körü körüne tekrarlamayın. Başka bir
derleyiciden önceden doğrulanmış bir çalışma zamanı `--runtime <directory>` ile
sağlanabilir. `--cli <executable>` filo denetleyicisi CLI'sını seçer.

Tamamlanan bir yerel geliştirme grubu (batch) için yerleşik local-sync komutunu
(veya yerel yığın kapsamı değişmediğinde `local-auto` komutunu) kullanın:

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Hazırlık aşaması; gözetim (supervision), Console ve kesin yerel yığın seçimlerinin
bir incelemesini döndürür. Özetin (digest) uygulanması bu uygulamaları yeniden
başlatabilir; önce kapsamı ve kurtarma kısıtlamalarını gözden geçirin. Kesinti
sonrasında durumu inceleyin. Aday zaten gözden geçirilen durumu sunuyorsa
`local-sync --review <sha256> --reconcile` komutunu kullanın; hiçbir şeyi yeniden
başlatmadan tam kabulü gözlemler. Gerektiğinde `local-sync --review <sha256> --rollback`
ile geri yükleme talep edin. Süresi dolmuş bir kabul gözlemi doğrulanmamış olarak kalır
ve tek başına başka bir yeniden başlatmaya yetki vermez. Doğrulanmış derlemeleri gruplar
arasında saklamak için `OMNITRON_DEV_CACHE` değişkenini ayarlayın veya `--cache-dir`
kullanın. Durum kontrolü, uzlaştırma ve kurtarma işlemleri saklanan kanıtları yeniden
kullanır ve yeni bir derleme başlatmaz. Destekleyici yerel komutlar şunları içerir:
`local-stage` (aday yapıları uygulamadan aşamalandırır), `local-cleanup` (derleme
önbelleklerini incelemek için `--status` veya en yeni 5 sürümü, yakın zamanda dokunulan
ağaçları ve etkin/geri alma/Docker referanslarını koruyarak `$OMNITRON_HOME/runtime/releases/`
altındaki referanssız kurulu çalışma zamanlarını kullanımdan kaldırmak için
`--installed --status` ve `--installed --review <sha256>`), `revalidate` (mühürlü bir
`--reader-commit` CLI üzerinden `stack revalidate --checkout-restart` çalıştırır),
`reattest` (bir yerel projenin korunan başlatmasını onaylar; hem `reattest` hem de
`local-auto` depo nesne biçimiyle eşleşen tam SHA-1 veya SHA-256 tüketici commit'lerini
kabul ederken `--reader-commit` ve framework commit'leri 40 karakterlik SHA-1 olarak
kalır) ve Console konteyner rezervasyonlarını yönetmek için
`local-sync --reserve-console` / `--discard-console`. Temiz yerel commit'ler
`.runtime-build.lock` altında doğrulanmış dondurulmuş bir `node_modules` ağacını yeniden
kullanırken, derleme alanı kontrolleri her 2 saniyede bir boş alanı örnekler (otomatik
macOS disk görüntüsü destekleyici birim algılaması dahil; 1–8 GiB aralığına
sınırlandırılmış 1/64 kapasite tabanını `OMNITRON_DEV_CACHE_RESERVE_MIB` ile
yükseltebilirsiniz).

Katılımsız Linux dağıtımları ve doğrudan soğuk A→C ana makine sistem değişimleri için
birleşik dağıtım komutlarını ve başlatıcı oluşturucuyu kullanın:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy`; `kind: 'platform'` (doğrudan A→C Linux geçişleri), `kind: 'owner'`
(ana makine ingress bakımıyla birlikte proje tarafından sağlanan `ownerAdapter`) ve
kayıtlı yığın politikalarını (`stackAuto`) yönetir. `xec host-client`, kayıtlı servis
hesabının CLI'sını çalıştırmak için `runuser` aracılığıyla root yetkisini bırakan `0700`
izinli bir başlatıcı yazar.

Yalnızca arka uç (backend) geçişi için aşağıdaki ayrı komutlar yürütme sahibini
(execution owner) korur. Xec, kabul kontrollerinin gereksinimleri anlayabilmesi için
mühürlü adayın kendi Node ve CLI sürümünü çalıştırır; bu yerel kontrol/uygulama
işlemleri için `--cli` daha eski bir CLI'nın yerini alamaz:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Bu komutlar yürütme sahibini korur. Gerekli bir sahip (owner), koruyucu (guardian)
veya şema geçişi Omnitron tarafından raporlanır ve kendi gözden geçirilmiş planını
izlemelidir; asla sessizce bir arka uç güncellemesine dahil edilmez. Console konteynerini
güncellemek de dağıtım yapılandırması gerektirdiğinde ayrı bir servis işlemidir.

CI provası, sürümü bir loopback kayıt defterine karşı gerçek Xec CLI üzerinden yürütür.
Kısmi yayını, gecikmeli görünürlüğü, çakışan özetleri (digest) ve tam Git referanslarını
kapsar. Doğrulama testleri başarısız olan ve atlanan işleri, kaybolan dağıtım (dispatch)
yanıtlarını, devam ettirilen derlemeleri ve eksik kanıtları kapsar. Güncelleme testleri,
planlamanın bir arka ucu etkinleştiremeyeceğini ve belirsiz etkinleştirmenin
tekrarlanmadığını doğrular.

## Sorun bildirme {#report-a-problem}

Bir [kaynak sorun kaydına (issue)](https://github.com/omnitron-dev/omni/issues/new) paket
sürümlerini, Node.js sürümünü, işletim sistemini, beklenen davranışı, gözlemlenen
davranışı ve minimal bir yeniden üretme örneğini (reproduction) ekleyin. Dokümantasyon
sorunlarını [web sitesi deposunda](https://github.com/omnitron-dev/website/issues/new)
bildirin. Güvenlik bildirimleri için [güvenlik politikasını](./security.md) izleyin.

Katkılar projenin MIT lisansını kullanır.
