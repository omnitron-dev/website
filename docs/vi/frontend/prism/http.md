---
id: "vi/frontend/prism/http"
slug: "/vi/docs/frontend/prism/http"
title: "Trình khách HTTP"
description: "Yêu cầu REST có kiểu dữ liệu, hủy yêu cầu, interceptor và thử lại tường minh."
locale: "vi"
canonicalId: "frontend/prism/http"
canonicalSha256: "428a0fce9842bb7c"
---

# Trình khách HTTP {#http-client}

`@omnitron-dev/prism/http` cung cấp `createHttpClient` và thực thể `http` dùng
chung cho các API HTTP thông thường. Nó tách biệt với trình khách Netron RPC.
Hãy dùng nó cho các endpoint REST và tải xuống tệp; sử dụng
[tích hợp Netron của Prism](./index.md#netron-integration--omnitron-devprismnetron)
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
`headers` và `config` ban đầu. Tham số kiểu generic mô tả payload kỳ vọng; nó
không xác thực JSON tại thời điểm chạy. Hãy xác thực các payload không đáng
tin cậy tại ranh giới ứng dụng.

## Giao diện yêu cầu {#request-surface}

| Phương thức | Tham số |
| --- | --- |
| `get`, `delete`, `head`, `options` | URL và cấu hình yêu cầu tùy chọn |
| `post`, `put`, `patch` | URL, body và cấu hình yêu cầu tùy chọn |
| `request` | Một `HttpRequestConfig` hoàn chỉnh |
| `extend` | Tạo một trình khách khác với cấu hình được gộp |
| `getConfig` | Đọc cấu hình hiện tại của trình khách |

Sử dụng `params` cho tham số truy vấn, `headers` cho header theo từng yêu cầu
và `responseType` cho `json`, `text`, `blob` hoặc `arraybuffer`.
`withCredentials` điều khiển thông tin xác thực cookie; hãy cấu hình thêm chính
sách CORS và CSRF của máy chủ khi thông tin xác thực đi qua khác nguồn gốc.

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

`HttpError` cung cấp các trường tùy chọn `status`, `data`, `headers`,
`cancelled` và `timeout`, cùng với `config` của yêu cầu. Lỗi mạng có thể không
có mã trạng thái HTTP. Hãy thu hẹp kiểu của giá trị bắt được trước khi đọc các
thuộc tính đó.

## Interceptor và cơ chế thử lại {#interceptors-and-retries}

`addRequestInterceptor`, `addResponseInterceptor` và `addErrorInterceptor` trả
về các hàm gỡ bỏ. Cài đặt các interceptor dài hạn một lần duy nhất; gỡ bỏ các
interceptor tạm thời khi đối tượng sở hữu chúng bị giải phóng.

```typescript
const remove = api.addRequestInterceptor((config) => ({
  ...config,
  headers: { ...config.headers, 'X-Client': 'web' },
}));
// Later, when this integration is disposed:
remove();
```

Cấu hình thử lại chấp nhận `maxRetries`, `retryDelay` và
`retryCondition(error, attempt)`. Thiết lập chính sách thử lại một cách tường
minh cho từng thao tác: việc phát lại một yêu cầu thanh toán hoặc khởi tạo có
thể lặp lại tác dụng phụ. Cần có idempotency key và sự hỗ trợ từ máy chủ trước
khi một yêu cầu như vậy có thể thử lại một cách an toàn.

Trình khách này cung cấp cơ chế truyền tải, không phải bộ nhớ đệm cho React.
Hãy dùng [các hook truy vấn Netron](../netron/react.md) cho trạng thái máy chủ
Netron, hoặc để ứng dụng tiêu thụ tự quản lý việc lưu đệm và làm mới đối với
API REST.
