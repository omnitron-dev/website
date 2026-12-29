---
sidebar_position: 8
id: "it/frontend/prism/maps"
slug: "/it/docs/frontend/prism/maps"
title: "Mappe"
description: "Mappe MapLibre self-hosted, marcatori, selettore di punti e layer di copertura."
locale: "it"
canonicalId: "frontend/prism/maps"
canonicalSha256: "e49dc4814b6c8522"
---

# Mappe {#maps}

Prism fornisce componenti mappa riutilizzabili basati su `react-map-gl/maplibre`. Riprendono
automaticamente il tema di Prism e sono progettati per una piattaforma i cui tile sono proprietari:
Prism non effettua alcuna richiesta automatica verso provider pubblici. L'host è responsabile
di ogni URL referenziato dai propri stili, font e sorgenti di tile.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## La sorgente dei tile è tua {#the-tile-source-is-yours}

`<Map>` non ricorre mai a un provider di tile ospitato esternamente. Uno stile deve provenire
da una delle seguenti tre sorgenti, in ordine di precedenza:

1. `styleUrl` accetta l'URL di un file JSON di stile oppure una `StyleSpecification` inline.
2. `styles={{ light, dark }}` fornisce stili completi per entrambi i temi di Prism.
3. L'host può iniettare `window.__MAP_STYLE_URL__` all'avvio.

L'assenza di uno stile mostra un avviso localizzabile. Un indicatore di avanzamento traccia il caricamento e un warning segnala eventuali errori della sorgente.

L'importazione di `@omnitron-dev/prism/components/map` non carica `maplibre-gl` né
`pmtiles` al momento dell'import. Il montaggio di un `<Map>` configurato carica dinamicamente
`maplibre-gl` e `pmtiles` una sola volta e registra `pmtiles://` prima di leggere il relativo
stile. Fai riferimento al tuo archivio PMTiles servito via HTTP da una sorgente vettoriale o raster
nello stile. Se fornisci una prop `mapLib` personalizzata, registra eventuali protocolli necessari
su tale engine prima del montaggio.

## `<Map>` {#map}

| Prop | Tipo | Predefinito | Effetto |
| ---- | ---- | ----------- | ------- |
| `styleUrl` | `string \| StyleSpecification` | configurazione host, poi avviso | Stile dei tile vettoriali |
| `viewport` | `Partial<MapViewport>` | — | Camera controllata; da abbinare a `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | mondo, zoom 1 | Valori predefiniti in modalità non controllata |
| `onViewportChange` | `(next: MapViewport) => void` | — | Ogni trascinamento, zoom e rotazione |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Clic sul canvas |
| `showNavigation` | `boolean` | `true` | Controllo zoom e bussola |
| `showScale` | `boolean` | `true` | Controllo della scala |
| `showAttribution` | `boolean` | `true` | Controllo di attribuzione |
| `style` | `CSSProperties` | altezza 400 px | **Passa `height` qui** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Stili specifici per tema |
| `messages` | `Partial<MapMessages>` | Inglese | Etichette e testi di stato localizzati |

Il contenitore è alto 400 px se non specificato diversamente, e l'altezza va impostata
tramite `style` anziché tramite una prop dedicata.

## `<MapMarker>` {#mapmarker}

Un segnaposto in una coordinata, stilizzato con il tema predefinito e sostituibile interamente.

| Prop | Tipo | Effetto |
| ---- | ---- | ------- |
| `longitude` / `latitude` | `number` | Posizione |
| `color` | `string` | Riempimento; il valore predefinito è il colore primario del tema |
| `children` | `ReactNode` | DOM personalizzato al posto del segnaposto predefinito |
| `popup` | `ReactNode` | Contenuto del popup, aperto al clic |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Predefinito `bottom`, in modo che la punta del segnaposto poggi sulla coordinata |
| `interactive` | `boolean` | Predefinito `true`. Imposta `false` per etichette decorative: applica `pointer-events: none` e `inert` sull'host del marker MapLibre affinché i clic passino attraverso, rimuove il sottoalbero dall'ordine di tabulazione e dall'albero di accessibilità, chiude eventuali popup aperti e disabilita `onClick` |
| `onClick` | `() => void` | Handler per il clic pass-through |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="it" />

## `<MapPointPicker>` {#mappointpicker}

Selezione controllata delle coordinate tramite clic sulla mappa, trascinamento del marcatore o l'azione
accessibile da tastiera "Seleziona centro mappa". `labels` localizza ogni etichetta del selettore. `selectionZoom`
(predefinito 10) controlla lo zoom dopo la selezione di un punto. `readOnly`, `showDetails`,
`onClear` e la prop tipizzata `mapProps` consentono di adattare il selettore senza creare copie specifiche per l'applicazione.
La longitudine effettua il wrap sull'antimeridiano; la latitudine è validata nell'intervallo [-90,90]. Il
limite della camera Mercator non altera mai la coordinata geografica memorizzata.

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

**Il reverse geocoding spetta all'app host.** Il selettore riceve
`geocodeResult` e `geocodeLoading` e li renderizza; non sa quale
backend interrogare, ed è una scelta intenzionale — altrimenti il componente porterebbe
con sé una dipendenza dal client RPC di una specifica applicazione.

<PrismExample example="map" deferred="true" hydrate="visible" locale="it" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` disegna i propri punti in un unico layer circle di MapLibre. Abilita
`showLabels` per aggiungere un layer symbol per i nomi. Entrambi i layer utilizzano la stessa sorgente GeoJSON.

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

