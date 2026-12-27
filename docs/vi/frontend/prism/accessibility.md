---
id: "vi/frontend/prism/accessibility"
slug: "/vi/docs/frontend/prism/accessibility"
title: "Khả năng tiếp cận"
description: "Mô phỏng thị lực, tương tác bàn phím và kết hợp giao diện dễ tiếp cận với Prism."
locale: "vi"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "7ea2510cdfa788ee"
---

# Khả năng tiếp cận {#accessibility}

Subpath khả năng tiếp cận của Prism export các công cụ **mô phỏng thị lực**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` và
`VISION_MODE_OPTIONS`. Subpath này không export một thư viện tiện ích ARIA tổng quát.
Khả năng tiếp cận của component cũng phụ thuộc vào các nhãn, ngữ nghĩa và hành vi focus
do ứng dụng cung cấp.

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
Provider sẽ cài đặt các bộ lọc SVG và áp dụng chế độ đã chọn trên phạm vi toàn cục.
Hãy sử dụng nó trong giao diện phát triển hoặc xem trước cùng với một điều khiển đặt lại dễ thấy.

| Tùy chọn provider | Ý nghĩa |
| --- | --- |
| `defaultMode` | Chế độ ban đầu khi không có tùy chọn đã lưu nào được ưu tiên |
| `storageKey` | Khóa lưu trữ; mặc định là `prism-vision-mode` |
| `disablePersistence` | Khởi tạo mà không đọc hoặc ghi tùy chọn đã lưu |
| `attributeName` | Thuộc tính dùng cho bộ lọc; mặc định là `data-vision` |

Việc mô phỏng giúp phát hiện các điểm phân biệt phụ thuộc vào màu sắc. Nó không đo
độ tương phản, không xác nhận mức độ tuân thủ hay thay thế việc kiểm thử bằng bàn phím và công nghệ hỗ trợ.

## Kết hợp các màn hình dễ tiếp cận {#compose-accessible-screens}

| Thành phần giao diện | Trách nhiệm của ứng dụng |
| --- | --- |
| Thao tác chỉ dùng biểu tượng | Cung cấp tên tiếp cận rõ ràng chẳng hạn như `aria-label` |
| Ô nhập liệu | Gắn kết nhãn và mô tả; liên kết lỗi xác thực với trường tương ứng |
| Hộp thoại và drawer | Kiểm tra focus ban đầu, hành vi phím Escape và khôi phục focus |
| Bảng | Giữ nguyên tiêu đề cột; hiển thị trạng thái sắp xếp và gắn nhãn cho thao tác theo hàng |
| Kết quả bất đồng bộ | Cung cấp trạng thái đang tải, rỗng và lỗi; thông báo các thay đổi có ý nghĩa |
| Màu sắc trạng thái | Đi kèm văn bản hoặc hình dạng biểu tượng bên cạnh màu sắc |
| Chuyển động | Tôn trọng tùy chọn giảm chuyển động |

Hãy bắt đầu từ ngữ nghĩa của điều khiển nền tảng. Tránh thay thế một
nút bấm bằng một thẻ `div` có thể nhấp. Các renderer và slot tùy chỉnh có thể làm mất
ngữ nghĩa mà component mặc định cung cấp, vì vậy hãy kiểm thử bản kết hợp cuối cùng.

## Menu và popover {#menus-and-popovers}

Khi sử dụng `createPrismTheme` hoặc `PrismProvider`, các menu, danh sách thả xuống Select và
popover sẽ giải phóng tương tác con trỏ ngay khi `open` chuyển thành `false`. Hiệu ứng thoát của chúng
có thể tiếp tục chạy xong trong DOM, nhưng lần nhấp tiếp theo vào một điều khiển lân cận vẫn
hoạt động ngay lập tức. Các lớp phủ đang mở vẫn giữ nguyên hành vi nhấp ra ngoài (click-away), điều hướng bàn phím
và khôi phục focus của MUI. Đóng một menu bên trong hộp thoại vẫn giữ nguyên
trạng thái modal của hộp thoại cha.

Hãy giữ phần tử kích hoạt luôn được mount và đặt tên tiếp cận cho nó. Sử dụng hành vi
Escape và khôi phục focus nguyên bản; việc tắt hành vi này để bù cho
một hiệu ứng chuyển động có thể khiến người dùng bàn phím bị mắc kẹt. Khi một tương tác cần ẩn
ngay lập tức về mặt hiển thị, component `Menu` của MUI được export từ `@omnitron-dev/prism/ui` chấp nhận
`transitionDuration={{ exit: 0 }}` thông qua API công khai thông thường của nó.

Hãy kiểm thử lần nhấp đầu tiên sau khi chọn, mở lại ngay lập tức, nhấn Escape rồi
Tab, và các menu nằm bên trong hộp thoại. Một bài kiểm thử thử lại thao tác nhấp bị chặn cho đến khi
hiệu ứng kết thúc có thể che giấu lỗi mất lần nhấp đầu tiên.

## Quy trình kiểm chứng {#verification-loop}

Điều hướng một màn hình tiêu biểu chỉ bằng các phím Tab, Shift+Tab, Enter, Space
và Escape. Kiểm tra vòng focus hiển thị ở cả hai theme, sau đó kiểm thử khi thu phóng và trên
khung nhìn hẹp. Chạy bộ kiểm thử `pnpm -F @omnitron-dev/prism test:a11y` của kho mã nguồn
cho ứng dụng kiểm thử của gói và bổ sung các bài kiểm tra cho màn hình của riêng bạn.
Đọc [Kiểm thử React](../../testing/react.md) để xem các ví dụ ở cấp độ component.
