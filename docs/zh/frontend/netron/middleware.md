---
sidebar_position: 5
id: "zh/frontend/netron/middleware"
slug: "/zh/docs/frontend/netron/middleware"
title: "中间件"
description: "三阶段中间件管道、内置中间件与自定义中间件。"
locale: "zh"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "763816b799882ae3"
---

# 中间件 {#middleware}

中间件管道围绕每次 RPC 调用运行——涵盖鉴权、日志记录、计时、错误转换、CSRF 以及自定义钩子。共分为三个阶段，每个阶段内按优先级排序。

`@omnitron-dev/netron-browser` 中的中间件是**返回 `MiddlewareFunction` 的工厂函数**——不存在中间件类。你需要将它们注册到 `HttpClient` 或 `WebSocketClient` 上（而不是 `NetronClient` 上——请参阅[注册中间件](#registering-middleware)）。

## 三阶段管道 {#three-stage-pipeline}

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | 传输调用前 | 附加鉴权请求头、附加 CSRF 令牌、开始计时 |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | 传输调用成功后 | 记录/测量响应、读取响应头 |
| `error` | `MiddlewareStage.ERROR` | 传输层抛出异常后 | 刷新令牌并重试（鉴权）、转换错误 |

在同一阶段内，`priority` 数值越低越先执行（默认值为 `100`）。`HttpClient` 和 `WebSocketClient` 会将 `PRE_REQUEST`、传输调用、`POST_RESPONSE` 和 `ERROR` 作为**独立的**管道遍（pass）依次执行——`PRE_REQUEST` 中间件不会用 `try { await next(); } catch` 包裹网络请求，而在 `ERROR` 阶段中 `ctx.error` 已被填充，且 `next()` 不会抛出异常（`ERROR` 中间件内部抛出的异常会被 `HttpClient` 捕获，以保留原始传输错误）。在 HTTP 传输层上，当 `auth:revision` 会话未发生变化，**且**服务端返回了显式的 RPC 前 Titan 401 信封（不含 `id`、`success` 或 `data`）或该调用标记了 `idempotent: true` 时，发出鉴权重试信号的 `ERROR` 阶段中间件最多只会触发**一次**请求重发。空的 HTTP 401 响应或 RPC 失败必须带有 `idempotent: true`，而在 `POST_RESPONSE` 中间件中抛出的错误绝不会重放已成功的 RPC（请参阅 [`createAuthErrorMiddleware`](#createautherrormiddleware)）。

> 重试、缓存和熔断在此包中**不是**中间件——请参阅[不属于中间件的功能](#not-middleware)。

## 中间件形态 {#middleware-shape}

中间件是一个普通函数：`(ctx, next) => …`。调用 `await next()` 以执行链中的其余部分。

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

传递给 `client.use(mw, config?, stage?)` 的单中间件配置为 `Partial<MiddlewareConfig>`（包括 `name` 在内的每个字段都是可选的）：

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

`client.use(middleware, config?, stage?)` 用于注册一个中间件并返回 `this`（支持链式调用）。该方法在 `HttpClient` 和 `WebSocketClient` 上均可用。`stage` 默认为 `MiddlewareStage.PRE_REQUEST`。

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

也可以预先构建一个管道再传入。`middleware` 选项是一个**单一的** `IMiddlewareManager`（即 `MiddlewarePipeline` 实例）——**而非数组**：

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

**`createClient()` / `NetronClient` 没有 `middleware` 选项。** 高层 API `createClient()` / `NetronClient` **不**暴露 `middleware` 选项。要注册中间件，请直接构造 `HttpClient` 或 `WebSocketClient`，并使用 `.use(...)`（或使用上面的 `middleware` 管道选项）。

## 内置中间件 {#built-in-middleware}

大多数工厂函数都可以从包根目录（`@omnitron-dev/netron-browser`）导入。两个鉴权**错误**辅助函数仅位于 `/middleware` 子路径下——下文中已逐一标注。

### `createAuthMiddleware` {#createauthmiddleware}

在 **pre-request** 阶段为发出的请求附加鉴权令牌。`tokenProvider` 为必填项，其余均为可选项。对于 T#176 Cookie 模式，可以提供 `transport` 策略（bearer / cookie / hybrid）；如果省略，则会根据旧版 `headerName` / `tokenPrefix` 选项合成一个 bearer 传输策略。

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
| `headerName` | `'Authorization'` | 仅限旧版 bearer 模式；传入 `transport` 时将被忽略 |
| `tokenPrefix` | `'Bearer '` | 仅限旧版 bearer 模式；传入 `transport` 时将被忽略 |
| `skipServices` | `[]` | 要跳过的服务名称列表 |
| `skipMethods` | `[]` | 要跳过的 `service.method` 组合列表 |

令牌提供器（Token-provider）辅助工具：

- `SimpleTokenProvider(token | () => string | null)` —— 包装静态字符串或 getter 函数。
- `StorageTokenProvider(storage, key)` —— 从 `localStorage` / `sessionStorage` 读取令牌。

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> 请从 **`/middleware` 子路径**导入 —— `@omnitron-dev/netron-browser/middleware`。这两个辅助函数不会从包根目录重新导出。

这是一个用于处理鉴权失败的 **error** 阶段中间件：遇到 401 时，它会在调用 `refreshToken()` 前后分别验证 `auth:revision` 是否仍然匹配 `authClient.getSessionRevision()`（从而确保来自更早会话的过期 401 不会清除或重试进入更新的会话），并发出重试信号。仅当失败为显式的 RPC 前 Titan 401 信封或调用带有 `idempotent: true` 时，HTTP 传输层才会重发一次（空 HTTP 401 响应和 RPC 错误需要 `idempotent: true`，且 `POST_RESPONSE` 失败绝不会重放已提交的调用）。403 会触发 `onAccessDenied`，429 会触发 `onRateLimited`（读取以秒为单位的 `error.details?.retryAfter` 或 `ctx.response?.headers?.['retry-after']`，默认为 `60` 秒；不会在 `503` 时触发，也不会读取 `error.retryAfterMs`）。请将其注册在 `ERROR` 阶段。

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
| `onSessionExpired` | — | 401 且刷新失败时调用 |
| `onAccessDenied` | — | 403 时调用，参数为 `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | 429 时调用，参数包含 `retryAfter`（秒） |
| `maxRetries` | `1` | 最大刷新并重试次数 |
| `retryStatusCodes` | `[401]` | 触发刷新+重试的状态码 |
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

`/middleware` 子路径还导出了错误分类辅助函数 `errorStatus(error)`（它会优先检查 `TitanError.responseStatus`，然后再检查映射后的 `httpStatus`）、`isAuthError(error)` 和 `isRateLimitError(error)`（`errorStatus` 和 `isAuthError` 也会从 `@omnitron-dev/prism/netron` 重新导出），以及在 `emitEvents: true` 时触发的 `AuthErrorEvents` 事件名称常量。

### `createLoggingMiddleware` {#createloggingmiddleware}

通过包裹 `next()`（`try { await next(); } catch ...`）来记录请求元数据和响应。由于 `PRE_REQUEST`、传输分发、`POST_RESPONSE` 和 `ERROR` 作为独立的管道遍运行，将其注册在 `PRE_REQUEST` 阶段会在发送前记录日志（且不会统计传输耗时），并且仅捕获同一遍中下游中间件抛出的错误——它从不读取 `ctx.error`。要在 `MiddlewareStage.ERROR` 中记录传输或 RPC 失败日志，请注册一个直接检查 `ctx.error` 的自定义错误中间件。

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
| `logRequestPayload` | `false` | 包含 `ctx.args` —— 生产环境请避免启用 |
| `logResponsePayload` | `false` | 包含 `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | 跳过列表 |

同时导出的还有：`Logger` 接口、`ConsoleLogger` 类以及 `LogLevel` 类型。

### `createTimingMiddleware` {#createtimingmiddleware}

通过 `performance` API 测量中间件阶段的执行耗时，记录到收集器中，并可标记慢调用。由于传输执行发生在 `PRE_REQUEST` 和 `POST_RESPONSE` 两遍之间，而不是在 `PRE_REQUEST` 的 `next()` 内部，因此若要测量端到端传输延迟，请在 `POST_RESPONSE` 处理函数中使用 `ctx.timing.start`。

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
| `collector` | — | `MetricsCollector`；内置提供 `InMemoryMetricsCollector` |
| `onMeasure` | — | 每次调用触发的 `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | 触发慢调用回调的毫秒阈值 |
| `onSlowRequest` | console.warn | 当 `duration > slowThreshold` 时调用 |
| `skipServices` / `skipMethods` | `[]` | 跳过列表 |

同时导出的还有：`MetricsCollector` / `PerformanceMetrics` 类型和 `InMemoryMetricsCollector`（位于包根目录）。如需观测发出的 `performance.measure` 条目，还可以使用 `createPerformanceObserver(cb)`，该函数仅从 `/middleware` 子路径（`@omnitron-dev/netron-browser/middleware`）导出，未从包根目录导出。

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

一个包装器风格的辅助函数，用于在 `try { return await next(); } catch (error)` 内部将抛出的错误标准化为统一的 `NormalizedError` 结构，并（可选地）将错误码映射为面向用户的提示消息。

:::warning{title="仅适用于包装器风格的管道"}
`createErrorTransformMiddleware` 捕获的是 `next()` 抛出的错误，而**不会**读取 `ctx.error`。由于 `HttpClient` 和 `WebSocketClient` 会将 `MiddlewareStage.ERROR` 作为独立的一遍来执行，此时 `ctx.error` 已被填充（且会丢弃 `ERROR` 处理函数抛出的错误并重新抛出原始传输错误），因此在 `HttpClient` 或 `WebSocketClient` 上注册 `createErrorTransformMiddleware` 不会产生任何效果。在这些客户端上，请编写一个直接读取 `ctx.error` 的 `MiddlewareStage.ERROR` 处理函数（例如用于上报到 Sentry），并调用 `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })`。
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
| `onError` | — | 使用标准化后的错误调用 |
| `includeStack` | `true` | 包含 `error.stack` |
| `includeContext` | `true` | 包含 `service` / `method` |
| `errorMessages` | `{}` | 错误码 → 消息的映射表 |
| `skipServices` / `skipMethods` | `[]` | 跳过列表 |

同时导出的还有：`defaultErrorTransformer`、`CommonErrorMessages`，以及守卫函数 `isRetryableError`、`isClientError`、`isServerError`。

### `createCsrfMiddleware` {#createcsrfmiddleware}

用于 Cookie 模式鉴权（T#176）的请求前中间件。读取 CSRF Cookie 并将其回显到 `X-CSRF-Token` 请求头中（双重提交）。在浏览器环境外或 Cookie 尚未设置时不会执行任何操作。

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
| `headerName` | `'X-CSRF-Token'` | 用于回显的请求头名称 |
| `skipMethods` | `[]` | 服务端已豁免的 `service.method` 组合列表 |

使用 Cookie 令牌传输策略时，请将其与 `createAuthMiddleware` 一同注册；bearer 模式无需使用它。

## 自定义中间件 {#custom-middleware}

任何 `(ctx, next)` 函数都可以作为中间件。在 `next()` 之前读写 `ctx.request.headers`；在之后检查 `ctx.response` / `ctx.error`。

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

**缓存命中时跳过传输**（设置 `skipRemaining` 并填充 `ctx.response`）：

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

**为 Sentry 标记错误标签**（注册在 `ERROR` 阶段并直接检查 `ctx.error` —— 传输错误是通过 `ctx.error` 传递的，而不是由 `next()` 抛出的）：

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

**通过配置限制仅作用于特定服务/方法**（`methods` 匹配的是裸方法名 `ctx.method`，而不是 `service.method`）：

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## 排序规则 {#ordering-rules}

在同一阶段内，较小的 `priority` 会先执行（默认为 `100`）。
服务作用域和方法作用域的中间件会与全局中间件合并，
然后整体按优先级重新排序。典型排序如下：

| 阶段 | 优先级 | 中间件 | 原因 |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth（认证） | 在传输前附加令牌 |
| pre-request | 20 | CSRF | 附加 CSRF 请求头（Cookie 模式） |
| pre-request | 30 | Timing（开始） | 包裹调用过程 |
| pre-request | 50 | 租户 / 上下文 | 其他请求属性 |
| post-response | 30 | 日志记录 | 最终日志 |
| post-response | 50 | Timing（记录） | 记录延迟 |
| error | 10 | 认证错误处理程序 | 遇到 401 时刷新并重试 |
| error | 100 | 错误转换 | 规范化抛出的错误 |
| error | 200 | Sentry | 上报后再重新抛出 |

## 非中间件能力 {#not-middleware}

一些*看起来*像中间件的能力其实是在此包的其他位置配置的——
请勿为此查找中间件工厂函数。

### 重试 — `HttpClient` 选项 {#retry--an-httpclient-option}

请求重试**不是**中间件。它是内置的 `HttpClient` 选项：
设置 `retry: true` 和 `maxRetries`，并用 `{ idempotent: true }`
标记每个可重试的调用（`HttpClient` 永远不会自动重试非幂等调用）。
`HttpClient` **仅对网络级 `fetch()` 失败**进行指数退避重试
（`Math.min(2 ** attempt * 1000, 30_000)` 毫秒）；它不会重试 HTTP
`429`/`503` 响应，也不会读取 `retryAfterMs`。如需支持状态码感知的
`429`/`503` 重试以及 `Retry-After`（`retryAfterMs`）最小等待时间下限，
请使用下文的流式 HTTP 接口（`RetryManager` / `.retry({ ... })`）。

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

### 熔断与缓存 — 流式 HTTP 接口 {#circuit-breaking--caching--the-fluent-http-interface}

熔断和响应缓存位于**高级流式 HTTP 接口**（`HttpRemotePeer` / `FluentInterface`，
与 `@omnitron-dev/netron-http-core` 的接口表面相同）中，而不是位于中间件管道中：

- **缓存** — `HttpCacheManager`、`CacheOptions`（以及单次调用的
  `.cache({ ... })` 流式构建器）。
- **熔断** — `CircuitBreakerOptions`。
- **流式重试** — 带有 `attempts` 字段的 `RetryOptions`
  （例如 `.retry({ attempts: 3 })`）。请注意，此 `attempts` 字段是
  *流式*重试选项——它与上文的 `HttpClient` `retry`/`maxRetries`
  选项无关，且不存在重试中间件。

这些类型均从包根路径导出以供高级用途使用
（`HttpCacheManager`、`RetryManager`、`FluentInterface`、
`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）。
它们随流式接口文档一起说明，此处不再赘述。

## 最佳实践 {#best-practices}

- **始终 `await next()`。** “即发即忘”（fire-and-forget）会破坏执行顺序，
  并丢失响应或错误。
- **在写入之前初始化 `ctx.request.headers`。** 两者都可能为
  `undefined`（`ctx.request ??= {}; ctx.request.headers ??= {}`）。
- **在 `MiddlewareStage.ERROR` 中观察 `ctx.error`，不要期望替换错误。**
  `HttpClient` 和 `WebSocketClient` 会丢弃 `ERROR` 中间件抛出的错误，
  并在该阶段完成后重新抛出原始传输错误。
- **为你的中间件命名。** `config.name` 会显示在管道的单个中间件指标
  （`getMetrics()`）中。
- **不要在生产环境中记录载荷（payload）。** 保持 `logRequestPayload` 关闭，
  或对敏感调用使用 `skipServices` / `skipMethods`。

## 另请参阅 {#see-also}

- [浏览器客户端](./browser.md) — 包含 `retry` / `maxRetries` 在内的 `HttpClient` 选项
- [认证](./auth.md) — `AuthenticationClient`、令牌传输、Cookie 模式
- [错误处理](./errors.md) — 错误类型与错误码
- [传输层](./transports.md) — 中间件所包装的底层传输
