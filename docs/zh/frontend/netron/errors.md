---
sidebar_position: 9
id: "zh/frontend/netron/errors"
slug: "/zh/docs/frontend/netron/errors"
title: "错误处理"
description: "跨网络传输的类型化错误、重试分类与恢复模式。"
locale: "zh"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7906363a7db07ca6"
---

# 错误处理 {#error-handling}

默认的浏览器 `HttpClient` 与二进制/对等（peer）传输之间的远程错误形态有所不同：

- **默认 `HttpClient`**（`createClient({ transport: 'http' })`、`NetronReactClient({ transport: 'http' })`、HTTP `MultiBackendClient`）在服务端拒绝请求时会抛出符合 `HttpRefusalError` 接口（`{ status?, code?, details?, retryAfterMs? }`，仅作为**类型**导出，而非运行时类）的普通 `Error`，其中 `code` 为字符串（例如 HTTP 状态码字符串 `'404'` 或业务 `details.errorCode`）。超时和 fetch 失败会抛出带有 `code: 'TIMEOUT'` 或 `code: 'NETWORK_ERROR'` 的普通 `Error`。
- **二进制 `WebSocketClient`** 以及更底层的 **`HttpRemotePeer` / `HttpConnection`** 会重建 `TitanError` 实例（携带数字型 `ErrorCode`），并抛出 `NetworkError` / `TimeoutError`。

在 HTTP 客户端上，应基于 HTTP 状态码分支处理（使用 `@omnitron-dev/netron-browser/middleware` 中的 `errorStatus(e)`）或检查 `code`，而不要假设错误是 `instanceof TitanError`。

## TitanError 与 `errorStatus` {#titanerror}

`TitanError` 和 `ErrorCode` 来自 `/errors` 子路径，而不是包根路径。包根路径导出的是 `WebSocketClient` 和 `HttpRemotePeer` 使用的传输层错误（`NetronError`、`ConnectionError`、`TimeoutError` 等），而 `/errors` 导出 `TitanError`、`ErrorCode`、`Errors` 工厂以及 `toTitanError`。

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

完整的 `ErrorCode` 枚举与 HTTP 状态码一一对应——完整参考请参阅
[Titan / 错误目录](../../titan/modules/errors-catalog.mdx)。

## HTTP 错误契约 {#http-error-contract}

Node 和浏览器 HTTP 客户端共享 `netron-protocol` 中的解码器（`decodeHttpError`、`parseRetryAfterMs`、`retryDelayFloorMs`）。对等端（peer）、连接及每请求提示（per-request-hint）路径会保留数字错误码、十进制错误码字符串以及 `FORBIDDEN` 等共享符号码。应用特定的符号码保留在 `details.errorCode` 中；其数字类别来自 HTTP 状态码。`TitanError.responseStatus` 独立于映射后的 `httpStatus` 记录实际的 HTTP 传输状态码（该字段不会出现在 RPC 传输信封中，因此 HTTP 503 载荷中的限流错误码不会伪装成执行前的 429 拒绝）。在 HTTP `429` 和 `503` 响应上，`decodeHttpError` 会通过 `parseRetryAfterMs` 解析 `Retry-After` 并将较长的等待窗口合并到 `details.retryAfter`；`retryDelayFloorMs(error)` 会计算合并后的毫秒级下限（对于格式错误或负值返回 `Infinity`，从而确保重试调用方绝不会调度立即触发的定时器），且 `TitanError.getRetryStrategy()` 会拒绝超过 `2_147_483_647` 毫秒的延迟。`HttpClient` 还导出 `HttpRefusalError` TypeScript 接口（来自 `@omnitron-dev/netron-browser` 和 `/client`），用于表示普通 `Error` 拒绝，包括不带关联信息的 HTTP `429`/`503` 网关拒绝（不含 `id`/`data`/`result` 的 `{ success: false, error }`）及可选的 `retryAfterMs`，同时严格拒绝混合 RPC 信封并抛出 `InvalidResponseError`。
格式错误的错误码会回退到失败类别，绝不会产生 `NaN` 或成功状态码。
`X-Request-Id`、`X-Correlation-Id`、`X-Trace-Id` 和 `X-Span-Id` 仍保留在错误对象上以供诊断，包括身份认证失败和限流失败。

权限拒绝仍为 403；授权中心中断仍为 503。这一区分既决定了向运维人员展示的信息，也决定了智能体（agent）可以做出的决策。
切勿重复执行被拒绝的变更操作，也不要将超时误判为操作已取消的依据。
请求截止时间不仅包含接收响应头，还包含读取响应体；同一个连接上的某一个超时请求不会取消该连接上的其他请求。

