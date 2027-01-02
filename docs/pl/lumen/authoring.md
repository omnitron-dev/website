---
id: "pl/lumen/authoring"
slug: "/pl/docs/lumen/authoring"
title: "Tworzenie dokumentacji w Lumen"
description: "Twórz strony w Lumen z odnośnikami, kartami, uruchamialnymi przykładami, matematyką i diagramami."
locale: "pl"
canonicalId: "lumen/authoring"
canonicalSha256: "a65c2904cca05484"
---

# Tworzenie dokumentacji w Lumen {#authoring-with-lumen}

Zadbaj o to, aby dokument był użyteczny jako statyczny kod HTML. Dodaj wyspę tam, gdzie interakcja pomaga czytelnikowi w analizie wyniku.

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

Początkowy ukośnik sprawia, że `slug` staje się bezwzględną trasą w witrynie. Względny `slug` jest rozwiązywany względem katalogu dokumentu. Plik `index.md` używa trasy swojego katalogu nadrzędnego. Pole `id` nazywa dokument w korpusie i na pasku bocznym; jest ono niezależne od publicznej trasy.

Używaj jawnych identyfikatorów nagłówków, gdy inne strony lub zewnętrzni czytelnicy polegają na odnośniku. Powtarzające się nagłówki automatyczne otrzymują unikalne przyrostki liczbowe. Zduplikowane jawne identyfikatory są traktowane jako błąd.

### Schemat frontmatter i projekcja dostępu {#frontmatter-and-access}

Schemat `LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, z twardymi limitami `MAX_DOCUMENT_BYTES` = `10 MiB` i `MAX_FRONTMATTER_BYTES` = `64 KiB`) waliduje pola `id`, `title`, `titleTemplate` (`false`, aby wyłączyć stronę z globalnego `titleTemplate` witryny), `description`, `status`, `version`, `tags`, `relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access` (`'public' | 'internal' | 'confidential'`), `sidebar_position`, `sidebar_label`, `paper`, `authors`, `abstract`, `keywords`, `hide_table_of_contents`, `slug` oraz `custom_edit_url` (z `.passthrough()`, przez które dodatkowe klucze, takie jak `locale`, trafiają do loadera korpusu). Funkcje `toHtmlSsr` i `toHtmlTree` emitują `data-status` / `properties.dataStatus` w elemencie `<article class="lumen-doc">` **tylko** wtedy, gdy we frontmatter zadeklarowano niepusty `status` (w przeciwnym razie atrybut jest pomijany; zadeklaruj `status: draft` i ostyluj selektor `article[data-status="draft"]` dla szkiców). Gdy strona pomija `title` we frontmatter, Lumen wyprowadza jej publiczny tytuł z pierwszego **widocznego** nagłówka po projekcji dostępu (z rezerwą w postaci ID dokumentu, aby zastrzeżone nagłówki nigdy nie wyciekły).

Projekcja dostępu korzysta z `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10` < `security_officer` `20` < `admin` `30`) oraz `defaultRoleGrants` (`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), kończąc się błędem (fail-closed) z kodem `FRONTMATTER_INVALID_ACCESS` w przypadku nierozpoznanych wartości. Możesz także ograniczyć pojedynczy nagłówek lub blok za pomocą atrybutu `access` / `data-access` — ograniczenie nagłówka usuwa całą jego sekcję oraz zagnieżdżone podsekcje przed eksportem do HTML, wyszukiwarki lub Markdown.

## Jedno źródło, wielu odbiorców {#one-source-multiple-readers}

Lumen obsługuje sześć wbudowanych typów adnotacji (`ADMONITION_KINDS`: `note`, `tip`, `warning`, `danger`, `info`, `caution`) przy użyciu składni `:::<kind>{title="..."}`:

:::note{title="Zachowaj widoczność kontraktu"}
Opisz własność stanu, wymagania wstępne, zachowanie w razie błędu oraz czyszczenie zasobów tuż obok przykładu. Wyszukiwarka i eksporty dla agentów widzą to samo publiczne drzewo dokumentu.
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

Otwórz **Źródło diagramu** pod rysunkiem, aby zobaczyć jego źródło Mermaid. Jest to ten sam kod wejściowy, który renderuje przeglądarka.

Diagramy Mermaid korzystają z prawdziwego silnika przeglądarkowego, w tym z jego układów ELK. Statyczny HTML zachowuje czytelne źródło diagramu. Klient rejestruje `MermaidDiagram` i ładuje silnik, gdy wyspa staje się widoczna; nieprawidłowe diagramy wyświetlają błąd i zachowują swoje źródło. Współdzielony helper jest dostępny w `@omnitron-dev/lumen-ast/diagrams`. Wymaga on DOM przeglądarki do renderowania SVG; eksporty do PDF i Markdown obecnie zachowują źródło diagramu. Etykiety zawierające znaki interpunkcyjne umieszczaj w cudzysłowie, na przykład `A["Infrastructure (Docker / bare-metal)"]`. Sekwencje ucieczki Mermaid używają `#quot;` lub `#40;`, bez prefiksu `&` z HTML. Na wąskich ekranach przewijaj diagram poziomo lub rozwiń jego źródło.

