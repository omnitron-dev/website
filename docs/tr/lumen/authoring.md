---
id: "tr/lumen/authoring"
slug: "/tr/docs/lumen/authoring"
title: "Lumen ile İçerik Yazımı"
description: "Bağlantılar, sekmeler, çalıştırılabilir örnekler, matematiksel ifadeler ve diyagramlar içeren bir Lumen sayfası yazın."
locale: "tr"
canonicalId: "lumen/authoring"
canonicalSha256: "29e39ba6d4d8916a"
---

# Lumen ile İçerik Yazımı {#authoring-with-lumen}

Belgeyi statik HTML olarak da kullanışlı tutun. Yalnızca etkileşimin okuyucunun bir sonucu incelemesine yardımcı olduğu noktalara bir ada (island) ekleyin.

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

Baştaki eğik çizgi, `slug` değerini mutlak bir site rotası yapar. Göreli bir slug ise belge dizininden çözümlenir. Bir `index.md` dosyası üst rotasını kullanır. `id`, belgeyi derlem (corpus) ve kenar çubuğunda adlandırır; herkese açık rotadan bağımsızdır.

Diğer sayfalar veya harici okuyucular bir bağlantıya bağımlı olduğunda açık başlık kimlikleri (ID) kullanın. Tekrarlanan otomatik başlıklar benzersiz sayısal sonekler alır. Yinelenen açık kimlikler hata olarak değerlendirilir.

### Frontmatter şeması ve erişim projeksiyonu {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, `MAX_DOCUMENT_BYTES` = `10 MiB` ve `MAX_FRONTMATTER_BYTES` = `64 KiB` kesin sınırlarıyla) `id`, `title`, `description`, `status`, `version`, `tags`, `relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access` (`'public' | 'internal' | 'confidential'`), `sidebar_position`, `sidebar_label`, `paper`, `authors`, `abstract`, `keywords`, `hide_table_of_contents`, `slug` ve `custom_edit_url` alanlarını doğrular (`.passthrough()` ile birlikte çalışır; bu sayede `locale` gibi ek anahtarlar derlem yükleyiciye aktarılır).

Erişim projeksiyonu `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10` < `security_officer` `20` < `admin` `30`) ve `defaultRoleGrants` (`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`) tanımlarını kullanır; tanınmayan değerlerde kapalı hata (`FRONTMATTER_INVALID_ACCESS`) ile durur. Ayrıca tek bir başlığı veya bloğu `access` / `data-access` özniteliğiyle kısıtlayabilirsiniz — bir başlığı kısıtlamak, HTML, arama veya Markdown dışa aktarımından önce o başlığın tüm bölümünü ve iç içe alt bölümlerini kaldırır.

## Tek kaynak, birden fazla okuyucu {#one-source-multiple-readers}

Lumen, `:::<kind>{title="..."}` sözdizimini kullanan altı yerleşik uyarı türünü (`ADMONITION_KINDS`: `note`, `tip`, `warning`, `danger`, `info`, `caution`) destekler:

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

Mermaid diyagramları, ELK yerleşimleri dahil olmak üzere gerçek tarayıcı motorunu kullanır. Statik HTML okunabilir diyagram kaynağını korur. İstemci `MermaidDiagram` bileşenini kaydeder ve ada (island) görünür hale geldiğinde motoru yükler; geçersiz diyagramlar bir hata gösterir ve kaynaklarını korur. Paylaşılan yardımcı işlev `@omnitron-dev/lumen-ast/diagrams` üzerinden kullanılabilir. SVG işleme için bir tarayıcı DOM'u gerektirir; PDF ve Markdown dışa aktarımları şu anda diyagram kaynağını korur. Noktalama işareti içeren etiketleri tırnak içine alın; örneğin `A["Infrastructure (Docker / bare-metal)"]`. Mermaid kaçış kodları, HTML `&` öneki olmadan `#quot;` veya `#40;` biçimini kullanır. Dar ekranlarda diyagramı yatay olarak kaydırın veya kaynağını genişletin.

## Dosya ağaçları {#file-trees}

Dizin yapıları için yerleşik dosya ağacı bloğunu kullanın. Dosya adlarını satır içi kod içinde, açıklamaları ise normal Markdown olarak yazın. Lumen 0.4.8 sürümünden itibaren alt öğeleri bulunan klasörler klavyeyle erişilebilen yerel açılır/kapanır kontroller kullanır ve genişletilmiş olarak başlar.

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

Blok statik HTML olarak işlenir. İç içe listeler, dosya adları ve açıklamalar arama, Markdown ve PDF dışa aktarımlarında okunabilir kalır; dosyalar sahte bağlantılar değildir. Bu bir Lumen derleme yönergesidir. Prism ResearchEditor bunu opak kaynak olarak korur; bağımsız ResearchDocument okuyucusu ise dosya ağacı işlemek yerine bilinmeyen yönerge bildirir.

