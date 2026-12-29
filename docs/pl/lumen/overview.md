---
id: "pl/lumen/overview"
slug: "/pl/docs/lumen/overview"
title: "Lumen — przegląd"
description: "Zbuduj statyczny serwis dokumentacji za pomocą systemu Lumen i wybierz pakiety potrzebne Twojej publikacji."
locale: "pl"
canonicalId: "lumen/overview"
canonicalSha256: "7ab9cb53ee60c56d"
---

# Lumen {#lumen}

Lumen to kompilator dokumentów i system publikacji platformy Omnitron. Przekształca korpus dokumentów Markdown i PDX w statyczny HTML, lokalny indeks wyszukiwania, kopie lustrzane Markdown oraz eksporty czytelne dla agentów. Typowane drzewo dokumentów i graf korpusu łączą te dane wyjściowe z trasami, nagłówkami, odniesieniami i metadanymi dostępu.

Wykorzystaj go do budowy serwisu dokumentacji produktu, inżynierskiej bazy wiedzy lub publikacji technicznej wymagającej zarówno czytelnych stron, jak i ustrukturyzowanego ponownego użycia treści. Wyspy React dodają interaktywne przykłady tam, gdzie są przydatne. Ta witryna korzysta z tego mechanizmu za pomocą komponentów Prism; zwykły dokument pozostaje czytelny jeszcze zanim załadują się kontrolki interaktywne.

## Zacznij od pytania, na które szukasz odpowiedzi {#start-with-the-question-you-need-to-answer}

| Pytanie | Przeczytaj dalej |
| --- | --- |
| Co dzieje się między plikiem źródłowym a przeglądarką? | [Architektura](./architecture.md) omawia parsowanie, weryfikację, projekcję, renderowanie i aktywację |
| Które elementy są gotowe, a które wymagają pracy po stronie aplikacji? | [Przypadki użycia](./use-cases.md) oddziela publikację statyczną od uwierzytelnionych usług |
| Jak wypada na tle innych narzędzi do dokumentacji? | [Porównanie inżynierskie](./comparison.md) analizuje renderowanie, tworzenie treści, wyszukiwanie i koszty utrzymania |
| Z czym faktycznie mogę wchodzić w interakcję? | [Prezentacja możliwości](./showcase.md) zawiera działające przykłady i wyjaśnia ich granice wykonania |
| Jak napisać stronę? | [Tworzenie treści](./authoring.md) opisuje dyrektywy, typowane przykłady, zapis matematyczny i interaktywne piaskownice |

## Wybierz granicę odpowiedzialności {#choose-the-boundary}

| Pakiet | Odpowiedzialność |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Parsowanie Markdown/PDX, typowane węzły, transformacje HTML/Markdown/Typst, podświetlanie składni oraz obsługa matematyki i diagramów |
| `@omnitron-dev/lumen` | Graf korpusu, bramki weryfikacyjne, generowanie statyczne i CLI |
| `@omnitron-dev/lumen-ui` | Układy dokumentacji, interfejs lokalnego wyszukiwania oraz współdzielony kontekst React dla selektywnie aktywowanych wysp |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Usługi dokumentów udostępniane przez Netron w aplikacji Titan, projekcja dostępu, edycja świadoma rewizji oraz adapter HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Konwersja treści z Docusaurus oraz porównywanie tras i kotwic |

Prism dostarcza system komponentów React, tokeny projektowe oraz kontrolki badawcze i dokumentacyjne; Lumen odpowiada za cykl życia dokumentu i publikacji. Ich role się uzupełniają.

Statyczna kompilacja nie wymaga serwera Titan. Dodaj Titan-Lumen tylko wtedy, gdy aplikacja potrzebuje uwierzytelnionych usług dokumentowych. Publiczny artefakt statyczny może odczytać każdy, kto otrzyma jego pliki; kompilacje o ograniczonym dostępie wymagają odpowiedniej granicy hostingu.

## Zbuduj serwis dokumentacji {#build-a-document-site}

