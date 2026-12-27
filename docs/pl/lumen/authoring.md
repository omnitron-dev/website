---
id: "pl/lumen/authoring"
slug: "/pl/docs/lumen/authoring"
title: "Tworzenie dokumentacji w Lumen"
description: "Napisz stronę Lumen z odnośnikami, kartami, uruchamialnymi przykładami, wzorami matematycznymi i diagramami."
locale: "pl"
canonicalId: "lumen/authoring"
canonicalSha256: "3fafe58efdbc5dbe"
---

# Tworzenie dokumentacji w Lumen {#authoring-with-lumen}

Dbaj o to, by dokument pozostał użyteczny jako statyczny HTML. Dodawaj wyspę tam, gdzie interakcja pomaga czytelnikowi przeanalizować wynik.

## Stabilne trasy i nagłówki {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Początkowy ukośnik sprawia, że `slug` staje się bezwzględną trasą w witrynie. Względny `slug` jest rozwiązywany względem katalogu dokumentu. Plik `index.md` używa trasy swojego katalogu nadrzędnego. Pole `id` nazywa dokument w korpusie i na pasku bocznym; jest ono niezależne od trasy publicznej.

Używaj jawnych identyfikatorów nagłówków, gdy inne strony lub zewnętrzni czytelnicy polegają na odnośniku. Powtarzające się automatyczne nagłówki otrzymują unikalne sufiksy liczbowe. Zduplikowane jawne identyfikatory powodują błąd.

## Jedno źródło, wielu odbiorców {#one-source-multiple-readers}

:::note{title="Zachowaj widoczność kontraktu"}
Określaj własność stanu, wymagania wstępne, zachowanie w razie błędu i czyszczenie tuż obok przykładu. Wyszukiwarka oraz eksporty dla agentów widzą to samo publiczne drzewo dokumentów.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

Otwórz sekcję **Diagram source** pod rysunkiem, aby zobaczyć jego kod źródłowy Mermaid. Jest to dokładnie ten sam kod wejściowy, który renderuje przeglądarka.

Diagramy Mermaid korzystają z prawdziwego silnika przeglądarki, w tym z układów ELK. Statyczny HTML zachowuje czytelne źródło diagramu. Klient rejestruje komponent `MermaidDiagram` i ładuje silnik, gdy wyspa staje się widoczna; nieprawidłowe diagramy wyświetlają błąd i zachowują swoje źródło. Współdzielony helper jest dostępny w `@omnitron-dev/lumen-ast/diagrams`. Do renderowania SVG wymaga on obiektu DOM przeglądarki; eksporty PDF i Markdown obecnie zachowują źródło diagramu. Etykiety zawierające znaki interpunkcyjne ujmuj w cudzysłów, na przykład `A["Infrastructure (Docker / bare-metal)"]`. Kody ucieczki Mermaid używają `#quot;` lub `#40;`, bez prefiksu HTML `&`. Na wąskich ekranach przewijaj diagram w poziomie lub rozwiń jego źródło.

## Drzewa plików {#file-trees}

Używaj wbudowanego bloku drzewa plików do prezentowania struktur katalogów. Nazwy plików umieszczaj w kodzie wbudowanym, a opisy w zwykłym Markdownie. Od wersji Lumen 0.4.8 foldery posiadające elementy podrzędne korzystają z natywnych kontrolek rozwijania dostępnych z klawiatury i domyślnie startują jako rozwinięte.

:::filetree{title="my-service/"}
- `src/` — kod źródłowy aplikacji
  - `main.ts` — punkt wejścia
  - `modules/`
    - `users.module.ts` — moduł funkcjonalny
- `package.json` — zależności i polecenia
:::

Skopiuj ten kod Markdown, aby odtworzyć drzewo:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Blok renderuje się jako statyczny HTML. Zagnieżdżone listy, nazwy plików i adnotacje pozostają czytelne w wyszukiwarce oraz eksportach Markdown i PDF; pliki nie udają odnośników. Jest to dyrektywa budowania Lumen. Komponent `ResearchEditor` z Prism zachowuje ją jako nieprzezroczyste źródło; samodzielny czytnik `ResearchDocument` zgłasza nieznaną dyrektywę zamiast renderować drzewo plików.

## Selektywne wyspy React {#selective-react-islands}

Widżet PDX deklaruje właściwości literałowe. Punkt wejścia klienta witryny rejestruje jego komponent React za pomocą `LumenShell`; współdzielone środowisko uruchomieniowe portalu aktywuje go przy zadeklarowanym wyzwalaczu.

```jsx
<ApiExplorer hydrate="load" />
```

