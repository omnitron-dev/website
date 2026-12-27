---
id: "tr/lumen/overview"
slug: "/tr/docs/lumen/overview"
title: "Lumen Genel Bakış"
description: "Lumen ile statik bir dokümantasyon sitesi oluşturun ve yayınınızın ihtiyaç duyduğu paketleri seçin."
locale: "tr"
canonicalId: "lumen/overview"
canonicalSha256: "ce555813282079a8"
---

# Lumen {#lumen}

Lumen, Omnitron'un belge derleyicisi ve yayımlama sistemidir. Markdown ve PDX belgelerinden oluşan bir derlemi statik HTML'ye, yerel bir arama dizinine, Markdown yansılarına ve ajanların okuyabileceği dışa aktarımlara dönüştürür. Tiplenmiş bir belge ağacı ve bir derlem grafı, bu çıktıları rotalara, başlıklara, referanslara ve erişim üst verilerine bağlar.

Hem okunabilir sayfalar hem de yapılandırılmış yeniden kullanım gerektiren bir ürün dokümantasyon sitesi, mühendislik bilgi tabanı veya teknik yayın için kullanabilirsiniz. React adaları (islands), faydalı oldukları yerlerde etkileşimli örnekler ekler. Bu web sitesi, Prism bileşenleriyle bu yaklaşımı kullanır; sıradan bir belge, etkileşimli kontrolleri yüklenmeden önce bile okunabilir kalır.

## Yanıtlamak istediğiniz soruyla başlayın {#start-with-the-question-you-need-to-answer}

| Soru | Sonraki okuma |
| --- | --- |
| Kaynak dosya ile tarayıcı arasında neler gerçekleşir? | [Mimari](./architecture.md) ayrıştırma, kontroller, projeksiyon, işleme ve etkinleştirme adımlarını izler |
| Hangi parçalar hazırdır ve hangileri uygulama çalışması gerektirir? | [Kullanım senaryoları](./use-cases.md) statik yayımlamayı kimlik doğrulamalı servislerden ayırır |
| Diğer dokümantasyon araçlarıyla nasıl karşılaştırılır? | [Mühendislik karşılaştırması](./comparison.md) işleme, yazım, arama ve işletim maliyetlerini inceler |
| Gerçekte nelerle etkileşime geçebilirim? | [Vitrin](./showcase.md) çalışan örnekler içerir ve yürütme sınırlarını açıklar |
| Nasıl sayfa yazarım? | [Yazım kılavuzu](./authoring.md) yönergeleri, tiplenmiş örnekleri, matematiği ve deneme alanlarını (playgrounds) kapsar |

## Sınırı seçin {#choose-the-boundary}

| Paket | Sorumluluk |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX ayrıştırma, tiplenmiş düğümler, HTML/Markdown/Typst dönüşümleri, sözdizimi vurgulama, matematik ve diyagram desteği |
| `@omnitron-dev/lumen` | Derlem grafı, doğrulama geçitleri (gates), statik üretim ve CLI |
| `@omnitron-dev/lumen-ui` | Dokümantasyon düzenleri, yerel arama arayüzü ve seçici olarak etkinleştirilen adalar için paylaşılan React bağlamı |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Bir Titan uygulamasında Netron üzerinden sunulan belge servisleri, erişim projeksiyonu, revizyon farkındalıklı düzenleme ve bir HTTP MCP bağdaştırıcısı |
| `@omnitron-dev/lumen-migrate` | Docusaurus içerik dönüşümü ve rota/çapa (anchor) karşılaştırması |

Prism React bileşen sistemini, tasarım belirteçlerini (design tokens) ve araştırma/belge kontrollerini sağlarken; Lumen belge ve yayın yaşam döngüsünü sağlar. Rolleri birbirini tamamlayıcıdır.

Statik bir derleme için Titan sunucusu gerekmez. Titan-Lumen'i yalnızca uygulama kimlik doğrulamalı belge servislerine ihtiyaç duyduğunda ekleyin. Herkese açık bir statik yapı (artifact), dosyalarını alan herkes tarafından okunabilir; ayrıcalıklı derlemeler buna karşılık gelen bir barındırma sınırı gerektirir.

## Bir belge sitesi oluşturun {#build-a-document-site}

Tek bir belge ve tek bir yapılandırma dosyasıyla başlayın. Kaynak dizin belge rotalarını belirler. Varsayılan rota kurallarıyla `docs/intro.md`, `/docs/intro` haline gelir.

:::filetree{title="Mühendislik kılavuzu"}
- `docs/` — herkese açık belge kaynakları
  - `intro.md` — ilk sayfa
- `lumen.config.ts` — derleme yapılandırması
:::

