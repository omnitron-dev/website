---
id: "tr/lumen/authoring"
slug: "/tr/docs/lumen/authoring"
title: "Lumen ile İçerik Yazımı"
description: "Bağlantılar, sekmeler, çalıştırılabilir örnekler, matematiksel ifadeler ve diyagramlar içeren bir Lumen sayfası yazın."
locale: "tr"
canonicalId: "lumen/authoring"
canonicalSha256: "afbb65a7e399406a"
---

# Lumen ile İçerik Yazımı {#authoring-with-lumen}

Belgeyi statik HTML olarak da yararlı kalacak şekilde tutun. Etkileşimin okuyucunun bir sonucu incelemesine yardımcı olduğu noktalarda bir ada (island) ekleyin.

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

Baştaki eğik çizgi, `slug` değerini mutlak bir site rotası haline getirir. Göreli bir slug ise belge dizininden çözümlenir. `index.md` dosyası üst dizininin rotasını kullanır. `id`, belgeyi derlem (corpus) ve kenar çubuğunda adlandırır; herkese açık rotadan bağımsızdır.

Başka sayfalar veya harici okuyucular bir bağlantıya bağımlıysa açık başlık kimlikleri (ID) kullanın. Tekrarlanan otomatik başlıklar benzersiz sayısal sonekler alır. Yinelenen açık kimlikler hata üretir.

### Frontmatter şeması ve erişim projeksiyonu {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, katı sınırlar `MAX_DOCUMENT_BYTES` = `10 MiB` ve `MAX_FRONTMATTER_BYTES` = `64 KiB` ile) şu alanları doğrular: `id`, `title`, `description`, `status`, `version`, `tags`, `relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access` (`'public' | 'internal' | 'confidential'`), `sidebar_position`, `sidebar_label`, `paper`, `authors`, `abstract`, `keywords`, `hide_table_of_contents`, `slug`, `custom_edit_url` ve `locale`.

Erişim projeksiyonu `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10` < `security_officer` `20` < `admin` `30`) ve `defaultRoleGrants` (`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`) kullanır; tanınmayan değerlerde `FRONTMATTER_INVALID_ACCESS` ile güvenli biçimde kapanarak (fail-closed) başarısız olur. Ayrıca `access` / `data-access` özniteliğiyle tekil bir başlığı veya bloğu kısıtlayabilirsiniz — bir başlığı kısıtlamak, HTML, arama veya Markdown dışa aktarımından önce o başlığın tüm bölümünü ve iç içe alt bölümlerini kaldırır.

## Tek kaynak, birden çok okuyucu {#one-source-multiple-readers}

Lumen, `:::<kind>{title="..."}` sözdizimini kullanarak altı yerleşik uyarı (admonition) türünü (`ADMONITION_KINDS`: `note`, `tip`, `warning`, `danger`, `info`, `caution`) destekler:

:::note{title="Sözleşmeyi görünür tutun"}
Durum sahipliğini, önkoşulları, hata davranışını ve temizleme adımlarını örneğin hemen yanında belirtin. Arama ve ajan dışa aktarımları aynı herkese açık belge ağacını görür.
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

Mermaid girdisini görmek için çizimin altındaki **Diyagram kaynağı** bölümünü açın. Bu, tarayıcının işlediği girdinin aynısıdır.

Mermaid diyagramları, ELK yerleşimleri dahil olmak üzere gerçek tarayıcı motorunu kullanır. Statik HTML okunabilir diyagram kaynağını korur. İstemci `MermaidDiagram` bileşenini kaydeder ve ada görünür olduğunda motoru yükler; geçersiz diyagramlar bir hata gösterir ve kaynaklarını korur. Paylaşılan yardımcı `@omnitron-dev/lumen-ast/diagrams` üzerinden kullanılabilir. SVG oluşturma için tarayıcı DOM'u gerektirir; PDF ve Markdown dışa aktarımları şu anda diyagram kaynağını korur. Noktalama işareti içeren etiketleri tırnak içine alın; örneğin `A["Infrastructure (Docker / bare-metal)"]`. Mermaid kaçış kodları, HTML `&` öneki olmadan `#quot;` veya `#40;` kullanır. Dar ekranlarda diyagramı yatay olarak kaydırın veya kaynağını genişletin.

## Dosya ağaçları {#file-trees}

Dizin yapıları için yerleşik dosya ağacı bloğunu kullanın. Dosya adlarını satır içi kodda, açıklamaları ise normal Markdown içinde tutun. Lumen 0.4.8 itibarıyla alt öğeleri olan klasörler klavyeyle erişilebilir yerel açma/kapama kontrolleri kullanır ve açık olarak başlar.

