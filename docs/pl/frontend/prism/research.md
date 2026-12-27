---
sidebar_position: 12
id: "pl/frontend/prism/research"
slug: "/pl/docs/frontend/prism/research"
title: "Badawcze przestrzenie robocze"
description: "Dokumenty naukowe, edycja blokowa i typowane grafy wiedzy ze wspólnym motywem MUI."
locale: "pl"
canonicalId: "frontend/prism/research"
canonicalSha256: "bc6951a224bede46"
---

# Badawcze przestrzenie robocze {#research-workspaces}

Prism dostarcza niezależnie komponowalne komponenty dla aplikacji badawczych:

| Komponent | Import | Zakres odpowiedzialności |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Renderowanie Markdowna, równań, diagramów, indeksowanych artykułów wielostronicowych, stronicowanych porównań oraz dokładnych cytatów z mapowaniem do źródła (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Edycja bloków naukowych, tabel i wizualnych równań LaTeX ze współpracą na żywo przez Netron (`ResearchCollaboration`, `createNetronResearchTransport`), trwałymi wersjami roboczymi offline (`openResearchDraft`, `listResearchDrafts`), historią wersji, zakotwiczonymi dyskusjami i sugestiami |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Projektowanie warunkowych, wieloetapowych ścieżek recenzji (`createResearchRoute`, `researchRouteError`), analiza metryk i trendów z przeglądów (`exportReviewOverview`, `researchReviewMetrics`) oraz zarządzanie osobistą skrzynką powiadomień |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspekcja encji, typowanych relacji i zagnieżdżonych sąsiedztw z nawigacją zachowującą fokus i ograniczonymi portami |

Zaimportuj odpowiednią podścieżkę `styles.css` dla każdego komponentu. Renderuj je
w ramach motywu Prism używanego w aplikacji. Przyciski, pola wyszukiwania, okna
dialogowe wstawiania oraz menu bloków korzystają z MUI, dzięki czemu nadpisania
komponentów aplikacji i ustawienia regionalne obowiązują również wewnątrz
przestrzeni roboczej.

`parseResearchMarkdown` rozpoznaje równania śródliniowe i blokowe bez ładowania
mechanizmu renderowania równań. Przekaż `sourceProfile="docusaurus"` do
`ResearchDocument` lub `parseResearchMarkdown` podczas renderowania dokumentów
deklarujących jawne kotwice nagłówków `{#id}` oraz linki `#fragment` z przestrzenią
nazw (domyślny profil `'research'` traktuje nagłówki dosłownie). Czytnik i edytor
renderują przez zadeklarowaną zależność KaTeX pakietu Prism; tokenizer Markdown
jest dostarczany razem z Prism. Konsumenci nie muszą nadpisywać drugiej wersji
mechanizmu renderującego. Diagramy są wyśrodkowywane aż do ich naturalnej szerokości
i zmniejszają się do 75% na węższych ekranach przed włączeniem przewijania
poziomego; niestandardowe mechanizmy renderujące mogą współdzielić to samo
skalowanie poprzez `diagramMediaStyle(viewBox, fit)` oraz
`useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`.

## Jednolity system wizualny {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Kolory pochodzą z `theme.palette`, a promienie zaokrągleń edytora i grafu z
`theme.shape.borderRadius`. Nadpisuj je poprzez
[motyw Prism](./theme.md), zamiast dodawać globalne reguły CSS dla `button` lub `input`.
Komponenty naukowe udostępniają również dwie dziedziczone zmienne CSS:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Pierwsza steruje granicami strukturalnymi. Druga odpowiada za fokus klawiatury
i wskaźnik wstawiania w edytorze. Zaznaczenie zmienia kolor bez przesuwania
układu. Węzły React Flow, kontrolki, krawędzie oraz indeks z możliwością
wyszukiwania dziedziczą tę samą paletę. Natywne kontrolki płótna pozostają
ograniczone zakresem do grafu.

`className` oraz `sx` umożliwiają kompozycję na poziomie pojedynczej instancji.
Etykiety grafu i edytora są konfigurowalne; przekaż obiekt `labels`, aby
zlokalizować ich kontrolki. Slot `renderDetails` grafu może zawierać specyficzne
dla aplikacji informacje o rewizjach i weryfikacji bez wiązania Prism
z backendem tej aplikacji.

## Rozdziel semantykę dokumentu i wiedzy {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

`ResearchEditor` przyjmuje `initialSource`. Jego wywołanie zwrotne `onChange`
dostarcza `ResearchSnapshot`; wywołaj `getSource()`, aby uzyskać dokładny bieżący
kod źródłowy. Imperatywne `ResearchEditorHandle.getSnapshot()` odczytuje ten sam
stan, włączając ostatnią dostarczoną transakcję. Podmień klucz React podczas
ładowania innej edycji albo jawnie uzgodnij istniejącą wersję roboczą przed jej
zastąpieniem. `readOnly` wyłącza edycję na samej powierzchni contenteditable.

Zarejestrowane widżety naukowe używają jawnych wpisów typu/wersji. Dokument nie
może autoryzować nowych wykonywalnych widżetów. Nieobsługiwane bloki źródłowe
pozostają zachowane, a zmiana rejestru widżetów po stronie hosta nie powoduje
odrzucenia wersji roboczej.

`KnowledgeGraph` przyjmuje `KnowledgeGraphData` ze stabilnymi identyfikatorami
encji i relacji. Relacje mają uporządkowane porty wejścia/wyjścia: nie są
spłaszczane do arbitralnych krawędzi między parami. Komponent waliduje
referencje przed projekcją i ogranicza wyświetlane sąsiedztwo za pomocą
`visibleBudget`. Pominięte relacje są jawnie zliczane. Przeciąganie zmienia
współrzędne wizualne poprzez `onLayoutChange`; nie zmienia samej relacji wiedzy.

Role krawędzi są mierzone i rozmieszczane wspólnie, z nienachodzącymi na siebie
ramkami etykiet, które omijają również granice węzłów. Przerywane linie
odniesienia zachowują powiązanie z przesuniętymi etykietami; powtarzające się
role nigdy nie są łączone. `edgeLabelGap` i `edgeLabelMaxWidth` konfigurują
odstępy oraz zawijanie tekstu. Dopasowanie do widoku uwzględnia zasięg etykiet.
Kliknięcie linii zaznacza relację; przeciąganie nadal zmienia wyłącznie
współrzędne. Rozwinięcie grafu otwiera pełnoekranowe okno dialogowe, którego
nazwa dostępnościowa pochodzi z widocznego tytułu grafu (`labels.title`),
a naciśnięcie Escape lub przycisku zwinięcia przywraca fokus klawiatury na
śródliniowy przycisk rozwijania (`labels.expand` / `labels.collapse`).

Host odpowiada za trwałość danych, uprawnienia, wybór rewizji oraz sprawdzanie
dowodów. Wizualne zaznaczenie ani wyrenderowane równanie nie stanowią certyfikatu
dowodu. Przekazuj zweryfikowany status i diagnostykę z hosta poprzez
`renderDetails` oraz zwykłe komponenty Prism.

## Równania w miejscu {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

Równania śródliniowe i blokowe otwierają się bezpośrednio wewnątrz dokumentu.
Kliknij równanie lub wejdź do sąsiedniego równania śródliniowego klawiszem
strzałki. `Ctrl/Command + Shift + M` wstawia równanie śródliniowe. `Escape` lub
`Enter` zwraca fokus do dokumentu; `Shift + Enter` pozostaje dostępne dla
MathLive. Strzałki na krawędziach wyprowadzają kursor poza formułę. Równanie
blokowe bez osiągalnego sąsiedniego tekstu tworzy przy wyjściu jeden edytowalny
akapit. Edycje formuł biorą udział w historii cofania/ponawiania dokumentu,
w tym edycje z pola źródłowego LaTeX.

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
regionalne MathLive. MathLive korzysta z ustawień regionalnych i wirtualnej
klawiatury współdzielonych w ramach całego dokumentu. Edytory na jednej stronie
powinny współdzielić ustawienia regionalne aplikacji. Host może konfigurować
makra, skróty śródliniowe i przypisania klawiszy przez `math.options`. Są to
początkowe, zaufane ustawienia: zamontuj komponent wejściowy ponownie, aby je
podmienić. Zaimportowany tekst dokumentu nigdy nie dostarcza wykonywalnej
konfiguracji.

`MathInput` może być również używany niezależnie. Przekaż kontrolowane `value`
oraz `onChange`; zwrócenie `false` synchronicznie odrzuca edycję. `onExit` oddaje
fokus z powrotem do hosta, a `onHistory` deleguje cofanie/ponawianie do jego
historii transakcji. `readOnly`, etykiety i wartość pozostają reaktywne. Host
odpowiada za przechowywanie wersji roboczych i rozwiązywanie konfliktów.

Silnikiem wizualnym jest [MathLive](https://mathlive.io/mathfield/guides/integration/),
ładowany przy pierwszej edycji. Czcionki są dołączane lokalnie; komponent nie
ładuje zasobów z CDN, plików dźwiękowych ani silnika obliczeniowego. Kontrolki
MUI i kolory klawiatury dziedziczą motyw Prism. Sanitizer zachowuje układ
matematyczny, edytowalny element wejściowy oraz lokalne ikony SVG, usuwając
jednocześnie aktywne znaczniki i odwołania do zasobów zewnętrznych. Jeśli
ładowanie warstwy wizualnej nie powiedzie się, pole źródłowe LaTeX pozostaje
w pełni używalne.

Nienaruszony blok zachowuje dokładnie swoje źródło, łącznie z końcami linii.
Edytowany blok jest serializowany jako Markdown/LaTeX; sąsiednie nienaruszone
bloki pozostają identyczne co do bajtu. Nieobsługiwane metadane matematyczne
pozostają w edytorze bloków zachowującym kod źródłowy. Puste miejsce wizualne
jest zapisywane jawnie jako `\placeholder{}`. Błędy składniowe pozostają widoczne
wraz z ich kodem źródłowym. Limity pola wejściowego i dokumentu odrzucają zmianę
atomowo, zamiast zapisywać obcięte wyrażenie.

Jest to edycja notacji. Nie stwierdza ona równoważności matematycznej, nie
weryfikuje dowodu ani nie nadaje certyfikatu; operacje te należą do usługi
weryfikacji po stronie hosta. Limity długości nie stanowią ograniczenia
czasowego dla dowolnego kodu LaTeX ani zaufanych makr zdefiniowanych przez
użytkownika.

### Odznaki obserwacji w grafach wiedzy {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` i `KnowledgeRelation` akceptują opcjonalne `badges: readonly KnowledgeBadge[]`.
Każda odznaka ma `label` oraz opcjonalne `tone` z MUI (`default`, `info`, `success`, `warning`, `error`).
Płótno i indeks renderują te same zawijające się chipy MUI; tekst odznak bierze udział w wyszukiwaniu w indeksie.
Aktualizacja obserwacji zachowuje tożsamość obiektu, zaznaczenie oraz strukturę incydencji.

Odznaki są obserwacjami dostarczanymi przez hosta. Prism nie wnioskuje o poprawności
dowodu ani o aktualności zależności na podstawie koloru, relacji czy poprawnego układu.
Utrzymuj niezależne wymiary osobno, na przykład `Judgment verified` i
`Review dependencies`, i zachowuj dokładną tożsamość obserwacji w inspektorze.

Użyj `useKnowledgeNavigation` z `@omnitron-dev/prism/components/knowledge-graph`
podczas nawigacji po zagnieżdżonych sąsiedztwach (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), aby fokus i granice
powtarzających się portów pozostały przewidywalne między przejściami grafu.

## Współpraca przy edycji, wersje robocze i procesy recenzji {#collaborative-editing-and-reviews}

W połączeniu z [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` dostarcza kompleksowe prymitywy
do wspólnej edycji i recenzji publikacji:

- **Współpraca na żywo i wersje robocze offline:** `CollaborativeResearchEditor`
  opakowuje `ResearchEditor` za pomocą `ResearchCollaboration` oraz
  `createNetronResearchTransport`, strumieniując edycje zakresów, zaznaczenia
  innych użytkowników (`ResearchPeerSelection`), historię wersji
  (`ResearchHistoryTransport`) oraz rozwiązywanie konfliktów na poziomie regionów
  (`ResearchMergePlan`), a jednocześnie utrwalając trwałe wersje robocze offline
  poprzez `openResearchDraft` i `listResearchDrafts` (zgłaszając
  `ResearchDraftConflictError` lub `ResearchDraftRevokedError` w przypadku
  współbieżnych lub unieważnionych sesji).
- **Duże artykuły, tabele i wizualna matematyka:** `createResearchArticle` /
  `createResearchArticleAsync` indeksują obszerne manuskrypty naukowe na strony
  pozycjonowane względem źródła (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`), podczas gdy `ResearchEditor` obsługuje edycję
  pomiędzy stronami artykułu, restrukturyzację tabel w TipTap oraz zachowanie
  wersji roboczych równań podczas ponownego indeksowania.
- **Dyskusje, sugestie i przepływy pracy:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` i `ResearchNotifications` łączą
  zakotwiczone wątki przy fragmentach tekstu, wzmianki `@`, proponowane zmiany
  oraz wieloetapowe stany akceptacji z transportami RPC Titan-Lumen.
- **Ścieżki recenzji, analityka i skrzynka odbiorcza:** `ResearchRouteBuilder`
  edytuje warunkowe, zagnieżdżone ścieżki akceptacji i etapy recenzentów;
  `ResearchReviewDashboard` i `ResearchReviewInsights` filtrują bieżące okna
  recenzji, nawigują ze słupków trendów do pasujących dokumentów i eksportują
  autoryzowane raporty CSV/JSON (`exportReviewOverview`);
  `ResearchNotificationCenter` oraz `ResearchInbox` wyświetlają osobiste
  elementy skrzynki odbiorczej i synchronizują potwierdzenia odczytu przez Netron.
