---
sidebar_position: 7
id: "vi/titan/di/middleware"
slug: "/vi/docs/titan/di/middleware"
title: "Middleware DI"
description: "Bao bọc chính quá trình phân giải của container — thử lại, lưu bộ nhớ đệm, giới hạn tốc độ, ngắt mạch, ghi nhật ký, xác thực, giao dịch."
locale: "vi"
canonicalId: "titan/di/middleware"
canonicalSha256: "8e3aeea84facba20"
---

# Middleware DI {#di-middleware}

Middleware DI bao bọc **quá trình phân giải của container**. Nó chạy tại thời điểm
khởi tạo, không phải tại thời điểm gọi hàm. Hãy dùng nó để bổ sung các hành vi
xuyên suốt cho cách các provider được khởi tạo, chứ không phải cho
cách các phương thức của chúng được gọi.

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

`context` mang theo các thông tin:

- `token` — token đang được phân giải.
- `scope` — phạm vi phân giải hiện tại.
- `parent` — quá trình phân giải đã kích hoạt quá trình này (để theo dõi độ sâu và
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
| `RetryMiddleware`          | Thử lại việc khởi tạo nếu nó ném ra lỗi                   |
| `LoggingMiddleware`        | Ghi nhật ký mọi lần phân giải kèm thời gian thực thi (dùng `createNullLogger()` — im lặng trừ khi được thay bằng middleware ghi nhật ký tùy chỉnh) |
| `CachingMiddleware`        | Lưu đệm các instance đã phân giải theo tên token khi có một `Map` được gắn vào `(container as any).__middlewareCache` (nếu không thì không làm gì) |
| `RateLimitMiddleware`      | Từ chối các lần phân giải vượt quá ngưỡng (**bất đồng bộ** — yêu cầu `resolveAsync()`) |
| `ValidationMiddleware`     | Xác thực instance đã phân giải theo một schema            |
| `TransactionMiddleware`    | Bao bọc quá trình phân giải trong một giao dịch (các ngữ cảnh nhận biết CSDL) |
| `CircuitBreakerMiddleware` | Mở cầu dao ngắt mạch sau các lần phân giải thất bại liên tiếp |

Các middleware này có hai dạng. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` và `TransactionMiddleware`
là các **đối tượng middleware dựng sẵn** (`export const … = createMiddleware(…)`)
— hãy thêm chúng trực tiếp. `CircuitBreakerMiddleware` và
`RateLimitMiddleware` là các **lớp** mà bạn khởi tạo bằng `new`
(ví dụ: `new RateLimitMiddleware(100, 60000)`).

## Áp dụng middleware {#applying-middleware}

Middleware được thêm từng cái một thông qua `container.addMiddleware()`,
phương thức này trả về chính container để có thể gọi nối tiếp:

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

> **Middleware đồng bộ vs bất đồng bộ:** Bất kỳ middleware nào có hàm `execute` trả về
> một `Promise` (bao gồm `RateLimitMiddleware` và mọi middleware tùy chỉnh dạng `async`)
> chỉ có thể chạy dưới `await container.resolveAsync(token)`. Việc gọi
> hàm đồng bộ `container.resolve(token)` khi có middleware bất đồng bộ được đăng ký
> sẽ ném ra `TitanError('Middleware async/sync mismatch: ...')`. Hãy viết
> các hàm `execute` đồng bộ khi phía gọi sử dụng `container.resolve()`.

Thứ tự thực thi được quyết định bởi trường `priority` của mỗi middleware
(độ ưu tiên cao hơn chạy trước); container sẽ sắp xếp ngay khi chèn vào. Không
có cơ chế sắp xếp theo vị trí mảng — hãy đặt `priority` một cách tường minh khi thứ tự
thực thi là quan trọng.

## Middleware tùy chỉnh qua `createMiddleware` {#custom-middleware-via-createmiddleware}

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

`composeMiddleware(...middlewares)` nhận các middleware dưới dạng tham số rest
và tạo ra một middleware duy nhất kết nối chúng thành chuỗi. Hữu ích khi muốn nhóm
các middleware liên quan thành một đơn vị duy nhất, sau đó thêm tổ hợp đó bằng một
lần gọi `addMiddleware()`. Lưu ý rằng `composeMiddleware` luôn trả về một
middleware **`async`** — một khi đã thêm vào container, phía gọi phải phân giải
các token thông qua `await container.resolveAsync(token)` (hàm đồng bộ
`container.resolve()` sẽ ném lỗi `Middleware async/sync mismatch`).

`MiddlewarePipeline` là lớp điều khiển quá trình thực thi;
container tự tạo một instance ở bên trong, nhưng bạn cũng có thể tự khởi tạo một instance
nếu cần kiểm thử middleware một cách độc lập.

## Thực thi có điều kiện {#conditional-execution}

Middleware có thể bỏ qua trên từng lần phân giải thông qua `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Khi `condition(ctx)` trả về false, middleware sẽ được bỏ qua cho lần phân giải đó
và `next()` sẽ chạy trực tiếp.

## Middleware theo từng token {#per-token-middleware}

Nexus không có bộ lọc `tokens` tích hợp sẵn trên các hàm khởi tạo middleware cũng như
không có trường `middleware:` trên các định nghĩa provider. Hãy giới hạn phạm vi của một middleware
cho các token cụ thể bằng cách dùng `condition: (ctx) => ctx.token === MY_TOKEN` (hoặc
`condition: (ctx) => TARGET_TOKENS.has(ctx.token)`) như minh họa ở trên.

## Khi nào nên viết middleware DI {#when-to-write-di-middleware}

Việc tự viết middleware DI khá *hiếm gặp*. Các middleware tích hợp sẵn đã bao phủ hầu hết trường hợp.
Chỉ viết middleware riêng khi bạn cần:

- **Thu thập telemetry đặc thù của dự án** — gửi dữ liệu tới một backend metrics mà
  các middleware tích hợp sẵn không hỗ trợ.
- **Xác thực xuyên suốt** — khẳng định rằng mọi provider được phân giải
  đều khớp với một schema.
- **Tích hợp tracing** — gắn một span vào mọi lần phân giải.
- **Middleware chỉ dùng cho kiểm thử** — ghi lại đồ thị phân giải để phục vụ
  cho câu lệnh kiểm tra trong test.

Hầu hết mã nguồn ứng dụng không cần tới middleware DI.

## Các mẫu phản thiết kế (Anti-patterns) {#anti-patterns}

- **Đặt logic nghiệp vụ vào middleware DI.** Nó chạy tại
  thời điểm khởi tạo, không phải theo từng lần gọi. Các vấn đề liên quan đến lời gọi phương thức thuộc về
  middleware Netron.
- **Gây tác dụng phụ trong middleware.** Middleware chỉ nên quan sát và
  trang trí, không làm thay đổi trạng thái ứng dụng. Một middleware mà
  đăng ký thêm các provider khác là một dấu hiệu thiết kế xấu.
- **Công việc bất đồng bộ đáng lẽ nên đặt trong `onStart`.** Việc thiết lập nặng nề thuộc về
  các hook vòng đời nơi framework có thể sắp xếp trình tự thực hiện.
