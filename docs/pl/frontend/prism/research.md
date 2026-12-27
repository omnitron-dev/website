---
sidebar_position: 12
id: "pl/frontend/prism/research"
slug: "/pl/docs/frontend/prism/research"
title: "Badawcze przestrzenie robocze"
description: "Dokumenty naukowe, edycja blokowa i typowane grafy wiedzy ze wspólnym motywem MUI."
locale: "pl"
canonicalId: "frontend/prism/research"
canonicalSha256: "4ec683dfd0b30f75"
---

# Badawcze przestrzenie robocze {#research-workspaces}

Prism dostarcza niezależnie komponowane komponenty dla aplikacji badawczych:

| Komponent | Import | Odpowiedzialność |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Renderowanie Markdowna, równań, diagramów, metadanych źródłowych oraz zarejestrowanych bloków interaktywnych |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | Edycja bloków naukowych i dostarczanie dokładnej migawki źródła |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | Wizualna edycja LaTeX-a w miejscu lub przez pole źródła |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | Przeglądanie encji i typowanych relacji w postaci grafu lub przeszukiwalnego indeksu |

Zaimportuj odpowiednią podścieżkę `styles.css` dla każdego komponentu. Renderuj je
w ramach motywu Prism danej aplikacji. Przyciski, pola wyszukiwania, okna dialogowe
wstawiania oraz menu bloków korzystają z MUI, więc nadpisania komponentów aplikacji
i ustawienia lokalizacji obowiązują również wewnątrz przestrzeni roboczej.

`parseResearchMarkdown` rozpoznaje równania śródliniowe i blokowe bez ładowania
silnika renderującego równania. Przekaż `sourceProfile="docusaurus"` do `ResearchDocument`
lub `parseResearchMarkdown` podczas renderowania dokumentów deklarujących jawne
kotwice nagłówków `{#id}` oraz linki `#fragment` z przestrzeniami nazw (domyślny
profil `'research'` traktuje nagłówki dosłownie). Czytnik i edytor renderują za pomocą
zależności KaTeX zadeklarowanej w Prism; tokenizer Markdowna jest dostarczany razem
z Prism. Konsumenci nie muszą nadpisywać drugiej wersji renderera. Diagramy
wyśrodkowują się do swojej naturalnej szerokości i zmniejszają do 75% na wąskich
ekranach, zanim włączy się przewijanie poziome; niestandardowe renderery mogą
współdzielić to samo skalowanie za pomocą `diagramMediaStyle(viewBox, fit)` oraz
`useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`.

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

Pierwsza kontroluje granice strukturalne. Druga kontroluje fokus klawiatury
oraz wskaźnik wstawiania w edytorze. Zaznaczenie zmienia kolor bez przesuwania
układu. Węzły, kontrolki, krawędzie React Flow oraz przeszukiwalny indeks
dziedziczą tę samą paletę. Natywne kontrolki płótna pozostają ograniczone zakresem do grafu.

`className` oraz `sx` umożliwiają kompozycję na poziomie pojedynczej instancji.
Etykiety grafu i edytora są konfigurowalne; przekaż obiekt `labels`, aby zlokalizować
ich kontrolki. Slot `renderDetails` grafu może zawierać specyficzne dla aplikacji
informacje o rewizji i weryfikacji bez wiązania Prism z backendem tej aplikacji.

## Oddzielaj semantykę dokumentu od semantyki wiedzy {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

`ResearchEditor` przyjmuje `initialSource`. Jego wywołanie zwrotne `onChange` dostarcza
obiekt `ResearchSnapshot`; wywołaj `getSource()`, aby uzyskać dokładne bieżące źródło.
Imperatywne `ResearchEditorHandle.getSnapshot()` odczytuje ten sam stan, włączając
ostatnią dostarczoną transakcję. Podczas ładowania innej edycji zastąp klucz Reacta
albo jawnie uzgodnij istniejący szkic przed jego zastąpieniem. `readOnly` wyłącza
edycję na samej powierzchni `contenteditable`.

Zarejestrowane widżety naukowe używają jawnych wpisów typu/wersji. Dokument
nie może autoryzować nowych widżetów wykonywalnych. Nieobsługiwane bloki źródłowe
pozostają zachowane, a zmiana rejestru widżetów hosta nie odrzuca szkicu.

`KnowledgeGraph` przyjmuje `KnowledgeGraphData` ze stabilnymi identyfikatorami encji
i relacji. Relacje mają uporządkowane porty wejścia/wyjścia: nie są spłaszczane do
dowolnych krawędzi parami. Komponent waliduje referencje przed projekcją i ogranicza
wyświetlane sąsiedztwo za pomocą `visibleBudget`. Pominięte relacje są zliczane jawnie.
Przeciąganie zmienia współrzędne wizualne za pośrednictwem `onLayoutChange`; nie zmienia
samej relacji wiedzy.

