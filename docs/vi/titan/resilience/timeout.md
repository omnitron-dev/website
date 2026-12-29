---
sidebar_position: 4
id: "vi/titan/resilience/timeout"
slug: "/vi/docs/titan/resilience/timeout"
title: "Giới hạn thời gian (Timeout)"
description: "Các lệnh gọi có giới hạn — mọi dependency bên ngoài đều cần một hạn chót."
locale: "vi"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "e4ed363ab17f2ab5"
---

# Giới hạn thời gian (Timeout) {#timeout}

Mọi lệnh gọi đến một dependency bên ngoài đều phải có timeout. Một lệnh gọi
không có timeout có thể bị treo vĩnh viễn, chiếm giữ một request slot, một kết nối,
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

`TimeoutOptions` có dạng `{ timeout: number; errorMessage?: string }`
(xem `utils/resilience.ts`). Khi hết thời gian chờ, `withTimeout` sẽ reject với
một `Error` có `name` là `'TimeoutError'` (dùng `isTimeoutError(e)` để kiểm tra).
Bộ đếm thời gian hạn chót nội bộ của nó được xoá ngay lập tức khi promise đầu vào
resolve hoặc reject, vì vậy các lệnh gọi nhanh sẽ không để lại timer đang chờ nào tồn tại.

Tác vụ bên dưới **không** tự động bị huỷ — xem phần "Huỷ bỏ tác vụ" bên dưới.

## `@Timeout` — decorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` export một method interceptor là `Timeout`:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Bọc phần thân phương thức trong một timeout. Giống như `withTimeout`, nó không
huỷ bỏ tác vụ bên dưới.

## Huỷ bỏ tác vụ {#cancellation}

Một timeout không huỷ tác vụ bên dưới chỉ đơn thuần là *bỏ qua* kết quả — tác vụ
vẫn tiếp tục chạy và chiếm giữ tài nguyên. Để huỷ bỏ mang tính phối hợp (cooperative cancellation),
hãy truyền vào một `AbortSignal`:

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

Đối với các thư viện không hỗ trợ abort, tác vụ sẽ chạy cho đến khi hoàn tất
ở chế độ nền. Phương thức của bạn dù sao vẫn trả về lỗi timeout.

## Chọn giá trị timeout {#choosing-a-timeout}

Một timeout nên dài hơn độ trễ hợp lệ tệ nhất mà bạn dự kiến,
cộng thêm một khoảng dự phòng:

| Tác vụ                                     | Khoảng hợp lý     |
| ------------------------------------------ | ----------------- |
| Tra cứu cache                              | 100 ms            |
| RPC nội bộ trong cluster                   | 1–5 s             |
| HTTP API bên ngoài                         | 5–30 s            |
| Upstream chạy dài                          | 60 s+             |

Quá ngắn → gây ra các lỗi timeout giả trên những nhánh xử lý chậm hợp lệ.
Quá dài → cạn kiệt tài nguyên khi dependency bị treo.

Hãy đo đạc trước; chọn giá trị timeout bằng p99.9 × 2.

## Timeout xếp tầng (Cascading timeouts) {#cascading-timeouts}

Timeout trên một chuỗi gọi (service của bạn → A → B → C) là giá trị *nhỏ nhất*
dọc theo chuỗi đó. Nếu C ở bên trong có timeout 30 s còn service của bạn có
timeout 10 s, người dùng sẽ thấy lỗi sau 10 s trong khi C vẫn tiếp tục chạy
ở chế độ nền.

Mô hình chuẩn: truyền hạn chót (deadline) xuống các tầng dưới. Hãy đặt timeout
bên trong ngắn hơn bên ngoài một khoảng chênh lệch nhất định.

## Phát hiện lỗi timeout {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Các anti-pattern {#anti-patterns}

- **Không đặt timeout cho các lệnh gọi ra ngoài.** Lỗi production phổ biến nhất
  trong các hệ thống phân tán.
- **Dùng cùng một timeout ở mọi nơi.** Đặt timeout 30 s cho tra cứu cache là
  vô nghĩa; đặt timeout 5 s cho một lần tải lên dữ liệu lớn sẽ gây lỗi. Hãy điều chỉnh
  phù hợp với từng tác vụ.
- **Có timeout nhưng không huỷ bỏ.** Framework trả về kết quả lỗi; tác vụ vẫn
  tiếp tục chạy. Tài nguyên bị tích tụ dần. Hãy sử dụng abort signal.
- **Bắt `TimeoutError` rồi tiếp tục xử lý.** Một tác vụ đã quá thời gian chờ
  vẫn có thể hoàn tất ở chế độ nền. Việc bắt lỗi và tiếp tục có thể tạo ra các
  tác dụng phụ trùng lặp khi cả hai nhánh cùng chạy.

→ Quay lại [Tổng quan về khả năng phục hồi](./overview.md).
