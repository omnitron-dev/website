---
sidebar_position: 3
id: "vi/titan/concepts/mental-model"
slug: "/vi/docs/titan/concepts/mental-model"
title: "Mô hình tư duy"
description: "Cách tư duy về một ứng dụng Titan đang chạy."
locale: "vi"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "017ad18cc1971322"
---

# Mô hình tư duy {#mental-model}

Bức tranh tổng thể về một ứng dụng Titan đang chạy, nhìn từ ba góc độ:

## Góc nhìn 1 — Từ bên ngoài tiến trình {#viewpoint-1--from-outside-the-process}

Một dịch vụ Titan, khi nhìn từ phía mạng, là **một tập các phương thức có tên
đằng sau một định danh có phiên bản**. Định danh là `name@semver`, các
phương thức là bất cứ thứ gì được đánh dấu `@Public`, và định dạng truyền tải trên dây (wire format) là
Netron — tùy bạn chọn transport.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Một client không quan tâm DI container nào đã khởi tạo dịch vụ,
module nào đã khai báo nó, hay giai đoạn vòng đời nào đang chạy. Thứ nó quan tâm
là hợp đồng truyền tải (wire contract). **Hợp đồng truyền tải chính là TypeScript
interface.**

## Góc nhìn 2 — Từ bên trong một phương thức dịch vụ {#viewpoint-2--from-inside-a-service-method}

Bên trong thân một phương thức, dịch vụ của bạn chỉ là một lớp TypeScript thông thường:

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

Những gì *không* nhìn thấy từ thân phương thức — nhưng thực sự đang diễn ra:

- Container đã khởi tạo đối tượng này đúng một lần (scope mặc định:
  Singleton) và tái sử dụng nó cho mọi lời gọi.
- `this.logger` đến từ `LoggerModule` (và có thể được tạo scope thông qua
  `logger.child({ service: 'orders' })` hoặc `@Logger('orders')`).
- Vì `@Contract(OrdersContract)` nằm phía trên `@Service`, Netron xác thực
  đối số `id` dựa trên `IdSchema` *trước khi* thân phương thức chạy (ném ra
  `TitanError` `400 INVALID_ARGUMENT` khi không khớp; đối với `@Validate` hoặc xác thực
  `output` với `422 ValidationError`, hãy bọc bằng `ValidationMiddleware`).
- Nếu bạn cài đặt `@omnitron-dev/titan/tracing` trong ingress middleware của mình
  (`extractTraceparent` + `withTrace`), `currentTrace()` vẫn được gắn xuyên suốt
  async scope (lưu ý rằng Netron không tự động lan truyền header `traceparent` trong
  `v0.4.49` — hãy nối các header gửi đi một cách tường minh qua `formatTraceparent`).
- Hành vi truyền tải lỗi phụ thuộc vào transport:
  - Một `TitanError` (bao gồm các lớp con như `NetronError`, `HttpError`,
    `ValidationError`) đi nguyên vẹn với `code`, `httpStatus`, `message`
    và `details` trên tất cả các transport.
  - Một `Error` / `TypeError` thuần túy được ném qua **HTTP** sẽ đi qua
    `toTitanError` và được trả về dưới dạng `500 INTERNAL_ERROR`. Qua các **binary
    transport** (WebSocket, TCP, Unix), bộ tuần tự hóa msgpack mã hóa
    các lớp con `Error` chuẩn thông qua ext `126`, giữ nguyên danh tính lớp và
    thông điệp trong khi lược bỏ stack trace theo mặc định (xem
    [Tuần tự hóa](../netron/serialization.md)).

  Điều này rất quan trọng đối với nội dung bạn đặt vào thông điệp lỗi: trên các binary transport, **thông điệp
  đi qua nguyên văn**, vì vậy `throw new Error(\`bad password for ${user}\`)`
  sẽ gửi nguyên chuỗi đó tới bên gọi. Hãy ném một `TitanError` với thông điệp
  hướng tới client có chủ đích cho các lỗi dự kiến, và ghi log các chi tiết nhạy cảm
  một cách riêng biệt.

Bạn viết phương thức như thể những cơ chế này không tồn tại. Framework sẽ tự động
nối chúng vào.

## Góc nhìn 3 — Từ góc độ của vòng đời {#viewpoint-3--from-the-lifecycles-perspective}

Máy trạng thái vòng đời (lifecycle state machine) nhìn ứng dụng như **một tập hợp các provider
được sắp xếp theo thứ tự tô-pô**:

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
- Các provider được hủy (`onDestroy` / `dispose` / `@PreDestroy`) trước khi
  các module sở hữu chúng chạy `onStop` / `onDestroy` theo thứ tự đảo ngược của phụ thuộc module.