## Drzewa plików {#file-trees}

Użyj wbudowanego bloku drzewa plików do prezentacji struktury katalogów. Nazwy plików zapisuj w kodzie śródliniowym, a opisy w zwykłym Markdownie. Od wersji Lumen 0.4.8 katalogi posiadające elementy podrzędne używają natywnych kontrolek rozwijania dostępnych z klawiatury i są domyślnie rozwinięte.

:::filetree{title="my-service/"}
- `src/` — źródła aplikacji
  - `main.ts` — punkt wejścia
  - `modules/`
    - `users.module.ts` — moduł funkcji
- `package.json` — zależności i polecenia
:::

Skopiuj ten Markdown, aby odtworzyć drzewo:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Blok renderuje się jako statyczny HTML. Zagnieżdżone listy, nazwy plików i adnotacje pozostają czytelne w wyszukiwarce oraz w eksportach Markdown i PDF; pliki nie są udawanymi odnośnikami. Jest to dyrektywa budowania Lumen. `ResearchEditor` z Prism zachowuje ją jako nieprzezroczyste źródło; samodzielny czytnik `ResearchDocument` zgłasza nieznaną dyrektywę zamiast renderować drzewo plików.

## Selektywne wyspy React {#selective-react-islands}

Widżet PDX deklaruje literałowe właściwości (props). Punkt wejścia klienta witryny rejestruje jego komponent React w `LumenShell`; współdzielone środowisko uruchomieniowe portalu aktywuje go przy zadeklarowanym wyzwalaczu.

```jsx
<ApiExplorer hydrate="load" />
```

[Eksplorator API](../reference/api-index.mdx) tej witryny jest działającą wyspą opartą na wygenerowanym inwentarzu eksportów publicznych. Reszta dokumentu pozostaje wyrenderowana po stronie serwera i jest czytelna bez JavaScriptu.

Obsługiwane wyzwalacze aktywacji to `load`, `idle`, `visible`, `interaction` oraz niestandardowe wyzwalacze zdarzeń DOM (`on<event>`, np. `onopen-inspector`, obsługiwane przez `setupEventTrigger`). Właściwości (props) przekraczają ścisłą granicę JSON współdzieloną przez SSR i przeglądarkę za pośrednictwem `@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, maksymalnie `64` poziomy zagnieżdżenia). Nieobsługiwane wartości, cykle i zbyt duże właściwości powodują jawny błąd; nie są po cichu konwertowane na inne wartości. Dowolne wyrażenia w dokumencie nie są kodem aplikacji. Importuj i rejestruj komponenty aplikacji w zaufanym punkcie wejścia klienta.

## Kod źródłowy komponentu {#component-source}

Użyj `ComponentExample` z `@omnitron-dev/lumen-ui/blocks`, aby umieścić zaufany podgląd React obok dokładnego modułu, który go implementuje:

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

Sekcja kodu źródłowego (Source) używa natywnego elementu rozwijanego i pozostaje czytelna przed hydracją. Przycisk Reset ponownie montuje podgląd, pozostawiając kod źródłowy otwarty; błąd renderowania po stronie klienta pozostaje w podglądzie, dzięki czemu opcje Source i Reset nadal są dostępne. Przycisk kopiowania zachowuje oryginalny tekst, komentarze i znaki nowego wiersza. Z tej samej ramki korzysta [katalog Prism](../frontend/prism/components.md).

`CodeBlock` dodaje jasne i ciemne kolory składni, gdy jego kod źródłowy staje się widoczny. Korzysta z bezpiecznego dla przeglądarki punktu wejścia `@omnitron-dev/lumen-ast/highlight`, który eksportuje `highlightCode(code, language?, { signal? })` oraz typy tokenów literałowych i ładuje żądaną gramatykę języka na żądanie. Przekazanie `AbortSignal` współdzieli pobieranie gramatyki między wywołującymi, jednocześnie pomijając tokenizację, gdy nawigacja lub zmiany właściwości unieważnią blok (`CodeBlock` automatycznie przekazuje sygnał powiązany z zakresem efektu). Kompilator TypeScript i Twoslash pozostają poza pakietem klienta. Nieznane języki pozostają zwykłym tekstem; nieudane pobranie gramatyki wyświetla status obok pełnego kodu źródłowego.

Od wersji 0.4.12 kolory składni są niezależne od obciążenia maszyny. Tokenizacja używa deterministycznego budżetu wejściowego: do 2500 wierszy (pierwsze 400 dla większych bloków), 2048 znaków na wiersz oraz łącznie 131 072 znaki. Zatrzymuje się przed pierwszym wierszem przekraczającym budżet i zachowuje ten wiersz oraz cały dalszy kod jako pojedynczy węzeł zwykłego tekstu, utrzymując dokładne jednostki kodowe UTF-16 oraz końce wierszy `\n`/`\r\n`/`\r`. Kopiowanie zawsze zachowuje pełny oryginalny kod źródłowy i końce wierszy. Kontroler obsługi kopiowania w `LumenShell` (`DocumentCode`) śledzi własność hosta przyrostowo w `WeakMap` (niepowiązane usunięcia z DOM nie skanują ponownie bloków kodu), ukrywa przyciski kopiowania wewnątrz obszarów `contenteditable="true"` i przywraca je po zakończeniu trybu edycji, a także czysto aktualizuje cele kopiowania, gdy element `<pre>` jest zastępowany lub przenoszony do `.lumen-doc`.

Bloki kodu obsługują także magiczne komentarze wierszowe (`parseCodeDirectives` w `@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (dodane w diffie), `[!code --]` (usunięte w diffie) oraz `[!code focus]` w komentarzach `//`, `#` lub `/* */`.

