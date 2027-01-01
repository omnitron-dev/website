---
sidebar_position: 9
id: "zh/frontend/netron/errors"
slug: "/zh/docs/frontend/netron/errors"
title: "错误处理"
description: "跨网络传输的类型化错误、重试分类与恢复模式。"
locale: "zh"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7a62a57e6b259680"
---

# 错误处理 {#error-handling}

远程调用失败使用 `TitanError` 与稳定的数字 `code`。二进制 RPC 可以还原已注册的构造函数；而 HTTP 客户端不保证还原服务端原有的子类。请基于 `code` 进行分支判断，而非构造函数名称或错误消息。

## TitanError {#titanerror}

`TitanError` 和 `ErrorCode` 来自 `/errors` 子路径，而非包根路径。包根路径导出传输层错误（`NetronError`、`ConnectionError`、`TimeoutError` 等）——即由客户端自身抛出的错误；而 `/errors` 承载服务端返回的错误定义，包括 `ErrorCode`、`Errors` 工厂以及 `toTitanError`。

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return reauth();
    case ErrorCode.FORBIDDEN:         return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:  return showFieldErrors(e.details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:   return showTimeout();
    default:                          throw e;
  }
}
```

完整的 `ErrorCode` 枚举与 HTTP 状态码一一对应——请参阅[Titan / 错误目录](../../titan/modules/errors-catalog.mdx)获取完整参考。

## HTTP 错误契约 {#http-error-contract}

Node 和浏览器 HTTP 客户端共用 `netron-protocol` 中的解码器（`decodeHttpError`、`parseRetryAfterMs`、`retryDelayFloorMs`）。对等端、连接以及按请求提示（per-request-hint）路径均会保留数字错误码、十进制错误码字符串以及 `FORBIDDEN` 等共享符号错误码。应用专属的符号错误码保留在 `details.errorCode` 中，其数字分类则取自 HTTP 状态码。`TitanError.responseStatus` 将实际的 HTTP 传输状态与映射后的 `httpStatus` 分开记录（RPC 线缆信封中会省略该字段，以防 HTTP 503 载荷内的限流错误码伪装成执行前的 429 拒绝）。对于 HTTP `429` 和 `503` 响应，`decodeHttpError` 会通过 `parseRetryAfterMs` 解析 `Retry-After`，并将较长的时间窗口合并至 `details.retryAfter`；`retryDelayFloorMs(error)` 会计算合并后的毫秒级下限（遇到格式错误或负值时返回 `Infinity`，从而确保重试调用方绝不会调度立即触发的定时器），且 `TitanError.getRetryStrategy()` 会拒绝超过 `2_147_483_647` 毫秒的延迟。`HttpClient` 还导出 `HttpRefusalError`（来自 `@omnitron-dev/netron-browser` 与 `/client`），用于接收带可选 `retryAfterMs` 的非关联 HTTP `429`/`503` 网关拒绝响应（即不含 `id`/`data`/`result` 的 `{ success: false, error }`），同时严格拒绝混合 RPC 信封并抛出 `InvalidResponseError`。格式错误的错误码会回退到失败分类，绝不会产生 `NaN` 或成功状态码。错误对象上仍保留 `X-Request-Id`、`X-Correlation-Id`、`X-Trace-Id` 和 `X-Span-Id` 用于问题排查，包括鉴权失败和限流失败。

权限拒绝仍为 403；鉴权服务不可用仍为 503。这一区分既决定了展示给操作人员的提示信息，也决定了代理（agent）能够做出的决策。切勿重复执行已被拒绝的变更操作，也不要将超时误判为操作已取消的依据。请求截止时间包含读取响应体的过程，而不仅仅是接收响应头；同一连接上某个已超时的请求不会取消其他请求。

## 传输层错误 {#transport-level-errors}

并非来自服务端 `TitanError` 体系的错误：

| 类 | 触发时机 | 是否可恢复？ |
| -- | -------- | :----------: |
| `NetworkError` | DNS 解析失败、连接被拒绝、浏览器离线 | ✓（通常） |
| `TimeoutError` | 请求超出 `timeout` 时限 | ⚠（视情况而定） |
| `ConnectionError` | WS 升级失败；HTTP 证书无效 | ✗ |
| `TransportError` | 通用传输层失败 | ⚠ |

这些错误连同其他 Netron 错误类（`NetronError`、`ProtocolError`、`ServiceError`、`MethodNotFoundError`、`InvalidArgumentsError`、`SerializationError`）一并从包根路径导出。

> **不存在** `CircuitOpenError` 类。当流式 HTTP 接口的熔断器处于开启状态时，会抛出 `code: ErrorCode.SERVICE_UNAVAILABLE`（消息为 `"Circuit breaker is open"`）的 `TitanError`——请检查错误码，而非错误类。

```typescript
import { NetworkError, TimeoutError, ConnectionError }
  from '@omnitron-dev/netron-browser';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById(id);
} catch (e) {
  if (e instanceof NetworkError) {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError) {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface):
  if (e instanceof TitanError && e.code === ErrorCode.SERVICE_UNAVAILABLE) {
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
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

对于变更操作：

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    if (error instanceof TitanError && error.code === ErrorCode.VALIDATION_ERROR) {
      for (const fieldErr of error.details?.errors ?? []) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## 服务端校验错误 {#server-side-validation-errors}

当服务端的 `@Validate({ input: schema })` 校验拒绝时，错误对象会携带字段级详细信息：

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

将其映射至表单字段：

```tsx
catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

错误信息会像客户端校验错误一样直接显示在对应的 `<Field>` 下方——无需特殊的 UI 处理路径。

## 重试分类 {#retry-classification}

流式 HTTP 接口的重试配置（`RetryOptions`，通过 `.retry({ ... })` 传入）内置了默认的 `shouldRetry` 策略，根据“请求可证明从未到达服务端”还是“可能已被处理的*状态不明确*失败”对故障进行分类。对于状态不明确的失败，**仅当您将调用标记为 `idempotent: true` 时才会重试**，从而确保变更操作绝不会被静默重复执行：

| 失败类型 | 默认是否重试？ | 原因 |
| -------- | :------------: | ---- |
| 连接被拒绝 / DNS 失败 / 不可达 | ✓ | 请求可证明从未到达服务端 |
| `429 TOO_MANY_REQUESTS` | 仅当 `idempotent` 为 `true` 时 | 处理器或调用后钩子可能在提交写入后返回 `429`；遵循 `Retry-After`（`retryDelayFloorMs`） |
| 连接重置 / 超时 | 仅当 `idempotent` 为 `true` 时 | 状态不明确——请求可能已被处理 |
| `5xx`（服务端）/ `408` | 仅当 `idempotent` 为 `true` 时 | 状态不明确 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | 仅当 `idempotent` 为 `true` 时 | 状态不明确 |
| 其他 `4xx`（`400`/`403`/`404`/`409`/`422`） | ✗ | 确定性的客户端错误——重试不会改变结果 |
| `TypeError` / `ReferenceError` | ✗ | 编程错误 |
| `401 UNAUTHORIZED` | 特殊处理 | 鉴权错误中间件会刷新令牌并重新调用一次（独立于重试机制之外） |

在进行重试分类时，传输层的 `responseStatus`（若存在）优先级高于解码后的错误码；任何超过 `maxDelay` 或 `2_147_483_647` 毫秒的 `Retry-After` 延迟都会立即拒绝，而不会无限期等待。

自定义 `shouldRetry` 会完全覆盖上述判定门控——由您自行决定是否重试（函数签名为 `(error, attempt) => boolean | Promise<boolean>`）：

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

熔断器**并非**中间件——它位于配置了 `CircuitBreakerOptions` 的 `RetryManager`（流式 HTTP 接口）上：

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

每次请求尝试**之前都会检查**熔断器状态：当熔断器处于开启状态时，调用会快速失败——`RetryManager` 不会发出请求，而是直接抛出 `code: ErrorCode.SERVICE_UNAVAILABLE`（消息为 `"Circuit breaker is open"`）的 `TitanError`。经过 `cooldownTime` 后会执行一次探测请求；若探测成功，则关闭熔断器。不存在 `CircuitOpenError` 类——请基于错误码进行匹配。

## 错误 UI 模式 {#error-ui-patterns}

### 内联表单错误（变更操作） {#inline-form-errors-mutations}

`FormAlert` 接收错误消息作为 **children**——它没有 `error` prop。这一差异比看上去更重要：该组件在无内容时会以空 children 的形式保留渲染而非卸载（因此条件槽位不会引起布局偏移），并通过 `role="alert"`、`aria-live="assertive"` 和 `aria-atomic="true"` 触发无障碍播报。如果将错误对象传给不存在的 prop，就会导致屏幕阅读器将其播报为空的提示框——本该提示失败之处却一片沉寂。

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
if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    illustration="error-404"
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    illustration="error-500"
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
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Toast 提示适用于**后台事件**（自动保存失败、Webhook 出错）；页面级错误卡片适用于主内容区域；内联提示适用于表单提交。

## 错误边界 {#error-boundaries}

用于捕获同步渲染错误（采用规范的数据获取方式时较少出现）：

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

错误边界仅捕获**渲染阶段**的错误——异步失败会走标准的 `useQuery` `error` 流程。

## 全局错误处理 {#global-error-handling}

```typescript
client.on('error', (error, ctx) => {
  if (error instanceof TitanError && error.code === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
    return;
  }
  reportToSentry(error, { service: ctx.service, method: ctx.method });
});
```

请谨慎使用——大多数错误应在上下文更丰富的调用点就地处理。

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

过滤噪声——不要上报 `NOT_FOUND` 或 `UNAUTHORIZED`，它们并非程序缺陷。

## 反模式 {#anti-patterns}

- **通用地捕获 `Error`。** 会丢失类型化标识；请始终检查 `instanceof TitanError`。
- **将所有错误都映射为“出错了”。** 用户无法获得可操作的有效信息；请检查 `code` 并据此分流处理。
- **对 `4xx` 错误进行重试。** 毫无意义，只会耗尽用户的耐心。
- **在客户端记录完整的 `TitanError` 详情。** 服务端详情可能包含敏感信息；请仅记录 `code` + `message`。
- **抛出未注册的自定义错误类。** 线缆传输格式只能保留接收端已知的类；对于应用专属错误，请继承 `TitanError` 并确保通信双方导入同一份定义。
- **未为 `useQuery` 提供错误 UI。** 后端失败时用户将面对无限旋转的加载指示器；请始终处理 `isError` 状态。

## 最佳实践 {#best-practices}

- **基于 `code` 分支，而非 `message`。** 错误消息面向人类阅读，而错误码才是稳定契约。
- **字段级错误展示在对应字段旁**；表单级错误展示在表单上方；瞬态/后台错误通过 Toast 提示。
- **统一接入一次 `sentryMiddleware`** 用于全局错误上报；将 UI 展示留给具体调用点处理。
- **将重试与熔断器搭配使用。** 为 `RetryManager` 配置 `circuitBreaker`，避免重试对已出现故障的后端放大失败负载。
- **为幂等调用标记 `idempotent: true`。** 默认的流式重试仅对幂等调用重试状态不明确的失败（`429`、`5xx`、`408`、连接重置、超时）——从而保障变更操作的安全性。
- **在 `TOO_MANY_REQUESTS` 时遵循 `Retry-After`** —— 流式 `RetryManager` 会自动读取该响应头；如果您自行编写重试循环，请务必手动处理。

## 另请参阅 {#see-also}

- [Titan / 错误目录](../../titan/modules/errors-catalog.mdx) — 完整的服务端错误参考
- [浏览器客户端 / 流式 HTTP 接口](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流式重试与熔断
- [中间件 / 非中间件机制](./middleware.md#not-middleware) — 为何重试、缓存与熔断不属于中间件
- [鉴权 / 401 处理](./auth.md#auto-refresh-flow)
