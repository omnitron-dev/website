---
sidebar_position: 8
id: "fr/frontend/prism/maps"
slug: "/fr/docs/frontend/prism/maps"
title: "Cartes"
description: "Cartes MapLibre auto-hébergées, marqueurs, sélecteur de point et couche de couverture."
locale: "fr"
canonicalId: "frontend/prism/maps"
canonicalSha256: "18e965034d03084b"
---

# Cartes {#maps}

Prism fournit des composants cartographiques réutilisables basés sur `react-map-gl/maplibre`. Ils adoptent
le thème de Prism et sont conçus pour une plateforme qui maîtrise ses propres tuiles —
Prism n'effectue aucune requête automatique vers des fournisseurs publics. L'hôte est responsable
de chaque URL référencée par ses styles, ses polices et ses sources de tuiles.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## La source de tuiles vous appartient {#the-tile-source-is-yours}

`<Map>` ne se rabat jamais sur un fournisseur de tuiles hébergé. Un style doit provenir de l'une
des trois sources suivantes, par ordre de priorité :

1. `styleUrl` accepte une URL JSON de style ou un objet `StyleSpecification` en ligne.
2. `styles={{ light, dark }}` fournit des styles complets pour les deux thèmes Prism.
3. L'hôte peut injecter `window.__MAP_STYLE_URL__` au démarrage.

Un style manquant affiche une alerte localisable. Un indicateur de progression suit le chargement et un avertissement signale les erreurs de source.

Le point d'entrée de la carte enregistre le protocole `pmtiles://` avant de créer la carte. Référencez votre propre
archive PMTiles servie via HTTP depuis une source vectorielle ou raster dans le style.

## `<Map>` {#map}

| Prop | Type | Par défaut | Effet |
| ---- | ---- | ---------- | ----- |
| `styleUrl` | `string \| StyleSpecification` | configuration de l'hôte, puis alerte | Style de tuiles vectorielles |
| `viewport` | `Partial<MapViewport>` | — | Caméra contrôlée ; à associer avec `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | monde, zoom 1 | Valeurs par défaut en mode non contrôlé |
| `onViewportChange` | `(next: MapViewport) => void` | — | À chaque déplacement, zoom et rotation |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Clic sur le canevas |
| `showNavigation` | `boolean` | `true` | Contrôle de zoom et boussole |
| `showScale` | `boolean` | `true` | Contrôle d'échelle |
| `showAttribution` | `boolean` | `true` | Contrôle d'attribution |
| `style` | `CSSProperties` | 400 px de haut | **Passez `height` ici** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Styles propres au thème |
| `messages` | `Partial<MapMessages>` | Anglais | Libellés et textes d'état localisés |

Le conteneur mesure 400 px de haut sauf indication contraire, et la hauteur doit être définie dans
`style` plutôt que via une prop dédiée.

## `<MapMarker>` {#mapmarker}

Un repère placé à une coordonnée donnée, stylisé par défaut selon le thème et entièrement remplaçable.

| Prop | Type | Effet |
| ---- | ---- | ----- |
| `longitude` / `latitude` | `number` | Position |
| `color` | `string` | Couleur de remplissage ; utilise par défaut la couleur principale du thème |
| `children` | `ReactNode` | DOM personnalisé à la place du repère par défaut |
| `popup` | `ReactNode` | Contenu de la fenêtre contextuelle, ouverte au clic |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | `bottom` par défaut, afin que la pointe du repère repose sur la coordonnée |
| `onClick` | `() => void` | Gestionnaire de clic |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="fr" />

## `<MapPointPicker>` {#mappointpicker}

Sélection contrôlée de coordonnées par clic sur la carte, glisser-déposer du marqueur ou via l'action accessible au clavier
« Sélectionner le centre de la carte ». `labels` permet de localiser chaque libellé du sélecteur. `selectionZoom`
(10 par défaut) règle le niveau de zoom après la sélection d'un point. `readOnly`, `showDetails`,
`onClear` et `mapProps` typé permettent d'adapter le sélecteur sans créer de copie propre à l'application.
La longitude boucle au niveau de l'antiméridien ; la latitude est validée dans [-90,90]. La
limite de caméra Mercator ne modifie jamais la coordonnée géographique enregistrée.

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

**Le géocodage inverse relève de l'application hôte.** Le sélecteur reçoit
`geocodeResult` et `geocodeLoading` et se charge de leur affichage ; il ignore quel
backend interroger, et ce à dessein — le composant dépendrait sinon
du client RPC d'une application particulière.

<PrismExample example="map" deferred="true" hydrate="visible" locale="fr" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` dessine ses points dans une seule couche de cercles MapLibre. Activez
`showLabels` pour ajouter une couche de symboles pour les noms. Les deux couches utilisent la même source GeoJSON.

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

La palette par défaut couvre `active`, `pending`, `expired`, `disabled` et `retired`.
Utilisez `colorByStatus` pour ajouter ou remplacer des couleurs. `radius` vaut par défaut 6 pixels à tous les niveaux de zoom.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="fr" />

## `<MapPlaceSearch>` {#mapplacesearch}

L'hôte fournit une fonction de fournisseur, généralement un appel Netron. Le composant
n'a aucune connaissance de l'authentification, des identifiants de fournisseur ou des services publics.
Le mode par défaut `mode="submit"` n'exécute une requête qu'après une soumission explicite ;
`mode="autocomplete"` active la recherche avec temporisation (debounce) lorsque le fournisseur le permet.
Toute nouvelle saisie annule la requête précédente, et les réponses obsolètes ne peuvent pas remplacer
les résultats actuels. L'ordre du fournisseur est préservé ; les coordonnées invalides sont rejetées.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Chaque résultat contient `id`, `label` et `point: { lng, lat }`. Les types de résultats génériques
préservent les métadonnées du fournisseur. `labels`, `minLength`, `limit`, `debounceMs` et
`disabled` configurent le contrôle. Les états d'erreur, de résultat vide et de chargement sont distincts.
L'hôte doit propager les annulations à son transport lorsque celui-ci le prend en charge.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="fr" />

## Couches MapLibre personnalisées et utilitaires de coordonnées {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` réexporte également `useMap`, `MapSource`,
`MapLayer` et `MapPopup` pour créer des surcouches GeoJSON ou vectorielles personnalisées dans
`<Map>`, ainsi que les utilitaires de validation de coordonnées `isMapPoint(value)` et
`normalizeMapPoint(point)`.

## Voir aussi {#related}

- [Catalogue des composants](./components.md) — le reste de la suite de widgets.
- [Thème](./theme.md) — la palette lue par ces composants.
