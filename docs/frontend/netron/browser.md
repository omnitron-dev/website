---
id: "frontend/netron/browser"
slug: "/docs/frontend/netron/browser"
sidebar_position: 3
title: netron-browser
description: Browser-optimized Netron RPC client — HTTP / WebSocket / multi-backend.
---

# netron-browser

`@omnitron-dev/netron-browser` is the **framework-agnostic
browser RPC client** for Titan services. Dual transport
(HTTP + WebSocket), type-safe service proxies, a middleware
pipeline (auth / logging / timing / error-transform / CSRF), an
optional fluent HTTP interface for caching / retry / circuit
breaking, an `AuthenticationClient` with cross-tab sync, and a
multi-backend pool when you talk to more than one Netron server.

> **Works with any frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron renderers —
> anywhere you can `import` an ES module. Not tied to React.
> For React-specific hooks / providers / cache integration, see
> [netron-react](./react.md) — an **optional** layer on top of
> this package.
>
> The **server side** lives inside Titan at
> `@omnitron-dev/titan/netron` (with all four transports). Pair
> this client with that server.

Verified against `packages/netron-browser/src/`.

```bash
pnpm add @omnitron-dev/netron-browser
```

## Architecture {#architecture}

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

> Caching, richer retry, and circuit breaking are **not** in the
> invocation pipeline — they live in the optional [fluent HTTP
> interface](#fluent-http-interface--caching-retry-circuit-breaking)
> reached via `peer.queryFluentInterface(...)`.

## Quick start {#quick-start}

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

## Client options {#client-options}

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

## Transports {#transports}

`createClient` selects HTTP by default. Choose `'websocket'` for a binary
Netron listener. Supply an absolute base URL in either case.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

The direct HTTP client retries a network failure only when the client enables
retries and that call declares `idempotent: true`. Cancellation and deadline
expiry end the invocation. When the server responds with HTTP `429` or `503`, `HttpClient` accepts
uncorrelated gateway refusals (`{ success: false, error: { code, message, details? } }`
without `id`/`data`/`result`), parses numeric or RFC-UTC-date `Retry-After`
headers, and attaches `retryAfterMs?: number` to the thrown `HttpRefusalError`
(unset when `Retry-After` is absent or malformed); mixed RPC envelopes (for
example Titan flat `error: true` combined with `id`, `success`, `data` or
`result`) are rejected with `InvalidResponseError`. Both `HttpClient` and
`WebSocketClient` capture the current `AuthenticationClient` session revision
before `PRE_REQUEST` and abort with `DOMException('Session changed', 'AbortError')`
if the session changes before transmission. A WebSocket reconnect opens a new
connection; calls still pending on the closed socket reject.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

See [Transports](./transports.md) for the wire format, handshake, reconnect
events and retry policies. For per-read caching and deduplication see the
[fluent HTTP interface](#fluent-http-interface--caching-retry-circuit-breaking).

## Service proxies — typed RPC {#service-proxies--typed-rpc}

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

The proxy is a `Proxy` that resolves any property access into an
RPC `invoke(...)` call returning a `Promise` against the named service
(it does not return an `AsyncIterable` — for server-pushed subscriptions over
WebSocket, use `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`,
`WebSocketPeer`, or `useSubscription` from `@omnitron-dev/netron-react`). No
code generation required — your shared `.d.ts` is enough.

To avoid repeating string service names and generics across server and client,
pass a shared `ServiceDescriptor.of<T>(name, version?)` from
`@omnitron-dev/netron-protocol` directly to `client.service(desc)` or
`client.invoke(desc, method, args)`:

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

### Service descriptor {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.name, desc.version, desc.methods
```

Useful for building generic UIs that inspect a service at
runtime.

## Middleware pipeline {#middleware-pipeline}

Middleware runs around every invocation. Three stages:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Each middleware has a `priority` — lower runs first within its
stage.

### Built-in middleware {#built-in-middleware}

All built-in middleware are **factory functions** (`create*`):

| Middleware | Stage | Purpose |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | Attach `Authorization: Bearer ...` from a token provider |
| `createLoggingMiddleware` | pre + post + error | Structured request/response logging |
| `createTimingMiddleware` | pre + post | Per-call duration metrics |
| `createErrorTransformMiddleware` | error | Normalise transport errors into a consistent shape |
| `createCsrfMiddleware` | pre | Attach the CSRF double-submit header (cookie mode) |

> There is **no** retry, cache, or circuit-breaker middleware.
> Retry is an `HttpClient` option; caching and circuit breaking
> live in the [fluent HTTP
> interface](#fluent-http-interface--caching-retry-circuit-breaking).
> See [Middleware → Not middleware](./middleware.md#not-middleware).

> `createClient(...)` returns `NetronClient`, which does **not** expose `.use()`.
> Register middleware directly on `HttpClient` or `WebSocketClient`.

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

### Custom middleware {#custom-middleware}

A middleware is a plain `(ctx, next) => Promise<void>` function;
register it with `http.use(fn, config?, stage?)` (or `ws.use(...)`):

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

See [Middleware](./middleware.md) for the full context shape,
stages, and registration rules.

## Fluent HTTP interface — caching, retry, circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

For HTTP-transport calls you can opt into a **fluent interface**
that adds per-call caching, retry, deduplication, timeout, and
more — without touching the middleware pipeline. It is reached
through the HTTP peer's `queryFluentInterface<T>(...)` (HTTP
transport only; not available over WebSocket):

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then invoke the method directly on the proxy:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .findById('u_42');
```

Each chainable method (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
returns a `ConfigurableProxy`; call the service method directly on
the returned proxy to execute (do **not** append `.api` after
chaining — `.api` exists only on `FluentInterface` for
unconfigured calls; in strict TypeScript, narrow the configured
proxy or use `QueryBuilder`). Configuration applies to that one
call.

> The fluent primitives (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) are re-exported from the package
> root and shared with `@omnitron-dev/netron-http-core`.

### Caching {#caching}

Caching is provided by the fluent interface's `HttpCacheManager`,
not by a middleware. Configure it per call with `.cache(...)`:

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

A shared `HttpCacheManager` can be attached to the peer so every
fluent interface it creates uses the same cache + stats — and so
you can invalidate by **tag** (the array form of `invalidate()`
matches tags, not keys):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Note:** `NetronClientOptions.http` (`createClient`) has no built-in
> caching options (`{ redirect?, retry?, maxRetries? }` only); only multi-backend
> `HttpBackendOptions` retains inert legacy `caching`/`cacheTTL`/`batching` fields.
> Use the fluent interface (`HttpCacheManager`) or `netron-react`'s query cache
> (see [Caching](./caching.md)) for response caching.

`LRUCache` (from `@omnitron-dev/netron-browser/utils`) is a
general-purpose bounded cache utility — not a request cache
middleware.

### Retry & circuit breaking {#retry--circuit-breaking}

The fluent `.retry(...)` takes a `RetryOptions` (default `shouldRetry`
requires `idempotent: true` for HTTP `429` as well as `408`, `5xx`, resets, and
timeouts; only pre-connection failures like `ECONNREFUSED`/`ENOTFOUND` retry
without `idempotent: true`, and `TitanError.responseStatus` takes precedence
over decoded codes). `RetryManager` honors server `retryAfterMs` /
`details.retryAfter` windows (failing immediately if the required wait exceeds
`maxDelay` or `2_147_483_647` ms), uses a rolling timestamp window with a
single half-open probe for circuit breaking, and isolates observer exceptions
so listener errors never replay a committed call:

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
  .findById('u_42');
```

Circuit breaking is configured on a `RetryManager` via
`CircuitBreakerOptions` and attached to the peer:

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

When the breaker is open, calls fail fast with a `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, message
`"Circuit breaker is open"`) until the cooldown elapses; after
cooldown the breaker enters `half-open` and closes after
`successThreshold` consecutive probe successes (default `3`). There is
no `CircuitOpenError` class — check `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Authentication {#authentication}

The real class is **`AuthenticationClient`** (from
`@omnitron-dev/netron-browser`) — there is no `AuthManager`.
Construct one, attach it to the transport client, then drive it
with `setAuth()` / `clearAuth()` / `logout()`:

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

`AuthenticationClient` features:

- **Token storage** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (default) / `NoopTokenStorage` (cookie
  mode).
- **Auto-refresh & session isolation** — schedules a refresh before expiry via
  `refreshConfig`; `refreshToken()` coalesces calls per refresh token and aborts
  superseded refreshes when the session changes (`getSessionRevision()`).
- **Scope watching** — `watchAuthScope(auth, onChange)` notifies cache owners
  when effective identity or grants change while ignoring routine same-scope
  refreshes.
- **Cross-tab sync** — sign-in / sign-out in one tab propagates
  to all open tabs (via the `storage` event).
- **Inactivity timeout** — auto-`clearAuth()` after N ms of no
  activity (`inactivityConfig`).
- **Events** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Read the current token with `auth.getToken()` (synchronous,
`string | undefined`) and check status with
`auth.isAuthenticated()`. For the full reference — storage
backends, token transports, cookie mode — see
[Auth](./auth.md).

## Multi-backend client {#multi-backend-client}

When the app talks to multiple Netron servers — e.g., one for
identity, one for media, one for analytics — wrap each in a
`BackendClient` and pool them:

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

A string pattern matches by prefix, not as a glob; a `RegExp`
covers anything more. A call matching no rule goes to
`defaultBackend` rather than throwing. `MultiBackendClient` and `BackendPool`
also expose `getQueryScopeRevision()` and `onQueryScopeChange(listener)` — they
automatically watch configured `AuthenticationClient` instances through
`watchAuthScope` and increment the revision when backends are updated or
removed. To pause new calls to one named backend while letting in-flight calls
finish (never rerouting to another backend), set `draining: true` in its config
or call `client.setBackendDraining(name, true)` and inspect
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`):
new calls (including held service proxies) reject immediately with `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) and stop HTTP auth/network
retries.

### Health checks {#health-checks}

`enableHealthChecks` (off by default) and `healthCheckInterval`
(30s) make the pool poll its backends. Nothing re-routes away
from an unhealthy one — there is no failover map and no
`onUnhealthy` policy; a call to a backend that is down fails like
any other call.

→ [Multi-backend](./multi-backend.md) for routing, per-backend
auth, and the React provider.

## Errors {#errors}

Error shapes depend on the transport layer you use:

- **Default `HttpClient`** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, and HTTP `MultiBackendClient`) throws a plain `Error` typed as the interface `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, exported as a type only — not a runtime class) for server rejections, and plain `Error` with `code: 'TIMEOUT'` or `code: 'NETWORK_ERROR'` for client timeouts and network failures. Over HTTP RPC, `code` is either a string HTTP status (`'404'`, `'401'`) or a business `details.errorCode`.
- **Binary `WebSocketClient`** and the lower-level fluent **`HttpRemotePeer` / `HttpConnection`** reconstruct `TitanError` instances (with numeric `ErrorCode`) and throw `NetworkError` / `TimeoutError`.

