---
id: "tr/lumen/overview"
slug: "/tr/docs/lumen/overview"
title: "Lumen Genel Bakış"
description: "Lumen ile statik bir dokümantasyon sitesi oluşturun ve yayınınızın ihtiyaç duyduğu paketleri seçin."
locale: "tr"
canonicalId: "lumen/overview"
canonicalSha256: "ed3d95d6f8827c51"
---

# Lumen {#lumen}

Lumen, Omnitron'un belge derleyicisi ve yayınlama sistemidir. Markdown ve PDX belgelerinden oluşan bir külliyatı statik HTML'e, yerel bir arama dizinine, Markdown yansılarına ve ajanlar tarafından okunabilir dışa aktarımlara dönüştürür. Tipli bir belge ağacı ve bir külliyat grafiği bu çıktıları rotalara, başlıklara, referanslara ve erişim meta verilerine bağlar.

Okunabilir sayfaların yanı sıra yapılandırılmış yeniden kullanıma da ihtiyaç duyan bir ürün dokümantasyon sitesi, mühendislik bilgi tabanı veya teknik yayın için kullanın. React adaları, faydalı oldukları yerlere etkileşimli örnekler ekler. Bu web sitesi Prism bileşenleriyle bu yolu kullanır; sıradan bir belge, etkileşimli denetimleri yüklenmeden önce de okunabilir kalır.

## Yanıtlamanız gereken soruyla başlayın {#start-with-the-question-you-need-to-answer}

| Soru | Sıradaki okuma |
| --- | --- |
| Bir kaynak dosya ile tarayıcı arasında neler olur? | [Mimari](./architecture.md) ayrıştırma, denetimler, projeksiyon, işleme ve etkinleştirme adımlarını izler |
| Hangi parçalar hazırdır ve hangileri uygulama çalışması gerektirir? | [Kullanım senaryoları](./use-cases.md) statik yayınlamayı kimlik doğrulamalı servislerden ayırır |
| Diğer dokümantasyon araçlarıyla nasıl kıyaslanır? | [Mühendislik karşılaştırması](./comparison.md) işleme, yazım, arama ve işletim maliyetlerini inceler |
| Gerçekte nelerle etkileşime girebilirim? | [Vitrin](./showcase.md) çalışan örnekler içerir ve yürütme sınırlarını açıklar |
| Bir sayfayı nasıl yazarım? | [İçerik yazımı](./authoring.md) yönergeleri, tipli örnekleri, matematiği ve etkileşimli deneme alanlarını kapsar |

## Sınırı seçin {#choose-the-boundary}

| Paket | Sorumluluk |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX ayrıştırma, tipli düğümler, HTML/Markdown/Typst dönüşümleri, sözdizimi vurgulama, matematik ve diyagram desteği |
| `@omnitron-dev/lumen` | Külliyat grafiği, doğrulama kapıları, statik üretim ve CLI |
| `@omnitron-dev/lumen-ui` | Dokümantasyon düzenleri, yerel arama arayüzü ve seçici olarak etkinleştirilen adalar için paylaşılan React bağlamı |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Bir Titan uygulamasında Netron üzerinden sunulan belge servisleri, erişim projeksiyonu, revizyon farkındalıklı düzenleme ve bir HTTP MCP bağdaştırıcısı |
| `@omnitron-dev/lumen-migrate` | Docusaurus içerik dönüştürme ve rota/çapa karşılaştırması |

Prism; React bileşen sistemini, tasarım belirteçlerini ve araştırma/belge denetimlerini sağlar; Lumen ise belge ve yayın yaşam döngüsünü sunar. Rolleri birbirini tamamlar.

Statik bir derleme Titan sunucusu gerektirmez. Titan-Lumen'i yalnızca uygulamanın kimlik doğrulamalı belge servislerine ihtiyacı olduğunda ekleyin. Herkese açık bir statik yapıt, dosyalarını alan herkes tarafından okunabilir; ayrıcalıklı derlemeler buna uygun bir barındırma sınırı gerektirir.

