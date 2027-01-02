---
sidebar_position: 12
id: "pl/frontend/prism/research"
slug: "/pl/docs/frontend/prism/research"
title: "Przestrzenie badawcze"
description: "Dokumenty naukowe, edycja blokowa i typowane grafy wiedzy ze wspólnym motywem MUI."
locale: "pl"
canonicalId: "frontend/prism/research"
canonicalSha256: "c946942a2327718a"
---

# Przestrzenie badawcze {#research-workspaces}

Prism dostarcza niezależnie komponowane komponenty dla aplikacji badawczych:

| Komponent | Import | Odpowiedzialność |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Renderowanie Markdownu, równań, samodzielnych diagramów Mermaid (`embeddedMedia="text"` ze ścisłą listą dozwolonych tekstowych schematów blokowych), indeksowanych artykułów wielostronicowych, stronicowanych porównań (z kontrolowaną/niekontrolowaną nawigacją po zmianach i `renderChangeActions`) oraz cytatów dokładnie odwzorowanych w źródle (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Edycja bloków naukowych, tabel i wizualnych równań LaTeX ze współpracą na żywo przez Netron (`ResearchCollaboration`, `createNetronResearchTransport`), trwałymi wersjami roboczymi offline (`openResearchDraft`, `listResearchDrafts`), historią rewizji, zakotwiczonymi dyskusjami oraz sugestiami |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter` | `@omnitron-dev/prism/components/research-editor` | Projektowanie warunkowych wieloetapowych ścieżek recenzji (`createResearchRoute`, `researchRouteError`), analiza statystyk i trendów recenzji (`exportReviewOverview`, `researchReviewMetrics`) oraz renderowanie osobistych powiadomień skrzynki odbiorczej sterowanych bezinterfejsowym kontrolerem `ResearchInbox` (`new ResearchInbox(transport)`) |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspekcja encji, typowanych relacji i zagnieżdżonych sąsiedztw z nawigacją zachowującą fokus oraz ograniczonymi portami |

Zaimportuj odpowiednią podścieżkę `styles.css` dla każdego komponentu. Renderuj je
w ramach motywu Prism aplikacji. Przyciski, pola wyszukiwania, okna dialogowe wstawiania
i menu bloków korzystają z MUI, dzięki czemu nadpisania komponentów aplikacji oraz ustawienia
regionalne obowiązują również wewnątrz przestrzeni roboczej.

Funkcja `parseResearchMarkdown` rozpoznaje równania śródwierszowe i blokowe bez ładowania
silnika renderującego równania. Przekaż `sourceProfile="docusaurus"` do `ResearchDocument` lub
`parseResearchMarkdown` podczas renderowania dokumentów deklarujących jawne kotwice nagłówków
`{#id}`, linki `#fragment` z przestrzeniami nazw oraz wyróżnienia w stylu Docusaurusa
(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, zagnieżdżone wyróżnienia przez
dodatkowe dwukropki w parze zewnętrznej, dosłowne niedomknięte znaczniki otwierające z limitami
głębokości stosowanymi przed spłaszczeniem, nienaruszone ogrodzenia wewnątrz kodu/matematyki/surowego HTML
oraz wyróżnienia bezpośrednio po kompletnym komentarzu HTML lub prostym sparowanym `<div>`;
złożone bloki HTML wymagają pustego wiersza; domyślny profil `'research'` traktuje nagłówki
dosłownie). Czytnik i edytor renderują równania za pomocą zadeklarowanej zależności KaTeX w Prism;
tokenizer Markdownu jest dostarczany wraz z Prism. Aplikacje klienckie nie muszą nadpisywać
drugiej wersji silnika renderującego. Diagramy są wyśrodkowane do swojej naturalnej szerokości
i kurczą się do 75% na wąskich ekranach, zanim pojawi się przewijanie poziome; własne
mechanizmy renderujące mogą współdzielić to samo skalowanie za pomocą `diagramMediaStyle(viewBox, fit)`
i `useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`.

## Jeden system wizualny {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Kolory pochodzą z `theme.palette`, a promienie zaokrągleń edytora i grafu z
`theme.shape.borderRadius`. Nadpisuj je poprzez
[motyw Prism](./theme.md), zamiast dodawać globalne reguły CSS dla `button` lub `input`.
Komponenty naukowe udostępniają także dwie dziedziczone zmienne CSS:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Pierwsza kontroluje granice strukturalne. Druga steruje fokusem klawiatury
oraz wskaźnikiem wstawiania w edytorze. Zaznaczenie zmienia kolor bez przesuwania
układu. Węzły, kontrolki, krawędzie React Flow oraz przeszukiwalny indeks dziedziczą
tę samą paletę. Natywne kontrolki płótna pozostają ograniczone do grafu.

Właściwości `className` i `sx` umożliwiają komponowanie na poziomie pojedynczej instancji.
Etykiety grafu i edytora są konfigurowalne; przekaż obiekt `labels`, aby zlokalizować ich
kontrolki. Slot `renderDetails` grafu może zawierać specyficzne dla aplikacji informacje
o rewizji i weryfikacji bez wiązania Prism z backendem tej aplikacji.

## Oddziel semantykę dokumentu od semantyki wiedzy {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

`ResearchEditor` przyjmuje `initialSource`. Jego wywołanie zwrotne `onChange` dostarcza
`ResearchSnapshot`; wywołaj `getSource()`, aby uzyskać dokładne bieżące źródło.
Imperatywna metoda `ResearchEditorHandle.getSnapshot()` odczytuje ten sam stan,
włącznie z ostatnio dostarczoną transakcją. Jeśli filtr ProseMirror odrzuci
transakcję edycji dokumentu, źródła bloku lub linku, edytor zgłasza zdarzenie
`source_rejected` i pozostawia okno dialogowe edycji otwarte z nienaruszonymi
danymi użytkownika. Podmień klucz React przy ładowaniu innej edycji lub jawnie
uzgodnij istniejącą wersję roboczą przed jej zastąpieniem. `readOnly` wyłącza edycję
bezpośrednio na powierzchni contenteditable.

Zarejestrowane widżety naukowe używają jawnych wpisów typu/wersji. Dokument nie może
autoryzować nowych wykonywalnych widżetów. Nieobsługiwane bloki źródłowe zostają
zachowane, a zmiana rejestru widżetów po stronie hosta nie odrzuca wersji roboczej.

`KnowledgeGraph` przyjmuje `KnowledgeGraphData` ze stabilnymi identyfikatorami encji
i relacji. Relacje mają uporządkowane porty wejścia/wyjścia: nie są spłaszczane do
dowolnych krawędzi między parami węzłów. Komponent waliduje referencje przed projekcją
i ogranicza wyświetlane sąsiedztwo za pomocą `visibleBudget`. Pominięte relacje są
jawnie zliczane. Przeciąganie zmienia współrzędne wizualne poprzez `onLayoutChange`;
nie zmienia relacji wiedzy.

Role krawędzi są mierzone i rozmieszczane wspólnie, z nienachodzącymi na siebie
ramkami etykiet, które omijają również granice węzłów. Kropkowane linie odniesienia
utrzymują powiązanie z przesuniętymi etykietami; powtarzające się role nigdy nie są
łączone. `edgeLabelGap` i `edgeLabelMaxWidth` konfigurują odstępy oraz zawijanie.
Dopasowanie do widoku uwzględnia zasięg etykiet. Kliknięcie linii wybiera relację;
przeciąganie nadal zmienia wyłącznie współrzędne. Rozwinięcie grafu otwiera pełnoekranowe
okno dialogowe, którego dostępna nazwa pochodzi z widocznego tytułu grafu (`labels.title`),
a naciśnięcie Escape lub przycisku zwinięcia przywraca fokus klawiatury do wbudowanego
przycisku rozwijania (`labels.expand` / `labels.collapse`).

Host odpowiada za trwałość danych, uprawnienia, wybór rewizji oraz sprawdzanie dowodów.
Wizualne zaznaczenie ani wyrenderowane równanie nie jest certyfikatem dowodu. Dostarczaj
status weryfikacji i diagnostykę z poziomu hosta poprzez `renderDetails` oraz zwykłe
komponenty Prism.

## Równania w miejscu {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

Równania śródwierszowe i blokowe otwierają się bezpośrednio wewnątrz dokumentu. Kliknij
równanie lub wejdź do sąsiedniego równania śródwierszowego klawiszem strzałki.
`Ctrl/Command + Shift + M` wstawia równanie śródwierszowe. `Escape` lub `Enter`
wraca do dokumentu; `Shift + Enter` pozostaje dostępne dla MathLive. Strzałki na
krawędziach wyprowadzają nawigację poza formułę. Równanie blokowe bez osiągalnego
sąsiada tekstowego tworzy przy wyjściu jeden edytowalny akapit. Edycje formuł
uczestniczą w historii cofania/ponawiania dokumentu, w tym zmiany z pola źródła LaTeX.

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

Właściwość `math.labels` lokalizuje kontrolki hosta; `math.locale` wybiera ustawienia
regionalne MathLive. MathLive używa globalnych dla dokumentu ustawień regionalnych oraz
wirtualnej klawiatury. Edytory na jednej stronie powinny współdzielić ustawienia regionalne
aplikacji. Host może konfigurować makra, skróty śródwierszowe i powiązania klawiszy
poprzez `math.options`. Są to początkowe, zaufane ustawienia: zamontuj pole ponownie,
aby je zastąpić. Zaimportowany tekst dokumentu nigdy nie dostarcza wykonywalnej konfiguracji.

`MathInput` może być również używany niezależnie. Przekaż kontrolowane `value` oraz
`onChange`; zwrócenie `false` synchronicznie odrzuca edycję. `onExit` oddaje fokus
z powrotem do hosta, a `onHistory` deleguje cofanie/ponawianie do jego historii transakcji.
`readOnly`, etykiety oraz wartość pozostają reaktywne. Host odpowiada za przechowywanie
wersji roboczych i rozwiązywanie konfliktów.

Silnikiem wizualnym jest [MathLive](https://mathlive.io/mathfield/guides/integration/),
ładowany przy pierwszej edycji. Czcionki są spakowane lokalnie; komponent nie ładuje
zasobów z CDN, plików dźwiękowych ani silnika obliczeniowego. Kontrolki MUI oraz kolory
klawiatury dziedziczą motyw Prism. Sanityzator zachowuje układ matematyczny, edytowalny
element wejściowy oraz lokalne ikony SVG, jednocześnie usuwając aktywne znaczniki
i odwołania do zasobów zewnętrznych. Jeśli ładowanie warstwy wizualnej zawiedzie, pole
źródłowe LaTeX pozostaje używalne.

Nienaruszony blok zachowuje dokładne źródło, włącznie ze znakami końca linii. Edytowany
blok jest serializowany jako Markdown/LaTeX; sąsiednie nienaruszone bloki pozostają
identyczne co do bajtu. Nieobsługiwane metadane matematyczne pozostają w edytorze
blokowym zachowującym źródło. Pusty slot wizualny jest jawnie zapisywany jako
`\placeholder{}`. Błędy składniowe pozostają widoczne wraz z ich źródłem. Limity
wejścia i dokumentu odrzucają zmianę atomowo, zamiast zapisywać obcięte wyrażenie.

Jest to edycja notacji. Nie stwierdza ona równoważności matematycznej, nie waliduje
dowodu ani nie nadaje certyfikatu; operacje te należą do usługi weryfikacji hosta.
Limity długości nie wyznaczają ograniczenia czasowego dla dowolnego kodu LaTeX ani
zaufanych makr zdefiniowanych przez użytkownika.

### Odznaki obserwacji w grafach wiedzy {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` oraz `KnowledgeRelation` przyjmują opcjonalne pole `badges: readonly KnowledgeBadge[]`.
Każda odznaka ma etykietę `label` i opcjonalny ton MUI `tone` (`default`, `info`, `success`, `warning`, `error`).
Płótno i indeks renderują te same zawijające się chipy MUI; tekst odznaki uczestniczy w wyszukiwaniu w indeksie.
Aktualizacja obserwacji zachowuje tożsamość obiektów, zaznaczenie oraz strukturę incydencji.

Odznaki to obserwacje dostarczane przez hosta. Prism nie wnioskuje o poprawności dowodu
ani aktualności zależności na podstawie koloru, relacji czy udanego układu grafu. Trzymaj
niezależne wymiary oddzielnie, na przykład `Judgment verified` i `Review dependencies`,
oraz zachowaj dokładną tożsamość obserwacji w inspektorze.

Użyj `useKnowledgeNavigation` z `@omnitron-dev/prism/components/knowledge-graph`
podczas nawigacji po zagnieżdżonych sąsiedztwach (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), aby fokus i limity
powtarzających się portów pozostały przewidywalne między przejściami grafu. Ta sama
podścieżka eksportuje narzędzia modelu grafu `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` oraz `defaultKnowledgeGraphLabels` do walidacji oraz projekcji ujęć
z limitem elementów niezależnie od biblioteki React.

## Wspólna edycja, wersje robocze i przepływy recenzji {#collaborative-editing-and-reviews}

W połączeniu z [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) pakiet
`@omnitron-dev/prism/components/research-editor` udostępnia kompletne mechanizmy
do wspólnej edycji oraz recenzowania publikacji:

- **Współpraca na żywo i wersje robocze offline:** `CollaborativeResearchEditor` opakowuje
  `ResearchEditor` za pomocą `ResearchCollaboration` i
  `createNetronResearchTransport`, strumieniując edycje zakresów, zaznaczenia innych użytkowników
  (`ResearchPeerSelection`), historię rewizji (`ResearchHistoryTransport`) oraz
  rozwiązywanie konfliktów na poziomie regionów (`ResearchMergePlan`), jednocześnie zapisując
  trwałe wersje robocze offline za pomocą `openResearchDraft` i `listResearchDrafts`
  (zgłaszając `ResearchDraftConflictError` lub `ResearchDraftRevokedError` w przypadku
  współbieżnych lub unieważnionych sesji).
- **Duże artykuły, diagramy, porównania i matematyka wizualna:** `createResearchArticle` /
  `createResearchArticleAsync` indeksują obszerne manuskrypty naukowe na
  strony z zachowanymi pozycjami źródłowymi (`ResearchArticle`, `ResearchComparison` — obsługujące
  `initialChangeIndex`, kontrolowane `changeIndex` / `onChangeIndexChange(index, change)`
  oraz `renderChangeActions(change, index)` — samodzielny `ResearchDiagram` z
  `embeddedMedia?: 'inline' | 'text'` pozwalający na wyświetlanie wyłącznie tekstowych schematów blokowych przed
  załadowaniem Mermaid przy jednoczesnym zachowaniu silników innych niż Mermaid jako bloków źródłowych,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; gdy do
  `createResearchArticleAsync` zostanie przekazany `signal`, funkcja wstrzymuje się na jedno mikrozadanie
  przed pierwszym synchronicznym parsowaniem, dzięki czemu zastąpione edycje z tej samej tury nie wykonują zbędnej pracy, a
  w przypadku przerwania natychmiast czyści swój timer), podczas gdy `ResearchEditor` obsługuje edycję
  między stronami artykułu, restrukturyzację tabel w TipTap oraz zachowywanie roboczych
  równań podczas ponownego indeksowania.
- **Dyskusje, sugestie i przepływy pracy (typy konfiguracji i transportu):** interfejsy
  TypeScript `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` i `ResearchNotifications` (eksporty wyłącznie typów przekazywane jako
  właściwości do `CollaborativeResearchEditor`) łączą wątki zakotwiczone we fragmentach tekstu,
  wzmianki `@`, proponowane zmiany oraz wieloetapowe stany akceptacji z transportami RPC
  Titan-Lumen.
- **Ścieżki recenzji, analityka i skrzynka odbiorcza:** `ResearchRouteBuilder` edytuje warunkowe,
  zagnieżdżone ścieżki akceptacji i etapy recenzentów (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` i `ResearchReviewInsights`
  filtrują aktywne okna recenzji (ograniczając liczbę równoległych ładowań stron do najwyżej 2 na
  wizytę i scalając końcowe odświeżenia), umożliwiają nawigację ze słupków trendów do pasujących
  dokumentów oraz eksportują autoryzowane raporty CSV/JSON (`exportReviewOverview`,
  `researchReviewMetrics`); `<ResearchNotificationCenter inbox={...} />` renderuje
  elementy osobistej skrzynki odbiorczej obsługiwanej przez klasę kontrolera `ResearchInbox` niezależną od warstwy UI
  (`new ResearchInbox(transport)`), która synchronizuje potwierdzenia odczytu przez Netron.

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
  ResearchDraftRevokedError,
  createResearchRoute,
  type ResearchDraft,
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
  const store = await openResearchDraft(scope);
  try {
    return await store.load();
  } catch (err) {
    if (err instanceof ResearchDraftRevokedError) return null;
    throw err;
  } finally {
    store.close();
  }
}

export async function saveOfflineDraft(scope: ResearchDraftScope, draft: ResearchDraft) {
  const store = await openResearchDraft(scope);
  try {
    await store.save(draft);
    return true;
  } catch (err) {
    if (err instanceof ResearchDraftConflictError || err instanceof ResearchDraftRevokedError) {
      return false;
    }
    throw err;
  } finally {
    store.close();
  }
}
```
