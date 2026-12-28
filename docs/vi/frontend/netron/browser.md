---
sidebar_position: 3
id: "vi/frontend/netron/browser"
slug: "/vi/docs/frontend/netron/browser"
title: "Client trình duyệt netron-browser"
description: "Client Netron RPC tối ưu cho trình duyệt — hỗ trợ HTTP / WebSocket / đa backend."
locale: "vi"
canonicalId: "frontend/netron/browser"
canonicalSha256: "160e9def2ac419a2"
---

# Thư viện netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` là **client RPC trên trình duyệt không phụ thuộc framework** cho các dịch vụ Titan. Gói này cung cấp cơ chế truyền tải kép (HTTP + WebSocket), các service proxy an toàn kiểu dữ liệu (type-safe), pipeline middleware (auth / logging / timing / error-transform / CSRF), giao diện HTTP dạng fluent tùy chọn cho caching / retry / circuit breaking, `AuthenticationClient` hỗ trợ đồng bộ đa tab, và pool đa backend khi bạn giao tiếp với nhiều hơn một máy chủ Netron.

> **Hoạt động với mọi frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron renderer —
> bất kỳ nơi nào bạn có thể `import` một ES module. Không ràng buộc với React.
> Để xem các hook / provider / tích hợp cache dành riêng cho React, hãy xem
> [netron-react](./react.md) — một lớp **tùy chọn** nằm trên
> gói này.
>
> **Phía máy chủ** nằm bên trong Titan tại
> `@omnitron-dev/titan/netron` (với cả bốn giao thức truyền tải). Hãy kết hợp
> client này với máy chủ đó.

Đã đối chiếu với `packages/netron-browser/src/`.

```bash
pnpm add @omnitron-dev/netron-browser
```

## Kiến trúc {#architecture}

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

