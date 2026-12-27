---
sidebar_position: 8
id: "zh/frontend/prism/maps"
slug: "/zh/docs/frontend/prism/maps"
title: "地图"
description: "自托管的 MapLibre 地图、标记、坐标点选择器与覆盖范围图层。"
locale: "zh"
canonicalId: "frontend/prism/maps"
canonicalSha256: "d0820911bd847a58"
---

# 地图 {#maps}

Prism 提供基于 `react-map-gl/maplibre` 构建的可复用地图组件。它们会自动适配 Prism 主题，专为使用自有瓦片服务的平台而设计——Prism 不会自动向公共服务商发起任何请求。宿主应用需自行负责其样式、字体和瓦片数据源中所引用的全部 URL。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## 瓦片数据源由你掌控 {#the-tile-source-is-yours}

`<Map>` 绝不会回退到第三方托管的瓦片服务商。样式必须来自以下三个来源之一，按优先级从高到低依次为：

1. `styleUrl` 接受样式 JSON URL 或内联 `StyleSpecification`。
2. `styles={{ light, dark }}` 为 Prism 的两种主题分别提供完整样式。
3. 宿主应用可在启动时注入 `window.__MAP_STYLE_URL__`。

缺少样式时会显示可本地化的提示信息。加载过程中会显示进度指示器，数据源出错时则会显示警告。

地图入口会在创建地图前注册 `pmtiles://` 协议。你可以在样式的矢量或栅格数据源中引用通过 HTTP 提供的自有 PMTiles 归档文件。

## `<Map>` {#map}

| 属性 | 类型 | 默认值 | 作用 |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | 宿主配置，其次为告警提示 | 矢量瓦片样式 |
| `viewport` | `Partial<MapViewport>` | — | 受控视角；需配合 `onViewportChange` 使用 |
| `initialViewport` | `Partial<MapViewport>` | 全球范围，缩放级别 1 | 非受控模式下的默认视角 |
| `onViewportChange` | `(next: MapViewport) => void` | — | 每次拖拽、缩放和旋转时触发 |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | 点击画布时触发 |
| `showNavigation` | `boolean` | `true` | 缩放与指南针控件 |
| `showScale` | `boolean` | `true` | 比例尺控件 |
| `showAttribution` | `boolean` | `true` | 版权归属控件 |
| `style` | `CSSProperties` | 高度 400 px | **在此处传入 `height`** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | 按主题区分的样式 |
| `messages` | `Partial<MapMessages>` | 英文 | 本地化标签与状态文本 |

除非另有指定，否则容器高度默认为 400 px；高度应通过 `style` 传入，而不是作为单独的 prop。

## `<MapMarker>` {#mapmarker}

用于在指定坐标处显示图钉标记，默认适配当前主题，也可整体替换。

| 属性 | 类型 | 作用 |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | 位置坐标 |
| `color` | `string` | 填充色；默认为主题主色 |
| `children` | `ReactNode` | 自定义 DOM，用于替代默认图钉 |
| `popup` | `ReactNode` | 点击时打开的弹窗内容 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | 默认为 `bottom`，使图钉尖端正好落在坐标点上 |
| `onClick` | `() => void` | 点击穿透处理函数 |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="zh" />

## `<MapPointPicker>` {#mappointpicker}

通过点击地图、拖拽标记或可通过键盘访问的“选择地图中心”操作，实现受控的坐标点选择。`labels` 用于本地化选择器中的所有标签。`selectionZoom`（默认为 10）控制选点后的聚焦缩放级别。`readOnly`、`showDetails`、`onClear` 以及强类型的 `mapProps` 可在不复制组件代码的情况下按需适配选择器。经度会在对跖子午线处自动折返；纬度会校验在 [-90,90] 范围内。墨卡托相机边界限制绝不会修改已存储的地理坐标。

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

**逆地理编码由宿主应用负责。** 该选择器接收 `geocodeResult` 和 `geocodeLoading` 并进行渲染；它故意不感知应向哪个后端发起请求，否则组件就会绑定到某个特定应用的 RPC 客户端。

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` 在单个 MapLibre 圆点（circle）图层中绘制其点位。启用 `showLabels` 可添加用于显示名称的符号（symbol）图层。这两个图层共享同一个 GeoJSON 数据源。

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

默认调色板涵盖 `active`、`pending`、`expired`、`disabled` 和 `retired` 五种状态。可使用 `colorByStatus` 新增或覆盖颜色。`radius` 在所有缩放级别下默认均为 6 像素。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="zh" />

## `<MapPlaceSearch>` {#mapplacesearch}

宿主应用需提供一个数据提供函数，通常是一个 Netron 调用。该组件不感知身份认证、服务商凭据或公共服务。默认的 `mode="submit"` 仅在显式提交后才发起请求；当服务商允许时，可通过 `mode="autocomplete"` 启用防抖自动搜索。新的输入会中止上一次请求，过期的响应不会覆盖当前结果。结果会保留服务商的排序，并拒绝无效坐标。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

每条结果均包含 `id`、`label` 和 `point: { lng, lat }`。泛型结果类型可保留服务商元数据。可通过 `labels`、`minLength`、`limit`、`debounceMs` 和 `disabled` 配置该控件。请求失败、空结果与加载中状态相互独立。在传输层支持的情况下，宿主应用应将中止信号传递给底层传输。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="zh" />

## 相关内容 {#related}

- [组件目录](./components.md) —— 其余 UI 组件集。
- [主题](./theme.md) —— 这些组件所读取的调色板。
