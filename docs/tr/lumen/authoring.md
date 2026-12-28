---
id: "tr/lumen/authoring"
slug: "/tr/docs/lumen/authoring"
title: "Lumen ile Belge Yazımı"
description: "Bağlantılar, sekmeler, çalıştırılabilir örnekler, matematiksel ifadeler ve diyagramlar içeren bir Lumen sayfası yazın."
locale: "tr"
canonicalId: "lumen/authoring"
canonicalSha256: "9970072231ae2dae"
---

# Lumen ile Belge Yazımı {#authoring-with-lumen}

Belgeyi statik HTML olarak da yararlı tutun. Etkileşimin okuyucunun bir sonucu incelemesine yardımcı olduğu yerlere bir ada (island) ekleyin.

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

Baştaki bir eğik çizgi, `slug` değerini mutlak bir site rotası yapar. Göreli bir slug, belge dizininden çözümlenir. Bir `index.md` dosyası üst dizininin rotasını kullanır. `id`, belgeyi derlem ve kenar çubuğu içinde adlandırır; herkese açık rotadan ayrıdır.

Diğer sayfalar veya harici okuyucular bir bağlantıya bağımlı olduğunda açık başlık kimlikleri kullanın. Tekrarlanan otomatik başlıklar benzersiz sayısal son ekler alır. Yinelenen açık kimlikler hata üretir.

### Frontmatter şeması ve erişim projeksiyonu {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, katı sınırları
`MAX_DOCUMENT_BYTES` = `10 MiB` ve `MAX_FRONTMATTER_BYTES` = `64 KiB` olmak üzere)
`id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url` ve `locale` alanlarını doğrular.

Erişim projeksiyonu `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) ve `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`) tanımlarını kullanır;
tanınmayan değerlerde `FRONTMATTER_INVALID_ACCESS` ile güvenli şekilde başarısız
olur. Ayrıca tekil bir başlığı veya bloğu `access` / `data-access` özniteliğiyle
kısıtlayabilirsiniz — bir başlığı kısıtlamak, HTML, arama veya Markdown dışa
aktarımından önce o başlığın tüm bölümünü ve iç içe alt bölümlerini kaldırır.

## Tek kaynak, birden çok okuyucu {#one-source-multiple-readers}

Lumen, `:::<kind>{title="..."}` sözdizimini kullanan altı yerleşik uyarı türünü
(`ADMONITION_KINDS`: `note`, `tip`, `warning`, `danger`, `info`, `caution`) destekler:

:::note{title="Sözleşmeyi görünür tutun"}
Durum sahipliğini, ön koşulları, hata davranışını ve temizleme adımlarını örneğin yanında tutun. Arama ve ajan dışa aktarımları aynı herkese açık belge ağacını görür.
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

Mermaid diyagramları, ELK yerleşimleri dahil olmak üzere gerçek tarayıcı motorunu
kullanır. Statik HTML, okunabilir diyagram kaynağını korur. İstemci
`MermaidDiagram` bileşenini kaydeder ve ada görünür hale geldiğinde motoru
yükler; geçersiz diyagramlar bir hata gösterir ve kaynaklarını korur. Paylaşılan
yardımcı işlev `@omnitron-dev/lumen-ast/diagrams` üzerinden kullanılabilir. SVG
işleme için bir tarayıcı DOM'u gerektirir; PDF ve Markdown dışa aktarımları şu
anda diyagram kaynağını korur. Noktalama işareti içeren etiketleri tırnak içine
alın, örneğin `A["Infrastructure (Docker / bare-metal)"]`. Mermaid kaçış kodları,
HTML `&` ön eki olmadan `#quot;` veya `#40;` kullanır. Dar ekranlarda diyagramı
yatay olarak kaydırın veya kaynağını genişletin.

## Dosya ağaçları {#file-trees}

Dizin yapıları için yerleşik dosya ağacı bloğunu kullanın. Dosya adlarını satır içi
kod içinde, açıklamaları ise düz Markdown olarak yazın. Lumen 0.4.8 sürümünden
itibaren alt öğelere sahip klasörler klavyeyle erişilebilen yerel açılır-kapanır
denetimler kullanır ve açık olarak başlar.

:::filetree{title="my-service/"}
- `src/` — uygulama kaynağı
  - `main.ts` — giriş noktası
  - `modules/`
    - `users.module.ts` — özellik modülü
