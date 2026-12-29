---
sidebar_position: 3
id: "zh/frontend/netron/browser"
slug: "/zh/docs/frontend/netron/browser"
title: "netron-browser 浏览器客户端"
description: "面向浏览器的优化型 Netron RPC 客户端 — 支持 HTTP / WebSocket 与多后端模式。"
locale: "zh"
canonicalId: "frontend/netron/browser"
canonicalSha256: "77feb15a449c9a08"
---

# netron-browser 浏览器客户端 {#netron-browser}

`@omnitron-dev/netron-browser` 是面向 Titan 服务的**框架无关浏览器端 RPC 客户端**。它提供双传输支持（HTTP + WebSocket）、类型安全的服务代理、中间件管道（鉴权 / 日志 / 耗时统计 / 错误转换 / CSRF）、用于缓存 / 重试 / 熔断的可选流式 HTTP 接口、支持跨标签页同步的 `AuthenticationClient`，以及用于对接多个 Netron 服务器的多后端连接池。

> **适用于任何前端框架。** 原生 JS、Vue、Svelte、Solid、Angular、Lit、React、Web Worker、Electron 渲染进程——只要能通过 `import` 引入 ES 模块的场景均可使用，不绑定 React。如需 React 专属的 Hook / Provider / 缓存集成，请参阅 [netron-react](./react.md) —— 它是构建在本包之上的**可选**扩展层。
>
> **服务端**位于 Titan 内部的 `@omnitron-dev/titan/netron`（支持全部四种传输方式），请将该客户端与该服务端配合使用。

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

> 缓存、更丰富的重试策略以及熔断**并不**位于调用管道中 —— 它们位于可通过 `peer.queryFluentInterface(...)` 访问的可选[流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)中。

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

`createClient` 默认选用 HTTP。若对接二进制 Netron 监听器，请选择 `'websocket'`。无论哪种传输方式，都需要提供绝对路径的基础 URL。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

直接使用的 HTTP 客户端仅在客户端启用了重试且该次调用声明了 `idempotent: true` 时，才会在网络故障时进行重试。取消操作或截止时间（deadline）到期会直接终止调用。当服务端返回 HTTP `429` 或 `503` 时，`HttpClient` 会解析数字格式或 RFC-UTC 日期格式的 `Retry-After` 响应头，并将 `retryAfterMs?: number` 附加到抛出的 `RefusalError` 上。`HttpClient` 和 `WebSocketClient` 都会在 `PRE_REQUEST` 之前捕获当前的 `AuthenticationClient` 会话修订号（session revision），若在发送前会话发生变更，则会以 `DOMException('Session changed', 'AbortError')` 中止调用。WebSocket 重连会建立一条新连接；在已关闭的套接字上仍处于等待状态的调用将会被拒绝。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

有关传输格式、握手流程、重连事件与重试策略，请参阅[传输层](./transports.md)。有关单次读取的缓存与请求去重，请参阅[流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)。

## 服务代理 — 类型化 RPC {#service-proxies--typed-rpc}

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

该代理是一个 `Proxy` 对象，会将任意属性访问解析为针对指定命名服务的 RPC 调用。无需代码生成 —— 共享的 `.d.ts` 类型声明即已足够。

为避免在服务端与客户端之间重复书写字符串服务名和泛型参数，可将 `@omnitron-dev/netron-protocol` 提供的共享 `ServiceDescriptor.of<T>(name, version?)` 直接传给 `client.service(desc)` 或 `client.invoke(desc, method, args)`：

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

适用于构建在运行时检视服务信息的通用 UI。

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

每个中间件都带有 `priority` 属性 —— 在所属阶段内，数值越小越先执行。

### 内置中间件 {#built-in-middleware}

所有内置中间件均为**工厂函数**（`create*`）：