:::filetree{title="my-service/"}
- `src/` — uygulama kaynağı
  - `main.ts` — giriş noktası
  - `modules/`
    - `users.module.ts` — özellik modülü
- `package.json` — bağımlılıklar ve komutlar
:::

Ağacı yeniden oluşturmak için bu Markdown'ı kopyalayın:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Blok statik HTML olarak işlenir. İç içe listeler, dosya adları ve açıklamalar arama, Markdown ve PDF dışa aktarımlarında okunabilir kalır; dosyalar sahte bağlantılar değildir. Bu bir Lumen derleme yönergesidir. Prism ResearchEditor bunu opak kaynak olarak korur; bağımsız ResearchDocument okuyucusu ise dosya ağacı oluşturmak yerine bilinmeyen bir yönerge bildirir.

## Seçici React adaları {#selective-react-islands}

Bir PDX bileşeni (widget) değişmez prop'lar bildirir. Sitenin istemci giriş noktası React bileşenini `LumenShell` ile kaydeder; paylaşılan portal çalışma zamanı, bildirilen tetikleyicide bileşeni etkinleştirir.

```jsx
<ApiExplorer hydrate="load" />
```

Bu sitenin [API gezgini](../reference/api-index.mdx), oluşturulmuş bir herkese açık dışa aktarım envanteriyle desteklenen çalışan bir adadır. Belgenin geri kalanı sunucu tarafından işlenmiş olarak kalır ve JavaScript olmadan da okunabilir.

Desteklenen etkinleştirme tetikleyicileri `load`, `idle`, `visible`, `interaction` ve özel DOM olay tetikleyicileridir (`on<event>`, örn. `setupEventTrigger` tarafından desteklenen `onopen-inspector`).
Prop'lar, `@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, en fazla `64` iç içe geçme düzeyi) üzerinden SSR ve tarayıcı tarafından paylaşılan katı bir JSON sınırından geçer. Desteklenmeyen değerler, döngüler ve aşırı büyük prop'lar açıkça başarısız olur; sessizce farklı değerlere dönüştürülmezler. Rastgele belge ifadeleri uygulama kodu değildir. Uygulama bileşenlerini güvenilir istemci giriş noktasında içe aktarın ve kaydedin.

## Bileşen kaynağı {#component-source}

Güvenilir bir React önizlemesini tam olarak onu uygulayan modülün yanında tutmak için `@omnitron-dev/lumen-ui/blocks` içinden `ComponentExample` bileşenini kullanın:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Sürüm gereksinimleri"}
`ComponentExample`, yerel Kaynak (Source) açılır alanı ve Sıfırla (Reset) kontrolü Lumen 0.4.8 itibarıyla kullanılabilir. Önizleme hata yalıtımı, aşamalı sözdizimi vurgulama ve `@omnitron-dev/lumen-ast/highlight` giriş noktası Lumen 0.4.9 veya sonraki sürümleri gerektirir.
:::

Kaynak alanı yerel bir açılır kontrol kullanır ve hidrasyon öncesinde de okunabilir kalır. Sıfırla (Reset), kaynağı açık tutarken önizlemeyi yeniden bağlar; bir istemci işleme hatası önizleme içinde kalır, böylece Kaynak (Source) ve Sıfırla (Reset) kullanılabilir olmaya devam eder. Kopyalama kontrolü orijinal metni, yorumları ve satır sonlarını korur. [Prism kataloğu](../frontend/prism/components.md) da aynı çerçeveyi kullanır.

`CodeBlock`, kaynağı görünür hale geldiğinde açık ve koyu sözdizimi renkleri ekler. `highlightCode(code, language?, { signal? })` fonksiyonunu ve sabit belirteç türlerini dışa aktaran, istenen dil dilbilgisini isteğe bağlı olarak yükleyen tarayıcı güvenli `@omnitron-dev/lumen-ast/highlight` giriş noktasını kullanır. Bir `AbortSignal` geçmek, gezinme veya prop değişiklikleri bloğu geçersiz kıldığında belirteçleştirmeyi (tokenization) atlarken dilbilgisi indirmesini çağıranlar arasında paylaşır (`CodeBlock` otomatik olarak etki kapsamlı bir sinyal geçirir). TypeScript derleyicisi ve Twoslash istemci paketinin (bundle) dışında kalır. Bilinmeyen diller düz metin olarak kalır; başarısız bir dilbilgisi indirmesi tam kaynağın yanında bir durum mesajı gösterir.

