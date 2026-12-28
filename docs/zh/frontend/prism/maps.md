---
sidebar_position: 8
id: "zh/frontend/prism/maps"
slug: "/zh/docs/frontend/prism/maps"
title: "地图"
description: "自托管 MapLibre 地图、标记、坐标点选择器与覆盖图层。"
locale: "zh"
canonicalId: "frontend/prism/maps"
canonicalSha256: "18e965034d03084b"
---

# 地图 {#maps}

Prism 提供了基于 `react-map-gl/maplibre` 构建的可复用地图组件。它们会自动继承
Prism 主题，并且专为使用自有瓦片的平台而设计——Prism 不会向公共服务商发起任何自动请求。
宿主应用需对样式、字体及瓦片源中引用的每一个 URL 负责。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## 瓦片源由你掌控 {#the-tile-source-is-yours}

`<Map>` 绝不会回退到托管的瓦片服务商。样式必须来自以下三种来源之一，按优先级排序：

1. `styleUrl` 接受样式 JSON 的 URL 或内联 `StyleSpecification`。
2. `styles={{ light, dark }}` 为两种 Prism 主题提供完整的样式。
3. 宿主可以在启动时注入 `window.__MAP_STYLE_URL__`。

缺少样式时会显示可本地化的告警提示。加载过程中会显示进度指示器，源错误则会以警告形式报告。

地图入口会在创建地图之前注册 `pmtiles://` 协议。你可以在样式的矢量或栅格源中引用自己通过 HTTP 提供的 PMTiles 归档文件。

## `<Map>` {#map}

| 属性 | 类型 | 默认值 | 作用 |
| ---- | ---- | ------ | ---- |
| `styleUrl` | `string \| StyleSpecification` | 宿主配置，未配置则显示告警 | 矢量瓦片样式 |
| `viewport` | `Partial<MapViewport>` | — | 受控视角；需配合 `onViewportChange` 使用 |
| `initialViewport` | `Partial<MapViewport>` | 全球范围，缩放级别 1 | 非受控模式下的默认值 |
| `onViewportChange` | `(next: MapViewport) => void` | — | 每次拖拽、缩放和旋转时触发 |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | 点击画布时触发 |
| `showNavigation` | `boolean` | `true` | 缩放与指南针控件 |
| `showScale` | `boolean` | `true` | 比例尺控件 |
| `showAttribution` | `boolean` | `true` | 版权归属控件 |
| `style` | `CSSProperties` | 高度 400 px | **在此传入 `height`** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | 特定主题的样式 |
| `messages` | `Partial<MapMessages>` | 英文 | 本地化标签与状态文本 |

除非另有指定，容器默认高度为 400 px；高度通过 `style` 传入，而非单独的属性。

## `<MapMarker>` {#mapmarker}

位于指定坐标处的图钉标记，默认应用当前主题样式，也可整体自定义替换。

| 属性 | 类型 | 作用 |
| ---- | ---- | ---- |
| `longitude` / `latitude` | `number` | 位置坐标 |
| `color` | `string` | 填充颜色；默认使用主题主色 |
| `children` | `ReactNode` | 用于替换默认图钉的自定义 DOM |
| `popup` | `ReactNode` | 点击时打开的弹窗内容 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | 默认为 `bottom`，使图钉尖端落在坐标位置上 |
| `onClick` | `() => void` | 点击透传处理函数 |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="zh" />

## `<MapPointPicker>` {#mappointpicker}

支持通过点击地图、拖拽标记或键盘可访问的“选择地图中心”操作来进行受控坐标选择。
`labels` 可用于本地化选择器中的每一个标签。`selectionZoom`（默认 10）控制选点后的缩放聚焦级别。
通过 `readOnly`、`showDetails`、`onClear` 以及带类型约束的 `mapProps`，无需为特定应用复制组件即可灵活适配。
经度会在国际日期变更线处自动环绕；纬度则校验并限制在 [-90,90] 范围内。
墨卡托投影视角的限制绝不会改动所存储的地理坐标。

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

**逆地理编码由宿主应用负责。** 该选择器接收 `geocodeResult` 与 `geocodeLoading` 并负责渲染；
它并不知晓应当请求哪个后端，而且这是有意为之——否则组件将不得不依赖某个特定应用的 RPC 客户端。

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` 在单个 MapLibre 圆形图层中绘制点位。启用 `showLabels` 可添加用于显示名称的符号图层。
两个图层共用同一个 GeoJSON 数据源。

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

默认调色板覆盖了 `active`、`pending`、`expired`、`disabled` 和 `retired`。
使用 `colorByStatus` 可以新增或覆盖状态颜色。`radius` 在所有缩放级别下默认均为 6 像素。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="zh" />

## `<MapPlaceSearch>` {#mapplacesearch}

宿主需提供一个查询函数（通常为 Netron 调用）。该组件对身份认证、服务商凭据或公共服务一无所知。
默认的 `mode="submit"` 仅在显式提交后发起请求；当服务商允许时，可通过 `mode="autocomplete"` 启用防抖自动搜索。
新的输入会中止上一次请求，且过期的响应不会覆盖当前结果。结果将保留服务商的原始排序，无效坐标会被拒绝。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

每条结果均包含 `id`、`label` 和 `point: { lng, lat }`。泛型结果类型可保留服务商返回的元数据。
`labels`、`minLength`、`limit`、`debounceMs` 和 `disabled` 用于配置该控件。
请求失败、空结果与加载中状态相互独立。当传输层支持时，宿主应将中止信号传递至底层请求。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="zh" />

## 自定义 MapLibre 图层与坐标辅助函数 {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` 还重新导出了 `useMap`、`MapSource`、`MapLayer` 和 `MapPopup`，
用于在 `<Map>` 内部构建自定义的 GeoJSON 或矢量叠加层，同时提供坐标校验辅助函数 `isMapPoint(value)` 和 `normalizeMapPoint(point)`。

## 相关文档 {#related}

- [组件目录](./components.md) — 组件库中的其余微件。
- [主题](./theme.md) — 这些组件所读取的调色板配置。
