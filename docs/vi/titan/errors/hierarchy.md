---
sidebar_position: 2
id: "vi/titan/errors/hierarchy"
slug: "/vi/docs/titan/errors/hierarchy"
title: "Hệ thống phân cấp lỗi"
description: "Các lớp mà framework export — và các mã phân loại bản chất của chúng."
locale: "vi"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "75f7118e2742da15"
---

# Hệ thống phân cấp lỗi {#error-hierarchy}

Titan phân biệt giữa **class** (các kiểu JavaScript mà bạn có thể kiểm tra bằng `instanceof`) và **code** (các giá trị enum `ErrorCode` dùng để phân loại lỗi gốc). Phần lớn các lỗi là thực thể của `TitanError` đi kèm một `ErrorCode` cụ thể; một số ít có các lớp con riêng.

## Hệ thống phân cấp lớp {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- ValidationError
  TitanError <|-- ServiceError
  TitanError <|-- ContractError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError
  TitanError <|-- NetronError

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
  class ValidationError { 422 }
  class ServiceError { service faults }
  class ContractError { schema/contract }
  class AggregateError { +errors }
  class DomainError { +domainCode }
  class NetronError { 8 RPC/transport subclasses }
```

`NetronError` được chuyên biệt hóa thêm thành 8 lớp con: `ServiceNotFoundError`, `MethodNotFoundError`, `TransportError`, `TransportLostError`, `PeerError`, `RpcError`, `StreamError` và `SerializationError`.

Những lỗi như "not found" (404) và "conflict" (409) **không phải** là các lớp riêng biệt — chúng là thực thể của `TitanError` với `code: ErrorCode.NOT_FOUND` và `ErrorCode.CONFLICT`. `Errors.validation(...)` trả về `ValidationError` của `@omnitron-dev/titan/errors` (`code: ErrorCode.VALIDATION_ERROR`, 422). Hãy dùng namespace `Errors` để throw chúng; dùng `e.code === ErrorCode.X` để phân biệt ở phía client.

:::note{title="Hai lớp `ValidationError` / `ServiceError`"}
`@omnitron-dev/titan/validation` export các lớp `ValidationError` và `ServiceError` riêng của nó, vốn **không** dùng chung `instanceof` với `ValidationError` / `ServiceError` của `@omnitron-dev/titan/errors`. Hãy gọi `.toCanonical()` trên các lỗi từ module validation hoặc kiểm tra `e.code` khi xử lý lỗi qua cả hai entry point.
:::

Khi được giải mã từ một phản hồi HTTP, `TitanError.responseStatus` ghi lại trạng thái giao vận HTTP thực tế độc lập với `httpStatus` đã ánh xạ (nó bị loại khỏi RPC wire envelope để một mã trong body không thể giả mạo trạng thái giao vận và được kiểm tra bởi `TitanError.isRetryable()`).

## Các lớp con chuyên biệt — khi định danh lớp có ý nghĩa {#the-narrow-subclasses--when-class-identity-matters}

Ba lớp con được tách riêng vì chúng cần các trường bổ sung ngoài những gì `TitanError` mang theo:

### `AuthError` (401) {#autherror-401}

Lỗi xác thực. Mang ngữ cảnh đặc thù về xác thực (provider, lý do, gợi ý cho client về cách xác thực lại).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Bắt lỗi bằng `instanceof AuthError` khi bạn muốn xử lý riêng cho xác thực (ví dụ: chuyển hướng đến trang đăng nhập). Tham số thứ ba `options` chứa `{ authType, realm }` cho header `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Lỗi phân quyền — danh tính bên gọi đã được xác định nhưng thiếu scope hoặc role phù hợp. Mang thông tin capability bị thiếu để phục vụ chẩn đoán.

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

Giới hạn tốc độ (throttling). Mang theo gợi ý thời gian thử lại (retry-after):

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` nhận `{ limit, remaining, resetTime, retryAfter }`; `getRateLimitHeaders()` tạo các header phản hồi `X-RateLimit-*` / `Retry-After` tương ứng. Trên các phản hồi HTTP `429` và `503`, `parseHttpError` / `decodeHttpError` giữ lại giá trị lớn hơn giữa header `Retry-After` và `details.retryAfter`, đồng thời `TitanError.getRetryStrategy()` tuân thủ mức sàn đó và trả về `shouldRetry: false` nếu độ trễ yêu cầu không hợp lệ hoặc vượt quá `2_147_483_647` ms.

### `AggregateError` {#aggregateerror}

Nhiều lỗi được gom thành một. Hữu ích khi một thao tác hàng loạt bị lỗi một phần:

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

Các lỗi được gom lại được truy cập qua `.errors`, kèm theo một dòng tóm tắt `.summary`. `TitanError.aggregate(errors, opts?)` là một phương thức tĩnh rút gọn tương đương.

### `DomainError` {#domainerror}

Lớp cơ sở cho các lớp lỗi đặc thù của dự án. Dùng helper `defineDomainCodes` để khai báo một namespace mã lỗi có kiểu dữ liệu, sau đó tạo lỗi từ đó:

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

Framework cung cấp các helper `createDomainErrorFactory`, `createSimpleDomainFactory`, `isDomainCode`, `isDomainError`, `getDomainCode` để hỗ trợ định kiểu phong phú hơn — hãy xem mã nguồn để biết các signature hiện tại.

## Sử dụng rộng rãi `ErrorCode` {#the-wide-use-of-errorcode}

Đối với mọi trường hợp *không* nằm trong cây lớp ở trên, hãy dùng `ErrorCode` phù hợp:

| Mã trạng thái | Mã lỗi                     | Throw qua                          |
| ------------- | -------------------------- | ---------------------------------- |
| 400           | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401           | `UNAUTHORIZED`             | `Errors.unauthorized(...)` hoặc `new AuthError(...)` |
| 403           | `FORBIDDEN`                | `Errors.forbidden(...)` hoặc `new PermissionError(...)` |
| 404           | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409           | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422           | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429           | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` hoặc `new RateLimitError(...)` |
| 500           | `INTERNAL_ERROR`           | `Errors.internal(...)` (hiếm gặp; framework thường tự bọc) |
| 503           | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

Namespace `NetronErrors` bao phủ các lỗi đặc thù về giao vận: `serviceNotFound`, `methodNotFound`, `connectionFailed`, `connectionTimeout`, `connectionClosed`, `transportLost`, `peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`, `serializeEncode`/`serializeDecode`. Chúng tạo ra lớp con `NetronError` tương ứng (`ServiceNotFoundError`, `TransportError`, `RpcError`, …) cùng mã lỗi phù hợp.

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

Dùng phân nhánh theo lớp khi bạn có một lớp con cụ thể. Dùng phân nhánh theo mã lỗi cho phần lớn các biến thể `TitanError` còn lại.
