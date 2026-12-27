---
id: "pl/lumen/overview"
slug: "/pl/docs/lumen/overview"
title: "Lumen — przegląd"
description: "Zbuduj statyczną witrynę dokumentacji przy użyciu Lumen i dobierz pakiety potrzebne w Twojej publikacji."
locale: "pl"
canonicalId: "lumen/overview"
canonicalSha256: "f783a66df9128c92"
---

# Lumen {#lumen}

Lumen to kompilator dokumentów i system publikacji platformy Omnitron. Przekształca korpus dokumentów Markdown i PDX w statyczny HTML, lokalny indeks wyszukiwania, lustrzane kopie Markdown oraz eksporty czytelne dla agentów. Typowane drzewo dokumentu i graf korpusu łączą te artefakty wyjściowe ze ścieżkami routingu, nagłówkami, odwołaniami oraz metadanymi dostępu.

Sprawdza się w witrynach z dokumentacją produktową, inżynierskich bazach wiedzy oraz publikacjach technicznych wymagających zarówno czytelnych stron, jak i ustrukturyzowanego ponownego wykorzystania treści. Wyspy Reacta dodają interaktywne przykłady tam, gdzie są przydatne. Ta witryna korzysta z tego podejścia wraz z komponentami Prism; zwykły dokument pozostaje czytelny jeszcze zanim załadują się jego interaktywne kontrolki.

## Zacznij od pytania, na które szukasz odpowiedzi {#start-with-the-question-you-need-to-answer}

| Pytanie | Przeczytaj dalej |
| --- | --- |
| Co dzieje się między plikiem źródłowym a przeglądarką? | [Architektura](./architecture.md) omawia parsowanie, weryfikacje, projekcję, renderowanie i aktywację |
| Które elementy są gotowe, a które wymagają prac aplikacyjnych? | [Przypadki użycia](./use-cases.md) oddzielają publikację statyczną od uwierzytelnianych usług |
| Jak wypada na tle innych narzędzi do dokumentacji? | [Porównanie inżynierskie](./comparison.md) analizuje renderowanie, tworzenie treści, wyszukiwanie i koszty utrzymania |
| Z czym mogę faktycznie wejść w interakcję? | [Prezentacja możliwości](./showcase.md) zawiera działające przykłady i wyjaśnia ich granice wykonania |
| Jak napisać stronę? | [Tworzenie treści](./authoring.md) opisuje dyrektywy, typowane przykłady, zapis matematyczny i interaktywne piaskownice |

## Wybierz granicę systemu {#choose-the-boundary}

| Pakiet | Odpowiedzialność |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Parsowanie Markdown/PDX, typowane węzły, transformacje HTML/Markdown/Typst, podświetlanie składni oraz obsługa matematyki i diagramów |
| `@omnitron-dev/lumen` | Graf korpusu, bramki weryfikacyjne, generowanie statyczne i CLI |
| `@omnitron-dev/lumen-ui` | Układy dokumentacji, interfejs lokalnego wyszukiwania oraz współdzielony kontekst Reacta dla selektywnie aktywowanych wysp |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Usługi dokumentów udostępniane przez Netron w aplikacji Titan, projekcja dostępu, edycja świadoma rewizji oraz adapter HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Konwersja treści z Docusaurusa oraz porównywanie tras i kotwic |

Prism dostarcza system komponentów Reacta, tokeny projektowe oraz kontrolki badawcze i dokumentowe; Lumen odpowiada za cykl życia dokumentu i publikacji. Ich role wzajemnie się uzupełniają.

Budowanie statyczne nie wymaga serwera Titan. Dodaj Titan-Lumen tylko wtedy, gdy aplikacja potrzebuje uwierzytelnianych usług dokumentowych. Publiczny artefakt statyczny może odczytać każdy, kto otrzyma jego pliki; kompilacje uprzywilejowane wymagają odpowiedniej granicy hostingu.

## Zbuduj witrynę z dokumentacją {#build-a-document-site}

Zacznij od jednego dokumentu i jednego pliku konfiguracyjnego. Katalog źródłowy wyznacza trasy dokumentów. Przy domyślnych regułach routingu `docs/intro.md` staje się `/docs/intro`.

:::filetree{title="Podręcznik inżynierski"}
- `docs/` — publiczne źródła dokumentów
  - `intro.md` — pierwsza strona
- `lumen.config.ts` — konfiguracja budowania
:::

Jawnie określ katalog wejściowy i wyjściowy:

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

