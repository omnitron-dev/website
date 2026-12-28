---
sidebar_position: 8
id: "pl/frontend/prism/maps"
slug: "/pl/docs/frontend/prism/maps"
title: "Mapy"
description: "Samodzielnie hostowane mapy MapLibre, znaczniki, selektor punktu i warstwa zasięgu."
locale: "pl"
canonicalId: "frontend/prism/maps"
canonicalSha256: "18e965034d03084b"
---

# Mapy {#maps}

Prism dostarcza komponenty map wielokrotnego użytku zbudowane w oparciu o `react-map-gl/maplibre`. Przejmują one
motyw Prism i zostały zaprojektowane dla platformy korzystającej z własnych kafelków —
Prism nie wysyła żadnych automatycznych żądań do publicznych dostawców. Aplikacja hostująca odpowiada
za każdy adres URL wskazywany przez jej style, fonty i źródła kafelków.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Źródło kafelków należy do Ciebie {#the-tile-source-is-yours}

`<Map>` nigdy nie przełącza się awaryjnie na zewnętrznego dostawcę kafelków. Styl musi pochodzić z jednego
z trzech źródeł, w kolejności pierwszeństwa:

1. `styleUrl` przyjmuje adres URL pliku JSON ze stylem lub wbudowany obiekt `StyleSpecification`.
2. `styles={{ light, dark }}` dostarcza kompletne style dla obu motywów Prism.
3. Aplikacja hostująca może wstrzyknąć `window.__MAP_STYLE_URL__` podczas uruchamiania.

Brakujący styl powoduje wyświetlenie alertu, który można zlokalizować. Wskaźnik postępu śledzi ładowanie, a ostrzeżenie informuje o błędach źródła.

Punkt wejścia mapy rejestruje protokół `pmtiles://` przed utworzeniem mapy. Wskaż własne
archiwum PMTiles serwowane przez HTTP ze źródła wektorowego lub rastrowego w stylu.

## `<Map>` {#map}

| Właściwość | Typ | Domyślnie | Działanie |
| ---------- | --- | --------- | --------- |
| `styleUrl` | `string \| StyleSpecification` | konfiguracja hosta, następnie alert | Styl kafelków wektorowych |
| `viewport` | `Partial<MapViewport>` | — | Kontrolowana kamera; używaj z `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | świat, zoom 1 | Wartości domyślne w trybie niekontrolowanym |
| `onViewportChange` | `(next: MapViewport) => void` | — | Każde przesunięcie, przybliżenie i obrót |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Kliknięcie na płótnie mapy |
| `showNavigation` | `boolean` | `true` | Kontrolka przybliżenia i kompasu |
| `showScale` | `boolean` | `true` | Kontrolka skali |
| `showAttribution` | `boolean` | `true` | Kontrolka atrybucji |
| `style` | `CSSProperties` | wysokość 400 px | **Przekaż tutaj `height`** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Style specyficzne dla motywu |
| `messages` | `Partial<MapMessages>` | angielski | Zlokalizowane etykiety i komunikaty statusu |

Kontener ma domyślnie wysokość 400 px, chyba że określisz inaczej, a wysokość przekazuje się w
`style`, a nie jako osobną właściwość.

## `<MapMarker>` {#mapmarker}

Pinezka na wskazanych współrzędnych, domyślnie stylowana motywem i możliwa do całkowitego zastąpienia.

| Właściwość | Typ | Działanie |
| ---------- | --- | --------- |
| `longitude` / `latitude` | `number` | Pozycja |
| `color` | `string` | Wypełnienie; domyślnie główny kolor motywu |
| `children` | `ReactNode` | Własny kod DOM zamiast domyślnej pinezki |
| `popup` | `ReactNode` | Treść dymka otwieranego po kliknięciu |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Domyślnie `bottom`, dzięki czemu czubek pinezki wskazuje dokładną współrzędną |
| `onClick` | `() => void` | Obsługa kliknięcia |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="pl" />

## `<MapPointPicker>` {#mappointpicker}

Kontrolowany wybór współrzędnych poprzez kliknięcie na mapie, przeciągnięcie znacznika lub dostępną z klawiatury
akcję „Wybierz środek mapy”. `labels` lokalizuje każdą etykietę selektora. `selectionZoom`
(domyślnie 10) steruje przybliżeniem po wybraniu punktu. `readOnly`, `showDetails`,
`onClear` oraz typowane `mapProps` dostosowują selektor bez konieczności tworzenia kopii dedykowanej dla aplikacji.
Długość geograficzna zawija się na antypołudniku; szerokość geograficzna jest walidowana w zakresie [-90,90].
Limit kamery odwzorowania Mercatora nigdy nie modyfikuje zapisanej współrzędnej geograficznej.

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

**Geokodowanie odwrotne jest zadaniem aplikacji hostującej.** Selektor przyjmuje
`geocodeResult` oraz `geocodeLoading` i je renderuje; nie wie, który
backend odpytać, i jest to celowe — w przeciwnym razie komponent byłby zależny
od klienta RPC jednej konkretnej aplikacji.

<PrismExample example="map" deferred="true" hydrate="visible" locale="pl" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` rysuje swoje punkty w pojedynczej warstwie okręgów (circle layer) MapLibre. Włącz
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

Domyślna paleta obejmuje stany `active`, `pending`, `expired`, `disabled` oraz `retired`.
Użyj `colorByStatus`, aby dodać lub nadpisać kolory. `radius` wynosi domyślnie 6 pikseli na każdym poziomie przybliżenia.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="pl" />

## `<MapPlaceSearch>` {#mapplacesearch}

Aplikacja hostująca dostarcza funkcję dostawcy, zazwyczaj jako wywołanie Netron. Komponent
nie ma wiedzy o uwierzytelnianiu, poświadczeniach dostawcy ani usługach publicznych.
Domyślny tryb `mode="submit"` wykonuje żądanie dopiero po jawnym wysłaniu;
`mode="autocomplete"` włącza wyszukiwanie z opóźnieniem (debounce), jeśli dostawca na to pozwala.
Nowe dane wejściowe przerywają poprzednie żądanie, a nieaktualne odpowiedzi nie mogą zastąpić
bieżących wyników. Kolejność narzucona przez dostawcę jest zachowana; nieprawidłowe współrzędne są odrzucane.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Każdy wynik zawiera `id`, `label` oraz `point: { lng, lat }`. Generyczne typy wyników
zachowują metadane dostawcy. `labels`, `minLength`, `limit`, `debounceMs` i
`disabled` konfigurują kontrolkę. Błąd, brak wyników i ładowanie to odrębne stany.
Jeśli warstwa transportowa to obsługuje, aplikacja hostująca powinna propagować przerwania (abort) żądań.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="pl" />

## Własne warstwy MapLibre i funkcje pomocnicze współrzędnych {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` reeksportuje również `useMap`, `MapSource`,
`MapLayer` i `MapPopup` do budowania własnych nakładek GeoJSON/wektorowych wewnątrz
`<Map>`, a także funkcje pomocnicze do walidacji współrzędnych `isMapPoint(value)` oraz
`normalizeMapPoint(point)`.

## Powiązane {#related}

- [Katalog komponentów](./components.md) — pozostała część zestawu widżetów.
- [Motyw](./theme.md) — paleta kolorów odczytywana przez te komponenty.
