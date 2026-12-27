---
sidebar_position: 3
id: "zh-tw/titan/errors/factories"
slug: "/zh-tw/docs/titan/errors/factories"
title: "錯誤工廠函式"
description: "Errors / NetronErrors / HttpErrors / AuthErrors 命名空間。"
locale: "zh-tw"
canonicalId: "titan/errors/factories"
canonicalSha256: "aff9751fb130d35f"
---

# 錯誤工廠函式 {#error-factories}

工廠函式（factory）是用來為常見模式產生具備正確型別的 `TitanError` 的函式。Titan 將這些工廠函式分組為四個命名空間。

## `Errors` — 通用命名空間 {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| 工廠函式 | 狀態碼 | 錯誤代碼 |
| ------------------------------------------------ | ------ | --------------------- |
| `Errors.badRequest(message?, details?)` | 400 | `BAD_REQUEST` |
| `Errors.unauthorized(message?, details?)` | 401 | `UNAUTHORIZED` |
| `Errors.forbidden(message?, details?)` | 403 | `FORBIDDEN` |
| `Errors.notFound(resource, id?)` | 404 | `NOT_FOUND` |
| `Errors.conflict(message, details?)` | 409 | `CONFLICT` |
| `Errors.alreadyExists(resource, identifier?)` | 409 | `CONFLICT` |
| `Errors.validation(fields, options?)` | 422 | `VALIDATION_ERROR` |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.timeout(operation, timeoutMs)` | 408 | `REQUEST_TIMEOUT` |
| `Errors.internal(message?, cause?)` | 500 | `INTERNAL_ERROR` |
| `Errors.notImplemented(feature)` | 501 | `NOT_IMPLEMENTED` |
| `Errors.unavailable(service, reason?)` | 503 | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)` | 401 | `UNAUTHORIZED` |
| `Errors.permissionDenied(permission)` | 403 | `FORBIDDEN` |
| `Errors.create(code, message, details?)` | 視情況而定 | 任意 |

`Errors.validation(fields, options?)` 接收的是 `{ field, message, code? }` 的陣列（會委派給 `ValidationError.fromFieldErrors` 處理），而非單純的訊息字串。`Errors.tooManyRequests` 則會回傳 `RateLimitError` 子類別。

這份清單並非詳盡列舉——請查閱原始碼以取得最新的方法。對於沒有專屬工廠函式的錯誤代碼，請使用 `Errors.create(code, message, details)`。

## `NetronErrors` — RPC 專用 {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

用來包裝傳輸層的失敗狀況。由 Netron 內部使用；你通常會在用戶端擷取這些錯誤，而非在伺服器端拋出它們。

| 工廠函式 | 代表意義 |
| ------------------------------------------------------------- | ------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)` | 無此服務 |
| `NetronErrors.methodNotFound(serviceId, method)` | 該服務上無此方法 |
| `NetronErrors.connectionFailed(transport, address, cause?)` | 無法建立連線 |
| `NetronErrors.connectionTimeout(transport, address)` | 連線嘗試逾時 |
| `NetronErrors.connectionClosed(transport, reason?)` | 連線已關閉（正常關閉） |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | 連線在 RPC 執行期間中斷（結果未知） |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)` | RPC 呼叫超過截止時間 |
| `NetronErrors.invalidRequest(reason, details?)` | 格式錯誤的 RPC 請求 |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` | 對等端層級的錯誤 |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` | 串流層級的錯誤 |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | 序列化／反序列化錯誤 |

每個方法都會回傳對應的 `NetronError` 子類別（`ServiceNotFoundError`、`TransportError`、`TransportLostError`、`RpcError`、`PeerError`、`StreamError`、`SerializationError`）。

## `HttpErrors` — 需要 `HttpError` 子類別時 {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

與 `Errors` 類似，但會產生 `HttpError` 實例（或其子類別），讓 `instanceof HttpError` 能夠正常運作：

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

## `AuthErrors` — 驗證與授權專用子類別 {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

會產生 `AuthError`、`PermissionError` 或 `RateLimitError` 實例。當用戶端需要依據類別進行分派處理時使用。

## 轉換輔助函式 {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

將任何被拋出的值（原生 `Error`、字串、物件）轉換為 `TitanError`：

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

在你無法控制被拋出值的邊界處特別有用。

### `ensureError(value)` {#ensureerrorvalue}

將某個值強制轉換為 `TitanError`。與 `toTitanError` 相同，但對於非錯誤類型的輸入有稍微不同的處理原則。

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

當條件為假值（falsy）時拋出 `TitanError`。會在真值（truthy）分支上進行型別限縮（type-narrow）：

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

專門針對 null/undefined 的 `assert`：

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const user = await this.repo.findById(id);
assertDefined(user, 'user not found');
// `user` is `User`, not `User | undefined`.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

搭配型別述詞（type predicate）使用的專用 `assert`。

## 自訂專案工廠函式 {#custom-project-factories}

對於跨模組反覆出現的領域特定錯誤，請將通用工廠函式包裝在各領域專屬的輔助函式中：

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

當相同的錯誤出現在多個方法中時，這麼做會非常值得。
