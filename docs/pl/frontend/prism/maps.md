---
sidebar_position: 8
id: "pl/frontend/prism/maps"
slug: "/pl/docs/frontend/prism/maps"
title: "Mapy"
description: "Samodzielnie hostowane mapy MapLibre, znaczniki, selektor punktu i warstwa zasięgu."
locale: "pl"
canonicalId: "frontend/prism/maps"
canonicalSha256: "d0820911bd847a58"
---

# Mapy {#maps}

Prism dostarcza komponenty map wielokrotnego użytku oparte na `react-map-gl/maplibre`. Automatycznie przejmują motyw Prism i są zaprojektowane z myślą o platformie korzystającej z własnych kafelków — Prism nie wykonuje żadnych automatycznych zapytań do publicznych dostawców. Host odpowiada za każdy adres URL używany przez style, czcionki i źródła kafelków.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Źródło kafelków należy do Ciebie {#the-tile-source-is-yours}

Komponent `<Map>` nigdy nie przełącza się awaryjnie na zewnętrznego dostawcę kafelków. Styl musi pochodzić z jednego z trzech źródeł, w kolejności pierwszeństwa:

1. `styleUrl` przyjmuje adres URL pliku JSON ze stylem lub obiekt `StyleSpecification` przekazany bezpośrednio.
2. `styles={{ light, dark }}` dostarcza kompletne style dla obu motywów Prism.
3. Host może wstrzyknąć zmienną `window.__MAP_STYLE_URL__` podczas uruchamiania.

Brakujący styl wyświetla lokalizowalny alert. Wskaźnik postępu śledzi ładowanie, a ostrzeżenie informuje o błędach źródła.

Punkt wejścia mapy rejestruje protokół `pmtiles://` przed utworzeniem mapy. Odwołuj się do własnego archiwum PMTiles serwowanego przez HTTP ze źródła wektorowego lub rastrowego w stylu.

## `<Map>` {#map}

| Prop | Typ | Domyślnie | Działanie |
| ---- | --- | --------- | --------- |
| `styleUrl` | `string \| StyleSpecification` | konfiguracja hosta, następnie alert | Styl kafelków wektorowych |
| `viewport` | `Partial<MapViewport>` | — | Kontrolowana kamera; używaj w parze z `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | świat, zoom 1 | Wartości domyślne w trybie niekontrolowanym |
| `onViewportChange` | `(next: MapViewport) => void` | — | Każde przesunięcie, powiększenie i obrót |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Kliknięcie na płótno mapy |
| `showNavigation` | `boolean` | `true` | Kontrolki powiększenia i kompasu |
| `showScale` | `boolean` | `true` | Kontrolka skali |
| `showAttribution` | `boolean` | `true` | Kontrolka atrybucji |
| `style` | `CSSProperties` | wysokość 400 px | **Przekaż tutaj `height`** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Style specyficzne dla motywu |
| `messages` | `Partial<MapMessages>` | angielski | Zlokalizowane etykiety i teksty statusu |

Kontener ma domyślnie 400 px wysokości, o ile nie określisz inaczej, a wysokość przekazuje się przez `style`, zamiast w osobnym propie.

## `<MapMarker>` {#mapmarker}

Pinezka w określonych współrzędnych, domyślnie stylowana zgodnie z motywem i możliwa do całkowitego zastąpienia.

| Prop | Typ | Działanie |
| ---- | --- | --------- |
| `longitude` / `latitude` | `number` | Położenie |
| `color` | `string` | Wypełnienie; domyślnie kolor podstawowy motywu |
| `children` | `ReactNode` | Własny kod DOM zamiast domyślnej pinezki |
| `popup` | `ReactNode` | Treść dymka otwieranego po kliknięciu |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Domyślnie `bottom`, dzięki czemu czubek pinezki wskazuje współrzędne |
| `onClick` | `() => void` | Funkcja obsługi kliknięcia |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="pl" />

## `<MapPointPicker>` {#mappointpicker}

Kontrolowany wybór współrzędnych przez kliknięcie na mapie, przeciągnięcie znacznika lub dostępną z klawiatury akcję „Wybierz środek mapy”. `labels` lokalizuje każdą etykietę selektora. `selectionZoom` (domyślnie 10) steruje przybliżeniem po wyborze punktu. `readOnly`, `showDetails`, `onClear` oraz typowane `mapProps` dostosowują selektor bez potrzeby tworzenia kopii dla konkretnej aplikacji. Długość geograficzna zawija się na antypołudniku; szerokość geograficzna jest walidowana w zakresie [-90,90]. Limit kamery Merkatora nigdy nie modyfikuje zapisanej współrzędnej geograficznej.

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

**Odwrotne geokodowanie jest zadaniem aplikacji hosta.** Selektor przyjmuje `geocodeResult` oraz `geocodeLoading` i renderuje je; nie wie, do którego backendu wysyłać zapytania, i jest to celowe — w przeciwnym razie komponent byłby zależny od klienta RPC jednej aplikacji.

<PrismExample example="map" deferred="true" hydrate="visible" locale="pl" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` rysuje swoje punkty w pojedynczej warstwie okręgów MapLibre. Włącz `showLabels`, aby dodać warstwę symboli dla nazw. Obie warstwy korzystają z tego samego źródła GeoJSON.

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

Domyślna paleta obejmuje stany `active`, `pending`, `expired`, `disabled` oraz `retired`. Użyj `colorByStatus`, aby dodać lub nadpisać kolory. `radius` ma domyślnie 6 pikseli na każdym poziomie przybliżenia.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="pl" />

## `<MapPlaceSearch>` {#mapplacesearch}

Host dostarcza funkcję dostawcy, zazwyczaj wywołanie Netron. Komponent nie ma żadnej wiedzy o uwierzytelnianiu, poświadczeniach dostawcy ani usługach publicznych. Domyślny tryb `mode="submit"` wykonuje zapytanie dopiero po jawnym zatwierdzeniu; `mode="autocomplete"` włącza wyszukiwanie z opóźnieniem (debounce), gdy dostawca na to pozwala. Nowe wprowadzenie tekstu przerywa poprzednie żądanie, a nieaktualne odpowiedzi nie mogą zastąpić bieżących wyników. Kolejność wyników dostawcy jest zachowywana; nieprawidłowe współrzędne są odrzucane.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Każdy wynik zawiera `id`, `label` oraz `point: { lng, lat }`. Generyczne typy wyników zachowują metadane dostawcy. `labels`, `minLength`, `limit`, `debounceMs` oraz `disabled` konfigurują kontrolkę. Błąd, pusty wynik i ładowanie są wyraźnie rozróżniane. Host powinien przekazywać sygnały przerwania do swojej warstwy transportowej, jeśli jest to obsługiwane.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="pl" />

## Powiązane {#related}

- [Katalog komponentów](./components.md) — pozostałe widżety z zestawu.
- [Motyw](./theme.md) — paleta kolorów używana przez te komponenty.
