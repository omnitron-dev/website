---
sidebar_position: 7
id: "vi/titan/di/middleware"
slug: "/vi/docs/titan/di/middleware"
title: "Middleware trong DI"
description: "Bao bọc chính quá trình phân giải của container — thử lại, lưu bộ nhớ đệm, giới hạn tốc độ, ngắt mạch, ghi log, kiểm tra tính hợp lệ và giao dịch."
locale: "vi"
canonicalId: "titan/di/middleware"
canonicalSha256: "2c2b58316a4fa4aa"
---

# Middleware trong DI {#di-middleware}

Middleware DI bao bọc **quá trình phân giải của container**. Nó chạy vào thời điểm khởi tạo, không phải thời điểm gọi phương thức. Hãy dùng nó để bổ sung các hành vi xuyên suốt (cross-cutting) cho cách các provider được khởi tạo, chứ không phải cho cách các phương thức của chúng được gọi.

```typescript
import {
  type Middleware,
  type MiddlewareFunction,
  type MiddlewareNext,
  type MiddlewareResult,
  createMiddleware,
  composeMiddleware,
  MiddlewarePipeline,
  // Built-ins
  RetryMiddleware,
  LoggingMiddleware,
  CachingMiddleware,
  RateLimitMiddleware,
  ValidationMiddleware,
  TransactionMiddleware,
  CircuitBreakerMiddleware,
} from '@omnitron-dev/titan/nexus';
```

> **Middleware DI ≠ Middleware Netron.** Trang này trình bày việc bao bọc
> quá trình phân giải các provider. Để bao bọc việc điều phối RPC theo từng lần gọi,
> hãy xem [Middleware Netron](../netron/middleware.md).

## Giao diện `Middleware` {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` chứa:

- `token` — token đang được phân giải.
- `scope` — phạm vi phân giải hiện tại.
- `parent` — lần phân giải đã kích hoạt lần phân giải này (theo dõi độ sâu và
  vòng lặp).

`next()` thực hiện phân giải provider; hãy gọi đúng một lần và trả về giá trị
nhận được.

## Các middleware tích hợp sẵn {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| Middleware                 | Mục đích                                                  |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | Thử lại quá trình khởi tạo nếu phát sinh ngoại lệ         |
| `LoggingMiddleware`        | Ghi log mọi lần phân giải kèm thời gian thực thi (sử dụng `createNullLogger()` — im lặng trừ khi được thay thế bằng middleware ghi log tùy chỉnh) |
| `CachingMiddleware`        | Lưu bộ nhớ đệm các instance đã phân giải theo tên token khi có một `Map` được gắn vào `(container as any).__middlewareCache` (nếu không thì không làm gì) |
| `RateLimitMiddleware`      | Từ chối các lần phân giải vượt quá ngưỡng cho phép (**bất đồng bộ** — yêu cầu `resolveAsync()`) |
| `ValidationMiddleware`     | Kiểm tra tính hợp lệ của instance đã phân giải theo một schema |
| `TransactionMiddleware`    | Bao bọc quá trình phân giải trong một giao dịch (các ngữ cảnh nhận biết cơ sở dữ liệu) |
| `CircuitBreakerMiddleware` | Mở mạch sau các lần phân giải thất bại liên tiếp          |

Các middleware này có hai dạng. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware`, và `TransactionMiddleware`
là các **đối tượng middleware dựng sẵn** (`export const … = createMiddleware(…)`)
— bạn có thể thêm chúng trực tiếp. `CircuitBreakerMiddleware` và
`RateLimitMiddleware` là các **lớp** bạn khởi tạo bằng `new`
(ví dụ: `new RateLimitMiddleware(100, 60000)`).

## Áp dụng middleware {#applying-middleware}

Middleware được thêm từng cái một thông qua `container.addMiddleware()`,
phương thức này trả về chính container để hỗ trợ gọi nối tiếp:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
// Note: RateLimitMiddleware is async — once added, resolve tokens with
// `await container.resolveAsync(token)` (sync `container.resolve()` throws
// `Middleware async/sync mismatch`).
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

> **Middleware đồng bộ và bất đồng bộ:** Bất kỳ middleware nào có hàm `execute`
> trả về `Promise` (bao gồm `RateLimitMiddleware` và mọi middleware tùy chỉnh
> dạng `async`) chỉ có thể chạy với `await container.resolveAsync(token)`. Gọi
> `container.resolve(token)` đồng bộ khi đang đăng ký middleware bất đồng bộ sẽ
> ném lỗi `TitanError('Middleware async/sync mismatch: ...')`. Hãy viết hàm
> `execute` đồng bộ khi phía gọi sử dụng `container.resolve()`.

Thứ tự thực thi được quyết định bởi trường `priority` của từng middleware
(độ ưu tiên cao hơn chạy trước); container sẽ sắp xếp ngay khi chèn. Không
có cơ chế sắp xếp theo vị trí mảng — hãy thiết lập `priority` một cách tường
minh khi thứ tự thực thi quan trọng.

## Tạo middleware tùy chỉnh qua `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

