---
sidebar_position: 3
id: "vi/frontend/netron/browser"
slug: "/vi/docs/frontend/netron/browser"
title: "netron-browser — RPC client cho trình duyệt"
description: "Netron RPC client tối ưu cho trình duyệt — HTTP / WebSocket / đa backend."
locale: "vi"
canonicalId: "frontend/netron/browser"
canonicalSha256: "793f21b5d952d238"
---

# netron-browser — RPC client cho trình duyệt {#netron-browser}

`@omnitron-dev/netron-browser` là **RPC client trình duyệt không phụ thuộc framework** dành cho các service Titan. Thư viện cung cấp hai transport (HTTP + WebSocket), các service proxy an toàn kiểu (type-safe), một pipeline middleware (xác thực / logging / đo thời gian / chuyển đổi lỗi / CSRF), một giao diện HTTP fluent tùy chọn để caching / retry / circuit breaking, `AuthenticationClient` hỗ trợ đồng bộ đa tab, và pool đa backend khi bạn giao tiếp với nhiều server Netron.

> **Hoạt động với mọi frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron renderer — bất cứ
> nơi nào bạn có thể `import` một ES module. Không bị ràng buộc với React.
> Để xem các hook / provider / tích hợp cache dành riêng cho React, hãy xem
> [netron-react](./react.md) — một lớp **tùy chọn** nằm phía trên
> package này.
>
> **Phía server** nằm bên trong Titan tại
> `@omnitron-dev/titan/netron` (với đầy đủ cả bốn transport). Hãy ghép
> client này với server đó.

