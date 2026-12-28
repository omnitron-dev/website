---
sidebar_position: 3
id: "vi/titan/netron/middleware"
slug: "/vi/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Bọc theo từng lời gọi để xử lý các mối quan tâm xuyên suốt."
locale: "vi"
canonicalId: "titan/netron/middleware"
canonicalSha256: "dcd77b3bb2a25a96"
---

# Middleware RPC {#rpc-middleware}

Middleware RPC bọc các lời gọi Netron qua HTTP. Nó chạy ở phía máy chủ, xung quanh quá trình điều phối (dispatch). Hãy dùng nó cho các mối quan tâm xuyên suốt áp dụng đồng nhất — kiểm tra xác thực, giới hạn tốc độ (rate limiting), truy vết (tracing), ghi log, và thu thập chỉ số (metrics).

Middleware là **một tính năng của tầng truyền tải HTTP**. Pipeline nằm trong `netron/transport/http/middleware/`, và bề mặt thực tế là lớp `MiddlewarePipeline` (`MiddlewarePipeline` trong `netron/transport/http/middleware/pipeline.ts`) — không có interface `INetronMiddleware` và cũng không có phương thức `netron.use()`. Các tầng truyền tải bền vững (WebSocket / TCP / Unix) **không** khởi tạo pipeline này. Tại bước điều phối gói tin, chúng gọi cùng hàm ủy quyền lời gọi mà middleware xác thực HTTP sử dụng: các ACL đã đăng ký, yêu cầu khai báo trên phương thức và tùy chọn mặc định từ chối (default-deny). Trình bọc lời gọi sẽ nhận ngữ cảnh thẩm quyền (authority context) kết quả. Vì vậy, các mẫu trong trang này áp dụng khi bạn phục vụ qua HTTP. (Kiểu *context* độc lập với tầng truyền tải được dùng bên dưới, `NetronMiddlewareContext`, được định nghĩa một lần tại `NetronMiddlewareContext` trong `netron/transport/http/middleware/types.ts` và được tái sử dụng bởi phần mở rộng dành riêng cho HTTP.)

