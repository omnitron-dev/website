---
id: "pl/lumen/overview"
slug: "/pl/docs/lumen/overview"
title: "Lumen — przegląd"
description: "Zbuduj statyczną witrynę dokumentacji za pomocą Lumen i wybierz pakiety potrzebne Twojej publikacji."
locale: "pl"
canonicalId: "lumen/overview"
canonicalSha256: "6732b9450f372445"
---

# Lumen {#lumen}

Lumen to kompilator dokumentów i system publikacji platformy Omnitron. Przekształca korpus dokumentów Markdown i PDX w statyczny HTML, lokalny indeks wyszukiwania, lustrzane kopie Markdown oraz eksporty czytelne dla agentów. Typowane drzewo dokumentu i graf korpusu łączą te artefakty wyjściowe ze ścieżkami, nagłówkami, odwołaniami oraz metadanymi dostępu.

Użyj go do budowy witryny dokumentacji produktu, inżynierskiej bazy wiedzy lub publikacji technicznej wymagającej zarówno czytelnych stron, jak i ustrukturyzowanego ponownego wykorzystania treści. Wyspy Reacta dodają interaktywne przykłady tam, gdzie są przydatne. Niniejsza witryna korzysta z tego podejścia wraz z komponentami Prism; zwykły dokument pozostaje czytelny jeszcze przed załadowaniem interaktywnych kontrolek.

## Zacznij od pytania, na które szukasz odpowiedzi {#start-with-the-question-you-need-to-answer}

| Pytanie | Przeczytaj dalej |
| --- | --- |
| Co dzieje się między plikiem źródłowym a przeglądarką? | [Architektura](./architecture.md) opisuje parsowanie, weryfikacje, projekcję, renderowanie i aktywację |
| Które elementy są gotowe, a które wymagają prac po stronie aplikacji? | [Przypadki użycia](./use-cases.md) oddzielają publikację statyczną od uwierzytelnianych usług |
| Jak wypada na tle innych narzędzi do dokumentacji? | [Porównanie inżynierskie](./comparison.md) analizuje renderowanie, tworzenie treści, wyszukiwanie i koszty utrzymania |
| Z czym faktycznie można wchodzić w interakcję? | [Prezentacja możliwości](./showcase.md) zawiera działające przykłady i wyjaśnia granice ich wykonania |
| Jak napisać stronę? | [Tworzenie treści](./authoring.md) omawia dyrektywy, typowane przykłady, matematykę i środowiska interaktywne |

## Wybierz granice odpowiedzialności {#choose-the-boundary}

| Pakiet | Odpowiedzialność |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Parsowanie Markdown/PDX, typowane węzły, transformacje HTML/Markdown/Typst, podświetlanie składni oraz obsługa matematyki i diagramów |
| `@omnitron-dev/lumen` | Graf korpusu, bramki weryfikacyjne, generowanie statyczne i CLI |
| `@omnitron-dev/lumen-ui` | Układy dokumentacji, interfejs lokalnego wyszukiwania oraz współdzielony kontekst Reacta dla selektywnie aktywowanych wysp |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Usługi dokumentowe wystawiane przez Netron w aplikacji Titan, projekcja dostępu, edycja świadoma rewizji oraz adapter HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Konwersja treści z Docusaurusa oraz porównywanie tras i kotwic |

Prism dostarcza system komponentów Reacta, tokeny projektowe oraz kontrolki badawcze i dokumentowe; Lumen odpowiada za cykl życia dokumentów i publikacji. Ich role wzajemnie się uzupełniają.

Budowanie statyczne nie wymaga serwera Titan. Dodaj Titan-Lumen dopiero wtedy, gdy aplikacja potrzebuje uwierzytelnianych usług dokumentowych. Publiczny artefakt statyczny może odczytać każdy, kto otrzyma jego pliki; kompilacje uprzywilejowane wymagają odpowiedniej granicy po stronie hostingu.

## Zbuduj witrynę dokumentacji {#build-a-document-site}

Zacznij od jednego dokumentu i jednego pliku konfiguracyjnego. Katalog źródłowy wyznacza trasy dokumentów. Przy domyślnych regułach trasowania plik `docs/intro.md` staje się trasą `/docs/intro`.

