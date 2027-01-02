---
sidebar_position: 8
id: "it/frontend/prism/maps"
slug: "/it/docs/frontend/prism/maps"
title: "Mappe"
description: "Mappe MapLibre self-hosted, marker, selettore di punti e layer di copertura."
locale: "it"
canonicalId: "frontend/prism/maps"
canonicalSha256: "407f88ac3acaf524"
---

# Mappe {#maps}

Prism include componenti mappa riutilizzabili basati su `react-map-gl/maplibre`. Adottano automaticamente il tema Prism e sono progettati per una piattaforma con tile propri: Prism non effettua alcuna richiesta automatica a provider pubblici. L'host è responsabile di ogni URL referenziato dai propri stili, font e sorgenti di tile.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## La sorgente dei tile è tua {#the-tile-source-is-yours}

`<Map>` non effettua mai il fallback su un provider di tile hosted. Uno stile deve provenire da una di queste tre fonti, in ordine di precedenza:

1. `styleUrl` accetta l'URL di uno stile JSON oppure una `StyleSpecification` inline.
2. `styles={{ light, dark }}` fornisce gli stili completi per entrambi i temi di Prism.
3. L'host può iniettare `window.__MAP_STYLE_URL__` all'avvio.

Uno stile mancante mostra un avviso localizzabile. Un indicatore di avanzamento monitora il caricamento e un warning segnala eventuali errori della sorgente.

L'importazione di `@omnitron-dev/prism/components/map` non carica `maplibre-gl` né `pmtiles` al momento dell'import. Il mount di un `<Map>` configurato carica dinamicamente `maplibre-gl` e `pmtiles` una sola volta e registra `pmtiles://` prima di leggere il relativo stile. Fai riferimento al tuo archivio PMTiles servito via HTTP da una sorgente vettoriale o raster nello stile. Se fornisci una prop `mapLib` personalizzata, registra eventuali protocolli necessari su quel motore prima del mount.

## `<Map>` {#map}

| Prop | Tipo | Predefinito | Effetto |
| ---- | ---- | ----------- | ------- |
| `styleUrl` | `string \| StyleSpecification` | configurazione host, poi avviso | Stile dei tile vettoriali |
| `viewport` | `Partial<MapViewport>` | — | Camera controllata; da abbinare a `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | mondo, zoom 1 | Valori predefiniti in modalità non controllata |
| `onViewportChange` | `(next: MapViewport) => void` | — | Ogni trascinamento, zoom e rotazione |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Clic sul canvas |
| `showNavigation` | `boolean` | `true` | Controllo zoom + bussola |
| `showScale` | `boolean` | `true` | Controllo scala |
| `showAttribution` | `boolean` | `true` | Controllo attribuzione |
| `style` | `CSSProperties` | 400 px di altezza | **Passa `height` qui** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Stili specifici per tema |
| `messages` | `Partial<MapMessages>` | Inglese | Etichette e testi di stato localizzati |

Il contenitore ha un'altezza di 400 px salvo diversa indicazione, e l'altezza va specificata in `style` anziché in una prop dedicata.

## `<MapMarker>` {#mapmarker}

Un segnaposto a una coordinata, con tema predefinito e interamente sostituibile.

| Prop | Tipo | Effetto |
| ---- | ---- | ------- |
| `longitude` / `latitude` | `number` | Posizione |
| `color` | `string` | Riempimento; il valore predefinito è il colore primario del tema |
| `children` | `ReactNode` | DOM personalizzato al posto del segnaposto predefinito |
| `popup` | `ReactNode` | Corpo del popup, aperto al clic |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Predefinito `bottom`, in modo che la punta del segnaposto poggi sulla coordinata |
| `interactive` | `boolean` | Predefinito `true`. Imposta `false` per etichette decorative: applica `pointer-events: none` e `inert` sull'host del marker MapLibre affinché i clic attraversino l'elemento, rimuove il sottoalbero dall'ordine di tabulazione e dall'albero di accessibilità, chiude qualsiasi popup aperto e disabilita `onClick` |
| `onClick` | `() => void` | Gestore del clic |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="it" />

## `<MapPointPicker>` {#mappointpicker}

Selezione controllata delle coordinate tramite clic sulla mappa, trascinamento del marker o l'azione accessibile da tastiera "Seleziona centro della mappa". `labels` localizza ogni etichetta del selettore. `selectionZoom` (predefinito 10) controlla lo zoom di messa a fuoco dopo la selezione di un punto. `readOnly`, `showDetails`, `onClear` e `mapProps` tipizzate adattano il selettore senza bisogno di una copia specifica per l'applicazione. La longitudine esegue il wrapping sull'antimeridiano; la latitudine è validata nell'intervallo [-90,90]. Il limite della camera di Mercatore non altera mai la coordinata geografica memorizzata. Nelle proiezioni `globe` e `vertical-perspective`, i clic o i trascinamenti del marker al di fuori del globo visibile (cielo) vengono rifiutati: i trascinamenti non validi preservano l'offset di presa e ripristinano il `value` precedente (usando `map.isPointOnSurface` quando disponibile oppure verifiche di riproiezione in pixel CSS).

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

**Il reverse geocoding spetta all'app host.** Il selettore riceve `geocodeResult` e `geocodeLoading` e li renderizza; non sa quale backend interrogare, e ciò è intenzionale: altrimenti il componente si porterebbe dietro una dipendenza dal client RPC di una specifica applicazione.

<PrismExample example="map" deferred="true" hydrate="visible" locale="it" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` disegna i propri punti in un singolo circle layer MapLibre. Abilita `showLabels` per aggiungere un symbol layer per i nomi. Entrambi i layer utilizzano la stessa sorgente GeoJSON.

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

