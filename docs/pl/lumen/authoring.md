---
id: "pl/lumen/authoring"
slug: "/pl/docs/lumen/authoring"
title: "Tworzenie treści w Lumen"
description: "Napisz stronę w Lumen z odnośnikami, kartami, uruchamialnymi przykładami, matematyką i diagramami."
locale: "pl"
canonicalId: "lumen/authoring"
canonicalSha256: "afbb65a7e399406a"
---

# Tworzenie treści w Lumen {#authoring-with-lumen}

Zadbaj o to, aby dokument był użyteczny jako statyczny kod HTML. Dodawaj wyspę tylko tam, gdzie interakcja pomaga czytelnikowi zbadać wynik.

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

Początkowy ukośnik sprawia, że `slug` staje się bezwzględną trasą witryny. Względny `slug` jest rozwiązywany względem katalogu dokumentu. Plik `index.md` używa swojej trasy nadrzędnej. Pole `id` nazywa dokument w korpusie i na pasku bocznym; jest niezależne od trasy publicznej.

Stosuj jawne identyfikatory nagłówków, gdy inne strony lub zewnętrzni czytelnicy polegają na odnośniku. Powtarzające się automatyczne nagłówki otrzymują unikalne przyrostki liczbowe. Zduplikowane jawne identyfikatory powodują błąd.

### Schemat metadanych frontmatter i projekcja dostępu {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, ze sztywnymi limitami
`MAX_DOCUMENT_BYTES` = `10 MiB` oraz `MAX_FRONTMATTER_BYTES` = `64 KiB`)
waliduje pola `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url` oraz `locale`.

Projekcja dostępu korzysta z `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) oraz `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), odrzucając w trybie
fail-closed nierozpoznane wartości błędem `FRONTMATTER_INVALID_ACCESS`. Możesz także
ograniczyć dostęp do pojedynczego nagłówka lub bloku za pomocą atrybutu `access` /
`data-access` — ograniczenie nagłówka usuwa całą jego sekcję oraz zagnieżdżone
podsekcje przed eksportem do formatu HTML, indeksu wyszukiwania lub Markdown.

## Jedno źródło, wielu odbiorców {#one-source-multiple-readers}

Lumen obsługuje sześć wbudowanych typów adnotacji (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) za pomocą składni `:::<kind>{title="..."}`:

:::note{title="Zachowaj widoczność kontraktu"}
Opisz własność stanu, wymagania wstępne, zachowanie w razie awarii oraz czyszczenie zasobów bezpośrednio obok przykładu. Wyszukiwarka i eksporty dla agentów widzą to samo publiczne drzewo dokumentu.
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

Otwórz **Diagram source** pod rysunkiem, aby zobaczyć kod wejściowy Mermaid. Jest to ten sam kod, który renderuje przeglądarka.

Diagramy Mermaid korzystają z rzeczywistego silnika przeglądarki, w tym z układów ELK.
Statyczny HTML zachowuje czytelne źródło diagramu. Klient rejestruje komponent
`MermaidDiagram` i ładuje silnik, gdy wyspa stanie się widoczna; nieprawidłowe
diagramy wyświetlają komunikat błędu i zachowują swój kod źródłowy. Wspólna
funkcja pomocnicza jest dostępna w `@omnitron-dev/lumen-ast/diagrams`. Wymaga ona
modelu DOM przeglądarki do renderowania SVG; eksporty do PDF i Markdown zachowują
obecnie źródło diagramu. Etykiety zawierające znaki interpunkcyjne ujmuj w cudzysłów,
na przykład `A["Infrastructure (Docker / bare-metal)"]`. Sekwencje ucieczki Mermaid
używają `#quot;` lub `#40;`, bez prefiksu `&` znanego z HTML. Na wąskich ekranach
przewijaj diagram poziomo lub rozwiń jego źródło.

## Drzewa plików {#file-trees}

Do prezentowania układów katalogów używaj wbudowanego bloku drzewa plików. Nazwy
plików zapisuj jako kod wbudowany, a opisy w zwykłym Markdownie. Od wersji Lumen
0.4.8 katalogi posiadające elementy podrzędne używają natywnych kontrolek
rozwijania dostępnych z klawiatury i są domyślnie rozwinięte.

:::filetree{title="my-service/"}
- `src/` — kod źródłowy aplikacji
  - `main.ts` — punkt wejścia
  - `modules/`
    - `users.module.ts` — moduł funkcji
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

