---
sidebar_position: 12
id: "pl/frontend/prism/research"
slug: "/pl/docs/frontend/prism/research"
title: "Badawcze przestrzenie robocze"
description: "Dokumenty naukowe, edycja blokowa i typowane grafy wiedzy ze wspólnym motywem MUI."
locale: "pl"
canonicalId: "frontend/prism/research"
canonicalSha256: "863dc2edd69d375b"
---

# Badawcze przestrzenie robocze {#research-workspaces}

Prism dostarcza niezależnie komponowalne komponenty dla aplikacji badawczych:

| Komponent | Import | Odpowiedzialność |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Renderowanie Markdowna, równań, diagramów, indeksowanych artykułów wielostronicowych, stronicowanych porównań oraz dokładnych cytatów z mapowaniem do źródła (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Edycja bloków naukowych, tabel i wizualnych równań LaTeX ze współpracą na żywo przez Netron (`ResearchCollaboration`, `createNetronResearchTransport`), trwałymi wersjami roboczymi offline (`openResearchDraft`, `listResearchDrafts`), historią rewizji, zakotwiczonymi dyskusjami oraz sugestiami |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Projektowanie warunkowych wieloetapowych ścieżek recenzji (`createResearchRoute`, `researchRouteError`), przeglądanie analityki i trendów recenzji (`exportReviewOverview`, `researchReviewMetrics`) oraz zarządzanie osobistymi powiadomieniami w skrzynce odbiorczej |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Przeglądanie encji, typowanych relacji i zagnieżdżonych sąsiedztw z nawigacją zachowującą fokus oraz portami z ustalonym limitem |

Zaimportuj odpowiednią podścieżkę `styles.css` dla każdego komponentu. Renderuj je
w ramach motywu Prism aplikacji. Przyciski, pola wyszukiwania, okna dialogowe
wstawiania oraz menu bloków korzystają z MUI, dzięki czemu nadpisania komponentów
aplikacji i ustawienia lokalizacji działają również wewnątrz przestrzeni roboczej.

`parseResearchMarkdown` rozpoznaje równania w tekście oraz blokowe bez ładowania
silnika renderującego równania. Przekaż `sourceProfile="docusaurus"` do `ResearchDocument`
lub `parseResearchMarkdown` podczas renderowania dokumentów deklarujących jawne kotwice
nagłówków `{#id}`, linki `#fragment` z przestrzeniami nazw oraz wyróżnienia w stylu
Docusaurusa (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, zagnieżdżone
wyróżnienia przez dodatkowe dwukropki w parze zewnętrznej, dosłowne niedopasowane znaczniki
otwierające z limitami głębokości stosowanymi przed spłaszczeniem, nienaruszone bloki
ograniczone wewnątrz kodu/matematyki/surowego HTML oraz wyróżnienia bezpośrednio po pełnym
komentarzu HTML lub prostym sparowanym `<div>`; złożone bloki HTML wymagają pustego wiersza;
domyślny profil `'research'` traktuje nagłówki dosłownie). Czytnik i edytor renderują za
pośrednictwem zadeklarowanej zależności KaTeX pakietu Prism; tokenizer Markdown jest
dostarczany z pakietem Prism. Odbiorcy nie muszą nadpisywać drugiej wersji silnika
renderującego. Diagramy wyśrodkowują się do swojej naturalnej szerokości i kurczą do 75% na
wąskich ekranach, zanim pojawi się przewijanie poziome; własne silniki renderujące mogą
współdzielić to samo skalowanie poprzez `diagramMediaStyle(viewBox, fit)` oraz
`useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`.

## Jeden system wizualny {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Kolory pochodzą z `theme.palette`; zaokrąglenia edytora i grafu pochodzą z
`theme.shape.borderRadius`. Nadpisuj je poprzez
[motyw Prism](./theme.md), zamiast dodawać globalne reguły CSS dla `button` lub `input`.
Komponenty naukowe udostępniają również dwie dziedziczone zmienne CSS:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Pierwsza kontroluje granice strukturalne. Druga steruje fokusem klawiatury oraz
wskaźnikiem wstawiania edytora. Zaznaczenie zmienia kolor bez przesuwania układu.
Węzły React Flow, elementy sterujące, krawędzie oraz przeszukiwalny indeks dziedziczą
tę samą paletę. Natywne elementy sterujące płótna pozostają w zakresie samego grafu.

`className` i `sx` umożliwiają komponowanie na poziomie pojedynczej instancji. Etykiety
grafu i edytora są konfigurowalne; przekaż obiekt `labels`, aby zlokalizować ich elementy
sterujące. Slot `renderDetails` grafu może zawierać specyficzne dla aplikacji informacje
o rewizji i weryfikacji bez wiązania Prism z backendem tej aplikacji.

## Rozdzielenie semantyki dokumentu i wiedzy {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

`ResearchEditor` przyjmuje `initialSource`. Jego wywołanie zwrotne `onChange` dostarcza
obiekt `ResearchSnapshot`; wywołaj `getSource()`, aby uzyskać dokładne bieżące źródło.
Imperatywne `ResearchEditorHandle.getSnapshot()` odczytuje ten sam stan,
włączając ostatnią dostarczoną transakcję. Jeśli filtr ProseMirror odrzuci transakcję
edycji dokumentu, źródła bloku lub linku, edytor zgłasza `source_rejected` i pozostawia
okno edycji otwarte z nienaruszonymi danymi wprowadzonymi przez użytkownika. Podmień klucz
React przy ładowaniu innej edycji albo jawnie uzgodnij istniejącą wersję roboczą przed jej
zastąpieniem. `readOnly` wyłącza edycję bezpośrednio na powierzchni contenteditable.

Zarejestrowane widżety naukowe używają jawnych wpisów typu/wersji. Dokument
nie może autoryzować nowych wykonywalnych widżetów. Nieobsługiwane bloki źródłowe
zostają zachowane, a zmiana rejestru widżetów hosta nie powoduje odrzucenia wersji roboczej.

`KnowledgeGraph` przyjmuje `KnowledgeGraphData` ze stabilnymi identyfikatorami encji
i relacji. Relacje mają uporządkowane porty wejścia/wyjścia: nie są spłaszczane do
arbitralnych krawędzi parami. Komponent waliduje referencje przed projekcją i limituje
wyświetlane sąsiedztwo za pomocą `visibleBudget`. Pominięte relacje są zliczane jawnie.
Przeciąganie zmienia współrzędne wizualne poprzez `onLayoutChange`; nie zmienia samej
relacji wiedzy.

Role krawędzi są mierzone i rozmieszczane wspólnie, z nienakładającymi się polami
etykiet, które również omijają granice węzłów. Wykropkowane linie odniesienia zachowują
powiązanie z przesuniętymi etykietami; powtarzające się role nigdy nie są łączone.
`edgeLabelGap` i `edgeLabelMaxWidth` konfigurują odstępy i zawijanie. Dopasowanie do
widoku uwzględnia obszar zajmowany przez etykiety. Kliknięcie linii zaznacza relację;
przeciąganie nadal zmienia wyłącznie współrzędne. Rozwinięcie grafu otwiera pełnoekranowe
okno dialogowe, którego dostępna nazwa pochodzi z widocznego tytułu grafu (`labels.title`),
a naciśnięcie Escape lub Zwiń przywraca fokus klawiatury na przycisk Rozwiń w treści
(`labels.expand` / `labels.collapse`).

Host odpowiada za trwałość danych, uprawnienia, wybór rewizji oraz sprawdzanie dowodów.
Wizualne zaznaczenie ani wyrenderowane równanie nie stanowi certyfikatu dowodu. Dostarczaj
status weryfikacji i diagnostykę z poziomu hosta poprzez `renderDetails` oraz zwykłe
komponenty Prism.

## Równania w miejscu {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

Równania w tekście oraz blokowe otwierają się bezpośrednio w dokumencie. Kliknij równanie
lub wejdź w sąsiednie równanie w tekście za pomocą klawisza strzałki. `Ctrl/Command + Shift + M`
wstawia równanie w tekście. `Escape` lub `Enter` powoduje powrót do dokumentu;
`Shift + Enter` pozostaje dostępne dla MathLive. Strzałki na krawędziach pozwalają wyjść ze
wzoru. Równanie blokowe bez osiągalnego sąsiada tekstowego tworzy przy wyjściu jeden
edytowalny akapit. Edycje wzorów uczestniczą w historii cofania/ponawiania dokumentu,
włącznie z edycjami z pola źródłowego LaTeX.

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

`math.labels` lokalizuje elementy sterujące hosta; `math.locale` wybiera ustawienia
regionalne MathLive. MathLive używa ustawień regionalnych i wirtualnej klawiatury wspólnych
dla całego dokumentu. Edytory na jednej stronie powinny współdzielić ustawienia regionalne
aplikacji. Host może konfigurować makra, skróty w tekście oraz skróty klawiszowe przez
`math.options`. Są to początkowe, zaufane ustawienia: zamontuj pole ponownie, aby je
zastąpić. Zaimportowany tekst dokumentu nigdy nie dostarcza wykonywalnej konfiguracji.

`MathInput` może być również używany niezależnie. Przekaż kontrolowane `value` oraz
`onChange`; zwrócenie `false` synchronicznie odrzuca edycję. `onExit` przekazuje fokus z
powrotem do hosta, a `onHistory` deleguje cofanie/ponawianie do jego historii transakcji.
`readOnly`, etykiety i wartość pozostają reaktywne. Host zarządza przechowywaniem wersji
roboczych oraz rozwiązywaniem konfliktów.

Silnikiem wizualnym jest [MathLive](https://mathlive.io/mathfield/guides/integration/),
ładowany przy pierwszej edycji. Czcionki są dołączane lokalnie; komponent nie ładuje
zasobów z CDN, plików dźwiękowych ani silnika obliczeniowego. Elementy sterujące MUI i
kolory klawiatury dziedziczą motyw Prism. Moduł oczyszczający zachowuje układ matematyczny,
edytowalne pole wejściowe oraz lokalne ikony SVG, usuwając jednocześnie aktywne znaczniki i
odwołania do zasobów zewnętrznych. Jeśli ładowanie widoku wizualnego nie powiedzie się,
pole źródłowe LaTeX pozostaje użyteczne.

Nietknięty blok zachowuje swoje dokładne źródło, włącznie ze znakami końca wiersza.
Edytowany blok jest serializowany jako Markdown/LaTeX; sąsiednie nietknięte bloki pozostają
identyczne co do bajtu. Nieobsługiwane metadane matematyczne pozostają w edytorze blokowym
zachowującym źródło. Pusty slot wizualny jest zapisywany jawnie jako `\placeholder{}`.
Błędy składniowe pozostają widoczne wraz ze swoim źródłem. Limity danych wejściowych i
dokumentu odrzucają zmianę atomowo zamiast zapisywać ucięte wyrażenie.

Jest to edycja notacji. Nie ustala równoważności matematycznej, nie waliduje dowodu ani
nie przyznaje certyfikatu; operacje te należą do usługi weryfikacji hosta. Limity długości
nie ustanawiają ograniczenia czasowego dla dowolnego kodu LaTeX ani zaufanych makr
zdefiniowanych przez użytkownika.

### Odznaki obserwacji w grafach wiedzy {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` oraz `KnowledgeRelation` akceptują opcjonalne `badges: readonly KnowledgeBadge[]`.
Każda odznaka ma `label` oraz opcjonalny `tone` z MUI (`default`, `info`, `success`, `warning`, `error`).
Płótno i indeks renderują te same zawijające się chipy MUI; tekst odznaki uczestniczy w wyszukiwaniu w indeksie.
Aktualizacja obserwacji zachowuje tożsamość obiektu, zaznaczenie oraz strukturę incydencji.

Odznaki to obserwacje dostarczane przez hosta. Prism nie wnioskuje o poprawności dowodu ani
aktualności zależności na podstawie koloru, relacji czy udanego rozmieszczenia układu.
Utrzymuj niezależne wymiary osobno, na przykład `Judgment verified` oraz
`Review dependencies`, i zachowuj dokładną tożsamość obserwacji w inspektorze.

Użyj `useKnowledgeNavigation` z `@omnitron-dev/prism/components/knowledge-graph`
podczas nawigacji po zagnieżdżonych sąsiedztwach (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), aby fokus oraz limity
powtarzających się portów pozostały przewidywalne podczas przejść między grafami.
Ta sama podścieżka eksportuje narzędzia modelu grafu `validateKnowledgeGraph`,
`projectKnowledgeGraph`, `incidenceGraph` oraz `defaultKnowledgeGraphLabels` do
walidacji oraz projekcji widoków o ustalonym zakresie poza biblioteką React.

## Wspólna edycja, wersje robocze i przepływy recenzji {#collaborative-editing-and-reviews}

W połączeniu z [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` udostępnia kompleksowe
prymitywy do wspólnej edycji i recenzowania publikacji:

- **Współpraca na żywo i wersje robocze offline:** `CollaborativeResearchEditor`
  opakowuje `ResearchEditor` za pomocą `ResearchCollaboration` oraz
  `createNetronResearchTransport`, strumieniując edycje zakresów, zaznaczenia
  współpracowników (`ResearchPeerSelection`), historię rewizji
  (`ResearchHistoryTransport`) i rozwiązywanie konfliktów na poziomie regionów
  (`ResearchMergePlan`), a jednocześnie utrwalając trwałe wersje robocze offline
  przez `openResearchDraft` i `listResearchDrafts` (zgłaszając
  `ResearchDraftConflictError` lub `ResearchDraftRevokedError` w przypadku
  współbieżnych lub unieważnionych sesji).
- **Duże artykuły, tabele i matematyka wizualna:** `createResearchArticle` /
  `createResearchArticleAsync` indeksują obszerne manuskrypty naukowe na strony
  z zachowaniem pozycji w źródle (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; gdy do
  `createResearchArticleAsync` przekazany zostanie `signal`, funkcja oddaje
  wykonanie na czas mikrozadania przed pierwszym synchronicznym parsowaniem,
  dzięki czemu zastąpione edycje w tej samej turze pomijają pracę, a jej timer
  jest czyszczony natychmiast po przerwaniu), podczas gdy `ResearchEditor`
  obsługuje edycję pomiędzy stronami artykułu, restrukturyzację tabel w TipTap
  oraz zachowywanie szkiców równań podczas ponownego indeksowania.
- **Dyskusje, sugestie i przepływy pracy:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` oraz `ResearchNotifications` łączą
  wątki przypięte do fragmentów tekstu, wzmianki `@`, proponowane zmiany i
  wieloetapowe stany zatwierdzania z transportami RPC Titan-Lumen.
- **Ścieżki recenzji, analityka i skrzynka odbiorcza:** `ResearchRouteBuilder`
  edytuje warunkowe, zagnieżdżone ścieżki zatwierdzania i etapy recenzentów
  (`createResearchRoute`, `researchRouteError`); `ResearchReviewDashboard` i
  `ResearchReviewInsights` filtrują aktywne okna recenzji (ograniczając
  współbieżne ładowanie stron do maksymalnie 2 na wizytę i łącząc końcowe
  odświeżenia), przenoszą ze słupków trendów do pasujących dokumentów oraz
  eksportują autoryzowane raporty CSV/JSON (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` oraz `ResearchInbox`
  wyświetlają osobiste elementy skrzynki odbiorczej i synchronizują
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
