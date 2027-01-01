---
sidebar_position: 12
id: "pl/frontend/prism/research"
slug: "/pl/docs/frontend/prism/research"
title: "Badawcze przestrzenie robocze"
description: "Dokumenty naukowe, edycja blokowa i typowane grafy wiedzy ze wspólnym motywem MUI."
locale: "pl"
canonicalId: "frontend/prism/research"
canonicalSha256: "b50b74936782df5c"
---

# Badawcze przestrzenie robocze {#research-workspaces}

Prism dostarcza niezależnie komponowalne komponenty dla aplikacji badawczych:

| Komponent | Import | Odpowiedzialność |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Renderowanie Markdowna, równań, samodzielnych diagramów Mermaid (ścisła lista dozwolonych tekstowych diagramów przepływu przy `embeddedMedia="text"`), indeksowanych artykułów wielostronicowych, stronicowanych porównań (z kontrolowaną i niekontrolowaną nawigacją po zmianach oraz `renderChangeActions`) oraz dokładnych cytatów mapowanych do źródła (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Edycja bloków naukowych, tabel i wizualnych równań LaTeX ze współpracą na żywo przez Netron (`ResearchCollaboration`, `createNetronResearchTransport`), trwałymi wersjami roboczymi offline (`openResearchDraft`, `listResearchDrafts`), historią rewizji, zakotwiczonymi dyskusjami oraz sugestiami |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Projektowanie warunkowych wieloetapowych ścieżek recenzji (`createResearchRoute`, `researchRouteError`), przeglądanie analityki i trendów recenzji (`exportReviewOverview`, `researchReviewMetrics`) oraz zarządzanie powiadomieniami w osobistej skrzynce odbiorczej |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspekcja encji, typowanych relacji i zagnieżdżonych sąsiedztw z nawigacją zachowującą fokus oraz ograniczonymi portami |

Zaimportuj odpowiednią podścieżkę `styles.css` dla każdego komponentu. Renderuj je
w ramach motywu Prism aplikacji. Przyciski, pola wyszukiwania, okna dialogowe
wstawiania oraz menu bloków korzystają z MUI, więc nadpisania komponentów
aplikacji i ustawienia lokalizacji obowiązują również wewnątrz przestrzeni roboczej.

`parseResearchMarkdown` rozpoznaje równania śródtekstowe i blokowe bez ładowania
renderera równań. Przekaż `sourceProfile="docusaurus"` do `ResearchDocument` lub
`parseResearchMarkdown` podczas renderowania dokumentów deklarujących jawne kotwice
nagłówków `{#id}`, linki `#fragment` z przestrzeniami nazw oraz wyróżnienia w stylu
Docusaurusa (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, zagnieżdżone
wyróżnienia przez dodatkowe dwukropki na zewnętrznej parze, dosłowne niedomknięte
znaczniki otwierające z limitami głębokości stosowanymi przed spłaszczeniem,
nienaruszone ogrodzenia wewnątrz kodu/matematyki/surowego HTML oraz wyróżnienia
bezpośrednio po kompletnym komentarzu HTML lub prostym parowanym `<div>`; złożone
bloki HTML wymagają pustego wiersza; domyślny profil `'research'` traktuje nagłówki
dosłownie). Czytnik i edytor renderują za pośrednictwem zadeklarowanej zależności KaTeX
w Prism; tokenizer Markdown jest dostarczany razem z Prism. Konsumenci nie muszą
nadpisywać drugiej wersji renderera. Diagramy są wyśrodkowane do swojej naturalnej
szerokości i kurczą się do 75% na wąskich ekranach, zanim pojawi się przewijanie
poziome; własne renderery mogą współdzielić to samo skalowanie poprzez
`diagramMediaStyle(viewBox, fit)` oraz `useDiagramFontRevision(fontFamily)` z
`@omnitron-dev/prism/components/doc-layout`.

## Jeden system wizualny {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Kolory pochodzą z `theme.palette`; promienie zaokrąglenia edytora i grafu pochodzą z
`theme.shape.borderRadius`. Nadpisuj je przez [motyw Prism](./theme.md),
zamiast dodawać globalne reguły CSS dla `button` lub `input`.
Komponenty naukowe udostępniają także dwie dziedziczone zmienne CSS:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Pierwsza steruje granicami strukturalnymi. Druga odpowiada za fokus klawiatury
oraz wskaźnik wstawiania w edytorze. Zaznaczenie zmienia kolor bez przesuwania
układu. Węzły, kontrolki, krawędzie React Flow oraz przeszukiwalny indeks
dziedziczą tę samą paletę. Natywne kontrolki płótna pozostają ograniczone do grafu.

Właściwości `className` i `sx` umożliwiają kompozycję dla pojedynczych instancji.
Etykiety grafu i edytora są konfigurowalne; przekaż obiekt `labels`, aby zlokalizować
ich kontrolki. Slot `renderDetails` grafu może zawierać specyficzne dla aplikacji
informacje o rewizji i weryfikacji bez wiązania Prism z backendem tej aplikacji.

## Oddzielaj semantykę dokumentu od semantyki wiedzy {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

`ResearchEditor` przyjmuje `initialSource`. Jego wywołanie zwrotne `onChange`
dostarcza obiekt `ResearchSnapshot`; wywołaj `getSource()`, aby uzyskać dokładne
bieżące źródło. Imperatywna metoda `ResearchEditorHandle.getSnapshot()` odczytuje
ten sam stan, w tym ostatnią dostarczoną transakcję. Jeśli filtr ProseMirror
odrzuci transakcję edycji dokumentu, źródła bloku lub linku, edytor zgłasza
`source_rejected` i pozostawia okno dialogowe edycji otwarte z nienaruszonymi
danymi wprowadzonymi przez użytkownika. Podmień klucz React podczas ładowania
innego wydania albo jawnie uzgodnij istniejącą wersję roboczą przed jej zastąpieniem.
`readOnly` wyłącza edycję bezpośrednio na powierzchni contenteditable.

Zarejestrowane widżety naukowe używają jawnych wpisów typu/wersji. Dokument
nie może autoryzować nowych wykonywalnych widżetów. Nieobsługiwane bloki źródłowe
pozostają zachowane, a zmiana rejestru widżetów hosta nie powoduje odrzucenia
wersji roboczej.

`KnowledgeGraph` przyjmuje `KnowledgeGraphData` ze stabilnymi identyfikatorami
encji i relacji. Relacje mają uporządkowane porty wejścia/wyjścia: nie są
spłaszczane do dowolnych krawędzi między parami. Komponent waliduje referencje
przed projekcją i ogranicza wyświetlane sąsiedztwo za pomocą `visibleBudget`.
Pominięte relacje są jawnie zliczane. Przeciąganie zmienia współrzędne wizualne
poprzez `onLayoutChange`; nie zmienia samej relacji wiedzy.

Role krawędzi są mierzone i rozmieszczane razem, z nienachodzącymi na siebie
ramkami etykiet, które omijają również granice węzłów. Kropkowane linie prowadzące
zachowują powiązanie z przesuniętymi etykietami; powtarzające się role nigdy nie są
łączone. `edgeLabelGap` i `edgeLabelMaxWidth` konfigurują odstępy oraz zawijanie.
Dopasowanie do widoku uwzględnia obszar zajmowany przez etykiety. Kliknięcie linii
wybiera relację; przeciąganie nadal zmienia wyłącznie współrzędne. Rozwinięcie grafu
otwiera pełnoekranowe okno dialogowe, którego dostępna nazwa pochodzi z widocznego
tytułu grafu (`labels.title`), a naciśnięcie Escape lub Zwiń przywraca fokus
klawiatury do wbudowanego przycisku Rozwiń (`labels.expand` / `labels.collapse`).

Host jest właścicielem trwałości danych, uprawnień, wyboru rewizji i sprawdzania
dowodów. Wizualne zaznaczenie ani wyrenderowane równanie nie jest certyfikatem
dowodu. Dostarczaj status weryfikacji i diagnostykę z poziomu hosta poprzez
`renderDetails` oraz standardowe komponenty Prism.

## Równania w miejscu {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

Równania śródtekstowe i blokowe otwierają się bezpośrednio w dokumencie. Kliknij
równanie lub wejdź do sąsiedniego równania śródtekstowego za pomocą klawisza strzałki.
Skrót `Ctrl/Command + Shift + M` wstawia równanie śródtekstowe. `Escape` lub `Enter`
powraca do dokumentu; `Shift + Enter` pozostaje dostępny dla MathLive. Strzałki na
krawędziach wyprowadzają nawigację poza formułę. Równanie blokowe bez osiągalnego
sąsiada tekstowego tworzy przy wyjściu jeden edytowalny akapit. Edycje formuły
uczestniczą w historii cofania/ponawiania dokumentu, w tym zmiany wprowadzane w polu
źródła LaTeX.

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
językowe MathLive. MathLive używa ustawień językowych i klawiatury wirtualnej
wspólnych dla całego dokumentu. Edytory na jednej stronie powinny współdzielić
ustawienia językowe aplikacji. Host może konfigurować makra, skróty śródtekstowe
oraz przypisania klawiszy poprzez `math.options`. Są to początkowe, zaufane
ustawienia: zamontuj ponownie pole wejściowe, aby je zastąpić. Zaimportowany tekst
dokumentu nigdy nie dostarcza wykonywalnej konfiguracji.

`MathInput` może być także używany niezależnie. Przekaż kontrolowane właściwości
`value` i `onChange`; zwrócenie `false` synchronicznie odrzuca edycję. `onExit`
oddaje fokus z powrotem do hosta, a `onHistory` deleguje cofanie/ponawianie do jego
historii transakcji. `readOnly`, etykiety i wartość pozostają reaktywne. Host odpowiada
za przechowywanie wersji roboczych oraz rozwiązywanie konfliktów.

Silnikiem wizualnym jest [MathLive](https://mathlive.io/mathfield/guides/integration/),
ładowany przy pierwszej edycji. Czcionki są dołączane lokalnie; komponent nie ładuje
zasobów z CDN, plików dźwiękowych ani silnika obliczeniowego. Kontrolki MUI oraz kolory
klawiatury dziedziczą motyw Prism. Moduł oczyszczający zachowuje układ matematyczny,
edytowalne pole przechwytujące wejście oraz lokalne ikony SVG, jednocześnie usuwając
aktywne znaczniki i odwołania do zasobów zewnętrznych. Jeśli ładowanie warstwy
wizualnej zawiedzie, pole źródła LaTeX pozostaje użyteczne.

Nienaruszony blok zachowuje swoje dokładne źródło, włącznie ze znakami końca wiersza.
Edytowany blok jest serializowany jako Markdown/LaTeX; sąsiednie nienaruszone bloki
pozostają identyczne co do bajtu. Nieobsługiwane metadane matematyczne pozostają
w edytorze blokowym zachowującym źródło. Pusty slot wizualny jest zapisywany jawnie
jako `\placeholder{}`. Błędy składniowe pozostają widoczne wraz ze swoim źródłem.
Limity wejścia i dokumentu odrzucają zmianę atomowo, zamiast zapisywać obcięte wyrażenie.

Jest to edycja notacji. Nie ustala ona równoważności matematycznej, nie waliduje
dowodu ani nie nadaje certyfikatu; operacje te należą do usługi weryfikacji hosta.
Limity długości nie wyznaczają ograniczenia czasowego dla dowolnego kodu LaTeX ani
zaufanych makr zdefiniowanych przez użytkownika.

### Odznaki obserwacji w grafach wiedzy {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` i `KnowledgeRelation` akceptują opcjonalne `badges: readonly KnowledgeBadge[]`.
Każda odznaka ma `label` oraz opcjonalny `tone` z MUI (`default`, `info`, `success`, `warning`, `error`).
Płótno i indeks renderują te same zawijające się chipy MUI; tekst odznaki uczestniczy w wyszukiwaniu w indeksie.
Aktualizacja obserwacji zachowuje tożsamość obiektu, zaznaczenie oraz strukturę incydencji.

Odznaki to obserwacje dostarczane przez hosta. Prism nie wnioskuje o poprawności dowodu
ani aktualności zależności na podstawie koloru, relacji czy udanego rozmieszczenia układu.
Utrzymuj niezależne wymiary osobno, na przykład `Judgment verified` i `Review dependencies`,
oraz zachowuj dokładną tożsamość obserwacji w inspektorze.

Używaj `useKnowledgeNavigation` z `@omnitron-dev/prism/components/knowledge-graph`
podczas nawigacji po zagnieżdżonych sąsiedztwach (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), aby fokus oraz granice
powtarzających się portów pozostawały przewidywalne między przejściami grafu.
Ta sama podścieżka eksportuje narzędzia modelu grafu `validateKnowledgeGraph`,
`projectKnowledgeGraph`, `incidenceGraph` i `defaultKnowledgeGraphLabels`
do walidacji i rzutowania zawężonych podgrafów poza środowiskiem React.

## Edycja zespołowa, wersje robocze i przepływy recenzji {#collaborative-editing-and-reviews}

W połączeniu z [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` zapewnia kompleksowe
prymitywy do edycji zespołowej i recenzji publikacji:

- **Współpraca na żywo i wersje robocze offline:** `CollaborativeResearchEditor` opakowuje
  `ResearchEditor` za pomocą `ResearchCollaboration` oraz
  `createNetronResearchTransport`, strumieniując edycje zakresów, zaznaczenia innych użytkowników
  (`ResearchPeerSelection`), historię rewizji (`ResearchHistoryTransport`) i
  rozwiązywanie konfliktów na poziomie regionów (`ResearchMergePlan`), a jednocześnie trwale zapisuje
  wersje robocze offline przez `openResearchDraft` i `listResearchDrafts`
  (zgłaszając `ResearchDraftConflictError` lub `ResearchDraftRevokedError` w przypadku
  równoległych lub unieważnionych sesji).
- **Obszerne artykuły, diagramy, porównania i zapis matematyczny:** `createResearchArticle` /
  `createResearchArticleAsync` indeksują obszerne manuskrypty naukowe na
  strony z zachowaniem pozycji w źródle (`ResearchArticle`, `ResearchComparison` — obsługujące
  `initialChangeIndex`, kontrolowane `changeIndex` / `onChangeIndexChange(index, change)`
  oraz `renderChangeActions(change, index)` — samodzielny `ResearchDiagram` z
  `embeddedMedia?: 'inline' | 'text'` umożliwiającym ścisłe tekstowe schematy blokowe przed
  załadowaniem biblioteki Mermaid przy jednoczesnym zachowaniu silników innych niż Mermaid jako bloków źródłowych,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; gdy do
  `createResearchArticleAsync` przekazany zostanie `signal`, funkcja oddaje sterowanie na jedno mikrozadanie
  przed pierwszym synchronicznym parsowaniem, dzięki czemu zastąpione edycje w tej samej turze pomijają zbędną pracę,
  a timer jest natychmiast czyszczony po przerwaniu), podczas gdy `ResearchEditor` obsługuje edycję
  między stronami artykułu, restrukturyzację tabel w TipTap oraz zachowywanie roboczych wersji równań
  podczas ponownego indeksowania.
- **Dyskusje, sugestie i przepływy pracy:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` oraz `ResearchNotifications` łączą
  wątki zakotwiczone we fragmentach tekstu, wzmianki `@`, proponowane zmiany oraz wieloetapowe
  stany zatwierdzania z transportami RPC Titan-Lumen.
- **Ścieżki recenzji, analityka i skrzynka odbiorcza:** `ResearchRouteBuilder` edytuje warunkowe
  zagnieżdżone ścieżki zatwierdzania oraz etapy recenzentów (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` i `ResearchReviewInsights`
  filtrują bieżące okna przeglądów (ograniczając równoczesne ładowanie stron do maksymalnie 2 na
  wizytę i scalając końcowe odświeżenia), umożliwiają przejście ze słupków trendów do pasujących
  dokumentów oraz eksportują autoryzowane raporty CSV/JSON (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` i `ResearchInbox`
  wyświetlają osobiste elementy skrzynki odbiorczej i synchronizują potwierdzenia odczytu przez Netron.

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
