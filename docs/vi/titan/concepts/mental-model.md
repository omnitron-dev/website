---
sidebar_position: 3
id: "vi/titan/concepts/mental-model"
slug: "/vi/docs/titan/concepts/mental-model"
title: "Mô hình tư duy"
description: "Hiểu một ứng dụng Titan đang chạy từ ba góc nhìn — hợp đồng truyền tải Netron, nội bộ dịch vụ DI và vòng đời module."
locale: "vi"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "b5bc956ca8a9eacc"
---

# Mô hình tư duy {#mental-model}

Bức tranh toàn cảnh về một ứng dụng Titan đang chạy, nhìn từ ba góc độ:

## Góc nhìn 1 — Từ bên ngoài tiến trình {#viewpoint-1--from-outside-the-process}

Một dịch vụ Titan, khi nhìn từ phía mạng, là **tập hợp các phương thức có tên
đằng sau một định danh có phiên bản**. Định danh đó là `name@semver`, các
phương thức là bất kỳ hàm nào được đánh dấu `@Public`, và định dạng truyền tải
là Netron — bạn có thể tự chọn giao thức vận chuyển.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Một client không quan tâm DI container nào đã khởi tạo dịch vụ,
module nào đã khai báo nó, hay giai đoạn vòng đời nào đang chạy. Điều nó quan tâm
là hợp đồng truyền tải (wire contract). **Hợp đồng truyền tải chính là interface
TypeScript.**

## Góc nhìn 2 — Từ bên trong một phương thức dịch vụ {#viewpoint-2--from-inside-a-service-method}

Bên trong phần thân phương thức, dịch vụ của bạn chỉ là một class TypeScript thông thường:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

Những gì *không* nhìn thấy từ phần thân phương thức — nhưng thực sự tồn tại:

- Container đã khởi tạo đối tượng này đúng một lần (phạm vi mặc định:
  Singleton) và tái sử dụng nó cho mọi lời gọi.
- `this.logger` đến từ `LoggerModule` (và có thể gắn phạm vi thông qua
  `logger.child({ service: 'orders' })` hoặc `@Logger('orders')`).
- Vì `@Contract(OrdersContract)` nằm phía trên `@Service`, Netron sẽ xác thực
  tham số `id` theo `IdSchema` *trước khi* phần thân phương thức chạy (ném ra
  `TitanError` `400 INVALID_ARGUMENT` nếu không khớp; đối với xác thực `@Validate` hoặc `output`
  với `422 ValidationError`, hãy bọc bằng `ValidationMiddleware`).
- Nếu bạn cài đặt `@omnitron-dev/titan/tracing` trong middleware tiếp nhận
  (`extractTraceparent` + `withTrace`), `currentTrace()` sẽ tiếp tục được gắn kết xuyên suốt
  phạm vi bất đồng bộ (lưu ý rằng Netron không tự động lan truyền header `traceparent` trong
  `v0.4.51` — hãy truyền các header đầu ra một cách tường minh qua `formatTraceparent`).
- Hành vi truyền lỗi qua mạng phụ thuộc vào giao thức vận chuyển:
  - Một `TitanError` (bao gồm các lớp con như `NetronError`, `HttpError`,
    `ValidationError`) được giữ nguyên vẹn với `code`, `httpStatus`, `message`,
    và `details` trên mọi giao thức vận chuyển.
  - Một `Error` / `TypeError` thông thường được ném qua **HTTP** sẽ đi qua
    `toTitanError` và được trả về dưới dạng `500 INTERNAL_ERROR`. Trên các **giao thức vận chuyển
    nhị phân** (WebSocket, TCP, Unix), bộ tuần tự hóa msgpack mã hóa các lớp con
    `Error` chuẩn thông qua ext `126`, giữ nguyên danh tính lớp và
    thông điệp trong khi mặc định loại bỏ stack trace (xem
    [Tuần tự hóa](../netron/serialization.md)).

  Điều này rất quan trọng đối với những gì bạn đưa vào thông điệp lỗi: trên các giao thức vận chuyển nhị phân, **thông điệp
  được truyền đi nguyên văn**, vì vậy `throw new Error(\`bad password for ${user}\`)`
  sẽ gửi nguyên chuỗi đó tới phía gọi. Hãy ném `TitanError` với một thông điệp có chủ đích
  dành cho client đối với các lỗi dự kiến, và ghi log riêng các chi tiết nhạy cảm.

Bạn viết phương thức như thể những cơ chế này không tồn tại. Framework sẽ tự động
kết nối chúng vào.

## Góc nhìn 3 — Từ góc độ vòng đời {#viewpoint-3--from-the-lifecycles-perspective}

Máy trạng thái vòng đời nhìn nhận ứng dụng như **một tập hợp các provider được sắp xếp
theo thứ tự topo**:

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Framework đảm bảo:

- `onInit` của một provider chỉ được gọi sau khi `onInit` của mọi dependency
  đã hoàn tất.
