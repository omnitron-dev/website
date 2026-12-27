---
sidebar_position: 5
id: "zh/frontend/netron/middleware"
slug: "/zh/docs/frontend/netron/middleware"
title: "中间件"
description: "三阶段中间件管道、内置中间件及自定义中间件。"
locale: "zh"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "18ff2a1c752fa0cf"
---

# 中间件 {#middleware}

中间件管道会环绕每次 RPC 调用运行——涵盖认证、日志记录、计时、错误转换、CSRF 以及自定义钩子等逻辑。管道分为三个阶段，每个阶段内部按优先级顺序执行。

`@omnitron-dev/netron-browser` 中的中间件是**返回 `MiddlewareFunction` 的工厂函数**——不存在中间件类。你可以将它们注册在 `HttpClient` 或 `WebSocketClient` 上（而不是 `NetronClient` 上——请参阅[注册中间件](#registering-middleware)）。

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | 传输层调用之前 | 附加认证请求头、附加 CSRF 令牌、开始计时 |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | 传输层调用成功后 | 记录/测量响应、读取响应头 |
| `error` | `MiddlewareStage.ERROR` | 传输层抛出异常后 | 刷新令牌并重试（认证）、转换错误 |

在同一阶段内，`priority` 数值越低越先执行（默认为 `100`）。`error` 阶段会运行你的错误中间件；在 HTTP 传输层上，发出认证重试信号的中间件会触发且仅触发**一次**请求重发（请参阅 [`createAuthErrorMiddleware`](#createautherrormiddleware)）。

> 重试、缓存和熔断在此包中**不是**中间件——请参阅[非中间件能力](#not-middleware)。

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

单条中间件配置（`MiddlewareConfig`，除 `name` 外均为可选）：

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

`client.use(middleware, config?, stage?)` 用于注册中间件并返回 `this`（支持链式调用）。可用于 `HttpClient` 和 `WebSocketClient`。`stage` 默认为 `MiddlewareStage.PRE_REQUEST`。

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

或者预先构建一个管道再传入。`middleware` 选项是一个**单个** `IMiddlewareManager`（即 `MiddlewarePipeline` 实例）——**而不是数组**：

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

**`createClient()` / `NetronClient` 没有中间件选项。** 高层的 `createClient()` / `NetronClient` API **不**暴露中间件选项。如需注册中间件，请直接构造 `HttpClient` 或 `WebSocketClient` 并使用 `.use(...)`（或上面的 `middleware` 管道选项）。

## 内置中间件 {#built-in-middleware}

大多数工厂函数都可以从包根路径（`@omnitron-dev/netron-browser`）导入。两个认证**错误**辅助函数仅位于 `/middleware` 子路径上——下文会内联注明。

### `createAuthMiddleware` {#createauthmiddleware}

在 **pre-request** 阶段将认证令牌附加到传出请求。`tokenProvider` 为必填项；其余选项均为可选。可以为 T#176 Cookie 模式提供 `transport` 策略（bearer / cookie / hybrid）；如果省略，则会根据旧版 `headerName` / `tokenPrefix` 选项合成一个 bearer 传输策略。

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
| `headerName` | `'Authorization'` | 旧版仅限 bearer 模式；提供 `transport` 时忽略 |
| `tokenPrefix` | `'Bearer '` | 旧版仅限 bearer 模式；提供 `transport` 时忽略 |
| `skipServices` | `[]` | 要跳过的服务名称 |
| `skipMethods` | `[]` | 要跳过的 `service.method` 组合 |

令牌提供者辅助函数：

- `SimpleTokenProvider(token | () => string | null)` — 封装静态字符串或 getter 函数。
- `StorageTokenProvider(storage, key)` — 从 `localStorage` / `sessionStorage` 读取令牌。

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> 请从 **`/middleware` 子路径**（`@omnitron-dev/netron-browser/middleware`）导入。这两个辅助函数不会从包根路径重新导出。

这是一个处理认证失败的**error** 阶段中间件：遇到 401 时，通过 `AuthenticationClient` 刷新令牌并发出重试信号（HTTP 传输层会重发一次）；403 和 429 则通过回调函数通知。请将其注册在 `ERROR` 阶段。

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
| `authClient` | — | **必填。** 用于刷新的 `AuthenticationClient` |
| `onSessionExpired` | — | 遇到 401 且刷新失败时调用 |
| `onAccessDenied` | — | 遇到 403 时调用，参数为 `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | 遇到 429 时调用，参数为 `retryAfter`（秒） |
| `maxRetries` | `1` | 最大刷新并重试次数 |
| `retryStatusCodes` | `[401]` | 触发刷新并重试的状态码 |
| `emitEvents` | `true` | 在认证客户端上触发事件 |

还提供了一个简写形式：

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

`/middleware` 子路径还导出了分类辅助函数 `errorStatus(error)`、`isAuthError(error)` 和 `isRateLimitError(error)`（其中 `errorStatus` 和 `isAuthError` 也会从 `@omnitron-dev/prism/netron` 重新导出），以及当 `emitEvents: true` 时触发的 `AuthErrorEvents` 事件名称常量。

### `createLoggingMiddleware` {#createloggingmiddleware}

记录请求、响应和错误。会在 `next()` 周围包裹全部三个阶段。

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
| `logRequestPayload` | `false` | 是否包含 `ctx.args` —— 生产环境中请避免开启 |
| `logResponsePayload` | `false` | 是否包含 `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | 跳过列表 |

同时导出的内容还包括：`Logger` 接口、`ConsoleLogger` 类以及 `LogLevel` 类型。

### `createTimingMiddleware` {#createtimingmiddleware}

通过 `performance` API 测量调用耗时，记录到收集器中，并可标记慢调用。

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
| `collector` | — | `MetricsCollector`；内置提供了 `InMemoryMetricsCollector` |
| `onMeasure` | — | 每次调用时触发 `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | 触发慢请求回调的毫秒阈值 |
| `onSlowRequest` | console.warn | 当 `duration > slowThreshold` 时调用 |
| `skipServices` / `skipMethods` | `[]` | 跳过列表 |

同时导出的内容还包括：`MetricsCollector` / `PerformanceMetrics` 类型以及 `InMemoryMetricsCollector`（位于包根路径）。如需观察发出的 `performance.measure` 条目，还可以使用 `createPerformanceObserver(cb)`，该函数仅从 `/middleware` 子路径（`@omnitron-dev/netron-browser/middleware`）导出，未在包根路径导出。

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

这是一个 **error** 阶段中间件，用于将抛出的错误规范化为统一的 `NormalizedError` 结构，并（可选地）将错误码映射为面向用户的提示消息。

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
} from '@omnitron-dev/netron-browser';

client.use(createErrorTransformMiddleware({
  errorMessages: CommonErrorMessages,
  includeStack:  false,
  onError: (normalized) => Sentry.captureException(normalized),
}));
```

| 选项 | 默认值 | 说明 |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | 使用规范化后的错误调用 |
| `includeStack` | `true` | 是否包含 `error.stack` |
| `includeContext` | `true` | 是否包含 `service` / `method` |
| `errorMessages` | `{}` | 错误码到提示消息的映射表 |
| `skipServices` / `skipMethods` | `[]` | 跳过列表 |

同时导出的内容还包括：`defaultErrorTransformer`、`CommonErrorMessages`，以及类型守卫 `isRetryableError`、`isClientError` 和 `isServerError`。

### `createCsrfMiddleware` {#createcsrfmiddleware}

用于 Cookie 模式认证（T#176）的 pre-request 中间件。它会读取 CSRF Cookie 并将其回显到 `X-CSRF-Token` 请求头中（双重提交）。在非浏览器环境或 Cookie 尚未设置时不会执行任何操作。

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
| `skipMethods` | `[]` | 服务端已豁免的 `service.method` 组合 |

在使用 Cookie 令牌传输策略时，请将其与 `createAuthMiddleware` 一同注册；bearer 模式无需此中间件。

## 自定义中间件 {#custom-middleware}

任何 `(ctx, next)` 函数都可以作为中间件使用。在 `next()` 之前读写 `ctx.request.headers`；在 `next()` 之后检查 `ctx.response` / `ctx.error`。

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

**在命中缓存时跳过传输层**（设置 `skipRemaining` 并填充 `ctx.response`）：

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

**为 Sentry 标记错误标签**（注册在 `ERROR` 阶段）：

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(error);
    });
    throw error;                   // re-throw
  }
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**通过配置限制仅作用于特定服务/方法**：

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## 执行顺序规则 {#ordering-rules}

