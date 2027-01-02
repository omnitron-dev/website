---
sidebar_position: 2
id: "zh/titan/errors/hierarchy"
slug: "/zh/docs/titan/errors/hierarchy"
title: "错误层次结构"
description: "框架导出的错误类，以及用于对错误进行分类的错误码。"
locale: "zh"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "98b1b7a4a6c1240f"
---

# 错误层次结构 {#error-hierarchy}

Titan 区分**类**（可使用 `instanceof` 检查的 JavaScript 类型）与**错误码**（用于对底层错误进行分类的 `ErrorCode` 枚举值）。大多数错误都是带有特定 `ErrorCode` 的 `TitanError` 实例；少数错误拥有专门的子类。

## 类层次结构 {#class-hierarchy}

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

`NetronError` 进一步细分为 8 个子类：`ServiceNotFoundError`、`MethodNotFoundError`、`TransportError`、`TransportLostError`、`PeerError`、`RpcError`、`StreamError` 和 `SerializationError`。

诸如“未找到”（404）和“冲突”（409）之类的错误**并非**独立的类——它们是分别带有 `code: ErrorCode.NOT_FOUND` 和 `ErrorCode.CONFLICT` 的 `TitanError` 实例。`Errors.validation(...)` 会返回 `@omnitron-dev/titan/errors` 中的 `ValidationError`（`code: ErrorCode.VALIDATION_ERROR`，422）。请使用 `Errors` 命名空间来抛出这些错误，并在客户端使用 `e.code === ErrorCode.X` 来区分它们。

:::note{title="两个 `ValidationError` / `ServiceError` 类"}
`@omnitron-dev/titan/validation` 导出了其自身的 `ValidationError` 和 `ServiceError` 类，它们与 `@omnitron-dev/titan/errors` 中的 `ValidationError` / `ServiceError` **不**共享 `instanceof` 关系。在跨这两个入口点处理错误时，请对验证模块的错误调用 `.toCanonical()`，或者检查 `e.code`。
:::

从 HTTP 响应解码时，`TitanError.responseStatus` 会独立于映射后的 `httpStatus` 记录实际的 HTTP 传输状态码（它会被排除在 RPC 线缆信封之外，以防止响应体中的状态码伪造传输状态，并由 `TitanError.isRetryable()` 进行检查）。

## 专用子类——当类身份至关重要时 {#the-narrow-subclasses--when-class-identity-matters}

以下三个专用子类之所以独立存在，是因为它们需要携带超出 `TitanError` 本身的额外字段：

### `AuthError` (401) {#autherror-401}

身份认证失败。携带认证相关的上下文（提供方、原因，以及提示客户端如何重新认证的信息）。

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

当需要进行专门的认证处理（例如重定向到登录页）时，可通过 `instanceof AuthError` 捕获。第三个 `options` 参数携带用于 `WWW-Authenticate` 响应头的 `{ authType, realm }`。

### `PermissionError` (403) {#permissionerror-403}

授权失败——调用方身份已知，但缺少相应的权限范围（scope）或角色。会携带缺失的能力信息以便诊断。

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

限流。携带重试等待时间提示：

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` 接受 `{ limit, remaining, resetTime, retryAfter }`；`getRateLimitHeaders()` 会生成对应的 `X-RateLimit-*` / `Retry-After` 响应头。对于 HTTP `429` 和 `503` 响应，`parseHttpError` / `decodeHttpError` 会保留 `Retry-After` 响应头与 `details.retryAfter` 中较长的一个，而 `TitanError.getRetryStrategy()` 会遵循该下限，并在所需延迟无效或超过 `2_147_483_647` 毫秒时返回 `shouldRetry: false`。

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

聚合的错误会暴露在 `.errors` 属性上，同时提供单行的 `.summary`。`TitanError.aggregate(errors, opts?)` 是等价的静态快捷方法。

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

框架还提供了 `createDomainErrorFactory`、`createSimpleDomainFactory`、`isDomainCode`、`isDomainError`、`getDomainCode` 辅助函数以实现更丰富的类型支持——请参阅源码了解当前签名。

## `ErrorCode` 的广泛使用 {#the-wide-use-of-errorcode}

对于*不在*上述类树中的所有其他错误，请使用合适的 `ErrorCode`：

| 状态码 | 错误码                     | 抛出方式                           |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` 或 `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` 或 `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` 或 `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)`（罕见；通常由框架封装） |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

`NetronErrors` 命名空间涵盖了传输层相关的特定失败：`serviceNotFound`、`methodNotFound`、`connectionFailed`、`connectionTimeout`、`connectionClosed`、`transportLost`、`peerNotFound`、`rpcTimeout`、`invalidRequest`、`streamClosed`、`serializeEncode`/`serializeDecode`。它们会生成对应的 `NetronError` 子类（`ServiceNotFoundError`、`TransportError`、`RpcError` 等）并附带相应的错误码。

## 客户端的错误区分 {#discrimination-on-the-client}

在 Netron 二进制传输和 `@omnitron-dev/netron-browser` 中，远程错误会反序列化为 `TitanError`，并完整保留 `code`、`httpStatus` 和 `details`（仅 Node HTTP 的 `parseHttpError` 会额外为 `401` 重建 `AuthError` 以及为 `429` 重建 `RateLimitError`；`PermissionError`、`DomainError` 和 `AggregateError` 绝不会在远程客户端上被重建）。在远程客户端上，请基于 `e instanceof TitanError` + `e.code`（对于领域错误码则使用 `getDomainCode(e)`）进行区分，而将子类的 `instanceof` 检查留给进程内捕获使用：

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

检查 `e instanceof TitanError` + `e.code` / `getDomainCode(e)` 在进程内以及所有 Netron 传输中均能一致地工作。
