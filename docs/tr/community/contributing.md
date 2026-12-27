---
sidebar_position: 1
id: "tr/community/contributing"
slug: "/tr/docs/community/contributing"
title: "Katkıda Bulunma"
description: "Kaynak veya dokümantasyon deposunu kurun ve odaklı bir değişikliği doğrulayın."
locale: "tr"
canonicalId: "community/contributing"
canonicalSha256: "8726291470933d8a"
---

# Katkıda Bulunma {#contributing}

Omnitron iki herkese açık depo sürdürür:

| Depo | İçerik |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Çalışma zamanı, paketler, supervisor, CLI ve web konsolu |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Bu dokümantasyon sitesi |

Her deponun kendi paket manifesti ve kilit dosyası (lockfile) vardır. Konumlarını birbirinden bağımsız olarak seçin. Dokümantasyon kaynak denetimleri, ayrı olarak edinilmiş bir Omni çalışma kopyasının (checkout) yolunu açık bir argüman olarak alır; web sitesi bunu üst dizinden otomatik olarak keşfetmez. Aşağıdaki örnek mutlak yolları kendi yollarınızla değiştirin.

## Çalışma zamanı üzerinde çalışma {#work-on-the-runtime}

Derlediğiniz paketler için [çalışma zamanı gereksinimlerini](../getting-started/installation.md#prerequisites) ve çalışma alanı `package.json` dosyasında belirtilen pnpm sürümünü kullanın. Harici servisleri kullanan testler için Docker gereklidir. Kurulumdan önce [paket erişimini kontrol edin](../getting-started/package-registry.md#access). Proje, platform paketlerini ve üçüncü taraf bağımlılıkları Omnitron kayıt defteri üzerinden yönlendirir. Olağan kurulumlar için hesap gerekmez.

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

Omnitron'un `pnpm -F @omnitron-dev/omnitron typecheck` komutu Node.js uygulamasını ve her sunucu testini denetler. `typecheck:tests` ise yalnızca ikinci denetimi çalıştırır. Sunucu test fikstürleri (fixtures), arka ucun katı ayarlarını Vitest'in kullandığı modül çözümlemesiyle birlikte korur. `pnpm -F @omnitron/console typecheck` ise tarayıcı uygulamasını ve tüm Console testlerini aynı Prism ve tarayıcı sözleşmelerine karşı denetler. Bu komutlar çalışma alanının CI typecheck işinde çalışır. Başarıyla yürütülen bir test, güncel herkese açık tiplerini de karşılamalıdır; geçersiz fikstür alanlarını veya eksik kanıtları tip dönüştürmelerinin (cast) arkasına gizlemeyin.

Test yollarını doğrudan pnpm betiklerine aktarın, örneğin:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Kök dizindeki `pnpm test` çalışma alanı test paketini çalıştırır. `pnpm test:ci` ise özel bir Compose projesi başlatır, bu paketi çalıştırır ve başarı ya da başarısızlık durumunda test kaynaklarını temizler. CI, odaklı sürüm ve güvenlik kapılarına ek olarak tüm test paketini çalıştırır; odaklı bir kapıdan geçmek tam çalıştırmanın yerini tutmaz. Tekrarlanan yerel testler için bunun yerine `pnpm test:up` ve `pnpm test:down` kullanın. Redis destekli test paketleri CI'da da gerçek test altyapısını kullanır. `USE_MOCK_REDIS=true` yalnızca birim testlere özgü açık bir moddur; erişilemeyen bir Redis bu modu sessizce seçmez. Birim, entegrasyon ve çalışma zamanları arası testler arasındaki farklar için [Test Etme](../testing/index.md) sayfasını okuyun.

## Bağımlılıkları birlikte güncelleme {#update-dependencies-together}

Çalışan bir dağıtımı değiştirmeden önce yalıtılmış bir çalışma kopyasında manifestleri ve kilit dosyasını güncelleyin, ardından derleyin ve test edin. `package.json` içinde sabitlenmiş paket yöneticisi sürümünü kullanın; daha eski bir pnpm sürümü pnpm 12 tarafından üretilen her kilit dosyasını okuyamaz. Çalışma alanı çözümleme kurallarını, yamaları ve açık yaşam döngüsü betiği (lifecycle-script) izinlerini `pnpm-workspace.yaml` içinde tutar.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Ana sürüm geçişlerini ve eş bağımlılık (peer) aralıklarını gözden geçirin. Ana sürüm atlayan geçişli (transitive) bir güvenlik geçersiz kılması, bunu fiilen tüketen API için uyumluluk denetimleri gerektirir; yalnızca çözümlemesini değiştirmek uyumluluğu garanti etmez. Paket yöneticisi tedarik zinciri denetimlerini koruyun ve sürüme özgü istisnaları inceleyin. Etkilenen çalışma zamanı, tarayıcı ve CLI yolları için denetimleri çalıştırın.

Çalışma alanı, `pnpm-workspace.yaml` içinde tanımlanan yükseltilmiş (hoisted) pnpm düzenini kullanır. Bu düzen, KB çıkarma araç zinciri için standart `bundledDependencies` arşivlerini etkinleştirir: `ts-morph` ve bağımlılık ağacı test edilmiş kilit dosyasından paketlenir. Bu sayede düzeltilmiş glob uygulaması yayımlanan pakette korunur. Tüketiciler kendi kurulum düzenlerini seçer ve Omnitron'un çalışma alanı geçersiz kılmalarına ihtiyaç duymaz. Çalışma alanı düzenini değiştirirken `pnpm install --frozen-lockfile` ile yeniden kurulum yapın; yerel bir paket yöneticisi yapılandırması izlenen düzeni geçersiz kılmamalıdır.

Çalışma alanı, yerel (native) TypeScript 7 derleyicisini `@typescript/native` olarak ve güncel uyumlu Compiler API'sini `@typescript/typescript6` npm takma adı üzerinden `typescript` olarak kurar. `tsc` yerel derleyiciyi; ESLint ve API tabanlı araçlar ise uyumluluk paketini kullanır. Her ikisi de geliştirme aracıdır, uygulamalar için çalışma zamanı gereksinimi değildir.

`pnpm check:packages` her herkese açık çalışma alanını paketler ve bildirilen tüm dışa aktarımların, tiplerin ve komut giriş noktalarının arşivde bulunduğunu doğrular. CI bunu derlemeden sonra çalıştırır. Arşivleri üç bağımsız kurulumda test etmek için `--install-consumer /absolute/new/directory` ekleyin. CLI çalışma zamanı ve Lumen'in her biri olağan `npm install` kullanır. Tam SDK ise temiz bir kilit dosyasından `npm ci` ile kurulur. Her kurulum arşivleri doğrular ve üretim bağımlılıklarını denetler (audit). Sürüm hazırlığı bu denetimi ve TypeScript çıkarma ile bir SQLite günlük yazma/okuma işlemi dahil olmak üzere herkese açık çalışma zamanı denetimlerini gerektirir. Erişilemeyen bir denetim veya bildirilen bir güvenlik açığı hazırlığı başarısız kılar; temiz bir çalışma alanı denetimi bu tüketici denetiminin yerini tutamaz.

Bir kütüphane bir geliştirme bağımlılığını gömdüğünde, tam adını `package.json#tsup.noExternal` içinde listeleyin ve bu listeyi tsup derlemesinde kullanın. Kaynak denetimi bu derleme girdisini kabul eder; arşiv denetimi ise tüketicinin makinesinde hâlâ o paketi gerektirecek bir JavaScript içe aktarımını veya tip bildirimini reddeder.

Netron React hem ESM hem de CommonJS bildirimleri sağlar. Test paketi, CommonJS giriş koşulları için Node.js 22.12+ yerel `require(esm)` desteğini kullanır. Tüketici uygulamalarını aynı paket yapıtlarına (artifacts) karşı doğrulayın ve Titan'ın uygulama başına tek bir örneğe çözümlendiğinden emin olun. Geri alma için önceki kilit dosyasını, yapıtları ve durum anlık görüntüsünü koruyun. Eski bir çalışma zamanını sabitleyen değişmez (immutable) bir deney, yükseltilmiş bir ortam için ayrı bir kayıt gerektirir; kayıtlı özetlerini (hash) değiştirmek deneyi yeniden üretmek yerine değiştirir.

Omnitron çalışma alanı, kök manifestinde Xec'i sabitler. Paket manifestleri ve commit edilen kilit dosyası her bağımlılığı ve bütünlüğünü tanımlar. Çalışma alanı yapılandırması geçersiz kılmaları ve yamaları bildirir. `vendor/` altında kayıtlı arşivler dahil olmak üzere daha eski derlemeleri yeniden üretirken etiketlenmiş sürümü kontrol edin. Bu girdileri güncellerken bağımlılık ve paket-tüketici denetimlerini çalıştırın; Omnitron'a ikinci bir SSH aktarımı eklemeyin.

Omnitron 0.4.13'ten itibaren yedek kurtarma, Xec Core 0.13.2 yürütme sahipliği (execution-ownership) sözleşmesini gerektirir. Sürüm hazırlığı, sürümleri değiştirmeden veya derlemeyi başlatmadan önce hem bildirilen uygulama bağımlılığını hem de kurulu paketi denetler. Yerel yalıtılmış derlemeler bu denetimi dondurulmuş (frozen) kurulumdan sonra yineler. Bu sözleşmeyi güncellerken, hazırlıktan önce gerekli Xec paketini yayımlayın ve kilit dosyasını güncelleyin; eksik bir sözleşme açıkça başarısız olur. Mevcut mühürlü arşivler yeniden derlenmeden hâlâ incelenebilir veya yayımlanabilir. Depo sürücüsü sabitlenmiş yayımlanmış CLI olmaya devam eder; yerel olarak derlenmiş bir Xec ikili dosyası, zorunlu bir yayımlanmış çalışma zamanı sözleşmesinin yerini tutmaz.

Omnitron kaynağına karşı geliştirme yapan bir tüketici, tek bir çalışma kopyasına göreli `link:` bağımlılıkları kullanabilir. Manifestlerini ve çalışma alanı geçersiz kılmalarını uyumlu tutun. Sürüm derleyicisi bu düzeni temiz Git klonlarıyla yeniden üretir ve her çerçeve bağlantısının seçilen klona çözümlendiğini denetler. pnpm 12 kilit dosyaları, araçlar ve uygulama paketleri için ayrı YAML belgeleri içerir; sürüm araçları bu belgeler genelinde uygulama içe aktarıcı grafiğini okur.

## Dokümantasyon üzerinde çalışma {#work-on-the-documentation}

Web sitesini seçtiğiniz bir dizine klonlayın. Yayımlanmış işleyicisiyle siteyi kurmak, önizlemek veya derlemek için bir Omni çalışma kopyası gerekmez:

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

Üretim derlemesi bozuk sayfa bağlantılarını ve çapaları reddeder. Aramayı `pnpm serve` ile bir üretim derlemesine karşı test edin; yerel arama dizini derleme sırasında oluşturulur.

Kaynak envanteri denetimleri ek olarak `src/data/api-index.json` içinde kayıtlı Omni kaynak revizyonunu gerektirir. Yalnızca düz metin içeren bir değişiklik için aşağıdaki komutlar o revizyonda ayrı bir kaynak çalışma kopyası oluşturur. Bunları web sitesi kök dizininden çalıştırın ve `OMNI_SOURCE_DIR` için kullanılmayan bir hedef seçin; web sitesiyle aynı üst dizini paylaşması gerekmez:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Bu envanter denetimleri Omni çalışma zamanını kurmayı veya derlemeyi gerektirmez. Mevcut bir kaynak çalışma kopyası için `OMNI_SOURCE_DIR` değişkenini mutlak yoluna ayarlayın ve web sitesi kök dizininden `pnpm check:source "$OMNI_SOURCE_DIR"` çalıştırmadan önce `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` ile commit'ini doğrulayın.

Bu denetimler envanterleri, CLI komutlarını, paket alt yollarını, varsayılanları, servis adlarını ve katalog kapsamını kaynakla karşılaştırır. Ayrıca oluşturulan API dizinini o çalışma kopyasının tam commit'ine karşı doğrularlar. Her dokümantasyon örneğinin çalıştığını kanıtlamazlar; değiştirdiğiniz örnekleri çalıştırın.

Daha yeni herkese açık API'leri dokümante ederken `OMNI_SOURCE_DIR` değişkenini bu değişiklikleri içeren temiz, commit edilmiş platform çalışma kopyasına ayarlayın. Web sitesi kök dizininden `pnpm docs:api "$OMNI_SOURCE_DIR"` çalıştırın ve oluşturulan dizini kılavuz değişiklikleriyle birlikte inceleyin. Web sitesini push etmeden önce tam olarak o Omni commit'ini push edin: CI dokümantasyonu doğrulamadan önce onu checkout eder ve bildirim bağlantıları ona işaret eder. Yayımlanmamış bir kaynak revizyonu checkout sırasında `upload-pack: not our ref` hatasıyla başarısız olur; incelenen kaynağı push edin ve sabitlemeyi değiştirmeden denetimi yeniden çalıştırın. Site işleyicisi ve canlı örnekler hâlâ web sitesi kilit dosyasındaki yayımlanmış Lumen ve Prism sürümlerini kullanır.

## Yararlı bir sayfa yazma {#write-a-useful-page}

Önce sonucu ve önkoşulları belirtin. Çalıştırılabilir örnekler için tam dosya adlarını kullanın ve alıntı parçalarını alıntı olarak etiketleyin. Okuyucuyu etkilediği yerlerde yapılandırma varsayılanlarını, hataları, yaşam döngüsü davranışını ve bir sonraki operasyonel adımı açıklayın.

- Cümle düzeni (sentence case), açık kod dilleri ve göreli bağlantılar kullanın.
- Üçüncü taraf referanslarını gerçek bağımlılıklarla veya entegrasyonlarla ilgili tutun.
- Tarafsız örnek adları ve ayrılmış örnek alan adları kullanın.
- Yeni bir çalışma kopyasının çözümleyebileceği herkese açık kaynak yollarına bağlantı verin.
- Önerileri **Design RFC** olarak işaretleyin ve bunları yayımlanmış API'lerden ayırt edin.
- Okuyucuların keşfedebilmesi için sayfayı `src/data/sidebars.json` dosyasına ekleyin.

## Kodu değiştirme {#change-the-code}

Paketin mevcut kurallarını ve depo talimatlarını izleyin. Yeniden düzenleme (refactoring) sırasında, yerini yenisine bırakan uygulamaları, takma adları ve bunların çağırıcılarını aynı değişiklik içinde kaldırın. Herkese açık dışa aktarımları, testleri ve dokümantasyonu birlikte güncelleyin ve herkese açık sözleşme değiştiğinde geçişi belgeleyin. Bir hata düzeltmesi için, başarısız olan davranışı sınayan bir regresyon testi ekleyin.

Yalnızca tip içeren içe aktarımları açık tutun ve göreli ESM içe aktarımları için `.js` uzantılarını kullanın. Deponun lint ve biçimlendirme yapılandırmasını kullanın.

## Değişiklik gönderme {#submit-a-change}

Değişiklik yaptığınız depoda odaklı bir pull request açın. Sorunu, ortaya çıkan davranışı ve fiilen çalıştırdığınız denetimleri açıklayın. Kodun ve kılavuzun birlikte değişmesi gerektiğinde ilgili dokümantasyon PR'ını bağlayın.

`fix(titan-cache): invalidate tagged entries` veya `docs(netron): explain HTTP startup` gibi açıklayıcı bir conventional commit başlığı kullanın.

## Sürüm süreci {#release-process}

Depo, betik motoru olarak Xec'i kullanır. Depoda kayıtlı tarifleri,
`pnpm install --frozen-lockfile` tarafından kurulan sabitlenmiş CLI aracılığıyla çalıştırın; `pnpm release`,
`pnpm exec xec release` ile aynı giriş noktasıdır. Geçici bir yayınlayıcıya veya kişisel
kabuk kurulumuna gerek yoktur.

Uygulamalar `.xec/commands/` altında yer alır: `release`, `release-build`,
`check-packages`, `reproduce` ve `update`. Seçeneklerini, argümanlarını
ve güncelleme alt komutlarını doğrudan Xec ile kaydederler; ikinci bir argüman ayrıştırıcı veya alternatif
bir sürüm betiği yoktur. `pnpm exec xec release --help`,
`pnpm exec xec update --help` veya belirli bir alt komutun `--help` çıktısını kullanın. Bilinmeyen seçenekler,
fazla argümanlar ve çakışan sürüm işlemleri, işlem başlamadan önce hata verir.

Temiz bir `main` dalından kullanılmamış kararlı bir `VERSION` seçin ve değişiklikleri
`CHANGELOG.md` içindeki `## [Unreleased]` başlığı altına kaydedin. Paket envanterini ve planı inceleyin.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Deneme çalıştırması, sürümü rezerve etmeden uzak etiket ve paket kullanılabilirliğini kontrol eder.
Tam bir sürüm için yetkili yayınlayıcı, operatör makinesinde bir sonraki
komutu çalıştırır. **Bu işlem kaynak kodu ve bir etiketi gönderir, paketleri
yayınlar ve GitHub sürümünü oluşturur.** Çalışan servislere dokunmaz.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship`, GitHub üzerinde Linux hazırlığını ister ve tam olarak ilgili commit üzerindeki
zorunlu kaynak CI işlerini bekler. Yerel yayınlayıcı yükleme yapabilmeden önce Xec,
mühürlenmiş yığını ve etiketi doğrular. Nihai `complete: true`
makbuzu; arşiv, sürüm, Git revizyonu ve sürüm notu kontrollerinin ardından gelir.
`--published`, yerel arşivlerden bağımsız olarak herkese açık kayıt defteri meta verilerini
GitHub etiketi ve envanteriyle karşılaştırır.

### Yerel olarak hazırlama {#prepare-a-release-locally}

Ayrı bir yerel hazırlık ve daha sonra yapılacak yayınlama için tam kaynak
commit ile başlayın.

```sh
pnpm exec xec release <version> --prepare
```

Bu komut; senkronize edilmiş herkese açık sürümleri commit eder, yalıtılmış bir kaynak dışa aktarımında
paket arşivlerini derleyip kontrol eder ve tüketici kabulünün ardından yerel bir açıklamalı etiket
oluşturur. Yayınlama işlemi bu kabul edilen arşivleri kullanır. Bağımsız derleme
karşılaştırması, CI ve yerel geçiş/geri alma işlemleri aşağıdaki ayrı çalışma zamanı
nitelendirme sürecine aittir; npm yayını bu nitelendirmeyi gerektirmez veya
bir kurulumu etkinleştirmez.

Üretici, çalışma zamanını bir kez derler ve dondurur. Xec her herkese açık paketi
bir kez paketler, tam kaynak köken bilgisini ekler, doğrular ve tüketici kabulünden önce
ortaya çıkan değişmez yığını saklar. Tüketici kontrolleri aynı arşiv baytlarını okur;
hiçbir zaman yerine yeni bir paket üretmez. Bu sözleşme yayınlanmış
Xec Ops gerektirir. Omnitron 0.4.39 için çalışma alanı ve CLI, uyumlu Xec
paketlerini `^0.13.10` sürümüne sabitler. Depoda kayıtlı kilit dosyasını koruyun.

Kabul başarısız olursa, aynı temiz commit ve girdilerle `--prepare` adımını tekrarlayın.
Xec `producer.json` dosyasını ve her arşivi doğrular, ardından yalnızca kaynak kodundan oluşan
yeni bir anlık görüntüde kabul testlerini çalıştırır. Doğrulama araçlarını kurar ancak üreticiyi
yeniden derlemez. Nihai `release.json` yalnızca kabul ve temizlik
başarıyla tamamlandıktan sonra yazılır. Değişmiş bir girdi veya hasarlı bir arşiv, sessizce yeni bir derleme
başlatan bir önbellek ıskalaması değil, açık bir reddetme nedenidir.

Çalışma zamanı nitelendirmesi, kabul edilen ilk derlemeyi doğrular ve temiz bir checkout ile
dondurulmuş bir kurulum üzerinden bir derleme daha gerçekleştirir. Dolayısıyla hazırlık ve çalışma zamanı
nitelendirmesi toplamda iki bağımsız temiz derleme kullanır. Her ikisi de derleme önbelleği okumaları
devre dışı bırakılmış şekilde aynı commit, Node sürümü,
platform, mimari, sabitlenmiş pnpm ve derleme politikasını kullanır. Ortam üzerine yazılmak yerine açıkça
değiştirilir: gerekli sistem/araç/önbellek ayarları ve herkese açık Vite girdileri seçilir; daemon yetkisi
ve çevredeki Turbo kimlik bilgileri hariç tutulur. Makbuzlar; kimlik bilgisi değerlerini kaydetmeden
ortam ve yapılandırma özetlerini, dondurulmuş kilit dosyasını ve kurulu Xec sürücü kapanışını birbirine bağlar.
`NODE_OPTIONS` kaynak ve tanılama sınırlarını ayarlayabilir, ancak üreticinin içine harici yükleyiciler
enjekte edemez. Her iki üretici de yerel yan etki önbelleklerini geri yüklemeden depoda kayıtlı
pnpm politikası altında bekleyen bağımlılık derlemelerini çalıştırır. Mühürlenmiş çalışma zamanı, Console
ve normalize edilmiş paket arşivleri eşleşmelidir. Eksik, değişmiş veya uyumsuz
hazırlık kanıtları nitelendirmeyi durdurur.
CI ve yerel işler yine kendi hedefe özel derlemelerini gerçekleştirir. Bağımsız
`pnpm check:reproducibility` kapısı, herhangi bir hazırlık sağlanmadığında iki temiz derleme
gerçekleştirir.

Her çalışma alanı derlemesi içinde `pnpm build`, tek bir Turbo grafiğinde `build` ve `build:titan`
hedeflerini ister; böylece paylaşılan ön koşullar bir kez çalışırken bildirilen sıralamaları
korunmaya devam eder. Tam çalışma alanı test işi, `TURBO_FORCE=true` ile `pnpm test:ci --only`
çalıştırmadan önce bu derlemeyi tamamlar: her normal paket testi önbelleğe alınmış sonuçları
geri yüklemeden yürütülür ve derleme ön koşulları zaten hazırdır.
Olağan geliştirici komutu `pnpm test:ci` ise ön koşulları derlemeye devam eder. Bu
değişiklikler mükerrer işi ortadan kaldırır; geçen sürüm süresi tamamlanan
yerel ve uzak çalıştırmalara bağlıdır.

CI yeniden üretilebilirlik işi, sabitlenmiş Xec motorunu çağıran `pnpm check:reproducibility`
komutunu çalıştırmadan önce aynı dondurulmuş çalışma alanını kurar. Temiz bir runner,
global olarak kurulmuş bir Xec'e veya başka bir işin derleme çıktısına bağımlı değildir.

Yönetilen bir kurulumun geçişi için çalışma zamanı nitelendirmesini çalıştırın:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` yalnızca CI için tam kaynak dalını gönderir; Git yayını ayrı olarak
yönetiliyorsa bu bayrağı atlayın. Bağımsız derleme karşılaştırması, CI ve yerel
geçiş/geri alma işlemleri eşzamanlı çalışır. `.xec/release-policy.mjs`, CI
yürütücüsünü ve tam Node sürümlerini seçer. Bu depo GitHub Actions kullanır; uygulama
dağıtımı GitHub gerektirmez.

Nitelendirme; her sonucu aday commit'e, önceki backend'e, politikaya ve
derleme Node sürümüne bağlar. Yapılandırılmış tüm CI işlerinin yanı sıra yapılandırılmış her Node
sürümü üzerinde yerel geçiş ve geri alma işlemlerinin tamamlanmasını zorunlu kılar. Bu kontroller çalışma zamanı
güncellemelerine onay verir; yalnızca npm kabulü bunları karşılamaz. Kaybolan bir iş akışı tetikleme yanıtı,
kaydedilen niyet üzerinden uzlaştırılır; komutu tekrarlamak mükerrer bir tetikleme göndermez.
Başarısız olan yerel bir çalıştırma başarısız kalır. GitHub çalıştırmasını açıkça yeniden denemeden önce
inceleyin; nitelendirme devam ettirildiğinde Xec yeni denemeyi gözlemler.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Hazırlık kanıtları
`.release-artifacts/qualification/<commit>/preparation/` altında saklanır: çalışma zamanının `BUILD.json`
dosyası üretimi kaydederken, `PREPARATION.json`, `sdk/` ve `sdk-inventory.json`
yalnızca Xec kabul edilen yığını mühürledikten sonra kesinleştirilir. Tek başına `BUILD.json`,
tüketici kabulü veya yayınlama yetkisi değildir. Nitelendirme dizini her aşamanın kanıtlarıyla birlikte
`qualification.json` dosyasını, ayrıca kabul edilen bağımsız derlemenin `QUALIFICATION.json`
dosyasını, çalışma zamanını ve SDK arşivlerini saklar. Kaldığı yerden devam edildiğinde tamamlanmış
aşamalar yeniden doğrulanır ve tekrar kullanılır. Kısmi bir derleme dizini tamamlanmış bir
makbuz değildir. `--qualify` bayrağını tekrarlamak bu çalışma zamanı nitelendirmesini devam ettirir;
paketleri yayınlamaz.

`pnpm exec xec release <version> --status`, derlemeler, iş akışı tetiklemeleri veya makbuz
değişiklikleri olmadan kabul edilen npm arşivlerini ve yayınlama makbuzlarını kontrol eder.
Çalışma zamanı etkinleştirme hazırlığını değil, yayınlama hazırlığını raporlar.

Yerel CI, test edilen gerçek Linux çalışma zamanlarını saklar. Xec bunları indirir;
kaynaklarını, çalıştırmalarını, denemelerini, arşiv sağlama toplamlarını ve çalışma zamanı özetlerini doğrular
ve Omnitron'un arşiv doğrulayıcısıyla çıkarır. Harici bir derleme birimi kullanmak için
sürüm checkout'unu, geçici dizini ve paket yöneticisi önbelleklerini o birime koyun.
Unix'te Xec, `.release-artifacts` ve sürüm dizininin, sürüm operatörünün sahip olduğu
ve `0700` moduna sahip gerçek dizinler olmasını gerektirir. İşlemi, `origin` uzak deposu
proje deposunu gösterecek şekilde bu checkout üzerinden tamamlayın.

Paket hazırlığı; CLI ile Netron React'ı birlikte, eksiksiz herkese açık SDK'yı
ve tek başına Lumen'i sınar. Lumen'in SSR, MCP ve tarayıcı kontrolleri kurulu paketi
ve isteğe bağlı bağımlılıklarını kullanır. `.release-artifacts/<version>/<commit>/` altındaki
`release.json` dosyasını, SHA-512 özetlerini ve `NOTES.md` dosyasını inceleyin.

Mühürlenmiş yığını yayınlayın:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

Yayınlama işlemi; kabul edilen arşiv envanterini, kanonik üretici ve
kabul makbuzlarını, kaynak commit'i, tarifi, politikayı ve bağımlılık kilit dosyasını doğrular. Eksik
kabul, tamamlanmamış temizlik veya değişmiş kanıtlar yayınlamayı engeller.
Derlemeleri, tüketici kontrollerini veya çalışma zamanı ağacı karma hesaplamalarını tekrarlamaz;
yayınlama süreci, kaydedilen üreticiden farklı bir Node sürümü veya ortam kullanabilir.

Mühürlenmiş arşivleri yalnızca yönetilen yayınlayıcı yükleyebilir. GitHub
iş akışı bağımlılıkları anonim olarak indirir ve yayınlama yapamaz. Yerel
operatör, ayrı olarak hazırlanmış bir yığın için bile `main` üzerindeki tam revizyonun
başarılı kaynak CI gönderimine ihtiyaç duyar.

### Kayıt defteri erişimi ve kurtarma {#browser-approval-for-a-package-batch}

Orijinal sürüm commit'ini, açıklamalı etiketi (annotated tag) ve `.release-artifacts/`
dizinini koruyun. Geriye ne kaldığını belirlemek için `pnpm exec xec release "$VERSION" --status`
komutunu kullanın.

| Gözlem | Sonraki adım |
| --- | --- |
| `waiting-for-preparation` | Kayıtlı GitHub isteğini bulmak için orijinal `--ship --managed-registry` komutunu aynı commit üzerinde tekrarlayın. |
| `awaiting-acceptance` | Yerel bir hazırlık için `--prepare` adımını tekrarlayın. Xec mühürlü arşivleri yeniden kullanır. |
| `prepared` | `--finish --managed-registry` kullanın. Xec etiketi push'lamadan önce tüm grubu kontrol eder. |
| `partial-publication` | Orijinal yükleme makbuzlarını kontrol edin. Herhangi bir belirsizliği giderdikten sonra tam uzak etiketle `--resume --managed-registry` kullanın. |
| `registry-receipts-complete` | `--published` ile doğrulayın. GitHub sürümü eksikse ayrıca kurtarın. |

Sonucu belirsiz bir yükleme halihazırda başarıyla tamamlanmış olabilir. Devam
etmeden önce saklanan sürümü kayıt defteri operatörüyle doğrulayın. Günlüğü
(journal) bozulmadan koruyun. İkinci bir yükleme, test amacıyla güvenli değildir.

Eksik bir GitHub sürümünü kurtarmak için `CHECKOUT` değişkenini, orijinal
arşivleri, notları ve makbuzlarıyla birlikte orijinal etiketin temiz bir
checkout kök dizinine ayarlayın. Mevcut sürücü etiketi ve indirilen arşivleri
doğrular ve GitHub sürümünü oluşturabilir. Paket yükleyemez veya mevcut bir
sürümü değiştiremez.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Gönderilmemiş bir taslağı düzeltme {#correct-an-unsubmitted-draft}

Yerel hazırlıktan sonra doğrulama aşamasında bir hata bulunursa, hazırlanan
commit'i orijinal arşivleriyle birlikte aynı deponun temiz bir checkout'unda
koruyun. Düzeltmeyi `main` üzerinde commit'leyin, ardından `main` üzerinden
`pnpm exec xec release <version> --supersede <old-checkout>` komutunu
çalıştırın. Xec eski mühürlü yapıları doğrular, herhangi bir yayın günlüğünü
veya uzak etiketi reddeder ve eski yerel etiketi compare-and-swap ile kaldırmadan
önce açıklamalı nesneyi `refs/release-attempts/` altında korur. Hiçbir zaman
bir npm sürümünü veya uzak referansı değiştirmez. Ardından yeni commit üzerinde
hazırlığı tekrarlayın. Halihazırda gönderilmiş bir sürüm tam olarak aynı
baytlarla devam etmeli veya yeni bir sürüm kullanmalıdır.

### Yönetilen denetleyici güncellemeleri {#managed-controller-updates}

Xec, güncellemeyi Omnitron'un mevcut yaşam döngüsü API'si üzerinden koordine
eder. Arka plan servisi (daemon); rol kontrollerine, değişmez çalışma zamanı
sabitlemelerine, işlem kilitlerine, ilerlemeye ve geri alma (rollback)
mekanizmasına sahiptir. Xec, SSH üzerinden servisleri durdurmaz veya başka bir
süreç sahibi (process owner) uygulamaz.

Doğrulanmış checkout üzerinden seçili kayıtlı uzak düğümleri hazırlayın:

```sh
pnpm exec xec update plan <candidate-commit> --node test-controller --node production-controller
```

Tarif (recipe), korunan yerel çalışma zamanlarını içe aktarır, eşleşen
varyantları aşamalandırır (stage) ve kalıcı Omnitron planını döndürür. Bunları
etkinleştirmez. Uygulamadan önce bu planı ve etkisini gözden geçirin:

```sh
pnpm exec xec update apply <plan-id>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Engellenmiş veya belirsiz bir işlem makbuzunu korur ve denetleyicinin gerekçesiyle
birlikte sıfırdan farklı bir çıkış durumu döndürür. Geçiş (migration)
uyumsuzluğu ayrı bir veritabanı geçişi gerektirir; tarif bu reddi atlamaz.

Bilinen bir planlama isteğini yeniden kullanmak için `--request-id <uuid>`
kullanın. Kaybolan bir etkinleştirme yanıtından sonra bu kimliği inceleyin veya
uzlaştırın; etkinleştirmeyi asla körü körüne yeniden yürütmeyin. Başka bir
derleyiciden halihazırda doğrulanmış bir çalışma zamanı `--runtime <directory>`
ile sağlanabilir. `--cli <executable>` filo denetleyici CLI'sını seçer.

Tamamlanmış bir yerel geliştirme grubu için yerel local-sync komutunu kullanın:

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
```

Hazırlık aşaması; denetim (supervision), Console ve tam yerel yığın (stack)
seçimlerinin bir incelemesini döndürür. Özeti (digest) uygulamak bu uygulamaları
yeniden başlatabilir; önce kapsamı ve kurtarma sınırlamalarını gözden geçirin.
Kesintiden sonra durumu inceleyin. Aday zaten incelenen durumu sunuyorsa
`local-sync --review <sha256> --reconcile` kullanın; bu, hiçbir şeyi yeniden
başlatmadan tam kabulü gözlemler. Gerektiğinde `local-sync --review <sha256> --rollback`
ile geri yükleme talep edin. Süresi dolmuş bir kabul gözlemi doğrulanmamış
olarak kalır ve tek başına başka bir yeniden başlatmaya yetki vermez. Gruplar
arasında doğrulanmış derlemeleri korumak için `OMNITRON_DEV_CACHE` ayarlayın
veya `--cache-dir` kullanın. Durum, uzlaştırma ve kurtarma işlemleri korunan
kanıtları yeniden kullanır ve yeni bir derleme başlatmaz.

Yalnızca arka uç (backend) geçişi için aşağıdaki ayrı komutlar yürütme sahibini
(execution owner) korur. Xec, kabul kontrollerinin gereksinimleri anlayabilmesi
için mühürlü adayın kendi Node ve CLI'sını çalıştırır; `--cli` bu yerel
kontrol/uygulama işlemleri için daha eski bir CLI'nın yerini alamaz:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Bu komutlar yürütme sahibini korur. Gerekli bir sahip, koruyucu (guardian) veya
şema geçişi Omnitron tarafından raporlanır ve kendi incelenmiş planını izlemelidir;
asla sessizce bir arka uç güncellemesinin içine katılmaz. Dağıtım yapılandırması
gerektirdiğinde Console konteynerini güncellemek de ayrı bir servis işlemidir.

CI provası, sürümü bir loopback kayıt defterine karşı gerçek Xec CLI üzerinden
yürütür. Kısmi yayınlama, gecikmeli görünürlük, çakışan özetler (digest) ve
tam Git referanslarını kapsar. Doğrulama testleri başarısız ve atlanan işleri,
kaybolan dağıtım yanıtlarını, devam ettirilen derlemeleri ve eksik kanıtları
kapsar. Güncelleme testleri, planlamanın bir arka ucu etkinleştiremediğini ve
belirsiz etkinleştirmenin tekrarlanmadığını doğrular.

## Sorun bildirme {#report-a-problem}

Bir [kaynak sorun kaydında](https://github.com/omnitron-dev/omni/issues/new)
paket sürümlerini, Node.js sürümünü, işletim sistemini, beklenen davranışı,
gözlemlenen davranışı ve en küçük yeniden üretim örneğini paylaşın.
Dokümantasyon sorunlarını
[web sitesi deposunda](https://github.com/omnitron-dev/website/issues/new)
bildirin. Güvenlik bildirimleri için [güvenlik politikasını](./security.md)
izleyin.

Katkılar projenin MIT lisansını kullanır.
