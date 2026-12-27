---
sidebar_position: 3
id: "vi/titan/netron/middleware"
slug: "/vi/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Bao bọc theo từng lời gọi cho các mối quan tâm xuyên suốt."
locale: "vi"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# Middleware RPC {#rpc-middleware}

Middleware RPC bao bọc các lời gọi Netron qua HTTP. Nó chạy ở phía máy chủ,
xung quanh quá trình điều phối (dispatch). Hãy dùng nó cho các mối quan tâm xuyên suốt áp dụng
đồng nhất — kiểm tra xác thực, giới hạn tốc độ (rate limiting), truy vết (tracing), ghi log, và thu thập metrics.

Middleware là **một tính năng của giao thức truyền tải HTTP**. Pipeline nằm trong
`netron/transport/http/middleware/`, và bề mặt thực tế là lớp
`MiddlewarePipeline` (`MiddlewarePipeline` trong `netron/transport/http/middleware/pipeline.ts`) — không có
interface `INetronMiddleware` và không có phương thức `netron.use()`. Các giao thức truyền tải
kết nối liên tục (WebSocket / TCP / Unix) **không** khởi tạo
pipeline này. Chúng gọi cùng một hàm phân quyền thực thi tại thời điểm điều phối gói tin
mà middleware xác thực HTTP sử dụng: các ACL đã đăng ký, yêu cầu phương thức
được khai báo và tùy chọn từ chối mặc định (default-deny). Lớp bọc thực thi nhận
ngữ cảnh thẩm quyền (authority context) kết quả. Vì vậy, các mẫu trên trang này áp dụng khi bạn phục vụ
qua HTTP. (Kiểu *ngữ cảnh* độc lập với giao thức truyền tải được dùng bên dưới,
`NetronMiddlewareContext`, được định nghĩa một lần tại
`NetronMiddlewareContext` trong `netron/transport/http/middleware/types.ts` và được tái sử dụng bởi phần mở rộng dành riêng cho HTTP.)

> Đừng nhầm lẫn với **middleware DI**, vốn bao bọc quá trình phân giải
> container. Xem [Middleware DI](../di/middleware.md) để biết
> sự khác biệt.

## Hàm middleware {#the-middleware-function}

Một middleware là một hàm thuần túy, không phải một lớp có phương thức `handle()`:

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
- `input` — dữ liệu đầu vào của lời gọi; `result` — giá trị trả về (được gán xung quanh `next()`).
- `error` — được gán nếu quá trình điều phối ném ra lỗi.
- `metadata` — một `Map<string, unknown>` cho dữ liệu theo từng lời gọi; ngữ cảnh
  xác thực và header ủy quyền nằm ở đây
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — đặt thành `true` để ngắt mạch (short-circuit) phần còn lại của giai đoạn.

`HttpMiddlewareContext` dành riêng cho HTTP mở rộng kiểu này với `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` gọi middleware tiếp theo (hoặc bước điều phối). Nó trả về
`Promise<void>` — không có giá trị trả về trực tiếp; thay vào đó hãy đọc/ghi `ctx.result`.

## Đăng ký middleware {#registering-middleware}

Middleware được đăng ký trên `MiddlewarePipeline` của máy chủ HTTP,
không phải trên `Netron`. Pipeline cung cấp các phương thức sau:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Mỗi lần đăng ký nhận một `MiddlewareConfig` tùy chọn
(`{ name, priority?, condition?, onError?, services?, methods? }`) và
một `MiddlewareStage`. Trong thực tế, máy chủ HTTP tự gắn các thành phần
mặc định của nó (request-id, trích xuất token, `NetronAuthMiddleware`);
mã khởi động ứng dụng (bootstrap) sẽ thêm các middleware tùy chỉnh tại nơi khởi tạo giao thức truyền tải.

## Các giai đoạn và thứ tự {#stages-and-order}

