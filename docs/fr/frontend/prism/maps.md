---
sidebar_position: 8
id: "fr/frontend/prism/maps"
slug: "/fr/docs/frontend/prism/maps"
title: "Cartes"
description: "Cartes MapLibre auto-hébergées, marqueurs, sélecteur de point et couche de couverture."
locale: "fr"
canonicalId: "frontend/prism/maps"
canonicalSha256: "b083d6f98fb58616"
---

# Cartes {#maps}

Prism fournit des composants cartographiques réutilisables construits sur `react-map-gl/maplibre`. Ils reprennent le thème Prism et sont conçus pour une plateforme dont les tuiles lui appartiennent : Prism n'effectue aucune requête automatique vers des fournisseurs publics. L'hôte est responsable de chaque URL référencée par ses styles, polices et sources de tuiles.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## La source de tuiles vous appartient {#the-tile-source-is-yours}

`<Map>` ne se rabat jamais sur un fournisseur de tuiles hébergé. Un style doit provenir de l'une de ces trois sources, par ordre de priorité :

1. `styleUrl` accepte une URL de style JSON ou une `StyleSpecification` en ligne.
2. `styles={{ light, dark }}` fournit des styles complets pour les deux thèmes Prism.
3. L'hôte peut injecter `window.__MAP_STYLE_URL__` au démarrage.

Un style manquant affiche une alerte localisable. Un indicateur de progression suit le chargement et un avertissement signale les erreurs de source.

L'importation de `@omnitron-dev/prism/components/map` ne charge pas `maplibre-gl` ni `pmtiles` au moment de l'importation. Le montage d'un composant `<Map>` configuré charge dynamiquement `maplibre-gl` et `pmtiles` une seule fois et enregistre `pmtiles://` avant de lire son style. Référencez votre propre archive PMTiles servie via HTTP depuis une source vectorielle ou raster dans le style. Si vous fournissez une prop `mapLib` personnalisée, enregistrez les protocoles nécessaires sur ce moteur avant le montage.

## `<Map>` {#map}

| Prop | Type | Défaut | Effet |
| ---- | ---- | ------ | ----- |
| `styleUrl` | `string \| StyleSpecification` | configuration de l'hôte, puis alerte | Style de tuiles vectorielles |
| `viewport` | `Partial<MapViewport>` | — | Caméra contrôlée ; à associer avec `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | monde, zoom 1 | Valeurs par défaut en mode non contrôlé |
| `onViewportChange` | `(next: MapViewport) => void` | — | Chaque déplacement, zoom et rotation |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Clic sur le canevas |
| `showNavigation` | `boolean` | `true` | Contrôle de zoom + boussole |
| `showScale` | `boolean` | `true` | Contrôle d'échelle |
| `showAttribution` | `boolean` | `true` | Contrôle d'attribution |
| `style` | `CSSProperties` | hauteur de 400 px | **Passez `height` ici** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Styles spécifiques au thème |
| `messages` | `Partial<MapMessages>` | Anglais | Libellés et textes d'état localisés |

Le conteneur a une hauteur de 400 px par défaut sauf indication contraire, et la hauteur doit être définie dans `style` plutôt que dans une prop dédiée.

## `<MapMarker>` {#mapmarker}

Une épingle positionnée à une coordonnée, stylisée selon le thème par défaut et entièrement remplaçable.

| Prop | Type | Effet |
| ---- | ---- | ----- |
| `longitude` / `latitude` | `number` | Position |
| `color` | `string` | Remplissage ; utilise par défaut la couleur principale du thème |
| `children` | `ReactNode` | DOM personnalisé à la place de l'épingle par défaut |
| `popup` | `ReactNode` | Contenu de la popup, ouverte au clic |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Par défaut `bottom`, afin que la pointe de l'épingle repose sur la coordonnée |
| `interactive` | `boolean` | Par défaut `true`. Définissez sur `false` pour les étiquettes décoratives : applique `pointer-events: none` et `inert` sur l'hôte du marqueur MapLibre afin que les clics traversent, retire le sous-arbre de l'ordre de tabulation et de l'arbre d'accessibilité, ferme toute popup ouverte et désactive `onClick` |
| `onClick` | `() => void` | Gestionnaire de clic |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="fr" />

## `<MapPointPicker>` {#mappointpicker}

Sélection contrôlée de coordonnées par clic sur la carte, glisser-déposer du marqueur ou via l'action accessible au clavier « Sélectionner le centre de la carte ». `labels` permet de localiser chaque libellé du sélecteur. `selectionZoom` (10 par défaut) contrôle le centrage après la sélection d'un point. `readOnly`, `showDetails`, `onClear` et la prop typée `mapProps` adaptent le sélecteur sans nécessiter de copie spécifique à l'application. La longitude boucle à l'antiméridien ; la latitude est validée dans [-90,90]. La limite de caméra Mercator ne modifie jamais la coordonnée géographique stockée. Dans les projections `globe` et `vertical-perspective`, les clics ou déplacements de marqueur en dehors du globe visible (ciel) sont rejetés : les glisser-déposer invalides conservent le décalage de saisie et reviennent à la `value` précédente (en utilisant `map.isPointOnSurface` lorsqu'elle est disponible ou des vérifications de reprojection en pixels CSS).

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

**Le géocodage inverse relève de l'application hôte.** Le sélecteur reçoit `geocodeResult` et `geocodeLoading` et les affiche ; il ignore quel backend interroger, et ce délibérément : le composant porterait sinon une dépendance envers le client RPC d'une application particulière.

<PrismExample example="map" deferred="true" hydrate="visible" locale="fr" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` dessine ses points dans une unique couche de cercles MapLibre. Activez `showLabels` pour ajouter une couche de symboles pour les noms. Les deux couches utilisent la même source GeoJSON.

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

