---
id: "pl/lumen/authoring"
slug: "/pl/docs/lumen/authoring"
title: "Tworzenie dokumentacji w Lumen"
description: "Napisz stronę Lumen z odnośnikami, kartami, uruchamialnymi przykładami, wzorami matematycznymi oraz diagramami."
locale: "pl"
canonicalId: "lumen/authoring"
canonicalSha256: "335686912b764c63"
---

# Tworzenie dokumentacji w Lumen {#authoring-with-lumen}

Dbaj o to, aby dokument był użyteczny już jako statyczny HTML. Wyspę dodawaj tam, gdzie interaktywność pomaga czytelnikowi przeanalizować wynik.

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

Wiodący ukośnik sprawia, że `slug` staje się bezwzględną trasą witryny. Względny `slug` jest rozwiązywany względem katalogu dokumentu. Plik `index.md` korzysta ze swojej trasy nadrzędnej. Pole `id` nazywa dokument w korpusie i pasku bocznym; jest ono niezależne od publicznej trasy.

Stosuj jawne identyfikatory nagłówków, gdy inne strony lub zewnętrzni odbiorcy polegają na danym odnośniku. Powtarzające się automatyczne nagłówki otrzymują unikatowe przyrostki liczbowe. Zduplikowane jawne identyfikatory powodują błąd.

## Jedno źródło, wielu odbiorców {#one-source-multiple-readers}

:::note{title="Dbaj o widoczność kontraktu"}
Określaj własność stanu, wymagania wstępne, zachowanie w przypadku błędów oraz sprzątanie bezpośrednio obok przykładu. Wyszukiwarka i eksporty dla agentów widzą to samo publiczne drzewo dokumentów.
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

Otwórz **Diagram source** poniżej rysunku, aby zobaczyć jego źródło Mermaid. Jest to dokładnie ten sam kod wejściowy, który renderuje przeglądarka.

Diagramy Mermaid korzystają z rzeczywistego silnika przeglądarki, w tym z układów ELK. Statyczny HTML zachowuje czytelne źródło diagramu. Klient rejestruje `MermaidDiagram` i ładuje silnik, gdy wyspa staje się widoczna; niepoprawne diagramy wyświetlają komunikat o błędzie i zachowują swoje źródło. Współdzielony helper jest dostępny w `@omnitron-dev/lumen-ast/diagrams`. Wymaga on modelu DOM przeglądarki do renderowania SVG; eksporty PDF i Markdown zachowują obecnie źródło diagramu. Etykiety zawierające znaki interpunkcyjne ujmuj w cudzysłów, na przykład `A["Infrastructure (Docker / bare-metal)"]`. Sekwencje ucieczki Mermaid używają `#quot;` lub `#40;`, bez prefiksu HTML `&`. Na wąskich ekranach przewijaj diagram w poziomie lub rozwiń jego źródło.

## Drzewa plików {#file-trees}

Do prezentacji struktury katalogów używaj wbudowanego bloku drzewa plików. Nazwy plików zapisuj w kodzie śródliniowym, a opisy w zwykłym Markdownie. Od wersji Lumen 0.4.8 foldery zawierające elementy podrzędne używają natywnych kontrolek rozwijania dostępnych z klawiatury i są domyślnie rozwinięte.

:::filetree{title="my-service/"}
- `src/` — kod źródłowy aplikacji
  - `main.ts` — punkt wejścia
  - `modules/`
    - `users.module.ts` — moduł funkcjonalny
- `package.json` — zależności i polecenia
:::

Skopiuj poniższy Markdown, aby odtworzyć to drzewo:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Blok renderuje się jako statyczny HTML. Zagnieżdżone listy, nazwy plików i adnotacje pozostają czytelne w wynikach wyszukiwania oraz eksportach Markdown i PDF; pliki nie udają odnośników. Jest to dyrektywa budowania Lumen. Prism ResearchEditor zachowuje ją jako nieprzetworzone źródło; samodzielny czytnik ResearchDocument zgłasza nieznaną dyrektywę zamiast renderować drzewo plików.

## Selektywne wyspy React {#selective-react-islands}

Widżet PDX deklaruje literałowe właściwości (`props`). Punkt wejścia klienta witryny rejestruje jego komponent React w `LumenShell`, a współdzielone środowisko uruchomieniowe portalu aktywuje go przy zadeklarowanym wyzwalaczu.

```jsx
<ApiExplorer hydrate="load" />
```

[Eksplorator API](../reference/api-index.mdx) tej witryny jest działającą wyspą opartą na wygenerowanym spisie publicznych eksportów. Pozostała część dokumentu jest renderowana po stronie serwera i pozostaje czytelna bez JavaScriptu.