Blok renderuje się jako statyczny kod HTML. Zagnieżdżone listy, nazwy plików i opisy
pozostają czytelne w wyszukiwarce oraz w eksportach do Markdown i PDF; pliki nie są
udawanymi odnośnikami. Jest to dyrektywa budowania Lumen. Prism ResearchEditor
zachowuje ją jako nieprzezroczysty kod źródłowy, a samodzielny czytnik ResearchDocument
zgłasza nieznaną dyrektywę zamiast renderować drzewo plików.

## Selektywne wyspy React {#selective-react-islands}

Widżet PDX deklaruje literałowe właściwości (props). Punkt wejścia klienta witryny rejestruje powiązany komponent React w `LumenShell`, a współdzielone środowisko wykonawcze portalu aktywuje go przy zadeklarowanym wyzwalaczu.

```jsx
<ApiExplorer hydrate="load" />
```

[Eksplorator API](../reference/api-index.mdx) tej witryny jest działającą wyspą opartą na wygenerowanym publicznym rejestrze eksportów. Pozostała część dokumentu pozostaje wyrenderowana po stronie serwera i jest czytelna bez JavaScriptu.

Obsługiwane wyzwalacze aktywacji to `load`, `idle`, `visible`, `interaction` oraz
niestandardowe wyzwalacze zdarzeń DOM (`on<event>`, np. `onopen-inspector`, obsługiwane
przez `setupEventTrigger`).
Właściwości (props) przekraczają ścisłą granicę JSON współdzieloną przez SSR i
przeglądarkę za pośrednictwem `@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES`
= `256 KiB`, maksymalnie `64` poziomy zagnieżdżenia). Nieobsługiwane wartości, cykle
i zbyt duże obiekty właściwości powodują jawny błąd; nie są po cichu konwertowane na
inne wartości. Dowolne wyrażenia w dokumencie nie są kodem aplikacji. Importuj i
rejestruj komponenty aplikacji w zaufanym punkcie wejścia klienta.

## Źródło komponentu {#component-source}

Użyj komponentu `ComponentExample` z pakietu `@omnitron-dev/lumen-ui/blocks`, aby umieścić zaufany podgląd React bezpośrednio obok dokładnego modułu, który go implementuje:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Wymagania dotyczące wersji"}
`ComponentExample`, natywna sekcja Source oraz przycisk Reset są dostępne od wersji Lumen 0.4.8. Izolacja błędów podglądu, progresywne podświetlanie składni oraz punkt wejścia `@omnitron-dev/lumen-ast/highlight` wymagają wersji Lumen 0.4.9 lub nowszej.
:::

Sekcja Source korzysta z natywnego elementu rozwijanego i pozostaje czytelna przed hydracją. Przycisk Reset ponownie montuje podgląd, pozostawiając kod źródłowy otwarty; błąd renderowania po stronie klienta pozostaje wewnątrz podglądu, dzięki czemu Source i Reset nadal działają. Przycisk kopiowania zachowuje oryginalny tekst, komentarze i znaki nowej linii. [Katalog Prism](../frontend/prism/components.md) korzysta z tej samej ramki.

`CodeBlock` dodaje kolory składni dla trybu jasnego i ciemnego, gdy jego kod źródłowy stanie się widoczny. Korzysta z bezpiecznego dla przeglądarki punktu wejścia `@omnitron-dev/lumen-ast/highlight`, który eksportuje funkcję `highlightCode(code, language?, { signal? })` oraz literałowe typy tokenów, a także ładuje żądaną gramatykę języka na żądanie. Przekazanie obiektu `AbortSignal` współdzieli pobieranie gramatyki między wywołującymi i pomija tokenizację, gdy nawigacja lub zmiana właściwości zastąpi blok (`CodeBlock` automatycznie przekazuje sygnał powiązany z zakresem efektu). Kompilator TypeScript oraz Twoslash pozostają poza pakietem klienta. Nieznane języki są renderowane jako zwykły tekst; nieudane pobranie gramatyki wyświetla komunikat stanu obok pełnego kodu źródłowego.

Od wersji 0.4.12 kolorowanie składni nie zależy od obciążenia maszyny. Tokenizacja korzysta z deterministycznego budżetu wejściowego: maksymalnie 2500 wierszy (pierwsze 400 w przypadku większych bloków), 2048 znaków na wiersz oraz 131 072 znaków łącznie. Zatrzymuje się przed pierwszym wierszem przekraczającym budżet i zachowuje ten wiersz oraz cały dalszy kod jako pojedynczy węzeł zwykłego tekstu, z zachowaniem dokładnych jednostek kodowych UTF-16 oraz końców linii `\n`/`\r\n`/`\r`. Kopiowanie zawsze zachowuje pełny oryginalny kod źródłowy oraz znaki końca linii. Kontroler przycisków kopiowania w `LumenShell` (`DocumentCode`) śledzi własność elementów nadrzędnych przyrostowo w strukturze `WeakMap` (niepowiązane usunięcia w drzewie DOM nie powodują ponownego skanowania bloków kodu), ukrywa przyciski kopiowania wewnątrz obszarów `contenteditable="true"` i przywraca je po zakończeniu trybu edycji, a także czysto aktualizuje cele kopiowania po zastąpieniu elementu `<pre>` lub przeniesieniu go do `.lumen-doc`.

