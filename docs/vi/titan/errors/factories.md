---
sidebar_position: 3
id: "vi/titan/errors/factories"
slug: "/vi/docs/titan/errors/factories"
title: "Hàm tạo lỗi"
description: "Các namespace Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "vi"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
---

# Hàm tạo lỗi {#error-factories}

Hàm tạo (factory) là một hàm sinh ra `TitanError` có kiểu dữ liệu chuẩn cho một mẫu lỗi phổ biến. Titan nhóm các hàm tạo thành bốn namespace.

## `Errors` — namespace tổng quát {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Hàm tạo                                          | Trạng thái | Mã                    |
| ------------------------------------------------ | ---------- | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400        | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401        | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403        | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404        | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409        | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409        | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422        | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429        | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408        | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500        | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501        | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503        | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401        | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403        | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | tùy biến   | bất kỳ                |

`Errors.validation(fields, options?)` nhận vào một mảng
`{ field, message, code? }` (ủy quyền cho
`ValidationError.fromFieldErrors`) — chứ không phải một chuỗi thông báo.
`Errors.tooManyRequests` trả về một lớp con `RateLimitError`.

Danh mục này mang tính tổng hợp đầy đủ — hãy kiểm tra mã nguồn để xem
các phương thức mới nhất. Dùng `Errors.create(code, message, details)` cho các mã lỗi
chưa có hàm tạo riêng.

## `NetronErrors` — chuyên biệt cho RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Bao bọc các lỗi ở tầng truyền tải. Được Netron sử dụng nội bộ; bạn
thường bắt các lỗi này ở phía client thay vì ném ra ở phía
server.

| Hàm tạo                                                       | Ý nghĩa                                                    |
| ------------------------------------------------------------- | ---------------------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                     | Không tìm thấy service tương ứng                           |
| `NetronErrors.methodNotFound(serviceId, method)`              | Không tìm thấy method trên service                         |
| `NetronErrors.connectionFailed(transport, address, cause?)`   | Không thể thiết lập kết nối                                |
| `NetronErrors.connectionTimeout(transport, address)`          | Quá thời gian chờ thiết lập kết nối                        |
| `NetronErrors.connectionClosed(transport, reason?)`           | Kết nối đã đóng (ngắt kết nối gọn gàng)                    |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | Mất kết nối giữa chừng khi gọi RPC (không rõ kết quả) |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`       | Lệnh gọi RPC vượt quá thời hạn                             |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)` | Yêu cầu hoặc phản hồi RPC sai định dạng         |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)` | Các lỗi ở cấp độ peer |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | Các lỗi ở cấp độ stream |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | Các lỗi tuần tự hóa / giải tuần tự hóa          |

Mỗi hàm trả về lớp con `NetronError` tương ứng
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — khi bạn cần lớp con `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Tương tự như `Errors`, nhưng tạo ra các thực thể `HttpError` (hoặc các
lớp con của nó) để `instanceof HttpError` hoạt động đúng:

```typescript
import { HttpErrors, HttpError } from '@omnitron-dev/titan/errors';

try {
  const user = await users.findById(userId);
  if (!user) throw HttpErrors.notFound('User not found', { userId });
} catch (e) {
  if (e instanceof HttpError) {
    console.log(e.httpStatus);
  }
  throw e;
}
```

`HttpErrors` cũng cung cấp `HttpErrors.fromStatus(status, message?, details?)`
và `HttpErrors.tooManyRequests(retryAfter?)` (trả về `RateLimitError`).

## `AuthErrors` — các lớp con chuyên biệt cho xác thực {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Cung cấp `bearerTokenRequired`, `invalidToken`, `tokenExpired` (tạo
`AuthError`), và `insufficientPermissions` (tạo `PermissionError`). Đối với
`RateLimitError`, hãy dùng `Errors.tooManyRequests` hoặc `HttpErrors.tooManyRequests`.

## Các hàm hỗ trợ chuyển đổi {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Chuyển đổi bất kỳ giá trị nào được ném ra (một `Error` gốc, một chuỗi, một đối tượng) thành
`TitanError`, phân loại lỗi Zod (`400`), PostgreSQL `SQLSTATE` `22xxx`
(`400`) / `23xxx` (`409`), lỗi có mã trạng thái HTTP (`.status` / `.statusCode`),
và ẩn các lỗi lập trình, hệ thống cùng các lỗi cơ sở dữ liệu khác dưới dạng lỗi `500` chung:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Hữu ích tại các điểm biên nơi bạn không kiểm soát được những gì bị ném ra.

### `ensureError(value)` {#ensureerrorvalue}

Ép kiểu một giá trị thành `TitanError`. Khác với `toTitanError`, `ensureError`
luôn bọc một `Error` thuần túy thành `500 INTERNAL_ERROR` cùng thông báo gốc của nó
(không ánh xạ Zod / SQLSTATE hay che giấu lỗi).

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Ném ra một `TitanError` nếu điều kiện là falsy (truyền một chuỗi thông báo thuần
sẽ ném `500 INTERNAL_ERROR`; hãy truyền một thực thể `TitanError` để chỉ định mã trạng thái
cụ thể). Thu hẹp kiểu ở nhánh truthy:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

Phiên bản `assert` chuyên biệt cho null/undefined — lưu ý rằng nó ném
`500 INTERNAL_ERROR` (không phải `404`), vì vậy hãy dùng `if (!user) throw Errors.notFound(...)`
hoặc `assert(user != null, Errors.notFound('user', id))` cho các lỗi 404 trả về phía client:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Phiên bản `assert` chuyên biệt dùng với một vị từ kiểm tra kiểu (ném `400 BAD_REQUEST` khi
không khớp).

Các tiện ích xử lý lỗi bổ sung được export từ `@omnitron-dev/titan/errors`
bao gồm `tryAsync`, `trySync`, `handleError`, `ErrorHandlerChain`,
`createErrorBoundary`, `retryWithBackoff`, `ErrorLogger`, `ErrorMatcher`, và
`documentContractErrors`. (Lưu ý rằng `@omnitron-dev/titan/errors` cũng export
một lớp `CircuitBreaker<T>` gọn nhẹ, tách biệt với `CircuitBreaker`
đầy đủ có phát sự kiện trong `@omnitron-dev/titan/utils`.)

## Hàm tạo tùy chỉnh cho dự án {#custom-project-factories}

Đối với các lỗi đặc thù theo miền nghiệp vụ lặp lại qua nhiều module, hãy bọc các
hàm tạo chung vào một hàm hỗ trợ theo từng miền:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)    => Errors.notFound('user', id),
  emailTaken: (email: string) => Errors.alreadyExists('user', email),
  inactive:   (id: string)    => Errors.conflict('user inactive', { userId: id }),
};
```

```typescript
// users/users.service.ts
import { usersErrors } from './errors.js';

throw usersErrors.notFound(id);
```

Rất đáng áp dụng khi cùng một lỗi xuất hiện ở nhiều phương thức.