## Seçici React adaları {#selective-react-islands}

Bir PDX bileşeni (widget) sabit prop değerleri bildirir. Sitenin istemci giriş noktası React bileşenini `LumenShell` ile kaydeder; paylaşılan portal çalışma zamanı bileşeni bildirilen tetikleyicide etkinleştirir.

```jsx
<ApiExplorer hydrate="load" />
```

Bu sitenin [API gezgini](../reference/api-index.mdx), oluşturulan herkese açık dışa aktarım envanteriyle desteklenen çalışan bir adadır (island). Belgenin geri kalanı sunucu tarafında işlenir ve JavaScript olmadan da okunabilir.

Desteklenen etkinleştirme tetikleyicileri `load`, `idle`, `visible`, `interaction` ve özel DOM olay tetikleyicileridir (`on<event>`, örneğin `setupEventTrigger` tarafından desteklenen `onopen-inspector`).
Prop'lar, SSR ve tarayıcı tarafından paylaşılan katı bir JSON sınırından `@omnitron-dev/lumen-ast/islands` üzerinden geçer (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, en fazla `64` iç içe geçme düzeyi). Desteklenmeyen değerler, döngüler ve boyut sınırını aşan prop'lar açıkça hata verir; sessizce farklı değerlere dönüştürülmezler. Rastgele belge ifadeleri uygulama kodu değildir. Uygulama bileşenlerini güvenilir istemci giriş noktasında içe aktarın ve kaydedin.

## Bileşen kaynağı {#component-source}

Güvenilir bir React önizlemesini onu uygulayan modülün tam yanında tutmak için `@omnitron-dev/lumen-ui/blocks` paketinden `ComponentExample` kullanın:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Sürüm gereksinimleri"}
`ComponentExample`, yerel Kaynak açılır bölümü ve Sıfırla (Reset) denetimi Lumen 0.4.8 itibarıyla kullanılabilir. Önizleme hata izolasyonu, aşamalı sözdizimi vurgulama ve `@omnitron-dev/lumen-ast/highlight` giriş noktası Lumen 0.4.9 veya sonraki bir sürümü gerektirir.
:::

Kaynak bölümü yerel bir açılır/kapanır kontrol kullanır ve hidrasyon öncesinde de okunabilir kalır. Sıfırla (Reset) denetimi, kaynağı açık tutarken önizlemeyi yeniden bağlar; istemci işleme hatası önizleme içinde izole kalır, böylece Kaynak ve Sıfırla denetimleri kullanılabilir olmaya devam eder. Kopyalama denetimi özgün metni, yorumları ve satır sonlarını korur. [Prism kataloğu](../frontend/prism/components.md) da aynı çerçeveyi kullanır.

`CodeBlock`, kaynağı görünür hale geldiğinde açık ve koyu tema sözdizimi renklerini ekler. Tarayıcı dostu `@omnitron-dev/lumen-ast/highlight` giriş noktasını kullanır; bu giriş noktası `highlightCode(code, language?, { signal? })` ile sabit belirteç (token) türlerini dışa aktarır ve istenen dil gramerini talep üzerine yükler. Bir `AbortSignal` geçirilmesi, gezinme veya prop değişiklikleri bloğu geçersiz kıldığında belirteçlemeyi atlarken gramer indirmesini çağıranlar arasında paylaşır (`CodeBlock` otomatik olarak effect kapsamlı bir sinyal geçirir). TypeScript derleyicisi ve Twoslash istemci paketinin dışında kalır. Bilinmeyen diller düz metin olarak kalır; başarısız olan bir gramer indirmesi tam kaynağın yanında bir durum bilgisi gösterir.

0.4.12 sürümünden itibaren sözdizimi renkleri makine yükünden bağımsızdır. Belirteçleme (tokenization) deterministik bir girdi bütçesi kullanır: en fazla 2.500 satır (daha büyük bloklar için ilk 400 satır), satır başına 2.048 karakter ve toplamda 131.072 karakter. Bütçeyi aşan ilk satırdan önce durur ve bu satır ile sonraki tüm kaynağı, tam UTF-16 kod birimlerini ve `\n`/`\r\n`/`\r` satır sonlarını koruyarak tek bir düz metin düğümü olarak tutar. Kopyalama her zaman özgün kaynağın tamamını ve satır sonlarını korur. `LumenShell`'in kopyalama denetimi denetleyicisi (`DocumentCode`), konak sahipliğini bir `WeakMap` içinde artımlı olarak izler (ilgisiz DOM kaldırmaları kod bloklarını yeniden taramaz), `contenteditable="true"` bölgeleri içindeki kopyalama denetimlerini gizleyip düzenlenebilir mod sona erdiğinde geri yükler ve bir `<pre>` öğesi değiştirildiğinde veya `.lumen-doc` içine taşındığında kopyalama hedeflerini temiz bir şekilde günceller.

