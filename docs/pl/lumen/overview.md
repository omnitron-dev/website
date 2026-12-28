---
id: "pl/lumen/overview"
slug: "/pl/docs/lumen/overview"
title: "Lumen — przegląd"
description: "Zbuduj statyczną witrynę dokumentacji za pomocą Lumen i wybierz pakiety dopasowane do potrzeb Twojej publikacji."
locale: "pl"
canonicalId: "lumen/overview"
canonicalSha256: "d65402ba680f1221"
---

# Lumen {#lumen}

Lumen to kompilator dokumentów i system publikacji platformy Omnitron. Przekształca korpus dokumentów Markdown i PDX w statyczny kod HTML, lokalny indeks wyszukiwania, lustrzane kopie Markdown oraz eksporty czytelne dla agentów. Typowane drzewo dokumentu oraz graf korpusu łączą te dane wyjściowe z trasami, nagłówkami, odwołaniami i metadanymi dostępu.

Sprawdza się w dokumentacji produktowej, inżynierskiej bazie wiedzy lub publikacji technicznej wymagającej zarówno czytelnych stron, jak i uporządkowanego ponownego wykorzystania treści. Wyspy Reacta dodają interaktywne przykłady tam, gdzie są przydatne. Ta witryna wykorzystuje to podejście z komponentami Prism; zwykły dokument pozostaje czytelny jeszcze przed załadowaniem interaktywnych kontrolek.

## Zacznij od pytania, na które szukasz odpowiedzi {#start-with-the-question-you-need-to-answer}

| Pytanie | Przeczytaj dalej |
| --- | --- |
| Co dzieje się między plikiem źródłowym a przeglądarką? | [Architektura](./architecture.md) opisuje parsowanie, weryfikację, projekcję, renderowanie i aktywację |
| Które elementy są gotowe od razu, a które wymagają logiki aplikacji? | [Przypadki użycia](./use-cases.md) oddzielają publikację statyczną od uwierzytelnianych usług |
| Jak wypada na tle innych narzędzi do dokumentacji? | [Porównanie inżynierskie](./comparison.md) analizuje renderowanie, tworzenie treści, wyszukiwanie i koszty utrzymania |
| Z czym mogę faktycznie wejść w interakcję? | [Prezentacja](./showcase.md) zawiera działające przykłady i wyjaśnia ich granice wykonania |
| Jak napisać stronę? | [Tworzenie treści](./authoring.md) omawia dyrektywy, typowane przykłady, zapis matematyczny i środowiska playground |

## Wybierz granicę architektury {#choose-the-boundary}

| Pakiet | Odpowiedzialność |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Parsowanie Markdown/PDX, typowane węzły, transformacje HTML/Markdown/Typst, podświetlanie składni oraz obsługa matematyki i diagramów |
| `@omnitron-dev/lumen` | Graf korpusu, bramki weryfikacyjne, generowanie statyczne i CLI |
| `@omnitron-dev/lumen-ui` | Układy dokumentacji, interfejs lokalnego wyszukiwania oraz współdzielony kontekst Reacta dla selektywnie aktywowanych wysp |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Usługi dokumentów udostępniane przez Netron w aplikacji Titan, projekcja dostępu, edycja świadoma rewizji oraz adapter HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Konwersja treści z Docusaurusa oraz porównywanie tras i kotwic |

Prism dostarcza system komponentów Reacta, tokeny projektowe oraz kontrolki badawcze i dokumentacyjne; Lumen odpowiada za cykl życia dokumentu i publikacji. Ich role wzajemnie się uzupełniają.

Statyczna kompilacja nie wymaga serwera Titan. Dodaj Titan-Lumen tylko wtedy, gdy aplikacja potrzebuje uwierzytelnianych usług dokumentów. Publiczny artefakt statyczny może odczytać każdy, kto otrzyma jego pliki; kompilacje uprzywilejowane wymagają odpowiedniej granicy hostingu.

## Zbuduj witrynę z dokumentacją {#build-a-document-site}

Zacznij od jednego dokumentu i jednego pliku konfiguracyjnego. Katalog źródłowy wyznacza trasy dokumentów. Przy domyślnych regułach trasowania plik `docs/intro.md` staje się trasą `/docs/intro`.

:::filetree{title="Podręcznik inżynierski"}
- `docs/` — publiczne źródła dokumentów
  - `intro.md` — pierwsza strona
- `lumen.config.ts` — konfiguracja budowania
:::

Jawnie określ katalogi wejściowy i wyjściowy (`defineLumenConfig` przyjmuje domyślnie `'dist'` dla `outDir`, `'http://localhost:3000'` dla `url`, `'/'` dla `baseUrl`, `false` dla `trailingSlash` oraz `'dark'` dla `theme.defaultMode`):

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

Najważniejsze opcje `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` z `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` oraz `pdf: { paperSections }`.

Polecenie `build` odrzuca nieprawidłowe trasy i uszkodzone linki wewnętrzne przed opublikowaniem wyniku. Polecenie `serve` służy do podglądu istniejącej kompilacji; nie uruchamia backendu ani nie wdraża witryny. Polecenie `dev` przebudowuje obserwowane treści i przeładowuje lokalny podgląd. Uruchom je ponownie po zmianie konfiguracji budowania.

