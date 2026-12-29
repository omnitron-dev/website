---
sidebar_position: 4
id: "vi/titan/errors/classification"
slug: "/vi/docs/titan/errors/classification"
title: "Phân loại lỗi"
description: "Phân loại lỗi để đưa ra quyết định về telemetry, thử lại và cảnh báo."
locale: "vi"
canonicalId: "titan/errors/classification"
canonicalSha256: "4627a2900d88ee32"
---

# Phân loại lỗi {#error-classification}

Mỗi loại lỗi cần một cách xử lý khác nhau. Lỗi 404 không phải là 500. Lỗi quá thời gian (timeout) không phải là lỗi xác thực. Titan cung cấp các hàm trợ giúp phân loại ở hai nơi.

## Phân loại dựa trên `ErrorCode` {#errorcode-driven-classification}

Cách phân loại nhanh nhất là dùng chính mã lỗi. Với một `ErrorCode` đã biết:

```typescript
import {
  ErrorCode,
  ErrorCategory,
  getErrorCategory,
  isClientError,
  isServerError,
  isRetryableError,
  getErrorName,
  getDefaultMessage,
} from '@omnitron-dev/titan/errors';

const code = ErrorCode.SERVICE_UNAVAILABLE;

getErrorCategory(code);   // ErrorCategory.SERVER
isClientError(code);      // false  — 5xx
isServerError(code);      // true
isRetryableError(code);   // true   — 503 is retryable
getErrorName(code);       // 'SERVICE_UNAVAILABLE'
getDefaultMessage(code);  // 'The service is temporarily unavailable'
```

Các hàm trợ giúp này chỉ hoạt động trên mã lỗi — không cần đối tượng lỗi đầy đủ (các export đi kèm gồm `toHttpStatus` và `ERROR_METADATA`). Điều này rất hữu ích trong middleware và telemetry khi bạn chỉ có mã lỗi. Lưu ý rằng `isRetryableError(code)` trả về `true` cho các mã `408`, `429`, `500`, `502`, `503`, `504`, `507` và `511` — bao gồm cả `500 INTERNAL_SERVER_ERROR`.

## Enum `ErrorCategory` {#errorcategory-enum}

```typescript
import { ErrorCategory } from '@omnitron-dev/titan/errors';

ErrorCategory.CLIENT       // 4xx
ErrorCategory.SERVER       // 5xx
ErrorCategory.AUTH         // 401, 403, 407
ErrorCategory.VALIDATION   // 422
ErrorCategory.RATE_LIMIT   // 429
ErrorCategory.SUCCESS      // 2xx
ErrorCategory.CUSTOM       // 600+
```

Việc ánh xạ từ `ErrorCode` sang `ErrorCategory` thuộc trách nhiệm của phần triển khai (`getErrorCategory(code)`); enum chỉ đóng vai trò là tập từ vựng.

## `isOperationalError(error)` — phục vụ quyết định thử lại {#isoperationalerrorerror--for-retry-decisions}

Lỗi vận hành (operational error) là những lỗi do hệ thống bên ngoài gây ra (mạng, ổ đĩa, cơ sở dữ liệu, API bên thứ ba) — khác với lỗi lập trình (programming bug). Các lỗi này thường có thể thử lại được.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Bộ phân loại kiểm tra `code` / `errno` (và kiểm tra đệ quy `cause`) dựa trên hai tập hợp được export:

- `OPERATIONAL_PG_SQLSTATES` — các mã `SQLSTATE` của Postgres nằm trong tập lỗi vận hành (lỗi kết nối, timeout, serialization, v.v.).
- `OPERATIONAL_NET_CODES` — các mã lỗi mạng (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH`, …).

Để phát hiện bão lỗi vận hành kéo dài, hãy dùng `createOperationalErrorRecorder({ windowMs?, maxErrors? })` (từ `@omnitron-dev/titan/utils`), hàm này trả về một bộ đếm cửa sổ trượt `() => boolean` (mặc định `25` lỗi trong mỗi `60_000` ms) — nó theo dõi mức độ leo thang của bão lỗi thay vì mở rộng các tập mã lỗi vận hành.

## Kết hợp sử dụng {#putting-it-together}

Một mẫu thử lại / telemetry điển hình:

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff, isOperationalError } from '@omnitron-dev/titan/utils';
import { TitanError, isRetryableError } from '@omnitron-dev/titan/errors';

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const retryable =
        isOperationalError(e) ||
        (e instanceof TitanError && isRetryableError(e.code));
      if (!retryable) throw e;
      await delay(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

Để dùng các cơ chế phục hồi có sẵn, hãy sử dụng `retry()` và `CircuitBreaker` từ `@omnitron-dev/titan/utils` — xem [Khả năng phục hồi](../resilience/overview.md).

## Phân tách telemetry {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.recordTyped('counter', 'rpc_errors_total', {
    app:      'my-api',
    code:     String(code),
    category: getErrorCategory(code),
  }, 1);
  throw e;
}
```

Giờ đây dashboard của bạn có thể hiển thị riêng biệt "lỗi client" và "lỗi server" — nhóm đầu thường là lỗi từ phía client; nhóm sau thường báo hiệu sự cố ở phía hệ thống của bạn.

## Chính sách cảnh báo {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  const code = error instanceof TitanError ? error.code : ErrorCode.INTERNAL_ERROR;

  if (isServerError(code) || isRetryableError(code)) {
    oncall.page({ error });
  }
  if (code === ErrorCode.UNAUTHORIZED || code === ErrorCode.FORBIDDEN) {
    securityFeed.report(error);
  }
});
```

## Các anti-pattern cần tránh {#anti-patterns}

- **Thử lại dựa trên `instanceof Error`.** Cách này bắt tất cả mọi lỗi, bao gồm cả lỗi lập trình (vốn sẽ tiếp tục thất bại) và lỗi kiểm tra dữ liệu (vốn không tự thay đổi). Hãy phân loại trước khi thử lại.
- **So khớp chuỗi thông báo lỗi.** Rất dễ vỡ. Nếu nội dung thông báo thay đổi (do đa ngôn ngữ i18n, nâng cấp thư viện), việc phân loại sẽ hỏng âm thầm. Hãy dùng mã lỗi.
- **Thử lại mù quáng lỗi `500 INTERNAL_ERROR`.** Vì `isRetryableError(500)` trả về `true` (tập mã có thể thử lại là `408, 429, 500, 502, 503, 504, 507, 511`), hãy loại trừ tường minh `ErrorCode.INTERNAL_ERROR` trong hàm điều kiện (predicate) khi thử lại các lời gọi không có tính bất biến (non-idempotent) hoặc khi mã 500 biểu thị lỗi ứng dụng thay vì lỗi hạ tầng tạm thời.

→ Quay lại [Tổng quan về lỗi](./overview.md).
