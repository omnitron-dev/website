---
sidebar_position: 3
id: "vi/frontend/netron/browser"
slug: "/vi/docs/frontend/netron/browser"
title: "Client trình duyệt netron-browser"
description: "Netron RPC client tối ưu cho trình duyệt — HTTP / WebSocket / đa backend."
locale: "vi"
canonicalId: "frontend/netron/browser"
canonicalSha256: "433ff43a3a30ae14"
---

# Client trình duyệt netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` là **RPC client trình duyệt không phụ thuộc framework** cho các service Titan. Hỗ trợ hai loại transport (HTTP + WebSocket), các service proxy an toàn kiểu dữ liệu (type-safe), một pipeline middleware (xác thực / ghi log / đo thời gian / chuyển đổi lỗi / CSRF), giao diện HTTP fluent tùy chọn cho caching / retry / ngắt mạch (circuit breaking), một `AuthenticationClient` hỗ trợ đồng bộ đa tab, và một pool đa backend khi bạn giao tiếp với nhiều hơn một máy chủ Netron.

> **Hoạt động với mọi frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron renderer —
> bất cứ nơi nào bạn có thể `import` một ES module. Không bị ràng buộc vào React.
> Để xem các hook / provider / tích hợp cache dành riêng cho React, hãy xem
> [netron-react](./react.md) — một lớp **tùy chọn** nằm trên
> gói này.
>
> **Phía máy chủ (server side)** nằm trong Titan tại
> `@omnitron-dev/titan/netron` (với đầy đủ cả bốn transport). Hãy ghép
> client này với máy chủ đó.

Đã được kiểm chứng đối chiếu với `packages/netron-browser/src/`.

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

