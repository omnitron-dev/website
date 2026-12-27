---
sidebar_position: 4
id: "vi/titan/resilience/timeout"
slug: "/vi/docs/titan/resilience/timeout"
title: "Thời gian chờ (Timeout)"
description: "Các lời gọi có giới hạn thời gian — mọi phụ thuộc bên ngoài đều cần một thời hạn hoàn thành."
locale: "vi"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# Thời gian chờ (Timeout) {#timeout}

Mọi lời gọi đến một phụ thuộc bên ngoài đều cần có giới hạn thời gian chờ (timeout). Một lời gọi không có timeout có thể bị treo vô thời hạn, chiếm giữ một slot yêu cầu, một kết nối, hoặc một worker thread.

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

`TimeoutOptions` có dạng `{ timeout: number; errorMessage?: string }` (xem `utils/resilience.ts`). Khi hết thời gian chờ, `withTimeout` sẽ reject với một `Error` có `name` là `'TimeoutError'` (dùng `isTimeoutError(e)` để kiểm tra).

Tác vụ bên dưới **không** tự động bị hủy — xem mục "Hủy tác vụ" bên dưới.

## `@Timeout` — decorator {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` export một method interceptor tên là `Timeout`:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Bọc phần thân phương thức trong một giới hạn thời gian chờ. Tương tự `withTimeout`, decorator này không hủy tác vụ bên dưới.

## Hủy tác vụ {#cancellation}

Một timeout không hủy tác vụ bên dưới thực chất chỉ *bỏ qua* kết quả — tác vụ đó vẫn tiếp tục chạy và chiếm giữ tài nguyên. Để hỗ trợ hủy phối hợp (cooperative cancellation), hãy truyền vào một `AbortSignal`:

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

Đối với các thư viện không hỗ trợ hủy, tác vụ vẫn tiếp tục chạy cho đến khi hoàn tất ở chế độ nền. Dù vậy, phương thức của bạn vẫn trả về lỗi timeout.

## Lựa chọn giá trị timeout {#choosing-a-timeout}

Giá trị timeout nên lớn hơn độ trễ hợp lệ tệ nhất mà bạn dự kiến, cộng thêm một khoảng dự phòng:

| Thao tác                                   | Khoảng hợp lý     |
| ------------------------------------------ | ----------------- |
| Tra cứu cache                              | 100 ms            |
| RPC trong cụm (in-cluster RPC)             | 1–5 s             |
| HTTP API bên ngoài                         | 5–30 s            |
| Upstream chạy dài                          | 60 s+             |

Quá ngắn → gây ra các lỗi timeout giả trên những nhánh xử lý chậm nhưng hợp lệ.
Quá dài → cạn kiệt tài nguyên khi phụ thuộc bị treo.

Hãy đo lường trước; chọn timeout ở mức p99.9 × 2.

## Timeout phân tầng (Cascading timeouts) {#cascading-timeouts}

Timeout trên một chuỗi lời gọi (service của bạn → A → B → C) là giá trị *nhỏ nhất* dọc theo chuỗi đó. Nếu C bên trong có timeout 30 s còn service của bạn có timeout 10 s, người dùng sẽ gặp lỗi sau 10 s trong khi C vẫn tiếp tục chạy ở chế độ nền.

Mô hình khuyến nghị: truyền thời hạn (deadline) xuống các tầng dưới. Đặt timeout của tầng bên trong ngắn hơn tầng bên ngoài một khoảng chênh lệch hợp lý.

## Phát hiện lỗi timeout {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Các mẫu thiết kế cần tránh (Anti-patterns) {#anti-patterns}

- **Không đặt timeout cho các lời gọi ra ngoài.** Đây là lỗi production phổ biến nhất trong các hệ thống phân tán.
- **Dùng cùng một giá trị timeout ở mọi nơi.** Timeout 30 s cho một thao tác tra cứu cache là vô nghĩa; timeout 5 s cho một tác vụ tải lên lớn sẽ khiến tính năng bị lỗi. Hãy chọn timeout phù hợp với từng thao tác.
- **Có timeout nhưng không hủy tác vụ.** Framework trả về kết quả lỗi; tác vụ vẫn tiếp tục chạy. Tài nguyên bị tích tụ dần. Hãy sử dụng abort signal.
- **Bắt `TimeoutError` rồi tiếp tục xử lý.** Một tác vụ đã quá thời gian chờ vẫn có thể hoàn tất ở chế độ nền. Việc bắt lỗi và đi tiếp có thể tạo ra các tác dụng phụ trùng lặp khi cả hai nhánh cùng chạy.

→ Quay lại [Tổng quan về khả năng phục hồi (Resilience)](./overview.md).
