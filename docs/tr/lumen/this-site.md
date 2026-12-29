---
id: "tr/lumen/this-site"
slug: "/tr/docs/lumen/this-site"
title: "Bu kılavuz nasıl oluşturulur"
description: "omnitron.dev sitesinin sayfalarını, yerel aramasını ve Markdown dışa aktarımlarını nasıl derlediğini, doğruladığını ve yayımladığını görün."
locale: "tr"
canonicalId: "lumen/this-site"
canonicalSha256: "49b182d3f56d0d06"
---

# Bu kılavuz nasıl oluşturulur {#how-this-manual-is-built}

Bu depo, Lumen'in standart CLI'ını kullanır. Sayfa yerleşimi Lumen gezinme bileşenlerinden ve Omnitron Console tarafından kullanılan ortak Prism kimliğinden yararlanır.

## Derleme yolu {#the-build-path}

1. Yerel Xec `build` görevi önce Lumen'i çalıştırır, ardından üretilen rotaları doğrular. `lumen.config.ts` dosyası belge ve sayfa dizinlerini, SSR yerleşimini, paylaşılan island kayıt defterini ve istemci giriş noktasını bildirir.
2. Lumen derlemi ayrıştırır, genel rotaları çözer ve dahili bağlantılar ile çapaları denetler.
3. Genel kitle projeksiyonu HTML, arama ve Markdown dışa aktarımlarını sağlar.
4. Kayıtlı React örnekleri, tembel yüklenen modüller dahil olmak üzere derleme sırasında sayfa bağlamıyla birlikte oluşturulur. Vite bildirilen istemci giriş noktasını paketler; `LumenShell`, etkileşimli karşılığı commit edilene kadar statik önizlemeyi görünür tutar.
5. Tamamlanan nesil, tüm envanteri yazıldıktan sonra önceki çıktının yerini alır. Başarısız bir içerik denetimi önceki nesli korur.

Bu statik kılavuzu okumak veya içinde arama yapmak için herhangi bir uygulama RPC'sine gerek yoktur.

Derleme, denetim, önizleme, geliştirme ve derlem dışa aktarma komutları `import.meta.glob` ve ham kaynak içe aktarımları dahil olmak üzere aynı çalıştırılabilir proje grafiğini yükler. Programatik entegrasyonlar `withLumenProject(root, async ({ config, build }) => { ... })` işlevini kullanır ve bu geri çağırma dönmeden önce işlerini tamamlar.

Vite güvenilir yapılandırmayı, yerleşimi ve oluşturucuyu birlikte derler. Yerel
bileşenler ve içe aktarılan paketler projenin React eş bağımlılıklarını paylaşır. Lumen,
tembel içe aktarımlar dahil olmak üzere derlenmiş sunucu modüllerini derleme ve önizleme başlatma sırasında bellekte tutar.
Bu, JavaScript parçası başına bir yazma işleminden tasarruf sağlar. Yayımlanan dosyalar,
envanter ve önizleme anlık görüntüsü yine de disk alanı gerektirir.

Tarayıcı kaynakları `clientEntry`, `stylesheets` veya `publicDir` üzerinden girer. Sunucu yerleşimi veya kayıtlı örnekler tarafından içe aktarılan CSS, göreli yazı tipleri ve görselleri dahil olmak üzere aynı doğrulanmış çıktı nesline dahil olur. Derleyici tembel modül sınırlarını korur; böylece ertelenmiş bir tarayıcı bileşeni ilgisiz bir statik önizleme derlenirken değerlendirilmez. Kaynak URL'lerinin sunucu tarafı JavaScript içe aktarımları satır içi varlıklar veya açık genel URL'ler gerektirir; çakışan üretilmiş dosyalar derlemeyi başarısız kılar.

### Tarayıcının kullanacağı yazı tipini önceden yükleyin {#client-asset-url}

Bir istemci stil sayfasının `./book.woff2` dosyasına başvurduğunu ve bu dosyanın
yerleşim modülünüzün yanında durduğunu varsayalım. İstemci derlemesi onu bir içerik
karma değeriyle yeniden adlandırabilir. Sunucu yerleşiminde, ön yüklemenin ve stil sayfasının aynı dosyayı istemesi için üretilen URL'yi `clientAssetUrl`'den isteyin.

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

