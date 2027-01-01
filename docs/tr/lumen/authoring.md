---
id: "tr/lumen/authoring"
slug: "/tr/docs/lumen/authoring"
title: "Lumen ile Belge Yazımı"
description: "Bağlantılar, sekmeler, çalıştırılabilir örnekler, matematiksel ifadeler ve diyagramlar içeren bir Lumen sayfası yazın."
locale: "tr"
canonicalId: "lumen/authoring"
canonicalSha256: "3ebf0ab8eee3e923"
---

# Lumen ile Belge Yazımı {#authoring-with-lumen}

Belgeyi statik HTML olarak da yararlı kalacak şekilde tutun. Etkileşimin okuyucunun bir sonucu incelemesine yardımcı olduğu yerlere bir ada (island) ekleyin.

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

Baştaki bir eğik çizgi (`/`), `slug` değerini mutlak bir site rotası yapar. Göreli bir slug ise belge dizininden çözümlenir. `index.md` dosyası üst dizininin rotasını kullanır. `id`, belgeyi derlem (corpus) ve kenar çubuğunda adlandırır; herkese açık rotadan ayrıdır.

Diğer sayfalar veya harici okuyucular bir bağlantıya bağımlıysa açık başlık kimlikleri (ID) kullanın. Tekrarlanan otomatik başlıklar benzersiz sayısal sonekler alır. Yinelenen açık kimlikler hata üretir.

### Frontmatter şeması ve erişim projeksiyonu {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, katı sınırlar:
`MAX_DOCUMENT_BYTES` = `10 MiB` ve `MAX_FRONTMATTER_BYTES` = `64 KiB`),
`id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` ve `custom_edit_url` alanlarını doğrular
(`.passthrough()` ile `locale` gibi ek anahtarlar da derlem yükleyicisine
aktarılır).

Erişim projeksiyonu `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) ve `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`) tanımlarını
kullanır; tanınmayan değerlerde `FRONTMATTER_INVALID_ACCESS` hatasıyla
kapalı-hata (fail-closed) davranışı gösterir. Ayrıca tek bir başlığı veya
bloğu `access` / `data-access` özniteliğiyle kısıtlayabilirsiniz — bir
başlığı kısıtlamak, HTML, arama veya Markdown dışa aktarımından önce tüm
bölümünü ve iç içe alt bölümlerini çıkarır.

## Tek kaynak, çoklu okuyucu {#one-source-multiple-readers}

Lumen, `:::<kind>{title="..."}` sözdizimiyle altı yerleşik uyarı (admonition)
türünü (`ADMONITION_KINDS`: `note`, `tip`, `warning`, `danger`, `info`, `caution`)
destekler:

:::note{title="Sözleşmeyi görünür tutun"}
Durum sahipliğini, önkoşulları, hata davranışını ve temizleme adımlarını örneğin hemen yanında bulundurun. Arama ve ajan dışa aktarımları aynı herkese açık belge ağacını görür.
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

Mermaid girdisini görmek için çizimin altındaki **Diagram source** bölümünü açın. Tarayıcının işlediği (render ettiği) girdiyle birebir aynıdır.

Mermaid diyagramları, ELK düzenleri de dahil olmak üzere gerçek tarayıcı
motorunu kullanır. Statik HTML okunabilir diyagram kaynağını korur. İstemci
`MermaidDiagram` bileşenini kaydeder ve ada görünür olduğunda motoru yükler;
geçersiz diyagramlar bir hata gösterir ve kaynaklarını korur. Paylaşılan
yardımcı `@omnitron-dev/lumen-ast/diagrams` üzerinden kullanılabilir. SVG
işleme için tarayıcı DOM'u gerektirir; PDF ve Markdown dışa aktarımları şu
anda diyagram kaynağını korur. Noktalama işareti içeren etiketleri tırnak
içine alın; örneğin `A["Infrastructure (Docker / bare-metal)"]`. Mermaid
kaçış kodları HTML `&` öneki olmadan `#quot;` veya `#40;` biçimini kullanır.
Dar ekranlarda diyagramı yatay olarak kaydırın veya kaynağını genişletin.

## Dosya ağaçları {#file-trees}

Dizin düzenleri için yerleşik dosya ağacı bloğunu kullanın. Dosya adlarını
satır içi kod içinde, açıklamaları ise olağan Markdown olarak yazın. Lumen
0.4.8 itibarıyla alt öğe içeren klasörler klavyeyle erişilebilir yerel
açılır/kapanır denetimler kullanır ve açık olarak başlar.

:::filetree{title="my-service/"}
- `src/` — uygulama kaynağı
  - `main.ts` — giriş noktası
  - `modules/`
    - `users.module.ts` — özellik modülü
- `package.json` — bağımlılıklar ve komutlar
:::

