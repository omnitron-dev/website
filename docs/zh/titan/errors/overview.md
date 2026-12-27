---
sidebar_position: 1
id: "zh/titan/errors/overview"
slug: "/zh/docs/titan/errors/overview"
title: "错误"
description: "基于 TitanError、HTTP 状态码以及由 ErrorCode 驱动的工厂函数构建的类型化错误系统。"
locale: "zh"
canonicalId: "titan/errors/overview"
canonicalSha256: "2eb8ab0a1d2d954c"
---

# 错误 {#errors}

在 Titan 中，错误是**值**——即 `TitanError`（或其窄化子类之一）的实例，携带错误码、HTTP 风格的状态码、错误消息以及结构化的 `details` 对象。它们在通过 Netron 序列化传输时能够保留自身的完整身份信息。

本页为入门总览。详细信息请参阅：

- [层次结构](./hierarchy.md) — 所有错误类说明。
- [工厂函数](./factories.md) — `Errors`、`NetronErrors`、`HttpErrors`、`AuthErrors` 命名空间。
- [错误分类](./classification.md) — 用于遥测和弹性容错的错误划分。

## 基类 — `TitanError` {#the-base-class--titanerror}

```typescript
class TitanError extends Error {
  readonly code:        ErrorCode | number;
  readonly category:    ErrorCategory;
  readonly httpStatus:  number;
  readonly details:     Record<string, any>;
  readonly context:     ErrorContext;
  readonly timestamp:   number;
  readonly requestId?:     string;
  readonly correlationId?: string;
  readonly spanId?:     string;
  readonly traceId?:    string;
  // …plus isRetryable() / getRetryStrategy() / withContext() /
  //    withDetails() / toJSON() helpers
}
```

它继承自原生 `Error` 的三个原因：

- 保持 `instanceof Error` 为真，从而兼容第三方工具库。
- 保留 `stack` 属性。
- 在现代 Node 环境中能够自然地附加异步堆栈跟踪。

当没有合适的工厂方法时，可直接构造实例：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — 通用错误词汇表 {#errorcode--the-universal-vocabulary}

`ErrorCode` 是框架用于对错误进行分类的枚举。每个错误码都会映射到：

- 一个 HTTP 状态码（400、401、404、422、429、500、503 等）。
- 一个 `ErrorCategory`（客户端错误、服务端错误或瞬态错误）。
- 一条默认错误消息。
- 一个重试策略提示。

```typescript
import { ErrorCode } from '@omnitron-dev/titan/errors';

ErrorCode.BAD_REQUEST          // 400
ErrorCode.UNAUTHORIZED         // 401
ErrorCode.FORBIDDEN            // 403
ErrorCode.NOT_FOUND            // 404
ErrorCode.CONFLICT             // 409
ErrorCode.VALIDATION_ERROR     // 422
ErrorCode.RATE_LIMITED         // 429
ErrorCode.INTERNAL_ERROR       // 500
ErrorCode.SERVICE_UNAVAILABLE  // 503
// …more
```

## 抛出正确的错误 {#throwing-the-right-error}

惯用的抛出方式是通过 `Errors` 命名空间——这些简短的工厂方法会生成具有正确类型的 `TitanError`：

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

@Public()
async findById(id: string) {
  const user = await this.repo.findById(id);
  if (!user) throw Errors.notFound('user', id);
  return user;
}

@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

`Errors` 命名空间为每种常见场景都提供了对应的方法：

| 工厂方法 | 状态码 | 错误码 |
| ---------------------------- | ------ | --------------------- |
| `Errors.badRequest(msg, …)`  | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`   | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`      | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)` | 404 | `NOT_FOUND`          |
| `Errors.conflict(msg, …)`    | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT`       |
| `Errors.validation(fields, opts?)` | 422 | `VALIDATION_ERROR`  |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)`  | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`    | 503    | `SERVICE_UNAVAILABLE` |

其他命名空间：

- **`NetronErrors`** — 传输层专用（`serviceNotFound`、`methodNotFound`、`connectionFailed`、`rpcTimeout` 等）。
- **`HttpErrors`** — 当你需要明确返回 `HttpError` 子类时使用。
- **`AuthErrors`** — 用于 `AuthError` / `PermissionError` / `RateLimitError` 子类。

完整接口请参阅[工厂函数](./factories.md)。

## 通用的 HTTP 状态码 {#the-http-status-code-is-universal}

状态码是连接各种传输协议与各类框架的桥梁。即使你通过 WebSocket 提供服务，错误依然会携带 HTTP 风格的状态码，以便客户端（或任何中间件）据此进行路由与处理。

## 客户端表现 {#on-the-client}

Netron 会在网络传输过程中保留错误码、状态码和详细信息。客户端收到的将是一个包含相同负载数据的 `TitanError`（或匹配的子类）：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

如需基于类进行区分，请针对更具体的错误子类（`HttpError`、`AuthError`、`PermissionError`、`RateLimitError`、`AggregateError`、`DomainError`）进行判断——详见[层次结构](./hierarchy.md)。

## 内部错误与领域错误 {#internal-vs-domain-errors}

框架区分以下两类错误：

- **领域错误** — 从你的业务逻辑中抛出的 `TitanError`（或其子类）实例。对客户端可见。客户端会收到包含完整错误码、状态码和详细信息的类型化错误。
- **内部错误** — 从你的服务代码中冒泡抛出的原生 `Error` 实例。框架会将其包装为 `INTERNAL_ERROR`（状态码 500），将包含完整堆栈的原始错误记录到日志，并向客户端发送通用错误消息。客户端永远不会看到你的堆栈跟踪或内部类名。

**对于需要向客户端展示的失败情况，请始终使用 `TitanError`（通过工厂函数创建）抛出错误。** 直接使用 `throw new Error('user not found')` 只会让调用方收到一个 500 错误，且没有任何可供处理的结构化信息。

## 生命周期钩子中的错误 {#errors-in-lifecycle-hooks}

生命周期钩子若抛出错误，将中止对应的阶段。该错误会连同失败提供者的名称一起被记录到日志，并在 `Application.start()` 中重新抛出（针对 `onInit` / `onStart`），或者仅记录日志并被隔离处理（针对 `onStop` / `onDestroy`）。

对于 `onStart` 中可重试的异常情况，请结合 `@omnitron-dev/titan/utils/backoff` 中的 `computeBackoff` 辅助函数自行编写重试循环，不要让瞬态故障导致整个启动流程崩溃。

## 辅助函数 {#helper-functions}

- `createError(options)` — 根据 `{ code, message, details, ... }` 构建一个 `TitanError`。
- `isErrorCode(error, code)` — 用于检查特定错误码的类型收窄函数。
- `ensureError(value)` — 将任意抛出的值强制转换为 `TitanError`。适用于捕获未知值的适配器。
- `toTitanError(error)` — 将原生 `Error`（或其他错误类）转换为 `TitanError`。
- `assert(condition, errorOrMessage)` — 如果条件为假值，则抛出 `TitanError`。同时会对值进行类型收窄。