Use `errorStatus(e)` from `@omnitron-dev/netron-browser/middleware` (or check `(e as HttpRefusalError).status` alongside `e instanceof TitanError`) so code works across both HTTP and WebSocket transports:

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

→ See [Error handling](./errors.md) and [Titan / Errors catalog](../../titan/modules/errors-catalog.mdx)
for the full code reference.

## Subpaths {#subpaths}

| Subpath | Contents |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Everything, including `AuthenticationClient`, token storage + transport helpers, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` for pooled WebSocket lifecycle/reconnect management), `LeaderStatus`, and `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` alone |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` alone |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` alone (loads only the configured transport dynamically on first `connect()`/`invoke()`) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (loads only needed transports on demand) |
| `@omnitron-dev/netron-browser/middleware` | All built-in middleware |
| `@omnitron-dev/netron-browser/packet` | Wire-format helpers (rarely used directly) |
| `@omnitron-dev/netron-browser/errors` | `TitanError` hierarchy mirror |
| `@omnitron-dev/netron-browser/utils` | URL parsing, header normalisation, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | All public types (including `BackendAdmission`) |

There is no `/core`, `/core-tasks`, `/transport` or `/routing` subpath — those
rows described a layout the package does not have, and an import following any
of them fails to resolve. What they named is in the root or under `/client`.
`AuthenticationClient` is likewise at the root, not under an `/auth` subpath.

## Performance characteristics {#performance-characteristics}

| Operation | Cost |
| --------- | ---- |
| HTTP RPC over LAN | 0.5–2 ms |
| WebSocket RPC after connect | 0.1–0.5 ms |
| WS reconnect from cold | 100 ms – 1 s (depends on backoff) |
| Cached call (LRU hit) | ~0.01 ms (no network) |
| Middleware overhead per call | ~0.05 ms per registered middleware |
| Proxy access | ~0.01 ms per property read |

Bundle: ~20–30 kB gzipped for the root import. Subpath imports
can ship just the transport you use (HTTP-only: ~12 kB).

## Examples {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` demonstrates
binary WebSocket `ReadableStream` consumption; see [Transports](./transports.md),
[Auth](./auth.md), [Multi-backend](./multi-backend.md) and
[Middleware](./middleware.md) for HTTP, authentication and routing recipes.

