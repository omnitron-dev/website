---
sidebar_position: 2
id: "vi/titan/errors/hierarchy"
slug: "/vi/docs/titan/errors/hierarchy"
title: "Phân cấp lỗi"
description: "Các lớp mà framework xuất ra — và các mã dùng để phân loại bản chất của chúng."
locale: "vi"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "f50ef04bfcdaf503"
---

# Phân cấp lỗi {#error-hierarchy}

Titan phân biệt giữa **các lớp** (những kiểu JavaScript mà bạn có thể kiểm tra bằng `instanceof`) và **các mã** (những giá trị enum `ErrorCode` dùng để phân loại lỗi nền). Hầu hết các lỗi đều là thực thể của `TitanError` kèm theo một `ErrorCode` cụ thể; một số ít có lớp con riêng.

## Phân cấp lớp {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError

  class TitanError {
    +code: ErrorCode | number
    +category: ErrorCategory
    +httpStatus: number
    +details: object
    +context?: ErrorContext
    +correlationId?: string
    +traceId?: string
  }
  class HttpError { +httpStatus }
  class AuthError { 401 }
  class PermissionError { 403 }
  class RateLimitError { 429 }
  class AggregateError { +errors }
  class DomainError { +domainCode }
```

Đó là toàn bộ cây lớp hoàn chỉnh.

Các lỗi như "not found" (404), "conflict" (409), "validation" (422) **không** phải là các lớp riêng biệt — chúng là các thực thể của `TitanError` với `code: ErrorCode.NOT_FOUND`, `ErrorCode.CONFLICT`, `ErrorCode.VALIDATION_ERROR`. Hãy dùng namespace `Errors` để ném chúng; dùng `e.code === ErrorCode.X` để phân biệt ở phía client.

## Các lớp con chuyên biệt — khi định danh lớp đóng vai trò quan trọng {#the-narrow-subclasses--when-class-identity-matters}

Ba lớp con được tách riêng vì chúng cần thêm các trường dữ liệu ngoài những gì `TitanError` mang theo:

### `AuthError` (401) {#autherror-401}

Lỗi xác thực. Mang theo ngữ cảnh đặc thù cho việc xác thực (nhà cung cấp, lý do, gợi ý cho client về cách xác thực lại).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Hãy bắt bằng `instanceof AuthError` khi bạn muốn xử lý riêng cho xác thực (ví dụ: chuyển hướng đến trang đăng nhập). Tham số `options` thứ ba mang `{ authType, realm }` cho header `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Lỗi phân quyền — bên gọi đã được xác định danh tính nhưng thiếu phạm vi hoặc vai trò phù hợp. Mang theo quyền hạn còn thiếu để phục vụ chẩn đoán.

```typescript
import { PermissionError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new PermissionError('users:write scope required', undefined, {
  requiredPermission: 'users:write',
  userPermissions:    ['users:read'],
});

// Or use the static factory:
throw PermissionError.insufficientPermissions('users:write', ['users:read']);
```

### `RateLimitError` (429) {#ratelimiterror-429}

Giới hạn tốc độ (throttling). Mang theo gợi ý thời gian thử lại:

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` nhận `{ limit, remaining, resetTime, retryAfter }`; `getRateLimitHeaders()` xuất ra các header phản hồi `X-RateLimit-*` / `Retry-After` tương ứng.

### `AggregateError` {#aggregateerror}

Nhiều lỗi được gom vào một lỗi duy nhất. Hữu ích khi một thao tác hàng loạt bị lỗi một phần:

```typescript
import { AggregateError, toTitanError, type TitanError } from '@omnitron-dev/titan/errors';

