---
id: "vi/frontend/prism/accessibility"
slug: "/vi/docs/frontend/prism/accessibility"
title: "Khả năng truy cập"
description: "Mô phỏng thị giác, tương tác bàn phím và xây dựng giao diện hỗ trợ truy cập cùng Prism."
locale: "vi"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "5ff5bc6cf3dbbde0"
---

# Khả năng truy cập {#accessibility}

Subpath trợ năng của Prism export các công cụ **mô phỏng thị giác**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` và
`VISION_MODE_OPTIONS`. Các helper chung cho ARIA, skip-link, focus và bàn phím
nằm trên `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` và
`useOverlayFocusReturn`). Khả năng truy cập của component cũng phụ thuộc vào
nhãn, ngữ nghĩa và hành vi focus do ứng dụng cung cấp.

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
Provider cài đặt các bộ lọc SVG và áp dụng chế độ đã chọn trên phạm vi toàn cục.
Hãy sử dụng nó trong môi trường phát triển hoặc xem trước cùng với một điều khiển
đặt lại hiển thị rõ ràng.

| Tùy chọn Provider | Ý nghĩa |
| --- | --- |
| `defaultMode` | Chế độ ban đầu khi chưa có tùy chọn lưu trữ nào được ưu tiên |
| `storageKey` | Khóa lưu trữ; mặc định là `prism-vision-mode` |
| `disablePersistence` | Khởi động mà không đọc hoặc ghi tùy chọn đã lưu |
| `attributeName` | Thuộc tính dùng cho bộ lọc; mặc định là `data-vision` |

Việc mô phỏng giúp phát hiện các điểm phân biệt phụ thuộc vào màu sắc. Nó không
đo độ tương phản, không xác nhận mức độ tuân thủ và không thay thế cho việc
kiểm thử bằng bàn phím hay công nghệ hỗ trợ.

## Xây dựng màn hình hỗ trợ truy cập {#compose-accessible-screens}

| Bề mặt | Trách nhiệm của ứng dụng |
| --- | --- |
| Thao tác chỉ có biểu tượng | Cung cấp tên truy cập rõ ràng như `aria-label`; dùng [`iconFocusRingProps`](./theme.md#mixins) cho vòng focus tròn gọn quanh biểu tượng |
| Trường nhập liệu | Liên kết nhãn và mô tả; kết nối thông báo lỗi xác thực vào trường tương ứng |
| Hộp thoại và drawer | Kiểm tra focus ban đầu, hành vi phím Escape và khôi phục focus; các `Drawer` tạm thời tự động gắn `aria-labelledby` từ `title` hiển thị, hỗ trợ `closeLabel` đã bản địa hóa, áp dụng kích thước tối thiểu `44 × 44` px cho nút đóng và nhận mảng `fallbackFocusRef` theo thứ tự thông qua `useOverlayFocusReturn` (kiểm tra `visualViewport`, vùng cuộn bị cắt và phần tử sticky đè lên) |
| Bảng & so sánh | Bảo toàn các tiêu đề cột; hiển thị trạng thái sắp xếp, bản địa hóa checkbox của `AdminDataTable` bằng `selectionLabels`, truyền `viewportRef` khi drawer chi tiết hàng cần fallback focus bền vững qua các lần làm mới/trạng thái rỗng, cung cấp khóa hàng ổn định (`rowKey` hoặc `row.id`) để `AdminDataTable` giữ nguyên focus bàn phím và các chỉnh sửa ô chưa lưu qua các cập nhật `refreshing` chạy nền, thao tác mở rộng/sắp xếp hàng (các hàng `detail:` ngang hàng phẳng), điều khiển header bị vô hiệu hóa, thao tác hàng loạt biến mất và chuyển trang (bao gồm cả các trang trở nên rỗng), tận dụng tính năng tự động cuộn ngang để lộ các điều khiển `:focus-visible` bị khuất và `scrollMarginBlock` bọc các thao tác hàng loạt ở kích thước chữ 200%, đồng thời sử dụng [`ComparisonScale`](./components.md#table) cho các phép so sánh số có chung dải giá trị |
| Vùng tương tác & điều khiển bị vô hiệu hóa | Các liên kết breadcrumb đảm bảo vùng chạm tối thiểu `24 × 24` px; `Tabs` có thể cuộn sử dụng viền focus thụt vào trong (`outlineOffset: -4`) và hủy khôi phục focus khi đóng bị trì hoãn nếu focus di chuyển sang nơi khác; `ConfirmDialog` chuyển focus lên `[role="dialog"]` khi `busy` hoặc `disabled` vô hiệu hóa nút hành động đang được focus để phím `Escape` vẫn nằm trong hộp thoại; `FilterToolbar` cung cấp `aria-pressed` trên các chip boolean và ranh giới `<fieldset>`/`<legend>` trên các dải số; `DurationPicker` xuống dòng các nhãn đơn vị dài đã dịch khi phóng to cao và báo cáo bản nháp không hợp lệ qua `onValidityChange` và `role="alert"`; `CountrySelect` đọc mỗi quốc gia một lần trong khi loại bỏ cờ trang trí khỏi cây truy cập và `FlagIcon` độc lập vẫn giữ `role="img"` + `aria-label` khi rơi về fallback lỗi ảnh; các hành động thanh công cụ `Editor` không khả dụng được vô hiệu hóa thực sự và bỏ qua trong thứ tự Tab; đặt `interactive={false}` trên các nhãn [`MapMarker`](./maps.md#mapmarker) trang trí để áp dụng `inert` |
| Kết quả bất đồng bộ | Cung cấp trạng thái đang tải, rỗng và thất bại; thông báo các thay đổi có ý nghĩa |
| Màu trạng thái | Bổ sung văn bản hoặc hình dạng biểu tượng bên cạnh màu sắc |
| Chuyển động | Tôn trọng tùy chọn giảm chuyển động (`autoScroll` của `FormAlert` chuyển sang `'instant'` và `Drawer` tạm thời dùng `transitionDuration={0}` khi có `prefers-reduced-motion: reduce`) |

Hãy bắt đầu từ ngữ nghĩa của control nền tảng. Tránh thay thế một nút bấm
bằng thẻ `div` có thể nhấp. Các renderer tùy chỉnh và slot có thể làm mất
ngữ nghĩa mà component mặc định cung cấp, vì vậy hãy kiểm thử bản kết hợp
cuối cùng.

## Menu và popover {#menus-and-popovers}

Khi dùng `createPrismTheme` hoặc `PrismProvider`, các menu, danh sách thả xuống
Select và popover sẽ giải phóng thao tác con trỏ ngay khi `open` chuyển thành
`false`. Hiệu ứng thoát của chúng có thể vẫn tiếp tục chạy xong trong DOM,
nhưng lần nhấp tiếp theo vào một điều khiển lân cận vẫn hoạt động ngay lập tức.
Các lớp phủ đang mở vẫn giữ hành vi click-away, điều hướng bàn phím và khôi
phục focus của MUI. Đóng một menu bên trong hộp thoại vẫn giữ cho hộp thoại
cha ở trạng thái modal.

Hãy giữ phần tử kích hoạt luôn được mount và đặt cho nó một tên truy cập hợp
lệ. Sử dụng hành vi Escape và khôi phục focus gốc; việc vô hiệu hóa nó để bù
cho hiệu ứng chuyển động có thể khiến người dùng bàn phím bị mắc kẹt. `Select`,
`TextField` (với `select`), `Field.Select`, bộ chọn đơn vị của `DurationPicker`
và các menu phân trang bảng của Prism cũng đặt lại focus di chuyển (roving
focus) trong menu về tùy chọn đang được chọn khi nhấn Escape rồi mở lại nhanh
mà không cần remount trường. Trong `AdminDataTable`, mọi menu số hàng mỗi trang
đang mở qua portal sẽ bị đóng ngay lập tức nếu có một thao tác đọc làm gián
đoạn. Khi một tương tác cần biến mất ngay về mặt hình ảnh, `Menu` của MUI được
export từ `@omnitron-dev/prism/ui` chấp nhận `transitionDuration={{ exit: 0 }}`
thông qua API công khai thông thường.

Hãy kiểm thử lần nhấp đầu tiên sau khi chọn, mở lại ngay lập tức, nhấn Escape
rồi nhấn Tab, và các menu bên trong hộp thoại. Một bài kiểm thử tự động thử
lại lần nhấp bị chặn cho đến khi hiệu ứng kết thúc có thể che giấu lỗi mất
lần nhấp đầu tiên.

## Vòng lặp kiểm chứng {#verification-loop}

Điều hướng qua một màn hình đại diện chỉ bằng Tab, Shift+Tab, Enter, Space
và Escape. Kiểm tra hiển thị focus ở cả hai giao diện sáng/tối, sau đó kiểm
thử khi thu phóng và trên khung nhìn hẹp. Chạy bộ kiểm thử
`pnpm -F @omnitron-dev/prism test:a11y` của repository cho ứng dụng kiểm thử
của nó và bổ sung các bài kiểm tra cho màn hình của riêng bạn. Đọc
[Kiểm thử React](../../testing/react.md) để xem các ví dụ ở cấp độ component.