0.4.12 sürümünden itibaren sözdizimi renkleri makine yükünden bağımsızdır. Belirteçleştirme deterministik bir girdi bütçesi kullanır: en fazla 2.500 satır (daha büyük bloklar için ilk 400 satır), satır başına 2.048 karakter ve toplamda 131.072 karakter. Bütçeyi aşan ilk satırdan önce durur ve o satır ile sonraki tüm kaynağı tam UTF-16 kod birimlerini ve `\n`/`\r\n`/`\r` satır sonlarını koruyarak tek bir düz metin düğümü olarak tutar. Kopyalama her zaman tüm orijinal kaynağı ve satır sonlarını korur. `LumenShell`'in kopyalama kontrolü denetleyicisi (`DocumentCode`), konak sahipliğini bir `WeakMap` içinde artımlı olarak izler (ilgisiz DOM kaldırmaları kod bloklarını yeniden taramaz), `contenteditable="true"` bölgelerinin içindeki kopyalama kontrollerini gizler ve düzenlenebilir mod sona erdiğinde geri yükler, ayrıca bir `<pre>` öğesi değiştirildiğinde veya `.lumen-doc` içine taşındığında kopyalama hedeflerini temiz biçimde günceller.

Kod blokları ayrıca `//`, `#` veya `/* */` yorumları içinde sihirli satır yorumlarını (`@omnitron-dev/lumen-ast` içindeki `parseCodeDirectives`) destekler: `[!code highlight]`, `[!code ++]` (eklenen fark), `[!code --]` (kaldırılan fark) ve `[!code focus]`.

## Çıkarılan türleri inceleme {#inspect-inferred-types}

Bir `typescript twoslash` kod çiti, gerçek TypeScript dil hizmetinden analiz ister. Şapka işareti, bir önceki satırdaki sembolü gösterir:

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

Bu sitenin istemci giriş noktası `@omnitron-dev/prism/components/research/styles.css` dosyasını içe aktarır; bu nedenle Vite, paylaşılan matematik stil sayfasını ve yazı tiplerini diğer yerel varlıklarla birlikte yayınlar. Herhangi bir yazı tipi CDN'i gerekmez.

### Biçimsel matematik ortamları ve akıllı çapraz başvurular {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast`, `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`, `axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`, `of`/`for` ve `access` öznitelikleriyle on biçimsel matematik ortam türünü (`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`, `proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) destekler. `MathNumberingEngine`, `resolveProofLink`, `generateMathAnchor` ve `QED_SYMBOL`, belgeler arasında otomatik numaralandırmayı ve kanıt bağlamayı yönetir.

Satır içi **akıllı çapraz başvurular** (`@<domain>:<target>`, örneğin `@thm:spectral-decomp` veya `@api:CorpusGraph#resolveAnchor`), `parseSmartRef` ve `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) tarafından ayrıştırılır ve derlem grafiğine göre çözümlenir.

Bir bildiri (paper) için `pdf.paperSections` ayarını istediğiniz belge kimliklerine veya kaynak yollarına ayarlayın, ardından şunu çalıştırın:

```bash
lumen pdf --outDir papers
```

Bu komut, çevrimdışı Typst derleyicisini (`@omnitron-dev/lumen-ast/typst` içinden `compileTypst(ast, options)`) kullanarak seçilen her herkese açık belge için bir PDF yazar. `PdfOptions` / `TypstOptions`; `paperSize` (varsayılan `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, özel `fontData` (en fazla `16` dosya / `32 MiB`), `timeoutMs` (varsayılan `30_000`, en fazla `120_000`) ve `signal` seçeneklerini yapılandırır. Paketlenmiş çevrimdışı yazı tipleri `NewCM10-*`, `NewCMMath-Regular.otf` ve `DejaVuSansMono.ttf`'dir; katı sınırlar Typst kaynağını `2 MiB`, oluşturulan PDF'i `64 MiB`, tekil denklemleri `32 KiB` ve eşzamanlılığı `4` işçi ile sınırlar. Çıktı dizini zorunludur; boş bir herkese açık seçim veya bilinmeyen bir `pdf.paperSections` girdisi derlemeden önce başarısız olur. Belge kimlikleri o dizin içindeki PDF dosya adlarını belirler; mutlak yollar ve dizin geçişi (traversal) reddedilir. Desteklenmeyen matematiksel komutlar açıkça başarısız olur. HTML `katexMacros`, PDF makrolarını tanımlamaz; diyagram blokları PDF çıktısında kaynaklarını korur.

Herkese açık belge kimliklerinin, rotalarının ve matematiksel nesne kimliklerinin TypeScript birleşim (union) türlerini dışa aktarmak için `lumen types --outDir generated` komutunu kullanın. Kasıtlı olarak boş bırakılmış bir derlem `never` birleşimleri üretir. Her iki dışa aktarma komutu da ayrıştırma hatalarını reddeder ve önceki tüm çıktıyı Lumen'in doğrulanmış yayıncısı aracılığıyla değiştirir. Başarısız bir derleme önceki çıktıyı korur. Her dışa aktarma için statik sitenin çıktısından ve onun üst veya alt dizinlerinden ayrı, özel bir dizin kullanın.

