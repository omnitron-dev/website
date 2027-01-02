---
sidebar_position: 8
id: "pl/frontend/prism/maps"
slug: "/pl/docs/frontend/prism/maps"
title: "Mapy"
description: "Self-hostowane mapy MapLibre, znaczniki, selektor punktu i warstwa zasięgu."
locale: "pl"
canonicalId: "frontend/prism/maps"
canonicalSha256: "407f88ac3acaf524"
---

# Mapy {#maps}

Prism dostarcza komponenty map wielokrotnego użytku oparte na `react-map-gl/maplibre`. Przejmują one motyw Prism i są napisane z myślą o platformie korzystającej z własnych kafelków — Prism nie wykonuje żadnych automatycznych zapytań do publicznych dostawców. Aplikacja hostująca odpowiada za każdy adres URL przywoływany w jej stylach, czcionkach oraz źródłach kafelków.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Źródło kafelków należy do Ciebie {#the-tile-source-is-yours}

Komponent `<Map>` nigdy nie przełącza się awaryjnie na hostowanego dostawcę kafelków. Styl musi pochodzić z jednego z trzech źródeł, w kolejności pierwszeństwa:

1. `styleUrl` przyjmuje adres URL pliku JSON ze stylem lub obiekt `StyleSpecification` przekazany bezpośrednio.
2. `styles={{ light, dark }}` dostarcza kompletne style dla obu motywów Prism.
3. Aplikacja hostująca może wstrzyknąć `window.__MAP_STYLE_URL__` podczas uruchamiania.

Brak stylu wyświetla alert możliwy do zlokalizowania. Wskaźnik postępu śledzi ładowanie, a ostrzeżenie informuje o błędach źródła.

Importowanie `@omnitron-dev/prism/components/map` nie dołącza `maplibre-gl` ani `pmtiles` w momencie importu. Zamontowanie skonfigurowanego komponentu `<Map>` dynamicznie ładuje `maplibre-gl` oraz `pmtiles` jednokrotnie i rejestruje protokół `pmtiles://` przed odczytaniem stylu. Wskaż własne archiwum PMTiles serwowane po HTTP ze źródła wektorowego lub rastrowego w stylu. Jeśli przekazujesz własny prop `mapLib`, zarejestruj wszystkie potrzebne protokoły w tym silniku przed zamontowaniem komponentu.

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
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Style przypisane do motywów |
| `messages` | `Partial<MapMessages>` | angielski | Zlokalizowane etykiety i komunikaty statusu |

Kontener ma wysokość 400 px, o ile nie określisz inaczej, a wysokość przekazuje się w `style`, zamiast w osobnym propie.

## `<MapMarker>` {#mapmarker}

Pinezka pod wskazanymi współrzędnymi, domyślnie ostylowana zgodnie z motywem i możliwa do całkowitego zastąpienia.

| Prop | Typ | Działanie |
| ---- | --- | --------- |
| `longitude` / `latitude` | `number` | Pozycja |
| `color` | `string` | Wypełnienie; domyślnie kolor główny motywu |
| `children` | `ReactNode` | Własny DOM zamiast domyślnej pinezki |
| `popup` | `ReactNode` | Treść dymka otwieranego po kliknięciu |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Domyślnie `bottom`, dzięki czemu czubek pinezki wskazuje dokładne współrzędne |
| `interactive` | `boolean` | Domyślnie `true`. Ustaw `false` dla etykiet dekoracyjnych: nakłada `pointer-events: none` oraz `inert` na hosta znacznika MapLibre, dzięki czemu kliknięcia przechodzą pod spód, usuwa poddrzewo z kolejności tabulacji i drzewa dostępności, zamyka otwarty dymek i wyłącza `onClick` |
| `onClick` | `() => void` | Obsługa kliknięcia |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="pl" />

## `<MapPointPicker>` {#mappointpicker}

Kontrolowany wybór współrzędnych poprzez kliknięcie mapy, przeciągnięcie znacznika lub dostępną z klawiatury akcję „Select map centre”. Prop `labels` pozwala zlokalizować każdą etykietę selektora. `selectionZoom` (domyślnie 10) steruje przybliżeniem po wybraniu punktu. `readOnly`, `showDetails`, `onClear` oraz typowane `mapProps` umożliwiają dostosowanie selektora bez tworzenia osobnej kopii dla konkretnej aplikacji. Długość geograficzna zawija się na antypołudniku, a szerokość geograficzna jest walidowana w zakresie [-90,90]. Limit kamery dla odwzorowania Merkatora nigdy nie modyfikuje zapisanych współrzędnych geograficznych. W rzutach `globe` oraz `vertical-perspective` kliknięcia lub przeciągnięcia znacznika poza widoczny obszar kuli ziemskiej (na niebo) są odrzucane — nieprawidłowe przeciągnięcia zachowują przesunięcie chwytu i przywracają poprzednią wartość `value` (z użyciem `map.isPointOnSurface`, gdy jest dostępne, lub sprawdzeń reprojekcji w pikselach CSS).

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

**Geokodowanie odwrotne należy do zadań aplikacji hostującej.** Selektor przyjmuje `geocodeResult` oraz `geocodeLoading` i je renderuje; celowo nie wie, który backend odpytać — w przeciwnym razie komponent byłby zależny od klienta RPC jednej konkretnej aplikacji.

<PrismExample example="map" deferred="true" hydrate="visible" locale="pl" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` rysuje swoje punkty w pojedynczej warstwie okręgów (circle layer) MapLibre. Włącz `showLabels`, aby dodać warstwę symboli dla nazw. Obie warstwy korzystają z tego samego źródła GeoJSON.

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

Domyślna paleta obejmuje statusy `active`, `pending`, `expired`, `disabled` i `retired`. Użyj `colorByStatus`, aby dodać lub nadpisać kolory. `radius` ma domyślnie wartość 6 pikseli na każdym poziomie przybliżenia.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="pl" />

## `<MapPlaceSearch>` {#mapplacesearch}

Aplikacja hostująca dostarcza funkcję dostawcy — zazwyczaj wywołanie Netron. Komponent nie ma wiedzy o uwierzytelnianiu, poświadczeniach dostawcy ani usługach publicznych. Domyślny tryb `mode="submit"` wysyła zapytanie dopiero po jawnym zatwierdzeniu; `mode="autocomplete"` włącza wyszukiwanie z opóźnieniem (debounce), gdy dostawca na to pozwala. Nowe wprowadzenie tekstu przerywa poprzednie żądanie, a nieaktualne odpowiedzi nie mogą zastąpić bieżących wyników. Kolejność rankingu dostawcy jest zachowywana, a nieprawidłowe współrzędne są odrzucane.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Każdy wynik zawiera `id`, `label` oraz `point: { lng, lat }`. Typy generyczne wyników zachowują metadane dostawcy. `labels`, `minLength`, `limit`, `debounceMs` i `disabled` konfigurują kontrolkę. Przekaż `searchKey`, aby rozdzielić oczekujące wyszukiwania przy zmianach dostawcy lub kontekstu (zmiana `searchKey` anuluje trwające żądania i czyści podpowiedzi, zachowując wpisany szkic tekstu; sama zmiana referencji funkcji `search` nie anuluje ani nie restartuje mechanizmu debounce). Użyj `inputValue` i `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`), aby kontrolować tekst roboczy, oraz `onClearSelection(place)`, aby obserwować jawne wyczyszczenia (przycisk czyszczenia lub klawisz Escape przy zamkniętej liście — nigdy przy edycji tekstu, zamknięciu listy ani zmianach `searchKey`). Autouzupełnianie wstrzymuje się podczas kompozycji IME i zatrzymuje po utracie fokusu, czyszcząc oczekujące podpowiedzi, aby nieaktualne odpowiedzi nie mogły pojawić się ponownie nawet po powrocie do tego samego dostawcy i zapytania. Błąd, pusty wynik i stan ładowania są rozróżniane. Aplikacja hostująca powinna propagować przerwania (abort) do swojej warstwy transportowej, jeśli jest to obsługiwane.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="pl" />

## Rozmieszczanie etykiet na mapie (`placeMapLabels` i `placeMapLabelsOnMap`) {#map-label-placement}

Aby rozmieszczać uporządkowane według priorytetu etykiety mapy w pikselach CSS bez nachodzenia na siebie nawzajem ani na kontrolki MapLibre, zaimportuj `placeMapLabels` i `placeMapLabelsOnMap` (oraz `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect`) z `@omnitron-dev/prism/components/map` (lub `@omnitron-dev/prism/components`):

```typescript
import {
  placeMapLabels,
  type MapLabelCandidate,
  type MapLabelRect,
} from '@omnitron-dev/prism/components/map';

const viewport: MapLabelRect = { left: 8, top: 8, right: 632, bottom: 472 };
const candidates: MapLabelCandidate[] = [
  {
    id: 'hub',
    placements: [
      { anchor: 'top', bounds: { left: 132, top: 96, right: 228, bottom: 120 } },
      { anchor: 'bottom', bounds: { left: 132, top: 128, right: 228, bottom: 152 } },
    ],
  },
];

const layout = placeMapLabels(candidates, viewport);
// layout.getPlacement('hub') and layout.hitTest(x, y) share exact placed rects.
// Use placeMapLabelsOnMap(candidates, map, { edgePadding, controlPadding, exclusions })
// to automatically exclude `.maplibregl-ctrl` and `[data-prism-map-control]` controls
// (ignoring candidates with `opacity <= 0`).
```

## Własne warstwy MapLibre i funkcje pomocnicze współrzędnych {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` reeksportuje również `useMap`, `MapSource`, `MapLayer` oraz `MapPopup` do budowania własnych nakładek GeoJSON/wektorowych wewnątrz `<Map>`, wraz z funkcjami pomocniczymi do walidacji współrzędnych `isMapPoint(value)` i `normalizeMapPoint(lng, lat)`.

## Powiązane {#related}

- [Katalog komponentów](./components.md) — pozostała część zestawu widżetów.
- [Motyw](./theme.md) — paleta używana przez te komponenty.
