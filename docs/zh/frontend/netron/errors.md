---
sidebar_position: 9
id: "zh/frontend/netron/errors"
slug: "/zh/docs/frontend/netron/errors"
title: "错误处理"
description: "跨网络传输的类型化错误、重试分类与恢复模式。"
locale: "zh"
canonicalId: "frontend/netron/errors"
canonicalSha256: "ebaf3bbaf26bf607"
---

# 错误处理 {#error-handling}

远程调用失败会使用 `TitanError` 和稳定的数字 `code`。二进制 RPC 可以还原已注册的构造函数；而 HTTP 客户端不保证还原服务端原始的错误子类。请根据 `code` 进行分支判断，而不要依赖构造函数名称或错误消息。

## TitanError {#titanerror}

`TitanError` 和 `ErrorCode` 来自 `/errors` 子路径，而不是包根路径。包根路径导出的是传输层错误（`NetronError`、`ConnectionError`、`TimeoutError`……）——即客户端自身抛出的错误——而 `/errors` 携带服务端返回的错误类型，包括 `ErrorCode`、`Errors` 工厂以及 `toTitanError`。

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

完整的 `ErrorCode` 枚举与 HTTP 状态码一一对应——请参阅 [Titan / 错误目录](../../titan/modules/errors-catalog.mdx) 获取完整参考。

## HTTP 错误契约 {#http-error-contract}

Node 与浏览器端 HTTP 客户端共用 `netron-protocol` 中的解码器。对等端（peer）、连接及按请求提示（per-request-hint）路径均会保留数字错误码、十进制错误码字符串以及 `FORBIDDEN` 等共享符号错误码。应用专属的符号码保留在 `details.errorCode` 中；其数字分类则取自 HTTP 状态码。格式错误的错误码会回退到失败分类，绝不会产生 `NaN` 或成功状态码。`X-Request-Id`、`X-Correlation-Id`、`X-Trace-Id` 和 `X-Span-Id` 仍保留在错误对象上以便诊断，包括认证失败和限流失败的情况。

权限拒绝仍为 403；授权中心不可用（authority outage）仍为 503。这一区分既决定了展示给运维人员的提示消息，也决定了代理（agent）能够做出的决策。切勿重试被拒绝的变更操作，也不要将超时误解为操作已取消的证明。请求的截止时间（deadline）包含读取响应体的时间，而不仅仅是接收响应头；同一连接上一个请求超时并不会取消其他请求。

## 传输层错误 {#transport-level-errors}

并非来自服务端 `TitanError` 系统的错误：

| 类 | 触发时机 | 是否可恢复？ |
| ----- | ---- | :----------: |
| `NetworkError` | DNS 解析失败、连接被拒绝、浏览器离线 | ✓（通常可恢复） |
| `TimeoutError` | 请求超过 `timeout` 时限 | ⚠（有时可恢复） |
| `ConnectionError` | WS 升级失败；HTTP 证书无效 | ✗ |
| `TransportError` | 通用传输层失败 | ⚠ |

这些类与其他 Netron 错误类（`NetronError`、`ProtocolError`、`ServiceError`、`MethodNotFoundError`、`InvalidArgumentsError`、`SerializationError`）一同从包根路径导出。

> **不存在** `CircuitOpenError` 类。当流式 HTTP 接口的熔断器处于开启状态时，它会抛出一个带有 `code: ErrorCode.SERVICE_UNAVAILABLE`（消息为 `"Circuit breaker is open"`）的 `TitanError` ——请检查错误码，而不是错误类。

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

错误会落在 `error` 字段上：

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

对于变更操作（mutation）：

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

当服务端的 `@Validate({ input: schema })` 拒绝请求时，错误对象会携带字段级详细信息：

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

将这些错误映射到表单字段上：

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

该错误会像客户端校验错误一样显示在对应的 `<Field>` 下方——无需特殊的 UI 处理路径。

## 重试分类 {#retry-classification}

流式 HTTP 接口的重试机制（`RetryOptions`，通过 `.retry({ ... })` 配置）内置了一个默认的 `shouldRetry` 函数，用于区分“请求可证明从未到达服务端”的失败和“可能已被服务端处理”的*模糊（ambiguous）*失败。模糊失败**仅在您将调用标记为 `idempotent: true` 时才会重试**，从而确保变更操作绝不会被静默重复执行：