`build` odrzuca nieprawidłowe trasy i uszkodzone linki wewnętrzne przed opublikowaniem wyników. `serve` uruchamia podgląd istniejącej kompilacji; nie startuje backendu ani nie wdraża witryny. `dev` przebudowuje obserwowane treści i przeładowuje lokalny podgląd. Uruchom je ponownie po zmianie konfiguracji budowania.

## Odczytuj i wykorzystuj korpus ponownie {#read-and-reuse-the-corpus}

Każdy publiczny dokument ma lustrzaną kopię w formacie Markdown. [Ta strona jako Markdown](/pl/docs/lumen/overview.md), [indeks dla agentów](https://omnitron.dev/llms.txt) oraz [pełny korpus publiczny](https://omnitron.dev/llms-full.txt) powstają z tej samej projekcji publicznej co cała witryna.

Otwórz lustrzaną kopię Markdown obok strony HTML i porównaj nagłówki. Indeks dla agentów zawiera odnośniki do poszczególnych dokumentów. Pełny korpus łączy je dla klientów wymagających pobrania wszystkiego naraz.

Domyślnym odbiorcą publikacji statycznej jest użytkownik anonimowy. Zastrzeżone dokumenty i sekcje są odfiltrowywane w projekcji przed wygenerowaniem HTML, indeksu wyszukiwania czy eksportów dla agentów. Nie umieszczaj poufnych danych w treściach publicznych ani we właściwościach komponentów klienckich.

## Lokalny dostęp MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Oficjalne SDK MCP udostępnia narzędzia `search_corpus`, `get_document` oraz `lumen_inspect_ast`. Ścieżki zasobów są względne wobec korpusu, na przykład `lumen://corpus/docs/intro.md`. Lokalny punkt końcowy wystawia wyłącznie projekcję anonimową: zastrzeżone dokumenty i sekcje nie pojawiają się w wynikach wyszukiwania, zasobach ani w wyjściu AST. Brakujące lub nieprawidłowe korpusy są odrzucane przy starcie.

Proces uruchamiający jest właścicielem tej lokalnej granicy zaufania. Role przekazywane przez wywołującego nie nadają dostępu. W przypadku uwierzytelnianych wywołań na żywo przez Netron użyj adaptera Titan-Lumen. Oba adaptery współdzielą odizolowany kontrakt `lumen-ast/mcp` przeznaczony wyłącznie dla Node; główny punkt wejścia AST ani punkt wejścia dla przeglądarki nie importują serwerowego SDK. Komunikaty diagnostyczne trafiają na stderr, a warstwa transportu zamyka strumień wejściowy przekraczający limit bufora 1 MiB jeszcze przed pojawieniem się znaku nowej linii.

## Obecne granice możliwości {#current-boundaries}

CLI oferuje działające generowanie statyczne, weryfikacje korpusu, eksporty publiczne, lokalne MCP, eksport do PDF oraz generowane typy identyfikatorów. Bardziej zaawansowane usługi stanowią osobne integracje: Titan-Lumen trzeba skonfigurować wewnątrz aplikacji, a sam komponent edytora nie tworzy usługi utrwalania danych.

Metadane lokalizacji, sprawdzanie aktualności tłumaczeń oraz indeksowanie Pagefind dla poszczególnych języków są wbudowane (w tym indeksy tytułów dla każdego języka oraz zweryfikowana tabela segmentacji japońskiej, gdy dostępna jest segmentacja japońska ICU), natomiast przepływy pracy tworzenia tłumaczeń, interfejs przełącznika języków oraz wersjonowanie dokumentacji pozostają integracjami na poziomie witryny. Wyszukiwanie wielojęzyczne należy walidować jawnie. Podobnie blok kodu nie jest przetestowanym programem: `codeExamplesGate` wyłapuje puste przykłady najwyższego poziomu, podczas gdy Twoslash analizuje wyłącznie bloki jawnie oznaczone. Zobacz [granice weryfikacji](./architecture.md#what-checks-prove).

## Zobacz także {#continue}

- [Architektura i weryfikacja](./architecture.md)
- [Wybory wdrożeniowe i przypadki użycia](./use-cases.md)
- [Porównanie inżynierskie](./comparison.md)
- [Działająca prezentacja](./showcase.md)
- [Dokumentacja tworzenia treści](./authoring.md)
- [Budowanie tej witryny](./this-site.md)
- [Dokładne eksporty publiczne pakietów](../reference/api-index.mdx)
