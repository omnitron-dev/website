---
sidebar_position: 8
id: "zh-tw/frontend/prism/maps"
slug: "/zh-tw/docs/frontend/prism/maps"
title: "地圖"
description: "自架 MapLibre 地圖、標記、座標點選取器與涵蓋範圍圖層。"
locale: "zh-tw"
canonicalId: "frontend/prism/maps"
canonicalSha256: "d0820911bd847a58"
---

# 地圖 {#maps}

Prism 提供基於 `react-map-gl/maplibre` 建構的可重複使用地圖元件。這些元件會套用 Prism 佈景主題，並專為使用自有圖磚的平台而設計——Prism 不會自動向公開服務供應商發出請求。主機應用程式必須負責其樣式、字型與圖磚來源所參照的每一個 URL。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## 由您掌控圖磚來源 {#the-tile-source-is-yours}

`<Map>` 絕不會退回使用代管的圖磚供應商。樣式必須來自以下三個來源之一，依優先順序排列：

1. `styleUrl` 接受樣式 JSON URL 或內嵌的 `StyleSpecification`。
2. `styles={{ light, dark }}` 為兩種 Prism 佈景主題提供完整的樣式。
3. 主機可在啟動時注入 `window.__MAP_STYLE_URL__`。

若缺少樣式，將顯示可本地化的警示訊息。載入進度會由進度指示器追蹤，而來源錯誤則會以警告訊息回報。

地圖進入點會在建立地圖前註冊 `pmtiles://`。請在樣式的向量或網格來源中，參照您自行透過 HTTP 提供的 PMTiles 封存檔。

## `<Map>` {#map}

| Prop | 型別 | 預設值 | 效果 |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | 主機設定，否則顯示警示 | 向量圖磚樣式 |
| `viewport` | `Partial<MapViewport>` | — | 受控視角；需搭配 `onViewportChange` 使用 |
| `initialViewport` | `Partial<MapViewport>` | 全世界，縮放層級 1 | 非受控狀態下的預設值 |
| `onViewportChange` | `(next: MapViewport) => void` | — | 每次拖曳、縮放與旋轉時觸發 |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | 點擊畫布時觸發 |
| `showNavigation` | `boolean` | `true` | 縮放與指北針控制項 |
| `showScale` | `boolean` | `true` | 比例尺控制項 |
| `showAttribution` | `boolean` | `true` | 版權歸屬控制項 |
| `style` | `CSSProperties` | 高度 400 px | **請在此傳入 `height`** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | 依佈景主題區分的樣式 |
| `messages` | `Partial<MapMessages>` | 英文 | 本地化的標籤與狀態文字 |

除非另有指定，容器預設高度為 400 px，且高度應透過 `style` 傳入，而非使用獨立的 prop。

## `<MapMarker>` {#mapmarker}

位於指定座標的圖釘，預設會套用佈景主題樣式，也可整個替換為自訂內容。

| Prop | 型別 | 效果 |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | 位置座標 |
| `color` | `string` | 填滿色彩；預設為佈景主題的主色 |
| `children` | `ReactNode` | 自訂 DOM 以取代預設圖釘 |
| `popup` | `ReactNode` | 彈出視窗內容，點擊時開啟 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | 預設為 `bottom`，使圖釘尖端正好落在座標位置上 |
| `onClick` | `() => void` | 點擊事件處理函式 |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapPointPicker>` {#mappointpicker}

透過點擊地圖、拖曳標記或支援鍵盤操作的「選取地圖中心」動作來進行受控座標選取。`labels` 可將選取器上的所有標籤本地化。`selectionZoom`（預設為 10）控制選取座標點後的聚焦縮放層級。`readOnly`、`showDetails`、`onClear` 與具型別的 `mapProps` 讓您無需為特定應用程式複製元件即可調整選取器行為。經度會在國際換日線處環繞折返；緯度會驗證於 [-90,90] 區間內。麥卡托投影視角限制絕不會改變所儲存的地理座標。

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

**反向地理編碼是主機應用程式的職責。** 選取器僅接收 `geocodeResult` 與 `geocodeLoading` 並加以顯示；它刻意不直接知道該向哪個後端發出請求——否則此元件就會耦合特定應用程式的 RPC 用戶端。

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` 會在單一 MapLibre 圓形圖層中繪製所有點位。啟用 `showLabels` 可加入用於顯示名稱的符號圖層。兩個圖層共用同一個 GeoJSON 來源。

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

預設色票涵蓋 `active`、`pending`、`expired`、`disabled` 與 `retired` 狀態。可使用 `colorByStatus` 新增或覆寫色彩。`radius` 在所有縮放層級下預設皆為 6 像素。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="zh-tw" />

## `<MapPlaceSearch>` {#mapplacesearch}

主機需提供一個供應者函式，通常為 Netron 呼叫。此元件對驗證機制、供應商憑證或公開服務一無所知。預設的 `mode="submit"` 只會在使用者明確送出查詢後才發出請求；在供應者允許的情況下，可透過 `mode="autocomplete"` 啟用防抖動（debounced）即時搜尋。新的輸入會中止先前的請求，且過時的回應無法覆蓋目前結果。供應者的排序結果會予以保留；無效的座標則會被拒絕。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

每筆結果皆包含 `id`、`label` 與 `point: { lng, lat }`。泛型結果型別會保留供應者中繼資料。`labels`、`minLength`、`limit`、`debounceMs` 與 `disabled` 用於設定此控制項。失敗、空結果與載入中為彼此獨立的狀態。當傳輸層支援時，主機應將中止訊號（abort）傳遞至底層傳輸。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="zh-tw" />

## 相關文件 {#related}

- [元件目錄](./components.md) —— 其餘小工具元件集。
- [佈景主題](./theme.md) —— 這些元件所讀取的色票設定。