## 传输层错误 {#transport-level-errors}

并非来自服务端 `TitanError` 系统的错误：

| 类 | 触发时机 | 是否可恢复？ |
| ----- | ---- | :----------: |
| `NetworkError` | DNS 解析失败、连接被拒绝、浏览器离线 | ✓（通常可恢复） |
| `TimeoutError` | 请求超过 `timeout` | ⚠（有时可恢复） |
| `ConnectionError` | WebSocket 升级失败；HTTP 证书无效 | ✗ |
| `TransportError` | 通用传输层故障 | ⚠ |

这些错误类与其他 Netron 错误类（`NetronError`、`ProtocolError`、`ServiceError`、`MethodNotFoundError`、`InvalidArgumentsError`、`SerializationError`）一同从包根路径导出。

> **不存在** `CircuitOpenError` 类。当流式（fluent）HTTP 接口的熔断器处于打开状态时，它会抛出一个带有 `code: ErrorCode.SERVICE_UNAVAILABLE`（消息为 `"Circuit breaker is open"`）的 `TitanError`——请检查错误码，而非检查错误类。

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

错误会落在 `error` 属性上：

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

## 服务端验证错误 {#server-side-validation-errors}

当包装在 `ValidationMiddleware` 中的服务抛出 `ValidationError`（`422`）并拒绝请求时，错误会在 `details.errors` 下携带字段级详细信息（请注意，未搭配 `ValidationMiddleware` 时，Netron 内置的 `@Contract` 输入验证会返回带有精简消息的 `400 INVALID_ARGUMENT`——请参阅
[Titan / 数据验证](../../titan/validation/overview.md)）：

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

错误会直接显示在对应的 `<Field>` 下方，与客户端验证错误完全一致——无需额外的 UI 处理路径。

## 重试分类 {#retry-classification}

流式 HTTP 接口的重试机制（`RetryOptions`，通过 `.retry({ ... })` 配置）内置了默认的 `shouldRetry` 函数，会根据请求“确定从未到达服务端”与“可能已被处理”的*歧义性*失败来对故障进行分类。歧义性失败**仅在你将调用标记为 `idempotent: true` 时才会重试**，从而确保变更操作绝不会被静默重复执行：

| 故障类型 | 默认是否重试？ | 原因 |
| ------- | :-----------------: | --- |
| 连接被拒绝 / DNS 失败 / 不可达 | ✓ | 请求确定从未到达服务端 |
| `429 TOO_MANY_REQUESTS` | 仅当 `idempotent` 为真时 | 处理器或调用后钩子可能在提交写入后才返回 `429`；遵循 `Retry-After`（`retryDelayFloorMs`） |
| 连接重置 / 超时 | 仅当 `idempotent` 为真时 | 存在歧义——请求可能已被处理 |
| `5xx`（服务端错误）/ `408` | 仅当 `idempotent` 为真时 | 存在歧义 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | 仅当 `idempotent` 为真时 | 存在歧义 |
| 其他 `4xx`（`400`/`403`/`404`/`409`/`422`） | ✗ | 确定性的客户端错误——重试不会改变结果 |
| `TypeError` / `ReferenceError` | ✗ | 编程缺陷 |
| `401 UNAUTHORIZED` | 特殊处理 | 认证错误中间件会刷新令牌并重新调用一次（独立于重试机制） |

当存在传输层 `responseStatus` 时，在分类重试时会优先于解码后的错误码；任何超过 `maxDelay` 或 `2_147_483_647` 毫秒的 `Retry-After` 延迟都会立即拒绝，而不会无限等待。

自定义的 `shouldRetry` 会完全覆盖上述判定门控——由你自行掌控重试决策（函数签名为 `(error, attempt) => boolean | Promise<boolean>`）：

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
  .findById(id);
```

## 熔断器集成 {#circuit-breaker-integration}

熔断器**并非**中间件——它驻留在配置了 `CircuitBreakerOptions` 的 `RetryManager`（流式 HTTP 接口）上：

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
await users.retry({ attempts: 3 }).findById(id);
```

