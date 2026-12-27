---
id: "tr/lumen/overview"
slug: "/tr/docs/lumen/overview"
title: "Lumen'e Genel Bakış"
description: "Lumen ile statik bir dokümantasyon sitesi oluşturun ve yayınınızın ihtiyaç duyduğu paketleri seçin."
locale: "tr"
canonicalId: "lumen/overview"
canonicalSha256: "b495f1ddf145d77c"
---

# Lumen {#lumen}

Lumen, Omnitron'un belge derleyicisi ve yayınlama sistemidir. Markdown ve PDX belgelerinden oluşan bir derlemi statik HTML'e, yerel bir arama dizinine, Markdown yansımalarına ve ajanlar tarafından okunabilir dışa aktarımlara dönüştürür. Tipli bir belge ağacı ve bir derlem grafiği bu çıktıları rotalara, başlıklara, referanslara ve erişim üst verilerine bağlar.

Bunu bir ürün dokümantasyon sitesi, bir mühendislik bilgi tabanı ya da hem okunabilir sayfalara hem de yapılandırılmış yeniden kullanıma ihtiyaç duyan bir teknik yayın için kullanabilirsiniz. React adacıkları yararlı oldukları yerlere etkileşimli örnekler ekler. Bu web sitesi Prism bileşenleriyle bu yolu izler; sıradan bir belge, etkileşimli denetimleri yüklenmeden önce de okunabilir kalır.

## Yanıtlamak istediğiniz soruyla başlayın {#start-with-the-question-you-need-to-answer}

| Soru | Sıradaki okuma |
| --- | --- |
| Kaynak dosya ile tarayıcı arasında neler olur? | [Mimari](./architecture.md), ayrıştırma, kontroller, projeksiyon, işleme (rendering) ve etkinleştirme aşamalarını izler |
| Hangi parçalar hazır, hangileri uygulama çalışması gerektirir? | [Kullanım senaryoları](./use-cases.md), statik yayıncılığı kimlik doğrulamalı servislerden ayırır |
| Diğer dokümantasyon araçlarıyla nasıl karşılaştırılır? | [Mühendislik karşılaştırması](./comparison.md), işleme, yazım, arama ve işletme maliyetlerini inceler |
| Gerçekte nelerle etkileşime girebilirim? | [Vitrin](./showcase.md), çalışan örnekler içerir ve yürütme sınırlarını açıklar |
| Bir sayfayı nasıl yazarım? | [Sayfa yazımı](./authoring.md), yönergeleri, tipli örnekleri, matematiği ve deneme alanlarını kapsar |

## Sınırı belirleyin {#choose-the-boundary}

| Paket | Sorumluluk |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX ayrıştırma, tipli düğümler, HTML/Markdown/Typst dönüşümleri, sözdizimi vurgulama, matematik ve diyagram desteği |
| `@omnitron-dev/lumen` | Derlem grafiği, doğrulama kapıları, statik üretim ve CLI |
| `@omnitron-dev/lumen-ui` | Dokümantasyon düzenleri, yerel arama arayüzü ve seçici olarak etkinleştirilen adacıklar için paylaşılan bir React bağlamı |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Bir Titan uygulamasında Netron üzerinden sunulan belge servisleri, erişim projeksiyonu, revizyon farkındalıklı düzenleme ve bir HTTP MCP bağdaştırıcısı |
| `@omnitron-dev/lumen-migrate` | Docusaurus içerik dönüştürme ve rota/çapa karşılaştırması |

Prism; React bileşen sistemini, tasarım belirteçlerini (design tokens) ve araştırma/belge denetimlerini sağlar; Lumen ise belge ve yayın yaşam döngüsünü sağlar. Rolleri birbirini tamamlayıcıdır.

Statik bir derleme Titan sunucusu gerektirmez. Titan-Lumen'i yalnızca uygulamanın kimlik doğrulamalı belge servislerine ihtiyacı olduğunda ekleyin. Herkese açık statik bir derleme çıktısı, dosyalarını alan herkes tarafından okunabilir; ayrıcalıklı derlemeler buna uygun bir barındırma sınırı gerektirir.

## Bir belge sitesi oluşturun {#build-a-document-site}

Bir belge ve bir yapılandırma dosyası ile başlayın. Kaynak dizin belge rotalarını belirler. Varsayılan rota kurallarıyla `docs/intro.md`, `/docs/intro` olur.

:::filetree{title="Mühendislik el kitabı"}
- `docs/` — herkese açık belge kaynakları
  - `intro.md` — ilk sayfa
- `lumen.config.ts` — derleme yapılandırması
:::

Girdi ve çıktı dizinlerini açıkça belirleyin:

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