> Đừng nhầm lẫn với **DI middleware**, vốn bọc quá trình phân giải container. Xem [Middleware DI](../di/middleware.md) để biết sự khác biệt.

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
- `serviceName` / `methodName` — dịch vụ / phương thức đang được gọi.
- `input` — đầu vào của lời gọi; `result` — giá trị trả về (được thiết lập xung quanh `next()`).
- `error` — được thiết lập nếu quá trình điều phối ném ra lỗi.
- `metadata` — một `Map<string, unknown>` cho dữ liệu theo từng lời gọi; ngữ cảnh xác thực và header authorization nằm tại đây (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — đặt thành `true` để ngắt mạch (short-circuit) phần còn lại của giai đoạn.

`HttpMiddlewareContext` dành riêng cho HTTP mở rộng kiểu này với `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` gọi middleware tiếp theo (hoặc quá trình điều phối). Nó trả về `Promise<void>` — không có kết quả nào để trả về trực tiếp; thay vào đó hãy đọc/ghi `ctx.result`.

## Đăng ký middleware {#registering-middleware}

Middleware được đăng ký trên `MiddlewarePipeline` của máy chủ HTTP, không phải trên `Netron`. Pipeline cung cấp:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Mỗi lần đăng ký nhận một `MiddlewareConfig` tùy chọn (`{ name, priority?, condition?, onError?, services?, methods? }`) và một `MiddlewareStage`. Trong thực tế, máy chủ HTTP tự gắn các thành phần mặc định của nó (request-id, trích xuất token, `NetronAuthMiddleware`); mã khởi tạo ứng dụng sẽ thêm middleware tùy chỉnh tại nơi khởi tạo tầng truyền tải.

## Các giai đoạn và thứ tự thực thi {#stages-and-order}

Pipeline chạy qua năm **giai đoạn** (`MiddlewareStage`), và trong mỗi giai đoạn, middleware được sắp xếp theo `priority` (giá trị nhỏ hơn chạy trước, mặc định là `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — sớm nhất; máy chủ HTTP đăng ký request-id và trích xuất token tại đây.
- **`PRE_INVOKE`** — trước khi phương thức chạy; xác thực/ủy quyền (`NetronAuthMiddleware`), giới hạn tốc độ, và kiểm tra hợp lệ dữ liệu thuộc về giai đoạn này.
- **`POST_INVOKE` / `POST_PROCESS`** — sau khi điều phối; định hình phản hồi, nén dữ liệu, ghi log.
- **`ERROR`** — chạy khi một giai đoạn ném ra lỗi.

Hãy đặt các bước kiểm tra nhẹ hơn trước các bước tốn kém (ví dụ tra cứu giới hạn tốc độ trước khi phân tích cú pháp nặng) bằng cách gán cho chúng giá trị `priority` nhỏ hơn.

## Một middleware tùy chỉnh — đo thời gian {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan cũng cung cấp sẵn các factory middleware trên `NetronBuiltinMiddleware` và `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Không gian tên | Các hàm hỗ trợ middleware dựng sẵn |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware` |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Chính sách theo từng phương thức qua decorator {#per-method-policy-via-decorators}

Các decorator phương thức (`@Auth`, `@RateLimit`, `@Cache`) **không phải** là các lớp middleware — chúng gắn `reflect-metadata` lên phương thức (decorator `Auth` trong `decorators/core.ts`, `:805`, `:822`, lưu trữ `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`). Middleware xác thực (và trên WS/TCP là luồng điều phối nội tuyến) đọc metadata đó và thực thi:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

Chính sách tương tự có thể được diễn đạt nội tuyến ngay trên `@Public` (`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`); các decorator tách biệt chỉ giúp phân tách các mối quan tâm rõ ràng hơn về mặt trực quan.

Dù theo cách nào, việc thực thi vẫn diễn ra *bên trong* bước xác thực/giới hạn tốc độ của pipeline (hoặc nội tuyến trên WS/TCP) — không có thực thể middleware riêng cho từng phương thức. Bước toàn cục đảm nhiệm phần xử lý nặng (xác thực token, phân giải người dùng); metadata của decorator cung cấp chính sách cụ thể.

## Giới hạn phạm vi middleware cho các phương thức cụ thể {#scoping-middleware-to-specific-methods}

Không có decorator `@Skip`. Để giới hạn (hoặc loại trừ) middleware, hãy dùng các bộ lọc đăng ký trên `MiddlewareConfig` — `services` / `methods` (danh sách chuỗi hoặc `RegExp`) và `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

Middleware xác thực tích hợp sẵn (`createAuthMiddleware` / `NetronAuthMiddleware`) cũng chấp nhận các tùy chọn `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), và bất kỳ middleware nào cũng có thể đặt `ctx.skipRemaining` để ngắt mạch phần còn lại của giai đoạn hiện tại (được pipeline tôn trọng tại `ctx.skipRemaining` trong `MiddlewarePipeline`).

## Sửa đổi yêu cầu {#modifying-the-request}

Middleware có thể biến đổi `ctx.input` trước khi gọi `next()` — ví dụ: chuẩn hóa đầu vào hoặc chèn dữ liệu suy xuất:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Hãy hạn chế biến đổi dữ liệu. Kiểm tra hợp lệ theo từng phương thức phù hợp hơn cho các quy tắc nội dung; middleware chỉ nên xử lý các phép biến đổi xuyên suốt (chuẩn hóa, cắt khoảng trắng, chuyển về dạng chuẩn).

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

Hữu ích cho việc bọc phản hồi (response envelope), đóng dấu phiên bản, hoặc ẩn dữ liệu nhạy cảm (redaction).

## Chặn bắt lỗi {#error-interception}

Lỗi trong quá trình điều phối sẽ xuất hiện dưới dạng ngoại lệ được ném ra từ `next()` (và cũng được gán vào `ctx.error`). Mẫu phổ biến:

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

Tránh nuốt lỗi. Những lỗi bị middleware che giấu sẽ trở thành lỗi âm thầm; phía client sẽ nhận được phản hồi thành công nhưng không có kết quả thực sự.

## Các mẫu cần tránh {#anti-patterns}

- **Gọi `next()` nhiều hơn một lần.** Kết quả là không xác định. Một số middleware trong chuỗi sẽ chạy hai lần; client có thể nhận hai phản hồi hoặc một phản hồi bị lỗi định dạng.
- **Bỏ qua `next()` dựa trên một điều kiện.** Nếu bạn đi tắt qua phương thức, bạn bắt buộc phải tạo ra giá trị trả về. Bỏ qua `next()` là mẫu đúng cho middleware bộ nhớ đệm (trả về giá trị từ cache); còn đối với guard bảo vệ, hãy ném ra lỗi thay thế.
- **Tác vụ bất đồng bộ chạy lâu.** Mọi middleware đều kéo dài thời gian của lời gọi. Hãy giữ middleware chạy nhanh hoặc thực hiện bất đồng bộ sau khi `next()` trả về (ví dụ ghi log bất đồng bộ).
- **Chia sẻ trạng thái giữa các middleware qua biến toàn cục.** Hãy dùng `ctx.metadata` — nó tách biệt và riêng biệt cho từng lời gọi.
