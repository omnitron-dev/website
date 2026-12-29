---
sidebar_position: 8
id: "de/frontend/prism/maps"
slug: "/de/docs/frontend/prism/maps"
title: "Karten"
description: "Selbst gehostete MapLibre-Karten, Marker, eine Punktauswahl und ein Abdeckungs-Layer."
locale: "de"
canonicalId: "frontend/prism/maps"
canonicalSha256: "e49dc4814b6c8522"
---

# Karten {#maps}

Prism bietet wiederverwendbare Kartenkomponenten auf Basis von `react-map-gl/maplibre`. Sie übernehmen das Prism-Theme und sind für eine Plattform konzipiert, die ihre eigenen Kacheln (Tiles) bereitstellt — Prism sendet keine automatischen Anfragen an öffentliche Anbieter. Der Host ist für jede URL verantwortlich, auf die seine Stile, Schriftarten und Tile-Quellen verweisen.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Die Tile-Quelle liegt bei Ihnen {#the-tile-source-is-yours}

`<Map>` greift niemals auf einen gehosteten Tile-Anbieter als Fallback zurück. Ein Stil muss aus einer von drei Quellen stammen, in absteigender Prioritätsreihenfolge:

1. `styleUrl` akzeptiert eine URL zu einem Style-JSON oder eine Inline-`StyleSpecification`.
2. `styles={{ light, dark }}` liefert vollständige Stile für beide Prism-Themes.
3. Der Host kann beim Start `window.__MAP_STYLE_URL__` bereitstellen.

Bei einem fehlenden Stil wird eine lokalisierbare Warnmeldung angezeigt. Eine Fortschrittsanzeige verfolgt den Ladevorgang, und eine Warnung meldet Fehler der Datenquelle.

Der Import von `@omnitron-dev/prism/components/map` lädt `maplibre-gl` oder `pmtiles` noch nicht zum Importzeitpunkt. Beim Mounten einer konfigurierten `<Map>`-Komponente werden `maplibre-gl` und `pmtiles` einmalig dynamisch geladen und `pmtiles://` registriert, bevor der Stil gelesen wird. Referenzieren Sie Ihr eigenes per HTTP ausgeliefertes PMTiles-Archiv über eine Vector- oder Raster-Quelle im Stil. Wenn Sie ein benutzerdefiniertes `mapLib`-Prop übergeben, registrieren Sie alle benötigten Protokolle vor dem Mounten auf dieser Engine.

## `<Map>` {#map}

| Prop | Typ | Standard | Wirkung |
| ---- | --- | -------- | ------- |
| `styleUrl` | `string \| StyleSpecification` | Host-Konfiguration, danach Warnmeldung | Vector-Tile-Stil |
| `viewport` | `Partial<MapViewport>` | — | Kontrollierte Kamera; mit `onViewportChange` kombinieren |
| `initialViewport` | `Partial<MapViewport>` | Weltansicht, Zoom 1 | Standardwerte im unkontrollierten Modus |
| `onViewportChange` | `(next: MapViewport) => void` | — | Jedes Ziehen, Zoomen und Drehen |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Klick auf die Kartenfläche |
| `showNavigation` | `boolean` | `true` | Zoom- und Kompasssteuerung |
| `showScale` | `boolean` | `true` | Maßstabsleiste |
| `showAttribution` | `boolean` | `true` | Quellenangaben-Steuerung |
| `style` | `CSSProperties` | 400 px hoch | **`height` hier übergeben** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Theme-spezifische Stile |
| `messages` | `Partial<MapMessages>` | Englisch | Lokalisierte Beschriftungs- und Statustexte |

Der Container ist 400 px hoch, sofern Sie nichts anderes festlegen, und die Höhe wird über `style` statt über ein eigenes Prop übergeben.

## `<MapMarker>` {#mapmarker}

Eine Markierung an einer Koordinate, standardmäßig im Design des Themes und vollständig austauschbar.

| Prop | Typ | Wirkung |
| ---- | --- | ------- |
| `longitude` / `latitude` | `number` | Position |
| `color` | `string` | Füllfarbe; standardmäßig die Primärfarbe des Themes |
| `children` | `ReactNode` | Benutzerdefiniertes DOM statt der Standard-Markierung |
| `popup` | `ReactNode` | Popup-Inhalt, wird beim Klick geöffnet |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Standard `bottom`, sodass die Markierungsspitze auf der Koordinate sitzt |
| `interactive` | `boolean` | Standard `true`. Setzen Sie `false` für dekorative Beschriftungen: wendet `pointer-events: none` und `inert` auf den MapLibre-Marker-Host an, sodass Klicks hindurchgehen, entfernt den Teilbaum aus der Tab-Reihenfolge und dem Accessibility-Baum, schließt jedes geöffnete Popup und deaktiviert `onClick` |
| `onClick` | `() => void` | Handler für Klickereignisse |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="de" />

## `<MapPointPicker>` {#mappointpicker}

Kontrollierte Koordinatenauswahl durch Klick auf die Karte, Ziehen des Markers oder die per Tastatur erreichbare Aktion „Kartenmitte auswählen“. `labels` lokalisiert jede Beschriftung der Auswahlkomponente. `selectionZoom` (Standard 10) steuert den Fokus nach der Auswahl eines Punkts. `readOnly`, `showDetails`, `onClear` und typisierte `mapProps` passen die Auswahlkomponente ohne eine anwendungsspezifische Kopie an. Der Längengrad wird am Antimeridian umgebrochen; der Breitengrad wird auf [-90,90] validiert. Die Kamerabegrenzung der Mercator-Projektion verändert die gespeicherte geographische Koordinate niemals.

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

**Reverse Geocoding ist Aufgabe der Host-Anwendung.** Die Auswahlkomponente nimmt `geocodeResult` und `geocodeLoading` entgegen und stellt sie dar; sie weiß bewusst nicht, welches Backend sie abfragen müsste — andernfalls hätte die Komponente eine Abhängigkeit vom RPC-Client einer einzelnen App.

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

Die Standardpalette deckt `active`, `pending`, `expired`, `disabled` und `retired` ab. Verwenden Sie `colorByStatus`, um Farben hinzuzufügen oder zu überschreiben. `radius` beträgt standardmäßig 6 Pixel bei jeder Zoomstufe.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="de" />

## `<MapPlaceSearch>` {#mapplacesearch}

Der Host stellt eine Provider-Funktion bereit, typischerweise einen Netron-Aufruf. Die Komponente hat keinerlei Kenntnis über Authentifizierung, Provider-Zugangsdaten oder öffentliche Dienste. Der Standard `mode="submit"` führt eine Anfrage erst nach explizitem Absenden aus; `mode="autocomplete"` aktiviert eine entprellte (debounced) Suche, sofern der Provider dies zulässt. Eine neue Eingabe bricht die vorherige Anfrage ab, und veraltete Antworten können die aktuellen Ergebnisse nicht überschreiben. Die Rangfolge des Providers bleibt erhalten; ungültige Koordinaten werden abgelehnt.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Jedes Ergebnis besitzt `id`, `label` und `point: { lng, lat }`. Generische Ergebnistypen bewahren Metadaten des Providers. `labels`, `minLength`, `limit`, `debounceMs` und `disabled` konfigurieren das Steuerelement. Übergeben Sie `searchKey`, um ausstehende Suchen über Provider- oder Kontextwechsel hinweg abzugrenzen (eine Änderung von `searchKey` bricht laufende Anfragen ab und leert Vorschläge, während der Eingabeentwurf erhalten bleibt; eine neue `search`-Funktionsreferenz allein bricht das Debouncing weder ab noch startet es dieses neu). Verwenden Sie `inputValue` und `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) für einen kontrollierten Eingabeentwurf sowie `onClearSelection(place)`, um explizites Zurücksetzen zu beobachten (Schaltfläche zum Zurücksetzen oder Escape bei geschlossener Liste — niemals bei Bearbeitungen des Entwurfs, beim Schließen der Liste oder bei Änderungen von `searchKey`). Autocomplete pausiert während der IME-Eingabekomposition und stoppt beim Fokusverlust (Blur), wobei ausstehende Vorschläge geleert werden, sodass veraltete Antworten selbst bei der Rückkehr zum selben Provider und Suchtext nicht wieder erscheinen können. Fehlerzustand, leeres Ergebnis und Ladezustand werden klar voneinander unterschieden. Der Host sollte Abbrüche an seine Transport-Schicht weiterleiten, sofern dies unterstützt wird.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="de" />

## Benutzerdefinierte MapLibre-Layer und Koordinaten-Hilfsfunktionen {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` re-exportiert außerdem `useMap`, `MapSource`, `MapLayer` und `MapPopup` für den Aufbau eigener GeoJSON-/Vector-Overlays innerhalb von `<Map>`, zusammen mit den Hilfsfunktionen zur Koordinatenvalidierung `isMapPoint(value)` und `normalizeMapPoint(point)`.

## Verwandte Themen {#related}

- [Komponentenkatalog](./components.md) — der übrige Teil des Widget-Sets.
- [Theme](./theme.md) — die Farbpalette, auf die diese Komponenten zugreifen.