La palette predefinita copre `active`, `pending`, `expired`, `disabled` e `retired`.
Usa `colorByStatus` per aggiungere o sovrascrivere i colori. `radius` ha come valore predefinito 6 pixel a ogni livello di zoom.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="it" />

## `<MapPlaceSearch>` {#mapplacesearch}

L'host fornisce una funzione provider, tipicamente una chiamata Netron. Il componente
non è a conoscenza di autenticazione, credenziali del provider o servizi pubblici.
La modalità predefinita `mode="submit"` esegue una richiesta solo dopo l'invio esplicito;
`mode="autocomplete"` abilita la ricerca con debounce quando il provider lo consente.
Un nuovo input annulla la richiesta precedente e le risposte obsolete non possono sostituire
i risultati correnti. L'ordinamento del provider viene preservato; le coordinate non valide vengono scartate.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Ogni risultato contiene `id`, `label` e `point: { lng, lat }`. I tipi generici di risultato
preservano i metadati del provider. `labels`, `minLength`, `limit`, `debounceMs` e
`disabled` configurano il controllo. Passa `searchKey` per delimitare le ricerche in sospeso
al variare del provider o del contesto (modificare `searchKey` annulla le richieste in corso
e cancella i suggerimenti mantenendo il testo in bozza; un nuovo riferimento alla sola funzione `search`
non annulla né riavvia il debounce). Usa `inputValue`
e `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) per gestire una
bozza controllata, e `onClearSelection(place)` per osservare le cancellazioni esplicite
(pulsante Cancella oppure Esc con l'elenco chiuso — mai durante la modifica della bozza, la chiusura dell'elenco
o i cambi di `searchKey`). L'autocompletamento si mette in pausa durante la composizione IME e si interrompe al
blur, cancellando i suggerimenti in sospeso in modo che eventuali risposte obsolete non possano riapparire nemmeno
tornando allo stesso provider e allo stesso testo della query. Errore, risultato vuoto e caricamento
sono stati distinti. L'host dovrebbe propagare gli abort al proprio trasporto quando supportato.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="it" />

## Layer MapLibre personalizzati e helper per le coordinate {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` riesporta anche `useMap`, `MapSource`,
`MapLayer` e `MapPopup` per costruire overlay GeoJSON o vettoriali personalizzati all'interno di
`<Map>`, insieme agli helper di validazione delle coordinate `isMapPoint(value)` e
`normalizeMapPoint(point)`.

## Correlati {#related}

- [Catalogo dei componenti](./components.md) — il resto del set di widget.
- [Tema](./theme.md) — la palette letta da questi componenti.