> Caching, retry nâng cao và circuit breaking **không** nằm trong
> pipeline lời gọi (invocation pipeline) — chúng nằm trong [giao diện HTTP
> fluent](#fluent-http-interface--caching-retry-circuit-breaking) tùy chọn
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

## Transport {#transports}

`createClient` mặc định chọn HTTP. Chọn `'websocket'` cho một Netron
listener nhị phân. Trong cả hai trường hợp, hãy cung cấp một base URL tuyệt đối.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

HTTP client trực tiếp chỉ thử lại một lỗi mạng khi client bật
tính năng retry và lời gọi đó khai báo `idempotent: true`. Việc hủy bỏ và hết thời hạn
(deadline expiry) sẽ kết thúc lời gọi. Khi máy chủ phản hồi với HTTP `429` hoặc `503`, `HttpClient` chấp nhận
các từ chối từ gateway không tương quan (`{ success: false, error: { code, message, details? } }`
không có `id`/`data`/`result`), phân tích header `Retry-After` dạng số hoặc ngày RFC-UTC,
và gắn `retryAfterMs?: number` vào `HttpRefusalError` được ném ra
(không thiết lập khi `Retry-After` bị thiếu hoặc sai định dạng); các RPC envelope trộn lẫn (ví
dụ Titan dạng phẳng `error: true` kết hợp với `id`, `success`, `data` hoặc
`result`) sẽ bị từ chối với `InvalidResponseError`. Cả `HttpClient` và
`WebSocketClient` đều ghi nhận phiên bản phiên làm việc (session revision) hiện tại của `AuthenticationClient`
trước `PRE_REQUEST` và hủy bỏ với `DOMException('Session changed', 'AbortError')`
nếu phiên thay đổi trước khi truyền đi. Khi WebSocket kết nối lại, một kết nối mới sẽ được mở;
các lời gọi vẫn đang chờ trên socket đã đóng sẽ bị reject.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Xem [Transport](./transports.md) để biết định dạng truyền tải (wire format), bắt tay (handshake), sự kiện kết nối lại
và chính sách thử lại (retry). Để xem cách caching và khử trùng lặp cho từng thao tác đọc, hãy xem
[giao diện HTTP fluent](#fluent-http-interface--caching-retry-circuit-breaking).

## Service proxy — RPC có kiểu dữ liệu {#service-proxies--typed-rpc}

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

Proxy này là một `Proxy` giúp phân giải mọi truy cập thuộc tính thành một
lời gọi RPC `invoke(...)` trả về một `Promise` tới service được đặt tên
(nó không trả về `AsyncIterable` — đối với các subscription do máy chủ đẩy qua
WebSocket, hãy dùng `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`,
`WebSocketPeer`, hoặc `useSubscription` từ `@omnitron-dev/netron-react`). Không
cần sinh mã (code generation) — file `.d.ts` dùng chung của bạn là đủ.

Để tránh lặp lại chuỗi tên service và các kiểu generic giữa server và client,
hãy truyền một `ServiceDescriptor.of<T>(name, version?)` dùng chung từ
`@omnitron-dev/netron-protocol` trực tiếp vào `client.service(desc)` hoặc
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

### Bộ mô tả service {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.name, desc.version, desc.methods
```

Hữu ích để xây dựng các UI tổng quát có khả năng kiểm tra thông tin của một service tại
thời điểm chạy (runtime).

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

Mỗi middleware có một giá trị `priority` — số nhỏ hơn sẽ chạy trước trong
giai đoạn của nó.

### Middleware tích hợp sẵn {#built-in-middleware}

Tất cả các middleware tích hợp sẵn đều là **hàm factory** (`create*`):

| Middleware | Giai đoạn | Mục đích |
| ---------- | --------- | -------- |
| `createAuthMiddleware` | pre | Đính kèm `Authorization: Bearer ...` từ một token provider |
| `createLoggingMiddleware` | pre + post + error | Ghi log request/response có cấu trúc |
| `createTimingMiddleware` | pre + post | Số liệu thời lượng cho từng lời gọi |
| `createErrorTransformMiddleware` | error | Chuẩn hóa lỗi transport về một cấu trúc nhất quán |
| `createCsrfMiddleware` | pre | Đính kèm header CSRF double-submit (chế độ cookie) |

> **Không** có middleware retry, cache, hay circuit-breaker.
> Retry là một tùy chọn của `HttpClient`; caching và circuit breaking
> nằm trong [giao diện HTTP
> fluent](#fluent-http-interface--caching-retry-circuit-breaking).
> Xem [Middleware → Không phải middleware](./middleware.md#not-middleware).

> `createClient(...)` trả về `NetronClient`, đối tượng này **không** cung cấp `.use()`.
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

Một middleware là một hàm thuần `(ctx, next) => Promise<void>`;
đăng ký nó bằng `http.use(fn, config?, stage?)` (hoặc `ws.use(...)`):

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

Xem [Middleware](./middleware.md) để biết cấu trúc đầy đủ của context,
các giai đoạn và quy tắc đăng ký.

## Giao diện HTTP fluent — caching, retry, circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Đối với các lời gọi qua HTTP transport, bạn có thể tùy chọn sử dụng một **giao diện fluent**
bổ sung caching, retry, khử trùng lặp (deduplication), timeout và nhiều tính năng khác cho từng lời gọi
— mà không cần đụng vào pipeline middleware. Nó được truy cập
thông qua `queryFluentInterface<T>(...)` của HTTP peer (chỉ dành cho HTTP
transport; không khả dụng trên WebSocket):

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

Mỗi phương thức có thể nối chuỗi (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
trả về một `ConfigurableProxy`; hãy gọi trực tiếp phương thức của service trên
proxy trả về để thực thi (**không** nối thêm `.api` sau khi
chuỗi hóa — `.api` chỉ tồn tại trên `FluentInterface` cho các lời gọi
chưa cấu hình; trong TypeScript strict mode, hãy thu hẹp kiểu của proxy đã cấu hình
hoặc dùng `QueryBuilder`). Cấu hình chỉ áp dụng cho duy nhất lời gọi đó.

> Các thành phần cơ bản của fluent (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) được re-export từ gốc của gói
> và dùng chung với `@omnitron-dev/netron-http-core`.

### Caching (Bộ nhớ đệm) {#caching}

Caching được cung cấp bởi `HttpCacheManager` của giao diện fluent,
không phải bởi một middleware. Cấu hình nó cho từng lời gọi với `.cache(...)`:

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

Một `HttpCacheManager` dùng chung có thể được gắn vào peer để mọi
giao diện fluent do nó tạo ra đều sử dụng cùng một cache + thống kê — và nhờ đó
bạn có thể vô hiệu hóa theo **tag** (dạng mảng của `invalidate()`
sẽ khớp theo tag, không phải theo key):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Lưu ý:** `NetronClientOptions.http` (`createClient`) không có tùy chọn caching
> tích hợp sẵn (chỉ có `{ redirect?, retry?, maxRetries? }`); chỉ `HttpBackendOptions`
> đa backend còn giữ lại các trường cũ không hoạt động `caching`/`cacheTTL`/`batching`.
> Hãy sử dụng giao diện fluent (`HttpCacheManager`) hoặc query cache của `netron-react`
> (xem [Caching](./caching.md)) để cache phản hồi.

`LRUCache` (từ `@omnitron-dev/netron-browser/utils`) là một
tiện ích cache giới hạn kích thước đa năng — không phải là middleware cache request.

### Retry & ngắt mạch (circuit breaking) {#retry--circuit-breaking}

Phương thức `.retry(...)` của fluent nhận một `RetryOptions` (`shouldRetry` mặc định
yêu cầu `idempotent: true` cho HTTP `429` cũng như `408`, `5xx`, ngắt kết nối (reset), và
timeout; chỉ các lỗi trước khi kết nối như `ECONNREFUSED`/`ENOTFOUND` mới thử lại
mà không cần `idempotent: true`, và `TitanError.responseStatus` được ưu tiên hơn
các mã đã giải mã). `RetryManager` tuân thủ các khoảng thời gian `retryAfterMs` /
`details.retryAfter` từ máy chủ (thất bại ngay lập tức nếu thời gian chờ yêu cầu vượt quá
`maxDelay` hoặc `2_147_483_647` ms), sử dụng cửa sổ trượt theo dấu thời gian (rolling timestamp window) với một
lần thăm dò half-open duy nhất cho circuit breaking, và cô lập các ngoại lệ từ observer
để lỗi của listener không bao giờ phát lại một lời gọi đã được xác nhận:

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

Circuit breaking được cấu hình trên một `RetryManager` thông qua
`CircuitBreakerOptions` và gắn vào peer:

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

Khi bộ ngắt mạch (breaker) đang mở (open), các lời gọi sẽ thất bại nhanh (fail fast) với một `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, thông báo
`"Circuit breaker is open"`) cho đến khi hết thời gian chờ phục hồi (cooldown); sau
khi hết cooldown, bộ ngắt mạch chuyển sang trạng thái `half-open` và đóng lại sau
`successThreshold` lần thăm dò thành công liên tiếp (mặc định `3`). Không có
lớp `CircuitOpenError` — hãy kiểm tra `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Xác thực {#authentication}

Lớp thực tế là **`AuthenticationClient`** (từ
`@omnitron-dev/netron-browser`) — không có `AuthManager`.
Hãy khởi tạo một instance, gắn nó vào transport client, sau đó điều khiển nó
bằng `setAuth()` / `clearAuth()` / `logout()`:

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

- **Lưu trữ token** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage` (mặc định) / `NoopTokenStorage` (chế độ
  cookie).
- **Tự động làm mới & cô lập phiên** — lên lịch làm mới trước khi hết hạn thông qua
  `refreshConfig`; `refreshToken()` gộp các lời gọi theo từng refresh token và hủy bỏ
  các lần làm mới đã lỗi thời khi phiên thay đổi (`getSessionRevision()`).
- **Theo dõi phạm vi (Scope watching)** — `watchAuthScope(auth, onChange)` thông báo cho các chủ sở hữu cache
  khi danh tính hoặc quyền thực tế thay đổi trong khi bỏ qua các lần làm mới thông thường
  có cùng phạm vi.
- **Đồng bộ đa tab** — đăng nhập / đăng xuất ở một tab sẽ lan truyền
  tới tất cả các tab đang mở (thông qua sự kiện `storage`).
- **Hết thời gian không hoạt động** — tự động gọi `clearAuth()` sau N ms không có
  hoạt động (`inactivityConfig`).
- **Sự kiện** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Đọc token hiện tại bằng `auth.getToken()` (đồng bộ,
`string | undefined`) và kiểm tra trạng thái bằng
`auth.isAuthenticated()`. Để xem tài liệu tham khảo đầy đủ — các backend lưu trữ,
transport token, chế độ cookie — hãy xem
[Xác thực (Auth)](./auth.md).

## Client đa backend {#multi-backend-client}

Khi ứng dụng giao tiếp với nhiều máy chủ Netron — ví dụ, một máy chủ cho
danh tính, một cho media, một cho phân tích — hãy bọc mỗi máy chủ trong một
`BackendClient` và gộp chúng vào pool:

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

Một chuỗi pattern khớp theo tiền tố (prefix), không phải dạng glob; một `RegExp`
sẽ xử lý các trường hợp phức tạp hơn. Một lời gọi không khớp với quy tắc nào sẽ đi tới
`defaultBackend` thay vì ném lỗi. `MultiBackendClient` và `BackendPool`
cũng cung cấp `getQueryScopeRevision()` và `onQueryScopeChange(listener)` — chúng
tự động theo dõi các instance `AuthenticationClient` đã cấu hình thông qua
`watchAuthScope` và tăng số phiên bản (revision) khi backend được cập nhật hoặc
gỡ bỏ. Để tạm dừng các lời gọi mới tới một backend có tên cụ thể trong khi vẫn cho phép các lời gọi đang thực thi
hoàn thành (không bao giờ định tuyến lại sang backend khác), hãy đặt `draining: true` trong cấu hình của nó
hoặc gọi `client.setBackendDraining(name, true)` và kiểm tra
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`):
các lời gọi mới (bao gồm cả các service proxy đang được giữ) sẽ bị từ chối ngay lập tức với `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) và dừng các lần thử lại auth/mạng qua HTTP.

