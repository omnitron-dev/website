---
sidebar_position: 8
id: "it/frontend/prism/maps"
slug: "/it/docs/frontend/prism/maps"
title: "Mappe"
description: "Mappe MapLibre self-hosted, marker, selettore di punti e layer di copertura."
locale: "it"
canonicalId: "frontend/prism/maps"
canonicalSha256: "d0820911bd847a58"
---

# Mappe {#maps}

Prism fornisce componenti mappa riutilizzabili basati su `react-map-gl/maplibre`. Adottano automaticamente il tema di Prism e sono progettati per una piattaforma con tile proprietari: Prism non effettua alcuna richiesta automatica verso provider pubblici. L'host è responsabile di ogni URL referenziato dai propri stili, font e sorgenti di tile.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## La sorgente dei tile è sotto il tuo controllo {#the-tile-source-is-yours}

`<Map>` non ricorre mai a un provider di tile ospitato esternamente. Uno stile deve provenire da una delle tre seguenti sorgenti, in ordine di precedenza:

1. `styleUrl` accetta l'URL di un file JSON di stile oppure una `StyleSpecification` inline.
2. `styles={{ light, dark }}` fornisce stili completi per entrambi i temi di Prism.
3. L'host può iniettare `window.__MAP_STYLE_URL__` all'avvio.

In assenza di uno stile viene mostrato un avviso localizzabile. Un indicatore di avanzamento traccia il caricamento e un warning segnala eventuali errori della sorgente.

L'entry della mappa registra `pmtiles://` prima di creare una mappa. Fai riferimento al tuo archivio PMTiles servito via HTTP da una sorgente vettoriale o raster nello stile.

## `<Map>` {#map}

| Prop | Tipo | Predefinito | Effetto |
| ---- | ---- | ----------- | ------- |
| `styleUrl` | `string \| StyleSpecification` | configurazione dell'host, poi avviso | Stile dei tile vettoriali |
| `viewport` | `Partial<MapViewport>` | — | Camera controllata; da abbinare a `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | mondo, zoom 1 | Valori predefiniti in modalità non controllata |
| `onViewportChange` | `(next: MapViewport) => void` | — | Ad ogni trascinamento, zoom e rotazione |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Clic sul canvas |
| `showNavigation` | `boolean` | `true` | Controllo zoom e bussola |
| `showScale` | `boolean` | `true` | Controllo della scala |
| `showAttribution` | `boolean` | `true` | Controllo delle attribuzioni |
| `style` | `CSSProperties` | 400 px di altezza | **Passa qui `height`** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Stili specifici per tema |
| `messages` | `Partial<MapMessages>` | Inglese | Etichette e testi di stato localizzati |

Il contenitore ha un'altezza predefinita di 400 px salvo diversa indicazione, e l'altezza va impostata in `style` anziché tramite una prop dedicata.

## `<MapMarker>` {#mapmarker}

Un segnaposto in corrispondenza di una coordinata, stilizzato secondo il tema per impostazione predefinita e sostituibile integralmente.

| Prop | Tipo | Effetto |
| ---- | ---- | ------- |
| `longitude` / `latitude` | `number` | Posizione |
| `color` | `string` | Colore di riempimento; per impostazione predefinita usa il colore primario del tema |
| `children` | `ReactNode` | DOM personalizzato al posto del segnaposto predefinito |
| `popup` | `ReactNode` | Contenuto del popup, aperto al clic |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Valore predefinito `bottom`, in modo che la punta del segnaposto poggi sulla coordinata |
| `onClick` | `() => void` | Handler di clic passthrough |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="it" />

## `<MapPointPicker>` {#mappointpicker}

Selezione controllata delle coordinate tramite clic sulla mappa, trascinamento del marker o l'azione accessibile da tastiera "Seleziona centro della mappa". `labels` localizza ogni etichetta del selettore. `selectionZoom` (valore predefinito 10) controlla lo zoom dopo la selezione di un punto. `readOnly`, `showDetails`, `onClear` e `mapProps` tipizzato permettono di adattare il selettore senza crearne una copia specifica per l'applicazione. La longitudine viene normalizzata all'antimeridiano; la latitudine è validata nell'intervallo [-90,90]. Il limite della camera di Mercatore non altera mai la coordinata geografica memorizzata.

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

**Il reverse geocoding spetta all'app host.** Il selettore riceve `geocodeResult` e `geocodeLoading` e li renderizza; non sa a quale backend rivolgersi, e questa è una scelta deliberata: altrimenti il componente introdurrebbe una dipendenza dal client RPC di una specifica applicazione.

<PrismExample example="map" deferred="true" hydrate="visible" locale="it" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` disegna i propri punti in un singolo layer circle di MapLibre. Abilita `showLabels` per aggiungere un layer symbol per i nomi. Entrambi i layer utilizzano la stessa sorgente GeoJSON.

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

La palette predefinita copre gli stati `active`, `pending`, `expired`, `disabled` e `retired`. Usa `colorByStatus` per aggiungere o sovrascrivere i colori. `radius` ha un valore predefinito di 6 pixel a qualsiasi livello di zoom.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="it" />

## `<MapPlaceSearch>` {#mapplacesearch}

L'host fornisce una funzione provider, tipicamente una chiamata Netron. Il componente non ha alcuna conoscenza di autenticazione, credenziali del provider o servizi pubblici. La modalità predefinita `mode="submit"` esegue una richiesta solo dopo l'invio esplicito; `mode="autocomplete"` attiva la ricerca con debounce quando il provider lo consente. Un nuovo input annulla la richiesta precedente e le risposte obsolete non possono sostituire i risultati correnti. L'ordinamento del provider viene preservato; le coordinate non valide vengono scartate.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Ogni risultato contiene `id`, `label` e `point: { lng, lat }`. I tipi di risultato generici preservano i metadati del provider. `labels`, `minLength`, `limit`, `debounceMs` e `disabled` configurano il controllo. Errore, risultato vuoto e stato di caricamento sono distinti. Quando supportato, l'host dovrebbe propagare gli annullamenti al proprio livello di trasporto.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="it" />

## Correlati {#related}

- [Catalogo dei componenti](./components.md) — il resto del set di widget.
- [Tema](./theme.md) — la palette letta da questi componenti.
