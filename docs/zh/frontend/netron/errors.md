---
sidebar_position: 9
id: "zh/frontend/netron/errors"
slug: "/zh/docs/frontend/netron/errors"
title: "错误处理"
description: "跨网络传输的类型化错误、重试分类与恢复模式。"
locale: "zh"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7b51dcb9d11dec28"
---

# 错误处理 {#error-handling}

默认的浏览器 `HttpClient` 与二进制/对等（peer）传输之间的远程错误形态存在差异：

- **默认 `HttpClient`**（`createClient({ transport: 'http' })`、`NetronReactClient({ transport: 'http' })`、HTTP `MultiBackendClient`）在服务端拒绝请求时会抛出符合 `HttpRefusalError` 接口（`{ status?, code?, details?, retryAfterMs? }`，仅作为**类型**导出，而非运行时类）的普通 `Error`，并带有字符串类型的 `code`（例如 `'404'` 这样的 HTTP 状态字符串，或业务层的 `details.errorCode`）。超时和 fetch 失败则会抛出带有 `code: 'TIMEOUT'` 或 `code: 'NETWORK_ERROR'` 的普通 `Error`。
- **二进制 `WebSocketClient`** 以及更底层的 **`HttpRemotePeer` / `HttpConnection`** 会重建 `TitanError` 实例（携带数值型 `ErrorCode`），并抛出 `NetworkError` / `TimeoutError`。

在 HTTP 客户端上，请根据 HTTP 状态码（来自 `@omnitron-dev/netron-browser/middleware` 的 `errorStatus(e)`）进行分支判断或检查 `code`，而不要假设错误一定是 `instanceof TitanError`。

## TitanError 与 `errorStatus` {#titanerror}

`TitanError` 和 `ErrorCode` 来自 `/errors` 子路径，而非包根路径。包根路径导出的是供 `WebSocketClient` 和 `HttpRemotePeer` 使用的传输层错误（`NetronError`、`ConnectionError`、`TimeoutError` 等），而 `/errors` 则包含 `TitanError`、`ErrorCode`、`Errors` 工厂以及 `toTitanError`。

使用 `errorStatus(e)` 在 `HttpClient`（`HttpRefusalError`）和 `WebSocketClient` / `HttpRemotePeer`（`TitanError`）上的行为完全一致：

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';
import type { HttpRefusalError } from '@omnitron-dev/netron-browser/client';