## Bir belge sitesi oluşturun {#build-a-document-site}

Tek bir belge ve tek bir yapılandırma dosyasıyla başlayın. Kaynak dizini belge rotalarını belirler. Varsayılan rota kurallarıyla `docs/intro.md`, `/docs/intro` olur.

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

Temel `lumen.config.ts` seçenekleri (`LumenUserConfigSchema`): `title`, `tagline`,
`url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`,
`clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`,
`labels`), `stylesheets`, `sidebars` (`collapsed`/`href` ile `doc`/`link`/`category`),
`katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`,
`layout`), `gates`, `renderConcurrency`, `externalSsrStyles`,
`singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` ve
`pdf: { paperSections }`.

`build`, çıktısını yayınlamadan önce geçersiz rotaları ve bozuk dahili bağlantıları reddeder. `serve` mevcut derlemeyi önizler; bir arka uç başlatmaz veya siteyi dağıtmaz. `dev` izlenen içeriği yeniden derler ve yerel önizlemeyi yeniden yükler. Derleme yapılandırmasını değiştirdikten sonra yeniden başlatın.

## Külliyatı okuyun ve yeniden kullanın {#read-and-reuse-the-corpus}

Her herkese açık belgenin bir Markdown yansısı vardır. [Bu sayfanın Markdown sürümü](/tr/docs/lumen/overview.md), [ajan dizini](https://omnitron.dev/llms.txt) ve [tüm herkese açık külliyat](https://omnitron.dev/llms-full.txt), siteyle aynı herkese açık projeksiyondan üretilir.

Markdown yansısını HTML sayfasının yanında açın ve başlıkları karşılaştırın. Ajan dizini tekil belgelere bağlantı verir. Tüm külliyat, tek bir indirmeye ihtiyaç duyan istemciler için bunları birleştirir.

Varsayılan statik hedef kitle anonimdir. Kısıtlı belgeler ve bölümler; HTML, arama veya ajan dışa aktarımları üretilmeden önce projeksiyonla dışarıda bırakılır. Herkese açık içeriğe veya istemci prop'larına sır koymayın.

## Yerel MCP erişimi {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Resmi MCP SDK; `search_corpus`, `get_document` ve `lumen_inspect_ast` araçlarını
sunar. Kaynak yolları külliyata göredir; örneğin
`lumen://corpus/docs/intro.md`. Yerel uç nokta yalnızca anonim projeksiyonu
açığa çıkarır: kısıtlı belgeler ve bölümler arama, kaynaklar ve AST çıktısında
yer almaz. Eksik veya geçersiz külliyatları başlangıçta reddeder.

Alt süreci başlatan süreç bu yerel güven sınırının sahibidir. Çağıran tarafından
sağlanan roller erişim hakkı vermez. Netron üzerinden kimlik doğrulamalı canlı
çağrılar için Titan-Lumen'in bağdaştırıcısını kullanın. Her iki bağdaştırıcı da
yalnızca Node ortamına özgü yalıtılmış `@omnitron-dev/lumen-ast/mcp` giriş
noktasını (`createLumenMcpServer`, `registerLumenMcp`,
`MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`) paylaşır;
AST kökü ve tarayıcı girişi sunucu SDK'sını içe aktarmaz. Tanılama çıktıları
stderr'e gider ve aktarım katmanı, 1 MiB arabellek sınırını aşan bir girdiyi daha
yeni satır gelmeden kapatır.

`createLumenMcpServer(corpus, identity)`, sunucu genelinde
`maxToolInputElements: 128` sınırına sahip bağımsız bir `McpServer` oluşturur.
Bir uygulama zaten (kendi araçlarına, kaynaklarına ve konak
`maxToolInputElements` sınırına sahip) bir `McpServer` barındırıyorsa,
`registerLumenMcp(server, corpus)` çağrısını `server.connect(transport)`
işleminden **önce** yapın (connect sonrasında çağırmak hata fırlatır):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Her Lumen aracı (`search_corpus`, `get_document`, `lumen_inspect_ast`), kesin
`tools/list` JSON Şemasını korurken katı Zod doğrulamasından önce kendi
özyinelemeli 128 öğelik argüman sınırını uygular (daha düşük bir konak
`maxToolInputElements` değeri yine ilk sırada geçerli olur; aktarım bayt
sınırları ayrı yapılandırılır). `registerLumenMcp`, `search_corpus`,
`get_document` ve `lumen_inspect_ast` araç adlarını, `'corpus'` kaynak şablonunu
ve `lumen://corpus/` URI önekini ayırır. Herhangi bir ad çakışmasında (aynı
sunucuya ikinci bir külliyat kaydetmek dahil), o çağrı sırasında eklenen her
girdiyi geri alır ve önceki sunucu yetenekleri ile işleyicilerine dokunmaz.
Konak uygulama; kimlik doğrulama, aktarım kurulumu, kapatma ve sunucu başına
yetkilendirilmiş bir külliyat projeksiyonu sağlamaktan sorumlu olmaya devam eder.

## Programatik külliyat ve derleme API'si {#programmatic-corpus-and-build-api}

Lumen'i doğrudan gömen siteler ve araçlar; külliyat grafiğini, doğrulama
kapılarını, statik derleyiciyi ve CLI çalıştırıcısını programatik olarak
çağırabilir:

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `AssetManifestSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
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

`CorpusGraph`, yayımlanmış matematiksel iddiaları (`CorpusMathClaim`,
`CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`,
`CorpusMathSupport`) sürümler ve yerel ayarlar genelinde izleyebilir ve bir
kaynak belge değiştirildiğinde veya kaldırıldığında desteği yeniden
hesaplayabilir:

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

Dışlanan kaynakların kanıt desteği sağlayamaması için kısıtlı bir hedef kitle
adına `getMathSupport` denetimi yapmadan önce `projectCorpus(graph, { roles })`
sorgusunu çalıştırın; birden fazla sürüm aynı çapayı paylaştığında
`resolveMathRef(anchor, docId)` kullanın.

## Mevcut sınırlar {#current-boundaries}

CLI, çalışan statik üretim, külliyat denetimleri, herkese açık dışa aktarımlar, yerel MCP, PDF dışa aktarımı ve üretilen tanımlayıcı tiplerine sahiptir. Daha zengin servisler ayrı entegrasyonlardır: Titan-Lumen bir uygulamanın içinde yapılandırılmalıdır ve bir düzenleyici bileşeni tek başına bir kalıcılık servisi oluşturmaz.

Yerel ayar meta verileri, çeviri güncellik denetimleri ve yerel ayar başına Pagefind dizinleme yerleşik olarak gelir (yerel ayar başına başlık dizinleri ve ICU Japonca segmentasyonu mevcut olduğunda doğrulanmış bir Japonca segmentasyon tablosu dahil); buna karşın çeviri yazım iş akışları, yerel ayar değiştirici arayüz öğeleri ve dokümantasyon sürümleme site düzeyinde entegrasyonlar olarak kalır. Çok dilli erişimi açıkça doğrulayın. Benzer şekilde, bir kod bloğu test edilmiş bir program değildir: `codeExamplesGate` boş üst düzey örnekleri denetlerken Twoslash yalnızca açıkça işaretlenmiş kod bloklarını analiz eder. Bkz. [doğrulama sınırları](./architecture.md#what-checks-prove).

## Ayrıca bkz. {#continue}

- [Mimari ve doğrulama](./architecture.md)
- [Dağıtım seçenekleri ve kullanım senaryoları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [İçerik yazımı başvuru kılavuzu](./authoring.md)
- [Bu sitenin derlemesi](./this-site.md)
- [Kesin herkese açık paket dışa aktarımları](../reference/api-index.mdx)
