---
sidebar_position: 5
id: "vi/frontend/netron/middleware"
slug: "/vi/docs/frontend/netron/middleware"
title: "Hệ thống Middleware"
description: "Pipeline middleware ba giai đoạn, các middleware tích hợp sẵn và middleware tùy chỉnh."
locale: "vi"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "924548cf75b1793b"
---

# Hệ thống Middleware {#middleware}

Pipeline middleware chạy bao quanh mỗi lần gọi RPC — xử lý xác thực (auth), ghi log, đo thời gian, chuyển đổi lỗi, CSRF và các hook tùy chỉnh. Có ba giai đoạn, được sắp xếp theo độ ưu tiên bên trong mỗi giai đoạn.

Middleware trong `@omnitron-dev/netron-browser` là **các hàm factory trả về một `MiddlewareFunction`** — không có lớp (class) middleware nào. Bạn đăng ký chúng trên một `HttpClient` hoặc `WebSocketClient` (không đăng ký trên `NetronClient` — xem [Đăng ký middleware](#registering-middleware)).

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

| Giai đoạn | Hằng số | Thời điểm chạy | Mục đích sử dụng điển hình |
| --------- | ------- | -------------- | -------------------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Trước khi gọi transport | Đính kèm header xác thực, đính kèm CSRF token, bắt đầu đo thời gian |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Sau khi gọi transport thành công | Ghi log / đo lường phản hồi, đọc response header |
| `error` | `MiddlewareStage.ERROR` | Sau khi transport ném lỗi | Làm mới token và thử lại (auth), chuyển đổi lỗi |

Trong cùng một giai đoạn, `priority` thấp hơn sẽ chạy trước (mặc định là `100`). Giai đoạn error chạy các middleware xử lý lỗi của bạn; trên HTTP transport, một middleware phát tín hiệu thử lại xác thực sẽ kích hoạt gửi lại request đúng **một** lần (xem [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Thử lại (retry), bộ nhớ đệm (caching) và ngắt mạch (circuit-breaking) **không phải** là middleware trong gói này — xem [Không phải middleware](#not-middleware).

## Cấu trúc của middleware {#middleware-shape}

Một middleware là một hàm thuần túy: `(ctx, next) => …`. Gọi `await next()` để chạy phần còn lại của chuỗi.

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

Cấu hình riêng cho từng middleware (`MiddlewareConfig`, tất cả đều tùy chọn ngoại trừ `name`):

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

`client.use(middleware, config?, stage?)` đăng ký một middleware và trả về `this` (có thể gọi nối tiếp - chainable). Khả dụng trên `HttpClient` và `WebSocketClient`. `stage` mặc định là `MiddlewareStage.PRE_REQUEST`.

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

Hoặc xây dựng sẵn một pipeline rồi truyền vào. Tùy chọn `middleware` là một **đối tượng đơn lẻ** `IMiddlewareManager` (một thể hiện `MiddlewarePipeline`) — **không phải một mảng**:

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

**`createClient()` / `NetronClient` không có tùy chọn middleware.** API cấp cao `createClient()` / `NetronClient` **không** cung cấp tùy chọn middleware. Để đăng ký middleware, hãy khởi tạo trực tiếp `HttpClient` hoặc `WebSocketClient` và sử dụng `.use(...)` (hoặc tùy chọn pipeline `middleware` ở trên).

## Middleware tích hợp sẵn {#built-in-middleware}

Hầu hết các hàm factory có thể được import từ thư mục gốc của gói (`@omnitron-dev/netron-browser`). Hai helper xử lý **lỗi** xác thực chỉ nằm trên subpath `/middleware` — chúng được ghi chú cụ thể ngay trong mục tương ứng.

### `createAuthMiddleware` {#createauthmiddleware}

Đính kèm auth token vào các request gửi đi trong giai đoạn **pre-request**. `tokenProvider` là bắt buộc; mọi thứ khác đều tùy chọn. Có thể cung cấp một chiến lược `transport` (bearer / cookie / hybrid) cho chế độ cookie T#176; nếu bỏ qua, một bearer transport sẽ được tổng hợp từ các tùy chọn cũ `headerName` / `tokenPrefix`.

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
| `transport` | bearer (tự tổng hợp) | Chiến lược `IClientTokenTransport`; cookie/hybrid đặt `credentials: 'include'` |
| `headerName` | `'Authorization'` | Tùy chọn cũ chỉ dành cho bearer; bị bỏ qua khi có `transport` |
| `tokenPrefix` | `'Bearer '` | Tùy chọn cũ chỉ dành cho bearer; bị bỏ qua khi có `transport` |
| `skipServices` | `[]` | Tên các service cần bỏ qua |
| `skipMethods` | `[]` | Các cặp `service.method` cần bỏ qua |

Các helper cho token provider:

- `SimpleTokenProvider(token | () => string | null)` — bọc một chuỗi tĩnh hoặc một hàm getter.
- `StorageTokenProvider(storage, key)` — đọc từ `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Import từ **subpath `/middleware`** — `@omnitron-dev/netron-browser/middleware`. Hai helper này không được export lại từ thư mục gốc của gói.

Một middleware ở giai đoạn **error** chuyên xử lý các lỗi xác thực: khi gặp mã 401, nó sẽ làm mới token thông qua `AuthenticationClient` và phát tín hiệu thử lại (HTTP transport sẽ gửi lại một lần); các mã 403 và 429 sẽ đi qua các callback tương ứng. Hãy đăng ký nó ở giai đoạn `ERROR`.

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
| `authClient` | — | **Bắt buộc.** `AuthenticationClient` dùng để làm mới token |
| `onSessionExpired` | — | Được gọi khi gặp 401 và việc làm mới thất bại |
| `onAccessDenied` | — | Được gọi khi gặp 403 với `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Được gọi khi gặp 429 với số giây `retryAfter` |
| `maxRetries` | `1` | Số lần làm mới và thử lại tối đa |
| `retryStatusCodes` | `[401]` | Các mã trạng thái kích hoạt làm mới và thử lại |
| `emitEvents` | `true` | Phát sự kiện trên auth client |

Ngoài ra còn có một hàm viết tắt (shorthand):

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

Subpath `/middleware` cũng export các helper phân loại `isAuthError(error)` và `isRateLimitError(error)`, cùng với các hằng số tên sự kiện `AuthErrorEvents` được phát ra khi `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Ghi log cho các request, response và lỗi. Bao bọc cả ba giai đoạn xung quanh `next()`.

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
| `logRequestPayload` | `false` | Bao gồm `ctx.args` — tránh bật trên môi trường production |
| `logResponsePayload` | `false` | Bao gồm `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Danh sách bỏ qua |

Cũng được export: giao diện `Logger`, lớp `ConsoleLogger` và kiểu `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Đo thời lượng cuộc gọi thông qua `performance` API, ghi nhận vào một collector và có thể gắn cờ cho các cuộc gọi chậm.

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
| `collector` | — | `MetricsCollector`; đã cung cấp sẵn `InMemoryMetricsCollector` |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` cho mỗi lần gọi |
| `slowThreshold` | — | Ngưỡng ms cho callback báo cuộc gọi chậm |
| `onSlowRequest` | console.warn | Được gọi khi `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Danh sách bỏ qua |

Cũng được export: các kiểu `MetricsCollector` / `PerformanceMetrics` và `InMemoryMetricsCollector` (từ thư mục gốc của gói). Để quan sát các mục `performance.measure` được phát ra, bạn cũng có thể dùng `createPerformanceObserver(cb)`, hàm này chỉ được export từ subpath `/middleware` (`@omnitron-dev/netron-browser/middleware`), không nằm ở thư mục gốc của gói.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Một middleware ở giai đoạn **error** giúp chuẩn hóa các lỗi bị ném ra thành một cấu trúc `NormalizedError` nhất quán và (tùy chọn) ánh xạ các mã lỗi sang thông báo thân thiện với người dùng.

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
| -------- | -------- | ------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Được gọi với lỗi đã được chuẩn hóa |
| `includeStack` | `true` | Bao gồm `error.stack` |
| `includeContext` | `true` | Bao gồm `service` / `method` |
| `errorMessages` | `{}` | Bảng ánh xạ từ mã lỗi → thông báo |
| `skipServices` / `skipMethods` | `[]` | Danh sách bỏ qua |

Cũng được export: `defaultErrorTransformer`, `CommonErrorMessages`, và các hàm kiểm tra kiểu (type guard) `isRetryableError`, `isClientError`, `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware ở giai đoạn pre-request dành cho xác thực chế độ cookie (T#176). Đọc CSRF cookie và gửi kèm nó trong header `X-CSRF-Token` (double-submit). Không thực hiện hành động nào (no-op) khi chạy ngoài trình duyệt hoặc trước khi cookie được thiết lập.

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
| `cookieName` | `'omni_csrf'` | CSRF cookie cần đọc |
| `headerName` | `'X-CSRF-Token'` | Header dùng để gửi kèm giá trị đó |
| `skipMethods` | `[]` | Các cặp `service.method` đã được server miễn trừ |

Hãy đăng ký middleware này cùng với `createAuthMiddleware` khi sử dụng cookie token transport; chế độ bearer không cần middleware này.

## Middleware tùy chỉnh {#custom-middleware}

Bất kỳ hàm `(ctx, next)` nào đều hoạt động được. Đọc/ghi `ctx.request.headers` trước `next()`; kiểm tra `ctx.response` / `ctx.error` sau khi gọi `next()`.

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

**Bỏ qua transport khi trúng cache** (đặt `skipRemaining` và gán giá trị cho `ctx.response`):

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

**Gắn thẻ lỗi cho Sentry** (đăng ký ở giai đoạn `ERROR`):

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

## Quy tắc thứ tự thực thi {#ordering-rules}

Trong cùng một giai đoạn, `priority` thấp hơn sẽ chạy trước (mặc định là `100`). Các middleware giới hạn theo service và method được gộp chung với middleware toàn cục và toàn bộ tập hợp sẽ được sắp xếp lại theo độ ưu tiên. Một thứ tự điển hình:

| Giai đoạn | Độ ưu tiên | Middleware | Lý do |
| --------- | ---------- | ---------- | ----- |
| pre-request | 10 | Auth | Đính kèm token trước khi qua transport |
| pre-request | 20 | CSRF | Đính kèm CSRF header (chế độ cookie) |
| pre-request | 30 | Timing (start) | Đánh dấu điểm bắt đầu cuộc gọi |
| pre-request | 50 | Tenant / context | Các thuộc tính request khác |
| post-response | 30 | Logging | Ghi log cuối cùng |
| post-response | 50 | Timing (record) | Ghi nhận độ trễ |
| error | 10 | Auth error handler | Làm mới + thử lại khi gặp 401 |
| error | 100 | Error transform | Chuẩn hóa lỗi bị ném ra |
| error | 200 | Sentry | Báo cáo lỗi, sau đó ném lại lỗi |

## Không phải middleware {#not-middleware}

Một số tính năng *trông giống* middleware thực chất được cấu hình ở nơi khác trong gói này — đừng tìm các hàm factory middleware cho chúng.

### Thử lại — một tùy chọn của `HttpClient` {#retry--an-httpclient-option}

Cơ chế thử lại request (retry) **không phải** là middleware. Đây là một tùy chọn tích hợp sẵn của `HttpClient`: đặt `retry: true` và `maxRetries`. Thời gian chờ tăng theo hàm mũ (`2^n × 1000ms`) và chỉ áp dụng cho **HTTP transport**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Xem [Browser client](./browser.md) để biết đầy đủ các tùy chọn của client.

### Ngắt mạch & bộ nhớ đệm — giao diện HTTP fluent {#circuit-breaking--caching--the-fluent-http-interface}

Cơ chế ngắt mạch (circuit-breaking) và bộ nhớ đệm phản hồi (response caching) nằm trong **giao diện HTTP fluent nâng cao** (`HttpRemotePeer` / `FluentInterface`, cùng bề mặt API với `@omnitron-dev/netron-http-core`), không nằm trong pipeline middleware:

- **Bộ nhớ đệm (Caching)** — `HttpCacheManager`, `CacheOptions` (và fluent builder `.cache({ ... })` cho từng cuộc gọi).
- **Ngắt mạch (Circuit breaking)** — `CircuitBreakerOptions`.
- **Thử lại dạng fluent** — `RetryOptions` với trường `attempts` (ví dụ: `.retry({ attempts: 3 })`). Lưu ý rằng trường `attempts` này là tùy chọn thử lại *dạng fluent* — nó không liên quan đến các tùy chọn `retry`/`maxRetries` của `HttpClient` ở trên, và không có middleware thử lại nào.

Các thành phần này được export từ thư mục gốc của gói để phục vụ mục đích sử dụng nâng cao (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Chúng được tài liệu hóa cùng với giao diện fluent, không nằm ở đây.

## Thực hành tốt nhất {#best-practices}

- **Luôn `await next()`.** Gọi kiểu bắn-và-quên (fire-and-forget) sẽ làm hỏng thứ tự thực thi và làm mất response/error.
- **Khởi tạo `ctx.request.headers` trước khi ghi.** Cả hai đều có thể là `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Ném lại lỗi trong error middleware** trừ khi bạn thực sự khôi phục được từ lỗi đó — nuốt lỗi sẽ che giấu các sự cố.
- **Đặt tên cho middleware của bạn.** `config.name` sẽ xuất hiện trong các chỉ số theo từng middleware của pipeline (`getMetrics()`).
- **Không ghi log payload trên môi trường production.** Hãy tắt `logRequestPayload`, hoặc sử dụng `skipServices` / `skipMethods` cho các cuộc gọi chứa dữ liệu nhạy cảm.

## Xem thêm {#see-also}

- [Browser client](./browser.md) — các tùy chọn `HttpClient` bao gồm `retry` / `maxRetries`
- [Xác thực](./auth.md) — `AuthenticationClient`, token transport, chế độ cookie
- [Xử lý lỗi](./errors.md) — các kiểu lỗi và mã lỗi
- [Transport](./transports.md) — những gì mà middleware bao bọc
