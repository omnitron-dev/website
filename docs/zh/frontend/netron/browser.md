---
sidebar_position: 3
id: "zh/frontend/netron/browser"
slug: "/zh/docs/frontend/netron/browser"
title: "netron-browser 浏览器客户端"
description: "面向浏览器优化的 Netron RPC 客户端 —— 支持 HTTP / WebSocket / 多后端。"
locale: "zh"
canonicalId: "frontend/netron/browser"
canonicalSha256: "532689123ac67d99"
---

# netron-browser 浏览器客户端 {#netron-browser}

`@omnitron-dev/netron-browser` 是面向 Titan 服务的**框架无关浏览器 RPC 客户端**。它提供双传输层（HTTP + WebSocket）、类型安全的服务代理、中间件管道（鉴权 / 日志 / 计时 / 错误转换 / CSRF）、支持缓存 / 重试 / 熔断的可选流式 HTTP 接口、支持跨标签页同步的 `AuthenticationClient`，以及在需要与多个 Netron 服务器通信时使用的多后端连接池。

> **适用于任何前端框架。** Vanilla JS、Vue、Svelte、Solid、
> Angular、Lit、React、Web Workers、Electron 渲染进程 ——
> 只要支持 `import` ES 模块的地方均可使用，不绑定 React。
> 如需 React 专用的 hooks / provider / 缓存集成，请参阅
> [netron-react](./react.md) —— 它是构建在此包之上的**可选**封装层。
>
> **服务端**位于 Titan 的
> `@omnitron-dev/titan/netron` 中（支持全部四种传输方式）。请将此客户端与该服务端配合使用。

已基于 `packages/netron-browser/src/` 验证。

```bash
pnpm add @omnitron-dev/netron-browser
```

## 架构 {#architecture}

```mermaid
flowchart TB
  subgraph App["Your app"]
    Code["Code calls client.service(...)"]
  end

  subgraph Client["NetronClient"]
    Proxy[Service proxy]
    MW[Middleware pipeline<br/>auth / logging / timing / CSRF]
    Auth[AuthenticationClient]
    Transport{Transport selector}
  end

  subgraph Transports
    HTTP[HttpClient<br/>fetch + retry option]
    WS[WebSocketClient<br/>persistent + reconnect]
  end

  Code --> Proxy
  Proxy --> MW
  MW --> Auth
  Auth --> Transport
  Transport -- 'http' --> HTTP
  Transport -- 'websocket' --> WS

  HTTP --> Server[(Netron server<br/>HTTP transport)]
  WS --> Server2[(Netron server<br/>WS transport)]
```

> 缓存、更丰富的重试策略以及熔断机制**并不**在调用管道中 ——
> 它们位于可选的[流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)中，
> 可通过 `peer.queryFluentInterface(...)` 获取。

## 快速开始 {#quick-start}

```typescript
import { createClient, WebSocketClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'http://localhost:3000',
  transport: 'http',
});

await client.connect();

// 1. Direct invocation
const result = await client.invoke('calculator', 'add', [2, 3]);

// 2. Type-safe proxy
interface Calculator {
  add(a: number, b: number): Promise<number>;
}

const calc = client.service<Calculator>('calculator');
const sum  = await calc.add(2, 3);

// 3. Same call over WebSocket
const ws = new WebSocketClient({ url: 'wss://api.example.com/rpc', enableServiceDiscovery: true });
await ws.connect();
try {
  const liveSum = await ws.invoke('calculator@1.0.0', 'add', [2, 3]);
  console.log(liveSum);
} finally {
  await ws.disconnect();
}
```

## 客户端选项 {#client-options}

```typescript
interface NetronClientOptions {
  url:        string;
  transport?: 'http' | 'websocket';      // default 'http'
  timeout?:   number;                     // ms
  headers?:   Record<string, string>;
  http?: {
    redirect?:   RequestRedirect;
    retry?:      boolean;
    maxRetries?: number;
  };
  websocket?: {
    protocols?:            string | string[];
    reconnect?:            boolean;
    reconnectInterval?:    number;
    maxReconnectAttempts?: number;
  };
}
```

