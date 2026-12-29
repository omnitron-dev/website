---
sidebar_position: 3
id: "vi/frontend/netron/browser"
slug: "/vi/docs/frontend/netron/browser"
title: "Trình khách trình duyệt netron-browser"
description: "Trình khách RPC Netron tối ưu cho trình duyệt — HTTP / WebSocket / đa backend."
locale: "vi"
canonicalId: "frontend/netron/browser"
canonicalSha256: "77feb15a449c9a08"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` là **trình khách RPC trên trình duyệt
không phụ thuộc framework** dành cho các dịch vụ Titan. Nó hỗ trợ
song song hai giao thức truyền tải (HTTP + WebSocket), proxy dịch vụ
an toàn kiểu, pipeline middleware (xác thực / ghi log / đo thời gian /
chuyển đổi lỗi / CSRF), giao diện HTTP dạng fluent tùy chọn cho
bộ nhớ đệm / thử lại / ngắt mạch, `AuthenticationClient` hỗ trợ đồng bộ
giữa các tab, và một pool đa backend khi ứng dụng giao tiếp với nhiều
máy chủ Netron.

> **Hoạt động với mọi frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, renderer của Electron —
> bất kỳ nơi nào bạn có thể `import` một ES module. Không bị ràng buộc với React.
> Để dùng các hook / provider / tích hợp cache dành riêng cho React, hãy xem
> [netron-react](./react.md) — một lớp **tùy chọn** nằm trên gói này.
>
> **Phía máy chủ** nằm trong Titan tại
> `@omnitron-dev/titan/netron` (với cả bốn giao thức truyền tải). Hãy kết hợp
> trình khách này với máy chủ đó.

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

> Bộ nhớ đệm, cơ chế thử lại nâng cao và ngắt mạch **không** nằm trong
> pipeline gọi hàm — chúng nằm trong [giao diện HTTP dạng fluent](#fluent-http-interface--caching-retry-circuit-breaking)
> tùy chọn được truy cập thông qua `peer.queryFluentInterface(...)`.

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

## Tùy chọn trình khách {#client-options}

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

## Giao thức truyền tải {#transports}

`createClient` mặc định chọn HTTP. Chọn `'websocket'` cho trình lắng nghe
Netron nhị phân. Trong cả hai trường hợp, hãy cung cấp URL cơ sở tuyệt đối.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Trình khách HTTP trực tiếp chỉ thử lại khi gặp lỗi mạng nếu trình khách bật
tính năng thử lại và lệnh gọi đó khai báo `idempotent: true`. Việc hủy hoặc
hết hạn thời gian chờ sẽ kết thúc lệnh gọi. Khi máy chủ phản hồi với mã HTTP
`429` hoặc `503`, `HttpClient` phân tích header `Retry-After` dạng số hoặc
ngày RFC-UTC và gắn `retryAfterMs?: number` vào `RefusalError` được ném ra.
Cả `HttpClient` và `WebSocketClient` đều ghi nhận phiên bản phiên làm việc hiện tại
của `AuthenticationClient` trước giai đoạn `PRE_REQUEST` và hủy bỏ với
`DOMException('Session changed', 'AbortError')` nếu phiên thay đổi trước khi truyền đi.
Khi WebSocket kết nối lại, một kết nối mới được mở; các lệnh gọi vẫn đang chờ
trên socket đã đóng sẽ bị từ chối (reject).

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Xem [Giao thức truyền tải](./transports.md) để biết định dạng truyền tải, bắt tay kết nối,
sự kiện kết nối lại và chính sách thử lại. Để lưu đệm theo từng lượt đọc và khử trùng lặp,
hãy xem [giao diện HTTP dạng fluent](#fluent-http-interface--caching-retry-circuit-breaking).

## Proxy dịch vụ — RPC định kiểu {#service-proxies--typed-rpc}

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

Proxy là một `Proxy` phân giải mọi thao tác truy cập thuộc tính thành một
lệnh gọi RPC tới dịch vụ được đặt tên. Không cần sinh mã tự động —
tệp `.d.ts` dùng chung của bạn là đủ.

Để tránh lặp lại tên dịch vụ dạng chuỗi và generic giữa máy chủ và trình khách,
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

### Bộ mô tả dịch vụ {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Hữu ích để xây dựng các giao diện người dùng tổng quát giúp kiểm tra dịch vụ tại
thời điểm chạy.

## Pipeline middleware {#middleware-pipeline}

Middleware chạy bao quanh mọi lệnh gọi. Có ba giai đoạn:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Mỗi middleware có một giá trị `priority` — giá trị nhỏ hơn chạy trước trong
giai đoạn của nó.

### Middleware tích hợp sẵn {#built-in-middleware}

Tất cả middleware tích hợp sẵn đều là **hàm tạo (factory function)** (`create*`):

| Middleware | Giai đoạn | Mục đích |
| ---------- | --------- | -------- |
| `createAuthMiddleware` | pre | Gắn `Authorization: Bearer ...` từ một trình cung cấp token |
| `createLoggingMiddleware` | pre + post + error | Ghi log yêu cầu/phản hồi có cấu trúc |
| `createTimingMiddleware` | pre + post | Số liệu thời lượng cho từng lệnh gọi |
| `createErrorTransformMiddleware` | error | Chuẩn hóa lỗi truyền tải về một dạng thống nhất |
| `createCsrfMiddleware` | pre | Gắn header CSRF double-submit (chế độ cookie) |

> **Không** có middleware thử lại, bộ nhớ đệm hay ngắt mạch.
> Thử lại là một tùy chọn của `HttpClient`; bộ nhớ đệm và ngắt mạch
> nằm trong [giao diện HTTP dạng fluent](#fluent-http-interface--caching-retry-circuit-breaking).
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

Xem [Middleware](./middleware.md) để biết đầy đủ cấu trúc ngữ cảnh,
các giai đoạn và quy tắc đăng ký.

## Giao diện HTTP dạng fluent — bộ nhớ đệm, thử lại, ngắt mạch {#fluent-http-interface--caching-retry-circuit-breaking}

Đối với các lệnh gọi qua giao thức HTTP, bạn có thể chọn dùng **giao diện fluent**
để bổ sung bộ nhớ đệm theo từng lệnh gọi, thử lại, khử trùng lặp, timeout và
nhiều tính năng khác — mà không cần chạm vào pipeline middleware. Nó được truy cập
thông qua `queryFluentInterface<T>(...)` của HTTP peer (chỉ dành cho giao thức
HTTP; không khả dụng qua WebSocket):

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
trả về một proxy có thể cấu hình; truy cập phương thức qua `.api`
(hoặc gọi trực tiếp trên proxy) để thực thi. Cấu hình
chỉ áp dụng cho lệnh gọi đó.

> Các thành phần cốt lõi của giao diện fluent (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) được xuất lại (re-export) từ gốc gói
> và dùng chung với `@omnitron-dev/netron-http-core`.

### Bộ nhớ đệm {#caching}

Bộ nhớ đệm được cung cấp bởi `HttpCacheManager` của giao diện fluent,
không phải bởi middleware. Cấu hình cho từng lệnh gọi bằng `.cache(...)`:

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

Có thể gắn một `HttpCacheManager` dùng chung vào peer để mọi
giao diện fluent mà nó tạo ra đều dùng chung một bộ nhớ đệm + thống kê — và nhờ đó
bạn có thể hủy hiệu lực (invalidate) theo **thẻ (tag)** (dạng mảng của `invalidate()`
khớp theo thẻ, không phải theo khóa):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Lưu ý:** Các tùy chọn `http.caching` / `http.cacheTTL` của `createClient`
> hiện không có tác dụng — `HttpClient` cơ bản không
> lưu đệm. Hãy dùng giao diện fluent (hoặc bộ nhớ đệm truy vấn của netron-react —
> xem [Bộ nhớ đệm](./caching.md)) để lưu đệm phản hồi.

`LRUCache` (từ `@omnitron-dev/netron-browser/utils`) là một
tiện ích bộ nhớ đệm có giới hạn dung lượng tổng quát — không phải middleware
lưu đệm yêu cầu.

### Thử lại & ngắt mạch {#retry--circuit-breaking}

Phương thức `.retry(...)` dạng fluent nhận vào `RetryOptions` (hàm `shouldRetry` mặc định
yêu cầu `idempotent: true` đối với HTTP `429` cũng như `408`, `5xx`, ngắt kết nối và
hết thời gian chờ; chỉ các lỗi trước khi thiết lập kết nối như `ECONNREFUSED`/`ENOTFOUND`
mới được thử lại mà không cần `idempotent: true`, và `TitanError.responseStatus` được ưu tiên
hơn các mã đã giải mã). `RetryManager` tuân thủ khoảng thời gian `retryAfterMs` /
`details.retryAfter` từ máy chủ (báo lỗi ngay lập tức nếu thời gian chờ bắt buộc vượt quá
`maxDelay` hoặc `2_147_483_647` ms), sử dụng cửa sổ dấu thời gian trượt (rolling timestamp window)
với một lượt thăm dò nửa mở (half-open probe) duy nhất cho cơ chế ngắt mạch, và cô lập ngoại lệ
của observer để lỗi từ listener không bao giờ chạy lại một lệnh gọi đã thực thi:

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

Cơ chế ngắt mạch được cấu hình trên `RetryManager` thông qua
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

Khi bộ ngắt mạch đang mở, các lệnh gọi sẽ báo lỗi nhanh với `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, thông điệp
`"Circuit breaker is open"`) cho đến khi hết thời gian chờ phục hồi (cooldown); sau
thời gian đó, một lượt thăm dò sẽ chạy và nếu thành công sẽ đóng bộ ngắt mạch lại.
Không có lớp `CircuitOpenError` — hãy kiểm tra `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Xác thực {#authentication}

Lớp thực tế là **`AuthenticationClient`** (từ
`@omnitron-dev/netron-browser`) — không có `AuthManager`.
Khởi tạo một thực thể, gắn vào trình khách truyền tải, sau đó điều khiển nó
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
  / `MemoryTokenStorage` (mặc định) / `NoopTokenStorage` (chế độ cookie).
- **Tự động làm mới & cô lập phiên** — lên lịch làm mới trước khi hết hạn qua
  `refreshConfig`; `refreshToken()` gộp các lệnh gọi theo từng refresh token và hủy
  các lượt làm mới bị thay thế khi phiên thay đổi (`getSessionRevision()`).
- **Theo dõi phạm vi (Scope watching)** — `watchAuthScope(auth, onChange)` thông báo cho
  các thành phần sở hữu bộ nhớ đệm khi danh tính hiệu lực hoặc quyền thay đổi, đồng thời
  bỏ qua các lượt làm mới thông thường có cùng phạm vi.
- **Đồng bộ giữa các tab** — đăng nhập / đăng xuất ở một tab sẽ lan truyền
  tới tất cả các tab đang mở (thông qua sự kiện `storage`).
- **Hết thời gian chờ không hoạt động** — tự động gọi `clearAuth()` sau N ms không có
  hoạt động (`inactivityConfig`).
- **Sự kiện** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`.

