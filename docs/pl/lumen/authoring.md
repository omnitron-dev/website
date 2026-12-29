---
id: "pl/lumen/authoring"
slug: "/pl/docs/lumen/authoring"
title: "Tworzenie dokumentów w Lumen"
description: "Napisz stronę Lumen z linkami, kartami, uruchamialnymi przykładami, matematyką i diagramami."
locale: "pl"
canonicalId: "lumen/authoring"
canonicalSha256: "29e39ba6d4d8916a"
---

# Tworzenie dokumentów w Lumen {#authoring-with-lumen}

Dbaj o to, aby dokument był użyteczny jako statyczny HTML. Dodawaj wyspę tam, gdzie interakcja pomaga czytelnikowi zbadać wynik.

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

Początkowy ukośnik sprawia, że `slug` staje się bezwzględną trasą witryny. Względny slug jest rozwiązywany względem katalogu dokumentu. Plik `index.md` używa swojej trasy nadrzędnej. `id` nazywa dokument w korpusie i na pasku bocznym; jest ono oddzielne od trasy publicznej.

Używaj jawnych identyfikatorów nagłówków, gdy inne strony lub zewnętrzni czytelnicy polegają na danym linku. Powtarzające się automatyczne nagłówki otrzymują unikalne przyrostki liczbowe. Zduplikowane jawne identyfikatory stanowią błąd.

### Schemat frontmatter i projekcja dostępu {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, z twardymi limitami
`MAX_DOCUMENT_BYTES` = `10 MiB` oraz `MAX_FRONTMATTER_BYTES` = `64 KiB`)
waliduje pola `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` oraz `custom_edit_url` (z `.passthrough()`,
przez które dodatkowe klucze, takie jak `locale`, przechodzą do modułu ładującego korpus).

Projekcja dostępu wykorzystuje `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) oraz `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), kończąc się
bezpiecznym odrzuceniem z błędem `FRONTMATTER_INVALID_ACCESS` w przypadku nierozpoznanych wartości. Możesz również ograniczyć
pojedynczy nagłówek lub blok za pomocą atrybutu `access` / `data-access` —
ograniczenie nagłówka usuwa całą jego sekcję wraz z zagnieżdżonymi podsekcjami przed
eksportem do HTML, wyszukiwarki lub Markdown.

## Jedno źródło, wielu odbiorców {#one-source-multiple-readers}

Lumen obsługuje sześć wbudowanych rodzajów adnotacji (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) przy użyciu składni `:::<kind>{title="..."}`:

:::note{title="Zachowaj widoczność kontraktu"}
Określ własność stanu, wymagania wstępne, zachowanie w razie błędu oraz sprzątanie obok przykładu. Wyszukiwarka i eksporty dla agentów widzą to samo publiczne drzewo dokumentu.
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

Otwórz **Źródło diagramu** poniżej rysunku, aby zobaczyć jego źródło Mermaid. Jest to ten sam kod wejściowy, który renderuje przeglądarka.

Diagramy Mermaid korzystają z prawdziwego silnika przeglądarki, w tym z jego układów ELK. Statyczny
HTML zachowuje czytelne źródło diagramu. Klient rejestruje `MermaidDiagram` i
ładuje silnik, gdy wyspa staje się widoczna; nieprawidłowe diagramy wyświetlają błąd
i zachowują swoje źródło. Współdzielona funkcja pomocnicza jest dostępna w
`@omnitron-dev/lumen-ast/diagrams`. Wymaga ona modelu DOM przeglądarki do renderowania SVG;
eksporty do PDF i Markdown obecnie zachowują źródło diagramu. Etykiety ze znakami interpunkcyjnymi umieszczaj w cudzysłowie, na przykład `A["Infrastructure (Docker / bare-metal)"]`. Kody ucieczki Mermaid używają `#quot;` lub `#40;`, bez prefiksu HTML `&`. Na wąskich ekranach przewijaj diagram w poziomie lub rozwiń jego źródło.

## Drzewa plików {#file-trees}

Używaj wbudowanego bloku drzewa plików do prezentowania układów katalogów. Nazwy plików zapisuj jako kod w tekście,
a opisy w zwykłym Markdown. Od wersji Lumen 0.4.8 foldery z elementami
podrzędnymi używają natywnych kontrolek rozwijania dostępnych z klawiatury i są domyślnie rozwinięte.

