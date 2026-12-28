---
id: "tr/lumen/this-site"
slug: "/tr/docs/lumen/this-site"
title: "Bu kılavuz nasıl derlenir"
description: "omnitron.dev sitesinin sayfalarını, yerel aramayı ve Markdown dışa aktarımlarını nasıl derlediğini, doğruladığını ve yayımladığını inceleyin."
locale: "tr"
canonicalId: "lumen/this-site"
canonicalSha256: "bd5c28a7a50e36d9"
---

# Bu kılavuz nasıl derlenir {#how-this-manual-is-built}

Bu depo, Lumen'in standart CLI'ını kullanır. Yerleşimi, Lumen gezinme bileşenlerini ve Omnitron Console tarafından kullanılan ortak Prism kimliğini temel alır.

## Derleme yolu {#the-build-path}

1. Yerleşik Xec `build` görevi Lumen'i çalıştırır, ardından üretilen rotaları doğrular. `lumen.config.ts` belge ve sayfa dizinlerini, SSR yerleşimini, paylaşılan island kayıt defterini ve istemci giriş noktasını tanımlar.
2. Lumen külliyatı ayrıştırır, herkese açık rotaları çözümler ve dahili bağlantılar ile çapaları denetler.
3. Herkese açık hedef kitle projeksiyonu HTML, arama ve Markdown dışa aktarımlarını sağlar.
4. Kayıtlı React örnekleri, tembel yüklenen modüller dahil olmak üzere derleme sırasında sayfa bağlamıyla işlenir. Vite tanımlanan istemci giriş noktasını paketler; `LumenShell`, etkileşimli karşılığı devreye girene kadar statik önizlemeyi görünür tutar.
5. Tamamlanan nesil, tüm envanteri yazıldıktan sonra önceki çıktının yerini alır. Başarısız bir içerik denetimi önceki nesli korur.

Bu statik kılavuzu okumak veya içinde arama yapmak için herhangi bir uygulama RPC'si gerekmez.

Derleme, denetim, önizleme, geliştirme ve külliyat dışa aktarma komutları; `import.meta.glob` ve ham kaynak içe aktarımları dahil olmak üzere aynı çalıştırılabilir proje grafiğini yükler. Programatik entegrasyonlar `withLumenProject(root, async ({ config, build }) => { ... })` kullanır ve işlerini bu geri çağırma dönmeden önce tamamlar.

Vite güvenilir yapılandırmayı, yerleşimi ve işleyiciyi birlikte derler. Yerel bileşenler ve içe aktarılan paketler projenin React eş bağımlılıklarını paylaşır. Lumen, tembel içe aktarımlar dahil olmak üzere derlemeler ve önizleme başlangıcı sırasında derlenmiş sunucu modüllerini bellekte tutar. Bu, her JavaScript parçası için bir disk yazma işleminden tasarruf sağlar. Yayımlanan dosyalar, envanter ve önizleme anlık görüntüsü yine de disk alanı gerektirir.

Tarayıcı kaynakları `clientEntry`, `stylesheets` veya `publicDir` üzerinden dahil edilir. Sunucu yerleşimi veya kayıtlı örnekler tarafından içe aktarılan CSS, göreli yazı tipleri ve görselleriyle birlikte aynı doğrulanmış çıktı nesline girer. Derleyici tembel modül sınırlarını korur; böylece ertelenmiş bir tarayıcı bileşeni, ilgisiz bir statik önizleme derlenirken değerlendirilmez. Kaynak URL'lerinin sunucu tarafındaki JavaScript içe aktarımları satır içi varlıklar veya açık genel URL'ler gerektirir; çakışan üretilmiş dosyalar derlemeyi başarısız kılar.

### Tarayıcının kullanacağı yazı tipini önceden yükleyin {#client-asset-url}

Bir istemci stil sayfasının `./book.woff2` dosyasına başvurduğunu ve bu dosyanın yerleşim modülünüzün yanında yer aldığını varsayın. İstemci derlemesi bu dosyayı bir içerik özetiyle (hash) yeniden adlandırabilir. Ön yükleme ile stil sayfasının aynı dosyayı istemesi için sunucu yerleşiminde `clientAssetUrl` üzerinden üretilen URL'yi sorgulayın.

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

Bu arama yeni dosya üretmez. URL halihazırda dağıtım ön ekini içerir. İkili dosya satır içi gömüldüyse, kaynak birden fazla çıktıya eşleniyorsa, dosya eksikse veya istemcinin derleme üstverisi yoksa ön yüklemeyi atlayın. Tarayıcının ağ panelinde `woff2` ile filtreleyin ve ilk ziyarette ön yükleme ile CSS'nin aynı isteği paylaştığını doğrulayın.

Aynı varlık dizinindeki özdeş sunucu ve istemci stil sayfaları için Lumen her iki konumda da tek bir URL'yi yeniden kullanabilir. Her iki bağlantıyı da korumak CSS basamaklandırmasını (cascade) muhafaza eder. Farklı dizinler göreli URL'leri farklı çözümleyebileceğinden bu kaynaklar ayrı tutulur.