Đọc token hiện tại bằng `auth.getToken()` (đồng bộ, trả về
`string | undefined`) và kiểm tra trạng thái bằng
`auth.isAuthenticated()`. Để xem tài liệu tham khảo đầy đủ — các backend lưu trữ,
cách truyền tải token, chế độ cookie — hãy xem
[Xác thực](./auth.md).

## Trình khách đa backend {#multi-backend-client}

Khi ứng dụng giao tiếp với nhiều máy chủ Netron — ví dụ: một máy chủ cho
định danh, một cho phương tiện truyền thông, một cho phân tích dữ liệu — hãy bọc mỗi máy chủ
trong một `BackendClient` và gom chúng vào một pool:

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

Mẫu chuỗi (string pattern) khớp theo tiền tố, không phải dạng glob; một `RegExp`
sẽ xử lý các trường hợp phức tạp hơn. Một lệnh gọi không khớp với quy tắc nào sẽ đi tới
`defaultBackend` thay vì ném lỗi. `MultiBackendClient` và `BackendPool`
cũng cung cấp `getQueryScopeRevision()` và `onQueryScopeChange(listener)` — chúng
tự động theo dõi các thực thể `AuthenticationClient` đã cấu hình thông qua
`watchAuthScope` và tăng số phiên bản khi các backend được cập nhật hoặc
gỡ bỏ.

