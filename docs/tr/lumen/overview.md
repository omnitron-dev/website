---
id: "tr/lumen/overview"
slug: "/tr/docs/lumen/overview"
title: "Lumen Genel Bakış"
description: "Lumen ile statik bir dokümantasyon sitesi oluşturun ve yayınınızın ihtiyaç duyduğu paketleri seçin."
locale: "tr"
canonicalId: "lumen/overview"
canonicalSha256: "6732b9450f372445"
---

# Lumen {#lumen}

Lumen, Omnitron'un belge derleyicisi ve yayınlama sistemidir. Markdown ve PDX belgelerinden oluşan bir külliyatı statik HTML'e, yerel bir arama dizinine, Markdown yansılarına ve ajanların okuyabileceği dışa aktarımlara dönüştürür. Tipli bir belge ağacı ve külliyat grafiği, bu çıktıları rotalara, başlıklara, referanslara ve erişim üst verilerine bağlar.

Bunu bir ürün dokümantasyon sitesi, bir mühendislik bilgi tabanı veya hem okunabilir sayfalara hem de yapılandırılmış yeniden kullanıma ihtiyaç duyan teknik bir yayın için kullanabilirsiniz. React adacıkları, yararlı oldukları yerlere etkileşimli örnekler ekler. Bu web sitesi de Prism bileşenleriyle bu yöntemi kullanır; sıradan bir belge, etkileşimli denetimleri yüklenmeden önce de okunabilir kalır.

## Yanıtlamanız gereken soruyla başlayın {#start-with-the-question-you-need-to-answer}

| Soru | Sıradaki okuma |
| --- | --- |
| Kaynak dosya ile tarayıcı arasında neler olur? | [Mimari](./architecture.md), ayrıştırma, denetimler, projeksiyon, işleme ve etkinleştirme adımlarını izler |
| Hangi bölümler hazır, hangileri uygulama geliştirme gerektiriyor? | [Kullanım senaryoları](./use-cases.md), statik yayınlamayı kimlik doğrulamalı servislerden ayırır |
| Diğer dokümantasyon araçlarıyla nasıl karşılaştırılır? | [Mühendislik karşılaştırması](./comparison.md), işleme, yazım, arama ve işletim maliyetlerini inceler |
| Gerçekte nelerle etkileşime geçebilirim? | [Vitrin](./showcase.md), çalışan örnekler içerir ve yürütme sınırlarını açıklar |
| Nasıl sayfa yazarım? | [İçerik yazımı](./authoring.md), yönergeleri, tipli örnekleri, matematiği ve deneme alanlarını kapsar |

## Sınırı seçin {#choose-the-boundary}

| Paket | Sorumluluk |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX ayrıştırma, tipli düğümler, HTML/Markdown/Typst dönüşümleri, sözdizimi vurgulama, matematik ve diyagram desteği |
| `@omnitron-dev/lumen` | Külliyat grafiği, doğrulama kapıları, statik üretim ve CLI |
| `@omnitron-dev/lumen-ui` | Dokümantasyon düzenleri, yerel arama arayüzü ve seçici olarak etkinleştirilen adacıklar için paylaşılan React bağlamı |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Bir Titan uygulamasında Netron üzerinden sunulan belge servisleri, erişim projeksiyonu, revizyon farkındalıklı düzenleme ve bir HTTP MCP bağdaştırıcısı |
| `@omnitron-dev/lumen-migrate` | Docusaurus içerik dönüştürme ve rota/çapa karşılaştırması |

Prism; React bileşen sistemini, tasarım belirteçlerini ve araştırma/belge denetimlerini sağlar; Lumen ise belge ve yayın yaşam döngüsünü üstlenir. Rolleri birbirini tamamlar.

Statik bir derleme Titan sunucusu gerektirmez. Titan-Lumen'i yalnızca uygulama kimlik doğrulamalı belge servislerine ihtiyaç duyduğunda ekleyin. Herkese açık statik bir derleme çıktısı, dosyalarını alan herkes tarafından okunabilir; ayrıcalıklı derlemeler buna uygun bir barındırma sınırı gerektirir.

## Bir belge sitesi oluşturun {#build-a-document-site}

Bir belge ve bir yapılandırma dosyası ile başlayın. Kaynak dizin belge rotalarını belirler. Varsayılan rota kurallarıyla `docs/intro.md`, `/docs/intro` olur.

:::filetree{title="Mühendislik el kitabı"}
- `docs/` — herkese açık belge kaynakları
  - `intro.md` — ilk sayfa
