---
sidebar_position: 8
id: "zh-tw/frontend/prism/maps"
slug: "/zh-tw/docs/frontend/prism/maps"
title: "地圖"
description: "自託管的 MapLibre 地圖、標記、座標點選取器與覆蓋範圍圖層。"
locale: "zh-tw"
canonicalId: "frontend/prism/maps"
canonicalSha256: "b083d6f98fb58616"
---

# 地圖 {#maps}

Prism 內建基於 `react-map-gl/maplibre` 的可重複使用地圖元件。這些元件會自動套用 Prism 主題，並專為擁有自有圖磚（tile）的平台而設計 — Prism 不會自動向公開服務供應商發送請求。宿主應用程式需自行負責其樣式、字型與圖磚來源所參照的每一個 URL。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## 圖磚來源完全由您掌控 {#the-tile-source-is-yours}

`<Map>` 絕不會退回使用託管的圖磚供應商。樣式必須來自以下三個來源之一，依優先順序排列：

1. `styleUrl` 接受樣式 JSON URL 或內嵌的 `StyleSpecification`。
2. `styles={{ light, dark }}` 為兩種 Prism 主題提供完整樣式。
3. 宿主應用程式可在啟動時注入 `window.__MAP_STYLE_URL__`。

若缺少樣式，將會顯示可本地化的警示訊息。載入進度會由進度指示器追蹤，來源錯誤則會以警告回報。

匯入 `@omnitron-dev/prism/components/map` 時，並不會在匯入階段就載入 `maplibre-gl` 或 `pmtiles`。只有在掛載已設定的 `<Map>` 時，才會動態載入一次 `maplibre-gl` 與 `pmtiles`，並在讀取樣式之前註冊 `pmtiles://`。您可以在樣式的向量或點陣來源中參照自己透過 HTTP 提供的 PMTiles 封存檔。若您提供了自訂的 `mapLib` prop，請在掛載前於該引擎上註冊任何所需的通訊協定。

## `<Map>` {#map}

| 屬性 | 型別 | 預設值 | 效果 |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | 宿主組態，否則顯示警示 | 向量圖磚樣式 |
| `viewport` | `Partial<MapViewport>` | — | 受控視角；需搭配 `onViewportChange` 使用 |
| `initialViewport` | `Partial<MapViewport>` | 全球視圖，縮放層級 1 | 非受控模式下的預設值 |
| `onViewportChange` | `(next: MapViewport) => void` | — | 每次拖曳、縮放與旋轉時觸發 |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | 點擊畫布時觸發 |
| `showNavigation` | `boolean` | `true` | 縮放與指北針控制項 |
| `showScale` | `boolean` | `true` | 比例尺控制項 |
| `showAttribution` | `boolean` | `true` | 版權聲明控制項 |
| `style` | `CSSProperties` | 高度 400 px | **請在此傳入 `height`** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | 依主題區分的樣式 |
| `messages` | `Partial<MapMessages>` | 英文 | 本地化的標籤與狀態文字 |

除非另有指定，否則容器高度為 400 px，且高度應透過 `style` 傳入，而非獨立的 prop。

## `<MapMarker>` {#mapmarker}

位於特定座標的圖釘標記，預設會套用主題樣式，亦可完全替換為自訂內容。