:::filetree{title="my-service/"}
- `src/` — źródło aplikacji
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

Blok renderuje się jako statyczny HTML. Zagnieżdżone listy, nazwy plików i adnotacje pozostają
czytelne w wyszukiwarce oraz w eksportach do Markdown i PDF; pliki nie są udawanymi linkami.
Jest to dyrektywa budowania Lumen. Prism ResearchEditor zachowuje ją jako nieprzezroczyste
źródło; samodzielny czytnik ResearchDocument zgłasza nieznaną dyrektywę
zamiast renderować drzewo plików.

## Selektywne wyspy React {#selective-react-islands}

Widżet PDX deklaruje dosłowne właściwości (props). Punkt wejścia klienta witryny rejestruje odpowiadający mu komponent React w `LumenShell`, a współdzielone środowisko uruchomieniowe portalu aktywuje go przy zadeklarowanym wyzwalaczu.

```jsx
<ApiExplorer hydrate="load" />
```

[Eksplorator API](../reference/api-index.mdx) tej witryny to działająca wyspa wspierana przez wygenerowany publiczny rejestr eksportów. Reszta dokumentu pozostaje wyrenderowana po stronie serwera i czytelna bez JavaScriptu.

Obsługiwane wyzwalacze aktywacji to `load`, `idle`, `visible`, `interaction` oraz
niestandardowe wyzwalacze zdarzeń DOM (`on<event>`, np. `onopen-inspector`, obsługiwane przez
`setupEventTrigger`).
Właściwości (props) przekraczają ścisłą granicę JSON współdzieloną przez SSR i przeglądarkę za pośrednictwem
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, maks.
`64` poziomy zagnieżdżenia). Nieobsługiwane wartości, cykle i zbyt duże właściwości
powodują jawny błąd; nie są po cichu konwertowane na inne wartości. Dowolne wyrażenia w dokumencie nie są kodem aplikacji. Importuj i rejestruj komponenty aplikacji w zaufanym punkcie wejścia klienta.

## Źródło komponentu {#component-source}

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
`ComponentExample`, jego natywna kontrolka rozwijania Źródła oraz kontrolka Resetuj są dostępne od wersji Lumen 0.4.8. Izolacja błędów podglądu, progresywne podświetlanie składni oraz punkt wejścia `@omnitron-dev/lumen-ast/highlight` wymagają wersji Lumen 0.4.9 lub nowszej.
:::

Źródło używa natywnej kontrolki rozwijania i pozostaje czytelne przed hydracją. Resetuj ponownie montuje podgląd, pozostawiając źródło otwarte; błąd renderowania po stronie klienta pozostaje w podglądzie, dzięki czemu Źródło i Resetuj nadal są dostępne. Kontrolka kopiowania zachowuje oryginalny tekst, komentarze i znaki nowej linii. Z tej samej ramki korzysta [katalog Prism](../frontend/prism/components.md).

`CodeBlock` dodaje jasne i ciemne kolory składni, gdy jego źródło staje się widoczne. Korzysta z bezpiecznego dla przeglądarki punktu wejścia `@omnitron-dev/lumen-ast/highlight`, który eksportuje `highlightCode(code, language?, { signal? })` oraz dosłowne typy tokenów, a także ładuje żądaną gramatykę języka na żądanie. Przekazanie `AbortSignal` współdzieli pobieranie gramatyki między wywołującymi, jednocześnie pomijając tokenizację, gdy nawigacja lub zmiana właściwości zastąpią blok (`CodeBlock` automatycznie przekazuje sygnał o zakresie efektu). Kompilator TypeScript i Twoslash pozostają poza paczką kliencką. Nieznane języki pozostają zwykłym tekstem; nieudane pobranie gramatyki wyświetla status obok kompletnego źródła.

Od wersji 0.4.12 kolory składni są niezależne od obciążenia maszyny. Tokenizacja korzysta z deterministycznego budżetu wejściowego: do 2 500 linii (pierwsze 400 dla większych bloków), 2 048 znaków na linię oraz 131 072 znaków łącznie. Zatrzymuje się przed pierwszą linią przekraczającą budżet i zachowuje tę linię oraz cały dalszy kod źródłowy jako pojedynczy węzeł zwykłego tekstu, utrzymując dokładne jednostki kodu UTF-16 oraz końce linii `\n`/`\r\n`/`\r`. Kopiowanie zawsze zachowuje pełne oryginalne źródło oraz końce linii. Kontroler przycisków kopiowania w `LumenShell` (`DocumentCode`) śledzi własność hosta przyrostowo w strukturze `WeakMap` (niepowiązane usunięcia z DOM nie powodują ponownego skanowania bloków kodu), ukrywa kontrolki kopiowania wewnątrz obszarów `contenteditable="true"` i przywraca je po zakończeniu trybu edycji, a także czysto aktualizuje cele kopiowania, gdy element `<pre>` zostanie zastąpiony lub przeniesiony do `.lumen-doc`.

