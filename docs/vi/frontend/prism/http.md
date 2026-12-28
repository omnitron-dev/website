---
id: "vi/frontend/prism/http"
slug: "/vi/docs/frontend/prism/http"
title: "Trình khách HTTP"
description: "Yêu cầu REST định kiểu, hủy bỏ, interceptor và thử lại tường minh."
locale: "vi"
canonicalId: "frontend/prism/http"
canonicalSha256: "249a24d7607e2dd4"
---

# Trình khách HTTP {#http-client}

`@omnitron-dev/prism/http` cung cấp `createHttpClient` và thực thể `http` dùng chung
cho các API HTTP thông thường. Nó tách biệt với trình khách Netron RPC.
Hãy sử dụng nó cho các endpoint REST và tải xuống tệp; sử dụng
[các binding Netron của Prism](./index.md#netron-integration--omnitron-devprismnetron)
cho các dịch vụ RPC được đặt tên.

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
`headers` và `config` ban đầu. Kiểu generic mô tả payload kỳ vọng;
nó không xác thực JSON tại thời điểm chạy. Hãy xác thực các payload
không đáng tin cậy tại ranh giới ứng dụng.

## Giao diện yêu cầu {#request-surface}

| Phương thức | Tham số |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL và cấu hình yêu cầu tùy chọn |
| `post`, `put`, `patch` | URL, body và cấu hình yêu cầu tùy chọn |
| `request` | Một `HttpRequestConfig` hoàn chỉnh |
| `extend` | Tạo một trình khách khác với cấu hình đã gộp |
| `getConfig` | Đọc cấu hình trình khách hiện tại |

Sử dụng `params` cho tham số truy vấn, `headers` cho header theo từng yêu cầu và
`responseType` cho `json`, `text`, `blob` hoặc `arraybuffer`. `withCredentials`
kiểm soát thông tin xác thực cookie; hãy cấu hình thêm chính sách CORS và CSRF của máy chủ
khi thông tin xác thực đi qua khác origin.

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

`HttpError` cung cấp các trường tùy chọn `status`, `data`, `headers`, `cancelled` và
`timeout`, cùng với `config` của yêu cầu. Một lỗi mạng có thể không có
mã trạng thái HTTP. Hãy thu hẹp kiểu của giá trị bắt được trước khi đọc các thuộc tính đó.

## Interceptor và thử lại {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` và `addErrorInterceptor`
trả về các hàm gỡ bỏ. Hãy cài đặt các interceptor tồn tại lâu dài một lần duy nhất; gỡ bỏ
các interceptor tạm thời khi thành phần sở hữu chúng bị giải phóng.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Cấu hình thử lại chấp nhận `maxRetries` (mặc định `0`), `retryDelay`
(mặc định là độ trễ tăng theo cấp số nhân `Math.min(1000 * 2 ** attempt, 30_000)` ms) và
`retryCondition(error, attempt)` (mặc định thử lại với lỗi mạng, `5xx` và
`429`, đồng thời không bao giờ thử lại các yêu cầu đã hủy hoặc quá thời gian chờ). `timeout` mặc định
của yêu cầu là `30_000` ms. Hãy thiết lập chính sách thử lại một cách tường minh cho từng
thao tác: việc phát lại yêu cầu thanh toán hoặc tạo mới có thể nhân đôi tác dụng phụ.
Cần có khóa idempotency và sự hỗ trợ từ máy chủ trước khi một yêu cầu như vậy
an toàn để thử lại.

Trình khách chỉ cung cấp cơ chế truyền tải, không phải bộ nhớ đệm React. Hãy sử dụng
[các hook truy vấn Netron](../netron/react.md) cho trạng thái máy chủ Netron, hoặc để
ứng dụng sử dụng tự quản lý bộ nhớ đệm và vô hiệu hóa dữ liệu cho REST API.
