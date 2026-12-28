---
sidebar_position: 8
id: "pt-br/frontend/prism/maps"
slug: "/pt-br/docs/frontend/prism/maps"
title: "Mapas"
description: "Mapas MapLibre auto-hospedados, marcadores, um seletor de ponto e uma camada de cobertura."
locale: "pt-br"
canonicalId: "frontend/prism/maps"
canonicalSha256: "18e965034d03084b"
---

# Mapas {#maps}

O Prism inclui componentes de mapa reutilizáveis construídos sobre `react-map-gl/maplibre`. Eles adotam o tema do Prism e foram escritos para uma plataforma cujos tiles são próprios — o Prism não faz nenhuma requisição automática a provedores públicos. O host é responsável por cada URL referenciada por seus estilos, fontes e fontes de tiles.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## A fonte de tiles é sua {#the-tile-source-is-yours}

`<Map>` nunca recorre a um provedor de tiles hospedado. Um estilo deve vir de uma destas três fontes, em ordem de precedência:

1. `styleUrl` aceita uma URL de JSON de estilo ou uma `StyleSpecification` inline.
2. `styles={{ light, dark }}` fornece estilos completos para ambos os temas do Prism.
3. O host pode injetar `window.__MAP_STYLE_URL__` na inicialização.

Um estilo ausente exibe um alerta localizável. Um indicador de progresso acompanha o carregamento, e um aviso reporta erros de fonte.

A entrada do mapa registra `pmtiles://` antes de criar um mapa. Referencie seu próprio arquivo PMTiles servido via HTTP a partir de uma fonte vetorial ou raster no estilo.

## `<Map>` {#map}

| Prop | Tipo | Padrão | Efeito |
| ---- | ---- | ------ | ------ |
| `styleUrl` | `string \| StyleSpecification` | configuração do host, depois alerta | Estilo de tiles vetoriais |
| `viewport` | `Partial<MapViewport>` | — | Câmera controlada; combine com `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | mundo, zoom 1 | Padrões quando não controlado |
| `onViewportChange` | `(next: MapViewport) => void` | — | Todo arraste, zoom e rotação |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Clique no canvas |
| `showNavigation` | `boolean` | `true` | Controle de zoom + bússola |
| `showScale` | `boolean` | `true` | Controle de escala |
| `showAttribution` | `boolean` | `true` | Controle de atribuição |
| `style` | `CSSProperties` | 400 px de altura | **Passe `height` aqui** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Estilos específicos por tema |
| `messages` | `Partial<MapMessages>` | Inglês | Textos localizados de rótulos e status |

O contêiner tem 400 px de altura a menos que você defina o contrário, e a altura vai em `style` em vez de em uma prop própria.

## `<MapMarker>` {#mapmarker}

Um pino em uma coordenada, estilizado pelo tema por padrão e totalmente substituível.

| Prop | Tipo | Efeito |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Posição |
| `color` | `string` | Preenchimento; o padrão é a cor primária do tema |
| `children` | `ReactNode` | DOM personalizado em vez do pino padrão |
| `popup` | `ReactNode` | Corpo do popup, aberto ao clicar |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Padrão `bottom`, para que a ponta do pino fique sobre a coordenada |
| `onClick` | `() => void` | Manipulador de clique |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="pt-br" />

## `<MapPointPicker>` {#mappointpicker}

Seleção controlada de coordenadas por clique no mapa, arraste do marcador ou pela ação acessível via teclado "Select map centre". `labels` localiza cada rótulo do seletor. `selectionZoom` (padrão 10) controla o foco após selecionar um ponto. `readOnly`, `showDetails`, `onClear` e `mapProps` tipado adaptam o seletor sem exigir uma cópia específica da aplicação. A longitude dá a volta no antimeridiano; a latitude é validada em [-90,90]. O limite da câmera Mercator nunca altera a coordenada geográfica armazenada.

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

**A geocodificação reversa é responsabilidade da aplicação host.** O seletor recebe `geocodeResult` e `geocodeLoading` e os renderiza; ele não sabe a qual backend consultar, e isso é intencional — caso contrário, o componente carregaria uma dependência do cliente RPC de uma aplicação específica.

<PrismExample example="map" deferred="true" hydrate="visible" locale="pt-br" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` desenha seus pontos em uma única camada de círculos do MapLibre. Habilite `showLabels` para adicionar uma camada de símbolos para os nomes. Ambas as camadas usam a mesma fonte GeoJSON.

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

A paleta padrão cobre `active`, `pending`, `expired`, `disabled` e `retired`. Use `colorByStatus` para adicionar ou sobrescrever cores. `radius` tem padrão de 6 pixels em todos os níveis de zoom.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="pt-br" />

## `<MapPlaceSearch>` {#mapplacesearch}

O host fornece uma função provedora, normalmente uma chamada Netron. O componente não tem conhecimento de autenticação, credenciais do provedor ou serviços públicos. O padrão `mode="submit"` realiza uma requisição apenas após envio explícito; `mode="autocomplete"` ativa a busca com debounce quando o provedor permite. Uma nova entrada aborta a requisição anterior, e respostas obsoletas não podem substituir os resultados atuais. A ordenação do provedor é preservada; coordenadas inválidas são rejeitadas.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Cada resultado tem `id`, `label` e `point: { lng, lat }`. Tipos genéricos de resultado preservam os metadados do provedor. `labels`, `minLength`, `limit`, `debounceMs` e `disabled` configuram o controle. Falha, resultado vazio e carregamento são estados distintos. O host deve propagar cancelamentos (aborts) para seu transporte quando houver suporte.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="pt-br" />

## Camadas MapLibre personalizadas e auxiliares de coordenadas {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` também reexporta `useMap`, `MapSource`, `MapLayer` e `MapPopup` para construir sobreposições GeoJSON/vetoriais personalizadas dentro de `<Map>`, juntamente com os auxiliares de validação de coordenadas `isMapPoint(value)` e `normalizeMapPoint(point)`.

## Relacionados {#related}

- [Catálogo de componentes](./components.md) — o restante do conjunto de widgets.
- [Tema](./theme.md) — a paleta que estes componentes utilizam.