Lumen ayrıca bir sayfayı işlerken Prism'in [tema başlatıcısını](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) ve [kenar çubuğu konumlandırmasını](../frontend/prism/components.md#sidebar-position) toplar. Her ikisi için de ikinci bir site betiğine gerek yoktur.

### Tam bir nesli değiştirin {#replace-generation}

Yayımlama işlemi, önceki çıktıyı taşımadan önce küçük bir kurtarma günlüğü kalıcı olarak yazar. Bir kesintinin ardından bir sonraki derleme veya sunma işlemi, eksiksiz yeni nesli tutmadan ya da eksiksiz önceki nesli geri yüklemeden önce sahipliği ve dosya özetlerini (hash) doğrular. `lumen serve`, kapatılana kadar doğrulanmış bir anlık görüntüyü tutar; sonraki bir derlemeyi önizlemek için yeniden başlatın. Yeniden derleme sırasında başka bir geliştirme sunucusunu değiştirilebilir çıktı dizinine yönlendirmeyin. Bu, kısa bir yeniden adlandırma aralığına sahip yerel bir macOS veya Linux dosya sisteminde kurtarılabilir dizin değiştirme işlemidir; Windows üzerinde yayımlama desteklenmez.

## Neler etkileşimlidir {#what-is-interactive}

