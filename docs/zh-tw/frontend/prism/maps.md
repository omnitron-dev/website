---
sidebar_position: 8
id: "zh-tw/frontend/prism/maps"
slug: "/zh-tw/docs/frontend/prism/maps"
title: "地圖"
description: "自託管的 MapLibre 地圖、標記、座標選取器與涵蓋範圍圖層。"
locale: "zh-tw"
canonicalId: "frontend/prism/maps"
canonicalSha256: "e49dc4814b6c8522"
---

# 地圖 {#maps}

Prism 內建基於 `react-map-gl/maplibre` 打造的可重複使用地圖元件。這些元件會套用 Prism 佈景主題，並專為使用自有圖磚（tile）的平台而設計——Prism 不會自動向公開服務供應商發送請求。宿主應用程式需自行負責樣式、字型與圖磚來源所參照的每一個 URL。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## 圖磚來源由您掌控 {#the-tile-source-is-yours}

`<Map>` 永遠不會退回使用外部託管的圖磚供應商。樣式必須來自以下三個來源之一（依優先順序排列）：

1. `styleUrl` 可接受樣式 JSON URL 或內嵌的 `StyleSpecification`。
2. `styles={{ light, dark }}` 為 Prism 的兩種佈景主題提供完整樣式。
3. 宿主應用程式可在啟動時注入 `window.__MAP_STYLE_URL__`。

缺少樣式時會顯示可本地化的警示訊息。載入過程中會有進度指示器追蹤狀態，而來源發生錯誤時則會回報警告訊息。

匯入 `@omnitron-dev/prism/components/map` 時，並不會在匯入階段就載入 `maplibre-gl` 或 `pmtiles`。當掛載已設定完成的 `<Map>` 時，才會動態載入一次 `maplibre-gl` 與 `pmtiles`，並在讀取樣式前註冊 `pmtiles://` 協定。您可以從樣式中的向量（vector）或點陣（raster）來源參照您自己透過 HTTP 提供的 PMTiles 封存檔。如果您傳入了自訂的 `mapLib` prop，請在掛載前先在該引擎上註冊任何所需的協定。

## `<Map>` {#map}

| 屬性 | 型別 | 預設值 | 效果 |
| ---- | ---- | ------ | ---- |
| `styleUrl` | `string \| StyleSpecification` | 宿主組態，若無則顯示警示 | 向量圖磚樣式 |
| `viewport` | `Partial<MapViewport>` | — | 受控視角；需搭配 `onViewportChange` 使用 |
| `initialViewport` | `Partial<MapViewport>` | 全球視圖，縮放層級 1 | 非受控模式下的預設值 |
| `onViewportChange` | `(next: MapViewport) => void` | — | 每次拖曳、縮放與旋轉時觸發 |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | 點擊畫布時觸發 |
| `showNavigation` | `boolean` | `true` | 縮放與指北針控制項 |
| `showScale` | `boolean` | `true` | 比例尺控制項 |
| `showAttribution` | `boolean` | `true` | 版權歸屬控制項 |
| `style` | `CSSProperties` | 高度 400 px | **請在此傳入 `height`** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | 特定佈景主題專用樣式 |
| `messages` | `Partial<MapMessages>` | 英文 | 本地化的標籤與狀態文字 |

除非另有指定，容器高度預設為 400 px，且高度應設定在 `style` 中，而非透過獨立的 prop 傳入。

## `<MapMarker>` {#mapmarker}

在指定座標顯示大頭針標記，預設會套用佈景主題樣式，亦可完全替換為自訂內容。