`build`, çıktısını yayınlamadan önce geçersiz rotaları ve kırık dahili bağlantıları reddeder. `serve`, mevcut derlemenin önizlemesini sunar; bir arka uç başlatmaz veya siteyi dağıtmaz. `dev`, izlenen içeriği yeniden derler ve yerel önizlemeyi yeniler. Derleme yapılandırmasını değiştirdikten sonra yeniden başlatın.

## Derlemi okuyun ve yeniden kullanın {#read-and-reuse-the-corpus}

Her herkese açık belgenin bir Markdown yansıması vardır. [Markdown olarak bu sayfa](/tr/docs/lumen/overview.md), [ajan dizini](https://omnitron.dev/llms.txt) ve [tam kamusal derlem](https://omnitron.dev/llms-full.txt), siteyle aynı kamusal projeksiyondan üretilir.

HTML sayfasının yanında Markdown yansımasını açın ve başlıkları karşılaştırın. Ajan dizini tekil belgelere bağlantı verir. Tam derlem ise tek seferde indirmeye ihtiyaç duyan istemciler için bunları birleştirir.

Varsayılan statik hedef kitle anonimdir. Kısıtlı belgeler ve bölümler; HTML, arama veya ajan dışa aktarımları üretilmeden önce projeksiyon dışı bırakılır. Herkese açık içeriğe veya istemci prop'larına gizli bilgi koymayın.

## Yerel MCP erişimi {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Resmi MCP SDK'sı `search_corpus`, `get_document` ve
`lumen_inspect_ast` araçlarını sunar. Kaynak yolları derleme görelidir; örneğin
`lumen://corpus/docs/intro.md`. Yerel uç nokta yalnızca anonim projeksiyonu açar:
kısıtlı belgeler ve bölümler aramada, kaynaklarda ve AST çıktısında yer almaz.
Başlangıçta eksik veya geçersiz derlemleri reddeder.

Bu yerel güven sınırının sahibi başlatan süreçtir. Çağıran tarafından sağlanan
roller erişim yetkisi vermez. Netron üzerinden kimlik doğrulamalı canlı çağrılar
için Titan-Lumen'in bağdaştırıcısını kullanın. Her iki bağdaştırıcı da yalnızca
Node ortamına özgü yalıtılmış `@omnitron-dev/lumen-ast/mcp` giriş noktasını
(`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`,
`LumenMcpSearchResult`) paylaşır; AST kök girişi ve tarayıcı girişi sunucu
SDK'sını içe aktarmaz. Tanılama çıktıları stderr'e yazılır ve aktarım katmanı,
1 MiB arabellek sınırını aşan bir girdiyi daha yeni satır gelmeden kapatır.

## Programatik derlem ve derleme API'si {#programmatic-corpus-and-build-api}

Lumen'i doğrudan gömen siteler ve araçlar; derlem grafiğini, doğrulama
kapılarını, statik derleyiciyi ve CLI çalıştırıcısını programatik olarak
çağırabilir:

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

## Mevcut sınırlar {#current-boundaries}

CLI; çalışan statik üretim, derlem kontrolleri, kamusal dışa aktarımlar, yerel MCP, PDF dışa aktarımı ve üretilmiş tanımlayıcı tiplerine sahiptir. Daha zengin servisler ayrı entegrasyonlardır: Titan-Lumen bir uygulama içinde yapılandırılmalıdır ve bir düzenleyici bileşeni tek başına bir kalıcılık servisi oluşturmaz.

Yerel ayar üst verileri, çeviri güncelliği kontrolleri ve yerel ayara göre Pagefind dizinleme yerleşiktir (ICU Japonca bölümlemesi mevcut olduğunda yerel ayara göre başlık dizinleri ve doğrulanmış bir Japonca bölümleme tablosu dahil); buna karşılık çeviri yazım iş akışları, yerel ayar değiştirici arayüz öğeleri ve dokümantasyon sürümleme site düzeyinde entegrasyonlar olarak kalır. Çok dilli erişimi açıkça doğrulayın. Benzer şekilde, bir kod bloğu test edilmiş bir program değildir: `codeExamplesGate` boş üst düzey örnekleri denetlerken Twoslash yalnızca açıkça işaretlenmiş kod bloklarını analiz eder. Bkz. [doğrulama sınırları](./architecture.md#what-checks-prove).

## Ayrıca bakınız {#continue}

- [Mimari ve doğrulama](./architecture.md)
- [Dağıtım seçenekleri ve kullanım senaryoları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [Sayfa yazımı başvuru kılavuzu](./authoring.md)
- [Bu sitenin derlemesi](./this-site.md)
- [Tam kamusal paket dışa aktarımları](../reference/api-index.mdx)
