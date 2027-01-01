---
sidebar_position: 8
id: "pl/frontend/prism/maps"
slug: "/pl/docs/frontend/prism/maps"
title: "Mapy"
description: "Self-hostowane mapy MapLibre, znaczniki, selektor punktu i warstwa zasięgu."
locale: "pl"
canonicalId: "frontend/prism/maps"
canonicalSha256: "b083d6f98fb58616"
---

# Mapy {#maps}

Prism dostarcza komponenty map wielokrotnego użytku oparte na `react-map-gl/maplibre`. Korzystają one z motywu Prism i są zaprojektowane dla platformy dysponującej własnymi kafelkami — Prism nie wykonuje żadnych automatycznych zapytań do publicznych dostawców. Host odpowiada za każdy adres URL przywoływany przez style, czcionki oraz źródła kafelków.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Źródło kafelków należy do Ciebie {#the-tile-source-is-yours}

`<Map>` nigdy nie przełącza się awaryjnie na zewnętrznego dostawcę kafelków. Styl musi pochodzić z jednego z trzech źródeł, w kolejności pierwszeństwa:

1. `styleUrl` przyjmuje adres URL pliku JSON ze stylem lub obiekt `StyleSpecification` przekazany bezpośrednio.
2. `styles={{ light, dark }}` dostarcza kompletne style dla obu motywów Prism.
3. Host może wstrzyknąć `window.__MAP_STYLE_URL__` podczas uruchamiania.

Brak stylu powoduje wyświetlenie komunikatu alertu, który można zlokalizować. Wskaźnik postępu śledzi ładowanie, a ostrzeżenie informuje o błędach źródła.

Zaimportowanie `@omnitron-dev/prism/components/map` nie ładuje `maplibre-gl` ani `pmtiles` w momencie importu. Zamontowanie skonfigurowanego komponentu `<Map>` dynamicznie ładuje `maplibre-gl` oraz `pmtiles` jednorazowo i rejestruje protokół `pmtiles://` przed odczytaniem stylu. W źródle wektorowym lub rastrowym stylu wskaż własne archiwum PMTiles serwowane po HTTP. Jeśli przekazujesz niestandardową właściwość `mapLib`, zarejestruj wymagane protokoły w tym silniku przed zamontowaniem komponentu.

## `<Map>` {#map}

| Właściwość | Typ | Domyślnie | Działanie |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | konfiguracja hosta, następnie alert | Styl kafelków wektorowych |
| `viewport` | `Partial<MapViewport>` | — | Kontrolowana kamera; użyj razem z `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | świat, powiększenie 1 | Wartości domyślne w trybie niekontrolowanym |
| `onViewportChange` | `(next: MapViewport) => void` | — | Każde przesunięcie, przybliżenie i obrót |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Kliknięcie na obszarze mapy |
| `showNavigation` | `boolean` | `true` | Kontrolka przybliżenia i kompasu |
| `showScale` | `boolean` | `true` | Kontrolka skali |
| `showAttribution` | `boolean` | `true` | Kontrolka atrybucji |
| `style` | `CSSProperties` | wysokość 400 px | **Przekaż `height` tutaj** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Style zależne od motywu |
| `messages` | `Partial<MapMessages>` | angielski | Zlokalizowane etykiety i teksty statusów |

Kontener ma wysokość 400 px, chyba że określisz inaczej, przy czym wysokość przekazuje się w `style`, a nie jako osobną właściwość.

## `<MapMarker>` {#mapmarker}

Pinezka pod wskazanymi współrzędnymi, domyślnie ostylowana zgodnie z motywem i możliwa do całkowitego zastąpienia.

| Właściwość | Typ | Działanie |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Pozycja |
| `color` | `string` | Wypełnienie; domyślnie kolor główny motywu |
| `children` | `ReactNode` | Niestandardowy kod DOM zamiast domyślnej pinezki |
| `popup` | `ReactNode` | Treść dymka otwieranego po kliknięciu |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Domyślnie `bottom`, aby czubek pinezki wskazywał dokładnie na współrzędne |
| `interactive` | `boolean` | Domyślnie `true`. Ustaw `false` dla etykiet dekoracyjnych: nadaje `pointer-events: none` oraz `inert` na elemencie nadrzędnym znacznika MapLibre, dzięki czemu kliknięcia przechodzą przez niego, usuwa poddrzewo z kolejności tabulacji i drzewa dostępności, zamyka otwarty dymek oraz wyłącza `onClick` |
| `onClick` | `() => void` | Obsługa kliknięcia |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="pl" />

## `<MapPointPicker>` {#mappointpicker}

Kontrolowany wybór współrzędnych przez kliknięcie na mapie, przeciągnięcie znacznika lub dostępną z klawiatury akcję „Select map centre”. `labels` pozwala zlokalizować wszystkie etykiety selektora. `selectionZoom` (domyślnie 10) steruje zbliżeniem po wybraniu punktu. `readOnly`, `showDetails`, `onClear` oraz typowane `mapProps` umożliwiają dostosowanie selektora bez tworzenia kopii dla konkretnej aplikacji. Długość geograficzna zawija się na antypołudniku; szerokość geograficzna jest walidowana w zakresie [-90,90]. Limit kamery Merkatora nigdy nie modyfikuje zapisanej współrzędnej geograficznej. W projekcjach `globe` i `vertical-perspective` kliknięcia lub przeciągnięcia znacznika poza widoczną kulę ziemską (niebo) są odrzucane — nieprawidłowe przeciągnięcia zachowują przesunięcie uchwytu i przywracają poprzednią wartość `value` (z użyciem `map.isPointOnSurface`, gdy jest dostępna, lub weryfikacji reprojekcji w pikselach CSS).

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

**Odwrotne geokodowanie należy do aplikacji hostującej.** Selektor przyjmuje `geocodeResult` oraz `geocodeLoading` i je renderuje; celowo nie wie, do jakiego backendu wysyłać zapytania — w przeciwnym razie komponent byłby zależny od klienta RPC jednej konkretnej aplikacji.

<PrismExample example="map" deferred="true" hydrate="visible" locale="pl" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` rysuje swoje punkty w pojedynczej warstwie okręgów MapLibre. Włącz `showLabels`, aby dodać warstwę symboli z nazwami. Obie warstwy korzystają z tego samego źródła GeoJSON.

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

Domyślna paleta obejmuje stany `active`, `pending`, `expired`, `disabled` i `retired`. Użyj `colorByStatus`, aby dodać lub nadpisać kolory. `radius` ma domyślną wartość 6 pikseli na każdym poziomie powiększenia.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="pl" />

## `<MapPlaceSearch>` {#mapplacesearch}

Host dostarcza funkcję dostawcy — zazwyczaj jest to wywołanie Netron. Komponent nie ma żadnej wiedzy o uwierzytelnianiu, poświadczeniach dostawcy ani usługach publicznych. Domyślny tryb `mode="submit"` wysyła zapytanie wyłącznie po jawnym zatwierdzeniu; `mode="autocomplete"` włącza wyszukiwanie z opóźnieniem (debounce), gdy dostawca na to zezwala. Nowe dane wejściowe przerywają poprzednie żądanie, a przeterminowane odpowiedzi nie mogą nadpisać bieżących wyników. Kolejność narzucona przez dostawcę jest zachowywana, a nieprawidłowe współrzędne są odrzucane.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Każdy wynik zawiera `id`, `label` i `point: { lng, lat }`. Typy generyczne wyników zachowują metadane dostawcy. `labels`, `minLength`, `limit`, `debounceMs` oraz `disabled` służą do konfiguracji kontrolki. Przekaż `searchKey`, aby izolować oczekujące wyszukiwania przy zmianach dostawcy lub kontekstu (zmiana `searchKey` anuluje trwające żądania i czyści podpowiedzi przy zachowaniu roboczego tekstu; sama zmiana referencji funkcji `search` nie anuluje ani nie restartuje mechanizmu debounce). Użyj `inputValue` i `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) dla kontrolowanego pola tekstowego oraz `onClearSelection(place)` do obserwowania jawnego wyczyszczenia wyboru (przycisk wyczyszczenia lub klawisz Escape przy zamkniętej liście — nigdy podczas edycji tekstu roboczego, zamykania listy ani zmian `searchKey`). Autouzupełnianie wstrzymuje działanie podczas kompozycji IME i zatrzymuje się po utracie fokusu, czyszcząc oczekujące podpowiedzi, aby nieaktualne odpowiedzi nie mogły pojawić się ponownie nawet po powrocie do tego samego dostawcy i zapytania. Błąd, pusty wynik oraz ładowanie są rozróżniane jako osobne stany. Host powinien przekazywać sygnały przerwania (abort) do swojej warstwy transportowej, jeśli jest to obsługiwane.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="pl" />

## Rozmieszczanie etykiet na mapie (`placeMapLabels` i `placeMapLabelsOnMap`) {#map-label-placement}

Aby rozmieszczać etykiety mapy uporządkowane według priorytetu w pikselach CSS tak, by nie nakładały się na siebie ani na kontrolki MapLibre, zaimportuj `placeMapLabels` i `placeMapLabelsOnMap` (oraz `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect`) z `@omnitron-dev/prism/components/map` (lub `@omnitron-dev/prism/components`):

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
// Use placeMapLabelsOnMap(map, candidates, { edgePadding, controlPadding, exclusions })
// to automatically exclude `.maplibregl-ctrl` and `[data-prism-map-control]` controls
// (ignoring candidates with `opacity <= 0`).
```

## Niestandardowe warstwy MapLibre i funkcje pomocnicze współrzędnych {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` reeksportuje również `useMap`, `MapSource`, `MapLayer` oraz `MapPopup` do budowania niestandardowych nakładek GeoJSON/wektorowych wewnątrz `<Map>`, wraz z funkcjami pomocniczymi do walidacji współrzędnych `isMapPoint(value)` i `normalizeMapPoint(point)`.

## Powiązane {#related}

- [Katalog komponentów](./components.md) — pozostała część zestawu widżetów.
- [Motyw](./theme.md) — paleta odczytywana przez te komponenty.