Role krawędzi są mierzone i rozmieszczane wspólnie, z nienachodzącymi na siebie
polami etykiet, które omijają również obrysy węzłów. Wykropkowane linie prowadzące
zachowują powiązanie z przesuniętymi etykietami; powtarzające się role nigdy nie są
scalane. `edgeLabelGap` i `edgeLabelMaxWidth` konfigurują odstępy oraz zawijanie tekstu.
Dopasowanie do widoku uwzględnia obszar zajmowany przez etykiety. Kliknięcie linii
zaznacza relację; przeciąganie nadal zmienia wyłącznie współrzędne. Rozwinięcie grafu
otwiera pełnoekranowe okno dialogowe, którego dostępna nazwa pochodzi z widocznego
tytułu grafu (`labels.title`), a naciśnięcie Escape lub przycisku zwinięcia przywraca
fokus klawiatury na śródliniowy przycisk rozwijania (`labels.expand` /
`labels.collapse`).

Host odpowiada za trwałość danych, uprawnienia, wybór rewizji oraz sprawdzanie dowodów.
Zaznaczenie wizualne ani wyrenderowane równanie nie stanowi certyfikatu dowodu. Dostarczaj
status weryfikacji i diagnostykę z poziomu hosta poprzez `renderDetails` oraz zwykłe
komponenty Prism.

## Równania w miejscu {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

Równania śródliniowe i blokowe otwierają się wewnątrz dokumentu. Kliknij równanie lub
wejdź do sąsiadującego równania śródliniowego za pomocą klawisza strzałki. `Ctrl/Command + Shift + M`
wstawia równanie śródliniowe. `Escape` lub `Enter` wraca do dokumentu;
`Shift + Enter` pozostaje dostępne dla MathLive. Strzałki na krawędziach wyprowadzają
nawigację poza formułę. Równanie blokowe niemające osiągalnego sąsiada tekstowego tworzy
przy wyjściu jeden edytowalny akapit. Edycje formuł uczestniczą w historii cofania/ponawiania
dokumentu, włączając edycje z pola źródłowego LaTeX.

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

`math.labels` lokalizuje kontrolki hosta; `math.locale` wybiera ustawienia regionalne
MathLive. MathLive korzysta z globalnych dla dokumentu ustawień regionalnych oraz
klawiatury wirtualnej. Edytory na jednej stronie powinny współdzielić ustawienia regionalne
aplikacji. Host może konfigurować makra, skróty śródliniowe i przypisania klawiszy przez
`math.options`. Są to początkowe, zaufane ustawienia: zamontuj pole ponownie, aby je
zastąpić. Importowany tekst dokumentu nigdy nie dostarcza wykonywalnej konfiguracji.

`MathInput` można także używać niezależnie. Przekaż kontrolowane `value` oraz
`onChange`; zwrócenie `false` synchronicznie odrzuca edycję. `onExit` przekazuje
fokus z powrotem do hosta, a `onHistory` deleguje operacje cofania/ponawiania do jego
historii transakcji. `readOnly`, etykiety i wartość pozostają reaktywne. Host odpowiada
za przechowywanie szkiców i rozwiązywanie konfliktów.

Silnikiem wizualnym jest [MathLive](https://mathlive.io/mathfield/guides/integration/),
ładowany przy pierwszej edycji. Czcionki są dołączone lokalnie; komponent nie ładuje
zasobów z CDN, plików dźwiękowych ani silnika obliczeniowego. Kontrolki MUI oraz kolory
klawiatury dziedziczą motyw Prism. Sanitizer zachowuje układ matematyczny, edytowalne
ujście wejścia oraz lokalne ikony SVG, usuwając aktywne znaczniki i odwołania do zasobów
zewnętrznych. Jeśli ładowanie widoku wizualnego zawiedzie, pole źródłowe LaTeX pozostaje używalne.

Nienaruszony blok zachowuje swoje dokładne źródło, łącznie ze znakami końca linii. Edytowany
blok jest serializowany jako Markdown/LaTeX; sąsiednie nienaruszone bloki pozostają
identyczne co do bajtu. Nieobsługiwane metadane matematyczne pozostają w zachowującym
źródło edytorze blokowym. Puste miejsce wizualne jest zapisywane jawnie jako `\placeholder{}`.
Błędy składniowe pozostają widoczne wraz ze swoim źródłem. Limity długości wejścia i
dokumentu odrzucają zmianę atomowo zamiast zapisywać obcięte wyrażenie.

Jest to edycja notacji. Nie ustala ona równoważności matematycznej, nie waliduje
dowodu ani nie przyznaje certyfikatu; operacje te należą do usługi weryfikacji po
stronie hosta. Limity długości nie stanowią ograniczenia czasu wykonania dla dowolnego
kodu LaTeX ani zaufanych makr zdefiniowanych przez użytkownika.

### Odznaki obserwacji w grafach wiedzy {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` i `KnowledgeRelation` akceptują opcjonalne pole `badges: readonly KnowledgeBadge[]`.
Każda odznaka ma `label` oraz opcjonalny `tone` z MUI (`default`, `info`, `success`, `warning`, `error`).
Płótno i indeks renderują te same zawijające się chipy MUI; tekst odznak uczestniczy w wyszukiwaniu w indeksie.
Aktualizacja obserwacji zachowuje tożsamość obiektów, zaznaczenie oraz strukturę incydencji.

Odznaki są obserwacjami dostarczanymi przez hosta. Prism nie wnioskuje o poprawności dowodu ani aktualności zależności
na podstawie koloru, relacji czy udanego rozmieszczenia układu. Utrzymuj niezależne wymiary osobno, na przykład
`Judgment verified` i `Review dependencies`, oraz zachowuj dokładną tożsamość obserwacji w inspektorze.
