---
sidebar_position: 8
id: "es/frontend/prism/maps"
slug: "/es/docs/frontend/prism/maps"
title: "Mapas"
description: "Mapas MapLibre autoalojados, marcadores, un selector de puntos y una capa de cobertura."
locale: "es"
canonicalId: "frontend/prism/maps"
canonicalSha256: "d0820911bd847a58"
---

# Mapas {#maps}

Prism incluye componentes de mapa reutilizables basados en `react-map-gl/maplibre`. Adoptan
el tema de Prism y están diseñados para una plataforma cuyas teselas son propias —
Prism no realiza solicitudes automáticas a proveedores públicos. El host es responsable
de cada URL referenciada por sus estilos, fuentes y orígenes de teselas.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## El origen de teselas es tuyo {#the-tile-source-is-yours}

`<Map>` nunca recurre a un proveedor de teselas alojado. Un estilo debe provenir de una
de tres fuentes, en orden de precedencia:

1. `styleUrl` acepta una URL de JSON de estilo o un `StyleSpecification` en línea.
2. `styles={{ light, dark }}` proporciona estilos completos para ambos temas de Prism.
3. El host puede inyectar `window.__MAP_STYLE_URL__` al arrancar.

Un estilo ausente muestra una alerta localizable. Un indicador de progreso rastrea la carga y una advertencia informa los errores de origen.

La entrada del mapa registra `pmtiles://` antes de crear un mapa. Referencia tu propio
archivo PMTiles servido por HTTP desde una fuente vectorial o ráster en el estilo.

## `<Map>` {#map}

| Prop | Tipo | Predeterminado | Efecto |
| ---- | ---- | -------------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | configuración del host, luego alerta | Estilo de teselas vectoriales |
| `viewport` | `Partial<MapViewport>` | — | Cámara controlada; combínalo con `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | mundo, zoom 1 | Valores predeterminados cuando no está controlado |
| `onViewportChange` | `(next: MapViewport) => void` | — | Cada arrastre, zoom y rotación |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Clic en el lienzo |
| `showNavigation` | `boolean` | `true` | Control de zoom + brújula |
| `showScale` | `boolean` | `true` | Control de escala |
| `showAttribution` | `boolean` | `true` | Control de atribución |
| `style` | `CSSProperties` | 400 px de alto | **Pasa `height` aquí** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Estilos específicos por tema |
| `messages` | `Partial<MapMessages>` | Inglés | Texto de etiquetas y estados localizado |

El contenedor mide 400 px de alto a menos que indiques lo contrario, y la altura se pasa en
`style` en lugar de en una prop propia.

## `<MapMarker>` {#mapmarker}

Un pin en una coordenada, con tema aplicado por defecto y reemplazable por completo.

| Prop | Tipo | Efecto |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Posición |
| `color` | `string` | Relleno; por defecto usa el color primario del tema |
| `children` | `ReactNode` | DOM personalizado en lugar del pin predeterminado |
| `popup` | `ReactNode` | Cuerpo del popup, abierto al hacer clic |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Por defecto `bottom`, para que la punta del pin quede sobre la coordenada |
| `onClick` | `() => void` | Manejador de clic |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="es" />

## `<MapPointPicker>` {#mappointpicker}

Selección controlada de coordenadas mediante clic en el mapa, arrastre del marcador o la acción
accesible por teclado "Seleccionar centro del mapa". `labels` localiza cada etiqueta del selector. `selectionZoom`
(predeterminado 10) controla el enfoque tras seleccionar un punto. `readOnly`, `showDetails`,
`onClear` y `mapProps` tipado adaptan el selector sin una copia específica de la aplicación.
La longitud se ajusta en el antimeridiano; la latitud se valida en [-90,90]. El
límite de la cámara Mercator nunca altera la coordenada geográfica almacenada.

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

**La geocodificación inversa es tarea de la aplicación host.** El selector recibe
`geocodeResult` y `geocodeLoading` y los renderiza; no sabe a qué
backend consultar, y deliberadamente es así — de lo contrario, el componente arrastraría una
dependencia hacia el cliente RPC de una aplicación concreta.

<PrismExample example="map" deferred="true" hydrate="visible" locale="es" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` dibuja sus puntos en una sola capa de círculos de MapLibre. Habilita
`showLabels` para añadir una capa de símbolos para los nombres. Ambas capas usan la misma fuente GeoJSON.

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

El host proporciona una función proveedora, normalmente una llamada a Netron. El componente
no tiene conocimiento de autenticación, credenciales de proveedor ni servicios públicos.
El modo predeterminado `mode="submit"` realiza una solicitud únicamente tras el envío explícito;
`mode="autocomplete"` habilita la búsqueda con debounce cuando el proveedor lo permite.
Una nueva entrada cancela la solicitud anterior, y las respuestas obsoletas no pueden reemplazar los
resultados actuales. Se preserva el orden de clasificación del proveedor; las coordenadas no válidas se rechazan.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Cada resultado tiene `id`, `label` y `point: { lng, lat }`. Los tipos de resultado genéricos
conservan los metadatos del proveedor. `labels`, `minLength`, `limit`, `debounceMs` y
`disabled` configuran el control. Fallo, resultado vacío y carga son estados distintos.
El host debe propagar las cancelaciones a su transporte cuando sea compatible.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="es" />

## Relacionado {#related}

- [Catálogo de componentes](./components.md) — el resto del conjunto de widgets.
- [Tema](./theme.md) — la paleta que leen estos componentes.