try {
  await users.findById('missing');
} catch (e) {
  const details = (e as HttpRefusalError)?.details as { errors?: unknown[] } | undefined;

  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:           return null;
    case ErrorCode.UNAUTHORIZED:        return reauth();
    case ErrorCode.FORBIDDEN:           return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS:   return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:    return showFieldErrors(details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:     return showTimeout();
    default:                            throw e;
  }
}
```

完整的 `ErrorCode` 枚举与 HTTP 状态码一一对应——完整参考请参阅 [Titan / 错误目录](../../titan/modules/errors-catalog.mdx)。

## HTTP 错误契约 {#http-error-contract}

Node 和浏览器 HTTP 客户端共享 `netron-protocol` 中的解码器（`decodeHttpError`、`parseRetryAfterMs`、`retryDelayFloorMs`）。Peer、连接以及逐请求提示（per-request-hint）路径会保留数值错误码、十进制字符串错误码以及共享符号错误码（例如 `FORBIDDEN`）。特定于应用的符号错误码保留在 `details.errorCode` 中；其数值类别由 HTTP 状态码决定。`TitanError.responseStatus` 会独立于映射后的 `httpStatus` 记录实际的 HTTP 传输状态码（该字段不会出现在 RPC 线缆信封中，从而防止 HTTP 503 载荷中的限流错误码伪装成执行前的 429 拒绝）。在 HTTP `429` 和 `503` 响应中，`decodeHttpError` 会通过 `parseRetryAfterMs` 解析 `Retry-After`，并将较长的等待窗口合并到 `details.retryAfter` 中；`retryDelayFloorMs(error)` 用于计算合并后的毫秒下限（遇到格式错误或负值时返回 `Infinity`，避免重试调用方调度立即执行的定时器），而 `TitanError.getRetryStrategy()` 会拒绝超过 `2_147_483_647` ms 的延迟。`HttpClient` 还导出了 `HttpRefusalError` TypeScript 接口（来自 `@omnitron-dev/netron-browser` 和 `/client`），用于表示普通 `Error` 拒绝，包括不带关联标识的 HTTP `429`/`503` 网关拒绝（即不含 `id`/`data`/`result` 的 `{ success: false, error }`）并带有可选的 `retryAfterMs`，同时对混杂的 RPC 信封严格抛出 `InvalidResponseError`。格式错误的错误码会回退到失败类别，绝不会变为 `NaN` 或成功状态。`X-Request-Id`、`X-Correlation-Id`、`X-Trace-Id` 和 `X-Span-Id` 在错误对象上仍然可用于诊断，包括认证失败和限流失败场景。

权限拒绝保持为 403；鉴权服务不可用保持为 503。这一区分既决定了向操作员展示的消息，也决定了代理（agent）能够做出的决策。切勿重试被拒绝的变更操作，也不要将超时视为已取消的证明。请求截止时间包含读取响应体，而不仅仅是接收响应头；同一连接上的某个请求超时不会取消其他请求。

## 传输层错误 {#transport-level-errors}

并非来自服务端 `TitanError` 系统的错误：

| 类 | 触发时机 | 是否可恢复？ |
| ----- | ---- | :----------: |
| `NetworkError` | DNS 解析失败、连接被拒绝、浏览器离线 | ✓（通常可恢复） |
| `TimeoutError` | 请求超过 `timeout` 时限 | ⚠（有时可恢复） |
| `ConnectionError` | WebSocket 升级失败；HTTP 证书无效 | ✗ |
| `TransportError` | 通用传输层故障 | ⚠ |

这些错误与其他 Netron 错误类（`NetronError`、`ProtocolError`、`ServiceError`、`MethodNotFoundError`、`InvalidArgumentsError`、`SerializationError`）一起从包根路径导出。

> **不存在** `CircuitOpenError` 类。当链式 HTTP 接口的熔断器处于打开状态时，它会抛出一个带有 `code: ErrorCode.SERVICE_UNAVAILABLE`（消息为 `"Circuit breaker is open"`）的 `TitanError` —— 请检查错误码，而不是检查错误类。

```typescript
import { NetworkError, TimeoutError } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById(id);
} catch (e) {
  const code = (e as { code?: unknown })?.code;
  if (e instanceof NetworkError || code === 'NETWORK_ERROR') {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError || code === 'TIMEOUT') {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface) or 503 outage:
  if (errorStatus(e) === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## `useQuery` / `useMutation` 中的错误 {#errors-in-usequery--usemutation}

错误会落在 `error` 上：

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

对于变更操作（mutation）：

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    const fieldErrors = (error as HttpRefusalError)?.details?.errors as
      | Array<{ path: string; message: string }>
      | undefined;
    if (errorStatus(error) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
      for (const fieldErr of fieldErrors) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## 服务端校验错误 {#server-side-validation-errors}

当经过 `ValidationMiddleware` 包装的服务以 `ValidationError`（`422`）拒绝请求时，错误对象会在 `details.errors` 下携带字段级详情（请注意，未使用 `ValidationMiddleware` 的内置 Netron `@Contract` 输入校验会返回 `400 INVALID_ARGUMENT` 以及精简消息——请参阅 [Titan / 校验](../../titan/validation/overview.md)）：

```typescript
{
  code: ErrorCode.VALIDATION_ERROR,
  message: 'Validation failed',
  details: {
    errors: [
      { path: 'email',    message: 'Invalid email format',  expected: 'email', received: 'foo' },
      { path: 'password', message: 'Must be ≥ 8 characters' },
    ],
  },
}
```

将这些错误映射到表单字段：

```tsx
catch (e) {
  const fieldErrors = (e as HttpRefusalError)?.details?.errors as
    | Array<{ path: string; message: string }>
    | undefined;
  if (errorStatus(e) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
    for (const err of fieldErrors) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

错误会像客户端错误一样直接显示在对应的 `<Field>` 下方——无需特殊的 UI 路径。

## 重试分类 {#retry-classification}

链式 HTTP 接口的重试机制（`RetryOptions`，通过 `.retry({ ... })` 配置）内置了默认的 `shouldRetry`，它会根据“请求可证明从未到达服务端”与“请求可能已被处理的*模糊*失败”来对故障进行分类。**只有当您将调用标记为 `idempotent: true` 时**，模糊失败才会被重试，从而确保变更操作绝不会被静默重复执行：

| 故障类型 | 默认是否重试？ | 原因 |
| ------- | :-----------------: | --- |
| 连接被拒绝 / DNS 失败 / 不可达 | ✓ | 请求可证明从未到达服务端 |
| `429 TOO_MANY_REQUESTS` | 仅当 `idempotent` 为真时 | 处理器或后置调用钩子可能在提交写入后返回 `429`；遵循 `Retry-After`（`retryDelayFloorMs`） |
| 连接重置 / 超时 | 仅当 `idempotent` 为真时 | 状态模糊 —— 请求可能已被处理 |
| `5xx`（服务端） / `408` | 仅当 `idempotent` 为真时 | 状态模糊 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | 仅当 `idempotent` 为真时 | 状态模糊 |
| 其他 `4xx`（`400`/`403`/`404`/`409`/`422`） | ✗ | 确定性客户端错误 —— 重试不会改变结果 |
| `TypeError` / `ReferenceError` | ✗ | 程序代码缺陷 |
| `401 UNAUTHORIZED` | 特殊处理 | 认证错误中间件会刷新令牌并重新调用一次（独立于重试机制） |

在进行重试分类时，传输层的 `responseStatus`（若存在）优先于解码后的错误码；任何超过 `maxDelay` 或 `2_147_483_647` ms 的 `Retry-After` 延迟都会立即拒绝，而不会无限期等待。

自定义 `shouldRetry` 会完全覆盖该门控逻辑 —— 由您全权决定是否重试（签名为 `(error, attempt) => boolean | Promise<boolean>`）：

```typescript
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

await users
  .retry({
    attempts: 3,
    shouldRetry: (error, attempt) => {
      // Cap retries on timeout (it may have succeeded server-side):
      if (error instanceof TimeoutError && attempt >= 2) return false;
      // Retry network failures and 5xx:
      return error instanceof NetworkError ||
             (error instanceof TitanError && error.code >= 500);
    },
  })
  .api.findById(id);
```

## 熔断器集成 {#circuit-breaker-integration}

熔断器**不是**中间件 —— 它位于配置了 `CircuitBreakerOptions` 的 `RetryManager`（链式 HTTP 接口）上：

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,         // open after 5 failures…
    windowTime:   10_000,    // …within a 10s window
    cooldownTime: 30_000,    // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');
await users.retry({ attempts: 3 }).api.findById(id);
```

熔断器会在**每次尝试前**进行检查：当熔断器处于打开状态时，调用会快速失败 —— `RetryManager` 会直接抛出带有 `code: ErrorCode.SERVICE_UNAVAILABLE`（消息为 `"Circuit breaker is open"`）的 `TitanError`，而不会实际发起请求。经过 `cooldownTime` 后会执行一次探测请求；若探测成功则关闭熔断器。不存在 `CircuitOpenError` 类 —— 请按错误码进行匹配。

## 错误 UI 模式 {#error-ui-patterns}

### 内联表单错误（变更操作） {#inline-form-errors-mutations}

`FormAlert` 通过 **children** 接收错误消息 —— 它没有 `error` prop。这一差异比表面上看起来更重要：该组件在无内容时会渲染为空 children 而不是卸载（因此条件插槽不会引起布局偏移），并且它会使用 `role="alert"`、`aria-live="assertive"` 和 `aria-atomic="true"` 向辅助技术播报状态。如果将错误对象传递给一个不存在的 prop，就会导致屏幕阅读器播报一个空警报 —— 本该提示失败的地方反而一片静默。

```tsx
<form>
  {form.formState.errors.root && (
    <FormAlert title="Couldn't sign in">
      {form.formState.errors.root.message}
    </FormAlert>
  )}
  <Field name="email" />
  <Field name="password" />
</form>
```

### 页面级错误（查询失败） {#page-level-error-query-failure}

```tsx
if (errorStatus(error) === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    title="Something broke"
    description={error.message}
    action={<Button onClick={() => refetch()}>Try again</Button>}
  />;
}
```

### Toast 提示（后台失败） {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

Toast 用于**后台事件**（自动保存失败、Webhook 出错）；页面级卡片用于主内容区域；内联提示框用于表单提交。

## 错误边界 {#error-boundaries}

用于同步渲染错误（在规范使用数据获取的情况下较为罕见）：

```tsx
import Button from '@mui/material/Button';
import { EmptyContent, ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) => (
    <EmptyContent
      title="Something broke"
      description={error.message}
      action={<Button onClick={resetErrorBoundary}>Reload section</Button>}
    />
  )}
  onError={(error, info) => recordRenderFailure(error, info)}
>
  <SuspectComponent />
</ErrorBoundary>
```

错误边界仅捕获**渲染期**错误 —— 异步失败会走标准的 `useQuery` `error` 流程。

## 全局错误处理 {#global-error-handling}

`NetronClient` 和 `HttpClient` 不提供 `.on('error', ...)` 监听器（而 `WebSocketClient` / `NetronReactClient` 也仅针对不带 RPC 上下文的套接字连接错误触发 `'error'`）。要在全局范围内跨所有调用观测 RPC 失败，请注册一个 `MiddlewareStage.ERROR` 处理器（或使用 `createAuthErrorMiddleware` 处理 401/403/429 错误）：

```typescript
import { MiddlewareStage, type MiddlewareFunction } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

const globalErrorObserver: MiddlewareFunction = async (ctx, next) => {
  if (errorStatus(ctx.error) === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
  } else if (ctx.error) {
    reportToSentry(ctx.error, { service: ctx.service, method: ctx.method });
  }
  await next();
};

client.use(globalErrorObserver, { name: 'global-errors', priority: 150 }, MiddlewareStage.ERROR);
```

请谨慎使用 —— 大多数错误应当在上下文更丰富的调用点进行处理。

## 上报至 Sentry {#reporting-to-sentry}

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  Sentry.withScope((scope) => {
    scope.setTag('rpc.service', ctx.service);
    scope.setTag('rpc.method',  ctx.method);
    scope.setContext('rpc',     { args: ctx.args });
    Sentry.captureException(ctx.error);   // populated in the error stage
  });
  await next();        // re-throw
};

// Register on the error stage:
client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

过滤噪声 —— 不要上报 `NOT_FOUND` 或 `UNAUTHORIZED`，它们并不是程序缺陷。

## 反模式 {#anti-patterns}

- **笼统捕获 `Error` 而不检查状态码/错误码。** 请使用 `errorStatus(e)`（或在二进制/对等传输上检查 `e instanceof TitanError`，在 `HttpClient` 上检查 `(e as HttpRefusalError).status`），以确保准确路由 401/403/404/422/503 等错误。
- **将所有错误都映射为“出错了”。** 这样用户无法获得可操作的信息；请检查 `code` 并相应路由处理。
- **对 `4xx` 进行重试。** 这无济于事，只会消耗用户的耐心。
- **在客户端记录完整的 `TitanError` 详情。** 服务端详情可能包含敏感信息；请仅记录 `code` 与 `message`。
- **抛出未注册的自定义错误类。** 线缆格式仅会保留接收方已知的错误类；对于应用级错误，请继承 `TitanError` 并确保通信双方导入相同的定义。
- **未为 `useQuery` 提供错误 UI。** 后端发生故障时用户会看到无限转圈的加载指示器；请务必处理 `isError`。

## 最佳实践 {#best-practices}

- **根据 `code` 而非 `message` 进行分支判断。** 错误消息面向人类阅读，而错误码才是稳定的。
- **将字段级错误显示在对应字段旁**；表单级错误显示在表单上方；瞬态/后台错误通过 Toast 展示。
- **只需接入一次 `sentryMiddleware`** 即可实现全局上报；让调用点各自处理 UI。
- **将重试与熔断器配合使用。** 为 `RetryManager` 配置 `circuitBreaker`，避免重试操作进一步放大受损后端的故障负载。
- **为幂等调用标记 `idempotent: true`。** 默认的链式重试仅针对幂等调用重试模糊失败（`429`、`5xx`、`408`、连接重置、超时）—— 从而保证变更操作的安全。
- **遇到 `TOO_MANY_REQUESTS` 时遵循 `Retry-After`** —— 链式 `RetryManager` 会自动读取该值；如果您自行编写重试循环，请手动处理。

## 另请参阅 {#see-also}

- [Titan / 错误目录](../../titan/modules/errors-catalog.mdx) — 完整的服务端错误参考
- [浏览器客户端 / 链式 HTTP 接口](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 链式重试与熔断
- [中间件 / 非中间件机制](./middleware.md#not-middleware) — 为何重试/缓存/熔断不是中间件
- [认证 / 401 处理](./auth.md#auto-refresh-flow)