- `lumen.config.ts` — derleme yapılandırması
:::

Girdi ve çıktı dizinlerini açıkça belirtin (`defineLumenConfig`, varsayılan olarak `outDir` değerini `'dist'`, `url` değerini `'http://localhost:3000'`, `baseUrl` değerini `'/'`, `trailingSlash` değerini `false` ve `theme.defaultMode` değerini `'dark'` olarak ayarlar):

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

Temel `lumen.config.ts` seçenekleri (`LumenUserConfigSchema`): `title`, `titleTemplate`
(`<h1>`, `og:title` veya Markdown yansılarını değiştirmeden bir `{title}` ve en fazla
bir `{site}` içeren tarayıcı sekmesi biçimi, ör. `'{title} · {site}'`), `tagline`,
`url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`,
`onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`, `islands`,
`examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars`
(`collapsed`/`href` ile `doc`/`link`/`category`), `katexMacros`, `locales`,
`defaultLocale`, `llmsFull` (varsayılan `{ mode: 'single' }` veya sınırlı boyutlu
`llms-full/<locale>/NNNN.txt` parçalarıyla dil başına `llms-full.txt` kataloğu üretmek
için `{ mode: 'split', maxBytes }`), `theme` (`defaultMode`, `layout`), `gates`,
`renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`,
`compactCodeLines`, `cacheSsrThemes` ve `pdf: { paperSections }`.

`build`, çıktıyı yayınlamadan önce geçersiz rotaları ve kırık iç bağlantıları reddeder. `serve`, mevcut derlemeyi önizler; bir arka uç başlatmaz veya siteyi dağıtıma almaz. `dev`, izlenen içeriği yeniden derler ve yerel önizlemeyi yeniler. Derleme yapılandırmasını değiştirdikten sonra komutu yeniden başlatın.

## Külliyatı okuyun ve yeniden kullanın {#read-and-reuse-the-corpus}