[Eksplorator API](../reference/api-index.mdx) w tej witrynie jest działającą wyspą zasilaną wygenerowanym wykazem publicznych eksportów. Reszta dokumentu pozostaje wyrenderowana po stronie serwera i czytelna bez JavaScriptu.

Obsługiwane wyzwalacze aktywacji to `load`, `idle`, `visible` oraz `interaction`. Właściwości przekraczają ścisłą granicę JSON współdzieloną przez SSR i przeglądarkę za pośrednictwem `@omnitron-dev/lumen-ast/islands`. Nieobsługiwane wartości, cykle i zbyt duże właściwości kończą się jawnym błędem; nie są po cichu konwertowane na inne wartości. Dowolne wyrażenia w dokumencie nie są kodem aplikacji. Importuj i rejestruj komponenty aplikacji w zaufanym punkcie wejścia klienta.

## Kod źródłowy komponentu {#component-source}

Użyj komponentu `ComponentExample` z `@omnitron-dev/lumen-ui/blocks`, aby wyświetlać zaufany podgląd React obok dokładnego modułu, który go implementuje:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Wymagania dotyczące wersji"}
`ComponentExample`, jego natywna sekcja rozwijana Source oraz kontrolka Reset są dostępne od wersji Lumen 0.4.8. Izolacja błędów podglądu, progresywne podświetlanie składni oraz punkt wejścia `@omnitron-dev/lumen-ast/highlight` wymagają Lumen 0.4.9 lub nowszego.
:::

Sekcja Source korzysta z natywnego elementu rozwijanego i pozostaje czytelna przed hydracją. Przycisk Reset ponownie montuje podgląd, pozostawiając kod źródłowy otwarty; błąd renderowania po stronie klienta zostaje zamknięty w podglądzie, dzięki czemu przyciski Source i Reset pozostają dostępne. Kontrolka kopiowania zachowuje oryginalny tekst, komentarze i znaki nowej linii. [Katalog Prism](../frontend/prism/components.md) korzysta z tej samej ramki.

`CodeBlock` dodaje jasne i ciemne kolory składni, gdy jego kod źródłowy staje się widoczny. Wykorzystuje bezpieczny dla przeglądarki punkt wejścia `@omnitron-dev/lumen-ast/highlight`, który eksportuje `highlightCode` oraz literałowe typy tokenów i ładuje żądaną gramatykę języka na żądanie. Kompilator TypeScript oraz Twoslash pozostają poza paczką klienta. Nieznane języki pozostają zwykłym tekstem; nieudane pobranie gramatyki wyświetla status obok pełnego kodu źródłowego.

Od wersji 0.4.12 kolory składni są niezależne od obciążenia maszyny. Tokenizacja korzysta z deterministycznego budżetu wejściowego: maksymalnie 2 500 linii (pierwsze 400 w przypadku większych bloków), 2 048 znaków na linię oraz 131 072 znaków łącznie. Zatrzymuje się przed pierwszą linią przekraczającą budżet, pozostawiając tę linię i cały dalszy kod jako zwykły tekst. Kopiowanie zawsze zachowuje pełne oryginalne źródło oraz końce linii.

## Inspekcja wywnioskowanych typów {#inspect-inferred-types}

Blok kodu `typescript twoslash` zleca analizę rzeczywistej usłudze językowej TypeScript. Znak karetki wskazuje symbol w poprzedniej linii:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Powyższa adnotacja jest generowana podczas budowania tej witryny. Nie jest to ręcznie wpisana etykieta typu. Analiza używa spakietowanych bibliotek standardowych kompilatora w samodzielnym pliku wirtualnym; nie wykonuje kodu ani nie importuje zależności przestrzeni roboczej tej witryny.

## Dokumenty matematyczne {#mathematical-documents}

Wzory matematyczne w tekście, takie jak $E = mc^2$, oraz równania blokowe korzystają z KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Punkt wejścia klienta tej witryny importuje `@omnitron-dev/prism/components/research/styles.css`, dzięki czemu Vite publikuje współdzielony arkusz stylów matematycznych i jego czcionki wraz z pozostałymi lokalnymi zasobami. Nie jest wymagany żaden CDN z czcionkami.

Aby przygotować publikację, ustaw `pdf.paperSections` na wybrane identyfikatory dokumentów lub ścieżki źródłowe, a następnie uruchom:

```bash
lumen pdf --outDir papers
```

