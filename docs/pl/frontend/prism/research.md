---
sidebar_position: 12
id: "pl/frontend/prism/research"
slug: "/pl/docs/frontend/prism/research"
title: "Badawcze przestrzenie robocze"
description: "Dokumenty naukowe, edycja blokowa i typowane grafy wiedzy ze wspólnym motywem MUI."
locale: "pl"
canonicalId: "frontend/prism/research"
canonicalSha256: "8b28710f0d77f855"
---

# Badawcze przestrzenie robocze {#research-workspaces}

Prism udostępnia niezależnie komponowalne komponenty dla aplikacji badawczych:

| Komponent | Import | Rola |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Renderowanie Markdown, równań, diagramów, metadanych źródłowych oraz zarejestrowanych bloków interaktywnych |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | Edycja bloków naukowych i dostarczanie dokładnej migawki źródła |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | Wizualna edycja LaTeX w miejscu lub poprzez pole źródłowe |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | Przeglądanie encji i typowanych relacji w postaci grafu lub przeszukiwalnego indeksu |

Zaimportuj odpowiednią podścieżkę `styles.css` dla każdego komponentu. Renderuj je
w ramach motywu Prism aplikacji. Przyciski, pola wyszukiwania, okna dialogowe
wstawiania i menu bloków korzystają z MUI, dzięki czemu nadpisania komponentów
oraz ustawienia lokalizacji aplikacji działają również wewnątrz przestrzeni roboczej.

`parseResearchMarkdown` rozpoznaje równania w tekście i równania blokowe bez
ładowania silnika renderującego równania. Widok dokumentu i edytor renderują je
za pomocą zadeklarowanej w Prism zależności KaTeX, a tokenizer Markdown jest
dostarczany razem z Prism. Aplikacje klienckie nie muszą nadpisywać drugiej wersji
silnika renderującego.

## Jeden system wizualny {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Kolory pochodzą z `theme.palette`, a zaokrąglenia edytora i grafu z
`theme.shape.borderRadius`. Nadpisuj je poprzez [motyw Prism](./theme.md),
zamiast dodawać globalne reguły CSS dla `button` lub `input`. Komponenty naukowe
udostępniają również dwie dziedziczone zmienne CSS:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Pierwsza steruje granicami strukturalnymi. Druga kontroluje fokus klawiatury
oraz wskaźnik wstawiania w edytorze. Zaznaczenie zmienia kolor bez przesuwania
układu. Węzły, kontrolki i krawędzie React Flow oraz przeszukiwalny indeks
dziedziczą tę samą paletę. Natywne kontrolki płótna pozostają ograniczone do
zakresu grafu.

Właściwości `className` i `sx` umożliwiają stylowanie na poziomie pojedynczej
instancji. Etykiety grafu i edytora są konfigurowalne — przekaż obiekt `labels`,
aby zlokalizować ich kontrolki. Slot `renderDetails` grafu może zawierać
specyficzne dla aplikacji informacje o rewizji i weryfikacji, bez wiązania
Prism z backendem tej aplikacji.

## Oddzielenie semantyki dokumentu od semantyki wiedzy {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

`ResearchEditor` przyjmuje `initialSource`. Jego wywołanie zwrotne `onChange`
dostarcza obiekt `ResearchSnapshot`; wywołaj `getSource()`, aby uzyskać dokładne
bieżące źródło. Imperatywna metoda `ResearchEditorHandle.getSnapshot()` odczytuje
ten sam stan, w tym ostatnią dostarczoną transakcję. Podczas ładowania innej
wersji dokumentu zmień klucz Reacta albo jawnie uzgodnij istniejący szkic przed
jego zastąpieniem. Właściwość `readOnly` wyłącza edycję bezpośrednio na
powierzchni contenteditable.

Zarejestrowane widżety naukowe korzystają z jawnych wpisów typu/wersji. Dokument
nie może autoryzować nowych wykonywalnych widżetów. Nieobsługiwane bloki
źródłowe zostają zachowane, a zmiana rejestru widżetów po stronie hosta nie
powoduje utraty szkicu.

`KnowledgeGraph` przyjmuje dane `KnowledgeGraphData` ze stabilnymi
identyfikatorami encji i relacji. Relacje mają uporządkowane porty
wejścia/wyjścia: nie są spłaszczane do dowolnych krawędzi między parami węzłów.
Komponent waliduje referencje przed projekcją i ogranicza wyświetlane
sąsiedztwo za pomocą `visibleBudget`. Pominięte relacje są jawnie zliczane.
Przeciąganie zmienia współrzędne wizualne przez `onLayoutChange`, ale nie zmienia
samej relacji wiedzy.

Role krawędzi są mierzone i rozmieszczane wspólnie, z nienakładającymi się
polami etykiet, które omijają również granice węzłów. Wykropkowane linie
odniesienia utrzymują powiązanie z przesuniętymi etykietami, a powtarzające się
role nigdy nie są łączone. Właściwości `edgeLabelGap` i `edgeLabelMaxWidth`
konfigurują odstępy oraz zawijanie tekstu. Dopasowanie widoku uwzględnia obszar
zajmowany przez etykiety. Kliknięcie linii zaznacza relację, natomiast
przeciąganie nadal zmienia wyłącznie współrzędne.

