---
sidebar_position: 3
id: "vi/frontend/netron/browser"
slug: "/vi/docs/frontend/netron/browser"
title: "Thư viện netron-browser"
description: "Client Netron RPC được tối ưu cho trình duyệt — HTTP / WebSocket / đa backend."
locale: "vi"
canonicalId: "frontend/netron/browser"
canonicalSha256: "532689123ac67d99"
---

# Thư viện netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` là **client RPC trên trình duyệt
không phụ thuộc framework** dành cho các service Titan. Hỗ trợ truyền tải kép
(HTTP + WebSocket), các service proxy an toàn kiểu, một chuỗi xử lý middleware
(auth / logging / timing / error-transform / CSRF), một
giao diện HTTP dạng fluent tùy chọn để lưu cache / thử lại / ngắt mạch
(circuit breaking), một `AuthenticationClient` có đồng bộ giữa các tab, và một
pool đa backend khi bạn giao tiếp với nhiều hơn một máy chủ Netron.

> **Hoạt động với mọi frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, trình kết xuất Electron —
> bất cứ nơi nào bạn có thể `import` một ES module. Không bị ràng buộc vào React.
> Để xem các hook / provider / tích hợp cache dành riêng cho React, hãy tham khảo
> [netron-react](./react.md) — một lớp **tùy chọn** nằm trên
> gói này.
>
> **Phía máy chủ** nằm bên trong Titan tại
> `@omnitron-dev/titan/netron` (với cả bốn lớp truyền tải). Hãy ghép nối
> client này với máy chủ đó.

Đã được kiểm chứng dựa trên `packages/netron-browser/src/`.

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