## 传输层 {#transports}

`createClient` 默认选择 HTTP。如需连接二进制 Netron 监听器，请选择 `'websocket'`。无论哪种情况，都需提供绝对路径形式的基地址（base URL）。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

直接使用的 HTTP 客户端仅在客户端启用了重试且该调用声明了 `idempotent: true` 时，才会重试网络故障。取消操作与截止时间（deadline）到期都会终止调用。当服务器返回 HTTP `429` 或 `503` 时，`HttpClient` 会接受未关联请求 ID 的网关拒绝响应（即不含 `id`/`data`/`result` 的 `{ success: false, error: { code, message, details? } }`），解析数值型或 RFC UTC 日期格式的 `Retry-After` 响应头，并将 `retryAfterMs?: number` 附加到抛出的 `HttpRefusalError` 上（当缺少 `Retry-After` 或其格式无效时该字段不设置）；混合格式的 RPC 信封（例如将 Titan 扁平字段 `error: true` 与 `id`、`success`、`data` 或 `result` 混用）会被拒绝并抛出 `InvalidResponseError`。`HttpClient` 与 `WebSocketClient` 都会在 `PRE_REQUEST` 之前捕获当前的 `AuthenticationClient` 会话版本号（session revision），如果会话在发送前发生变化，则会以 `DOMException('Session changed', 'AbortError')` 中止调用。WebSocket 重连会打开一个新连接；仍在已关闭套接字上等待的调用将会被拒绝（reject）。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

有关传输格式（wire format）、握手、重连事件与重试策略，请参阅[传输层](./transports.md)。有关单次读取的缓存与去重，请参阅[流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)。

## 服务代理 —— 类型化 RPC {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):      Promise<User>;
  list(filter: UserFilter):  Promise<User[]>;
  create(input: CreateUser): Promise<User>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>
```

该代理是一个 JavaScript `Proxy`，会将任何属性访问解析为针对目标命名服务的 RPC `invoke(...)` 调用并返回一个 `Promise`（它不会返回 `AsyncIterable` —— 如需通过 WebSocket 进行服务端推送订阅，请使用 `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`、`WebSocketPeer`，或 `@omnitron-dev/netron-react` 中的 `useSubscription`）。无需代码生成 —— 只需共享的 `.d.ts` 类型声明即可。

为避免在服务端与客户端之间重复编写字符串服务名和泛型参数，可直接将 `@omnitron-dev/netron-protocol` 提供的共享 `ServiceDescriptor.of<T>(name, version?)` 传入 `client.service(desc)` 或 `client.invoke(desc, method, args)`：

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { createClient } from '@omnitron-dev/netron-browser';

interface Catalog {
  read(id: string): Promise<string>;
}

const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');

export async function readCatalogItem(url: string, id: string) {
  const client = createClient({ url, transport: 'http' });
  await client.connect();
  return client.service(CatalogDesc).read(id);
}
```

### 服务描述符 {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.name, desc.version, desc.methods
```

适用于构建在运行时检查服务信息的通用 UI。

## 中间件管道 {#middleware-pipeline}

中间件围绕每次调用执行，分为三个阶段：

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

每个中间件都有一个 `priority` —— 在同一阶段内，数值越小越先执行。

### 内置中间件 {#built-in-middleware}

所有内置中间件均为**工厂函数**（`create*`）：

| 中间件 | 阶段 | 用途 |
| ------ | ---- | ---- |
| `createAuthMiddleware` | pre | 从令牌提供者附加 `Authorization: Bearer ...` 请求头 |
| `createLoggingMiddleware` | pre + post + error | 结构化请求/响应日志记录 |
| `createTimingMiddleware` | pre + post | 单次调用耗时指标统计 |
| `createErrorTransformMiddleware` | error | 将传输层错误规范化为统一结构 |
| `createCsrfMiddleware` | pre | 附加 CSRF 双重提交请求头（Cookie 模式） |

> **没有**内置的重试、缓存或熔断中间件。
> 重试是 `HttpClient` 的配置项；缓存与熔断位于[流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)中。
> 另请参阅[中间件 → 非中间件能力](./middleware.md#not-middleware)。

> `createClient(...)` 返回的是 `NetronClient`，它**不**暴露 `.use()` 方法。
> 请直接在 `HttpClient` 或 `WebSocketClient` 上注册中间件。

```typescript
import {
  HttpClient,
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });
http.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
http.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### 自定义中间件 {#custom-middleware}

