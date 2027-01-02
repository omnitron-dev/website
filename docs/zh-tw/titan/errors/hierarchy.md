---
sidebar_position: 2
id: "zh-tw/titan/errors/hierarchy"
slug: "/zh-tw/docs/titan/errors/hierarchy"
title: "錯誤階層"
description: "框架匯出的錯誤類別，以及用來分類錯誤性質的錯誤碼。"
locale: "zh-tw"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "98b1b7a4a6c1240f"
---

# 錯誤階層 {#error-hierarchy}

Titan 會區分**類別**（可用 `instanceof` 檢查的 JavaScript 型別）與**錯誤碼**（用來分類底層錯誤的 `ErrorCode` 列舉值）。大多數錯誤都是帶有特定 `ErrorCode` 的 `TitanError` 實體；少數錯誤則擁有專用的子類別。

## 類別階層 {#class-hierarchy}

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

`NetronError` 進一步細分為 8 個子類別：`ServiceNotFoundError`、`MethodNotFoundError`、`TransportError`、`TransportLostError`、`PeerError`、`RpcError`、`StreamError` 與 `SerializationError`。

諸如「找不到」（404）與「衝突」（409）這類錯誤**並非**獨立的類別——它們是帶有 `code: ErrorCode.NOT_FOUND` 與 `ErrorCode.CONFLICT` 的 `TitanError` 實體。`Errors.validation(...)` 會回傳 `@omnitron-dev/titan/errors` 的 `ValidationError`（`code: ErrorCode.VALIDATION_ERROR`，422）。請使用 `Errors` 命名空間來拋出這些錯誤，並在用戶端使用 `e.code === ErrorCode.X` 來區分。

:::note{title="兩個 `ValidationError` / `ServiceError` 類別"}
`@omnitron-dev/titan/validation` 會匯出各自的 `ValidationError` 與 `ServiceError` 類別，它們與 `@omnitron-dev/titan/errors` 的 `ValidationError` / `ServiceError` **並不**共用 `instanceof` 關聯。跨這兩個進入點處理錯誤時，請在驗證模組的錯誤上呼叫 `.toCanonical()`，或直接檢查 `e.code`。
:::

從 HTTP 回應解碼時，`TitanError.responseStatus` 會獨立於對應的 `httpStatus` 之外，記錄實際的 HTTP 傳輸狀態碼（它不會包含在 RPC 傳輸封包中，以避免本文中的錯誤碼偽造傳輸狀態碼，並由 `TitanError.isRetryable()` 進行檢查）。

## 專用子類別——當類別身分至關重要時 {#the-narrow-subclasses--when-class-identity-matters}

有三個子類別為專用設計，因為它們需要攜帶 `TitanError` 之外的額外欄位：

### `AuthError` (401) {#autherror-401}

身分驗證失敗。會攜帶身分驗證相關的上下文資訊（提供者、原因、給用戶端重新驗證的提示）。

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

當需要針對身分驗證進行特定處理（例如重新導向至登入頁面）時，可透過 `instanceof AuthError` 來捕捉。第三個 `options` 引數會攜帶用於 `WWW-Authenticate` 標頭的 `{ authType, realm }`。

### `PermissionError` (403) {#permissionerror-403}

授權失敗——已辨識呼叫端身分，但缺乏正確的權限範圍或角色。會攜帶缺少的能力（capability）資訊以供診斷。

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

速率限制。會攜帶重試等待提示：

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` 接受 `{ limit, remaining, resetTime, retryAfter }`；`getRateLimitHeaders()` 會產生對應的 `X-RateLimit-*` / `Retry-After` 回應標頭。在 HTTP `429` 與 `503` 回應中，`parseHttpError` / `decodeHttpError` 會保留 `Retry-After` 標頭與 `details.retryAfter` 兩者之中較長的延遲時間，而 `TitanError.getRetryStrategy()` 會遵循該下限，若所需延遲無效或超過 `2_147_483_647` 毫秒，則會回傳 `shouldRetry: false`。

### `AggregateError` {#aggregateerror}

將多個錯誤彙整為單一錯誤。當批次操作部分失敗時非常實用：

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

彙整後的錯誤會透過 `.errors` 公開，並提供單行摘要 `.summary`。`TitanError.aggregate(errors, opts?)` 則是等價的靜態捷徑方法。

### `DomainError` {#domainerror}

專案專屬錯誤類別的基底類別。使用 `defineDomainCodes` 輔助函式宣告具型別的錯誤碼命名空間，再從中建立錯誤：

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

框架提供了 `createDomainErrorFactory`、`createSimpleDomainFactory`、`isDomainCode`、`isDomainError`、`getDomainCode` 等輔助函式以提供更豐富的型別支援——請參閱原始碼以取得最新的函式簽章。

## 廣泛使用的 `ErrorCode` {#the-wide-use-of-errorcode}

對於所有*不在*上述類別樹中的錯誤，請使用對應的 `ErrorCode`：

| 狀態碼 | 錯誤碼                     | 拋出方式                           |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` 或 `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` 或 `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` 或 `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)`（罕見；框架通常會自動包裝） |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

`NetronErrors` 命名空間涵蓋了傳輸層專屬的失敗情境：`serviceNotFound`、`methodNotFound`、`connectionFailed`、`connectionTimeout`、`connectionClosed`、`transportLost`、`peerNotFound`、`rpcTimeout`、`invalidRequest`、`streamClosed`、`serializeEncode`/`serializeDecode`。它們會產生帶有對應錯誤碼的相符 `NetronError` 子類別（`ServiceNotFoundError`、`TransportError`、`RpcError` 等）。

## 在用戶端區分錯誤 {#discrimination-on-the-client}

在 Netron 二進位傳輸與 `@omnitron-dev/netron-browser` 中，遠端錯誤會反序列化為 `TitanError`，並完整保留 `code`、`httpStatus` 與 `details`（僅 Node HTTP 的 `parseHttpError` 會額外針對 `401` 重建 `AuthError` 以及針對 `429` 重建 `RateLimitError`；`PermissionError`、`DomainError` 與 `AggregateError` 絕不會在遠端用戶端上重建）。在遠端用戶端上請使用 `e instanceof TitanError` 搭配 `e.code`（若為領域錯誤碼則加上 `getDomainCode(e)`）來進行區分，並將子類別的 `instanceof` 檢查保留給同一程序內的錯誤捕捉：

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

無論是在同一程序內或是跨越各種 Netron 傳輸層，檢查 `e instanceof TitanError` 搭配 `e.code` / `getDomainCode(e)` 都能以一致的方式運作。
