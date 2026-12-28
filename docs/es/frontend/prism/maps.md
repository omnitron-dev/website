---
sidebar_position: 8
id: "es/frontend/prism/maps"
slug: "/es/docs/frontend/prism/maps"
title: "Mapas"
description: "Mapas MapLibre autoalojados, marcadores, selector de puntos y capa de cobertura."
locale: "es"
canonicalId: "frontend/prism/maps"
canonicalSha256: "18e965034d03084b"
---

# Mapas {#maps}

Prism incluye componentes de mapas reutilizables construidos sobre `react-map-gl/maplibre`. Adoptan
el tema de Prism y están diseñados para una plataforma cuyas teselas son propias:
Prism no realiza solicitudes automáticas a proveedores públicos. El host es responsable
de cada URL referenciada por sus estilos, fuentes y orígenes de teselas.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## La fuente de teselas es tuya {#the-tile-source-is-yours}

`<Map>` nunca recurre a un proveedor de teselas alojado. Un estilo debe provenir de una
de tres fuentes, en orden de precedencia:

1. `styleUrl` acepta la URL de un JSON de estilo o un `StyleSpecification` en línea.
2. `styles={{ light, dark }}` proporciona estilos completos para ambos temas de Prism.
3. El host puede inyectar `window.__MAP_STYLE_URL__` al arrancar.

La ausencia de estilo muestra una alerta localizable. Un indicador de progreso rastrea la carga y una advertencia informa los errores de origen.

El punto de entrada del mapa registra `pmtiles://` antes de crear un mapa. Referencia tu propio
archivo PMTiles servido por HTTP desde un origen vectorial o ráster en el estilo.

## `<Map>` {#map}

| Prop | Tipo | Predeterminado | Efecto |
| ---- | ---- | -------------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | configuración del host, luego alerta | Estilo de teselas vectoriales |
| `viewport` | `Partial<MapViewport>` | — | Cámara controlada; combínala con `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | mundo, zoom 1 | Valores predeterminados cuando no está controlado |
| `onViewportChange` | `(next: MapViewport) => void` | — | Cada arrastre, zoom y rotación |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Clic en el lienzo |
| `showNavigation` | `boolean` | `true` | Control de zoom y brújula |
| `showScale` | `boolean` | `true` | Control de escala |
| `showAttribution` | `boolean` | `true` | Control de atribución |
| `style` | `CSSProperties` | 400 px de alto | **Pasa `height` aquí** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Estilos específicos por tema |
| `messages` | `Partial<MapMessages>` | Inglés | Etiquetas y texto de estado localizados |

El contenedor tiene 400 px de alto salvo que indiques lo contrario, y la altura va en
`style` en lugar de en una prop propia.

## `<MapMarker>` {#mapmarker}

Un marcador en una coordenada, estilizado según el tema por defecto y completamente reemplazable.

| Prop | Tipo | Efecto |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Posición |
| `color` | `string` | Relleno; usa el color primario del tema de forma predeterminada |
| `children` | `ReactNode` | DOM personalizado en lugar del marcador predeterminado |
| `popup` | `ReactNode` | Cuerpo de la ventana emergente, abierta al hacer clic |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Valor predeterminado `bottom`, para que la punta del marcador quede sobre la coordenada |
| `onClick` | `() => void` | Manejador de clic directo |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="es" />

## `<MapPointPicker>` {#mappointpicker}

Selección controlada de coordenadas mediante clic en el mapa, arrastre del marcador o la acción accesible
por teclado «Select map centre». `labels` localiza cada etiqueta del selector. `selectionZoom`
(10 por defecto) controla el enfoque tras seleccionar un punto. `readOnly`, `showDetails`,
`onClear` y `mapProps` tipado adaptan el selector sin necesidad de una copia específica de la aplicación.
La longitud se ajusta al cruzar el antimeridiano; la latitud se valida en [-90,90]. El
límite de cámara de Mercator nunca altera la coordenada geográfica almacenada.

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

**La geocodificación inversa es responsabilidad de la aplicación host.** El selector recibe
`geocodeResult` y `geocodeLoading` y los renderiza; no sabe a qué
backend consultar, y es así deliberadamente: de otro modo el componente arrastraría una
dependencia hacia el cliente RPC de una aplicación concreta.

<PrismExample example="map" deferred="true" hydrate="visible" locale="es" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` dibuja sus puntos en una única capa de círculos de MapLibre. Activa
`showLabels` para añadir una capa de símbolos para los nombres. Ambas capas usan el mismo origen GeoJSON.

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

La paleta predeterminada cubre `active`, `pending`, `expired`, `disabled` y `retired`.
Usa `colorByStatus` para añadir o sobrescribir colores. `radius` tiene un valor predeterminado de 6 píxeles en cada nivel de zoom.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="es" />

## `<MapPlaceSearch>` {#mapplacesearch}

El host proporciona una función proveedora, normalmente una llamada de Netron. El componente
desconoce la autenticación, las credenciales del proveedor o los servicios públicos.
El valor predeterminado `mode="submit"` realiza una solicitud solo tras un envío explícito;
`mode="autocomplete"` habilita la búsqueda con rebote (*debounce*) cuando el proveedor lo permite.
Una nueva entrada cancela la solicitud anterior y las respuestas obsoletas no pueden reemplazar los
resultados actuales. Se conserva el orden de clasificación del proveedor; las coordenadas inválidas se rechazan.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Cada resultado tiene `id`, `label` y `point: { lng, lat }`. Los tipos de resultado genéricos
conservan los metadatos del proveedor. `labels`, `minLength`, `limit`, `debounceMs` y
`disabled` configuran el control. El fallo, el resultado vacío y la carga son estados distintos.
El host debe propagar las cancelaciones a su transporte cuando sea compatible.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="es" />

## Capas personalizadas de MapLibre y utilidades de coordenadas {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` también reexporta `useMap`, `MapSource`,
`MapLayer` y `MapPopup` para construir superposiciones GeoJSON o vectoriales personalizadas dentro
de `<Map>`, junto con las utilidades de validación de coordenadas `isMapPoint(value)` y
`normalizeMapPoint(point)`.

## Relacionado {#related}

- [Catálogo de componentes](./components.md) — el resto del conjunto de widgets.
- [Tema](./theme.md) — la paleta que leen estos componentes.