Host odpowiada za trwałość danych, uprawnienia, wybór rewizji oraz sprawdzanie
dowodów. Wizualne zaznaczenie ani wyrenderowane równanie nie stanowi certyfikatu
dowodu. Przekazuj status weryfikacji i diagnostykę z poziomu hosta poprzez
`renderDetails` oraz standardowe komponenty Prism.

## Równania w miejscu {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

Równania w tekście i równania blokowe otwierają się bezpośrednio wewnątrz
dokumentu. Kliknij równanie lub wejdź do sąsiedniego równania w tekście za pomocą
klawisza strzałki. Skrót `Ctrl/Command + Shift + M` wstawia równanie w tekście.
`Escape` lub `Enter` przywraca fokus do dokumentu; `Shift + Enter` pozostaje
dostępne dla MathLive. Strzałki na krawędziach pozwalają wyjść ze wzoru.
Równanie blokowe bez osiągalnego sąsiedniego bloku tekstowego tworzy przy wyjściu
jeden edytowalny akapit. Zmiany we wzorach uczestniczą w historii cofania i
ponawiania dokumentu, włącznie z edycjami wykonywanymi w polu źródłowym LaTeX.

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

`math.labels` lokalizuje kontrolki hosta, a `math.locale` wybiera ustawienia
regionalne MathLive. MathLive używa wspólnych dla całego dokumentu ustawień
regionalnych oraz klawiatury wirtualnej. Edytory na jednej stronie powinny
współdzielić ustawienia regionalne aplikacji. Host może konfigurować makra,
skróty w tekście i skróty klawiszowe poprzez `math.options`. Są to początkowe,
zaufane ustawienia — aby je zastąpić, ponownie zamontuj pole wejściowe.
Zaimportowany tekst dokumentu nigdy nie dostarcza wykonywalnej konfiguracji.

`MathInput` może być również używany niezależnie. Przekaż kontrolowane
właściwości `value` i `onChange`; zwrócenie `false` synchronicznie odrzuca
zmianę. `onExit` zwraca fokus do hosta, a `onHistory` deleguje cofanie i
ponawianie do jego historii transakcji. `readOnly`, etykiety i wartość pozostają
reaktywne. Host odpowiada za przechowywanie szkiców oraz rozwiązywanie
konfliktów.

Silnikiem wizualnym jest [MathLive](https://mathlive.io/mathfield/guides/integration/),
ładowany przy pierwszej edycji. Czcionki są dołączane lokalnie; komponent nie
pobiera zasobów z CDN, plików dźwiękowych ani silnika obliczeniowego. Kontrolki
MUI i kolory klawiatury dziedziczą motyw Prism. Sanitizer zachowuje układ
matematyczny, edytowalne pole wejściowe oraz lokalne ikony SVG, usuwając
jednocześnie aktywne znaczniki i odwołania do zasobów zewnętrznych. Jeśli
załadowanie trybu wizualnego się nie powiedzie, pole źródłowe LaTeX pozostaje
w pełni użyteczne.

Nienaruszony blok zachowuje swoje dokładne źródło, włącznie ze znakami końca
linii. Edytowany blok jest serializowany jako Markdown/LaTeX; sąsiednie
nienaruszone bloki pozostają identyczne co do bajtu. Nieobsługiwane metadane
matematyczne pozostają w edytorze bloków zachowującym źródło. Pusty slot
wizualny jest jawnie zapisywany jako `\placeholder{}`. Błędy składniowe pozostają
widoczne wraz ze swoim źródłem. Limity rozmiaru wejścia i dokumentu odrzucają
zmianę atomowo, zamiast zapisywać obcięte wyrażenie.

Jest to wyłącznie edycja notacji. Nie stwierdza ona równoważności matematycznej,
nie waliduje dowodu ani nie przyznaje certyfikatu — operacje te należą do usługi
weryfikacyjnej hosta. Limity długości nie wyznaczają ograniczenia czasowego dla
dowolnego kodu LaTeX ani zaufanych makr zdefiniowanych przez użytkownika.

### Odznaki obserwacji w grafach wiedzy {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` i `KnowledgeRelation` przyjmują opcjonalne pole `badges: readonly KnowledgeBadge[]`.
Każda odznaka ma właściwość `label` oraz opcjonalny `tone` MUI (`default`, `info`, `success`, `warning`, `error`).
Płótno i indeks renderują te same zawijające się chipy MUI, a tekst odznak bierze udział w wyszukiwaniu w indeksie.
Aktualizacja obserwacji zachowuje tożsamość obiektów, zaznaczenie oraz strukturę incydencji.

Odznaki są obserwacjami dostarczanymi przez hosta. Prism nie wnioskuje o poprawności dowodu ani aktualności zależności
na podstawie koloru, relacji czy udanego układu grafu. Niezależne wymiary należy utrzymywać oddzielnie — na przykład
`Judgment verified` i `Review dependencies` — oraz zachować dokładną tożsamość obserwacji w inspektorze.
