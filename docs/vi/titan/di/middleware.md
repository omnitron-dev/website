---
sidebar_position: 7
id: "vi/titan/di/middleware"
slug: "/vi/docs/titan/di/middleware"
title: "Middleware DI"
description: "Bọc trực tiếp quá trình phân giải của container — hỗ trợ thử lại (retry), lưu bộ nhớ đệm (caching), giới hạn tần suất (rate-limit), ngắt mạch (circuit-breaker), ghi log, xác thực dữ liệu và giao dịch (transaction)."
locale: "vi"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# Middleware DI {#di-middleware}

Middleware DI bọc **quá trình phân giải của container**. Nó chạy tại thời điểm
khởi tạo, không phải tại thời điểm gọi phương thức. Hãy sử dụng nó để thêm các
hành vi xuyên suốt (cross-cutting) vào cách các provider được khởi tạo, chứ
không phải vào cách các phương thức của chúng được gọi.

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

> **Middleware DI ≠ Middleware của Netron.** Trang này đề cập đến việc bọc
> quá trình phân giải các provider. Để bọc việc điều phối RPC theo từng lần gọi,
> hãy xem [Middleware của Netron](../netron/middleware.md).

## Interface `Middleware` {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` mang các thông tin sau:

- `token` — token đang được phân giải.
- `scope` — phạm vi (scope) phân giải hiện tại.
- `parent` — quá trình phân giải đã kích hoạt quá trình này (theo dõi độ sâu
  + phát hiện vòng lặp).

`next()` thực hiện phân giải provider; hãy gọi đúng một lần và trả về giá trị
thu được.

## Middleware tích hợp sẵn {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| Middleware                 | Mục đích                                                                    |
| -------------------------- | --------------------------------------------------------------------------- |
| `RetryMiddleware`          | Thử lại quá trình khởi tạo nếu ném ra lỗi                                   |
| `LoggingMiddleware`        | Ghi log mọi quá trình phân giải kèm thời gian thực thi                      |
| `CachingMiddleware`        | Lưu bộ nhớ đệm các instance đã phân giải theo token + context               |
| `RateLimitMiddleware`      | Từ chối các quá trình phân giải vượt quá ngưỡng cho phép                    |
| `ValidationMiddleware`     | Xác thực instance đã phân giải theo một schema                              |
| `TransactionMiddleware`    | Bọc quá trình phân giải trong một transaction (các context có nhận biết DB) |
| `CircuitBreakerMiddleware` | Mở mạch ngắt sau các lần phân giải thất bại liên tiếp                       |

Các middleware này có hai dạng. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware`, và `TransactionMiddleware`
là các **đối tượng middleware được dựng sẵn** (`export const … = createMiddleware(…)`)
— bạn có thể thêm trực tiếp. `CircuitBreakerMiddleware` và
`RateLimitMiddleware` là các **class** mà bạn khởi tạo bằng `new`
(ví dụ: `new RateLimitMiddleware(100, 60000)`).

## Áp dụng middleware {#applying-middleware}

Middleware được thêm từng cái một thông qua `container.addMiddleware()`,
phương thức này trả về chính container đó để hỗ trợ gọi nối chuỗi (chaining):

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

Thứ tự thực thi được quyết định bởi trường `priority` của từng middleware
(độ ưu tiên cao hơn chạy trước); container sẽ sắp xếp ngay khi chèn. Không có
cơ chế sắp xếp theo vị trí mảng — hãy đặt `priority` một cách tường minh khi
thứ tự thực thi quan trọng.

## Tạo middleware tùy chỉnh qua `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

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
và tạo ra một middleware duy nhất kết nối chúng thành chuỗi. Hữu ích khi gom nhóm
các middleware liên quan thành một đơn vị duy nhất, sau đó thêm tổ hợp đó chỉ
bằng một lần gọi `addMiddleware()`.

`MiddlewarePipeline` là class điều khiển quá trình thực thi; container tự động
tạo một instance bên trong, nhưng bạn cũng có thể tự khởi tạo nếu cần kiểm thử
middleware một cách độc lập.

## Thực thi có điều kiện {#conditional-execution}

Middleware có thể bỏ qua thực thi trên từng quá trình phân giải thông qua `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Khi `condition(ctx)` trả về false, middleware sẽ được bỏ qua cho quá trình
phân giải đó và `next()` sẽ chạy trực tiếp.

## Middleware theo từng token {#per-token-middleware}

Một số bộ middleware hỗ trợ áp dụng theo từng token. Hãy kiểm tra
middleware tích hợp cụ thể xem nó có chấp nhận bộ lọc `tokens` hay không, cũng
như kiểm tra định nghĩa provider xem có trường `middleware:` hay không. Giao
diện chính xác có thể khác nhau và được ghi tài liệu trong mã nguồn của từng
middleware.

## Khi nào nên viết middleware DI {#when-to-write-di-middleware}

Việc viết middleware DI tùy chỉnh khá *hiếm*. Các middleware tích hợp sẵn đã
bao phủ hầu hết các trường hợp. Chỉ nên tự viết khi bạn cần:

- **Thu thập telemetry đặc thù của dự án** — gửi dữ liệu tới một backend đo
  lường mà các middleware tích hợp sẵn chưa hỗ trợ.
- **Xác thực xuyên suốt** — đảm bảo mọi provider được phân giải đều khớp với
  một schema.
- **Gắn công cụ truy vết (tracing instrumentation)** — đính kèm một span vào
  mọi quá trình phân giải.
- **Middleware chỉ dùng cho kiểm thử** — ghi lại đồ thị phân giải để phục vụ
  cho các assertion trong bài test.

Phần lớn mã nguồn ứng dụng hoàn toàn không cần đến middleware DI.

## Các anti-pattern {#anti-patterns}

- **Đưa logic nghiệp vụ vào middleware DI.** Nó chạy tại thời điểm khởi tạo,
  không phải trên từng lần gọi. Các xử lý ở mức gọi phương thức thuộc về
  middleware của Netron.
- **Tạo side effect trong middleware.** Middleware chỉ nên quan sát và trang
  trí (decorate), không nên làm biến đổi ứng dụng. Một middleware mà đăng ký
  thêm các provider khác là một dấu hiệu thiết kế xấu (code smell).
- **Công việc bất đồng bộ lẽ ra nên nằm trong `onStart`.** Các thiết lập nặng
  thuộc về các lifecycle hook nơi framework có thể sắp xếp trình tự thực thi.
