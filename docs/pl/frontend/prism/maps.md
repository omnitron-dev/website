---
sidebar_position: 8
id: "pl/frontend/prism/maps"
slug: "/pl/docs/frontend/prism/maps"
title: "Mapy"
description: "Samodzielnie hostowane mapy MapLibre, znaczniki, selektor punktu i warstwa pokrycia."
locale: "pl"
canonicalId: "frontend/prism/maps"
canonicalSha256: "e49dc4814b6c8522"
---

# Mapy {#maps}

Prism dostarcza komponenty map wielokrotnego użytku zbudowane na bazie `react-map-gl/maplibre`. Przejmują
one motyw Prism i są zaprojektowane dla platformy korzystającej z własnych kafelków —
Prism nie wykonuje żadnych automatycznych zapytań do publicznych dostawców. Host odpowiada
za każdy adres URL wskazywany przez jego style, czcionki oraz źródła kafelków.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Źródło kafelków należy do Ciebie {#the-tile-source-is-yours}

`<Map>` nigdy nie przełącza się awaryjnie na zewnętrznego dostawcę kafelków. Styl musi pochodzić z jednego
z trzech źródeł, w kolejności priorytetów:

1. `styleUrl` przyjmuje adres URL pliku JSON ze stylem lub wbudowany obiekt `StyleSpecification`.
2. `styles={{ light, dark }}` dostarcza kompletne style dla obu motywów Prism.
3. Host może wstrzyknąć `window.__MAP_STYLE_URL__` podczas uruchamiania.

Brakujący styl wyświetla lokalizowalny alert. Wskaźnik postępu śledzi ładowanie, a ostrzeżenie informuje o błędach źródła.

Importowanie `@omnitron-dev/prism/components/map` nie dołącza bibliotek `maplibre-gl` ani
`pmtiles` w momencie importu. Zamontowanie skonfigurowanego komponentu `<Map>` dynamicznie ładuje
`maplibre-gl` i `pmtiles` jednokrotnie oraz rejestruje protokół `pmtiles://` przed odczytaniem
stylu. Odwołaj się do własnego archiwum PMTiles serwowanego przez HTTP ze źródła wektorowego lub rastrowego
w stylu. Jeśli przekazujesz własny prop `mapLib`, zarejestruj wszystkie wymagane
protokoły w tym silniku przed zamontowaniem komponentu.

## `<Map>` {#map}

| Prop | Typ | Domyślnie | Działanie |
| ---- | --- | --------- | --------- |
| `styleUrl` | `string \| StyleSpecification` | konfiguracja hosta, następnie alert | Styl kafelków wektorowych |
| `viewport` | `Partial<MapViewport>` | — | Kontrolowana kamera; używaj w parze z `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | świat, przybliżenie 1 | Wartości domyślne w trybie niekontrolowanym |
| `onViewportChange` | `(next: MapViewport) => void` | — | Każde przesunięcie, przybliżenie i obrót |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Kliknięcie na płótnie mapy |
| `showNavigation` | `boolean` | `true` | Kontrolka przybliżenia i kompasu |
| `showScale` | `boolean` | `true` | Kontrolka skali |
| `showAttribution` | `boolean` | `true` | Kontrolka atrybucji |
| `style` | `CSSProperties` | wysokość 400 px | **Przekaż tutaj `height`** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Style zależne od motywu |
| `messages` | `Partial<MapMessages>` | angielski | Zlokalizowane etykiety i komunikaty statusu |

Kontener ma domyślnie 400 px wysokości, o ile nie określisz inaczej, a wysokość przekazuje się w
`style`, zamiast w osobnym propie.

## `<MapMarker>` {#mapmarker}

Pinezka w określonym punkcie, domyślnie ostylowana zgodnie z motywem i możliwa do całkowitego zastąpienia.

| Prop | Typ | Działanie |
| ---- | --- | --------- |
| `longitude` / `latitude` | `number` | Pozycja |
| `color` | `string` | Wypełnienie; domyślnie kolor główny motywu |
| `children` | `ReactNode` | Własny DOM zamiast domyślnej pinezki |
| `popup` | `ReactNode` | Treść dymka otwieranego po kliknięciu |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Domyślnie `bottom`, dzięki czemu czubek pinezki wskazuje dokładne współrzędne |
| `interactive` | `boolean` | Domyślnie `true`. Ustaw `false` dla etykiet dekoracyjnych: nakłada `pointer-events: none` i `inert` na host znacznika MapLibre, aby kliknięcia przechodziły pod spód, usuwa poddrzewo z kolejności tabulacji i drzewa dostępności, zamyka otwarty dymek oraz wyłącza `onClick` |
| `onClick` | `() => void` | Obsługa kliknięcia |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="pl" />

## `<MapPointPicker>` {#mappointpicker}

Kontrolowany wybór współrzędnych poprzez kliknięcie na mapie, przeciągnięcie znacznika lub dostępną z klawiatury
akcję „Wybierz środek mapy”. Prop `labels` lokalizuje każdą etykietę selektora. `selectionZoom`
(domyślnie 10) steruje zbliżeniem po wybraniu punktu. `readOnly`, `showDetails`,
`onClear` oraz typowane `mapProps` pozwalają dostosować selektor bez tworzenia kopii dla konkretnej aplikacji.
Długość geograficzna zawija się na antypołudniku; szerokość geograficzna jest walidowana w zakresie [-90, 90].
Limit kamery w rzucie Merkatora nigdy nie modyfikuje zapisanej współrzędnej geograficznej.

```tsx
const [point, setPoint] = useState<MapPointPickerValue | null>(null);

<MapPointPicker
  value={point}
  onChange={setPoint}
  height={480}
  geocodeResult={address}        // your RPC result, rendered in the side panel
  geocodeLoading={isGeocoding}
  placeholder="Click the map to choose a location"
/>
```

**Odwrotne geokodowanie należy do aplikacji hostującej.** Selektor przyjmuje
`geocodeResult` i `geocodeLoading` oraz je renderuje; nie wie, do jakiego
backendu wysłać zapytanie, i jest to celowe — w przeciwnym razie komponent byłby
uzależniony od klienta RPC konkretnej aplikacji.

<PrismExample example="map" deferred="true" hydrate="visible" locale="pl" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` rysuje swoje punkty w pojedynczej warstwie okręgów MapLibre (`circle layer`). Włącz
`showLabels`, aby dodać warstwę symboli dla nazw. Obie warstwy korzystają z tego samego źródła GeoJSON.

```tsx
<MapCoverageLayer
  id="drops"
  points={drops.map((d) => ({
    id: d.id,
    longitude: d.lng,
    latitude: d.lat,
    status: d.status,     // bucket → colour
    label: d.title,       // shown at zoom 11+ when showLabels is enabled
  }))}
  colorByStatus={{ active: 'green', expired: 'grey' }}
  showLabels
/>
```

Domyślna paleta obsługuje statusy `active`, `pending`, `expired`, `disabled` i `retired`.
Użyj `colorByStatus`, aby dodać lub nadpisać kolory. `radius` ma domyślną wartość 6 pikseli na każdym poziomie przybliżenia.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="pl" />

## `<MapPlaceSearch>` {#mapplacesearch}

Host dostarcza funkcję dostawcy, zazwyczaj wywołanie Netron. Komponent
nie ma wiedzy o uwierzytelnianiu, poświadczeniach dostawcy ani usługach publicznych.
Domyślne `mode="submit"` wykonuje zapytanie dopiero po jawnym wysłaniu formularza;
`mode="autocomplete"` włącza wyszukiwanie z opóźnieniem (debounce), gdy dostawca na to pozwala.
Nowe dane wejściowe przerywają poprzednie zapytanie, a nieaktualne odpowiedzi nie mogą nadpisać
bieżących wyników. Kolejność wyników z dostawcy jest zachowana; nieprawidłowe współrzędne są odrzucane.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Każdy wynik zawiera `id`, `label` oraz `point: { lng, lat }`. Generyczne typy wyników
zachowują metadane dostawcy. `labels`, `minLength`, `limit`, `debounceMs` oraz
`disabled` konfigurują kontrolkę. Przekaż `searchKey`, aby ograniczyć oczekujące wyszukiwania
między zmianami dostawcy lub kontekstu (zmiana `searchKey` anuluje trwające
zapytania i czyści podpowiedzi przy zachowaniu roboczego tekstu; sama nowa referencja
funkcji `search` nie anuluje ani nie restartuje opóźnienia debounce). Użyj `inputValue`
oraz `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) dla
kontrolowanej wartości roboczej, a `onClearSelection(place)` do obserwowania jawnego wyczyszczenia
(przycisk Wyczyść lub klawisz Escape przy zamkniętej liście — nigdy przy edycji roboczego tekstu, zamykaniu listy
ani zmianie `searchKey`). Autouzupełnianie wstrzymuje się podczas kompozycji IME i zatrzymuje po utracie fokusu
(blur), czyszcząc oczekujące podpowiedzi, aby nieaktualne odpowiedzi nie pojawiły się ponownie nawet po
powrocie do tego samego dostawcy i zapytania. Błąd, pusty wynik i stan ładowania są
rozróżniane. Host powinien propagować przerwania (abort) do swojej warstwy transportowej, jeśli jest to obsługiwane.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="pl" />

## Własne warstwy MapLibre i funkcje pomocnicze dla współrzędnych {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` reeksportuje również `useMap`, `MapSource`,
`MapLayer` oraz `MapPopup` do budowania własnych nakładek GeoJSON/wektorowych wewnątrz
`<Map>`, wraz z funkcjami pomocniczymi do walidacji współrzędnych `isMapPoint(value)` oraz
`normalizeMapPoint(point)`.

## Powiązane {#related}

- [Katalog komponentów](./components.md) — pozostała część zestawu widżetów.
- [Motyw](./theme.md) — paleta kolorów odczytywana przez te komponenty.