Ağacı yeniden üretmek için bu Markdown'ı kopyalayın:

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
bunu opak kaynak olarak korur; bağımsız ResearchDocument okuyucusu ise bir
dosya ağacı işlemek yerine bilinmeyen yönerge bildirir.

## Seçici React adaları {#selective-react-islands}

Bir PDX bileşeni (widget) değişmez (literal) prop'lar bildirir. Sitenin istemci girişi React bileşenini `LumenShell` ile kaydeder; paylaşılan portal çalışma zamanı bunu bildirilen tetikleyicide etkinleştirir.

```jsx
<ApiExplorer hydrate="load" />
```

Bu sitenin [API gezgini](../reference/api-index.mdx), üretilen herkese açık bir dışa aktarım envanteriyle desteklenen çalışan bir adadır. Belgenin geri kalanı sunucu tarafında işlenmiş ve JavaScript olmadan okunabilir kalır.

Desteklenen etkinleştirme tetikleyicileri `load`, `idle`, `visible`,
`interaction` ve özel DOM olay tetikleyicileridir (`on<event>`, örn.
`onopen-inspector`, `setupEventTrigger` tarafından desteklenir).
Prop'lar, `@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`,
en fazla `64` iç içe geçme düzeyi) üzerinden SSR ve tarayıcı tarafından
paylaşılan katı bir JSON sınırından geçer. Desteklenmeyen değerler, döngüler ve
boyut sınırını aşan prop'lar açıkça hata verir; sessizce farklı değerlere
dönüştürülmez. Keyfi belge ifadeleri uygulama kodu değildir. Uygulama
bileşenlerini güvenilir istemci girişinde içe aktarın ve kaydedin.

## Bileşen kaynağı {#component-source}

Güvenilir bir React önizlemesini onu uygulayan kesin modülün yanında tutmak için `@omnitron-dev/lumen-ui/blocks` içinden `ComponentExample` kullanın:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Sürüm gereksinimleri"}
`ComponentExample`, yerel Source açılır alanı ve Reset denetimi Lumen 0.4.8 itibarıyla kullanılabilir. Önizleme hata yalıtımı, aşamalı sözdizimi vurgulama ve `@omnitron-dev/lumen-ast/highlight` girişi Lumen 0.4.9 veya sonraki bir sürümünü gerektirir.
:::

Source yerel bir açılır denetim kullanır ve hidrasyon öncesinde de okunabilir kalır. Reset, kaynağı açık tutarak önizlemeyi yeniden bağlar (remount); istemci tarafındaki bir işleme hatası önizleme içinde kalır, böylece Source ve Reset kullanılabilir olmaya devam eder. Kopyalama denetimi özgün metni, yorumları ve satır sonlarını korur. [Prism kataloğu](../frontend/prism/components.md) da bu aynı çerçeveyi kullanır.

`CodeBlock`, kaynağı görünür olduğunda açık ve koyu tema sözdizimi renklerini ekler. `highlightCode(code, language?, { signal? })` işlevini ve değişmez belirteç (token) türlerini dışa aktaran, tarayıcı uyumlu `@omnitron-dev/lumen-ast/highlight` girişini kullanır ve istenen dil gramerini isteğe bağlı olarak yükler. Bir `AbortSignal` geçirilmesi, gramer indirmesini çağıranlar arasında paylaşırken gezinme veya prop değişiklikleri bloğu geçersiz kıldığında belirteçleştirmeyi atlar (`CodeBlock` etki kapsamlı bir sinyali otomatik olarak geçirir). TypeScript derleyicisi ve Twoslash istemci paketinin dışında kalır. Bilinmeyen diller düz metin olarak kalır; başarısız bir gramer indirmesi tam kaynağın yanında bir durum bildirimi gösterir.

0.4.12 sürümünden itibaren sözdizimi renkleri makine yükünden bağımsızdır. Belirteçleştirme deterministik bir girdi bütçesi kullanır: en fazla 2.500 satır (daha büyük bloklar için ilk 400 satır), satır başına 2.048 karakter ve toplam 131.072 karakter. Bütçeyi aşan ilk satırdan önce durur ve o satır ile sonraki tüm kaynağı, kesin UTF-16 kod birimlerini ve `\n`/`\r\n`/`\r` satır sonlarını koruyan tek bir düz metin düğümü olarak tutar. Kopyalama her zaman tüm özgün kaynağı ve satır sonlarını korur. `LumenShell`'in kopyalama denetimi denetleyicisi (`DocumentCode`), konak sahipliğini bir `WeakMap` içinde artımlı olarak izler (ilgisiz DOM kaldırma işlemleri kod bloklarını yeniden taramaz), `contenteditable="true"` bölgelerinin içindeki kopyalama denetimlerini gizler ve düzenlenebilir mod sona erdiğinde geri yükler, ayrıca bir `<pre>` öğesi `.lumen-doc` içine taşındığında veya değiştirildiğinde kopyalama hedeflerini temiz biçimde günceller.

