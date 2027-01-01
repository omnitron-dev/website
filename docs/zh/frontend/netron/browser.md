---
sidebar_position: 3
id: "zh/frontend/netron/browser"
slug: "/zh/docs/frontend/netron/browser"
title: "netron-browser 浏览器客户端"
description: "面向浏览器优化的 Netron RPC 客户端——支持 HTTP / WebSocket / 多后端。"
locale: "zh"
canonicalId: "frontend/netron/browser"
canonicalSha256: "793f21b5d952d238"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` 是面向 Titan 服务的**框架无关浏览器 RPC 客户端**。它支持双传输协议（HTTP + WebSocket）、类型安全的服务代理、中间件管道（鉴权 / 日志 / 计时 / 错误转换 / CSRF）、用于缓存 / 重试 / 熔断的可选流式 HTTP 接口、支持跨标签页同步的 `AuthenticationClient`，以及在需要连接多个 Netron 服务器时使用的多后端连接池。

> **适用于任意前端框架。** 原生 JS、Vue、Svelte、Solid、
> Angular、Lit、React、Web Workers、Electron 渲染进程——
> 只要支持 `import` ES 模块即可使用，不与 React 绑定。
> 若需 React 专属的 Hooks / Provider / 缓存集成，请参阅
> [netron-react](./react.md)——它是构建在本包之上的**可选**封装层。
>
> **服务端**位于 Titan 的 `@omnitron-dev/titan/netron` 中（支持全部四种传输协议）。
> 请将该客户端与该服务端配合使用。

已对照 `packages/netron-browser/src/` 验证。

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

> 缓存、更丰富的重试策略以及熔断**并不**位于调用管道中——它们位于
> 可选的[流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)中，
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

`createClient` 默认选择 HTTP。若要连接二进制 Netron 监听器，请选择 `'websocket'`。无论使用哪种传输协议，都需传入绝对基础 URL。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

直接使用的 HTTP 客户端仅在客户端启用了重试且该次调用声明了 `idempotent: true` 时，才会对网络故障进行重试。取消操作与截止时间到期都会终止调用。当服务器返回 HTTP `429` 或 `503` 时，`HttpClient` 会接受未关联的网关拒绝响应（即不含 `id`/`data`/`result` 的 `{ success: false, error: { code, message, details? } }`），解析数字或 RFC-UTC 日期格式的 `Retry-After` 响应头，并将 `retryAfterMs?: number` 附加到抛出的 `HttpRefusalError` 上（当缺少 `Retry-After` 或格式无效时不设置该属性）；混合 RPC 封装格式（例如 Titan 扁平格式的 `error: true` 与 `id`、`success`、`data` 或 `result` 混用）会被拒绝并抛出 `InvalidResponseError`。`HttpClient` 和 `WebSocketClient` 都会在 `PRE_REQUEST` 之前捕获当前的 `AuthenticationClient` 会话修订号（session revision），如果在发送前会话发生变更，则会以 `DOMException('Session changed', 'AbortError')` 中止请求。WebSocket 重连会打开新的连接；此前在已关闭套接字上仍处于挂起状态的调用将被拒绝。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

有关传输协议格式、握手过程、重连事件与重试策略，请参阅[传输层](./transports.md)。关于单次读取的缓存与去重，请参阅[流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)。

## 服务代理——类型化 RPC {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):                    Promise<User>;
  list(filter: UserFilter):                Promise<User[]>;
  create(input: CreateUser):               Promise<User>;
  subscribe(filter: UserFilter):           AsyncIterable<UserEvent>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>

for await (const evt of users.subscribe({ tier: 'pro' })) {
  console.log(evt);                       // streamed over WS
}
```

该代理是一个 `Proxy` 对象，会将任意属性访问解析为对指定服务的 RPC 调用。无需代码生成——共享的 `.d.ts` 类型声明即已足够。

