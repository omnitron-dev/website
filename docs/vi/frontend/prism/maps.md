---
sidebar_position: 8
id: "vi/frontend/prism/maps"
slug: "/vi/docs/frontend/prism/maps"
title: "Bản đồ"
description: "Bản đồ MapLibre tự lưu trữ, điểm đánh dấu, bộ chọn điểm và lớp vùng phủ."
locale: "vi"
canonicalId: "frontend/prism/maps"
canonicalSha256: "18e965034d03084b"
---

# Bản đồ {#maps}

Prism cung cấp các thành phần bản đồ tái sử dụng được xây dựng trên `react-map-gl/maplibre`. Chúng tự động áp dụng chủ đề của Prism và được thiết kế cho một nền tảng sử dụng nguồn tile riêng — Prism không tự động gửi yêu cầu tới các nhà cung cấp công khai. Ứng dụng chủ chịu trách nhiệm về mọi URL được tham chiếu trong style, phông chữ và nguồn tile của mình.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Nguồn tile là của riêng bạn {#the-tile-source-is-yours}

`<Map>` không bao giờ dự phòng sang một nhà cung cấp tile được lưu trữ sẵn. Một style phải đến từ một trong ba nguồn, theo thứ tự ưu tiên:

1. `styleUrl` chấp nhận một URL JSON của style hoặc một đối tượng `StyleSpecification` nội tuyến.
2. `styles={{ light, dark }}` cung cấp các style hoàn chỉnh cho cả hai chủ đề của Prism.
3. Ứng dụng chủ có thể chèn `window.__MAP_STYLE_URL__` khi khởi động.

Khi thiếu style, một cảnh báo có thể bản địa hóa sẽ hiển thị. Chỉ báo tiến trình theo dõi quá trình tải và cảnh báo sẽ báo cáo các lỗi từ nguồn dữ liệu.

Điểm vào của bản đồ đăng ký `pmtiles://` trước khi khởi tạo bản đồ. Hãy tham chiếu kho lưu trữ PMTiles được phục vụ qua HTTP của riêng bạn từ một nguồn vector hoặc raster trong style.

## `<Map>` {#map}

| Prop | Kiểu dữ liệu | Mặc định | Tác dụng |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | cấu hình của host, sau đó hiển thị cảnh báo | Style của vector tile |
| `viewport` | `Partial<MapViewport>` | — | Camera được kiểm soát; kết hợp với `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | toàn cầu, mức thu phóng 1 | Giá trị mặc định khi không được kiểm soát |
| `onViewportChange` | `(next: MapViewport) => void` | — | Kích hoạt sau mỗi lần kéo, thu phóng và xoay |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Nhấp chuột lên vùng vẽ bản đồ |
| `showNavigation` | `boolean` | `true` | Điều khiển thu phóng + la bàn |
| `showScale` | `boolean` | `true` | Điều khiển thước tỷ lệ |
| `showAttribution` | `boolean` | `true` | Điều khiển ghi nhận nguồn |
| `style` | `CSSProperties` | cao 400 px | **Truyền `height` tại đây** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Các style riêng theo chủ đề |
| `messages` | `Partial<MapMessages>` | Tiếng Anh | Nhãn và văn bản trạng thái đã được bản địa hóa |

Vùng chứa có chiều cao 400 px trừ khi bạn chỉ định khác, và chiều cao được truyền vào `style` thay vì một prop riêng.

## `<MapMarker>` {#mapmarker}

Một ghim đánh dấu tại một tọa độ, được áp dụng chủ đề theo mặc định và có thể thay thế hoàn toàn.

| Prop | Kiểu dữ liệu | Tác dụng |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Vị trí |
| `color` | `string` | Màu nền; mặc định là màu chính của chủ đề |
| `children` | `ReactNode` | DOM tùy chỉnh thay cho ghim mặc định |
| `popup` | `ReactNode` | Nội dung popup, mở khi nhấp chuột |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Mặc định là `bottom`, để đầu ghim nằm đúng trên tọa độ |
| `onClick` | `() => void` | Trình xử lý khi nhấp chuột |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="vi" />

## `<MapPointPicker>` {#mappointpicker}

Chọn tọa độ có kiểm soát bằng cách nhấp vào bản đồ, kéo điểm đánh dấu hoặc thao tác "Chọn tâm bản đồ" hỗ trợ bàn phím. `labels` bản địa hóa mọi nhãn của bộ chọn. `selectionZoom` (mặc định là 10) kiểm soát mức thu phóng lấy nét sau khi chọn điểm. `readOnly`, `showDetails`, `onClear` và `mapProps` định kiểu chặt chẽ giúp tùy biến bộ chọn mà không cần sao chép mã riêng cho từng ứng dụng. Kinh độ được cuộn vòng tại đường đổi ngày quốc tế; vĩ độ được xác thực trong khoảng [-90,90]. Giới hạn camera Mercator không bao giờ làm thay đổi tọa độ địa lý đã lưu.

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

**Reverse geocoding là nhiệm vụ của ứng dụng chủ.** Bộ chọn nhận `geocodeResult` và `geocodeLoading` rồi hiển thị chúng; nó không biết phải gọi backend nào, và điều này là có chủ ý — nếu không thành phần này sẽ mang theo sự phụ thuộc vào RPC client của một ứng dụng cụ thể.

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` vẽ các điểm của nó trong một lớp hình tròn MapLibre duy nhất. Bật `showLabels` để thêm một lớp ký hiệu cho tên gọi. Cả hai lớp đều sử dụng cùng một nguồn GeoJSON.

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

Bảng màu mặc định bao gồm `active`, `pending`, `expired`, `disabled` và `retired`. Sử dụng `colorByStatus` để thêm hoặc ghi đè màu sắc. `radius` mặc định là 6 pixel ở mọi mức thu phóng.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="vi" />

## `<MapPlaceSearch>` {#mapplacesearch}

Ứng dụng chủ cung cấp một hàm provider, thường là một lời gọi Netron. Thành phần này không có thông tin về xác thực, thông tin đăng nhập của nhà cung cấp hay các dịch vụ công khai. Chế độ mặc định `mode="submit"` chỉ thực hiện yêu cầu sau khi gửi rõ ràng; `mode="autocomplete"` kích hoạt tìm kiếm có debounce khi nhà cung cấp cho phép. Đầu vào mới sẽ hủy yêu cầu trước đó và các phản hồi cũ không thể thay thế kết quả hiện tại. Thứ tự xếp hạng của nhà cung cấp được giữ nguyên; các tọa độ không hợp lệ sẽ bị từ chối.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Mỗi kết quả có `id`, `label` và `point: { lng, lat }`. Các kiểu kết quả generic bảo toàn siêu dữ liệu của nhà cung cấp. `labels`, `minLength`, `limit`, `debounceMs` và `disabled` cấu hình điều khiển này. Trạng thái lỗi, kết quả trống và đang tải được phân biệt rõ ràng. Ứng dụng chủ nên truyền tín hiệu hủy xuống tầng truyền tải khi được hỗ trợ.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="vi" />

## Các lớp MapLibre tùy chỉnh và hàm hỗ trợ tọa độ {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` cũng tái xuất `useMap`, `MapSource`, `MapLayer` và `MapPopup` để xây dựng các lớp phủ GeoJSON/vector tùy chỉnh bên trong `<Map>`, cùng với các hàm hỗ trợ xác thực tọa độ `isMapPoint(value)` và `normalizeMapPoint(point)`.

## Liên quan {#related}

- [Danh mục thành phần](./components.md) — các widget còn lại trong bộ công cụ.
- [Chủ đề](./theme.md) — bảng màu mà các thành phần này sử dụng.
