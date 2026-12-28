---
sidebar_position: 8
id: "zh-tw/frontend/prism/maps"
slug: "/zh-tw/docs/frontend/prism/maps"
title: "地圖"
description: "自託管 MapLibre 地圖、標記、座標點選器與覆蓋圖層。"
locale: "zh-tw"
canonicalId: "frontend/prism/maps"
canonicalSha256: "18e965034d03084b"
---

# 地圖 {#maps}

Prism 內建基於 `react-map-gl/maplibre` 的可重複使用地圖元件。它們會套用 Prism 主題，且專為使用自有圖磚的平台而設計 —— Prism 不會自動向公開服務供應商發出請求。主機應用程式（host）需自行負責其樣式、字型與圖磚來源中所參考的每一個 URL。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## 圖磚來源由您掌控 {#the-tile-source-is-yours}

`<Map>` 永遠不會退回使用代管圖磚供應商。樣式必須來自以下三種來源之一，依優先順序排列：

1. `styleUrl` 接受樣式 JSON URL 或內嵌的 `StyleSpecification`。
2. `styles={{ light, dark }}` 為兩種 Prism 主題提供完整的樣式。
3. 主機可在啟動時注入 `window.__MAP_STYLE_URL__`。

若缺少樣式，系統會顯示可本地化的警示訊息。載入過程會透過進度指示器追蹤，而來源錯誤則會以警告回報。

地圖進入點會在建立地圖之前註冊 `pmtiles://`。請在樣式的向量或點陣來源中參考您自行透過 HTTP 提供的 PMTiles 封存檔。

## `<Map>` {#map}

| 屬性 | 型別 | 預設值 | 作用 |
| ---- | ---- | ------ | ---- |
| `styleUrl` | `string \| StyleSpecification` | 主機組態設定，否則顯示警示 | 向量圖磚樣式 |
| `viewport` | `Partial<MapViewport>` | — | 受控視角；需搭配 `onViewportChange` 使用 |
| `initialViewport` | `Partial<MapViewport>` | 全球視野，縮放層級 1 | 非受控狀態下的預設值 |
| `onViewportChange` | `(next: MapViewport) => void` | — | 每次拖曳、縮放與旋轉時觸發 |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | 點擊畫布時觸發 |
| `showNavigation` | `boolean` | `true` | 縮放與指北針控制項 |
| `showScale` | `boolean` | `true` | 比例尺控制項 |
| `showAttribution` | `boolean` | `true` | 版權歸屬控制項 |
| `style` | `CSSProperties` | 高度 400 px | **請在此傳入 `height`** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | 特定主題的樣式 |
| `messages` | `Partial<MapMessages>` | 英文 | 本地化的標籤與狀態文字 |

除非您另有指定，否則容器預設高度為 400 px，且高度應設定在 `style` 中，而非透過獨立的 prop 傳入。

## `<MapMarker>` {#mapmarker}

位於特定座標的大頭針，預設套用主題樣式，亦可完全替換為自訂內容。

| 屬性 | 型別 | 作用 |
| ---- | ---- | ---- |
| `longitude` / `latitude` | `number` | 位置座標 |
| `color` | `string` | 填滿色彩；預設為主題主色 |
| `children` | `ReactNode` | 用以取代預設大頭針的自訂 DOM |
| `popup` | `ReactNode` | 點擊時開啟的彈出視窗內容 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | 預設為 `bottom`，使大頭針尖端對準座標點 |
| `onClick` | `() => void` | 點擊事件處理函式 |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapPointPicker>` {#mappointpicker}

透過點擊地圖、拖曳標記或支援鍵盤操作的「選取地圖中心」動作來進行受控座標選取。`labels` 可本地化選點器的所有標籤。`selectionZoom`（預設為 10）控制選取座標點後的聚焦縮放層級。`readOnly`、`showDetails`、`onClear` 與具備型別定義的 `mapProps` 讓您無需針對特定應用程式複製元件即可調整選點器。經度會在國際換日線處自動折返（wrap）；緯度則會驗證是否在 [-90,90] 範圍內。麥卡托（Mercator）攝影機限制絕不會修改儲存的地理座標。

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

**反向地理編碼（reverse geocoding）由主機應用程式負責。**選點器僅接收 `geocodeResult` 與 `geocodeLoading` 並將其渲染出來；它並不知道要向哪個後端發送查詢，這是有意為之的設計 —— 否則該元件將會耦合到單一應用程式的 RPC 用戶端。

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` 會在單一 MapLibre 圓形圖層（circle layer）中繪製其點位。啟用 `showLabels` 可額外加入用於顯示名稱的符號圖層（symbol layer）。兩個圖層共用同一個 GeoJSON 來源。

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

預設調色盤涵蓋 `active`、`pending`、`expired`、`disabled` 與 `retired`。使用 `colorByStatus` 可新增或覆寫色彩。`radius` 在所有縮放層級下預設皆為 6 像素。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapPlaceSearch>` {#mapplacesearch}

主機應用程式需提供一個供應商函式（provider function），通常為一個 Netron 呼叫。此元件對驗證、供應商憑證或公開服務一無所知。預設的 `mode="submit"` 僅會在明確送出後執行請求；在供應商允許的情況下，可透過 `mode="autocomplete"` 啟用防抖（debounced）搜尋。新的輸入會中止前一次請求，且過時的回應無法覆蓋目前的結果。系統會保留供應商的排序，並拒絕無效的座標。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

每筆結果皆包含 `id`、`label` 與 `point: { lng, lat }`。泛型結果型別可保留供應商中繼資料。`labels`、`minLength`、`limit`、`debounceMs` 與 `disabled` 用於設定該控制項。失敗、無結果與載入中這三種狀態彼此獨立區分。若傳輸層支援，主機應用程式應將中止訊號（abort）傳遞給傳輸層。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="zh-tw" />

## 自訂 MapLibre 圖層與座標輔助函式 {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` 亦重新匯出了 `useMap`、`MapSource`、`MapLayer` 與 `MapPopup`，可用於在 `<Map>` 內建構自訂 GeoJSON／向量疊加圖層，同時也匯出了座標驗證輔助函式 `isMapPoint(value)` 與 `normalizeMapPoint(point)`。

## 相關資源 {#related}

- [元件目錄](./components.md) — 其餘小工具集。
- [主題](./theme.md) — 這些元件所讀取的調色盤。
