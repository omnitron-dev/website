---
sidebar_position: 3
id: "vi/frontend/netron/browser"
slug: "/vi/docs/frontend/netron/browser"
title: "Thư viện netron-browser"
description: "Client Netron RPC tối ưu cho trình duyệt — HTTP / WebSocket / đa backend."
locale: "vi"
canonicalId: "frontend/netron/browser"
canonicalSha256: "af0dd6a4989e9318"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` là **client RPC trình duyệt không phụ thuộc framework** dành cho các service Titan. Hỗ trợ truyền tải kép (HTTP + WebSocket), service proxy an toàn kiểu dữ liệu, một pipeline middleware (xác thực / ghi log / đo thời gian / chuyển đổi lỗi / CSRF), giao diện fluent HTTP tùy chọn để lưu bộ nhớ đệm (caching) / thử lại (retry) / ngắt mạch (circuit breaking), `AuthenticationClient` hỗ trợ đồng bộ đa tab, và pool đa backend khi ứng dụng giao tiếp với nhiều máy chủ Netron.

> **Hoạt động với mọi frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron renderer — bất cứ
> nơi nào bạn có thể `import` một ES module. Không bị ràng buộc
> với React. Đối với các hook / provider / tích hợp cache dành
> riêng cho React, xem [netron-react](./react.md) — một lớp
> **tùy chọn** nằm trên gói này.
>
> **Phía máy chủ** nằm bên trong Titan tại
> `@omnitron-dev/titan/netron` (hỗ trợ đầy đủ cả bốn giao thức
> truyền tải). Hãy ghép nối client này với máy chủ đó.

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

> Tính năng lưu bộ nhớ đệm, cơ chế thử lại nâng cao và ngắt mạch
> **không** nằm trong pipeline lời gọi — chúng nằm trong [giao diện
> fluent HTTP](#fluent-http-interface--caching-retry-circuit-breaking)
> tùy chọn, được truy cập thông qua `peer.queryFluentInterface(...)`.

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

## Giao thức truyền tải {#transports}

`createClient` chọn HTTP theo mặc định. Chọn `'websocket'` cho
trình lắng nghe Netron nhị phân. Luôn cung cấp một URL cơ sở
tuyệt đối trong cả hai trường hợp.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Client HTTP trực tiếp chỉ thử lại khi gặp lỗi mạng nếu client
bật tính năng thử lại và lời gọi đó khai báo `idempotent: true`.
Việc hủy bỏ hoặc hết hạn thời gian chờ sẽ kết thúc lời gọi. Quá
trình kết nối lại WebSocket sẽ mở một kết nối mới; các lời gọi
vẫn đang chờ trên socket đã đóng sẽ bị từ chối (reject).

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Xem [Giao thức truyền tải](./transports.md) để biết định dạng
truyền dữ liệu, bắt tay (handshake), sự kiện kết nối lại và các
chính sách thử lại. Để lưu bộ nhớ đệm và khử trùng lặp cho từng
lượt đọc, hãy xem [giao diện fluent
HTTP](#fluent-http-interface--caching-retry-circuit-breaking).

## Service proxy — RPC định kiểu chặt chẽ {#service-proxies--typed-rpc}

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

Proxy này là một `Proxy` phân giải mọi thao tác truy cập thuộc
tính thành một lời gọi RPC tới service được đặt tên. Không cần
sinh mã nguồn — tệp `.d.ts` dùng chung của bạn là đủ.

### Bộ mô tả service {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

Hữu ích khi xây dựng các giao diện người dùng tổng quát cần kiểm
tra cấu trúc của một service tại runtime.

## Pipeline middleware {#middleware-pipeline}

Middleware chạy bao quanh mọi lời gọi theo ba giai đoạn:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Mỗi middleware có một giá trị `priority` — giá trị nhỏ hơn sẽ
chạy trước trong cùng một giai đoạn.

### Middleware tích hợp sẵn {#built-in-middleware}

Tất cả middleware tích hợp sẵn đều là các **hàm factory** (`create*`):

| Middleware | Giai đoạn | Mục đích |
| ---------- | --------- | -------- |
| `createAuthMiddleware` | pre | Đính kèm `Authorization: Bearer ...` từ một token provider |
| `createLoggingMiddleware` | pre + post + error | Ghi log request/response có cấu trúc |
| `createTimingMiddleware` | pre + post | Số liệu thời lượng thực thi cho từng lời gọi |
| `createErrorTransformMiddleware` | error | Chuẩn hóa các lỗi truyền tải về một cấu trúc thống nhất |
| `createCsrfMiddleware` | pre | Đính kèm header double-submit CSRF (chế độ cookie) |

> **Không có** middleware thử lại, bộ nhớ đệm hay ngắt mạch.
> Cơ chế thử lại là một tùy chọn của `HttpClient`; bộ nhớ đệm và
> ngắt mạch nằm trong [giao diện fluent
> HTTP](#fluent-http-interface--caching-retry-circuit-breaking).
> Xem [Middleware → Không phải middleware](./middleware.md#not-middleware).

```typescript
import {
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
client.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### Middleware tùy chỉnh {#custom-middleware}

Một middleware là một hàm thuần túy `(ctx, next) => Promise<void>`;
đăng ký nó bằng `client.use(fn, config?, stage?)`:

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

Xem [Middleware](./middleware.md) để biết đầy đủ cấu trúc ngữ
cảnh (context), các giai đoạn và quy tắc đăng ký.

## Giao diện Fluent HTTP — bộ nhớ đệm, thử lại, ngắt mạch {#fluent-http-interface--caching-retry-circuit-breaking}

Đối với các lời gọi qua giao thức HTTP, bạn có thể sử dụng **giao
diện fluent** để bổ sung tính năng lưu bộ nhớ đệm theo từng lời
gọi, thử lại, khử trùng lặp, giới hạn thời gian chờ (timeout) và
nhiều tính năng khác — mà không cần chạm vào pipeline middleware.
Giao diện này được truy cập qua `queryFluentInterface<T>(...)`
của HTTP peer (chỉ dành cho HTTP; không khả dụng qua WebSocket):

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

Mỗi phương thức có thể xâu chuỗi (`.cache()`, `.retry()`,
`.timeout()`, `.priority()`, `.dedupe()`, `.transform()`,
`.fallback()`, …) trả về một proxy có thể cấu hình; hãy truy
cập phương thức qua `.api` (hoặc gọi trực tiếp trên proxy) để
thực thi. Cấu hình chỉ áp dụng cho duy nhất lời gọi đó.

> Các thành phần nền tảng của fluent (`FluentInterface`,
> `HttpCacheManager`, `RetryManager`, `QueryBuilder`,
> `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`) được
> re-export từ thư mục gốc của gói và được dùng chung với
> `@omnitron-dev/netron-http-core`.

### Bộ nhớ đệm (Caching) {#caching}

Bộ nhớ đệm được cung cấp bởi `HttpCacheManager` của giao diện
fluent, không phải bởi middleware. Cấu hình theo từng lời gọi
với `.cache(...)`:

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

Có thể gắn một `HttpCacheManager` dùng chung vào peer để mọi giao
diện fluent mà nó tạo ra đều dùng chung bộ nhớ đệm + thống kê —
và nhờ đó bạn có thể vô hiệu hóa (invalidate) theo **thẻ (tag)**
(dạng mảng của `invalidate()` khớp theo tag, không phải theo key):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Lưu ý:** Các tùy chọn `http.caching` / `http.cacheTTL` của
> `createClient` hiện không có tác dụng — `HttpClient` cơ bản
> không lưu bộ nhớ đệm. Hãy sử dụng giao diện fluent (hoặc query
> cache của `netron-react` — xem [Bộ nhớ đệm](./caching.md)) để
> lưu bộ nhớ đệm cho phản hồi.

`LRUCache` (từ `@omnitron-dev/netron-browser/utils`) là một tiện
ích bộ nhớ đệm giới hạn dung lượng đa năng — không phải là một
middleware lưu cache cho request.

### Thử lại & ngắt mạch {#retry--circuit-breaking}

Phương thức fluent `.retry(...)` nhận vào một `RetryOptions`:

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
`CircuitBreakerOptions` và được gắn vào peer:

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

Khi bộ ngắt mạch đang mở, các lời gọi sẽ thất bại nhanh (fail
fast) với một `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`,
thông báo `"Circuit breaker is open"`) cho đến khi hết thời gian
chờ hồi phục (cooldown); sau thời gian hồi phục, một lượt thăm dò
sẽ chạy và nếu thành công sẽ đóng lại bộ ngắt mạch. Không có lớp
`CircuitOpenError` nào — hãy kiểm tra `e.code ===
ErrorCode.SERVICE_UNAVAILABLE`.

