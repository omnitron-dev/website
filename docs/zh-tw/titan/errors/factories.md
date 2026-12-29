---
sidebar_position: 3
id: "zh-tw/titan/errors/factories"
slug: "/zh-tw/docs/titan/errors/factories"
title: "錯誤工廠函式"
description: "Errors、NetronErrors、HttpErrors 與 AuthErrors 命名空間說明。"
locale: "zh-tw"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
---

# 錯誤工廠函式 {#error-factories}

工廠函式（factory）是用來為常見模式產生具備正確型別之 `TitanError` 的函式。Titan 將這些工廠函式歸類為四個命名空間。

## `Errors` —— 通用命名空間 {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| 工廠函式 | 狀態碼 | 錯誤代碼 |
| ------------------------------------------------ | ------ | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404    | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409    | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422    | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429    | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408    | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500    | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501    | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503    | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401    | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403    | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | 視情況而定 | 任意 |

`Errors.validation(fields, options?)` 接收的是 `{ field, message, code? }` 陣列（委派給 `ValidationError.fromFieldErrors` 處理），而非訊息字串。`Errors.tooManyRequests` 則會回傳 `RateLimitError` 子類別。

上述清單已涵蓋所有項目——若需確認最新方法，請查閱原始碼。對於沒有專屬工廠函式的錯誤代碼，請使用 `Errors.create(code, message, details)`。

## `NetronErrors` —— RPC 專用 {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

封裝傳輸層錯誤。主要由 Netron 內部使用；通常是在用戶端捕捉這些錯誤，而非在伺服器端主動拋出。

| 工廠函式 | 代表意義 |
| ------------------------------------------------------------- | ------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                     | 找不到指定的服務 |
| `NetronErrors.methodNotFound(serviceId, method)`              | 該服務上沒有此方法 |
| `NetronErrors.connectionFailed(transport, address, cause?)`   | 無法建立連線 |
| `NetronErrors.connectionTimeout(transport, address)`          | 連線嘗試逾時 |
| `NetronErrors.connectionClosed(transport, reason?)`           | 連線已關閉（正常關閉） |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | RPC 執行中途連線遺失（結果未知） |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`       | RPC 呼叫超過期限 |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)` | 格式錯誤的 RPC 請求或回應 |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)` | 對等端（Peer）層級錯誤 |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | 串流層級錯誤 |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | 序列化／反序列化失敗 |

每個方法都會回傳對應的 `NetronError` 子類別（`ServiceNotFoundError`、`TransportError`、`TransportLostError`、`RpcError`、`PeerError`、`StreamError`、`SerializationError`）。

## `HttpErrors` —— 當你需要 `HttpError` 子類別時 {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

與 `Errors` 類似，但會產生 `HttpError` 實例（或其子類別），使 `instanceof HttpError` 判斷能夠正常運作：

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

`HttpErrors` 亦提供 `HttpErrors.fromStatus(status, message?, details?)` 與 `HttpErrors.tooManyRequests(retryAfter?)`（回傳 `RateLimitError`）。

## `AuthErrors` —— 驗證專用子類別 {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

公開了 `bearerTokenRequired`、`invalidToken`、`tokenExpired`（產生 `AuthError`）以及 `insufficientPermissions`（產生 `PermissionError`）。若需要 `RateLimitError`，請使用 `Errors.tooManyRequests` 或 `HttpErrors.tooManyRequests`。

## 轉換輔助函式 {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

將任何拋出的值（原生 `Error`、字串或物件）轉換為 `TitanError`，會自動分類 Zod 錯誤（`400`）、PostgreSQL `SQLSTATE` `22xxx`（`400`）／`23xxx`（`409`）及 HTTP 狀態碼錯誤（`.status` / `.statusCode`），並將程式邏輯、系統及其他資料庫異常遮罩為通用的 `500` 錯誤：

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

在無法控制拋出內容的系統邊界處特別實用。

### `ensureError(value)` {#ensureerrorvalue}

將值強制轉換為 `TitanError`。與 `toTitanError` 不同，`ensureError` 一律會將一般 `Error` 連同其原始訊息包裝為 `500 INTERNAL_ERROR`（不進行 Zod / SQLSTATE 對應或異常遮罩）。

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

若條件為 falsy 則拋出 `TitanError`（傳入純字串訊息會拋出 `500 INTERNAL_ERROR`；若要指定狀態碼，請傳入 `TitanError` 實例）。在 truthy 分支上會進行型別收窄（type-narrowing）：

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

專用於檢查 null/undefined 的 `assert` —— 請注意它拋出的是 `500 INTERNAL_ERROR`（而非 `404`），因此面對用戶端的 404 情況時，請改用 `if (!user) throw Errors.notFound(...)` 或 `assert(user != null, Errors.notFound('user', id))`：

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

搭配型別述詞（type predicate）使用的專用 `assert`（型別不符時會拋出 `400 BAD_REQUEST`）。

`@omnitron-dev/titan/errors` 另外還匯出了其他錯誤處理工具，包含 `tryAsync`、`trySync`、`handleError`、`ErrorHandlerChain`、`createErrorBoundary`、`retryWithBackoff`、`ErrorLogger`、`ErrorMatcher` 與 `documentContractErrors`。（請注意，`@omnitron-dev/titan/errors` 亦匯出了一個輕量級的 `CircuitBreaker<T>` 類別，與 `@omnitron-dev/titan/utils` 中具備完整事件發射機制的 `CircuitBreaker` 不同。）

## 自訂專案工廠函式 {#custom-project-factories}

對於在各模組間反覆出現的領域特定錯誤，可將通用工廠函式封裝為各領域專用的輔助函式：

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

當相同的錯誤出現在多個方法中時，非常值得這麼做。
