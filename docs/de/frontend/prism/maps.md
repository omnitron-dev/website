---
sidebar_position: 8
id: "de/frontend/prism/maps"
slug: "/de/docs/frontend/prism/maps"
title: "Karten"
description: "Selbst gehostete MapLibre-Karten, Marker, eine Punktauswahl und ein Abdeckungs-Layer."
locale: "de"
canonicalId: "frontend/prism/maps"
canonicalSha256: "d0820911bd847a58"
---

# Karten {#maps}

Prism liefert wiederverwendbare Kartenkomponenten auf Basis von `react-map-gl/maplibre`. Sie übernehmen das Prism-Theme und sind für eine Plattform konzipiert, die ihre eigenen Kacheln (Tiles) bereitstellt — Prism sendet keine automatischen Anfragen an öffentliche Anbieter. Der Host ist für jede URL verantwortlich, auf die in seinen Styles, Schriftarten und Kachelquellen verwiesen wird.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Sie bestimmen die Kachelquelle {#the-tile-source-is-yours}

`<Map>` greift niemals auf einen gehosteten Kachelanbieter zurück. Ein Style muss aus einer von drei Quellen stammen, in dieser Rangfolge:

1. `styleUrl` akzeptiert eine Style-JSON-URL oder eine Inline-`StyleSpecification`.
2. `styles={{ light, dark }}` stellt vollständige Styles für beide Prism-Themes bereit.
3. Der Host kann beim Start `window.__MAP_STYLE_URL__` injizieren.

Ein fehlender Style zeigt eine lokalisierbare Meldung an. Eine Fortschrittsanzeige verfolgt den Ladevorgang, und eine Warnung meldet Quellenfehler.

Der Karteneinstieg registriert `pmtiles://`, bevor eine Karte erstellt wird. Verweisen Sie in Ihrem Style aus einer Vektor- oder Rasterquelle auf Ihr eigenes, über HTTP ausgeliefertes PMTiles-Archiv.

## `<Map>` {#map}

| Prop | Typ | Standard | Wirkung |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | Host-Konfiguration, danach Meldung | Vektor-Kachel-Style |
| `viewport` | `Partial<MapViewport>` | — | Kontrollierte Kamera; mit `onViewportChange` kombinieren |
| `initialViewport` | `Partial<MapViewport>` | Welt, Zoom 1 | Standardwerte im unkontrollierten Modus |
| `onViewportChange` | `(next: MapViewport) => void` | — | Bei jedem Ziehen, Zoomen und Drehen |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Klick auf die Zeichenfläche |
| `showNavigation` | `boolean` | `true` | Zoom- und Kompass-Steuerung |
| `showScale` | `boolean` | `true` | Maßstabsanzeige |
| `showAttribution` | `boolean` | `true` | Quellenangabe (Attribution) |
| `style` | `CSSProperties` | 400 px hoch | **`height` hier übergeben** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Theme-spezifische Styles |
| `messages` | `Partial<MapMessages>` | Englisch | Lokalisierte Beschriftungs- und Statustexte |

Der Container ist 400 px hoch, sofern Sie nichts anderes festlegen, und die Höhe wird über `style` statt über ein eigenes Prop angegeben.

## `<MapMarker>` {#mapmarker}

Ein Pin an einer Koordinate, standardmäßig im Design des Themes und vollständig austauschbar.

| Prop | Typ | Wirkung |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Position |
| `color` | `string` | Füllfarbe; Standard ist die Primärfarbe des Themes |
| `children` | `ReactNode` | Eigenes DOM anstelle des Standard-Pins |
| `popup` | `ReactNode` | Popup-Inhalt, wird bei Klick geöffnet |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Standard `bottom`, sodass die Pin-Spitze auf der Koordinate liegt |
| `onClick` | `() => void` | Klick-Handler |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="de" />

## `<MapPointPicker>` {#mappointpicker}

Kontrollierte Koordinatenauswahl per Kartenklick, Ziehen des Markers oder über die per Tastatur zugängliche Aktion „Kartenmitte auswählen“. `labels` lokalisiert jede Beschriftung der Auswahlkomponente. `selectionZoom` (Standard 10) steuert die Fokussierung nach der Auswahl eines Punkts. `readOnly`, `showDetails`, `onClear` und typisierte `mapProps` passen die Auswahlkomponente an, ohne dass eine anwendungsspezifische Kopie nötig ist. Der Längengrad bricht am Antimeridian um; der Breitengrad wird in [-90,90] validiert. Das Kameralimit der Mercator-Projektion verändert niemals die gespeicherte geographische Koordinate.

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

**Reverse Geocoding ist Aufgabe der Host-Anwendung.** Die Auswahlkomponente nimmt `geocodeResult` und `geocodeLoading` entgegen und stellt sie dar; sie weiß nicht, welches Backend abgefragt werden muss, und das ist beabsichtigt — andernfalls hätte die Komponente eine Abhängigkeit vom RPC-Client einer bestimmten Anwendung.

<PrismExample example="map" deferred="true" hydrate="visible" locale="de" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` zeichnet seine Punkte in einem einzigen MapLibre-Circle-Layer. Aktivieren Sie `showLabels`, um einen Symbol-Layer für Namen hinzuzufügen. Beide Layer nutzen dieselbe GeoJSON-Quelle.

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

Die Standardpalette deckt `active`, `pending`, `expired`, `disabled` und `retired` ab. Verwenden Sie `colorByStatus`, um Farben hinzuzufügen oder zu überschreiben. `radius` beträgt standardmäßig 6 Pixel bei jeder Zoomstufe.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="de" />

## `<MapPlaceSearch>` {#mapplacesearch}

Der Host stellt eine Provider-Funktion bereit, typischerweise einen Netron-Aufruf. Die Komponente hat keine Kenntnis über Authentifizierung, Provider-Zugangsdaten oder öffentliche Dienste. Standardmäßig führt `mode="submit"` erst nach explizitem Absenden eine Anfrage aus; `mode="autocomplete"` aktiviert eine entprellte (debounced) Suche, sofern der Provider dies zulässt. Eine neue Eingabe bricht die vorherige Anfrage ab, und veraltete Antworten können die aktuellen Ergebnisse nicht überschreiben. Die Rangfolge des Providers bleibt erhalten; ungültige Koordinaten werden verworfen.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Jedes Ergebnis besitzt `id`, `label` und `point: { lng, lat }`. Generische Ergebnistypen bewahren die Provider-Metadaten. `labels`, `minLength`, `limit`, `debounceMs` und `disabled` konfigurieren das Steuerelement. Fehler, leeres Ergebnis und Ladevorgang werden klar unterschieden. Der Host sollte Abbrüche an seinen Transport weiterleiten, sofern dies unterstützt wird.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="de" />

## Verwandte Themen {#related}

- [Komponentenkatalog](./components.md) — der Rest des Widget-Sets.
- [Theme](./theme.md) — die Palette, die diese Komponenten auslesen.
