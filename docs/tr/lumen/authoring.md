---
id: "tr/lumen/authoring"
slug: "/tr/docs/lumen/authoring"
title: "Lumen ile İçerik Oluşturma"
description: "Bağlantılar, sekmeler, çalıştırılabilir örnekler, matematiksel ifadeler ve diyagramlar içeren bir Lumen sayfası yazın."
locale: "tr"
canonicalId: "lumen/authoring"
canonicalSha256: "3fafe58efdbc5dbe"
---

# Lumen ile İçerik Oluşturma {#authoring-with-lumen}

Belgeyi statik HTML olarak da yararlı tutun. Yalnızca etkileşimin okuyucunun bir sonucu incelemesine yardımcı olduğu yerlere bir ada (island) ekleyin.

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

Baştaki bir eğik çizgi, `slug` değerini mutlak bir site rotası yapar. Göreceli bir `slug`, belge dizininden çözümlenir. Bir `index.md` dosyası üst rotasını kullanır. `id`, belgeyi derlem ve kenar çubuğunda adlandırır; herkese açık rotadan ayrıdır.

Diğer sayfalar veya harici okuyucular bir bağlantıya bağımlı olduğunda açık başlık kimlikleri (ID) kullanın. Yinelenen otomatik başlıklar benzersiz sayısal son ekler alır. Yinelenen açık kimlikler hata olarak değerlendirilir.

## Tek kaynak, birden fazla okuyucu {#one-source-multiple-readers}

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

Mermaid girdisini görmek için çizimin altındaki **Diyagram kaynağı** bölümünü açın. Bu, tarayıcının işlediği girdinin aynısıdır.

Mermaid diyagramları, ELK yerleşimleri de dahil olmak üzere gerçek tarayıcı motorunu kullanır. Statik
HTML okunabilir diyagram kaynağını korur. İstemci `MermaidDiagram` bileşenini kaydeder ve
ada görünür olduğunda motoru yükler; geçersiz diyagramlar bir hata gösterir
ve kaynaklarını korur. Paylaşılan yardımcı işlev
`@omnitron-dev/lumen-ast/diagrams` üzerinden kullanılabilir. SVG işleme için bir tarayıcı DOM'u gerektirir;
PDF ve Markdown dışa aktarımları şu anda diyagram kaynağını korur. Noktalama işaretleri içeren etiketleri tırnak içine alın, örneğin `A["Infrastructure (Docker / bare-metal)"]`. Mermaid kaçış kodları HTML `&` öneki olmadan `#quot;` veya `#40;` kullanır. Dar ekranlarda diyagramı yatay olarak kaydırın veya kaynağını genişletin.

## Dosya ağaçları {#file-trees}

Dizin yapıları için yerleşik dosya ağacı bloğunu kullanın. Dosya adlarını satır içi
kod içinde, açıklamaları ise normal Markdown olarak yazın. Lumen 0.4.8 sürümünden itibaren,
alt öğeleri bulunan klasörler klavyeyle erişilebilen yerel açılır denetimler kullanır ve genişletilmiş olarak başlar.

:::filetree{title="my-service/"}
- `src/` — uygulama kaynak kodu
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

Blok statik HTML olarak işlenir. İç içe listeler, dosya adları ve açıklamalar
arama, Markdown ve PDF dışa aktarımlarında okunabilir kalır; dosyalar sahte bağlantılar değildir.
Bu bir Lumen derleme yönergesidir. Prism ResearchEditor bunu opak bir
kaynak olarak korur; bağımsız ResearchDocument okuyucusu ise dosya ağacı işlemek
yerine bilinmeyen bir yönerge bildirir.

## Seçici React adaları {#selective-react-islands}

Bir PDX bileşeni sabit prop değerleri bildirir. Sitenin istemci girişi kendi React bileşenini `LumenShell` ile kaydeder; paylaşılan portal çalışma zamanı bileşeni bildirilen tetikleyicide etkinleştirir.

```jsx
<ApiExplorer hydrate="load" />
```

Bu sitenin [API gezgini](../reference/api-index.mdx), oluşturulan herkese açık bir dışa aktarım envanteriyle desteklenen çalışan bir adadır. Belgenin geri kalanı sunucu tarafında işlenmiş olarak kalır ve JavaScript olmadan okunabilir.

