---
sidebar_position: 8
id: "vi/frontend/prism/maps"
slug: "/vi/docs/frontend/prism/maps"
title: "Bản đồ"
description: "Bản đồ MapLibre tự lưu trữ, điểm đánh dấu, bộ chọn tọa độ và lớp vùng phủ."
locale: "vi"
canonicalId: "frontend/prism/maps"
canonicalSha256: "b083d6f98fb58616"
---

# Bản đồ {#maps}

Prism cung cấp các component bản đồ tái sử dụng được xây dựng trên `react-map-gl/maplibre`. Chúng kế thừa theme của Prism và được thiết kế cho nền tảng tự quản lý tile riêng — Prism không tự động gửi yêu cầu tới các nhà cung cấp công cộng. Ứng dụng chủ chịu trách nhiệm cho mọi URL được tham chiếu bởi style, phông chữ và nguồn tile của mình.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Nguồn tile thuộc quyền kiểm soát của bạn {#the-tile-source-is-yours}

`<Map>` không bao giờ dự phòng về nhà cung cấp tile được lưu trữ sẵn. Một style phải đến từ một trong ba nguồn sau, theo thứ tự ưu tiên:

1. `styleUrl` chấp nhận một URL style JSON hoặc một `StyleSpecification` nội tuyến.
2. `styles={{ light, dark }}` cung cấp đầy đủ các style cho cả hai theme của Prism.
3. Ứng dụng chủ có thể chèn `window.__MAP_STYLE_URL__` khi khởi động.

Nếu thiếu style, một cảnh báo có thể bản địa hóa sẽ được hiển thị. Chỉ báo tiến trình theo dõi quá trình tải, và một cảnh báo sẽ báo cáo các lỗi từ nguồn dữ liệu.

Việc import `@omnitron-dev/prism/components/map` không kéo theo `maplibre-gl` hay `pmtiles` tại thời điểm import. Khi mount một `<Map>` đã cấu hình, `maplibre-gl` và `pmtiles` sẽ được tải động một lần và đăng ký giao thức `pmtiles://` trước khi đọc style. Hãy tham chiếu tới tệp lưu trữ PMTiles do bạn tự phục vụ qua HTTP từ một nguồn vector hoặc raster trong style. Nếu bạn truyền prop `mapLib` tùy chỉnh, hãy đăng ký mọi giao thức cần thiết trên engine đó trước khi mount.

## `<Map>` {#map}

| Prop | Kiểu | Mặc định | Tác dụng |
| ---- | ---- | -------- | -------- |
| `styleUrl` | `string \| StyleSpecification` | cấu hình từ ứng dụng chủ, sau đó là cảnh báo | Style vector tile |
| `viewport` | `Partial<MapViewport>` | — | Camera được kiểm soát; dùng cùng `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | toàn thế giới, zoom 1 | Giá trị mặc định khi không kiểm soát |
| `onViewportChange` | `(next: MapViewport) => void` | — | Mọi thao tác kéo, thu phóng và xoay |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Nhấp chuột lên canvas |
| `showNavigation` | `boolean` | `true` | Điều khiển thu phóng + la bàn |
| `showScale` | `boolean` | `true` | Điều khiển thước tỷ lệ |
| `showAttribution` | `boolean` | `true` | Điều khiển ghi công nguồn bản đồ |
| `style` | `CSSProperties` | cao 400 px | **Truyền `height` tại đây** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Style riêng cho từng theme |
| `messages` | `Partial<MapMessages>` | Tiếng Anh | Nhãn và văn bản trạng thái đã bản địa hóa |

Vùng chứa có chiều cao 400 px trừ khi bạn chỉ định khác, và chiều cao được đặt trong `style` thay vì một prop riêng.

## `<MapMarker>` {#mapmarker}

Một ghim đánh dấu tại một tọa độ, mặc định ăn theo theme và có thể thay thế hoàn toàn.

| Prop | Kiểu | Tác dụng |
| ---- | ---- | -------- |
| `longitude` / `latitude` | `number` | Vị trí |
| `color` | `string` | Màu tô; mặc định là màu chính của theme |
| `children` | `ReactNode` | DOM tùy chỉnh thay cho ghim mặc định |
| `popup` | `ReactNode` | Nội dung popup, mở khi nhấp chuột |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Mặc định `bottom`, giúp đầu ghim nằm đúng trên tọa độ |
| `interactive` | `boolean` | Mặc định `true`. Đặt `false` cho nhãn trang trí: áp dụng `pointer-events: none` và `inert` lên host của marker MapLibre để lượt nhấp xuyên qua, loại bỏ cây con khỏi thứ tự tab và cây trợ năng, đóng mọi popup đang mở và vô hiệu hóa `onClick` |
| `onClick` | `() => void` | Hàm xử lý sự kiện nhấp chuột |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="vi" />

## `<MapPointPicker>` {#mappointpicker}

Chọn tọa độ có kiểm soát bằng cách nhấp lên bản đồ, kéo marker hoặc thao tác "Chọn tâm bản đồ" hỗ trợ bàn phím. `labels` bản địa hóa mọi nhãn của bộ chọn. `selectionZoom` (mặc định 10) điều chỉnh mức thu phóng trọng tâm sau khi chọn một điểm. `readOnly`, `showDetails`, `onClear` và `mapProps` có định kiểu giúp tùy biến bộ chọn mà không cần tạo bản sao riêng cho từng ứng dụng. Kinh độ được cuộn vòng tại kinh tuyến đối diện; vĩ độ được xác thực trong khoảng [-90,90]. Giới hạn camera Mercator không bao giờ làm thay đổi tọa độ địa lý được lưu trữ. Ở các phép chiếu `globe` và `vertical-perspective`, các lượt nhấp hoặc kéo marker ra ngoài phần địa cầu hiển thị (bầu trời) sẽ bị từ chối — thao tác kéo không hợp lệ sẽ giữ nguyên độ lệch vị trí nắm kéo và hoàn tác về `value` trước đó (sử dụng `map.isPointOnSurface` khi khả dụng hoặc kiểm tra chiếu lại theo pixel CSS).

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

**Mã hóa địa lý ngược (reverse geocoding) là nhiệm vụ của ứng dụng chủ.** Bộ chọn nhận `geocodeResult` và `geocodeLoading` rồi hiển thị chúng; nó không biết cần truy vấn backend nào, và điều này là có chủ đích — nếu không, component sẽ bị phụ thuộc vào RPC client của một ứng dụng cụ thể.

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` vẽ các điểm của nó trong một lớp circle MapLibre duy nhất. Bật `showLabels` để thêm một lớp symbol hiển thị tên. Cả hai lớp đều dùng chung một nguồn GeoJSON.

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

Bảng màu mặc định hỗ trợ `active`, `pending`, `expired`, `disabled` và `retired`. Dùng `colorByStatus` để thêm hoặc ghi đè màu. `radius` mặc định là 6 pixel ở mọi mức thu phóng.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="vi" />

## `<MapPlaceSearch>` {#mapplacesearch}

Ứng dụng chủ cung cấp một hàm provider, thường là một lời gọi Netron. Component không biết gì về xác thực, thông tin đăng nhập của nhà cung cấp hay các dịch vụ công cộng. Mặc định `mode="submit"` chỉ thực hiện yêu cầu sau khi gửi rõ ràng; `mode="autocomplete"` bật tìm kiếm có debounce khi nhà cung cấp cho phép. Dữ liệu nhập mới sẽ hủy yêu cầu trước đó, và các phản hồi cũ không thể ghi đè kết quả hiện tại. Thứ tự xếp hạng của nhà cung cấp được giữ nguyên; các tọa độ không hợp lệ sẽ bị loại bỏ.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Mỗi kết quả đều có `id`, `label` và `point: { lng, lat }`. Kiểu kết quả generic giúp bảo toàn metadata của nhà cung cấp. `labels`, `minLength`, `limit`, `debounceMs` và `disabled` dùng để cấu hình điều khiển này. Truyền `searchKey` để phân tách phạm vi các lượt tìm kiếm đang chờ khi nhà cung cấp hoặc ngữ cảnh thay đổi (thay đổi `searchKey` sẽ hủy các yêu cầu đang chạy và xóa gợi ý trong khi vẫn giữ văn bản nháp; riêng việc thay đổi tham chiếu hàm `search` sẽ không hủy hay khởi động lại debounce). Dùng `inputValue` và `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) cho văn bản nháp được kiểm soát, và `onClearSelection(place)` để theo dõi thao tác xóa lựa chọn rõ ràng (nút Xóa hoặc phím Escape khi danh sách đang đóng — không bao giờ kích hoạt khi sửa văn bản nháp, đóng danh sách hoặc đổi `searchKey`). Tự động hoàn thành sẽ tạm dừng trong lúc gõ bộ gõ IME và dừng lại khi mất tiêu điểm (blur), xóa các gợi ý đang chờ để phản hồi cũ không thể xuất hiện lại ngay cả khi quay về cùng nhà cung cấp và chuỗi truy vấn đó. Trạng thái lỗi, kết quả rỗng và đang tải được phân biệt rõ ràng. Ứng dụng chủ nên truyền tín hiệu hủy (abort) xuống tầng truyền tải của mình khi được hỗ trợ.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="vi" />

## Đặt nhãn trên bản đồ (`placeMapLabels` & `placeMapLabelsOnMap`) {#map-label-placement}

Để định vị các nhãn bản đồ theo thứ tự ưu tiên bằng pixel CSS mà không chồng chéo lên nhau hoặc đè lên các điều khiển của MapLibre, hãy import `placeMapLabels` và `placeMapLabelsOnMap` (cùng với `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect`) từ `@omnitron-dev/prism/components/map` (hoặc `@omnitron-dev/prism/components`):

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

## Các lớp MapLibre tùy chỉnh và hàm hỗ trợ tọa độ {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` cũng tái xuất `useMap`, `MapSource`, `MapLayer` và `MapPopup` để xây dựng các lớp phủ GeoJSON/vector tùy chỉnh bên trong `<Map>`, cùng với các hàm hỗ trợ xác thực tọa độ `isMapPoint(value)` và `normalizeMapPoint(point)`.

## Liên quan {#related}

- [Danh mục component](./components.md) — phần còn lại của bộ widget.
- [Theme](./theme.md) — bảng màu mà các component này sử dụng.