- `package.json` — bağımlılıklar ve komutlar
:::

Ağacı yeniden oluşturmak için bu Markdown kodunu kopyalayın:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Blok statik HTML olarak işlenir. İç içe listeler, dosya adları ve açıklamalar
arama, Markdown ve PDF dışa aktarımlarında okunabilir kalır; dosyalar sahte
bağlantılar değildir. Bu bir Lumen derleme yönergesidir. Prism ResearchEditor
bunu opak kaynak olarak korur; bağımsız ResearchDocument okuyucusu ise bir dosya
ağacı işlemek yerine bilinmeyen yönerge bildirir.

## Seçici React adaları {#selective-react-islands}

Bir PDX bileşeni değişmez prop değerleri bildirir. Sitenin istemci girişi kendi React bileşenini `LumenShell` ile kaydeder; paylaşılan portal çalışma zamanı, bileşeni bildirilen tetikleyicide etkinleştirir.

```jsx
<ApiExplorer hydrate="load" />
```

Bu sitenin [API gezgini](../reference/api-index.mdx), oluşturulmuş herkese açık dışa aktarım envanteriyle desteklenen çalışan bir adadır. Belgenin geri kalanı sunucu tarafında işlenmiş ve JavaScript olmadan okunabilir durumda kalır.

Desteklenen etkinleştirme tetikleyicileri `load`, `idle`, `visible`,
`interaction` ve özel DOM olay tetikleyicileridir (`on<event>`, ör.
`setupEventTrigger` tarafından desteklenen `onopen-inspector`).
Prop değerleri, SSR ile tarayıcı arasında `@omnitron-dev/lumen-ast/islands`
üzerinden paylaşılan katı bir JSON sınırından geçer (`MAX_ISLAND_PROPS_BYTES` =
`256 KiB`, en fazla `64` düzey iç içe geçme). Desteklenmeyen değerler, döngüler
ve boyutu aşan prop nesneleri açıkça başarısız olur; sessizce farklı değerlere
dönüştürülmezler. Rastgele belge ifadeleri uygulama kodu değildir. Uygulama
bileşenlerini güvenilen istemci girişinde içe aktarın ve kaydedin.

## Bileşen kaynağı {#component-source}

Güvenilen bir React önizlemesini, onu uygulayan tam modülün yanında tutmak için `@omnitron-dev/lumen-ui/blocks` paketindeki `ComponentExample` bileşenini kullanın:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Sürüm gereksinimleri"}
`ComponentExample`, yerel Source açılır bölümü ve Reset denetimi Lumen 0.4.8 sürümünden itibaren kullanılabilir. Önizleme hata yalıtımı, aşamalı sözdizimi vurgulama ve `@omnitron-dev/lumen-ast/highlight` girişi Lumen 0.4.9 veya sonraki bir sürümünü gerektirir.
:::

Source bölümü yerel bir açılır denetim kullanır ve hidrasyon öncesinde de okunabilir kalır. Reset, kaynağı açık tutarak önizlemeyi yeniden bağlar; bir istemci işleme hatası önizleme içinde kalır, böylece Source ve Reset kullanılabilir olmaya devam eder. Kopyalama denetimi özgün metni, yorumları ve satır sonlarını korur. [Prism kataloğu](../frontend/prism/components.md) da aynı çerçeveyi kullanır.

`CodeBlock`, kaynağı görünür hale geldiğinde açık ve koyu tema sözdizimi renklerini ekler. `highlightCode` işlevini ve değişmez belirteç türlerini dışa aktaran, istenen dil gramerini isteğe bağlı olarak yükleyen tarayıcı güvenli `@omnitron-dev/lumen-ast/highlight` girişini kullanır. TypeScript derleyicisi ve Twoslash istemci paketinin dışında kalır. Bilinmeyen diller düz metin olarak kalır; başarısız bir gramer indirmesi tam kaynağın yanında bir durum bilgisi gösterir.

0.4.12 sürümünden itibaren sözdizimi renkleri makine yükünden bağımsızdır. Belirteçleme deterministik bir girdi bütçesi kullanır: en fazla 2.500 satır (daha büyük bloklar için ilk 400 satır), satır başına 2.048 karakter ve toplamda 131.072 karakter. Bütçeyi aşan ilk satırdan önce durur ve o satır ile sonraki tüm kaynakları düz metin olarak bırakır. Kopyalama işlemi her zaman tam özgün kaynağı ve satır sonlarını korur.

