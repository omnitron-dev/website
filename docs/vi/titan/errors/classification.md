---
sidebar_position: 4
id: "vi/titan/errors/classification"
slug: "/vi/docs/titan/errors/classification"
title: "Phân loại lỗi"
description: "Phân loại lỗi để phục vụ telemetry, quyết định thử lại và cảnh báo."
locale: "vi"
canonicalId: "titan/errors/classification"
canonicalSha256: "b8c8d82a51ce02d2"
---

# Phân loại lỗi {#error-classification}

Các loại sự cố khác nhau cần có cách phản ứng khác nhau. Lỗi 404 không
phải là lỗi 500. Lỗi hết thời gian chờ (timeout) không phải là lỗi xác
thực. Titan cung cấp các hàm trợ giúp phân loại ở hai nơi.

## Phân loại dựa trên `ErrorCode` {#errorcode-driven-classification}

Cách phân loại nhanh nhất là sử dụng chính mã lỗi. Với một `ErrorCode`
đã biết:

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

Các hàm trợ giúp này hoạt động chỉ dựa trên mã lỗi — không cần toàn bộ
instance lỗi. Rất hữu ích trong middleware và telemetry khi bạn chỉ có
mã lỗi.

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

Việc ánh xạ từ `ErrorCode` sang `ErrorCategory` là trách nhiệm của phần
triển khai (`getErrorCategory(code)`); enum đóng vai trò là bộ từ vựng.

## `isOperationalError(error)` — cho các quyết định thử lại {#isoperationalerrorerror--for-retry-decisions}

Lỗi vận hành (operational error) là những lỗi do hệ thống bên ngoài gây ra
(mạng, ổ đĩa, cơ sở dữ liệu, API bên thứ ba) — khác với lỗi lập trình.
Chúng thường có thể thử lại được.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Bộ phân loại nhận diện được:

- Các mã Postgres `SQLSTATE` thuộc tập lỗi vận hành (lỗi kết nối,
  hết thời gian chờ, lỗi tuần tự hóa, v.v.).
- Các mã lỗi mạng (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`,
  `ENETUNREACH`, …).
- Các lỗi framework cụ thể có gợi ý thử lại.

Bạn có thể mở rộng tập lỗi vận hành với `createOperationalErrorRecorder`
— xem mã nguồn trong `utils/error-classification.ts`.

## Kết hợp sử dụng {#putting-it-together}

Một mẫu thử lại / telemetry điển hình:

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';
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
      await sleep(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

Để có khả năng phục hồi dựng sẵn, hãy sử dụng `retry()` và
`CircuitBreaker` từ `@omnitron-dev/titan/utils/resilience.ts` — xem
[Khả năng phục hồi](../resilience/overview.md).

## Phân nhóm telemetry {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.counter('rpc.errors', {
    code:    String(code),
    category: getErrorCategory(code),
  }).inc();
  throw e;
}
```

Giờ đây các bảng điều khiển của bạn có thể hiển thị "lỗi phía client"
tách biệt với "lỗi phía server" — nhóm đầu thường là lỗi của phía client;
nhóm sau thường cho thấy có vấn đề ở phía hệ thống của bạn.

## Chính sách cảnh báo {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, ({ error }) => {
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

- **Thử lại dựa trên `instanceof Error`.** Cách này bắt tất cả mọi thứ,
  bao gồm cả lỗi lập trình (sẽ tiếp tục thất bại nếu chạy lại) và lỗi
  xác thực dữ liệu (sẽ không thay đổi kết quả). Hãy phân loại trước khi
  thử lại.
- **So khớp chuỗi thông điệp lỗi.** Rất dễ vỡ. Nếu thông điệp thay đổi
  (đa ngôn ngữ i18n, nâng cấp thư viện), việc phân loại sẽ hỏng một cách
  âm thầm. Hãy sử dụng mã lỗi.
- **Coi mọi lỗi 5xx đều là lỗi tạm thời.** Lỗi 500 thường là lỗi code,
  không phải sự cố nhất thời. Hãy xác định cụ thể mã lỗi nào đáng để thử
  lại (`isRetryableError(code)` là mặc định an toàn).

→ Quay lại [Tổng quan về lỗi](./overview.md).