Zacznij od jednego dokumentu i jednego pliku konfiguracyjnego. Katalog źródłowy wyznacza trasy dokumentów. Przy domyślnych regułach trasowania `docs/intro.md` staje się `/docs/intro`.

:::filetree{title="Podręcznik inżynierski"}
- `docs/` — publiczne źródła dokumentów
  - `intro.md` — pierwsza strona
- `lumen.config.ts` — konfiguracja budowania
:::

Jawnie określ katalogi wejściowy i wyjściowy (`defineLumenConfig` przyjmuje domyślnie `outDir` jako `'dist'`, `url` jako `'http://localhost:3000'`, `baseUrl` jako `'/'`, `trailingSlash` jako `false`, a `theme.defaultMode` jako `'dark'`):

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

Najważniejsze opcje `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` z `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` oraz `pdf: { paperSections }`.

Polecenie `build` odrzuca nieprawidłowe trasy i uszkodzone linki wewnętrzne przed opublikowaniem wyniku. `serve` wyświetla podgląd istniejącej kompilacji; nie uruchamia backendu ani nie wdraża witryny. `dev` przebudowuje obserwowane treści i przeładowuje lokalny podgląd. Uruchom je ponownie po zmianie konfiguracji budowania.

## Odczyt i ponowne wykorzystanie korpusu {#read-and-reuse-the-corpus}

