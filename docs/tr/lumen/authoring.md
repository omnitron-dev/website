---
id: "tr/lumen/authoring"
slug: "/tr/docs/lumen/authoring"
title: "Lumen ile İçerik Yazımı"
description: "Bağlantılar, sekmeler, çalıştırılabilir örnekler, matematiksel ifadeler ve diyagramlar içeren bir Lumen sayfası yazın."
locale: "tr"
canonicalId: "lumen/authoring"
canonicalSha256: "335686912b764c63"
---

# Lumen ile İçerik Yazımı {#authoring-with-lumen}

Belgeyi statik HTML olarak da yararlı tutun. Etkileşimin okuyucunun bir sonucu incelemesine yardımcı olduğu yerlere bir ada ekleyin.

## Kararlı rotalar ve başlıklar {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Baştaki eğik çizgi, `slug` değerini mutlak bir site rotası yapar. Göreli bir slug, belge dizininden çözümlenir. Bir `index.md` dosyası üst rotasını kullanır. `id`, belgeyi derlem ve kenar çubuğunda adlandırır; herkese açık rotadan ayrıdır.

Diğer sayfalar veya harici okuyucular bir bağlantıya bağımlı olduğunda açık başlık kimlikleri kullanın. Tekrarlanan otomatik başlıklara benzersiz sayısal son ekler atanır. Yinelenen açık kimlikler hata olarak değerlendirilir.

## Tek kaynak, birden çok okuyucu {#one-source-multiple-readers}

:::note{title="Sözleşmeyi görünür tutun"}
Durum sahipliğini, ön koşulları, hata davranışını ve temizleme adımlarını örneğin hemen yanında belirtin. Arama ve ajan dışa aktarımları aynı herkese açık belge ağacını görür.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

Mermaid girdisini görmek için çizimin altındaki **Diagram source** bölümünü açın. Bu, tarayıcının işlediği girdinin aynısıdır.

Mermaid diyagramları, ELK yerleşimleri dahil olmak üzere gerçek tarayıcı motorunu kullanır. Statik
HTML okunabilir diyagram kaynağını korur. İstemci `MermaidDiagram` bileşenini kaydeder ve
ada görünür olduğunda motoru yükler; geçersiz diyagramlar bir hata gösterir ve
kaynaklarını korur. Paylaşılan yardımcı `@omnitron-dev/lumen-ast/diagrams` üzerinden
kullanılabilir. SVG oluşturma için bir tarayıcı DOM'u gerektirir;
PDF ve Markdown dışa aktarımları şu anda diyagram kaynağını korur. Noktalama işareti içeren etiketleri tırnak içine alın, örneğin `A["Infrastructure (Docker / bare-metal)"]`. Mermaid kaçış kodları, HTML `&` ön eki olmadan `#quot;` veya `#40;` kullanır. Dar ekranlarda diyagramı yatay olarak kaydırın veya kaynağını genişletin.

## Dosya ağaçları {#file-trees}

Dizin yapıları için yerleşik dosya ağacı bloğunu kullanın. Dosya adlarını satır içi
kod içinde, açıklamaları ise normal Markdown olarak yazın. Lumen 0.4.8 itibarıyla alt öğelere
sahip klasörler klavyeyle erişilebilen yerel açma/kapama kontrolleri kullanır ve açık olarak başlar.

:::filetree{title="my-service/"}
- `src/` — uygulama kaynağı
  - `main.ts` — giriş noktası
  - `modules/`
    - `users.module.ts` — özellik modülü
- `package.json` — bağımlılıklar ve komutlar
:::

Ağacı çoğaltmak için bu Markdown'ı kopyalayın:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Blok, statik HTML olarak işlenir. İç içe listeler, dosya adları ve açıklamalar
arama, Markdown ve PDF dışa aktarımlarında okunabilir kalır; dosyalar sahte bağlantılar değildir.
Bu bir Lumen derleme yönergesidir. Prism ResearchEditor bunu opak kaynak olarak
korur; bağımsız ResearchDocument okuyucusu bir dosya ağacı işlemek yerine
bilinmeyen yönerge bildirir.

## Seçici React adaları {#selective-react-islands}

Bir PDX bileşeni sabit prop değerleri bildirir. Sitenin istemci giriş noktası React bileşenini `LumenShell` ile kaydeder; paylaşılan portal çalışma zamanı, bildirilen tetikleyicide bileşeni etkinleştirir.

```jsx
<ApiExplorer hydrate="load" />
```

Bu sitenin [API gezgini](../reference/api-index.mdx), oluşturulan bir herkese açık dışa aktarım envanteriyle desteklenen çalışan bir adadır. Belgenin geri kalanı sunucu tarafında işlenmiş olarak kalır ve JavaScript olmadan da okunabilir.

