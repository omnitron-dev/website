---
id: "tr/lumen/overview"
slug: "/tr/docs/lumen/overview"
title: "Lumen Genel Bakış"
description: "Lumen ile statik bir dokümantasyon sitesi oluşturun ve yayınınızın ihtiyaç duyduğu paketleri seçin."
locale: "tr"
canonicalId: "lumen/overview"
canonicalSha256: "d65402ba680f1221"
---

# Lumen {#lumen}

Lumen, Omnitron'un belge derleyicisi ve yayınlama sistemidir. Markdown ve PDX belgelerinden oluşan bir derlemi (corpus) statik HTML'e, yerel bir arama dizinine, Markdown yansılarına ve ajanlar tarafından okunabilir dışa aktarımlara dönüştürür. Tipli bir belge ağacı ve bir derlem grafiği bu çıktıları rotalara, başlıklara, referanslara ve erişim üst verilerine bağlar.

Bunu bir ürün dokümantasyon sitesi, bir mühendislik bilgi tabanı veya hem okunabilir sayfalara hem de yapılandırılmış yeniden kullanıma ihtiyaç duyan teknik bir yayın için kullanabilirsiniz. React adaları (islands), faydalı oldukları yerlerde etkileşimli örnekler ekler. Bu web sitesi Prism bileşenleriyle bu yolu izler; sıradan bir belge, etkileşimli denetimleri yüklenmeden önce de okunabilir kalır.

## Yanıtlamanız gereken soruyla başlayın {#start-with-the-question-you-need-to-answer}

| Soru | Sıradaki okuma |
| --- | --- |
| Kaynak dosya ile tarayıcı arasında neler olur? | [Mimari](./architecture.md) ayrıştırma, kontroller, projeksiyon, işleme (rendering) ve etkinleştirme adımlarını inceler |
| Hangi parçalar kullanıma hazır, hangileri uygulama çalışması gerektirir? | [Kullanım senaryoları](./use-cases.md) statik yayınlamayı kimlik doğrulamalı servislerden ayırır |
| Diğer dokümantasyon araçlarıyla nasıl karşılaştırılır? | [Mühendislik karşılaştırması](./comparison.md) işleme, içerik yazımı, arama ve işletim maliyetlerini inceler |
| Gerçekte nelerle etkileşime geçebilirim? | [Vitrin](./showcase.md) çalışan örnekler içerir ve yürütme sınırlarını açıklar |
| Bir sayfayı nasıl yazarım? | [İçerik yazımı](./authoring.md) yönergeleri, tipli örnekleri, matematik ifadelerini ve oyun alanlarını (playgrounds) kapsar |

## Sınırı belirleyin {#choose-the-boundary}

| Paket | Sorumluluk |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX ayrıştırma, tipli düğümler, HTML/Markdown/Typst dönüşümleri, sözdizimi vurgulama, matematik ve diyagram desteği |
| `@omnitron-dev/lumen` | Derlem grafiği, doğrulama kapıları (gates), statik üretim ve CLI |
| `@omnitron-dev/lumen-ui` | Dokümantasyon yerleşimleri, yerel arama arayüzü ve seçici olarak etkinleştirilen adalar için paylaşılan bir React bağlamı |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Bir Titan uygulamasında Netron üzerinden sunulan belge servisleri, erişim projeksiyonu, revizyon farkındalıklı düzenleme ve bir HTTP MCP adaptörü |
| `@omnitron-dev/lumen-migrate` | Docusaurus içerik dönüştürme ve rota/çapa karşılaştırması |

Prism React bileşen sistemini, tasarım belirteçlerini (design tokens) ve araştırma/belge denetimlerini sağlar; Lumen ise belge ve yayın yaşam döngüsünü sağlar. Rolleri birbirini tamamlayıcıdır.

Statik bir derleme Titan sunucusu gerektirmez. Titan-Lumen'i yalnızca uygulamanın kimlik doğrulamalı belge servislerine ihtiyacı olduğunda ekleyin. Herkese açık bir statik yapı (artifact), dosyalarını alan herkes tarafından okunabilir; ayrıcalıklı derlemeler buna karşılık gelen bir barındırma sınırı gerektirir.

## Bir belge sitesi oluşturun {#build-a-document-site}

Tek bir belge ve tek bir yapılandırma dosyasıyla başlayın. Kaynak dizini belge rotalarını belirler. Varsayılan rota kurallarıyla `docs/intro.md`, `/docs/intro` olur.

:::filetree{title="Mühendislik el kitabı"}
- `docs/` — herkese açık belge kaynakları
  - `intro.md` — ilk sayfa
- `lumen.config.ts` — derleme yapılandırması
:::

Girdi ve çıktı dizinlerini açıkça ayarlayın (`defineLumenConfig` varsayılan olarak
`outDir` için `'dist'`, `url` için `'http://localhost:3000'`, `baseUrl` için `'/'`,
`trailingSlash` için `false` ve `theme.defaultMode` için `'dark'` değerlerini kullanır):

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
`labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` ile `collapsed`/
`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`,
`layout`), `gates`, `renderConcurrency`, `externalSsrStyles`,
`singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` ve
`pdf: { paperSections }`.

