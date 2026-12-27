---
sidebar_position: 3
id: "vi/titan/errors/factories"
slug: "/vi/docs/titan/errors/factories"
title: "Các Factory Tạo Lỗi"
description: "Các namespace Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "vi"
canonicalId: "titan/errors/factories"
canonicalSha256: "aff9751fb130d35f"
---

# Các Factory Tạo Lỗi {#error-factories}

Factory là một hàm tạo ra đối tượng `TitanError` có kiểu dữ liệu chuẩn cho một mẫu lỗi phổ biến. Titan nhóm các factory thành bốn namespace.

## `Errors` — namespace tổng quát {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Factory                                          | Trạng thái | Mã                    |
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
`{ field, message, code? }` (ủy quyền xử lý cho
`ValidationError.fromFieldErrors`) — không phải một chuỗi thông báo.
`Errors.tooManyRequests` trả về một lớp con `RateLimitError`.

Danh mục này mang tính tổng hợp đầy đủ — hãy kiểm tra mã nguồn để xem
các phương thức mới nhất. Dùng `Errors.create(code, message, details)` cho các mã
chưa có factory riêng.

## `NetronErrors` — chuyên biệt cho RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Bao bọc các lỗi ở tầng truyền tải. Được Netron sử dụng nội bộ; thông thường
bạn sẽ bắt các lỗi này ở phía client thay vì ném ra từ phía
server.

| Factory                                                       | Ý nghĩa                                                |
| ------------------------------------------------------------- | ------------------------------------------------------ |
| `NetronErrors.serviceNotFound(serviceId)`                     | Không tìm thấy service tương ứng                       |
| `NetronErrors.methodNotFound(serviceId, method)`              | Không tìm thấy phương thức tương ứng trên service      |
| `NetronErrors.connectionFailed(transport, address, cause?)`   | Không thể thiết lập kết nối                            |
| `NetronErrors.connectionTimeout(transport, address)`          | Yêu cầu kết nối đã quá thời gian chờ                   |
| `NetronErrors.connectionClosed(transport, reason?)`           | Kết nối đã đóng (tắt kết nối bình thường)              |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | Kết nối bị mất giữa chừng khi gọi RPC (không rõ kết quả) |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`       | Lệnh gọi RPC đã vượt quá thời hạn                      |
| `NetronErrors.invalidRequest(reason, details?)`               | Yêu cầu RPC không đúng định dạng                       |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` | Các lỗi ở tầng peer                                    |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` | Các lỗi ở tầng stream                       |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | Các lỗi tuần tự hóa và giải tuần tự hóa      |

Mỗi factory trả về lớp con `NetronError` tương ứng
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — khi bạn cần lớp con của `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Tương tự như `Errors`, nhưng tạo ra các thực thể `HttpError` (hoặc
lớp con của nó) để phép kiểm tra `instanceof HttpError` hoạt động:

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

## `AuthErrors` — các lớp con chuyên biệt cho xác thực {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Tạo ra các thực thể `AuthError`, `PermissionError`, hoặc `RateLimitError`.
Hãy sử dụng khi việc phân nhánh xử lý theo lớp ở phía client là cần thiết.

## Các hàm hỗ trợ chuyển đổi {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Chuyển đổi bất kỳ giá trị nào được ném ra (`Error` nguyên bản, chuỗi, hoặc đối tượng) thành
một `TitanError`:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Hữu ích tại các ranh giới hệ thống nơi bạn không kiểm soát được giá trị bị ném ra.

### `ensureError(value)` {#ensureerrorvalue}

Ép kiểu một giá trị thành `TitanError`. Tương tự như `toTitanError` nhưng có
quy tắc xử lý hơi khác đối với các đầu vào không phải đối tượng lỗi.

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Ném ra một `TitanError` nếu điều kiện mang giá trị falsy. Thu hẹp kiểu ở
nhánh truthy:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

Hàm `assert` chuyên biệt cho giá trị null/undefined:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const user = await this.repo.findById(id);
assertDefined(user, 'user not found');
// `user` is `User`, not `User | undefined`.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Hàm `assert` chuyên biệt sử dụng type predicate.

## Factory tùy chỉnh cho dự án {#custom-project-factories}

Đối với các lỗi đặc thù theo miền nghiệp vụ lặp lại ở nhiều module, hãy gói
các factory tổng quát vào một helper riêng cho từng miền:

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

Cách này rất đáng áp dụng khi cùng một lỗi xuất hiện ở nhiều phương thức khác nhau.
