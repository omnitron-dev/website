---
sidebar_position: 8
id: "vi/frontend/prism/maps"
slug: "/vi/docs/frontend/prism/maps"
title: "Bản đồ"
description: "Bản đồ MapLibre tự lưu trữ, điểm đánh dấu, bộ chọn điểm và lớp vùng phủ."
locale: "vi"
canonicalId: "frontend/prism/maps"
canonicalSha256: "e49dc4814b6c8522"
---

# Bản đồ {#maps}

Prism cung cấp các component bản đồ tái sử dụng được xây dựng trên `react-map-gl/maplibre`. Chúng tự động áp dụng theme của Prism và được thiết kế cho nền tảng tự quản lý dữ liệu tile của riêng mình — Prism không tự động gửi yêu cầu đến các nhà cung cấp công cộng. Ứng dụng host chịu trách nhiệm cho mọi URL được tham chiếu bởi các style, phông chữ và nguồn tile của mình.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Nguồn tile do bạn tự quản lý {#the-tile-source-is-yours}

`<Map>` không bao giờ dự phòng (fallback) về nhà cung cấp tile lưu trữ công cộng. Style phải đến từ một trong ba nguồn, theo thứ tự ưu tiên:

1. `styleUrl` nhận một URL trỏ đến file JSON style hoặc một `StyleSpecification` nội tuyến.
2. `styles={{ light, dark }}` cung cấp đầy đủ style cho cả hai theme của Prism.
3. Ứng dụng host có thể chèn `window.__MAP_STYLE_URL__` khi khởi động.

Khi thiếu style, component sẽ hiển thị một thông báo có thể bản địa hóa. Một chỉ báo tiến trình sẽ theo dõi quá trình tải và một cảnh báo sẽ báo cáo các lỗi từ nguồn dữ liệu.

Việc import `@omnitron-dev/prism/components/map` không kéo theo `maplibre-gl` hay `pmtiles` tại thời điểm import. Khi mount một `<Map>` đã cấu hình, component sẽ tự động tải động `maplibre-gl` và `pmtiles` một lần duy nhất và đăng ký giao thức `pmtiles://` trước khi đọc style của nó. Hãy tham chiếu kho lưu trữ PMTiles được phục vụ qua HTTP của riêng bạn từ một nguồn vector hoặc raster trong style. Nếu bạn truyền prop `mapLib` tùy chỉnh, hãy đăng ký mọi giao thức cần thiết trên engine đó trước khi mount.

## `<Map>` {#map}

| Thuộc tính | Kiểu | Mặc định | Tác dụng |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | cấu hình từ host, sau đó là cảnh báo | Style của vector tile |
| `viewport` | `Partial<MapViewport>` | — | Camera được kiểm soát; dùng cùng `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | toàn thế giới, zoom 1 | Giá trị mặc định khi không kiểm soát |
| `onViewportChange` | `(next: MapViewport) => void` | — | Mọi thao tác kéo, thu phóng và xoay |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Nhấp chuột trên canvas |
| `showNavigation` | `boolean` | `true` | Điều khiển thu phóng + la bàn |
| `showScale` | `boolean` | `true` | Thước tỷ lệ |
| `showAttribution` | `boolean` | `true` | Thông tin ghi công nguồn dữ liệu |
| `style` | `CSSProperties` | cao 400 px | **Truyền `height` tại đây** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Các style riêng theo từng theme |
| `messages` | `Partial<MapMessages>` | Tiếng Anh | Nhãn và văn bản trạng thái đã bản địa hóa |

Khung chứa mặc định cao 400 px trừ khi bạn chỉ định khác, và chiều cao được truyền qua `style` thay vì một prop riêng biệt.

## `<MapMarker>` {#mapmarker}

Một ghim đánh dấu tại một tọa độ, được áp dụng theme theo mặc định và có thể thay thế hoàn toàn.

| Thuộc tính | Kiểu | Tác dụng |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Vị trí |
| `color` | `string` | Màu tô; mặc định theo màu chính của theme |
| `children` | `ReactNode` | DOM tùy chỉnh thay cho ghim mặc định |
| `popup` | `ReactNode` | Nội dung popup, mở khi nhấp chuột |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Mặc định `bottom`, để mũi ghim nằm đúng tại tọa độ |
| `interactive` | `boolean` | Mặc định `true`. Đặt `false` cho các nhãn trang trí: áp dụng `pointer-events: none` và `inert` lên phần tử host của marker MapLibre để lượt nhấp xuyên qua, loại bỏ cây con khỏi thứ tự tab và cây trợ năng (accessibility tree), đóng mọi popup đang mở và vô hiệu hóa `onClick` |
| `onClick` | `() => void` | Trình xử lý khi nhấp chuột |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="vi" />

## `<MapPointPicker>` {#mappointpicker}

Chọn tọa độ có kiểm soát bằng cách nhấp trên bản đồ, kéo marker hoặc dùng thao tác "Chọn tâm bản đồ" hỗ trợ bàn phím. `labels` bản địa hóa toàn bộ nhãn của bộ chọn. `selectionZoom` (mặc định là 10) kiểm soát mức thu phóng sau khi chọn một điểm. `readOnly`, `showDetails`, `onClear` và prop `mapProps` có định kiểu giúp tùy biến bộ chọn mà không cần sao chép mã riêng cho từng ứng dụng. Kinh độ được chuẩn hóa vòng qua đường đổi ngày quốc tế (antimeridian); vĩ độ được kiểm tra hợp lệ trong khoảng [-90,90]. Giới hạn camera Mercator không bao giờ làm thay đổi tọa độ địa lý đã lưu.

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

**Mã hóa địa lý ngược (reverse geocoding) là nhiệm vụ của ứng dụng host.** Bộ chọn nhận vào `geocodeResult` và `geocodeLoading` rồi hiển thị chúng; component cố ý không biết phải gọi tới backend nào — nếu không, nó sẽ phải mang theo sự phụ thuộc vào RPC client của một ứng dụng cụ thể.

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` vẽ các điểm của nó trong một lớp circle duy nhất của MapLibre. Bật `showLabels` để thêm một lớp symbol cho tên hiển thị. Cả hai lớp đều dùng chung một nguồn GeoJSON.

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

Bảng màu mặc định bao gồm `active`, `pending`, `expired`, `disabled` và `retired`. Dùng `colorByStatus` để thêm mới hoặc ghi đè màu sắc. `radius` mặc định là 6 pixel ở mọi mức thu phóng.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="vi" />

## `<MapPlaceSearch>` {#mapplacesearch}

Ứng dụng host cung cấp một hàm provider, thường là một lệnh gọi Netron. Component không biết gì về xác thực, thông tin đăng nhập của provider hay các dịch vụ công cộng. Chế độ mặc định `mode="submit"` chỉ thực hiện yêu cầu sau khi người dùng chủ động gửi; `mode="autocomplete"` kích hoạt tìm kiếm có debounce khi provider cho phép. Dữ liệu nhập mới sẽ hủy yêu cầu trước đó, và các phản hồi cũ không thể ghi đè kết quả hiện tại. Thứ tự xếp hạng của provider được giữ nguyên; các tọa độ không hợp lệ sẽ bị từ chối.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Mỗi kết quả đều có `id`, `label` và `point: { lng, lat }`. Các kiểu dữ liệu generic cho kết quả giúp bảo toàn metadata từ provider. `labels`, `minLength`, `limit`, `debounceMs` và `disabled` dùng để cấu hình điều khiển. Truyền `searchKey` để cô lập phạm vi các tìm kiếm đang chờ xử lý khi provider hoặc ngữ cảnh thay đổi (thay đổi `searchKey` sẽ hủy các yêu cầu đang chạy và xóa gợi ý nhưng vẫn giữ lại văn bản nháp; riêng việc thay đổi tham chiếu hàm `search` không hủy hoặc khởi động lại debounce). Dùng `inputValue` và `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) cho văn bản nháp được kiểm soát, và `onClearSelection(place)` để theo dõi các lần xóa chủ động (nút Xóa hoặc phím Escape khi danh sách đang đóng — không bao giờ kích hoạt khi chỉnh sửa bản nháp, đóng danh sách hoặc thay đổi `searchKey`). Tính năng tự động hoàn thành (autocomplete) tạm dừng trong lúc nhập liệu bằng bộ gõ IME và dừng lại khi mất tiêu điểm (blur), đồng thời xóa các gợi ý đang chờ để phản hồi cũ không thể xuất hiện trở lại ngay cả khi quay lại cùng một provider và chuỗi truy vấn. Các trạng thái lỗi, kết quả rỗng và đang tải được phân tách rõ ràng. Ứng dụng host nên truyền tín hiệu hủy (abort) xuống tầng vận chuyển (transport) khi được hỗ trợ.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="vi" />

## Các lớp MapLibre tùy chỉnh và hàm hỗ trợ tọa độ {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` cũng tái xuất `useMap`, `MapSource`, `MapLayer` và `MapPopup` để xây dựng các lớp phủ GeoJSON/vector tùy chỉnh bên trong `<Map>`, cùng với các hàm hỗ trợ kiểm tra tọa độ hợp lệ `isMapPoint(value)` và `normalizeMapPoint(point)`.

## Liên quan {#related}

- [Danh mục component](./components.md) — phần còn lại của bộ widget.
- [Theme](./theme.md) — bảng màu mà các component này sử dụng.
