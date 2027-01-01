---
sidebar_position: 8
id: "zh/frontend/prism/maps"
slug: "/zh/docs/frontend/prism/maps"
title: "地图"
description: "自托管的 MapLibre 地图、标记、坐标点选择器与覆盖范围图层。"
locale: "zh"
canonicalId: "frontend/prism/maps"
canonicalSha256: "b083d6f98fb58616"
---

# 地图 {#maps}

Prism 提供了基于 `react-map-gl/maplibre` 构建的可复用地图组件。它们会自动继承 Prism 主题，并专为使用自有瓦片的平台而编写——Prism 不会向公共服务商发出任何自动请求。宿主应用需负责其样式、字体及瓦片源所引用的全部 URL。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## 瓦片源由你掌控 {#the-tile-source-is-yours}

`<Map>` 绝不会回退到任何托管的瓦片服务商。样式必须来自以下三个来源之一，按优先级顺序排列：

1. `styleUrl` 接受样式 JSON URL 或内联 `StyleSpecification`。
2. `styles={{ light, dark }}` 为 Prism 的两种主题提供完整的样式。
3. 宿主应用可在启动时注入 `window.__MAP_STYLE_URL__`。

缺少样式时会显示可本地化的提示警告。加载过程会显示进度指示器，并在出现数据源错误时报告警告。

导入 `@omnitron-dev/prism/components/map` 在导入阶段不会拉取 `maplibre-gl` 或 `pmtiles`。仅当挂载已配置的 `<Map>` 时，才会动态加载一次 `maplibre-gl` 和 `pmtiles`，并在读取样式前注册 `pmtiles://` 协议。你可以在样式中的矢量或栅格数据源里引用自行通过 HTTP 提供的 PMTiles 归档文件。如果传入了自定义的 `mapLib` 属性，请在挂载前先在该引擎上注册所需的协议。

## `<Map>` {#map}

| 属性 | 类型 | 默认值 | 作用 |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | 宿主配置，若无则提示警告 | 矢量瓦片样式 |
| `viewport` | `Partial<MapViewport>` | — | 受控视角；需配合 `onViewportChange` 使用 |
| `initialViewport` | `Partial<MapViewport>` | 世界范围，缩放级别 1 | 非受控模式下的默认值 |
| `onViewportChange` | `(next: MapViewport) => void` | — | 每次拖动、缩放与旋转时触发 |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | 点击画布时触发 |
| `showNavigation` | `boolean` | `true` | 缩放与指北针控件 |
| `showScale` | `boolean` | `true` | 比例尺控件 |
| `showAttribution` | `boolean` | `true` | 版权归属控件 |
| `style` | `CSSProperties` | 高度 400 px | **在此处传入 `height`** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | 特定主题的样式 |
| `messages` | `Partial<MapMessages>` | 英文 | 本地化标签与状态文本 |

除非另有指定，容器高度默认为 400 px；高度通过 `style` 传入，而非单独的 prop。

## `<MapMarker>` {#mapmarker}

位于指定坐标处的图钉，默认采用当前主题配色，且支持整体替换。

| 属性 | 类型 | 作用 |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | 位置坐标 |
| `color` | `string` | 填充色；默认为主题主色 |
| `children` | `ReactNode` | 用于替代默认图钉的自定义 DOM |
| `popup` | `ReactNode` | 弹窗内容，点击时打开 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | 默认为 `bottom`，使图钉尖端落在坐标点上 |
| `interactive` | `boolean` | 默认为 `true`。对于装饰性标签可设为 `false`：会在 MapLibre 标记宿主元素上应用 `pointer-events: none` 和 `inert`，使点击事件穿透，并将该子树从 Tab 键序和无障碍树中移除，同时关闭已打开的弹窗并禁用 `onClick` |
| `onClick` | `() => void` | 透传的点击事件处理函数 |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="zh" />

## `<MapPointPicker>` {#mappointpicker}