> Tính năng lưu cache, thử lại nâng cao và ngắt mạch **không** nằm trong
> chuỗi xử lý gọi hàm — chúng nằm trong [giao diện HTTP dạng
> fluent](#fluent-http-interface--caching-retry-circuit-breaking) tùy chọn
> được truy cập thông qua `peer.queryFluentInterface(...)`.

## Khởi động nhanh {#quick-start}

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

## Lớp truyền tải {#transports}

`createClient` chọn HTTP theo mặc định. Hãy chọn `'websocket'` cho listener
Netron nhị phân. Cung cấp URL cơ sở tuyệt đối trong cả hai trường hợp.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

HTTP client trực tiếp chỉ thử lại lỗi mạng khi client bật
tính năng thử lại và lời gọi đó khai báo `idempotent: true`. Việc hủy bỏ và hết hạn
thời gian chờ sẽ kết thúc lời gọi. Khi máy chủ phản hồi bằng HTTP `429` hoặc `503`, `HttpClient` chấp nhận
các từ chối gateway không tương quan (`{ success: false, error: { code, message, details? } }`
không có `id`/`data`/`result`), phân tích cú pháp header `Retry-After` dạng số hoặc ngày RFC-UTC,
và gắn `retryAfterMs?: number` vào `HttpRefusalError` được ném ra
(không thiết lập khi `Retry-After` vắng mặt hoặc sai định dạng); các envelope RPC hỗn hợp (ví
dụ Titan `error: true` dạng phẳng kết hợp với `id`, `success`, `data` hoặc
`result`) sẽ bị từ chối bằng `InvalidResponseError`. Cả `HttpClient` và
`WebSocketClient` đều ghi nhận phiên bản phiên làm việc hiện tại của `AuthenticationClient`
trước `PRE_REQUEST` và hủy bỏ với `DOMException('Session changed', 'AbortError')`
nếu phiên thay đổi trước khi truyền tải. Khi WebSocket kết nối lại, một kết nối mới sẽ được mở;
các lời gọi vẫn đang chờ trên socket đã đóng sẽ bị từ chối.

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Xem [Lớp truyền tải](./transports.md) để biết định dạng truyền tin, bắt tay (handshake), các sự kiện
kết nối lại và chính sách thử lại. Để lưu cache theo từng lượt đọc và khử trùng lặp, hãy xem
[giao diện HTTP dạng fluent](#fluent-http-interface--caching-retry-circuit-breaking).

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

Proxy này là một `Proxy` giúp phân giải mọi thao tác truy cập thuộc tính thành một
lời gọi RPC `invoke(...)` trả về một `Promise` tới service được đặt tên
(nó không trả về `AsyncIterable` — đối với các subscription do máy chủ đẩy qua
WebSocket, hãy sử dụng `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`,
`WebSocketPeer`, hoặc `useSubscription` từ `@omnitron-dev/netron-react`). Không
cần sinh mã tự động — tệp `.d.ts` dùng chung của bạn là đủ.

Để tránh lặp lại chuỗi tên service và generic giữa máy chủ và client,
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

Hữu ích để xây dựng các giao diện người dùng tổng quát có thể kiểm tra service tại
thời điểm chạy.

## Chuỗi xử lý middleware {#middleware-pipeline}

Middleware chạy bao quanh mỗi lời gọi. Gồm ba giai đoạn:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Mỗi middleware có một `priority` — giá trị nhỏ hơn chạy trước trong
giai đoạn của nó.

### Middleware tích hợp sẵn {#built-in-middleware}

Tất cả middleware tích hợp sẵn đều là **hàm factory** (`create*`):

| Middleware | Giai đoạn | Mục đích |
| ---------- | --------- | -------- |
| `createAuthMiddleware` | pre | Đính kèm `Authorization: Bearer ...` từ một token provider |
| `createLoggingMiddleware` | pre + post + error | Ghi log yêu cầu/phản hồi có cấu trúc |
| `createTimingMiddleware` | pre + post | Thu thập số liệu thời lượng cho từng lời gọi |
| `createErrorTransformMiddleware` | error | Chuẩn hóa các lỗi truyền tải về một định dạng nhất quán |
| `createCsrfMiddleware` | pre | Đính kèm header CSRF double-submit (chế độ cookie) |

> **Không** có middleware thử lại, bộ nhớ đệm hay ngắt mạch nào.
> Thử lại là một tùy chọn của `HttpClient`; bộ nhớ đệm và ngắt mạch
> nằm trong [giao diện HTTP dạng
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
hãy đăng ký nó bằng `http.use(fn, config?, stage?)` (hoặc `ws.use(...)`):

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

Đối với các lời gọi qua lớp truyền tải HTTP, bạn có thể chủ động sử dụng **giao diện fluent**
để bổ sung bộ nhớ đệm theo từng lời gọi, thử lại, khử trùng lặp, thời gian chờ và
nhiều tính năng khác — mà không cần chạm vào chuỗi xử lý middleware. Nó được truy cập
thông qua `queryFluentInterface<T>(...)` của HTTP peer (chỉ hỗ trợ
truyền tải HTTP; không khả dụng qua WebSocket):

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
chỉ áp dụng cho một lời gọi đó.

> Các thành phần cơ bản của fluent (`FluentInterface`, `HttpCacheManager`,
> `RetryManager`, `QueryBuilder`, `CircuitBreakerOptions`,
> `CacheOptions`, `RetryOptions`) được xuất lại từ thư mục gốc của gói
> và được dùng chung với `@omnitron-dev/netron-http-core`.

### Bộ nhớ đệm {#caching}

Bộ nhớ đệm được cung cấp bởi `HttpCacheManager` của giao diện fluent,
chứ không phải bởi một middleware. Cấu hình nó cho từng lời gọi bằng `.cache(...)`:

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
giao diện fluent mà nó tạo ra đều sử dụng cùng một bộ nhớ đệm + số liệu thống kê — và nhờ đó
bạn có thể làm mất hiệu lực theo **tag** (dạng mảng của `invalidate()`
khớp với tag, không phải key):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Lưu ý:** `NetronClientOptions.http` (`createClient`) không có tùy chọn
> lưu cache tích hợp sẵn (chỉ có `{ redirect?, retry?, maxRetries? }`); chỉ
> `HttpBackendOptions` đa backend mới giữ lại các trường kế thừa không hoạt động `caching`/`cacheTTL`/`batching`.
> Hãy sử dụng giao diện fluent (`HttpCacheManager`) hoặc query cache của `netron-react`
> (xem [Bộ nhớ đệm](./caching.md)) để lưu cache phản hồi.

`LRUCache` (từ `@omnitron-dev/netron-browser/utils`) là một
tiện ích bộ nhớ đệm giới hạn dung lượng đa năng — không phải là một middleware
lưu cache yêu cầu.

### Thử lại & ngắt mạch {#retry--circuit-breaking}

Phương thức `.retry(...)` dạng fluent nhận vào một `RetryOptions` (`shouldRetry` mặc định
yêu cầu `idempotent: true` đối với HTTP `429` cũng như `408`, `5xx`, ngắt kết nối và
hết thời gian chờ; chỉ các lỗi trước khi kết nối như `ECONNREFUSED`/`ENOTFOUND` mới được thử lại
mà không cần `idempotent: true`, và `TitanError.responseStatus` được ưu tiên hơn
các mã đã giải mã). `RetryManager` tôn trọng khoảng thời gian `retryAfterMs` /
`details.retryAfter` của máy chủ (thất bại ngay lập tức nếu thời gian chờ yêu cầu vượt quá
`maxDelay` hoặc `2_147_483_647` ms), sử dụng cửa sổ dấu thời gian trượt với một
lượt thăm dò bán mở (half-open probe) duy nhất để ngắt mạch, và cô lập các ngoại lệ của observer
để lỗi của listener không bao giờ phát lại một lời gọi đã được cam kết:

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

Tính năng ngắt mạch được cấu hình trên một `RetryManager` thông qua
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

Khi bộ ngắt mạch đang mở, các lời gọi thất bại nhanh với một `TitanError`
(`code: ErrorCode.SERVICE_UNAVAILABLE`, thông điệp
`"Circuit breaker is open"`) cho đến khi hết thời gian hồi (cooldown); sau thời gian
hồi, một lượt thăm dò sẽ chạy và nếu thành công thì bộ ngắt mạch sẽ đóng lại. Không
có lớp `CircuitOpenError` nào — hãy kiểm tra `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Xác thực {#authentication}

Lớp thực tế là **`AuthenticationClient`** (từ
`@omnitron-dev/netron-browser`) — không có `AuthManager`.
Hãy khởi tạo một thể hiện, gắn nó vào client truyền tải, sau đó điều khiển nó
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
  các lượt làm mới bị thay thế khi phiên thay đổi (`getSessionRevision()`).
- **Theo dõi phạm vi (scope)** — `watchAuthScope(auth, onChange)` thông báo cho các bên sở hữu cache
  khi danh tính hoặc quyền hạn hiệu lực thay đổi trong khi bỏ qua các lượt làm mới định kỳ cùng phạm vi.
- **Đồng bộ giữa các tab** — đăng nhập / đăng xuất ở một tab sẽ lan truyền
  tới tất cả các tab đang mở (thông qua sự kiện `storage`).
- **Hết thời gian không hoạt động** — tự động gọi `clearAuth()` sau N ms không có
  hoạt động (`inactivityConfig`).
- **Sự kiện** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Đọc token hiện tại bằng `auth.getToken()` (đồng bộ,
`string | undefined`) và kiểm tra trạng thái bằng
`auth.isAuthenticated()`. Để xem tài liệu tham chiếu đầy đủ — các backend lưu trữ,
cơ chế truyền tải token, chế độ cookie — hãy xem
[Xác thực](./auth.md).

## Client đa backend {#multi-backend-client}

Khi ứng dụng giao tiếp với nhiều máy chủ Netron — ví dụ, một máy chủ cho
danh tính, một cho phương tiện, một cho phân tích — hãy bọc mỗi máy chủ trong một
`BackendClient` và gộp chúng thành pool:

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

Một mẫu chuỗi (string pattern) khớp theo tiền tố, không phải dạng glob; một `RegExp`
sẽ xử lý mọi trường hợp phức tạp hơn. Một lời gọi không khớp quy tắc nào sẽ đi tới
`defaultBackend` thay vì ném lỗi. `MultiBackendClient` và `BackendPool`
cũng cung cấp `getQueryScopeRevision()` và `onQueryScopeChange(listener)` — chúng
tự động theo dõi các thể hiện `AuthenticationClient` đã cấu hình thông qua
`watchAuthScope` và tăng số phiên bản khi các backend được cập nhật hoặc
xóa bỏ. Để tạm dừng các lời gọi mới tới một backend có tên trong khi vẫn cho phép các lời gọi đang thực thi
hoàn tất (không bao giờ định tuyến lại sang backend khác), hãy đặt `draining: true` trong cấu hình của nó
hoặc gọi `client.setBackendDraining(name, true)` và kiểm tra
`client.getBackendStatus(name)` (`BackendAdmission`: `{ draining, inFlight }`):
các lời gọi mới (bao gồm cả các service proxy đang được giữ) sẽ từ chối ngay lập tức với mã `503`
`SERVICE_UNAVAILABLE` (`details: { draining: true }`) và dừng các lượt thử lại xác thực/mạng
của HTTP.

### Kiểm tra trạng thái hoạt động {#health-checks}

`enableHealthChecks` (mặc định tắt) và `healthCheckInterval`
(30 giây) khiến pool định kỳ thăm dò các backend của nó. Không có cơ chế định tuyến lại
khỏi một backend không khỏe mạnh — không có bản đồ chuyển đổi dự phòng (failover map) và không có
chính sách `onUnhealthy`; một lời gọi tới backend đang ngừng hoạt động sẽ thất bại giống như
mọi lời gọi khác.

→ [Đa backend](./multi-backend.md) để tìm hiểu về định tuyến, xác thực theo từng backend
và React provider.

## Lỗi {#errors}

Cấu trúc lỗi phụ thuộc vào lớp truyền tải (transport) mà bạn sử dụng:

- **`HttpClient` mặc định** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })` và HTTP `MultiBackendClient`) ném ra một `Error` thuần được định kiểu theo interface `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, chỉ được export dưới dạng type — không phải lớp runtime) cho các phản hồi từ chối từ máy chủ, và một `Error` thuần với `code: 'TIMEOUT'` hoặc `code: 'NETWORK_ERROR'` cho lỗi hết thời gian chờ ở phía client và lỗi mạng. Qua HTTP RPC, `code` là một chuỗi trạng thái HTTP (`'404'`, `'401'`) hoặc mã lỗi nghiệp vụ `details.errorCode`.
- **`WebSocketClient` nhị phân** và các API fluent cấp thấp hơn **`HttpRemotePeer` / `HttpConnection`** tái tạo lại các instance `TitanError` (với `ErrorCode` dạng số) và ném ra `NetworkError` / `TimeoutError`.

Sử dụng `errorStatus(e)` từ `@omnitron-dev/netron-browser/middleware` (hoặc kiểm tra `(e as HttpRefusalError).status` cùng với `e instanceof TitanError`) để mã nguồn hoạt động nhất quán trên cả hai lớp truyền tải HTTP và WebSocket:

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
để tham khảo đầy đủ mã lỗi.

## Các đường dẫn con {#subpaths}

| Đường dẫn con | Nội dung |
| ------------- | -------- |
| `@omnitron-dev/netron-browser` | Mọi thứ, bao gồm `AuthenticationClient`, lưu trữ token + các helper truyền tải, `ConnectionManager` (`ConnectionManagerState`, `ManagedConnectionState`, `DEFAULT_CONNECTION_MANAGER_CONFIG` để quản lý vòng đời/kết nối lại của pool WebSocket) và `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Chỉ `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Chỉ `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | Chỉ `BackendClient` (chỉ tải động lớp truyền tải đã cấu hình ở lần gọi `connect()`/`invoke()` đầu tiên) |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`, `createMultiBackendClient`, `MultiBackendClientEvent` (chỉ tải các lớp truyền tải cần thiết theo nhu cầu) |
| `@omnitron-dev/netron-browser/middleware` | Tất cả middleware tích hợp sẵn |
| `@omnitron-dev/netron-browser/packet` | Các helper định dạng truyền tải trên dây (hiếm khi dùng trực tiếp) |
| `@omnitron-dev/netron-browser/errors` | Bản sao cấu trúc phân cấp `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Phân tích URL, chuẩn hóa header, `LRUCache`, `calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | Tất cả public type (bao gồm `BackendAdmission`, `LeaderStatus`) |

Không có đường dẫn con `/core`, `/core-tasks`, `/transport` hay `/routing` — những
hàng đó từng mô tả một cấu trúc mà gói không hề có, và việc import theo bất kỳ
đường dẫn nào trong số đó sẽ không thể phân giải được. Những thành phần mà chúng nhắc đến đều nằm ở gốc gói hoặc dưới `/client`.
Tương tự, `AuthenticationClient` nằm ở gốc gói, không nằm dưới đường dẫn con `/auth`.

## Đặc tính hiệu năng {#performance-characteristics}

| Thao tác | Chi phí |
| -------- | ------- |
| HTTP RPC qua mạng LAN | 0.5–2 ms |
| WebSocket RPC sau khi kết nối | 0.1–0.5 ms |
| Kết nối lại WS từ trạng thái nguội | 100 ms – 1 s (tùy thuộc vào backoff) |
| Lời gọi trúng cache (LRU hit) | ~0.01 ms (không qua mạng) |
| Chi phí phụ trội middleware mỗi lời gọi | ~0.05 ms cho mỗi middleware đã đăng ký |
| Truy cập qua proxy | ~0.01 ms cho mỗi lần đọc thuộc tính |

Kích thước bundle: ~20–30 kB sau khi nén gzip cho lần import từ gốc gói. Các lệnh import theo đường dẫn con
có thể chỉ đóng gói đúng lớp truyền tải bạn sử dụng (chỉ HTTP: ~12 kB).

## Ví dụ {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` minh họa
cách sử dụng `ReadableStream` qua WebSocket nhị phân; xem thêm [Lớp truyền tải](./transports.md),
[Xác thực](./auth.md), [Đa backend](./multi-backend.md) và
[Middleware](./middleware.md) để biết các hướng dẫn về HTTP, xác thực và định tuyến.

## Thực hành tốt nhất {#best-practices}

- **Sử dụng service proxy, không gọi `invoke` thô.** Kiểu dữ liệu được truyền xuyên suốt;
  việc tái cấu trúc mã nguồn luôn an toàn.
- **Một client cho mỗi backend.** Đừng khởi tạo lại ở mỗi lần render —
  hãy coi client như một singleton có vòng đời dài.
- **Kết nối `AuthenticationClient` một lần duy nhất.** Đồng bộ giữa các tab yêu cầu
  một instance duy nhất để chia sẻ trạng thái qua sự kiện `storage`.
- **Chỉ cache các thao tác đọc có tính lũy đẳng (idempotent), không cache thao tác ghi.** Các thao tác thay đổi dữ liệu (mutation)
  nên vô hiệu hóa cache theo tag, thay vì lưu cache.
- **Đặt circuit breaker trước khi retry.** Một `RetryManager` được cấu hình
  với `circuitBreaker` sẽ kiểm tra bộ ngắt mạch trước mỗi lần thử,
  nhờ đó khi bộ ngắt mạch đã mở, vòng lặp thử lại sẽ không dồn dập gửi request tới một
  backend đã chết.
- **Thiết lập `timeout`** một cách tường minh. Giá trị mặc định của `fetch` trên trình duyệt
  thực chất là không có timeout; hãy hiển thị lỗi dưới dạng `TimeoutError` để mang lại
  trải nghiệm người dùng rõ ràng ở phía client.
- **Giới hạn số lần kết nối lại.** `maxReconnectAttempts` giúp ngăn các tab
  cố gắng kết nối vô hạn sau một sự cố ngừng hoạt động vĩnh viễn.

## Các phản mẫu cần tránh (Anti-patterns) {#anti-patterns}

- **Lưu token ở cả cookie lẫn localStorage.** Hãy chọn một. Các ngữ cảnh
  cross-site hoạt động tốt hơn với cookie HttpOnly; các ứng dụng same-site
  hoạt động tốt hơn với localStorage + `AuthenticationClient`.
- **Tạo client mới cho mỗi lời gọi.** Làm mất tác dụng của caching, phá vỡ cơ chế kết nối lại WS,
  gây lãng phí kết nối.
- **Bắt `Error` một cách chung chung.** Sẽ làm mất `code` được định kiểu;
  hãy luôn kiểm tra `instanceof TitanError`.
- **Chồng tùy chọn `retry` của `HttpClient` lên phương thức fluent
  `.retry(...)`.** Việc thử lại hai tầng sẽ khuếch đại tải lỗi; chỉ nên chọn một
  lớp.
- **`maxReconnectAttempts: Infinity`.** Khi máy chủ thực sự đã ngừng hoạt động,
  mọi tab sẽ giữ trạng thái mở kết nối mãi mãi.

## Xem thêm {#see-also}

- [netron-react](./react.md) — Các React hook được xây dựng trên client này
- [Titan / Netron](../../titan/netron.md) — Phía máy chủ
- [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx) — Các lỗi được định kiểu
- [Prism](../prism/index.md) — Các thành phần UI kết hợp cùng client này
