---
sidebar_position: 3
id: "zh/titan/errors/factories"
slug: "/zh/docs/titan/errors/factories"
title: "错误工厂"
description: "Errors / NetronErrors / HttpErrors / AuthErrors 命名空间。"
locale: "zh"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
---

# 错误工厂 {#error-factories}

工厂是一种用于为常见模式生成类型完备的 `TitanError` 的函数。Titan 将工厂函数划分为四个命名空间。

## `Errors` — 通用命名空间 {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| 工厂方法                                         | 状态码 | 错误码                |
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
| `Errors.create(code, message, details?)`         | 可变   | 任意                  |

`Errors.validation(fields, options?)` 接收一个 `{ field, message, code? }` 数组（内部委托给 `ValidationError.fromFieldErrors`），而不是错误消息字符串。`Errors.tooManyRequests` 返回一个 `RateLimitError` 子类。

上述清单涵盖全部常用方法，最新方法请查阅源码。对于没有专用工厂的错误码，请使用 `Errors.create(code, message, details)`。

## `NetronErrors` — RPC 专用 {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

封装传输层故障。供 Netron 内部使用；通常在客户端捕获这些错误，而不是在服务端抛出。

| 工厂方法                                                                                   | 表示的含义                                 |
| ------------------------------------------------------------------------------------------ | ------------------------------------------ |
| `NetronErrors.serviceNotFound(serviceId)`                                                  | 不存在该服务                               |
| `NetronErrors.methodNotFound(serviceId, method)`                                           | 服务上不存在该方法                         |
| `NetronErrors.connectionFailed(transport, address, cause?)`                                | 无法建立连接                               |
| `NetronErrors.connectionTimeout(transport, address)`                                       | 连接尝试超时                               |
| `NetronErrors.connectionClosed(transport, reason?)`                                        | 连接已关闭（正常关闭）                     |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)`                        | RPC 调用中途连接断开（结果未知）           |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`                                    | RPC 调用超出截止时间                       |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)`                   | 格式错误的 RPC 请求或响应                  |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)`    | 对等节点级故障                             |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | 流级故障                              |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)`                     | 序列化或反序列化故障                       |

每个方法都会返回对应的 `NetronError` 子类（`ServiceNotFoundError`、`TransportError`、`TransportLostError`、`RpcError`、`PeerError`、`StreamError`、`SerializationError`）。

## `HttpErrors` — 当需要 `HttpError` 子类时 {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

与 `Errors` 类似，但会生成 `HttpError`（或其子类）实例，从而支持 `instanceof HttpError` 判断：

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

`HttpErrors` 还提供 `HttpErrors.fromStatus(status, message?, details?)` 和 `HttpErrors.tooManyRequests(retryAfter?)`（返回 `RateLimitError`）。

## `AuthErrors` — 认证专用子类 {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

提供 `bearerTokenRequired`、`invalidToken`、`tokenExpired`（生成 `AuthError`）以及 `insufficientPermissions`（生成 `PermissionError`）。如需 `RateLimitError`，请使用 `Errors.tooManyRequests` 或 `HttpErrors.tooManyRequests`。

## 转换辅助函数 {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

将任意抛出的值（原生 `Error`、字符串、对象）转换为 `TitanError`，同时对 Zod 错误（`400`）、PostgreSQL `SQLSTATE` `22xxx`（`400`）/ `23xxx`（`409`）及 HTTP 状态码错误（`.status` / `.statusCode`）进行分类，并将编程错误、系统故障以及其他数据库故障屏蔽为通用的 `500` 错误：

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

在无法控制抛出内容类型的边界处非常有用。

### `ensureError(value)` {#ensureerrorvalue}

将值强制转换为 `TitanError`。与 `toTitanError` 不同，`ensureError` 始终将普通 `Error` 包装为携带其原始消息的 `500 INTERNAL_ERROR`（不进行 Zod / SQLSTATE 映射或故障屏蔽）。

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

当条件为假值（falsy）时抛出 `TitanError`（传入普通字符串消息会抛出 `500 INTERNAL_ERROR`；如需指定状态码，请传入 `TitanError` 实例）。在真值分支上会自动进行类型收窄：

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

专门针对 null/undefined 的 `assert`——请注意，它会抛出 `500 INTERNAL_ERROR`（而非 `404`），因此面向客户端的 404 响应请使用 `if (!user) throw Errors.notFound(...)` 或 `assert(user != null, Errors.notFound('user', id))`：

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

带有类型谓词的专用 `assert`（不匹配时抛出 `400 BAD_REQUEST`）。

`@omnitron-dev/titan/errors` 还导出了其他错误处理工具，包括 `tryAsync`、`trySync`、`handleError`、`ErrorHandlerChain`、`createErrorBoundary`、`retryWithBackoff`、`ErrorLogger`、`ErrorMatcher` 和 `documentContractErrors`。（请注意，`@omnitron-dev/titan/errors` 还会导出一个轻量级的 `CircuitBreaker<T>` 类，它与 `@omnitron-dev/titan/utils` 中支持完整事件发射的 `CircuitBreaker` 不同。）

## 自定义项目工厂 {#custom-project-factories}

对于跨模块重复出现的特定领域错误，可将通用工厂包装为按领域划分的辅助函数：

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

当同一错误在多个方法中反复出现时，非常值得采用这种做法。
