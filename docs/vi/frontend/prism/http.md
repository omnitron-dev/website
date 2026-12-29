---
id: "vi/frontend/prism/http"
slug: "/vi/docs/frontend/prism/http"
title: "Trình khách HTTP"
description: "Các yêu cầu REST có định kiểu, hủy yêu cầu, interceptor và cơ chế thử lại tường minh."
locale: "vi"
canonicalId: "frontend/prism/http"
canonicalSha256: "3623bf3da928200c"
---

# Trình khách HTTP {#http-client}

`@omnitron-dev/prism/http` cung cấp `createHttpClient` và thực thể `http` dùng chung
cho các API HTTP thông thường. Thành phần này tách biệt với trình khách Netron RPC.
Hãy sử dụng nó cho các endpoint REST và tải xuống; sử dụng
[các binding Netron của Prism](./index.md#netron-integration--omnitron-devprismnetron)
cho các dịch vụ RPC được đặt tên.

## Thực hiện một yêu cầu {#make-a-request}

```typescript
import { createHttpClient } from '@omnitron-dev/prism/http';

const api = createHttpClient({
  baseUrl: '/api',
  timeout: 10_000,
  retry: { maxRetries: 0 },
});

interface Profile { id: string; displayName: string }
const response = await api.get<Profile>('/profile');
console.log(response.data.displayName, response.status);
```

Kết quả trả về là `HttpResponse<T>` gồm `data`, `status`, `statusText`,
`headers` (được chuẩn hóa thành khóa chữ thường) và `config` ban đầu. Tham số generic
mô tả kiểu payload kỳ vọng; nó không kiểm tra hợp lệ JSON tại thời điểm chạy. Hãy xác thực
các payload không đáng tin cậy tại ranh giới của ứng dụng.

`data` của yêu cầu luôn được tuần tự hóa bằng `JSON.stringify` — `FormData`, `Blob`,
`URLSearchParams` và phần thân chuỗi thô không được truyền nguyên vẹn qua hàm này (hãy dùng
`fetch` gốc cho tải lên multipart hoặc phần thân yêu cầu dạng nhị phân). Cơ chế tự động kiểm tra
`Content-Type: application/json` sẽ kiểm tra khóa chữ thường `headers['content-type']`.
Khi `responseType` là `'json'`, phần thân phản hồi không phải JSON sẽ âm thầm hoàn thành với
`data: null` thay vì ném ra lỗi.

## Các phương thức gửi yêu cầu {#request-surface}

| Phương thức | Tham số |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL và cấu hình yêu cầu tùy chọn |
| `post`, `put`, `patch` | URL, phần thân và cấu hình yêu cầu tùy chọn |
| `request` | Một đối tượng `HttpRequestConfig` hoàn chỉnh |
| `extend` | Tạo một client khác với cấu hình đã gộp |
| `getConfig` | Đọc cấu hình client hiện tại |

`createHttpClient` nhận các tùy chọn `baseUrl`, `headers`, `timeout` (mặc định `30_000` ms),
`retry`, `withCredentials` (mặc định `false`, ánh xạ tới `credentials: 'same-origin'`),
cùng các `requestInterceptors`, `responseInterceptors` và `errorInterceptors` ban đầu.
Cấu hình cho từng yêu cầu (`HttpRequestConfig`) bổ sung `params` cho các tham số truy vấn,
`headers`, `responseType` (`json`, `text`, `blob`, hoặc `arraybuffer`),
`rawResponse` (bỏ qua bước phân tích cú pháp phản hồi), và `tags` (siêu dữ liệu của bên gọi). Hãy cấu hình
chính sách CORS và CSRF của máy chủ bất cứ khi nào `withCredentials: true` vượt qua ranh giới
origin. `extend()` tạo ảnh chụp nhanh (snapshot) các interceptor hiện tại của client cha và gộp nông
`headers` (không gộp sâu các tùy chọn `retry` lồng nhau).

## Hủy tác vụ khi giải phóng {#cancel-work-on-disposal}

```typescript
const controller = new AbortController();
const pending = api.get('/reports', { signal: controller.signal });
// On navigation or component cleanup:
controller.abort();
try {
  await pending;
} catch (error) {
  // Distinguish cancellation from an actionable request failure.
}
```

`HttpError` là một interface TypeScript thay vì một class tại thời điểm chạy (thu hẹp kiểu của giá trị bắt được
bằng `err instanceof Error && err.name === 'HttpError'`), cung cấp các trường tùy chọn
`status`, `statusText`, `data`, `headers`, `cancelled` và `timeout`,
cùng với `config` của yêu cầu. Một lỗi mạng có thể không có mã trạng thái HTTP.
Hãy thu hẹp kiểu giá trị bắt được trước khi đọc các thuộc tính đó.

## Interceptor và cơ chế thử lại {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` và `addErrorInterceptor`
trả về các hàm gỡ bỏ. Hãy cài đặt các interceptor tồn tại lâu dài một lần; gỡ bỏ
các interceptor tạm thời khi thành phần sở hữu chúng bị giải phóng. Các request interceptor chạy lại ở mỗi
lần thử lại; các error interceptor chỉ chạy sau khi đã dùng hết số lần thử lại và
luôn ném lại lỗi (chúng không thể thay thế bằng một phản hồi khôi phục).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Cấu hình thử lại nhận `maxRetries` (mặc định `0`), `retryDelay`
(mặc định giãn cách lũy thừa `Math.min(1000 * 2 ** attempt, 30_000)` ms) và
`retryCondition(error, attempt)` (mặc định thử lại với lỗi mạng, `5xx` và
`429`, đồng thời không bao giờ thử lại các yêu cầu đã bị hủy hoặc hết thời gian chờ). Thời gian
`timeout` mặc định của yêu cầu là `30_000` ms. Hãy thiết lập chính sách thử lại một cách tường minh cho từng
tác vụ: việc phát lại một yêu cầu thanh toán hoặc tạo mới có thể gây trùng lặp tác dụng
phụ. Cần có khóa idempotency và sự hỗ trợ từ máy chủ trước khi một yêu cầu như vậy
có thể thử lại một cách an toàn.

Trình khách này cung cấp cơ chế truyền tải, không phải bộ nhớ đệm React. Hãy sử dụng
[các query hook của Netron](../netron/react.md) cho trạng thái máy chủ Netron, hoặc để
ứng dụng sử dụng tự quản lý việc lưu đệm và làm mới dữ liệu cho API REST.
