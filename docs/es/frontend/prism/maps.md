---
sidebar_position: 8
id: "es/frontend/prism/maps"
slug: "/es/docs/frontend/prism/maps"
title: "Mapas"
description: "Mapas autoalojados de MapLibre, marcadores, un selector de puntos y una capa de cobertura."
locale: "es"
canonicalId: "frontend/prism/maps"
canonicalSha256: "b083d6f98fb58616"
---

# Mapas {#maps}

Prism incluye componentes de mapa reutilizables basados en `react-map-gl/maplibre`.
Adoptan el tema de Prism y están diseñados para una plataforma con teselas propias:
Prism no realiza solicitudes automáticas a proveedores públicos. El host es responsable
de cada URL referenciada por sus estilos, fuentes tipográficas y orígenes de teselas.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## El origen de teselas es tuyo {#the-tile-source-is-yours}

`<Map>` nunca recurre a un proveedor de teselas alojado. El estilo debe provenir
de una de tres fuentes, en orden de precedencia:

1. `styleUrl` acepta la URL de un JSON de estilo o un `StyleSpecification` en línea.
2. `styles={{ light, dark }}` proporciona estilos completos para ambos temas de Prism.
3. El host puede inyectar `window.__MAP_STYLE_URL__` al iniciar.

Si falta un estilo, se muestra una alerta localizable. Un indicador de progreso sigue la carga y una advertencia informa de los errores de origen.

Importar `@omnitron-dev/prism/components/map` no carga `maplibre-gl` ni
`pmtiles` en el momento de la importación. Al montar un `<Map>` configurado, se cargan dinámicamente
`maplibre-gl` y `pmtiles` una sola vez y se registra `pmtiles://` antes de leer su
estilo. Referencia tu propio archivo PMTiles servido por HTTP desde un origen vectorial o ráster
en el estilo. Si proporcionas una prop `mapLib` personalizada, registra cualquier protocolo
necesario en ese motor antes de montarlo.

## `<Map>` {#map}

| Prop | Tipo | Valor predeterminado | Efecto |
| ---- | ---- | -------------------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | configuración del host y luego alerta | Estilo de teselas vectoriales |
| `viewport` | `Partial<MapViewport>` | — | Cámara controlada; úsala junto con `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | mundo, zoom 1 | Valores predeterminados cuando no está controlado |
| `onViewportChange` | `(next: MapViewport) => void` | — | En cada arrastre, zoom y rotación |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Clic en el lienzo |
| `showNavigation` | `boolean` | `true` | Control de zoom y brújula |
| `showScale` | `boolean` | `true` | Control de escala |
| `showAttribution` | `boolean` | `true` | Control de atribución |
| `style` | `CSSProperties` | 400 px de alto | **Pasa `height` aquí** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Estilos específicos por tema |
| `messages` | `Partial<MapMessages>` | Inglés | Texto de etiquetas y estados localizado |

El contenedor tiene una altura de 400 px a menos que indiques lo contrario, y la altura se especifica en
`style` en lugar de en una prop independiente.

## `<MapMarker>` {#mapmarker}

Un marcador en una coordenada, con tema aplicado por defecto y completamente reemplazable.

| Prop | Tipo | Efecto |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Posición |
| `color` | `string` | Relleno; usa el color primario del tema por defecto |
| `children` | `ReactNode` | DOM personalizado en lugar del marcador predeterminado |
| `popup` | `ReactNode` | Contenido de la ventana emergente, se abre al hacer clic |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Por defecto `bottom`, para que la punta del marcador se sitúe sobre la coordenada |
| `interactive` | `boolean` | Por defecto `true`. Establece `false` para etiquetas decorativas: aplica `pointer-events: none` e `inert` en el contenedor del marcador de MapLibre para que los clics pasen a través, elimina el subárbol del orden de tabulación y del árbol de accesibilidad, cierra cualquier ventana emergente abierta y desactiva `onClick` |
| `onClick` | `() => void` | Manejador de clic |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="es" />

## `<MapPointPicker>` {#mappointpicker}

Selección controlada de coordenadas mediante clic en el mapa, arrastre del marcador o la acción accesible por teclado
«Seleccionar centro del mapa». `labels` localiza cada etiqueta del selector. `selectionZoom`
(10 por defecto) controla el enfoque tras seleccionar un punto. `readOnly`, `showDetails`,
`onClear` y `mapProps` tipado adaptan el selector sin necesidad de una copia específica de la aplicación.
La longitud se ajusta en el antimeridiano; la latitud se valida en [-90,90]. El
límite de la cámara Mercator nunca altera la coordenada geográfica almacenada. En
las proyecciones `globe` y `vertical-perspective`, los clics o arrastres del marcador fuera
del globo visible (cielo) se rechazan: los arrastres no válidos conservan el desplazamiento de agarre y
revierten al `value` anterior (usando `map.isPointOnSurface` cuando está disponible o
comprobaciones de reproyección en píxeles CSS).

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
backend consultar, y es deliberado: de lo contrario, el componente arrastraría una
dependencia del cliente RPC de una aplicación concreta.

<PrismExample example="map" deferred="true" hydrate="visible" locale="es" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` dibuja sus puntos en una única capa de círculos de MapLibre. Activa
`showLabels` para añadir una capa de símbolos para los nombres. Ambas capas utilizan el mismo origen GeoJSON.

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
Usa `colorByStatus` para añadir o sobrescribir colores. `radius` es de 6 píxeles por defecto en cualquier nivel de zoom.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="es" />

