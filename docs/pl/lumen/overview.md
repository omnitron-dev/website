---
id: "pl/lumen/overview"
slug: "/pl/docs/lumen/overview"
title: "Lumen — przegląd"
description: "Zbuduj statyczną witrynę dokumentacji za pomocą Lumen i wybierz pakiety potrzebne dla swojej publikacji."
locale: "pl"
canonicalId: "lumen/overview"
canonicalSha256: "ce555813282079a8"
---

# Lumen {#lumen}

Lumen to kompilator dokumentów i system publikacji w ramach platformy Omnitron. Przekształca korpus dokumentów Markdown i PDX w statyczny kod HTML, lokalny indeks wyszukiwania, lustrzane kopie Markdown oraz eksporty czytelne dla agentów. Typowane drzewo dokumentu oraz graf korpusu łączą te artefakty wyjściowe ze ścieżkami, nagłówkami, odwołaniami i metadanymi dostępu.

Sprawdza się w witrynach z dokumentacją produktową, inżynierskich bazach wiedzy oraz publikacjach technicznych wymagających zarówno czytelnych stron, jak i ustrukturyzowanego ponownego wykorzystania treści. Wyspy Reacta dodają interaktywne przykłady tam, gdzie są przydatne. Ta witryna wykorzystuje to podejście wraz z komponentami Prism; zwykły dokument pozostaje czytelny jeszcze przed załadowaniem kontrolek interaktywnych.

## Zacznij od pytania, na które szukasz odpowiedzi {#start-with-the-question-you-need-to-answer}

| Pytanie | Przeczytaj dalej |
| --- | --- |
| Co dzieje się między plikiem źródłowym a przeglądarką? | [Architektura](./architecture.md) omawia parsowanie, walidację, projekcję, renderowanie i aktywację |
| Które elementy są gotowe, a które wymagają pracy po stronie aplikacji? | [Przypadki użycia](./use-cases.md) oddzielają publikację statyczną od uwierzytelnianych usług |
| Jak wypada na tle innych narzędzi do dokumentacji? | [Porównanie inżynierskie](./comparison.md) analizuje renderowanie, tworzenie treści, wyszukiwanie i koszty utrzymania |
| Z czym dokładnie można wchodzić w interakcję? | [Prezentacja możliwości](./showcase.md) zawiera działające przykłady i wyjaśnia ich granice wykonania |
| Jak napisać stronę? | [Tworzenie treści](./authoring.md) opisuje dyrektywy, typowane przykłady, zapis matematyczny i interaktywne środowiska |

## Wybierz granicę odpowiedzialności {#choose-the-boundary}

| Pakiet | Odpowiedzialność |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Parsowanie Markdown/PDX, typowane węzły, transformacje HTML/Markdown/Typst, podświetlanie składni oraz obsługa matematyki i diagramów |
| `@omnitron-dev/lumen` | Graf korpusu, bramki weryfikacyjne, generowanie statyczne i CLI |
| `@omnitron-dev/lumen-ui` | Układy dokumentacji, interfejs lokalnego wyszukiwania oraz współdzielony kontekst Reacta dla selektywnie aktywowanych wysp |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Usługi dokumentowe udostępniane przez Netron w aplikacji Titan, projekcja dostępu, edycja świadoma wersji oraz adapter HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Konwersja treści z Docusaurusa oraz porównywanie tras i kotwic |

Prism dostarcza system komponentów Reacta, tokeny projektowe oraz kontrolki badawcze i dokumentowe; Lumen odpowiada za cykl życia dokumentów i publikacji. Ich role wzajemnie się uzupełniają.

Statyczna kompilacja nie wymaga serwera Titan. Dodaj Titan-Lumen dopiero wtedy, gdy aplikacja potrzebuje uwierzytelnianych usług dokumentowych. Publiczny artefakt statyczny może odczytać każdy, kto otrzyma jego pliki; kompilacje uprzywilejowane wymagają odpowiedniej granicy po stronie hostingu.

## Budowanie witryny z dokumentacją {#build-a-document-site}

Zacznij od jednego dokumentu i jednego pliku konfiguracyjnego. Katalog źródłowy wyznacza ścieżki dokumentów. Przy domyślnych regułach routingu plik `docs/intro.md` staje się ścieżką `/docs/intro`.

:::filetree{title="Podręcznik inżynierski"}
- `docs/` — publiczne źródła dokumentów
  - `intro.md` — pierwsza strona
- `lumen.config.ts` — konfiguracja kompilacji
:::

Jawnie wskaż katalogi wejściowy i wyjściowy:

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

Polecenie `build` odrzuca nieprawidłowe trasy i uszkodzone linki wewnętrzne przed opublikowaniem wyników. `serve` służy do podglądu istniejącej kompilacji — nie uruchamia backendu ani nie wdraża witryny. `dev` przebudowuje obserwowane treści i odświeża lokalny podgląd. Po zmianie konfiguracji kompilacji należy je zrestartować.

## Odczyt i ponowne wykorzystanie korpusu {#read-and-reuse-the-corpus}

