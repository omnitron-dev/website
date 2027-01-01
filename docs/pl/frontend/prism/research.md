---
sidebar_position: 12
id: "pl/frontend/prism/research"
slug: "/pl/docs/frontend/prism/research"
title: "Przestrzenie badawcze"
description: "Dokumenty naukowe, edycja blokowa i typowane grafy wiedzy ze wspólnym motywem MUI."
locale: "pl"
canonicalId: "frontend/prism/research"
canonicalSha256: "e96c775f8eab0097"
---

# Przestrzenie badawcze {#research-workspaces}

Prism dostarcza niezależnie komponowalne komponenty dla aplikacji badawczych:

| Komponent | Import | Odpowiedzialność |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Renderowanie Markdowna, równań, samodzielnych diagramów Mermaid (`embeddedMedia="text"` – ścisła lista dozwolona dla tekstowych diagramów przepływu), indeksowanych artykułów wielostronicowych, porównań stronicowanych (z kontrolowaną i niekontrolowaną nawigacją po zmianach oraz `renderChangeActions`) i dokładnych cytowań z mapowaniem do źródła (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Edycja bloków naukowych, tabel i wizualnych równań LaTeX ze współpracą na żywo przez Netron (`ResearchCollaboration`, `createNetronResearchTransport`), trwałymi wersjami roboczymi offline (`openResearchDraft`, `listResearchDrafts`), historią rewizji, zakotwiczonymi dyskusjami i sugestiami |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Projektowanie warunkowych, wieloetapowych ścieżek recenzji (`createResearchRoute`, `researchRouteError`), inspekcja analityki i trendów recenzji (`exportReviewOverview`, `researchReviewMetrics`) oraz zarządzanie powiadomieniami osobistej skrzynki odbiorczej |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspekcja encji, typowanych relacji i zagnieżdżonych sąsiedztw z nawigacją zachowującą fokus oraz ograniczonymi portami |

Dla każdego komponentu zaimportuj odpowiadającą mu podścieżkę `styles.css`.
Renderuj je w obrębie motywu Prism aplikacji. Przyciski, pola wyszukiwania,
okna dialogowe wstawiania i menu bloków korzystają z MUI, dzięki czemu nadpisania
komponentów oraz ustawienia lokalizacji aplikacji działają również wewnątrz
przestrzeni badawczej.

`parseResearchMarkdown` rozpoznaje równania w tekście i blokowe bez ładowania
silnika renderującego równania. Przekaż `sourceProfile="docusaurus"` do
`ResearchDocument` lub `parseResearchMarkdown`, gdy renderujesz dokumenty
deklarujące jawne kotwice nagłówków `{#id}`, linki z przestrzenią nazw
`#fragment` oraz bloki wyróżnień w stylu Docusaurusa (`:::tip[Title]`,
`:::tip "Title"`, `:::tip{title="Title"}`, zagnieżdżone wyróżnienia przez
dodatkowe dwukropki w parze zewnętrznej, dosłowne niedomknięte otwarcia z
limitami głębokości stosowanymi przed spłaszczeniem, nienaruszone ogrodzenia
wewnątrz kodu, matematyki lub surowego HTML oraz wyróżnienia bezpośrednio po
kompletnym komentarzu HTML lub prostym sparowanym `<div>`; złożone bloki HTML
wymagają pustego wiersza; domyślny profil `'research'` traktuje nagłówki
dosłownie). Czytnik i edytor renderują równania za pomocą zależności KaTeX
zadeklarowanej w Prism; tokenizer Markdowna jest dostarczany razem z Prism.
Konsumenci nie muszą nadpisywać drugiej wersji silnika renderującego. Diagramy
wyśrodkowują się aż do swojej naturalnej szerokości i zmniejszają się do 75% na
wąskich ekranach, zanim pojawi się przewijanie poziome; własne komponenty
renderujące mogą współdzielić to samo skalowanie poprzez
`diagramMediaStyle(viewBox, fit)` oraz `useDiagramFontRevision(fontFamily)` z
`@omnitron-dev/prism/components/doc-layout`.

## Jeden system wizualny {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Kolory pochodzą z `theme.palette`, a zaokrąglenia edytora i grafu z
`theme.shape.borderRadius`. Nadpisuj je przez [motyw Prism](./theme.md),
zamiast dodawać globalne reguły CSS dla `button` lub `input`. Komponenty
naukowe udostępniają również dwie dziedziczone zmienne CSS:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Pierwsza odpowiada za granice strukturalne. Druga steruje fokusem klawiatury
oraz wskaźnikiem wstawiania w edytorze. Zaznaczenie zmienia kolor bez
przesuwania układu. Węzły, kontrolki, krawędzie React Flow oraz przeszukiwalny
indeks dziedziczą tę samą paletę. Natywne kontrolki płótna pozostają ograniczone
zakresem do grafu.

`className` i `sx` umożliwiają komponowanie na poziomie pojedynczej instancji.
Etykiety grafu i edytora są konfigurowalne; przekaż obiekt `labels`, aby
zlokalizować ich kontrolki. Slot `renderDetails` grafu może zawierać informacje o
rewizji i weryfikacji specyficzne dla aplikacji, bez wiązania Prism z jej
backendem.

## Rozdzielenie semantyki dokumentu i wiedzy {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

`ResearchEditor` przyjmuje `initialSource`. Jego wywołanie zwrotne `onChange`
dostarcza obiekt `ResearchSnapshot`; wywołaj `getSource()`, aby uzyskać dokładne
bieżące źródło. Imperatywna metoda `ResearchEditorHandle.getSnapshot()` odczytuje
ten sam stan, w tym ostatnią dostarczoną transakcję. Jeśli filtr ProseMirror
odrzuci transakcję edycji dokumentu, źródła bloku lub linku, edytor zgłasza
`source_rejected` i pozostawia okno dialogowe edycji otwarte z nienaruszonymi
danymi wprowadzonymi przez użytkownika. Podmień klucz Reacta podczas wczytywania
innej edycji albo jawnie uzgodnij istniejącą wersję roboczą przed jej
zastąpieniem. `readOnly` wyłącza edycję bezpośrednio na samej powierzchni
contenteditable.

Zarejestrowane widżety naukowe korzystają z jawnych wpisów typu i wersji.
Dokument nie może autoryzować nowych widżetów wykonywalnych. Nieobsługiwane
bloki źródłowe zostają zachowane, a zmiana rejestru widżetów po stronie hosta
nie odrzuca wersji roboczej.

`KnowledgeGraph` przyjmuje `KnowledgeGraphData` ze stabilnymi identyfikatorami
encji i relacji. Relacje mają uporządkowane porty wejścia i wyjścia: nie są
spłaszczane do dowolnych krawędzi parami. Komponent waliduje referencje przed
rzutowaniem i ogranicza wyświetlane sąsiedztwo za pomocą `visibleBudget`.
Pominięte relacje są zliczane jawnie. Przeciąganie zmienia współrzędne wizualne
poprzez `onLayoutChange`; nie zmienia samej relacji wiedzy.

Role krawędzi są mierzone i rozmieszczane łącznie, z nienachodzącymi na siebie
polami etykiet, które omijają również granice węzłów. Kropkowane linie
odniesienia utrzymują powiązanie z przesuniętymi etykietami; powtarzające się
role nigdy nie są scalane. `edgeLabelGap` i `edgeLabelMaxWidth` konfigurują
odstępy oraz zawijanie tekstu. Dopasowanie do widoku uwzględnia obszar zajmowany
przez etykiety. Kliknięcie linii zaznacza relację; przeciąganie nadal zmienia
wyłącznie współrzędne. Rozwinięcie grafu otwiera pełnoekranowe okno dialogowe,
którego nazwa dostępności pochodzi z widocznego tytułu grafu (`labels.title`), a
naciśnięcie klawisza Escape lub przycisku zwijania przywraca fokus klawiatury do
wbudowanego przycisku rozwijania (`labels.expand` / `labels.collapse`).

Host odpowiada za trwałość danych, uprawnienia, wybór rewizji oraz sprawdzanie
dowodów. Wizualne zaznaczenie ani wyrenderowane równanie nie jest certyfikatem
dowodu. Przekazuj zweryfikowany status oraz diagnostykę z poziomu hosta poprzez
`renderDetails` oraz standardowe komponenty Prism.

## Równania w miejscu {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

Równania w tekście oraz blokowe otwierają się bezpośrednio wewnątrz dokumentu.
Kliknij równanie lub wejdź do sąsiedniego równania w tekście klawiszem strzałki.
Skrót `Ctrl/Command + Shift + M` wstawia równanie w tekście. `Escape` lub
`Enter` powoduje powrót do dokumentu; `Shift + Enter` pozostaje dostępne dla
MathLive. Strzałki na krawędziach pozwalają wyjść ze wzoru. Równanie blokowe
bez osiągalnego sąsiada tekstowego tworzy przy wyjściu jeden edytowalny akapit.
Zmiany we wzorze uczestniczą w historii cofania i ponawiania dokumentu, łącznie z
edycjami wykonywanymi z poziomu pola źródłowego LaTeX.

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` lokalizuje kontrolki hosta; `math.locale` wybiera ustawienia
regionalne MathLive. MathLive korzysta z globalnych dla dokumentu ustawień
regionalnych oraz wirtualnej klawiatury. Edytory na jednej stronie powinny
współdzielić ustawienia regionalne aplikacji. Host może konfigurować makra,
skróty w tekście i powiązania klawiszy poprzez `math.options`. Są to
początkowe, zaufane ustawienia: zamontuj pole ponownie, aby je zastąpić.
Importowany tekst dokumentu nigdy nie dostarcza wykonywalnej konfiguracji.

`MathInput` może być również używany samodzielnie. Przekaż kontrolowane `value`
oraz `onChange`; zwrócenie `false` synchronicznie odrzuca edycję. `onExit`
przekazuje fokus z powrotem do hosta, a `onHistory` deleguje cofanie i
ponawianie do jego historii transakcji. `readOnly`, etykiety oraz wartość
pozostają reaktywne. Host odpowiada za przechowywanie wersji roboczych oraz
rozwiązywanie konfliktów.

Silnikiem wizualnym jest [MathLive](https://mathlive.io/mathfield/guides/integration/),
ładowany przy pierwszej edycji. Czcionki są dołączane lokalnie; komponent nie
pobiera zasobów z CDN, plików dźwiękowych ani silnika obliczeniowego. Kontrolki
MUI oraz kolory klawiatury dziedziczą motyw Prism. Moduł oczyszczający zachowuje
układ matematyczny, edytowalne ujście wejścia oraz lokalne ikony SVG, usuwając
jednocześnie aktywne znaczniki i odwołania do zasobów zewnętrznych. Jeśli
ładowanie warstwy wizualnej nie powiedzie się, pole źródłowe LaTeX pozostaje
użyteczne.

Nienaruszony blok zachowuje swoje dokładne źródło, włącznie z końcami linii.
Edytowany blok jest serializowany jako Markdown/LaTeX; sąsiednie nienaruszone
bloki pozostają identyczne co do bajtu. Nieobsługiwane metadane matematyczne
pozostają w edytorze bloków zachowującym źródło. Pusty slot wizualny jest
zapisywany jawnie jako `\placeholder{}`. Błędy składni pozostają widoczne wraz
ze swoim źródłem. Limity pola wejściowego i dokumentu odrzucają zmianę atomowo,
zamiast zapisywać ucięte wyrażenie.

Jest to edycja notacji. Nie ustala ona równoważności matematycznej, nie waliduje
dowodu ani nie przyznaje certyfikatu; operacje te należą do usługi weryfikacji po
stronie hosta. Limity długości nie ustanawiają ograniczenia czasowego dla
dowolnego kodu LaTeX ani zaufanych makr zdefiniowanych przez użytkownika.

### Odznaki obserwacji w grafach wiedzy {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` i `KnowledgeRelation` przyjmują opcjonalne
`badges: readonly KnowledgeBadge[]`. Każda odznaka ma właściwość `label` oraz
opcjonalny `tone` z MUI (`default`, `info`, `success`, `warning`, `error`).
Płótno oraz indeks renderują te same zawijające się chipy MUI; tekst odznak
uczestniczy w wyszukiwaniu w indeksie. Aktualizacja obserwacji zachowuje
tożsamość obiektów, zaznaczenie oraz strukturę incydencji.

Odznaki są obserwacjami dostarczanymi przez hosta. Prism nie wnioskuje o
poprawności dowodu ani aktualności zależności na podstawie koloru, relacji czy
udanego rozmieszczenia układu. Utrzymuj niezależne wymiary osobno, na przykład
`Judgment verified` oraz `Review dependencies`, i zachowuj dokładną tożsamość
obserwacji w inspektorze.

Używaj `useKnowledgeNavigation` z
`@omnitron-dev/prism/components/knowledge-graph` podczas nawigowania po
zagnieżdżonych sąsiedztwach (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), aby fokus i granice
powtarzających się portów pozostawały przewidywalne między przejściami grafu.
Ta sama podścieżka eksportuje narzędzia modelu grafu `validateKnowledgeGraph`,
`projectKnowledgeGraph`, `incidenceGraph` oraz `defaultKnowledgeGraphLabels`
do walidacji i rzutowania widoków z określonym limitem poza środowiskiem React.

## Edycja zespołowa, wersje robocze i przepływy recenzji {#collaborative-editing-and-reviews}

W połączeniu z [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx)
pakiet `@omnitron-dev/prism/components/research-editor` dostarcza kompletne
prymitywy do edycji zespołowej i recenzowania publikacji:

- **Współpraca na żywo i wersje robocze offline:** `CollaborativeResearchEditor`
  opakowuje `ResearchEditor` w `ResearchCollaboration` oraz
  `createNetronResearchTransport`, przesyłając strumieniowo edycje zakresów,
  zaznaczenia współautorów (`ResearchPeerSelection`), historię rewizji
  (`ResearchHistoryTransport`) oraz rozwiązywanie konfliktów na poziomie regionów
  (`ResearchMergePlan`), jednocześnie utrwalając trwałe wersje robocze offline za pomocą
  `openResearchDraft` i `listResearchDrafts` (zgłaszając
  `ResearchDraftConflictError` lub `ResearchDraftRevokedError` przy
  współbieżnych lub unieważnionych sesjach).
- **Duże artykuły, diagramy, porównania i matematyka wizualna:** `createResearchArticle` /
  `createResearchArticleAsync` indeksują obszerne manuskrypty naukowe na strony z
  zachowaniem pozycji źródłowych (`ResearchArticle`, `ResearchComparison` — obsługujące
  `initialChangeIndex`, kontrolowane `changeIndex` / `onChangeIndexChange(index, change)`
  oraz `renderChangeActions(change, index)` — samodzielny `ResearchDiagram` z
  `embeddedMedia?: 'inline' | 'text'` umożliwiającym ścisłe diagramy przepływu wyłącznie
  tekstowe przed załadowaniem Mermaid przy jednoczesnym zachowaniu silników innych niż
  Mermaid jako bloków źródłowych, `createResearchQuoteMapper`, `researchArticleLimits`,
  `researchLimits`; gdy do `createResearchArticleAsync` przekazano `signal`, funkcja
  oddaje sterowanie na jedno mikrozadanie przed pierwszym synchronicznym parsowaniem, aby
  zastąpione edycje z tej samej tury pominęły pracę, i natychmiast czyści swój timer po
  przerwaniu), podczas gdy `ResearchEditor` obsługuje edycję między stronami artykułu,
  restrukturyzację tabel w TipTap oraz zachowywanie szkiców równań podczas ponownego
  indeksowania.
- **Dyskusje, sugestie i przepływy pracy (typy konfiguracji/transportu):** interfejsy
  TypeScript `ResearchDiscussions`, `ResearchSuggestions`, `ResearchWorkflow` oraz
  `ResearchNotifications` (eksporty wyłącznie typów przekazywane jako propsy do
  `CollaborativeResearchEditor`) łączą wątki zakotwiczone we fragmentach tekstu,
  wzmianki `@`, proponowane zmiany oraz wieloetapowe stany zatwierdzania z transportami
  RPC Titan-Lumen.
- **Ścieżki recenzji, analityka i skrzynka odbiorcza:** `ResearchRouteBuilder` edytuje
  warunkowe, zagnieżdżone ścieżki zatwierdzania i etapy recenzentów
  (`createResearchRoute`, `researchRouteError`); `ResearchReviewDashboard` oraz
  `ResearchReviewInsights` filtrują aktywne okna recenzji (ograniczając współbieżne
  ładowania stron do najwyżej 2 na wizytę i łącząc końcowe odświeżenia), przechodzą z
  pasków trendów do pasujących dokumentów i eksportują autoryzowane raporty CSV/JSON
  (`exportReviewOverview`, `researchReviewMetrics`); `ResearchNotificationCenter` oraz
  `ResearchInbox` wyświetlają osobiste elementy skrzynki odbiorczej i synchronizują
  potwierdzenia odczytu przez Netron.

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  createResearchRoute,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  try {
    return await openResearchDraft(scope);
  } catch (err) {
    if (err instanceof ResearchDraftConflictError) return null;
    throw err;
  }
}
```