中间件是一个普通的 `(ctx, next) => Promise<void>` 函数；可通过 `http.use(fn, config?, stage?)`（或 `ws.use(...)`）进行注册：

```typescript
import {
  HttpClient,
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

http.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

完整的上下文结构、执行阶段及注册规则，请参阅[中间件](./middleware.md)。

## 流式 HTTP 接口 —— 缓存、重试与熔断 {#fluent-http-interface--caching-retry-circuit-breaking}

对于基于 HTTP 传输的调用，你可以选择使用**流式接口（fluent interface）**，在不修改中间件管道的情况下获得单次调用粒度的缓存、重试、去重、超时控制等能力。可通过 HTTP peer 的 `queryFluentInterface<T>(...)` 访问（仅限 HTTP 传输；WebSocket 不可用）：

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then call the method:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .api.findById('u_42');
```

每个可链式调用的方法（`.cache()`、`.retry()`、`.timeout()`、`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` 等）都会返回一个可配置的代理；通过 `.api` 访问具体方法（或直接在代理上调用）即可执行。这些配置仅对当前这一次调用生效。

> 这些流式接口原语（`FluentInterface`、`HttpCacheManager`、`RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）均从包根路径重新导出，并与 `@omnitron-dev/netron-http-core` 共享。

### 缓存 {#caching}

缓存功能由流式接口的 `HttpCacheManager` 提供，而非由中间件提供。可通过 `.cache(...)` 为单次调用进行配置：

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

可以将共享的 `HttpCacheManager` 挂载到 peer 上，这样它创建的每个流式接口都会共用同一份缓存与统计信息 —— 并且你可以按**标签（tag）**使缓存失效（数组形式的 `invalidate()` 匹配的是标签而非键）：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意：** `NetronClientOptions.http`（`createClient`）没有内置缓存选项（仅支持 `{ redirect?, retry?, maxRetries? }`）；只有多后端配置 `HttpBackendOptions` 保留了无实际作用的遗留字段 `caching`/`cacheTTL`/`batching`。如需响应缓存，请使用流式接口（`HttpCacheManager`）或 `netron-react` 的查询缓存（请参阅[缓存](./caching.md)）。

`LRUCache`（来自 `@omnitron-dev/netron-browser/utils`）是一个通用的有界缓存工具类 —— 而非请求缓存中间件。

### 重试与熔断 {#retry--circuit-breaking}

流式的 `.retry(...)` 接收一个 `RetryOptions`（默认的 `shouldRetry` 要求 HTTP `429` 以及 `408`、`5xx`、连接重置和超时都必须声明 `idempotent: true` 才会重试；仅 `ECONNREFUSED`/`ENOTFOUND` 等连接前失败会在没有 `idempotent: true` 时重试，且 `TitanError.responseStatus` 的优先级高于已解码的错误码）。`RetryManager` 会遵守服务端返回的 `retryAfterMs` / `details.retryAfter` 等待窗口（若所需等待时间超过 `maxDelay` 或 `2_147_483_647` 毫秒则立即失败），使用带有单次半开探测（half-open probe）的滑动时间戳窗口实现熔断，并隔离观察者（observer）抛出的异常，使监听器错误绝不会导致已提交的调用被重放：

```typescript
// RetryOptions:
//   { attempts, backoff?, initialDelay?, maxDelay?, jitter?,
//     shouldRetry?, onRetry?, attemptTimeout?, factor?, idempotent? }
const user = await users
  .retry({
    attempts:     3,
    backoff:      'exponential',         // 'exponential' | 'linear' | 'constant'
    initialDelay: 500,
    maxDelay:     8_000,
    jitter:       0.1,
    idempotent:   true,                  // allow retrying ambiguous failures
  })
  .api.findById('u_42');
