---
sidebar_position: 1
id: "zh/titan/errors/overview"
slug: "/zh/docs/titan/errors/overview"
title: "错误"
description: "基于 TitanError、HTTP 状态码与 ErrorCode 驱动工厂的类型化错误系统。"
locale: "zh"
canonicalId: "titan/errors/overview"
canonicalSha256: "419fef0b16e1975e"
---

# 错误 {#errors}

Titan 中的错误是**值** —— 即 `TitanError`（或其某个更具体的子类）的实例，携带错误码、类似 HTTP 的状态码、错误消息以及结构化的 `details` 对象。它们通过 Netron 序列化时会保留自身的类型标识。

本页为总览入口。更多详情请参阅：

- [层次结构](./hierarchy.md) — 所有错误类。
- [工厂方法](./factories.md) — `Errors`、`NetronErrors`、`HttpErrors`、`AuthErrors` 命名空间。
- [错误分类](./classification.md) — 用于遥测与弹性恢复的错误划分。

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

- `instanceof Error` 能够兼容各类第三方工具。
- 保留 `stack` 属性。
- 现代 Node 中的异步堆栈跟踪可以自然附加。

在没有合适工厂方法时可直接构造：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — 通用错误码词表 {#errorcode--the-universal-vocabulary}

`ErrorCode` 是框架用来对错误进行分类的枚举。每个错误码都映射到：

- 一个 HTTP 状态码（400、401、404、422、429、500、503……）。
- 一个 `ErrorCategory`（客户端错误、服务端错误或瞬态错误）。
- 一条默认消息。
- 一条重试策略提示。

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

惯用的抛出方式是通过 `Errors` 命名空间 —— 这些简短的工厂方法会生成具有正确类型的 `TitanError`：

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

`Errors` 命名空间提供了覆盖所有常见场景的方法：

| 工厂方法                     | 状态码 | 错误码                |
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

- **`NetronErrors`** — 面向传输层的错误（`serviceNotFound`、`methodNotFound`、`connectionFailed`、`rpcTimeout` 等）。
- **`HttpErrors`** — 当你明确需要 `HttpError` 子类时使用。
- **`AuthErrors`** — 用于 `AuthError` / `PermissionError` / `RateLimitError` 子类。

完整接口请参阅[工厂方法](./factories.md)。

## 通用的 HTTP 状态码 {#the-http-status-code-is-universal}

状态码是连接每一种传输协议和每一个框架的桥梁。即使你通过 WebSocket 提供服务，你的错误也会携带类似 HTTP 的状态码，从而使客户端（或任何中间件）都能据此进行路由处理。

## 在客户端 {#on-the-client}

Netron 会在网络传输过程中保留错误码、状态码和详细信息。客户端会收到一个带有相同负载的 `TitanError`（或匹配的子类）：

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

如需基于类进行区分，请检查更具体的错误类（`HttpError`、`AuthError`、`PermissionError`、`RateLimitError`、`AggregateError`、`DomainError`）—— 参阅[层次结构](./hierarchy.md)。

## 内部错误与领域错误 {#internal-vs-domain-errors}

框架区分两类错误：

- **领域错误** — 从业务逻辑中抛出的 `TitanError`（或其子类）实例。对客户端可见。客户端会收到包含完整错误码、状态码和详细信息的类型化错误。
- **内部错误** — 从服务代码中冒泡出来的原生 `Error` 实例。框架会将其包装为 `INTERNAL_ERROR`（状态码 500），将原始错误连同完整堆栈记录到日志中，并向客户端发送通用消息。客户端绝不会看到你的堆栈跟踪或内部类名。

**对于客户端可见的失败，请始终通过工厂方法抛出 `TitanError`。** 直接使用 `throw new Error('user not found')` 只会让调用方收到一个 500 错误，没有任何可供处理的结构化信息。

## 生命周期钩子中的错误 {#errors-in-lifecycle-hooks}

抛出错误的生命周期钩子会中止对应的阶段。该错误会连同失败提供者的名称一起记录日志，并从 `Application.start()` 中重新抛出（对于 `onInit` / `onStart`），或者记录日志并被隔离处理（对于 `onStop` / `onDestroy`）。

对于 `onStart` 中的可重试条件，请配合你自己的重试循环使用 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 辅助函数。不要让瞬态故障导致整个启动过程崩溃。

## 辅助函数 {#helper-functions}

- `createError(options)` — 根据 `{ code, message, details, ... }` 构建 `TitanError`。
- `isErrorCode(error, code)` — 用于检查特定错误码的类型收窄判断。
- `ensureError(value)` — 将任意抛出的值强制转换为 `TitanError`。适用于捕获未知值的适配器。
- `toTitanError(error)` — 将原生 `Error`（或其他错误类）转换为 `TitanError`。
- `assert(condition, errorOrMessage)` — 当条件为假值时抛出 `TitanError`。会对值进行类型收窄。

对于 RPC 响应之外的、结构化且对凭据进行脱敏的运维错误报告，`@omnitron-dev/titan/diagnostics` 导出了 `describeError`、`redactDiagnosticText` 和 `sanitizeDiagnostic`，以及 `DiagnosticEvent` / `DiagnosticSink` 契约。参阅[运维诊断](../../omnitron/diagnostics.md#one-transport-independent-contract)。
