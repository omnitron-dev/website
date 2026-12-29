---
id: "tr/lumen/overview"
slug: "/tr/docs/lumen/overview"
title: "Lumen Genel Bakış"
description: "Lumen ile statik bir dokümantasyon sitesi oluşturun ve yayınınızın ihtiyaç duyduğu paketleri seçin."
locale: "tr"
canonicalId: "lumen/overview"
canonicalSha256: "7ab9cb53ee60c56d"
---

# Lumen {#lumen}

Lumen, Omnitron'un belge derleyicisi ve yayımlama sistemidir. Markdown ve PDX belgelerinden oluşan bir derlemi statik HTML'e, yerel bir arama dizinine, Markdown yansımalarına ve ajanların okuyabileceği dışa aktarımlara dönüştürür. Tipli bir belge ağacı ve bir derlem grafı, bu çıktıları rotalara, başlıklara, referanslara ve erişim üst verilerine bağlar.

Hem okunabilir sayfalara hem de yapılandırılmış yeniden kullanıma ihtiyaç duyan bir ürün dokümantasyon sitesi, bir mühendislik bilgi tabanı veya teknik bir yayın için kullanın. React adacıkları yararlı oldukları yerlere etkileşimli örnekler ekler. Bu web sitesi bu yolu Prism bileşenleriyle kullanır; sıradan bir belge, etkileşimli denetimleri yüklenmeden önce de okunabilir kalır.

## Yanıtlamanız gereken soruyla başlayın {#start-with-the-question-you-need-to-answer}

| Soru | Sıradaki okuma |
| --- | --- |
| Kaynak dosya ile tarayıcı arasında neler olur? | [Mimari](./architecture.md) ayrıştırma, denetimler, projeksiyon, işleme ve etkinleştirme adımlarını izler |
| Hangi bölümler hazır ve hangileri uygulama çalışması gerektiriyor? | [Kullanım senaryoları](./use-cases.md) statik yayıncılığı kimlik doğrulamalı servislerden ayırır |
| Diğer dokümantasyon araçlarıyla nasıl karşılaştırılır? | [Mühendislik karşılaştırması](./comparison.md) işleme, yazım, arama ve işletim maliyetlerini inceler |
| Gerçekte nelerle etkileşime girebilirim? | [Vitrin](./showcase.md) çalışan örnekler içerir ve yürütme sınırlarını açıklar |
| Bir sayfayı nasıl yazarım? | [Yazım rehberi](./authoring.md) yönergeleri, tipli örnekleri, matematiği ve oyun alanlarını kapsar |

## Sınırı seçin {#choose-the-boundary}

| Paket | Sorumluluk |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX ayrıştırma, tipli düğümler, HTML/Markdown/Typst dönüşümleri, sözdizimi vurgulama, matematik ve diyagram desteği |
| `@omnitron-dev/lumen` | Derlem grafı, doğrulama kapıları, statik üretim ve CLI |
| `@omnitron-dev/lumen-ui` | Dokümantasyon düzenleri, yerel arama arayüzü ve seçici olarak etkinleştirilen adacıklar için paylaşılan bir React bağlamı |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Bir Titan uygulamasında Netron üzerinden sunulan belge servisleri, erişim projeksiyonu, revizyon farkındalıklı düzenleme ve bir HTTP MCP bağdaştırıcısı |
| `@omnitron-dev/lumen-migrate` | Docusaurus içerik dönüştürme ve rota/çapa karşılaştırması |

Prism; React bileşen sistemini, tasarım belirteçlerini ve araştırma/belge denetimlerini sağlar; Lumen ise belge ve yayın yaşam döngüsünü sağlar. Rolleri birbirini tamamlar.

Statik bir derleme Titan sunucusu gerektirmez. Titan-Lumen'i yalnızca uygulama kimlik doğrulamalı belge servislerine ihtiyaç duyduğunda ekleyin. Herkese açık bir statik yapıt, dosyalarını alan herkes tarafından okunabilir; ayrıcalıklı derlemeler ise buna uygun bir barındırma sınırı gerektirir.

## Bir belge sitesi oluşturun {#build-a-document-site}

Tek bir belge ve tek bir yapılandırma dosyasıyla başlayın. Kaynak dizin belge rotalarını belirler. Varsayılan rota kurallarıyla `docs/intro.md`, `/docs/intro` hâline gelir.

:::filetree{title="Mühendislik kılavuzu"}
- `docs/` — herkese açık belge kaynakları
  - `intro.md` — ilk sayfa
- `lumen.config.ts` — derleme yapılandırması
:::