Bloki kodu obsługują również magiczne komentarze liniowe (`parseCodeDirectives` w
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (dodano w diff),
`[!code --]` (usunięto w diff) oraz `[!code focus]` w komentarzach `//`, `#` lub `/* */`.

## Inspekcja wywnioskowanych typów {#inspect-inferred-types}

Blok kodu `typescript twoslash` żąda analizy z rzeczywistej usługi językowej TypeScript. Daszek wskazuje symbol w poprzedniej linii:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Powyższa adnotacja jest generowana podczas budowania tej witryny. Nie jest to ręcznie napisana etykieta typu. Analiza wykorzystuje standardowe biblioteki spakietowane z kompilatorem w samodzielnym pliku wirtualnym; nie wykonuje kodu ani nie importuje zależności przestrzeni roboczej tej witryny.

## Dokumenty matematyczne {#mathematical-documents}

Matematyka śródtekstowa, taka jak $E = mc^2$, oraz równania blokowe wykorzystują KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Punkt wejścia klienta tej witryny importuje `@omnitron-dev/prism/components/research/styles.css`, dzięki czemu Vite publikuje współdzielony arkusz stylów matematycznych i jego czcionki razem z pozostałymi zasobami lokalnymi. Nie jest wymagany żaden CDN czcionek.

### Formalne środowiska matematyczne i inteligentne odsyłacze {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` obsługuje dziesięć typów formalnych środowisk matematycznych
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) z
atrybutami `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` oraz `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` i `QED_SYMBOL` obsługują automatyczną numerację oraz linkowanie dowodów między dokumentami.

Śródtekstowe **inteligentne odsyłacze** (`@<domain>:<target>`, takie jak
`@thm:spectral-decomp` lub `@api:CorpusGraph#resolveAnchor`) są parsowane przez
`parseSmartRef` i `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) oraz rozwiązywane
względem grafu korpusu.

W przypadku publikacji ustaw `pdf.paperSections` na wybrane identyfikatory dokumentów lub ścieżki źródłowe, a następnie uruchom:

```bash
lumen pdf --outDir papers
```

Polecenie zapisuje jeden plik PDF dla każdego wybranego dokumentu publicznego przy użyciu działającego offline kompilatora Typst (`compileTypst(ast, options)` z `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` konfigurują `paperSize` (domyślnie `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, niestandardowe `fontData` (do `16` plików / `32 MiB`), `timeoutMs` (domyślnie `30_000`, maks. `120_000`) oraz `signal`. Dołączone czcionki offline to `NewCM10-*`, `NewCMMath-Regular.otf` i `DejaVuSansMono.ttf`; twarde limity ograniczają kod źródłowy Typst do `2 MiB`, wygenerowany plik PDF do `64 MiB`, pojedyncze równania do `32 KiB`, a współbieżność do `4` workerów. Katalog wyjściowy jest wymagany; pusty wybór publicznych dokumentów lub nieznany wpis w `pdf.paperSections` kończy się błędem przed kompilacją. Identyfikatory dokumentów określają nazwy plików PDF w tym katalogu; ścieżki bezwzględne oraz wyjście poza katalog (traversal) są odrzucane. Nieobsługiwane polecenia matematyczne kończą się jawnym błędem. Makra HTML `katexMacros` nie definiują makr PDF; bloki diagramów zachowują swoje źródło w pliku wyjściowym PDF.

Użyj `lumen types --outDir generated`, aby wyeksportować unie TypeScript publicznych identyfikatorów dokumentów, tras oraz identyfikatorów obiektów matematycznych. Celowo pusty korpus generuje unie typu `never`. Oba polecenia eksportu odrzucają błędy parsowania i zastępują całą poprzednią generację poprzez zweryfikowany mechanizm publikacji Lumen. Nieudana kompilacja zachowuje poprzednie wyniki. Dla każdego eksportu używaj dedykowanego katalogu, oddzielnego od katalogu wyjściowego witryny statycznej oraz jego katalogów nadrzędnych i podrzędnych.

