---
sidebar_position: 3
id: "zh/titan/errors/factories"
slug: "/zh/docs/titan/errors/factories"
title: "错误工厂"
description: "Errors / NetronErrors / HttpErrors / AuthErrors 命名空间。"
locale: "zh"
canonicalId: "titan/errors/factories"
canonicalSha256: "aff9751fb130d35f"
---

# 错误工厂 {#error-factories}

工厂函数是指针对常见模式生成类型正确的 `TitanError` 的函数。Titan 将工厂函数划分为四个命名空间。

## `Errors` — 通用命名空间 {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| 工厂                                             | 状态码   | 错误码                  |
| ------------------------------------------------ | -------- | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400      | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401      | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403      | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404      | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409      | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409      | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422      | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429      | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408      | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500      | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501      | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503      | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401      | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403      | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | 视情况而定 | 任意                   |

`Errors.validation(fields, options?)` 接收由 `{ field, message, code? }` 组成的数组（委托给 `ValidationError.fromFieldErrors`），而不是消息字符串。`Errors.tooManyRequests` 返回一个 `RateLimitError` 子类。

以上列表并不穷尽所有方法——如需了解最新方法，请查阅源码。对于没有专用工厂函数的错误码，请使用 `Errors.create(code, message, details)`。

## `NetronErrors` — RPC 专用 {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

用于封装传输层故障。由 Netron 在内部使用；通常情况下，你会在客户端捕获这些错误，而不是在服务端抛出它们。

| 工厂                                                                    | 含义                             |
| ----------------------------------------------------------------------- | -------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                               | 不存在该服务                     |
| `NetronErrors.methodNotFound(serviceId, method)`                        | 该服务上不存在此方法             |
| `NetronErrors.connectionFailed(transport, address, cause?)`             | 无法建立连接                     |
| `NetronErrors.connectionTimeout(transport, address)`                    | 连接尝试超时                     |
| `NetronErrors.connectionClosed(transport, reason?)`                     | 连接已关闭（正常关闭）           |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)`     | RPC 执行期间连接中断（结果未知） |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`                 | RPC 调用超出截止时间             |
| `NetronErrors.invalidRequest(reason, details?)`                         | 格式错误的 RPC 请求              |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)`           | 对等端级别故障                   |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` | 流级别故障                    |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)`  | 序列化或反序列化失败             |

每个工厂函数都会返回对应的 `NetronError` 子类（`ServiceNotFoundError`、`TransportError`、`TransportLostError`、`RpcError`、`PeerError`、`StreamError`、`SerializationError`）。

## `HttpErrors` — 需要 `HttpError` 子类时使用 {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

与 `Errors` 类似，但它生成 `HttpError` 实例（或其子类），从而使 `instanceof HttpError` 判断生效：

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

## `AuthErrors` — 认证专用子类 {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

生成 `AuthError`、`PermissionError` 或 `RateLimitError` 实例。当客户端需要基于类进行分发处理时使用。

## 转换辅助函数 {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

将任意抛出的值（原生 `Error`、字符串、对象）转换为 `TitanError`：

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

适用于你无法控制抛出内容类型的边界处。

### `ensureError(value)` {#ensureerrorvalue}

将某个值强制转换为 `TitanError`。与 `toTitanError` 相同，但对非错误输入采用了略有不同的处理策略。

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

当条件为假值时抛出 `TitanError`。在真值分支上会进行类型收窄：

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

专门针对 null/undefined 的 `assert`：

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const user = await this.repo.findById(id);
assertDefined(user, 'user not found');
// `user` is `User`, not `User | undefined`.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

带有类型谓词的专用 `assert`。

## 自定义项目工厂 {#custom-project-factories}

对于在多个模块中反复出现的领域特定错误，可以将通用工厂封装在按领域划分的辅助函数中：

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

当相同的错误出现在多个方法中时，非常值得这样做。
