---
id: "tr/lumen/this-site"
slug: "/tr/docs/lumen/this-site"
title: "Bu kılavuz nasıl oluşturulur"
description: "omnitron.dev'in sayfalarını, yerel aramasını ve Markdown dışa aktarımlarını nasıl derlediğini, doğruladığını ve yayımladığını görün."
locale: "tr"
canonicalId: "lumen/this-site"
canonicalSha256: "b9932b08d224ddab"
---

# Bu kılavuz nasıl oluşturulur {#how-this-manual-is-built}

Bu depo, Lumen'in standart CLI'ını kullanır. Yerleşimi, Lumen gezinme bileşenlerini ve Omnitron Console tarafından kullanılan ortak Prism kimliğini temel alır.

## Derleme yolu {#the-build-path}

1. Yerleşik Xec `build` görevi Lumen'i çalıştırır, ardından üretilen rotaları doğrular. `lumen.config.ts` belge ve sayfa dizinlerini, SSR yerleşimini, paylaşılan island kayıt defterini ve istemci giriş noktasını tanımlar.
2. Lumen korpusu ayrıştırır, herkese açık rotaları çözümler ve dahili bağlantılar ile çapa hedeflerini kontrol eder.
3. Herkese açık hedef kitle projeksiyonu HTML, arama ve Markdown dışa aktarımlarını sağlar.
4. Kayıtlı React örnekleri, tembel yüklenen modüller dahil olmak üzere derleme sırasında sayfa bağlamıyla işlenir. Vite, bildirilen istemci giriş noktasını paketler; `LumenShell`, etkileşimli karşılığı commit edilene kadar statik önizlemeyi görünür tutar.
5. Tamamlanan üretim, tüm envanteri yazıldıktan sonra önceki çıktının yerini alır. Başarısız bir içerik kontrolü önceki üretimi korur.

Bu statik kılavuzu okumak veya içinde arama yapmak için herhangi bir uygulama RPC'si gerekmez.

Derleme, kontrol, önizleme, geliştirme ve korpus dışa aktarma komutları, `import.meta.glob` ve ham kaynak içe aktarmaları dahil olmak üzere aynı çalıştırılabilir proje grafiğini yükler. Programatik entegrasyonlar `withLumenProject(root, async ({ config, build }) => { ... })` kullanır ve işlerini bu geri çağrı (callback) dönmeden önce tamamlar.

Vite güvenilir yapılandırmayı, yerleşimi ve oluşturucuyu (renderer) birlikte derler. Yerel bileşenler ve içe aktarılan paketler projenin React eş bağımlılıklarını paylaşır. Lumen, derlemeler ve önizleme başlangıcı sırasında tembel içe aktarmalar dahil derlenmiş sunucu modüllerini bellekte tutar. Bu sayede her JavaScript parçası (chunk) için bir disk yazma işleminden tasarruf edilir. Yayımlanan dosyalar, envanter ve önizleme anlık görüntüsü yine de disk alanı gerektirir.

Tarayıcı kaynakları `clientEntry`, `stylesheets` veya `publicDir` üzerinden dahil edilir. Sunucu yerleşimi veya kayıtlı örnekler tarafından içe aktarılan CSS'ler, göreli yazı tipleri ve görselleriyle birlikte aynı doğrulanmış çıktı üretimine girer. Derleyici tembel modül sınırlarını korur; böylece ertelenmiş bir tarayıcı bileşeni, ilgisiz bir statik önizleme derlenirken değerlendirilmez. Kaynak URL'lerinin sunucu tarafındaki JavaScript içe aktarmaları satır içi varlıklar (inline assets) veya açık herkese açık URL'ler gerektirir; çakışan üretilmiş dosyalar derlemeyi başarısız kılar.

### Tarayıcının kullanacağı yazı tipini önceden yükleyin {#client-asset-url}

Bir istemci stil sayfasının `./book.woff2` dosyasına başvurduğunu ve bu dosyanın yerleşim modülünüzün yanında yer aldığını varsayın. İstemci derlemesi bu dosyayı bir içerik özetiyle (hash) yeniden adlandırabilir. Sunucu yerleşiminde, ön yüklemenin ve stil sayfasının aynı dosyayı istemesi için üretilen URL'yi `clientAssetUrl`'den isteyin.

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