Każdy publiczny dokument ma swoją lustrzaną kopię w formacie Markdown. [Ta strona jako Markdown](/pl/docs/lumen/overview.md), [indeks dla agentów](https://omnitron.dev/llms.txt) oraz [kompletny korpus publiczny](https://omnitron.dev/llms-full.txt) są generowane z tej samej publicznej projekcji co sama witryna.

Otwórz kopię Markdown obok strony HTML i porównaj nagłówki. Indeks dla agentów zawiera linki do poszczególnych dokumentów. Kompletny korpus łączy je w całość dla klientów potrzebujących pojedynczego pobrania.

Domyślnym odbiorcą statycznej kompilacji jest użytkownik anonimowy. Dokumenty i sekcje z ograniczeniami dostępu są odfiltrowywane na etapie projekcji, zanim powstaną pliki HTML, indeks wyszukiwania czy eksporty dla agentów. Nie umieszczaj poufnych danych w treściach publicznych ani we właściwościach przekazywanych po stronie klienta.

## Lokalny dostęp MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Oficjalny pakiet MCP SDK udostępnia narzędzia `search_corpus`, `get_document` oraz `lumen_inspect_ast`. Ścieżki zasobów są względne względem korpusu, na przykład `lumen://corpus/docs/intro.md`. Lokalny punkt końcowy wystawia wyłącznie projekcję anonimową: dokumenty i sekcje z ograniczonym dostępem są nieobecne w wynikach wyszukiwania, zasobach oraz danych wyjściowych AST. Podczas uruchamiania brakujące lub nieprawidłowe korpusy są odrzucane.

Proces uruchamiający jest właścicielem tej lokalnej granicy zaufania. Role przekazywane przez wywołującego nie nadają uprawnień dostępu. Do uwierzytelnianych wywołań na żywo przez Netron należy użyć adaptera Titan-Lumen. Oba adaptery współdzielą odizolowany, przeznaczony wyłącznie dla Node punkt wejścia `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); główny punkt wejścia AST oraz punkt wejścia dla przeglądarki nie importują serwerowego SDK. Komunikaty diagnostyczne trafiają na strumień stderr, a warstwa transportu zamyka wejście przekraczające limit bufora 1 MiB jeszcze przed pojawieniem się znaku nowej linii.

## Programowe API korpusu i kompilacji {#programmatic-corpus-and-build-api}

Witryny i narzędzia bezpośrednio osadzające Lumen mogą wywoływać jego graf korpusu, bramki weryfikacyjne, statyczny generator oraz mechanizm CLI programowo:

| Punkt wejścia | Kluczowe eksporty |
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

### Publikacje matematyczne i warianty dowodów {#mathematical-publications}

Klasa `CorpusGraph` potrafi śledzić opublikowane twierdzenia matematyczne (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) w różnych wydaniach i wersjach językowych oraz ponownie przeliczać uzasadnienie za każdym razem, gdy dokument źródłowy zostanie zastąpiony lub usunięty:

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

Wywołaj `projectCorpus(graph, { roles })` przed sprawdzeniem `getMathSupport` dla odbiorców z ograniczonym dostępem, aby wykluczone źródła nie mogły dostarczać uzasadnień dowodowych; użyj `resolveMathRef(anchor, docId)`, gdy wiele wydań współdzieli tę samą kotwicę.

## Aktualne granice możliwości {#current-boundaries}

Narzędzie CLI obsługuje działające generowanie statyczne, kontrole korpusu, eksporty publiczne, lokalny serwer MCP, eksport do PDF oraz generowane typy identyfikatorów. Bardziej zaawansowane usługi stanowią osobne integracje: Titan-Lumen musi zostać skonfigurowany wewnątrz aplikacji, a sam komponent edytora nie tworzy usługi persystencji.

Metadane ustawień regionalnych, kontrola aktualności tłumaczeń oraz indeksowanie Pagefind dla poszczególnych języków są wbudowane (w tym indeksy tytułów dla każdego języka oraz zweryfikowana tabela segmentacji języka japońskiego, gdy dostępna jest segmentacja ICU dla języka japońskiego), natomiast przepływy pracy nad tłumaczeniami, komponenty przełącznika języków oraz wersjonowanie dokumentacji pozostają integracjami na poziomie witryny. Wyszukiwanie wielojęzyczne należy weryfikować jawnie. Podobnie blok kodu nie jest przetestowanym programem: `codeExamplesGate` sprawdza puste przykłady najwyższego poziomu, podczas gdy Twoslash analizuje wyłącznie jawnie oznaczone bloki kodu. Zobacz [granice weryfikacji](./architecture.md#what-checks-prove).

## Zobacz też {#continue}

- [Architektura i weryfikacja](./architecture.md)
- [Wybór wdrożenia i przypadki użycia](./use-cases.md)
- [Porównanie inżynierskie](./comparison.md)
- [Działające przykłady](./showcase.md)
- [Dokumentacja tworzenia treści](./authoring.md)
- [Kompilacja tej witryny](./this-site.md)
- [Dokładne publiczne eksporty pakietów](../reference/api-index.mdx)