Desteklenen etkinleştirme tetikleyicileri `load`, `idle`, `visible` ve `interaction`'dır.
Prop'lar, `@omnitron-dev/lumen-ast/islands` aracılığıyla SSR ve tarayıcı tarafından paylaşılan katı bir JSON sınırından geçer. Desteklenmeyen değerler, döngüler ve aşırı büyük prop'lar
açıkça hata verir; sessizce farklı değerlere dönüştürülmez. Keyfi belge ifadeleri uygulama kodu değildir. Uygulama bileşenlerini güvenilir istemci girişinde içe aktarın ve kaydedin.

## Bileşen kaynağı {#component-source}

Güvenilir bir React önizlemesini onu uygulayan modülün hemen yanında tutmak için `@omnitron-dev/lumen-ui/blocks` içindeki `ComponentExample` bileşenini kullanın:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Sürüm gereksinimleri"}
`ComponentExample`, yerel Kaynak (Source) açılır denetimi ve Sıfırla (Reset) denetimi Lumen 0.4.8 sürümünden itibaren kullanılabilir. Önizleme hata yalıtımı, aşamalı sözdizimi vurgulama ve `@omnitron-dev/lumen-ast/highlight` girişi ise Lumen 0.4.9 veya sonraki bir sürümü gerektirir.
:::

Kaynak (Source) yerel bir açılır denetim kullanır ve hidrasyondan önce de okunabilir durumdadır. Sıfırla (Reset), kaynağı açık tutarken önizlemeyi yeniden bağlar; bir istemci işleme hatası önizleme içinde kalır, böylece Kaynak ve Sıfırla denetimleri kullanılabilir olmaya devam eder. Kopyalama denetimi özgün metni, yorumları ve satır sonlarını korur. [Prism kataloğu](../frontend/prism/components.md) da aynı çerçeveyi kullanır.

`CodeBlock`, kaynağı görünür hale geldiğinde açık ve koyu tema sözdizimi renkleri ekler. `highlightCode` işlevini ve değişmez belirteç tiplerini dışa aktaran ve istenen dil gramerini isteğe bağlı olarak yükleyen tarayıcı güvenli `@omnitron-dev/lumen-ast/highlight` girişini kullanır. TypeScript derleyicisi ve Twoslash istemci paketinin dışında kalır. Bilinmeyen diller düz metin olarak kalır; başarısız bir gramer indirmesi tam kaynağın yanında bir durum bilgisi gösterir.

0.4.12 sürümünden itibaren sözdizimi renkleri makine yükünden bağımsızdır. Belirteçleştirme deterministik bir girdi bütçesi kullanır: en fazla 2.500 satır (daha büyük bloklar için ilk 400 satır), satır başına 2.048 karakter ve toplamda 131.072 karakter. Bütçeyi aşan ilk satırdan önce durur ve o satır ile sonraki tüm kaynak kodunu düz metin olarak bırakır. Kopyalama işlemi her zaman özgün kaynak kodun tamamını ve satır sonlarını korur.

## Çıkarılan tipleri inceleme {#inspect-inferred-types}

Bir `typescript twoslash` kod bloğu gerçek TypeScript dil servisinden analiz ister. Düzeltme imi, bir önceki satırdaki sembolü gösterir:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Yukarıdaki açıklama bu sitenin derlenmesi sırasında oluşturulur. Elle yazılmış bir tip etiketi değildir. Analiz, derleyicinin paketlenmiş standart kütüphanelerini bağımsız bir sanal dosyada kullanır; kodu çalıştırmaz veya bu web sitesinin çalışma alanı bağımlılıklarını içe aktarmaz.

## Matematiksel belgeler {#mathematical-documents}

$E = mc^2$ gibi satır içi matematiksel ifadeler ve blok denklemler KaTeX kullanır:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Bu sitenin istemci girişi `@omnitron-dev/prism/components/research/styles.css` dosyasını içe aktarır; böylece Vite, paylaşılan matematik stil dosyasını ve yazı tiplerini diğer yerel varlıklarla birlikte yayınlar. Herhangi bir yazı tipi CDN'i gerekmez.

Bir makale için `pdf.paperSections` değerini istediğiniz belge kimliklerine veya kaynak yollarına ayarlayın, ardından şu komutu çalıştırın:

```bash
lumen pdf --outDir papers
```

