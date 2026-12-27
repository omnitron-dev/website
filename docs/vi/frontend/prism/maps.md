---
sidebar_position: 8
id: "vi/frontend/prism/maps"
slug: "/vi/docs/frontend/prism/maps"
title: "Bản đồ"
description: "Bản đồ MapLibre tự lưu trữ, điểm đánh dấu, bộ chọn tọa độ và lớp vùng phủ."
locale: "vi"
canonicalId: "frontend/prism/maps"
canonicalSha256: "d0820911bd847a58"
---

# Bản đồ {#maps}

Prism cung cấp các thành phần bản đồ có thể tái sử dụng, được xây dựng trên `react-map-gl/maplibre`. Chúng tự động kế thừa giao diện Prism và được thiết kế cho một nền tảng tự quản lý dữ liệu tile của riêng mình — Prism không tự động gửi yêu cầu đến các nhà cung cấp công cộng. Ứng dụng chủ (host) chịu trách nhiệm về mọi URL được tham chiếu bởi style, phông chữ và nguồn tile của bản đồ.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Nguồn tile thuộc quyền kiểm soát của bạn {#the-tile-source-is-yours}

`<Map>` không bao giờ tự động quay về (fallback) một nhà cung cấp tile lưu trữ công cộng. Style phải đến từ một trong ba nguồn, theo thứ tự ưu tiên:

1. `styleUrl` nhận một URL style JSON hoặc một đối tượng `StyleSpecification` nội tuyến.
2. `styles={{ light, dark }}` cung cấp đầy đủ style cho cả hai giao diện sáng và tối của Prism.
3. Ứng dụng chủ có thể chèn `window.__MAP_STYLE_URL__` khi khởi động.

Khi thiếu style, thành phần sẽ hiển thị một thông báo lỗi có thể bản địa hóa. Một chỉ báo tiến trình theo dõi trạng thái tải và một cảnh báo sẽ báo cáo lỗi từ nguồn dữ liệu.

Điểm vào bản đồ đăng ký giao thức `pmtiles://` trước khi khởi tạo bản đồ. Hãy tham chiếu kho lưu trữ PMTiles tự phục vụ qua HTTP của bạn từ một nguồn vector hoặc raster trong style.

## `<Map>` {#map}

| Thuộc tính | Kiểu | Mặc định | Tác dụng |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | cấu hình từ host, sau đó hiển thị cảnh báo | Style của vector tile |
| `viewport` | `Partial<MapViewport>` | — | Camera được kiểm soát; dùng kèm với `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | toàn cầu, mức thu phóng 1 | Giá trị mặc định khi không kiểm soát |
| `onViewportChange` | `(next: MapViewport) => void` | — | Kích hoạt sau mỗi lần kéo, thu phóng và xoay |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Nhấp chuột trên canvas bản đồ |
| `showNavigation` | `boolean` | `true` | Điều khiển thu phóng và la bàn |
| `showScale` | `boolean` | `true` | Thanh thước tỷ lệ |
| `showAttribution` | `boolean` | `true` | Thông tin ghi công nguồn dữ liệu |
| `style` | `CSSProperties` | cao 400 px | **Truyền `height` tại đây** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Style riêng cho từng giao diện |
| `messages` | `Partial<MapMessages>` | Tiếng Anh | Văn bản nhãn và trạng thái đã bản địa hóa |

Vùng chứa có chiều cao mặc định 400 px trừ khi bạn chỉ định khác, và chiều cao được truyền qua `style` thay vì một prop riêng biệt.

## `<MapMarker>` {#mapmarker}

Một ghim đánh dấu tại tọa độ xác định, mang giao diện mặc định theo theme và có thể thay thế hoàn toàn.

| Thuộc tính | Kiểu | Tác dụng |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Vị trí |
| `color` | `string` | Màu tô; mặc định là màu chính (primary) của theme |
| `children` | `ReactNode` | DOM tùy chỉnh thay thế cho ghim mặc định |
| `popup` | `ReactNode` | Nội dung popup, mở khi nhấp vào |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Mặc định `bottom`, để đầu nhọn của ghim nằm đúng tại tọa độ |
| `onClick` | `() => void` | Hàm xử lý khi nhấp chuột |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="vi" />

## `<MapPointPicker>` {#mappointpicker}

Chọn tọa độ có kiểm soát bằng cách nhấp lên bản đồ, kéo điểm đánh dấu hoặc sử dụng thao tác "Select map centre" hỗ trợ bàn phím. `labels` bản địa hóa mọi nhãn của bộ chọn. `selectionZoom` (mặc định là 10) điều khiển mức thu phóng tập trung sau khi chọn một điểm. `readOnly`, `showDetails`, `onClear` và `mapProps` có kiểu đầy đủ giúp điều chỉnh bộ chọn mà không cần tạo bản sao riêng cho từng ứng dụng. Kinh độ được cuộn vòng tại đường đổi ngày quốc tế (antimeridian); vĩ độ được xác thực trong khoảng [-90,90]. Giới hạn camera Mercator không bao giờ làm thay đổi tọa độ địa lý được lưu trữ.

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

**Giải mã địa chỉ ngược (reverse geocoding) là nhiệm vụ của ứng dụng chủ.** Bộ chọn nhận `geocodeResult` và `geocodeLoading` rồi hiển thị chúng; nó không biết cần gọi tới backend nào, và điều này là có chủ đích — nếu không, thành phần sẽ bị phụ thuộc vào RPC client của một ứng dụng cụ thể.

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` vẽ các điểm của nó trong một lớp hình tròn (circle layer) MapLibre duy nhất. Bật `showLabels` để thêm một lớp ký hiệu (symbol layer) hiển thị tên. Cả hai lớp đều sử dụng cùng một nguồn GeoJSON.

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

Bảng màu mặc định bao gồm `active`, `pending`, `expired`, `disabled` và `retired`. Dùng `colorByStatus` để thêm hoặc ghi đè màu sắc. `radius` mặc định là 6 pixel ở mọi mức thu phóng.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="vi" />

## `<MapPlaceSearch>` {#mapplacesearch}

Ứng dụng chủ cung cấp một hàm provider, thường là một lệnh gọi Netron. Thành phần này không biết về xác thực, thông tin đăng nhập của provider hay các dịch vụ công cộng. Chế độ mặc định `mode="submit"` chỉ thực hiện yêu cầu sau khi người dùng chủ động gửi; `mode="autocomplete"` bật tìm kiếm có debounce khi provider cho phép. Dữ liệu nhập mới sẽ hủy yêu cầu trước đó và các phản hồi cũ không thể ghi đè kết quả hiện tại. Thứ tự xếp hạng của provider được giữ nguyên; các tọa độ không hợp lệ sẽ bị loại bỏ.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Mỗi kết quả có `id`, `label` và `point: { lng, lat }`. Các kiểu kết quả generic bảo toàn siêu dữ liệu từ provider. `labels`, `minLength`, `limit`, `debounceMs` và `disabled` dùng để cấu hình điều khiển. Các trạng thái lỗi, không có kết quả và đang tải được phân tách rõ ràng. Ứng dụng chủ nên truyền tín hiệu hủy (abort) xuống lớp truyền tải khi được hỗ trợ.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="vi" />

## Tài liệu liên quan {#related}

- [Danh mục thành phần](./components.md) — phần còn lại của bộ widget.
- [Giao diện](./theme.md) — bảng màu mà các thành phần này sử dụng.