> Cơ chế caching, retry nâng cao và circuit breaking **không** nằm trong
> pipeline gọi hàm (invocation pipeline) — chúng nằm trong [giao diện HTTP
> dạng fluent](#fluent-http-interface--caching-retry-circuit-breaking) tùy chọn
> được truy cập thông qua `peer.queryFluentInterface(...)`.

## Bắt đầu nhanh {#quick-start}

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

## Tùy chọn client {#client-options}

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

## Giao thức truyền tải (Transports) {#transports}

`createClient` mặc định chọn HTTP. Chọn `'websocket'` cho listener Netron nhị phân. Trong cả hai trường hợp, hãy cung cấp một base URL tuyệt đối.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

HTTP client trực tiếp chỉ thử lại (retry) khi gặp lỗi mạng nếu client bật chế độ retry và lệnh gọi đó khai báo `idempotent: true`. Việc hủy bỏ (cancellation) và hết hạn thời gian chờ (deadline expiry) sẽ kết thúc lời gọi. Khi máy chủ phản hồi bằng HTTP `429` hoặc `503`, `HttpClient` sẽ phân tích header `Retry-After` dạng số hoặc ngày chuẩn RFC-UTC và gắn `retryAfterMs?: number` vào `RefusalError` được ném ra. Cả `HttpClient` và `WebSocketClient` đều ghi nhận phiên bản phiên (session revision) hiện tại của `AuthenticationClient` trước bước `PRE_REQUEST` và hủy bỏ với `DOMException('Session changed', 'AbortError')` nếu phiên bị thay đổi trước khi truyền dữ liệu. Khi WebSocket kết nối lại, một kết nối mới sẽ được mở; các lời gọi vẫn đang chờ trên socket đã đóng sẽ bị từ chối (reject).

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Xem [Giao thức truyền tải](./transports.md) để biết định dạng truyền tải (wire format), quá trình bắt tay (handshake), các sự kiện kết nối lại và chính sách retry. Để xem cơ chế caching và khử trùng lặp (deduplication) cho từng lần đọc, hãy xem [giao diện HTTP dạng fluent](#fluent-http-interface--caching-retry-circuit-breaking).

## Service proxy — RPC có kiểu dữ liệu {#service-proxies--typed-rpc}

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

Proxy này là một `Proxy` giúp phân giải mọi truy cập thuộc tính thành một lời gọi RPC tới dịch vụ được chỉ định tên. Không cần sinh mã tự động (code generation) — tệp `.d.ts` dùng chung của bạn là đủ.

Để tránh lặp lại tên dịch vụ dạng chuỗi và generic giữa máy chủ và client, hãy truyền một `ServiceDescriptor.of<T>(name, version?)` dùng chung từ `@omnitron-dev/netron-protocol` trực tiếp vào `client.service(desc)` hoặc `client.invoke(desc, method, args)`:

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

### Bộ mô tả dịch vụ (Service descriptor) {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Hữu ích khi xây dựng các UI tổng quát cần kiểm tra cấu trúc dịch vụ tại thời điểm chạy (runtime).

## Pipeline middleware {#middleware-pipeline}

Middleware chạy bao quanh mọi lời gọi. Gồm ba giai đoạn:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Mỗi middleware có một giá trị `priority` — giá trị nhỏ hơn sẽ chạy trước trong cùng giai đoạn.

### Middleware tích hợp sẵn {#built-in-middleware}

Tất cả middleware tích hợp sẵn đều là các **hàm khởi tạo (factory function)** (`create*`):

| Middleware | Giai đoạn | Mục đích |
| ---------- | --------- | -------- |
| `createAuthMiddleware` | pre | Đính kèm `Authorization: Bearer ...` từ một token provider |
| `createLoggingMiddleware` | pre + post + error | Ghi log có cấu trúc cho request/response |
| `createTimingMiddleware` | pre + post | Đo lường thời gian thực thi cho từng lời gọi |
| `createErrorTransformMiddleware` | error | Chuẩn hóa các lỗi truyền tải về một cấu trúc thống nhất |
| `createCsrfMiddleware` | pre | Đính kèm header double-submit CSRF (chế độ cookie) |

> **Không** có middleware cho retry, cache, hay circuit-breaker.
> Retry là một tùy chọn của `HttpClient`; caching và circuit breaking
> nằm trong [giao diện HTTP
> dạng fluent](#fluent-http-interface--caching-retry-circuit-breaking).
> Xem [Middleware → Không phải middleware](./middleware.md#not-middleware).

> `createClient(...)` trả về `NetronClient`, vốn **không** cung cấp phương thức `.use()`.
> Hãy đăng ký middleware trực tiếp trên `HttpClient` hoặc `WebSocketClient`.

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

### Middleware tùy chỉnh {#custom-middleware}

Một middleware là một hàm thuần `(ctx, next) => Promise<void>`; đăng ký bằng `http.use(fn, config?, stage?)` (hoặc `ws.use(...)`):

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

Xem [Middleware](./middleware.md) để biết cấu trúc đầy đủ của context, các giai đoạn và quy tắc đăng ký.

## Giao diện HTTP dạng fluent — caching, retry, circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Đối với các lời gọi qua giao thức HTTP, bạn có thể tùy chọn sử dụng **giao diện dạng fluent** để bổ sung cơ chế caching theo từng lời gọi, retry, khử trùng lặp, timeout và nhiều tính năng khác — mà không làm thay đổi pipeline middleware. Giao diện này được truy cập thông qua `queryFluentInterface<T>(...)` của HTTP peer (chỉ dành cho giao thức HTTP; không khả dụng trên WebSocket):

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

Mỗi phương thức có thể nối chuỗi (`.cache()`, `.retry()`, `.timeout()`, `.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …) đều trả về một proxy có thể cấu hình; hãy truy cập phương thức thông qua `.api` (hoặc gọi trực tiếp trên proxy) để thực thi. Cấu hình chỉ áp dụng cho duy nhất lời gọi đó.

> Các thành phần cơ bản của fluent (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) được re-export từ gốc gói
> và dùng chung với `@omnitron-dev/netron-http-core`.

### Cơ chế cache (Caching) {#caching}

Cơ chế caching được cung cấp bởi `HttpCacheManager` của giao diện fluent, không phải bởi middleware. Cấu hình cho từng lời gọi bằng `.cache(...)`:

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

Có thể gắn một `HttpCacheManager` dùng chung vào peer để mọi giao diện fluent mà nó tạo ra đều sử dụng cùng một cache và số liệu thống kê — đồng thời cho phép bạn vô hiệu hóa (invalidate) cache theo **tag** (dạng mảng của `invalidate()` khớp theo tag, không phải key):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Lưu ý:** Các tùy chọn `http.caching` / `http.cacheTTL` của `createClient`
> hiện không có tác dụng — `HttpClient` cơ bản không thực hiện
> cache. Hãy sử dụng giao diện fluent (hoặc query cache của netron-react —
> xem [Caching](./caching.md)) để cache phản hồi.

`LRUCache` (từ `@omnitron-dev/netron-browser/utils`) là một tiện ích cache giới hạn dung lượng dùng cho mục đích chung — không phải middleware cache request.

### Thử lại (Retry) & ngắt mạch (Circuit breaking) {#retry--circuit-breaking}

Phương thức `.retry(...)` của giao diện fluent nhận vào một `RetryOptions`:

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

Cơ chế circuit breaking được cấu hình trên một `RetryManager` thông qua `CircuitBreakerOptions` và được gắn vào peer:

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

Khi bộ ngắt mạch (breaker) ở trạng thái mở, các lời gọi sẽ thất bại nhanh (fail fast) với một `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, thông điệp `"Circuit breaker is open"`) cho đến khi hết thời gian chờ (cooldown); sau khi hết cooldown, một yêu cầu thăm dò (probe) sẽ chạy và nếu thành công thì bộ ngắt mạch sẽ đóng lại. Không có lớp `CircuitOpenError` — hãy kiểm tra `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Xác thực (Authentication) {#authentication}

Lớp thực tế là **`AuthenticationClient`** (từ `@omnitron-dev/netron-browser`) — không có `AuthManager`. Hãy khởi tạo một thực thể, gắn vào transport client, sau đó điều khiển bằng `setAuth()` / `clearAuth()` / `logout()`:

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

Các tính năng của `AuthenticationClient`:

- **Lưu trữ token (Token storage)** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage` (mặc định) / `NoopTokenStorage` (chế độ cookie).
- **Tự động làm mới & cô lập phiên (Auto-refresh & session isolation)** — lên lịch làm mới trước khi hết hạn qua `refreshConfig`; `refreshToken()` gộp chung các lời gọi trên cùng một refresh token và hủy bỏ các lần làm mới cũ hơn khi phiên thay đổi (`getSessionRevision()`).
- **Theo dõi phạm vi (Scope watching)** — `watchAuthScope(auth, onChange)` thông báo cho các thành phần sở hữu cache khi danh tính hiệu lực hoặc các quyền cấp (grants) thay đổi, đồng thời bỏ qua các lần làm mới định kỳ có cùng phạm vi.
- **Đồng bộ đa tab (Cross-tab sync)** — đăng nhập / đăng xuất ở một tab sẽ lan truyền tới tất cả các tab đang mở (thông qua sự kiện `storage`).
- **Hết thời gian không hoạt động (Inactivity timeout)** — tự động gọi `clearAuth()` sau N ms không có hoạt động (`inactivityConfig`).
- **Sự kiện (Events)** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`.

Đọc token hiện tại bằng `auth.getToken()` (đồng bộ, `string | undefined`) và kiểm tra trạng thái bằng `auth.isAuthenticated()`. Để xem tài liệu tham chiếu đầy đủ — các backend lưu trữ, cơ chế truyền token, chế độ cookie — hãy xem [Xác thực](./auth.md).

## Client đa backend {#multi-backend-client}

Khi ứng dụng giao tiếp với nhiều máy chủ Netron — ví dụ: một máy chủ cho định danh (identity), một cho phương tiện (media), một cho phân tích (analytics) — hãy bọc mỗi máy chủ trong một `BackendClient` và gộp chúng vào pool:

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

Một mẫu chuỗi (string pattern) sẽ khớp theo tiền tố (prefix), không phải dạng glob; dùng `RegExp` nếu cần khớp phức tạp hơn. Một lời gọi không khớp với quy tắc nào sẽ được chuyển tới `defaultBackend` thay vì ném lỗi. `MultiBackendClient` và `BackendPool` cũng cung cấp `getQueryScopeRevision()` và `onQueryScopeChange(listener)` — chúng tự động theo dõi các thực thể `AuthenticationClient` đã cấu hình thông qua `watchAuthScope` và tăng giá trị revision khi các backend được cập nhật hoặc gỡ bỏ.

### Kiểm tra sức khỏe (Health checks) {#health-checks}

`enableHealthChecks` (mặc định tắt) và `healthCheckInterval` (30 giây) giúp pool định kỳ thăm dò các backend của nó. Hệ thống sẽ không định tuyến lại khỏi một backend đang không khỏe mạnh — không có bảng chuyển đổi dự phòng (failover map) và không có chính sách `onUnhealthy`; một lời gọi tới backend đang gặp sự cố sẽ thất bại như mọi lời gọi thông thường khác.

→ Xem [Đa backend](./multi-backend.md) để biết về định tuyến, xác thực theo từng backend và React provider.

## Xử lý lỗi (Errors) {#errors}

Các lớp con của `TitanError` từ phía máy chủ sẽ giữ nguyên đúng lớp đó khi đến client — định dạng truyền tải bảo toàn tên constructor và `code`:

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

→ Xem [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx) để biết tài liệu tham chiếu đầy đủ về các mã lỗi.

## Các subpath {#subpaths}

| Subpath | Nội dung |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Tất cả thành phần, bao gồm `AuthenticationClient` cùng các helper lưu trữ token + truyền tải |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Chỉ `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Chỉ `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Tất cả middleware tích hợp sẵn |
| `@omnitron-dev/netron-browser/packet` | Các helper định dạng truyền tải (ít khi dùng trực tiếp) |
| `@omnitron-dev/netron-browser/errors` | Bản sao hệ thống phân cấp `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Phân tích URL, chuẩn hóa header, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Tất cả kiểu dữ liệu công khai |

Không có các subpath `/core`, `/core-tasks`, `/transport` hay `/routing` — những dòng mô tả đó trước đây đề cập đến một cấu trúc mà gói này không có, và mọi câu lệnh import theo các đường dẫn đó sẽ không thể phân giải. Những thành phần được nhắc đến thực chất nằm ở gốc gói hoặc dưới `/client`. Tương tự, `AuthenticationClient` nằm ở gốc gói chứ không phải dưới subpath `/auth`.

## Đặc tính hiệu năng {#performance-characteristics}

| Thao tác | Chi phí |
| -------- | ------- |
| HTTP RPC qua mạng LAN | 0.5–2 ms |
| WebSocket RPC sau khi đã kết nối | 0.1–0.5 ms |
| Kết nối lại WS từ trạng thái nguội (cold) | 100 ms – 1 s (tùy thuộc vào backoff) |
| Lời gọi được cache (trúng LRU) | ~0.01 ms (không qua mạng) |
| Chi phí middleware trên mỗi lời gọi | ~0.05 ms cho mỗi middleware đã đăng ký |
| Truy cập qua Proxy | ~0.01 ms cho mỗi lần đọc thuộc tính |

Kích thước bundle: ~20–30 kB (gzip) cho import từ gốc gói. Các import theo subpath có thể chỉ đóng gói đúng giao thức truyền tải bạn sử dụng (chỉ HTTP: ~12 kB).

## Ví dụ {#examples}

Gói này cung cấp sẵn các ví dụ có thể chạy được tại `packages/netron-browser/examples/` bao gồm:

- Cách sử dụng HTTP cơ bản
- Đăng ký nhận dữ liệu qua WebSocket (WebSocket subscriptions)
- Luồng xác thực (Authentication flow)
- Định tuyến đa backend (Multi-backend routing)
- Middleware tùy chỉnh

## Thực hành tốt nhất {#best-practices}

- **Sử dụng service proxy thay vì gọi `invoke` trực tiếp.** Kiểu dữ liệu được truyền xuyên suốt; việc tái cấu trúc mã nguồn vẫn đảm bảo an toàn.
- **Mỗi backend một client.** Đừng khởi tạo lại sau mỗi lần render — hãy xem client như một singleton tồn tại lâu dài.
- **Kết nối `AuthenticationClient` một lần duy nhất.** Đồng bộ hóa giữa các tab yêu cầu một thực thể duy nhất để chia sẻ trạng thái thông qua sự kiện `storage`.
- **Chỉ lưu bộ nhớ đệm (cache) cho các thao tác đọc idempotent, không cache thao tác ghi.** Các mutation nên vô hiệu hóa cache theo tag thay vì lưu cache.
- **Kiểm tra circuit breaker trước khi thử lại.** Một `RetryManager` được cấu hình với `circuitBreaker` sẽ kiểm tra trạng thái ngắt mạch trước mỗi lần thử, nhờ đó khi mạch đã ngắt, vòng lặp thử lại sẽ không tiếp tục gửi yêu cầu dồn dập vào một backend đã ngừng hoạt động.
- **Thiết lập `timeout` tường minh.** Mặc định của fetch trên trình duyệt gần như không có giới hạn thời gian; hãy trả về `TimeoutError` để mang lại trải nghiệm người dùng rõ ràng ở phía client.
- **Giới hạn số lần kết nối lại.** `maxReconnectAttempts` ngăn các tab cố gắng kết nối vô thời hạn sau khi hệ thống gặp sự cố ngừng hoạt động vĩnh viễn.

## Các anti-pattern cần tránh {#anti-patterns}

- **Lưu token đồng thời trong cookie và localStorage.** Hãy chỉ chọn một. Ngữ cảnh cross-site hoạt động tốt hơn với cookie HttpOnly; ứng dụng same-site phù hợp hơn với localStorage + `AuthenticationClient`.
- **Tạo client mới cho mỗi lần gọi.** Điều này làm mất tác dụng của cache, phá vỡ cơ chế kết nối lại WebSocket và gây lãng phí kết nối.
- **Bắt lỗi `Error` một cách chung chung.** Bạn sẽ mất thuộc tính `code` có kiểu rõ ràng; hãy luôn kiểm tra bằng `instanceof TitanError`.
- **Chồng chéo tùy chọn `retry` của `HttpClient` với phương thức nối chuỗi `.retry(...)`.** Việc thử lại hai tầng sẽ khuếch đại tải khi xảy ra lỗi; chỉ nên chọn một tầng.
- **`maxReconnectAttempts: Infinity`.** Khi máy chủ thực sự ngừng hoạt động, mọi tab sẽ giữ kết nối mở mãi mãi.

## Xem thêm {#see-also}

- [netron-react](./react.md) — Các React hook được xây dựng trên client này
- [Titan / Netron](../../titan/netron.md) — phía máy chủ
- [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx) — các lỗi định kiểu sẵn
- [Prism](../prism/index.md) — Các thành phần UI kết hợp cùng client này