La palette par défaut couvre `active`, `pending`, `expired`, `disabled` et `retired`. Utilisez `colorByStatus` pour ajouter ou remplacer des couleurs. `radius` vaut 6 pixels par défaut à chaque niveau de zoom.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="fr" />

## `<MapPlaceSearch>` {#mapplacesearch}

L'hôte fournit une fonction fournisseur, généralement un appel Netron. Le composant n'a aucune connaissance de l'authentification, des identifiants du fournisseur ou des services publics. Par défaut, `mode="submit"` n'effectue une requête qu'après une soumission explicite ; `mode="autocomplete"` active la recherche avec anti-rebond (*debounce*) lorsque le fournisseur le permet. Une nouvelle saisie annule la requête précédente, et les réponses obsolètes ne peuvent pas remplacer les résultats actuels. L'ordre de classement du fournisseur est préservé ; les coordonnées invalides sont rejetées.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Chaque résultat possède `id`, `label` et `point: { lng, lat }`. Les types de résultats génériques préservent les métadonnées du fournisseur. `labels`, `minLength`, `limit`, `debounceMs` et `disabled` configurent le contrôle. Passez `searchKey` pour isoler les recherches en attente lors de changements de fournisseur ou de contexte (modifier `searchKey` annule les requêtes en cours et efface les suggestions tout en conservant le texte saisi ; une nouvelle référence de fonction `search` seule n'annule ni ne redémarre l'anti-rebond). Utilisez `inputValue` et `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) pour gérer un brouillon de saisie contrôlé, et `onClearSelection(place)` pour observer les effacements explicites (bouton Effacer ou touche Échap lorsque la liste est fermée — jamais lors des modifications du brouillon, de la fermeture de la liste ou des changements de `searchKey`). L'autocomplétion se met en pause pendant la composition IME et s'interrompt lors de la perte de focus, en effaçant les suggestions en attente afin qu'aucune réponse obsolète ne puisse réapparaître même en revenant au même fournisseur et au même texte de requête. L'échec, le résultat vide et le chargement sont distincts. L'hôte doit propager les annulations à son transport lorsqu'il le prend en charge.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="fr" />

## Placement des étiquettes sur la carte (`placeMapLabels` et `placeMapLabelsOnMap`) {#map-label-placement}

Pour positionner par ordre de priorité des étiquettes de carte en pixels CSS sans qu'elles se chevauchent ni ne recouvrent les contrôles MapLibre, importez `placeMapLabels` et `placeMapLabelsOnMap` (ainsi que `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect`) depuis `@omnitron-dev/prism/components/map` (ou `@omnitron-dev/prism/components`) :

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

## Couches MapLibre personnalisées et utilitaires de coordonnées {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` réexporte également `useMap`, `MapSource`, `MapLayer` et `MapPopup` pour construire des superpositions GeoJSON/vectorielles personnalisées à l'intérieur de `<Map>`, ainsi que les utilitaires de validation de coordonnées `isMapPoint(value)` et `normalizeMapPoint(point)`.

## Voir aussi {#related}

- [Catalogue des composants](./components.md) — le reste de la suite de widgets.
- [Thème](./theme.md) — la palette lue par ces composants.