```

熔断通过 `CircuitBreakerOptions` 在 `RetryManager` 上配置并挂载到 peer：

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

// CircuitBreakerOptions:
//   { threshold, windowTime, cooldownTime, successThreshold? }
const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,           // open after 5 failures…
    windowTime:   10_000,      // …within a 10s window
    cooldownTime: 30_000,      // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);
```

当熔断器处于开启（open）状态时，调用会快速失败并抛出 `TitanError`（`code: ErrorCode.SERVICE_UNAVAILABLE`，消息为 `"Circuit breaker is open"`），直到冷却期结束；冷却期结束后会执行一次探测调用，若成功则关闭熔断器。不存在 `CircuitOpenError` 类 —— 请通过 `e.code === ErrorCode.SERVICE_UNAVAILABLE` 进行判断。

## 身份认证 {#authentication}

实际使用的类是 **`AuthenticationClient`**（来自 `@omnitron-dev/netron-browser`）—— 并不存在 `AuthManager`。构造一个实例，将其挂载到传输层客户端上，然后通过 `setAuth()` / `clearAuth()` / `logout()` 驱动认证状态：

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient({
  storage:           new LocalTokenStorage('platform:token'),  // or Session/Memory/Noop
  refreshConfig:     { endpoint: '/auth/refresh' },
  inactivityConfig:  { timeout: 30 * 60_000 },                 // 30 min
  crossTabSync:      { enabled: true },                        // storage-event sync
});

// Attach to the transport (HttpClient / WebSocketClient accept `auth`):
const client = new HttpClient({ url: '/api', auth });

// On sign-in — pass the server's AuthResult:
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clears state
auth.clearAuth();      // local-only clear (no server call)
```

`AuthenticationClient` 的特性包括：

- **令牌存储** —— `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage`（默认）/ `NoopTokenStorage`（Cookie 模式）。
- **自动刷新与会话隔离** —— 通过 `refreshConfig` 在过期前自动调度刷新；`refreshToken()` 会按刷新令牌合并并发刷新请求，并在会话发生变化（`getSessionRevision()`）时中止已被取代的刷新操作。
- **作用域监听** —— `watchAuthScope(auth, onChange)` 会在有效身份或授权权限发生变更时通知缓存持有方，同时忽略常规的同作用域令牌刷新。
- **跨标签页同步** —— 在一个标签页中的登录 / 登出操作会同步至所有已打开的标签页（通过 `storage` 事件）。
- **非活跃超时** —— 在无操作达到 N 毫秒后自动执行 `clearAuth()`（`inactivityConfig`）。
- **事件** —— `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`。

可通过 `auth.getToken()`（同步方法，返回 `string | undefined`）读取当前令牌，并通过 `auth.isAuthenticated()` 检查认证状态。关于存储后端、令牌传输方式与 Cookie 模式的完整参考，请参阅[身份认证](./auth.md)。

## 多后端客户端 {#multi-backend-client}

当应用需要与多个 Netron 服务器通信时 —— 例如分别用于身份认证、媒体服务和数据分析 —— 可将每个服务器封装为 `BackendClient` 并汇入连接池：

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// Backends sit behind one origin, separated by path — a gateway with
// /auth, /media, /analytics under it. One auth client and one middleware
// chain then cover all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth' },
    media:     { path: '/media' },
    analytics: { path: '/analytics' },
  },
  defaultBackend: 'auth',
  routing: {
    // String patterns match by prefix, not as globs.
    patterns: [
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

const users = client.service<UserService>('users');
await users.findById('u_42');        // unrouted → defaultBackend, 'auth'
```

