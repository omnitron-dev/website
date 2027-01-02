---
sidebar_position: 8
id: "zh/frontend/prism/maps"
slug: "/zh/docs/frontend/prism/maps"
title: "地图"
description: "自托管 MapLibre 地图、标记、点位选择器及覆盖图层。"
locale: "zh"
canonicalId: "frontend/prism/maps"
canonicalSha256: "407f88ac3acaf524"
---

# 地图 {#maps}

Prism 提供了基于 `react-map-gl/maplibre` 构建的可复用地图组件。它们会自动适配 Prism 主题，专为使用自有瓦片数据的平台设计——Prism 不会向公共服务提供商发起任何自动请求。宿主应用负责其样式、字体和瓦片源所引用的全部 URL。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## 瓦片源由您掌控 {#the-tile-source-is-yours}

`<Map>` 绝不会回退到第三方托管的瓦片提供商。样式必须来自以下三种来源之一，按优先级顺序排列：

1. `styleUrl` 接受样式 JSON URL 或内联的 `StyleSpecification`。
2. `styles={{ light, dark }}` 为 Prism 的两种主题提供完整的样式。
3. 宿主可在启动时注入 `window.__MAP_STYLE_URL__`。

缺少样式时会显示可本地化的提示信息。进度指示器用于跟踪加载状态，警告信息则会报告数据源错误。

导入 `@omnitron-dev/prism/components/map` 时不会在导入阶段引入 `maplibre-gl` 或 `pmtiles`。挂载配置好的 `<Map>` 时，才会动态加载一次 `maplibre-gl` 和 `pmtiles`，并在读取样式前注册 `pmtiles://` 协议。可在样式的矢量或栅格数据源中引用您自己通过 HTTP 提供的 PMTiles 归档文件。如果您传入了自定义的 `mapLib` prop，请在挂载前于该引擎上注册所有所需协议。

## `<Map>` {#map}

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------ | ---- |
| `styleUrl` | `string \| StyleSpecification` | 宿主配置，否则显示提示 | 矢量瓦片样式 |
| `viewport` | `Partial<MapViewport>` | — | 受控视角；需配合 `onViewportChange` 使用 |
| `initialViewport` | `Partial<MapViewport>` | 全球范围，缩放级别 1 | 非受控模式下的初始默认值 |
| `onViewportChange` | `(next: MapViewport) => void` | — | 每次拖动、缩放和旋转时触发 |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | 点击画布时触发 |
| `showNavigation` | `boolean` | `true` | 缩放与指南针控件 |
| `showScale` | `boolean` | `true` | 比例尺控件 |
| `showAttribution` | `boolean` | `true` | 版权归属控件 |
| `style` | `CSSProperties` | 400 px 高度 | **请在此传入 `height`** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | 按主题区分的样式 |
| `messages` | `Partial<MapMessages>` | 英文 | 本地化标签与状态文本 |

除非另行指定，否则容器高度默认为 400 px，高度应通过 `style` 传入，而非使用单独的 prop。

## `<MapMarker>` {#mapmarker}

位于指定坐标处的图钉标记，默认跟随主题样式，且支持整体替换。

| 属性 | 类型 | 说明 |
| ---- | ---- | ---- |
| `longitude` / `latitude` | `number` | 坐标位置 |
| `color` | `string` | 填充颜色；默认使用主题主色 |
| `children` | `ReactNode` | 自定义 DOM，替代默认图钉 |
| `popup` | `ReactNode` | 弹窗内容，点击时打开 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | 默认为 `bottom`，使图钉尖端正好落在坐标点上 |
| `interactive` | `boolean` | 默认为 `true`。设为 `false` 可用于装饰性标签：会在 MapLibre 标记宿主元素上应用 `pointer-events: none` 和 `inert`，使点击穿透、将其子树从 Tab 键序和无障碍树中移除、关闭所有已打开的弹窗并禁用 `onClick` |
| `onClick` | `() => void` | 点击透传处理函数 |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="zh" />

## `<MapPointPicker>` {#mappointpicker}