Kod blokları ayrıca `//`, `#` veya `/* */` yorumları içinde sihirli satır yorumlarını (`@omnitron-dev/lumen-ast` içindeki `parseCodeDirectives`) destekler: `[!code highlight]`, `[!code ++]` (diff eklendi), `[!code --]` (diff kaldırıldı) ve `[!code focus]`.

## Çıkarılan türleri inceleme {#inspect-inferred-types}

Bir `typescript twoslash` kod bloğu, gerçek TypeScript dil hizmetinden analiz ister. Şapka işareti (`^`) bir önceki satırdaki sembolü gösterir:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Yukarıdaki ek açıklama bu sitenin derlenmesi sırasında oluşturulmuştur; elle yazılmış bir tür etiketi değildir. Analiz, derleyicinin paketlenmiş standart kütüphanelerini bağımsız bir sanal dosyada kullanır; kodu çalıştırmaz veya bu web sitesinin çalışma alanı bağımlılıklarını içe aktarmaz.

## Matematiksel belgeler {#mathematical-documents}

$E = mc^2$ gibi satır içi matematiksel ifadeler ve blok denklemler KaTeX kullanır:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Bu sitenin istemci giriş noktası `@omnitron-dev/prism/components/research/styles.css` dosyasını içe aktarır; böylece Vite paylaşılan matematik stil dosyasını ve yazı tiplerini diğer yerel varlıklarla birlikte yayımlar. Harici bir yazı tipi CDN'i gerekmez.

### Biçimsel matematiksel ortamlar ve akıllı çapraz başvurular {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast`, on adet biçimsel matematiksel ortam türünü (`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`, `proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`, `axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`, `of`/`for` ve `access` öznitelikleriyle destekler. `MathNumberingEngine`, `resolveProofLink`, `generateMathAnchor` ve `QED_SYMBOL`, belgeler arasında otomatik numaralandırmayı ve kanıt bağlantılandırmayı yönetir.

Satır içi **akıllı çapraz başvurular** (`@thm:spectral-decomp` veya `@api:CorpusGraph#resolveAnchor` gibi `@<domain>:<target>` biçimleri) `parseSmartRef` ve `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) tarafından ayrıştırılır ve derlem grafiği üzerinden çözümlenir.

Bir makale için `pdf.paperSections` ayarını istediğiniz belge kimliklerine veya kaynak yollarına göre belirleyin ve ardından şunu çalıştırın:

```bash
lumen pdf --outDir papers
```

Bu komut, çevrimdışı Typst derleyicisini (`@omnitron-dev/lumen-ast/typst` içindeki `compileTypst(ast, options)`) kullanarak seçilen her herkese açık belge için bir PDF oluşturur. `PdfOptions` / `TypstOptions`; `paperSize` (varsayılan `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, özel `fontData` (en fazla `16` dosya / `32 MiB`), `timeoutMs` (varsayılan `30_000`, en fazla `120_000`) ve `signal` seçeneklerini yapılandırır. Paketlenmiş çevrimdışı yazı tipleri `NewCM10-*`, `NewCMMath-Regular.otf` ve `DejaVuSansMono.ttf` dosyalarıdır; kesin sınırlar Typst kaynağını `2 MiB`, üretilen PDF'i `64 MiB`, tekil denklemleri `32 KiB` ve eşzamanlılığı `4` çalışan (worker) ile sınırlar. Çıktı dizini zorunludur; boş bir herkese açık seçim veya bilinmeyen bir `pdf.paperSections` girdisi derlemeden önce hata verir. Bu dizin içindeki PDF dosya adlarını belge kimlikleri belirler; mutlak yollar ve üst dizin geçişleri (traversal) reddedilir. Desteklenmeyen matematiksel komutlar açıkça hata verir. HTML `katexMacros` tanımları PDF makrolarını tanımlamaz; diyagram blokları PDF çıktısında kaynaklarını korur.

Herkese açık belge kimliklerinin, rotalarının ve matematiksel nesne kimliklerinin TypeScript birleşim (union) türlerini dışa aktarmak için `lumen types --outDir generated` komutunu kullanın. Bilinçli olarak boş bırakılmış bir derlem `never` birleşimleri üretir. Her iki dışa aktarma komutu da ayrıştırma hatalarını reddeder ve önceki üretimin tamamını Lumen'in doğrulanmış yayıncısı aracılığıyla değiştirir. Başarısız olan bir derleme önceki çıktıyı korur. Her dışa aktarım için statik sitenin çıktısından ve onun üst veya alt dizinlerinden ayrı, özel bir dizin kullanın.