## Xác thực {#authentication}

Lớp thực tế là **`AuthenticationClient`** (từ
`@omnitron-dev/netron-browser`) — không có `AuthManager`. Hãy
khởi tạo một thực thể, gắn nó vào client truyền tải, sau đó điều
khiển bằng `setAuth()` / `clearAuth()` / `logout()`:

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
- **Tự động làm mới (Auto-refresh)** — lên lịch làm mới trước
  khi hết hạn qua `refreshConfig`; `refreshToken()` gộp các lời
  gọi đồng thời lại thành một.
- **Đồng bộ đa tab** — đăng nhập / đăng xuất ở một tab sẽ lan
  truyền sang tất cả các tab đang mở (qua sự kiện `storage`).
- **Hết hạn do không hoạt động** — tự động gọi `clearAuth()` sau
  N mili-giây không có hoạt động (`inactivityConfig`).
- **Sự kiện** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Đọc token hiện tại bằng `auth.getToken()` (đồng bộ, trả về
`string | undefined`) và kiểm tra trạng thái bằng
`auth.isAuthenticated()`. Để xem tài liệu tham khảo đầy đủ — các
backend lưu trữ, phương thức truyền tải token, chế độ cookie —
hãy xem [Xác thực](./auth.md).

## Client đa backend {#multi-backend-client}

