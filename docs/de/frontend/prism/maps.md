---
sidebar_position: 8
id: "de/frontend/prism/maps"
slug: "/de/docs/frontend/prism/maps"
title: "Karten"
description: "Selbst gehostete MapLibre-Karten, Marker, eine Punktauswahl und ein Abdeckungs-Layer."
locale: "de"
canonicalId: "frontend/prism/maps"
canonicalSha256: "b083d6f98fb58616"
---

# Karten {#maps}

Prism stellt wiederverwendbare Kartenkomponenten auf Basis von `react-map-gl/maplibre` bereit. Sie übernehmen das Prism-Theme und sind für eine Plattform ausgelegt, die ihre eigenen Tiles betreibt — Prism sendet keinerlei automatische Anfragen an öffentliche Anbieter. Der Host ist für jede URL verantwortlich, auf die seine Styles, Schriftarten und Tile-Quellen verweisen.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Die Tile-Quelle liegt bei Ihnen {#the-tile-source-is-yours}

`<Map>` greift niemals auf einen gehosteten Tile-Anbieter zurück. Ein Style muss in folgender Prioritätsreihenfolge aus einer von drei Quellen stammen:

1. `styleUrl` akzeptiert eine Style-JSON-URL oder eine Inline-`StyleSpecification`.
2. `styles={{ light, dark }}` stellt vollständige Styles für beide Prism-Themes bereit.
3. Der Host kann beim Start `window.__MAP_STYLE_URL__` injizieren.

Fehlt ein Style, wird ein lokalisierbarer Hinweis angezeigt. Eine Fortschrittsanzeige verfolgt den Ladevorgang, und eine Warnung meldet Quellenfehler.

Der Import von `@omnitron-dev/prism/components/map` lädt `maplibre-gl` oder `pmtiles` nicht bereits zur Import-Zeit. Das Mounten einer konfigurierten `<Map>` lädt `maplibre-gl` und `pmtiles` einmalig dynamisch und registriert `pmtiles://`, bevor der Style eingelesen wird. Referenzieren Sie Ihr eigenes, über HTTP ausgeliefertes PMTiles-Archiv aus einer Vektor- oder Raster-Quelle im Style. Wenn Sie eine benutzerdefinierte `mapLib`-Prop übergeben, registrieren Sie alle benötigten Protokolle vor dem Mounten auf dieser Engine.

## `<Map>` {#map}

| Prop | Typ | Standard | Wirkung |
| ---- | --- | -------- | ------- |
| `styleUrl` | `string \| StyleSpecification` | Host-Konfiguration, dann Hinweis | Vektor-Tile-Style |
| `viewport` | `Partial<MapViewport>` | — | Gesteuerte Kamera; zusammen mit `onViewportChange` verwenden |
| `initialViewport` | `Partial<MapViewport>` | Welt, Zoom 1 | Standardwerte im ungesteuerten Modus |
| `onViewportChange` | `(next: MapViewport) => void` | — | Jedes Ziehen, Zoomen und Drehen |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Klick auf den Canvas |
| `showNavigation` | `boolean` | `true` | Zoom- + Kompass-Steuerelement |
| `showScale` | `boolean` | `true` | Maßstabs-Steuerelement |
| `showAttribution` | `boolean` | `true` | Quellenangaben-Steuerelement |
| `style` | `CSSProperties` | 400 px hoch | **`height` hier übergeben** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Theme-spezifische Styles |
| `messages` | `Partial<MapMessages>` | Englisch | Lokalisierte Beschriftungs- und Statustexte |

Der Container ist standardmäßig 400 px hoch, sofern Sie nichts anderes angeben; die Höhe wird in `style` und nicht über eine eigene Prop übergeben.

## `<MapMarker>` {#mapmarker}

Ein Pin an einer Koordinate, standardmäßig im Theme gestaltet und vollständig austauschbar.

| Prop | Typ | Wirkung |
| ---- | --- | ------- |
| `longitude` / `latitude` | `number` | Position |
| `color` | `string` | Füllung; standardmäßig die Primärfarbe des Themes |
| `children` | `ReactNode` | Benutzerdefiniertes DOM anstelle des Standard-Pins |
| `popup` | `ReactNode` | Popup-Inhalt, wird beim Klick geöffnet |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Standard `bottom`, sodass die Pin-Spitze auf der Koordinate liegt |
| `interactive` | `boolean` | Standard `true`. Setzen Sie `false` für dekorative Beschriftungen: wendet `pointer-events: none` und `inert` auf dem MapLibre-Marker-Host an, sodass Klicks durchgereicht werden, entfernt den Teilbaum aus der Tab-Reihenfolge und dem Accessibility-Tree, schließt jedes geöffnete Popup und deaktiviert `onClick` |
| `onClick` | `() => void` | Klick-Handler |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="de" />

## `<MapPointPicker>` {#mappointpicker}

Gesteuerte Koordinatenauswahl per Kartenklick, Ziehen des Markers oder über die per Tastatur bedienbare Aktion „Kartenmitte auswählen“. `labels` lokalisiert jede Beschriftung der Auswahlkomponente. `selectionZoom` (Standard 10) steuert den Fokus nach der Auswahl eines Punkts. `readOnly`, `showDetails`, `onClear` und typisierte `mapProps` passen die Auswahlkomponente an, ohne dass eine anwendungsspezifische Kopie nötig ist. Der Längengrad wird am Antimeridian umgebrochen; der Breitengrad wird in [-90,90] validiert. Das Mercator-Kameralimit verändert niemals die gespeicherte geografische Koordinate. In den Projektionen `globe` und `vertical-perspective` werden Klicks oder das Ziehen des Markers außerhalb des sichtbaren Globus (Himmel) abgewiesen — ungültiges Ziehen behält den Greif-Versatz bei und setzt auf das vorherige `value` zurück (mithilfe von `map.isPointOnSurface`, sofern verfügbar, oder über CSS-Pixel-Reprojektionsprüfungen).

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

**Reverse Geocoding ist Aufgabe der Host-Anwendung.** Die Auswahlkomponente nimmt `geocodeResult` und `geocodeLoading` entgegen und stellt sie dar; sie weiß nicht, welches Backend abgefragt werden muss, und das ganz bewusst — andernfalls hätte die Komponente eine Abhängigkeit vom RPC-Client einer bestimmten Anwendung.

<PrismExample example="map" deferred="true" hydrate="visible" locale="de" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` zeichnet seine Punkte in einem einzigen MapLibre-Circle-Layer. Aktivieren Sie `showLabels`, um einen Symbol-Layer für Namen hinzuzufügen. Beide Layer verwenden dieselbe GeoJSON-Quelle.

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

Die Standardpalette umfasst `active`, `pending`, `expired`, `disabled` und `retired`. Verwenden Sie `colorByStatus`, um Farben hinzuzufügen oder zu überschreiben. `radius` beträgt standardmäßig 6 Pixel in jeder Zoomstufe.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="de" />

## `<MapPlaceSearch>` {#mapplacesearch}

Der Host stellt eine Provider-Funktion bereit, typischerweise einen Netron-Aufruf. Die Komponente hat keine Kenntnis von Authentifizierung, Provider-Zugangsdaten oder öffentlichen Diensten. Im Standardmodus `mode="submit"` wird eine Anfrage erst nach explizitem Absenden ausgeführt; `mode="autocomplete"` aktiviert eine entprellte (debounced) Suche, sofern der Provider dies zulässt. Eine neue Eingabe bricht die vorherige Anfrage ab, und veraltete Antworten können die aktuellen Ergebnisse nicht überschreiben. Die Sortierung des Providers bleibt erhalten; ungültige Koordinaten werden verworfen.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Jedes Ergebnis besitzt `id`, `label` und `point: { lng, lat }`. Generische Ergebnistypen bewahren Provider-Metadaten. `labels`, `minLength`, `limit`, `debounceMs` und `disabled` konfigurieren das Steuerelement. Übergeben Sie `searchKey`, um ausstehende Suchen über Provider- oder Kontextwechsel hinweg abzugrenzen (ein Wechsel von `searchKey` bricht laufende Anfragen ab und löscht Vorschläge, während der Entwurfstext erhalten bleibt; eine neue `search`-Funktionsreferenz allein bricht das Debouncing weder ab noch startet sie es neu). Verwenden Sie `inputValue` und `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) für einen gesteuerten Eingabeentwurf sowie `onClearSelection(place)`, um explizites Leeren zu beobachten (Leeren-Schaltfläche oder Escape bei geschlossener Liste — niemals bei Bearbeitungen des Entwurfs, beim Schließen der Liste oder bei Änderungen an `searchKey`). Autocomplete pausiert während einer IME-Komposition und stoppt bei Fokusverlust (`blur`), wobei ausstehende Vorschläge verworfen werden, sodass veraltete Antworten selbst bei der Rückkehr zum selben Provider und Suchtext nicht wieder erscheinen können. Fehler, leeres Ergebnis und Ladezustand werden eindeutig unterschieden. Der Host sollte Abbrüche an seinen Transport weitergeben, sofern dies unterstützt wird.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="de" />

## Platzierung von Kartenbeschriftungen (`placeMapLabels` & `placeMapLabelsOnMap`) {#map-label-placement}

Um nach Priorität geordnete Kartenbeschriftungen in CSS-Pixeln zu positionieren, ohne dass sie einander oder MapLibre-Steuerelemente überlappen, importieren Sie `placeMapLabels` und `placeMapLabelsOnMap` (sowie `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect`) aus `@omnitron-dev/prism/components/map` (oder `@omnitron-dev/prism/components`):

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

## Benutzerdefinierte MapLibre-Layer und Koordinaten-Hilfsfunktionen {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` re-exportiert außerdem `useMap`, `MapSource`, `MapLayer` und `MapPopup` zum Erstellen benutzerdefinierter GeoJSON-/Vektor-Overlays innerhalb von `<Map>`, zusammen mit den Hilfsfunktionen zur Koordinatenvalidierung `isMapPoint(value)` und `normalizeMapPoint(point)`.

## Verwandte Themen {#related}

- [Komponentenkatalog](./components.md) — der Rest des Widget-Sets.
- [Theme](./theme.md) — die Palette, die diese Komponenten auslesen.