Girdi ve çıktı dizinlerini açıkça belirtin:

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build`, çıktısını yayımlamadan önce geçersiz rotaları ve bozuk dahili bağlantıları reddeder. `serve` mevcut derlemeyi önizler; bir arka uç başlatmaz veya siteyi dağıtmaz. `dev` izlenen içeriği yeniden derler ve yerel önizlemeyi yeniden yükler. Derleme yapılandırmasını değiştirdikten sonra yeniden başlatın.

## Derlemi okuyun ve yeniden kullanın {#read-and-reuse-the-corpus}

Her herkese açık belgenin bir Markdown yansısı vardır. [Bu sayfanın Markdown sürümü](/tr/docs/lumen/overview.md), [ajan dizini](https://omnitron.dev/llms.txt) ve [tüm herkese açık derlem](https://omnitron.dev/llms-full.txt) siteyle aynı herkese açık projeksiyondan üretilir.

Markdown yansısını HTML sayfasının yanında açın ve başlıkları karşılaştırın. Ajan dizini tekil belgelere bağlantı verir. Tüm derlem ise tek bir indirme işlemine ihtiyaç duyan istemciler için bunları bir araya getirir.

Varsayılan statik hedef kitle anonimdir. Kısıtlı belgeler ve bölümler, HTML, arama veya ajan dışa aktarımları üretilmeden önce projeksiyonla dışarıda bırakılır. Herkese açık içeriğe veya istemci özelliklerine (props) gizli anahtarlar (secrets) koymayın.

## Yerel MCP erişimi {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Resmi MCP SDK'sı `search_corpus`, `get_document` ve
`lumen_inspect_ast` araçlarını sunar. Kaynak yolları derleme görelidir; örneğin
`lumen://corpus/docs/intro.md`. Yerel uç nokta yalnızca anonim
projeksiyonu sunar: kısıtlı belgeler ve bölümler arama, kaynak ve AST
çıktılarında yer almaz. Başlangıçta eksik veya geçersiz derlemleri reddeder.

Bu yerel güven sınırının sahibi, işlemi başlatan süreçtir. Çağıran tarafından sağlanan
roller erişim izni vermez. Netron üzerinden kimlik doğrulamalı canlı çağrılar için
Titan-Lumen'in bağdaştırıcısını kullanın. Her iki bağdaştırıcı da yalnızca Node ortamına özgü yalıtılmış `@omnitron-dev/lumen-ast/mcp`
giriş noktasını paylaşır (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`,
`LumenMcpSearchResult`); AST kök girişi ve tarayıcı girişi sunucu SDK'sını
içe aktarmaz. Tanılama çıktıları stderr'e yazılır ve aktarım katmanı, henüz bir satır sonu karakteri gelmeden önce bile 1 MiB arabellek sınırını aşan bir girdiyi kapatır.

## Programatik derlem ve derleme API'si {#programmatic-corpus-and-build-api}

Lumen'i doğrudan gömen siteler ve araçlar; derlem grafını,
doğrulama geçitlerini, statik oluşturucuyu ve CLI çalıştırıcısını programatik olarak çağırabilir:

| Giriş noktası | Temel dışa aktarımlar |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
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

`CorpusGraph`, yayımlanmış matematiksel iddiaları (`CorpusMathClaim`,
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

Dışlanan kaynakların kanıt desteği sağlayamaması için kısıtlı bir hedef kitle adına `getMathSupport` kontrolünden önce
`projectCorpus(graph, { roles })` sorgusu çalıştırın; birden fazla sürüm aynı çapayı (anchor) paylaştığında
`resolveMathRef(anchor, docId)` kullanın.

## Mevcut sınırlar {#current-boundaries}

CLI; çalışan statik üretim, derlem kontrolleri, herkese açık dışa aktarımlar, yerel MCP, PDF dışa aktarma ve üretilmiş tanımlayıcı tiplerine sahiptir. Daha zengin servisler ayrı entegrasyonlardır: Titan-Lumen bir uygulama içinde yapılandırılmalıdır ve bir düzenleyici bileşeni tek başına bir kalıcılık (persistence) servisi oluşturmaz.

Yerel ayar üst verileri, çeviri güncelliği kontrolleri ve yerel ayar başına Pagefind dizinlemesi yerleşiktir (ICU Japonca bölümlemesi mevcut olduğunda yerel ayar başına başlık dizinleri ve doğrulanmış bir Japonca bölümleme tablosu dahil); buna karşılık çeviri yazım iş akışları, yerel ayar değiştirici arayüzü (chrome) ve dokümantasyon sürümleme site düzeyinde entegrasyonlar olarak kalır. Çok dilli erişimi açıkça doğrulayın. Benzer şekilde, bir kod bloğu (code fence) test edilmiş bir program değildir: `codeExamplesGate` boş üst düzey örnekleri kontrol ederken, Twoslash yalnızca açıkça işaretlenmiş kod bloklarını analiz eder. Bkz. [doğrulama sınırları](./architecture.md#what-checks-prove).

## Ayrıca bakınız {#continue}

- [Mimari ve doğrulama](./architecture.md)
- [Dağıtım seçenekleri ve kullanım senaryoları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [Yazım referansı](./authoring.md)
- [Bu sitenin derlemesi](./this-site.md)
- [Tam herkese açık paket dışa aktarımları](../reference/api-index.mdx)
