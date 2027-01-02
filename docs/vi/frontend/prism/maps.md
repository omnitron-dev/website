---
sidebar_position: 8
id: "vi/frontend/prism/maps"
slug: "/vi/docs/frontend/prism/maps"
title: "Bản đồ"
description: "Bản đồ MapLibre tự lưu trữ, điểm đánh dấu, bộ chọn điểm và lớp vùng phủ."
locale: "vi"
canonicalId: "frontend/prism/maps"
canonicalSha256: "407f88ac3acaf524"
---

# Bản đồ {#maps}

Prism cung cấp các component bản đồ có thể tái sử dụng được xây dựng trên `react-map-gl/maplibre`. Chúng tự động kế thừa giao diện Prism và được thiết kế cho một nền tảng tự quản lý tile của riêng mình — Prism không tự động gửi yêu cầu tới các nhà cung cấp công cộng. Ứng dụng host chịu trách nhiệm cho mọi URL được tham chiếu bởi style, phông chữ và nguồn tile.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Nguồn tile thuộc quyền kiểm soát của bạn {#the-tile-source-is-yours}

`<Map>` không bao giờ dự phòng sang nhà cung cấp tile lưu trữ bên ngoài. Style phải đến từ một trong ba nguồn, theo thứ tự ưu tiên:

1. `styleUrl` nhận một URL style JSON hoặc một `StyleSpecification` nội tuyến.
2. `styles={{ light, dark }}` cung cấp các style hoàn chỉnh cho cả hai giao diện Prism.
3. Host có thể chèn `window.__MAP_STYLE_URL__` khi khởi động.

Khi thiếu style, một cảnh báo có thể bản địa hóa sẽ hiển thị. Một chỉ báo tiến trình theo dõi quá trình tải và cảnh báo sẽ báo cáo các lỗi nguồn.

Việc import `@omnitron-dev/prism/components/map` không kéo theo `maplibre-gl` hay `pmtiles` tại thời điểm import. Khi mount một `<Map>` đã cấu hình, `maplibre-gl` và `pmtiles` sẽ được tải động một lần và đăng ký `pmtiles://` trước khi đọc style của nó. Hãy tham chiếu kho lưu trữ PMTiles được phục vụ qua HTTP của riêng bạn từ một nguồn vector hoặc raster trong style. Nếu bạn truyền prop `mapLib` tùy chỉnh, hãy đăng ký mọi giao thức cần thiết trên engine đó trước khi mount.

## `<Map>` {#map}

| Prop | Kiểu | Mặc định | Tác dụng |
| ---- | ---- | -------- | -------- |
| `styleUrl` | `string \| StyleSpecification` | cấu hình từ host, sau đó hiển thị cảnh báo | Style của vector tile |
| `viewport` | `Partial<MapViewport>` | — | Camera được kiểm soát; kết hợp với `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | toàn cầu, mức thu phóng 1 | Giá trị mặc định khi không kiểm soát |
| `onViewportChange` | `(next: MapViewport) => void` | — | Mọi thao tác kéo, thu phóng và xoay |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Nhấp chuột trên canvas |
| `showNavigation` | `boolean` | `true` | Điều khiển thu phóng + la bàn |
| `showScale` | `boolean` | `true` | Điều khiển thước tỷ lệ |
| `showAttribution` | `boolean` | `true` | Điều khiển ghi nhận nguồn |
| `style` | `CSSProperties` | cao 400 px | **Truyền `height` tại đây** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Style theo từng giao diện |
| `messages` | `Partial<MapMessages>` | Tiếng Anh | Nhãn và văn bản trạng thái đã bản địa hóa |

Container mặc định cao 400 px trừ khi bạn chỉ định khác, và chiều cao được truyền vào `style` thay vì qua một prop riêng.

## `<MapMarker>` {#mapmarker}

Một ghim đánh dấu tại một tọa độ, được áp dụng giao diện mặc định và có thể thay thế hoàn toàn.

| Prop | Kiểu | Tác dụng |
| ---- | ---- | -------- |
| `longitude` / `latitude` | `number` | Vị trí |
| `color` | `string` | Màu tô; mặc định theo màu chính của giao diện |
| `children` | `ReactNode` | DOM tùy chỉnh thay cho ghim mặc định |
| `popup` | `ReactNode` | Nội dung popup, mở khi nhấp chuột |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Mặc định `bottom`, để mũi ghim nằm đúng trên tọa độ |
| `interactive` | `boolean` | Mặc định `true`. Đặt `false` cho nhãn trang trí: áp dụng `pointer-events: none` và `inert` lên phần tử gốc của marker MapLibre để thao tác nhấp đi xuyên qua, loại bỏ cây con khỏi thứ tự tab và cây trợ năng, đóng mọi popup đang mở và vô hiệu hóa `onClick` |
| `onClick` | `() => void` | Hàm xử lý khi nhấp xuyên qua |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="vi" />

## `<MapPointPicker>` {#mappointpicker}

Chọn tọa độ có kiểm soát bằng cách nhấp vào bản đồ, kéo marker hoặc thao tác "Select map centre" hỗ trợ điều hướng bằng bàn phím. `labels` bản địa hóa mọi nhãn của bộ chọn. `selectionZoom` (mặc định là 10) kiểm soát tiêu điểm sau khi chọn một điểm. `readOnly`, `showDetails`, `onClear` và `mapProps` có định kiểu giúp tùy biến bộ chọn mà không cần sao chép riêng cho từng ứng dụng. Kinh độ được cuộn vòng tại đường đổi ngày quốc tế; vĩ độ được xác thực trong khoảng [-90,90]. Giới hạn camera Mercator không bao giờ làm thay đổi tọa độ địa lý được lưu trữ. Trong các phép chiếu `globe` và `vertical-perspective`, thao tác nhấp hoặc kéo marker ra ngoài quả địa cầu hiển thị (vùng bầu trời) sẽ bị từ chối — các thao tác kéo không hợp lệ vẫn giữ nguyên độ lệch vị trí nắm giữ và hoàn nguyên về `value` trước đó (sử dụng `map.isPointOnSurface` khi khả dụng hoặc kiểm tra chiếu lại theo pixel CSS).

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

**Mã hóa địa lý ngược (reverse geocoding) là nhiệm vụ của ứng dụng host.** Bộ chọn nhận `geocodeResult` và `geocodeLoading` rồi hiển thị chúng; nó không biết phải truy vấn backend nào, và điều này là có chủ ý — nếu không, component sẽ mang theo sự phụ thuộc vào RPC client của một ứng dụng cụ thể.

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` vẽ các điểm của nó trong một lớp hình tròn MapLibre duy nhất. Bật `showLabels` để thêm một lớp ký hiệu hiển thị tên. Cả hai lớp đều dùng chung một nguồn GeoJSON.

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

Bảng màu mặc định bao phủ `active`, `pending`, `expired`, `disabled` và `retired`. Dùng `colorByStatus` để thêm hoặc ghi đè màu. `radius` mặc định là 6 pixel ở mọi mức thu phóng.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="vi" />

## `<MapPlaceSearch>` {#mapplacesearch}

Host cung cấp một hàm provider, thường là một lời gọi Netron. Component không biết gì về xác thực, thông tin đăng nhập của provider hay các dịch vụ công cộng. Chế độ mặc định `mode="submit"` chỉ thực hiện yêu cầu sau khi gửi rõ ràng; `mode="autocomplete"` bật tìm kiếm có debounce khi provider cho phép. Dữ liệu nhập mới sẽ hủy bỏ yêu cầu trước đó và các phản hồi cũ không thể ghi đè kết quả hiện tại. Thứ hạng của provider được giữ nguyên; các tọa độ không hợp lệ sẽ bị từ chối.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Mỗi kết quả có `id`, `label` và `point: { lng, lat }`. Các kiểu kết quả generic giúp bảo toàn metadata của provider. `labels`, `minLength`, `limit`, `debounceMs` và `disabled` dùng để cấu hình điều khiển. Truyền `searchKey` để giới hạn phạm vi các tìm kiếm đang chờ qua những lần thay đổi provider hoặc ngữ cảnh (thay đổi `searchKey` sẽ hủy các yêu cầu đang thực hiện và xóa gợi ý trong khi vẫn giữ văn bản nháp; chỉ thay đổi tham chiếu hàm `search` không làm hủy hoặc khởi động lại debounce). Dùng `inputValue` và `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) cho bản nháp được kiểm soát, và `onClearSelection(place)` để theo dõi thao tác xóa rõ ràng (nút Xóa hoặc phím Escape khi danh sách đang đóng — không bao giờ kích hoạt khi chỉnh sửa bản nháp, đóng danh sách hoặc thay đổi `searchKey`). Tự động hoàn thành sẽ tạm dừng trong quá trình gõ bộ gõ IME và dừng lại khi mất tiêu điểm (blur), xóa các gợi ý đang chờ để phản hồi cũ không thể xuất hiện lại ngay cả khi quay lại cùng provider và nội dung truy vấn. Trạng thái lỗi, kết quả trống và đang tải được phân biệt rõ ràng. Host nên lan truyền tín hiệu hủy bỏ xuống tầng truyền tải khi được hỗ trợ.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="vi" />

## Sắp xếp nhãn bản đồ (`placeMapLabels` & `placeMapLabelsOnMap`) {#map-label-placement}

Để định vị các nhãn bản đồ được sắp xếp theo độ ưu tiên tính bằng pixel CSS mà không chồng chéo lên nhau hoặc đè lên các điều khiển MapLibre, hãy import `placeMapLabels` và `placeMapLabelsOnMap` (cùng với `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect`) từ `@omnitron-dev/prism/components/map` (hoặc `@omnitron-dev/prism/components`):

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

## Lớp MapLibre tùy chỉnh và hàm hỗ trợ tọa độ {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` cũng tái xuất `useMap`, `MapSource`, `MapLayer` và `MapPopup` để xây dựng các lớp phủ GeoJSON/vector tùy chỉnh bên trong `<Map>`, cùng với các hàm hỗ trợ xác thực tọa độ `isMapPoint(value)` và `normalizeMapPoint(lng, lat)`.

## Liên quan {#related}

- [Danh mục component](./components.md) — phần còn lại của bộ widget.
- [Giao diện](./theme.md) — bảng màu mà các component này sử dụng.