## `<MapPlaceSearch>` {#mapplacesearch}

El host proporciona una función proveedora, normalmente una llamada a Netron. El componente
no tiene conocimiento de autenticación, credenciales del proveedor ni servicios públicos.
El modo predeterminado `mode="submit"` realiza una solicitud únicamente tras un envío explícito;
`mode="autocomplete"` habilita la búsqueda con antirrebote cuando el proveedor lo permite.
Una nueva entrada cancela la solicitud anterior y las respuestas obsoletas no pueden reemplazar los
resultados actuales. Se conserva la ordenación del proveedor; se rechazan las coordenadas no válidas.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Cada resultado tiene `id`, `label` y `point: { lng, lat }`. Los tipos genéricos de resultado
preservan los metadatos del proveedor. `labels`, `minLength`, `limit`, `debounceMs` y
`disabled` configuran el control. Pasa `searchKey` para acotar las búsquedas pendientes
entre cambios de proveedor o de contexto (cambiar `searchKey` cancela las solicitudes en curso
y limpia las sugerencias manteniendo el texto borrador; una nueva referencia a la función `search`
por sí sola no cancela ni reinicia el antirrebote). Usa `inputValue`
y `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) para un
borrador controlado, y `onClearSelection(place)` para observar los borrados explícitos
(botón de borrar o Escape con la lista cerrada; nunca al editar el borrador, cerrar la lista
o cambiar `searchKey`). El autocompletado se pausa durante la composición IME y se detiene al
perder el foco, limpiando las sugerencias pendientes para que las respuestas obsoletas no puedan reaparecer incluso al
volver al mismo proveedor y texto de consulta. Los estados de fallo, resultado vacío y carga
son independientes. El host debe propagar las cancelaciones a su transporte cuando sea compatible.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="es" />

## Colocación de etiquetas en el mapa (`placeMapLabels` y `placeMapLabelsOnMap`) {#map-label-placement}

Para posicionar etiquetas de mapa ordenadas por prioridad en píxeles CSS sin superponerse entre
sí ni con los controles de MapLibre, importa `placeMapLabels` y `placeMapLabelsOnMap`
(además de `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`,
`MapLabelPlacement`, `MapLabelRect`) desde `@omnitron-dev/prism/components/map`
(o `@omnitron-dev/prism/components`):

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

## Capas personalizadas de MapLibre y utilidades de coordenadas {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` también reexporta `useMap`, `MapSource`,
`MapLayer` y `MapPopup` para construir superposiciones personalizadas GeoJSON o vectoriales dentro de
`<Map>`, junto con las utilidades de validación de coordenadas `isMapPoint(value)` y
`normalizeMapPoint(point)`.

## Relacionado {#related}

- [Catálogo de componentes](./components.md) — el resto del conjunto de widgets.
- [Tema](./theme.md) — la paleta que leen estos componentes.
