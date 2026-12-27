---
sidebar_position: 3
id: "zh/frontend/netron/browser"
slug: "/zh/docs/frontend/netron/browser"
title: "netron-browser 浏览器客户端"
description: "面向浏览器优化的 Netron RPC 客户端 —— 支持 HTTP / WebSocket / 多后端。"
locale: "zh"
canonicalId: "frontend/netron/browser"
canonicalSha256: "af0dd6a4989e9318"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` 是面向 Titan 服务的**与框架无关的浏览器端 RPC 客户端**。它提供双传输层支持（HTTP + WebSocket）、类型安全的服务代理、中间件管道（认证 / 日志 / 计时 / 错误转换 / CSRF）、用于缓存 / 重试 / 熔断的可选流式（fluent）HTTP 接口、支持跨标签页同步的 `AuthenticationClient`，以及在连接多个 Netron 服务端时使用的多后端连接池。

> **适用于任何前端环境。** 无论是 Vanilla JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers 还是 Electron 渲染进程，只要能通过 `import` 加载 ES 模块即可使用，不绑定于 React。
> 如需 React 专属的 Hooks / Provider / 缓存集成，请参阅 [netron-react](./react.md) —— 它是构建在此包之上的**可选**封装层。
>
> **服务端**位于 Titan 的 `@omnitron-dev/titan/netron` 中（提供全部四种传输层）。请将本客户端与该服务端配合使用。

已针对 `packages/netron-browser/src/` 验证。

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

> 缓存、更丰富的重试策略以及熔断机制**不在**调用管道中执行 —— 它们位于通过 `peer.queryFluentInterface(...)` 访问的可选[流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)中。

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

`createClient` 默认选择 HTTP 传输层。若要连接二进制 Netron 监听器，请选择 `'websocket'`。无论采用哪种方式，都需提供绝对路径形式的基础 URL。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

直接使用的 HTTP 客户端仅在客户端启用了重试且该次调用声明了 `idempotent: true` 时，才会对网络故障进行重试。主动取消或超过截止时间会直接终止调用。WebSocket 重连会建立一个新的连接；此前在已关闭套接字上仍处于挂起状态的调用将被拒绝。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

关于线缆协议格式、握手过程、重连事件及重试策略，请参阅[传输层](./transports.md)。如需单次读取级别的缓存与请求去重，请参阅[流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)。

## 服务代理 —— 类型安全的 RPC {#service-proxies--typed-rpc}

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

该代理是一个 `Proxy` 对象，会将任意属性访问解析为对指定服务的 RPC 调用。无需生成任何代码 —— 仅靠共享的 `.d.ts` 类型声明即可。

### 服务描述符 {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

适用于构建在运行时内省服务信息的通用 UI。

## 中间件管道 {#middleware-pipeline}

中间件会环绕每一次调用执行，共分为三个阶段：

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

每个中间件都带有 `priority` —— 在同一阶段内，数值越小越先执行。

### 内置中间件 {#built-in-middleware}

所有内置中间件均为**工厂函数**（`create*`）：

| 中间件 | 阶段 | 用途 |
| ------ | ---- | ---- |
| `createAuthMiddleware` | pre | 从令牌提供方获取令牌并附加 `Authorization: Bearer ...` 请求头 |
| `createLoggingMiddleware` | pre + post + error | 结构化请求与响应日志记录 |
| `createTimingMiddleware` | pre + post | 单次调用耗时指标统计 |
| `createErrorTransformMiddleware` | error | 将传输层错误规范化为一致的数据结构 |
| `createCsrfMiddleware` | pre | 附加 CSRF 双重提交请求头（Cookie 模式） |

> 这里**没有**重试、缓存或熔断中间件。
> 重试是 `HttpClient` 的配置选项；缓存和熔断则位于[流式 HTTP 接口](#fluent-http-interface--caching-retry-circuit-breaking)中。
> 请参阅[中间件 → 非中间件能力](./middleware.md#not-middleware)。

```typescript
import {
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
client.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### 自定义中间件 {#custom-middleware}

中间件就是一个普通的 `(ctx, next) => Promise<void>` 函数；使用 `client.use(fn, config?, stage?)` 进行注册：

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

client.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

有关完整的上下文结构、执行阶段和注册规则，请参阅[中间件](./middleware.md)。

## 流式 HTTP 接口 —— 缓存、重试与熔断 {#fluent-http-interface--caching-retry-circuit-breaking}

对于 HTTP 传输层调用，您可以选择使用**流式接口**来为单次调用添加缓存、重试、去重、超时控制等能力 —— 而无需修改中间件管道。该接口通过 HTTP 对等端的 `queryFluentInterface<T>(...)` 获取（仅支持 HTTP 传输层，不可用于 WebSocket）：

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

每个链式方法（`.cache()`、`.retry()`、`.timeout()`、`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` 等）都会返回一个可配置的代理对象；通过 `.api` 访问具体方法（或直接在代理上调用）即可执行请求。这些配置仅对当前这一次调用生效。

> 流式接口的核心原语（`FluentInterface`、`HttpCacheManager`、`RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）均从包根目录重新导出，并与 `@omnitron-dev/netron-http-core` 共享。

### 缓存 {#caching}

缓存由流式接口中的 `HttpCacheManager` 提供，而非由中间件实现。可通过 `.cache(...)` 按单次调用进行配置：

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

可以将一个共享的 `HttpCacheManager` 挂载到对等端上，使其创建的每一个流式接口共用同一套缓存和统计信息 —— 同时您还可以按**标签（tag）**失效缓存（`invalidate()` 的数组参数形式匹配的是标签，而不是键）：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意：** `createClient` 的 `http.caching` / `http.cacheTTL` 选项目前不起作用 —— 基础的 `HttpClient` 不提供缓存。如需响应缓存，请使用流式接口（或 netron-react 的查询缓存，请参阅[缓存](./caching.md)）。

`LRUCache`（来自 `@omnitron-dev/netron-browser/utils`）是一个通用的有界缓存工具类 —— 并非请求缓存中间件。

### 重试与熔断 {#retry--circuit-breaking}

流式调用中的 `.retry(...)` 接收一个 `RetryOptions` 对象：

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

当熔断器处于打开（open）状态时，调用会快速失败并抛出一个 `TitanError`（`code: ErrorCode.SERVICE_UNAVAILABLE`，消息为 `"Circuit breaker is open"`），直至冷却时间结束；冷却结束后会发起一次探测调用，若成功则关闭熔断器。不存在 `CircuitOpenError` 类 —— 请通过 `e.code === ErrorCode.SERVICE_UNAVAILABLE` 进行判断。

## 身份认证 {#authentication}

实际的类是 **`AuthenticationClient`**（来自 `@omnitron-dev/netron-browser`）—— 并不存在 `AuthManager`。先实例化该类并挂载到传输客户端，随后通过 `setAuth()` / `clearAuth()` / `logout()` 驱动其状态：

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

`AuthenticationClient` 的核心特性：

- **令牌存储** —— `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage`（默认）/ `NoopTokenStorage`（Cookie 模式）。
- **自动刷新** —— 通过 `refreshConfig` 在令牌过期前自动调度刷新；`refreshToken()` 会合并并发的刷新请求。
- **跨标签页同步** —— 在一个标签页中的登录或退出登录操作会同步至所有已打开的标签页（基于 `storage` 事件）。
- **无操作超时** —— 在无操作达到 N 毫秒后自动调用 `clearAuth()`（`inactivityConfig`）。
- **事件机制** —— `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`。

可使用 `auth.getToken()`（同步方法，返回 `string | undefined`）读取当前令牌，并使用 `auth.isAuthenticated()` 检查认证状态。关于存储后端、令牌传输方式与 Cookie 模式的完整参考，请参阅[身份认证](./auth.md)。

## 多后端客户端 {#multi-backend-client}

当应用需要与多个 Netron 服务端通信时 —— 例如一个负责身份认证、一个负责媒体处理、另一个负责数据分析 —— 可将每个连接封装为 `BackendClient` 并放入连接池管理：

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

字符串规则采用前缀匹配，而非 glob 匹配；如需更复杂的匹配逻辑，请使用 `RegExp`。未匹配任何规则的调用会路由至 `defaultBackend`，而不会抛出异常。

### 健康检查 {#health-checks}

`enableHealthChecks`（默认关闭）与 `healthCheckInterval`（30s）会让连接池定期轮询其各个后端。系统不会自动将请求从不健康的后端重新路由走 —— 不存在故障转移映射表，也没有 `onUnhealthy` 策略；对已宕机后端的调用会像其他普通调用一样失败。

→ 有关路由规则、按后端独立认证以及 React Provider，请参阅[多后端](./multi-backend.md)。

## 错误处理 {#errors}

服务端抛出的 `TitanError` 子类到达客户端后仍保持相同的类实例 —— 线缆协议格式会保留构造函数名称与 `code`：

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

→ 完整的错误码参考请参阅 [Titan / 错误目录](../../titan/modules/errors-catalog.mdx)。

## 子路径导出 {#subpaths}

| 子路径 | 导出内容 |
| ------ | -------- |
| `@omnitron-dev/netron-browser` | 全部内容，包括 `AuthenticationClient` 以及令牌存储和传输辅助工具 |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | 仅 `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | 仅 `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | 全部内置中间件 |
| `@omnitron-dev/netron-browser/packet` | 线缆协议格式辅助工具（极少直接使用） |
| `@omnitron-dev/netron-browser/errors` | 与服务端对应的 `TitanError` 继承体系 |
| `@omnitron-dev/netron-browser/utils` | URL 解析、请求头规范化、`LRUCache` |
| `@omnitron-dev/netron-browser/types` | 全部公共类型定义 |

本包不存在 `/core`、`/core-tasks`、`/transport` 或 `/routing` 子路径 —— 这些旧记录描述的是该包并不具备的目录结构，按其中任意路径导入都会解析失败。这些名称对应的导出内容位于包根目录或 `/client` 下。同样地，`AuthenticationClient` 位于包根目录，而非 `/auth` 子路径下。

## 性能特征 {#performance-characteristics}

| 操作 | 开销 |
| ---- | ---- |
| 局域网内的 HTTP RPC | 0.5–2 ms |
| 建立连接后的 WebSocket RPC | 0.1–0.5 ms |
| 冷启动下的 WS 重连 | 100 ms – 1 s（取决于退避策略） |
| 缓存命中调用（LRU 命中） | ~0.01 ms（无网络请求） |
| 每次调用的中间件开销 | 每个已注册中间件约 ~0.05 ms |
| 代理属性访问 | 每次属性读取约 ~0.01 ms |

包体积：根导入经 gzip 压缩后约为 ~20–30 kB。使用子路径导入可仅打包所需的传输层（仅 HTTP 约为 ~12 kB）。

## 示例 {#examples}

本包在 `packages/netron-browser/examples/` 目录下附带了可直接运行的示例，涵盖：

- 基础 HTTP 用法
- WebSocket 订阅
- 身份认证流程
- 多后端路由
- 自定义中间件

## 最佳实践 {#best-practices}

- **使用服务代理，而非原始 `invoke`。** 这样可以保留完整的类型推导，并在重构时保持类型安全。
- **每个后端只创建一个客户端实例。** 不要在每次组件渲染时重新创建 —— 请将客户端视为长生命周期的单例。
- **只绑定一次 `AuthenticationClient`。** 跨标签页同步依赖单一实例通过 `storage` 事件共享状态。
- **仅缓存幂等读取，不要缓存写入操作。** 变更操作应当按标签失效缓存，而非写入缓存。
- **熔断器优先于重试。** 配置了 `circuitBreaker` 的 `RetryManager` 会在每次尝试前检查熔断器状态，从而在熔断触发时阻止重试循环继续冲击已经宕机的后端。
- **显式设置 `timeout`。** 浏览器原生的 fetch 默认几乎没有超时限制；显式配置后可统一抛出 `TimeoutError`，以提供清晰的客户端体验。
- **限制重连次数。** 配置 `maxReconnectAttempts` 可避免在服务端永久性中断后，标签页无休止地尝试重连。

## 反模式 {#anti-patterns}

- **同时在 Cookie 和 localStorage 中存储令牌。** 请二选一。跨站场景更适合使用 HttpOnly Cookie；同站应用更适合使用 localStorage + `AuthenticationClient`。
- **每次调用新建客户端。** 这会破坏缓存机制、打断 WS 重连逻辑并浪费网络连接。
- **泛化捕获 `Error`。** 这样做会丢失带类型的 `code`；请始终检查 `instanceof TitanError`。
- **将 `HttpClient` 的 `retry` 选项与流式 `.retry(...)` 叠加使用。** 双重重试会在故障期间成倍放大请求负载；请仅在其中一层配置重试。
- **设置 `maxReconnectAttempts: Infinity`。** 当服务端真正宕机时，这会导致每个打开的标签页都持续挂起大量连接尝试。

## 另请参阅 {#see-also}

- [netron-react](./react.md) —— 基于本客户端构建的 React Hooks
- [Titan / Netron](../../titan/netron.md) —— 服务端实现
- [Titan / 错误目录](../../titan/modules/errors-catalog.mdx) —— 类型化错误定义
- [Prism](../prism/index.md) —— 与本客户端配合使用的 UI 组件