## Inspekcja wywnioskowanych typów {#inspect-inferred-types}

Blok `typescript twoslash` żąda analizy z rzeczywistego serwisu językowego TypeScript. Daszek wskazuje symbol w poprzednim wierszu:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Powyższa adnotacja jest generowana podczas budowania tej witryny. Nie jest to ręcznie wpisana etykieta typu. Analiza korzysta z bibliotek standardowych spakowanych z kompilatorem w odizolowanym pliku wirtualnym; nie wykonuje kodu ani nie importuje zależności obszaru roboczego tej witryny.

## Dokumenty matematyczne {#mathematical-documents}

Matematyka śródliniowa, taka jak $E = mc^2$, oraz równania blokowe używają KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Punkt wejścia klienta tej witryny importuje `@omnitron-dev/prism/components/research/styles.css`, więc Vite publikuje współdzielony arkusz stylów matematycznych i jego czcionki razem z innymi lokalnymi zasobami. Nie jest wymagany żaden CDN z czcionkami.

### Formalne środowiska matematyczne i inteligentne odsyłacze {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` obsługuje dziesięć formalnych typów środowisk matematycznych (`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`, `proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) z atrybutami `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`, `axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`, `of`/`for` i `access`. `MathNumberingEngine`, `resolveProofLink`, `generateMathAnchor` oraz `QED_SYMBOL` napędzają automatyczną numerację i łączenie dowodów między dokumentami.

Śródliniowe **inteligentne odsyłacze** (`@<domain>:<target>`, takie jak `@thm:spectral-decomp` lub `@api:CorpusGraph#resolveAnchor`) są parsowane przez `parseSmartRef` oraz `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) i rozwiązywane względem grafu korpusu.

W przypadku pracy naukowej ustaw `pdf.paperSections` na wybrane identyfikatory dokumentów lub ścieżki źródłowe, a następnie uruchom:

```bash
lumen pdf --outDir papers
```

Polecenie zapisuje jeden plik PDF dla każdego wybranego dokumentu publicznego przy użyciu działającego offline kompilatora Typst (`compileTypst(ast, options)` z `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` konfigurują `paperSize` (domyślnie `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, niestandardowe `fontData` (do `16` plików / `32 MiB`), `timeoutMs` (domyślnie `30_000`, maks. `120_000`) oraz `signal`. Dołączone czcionki offline to `NewCM10-*`, `NewCMMath-Regular.otf` oraz `DejaVuSansMono.ttf`; twarde limity ograniczają źródło Typst do `2 MiB`, wygenerowany PDF do `64 MiB`, pojedyncze równania do `32 KiB`, a współbieżność do `4` workerów. Katalog wyjściowy jest wymagany; pusta selekcja publiczna lub nieznany wpis `pdf.paperSections` powoduje błąd przed kompilacją. Identyfikatory dokumentów określają nazwy plików PDF w tym katalogu; ścieżki bezwzględne i trawersowanie katalogów są odrzucane. Nieobsługiwane polecenia matematyczne kończą się jawnym błędem. Makra HTML `katexMacros` nie definiują makr PDF; bloki diagramów zachowują swoje źródło w wyjściu PDF.

