---
id: "vi/frontend/prism/accessibility"
slug: "/vi/docs/frontend/prism/accessibility"
title: "Khả năng tiếp cận"
description: "Mô phỏng thị giác, tương tác bàn phím và xây dựng giao diện hỗ trợ tiếp cận với Prism."
locale: "vi"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "aebb3284f0d9240b"
---

# Khả năng tiếp cận {#accessibility}

Subpath accessibility của Prism export các công cụ **mô phỏng thị giác**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` và
`VISION_MODE_OPTIONS`. Các hàm trợ giúp chung cho ARIA, skip-link, focus và bàn phím
nằm trên `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown`, và
`useOverlayFocusReturn`). Khả năng tiếp cận của component cũng phụ thuộc vào các nhãn,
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

Các chế độ gồm có `normal`, `protanopia`, `deuteranopia`, `tritanopia` và
`achromatopsia`. Hook cũng cung cấp `toggle`, `reset` và `isFiltered`.
Provider cài đặt các bộ lọc SVG và áp dụng chế độ đã chọn trên toàn cục.
Hãy sử dụng nó trên giao diện phát triển hoặc xem trước cùng với nút đặt lại dễ thấy.

| Tùy chọn Provider | Ý nghĩa |
| --- | --- |
| `defaultMode` | Chế độ mặc định ban đầu khi chưa có tùy chọn lưu trữ nào được ưu tiên |
| `storageKey` | Khóa lưu trữ bền vững; mặc định là `prism-vision-mode` |
| `disablePersistence` | Khởi chạy mà không đọc hoặc ghi tùy chọn đã lưu |
| `attributeName` | Thuộc tính được dùng cho bộ lọc; mặc định là `data-vision` |

Việc mô phỏng giúp phát hiện các phân biệt phụ thuộc vào màu sắc. Nó không đo
độ tương phản, không xác lập sự tuân thủ tiêu chuẩn và không thay thế cho việc kiểm thử
bàn phím hay công nghệ hỗ trợ.

## Xây dựng màn hình hỗ trợ tiếp cận {#compose-accessible-screens}

| Thành phần giao diện | Trách nhiệm của ứng dụng |
| --- | --- |
| Tác vụ chỉ có biểu tượng | Cung cấp tên tiếp cận rõ ràng như `aria-label`; dùng [`iconFocusRingProps`](./theme.md#mixins) cho vòng focus biểu tượng hình tròn nhỏ gọn |
| Trường nhập liệu | Liên kết nhãn và mô tả; gắn thông báo lỗi xác thực vào trường tương ứng |
| Hộp thoại và ngăn kéo | Kiểm tra focus ban đầu, hành vi phím Escape và khôi phục focus |
| Bảng & đối chiếu | Giữ nguyên tiêu đề cột; hiển thị trạng thái sắp xếp, bản địa hóa checkbox của `AdminDataTable` bằng `selectionLabels`, và dùng [`ComparisonScale`](./components.md#table) cho các phép so sánh số có chung dải giá trị |
| Vùng tương tác & điều khiển bị vô hiệu hóa | Liên kết breadcrumb đảm bảo vùng chạm `24 × 24` px; các tác vụ thanh công cụ `Editor` không khả dụng được vô hiệu hóa thực sự và bỏ qua trong thứ tự Tab; đặt `interactive={false}` cho nhãn [`MapMarker`](./maps.md#mapmarker) mang tính trang trí để áp dụng `inert` |
| Kết quả bất đồng bộ | Cung cấp các trạng thái đang tải, trống và lỗi; thông báo các thay đổi có ý nghĩa |
| Màu sắc trạng thái | Bổ sung văn bản hoặc hình dạng biểu tượng bên cạnh màu sắc |
| Chuyển động | Tôn trọng tùy chọn giảm chuyển động |

Hãy bắt đầu từ ngữ nghĩa của điều khiển nền tảng. Tránh thay thế một
button bằng thẻ `div` có thể nhấn. Các renderer và slot tùy chỉnh có thể làm mất
ngữ nghĩa mà component mặc định cung cấp, vì vậy hãy kiểm thử bố cục hoàn chỉnh cuối cùng.

## Menu và popover {#menus-and-popovers}

Dưới `createPrismTheme` hoặc `PrismProvider`, các menu, danh sách thả xuống Select và
popover sẽ giải phóng con trỏ khi `open` chuyển sang `false`. Hiệu ứng thoát của chúng
có thể tiếp tục hoàn tất trong DOM, nhưng lần nhấn tiếp theo vào điều khiển lân cận
sẽ hoạt động ngay lập tức. Các lớp phủ đang mở vẫn giữ hành vi click-away, điều hướng
bàn phím và khôi phục focus của MUI. Đóng một menu bên trong hộp thoại vẫn giữ
hộp thoại cha ở trạng thái modal.

Hãy giữ trigger được mount và cấp cho nó một tên tiếp cận. Sử dụng hành vi
Escape và khôi phục focus nguyên bản; việc tắt chúng để bù đắp cho
hiệu ứng chuyển động có thể khiến người dùng bàn phím bị mắc kẹt. Khi một tương tác cần
xóa bỏ trực quan ngay lập tức, `Menu` của MUI được export từ `@omnitron-dev/prism/ui` chấp nhận
`transitionDuration={{ exit: 0 }}` thông qua API công khai thông thường của nó.

Hãy kiểm thử lần nhấn đầu tiên sau khi chọn, mở lại ngay lập tức, nhấn Escape rồi
đến Tab, và các menu bên trong hộp thoại. Một bài kiểm thử thử lại thao tác nhấn bị chặn cho đến khi
hiệu ứng kết thúc có thể che giấu lỗi mất lần nhấn đầu tiên.

## Vòng lặp kiểm chứng {#verification-loop}

Điều hướng một màn hình đại diện chỉ bằng Tab, Shift+Tab, Enter, Space
và Escape. Kiểm tra hiển thị focus ở cả hai theme, sau đó kiểm thử thu phóng và
khung nhìn hẹp. Chạy bộ kiểm thử `pnpm -F @omnitron-dev/prism test:a11y` của repository
cho ứng dụng kiểm thử của nó và bổ sung kiểm tra cho các màn hình của riêng bạn.
Đọc [Kiểm thử React](../../testing/react.md) để xem các ví dụ ở cấp độ component.
