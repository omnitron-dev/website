---
sidebar_position: 4
id: "vi/titan/resilience/timeout"
slug: "/vi/docs/titan/resilience/timeout"
title: "Giới hạn thời gian chờ (Timeout)"
description: "Các lời gọi có giới hạn — mọi phụ thuộc bên ngoài đều cần một hạn chót."
locale: "vi"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "ddee2a96557903d7"
---

# Giới hạn thời gian chờ (Timeout) {#timeout}

Mọi lời gọi tới một phụ thuộc bên ngoài đều nên có thời gian chờ tối đa (timeout). Một lời gọi
không có timeout có thể bị treo vô thời hạn, giữ chặt một slot xử lý yêu cầu, một kết nối,
hoặc một worker thread.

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

`TimeoutOptions` là `{ timeout: number; errorMessage?: string }`
(xem `utils/resilience.ts`; sử dụng `createTimeoutError(operation, timeoutMs)` để
tạo thủ công lỗi timeout tương ứng). Khi hết thời gian chờ, `withTimeout` sẽ reject với
một `Error` có `name` là `'TimeoutError'` (kiểm tra bằng `e instanceof Error && isTimeoutError(e)`).
Bộ đếm hạn chót nội bộ của nó được xóa ngay lập tức khi
promise đầu vào resolve hoặc reject, vì vậy các lời gọi nhanh không để lại bộ đếm thời gian nào còn tồn đọng.

Thao tác bên dưới **không** tự động bị hủy — xem phần
"Hủy thao tác" bên dưới.

## `@Timeout` — decorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` export một interceptor phương thức `Timeout`
(mặc định `ms: 5_000`, ném ra lớp `TimeoutError` của `@omnitron-dev/titan/decorators` khi hết hạn):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Bọc phần thân phương thức trong một giới hạn thời gian chờ. Giống như `withTimeout`, nó không
hủy thao tác bên dưới.

## Hủy thao tác {#cancellation}

Một cơ chế timeout không hủy thao tác bên dưới chỉ đơn thuần là
*bỏ qua* kết quả — thao tác vẫn tiếp tục chạy và chiếm giữ
tài nguyên. Để hủy có phối hợp, hãy truyền một `AbortSignal`:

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

Đối với các thư viện không hỗ trợ abort, thao tác sẽ chạy cho đến khi
hoàn tất ở chế độ nền. Phương thức của bạn vẫn sẽ trả về lỗi timeout.

## Chọn giá trị timeout {#choosing-a-timeout}

Giá trị timeout nên dài hơn độ trễ hợp lệ tệ nhất mà bạn
dự kiến, cộng thêm một khoảng dự phòng:

| Thao tác                                   | Khoảng hợp lý     |
| ------------------------------------------ | ----------------- |
| Tra cứu cache                              | 100 ms            |
| RPC trong cụm (in-cluster)                 | 1–5 giây          |
| HTTP API bên ngoài                         | 5–30 giây         |
| Upstream chạy dài                          | 60 giây trở lên   |

Quá ngắn → xảy ra timeout giả trên các luồng chậm hợp lệ.
Quá dài → cạn kiệt tài nguyên khi phụ thuộc bị treo.

Hãy đo đạc trước; chọn giá trị timeout ở mức p99.9 × 2.

## Timeout xếp tầng {#cascading-timeouts}

Timeout trên một chuỗi lời gọi (dịch vụ của bạn → A → B → C) là giá trị *nhỏ nhất*
dọc theo chuỗi đó. Nếu dịch vụ C bên trong có timeout 30 giây còn dịch vụ của bạn
có timeout 10 giây, người dùng sẽ thấy lỗi sau 10 giây và bạn sẽ thấy C vẫn tiếp tục chạy
ở chế độ nền.

Mẫu thiết kế: truyền hạn chót xuống các tầng dưới. Đặt timeout ở tầng trong ngắn hơn
tầng ngoài một khoảng dự phòng.

## Phát hiện timeout {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Các phản mẫu (anti-pattern) {#anti-patterns}

- **Không đặt timeout cho các lời gọi ra ngoài.** Lỗi production phổ biến nhất
  trong các hệ thống phân tán.
- **Dùng cùng một timeout ở mọi nơi.** Timeout 30 giây cho tra cứu cache là
  vô nghĩa; timeout 5 giây cho một tác vụ tải lên dài là sai lầm. Hãy chọn phù hợp với
  từng thao tác.
- **Có timeout nhưng không hủy thao tác.** Framework trả về kết quả lỗi;
  thao tác vẫn tiếp tục chạy. Tài nguyên bị tích tụ dần. Hãy sử dụng tín hiệu
  abort.
- **Bắt `TimeoutError` rồi tiếp tục xử lý.** Một thao tác đã quá hạn chờ
  vẫn có thể hoàn tất ở chế độ nền. Việc bắt lỗi và tiếp tục có thể gây ra
  tác dụng phụ trùng lặp khi cả hai luồng đều chạy.

→ Quay lại [Tổng quan về khả năng phục hồi](./overview.md).