const errors: TitanError[] = [];
for (const item of batch) {
  try {
    await this.processItem(item);
  } catch (e) {
    errors.push(toTitanError(e));
  }
}
if (errors.length > 0) {
  // Constructor is positional: (errors[], options?). Code is MULTIPLE_ERRORS (600),
  // message is auto-generated ("N errors occurred"); pass { deduplicate: true } to
  // collapse identical code+message pairs.
  throw new AggregateError(errors, { deduplicate: true });
}
```

Các lỗi được gom lại được truy cập qua `.errors`, cùng với một bản tóm tắt một dòng qua `.summary`. `TitanError.aggregate(errors, opts?)` là phương thức tĩnh viết tắt tương đương.

### `DomainError` {#domainerror}

Lớp cơ sở cho các lớp lỗi đặc thù của dự án. Dùng hàm hỗ trợ `defineDomainCodes` để khai báo một namespace mã lỗi có kiểu dữ liệu, sau đó tạo lỗi từ đó:

```typescript
import { defineDomainCodes, DomainError } from '@omnitron-dev/titan/errors';

// Code config keys are `status` (HTTP) + `message` (+ optional `retryable`).
const BillingCodes = defineDomainCodes('BILLING', {
  CARD_DECLINED:        { status: 402, message: 'Payment declined' },
  INSUFFICIENT_BALANCE: { status: 409, message: 'Insufficient balance' },
  FRAUD_DETECTED:       { status: 403, message: 'Fraudulent activity detected' },
});

// BillingCodes.CARD_DECLINED is the string 'BILLING_CARD_DECLINED'.
// DomainError takes { domainCode, httpStatus?, message, details? }.
throw new DomainError({
  domainCode: BillingCodes.CARD_DECLINED,
  httpStatus: 402,
  message:    'Card 4242 declined',
  details:    { last4: '4242', reason: 'do_not_honor' },
});
```

Framework cung cấp các hàm hỗ trợ `createDomainErrorFactory`, `createSimpleDomainFactory`, `isDomainCode`, `isDomainError`, `getDomainCode` để định kiểu chặt chẽ hơn — xem mã nguồn để biết chữ ký hàm hiện tại.

## Phạm vi sử dụng rộng rãi của `ErrorCode` {#the-wide-use-of-errorcode}

Đối với mọi trường hợp *không* nằm trong cây lớp ở trên, hãy dùng `ErrorCode` phù hợp:

| Trạng thái | Mã lỗi                     | Ném qua                            |
| ---------- | -------------------------- | ---------------------------------- |
| 400        | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401        | `UNAUTHORIZED`             | `Errors.unauthorized(...)` hoặc `new AuthError(...)` |
| 403        | `FORBIDDEN`                | `Errors.forbidden(...)` hoặc `new PermissionError(...)` |
| 404        | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409        | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422        | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429        | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` hoặc `new RateLimitError(...)` |
| 500        | `INTERNAL_ERROR`           | `Errors.internal(...)` (hiếm gặp; framework thường tự bọc lại) |
| 503        | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

Namespace `NetronErrors` bao phủ các lỗi đặc thù của tầng truyền tải: `serviceNotFound`, `methodNotFound`, `connectionFailed`, `connectionTimeout`, `connectionClosed`, `transportLost`, `peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`, `serializeEncode`/`serializeDecode`. Chúng tạo ra lớp con `NetronError` tương ứng (`ServiceNotFoundError`, `TransportError`, `RpcError`, …) kèm theo mã lỗi phù hợp.

## Phân biệt lỗi ở phía client {#discrimination-on-the-client}

Có hai cách, cả hai đều được hỗ trợ:

```typescript
import { TitanError, ErrorCode, AuthError, PermissionError, RateLimitError }
  from '@omnitron-dev/titan/errors';

catch (e) {
  // By class (works for the four subclasses above + DomainError)
  if (e instanceof AuthError)        return redirectToLogin();
  if (e instanceof PermissionError)  return showForbiddenScreen();
  if (e instanceof RateLimitError)   return backoff(e.details.retryAfter);

  // By code (for everything else)
  if (e instanceof TitanError) {
    switch (e.code) {
      case ErrorCode.NOT_FOUND:        return show404();
      case ErrorCode.CONFLICT:         return showConflict(e.details);
      case ErrorCode.VALIDATION_ERROR: return showFormErrors(e.details);
    }
  }

  // Unknown — re-throw
  throw e;
}
```

Hãy dùng cơ chế phân nhánh dựa trên lớp khi bạn có một lớp con riêng. Dùng cơ chế phân nhánh dựa trên mã lỗi cho phần lớn các biến thể còn lại của `TitanError`.
