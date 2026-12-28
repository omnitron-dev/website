---
sidebar_position: 3
id: "vi/frontend/netron/browser"
slug: "/vi/docs/frontend/netron/browser"
title: "Trình khách netron-browser"
description: "Trình khách Netron RPC tối ưu cho trình duyệt — HTTP / WebSocket / đa backend."
locale: "vi"
canonicalId: "frontend/netron/browser"
canonicalSha256: "467472481e7dc56a"
---

# Trình khách netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` là **trình khách RPC trên trình duyệt
không phụ thuộc framework** dành cho các dịch vụ Titan. Gói cung cấp
lớp truyền tải kép (HTTP + WebSocket), các service proxy an toàn kiểu
(type-safe), một pipeline middleware (xác thực / ghi nhật ký / đo thời
gian / biến đổi lỗi / CSRF), giao diện HTTP dạng fluent tùy chọn để lưu
bộ nhớ đệm / thử lại / ngắt mạch, `AuthenticationClient` hỗ trợ đồng bộ
giữa các tab và một pool đa backend khi bạn giao tiếp với nhiều máy chủ
Netron.

> **Hoạt động với mọi frontend.** Vanilla JS, Vue, Svelte, Solid,
> Angular, Lit, React, Web Workers, Electron renderer — bất cứ nơi nào
> bạn có thể `import` một ES module. Không bị ràng buộc vào React.
> Để sử dụng các hook / provider / tích hợp bộ nhớ đệm riêng cho React,
> hãy xem [netron-react](./react.md) — một lớp **tùy chọn** nằm phía
> trên gói này.
>
> **Phía máy chủ** nằm bên trong Titan tại `@omnitron-dev/titan/netron`
> (với đầy đủ bốn lớp truyền tải). Hãy kết hợp trình khách này với máy
> chủ đó.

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

