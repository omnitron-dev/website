---
id: "pl/lumen/authoring"
slug: "/pl/docs/lumen/authoring"
title: "Tworzenie dokumentacji w Lumen"
description: "Twórz strony Lumen z odnośnikami, kartami, uruchamialnymi przykładami, wzorami matematycznymi i diagramami."
locale: "pl"
canonicalId: "lumen/authoring"
canonicalSha256: "3287fa2847a3c2bd"
---

# Tworzenie dokumentacji w Lumen {#authoring-with-lumen}

Dbaj o to, aby dokument był użyteczny jako statyczny kod HTML. Wyspę dodawaj tam, gdzie interakcja pomaga czytelnikowi zbadać wynik.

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

Początkowy ukośnik czyni `slug` bezwzględną trasą w witrynie. Względny `slug` jest rozwiązywany względem katalogu dokumentu. Plik `index.md` używa trasy swojego katalogu nadrzędnego. Pole `id` nazywa dokument w korpusie i panelu bocznym; jest niezależne od trasy publicznej.

Stosuj jawne identyfikatory nagłówków, gdy inne strony lub zewnętrzni czytelnicy polegają na odnośniku. Powtarzające się automatyczne nagłówki otrzymują unikalne sufiksy liczbowe. Zduplikowane jawne identyfikatory powodują błąd.

## Jedno źródło, wielu odbiorców {#one-source-multiple-readers}

:::note{title="Zachowaj widoczność kontraktu"}
Określ własność stanu, wymagania wstępne, zachowanie w razie błędu oraz sposób sprzątania tuż obok przykładu. Wyszukiwarka i eksporty dla agentów widzą to samo publiczne drzewo dokumentów.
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

Otwórz sekcję **Diagram source** pod rysunkiem, aby zobaczyć jego źródło Mermaid. Jest to dokładnie ten sam kod wejściowy, który renderuje przeglądarka.

Diagramy Mermaid korzystają z rzeczywistego silnika przeglądarkowego, w tym z układów ELK. Statyczny
kod HTML zachowuje czytelne źródło diagramu. Klient rejestruje komponent `MermaidDiagram` i
ładuje silnik, gdy wyspa staje się widoczna; niepoprawne diagramy wyświetlają błąd
i zachowują swoje źródło. Wspólny moduł pomocniczy jest dostępny w
`@omnitron-dev/lumen-ast/diagrams`. Do renderowania SVG wymaga on modelu DOM przeglądarki;
eksporty PDF i Markdown obecnie zachowują źródło diagramu. Etykiety zawierające znaki interpunkcyjne umieszczaj w cudzysłowie, na przykład `A["Infrastructure (Docker / bare-metal)"]`. Sekwencje ucieczki w Mermaid używają `#quot;` lub `#40;`, bez przedrostka `&` znanego z HTML. Na wąskich ekranach przewijaj diagram w poziomie lub rozwiń jego źródło.

## Drzewa plików {#file-trees}

Do prezentacji struktury katalogów używaj wbudowanego bloku drzewa plików. Nazwy plików zapisuj jako kod śródliniowy, a opisy w zwykłym Markdownie. Od wersji Lumen 0.4.8 katalogi zawierające elementy potomne używają natywnych kontrolek rozwijania dostępnych z klawiatury i domyślnie są rozwinięte.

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

Blok renderuje się jako statyczny kod HTML. Zagnieżdżone listy, nazwy plików i adnotacje pozostają
czytelne w wynikach wyszukiwania oraz w eksportach Markdown i PDF; pliki nie udają odnośników.
Jest to dyrektywa budowania Lumen. Edytor ResearchEditor w Prism zachowuje ją jako nieprzezroczyste
źródło; samodzielny czytnik ResearchDocument zgłasza nieznaną dyrektywę
zamiast renderować drzewo plików.

## Selektywne wyspy React {#selective-react-islands}

Widżet PDX deklaruje literałowe właściwości. Punkt wejścia klienta witryny rejestruje jego komponent React w `LumenShell`; wspólne środowisko uruchomieniowe portalu aktywuje go zgodnie z zadeklarowanym wyzwalaczem.

```jsx
<ApiExplorer hydrate="load" />
```

W witrynie [eksplorator API](../reference/api-index.mdx) jest działającą wyspą opartą na wygenerowanym wykazie publicznych eksportów. Pozostała część dokumentu pozostaje wyrenderowana po stronie serwera i jest czytelna bez JavaScriptu.

