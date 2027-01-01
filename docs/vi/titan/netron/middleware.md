---
sidebar_position: 3
id: "vi/titan/netron/middleware"
slug: "/vi/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Bọc theo từng lời gọi cho các mối quan tâm xuyên suốt."
locale: "vi"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a079a8ed4c3b3a72"
---

# Middleware RPC {#rpc-middleware}

RPC middleware bọc các lời gọi Netron qua HTTP. Nó chạy ở phía máy chủ, xung quanh quá trình điều phối (dispatch). Hãy dùng nó cho các mối quan tâm xuyên suốt được áp dụng đồng nhất — kiểm tra xác thực, giới hạn tần suất (rate limiting), theo dõi phân tán (tracing), ghi log, thu thập chỉ số (metrics).

Middleware là **một tính năng của tầng truyền tải HTTP (HTTP-transport)**. Pipeline nằm trong `netron/transport/http/middleware/`, và bề mặt thực tế là lớp `MiddlewarePipeline` (`MiddlewarePipeline` trong `netron/transport/http/middleware/pipeline.ts`) — không có interface `INetronMiddleware` và không có phương thức `netron.use()`. Các tầng truyền tải kết nối bền vững (WebSocket / TCP / Unix) **không** khởi tạo pipeline này. Chúng gọi cùng một hàm ủy quyền thực thi (invocation authorization) tại thời điểm điều phối gói tin mà middleware xác thực HTTP sử dụng: các ACL đã đăng ký, yêu cầu phương thức được khai báo và tùy chọn từ chối mặc định (default-deny). Lớp bọc lời gọi (invocation wrapper) sẽ nhận ngữ cảnh thẩm quyền (authority context) tương ứng. Vì vậy, các mẫu trên trang này được áp dụng khi bạn phục vụ qua HTTP. (Kiểu *ngữ cảnh* độc lập với tầng truyền tải được dùng bên dưới, `NetronMiddlewareContext`, được định nghĩa một lần trong `NetronMiddlewareContext` tại `netron/transport/http/middleware/types.ts` và được tái sử dụng bởi phần mở rộng dành riêng cho HTTP.)

> Đừng nhầm lẫn với **DI middleware**, vốn dùng để bọc quá trình phân giải container. Xem [DI Middleware](../di/middleware.md) để hiểu sự khác biệt.

## Hàm middleware {#the-middleware-function}

