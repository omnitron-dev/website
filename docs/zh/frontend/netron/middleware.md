---
sidebar_position: 5
id: "zh/frontend/netron/middleware"
slug: "/zh/docs/frontend/netron/middleware"
title: "中间件"
description: "三阶段中间件管线、内置中间件与自定义中间件。"
locale: "zh"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "01f93642297bb9e7"
---

# 中间件 {#middleware}

中间件管线会在每次 RPC 调用前后运行——用于处理鉴权、日志记录、计时、错误转换、CSRF 以及自定义钩子。管线分为三个阶段，并在每个阶段内按优先级排序执行。

`@omnitron-dev/netron-browser` 中的中间件是**返回 `MiddlewareFunction` 的工厂函数**——不存在中间件类。你需要将它们注册到 `HttpClient` 或 `WebSocketClient` 上（而不是注册到 `NetronClient` 上——请参阅[注册中间件](#registering-middleware)）。

## 三阶段管线 {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| 阶段 | 常量 | 执行时机 | 典型用途 |
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | 传输调用之前 | 附加鉴权请求头、附加 CSRF 令牌、开始计时 |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | 传输调用成功之后 | 记录/度量响应、读取响应头 |
| `error` | `MiddlewareStage.ERROR` | 传输抛出异常之后 | 刷新令牌并重试（鉴权）、错误转换 |

在同一阶段内，`priority` 越低越先执行（默认为 `100`）。`HttpClient` 和 `WebSocketClient` 会将 `PRE_REQUEST`、传输调用、`POST_RESPONSE` 和 `ERROR` 作为**相互独立**的管线阶段依次执行——`PRE_REQUEST` 中间件不会用 `try { await next(); } catch` 包裹网络请求，而在 `ERROR` 阶段中 `ctx.error` 已被填充，同时 `next()` 不会抛出异常（`ERROR` 中间件内部抛出的异常会被 `HttpClient` 捕获，以保留原始传输错误）。在 HTTP 传输上，当 `auth:revision` 会话未发生变更，**并且**服务端返回了显式的 RPC 前 Titan 401 信封（不包含 `id`、`success` 或 `data`）或调用被标记为 `idempotent: true` 时，发出鉴权重试信号的 `ERROR` 阶段中间件最多会触发**一次**请求重新发送。空的 HTTP 401 响应或 RPC 失败要求设置 `idempotent: true`，且 `POST_RESPONSE` 中间件中抛出的错误永远不会重放已成功的 RPC（请参阅 [`createAuthErrorMiddleware`](#createautherrormiddleware)）。

> 重试、缓存和熔断在本包中**不是**中间件——请参阅[非中间件功能](#not-middleware)。

## 中间件形态 {#middleware-shape}

中间件是一个普通函数：`(ctx, next) => …`。调用 `await next()` 以执行链路中的其余部分。

```typescript
import type {
  MiddlewareFunction,
  ClientMiddlewareContext,
} from '@omnitron-dev/netron-browser';

// type MiddlewareFunction =
//   (ctx: ClientMiddlewareContext, next: () => Promise<void>)
//     => Promise<void> | void;

const myMiddleware: MiddlewareFunction = async (ctx, next) => {
  // ...before
  await next();
  // ...after
};
```

上下文（`ClientMiddlewareContext`）：

```typescript
interface ClientMiddlewareContext {
  service: string;
  method: string;
  args: any[];

  request?: {
    headers?: Record<string, string>;
    timeout?: number;
    metadata?: Record<string, any>;
    credentials?: RequestCredentials; // cookie/hybrid mode → 'include'
  };

  response?: {
    data?: any;
    headers?: Record<string, string>;
    metadata?: Record<string, any>;
  };

  error?: Error;                       // populated in the error stage

  timing: {
    start: number;
    end?: number;
    middlewareTimes: Map<string, number>;
  };

  metadata: Map<string, any>;          // shared state across middleware
  skipRemaining?: boolean;             // set to short-circuit the chain
  transport: 'http' | 'websocket';
}
```

传递给 `client.use(mw, config?, stage?)` 的单中间件配置类型为 `Partial<MiddlewareConfig>`（包括 `name` 在内的每个字段都是可选的）：

```typescript
interface MiddlewareConfig {
  name: string;                                       // for metrics/debug
  priority?: number;                                  // default 100; lower runs first
  condition?: (ctx: ClientMiddlewareContext) => boolean;
  onError?: (error: Error, ctx: ClientMiddlewareContext) => void;
  services?: string[] | RegExp;                       // restrict to services
  methods?: string[] | RegExp;                        // restrict to methods
}
```

## 注册中间件 {#registering-middleware}

`client.use(middleware, config?, stage?)` 用于注册一个中间件并返回 `this`（支持链式调用）。该方法在 `HttpClient` 和 `WebSocketClient` 上可用。`stage` 默认为 `MiddlewareStage.PRE_REQUEST`。

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser/client';
import {
  createAuthMiddleware,
  createLoggingMiddleware,
  StorageTokenProvider,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const client = new HttpClient({ url: 'https://api.example.com' });

client
  .use(createAuthMiddleware({
    tokenProvider: new StorageTokenProvider(localStorage, 'token'),
  }))
  .use(createLoggingMiddleware({ logRequestPayload: true }));
```

或者预先构建好管线再传入。`middleware` 选项是一个**单个** `IMiddlewareManager`（即 `MiddlewarePipeline` 实例）——**而非数组**：

```typescript
import {
  MiddlewarePipeline,
  createLoggingMiddleware,
  createTimingMiddleware,
} from '@omnitron-dev/netron-browser';

const pipeline = new MiddlewarePipeline();
pipeline.use(createLoggingMiddleware());
pipeline.use(createTimingMiddleware());

const client = new HttpClient({
  url: 'https://api.example.com',
  middleware: pipeline,
});
```

**`createClient()` / `NetronClient` 没有 middleware 选项。**高层级的 `createClient()` / `NetronClient` API **不**暴露 `middleware` 选项。要注册中间件，请直接构造 `HttpClient` 或 `WebSocketClient` 并使用 `.use(...)`（或上文提到的 `middleware` 管线选项）。

## 内置中间件 {#built-in-middleware}

大多数工厂函数都可以从包根路径（`@omnitron-dev/netron-browser`）导入。两个鉴权**错误**辅助函数仅存在于 `/middleware` 子路径中——下文已行内注明。

### `createAuthMiddleware` {#createauthmiddleware}

在 **pre-request** 阶段将鉴权令牌附加到传出请求上。`tokenProvider` 为必填项，其余均为可选项。可以为 T#176 Cookie 模式提供 `transport` 策略（bearer / cookie / hybrid）；如果省略，则会根据旧版 `headerName` / `tokenPrefix` 选项合成一个 bearer 传输策略。

```typescript
import {
  createAuthMiddleware,
  StorageTokenProvider,
  SimpleTokenProvider,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({
  tokenProvider: new StorageTokenProvider(localStorage, 'access_token'),
  // headerName:  'Authorization',  // default
  // tokenPrefix: 'Bearer ',        // default
  skipServices: ['public'],
  skipMethods:  ['auth@1.0.0.signin'],
}));
```

| 选项 | 默认值 | 说明 |
| ------ | ------- | ----- |
| `tokenProvider` | — | **必填。** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer（自动合成） | `IClientTokenTransport` 策略；cookie/hybrid 模式会设置 `credentials: 'include'` |
| `headerName` | `'Authorization'` | 仅用于旧版 bearer 模式；指定 `transport` 时忽略 |
| `tokenPrefix` | `'Bearer '` | 仅用于旧版 bearer 模式；指定 `transport` 时忽略 |
| `skipServices` | `[]` | 要跳过的服务名称列表 |
| `skipMethods` | `[]` | 要跳过的 `service.method` 组合列表 |

令牌提供器辅助工具：

- `SimpleTokenProvider(token | () => string | null)` —— 包装静态字符串或 getter 函数。
- `StorageTokenProvider(storage, key)` —— 从 `localStorage` / `sessionStorage` 中读取。

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> 请从 **`/middleware` 子路径**导入 —— `@omnitron-dev/netron-browser/middleware`。这两个辅助函数不会从包根路径重新导出。

一个用于处理鉴权失败的 **error** 阶段中间件：在收到 401 时，它会在 `refreshToken()` 前后分别校验 `auth:revision` 是否仍然与 `authClient.getSessionRevision()` 一致（从而确保来自早期会话的过期 401 永远不会清除新会话或在新会话中触发重试），并发出重试信号。仅当失败表现为显式的 RPC 前 Titan 401 信封或调用带有 `idempotent: true` 时，HTTP 传输才会重新发送一次（空 HTTP 401 响应和 RPC 错误均要求 `idempotent: true`，且 `POST_RESPONSE` 失败永远不会重放已提交的调用）。403 会调用 `onAccessDenied`，429 会调用 `onRateLimited`（读取以秒为单位的 `error.details?.retryAfter` 或 `ctx.response?.headers?.['retry-after']`，默认为 `60` 秒；它不会在 `503` 时触发，也不会读取 `error.retryAfterMs`）。请将其注册在 `ERROR` 阶段。

```typescript
import { AuthenticationClient } from '@omnitron-dev/netron-browser';
import {
  createAuthErrorMiddleware,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser/middleware';

const authClient = new AuthenticationClient({ autoRefresh: true });

client.use(
  createAuthErrorMiddleware({
    authClient,
    onSessionExpired: () => { window.location.href = '/login'; },
    onAccessDenied:   (details) => showNotification(details),
    onRateLimited:    (retryAfter) => warn(`Retry after ${retryAfter}s`),
    maxRetries: 1,
  }),
  { name: 'auth-error-handler', priority: 10 },
  MiddlewareStage.ERROR,
);
```

| 选项 | 默认值 | 说明 |
| ------ | ------- | ----- |
| `authClient` | — | **必填。** 用于刷新令牌的 `AuthenticationClient` |
| `onSessionExpired` | — | 在 401 且刷新失败时调用 |
| `onAccessDenied` | — | 在 403 时调用，参数为 `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | 在 429 时调用，参数为 `retryAfter`（秒） |
| `maxRetries` | `1` | 最大刷新并重试次数 |
| `retryStatusCodes` | `[401]` | 触发刷新与重试的状态码列表 |
| `emitEvents` | `true` | 在鉴权客户端上触发事件 |

同时还提供了一个简写形式：

```typescript
import { createSimpleAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

client.use(
  createSimpleAuthErrorMiddleware(authClient, {
    onSessionExpired: () => { window.location.href = '/login'; },
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

`/middleware` 子路径还导出了分类辅助函数 `errorStatus(error)`（它会优先检查 `TitanError.responseStatus`，然后再检查映射后的 `httpStatus`）、`isAuthError(error)` 和 `isRateLimitError(error)`（`errorStatus` 和 `isAuthError` 也会从 `@omnitron-dev/prism/netron` 重新导出），以及在 `emitEvents: true` 时触发的 `AuthErrorEvents` 事件名称常量。

### `createLoggingMiddleware` {#createloggingmiddleware}

根据其注册的阶段记录请求元数据、响应或错误。由于 `PRE_REQUEST`、传输分发、`POST_RESPONSE` 和 `ERROR` 作为相互独立的管线阶段执行，将其注册在 `PRE_REQUEST` 会在发送前记录日志（且不会涵盖传输耗时）；请按需分别注册处理器，或将其传入 `POST_RESPONSE` / `ERROR` 阶段。

```typescript
import {
  createLoggingMiddleware,
  ConsoleLogger,
} from '@omnitron-dev/netron-browser';

client.use(createLoggingMiddleware({
  logger: new ConsoleLogger('[netron]'),
  logRequestPayload:  true,
  logResponsePayload: false,
}));
```

| 选项 | 默认值 | 说明 |
| ------ | ------- | ----- |
| `logger` | `new ConsoleLogger()` | 任意 `Logger`（`debug`/`info`/`warn`/`error`） |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | 包含 `ctx.args` —— 生产环境中请避免开启 |
| `logResponsePayload` | `false` | 包含 `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | 跳过列表 |

同时导出的还有：`Logger` 接口、`ConsoleLogger` 类以及 `LogLevel` 类型。

### `createTimingMiddleware` {#createtimingmiddleware}

通过 `performance` API 度量中间件阶段的执行耗时、记录到收集器中，并可标记慢请求。由于传输执行发生在 `PRE_REQUEST` 和 `POST_RESPONSE` 阶段之间，而非位于 `PRE_REQUEST` 的 `next()` 内部，因此在测量端到端传输延迟时，请在 `POST_RESPONSE` 处理器中使用 `ctx.timing.start`。

```typescript
import {
  createTimingMiddleware,
  InMemoryMetricsCollector,
} from '@omnitron-dev/netron-browser';

const collector = new InMemoryMetricsCollector(1000);

client.use(createTimingMiddleware({
  collector,
  slowThreshold: 1000,
  onSlowRequest: (m) => console.warn('slow', m.service, m.method, m.duration),
  onMeasure:     (m) => analytics.record(m),
}));

collector.getAverageDuration('users', 'findById');
collector.getSlowestCalls(10);
```

| 选项 | 默认值 | 说明 |
| ------ | ------- | ----- |
| `collector` | — | `MetricsCollector`；包内提供了 `InMemoryMetricsCollector` |
| `onMeasure` | — | 每次调用时触发 `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | 触发慢调用回调的毫秒阈值 |
| `onSlowRequest` | console.warn | 当 `duration > slowThreshold` 时调用 |
| `skipServices` / `skipMethods` | `[]` | 跳过列表 |

同时导出的还有：`MetricsCollector` / `PerformanceMetrics` 类型和 `InMemoryMetricsCollector`（从包根路径导出）。如需监听所发出的 `performance.measure` 条目，还可以使用 `createPerformanceObserver(cb)`，它仅从 `/middleware` 子路径（`@omnitron-dev/netron-browser/middleware`）导出，而不会从包根路径导出。

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

一个包装器风格的辅助函数，用于在 `try { return await next(); } catch (error)` 中将抛出的错误规范化为统一的 `NormalizedError` 结构，并（可选地）将错误码映射为面向用户的提示消息。

:::warning{title="仅适用于包装器风格的管线"}
`createErrorTransformMiddleware` 捕获由 `next()` 抛出的错误，而**不会**读取 `ctx.error`。由于 `HttpClient` 和 `WebSocketClient` 会将 `MiddlewareStage.ERROR` 作为独立阶段运行且此时 `ctx.error` 已被填充（同时会丢弃 `ERROR` 处理器抛出的错误并重新抛出原始传输错误），因此在 `HttpClient` 或 `WebSocketClient` 上注册 `createErrorTransformMiddleware` 不会产生任何效果。在这些客户端上，请编写一个直接读取 `ctx.error` 的 `MiddlewareStage.ERROR` 处理器（例如用于上报给 Sentry），并调用 `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })`。
:::

```typescript
import {
  defaultErrorTransformer,
  CommonErrorMessages,
  MiddlewareStage,
  type MiddlewareFunction,
} from '@omnitron-dev/netron-browser';

const reportNormalizedError: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    const normalized = defaultErrorTransformer(ctx.error, {
      service: ctx.service,
      method: ctx.method,
      transport: ctx.transport,
    });
    Sentry.captureException(normalized);
  }
  await next();
};

client.use(reportNormalizedError, { name: 'error-report', priority: 100 }, MiddlewareStage.ERROR);
```

| 选项 | 默认值 | 说明 |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | 使用规范化后的错误调用 |
| `includeStack` | `true` | 包含 `error.stack` |
| `includeContext` | `true` | 包含 `service` / `method` |
| `errorMessages` | `{}` | 错误码 → 消息的映射表 |
| `skipServices` / `skipMethods` | `[]` | 跳过列表 |

同时导出的还有：`defaultErrorTransformer`、`CommonErrorMessages`，以及类型守卫 `isRetryableError`、`isClientError`、`isServerError`。

### `createCsrfMiddleware` {#createcsrfmiddleware}

用于 Cookie 模式鉴权（T#176）的请求前中间件。读取 CSRF Cookie 并将其回显到 `X-CSRF-Token` 请求头中（双重提交）。在浏览器环境之外或 Cookie 尚未设置之前不执行任何操作。

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| 选项 | 默认值 | 说明 |
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | 要读取的 CSRF Cookie 名称 |
| `headerName` | `'X-CSRF-Token'` | 用于回显该值的请求头名称 |
| `skipMethods` | `[]` | 服务端已豁免的 `service.method` 组合列表 |

使用 Cookie 令牌传输时，请将其与 `createAuthMiddleware` 一起注册；bearer 模式无需此中间件。

## 自定义中间件 {#custom-middleware}

任何 `(ctx, next)` 函数都可以作为中间件使用。在 `next()` 之前读写 `ctx.request.headers`；在之后检查 `ctx.response` / `ctx.error`。

```typescript
import type { MiddlewareFunction } from '@omnitron-dev/netron-browser';

const tenantMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (!ctx.request) ctx.request = {};
  if (!ctx.request.headers) ctx.request.headers = {};
  ctx.request.headers['X-Tenant-ID'] = getCurrentTenant();
  await next();
};

