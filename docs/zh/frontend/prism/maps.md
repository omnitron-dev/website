---
sidebar_position: 8
id: "zh/frontend/prism/maps"
slug: "/zh/docs/frontend/prism/maps"
title: "地图"
description: "自托管 MapLibre 地图、标记点、选点器和覆盖层。"
locale: "zh"
canonicalId: "frontend/prism/maps"
canonicalSha256: "e49dc4814b6c8522"
---

# 地图 {#maps}

Prism 提供基于 `react-map-gl/maplibre` 构建的可复用地图组件。它们会自动适配 Prism 主题，并专为使用自有瓦片服务的平台而编写——Prism 不会自动向公共服务提供商发起任何请求。宿主应用需对其样式、字体和瓦片源所引用的每个 URL 负责。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## 自主控制瓦片源 {#the-tile-source-is-yours}

`<Map>` 绝不会回退到第三方托管的瓦片服务提供商。样式必须来自以下三个来源之一（按优先级排序）：

1. `styleUrl` 接受样式 JSON URL 或内联 `StyleSpecification`。
2. `styles={{ light, dark }}` 为两种 Prism 主题提供完整样式。
3. 宿主应用可在启动时注入 `window.__MAP_STYLE_URL__`。

缺少样式时会显示可本地化的提示信息。加载进度指示器会跟踪加载状态，并在数据源出错时报告警告。

导入 `@omnitron-dev/prism/components/map` 时不会在导入阶段引入 `maplibre-gl` 或 `pmtiles`。挂载配置好的 `<Map>` 时，组件会动态加载一次 `maplibre-gl` 和 `pmtiles`，并在读取样式前注册 `pmtiles://` 协议。你可以在样式中的矢量或栅格数据源里引用自己通过 HTTP 提供的 PMTiles 归档文件。如果传入了自定义的 `mapLib` 属性，请在挂载前先在该引擎上注册所需的协议。

## `<Map>` {#map}

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------ | ---- |
| `styleUrl` | `string \| StyleSpecification` | 宿主配置，否则显示提示 | 矢量瓦片样式 |
| `viewport` | `Partial<MapViewport>` | — | 受控视角；需配合 `onViewportChange` 使用 |
| `initialViewport` | `Partial<MapViewport>` | 全球视图，缩放级别 1 | 非受控模式下的默认值 |
| `onViewportChange` | `(next: MapViewport) => void` | — | 每次拖动、缩放和旋转时触发 |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | 点击画布时触发 |
| `showNavigation` | `boolean` | `true` | 缩放与指北针控件 |
| `showScale` | `boolean` | `true` | 比例尺控件 |
| `showAttribution` | `boolean` | `true` | 版权信息控件 |
| `style` | `CSSProperties` | 高度 400 px | **在此传入 `height`** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | 主题专属样式 |
| `messages` | `Partial<MapMessages>` | 英文 | 本地化标签与状态文本 |

除非另有指定，否则容器高度默认为 400 px；高度通过 `style` 传入，而非单独的 prop。

## `<MapMarker>` {#mapmarker}

位于指定坐标处的图钉标记，默认遵循主题样式，并支持完全自定义替换。

| 属性 | 类型 | 说明 |
| ---- | ---- | ---- |
| `longitude` / `latitude` | `number` | 坐标位置 |
| `color` | `string` | 填充色；默认使用主题主色 |
| `children` | `ReactNode` | 用于替代默认图钉的自定义 DOM |
| `popup` | `ReactNode` | 点击时打开的弹窗内容 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | 默认为 `bottom`，使图钉尖端落在坐标点上 |
| `interactive` | `boolean` | 默认为 `true`。对于纯装饰性标签可设为 `false`：会在 MapLibre 标记宿主元素上应用 `pointer-events: none` 和 `inert`，使点击穿透，并将子树从 Tab 键顺序和无障碍树中移除，同时关闭已打开的弹窗并禁用 `onClick` |
| `onClick` | `() => void` | 点击穿透处理函数 |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="zh" />

## `<MapPointPicker>` {#mappointpicker}

通过点击地图、拖动标记或支持键盘访问的“Select map centre（选择地图中心）”操作实现受控坐标选择。`labels` 用于本地化选点器的所有标签。`selectionZoom`（默认为 10）控制选点后的聚焦缩放级别。`readOnly`、`showDetails`、`onClear` 以及带类型约束的 `mapProps` 无需复制定制代码即可适配选点器。经度会在国际日期变更线处回绕；纬度校验范围为 [-90,90]。墨卡托相机的范围限制绝不会修改所存储的地理坐标。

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

**逆地理编码由宿主应用负责。** 选点器接收 `geocodeResult` 和 `geocodeLoading` 并将其渲染出来；它并不知道该向哪个后端发起请求，而且这是有意为之——否则该组件就会耦合特定应用的 RPC 客户端依赖。

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` 在单个 MapLibre 圆点图层中绘制其点位。启用 `showLabels` 可添加一个符号图层以显示名称。两个图层共享同一个 GeoJSON 数据源。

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

默认调色板涵盖 `active`、`pending`、`expired`、`disabled` 和 `retired`。可使用 `colorByStatus` 添加或覆盖颜色。`radius` 在所有缩放级别下默认为 6 像素。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="zh" />

## `<MapPlaceSearch>` {#mapplacesearch}

宿主应用提供一个搜索服务提供方函数（通常是一次 Netron 调用）。该组件对身份验证、服务商凭据或公共服务一无所知。默认的 `mode="submit"` 仅在显式提交后才发起请求；在服务提供方允许的情况下，可通过 `mode="autocomplete"` 启用防抖搜索。新的输入会中止上一次请求，且过时的响应无法覆盖当前结果。结果会保留服务提供方的排序；无效坐标会被拒绝。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

每条结果都包含 `id`、`label` 和 `point: { lng, lat }`。泛型结果类型可保留服务提供方的元数据。`labels`、`minLength`、`limit`、`debounceMs` 和 `disabled` 用于配置该控件。传入 `searchKey` 可在服务提供方或上下文变更时限定待处理搜索的作用域（更改 `searchKey` 会取消进行中的请求并清空建议列表，同时保留草稿文本；仅更换 `search` 函数引用本身不会取消或重启防抖）。使用 `inputValue` 和 `onInputChange(value, reason)`（`'input' | 'clear' | 'selectOption'`）实现受控草稿输入，并使用 `onClearSelection(place)` 监听显式清除操作（点击清除按钮或在列表关闭时按 Escape 键——在编辑草稿、关闭列表或更改 `searchKey` 时绝不会触发）。自动补全会在输入法（IME）组词期间暂停，并在失焦时停止，同时清空待处理的建议，从而确保即使回到相同的服务提供方和查询文本，过时响应也不会重新出现。请求失败、空结果和加载中三种状态彼此独立区分。在传输层支持的情况下，宿主应用应将中止信号传播至传输层。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="zh" />

## 自定义 MapLibre 图层与坐标辅助函数 {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` 还重新导出了 `useMap`、`MapSource`、`MapLayer` 和 `MapPopup`，用于在 `<Map>` 内构建自定义的 GeoJSON/矢量叠加层，同时还导出了坐标校验辅助函数 `isMapPoint(value)` 和 `normalizeMapPoint(point)`。

## 相关内容 {#related}

- [组件目录](./components.md) — 其余微件集合。
- [主题](./theme.md) — 这些组件读取的调色板。
