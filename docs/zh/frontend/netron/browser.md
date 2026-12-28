---
sidebar_position: 3
id: "zh/frontend/netron/browser"
slug: "/zh/docs/frontend/netron/browser"
title: "netron-browser 浏览器客户端"
description: "面向浏览器优化的 Netron RPC 客户端 —— 支持 HTTP / WebSocket / 多后端。"
locale: "zh"
canonicalId: "frontend/netron/browser"
canonicalSha256: "467472481e7dc56a"
---

# netron-browser 浏览器客户端 {#netron-browser}

`@omnitron-dev/netron-browser` 是面向 Titan 服务的**框架无关浏览器 RPC 客户端**。它提供双传输层支持（HTTP + WebSocket）、类型安全的服务代理、中间件管道（认证 / 日志 / 计时 / 错误转换 / CSRF）、用于缓存 / 重试 / 熔断的可选流式 HTTP 接口、支持跨标签页同步的 `AuthenticationClient`，以及在需要连接多个 Netron 服务器时使用的多后端连接池。

> **适用于任何前端框架。** Vanilla JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers、Electron 渲染进程 —— 任何可以 `import` ES 模块的环境均可使用，不绑定于 React。如需 React 专用的 Hooks / Provider / 缓存集成，请参阅 [netron-react](./react.md) —— 它是构建在此包之上的**可选**封装层。
>
> **服务端**位于 Titan 内的 `@omnitron-dev/titan/netron`（支持全部四种传输方式）。请将本客户端与该服务端配合使用。

已基于 `packages/netron-browser/src/` 核验。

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

> 缓存、更丰富的重试策略以及熔断机制**并不**位于调用管道中 —— 它们位于通过 `peer.queryFluentInterface(...)` 访问的可选[流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)中。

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

`createClient` 默认选用 HTTP。若要连接二进制 Netron 监听器，请选择 `'websocket'`。无论采用哪种方式，均需传入绝对路径格式的基础 URL。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

直接使用的 HTTP 客户端仅在客户端启用了重试且该次调用声明了 `idempotent: true` 时，才会在发生网络故障时重试。取消操作或截止时间到期会立即终止调用。WebSocket 重连会建立新的连接；在已关闭的套接字上仍处于挂起状态的调用将会被拒绝。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

有关线缆格式、握手流程、重连事件及重试策略，请参阅[传输层](./transports.md)。如需按读取请求进行缓存和去重，请参阅[流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)。

## 服务代理 —— 强类型 RPC {#service-proxies--typed-rpc}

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

该代理是一个 `Proxy` 对象，会将任意属性访问解析为针对指定服务的 RPC 调用。无需代码生成 —— 共享的 `.d.ts` 类型声明即可满足需求。

为避免在服务端与客户端之间重复编写字符串形式的服务名称和泛型参数，可以直接将来自 `@omnitron-dev/netron-protocol` 的共享 `ServiceDescriptor.of<T>(name, version?)` 传入 `client.service(desc)` 或 `client.invoke(desc, method, args)`：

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

适用于构建在运行时内省服务的通用 UI。

## 中间件管道 {#middleware-pipeline}

中间件会围绕每次调用执行，分为三个阶段：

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
| --- | --- | --- |
| `createAuthMiddleware` | pre | 从令牌提供程序附加 `Authorization: Bearer ...` 请求头 |
| `createLoggingMiddleware` | pre + post + error | 结构化请求与响应日志记录 |
| `createTimingMiddleware` | pre + post | 按调用记录耗时指标 |
| `createErrorTransformMiddleware` | error | 将传输错误规范化为统一结构 |
| `createCsrfMiddleware` | pre | 附加 CSRF 双重提交请求头（Cookie 模式） |