// Async middleware — invoke resolutions via `await container.resolveAsync(...)`
const InstrumentationMiddleware = createMiddleware({
  name:    'instrumentation',
  execute: async (ctx, next) => {
    const t0 = performance.now();
    try {
      const instance = await next();
      // `ctx.token` is a ServiceIdentifier: a class, a string, a symbol or a
      // Token. Only two of those have `.name`, so use the exported helper.
      metrics.histogram('di.resolve.ms', { token: getTokenName(ctx.token) })
        .observe(performance.now() - t0);
      return instance;
    } catch (e) {
      metrics.counter('di.resolve.errors', { token: getTokenName(ctx.token) }).inc();
      throw e;
    }
  },
});

container.addMiddleware(InstrumentationMiddleware);
```

## Kết hợp middleware {#composing-middleware}

`composeMiddleware(...middlewares)` nhận các middleware dưới dạng tham số
rest và tạo ra một middleware duy nhất kết chuỗi chúng lại. Rất hữu ích để
nhóm các middleware liên quan thành một đơn vị duy nhất, sau đó thêm tổ hợp
này chỉ bằng một lần gọi `addMiddleware()`.

`MiddlewarePipeline` là lớp điều phối quá trình thực thi; container tự động
tạo một instance bên trong, nhưng bạn có thể tự khởi tạo một instance nếu
cần kiểm thử middleware một cách độc lập.

## Thực thi có điều kiện {#conditional-execution}

Middleware có thể bỏ qua trên từng lần phân giải thông qua `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Khi `condition(ctx)` trả về `false`, middleware sẽ bị bỏ qua đối với lần
phân giải đó và `next()` sẽ chạy trực tiếp.

## Middleware theo từng token {#per-token-middleware}

Nexus không có bộ lọc `tokens` tích hợp sẵn trên các hàm tạo của middleware
lẫn trường `middleware:` trên định nghĩa provider. Hãy giới hạn phạm vi của
middleware cho các token cụ thể bằng cách sử dụng `condition: (ctx) => ctx.token === MY_TOKEN`
(hoặc `condition: (ctx) => TARGET_TOKENS.has(ctx.token)`) như minh họa ở trên.

## Khi nào nên viết middleware DI {#when-to-write-di-middleware}

Việc tự viết middleware DI tùy chỉnh khá *hiếm*. Các middleware tích hợp sẵn
đã bao phủ hầu hết các trường hợp. Chỉ nên tự viết khi bạn cần:

- **Telemetry đặc thù cho dự án** — gửi dữ liệu tới một backend số liệu
  mà các middleware tích hợp sẵn không biết.
- **Kiểm tra tính hợp lệ xuyên suốt** — khẳng định mọi provider được phân giải
  đều khớp với một schema.
- **Gắn đo lường truy vết** — đính kèm một span vào mỗi lần phân giải.
- **Middleware chỉ dùng cho kiểm thử** — ghi lại đồ thị phân giải để phục vụ
  các câu lệnh kiểm chứng trong test.

Hầu hết mã nguồn ứng dụng hoàn toàn không cần đến middleware DI.

## Các mẫu phản thiết kế (Anti-patterns) {#anti-patterns}

- **Đặt logic nghiệp vụ vào middleware DI.** Nó chạy vào thời điểm khởi tạo
  chứ không phải trên từng lần gọi. Các xử lý ở mức lời gọi phương thức thuộc
  về middleware Netron.
- **Tạo tác dụng phụ trong middleware.** Middleware chỉ nên quan sát và bổ trợ,
  không nên làm biến đổi trạng thái ứng dụng. Một middleware lại đi đăng ký thêm
  các provider là dấu hiệu thiết kế kém.
- **Công việc bất đồng bộ lẽ ra phải đặt trong `onStart`.** Các bước thiết lập
  nặng thuộc về các lifecycle hook nơi framework có thể sắp xếp tuần tự chúng.