Obsługiwane wyzwalacze aktywacji to `load`, `idle`, `visible` oraz `interaction`.
Właściwości przekraczają ścisłą granicę JSON współdzieloną między SSR a przeglądarką za pośrednictwem
`@omnitron-dev/lumen-ast/islands`. Nieobsługiwane wartości, cykle i zbyt duże obiekty właściwości
kończą się jawnym błędem; nie są po cichu konwertowane na inne wartości. Dowolne wyrażenia w dokumencie nie są kodem aplikacji. Importuj i rejestruj komponenty aplikacji w zaufanym punkcie wejścia klienta.

## Źródło komponentu {#component-source}

Użyj komponentu `ComponentExample` z `@omnitron-dev/lumen-ui/blocks`, aby umieścić zaufany podgląd React obok dokładnie tego modułu, który go implementuje:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Wymagania dotyczące wersji"}
Komponent `ComponentExample`, jego natywna sekcja rozwijana Source oraz przycisk Reset są dostępne od wersji Lumen 0.4.8. Izolacja błędów podglądu, progresywne podświetlanie składni oraz punkt wejścia `@omnitron-dev/lumen-ast/highlight` wymagają wersji Lumen 0.4.9 lub nowszej.
:::

Sekcja Source korzysta z natywnego elementu rozwijanego i pozostaje czytelna przed hydracją. Reset ponownie montuje podgląd, pozostawiając kod źródłowy otwarty; błąd renderowania po stronie klienta zatrzymuje się w podglądzie, dzięki czemu przyciski Source i Reset pozostają dostępne. Przycisk kopiowania zachowuje oryginalny tekst, komentarze oraz znaki nowej linii. Z tej samej ramki korzysta [katalog Prism](../frontend/prism/components.md).

`CodeBlock` dodaje jasne i ciemne kolory składni, gdy jego źródło staje się widoczne. Korzysta z bezpiecznego dla przeglądarki punktu wejścia `@omnitron-dev/lumen-ast/highlight`, który eksportuje `highlightCode` oraz literałowe typy tokenów i ładuje żądaną gramatykę języka na żądanie. Kompilator TypeScript oraz Twoslash pozostają poza paczką klienta. Nieznane języki pozostają zwykłym tekstem; nieudane pobranie gramatyki wyświetla status obok pełnego kodu źródłowego.

Od wersji 0.4.12 kolory składni są niezależne od obciążenia maszyny. Tokenizacja wykorzystuje deterministyczny budżet wejściowy: do 2500 wierszy (pierwsze 400 w przypadku większych bloków), 2048 znaków na wiersz oraz łącznie 131 072 znaki. Zatrzymuje się przed pierwszym wierszem przekraczającym budżet i pozostawia ten wiersz oraz cały dalszy kod jako zwykły tekst. Kopiowanie zawsze zachowuje pełne oryginalne źródło i końce wierszy.

## Sprawdzanie wywnioskowanych typów {#inspect-inferred-types}

Blok `typescript twoslash` żąda analizy z rzeczywistego serwisu językowego TypeScript. Znacznik karetki wskazuje symbol w poprzednim wierszu:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Powyższa adnotacja jest generowana podczas budowania tej witryny. Nie jest to ręcznie wpisana etykieta typu. Analiza wykorzystuje spakowane biblioteki standardowe kompilatora w samodzielnym pliku wirtualnym; nie wykonuje kodu ani nie importuje zależności przestrzeni roboczej tej witryny.

## Dokumenty matematyczne {#mathematical-documents}

Matematyka śródliniowa, taka jak $E = mc^2$, oraz równania blokowe korzystają z KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Punkt wejścia klienta tej witryny importuje `@omnitron-dev/prism/components/research/styles.css`, dzięki czemu Vite publikuje wspólny arkusz stylów matematycznych i jego czcionki razem z pozostałymi lokalnymi zasobami. Nie jest wymagany żaden CDN z czcionkami.

Na potrzeby publikacji ustaw `pdf.paperSections` na wybrane identyfikatory dokumentów lub ścieżki źródłowe, a następnie uruchom:

```bash
lumen pdf --outDir papers
```