Her herkese açık belgenin bir Markdown yansısı vardır. [Bu sayfanın Markdown sürümü](/tr/docs/lumen/overview.md), [ajan dizini](https://omnitron.dev/llms.txt) ve [herkese açık tam külliyat](https://omnitron.dev/llms-full.txt), siteyle aynı herkese açık projeksiyondan üretilir.

Markdown yansısını HTML sayfasının yanında açın ve başlıkları karşılaştırın. Ajan dizini tekil belgelere (ve bölünmüş mod etkinleştirildiğinde `llms-full.txt` kataloğuna) bağlantı verir. Varsayılan olarak `llms-full.txt`, tüm görünür belgeleri tek bir dosyada birleştirir; `llmsFull: { mode: 'split', maxBytes }` ile `llms-full.txt`, her belgeyi bütün halde tutarak boyut sınırlı `llms-full/<locale>/0001.txt` parçalarına bağlantı veren dil bazlı bir Markdown kataloğuna dönüşür.

Varsayılan statik hedef kitle anonimdir. Kısıtlı belgeler ve bölümler; HTML, arama veya ajan dışa aktarımları üretilmeden önce projeksiyon dışında bırakılır. Herkese açık içeriğe veya istemci özelliklerine gizli anahtarlar veya hassas veriler koymayın.

## Yerel MCP erişimi {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Resmi MCP SDK'sı `search_corpus`, `get_document` ve `lumen_inspect_ast` araçlarını
sunar. Kaynak yolları külliyata görelidir, örneğin `lumen://corpus/docs/intro.md`.
Yerel uç nokta yalnızca anonim projeksiyonu dışa açar: kısıtlı belgeler ve bölümler
arama, kaynaklar ve AST çıktısında yer almaz. Başlangıçta eksik veya geçersiz
külliyatları reddeder.

Bu yerel güven sınırının sahibi başlatan süreçtir. Çağıran tarafından sağlanan
roller erişim yetkisi vermez. Netron üzerinden kimlik doğrulamalı canlı çağrılar için
Titan-Lumen'in bağdaştırıcısını kullanın. Her iki bağdaştırıcı da yalnızca Node
ortamına özgü izole `@omnitron-dev/lumen-ast/mcp` giriş noktasını
(`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`,
`LumenMcpCorpus`, `LumenMcpSearchResult`) paylaşır; AST kök girişi ve tarayıcı girişi
sunucu SDK'sını içe aktarmaz. Tanılama çıktıları stderr'e yazılır ve aktarım katmanı,
henüz bir yeni satır karakteri gelmeden bile 1 MiB arabellek sınırını aşan bir girdiyi
kapatır.

`createLumenMcpServer(corpus, identity)`, sunucu genelinde
`maxToolInputElements: 128` sınırına sahip bağımsız bir `McpServer` oluşturur. Bir
uygulama halihazırda (kendi araçları, kaynakları ve konak `maxToolInputElements`
ayarı ile) bir `McpServer` örneğine sahipse, `registerLumenMcp(server, corpus)`
işlevini `server.connect(transport)` çağrısından **önce** çağırın (bağlantıdan sonra
çağrılması hata fırlatır):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Her Lumen aracı (`search_corpus`, `get_document`, `lumen_inspect_ast`), `tools/list`
JSON Şemasını birebir korurken sıkı Zod doğrulamasından önce kendi özyinelemeli
128 öğelik argüman sınırını uygular (daha düşük bir konak `maxToolInputElements`
değeri yine öncelikli olarak uygulanır; aktarım bayt sınırları ayrı olarak
yapılandırılır). `registerLumenMcp`, `search_corpus`, `get_document` ve
`lumen_inspect_ast` araç adlarını, `'corpus'` kaynak şablonunu ve
`lumen://corpus/` URI ön ekini rezerve eder. Herhangi bir ad çakışmasında (aynı
sunucuya ikinci bir külliyat kaydetmek dahil), o çağrı sırasında eklenen tüm kayıtları
geri alır ve önceki sunucu yetenekleri ile işleyicilerine dokunmaz. Kimlik doğrulama,
aktarım kurulumu, kapatma ve sunucu başına yetkilendirilmiş tek bir külliyat
projeksiyonu sağlama sorumluluğu konak uygulamaya aittir.

## Programatik külliyat ve derleme API'si {#programmatic-corpus-and-build-api}

Lumen'i doğrudan gömen siteler ve araçlar; külliyat grafiğini, doğrulama kapılarını,
statik derleyiciyi ve CLI çalıştırıcısını programatik olarak çağırabilir:

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenLlmsFullConfigSchema`, `LumenLlmsFullConfig`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateLlmsFullFiles`, `LlmsFullFiles`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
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

`CorpusGraph`, yayınlanmış matematiksel iddiaları (`CorpusMathClaim`,
`CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`,
`CorpusMathSupport`) sürümler ve yerel ayarlar genelinde izleyebilir ve bir kaynak
belge değiştirildiğinde veya kaldırıldığında desteği yeniden hesaplayabilir:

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

Dışlanan kaynakların kanıt desteği sağlayamaması için kısıtlı bir hedef kitle adına
`getMathSupport` denetimi yapmadan önce `projectCorpus(graph, { roles })` sorgusunu
çalıştırın; birden fazla sürüm aynı çapayı paylaştığında
`resolveMathRef(anchor, docId)` kullanın.

## Mevcut sınırlar {#current-boundaries}

CLI; çalışan statik üretim, külliyat denetimleri, herkese açık dışa aktarımlar, yerel MCP, PDF dışa aktarımı ve üretilmiş tanımlayıcı tipleri sunar. Daha kapsamlı servisler ayrı entegrasyonlardır: Titan-Lumen bir uygulama içinde yapılandırılmalıdır ve bir düzenleyici bileşeni tek başına bir kalıcılık servisi oluşturmaz.

Yerel ayar üst verileri, çeviri güncellik denetimleri ve yerel ayar başına Pagefind dizinleme yerleşik olarak gelir (ICU Japonca bölümlemesi mevcut olduğunda yerel ayar başına başlık dizinleri ve doğrulanmış Japonca bölümleme tablosu dahil); buna karşılık çeviri yazım iş akışları, dil değiştirici arayüz öğeleri ve dokümantasyon sürümleme site düzeyinde entegrasyonlar olarak kalır. Çok dilli erişimi açıkça doğrulayın. Benzer şekilde, bir kod bloğu test edilmiş bir program değildir: `codeExamplesGate` boş üst düzey örnekleri denetlerken, Twoslash yalnızca açıkça işaretlenmiş kod bloklarını analiz eder. Bkz. [doğrulama sınırları](./architecture.md#what-checks-prove).

## Ayrıca bakınız {#continue}

- [Mimari ve doğrulama](./architecture.md)
- [Dağıtım seçenekleri ve kullanım senaryoları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [İçerik yazımı başvuru kılavuzu](./authoring.md)
- [Bu sitenin derlemesi](./this-site.md)
- [Tam açık paket dışa aktarımları](../reference/api-index.mdx)