在同一阶段内，`priority` 数值越低越先执行（默认为 `100`）。服务作用域和方法作用域的中间件会与全局中间件合并，然后整体按优先级重新排序。一个典型的顺序如下：

| 阶段 | 优先级 | 中间件 | 原因 |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | 在传输层之前附加令牌 |
| pre-request | 20 | CSRF | 附加 CSRF 请求头（Cookie 模式） |
| pre-request | 30 | Timing（开始） | 包裹整个调用过程 |
| pre-request | 50 | Tenant / context | 其他请求属性 |
| post-response | 30 | Logging | 最终日志输出 |
| post-response | 50 | Timing（记录） | 记录延迟耗时 |
| error | 10 | Auth error handler | 遇到 401 时刷新并重试 |
| error | 100 | Error transform | 规范化抛出的错误 |
| error | 200 | Sentry | 上报错误后重新抛出 |

## 非中间件能力 {#not-middleware}

某些*看起来*像中间件的能力在此包中是在其他地方配置的——请勿为它们寻找中间件工厂函数。

### 重试 — `HttpClient` 选项 {#retry--an-httpclient-option}

请求重试**不是**中间件。它是 `HttpClient` 的内置选项：设置 `retry: true` 和 `maxRetries`。退避策略为指数退避（`2^n × 1000ms`），并且**仅适用于 HTTP 传输层**。

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