| 中间件 | 阶段 | 用途 |
| ------ | ---- | ---- |
| `createAuthMiddleware` | pre | 从令牌提供器获取并附加 `Authorization: Bearer ...` |
| `createLoggingMiddleware` | pre + post + error | 结构化的请求/响应日志记录 |
| `createTimingMiddleware` | pre + post | 单次调用耗时指标统计 |
| `createErrorTransformMiddleware` | error | 将传输层错误规范化为统一结构 |
| `createCsrfMiddleware` | pre | 附加 CSRF 双重提交请求头（Cookie 模式） |

> 系统中**不存在**重试、缓存或熔断中间件。重试属于 `HttpClient` 的配置项；缓存与熔断则位于[流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)中。请参阅[中间件 → 非中间件能力](./middleware.md#not-middleware)。

> `createClient(...)` 返回的 `NetronClient` 并**不**暴露 `.use()` 方法。请直接在 `HttpClient` 或 `WebSocketClient` 上注册中间件。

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

中间件就是一个普通的 `(ctx, next) => Promise<void>` 函数；可通过 `http.use(fn, config?, stage?)`（或 `ws.use(...)`）进行注册：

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

有关完整的上下文结构、阶段划分及注册规则，请参阅[中间件](./middleware.md)。

## 流式 HTTP 接口 — 缓存、重试与熔断 {#fluent-http-interface--caching-retry-circuit-breaking}

针对 HTTP 传输的调用，你可以选择启用**流式接口**（fluent interface），在不触碰中间件管道的前提下为单次调用增加缓存、重试、去重、超时控制等能力。它通过 HTTP 对等端（peer）的 `queryFluentInterface<T>(...)` 获取（仅限 HTTP 传输；WebSocket 下不可用）：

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

每个可链式调用的方法（`.cache()`、`.retry()`、`.timeout()`、`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` 等）都会返回一个可配置的代理对象；通过访问 `.api` 上的方法（或直接在代理上调用）即可触发执行。所配置的参数仅对当次调用生效。

> 这些流式原语（`FluentInterface`、`HttpCacheManager`、`RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）均从本包根路径重新导出，并与 `@omnitron-dev/netron-http-core` 共享。

### 缓存 {#caching}

缓存由流式接口的 `HttpCacheManager` 提供，而非通过中间件实现。可使用 `.cache(...)` 为单次调用配置缓存：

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

可以将一个共享的 `HttpCacheManager` 挂载到对等端上，使它创建的每一个流式接口共用同一套缓存与统计信息 —— 这样还能按**标签**（tag）使缓存失效（`invalidate()` 的数组形式匹配的是标签，而非缓存键）：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意：** `createClient` 中的 `http.caching` / `http.cacheTTL` 选项目前不产生实际作用 —— 基础 `HttpClient` 不会执行缓存。如需响应缓存，请使用流式接口（或 netron-react 的查询缓存 —— 请参阅[缓存](./caching.md)）。

`LRUCache`（来自 `@omnitron-dev/netron-browser/utils`）是一个通用的有界缓存工具类 —— 并非请求缓存中间件。

### 重试与熔断 {#retry--circuit-breaking}

流式 `.retry(...)` 接收 `RetryOptions`（默认的 `shouldRetry` 要求 HTTP `429` 以及 `408`、`5xx`、连接重置和超时均需设置 `idempotent: true`；仅 `ECONNREFUSED`/`ENOTFOUND` 等连接建立前的失败无需 `idempotent: true` 即可重试，且 `TitanError.responseStatus` 优先于解码后的错误码）。`RetryManager` 会遵循服务端返回的 `retryAfterMs` / `details.retryAfter` 退避窗口（若所需等待时间超过 `maxDelay` 或 `2_147_483_647` ms 则立即失败），采用带有单次半开探测（half-open probe）的滚动时间戳窗口进行熔断，并隔离观察者回调异常，确保监听器错误绝不会导致已提交的调用被重放：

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

熔断可通过 `CircuitBreakerOptions` 配置在 `RetryManager` 上，并将其挂载到对等端：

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

当熔断器处于打开（open）状态时，调用会以 `TitanError`（`code: ErrorCode.SERVICE_UNAVAILABLE`，消息为 `"Circuit breaker is open"`）快速失败，直至冷却时间结束；冷却结束后会放行一次探测请求，成功即关闭熔断器。不存在 `CircuitOpenError` 类 —— 请通过 `e.code === ErrorCode.SERVICE_UNAVAILABLE` 进行判断。

## 身份认证 {#authentication}

实际提供的类是 **`AuthenticationClient`**（来自 `@omnitron-dev/netron-browser`）—— 并不存在 `AuthManager`。实例化一个认证客户端并挂载到传输客户端上，然后通过 `setAuth()` / `clearAuth()` / `logout()` 驱动其状态：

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

- **令牌存储** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage`（默认） / `NoopTokenStorage`（Cookie 模式）。
- **自动刷新与会话隔离** — 通过 `refreshConfig` 在过期前自动调度刷新；`refreshToken()` 会按刷新令牌合并并发请求，并在会话变更时中止已被取代的刷新操作（`getSessionRevision()`）。
- **作用域监听** — `watchAuthScope(auth, onChange)` 在有效身份或权限发生变更时通知缓存持有方，同时忽略同作用域内的常规刷新。
- **跨标签页同步** — 在一个标签页中的登录 / 登出操作会同步至所有已打开的标签页（通过 `storage` 事件）。
- **非活跃超时** — 在连续 N 毫秒无活动后自动执行 `clearAuth()`（`inactivityConfig`）。
- **事件机制** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`。

可使用 `auth.getToken()`（同步方法，返回 `string | undefined`）读取当前令牌，并使用 `auth.isAuthenticated()` 检查认证状态。有关存储后端、令牌传输方式与 Cookie 模式的完整参考，请参阅[身份认证](./auth.md)。

## 多后端客户端 {#multi-backend-client}

当应用需要同时与多个 Netron 服务器通信时（例如分别负责身份认证、媒体服务和数据分析），可将每个服务器封装为 `BackendClient` 并纳入连接池统一管理：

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

字符串模式按前缀进行匹配，而非通配符（glob）；如需更复杂的匹配规则，请使用 `RegExp`。未匹配任何规则的调用将路由至 `defaultBackend`，而不会直接抛出异常。`MultiBackendClient` 和 `BackendPool` 还暴露了 `getQueryScopeRevision()` 与 `onQueryScopeChange(listener)` —— 它们会通过 `watchAuthScope` 自动监听已配置的 `AuthenticationClient` 实例，并在后端更新或移除时递增修订号。

### 健康检查 {#health-checks}

`enableHealthChecks`（默认关闭）与 `healthCheckInterval`（30 秒）会让连接池定期轮询各后端的健康状态。该机制不会自动将流量从不健康的后端切走 —— 既没有故障转移映射表，也没有 `onUnhealthy` 策略；发往已宕机后端的调用会像其他普通调用一样失败。

→ 有关路由策略、按后端配置的认证以及 React Provider，请参阅[多后端](./multi-backend.md)。

## 错误处理 {#errors}

服务端的 `TitanError` 子类在到达客户端后会还原为相同的类实例 —— 传输格式会完整保留构造函数名称与错误码 `code`：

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

→ 完整错误码参考请参阅 [Titan / 错误目录](../../titan/modules/errors-catalog.mdx)。

## 子路径 {#subpaths}

| 子路径 | 内容 |
| ------ | ---- |
| `@omnitron-dev/netron-browser` | 完整导出，包含 `AuthenticationClient`、令牌存储与传输辅助工具、`ConnectionManager`（用于池化 WebSocket 生命周期/重连管理的 `ConnectionManagerState`、`ManagedConnectionState`、`DEFAULT_CONNECTION_MANAGER_CONFIG`）以及 `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | 仅包含 `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | 仅包含 `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | 仅包含 `BackendClient`（仅在首次 `connect()`/`invoke()` 时动态加载所配置的传输实现） |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`、`createMultiBackendClient`、`MultiBackendClientEvent`（按需仅加载所需的传输实现） |
| `@omnitron-dev/netron-browser/middleware` | 所有内置中间件 |
| `@omnitron-dev/netron-browser/packet` | 传输协议包辅助工具（极少直接使用） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 错误层级镜像 |
| `@omnitron-dev/netron-browser/utils` | URL 解析、请求头规范化、`LRUCache`、`calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | 所有公共类型定义 |

本包中不存在 `/core`、`/core-tasks`、`/transport` 或 `/routing` 子路径 —— 这些名称所描述的目录结构并不存在于本包中，按这些路径导入均会解析失败。它们所指代的内容位于包根路径或 `/client` 下。同样地，`AuthenticationClient` 也位于根路径导出中，而非 `/auth` 子路径下。

## 性能特征 {#performance-characteristics}

| 操作 | 开销 |
| --------- | ---- |
| 局域网 HTTP RPC | 0.5–2 ms |
| 连接建立后的 WebSocket RPC | 0.1–0.5 ms |
| 冷启动 WS 重连 | 100 ms – 1 s（取决于退避策略） |
| 缓存调用（LRU 命中） | ~0.01 ms（无网络开销） |
| 每次调用的中间件开销 | 每个已注册中间件 ~0.05 ms |
| 代理访问 | 每次属性读取 ~0.01 ms |

打包体积：根导入经 gzip 压缩后约为 20–30 kB。子路径导入可以仅打包你使用的传输层（仅 HTTP：约 12 kB）。

## 示例 {#examples}

该包在 `packages/netron-browser/examples/` 目录下附带了可运行的示例，涵盖：

- 基本 HTTP 用法
- WebSocket 订阅
- 身份验证流程
- 多后端路由
- 自定义中间件

## 最佳实践 {#best-practices}

- **使用服务代理，而不是原始的 `invoke`。** 类型会自动贯穿传递，重构也更安全。
- **每个后端对应一个客户端。** 不要在每次渲染时重新创建——请将客户端视为长生命周期的单例。
- **仅连接一次 `AuthenticationClient`。** 跨标签页同步需要单个实例通过 `storage` 事件共享状态。
- **缓存幂等读取，而非写入操作。** 变更操作应按标签使缓存失效，而不是写入缓存。
- **熔断器优先于重试。** 配置了 `circuitBreaker` 的 `RetryManager` 会在每次尝试前检查熔断器状态，因此已触发熔断的熔断器会阻止重试循环持续冲击已宕机的后端。
- **显式设置 `timeout`。** 浏览器 fetch 默认实际上没有超时限制；将其抛出为 `TimeoutError` 可提供清晰的客户端用户体验。
- **限制重连次数。** `maxReconnectAttempts` 可防止标签页在发生永久性中断后无限期地尝试连接。

## 反模式 {#anti-patterns}

- **同时在 cookie 和 localStorage 中存储令牌。** 请二选一。跨站上下文更适合使用 HttpOnly cookie；同站应用更适合使用 localStorage + `AuthenticationClient`。
- **每次调用都新建客户端。** 这会使缓存失效、破坏 WS 重连并浪费连接资源。
- **泛泛地捕获 `Error`。** 会丢失强类型的 `code`；请始终检查 `instanceof TitanError`。
- **同时叠加 `HttpClient` 的 `retry` 选项与链式的 `.retry(...)`。** 双重重试会放大失败时的负载；请只选择其中一层。
- **`maxReconnectAttempts: Infinity`。** 当服务器真正宕机时，每个标签页都会永远保持打开的连接尝试。

## 另请参阅 {#see-also}

- [netron-react](./react.md) — 基于此客户端构建的 React Hooks
- [Titan / Netron](../../titan/netron.md) — 服务端
- [Titan / 错误目录](../../titan/modules/errors-catalog.mdx) — 类型化错误
- [Prism](../prism/index.md) — 与此客户端配套使用的 UI 组件
