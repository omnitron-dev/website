---
id: "vi/frontend/prism/accessibility"
slug: "/vi/docs/frontend/prism/accessibility"
title: "Khả năng tiếp cận"
description: "Mô phỏng thị lực, tương tác bàn phím và kết hợp giao diện dễ tiếp cận với Prism."
locale: "vi"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1aff8a8989a7b0ee"
---

# Khả năng tiếp cận {#accessibility}

Subpath khả năng tiếp cận của Prism export các công cụ **mô phỏng thị lực**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` và
`VISION_MODE_OPTIONS`. Các hàm trợ giúp chung về ARIA, skip-link, tiêu điểm (focus) và bàn phím
nằm trên `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` và
`useOverlayFocusReturn`). Khả năng tiếp cận của component cũng phụ thuộc vào nhãn (label),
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
Hãy sử dụng nó trong môi trường phát triển hoặc xem trước cùng với một nút đặt lại (reset) hiển thị rõ ràng.

| Tùy chọn Provider | Ý nghĩa |
| --- | --- |
| `defaultMode` | Chế độ ban đầu khi không có tùy chọn đã lưu nào được ưu tiên |
| `storageKey` | Khóa lưu trữ; mặc định là `prism-vision-mode` |
| `disablePersistence` | Khởi tạo mà không đọc hoặc ghi tùy chọn đã lưu |
| `attributeName` | Thuộc tính dùng cho bộ lọc; mặc định là `data-vision` |

Việc mô phỏng giúp phát hiện các điểm phân biệt phụ thuộc vào màu sắc. Nó không đo
độ tương phản, không xác nhận mức độ tuân thủ chuẩn và cũng không thay thế việc kiểm thử bằng bàn phím hay công nghệ hỗ trợ.

## Kết hợp các màn hình dễ tiếp cận {#compose-accessible-screens}

| Bề mặt giao diện | Trách nhiệm của ứng dụng |
| --- | --- |
| Hành động chỉ có biểu tượng | Cung cấp tên truy cập rõ ràng, chẳng hạn như `aria-label` |
| Ô nhập liệu (Input) | Liên kết nhãn và mô tả; gắn lỗi xác thực vào trường tương ứng |
| Hộp thoại và drawer | Xác minh focus ban đầu, hành vi phím Escape và khôi phục focus |
| Bảng (Table) | Giữ nguyên tiêu đề cột; hiển thị trạng thái sắp xếp và gắn nhãn cho hành động trên từng hàng |
| Kết quả bất đồng bộ | Cung cấp các trạng thái đang tải, trống và lỗi; thông báo các thay đổi có ý nghĩa |
| Màu sắc trạng thái | Bổ sung văn bản hoặc hình dạng biểu tượng bên cạnh màu sắc |
| Chuyển động (Motion) | Tôn trọng tùy chọn giảm chuyển động (reduced-motion) |

Hãy bắt đầu từ ngữ nghĩa của control nền tảng. Tránh thay thế một
button bằng một thẻ `div` có thể nhấp. Các renderer và slot tùy chỉnh có thể làm mất
ngữ nghĩa mà component mặc định cung cấp, vì vậy hãy kiểm thử cấu trúc kết hợp cuối cùng.

## Menu và popover {#menus-and-popovers}

Trong `createPrismTheme` hoặc `PrismProvider`, các menu, Select dropdown và
popover sẽ giải phóng đầu vào con trỏ (pointer input) ngay khi `open` chuyển thành `false`. Hiệu ứng thoát
của chúng có thể tiếp tục hoàn tất trong DOM, nhưng lần nhấp tiếp theo vào một control lân cận
vẫn hoạt động ngay lập tức. Các lớp phủ (overlay) đang mở vẫn giữ hành vi click-away, điều hướng bằng bàn phím
và khôi phục focus của MUI. Đóng một menu bên trong hộp thoại vẫn giữ
hộp thoại cha ở trạng thái modal.

Hãy giữ phần tử kích hoạt (trigger) luôn được mount và gán cho nó một tên truy cập hợp lệ. Sử dụng hành vi
Escape và khôi phục focus nguyên bản; việc tắt chúng để bù trừ cho
hiệu ứng có thể khiến người dùng bàn phím bị kẹt. Khi một tương tác cần ẩn giao diện
ngay lập tức, `Menu` của MUI được export từ `@omnitron-dev/prism/ui` hỗ trợ
`transitionDuration={{ exit: 0 }}` thông qua public API thông thường của nó.

Hãy kiểm thử lần nhấp đầu tiên ngay sau khi chọn, việc mở lại tức thì, nhấn Escape rồi
Tab và các menu nằm trong hộp thoại. Một bài kiểm thử tự động thử lại lần nhấp bị chặn cho đến khi
hiệu ứng kết thúc có thể che giấu lỗi mất lần nhấp đầu tiên.

## Vòng lặp kiểm chứng {#verification-loop}

Điều hướng qua một màn hình đại diện chỉ bằng các phím Tab, Shift+Tab, Enter, Space
và Escape. Kiểm tra hiển thị focus ở cả hai giao diện (theme), sau đó kiểm thử khả năng thu phóng và một khung nhìn hẹp
(narrow viewport). Chạy bộ kiểm thử `pnpm -F @omnitron-dev/prism test:a11y`
của repository cho ứng dụng kiểm thử của gói và bổ sung các kiểm tra cho màn hình của riêng bạn.
Xem thêm [Kiểm thử React](../../testing/react.md) để tham khảo các ví dụ ở cấp độ component.