Każdy dokument publiczny ma kopię lustrzaną w formacie Markdown. [Ta strona jako Markdown](/pl/docs/lumen/overview.md), [indeks dla agentów](https://omnitron.dev/llms.txt) oraz [pełny korpus publiczny](https://omnitron.dev/llms-full.txt) są generowane z tej samej projekcji publicznej co cała witryna.

Otwórz kopię Markdown obok strony HTML i porównaj nagłówki. Indeks dla agentów zawiera odnośniki do poszczególnych dokumentów. Pełny korpus łączy je w jeden plik dla klientów potrzebujących pojedynczego pobrania.

Domyślną grupą odbiorców kompilacji statycznej jest użytkownik anonimowy. Dokumenty i sekcje z ograniczeniami dostępu są odfiltrowywane przed wygenerowaniem HTML, indeksu wyszukiwania lub eksportów dla agentów. Nie umieszczaj sekretów w treściach publicznych ani we właściwościach komponentów klienckich.

## Lokalny dostęp MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Oficjalny pakiet MCP SDK udostępnia narzędzia `search_corpus`, `get_document` oraz `lumen_inspect_ast`. Ścieżki zasobów są względne wobec korpusu, na przykład `lumen://corpus/docs/intro.md`. Lokalny punkt końcowy wystawia wyłącznie projekcję anonimową: dokumenty i sekcje z ograniczeniami dostępu są nieobecne w wynikach wyszukiwania, zasobach oraz danych wyjściowych AST. Przy uruchamianiu odrzuca brakujące lub nieprawidłowe korpusy.

Proces uruchamiający jest właścicielem tej lokalnej granicy zaufania. Role przekazane przez wywołującego nie nadają dostępu. Do uwierzytelnionych wywołań na żywo przez Netron użyj adaptera Titan-Lumen. Oba adaptery współdzielą odizolowany punkt wejścia działający wyłącznie w Node `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); główny punkt wejścia AST i punkt wejścia dla przeglądarki nie importują serwerowego SDK. Komunikaty diagnostyczne trafiają na strumień stderr, a warstwa transportu zamyka dane wejściowe przekraczające limit bufora 1 MiB jeszcze przed pojawieniem się znaku nowej linii.

Wywołanie `createLumenMcpServer(corpus, identity)` tworzy samodzielną instancję `McpServer` z globalnym limitem `maxToolInputElements: 128` dla całego serwera. Gdy aplikacja posiada już własny `McpServer` (z własnymi narzędziami, zasobami i hostowym limitem `maxToolInputElements`), wywołaj `registerLumenMcp(server, corpus)` **przed** `server.connect(transport)` (wywołanie po połączeniu zgłosi wyjątek):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Każde narzędzie Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) wymusza własny rekurencyjny limit 128 elementów dla argumentów jeszcze przed ścisłą walidacją Zod, zachowując przy tym dokładny schemat JSON Schema w `tools/list` (niższy limit `maxToolInputElements` po stronie hosta nadal obowiązuje jako pierwszy; limity bajtowe transportu są konfigurowane osobno). `registerLumenMcp` rezerwuje nazwy narzędzi `search_corpus`, `get_document` i `lumen_inspect_ast`, szablon zasobu `'corpus'` oraz prefiks URI `lumen://corpus/`. W przypadku jakiegokolwiek konfliktu nazw (w tym próby rejestracji drugiego korpusu na tym samym serwerze) wycofuje wszystkie wpisy dodane podczas tego wywołania i pozostawia wcześniejsze możliwości serwera oraz procedury obsługi w stanie nienaruszonym. Aplikacja hostująca pozostaje odpowiedzialna za uwierzytelnianie, konfigurację transportu, zamykanie oraz dostarczenie jednej autoryzowanej projekcji korpusu na serwer.

## Programistyczne API korpusu i budowania {#programmatic-corpus-and-build-api}

Witryny i narzędzia osadzające Lumen bezpośrednio mogą wywoływać jego graf korpusu, bramki weryfikacyjne, statyczny generator oraz program uruchomieniowy CLI w sposób programistyczny:

| Punkt wejścia | Kluczowe eksporty |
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

### Publikacje matematyczne i alternatywne dowody {#mathematical-publications}

Klasa `CorpusGraph` może śledzić opublikowane twierdzenia matematyczne (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) w różnych wydaniach i wersjach językowych oraz ponownie obliczać uzasadnienie dowodowe za każdym razem, gdy dokument źródłowy zostanie zastąpiony lub usunięty:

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

Wykonaj zapytanie `projectCorpus(graph, { roles })` przed sprawdzeniem `getMathSupport` dla odbiorców o ograniczonym dostępie, aby wykluczone źródła nie mogły dostarczać wsparcia dowodowego; użyj `resolveMathRef(anchor, docId)`, gdy wiele wydań współdzieli tę samą kotwicę.

## Obecne ograniczenia {#current-boundaries}

CLI zapewnia działające generowanie statyczne, kontrole korpusu, eksporty publiczne, lokalny serwer MCP, eksport do PDF oraz generowanie typów identyfikatorów. Bardziej rozbudowane usługi są osobnymi integracjami: Titan-Lumen musi zostać skonfigurowany wewnątrz aplikacji, a sam komponent edytora nie tworzy usługi trwałości danych.

Metadane lokalizacji, sprawdzanie aktualności tłumaczeń oraz indeksowanie Pagefind dla poszczególnych wersji językowych są wbudowane (w tym indeksy tytułów dla konkretnych lokalizacji oraz zweryfikowana tabela segmentacji języka japońskiego, gdy obecna jest segmentacja japońska ICU), natomiast procesy tworzenia tłumaczeń, elementy interfejsu przełącznika języków oraz wersjonowanie dokumentacji pozostają integracjami na poziomie witryny. Wyszukiwanie wielojęzyczne należy walidować jawnie. Podobnie blok kodu nie jest przetestowanym programem: `codeExamplesGate` sprawdza puste przykłady najwyższego poziomu, natomiast Twoslash analizuje wyłącznie jawnie oznaczone bloki kodu. Zobacz [granice weryfikacji](./architecture.md#what-checks-prove).

## Zobacz także {#continue}

- [Architektura i weryfikacja](./architecture.md)
- [Wybór wdrożenia i przypadki użycia](./use-cases.md)
- [Porównanie inżynierskie](./comparison.md)
- [Działająca prezentacja możliwości](./showcase.md)
- [Dokumentacja tworzenia treści](./authoring.md)
- [Budowanie tej witryny](./this-site.md)
- [Dokładne publiczne eksporty pakietów](../reference/api-index.mdx)
