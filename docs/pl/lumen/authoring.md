---
id: "pl/lumen/authoring"
slug: "/pl/docs/lumen/authoring"
title: "Tworzenie dokumentów w Lumen"
description: "Napisz stronę w Lumen zawierającą odnośniki, karty, uruchamialne przykłady, wzory matematyczne oraz diagramy."
locale: "pl"
canonicalId: "lumen/authoring"
canonicalSha256: "3ebf0ab8eee3e923"
---

# Tworzenie dokumentów w Lumen {#authoring-with-lumen}

Dbaj o to, aby dokument był użyteczny jako statyczny kod HTML. Dodawaj wyspę tam, gdzie interakcja pomaga czytelnikowi zbadać wynik.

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

Początkowy ukośnik sprawia, że `slug` staje się bezwzględną trasą witryny. Względny `slug` jest rozwiązywany względem katalogu dokumentu. Plik `index.md` używa swojej trasy nadrzędnej. Pole `id` nazywa dokument w korpusie i pasku bocznym; jest ono niezależne od trasy publicznej.

Stosuj jawne identyfikatory nagłówków, gdy inne strony lub zewnętrzni odbiorcy polegają na danym odnośniku. Powtarzające się automatyczne nagłówki otrzymują unikalne przyrostki liczbowe. Zduplikowane jawne identyfikatory są traktowane jako błędy.

### Schemat frontmatter i projekcja dostępu {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, ze sztywnymi limitami
`MAX_DOCUMENT_BYTES` = `10 MiB` oraz `MAX_FRONTMATTER_BYTES` = `64 KiB`)
waliduje pola `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` oraz `custom_edit_url` (z metodą `.passthrough()`,
przez którą dodatkowe klucze, takie jak `locale`, trafiają do mechanizmu ładowania korpusu).

Projekcja dostępu wykorzystuje `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) oraz `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), odmawiając dostępu (fail-closed)
z błędem `FRONTMATTER_INVALID_ACCESS` dla nierozpoznanych wartości. Możesz również ograniczyć
pojedynczy nagłówek lub blok za pomocą atrybutu `access` / `data-access` —
ograniczenie nagłówka usuwa całą jego sekcję oraz zagnieżdżone podsekcje przed
eksportem do HTML, indeksu wyszukiwania lub formatu Markdown.

## Jedno źródło, wielu odbiorców {#one-source-multiple-readers}

Lumen obsługuje sześć wbudowanych rodzajów wyróżnień (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) przy użyciu składni `:::<kind>{title="..."}`:

:::note{title="Zachowaj widoczność kontraktu"}
Określ własność zasobów, wymagania wstępne, zachowanie w razie błędu oraz procedurę sprzątania bezpośrednio obok przykładu. Wyszukiwarka i eksporty dla agentów widzą to samo publiczne drzewo dokumentu.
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

Otwórz **Diagram source** pod rysunkiem, aby zobaczyć jego źródło Mermaid. Jest to dokładnie ten sam kod wejściowy, który renderuje przeglądarka.

Diagramy Mermaid korzystają z prawdziwego silnika przeglądarkowego, w tym z układów ELK. Statyczny
HTML zachowuje czytelny kod źródłowy diagramu. Klient rejestruje `MermaidDiagram` i
ładuje silnik, gdy wyspa staje się widoczna; nieprawidłowe diagramy wyświetlają komunikat błędu
i zachowują swoje źródło. Współdzielona funkcja pomocnicza jest dostępna w
`@omnitron-dev/lumen-ast/diagrams`. Wymaga ona przeglądarkowego drzewa DOM do renderowania SVG;
eksporty PDF i Markdown obecnie zachowują kod źródłowy diagramu. Etykiety zawierające znaki interpunkcyjne umieszczaj w cudzysłowach, na przykład `A["Infrastructure (Docker / bare-metal)"]`. Kody ucieczki Mermaid używają składni `#quot;` lub `#40;`, bez prefiksu `&` znanego z HTML. Na wąskich ekranach przewijaj diagram poziomo lub rozwiń jego źródło.

## Drzewa plików {#file-trees}

Do prezentowania struktury katalogów używaj wbudowanego bloku drzewa plików. Nazwy plików zapisuj jako kod
wbudowany, a opisy w zwykłym Markdownie. Od wersji Lumen 0.4.8 foldery zawierające
elementy podrzędne korzystają z natywnych kontrolek rozwijania obsługiwanych z klawiatury i domyślnie są rozwinięte.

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

