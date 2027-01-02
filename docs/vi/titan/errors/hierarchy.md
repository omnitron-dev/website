---
sidebar_position: 2
id: "vi/titan/errors/hierarchy"
slug: "/vi/docs/titan/errors/hierarchy"
title: "Hệ thống phân cấp lỗi"
description: "Các lớp mà framework export — và các mã phân loại bản chất của chúng."
locale: "vi"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "98b1b7a4a6c1240f"
---

# Hệ thống phân cấp lỗi {#error-hierarchy}

Titan phân biệt giữa **các lớp** (các kiểu JavaScript mà bạn có thể kiểm tra bằng `instanceof`) và **các mã** (các giá trị enum `ErrorCode` dùng để phân loại lỗi gốc). Phần lớn các lỗi là thực thể của `TitanError` với một `ErrorCode` cụ thể; một số ít có các lớp con chuyên biệt.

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

`NetronError` được chuyên biệt hóa thêm thành 8 lớp con: `ServiceNotFoundError`,
`MethodNotFoundError`, `TransportError`, `TransportLostError`, `PeerError`,
`RpcError`, `StreamError` và `SerializationError`.

Các lỗi như "not found" (404) và "conflict" (409) **không** phải là các lớp
riêng biệt — chúng là các thực thể của `TitanError` với `code: ErrorCode.NOT_FOUND`
và `ErrorCode.CONFLICT`. `Errors.validation(...)` trả về `ValidationError` của
`@omnitron-dev/titan/errors` (`code: ErrorCode.VALIDATION_ERROR`, 422). Hãy sử dụng
namespace `Errors` để ném chúng; sử dụng `e.code === ErrorCode.X` để phân biệt
ở phía client.

:::note{title="Hai lớp `ValidationError` / `ServiceError`"}
`@omnitron-dev/titan/validation` export các lớp `ValidationError` và
`ServiceError` riêng của nó, vốn **không** dùng chung `instanceof` với
`ValidationError` / `ServiceError` của `@omnitron-dev/titan/errors`. Hãy gọi
`.toCanonical()` trên các lỗi từ module validation hoặc kiểm tra `e.code` khi
xử lý lỗi qua cả hai điểm vào.
:::

Khi được giải mã từ phản hồi HTTP, `TitanError.responseStatus` ghi lại mã trạng thái
truyền tải HTTP thực tế một cách độc lập với `httpStatus` được ánh xạ (nó bị loại khỏi
envelope truyền tải RPC để một mã trong body không thể giả mạo trạng thái truyền tải
và được kiểm tra bởi `TitanError.isRetryable()`).

## Các lớp con hẹp — khi danh tính lớp quan trọng {#the-narrow-subclasses--when-class-identity-matters}

Ba lớp con được tách riêng vì chúng cần các trường bổ sung ngoài những gì
`TitanError` mang theo:

### `AuthError` (401) {#autherror-401}

Lỗi xác thực. Mang ngữ cảnh dành riêng cho xác thực (nhà cung cấp,
lý do, gợi ý cho client về cách xác thực lại).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Bắt lỗi bằng `instanceof AuthError` khi bạn muốn xử lý dành riêng cho
xác thực (ví dụ: chuyển hướng đến trang đăng nhập). Tham số `options` thứ ba
mang `{ authType, realm }` cho header `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Lỗi phân quyền — bên gọi đã được xác định danh tính nhưng thiếu scope hoặc
vai trò phù hợp. Mang thông tin về quyền hạn bị thiếu để phục vụ chẩn đoán.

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

Giới hạn tốc độ truy cập. Mang gợi ý thời gian thử lại (retry-after):

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` chấp nhận `{ limit, remaining, resetTime, retryAfter }`;
`getRateLimitHeaders()` kết xuất các header phản hồi `X-RateLimit-*` /
`Retry-After` tương ứng. Trên các phản hồi HTTP `429` và `503`,
`parseHttpError` / `decodeHttpError` giữ lại giá trị lớn hơn giữa header
`Retry-After` và `details.retryAfter`, đồng thời `TitanError.getRetryStrategy()`
tuân thủ mức sàn đó và trả về `shouldRetry: false` nếu độ trễ yêu cầu không hợp lệ
hoặc vượt quá `2_147_483_647` ms.