### Kiểm tra trạng thái (Health check) {#health-checks}

`enableHealthChecks` (mặc định tắt) và `healthCheckInterval`
(30 giây) giúp pool thăm dò định kỳ các backend của nó. Không có gì tự động định tuyến lại
khỏi một backend không khỏe mạnh — không có bản đồ chuyển đổi dự phòng (failover map) và không có
chính sách `onUnhealthy`; một lời gọi tới backend đang ngừng hoạt động sẽ thất bại giống như
mọi lời gọi khác.

→ [Đa backend (Multi-backend)](./multi-backend.md) để xem về định tuyến, xác thực
theo từng backend và React provider.

## Lỗi {#errors}

Cấu trúc lỗi phụ thuộc vào tầng truyền tải bạn sử dụng:

- **`HttpClient` mặc định** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })` và HTTP `MultiBackendClient`) ném ra một `Error` thuần được định kiểu theo interface `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, chỉ được export dưới dạng type — không phải lớp runtime) cho các từ chối từ phía server, và `Error` thuần với `code: 'TIMEOUT'` hoặc `code: 'NETWORK_ERROR'` cho lỗi hết thời gian chờ ở client và sự cố mạng. Qua HTTP RPC, `code` là chuỗi mã trạng thái HTTP (`'404'`, `'401'`) hoặc `details.errorCode` nghiệp vụ.
- **`WebSocketClient` nhị phân** và API fluent cấp thấp hơn **`HttpRemotePeer` / `HttpConnection`** tái tạo lại các instance `TitanError` (với `ErrorCode` dạng số) và ném ra `NetworkError` / `TimeoutError`.

