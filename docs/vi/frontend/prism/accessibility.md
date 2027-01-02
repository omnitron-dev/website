---
id: "vi/frontend/prism/accessibility"
slug: "/vi/docs/frontend/prism/accessibility"
title: "Khả năng tiếp cận"
description: "Mô phỏng thị giác, tương tác bàn phím và xây dựng giao diện dễ tiếp cận với Prism."
locale: "vi"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1bebba442f335ccb"
---

# Khả năng tiếp cận {#accessibility}

Subpath khả năng tiếp cận của Prism export các công cụ **mô phỏng thị giác**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` và
`VISION_MODE_OPTIONS`. Các helper chung cho ARIA, skip-link, tiêu điểm (focus) và bàn phím
nằm trên `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown`, và
`useOverlayFocusReturn`). Khả năng tiếp cận của component cũng phụ thuộc vào nhãn,
ngữ nghĩa và hành vi focus do ứng dụng cung cấp.

## Mô phỏng nhận thức màu sắc {#simulate-colour-perception}

```tsx
import {
  VisionModeProvider, useVisionMode, VISION_MODE_OPTIONS,
  type VisionMode,
} from '@omnitron-dev/prism/accessibility';

function VisionSelector() {
  const { mode, setMode } = useVisionMode();
  return (
    <label>
      Vision simulation
      <select value={mode} onChange={(event) => setMode(event.target.value as VisionMode)}>
        {VISION_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Preview() {
  return (
    <VisionModeProvider defaultMode="normal" disablePersistence>
      <VisionSelector />
      <p>Review your application controls in each mode.</p>
    </VisionModeProvider>
  );
}
```

Các chế độ bao gồm `normal`, `protanopia`, `deuteranopia`, `tritanopia` và
`achromatopsia`. Hook cũng cung cấp `toggle`, `reset` và `isFiltered`.
Provider cài đặt các bộ lọc SVG và áp dụng chế độ đã chọn trên toàn cục.
Hãy sử dụng nó trong môi trường phát triển hoặc xem trước cùng với một nút đặt lại hiển thị rõ ràng.

| Tùy chọn Provider | Ý nghĩa |
| --- | --- |
| `defaultMode` | Chế độ ban đầu khi chưa có tùy chọn lưu trữ nào được ưu tiên |
| `storageKey` | Khóa lưu trữ; mặc định là `prism-vision-mode` |
| `disablePersistence` | Khởi chạy mà không đọc hoặc ghi tùy chọn đã lưu |
| `attributeName` | Thuộc tính dùng cho bộ lọc; mặc định là `data-vision` |

Việc mô phỏng giúp phát hiện các điểm phân biệt phụ thuộc vào màu sắc. Nó không đo
độ tương phản, không xác lập mức độ tuân thủ chuẩn và không thay thế cho việc kiểm thử bằng bàn phím hay công nghệ hỗ trợ.

## Xây dựng màn hình dễ tiếp cận {#compose-accessible-screens}

| Thành phần bề mặt | Trách nhiệm của ứng dụng |
| --- | --- |
| Hành động chỉ có biểu tượng | Cung cấp tên tiếp cận rõ ràng như `aria-label`; dùng [`iconFocusRingProps`](./theme.md#mixins) cho vòng focus hình tròn nhỏ gọn quanh biểu tượng |
| Trường nhập liệu | Liên kết nhãn và mô tả; gắn thông báo lỗi xác thực vào trường tương ứng |
| Hộp thoại và drawer | Kiểm tra focus ban đầu, hành vi phím Escape và khôi phục focus |
| Bảng và so sánh | Giữ nguyên tiêu đề cột; hiển thị trạng thái sắp xếp, bản địa hóa các hộp kiểm của `AdminDataTable` bằng `selectionLabels`, cung cấp khóa hàng ổn định (`rowKey` hoặc `row.id`) để `AdminDataTable` có thể neo và khôi phục focus bàn phím qua các lần cập nhật nền `refreshing` (bao gồm cả bên trong các hàng chi tiết đã mở rộng có khóa) và qua các chuyển trang bằng bàn phím (bao gồm cả các trang trở nên trống), đồng thời dùng [`ComparisonScale`](./components.md#table) cho các phép so sánh số theo dải chung |
| Vùng tương tác và điều khiển bị vô hiệu hóa | Các liên kết breadcrumb đảm bảo vùng chạm `24 × 24` px; `Tabs` có thể cuộn sử dụng viền focus thụt vào trong (`outlineOffset: -4`) để vòng focus không bị cắt ở hai mép vùng cuộn; `ConfirmDialog` chuyển focus sang `[role="dialog"]` khi trạng thái bận vô hiệu hóa nút hành động để phím `Escape` vẫn hoạt động bên trong hộp thoại; các hành động không khả dụng trên thanh công cụ `Editor` được vô hiệu hóa thực sự và bỏ qua trong thứ tự Tab; đặt `interactive={false}` cho các nhãn trang trí của [`MapMarker`](./maps.md#mapmarker) để áp dụng `inert` |
| Kết quả bất đồng bộ | Cung cấp trạng thái đang tải, trống và lỗi; thông báo các thay đổi quan trọng cho trình đọc màn hình |
| Màu trạng thái | Bổ sung văn bản hoặc hình dạng biểu tượng bên cạnh màu sắc |
| Chuyển động | Tôn trọng tùy chọn giảm chuyển động |

Hãy bắt đầu từ ngữ nghĩa của phần tử điều khiển nền tảng. Tránh thay thế một
nút bấm bằng một thẻ `div` có thể nhấp. Các renderer tùy chỉnh và slot có thể làm mất
ngữ nghĩa mà component mặc định cung cấp, vì vậy hãy kiểm thử cấu trúc kết hợp cuối cùng.

## Menu và popover {#menus-and-popovers}

Khi dùng `createPrismTheme` hoặc `PrismProvider`, các menu, danh sách thả xuống Select và
popover sẽ giải phóng tương tác con trỏ ngay khi `open` chuyển thành `false`. Hiệu ứng thoát
của chúng có thể chạy tiếp trong DOM để hoàn tất, nhưng cú nhấp tiếp theo vào một điều khiển lân cận
sẽ hoạt động ngay lập tức. Các lớp phủ đang mở vẫn giữ hành vi nhấp ra ngoài, điều hướng bàn phím
và khôi phục focus của MUI. Đóng một menu bên trong hộp thoại vẫn giữ nguyên trạng thái modal của hộp thoại cha.

Giữ cho phần tử kích hoạt luôn được mount và gắn cho nó một tên tiếp cận rõ ràng. Sử dụng hành vi
Escape và khôi phục focus gốc; việc tắt hành vi này để bù đắp cho hiệu ứng
có thể khiến người dùng bàn phím bị mắc kẹt. Các menu `Select`, `TextField` (với
`select`), `Field.Select` và phân trang bảng của Prism cũng đặt lại focus di động trong menu
về tùy chọn đang được chọn khi nhấn Escape và mở lại nhanh mà không cần mount lại
trường đó. Trong `AdminDataTable`, mọi menu chọn số hàng mỗi trang được render qua portal đang mở sẽ bị đóng
ngay lập tức nếu có thao tác đọc dữ liệu làm gián đoạn. Khi một tương tác cần ẩn hiển thị ngay lập tức, `Menu` của MUI được export từ `@omnitron-dev/prism/ui` hỗ trợ nhận
`transitionDuration={{ exit: 0 }}` thông qua API công khai thông thường của nó.

Hãy kiểm thử cú nhấp đầu tiên ngay sau khi chọn, mở lại tức thì, nhấn Escape rồi
Tab, và menu bên trong hộp thoại. Một bài kiểm thử tự động thử lại cú nhấp bị chặn cho đến khi
hiệu ứng kết thúc có thể che giấu lỗi mất cú nhấp đầu tiên.

## Vòng lặp xác minh {#verification-loop}

Điều hướng qua một màn hình đại diện chỉ bằng Tab, Shift+Tab, Enter, Space
và Escape. Kiểm tra vòng focus hiển thị ở cả hai giao diện, sau đó kiểm tra thu phóng và khung nhìn
hẹp. Chạy bộ kiểm thử `pnpm -F @omnitron-dev/prism test:a11y` của repository
cho ứng dụng kiểm thử và bổ sung các bài kiểm tra cho màn hình của riêng bạn.
Đọc [Kiểm thử React](../../testing/react.md) để xem các ví dụ ở cấp độ component.