Pipeline chạy theo năm **giai đoạn** (`MiddlewareStage`), và trong cùng một
giai đoạn, các middleware được sắp xếp theo `priority` (giá trị nhỏ hơn chạy trước, mặc định
`100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — sớm nhất; máy chủ HTTP đăng ký request-id
  và bước trích xuất token tại đây.
- **`PRE_INVOKE`** — trước khi phương thức chạy; xác thực/phân quyền
  (`NetronAuthMiddleware`), giới hạn tốc độ, và kiểm tra hợp lệ dữ liệu thuộc về giai đoạn này.
- **`POST_INVOKE` / `POST_PROCESS`** — sau khi điều phối; định dạng
  phản hồi, nén dữ liệu, ghi log.
- **`ERROR`** — chạy khi một giai đoạn ném ra lỗi.

Hãy đặt các bước kiểm tra ít tốn kém trước các bước nặng (ví dụ: tra cứu rate-limit trước một
bước phân tích cú pháp nặng) bằng cách gán cho chúng giá trị `priority` nhỏ hơn.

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

Titan cũng cung cấp sẵn các factory dựng sẵn trên `NetronBuiltinMiddleware`
(metrics, ghi log, circuit-breaker, thử lại, bộ nhớ đệm, …) và
`HttpBuiltinMiddleware` (CORS, nén dữ liệu, phân tích body, header bảo mật).

## Chính sách theo từng phương thức qua decorator {#per-method-policy-via-decorators}

Các decorator phương thức (`@Auth`, `@RateLimit`, `@Cache`) **không phải**
là các lớp middleware — chúng gắn `reflect-metadata` lên phương thức
(decorator `Auth` trong `decorators/core.ts`, `:805`, `:822`, lưu trữ `METHOD_AUTH` /
`METHOD_RATE_LIMIT` / `METHOD_CACHE`). Middleware xác thực (và trên
WS/TCP, luồng điều phối nội tuyến) sẽ đọc metadata đó và thực thi nó:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

Chính sách tương tự có thể được khai báo trực tiếp trên chính `@Public`
(`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`);
các decorator riêng lẻ chỉ giúp tách biệt các mối quan tâm một cách trực quan hơn.

Dù bằng cách nào, việc thực thi vẫn diễn ra *bên trong* bước xác thực/giới hạn tốc độ của
pipeline (hoặc nội tuyến trên WS/TCP) — không có thực thể middleware riêng biệt cho từng
phương thức. Bước toàn cục đảm nhận phần việc nặng (xác thực
token, phân giải người dùng); metadata từ decorator cung cấp chính sách cụ thể.

## Giới hạn phạm vi middleware cho các phương thức cụ thể {#scoping-middleware-to-specific-methods}

Không có decorator `@Skip`. Để giới hạn (hoặc loại trừ) middleware, hãy dùng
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
giai đoạn hiện tại (được pipeline tôn trọng tại `ctx.skipRemaining` trong `MiddlewarePipeline`).

## Chỉnh sửa yêu cầu {#modifying-the-request}

Middleware có thể thay đổi `ctx.input` trước khi gọi `next()` — chẳng hạn
như chuẩn hóa dữ liệu đầu vào hoặc chèn thêm dữ liệu suy xuất:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Hãy hạn chế việc biến đổi dữ liệu. Kiểm tra hợp lệ theo từng phương thức phù hợp hơn cho
các quy tắc nội dung; middleware chỉ nên xử lý các phép biến đổi xuyên suốt
(chuẩn hóa, cắt khoảng trắng, chuyển đổi về dạng chuẩn).

## Chỉnh sửa phản hồi {#modifying-the-response}

`next()` thực hiện điều phối và điền giá trị vào `ctx.result`; hãy biến đổi nó sau đó:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Hữu ích cho việc bọc phản hồi (response envelope), gắn phiên bản, hoặc ẩn dữ liệu nhạy cảm.

## Chặn và xử lý lỗi {#error-interception}

Lỗi trong quá trình điều phối xuất hiện dưới dạng ngoại lệ ném ra từ `next()` (và cũng được gán vào
`ctx.error`). Mẫu phổ biến:

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Tránh nuốt lỗi (swallowing). Những lỗi bị middleware triệt tiêu sẽ trở thành lỗi
âm thầm; phía client nhận được phản hồi thành công nhưng không có kết quả thực sự.

## Các anti-pattern cần tránh {#anti-patterns}

- **Gọi `next()` nhiều hơn một lần.** Kết quả sẽ không xác định.
  Một số middleware trong chuỗi sẽ chạy hai lần; client có thể nhận được
  hai phản hồi hoặc một phản hồi bị lỗi định dạng.
- **Bỏ qua `next()` dựa trên một điều kiện.** Nếu bạn bỏ qua
  phương thức, bạn bắt buộc phải tạo ra giá trị trả về. Bỏ qua là mẫu
  đúng cho middleware bộ nhớ đệm (trả về giá trị từ cache); đối với
  bộ bảo vệ (guard), hãy ném ra lỗi thay thế.
- **Tác vụ bất đồng bộ chạy lâu.** Mỗi middleware đều kéo dài thời gian
  của lời gọi. Hãy giữ middleware chạy nhanh hoặc thực thi bất đồng bộ sau khi
  `next()` trả về (ví dụ: ghi log bất đồng bộ).
- **Chia sẻ trạng thái giữa các middleware qua biến toàn cục.** Hãy dùng
  `ctx.metadata` — nó tách biệt theo từng lời gọi.
