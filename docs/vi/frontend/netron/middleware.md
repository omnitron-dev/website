---
sidebar_position: 5
id: "vi/frontend/netron/middleware"
slug: "/vi/docs/frontend/netron/middleware"
title: "Cơ chế Middleware"
description: "Pipeline middleware ba giai đoạn, các middleware tích hợp sẵn và middleware tùy chỉnh."
locale: "vi"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "3e036e78e9d56e14"
---

# Cơ chế Middleware {#middleware}

Pipeline middleware chạy bao quanh mọi lời gọi RPC — xử lý xác thực, ghi log, đo thời gian, chuyển đổi lỗi, CSRF và các hook tùy chỉnh. Có ba giai đoạn, được sắp xếp theo độ ưu tiên trong từng giai đoạn.

Middleware trong `@omnitron-dev/netron-browser` là **các hàm factory trả về một `MiddlewareFunction`** — không có lớp (class) middleware nào. Bạn đăng ký chúng trên `HttpClient` hoặc `WebSocketClient` (không phải trên `NetronClient` — xem [Đăng ký middleware](#registering-middleware)).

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

| Giai đoạn | Hằng số | Thời điểm chạy | Công dụng điển hình |
| --------- | ------- | -------------- | ------------------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Trước khi gọi transport | Đính kèm header xác thực, đính kèm token CSRF, bắt đầu đo thời gian |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Sau khi gọi transport thành công | Ghi log/đo lường phản hồi, đọc header phản hồi |
| `error` | `MiddlewareStage.ERROR` | Sau khi transport ném lỗi | Làm mới token và thử lại (xác thực), chuyển đổi lỗi |

Trong cùng một giai đoạn, `priority` thấp hơn sẽ chạy trước (mặc định là `100`). Giai đoạn error chạy các middleware xử lý lỗi của bạn; trên HTTP transport, một middleware phát tín hiệu thử lại xác thực sẽ kích hoạt đúng **một** lần gửi lại yêu cầu (xem [`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Thử lại (retry), bộ nhớ đệm (caching) và ngắt mạch (circuit-breaking) **không** phải là middleware trong gói này — xem [Không phải middleware](#not-middleware).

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

`client.use(middleware, config?, stage?)` đăng ký một middleware và trả về `this` (có thể gọi nối chuỗi). Khả dụng trên `HttpClient` và `WebSocketClient`. `stage` mặc định là `MiddlewareStage.PRE_REQUEST`.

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

Hoặc xây dựng sẵn một pipeline và truyền vào. Tùy chọn `middleware` là một **đối tượng `IMiddlewareManager` duy nhất** (một thực thể `MiddlewarePipeline`) — **không phải một mảng**:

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

Hầu hết các hàm factory có thể được import từ gốc gói (`@omnitron-dev/netron-browser`). Hai hàm trợ giúp xử lý **lỗi** xác thực chỉ nằm ở đường dẫn con `/middleware` — chúng được ghi chú trực tiếp bên dưới.

### `createAuthMiddleware` {#createauthmiddleware}

Đính kèm token xác thực vào các yêu cầu gửi đi ở giai đoạn **pre-request**. `tokenProvider` là bắt buộc; mọi thứ khác đều là tùy chọn. Bạn có thể truyền một chiến lược `transport` (bearer / cookie / hybrid) cho chế độ cookie T#176; nếu bỏ qua, một bearer transport sẽ được tổng hợp từ các tùy chọn kế thừa `headerName` / `tokenPrefix`.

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
| `headerName` | `'Authorization'` | Chỉ dành cho bearer kiểu cũ; bị bỏ qua khi đã truyền `transport` |
| `tokenPrefix` | `'Bearer '` | Chỉ dành cho bearer kiểu cũ; bị bỏ qua khi đã truyền `transport` |
| `skipServices` | `[]` | Tên các service cần bỏ qua |
| `skipMethods` | `[]` | Các cặp `service.method` cần bỏ qua |

Các hàm trợ giúp cung cấp token:

- `SimpleTokenProvider(token | () => string | null)` — bọc một chuỗi tĩnh hoặc hàm getter.
- `StorageTokenProvider(storage, key)` — đọc từ `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Import từ **đường dẫn con `/middleware`** — `@omnitron-dev/netron-browser/middleware`. Hai hàm trợ giúp này không được re-export từ gốc gói.

Một middleware ở giai đoạn **error** xử lý các lỗi xác thực: với mã 401, nó làm mới token thông qua `AuthenticationClient` và phát tín hiệu thử lại (HTTP transport sẽ gửi lại một lần); mã 403 và 429 được thông báo qua các callback. Hãy đăng ký nó ở giai đoạn `ERROR`.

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
| `authClient` | — | **Bắt buộc.** `AuthenticationClient` được dùng để làm mới token |
| `onSessionExpired` | — | Được gọi khi gặp 401 và quá trình làm mới thất bại |
| `onAccessDenied` | — | Được gọi khi gặp 403 với `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Được gọi khi gặp 429 với số giây `retryAfter` |
| `maxRetries` | `1` | Số lần làm mới và thử lại tối đa |
| `retryStatusCodes` | `[401]` | Các mã trạng thái kích hoạt làm mới và thử lại |
| `emitEvents` | `true` | Phát các sự kiện trên auth client |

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

### `createLoggingMiddleware` {#createloggingmiddleware}

Ghi log yêu cầu, phản hồi và lỗi. Bọc cả ba giai đoạn xung quanh `next()`.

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

Cũng được export: interface `Logger`, lớp `ConsoleLogger` và kiểu `LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Đo thời lượng lời gọi thông qua `performance` API, ghi nhận vào bộ thu thập (collector) và có thể gắn cờ cho các lời gọi chậm.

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
| `slowThreshold` | — | Ngưỡng tính bằng ms cho callback lời gọi chậm |
| `onSlowRequest` | console.warn | Được gọi khi `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Danh sách bỏ qua |

Cũng được export: các kiểu `MetricsCollector` / `PerformanceMetrics` và `InMemoryMetricsCollector` (từ gốc gói). Để quan sát các mục `performance.measure` được phát ra, còn có `createPerformanceObserver(cb)`, chỉ được export từ đường dẫn con `/middleware` (`@omnitron-dev/netron-browser/middleware`), không có ở gốc gói.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Một middleware ở giai đoạn **error** chuẩn hóa các lỗi bị ném ra thành cấu trúc `NormalizedError` nhất quán và (tùy chọn) ánh xạ các mã lỗi sang thông báo thân thiện với người dùng.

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
| `onError` | — | Được gọi với lỗi đã chuẩn hóa |
| `includeStack` | `true` | Bao gồm `error.stack` |
| `includeContext` | `true` | Bao gồm `service` / `method` |
| `errorMessages` | `{}` | Bản đồ ánh xạ mã lỗi → thông báo |
| `skipServices` / `skipMethods` | `[]` | Danh sách bỏ qua |

Cũng được export: `defaultErrorTransformer`, `CommonErrorMessages` và các hàm kiểm tra kiểu `isRetryableError`, `isClientError`, `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware tiền yêu cầu (pre-request) cho xác thực chế độ cookie (T#176). Đọc cookie CSRF và gửi lại nó trong header `X-CSRF-Token` (kỹ thuật double-submit). Không thực hiện gì bên ngoài trình duyệt hoặc trước khi cookie được thiết lập.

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
| `headerName` | `'X-CSRF-Token'` | Header dùng để gửi lại giá trị cookie |
| `skipMethods` | `[]` | Các cặp `service.method` được máy chủ miễn trừ |

Đăng ký middleware này cùng với `createAuthMiddleware` khi sử dụng token transport chế độ cookie; chế độ bearer không cần đến nó.

## Middleware tùy chỉnh {#custom-middleware}

Bất kỳ hàm `(ctx, next)` nào đều hoạt động. Đọc/ghi `ctx.request.headers` trước `next()`; kiểm tra `ctx.response` / `ctx.error` sau đó.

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

Trong một giai đoạn, `priority` thấp hơn sẽ chạy trước (mặc định là `100`). Các middleware có phạm vi theo service và theo method được gộp với middleware toàn cục và toàn bộ tập hợp sẽ được sắp xếp lại theo độ ưu tiên. Một thứ tự điển hình:

| Giai đoạn | Độ ưu tiên | Middleware | Lý do |
| --------- | ---------- | ---------- | ----- |
| pre-request | 10 | Auth | Đính kèm token trước khi qua transport |
| pre-request | 20 | CSRF | Đính kèm header CSRF (chế độ cookie) |
| pre-request | 30 | Timing (bắt đầu) | Bao trọn thời gian lời gọi |
| pre-request | 50 | Tenant / ngữ cảnh | Các thuộc tính yêu cầu khác |
| post-response | 30 | Logging | Ghi log cuối cùng |
| post-response | 50 | Timing (ghi nhận) | Ghi nhận độ trễ |
| error | 10 | Trình xử lý lỗi Auth | Làm mới + thử lại khi gặp 401 |
| error | 100 | Error transform | Chuẩn hóa lỗi bị ném ra |
| error | 200 | Sentry | Báo cáo lỗi, sau đó ném lại |

## Không phải middleware {#not-middleware}

Một số tính năng *có vẻ* giống middleware thực chất được cấu hình ở nơi khác trong gói này — đừng tìm kiếm các hàm factory middleware cho chúng.

### Retry — một tùy chọn của `HttpClient` {#retry--an-httpclient-option}

Thử lại yêu cầu (retry) **không** phải là middleware. Đó là một tùy chọn tích hợp sẵn của `HttpClient`: đặt `retry: true` và `maxRetries`. Thời gian chờ giữa các lần thử lại tăng theo hàm mũ (`2^n × 1000ms`) và chỉ áp dụng cho **HTTP transport**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

Xem [Trình khách trình duyệt](./browser.md) để biết đầy đủ các tùy chọn của client.

### Circuit-breaking & caching — giao diện HTTP fluent {#circuit-breaking--caching--the-fluent-http-interface}

Ngắt mạch (circuit-breaking) và bộ nhớ đệm phản hồi (response caching) nằm trong **giao diện HTTP fluent nâng cao** (`HttpRemotePeer` / `FluentInterface`, cùng bề mặt API với `@omnitron-dev/netron-http-core`), chứ không nằm trong pipeline middleware:

- **Caching** — `HttpCacheManager`, `CacheOptions` (và bộ dựng fluent theo từng lời gọi `.cache({ ... })`).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Fluent retry** — `RetryOptions` với trường `attempts` (ví dụ: `.retry({ attempts: 3 })`). Lưu ý trường `attempts` này là tùy chọn thử lại của giao diện *fluent* — nó không liên quan đến các tùy chọn `retry`/`maxRetries` của `HttpClient` ở trên, và không có middleware thử lại nào.

Các thành phần này được export từ gốc gói cho mục đích sử dụng nâng cao (`HttpCacheManager`, `RetryManager`, `FluentInterface`, `CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Chúng được tài liệu hóa cùng với giao diện fluent, không phải ở đây.

## Thực hành tốt nhất {#best-practices}

- **Luôn gọi `await next()`.** Gọi kiểu fire-and-forget sẽ phá vỡ thứ tự thực thi và làm mất phản hồi/lỗi.
- **Khởi tạo `ctx.request.headers` trước khi ghi.** Cả hai có thể đang là `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Ném lại lỗi trong error middleware** trừ khi bạn thực sự khôi phục được — việc nuốt lỗi sẽ che giấu các sự cố.
- **Đặt tên cho middleware của bạn.** `config.name` hiển thị trong các số liệu đo lường theo từng middleware của pipeline (`getMetrics()`).
- **Không ghi log payload trên môi trường production.** Hãy tắt `logRequestPayload`, hoặc sử dụng `skipServices` / `skipMethods` cho các lời gọi nhạy cảm.

## Xem thêm {#see-also}

- [Trình khách trình duyệt](./browser.md) — các tùy chọn của `HttpClient` bao gồm `retry` / `maxRetries`
- [Xác thực](./auth.md) — `AuthenticationClient`, các token transport, chế độ cookie
- [Xử lý lỗi](./errors.md) — các loại lỗi và mã lỗi
- [Tầng truyền tải](./transports.md) — những gì middleware bọc bên ngoài
