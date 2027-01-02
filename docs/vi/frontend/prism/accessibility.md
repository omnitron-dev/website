---
id: "vi/frontend/prism/accessibility"
slug: "/vi/docs/frontend/prism/accessibility"
title: "Khả năng tiếp cận"
description: "Mô phỏng thị lực, tương tác bàn phím và xây dựng giao diện dễ tiếp cận với Prism."
locale: "vi"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "caa8a2526259d517"
---

# Khả năng tiếp cận {#accessibility}

Subpath khả năng tiếp cận của Prism xuất khẩu các công cụ **mô phỏng thị lực**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` và
`VISION_MODE_OPTIONS`. Các tiện ích ARIA tổng quát, liên kết bỏ qua (skip-link), focus và bàn phím
nằm trên `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` và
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
`achromatopsia`. Hook này cũng cung cấp `toggle`, `reset` và `isFiltered`.
Provider cài đặt các bộ lọc SVG và áp dụng chế độ đã chọn trên toàn cục.
Hãy sử dụng nó trên giao diện phát triển hoặc xem trước cùng một nút đặt lại dễ thấy.

| Tùy chọn Provider | Ý nghĩa |
| --- | --- |
| `defaultMode` | Chế độ ban đầu khi không có tùy chọn lưu trữ nào được ưu tiên |
| `storageKey` | Khóa lưu trữ; mặc định là `prism-vision-mode` |
| `disablePersistence` | Khởi động mà không đọc hoặc ghi tùy chọn đã lưu |
| `attributeName` | Thuộc tính dùng cho bộ lọc; mặc định là `data-vision` |

Mô phỏng giúp phát hiện các điểm phân biệt phụ thuộc vào màu sắc. Nó không đo
độ tương phản, không xác lập mức độ tuân thủ và không thay thế cho việc kiểm thử
bàn phím cũng như công nghệ hỗ trợ.

## Xây dựng màn hình dễ tiếp cận {#compose-accessible-screens}

| Bề mặt | Trách nhiệm của ứng dụng |
| --- | --- |
| Thao tác chỉ dùng biểu tượng | Cung cấp tên truy cập rõ ràng như `aria-label`; dùng [`iconFocusRingProps`](./theme.md#mixins) cho vòng focus biểu tượng hình tròn gọn gàng |
| Ô nhập liệu | Liên kết nhãn và mô tả; kết nối thông báo lỗi xác thực với trường nhập liệu |
| Hộp thoại và ngăn kéo (drawer) | Kiểm tra focus ban đầu, hành vi phím Escape và khôi phục focus; các `Drawer` tạm thời tự động gắn `aria-labelledby` từ `title` hiển thị, hỗ trợ `closeLabel` đã bản địa hóa, bắt buộc nút đóng kích thước `44 × 44` px và nhận mảng `fallbackFocusRef` theo thứ tự thông qua `useOverlayFocusReturn` (kiểm tra `visualViewport`, vùng cuộn bị cắt xén và phần tử sticky chồng lấn) |
| Bảng và so sánh | Giữ nguyên tiêu đề; hiển thị trạng thái sắp xếp, bản địa hóa hộp kiểm của `AdminDataTable` bằng `selectionLabels`, truyền `viewportRef` khi ngăn kéo chi tiết hàng cần fallback focus bền vững qua các lần làm mới/trạng thái trống, cung cấp khóa hàng ổn định (`rowKey` hoặc `row.id`) để `AdminDataTable` bảo toàn focus bàn phím qua các lần cập nhật `refreshing` chạy nền (kể cả bên trong các hàng chi tiết có khóa đang mở rộng) và chuyển trang (kể cả các trang trở nên trống), tận dụng tính năng tự động cuộn ngang để lộ các điều khiển `:focus-visible` bị khuất và tự xuống dòng các thao tác hàng loạt ở cỡ chữ 200%, đồng thời dùng [`ComparisonScale`](./components.md#table) cho các phép so sánh số có chung dải giá trị |
| Mục tiêu tương tác và điều khiển bị vô hiệu hóa | Các liên kết breadcrumb bắt buộc vùng chạm `24 × 24` px; `Tabs` có thể cuộn dùng viền focus thụt vào (`outlineOffset: -4`) và hủy khôi phục focus khi đóng bị trì hoãn nếu focus di chuyển sang nơi khác; `ConfirmDialog` chuyển focus lên `[role="dialog"]` khi `busy` hoặc `disabled` vô hiệu hóa nút thao tác đang được focus để phím `Escape` vẫn giữ tác dụng bên trong hộp thoại; `FilterToolbar` hiển thị `aria-pressed` trên các chip boolean và ranh giới `<fieldset>`/`<legend>` trên các khoảng giá trị số; `DurationPicker` báo cáo bản nháp không hợp lệ qua `onValidityChange` và `role="alert"`; các thao tác thanh công cụ `Editor` không khả dụng bị vô hiệu hóa thực sự và được bỏ qua theo thứ tự Tab; đặt `interactive={false}` trên các nhãn [`MapMarker`](./maps.md#mapmarker) mang tính trang trí để áp dụng `inert` |
| Kết quả bất đồng bộ | Cung cấp trạng thái đang tải, trống và thất bại; thông báo các thay đổi có ý nghĩa |
| Màu trạng thái | Bổ sung văn bản hoặc hình dạng biểu tượng bên cạnh màu sắc |
| Chuyển động | Tôn trọng tùy chọn giảm chuyển động (`FormAlert` `autoScroll` chuyển sang `'instant'` và `Drawer` tạm thời dùng `transitionDuration={0}` khi `prefers-reduced-motion: reduce`) |

Hãy bắt đầu từ ngữ nghĩa của điều khiển nền tảng. Tránh thay thế một
button bằng thẻ `div` có thể nhấp. Các renderer và slot tùy chỉnh có thể làm mất
ngữ nghĩa mà component mặc định cung cấp, vì vậy hãy kiểm thử tổ hợp cuối cùng.

## Menu và popover {#menus-and-popovers}

Với `createPrismTheme` hoặc `PrismProvider`, các menu, danh sách thả xuống Select và
popover sẽ giải phóng thao tác trỏ ngay khi `open` chuyển thành `false`. Hoạt ảnh thoát
của chúng có thể chạy tiếp trong DOM cho đến khi kết thúc, nhưng lần nhấp tiếp theo vào điều khiển kế cận
sẽ hoạt động ngay lập tức. Các lớp phủ đang mở vẫn giữ nguyên hành vi click-away, điều hướng bàn phím
và khôi phục focus của MUI. Đóng một menu bên trong hộp thoại vẫn giữ
hộp thoại cha ở trạng thái modal.

Hãy giữ phần tử kích hoạt luôn được mount và đặt cho nó một tên truy cập. Sử dụng hành vi
Escape và khôi phục focus gốc; việc tắt chúng để bù đắp cho
hoạt ảnh có thể khiến người dùng bàn phím bị mắc kẹt. Các thành phần `Select`, `TextField` (với
`select`), `Field.Select`, bộ chọn đơn vị của `DurationPicker` và các menu phân trang bảng của Prism
cũng đặt lại roving focus của menu về tùy chọn đang được chọn khi nhấn Escape rồi mở lại nhanh
mà không cần mount lại trường. Trong `AdminDataTable`, bất kỳ menu số hàng mỗi trang nào đang mở qua portal
sẽ bị đóng ngay lập tức
nếu một thao tác đọc làm gián đoạn nó. Khi một tương tác cần ẩn trực quan ngay lập tức,
`Menu` của MUI được xuất khẩu từ `@omnitron-dev/prism/ui` chấp nhận
`transitionDuration={{ exit: 0 }}` thông qua API công khai thông thường của nó.

Hãy kiểm thử lần nhấp đầu tiên sau khi chọn, việc mở lại ngay lập tức, nhấn Escape theo sau
bởi Tab, và các menu bên trong hộp thoại. Một bài kiểm thử thử lại lần nhấp bị chặn cho đến khi
hoạt ảnh kết thúc có thể che giấu lỗi mất lần nhấp đầu tiên.

## Vòng lặp xác minh {#verification-loop}

Điều hướng qua một màn hình đại diện chỉ bằng Tab, Shift+Tab, Enter, Space
và Escape. Kiểm tra hiển thị focus ở cả hai theme, sau đó kiểm thử thu phóng và khung nhìn hẹp.
Chạy bộ kiểm thử `pnpm -F @omnitron-dev/prism test:a11y` của kho mã nguồn
cho ứng dụng kiểm thử của nó và bổ sung kiểm tra cho các màn hình của riêng bạn.
Đọc [Kiểm thử React](../../testing/react.md) để xem các ví dụ ở cấp độ component.