通过点击地图、拖动标记或支持键盘操作的“选择地图中心”动作进行受控坐标选择。`labels` 可用于本地化选择器中的每一个标签。`selectionZoom`（默认为 10）控制选点后的聚焦缩放级别。`readOnly`、`showDetails`、`onClear` 以及带类型定义的 `mapProps` 无需复制应用专属代码即可定制该选择器。经度会在国际日期变更线处回绕；纬度会校验在 [-90,90] 范围内。Mercator 相机限制绝不会改变已存储的地理坐标。在 `globe` 和 `vertical-perspective` 投影模式下，在可见球体之外（天空区域）进行的点击或标记拖动会被拒绝——无效拖动会保留抓取偏移量并还原至先前的 `value`（若支持 `map.isPointOnSurface` 则优先使用，否则通过 CSS 像素重投影检查判定）。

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

**逆地理编码是宿主应用的职责。** 该选择器接收 `geocodeResult` 和 `geocodeLoading` 并进行渲染；它并不知道该向哪个后端发起请求，这也是刻意为之的设计——否则该组件就会耦合某个特定应用的 RPC 客户端依赖。

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` 在单个 MapLibre 圆形图层中绘制点位。启用 `showLabels` 可额外添加一个用于显示名称的符号图层。两个图层共用同一个 GeoJSON 数据源。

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

默认调色板涵盖 `active`、`pending`、`expired`、`disabled` 和 `retired`。可使用 `colorByStatus` 新增或覆盖颜色。在任意缩放级别下，`radius` 默认均为 6 像素。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="zh" />

## `<MapPlaceSearch>` {#mapplacesearch}

宿主应用需提供一个数据提供方函数，通常是一次 Netron 调用。该组件对身份认证、服务商凭据或公共服务一无所知。默认的 `mode="submit"` 仅在显式提交后发起请求；在服务商允许的情况下，`mode="autocomplete"` 可启用防抖搜索。新的输入会中止上一次请求，且过期的响应不会替换当前结果。搜索结果会保留服务商的排序；无效坐标会被拒绝。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

每条结果均包含 `id`、`label` 和 `point: { lng, lat }`。泛型结果类型可保留服务商元数据。`labels`、`minLength`、`limit`、`debounceMs` 和 `disabled` 用于配置该控件。传入 `searchKey` 可在切换服务商或上下文时界定待处理搜索的作用域（更改 `searchKey` 会取消进行中的请求并清空建议列表，同时保留草稿文本；仅更改 `search` 函数引用本身不会取消或重启防抖）。使用 `inputValue` 和 `onInputChange(value, reason)`（`'input' | 'clear' | 'selectOption'`）实现受控草稿输入，使用 `onClearSelection(place)` 监听显式清除操作（点击清除按钮或在列表关闭时按 Escape 键——在编辑草稿、关闭列表或更改 `searchKey` 时绝不会触发）。在输入法（IME）组合输入期间自动补全会暂停，在失去焦点时停止，并清空待处理的建议项，从而即使切回同一服务商和查询文本，过期响应也不会重新出现。失败、空结果和加载中三种状态彼此独立区分。当底层传输层支持时，宿主应用应当将中止信号透传给传输层。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="zh" />

## 地图标签布局（`placeMapLabels` 与 `placeMapLabelsOnMap`） {#map-label-placement}

若要按优先级顺序以 CSS 像素为单位定位地图标签，且避免标签之间或与 MapLibre 控件发生重叠，可从 `@omnitron-dev/prism/components/map`（或 `@omnitron-dev/prism/components`）导入 `placeMapLabels` 和 `placeMapLabelsOnMap`（以及 `MapLabelCandidate`、`MapLabelLayout`、`MapLabelOptions`、`MapLabelPlacement`、`MapLabelRect`）：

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

## 自定义 MapLibre 图层与坐标辅助函数 {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` 还重新导出了 `useMap`、`MapSource`、`MapLayer` 和 `MapPopup`，用于在 `<Map>` 内构建自定义的 GeoJSON/矢量叠加层，同时提供坐标校验辅助函数 `isMapPoint(value)` 和 `normalizeMapPoint(point)`。

## 相关内容 {#related}

- [组件目录](./components.md) — 其余组件集合。
- [主题](./theme.md) — 这些组件读取的调色板配置。
