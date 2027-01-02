---
sidebar_position: 3
id: "vi/titan/netron/middleware"
slug: "/vi/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Bao bọc theo từng lời gọi cho các mối quan tâm xuyên suốt."
locale: "vi"
canonicalId: "titan/netron/middleware"
canonicalSha256: "26a1d039a205535d"
---

# Middleware RPC {#rpc-middleware}

Middleware RPC bao bọc các lời gọi Netron qua HTTP. Nó chạy ở phía máy chủ, xung quanh quá trình điều phối (dispatch). Hãy dùng nó cho các mối quan tâm xuyên suốt được áp dụng đồng nhất — kiểm tra xác thực, giới hạn tốc độ (rate limiting), truy vết (tracing), ghi nhật ký (logging), số liệu (metrics).

Middleware là **một tính năng của giao vận HTTP**. Pipeline nằm trong
`netron/transport/http/middleware/`, và bề mặt API thực tế là lớp
`MiddlewarePipeline` (`MiddlewarePipeline` trong `netron/transport/http/middleware/pipeline.ts`) — không có
interface `INetronMiddleware` và cũng không có phương thức `netron.use()`. Các
giao vận duy trì kết nối (WebSocket / TCP / Unix) **không** khởi tạo
pipeline này. Chúng gọi cùng một hàm phân quyền lời gọi tại bước điều phối
gói tin mà middleware xác thực HTTP sử dụng: các ACL đã đăng ký, yêu cầu
phương thức được khai báo và tùy chọn từ chối mặc định. Lớp bọc lời gọi sẽ nhận
ngữ cảnh thẩm quyền kết quả. Vì vậy, các mẫu thiết kế trên trang này áp dụng khi bạn phục vụ
qua HTTP. (Kiểu *ngữ cảnh* độc lập với giao vận được dùng bên dưới,
`NetronMiddlewareContext`, được định nghĩa một lần tại
`NetronMiddlewareContext` trong `netron/transport/http/middleware/types.ts` và được tái sử dụng bởi phần mở rộng riêng cho HTTP.)

> Đừng nhầm lẫn với **DI middleware**, vốn bao bọc quá trình phân giải
> container. Xem [DI Middleware](../di/middleware.md) để hiểu sự
> khác biệt.

## Hàm middleware {#the-middleware-function}

Một middleware là một hàm thuần túy, không phải là một lớp có phương thức `handle()`:

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx` (`NetronMiddlewareContext`) mang theo:

- `peer` — `LocalPeer | RemotePeer` đang xử lý lời gọi.
- `serviceName` / `methodName` — dịch vụ / phương thức đang được gọi.
- `input` — dữ liệu đầu vào của lời gọi; `result` — giá trị trả về (được gán xung quanh `next()`).
- `error` — được gán nếu quá trình điều phối ném ra lỗi.
- `metadata` — một `Map<string, unknown>` cho dữ liệu theo từng lời gọi; ngữ cảnh
  xác thực và header phân quyền nằm ở đây
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — `AbortSignal` tùy chọn và hạn chót (deadline) lời gọi
  `performance.now()` cục bộ được chia sẻ với `getCurrentInvocationContext()`.
- `skipRemaining` — đặt thành `true` để ngắt mạch (short-circuit) phần còn lại của giai đoạn.

Kiểu riêng cho HTTP `HttpMiddlewareContext` mở rộng kiểu này với `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` chỉ gọi middleware tiếp theo trong **cùng một giai đoạn** —
`HttpServer` thực thi `PRE_PROCESS`, `PRE_INVOKE`, bước điều phối phương thức,
`POST_INVOKE`, `POST_PROCESS`, và `ERROR` như các lượt chạy pipeline tách biệt, vì vậy
`next()` không bao giờ bao bọc bước điều phối phương thức. Nó trả về `Promise<void>` (đối với
payload phản hồi HTTP, `HttpServer` tuần tự hóa `(ctx as { output?: unknown }).output`,
chứ không phải `ctx.result`).

## Đăng ký middleware {#registering-middleware}

Middleware được đăng ký trên `MiddlewarePipeline` của máy chủ HTTP
(`httpServer.globalPipeline`), không phải trên `Netron`. Pipeline cung cấp:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Mỗi lượt đăng ký nhận một `MiddlewareConfig` tùy chọn
(`{ name, priority?, condition?, onError?, services?, methods? }`) và
một `MiddlewareStage`. Trong thực tế, máy chủ HTTP tự gắn các thành phần
mặc định của nó (request-id, trích xuất token, `NetronAuthMiddleware`);
mã khởi tạo ứng dụng (bootstrap) sẽ thêm các middleware tùy chỉnh tại nơi nó khởi tạo
giao vận.

## Các giai đoạn và thứ tự thực thi {#stages-and-order}

Pipeline chạy qua năm **giai đoạn** (`MiddlewareStage`), và trong một
giai đoạn, các middleware được sắp xếp theo `priority` (giá trị nhỏ hơn chạy trước, mặc định
là `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — sớm nhất; máy chủ HTTP đăng ký request-id
  và trích xuất token tại đây.