Bu sorgulama yeni bir dosya üretmez. URL halihazırda dağıtım önekini içerir. İkili dosya satır içine alınmışsa, kaynak birden fazla çıktıya eşleniyorsa, dosya eksikse veya istemcinin derleme üstverisi yoksa ön yüklemeyi atlayın. Tarayıcının ağ (Network) panelinde `woff2` ile filtreleyin ve ilk ziyarette ön yükleme ile CSS'in tek bir isteği paylaştığını doğrulayın.

Aynı varlık dizinindeki özdeş sunucu ve istemci stil sayfaları için Lumen her iki konumda da tek bir URL'yi yeniden kullanabilir. Her iki bağlantıyı da korumak CSS basamaklamasını (cascade) muhafaza eder. Farklı dizinler göreli URL'leri farklı çözümleyebileceğinden bu kaynaklar ayrı tutulur.

Lumen ayrıca bir sayfayı işlerken Prism'in [tema başlatıcısını](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) ve [kenar çubuğu konumlandırmasını](../frontend/prism/components.md#sidebar-position) toplar. Her ikisi de ikinci bir site betiğine ihtiyaç duymaz.

### Tam bir üretimi değiştirme {#replace-generation}

Yayımlama işlemi, önceki çıktıyı taşımadan önce küçük bir kurtarma günlüğü (recovery journal) kalıcı olarak kaydeder. Bir kesintinin ardından bir sonraki derleme veya sunma işlemi, yeni üretimin tamamını korumadan veya önceki üretimin tamamını geri yüklemeden önce sahipliği ve dosya özetlerini (hash) doğrular. `lumen serve`, kapatılana kadar doğrulanmış bir anlık görüntüyü tutar; daha sonraki bir derlemeyi önizlemek için onu yeniden başlatın. Yeniden derleme sırasında başka bir geliştirme sunucusunu bu değişebilir çıktı dizinine yönlendirmeyin. Bu işlem, yerel macOS veya Linux dosya sisteminde kısa bir yeniden adlandırma aralığıyla kurtarılabilir dizin değişimidir; Windows üzerinde yayımlama desteklenmez.

## Neler etkileşimlidir {#what-is-interactive}

