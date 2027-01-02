---
id: "tr/lumen/this-site"
slug: "/tr/docs/lumen/this-site"
title: "Bu kılavuz nasıl oluşturuluyor"
description: "omnitron.dev'in sayfalarını, yerel aramayı ve Markdown dışa aktarımlarını nasıl oluşturduğunu, doğruladığını ve yayımladığını görün."
locale: "tr"
canonicalId: "lumen/this-site"
canonicalSha256: "2411a0b353e9e176"
---

# Bu kılavuz nasıl oluşturuluyor {#how-this-manual-is-built}

Bu depo, Lumen'in standart CLI'ını kullanır. Sayfa düzeni, Lumen gezinme bileşenlerini ve Omnitron Console tarafından kullanılan ortak Prism kimliğini temel alır.

## Derleme yolu {#the-build-path}

1. Yerel Xec `build` görevi Lumen'i çalıştırır, ardından üretilen rotaları doğrular. `lumen.config.ts`; belge ve sayfa dizinlerini, tutarlı tarayıcı sekme başlıkları için `titleTemplate: '{title} · {site}'` ayarını, 16 dilin tamamında 1 MiB'lık parçalar hâlinde dil başına bir `llms-full.txt` kataloğu için `llmsFull: { mode: 'split', maxBytes: 1_048_576 }` yapılandırmasını, SSR düzenini, paylaşılan island kayıt defterini ve istemci giriş noktasını tanımlar.
2. Lumen derlemi ayrıştırır, herkese açık rotaları çözümler ve iç bağlantılarla çapa hedeflerini denetler.
3. Herkese açık hedef kitle projeksiyonu HTML, arama ve Markdown dışa aktarımlarını sağlar.
4. Kayıtlı React örnekleri, tembel yüklenen modüller de dâhil olmak üzere derleme sırasında sayfa bağlamıyla birlikte işlenir. Vite tanımlanan istemci girişini paketler; `LumenShell`, etkileşimli karşılığı commit edilene kadar statik önizlemeyi görünür tutar.
5. Tamamlanan nesil, envanterinin tamamı yazıldıktan sonra önceki çıktının yerini alır. Başarısız bir içerik denetimi önceki nesli korur.

Bu statik kılavuzu okumak veya içinde arama yapmak için herhangi bir uygulama RPC'si gerekmez.

Derleme, denetim, önizleme, geliştirme ve derlem dışa aktarma komutları; `import.meta.glob` ve ham kaynak içe aktarımları dâhil olmak üzere aynı yürütülebilir proje grafiğini yükler. Programatik entegrasyonlar `withLumenProject(root, async ({ config, build }) => { ... })` işlevini kullanır ve bu geri çağırma dönmeden önce işlerini tamamlar.

Vite güvenilir yapılandırmayı, düzeni ve işleyiciyi birlikte derler. Yerel
bileşenler ve içe aktarılan paketler projenin React eş bağımlılıklarını paylaşır. Lumen,
tembel içe aktarımlar da dâhil olmak üzere derlenmiş sunucu modüllerini derlemeler ve önizleme başlangıcı sırasında
bellekte tutar. Bu, her JavaScript parçası için bir yazım işleminden tasarruf sağlar. Yayımlanan dosyalar,
envanter ve önizleme anlık görüntüsü yine de disk alanı gerektirir.

Tarayıcı kaynakları `clientEntry`, `stylesheets` veya `publicDir` üzerinden girer. Sunucu düzeni veya kayıtlı örnekler tarafından içe aktarılan CSS, göreli yazı tipleri ve görselleri de dâhil olmak üzere aynı doğrulanmış çıktı nesline katılır. Derleyici tembel modül sınırlarını korur; böylece ertelenmiş bir tarayıcı bileşeni, ilgisiz bir statik önizleme oluşturulurken değerlendirilmez. Kaynak URL'lerinin sunucu tarafı JavaScript içe aktarımları satır içi varlıklar veya açık herkese açık URL'ler gerektirir; çakışan üretilmiş dosyalar derlemeyi başarısız kılar.

### Tarayıcının kullanacağı yazı tipini önceden yükleyin {#client-asset-url}

Bir istemci stil sayfasının `./book.woff2` dosyasına başvurduğunu ve bu dosyanın
düzen modülünüzün yanında durduğunu varsayın. İstemci derlemesi bu dosyayı bir içerik
karmasıyla yeniden adlandırabilir. Sunucu düzeninde, ön yükleme ile stil sayfasının aynı
dosyayı istemesi için üretilen URL'yi `clientAssetUrl`'den isteyin.

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