Đã kiểm chứng đối chiếu với `packages/netron-browser/src/`.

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
> pipeline thực thi lệnh gọi — chúng nằm trong [giao diện HTTP
> fluent](#fluent-http-interface--caching-retry-circuit-breaking) tùy chọn,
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

## Các transport {#transports}

`createClient` mặc định chọn HTTP. Chọn `'websocket'` cho listener
Netron nhị phân. Trong cả hai trường hợp, hãy cung cấp base URL tuyệt đối.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

HTTP client trực tiếp chỉ retry khi gặp lỗi mạng nếu client bật
tính năng retry và lệnh gọi đó khai báo `idempotent: true`. Việc hủy bỏ (cancellation) và hết hạn
deadline sẽ kết thúc lệnh gọi. Khi server phản hồi với HTTP `429` hoặc `503`, `HttpClient` chấp nhận
các phản hồi từ chối từ gateway không có tương quan (`{ success: false, error: { code, message, details? } }`
không có `id`/`data`/`result`), phân tích cú pháp header `Retry-After` dạng số hoặc ngày RFC-UTC,
và gắn `retryAfterMs?: number` vào `HttpRefusalError` được ném ra
(không đặt nếu `Retry-After` bị thiếu hoặc sai định dạng); các RPC envelope hỗn hợp (ví dụ
`error: true` dạng phẳng của Titan kết hợp với `id`, `success`, `data` hoặc
`result`) sẽ bị từ chối với `InvalidResponseError`. Cả `HttpClient` và
`WebSocketClient` đều ghi nhận phiên bản session hiện tại của `AuthenticationClient`
trước `PRE_REQUEST` và hủy bỏ với `DOMException('Session changed', 'AbortError')`
nếu session thay đổi trước khi truyền đi. Khi WebSocket kết nối lại, một kết nối mới sẽ được mở; các lệnh gọi vẫn đang chờ trên socket đã đóng sẽ bị reject.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Xem [Transports](./transports.md) để biết định dạng truyền tải (wire format), handshake, các sự kiện
kết nối lại và chính sách retry. Để xem caching theo từng lượt đọc và khử trùng lặp (deduplication), hãy xem
[giao diện HTTP fluent](#fluent-http-interface--caching-retry-circuit-breaking).

## Service proxy — RPC định kiểu {#service-proxies--typed-rpc}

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

Proxy này là một `Proxy` ánh xạ mọi truy cập thuộc tính thành một
lệnh gọi RPC tới service được đặt tên. Không cần sinh mã (code generation) —
file `.d.ts` dùng chung của bạn là đủ.

Để tránh lặp lại chuỗi tên service và generic giữa server và client,
hãy truyền trực tiếp `ServiceDescriptor.of<T>(name, version?)` dùng chung từ
`@omnitron-dev/netron-protocol` vào `client.service(desc)` hoặc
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

### Mô tả service (Service descriptor) {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Hữu ích để xây dựng các UI tổng quát có thể kiểm tra thông tin service tại
runtime.

## Pipeline middleware {#middleware-pipeline}

Middleware chạy xung quanh mọi lệnh gọi. Gồm ba giai đoạn:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Mỗi middleware có một `priority` — giá trị nhỏ hơn sẽ chạy trước trong cùng
giai đoạn của nó.

### Middleware tích hợp sẵn {#built-in-middleware}

Tất cả middleware tích hợp sẵn đều là các **hàm factory** (`create*`):

| Middleware | Giai đoạn | Mục đích |
| ---------- | --------- | -------- |
| `createAuthMiddleware` | pre | Gắn `Authorization: Bearer ...` từ một token provider |
| `createLoggingMiddleware` | pre + post + error | Ghi log request/response có cấu trúc |
| `createTimingMiddleware` | pre + post | Số liệu thời lượng cho từng lệnh gọi |
| `createErrorTransformMiddleware` | error | Chuẩn hóa lỗi transport về một cấu trúc nhất quán |
| `createCsrfMiddleware` | pre | Gắn header CSRF double-submit (chế độ cookie) |

> **Không** có middleware retry, cache hay circuit-breaker.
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

Xem [Middleware](./middleware.md) để biết đầy đủ cấu trúc context,
các giai đoạn và quy tắc đăng ký.

## Giao diện HTTP fluent — caching, retry, circuit breaking {#fluent-http-interface--caching-retry-circuit-breaking}

Đối với các lệnh gọi qua HTTP transport, bạn có thể chọn sử dụng một **giao diện fluent**
bổ sung caching, retry, deduplication, timeout theo từng lệnh gọi và nhiều tính năng
khác — mà không cần chạm vào pipeline middleware. Giao diện này được truy cập
thông qua `queryFluentInterface<T>(...)` của HTTP peer (chỉ dành cho HTTP
transport; không khả dụng qua WebSocket):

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

Mỗi phương thức có thể nối chuỗi (`.cache()`, `.retry()`, `.timeout()`,
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …)
trả về một proxy có thể cấu hình; hãy truy cập phương thức thông qua `.api`
(hoặc gọi trực tiếp trên proxy) để thực thi. Cấu hình
chỉ áp dụng cho duy nhất lệnh gọi đó.

> Các thành phần nền tảng của giao diện fluent (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) được re-export từ thư mục gốc của package
> và dùng chung với `@omnitron-dev/netron-http-core`.

### Caching {#caching}

Tính năng caching được cung cấp bởi `HttpCacheManager` của giao diện fluent,
không phải bởi middleware. Cấu hình nó cho từng lệnh gọi với `.cache(...)`:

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

Một `HttpCacheManager` dùng chung có thể được gắn vào peer để mọi
giao diện fluent mà nó tạo ra đều dùng chung một cache + thống kê — và nhờ đó
bạn có thể vô hiệu hóa theo **tag** (dạng mảng của `invalidate()`
sẽ khớp theo tag, không phải key):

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

`LRUCache` (từ `@omnitron-dev/netron-browser/utils`) là một
tiện ích cache giới hạn dung lượng đa năng — không phải một middleware cache
request.

### Retry & circuit breaking {#retry--circuit-breaking}

Phương thức `.retry(...)` của giao diện fluent nhận vào `RetryOptions` (`shouldRetry` mặc định
yêu cầu `idempotent: true` cho HTTP `429` cũng như `408`, `5xx`, reset kết nối và
timeout; chỉ các lỗi trước khi thiết lập kết nối như `ECONNREFUSED`/`ENOTFOUND` mới retry
mà không cần `idempotent: true`, và `TitanError.responseStatus` được ưu tiên hơn
mã lỗi đã giải mã). `RetryManager` tuân thủ cửa sổ `retryAfterMs` /
`details.retryAfter` từ server (thất bại ngay lập tức nếu thời gian chờ yêu cầu vượt quá
`maxDelay` hoặc `2_147_483_647` ms), sử dụng cửa sổ dấu thời gian trượt (rolling timestamp window) với một
lượt thăm dò half-open duy nhất cho circuit breaking, và cô lập các ngoại lệ từ observer
để lỗi trong listener không bao giờ phát lại một lệnh gọi đã cam kết:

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

Khi breaker đang mở (open), các lệnh gọi sẽ thất bại nhanh với một `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, thông báo
`"Circuit breaker is open"`) cho đến khi hết thời gian cooldown; sau
cooldown, một lượt thăm dò sẽ chạy và nếu thành công sẽ đóng breaker lại. Không có
class `CircuitOpenError` — hãy kiểm tra `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Xác thực {#authentication}

Class thực tế là **`AuthenticationClient`** (từ
`@omnitron-dev/netron-browser`) — không có `AuthManager`.
Hãy khởi tạo một instance, gắn nó vào transport client, sau đó điều khiển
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
- **Tự động làm mới & cô lập session** — lên lịch làm mới trước khi hết hạn qua
  `refreshConfig`; `refreshToken()` gộp các lệnh gọi theo từng refresh token và hủy bỏ
  các lượt làm mới đã bị thay thế khi session thay đổi (`getSessionRevision()`).
- **Theo dõi phạm vi (Scope watching)** — `watchAuthScope(auth, onChange)` thông báo cho các bên sở hữu cache
  khi danh tính hoặc quyền hạn hiệu lực thay đổi, đồng thời bỏ qua các lần làm mới thông thường
  trong cùng phạm vi.
- **Đồng bộ đa tab** — đăng nhập / đăng xuất ở một tab sẽ lan truyền
  sang tất cả các tab đang mở (thông qua sự kiện `storage`).
- **Hết giờ do không hoạt động** — tự động gọi `clearAuth()` sau N ms không có
  hoạt động (`inactivityConfig`).
- **Sự kiện** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Đọc token hiện tại bằng `auth.getToken()` (đồng bộ,
`string | undefined`) và kiểm tra trạng thái bằng
`auth.isAuthenticated()`. Để xem tài liệu tham chiếu đầy đủ — các backend lưu trữ,
token transport, chế độ cookie — hãy xem
[Xác thực](./auth.md).

## Client đa backend {#multi-backend-client}

Khi ứng dụng giao tiếp với nhiều server Netron — ví dụ một server cho
định danh, một cho media, một cho phân tích — hãy bọc mỗi server trong một
`BackendClient` và gom chúng vào pool:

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

Mẫu chuỗi (string pattern) khớp theo tiền tố, không phải dạng glob; dùng `RegExp`
để xử lý các mẫu phức tạp hơn. Lệnh gọi không khớp với quy tắc nào sẽ đi tới
`defaultBackend` thay vì ném lỗi. `MultiBackendClient` và `BackendPool`
cũng cung cấp `getQueryScopeRevision()` và `onQueryScopeChange(listener)` — chúng
tự động theo dõi các `AuthenticationClient` đã cấu hình thông qua
`watchAuthScope` và tăng số phiên bản (revision) khi các backend được cập nhật hoặc
gỡ bỏ. Để tạm dừng nhận lệnh gọi mới tới một backend được đặt tên trong khi vẫn cho phép các lệnh gọi đang chạy
hoàn tất (không bao giờ định tuyến lại sang backend khác), hãy đặt `draining: true` trong cấu hình của nó
hoặc gọi `client.setBackendDraining(name, true)` và kiểm tra
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`):
các lệnh gọi mới (bao gồm cả các service proxy đang giữ tham chiếu) sẽ bị reject ngay lập tức với `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) và dừng các lượt retry xác thực/mạng qua HTTP.

### Kiểm tra sức khỏe (Health checks) {#health-checks}

`enableHealthChecks` (mặc định tắt) và `healthCheckInterval`
(30s) khiến pool thăm dò định kỳ các backend của nó. Không có cơ chế nào tự định tuyến
tránh khỏi một backend đang gặp sự cố — không có bản đồ chuyển đổi dự phòng (failover map) và không có
chính sách `onUnhealthy`; lệnh gọi tới một backend đang ngừng hoạt động sẽ thất bại như
mọi lệnh gọi khác.

→ Xem [Đa backend](./multi-backend.md) để biết cách định tuyến, xác thực theo từng backend
và React provider.

## Lỗi {#errors}

Các lớp con `TitanError` phía server khi tới client vẫn giữ nguyên class đó —
định dạng truyền tải (wire format) bảo toàn tên constructor và
`code`:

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

→ Xem [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx)
để biết bảng tham chiếu mã lỗi đầy đủ.

## Các subpath {#subpaths}

| Subpath | Nội dung |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Tất cả mọi thứ, bao gồm `AuthenticationClient`, trình lưu trữ token + các helper cho transport, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` để quản lý vòng đời/kết nối lại WebSocket theo pool), và `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Chỉ `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Chỉ `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Chỉ `BackendClient` (tải động duy nhất transport đã cấu hình ở lần gọi `connect()`/`invoke()` đầu tiên) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (chỉ tải các transport cần thiết khi có nhu cầu) |
| `@omnitron-dev/netron-browser/middleware` | Toàn bộ middleware tích hợp sẵn |
| `@omnitron-dev/netron-browser/packet` | Các helper định dạng wire-format (hiếm khi dùng trực tiếp) |
| `@omnitron-dev/netron-browser/errors` | Bản sao hệ thống phân cấp `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Phân tích URL, chuẩn hóa header, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Tất cả các kiểu công khai (bao gồm `BackendAdmission`, `LeaderStatus`) |

Không có subpath `/core`, `/core-tasks`, `/transport` hay `/routing` — các
hàng đó mô tả một bố cục mà package không hề có, và bất kỳ lệnh import nào
theo chúng đều sẽ không thể resolve. Những gì chúng đặt tên thực chất nằm ở gốc hoặc dưới `/client`.
Tương tự, `AuthenticationClient` nằm ở gốc, không nằm dưới subpath `/auth`.

## Đặc tính hiệu năng {#performance-characteristics}

| Thao tác | Chi phí |
| --------- | ---- |
| HTTP RPC qua LAN | 0.5–2 ms |
| WebSocket RPC sau khi kết nối | 0.1–0.5 ms |
| Kết nối lại WS từ trạng thái nguội | 100 ms – 1 s (phụ thuộc vào backoff) |
| Lệnh gọi có cache (trúng LRU) | ~0.01 ms (không qua mạng) |
| Chi phí phụ của middleware mỗi lần gọi | ~0.05 ms cho mỗi middleware đã đăng ký |
| Truy cập qua Proxy | ~0.01 ms mỗi lần đọc thuộc tính |

Kích thước bundle: ~20–30 kB đã gzip cho import gốc. Các subpath import
có thể chỉ đóng gói đúng transport bạn sử dụng (chỉ HTTP: ~12 kB).

## Ví dụ {#examples}

Package cung cấp sẵn các ví dụ có thể chạy được tại
`packages/netron-browser/examples/`, bao gồm:

- Sử dụng HTTP cơ bản
- Đăng ký nhận tin qua WebSocket (subscriptions)
- Luồng xác thực
- Định tuyến đa backend
- Middleware tùy chỉnh

## Thực hành tốt nhất {#best-practices}

- **Dùng service proxy, không dùng `invoke` thô.** Kiểu dữ liệu được truyền xuyên suốt;
  quá trình refactor vẫn đảm bảo an toàn.
- **Một client cho mỗi backend.** Đừng khởi tạo lại ở mỗi lần render —
  hãy coi client như một singleton sống lâu dài.
- **Kết nối `AuthenticationClient` một lần duy nhất.** Đồng bộ hóa giữa các tab yêu cầu
  một instance duy nhất để chia sẻ trạng thái qua sự kiện `storage`.
- **Cache các thao tác đọc idempotent, không cache thao tác ghi.** Các mutation nên
  vô hiệu hóa (invalidate) cache theo tag, chứ không cache lại.
- **Circuit breaker trước retry.** Một `RetryManager` được cấu hình
  với `circuitBreaker` sẽ kiểm tra breaker trước mỗi lần thử,
  nhờ đó breaker đã ngắt sẽ ngăn vòng lặp retry tiếp tục dồn tải vào
  một backend đã chết.
- **Thiết lập `timeout`** một cách tường minh. Mặc định của fetch trên trình duyệt
  thực chất là không có timeout; hãy trả về dưới dạng `TimeoutError` để giữ
  trải nghiệm người dùng phía client gọn gàng.
- **Giới hạn số lần kết nối lại.** `maxReconnectAttempts` ngăn các tab
  cố gắng kết nối mãi mãi sau một sự cố ngừng hoạt động vĩnh viễn.

## Các lỗi thiết kế cần tránh (Anti-patterns) {#anti-patterns}

- **Lưu token trong cả cookie + localStorage.** Hãy chọn một. Các ngữ cảnh
  cross-site hoạt động tốt hơn với cookie HttpOnly; các ứng dụng same-site
  hoạt động tốt hơn với localStorage + `AuthenticationClient`.
- **Tạo client mới cho mỗi lần gọi.** Phá hỏng việc cache, làm gián đoạn cơ chế kết nối lại WS
  và gây lãng phí kết nối.
- **Bắt `Error` một cách chung chung.** Làm mất trường `code` có định kiểu;
  luôn kiểm tra `instanceof TitanError`.
- **Chồng tùy chọn `retry` của `HttpClient` với chuỗi gọi
  `.retry(...)`.** Việc retry hai lớp khuếch đại tải lỗi; chỉ nên chọn
  một lớp.
- **`maxReconnectAttempts: Infinity`.** Một máy chủ thực sự đã chết
  sẽ phải gánh các kết nối mở từ mọi tab mãi mãi.

## Xem thêm {#see-also}

- [netron-react](./react.md) — Các React hook được xây dựng trên client này
- [Titan / Netron](../../titan/netron.md) — phía máy chủ (server side)
- [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx) — các lỗi có định kiểu
- [Prism](../prism/index.md) — Các thành phần UI kết hợp cùng client này
