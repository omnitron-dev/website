---
sidebar_position: 8
id: "de/frontend/prism/maps"
slug: "/de/docs/frontend/prism/maps"
title: "Karten"
description: "Selbstgehostete MapLibre-Karten, Marker, eine Punktauswahl und eine Abdeckungsebene."
locale: "de"
canonicalId: "frontend/prism/maps"
canonicalSha256: "407f88ac3acaf524"
---

# Karten {#maps}

Prism liefert wiederverwendbare Kartenkomponenten auf Basis von `react-map-gl/maplibre`. Sie übernehmen das Prism-Theme und sind für eine Plattform konzipiert, die ihre eigenen Kacheln bereitstellt — Prism sendet keine automatischen Anfragen an öffentliche Anbieter. Der Host ist für jede URL verantwortlich, auf die seine Styles, Schriftarten und Kachelquellen verweisen.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Die Kachelquelle gehört Ihnen {#the-tile-source-is-yours}

`<Map>` greift niemals auf einen gehosteten Kachelanbieter als Fallback zurück. Ein Style muss aus einer von drei Quellen stammen, in der Reihenfolge ihrer Priorität:

1. `styleUrl` akzeptiert eine Style-JSON-URL oder eine Inline-`StyleSpecification`.
2. `styles={{ light, dark }}` liefert vollständige Styles für beide Prism-Themes.
3. Der Host kann beim Start `window.__MAP_STYLE_URL__` injizieren.

Ein fehlender Style zeigt eine lokalisierbare Warnmeldung an. Eine Fortschrittsanzeige verfolgt den Ladevorgang, und eine Warnung meldet Quellenfehler.

Der Import von `@omnitron-dev/prism/components/map` lädt `maplibre-gl` oder `pmtiles` nicht bereits zur Importzeit. Das Mounten einer konfigurierten `<Map>`-Komponente lädt `maplibre-gl` und `pmtiles` dynamisch einmalig und registriert `pmtiles://`, bevor der Style gelesen wird. Referenzieren Sie Ihr eigenes per HTTP bereitgestelltes PMTiles-Archiv über eine Vektor- oder Rasterquelle im Style. Wenn Sie ein benutzerdefiniertes `mapLib`-Prop übergeben, registrieren Sie alle erforderlichen Protokolle auf dieser Engine vor dem Mounten.

## `<Map>` {#map}

| Prop | Typ | Standard | Wirkung |
| ---- | --- | -------- | ------- |
| `styleUrl` | `string \| StyleSpecification` | Host-Konfiguration, danach Warnmeldung | Vektorkachel-Style |
| `viewport` | `Partial<MapViewport>` | — | Kontrollierte Kamera; mit `onViewportChange` kombinieren |
| `initialViewport` | `Partial<MapViewport>` | Welt, Zoom 1 | Standardwerte im unkontrollierten Modus |
| `onViewportChange` | `(next: MapViewport) => void` | — | Jedes Ziehen, Zoomen und Drehen |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Klick auf die Zeichenfläche |
| `showNavigation` | `boolean` | `true` | Zoom- und Kompass-Steuerelement |
| `showScale` | `boolean` | `true` | Maßstabs-Steuerelement |
| `showAttribution` | `boolean` | `true` | Attributions-Steuerelement |
| `style` | `CSSProperties` | 400 px hoch | **`height` hier übergeben** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Theme-spezifische Styles |
| `messages` | `Partial<MapMessages>` | Englisch | Lokalisierte Beschriftungs- und Statustexte |

Der Container ist 400 px hoch, sofern Sie nichts anderes angeben, und die Höhe wird über `style` statt über ein eigenes Prop festgelegt.

## `<MapMarker>` {#mapmarker}

Eine Markierung an einer Koordinate, standardmäßig im Theme gestaltet und vollständig austauschbar.

| Prop | Typ | Wirkung |
| ---- | --- | ------- |
| `longitude` / `latitude` | `number` | Position |
| `color` | `string` | Füllfarbe; standardmäßig die Primärfarbe des Themes |
| `children` | `ReactNode` | Benutzerdefiniertes DOM anstelle der Standard-Markierung |
| `popup` | `ReactNode` | Popup-Inhalt, der bei Klick geöffnet wird |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Standard `bottom`, sodass die Spitze der Markierung auf der Koordinate liegt |
| `interactive` | `boolean` | Standard `true`. Setzen Sie `false` für dekorative Beschriftungen: wendet `pointer-events: none` und `inert` auf das MapLibre-Marker-Host-Element an, damit Klicks durchgereicht werden, entfernt den Teilbaum aus der Tab-Reihenfolge und dem Barrierefreiheitsbaum, schließt jedes geöffnete Popup und deaktiviert `onClick` |
| `onClick` | `() => void` | Handler für durchgereichte Klicks |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="de" />

## `<MapPointPicker>` {#mappointpicker}

Kontrollierte Koordinatenauswahl per Kartenklick, Ziehen des Markers oder über die per Tastatur bedienbare Aktion „Select map centre“. `labels` lokalisiert jede Beschriftung der Auswahlkomponente. `selectionZoom` (Standard 10) steuert den Fokus nach der Auswahl eines Punkts. `readOnly`, `showDetails`, `onClear` und typisierte `mapProps` passen die Auswahlkomponente an, ohne dass eine anwendungsspezifische Kopie nötig ist. Der Längengrad wird am Antimeridian umgebrochen; der Breitengrad wird in [-90,90] validiert. Das Mercator-Kameralimit verändert niemals die gespeicherte geografische Koordinate. In den Projektionen `globe` und `vertical-perspective` werden Klicks oder Marker-Ziehbewegungen außerhalb des sichtbaren Globus (Himmel) abgelehnt — ungültige Ziehbewegungen behalten den Greifversatz bei und setzen auf den vorherigen `value` zurück (mithilfe von `map.isPointOnSurface`, sofern verfügbar, oder über CSS-Pixel-Reprojektionsprüfungen).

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

**Reverse Geocoding ist Aufgabe der Host-Anwendung.** Die Auswahlkomponente nimmt `geocodeResult` und `geocodeLoading` entgegen und stellt sie dar; sie weiß nicht, welches Backend abgefragt werden soll, und das ganz bewusst — andernfalls würde die Komponente eine Abhängigkeit vom RPC-Client einer bestimmten Anwendung mitbringen.

<PrismExample example="map" deferred="true" hydrate="visible" locale="de" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` zeichnet seine Punkte in einer einzigen MapLibre-Kreisebene. Aktivieren Sie `showLabels`, um eine Symbolebene für Namen hinzuzufügen. Beide Ebenen verwenden dieselbe GeoJSON-Quelle.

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

Der Host stellt eine Provider-Funktion bereit, typischerweise einen Netron-Aufruf. Die Komponente hat keine Kenntnis über Authentifizierung, Provider-Zugangsdaten oder öffentliche Dienste. Der Standardmodus `mode="submit"` führt eine Anfrage erst nach explizitem Absenden aus; `mode="autocomplete"` aktiviert eine entprellte (debounced) Suche, sofern der Provider dies zulässt. Neue Eingaben brechen die vorherige Anfrage ab, und veraltete Antworten können die aktuellen Ergebnisse nicht überschreiben. Das Ranking des Providers bleibt erhalten; ungültige Koordinaten werden abgelehnt.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Jedes Ergebnis besitzt `id`, `label` und `point: { lng, lat }`. Generische Ergebnistypen bewahren Provider-Metadaten. `labels`, `minLength`, `limit`, `debounceMs` und `disabled` konfigurieren das Steuerelement. Übergeben Sie `searchKey`, um ausstehende Suchen über Provider- oder Kontextwechsel hinweg abzugrenzen (eine Änderung von `searchKey` bricht laufende Anfragen ab und leert Vorschläge, während der Entwurfstext erhalten bleibt; eine neue `search`-Funktionsreferenz allein bricht kein Debounce ab und startet es auch nicht neu). Verwenden Sie `inputValue` und `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) für einen kontrollierten Eingabeentwurf sowie `onClearSelection(place)`, um explizites Leeren zu beobachten (Schaltfläche „Clear“ oder Escape bei geschlossener Liste — niemals bei Entwurfsänderungen, beim Schließen der Liste oder bei Änderungen von `searchKey`). Autocomplete pausiert während der IME-Komposition und stoppt beim Verlassen des Fokus (Blur), wobei ausstehende Vorschläge gelöscht werden, sodass veraltete Antworten selbst bei der Rückkehr zu demselben Provider und Suchtext nicht wieder erscheinen können. Fehler, leeres Ergebnis und Ladezustand werden klar unterschieden. Der Host sollte Abbrüche an seinen Transport weiterleiten, sofern dies unterstützt wird.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="de" />

## Platzierung von Kartenbeschriftungen (`placeMapLabels` & `placeMapLabelsOnMap`) {#map-label-placement}

Um nach Priorität geordnete Kartenbeschriftungen in CSS-Pixeln zu positionieren, ohne dass sie sich gegenseitig oder MapLibre-Steuerelemente überlappen, importieren Sie `placeMapLabels` und `placeMapLabelsOnMap` (sowie `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect`) aus `@omnitron-dev/prism/components/map` (oder `@omnitron-dev/prism/components`):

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

## Benutzerdefinierte MapLibre-Ebenen und Koordinaten-Hilfsfunktionen {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` re-exportiert außerdem `useMap`, `MapSource`, `MapLayer` und `MapPopup` zum Erstellen benutzerdefinierter GeoJSON-/Vektor-Overlays innerhalb von `<Map>`, zusammen mit den Hilfsfunktionen zur Koordinatenvalidierung `isMapPoint(value)` und `normalizeMapPoint(lng, lat)`.

## Verwandte Themen {#related}

- [Komponentenkatalog](./components.md) — der Rest des Widget-Sets.
- [Theme](./theme.md) — die Palette, die diese Komponenten auslesen.