Yapılandırılan kaynak dizini (varsayılan olarak `docs`) mevcut olmalıdır. Yalnızca `pagesDir` içinde içeriğe sahip bir site dahil olmak üzere boş olabilir; açıkça yapılandırılmış bir sayfalar dizini de mevcut olmalıdır. Eksik bir dizin boş bir derlem değil, bir hatadır.

## İzole bir örnek çalıştırma {#run-an-isolated-example}

Bu JavaScript kod parçacığı, yetkisiz (capability-free) bir QuickJS çalışma zamanına sahip özel bir tarayıcı çalışanı (worker) içinde çalışır. Ağ, DOM, dosya sistemi veya ana makine kimlik bilgilerine erişimi yoktur. Kod parçacığını düzenlemek yalnızca bu yerel örneği değiştirir; bir Omnitron hizmetini çağırmaz.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Yukarıdaki düzenleyici, bu PDX bileşenindeki sabit `code` değeriyle başlar:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

`[2, 4, 6]` sonucunu üretmek için başlangıç ifadesini çalıştırın. Çarpanı değiştirip tekrar çalıştırın. Sayfayı yeniden yükleyerek ifadeyi sıfırlayın. Zaman aşımı veya geçersiz bir ifade sonuç alanında görünür; sonraki çalıştırma yeni bir yürütme başlatır.

Kendi etkileşimli deneme alanlarını (playground) gömen uygulamalar, `@omnitron-dev/lumen-ui` paketinden `NetronPlayground` ve `executeSandboxedCode` öğelerini kullanabilir (`mode: 'local' | 'server'`, `execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Geniş içerikleri okuma {#reading-wide-content}

Kodlar, tablolar, diyagramlar ve API sembol listesi kendi yerel kaydırma davranışlarını korur.
Dahili kaydırma çubukları ince kalır ve yerleşimi değiştirmeden yalnızca üzerine gelindiğinde
veya klavye odağı alındığında görünür olur. Dokunmatik ve yüksek kontrast modları yerel görünürlüğü korur.
Bir kod bloğuna, tabloya veya diyagrama ulaşmak için Tab tuşunu, ardından kaydırmak için
ok tuşlarını kullanın; dosya ağaçları mevcut açma/kapama denetimlerini kullanır.
Statik HTML, istemci tarafı JavaScript olmadan da kullanılabilir kalır.

Bir Markdown tablosunda tirelerden oluşan satır sütun başlıklarını işaretler. Sayısal bir sütunu sağa hizalamak için sonuna iki nokta üst üste, ortalamak içinse her iki ucuna iki nokta üst üste ekleyin. Bu kılavuz, bu tercihleri HTML ve PDF çıktılarında koruyan Lumen işleyici düzeltmesini içerir. Markdown yansıması da özgün hizalamayı korur. Tabloyu [paket listesinde](../reference/packages.md) inceleyebilirsiniz.

## Sonucu doğrulama {#verify-the-result}

Yazım sırasında `lumen check` komutunu çalıştırın, ardından derleme alıp gerçek çıktıyı inceleyin. Bir ayrıştırıcının bir bileşeni (widget) kabul etmesi, kayıtlı bileşeninin yüklendiğinin kanıtı değildir; bunu üretim önizlemesinde mutlaka çalıştırarak test edin. Klavye odağını, dar görüntü alanlarını ve her iki renk temasını da kontrol edin.

## Programatik AST ve UI giriş noktaları {#programmatic-ast-and-ui}

Özel derleme araçları, düzenleyiciler ve etkileşimli adalar (islands), CLI'ye alt
süreç başlatmadan doğrudan temel AST derleyicisini ve UI yapı taşlarını kullanabilir:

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

`projectTextRange(input, leaf, rendered, space, range)` sıfır tabanlı
yarı açık UTF-16 aralıklarını (`LumenTextRange`) her iki yönde de (`'text'` →
`'source'` veya `'source'` → `'text'`) eşler; yalnızca CRLF/CR → LF satır sonu
normalleştirmesini kabul eder ve konumlar eksik olduğunda, metin dönüştürüldüğünde,
sınırlar geçersiz olduğunda veya bir sınır CRLF/vekil çiftini (surrogate pair) böldüğünde
`{ kind: 'unavailable', reason }` döndürür.

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, ve AST tür koruyucuları (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`, `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Ayrıca bakınız {#see-also}

- [Mimari ve doğrulama sınırları](./architecture.md)
- [Çalışan vitrin](./showcase.md)
- [Kullanım senaryoları](./use-cases.md)
- [Bu sitenin derlemesi](./this-site.md)