Bu arama yeni dosya üretmez. URL zaten dağıtım önekini
içerir. İkili dosya satır içi gömüldüyse, kaynak birden çok çıktıya
eşleniyorsa, dosya eksikse veya istemcinin derleme meta verisi yoksa ön yüklemeyi atlayın.
Tarayıcının ağ panelinde `woff2` ile filtreleyin ve ilk ziyarette ön yüklemenin
ve CSS'in aynı isteği paylaştığını doğrulayın.

Aynı varlık dizinindeki özdeş sunucu ve istemci stil sayfaları için
Lumen her iki konumda da tek bir URL'yi yeniden kullanabilir. Her iki bağlantıyı da tutmak
basamaklamayı korur. Farklı dizinler göreli URL'leri farklı şekilde çözebilir,
bu nedenle bu kaynaklar ayrı kalır.

Lumen ayrıca bir sayfayı oluştururken Prism'in [tema başlatıcısını](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)
ve [kenar çubuğu konumlandırmasını](../frontend/prism/components.md#sidebar-position)
da toplar. İkisi için de ikinci bir site betiğine gerek yoktur.

### Tamamlanmış bir nesli değiştirme {#replace-generation}

Yayımlama, önceki çıktıyı taşımadan önce küçük bir kurtarma günlüğü kalıcı kılar.
Bir kesintiden sonra, sonraki derleme veya sunma işlemi eksiksiz yeni nesli tutmadan veya
eksiksiz önceki nesli geri yüklemeden önce sahipliği ve dosya karma değerlerini
doğrular. `lumen serve` kapatılana kadar doğrulanmış bir anlık görüntüyü tutar; daha sonraki bir
derlemeyi önizlemek için yeniden başlatın. Yeniden derleme sırasında başka bir geliştirme
sunucusunu değiştirilebilir çıktıya yönlendirmeyin. Bu, yerel bir macOS veya Linux
dosya sisteminde kısa bir yeniden adlandırma aralığına sahip kurtarılabilir dizin değiştirme işlemidir; Windows yayımlaması desteklenmez.

## Neler etkileşimlidir {#what-is-interactive}

- Üst bilgi, Lumen'in yerel arama iletişim kutusunu açar.
- Standart Prism örnekleri ilk önizlemelerini ve kaynak kodlarını statik HTML içinde barındırır. İşleyiciler hazır olduğunda denetimleri etkinleşir. Anlık örnekler eşzamansız yüklemenin, eksiksiz statik önizlemeyi koruyan Lumen'in dış sınırına ulaşmasına izin verir; önizlemeyi bir yükleme yer tutucusuyla değiştirmezler. Yalnızca tarayıcıya özgü kütüphaneler gerektiren örnekler, derleme sırasında sessizce başarısız olmak yerine açıkça **Örneği yükle** seçeneğini sunar.
- [Lumen mimari gezgini](./architecture.md#explore-the-pipeline), aynı Prism örnek kayıt defterini kullanarak tekrarlanabilir derleyici/derlem çıktılarını ve gerçek bir yerel React etkileşimini görüntüler.
- API dizini, üretilen genel sembolleri pakete, içe aktarma yoluna ve türe göre filtreler.
- Yazım kılavuzu, düzenlenebilir JavaScript kodunu sınırlı bir QuickJS worker içinde çalıştırır ve gerçek tarayıcı motoruyla bir Mermaid diyagramı oluşturur.
- Tür ek açıklamaları ve matematiksel dizgi derleme sırasında üretilir ve JavaScript olmadan okunabilir kalır.
- Tema menüsü Açık, Koyu ve Sistem seçeneklerini sunar. Seçilen modu hatırlar;
  Sistem, işletim sistemi tercihindeki değişiklikleri izler. Paylaşılan renk belirteçleri
  istemci bağlanmadan önce uygulanır ve canlı tema güncellemelerini PrismProvider yönetir.
- Üst bilgi işareti fareyle üzerine gelindiğinde veya klavye odağı aldığında açılır ve ardından geri döner.
  Azaltılmış hareket istendiğinde hareketsiz kalır.
- API envanteri yalnızca ilgili island sayfada mevcut olduğunda getirilir.
- Etkin bölüm masaüstünde ve mobilde belgeyi takip eder. İçerik haritası kırıntıları yayımlanan üst sayfalara bağlanır. Dar ekranlarda **Bu sayfada** seçeneği bölüm bağlantılarını ve Markdown dışa aktarımını açar. Bölümü olmayan sayfalar **Sayfa seçenekleri** sunar.
- Önceki ve Sonraki bağlantıları sol menüyü okuma sırasına göre takip eder. Bir bağlantı kategori sınırını geçtiğinde yön satırı hedef kategoriyi adlandırır.
- Gezinme ve sayfa içerikleri sıradan bağlantılar ve statik HTML olarak kalır. Tema ve
  arama denetimleri istemci işleyicileri hazır olduktan sonra etkinleşir; belge ve
  gezinme JavaScript olmadan da kullanılabilir kalır.

API envanteri genel paket bildirimlerinden ve TypeScript yeniden dışa aktarımlarından üretilir. Her giriş noktasının bir kılavuzu olduğunu doğrular; her davranışın eksiksiz bir örneği olduğunu kanıtlamaz.

## İnsanlar ve araçlar için bir sayfa {#a-page-for-people-and-tools}

Bu bölümdeki etkileşimli okuma biçimi sekmeleri ve doğrudan Markdown yansıma bağlantıları Lumen 0.4.8 veya üzerini gerektirir.

Yazım kılavuzu için bir biçim seçin. Üç bağlantının tamamı statik belgenin parçasıdır. Sekmeleri değiştirmek için ok tuşlarını veya her iki uca atlamak için Home ve End tuşlarını kullanın.

:::tabs{label="Genel okuma biçimleri"}
:::tab{label="HTML" value="html"}
Diyagramı ve oyun alanını denemek için [yazım kılavuzunu](./authoring.md) kullanın.
:::
:::tab{label="Markdown" value="markdown"}
Metnini ve kodunu yeniden kullanmak için [yazım kılavuzunu Markdown olarak](/tr/docs/lumen/authoring.md) okuyun.
:::
:::tab{label="Ajan dizini" value="agents"}
Genel belgeleri [ajan dizininde](https://omnitron.dev/llms.txt) bulun.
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

## Genel bağlantıları koruma {#preserving-public-links}

Geçiş işlemi, önceki derlenmiş sitenin rota ve çapa envanterini `migration/url-contract.json` dosyasına kaydeder. Doğrulama yeni çıktıyı bu sözleşmeyle karşılaştırır ve parça hedefleri dahil olmak üzere üretilen HTML içindeki dahili bağlantıları denetler. İçerik değişiklikleri harici olarak yararlı çapaları korumalı veya açıkça incelenmiş bir yönlendirme sağlamalıdır.

### Yerleşim, arama ve geçiş paketleri {#layout-search-and-migration-packages}

Bu site sayfa kabuğunu ve yerel aramasını `@omnitron-dev/lumen-ui` paketinden
oluşturur ve Docusaurus rota eşitliğini `@omnitron-dev/lumen-migrate` ile korur:

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` ve `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Mevcut bir Docusaurus derlemini dönüştürmek ve tam rota ile çapa eşitliğini
doğrulamak için `@omnitron-dev/lumen-migrate` paketini komut satırından çalıştırın:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Geçiş sözleşmesi ve güvenlik sınırları (`@omnitron-dev/lumen-migrate`):**

- **Hazırlama ve hedef sahipliği:** `docusaurus` dosyaları önce özel bir
  `.lumen-migrate-stage-*` dizinine dönüştürür ve **mevcut olmayan** bir
  `targetDir` dizinini münhasıran sahiplenmeden önce (`mkdir` modu `0700`;
  boş olsalar bile mevcut dizinler ve sembolik bağlantılar reddedilir ve üst
  dizin zaten var olmalıdır) rota/çapa eşitliğini doğrular. `targetDir` içine
  kopyalama atomik bir dizin değişimi **değildir**: başarısız bir kopyalama,
  operatör incelemesi için hem hazırlama yolunu hem de sahiplenilmiş eksik
  hedefi korur. Kaynak ve hedef ayrı, örtüşmeyen fiziksel yollar olmalıdır;
  kaynak salt okunur kalır.
- **Dönüştürme kapsamı ve sınırları:** Mevcut olduğunda `<sourceDir>/docs`
  dizinini (aksi halde `<sourceDir>` dizinini) seçer, `.md`/`.mdx`/`.pdx`
  dosyalarını `.pdx` biçimine dönüştürür ve diğer varlıkları bayt bayt kopyalar.
  Yapılandırma ve kenar çubuğu ayrıştırması kesinlikle statiktir — dinamik
  JS/TS ifadeleri açıkça başarısız olur ve özel React bileşenleri, eklentiler,
  temalar ile `package.json` dönüştürülmez. Kabul sınırları
  (`DOCUMENTATION_LIMITS`) girdileri `10,000` girdi, `64` dizin düzeyi,
  dosya başına `16 MiB` ve toplam `128 MiB` ile sınırlar. `verify`, herhangi
  bir eksik rota veya çapa eşitliği uyuşmazlığında `1` koduyla çıkar. Dışa
  aktarılan temel türler arasında `MigrationOptions`, `MigrationResult`,
  `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`,
  `CrawledProjectUrls` ve `SidebarItem` birleşimi (`SidebarDocItem`,
  `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`) yer alır.

## Etkileşimli kılavuzlar nasıl çalışır {#interactive-guides}

[HTTP adım adım incelemesi](../getting-started/quickstart.md#inside-the-call),
yayımlanan SDK'dan yakalanan iki çağrıyı kullanır. Her ikisi de aynı yerel
Titan hizmetine gider. Yalnızca istemci tarafından istenen sürüm değişir. Sayfa,
canlı bir API olmadan isteği, yanıtı ve eşleşen tanımlayıcıları gösterebilir.

[Yığın komutu oluşturucusu](../omnitron/cli.md#inspect-one-stack), tarayıcıda
adları ve salt okunur seçenekleri biçimlendirir. Lumen sunucuda bir örnek
oluşturur, ardından siz onlara ulaştığınızda denetimleri etkinleştirir. Yerleşim,
ortak Prism paletini, başlık gezinmesini ve kopyalama denetimlerini kullanır. Ortak SSR
stilleri her derlemede bir kez parmak iziyle işaretlenir. Standart kod listelemeleri
ek satır sarmalayıcılarını atlarken ek açıklamalı örnekler bunları korur.

## Kaynak ve dağıtım {#source-and-distribution}

Web sitesi ve çatı ayrı depolarda yer alır. Okuyucular HTML, Markdown ve ajan
dizinini bir hesap olmadan kullanabilir. Pages derlemesi, paketleri
[Omnitron kayıt defterinden](../getting-started/package-registry.md) anonim olarak
indirir. Paket yöneticisi arşivlerini kilit dosyalarına göre doğrular ve kilitli
paket sürümlerini OSV ile denetler. Yalnızca onaylanan statik çıktı Pages'e gönderilir.

CI, web sitesi kilit dosyasından yayımlanmış Lumen ve Prism sürümlerini kurar,
ardından dokümantasyonu `src/data/api-index.json` dosyasında kayıtlı tam Omni
commit'ine göre doğrular. Bu commit daha yeni platform API'lerini içerebilir,
ancak web sitesi push edilmeden önce GitHub'da halihazırda erişilebilir olmalıdır.
API dizini, bildirim bağlantıları için aynı revizyonu kullanır. Yerel bir kaynak
denetiminin başarılı olması, CI'ın bunu çekebileceğini kanıtlamaz.

Geliştirme kopyası için normal Omnitron SDK iş akışını, dağıtım için ise
yayımlanmış paket sürümlerini kullanın. Yayımlanmamış bir SDK adayının açıkça
nitelendirilmesi gerekir; yerel bir bağımlılık bağlantısı, yeniden üretilebilir
bir kayıt defteri kurulumunun kanıtı değildir. Canlı örnekler kilitli işleyici
ile çalışmalıdır.

Proje iş akışı için [katkıda bulunma](../community/contributing.md), desteklenen sürümler için ise [uyumluluk](../reference/compatibility.md) sayfasına bakın.


## Ayrıca bakınız {#see-also}

- [Lumen mimarisi](./architecture.md)
- [Çalışan vitrin](./showcase.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [İçerik yazımı](./authoring.md)