为避免在服务端与客户端之间重复书写字符串形式的服务名和泛型参数，可以直接将来自 `@omnitron-dev/netron-protocol` 的共享 `ServiceDescriptor.of<T>(name, version?)` 传入 `client.service(desc)` 或 `client.invoke(desc, method, args)`：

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
// desc.methods, desc.subscriptions, desc.types, ...
```

这在构建需要在运行时自省服务的通用 UI 时非常有用。

## 中间件管道 {#middleware-pipeline}

中间件围绕每次调用运行，分为三个阶段：

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

每个中间件都有一个 `priority`——在同一阶段内，数值越小越先执行。

### 内置中间件 {#built-in-middleware}

所有内置中间件均为**工厂函数**（`create*`）：

| 中间件 | 阶段 | 用途 |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | 从令牌提供程序附加 `Authorization: Bearer ...` |
| `createLoggingMiddleware` | pre + post + error | 结构化请求/响应日志 |
| `createTimingMiddleware` | pre + post | 单次调用耗时指标 |
| `createErrorTransformMiddleware` | error | 将传输错误规范化为统一格式 |
| `createCsrfMiddleware` | pre | 附加 CSRF 双重提交请求头（Cookie 模式） |

> 这里**没有**重试、缓存或熔断器中间件。
> 重试是 `HttpClient` 的配置项；缓存与熔断位于
> [流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)中。
> 请参阅[中间件 → 非中间件能力](./middleware.md#not-middleware)。

> `createClient(...)` 返回的 `NetronClient` **并未**暴露 `.use()` 方法。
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

中间件是一个普通的 `(ctx, next) => Promise<void>` 函数；
可通过 `http.use(fn, config?, stage?)`（或 `ws.use(...)`）进行注册：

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

有关完整的上下文结构、执行阶段及注册规则，请参阅[中间件](./middleware.md)。

## 流式 HTTP 接口——缓存、重试与熔断 {#fluent-http-interface--caching-retry-circuit-breaking}

对于 HTTP 传输调用，你可以选择启用**流式接口**（fluent interface），在不改动中间件管道的情况下为单次调用增加缓存、重试、去重、超时等能力。可通过 HTTP 对端实例的 `peer.queryFluentInterface<T>(...)` 获取该接口（仅支持 HTTP 传输，WebSocket 下不可用）：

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

每个可链式调用的方法（`.cache()`、`.retry()`、`.timeout()`、`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` 等）都会返回一个可配置的代理；通过 `.api` 访问目标方法（或直接在代理上调用）即可执行请求。相关配置仅对该次调用生效。

> 流式接口原语（`FluentInterface`、`HttpCacheManager`、`RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）均从包根路径重新导出，并与 `@omnitron-dev/netron-http-core` 共享。

### 缓存 {#caching}

缓存由流式接口的 `HttpCacheManager` 提供，而非由中间件实现。可通过 `.cache(...)` 为单次调用配置缓存：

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

可以将一个共享的 `HttpCacheManager` 挂载到对端实例上，这样它创建的所有流式接口都会共用同一份缓存与统计信息——同时还支持按**标签（tag）**失效（数组形式的 `invalidate()` 匹配的是标签而非缓存键）：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意：** `createClient` 中的 `http.caching` / `http.cacheTTL` 选项当前不生效——基础 `HttpClient` 并不执行缓存。请使用流式接口（或 netron-react 的查询缓存——参阅[缓存](./caching.md)）来实现响应缓存。

`LRUCache`（来自 `@omnitron-dev/netron-browser/utils`）是一个通用的有界缓存工具——而非请求缓存中间件。

### 重试与熔断 {#retry--circuit-breaking}

流式接口的 `.retry(...)` 接收一个 `RetryOptions`（默认的 `shouldRetry` 要求 HTTP `429` 以及 `408`、`5xx`、连接重置和超时均需声明 `idempotent: true`；仅 `ECONNREFUSED`/`ENOTFOUND` 等建立连接前的故障无需 `idempotent: true` 即可重试，且 `TitanError.responseStatus` 优先级高于解码后的状态码）。`RetryManager` 会遵循服务端返回的 `retryAfterMs` / `details.retryAfter` 等待窗口（若所需等待时间超过 `maxDelay` 或 `2_147_483_647` ms，则立即失败），使用带单次半开（half-open）探测的滚动时间窗口来实现熔断，并隔离观察者异常，确保监听器报错绝不会重放已提交的调用：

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

熔断器通过在 `RetryManager` 中配置 `CircuitBreakerOptions` 并将其挂载到对端实例来启用：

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