- Üst bilgi, Lumen'in yerel arama iletişim kutusunu açar.
- Standart Prism örnekleri ilk önizlemelerini ve kaynak kodlarını statik HTML içinde barındırır. Denetimleri, işleyiciler hazır olduğunda etkinleşir. Anlık örnekler, eşzamansız yüklemenin eksiksiz statik önizlemeyi koruyan Lumen'in dış sınırına ulaşmasına izin verir; önizlemeyi bir yükleme yer tutucusuyla değiştirmezler. Yalnızca tarayıcıya özgü kütüphaneler gerektiren örnekler, derleme sırasında sessizce başarısız olmak yerine açıkça **Örneği yükle** seçeneğini sunar.
- [Lumen mimari gezgini](./architecture.md#explore-the-pipeline), aynı Prism örnek kayıt defterini kullanarak yeniden üretilebilir derleyici/külliyat çıktılarını ve gerçek bir yerel React etkileşimini gösterir.
- API dizini, üretilen genel sembolleri pakete, içe aktarma yoluna ve türe göre filtreler.
- Yazarlık rehberi, düzenlenebilir JavaScript kodunu sınırlandırılmış bir QuickJS worker içinde çalıştırır ve gerçek tarayıcı motoruyla bir Mermaid diyagramı işler.
- Tür ek açıklamaları ve matematiksel dizgi derleme sırasında oluşturulur ve JavaScript olmadan da okunabilir kalır.
- Tema menüsü Açık, Koyu ve Sistem seçeneklerini sunar. Seçilen modu hatırlar; Sistem, işletim sistemi tercihindeki değişiklikleri izler. Paylaşılan renk belirteçleri (token) istemci bağlanmadan önce uygulanır ve canlı tema güncellemelerini PrismProvider yönetir.
- Üst bilgi işareti, üzerine gelindiğinde veya klavye odağı aldığında açılır ve sonrasında eski haline döner. Azaltılmış hareket tercih edildiğinde sabit kalır.
- API envanteri yalnızca ilgili island sayfada bulunduğunda getirilir.
- Etkin bölüm masaüstünde ve mobilde belgeyi takip eder. İçerik haritası bağlantıları yayımlanmış üst sayfalara yönlendirir. Dar ekranlarda **Bu sayfada**, bölüm bağlantılarını ve Markdown dışa aktarımını açar. Bölümü olmayan sayfalar **Sayfa seçenekleri** sunar.
- Önceki ve Sonraki bağlantıları okuma sırasına göre sol menüyü izler. Bir bağlantı kategori sınırını aştığında, yön satırı hedef kategorinin adını gösterir.
- Gezinme ve sayfa içerikleri standart bağlantılar ve statik HTML olarak kalır. Tema ve arama denetimleri istemci işleyicileri hazır olduktan sonra etkinleşir; belge ve gezinme JavaScript olmadan da kullanılabilir durumda kalır.

API envanteri genel paket bildirimlerinden ve TypeScript yeniden dışa aktarımlarından üretilir. Her giriş noktasının bir rehbere sahip olduğunu denetler; ancak her davranışın eksiksiz bir örneğe sahip olduğunu kanıtlamaz.

## Hem insanlar hem araçlar için bir sayfa {#a-page-for-people-and-tools}

Bu bölümdeki etkileşimli okuma biçimi sekmeleri ve doğrudan Markdown yansı bağlantıları Lumen 0.4.8 veya üzerini gerektirir.

Yazarlık rehberi için bir biçim seçin. Üç bağlantının tamamı statik belgenin bir parçasıdır. Sekmeleri değiştirmek için ok tuşlarını veya her iki uca atlamak için Home ve End tuşlarını kullanın.

:::tabs{label="Herkese açık okuma biçimleri"}
:::tab{label="HTML" value="html"}
Diyagramı ve oyun alanını denemek için [yazarlık rehberini](./authoring.md) kullanın.
:::
:::tab{label="Markdown" value="markdown"}
Metnini ve kodunu yeniden kullanmak için [yazarlık rehberini Markdown olarak](/tr/docs/lumen/authoring.md) okuyun.
:::
:::tab{label="Ajan dizini" value="agents"}
Herkese açık belgeleri [ajan dizininde](https://omnitron.dev/llms.txt) bulun.
:::
:::

Aşağıdaki Markdown kodu bu grubu üretir. Aynı seçimin okuyucuyu takip etmesi gerektiğinde bir sayfadaki birden fazla gruba ortak bir `syncKey` ekleyin. Eşleşen seçimlere aynı `value` değerini verin.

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

Geçiş işlemi, önceki derlenmiş sitenin rota ve çapa envanterini `migration/url-contract.json` dosyasına kaydeder. Doğrulama, yeni çıktıyı bu sözleşmeyle karşılaştırır ve parça hedefleri dahil olmak üzere üretilen HTML'deki dahili bağlantıları denetler. İçerik değişiklikleri dışarıdan yararlı olan çapaları korumalı veya incelenmiş açık bir yönlendirme sağlamalıdır.

### Yerleşim, arama ve geçiş paketleri {#layout-search-and-migration-packages}

Bu site sayfa kabuğunu ve yerel aramasını `@omnitron-dev/lumen-ui` üzerinden oluşturur ve `@omnitron-dev/lumen-migrate` ile Docusaurus rota eşitliğini korur:

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

Mevcut bir Docusaurus külliyatını atomik hazırlamayla (staging) dönüştürmek ve birebir rota ile çapa eşitliğini doğrulamak için komut satırından `@omnitron-dev/lumen-migrate` paketini çalıştırın:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

## Etkileşimli rehberler nasıl çalışır {#interactive-guides}

[HTTP adım adım anlatımı](../getting-started/quickstart.md#inside-the-call), yayımlanmış SDK'dan yakalanan iki çağrıyı kullanır. Her ikisi de aynı yerel Titan servisine gider. Yalnızca istemcinin talep ettiği sürüm değişir. Sayfa, canlı bir API olmadan isteği, yanıtı ve eşleşen tanımlayıcıları gösterebilir.

[Yığın komutu oluşturucusu](../omnitron/cli.md#inspect-one-stack), tarayıcıda adları ve salt okunur seçenekleri biçimlendirir. Lumen sunucuda bir örnek işler, ardından siz ona ulaştığınızda denetimleri etkinleştirir. Yerleşim, paylaşılan Prism paletini, başlık gezinmesini ve kopyalama denetimlerini kullanır. Ortak SSR stilleri her derlemede bir kez parmak iziyle işaretlenir. Standart kod listelemeleri fazladan satır sarmalayıcılarını atlar; açıklamalı örnekler ise bunları korur.

## Kaynak ve dağıtım {#source-and-distribution}

Web sitesi ve çatı ayrı depolardır. Okuyucular bir hesap olmadan HTML, Markdown ve ajan dizinini kullanabilir. Pages derlemesi, paketleri [Omnitron kayıt defterinden](../getting-started/package-registry.md) anonim olarak indirir. Paket yöneticisi arşivlerini kilit dosyalarına (lockfile) göre doğrular ve kilitli paket sürümlerini OSV ile denetler. Yalnızca kabul edilen statik çıktı Pages'e gönderilir.

CI, web sitesi kilit dosyasından yayımlanmış Lumen ve Prism sürümlerini yükler, ardından belgeleri `src/data/api-index.json` içinde kayıtlı olan tam Omni commit'ine göre doğrular. Bu commit daha yeni platform API'lerini içerebilir, ancak web sitesi gönderilmeden (push) önce GitHub'da halihazırda erişilebilir olmalıdır. API dizini, bildirim bağlantıları için aynı revizyonu kullanır. Başarılı bir yerel kaynak denetimi, CI'ın bunu getirebileceğini kanıtlamaz.

Geliştirme kopyası için normal Omnitron SDK iş akışını, dağıtım için ise yayımlanmış paket sürümlerini kullanın. Yayımlanmamış bir SDK adayı açıkça nitelendirilmelidir; yerel bir bağımlılık bağlantısı yeniden üretilebilir bir kayıt defteri kurulumunun kanıtı değildir. Canlı örnekler kilitli işleyiciyle çalışmalıdır.

Proje iş akışı için [katkıda bulunma](../community/contributing.md) sayfasına ve desteklenen sürümler için [uyumluluk](../reference/compatibility.md) sayfasına bakın.


## Ayrıca bakınız {#see-also}

- [Lumen mimarisi](./architecture.md)
- [Çalışan vitrin](./showcase.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Yazarlık](./authoring.md)