| 失败类型 | 默认是否重试？ | 原因 |
| ------- | :-----------------: | --- |
| 连接被拒绝 / DNS 失败 / 网络不可达 | ✓ | 请求可证明从未到达服务端 |
| `429 TOO_MANY_REQUESTS` | ✓ | 服务端未处理即拒绝；遵循 `Retry-After` |
| 连接重置 / 超时 | 仅当 `idempotent` 为真时 | 模糊状态——可能已被处理 |
| `5xx`（服务端错误）/ `408` | 仅当 `idempotent` 为真时 | 模糊状态 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | 仅当 `idempotent` 为真时 | 模糊状态 |
| 其他 `4xx`（`400`/`403`/`404`/`409`/`422`） | ✗ | 确定性的客户端错误——重试不会改变结果 |
| `TypeError` / `ReferenceError` | ✗ | 编程缺陷（Bug） |
| `401 UNAUTHORIZED` | 特殊处理 | 由认证错误中间件刷新令牌后重新调用一次（独立于重试机制） |

自定义的 `shouldRetry` 会完全覆盖该门控逻辑——由您全权掌控决策（函数签名为 `(error, attempt) => boolean | Promise<boolean>`）：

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

熔断器**不是**中间件——它驻留在配置了 `CircuitBreakerOptions` 的 `RetryManager`（即流式 HTTP 接口）中：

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

**每次尝试前**都会检查熔断器：当其处于开启状态时，调用会快速失败——`RetryManager` 直接抛出一个 `code: ErrorCode.SERVICE_UNAVAILABLE`（消息为 `"Circuit breaker is open"`）的 `TitanError`，而不会发起请求。经过 `cooldownTime` 后会执行一次探测请求；若成功则关闭熔断器。不存在 `CircuitOpenError` 类——请基于错误码进行匹配。

## 错误 UI 模式 {#error-ui-patterns}

### 内联表单错误（变更操作） {#inline-form-errors-mutations}

`FormAlert` 将错误消息作为 **children** 传入——不存在 `error` prop。这一区别比看起来更重要：该组件在空 children 时也会渲染（而非卸载），因此条件插槽不会引起布局抖动；同时它会通过 `role="alert"`、`aria-live="assertive"` 和 `aria-atomic="true"` 进行无障碍播报。将错误对象传递给一个不存在的 prop 会导致屏幕阅读器播报为空——本该提示失败的地方却一片静默。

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

Toast 用于**后台事件**（自动保存失败、Webhook 报错）；页面级卡片用于主要内容；内联告警用于表单提交。

## 错误边界 {#error-boundaries}

用于捕获同步渲染错误（在使用规范的数据获取方式时较少发生）：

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

错误边界仅捕获**渲染期**的错误——异步请求失败仍走标准的 `useQuery` `error` 流程。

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

请谨慎使用——绝大多数错误都应在上下文更丰富的调用点处理。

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

注意过滤噪声——不要上报 `NOT_FOUND` 或 `UNAUTHORIZED`，它们并非程序 Bug。

## 反模式 {#anti-patterns}

- **笼统地捕获 `Error`。** 会丢失类型标识；请始终检查 `instanceof TitanError`。
- **将所有错误一律映射为 "Something went wrong"。** 用户无法获得可操作的信息；请检查 `code` 并据此分支处理。
- **对 `4xx` 错误进行重试。** 毫无意义，只会耗尽用户的耐心。
- **在客户端记录完整的 `TitanError` 详情。** 服务端详情可能包含敏感信息；仅记录 `code` + `message`。
- **抛出未注册的自定义错误类。** 线上协议格式仅能还原接收方已知的类；对于应用专属错误，请继承 `TitanError` 并确保双方导入同一定义。
- **未给 `useQuery` 提供错误 UI。** 当后端失败时用户会看到无限加载动画；请始终处理 `isError`。

## 最佳实践 {#best-practices}

- **基于 `code` 而非 `message` 进行分支处理。** 消息面向人类阅读，而错误码才是稳定的。
- **将字段级错误展示在对应字段旁**；表单级错误置于表单上方；瞬态/后台错误使用 Toast 提示。
- **统一接入一次 `sentryMiddleware`** 实现全局上报；UI 展示交由各调用点自行处理。
- **将重试与熔断器配对使用。** 为 `RetryManager` 配置 `circuitBreaker`，防止重试加剧故障后端的负载。
- **为幂等调用标记 `idempotent: true`。** 默认的流式重试仅对幂等调用重试模糊失败（5xx / 连接重置 / 超时）——从而保障变更操作的安全。
- **在遇到 `TOO_MANY_REQUESTS` 时遵循 `Retry-After`** ——流式 `RetryManager` 会自动读取该请求头；如果您自行编写重试循环，也请手动处理。

## 延伸阅读 {#see-also}

- [Titan / 错误目录](../../titan/modules/errors-catalog.mdx) —— 完整的服务端错误参考
- [浏览器客户端 / 流式 HTTP 接口](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) —— 流式重试与熔断
- [中间件 / 非中间件能力](./middleware.md#not-middleware) —— 为何重试/缓存/熔断不是中间件
- [认证 / 401 处理](./auth.md#auto-refresh-flow)