- Các provider được dọn dẹp (`onDestroy` / `dispose` / `@PreDestroy`) trước khi
  các module sở hữu chúng chạy `onStop` / `onDestroy` theo thứ tự phụ thuộc module
  đảo ngược.
- Lỗi xảy ra trong quá trình `onInit` hăng hái (eager) sẽ từ chối `Application.create()`; lỗi
  xảy ra trong `onStart` của module sẽ hoàn tác (rollback) các module đã khởi động thông qua `onStop` và giải phóng
  container.
- Lỗi xảy ra trong `onStop` / `onDestroy` (không phải do hết thời gian chờ) sẽ được ghi log và
  quá trình dọn dẹp vẫn tiếp tục cho các module/provider còn lại.

Đây là cùng một sự đảm bảo mà các DI framework hiện đại (Spring, Guice, Dagger)
cung cấp. Phần triển khai trạng thái vòng đời có sẵn trong
[kho mã nguồn](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/application/_internal/lifecycle-state.ts).
Tệp mã nguồn đó không phải là một đường dẫn import được hỗ trợ của gói; hãy sử dụng các
[API ứng dụng và vòng đời](../../reference/api-index.mdx) công khai.

## Ba điều cần khắc sâu {#three-things-to-internalise}

### 1. Container là toàn bộ thế giới {#1-the-container-is-the-world}

Khi bạn tự hỏi "X đến từ đâu?", câu trả lời là "container
đã phân giải nó từ một provider được khai báo trong một module nào đó." Luôn luôn như vậy.
Không có biến toàn cục. Không có singleton được lưu trên `Object` hay
import từ một tệp `state.ts`. Nếu bạn thấy mình đang tìm đến
trạng thái cấp module, bạn đang bước ra ngoài mô hình của Titan.

### 2. Phương thức chỉ là phương thức {#2-methods-are-just-methods}

Một phương thức `@Public` không khác gì một phương thức private ngoại trừ việc
Netron có thể điều phối lời gọi tới nó. Bạn có thể gọi `this.findById(...)` từ
bên trong cùng một class; đó là một lời gọi phương thức bình thường. Bạn có thể gọi
`other.findById(...)` từ một dịch vụ khác trong cùng tiến trình; đó cũng là
một lời gọi phương thức bình thường. Chỉ khi lời gọi đi qua mạng thì Netron mới
tham gia — và sự tham gia của Netron là vô hình đối với phần thân
phương thức.

Đây là lý do tại sao việc kiểm thử các dịch vụ Titan rất dễ dàng: chỉ cần khởi tạo class với
các dependency giả lập (mock), rồi gọi trực tiếp các phương thức. Không cần "test client"
trừ khi bạn đang kiểm thử chính tầng truyền tải.

### 3. Framework không cản đường bạn {#3-the-framework-gets-out-of-the-way}

Một khi `Application` đã khởi động, framework hầu như không làm gì thêm
trong suốt một yêu cầu. Netron giải mã gói tin, tra cứu dịch vụ trong một
map, xác thực tham số, gọi phương thức, mã hóa kết quả. Container
không bị truy vấn lại trên mỗi lời gọi (các dịch vụ mặc định là singleton;
thực thể của chúng đã nằm sẵn trong bộ nhớ). Vòng đời cũng không bị
truy vấn lại (nó đã hoàn thành `onStart` và đang chờ `onStop`).

Bạn đang chạy một phương thức TypeScript trên tiến trình Node.js.
Framework chỉ là bộ khung bao quanh, không phải trình thông dịch chạy cho từng lời gọi.

## Ý nghĩa đối với hiệu năng {#what-this-means-for-performance}

Đường dẫn nóng (hot path) của một dịch vụ Titan bao gồm:

1. Giao thức vận chuyển nhận các byte.
2. msgpack giải tuần tự hóa thành một yêu cầu.
3. Tra cứu bộ mô tả dịch vụ (một phép tra cứu Map).
4. Xác thực tham số (trình xác thực Zod đã biên dịch sẵn).
5. Thực thi phương thức.
6. Tuần tự hóa kết quả.
7. Giao thức vận chuyển gửi các byte đi.

Các bước 3–6 là mã của framework. Chúng có độ phức tạp O(1) trên mỗi lời gọi. DI container
không nằm trên đường dẫn nóng. Vòng đời không nằm trên đường dẫn nóng.
Event bus không nằm trên đường dẫn nóng.

Khi bạn tinh chỉnh Titan để đạt thông lượng cao, bạn đang tinh chỉnh phần thân phương thức của mình,
các schema xác thực của bạn, và cấu hình giao thức vận chuyển của bạn. Bản thân
framework gần như vô hình tại thời điểm chạy.

Xem [khởi động ứng dụng](../application/bootstrap.md) để biết thứ tự Titan xây dựng container và khởi chạy các giao thức vận chuyển.
