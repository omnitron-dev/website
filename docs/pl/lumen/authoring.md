---
id: "pl/lumen/authoring"
slug: "/pl/docs/lumen/authoring"
title: "Tworzenie dokumentacji w Lumen"
description: "Napisz stronę Lumen z odnośnikami, kartami, uruchamialnymi przykładami, wzorami matematycznymi i diagramami."
locale: "pl"
canonicalId: "lumen/authoring"
canonicalSha256: "9970072231ae2dae"
---

# Tworzenie dokumentacji w Lumen {#authoring-with-lumen}

Zadbaj o to, aby dokument był użyteczny jako statyczny kod HTML. Dodaj wyspę tam, gdzie interakcja pomaga czytelnikowi przeanalizować wynik.

## Stabilne ścieżki i nagłówki {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Początkowy ukośnik sprawia, że `slug` staje się bezwzględną ścieżką w witrynie. Względny `slug` jest rozwiązywany względem katalogu dokumentu. Plik `index.md` używa ścieżki nadrzędnej. Pole `id` nazywa dokument w korpusie i panelu bocznym; jest niezależne od ścieżki publicznej.

Używaj jawnych identyfikatorów nagłówków, gdy inne strony lub zewnętrzni czytelnicy polegają na danym odnośniku. Powtarzające się automatyczne nagłówki otrzymują unikalne przyrostki liczbowe. Zduplikowane jawne identyfikatory powodują błędy.

### Schemat metadanych frontmatter i projekcja dostępu {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, ze sztywnymi limitami
`MAX_DOCUMENT_BYTES` = `10 MiB` oraz `MAX_FRONTMATTER_BYTES` = `64 KiB`)
waliduje pola `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url` oraz `locale`.

Projekcja dostępu wykorzystuje `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) oraz `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), działając w trybie
fail-closed z błędem `FRONTMATTER_INVALID_ACCESS` dla nierozpoznanych wartości. Możesz
również ograniczyć dostęp do pojedynczego nagłówka lub bloku za pomocą atrybutu `access` /
`data-access` — ograniczenie nagłówka usuwa całą jego sekcję wraz z zagnieżdżonymi
podsekcjami przed eksportem do HTML, indeksu wyszukiwania lub Markdown.

## Jedno źródło, wielu odbiorców {#one-source-multiple-readers}

Lumen obsługuje sześć wbudowanych rodzajów bloków informacyjnych (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) w składni `:::<kind>{title="..."}`:

:::note{title="Utrzymuj kontrakt w widocznym miejscu"}
Określ własność stanu, wymagania wstępne, zachowanie w razie błędu oraz procedurę czyszczenia bezpośrednio przy przykładzie. Wyszukiwarka i eksporty dla agentów widzą to samo publiczne drzewo dokumentu.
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

Diagramy Mermaid korzystają z rzeczywistego silnika w przeglądarce, w tym z układów ELK. Statyczny
kod HTML zachowuje czytelne źródło diagramu. Klient rejestruje komponent `MermaidDiagram` i
ładuje silnik, gdy wyspa staje się widoczna; nieprawidłowe diagramy wyświetlają błąd
i zachowują swoje źródło. Współdzielony moduł pomocniczy jest dostępny w
`@omnitron-dev/lumen-ast/diagrams`. Do renderowania SVG wymaga on drzewa DOM przeglądarki;
eksporty PDF i Markdown obecnie zachowują źródło diagramu. Etykiety zawierające znaki interpunkcyjne należy ujmować w cudzysłów, na przykład `A["Infrastructure (Docker / bare-metal)"]`. Sekwencje ucieczki Mermaid używają `#quot;` lub `#40;` bez prefiksu HTML `&`. Na wąskich ekranach przewijaj diagram w poziomie lub rozwiń jego źródło.

## Drzewa plików {#file-trees}