Użyj `lumen types --outDir generated`, aby wyeksportować unie TypeScript dla identyfikatorów dokumentów publicznych, tras oraz identyfikatorów obiektów matematycznych. Celowo pusty korpus tworzy unie typu `never`. Oba polecenia eksportu odrzucają błędy parsowania i zastępują całą poprzednią generację poprzez zweryfikowanego wydawcę Lumen. Nieudana kompilacja zachowuje poprzednie wyjście. Używaj dedykowanego katalogu dla każdego eksportu, oddzielonego od katalogu wyjściowego statycznej witryny oraz jego katalogów nadrzędnych lub podrzędnych.

Skonfigurowany katalog źródłowy (domyślnie `docs`) musi istnieć. Może być pusty, włączając w to witrynę zawierającą treść wyłącznie w `pagesDir`; jawnie skonfigurowany katalog stron również musi istnieć. Brakujący katalog jest błędem, a nie pustym korpusem.

## Uruchamianie izolowanego przykładu {#run-an-isolated-example}

Ten fragment kodu JavaScript działa w dedykowanym workerze przeglądarki z bezuprawnieniowym
środowiskiem uruchomieniowym QuickJS. Nie ma on dostępu do sieci, DOM, systemu plików ani
poświadczeń hosta. Edycja fragmentu zmienia wyłącznie ten lokalny przykład i nie wywołuje
żadnej usługi Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Edytor powyżej rozpoczyna pracę z dosłowną wartością `code` z tego widżetu PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Uruchom początkowe wyrażenie, aby uzyskać `[2, 4, 6]`. Zmień mnożnik i uruchom je ponownie. Zresetuj wyrażenie, przeładowując stronę. Przekroczenie limitu czasu lub nieprawidłowe wyrażenie pojawi się w obszarze wyników; kolejne uruchomienie rozpoczyna nowe wykonanie.

Aplikacje osadzające własny interaktywny playground mogą korzystać z `NetronPlayground`
oraz `executeSandboxedCode` z pakietu `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Czytanie szerokich treści {#reading-wide-content}

Kod, tabele, diagramy oraz lista symboli API zachowują własne natywne przewijanie.
Wewnętrzne paski przewijania pozostają cienkie i pojawiają się po najechaniu kursorem
lub ustawieniu fokusu klawiatury, bez zmiany układu strony. Tryby dotykowe oraz
wysokiego kontrastu zachowują natywną widoczność pasków. Użyj klawisza Tab, aby przejść
do bloku kodu, tabeli lub diagramu, a następnie klawiszy strzałek do przewijania; drzewa
plików korzystają z istniejących kontrolek rozwijania. Statyczny HTML pozostaje użyteczny
także bez kodu JavaScript po stronie klienta.

W tabeli Markdown linia myślników wyznacza nagłówki kolumn. Dodaj dwukropek na końcu, aby wyrównać kolumnę liczbową do prawej, lub dwukropki po obu stronach, aby ją wyśrodkować. Niniejszy podręcznik zawiera poprawkę renderera Lumen, która zachowuje te ustawienia w formatach HTML i PDF. Jego lustrzana wersja w Markdown zachowuje oryginalne wyrównanie. Tabelę możesz sprawdzić na [liście pakietów](../reference/packages.md).

## Weryfikacja wyniku {#verify-the-result}

Uruchamiaj `lumen check` podczas pisania, a następnie zbuduj dokumentację i sprawdź rzeczywisty wynik. To, że parser akceptuje widżet, nie dowodzi jeszcze, że powiązany z nim zarejestrowany komponent został załadowany — przetestuj go w podglądzie produkcyjnym. Zweryfikuj obsługę fokusu klawiatury, wąskie widoki oraz oba motywy kolorystyczne.

## Programowe punkty wejścia AST i UI {#programmatic-ast-and-ui}

Niestandardowe narzędzia budowania, edytory oraz interaktywne wyspy mogą korzystać
bezpośrednio z bazowego kompilatora AST i prymitywów UI bez konieczności wywoływania
CLI w podprocesie:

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

Funkcja `projectTextRange(input, leaf, rendered, space, range)` mapuje indeksowane
od zera, półotwarte zakresy UTF-16 (`LumenTextRange`) w obu kierunkach (`'text'` →
`'source'` lub `'source'` → `'text'`), dopuszczając wyłącznie normalizację końców
linii CRLF/CR → LF i zwracając `{ kind: 'unavailable', reason }`, gdy brakuje
pozycji, tekst został przekształcony, granice są nieprawidłowe lub granica zakresu
rozcina parę CRLF albo parę surogatów.

| Punkt wejścia | Kluczowe eksporty |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `htmlHeadTitles`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, oraz predykaty typów AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (utrzymuje zaznaczenie z klawiatury oraz `aria-activedescendant` ograniczone do widocznych wierszy podczas przewijania), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Zobacz także {#see-also}

- [Architektura i granice weryfikacji](./architecture.md)
- [Działająca prezentacja](./showcase.md)
- [Przypadki użycia](./use-cases.md)
- [Budowanie tej witryny](./this-site.md)
