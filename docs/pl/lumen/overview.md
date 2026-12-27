---
id: "pl/lumen/overview"
slug: "/pl/docs/lumen/overview"
title: "Lumen — przegląd"
description: "Zbuduj statyczną witrynę dokumentacji za pomocą Lumen i dobierz pakiety potrzebne Twojej publikacji."
locale: "pl"
canonicalId: "lumen/overview"
canonicalSha256: "b495f1ddf145d77c"
---

# Lumen {#lumen}

Lumen to kompilator dokumentów i system publikacji platformy Omnitron. Przekształca korpus dokumentów Markdown i PDX w statyczny kod HTML, lokalny indeks wyszukiwania, lustrzane kopie Markdown oraz eksporty czytelne dla agentów. Typowane drzewo dokumentu i graf korpusu łączą te artefakty wyjściowe ze ścieżkami, nagłówkami, odnośnikami oraz metadanymi dostępu.

Możesz używać go do tworzenia witryny dokumentacji produktu, inżynierskiej bazy wiedzy lub publikacji technicznej wymagającej zarówno czytelnych stron, jak i ustrukturyzowanego ponownego wykorzystania treści. Wyspy React dodają interaktywne przykłady tam, gdzie są przydatne. Ta witryna wykorzystuje to podejście z komponentami Prism; zwykły dokument pozostaje czytelny jeszcze przed załadowaniem kontrolek interaktywnych.

## Zacznij od pytania, na które szukasz odpowiedzi {#start-with-the-question-you-need-to-answer}

| Pytanie | Przeczytaj dalej |
| --- | --- |
| Co dzieje się między plikiem źródłowym a przeglądarką? | [Architektura](./architecture.md) omawia parsowanie, weryfikację, projekcję, renderowanie i aktywację |
| Które elementy są gotowe od razu, a które wymagają pracy po stronie aplikacji? | [Przypadki użycia](./use-cases.md) oddziela publikację statyczną od uwierzytelnionych usług |
| Jak wypada na tle innych narzędzi do dokumentacji? | [Porównanie inżynierskie](./comparison.md) analizuje renderowanie, tworzenie treści, wyszukiwanie i koszty utrzymania |
| Z czym faktycznie mogę wchodzić w interakcję? | [Prezentacja możliwości](./showcase.md) zawiera działające przykłady i wyjaśnia ich granice wykonania |
| Jak napisać stronę? | [Tworzenie treści](./authoring.md) opisuje dyrektywy, typowane przykłady, zapis matematyczny i środowiska testowe |

## Wybierz granicę architektury {#choose-the-boundary}

| Pakiet | Odpowiedzialność |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Parsowanie Markdown/PDX, typowane węzły, transformacje do HTML/Markdown/Typst, podświetlanie składni oraz obsługa matematyki i diagramów |
| `@omnitron-dev/lumen` | Graf korpusu, bramki weryfikacyjne, generowanie statyczne i CLI |
| `@omnitron-dev/lumen-ui` | Układy dokumentacji, interfejs lokalnego wyszukiwania oraz współdzielony kontekst React dla selektywnie aktywowanych wysp |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Usługi dokumentów udostępniane przez Netron w aplikacji Titan, projekcja dostępu, edycja świadoma rewizji oraz adapter HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Konwersja treści z Docusaurus oraz porównywanie tras i kotwic |

Prism dostarcza system komponentów React, tokeny projektowe oraz kontrolki badawcze i dokumentowe; Lumen zapewnia cykl życia dokumentu i publikacji. Ich role wzajemnie się uzupełniają.

Kompilacja statyczna nie wymaga serwera Titan. Dodaj Titan-Lumen tylko wtedy, gdy aplikacja potrzebuje uwierzytelnionych usług dokumentowych. Publiczny artefakt statyczny może odczytać każdy, kto otrzyma jego pliki; kompilacje uprzywilejowane wymagają odpowiedniej granicy hostingu.

## Zbuduj witrynę dokumentacji {#build-a-document-site}

Zacznij od jednego dokumentu i jednego pliku konfiguracyjnego. Katalog źródłowy wyznacza trasy dokumentów. Przy domyślnych regułach trasowania plik `docs/intro.md` staje się ścieżką `/docs/intro`.

:::filetree{title="Podręcznik inżynierski"}
- `docs/` — publiczne źródła dokumentów
  - `intro.md` — pierwsza strona
- `lumen.config.ts` — konfiguracja kompilacji
:::

Jawnie określ katalogi wejściowy i wyjściowy:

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