- Üst bilgi (header) Lumen'in yerel arama iletişim kutusunu açar.
- Standart Prism örnekleri, başlangıç önizlemelerini ve kaynak kodlarını statik HTML içine dahil eder. Kontrolleri, işleyiciler hazır olduğunda etkinleşir. Anlık (immediate) örnekler, eşzamansız yüklemenin Lumen'in dış sınırına ulaşmasına izin verir ve bu sınır tam statik önizlemeyi korur; önizlemeyi bir yükleme yer tutucusuyla değiştirmezler. Yalnızca tarayıcıda çalışan kütüphaneler gerektiren örnekler ise derleme sırasında sessizce başarısız olmak yerine açıkça **Örneği yükle** seçeneğini sunar.
- [Lumen mimari gezgini](./architecture.md#explore-the-pipeline), aynı Prism örnek kayıt defterini kullanarak tekrarlanabilir derleyici/korpus çıktılarını ve gerçek bir yerel React etkileşimini gösterir.
- API dizini, üretilen herkese açık sembolleri pakete, içe aktarma yoluna ve türe göre filtreler.
- Yazım kılavuzu, düzenlenebilir JavaScript'i sınırlı bir QuickJS worker içinde çalıştırır ve gerçek tarayıcı motoruyla bir Mermaid diyagramı çizer.
- Tür ek açıklamaları ve matematiksel dizgi derleme sırasında oluşturulur ve JavaScript olmadan da okunabilir kalır.
- Tema menüsü Açık (Light), Koyu (Dark) ve Sistem (System) seçeneklerini sunar. Seçilen modu hatırlar; Sistem seçeneği işletim sistemi tercihindeki değişiklikleri izler. Ortak renk belirteçleri (token) istemci bağlanmadan (mount) önce uygulanır ve canlı tema güncellemelerini PrismProvider yönetir.
- Üst bilgi işareti (header mark), üzerine gelindiğinde veya klavyeyle odaklanıldığında açılır ve ardından eski haline döner. Azaltılmış hareket (reduced motion) istendiğinde sabit kalır.
- API envanteri yalnızca kendi island'ı sayfada mevcut olduğunda getirilir.
- Etkin bölüm masaüstünde ve mobilde belgeyi takip eder. İçerik haritası (breadcrumbs) bağlantıları yayımlanmış üst sayfalara gider. Dar bir ekranda **Bu sayfada** menüsü bölüm bağlantılarını ve Markdown dışa aktarımını açar. Bölümü olmayan sayfalarda **Sayfa seçenekleri** sunulur.
- Önceki ve Sonraki bağlantıları, sol menüyü okuma sırasıyla takip eder. Bir bağlantı kategori sınırını aştığında yön satırı hedef kategoriyi adlandırır.
- Gezinme ve sayfa içerikleri sıradan bağlantılar ve statik HTML olarak kalır. Tema ve arama kontrolleri istemci işleyicileri hazır olduktan sonra etkinleşir; belge ve gezinme JavaScript olmadan da kullanılabilir kalır.

API envanteri, herkese açık paket bildirimlerinden (manifest) ve TypeScript yeniden dışa aktarmalarından (re-export) üretilir. Her giriş noktasının bir kılavuza sahip olduğunu doğrular; ancak her davranışın eksiksiz bir örneğine sahip olduğunu kanıtlamaz.

## Hem insanlar hem araçlar için bir sayfa {#a-page-for-people-and-tools}

Bu bölümdeki etkileşimli okuma biçimi sekmeleri ve doğrudan Markdown yansı bağlantıları Lumen 0.4.8 veya üzerini gerektirir.

Yazım kılavuzu için bir biçim seçin. Üç bağlantının tamamı statik belgenin bir parçasıdır. Sekmeleri değiştirmek için ok tuşlarını veya her iki uca atlamak için Home ve End tuşlarını kullanın.

:::tabs{label="Herkese açık okuma biçimleri"}
:::tab{label="HTML" value="html"}
Diyagramı ve deneme alanını (playground) denemek için [yazım kılavuzunu](./authoring.md) kullanın.
:::
:::tab{label="Markdown" value="markdown"}
Metnini ve kodunu yeniden kullanmak için [Markdown olarak yazım kılavuzunu](/tr/docs/lumen/authoring.md) okuyun.
:::
:::tab{label="Ajan dizini" value="agents"}
Herkese açık belgeleri [ajan dizininde](https://omnitron.dev/llms.txt) bulun.
:::
:::

Aşağıdaki Markdown bu grubu üretir. Aynı seçimin okuyucuyu takip etmesi gerektiğinde tek bir sayfadaki birden fazla gruba ortak bir `syncKey` ekleyin. Eşleşen seçimlere aynı `value` değerini verin.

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

Geçiş (migration) işlemi, önceki derlenmiş sitenin rota ve çapa envanterini `migration/url-contract.json` dosyasına kaydeder. Doğrulama, yeni çıktıyı bu sözleşmeyle karşılaştırır ve üretilen HTML'deki parça hedefleri (fragment targets) dahil dahili bağlantıları kontrol eder. İçerik değişiklikleri, dışarıdan yararlanılan çapaları korumalı veya açıkça gözden geçirilmiş bir yönlendirme sağlamalıdır.

### Yerleşim, arama ve geçiş paketleri {#layout-search-and-migration-packages}

Bu site sayfa kabuğunu ve yerel aramayı `@omnitron-dev/lumen-ui` paketinden oluşturur ve `@omnitron-dev/lumen-migrate` ile Docusaurus rota denkliğini korur:

| Giriş noktası | Temel dışa aktarmalar |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (`translationMissing` ve `sectionMissing` öğelerini 8 yerleşik kataloğun tamamında içerir), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Mevcut bir Docusaurus korpusunu dönüştürmek ve birebir rota ile çapa denkliğini doğrulamak için komut satırından `@omnitron-dev/lumen-migrate` paketini çalıştırın:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Geçiş sözleşmesi ve güvenlik sınırları (`@omnitron-dev/lumen-migrate`):**

- **Hazırlık (staging) ve hedef sahipliği:** `docusaurus`, dosyaları önce özel bir `.lumen-migrate-stage-*` dizinine dönüştürür ve **mevcut olmayan** bir `targetDir` dizinini münhasıran sahiplenmeden önce rota/çapa denkliğini doğrular (`mkdir` kipi `0700`; boş olanlar dahil mevcut dizinler ve sembolik bağlantılar reddedilir ve üst dizin halihazırda mevcut olmalıdır). `targetDir` içine kopyalama işlemi atomik bir dizin değişimi **değildir**: başarısız bir kopyalama, operatör incelemesi için hem hazırlık yolunu hem de sahiplenilmiş eksik hedefi korur. Kaynak ve hedef ayrı, çakışmayan fiziksel yollar olmalıdır; kaynak salt okunur kalır.
- **Dönüştürme kapsamı ve sınırları:** Mevcut olduğunda `<sourceDir>/docs` dizinini (aksi halde `<sourceDir>` dizinini) seçer, `.md`/`.mdx`/`.pdx` dosyalarını `.pdx` biçimine dönüştürür ve diğer varlıkları bayt bayt kopyalar. Yapılandırma ve kenar çubuğu ayrıştırması kesinlikle statiktir — dinamik JS/TS ifadeleri açıkça başarısız olur; özel React bileşenleri, eklentiler, temalar ve `package.json` dönüştürülmez. Kabul sınırları (`DOCUMENTATION_LIMITS`) girdileri `10,000` öğe, `64` dizin seviyesi, dosya başına `16 MiB` ve toplam `128 MiB` ile sınırlar. `verify`, herhangi bir eksik rota veya çapa denkliği uyuşmazlığında `1` çıkış koduyla sonlanır. Dışa aktarılan temel türler arasında `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` ve `SidebarItem` birleşimi (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`) yer alır.

## Etkileşimli kılavuzlar nasıl çalışır {#interactive-guides}

[HTTP adım adım kılavuzu](../getting-started/quickstart.md#inside-the-call), yayımlanan SDK'dan yakalanmış iki çağrıyı kullanır. Her ikisi de aynı yerel Titan servisine gider. Yalnızca istemcinin talep ettiği sürüm değişir. Sayfa, canlı bir API olmadan isteği, yanıtı ve eşleşen tanımlayıcıları gösterebilir.

[Yığın komut oluşturucu](../omnitron/cli.md#inspect-one-stack) adları ve salt okunur seçenekleri tarayıcıda biçimlendirir. Lumen bir örneği sunucuda işler, ardından siz ona ulaştığınızda kontrolleri etkinleştirir. Yerleşim, ortak Prism paletini, başlık gezinmesini ve kopyalama kontrollerini kullanır. Ortak SSR stilleri her derlemede bir kez parmak iziyle işaretlenir (fingerprint). Sıradan kod listelemeleri ekstra satır sarmalayıcılarını dışarıda bırakırken, ek açıklamalı örnekler bunları korur.

## Kaynak ve dağıtım {#source-and-distribution}

Web sitesi ve framework ayrı depolarda yer alır. Okuyucular HTML,
Markdown ve ajan indeksini hesap olmadan kullanabilir. Pages derlemesi
paketleri [Omnitron kayıt defterinden](../getting-started/package-registry.md) anonim olarak indirir.
Paket yöneticisi arşivlerini kilit dosyalarıyla doğrular ve kilitli
paket sürümlerini OSV ile kontrol eder. Yalnızca kabul edilen statik çıktı Pages'e gönderilir.

CI, web sitesinin kilit dosyasından yayınlanmış
Lumen ve Prism sürümlerini kurar, ardından dokümantasyonu
`src/data/api-index.json` dosyasında kayıtlı tam Omni commit'ine göre doğrular. Bu commit
daha yeni platform API'lerini içerebilir ancak web sitesi push edilmeden önce GitHub'da
mevcut olmalıdır. API indeksi, bildirim bağlantıları için aynı revizyonu
kullanır. Yerel kaynak kontrolünün başarılı olması, CI'ın bunu çekebileceğini garanti etmez.

Geliştirme kopyası için normal Omnitron SDK iş akışını, dağıtım için ise yayınlanmış
paket sürümlerini kullanın. Yayınlanmamış bir SDK adayı açıkça kalifiye
edilmelidir; yerel bir bağımlılık bağlantısı, yeniden üretilebilir bir
kayıt defteri kurulumunun kanıtı değildir. Canlı örnekler kilitli renderer ile çalışmalıdır.

Proje iş akışı için [katkıda bulunma](../community/contributing.md) ve desteklenen sürümler için [uyumluluk](../reference/compatibility.md) sayfalarına bakın.


## Ayrıca bakınız {#see-also}

- [Lumen mimarisi](./architecture.md)
- [Çalışan vitrin](./showcase.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [İçerik yazımı](./authoring.md)