> **没有**内置的重试、缓存或熔断器中间件。重试是 `HttpClient` 的配置项；缓存与熔断则位于[流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)中。请参阅[中间件 → 非中间件能力](./middleware.md#not-middleware)。

> `createClient(...)` 返回的是 `NetronClient`，它**不**暴露 `.use()` 方法。请直接在 `HttpClient` 或 `WebSocketClient` 上注册中间件。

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

有关完整的上下文结构、执行阶段和注册规则，请参阅[中间件](./middleware.md)。

## 流式 HTTP 接口 —— 缓存、重试与熔断 {#fluent-http-interface--caching-retry-circuit-breaking}

对于基于 HTTP 传输的调用，你可以选择启用**流式接口（fluent interface）**，在不改动中间件管道的情况下获得按调用粒度的缓存、重试、去重、超时控制等能力。它通过 HTTP 对等端的 `queryFluentInterface<T>(...)` 获取（仅限 HTTP 传输；WebSocket 不支持）：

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

每个链式方法（`.cache()`、`.retry()`、`.timeout()`、`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` 等）都会返回一个可配置的代理对象；通过 `.api` 访问对应方法（或直接在代理上调用）即可执行。配置仅对该次调用生效。

> 这些流式原语（`FluentInterface`、`HttpCacheManager`、`RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）由包根路径重新导出，并与 `@omnitron-dev/netron-http-core` 共享。

### 缓存 {#caching}

缓存由流式接口的 `HttpCacheManager` 提供，而非由中间件实现。可通过 `.cache(...)` 按调用单独配置：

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

可以将一个共享的 `HttpCacheManager` 挂载到对等端上，使其创建的每个流式接口都共用同一份缓存与统计信息 —— 并且支持按**标签（tag）**使缓存失效（`invalidate()` 的数组形式匹配的是标签，而非缓存键）：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意：** `createClient` 的 `http.caching` / `http.cacheTTL` 选项目前不生效 —— 基础 `HttpClient` 不具备缓存功能。如需响应缓存，请使用流式接口（或 netron-react 的查询缓存 —— 请参阅[缓存](./caching.md)）。

`LRUCache`（来自 `@omnitron-dev/netron-browser/utils`）是一个通用的有界缓存工具类 —— 并非请求缓存中间件。

### 重试与熔断 {#retry--circuit-breaking}

流式 `.retry(...)` 接收一个 `RetryOptions` 参数：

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

熔断器通过 `CircuitBreakerOptions` 在 `RetryManager` 上配置，并挂载到对等端：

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

当熔断器处于打开（open）状态时，调用会快速失败并抛出 `TitanError`（`code: ErrorCode.SERVICE_UNAVAILABLE`，消息为 `"Circuit breaker is open"`），直到冷却时间结束；冷却期结束后会发起一次探测请求，若成功则关闭熔断器。不存在 `CircuitOpenError` 类 —— 请通过 `e.code === ErrorCode.SERVICE_UNAVAILABLE` 进行判断。

## 身份认证 {#authentication}

实际的类是 **`AuthenticationClient`**（来自 `@omnitron-dev/netron-browser`）—— 并不存在 `AuthManager`。构造其实例、将其挂载到传输客户端，然后通过 `setAuth()` / `clearAuth()` / `logout()` 驱动认证流程：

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
- **自动刷新** —— 通过 `refreshConfig` 在过期前调度刷新；`refreshToken()` 会合并并发的刷新调用。
- **跨标签页同步** —— 在一个标签页中登录 / 登出时，状态会同步至所有已打开的标签页（通过 `storage` 事件实现）。
- **无操作超时** —— 在无任何活动持续 N 毫秒后自动调用 `clearAuth()`（`inactivityConfig`）。
- **事件机制** —— `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`。

使用 `auth.getToken()`（同步方法，返回 `string | undefined`）读取当前令牌，并使用 `auth.isAuthenticated()` 检查认证状态。完整参考 —— 包括存储后端、令牌传输方式、Cookie 模式 —— 请参阅[身份认证](./auth.md)。

## 多后端客户端 {#multi-backend-client}

当应用需要与多个 Netron 服务器通信时 —— 例如一个负责身份认证、一个负责媒体资源、一个负责数据分析 —— 可以将每个服务器封装在 `BackendClient` 中，并使用连接池统一管理：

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

字符串模式按前缀匹配，而非通配符（glob）；更复杂的匹配需求可使用 `RegExp`。未命中任何规则的调用将路由至 `defaultBackend`，而不会抛出异常。

### 健康检查 {#health-checks}

`enableHealthChecks`（默认关闭）与 `healthCheckInterval`（30 秒）会使连接池定期轮询各后端。但连接池不会自动绕开不健康的后端进行重新路由 —— 这里没有故障转移映射，也没有 `onUnhealthy` 策略；对已宕机后端的调用会像其他正常调用一样失败。

→ 有关路由策略、按后端隔离的认证配置以及 React Provider，请参阅[多后端](./multi-backend.md)。

## 错误处理 {#errors}

服务端的 `TitanError` 子类在客户端会还原为相同的类 —— 线缆格式会保留构造函数名称与 `code`：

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

## 子路径导出 {#subpaths}

| 子路径 | 包含内容 |
| --- | --- |
| `@omnitron-dev/netron-browser` | 全部导出内容，包括 `AuthenticationClient` 以及令牌存储与传输辅助工具 |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | 仅 `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | 仅 `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | 全部内置中间件 |
| `@omnitron-dev/netron-browser/packet` | 线缆格式辅助工具（很少直接使用） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 继承体系镜像 |
| `@omnitron-dev/netron-browser/utils` | URL 解析、请求头规范化、`LRUCache` |
| `@omnitron-dev/netron-browser/types` | 全部公共类型定义 |

本包不存在 `/core`、`/core-tasks`、`/transport` 或 `/routing` 子路径 —— 这些条目描述的是本包并不具备的目录布局，按照它们进行导入将无法解析。它们所指代的能力位于包根路径或 `/client` 下。同理，`AuthenticationClient` 也位于根路径下，而非 `/auth` 子路径下。

## 性能特征 {#performance-characteristics}

| 操作 | 开销 |
| --- | --- |
| 局域网上的 HTTP RPC | 0.5–2 ms |
| 建立连接后的 WebSocket RPC | 0.1–0.5 ms |
| WebSocket 冷启动重连 | 100 ms – 1 s（取决于退避策略） |
| 缓存命中调用（LRU 命中） | ~0.01 ms（无网络请求） |
| 每次调用的中间件开销 | 每个已注册中间件约 ~0.05 ms |
| 代理属性访问 | 每次属性读取约 ~0.01 ms |

产物体积：根路径导入经 gzip 压缩后约 ~20–30 kB。使用子路径导入可仅打包你实际用到的传输层（仅 HTTP：约 ~12 kB）。

## 示例 {#examples}

本包在 `packages/netron-browser/examples/` 目录下提供了可运行的示例，涵盖：

- 基础 HTTP 用法
- WebSocket 订阅
- 身份认证流程
- 多后端路由
- 自定义中间件

## 最佳实践 {#best-practices}

- **使用服务代理，而非原始 `invoke`。** 类型信息可完整透传；代码重构也更安全。
- **每个后端对应一个客户端实例。** 不要在每次渲染时重新创建 —— 请将客户端视为长生命周期的单例。
- **仅初始化一次 `AuthenticationClient`。** 跨标签页同步需要由单一实例通过 `storage` 事件共享状态。
- **仅对幂等读取做缓存，不要缓存写操作。** 变更操作应通过标签使缓存失效，而不是写入缓存。
- **熔断器置于重试之前。** 配置了 `circuitBreaker` 的 `RetryManager` 会在每次尝试前检查熔断器状态，从而在熔断触发时防止重试循环持续冲击已宕机的后端。
- **显式设置 `timeout`。** 浏览器原生的 `fetch` 默认几乎没有超时限制；显式配置后可统一呈现为 `TimeoutError`，带来更清晰的客户端体验。
- **限制重连次数上限。** 设置 `maxReconnectAttempts` 可避免在服务端永久不可用时，标签页无休止地尝试重连。

## 反模式 {#anti-patterns}

- **同时在 Cookie 和 localStorage 中存储令牌。** 请二选一。跨站场景更适合使用 HttpOnly Cookie；同站应用更适合使用 localStorage + `AuthenticationClient`。
- **每次调用都新建客户端。** 这会破坏缓存、打断 WebSocket 重连并浪费连接资源。
- **笼统地捕获 `Error`。** 会丢失强类型的 `code`；请始终使用 `instanceof TitanError` 进行判断。
- **将 `HttpClient` 的 `retry` 选项与流式 `.retry(...)` 叠加使用。** 双重重试会放大故障负载；请只选择其中一层。
- **设置 `maxReconnectAttempts: Infinity`。** 若服务器确实已宕机，每个打开的标签页都会永久维持建连尝试。

## 另请参阅 {#see-also}

- [netron-react](./react.md) — 基于此客户端构建的 React Hooks
- [Titan / Netron](../../titan/netron.md) — 服务端
- [Titan / 错误目录](../../titan/modules/errors-catalog.mdx) — 类型化错误
- [Prism](../prism/index.md) — 与此客户端配合使用的 UI 组件