La palette predefinita copre `active`, `pending`, `expired`, `disabled` e `retired`. Usa `colorByStatus` per aggiungere o sovrascrivere colori. `radius` è impostato in modo predefinito a 6 pixel a ogni livello di zoom.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="it" />

## `<MapPlaceSearch>` {#mapplacesearch}

L'host fornisce una funzione provider, tipicamente una chiamata Netron. Il componente non ha alcuna conoscenza di autenticazione, credenziali del provider o servizi pubblici. La modalità predefinita `mode="submit"` esegue una richiesta solo dopo l'invio esplicito; `mode="autocomplete"` abilita la ricerca con debounce quando il provider lo consente. Un nuovo input annulla la richiesta precedente e le risposte obsolete non possono sostituire i risultati correnti. L'ordinamento restituito dal provider viene preservato; le coordinate non valide vengono scartate.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Ogni risultato contiene `id`, `label` e `point: { lng, lat }`. I tipi di risultato generici preservano i metadati del provider. `labels`, `minLength`, `limit`, `debounceMs` e `disabled` configurano il controllo. Passa `searchKey` per delimitare le ricerche in sospeso al variare del provider o del contesto (la modifica di `searchKey` annulla le richieste in corso e cancella i suggerimenti mantenendo il testo della bozza; un nuovo riferimento alla funzione `search` da solo non annulla né riavvia il debounce). Usa `inputValue` e `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) per una bozza controllata, e `onClearSelection(place)` per osservare le cancellazioni esplicite (pulsante Cancella o Escape con la lista chiusa — mai durante modifiche alla bozza, chiusura della lista o variazioni di `searchKey`). L'autocompletamento si mette in pausa durante la composizione IME e si arresta alla perdita del focus, cancellando i suggerimenti in sospeso in modo che risposte obsolete non possano riapparire nemmeno tornando allo stesso provider e allo stesso testo di query. Errore, risultato vuoto e caricamento sono stati distinti. L'host dovrebbe propagare gli annullamenti al proprio livello di trasporto quando supportato.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="it" />

## Posizionamento delle etichette sulla mappa (`placeMapLabels` & `placeMapLabelsOnMap`) {#map-label-placement}

Per posizionare etichette sulla mappa ordinate per priorità in pixel CSS senza che si sovrappongano tra loro o con i controlli MapLibre, importa `placeMapLabels` e `placeMapLabelsOnMap` (oltre a `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect`) da `@omnitron-dev/prism/components/map` (oppure `@omnitron-dev/prism/components`):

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

## Layer MapLibre personalizzati e helper per le coordinate {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` riesporta inoltre `useMap`, `MapSource`, `MapLayer` e `MapPopup` per creare overlay GeoJSON o vettoriali personalizzati all'interno di `<Map>`, insieme agli helper per la validazione delle coordinate `isMapPoint(value)` e `normalizeMapPoint(lng, lat)`.

## Correlati {#related}

- [Catalogo dei componenti](./components.md) — il resto del set di widget.
- [Tema](./theme.md) — la palette letta da questi componenti.