Do prezentacji struktury katalogów używaj wbudowanego bloku drzewa plików. Nazwy plików zapisuj jako
kod śródliniowy, a opisy w zwykłym Markdownie. Od wersji Lumen 0.4.8 foldery posiadające
elementy podrzędne używają natywnych kontrolek rozwijania obsługiwanych z klawiatury i są domyślnie rozwinięte.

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
Jest to dyrektywa budowania Lumen. Edytor Prism ResearchEditor zachowuje ją jako nieprzetworzone
źródło; samodzielny czytnik ResearchDocument zgłasza nieznaną dyrektywę
zamiast renderować drzewo plików.

## Selektywne wyspy React {#selective-react-islands}

Widżet PDX deklaruje literałowe właściwości (props). Punkt wejścia klienta witryny rejestruje jego komponent React w `LumenShell`; współdzielone środowisko uruchomieniowe portalu aktywuje go przy zadeklarowanym wyzwalaczu.

```jsx
<ApiExplorer hydrate="load" />
```

[Eksplorator API](../reference/api-index.mdx) tej witryny to działająca wyspa oparta na wygenerowanym publicznym rejestrze eksportów. Pozostała część dokumentu jest renderowana po stronie serwera i pozostaje czytelna bez JavaScriptu.

Obsługiwane wyzwalacze aktywacji to `load`, `idle`, `visible`, `interaction` oraz
niestandardowe wyzwalacze zdarzeń DOM (`on<event>`, np. `onopen-inspector`, obsługiwane przez
`setupEventTrigger`).
Właściwości przekraczają ścisłą granicę JSON współdzieloną między SSR a przeglądarką za pośrednictwem
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, maksymalnie
`64` poziomy zagnieżdżenia). Nieobsługiwane wartości, cykle i zbyt duże właściwości
kończą się jawnym błędem; nie są po cichu konwertowane na inne wartości. Dowolne wyrażenia w dokumencie nie są kodem aplikacji. Importuj i rejestruj komponenty aplikacji w zaufanym punkcie wejścia klienta.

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
`ComponentExample`, jego natywna kontrolka rozwijania Source oraz przycisk Reset są dostępne od wersji Lumen 0.4.8. Izolacja błędów podglądu, progresywne podświetlanie składni oraz punkt wejścia `@omnitron-dev/lumen-ast/highlight` wymagają wersji Lumen 0.4.9 lub nowszej.
:::

Sekcja Source korzysta z natywnego elementu rozwijanego i pozostaje czytelna przed hydracją. Przycisk Reset ponownie montuje podgląd, pozostawiając źródło otwarte; błąd renderowania po stronie klienta jest zatrzymywany wewnątrz podglądu, dzięki czemu Source i Reset pozostają dostępne. Kontrolka kopiowania zachowuje oryginalny tekst, komentarze i znaki nowej linii. [Katalog Prism](../frontend/prism/components.md) korzysta z tej samej ramki.

Komponent `CodeBlock` dodaje kolory składni dla motywu jasnego i ciemnego, gdy jego źródło staje się widoczne. Korzysta z bezpiecznego dla przeglądarki punktu wejścia `@omnitron-dev/lumen-ast/highlight`, który eksportuje `highlightCode` oraz literałowe typy tokenów i ładuje żądaną gramatykę języka na żądanie. Kompilator TypeScript i Twoslash pozostają poza paczką kliencką. Nieznane języki pozostają zwykłym tekstem; nieudane pobranie gramatyki wyświetla status obok pełnego kodu źródłowego.

Od wersji 0.4.12 kolorowanie składni jest niezależne od obciążenia maszyny. Tokenizacja korzysta z deterministycznego budżetu wejściowego: maksymalnie 2500 linii (pierwsze 400 dla większych bloków), 2048 znaków na linię oraz 131 072 znaki łącznie. Zatrzymuje się przed pierwszą linią przekraczającą budżet i pozostawia tę linię oraz cały dalszy kod jako zwykły tekst. Kopiowanie zawsze zachowuje pełne oryginalne źródło i końce linii.