`build`, çıktısını yayınlamadan önce geçersiz rotaları ve bozuk dahili bağlantıları reddeder. `serve` mevcut derlemeyi önizler; bir arka uç başlatmaz veya siteyi dağıtmaz (deploy). `dev`, izlenen içeriği yeniden derler ve yerel önizlemeyi yeniler. Derleme yapılandırmasını değiştirdikten sonra yeniden başlatın.

## Derlemi okuyun ve yeniden kullanın {#read-and-reuse-the-corpus}

Her herkese açık belgenin bir Markdown yansıması vardır. [Bu sayfanın Markdown sürümü](/tr/docs/lumen/overview.md), [ajan dizini](https://omnitron.dev/llms.txt) ve [tam herkese açık derlem](https://omnitron.dev/llms-full.txt) siteyle aynı herkese açık projeksiyondan üretilir.

Markdown yansımasını HTML sayfasının yanında açın ve başlıkları karşılaştırın. Ajan dizini tekil belgelere bağlantı verir. Tam derlem ise tek bir indirme gerektiren istemciler için bunları birleştirir.

Varsayılan statik hedef kitle anonimdir. Kısıtlı belgeler ve bölümler; HTML, arama veya ajan dışa aktarımları üretilmeden önce projeksiyon dışı bırakılır. Herkese açık içeriğe veya istemci prop'larına gizli anahtarlar (secrets) koymayın.

## Yerel MCP erişimi {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Resmi MCP SDK'sı `search_corpus`, `get_document` ve
`lumen_inspect_ast` araçlarını sunar. Kaynak yolları derleme görelidir; örneğin
`lumen://corpus/docs/intro.md`. Yerel uç nokta yalnızca anonim projeksiyonu
dışa açar: kısıtlı belgeler ve bölümler arama, kaynaklar ve AST çıktısında yer
almaz. Başlangıçta eksik veya geçersiz derlemleri reddeder.

Bu yerel güven sınırının sahibi başlatan süreçtir (spawning process). Çağırıcı
tarafından sağlanan roller erişim yetkisi vermez. Netron üzerinden kimlik
doğrulamalı canlı çağrılar için Titan-Lumen'in adaptörünü kullanın. Her iki adaptör de
yalıtılmış, yalnızca Node ortamına özgü `@omnitron-dev/lumen-ast/mcp` giriş noktasını
paylaşır (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`,
`LumenMcpSearchResult`); AST kökü ve tarayıcı girişi sunucu SDK'sını içe aktarmaz.
Tanılama çıktıları stderr'e gönderilir ve aktarım katmanı (transport), yeni satır
gelmeden önce bile 1 MiB arabellek sınırını aşan bir girdiyi kapatır.

## Programatik derlem ve derleme API'si {#programmatic-corpus-and-build-api}

Lumen'i doğrudan gömen siteler ve araçlar; derlem grafiğini, doğrulama
kapılarını, statik derleyiciyi ve CLI çalıştırıcısını programatik olarak çağırabilir:

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `AssetManifestSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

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
`CorpusMathSupport`) sürümler ve yerel ayarlar (locales) genelinde izleyebilir ve
bir kaynak belge değiştirildiğinde veya kaldırıldığında desteği yeniden hesaplayabilir:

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

Hariç tutulan kaynakların kanıt desteği sağlayamaması için kısıtlı bir hedef
kitleye yönelik `getMathSupport` kontrolünden önce `projectCorpus(graph, { roles })`
sorgusunu çalıştırın; birden fazla sürüm aynı çapayı paylaştığında
`resolveMathRef(anchor, docId)` kullanın.

## Mevcut sınırlar {#current-boundaries}

CLI; çalışan statik üretim, derlem kontrolleri, herkese açık dışa aktarımlar, yerel MCP, PDF dışa aktarımı ve üretilmiş tanımlayıcı tiplerine sahiptir. Daha zengin servisler ayrı entegrasyonlardır: Titan-Lumen bir uygulama içinde yapılandırılmalıdır ve bir düzenleyici bileşeni tek başına bir kalıcılık (persistence) servisi oluşturmaz.

Yerel ayar üst verileri, çeviri güncelliği kontrolleri ve yerel ayar başına Pagefind dizinleme yerleşiktir (ICU Japonca bölümleme mevcut olduğunda yerel ayar başına başlık dizinleri ve doğrulanmış bir Japonca bölümleme tablosu dahil); buna karşın çeviri yazma iş akışları, yerel ayar değiştirici arayüz bileşeni ve dokümantasyon sürümleme site düzeyinde entegrasyonlar olarak kalır. Çok dilli erişimi açıkça doğrulayın. Benzer şekilde, bir kod bloğu (code fence) test edilmiş bir program değildir: `codeExamplesGate` boş üst düzey örnekleri denetlerken, Twoslash yalnızca açıkça işaretlenmiş kod bloklarını analiz eder. Bkz. [doğrulama sınırları](./architecture.md#what-checks-prove).

## Ayrıca bkz. {#continue}

- [Mimari ve doğrulama](./architecture.md)
- [Dağıtım seçenekleri ve kullanım senaryoları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan örnekler vitrini](./showcase.md)
- [İçerik yazımı referansı](./authoring.md)
- [Bu sitenin derlemesi](./this-site.md)
- [Kesin herkese açık paket dışa aktarımları](../reference/api-index.mdx)
