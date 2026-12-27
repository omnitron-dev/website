---
id: "tr/lumen/this-site"
slug: "/tr/docs/lumen/this-site"
title: "Bu kılavuz nasıl oluşturulur"
description: "omnitron.dev sitesinin sayfalarını, yerel aramasını ve Markdown dışa aktarımlarını nasıl derlediğini, doğruladığını ve yayımladığını inceleyin."
locale: "tr"
canonicalId: "lumen/this-site"
canonicalSha256: "4d5ab4940a12fe19"
---

# Bu kılavuz nasıl oluşturulur {#how-this-manual-is-built}

Bu depo, Lumen'in standart CLI'ını kullanır. Sayfa düzeni, Lumen gezinme bileşenlerini ve Omnitron Console tarafından kullanılan ortak Prism kimliğini temel alır.

## Derleme yolu {#the-build-path}

1. Yerel Xec `build` görevi Lumen'i çalıştırır ve ardından üretilen rotaları doğrular. `lumen.config.ts` dosyası doküman ve sayfa dizinlerini, SSR düzenini, paylaşılan island kayıt defterini ve istemci giriş noktasını tanımlar.
2. Lumen içerik derlemini (corpus) ayrıştırır, genel rotaları çözümler ve dahili bağlantılar ile çapaları kontrol eder.
3. Genel kitle projeksiyonu HTML, arama ve Markdown dışa aktarımlarını sağlar.
4. Kayıtlı React örnekleri, tembel yüklenen (lazy) modüller de dahil olmak üzere derleme sırasında sayfa bağlamıyla işlenir. Vite, tanımlanan istemci giriş noktasını paketler; `LumenShell`, etkileşimli karşılığı devreye girene kadar statik önizlemeyi görünür tutar.
5. Tamamlanan nesil, tüm envanteri yazıldıktan sonra önceki çıktının yerini alır. Başarısız olan bir içerik kontrolü önceki nesli korur.

Bu statik kılavuzu okumak veya içinde arama yapmak için herhangi bir uygulama RPC'si gerekmez.

Derleme, kontrol, önizleme, geliştirme ve derlem dışa aktarma komutları; `import.meta.glob` ve ham kaynak içe aktarımları dahil olmak üzere aynı çalıştırılabilir proje grafiğini yükler. Programatik entegrasyonlar `withLumenProject(root, async ({ config, build }) => { ... })` kullanır ve bu geri çağırım (callback) dönmeden önce işlerini tamamlar.

Vite; güvenilir yapılandırmayı, sayfa düzenini ve işleyiciyi birlikte derler. Yerel
bileşenler ve içe aktarılan paketler, projenin React eş bağımlılıklarını (peer) paylaşır. Lumen,
derlemeler ve önizleme başlangıcı sırasında tembel içe aktarımlar da dahil olmak üzere
derlenmiş sunucu modüllerini bellekte tutar. Bu, JavaScript parçası başına bir yazma işleminden
tasarruf sağlar. Yayımlanan dosyalar, envanter ve önizleme anlık görüntüsü yine de disk alanı gerektirir.

Tarayıcı kaynakları `clientEntry`, `stylesheets` veya `publicDir` üzerinden dahil edilir. Sunucu düzeni veya kayıtlı örnekler tarafından içe aktarılan CSS'ler, göreceli yazı tipleri ve görselleriyle birlikte aynı doğrulanmış çıktı nesline girer. Derleyici tembel modül sınırlarını korur; bu nedenle ertelenmiş bir tarayıcı bileşeni, ilgisiz bir statik önizleme derlenirken değerlendirilmez. Kaynak URL'lerinin sunucu tarafındaki JavaScript içe aktarımları, satır içi varlıklar (inline assets) veya açık genel URL'ler gerektirir; çakışan üretilmiş dosyalar derlemeyi başarısız kılar.

### Tarayıcının kullanacağı yazı tipini önceden yükleme {#client-asset-url}

Bir istemci stil sayfasının `./book.woff2` dosyasına başvurduğunu ve bu dosyanın
düzen modülünüzün yanında bulunduğunu varsayalım. İstemci derlemesi dosyayı bir içerik
karmasıyla (hash) yeniden adlandırabilir. Sunucu düzeninde, ön yükleme (preload) ve
stil sayfasının aynı dosyayı istemesi için üretilen URL'yi `clientAssetUrl` işlevinden isteyin.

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

Bu sorgulama yeni bir dosya üretmez. URL, dağıtım önekini zaten içerir.
İkili dosya satır içi gömülmüşse, kaynak birden fazla çıktıya eşleniyorsa, dosya
eksikse veya istemcinin derleme meta verisi yoksa ön yüklemeyi atlayın.
Tarayıcının ağ panelinde `woff2` ile filtreleme yapın ve soğuk bir ziyarette
ön yükleme ile CSS'in aynı isteği paylaştığını doğrulayın.