Polecenie zapisuje po jednym pliku PDF dla każdego wybranego publicznego dokumentu za pomocą kompilatora offline Typst. Katalog wyjściowy jest wymagany; pusty wybór publiczny lub nieznany wpis w `pdf.paperSections` kończy się błędem przed kompilacją. Identyfikatory dokumentów określają nazwy plików PDF w tym katalogu; ścieżki bezwzględne i trawersowanie katalogów są odrzucane. Nieobsługiwane polecenia matematyczne kończą się jawnym błędem. Opcja `katexMacros` w HTML nie definiuje makr PDF; bloki diagramów zachowują swoje źródło w wyjściu PDF.

Użyj polecenia `lumen types --outDir generated`, aby wyeksportować unie TypeScript publicznych identyfikatorów dokumentów, tras oraz identyfikatorów obiektów matematycznych. Celowo pusty korpus generuje unie `never`. Oba polecenia eksportu odrzucają błędy parsowania i zastępują całą poprzednią generację za pomocą zweryfikowanego mechanizmu publikującego Lumen. Nieudana kompilacja zachowuje poprzednie wyjście. Dla każdego eksportu używaj osobnego katalogu, oddzielonego od wyjścia statycznej witryny oraz jego katalogów nadrzędnych lub podrzędnych.

Skonfigurowany katalog źródłowy (domyślnie `docs`) musi istnieć. Może być pusty — dotyczy to także witryny zawierającej treść wyłącznie w `pagesDir`; jawnie skonfigurowany katalog stron również musi istnieć. Brakujący katalog jest błędem, a nie pustym korpusem.

## Uruchamianie odizolowanego przykładu {#run-an-isolated-example}

Ten fragment kodu JavaScript działa w dedykowanym workerze przeglądarki ze środowiskiem uruchomieniowym
QuickJS pozbawionym uprawnień. Nie ma dostępu do sieci, DOM, systemu plików ani poświadczeń hosta. Edycja
fragmentu zmienia tylko ten lokalny przykład; nie wywołuje żadnej usługi Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Powyższy edytor startuje z literałową wartością `code` z tego widżetu PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Uruchom początkowe wyrażenie, aby uzyskać `[2, 4, 6]`. Zmień mnożnik i uruchom je ponownie. Zresetuj wyrażenie, przeładowując stronę. Przekroczenie limitu czasu lub nieprawidłowe wyrażenie pojawia się w obszarze wyników; kolejne uruchomienie rozpoczyna świeże wykonanie.

## Czytanie szerokiej treści {#reading-wide-content}

Kod, tabele, diagramy oraz lista symboli API zachowują własne natywne przewijanie.
Wewnętrzne paski przewijania pozostają cienkie i pojawiają się po najechaniu kursorem lub po uzyskaniu fokusu klawiatury bez
zmiany układu strony. Tryby dotykowe i wysokiego kontrastu zachowują natywną widoczność.
Użyj klawisza Tab, aby przejść do bloku kodu, tabeli lub diagramu, a następnie klawiszy strzałek do przewijania; drzewa
plików korzystają ze swoich dotychczasowych kontrolek rozwijania. Statyczny kod HTML pozostaje użyteczny
bez JavaScriptu po stronie klienta.

W tabeli Markdown wiersz myślników wyznacza nagłówki kolumn. Dodaj dwukropek na końcu, aby wyrównać kolumnę liczbową do prawej, lub dwukropki po obu stronach, aby ją wyśrodkować. Ten podręcznik zawiera poprawkę renderera Lumen, która zachowuje te ustawienia w HTML i PDF. Jego lustrzana kopia Markdown zachowuje oryginalne wyrównanie. Tabelę możesz sprawdzić na [liście pakietów](../reference/packages.md).

## Weryfikacja wyniku {#verify-the-result}

Podczas pisania uruchamiaj `lumen check`, a następnie zbuduj witrynę i sprawdź rzeczywisty wynik. To, że parser przyjął widżet, nie potwierdza jeszcze załadowania przypisanego komponentu — zweryfikuj działanie bezpośrednio w podglądzie produkcyjnym. Sprawdź fokus klawiatury, wąskie okna przeglądarki oraz oba motywy kolorystyczne.


## Zobacz także {#see-also}

- [Architektura i granice weryfikacji](./architecture.md)
- [Działająca prezentacja](./showcase.md)
- [Przypadki użycia](./use-cases.md)
- [Budowanie tej witryny](./this-site.md)