Skonfigurowany katalog źródłowy (domyślnie `docs`) musi istnieć. Może być pusty, w tym w przypadku witryny zawierającej treść wyłącznie w `pagesDir`; jawnie skonfigurowany katalog stron również musi istnieć. Brakujący katalog jest błędem, a nie pustym korpusem.

## Uruchamianie odizolowanego przykładu {#run-an-isolated-example}

Ten fragment kodu JavaScript działa w dedykowanym workerze przeglądarki z pozbawionym uprawnień
środowiskiem uruchomieniowym QuickJS. Nie ma dostępu do sieci, modelu DOM, systemu plików ani poświadczeń hosta. Edycja
fragmentu zmienia wyłącznie ten lokalny przykład; nie wywołuje żadnej usługi Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Powyższy edytor rozpoczyna pracę z dosłowną wartością `code` z tego widżetu PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Uruchom początkowe wyrażenie, aby uzyskać `[2, 4, 6]`. Zmień mnożnik i uruchom ponownie. Zresetuj wyrażenie, przeładowując stronę. Przekroczenie limitu czasu lub nieprawidłowe wyrażenie pojawi się w obszarze wyników; kolejne uruchomienie rozpoczyna świeże wykonanie.

Aplikacje osadzające własny interaktywny playground mogą używać `NetronPlayground`
oraz `executeSandboxedCode` z `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Czytanie szerokiej treści {#reading-wide-content}

Kod, tabele, diagramy oraz lista symboli API zachowują własne, natywne przewijanie.
Wewnętrzne paski przewijania pozostają cienkie i pojawiają się po najechaniu kursorem lub ustawieniu fokusu klawiatury bez
zmiany układu strony. Tryby dotykowy i wysokiego kontrastu zachowują natywną widoczność.
Użyj klawisza Tab, aby przejść do bloku kodu, tabeli lub diagramu, a następnie klawiszy strzałek do przewijania; drzewa
plików korzystają ze swoich standardowych kontrolek rozwijania. Statyczny kod HTML pozostaje użyteczny
bez JavaScriptu po stronie klienta.

W tabeli Markdown wiersz myślników wyznacza nagłówki kolumn. Dodaj dwukropek na końcu, aby wyrównać kolumnę liczbową do prawej, lub dwukropki na obu końcach, aby ją wyśrodkować. Ten podręcznik zawiera poprawkę renderera Lumen, która zachowuje te ustawienia w formatach HTML i PDF. Jego odpowiednik w Markdown zachowuje oryginalne wyrównanie. Tabelę możesz sprawdzić na [liście pakietów](../reference/packages.md).

## Weryfikacja wyniku {#verify-the-result}

Uruchamiaj `lumen check` podczas pisania, a następnie zbuduj i sprawdź rzeczywisty wynik. Akceptacja widżetu przez parser nie dowodzi wczytania zarejestrowanego komponentu; przetestuj go w podglądzie produkcyjnym. Sprawdź fokus klawiatury, wąskie okna widoku oraz oba motywy kolorystyczne.

## Programistyczne punkty wejścia AST i UI {#programmatic-ast-and-ui}

Niestandardowe narzędzia budowania, edytory i interaktywne wyspy mogą korzystać
z bazowego kompilatora AST oraz prymitywów UI bezpośrednio, bez wywoływania CLI z powłoki:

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

`projectTextRange(input, leaf, rendered, space, range)` mapuje indeksowane od zera
półotwarte zakresy UTF-16 (`LumenTextRange`) w obu kierunkach (`'text'` →
`'source'` lub `'source'` → `'text'`), dopuszczając wyłącznie normalizację końców linii CRLF/CR → LF
i zwracając `{ kind: 'unavailable', reason }`, gdy brakuje pozycji,
tekst został przekształcony, granice są nieprawidłowe lub granica rozdziela
sekwencję CRLF albo parę surogatową.

| Punkt wejścia | Kluczowe eksporty |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, oraz strażniki typów AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`, `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Zobacz także {#see-also}

- [Architektura i granice weryfikacji](./architecture.md)
- [Działająca prezentacja](./showcase.md)
- [Przypadki użycia](./use-cases.md)
- [Budowanie tej witryny](./this-site.md)