字符串模式按前缀匹配，而非 glob 通配符；如需更复杂的匹配规则，请使用 `RegExp`。不匹配任何规则的调用会路由到 `defaultBackend`，而不会抛出异常。`MultiBackendClient` 与 `BackendPool` 还暴露了 `getQueryScopeRevision()` 和 `onQueryScopeChange(listener)` —— 它们会通过 `watchAuthScope` 自动监听已配置的 `AuthenticationClient` 实例，并在更新或移除后端时递增版本号。若要暂停向某个指定后端发送新调用，同时允许在途（in-flight）调用正常完成（绝不重新路由到其他后端），可在其配置中设置 `draining: true`，或调用 `client.setBackendDraining(name, true)` 并通过 `client.getBackendStatus(name)`（`BackendAdmission`: `{ draining, inFlight }`）检查状态：新发起的调用（包括已持有的服务代理）会立即以 `503` `SERVICE_UNAVAILABLE`（`details: { draining: true }`）拒绝，并停止 HTTP 鉴权/网络重试。

### 健康检查 {#health-checks}

`enableHealthChecks`（默认关闭）和 `healthCheckInterval`（30 秒）会让连接池定期轮询各个后端。这并不会将请求从不健康的后端自动切走 —— 系统没有故障转移（failover）映射，也没有 `onUnhealthy` 策略；发往已宕机后端的调用会像其他普通调用一样失败。

→ 有关路由规则、按后端独立的认证配置及 React provider，请参阅[多后端](./multi-backend.md)。

## 错误 {#errors}

错误对象的形态取决于你所使用的传输层：

- **默认 `HttpClient`**（`createClient({ transport: 'http' })`、`NetronReactClient({ transport: 'http' })` 以及 HTTP `MultiBackendClient`）在服务端拒绝请求时会抛出一个类型为 `HttpRefusalError` 接口的普通 `Error`（`{ status?, code?, details?, retryAfterMs? }`，仅作为类型导出，而非运行时类），并在客户端超时或网络故障时抛出带有 `code: 'TIMEOUT'` 或 `code: 'NETWORK_ERROR'` 的普通 `Error`。在 HTTP RPC 中，`code` 要么是字符串形式的 HTTP 状态码（`'404'`、`'401'`），要么是业务层的 `details.errorCode`。
- **二进制 `WebSocketClient`** 以及更底层的链式 API **`HttpRemotePeer` / `HttpConnection`** 会重构 `TitanError` 实例（包含数值型的 `ErrorCode`），并抛出 `NetworkError` / `TimeoutError`。