Obsługiwane wyzwalacze aktywacji to `load`, `idle`, `visible` oraz `interaction`. Właściwości przekraczają ścisłą granicę JSON współdzieloną między SSR i przeglądarką za pośrednictwem `@omnitron-dev/lumen-ast/islands`. Nieobsługiwane wartości, cykle i zbyt duże właściwości powodują jawny błąd — nie są po cichu konwertowane na inne wartości. Dowolne wyrażenia w dokumencie nie są kodem aplikacji. Importuj i rejestruj komponenty aplikacji w zaufanym punkcie wejścia klienta.

## Kod źródłowy komponentu {#component-source}

Użyj `ComponentExample` z `@omnitron-dev/lumen-ui/blocks`, aby umieścić zaufany podgląd React bezpośrednio obok dokładnego modułu, który go implementuje:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Wymagania dotyczące wersji"}
`ComponentExample`, jego natywna sekcja rozwijana Source oraz kontrolka Reset są dostępne od wersji Lumen 0.4.8. Izolacja błędów podglądu, progresywne podświetlanie składni oraz punkt wejścia `@omnitron-dev/lumen-ast/highlight` wymagają wersji Lumen 0.4.9 lub nowszej.
:::

Kontrolka Source używa natywnego mechanizmu rozwijania i pozostaje czytelna jeszcze przed hydracją. Kontrolka Reset ponownie montuje podgląd przy zachowaniu otwartego źródła; błąd renderowania po stronie klienta pozostaje wewnątrz podglądu, dzięki czemu przyciski Source i Reset nadal są dostępne. Przycisk kopiowania zachowuje oryginalny tekst, komentarze oraz znaki nowej linii. Z tej samej ramki korzysta [katalog Prism](../frontend/prism/components.md).

`CodeBlock` dodaje jasne i ciemne kolory składni w momencie, gdy jego kod źródłowy staje się widoczny. Korzysta z bezpiecznego dla przeglądarki punktu wejścia `@omnitron-dev/lumen-ast/highlight`, który eksportuje `highlightCode` oraz literałowe typy tokenów i ładuje żądaną gramatykę języka na żądanie. Kompilator TypeScript oraz Twoslash pozostają poza pakietem klienta. Nieznane języki pozostają zwykłym tekstem, a nieudane pobranie gramatyki wyświetla komunikat stanu obok kompletnego kodu źródłowego.

Od wersji 0.4.12 kolorowanie składni jest niezależne od obciążenia maszyny. Tokenizacja wykorzystuje deterministyczny budżet wejściowy: do 2 500 wierszy (pierwsze 400 w przypadku większych bloków), 2 048 znaków na wiersz oraz 131 072 znaków łącznie. Zatrzymuje się przed pierwszym wierszem przekraczającym budżet, pozostawiając ten wiersz oraz cały dalszy kod jako zwykły tekst. Kopiowanie zawsze zachowuje pełne oryginalne źródło oraz końce wierszy.

## Inspekcja wywnioskowanych typów {#inspect-inferred-types}

Blok `typescript twoslash` zleca analizę rzeczywistej usłudze językowej TypeScript. Symbol karety wskazuje na identyfikator w poprzednim wierszu:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Powyższa adnotacja jest generowana podczas budowania tej witryny. Nie jest to ręcznie wpisana etykieta typu. Analiza korzysta ze standardowych bibliotek dostarczanych z kompilatorem w odizolowanym pliku wirtualnym; nie wykonuje kodu ani nie importuje zależności przestrzeni roboczej tej witryny.

## Dokumenty matematyczne {#mathematical-documents}

Wzory śródliniowe, takie jak $E = mc^2$, oraz równania blokowe używają KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Punkt wejścia klienta tej witryny importuje `@omnitron-dev/prism/components/research/styles.css`, dzięki czemu Vite publikuje współdzielony arkusz stylów matematycznych i jego czcionki wraz z pozostałymi zasobami lokalnymi. Zewnętrzny CDN z czcionkami nie jest wymagany.

Aby wygenerować publikację, ustaw `pdf.paperSections` na wybrane identyfikatory dokumentów lub ścieżki źródłowe, a następnie uruchom:

```bash
lumen pdf --outDir papers
```

Polecenie zapisuje jeden plik PDF na każdy wybrany dokument publiczny za pomocą kompilatora Typst działającego offline. Katalog wyjściowy jest wymagany; pusty wybór dokumentów publicznych lub nieznany wpis w `pdf.paperSections` kończy się błędem jeszcze przed kompilacją. Identyfikatory dokumentów określają nazwy plików PDF w tym katalogu; ścieżki bezwzględne oraz próby wyjścia poza katalog są odrzucane. Nieobsługiwane polecenia matematyczne zgłaszają jawny błąd. Makra HTML `katexMacros` nie definiują makr PDF; bloki diagramów w plikach PDF zachowują swoje źródło.

