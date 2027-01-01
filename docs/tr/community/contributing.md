---
sidebar_position: 1
id: "tr/community/contributing"
slug: "/tr/docs/community/contributing"
title: "Katkıda Bulunma"
description: "Kaynak veya dokümantasyon deposunu kurun ve odaklanmış bir değişikliği doğrulayın."
locale: "tr"
canonicalId: "community/contributing"
canonicalSha256: "6b0a5abdf94c539b"
---

# Katkıda Bulunma {#contributing}

Omnitron iki herkese açık depo sürdürür:

| Depo | İçerik |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Çalışma zamanı, paketler, denetleyici, CLI ve web konsolu |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Bu dokümantasyon sitesi |

Her deponun kendi paket manifesti ve kilit dosyası (lockfile) vardır. Konumlarını
bağımsız olarak seçebilirsiniz. Dokümantasyon kaynak denetimleri, ayrıca edinilmiş
bir Omni çalışma kopyasının yolunu açık bir argüman olarak alır; web sitesi bunu
bir üst dizinden otomatik olarak keşfetmez. Aşağıdaki örnek mutlak yolları kendi
yollarınızla değiştirin.

## Çalışma zamanı üzerinde çalışma {#work-on-the-runtime}

Derlediğiniz paketler için [çalışma zamanı gereksinimlerini](../getting-started/installation.md#prerequisites) ve çalışma alanı `package.json` dosyasında bildirilen pnpm sürümünü kullanın.
Harici servisleri kullanan testler için Docker gereklidir. Kurulumdan önce [paket erişimini kontrol edin](../getting-started/package-registry.md#access). Proje, platform paketlerini ve üçüncü taraf bağımlılıkları Omnitron kayıt defteri (registry) üzerinden yönlendirir. Olağan kurulumlar için hesap gerekmez.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Kapsamlı çalışma alanı denetimlerinden önce ilgili paket denetimlerini çalıştırın:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron'daki `pnpm -F @omnitron-dev/omnitron typecheck` komutu Node.js uygulamasını
ve her sunucu testini denetler. `typecheck:tests` ise yalnızca ikinci denetimi tek
başına çalıştırır. Sunucu fixture'ları, Vitest tarafından kullanılan modül
çözümlemesiyle birlikte arka ucun katı ayarlarını korur. `pnpm -F @omnitron/console typecheck`
tarayıcı uygulamasını ve tüm Console testlerini aynı Prism ve tarayıcı
sözleşmelerine göre denetler. Bu komutlar çalışma alanının CI typecheck işinde
çalıştırılır. Başarıyla yürütülen bir test, mevcut herkese açık türlerini de
sağlamalıdır; eskimiş fixture alanlarını veya eksik kanıtları tür dönüştürmelerinin
(cast) arkasına gizlemeyin.

Test yollarını doğrudan pnpm betiklerine iletin, örneğin:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Kök dizindeki `pnpm test` komutu çalışma alanı test paketini çalıştırır. `pnpm test:ci`
özel bir Compose projesi başlatır, bu test paketini çalıştırır ve başarı ya da
başarısızlık durumunda test kaynaklarını kaldırır. CI, odaklanmış sürüm ve güvenlik
kapılarına ek olarak tüm paketi çalıştırır; odaklanmış bir kapıdan geçmek tam
çalıştırmanın yerine geçmez. Tekrarlanan yerel testler için bunun yerine
`pnpm test:up` ve `pnpm test:down` kullanın. Redis destekli paketler CI'da da gerçek
test altyapısı kullanır. `USE_MOCK_REDIS=true` yalnızca birim testlere yönelik açık
bir moddur; erişilemeyen bir Redis bu modu sessizce seçmez. Birim, entegrasyon ve
çalışma zamanları arası testler arasındaki farklar için [Test](../testing/index.md)
sayfasını okuyun.

## Bağımlılıkları birlikte güncelleme {#update-dependencies-together}

Çalışan bir dağıtımı değiştirmeden önce manifestleri ve kilit dosyasını izole
edilmiş bir çalışma kopyasında güncelleyin, ardından derleyip test edin.
`package.json` içinde sabitlenen paket yöneticisi sürümünü kullanın; daha eski bir
pnpm sürümü pnpm 12 tarafından üretilen her kilit dosyasını okuyamaz. Çalışma alanı;
çözümleme kurallarını, yamaları ve açık yaşam döngüsü betiği izinlerini
`pnpm-workspace.yaml` içinde tutar.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Ana sürüm geçişlerini ve eş (peer) sürüm aralıklarını gözden geçirin. Ana sürümü
aşan geçişli (transitive) bir güvenlik geçersiz kılması, gerçekte tüketen API için
uyumluluk denetimleri gerektirir; yalnızca çözümlemesini değiştirmek uyumluluğu
garanti etmez. Paket yöneticisi tedarik zinciri denetimlerini koruyun ve sürüme özgü
istisnaları gözden geçirin. Etkilenen çalışma zamanı, tarayıcı ve CLI yolları için
denetimleri çalıştırın.

Çalışma alanı, `pnpm-workspace.yaml` içinde bildirilen hoisted pnpm düzenini kullanır
(`package.json` içinde pnpm `12.31.0` sabitlenmiştir ve isteğe bağlı Bun uyumluluğu
için kök `workspaces` ile `overrides` içerir).
Bilgi tabanı (KB) çıkarma araç zinciri için standart `bundledDependencies` arşivlerini
etkinleştirir: `ts-morph` ve bağımlılık ağacı, test edilmiş kilit dosyasından paketlenir.
Bu, düzeltilmiş glob uygulamasını yayımlanan pakette korur. Tüketiciler kendi kurulum
düzenlerini seçer ve Omnitron'un çalışma alanı geçersiz kılmalarına ihtiyaç duymaz.
Çalışma alanı düzenini değiştirirken `pnpm install --frozen-lockfile` ile yeniden
kurun; yerel bir paket yöneticisi yapılandırması izlenen düzeni geçersiz kılmamalıdır.

Çalışma alanı, yerel (native) TypeScript 7 derleyicisini `@typescript/native` olarak
ve mevcut uyumlu Derleyici API'sini `@typescript/typescript6` npm takma adı üzerinden
`typescript` olarak kurar. `tsc` yerel derleyiciyi; ESLint ve API tabanlı araçlar ise
uyumluluk paketini kullanır. Her ikisi de geliştirme aracıdır, uygulamalar için
çalışma zamanı gereksinimi değildir.

`pnpm check:packages`, herkese açık her çalışma alanını paketler ve bildirilen tüm
dışa aktarımların, türlerin, kendi kendine yeterli kaynak eşlemelerinin (source map)
ve komut giriş noktalarının arşivde bulunduğunu doğrular (`pnpm exec xec check-packages --archives <inventory.json>`
yeniden paketlemeden halihazırda paketlenmiş bir sürüm envanterini doğrular). CI bunu
derlemeden sonra çalıştırır. Arşivleri üç bağımsız kurulumda test etmek için
`--install-consumer /absolute/new/directory` ekleyin. CLI çalışma zamanı ve Lumen'in
her biri olağan `npm install` kullanır. Tam SDK ise temiz bir kilit dosyasından
`npm ci` ile kurulur. Her kurulum arşivleri doğrular ve üretim bağımlılıklarını
denetler (audit). Sürüm hazırlığı bu denetimi ve TypeScript çıkarma ile bir SQLite
günlük yazma/okuma dahil olmak üzere herkese açık çalışma zamanı denetimlerini
gerektirir. Erişilemeyen bir denetim veya bildirilen bir güvenlik açığı hazırlığı
başarısız kılar; temiz bir çalışma alanı denetimi bu tüketici denetiminin yerine
geçemez.

Bir kütüphane bir geliştirme bağımlılığını gömdüğünde, tam adını
`package.json#tsup.noExternal` içinde listeleyin ve bu listeyi tsup derlemesinde
kullanın. Kaynak denetimi bu derleme girdisini kabul eder; arşiv denetimi ise
tüketicinin makinesinde hâlâ o paketi gerektirecek bir JavaScript içe aktarımını
veya tür bildirimini reddeder.

Netron React hem ESM hem de CommonJS bildirimleri sağlar. Test paketi, CommonJS
giriş koşulları için Node.js 22.12+ yerleşik `require(esm)` desteğini kullanır.
Tüketici uygulamalarını aynı paket yapıtlarına karşı doğrulayın ve Titan'ın uygulama
başına tek bir örneğe çözümlendiğinden emin olun. Geri alma için önceki kilit
dosyasını, yapıtları ve durum anlık görüntüsünü koruyun. Daha eski bir çalışma
zamanını sabitleyen değişmez bir deney, yükseltilmiş bir ortam için ayrı bir kayıt
gerektirir; kayıtlı karma değerlerini (hash) değiştirmek deneyi yeniden üretmek
yerine deneyi değiştirir.

Omnitron çalışma alanı, kök manifestinde Xec'i sabitler. Paket manifestleri ve commit edilmiş kilit dosyası her bağımlılığı ve bütünlüğünü tanımlar. Çalışma alanı yapılandırması geçersiz kılmaları ve yamaları bildirir. Daha eski derlemeleri yeniden üretirken, `vendor/` altında kayıtlı tüm arşivler dahil olmak üzere etiketlenmiş sürümü kontrol edin. Bu girdileri güncellerken bağımlılık ve paket-tüketici denetimlerini çalıştırın; Omnitron'a ikinci bir SSH aktarımı eklemeyin.

Omnitron 0.4.13'ten itibaren yedek kurtarma, Xec Core 0.13.2 yürütme sahipliği
sözleşmesini gerektirir. Sürüm hazırlığı, sürümleri değiştirmeden veya derleme
başlatmadan önce hem bildirilen uygulama bağımlılığını hem de kurulu paketi denetler.
Yerel izole derlemeler, dondurulmuş (frozen) kurulumdan sonra bu denetimi tekrarlar.
Bu sözleşmeyi güncellerken hazırlıktan önce gerekli Xec paketini yayımlayın ve kilit
dosyasını güncelleyin; eksik bir sözleşme açıkça başarısız olur. Mevcut mühürlü
arşivler yeniden derlenmeden hâlâ incelenebilir veya yayımlanabilir. Depo sürücüsü
sabitlenmiş yayımlı CLI olarak kalır; yerel olarak derlenmiş bir Xec ikili dosyası,
zorunlu bir yayımlanmış çalışma zamanı sözleşmesinin yerine geçmez.

Omnitron kaynağına karşı geliştirme yapan bir tüketici, tek bir çalışma kopyasına
yönelik göreceli `link:` bağımlılıklarını kullanabilir. Manifestlerini ve çalışma
alanı geçersiz kılmalarını uyumlu tutun. Sürüm oluşturucu bu düzeni temiz Git
klonlarıyla yeniden üretir ve her çerçeve bağlantısının seçilen klon içine
çözümlendiğini denetler. pnpm 12 kilit dosyaları, araçlar ve uygulama paketleri için
ayrı YAML belgeleri içerir; sürüm araçları uygulama içe aktarıcı grafiğini bu
belgeler genelinde okur.

## Dokümantasyon üzerinde çalışma {#work-on-the-documentation}

Web sitesini seçtiğiniz bir dizine klonlayın. Siteyi yayımlanmış oluşturucusuyla
(renderer) kurmak, önizlemek veya derlemek için bir Omni çalışma kopyası gerekmez:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Geliştirme sunucusu yerel URL'sini yazdırır. Bir değişiklik göndermeden önce web
sitesi deposunun kök dizininden aşağıdaki denetimleri çalıştırın:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Üretim derlemesi bozuk sayfa bağlantılarını ve çapaları (anchor) reddeder. Aramayı
`pnpm serve` ile bir üretim derlemesine karşı test edin; yerel arama dizini derleme
sırasında oluşturulur.

Kaynak envanter denetimleri ek olarak `src/data/api-index.json` içinde kayıtlı Omni
kaynak revizyonunu gerektirir. Yalnızca düz metin içeren bir değişiklik için aşağıdaki
komutlar o revizyonda ayrı bir kaynak çalışma kopyası oluşturur. Bunları web sitesi
kök dizininden çalıştırın ve `OMNI_SOURCE_DIR` için kullanılmayan bir hedef seçin;
web sitesiyle aynı üst dizini paylaşması gerekmez:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Bu envanter denetimleri Omni çalışma zamanını kurmayı veya derlemeyi gerektirmez.
Mevcut bir kaynak çalışma kopyası için `OMNI_SOURCE_DIR` değişkenini mutlak yoluna
ayarlayın ve web sitesi kök dizininden `pnpm check:source "$OMNI_SOURCE_DIR"` komutunu
çalıştırmadan önce commit değerini `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` ile
doğrulayın.

Bu denetimler envanterleri, CLI komutlarını, paket alt yollarını, varsayılanları,
servis adlarını ve katalog kapsamını kaynakla karşılaştırır. Ayrıca oluşturulan API
dizinini o çalışma kopyasının tam commit'ine karşı doğrular. Her dokümantasyon
örneğinin çalıştığını garanti etmezler; değiştirdiğiniz örnekleri bizzat çalıştırın.

Daha yeni herkese açık API'leri belgelerken `OMNI_SOURCE_DIR` değişkenini bu
değişiklikleri içeren temiz ve commit edilmiş platform çalışma kopyasına ayarlayın.
Web sitesi kök dizininden `pnpm docs:api "$OMNI_SOURCE_DIR"` komutunu çalıştırın ve
oluşturulan dizini kılavuz değişiklikleriyle birlikte gözden geçirin. Web sitesini
göndermeden (push) önce tam olarak o Omni commit'ini gönderin: CI dokümantasyonu
doğrulamadan önce o commit'i alır ve bildirim bağlantıları oraya işaret eder.
Yayımlanmamış bir kaynak revizyonu çalışma kopyası alma aşamasında `upload-pack: not our ref`
hatasıyla başarısız olur; gözden geçirilmiş kaynağı gönderin ve sabitlemeyi
değiştirmeden denetimi yeniden çalıştırın. Site oluşturucusu ve canlı örnekler hâlâ
web sitesi kilit dosyasındaki yayımlanmış Lumen ve Prism sürümlerini kullanır.

## Faydalı bir sayfa yazma {#write-a-useful-page}

Önce sonucu ve önkoşulları belirtin. Çalıştırılabilir örnekler için tam dosya adları
kullanın ve kesitleri kesit olarak etiketleyin. Okuyucuyu etkiledikleri yerlerde
yapılandırma varsayılanlarını, hataları, yaşam döngüsü davranışını ve bir sonraki
operasyonel adımı açıklayın.

- Cümle düzeni (sentence case), açık kod dilleri ve göreceli bağlantılar kullanın.
- Üçüncü taraf referanslarını gerçek bağımlılıklarla veya entegrasyonlarla ilgili tutun.
- Tarafsız örnek adları ve ayrılmış örnek alan adları kullanın.
- Temiz bir çalışma kopyasının çözümleyebileceği herkese açık kaynak yollarına bağlantı verin.
- Önerileri **Design RFC** olarak işaretleyin ve kullanıma sunulmuş API'lerden ayırt edin.
- Okuyucuların keşfedebilmesi için `src/data/sidebars.json` dosyasına bir sayfa ekleyin.

## Kodu değiştirme {#change-the-code}

Paketin mevcut kurallarını ve depo talimatlarını izleyin. Yeniden düzenleme
(refactoring) sırasında, yerini yenisine bırakan uygulamaları, takma adları ve
bunların çağırıcılarını aynı değişiklik içinde kaldırın. Herkese açık dışa
aktarımları, testleri ve dokümantasyonu birlikte güncelleyin ve herkese açık
sözleşme değiştiğinde geçişi belgeleyin. Bir hata düzeltmesi için, başarısız olan
davranışı sınayan bir regresyon testi ekleyin.

Yalnızca tür içeren içe aktarımları (type-only imports) açık tutun ve göreceli ESM
içe aktarımları için `.js` uzantılarını kullanın. Deponun lint ve biçimlendirme
yapılandırmasını kullanın.

## Değişiklik gönderme {#submit-a-change}

Değişiklik yaptığınız depoda odaklanmış bir pull request açın. Sorunu, ortaya çıkan
davranışı ve gerçekten çalıştırdığınız denetimleri açıklayın. Kodun ve kılavuzun
birlikte değişmesi gerektiğinde ilgili bir dokümantasyon PR'ını bağlayın.

`fix(titan-cache): invalidate tagged entries` veya
`docs(netron): explain HTTP startup` gibi açıklayıcı bir conventional commit başlığı
kullanın.

## Sürüm süreci {#release-process}

Depo, betik motoru olarak Xec kullanır. Depoda kayıtlı tarifleri `pnpm install --frozen-lockfile` ile kurulan sabitlenmiş CLI üzerinden çalıştırın; `pnpm release`, `pnpm exec xec release` ile aynı giriş noktasıdır. Geçici bir yayımlayıcı ya da kişisel kabuk kurulumu gerekmez.

Uygulamalar `.xec/commands/` dizininde yer alır: `release`, `release-build`, `check-packages`, `reproduce` ve `update`. Seçeneklerini, argümanlarını ve update alt komutlarını doğrudan Xec'e kaydederler; ikinci bir argüman ayrıştırıcısı veya alternatif bir sürüm betiği yoktur. `pnpm exec xec release --help`, `pnpm exec xec update --help` veya belirli bir alt komutun `--help` çıktısını kullanın. Bilinmeyen seçenekler, fazla argümanlar ve çakışan sürüm işlemleri eylem başlamadan önce başarısız olur.

Temiz bir `main` dalından kullanılmamış kararlı bir `VERSION` seçin ve değişiklikleri `CHANGELOG.md` dosyasındaki `## [Unreleased]` başlığı altına kaydedin. Paket envanterini ve planı inceleyin.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Deneme çalıştırması (dry run), sürümü rezerve etmeden uzak etiket ve paket kullanılabilirliğini denetler. Tam bir sürüm için yetkili yayımlayıcı bir sonraki komutu operatör ana bilgisayarında çalıştırır. **Bu komut kaynak kodu ve bir etiketi iter, paketleri yayımlar ve GitHub sürümünü oluşturur.** Çalışan servislere dokunmaz.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship`, GitHub üzerinde Linux hazırlığı ister ve tam olarak o commit üzerindeki gerekli kaynak CI işlerini bekler. Xec, yerel yayımlayıcı yükleme yapabilmeden önce mühürlü yığını ve etiketi doğrular. Nihai `complete: true` makbuzu; arşiv, sürüm, Git revizyonu ve sürüm notu denetimlerinin ardından gelir. `--published`, herkese açık kayıt defteri üst verilerini yerel arşivlerden bağımsız olarak GitHub etiketi ve envanteriyle karşılaştırır.

### Yerel olarak hazırlama {#prepare-a-release-locally}

Ayrı bir yerel hazırlık ve daha sonra yayımlama için tam kaynak commit ile başlayın.

```sh
pnpm exec xec release <version> --prepare
```

Bu komut eşzamanlı herkese açık sürümleri commit eder, yalıtılmış bir kaynak dışa aktarımında paket arşivlerini derler ve denetler ve tüketici kabulünden sonra yerel bir açıklamalı (annotated) etiket oluşturur. Yayımlama bu kabul edilmiş arşivleri kullanır. Bağımsız derleme karşılaştırması, CI ve yerel (native) geçiş/geri alma işlemleri aşağıdaki ayrı çalışma zamanı yeterliliğine (qualification) aittir; npm yayımlaması bu yeterliliği gerektirmez veya bir kurulumu etkinleştirmez.

Üretici çalışma zamanını bir kez derler ve dondurur. Xec her herkese açık paketi bir kez paketler, tam kaynak kökenini (provenance) ekler, doğrular (paketlenen arşivlerin içindeki kendi kendine yeten source map'ler dahil) ve tüketici kabulünden önce ortaya çıkan değişmez yığını saklar. Tüketici denetimleri aynı arşiv baytlarını okur; asla yerine başka bir paket oluşturmaz. Bu sözleşme yayımlanmış Xec Ops gerektirir. Omnitron 0.4.45 için çalışma alanı ve CLI, uyumlu Xec paketlerini `^0.13.11` aralığında sabitler. Depoda kayıtlı kilit dosyasını (lockfile) koruyun.

Kabul başarısız olursa aynı temiz commit ve girdilerden `--prepare` komutunu tekrarlayın. Xec, `producer.json` dosyasını ve her arşivi doğrular, ardından yalnızca kaynak içeren yeni bir anlık görüntüde kabul testlerini çalıştırır. Doğrulama araçlarını kurar ancak üreticiyi yeniden derlemez. Nihai `release.json` dosyası yalnızca kabul ve temizlik başarılı olduktan sonra yazılır. Değişmiş bir girdi veya hasarlı bir arşiv, sessizce başka bir derleme başlatan bir önbellek ıskası değil, açık bir reddetme nedenidir.

Çalışma zamanı yeterliliği, kabul edilmiş ilk derlemeyi doğrular ve temiz bir checkout ile dondurulmuş kurulumdan bir ek derleme daha gerçekleştirir. Bu nedenle hazırlık ve çalışma zamanı yeterliliği toplamda iki bağımsız temiz derleme kullanır. Her ikisi de aynı commit, Node sürümü, platform, mimari, sabitlenmiş pnpm ve derleme politikasını kullanır ve derleme önbelleği okumaları devre dışı bırakılır. Ortam değişkenleri üzerine yazılmak yerine açıkça değiştirilir: gerekli sistem/araç/önbellek ayarları ve herkese açık Vite girdileri seçilir; daemon yetkisi ve ortamdaki Turbo kimlik bilgileri hariç tutulur. Makbuzlar, kimlik bilgisi değerlerini kaydetmeden ortam ve yapılandırma özetlerini (digest), dondurulmuş kilit dosyasını ve kurulu Xec sürücü kapanışını (closure) birbirine bağlar. `NODE_OPTIONS` kaynak ve tanılama sınırları belirleyebilir ancak üreticiye harici yükleyiciler enjekte edemez. Her iki üretici de yerel yan etki önbelleklerini geri yüklemeden depoda kayıtlı pnpm politikası altında bekleyen bağımlılık derlemelerini çalıştırır. Mühürlü çalışma zamanı, Console ve normalleştirilmiş paket arşivleri eşleşmelidir. Eksik, değişmiş veya uyumsuz hazırlık kanıtı yeterlilik sürecini durdurur. CI ve yerel (native) işler yine kendi hedeflerine özgü derlemelerini gerçekleştirir. Bağımsız `pnpm check:reproducibility` kapısı, herhangi bir hazırlık sağlanmadığında iki sıfırdan derleme gerçekleştirir.

Her çalışma alanı derlemesi içinde `pnpm build`, `scripts/ci/workspace-build.mjs` betiğini çalıştırarak tek bir Turbo grafiğinde `build` ve `build:titan` hedeflerini ister ve planlanan görevler ile girdi özetlerini `.turbo/runs/*.json` dosyalarına karşı doğrular; böylece bildirilen sıralama zorunlu tutulurken paylaşılan ön koşullar yalnızca bir kez çalışır. `pnpm exec xec verify --ci --serial`, kısıtlı derleyicileri yalıtırken doğrulama paketini `--concurrency=1` ve `--workspace-concurrency=1` ile çalıştırır. Tam çalışma alanı test işi, `TURBO_FORCE=true` ile `pnpm test:ci --only` komutunu çalıştırmadan önce bu derlemeyi tamamlar: her normal paket testi önbellekteki sonuçları geri yüklemeden yürütülür ve derleme ön koşulları zaten hazırdır. Olağan geliştirici komutu `pnpm test:ci` ön koşulları derlemeye devam eder. Bu değişiklikler yinelenen işleri ortadan kaldırır; geçen sürüm süresi tamamlanan yerel ve uzak çalıştırmalara bağlıdır.

CI yeniden üretilebilirlik (reproducibility) işi, sabitlenmiş Xec motorunu çağıran `pnpm check:reproducibility` komutunu çalıştırmadan önce aynı dondurulmuş çalışma alanını kurar. Temiz bir çalıştırıcı (runner), global olarak kurulmuş bir Xec'e veya başka bir işin derleme çıktısına bağımlı değildir.

Yönetilen bir kurulumun geçişi için çalışma zamanı yeterliliğini çalıştırın:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` yalnızca CI için tam kaynak dalını iter; Git yayımlaması ayrı yürütülüyorsa bu seçeneği atlayın. Bağımsız derleme karşılaştırması, CI ve yerel (native) geçiş/geri alma eşzamanlı olarak çalışır. `.xec/release-policy.mjs` CI yürütücüsünü ve tam Node sürümlerini seçer. Bu depo GitHub Actions kullanır; uygulama dağıtımı GitHub gerektirmez.

Yeterlilik süreci her sonucu aday commit, önceki arka uç (backend), politika ve derleme Node sürümüne bağlar. Yapılandırılmış tüm CI işlerini ve yapılandırılmış her Node sürümünde yerel (native) geçiş ve geri almayı gerektirir. Bu denetimler çalışma zamanı güncellemelerini kabul eder; tek başına npm kabulü bunları karşılamaz. Kaybolan bir iş akışı tetikleme (workflow dispatch) yanıtı kaydedilmiş niyeti üzerinden uzlaştırılır; komutu tekrarlamak yinelenen bir tetikleme göndermez. Başarısız olan bir yerel çalıştırma başarısız kalır. GitHub çalıştırmasını açıkça yeniden denemeden önce inceleyin; yeterlilik sürdürülürken Xec yeni denemeyi gözlemler.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Hazırlık kanıtları `.release-artifacts/qualification/<commit>/preparation/` altında saklanır: çalışma zamanının `BUILD.json` dosyası üretimi kaydederken, `PREPARATION.json`, `sdk/` ve `sdk-inventory.json` yalnızca Xec kabul edilmiş yığını mühürledikten sonra kesinleştirilir. `BUILD.json` tek başına tüketici kabulü veya yayımlama yetkisi değildir. Yeterlilik dizini, her aşamanın kanıtlarını içeren `qualification.json` dosyasını ve ayrıca kabul edilmiş bağımsız derlemenin `QUALIFICATION.json`, çalışma zamanı ve SDK arşivlerini saklar. Sürdürme sırasında tamamlanmış aşamalar yeniden doğrulanır ve yeniden kullanılır. Kısmi bir derleme dizini tamamlanmış bir makbuz değildir. `--qualify` komutunu tekrarlamak bu çalışma zamanı yeterliliğini sürdürür; paketleri yayımlamaz.

`pnpm exec xec release <version> --status`, derleme, iş akışı tetiklemesi veya makbuz değişikliği olmaksızın kabul edilmiş npm arşivlerini ve yayımlama makbuzlarını denetler. Çalışma zamanı etkinleştirme hazırlığını değil, yayımlama hazırlığını raporlar.

Yerel (native) CI, test edilen gerçek Linux çalışma zamanlarını saklar. Xec bunları indirir; kaynaklarını, çalıştırmasını, denemesini, arşiv sağlama toplamını ve çalışma zamanı özetini (digest) doğrular ve Omnitron'un arşiv doğrulayıcısı ile açar. Harici bir derleme birimi (volume) kullanmak için sürüm checkout'unu, geçici dizini ve paket yöneticisi önbelleklerini o birime yerleştirin. Unix üzerinde Xec, `.release-artifacts` dizininin ve sürüm dizininin sürüm operatörüne ait, `0700` kipine sahip gerçek dizinler olmasını gerektirir. İşlemi, `origin` uzak deposu proje deposuna işaret eden o checkout üzerinden tamamlayın.

Paket hazırlığı; CLI ile Netron React'ı birlikte, eksiksiz herkese açık SDK'yı ve tek başına Lumen'i sınar. Lumen'in SSR, MCP ve tarayıcı denetimleri kurulu paketi ve isteğe bağlı bağımlılıklarını kullanır. `.release-artifacts/<version>/<commit>/` altındaki `release.json`, SHA-512 özetleri ve `NOTES.md` dosyalarını inceleyin.

Mühürlü yığını yayımlayın:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Yayımlama; kabul edilmiş arşiv envanterini, kanonik üretici ve kabul makbuzlarını, kaynak commit'i, tarifi, politikayı ve bağımlılık kilit dosyasını doğrular. Eksik kabul, tamamlanmamış temizlik veya değişmiş kanıt yayımlamayı engeller. Derlemeleri, tüketici denetimlerini veya çalışma zamanı ağacı özetlemesini (hashing) tekrarlamaz; yayımlama süreci kaydedilen üreticiden farklı bir Node sürümü veya ortamı kullanabilir.

Mühürlü arşivleri yalnızca yönetilen yayımlayıcı yükleyebilir. GitHub iş akışı bağımlılıkları anonim olarak indirir ve yayımlama yapamaz. Yerel operatörün, ayrı olarak hazırlanmış bir yığın için bile `main` üzerindeki tam revizyon için başarılı bir kaynak CI itme (push) işlemine ihtiyacı vardır.

### Kayıt defteri erişimi ve kurtarma {#browser-approval-for-a-package-batch}

Orijinal sürüm commit'ini, açıklamalı etiketi (annotated tag) ve `.release-artifacts/`
dizinini koruyun. Geriye ne kaldığına karar vermek için
`pnpm exec xec release "$VERSION" --status` komutunu kullanın.

| Gözlem | Sonraki adım |
| --- | --- |
| `waiting-for-preparation` | Kayıtlı GitHub isteğini bulmak için aynı commit üzerinde orijinal `--ship --managed-registry` komutunu tekrarlayın. |
| `awaiting-acceptance` | Yerel bir hazırlık için `--prepare` komutunu tekrarlayın. Xec mühürlenmiş arşivleri yeniden kullanır. |
| `prepared` | `--finish --managed-registry` kullanın. Xec etiketi göndermeden (push) önce tüm grubu kontrol eder. |
| `partial-publication` | Orijinal yükleme makbuzlarını kontrol edin. Herhangi bir belirsizliği giderdikten sonra tam uzak etiketle `--resume --managed-registry` kullanın. |
| `registry-receipts-complete` | `--published` ile doğrulayın. GitHub sürümü eksikse bunu ayrı olarak kurtarın. |

Belirsiz bir yükleme halihazırda başarıyla tamamlanmış olabilir. Devam etmeden önce
saklanan sürümü kayıt defteri operatörüyle doğrulayın. Günlüğü (journal) bozulmadan koruyun.
Test amacıyla ikinci bir yükleme yapmak güvenli değildir.

Eksik bir GitHub sürümünü kurtarmak için `CHECKOUT` değişkenini, orijinal etiketinin
orijinal arşivleri, notları ve makbuzlarıyla birlikte temiz bir checkout kök dizinine
ayarlayın. Mevcut sürücü etiketi ve indirilen arşivleri doğrular ve GitHub sürümünü
oluşturabilir. Paket yükleyemez veya mevcut bir sürümü değiştiremez.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Gönderilmemiş bir taslağı düzeltme {#correct-an-unsubmitted-draft}

Doğrulama (qualification) yerel hazırlıktan sonra bir kusur bulursa, hazırlanan commit'i
aynı deponun temiz bir checkout'unda orijinal arşivleriyle birlikte koruyun.
Düzeltmeyi `main` üzerinde commit'leyin, ardından `main` üzerinden
`pnpm exec xec release <version> --supersede <old-checkout>` komutunu çalıştırın.
Xec eski mühürlenmiş yapıları (artifacts) doğrular, herhangi bir yayın günlüğünü veya
uzak etiketi reddeder ve eski yerel etiketi compare-and-swap ile kaldırmadan önce
açıklamalı nesneyi `refs/release-attempts/` altında korur. Hiçbir zaman bir npm
sürümünü veya uzak referansı değiştirmez. Ardından yeni commit üzerinde hazırlığı
tekrarlayın. Halihazırda gönderilmiş olan bir sürüm tam olarak aynı baytlarla devam
ettirilmeli veya yeni bir sürüm numarası kullanmalıdır.

### Yönetilen denetleyici güncellemeleri {#managed-controller-updates}

Xec, güncellemeyi Omnitron'un mevcut yaşam döngüsü API'si üzerinden koordine eder.
Arka plan servisi (daemon); rol kontrollerine, değişmez çalışma zamanı sabitlemelerine
(immutable runtime pins), işlem kilitlerine, ilerlemeye ve geri almaya (rollback) sahiptir.
Xec, SSH üzerinden servisleri durdurmaz veya başka bir süreç sahibi (process owner) uygulamaz.

Doğrulanmış checkout üzerinden, seçili kayıtlı uzak düğümleri yayınlanmış bir sürüm
için hazırlayın:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Tarif (recipe), saklanan yerel çalışma zamanlarını (native runtimes) içe aktarır,
eşleşen varyantları hazırlar (stages) ve kalıcı Omnitron planını döndürür. Bunları
etkinleştirmez. Uygulamadan önce bu planı ve etkisini gözden geçirin (incelenen planla
eşleşmesi için `--release <version>`, yönetilen bir kayıt defterinden çekilirken ise
ek olarak `--managed-registry` sağlayarak):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Planlama öncesinde yayınlanmış bir sürümü doğrulamak veya bir commit çalışma zamanını
getirmek için `pnpm exec xec update qualify <version>` veya
`pnpm exec xec update fetch <commit>` komutunu kullanın.

Engellenen veya belirsiz bir işlem makbuzunu korur ve denetleyicinin gerekçesiyle
birlikte sıfır olmayan bir çıkış durumu döndürür. Geçiş (migration) uyumsuzluğu
ayrı bir veritabanı geçişi gerektirir; tarif bu reddi atlamaz.

Bilinen bir planlama isteğini yeniden kullanmak için `--request-id <uuid>` kullanın.
Kaybolan bir etkinleştirme yanıtından sonra bu kimliği inceleyin veya uzlaştırın;
etkinleştirmeyi asla körü körüne tekrar oynatmayın. Başka bir derleyiciden önceden
doğrulanmış bir çalışma zamanı `--runtime <directory>` ile sağlanabilir.
`--cli <executable>` filo denetleyicisi CLI'sını seçer.

Tamamlanmış bir yerel geliştirme grubu için yerel local-sync komutunu (veya yerel
yığın kapsamı değişmediğinde `local-auto` komutunu) kullanın:

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Hazırlık; denetim (supervision), Console ve tam yerel yığın seçimlerinin bir incelemesini
döndürür. Özeti (digest) uygulamak bu uygulamaları yeniden başlatabilir; önce kapsamı
ve kurtarma sınırlamalarını gözden geçirin. Kesinti sonrasında durumu inceleyin. Aday
halihazırda incelenen duruma hizmet veriyorsa, `local-sync --review <sha256> --reconcile`
komutunu kullanın; hiçbir şeyi yeniden başlatmadan tam kabulü gözlemler. Gerektiğinde
`local-sync --review <sha256> --rollback` ile geri yükleme isteğinde bulunun. Süresi
dolmuş bir kabul gözlemi doğrulanmamış olarak kalır ve tek başına başka bir yeniden
başlatmaya yetki vermez. Gruplar arasında doğrulanmış derlemeleri saklamak için
`OMNITRON_DEV_CACHE` değişkenini ayarlayın veya `--cache-dir` kullanın. Durum, uzlaştırma
ve kurtarma işlemleri saklanan kanıtları yeniden kullanır ve yeni bir derleme başlatmaz.
Destekleyici yerel komutlar şunları içerir: `local-stage` (uygulamadan aday yapıları
hazırlar), `local-cleanup` (derleme önbelleklerini incelemek için `--status` veya
en yeni 5 sürümü, yakın zamanda dokunulan ağaçları ve aktif/rollback/Docker referanslarını
korurken `$OMNITRON_HOME/runtime/releases/` altındaki referans verilmeyen kurulu çalışma
zamanlarını kullanımdan kaldırmak için `--installed --status` ve `--installed --review <sha256>`),
`revalidate` (mühürlü bir `--reader-commit` CLI aracılığıyla `stack revalidate --checkout-restart`
çalıştırır), `reattest` (tek bir yerel projenin korumalı başlatmasını onaylar) ve Console
konteyner rezervasyonlarını yönetmek için `local-sync --reserve-console` / `--discard-console`.
Temiz yerel commit'ler `.runtime-build.lock` altında doğrulanmış dondurulmuş bir
`node_modules` ağacını yeniden kullanırken, derleme alanı kontrolleri her 2 saniyede bir
boş alanı örnekler (otomatik macOS disk görüntüsü destekleyici birim algılama dahil;
1–8 GiB aralığına sabitlenen 1/64 kapasite tabanını `OMNITRON_DEV_CACHE_RESERVE_MIB` ile
yükseltebilirsiniz).

Katılımsız Linux dağıtımları ve doğrudan soğuk A→C ana bilgisayar sistemi değişiklikleri
için birleşik dağıtım komutlarını ve başlatıcı oluşturucuyu kullanın:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy`, `kind: 'platform'` (doğrudan A→C Linux geçişleri), `kind: 'owner'`
(ana bilgisayar giriş bakımıyla proje tarafından sağlanan `ownerAdapter`) ve kayıtlı
yığın politikalarını (`stackAuto`) yönetir. `xec host-client`, kayıtlı servis hesabının
CLI'sını çalıştırmak için `runuser` aracılığıyla root yetkilerini bırakan `0700` izinli
bir başlatıcı yazar.

Yalnızca arka uç (backend-only) bir geçiş için aşağıdaki ayrı komutlar yürütme sahibini
(execution owner) korur. Xec, kabul kontrollerinin gereksinimlerini anlayabilmesi için
mühürlü adayın kendi Node ve CLI sürümünü çalıştırır; bu yerel kontrol/uygulama işlemleri
için `--cli` daha eski bir CLI'nın yerini alamaz:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Bu komutlar yürütme sahibini korur. Gerekli bir sahip, koruyucu (guardian) veya şema
geçişi Omnitron tarafından bildirilir ve kendi gözden geçirilmiş planını izlemelidir;
hiçbir zaman sessizce bir arka uç güncellemesinin içine katılmaz. Dağıtım yapılandırması
gerektirdiğinde Console konteynerini güncellemek de ayrı bir servis işlemidir.

CI provası, sürümü gerçek Xec CLI üzerinden bir geri döngü (loopback) kayıt defterine
karşı yürütür. Kısmi yayınlama, gecikmeli görünürlük, çakışan özetler (digests) ve tam
Git referanslarını kapsar. Doğrulama testleri; başarısız ve atlanmış işleri, kaybolan
dağıtım yanıtlarını, devam ettirilen derlemeleri ve eksik kanıtları kapsar. Güncelleme
testleri ise planlamanın bir arka ucu etkinleştiremeyeceğini ve belirsiz etkinleştirmenin
tekrarlanmadığını doğrular.

## Sorun bildirme {#report-a-problem}

Bir [kaynak sorun bildiriminde](https://github.com/omnitron-dev/omni/issues/new) paket
sürümlerini, Node.js sürümünü, işletim sistemini, beklenen davranışı, gözlemlenen davranışı
ve minimal bir yeniden oluşturma örneğini (minimal reproduction) ekleyin.
Dokümantasyon sorunlarını [web sitesi deposunda](https://github.com/omnitron-dev/website/issues/new)
bildirin. Güvenlik bildirimleri için [güvenlik politikasını](./security.md) izleyin.

Katkılar projenin MIT lisansını kullanır.