:::filetree{title="Podręcznik inżynierski"}
- `docs/` — publiczne źródła dokumentów
  - `intro.md` — pierwsza strona
- `lumen.config.ts` — konfiguracja budowania
:::

Jawnie określ katalogi wejściowy i wyjściowy (`defineLumenConfig` domyślnie ustawia `outDir` na `'dist'`, `url` na `'http://localhost:3000'`, `baseUrl` na `'/'`, `trailingSlash` na `false`, a `theme.defaultMode` na `'dark'`):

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

Kluczowe opcje pliku `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `titleTemplate` (format karty przeglądarki zawierający jeden znacznik `{title}` i co najwyżej jeden `{site}`, np. `'{title} · {site}'`, bez zmiany `<h1>`, `og:title` ani lustrzanych kopii Markdown), `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` z `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `llmsFull` (domyślnie `{ mode: 'single' }` lub `{ mode: 'split', maxBytes }`, aby wygenerować osobny dla każdego języka katalog `llms-full.txt` z ograniczonymi objętościowo częściami `llms-full/<locale>/NNNN.txt`), `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` oraz `pdf: { paperSections }`.

`build` odrzuca nieprawidłowe trasy oraz uszkodzone linki wewnętrzne przed opublikowaniem wyników. `serve` udostępnia podgląd istniejącej kompilacji; nie uruchamia backendu ani nie wdraża witryny. `dev` przebudowuje obserwowane treści i odświeża lokalny podgląd. Uruchom go ponownie po zmianie konfiguracji budowania.

## Czytanie i ponowne wykorzystanie korpusu {#read-and-reuse-the-corpus}

