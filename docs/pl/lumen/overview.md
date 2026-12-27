---
id: "pl/lumen/overview"
slug: "/pl/docs/lumen/overview"
title: "Lumen — przegląd"
description: "Zbuduj statyczną witrynę dokumentacji za pomocą Lumen i dobierz pakiety potrzebne Twojej publikacji."
locale: "pl"
canonicalId: "lumen/overview"
canonicalSha256: "2a668bedba040ff5"
---

# Lumen {#lumen}

Lumen to kompilator dokumentów i system publikacji platformy Omnitron. Przekształca korpus dokumentów Markdown i PDX w statyczny HTML, lokalny indeks wyszukiwania, lustrzane kopie Markdown oraz eksporty przystosowane do odczytu przez agentów. Typowane drzewo dokumentu i graf korpusu łączą te dane wyjściowe z trasami, nagłówkami, odniesieniami i metadanymi dostępu.

Używaj go do tworzenia witryn z dokumentacją produktu, inżynierskich baz wiedzy lub publikacji technicznych wymagających zarówno czytelnych stron, jak i ustrukturyzowanego ponownego wykorzystania treści. Wyspy React dodają interaktywne przykłady tam, gdzie są przydatne. Ta witryna korzysta z tego podejścia wraz z komponentami Prism; zwykły dokument pozostaje czytelny jeszcze zanim załadują się jego kontrolki interaktywne.

## Zacznij od pytania, na które szukasz odpowiedzi {#start-with-the-question-you-need-to-answer}

| Pytanie | Co przeczytać dalej |
| --- | --- |
| Co dzieje się między plikiem źródłowym a przeglądarką? | [Architektura](./architecture.md) omawia parsowanie, weryfikację, projekcję, renderowanie i aktywację |
| Które elementy są gotowe, a które wymagają pracy w samej aplikacji? | [Przypadki użycia](./use-cases.md) oddziela publikację statyczną od uwierzytelnianych usług |
| Jak wypada na tle innych narzędzi do dokumentacji? | [Porównanie inżynierskie](./comparison.md) analizuje renderowanie, tworzenie treści, wyszukiwanie i koszty utrzymania |
| Z czym mogę faktycznie wejść w interakcję? | [Prezentacja możliwości](./showcase.md) zawiera działające przykłady i wyjaśnia ich granice wykonania |
| Jak napisać stronę? | [Tworzenie treści](./authoring.md) opisuje dyrektywy, typowane przykłady, zapis matematyczny i playgroundy |

## Dobierz granicę odpowiedzialności {#choose-the-boundary}

| Pakiet | Odpowiedzialność |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Parsowanie Markdown/PDX, typowane węzły, transformacje HTML/Markdown/Typst, podświetlanie składni oraz obsługa matematyki i diagramów |
| `@omnitron-dev/lumen` | Graf korpusu, bramki weryfikacyjne, generowanie statyczne i CLI |
| `@omnitron-dev/lumen-ui` | Układy dokumentacji, interfejs lokalnego wyszukiwania oraz współdzielony kontekst React dla selektywnie aktywowanych wysp |
| `@omnitron-dev/titan-lumen` | Usługi dokumentowe wystawiane przez Netron w aplikacji Titan, projekcja dostępu, edycja świadoma rewizji oraz adapter HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Konwersja treści z Docusaurus oraz porównywanie tras i kotwic |

Prism dostarcza system komponentów React, tokeny projektowe oraz kontrolki badawczo-dokumentacyjne; Lumen odpowiada za cykl życia dokumentów i publikacji. Ich role wzajemnie się uzupełniają.

Statyczna kompilacja nie wymaga serwera Titan. Dodaj Titan-Lumen tylko wtedy, gdy aplikacja potrzebuje uwierzytelnianych usług dokumentowych. Publiczny artefakt statyczny może odczytać każdy, kto otrzyma jego pliki; kompilacje o podwyższonych uprawnieniach wymagają odpowiedniej granicy hostingu.

## Zbuduj witrynę z dokumentacją {#build-a-document-site}

Zacznij od jednego dokumentu i jednego pliku konfiguracyjnego. Katalog źródłowy wyznacza trasy dokumentów. Przy domyślnych regułach trasowania plik `docs/intro.md` staje się trasą `/docs/intro`.

:::filetree{title="Podręcznik inżynierski"}
- `docs/` — publiczne źródła dokumentów
  - `intro.md` — pierwsza strona
- `lumen.config.ts` — konfiguracja kompilacji
:::