支持通过点击地图、拖动标记或支持键盘无障碍操作的“选择地图中心”动作来实现受控坐标选择。`labels` 可本地化选择器的每一项标签。`selectionZoom`（默认为 10）控制选点后的聚焦缩放级别。`readOnly`、`showDetails`、`onClear` 以及带类型的 `mapProps` 无需为特定应用复制组件即可完成适配。经度会在国际日期变更线处自动折返；纬度会校验并限制在 [-90,90] 范围内。墨卡托（Mercator）相机视角限制绝不会改变已存储的地理坐标。在 `globe` 和 `vertical-perspective` 投影下，超出可见地球范围（天空区域）的点击或标记拖动将被拒绝——无效拖动会保留抓取偏移量并回退到先前的 `value`（在可用时使用 `map.isPointOnSurface`，或通过 CSS 像素重投影检查判断）。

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

**反向地理编码由宿主应用负责。** 选择器接收 `geocodeResult` 和 `geocodeLoading` 并进行渲染；它特意不感知应请求哪个后端——否则该组件就会与特定应用的 RPC 客户端产生耦合依赖。

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` 在单个 MapLibre 圆点图层（circle layer）中绘制所有点位。启用 `showLabels` 可添加用于显示名称的符号图层（symbol layer）。两个图层共享同一个 GeoJSON 数据源。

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

默认调色板涵盖 `active`、`pending`、`expired`、`disabled` 和 `retired`。使用 `colorByStatus` 可添加或覆盖状态颜色。`radius` 在所有缩放级别下均默认为 6 像素。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="zh" />

## `<MapPlaceSearch>` {#mapplacesearch}

宿主应用需提供一个数据提供方函数，通常是一个 Netron 调用。该组件对身份认证、服务凭证或公共服务一无所知。默认的 `mode="submit"` 仅在显式提交后才发起请求；当提供方允许时，可使用 `mode="autocomplete"` 开启防抖自动搜索。新的输入会中止先前的请求，过期响应不会替换当前结果。结果保留提供方的排序，无效坐标将被拒绝。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

每条结果均包含 `id`、`label` 和 `point: { lng, lat }`。泛型结果类型可保留提供方的元数据。`labels`、`minLength`、`limit`、`debounceMs` 和 `disabled` 用于配置该控件。传入 `searchKey` 可在提供方或上下文变更时限定待处理搜索的作用域（变更 `searchKey` 会取消正在进行的请求并清空候选建议，同时保留草稿文本；仅变更 `search` 函数引用不会取消或重启防抖）。使用 `inputValue` 和 `onInputChange(value, reason)`（`'input' | 'clear' | 'selectOption'`）可控制输入草稿，使用 `onClearSelection(place)` 可监听显式清除操作（点击清除按钮或在列表关闭时按 Escape 键——绝不会在草稿编辑、关闭列表或 `searchKey` 变更时触发）。自动补全会在输入法（IME）组字期间暂停，并在失去焦点时停止，同时清空待处理建议，从而确保即使回到相同的提供方和查询文本，过期响应也不会再次出现。请求失败、空结果与加载中三种状态彼此明确区分。在传输层支持时，宿主应将中止信号向下传播。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="zh" />

## 地图标签布局（`placeMapLabels` 与 `placeMapLabelsOnMap`） {#map-label-placement}

要按优先级顺序以 CSS 像素定位地图标签，并避免标签之间或与 MapLibre 控件发生重叠，可从 `@omnitron-dev/prism/components/map`（或 `@omnitron-dev/prism/components`）导入 `placeMapLabels` 和 `placeMapLabelsOnMap`（以及 `MapLabelCandidate`、`MapLabelLayout`、`MapLabelOptions`、`MapLabelPlacement`、`MapLabelRect`）：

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

## 自定义 MapLibre 图层与坐标辅助函数 {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` 还重新导出了 `useMap`、`MapSource`、`MapLayer` 和 `MapPopup`，用于在 `<Map>` 内构建自定义 GeoJSON/矢量叠加层，同时提供了坐标校验辅助函数 `isMapPoint(value)` 和 `normalizeMapPoint(lng, lat)`。

## 相关内容 {#related}

- [组件目录](./components.md) —— 其余组件集合。
- [主题](./theme.md) —— 这些组件所读取的调色板配置。