Bu arama yeni dosya üretmez. URL zaten dağıtım ön ekini içerir.
İkili dosya satır içine gömüldüyse, kaynak birden fazla çıktıya eşleniyorsa,
dosya eksikse veya istemcide derleme meta verisi yoksa ön yüklemeyi atlayın.
Tarayıcının ağ panelinde `woff2` ile filtreleme yapın ve soğuk bir ziyarette
ön yükleme ile CSS'in aynı isteği paylaştığını doğrulayın.

Aynı varlık dizinindeki özdeş sunucu ve istemci stil sayfaları için
Lumen her iki konumda da tek bir URL'yi yeniden kullanabilir. Her iki bağlantıyı da korumak
basamaklamayı muhafaza eder. Farklı dizinler göreli URL'leri farklı çözümleyebileceğinden
bu kaynaklar ayrı tutulur.

Lumen ayrıca bir sayfayı işlerken Prism'in [tema başlatıcısını](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)
ve [kenar çubuğu konumlandırmasını](../frontend/prism/components.md#sidebar-position) da
toplar. İkisi için de ikinci bir site betiğine gerek yoktur.

### Tam bir nesli değiştirme {#replace-generation}

Yayımlama, önceki çıktıyı taşımadan önce küçük bir kurtarma günlüğü kalıcı hâle getirir.
Bir kesintinin ardından bir sonraki derleme veya sunum, tam yeni nesli korumadan
ya da tam önceki nesli geri yüklemeden önce sahipliği ve dosya karmalarını
doğrular. `lumen serve`, kapatılana kadar doğrulanmış bir anlık görüntüyü tutar; sonraki
bir derlemeyi önizlemek için yeniden başlatın. Yeniden derleme sırasında başka bir
geliştirme sunucusunu değiştirilebilir çıktıya yönlendirmeyin. Bu, yerel bir macOS veya
Linux dosya sisteminde kısa bir yeniden adlandırma boşluğu içeren kurtarılabilir dizin
değiştirmedir; Windows'ta yayımlama desteklenmez.

## Neler etkileşimlidir {#what-is-interactive}

- Üst bilgi, Lumen'in yerel arama iletişim kutusunu açar.
- Standart Prism örnekleri, ilk önizlemelerini ve kaynak kodlarını statik HTML içinde barındırır. İşleyiciler hazır olduğunda denetimleri etkinleşir. Anlık örnekler, eşzamansız yüklemenin tam statik önizlemeyi koruyan Lumen'in dış sınırına ulaşmasına izin verir; önizlemeyi bir yükleme yer tutucusuyla değiştirmezler. Yalnızca tarayıcıya özgü kütüphaneler gerektiren örnekler, derleme sırasında sessizce başarısız olmak yerine açıkça **Örneği yükle** seçeneğini sunar.
- [Lumen mimari gezgini](./architecture.md#explore-the-pipeline), aynı Prism örnek kayıt defterini kullanarak yeniden üretilebilir derleyici/derlem çıktıları ve gerçek bir yerel React etkileşimi görüntüler.
- API dizini, üretilen herkese açık sembolleri pakete, içe aktarma yoluna ve türe göre filtreler.
- Yazarlık kılavuzu, düzenlenebilir JavaScript'i sınırlı bir QuickJS worker'ı içinde çalıştırır ve gerçek tarayıcı motoruyla bir Mermaid diyagramı işler.
- Tür ek açıklamaları ve matematiksel dizgi derleme sırasında üretilir ve JavaScript olmadan da okunabilir kalır.
- Tema menüsü Açık, Koyu ve Sistem seçeneklerini sunar. Seçilen modu hatırlar;
  Sistem işletim sistemi tercihindeki değişiklikleri izler. Ortak renk belirteçleri
  istemci bağlanmadan önce uygulanır ve canlı tema güncellemelerini PrismProvider yönetir.
- Üst bilgi işareti fareyle üzerine gelindiğinde veya klavye odağı aldığında açılır ve sonrasında eski hâline döner.
  Azaltılmış hareket istendiğinde hareketsiz kalır.
- API envanteri yalnızca sayfada kendi island'ı mevcut olduğunda getirilir.
- Etkin bölüm masaüstünde ve mobilde belgeyi takip eder. Gezinti yolu yayımlanmış üst sayfalara bağlantı verir. Dar bir ekranda **Bu sayfada** menüsü bölüm bağlantılarını ve Markdown dışa aktarımını açar. Bölümü olmayan sayfalar **Sayfa seçenekleri** sunar.
- Önceki ve Sonraki bağlantıları okuma sırasına göre sol menüyü takip eder. Bir bağlantı kategori sınırını geçtiğinde yön satırı hedef kategoriyi adlandırır.
- Gezinme ve sayfa içerikleri standart bağlantılar ve statik HTML olarak kalır. Tema ve
  arama denetimleri istemci işleyicileri hazır olduktan sonra etkinleşir; belge ve
  gezinme JavaScript olmadan da kullanılabilir kalır.

API envanteri herkese açık paket bildirimlerinden ve TypeScript yeniden dışa aktarımlarından üretilir. Her giriş noktasının bir kılavuzu olduğunu denetler; her davranışın eksiksiz bir örneği olduğunu kanıtlamaz.

## Hem insanlar hem araçlar için bir sayfa {#a-page-for-people-and-tools}

Bu bölümdeki etkileşimli okuma biçimi sekmeleri ve doğrudan Markdown ayna bağlantıları Lumen 0.4.8 veya üzerini gerektirir.

Yazarlık kılavuzu için bir biçim seçin. Üç bağlantının tamamı statik belgenin bir parçasıdır. Sekmeleri değiştirmek için ok tuşlarını veya her iki uca atlamak için Home ve End tuşlarını kullanın.

:::tabs{label="Herkese açık okuma biçimleri"}
:::tab{label="HTML" value="html"}
Diyagramı ve oyun alanını denemek için [yazarlık kılavuzunu](./authoring.md) kullanın.
:::
:::tab{label="Markdown" value="markdown"}
Metnini ve kodunu yeniden kullanmak için [Markdown biçimindeki yazarlık kılavuzunu](/tr/docs/lumen/authoring.md) okuyun.
:::
:::tab{label="Ajan dizini" value="agents"}
Herkese açık belgeleri [ajan dizininde](https://omnitron.dev/llms.txt) bulun.
:::
:::

Aşağıdaki Markdown bu grubu üretir. Aynı seçimin okuyucuyu takip etmesi gerektiğinde tek bir sayfadaki birden çok gruba ortak bir `syncKey` ekleyin. Eşleşen seçimlere aynı `value` değerini verin.

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## Herkese açık bağlantıları koruma {#preserving-public-links}

Geçiş, önceden derlenmiş sitenin rota ve çapa envanterini `migration/url-contract.json` dosyasına kaydeder. Doğrulama, yeni çıktıyı bu sözleşmeyle karşılaştırır ve parça hedefleri dâhil olmak üzere üretilen HTML'deki iç bağlantıları denetler. İçerik değişiklikleri dışarıdan yararlı çapaları korumalı veya açıkça gözden geçirilmiş bir yönlendirme sağlamalıdır.

### Düzen, arama ve geçiş paketleri {#layout-search-and-migration-packages}

Bu site sayfa kabuğunu ve yerel aramasını `@omnitron-dev/lumen-ui` paketinden oluşturur
ve `@omnitron-dev/lumen-migrate` ile Docusaurus rota eşitliğini korur:

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (8 yerleşik kataloğun tamamında `translationMissing` ve `sectionMissing` öğelerini içerir), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Mevcut bir Docusaurus derlemini dönüştürmek ve tam rota ile çapa eşitliğini doğrulamak için
komut satırından `@omnitron-dev/lumen-migrate` paketini çalıştırın:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Geçiş sözleşmesi ve güvenlik sınırları (`@omnitron-dev/lumen-migrate`):**

- **Hazırlık ve hedef sahipliği:** `docusaurus`, dosyaları önce özel bir
  `.lumen-migrate-stage-*` dizinine dönüştürür ve **mevcut olmayan** bir
  `targetDir` dizinini münhasıran sahiplenmeden önce rota/çapa eşitliğini doğrular
  (`mkdir` modu `0700`; mevcut dizinler — boş olanlar bile — ve sembolik bağlantılar
  reddedilir ve üst dizinin zaten var olması gerekir). `targetDir` içine kopyalama
  atomik bir dizin değişimi **değildir**: başarısız bir kopyalama, operatör incelemesi
  için hem hazırlık yolunu hem de sahiplenilmiş eksik hedefi korur. Kaynak ve hedef
  ayrı, örtüşmeyen fiziksel yollar olmalıdır; kaynak salt okunur kalır.
- **Dönüştürme kapsamı ve sınırları:** Mevcut olduğunda `<sourceDir>/docs` dizinini
  (aksi hâlde `<sourceDir>` dizinini) seçer, `.md`/`.mdx`/`.pdx` dosyalarını `.pdx`
  biçimine dönüştürür ve diğer varlıkları bayt bayt kopyalar. Yapılandırma ve kenar
  çubuğu ayrıştırması kesinlikle statiktir — dinamik JS/TS ifadeleri açıkça başarısız
  olur ve özel React bileşenleri, eklentiler, temalar ve `package.json` dönüştürülmez.
  Kabul sınırları (`DOCUMENTATION_LIMITS`) girdileri `10,000` girdi, `64` dizin
  düzeyi, dosya başına `16 MiB` ve toplam `128 MiB` ile sınırlar. `verify`, herhangi bir
  eksik rota veya çapa eşitliği uyuşmazlığında `1` çıkış koduyla sonlanır. Dışa aktarılan
  temel türler arasında `MigrationOptions`, `MigrationResult`, `ParityReport`,
  `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` ve `SidebarItem`
  birleşimi (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`,
  `SidebarAutogeneratedItem`) yer alır.

## Etkileşimli kılavuzlar nasıl çalışır {#interactive-guides}

[HTTP adım adım anlatımı](../getting-started/quickstart.md#inside-the-call)
yayımlanan SDK'dan yakalanmış iki çağrı kullanır. Her ikisi de aynı yerel
Titan hizmetine gider. Yalnızca istemci tarafından istenen sürüm değişir. Sayfa,
canlı bir API olmadan isteği, yanıtı ve eşleşen tanımlayıcıları gösterebilir.

[Yığın komutu oluşturucusu](../omnitron/cli.md#inspect-one-stack) tarayıcıda
adları ve salt okunur seçenekleri biçimlendirir. Lumen sunucuda bir örnek işler,
ardından siz ona ulaştığınızda denetimleri etkinleştirir. Düzen ortak Prism
paletini, başlık gezinmesini ve kopyalama denetimlerini kullanır. Ortak SSR
stilleri derleme başına bir kez parmak iziyle etiketlenir. Standart kod listeleri
fazladan satır sarmalayıcılarını atlar, açıklamalı örnekler ise bunları korur.

## Kaynak ve dağıtım {#source-and-distribution}

Web sitesi ve çatı ayrı depolarda yer alır. Okuyucular HTML, Markdown ve ajan
dizinini hesap oluşturmadan kullanabilir. Pages derlemesi, paketleri
[Omnitron kayıt defterinden](../getting-started/package-registry.md) anonim
olarak indirir. Paket yöneticisi arşivlerini kilit dosyalarına göre doğrular
ve kilitli paket sürümlerini OSV ile denetler. Yalnızca kabul edilen statik
çıktı Pages'a gönderilir.

CI, web sitesinin kilit dosyasından yayımlanan Lumen ve Prism sürümlerini
kurar, ardından dokümantasyonu `src/data/api-index.json` dosyasında kayıtlı
olan tam Omni commit'ine göre doğrular. Bu commit daha yeni platform
API'lerini içerebilir, ancak web sitesi push edilmeden önce GitHub üzerinde
hâlihazırda erişilebilir olmalıdır. API dizini, bildirim bağlantıları için aynı
revizyonu kullanır. Yerel kaynak denetiminin başarılı olması, CI'ın bu kaynağı
getirebileceğini göstermez.

Geliştirme kopyası için normal Omnitron SDK iş akışını, dağıtım için ise
yayımlanmış paket sürümlerini kullanın. Yayımlanmamış bir SDK adayı açıkça
doğrulanmalıdır; yerel bir bağımlılık bağlantısı, yeniden üretilebilir bir kayıt
defteri kurulumunun kanıtı değildir. Canlı örnekler kilitli işleyici (renderer)
ile çalışmalıdır.

Proje iş akışı için [katkıda bulunma](../community/contributing.md) sayfasına, desteklenen sürümler için ise [uyumluluk](../reference/compatibility.md) sayfasına bakın.


## Ayrıca bakınız {#see-also}

- [Lumen mimarisi](./architecture.md)
- [Çalışan vitrin](./showcase.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [İçerik yazımı](./authoring.md)