Kod blokları ayrıca sihirli satır yorumlarını da (`@omnitron-dev/lumen-ast`
içindeki `parseCodeDirectives`) destekler: `//`, `#` veya `/* */` yorumları
içinde `[!code highlight]`, `[!code ++]` (eklenen fark), `[!code --]`
(kaldırılan fark) ve `[!code focus]`.

## Çıkarılan türleri inceleme {#inspect-inferred-types}

Bir `typescript twoslash` kod bloğu gerçek TypeScript dil hizmetinden analiz ister. Şapka işareti, önceki satırdaki sembolü işaret eder:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Yukarıdaki açıklama bu sitenin derlenmesi sırasında oluşturulmuştur. Elle yazılmış bir tür etiketi değildir. Analiz, derleyicinin paketlenmiş standart kütüphanelerini bağımsız bir sanal dosyada kullanır; kodu çalıştırmaz veya bu web sitesinin çalışma alanı bağımlılıklarını içe aktarmaz.

## Matematiksel belgeler {#mathematical-documents}

$E = mc^2$ gibi satır içi matematiksel ifadeler ve blok denklemler KaTeX kullanır:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Bu sitenin istemci girişi `@omnitron-dev/prism/components/research/styles.css` dosyasını içe aktarır; böylece Vite, paylaşılan matematik stil sayfasını ve yazı tiplerini diğer yerel varlıklarla birlikte yayımlar. Herhangi bir yazı tipi CDN'i gerekmez.

### Biçimsel matematik ortamları ve akıllı çapraz başvurular {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` on adet biçimsel matematik ortam türünü
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) ve
`id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`, `axiom`,
`deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`, `of`/`for` ve
`access` özniteliklerini destekler. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` ve `QED_SYMBOL` belgeler genelinde otomatik numaralandırmayı
ve kanıt bağlantısını yönetir.

Satır içi **akıllı çapraz başvurular** (`@<domain>:<target>`, örneğin
`@thm:spectral-decomp` veya `@api:CorpusGraph#resolveAnchor`) `parseSmartRef`
ve `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) tarafından ayrıştırılır ve
derlem grafiği üzerinden çözümlenir.

Bir makale için `pdf.paperSections` değerini istediğiniz belge kimliklerine veya kaynak yollarına ayarlayın, ardından şu komutu çalıştırın:

```bash
lumen pdf --outDir papers
```

Bu komut, çevrimdışı Typst derleyicisini (`@omnitron-dev/lumen-ast/typst` içindeki `compileTypst(ast, options)`) kullanarak seçilen her herkese açık belge için bir PDF yazar. `PdfOptions` / `TypstOptions` seçenekleri `paperSize` (varsayılan `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, özel `fontData` (en fazla `16` dosya / `32 MiB`), `timeoutMs` (varsayılan `30_000`, en fazla `120_000`) ve `signal` değerlerini yapılandırır. Paketlenmiş çevrimdışı yazı tipleri `NewCM10-*`, `NewCMMath-Regular.otf` ve `DejaVuSansMono.ttf`'dir; katı sınırlar Typst kaynağını `2 MiB`, üretilen PDF'i `64 MiB`, tekil denklemleri `32 KiB` ve eşzamanlılığı `4` çalışanla sınırlar. Çıktı dizini zorunludur; boş bir herkese açık seçim veya bilinmeyen bir `pdf.paperSections` girdisi derlemeden önce başarısız olur. Belge kimlikleri o dizin içindeki PDF dosya adlarını belirler; mutlak yollar ve üst dizine geçiş reddedilir. Desteklenmeyen matematiksel komutlar açıkça başarısız olur. HTML `katexMacros` tanımları PDF makrolarını tanımlamaz; diyagram blokları PDF çıktısında kaynaklarını korur.

Herkese açık belge kimliklerinin, rotaların ve matematiksel nesne kimliklerinin TypeScript birleşim türlerini dışa aktarmak için `lumen types --outDir generated` komutunu kullanın. Bilinçli olarak boş bırakılmış bir derlem `never` birleşimleri üretir. Her iki dışa aktarım komutu da ayrıştırma hatalarını reddeder ve önceki neslin tamamını Lumen'in doğrulanmış yayımlayıcısı aracılığıyla değiştirir. Başarısız bir derleme önceki çıktıyı korur. Her dışa aktarım için statik sitenin çıktısından ve onun üst veya alt dizinlerinden ayrı, özel bir dizin kullanın.

