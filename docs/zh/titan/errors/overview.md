---
sidebar_position: 1
id: "zh/titan/errors/overview"
slug: "/zh/docs/titan/errors/overview"
title: "错误处理"
description: "基于 TitanError、HTTP 状态码和 ErrorCode 驱动工厂构建的类型化错误系统。"
locale: "zh"
canonicalId: "titan/errors/overview"
canonicalSha256: "4232f2fd219eb592"
---

# 错误处理 {#errors}

Titan 中的错误都是**值** —— 即 `TitanError`（或其窄化子类）的实例，携带错误码、HTTP 风格的状态码、消息以及结构化的 `details` 对象。它们在跨 Netron 序列化时会保留自身身份。

本页是错误处理的总览入口，详细信息请参阅：

- [层次结构](./hierarchy.md) — 所有错误类。
- [工厂方法](./factories.md) — `Errors`、`NetronErrors`、`HttpErrors`、`AuthErrors` 命名空间。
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

它继承自原生 `Error` 有三个原因：

- `instanceof Error` 可以与第三方工具良好兼容。
- 保留 `stack` 属性。
- 现代 Node 中的异步堆栈跟踪可以自然附加。

当没有合适的工厂方法时，可直接构造：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — 通用错误码词表 {#errorcode--the-universal-vocabulary}

`ErrorCode` 是框架用于对错误进行分类的枚举。每个错误码都映射到：

- 一个 HTTP 状态码（400、401、404、422、429、500、503……）。
- 一个 `ErrorCategory`（客户端错误、服务端错误或瞬态错误）。
- 一条默认错误消息。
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

推荐通过 `Errors` 命名空间抛出错误 —— 这些简短的工厂方法会生成类型准确的 `TitanError`：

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

`Errors` 命名空间为各种常见场景提供了对应方法：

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

- **`NetronErrors`** — 传输层专用错误（`serviceNotFound`、`methodNotFound`、`connectionFailed`、`rpcTimeout`……）。
- **`HttpErrors`** — 当你需要明确使用 `HttpError` 子类时使用。
- **`AuthErrors`** — 用于 `AuthError` 和 `PermissionError` 子类（`RateLimitError` 请使用 `Errors.tooManyRequests` / `HttpErrors.tooManyRequests`）。

完整 API 请参阅[工厂方法](./factories.md)。

## HTTP 状态码是通用的 {#the-http-status-code-is-universal}

状态码是连接所有传输协议与各类框架的桥梁。即使你通过 WebSocket 提供服务，错误也会携带一个 HTTP 风格的状态码，以便客户端（或任意中间件）据此进行路由处理。

## 在客户端 {#on-the-client}

Netron 会在网络传输过程中保留错误码、状态码和详细信息。客户端会收到携带相同载荷的 `TitanError`（或匹配的子类）：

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

如需基于类进行类型区分，请检查更具体的错误子类（`HttpError`、`AuthError`、`PermissionError`、`RateLimitError`、`AggregateError`、`DomainError`）—— 详见[层次结构](./hierarchy.md)。

## 内部错误与领域错误 {#internal-vs-domain-errors}

框架区分两类错误：

- **领域错误** — 从业务逻辑中抛出的 `TitanError`（或其子类）实例。对客户端可见。客户端将收到完整保留错误码、状态码和详细信息的类型化错误。
- **原生 / 第三方错误** — 通过 `toTitanError(error)` 进行转换：
  - Zod 校验错误会转换为带有结构化 `issues` 的 `400 BAD_REQUEST`。
  - PostgreSQL `SQLSTATE` `22xxx` 会转换为 `400`，`23xxx` 会转换为 `409`（并附带脱敏后的客户端安全消息）。
  - 带有 `.status` / `.statusCode` 的错误会保留其 HTTP 状态码和消息。
  - 编程错误（`TypeError`、`RangeError`、`ReferenceError`、`SyntaxError`）、系统错误（`errno` / `syscall` / `ERR_*`）以及其他数据库故障会被屏蔽为通用的 `500 INTERNAL_ERROR` 响应，以确保内部实现细节和堆栈跟踪绝不泄露。
  - 不含上述标记的普通 `new Error('...')` 会转换为 `500 INTERNAL_ERROR` 并保留其消息（因此切勿将密钥或内部路径拼接到普通 `Error` 消息中）。

**对于需要向客户端暴露的失败情况，务必（通过工厂方法）抛出 `TitanError`。** 直接使用 `throw new Error('user not found')` 在调用方看来只会变成 500 错误，且不包含任何可供程序处理的结构化信息。

## 生命周期钩子中的错误 {#errors-in-lifecycle-hooks}

如果生命周期钩子抛出错误，将中止对应的生命周期阶段。该错误会连同失败的提供者或模块名称一起被记录到日志中，并在 `Application.start()` 阶段重新抛出（针对提供者的 `onInit` 或模块/应用的 `onStart`），或者被记录日志并隔离（针对模块/应用的 `onStop` 或提供者的 `onDestroy`）。

对于模块 `onStart`（或 `app.onStart`）中可重试的情况，请结合 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 辅助函数自行编写重试循环，不要让瞬态故障导致整个启动过程崩溃。

## 辅助函数 {#helper-functions}

- `createError(options)` — 根据 `{ code, message, details, ... }` 构建 `TitanError`。
- `isErrorCode(error, code)` — 返回普通 `boolean`，用于检查 `error` 是否携带指定 `code`（它不会作为 TypeScript 类型守卫来收窄 `error` 类型）。
- `ensureError(value)` — 将任意抛出的值强制转换为 `TitanError`。适用于捕获未知值类型的适配器。
- `toTitanError(error)` — 将原生 `Error`（或其他错误类）转换为 `TitanError`。
- `assert(condition, errorOrMessage)` — 当条件为假值时抛出 `TitanError`，并对值进行类型收窄。

如需在 RPC 响应之外进行结构化且对凭据脱敏的运维错误报告，`@omnitron-dev/titan/diagnostics` 导出了 `describeError`、`redactDiagnosticText` 和 `sanitizeDiagnostic`，以及 `DiagnosticEvent` / `DiagnosticSink` 契约。请参阅[运维诊断](../../omnitron/diagnostics.md#one-transport-independent-contract)。