Yapılandırılan kaynak dizini (varsayılan olarak `docs`) mevcut olmalıdır. Yalnızca `pagesDir` içinde içeriğe sahip bir site dahil olmak üzere boş olabilir; açıkça yapılandırılmış bir sayfalar dizini de mevcut olmalıdır. Eksik bir dizin boş bir derlem değil, bir hatadır.

## Yalıtılmış bir örnek çalıştırma {#run-an-isolated-example}

Bu JavaScript kod parçacığı, yetkisiz (capability-free) bir QuickJS çalışma zamanına sahip özel bir tarayıcı işçisi içinde çalışır. Ağ, DOM, dosya sistemi veya konak kimlik bilgilerine erişimi yoktur. Kod parçacığını düzenlemek yalnızca bu yerel örneği değiştirir; bir Omnitron hizmetini çağırmaz.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Yukarıdaki düzenleyici, bu PDX bileşenindeki değişmez `code` değeriyle başlar:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

`[2, 4, 6]` çıktısını üretmek için ilk ifadeyi çalıştırın. Çarpanı değiştirin ve tekrar çalıştırın. Sayfayı yeniden yükleyerek ifadeyi sıfırlayın. Zaman aşımı veya geçersiz bir ifade sonuç alanında görünür; sonraki çalıştırma yeni bir yürütme başlatır.

Kendi etkileşimli oyun alanlarını (playground) gömen uygulamalar, `@omnitron-dev/lumen-ui` içinden `NetronPlayground` ve `executeSandboxedCode` (`mode: 'local' | 'server'`, `execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`) öğelerini kullanabilir.

## Geniş içeriği okuma {#reading-wide-content}

Kod blokları, tablolar, diyagramlar ve API sembol listesi kendi yerel kaydırma davranışlarını korur.
İç kaydırma çubukları ince kalır ve düzeni bozmadan fareyle üzerine gelindiğinde ya da klavye odağı alındığında görünür hale gelir. Dokunmatik ekranlar ve yüksek kontrast modları yerel görünürlüğü korur.
Bir kod bloğuna, tabloya veya diyagrama ulaşmak için Tab tuşunu, kaydırmak için ise ok tuşlarını kullanın; dosya ağaçları mevcut açma/kapama kontrollerini kullanır. Statik HTML, istemci tarafı JavaScript olmadan da kullanılabilir durumda kalır.

Bir Markdown tablosunda tirelerden oluşan satır sütun başlıklarını belirler. Sayısal bir sütunu sağa hizalamak için sonuna iki nokta üst üste ekleyin; ortalamak içinse her iki ucuna iki nokta üst üste koyun. Bu kılavuz, bu hizalama tercihlerini HTML ve PDF çıktılarında koruyan Lumen işleyici düzeltmesini içerir. Markdown kopyası ise özgün hizalamayı korur. Tabloyu [paket listesinde](../reference/packages.md) inceleyebilirsiniz.

## Sonucu doğrulama {#verify-the-result}

İçerik yazarken `lumen check` komutunu çalıştırın, ardından derleme alıp gerçek çıktıyı inceleyin. Bir ayrıştırıcının bir bileşeni kabul etmesi, kayıtlı bileşeninin yüklendiğinin kanıtı değildir; bunu üretim önizlemesinde çalıştırarak test edin. Klavye odağını, dar görüntü alanlarını ve her iki renk temasını da kontrol edin.

## Programatik AST ve UI giriş noktaları {#programmatic-ast-and-ui}

Özel derleme araçları, düzenleyiciler ve etkileşimli adalar, CLI çağırmaya gerek kalmadan doğrudan temel
AST derleyicisini ve UI yapı taşlarını kullanabilir:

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

`projectTextRange(input, leaf, rendered, space, range)` işlevi, sıfır tabanlı yarı açık UTF-16 aralıklarını (`LumenTextRange`) her iki yönde de (`'text'` → `'source'` veya `'source'` → `'text'`) eşler; yalnızca CRLF/CR → LF satır sonu normalleştirmesini kabul eder ve konumlar eksik olduğunda, metin dönüştürüldüğünde, sınırlar geçersiz olduğunda ya da bir sınır bir CRLF/yedek çiftini (surrogate pair) böldüğünde `{ kind: 'unavailable', reason }` döndürür.

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Ayrıca bakınız {#see-also}

- [Mimari ve doğrulama sınırları](./architecture.md)
- [Çalışan örnek vitrini](./showcase.md)
- [Kullanım senaryoları](./use-cases.md)
- [Bu sitenin derlenmesi](./this-site.md)
