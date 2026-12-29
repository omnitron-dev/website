---
sidebar_position: 2
id: "vi/titan/errors/hierarchy"
slug: "/vi/docs/titan/errors/hierarchy"
title: "Hệ thống phân cấp lỗi"
description: "Các lớp mà framework export — và các mã dùng để phân loại bản chất của chúng."
locale: "vi"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "45ec27625108d0eb"
---

# Hệ thống phân cấp lỗi {#error-hierarchy}

Titan phân biệt giữa **lớp (class)** (các kiểu JavaScript mà bạn có thể kiểm tra bằng `instanceof`) và **mã lỗi (code)** (các giá trị enum `ErrorCode` dùng để phân loại lỗi nền tảng). Hầu hết các lỗi đều là thực thể của `TitanError` đi kèm một `ErrorCode` cụ thể; một số ít có lớp con riêng biệt.

## Hệ thống phân cấp lớp {#class-hierarchy}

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
    +responseStatus?: number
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

Đó là toàn bộ cây phân cấp lớp.

Các lỗi như "not found" (404), "conflict" (409), "validation" (422) **không phải** là các lớp riêng biệt — chúng là thực thể của `TitanError` với `code: ErrorCode.NOT_FOUND`, `ErrorCode.CONFLICT`, `ErrorCode.VALIDATION_ERROR`. Hãy dùng namespace `Errors` để ném (throw) chúng; dùng `e.code === ErrorCode.X` để phân biệt ở phía client.

Khi được giải mã từ một HTTP response, `TitanError.responseStatus` ghi nhận mã trạng thái truyền tải HTTP thực tế một cách độc lập với `httpStatus` được ánh xạ (thuộc tính này bị loại khỏi RPC wire envelope để mã trong phần thân không thể giả mạo trạng thái truyền tải, và được kiểm tra bởi `TitanError.isRetryable()`).

## Các lớp con chuyên biệt — khi danh tính lớp quan trọng {#the-narrow-subclasses--when-class-identity-matters}

Ba lớp con được thiết kế riêng vì chúng cần thêm các trường bổ sung ngoài những gì `TitanError` mang theo:

### `AuthError` (401) {#autherror-401}

Lỗi xác thực (authentication). Mang theo ngữ cảnh đặc thù cho việc xác thực (provider, lý do, gợi ý cho client về cách xác thực lại).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Bắt lỗi bằng `instanceof AuthError` khi bạn muốn xử lý riêng cho xác thực (ví dụ: chuyển hướng đến trang đăng nhập). Tham số thứ ba `options` mang theo `{ authType, realm }` cho header `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Lỗi phân quyền (authorisation) — bên gọi đã được nhận diện nhưng thiếu scope hoặc vai trò phù hợp. Mang theo capability còn thiếu để phục vụ chẩn đoán.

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

`options` chấp nhận `{ limit, remaining, resetTime, retryAfter }`; `getRateLimitHeaders()` tạo ra các response header `X-RateLimit-*` / `Retry-After` tương ứng. Trên các phản hồi HTTP `429` và `503`, `parseHttpError` / `decodeHttpError` giữ lại giá trị lớn hơn giữa header `Retry-After` và `details.retryAfter`, còn `TitanError.getRetryStrategy()` tuân thủ ngưỡng tối thiểu đó đồng thời trả về `shouldRetry: false` nếu độ trễ yêu cầu không hợp lệ hoặc vượt quá `2_147_483_647` ms.

### `AggregateError` {#aggregateerror}

Nhiều lỗi được gom thành một lỗi duy nhất. Hữu ích khi một thao tác hàng loạt (batch operation) bị lỗi một phần:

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

Các lỗi được gom lại sẽ được truy cập qua `.errors`, cùng với một bản tóm tắt một dòng qua `.summary`. `TitanError.aggregate(errors, opts?)` là phương thức tĩnh viết tắt tương đương.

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

Framework cung cấp các hàm hỗ trợ `createDomainErrorFactory`, `createSimpleDomainFactory`, `isDomainCode`, `isDomainError`, `getDomainCode` để hỗ trợ kiểu dữ liệu phong phú hơn — hãy xem mã nguồn để biết chữ ký hàm hiện tại.

## Phạm vi sử dụng rộng rãi của `ErrorCode` {#the-wide-use-of-errorcode}

Đối với mọi trường hợp *không* nằm trong cây lớp ở trên, hãy dùng `ErrorCode` phù hợp:

| Mã trạng thái | Mã lỗi                     | Ném lỗi qua                        |
| ------------- | -------------------------- | ---------------------------------- |
| 400           | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401           | `UNAUTHORIZED`             | `Errors.unauthorized(...)` hoặc `new AuthError(...)` |
| 403           | `FORBIDDEN`                | `Errors.forbidden(...)` hoặc `new PermissionError(...)` |
| 404           | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409           | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422           | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429           | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` hoặc `new RateLimitError(...)` |
| 500           | `INTERNAL_ERROR`           | `Errors.internal(...)` (hiếm dùng; framework thường tự bọc) |
| 503           | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

Namespace `NetronErrors` bao phủ các lỗi đặc thù về truyền tải (transport): `serviceNotFound`, `methodNotFound`, `connectionFailed`, `connectionTimeout`, `connectionClosed`, `transportLost`, `peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`, `serializeEncode`/`serializeDecode`. Chúng tạo ra lớp con `NetronError` tương ứng (`ServiceNotFoundError`, `TransportError`, `RpcError`, …) với mã lỗi phù hợp.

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

Hãy dùng phân nhánh dựa trên lớp (class-based dispatch) khi bạn có một lớp con chuyên biệt. Dùng phân nhánh dựa trên mã lỗi (code-based dispatch) cho phần lớn các biến thể `TitanError` còn lại.