Kod blokları ayrıca `//`, `#` veya `/* */` yorumları içinde sihirli satır
yorumlarını (`@omnitron-dev/lumen-ast` içindeki `parseCodeDirectives`)
destekler: `[!code highlight]`, `[!code ++]` (diff eklendi),
`[!code --]` (diff kaldırıldı) ve `[!code focus]`.

## Çıkarılan türleri inceleme {#inspect-inferred-types}

Bir `typescript twoslash` kod bloğu gerçek TypeScript dil servisinden analiz talep eder. Şapka işareti (`^`) bir önceki satırdaki sembolü gösterir:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Yukarıdaki ek açıklama bu sitenin derlenmesi sırasında üretilir. Elle yazılmış bir tür etiketi değildir. Analiz, derleyicinin paketlenmiş standart kütüphanelerini bağımsız bir sanal dosyada kullanır; kodu çalıştırmaz veya bu web sitesinin çalışma alanı bağımlılıklarını içe aktarmaz.

## Matematiksel belgeler {#mathematical-documents}

$E = mc^2$ gibi satır içi matematiksel ifadeler ve blok denklemler KaTeX kullanır:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Bu sitenin istemci girişi `@omnitron-dev/prism/components/research/styles.css` dosyasını içe aktarır; böylece Vite paylaşılan matematik stil sayfasını ve yazı tiplerini diğer yerel varlıklarla birlikte yayımlar. Herhangi bir yazı tipi CDN'ine gerek yoktur.

### Biçimsel matematik ortamları ve akıllı çapraz başvurular {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast`, `id`, `title`, `status` (`MATH_STATUS_VALUES`:
`verified`, `draft`, `axiom`, `deprecated`), `dependsOn`, `proves`, `number`,
`unnumbered`, `of`/`for` ve `access` öznitelikleriyle on biçimsel matematik
ortamı türünü (`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`,
`lemma`, `proposition`, `corollary`, `proof`, `remark`, `example`,
`hypothesis`) destekler. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` ve `QED_SYMBOL` belgeler arası otomatik numaralandırmayı
ve kanıt bağlamayı yönetir.

Satır içi **akıllı çapraz başvurular** (`@thm:spectral-decomp` veya
`@api:CorpusGraph#resolveAnchor` gibi `@<domain>:<target>`)
`parseSmartRef` ve `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) tarafından
ayrıştırılır ve derlem grafına göre çözümlenir.

Bir makale için `pdf.paperSections` değerini istediğiniz belge kimliklerine veya kaynak yollarına ayarlayın, ardından şunu çalıştırın:

```bash
lumen pdf --outDir papers
```

Komut, çevrimdışı Typst derleyicisini (`@omnitron-dev/lumen-ast/typst` içinden `compileTypst(ast, options)`) kullanarak seçilen her herkese açık belge için bir PDF yazar. `PdfOptions` / `TypstOptions`; `paperSize` (varsayılan `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, özel `fontData` (en fazla `16` dosya / `32 MiB`), `timeoutMs` (varsayılan `30_000`, en fazla `120_000`) ve `signal` seçeneklerini yapılandırır. Paketlenmiş çevrimdışı yazı tipleri `NewCM10-*`, `NewCMMath-Regular.otf` ve `DejaVuSansMono.ttf` dosyalarıdır; katı sınırlar Typst kaynağını `2 MiB`, üretilen PDF'i `64 MiB`, tekil denklemleri `32 KiB` ve eşzamanlılığı `4` işçi (worker) ile sınırlar. Çıktı dizini zorunludur; boş bir herkese açık seçim veya bilinmeyen bir `pdf.paperSections` girişi derleme öncesinde hata verir. Belge kimlikleri bu dizin içindeki PDF dosya adlarını belirler; mutlak yollar ve dizin geçişi (traversal) reddedilir. Desteklenmeyen matematiksel komutlar açıkça hata verir. HTML `katexMacros` tanımları PDF makrolarını tanımlamaz; diyagram blokları PDF çıktısında kaynaklarını korur.

Herkese açık belge kimliklerinin, rotaların ve matematiksel nesne kimliklerinin TypeScript birleşim (union) türlerini dışa aktarmak için `lumen types --outDir generated` komutunu kullanın. Bilinçli olarak boş bırakılmış bir derlem `never` birleşimleri üretir. Her iki dışa aktarım komutu da ayrıştırma hatalarını reddeder ve önceki tüm çıktıyı Lumen'in doğrulanmış yayımcısı üzerinden değiştirir. Başarısız bir derleme önceki çıktıyı korur. Her dışa aktarım için statik sitenin çıktısından ve onun üst veya alt dizinlerinden ayrı, özel bir dizin kullanın.