| 屬性 | 型別 | 效果 |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | 座標位置 |
| `color` | `string` | 填滿色彩；預設為主色（theme primary） |
| `children` | `ReactNode` | 自訂 DOM 以取代預設圖釘 |
| `popup` | `ReactNode` | 點擊時開啟的彈出視窗內容 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | 預設為 `bottom`，讓圖釘尖端對準座標點 |
| `interactive` | `boolean` | 預設為 `true`。若為裝飾性標籤可設為 `false`：會在 MapLibre 標記宿主元素上套用 `pointer-events: none` 與 `inert` 讓點擊穿透、將該子樹從 Tab 鍵導覽順序與無障礙樹中移除、關閉任何開啟的彈出視窗並停用 `onClick` |
| `onClick` | `() => void` | 點擊處理函式 |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapPointPicker>` {#mappointpicker}

透過點擊地圖、拖曳標記或支援鍵盤操作的「選取地圖中心」（Select map centre）動作來進行受控座標選取。`labels` 可本地化選取器中的每個標籤。`selectionZoom`（預設為 10）控制選取座標後的對焦縮放層級。`readOnly`、`showDetails`、`onClear` 與具型別的 `mapProps` 可在不另行複製實作的情況下調整選取器行為。經度會在國際換日線處環繞折返；緯度則驗證於 [-90, 90] 範圍內。麥卡托（Mercator）投影的攝影機限制絕不會改變儲存的地理座標。在 `globe` 與 `vertical-perspective` 投影下，超出可見地球表面（天空區域）的點擊或標記拖曳會被拒絕 — 無效的拖曳會保留抓取偏移量並回復至先前的 `value`（在可用時使用 `map.isPointOnSurface`，否則進行 CSS 像素重投影檢查）。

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

**反向地理編碼（Reverse geocoding）是宿主應用程式的責任。** 選取器僅接收 `geocodeResult` 與 `geocodeLoading` 並負責渲染；它並不知道要向哪一個後端發送請求，這是刻意為之的設計 — 否則此元件就會與特定應用程式的 RPC 用戶端產生相依性。

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` 會在單一 MapLibre 圓點圖層（circle layer）中繪製其點位。啟用 `showLabels` 可額外加入顯示名稱的符號圖層（symbol layer）。兩個圖層共用同一個 GeoJSON 來源。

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

預設調色盤涵蓋 `active`、`pending`、`expired`、`disabled` 與 `retired`。可使用 `colorByStatus` 新增或覆寫顏色。`radius` 在所有縮放層級下預設皆為 6 像素。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapPlaceSearch>` {#mapplacesearch}

宿主應用程式需提供一個搜尋供應函式，通常為 Netron 呼叫。此元件對驗證、供應商憑證或公開服務一無所知。預設的 `mode="submit"` 只在使用者明確送出時才會執行請求；當供應商允許時，可選用 `mode="autocomplete"` 以開啟防抖（debounced）搜尋。新的輸入會中止前一個請求，且過時的回應無法取代目前的結果。系統會保留供應商的排序，並拒絕無效的座標。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

每筆結果都包含 `id`、`label` 與 `point: { lng, lat }`。泛型結果型別可保留供應商的中繼資料。`labels`、`minLength`、`limit`、`debounceMs` 與 `disabled` 用於設定此控制項。傳入 `searchKey` 可在切換供應商或情境時區隔進行中的搜尋（變更 `searchKey` 會取消進行中的請求並清除建議清單，同時保留草稿文字；單純變更 `search` 函式參照並不會取消或重新啟動防抖計時）。使用 `inputValue` 與 `onInputChange(value, reason)`（`'input' | 'clear' | 'selectOption'`）可實現受控輸入草稿，而 `onClearSelection(place)` 則用於監聽明確的清除操作（點擊清除按鈕或在清單關閉時按下 Escape — 編輯草稿、關閉清單或變更 `searchKey` 時絕不會觸發）。在輸入法（IME）組字期間自動完成會暫停，並在失焦時停止且清除待處理的建議，確保即使回到相同的供應商與查詢文字，過時的回應也不會再次出現。失敗、空結果與載入中狀態各自獨立區分。若傳輸層支援，宿主應用程式應將中止訊號（abort）向下傳遞。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="zh-tw" />

## 地圖標籤配置（`placeMapLabels` 與 `placeMapLabelsOnMap`） {#map-label-placement}

若要在不與其他標籤或 MapLibre 控制項重疊的前提下，以 CSS 像素精確配置依優先順序排列的地圖標籤，請從 `@omnitron-dev/prism/components/map`（或 `@omnitron-dev/prism/components`）匯入 `placeMapLabels` 與 `placeMapLabelsOnMap`（以及 `MapLabelCandidate`、`MapLabelLayout`、`MapLabelOptions`、`MapLabelPlacement`、`MapLabelRect`）：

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

## 自訂 MapLibre 圖層與座標輔助函式 {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` 亦重新匯出了 `useMap`、`MapSource`、`MapLayer` 與 `MapPopup`，方便您在 `<Map>` 內部建構自訂的 GeoJSON 或向量疊加圖層，同時也提供座標驗證輔助函式 `isMapPoint(value)` 與 `normalizeMapPoint(point)`。

## 相關文件 {#related}

- [元件目錄](./components.md) — 其餘的介面小工具元件。
- [主題](./theme.md) — 這些元件所讀取的調色盤設定。