Yapılandırılan kaynak dizin (`docs` varsayılandır) mevcut olmalıdır. Yalnızca `pagesDir` içinde içeriğe sahip bir site dahil olmak üzere boş olabilir; açıkça yapılandırılmış bir sayfalar dizini de mevcut olmalıdır. Eksik bir dizin boş bir derlem değil, bir hatadır.

## Yalıtılmış bir örnek çalıştırma {#run-an-isolated-example}

Bu JavaScript parçacığı, yetkisiz bir QuickJS çalışma zamanına sahip özel bir tarayıcı
çalışanı içinde çalışır. Ağa, DOM'a, dosya sistemine veya ana bilgisayar kimlik
bilgilerine erişimi yoktur. Parçacığı düzenlemek yalnızca bu yerel örneği değiştirir;
herhangi bir Omnitron hizmetini çağırmaz.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Yukarıdaki düzenleyici, bu PDX bileşenindeki değişmez `code` değeriyle başlar:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

`[2, 4, 6]` sonucunu üretmek için ilk ifadeyi çalıştırın. Çarpanı değiştirin ve yeniden çalıştırın. Sayfayı yeniden yükleyerek ifadeyi sıfırlayın. Zaman aşımı veya geçersiz bir ifade sonuç alanında görünür; sonraki çalıştırma yeni bir yürütme başlatır.

Kendi etkileşimli deneme alanını yerleştiren uygulamalar `@omnitron-dev/lumen-ui`
paketindeki `NetronPlayground` ve `executeSandboxedCode` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`) öğelerini kullanabilir.

## Geniş içerikleri okuma {#reading-wide-content}

Kodlar, tablolar, diyagramlar ve API sembol listesi kendi yerel kaydırma davranışlarını korur.
Dahili kaydırma çubukları ince kalır ve düzeni değiştirmeden fareyle üzerine gelindiğinde
veya klavye odağı aldığında görünür hale gelir. Dokunmatik ve yüksek kontrastlı modlar
yerel görünürlüğü korur. Bir kod bloğuna, tabloya veya diyagrama ulaşmak için Tab tuşunu
kullanın, ardından kaydırmak için ok tuşlarını kullanın; dosya ağaçları mevcut
açılır-kapanır denetimlerini kullanır. Statik HTML, istemci JavaScript'i olmadan da
kullanılabilir kalır.

Bir Markdown tablosunda tirelerden oluşan satır sütun başlıklarını belirler. Sayısal bir sütunu sağa hizalamak için sona bir iki nokta üst üste, ortalamak için ise her iki uca iki nokta üst üste ekleyin. Bu kılavuz, söz konusu seçimleri HTML ve PDF'te koruyan Lumen işleyici düzeltmesini içerir. Markdown yansıması özgün hizalamayı korur. Tabloyu [paket listesi](../reference/packages.md) içinde inceleyebilirsiniz.

## Sonucu doğrulama {#verify-the-result}

Yazarken `lumen check` komutunu çalıştırın, ardından derleyin ve gerçek çıktıyı inceleyin. Bir ayrıştırıcının bir bileşeni kabul etmesi, kayıtlı bileşeninin yüklendiğinin kanıtı değildir; bileşeni üretim önizlemesinde deneyin. Klavye odağını, dar görünüm alanlarını ve her iki renk temasını kontrol edin.

## Programatik AST ve UI giriş noktaları {#programmatic-ast-and-ui}

Özel derleme araçları, düzenleyiciler ve etkileşimli adalar, CLI'yi harici bir işlem olarak çağırmaya gerek kalmadan altta yatan AST derleyicisini ve UI temel bileşenlerini doğrudan tüketebilir:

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

`projectTextRange(input, leaf, rendered, space, range)` sıfır tabanlı yarı açık UTF-16 aralıklarını (`LumenTextRange`) her iki yönde (`'text'` → `'source'` veya `'source'` → `'text'`) eşler; yalnızca CRLF/CR → LF satır sonu normalizasyonunu kabul eder ve konumlar eksik olduğunda, metin dönüştürüldüğünde, sınırlar geçersiz olduğunda ya da bir sınır CRLF/vekil çiftini (surrogate pair) böldüğünde `{ kind: 'unavailable', reason }` döndürür.

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` ve `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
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