## Odczyt i ponowne wykorzystanie korpusu {#read-and-reuse-the-corpus}

Każdy publiczny dokument ma lustrzaną kopię Markdown. [Ta strona jako Markdown](/pl/docs/lumen/overview.md), [indeks dla agentów](https://omnitron.dev/llms.txt) oraz [kompletny korpus publiczny](https://omnitron.dev/llms-full.txt) powstają z tej samej publicznej projekcji co sama witryna.

Otwórz lustrzaną kopię Markdown obok strony HTML i porównaj nagłówki. Indeks dla agentów wskazuje poszczególne dokumenty. Kompletny korpus łączy je w jeden plik dla klientów potrzebujących pojedynczego pobrania.

Domyślną grupą odbiorców kompilacji statycznej są użytkownicy anonimowi. Dokumenty i sekcje z ograniczeniami dostępu są odfiltrowywane na etapie projekcji przed wygenerowaniem HTML, indeksu wyszukiwania lub eksportów dla agentów. Nie umieszczaj sekretów w treściach publicznych ani w propsach klienta.

## Lokalny dostęp MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Oficjalne SDK MCP udostępnia narzędzia `search_corpus`, `get_document` oraz `lumen_inspect_ast`. Ścieżki zasobów są względne względem korpusu, na przykład `lumen://corpus/docs/intro.md`. Lokalny punkt końcowy udostępnia wyłącznie projekcję anonimową: dokumenty i sekcje o ograniczonym dostępie są nieobecne w wynikach wyszukiwania, zasobach i danych AST. Przy uruchomieniu odrzuca brakujące lub nieprawidłowe korpusy.

Proces uruchamiający jest właścicielem tej lokalnej granicy zaufania. Role przekazane przez wywołującego nie nadają dostępu. Do uwierzytelnianych wywołań na żywo przez Netron użyj adaptera Titan-Lumen. Oba adaptery współdzielą izolowany, działający wyłącznie w Node punkt wejścia `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); główny moduł AST ani punkt wejścia dla przeglądarki nie importują SDK serwerowego. Komunikaty diagnostyczne trafiają na stderr, a transport zamyka wejście przekraczające limit bufora 1 MiB jeszcze przed pojawieniem się znaku nowej linii.

## Programowe API korpusu i budowania {#programmatic-corpus-and-build-api}

Witryny i narzędzia osadzające Lumen bezpośrednio mogą wywoływać programowo jego graf korpusu, bramki weryfikacyjne, statyczny generator oraz moduł uruchomieniowy CLI:

| Punkt wejścia | Kluczowe eksporty |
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

### Publikacje matematyczne i alternatywne dowody {#mathematical-publications}

`CorpusGraph` potrafi śledzić opublikowane twierdzenia matematyczne (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) w różnych wydaniach i wersjach językowych oraz przeliczać wsparcie dowodowe za każdym razem, gdy dokument źródłowy zostanie zastąpiony lub usunięty:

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

Przed sprawdzeniem `getMathSupport` dla odbiorców o ograniczonym dostępie wywołaj `projectCorpus(graph, { roles })`, aby wykluczone źródła nie dostarczały wsparcia dowodowego; użyj `resolveMathRef(anchor, docId)`, gdy wiele wydań współdzieli tę samą kotwicę.

## Obecne granice {#current-boundaries}

CLI oferuje działające generowanie statyczne, sprawdzanie korpusu, publiczne eksporty, lokalne MCP, eksport do PDF oraz generowane typy identyfikatorów. Bardziej rozbudowane usługi wymagają osobnych integracji: Titan-Lumen musi zostać skonfigurowany wewnątrz aplikacji, a sam komponent edytora nie tworzy usługi trwałości danych.

Metadane lokalizacji, sprawdzanie aktualności tłumaczeń oraz indeksowanie Pagefind dla poszczególnych języków są wbudowane (w tym indeksy tytułów dla konkretnych języków oraz zweryfikowana tabela segmentacji języka japońskiego, gdy dostępna jest segmentacja ICU dla japońskiego), natomiast przepływy pracy nad tworzeniem tłumaczeń, interfejs przełącznika języka oraz wersjonowanie dokumentacji pozostają integracjami na poziomie witryny. Jawnie waliduj wyszukiwanie wielojęzyczne. Podobnie blok kodu nie jest przetestowanym programem: bramka `codeExamplesGate` sprawdza puste przykłady najwyższego poziomu, podczas gdy Twoslash analizuje wyłącznie jawnie oznaczone bloki kodu. Zobacz [granice weryfikacji](./architecture.md#what-checks-prove).

## Zobacz także {#continue}

- [Architektura i weryfikacja](./architecture.md)
- [Wybory wdrożeniowe i przypadki użycia](./use-cases.md)
- [Porównanie inżynierskie](./comparison.md)
- [Działająca prezentacja](./showcase.md)
- [Dokumentacja tworzenia treści](./authoring.md)
- [Budowanie tej witryny](./this-site.md)
- [Dokładne publiczne eksporty pakietów](../reference/api-index.mdx)