使用来自 `@omnitron-dev/netron-browser/middleware` 的 `errorStatus(e)`（或在检查 `e instanceof TitanError` 的同时检查 `(e as HttpRefusalError).status`），即可让代码同时兼容 HTTP 和 WebSocket 两种传输方式：

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById('missing');
} catch (e) {
  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ 完整错误码参考请参见[错误处理](./errors.md)与 [Titan / 错误目录](../../titan/modules/errors-catalog.mdx)。

## 子路径 {#subpaths}

| 子路径 | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | 全部导出内容，包括 `AuthenticationClient`、令牌存储与传输辅助工具、`ConnectionManager`（用于池化 WebSocket 生命周期与重连管理的 `ConnectionManagerState`、`ManagedConnectionState`、`DEFAULT_CONNECTION_MANAGER_CONFIG`）以及 `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | 仅 `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | 仅 `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | 仅 `BackendClient`（仅在首次调用 `connect()`/`invoke()` 时动态加载所配置的传输层） |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`、`createMultiBackendClient`、`MultiBackendClientEvent`（仅按需加载所需的传输层） |
| `@omnitron-dev/netron-browser/middleware` | 所有内置中间件 |
| `@omnitron-dev/netron-browser/packet` | 线协议格式辅助工具（极少直接使用） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 继承体系镜像 |
| `@omnitron-dev/netron-browser/utils` | URL 解析、请求头规范化、`LRUCache`、`calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | 所有公开类型（包括 `BackendAdmission`、`LeaderStatus`） |

本包不存在 `/core`、`/core-tasks`、`/transport` 或 `/routing` 子路径——这些路径描述的是该包并不具备的目录结构，按其中任意路径导入都会解析失败。它们所对应的功能均位于根路径或 `/client` 下。
同样，`AuthenticationClient` 也位于根路径，而非 `/auth` 子路径下。

## 性能特征 {#performance-characteristics}

| 操作 | 开销 |
| --------- | ---- |
| 局域网上的 HTTP RPC | 0.5–2 ms |
| 建立连接后的 WebSocket RPC | 0.1–0.5 ms |
| WS 冷重连 | 100 ms – 1 s（取决于退避策略） |
| 缓存调用（LRU 命中） | ~0.01 ms（无网络开销） |
| 每次调用的中间件开销 | 每个已注册中间件约 ~0.05 ms |
| 代理访问 | 每次属性读取约 ~0.01 ms |

打包体积：根导入经 gzip 压缩后约 20–30 kB。使用子路径导入可仅打包你用到的传输层（仅 HTTP：约 12 kB）。

## 示例 {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` 演示了二进制 WebSocket `ReadableStream` 的消费方式；有关 HTTP、认证与路由的实践方案，请参阅[传输层](./transports.md)、[认证](./auth.md)、[多后端](./multi-backend.md)及[中间件](./middleware.md)。

## 最佳实践 {#best-practices}

- **使用服务代理，而非原始 `invoke`。** 这样类型信息能够端到端传递，重构也更安全。
- **每个后端对应一个客户端实例。** 不要在每次渲染时重新创建，应将客户端视为长生命周期的单例。
- **仅接入一次 `AuthenticationClient`。** 跨标签页同步需要单个实例通过 `storage` 事件共享状态。
- **只缓存幂等的读操作，不缓存写操作。** 变更操作应按标签使缓存失效，而不是写入缓存。
- **先熔断，再重试。** 配置了 `circuitBreaker` 的 `RetryManager` 会在每次尝试前检查熔断器状态，从而在熔断触发时阻止重试循环继续冲击已宕机的后端。
- **显式设置 `timeout`。** 浏览器原生的 fetch 默认实际上没有超时限制；显式将其暴露为 `TimeoutError` 可带来更清晰的客户端体验。
- **限制重连次数。** `maxReconnectAttempts` 可防止标签页在服务端永久中断后无限期尝试重连。

## 反模式 {#anti-patterns}

- **同时在 Cookie 和 localStorage 中存储令牌。** 二选一即可。跨站场景更适合使用 HttpOnly Cookie；同站应用则更适合使用 localStorage + `AuthenticationClient`。
- **每次调用都新建客户端。** 这会使缓存失效、破坏 WebSocket 重连机制并浪费连接资源。
- **笼统地捕获 `Error`。** 这样会丢失带类型的 `code`；请始终检查 `instanceof TitanError`。
- **将 `HttpClient` 的 `retry` 选项与链式 `.retry(...)` 叠加使用。** 双重重试会成倍放大故障负载；请只选择其中一层。
- **设置 `maxReconnectAttempts: Infinity`。** 当服务端真正宕机时，每个标签页都会永久维持并不断发起重连。

## 另请参阅 {#see-also}

- [netron-react](./react.md) — 基于此客户端构建的 React Hooks
- [Titan / Netron](../../titan/netron.md) — 服务端
- [Titan / 错误目录](../../titan/modules/errors-catalog.mdx) — 类型化错误
- [Prism](../prism/index.md) — 与此客户端配套使用的 UI 组件
