---
sidebar_position: 5
id: "vi/frontend/netron/middleware"
slug: "/vi/docs/frontend/netron/middleware"
title: "Cơ chế Middleware"
description: "Pipeline middleware ba giai đoạn, các middleware tích hợp sẵn và middleware tùy chỉnh."
locale: "vi"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "18ff2a1c752fa0cf"
---

# Cơ chế Middleware {#middleware}

Pipeline middleware chạy xung quanh mọi lời gọi RPC —
xác thực, ghi log, đo thời gian, chuyển đổi lỗi, CSRF và các hook tùy chỉnh.
Có ba giai đoạn, được sắp xếp theo độ ưu tiên bên trong mỗi giai đoạn.

Middleware trong `@omnitron-dev/netron-browser` là **các hàm factory
trả về một `MiddlewareFunction`** — không có lớp (class) middleware nào.
Bạn đăng ký chúng trên `HttpClient` hoặc `WebSocketClient` (không đăng ký trên
`NetronClient` — xem [Đăng ký middleware](#registering-middleware)).

## Pipeline ba giai đoạn {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| Giai đoạn | Hằng số | Thời điểm chạy | Công dụng thường gặp |
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Trước khi gọi transport | Gắn header xác thực, gắn CSRF token, bắt đầu đo thời gian |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Sau khi gọi transport thành công | Ghi log/đo lường phản hồi, đọc header phản hồi |
| `error` | `MiddlewareStage.ERROR` | Sau khi transport ném lỗi | Làm mới token và thử lại (xác thực), chuyển đổi lỗi |

Bên trong một giai đoạn, giá trị `priority` nhỏ hơn sẽ chạy trước (mặc định là `100`).
Giai đoạn lỗi chạy các middleware xử lý lỗi của bạn; trên HTTP transport, một
middleware báo hiệu thử lại xác thực sẽ kích hoạt đúng **một**
lần gửi lại yêu cầu (xem
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Thử lại (retry), bộ nhớ đệm (caching) và ngắt mạch (circuit-breaking) **không phải** là middleware trong
> gói này — xem [Những thành phần không phải middleware](#not-middleware).

## Cấu trúc middleware {#middleware-shape}

Một middleware là một hàm thuần túy: `(ctx, next) => …`. Gọi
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

Cấu hình cho từng middleware (`MiddlewareConfig`, tất cả đều là tùy chọn ngoại trừ
`name`):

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
và trả về `this` (có thể gọi nối chuỗi). Khả dụng trên `HttpClient` và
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

Hoặc xây dựng sẵn một pipeline rồi truyền vào. Tùy chọn `middleware`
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
cấp cao `createClient()` / `NetronClient` **không** cung cấp
tùy chọn middleware nào. Để đăng ký middleware, hãy khởi tạo trực tiếp
`HttpClient` hoặc `WebSocketClient` và sử dụng `.use(...)` (hoặc
tùy chọn pipeline `middleware` ở trên).

## Middleware tích hợp sẵn {#built-in-middleware}

Hầu hết các hàm factory có thể được import từ root của gói
(`@omnitron-dev/netron-browser`). Hai hàm trợ giúp **lỗi** xác thực
chỉ nằm trên subpath `/middleware` — chúng được ghi chú trực tiếp bên dưới.

### `createAuthMiddleware` {#createauthmiddleware}

Gắn auth token vào các yêu cầu gửi đi trong giai đoạn **pre-request**.
`tokenProvider` là bắt buộc; mọi thứ khác đều là tùy chọn.
Có thể cung cấp một chiến lược `transport` (bearer / cookie / hybrid)
cho chế độ cookie T#176; nếu bỏ qua, một bearer transport sẽ được
tổng hợp từ các tùy chọn cũ `headerName` / `tokenPrefix`.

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
| ------ | ------- | ----- |
| `tokenProvider` | — | **Bắt buộc.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (tổng hợp tự động) | Chiến lược `IClientTokenTransport`; cookie/hybrid đặt `credentials: 'include'` |
| `headerName` | `'Authorization'` | Kiểu bearer cũ; bị bỏ qua khi có `transport` |
| `tokenPrefix` | `'Bearer '` | Kiểu bearer cũ; bị bỏ qua khi có `transport` |
| `skipServices` | `[]` | Tên các service cần bỏ qua |
| `skipMethods` | `[]` | Các cặp `service.method` cần bỏ qua |

Các hàm trợ giúp cung cấp token:

- `SimpleTokenProvider(token | () => string | null)` — bọc một
  chuỗi tĩnh hoặc hàm getter.
- `StorageTokenProvider(storage, key)` — đọc từ
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Import từ **subpath `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Hai hàm trợ giúp này
> không được re-export từ root của gói.

Một middleware ở giai đoạn **error** để xử lý lỗi xác thực: với mã 401,
nó làm mới token qua `AuthenticationClient` và báo hiệu
thử lại (HTTP transport sẽ gửi lại một lần); mã 403 và 429 được chuyển ra
thông qua các callback. Hãy đăng ký nó trên giai đoạn `ERROR`.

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
| ------ | ------- | ----- |
| `authClient` | — | **Bắt buộc.** `AuthenticationClient` dùng để làm mới token |
| `onSessionExpired` | — | Được gọi khi gặp 401 và làm mới thất bại |
| `onAccessDenied` | — | Được gọi khi gặp 403 với `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Được gọi khi gặp 429 với `retryAfter` (tính bằng giây) |
| `maxRetries` | `1` | Số lần làm mới và thử lại tối đa |
| `retryStatusCodes` | `[401]` | Các mã trạng thái kích hoạt làm mới+thử lại |
| `emitEvents` | `true` | Phát sự kiện trên auth client |

Ngoài ra còn có một hàm viết tắt:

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

Subpath `/middleware` cũng export các hàm trợ giúp phân loại
`errorStatus(error)`, `isAuthError(error)` và `isRateLimitError(error)`
(`errorStatus` và `isAuthError` cũng được re-export từ
`@omnitron-dev/prism/netron`), cùng với các hằng số tên sự kiện `AuthErrorEvents`
được phát khi `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Ghi log cho yêu cầu, phản hồi và lỗi. Bọc cả ba giai đoạn
xung quanh `next()`.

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
| ------ | ------- | ----- |
| `logger` | `new ConsoleLogger()` | Bất kỳ `Logger` nào (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Bao gồm `ctx.args` — tránh bật trên môi trường production |
| `logResponsePayload` | `false` | Bao gồm `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Danh sách bỏ qua |

Cũng được export: giao diện `Logger`, lớp `ConsoleLogger` và
kiểu `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Đo thời lượng lời gọi thông qua API `performance`, ghi lại vào một
collector và có thể đánh dấu các lời gọi chậm.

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
| ------ | ------- | ----- |
| `collector` | — | `MetricsCollector`; đã cung cấp sẵn `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` cho mỗi lời gọi |
| `slowThreshold` | — | Ngưỡng ms cho callback lời gọi chậm |
| `onSlowRequest` | console.warn | Được gọi khi `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Danh sách bỏ qua |

Cũng được export: các kiểu `MetricsCollector` / `PerformanceMetrics` và
`InMemoryMetricsCollector` (từ root của gói). Để quan sát các mục
`performance.measure` được phát ra, còn có `createPerformanceObserver(cb)`,
được export duy nhất từ subpath `/middleware`
(`@omnitron-dev/netron-browser/middleware`), không có ở root của gói.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Một middleware ở giai đoạn **error** giúp chuẩn hóa các lỗi bị ném ra thành một
cấu trúc `NormalizedError` nhất quán và (tùy chọn) ánh xạ các mã lỗi sang
thông báo thân thiện với người dùng.

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
} from '@omnitron-dev/netron-browser';

client.use(createErrorTransformMiddleware({
  errorMessages: CommonErrorMessages,
  includeStack:  false,
  onError: (normalized) => Sentry.captureException(normalized),
}));
```

| Tùy chọn | Mặc định | Ghi chú |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Được gọi với lỗi đã được chuẩn hóa |
| `includeStack` | `true` | Bao gồm `error.stack` |
| `includeContext` | `true` | Bao gồm `service` / `method` |
| `errorMessages` | `{}` | Bảng ánh xạ mã lỗi → thông báo |
| `skipServices` / `skipMethods` | `[]` | Danh sách bỏ qua |

Cũng được export: `defaultErrorTransformer`, `CommonErrorMessages`,
và các hàm kiểm tra kiểu `isRetryableError`, `isClientError`,
`isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware ở giai đoạn pre-request dành cho xác thực chế độ cookie (T#176). Đọc
cookie CSRF và gửi lại nó trong header `X-CSRF-Token`
(double-submit). Không làm gì nếu chạy ngoài trình duyệt hoặc trước khi cookie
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
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF cần đọc |
| `headerName` | `'X-CSRF-Token'` | Header để gửi kèm giá trị đó |
| `skipMethods` | `[]` | Các cặp `service.method` đã được máy chủ miễn kiểm tra |

Hãy đăng ký middleware này cùng với `createAuthMiddleware` khi sử dụng
cookie token transport; chế độ bearer không cần dùng đến nó.

## Middleware tùy chỉnh {#custom-middleware}

Bất kỳ hàm `(ctx, next)` nào đều hoạt động được. Đọc/ghi `ctx.request.headers`
trước `next()`; kiểm tra `ctx.response` / `ctx.error` sau đó.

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

**Bỏ qua transport khi trúng cache** (đặt `skipRemaining` và
điền dữ liệu vào `ctx.response`):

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

**Gắn thẻ lỗi cho Sentry** (đăng ký trên giai đoạn `ERROR`):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(error);
    });
    throw error;                   // re-throw
  }
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Giới hạn cho các service/method cụ thể** thông qua cấu hình:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## Quy tắc sắp xếp thứ tự {#ordering-rules}

Bên trong một giai đoạn, giá trị `priority` nhỏ hơn chạy trước (mặc định là `100`).
Các middleware có phạm vi theo service và method được gộp chung với
middleware toàn cục và toàn bộ tập hợp được sắp xếp lại theo độ ưu tiên. Một thứ tự
điển hình:

| Giai đoạn | Độ ưu tiên | Middleware | Lý do |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | Gắn token trước khi qua transport |
| pre-request | 20 | CSRF | Gắn header CSRF (chế độ cookie) |
| pre-request | 30 | Timing (start) | Bao bọc thời gian thực thi lời gọi |
| pre-request | 50 | Tenant / context | Các thuộc tính yêu cầu khác |
| post-response | 30 | Logging | Ghi log cuối cùng |
| post-response | 50 | Timing (record) | Ghi nhận độ trễ |
| error | 10 | Auth error handler | Làm mới + thử lại khi gặp 401 |
| error | 100 | Error transform | Chuẩn hóa lỗi bị ném ra |
| error | 200 | Sentry | Báo cáo lỗi, sau đó ném lại |

## Những thành phần không phải middleware {#not-middleware}

Một số tính năng *trông giống* như middleware được cấu hình
ở nơi khác trong gói này — đừng tìm kiếm các hàm factory middleware
cho chúng.

### Thử lại (Retry) — một tùy chọn của `HttpClient` {#retry--an-httpclient-option}

Thử lại yêu cầu **không phải** là middleware. Đây là một tùy chọn tích hợp sẵn
của `HttpClient`: đặt `retry: true` và `maxRetries`. Thời gian chờ (backoff)
tăng theo hàm mũ (`2^n × 1000ms`) và chỉ áp dụng cho **riêng HTTP
transport**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Xem [Browser client](./browser.md) để biết đầy đủ các tùy chọn của client.

### Ngắt mạch & bộ nhớ đệm — giao diện HTTP fluent {#circuit-breaking--caching--the-fluent-http-interface}

Ngắt mạch (circuit-breaking) và bộ nhớ đệm phản hồi nằm trong **giao diện
HTTP fluent nâng cao** (`HttpRemotePeer` / `FluentInterface`,
cùng bề mặt API với `@omnitron-dev/netron-http-core`), không nằm trong
pipeline middleware:

- **Bộ nhớ đệm (Caching)** — `HttpCacheManager`, `CacheOptions` (và builder
  fluent `.cache({ ... })` cho từng lời gọi).
- **Ngắt mạch (Circuit breaking)** — `CircuitBreakerOptions`.
- **Thử lại dạng fluent** — `RetryOptions` với trường `attempts`
  (ví dụ `.retry({ attempts: 3 })`). Lưu ý rằng trường `attempts` này là
  tùy chọn thử lại dạng *fluent* — nó không liên quan đến các tùy chọn
  `retry`/`maxRetries` của `HttpClient` ở trên, và không có
  middleware thử lại nào.

Các thành phần này được export từ root của gói để sử dụng nâng cao
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Chúng được
tài liệu hóa cùng với giao diện fluent, không phải ở đây.

## Thực hành tốt nhất {#best-practices}

- **Luôn `await next()`.** Gọi kiểu fire-and-forget sẽ phá vỡ thứ tự thực thi và
  làm mất phản hồi/lỗi.
- **Khởi tạo `ctx.request.headers` trước khi ghi.** Cả hai đều có thể mang giá trị
  `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Ném lại lỗi (re-throw) trong error middleware** trừ khi bạn thực sự khôi phục được —
  nuốt lỗi sẽ che giấu các sự cố.
- **Đặt tên cho middleware của bạn.** `config.name` sẽ hiển thị trong
  chỉ số đo lường theo từng middleware của pipeline (`getMetrics()`).
- **Không ghi log payload trên môi trường production.** Hãy tắt `logRequestPayload`,
  hoặc sử dụng `skipServices` / `skipMethods` cho các lời gọi nhạy cảm.

## Xem thêm {#see-also}

- [Browser client](./browser.md) — các tùy chọn `HttpClient` bao gồm `retry` / `maxRetries`
- [Auth](./auth.md) — `AuthenticationClient`, các token transport, chế độ cookie
- [Xử lý lỗi](./errors.md) — các kiểu lỗi và mã lỗi
- [Transports](./transports.md) — những gì middleware bao bọc
