---
sidebar_position: 1
id: "tr/community/contributing"
slug: "/tr/docs/community/contributing"
title: "Katkıda Bulunma"
description: "Kaynak veya dokümantasyon deposunu kurun ve odaklanmış bir değişikliği doğrulayın."
locale: "tr"
canonicalId: "community/contributing"
canonicalSha256: "6a72f5993480029a"
---

# Katkıda Bulunma {#contributing}

Omnitron iki herkese açık depo sürdürür:

| Depo | İçerik |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Çalışma zamanı, paketler, denetleyici (supervisor), CLI ve web konsolu |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Bu dokümantasyon sitesi |

Her deponun kendi paket bildirimi (manifest) ve kilit dosyası (lockfile) vardır. Konumlarını
birbirinden bağımsız olarak seçin. Dokümantasyon kaynak kontrolleri, ayrı olarak edinilmiş
bir Omni çalışma kopyasının yolunu açık bir argüman olarak alır; web sitesi bunu bir
üst dizinden otomatik olarak keşfetmez. Aşağıdaki örnek mutlak yolları kendi yollarınızla değiştirin.

## Çalışma Zamanı Üzerinde Çalışma {#work-on-the-runtime}

Derlediğiniz paketler için [çalışma zamanı gereksinimlerini](../getting-started/installation.md#prerequisites) ve çalışma alanı `package.json` dosyasında bildirilen pnpm sürümünü kullanın.
Harici servisleri kullanan testler için Docker gereklidir. Kurulumdan önce [paket erişimini kontrol edin](../getting-started/package-registry.md#access). Proje, platform paketlerini ve üçüncü taraf bağımlılıkları Omnitron kayıt defteri üzerinden yönlendirir. Olağan kurulumlar için hesap gerekmez.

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

Omnitron'un `pnpm -F @omnitron-dev/omnitron typecheck` komutu Node.js
uygulamasını ve her sunucu testini kontrol eder. `typecheck:tests` ise ikinci kontrolü
tek başına çalıştırır. Sunucu fixture'ları, Vitest tarafından kullanılan modül çözümlemesiyle
birlikte arka ucun katı ayarlarını korur. `pnpm -F @omnitron/console typecheck` komutu
tarayıcı uygulamasını ve tüm Console testlerini aynı Prism ve
tarayıcı sözleşmelerine göre kontrol eder. Bu komutlar çalışma alanının CI typecheck işinde çalışır.
Başarıyla yürütülen bir test, mevcut genel (public) tiplerini de sağlamalıdır;
eski fixture alanlarını veya eksik kanıtları tür dönüştürmelerinin (cast) arkasına gizlemeyin.

Test yollarını doğrudan pnpm betiklerine iletin, örneğin:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Kök dizindeki `pnpm test` komutu çalışma alanı test paketini çalıştırır. `pnpm test:ci` özel bir
Compose projesi başlatır, bu test paketini çalıştırır ve başarı ya da başarısızlık durumunda test
kaynaklarını kaldırır. CI, odaklanmış sürüm ve güvenlik kapılarına (gate) ek olarak tüm test paketini
çalıştırır; odaklanmış bir kapıdan geçmek tam çalıştırmanın yerini tutmaz. Tekrarlanan
yerel testler için bunun yerine `pnpm test:up` ve `pnpm test:down` komutlarını kullanın. Redis destekli
test paketleri CI'da da gerçek test altyapısını kullanır. `USE_MOCK_REDIS=true`, yalnızca
birim testlere yönelik açık bir moddur; erişilemeyen Redis bu modu sessizce seçmez. Birim,
entegrasyon ve çalışma zamanları arası testler arasındaki farklar için [Test Etme](../testing/index.md) bölümünü okuyun.

## Bağımlılıkları Birlikte Güncelleme {#update-dependencies-together}

Çalışan bir dağıtımı değiştirmeden önce bildirimleri ve kilit dosyasını izole edilmiş bir çalışma kopyasında
güncelleyin, ardından derleyin ve test edin. `package.json` içinde sabitlenmiş paket yöneticisi
sürümünü kullanın; daha eski bir pnpm sürümü, pnpm 12 tarafından üretilen her kilit dosyasını okuyamaz.
Çalışma alanı; çözümleme kurallarını, yamaları ve açık yaşam döngüsü betiği (lifecycle-script)
izinlerini `pnpm-workspace.yaml` dosyasında tutar.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Ana sürüm geçişlerini ve eş bağımlılık (peer) aralıklarını gözden geçirin. Ana sürüm atlayan
geçişli (transitive) bir güvenlik geçersiz kılması (override), tüketen gerçek API için uyumluluk kontrolleri
gerektirir; yalnızca çözümlemesini değiştirmek uyumluluk sağlamaz. Paket yöneticisi
tedarik zinciri kontrollerini koruyun ve sürüme özgü istisnaları inceleyin. Etkilenen
çalışma zamanı, tarayıcı ve CLI yolları için kontrolleri çalıştırın.

Çalışma alanı, `pnpm-workspace.yaml` içinde bildirilen düzleştirilmiş (hoisted) pnpm yerleşimini kullanır
(`package.json` içinde pnpm `12.31.0` sürümünü sabitler; isteğe bağlı Bun uyumluluğu için
kök `workspaces` ve `overrides` alanlarını içerir).
KB çıkarma araç zinciri için standart `bundledDependencies` arşivlerini etkinleştirir:
`ts-morph` ve bağımlılık ağacı test edilmiş kilit dosyasından paketlenir. Bu sayede
düzeltilmiş glob uygulaması yayınlanan pakette korunur. Tüketiciler kendi kurulum yerleşimlerini
seçer ve Omnitron'un çalışma alanı geçersiz kılmalarına ihtiyaç duymaz. Çalışma alanı yerleşimini
değiştirirken `pnpm install --frozen-lockfile` ile yeniden kurulum yapın; yerel bir
paket yöneticisi yapılandırması takip edilen yerleşimi geçersiz kılmamalıdır.

Çalışma alanı, yerel TypeScript 7 derleyicisini `@typescript/native` olarak
ve güncel uyumlu Compiler API'yi `@typescript/typescript6` npm takma adı üzerinden
`typescript` olarak kurar. `tsc` yerel derleyiciyi; ESLint ve
API tabanlı araçlar ise uyumluluk paketini kullanır. Her ikisi de geliştirme araçlarıdır;
uygulamalar için çalışma zamanı gereksinimi değildir.

`pnpm check:packages` her herkese açık çalışma alanını paketler ve bildirilen tüm
dışa aktarımların (export), tiplerin, bağımsız kaynak haritalarının (source map) ve komut giriş noktalarının
arşivde bulunduğunu doğrular (`pnpm exec xec check-packages --archives <inventory.json>` önceden
paketlenmiş bir sürüm envanterini yeniden paketlemeden doğrular). CI bunu derlemeden sonra
çalıştırır. Arşivleri üç bağımsız kurulumda test etmek için `--install-consumer /absolute/new/directory`
ekleyin. CLI çalışma zamanı ve Lumen'in her biri olağan `npm install` kullanır.
Tam SDK ise temiz bir kilit dosyasından `npm ci` ile kurulur.
Her kurulum arşivleri doğrular ve üretim bağımlılıklarını denetler.
Sürüm hazırlığı, bu denetimi ve TypeScript çıkarımı ile SQLite günlük (journal) yazma/okuma
dahil genel çalışma zamanı kontrollerini gerektirir. Erişilemeyen bir denetim veya
bildirilen bir güvenlik açığı hazırlığı başarısız kılar; temiz bir çalışma alanı denetimi bu tüketici kontrolünün yerini tutamaz.

Bir kütüphane bir geliştirme bağımlılığını gömdüğünde, tam adını
`package.json#tsup.noExternal` içinde listeleyin ve bu listeyi tsup derlemesinde kullanın. Kaynak
kontrolü bu derleme girdisini kabul eder; arşiv kontrolü ise tüketicinin makinesinde paketi hala
gerektirecek bir JavaScript içe aktarımını veya tip bildirimini reddeder.

Netron React hem ESM hem de CommonJS bildirimleri sağlar. Test
paketi, CommonJS giriş koşulları için Node.js 22.12+ sürümünün yerel `require(esm)` desteğini kullanır.
Tüketici uygulamalarını aynı paket yapıtlarına (artifact) karşı doğrulayın ve Titan'ın
uygulama başına tek bir örneğe çözümlendiğinden emin olun. Geri alma için önceki kilit dosyasını,
yapıtları ve durum anlık görüntüsünü koruyun. Eski bir çalışma zamanını sabitleyen değişmez (immutable)
bir deney, yükseltilmiş bir ortam için ayrı bir kayıt gerektirir;
kayıtlı karmalarını (hash) değiştirmek deneyi yeniden üretmek yerine deneyi değiştirir.

Omnitron çalışma alanı kök bildiriminde Xec'i sabitler. Paket bildirimleri ve depoya işlenmiş (commit) kilit dosyası her bağımlılığı ve bütünlüğünü tanımlar. Çalışma alanı yapılandırması geçersiz kılmaları ve yamaları bildirir. Eski derlemeleri yeniden üretirken `vendor/` altında kayıtlı arşivler dahil etiketlenmiş sürümü kontrol edin. Bu girdileri güncellerken bağımlılık ve paket-tüketici kontrollerini çalıştırın; Omnitron'a ikinci bir SSH aktarımı eklemeyin.

Omnitron 0.4.13 sürümünden itibaren yedek kurtarma, Xec Core 0.13.2
yürütme sahipliği (execution-ownership) sözleşmesini gerektirir. Sürüm hazırlığı, sürümleri değiştirmeden veya
derlemeyi başlatmadan önce hem bildirilen uygulama bağımlılığını hem de kurulu paketi kontrol eder.
Yerel izole derlemeler, dondurulmuş kurulumdan sonra bu kontrolü tekrarlar.
Bu sözleşmeyi güncellerken hazırlıktan önce gerekli Xec paketini yayınlayın ve
kilit dosyasını güncelleyin; eksik bir sözleşme açıkça başarısız olur. Mevcut mühürlü arşivler yeniden derlenmeden de
incelenebilir veya yayınlanabilir. Depo sürücüsü sabitlenmiş yayınlı CLI olarak kalır;
yerel olarak derlenmiş bir Xec ikili dosyası, zorunlu bir yayınlı çalışma zamanı sözleşmesinin yerini tutamaz.

Omnitron kaynağına karşı geliştirme yapan bir tüketici, tek bir çalışma kopyasına yönelik göreli
`link:` bağımlılıkları kullanabilir. Bildirimlerini ve çalışma alanı geçersiz kılmalarını uyum içinde tutun.
Sürüm oluşturucu (release builder) bu yerleşimi temiz Git klonlarıyla yeniden üretir ve
her çerçeve bağlantısının seçilen klona çözümlendiğini kontrol eder. pnpm 12
kilit dosyaları, araçlar ve uygulama paketleri için ayrı YAML belgeleri içerir;
sürüm araçları bu belgeler genelindeki uygulama içe aktarıcı (importer) grafiğini okur.

## Dokümantasyon Üzerinde Çalışma {#work-on-the-documentation}

Web sitesini seçtiğiniz bir dizine klonlayın. Siteyi yayınlanmış işleyicisiyle (renderer)
kurmak, önizlemek veya derlemek için bir Omni çalışma kopyası gerekli değildir:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Geliştirme sunucusu yerel URL'sini yazdırır. Bir değişiklik göndermeden önce
web sitesi deposunun kök dizininden aşağıdaki kontrolleri çalıştırın:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Üretim derlemesi bozuk sayfa bağlantılarını ve çapa (anchor) bağlantılarını reddeder. Aramayı
`pnpm serve` ile bir üretim derlemesi üzerinde test edin; yerel arama dizini
derleme sırasında oluşturulur.

Kaynak envanteri kontrolleri ayrıca `src/data/api-index.json` içinde kayıtlı
Omni kaynak revizyonuna ihtiyaç duyar. Yalnızca metin içeren bir değişiklik için aşağıdaki komutlar
o revizyonda ayrı bir kaynak çalışma kopyası oluşturur. Bunları web sitesi kökünden çalıştırın ve
`OMNI_SOURCE_DIR` için kullanılmayan bir hedef seçin; web sitesiyle aynı üst dizini paylaşması gerekmez:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Bu envanter kontrolleri Omni çalışma zamanının kurulmasını veya derlenmesini gerektirmez.
Mevcut bir kaynak çalışma kopyası için, web sitesi kökünden
`pnpm check:source "$OMNI_SOURCE_DIR"` komutunu çalıştırmadan önce `OMNI_SOURCE_DIR` değişkenini
mutlak yoluna ayarlayın ve `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` ile commit'ini doğrulayın.

Bu kontroller; envanterleri, CLI komutlarını, paket alt yollarını, varsayılanları,
servis adlarını ve katalog kapsamını kaynakla karşılaştırır. Ayrıca oluşturulan
API dizinini o çalışma kopyasının tam commit'ine göre doğrularlar. Her dokümantasyon örneğinin
çalıştığını garanti etmezler; değiştirdiğiniz örnekleri bizzat çalıştırın.

Daha yeni genel API'leri belgelerken, `OMNI_SOURCE_DIR` değişkenini bu değişiklikleri içeren
temiz, commit edilmiş platform çalışma kopyasına ayarlayın. Web sitesi kökünden
`pnpm docs:api "$OMNI_SOURCE_DIR"` komutunu çalıştırın ve oluşturulan dizini kılavuz
değişiklikleriyle birlikte gözden geçirin. Web sitesini göndermeden (push) önce tam olarak o Omni commit'ini gönderin:
CI dokümantasyonu doğrulamadan önce bunu çalışma kopyası olarak çeker ve bildirim bağlantıları buna işaret eder.
Yayınlanmamış bir kaynak revizyonu çalışma kopyası alma aşamasında `upload-pack: not our ref` hatasıyla başarısız olur;
gözden geçirilen kaynağı gönderin ve sabitlemeyi değiştirmeden kontrolü yeniden çalıştırın.
Site işleyicisi ve canlı örnekler yine web sitesi kilit dosyasındaki yayınlanmış Lumen ve Prism sürümlerini kullanır.

## Yararlı Bir Sayfa Yazma {#write-a-useful-page}

Önce sonucu ve önkoşulları belirtin. Çalıştırılabilir örnekler için tam dosya adları
kullanın ve kesitleri kesit olarak etiketleyin. Okuyucuyu etkilediği noktalarda
yapılandırma varsayılanlarını, hataları, yaşam döngüsü davranışını ve bir sonraki operasyonel adımı açıklayın.

- Cümle düzeni (sentence case), açık kod dilleri ve göreli bağlantılar kullanın.
- Üçüncü taraf referansları gerçek bağımlılıklar veya entegrasyonlarla ilgili tutun.
- Tarafsız örnek adları ve ayrılmış örnek alan adları kullanın.
- Temiz bir çalışma kopyasının çözümleyebileceği herkese açık kaynak yollarına bağlantı verin.
- Önerileri **Design RFC** olarak işaretleyin ve yayınlanmış API'lerden ayırın.
- Okuyucuların keşfedebilmesi için sayfayı `src/data/sidebars.json` dosyasına ekleyin.

## Kodu Değiştirme {#change-the-code}

Paketin mevcut kurallarına ve depo talimatlarına uyun. Yeniden düzenleme (refactoring) sırasında,
geçersiz kılınmış uygulamaları, takma adları ve bunların çağıranlarını aynı değişiklikte kaldırın.
Genel dışa aktarımları, testleri ve dokümantasyonu birlikte güncelleyin; genel sözleşme değiştiğinde
geçişi belgeleyin. Bir hata düzeltmesi için, başarısız olan davranışı sınayan bir regresyon testi ekleyin.

Yalnızca tip içeren içe aktarımları (type-only import) açık tutun ve göreli ESM
içe aktarımları için `.js` uzantıları kullanın. Deponun lint ve biçimlendirme yapılandırmasını kullanın.

## Değişiklik Gönderme {#submit-a-change}

Değiştirdiğiniz depoda odaklanmış bir pull request açın. Sorunu, ortaya çıkan
davranışı ve fiilen çalıştırdığınız kontrolleri açıklayın. Kod ve kılavuzun birlikte
değişmesi gerektiğinde ilgili dokümantasyon PR'ına bağlantı verin.

`fix(titan-cache): invalidate tagged entries` veya
`docs(netron): explain HTTP startup` gibi açıklayıcı bir conventional commit başlığı kullanın.

## Sürüm süreci {#release-process}

Depo, betik motoru olarak Xec'i kullanır. Depoda yer alan reçeteleri
`pnpm install --frozen-lockfile` ile kurulan sabitlenmiş CLI üzerinden çalıştırın; `pnpm release`,
`pnpm exec xec release` ile aynı giriş noktasıdır. Geçici bir yayıncı veya kişisel
kabuk kurulumu gerekmez.

Gerçekleştirimler `.xec/commands/` dizininde yer alır: `release`, `release-build`,
`check-packages`, `reproduce` ve `update`. Seçeneklerini, argümanlarını
ve güncelleme alt komutlarını doğrudan Xec ile kaydederler; ikinci bir argüman ayrıştırıcısı veya alternatif
bir sürüm betiği yoktur. `pnpm exec xec release --help`,
`pnpm exec xec update --help` ya da belirli bir alt komutun `--help` seçeneğini kullanın. Bilinmeyen seçenekler,
fazladan argümanlar ve çakışan sürüm işlemleri, eylem başlamadan önce başarısız olur.

Temiz bir `main` dalından kullanılmamış kararlı bir `VERSION` seçin ve değişiklikleri
`CHANGELOG.md` dosyasındaki `## [Unreleased]` başlığının altına kaydedin. Paket envanterini ve planı inceleyin.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Deneme çalıştırması (dry run), sürümü rezerve etmeden uzak etiket ve paket
kullanılabilirliğini kontrol eder. Tam bir sürüm için yetkili yayıncı bir sonraki
komutu operatör ana makinesinde çalıştırır. **Bu işlem kaynağı ve bir etiketi iter,
paketleri yayımlar ve GitHub sürümünü oluşturur.** Çalışan servislere dokunmaz.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship`, GitHub üzerinde Linux hazırlığı ister ve tam ilgili commit üzerindeki
zorunlu kaynak CI işlerini bekler. Xec, yerel yayıncı yükleme yapmadan önce
mühürlenmiş toplu paketi ve etiketi doğrular. Son `complete: true`
makbuzu; arşiv, sürüm, Git revizyonu ve sürüm notu kontrollerinin ardından oluşturulur.
`--published`, genel kayıt defteri üstverilerini yerel arşivlerden bağımsız olarak
GitHub etiketi ve envanterle karşılaştırır.

### Yerel olarak hazırlama {#prepare-a-release-locally}

Ayrı bir yerel hazırlık ve daha sonra yayımlama için tam kaynak
commit'i ile başlayın.

```sh
pnpm exec xec release <version> --prepare
```

Bu komut senkronize genel sürümleri commit eder, yalıtılmış bir kaynak dışa aktarımında
paket arşivlerini derleyip kontrol eder ve tüketici kabulünden sonra yerel bir açıklamalı (annotated) etiket
oluşturur. Yayımlama işlemi bu kabul edilmiş arşivleri kullanır. Bağımsız derleme
karşılaştırması, CI ve yerel (native) geçiş/geri alma işlemleri aşağıdaki ayrı çalışma zamanı
yeterliliğine (qualification) aittir; npm yayımlaması bu yeterliliği gerektirmez veya
bir kurulumu etkinleştirmez.

Üretici, çalışma zamanını bir kez derler ve dondurur. Xec her genel paketi
bir kez paketler, tam kaynak köken (provenance) bilgisini ekler, paketi doğrular (paketlenmiş arşivlerin
içindeki kendi kendine yeten source map'ler dahil) ve tüketici kabulünden önce ortaya çıkan
değişmez toplu paketi saklar. Tüketici kontrolleri aynı arşiv baytlarını okur;
asla yerine yeni bir paket oluşturmaz. Bu sözleşme yayımlanmış
Xec Ops gerektirir. Omnitron 0.4.51 için çalışma alanı ve CLI, uyumlu Xec
paketlerini `^0.13.11` aralığında sabitler. Depodaki kilit dosyasını (lockfile) koruyun.

Kabul başarısız olursa `--prepare` komutunu aynı temiz commit ve girdilerle tekrarlayın.
Xec, `producer.json` dosyasını ve her arşivi doğrular, ardından yalnızca kaynaktan oluşan temiz bir
anlık görüntüde kabul testini çalıştırır. Doğrulama araçlarını kurar ancak üreticiyi
yeniden derlemez. Nihai `release.json` dosyası yalnızca kabul ve temizlik işlemleri
başarıyla tamamlandıktan sonra yazılır. Değişmiş bir girdi veya hasarlı bir arşiv, sessizce
başka bir derleme başlatan bir önbellek ıskası değil, açık bir ret nedenidir.

Çalışma zamanı yeterliliği, kabul edilen ilk derlemeyi doğrular ve temiz bir checkout
ile dondurulmuş bir kurulumdan bir derleme daha gerçekleştirir. Dolayısıyla hazırlık ve çalışma zamanı
yeterliliği toplamda iki bağımsız temiz derleme kullanır. Her ikisi de aynı
commit'i, Node sürümünü,
platformu, mimariyi, sabitlenmiş pnpm sürümünü ve derleme politikasını kullanır ve derleme önbelleği
okumaları devre dışı bırakılır. Ortam değişkenleri üzerine yazılmak yerine açıkça değiştirilir: gerekli
sistem/araç/önbellek ayarları ve genel Vite girdileri seçilir; daemon yetkisi
ve ortamdaki Turbo kimlik bilgileri hariç tutulur. Makbuzlar; kimlik bilgisi değerlerini kaydetmeden
ortam ve yapılandırma özetlerini (digest), dondurulmuş kilit dosyasını ve kurulu Xec sürücü kapanışını (closure)
birbirine bağlar. `NODE_OPTIONS` kaynak ve tanılama sınırları ayarlayabilir,
ancak üreticiye harici yükleyiciler enjekte edemez. Her iki üretici de yerel yan etki önbelleklerini
geri yüklemeden, depodaki pnpm politikası altında bekleyen bağımlılık derlemelerini çalıştırır. Mühürlenmiş çalışma zamanı, Console
ve normalize edilmiş paket arşivleri eşleşmelidir. Eksik, değişmiş veya uyumsuz
hazırlık kanıtı yeterliliği durdurur.
CI ve yerel (native) işler yine kendi hedeflerine özgü derlemelerini gerçekleştirir. Bağımsız
`pnpm check:reproducibility` geçidi, herhangi bir hazırlık sağlanmadığında iki temiz derleme
gerçekleştirir.

Her çalışma alanı derlemesinde `pnpm build`, `scripts/ci/workspace-build.mjs` betiğini çalıştırır;
tek bir Turbo grafiğinde `build` ve `build:titan` görevlerini ister ve planlanan görevler ile
girdi hash'lerini `.turbo/runs/*.json` dosyalarına karşı doğrulayarak, bildirilen sıralama
korunurken paylaşılan önkoşulların bir kez çalışmasını sağlar. `pnpm exec xec verify --ci --serial`,
kısıtlı derleyicileri yalıtırken doğrulama paketini `--concurrency=1` ve `--workspace-concurrency=1`
seçenekleriyle çalıştırır. Tam çalışma alanı test işi, `TURBO_FORCE=true` ile `pnpm test:ci --only`
çalıştırmadan önce bu derlemeyi tamamlar: her normal paket testi önbelleğe alınmış sonuçları
geri yüklemeden çalışır ve derleme önkoşulları zaten mevcuttur.
Standart geliştirici komutu olan `pnpm test:ci` ise önkoşulları derlemeye devam eder. Bu
değişiklikler yinelenen işleri ortadan kaldırır; geçen sürüm süresi tamamlanan
yerel ve uzak çalıştırmalara bağlıdır.

CI tekrarlanabilirlik (reproducibility) işi, sabitlenmiş Xec motorunu çağıran
`pnpm check:reproducibility` komutunu çalıştırmadan önce aynı dondurulmuş çalışma alanını kurar. Temiz bir runner,
genel olarak kurulmuş bir Xec'e veya başka bir işin derleme çıktısına bağlı değildir.

Yönetilen bir kurulumun geçişi için çalışma zamanı yeterliliğini çalıştırın:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source`, CI için yalnızca tam kaynak dalını iter; Git yayımı ayrı
yönetiliyorsa bu seçeneği kullanmayın. Bağımsız derleme karşılaştırması, CI ve yerel (native)
geçiş/geri alma işlemleri eşzamanlı olarak çalışır. `.xec/release-policy.mjs`, CI
yürütücüsünü ve tam Node sürümlerini seçer. Bu depo GitHub Actions kullanır; uygulama
dağıtımı GitHub gerektirmez.

Yeterlilik süreci her sonucu aday commit'e, önceki backend'e,
politikaya ve derleme Node sürümüne bağlar. Yapılandırılmış tüm CI işlerini ve yapılandırılmış her Node
sürümünde yerel (native) geçiş ile geri alma işlemlerini gerektirir. Bu kontroller çalışma zamanı güncellemelerini onaylar; yalnızca npm
kabulü bunları karşılamaz. Kayıp bir iş akışı tetikleme (workflow dispatch) yanıtı,
kaydedilmiş niyet (intent) üzerinden uzlaştırılır; komutu tekrarlamak yinelenen bir tetikleme göndermez.
Başarısız olan bir yerel çalıştırma başarısız olarak kalır. GitHub çalıştırmasını açıkça yeniden denemeden önce
onu inceleyin; yeterlilik sürdürüldüğünde Xec yeni denemeyi gözlemler.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Hazırlık kanıtları `.release-artifacts/qualification/<commit>/preparation/`
altında saklanır: çalışma zamanının `BUILD.json` dosyası üretimi kaydederken,
`PREPARATION.json`, `sdk/` ve `sdk-inventory.json`
yalnızca Xec kabul edilen toplu paketi mühürledikten sonra kesinleştirilir. `BUILD.json` tek başına
tüketici kabulü veya yayımlama yetkisi değildir. Yeterlilik dizini, her aşamanın kanıtını
içeren `qualification.json` dosyasını ve ayrıca kabul edilen bağımsız
derlemenin `QUALIFICATION.json`, çalışma zamanı ve SDK arşivlerini saklar. Devam edildiğinde tamamlanmış
aşamalar yeniden doğrulanır ve tekrar kullanılır. Kısmi bir derleme dizini tamamlanmış bir
makbuz değildir. `--qualify` seçeneğini tekrarlamak bu çalışma zamanı yeterliliğini sürdürür; paketleri
yayımlamaz.

`pnpm exec xec release <version> --status`, derleme, iş akışı tetiklemesi veya makbuz değişikliği
yapmadan kabul edilen npm arşivlerini ve yayımlama makbuzlarını kontrol eder. Çalışma zamanı
etkinleştirme hazırlığını değil, yayımlama hazırlığını raporlar.

Yerel (native) CI, test edilen gerçek Linux çalışma zamanlarını saklar. Xec bunları indirir;
kaynağını, çalıştırmasını, denemesini, arşiv sağlama toplamını ve çalışma zamanı özetini (digest) doğrular ve
Omnitron'un arşiv doğrulayıcısı ile çıkarır. Harici bir derleme birimi kullanmak için
sürüm checkout'unu, geçici dizini ve paket yöneticisi önbelleklerini bu birime yerleştirin.
Unix sistemlerde Xec, `.release-artifacts` ve sürüm dizininin sürüm operatörüne ait,
`0700` izin moduna sahip gerçek dizinler olmasını gerektirir. İşlemi, `origin` uzak deposu
proje deposuna işaret eden bu checkout üzerinden tamamlayın.

Paket hazırlığı CLI ile Netron React'i birlikte, tam genel SDK'yı ve tek başına Lumen'i sınar.
Lumen'in SSR, MCP ve tarayıcı kontrolleri kurulu paketi ve isteğe bağlı bağımlılıklarını kullanır.
`.release-artifacts/<version>/<commit>/` altındaki `release.json`,
SHA-512 özetlerini ve `NOTES.md` dosyasını inceleyin.

Mühürlenmiş toplu paketi yayımlayın:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Yayımlama işlemi; kabul edilen arşiv envanterini, kanonik üretici ve
kabul makbuzlarını, kaynak commit'ini, reçeteyi, politikayı ve bağımlılık kilit dosyasını doğrular. Eksik
kabul, tamamlanmamış temizlik veya değişmiş kanıt yayımlamayı engeller. Derlemeleri,
tüketici kontrollerini veya çalışma zamanı ağacı hash hesaplamasını tekrarlamaz; yayımlama süreci
kaydedilen üreticiden farklı bir Node sürümü veya ortam kullanabilir.

Mühürlenmiş arşivleri yalnızca yönetilen yayıncı yükleyebilir. GitHub
iş akışı bağımlılıkları anonim olarak indirir ve yayımlama yapamaz. Yerel
operatör, ayrı hazırlanmış bir toplu paket için bile `main` üzerindeki tam revizyon için
başarılı kaynak CI itme (push) işlemine ihtiyaç duyar.

### Kayıt defteri erişimi ve kurtarma {#browser-approval-for-a-package-batch}

Orijinal sürüm commit'ini, açıklamalı (annotated) etiketi ve `.release-artifacts/`
dizinini koruyun. Geriye ne kaldığını belirlemek için `pnpm exec xec release "$VERSION" --status`
komutunu kullanın.

| Gözlem | Sonraki adım |
| --- | --- |
| `waiting-for-preparation` | Kaydedilmiş GitHub isteğini bulmak için aynı commit üzerinde orijinal `--ship --managed-registry` komutunu tekrarlayın. |
| `awaiting-acceptance` | Yerel hazırlık için `--prepare` komutunu tekrarlayın. Xec, mühürlenmiş arşivleri yeniden kullanır. |
| `prepared` | `--finish --managed-registry` kullanın. Xec, etiketi göndermeden (push) önce tüm paketi kontrol eder. |
| `partial-publication` | Orijinal yükleme makbuzlarını kontrol edin. Belirsizlikleri giderdikten sonra tam uzak etiketle `--resume --managed-registry` kullanın. |
| `registry-receipts-complete` | `--published` ile doğrulayın. Eksikse GitHub sürümünü ayrı olarak kurtarın. |

Belirsiz bir yükleme zaten başarıyla tamamlanmış olabilir. Devam etmeden önce
kayıt defteri operatörü ile depolanan sürümü teyit edin. Günlüğü (journal) bozulmadan saklayın.
Test amaçlı ikinci bir yükleme yapmak güvenli değildir.

Eksik bir GitHub sürümünü kurtarmak için `CHECKOUT` değişkenini orijinal etiketin,
orijinal arşivleri, notları ve makbuzlarıyla birlikte temiz bir checkout köküne ayarlayın.
Mevcut sürücü etiketi ve indirilen arşivleri doğrular ve GitHub sürümünü
oluşturabilir. Paket yükleyemez veya mevcut bir sürümü değiştiremez.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Gönderilmemiş bir taslağı düzeltme {#correct-an-unsubmitted-draft}

Yerel hazırlık sonrasında yeterlilik doğrulaması (qualification) bir kusur bulursa,
hazırlanan commit'i aynı deponun temiz bir checkout'unda orijinal arşivleriyle birlikte koruyun.
Düzeltmeyi `main` üzerinde commit'leyin, ardından `main` üzerinden
`pnpm exec xec release <version> --supersede <old-checkout>` komutunu çalıştırın.
Xec, eski mühürlenmiş yapıtları doğrular, herhangi bir yayın günlüğünü veya uzak etiketi
reddeder ve eski yerel etiketi compare-and-swap ile kaldırmadan önce açıklamalı nesneyi
`refs/release-attempts/` altında korur. Hiçbir zaman bir npm sürümünü veya uzak referansı
değiştirmez. Ardından yeni commit üzerinde hazırlığı tekrarlayın. Zaten gönderilmiş bir
sürüm, tam olarak aynı baytlarla sürdürülmeli veya yeni bir sürüm kullanmalıdır.

### Yönetilen denetleyici güncellemeleri {#managed-controller-updates}

Xec, güncellemeyi Omnitron'un mevcut yaşam döngüsü API'si üzerinden koordine eder.
Daemon; rol kontrollerini, değiştirilemez çalışma zamanı sabitlemelerini (runtime pins),
işlem kilitlerini, ilerlemeyi ve geri almayı (rollback) yönetir. Xec, SSH üzerinden
servisleri durdurmaz veya başka bir süreç sahibi uygulamaz.

Yeterlilik kazanmış checkout üzerinden, seçili kayıtlı uzak düğümleri yayımlanmış bir
sürüm için hazırlayın:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Tarif, saklanan yerel çalışma zamanlarını içe aktarır, eşleşen varyantları hazırlar (stage)
ve kalıcı Omnitron planını döndürür. Bunları etkinleştirmez. Planı ve etkisini uygulamadan
önce inceleyin (incelenen planla eşleşmesi için `--release <version>`, yönetilen bir kayıt
defterinden çekilirken ayrıca `--managed-registry` sağlayın):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Planlama öncesinde yayımlanmış bir sürümü doğrulamak veya bir commit çalışma zamanını
almak için `pnpm exec xec update qualify <version>` veya
`pnpm exec xec update fetch <commit>` komutunu kullanın.

Engellenen veya belirsiz bir işlem makbuzunu korur ve denetleyicinin gerekçesiyle
sıfırdan farklı bir çıkış durumu döndürür. Taşıma (migration) uyumsuzluğu ayrı bir
veritabanı geçişi gerektirir; tarif bu reddi atlamaz.

Bilinen bir planlama isteğini yeniden kullanmak için `--request-id <uuid>` kullanın.
Kaybolan bir etkinleştirme yanıtından sonra bu kimliği inceleyin veya mutabakatını
(reconcile) yapın; etkinleştirmeyi asla körü körüne tekrarlamayın. Başka bir derleyiciden
halihazırda yeterlilik kazanmış bir çalışma zamanı `--runtime <directory>` ile sağlanabilir.
`--cli <executable>`, filo denetleyicisi CLI'sını seçer.

Tamamlanmış bir yerel geliştirme partisi için yerel `local-sync` komutunu (veya yerel
yığın kapsamı değişmediğinde `local-auto` komutunu) kullanın:

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Hazırlık; denetim (supervision), Console ve tam yerel yığın seçimlerinin bir
incelemesini döndürür. Özetin (digest) uygulanması bu uygulamaları yeniden başlatabilir;
önce kapsamı ve kurtarma sınırlamalarını gözden geçirin. Kesinti sonrasında durumu inceleyin.
Aday zaten incelenen durumu sunuyorsa `local-sync --review <sha256> --reconcile` komutunu
kullanın; hiçbir şeyi yeniden başlatmadan tam kabulü gözlemler. Gerektiğinde
`local-sync --review <sha256> --rollback` ile geri yükleme isteyin. Süresi dolmuş bir
kabul gözlemi doğrulanmamış olarak kalır ve tek başına başka bir yeniden başlatmaya yetki
vermez. Doğrulanmış derlemeleri partiler arasında saklamak için `OMNITRON_DEV_CACHE`
ayarlayın veya `--cache-dir` kullanın. Durum, mutabakat ve kurtarma işlemleri saklanan
kanıtları yeniden kullanır ve yeni bir derleme başlatmaz. Destekleyici yerel komutlar arasında
`local-stage` (uygulamadan aday yapıtları hazırlar), `local-cleanup` (derleme önbelleklerini
incelemek için `--status` ya da en yeni 5 sürümü, yakın zamanda dokunulmuş ağaçları ve
etkin/geri alma/Docker referanslarını koruyarak `$OMNITRON_HOME/runtime/releases/` altındaki
referanssız kurulu çalışma zamanlarını kaldırmak için `--installed --status` ve
`--installed --review <sha256>`), `revalidate` (mühürlenmiş bir `--reader-commit` CLI
üzerinden `stack revalidate --checkout-restart` çalıştırır), `reattest` (tek bir yerel
projenin koruyarak başlatmasını (preserve launch) teyit eder; hem `reattest` hem de `local-auto`,
depo nesne biçimiyle eşleşen tam SHA-1 veya SHA-256 tüketici commit'lerini kabul ederken
`--reader-commit` ve çerçeve commit'leri 40 karakterlik SHA-1 olarak kalır ve `local-auto`,
hazırlık öncesinde ve etkinleştirme öncesinde
`omnitron --json sdk status --project-dir <root> --stack <stack>` aracılığıyla ayrı olarak
kabul edilmiş herhangi bir `stack-reattest` `scopedReview` devrini doğrular) ve Console
konteyner rezervasyonlarını yönetmek için `local-sync --reserve-console` / `--discard-console`
yer alır. Temiz yerel commit'ler `.runtime-build.lock` altında doğrulanmış dondurulmuş bir
`node_modules` ağacını yeniden kullanırken, derleme alanı kontrolleri her 2 saniyede bir
boş alanı örnekler (otomatik macOS disk görüntüsü destekleyici birim algılaması dahil;
1–8 GiB aralığına sıkıştırılmış 1/64 kapasite tabanını `OMNITRON_DEV_CACHE_RESERVE_MIB` ile artırın).

Gözetimsiz Linux dağıtımları ve doğrudan soğuk A→C ana makine sistemi değiştirmeleri için
birleşik dağıtım komutlarını ve başlatıcı oluşturucuyu kullanın:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
pnpm exec xec publish-initial-runtime <commit> --previous <prev> --work <0700-dir> --reader-artifact <sha256> --linux-fs <tgz>
pnpm exec xec publish-initial-runtime <commit> --source <sealed-dir> --artifact <sha256> --reader-artifact <sha256> --linux-fs <tgz>
```

`xec update deploy`; `kind: 'platform'` (doğrudan A→C Linux geçişleri), `kind: 'owner'`
(ana makine giriş bakımıyla birlikte proje tarafından sağlanan `ownerAdapter`) ve kayıtlı
yığın politikalarını (`stackAuto`) işler. `xec host-client`, kayıtlı servis hesabının CLI'sını
çalıştırmak için `runuser` aracılığıyla root yetkisini bırakan `0700` izinli bir başlatıcı
yazar. `xec publish-initial-runtime`, Console **Install Omnitron** için sabitlenmiş
`@xec-sh/linux-fs` `0.13.10` ile doğrulanmış bir Linux x64 `v24.10.0` ilk kurulum dağıtımını
doğrular/sürdürür veya `$OMNITRON_HOME/initial-node-catalog/<artifact>` içine aktarır.

Yalnızca arka uç (backend) geçişi için aşağıdaki ayrı komutlar yürütme sahibini korur.
Xec, kabul kontrollerinin gereksinimleri anlayabilmesi için mühürlenmiş adayın kendi
Node ve CLI sürümünü çalıştırır; bu yerel kontrol/uygulama işlemleri için `--cli` daha
eski bir CLI'nın yerine geçemez:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Bu komutlar yürütme sahibini korur. Gerekli bir sahip, koruyucu (guardian) veya şema
geçişi Omnitron tarafından raporlanır ve kendi incelenmiş planını izlemelidir; hiçbir
zaman sessizce bir arka uç güncellemesinin içine katılmaz. Console konteynerini güncellemek
de dağıtım yapılandırması gerektirdiğinde ayrı bir servis işlemidir.

CI provası, sürümü gerçek Xec CLI üzerinden bir loopback kayıt defterine karşı yürütür.
Kısmi yayınlama, gecikmeli görünürlük, çakışan özetler (digest) ve tam Git referanslarını
kapsar. Yeterlilik doğrulama testleri başarısız ve atlanmış işleri, kayıp gönderim
yanıtlarını, sürdürülen derlemeleri ve eksik kanıtları kapsar. Güncelleme testleri,
planlamanın bir arka ucu etkinleştiremeyeceğini ve belirsiz etkinleştirmenin
tekrarlanmadığını doğrular.

## Sorun bildirme {#report-a-problem}

Paket sürümlerini, Node.js sürümünü, işletim sistemini, beklenen davranışı,
gözlemlenen davranışı ve en küçük yeniden üretim (reproduction) örneğini bir
[kaynak sorununda (issue)](https://github.com/omnitron-dev/omni/issues/new) paylaşın.
Belgelendirme sorunlarını
[web sitesi deposunda](https://github.com/omnitron-dev/website/issues/new) bildirin.
Güvenlik bildirimleri için [güvenlik politikasını](./security.md) izleyin.

Katkılar projenin MIT lisansını kullanır.