Bloki kodu obsługują również specjalne komentarze liniowe (`parseCodeDirectives` w
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (linia dodana w diffie),
`[!code --]` (linia usunięta w diffie) oraz `[!code focus]` w komentarzach `//`, `#` lub `/* */`.

## Inspekcja wywnioskowanych typów {#inspect-inferred-types}

Blok kodu `typescript twoslash` zleca analizę rzeczywistej usłudze językowej TypeScript. Daszek wskazuje symbol w poprzedniej linii:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Powyższa adnotacja jest generowana podczas budowania tej witryny. Nie jest to ręcznie wpisana etykieta typu. Analiza wykorzystuje standardowe biblioteki dostarczane z kompilatorem w izolowanym pliku wirtualnym; nie wykonuje kodu ani nie importuje zależności przestrzeni roboczej tej witryny.

## Dokumenty matematyczne {#mathematical-documents}

Matematyka śródliniowa, taka jak $E = mc^2$, oraz równania blokowe korzystają z KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Punkt wejścia klienta tej witryny importuje `@omnitron-dev/prism/components/research/styles.css`, dzięki czemu Vite publikuje współdzielony arkusz stylów matematycznych oraz jego fonty razem z pozostałymi zasobami lokalnymi. Zewnętrzny CDN fontów nie jest wymagany.

### Formalne środowiska matematyczne i inteligentne odsyłacze {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` obsługuje dziesięć formalnych typów środowisk matematycznych
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) z
atrybutami `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` oraz `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` i `QED_SYMBOL` odpowiadają za automatyczną numerację oraz łączenie
dowodów pomiędzy dokumentami.

Śródliniowe **inteligentne odsyłacze** (`@<domain>:<target>`, takie jak
`@thm:spectral-decomp` czy `@api:CorpusGraph#resolveAnchor`) są parsowane przez
`parseSmartRef` oraz `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) i rozwiązywane
względem grafu korpusu.

W przypadku publikacji naukowej ustaw `pdf.paperSections` na wybrane identyfikatory dokumentów lub ścieżki źródłowe, a następnie uruchom:

```bash
lumen pdf --outDir papers
```

Polecenie zapisuje jeden plik PDF dla każdego wybranego dokumentu publicznego przy użyciu działającego offline kompilatora Typst (`compileTypst(ast, options)` z `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` konfigurują `paperSize` (domyślnie `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, niestandardowe `fontData` (do `16` plików / `32 MiB`), `timeoutMs` (domyślnie `30_000`, maksymalnie `120_000`) oraz `signal`. Dołączone fonty offline to `NewCM10-*`, `NewCMMath-Regular.otf` i `DejaVuSansMono.ttf`; sztywne limity ograniczają kod źródłowy Typst do `2 MiB`, wygenerowany PDF do `64 MiB`, pojedyncze równania do `32 KiB` oraz współbieżność do `4` workerów. Katalog wyjściowy jest wymagany; pusty wybór dokumentów publicznych lub nieznany wpis w `pdf.paperSections` powoduje błąd jeszcze przed kompilacją. Identyfikatory dokumentów wyznaczają nazwy plików PDF w tym katalogu; ścieżki bezwzględne i próby przejścia w górę katalogu (traversal) są odrzucane. Nieobsługiwane polecenia matematyczne kończą się jawnym błędem. Makra `katexMacros` z HTML nie definiują makr PDF; bloki diagramów zachowują w wyjściowym pliku PDF swoje źródło.

Użyj polecenia `lumen types --outDir generated`, aby wyeksportować unie TypeScript identyfikatorów dokumentów publicznych, ścieżek oraz identyfikatorów obiektów matematycznych. Celowo pusty korpus generuje unie `never`. Oba polecenia eksportu odrzucają błędy parsowania i zastępują całą poprzednią generację poprzez zweryfikowanego publikatora Lumen. Nieudana kompilacja zachowuje poprzedni wynik. Dla każdego eksportu używaj dedykowanego katalogu, odseparowanego od katalogu wyjściowego witryny statycznej oraz jego katalogów nadrzędnych i podrzędnych.