Khi ứng dụng giao tiếp với nhiều máy chủ Netron — ví dụ: một máy
chủ cho danh tính (identity), một cho media, một cho phân tích
(analytics) — hãy bọc từng máy chủ trong một `BackendClient` và
gom chúng vào pool:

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

Một mẫu chuỗi (string pattern) sẽ khớp theo tiền tố, không phải
dạng glob; hãy dùng `RegExp` cho các trường hợp phức tạp hơn. Một
lời gọi không khớp với quy tắc nào sẽ được chuyển tới
`defaultBackend` thay vì ném ra lỗi.

### Kiểm tra sức khỏe (Health check) {#health-checks}

`enableHealthChecks` (mặc định tắt) và `healthCheckInterval`
(30 giây) khiến pool định kỳ kiểm tra các backend của nó. Không
có cơ chế tự động định tuyến tránh khỏi backend đang gặp sự cố —
không có bản đồ dự phòng (failover map) và không có chính sách
`onUnhealthy`; một lời gọi tới backend đang ngừng hoạt động sẽ
thất bại như mọi lời gọi thông thường khác.

→ Xem [Đa backend](./multi-backend.md) để biết cách định tuyến,
xác thực theo từng backend và React provider.

## Lỗi {#errors}

Các lớp con `TitanError` từ phía máy chủ khi tới client sẽ giữ
nguyên lớp tương ứng — định dạng truyền tải bảo toàn tên
constructor và `code`:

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

## Đường dẫn con (Subpath) {#subpaths}

