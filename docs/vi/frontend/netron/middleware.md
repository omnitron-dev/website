---
sidebar_position: 5
id: "vi/frontend/netron/middleware"
slug: "/vi/docs/frontend/netron/middleware"
title: "Lớp trung gian (Middleware)"
description: "Đường ống middleware ba giai đoạn, các middleware tích hợp sẵn và middleware tùy chỉnh."
locale: "vi"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "d075576522ac8521"
---

# Lớp trung gian (Middleware) {#middleware}

Đường ống middleware chạy xung quanh mọi lời gọi RPC —
xác thực, ghi log, đo thời gian, chuyển đổi lỗi, CSRF và các hook tùy chỉnh.
Gồm ba giai đoạn, được sắp xếp theo mức độ ưu tiên trong từng giai đoạn.

Middleware trong `@omnitron-dev/netron-browser` là **các hàm factory
trả về một `MiddlewareFunction`** — không có các lớp (class)
middleware. Bạn đăng ký chúng trên một `HttpClient` hoặc
`WebSocketClient` (không đăng ký trên `NetronClient` — xem
[Đăng ký middleware](#registering-middleware)).

## Đường ống ba giai đoạn {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| Giai đoạn | Hằng số | Thời điểm chạy | Công dụng điển hình |
| --------- | ------- | -------------- | ------------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Trước lời gọi transport | Gắn header xác thực, gắn CSRF token, bắt đầu đo thời gian |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Sau lời gọi transport thành công | Ghi log/đo lường phản hồi, đọc header phản hồi |
| `error` | `MiddlewareStage.ERROR` | Sau khi transport ném lỗi | Làm mới token và thử lại (xác thực), chuyển đổi lỗi |

Trong cùng một giai đoạn, `priority` thấp hơn sẽ chạy trước (mặc định `100`). `HttpClient` và
`WebSocketClient` thực thi `PRE_REQUEST`, lời gọi transport, `POST_RESPONSE`
và `ERROR` như các lượt chạy đường ống **tách biệt** — một middleware ở giai đoạn `PRE_REQUEST` không
bọc yêu cầu mạng trong `try { await next(); } catch`, và ở giai đoạn
`ERROR`, `ctx.error` đã được điền sẵn trong khi `next()` không ném ngoại lệ
(các ngoại lệ bị ném bên trong middleware `ERROR` sẽ bị `HttpClient` bắt lại để
bảo toàn lỗi transport ban đầu). Trên HTTP transport, một middleware ở giai đoạn `ERROR`
phát tín hiệu thử lại xác thực sẽ kích hoạt gửi lại yêu cầu đúng **một** lần
khi phiên `auth:revision` chưa thay đổi (xem
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Thử lại (retry), lưu đệm (caching) và ngắt mạch (circuit-breaking) **không phải** là middleware trong
> gói này — xem [Không phải middleware](#not-middleware).

## Cấu trúc middleware {#middleware-shape}

Middleware là một hàm thuần túy: `(ctx, next) => …`. Gọi
`await next()` để chạy phần còn lại của chuỗi.

```typescript
import type {
  MiddlewareFunction,
  ClientMiddlewareContext,
} from '@omnitron-dev/netron-browser';

// type MiddlewareFunction =
//   (ctx: ClientMiddlewareContext, next: () => Promise<void>)
//     => Promise<void> | void;

const myMiddleware: MiddlewareFunction = async (ctx, next) => {
  // ...before
  await next();
  // ...after
};
```

Ngữ cảnh (`ClientMiddlewareContext`):

```typescript
interface ClientMiddlewareContext {
  service: string;
  method: string;
  args: any[];

  request?: {
    headers?: Record<string, string>;
    timeout?: number;
    metadata?: Record<string, any>;
    credentials?: RequestCredentials; // cookie/hybrid mode → 'include'
  };

  response?: {
    data?: any;
    headers?: Record<string, string>;
    metadata?: Record<string, any>;
  };

  error?: Error;                       // populated in the error stage

  timing: {
    start: number;
    end?: number;
    middlewareTimes: Map<string, number>;
  };

  metadata: Map<string, any>;          // shared state across middleware
  skipRemaining?: boolean;             // set to short-circuit the chain
  transport: 'http' | 'websocket';
}
```

Cấu hình cho từng middleware truyền vào `client.use(mw, config?, stage?)` là
`Partial<MiddlewareConfig>` (mọi trường bao gồm cả `name` đều là tùy chọn):

```typescript
interface MiddlewareConfig {
  name: string;                                       // for metrics/debug
  priority?: number;                                  // default 100; lower runs first
  condition?: (ctx: ClientMiddlewareContext) => boolean;
  onError?: (error: Error, ctx: ClientMiddlewareContext) => void;
  services?: string[] | RegExp;                       // restrict to services
  methods?: string[] | RegExp;                        // restrict to methods
}
```

## Đăng ký middleware {#registering-middleware}

`client.use(middleware, config?, stage?)` đăng ký một middleware
và trả về `this` (có thể nối chuỗi). Khả dụng trên `HttpClient` và
`WebSocketClient`. `stage` mặc định là
`MiddlewareStage.PRE_REQUEST`.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser/client';
import {
  createAuthMiddleware,
  createLoggingMiddleware,
  StorageTokenProvider,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const client = new HttpClient({ url: 'https://api.example.com' });

client
  .use(createAuthMiddleware({
    tokenProvider: new StorageTokenProvider(localStorage, 'token'),
  }))
  .use(createLoggingMiddleware({ logRequestPayload: true }));
```

Hoặc khởi tạo sẵn một đường ống và truyền vào. Tùy chọn `middleware`
là một `IMiddlewareManager` **duy nhất** (một thể hiện `MiddlewarePipeline`)
— **không phải một mảng**:

```typescript
import {
  MiddlewarePipeline,
  createLoggingMiddleware,
  createTimingMiddleware,
} from '@omnitron-dev/netron-browser';

const pipeline = new MiddlewarePipeline();
pipeline.use(createLoggingMiddleware());
pipeline.use(createTimingMiddleware());

const client = new HttpClient({
  url: 'https://api.example.com',
  middleware: pipeline,
});
```

**`createClient()` / `NetronClient` không có tùy chọn middleware.** API
cấp cao `createClient()` / `NetronClient` **không** cung cấp tùy chọn
middleware nào. Để đăng ký middleware, hãy khởi tạo trực tiếp một
`HttpClient` hoặc `WebSocketClient` và dùng `.use(...)` (hoặc
tùy chọn đường ống `middleware` ở trên).

## Middleware tích hợp sẵn {#built-in-middleware}

Hầu hết các hàm factory có thể được import từ thư mục gốc của gói
(`@omnitron-dev/netron-browser`). Hai hàm trợ giúp **lỗi** xác thực
chỉ nằm ở đường dẫn con `/middleware` — chúng được ghi chú trực tiếp bên dưới.

### `createAuthMiddleware` {#createauthmiddleware}

Gắn token xác thực vào các yêu cầu gửi đi ở giai đoạn **pre-request**.
`tokenProvider` là bắt buộc; mọi thứ khác đều là tùy chọn.
Có thể cung cấp một chiến lược `transport` (bearer / cookie / hybrid)
cho chế độ cookie T#176; nếu bỏ qua, một bearer transport sẽ được
tổng hợp từ các tùy chọn `headerName` / `tokenPrefix` cũ.

```typescript
import {
  createAuthMiddleware,
  StorageTokenProvider,
  SimpleTokenProvider,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({
  tokenProvider: new StorageTokenProvider(localStorage, 'access_token'),
  // headerName:  'Authorization',  // default
  // tokenPrefix: 'Bearer ',        // default
  skipServices: ['public'],
  skipMethods:  ['auth@1.0.0.signin'],
}));
```

| Tùy chọn | Mặc định | Ghi chú |
| -------- | -------- | ------- |
| `tokenProvider` | — | **Bắt buộc.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (tổng hợp) | Chiến lược `IClientTokenTransport`; cookie/hybrid thiết lập `credentials: 'include'` |
| `headerName` | `'Authorization'` | Chỉ dành cho bearer cũ; bị bỏ qua khi có `transport` |
| `tokenPrefix` | `'Bearer '` | Chỉ dành cho bearer cũ; bị bỏ qua khi có `transport` |
| `skipServices` | `[]` | Tên các service cần bỏ qua |
| `skipMethods` | `[]` | Các cặp `service.method` cần bỏ qua |

Các hàm trợ giúp token-provider:

- `SimpleTokenProvider(token | () => string | null)` — bọc một
  chuỗi tĩnh hoặc hàm getter.
- `StorageTokenProvider(storage, key)` — đọc từ
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Import từ **đường dẫn con `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Hai hàm trợ giúp này
> không được xuất lại từ thư mục gốc của gói.

Một middleware ở giai đoạn **error** xử lý các lỗi xác thực: khi gặp 401,
nó xác minh rằng `auth:revision` vẫn khớp với `authClient.getSessionRevision()`
cả trước và sau `refreshToken()` (để một lỗi 401 cũ từ phiên trước
không bao giờ xóa hoặc thử lại vào một phiên mới hơn) và phát tín hiệu thử lại (HTTP
transport gửi lại một lần); các mã 403 và 429 được chuyển tiếp qua các callback (sử dụng
khoảng thời gian `retryAfterMs` / `Retry-After` đã phân tích trên mã 429/503). Đăng ký middleware này trên
giai đoạn `ERROR`.

```typescript
import { AuthenticationClient } from '@omnitron-dev/netron-browser';
import {
  createAuthErrorMiddleware,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser/middleware';

const authClient = new AuthenticationClient({ autoRefresh: true });

client.use(
  createAuthErrorMiddleware({
    authClient,
    onSessionExpired: () => { window.location.href = '/login'; },
    onAccessDenied:   (details) => showNotification(details),
    onRateLimited:    (retryAfter) => warn(`Retry after ${retryAfter}s`),
    maxRetries: 1,
  }),
  { name: 'auth-error-handler', priority: 10 },
  MiddlewareStage.ERROR,
);
```

| Tùy chọn | Mặc định | Ghi chú |
| -------- | -------- | ------- |
| `authClient` | — | **Bắt buộc.** `AuthenticationClient` dùng để làm mới |
| `onSessionExpired` | — | Được gọi khi gặp 401 nếu làm mới thất bại |
| `onAccessDenied` | — | Được gọi khi gặp 403 với `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Được gọi khi gặp 429 với số giây `retryAfter` |
| `maxRetries` | `1` | Số lần làm mới và thử lại tối đa |
| `retryStatusCodes` | `[401]` | Các mã trạng thái kích hoạt làm mới+thử lại |
| `emitEvents` | `true` | Phát sự kiện trên auth client |

Ngoài ra còn có cách viết rút gọn:

```typescript
import { createSimpleAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

client.use(
  createSimpleAuthErrorMiddleware(authClient, {
    onSessionExpired: () => { window.location.href = '/login'; },
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

Đường dẫn con `/middleware` cũng xuất các hàm trợ giúp phân loại
`errorStatus(error)`, `isAuthError(error)` và `isRateLimitError(error)`
(`errorStatus` và `isAuthError` cũng được xuất lại từ
`@omnitron-dev/prism/netron`), cùng với các hằng số tên sự kiện `AuthErrorEvents`
được phát ra khi `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Ghi log siêu dữ liệu yêu cầu, phản hồi hoặc lỗi tùy thuộc vào giai đoạn mà nó được
đăng ký. Vì `PRE_REQUEST`, điều phối transport, `POST_RESPONSE` và
`ERROR` chạy như các lượt chạy đường ống tách biệt, việc đăng ký ở `PRE_REQUEST` sẽ ghi log
trước khi truyền đi (và không bao gồm độ trễ transport); hãy đăng ký các hàm xử lý riêng
hoặc truyền nó vào `POST_RESPONSE` / `ERROR` khi cần.

```typescript
import {
  createLoggingMiddleware,
  ConsoleLogger,
} from '@omnitron-dev/netron-browser';

client.use(createLoggingMiddleware({
  logger: new ConsoleLogger('[netron]'),
  logRequestPayload:  true,
  logResponsePayload: false,
}));
```

| Tùy chọn | Mặc định | Ghi chú |
| -------- | -------- | ------- |
| `logger` | `new ConsoleLogger()` | Bất kỳ `Logger` nào (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Bao gồm `ctx.args` — tránh dùng trên môi trường production |
| `logResponsePayload` | `false` | Bao gồm `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Danh sách bỏ qua |

Cũng được xuất: giao diện `Logger`, lớp `ConsoleLogger` và
kiểu `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Đo thời gian thực thi giai đoạn middleware thông qua API `performance`, ghi nhận vào một
bộ thu thập (collector) và có thể gắn cờ cho các khoảng thời gian chậm. Vì quá trình thực thi transport chạy giữa
lượt `PRE_REQUEST` và `POST_RESPONSE` chứ không nằm trong `next()` của `PRE_REQUEST`,
hãy sử dụng `ctx.timing.start` trong trình xử lý `POST_RESPONSE` khi đo
độ trễ transport đầu-cuối.

```typescript
import {
  createTimingMiddleware,
  InMemoryMetricsCollector,
} from '@omnitron-dev/netron-browser';

const collector = new InMemoryMetricsCollector(1000);

client.use(createTimingMiddleware({
  collector,
  slowThreshold: 1000,
  onSlowRequest: (m) => console.warn('slow', m.service, m.method, m.duration),
  onMeasure:     (m) => analytics.record(m),
}));

collector.getAverageDuration('users', 'findById');
collector.getSlowestCalls(10);
```

| Tùy chọn | Mặc định | Ghi chú |
| -------- | -------- | ------- |
| `collector` | — | `MetricsCollector`; có sẵn `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` cho mỗi lời gọi |
| `slowThreshold` | — | Ngưỡng ms cho callback lời gọi chậm |
| `onSlowRequest` | console.warn | Được gọi khi `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Danh sách bỏ qua |

Cũng được xuất: các kiểu `MetricsCollector` / `PerformanceMetrics` và
`InMemoryMetricsCollector` (thư mục gốc của gói). Để quan sát các mục
`performance.measure` được phát ra còn có `createPerformanceObserver(cb)`,
chỉ được xuất từ đường dẫn con `/middleware`
(`@omnitron-dev/netron-browser/middleware`), không có ở thư mục gốc của gói.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Một hàm trợ giúp ở giai đoạn **error** giúp chuẩn hóa lỗi về cấu trúc
`NormalizedError` nhất quán và (tùy chọn) ánh xạ mã lỗi sang thông báo hiển thị cho người dùng.
Đăng ký nó trên `MiddlewareStage.ERROR` (lưu ý rằng `HttpClient` và
`WebSocketClient` chạy `ERROR` như một lượt riêng biệt với `ctx.error` đã được thiết lập sẵn
thay vì ném lỗi từ `next()`, vì vậy hãy kiểm tra trực tiếp `ctx.error` khi
viết middleware giai đoạn lỗi tùy chỉnh):

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

client.use(
  createErrorTransformMiddleware({
    errorMessages: CommonErrorMessages,
    includeStack:  false,
    onError: (normalized) => Sentry.captureException(normalized),
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

| Tùy chọn | Mặc định | Ghi chú |
| -------- | -------- | ------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Được gọi với lỗi đã chuẩn hóa |
| `includeStack` | `true` | Bao gồm `error.stack` |
| `includeContext` | `true` | Bao gồm `service` / `method` |
| `errorMessages` | `{}` | Bảng ánh xạ mã lỗi → thông báo |
| `skipServices` / `skipMethods` | `[]` | Danh sách bỏ qua |

Cũng được xuất: `defaultErrorTransformer`, `CommonErrorMessages`,
và các hàm kiểm tra kiểu `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware giai đoạn pre-request cho xác thực chế độ cookie (T#176). Đọc
cookie CSRF và gửi lặp lại nó trong header `X-CSRF-Token`
(double-submit). Không thực hiện gì bên ngoài trình duyệt hoặc trước khi cookie
được thiết lập.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Tùy chọn | Mặc định | Ghi chú |
| -------- | -------- | ------- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF cần đọc |
| `headerName` | `'X-CSRF-Token'` | Header để gửi lặp lại giá trị cookie |
| `skipMethods` | `[]` | Các cặp `service.method` được máy chủ miễn trừ |

Đăng ký middleware này cùng với `createAuthMiddleware` khi sử dụng
cookie token transport; chế độ bearer không cần middleware này.

## Middleware tùy chỉnh {#custom-middleware}

Bất kỳ hàm `(ctx, next)` nào đều hoạt động. Đọc/ghi `ctx.request.headers`
trước `next()`; kiểm tra `ctx.response` / `ctx.error` ở sau.

```typescript
import type { MiddlewareFunction } from '@omnitron-dev/netron-browser';

const tenantMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (!ctx.request) ctx.request = {};
  if (!ctx.request.headers) ctx.request.headers = {};
  ctx.request.headers['X-Tenant-ID'] = getCurrentTenant();
  await next();
};

client.use(tenantMiddleware, { name: 'tenant', priority: 50 });
```

### Các mẫu hữu ích {#useful-patterns}

**Bỏ qua transport khi trúng bộ nhớ đệm** (thiết lập `skipRemaining` và
điền `ctx.response`):

```typescript
const cacheReadMiddleware: MiddlewareFunction = async (ctx, next) => {
  const key = `${ctx.service}.${ctx.method}:${JSON.stringify(ctx.args)}`;
  const hit = memoryCache.get(key);
  if (hit !== undefined) {
    ctx.response = { data: hit };
    ctx.skipRemaining = true;     // short-circuits the chain
    return;                        // do not call next()
  }
  await next();
};
```

**Gắn thẻ lỗi cho Sentry** (đăng ký trên giai đoạn `ERROR` và kiểm tra
trực tiếp `ctx.error` — lỗi transport được chuyển qua `ctx.error`, không
bị ném bởi `next()`):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(ctx.error);
    });
  }
  await next();
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Giới hạn cho các service/phương thức cụ thể** qua cấu hình (`methods` khớp với
tên phương thức trần `ctx.method`, không phải `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Quy tắc thứ tự {#ordering-rules}

Trong một giai đoạn, `priority` thấp hơn chạy trước (mặc định `100`).
Middleware có phạm vi service và phương thức được gộp chung với middleware
toàn cục và toàn bộ tập hợp được sắp xếp lại theo mức độ ưu tiên. Một thứ tự
điển hình:

| Giai đoạn | Mức ưu tiên | Middleware | Lý do |
| --------- | ----------- | ---------- | ----- |
| pre-request | 10 | Auth | Gắn token trước khi truyền tải |
| pre-request | 20 | CSRF | Gắn header CSRF (chế độ cookie) |
| pre-request | 30 | Timing (bắt đầu) | Bao bọc lời gọi |
| pre-request | 50 | Tenant / ngữ cảnh | Các thuộc tính yêu cầu khác |
| post-response | 30 | Logging | Bản ghi log cuối cùng |
| post-response | 50 | Timing (ghi nhận) | Ghi nhận độ trễ |
| error | 10 | Trình xử lý lỗi xác thực | Làm mới + thử lại khi gặp 401 |
| error | 100 | Chuyển đổi lỗi | Chuẩn hóa lỗi bị ném ra |
| error | 200 | Sentry | Báo cáo, sau đó ném lại lỗi |

## Không phải middleware {#not-middleware}

Một số khả năng *trông giống* middleware được cấu hình ở nơi khác trong gói này — đừng tìm các factory middleware cho chúng.

### Thử lại — một tùy chọn của `HttpClient` {#retry--an-httpclient-option}

Việc thử lại yêu cầu **không** phải là middleware. Đây là một tùy chọn tích hợp sẵn của `HttpClient`: đặt `retry: true` và `maxRetries`, đồng thời đánh dấu từng lời gọi có thể thử lại bằng `{ idempotent: true }` (`HttpClient` không bao giờ tự động thử lại một lệnh gọi không lũy đẳng). Thời gian chờ tăng theo hàm mũ (`2^n × 1000ms`), tuân thủ header `Retry-After` của HTTP `429` / `503` (`retryAfterMs`), và **chỉ áp dụng cho HTTP transport**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Xem [Trình khách trình duyệt](./browser.md) để biết đầy đủ các tùy chọn của client.

### Ngắt mạch & bộ nhớ đệm — giao diện HTTP fluent {#circuit-breaking--caching--the-fluent-http-interface}

Tính năng ngắt mạch và lưu đệm phản hồi nằm trong **giao diện HTTP fluent nâng cao** (`HttpRemotePeer` / `FluentInterface`, cùng bề mặt API với `@omnitron-dev/netron-http-core`), chứ không nằm trong pipeline middleware:

- **Bộ nhớ đệm (Caching)** — `HttpCacheManager`, `CacheOptions` (và trình dựng fluent cho từng lời gọi `.cache({ ... })`).
- **Ngắt mạch (Circuit breaking)** — `CircuitBreakerOptions`.
- **Thử lại fluent (Fluent retry)** — `RetryOptions` với trường `attempts` (ví dụ: `.retry({ attempts: 3 })`). Lưu ý trường `attempts` này là tùy chọn thử lại *fluent* — nó không liên quan đến các tùy chọn `retry`/`maxRetries` của `HttpClient` ở trên, và không có middleware thử lại nào.

Những thành phần này được export từ thư mục gốc của gói cho mục đích sử dụng nâng cao (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Chúng được tài liệu hóa cùng với giao diện fluent, không phải ở đây.

## Thực hành tốt nhất {#best-practices}

- **Luôn `await next()`.** Gọi kiểu fire-and-forget sẽ phá vỡ thứ tự thực thi và làm mất phản hồi/lỗi.
- **Khởi tạo `ctx.request.headers` trước khi ghi.** Cả hai đều có thể là `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Ném lại lỗi (re-throw) trong error middleware** trừ khi bạn thực sự khôi phục được — việc nuốt lỗi sẽ che giấu các sự cố.
- **Đặt tên cho middleware của bạn.** `config.name` sẽ xuất hiện trong các chỉ số theo từng middleware của pipeline (`getMetrics()`).
- **Không ghi log payload trên môi trường production.** Hãy tắt `logRequestPayload`, hoặc sử dụng `skipServices` / `skipMethods` cho các lời gọi nhạy cảm.

## Xem thêm {#see-also}

- [Trình khách trình duyệt](./browser.md) — Các tùy chọn của `HttpClient` bao gồm `retry` / `maxRetries`
- [Xác thực](./auth.md) — `AuthenticationClient`, các token transport, chế độ cookie
- [Xử lý lỗi](./errors.md) — Các loại lỗi và mã lỗi
- [Transports](./transports.md) — Những gì middleware bao bọc
