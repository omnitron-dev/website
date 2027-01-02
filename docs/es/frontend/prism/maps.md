---
sidebar_position: 8
id: "es/frontend/prism/maps"
slug: "/es/docs/frontend/prism/maps"
title: "Mapas"
description: "Mapas MapLibre autoalojados, marcadores, un selector de puntos y una capa de cobertura."
locale: "es"
canonicalId: "frontend/prism/maps"
canonicalSha256: "407f88ac3acaf524"
---

# Mapas {#maps}

Prism incluye componentes de mapa reutilizables basados en `react-map-gl/maplibre`.
Adoptan el tema de Prism y están diseñados para una plataforma con sus propias
teselas: Prism no realiza solicitudes automáticas a proveedores públicos. El host
es responsable de cada URL referenciada por sus estilos, fuentes y orígenes de
teselas.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## El origen de teselas es tuyo {#the-tile-source-is-yours}

`<Map>` nunca recurre a un proveedor de teselas alojado. Un estilo debe provenir
de una de tres fuentes, en orden de precedencia:

1. `styleUrl` acepta una URL de JSON de estilo o una `StyleSpecification` en línea.
2. `styles={{ light, dark }}` proporciona estilos completos para ambos temas de Prism.
3. El host puede inyectar `window.__MAP_STYLE_URL__` en el arranque.

La falta de un estilo muestra una alerta localizable. Un indicador de progreso realiza el seguimiento de la carga y una advertencia informa sobre los errores del origen.

Importar `@omnitron-dev/prism/components/map` no carga `maplibre-gl` ni
`pmtiles` en el momento de la importación. Al montar un `<Map>` configurado, se
cargan dinámicamente `maplibre-gl` y `pmtiles` una sola vez y se registra
`pmtiles://` antes de leer su estilo. Haz referencia a tu propio archivo PMTiles
servido por HTTP desde un origen vectorial o ráster en el estilo. Si proporcionas
una prop `mapLib` personalizada, registra cualquier protocolo necesario en ese
motor antes de montarlo.

## `<Map>` {#map}

| Prop | Tipo | Valor predeterminado | Efecto |
| ---- | ---- | -------------------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | configuración del host, luego alerta | Estilo de teselas vectoriales |
| `viewport` | `Partial<MapViewport>` | — | Cámara controlada; emparejar con `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | mundo, zoom 1 | Valores predeterminados cuando no está controlada |
| `onViewportChange` | `(next: MapViewport) => void` | — | Cada arrastre, zoom y rotación |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Clic sobre el lienzo |
| `showNavigation` | `boolean` | `true` | Control de zoom + brújula |
| `showScale` | `boolean` | `true` | Control de escala |
| `showAttribution` | `boolean` | `true` | Control de atribución |
| `style` | `CSSProperties` | 400 px de alto | **Pasa `height` aquí** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Estilos específicos por tema |
| `messages` | `Partial<MapMessages>` | Inglés | Etiquetas y texto de estado localizados |

El contenedor tiene una altura de 400 px a menos que indiques lo contrario, y la
altura se pasa en `style` en lugar de en una prop propia.

## `<MapMarker>` {#mapmarker}

Un marcador en una coordenada, estilizado con el tema por defecto y completamente reemplazable.

| Prop | Tipo | Efecto |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Posición |
| `color` | `string` | Relleno; por defecto usa el color primario del tema |
| `children` | `ReactNode` | DOM personalizado en lugar del marcador predeterminado |
| `popup` | `ReactNode` | Contenido de la ventana emergente, se abre al hacer clic |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Por defecto `bottom`, para que la punta del marcador se sitúe sobre la coordenada |
| `interactive` | `boolean` | Por defecto `true`. Establécelo en `false` para etiquetas decorativas: aplica `pointer-events: none` e `inert` en el host del marcador de MapLibre para que los clics pasen a través, elimina el subárbol del orden de tabulación y del árbol de accesibilidad, cierra cualquier ventana emergente abierta y desactiva `onClick` |
| `onClick` | `() => void` | Manejador de clic |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="es" />

## `<MapPointPicker>` {#mappointpicker}

Selección controlada de coordenadas mediante clic en el mapa, arrastre del marcador
o la acción accesible por teclado "Seleccionar centro del mapa". `labels` localiza
todas las etiquetas del selector. `selectionZoom` (por defecto 10) controla el
enfoque tras seleccionar un punto. `readOnly`, `showDetails`, `onClear` y
`mapProps` tipado adaptan el selector sin necesidad de una copia específica de la
aplicación. La longitud se ajusta en el antimeridiano; la latitud se valida en
[-90,90]. El límite de la cámara Mercator nunca altera la coordenada geográfica
almacenada. En las proyecciones `globe` y `vertical-perspective`, los clics o
arrastres de marcador fuera del globo visible (cielo) se rechazan — los arrastres
no válidos conservan el desplazamiento de agarre y revierten al `value` anterior
(usando `map.isPointOnSurface` cuando está disponible o comprobaciones de
reproyección de píxeles CSS).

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

**La geocodificación inversa es responsabilidad de la aplicación host.** El
selector recibe `geocodeResult` y `geocodeLoading` y los renderiza; no sabe a
qué backend consultar, y esto es intencionado: de lo contrario, el componente
arrastraría una dependencia hacia el cliente RPC de una aplicación concreta.

<PrismExample example="map" deferred="true" hydrate="visible" locale="es" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` dibuja sus puntos en una única capa de círculos de MapLibre.
Activa `showLabels` para añadir una capa de símbolos para los nombres. Ambas
capas utilizan el mismo origen GeoJSON.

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

