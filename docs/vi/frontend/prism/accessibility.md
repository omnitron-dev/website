---
id: "vi/frontend/prism/accessibility"
slug: "/vi/docs/frontend/prism/accessibility"
title: "Khả năng tiếp cận"
description: "Mô phỏng thị giác, tương tác bàn phím và xây dựng giao diện dễ tiếp cận với Prism."
locale: "vi"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "360d51da6d1ec533"
---

# Khả năng tiếp cận {#accessibility}

Đường dẫn con accessibility của Prism export các công cụ **mô phỏng thị giác**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` và
`VISION_MODE_OPTIONS`. Các hàm trợ giúp chung cho ARIA, skip-link, focus và bàn phím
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

Các chế độ gồm `normal`, `protanopia`, `deuteranopia`, `tritanopia` và
`achromatopsia`. Hook này cũng cung cấp `toggle`, `reset` và `isFiltered`.
Provider cài đặt các bộ lọc SVG và áp dụng chế độ đã chọn trên toàn cục.
Hãy sử dụng nó trong môi trường phát triển hoặc xem trước kèm theo một nút đặt lại hiển thị rõ ràng.

| Tùy chọn của Provider | Ý nghĩa |
| --- | --- |
| `defaultMode` | Chế độ mặc định ban đầu khi không có tùy chọn đã lưu nào được ưu tiên |
| `storageKey` | Khóa lưu trữ; mặc định là `prism-vision-mode` |
| `disablePersistence` | Khởi tạo mà không đọc hoặc ghi tùy chọn đã lưu |
| `attributeName` | Thuộc tính dùng cho bộ lọc; mặc định là `data-vision` |

Việc mô phỏng giúp phát hiện các điểm phân biệt chỉ dựa vào màu sắc. Nó không đo lường
độ tương phản, không chứng minh mức độ tuân thủ chuẩn và không thay thế cho việc kiểm thử
bàn phím cũng như công nghệ hỗ trợ.

## Xây dựng màn hình dễ tiếp cận {#compose-accessible-screens}

| Bề mặt giao diện | Trách nhiệm của ứng dụng |
| --- | --- |
| Thao tác chỉ có biểu tượng | Cung cấp tên truy cập rõ ràng như `aria-label`; dùng [`iconFocusRingProps`](./theme.md#mixins) cho vòng focus tròn gọn quanh biểu tượng |
| Ô nhập liệu | Liên kết nhãn và mô tả; gắn thông báo lỗi xác thực vào đúng trường nhập liệu |
| Hộp thoại và ngăn kéo | Kiểm tra focus ban đầu, hành vi phím Escape và khôi phục focus khi đóng |
| Bảng và đối chiếu | Giữ nguyên tiêu đề; hiển thị trạng thái sắp xếp, bản địa hóa checkbox của `AdminDataTable` bằng `selectionLabels`, cung cấp khóa dòng ổn định (`rowKey` hoặc `row.id`) để `AdminDataTable` có thể giữ và khôi phục focus bàn phím qua các lần cập nhật nền `refreshing`, và dùng [`ComparisonScale`](./components.md#table) cho các phép so sánh số theo dải dùng chung |
| Mục tiêu tương tác và điều khiển bị vô hiệu hóa | Các liên kết breadcrumb bắt buộc kích thước mục tiêu `24 × 24` px; các thao tác thanh công cụ `Editor` không khả dụng phải thực sự bị vô hiệu hóa và bỏ qua trong thứ tự Tab; đặt `interactive={false}` trên các nhãn [`MapMarker`](./maps.md#mapmarker) mang tính trang trí để áp dụng `inert` |
| Kết quả bất đồng bộ | Cung cấp đầy đủ trạng thái đang tải, trống và lỗi; thông báo các thay đổi có ý nghĩa |
| Màu trạng thái | Kèm theo văn bản hoặc hình dạng biểu tượng bên cạnh màu sắc |
| Chuyển động | Tôn trọng tùy chọn giảm chuyển động |

Hãy bắt đầu từ ngữ nghĩa của điều khiển gốc. Tránh thay thế một
button bằng thẻ `div` có thể nhấp. Các renderer tùy chỉnh và slot có thể làm mất
ngữ nghĩa mà component mặc định cung cấp, vì vậy hãy kiểm thử cấu trúc kết hợp cuối cùng.

## Menu và popover {#menus-and-popovers}

Khi dùng `createPrismTheme` hoặc `PrismProvider`, các menu, danh sách thả xuống Select và
popover sẽ nhả quyền nhận con trỏ khi `open` chuyển thành `false`. Hiệu ứng đóng
của chúng có thể chạy cho xong trong DOM, nhưng lần nhấp tiếp theo vào một điều khiển lân cận
sẽ hoạt động ngay lập tức. Các lớp phủ đang mở vẫn giữ hành vi click-away, điều hướng bàn phím
và khôi phục focus của MUI. Việc đóng một menu bên trong hộp thoại vẫn giữ
hộp thoại cha ở trạng thái modal.

Hãy giữ trigger luôn được mount và đặt tên truy cập cho nó. Sử dụng hành vi
Escape và khôi phục focus nguyên bản; việc tắt chúng để bù đắp cho
hiệu ứng chuyển động có thể khiến người dùng bàn phím bị kẹt. Các thành phần `Select`, `TextField` (với
`select`), `Field.Select` của Prism và menu phân trang của bảng cũng đặt lại focus điều hướng menu
về tùy chọn đang chọn khi nhấn Escape liên tiếp rồi mở lại mà không cần remount
trường dữ liệu. Khi một tương tác cần biến mất ngay lập tức
về mặt hiển thị, component `Menu` của MUI được export từ `@omnitron-dev/prism/ui` hỗ trợ
`transitionDuration={{ exit: 0 }}` thông qua API công khai thông thường của nó.

Hãy kiểm thử cú nhấp đầu tiên sau khi chọn, mở lại ngay lập tức, nhấn Escape rồi
Tab, và menu bên trong hộp thoại. Một bài kiểm thử tự động thử lại cú nhấp bị chặn cho đến khi
hiệu ứng kết thúc có thể che giấu lỗi mất cú nhấp đầu tiên.

## Vòng lặp kiểm chứng {#verification-loop}

Điều hướng qua một màn hình tiêu biểu chỉ bằng Tab, Shift+Tab, Enter, Space
và Escape. Kiểm tra hiển thị focus ở cả hai theme, sau đó kiểm tra khi thu phóng và trên khung nhìn
hẹp. Chạy bộ kiểm thử `pnpm -F @omnitron-dev/prism test:a11y` của repository
cho ứng dụng thử nghiệm của nó và bổ sung kiểm tra cho các màn hình của riêng bạn.
Đọc [Kiểm thử React](../../testing/react.md) để xem các ví dụ ở cấp độ component.