Bloki kodu obsługują także specjalne komentarze wierszowe (`parseCodeDirectives` w
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (dodana linia w diffie),
`[!code --]` (usunięta linia w diffie) oraz `[!code focus]` w komentarzach `//`, `#`
lub `/* */`.

## Inspekcja wywnioskowanych typów {#inspect-inferred-types}

Blok kodu `typescript twoslash` zleca analizę rzeczywistej usłudze językowej TypeScript. Znak daszka (`^`) wskazuje symbol w poprzedzającym wierszu:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Powyższa adnotacja jest generowana podczas budowania tej witryny. Nie jest to ręcznie wpisana etykieta typu. Analiza korzysta ze standardowych bibliotek dołączonych do kompilatora w odizolowanym pliku wirtualnym; nie wykonuje kodu ani nie importuje zależności przestrzeni roboczej tej witryny.

## Dokumenty matematyczne {#mathematical-documents}

Matematyka w tekście, taka jak $E = mc^2$, oraz równania blokowe korzystają z biblioteki KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Punkt wejścia klienta tej witryny importuje plik `@omnitron-dev/prism/components/research/styles.css`, dzięki czemu Vite publikuje współdzielony arkusz stylów matematycznych i jego czcionki wraz z pozostałymi lokalnymi zasobami. Zewnętrzny CDN z czcionkami nie jest wymagany.

### Formalne środowiska matematyczne i inteligentne odsyłacze krzyżowe {#formal-math-and-smart-refs}

Pakiet `@omnitron-dev/lumen-ast` obsługuje dziesięć typów formalnych środowisk
matematycznych (`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) z atrybutami
`id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`, `axiom`,
`deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`, `of`/`for` oraz
`access`. `MathNumberingEngine`, `resolveProofLink`, `generateMathAnchor` i
`QED_SYMBOL` odpowiadają za automatyczną numerację oraz łączenie dowodów pomiędzy
dokumentami.

Wbudowane **inteligentne odsyłacze krzyżowe** (`@<domain>:<target>`, takie jak
`@thm:spectral-decomp` czy `@api:CorpusGraph#resolveAnchor`) są parsowane przez
`parseSmartRef` oraz `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) i rozwiązywane
względem grafu korpusu.

Aby wygenerować publikację, ustaw `pdf.paperSections` na wybrane identyfikatory dokumentów lub ścieżki źródłowe, a następnie uruchom:

```bash
lumen pdf --outDir papers
```

Polecenie zapisuje po jednym pliku PDF dla każdego wybranego dokumentu publicznego za pomocą działającego offline kompilatora Typst (`compileTypst(ast, options)` z `@omnitron-dev/lumen-ast/typst`). Opcje `PdfOptions` / `TypstOptions` konfigurują `paperSize` (domyślnie `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, niestandardowe `fontData` (do `16` plików / `32 MiB`), `timeoutMs` (domyślnie `30_000`, maksymalnie `120_000`) oraz `signal`. Dołączone czcionki offline to `NewCM10-*`, `NewCMMath-Regular.otf` i `DejaVuSansMono.ttf`; sztywne limity ograniczają kod źródłowy Typst do `2 MiB`, wygenerowany plik PDF do `64 MiB`, pojedyncze równania do `32 KiB`, a współbieżność do `4` workerów. Katalog wyjściowy jest wymagany; pusty wybór dokumentów publicznych lub nieznany wpis w `pdf.paperSections` powoduje błąd jeszcze przed kompilacją. Identyfikatory dokumentów wyznaczają nazwy plików PDF w tym katalogu; ścieżki bezwzględne i próby wyjścia poza katalog (traversal) są odrzucane. Nieobsługiwane polecenia matematyczne kończą się jawnym błędem. Makra `katexMacros` z HTML nie definiują makr PDF; bloki diagramów zachowują w wyjściowym pliku PDF swój kod źródłowy.

Użyj polecenia `lumen types --outDir generated`, aby wyeksportować unie typów TypeScript dla publicznych identyfikatorów dokumentów, tras oraz identyfikatorów obiektów matematycznych. Celowo pusty korpus generuje unie typu `never`. Oba polecenia eksportu odrzucają błędy parsowania i zastępują całą poprzednią generację za pośrednictwem zweryfikowanego publikatora Lumen. Nieudana kompilacja zachowuje poprzednie wyniki. Dla każdego eksportu używaj osobnego katalogu, odseparowanego od katalogu wyjściowego witryny statycznej oraz jego katalogów nadrzędnych i podrzędnych.

Skonfigurowany katalog źródłowy (domyślnie `docs`) musi istnieć. Może być pusty, w tym w przypadku witryny zawierającej treści wyłącznie w `pagesDir`; jawnie skonfigurowany katalog stron również musi istnieć. Brakujący katalog jest błędem, a nie pustym korpusem.

## Uruchamianie odizolowanego przykładu {#run-an-isolated-example}

Ten fragment kodu JavaScript działa w dedykowanym workerze przeglądarki ze środowiskiem
wykonawczym QuickJS pozbawionym uprawnień. Nie ma dostępu do sieci, drzewa DOM, systemu
plików ani poświadczeń hosta. Edycja fragmentu zmienia wyłącznie ten lokalny przykład
i nie wywołuje żadnej usługi Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Powyższy edytor startuje z literałową wartością `code` z tego widżetu PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Uruchom początkowe wyrażenie, aby uzyskać wynik `[2, 4, 6]`. Zmień mnożnik i uruchom je ponownie. Wyrażenie zresetujesz, przeładowując stronę. Przekroczenie limitu czasu lub nieprawidłowe wyrażenie pojawi się w obszarze wyniku; kolejne uruchomienie rozpoczyna świeże wykonanie.

Aplikacje osadzające własne interaktywne środowisko testowe mogą korzystać z
`NetronPlayground` oraz `executeSandboxedCode` z pakietu `@omnitron-dev/lumen-ui`
(`mode: 'local' | 'server'`, `execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Czytanie szerokich treści {#reading-wide-content}

Kod, tabele, diagramy oraz lista symboli API zachowują własne natywne przewijanie.
Wewnętrzne paski przewijania pozostają wąskie i pojawiają się po najechaniu kursorem lub ustawieniu fokusu klawiaturą bez
zmiany układu strony. Tryby dotykowe oraz wysokiego kontrastu zachowują natywną widoczność pasków.
Użyj klawisza Tab, aby przejść do bloku kodu, tabeli lub diagramu, a następnie klawiszy strzałek do przewijania; drzewa
plików korzystają ze swoich standardowych kontrolek rozwijania. Statyczny kod HTML pozostaje użyteczny
bez JavaScriptu po stronie klienta.

W tabeli Markdown linia myślników wyznacza nagłówki kolumn. Dodaj dwukropek na końcu, aby wyrównać kolumnę liczbową do prawej, lub dwukropki po obu stronach, aby ją wyśrodkować. Niniejszy podręcznik zawiera poprawkę renderera Lumen, która zachowuje te ustawienia w formatach HTML oraz PDF. Jego lustrzana wersja w Markdownie zachowuje oryginalne wyrównanie. Możesz zobaczyć tę tabelę na [liście pakietów](../reference/packages.md).

## Weryfikacja wyniku {#verify-the-result}

Podczas pisania uruchamiaj polecenie `lumen check`, a następnie zbuduj dokumentację i sprawdź faktyczny wynik. To, że parser akceptuje dany widżet, nie stanowi dowodu na poprawne wczytanie przypisanego mu komponentu; przetestuj go w podglądzie produkcyjnym. Sprawdź nawigację fokusem klawiatury, wąskie okna przeglądarki oraz oba motywy kolorystyczne.

## Programistyczne punkty wejścia AST i UI {#programmatic-ast-and-ui}

Niestandardowe narzędzia budowania, edytory oraz wyspy interaktywne mogą bezpośrednio korzystać z bazowego
kompilatora AST i prymitywów UI bez wywoływania CLI w osobnej powłoce:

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

Funkcja `projectTextRange(input, leaf, rendered, space, range)` mapuje indeksowane od zera
lewostronnie domknięte zakresy UTF-16 (`LumenTextRange`) w obu kierunkach (`'text'` →
`'source'` lub `'source'` → `'text'`), dopuszczając wyłącznie normalizację końców linii CRLF/CR → LF
i zwracając `{ kind: 'unavailable', reason }`, gdy brakuje pozycji,
tekst został przekształcony, granice są nieprawidłowe lub granica rozdziela
parę CRLF albo parę surogatową.

| Punkt wejścia | Kluczowe eksporty |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Zobacz także {#see-also}

- [Architektura i granice weryfikacji](./architecture.md)
- [Działająca prezentacja możliwości](./showcase.md)
- [Przypadki użycia](./use-cases.md)
- [Budowanie tej witryny](./this-site.md)