Blok ten renderuje się jako statyczny kod HTML. Zagnieżdżone listy, nazwy plików i adnotacje pozostają
czytelne w wyszukiwarce oraz eksportach do Markdowna i PDF; pliki nie udają odnośników.
Jest to dyrektywa etapu budowania Lumen. Edytor Prism ResearchEditor zachowuje ją jako nieprzezroczyste
źródło; samodzielny czytnik ResearchDocument zgłasza nieznaną dyrektywę
zamiast renderować drzewo plików.

## Selektywne wyspy React {#selective-react-islands}

Widżet PDX deklaruje właściwości jako literały. Punkt wejścia klienta witryny rejestruje powiązany komponent React w `LumenShell`, a współdzielone środowisko uruchomieniowe portalu aktywuje go w zadeklarowanym momencie wyzwalania.

```jsx
<ApiExplorer hydrate="load" />
```

Dostępny w tej witrynie [eksplorator API](../reference/api-index.mdx) to działająca wyspa oparta na wygenerowanym spisie eksportów publicznych. Pozostała część dokumentu jest renderowana po stronie serwera i pozostaje czytelna bez obsługi JavaScript.

Obsługiwane wyzwalacze aktywacji to `load`, `idle`, `visible`, `interaction` oraz
niestandardowe wyzwalacze zdarzeń DOM (`on<event>`, np. `onopen-inspector`, obsługiwane przez
`setupEventTrigger`).
Właściwości przekraczają ścisłą granicę JSON współdzieloną przez SSR i przeglądarkę za pośrednictwem
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, maksymalnie
`64` poziomy zagnieżdżenia). Nieobsługiwane wartości, cykle i zbyt duże właściwości
powodują jawny błąd — nie są po cichu konwertowane na inne wartości. Dowolne wyrażenia w dokumencie nie stanowią kodu aplikacji. Komponenty aplikacji należy importować i rejestrować w zaufanym punkcie wejścia klienta.

## Kod źródłowy komponentu {#component-source}

Użyj `ComponentExample` z `@omnitron-dev/lumen-ui/blocks`, aby umieścić zaufany podgląd komponentu React bezpośrednio obok dokładnego modułu, który go implementuje:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Wymagania dotyczące wersji"}
Komponent `ComponentExample`, jego natywna sekcja rozwijania kodu źródłowego (Source) oraz przycisk resetowania (Reset) są dostępne od wersji Lumen 0.4.8. Izolacja błędów podglądu, progresywne podświetlanie składni oraz punkt wejścia `@omnitron-dev/lumen-ast/highlight` wymagają wersji Lumen 0.4.9 lub nowszej.
:::

Sekcja Source korzysta z natywnego elementu rozwijanego i pozostaje czytelna przed hydracją. Przycisk Reset ponownie montuje podgląd, pozostawiając kod źródłowy otwarty; błąd renderowania po stronie klienta zostaje odizolowany wewnątrz podglądu, dzięki czemu Source i Reset nadal działają. Przycisk kopiowania zachowuje oryginalny tekst, komentarze oraz znaki nowej linii. Z tej samej ramki korzysta [katalog Prism](../frontend/prism/components.md).

`CodeBlock` dodaje jasne i ciemne kolory składni, gdy jego źródło staje się widoczne. Korzysta z bezpiecznego dla przeglądarki punktu wejścia `@omnitron-dev/lumen-ast/highlight`, który eksportuje `highlightCode(code, language?, { signal? })` oraz typy tokenów literałowych i ładuje wymaganą gramatykę języka na żądanie. Przekazanie obiektu `AbortSignal` współdzieli pobieranie gramatyki między wywołującymi, jednocześnie pomijając tokenizację, gdy nawigacja lub zmiana właściwości zastąpią dany blok (`CodeBlock` automatycznie przekazuje sygnał powiązany z zakresem efektu). Kompilator TypeScript oraz Twoslash pozostają poza pakietem klienta. Nieznane języki są wyświetlane jako zwykły tekst; nieudane pobranie gramatyki wyświetla komunikat statusu obok pełnego kodu źródłowego.

Od wersji 0.4.12 kolorowanie składni nie zależy od obciążenia maszyny. Tokenizacja stosuje deterministyczny budżet wejściowy: do 2500 wierszy (pierwsze 400 w przypadku większych bloków), 2048 znaków na wiersz oraz łącznie 131 072 znaki. Zatrzymuje się przed pierwszym wierszem przekraczającym budżet i zachowuje ten wiersz wraz z całym dalszym kodem źródłowym jako pojedynczy węzeł zwykłego tekstu, utrzymując dokładne jednostki kodu UTF-16 oraz końce wierszy `\n`/`\r\n`/`\r`. Kopiowanie zawsze zachowuje pełny oryginalny kod źródłowy oraz końce wierszy. Kontroler przycisków kopiowania w `LumenShell` (`DocumentCode`) śledzi własność hosta przyrostowo w strukturze `WeakMap` (niepowiązane usunięcia w drzewie DOM nie powodują ponownego skanowania bloków kodu), ukrywa przyciski kopiowania wewnątrz obszarów `contenteditable="true"` i przywraca je po zakończeniu trybu edycji, a także czysto aktualizuje cele kopiowania, gdy element `<pre>` zostanie zastąpiony lub przeniesiony do `.lumen-doc`.

