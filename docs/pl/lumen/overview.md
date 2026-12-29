---
id: "pl/lumen/overview"
slug: "/pl/docs/lumen/overview"
title: "Lumen — przegląd"
description: "Zbuduj statyczną witrynę dokumentacji za pomocą Lumen i wybierz pakiety potrzebne w Twojej publikacji."
locale: "pl"
canonicalId: "lumen/overview"
canonicalSha256: "ed3d95d6f8827c51"
---

# Lumen {#lumen}

Lumen to kompilator dokumentów i system publikacji platformy Omnitron. Przekształca korpus dokumentów Markdown i PDX w statyczny HTML, lokalny indeks wyszukiwania, lustrzane kopie Markdown oraz eksporty czytelne dla agentów. Typowane drzewo dokumentu i graf korpusu łączą te wyniki ze ścieżkami, nagłówkami, odwołaniami oraz metadanymi dostępu.

Wykorzystaj go do tworzenia witryny z dokumentacją produktu, inżynierskiej bazy wiedzy lub publikacji technicznej, która wymaga zarówno czytelnych stron, jak i ustrukturyzowanego ponownego użycia treści. Wyspy React dodają interaktywne przykłady tam, gdzie są przydatne. Ta strona korzysta z tego podejścia wraz z komponentami Prism; zwykły dokument pozostaje czytelny jeszcze zanim załadują się jego interaktywne kontrolki.

## Zacznij od pytania, na które szukasz odpowiedzi {#start-with-the-question-you-need-to-answer}

| Pytanie | Przeczytaj dalej |
| --- | --- |
| Co dzieje się między plikiem źródłowym a przeglądarką? | [Architektura](./architecture.md) opisuje parsowanie, weryfikację, projekcję, renderowanie oraz aktywację |
| Które elementy są gotowe od razu, a które wymagają prac po stronie aplikacji? | [Przypadki użycia](./use-cases.md) oddziela publikację statyczną od usług wymagających uwierzytelniania |
| Jak wypada w porównaniu z innymi narzędziami do dokumentacji? | [Porównanie inżynierskie](./comparison.md) analizuje renderowanie, tworzenie treści, wyszukiwanie i koszty utrzymania |
| Z czym faktycznie mogę wchodzić w interakcję? | [Prezentacja możliwości](./showcase.md) zawiera działające przykłady i wyjaśnia ich granice wykonania |
| Jak napisać stronę? | [Tworzenie treści](./authoring.md) omawia dyrektywy, typowane przykłady, zapis matematyczny oraz interaktywne środowiska (playgrounds) |

## Wybierz granicę odpowiedzialności {#choose-the-boundary}

| Pakiet | Odpowiedzialność |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Parsowanie Markdown/PDX, typowane węzły, transformacje HTML/Markdown/Typst, podświetlanie składni, obsługa wzorów matematycznych i diagramów |
| `@omnitron-dev/lumen` | Graf korpusu, bramki weryfikacyjne, generowanie statyczne oraz CLI |
| `@omnitron-dev/lumen-ui` | Układy dokumentacji, interfejs lokalnego wyszukiwania oraz współdzielony kontekst React dla selektywnie aktywowanych wysp |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Usługi dokumentowe udostępniane przez Netron w aplikacji Titan, projekcja dostępu, edycja świadoma rewizji oraz adapter HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Konwersja treści z Docusaurus oraz porównywanie tras i kotwic |

Prism dostarcza system komponentów React, tokeny projektowe oraz kontrolki badawcze i dokumentowe; Lumen odpowiada za cykl życia dokumentów i publikacji. Ich role wzajemnie się uzupełniają.

Statyczne budowanie nie wymaga serwera Titan. Dodaj Titan-Lumen dopiero wtedy, gdy aplikacja potrzebuje uwierzytelnianych usług dokumentowych. Publiczny artefakt statyczny może odczytać każdy, kto otrzyma jego pliki; kompilacje uprzywilejowane wymagają odpowiedniej granicy po stronie hostingu.

## Zbuduj witrynę dokumentacji {#build-a-document-site}

Zacznij od jednego dokumentu i jednego pliku konfiguracyjnego. Katalog źródłowy wyznacza trasy dokumentów. Przy domyślnych regułach routingu plik `docs/intro.md` staje się trasą `/docs/intro`.

