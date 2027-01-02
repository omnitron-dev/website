---
sidebar_position: 8
id: "zh-tw/frontend/prism/maps"
slug: "/zh-tw/docs/frontend/prism/maps"
title: "地圖"
description: "自我託管的 MapLibre 地圖、標記、座標選取器與覆蓋圖層。"
locale: "zh-tw"
canonicalId: "frontend/prism/maps"
canonicalSha256: "407f88ac3acaf524"
---

# 地圖 {#maps}

Prism 提供基於 `react-map-gl/maplibre` 建置的可重複使用地圖元件。它們會套用 Prism 主題，並專為使用自有圖磚的平台而設計——Prism 不會自動向公開服務供應商發出任何請求。主機端需負責其樣式、字型與圖磚來源所參照的每一個 URL。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## 圖磚來源由您掌控 {#the-tile-source-is-yours}

`<Map>` 永遠不會退回使用受託管的圖磚供應商。樣式必須來自以下三個來源之一（依優先順序排列）：

1. `styleUrl` 接受樣式 JSON 的 URL 或內嵌的 `StyleSpecification`。
2. `styles={{ light, dark }}` 為兩種 Prism 主題提供完整的樣式。
3. 主機端可在啟動時注入 `window.__MAP_STYLE_URL__`。

缺少樣式時會顯示可本地化的警示訊息。進度指示器會追蹤載入狀態，而警告訊息則會回報來源錯誤。

匯入 `@omnitron-dev/prism/components/map` 在匯入時期不會載入 `maplibre-gl` 或 `pmtiles`。掛載設定完成的 `<Map>` 時，會動態載入一次 `maplibre-gl` 與 `pmtiles`，並在讀取樣式前註冊 `pmtiles://`。請在樣式中的向量或點陣來源參照您自己透過 HTTP 提供的 PMTiles 封存檔。如果您提供自訂的 `mapLib` prop，請在掛載前先於該引擎上註冊所有需要的通訊協定。

## `<Map>` {#map}

| 屬性 | 型別 | 預設值 | 效果 |
| ---- | ---- | ------ | ---- |
| `styleUrl` | `string \| StyleSpecification` | 主機設定，若無則顯示警示 | 向量圖磚樣式 |
| `viewport` | `Partial<MapViewport>` | — | 受控攝影機視角；請搭配 `onViewportChange` 使用 |
| `initialViewport` | `Partial<MapViewport>` | 世界範圍，縮放層級 1 | 非受控狀態下的預設值 |
| `onViewportChange` | `(next: MapViewport) => void` | — | 每次拖曳、縮放與旋轉時觸發 |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | 點擊畫布時觸發 |
| `showNavigation` | `boolean` | `true` | 縮放與指北針控制項 |
| `showScale` | `boolean` | `true` | 比例尺控制項 |
| `showAttribution` | `boolean` | `true` | 版權歸屬資訊控制項 |
| `style` | `CSSProperties` | 高度 400 px | **請在此傳入 `height`** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | 依主題區分的樣式 |
| `messages` | `Partial<MapMessages>` | 英文 | 本地化的標籤與狀態文字 |

除非另有指定，容器高度預設為 400 px，且高度應透過 `style` 傳入，而非使用獨立的 prop。

## `<MapMarker>` {#mapmarker}

位於指定座標的大頭針標記，預設會套用主題樣式，也可完全替換為自訂內容。

