---
sidebar_position: 1
id: "tr/community/contributing"
slug: "/tr/docs/community/contributing"
title: "Katkıda Bulunma"
description: "Kaynak veya dokümantasyon deposunu kurun ve odaklanmış bir değişikliği doğrulayın."
locale: "tr"
canonicalId: "community/contributing"
canonicalSha256: "4caf7885fb7e61fe"
---

# Katkıda Bulunma {#contributing}

Omnitron iki herkese açık depo yönetir:

| Depo | İçerik |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Çalışma zamanı, paketler, supervisor, CLI ve web konsolu |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Bu dokümantasyon sitesi |

Her deponun kendi paket bildirimi (manifest) ve kilit dosyası (lockfile) vardır. Konumlarını bağımsız olarak seçin. Dokümantasyon kaynak denetimleri, ayrı olarak edinilmiş bir Omni çalışma kopyasının (checkout) yolunu açık bir argüman olarak alır; web sitesi bunu üst dizinden otomatik olarak keşfetmez. Aşağıdaki örnek mutlak yolları kendi yollarınızla değiştirin.

## Çalışma zamanı üzerinde çalışma {#work-on-the-runtime}

Derlediğiniz paketler için [çalışma zamanı gereksinimlerini](../getting-started/installation.md#prerequisites) ve çalışma alanı `package.json` dosyasında belirtilen pnpm sürümünü kullanın. Harici servisleri kullanan testler için Docker gereklidir. Kurulumdan önce [paket erişimini kontrol edin](../getting-started/package-registry.md#access). Proje, platform paketlerini ve üçüncü taraf bağımlılıkları Omnitron kayıt defteri üzerinden yönlendirir. Standart kurulumlar için hesap gerekmez.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Geniş kapsamlı çalışma alanı denetimlerinden önce ilgili paket denetimlerini çalıştırın:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron'un `pnpm -F @omnitron-dev/omnitron typecheck` komutu Node.js uygulamasını ve her sunucu testini denetler. `typecheck:tests` ise yalnızca ikinci denetimi çalıştırır. Sunucu test verileri (fixtures), arka ucun katı ayarlarını Vitest tarafından kullanılan modül çözümlemesiyle birlikte korur. `pnpm -F @omnitron/console typecheck` komutu tarayıcı uygulamasını ve tüm Console testlerini aynı Prism ve tarayıcı sözleşmelerine göre denetler. Bu komutlar çalışma alanının CI typecheck işinde çalıştırılır. Başarıyla çalışan bir test, güncel herkese açık tiplerini de karşılamalıdır; geçerliliğini yitirmiş test verisi alanlarını veya eksik kanıtları tür dönüşümlerinin (cast) arkasına gizlemeyin.

Test yollarını doğrudan pnpm betiklerine iletin, örneğin:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Kök dizindeki `pnpm test` komutu çalışma alanı test paketini çalıştırır. `pnpm test:ci` özel bir Compose projesi başlatır, bu paketi çalıştırır ve başarı ya da başarısızlık durumunda test kaynaklarını temizler. CI, odaklanmış sürüm ve güvenlik kapılarına ek olarak tüm test paketini çalıştırır; odaklanmış bir kapının geçmesi tam çalıştırmanın yerini tutmaz. Tekrarlanan yerel testler için bunun yerine `pnpm test:up` ve `pnpm test:down` komutlarını kullanın. Redis destekli test paketleri CI ortamında da gerçek test altyapısını kullanır. `USE_MOCK_REDIS=true` açıkça yalnızca birim testlerine yönelik bir moddur; erişilemeyen bir Redis bu modu sessizce etkinleştirmez. Birim, entegrasyon ve çalışma zamanları arası testler arasındaki farklar için [Test](../testing/index.md) sayfasını okuyun.

## Bağımlılıkları birlikte güncelleme {#update-dependencies-together}

Çalışan bir dağıtımı değiştirmeden önce yalıtılmış bir çalışma kopyasında paket bildirimlerini ve kilit dosyasını güncelleyin, ardından derleyip test edin. `package.json` dosyasında sabitlenen paket yöneticisi sürümünü kullanın; daha eski bir pnpm sürümü pnpm 12 tarafından üretilen her kilit dosyasını okuyamaz. Çalışma alanı; çözümleme kurallarını, yamaları ve açık yaşam döngüsü betiği izinlerini `pnpm-workspace.yaml` içinde tutar.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Ana sürüm geçişlerini ve eş bağımlılık (peer) aralıklarını gözden geçirin. Ana sürüm atlayan geçişli (transitive) bir güvenlik geçersiz kılması, onu tüketen gerçek API için uyumluluk denetimleri gerektirir; yalnızca çözümlemesini değiştirmek uyumluluk sağlamaz. Paket yöneticisi tedarik zinciri denetimlerini koruyun ve sürüme özgü istisnaları inceleyin. Etkilenen çalışma zamanı, tarayıcı ve CLI yolları için denetimleri çalıştırın.

Çalışma alanı, `pnpm-workspace.yaml` içinde tanımlanan yükseltilmiş (hoisted) pnpm yerleşimini kullanır. Bu yapı, KB çıkarım araç zinciri için standart `bundledDependencies` arşivlerini etkinleştirir: `ts-morph` ve bağımlılık ağacı test edilmiş kilit dosyasından paketlenir. Bu sayede düzeltilmiş glob uygulaması yayımlanan pakette korunur. Tüketiciler kendi kurulum yerleşimlerini seçer ve Omnitron'un çalışma alanı geçersiz kılmalarına ihtiyaç duymaz. Çalışma alanı yerleşimini değiştirirken `pnpm install --frozen-lockfile` ile yeniden kurulum yapın; yerel bir paket yöneticisi yapılandırması izlenen yerleşimi geçersiz kılmamalıdır.

Çalışma alanı, yerel TypeScript 7 derleyicisini `@typescript/native` olarak ve güncel uyumlu Compiler API'sini `@typescript/typescript6` npm takma adı üzerinden `typescript` olarak kurar. `tsc` yerel derleyiciyi kullanır; ESLint ve API tabanlı araçlar uyumluluk paketini kullanır. Her ikisi de geliştirme aracıdır, uygulamalar için çalışma zamanı gereksinimi değildir.

`pnpm check:packages` komutu her herkese açık çalışma alanını paketler ve bildirilen tüm dışa aktarımların, tiplerin ve komut giriş noktalarının arşivde bulunduğunu doğrular. CI bunu derlemeden sonra çalıştırır. Arşivleri üç bağımsız kurulumda test etmek için `--install-consumer /absolute/new/directory` bayrağını ekleyin. CLI çalışma zamanı ve Lumen'in her biri standart `npm install` kullanır. Tam SDK ise temiz bir kilit dosyasından `npm ci` ile kurulur. Her kurulum arşivleri doğrular ve üretim bağımlılıklarını denetler. Sürüm hazırlığı bu denetimi ve TypeScript çıkarımı ile SQLite günlük yazma/okuma dahil olmak üzere herkese açık çalışma zamanı denetimlerini gerektirir. Erişilemeyen bir denetim veya bildirilen bir güvenlik açığı hazırlığı başarısız kılar; temiz bir çalışma alanı denetimi bu tüketici denetiminin yerini tutamaz.

Bir kütüphane bir geliştirme bağımlılığını gömdüğünde, tam adını `package.json#tsup.noExternal` içinde listeleyin ve bu listeyi tsup derlemesinde kullanın. Kaynak denetimi bu derleme girdisini kabul eder; arşiv denetimi ise tüketicinin makinesinde paketi hala gerektirecek bir JavaScript içe aktarımını veya tip bildirimini reddeder.

Netron React hem ESM hem de CommonJS bildirimleri sunar. Test paketi, CommonJS giriş koşulları için Node.js 22.12+ yerel `require(esm)` desteğini kullanır. Tüketici uygulamalarını aynı paket yapıtlarına (artifacts) göre doğrulayın ve Titan'ın uygulama başına tek bir örneğe çözümlendiğinden emin olun. Geri alma için önceki kilit dosyasını, yapıtları ve durum anlık görüntüsünü saklayın. Daha eski bir çalışma zamanını sabitleyen değişmez bir deney, yükseltilmiş bir ortam için ayrı bir kayıt gerektirir; kayıtlı özetlerini (hash) değiştirmek deneyi yeniden üretmek yerine deneyi değiştirir.

Omnitron çalışma alanı, kök bildiriminde Xec'i sabitler. Paket bildirimleri ve depoya işlenmiş kilit dosyası her bağımlılığı ve bütünlüğünü tanımlar. Çalışma alanı yapılandırması geçersiz kılmaları ve yamaları belirtir. `vendor/` altında kayıtlı arşivler dahil olmak üzere eski derlemeleri yeniden üretirken etiketlenmiş sürümü kontrol edin. Bu girdileri güncellerken bağımlılık ve paket-tüketici denetimlerini çalıştırın; Omnitron'a ikinci bir SSH aktarım katmanı eklemeyin.

Omnitron 0.4.13 sürümünden itibaren yedek kurtarma işlemi, Xec Core 0.13.2 yürütme sahipliği sözleşmesini gerektirir. Sürüm hazırlığı, sürümleri değiştirmeden veya derlemeye başlamadan önce hem bildirilen uygulama bağımlılığını hem de kurulu paketi denetler. Yerel yalıtılmış derlemeler, dondurulmuş kurulumun ardından bu denetimi tekrarlar. Bu sözleşmeyi güncellerken hazırlıktan önce gerekli Xec paketini yayımlayın ve kilit dosyasını güncelleyin; eksik bir sözleşme açık bir hata vererek başarısız olur. Mevcut mühürlü arşivler yeniden derlenmeden incelenebilir veya yayımlanabilir. Depo sürücüsü sabitlenmiş yayımlı CLI olarak kalır; yerel olarak derlenmiş bir Xec ikilisi, zorunlu bir yayımlı çalışma zamanı sözleşmesinin yerini tutamaz.

Omnitron kaynağına karşı geliştirme yapan bir tüketici, tek bir çalışma kopyasına işaret eden göreli `link:` bağımlılıklarını kullanabilir. Bildirimlerini ve çalışma alanı geçersiz kılmalarını uyumlu tutun. Sürüm derleyicisi bu yerleşimi temiz Git klonlarıyla yeniden üretir ve her çerçeve bağlantısının seçilen klona çözümlendiğini denetler. pnpm 12 kilit dosyaları, araçlar ve uygulama paketleri için ayrı YAML belgeleri içerir; sürüm araçları uygulama içe aktarıcı grafiğini bu belgeler genelinde okur.

## Dokümantasyon üzerinde çalışma {#work-on-the-documentation}

Web sitesini seçtiğiniz bir dizine klonlayın. Siteyi yayımlanmış oluşturucusuyla (renderer) kurmak, önizlemek veya derlemek için bir Omni çalışma kopyası gerekmez:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Geliştirme sunucusu yerel URL'sini yazdırır. Bir değişiklik göndermeden önce web sitesi deposunun kök dizininden aşağıdaki denetimleri çalıştırın:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Üretim derlemesi bozuk sayfa bağlantılarını ve çapalarını (anchor) reddeder. `pnpm serve` ile aramayı bir üretim derlemesine karşı test edin; yerel arama dizini derleme sırasında oluşturulur.

Kaynak envanteri denetimleri ek olarak `src/data/api-index.json` içinde kayıtlı Omni kaynak revizyonunu gerektirir. Yalnızca düz metin içeren bir değişiklik için aşağıdaki komutlar o revizyonda ayrı bir kaynak çalışma kopyası oluşturur. Bunları web sitesi kök dizininden çalıştırın ve `OMNI_SOURCE_DIR` için kullanılmayan bir hedef seçin; web sitesiyle aynı üst dizini paylaşması gerekmez:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Bu envanter denetimleri Omni çalışma zamanının kurulmasını veya derlenmesini gerektirmez. Mevcut bir kaynak çalışma kopyası için `OMNI_SOURCE_DIR` değişkenini mutlak yoluna ayarlayın ve web sitesi kök dizininden `pnpm check:source "$OMNI_SOURCE_DIR"` komutunu çalıştırmadan önce `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` ile işleme (commit) kimliğini doğrulayın.

Bu denetimler envanterleri, CLI komutlarını, paket alt yollarını, varsayılanları, servis adlarını ve katalog kapsamını kaynakla karşılaştırır. Ayrıca oluşturulan API dizinini o çalışma kopyasının tam işlemesiyle doğrular. Her dokümantasyon örneğinin çalıştığını kanıtlamazlar; değiştirdiğiniz örnekleri bizzat çalıştırın.

Daha yeni herkese açık API'leri dokümante ederken `OMNI_SOURCE_DIR` değişkenini bu değişiklikleri içeren temiz ve işlenmiş (committed) platform çalışma kopyasına ayarlayın. Web sitesi kök dizininden `pnpm docs:api "$OMNI_SOURCE_DIR"` komutunu çalıştırın ve oluşturulan dizini kılavuz değişiklikleriyle birlikte gözden geçirin. Web sitesini göndermeden (push) önce tam olarak o Omni işlemesini gönderin: CI dokümantasyonu doğrulamadan önce bu işlemeyi çeker ve bildirim bağlantıları ona işaret eder. Yayımlanmamış bir kaynak revizyonu çalışma kopyası alma aşamasında `upload-pack: not our ref` hatasıyla başarısız olur; gözden geçirilen kaynağı gönderin ve sabitlemeyi değiştirmeden denetimi yeniden çalıştırın. Site oluşturucusu ve canlı örnekler hala web sitesi kilit dosyasındaki yayımlanmış Lumen ve Prism sürümlerini kullanır.

## Yararlı bir sayfa yazma {#write-a-useful-page}

Önce sonucu ve önkoşulları belirtin. Çalıştırılabilir örnekler için tam dosya adları kullanın ve kod parçacıklarını alıntı olarak etiketleyin. Okuyucuyu etkilediği yerlerde yapılandırma varsayılanlarını, hataları, yaşam döngüsü davranışını ve bir sonraki operasyonel adımı açıklayın.

- Başlıklarda cümle düzeni (sentence case), açık kod dilleri ve göreli bağlantılar kullanın.
- Üçüncü taraf referanslarını gerçek bağımlılıklar veya entegrasyonlarla ilgili tutun.
- Tarafsız örnek adları ve ayrılmış örnek alan adları kullanın.
- Temiz bir çalışma kopyasının çözümleyebileceği herkese açık kaynak yollarına bağlantı verin.
- Önerileri **Design RFC** olarak işaretleyin ve bunları yayımlanmış API'lerden ayırın.
- Okuyucuların keşfedebilmesi için sayfayı `src/data/sidebars.json` dosyasına ekleyin.

## Kodu değiştirme {#change-the-code}

Paketin mevcut kurallarına ve depo talimatlarına uyun. Yeniden düzenleme (refactoring) sırasında, geçersiz kılınmış uygulamaları, takma adları ve bunların çağırıcılarını aynı değişiklikte kaldırın. Herkese açık dışa aktarımları, testleri ve dokümantasyonu birlikte güncelleyin ve herkese açık sözleşme değiştiğinde geçişi belgeleyin. Bir hata düzeltmesi için, başarısız olan davranışı sınayan bir regresyon testi ekleyin.

Yalnızca tip içeren içe aktarımları açıkça belirtin ve göreli ESM içe aktarımları için `.js` uzantılarını kullanın. Deponun lint ve biçimlendirme yapılandırmasını kullanın.

## Değişiklik gönderme {#submit-a-change}

Değiştirdiğiniz depoda odaklanmış bir çekme isteği (pull request) açın. Sorunu, ortaya çıkan davranışı ve gerçekten çalıştırdığınız denetimleri açıklayın. Kod ve kılavuzun birlikte değişmesi gerektiğinde ilgili bir dokümantasyon PR'ını bağlayın.

`fix(titan-cache): invalidate tagged entries` veya `docs(netron): explain HTTP startup` gibi açıklayıcı bir conventional commit başlığı kullanın.

## Sürüm süreci {#release-process}

Depo, betik çalıştırma motoru olarak Xec kullanır. Depoda yer alan reçeteleri
`pnpm install --frozen-lockfile` ile kurulan sabitlenmiş CLI üzerinden çalıştırın; `pnpm release`,
`pnpm exec xec release` ile aynı giriş noktasıdır. Geçici bir yayımlayıcı ya da kişisel
kabuk kurulumu gerekmez.

Uygulamalar `.xec/commands/` altında yer alır: `release`, `release-build`,
`check-packages`, `reproduce` ve `update`. Seçeneklerini, argümanlarını ve `update`
alt komutlarını doğrudan Xec ile kaydederler; ikinci bir argüman ayrıştırıcısı veya alternatif
bir sürüm betiği yoktur. `pnpm exec xec release --help`,
`pnpm exec xec update --help` ya da belirli bir alt komutun `--help` seçeneğini kullanın. Bilinmeyen seçenekler,
fazla argümanlar ve çakışan sürüm işlemleri, eylem başlamadan önce başarısız olur.

Temiz bir `main` dalından, kullanılmamış kararlı bir `VERSION` seçin ve değişiklikleri
`CHANGELOG.md` dosyasındaki `## [Unreleased]` başlığı altına kaydedin. Paket envanterini ve planı inceleyin.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Prova çalıştırması, sürümü rezerve etmeden uzak etiket ve paket kullanılabilirliğini denetler.
Tam bir sürüm için yetkili yayımlayıcı bir sonraki komutu operatör makinesinde çalıştırır.
**Bu işlem kaynak kodu ve bir etiketi gönderir, paketleri yayımlar ve GitHub sürümünü oluşturur.** Çalışan servislere dokunmaz.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` GitHub üzerinde Linux hazırlığını talep eder ve tam olarak o commit üzerindeki
gerekli kaynak CI işlerini bekler. Yerel yayımlayıcı yükleme yapmadan önce Xec,
mühürlenmiş paketi ve etiketi doğrular. Nihai `complete: true` makbuzu arşiv, sürüm,
Git revizyonu ve sürüm notu denetimlerinin ardından oluşturulur.
`--published`, genel kayıt defteri (registry) üst verilerini yerel arşivlerden bağımsız olarak
GitHub etiketi ve envanteriyle karşılaştırır.

### Yerel olarak hazırlama {#prepare-a-release-locally}

Ayrı bir yerel hazırlık ve daha sonra yayımlama için tam olarak ilgili kaynak commit ile başlayın.

```sh
pnpm exec xec release <version> --prepare
```

Bu komut senkronize edilmiş genel sürümleri commit eder, paket arşivlerini yalıtılmış bir
kaynak dışa aktarımında derleyip denetler ve tüketici kabulünün ardından yerel bir açıklamalı
etiket (annotated tag) oluşturur. Yayımlama bu kabul edilmiş arşivleri kullanır. Bağımsız derleme
karşılaştırması, CI ve yerel geçiş/geri alma (transition/rollback) işlemleri aşağıdaki ayrı çalışma zamanı
nitelendirmesine (qualification) aittir; npm yayımlama işlemi bu nitelendirmeyi gerektirmez ve
bir kurulumu etkinleştirmez.

Üretici, çalışma zamanını bir kez derler ve dondurur. Xec her genel paketi bir kez paketler,
tam kaynak köken (provenance) bilgisini ekler, doğrular ve tüketici kabulünden önce ortaya çıkan
değişmez paketi saklar. Tüketici denetimleri aynı arşiv baytlarını okur; hiçbir zaman yerine yeni bir
paketleme yapmaz. Bu sözleşme yayımlanmış Xec Ops gerektirir. Omnitron 0.4.43 için çalışma alanı ve CLI,
uyumlu Xec paketlerini `^0.13.10` sürüm aralığında sabitler. Depodaki kilit dosyasını (lockfile) koruyun.

Kabul başarısız olursa, `--prepare` komutunu aynı temiz commit ve girdilerle tekrarlayın.
Xec `producer.json` dosyasını ve her arşivi doğrular, ardından yalnızca kaynak kodunu içeren
yeni bir anlık görüntüde kabul testini çalıştırır. Doğrulama araçlarını kurar ancak üreticiyi
yeniden derlemez. Nihai `release.json` dosyası yalnızca kabul ve temizlik işlemleri başarıyla
tamamlandıktan sonra yazılır. Değişmiş bir girdi veya hasar görmüş bir arşiv, sessizce yeni bir
derleme başlatan bir önbellek ıskalaması değil, açık bir ret nedenidir.

Çalışma zamanı nitelendirmesi, kabul edilmiş ilk derlemeyi doğrular ve temiz bir checkout ile
dondurulmuş bir kurulum üzerinden bir derleme daha gerçekleştirir. Dolayısıyla hazırlık ve
çalışma zamanı nitelendirmesi toplamda iki bağımsız temiz derleme kullanır. Her ikisi de derleme
önbelleği okumaları devre dışı bırakılmış şekilde aynı commit, Node sürümü, platform, mimari,
sabitlenmiş pnpm ve derleme politikasını kullanır. Ortam değişkenleri üstüne yazılmak yerine
açıkça değiştirilir: gerekli sistem/araç/önbellek ayarları ve genel Vite girdileri seçilir; arka plan
servisi (daemon) yetkisi ve ortamdaki Turbo kimlik bilgileri hariç tutulur. Makbuzlar, kimlik bilgisi
değerlerini kaydetmeden ortam ve yapılandırma özetlerini (digest), dondurulmuş kilit dosyasını ve
kurulu Xec sürücü kapanışını (closure) birbirine bağlar. `NODE_OPTIONS` kaynak ve tanılama sınırlarını
belirleyebilir, ancak üreticiye harici yükleyiciler (loader) enjekte edemez. Her iki üretici de yerel yan etki
önbelleklerini geri yüklemeden depodaki pnpm politikası altında bekleyen bağımlılık derlemelerini çalıştırır.
Mühürlenmiş çalışma zamanı, Console ve normalleştirilmiş paket arşivleri eşleşmelidir. Eksik, değişmiş
veya uyumsuz hazırlık kanıtı nitelendirmeyi durdurur.
CI ve yerel işler yine kendi hedeflerine özgü derlemelerini gerçekleştirir. Bağımsız
`pnpm check:reproducibility` kapısı, herhangi bir hazırlık sağlanmadığında iki temiz derleme gerçekleştirir.

Her çalışma alanı derlemesinde `pnpm build`, tek bir Turbo grafiğinde `build` ve `build:titan`
hedeflerini ister; böylece ortak önkoşullar bir kez çalışırken tanımlı sıralamaları korunur.
Tam çalışma alanı test işi, `TURBO_FORCE=true` ile `pnpm test:ci --only` çalıştırmadan önce bu
derlemeyi tamamlar: her normal paket testi önbelleğe alınmış sonuçları geri yüklemeden çalışır ve
derleme önkoşulları halihazırda mevcuttur. Standart geliştirici komutu `pnpm test:ci` ise önkoşulları
derlemeye devam eder. Bu değişiklikler mükerrer işi ortadan kaldırır; geçen sürüm süresi tamamlanan
yerel ve uzak çalıştırmalara bağlıdır.

CI yeniden üretilebilirlik (reproducibility) işi, sabitlenmiş Xec motorunu çağıran
`pnpm check:reproducibility` komutunu çalıştırmadan önce aynı dondurulmuş çalışma alanını kurar.
Temiz bir çalıştırıcı (runner), global olarak kurulmuş bir Xec kurulumuna veya başka bir işin derleme
çıktısına bağımlı değildir.

Yönetilen bir kurulumun geçişi için çalışma zamanı nitelendirmesini çalıştırın:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` yalnızca CI için ilgili kaynak dalını gönderir; Git yayımlama işlemi ayrıca
ele alınıyorsa bu seçeneği atlayın. Bağımsız derleme karşılaştırması, CI ve yerel geçiş/geri alma
işlemleri eşzamanlı olarak çalışır. `.xec/release-policy.mjs` CI yürütücüsünü ve kesin Node
sürümlerini seçer. Bu depo GitHub Actions kullanır; uygulama dağıtımı GitHub gerektirmez.

Nitelendirme her sonucu aday commit, önceki arka uç (backend), politika ve derleme Node sürümüne
bağlar. Yapılandırılmış tüm CI işlerini ve yapılandırılmış her Node sürümünde yerel geçiş ile geri
almayı gerektirir. Bu denetimler çalışma zamanı güncellemelerine onay verir; yalnızca npm kabulü
bunları karşılamaz. Kaybolan bir iş akışı tetikleme (workflow dispatch) yanıtı kayıtlı niyetiyle
uzlaştırılır; komutu tekrarlamak mükerrer bir tetikleme göndermez. Başarısız bir yerel çalıştırma
başarısız kalır. GitHub çalıştırmasını açıkça yeniden denemeden önce inceleyin; nitelendirme
sürdürüldüğünde Xec yeni denemeyi gözlemler.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Hazırlık kanıtları `.release-artifacts/qualification/<commit>/preparation/` altında saklanır:
çalışma zamanının `BUILD.json` dosyası üretimi kaydederken, `PREPARATION.json`, `sdk/` ve
`sdk-inventory.json` yalnızca Xec kabul edilen paketi mühürledikten sonra kesinleştirilir.
`BUILD.json` tek başına tüketici kabulü veya yayımlama yetkisi değildir. Nitelendirme dizini her
aşamanın kanıtlarıyla birlikte `qualification.json` dosyasını, ayrıca kabul edilmiş bağımsız
derlemenin `QUALIFICATION.json`, çalışma zamanı ve SDK arşivlerini saklar. Devam ettirmede,
tamamlanan aşamalar yeniden doğrulanır ve tekrar kullanılır. Kısmi bir derleme dizini tamamlanmış
bir makbuz değildir. `--qualify` seçeneğini tekrarlamak bu çalışma zamanı nitelendirmesini sürdürür;
paketleri yayımlamaz.

`pnpm exec xec release <version> --status` derlemeler, iş akışı tetiklemeleri veya makbuz
değişiklikleri olmadan kabul edilmiş npm arşivlerini ve yayımlama makbuzlarını denetler.
Çalışma zamanı etkinleştirme hazırlığını değil, yayımlama hazırlığını raporlar.

Yerel CI, test edilmiş gerçek Linux çalışma zamanlarını saklar. Xec bunları indirir; kaynak,
çalıştırma, deneme, arşiv sağlama toplamı (checksum) ve çalışma zamanı özetlerini doğrular ve
Omnitron'un arşiv doğrulayıcısı ile çıkarır. Harici bir derleme birimi (volume) kullanmak için
sürüm checkout'unu, geçici dizini ve paket yöneticisi önbelleklerini o birim üzerine yerleştirin.
Unix üzerinde Xec, `.release-artifacts` ve sürüm dizininin `0700` izin moduna sahip, sürüm
operatörüne ait gerçek dizinler olmasını gerektirir. İşlemi, `origin` uzak deposu proje deposunu
gösteren bu checkout üzerinden tamamlayın.

Paket hazırlığı CLI ile Netron React'i birlikte, eksiksiz genel SDK'yı ve Lumen'i tek başına
test eder. Lumen'in SSR, MCP ve tarayıcı denetimleri kurulu paketi ve isteğe bağlı
bağımlılıklarını kullanır. `.release-artifacts/<version>/<commit>/` altındaki `release.json`
dosyasını, SHA-512 özetlerini ve `NOTES.md` dosyasını inceleyin.

Mühürlenmiş paketi yayımlayın:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

Yayımlama işlemi kabul edilmiş arşiv envanterini, kanonik üretici ve kabul makbuzlarını,
kaynak commit'i, reçeteyi, politikayı ve bağımlılık kilit dosyasını doğrular. Eksik kabul,
tamamlanmamış temizlik veya değişmiş kanıt yayımlamayı engeller. Derlemeleri, tüketici
denetimlerini veya çalışma zamanı ağacı karma (hash) hesaplamasını tekrarlamaz; yayımlama
süreci kaydedilen üreticiden farklı bir Node sürümü veya ortam kullanabilir.

Mühürlenmiş arşivleri yalnızca yönetilen yayımlayıcı yükleyebilir. GitHub iş akışı
bağımlılıkları anonim olarak indirir ve yayımlama yapamaz. Yerel operatörün, ayrı olarak
hazırlanmış bir paket için bile `main` üzerindeki tam revizyon için başarılı kaynak CI
gönderimine ihtiyacı vardır.

### Kayıt defteri erişimi ve kurtarma {#browser-approval-for-a-package-batch}

Orijinal sürüm commit'ini, açıklamalı etiketi (annotated tag) ve `.release-artifacts/`
dizinini koruyun. Geriye ne kaldığını belirlemek için
`pnpm exec xec release "$VERSION" --status` komutunu kullanın.

| Gözlem | Sonraki adım |
| --- | --- |
| `waiting-for-preparation` | Kayıtlı GitHub isteğini bulmak için aynı commit üzerinde orijinal `--ship --managed-registry` komutunu tekrarlayın. |
| `awaiting-acceptance` | Yerel hazırlık için `--prepare` komutunu tekrarlayın. Xec mühürlenmiş arşivleri yeniden kullanır. |
| `prepared` | `--finish --managed-registry` kullanın. Xec etiketi göndermeden önce tüm toplu paketi kontrol eder. |
| `partial-publication` | Orijinal yükleme makbuzlarını kontrol edin. Herhangi bir belirsizliği giderdikten sonra tam olarak uzak etiketle `--resume --managed-registry` kullanın. |
| `registry-receipts-complete` | `--published` ile doğrulayın. Eksikse GitHub sürümünü ayrıca kurtarın. |

Belirsiz bir yükleme zaten başarıyla tamamlanmış olabilir. Devam etmeden önce
kayıt defteri operatörüyle depolanan sürümü onaylayın. Günlüğü (journal) bozulmadan
koruyun. Test amacıyla ikinci bir yükleme yapmak güvenli değildir.

Eksik bir GitHub sürümünü kurtarmak için `CHECKOUT` değişkenini orijinal etiketinin,
orijinal arşivlerinin, notlarının ve makbuzlarının bulunduğu temiz bir checkout kök
dizinine ayarlayın. Mevcut sürücü etiketi ve indirilen arşivleri doğrular ve
GitHub sürümünü oluşturabilir. Paket yükleyemez veya mevcut bir sürümü değiştiremez.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Gönderilmemiş bir taslağı düzeltme {#correct-an-unsubmitted-draft}

Doğrulama yerel hazırlıktan sonra bir kusur bulursa, hazırlanan commit'i aynı
deponun temiz bir checkout'unda orijinal arşivleriyle birlikte koruyun.
Düzeltmeyi `main` üzerinde commit'leyin, ardından `main` üzerinden
`pnpm exec xec release <version> --supersede <old-checkout>` komutunu çalıştırın.
Xec eski mühürlenmiş yapıları doğrular, herhangi bir yayın günlüğünü veya uzak
etiketi reddeder ve eski yerel etiketi compare-and-swap ile kaldırmadan önce
açıklamalı nesneyi `refs/release-attempts/` altında korur. Hiçbir zaman bir npm
sürümünü veya uzak referansı değiştirmez. Ardından yeni commit üzerinde hazırlığı
tekrarlayın. Zaten gönderilmiş olan bir sürüm tam olarak aynı baytlarla devam
etmeli veya yeni bir sürüm kullanmalıdır.

### Yönetilen denetleyici güncellemeleri {#managed-controller-updates}

Xec güncellemeyi Omnitron'un mevcut yaşam döngüsü API'si üzerinden koordine eder.
Daemon; rol kontrollerini, değişmez çalışma zamanı sabitlemelerini (runtime pins),
işlem kilitlerini, ilerlemeyi ve geri almayı (rollback) üstlenir. Xec, SSH üzerinden
servisleri durdurmaz veya başka bir süreç sahibi (process owner) uygulamaz.

Doğrulanmış checkout'tan, yayınlanmış bir sürüm için seçilen kayıtlı uzak
düğümleri hazırlayın:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Tarif, saklanan yerel çalışma zamanlarını (native runtimes) içe aktarır, eşleşen
varyantları hazırlar (stage) ve kalıcı Omnitron planını döndürür. Bunları
etkinleştirmez. Uygulamadan önce bu planı ve etkisini gözden geçirin (incelenen
planla eşleşmesi için `--release <version>`, yönetilen bir kayıt defterinden
çekerken ise `--managed-registry` ekleyin):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Planlamadan önce yayınlanmış bir sürümü doğrulamak veya bir commit çalışma
zamanını getirmek için `pnpm exec xec update qualify <version>` veya
`pnpm exec xec update fetch <commit>` kullanın.

Engellenen veya belirsiz bir işlem makbuzunu korur ve denetleyicinin gerekçesiyle
birlikte sıfırdan farklı bir çıkış durumu döndürür. Geçiş (migration) uyumsuzluğu
ayrı bir veritabanı geçişi gerektirir; tarif bu reddi atlamaz.

Bilinen bir planlama isteğini yeniden kullanmak için `--request-id <uuid>` kullanın.
Kaybolan bir etkinleştirme yanıtından sonra bu kimliği inceleyin veya uzlaştırın;
etkinleştirmeyi asla körü körüne tekrarlamayın. Başka bir derleyiciden halihazırda
doğrulanmış bir çalışma zamanı `--runtime <directory>` ile sağlanabilir.
`--cli <executable>` filo denetleyici CLI'ını seçer.

Tamamlanmış bir yerel geliştirme grubu için yerel local-sync komutunu (veya yerel
yığın kapsamı değişmediğinde `local-auto` komutunu) kullanın:

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Hazırlık; gözetim (supervision), Console ve kesin yerel yığın seçimlerinin bir
incelemesini döndürür. Özeti (digest) uygulamak bu uygulamaları yeniden başlatabilir;
önce kapsamı ve kurtarma sınırlamalarını gözden geçirin. Kesintiden sonra durumu
inceleyin. Aday halihazırda incelenen durumu sunuyorsa
`local-sync --review <sha256> --reconcile` kullanın; hiçbir şeyi yeniden başlatmadan
tam kabulü gözlemler. Gerektiğinde `local-sync --review <sha256> --rollback` ile
geri yükleme isteyin. Süresi dolmuş bir kabul gözlemi onaylanmamış olarak kalır ve
tek başına başka bir yeniden başlatmaya yetki vermez. Doğrulanmış derlemeleri
gruplar arasında saklamak için `OMNITRON_DEV_CACHE` ayarlayın veya `--cache-dir`
kullanın. Durum, uzlaştırma ve kurtarma saklanan kanıtları yeniden kullanır ve yeni
bir derleme başlatmaz. Destekleyici yerel komutlar arasında `local-stage` (aday
yapıları uygulamadan hazırlamak için), `local-cleanup` (saklanan yerel yapıları
incelemek için `--status`) ve Console konteyner rezervasyonlarını yönetmek için
`local-sync --reserve-console` / `--discard-console` yer alır.

Yalnızca arka uç (backend) geçişi için aşağıdaki ayrı komutlar yürütme sahibini
(execution owner) korur. Xec, kabul kontrollerinin gereksinimlerini anlayabilmesi
için mühürlenmiş adayın kendi Node ve CLI'ını çalıştırır; `--cli` bu yerel
kontrol/uygulama işlemleri için daha eski bir CLI'ın yerini alamaz:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Bu komutlar yürütme sahibini korur. Gerekli bir sahip, guardian veya şema geçişi
Omnitron tarafından bildirilir ve kendi incelenmiş planını izlemelidir; hiçbir zaman
sessizce bir arka uç güncellemesinin içine dahil edilmez. Dağıtım yapılandırması
gerektirdiğinde Console konteynerini güncellemek de ayrı bir servis işlemidir.

CI provası, sürümü gerçek Xec CLI üzerinden bir loopback kayıt defterine karşı
çalıştırır. Kısmi yayın, gecikmeli görünürlük, çakışan özetler (digests) ve kesin
Git referanslarını kapsar. Doğrulama testleri başarısız olan ve atlanan işleri,
kaybolan dağıtım yanıtlarını, devam ettirilen derlemeleri ve eksik kanıtları
kapsar. Güncelleme testleri, planlamanın bir arka ucu etkinleştiremeyeceğini ve
belirsiz etkinleştirmenin tekrarlanmadığını doğrular.

## Sorun bildirme {#report-a-problem}

Paket sürümlerini, Node.js sürümünü, işletim sistemini, beklenen davranışı,
gözlemlenen davranışı ve minimal bir yeniden üretim örneğini bir
[kaynak bildirimine](https://github.com/omnitron-dev/omni/issues/new) ekleyin.
Dokümantasyon sorunlarını
[web sitesi deposunda](https://github.com/omnitron-dev/website/issues/new) bildirin.
Güvenlik bildirimleri için [güvenlik politikasını](./security.md) izleyin.

Katkılar projenin MIT lisansını kullanır.