熔断器会在 **`execute()` 开始之前**被检查（进行中的重试会检查 `circuitRevision`，以检测是否有其他调用触发了熔断）：当熔断器处于打开（open）状态时，调用会快速失败——`RetryManager` 会直接抛出带有 `code: ErrorCode.SERVICE_UNAVAILABLE`（消息为 `"Circuit breaker is open"`）的 `TitanError`，而不会尝试发起请求。经过 `cooldownTime` 后，熔断器进入 `half-open` 状态，并在连续 `successThreshold` 次探测成功（默认为 `3`）后关闭。不存在 `CircuitOpenError` 类——请基于错误码进行匹配。

## 错误 UI 模式 {#error-ui-patterns}

### 内联表单错误（变更操作） {#inline-form-errors-mutations}

`FormAlert` 将错误消息作为 **children** 传入——不存在 `error` prop。这一区别比表面上看起来更重要：该组件在空 children 时仍会渲染而不会卸载（因此条件占位不会引起布局抖动），同时通过 `role="alert"`、`aria-live="assertive"` 和 `aria-atomic="true"` 进行无障碍播报。将错误对象传给一个不存在的 prop 会导致屏幕阅读器将其播报为空——本应提示失败的地方却一片静默。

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

Toast 用于**后台事件**（自动保存失败、Webhook 报错）；页面级卡片用于主要内容；内联提示用于表单提交。

## 错误边界 {#error-boundaries}

用于捕获同步渲染错误（在合理管理数据获取的情况下较少发生）：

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

错误边界仅捕获**渲染期间**的错误——异步失败会走标准的 `useQuery` `error` 流程。

## 全局错误处理 {#global-error-handling}

`NetronClient` 和 `HttpClient` 不提供 `.on('error', ...)` 监听器（而 `WebSocketClient` / `NetronReactClient` 仅在发生不带 RPC 上下文的套接字连接错误时触发 `'error'` 事件）。若要在所有调用中全局观测 RPC 失败，请注册一个 `MiddlewareStage.ERROR` 处理器（或针对 401/403/429 处理使用 `createAuthErrorMiddleware`）：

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

请谨慎使用——大多数错误应在上下文更丰富的调用点进行处理。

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

过滤噪音——不要上报 `NOT_FOUND` 或 `UNAUTHORIZED`，它们并非程序缺陷。

## 反模式 {#anti-patterns}

- **笼统捕获 `Error` 而不检查状态码/错误码。** 应使用 `errorStatus(e)`（或在二进制/对等传输上检查 `e instanceof TitanError`，在 `HttpClient` 上检查 `(e as HttpRefusalError).status`），以便准确路由 401/403/404/422/503 错误。
- **将所有错误一律映射为“出错了（Something went wrong）”。** 这会让用户得不到任何可操作的信息；应检查 `code` 并相应处理。
- **对 `4xx` 错误进行重试。** 这毫无作用，只会迅速耗尽用户的耐心。
- **在客户端记录完整的 `TitanError` 详情。** 服务端详情可能包含敏感信息；仅记录 `code` 和 `message` 即可。
- **抛出未注册的自定义错误类。** 线缆格式仅保留接收方已知的类；对于应用特定的错误，请继承 `TitanError` 并确保两端导入相同的定义。
- **未为 `useQuery` 提供错误 UI。** 后端失败时用户会一直看到加载旋转图标；务必处理 `isError`。

## 最佳实践 {#best-practices}

- **基于 `code` 分支判断，而不是 `message`。** 错误消息面向人类阅读；错误码才是稳定契约。
- **在字段旁展示字段级错误**；在表单上方展示表单级错误；在 Toast 中展示瞬态/后台错误。
- **一次性配置好 `sentryMiddleware`** 用于全局上报；让具体调用点负责 UI 呈现。
- **将重试与熔断器搭配使用。** 为 `RetryManager` 配置 `circuitBreaker`，避免重试加剧故障后端的负载。
- **为幂等调用标记 `idempotent: true`。** 默认的流式重试仅对幂等调用重试歧义性失败（`429`、`5xx`、`408`、连接重置、超时）——从而保障变更操作的安全。
- **在 `TOO_MANY_REQUESTS` 时遵循 `Retry-After`**——流式 `RetryManager` 会自动读取该字段；如果你自行编写重试循环，请务必手动处理。

## 另请参阅 {#see-also}

- [Titan / 错误目录](../../titan/modules/errors-catalog.mdx) — 完整的服务端错误参考
- [浏览器客户端 / 流式 HTTP 接口](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流式重试与熔断机制
- [中间件 / 非中间件机制](./middleware.md#not-middleware) — 为何重试/缓存/熔断不是中间件
- [身份认证 / 401 处理](./auth.md#auto-refresh-flow)
