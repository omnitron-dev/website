---
id: "vi/frontend/prism/http"
slug: "/vi/docs/frontend/prism/http"
title: "Trình khách HTTP"
description: "Các yêu cầu REST có định kiểu, cơ chế hủy, interceptor và thử lại tường minh."
locale: "vi"
canonicalId: "frontend/prism/http"
canonicalSha256: "6dc484fe8bca384d"
---

# Trình khách HTTP {#http-client}

`@omnitron-dev/prism/http` cung cấp `createHttpClient` và thực thể `http`
dùng chung cho các HTTP API thông thường. Mô-đun này tách biệt với trình khách
Netron RPC. Hãy sử dụng nó cho các endpoint REST và tải xuống; sử dụng
[các liên kết Netron của Prism](./index.md#netron-integration--omnitron-devprismnetron)
cho các dịch vụ RPC có tên.

## Gửi yêu cầu {#make-a-request}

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
`headers` (được chuẩn hóa thành khóa chữ thường) và `config` ban đầu. Tham số
generic mô tả payload kỳ vọng; nó không xác thực JSON tại thời điểm chạy. Hãy
xác thực các payload không đáng tin cậy tại ranh giới ứng dụng.

`data` của yêu cầu luôn được tuần tự hóa bằng `JSON.stringify` — `FormData`,
`Blob`, `URLSearchParams` và phần thân chuỗi thô không được truyền nguyên văn
(hãy dùng `fetch` gốc cho tải lên multipart hoặc phần thân yêu cầu dạng nhị
phân). Bước kiểm tra tự động `Content-Type: application/json` sẽ kiểm tra
khóa chữ thường `headers['content-type']`. Khi `responseType` là `'json'`, phần
thân phản hồi không đọc được hoặc không phải JSON sẽ từ chối (reject) với một
`HttpError` mang mã trạng thái HTTP (không bao giờ âm thầm trả về `data: null`
và không bao giờ phát lại phản hồi 2xx).

## Giao diện yêu cầu {#request-surface}

| Phương thức | Tham số |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL và cấu hình yêu cầu tùy chọn |
| `post`, `put`, `patch` | URL, phần thân và cấu hình yêu cầu tùy chọn |
| `request` | Một `HttpRequestConfig` đầy đủ |
| `extend` | Tạo một trình khách khác với cấu hình được hợp nhất |
| `getConfig` | Đọc cấu hình trình khách hiện tại |

`createHttpClient` nhận vào `baseUrl`, `headers`, `timeout` (mặc định
`30_000` ms), `retry`, `withCredentials` (mặc định `false`, ánh xạ tới
`credentials: 'same-origin'`), cùng các `requestInterceptors`,
`responseInterceptors` và `errorInterceptors` ban đầu. Cấu hình theo từng
yêu cầu (`HttpRequestConfig`) bổ sung `params` cho các tham số truy vấn,
`headers`, `responseType` (`json`, `text`, `blob` hoặc `arraybuffer`),
`rawResponse` (bỏ qua phân tích cú pháp phản hồi) và `tags` (siêu dữ liệu của
bên gọi). Hãy cấu hình chính sách CORS và CSRF của máy chủ bất cứ khi nào
`withCredentials: true` đi qua khác origin. `extend()` tạo ảnh chụp nhanh các
interceptor hiện tại của trình khách cha và hợp nhất nông `headers` (nó không
hợp nhất sâu các tùy chọn `retry` lồng nhau).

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

`HttpError` là một interface TypeScript thay vì một lớp tại thời điểm chạy (hãy
thu hẹp kiểu của giá trị bắt được bằng `err instanceof Error && err.name === 'HttpError'`),
cung cấp các trường tùy chọn `status`, `statusText`, `data`, `headers`,
`cancelled` và `timeout`, cùng với `config` của yêu cầu. `timeout` áp dụng cho
mỗi lần thử (bao gồm `fetch` và việc đọc phần thân phản hồi, đồng thời được xóa
trước khi chờ khoảng lùi thử lại), trong khi `signal` vẫn duy trì hiệu lực
xuyên suốt quá trình đọc phần thân phản hồi và thời gian chờ khoảng lùi thử
lại. Một lỗi mạng có thể không có mã trạng thái HTTP. Hãy thu hẹp kiểu của giá
trị bắt được trước khi đọc các thuộc tính đó.

## Interceptor và thử lại {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` và `addErrorInterceptor` trả
về các hàm gỡ bỏ. Hãy cài đặt các interceptor tồn tại lâu dài một lần; gỡ bỏ
các interceptor tạm thời khi đối tượng sở hữu chúng bị giải phóng. Request
interceptor chạy lại ở mỗi lần thử lại; error interceptor chỉ chạy sau khi đã
hết số lần thử lại và luôn ném lại lỗi (chúng không thể thay thế bằng một phản
hồi khôi phục).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Cấu hình thử lại chấp nhận `maxRetries` (mặc định `0`), `retryDelay` (mặc định
là khoảng lùi theo hàm mũ `Math.min(1000 * 2 ** attempt, 30_000)` ms) và
`retryCondition(error, attempt)`. Khi cơ chế thử lại được bật, `retryCondition`
mặc định chỉ thử lại **các phương thức HTTP an toàn (`GET`, `HEAD`, `OPTIONS`)**
khi gặp lỗi mạng, `5xx` và `429` (không bao giờ thử lại các yêu cầu bị hủy
hoặc hết thời gian chờ, lỗi phân tích phần thân 2xx hay lỗi từ response
interceptor). Các thao tác ghi (`POST`, `PUT`, `PATCH`, `DELETE`) đòi hỏi một
`retryCondition` tường minh từ bên gọi và hỗ trợ tính lũy đẳng phía máy chủ
trước khi việc phát lại trở nên an toàn. Thời gian chờ mặc định (`timeout`) của
yêu cầu là `30_000` ms.

Trình khách này cung cấp cơ chế truyền tải, không phải bộ nhớ đệm React. Hãy sử
dụng [các hook truy vấn của Netron](../netron/react.md) cho trạng thái máy chủ
Netron, hoặc để ứng dụng sử dụng tự quản lý việc lưu đệm và làm mới cho REST
API.