Aynı varlık dizinindeki özdeş sunucu ve istemci stil sayfaları için Lumen,
her iki konumda da tek bir URL'yi yeniden kullanabilir. Her iki bağlantıyı da
korumak basamaklamayı (cascade) muhafaza eder. Farklı dizinler göreceli URL'leri
farklı çözümleyebilir; bu nedenle söz konusu kaynaklar ayrı tutulur.

Lumen ayrıca bir sayfayı işlerken Prism'in [tema başlatıcısını](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)
ve [kenar çubuğu konumlandırmasını](../frontend/prism/components.md#sidebar-position)
toplar. İkisi için de ikinci bir site betiği gerekmez.

### Eksiksiz bir nesli değiştirme {#replace-generation}

Yayımlama işlemi, önceki çıktıyı taşımadan önce küçük bir kurtarma günlüğü kalıcı hale getirir.
Bir kesintinin ardından, bir sonraki derleme veya sunum (serve) işlemi; eksiksiz yeni nesli
korumadan ya da eksiksiz önceki nesli geri yüklemeden önce sahipliği ve dosya karmalarını
doğrular. `lumen serve`, kapatılana kadar doğrulanmış bir anlık görüntüyü tutar; daha sonraki
bir derlemeyi önizlemek için yeniden başlatın. Yeniden derleme sırasında başka bir geliştirme
sunucusunu değiştirilebilir çıktıya yönlendirmeyin. Bu, kısa bir yeniden adlandırma aralığına sahip
yerel bir macOS veya Linux dosya sisteminde kurtarılabilir dizin değişimidir; Windows üzerinde
yayımlama desteklenmez.

## Etkileşimli olan bölümler {#what-is-interactive}

- Üst bilgi, Lumen'in yerel arama iletişim kutusunu açar.
- Standart Prism örnekleri, ilk önizlemelerini ve kaynak kodlarını statik HTML içinde barındırır. İşleyiciler hazır olduğunda kontrolleri etkinleşir. Anlık (immediate) örnekler, asenkron yüklemenin tam statik önizlemeyi koruyan Lumen dış sınırına ulaşmasına izin verir; önizlemeyi bir yükleme yer tutucusuyla değiştirmezler. Yalnızca tarayıcıya özgü kütüphaneler gerektiren örnekler, derleme sırasında sessizce başarısız olmak yerine açıkça **Örneği yükle** seçeneğini sunar.
- [Lumen mimari gezgini](./architecture.md#explore-the-pipeline), aynı Prism örnek kayıt defterini kullanarak tekrarlanabilir derleyici/derlem çıktılarını ve gerçek bir yerel React etkileşimini gösterir.
- API dizini, üretilen genel sembolleri pakete, içe aktarma yoluna ve türe göre filtreler.
- Yazım kılavuzu, düzenlenebilir JavaScript kodunu sınırlandırılmış bir QuickJS çalışanı (worker) içinde yürütür ve gerçek tarayıcı motoruyla bir Mermaid diyagramı işler.
- Tür açıklamaları ve matematiksel dizgi derleme sırasında üretilir ve JavaScript olmadan da okunabilir kalır.
- Tema menüsü Açık (Light), Koyu (Dark) ve Sistem (System) seçeneklerini sunar. Seçilen modu hatırlar;
  Sistem seçeneği, işletim sistemi tercihindeki değişiklikleri izler. Ortak renk belirteçleri (token)
  istemci bağlanmadan (mount) önce uygulanır ve canlı tema güncellemelerini PrismProvider yönetir.
- Üst bilgi simgesi, fareyle üzerine gelindiğinde veya klavyeyle odaklanıldığında açılır ve ardından eski haline döner.
  Azaltılmış hareket tercih edildiğinde sabit kalır.
- API envanteri yalnızca ilgili island sayfada bulunduğunda getirilir.
- Etkin bölüm, masaüstünde ve mobilde dokümanı takip eder. İçerik haritaları (breadcrumbs) yayımlanmış üst sayfalara bağlantı verir. Dar ekranlarda **Bu sayfada** menüsü bölüm bağlantılarını ve Markdown dışa aktarımını açar. Bölümü olmayan sayfalarda **Sayfa seçenekleri** sunulur.
- Önceki ve Sonraki bağlantıları sol menüyü okuma sırasına göre takip eder. Bir bağlantı kategori sınırını geçtiğinde, yön satırı hedef kategorinin adını belirtir.
- Gezinme ve sayfa içerikleri standart bağlantılar ve statik HTML olarak kalır. Tema ve
  arama kontrolleri istemci işleyicileri hazır olduktan sonra etkinleşir; doküman ve
  gezinme JavaScript olmadan da kullanılabilirliğini korur.

API envanteri, genel paket bildirimlerinden ve TypeScript yeniden dışa aktarımlarından (re-export) üretilir. Her giriş noktasının bir kılavuzu olup olmadığını kontrol eder; her davranışın eksiksiz bir örneğe sahip olduğunu kanıtlamaz.

## İnsanlar ve araçlar için tek bir sayfa {#a-page-for-people-and-tools}

Bu bölümdeki etkileşimli okuma biçimi sekmeleri ve doğrudan Markdown yansısı bağlantıları Lumen 0.4.8 veya sonraki bir sürümünü gerektirir.

Yazım kılavuzu için bir biçim seçin. Üç bağlantının tamamı statik dokümanın bir parçasıdır. Sekmeleri değiştirmek için ok tuşlarını veya her iki uca atlamak için Home ve End tuşlarını kullanın.

:::tabs{label="Genel okuma biçimleri"}
:::tab{label="HTML" value="html"}
Diyagramı ve deneme alanını test etmek için [yazım kılavuzunu](./authoring.md) kullanın.
:::
:::tab{label="Markdown" value="markdown"}
Metnini ve kodunu yeniden kullanmak için [yazım kılavuzunu Markdown olarak](/tr/docs/lumen/authoring.md) okuyun.
:::
:::tab{label="Ajan dizini" value="agents"}
Genel dokümanları [ajan dizininde](https://omnitron.dev/llms.txt) bulun.
:::
:::

Aşağıdaki Markdown bu grubu oluşturur. Aynı seçimin okuyucuyu takip etmesi gerektiğinde, bir sayfadaki birden fazla gruba ortak bir `syncKey` ekleyin. Eşleşen seçimlere aynı `value` değerini verin.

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

Geçiş işlemi, önceki derlenmiş sitenin rota ve çapa envanterini `migration/url-contract.json` dosyasına kaydeder. Doğrulama, yeni çıktıyı bu sözleşmeyle karşılaştırır ve üretilen HTML içindeki dahili bağlantıları, parça (fragment) hedefleri dahil olmak üzere kontrol eder. İçerik değişiklikleri harici olarak yararlı olan çapaları korumalı veya incelenmiş açık bir yönlendirme sağlamalıdır.

### Düzen, arama ve geçiş paketleri {#layout-search-and-migration-packages}

Bu site, sayfa kabuğunu ve yerel aramasını `@omnitron-dev/lumen-ui` paketinden
oluşturur ve `@omnitron-dev/lumen-migrate` ile Docusaurus rota denkliğini korur:

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

## Etkileşimli kılavuzlar nasıl çalışır {#interactive-guides}

[HTTP anlatımı](../getting-started/quickstart.md#inside-the-call),
yayımlanmış SDK'dan yakalanmış iki çağrıyı kullanır. Her ikisi de aynı yerel
Titan servisine gider. Yalnızca istemci tarafından istenen sürüm değişir. Sayfa;
canlı bir API olmadan isteği, yanıtı ve eşleşen tanımlayıcıları gösterebilir.

[Yığın komut oluşturucu](../omnitron/cli.md#inspect-one-stack) tarayıcıda
adları ve salt okunur seçenekleri biçimlendirir. Lumen sunucuda bir örnek işler,
ardından siz o bölüme ulaştığınızda kontrolleri etkinleştirir. Düzen; paylaşılan
Prism paletini, başlık gezinmesini ve kopyalama kontrollerini kullanır. Ortak SSR
stilleri her derlemede bir kez parmak iziyle işaretlenir (fingerprint). Standart kod listelemeleri
ek satır sarmalayıcılarını atlarken, açıklamalı örnekler bunları korur.

## Kaynak ve dağıtım {#source-and-distribution}

Web sitesi ve çatı (framework) ayrı depolardır. Okuyucular bir hesap olmadan HTML,
Markdown ve ajan dizinini kullanabilir. Pages derlemesi, paketleri
[Omnitron kayıt defterinden](../getting-started/package-registry.md) anonim olarak indirir.
Paket yöneticisi arşivlerini kilit dosyalarına (lockfile) göre doğrular ve kilitli paket
sürümlerini OSV ile kontrol eder. Yalnızca kabul edilen statik çıktı Pages'e gönderilir.

CI, web sitesi kilit dosyasından yayımlanmış Lumen ve Prism sürümlerini yükler ve
ardından dokümantasyonu `src/data/api-index.json` içinde kayıtlı olan tam Omni
işlemesine (commit) göre doğrular. Bu işleme daha yeni platform API'lerini içerebilir,
ancak web sitesi gönderilmeden (push) önce GitHub'da zaten erişilebilir olmalıdır.
API dizini, bildirim bağlantıları için aynı revizyonu kullanır. Yerel bir kaynak kontrolünün
başarılı olması, CI'ın bu revizyonu getirebileceğini kanıtlamaz.

Geliştirme kopyası için normal Omnitron SDK iş akışını, dağıtım için ise
yayımlanmış paket sürümlerini kullanın. Yayımlanmamış bir SDK adayı açıkça
nitelendirilmelidir; yerel bir bağımlılık bağlantısı, tekrarlanabilir bir
kayıt defteri kurulumunun kanıtı değildir. Canlı örnekler, kilitli işleyiciyle çalışmalıdır.

Proje iş akışı için [katkıda bulunma](../community/contributing.md) sayfasına ve desteklenen sürümler için [uyumluluk](../reference/compatibility.md) sayfasına bakın.


## Ayrıca bakınız {#see-also}

- [Lumen mimarisi](./architecture.md)
- [Çalışan vitrin](./showcase.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [İçerik yazımı](./authoring.md)