Komut, çevrimdışı Typst derleyicisini kullanarak seçilen her herkese açık belge için bir PDF yazar. Çıktı dizini zorunludur; boş bir herkese açık seçim veya bilinmeyen bir `pdf.paperSections` girdisi derlemeden önce başarısız olur. Belge kimlikleri bu dizin içindeki PDF dosya adlarını belirler; mutlak yollar ve dizin gezinme ifadeleri reddedilir. Desteklenmeyen matematiksel komutlar açıkça hata verir. HTML `katexMacros` tanımları PDF makrolarını tanımlamaz; diyagram blokları PDF çıktısında kaynak kodlarını korur.

Herkese açık belge kimliklerinin, rotaların ve matematiksel nesne kimliklerinin TypeScript birleşim (union) tiplerini dışa aktarmak için `lumen types --outDir generated` komutunu kullanın. Kasıtlı olarak boş bırakılmış bir derlem `never` birleşimleri üretir. Her iki dışa aktarım komutu da ayrıştırma hatalarını reddeder ve önceki üretimin tamamını Lumen'in doğrulanmış yayımcısı üzerinden değiştirir. Başarısız bir derleme önceki çıktıyı korur. Her dışa aktarım için statik sitenin çıktısından ve onun üst veya alt dizinlerinden ayrı, özel bir dizin kullanın.

Yapılandırılan kaynak dizin (varsayılan olarak `docs`) mevcut olmalıdır. Yalnızca `pagesDir` içinde içeriğe sahip bir site dahil olmak üzere boş olabilir; açıkça yapılandırılmış bir sayfalar dizini de mevcut olmalıdır. Eksik bir dizin boş bir derlem değil, bir hatadır.

## Yalıtılmış bir örnek çalıştırma {#run-an-isolated-example}

Bu JavaScript kod parçacığı, yetkisiz (capability-free) bir QuickJS çalışma zamanına sahip özel bir
tarayıcı çalışanı içinde çalışır. Ağ, DOM, dosya sistemi veya ana bilgisayar kimlik bilgilerine erişimi yoktur.
Kod parçacığını düzenlemek yalnızca bu yerel örneği değiştirir; herhangi bir Omnitron servisini çağırmaz.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Yukarıdaki düzenleyici, bu PDX bileşenindeki sabit `code` değeriyle başlar:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

`[2, 4, 6]` çıktısını üretmek için başlangıç ifadesini çalıştırın. Çarpanı değiştirin ve yeniden çalıştırın. Sayfayı yenileyerek ifadeyi sıfırlayın. Zaman aşımı veya geçersiz bir ifade sonuç alanında görünür; sonraki çalıştırma yeni bir yürütme başlatır.

## Geniş içeriği okuma {#reading-wide-content}

Kod blokları, tablolar, diyagramlar ve API sembol listesi kendi yerel kaydırma davranışlarını korur.
İç kaydırma çubukları ince kalır ve yerleşimi değiştirmeden üzerine gelindiğinde veya klavye odağı alındığında
görünür olur. Dokunmatik ve yüksek kontrast modları yerel görünürlüğü korur.
Bir kod bloğuna, tabloya veya diyagrama ulaşmak için Tab tuşunu, kaydırmak için ise ok tuşlarını kullanın;
dosya ağaçları mevcut açılır denetimlerini kullanır. Statik HTML, istemci JavaScript'i olmadan da kullanılabilir kalır.

Bir Markdown tablosunda tirelerden oluşan satır sütun başlıklarını belirtir. Sayısal bir sütunu sağa hizalamak için sonuna iki nokta üst üste ekleyin veya ortalamak için her iki ucuna iki nokta üst üste koyun. Bu kılavuz, bu seçimleri HTML ve PDF'te koruyan Lumen işleyici düzeltmesini içerir. Markdown yansıması özgün hizalamayı korur. Tabloyu [paket listesinde](../reference/packages.md) inceleyebilirsiniz.

## Sonucu doğrulama {#verify-the-result}

İçerik oluştururken `lumen check` komutunu çalıştırın, ardından derleyin ve gerçek çıktıyı inceleyin. Bir ayrıştırıcının bir bileşeni kabul etmesi, kayıtlı bileşenin yüklendiğinin kanıtı değildir; üretim önizlemesinde çalıştırarak test edin. Klavye odağını, dar görüntü alanlarını ve her iki renk temasını da kontrol edin.

## Programatik AST ve UI giriş noktaları {#programmatic-ast-and-ui}

Özel derleme araçları, düzenleyiciler ve etkileşimli adalar, CLI komutunu çağırmaya gerek kalmadan alttaki
AST derleyicisini ve UI temel bileşenlerini doğrudan kullanabilir:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);
```

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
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
- [Bu sitenin derlemesi](./this-site.md)