Bloki kodu obsługują również magiczne komentarze wierszowe (`parseCodeDirectives` w
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (dodano w różnicy),
`[!code --]` (usunięto w różnicy) oraz `[!code focus]` w komentarzach `//`, `#` lub `/* */`.

## Inspekcja wywnioskowanych typów {#inspect-inferred-types}

Blok kodu z oznaczeniem `typescript twoslash` zleca analizę rzeczywistej usłudze językowej TypeScript. Znak daszka wskazuje symbol w poprzednim wierszu:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Powyższa adnotacja jest generowana podczas budowania tej witryny. Nie jest to ręcznie wpisana etykieta typu. Analiza wykorzystuje biblioteki standardowe dostarczone z kompilatorem w odizolowanym pliku wirtualnym; nie wykonuje kodu ani nie importuje zależności przestrzeni roboczej tej witryny.

## Dokumenty matematyczne {#mathematical-documents}

Matematyka w tekście, taka jak $E = mc^2$, oraz równania blokowe korzystają z KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Punkt wejścia klienta tej witryny importuje `@omnitron-dev/prism/components/research/styles.css`, dzięki czemu Vite publikuje współdzielony arkusz stylów matematycznych i jego czcionki razem z pozostałymi zasobami lokalnymi. Nie jest wymagany żaden zewnętrzny CDN z czcionkami.

### Formalne środowiska matematyczne i inteligentne odsyłacze {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` obsługuje dziesięć formalnych typów środowisk matematycznych
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) z
atrybutami `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` oraz `access`. Mechanizmy `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` i `QED_SYMBOL` odpowiadają za automatyczną numerację oraz łączenie
dowodów między dokumentami.

Śródtekstowe **inteligentne odsyłacze** (`@<domain>:<target>`, takie jak
`@thm:spectral-decomp` lub `@api:CorpusGraph#resolveAnchor`) są parsowane przez
`parseSmartRef` i `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) oraz rozwiązywane
względem grafu korpusu.

Aby przygotować artykuł naukowy, ustaw w `pdf.paperSections` wybrane identyfikatory dokumentów lub ścieżki źródłowe, a następnie uruchom:

```bash
lumen pdf --outDir papers
```

Polecenie zapisuje po jednym pliku PDF dla każdego wybranego dokumentu publicznego za pomocą kompilatora offline Typst (`compileTypst(ast, options)` z `@omnitron-dev/lumen-ast/typst`). Opcje `PdfOptions` / `TypstOptions` konfigurują parametry `paperSize` (domyślnie `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, niestandardowe `fontData` (do `16` plików / `32 MiB`), `timeoutMs` (domyślnie `30_000`, maksymalnie `120_000`) oraz `signal`. Wbudowane czcionki offline to `NewCM10-*`, `NewCMMath-Regular.otf` oraz `DejaVuSansMono.ttf`; sztywne limity ograniczają źródło Typst do `2 MiB`, wygenerowany plik PDF do `64 MiB`, pojedyncze równania do `32 KiB`, a współbieżność do `4` procesów roboczych. Katalog wyjściowy jest wymagany; pusty wybór dokumentów publicznych lub nieznany wpis w `pdf.paperSections` kończy się błędem jeszcze przed kompilacją. Identyfikatory dokumentów określają nazwy plików PDF w tym katalogu; ścieżki bezwzględne i próby wyjścia poza katalog są odrzucane. Nieobsługiwane polecenia matematyczne kończą się jawnym błędem. Makra HTML `katexMacros` nie definiują makr PDF; bloki diagramów zachowują w wyjściu PDF swój kod źródłowy.

Użyj polecenia `lumen types --outDir generated`, aby wyeksportować unie TypeScript dla publicznych identyfikatorów dokumentów, tras oraz identyfikatorów obiektów matematycznych. Celowo pusty korpus generuje unie typu `never`. Oba polecenia eksportu odrzucają błędy parsowania i zastępują całą poprzednią generację za pośrednictwem zweryfikowanego mechanizmu publikacji Lumen. Nieudana kompilacja zachowuje poprzednie pliki wyjściowe. Dla każdego eksportu używaj dedykowanego katalogu, odrębnego od katalogu wyjściowego witryny statycznej oraz jego katalogów nadrzędnych i podrzędnych.