| Đường dẫn con | Nội dung |
| ------------- | -------- |
| `@omnitron-dev/netron-browser` | Mọi thứ, bao gồm `AuthenticationClient` cùng các tiện ích lưu trữ và truyền tải token |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Chỉ `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Chỉ `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Tất cả các middleware tích hợp sẵn |
| `@omnitron-dev/netron-browser/packet` | Các hàm hỗ trợ định dạng truyền tải (ít khi dùng trực tiếp) |
| `@omnitron-dev/netron-browser/errors` | Bản sao cấu trúc phân cấp `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Phân tích URL, chuẩn hóa header, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Tất cả các kiểu dữ liệu công khai |

Không có các đường dẫn con `/core`, `/core-tasks`, `/transport`
hay `/routing` — những đường dẫn đó mô tả một cấu trúc mà gói
này không sở hữu, và mọi lệnh import theo các đường dẫn đó sẽ
không phân giải được. Những thành phần mà chúng từng đại diện hiện
nằm ở thư mục gốc hoặc dưới `/client`. Tương tự,
`AuthenticationClient` nằm ở thư mục gốc chứ không nằm dưới
đường dẫn con `/auth`.

## Đặc tính hiệu năng {#performance-characteristics}

| Thao tác | Chi phí |
| -------- | ------- |
| HTTP RPC qua mạng LAN | 0.5–2 ms |
| WebSocket RPC sau khi kết nối | 0.1–0.5 ms |
| Kết nối lại WS từ trạng thái ngắt | 100 ms – 1 s (tùy thuộc vào backoff) |
| Lời gọi trúng cache (LRU hit) | ~0.01 ms (không qua mạng) |
| Chi phí middleware mỗi lời gọi | ~0.05 ms cho mỗi middleware đã đăng ký |
| Truy cập proxy | ~0.01 ms cho mỗi lần đọc thuộc tính |

Kích thước bundle: ~20–30 kB (gzip) cho bản import từ gốc. Sử
dụng subpath import có thể chỉ đóng gói đúng giao thức truyền tải
bạn dùng (chỉ HTTP: ~12 kB).

## Ví dụ {#examples}

Gói đi kèm các ví dụ có thể chạy trực tiếp tại
`packages/netron-browser/examples/` bao gồm:

- Sử dụng HTTP cơ bản
- Đăng ký nhận dữ liệu (subscription) qua WebSocket
- Luồng xác thực
- Định tuyến đa backend
- Middleware tùy chỉnh

## Thực hành tốt nhất {#best-practices}

- **Dùng service proxy, không dùng `invoke` thô.** Kiểu dữ liệu
  được truyền xuyên suốt; việc tái cấu trúc mã luôn an toàn.
- **Một client cho mỗi backend.** Đừng khởi tạo lại sau mỗi lần
  render — hãy coi client như một singleton có vòng đời dài.
- **Kết nối `AuthenticationClient` một lần duy nhất.** Đồng bộ
  đa tab đòi hỏi một thực thể duy nhất để chia sẻ trạng thái thông
  qua sự kiện `storage`.
- **Chỉ cache các thao tác đọc idempotent, không cache thao tác
  ghi.** Các thao tác thay đổi dữ liệu (mutation) nên vô hiệu hóa
  bộ nhớ đệm theo thẻ (tag) chứ không phải lưu cache.
- **Đặt bộ ngắt mạch trước cơ chế thử lại.** Một `RetryManager`
  được cấu hình với `circuitBreaker` sẽ kiểm tra bộ ngắt mạch trước
  mỗi lần thử, nhờ đó một bộ ngắt mạch đã kích hoạt sẽ ngăn vòng
  lặp thử lại tiếp tục dồn tải vào một backend đã chết.
- **Đặt `timeout` một cách tường minh.** Mặc định của fetch trên
  trình duyệt gần như không có giới hạn thời gian; hãy làm nổi
  bật thành `TimeoutError` để mang lại trải nghiệm người dùng
  rõ ràng.
- **Giới hạn số lần kết nối lại.** `maxReconnectAttempts` ngăn
  các tab cố gắng kết nối vô tận sau một sự cố ngừng hoạt động
  kéo dài.

## Các lỗi cần tránh (Anti-pattern) {#anti-patterns}

- **Lưu token ở cả cookie và localStorage.** Hãy chọn một. Các
  ngữ cảnh khác trang (cross-site) hoạt động tốt hơn với
  HttpOnly cookie; ứng dụng cùng trang (same-site) hoạt động tốt
  hơn với localStorage + `AuthenticationClient`.
- **Tạo client mới cho mỗi lời gọi.** Làm mất tác dụng của bộ
  nhớ đệm, phá vỡ cơ chế kết nối lại WS và gây lãng phí kết nối.
- **Bắt `Error` một cách chung chung.** Sẽ làm mất `code` được
  định kiểu; luôn kiểm tra `instanceof TitanError`.
- **Chồng tùy chọn `retry` của `HttpClient` lên `.retry(...)` của
  fluent.** Việc thử lại hai lần liên tiếp sẽ khuếch đại tải lỗi;
  chỉ chọn một lớp.
- **`maxReconnectAttempts: Infinity`.** Một máy chủ thực sự đã
  ngừng hoạt động sẽ bị giữ kết nối mở từ mọi tab vĩnh viễn.

## Xem thêm {#see-also}

- [netron-react](./react.md) — các React hook được xây dựng trên client này
- [Titan / Netron](../../titan/netron.md) — phía máy chủ
- [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx) — các lỗi được định kiểu
- [Prism](../prism/index.md) — các thành phần giao diện (UI) ghép nối với client này