- Một lỗi trong quá trình eager `onInit` sẽ làm `Application.create()` bị reject; một lỗi
  trong quá trình `onStart` của module sẽ rollback các module đã khởi động thông qua `onStop` và giải phóng
  container.
- Một lỗi trong quá trình `onStop` / `onDestroy` (không bị timeout) sẽ được ghi log và
  quá trình dọn dẹp tiếp tục cho các module/provider còn lại.

Đây là cùng một sự đảm bảo mà các DI framework hiện đại (Spring, Guice, Dagger)
cung cấp. Mã nguồn cài đặt trạng thái vòng đời có sẵn trong
[kho mã nguồn](https://github.com/omnitron-dev/omni/blob/v0.4.49/packages/titan/src/application/_internal/lifecycle-state.ts).
Tệp mã nguồn đó không phải là một import được gói hỗ trợ; hãy sử dụng các
[API ứng dụng và vòng đời](../../reference/api-index.mdx) công khai.

## Ba điều cần nắm vững {#three-things-to-internalise}

### 1. Container là toàn bộ thế giới {#1-the-container-is-the-world}

Khi bạn tự hỏi "X đến từ đâu?", câu trả lời luôn là "container
đã phân giải nó từ một provider được khai báo trong một module nào đó." Luôn là như vậy.
Không có biến toàn cục. Không có singleton nào được lưu trên `Object` hay
được import từ một tệp `state.ts`. Nếu bạn thấy mình đang tìm đến
trạng thái ở cấp độ module, bạn đang bước ra ngoài mô hình của Titan.

### 2. Phương thức chỉ là phương thức thông thường {#2-methods-are-just-methods}

Một phương thức `@Public` không khác gì một phương thức private ngoại trừ việc
Netron có thể điều phối lời gọi tới nó. Bạn có thể gọi `this.findById(...)` từ
bên trong cùng một lớp; đó là một lời gọi phương thức bình thường. Bạn có thể gọi
`other.findById(...)` từ một dịch vụ khác trong cùng một tiến trình; đó cũng là
một lời gọi phương thức bình thường. Chỉ khi lời gọi vượt qua mạng thì Netron
mới tham gia — và sự tham gia của Netron là vô hình đối với thân phương thức.

Đây là lý do việc kiểm thử các dịch vụ Titan rất dễ dàng: khởi tạo lớp với
các mock dependency, rồi gọi trực tiếp các phương thức. Không cần "test client"
trừ khi bạn đang kiểm thử chính tầng truyền tải.

### 3. Framework tự lùi lại phía sau {#3-the-framework-gets-out-of-the-way}

Một khi `Application` đã khởi động, framework hầu như không làm gì
trong suốt một yêu cầu. Netron giải mã gói tin, tra cứu dịch vụ trong một
map, xác thực tham số, gọi phương thức, mã hóa kết quả.
Container không bị truy vấn ở mỗi lời gọi (các dịch vụ mặc định là singleton;
instance của chúng đã nằm sẵn trong bộ nhớ). Vòng đời cũng không bị
truy vấn (nó đã hoàn thành `onStart` và đang chờ `onStop`).

Bạn đang chạy một phương thức TypeScript trên một tiến trình Node.js.
Framework chỉ là giàn khung bao quanh, không phải trình thông dịch theo từng lời gọi.

## Điều này có ý nghĩa gì đối với hiệu năng {#what-this-means-for-performance}

Đường dẫn nóng (hot path) của một dịch vụ Titan là:

1. Transport nhận byte.
2. msgpack giải tuần tự hóa thành một yêu cầu.
3. Tra cứu service descriptor (một lần tra cứu Map).
4. Xác thực tham số (trình xác thực Zod được biên dịch sẵn).
5. Gọi phương thức.
6. Tuần tự hóa kết quả.
7. Transport gửi byte.

Các bước 3–6 là mã của framework. Chúng có độ phức tạp O(1) cho mỗi lời gọi. DI container
không nằm trên đường dẫn nóng. Vòng đời không nằm trên đường dẫn nóng.
Event bus không nằm trên đường dẫn nóng.

Khi bạn tinh chỉnh Titan để đạt thông lượng cao, bạn đang tinh chỉnh thân phương thức của mình,
các schema xác thực và cấu hình transport của bạn. Bản thân
framework gần như vô hình ở thời điểm chạy.

Xem [khởi động ứng dụng](../application/bootstrap.md) để biết thứ tự Titan xây dựng container và khởi động các transport.
