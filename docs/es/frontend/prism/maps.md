---
sidebar_position: 8
id: "es/frontend/prism/maps"
slug: "/es/docs/frontend/prism/maps"
title: "Mapas"
description: "Mapas de MapLibre autoalojados, marcadores, un selector de puntos y una capa de cobertura."
locale: "es"
canonicalId: "frontend/prism/maps"
canonicalSha256: "e49dc4814b6c8522"
---

# Mapas {#maps}

Prism incluye componentes de mapa reutilizables basados en `react-map-gl/maplibre`.
Adoptan el tema de Prism y están diseñados para una plataforma con teselas propias:
Prism no realiza solicitudes automáticas a proveedores públicos. El host es responsable
de cada URL referenciada por sus estilos, fuentes y orígenes de teselas.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## El origen de teselas es tuyo {#the-tile-source-is-yours}

`<Map>` nunca recurre a un proveedor de teselas alojado. Un estilo debe provenir de
una de tres fuentes, en orden de precedencia:

1. `styleUrl` acepta una URL de JSON de estilo o una `StyleSpecification` en línea.
2. `styles={{ light, dark }}` proporciona estilos completos para ambos temas de Prism.
3. El host puede inyectar `window.__MAP_STYLE_URL__` durante el arranque.

Si falta un estilo, se muestra una alerta localizable. Un indicador de progreso rastrea la carga y una advertencia informa de los errores de origen.

Importar `@omnitron-dev/prism/components/map` no carga `maplibre-gl` ni
`pmtiles` en el momento de la importación. Al montar un `<Map>` configurado, se
cargan dinámicamente `maplibre-gl` y `pmtiles` una sola vez y se registra `pmtiles://`
antes de leer su estilo. Haz referencia a tu propio archivo PMTiles servido por HTTP
desde una fuente vectorial o ráster en el estilo. Si proporcionas una prop `mapLib`
personalizada, registra los protocolos necesarios en ese motor antes del montaje.

## `<Map>` {#map}

| Propiedad | Tipo | Valor predeterminado | Efecto |
| --------- | ---- | -------------------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | configuración del host, luego alerta | Estilo de teselas vectoriales |
| `viewport` | `Partial<MapViewport>` | — | Cámara controlada; combínala con `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | mundo, zoom 1 | Valores predeterminados cuando no está controlada |
| `onViewportChange` | `(next: MapViewport) => void` | — | Cada arrastre, zoom y rotación |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Clic en el lienzo |
| `showNavigation` | `boolean` | `true` | Control de zoom y brújula |
| `showScale` | `boolean` | `true` | Control de escala |
| `showAttribution` | `boolean` | `true` | Control de atribución |
| `style` | `CSSProperties` | 400 px de alto | **Pasa `height` aquí** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Estilos específicos por tema |
| `messages` | `Partial<MapMessages>` | Inglés | Texto de etiquetas y estado localizado |

El contenedor tiene 400 px de alto a menos que indiques lo contrario, y la altura se especifica
en `style` en lugar de en una prop independiente.

## `<MapMarker>` {#mapmarker}

Un marcador en una coordenada, con tema aplicado de forma predeterminada y totalmente reemplazable.

| Propiedad | Tipo | Efecto |
| --------- | ---- | ------ |
| `longitude` / `latitude` | `number` | Posición |
| `color` | `string` | Relleno; usa el color primario del tema de forma predeterminada |
| `children` | `ReactNode` | DOM personalizado en lugar del marcador predeterminado |
| `popup` | `ReactNode` | Contenido de la ventana emergente, que se abre al hacer clic |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Valor predeterminado `bottom`, para que la punta del marcador quede sobre la coordenada |
| `interactive` | `boolean` | Valor predeterminado `true`. Establécelo en `false` para etiquetas decorativas: aplica `pointer-events: none` e `inert` en el contenedor del marcador de MapLibre para que los clics pasen a través, elimina el subárbol del orden de tabulación y del árbol de accesibilidad, cierra cualquier ventana emergente abierta y desactiva `onClick` |
| `onClick` | `() => void` | Manejador al hacer clic |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="es" />

## `<MapPointPicker>` {#mappointpicker}

Selección controlada de coordenadas mediante clic en el mapa, arrastre del marcador o la
acción accesible por teclado "Seleccionar centro del mapa". `labels` localiza cada etiqueta
del selector. `selectionZoom` (valor predeterminado 10) controla el enfoque tras seleccionar
un punto. `readOnly`, `showDetails`, `onClear` y `mapProps` tipado adaptan el selector sin
necesidad de una copia específica de la aplicación. La longitud se ajusta en el antimeridiano;
la latitud se valida en [-90,90]. El límite de la cámara Mercator nunca altera la coordenada
geográfica almacenada.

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
`geocodeResult` y `geocodeLoading` y los renderiza; no sabe a qué backend consultar, y esto
es intencional: de lo contrario, el componente tendría una dependencia del cliente RPC de una
aplicación concreta.

<PrismExample example="map" deferred="true" hydrate="visible" locale="es" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` dibuja sus puntos en una única capa de círculos de MapLibre. Activa
`showLabels` para añadir una capa de símbolos para los nombres. Ambas capas usan el mismo
origen GeoJSON.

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
Usa `colorByStatus` para añadir o sobrescribir colores. `radius` tiene un valor
predeterminado de 6 píxeles en cualquier nivel de zoom.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="es" />