当熔断器处于打开（open）状态时，调用会快速失败并抛出 `TitanError`（`code: ErrorCode.SERVICE_UNAVAILABLE`，消息为 `"Circuit breaker is open"`），直到冷却期结束；冷却期结束后会执行一次探测调用，若成功则关闭熔断器。不存在 `CircuitOpenError` 类——请检查 `e.code === ErrorCode.SERVICE_UNAVAILABLE`。

## 身份认证 {#authentication}

实际的类名为 **`AuthenticationClient`**（来自 `@omnitron-dev/netron-browser`）——不存在 `AuthManager`。构造其实例、将其挂载到传输客户端，然后通过 `setAuth()` / `clearAuth()` / `logout()` 驱动认证状态：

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

- **令牌存储** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage`（默认）/ `NoopTokenStorage`（Cookie 模式）。
- **自动刷新与会话隔离** — 通过 `refreshConfig` 在过期前调度刷新；`refreshToken()` 会按刷新令牌合并并发刷新请求，并在会话变更时（`getSessionRevision()`）中止被取代的刷新操作。
- **作用域监听** — `watchAuthScope(auth, onChange)` 会在有效身份或权限发生变更时通知缓存持有方，同时忽略同一作用域下的常规刷新。
- **跨标签页同步** — 在一个标签页中的登录 / 登出操作会同步传播到所有已打开的标签页（通过 `storage` 事件实现）。
- **不活动超时** — 在无活动达到 N 毫秒后自动执行 `clearAuth()`（`inactivityConfig`）。
- **事件** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`。

使用 `auth.getToken()`（同步返回 `string | undefined`）读取当前令牌，并使用 `auth.isAuthenticated()` 检查认证状态。有关完整参考——包括存储后端、令牌传输方式、Cookie 模式——请参阅[身份认证](./auth.md)。

## 多后端客户端 {#multi-backend-client}

当应用需要与多个 Netron 服务器通信时——例如一个负责身份认证、一个负责媒体、一个负责数据分析——可将每个后端封装为 `BackendClient` 并放入连接池中统一管理：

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

字符串模式按前缀匹配，而非 glob 通配符；更复杂的匹配可使用 `RegExp`。未命中任何规则的调用会路由至 `defaultBackend`，而不会抛出异常。`MultiBackendClient` 和 `BackendPool` 还暴露了 `getQueryScopeRevision()` 和 `onQueryScopeChange(listener)`——它们会自动通过 `watchAuthScope` 监听已配置的 `AuthenticationClient` 实例，并在后端更新或移除时递增修订号。若需暂停向某个具名后端发起新调用同时允许在途调用正常完成（绝不改道至其他后端），可在其配置中设置 `draining: true` 或调用 `client.setBackendDraining(name, true)`，并通过 `client.getBackendStatus(name)`（`BackendAdmission`: `{ draining, inFlight }`）查看状态：新调用（包括已持有的服务代理发起的调用）会立即以 `503` `SERVICE_UNAVAILABLE`（`details: { draining: true }`）拒绝，并停止 HTTP 鉴权/网络重试。

### 健康检查 {#health-checks}

`enableHealthChecks`（默认关闭）和 `healthCheckInterval`（30 秒）可让连接池定期轮询各后端的健康状态。连接池不会将请求从不健康的后端改道至其他后端——这里没有故障转移映射表，也没有 `onUnhealthy` 策略；发往已宕机后端的调用会像普通调用一样失败。

→ 有关路由规则、按后端独立认证以及 React Provider，请参阅[多后端](./multi-backend.md)。

## 错误处理 {#errors}

服务端的 `TitanError` 子类到达客户端时仍保持相同的类实例——传输格式会保留其构造函数名称与 `code`：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:        return null;
    case ErrorCode.UNAUTHORIZED:     return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ 有关完整的错误码参考，请参阅[Titan / 错误目录](../../titan/modules/errors-catalog.mdx)。

## 子路径 {#subpaths}