:::filetree{title="Podręcznik inżynierski"}
- `docs/` — publiczne źródła dokumentów
  - `intro.md` — pierwsza strona
- `lumen.config.ts` — konfiguracja budowania
:::

Jawnie określ katalogi wejściowy i wyjściowy (`defineLumenConfig` domyślnie ustawia
`outDir` na `'dist'`, `url` na `'http://localhost:3000'`, `baseUrl` na `'/'`,
`trailingSlash` na `false`, a `theme.defaultMode` na `'dark'`):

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

Najważniejsze opcje `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `tagline`,
`url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`,
`clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`,
`labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` z opcjami `collapsed`/
`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`,
`layout`), `gates`, `renderConcurrency`, `externalSsrStyles`,
`singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` oraz
`pdf: { paperSections }`.

`build` odrzuca nieprawidłowe trasy oraz uszkodzone linki wewnętrzne przed opublikowaniem wyniku. `serve` służy do podglądu istniejącej kompilacji; nie uruchamia backendu ani nie wdraża witryny. `dev` przebudowuje obserwowane treści i odświeża lokalny podgląd. Zrestartuj je po zmianie konfiguracji budowania.

## Odczytuj i ponownie wykorzystuj korpus {#read-and-reuse-the-corpus}

Każdy publiczny dokument ma swoją lustrzaną kopię w formacie Markdown. [Ta strona jako Markdown](/pl/docs/lumen/overview.md), [indeks dla agentów](https://omnitron.dev/llms.txt) oraz [pełny korpus publiczny](https://omnitron.dev/llms-full.txt) są generowane z tej samej publicznej projekcji co witryna.

Otwórz lustrzaną kopię Markdown obok strony HTML i porównaj nagłówki. Indeks dla agentów zawiera odnośniki do poszczególnych dokumentów. Pełny korpus łączy je w całość dla klientów potrzebujących pojedynczego pliku do pobrania.

Domyślnymi odbiorcami statycznych treści są użytkownicy anonimowi. Dokumenty i sekcje z ograniczeniami dostępu są odfiltrowywane na etapie projekcji, zanim zostaną wygenerowane pliki HTML, indeks wyszukiwania lub eksporty dla agentów. Nie umieszczaj poufnych danych w treściach publicznych ani we właściwościach przekazywanych do klienta.

## Lokalny dostęp MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Oficjalne SDK MCP udostępnia narzędzia `search_corpus`, `get_document` oraz
`lumen_inspect_ast`. Ścieżki zasobów są względne wobec korpusu, na przykład
`lumen://corpus/docs/intro.md`. Lokalny punkt końcowy udostępnia wyłącznie projekcję
anonimową: dokumenty i sekcje objęte ograniczeniami nie pojawiają się w wynikach
wyszukiwania, zasobach ani w wyjściu AST. Brakujące lub nieprawidłowe korpusy są
odrzucane już podczas uruchamiania.