## `<MapPlaceSearch>` {#mapplacesearch}

El host proporciona una función proveedora, normalmente una llamada a Netron. El componente
no tiene conocimiento sobre autenticación, credenciales del proveedor ni servicios públicos.
El modo predeterminado `mode="submit"` realiza una solicitud solo tras un envío explícito;
`mode="autocomplete"` habilita la búsqueda con debounce cuando el proveedor lo permite.
Una nueva entrada cancela la solicitud anterior y las respuestas obsoletas no pueden
reemplazar los resultados actuales. Se conserva el orden del proveedor; las coordenadas no
válidas se rechazan.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Cada resultado tiene `id`, `label` y `point: { lng, lat }`. Los tipos de resultado genéricos
conservan los metadatos del proveedor. `labels`, `minLength`, `limit`, `debounceMs` y
`disabled` configuran el control. Pasa `searchKey` para delimitar las búsquedas pendientes
entre cambios de proveedor o contexto (cambiar `searchKey` cancela las solicitudes en curso
y borra las sugerencias mientras mantiene el texto del borrador; una nueva referencia de la
función `search` por sí sola no cancela ni reinicia el debounce). Usa `inputValue` y
`onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) para un borrador
controlado, y `onClearSelection(place)` para observar borrados explícitos (botón de limpiar
o Escape con la lista cerrada; nunca al editar el borrador, cerrar la lista o cambiar
`searchKey`). El autocompletado se pausa durante la composición IME y se detiene al perder
el foco, borrando las sugerencias pendientes para que las respuestas obsoletas no puedan
reaparecer incluso al volver al mismo proveedor y texto de consulta. Los estados de fallo,
resultado vacío y carga son distintos. El host debe propagar las cancelaciones a su
transporte cuando sea compatible.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="es" />

## Capas personalizadas de MapLibre y utilidades de coordenadas {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` también reexporta `useMap`, `MapSource`,
`MapLayer` y `MapPopup` para construir superposiciones GeoJSON o vectoriales
personalizadas dentro de `<Map>`, junto con las funciones auxiliares de validación
de coordenadas `isMapPoint(value)` y `normalizeMapPoint(point)`.

## Relacionado {#related}

- [Catálogo de componentes](./components.md) — el resto del conjunto de widgets.
- [Tema](./theme.md) — la paleta que leen estos componentes.
