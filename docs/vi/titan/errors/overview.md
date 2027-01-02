---
sidebar_position: 1
id: "vi/titan/errors/overview"
slug: "/vi/docs/titan/errors/overview"
title: "Lỗi"
description: "Hệ thống lỗi định kiểu chặt chẽ được xây dựng trên TitanError, mã trạng thái HTTP và các factory điều khiển bởi ErrorCode."
locale: "vi"
canonicalId: "titan/errors/overview"
canonicalSha256: "879aeec551b16d33"
---

# Lỗi {#errors}

Lỗi trong Titan là các **giá trị** — tức những thực thể của `TitanError` (hoặc một trong
các lớp con hẹp hơn của nó) mang theo một mã lỗi, một trạng thái kiểu HTTP, một
thông điệp và một đối tượng `details` có cấu trúc. Chúng được tuần tự hóa qua
Netron mà vẫn giữ nguyên danh tính của mình.

Trang này là điểm khởi đầu. Chi tiết trong:

- [Hệ thống phân cấp](./hierarchy.md) — toàn bộ các lớp lỗi.
- [Các factory](./factories.md) — các namespace `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Phân loại](./classification.md) — phân vùng lỗi cho telemetry
  và khả năng phục hồi.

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
- Các async stack trace trong Node hiện đại được gắn kết một cách tự nhiên.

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

`ErrorCode` là enum mà framework sử dụng để phân loại lỗi. Mỗi
mã ánh xạ tới:

- Một trạng thái HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Một `ErrorCategory` (lỗi phía client so với lỗi phía server so với lỗi tạm thời).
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

Cách chuẩn mực để ném lỗi là thông qua namespace `Errors` —
các phương thức factory ngắn gọn tạo ra một `TitanError` được định kiểu đúng:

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

| Factory                      | Trạng thái | Mã lỗi                |
| ---------------------------- | ---------- | --------------------- |
| `Errors.badRequest(msg, …)`  | 400        | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`   | 401        | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`      | 403        | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)` | 404    | `NOT_FOUND`           |
| `Errors.conflict(msg, …)`    | 409        | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT`        |
| `Errors.validation(fields, opts?)` | 422  | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)`  | 500        | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`    | 503        | `SERVICE_UNAVAILABLE` |

Các namespace khác:

- **`NetronErrors`** — đặc thù cho tầng transport (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — dùng khi bạn muốn cụ thể một lớp con
  `HttpError`.
- **`AuthErrors`** — dành cho các lớp con `AuthError` và `PermissionError`
  (hãy dùng `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` cho
  `RateLimitError`).

Xem [Các factory](./factories.md) để biết toàn bộ bề mặt API.

## Mã trạng thái HTTP mang tính phổ quát {#the-http-status-code-is-universal}

Mã trạng thái là cầu nối giữa mọi tầng transport và mọi
framework. Ngay cả khi bạn phục vụ qua WebSocket, lỗi của bạn vẫn mang một
mã trạng thái kiểu HTTP để client (hoặc bất kỳ middleware nào) có thể định tuyến
dựa trên đó.

## Ở phía client {#on-the-client}

Netron bảo toàn `code`, `httpStatus`, `message` và `details` của lỗi
qua mạng. Các client từ xa nhận được một `TitanError` với payload đó
được giữ nguyên (trên các transport nhị phân và `@omnitron-dev/netron-browser`,
các lỗi được giải tuần tự từ dữ liệu truyền qua mạng đến dưới dạng `TitanError`; chỉ có `parseHttpError` của Node HTTP
mới tái tạo thêm `AuthError` cho `401` và
`RateLimitError` cho `429` — `PermissionError`, `DomainError` và
`AggregateError` không bao giờ được tái tạo thành các lớp con trên các client từ xa):

```typescript
import { TitanError, ErrorCode, getDomainCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

Trên các client từ xa, hãy luôn phân biệt bằng `e instanceof TitanError` kết hợp
với `e.code` (hoặc `getDomainCode(e)` cho các mã đặc thù của miền nghiệp vụ). Chỉ dành
các phép kiểm tra `instanceof` của lớp con hẹp hơn (`AuthError`, `PermissionError`,
`RateLimitError`, `AggregateError`, `DomainError`) cho các khối catch nội bộ cùng tiến trình
(hoặc `401` / `429` trên Node HTTP) — xem [Hệ thống phân cấp](./hierarchy.md).

## Lỗi nội bộ so với lỗi miền nghiệp vụ {#internal-vs-domain-errors}

Hai danh mục mà framework phân biệt:

- **Lỗi miền nghiệp vụ** — các thực thể của `TitanError` (hoặc các lớp con của nó)
  được ném ra từ logic nghiệp vụ của bạn. Hiển thị cho client. Client
  sẽ nhận được lỗi có kiểu dữ liệu rõ ràng với nguyên vẹn mã lỗi, trạng thái và chi tiết.
- **Lỗi gốc / lỗi bên thứ ba** — được chuyển đổi thông qua `toTitanError(error)`:
  - Lỗi xác thực Zod trở thành `400 BAD_REQUEST` kèm theo `issues` có cấu trúc.
  - PostgreSQL `SQLSTATE` `22xxx` trở thành `400` và `23xxx` trở thành `409`
    (với các thông điệp đã được che chắn để an toàn cho client).
  - Các lỗi mang `.status` / `.statusCode` giữ nguyên trạng thái HTTP và
    thông điệp của chúng.
  - Lỗi lập trình (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), lỗi hệ thống (`errno` / `syscall` / `ERR_*`) và các sự cố
    cơ sở dữ liệu khác được che chắn thành các phản hồi `500 INTERNAL_ERROR` chung chung để
    thông tin nội bộ và stack trace không bao giờ bị rò rỉ.
  - `new Error('...')` thuần túy không có các dấu hiệu trên sẽ trở thành `500 INTERNAL_ERROR`
    nhưng vẫn giữ nguyên thông điệp của nó (vì vậy đừng bao giờ nội suy bí mật hoặc đường dẫn
    nội bộ vào thông điệp của `Error` thuần túy).

**Hãy luôn ném `TitanError` (thông qua một factory) cho các lỗi hiển thị với
client.** Một `throw new Error('user not found')` thuần túy sẽ trở thành lỗi 500
đối với bên gọi, không có cấu trúc nào để họ có thể xử lý theo.

## Lỗi trong các lifecycle hook {#errors-in-lifecycle-hooks}

Cách xử lý sự cố phụ thuộc vào từng giai đoạn:

- **`onInit()` / `@PostConstruct` của eager provider** — từ chối
  `Application.create()` trong suốt `eagerlyInitialize()` (bất kỳ hook nào còn lại
  được `container.initialize()` quét qua ở cuối `start()` sẽ ghi log lỗi mà không
  làm gián đoạn quá trình khởi động).
- **`onStart` của module hoặc app** — ghi log module/hook bị lỗi, khôi phục (rollback)
  các module đã khởi động theo thứ tự ngược lại, hủy bỏ container và ném lại lỗi
  từ `Application.start()`.
- **`onStop` của app** — ném lại lỗi trừ khi `app.stop({ force: true })` được truyền vào.
- **`onStop` của module và `onDestroy` của provider** — được ghi log và cô lập trong quá trình
  tắt máy an toàn (graceful shutdown) để các hook dọn dẹp còn lại vẫn chạy (`app.stop({ graceful: false })`
  không kèm `force: true` sẽ ném lại các lỗi `onStop` của module).

Đối với các điều kiện có thể thử lại trong `onStart` của module (hoặc `app.onStart`), hãy sử dụng
hàm trợ giúp `computeBackoff` trong `@omnitron-dev/titan/utils` cùng với vòng lặp thử lại
của riêng bạn. Đừng để một lỗi tạm thời làm sập toàn bộ quá trình khởi động.

## Các hàm trợ giúp {#helper-functions}

- `createError(options)` — tạo một `TitanError` từ
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — trả về một `boolean` thuần túy để kiểm tra xem
  `error` có mang `code` hay không (nó không thu hẹp kiểu của `error` như một TypeScript type guard).
- `ensureError(value)` — ép bất kỳ giá trị nào được ném ra thành một
  `TitanError`. Hữu ích cho các adapter chuyên bắt các giá trị không xác định.
- `toTitanError(error)` — chuyển đổi một `Error` gốc (hoặc một
  lớp lỗi khác) thành một `TitanError`.
- `assert(condition, errorOrMessage)` — ném một `TitanError` nếu
  điều kiện là falsy. Thu hẹp kiểu cho giá trị.

Để báo cáo lỗi vận hành có cấu trúc và đã che thông tin nhạy cảm bên ngoài các phản hồi RPC,
`@omnitron-dev/titan/diagnostics` xuất khẩu `describeError`,
`redactDiagnosticText` và `sanitizeDiagnostic` cùng với
hợp đồng `DiagnosticEvent` / `DiagnosticSink`. Xem
[Chẩn đoán vận hành](../../omnitron/diagnostics.md#one-transport-independent-contract).
