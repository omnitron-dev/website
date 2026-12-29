---
sidebar_position: 4
id: "vi/titan/resilience/timeout"
slug: "/vi/docs/titan/resilience/timeout"
title: "Thời gian chờ (Timeout)"
description: "Các lời gọi có giới hạn thời gian — mọi phụ thuộc bên ngoài đều cần một hạn chót."
locale: "vi"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "b858bcb9484c719a"
---

# Thời gian chờ (Timeout) {#timeout}

Mọi lời gọi đến một phụ thuộc bên ngoài đều nên có thời gian chờ (timeout). Một lời gọi không có thời gian chờ có thể bị treo vô hạn, chiếm giữ khe xử lý yêu cầu, kết nối hoặc luồng worker.

## `withTimeout()` — hàm tiện ích {#withtimeout--the-function}

```typescript
import { withTimeout } from '@omnitron-dev/titan/utils';

// withTimeout takes a Promise (already-invoked), and either a number
// of milliseconds or a { timeout, errorMessage } object.
const result = await withTimeout(fetch(url), 5_000);

// With a custom message:
const result2 = await withTimeout(
  fetch(url),
  { timeout: 5_000, errorMessage: 'upstream fetch timed out' },
);
```

`TimeoutOptions` có dạng `{ timeout: number; errorMessage?: string }`
(xem `utils/resilience.ts`; dùng `createTimeoutError(message)` để tự tạo một
lỗi timeout tương ứng). Khi hết thời gian chờ, `withTimeout` sẽ từ chối (reject) bằng
một `Error` có thuộc tính `name` là `'TimeoutError'` (kiểm tra bằng `e instanceof Error && isTimeoutError(e)`).
Bộ đếm hạn chót nội bộ của nó được xóa ngay lập tức ngay khi
promise đầu vào hoàn tất (resolve) hoặc bị từ chối (reject), vì vậy các lời gọi nhanh sẽ không để lại bộ đếm thời gian chờ nào đang chạy.

Thao tác bên dưới **không** tự động bị hủy — hãy xem
phần "Hủy bỏ thao tác" bên dưới.

## `@Timeout` — decorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` xuất ra một interceptor cho phương thức là `Timeout`
(mặc định `ms: 5_000`, ném ra lớp `TimeoutError` của `@omnitron-dev/titan/decorators`
khi hết hạn):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Bọc phần thân phương thức trong một thời gian chờ. Giống như `withTimeout`, decorator này không
hủy thao tác bên dưới.

## Hủy bỏ thao tác {#cancellation}

Một thời gian chờ không hủy thao tác bên dưới chỉ đơn thuần là
*bỏ qua* kết quả — thao tác vẫn tiếp tục chạy và chiếm giữ
tài nguyên. Để hủy hợp tác, hãy truyền một `AbortSignal`:

```typescript
async function fetchWithDeadline(url: string, signal: AbortSignal) {
  return fetch(url, { signal });
}

const controller = new AbortController();
setTimeout(() => controller.abort(), 5_000);

try {
  await fetchWithDeadline(url, controller.signal);
} catch (e) {
  if (e.name === 'AbortError') {
    // cleanly aborted
  }
}
```

Đối với các thư viện không hỗ trợ hủy bỏ (abort), thao tác sẽ tiếp tục chạy đến khi
hoàn tất ở chế độ nền. Phương thức của bạn vẫn trả về lỗi timeout.

## Lựa chọn thời gian chờ {#choosing-a-timeout}

Thời gian chờ nên dài hơn độ trễ hợp lệ xấu nhất mà bạn
dự kiến, cộng thêm một khoảng dự phòng:

| Thao tác                                   | Khoảng hợp lý     |
| ------------------------------------------ | ----------------- |
| Tra cứu cache                              | 100 ms            |
| RPC trong cụm (in-cluster)                 | 1–5 s             |
| HTTP API bên ngoài                         | 5–30 s            |
| Upstream chạy dài                          | 60 s+             |

Quá ngắn → gây ra các lỗi timeout giả trên những nhánh xử lý chậm hợp lệ.
Quá dài → dẫn đến cạn kiệt tài nguyên khi phụ thuộc bị treo.

Hãy đo đạc trước; chọn thời gian chờ ở mức p99.9 × 2.

## Thời gian chờ xếp tầng {#cascading-timeouts}

Thời gian chờ trên một chuỗi lời gọi (dịch vụ của bạn → A → B → C) là giá trị *nhỏ nhất*
dọc theo chuỗi đó. Nếu dịch vụ C bên trong có thời gian chờ 30 s và dịch vụ của bạn
có thời gian chờ 10 s, người dùng sẽ nhận phản hồi sau 10 s còn bạn sẽ thấy C vẫn tiếp tục chạy
ở chế độ nền.

Mẫu thiết kế: truyền hạn chót (deadline) xuống các tầng dưới. Đặt thời gian chờ ở tầng trong ngắn hơn
tầng ngoài một khoảng dự phòng nhất định.

## Phát hiện lỗi timeout {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Các phản mẫu (Anti-pattern) cần tránh {#anti-patterns}

- **Không đặt timeout cho các lời gọi ra ngoài.** Đây là lỗi phổ biến nhất
  trên môi trường production trong các hệ thống phân tán.
- **Dùng chung một timeout cho mọi nơi.** Thời gian chờ 30 s cho một lần tra cứu cache là
  vô nghĩa; thời gian chờ 5 s cho một tác vụ tải lên dung lượng lớn lại khiến hệ thống lỗi. Hãy chọn giá trị phù hợp với
  từng thao tác.
- **Có timeout nhưng không hủy bỏ.** Framework trả về kết quả lỗi;
  thao tác vẫn tiếp tục chạy. Tài nguyên bị tích tụ dần. Hãy sử dụng
  tín hiệu hủy (abort signal).
- **Bắt lỗi `TimeoutError` rồi tiếp tục xử lý.** Một thao tác đã quá hạn
  vẫn có thể hoàn tất ở chế độ nền. Việc bắt lỗi và chạy nhánh dự phòng có thể tạo ra
  các tác dụng phụ trùng lặp khi cả hai nhánh cùng thực thi.

→ Quay lại [Tổng quan về Khả năng phục hồi](./overview.md).
