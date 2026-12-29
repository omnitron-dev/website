---
sidebar_position: 1
id: "vi/titan/errors/overview"
slug: "/vi/docs/titan/errors/overview"
title: "Lỗi"
description: "Hệ thống lỗi định kiểu chặt chẽ được xây dựng dựa trên TitanError, mã trạng thái HTTP và các factory theo ErrorCode."
locale: "vi"
canonicalId: "titan/errors/overview"
canonicalSha256: "4232f2fd219eb592"
---

# Lỗi {#errors}

Trong Titan, lỗi là **giá trị** — các thực thể của `TitanError` (hoặc một trong các lớp con chuyên biệt của nó) mang theo một mã lỗi, mã trạng thái kiểu HTTP, thông điệp và một đối tượng `details` có cấu trúc. Chúng được tuần tự hóa qua Netron mà vẫn giữ nguyên danh tính.

Trang này là điểm khởi đầu. Xem chi tiết tại:

- [Hệ thống phân cấp](./hierarchy.md) — mọi lớp lỗi.
- [Các factory](./factories.md) — các namespace `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Phân loại](./classification.md) — phân nhóm lỗi phục vụ đo đạc từ xa
  (telemetry) và khả năng phục hồi.

## Lớp cơ sở — `TitanError` {#the-base-class--titanerror}

```typescript
class TitanError extends Error {
  readonly code:        ErrorCode | number;
  readonly category:    ErrorCategory;
  readonly httpStatus:  number;
  readonly details:     Record<string, any>;
  readonly context:     ErrorContext;
  readonly timestamp:   number;
  readonly requestId?:     string;
  readonly correlationId?: string;
  readonly spanId?:     string;
  readonly traceId?:    string;
  // …plus isRetryable() / getRetryStrategy() / withContext() /
  //    withDetails() / toJSON() helpers
}
```

Ba lý do lớp này kế thừa từ `Error` gốc:

- `instanceof Error` giúp tương thích tốt với các công cụ bên thứ ba.
- Thuộc tính `stack` được bảo toàn.
- Async stack trace trong Node hiện đại được gắn tự nhiên.

Khởi tạo trực tiếp khi không có factory nào phù hợp:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — từ vựng chung {#errorcode--the-universal-vocabulary}

`ErrorCode` là enum mà framework sử dụng để phân loại lỗi. Mỗi mã ánh xạ tới:

- Một mã trạng thái HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Một `ErrorCategory` (lỗi phía client, lỗi phía server hoặc lỗi tạm thời).
- Một thông điệp mặc định.
- Một gợi ý về chính sách thử lại (retry policy).

```typescript
import { ErrorCode } from '@omnitron-dev/titan/errors';

ErrorCode.BAD_REQUEST          // 400
ErrorCode.UNAUTHORIZED         // 401
ErrorCode.FORBIDDEN            // 403
ErrorCode.NOT_FOUND            // 404
ErrorCode.CONFLICT             // 409
ErrorCode.VALIDATION_ERROR     // 422
ErrorCode.RATE_LIMITED         // 429
ErrorCode.INTERNAL_ERROR       // 500
ErrorCode.SERVICE_UNAVAILABLE  // 503
// …more
```

## Ném đúng loại lỗi {#throwing-the-right-error}

Cách chuẩn mực để ném lỗi là thông qua namespace `Errors` — các phương thức factory ngắn gọn tạo ra một `TitanError` được định kiểu chính xác:

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

@Public()
async findById(id: string) {
  const user = await this.repo.findById(id);
  if (!user) throw Errors.notFound('user', id);
  return user;
}

@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

Namespace `Errors` có các phương thức cho mọi trường hợp phổ biến:

| Factory                               | Trạng thái | Mã lỗi                |
| ------------------------------------- | ---------- | --------------------- |
| `Errors.badRequest(msg, …)`           | 400        | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`            | 401        | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`               | 403        | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`      | 404        | `NOT_FOUND`           |
| `Errors.conflict(msg, …)`             | 409        | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409        | `CONFLICT`            |
| `Errors.validation(fields, opts?)`    | 422        | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)` | 429        | `TOO_MANY_REQUESTS`   |
| `Errors.internal(msg, ...)`           | 500        | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`             | 503        | `SERVICE_UNAVAILABLE` |

Các namespace khác:

- **`NetronErrors`** — dành riêng cho tầng truyền tải (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — khi bạn muốn sử dụng cụ thể lớp con `HttpError`.
- **`AuthErrors`** — dành cho các lớp con `AuthError` và `PermissionError`
  (sử dụng `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` cho
  `RateLimitError`).

Xem [Các factory](./factories.md) để biết toàn bộ API.

## Mã trạng thái HTTP là chuẩn chung {#the-http-status-code-is-universal}

Mã trạng thái là cầu nối giữa mọi tầng truyền tải và mọi framework. Ngay cả khi bạn phục vụ qua WebSocket, lỗi của bạn vẫn mang mã trạng thái kiểu HTTP để client (hoặc bất kỳ middleware nào) có thể định tuyến dựa trên đó.

## Ở phía client {#on-the-client}

Netron bảo toàn mã lỗi, trạng thái và chi tiết khi truyền qua mạng. Phía client nhận được một `TitanError` (hoặc lớp con tương ứng) với cùng payload:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

Để phân biệt theo lớp, hãy kiểm tra dựa trên các lớp lỗi hẹp hơn (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) — xem [Hệ thống phân cấp](./hierarchy.md).

## Lỗi nội bộ so với lỗi miền nghiệp vụ {#internal-vs-domain-errors}

Framework phân biệt hai nhóm lỗi sau:

- **Lỗi miền nghiệp vụ (Domain errors)** — các thực thể của `TitanError` (hoặc lớp con của nó) được ném ra từ logic nghiệp vụ của bạn. Hiển thị tới client. Client nhận được lỗi định kiểu với đầy đủ mã lỗi, trạng thái và chi tiết nguyên vẹn.
- **Lỗi gốc / lỗi bên thứ ba** — được chuyển đổi thông qua `toTitanError(error)`:
  - Lỗi xác thực Zod trở thành `400 BAD_REQUEST` kèm `issues` có cấu trúc.
  - PostgreSQL `SQLSTATE` `22xxx` trở thành `400` và `23xxx` trở thành `409`
    (kèm thông điệp đã được ẩn chi tiết nhạy cảm, an toàn cho client).
  - Các lỗi có thuộc tính `.status` / `.statusCode` được giữ nguyên mã trạng thái HTTP và thông điệp.
  - Các lỗi lập trình (`TypeError`, `RangeError`, `ReferenceError`, `SyntaxError`), lỗi hệ thống (`errno` / `syscall` / `ERR_*`) và các lỗi cơ sở dữ liệu khác được che giấu thành phản hồi `500 INTERNAL_ERROR` chung để không bao giờ làm rò rỉ chi tiết nội bộ và stack trace.
  - `new Error('...')` thuần túy không có các dấu hiệu trên sẽ trở thành `500 INTERNAL_ERROR` nhưng vẫn giữ nguyên thông điệp (vì vậy đừng bao giờ nội suy bí mật hoặc đường dẫn nội bộ vào thông điệp của `Error` thuần túy).

**Luôn ném `TitanError` (thông qua một factory) cho các lỗi cần hiển thị tới client.** Lệnh `throw new Error('user not found')` thuần túy sẽ biến thành lỗi 500 đối với bên gọi và không có cấu trúc để xử lý.

## Lỗi trong các lifecycle hook {#errors-in-lifecycle-hooks}

Một lifecycle hook ném lỗi sẽ hủy bỏ pha tương ứng. Lỗi đó được ghi log cùng tên provider hoặc module bị lỗi và được ném lại từ `Application.start()` (đối với `onInit` của provider hoặc `onStart` của module / ứng dụng), hoặc được ghi log và cô lập (đối với `onStop` của module / ứng dụng hoặc `onDestroy` của provider).

Đối với các điều kiện có thể thử lại trong `onStart` của module (hoặc `app.onStart`), hãy sử dụng hàm hỗ trợ `computeBackoff` trong `@omnitron-dev/titan/utils` kết hợp với vòng lặp thử lại của riêng bạn. Đừng để một sự cố tạm thời làm sập toàn bộ quá trình khởi động.

## Các hàm hỗ trợ {#helper-functions}

- `createError(options)` — khởi tạo một `TitanError` từ
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — trả về một giá trị `boolean` thuần túy để kiểm tra xem `error` có mang `code` hay không (hàm này không thu hẹp kiểu của `error` như một TypeScript type guard).
- `ensureError(value)` — ép kiểu bất kỳ giá trị nào được ném ra thành một `TitanError`. Hữu ích cho các adapter bắt các giá trị chưa xác định kiểu.
- `toTitanError(error)` — chuyển đổi một `Error` gốc (hoặc một lớp lỗi khác) thành `TitanError`.
- `assert(condition, errorOrMessage)` — ném một `TitanError` nếu điều kiện là falsy. Hàm này giúp thu hẹp kiểu (type-narrow) của giá trị.

Để báo cáo lỗi vận hành có cấu trúc và đã che thông tin xác thực ngoài các phản hồi RPC, `@omnitron-dev/titan/diagnostics` export `describeError`, `redactDiagnosticText` và `sanitizeDiagnostic` cùng với giao ước `DiagnosticEvent` / `DiagnosticSink`. Xem [Chẩn đoán vận hành](../../omnitron/diagnostics.md#one-transport-independent-contract).