Yapılandırılan kaynak dizin (varsayılan olarak `docs`) mevcut olmalıdır. Yalnızca `pagesDir` içinde içeriğe sahip bir site dahil olmak üzere boş olabilir; açıkça yapılandırılmış bir sayfalar dizini de mevcut olmalıdır. Eksik bir dizin boş bir derlem değil, bir hatadır.

## Yalıtılmış bir örnek çalıştırma {#run-an-isolated-example}

Bu JavaScript kod parçacığı, yetkisiz (capability-free) bir QuickJS çalışma
zamanına sahip özel bir tarayıcı işçisi (worker) içinde çalışır. Ağ, DOM, dosya
sistemi veya konak kimlik bilgisi erişimi yoktur. Parçacığı düzenlemek yalnızca
bu yerel örneği değiştirir; bir Omnitron servisini çağırmaz.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Yukarıdaki düzenleyici bu PDX bileşenindeki değişmez `code` değeriyle başlar:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

`[2, 4, 6]` sonucunu üretmek için ilk ifadeyi çalıştırın. Çarpanı değiştirin ve tekrar çalıştırın. Sayfayı yeniden yükleyerek ifadeyi sıfırlayın. Zaman aşımı veya geçersiz bir ifade sonuç alanında görünür; sonraki çalıştırma yeni bir yürütme başlatır.

Kendi etkileşimli oyun alanını (playground) gömen uygulamalar,
`@omnitron-dev/lumen-ui` içinden `NetronPlayground` ve `executeSandboxedCode`
bileşenlerini kullanabilir (`mode: 'local' | 'server'`, `execute`, `timeoutMs`,
`readOnly`, `snapshot`, `onExecute`).

## Geniş içerikleri okuma {#reading-wide-content}

Kod blokları, tablolar, diyagramlar ve API sembol listesi kendi yerel kaydırma davranışını korur.
İç kaydırma çubukları ince kalır ve düzeni değiştirmeden yalnızca fareyle üzerine gelindiğinde
veya klavye odağı verildiğinde görünür. Dokunmatik ve yüksek kontrast modları yerel görünürlüğü korur.
Bir kod bloğuna, tabloya veya diyagrama ulaşmak için Tab tuşunu, kaydırmak için ise ok tuşlarını kullanın;
dosya ağaçları mevcut açma/kapama kontrollerini kullanır. Statik HTML, istemci tarafı JavaScript olmadan da
kullanılabilir kalır.

Bir Markdown tablosunda tire çizgisi sütun başlıklarını belirtir. Sayısal bir sütunu sağa hizalamak için sonuna iki nokta, ortalamak için ise her iki ucuna iki nokta ekleyin. Bu kılavuz, bu hizalama seçimlerini HTML ve PDF çıktılarında koruyan Lumen işleyici düzeltmesini içerir. Markdown yansıması da özgün hizalamayı korur. Tabloyu [paket listesinde](../reference/packages.md) inceleyebilirsiniz.

## Sonucu doğrulama {#verify-the-result}

Yazım sırasında `lumen check` komutunu çalıştırın, ardından derleyip gerçek çıktıyı inceleyin. Ayrıştırıcının bir bileşeni (widget) kabul etmesi, kayıtlı bileşeninin yüklendiğinin kanıtı değildir; bileşeni üretim önizlemesinde deneyin. Klavye odağını, dar görüntü alanlarını ve her iki renk temasını da kontrol edin.

## Programatik AST ve UI giriş noktaları {#programmatic-ast-and-ui}

Özel derleme araçları, düzenleyiciler ve etkileşimli adalar, CLI üzerinden dış işlem başlatmaya gerek kalmadan altta yatan AST derleyicisini ve UI temel yapı taşlarını doğrudan kullanabilir:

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

`projectTextRange(input, leaf, rendered, space, range)` işlevi, sıfır tabanlı
yarı açık UTF-16 aralıklarını (`LumenTextRange`) her iki yönde (`'text'` →
`'source'` veya `'source'` → `'text'`) eşler; yalnızca CRLF/CR → LF satır sonu
normalleştirmesine izin verir ve konumların eksik olması, metnin dönüştürülmüş olması,
sınırların geçersiz olması ya da bir sınırın CRLF/vekil (surrogate) çiftini bölmesi
durumunda `{ kind: 'unavailable', reason }` döndürür.

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, ve AST tür koruyucuları (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (kaydırma boyunca klavye seçimini ve `aria-activedescendant` değerini görünür satırlarla sınırlı tutar), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Ayrıca bakınız {#see-also}

- [Mimari ve doğrulama sınırları](./architecture.md)
- [Çalışan vitrin](./showcase.md)
- [Kullanım senaryoları](./use-cases.md)
- [Bu sitenin derlenmesi](./this-site.md)
