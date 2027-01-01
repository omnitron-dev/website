---
id: "vi/frontend/prism/http"
slug: "/vi/docs/frontend/prism/http"
title: "Trình khách HTTP"
description: "Yêu cầu REST định kiểu, hủy bỏ yêu cầu, interceptor và thử lại tường minh."
locale: "vi"
canonicalId: "frontend/prism/http"
canonicalSha256: "3a435ec791ebd255"
---

# Trình khách HTTP {#http-client}

`@omnitron-dev/prism/http` cung cấp `createHttpClient` và thực thể `http` dùng chung cho các HTTP API thông thường. Thành phần này tách biệt với RPC client của Netron. Hãy dùng nó cho các endpoint REST và tác vụ tải xuống; dùng [các binding Netron của Prism](./index.md#netron-integration--omnitron-devprismnetron) cho các dịch vụ RPC có tên.

## Thực hiện yêu cầu {#make-a-request}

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

Kết quả trả về là `HttpResponse<T>` gồm `data`, `status`, `statusText`, `headers` (được chuẩn hóa về khóa chữ thường) và `config` ban đầu. Kiểu generic mô tả payload kỳ vọng; nó không xác thực JSON tại thời điểm chạy (runtime). Hãy xác thực các payload không đáng tin cậy tại ranh giới ứng dụng.

`data` của yêu cầu luôn được tuần tự hóa bằng `JSON.stringify` — `FormData`, `Blob`, `URLSearchParams` và phần thân chuỗi thô sẽ không được truyền nguyên vẹn (hãy dùng `fetch` gốc cho tải lên multipart hoặc phần thân yêu cầu dạng nhị phân). Bước kiểm tra tự động `Content-Type: application/json` sẽ kiểm tra khóa chữ thường `headers['content-type']`. Khi `responseType` là `'json'`, phần thân phản hồi không thể đọc hoặc không phải JSON giờ đây sẽ bị từ chối với một `HttpError` mang mã trạng thái HTTP (không bao giờ âm thầm trả về `data: null` và không bao giờ phát lại phản hồi 2xx).

## Bề mặt yêu cầu {#request-surface}

| Phương thức | Tham số |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL và cấu hình yêu cầu tùy chọn |
| `post`, `put`, `patch` | URL, phần thân (body) và cấu hình yêu cầu tùy chọn |
| `request` | Một `HttpRequestConfig` đầy đủ |
| `extend` | Tạo một client khác với cấu hình được gộp |
| `getConfig` | Đọc cấu hình hiện tại của client |

`createHttpClient` chấp nhận `baseUrl`, `headers`, `timeout` (mặc định `30_000` ms), `retry`, `withCredentials` (mặc định `false`, ánh xạ tới `credentials: 'same-origin'`), cùng các `requestInterceptors`, `responseInterceptors` và `errorInterceptors` ban đầu. Cấu hình cho từng yêu cầu (`HttpRequestConfig`) bổ sung `params` cho các tham số truy vấn, `headers`, `responseType` (`json`, `text`, `blob` hoặc `arraybuffer`), `rawResponse` (bỏ qua bước phân tích cú pháp phản hồi) và `tags` (siêu dữ liệu của bên gọi). Hãy cấu hình chính sách CORS và CSRF của máy chủ bất cứ khi nào `withCredentials: true` vượt qua ranh giới origin. `extend()` chụp lại các interceptor hiện tại của client cha và gộp nông `headers` (nó không gộp sâu các tùy chọn `retry` lồng nhau).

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

`HttpError` là một TypeScript interface chứ không phải class tại runtime (hãy thu hẹp kiểu cho giá trị bắt được bằng `err instanceof Error && err.name === 'HttpError'`), cung cấp các trường tùy chọn `status`, `statusText`, `data`, `headers`, `cancelled` và `timeout`, cùng với `config` của yêu cầu. Cả `signal` và `timeout` vẫn duy trì hiệu lực trong khi đọc phần thân phản hồi và trong thời gian chờ lùi dần (backoff) giữa các lần thử lại. Một lỗi mạng có thể không có mã trạng thái HTTP. Hãy thu hẹp kiểu giá trị bắt được trước khi đọc các thuộc tính đó.

## Interceptor và thử lại {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` và `addErrorInterceptor` trả về các hàm gỡ bỏ. Hãy cài đặt các interceptor tồn tại lâu dài một lần duy nhất; gỡ bỏ các interceptor tạm thời khi thành phần sở hữu chúng bị giải phóng. Các request interceptor chạy lại ở mỗi lần thử lại; các error interceptor chỉ chạy sau khi đã hết lượt thử lại và luôn ném lại lỗi (chúng không thể thay thế bằng một phản hồi khôi phục).

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Cấu hình thử lại chấp nhận `maxRetries` (mặc định `0`), `retryDelay` (mặc định lùi dần theo hàm mũ `Math.min(1000 * 2 ** attempt, 30_000)` ms) và `retryCondition(error, attempt)`. Khi tính năng thử lại được bật, `retryCondition` mặc định chỉ thử lại **các phương thức HTTP an toàn (`GET`, `HEAD`, `OPTIONS`)** khi gặp lỗi mạng, `5xx` và `429` (không bao giờ thử lại các yêu cầu bị hủy hoặc quá thời gian chờ, lỗi phân tích cú pháp phần thân 2xx hoặc lỗi response-interceptor). Các thao tác ghi (`POST`, `PUT`, `PATCH`, `DELETE`) yêu cầu phải có `retryCondition` tường minh từ bên gọi và hỗ trợ tính lũy đẳng (idempotency) phía máy chủ trước khi việc phát lại trở nên an toàn. Thời gian chờ `timeout` mặc định của yêu cầu là `30_000` ms.

Client này cung cấp cơ chế truyền tải, không phải bộ nhớ đệm (cache) cho React. Hãy dùng [các hook truy vấn Netron](../netron/react.md) cho trạng thái máy chủ Netron, hoặc để ứng dụng sử dụng tự quản lý việc lưu đệm và vô hiệu hóa bộ nhớ đệm cho REST API.