### Kiểm tra tình trạng {#health-checks}

`enableHealthChecks` (mặc định tắt) và `healthCheckInterval`
(30 giây) khiến pool thăm dò định kỳ các backend của nó. Không có cơ chế nào tự định tuyến
tránh một backend không khỏe mạnh — không có bản đồ chuyển đổi dự phòng (failover map) và không có
chính sách `onUnhealthy`; một lệnh gọi tới backend đang ngừng hoạt động sẽ lỗi như
bất kỳ lệnh gọi nào khác.

→ Xem [Đa backend](./multi-backend.md) để biết về định tuyến, xác thực theo từng backend
và provider cho React.

## Lỗi {#errors}

Các lớp con của `TitanError` ở phía máy chủ khi truyền về trình khách vẫn giữ nguyên
đúng lớp đó — định dạng truyền tải bảo toàn tên hàm tạo (constructor) và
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
để biết tài liệu tham khảo đầy đủ về mã lỗi.

## Đường dẫn con {#subpaths}

| Đường dẫn con | Nội dung |
| ------------- | -------- |
| `@omnitron-dev/netron-browser` | Mọi thứ, bao gồm `AuthenticationClient`, các trình trợ giúp lưu trữ + truyền tải token, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` để quản lý vòng đời/kết nối lại WebSocket theo pool), và `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Chỉ riêng `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Chỉ riêng `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Chỉ riêng `BackendClient` (tải động duy nhất giao thức truyền tải đã cấu hình ở lần `connect()`/`invoke()` đầu tiên) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (chỉ tải các giao thức truyền tải cần thiết khi có nhu cầu) |
| `@omnitron-dev/netron-browser/middleware` | Tất cả middleware tích hợp sẵn |
| `@omnitron-dev/netron-browser/packet` | Các trình trợ giúp định dạng truyền tải (hiếm khi dùng trực tiếp) |
| `@omnitron-dev/netron-browser/errors` | Bản sao cấu trúc phân cấp `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Phân tích URL, chuẩn hóa header, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Tất cả các kiểu công khai |

Không có các đường dẫn con `/core`, `/core-tasks`, `/transport` hay `/routing` — những
hàng đó từng mô tả một bố cục mà gói không hề có, và bất kỳ lệnh import nào theo
chúng đều sẽ không phân giải được. Những gì chúng nêu tên đều nằm ở gốc gói hoặc dưới `/client`.
Tương tự, `AuthenticationClient` nằm ở gốc gói, không nằm dưới đường dẫn con `/auth`.

## Đặc tính hiệu năng {#performance-characteristics}

| Thao tác | Chi phí |
| -------- | ------- |
| HTTP RPC qua mạng LAN | 0.5–2 ms |
| WebSocket RPC sau khi kết nối | 0.1–0.5 ms |
| Kết nối lại WS từ trạng thái nguội | 100 ms – 1 s (tùy thuộc vào backoff) |
| Lời gọi có cache (trúng LRU) | ~0.01 ms (không qua mạng) |
| Chi phí middleware trên mỗi lời gọi | ~0.05 ms cho mỗi middleware đã đăng ký |
| Truy cập qua proxy | ~0.01 ms cho mỗi lần đọc thuộc tính |

Kích thước bundle: ~20–30 kB sau khi nén gzip cho phần import gốc. Các subpath import
có thể chỉ đóng gói đúng transport bạn sử dụng (chỉ HTTP: ~12 kB).

## Ví dụ {#examples}

Gói thư viện đi kèm các ví dụ có thể chạy trực tiếp tại
`packages/netron-browser/examples/` bao gồm:

- Sử dụng HTTP cơ bản
- Subscription qua WebSocket
- Luồng xác thực
- Định tuyến đa backend
- Middleware tùy chỉnh

## Thực hành tốt nhất {#best-practices}

- **Sử dụng service proxy thay vì `invoke` thô.** Kiểu dữ liệu được truyền xuyên suốt;
  việc tái cấu trúc mã nguồn vẫn đảm bảo an toàn.
- **Một client cho mỗi backend.** Đừng khởi tạo lại ở mỗi lần render —
  hãy coi client như một singleton tồn tại xuyên suốt vòng đời ứng dụng.
- **Gắn `AuthenticationClient` một lần duy nhất.** Đồng bộ giữa các tab yêu cầu một
  instance duy nhất để chia sẻ trạng thái thông qua sự kiện `storage`.
- **Chỉ cache các thao tác đọc lũy đẳng (idempotent), không cache thao tác ghi.** Các mutation nên
  vô hiệu hóa cache theo tag thay vì lưu cache.
- **Đặt circuit breaker trước cơ chế retry.** Một `RetryManager` được cấu hình
  với `circuitBreaker` sẽ kiểm tra breaker trước mỗi lần thử,
  nhờ đó breaker ở trạng thái ngắt (tripped) sẽ ngăn vòng lặp retry dồn tải
  vào một backend đã ngừng hoạt động.
- **Thiết lập `timeout`** một cách tường minh. Giá trị mặc định của fetch trên trình duyệt
  về cơ bản là không giới hạn thời gian chờ; hãy trả về dưới dạng `TimeoutError` để mang lại
  UX rõ ràng ở phía client.
- **Giới hạn số lần kết nối lại.** `maxReconnectAttempts` giúp ngăn các tab
  cố gắng kết nối vô hạn sau khi hệ thống ngừng hoạt động vĩnh viễn.

## Các anti-pattern cần tránh {#anti-patterns}

- **Lưu token đồng thời ở cả cookie và localStorage.** Hãy chọn một. Ngữ cảnh
  cross-site hoạt động tốt hơn với cookie HttpOnly; ứng dụng same-site
  hoạt động tốt hơn với localStorage + `AuthenticationClient`.
- **Tạo client mới cho mỗi lời gọi.** Làm mất tác dụng của cache, phá vỡ cơ chế kết nối lại WS
  và gây lãng phí kết nối.
- **Bắt `Error` một cách chung chung.** Sẽ làm mất `code` có kiểu rõ ràng;
  hãy luôn kiểm tra `instanceof TitanError`.
- **Xếp chồng tùy chọn `retry` của `HttpClient` cùng với chuỗi phương thức
  `.retry(...)`.** Việc retry hai lớp sẽ khuếch đại tải khi xảy ra lỗi; chỉ nên chọn một
  lớp.
- **`maxReconnectAttempts: Infinity`.** Một máy chủ thực sự đã chết
  sẽ phải nhận các kết nối mở từ mọi tab mãi mãi.

## Xem thêm {#see-also}

- [netron-react](./react.md) — Các React hook được xây dựng trên client này
- [Titan / Netron](../../titan/netron.md) — phía server
- [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx) — các lỗi có kiểu dữ liệu rõ ràng
- [Prism](../prism/index.md) — Các thành phần UI kết hợp cùng client này
