---
sidebar_position: 8
id: "de/frontend/prism/maps"
slug: "/de/docs/frontend/prism/maps"
title: "Karten"
description: "Selbstgehostete MapLibre-Karten, Marker, eine Punktauswahl und ein Abdeckungs-Layer."
locale: "de"
canonicalId: "frontend/prism/maps"
canonicalSha256: "18e965034d03084b"
---

# Karten {#maps}

Prism liefert wiederverwendbare Kartenkomponenten auf Basis von `react-map-gl/maplibre`.
Sie übernehmen das Prism-Theme und sind für eine Plattform konzipiert, deren
Kacheln (Tiles) selbst bereitgestellt werden — Prism sendet keine automatischen
Anfragen an öffentliche Anbieter. Der Host ist für jede URL verantwortlich, die
von seinen Styles, Schriftarten und Kachelquellen referenziert wird.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Die Kachelquelle gehört Ihnen {#the-tile-source-is-yours}

`<Map>` greift niemals auf einen gehosteten Kachelanbieter als Fallback zurück. Ein Style muss aus einer
von drei Quellen stammen, in absteigender Prioritätsreihenfolge:

1. `styleUrl` akzeptiert eine Style-JSON-URL oder eine Inline-`StyleSpecification`.
2. `styles={{ light, dark }}` stellt vollständige Styles für beide Prism-Themes bereit.
3. Der Host kann `window.__MAP_STYLE_URL__` beim Start injizieren.

Bei einem fehlenden Style wird eine lokalisierbare Hinweismeldung angezeigt. Eine Fortschrittsanzeige verfolgt den Ladevorgang, und eine Warnung meldet Quellenfehler.

Der Karten-Einstiegspunkt registriert `pmtiles://`, bevor eine Karte erstellt wird. Referenzieren Sie Ihr eigenes
über HTTP bereitgestelltes PMTiles-Archiv aus einer Vektor- oder Rasterquelle im Style.

## `<Map>` {#map}

| Prop | Typ | Standard | Wirkung |
| ---- | --- | -------- | ------- |
| `styleUrl` | `string \| StyleSpecification` | Host-Konfiguration, danach Hinweismeldung | Vektorkachel-Style |
| `viewport` | `Partial<MapViewport>` | — | Kontrollierte Kamera; zusammen mit `onViewportChange` verwenden |
| `initialViewport` | `Partial<MapViewport>` | Welt, Zoom 1 | Standardwerte im unkontrollierten Modus |
| `onViewportChange` | `(next: MapViewport) => void` | — | Bei jedem Verschieben, Zoomen und Drehen |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Klick auf die Zeichenfläche |
| `showNavigation` | `boolean` | `true` | Zoom- und Kompass-Steuerung |
| `showScale` | `boolean` | `true` | Maßstabsanzeige |
| `showAttribution` | `boolean` | `true` | Quellennachweis-Steuerung |
| `style` | `CSSProperties` | 400 px hoch | **`height` hier übergeben** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Theme-spezifische Styles |
| `messages` | `Partial<MapMessages>` | Englisch | Lokalisierte Beschriftungen und Statustexte |

Der Container ist standardmäßig 400 px hoch, sofern Sie nichts anderes angeben; die Höhe wird über
`style` statt über eine eigene Prop übergeben.

## `<MapMarker>` {#mapmarker}

Ein Pin an einer Koordinate, standardmäßig im passenden Theme gestaltet und vollständig austauschbar.

| Prop | Typ | Wirkung |
| ---- | --- | ------- |
| `longitude` / `latitude` | `number` | Position |
| `color` | `string` | Füllfarbe; Standardwert ist die Primärfarbe des Themes |
| `children` | `ReactNode` | Benutzerdefiniertes DOM anstelle des Standard-Pins |
| `popup` | `ReactNode` | Popup-Inhalt, wird beim Klicken geöffnet |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Standard `bottom`, sodass die Pin-Spitze auf der Koordinate liegt |
| `onClick` | `() => void` | Click-Through-Handler |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="de" />

## `<MapPointPicker>` {#mappointpicker}

Kontrollierte Koordinatenauswahl per Kartenklick, Ziehen des Markers oder über die per Tastatur zugängliche
Aktion „Kartenmitte auswählen“. `labels` lokalisiert jede Beschriftung der Auswahlkomponente. `selectionZoom`
(Standardwert 10) steuert den Fokus nach der Auswahl eines Punkts. `readOnly`, `showDetails`,
`onClear` und typisierte `mapProps` passen die Auswahlkomponente an, ohne dass eine anwendungsspezifische Kopie erforderlich ist.
Der Längengrad bricht am Antimeridian um; der Breitengrad wird im Bereich [-90,90] validiert. Das
Kameramaximum der Mercator-Projektion verändert niemals die gespeicherte geographische Koordinate.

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

**Reverse Geocoding ist Aufgabe der Host-App.** Die Auswahlkomponente nimmt
`geocodeResult` und `geocodeLoading` entgegen und stellt sie dar; sie weiß nicht, welches
Backend abgefragt werden soll, und das ganz bewusst — andernfalls hätte die Komponente eine
Abhängigkeit vom RPC-Client einer bestimmten App.

<PrismExample example="map" deferred="true" hydrate="visible" locale="de" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` zeichnet seine Punkte in einem einzelnen MapLibre-Circle-Layer. Aktivieren Sie
`showLabels`, um einen Symbol-Layer für Namen hinzuzufügen. Beide Layer nutzen dieselbe GeoJSON-Quelle.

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

Die Standardpalette deckt `active`, `pending`, `expired`, `disabled` und `retired` ab.
Verwenden Sie `colorByStatus`, um Farben hinzuzufügen oder zu überschreiben. `radius` beträgt standardmäßig 6 Pixel auf jeder Zoomstufe.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="de" />

## `<MapPlaceSearch>` {#mapplacesearch}

Der Host stellt eine Provider-Funktion bereit, typischerweise einen Netron-Aufruf. Die Komponente
hat keine Kenntnis über Authentifizierung, Provider-Zugangsdaten oder öffentliche Dienste.
Die Standardeinstellung `mode="submit"` führt eine Anfrage erst nach explizitem Absenden aus;
`mode="autocomplete"` aktiviert eine entprellte (debounced) Suche, sofern der Provider dies zulässt.
Eine neue Eingabe bricht die vorherige Anfrage ab, und veraltete Antworten können die
aktuellen Ergebnisse nicht überschreiben. Die Sortierung des Providers bleibt erhalten; ungültige Koordinaten werden abgewiesen.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Jedes Ergebnis besitzt `id`, `label` und `point: { lng, lat }`. Generische Ergebnistypen
bewahren die Provider-Metadaten. `labels`, `minLength`, `limit`, `debounceMs` und
`disabled` konfigurieren das Steuerelement. Fehler, leeres Ergebnis und Ladezustand werden unterschieden.
Der Host sollte Abbrüche an seinen Transport weiterleiten, sofern dies unterstützt wird.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="de" />

## Benutzerdefinierte MapLibre-Layer und Koordinaten-Hilfsfunktionen {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` exportiert außerdem `useMap`, `MapSource`,
`MapLayer` und `MapPopup` erneut, um benutzerdefinierte GeoJSON-/Vektor-Overlays innerhalb von
`<Map>` zu erstellen, zusammen mit den Hilfsfunktionen zur Koordinatenvalidierung `isMapPoint(value)` und
`normalizeMapPoint(point)`.

## Weiterführende Themen {#related}

- [Komponentenkatalog](./components.md) — der übrige Teil der Widget-Sammlung.
- [Theme](./theme.md) — die Farbpalette, die diese Komponenten auslesen.