Każdy dokument publiczny ma swoją lustrzaną kopię Markdown. [Ta strona jako Markdown](/pl/docs/lumen/overview.md), [indeks dla agentów](https://omnitron.dev/llms.txt) oraz [kompletny korpus publiczny](https://omnitron.dev/llms-full.txt) powstają z tej samej projekcji publicznej co cała witryna.

Otwórz lustrzaną kopię Markdown obok strony HTML i porównaj nagłówki. Indeks dla agentów odsyła do poszczególnych dokumentów (oraz do katalogu `llms-full.txt`, gdy włączony jest tryb dzielony). Domyślnie `llms-full.txt` łączy wszystkie widoczne dokumenty w jednym pliku; przy ustawieniu `llmsFull: { mode: 'split', maxBytes }` plik `llms-full.txt` staje się osobnym dla każdego języka katalogiem Markdown prowadzącym do ograniczonych rozmiarowo części `llms-full/<locale>/0001.txt`, przy zachowaniu każdego dokumentu w całości.

Domyślnym odbiorcą statycznej wersji jest użytkownik anonimowy. Dokumenty i sekcje z ograniczeniami dostępu są usuwane na etapie projekcji, zanim zostaną wygenerowane pliki HTML, indeks wyszukiwania lub eksporty dla agentów. Nie umieszczaj poufnych danych w treściach publicznych ani we właściwościach komponentów klienckich.

## Lokalny dostęp MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Oficjalne SDK MCP udostępnia narzędzia `search_corpus`, `get_document` oraz `lumen_inspect_ast`. Ścieżki zasobów są względne względem korpusu, na przykład `lumen://corpus/docs/intro.md`. Lokalny punkt końcowy wystawia wyłącznie projekcję anonimową: dokumenty i sekcje o ograniczonym dostępie nie pojawiają się w wynikach wyszukiwania, zasobach ani w wyjściu AST. Brakujące lub nieprawidłowe korpusy są odrzucane przy starcie.

Proces uruchamiający jest właścicielem tej lokalnej granicy zaufania. Role przekazywane przez wywołującego nie nadają dostępu. Do uwierzytelnianych wywołań na żywo przez Netron użyj adaptera Titan-Lumen. Oba adaptery współdzielą odizolowany punkt wejścia wyłącznie dla środowiska Node `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); główny punkt wejścia AST ani punkt wejścia dla przeglądarki nie importują serwerowego SDK. Komunikaty diagnostyczne trafiają na stderr, a warstwa transportowa zamyka wejście przekraczające limit bufora 1 MiB jeszcze przed pojawieniem się znaku nowej linii.

`createLumenMcpServer(corpus, identity)` tworzy samodzielną instancję `McpServer` z globalnym limitem serwera `maxToolInputElements: 128`. Gdy aplikacja posiada już własny obiekt `McpServer` (z własnymi narzędziami, zasobami oraz wartością `maxToolInputElements` po stronie hosta), wywołaj `registerLumenMcp(server, corpus)` **przed** `server.connect(transport)` (wywołanie po nawiązaniu połączenia zgłosi wyjątek):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Każde narzędzie Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) wymusza własny rekurencyjny limit 128 elementów w argumentach jeszcze przed ścisłą walidacją Zod, zachowując przy tym dokładny schemat JSON Schema dla `tools/list` (niższy limit `maxToolInputElements` po stronie hosta nadal ma pierwszeństwo; limity bajtowe transportu konfiguruje się osobno). `registerLumenMcp` rezerwuje nazwy narzędzi `search_corpus`, `get_document` i `lumen_inspect_ast`, szablon zasobów `'corpus'` oraz prefiks URI `lumen://corpus/`. W przypadku jakiegokolwiek konfliktu nazw (w tym próby rejestracji drugiego korpusu na tym samym serwerze) wycofuje wszystkie wpisy dodane podczas tego wywołania i pozostawia wcześniejsze możliwości oraz procedury obsługi serwera nienaruszone. Aplikacja hosta pozostaje odpowiedzialna za uwierzytelnianie, konfigurację transportu, zamykanie serwera oraz dostarczenie jednej autoryzowanej projekcji korpusu na serwer.

## Programowe API korpusu i budowania {#programmatic-corpus-and-build-api}

Witryny i narzędzia osadzające Lumen bezpośrednio mogą wywoływać jego graf korpusu, bramki weryfikacyjne, statyczny generator oraz moduł uruchomieniowy CLI w sposób programowy:

| Punkt wejścia | Kluczowe eksporty |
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

### Publikacje matematyczne i alternatywy dowodów {#mathematical-publications}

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

Wywołaj `projectCorpus(graph, { roles })` przed sprawdzeniem `getMathSupport` dla odbiorców z ograniczonym dostępem, aby wykluczone źródła nie mogły dostarczać wsparcia dowodowego; użyj `resolveMathRef(anchor, docId)`, gdy wiele wydań współdzieli tę samą kotwicę.

## Obecne granice {#current-boundaries}

Interfejs CLI obsługuje już statyczne generowanie, weryfikację korpusu, eksporty publiczne, lokalne MCP, eksport do PDF oraz generowane typy identyfikatorów. Bardziej zaawansowane usługi stanowią osobne integracje: Titan-Lumen musi zostać skonfigurowany wewnątrz aplikacji, a sam komponent edytora nie tworzy usługi persystencji.

Metadane lokalizacji, sprawdzanie nieaktualności tłumaczeń oraz indeksowanie Pagefind dla poszczególnych języków są wbudowane (w tym indeksy tytułów dla każdego języka i zweryfikowana tabela segmentacji japońskiej, gdy obecna jest japońska segmentacja ICU), natomiast przepływy tworzenia tłumaczeń, elementy interfejsu przełącznika języków oraz wersjonowanie dokumentacji pozostają integracjami na poziomie witryny. Wyszukiwanie wielojęzyczne należy walidować jawnie. Podobnie blok kodu nie jest przetestowanym programem: `codeExamplesGate` wykrywa puste przykłady najwyższego poziomu, a Twoslash analizuje wyłącznie jawnie oznaczone bloki. Zobacz [granice weryfikacji](./architecture.md#what-checks-prove).

## Zobacz także {#continue}

- [Architektura i weryfikacja](./architecture.md)
- [Wybory wdrożeniowe i przypadki użycia](./use-cases.md)
- [Porównanie inżynierskie](./comparison.md)
- [Działająca prezentacja możliwości](./showcase.md)
- [Dokumentacja tworzenia treści](./authoring.md)
- [Budowanie niniejszej witryny](./this-site.md)
- [Dokładne publiczne eksporty pakietów](../reference/api-index.mdx)