Proces uruchamiający jest właścicielem tej lokalnej granicy zaufania. Role przekazane
przez wywołującego nie nadają dostępu. Do uwierzytelnianych wywołań na żywo przez
Netron użyj adaptera Titan-Lumen. Oba adaptery korzystają ze wspólnego, odizolowanego
punktu wejścia przeznaczonego wyłącznie dla środowiska Node: `@omnitron-dev/lumen-ast/mcp`
(`createLumenMcpServer`, `registerLumenMcp`,
`MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); główny punkt
wejścia AST oraz punkt wejścia dla przeglądarki nie importują SDK serwerowego.
Diagnostyka trafia na strumień stderr, a warstwa transportu zamyka wejście przekraczające
limit bufora 1 MiB jeszcze przed pojawieniem się znaku nowej linii.

`createLumenMcpServer(corpus, identity)` tworzy samodzielną instancję `McpServer`
z globalnym dla serwera limitem `maxToolInputElements: 128`. Gdy aplikacja
posiada już własną instancję `McpServer` (z własnymi narzędziami, zasobami oraz
hostowym limitem `maxToolInputElements`), wywołaj `registerLumenMcp(server, corpus)` **przed**
`server.connect(transport)` (wywołanie po nawiązaniu połączenia zgłasza wyjątek):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Każde narzędzie Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) egzekwuje
własny rekurencyjny limit 128 elementów argumentów przed ścisłą walidacją Zod, zachowując
przy tym dokładny schemat JSON Schema dla `tools/list` (niższy limit
`maxToolInputElements` po stronie hosta nadal obowiązuje w pierwszej kolejności; limity
bajtowe transportu konfiguruje się osobno). `registerLumenMcp` rezerwuje nazwy narzędzi
`search_corpus`, `get_document` oraz `lumen_inspect_ast`, szablon zasobów `'corpus'`
oraz prefiks URI `lumen://corpus/`. W przypadku jakiegokolwiek konfliktu nazw (w tym
próby zarejestrowania drugiego korpusu na tym samym serwerze) wycofuje wszystkie wpisy
dodane podczas tego wywołania i pozostawia wcześniejsze możliwości serwera oraz procedury
obsługi w stanie nienaruszonym. Aplikacja hostująca pozostaje odpowiedzialna za
uwierzytelnianie, konfigurację transportu, zamykanie serwera oraz dostarczanie jednej
autoryzowanej projekcji korpusu na serwer.

## Programistyczne API korpusu i budowania {#programmatic-corpus-and-build-api}

Witryny i narzędzia osadzające Lumen bezpośrednio mogą programistycznie wywoływać jego
graf korpusu, bramki weryfikacyjne, statyczny generator oraz moduł uruchamiający CLI:

| Punkt wejścia | Kluczowe eksporty |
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

### Publikacje matematyczne i alternatywne dowody {#mathematical-publications}

`CorpusGraph` potrafi śledzić opublikowane twierdzenia matematyczne (`CorpusMathClaim`,
`CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`,
`CorpusMathSupport`) w różnych wydaniach i lokalizacjach językowych oraz przeliczać
wsparcie za każdym razem, gdy dokument źródłowy zostanie zastąpiony lub usunięty:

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

Wykonaj zapytanie `projectCorpus(graph, { roles })` przed wywołaniem `getMathSupport` dla
ograniczonej grupy odbiorców, aby wykluczone źródła nie mogły dostarczać wsparcia dowodowego;
użyj `resolveMathRef(anchor, docId)`, gdy wiele wydań współdzieli tę samą kotwicę.

## Obecne granice {#current-boundaries}

CLI oferuje działające generowanie statyczne, sprawdzanie korpusu, publiczne eksporty, lokalne MCP, eksport do PDF oraz generowane typy identyfikatorów. Bardziej rozbudowane usługi wymagają osobnych integracji: Titan-Lumen musi zostać skonfigurowany wewnątrz aplikacji, a sam komponent edytora nie tworzy usługi trwałości danych.

Metadane lokalizacji językowych, wykrywanie nieaktualnych tłumaczeń oraz indeksowanie Pagefind dla poszczególnych języków są wbudowane (w tym indeksy tytułów dla każdej lokalizacji oraz zweryfikowana tabela segmentacji japońskiej, gdy dostępna jest segmentacja japońska ICU), natomiast przepływy pracy tworzenia tłumaczeń, elementy interfejsu przełącznika języka oraz wersjonowanie dokumentacji pozostają integracjami na poziomie witryny. Wyszukiwanie wielojęzyczne należy weryfikować jawnie. Podobnie blok kodu nie jest przetestowanym programem: `codeExamplesGate` sprawdza puste przykłady najwyższego poziomu, podczas gdy Twoslash analizuje wyłącznie jawnie oznaczone bloki kodu. Zobacz [granice weryfikacji](./architecture.md#what-checks-prove).

## Zobacz też {#continue}

- [Architektura i weryfikacja](./architecture.md)
- [Wybór wdrożenia i przypadki użycia](./use-cases.md)
- [Porównanie inżynierskie](./comparison.md)
- [Działająca prezentacja możliwości](./showcase.md)
- [Dokumentacja tworzenia treści](./authoring.md)
- [Budowanie tej witryny](./this-site.md)
- [Dokładne publiczne eksporty pakietów](../reference/api-index.mdx)