完整客户端选项请参阅[浏览器客户端](./browser.md)。

### 熔断与缓存 — 链式 HTTP 接口 {#circuit-breaking--caching--the-fluent-http-interface}

熔断和响应缓存位于**高级链式 HTTP 接口**（`HttpRemotePeer` / `FluentInterface`，与 `@omnitron-dev/netron-http-core` 接口面一致）中，而不是在中间件管道中：

- **缓存** — `HttpCacheManager`、`CacheOptions`（以及单次调用的 `.cache({ ... })` 链式构建器）。
- **熔断** — `CircuitBreakerOptions`。
- **链式重试** — 带有 `attempts` 字段的 `RetryOptions`（例如 `.retry({ attempts: 3 })`）。注意这里的 `attempts` 字段是*链式*重试选项——它与上文 `HttpClient` 的 `retry`/`maxRetries` 选项无关，且并不存在重试中间件。

这些内容会从包根路径导出以供高级场景使用（`HttpCacheManager`、`RetryManager`、`FluentInterface`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）。它们在链式接口文档中进行了说明，此处不作展开。

## 最佳实践 {#best-practices}

- **始终使用 `await next()`。** 触发后不等待（fire-and-forget）会破坏执行顺序并丢失响应/错误。
- **在写入前先初始化 `ctx.request.headers`。** 两者都可能为 `undefined`（`ctx.request ??= {}; ctx.request.headers ??= {}`）。
- **除非你确实完成了恢复，否则在错误中间件中重新抛出错误**——吞掉错误会掩盖故障。
- **为你的中间件命名。** `config.name` 会出现在管道的单中间件指标（`getMetrics()`）中。
- **不要在生产环境中记录载荷（payload）。** 保持 `logRequestPayload` 关闭，或对敏感调用使用 `skipServices` / `skipMethods`。

## 另请参阅 {#see-also}

- [浏览器客户端](./browser.md) — 包含 `retry` / `maxRetries` 在内的 `HttpClient` 选项
- [认证](./auth.md) — `AuthenticationClient`、令牌传输策略、Cookie 模式
- [错误处理](./errors.md) — 错误类型与错误码
- [传输层](./transports.md) — 中间件所封装的底层机制