Określ jawnie katalogi wejściowy i wyjściowy:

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

Polecenie `build` odrzuca nieprawidłowe trasy i uszkodzone odnośniki wewnętrzne przed opublikowaniem wyniku. `serve` służy do podglądu istniejącej kompilacji; nie uruchamia backendu ani nie wdraża witryny. `dev` przebudowuje obserwowane treści i przeładowuje lokalny podgląd. Uruchom je ponownie po zmianie konfiguracji kompilacji.

## Odczytuj i ponownie wykorzystuj korpus {#read-and-reuse-the-corpus}

Każdy publiczny dokument ma lustrzaną kopię w Markdown. [Ta strona jako Markdown](/pl/docs/lumen/overview.md), [indeks dla agentów](https://omnitron.dev/llms.txt) oraz [pełny korpus publiczny](https://omnitron.dev/llms-full.txt) powstają z tej samej publicznej projekcji co sama witryna.

Otwórz lustrzaną kopię Markdown obok strony HTML i porównaj nagłówki. Indeks dla agentów zawiera odnośniki do poszczególnych dokumentów. Pełny korpus łączy je w całość dla klientów potrzebujących pojedynczego pobrania.

Domyślnym odbiorcą statycznej publikacji jest użytkownik anonimowy. Dokumenty i sekcje z ograniczeniami dostępu są usuwane w ramach projekcji jeszcze przed wygenerowaniem kodu HTML, indeksu wyszukiwania czy eksportów dla agentów. Nie umieszczaj sekretów w treściach publicznych ani w propsach po stronie klienta.

## Lokalny dostęp MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Oficjalne SDK MCP udostępnia narzędzia `search_corpus`, `get_document` oraz `lumen_inspect_ast`. Ścieżki zasobów są względne względem korpusu, na przykład `lumen://corpus/docs/intro.md`. Lokalny punkt końcowy wystawia wyłącznie projekcję anonimową: dokumenty i sekcje z ograniczeniami dostępu są nieobecne w wynikach wyszukiwania, zasobach i danych wyjściowych AST. Brakujące lub nieprawidłowe korpusy są odrzucane już przy starcie.

Proces uruchamiający jest właścicielem tej lokalnej granicy zaufania. Role przekazywane przez wywołującego nie nadają dostępu. Do uwierzytelnianych wywołań na żywo przez Netron użyj adaptera Titan-Lumen. Oba adaptery współdzielą odizolowany, przeznaczony wyłącznie dla Node kontrakt `lumen-ast/mcp`; główny punkt wejścia AST oraz punkt wejścia dla przeglądarki nie importują serwerowego SDK. Diagnostyka trafia na stderr, a warstwa transportowa zamyka dane wejściowe przekraczające limit bufora 1 MiB jeszcze przed pojawieniem się znaku nowej linii.

## Obecne granice systemu {#current-boundaries}

CLI oferuje działające generowanie statyczne, weryfikację korpusu, eksporty publiczne, lokalne MCP, eksport do PDF oraz generowanie typów identyfikatorów. Bardziej rozbudowane usługi są osobnymi integracjami: Titan-Lumen musi zostać skonfigurowany wewnątrz aplikacji, a sam komponent edytora nie tworzy usługi persystencji.

Istnieją metadane języka oraz mechanizmy wykrywania nieaktualnych tłumaczeń, jednak Lumen nie zapewnia kompletnego przepływu pracy do trasowania wersji językowych, zarządzania tłumaczeniami ani wersjonowania dokumentacji. Obecny kreator Pagefind oznacza dane wejściowe do indeksowania skonfigurowanym domyślnym językiem. Wielojęzyczne wyszukiwanie należy zweryfikować osobno. Podobnie blok kodu nie jest przetestowanym programem: `codeExamplesGate` sprawdza puste przykłady najwyższego poziomu, natomiast Twoslash analizuje wyłącznie jawnie oznaczone bloki kodu. Zobacz [granice weryfikacji](./architecture.md#what-checks-prove).

## Zobacz także {#continue}

- [Architektura i weryfikacja](./architecture.md)
- [Wybory wdrożeniowe i przypadki użycia](./use-cases.md)
- [Porównanie inżynierskie](./comparison.md)
- [Działająca prezentacja możliwości](./showcase.md)
- [Dokumentacja tworzenia treści](./authoring.md)
- [Kompilacja tej witryny](./this-site.md)
- [Dokładne publiczne eksporty pakietów](../reference/api-index.mdx)
