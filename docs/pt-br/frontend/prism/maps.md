---
sidebar_position: 8
id: "pt-br/frontend/prism/maps"
slug: "/pt-br/docs/frontend/prism/maps"
title: "Mapas"
description: "Mapas MapLibre auto-hospedados, marcadores, um seletor de ponto e uma camada de cobertura."
locale: "pt-br"
canonicalId: "frontend/prism/maps"
canonicalSha256: "b083d6f98fb58616"
---

# Mapas {#maps}

O Prism oferece componentes de mapa reutilizáveis construídos sobre `react-map-gl/maplibre`. Eles herdam
o tema do Prism e foram criados para uma plataforma cujos tiles são próprios —
o Prism não faz requisições automáticas a provedores públicos. O host é responsável
por cada URL referenciada por seus estilos, fontes e origens de tiles.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## A origem dos tiles é sua {#the-tile-source-is-yours}

`<Map>` nunca faz fallback para um provedor de tiles hospedado. Um estilo deve vir de uma
dentre três origens, em ordem de precedência:

1. `styleUrl` aceita a URL de um estilo JSON ou uma `StyleSpecification` inline.
2. `styles={{ light, dark }}` fornece estilos completos para ambos os temas do Prism.
3. O host pode injetar `window.__MAP_STYLE_URL__` na inicialização.

Um estilo ausente exibe um alerta localizável. Um indicador de progresso acompanha o carregamento, e um aviso relata erros de origem.

Importar `@omnitron-dev/prism/components/map` não carrega `maplibre-gl` nem
`pmtiles` no momento da importação. Montar um `<Map>` configurado carrega dinamicamente
`maplibre-gl` e `pmtiles` uma única vez e registra `pmtiles://` antes de ler seu
estilo. Referencie seu próprio arquivo PMTiles servido via HTTP a partir de uma origem vetorial ou raster
no estilo. Se você fornecer uma prop `mapLib` personalizada, registre quaisquer protocolos
necessários nessa engine antes de montar o componente.

## `<Map>` {#map}

| Prop | Tipo | Padrão | Efeito |
| ---- | ---- | ------ | ------ |
| `styleUrl` | `string \| StyleSpecification` | configuração do host, depois alerta | Estilo de vector tiles |
| `viewport` | `Partial<MapViewport>` | — | Câmera controlada; combine com `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | mundo, zoom 1 | Padrões quando não controlado |
| `onViewportChange` | `(next: MapViewport) => void` | — | A cada arraste, zoom e rotação |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Clique no canvas |
| `showNavigation` | `boolean` | `true` | Controle de zoom + bússola |
| `showScale` | `boolean` | `true` | Controle de escala |
| `showAttribution` | `boolean` | `true` | Controle de atribuição |
| `style` | `CSSProperties` | 400 px de altura | **Passe `height` aqui** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Estilos específicos por tema |
| `messages` | `Partial<MapMessages>` | Inglês | Rótulos e textos de status localizados |

O contêiner tem 400 px de altura a menos que você especifique o contrário, e a altura deve ser passada em
`style` em vez de em uma prop própria.

## `<MapMarker>` {#mapmarker}

Um pino em uma coordenada, estilizado pelo tema por padrão e totalmente substituível.

| Prop | Tipo | Efeito |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Posição |
| `color` | `string` | Preenchimento; o padrão é a cor primária do tema |
| `children` | `ReactNode` | DOM personalizado em vez do pino padrão |
| `popup` | `ReactNode` | Corpo do popup, aberto ao clicar |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Padrão `bottom`, de modo que a ponta do pino fique sobre a coordenada |
| `interactive` | `boolean` | Padrão `true`. Defina como `false` para rótulos decorativos: aplica `pointer-events: none` e `inert` no host do marcador do MapLibre para que cliques atravessem o elemento, remove a subárvore da ordem de tabulação e da árvore de acessibilidade, fecha qualquer popup aberto e desativa `onClick` |
| `onClick` | `() => void` | Handler de clique |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="pt-br" />

## `<MapPointPicker>` {#mappointpicker}

Seleção controlada de coordenadas por clique no mapa, arraste do marcador ou pela ação acessível por teclado
"Selecionar centro do mapa". `labels` localiza todos os rótulos do seletor. `selectionZoom`
(padrão 10) controla o foco após selecionar um ponto. `readOnly`, `showDetails`,
`onClear` e `mapProps` tipado adaptam o seletor sem precisar de uma cópia específica da aplicação.
A longitude dá a volta no antimeridiano; a latitude é validada em [-90,90]. O
limite da câmera de Mercator nunca altera a coordenada geográfica armazenada. Nas projeções
`globe` e `vertical-perspective`, cliques ou arrastes de marcador fora
do globo visível (céu) são rejeitados — arrastes inválidos preservam o deslocamento do clique inicial e
revertem para o `value` anterior (usando `map.isPointOnSurface` quando disponível ou
verificações de reprojeção em pixels CSS).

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

**A geocodificação reversa é responsabilidade da aplicação host.** O seletor recebe
`geocodeResult` e `geocodeLoading` e os renderiza; ele não sabe a qual
backend consultar, e isso é proposital — caso contrário, o componente carregaria uma
dependência do cliente RPC de uma única aplicação.

<PrismExample example="map" deferred="true" hydrate="visible" locale="pt-br" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` desenha seus pontos em uma única camada de círculos do MapLibre. Habilite
`showLabels` para adicionar uma camada de símbolos para os nomes. Ambas as camadas usam a mesma origem GeoJSON.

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