client.use(tenantMiddleware, { name: 'tenant', priority: 50 });
```

### 实用模式 {#useful-patterns}

**在缓存命中时跳过传输**（设置 `skipRemaining` 并填充 `ctx.response`）：

```typescript
const cacheReadMiddleware: MiddlewareFunction = async (ctx, next) => {
  const key = `${ctx.service}.${ctx.method}:${JSON.stringify(ctx.args)}`;
  const hit = memoryCache.get(key);
  if (hit !== undefined) {
    ctx.response = { data: hit };
    ctx.skipRemaining = true;     // short-circuits the chain
    return;                        // do not call next()
  }
  await next();
};
```

**用于 Sentry 的错误标签标记**（注册到 `ERROR` 阶段并直接检查 `ctx.error` —— 传输错误是通过 `ctx.error` 传递的，而不是由 `next()` 抛出的）：

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(ctx.error);
    });
  }
  await next();
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**通过配置限定到特定服务/方法**（`methods` 匹配的是纯方法名 `ctx.method`，而不是 `service.method`）：

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## 排序规则 {#ordering-rules}

在同一阶段内，`priority` 数值越低越先执行（默认为 `100`）。
服务级和方法级作用域的中间件会与全局中间件合并，然后整组按优先级重新排序。典型的排序如下：

| 阶段 | 优先级 | 中间件 | 用途 |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | 在传输前附加令牌 |
| pre-request | 20 | CSRF | 附加 CSRF 请求头（Cookie 模式） |
| pre-request | 30 | 计时（开始） | 界定调用起止时间 |
| pre-request | 50 | 租户 / 上下文 | 其他请求属性 |
| post-response | 30 | 日志记录 | 最终日志 |
| post-response | 50 | 计时（记录） | 记录延迟 |
| error | 10 | 认证错误处理 | 在 401 时刷新并重试 |
| error | 100 | 错误转换 | 规范化抛出的错误 |
| error | 200 | Sentry | 上报后重新抛出 |

## 非中间件能力 {#not-middleware}

有些*看似*中间件的能力是在此包的其他位置配置的——请勿为它们寻找中间件工厂函数。

### 重试 —— `HttpClient` 选项 {#retry--an-httpclient-option}

请求重试**不是**中间件。它是 `HttpClient` 的内置选项：设置 `retry: true` 和 `maxRetries`，并使用 `{ idempotent: true }` 标记每个可重试的调用（`HttpClient` 绝不会自动重试非幂等调用）。`HttpClient` **仅对网络级 `fetch()` 失败**采用指数退避（`Math.min(2 ** attempt * 1000, 30_000)` 毫秒）进行重试；它不会重试 HTTP `429`/`503` 响应，也不会读取 `retryAfterMs`。如需基于状态码的 `429`/`503` 重试以及 `Retry-After`（`retryAfterMs`）下限控制，请使用下方的流式 HTTP 接口（`RetryManager` / `.retry({ ... })`）。

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

完整的客户端选项请参阅[浏览器客户端](./browser.md)。

### 熔断与缓存 —— 流式 HTTP 接口 {#circuit-breaking--caching--the-fluent-http-interface}

熔断和响应缓存位于**高级流式 HTTP 接口**（`HttpRemotePeer` / `FluentInterface`，与 `@omnitron-dev/netron-http-core` 的接口表面一致）中，而不是位于中间件管道中：

- **缓存** —— `HttpCacheManager`、`CacheOptions`（以及按调用配置的 `.cache({ ... })` 流式构建器）。
- **熔断** —— `CircuitBreakerOptions`。
- **流式重试** —— 带有 `attempts` 字段的 `RetryOptions`（例如 `.retry({ attempts: 3 })`）。请注意，该 `attempts` 字段是*流式*重试选项——它与上文的 `HttpClient` `retry`/`maxRetries` 选项无关，且不存在重试中间件。

这些 API 从包根路径导出以供高级用法（`HttpCacheManager`、`RetryManager`、`FluentInterface`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）。它们在流式接口文档中介绍，不在此处赘述。

## 最佳实践 {#best-practices}

- **始终 `await next()`。**即发即弃（fire-and-forget）会破坏执行顺序，并丢失响应或错误。
- **在写入前先初始化 `ctx.request.headers`。**两者都可能为 `undefined`（`ctx.request ??= {}; ctx.request.headers ??= {}`）。
- **在 `MiddlewareStage.ERROR` 中仅观察 `ctx.error`，不要期望替换错误。**`HttpClient` 和 `WebSocketClient` 会丢弃 `ERROR` 中间件抛出的错误，并在该阶段完成后重新抛出原始传输错误。
- **为你的中间件命名。**`config.name` 会显示在管道的各中间件指标（`getMetrics()`）中。
- **不要在生产环境中记录载荷。**保持 `logRequestPayload` 关闭，或对敏感调用使用 `skipServices` / `skipMethods`。

## 另请参阅 {#see-also}

- [浏览器客户端](./browser.md) —— `HttpClient` 选项，包括 `retry` / `maxRetries`
- [认证](./auth.md) —— `AuthenticationClient`、令牌传输与 Cookie 模式
- [错误处理](./errors.md) —— 错误类型与错误码
- [传输层](./transports.md) —— 中间件所封装的底层传输