Skonfigurowany katalog źródłowy (domyślnie `docs`) musi istnieć. Może być pusty, w tym w witrynie posiadającej treść wyłącznie w `pagesDir`; jawnie skonfigurowany katalog stron również musi istnieć. Brakujący katalog jest błędem, a nie pustym korpusem.

## Uruchamianie izolowanego przykładu {#run-an-isolated-example}

Ten fragment kodu JavaScript działa w dedykowanym wątku roboczym przeglądarki ze środowiskiem uruchomieniowym
QuickJS pozbawionym uprawnień. Nie ma dostępu do sieci, drzewa DOM, systemu plików ani poświadczeń hosta. Edycja
fragmentu zmienia wyłącznie ten lokalny przykład i nie wywołuje żadnej usługi Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Powyższy edytor uruchamia się z literałową wartością właściwości `code` z tego widżetu PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Uruchom początkowe wyrażenie, aby uzyskać `[2, 4, 6]`. Zmień mnożnik i uruchom je ponownie. Wyrażenie zresetujesz przez odświeżenie strony. Przekroczenie limitu czasu lub nieprawidłowe wyrażenie pojawią się w obszarze wyników; kolejne uruchomienie rozpoczyna świeże wykonanie.

Aplikacje osadzające własny interaktywny obszar testowy mogą korzystać z `NetronPlayground`
i `executeSandboxedCode` z pakietu `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Czytanie szerokich treści {#reading-wide-content}

Kod, tabele, diagramy oraz lista symboli API zachowują własne, natywne przewijanie. Wewnętrzne paski przewijania pozostają cienkie i pojawiają się po najechaniu kursorem lub ustawieniu fokusu klawiatury, nie zmieniając układu strony. Tryby dotykowe oraz tryb wysokiego kontrastu zachowują ich natywną widoczność. Użyj klawisza Tab, aby przejść do bloku kodu, tabeli lub diagramu, a następnie klawiszy strzałek do przewijania; drzewa plików korzystają ze swoich standardowych kontrolek rozwijania. Statyczny kod HTML pozostaje użyteczny również bez JavaScriptu po stronie klienta.

W tabeli Markdown wiersz myślników oddziela nagłówki kolumn. Dodaj dwukropek na końcu, aby wyrównać kolumnę liczbową do prawej, lub dwukropki po obu stronach, aby ją wyśrodkować. Niniejszy podręcznik zawiera poprawkę renderera Lumen, która zachowuje te ustawienia w formatach HTML i PDF. Jego lustrzana wersja Markdown utrzymuje oryginalne wyrównanie. Tabelę możesz sprawdzić na [liście pakietów](../reference/packages.md).

## Weryfikacja wyniku {#verify-the-result}

Uruchamiaj `lumen check` podczas tworzenia dokumentacji, a następnie zbuduj projekt i sprawdź rzeczywisty wynik. Akceptacja widżetu przez parser nie oznacza, że powiązany komponent z rejestru został załadowany — zweryfikuj to w podglądzie produkcyjnym. Sprawdź nawigację fokusem z klawiatury, wąskie okna widoku (viewport) oraz oba motywy kolorystyczne.

## Programowe punkty wejścia AST i UI {#programmatic-ast-and-ui}

Niestandardowe narzędzia budowania, edytory oraz interaktywne wyspy mogą bezpośrednio korzystać z bazowego kompilatora AST i prymitywów UI bez konieczności wywoływania CLI jako podprocesu:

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

`projectTextRange(input, leaf, rendered, space, range)` mapuje indeksowane od zera półotwarte zakresy UTF-16 (`LumenTextRange`) w obu kierunkach (`'text'` → `'source'` lub `'source'` → `'text'`), dopuszczając wyłącznie normalizację końców linii CRLF/CR → LF i zwracając `{ kind: 'unavailable', reason }`, gdy brakuje pozycji, tekst został przekształcony, granice są nieprawidłowe albo granica rozdziela parę CRLF lub parę surogatową.

| Punkt wejścia | Kluczowe eksporty |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, oraz strażniki typów AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (utrzymuje zaznaczenie z klawiatury i `aria-activedescendant` w granicach widocznych wierszy podczas przewijania), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Zobacz także {#see-also}

- [Granice architektury i weryfikacji](./architecture.md)
- [Działająca prezentacja](./showcase.md)
- [Przypadki użycia](./use-cases.md)
- [Budowanie tej witryny](./this-site.md)