Girdi ve çıktı dizinlerini açıkça ayarlayın (`defineLumenConfig` varsayılan olarak `outDir` değerini `'dist'`, `url` değerini `'http://localhost:3000'`, `baseUrl` değerini `'/'`, `trailingSlash` değerini `false` ve `theme.defaultMode` değerini `'dark'` olarak belirler):

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'dist',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check [--root <dir>] [--json | --format json] [--strict] [--gates <names>]
lumen build [--root <dir>] [--outDir <dir>]
lumen dev   [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen serve [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen pdf   --outDir <dir> [--root <dir>]
lumen types --outDir <dir> [--root <dir>]   # emits lumen-corpus.d.ts (LumenDocumentId, LumenRoutePath, LumenMathObjectId)
lumen mcp   --stdio [--root <dir>]
```

Temel `lumen.config.ts` seçenekleri (`LumenUserConfigSchema`): `title`, `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`collapsed`/`href` ile `doc`/`link`/`category`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` ve `pdf: { paperSections }`.

`build`, çıktısını yayımlamadan önce geçersiz rotaları ve bozuk dahili bağlantıları reddeder. `serve` mevcut derlemeyi önizler; bir arka uç başlatmaz veya siteyi dağıtmaz. `dev` izlenen içeriği yeniden derler ve yerel önizlemeyi yeniden yükler. Derleme yapılandırmasını değiştirdikten sonra yeniden başlatın.

## Derlemi okuyun ve yeniden kullanın {#read-and-reuse-the-corpus}

Herkese açık her belgenin bir Markdown yansıması vardır. [Bu sayfanın Markdown hâli](/tr/docs/lumen/overview.md), [ajan dizini](https://omnitron.dev/llms.txt) ve [tam herkese açık derlem](https://omnitron.dev/llms-full.txt), siteyle aynı herkese açık projeksiyondan üretilir.

Markdown yansımasını HTML sayfasının yanında açın ve başlıkları karşılaştırın. Ajan dizini tekil belgelere bağlantı verir. Tam derlem ise tek bir indirmeye ihtiyaç duyan istemciler için bunları bir araya getirir.

Varsayılan statik hedef kitle anonimdir. Kısıtlı belgeler ve bölümler; HTML, arama veya ajan dışa aktarımları üretilmeden önce projeksiyonla dışarıda bırakılır. Herkese açık içeriğe veya istemci özelliklerine gizli bilgiler koymayın.

## Yerel MCP erişimi {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Resmi MCP SDK; `search_corpus`, `get_document` ve `lumen_inspect_ast` araçlarını sunar. Kaynak yolları derleme görecedir, örneğin `lumen://corpus/docs/intro.md`. Yerel uç nokta yalnızca anonim projeksiyonu açığa çıkarır: kısıtlı belgeler ve bölümler aramada, kaynaklarda ve AST çıktısında yer almaz. Başlangıçta eksik veya geçersiz derlemleri reddeder.

Bu yerel güven sınırının sahibi, işlemi başlatan süreçtir. Çağıran tarafından sağlanan roller erişim yetkisi vermez. Netron üzerinden kimlik doğrulamalı canlı çağrılar için Titan-Lumen'in bağdaştırıcısını kullanın. Her iki bağdaştırıcı da yalnızca Node için izole edilmiş `@omnitron-dev/lumen-ast/mcp` giriş noktasını (`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`) paylaşır; AST kökü ve tarayıcı giriş noktası sunucu SDK'sını içe aktarmaz. Tanılama çıktıları stderr'e gider ve aktarım katmanı, 1 MiB arabellek sınırını aşan bir girdiyi daha yeni satır karakteri gelmeden kapatır.

`createLumenMcpServer(corpus, identity)`, sunucu genelinde `maxToolInputElements: 128` sınırına sahip bağımsız bir `McpServer` oluşturur. Bir uygulama hâlihazırda bir `McpServer` örneğine sahipse (kendi araçları, kaynakları ve konak `maxToolInputElements` değeriyle), `server.connect(transport)` çağrısından **önce** `registerLumenMcp(server, corpus)` işlevini çağırın (bağlantıdan sonra çağırmak hata fırlatır):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Her Lumen aracı (`search_corpus`, `get_document`, `lumen_inspect_ast`), `tools/list` JSON Schema tanımını birebir korurken sıkı Zod doğrulamasından önce kendi özyinelemeli 128 öğelik argüman üst sınırını uygular (daha düşük bir konak `maxToolInputElements` sınırı yine de önce uygulanır; aktarım bayt sınırları ayrı yapılandırılır). `registerLumenMcp`; `search_corpus`, `get_document` ve `lumen_inspect_ast` araç adlarını, `'corpus'` kaynak şablonunu ve `lumen://corpus/` URI ön ekini ayırır. Herhangi bir ad çakışmasında (aynı sunucuya ikinci bir derlem kaydetmek dâhil), o çağrı sırasında eklenen her kaydı geri alır ve önceki sunucu yetenekleri ile işleyicilerine dokunmaz. Konak uygulama; kimlik doğrulamadan, aktarım kurulumundan, kapatma işleminden ve sunucu başına bir adet yetkilendirilmiş derlem projeksiyonu sağlamaktan sorumlu olmaya devam eder.

## Programatik derlem ve derleme API'si {#programmatic-corpus-and-build-api}

Lumen'i doğrudan gömen siteler ve araçlar; derlem grafını, doğrulama kapılarını, statik oluşturucuyu ve CLI çalıştırıcısını programatik olarak çağırabilir:

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

```typescript
import {
  CorpusGraph,
  defineCorpusGate,
  runCorpusGates,
  linksGate,
  anchorsGate,
  projectCorpus,
  type LumenConfig,
} from '@omnitron-dev/lumen';

const customGate = defineCorpusGate({
  name: 'require-description',
  run: (ctx) => ({
    name: 'require-description',
    passed: true,
    diagnostics: ctx.documents
      .filter((doc) => !doc.frontmatter?.['description'])
      .map((doc) => ({
        code: 'MISSING_DESCRIPTION',
        severity: 'warning' as const,
        message: 'Add a frontmatter description',
        file: doc.path,
      })),
  }),
});

export async function verifyPublicCorpus(graph: CorpusGraph, config: LumenConfig) {
  const publicGraph = projectCorpus(graph, { roles: ['anonymous'] });
  return runCorpusGates(
    {
      documents: publicGraph.getAllDocuments(),
      graph: publicGraph,
      config,
      reportDiagnostic: () => {},
    },
    [linksGate, anchorsGate, customGate],
  );
}
```

### Matematiksel yayınlar ve kanıt alternatifleri {#mathematical-publications}

`CorpusGraph`, yayımlanmış matematiksel iddiaları (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) basımlar ve yerel ayarlar genelinde izleyebilir ve bir kaynak belge değiştirildiğinde veya kaldırıldığında desteği yeniden hesaplayabilir:

```typescript
import { CorpusGraph, type CorpusMathClaim, type CorpusDocument } from '@omnitron-dev/lumen';

const graph = new CorpusGraph();
const bounded: CorpusMathClaim = { objectId: 'bounded', scope: 'real', fingerprint: 'closed-interval-v1' };
const continuous: CorpusMathClaim = { objectId: 'continuous', scope: 'real', fingerprint: 'on-interval-v1' };
const estimate: CorpusMathClaim = { objectId: 'estimate', scope: 'real', fingerprint: 'uniform-v1' };

export function indexChapter(source: CorpusDocument) {
  graph.addDocument({
    ...source,
    mathObjects: [{
      id: 'bound',
      type: 'theorem',
      number: '1',
      publication: {
        claim: bounded,
        edition: '2026',
        span: { from: 120, to: 260 },
        proofs: [
          { id: 'compactness', premises: [continuous] },
          { id: 'direct', premises: [estimate] },
        ],
      },
    }],
  });
  return {
    occurrences: graph.getMathOccurrences(bounded),
    dependents: graph.getMathDependents(continuous),
    support: graph.getMathSupport(bounded),
  };
}
```

Dışlanan kaynakların kanıt desteği sağlayamaması için kısıtlı bir hedef kitle adına `getMathSupport` denetimi yapmadan önce `projectCorpus(graph, { roles })` sorgusunu çalıştırın; birden fazla basım aynı çapayı paylaştığında `resolveMathRef(anchor, docId)` kullanın.

## Mevcut sınırlar {#current-boundaries}

CLI; çalışan statik üretim, derlem denetimleri, herkese açık dışa aktarımlar, yerel MCP, PDF dışa aktarımı ve üretilen tanımlayıcı tiplerine sahiptir. Daha zengin servisler ayrı entegrasyonlardır: Titan-Lumen bir uygulama içinde yapılandırılmalıdır ve bir düzenleyici bileşeni tek başına bir kalıcılık servisi oluşturmaz.

Yerel ayar üst verileri, çeviri güncellik denetimleri ve yerel ayar başına Pagefind dizinleme yerleşik olarak sunulur (yerel ayar başına başlık dizinleri ve ICU Japonca bölümlemesi mevcut olduğunda doğrulanmış bir Japonca bölümleme tablosu dâhil); çeviri yazım iş akışları, yerel ayar değiştirici arayüz öğeleri ve dokümantasyon sürümleme ise site düzeyinde entegrasyonlar olarak kalır. Çok dilli erişimi açıkça doğrulayın. Benzer şekilde, bir kod bloğu test edilmiş bir program değildir: `codeExamplesGate` boş üst düzey örnekleri denetlerken Twoslash yalnızca açıkça işaretlenmiş kod bloklarını analiz eder. Bkz. [doğrulama sınırları](./architecture.md#what-checks-prove).

## Ayrıca bakınız {#continue}

- [Mimari ve doğrulama](./architecture.md)
- [Dağıtım seçenekleri ve kullanım senaryoları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [Yazım referansı](./authoring.md)
- [Bu sitenin derlemesi](./this-site.md)
- [Tam herkese açık paket dışa aktarımları](../reference/api-index.mdx)