Polecenie zapisuje po jednym pliku PDF dla każdego wybranego dokumentu publicznego za pomocą działającego offline kompilatora Typst. Katalog wyjściowy jest wymagany; pusty wybór publiczny lub nieznany wpis w `pdf.paperSections` kończy się błędem przed kompilacją. Identyfikatory dokumentów określają nazwy plików PDF w tym katalogu; ścieżki bezwzględne oraz wyjście poza katalog są odrzucane. Nieobsługiwane polecenia matematyczne kończą się jawnym błędem. Opcja `katexMacros` dla HTML nie definiuje makr PDF; bloki diagramów zachowują swoje źródło w wynikowym pliku PDF.

Użyj polecenia `lumen types --outDir generated`, aby wyeksportować unie TypeScript zawierające identyfikatory dokumentów publicznych, trasy oraz identyfikatory obiektów matematycznych. Celowo pusty korpus tworzy unie typu `never`. Oba polecenia eksportujące odrzucają błędy parsowania i zastępują całą poprzednią generację za pośrednictwem zweryfikowanego mechanizmu publikacji Lumen. Nieudana kompilacja zachowuje poprzedni wynik. Użyj dedykowanego katalogu dla każdego eksportu, oddzielonego od katalogu wyjściowego witryny statycznej oraz jego katalogów nadrzędnych lub podrzędnych.

Skonfigurowany katalog źródłowy (domyślnie `docs`) musi istnieć. Może być pusty, w tym w witrynie posiadającej treść wyłącznie w `pagesDir`; jawnie skonfigurowany katalog stron również musi istnieć. Brakujący katalog jest traktowany jako błąd, a nie pusty korpus.

## Uruchamianie izolowanego przykładu {#run-an-isolated-example}

Ten fragment kodu JavaScript działa w dedykowanym workerze przeglądarki ze środowiskiem uruchomieniowym QuickJS pozbawionym uprawnień. Nie ma dostępu do sieci, DOM, systemu plików ani poświadczeń hosta. Edycja fragmentu zmienia wyłącznie ten lokalny przykład; nie wywołuje żadnej usługi Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Powyższy edytor uruchamia się z literałową wartością `code` pochodzącą z tego widżetu PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Uruchom początkowe wyrażenie, aby uzyskać wynik `[2, 4, 6]`. Zmień mnożnik i uruchom je ponownie. Zresetuj wyrażenie, przeładowując stronę. Przekroczenie limitu czasu lub nieprawidłowe wyrażenie pojawia się w obszarze wyniku; kolejne uruchomienie rozpoczyna nowe wykonanie.

## Czytanie szerokich treści {#reading-wide-content}

Kod, tabele, diagramy oraz lista symboli API zachowują własne natywne przewijanie. Wewnętrzne paski przewijania pozostają wąskie i pojawiają się po najechaniu kursorem lub ustawieniu fokusu klawiaturą, bez zmiany układu strony. Tryby dotykowe i wysokiego kontrastu zachowują natywną widoczność pasków. Użyj klawisza Tab, aby przejść do bloku kodu, tabeli lub diagramu, a następnie użyj strzałek do przewijania; drzewa plików korzystają z istniejących kontrolek rozwijania. Statyczny HTML pozostaje użyteczny bez JavaScriptu po stronie klienta.

W tabeli Markdown linia myślników oznacza nagłówki kolumn. Dodaj dwukropek na końcu, aby wyrównać kolumnę liczbową do prawej, lub dwukropki po obu stronach, aby ją wyśrodkować. Niniejszy podręcznik zawiera poprawkę renderera Lumen, która zachowuje te ustawienia w HTML i PDF. Jego lustrzana wersja Markdown zachowuje oryginalne wyrównanie. Tabelę możesz sprawdzić na [liście pakietów](../reference/packages.md).

## Weryfikacja wyniku {#verify-the-result}

Podczas pisania uruchamiaj `lumen check`, a następnie zbuduj witrynę i sprawdź rzeczywisty wynik. To, że parser akceptuje widżet, nie stanowi dowodu na załadowanie zarejestrowanego komponentu; przetestuj go w podglądzie produkcyjnym. Sprawdź nawigację klawiaturą, wąskie okna przeglądarki oraz oba motywy kolorystyczne.

## Programistyczne punkty wejścia AST i UI {#programmatic-ast-and-ui}

Niestandardowe narzędzia budowania, edytory oraz interaktywne wyspy mogą bezpośrednio korzystać z bazowego kompilatora AST i prymitywów UI bez wywoływania CLI w powłoce:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);
```

| Punkt wejścia | Główne eksporty |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Zobacz też {#see-also}

- [Architektura i granice weryfikacji](./architecture.md)
- [Działająca prezentacja](./showcase.md)
- [Przypadki użycia](./use-cases.md)
- [Budowanie tej witryny](./this-site.md)
