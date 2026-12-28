---
sidebar_position: 1
id: "vi/titan/errors/overview"
slug: "/vi/docs/titan/errors/overview"
title: "Lỗi"
description: "Hệ thống lỗi định kiểu chặt chẽ được xây dựng trên TitanError, mã trạng thái HTTP và các factory điều khiển bởi ErrorCode."
locale: "vi"
canonicalId: "titan/errors/overview"
canonicalSha256: "419fef0b16e1975e"
---

# Lỗi {#errors}

Lỗi trong Titan là **các giá trị** — những thực thể của `TitanError` (hoặc một trong các lớp con chuyên biệt của nó) mang theo một mã lỗi, một mã trạng thái kiểu HTTP, một thông báo và một đối tượng `details` có cấu trúc. Chúng được tuần tự hóa qua Netron mà vẫn giữ nguyên danh tính.

Trang này là điểm khởi đầu. Xem chi tiết tại:

- [Phân cấp lỗi](./hierarchy.md) — toàn bộ các lớp lỗi.
- [Các factory](./factories.md) — các namespace `Errors`, `NetronErrors`, `HttpErrors`, `AuthErrors`.
- [Phân loại](./classification.md) — phân nhóm lỗi phục vụ thu thập dữ liệu đo lường (telemetry) và khả năng phục hồi.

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

- `instanceof Error` giúp các công cụ bên thứ ba hoạt động trơn tru.
- Thuộc tính `stack` được bảo toàn.
- Stack trace bất đồng bộ trong Node hiện đại được gắn kết một cách tự nhiên.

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
- Một thông báo mặc định.
- Một gợi ý về chính sách thử lại (retry).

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

Cách chuẩn mực để ném lỗi là thông qua namespace `Errors` — các phương thức factory ngắn gọn tạo ra `TitanError` được định kiểu chính xác:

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

| Factory | Trạng thái | Mã lỗi |
| --- | --- | --- |
| `Errors.badRequest(msg, …)` | 400 | `BAD_REQUEST` |
| `Errors.unauthorized(...)` | 401 | `UNAUTHORIZED` |
| `Errors.forbidden(...)` | 403 | `FORBIDDEN` |
| `Errors.notFound(resource, id?)` | 404 | `NOT_FOUND` |
| `Errors.conflict(msg, …)` | 409 | `CONFLICT` |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT` |
| `Errors.validation(fields, opts?)` | 422 | `VALIDATION_ERROR` |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)` | 500 | `INTERNAL_ERROR` |
| `Errors.unavailable(...)` | 503 | `SERVICE_UNAVAILABLE` |

Các namespace khác:

- **`NetronErrors`** — theo tầng truyền tải (`serviceNotFound`, `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — khi bạn muốn dùng riêng một lớp con `HttpError`.
- **`AuthErrors`** — dành cho các lớp con `AuthError` / `PermissionError` / `RateLimitError`.

Xem [Các factory](./factories.md) để biết toàn bộ API.

## Mã trạng thái HTTP mang tính phổ quát {#the-http-status-code-is-universal}

Mã trạng thái là cầu nối giữa mọi tầng truyền tải và mọi framework. Ngay cả khi bạn phục vụ qua WebSocket, lỗi của bạn vẫn mang theo một mã trạng thái kiểu HTTP để client (hoặc bất kỳ middleware nào) có thể định tuyến dựa trên đó.

## Ở phía client {#on-the-client}

Netron bảo toàn mã lỗi, trạng thái và chi tiết lỗi qua đường truyền mạng. Client nhận được một `TitanError` (hoặc lớp con tương ứng) với cùng payload:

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

Để phân biệt theo lớp, hãy kiểm tra với các lớp lỗi chuyên biệt hơn (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) — xem [Phân cấp lỗi](./hierarchy.md).

## Lỗi nội bộ và lỗi nghiệp vụ {#internal-vs-domain-errors}

Framework phân biệt hai nhóm lỗi:

- **Lỗi nghiệp vụ (Domain errors)** — các thực thể của `TitanError` (hoặc các lớp con của nó) được ném ra từ logic nghiệp vụ của bạn. Hiển thị tới client. Client nhận được lỗi đã định kiểu với đầy đủ mã lỗi, trạng thái và chi tiết nguyên vẹn.
- **Lỗi nội bộ (Internal errors)** — các thực thể `Error` gốc nổi lên từ mã dịch vụ của bạn. Framework bọc chúng thành `INTERNAL_ERROR` (trạng thái 500), ghi log lỗi gốc kèm toàn bộ stack trace, và gửi một thông báo chung chung tới client. Client không bao giờ thấy stack trace hay tên lớp nội bộ của bạn.

**Luôn ném `TitanError` (thông qua một factory) đối với các lỗi cần hiển thị cho client.** Việc viết đơn thuần `throw new Error('user not found')` sẽ biến thành lỗi 500 đối với phía gọi, không có cấu trúc để họ xử lý.

## Lỗi trong các lifecycle hook {#errors-in-lifecycle-hooks}

Một lifecycle hook ném lỗi sẽ hủy bỏ pha tương ứng. Lỗi được ghi log kèm tên của provider gặp sự cố và được ném lại từ `Application.start()` (đối với `onInit` / `onStart`) hoặc được ghi log và cô lập (đối với `onStop` / `onDestroy`).

Đối với các tình huống có thể thử lại trong `onStart`, hãy dùng hàm hỗ trợ `computeBackoff` trong `@omnitron-dev/titan/utils` cùng vòng lặp thử lại của riêng bạn. Đừng để một lỗi tạm thời làm sập toàn bộ quá trình khởi động.

## Các hàm hỗ trợ {#helper-functions}

- `createError(options)` — tạo một `TitanError` từ `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — kiểm tra thu hẹp kiểu (type-narrow) cho một mã lỗi cụ thể.
- `ensureError(value)` — ép kiểu bất kỳ giá trị nào được ném ra thành `TitanError`. Hữu ích cho các adapter bắt những giá trị chưa rõ kiểu.
- `toTitanError(error)` — chuyển đổi một `Error` gốc (hoặc một lớp lỗi khác) thành `TitanError`.
- `assert(condition, errorOrMessage)` — ném một `TitanError` nếu điều kiện là falsy. Tự động thu hẹp kiểu của giá trị.

Để báo cáo lỗi vận hành có cấu trúc và đã che thông tin nhạy cảm bên ngoài các phản hồi RPC, `@omnitron-dev/titan/diagnostics` xuất `describeError`, `redactDiagnosticText` và `sanitizeDiagnostic` cùng với giao ước `DiagnosticEvent` / `DiagnosticSink`. Xem [Chẩn đoán vận hành](../../omnitron/diagnostics.md#one-transport-independent-contract).