Desteklenen etkinleştirme tetikleyicileri `load`, `idle`, `visible` ve `interaction` değerleridir.
Prop'lar, `@omnitron-dev/lumen-ast/islands` aracılığıyla SSR ve tarayıcı arasında paylaşılan
katı bir JSON sınırından geçer. Desteklenmeyen değerler, döngüler ve aşırı büyük prop'lar
açıkça hata verir; sessizce farklı değerlere dönüştürülmezler. Rastgele belge ifadeleri
uygulama kodu değildir. Uygulama bileşenlerini güvenilen istemci giriş noktasında içe aktarın ve kaydedin.

## Bileşen kaynağı {#component-source}

Güvenilir bir React önizlemesini onu uygulayan tam modülün yanında tutmak için `@omnitron-dev/lumen-ui/blocks` içinden `ComponentExample` kullanın:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Sürüm gereksinimleri"}
`ComponentExample`, yerel Source açma/kapama kontrolü ve Reset düğmesi Lumen 0.4.8 itibarıyla kullanılabilir. Önizleme hata yalıtımı, aşamalı sözdizimi vurgulama ve `@omnitron-dev/lumen-ast/highlight` giriş noktası Lumen 0.4.9 veya üzerini gerektirir.
:::

Source yerel bir açma/kapama kontrolü kullanır ve hidrasyon öncesinde de okunabilir kalır. Reset, kaynağı açık tutarak önizlemeyi yeniden bağlar; istemci tarafındaki bir işleme hatası önizleme içinde kalır, böylece Source ve Reset kullanılabilir olmaya devam eder. Kopyalama kontrolü özgün metni, yorumları ve satır sonlarını korur. [Prism kataloğu](../frontend/prism/components.md) da aynı çerçeveyi kullanır.

`CodeBlock`, kaynağı görünür olduğunda açık ve koyu sözdizimi renkleri ekler. `highlightCode` ve sabit belirteç (token) tiplerini dışa aktaran ve istenen dil dilbilgisini isteğe bağlı olarak yükleyen tarayıcı güvenli `@omnitron-dev/lumen-ast/highlight` giriş noktasını kullanır. TypeScript derleyicisi ve Twoslash istemci paketinin dışında kalır. Bilinmeyen diller düz metin olarak kalır; başarısız bir dilbilgisi indirmesi tam kaynağın yanında bir durum bildirimi gösterir.

0.4.12 itibarıyla sözdizimi renkleri makine yükünden bağımsızdır. Belirteçleme (tokenization) belirlenimci bir girdi bütçesi kullanır: en fazla 2.500 satır (daha büyük bloklar için ilk 400 satır), satır başına 2.048 karakter ve toplamda 131.072 karakter. Bütçeyi aşan ilk satırdan önce durur ve o satır ile sonraki tüm kaynağı düz metin olarak tutar. Kopyalama her zaman özgün kaynağın tamamını ve satır sonlarını korur.

## Çıkarılan tipleri inceleyin {#inspect-inferred-types}

Bir `typescript twoslash` kod bloğu, gerçek TypeScript dil servisinden analiz ister. Şapka işareti, bir önceki satırdaki sembolü gösterir:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Yukarıdaki açıklama bu sitenin derlemesi sırasında üretilir. Elle yazılmış bir tip etiketi değildir. Analiz, derleyicinin paketlenmiş standart kütüphanelerini bağımsız bir sanal dosyada kullanır; kodu çalıştırmaz veya bu web sitesinin çalışma alanı bağımlılıklarını içe aktarmaz.

## Matematiksel belgeler {#mathematical-documents}

$E = mc^2$ gibi satır içi matematiksel ifadeler ve blok denklemler KaTeX kullanır:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Bu sitenin istemci giriş noktası `@omnitron-dev/prism/components/research/styles.css` dosyasını içe aktarır; bu sayede Vite paylaşılan matematik stil sayfasını ve yazı tiplerini diğer yerel varlıklarla birlikte yayımlar. Herhangi bir yazı tipi CDN'i gerekmez.

Bir makale için `pdf.paperSections` değerini istediğiniz belge kimliklerine veya kaynak yollarına ayarlayın, ardından şunu çalıştırın:

```bash
lumen pdf --outDir papers
```

Komut, çevrimdışı Typst derleyicisini kullanarak seçilen her herkese açık belge için bir PDF yazar. Çıktı dizini zorunludur; boş bir herkese açık seçim veya bilinmeyen bir `pdf.paperSections` girdisi derlemeden önce başarısız olur. Belge kimlikleri bu dizin içindeki PDF dosya adlarını belirler; mutlak yollar ve dizin geçişleri reddedilir. Desteklenmeyen matematiksel komutlar açıkça hata verir. HTML `katexMacros` tanımları PDF makrolarını tanımlamaz; diyagram blokları PDF çıktısında kaynaklarını korur.