Sử dụng `errorStatus(e)` từ `@omnitron-dev/netron-browser/middleware` (hoặc kiểm tra `(e as HttpRefusalError).status` song song với `e instanceof TitanError`) để mã nguồn hoạt động nhất quán trên cả hai tầng truyền tải HTTP và WebSocket:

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

→ Xem [Xử lý lỗi](./errors.md) và [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx)
để tham khảo đầy đủ các mã lỗi.

## Đường dẫn con {#subpaths}

| Đường dẫn con | Nội dung |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Toàn bộ tính năng, bao gồm `AuthenticationClient`, lưu trữ token + helper truyền tải, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` để quản lý vòng đời/kết nối lại của WebSocket pool), `LeaderStatus` và `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Chỉ riêng `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Chỉ riêng `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Chỉ riêng `BackendClient` (tự động nạp động đúng tầng truyền tải đã cấu hình ở lần gọi `connect()`/`invoke()` đầu tiên) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (chỉ nạp các tầng truyền tải cần thiết theo nhu cầu) |
| `@omnitron-dev/netron-browser/middleware` | Toàn bộ middleware tích hợp sẵn |
| `@omnitron-dev/netron-browser/packet` | Các helper định dạng truyền tải wire-format (hiếm khi dùng trực tiếp) |
| `@omnitron-dev/netron-browser/errors` | Bản sao hệ thống phân cấp `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Phân tích URL, chuẩn hóa header, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Toàn bộ public type (bao gồm `BackendAdmission`) |

Không tồn tại các đường dẫn con `/core`, `/core-tasks`, `/transport` hay `/routing` — những
hàng đó mô tả một cấu trúc mà gói không hề có, và việc import theo bất kỳ đường dẫn nào
trong số đó sẽ không thể phân giải được. Những thành phần được nêu tên đều nằm ở root hoặc dưới `/client`.
Tương tự, `AuthenticationClient` nằm ở root chứ không nằm dưới đường dẫn con `/auth`.

## Đặc tính hiệu năng {#performance-characteristics}

| Thao tác | Chi phí |
| --------- | ---- |
| HTTP RPC qua mạng LAN | 0.5–2 ms |
| WebSocket RPC sau khi đã kết nối | 0.1–0.5 ms |
| Kết nối lại WS từ trạng thái nguội | 100 ms – 1 s (tùy thuộc vào backoff) |
| Lời gọi được cache (trúng LRU) | ~0.01 ms (không qua mạng) |
| Chi phí phụ của middleware cho mỗi lần gọi | ~0.05 ms cho mỗi middleware đã đăng ký |
| Truy cập qua proxy | ~0.01 ms cho mỗi lần đọc thuộc tính |

Kích thước bundle: ~20–30 kB sau khi gzip cho import từ root. Việc import theo đường dẫn con
có thể chỉ đóng gói đúng tầng truyền tải bạn sử dụng (chỉ dùng HTTP: ~12 kB).

## Ví dụ {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` minh họa
cách tiêu thụ `ReadableStream` qua WebSocket nhị phân; xem [Tầng truyền tải](./transports.md),
[Xác thực](./auth.md), [Đa backend](./multi-backend.md) và
[Middleware](./middleware.md) để tham khảo các hướng dẫn về HTTP, xác thực và định tuyến.

