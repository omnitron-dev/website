---
sidebar_position: 2
id: "zh/titan/errors/hierarchy"
slug: "/zh/docs/titan/errors/hierarchy"
title: "错误层次结构"
description: "框架导出的错误类，以及用于对其归类的错误码。"
locale: "zh"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "45ec27625108d0eb"
---

# 错误层次结构 {#error-hierarchy}

Titan 区分**类**（即你可以用 `instanceof` 检查的 JavaScript 类型）和**错误码**（即用于对底层错误进行归类的 `ErrorCode` 枚举值）。大多数错误都是带有特定 `ErrorCode` 的 `TitanError` 实例；只有少数错误拥有专用子类。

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

这就是完整的类继承树。

诸如“未找到”（404）、“冲突”（409）、“校验失败”（422）等错误**并非**独立的类——它们都是带有 `code: ErrorCode.NOT_FOUND`、`ErrorCode.CONFLICT`、`ErrorCode.VALIDATION_ERROR` 的 `TitanError` 实例。抛出这些错误时请使用 `Errors` 命名空间；在客户端则使用 `e.code === ErrorCode.X` 进行判别。

从 HTTP 响应解码时，`TitanError.responseStatus` 会独立于映射后的 `httpStatus` 记录实际的 HTTP 传输状态码（它不包含在 RPC 传输信封中，从而防止响应体中的错误码伪造传输状态，并会由 `TitanError.isRetryable()` 进行检查）。

## 狭义子类——当类身份重要时 {#the-narrow-subclasses--when-class-identity-matters}

有三个子类是专门划分出来的，因为它们需要携带超出 `TitanError` 本身范围的额外字段：

### `AuthError` (401) {#autherror-401}

身份认证失败。携带认证相关的上下文信息（提供方、失败原因，以及提示客户端如何重新认证的信息）。

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

当你需要执行认证相关处理（例如重定向到登录页）时，可通过 `instanceof AuthError` 来捕获该错误。第三个 `options` 参数携带用于 `WWW-Authenticate` 响应头的 `{ authType, realm }`。

### `PermissionError` (403) {#permissionerror-403}

授权失败——调用方身份已知，但缺少相应的权限范围或角色。携带缺失的能力标识以便于诊断。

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

限流错误。携带建议重试时间（retry-after）提示：

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` 接受 `{ limit, remaining, resetTime, retryAfter }`；`getRateLimitHeaders()` 会生成对应的 `X-RateLimit-*` / `Retry-After` 响应头。对于 HTTP `429` 和 `503` 响应，`parseHttpError` / `decodeHttpError` 会取 `Retry-After` 响应头与 `details.retryAfter` 中的较长者并保留下来；`TitanError.getRetryStrategy()` 会遵循该下限时间，若所需的延迟时间无效或超过 `2_147_483_647` ms，则返回 `shouldRetry: false`。

### `AggregateError` {#aggregateerror}

将多个错误聚合为单个错误。适用于批量操作部分失败的场景：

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

聚合后的错误列表通过 `.errors` 暴露，并附带单行摘要 `.summary`。`TitanError.aggregate(errors, opts?)` 是等价的静态快捷方法。

### `DomainError` {#domainerror}

项目特定错误类的基类。使用 `defineDomainCodes` 辅助函数声明带类型的错误码命名空间，然后据此创建错误：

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

框架还提供了 `createDomainErrorFactory`、`createSimpleDomainFactory`、`isDomainCode`、`isDomainError` 和 `getDomainCode` 等辅助函数以获得更丰富的类型支持——当前函数签名请参阅源码。

## `ErrorCode` 的广泛使用 {#the-wide-use-of-errorcode}

对于未包含在上述类继承树中的所有错误，请使用对应的 `ErrorCode`：

| 状态码 | 错误码                     | 抛出方式                           |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` 或 `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` 或 `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` 或 `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)`（较少直接使用；框架通常会自行包装） |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

`NetronErrors` 命名空间涵盖了传输层特定的故障：`serviceNotFound`、`methodNotFound`、`connectionFailed`、`connectionTimeout`、`connectionClosed`、`transportLost`、`peerNotFound`、`rpcTimeout`、`invalidRequest`、`streamClosed`、`serializeEncode`/`serializeDecode`。它们会生成带有相应错误码的对应 `NetronError` 子类（`ServiceNotFoundError`、`TransportError`、`RpcError` 等）。

## 客户端判别 {#discrimination-on-the-client}

有两种方式，框架均予以支持：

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

当你拥有专用子类时，使用基于类的分发；对于其余大量的 `TitanError` 变体，则使用基于错误码的分发。