A paleta padrão cobre `active`, `pending`, `expired`, `disabled` e `retired`.
Use `colorByStatus` para adicionar ou sobrescrever cores. `radius` tem padrão de 6 pixels em todos os níveis de zoom.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="pt-br" />

## `<MapPlaceSearch>` {#mapplacesearch}

O host fornece uma função de provedor, normalmente uma chamada Netron. O componente
não tem conhecimento sobre autenticação, credenciais do provedor ou serviços públicos.
O padrão `mode="submit"` executa uma requisição somente após o envio explícito;
`mode="autocomplete"` ativa a busca com debounce quando o provedor permite.
Uma nova entrada cancela a requisição anterior, e respostas antigas não podem substituir os
resultados atuais. A ordenação do provedor é preservada; coordenadas inválidas são rejeitadas.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Cada resultado tem `id`, `label` e `point: { lng, lat }`. Tipos de resultado genéricos
preservam os metadados do provedor. `labels`, `minLength`, `limit`, `debounceMs` e
`disabled` configuram o controle. Passe `searchKey` para delimitar buscas pendentes
entre mudanças de provedor ou contexto (alterar `searchKey` cancela requisições em andamento
e limpa as sugestões mantendo o texto digitado; uma nova referência da função `search`
por si só não cancela nem reinicia o debounce). Use `inputValue`
e `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) para um
rascunho controlado, e `onClearSelection(place)` para observar limpezas explícitas
(botão Limpar ou Escape com a lista fechada — nunca em edições do rascunho, fechamento da lista
ou alterações de `searchKey`). O autocompletar pausa durante a composição de IME e é interrompido ao
perder o foco, limpando sugestões pendentes para que respostas antigas não reapareçam mesmo ao
retornar ao mesmo provedor e texto de consulta. Falha, resultado vazio e carregamento
são estados distintos. O host deve propagar cancelamentos para seu transporte quando houver suporte.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="pt-br" />

## Posicionamento de rótulos no mapa (`placeMapLabels` e `placeMapLabelsOnMap`) {#map-label-placement}

Para posicionar rótulos de mapa ordenados por prioridade em pixels CSS sem que se sobreponham
entre si ou aos controles do MapLibre, importe `placeMapLabels` e `placeMapLabelsOnMap`
(além de `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`,
`MapLabelPlacement`, `MapLabelRect`) de `@omnitron-dev/prism/components/map`
(ou `@omnitron-dev/prism/components`):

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

## Camadas MapLibre personalizadas e auxiliares de coordenadas {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` também reexporta `useMap`, `MapSource`,
`MapLayer` e `MapPopup` para construir sobreposições GeoJSON/vetoriais personalizadas dentro de
`<Map>`, além dos auxiliares de validação de coordenadas `isMapPoint(value)` e
`normalizeMapPoint(point)`.

## Relacionados {#related}

- [Catálogo de componentes](./components.md) — o restante do conjunto de widgets.
- [Tema](./theme.md) — a paleta que esses componentes utilizam.