Middleware là một hàm thuần túy, không phải một lớp có phương thức `handle()`:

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
- `serviceName` / `methodName` — dịch vụ và phương thức đang được gọi.
- `input` — dữ liệu đầu vào của lời gọi; `result` — giá trị trả về (được thiết lập xung quanh `next()`).
- `error` — được thiết lập nếu quá trình điều phối ném ra lỗi.
- `metadata` — một `Map<string, unknown>` cho dữ liệu theo từng lời gọi; ngữ cảnh xác thực và header ủy quyền nằm ở đây (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — tùy chọn `AbortSignal` và thời hạn thực thi cục bộ `performance.now()` được chia sẻ với `getCurrentInvocationContext()`.
- `skipRemaining` — đặt thành `true` để ngắt mạch (short-circuit) phần còn lại của giai đoạn.

Kiểu `HttpMiddlewareContext` dành riêng cho HTTP mở rộng ngữ cảnh này với `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` gọi middleware tiếp theo (hoặc quá trình điều phối). Nó trả về `Promise<void>` — không có kết quả nào được trả về trực tiếp; thay vào đó hãy đọc/ghi thông qua `ctx.result`.

## Đăng ký middleware {#registering-middleware}

Middleware được đăng ký trên `MiddlewarePipeline` của máy chủ HTTP (`httpServer.globalPipeline`), không phải trên `Netron`. Pipeline cung cấp:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Mỗi lần đăng ký nhận một `MiddlewareConfig` tùy chọn (`{ name, priority?, condition?, onError?, services?, methods? }`) và một `MiddlewareStage`. Trong thực tế, máy chủ HTTP tự động gắn các thành phần mặc định của nó (request-id, trích xuất token, `NetronAuthMiddleware`); mã khởi tạo ứng dụng (bootstrap) sẽ thêm các middleware tùy chỉnh tại nơi nó khởi tạo tầng truyền tải.

## Các giai đoạn và thứ tự thực thi {#stages-and-order}

Pipeline chạy theo năm **giai đoạn** (`MiddlewareStage`), và trong mỗi giai đoạn, các middleware được sắp xếp theo `priority` (giá trị nhỏ hơn chạy trước, mặc định là `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — sớm nhất; máy chủ HTTP đăng ký request-id và trích xuất token tại đây.
- **`PRE_INVOKE`** — trước khi phương thức chạy; xác thực/phân quyền (`NetronAuthMiddleware`), giới hạn tần suất (rate limiting), kiểm tra hợp lệ dữ liệu thuộc về giai đoạn này.
- **`POST_INVOKE` / `POST_PROCESS`** — sau khi điều phối; định hình phản hồi, nén dữ liệu, ghi log.
- **`ERROR`** — chạy khi một giai đoạn ném ra lỗi.

Hãy đặt các bước kiểm tra ít tốn kém trước các bước tốn kém (ví dụ tra cứu giới hạn tần suất trước khi phân tích cú pháp nặng) bằng cách gán cho chúng `priority` thấp hơn.

## Một middleware tùy chỉnh — đo thời gian {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan cũng cung cấp sẵn các factory middleware trên `NetronBuiltinMiddleware` và `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Namespace | Các helper middleware dựng sẵn |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (cùng các bí danh `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Chính sách theo từng phương thức qua decorator {#per-method-policy-via-decorators}

Các decorator phương thức (`@Auth`, `@RateLimit`, `@Cache`) từ `@omnitron-dev/titan/decorators` **không** phải là các lớp middleware — chúng gắn `reflect-metadata` lên phương thức (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (và `@Public({ auth })`)** ĐƯỢC thực thi tự động bởi middleware xác thực HTTP của Netron và bởi luồng điều phối nội tuyến (inline dispatch) trên WebSocket / TCP / Unix.
- **`@RateLimit` và `@Cache` từ `@omnitron-dev/titan/decorators`** chỉ gắn metadata trong phiên bản `v0.4.45` — bộ điều phối Netron **không** tự động thực thi chúng. Để giới hạn tần suất theo từng phương thức, hãy dùng `@RateLimit` từ [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) hoặc `BuiltInPolicies.rateLimit` bên trong `@Auth({ policies })`; để thiết lập ngân sách yêu cầu trên toàn listener, hãy cấu hình `TransportRequestLimiter` / `options.rateLimit` trên máy chủ truyền tải.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

Chính sách phân quyền cũng có thể được biểu diễn trực tiếp ngay trên `@Public` (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Giới hạn phạm vi middleware cho các phương thức cụ thể {#scoping-middleware-to-specific-methods}

Không có decorator `@Skip`. Để giới hạn (hoặc loại trừ) middleware, hãy dùng các bộ lọc đăng ký trên `MiddlewareConfig` — `services` / `methods` (danh sách chuỗi hoặc `RegExp`) và `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Middleware xác thực tích hợp sẵn (`createAuthMiddleware` / `NetronAuthMiddleware`) cũng chấp nhận các tùy chọn `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), và bất kỳ middleware nào cũng có thể đặt `ctx.skipRemaining` để ngắt mạch phần còn lại của giai đoạn đó (được pipeline tôn trọng tại `ctx.skipRemaining` trong `MiddlewarePipeline`).

## Sửa đổi yêu cầu {#modifying-the-request}

Middleware có thể thay đổi `ctx.input` trước khi gọi `next()` — ví dụ, chuẩn hóa đầu vào hoặc chèn thêm dữ liệu dẫn xuất:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Hãy thay đổi có chừng mực. Kiểm tra hợp lệ theo từng phương thức phù hợp hơn cho các quy tắc nội dung; middleware chỉ nên xử lý các phép biến đổi xuyên suốt (chuẩn hóa, cắt khoảng trắng, chuyển đổi sang dạng chuẩn).

## Sửa đổi phản hồi {#modifying-the-response}

`next()` chạy quá trình điều phối và điền giá trị vào `ctx.result`; hãy biến đổi nó sau đó:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Hữu ích cho việc bọc phong bì phản hồi (response envelope), đóng dấu phiên bản, ẩn thông tin nhạy cảm (redaction).

## Chặn bắt lỗi {#error-interception}

Lỗi điều phối xuất hiện dưới dạng ngoại lệ được ném ra từ `next()` (và cũng được gán vào `ctx.error`). Mẫu phổ biến:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Tránh nuốt lỗi. Các lỗi bị middleware che giấu sẽ trở thành lỗi âm thầm; phía client nhận được một phản hồi thành công nhưng không có kết quả thực sự.

## Các anti-pattern {#anti-patterns}

- **Gọi `next()` nhiều hơn một lần.** Kết quả là không xác định. Một số middleware trong chuỗi sẽ chạy hai lần; client có thể nhận được hai phản hồi hoặc một phản hồi bị lỗi định dạng.
- **Bỏ qua `next()` dựa trên một điều kiện.** Nếu bạn bỏ qua việc gọi phương thức, bạn bắt buộc phải tạo ra giá trị trả về. Bỏ qua là mẫu đúng đắn cho middleware bộ nhớ đệm (trả về giá trị từ cache); đối với các lớp bảo vệ (guard), hãy ném ra lỗi thay thế.
- **Tác vụ bất đồng bộ chạy lâu.** Mỗi middleware đều kéo dài tổng thời gian của lời gọi. Hãy giữ middleware chạy nhanh hoặc thực thi bất đồng bộ sau khi `next()` trả về (ví dụ ghi log bất đồng bộ).
- **Chia sẻ trạng thái giữa các middleware qua biến toàn cục.** Hãy dùng `ctx.metadata` — nó tồn tại theo từng lời gọi và được cô lập hoàn toàn.