El host proporciona una función proveedora, normalmente una llamada de Netron. El
componente no tiene conocimiento sobre autenticación, credenciales del proveedor
ni servicios públicos. El valor predeterminado `mode="submit"` realiza una
solicitud solo tras el envío explícito; `mode="autocomplete"` habilita la búsqueda
con debounce cuando el proveedor lo permite. Una nueva entrada cancela la
solicitud anterior y las respuestas obsoletas no pueden reemplazar los resultados
actuales. Se conserva la clasificación del proveedor; las coordenadas no válidas
se rechazan.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Cada resultado tiene `id`, `label` y `point: { lng, lat }`. Los tipos de resultado
genéricos conservan los metadatos del proveedor. `labels`, `minLength`, `limit`,
`debounceMs` y `disabled` configuran el control. Pasa `searchKey` para delimitar
las búsquedas pendientes ante cambios de proveedor o de contexto (cambiar
`searchKey` cancela las solicitudes en curso y borra las sugerencias manteniendo
el texto del borrador; una nueva referencia de la función `search` por sí sola no
cancela ni reinicia el debounce). Usa `inputValue` y
`onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) para un
borrador controlado, y `onClearSelection(place)` para observar borrados
explícitos (botón Limpiar o Escape con la lista cerrada; nunca al editar el
borrador, cerrar la lista o cambiar `searchKey`). El autocompletado se pausa
durante la composición IME y se detiene al perder el foco, borrando las
sugerencias pendientes para que las respuestas obsoletas no puedan reaparecer
incluso al volver al mismo proveedor y texto de consulta. El error, el resultado
vacío y la carga son estados distintos. El host debe propagar las cancelaciones a
su transporte cuando sea compatible.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="es" />

## Posicionamiento de etiquetas en el mapa (`placeMapLabels` y `placeMapLabelsOnMap`) {#map-label-placement}

Para posicionar etiquetas de mapa ordenadas por prioridad en píxeles CSS sin
superponerse entre sí ni con los controles de MapLibre, importa `placeMapLabels` y
`placeMapLabelsOnMap` (además de `MapLabelCandidate`, `MapLabelLayout`,
`MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect`) desde
`@omnitron-dev/prism/components/map` (o `@omnitron-dev/prism/components`):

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

## Capas MapLibre personalizadas y utilidades de coordenadas {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` también reexporta `useMap`, `MapSource`,
`MapLayer` y `MapPopup` para construir superposiciones GeoJSON/vectoriales
personalizadas dentro de `<Map>`, junto con las utilidades de validación de
coordenadas `isMapPoint(value)` y `normalizeMapPoint(lng, lat)`.

## Relacionado {#related}

- [Catálogo de componentes](./components.md) — el resto del conjunto de widgets.
- [Tema](./theme.md) — la paleta que leen estos componentes.