Herkese açık belge kimliklerinin, rotaların ve matematiksel nesne kimliklerinin TypeScript birleşim tiplerini dışa aktarmak için `lumen types --outDir generated` komutunu kullanın. Kasıtlı olarak boş bırakılmış bir derlem `never` birleşimleri üretir. Her iki dışa aktarım komutu da ayrıştırma hatalarını reddeder ve önceki neslin tamamını Lumen'in doğrulanmış yayımlayıcısı aracılığıyla değiştirir. Başarısız bir derleme önceki çıktıyı korur. Her dışa aktarım için statik sitenin çıktısından ve onun üst veya alt dizinlerinden ayrı, özel bir dizin kullanın.

Yapılandırılan kaynak dizin (varsayılan olarak `docs`) mevcut olmalıdır. İçeriği yalnızca `pagesDir` içinde bulunan bir site dahil olmak üzere boş olabilir; açıkça yapılandırılmış bir sayfalar dizini de mevcut olmalıdır. Eksik bir dizin boş bir derlem değil, bir hatadır.

## Yalıtılmış bir örnek çalıştırın {#run-an-isolated-example}

Bu JavaScript kod parçacığı, yetkisiz bir QuickJS çalışma zamanına sahip özel bir tarayıcı çalışanı (worker) içinde
çalışır. Ağa, DOM'a, dosya sistemine veya ana bilgisayar kimlik bilgilerine erişimi yoktur. Kod parçacığını
düzenlemek yalnızca bu yerel örneği değiştirir; herhangi bir Omnitron servisini çağırmaz.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Yukarıdaki düzenleyici, bu PDX bileşenindeki sabit `code` değeriyle başlar:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

`[2, 4, 6]` sonucunu üretmek için başlangıç ifadesini çalıştırın. Çarpanı değiştirin ve tekrar çalıştırın. Sayfayı yeniden yükleyerek ifadeyi sıfırlayın. Bir zaman aşımı veya geçersiz ifade sonuç alanında görünür; sonraki bir çalıştırma yeni bir yürütme başlatır.

## Geniş içerikleri okuma {#reading-wide-content}

Kodlar, tablolar, diyagramlar ve API sembol listesi kendi yerel kaydırma davranışlarını korur.
Dahili kaydırma çubukları ince kalır ve yerleşimi değiştirmeden fareyle üzerine gelindiğinde veya
klavye odağıyla görünür hale gelir. Dokunmatik ve yüksek kontrast modları yerel görünürlüğü korur.
Bir kod bloğuna, tabloya veya diyagrama ulaşmak için Tab tuşunu kullanın, ardından kaydırmak için
ok tuşlarını kullanın; dosya ağaçları mevcut açma/kapama kontrollerini kullanır. Statik HTML,
istemci JavaScript'i olmadan da kullanılabilir kalır.

Bir Markdown tablosunda tire çizgisi sütun başlıklarını işaretler. Sayısal bir sütunu sağa hizalamak için sonuna iki nokta üst üste ekleyin veya ortalamak için her iki ucuna da iki nokta üst üste koyun. Bu kılavuz, söz konusu seçimleri HTML ve PDF içinde koruyan Lumen işleyici düzeltmesini içerir. Markdown yansıması özgün hizalamayı korur. Tabloyu [paket listesi](../reference/packages.md) içinde inceleyebilirsiniz.

## Sonucu doğrulayın {#verify-the-result}

İçerik yazarken `lumen check` komutunu çalıştırın, ardından derleyip gerçek çıktıyı inceleyin. Ayrıştırıcının bir bileşeni kabul etmesi, kayıtlı bileşenin yüklendiğinin kanıtı değildir; bunu üretim önizlemesinde deneyin. Klavye odağını, dar görünüm alanlarını ve her iki renk temasını da kontrol edin.

## Programatik AST ve UI giriş noktaları {#programmatic-ast-and-ui}

Özel derleme araçları, düzenleyiciler ve etkileşimli adalar, CLI'yi çağırmadan
temel AST derleyicisini ve UI ilkellerini doğrudan tüketebilir:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)` fonksiyonu sıfır tabanlı
yarı açık UTF-16 aralıklarını (`LumenTextRange`) her iki yönde (`'text'` →
`'source'` veya `'source'` → `'text'`) eşler; yalnızca CRLF/CR → LF satır sonu
normalleştirmesini kabul eder ve konumların eksik olması, metnin dönüştürülmüş olması,
sınırların geçersiz olması veya bir sınırın CRLF/vekil çiftini bölmesi durumunda
`{ kind: 'unavailable', reason }` döndürür.

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Ayrıca bakınız {#see-also}

- [Mimari ve doğrulama sınırları](./architecture.md)
- [Çalışan vitrin](./showcase.md)
- [Kullanım senaryoları](./use-cases.md)
- [Bu sitenin derlenmesi](./this-site.md)