| 子路径 | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | 全部导出内容，包括 `AuthenticationClient`、令牌存储与传输辅助工具、`ConnectionManager`（用于池化 WebSocket 生命周期/重连管理的 `ConnectionManagerState`、`ManagedConnectionState`、`DEFAULT_CONNECTION_MANAGER_CONFIG`）以及 `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`HttpRefusalError`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | 仅 `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | 仅 `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | 仅 `BackendClient`（仅在首次调用 `connect()`/`invoke()` 时动态加载所配置的传输层） |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`、`createMultiBackendClient`、`MultiBackendClientEvent`（按需仅加载所需的传输层） |
| `@omnitron-dev/netron-browser/middleware` | 所有内置中间件 |
| `@omnitron-dev/netron-browser/packet` | 线缆格式辅助工具（很少直接使用） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 层级镜像 |
| `@omnitron-dev/netron-browser/utils` | URL 解析、请求头规范化、`LRUCache`、`calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | 所有公共类型（包括 `BackendAdmission`、`LeaderStatus`） |

不存在 `/core`、`/core-tasks`、`/transport` 或 `/routing` 子路径——这些条目描述的是该包并不具备的目录结构，按其中任意路径导入都会导致解析失败。它们所指代的内容位于根导出或 `/client` 下。同样，`AuthenticationClient` 也位于根导出下，而非 `/auth` 子路径下。

## 性能特征 {#performance-characteristics}

| 操作 | 开销 |
| --------- | ---- |
| 局域网上的 HTTP RPC | 0.5–2 ms |
| 连接建立后的 WebSocket RPC | 0.1–0.5 ms |
| 冷启动后的 WS 重连 | 100 ms – 1 s（取决于退避策略） |
| 缓存调用（LRU 命中） | ~0.01 ms（无网络请求） |
| 每次调用的中间件开销 | 每个已注册中间件 ~0.05 ms |
| 代理访问 | 每次属性读取 ~0.01 ms |

打包体积：根导入经 gzip 压缩后约为 20–30 kB。使用子路径导入可仅打包您所需的传输层（仅 HTTP 约为 12 kB）。

## 示例 {#examples}

该包在 `packages/netron-browser/examples/` 下附带了可运行的示例，涵盖：

- 基本 HTTP 用法
- WebSocket 订阅
- 认证流程
- 多后端路由
- 自定义中间件

## 最佳实践 {#best-practices}

- **使用服务代理，而非原始 `invoke`。** 类型可完整透传，重构也更加安全。
- **每个后端对应一个客户端实例。** 不要在每次渲染时重新创建——请将客户端视为长生命周期单例。
- **仅连接一次 `AuthenticationClient`。** 跨标签页同步需要单个实例通过 `storage` 事件共享状态。
- **仅缓存幂等读操作，不要缓存写操作。** 变更操作应按标签失效缓存，而不是写入缓存。
- **先断路，后重试。** 配置了 `circuitBreaker` 的 `RetryManager` 会在每次尝试前检查断路器状态，因此已触发的断路器可以防止重试循环持续冲击已宕机的后端。
- **显式设置 `timeout`。** 浏览器 `fetch` 默认几乎没有超时限制；显式超时可将其呈报为 `TimeoutError`，从而提供清晰的客户端用户体验。
- **限制重连次数。** `maxReconnectAttempts` 可防止标签页在发生永久性中断后无限期尝试连接。

## 反模式 {#anti-patterns}

- **同时将令牌存储在 Cookie 和 localStorage 中。** 请二选一。跨站点上下文更适合使用 HttpOnly Cookie；同站点应用更适合使用 localStorage + `AuthenticationClient`。
- **每次调用新建客户端。** 这会使缓存失效、破坏 WS 重连机制并浪费连接资源。
- **笼统地捕获 `Error`。** 会丢失带类型的 `code`；应始终使用 `instanceof TitanError` 进行判断。
- **将 `HttpClient` 的 `retry` 选项与链式调用 `.retry(...)` 叠加使用。** 双重重试会放大故障负载；请只选择其中一层。
- **`maxReconnectAttempts: Infinity`。** 当服务器确实宕机时，每个标签页都会永久保持连接尝试。

## 另请参阅 {#see-also}

- [netron-react](./react.md) — 基于此客户端构建的 React Hooks
- [Titan / Netron](../../titan/netron.md) — 服务端
- [Titan / 错误目录](../../titan/modules/errors-catalog.mdx) — 类型化错误
- [Prism](../prism/index.md) — 与此客户端配套使用的 UI 组件