## Best practices {#best-practices}

- **Use service proxies, not raw `invoke`.** Types flow through;
  refactors stay safe.
- **One client per backend.** Don't recreate on every render —
  treat the client as a long-lived singleton.
- **Wire `AuthenticationClient` once.** Cross-tab sync requires a
  single instance to share state via the `storage` event.
- **Cache idempotent reads, not writes.** Mutations should
  invalidate by tag, not cache.
- **Circuit breaker before retry.** A `RetryManager` configured
  with `circuitBreaker` checks the breaker before each attempt,
  so a tripped breaker prevents the retry loop from hammering a
  dead backend.
- **Set `timeout` explicitly.** `HttpClient` defaults `timeout`
  to `30_000` ms and rejects with a plain `Error`
  (`code: 'TIMEOUT'`) or `HttpRefusalError` on transport refusals
  (`WebSocketClient` and `HttpRemotePeer` reconstruct
  `TitanError` / `TimeoutError`); tune timeouts per endpoint for
  predictable client UX.
- **Reconnect bounded.** `maxReconnectAttempts` prevents tabs
  from connecting forever after a permanent outage.

## Anti-patterns {#anti-patterns}

- **Storing tokens in cookies + localStorage.** Pick one. Cross-
  site contexts work better with HttpOnly cookies; same-site
  apps work better with localStorage + `AuthenticationClient`.
- **Per-call new client.** Defeats caching, breaks WS reconnect,
  wastes connections.
- **Catching `Error` generically.** Losing typed codes or HTTP
  statuses hides actionable failures; check `instanceof TitanError`
  (and `errorStatus(e)` / `HttpRefusalError` when calling
  `HttpClient` directly).
- **Stacking the `HttpClient` `retry` option with fluent
  `.retry(...)`.** Double retries amplify failure load; pick one
  layer.
- **`maxReconnectAttempts: Infinity`.** A genuinely-dead server
  has open connections from every tab forever.

## See also {#see-also}

- [netron-react](./react.md) — React hooks built on this client
- [Titan / Netron](../../titan/netron.md) — server side
- [Titan / Errors catalog](../../titan/modules/errors-catalog.mdx) — typed errors
- [Prism](../prism/index.md) — UI components that pair with this client