`build` odrzuca nieprawidłowe trasy i uszkodzone linki wewnętrzne przed opublikowaniem wyników. `serve` uruchamia podgląd istniejącej kompilacji; nie uruchamia backendu ani nie wdraża witryny. `dev` przebudowuje obserwowane treści i przeładowuje lokalny podgląd. Uruchom go ponownie po zmianie konfiguracji kompilacji.

## Czytaj i ponownie wykorzystuj korpus {#read-and-reuse-the-corpus}

Każdy dokument publiczny ma swoją lustrzaną kopię w Markdown. [Ta strona jako Markdown](/pl/docs/lumen/overview.md), [indeks dla agentów](https://omnitron.dev/llms.txt) oraz [pełny korpus publiczny](https://omnitron.dev/llms-full.txt) powstają z tej samej publicznej projekcji co sama witryna.

Otwórz kopię Markdown obok strony HTML i porównaj nagłówki. Indeks dla agentów prowadzi do poszczególnych dokumentów. Pełny korpus łączy je w jeden plik dla klientów potrzebujących pojedynczego pobrania.

Domyślnym odbiorcą statycznym jest użytkownik anonimowy. Dokumenty i sekcje z ograniczeniami dostępu są usuwane na etapie projekcji przed wygenerowaniem kodu HTML, indeksu wyszukiwania lub eksportów dla agentów. Nie umieszczaj poufnych danych w treściach publicznych ani we właściwościach (props) przekazywanych do klienta.

## Lokalny dostęp MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Oficjalne SDK MCP obsługuje narzędzia `search_corpus`, `get_document` oraz `lumen_inspect_ast`. Ścieżki zasobów są względne wobec korpusu, na przykład `lumen://corpus/docs/intro.md`. Lokalny punkt końcowy udostępnia wyłącznie projekcję anonimową: dokumenty i sekcje z ograniczeniami dostępu są nieobecne w wynikach wyszukiwania, zasobach oraz danych wyjściowych AST. Brakujące lub nieprawidłowe korpusy są odrzucane przy starcie.

Proces uruchamiający jest właścicielem tej lokalnej granicy zaufania. Role przekazywane przez wywołującego nie nadają dostępu. Do uwierzytelnionych wywołań na żywo przez Netron użyj adaptera Titan-Lumen. Oba adaptery współdzielą odizolowany punkt wejścia `@omnitron-dev/lumen-ast/mcp` przeznaczony wyłącznie dla Node (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); główny punkt wejścia AST ani punkt wejścia dla przeglądarki nie importują SDK serwera. Diagnostyka trafia na stderr, a warstwa transportu zamyka wejście przekraczające limit bufora 1 MiB jeszcze przed pojawieniem się znaku nowej linii.

## Programowe API korpusu i kompilacji {#programmatic-corpus-and-build-api}

Witryny i narzędzia osadzające Lumen bezpośrednio mogą wywoływać jego graf korpusu, bramki weryfikacyjne, statyczny generator oraz runner CLI programowo:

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

## Obecne granice możliwości {#current-boundaries}

CLI oferuje działające generowanie statyczne, sprawdzanie korpusu, eksporty publiczne, lokalny serwer MCP, eksport do PDF oraz generowane typy identyfikatorów. Bardziej rozbudowane usługi stanowią osobne integracje: Titan-Lumen musi zostać skonfigurowany wewnątrz aplikacji, a sam komponent edytora nie tworzy usługi persystencji.

Metadane ustawień regionalnych (locale), sprawdzanie nieaktualności tłumaczeń oraz indeksowanie Pagefind dla poszczególnych języków są wbudowane (w tym indeksy tytułów dla każdego języka oraz zweryfikowana tabela segmentacji języka japońskiego, gdy dostępna jest segmentacja japońska ICU), natomiast przepływy pracy tworzenia tłumaczeń, elementy interfejsu przełącznika języka oraz wersjonowanie dokumentacji pozostają integracjami na poziomie witryny. Jawnie waliduj wyszukiwanie wielojęzyczne. Podobnie blok kodu nie jest przetestowanym programem: `codeExamplesGate` wykrywa puste przykłady najwyższego poziomu, podczas gdy Twoslash analizuje wyłącznie jawnie oznaczone bloki. Zobacz [granice weryfikacji](./architecture.md#what-checks-prove).

## Zobacz także {#continue}

- [Architektura i weryfikacja](./architecture.md)
- [Opcje wdrożenia i przypadki użycia](./use-cases.md)
- [Porównanie inżynierskie](./comparison.md)
- [Działająca prezentacja](./showcase.md)
- [Dokumentacja tworzenia treści](./authoring.md)
- [Kompilacja tej witryny](./this-site.md)
- [Dokładne publiczne eksporty pakietów](../reference/api-index.mdx)
