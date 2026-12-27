---
sidebar_position: 2
id: "zh-tw/titan/errors/hierarchy"
slug: "/zh-tw/docs/titan/errors/hierarchy"
title: "錯誤階層"
description: "框架匯出的類別，以及用來分類錯誤性質的錯誤碼。"
locale: "zh-tw"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "f50ef04bfcdaf503"
---

# 錯誤階層 {#error-hierarchy}

Titan 區分了**類別**（可供您使用 `instanceof` 檢查的 JavaScript 型別）與**錯誤碼**（用來分類底層錯誤的 `ErrorCode` 列舉值）。大多數錯誤都是帶有特定 `ErrorCode` 的 `TitanError` 實例；少數則擁有專用的子類別。

## 類別階層 {#class-hierarchy}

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

這就是完整的類別樹。

像是「找不到資源」（404）、「衝突」（409）、「驗證錯誤」（422）這類錯誤**並非**獨立的類別——它們都是帶有 `code: ErrorCode.NOT_FOUND`、`ErrorCode.CONFLICT`、`ErrorCode.VALIDATION_ERROR` 的 `TitanError` 實例。請使用 `Errors` 命名空間來拋出這些錯誤，並在用戶端使用 `e.code === ErrorCode.X` 來進行判別。

## 專用子類別——當類別身分至關重要時 {#the-narrow-subclasses--when-class-identity-matters}

有三個子類別是專門設計的，因為它們需要攜帶 `TitanError` 本身以外的額外欄位：

### `AuthError` (401) {#autherror-401}

驗證失敗。攜帶與驗證相關的上下文資訊（提供者、原因，以及指示用戶端如何重新驗證的提示）。

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

當您需要進行驗證專屬的處理（例如重新導向至登入頁面）時，請透過 `instanceof AuthError` 來捕捉。第三個 `options` 引數會攜帶用於 `WWW-Authenticate` 標頭的 `{ authType, realm }`。

### `PermissionError` (403) {#permissionerror-403}

授權失敗——呼叫端身分已知，但缺乏正確的權限範圍（scope）或角色（role）。會攜帶缺少的能力資訊以供診斷。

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

流量限制。攜帶重試等待時間提示：

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` 接受 `{ limit, remaining, resetTime, retryAfter }`；`getRateLimitHeaders()` 會產生對應的 `X-RateLimit-*` / `Retry-After` 回應標頭。

### `AggregateError` {#aggregateerror}

將多個錯誤批次彙整為單一錯誤。當批次操作部分失敗時非常實用：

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

批次中的錯誤會透過 `.errors` 公開，並提供單行的 `.summary`。`TitanError.aggregate(errors, opts?)` 是功能等價的靜態捷徑。

### `DomainError` {#domainerror}

專案專屬錯誤類別的基底類別。請使用 `defineDomainCodes` 輔助函式宣告具型別的錯誤碼命名空間，再從中建立錯誤：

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

框架提供了 `createDomainErrorFactory`、`createSimpleDomainFactory`、`isDomainCode`、`isDomainError`、`getDomainCode` 等輔助函式以實現更豐富的型別支援——請參閱原始碼以取得最新的函式簽章。

## `ErrorCode` 的廣泛應用 {#the-wide-use-of-errorcode}

對於上述類別樹中*未包含*的所有其他錯誤，請使用適當的 `ErrorCode`：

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

`NetronErrors` 命名空間涵蓋傳輸層專屬的失敗情境：`serviceNotFound`、`methodNotFound`、`connectionFailed`、`connectionTimeout`、`connectionClosed`、`transportLost`、`peerNotFound`、`rpcTimeout`、`invalidRequest`、`streamClosed`、`serializeEncode`/`serializeDecode`。它們會產生帶有對應錯誤碼的 `NetronError` 子類別（`ServiceNotFoundError`、`TransportError`、`RpcError` 等）。

## 在用戶端進行判別 {#discrimination-on-the-client}

有兩種方式，皆有支援：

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

當您使用的是專用子類別時，請採用基於類別的分派方式；對於為數眾多的各類 `TitanError` 變體，則請採用基於錯誤碼的分派方式。