### `AggregateError` {#aggregateerror}

Nhiều lỗi được gộp thành một. Hữu ích khi một thao tác hàng loạt bị
thất bại một phần:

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

Các lỗi được gộp được cung cấp trên thuộc tính `.errors`, cùng với một dòng
tóm tắt trên `.summary`. `TitanError.aggregate(errors, opts?)` là một phương thức
tĩnh rút gọn tương đương.

### `DomainError` {#domainerror}

Lớp cơ sở cho các lớp lỗi đặc thù của dự án. Sử dụng hàm trợ giúp
`defineDomainCodes` để khai báo một namespace mã có định kiểu, sau đó tạo lỗi từ đó:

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

Framework cung cấp các hàm trợ giúp `createDomainErrorFactory`,
`createSimpleDomainFactory`, `isDomainCode`, `isDomainError`,
`getDomainCode` để hỗ trợ định kiểu phong phú hơn — hãy xem mã nguồn để biết
chữ ký hàm hiện tại.

## Sử dụng rộng rãi `ErrorCode` {#the-wide-use-of-errorcode}

Đối với mọi trường hợp *không* nằm trong cây phân cấp lớp ở trên, hãy sử dụng
`ErrorCode` phù hợp:

| Trạng thái | Mã                         | Ném qua                            |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` hoặc `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` hoặc `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` hoặc `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (hiếm khi dùng; framework thường tự bọc lại) |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

Namespace `NetronErrors` bao phủ các lỗi đặc thù của tầng truyền tải:
`serviceNotFound`, `methodNotFound`, `connectionFailed`,
`connectionTimeout`, `connectionClosed`, `transportLost`,
`peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`,
`serializeEncode`/`serializeDecode`. Chúng tạo ra lớp con `NetronError`
tương ứng (`ServiceNotFoundError`, `TransportError`,
`RpcError`, …) với mã lỗi phù hợp.

## Phân biệt lỗi ở phía client {#discrimination-on-the-client}

Trên các tầng truyền tải nhị phân của Netron và `@omnitron-dev/netron-browser`,
các lỗi từ xa được giải tuần tự hóa thành `TitanError` với `code`, `httpStatus` và
`details` được giữ nguyên vẹn (chỉ `parseHttpError` của Node HTTP mới tái tạo
thêm `AuthError` cho `401` và `RateLimitError` cho `429`; `PermissionError`,
`DomainError` và `AggregateError` không bao giờ được tái tạo trên các client từ xa).
Hãy phân biệt lỗi dựa trên `e instanceof TitanError` + `e.code` (và `getDomainCode(e)`
cho các mã miền nghiệp vụ) trên các client từ xa, và chỉ dành việc kiểm tra
`instanceof` đối với lớp con cho các khối catch trong cùng tiến trình:

```typescript
import { TitanError, ErrorCode, getDomainCode }
  from '@omnitron-dev/titan/errors';

catch (e) {
  if (e instanceof TitanError) {
    switch (e.code) {
      case ErrorCode.UNAUTHORIZED:     return redirectToLogin();
      case ErrorCode.FORBIDDEN:        return showForbiddenScreen();
      case ErrorCode.TOO_MANY_REQUESTS: return backoff(e.details?.retryAfter);
      case ErrorCode.NOT_FOUND:        return show404();
      case ErrorCode.CONFLICT:         return showConflict(e.details);
      case ErrorCode.VALIDATION_ERROR: return showFormErrors(e.details);
      default: {
        const domainCode = getDomainCode(e);
        if (domainCode) return handleDomainError(domainCode, e.details);
      }
    }
  }

  // Unknown — re-throw
  throw e;
}
```

Việc kiểm tra `e instanceof TitanError` + `e.code` / `getDomainCode(e)` hoạt động
nhất quán cả trong cùng tiến trình lẫn qua mọi tầng truyền tải của Netron.
