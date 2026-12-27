---
sidebar_position: 2
id: "zh/titan/errors/hierarchy"
slug: "/zh/docs/titan/errors/hierarchy"
title: "错误层次结构"
description: "框架导出的类——以及用于对错误归类的错误码。"
locale: "zh"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "f50ef04bfcdaf503"
---

# 错误层次结构 {#error-hierarchy}

Titan 区分了**类**（可用于 `instanceof` 判断的 JavaScript 类型）和**错误码**（用于对底层错误进行分类的 `ErrorCode` 枚举值）。大多数错误都是带有特定 `ErrorCode` 的 `TitanError` 实例；少数错误拥有专门的子类。

## 类层次结构 {#class-hierarchy}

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

这就是完整的类继承树。

诸如“未找到”（404）、“冲突”（409）、“校验失败”（422）之类的错误**并不是**独立的类——它们是 `TitanError` 的实例，只是分别带有 `code: ErrorCode.NOT_FOUND`、`ErrorCode.CONFLICT`、`ErrorCode.VALIDATION_ERROR`。请使用 `Errors` 命名空间来抛出这些错误；在客户端则使用 `e.code === ErrorCode.X` 进行区分。

## 专用子类——当类标识很重要时 {#the-narrow-subclasses--when-class-identity-matters}

以下三个子类之所以单独设立，是因为它们需要携带超出 `TitanError` 本身范围的额外字段：

### `AuthError` (401) {#autherror-401}

身份认证失败。携带认证相关的上下文信息（提供方、原因，以及提示客户端如何重新认证的信息）。

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

当需要针对认证进行专门处理（例如重定向到登录页）时，可通过 `instanceof AuthError` 捕获该错误。第三个 `options` 参数携带用于 `WWW-Authenticate` 响应头的 `{ authType, realm }`。

### `PermissionError` (403) {#permissionerror-403}

授权失败——调用方身份已知，但缺少相应的权限范围（scope）或角色（role）。会携带缺失的能力信息以便于诊断。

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

限流。携带建议重试时间（retry-after）提示：

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` 接受 `{ limit, remaining, resetTime, retryAfter }`；`getRateLimitHeaders()` 会生成对应的 `X-RateLimit-*` / `Retry-After` 响应头。

### `AggregateError` {#aggregateerror}

将多个错误聚合成一个错误。适用于批量操作发生部分失败的场景：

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

聚合后的错误列表暴露在 `.errors` 属性上，同时还提供单行摘要 `.summary`。`TitanError.aggregate(errors, opts?)` 是与之等效的静态快捷方法。

### `DomainError` {#domainerror}

项目特定错误类的基类。使用 `defineDomainCodes` 辅助函数声明带类型的错误码命名空间，然后基于它创建错误：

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

框架还提供了 `createDomainErrorFactory`、`createSimpleDomainFactory`、`isDomainCode`、`isDomainError`、`getDomainCode` 等辅助函数以实现更丰富的类型支持——当前函数签名请参见源码。

## `ErrorCode` 的广泛使用 {#the-wide-use-of-errorcode}

对于*不在*上述类继承树中的所有其他情况，请使用相应的 `ErrorCode`：

| 状态码 | 错误码                     | 抛出方式                           |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` 或 `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` 或 `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` 或 `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)`（较少使用；框架通常会自行包装） |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

`NetronErrors` 命名空间涵盖了传输层相关的特定故障：`serviceNotFound`、`methodNotFound`、`connectionFailed`、`connectionTimeout`、`connectionClosed`、`transportLost`、`peerNotFound`、`rpcTimeout`、`invalidRequest`、`streamClosed`、`serializeEncode`/`serializeDecode`。它们会生成对应的 `NetronError` 子类（`ServiceNotFoundError`、`TransportError`、`RpcError` 等）并附带相应的错误码。

## 在客户端区分错误 {#discrimination-on-the-client}

有两种方式，均受支持：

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

当你拥有专门的子类时，使用基于类的分发方式；对于其余大量的 `TitanError` 变体，则使用基于错误码的分发方式。