| 屬性 | 型別 | 效果 |
| ---- | ---- | ---- |
| `longitude` / `latitude` | `number` | 座標位置 |
| `color` | `string` | 填滿色彩；預設為佈景主題的主色 |
| `children` | `ReactNode` | 用以取代預設大頭針的自訂 DOM |
| `popup` | `ReactNode` | 彈出視窗內容，於點擊時開啟 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | 預設為 `bottom`，使大頭針尖端對準該座標 |
| `interactive` | `boolean` | 預設為 `true`。若為裝飾性標籤可設為 `false`：會在 MapLibre 標記宿主元素上套用 `pointer-events: none` 與 `inert`，讓點擊事件穿透、將該子樹從 Tab 順序與無障礙樹中移除、關閉任何已開啟的彈出視窗並停用 `onClick` |
| `onClick` | `() => void` | 點擊穿透處理函式 |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapPointPicker>` {#mappointpicker}

支援透過點擊地圖、拖曳標記或支援鍵盤操作的「Select map centre」動作來進行受控座標選取。`labels` 用於本地化所有選取器標籤。`selectionZoom`（預設為 10）控制選取座標點後的縮放聚焦層級。透過 `readOnly`、`showDetails`、`onClear` 以及具備型別定義的 `mapProps`，無需複製一份特定應用程式的元件即可調整選取器行為。經度會在國際換日線處自動折返；緯度則會驗證是否位於 [-90,90] 區間內。麥卡托投影相機限制永遠不會改變已儲存的地理座標。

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

**反向地理編碼由宿主應用程式負責。** 選取器僅接收 `geocodeResult` 與 `geocodeLoading` 並將其算繪出來；它不知道該向哪個後端發送請求，這是刻意為之的設計——否則元件便會耦合於特定應用程式的 RPC 用戶端。

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` 會在單一 MapLibre 圓點圖層中繪製座標點。啟用 `showLabels` 可額外加入用於顯示名稱的符號圖層。兩個圖層共用同一個 GeoJSON 資料來源。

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

預設調色盤涵蓋 `active`、`pending`、`expired`、`disabled` 與 `retired`。可使用 `colorByStatus` 新增或覆寫色彩。`radius` 在所有縮放層級下預設皆為 6 像素。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapPlaceSearch>` {#mapplacesearch}

宿主應用程式需提供一個查詢函式，通常為 Netron 呼叫。此元件對驗證機制、供應商憑證或公開服務一無所知。預設的 `mode="submit"` 僅在使用者明確送出後才執行請求；當供應商允許時，可透過 `mode="autocomplete"` 啟用防彈跳（debounced）自動完成搜尋。新的輸入會中止前一次請求，且過時的回應不會覆蓋目前的結果。查詢結果會保留供應商的排序；無效的座標則會被拒絕。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

每筆結果皆包含 `id`、`label` 與 `point: { lng, lat }`。泛型結果型別會保留供應商的中繼資料。`labels`、`minLength`、`limit`、`debounceMs` 與 `disabled` 用於設定該控制項。傳入 `searchKey` 可在供應商或環境內容變更時區隔待處理的搜尋（變更 `searchKey` 會取消進行中的請求並清除建議清單，同時保留草稿輸入文字；單純更換 `search` 函式參照並不會取消或重新啟動防彈跳計時）。使用 `inputValue` 與 `onInputChange(value, reason)`（`'input' | 'clear' | 'selectOption'`）即可控制輸入草稿，並可透過 `onClearSelection(place)` 監聽明確的清除操作（點擊清除按鈕或在清單關閉時按下 Escape 鍵——編輯草稿、關閉清單或變更 `searchKey` 時皆不會觸發）。在輸入法組字期間自動完成會暫停，並在失焦時停止，同時清除待處理的建議項目，確保即使切回相同的供應商與查詢文字，過時的回應也不會重新出現。請求失敗、空結果與載入中這三種狀態彼此獨立區分。若底層傳輸層支援，宿主應用程式應將中止訊號傳遞給該傳輸層。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="zh-tw" />

## 自訂 MapLibre 圖層與座標輔助函式 {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` 亦重新匯出了 `useMap`、`MapSource`、`MapLayer` 與 `MapPopup`，方便您在 `<Map>` 內部建置自訂的 GeoJSON／向量疊加圖層，同時也提供座標驗證輔助函式 `isMapPoint(value)` 與 `normalizeMapPoint(point)`。

## 相關資源 {#related}

- [元件目錄](./components.md) —— 了解其餘小工具元件。
- [佈景主題](./theme.md) —— 這些元件所讀取的調色盤設定。
