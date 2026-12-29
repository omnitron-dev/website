---
sidebar_position: 5
id: "zh/frontend/netron/middleware"
slug: "/zh/docs/frontend/netron/middleware"
title: "中间件"
description: "三阶段中间件管道、内置中间件以及自定义中间件。"
locale: "zh"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "dac719923927a666"
---

# 中间件 {#middleware}

中间件管道会在每次 RPC 调用前后运行，用于处理认证、日志记录、计时、错误转换、CSRF 防护及自定义钩子等逻辑。整个管道分为三个阶段，每个阶段内部按优先级排序执行。

`@omnitron-dev/netron-browser` 中的中间件是**返回 `MiddlewareFunction` 的工厂函数**，不存在中间件类。你需要将其注册在 `HttpClient` 或 `WebSocketClient` 上（而不是在 `NetronClient` 上——请参阅[注册中间件](#registering-middleware)）。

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
| ---- | ---- | -------- | -------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | 传输层调用之前 | 附加认证请求头、附加 CSRF 令牌、开始计时 |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | 传输层调用成功之后 | 记录/度量响应、读取响应头 |
| `error` | `MiddlewareStage.ERROR` | 传输层抛出异常之后 | 刷新令牌并重试（认证）、转换错误 |

在同一阶段内，`priority` 数值越小越先执行（默认值为 `100`）。`HttpClient` 和 `WebSocketClient` 会将 `PRE_REQUEST`、传输层调用、`POST_RESPONSE` 以及 `ERROR` 作为**相互独立**的管道流程来执行——`PRE_REQUEST` 中间件不会用 `try { await next(); } catch` 包裹网络请求，而在 `ERROR` 阶段中 `ctx.error` 已经填充，同时 `next()` 不会抛出异常（`ERROR` 中间件内部抛出的异常会被 `HttpClient` 捕获，以保留原始传输层错误）。在 HTTP 传输层上，如果 `ERROR` 阶段中间件发出认证重试信号，当且仅当 `auth:revision` 会话未发生变化**且**服务端返回了显式的 RPC 前 Titan 401 信封（不包含 `id`、`success` 或 `data`）或者该调用标记了 `idempotent: true` 时，才会触发最多**一次**请求重发。空的 HTTP 401 响应或 RPC 失败要求必须具备 `idempotent: true`，且 `POST_RESPONSE` 中间件中抛出的错误绝不会重放已成功的 RPC 调用（请参阅 [`createAuthErrorMiddleware`](#createautherrormiddleware)）。

> 重试、缓存和熔断在本包中**不属于**中间件——请参阅[非中间件机制](#not-middleware)。

## 中间件形态 {#middleware-shape}

中间件是一个普通函数：`(ctx, next) => …`。调用 `await next()` 以执行链中的后续中间件。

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

上下文对象（`ClientMiddlewareContext`）：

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

传递给 `client.use(mw, config?, stage?)` 的单个中间件配置类型为 `Partial<MiddlewareConfig>`（包括 `name` 在内的所有字段均为可选）：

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

或者也可以预先构建好管道再传入。`middleware` 选项接收**单个** `IMiddlewareManager`（即一个 `MiddlewarePipeline` 实例）——**而不是数组**：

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

**`createClient()` / `NetronClient` 没有中间件选项。** 高层 `createClient()` / `NetronClient` API **未**暴露中间件选项。若要注册中间件，请直接构造 `HttpClient` 或 `WebSocketClient` 并使用 `.use(...)`（或使用上述 `middleware` 管道选项）。

## 内置中间件 {#built-in-middleware}

大多数工厂函数都可以直接从包根路径（`@omnitron-dev/netron-browser`）导入。两个认证**错误**辅助函数仅位于 `/middleware` 子路径下——下文会单独标明。

### `createAuthMiddleware` {#createauthmiddleware}

在 **pre-request** 阶段将认证令牌附加到发出的请求中。`tokenProvider` 为必填项，其余选项均为可选。可以提供 `transport` 策略（bearer / cookie / hybrid）以支持 T#176 cookie 模式；若省略，则会根据旧版 `headerName` / `tokenPrefix` 选项合成一个 bearer 传输策略。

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
| ---- | ------ | ---- |
| `tokenProvider` | — | **必填。** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer（自动合成） | `IClientTokenTransport` 策略；cookie/hybrid 模式会设置 `credentials: 'include'` |
| `headerName` | `'Authorization'` | 旧版仅用于 bearer 模式；当提供 `transport` 时会被忽略 |
| `tokenPrefix` | `'Bearer '` | 旧版仅用于 bearer 模式；当提供 `transport` 时会被忽略 |
| `skipServices` | `[]` | 要跳过的服务名称列表 |
| `skipMethods` | `[]` | 要跳过的 `service.method` 组合列表 |

令牌提供器辅助工具：

- `SimpleTokenProvider(token | () => string | null)` —— 包装静态字符串或 getter 函数。
- `StorageTokenProvider(storage, key)` —— 从 `localStorage` / `sessionStorage` 读取令牌。

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> 请从 **`/middleware` 子路径**导入 —— `@omnitron-dev/netron-browser/middleware`。这两个辅助函数不会从包根路径重新导出。

这是一个用于处理认证失败的 **error** 阶段中间件：遇到 401 时，它会在调用 `refreshToken()` 前后都校验 `auth:revision` 是否仍然与 `authClient.getSessionRevision()` 一致（从而确保来自早期会话的过期 401 响应绝不会清除较新的会话或在较新会话中重试），然后发出重试信号。仅当失败是显式的 RPC 前 Titan 401 信封或本次调用带有 `idempotent: true` 时，HTTP 传输层才会重发一次请求（空的 HTTP 401 响应和 RPC 错误均要求 `idempotent: true`，且 `POST_RESPONSE` 阶段的失败绝不会重放已提交的调用）。403 和 429 会通过回调对外暴露（在 429/503 上使用解析后的 `retryAfterMs` / `Retry-After` 时间窗口）。请将该中间件注册在 `ERROR` 阶段。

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
| ---- | ------ | ---- |
| `authClient` | — | **必填。** 用于刷新令牌的 `AuthenticationClient` |
| `onSessionExpired` | — | 401 且刷新失败时调用 |
| `onAccessDenied` | — | 403 时调用，传入 `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | 429 时调用，传入 `retryAfter`（秒） |
| `maxRetries` | `1` | 最大刷新并重试次数 |
| `retryStatusCodes` | `[401]` | 触发刷新并重试的状态码列表 |
| `emitEvents` | `true` | 在认证客户端上触发事件 |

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

`/middleware` 子路径还导出了分类辅助函数 `errorStatus(error)`（它会优先检查 `TitanError.responseStatus`，然后再检查映射后的 `httpStatus`）、`isAuthError(error)` 和 `isRateLimitError(error)`（`errorStatus` 和 `isAuthError` 也会从 `@omnitron-dev/prism/netron` 重新导出），以及当 `emitEvents: true` 时触发的 `AuthErrorEvents` 事件名称常量。

### `createLoggingMiddleware` {#createloggingmiddleware}

根据注册的阶段记录请求元数据、响应或错误。由于 `PRE_REQUEST`、传输层调度、`POST_RESPONSE` 和 `ERROR` 作为独立的管道流程运行，将其注册在 `PRE_REQUEST` 会在发送前记录日志（且不会涵盖传输层延迟）；请根据需要分别注册处理函数，或将其传入 `POST_RESPONSE` / `ERROR` 阶段。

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
| ---- | ------ | ---- |
| `logger` | `new ConsoleLogger()` | 任意 `Logger`（`debug`/`info`/`warn`/`error`） |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | 是否包含 `ctx.args` —— 生产环境请避免开启 |
| `logResponsePayload` | `false` | 是否包含 `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | 跳过列表 |

同时还导出了：`Logger` 接口、`ConsoleLogger` 类以及 `LogLevel` 类型。

### `createTimingMiddleware` {#createtimingmiddleware}

通过 `performance` API 度量中间件阶段的执行耗时，将指标记录到收集器中，并可标记慢请求耗时。由于传输层执行发生在 `PRE_REQUEST` 和 `POST_RESPONSE` 流程之间，而不是在 `PRE_REQUEST` 的 `next()` 内部，因此在测量端到端传输延迟时，请在 `POST_RESPONSE` 处理函数中使用 `ctx.timing.start`。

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
| ---- | ------ | ---- |
| `collector` | — | `MetricsCollector`；内置提供了 `InMemoryMetricsCollector` |
| `onMeasure` | — | 每次调用执行的 `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | 触发慢调用回调的毫秒阈值 |
| `onSlowRequest` | console.warn | 当 `duration > slowThreshold` 时调用 |
| `skipServices` / `skipMethods` | `[]` | 跳过列表 |

同时还导出了：`MetricsCollector` / `PerformanceMetrics` 类型以及 `InMemoryMetricsCollector`（位于包根路径）。如需监听发出的 `performance.measure` 条目，还可以使用 `createPerformanceObserver(cb)`，它仅从 `/middleware` 子路径（`@omnitron-dev/netron-browser/middleware`）导出，而不会从包根路径导出。

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

这是一个 **error** 阶段辅助中间件，用于将错误规范化为统一的 `NormalizedError` 结构，并（可选地）将错误码映射为面向用户的提示消息。请将其注册在 `MiddlewareStage.ERROR` 上（注意，`HttpClient` 和 `WebSocketClient` 会以独立流程运行 `ERROR` 阶段，此时 `ctx.error` 已设置，而不会从 `next()` 抛出异常，因此编写自定义错误阶段中间件时请直接检查 `ctx.error`）：

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

client.use(
  createErrorTransformMiddleware({
    errorMessages: CommonErrorMessages,
    includeStack:  false,
    onError: (normalized) => Sentry.captureException(normalized),
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

| 选项 | 默认值 | 说明 |
| ---- | ------ | ---- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | 接收规范化后错误的回调 |
| `includeStack` | `true` | 是否包含 `error.stack` |
| `includeContext` | `true` | 是否包含 `service` / `method` |
| `errorMessages` | `{}` | 错误码到提示消息的映射表 |
| `skipServices` / `skipMethods` | `[]` | 跳过列表 |

同时还导出了：`defaultErrorTransformer`、`CommonErrorMessages`，以及类型守卫 `isRetryableError`、`isClientError`、`isServerError`。

### `createCsrfMiddleware` {#createcsrfmiddleware}

用于 cookie 模式认证（T#176）的请求前中间件。读取 CSRF cookie 并将其回显到 `X-CSRF-Token` 请求头中（双重提交校验）。在非浏览器环境或设置 cookie 之前不执行任何操作。

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| 选项 | 默认值 | 说明 |
| ---- | ------ | ---- |
| `cookieName` | `'omni_csrf'` | 要读取的 CSRF cookie 名称 |
| `headerName` | `'X-CSRF-Token'` | 用于回显的请求头名称 |
| `skipMethods` | `[]` | 服务端已豁免的 `service.method` 组合列表 |

使用 cookie 令牌传输策略时，请将此中间件与 `createAuthMiddleware` 一同注册；bearer 模式无需使用它。

## 自定义中间件 {#custom-middleware}

任何 `(ctx, next)` 函数都可以作为中间件使用。在 `next()` 之前读取/修改 `ctx.request.headers`；在之后检查 `ctx.response` / `ctx.error`。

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

### 常用模式 {#useful-patterns}

**缓存命中时跳过传输层调用**（设置 `skipRemaining` 并填充 `ctx.response`）：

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

**为 Sentry 标记错误上下文**（注册在 `ERROR` 阶段并直接检查 `ctx.error` —— 传输层错误通过 `ctx.error` 传递，而不是由 `next()` 抛出）：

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

**通过配置限定到特定服务/方法**（`methods` 匹配的是裸方法名 `ctx.method`，而不是 `service.method`）：

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## 执行顺序规则 {#ordering-rules}

在同一阶段内，`priority` 数值越小越先执行（默认值为 `100`）。限定到服务和方法作用域的中间件会与全局中间件合并，然后整体按优先级重新排序。典型的执行顺序如下：

| 阶段 | 优先级 | 中间件 | 原因 |
| ---- | ------ | ------ | ---- |
| pre-request | 10 | Auth | 在传输前附加认证令牌 |
| pre-request | 20 | CSRF | 附加 CSRF 请求头（cookie 模式） |
| pre-request | 30 | Timing (start) | 界定调用起止区间 |
| pre-request | 50 | Tenant / context | 附加其他请求属性 |
| post-response | 30 | Logging | 记录最终日志 |
| post-response | 50 | Timing (record) | 记录延迟指标 |
| error | 10 | Auth error handler | 遇到 401 时刷新并重试 |
| error | 100 | Error transform | 规范化抛出的错误 |
| error | 200 | Sentry | 上报错误后重新抛出 |

## 非中间件功能 {#not-middleware}

某些*看起来*像中间件的能力在本包的其他位置进行配置——请勿为它们寻找中间件工厂函数。

### 重试 —— `HttpClient` 选项 {#retry--an-httpclient-option}

请求重试**不是**中间件。它是 `HttpClient` 的内置选项：设置 `retry: true` 和 `maxRetries`，并用 `{ idempotent: true }` 标记每次可重试的调用（`HttpClient` 绝不会自动重试非幂等调用）。退避策略为指数退避（`2^n × 1000ms`），遵循 HTTP `429` / `503` 的 `Retry-After`（`retryAfterMs`），并且**仅适用于 HTTP 传输**。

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

熔断和响应缓存位于**高级流式 HTTP 接口**（`HttpRemotePeer` / `FluentInterface`，与 `@omnitron-dev/netron-http-core` 相同的接口层）中，而非中间件管道中：

- **缓存** —— `HttpCacheManager`、`CacheOptions`（以及按调用配置的 `.cache({ ... })` 流式构建器）。
- **熔断** —— `CircuitBreakerOptions`。
- **流式重试** —— 带有 `attempts` 字段的 `RetryOptions`（例如 `.retry({ attempts: 3 })`）。请注意，这里的 `attempts` 字段是*流式*重试选项——它与上述 `HttpClient` 的 `retry`/`maxRetries` 选项无关，且不存在重试中间件。

这些类型和类从包根路径导出以供高级使用（`HttpCacheManager`、`RetryManager`、`FluentInterface`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）。它们在流式接口文档中进行了说明，此处不再赘述。

## 最佳实践 {#best-practices}

- **始终 `await next()`。** 即发即弃（fire-and-forget）会破坏执行顺序并丢失响应或错误。
- **写入前先初始化 `ctx.request.headers`。** 两者都可能为 `undefined`（`ctx.request ??= {}; ctx.request.headers ??= {}`）。
- **在错误中间件中重新抛出异常**，除非你确实能够从中恢复——吞掉错误会掩盖故障。
- **为你的中间件命名。** `config.name` 会显示在管道的按中间件统计指标（`getMetrics()`）中。
- **不要在生产环境中记录负载内容。** 保持关闭 `logRequestPayload`，或对敏感调用使用 `skipServices` / `skipMethods`。

## 另请参阅 {#see-also}

- [浏览器客户端](./browser.md) —— 包含 `retry` / `maxRetries` 在内的 `HttpClient` 选项
- [身份认证](./auth.md) —— `AuthenticationClient`、令牌传输、Cookie 模式
- [错误处理](./errors.md) —— 错误类型与错误码
- [传输层](./transports.md) —— 中间件所封装的底层传输
