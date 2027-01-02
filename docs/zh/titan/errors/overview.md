---
sidebar_position: 1
id: "zh/titan/errors/overview"
slug: "/zh/docs/titan/errors/overview"
title: "错误"
description: "基于 TitanError、HTTP 状态码与 ErrorCode 驱动工厂构建的类型化错误系统。"
locale: "zh"
canonicalId: "titan/errors/overview"
canonicalSha256: "879aeec551b16d33"
---

# 错误 {#errors}

Titan 中的错误是**值（values）** —— 即 `TitanError`（或其某个窄化子类）的实例，携带错误码、HTTP 风格的状态码、错误消息以及结构化的 `details` 对象。它们在通过 Netron 序列化传输时会保留自身的错误标识。

本页是错误系统的概览入口。更多细节请参阅：

- [层次结构](./hierarchy.md) —— 各个错误类的详细说明。
- [工厂函数](./factories.md) —— `Errors`、`NetronErrors`、`HttpErrors`、`AuthErrors` 命名空间。
- [错误分类](./classification.md) —— 用于遥测和容错恢复的错误划分。

## 基类 —— `TitanError` {#the-base-class--titanerror}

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

- `instanceof Error` 可以与第三方工具链良好兼容。
- 保留 `stack` 属性。
- 现代 Node 环境中的异步堆栈跟踪能够自然附加。