## Thực hành tốt nhất {#best-practices}

- **Dùng service proxy thay vì gọi `invoke` thô.** Kiểu dữ liệu được truyền xuyên suốt;
  việc tái cấu trúc mã nguồn vẫn đảm bảo an toàn.
- **Mỗi backend một client.** Đừng khởi tạo lại ở mỗi lần render —
  hãy coi client như một singleton sống lâu dài.
- **Gắn kết `AuthenticationClient` một lần duy nhất.** Đồng bộ giữa các tab yêu cầu
  một instance duy nhất để chia sẻ trạng thái qua sự kiện `storage`.
- **Chỉ cache các thao tác đọc idempotent, không cache thao tác ghi.** Các thao tác thay đổi dữ liệu
  nên vô hiệu hóa cache theo tag, không lưu cache.
- **Kiểm tra circuit breaker trước khi thử lại.** Một `RetryManager` được cấu hình
  với `circuitBreaker` sẽ kiểm tra trạng thái ngắt mạch trước mỗi lần thử,
  nhờ đó khi mạch bị ngắt sẽ ngăn vòng lặp thử lại dồn tải vào một
  backend đã ngừng hoạt động.
- **Thiết lập `timeout` một cách tường minh.** `HttpClient` mặc định `timeout`
  là `30_000` ms và reject với `Error` thuần
  (`code: 'TIMEOUT'`) hoặc `HttpRefusalError` khi tầng truyền tải từ chối
  (`WebSocketClient` và `HttpRemotePeer` tái tạo
  `TitanError` / `TimeoutError`); hãy tinh chỉnh timeout theo từng endpoint để
  mang lại trải nghiệm người dùng nhất quán trên client.
- **Giới hạn số lần kết nối lại.** `maxReconnectAttempts` ngăn các tab
  thử kết nối vô hạn sau khi xảy ra sự cố ngừng hoạt động vĩnh viễn.

## Phản mẫu cần tránh {#anti-patterns}

- **Lưu token ở cả cookie lẫn localStorage.** Hãy chọn một. Các ngữ cảnh
  cross-site hoạt động tốt hơn với cookie HttpOnly; các ứng dụng same-site
  hoạt động tốt hơn với localStorage + `AuthenticationClient`.
- **Tạo client mới cho mỗi lần gọi.** Điều này làm mất tác dụng của cache, phá vỡ cơ chế kết nối lại WS
  và gây lãng phí kết nối.
- **Bắt `Error` một cách chung chung.** Việc làm mất mã lỗi định kiểu hoặc mã trạng thái HTTP
  sẽ che giấu các lỗi có thể xử lý được; hãy kiểm tra `instanceof TitanError`
  (cùng `errorStatus(e)` / `HttpRefusalError` khi gọi
  trực tiếp `HttpClient`).
- **Xếp chồng tùy chọn `retry` của `HttpClient` với fluent
  `.retry(...)`.** Việc thử lại hai tầng sẽ khuếch đại tải lỗi; chỉ nên chọn một
  tầng.
- **`maxReconnectAttempts: Infinity`.** Một server thực sự đã chết
  sẽ giữ kết nối mở từ mọi tab mãi mãi.

## Xem thêm {#see-also}

- [netron-react](./react.md) — các React hook được xây dựng trên client này
- [Titan / Netron](../../titan/netron.md) — phía server
- [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx) — các lỗi định kiểu
- [Prism](../prism/index.md) — các thành phần UI kết hợp cùng client này