Użyj `lumen types --outDir generated`, aby wyeksportować unie TypeScript dla identyfikatorów dokumentów publicznych, tras oraz identyfikatorów obiektów matematycznych. Celowo pusty korpus tworzy unie typu `never`. Oba polecenia eksportu odrzucają błędy parsowania i zastępują całą poprzednią generację za pośrednictwem zweryfikowanego mechanizmu publikacji Lumen. Nieudana kompilacja zachowuje poprzednie wyniki. Dla każdego eksportu używaj osobnego katalogu, niezależnego od katalogu wyjściowego witryny statycznej oraz jego katalogów nadrzędnych i podrzędnych.

Skonfigurowany katalog źródłowy (domyślnie `docs`) musi istnieć. Może być pusty, również w przypadku witryny zawierającej treść wyłącznie w `pagesDir`; jawnie skonfigurowany katalog stron również musi istnieć. Brakujący katalog jest traktowany jako błąd, a nie pusty korpus.

## Uruchamianie odizolowanego przykładu {#run-an-isolated-example}

Ten fragment kodu JavaScript wykonuje się wewnątrz dedykowanego wątku roboczego przeglądarki (worker) w pozbawionym uprawnień środowisku uruchomieniowym QuickJS. Nie ma dostępu do sieci, drzewa DOM, systemu plików ani poświadczeń hosta. Edycja kodu zmienia wyłącznie ten lokalny przykład i nie wywołuje żadnej usługi Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Powyższy edytor uruchamia się z literałową wartością `code` pochodzącą z tego widżetu PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Uruchom początkowe wyrażenie, aby otrzymać `[2, 4, 6]`. Zmień mnożnik i uruchom je ponownie. Wyrażenie zresetujesz, przeładowując stronę. Przekroczenie limitu czasu lub nieprawidłowe wyrażenie pojawia się w obszarze wyników; kolejne uruchomienie rozpoczyna nowe wykonanie od zera.

## Czytanie szerokiej treści {#reading-wide-content}

Bloki kodu, tabele, diagramy oraz lista symboli API zachowują własne natywne przewijanie. Wewnętrzne paski przewijania pozostają cienkie i pojawiają się po najechaniu kursorem lub ustawieniu fokusu klawiaturą bez zmiany układu strony. Tryby dotykowe oraz wysokiego kontrastu zachowują natywną widoczność pasków. Użyj klawisza Tab, aby przejść do bloku kodu, tabeli lub diagramu, a następnie strzałek do przewijania; drzewa plików korzystają z istniejących kontrolek rozwijania. Statyczny HTML pozostaje użyteczny bez JavaScriptu po stronie klienta.

W tabeli Markdown wiersz myślników wyznacza nagłówki kolumn. Dodaj dwukropek na końcu, aby wyrównać kolumnę liczbową do prawej, lub po obu stronach, aby ją wyśrodkować. Niniejszy podręcznik zawiera poprawkę renderera Lumen, która zachowuje te ustawienia w HTML oraz PDF. Jego lustrzana wersja Markdown utrzymuje pierwotne wyrównanie. Przykładową tabelę możesz zobaczyć w [wykazie pakietów](../reference/packages.md).

## Weryfikacja wyniku {#verify-the-result}

Podczas pisania uruchamiaj `lumen check`, a następnie zbuduj witrynę i sprawdź rzeczywisty wynik. To, że parser akceptuje widżet, nie potwierdza jeszcze, że powiązany element React został wczytany — przetestuj go w podglądzie produkcyjnym. Sprawdź także fokus klawiatury, wąskie ekrany oraz oba motywy kolorystyczne.

## Programowe punkty wejścia AST i UI {#programmatic-ast-and-ui}

Niestandardowe narzędzia budowania, edytory oraz interaktywne wyspy mogą korzystać bezpośrednio z bazowego kompilatora AST i prymitywów UI bez wywoływania CLI w podprocesie:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)` odwzorowuje indeksowane od zera, prawostronnie otwarte zakresy UTF-16 (`LumenTextRange`) w obu kierunkach (`'text'` → `'source'` lub `'source'` → `'text'`), dopuszczając wyłącznie normalizację końców wierszy CRLF/CR → LF i zwracając `{ kind: 'unavailable', reason }`, gdy brakuje pozycji, tekst został przekształcony, granice są nieprawidłowe lub granica dzieli parę CRLF/surogatową.

| Punkt wejścia | Kluczowe eksporty |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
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