> Bộ nhớ đệm (caching), cơ chế thử lại nâng cao và ngắt mạch (circuit
> breaking) **không** nằm trong pipeline thực thi lệnh gọi — chúng nằm
> trong [giao diện HTTP dạng fluent](#fluent-http-interface--caching-retry-circuit-breaking)
> tùy chọn được truy cập qua `peer.queryFluentInterface(...)`.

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

## Các lớp truyền tải {#transports}

`createClient` chọn HTTP theo mặc định. Chọn `'websocket'` cho trình
lắng nghe Netron nhị phân. Trong cả hai trường hợp, hãy cung cấp một
URL cơ sở tuyệt đối.

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Trình khách HTTP trực tiếp chỉ thử lại khi gặp lỗi mạng nếu trình khách
bật tính năng thử lại và lệnh gọi đó khai báo `idempotent: true`. Việc
hủy bỏ hoặc hết thời hạn (deadline) sẽ kết thúc lời gọi. Khi WebSocket
kết nối lại, nó mở một kết nối mới; các lệnh gọi vẫn đang chờ trên
socket đã đóng sẽ bị từ chối (reject).

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

Xem [Các lớp truyền tải](./transports.md) để biết định dạng gói tin
(wire format), quá trình bắt tay (handshake), các sự kiện kết nối lại
và chính sách thử lại. Để tìm hiểu về bộ nhớ đệm theo từng lượt đọc và
loại bỏ trùng lặp (deduplication), hãy xem
[giao diện HTTP dạng fluent](#fluent-http-interface--caching-retry-circuit-breaking).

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

Proxy này là một `Proxy` giúp phân giải mọi thao tác truy cập thuộc tính
thành một lệnh gọi RPC tới dịch vụ được chỉ định. Không cần bước sinh
mã nguồn — tệp `.d.ts` dùng chung của bạn là đủ.

Để tránh lặp lại chuỗi tên dịch vụ và các kiểu generic giữa máy chủ và
trình khách, hãy truyền một `ServiceDescriptor.of<T>(name, version?)`
dùng chung từ `@omnitron-dev/netron-protocol` trực tiếp vào
`client.service(desc)` hoặc `client.invoke(desc, method, args)`:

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

Hữu ích để xây dựng các giao diện người dùng tổng quát có khả năng kiểm
tra một dịch vụ tại thời điểm chạy (runtime).

## Pipeline middleware {#middleware-pipeline}

Middleware chạy bao quanh mọi lời gọi. Có ba giai đoạn:

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

Mỗi middleware có một giá trị `priority` — giá trị thấp hơn sẽ chạy
trước trong phạm vi giai đoạn của nó.

### Middleware tích hợp sẵn {#built-in-middleware}

Tất cả middleware tích hợp sẵn đều là **các hàm factory** (`create*`):

| Middleware | Giai đoạn | Mục đích |
| ---------- | --------- | -------- |
| `createAuthMiddleware` | pre | Đính kèm `Authorization: Bearer ...` từ một token provider |
| `createLoggingMiddleware` | pre + post + error | Ghi nhật ký yêu cầu/phản hồi có cấu trúc |
| `createTimingMiddleware` | pre + post | Đo chỉ số thời lượng cho từng lệnh gọi |
| `createErrorTransformMiddleware` | error | Chuẩn hóa lỗi truyền tải về một cấu trúc thống nhất |
| `createCsrfMiddleware` | pre | Đính kèm header gửi kép CSRF (chế độ cookie) |

> **Không** có middleware cho thử lại (retry), bộ nhớ đệm (cache) hay
> ngắt mạch (circuit-breaker). Thử lại là một tùy chọn của `HttpClient`;
> bộ nhớ đệm và ngắt mạch nằm trong
> [giao diện HTTP dạng fluent](#fluent-http-interface--caching-retry-circuit-breaking).
> Xem [Middleware → Không phải middleware](./middleware.md#not-middleware).

> `createClient(...)` trả về `NetronClient`, đối tượng này **không** cung
> cấp `.use()`. Hãy đăng ký middleware trực tiếp trên `HttpClient` hoặc
> `WebSocketClient`.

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

Một middleware là một hàm thuần túy `(ctx, next) => Promise<void>`; hãy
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

Xem [Middleware](./middleware.md) để biết cấu trúc đầy đủ của ngữ cảnh
(context), các giai đoạn và quy tắc đăng ký.

## Giao diện HTTP dạng fluent — bộ nhớ đệm, thử lại, ngắt mạch {#fluent-http-interface--caching-retry-circuit-breaking}

Đối với các lệnh gọi qua lớp truyền tải HTTP, bạn có thể chọn sử dụng
**giao diện fluent** nhằm bổ sung bộ nhớ đệm theo từng lệnh gọi, thử
lại, loại bỏ trùng lặp, thời gian chờ (timeout) và nhiều tính năng khác —
mà không cần chạm tới pipeline middleware. Giao diện này được truy cập
thông qua `queryFluentInterface<T>(...)` của HTTP peer (chỉ dành cho lớp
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
`.priority()`, `.dedupe()`, `.transform()`, `.fallback()`, …) đều trả về
một proxy có thể cấu hình; hãy truy cập phương thức qua `.api` (hoặc gọi
trực tiếp trên proxy) để thực thi. Cấu hình chỉ áp dụng cho một lệnh gọi
đó.

> Các thành phần nền tảng của giao diện fluent (`FluentInterface`,
> `HttpCacheManager`, `RetryManager`, `QueryBuilder`,
> `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`) được xuất lại
> (re-export) từ gốc gói và dùng chung với
> `@omnitron-dev/netron-http-core`.

### Bộ nhớ đệm (Caching) {#caching}

Bộ nhớ đệm được cung cấp bởi `HttpCacheManager` của giao diện fluent,
chứ không phải bởi một middleware. Hãy cấu hình cho từng lệnh gọi bằng
`.cache(...)`:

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

Một `HttpCacheManager` dùng chung có thể được gắn vào peer để mọi giao
diện fluent mà nó tạo ra đều sử dụng cùng một bộ nhớ đệm và số liệu
thống kê — đồng thời cho phép bạn vô hiệu hóa (invalidate) theo **thẻ
(tag)** (dạng mảng của `invalidate()` sẽ khớp với thẻ, không phải khóa):

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **Lưu ý:** Các tùy chọn `http.caching` / `http.cacheTTL` của
> `createClient` hiện không có tác dụng — `HttpClient` cơ bản không lưu
> bộ nhớ đệm. Hãy sử dụng giao diện fluent (hoặc bộ nhớ đệm truy vấn
> của netron-react — xem [Bộ nhớ đệm](./caching.md)) để lưu bộ nhớ đệm
> phản hồi.

`LRUCache` (từ `@omnitron-dev/netron-browser/utils`) là một tiện ích bộ
nhớ đệm giới hạn dung lượng đa năng — không phải middleware bộ nhớ đệm
cho yêu cầu.

### Thử lại & ngắt mạch {#retry--circuit-breaking}

Phương thức `.retry(...)` dạng fluent nhận vào một `RetryOptions`:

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

Khi bộ ngắt mạch ở trạng thái mở (open), các lệnh gọi sẽ thất bại nhanh
với một `TitanError` (`code: ErrorCode.SERVICE_UNAVAILABLE`, thông điệp
`"Circuit breaker is open"`) cho đến khi hết thời gian chờ phục hồi
(cooldown); sau thời gian cooldown, một yêu cầu thăm dò sẽ chạy và nếu
thành công thì bộ ngắt mạch sẽ đóng lại. Không có lớp `CircuitOpenError`
— hãy kiểm tra `e.code === ErrorCode.SERVICE_UNAVAILABLE`.

## Xác thực {#authentication}

Lớp thực tế là **`AuthenticationClient`** (từ
`@omnitron-dev/netron-browser`) — không có `AuthManager`. Hãy khởi tạo
một đối tượng, gắn nó vào trình khách truyền tải, sau đó điều khiển nó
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

- **Lưu trữ token** — `LocalTokenStorage` / `SessionTokenStorage` /
  `MemoryTokenStorage` (mặc định) / `NoopTokenStorage` (chế độ cookie).
- **Tự động làm mới (Auto-refresh)** — lên lịch làm mới trước khi hết
  hạn thông qua `refreshConfig`; `refreshToken()` gộp các lệnh gọi đồng
  thời thành một.
- **Đồng bộ giữa các tab** — việc đăng nhập / đăng xuất ở một tab sẽ lan
  truyền sang tất cả các tab đang mở (thông qua sự kiện `storage`).
- **Hết thời gian không hoạt động (Inactivity timeout)** — tự động gọi
  `clearAuth()` sau N mili-giây không có hoạt động (`inactivityConfig`).
- **Sự kiện** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`.

Đọc token hiện tại bằng `auth.getToken()` (đồng bộ,
`string | undefined`) và kiểm tra trạng thái bằng
`auth.isAuthenticated()`. Để xem tài liệu tham chiếu đầy đủ — các lớp
lưu trữ phía sau, cơ chế truyền tải token, chế độ cookie — hãy xem
[Xác thực](./auth.md).

## Trình khách đa backend {#multi-backend-client}

Khi ứng dụng giao tiếp với nhiều máy chủ Netron — ví dụ, một máy chủ cho
định danh (identity), một cho đa phương tiện (media), một cho phân tích
(analytics) — hãy bọc từng máy chủ trong một `BackendClient` và gộp
chúng vào một pool:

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

Mẫu chuỗi (string pattern) khớp theo tiền tố, không phải dạng glob; một
`RegExp` sẽ xử lý các trường hợp phức tạp hơn. Một lệnh gọi không khớp
với quy tắc nào sẽ được chuyển đến `defaultBackend` thay vì ném ra lỗi.

### Kiểm tra sức khỏe (Health checks) {#health-checks}

`enableHealthChecks` (mặc định tắt) và `healthCheckInterval` (30 giây)
giúp pool định kỳ kiểm tra tình trạng các backend của nó. Hệ thống không
tự động định tuyến lại khỏi một backend không khỏe mạnh — không có bảng
chuyển đổi dự phòng (failover map) và không có chính sách `onUnhealthy`;
một lệnh gọi tới backend đang ngừng hoạt động sẽ thất bại như mọi lệnh
gọi khác.

→ Xem [Đa backend](./multi-backend.md) để biết về định tuyến, xác thực
theo từng backend và React provider.

## Lỗi {#errors}

Các lớp con của `TitanError` ở phía máy chủ khi đến trình khách vẫn giữ
nguyên lớp đó — định dạng gói tin bảo toàn tên hàm khởi tạo (constructor
name) và mã `code`:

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

→ Xem [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx) để
biết bảng tham chiếu mã lỗi đầy đủ.

## Các đường dẫn con (Subpaths) {#subpaths}

| Đường dẫn con | Nội dung |
| ------------- | -------- |
| `@omnitron-dev/netron-browser` | Tất cả mọi thứ, bao gồm `AuthenticationClient` và các tiện ích lưu trữ + truyền tải token |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | Chỉ `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Chỉ `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Tất cả middleware tích hợp sẵn |
| `@omnitron-dev/netron-browser/packet` | Các tiện ích định dạng gói tin (hiếm khi dùng trực tiếp) |
| `@omnitron-dev/netron-browser/errors` | Bản sao cấu trúc phân cấp `TitanError` |
| `@omnitron-dev/netron-browser/utils` | Phân tích URL, chuẩn hóa header, `LRUCache` |
| `@omnitron-dev/netron-browser/types` | Tất cả các kiểu dữ liệu công khai (public types) |

Không có các đường dẫn con `/core`, `/core-tasks`, `/transport` hay
`/routing` — những dòng đó mô tả một bố cục mà gói này không có, và mọi
lệnh import theo các đường dẫn đó sẽ không thể phân giải. Những gì chúng
đặt tên đều nằm ở gốc gói hoặc bên dưới `/client`. Tương tự,
`AuthenticationClient` nằm ở gốc gói, không nằm dưới đường dẫn con
`/auth`.

## Đặc tính hiệu năng {#performance-characteristics}

| Thao tác | Chi phí |
| -------- | ------- |
| HTTP RPC qua mạng LAN | 0.5–2 ms |
| WebSocket RPC sau khi kết nối | 0.1–0.5 ms |
| Kết nối lại WS từ trạng thái nguội | 100 ms – 1 s (tùy thuộc vào backoff) |
| Lệnh gọi trúng bộ nhớ đệm (LRU hit) | ~0.01 ms (không qua mạng) |
| Chi phí middleware trên mỗi lệnh gọi | ~0.05 ms cho mỗi middleware đã đăng ký |
| Truy cập proxy | ~0.01 ms cho mỗi lượt đọc thuộc tính |

Kích thước gói (bundle): ~20–30 kB đã nén gzip cho lệnh import từ gốc.
Việc import theo đường dẫn con có thể chỉ đóng gói đúng lớp truyền tải
mà bạn sử dụng (chỉ HTTP: ~12 kB).

## Ví dụ {#examples}

Gói đi kèm các ví dụ có thể chạy trực tiếp tại
`packages/netron-browser/examples/` bao gồm:

- Sử dụng HTTP cơ bản
- Đăng ký kênh WebSocket (subscriptions)
- Luồng xác thực
- Định tuyến đa backend
- Middleware tùy chỉnh

## Thực hành tốt nhất {#best-practices}

- **Sử dụng service proxy, không dùng `invoke` thô.** Kiểu dữ liệu được
  truyền xuyên suốt; việc tái cấu trúc mã nguồn (refactor) luôn an toàn.
- **Một trình khách cho mỗi backend.** Đừng khởi tạo lại ở mỗi lần
  render — hãy coi trình khách như một singleton sống lâu dài.
- **Kết nối `AuthenticationClient` một lần duy nhất.** Đồng bộ giữa các
  tab đòi hỏi một thực thể duy nhất để chia sẻ trạng thái qua sự kiện
  `storage`.
- **Chỉ lưu bộ nhớ đệm cho các thao tác đọc lũy đẳng (idempotent), không
  lưu cho thao tác ghi.** Các thao tác thay đổi dữ liệu (mutation) nên vô
  hiệu hóa bộ nhớ đệm theo thẻ, không phải lưu vào bộ nhớ đệm.
- **Bộ ngắt mạch trước khi thử lại.** Một `RetryManager` được cấu hình
  với `circuitBreaker` sẽ kiểm tra bộ ngắt mạch trước mỗi lần thử, nhờ
  đó một bộ ngắt mạch đã kích hoạt sẽ ngăn vòng lặp thử lại dồn tải vào
  một backend đã chết.
- **Đặt `timeout` một cách tường minh.** Mặc định của `fetch` trên trình
  duyệt thực chất là không có giới hạn thời gian; hãy trả về lỗi dưới
  dạng `TimeoutError` để mang lại trải nghiệm người dùng rõ ràng.
- **Giới hạn số lần kết nối lại.** `maxReconnectAttempts` ngăn các tab
  tiếp tục kết nối vô tận sau một sự cố mất kết nối vĩnh viễn.

## Các mẫu nên tránh (Anti-patterns) {#anti-patterns}

- **Lưu token trong cả cookie + localStorage.** Hãy chọn một. Các ngữ
  cảnh liên trang (cross-site) hoạt động tốt hơn với HttpOnly cookie;
  các ứng dụng cùng trang (same-site) hoạt động tốt hơn với
  localStorage + `AuthenticationClient`.
- **Tạo trình khách mới cho mỗi lệnh gọi.** Điều này phá hỏng bộ nhớ đệm,
  làm gián đoạn cơ chế kết nối lại WS và gây lãng phí kết nối.
- **Bắt `Error` một cách chung chung.** Bạn sẽ mất thông tin `code` có
  kiểu rõ ràng; hãy luôn kiểm tra `instanceof TitanError`.
- **Xếp chồng tùy chọn `retry` của `HttpClient` với `.retry(...)` dạng
  fluent.** Việc thử lại hai lần sẽ khuếch đại tải lỗi; hãy chỉ chọn một
  lớp.
- **`maxReconnectAttempts: Infinity`.** Một máy chủ thực sự đã ngừng
  hoạt động sẽ phải nhận các kết nối mở liên tục từ mọi tab mãi mãi.

## Xem thêm {#see-also}

- [netron-react](./react.md) — Các React hook được xây dựng trên client này
- [Titan / Netron](../../titan/netron.md) — phía máy chủ
- [Titan / Danh mục lỗi](../../titan/modules/errors-catalog.mdx) — các lỗi được định kiểu
- [Prism](../prism/index.md) — Các thành phần UI kết hợp cùng client này