Skonfigurowany katalog źródłowy (domyślnie `docs`) musi istnieć. Może być pusty, również w przypadku witryny zawierającej treść wyłącznie w `pagesDir`; jawnie skonfigurowany katalog stron również musi istnieć. Brakujący katalog jest błędem, a nie pustym korpusem.

## Uruchomienie odizolowanego przykładu {#run-an-isolated-example}

Ten fragment kodu JavaScript działa w dedykowanym workerze przeglądarki z pozbawionym
uprawnień środowiskiem uruchomieniowym QuickJS. Nie ma dostępu do sieci, drzewa DOM, systemu plików ani poświadczeń hosta. Edycja tego
fragmentu zmienia wyłącznie ten lokalny przykład; nie wywołuje żadnej usługi Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Powyższy edytor uruchamia się z literałową wartością `code` pochodzącą z tego widżetu PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Uruchom początkowe wyrażenie, aby uzyskać `[2, 4, 6]`. Zmień mnożnik i uruchom je ponownie. Zresetuj wyrażenie, odświeżając stronę. Przekroczenie limitu czasu lub nieprawidłowe wyrażenie pojawia się w obszarze wyników; kolejne uruchomienie rozpoczyna wykonanie na świeżo.

Aplikacje osadzające własny interaktywny playground mogą korzystać z `NetronPlayground`
oraz `executeSandboxedCode` z `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Czytanie szerokiej treści {#reading-wide-content}

Kod, tabele, diagramy oraz lista symboli API zachowują własne natywne przewijanie.
Wewnętrzne paski przewijania pozostają cienkie i pojawiają się po najechaniu kursorem lub po przeniesieniu fokusu klawiatury bez
zmiany układu strony. Tryby dotykowe i wysokiego kontrastu zachowują natywną widoczność.
Użyj klawisza Tab, aby przejść do bloku kodu, tabeli lub diagramu, a następnie klawiszy strzałek do przewijania; drzewa
plików korzystają ze swoich dotychczasowych kontrolek rozwijania. Statyczny kod HTML pozostaje użyteczny
bez JavaScriptu po stronie klienta.

W tabeli Markdown linia myślników wyznacza nagłówki kolumn. Dodaj dwukropek na końcu, aby wyrównać kolumnę liczbową do prawej, lub po obu stronach, aby ją wyśrodkować. Niniejszy podręcznik zawiera poprawkę renderera Lumen, która zachowuje te ustawienia w HTML i PDF. Jego lustrzana wersja Markdown zachowuje oryginalne wyrównanie. Tabelę możesz obejrzeć na [liście pakietów](../reference/packages.md).

## Weryfikacja wyniku {#verify-the-result}

Uruchamiaj `lumen check` podczas pisania, a następnie zbuduj witrynę i zweryfikuj rzeczywisty wynik. Akceptacja widżetu przez parser nie świadczy o załadowaniu powiązanego komponentu — przetestuj go w podglądzie produkcyjnym. Sprawdź fokus klawiatury, wąskie ekrany oraz oba motywy kolorystyczne.

## Programowe punkty wejścia AST i UI {#programmatic-ast-and-ui}

Niestandardowe narzędzia budowania, edytory oraz interaktywne wyspy mogą korzystać
bezpośrednio z bazowego kompilatora AST i prymitywów UI bez uruchamiania CLI w osobnych procesach:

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

`projectTextRange(input, leaf, rendered, space, range)` mapuje indeksowane od zera,
półotwarte zakresy UTF-16 (`LumenTextRange`) w obu kierunkach (`'text'` →
`'source'` lub `'source'` → `'text'`), dopuszczając wyłącznie normalizację końców
linii CRLF/CR → LF i zwracając `{ kind: 'unavailable', reason }`, gdy brakuje
pozycji, tekst został przekształcony, granice są nieprawidłowe lub granica
rozdziela parę CRLF albo parę surogatową.

| Punkt wejścia | Kluczowe eksporty |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` i `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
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