- **`PRE_INVOKE`** — trước khi phương thức chạy; xác thực/phân quyền
  (`NetronAuthMiddleware`), giới hạn tốc độ, kiểm tra hợp lệ (validation) thuộc về giai đoạn này.
- **`POST_INVOKE` / `POST_PROCESS`** — sau khi điều phối; định hình
  phản hồi, nén, ghi nhật ký.
- **`ERROR`** — chạy khi một giai đoạn ném ra lỗi.

Hãy đặt các bước kiểm tra nhẹ trước các bước tốn kém (ví dụ tra cứu giới hạn tốc độ trước một
bước phân tích cú pháp nặng) bằng cách gán cho chúng giá trị `priority` thấp hơn.

## Middleware tùy chỉnh — đo thời gian {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

Titan cũng cung cấp sẵn các factory tạo middleware trên `NetronBuiltinMiddleware`
và `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Namespace | Trình trợ giúp middleware dựng sẵn |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (cùng các bí danh `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Chính sách theo từng phương thức thông qua decorator {#per-method-policy-via-decorators}

Các decorator phương thức (`@Auth`, `@RateLimit`, `@Cache`) từ
`@omnitron-dev/titan/decorators` **không** phải là các lớp middleware — chúng gắn
`reflect-metadata` lên phương thức (`METHOD_AUTH`, `METHOD_RATE_LIMIT`,
`METHOD_CACHE`).

- **`@Auth` (và `@Public({ auth })`)** ĐƯỢC thực thi tự động bởi middleware
  xác thực HTTP của Netron và bởi luồng điều phối nội tuyến trên WebSocket / TCP / Unix.
- **`@RateLimit` và `@Cache` từ `@omnitron-dev/titan/decorators`** chỉ
  gắn metadata trong `v0.4.51` — bộ điều phối Netron **không**
  tự động thực thi chúng. Để giới hạn tốc độ theo từng phương thức, hãy dùng `@RateLimit`
  từ [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) hoặc
  `BuiltInPolicies.rateLimit` bên trong `@Auth({ policies })`; để thiết lập ngân sách
  yêu cầu trên toàn bộ listener, hãy cấu hình `TransportRequestLimiter` / `options.rateLimit` trên
  máy chủ giao vận.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Chính sách phân quyền cũng có thể được biểu diễn trực tiếp trên chính `@Public`
(`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Giới hạn phạm vi middleware cho các phương thức cụ thể {#scoping-middleware-to-specific-methods}

Không có decorator `@Skip`. Để giới hạn (hoặc loại trừ) middleware, hãy sử dụng
các bộ lọc đăng ký trên `MiddlewareConfig` — `services` /
`methods` (danh sách chuỗi hoặc `RegExp`) và `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Middleware xác thực tích hợp sẵn (`createAuthMiddleware` /
`NetronAuthMiddleware`) cũng chấp nhận các tùy chọn
`skipServices` / `skipMethods` (`AuthMiddlewareOptions`), và bất kỳ
middleware nào cũng có thể đặt `ctx.skipRemaining` để ngắt mạch phần còn lại của
giai đoạn đó (được pipeline tuân thủ tại `ctx.skipRemaining` trong `MiddlewarePipeline`).

## Chỉnh sửa yêu cầu {#modifying-the-request}

Trong `v0.4.51`, `HttpServer.invokeMethod` kiểm tra hợp lệ `message.input` sau
`PRE_PROCESS` và `PRE_INVOKE`, ghi đè `ctx.input`, và truyền payload đã được xác thực
tới hàm xử lý dịch vụ — vì vậy việc thay đổi trực tiếp `ctx.input` trong middleware sẽ
**không** truyền tới phương thức dịch vụ. Để truyền dữ liệu dẫn xuất theo từng yêu cầu xuống
các bước sau của pipeline, hãy gắn nó vào `ctx.metadata`; để chuẩn hóa hoặc cắt gọn (trim) các đối số RPC,
hãy áp dụng schema Zod `.transform(...)` trên contract hoặc chuẩn hóa bên trong
hàm xử lý:

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## Chỉnh sửa phản hồi {#modifying-the-response}

Đăng ký middleware định hình phản hồi trong `MiddlewareStage.POST_INVOKE` (hoặc
`POST_PROCESS`). `HttpServer` tuần tự hóa `(ctx as { output?: unknown }).output`
vào phản hồi HTTP (chứ không phải `ctx.result`):

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

Hữu ích cho việc đóng gói phản hồi (response envelope), gắn dấu phiên bản, hoặc che giấu dữ liệu nhạy cảm.

## Chặn và xử lý lỗi {#error-interception}

Bởi vì `PRE_INVOKE` hoàn tất trước khi điều phối, `try { await next(); } catch`
trong `PRE_INVOKE` sẽ không bắt được ngoại lệ do hàm xử lý ném ra. Thay vào đó, `HttpServer` gán
`TitanError` bắt được vào `ctx.error` và chạy `MiddlewareStage.ERROR` để
ghi nhật ký, thu thập số liệu và cảnh báo (phản hồi HTTP vẫn được định dạng từ
`TitanError` gốc đã bắt, nên trong `v0.4.51`, `MiddlewareStage.ERROR` đóng vai trò quan sát lỗi chứ
không ánh xạ lại nội dung phản hồi):

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## Các mẫu phản tác dụng (Anti-patterns) {#anti-patterns}

- **Gọi `next()` nhiều hơn một lần.** Kết quả là không xác định.
  Một số middleware trong chuỗi sẽ chạy hai lần; client có thể nhận được
  hai phản hồi hoặc một phản hồi bị sai định dạng.
- **Bỏ qua `next()` dựa trên một điều kiện.** Nếu bạn bỏ qua
  phương thức, bạn phải tạo ra một giá trị trả về. Bỏ qua là mẫu
  phù hợp cho middleware lưu đệm (caching) (trả về giá trị từ bộ nhớ đệm); đối với
  các bộ bảo vệ (guard), hãy ném ra lỗi thay vì bỏ qua.
- **Tác vụ bất đồng bộ chạy lâu.** Mọi middleware đều kéo dài thời lượng
  của lời gọi. Hãy giữ middleware chạy nhanh hoặc thực thi bất đồng bộ sau khi
  `next()` trả về (ví dụ: ghi nhật ký bất đồng bộ).
- **Chia sẻ trạng thái giữa các middleware thông qua biến toàn cục.** Hãy dùng
  `ctx.metadata` — nó riêng biệt theo từng lời gọi và được cô lập.