| 屬性 | 型別 | 效果 |
| ---- | ---- | ---- |
| `longitude` / `latitude` | `number` | 座標位置 |
| `color` | `string` | 填滿顏色；預設為主視覺色（primary） |
| `children` | `ReactNode` | 自訂 DOM 以取代預設的大頭針 |
| `popup` | `ReactNode` | 彈出視窗內容，點擊時開啟 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | 預設為 `bottom`，使大頭針尖端落在座標點上 |
| `interactive` | `boolean` | 預設為 `true`。若為裝飾性標籤可設為 `false`：會在 MapLibre 標記宿主元素套用 `pointer-events: none` 與 `inert` 讓點擊事件穿透、將該子樹從 Tab 順序與無障礙樹中移除、關閉任何已開啟的彈出視窗並停用 `onClick` |
| `onClick` | `() => void` | 點擊處理函式 |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapPointPicker>` {#mappointpicker}

透過點擊地圖、拖曳標記或支援鍵盤操作的「Select map centre」動作進行受控座標選取。`labels` 可本地化選取器的每一個標籤。`selectionZoom`（預設為 10）控制選取座標點後的對焦縮放層級。`readOnly`、`showDetails`、`onClear` 與具備型別的 `mapProps` 可讓您調整選取器，無須複製一份特定應用程式的實作。經度會在國際換日線處自動折返；緯度則驗證於 [-90,90] 範圍內。麥卡托攝影機限制永遠不會改變儲存的地理座標。在 `globe` 與 `vertical-perspective` 投影模式中，位於可見地球範圍外（天空區域）的點擊或標記拖曳會被拒絕——無效的拖曳會保留抓取偏移量並回復至先前的 `value`（若可用則使用 `map.isPointOnSurface`，否則進行 CSS 像素重投影檢查）。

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

**反向地理編碼是主機應用程式的職責。** 選取器接收 `geocodeResult` 與 `geocodeLoading` 並將其渲染出來；它並不知道要向哪一個後端發出請求，這是有意為之的設計——否則該元件將會耦合至單一應用程式的 RPC 客戶端。

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` 會在單一 MapLibre 圓形圖層中繪製資料點。啟用 `showLabels` 可新增一個用於顯示名稱的符號圖層。兩個圖層共用相同的 GeoJSON 資料來源。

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

預設調色盤涵蓋 `active`、`pending`、`expired`、`disabled` 與 `retired`。使用 `colorByStatus` 可新增或覆寫顏色。`radius` 在所有縮放層級預設皆為 6 像素。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapPlaceSearch>` {#mapplacesearch}

主機端需提供一個供應函式，通常是透過 Netron 呼叫。此元件對驗證機制、供應商憑證或公開服務一無所知。預設的 `mode="submit"` 僅在使用者明確送出後才執行請求；當供應商允許時，可將 `mode="autocomplete"` 設為啟用防抖（debounced）搜尋。新的輸入會中止先前的請求，且過時的回應無法覆蓋目前的結果。系統會保留供應商的排序結果，並拒絕無效的座標。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

每筆結果皆包含 `id`、`label` 與 `point: { lng, lat }`。泛型結果型別會保留供應商的中繼資料。`labels`、`minLength`、`limit`、`debounceMs` 與 `disabled` 可用來設定此控制項。傳入 `searchKey` 可在供應商或上下文變更時區隔進行中的搜尋（變更 `searchKey` 會取消進行中的請求並清除建議清單，同時保留草稿文字；單獨變更 `search` 函式參照並不會取消或重啟防抖計時）。使用 `inputValue` 與 `onInputChange(value, reason)`（`'input' | 'clear' | 'selectOption'`）來實現受控的草稿輸入，並使用 `onClearSelection(place)` 來觀察明確清除動作（點擊清除按鈕或在清單關閉時按下 Escape——在編輯草稿、關閉清單或變更 `searchKey` 時絕不會觸發）。自動完成會在輸入法組字期間暫停，並在失焦時停止，同時清除待處理的建議項目，因此即使回到相同的供應商與查詢文字，過時的回應也不會再次出現。失敗、空結果與載入中是彼此獨立的狀態。當傳輸層支援時，主機端應將中止訊號傳遞給傳輸層。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="zh-tw" />

## 地圖標籤配置（`placeMapLabels` 與 `placeMapLabelsOnMap`） {#map-label-placement}

若要以 CSS 像素定位依優先順序排列的地圖標籤，使其彼此之間或與 MapLibre 控制項不重疊，請從 `@omnitron-dev/prism/components/map`（或 `@omnitron-dev/prism/components`）匯入 `placeMapLabels` 與 `placeMapLabelsOnMap`（以及 `MapLabelCandidate`、`MapLabelLayout`、`MapLabelOptions`、`MapLabelPlacement`、`MapLabelRect`）：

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

## 自訂 MapLibre 圖層與座標輔助函式 {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` 亦重新匯出 `useMap`、`MapSource`、`MapLayer` 與 `MapPopup`，可用於在 `<Map>` 內建置自訂的 GeoJSON／向量疊加圖層，同時提供座標驗證輔助函式 `isMapPoint(value)` 與 `normalizeMapPoint(lng, lat)`。

## 相關文件 {#related}

- [元件目錄](./components.md) — 其餘的小工具元件集。
- [主題](./theme.md) — 這些元件所讀取的調色盤。