当没有适用的工厂函数时，可以直接构造：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` —— 通用词表 {#errorcode--the-universal-vocabulary}

`ErrorCode` 是框架用于对错误进行分类的枚举。每个错误码都会映射到：

- 一个 HTTP 状态码（400、401、404、422、429、500、503 等）。
- 一个 `ErrorCategory`（客户端错误、服务端错误或瞬态错误）。
- 一条默认消息。
- 一项重试策略提示。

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

抛出错误的惯用方式是通过 `Errors` 命名空间 —— 这些简短的工厂方法会生成类型完备的 `TitanError`：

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

- **`NetronErrors`** —— 传输层专用错误（如 `serviceNotFound`、`methodNotFound`、`connectionFailed`、`rpcTimeout` 等）。
- **`HttpErrors`** —— 当你需要专门的 `HttpError` 子类时使用。
- **`AuthErrors`** —— 用于创建 `AuthError` 和 `PermissionError` 子类（如需 `RateLimitError`，请使用 `Errors.tooManyRequests` / `HttpErrors.tooManyRequests`）。

完整 API 请参阅[工厂函数](./factories.md)。

## 通用的 HTTP 状态码 {#the-http-status-code-is-universal}

状态码是连接各种传输协议与框架的桥梁。即使你通过 WebSocket 提供服务，错误依然会携带 HTTP 风格的状态码，以便客户端（或任何中间件）据此进行路由与分发处理。

## 在客户端 {#on-the-client}

Netron 会在网络传输过程中保留错误的 `code`、`httpStatus`、`message` 和 `details`。远程客户端收到的 `TitanError` 会完整保留这些负载信息（在二进制传输和 `@omnitron-dev/netron-browser` 中，经线路反序列化的错误均以 `TitanError` 形式到达；仅 Node HTTP 的 `parseHttpError` 会针对 `401` 额外重建为 `AuthError`、针对 `429` 重建为 `RateLimitError` —— 而 `PermissionError`、`DomainError` 和 `AggregateError` 绝不会在远程客户端上重建为子类）：

```typescript
import { TitanError, ErrorCode, getDomainCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

在远程客户端上，请始终结合 `e instanceof TitanError` 与 `e.code`（对于领域特定错误码则使用 `getDomainCode(e)`）来区分错误。将更窄子类的 `instanceof` 检查（`AuthError`、`PermissionError`、`RateLimitError`、`AggregateError`、`DomainError`）留给进程内捕获（或 Node HTTP 的 `401` / `429` 响应）—— 详情请参阅[层次结构](./hierarchy.md)。

## 内部错误与领域错误 {#internal-vs-domain-errors}

框架会区分以下两类错误：

- **领域错误（Domain errors）** —— 从业务逻辑中抛出的 `TitanError`（或其子类）实例。对客户端可见，客户端会收到带有完整错误码、状态码和详情的类型化错误。
- **原生 / 第三方错误** —— 通过 `toTitanError(error)` 进行转换：
  - Zod 校验错误会转换为带有结构化 `issues` 的 `400 BAD_REQUEST`。
  - PostgreSQL `SQLSTATE` `22xxx` 会转换为 `400`，`23xxx` 会转换为 `409`（并掩码为对客户端安全的错误消息）。
  - 带有 `.status` / `.statusCode` 属性的错误会保留其 HTTP 状态码和消息。
  - 编程故障（`TypeError`、`RangeError`、`ReferenceError`、`SyntaxError`）、系统错误（`errno` / `syscall` / `ERR_*`）以及其他数据库故障会被掩码为通用的 `500 INTERNAL_ERROR` 响应，确保内部实现与堆栈跟踪绝不泄露。
  - 不带上述标记的普通 `new Error('...')` 会转换为 `500 INTERNAL_ERROR` 并保留其原始消息（因此切勿将密钥或内部路径拼接到普通 `Error` 消息中）。

**对于客户端可见的失败，请始终通过工厂方法抛出 `TitanError`。** 直接 `throw new Error('user not found')` 在调用方看来只会是一个 500 错误，且没有任何可供处理的结构化信息。

## 生命周期钩子中的错误 {#errors-in-lifecycle-hooks}

失败处理方式取决于所处的生命周期阶段：

- **急切提供者（Eager provider）的 `onInit()` / `@PostConstruct`** —— 在 `eagerlyInitialize()` 期间会使 `Application.create()` 拒绝（`start()` 末尾由 `container.initialize()` 扫描到的其余钩子仅记录错误日志，不会中止启动）。
- **模块或应用的 `onStart`** —— 记录失败的模块/钩子日志，按逆序回滚已启动的模块，销毁容器，并从 `Application.start()` 重新抛出错误。
- **应用的 `onStop`** —— 除非传入 `app.stop({ force: true })`，否则会重新抛出错误。
- **模块的 `onStop` 与提供者的 `onDestroy`** —— 在优雅停机期间会被记录并隔离，以确保其余清理钩子继续运行（若在未设置 `force: true` 时调用 `app.stop({ graceful: false })`，则会重新抛出模块的 `onStop` 错误）。

对于模块 `onStart`（或 `app.onStart`）中的可重试条件，请配合使用 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 辅助函数与自定义重试循环。不要让瞬态故障导致整个启动过程崩溃。

## 辅助函数 {#helper-functions}

- `createError(options)` —— 根据 `{ code, message, details, ... }` 构建 `TitanError`。
- `isErrorCode(error, code)` —— 返回一个普通的 `boolean`，用于检查 `error` 是否带有指定的 `code`（它不会作为 TypeScript 类型守卫收窄 `error` 的类型）。
- `ensureError(value)` —— 将任何抛出的值强制转换为 `TitanError`。适用于捕获未知值的适配器。
- `toTitanError(error)` —— 将原生 `Error`（或其他错误类）转换为 `TitanError`。
- `assert(condition, errorOrMessage)` —— 如果条件为假值（falsy），则抛出 `TitanError`。会对该值进行类型收窄。

如果需要在 RPC 响应之外进行结构化、凭据脱敏的运维错误报告，`@omnitron-dev/titan/diagnostics` 导出了 `describeError`、`redactDiagnosticText` 和 `sanitizeDiagnostic`，以及 `DiagnosticEvent` / `DiagnosticSink` 契约。请参阅[运维诊断](../../omnitron/diagnostics.md#one-transport-independent-contract)。
