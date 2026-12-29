---
sidebar_position: 3
id: "vi/titan/concepts/mental-model"
slug: "/vi/docs/titan/concepts/mental-model"
title: "Mô hình tư duy"
description: "Cách tư duy về một ứng dụng Titan đang chạy."
locale: "vi"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "84801fe5682c1f12"
---

# Mô hình tư duy {#mental-model}

Bức tranh tổng thể về một ứng dụng Titan đang chạy, nhìn từ ba góc độ:

## Góc nhìn 1 — Từ bên ngoài tiến trình {#viewpoint-1--from-outside-the-process}

Một service Titan, khi nhìn từ phía mạng, là **một tập hợp các phương thức có tên đặt sau một định danh có phiên bản**. Định danh đó là `name@semver`, các phương thức là bất kỳ hàm nào được đánh dấu `@Public`, và định dạng truyền tải (wire format) là Netron — bạn tùy ý chọn transport cho mình.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Client không quan tâm DI container nào đã khởi tạo service, module nào đã khai báo nó, hay giai đoạn vòng đời nào đang chạy. Client chỉ quan tâm đến hợp đồng truyền tải (wire contract). **Hợp đồng truyền tải chính là interface TypeScript.**

## Góc nhìn 2 — Từ bên trong một phương thức service {#viewpoint-2--from-inside-a-service-method}

Bên trong phần thân phương thức, service của bạn là một class TypeScript thông thường:

```typescript
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,    // injected
    private readonly cache: CacheService, // injected
    private readonly logger: Logger,     // injected
  ) {}

  @Public()
  @Validate({ input: IdSchema })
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

Những gì *không* hiển hiện trong phần thân phương thức — nhưng thực sự tồn tại:

- Container đã khởi tạo đối tượng này đúng một lần (scope mặc định: Singleton) và tái sử dụng nó cho mọi lời gọi.
- `this.logger` được gắn (bound) với tên service, vì vậy mọi dòng log đều tự động mang theo `service: 'orders'`.
- Tham số `id` đã được kiểm tra hợp lệ theo `IdSchema` *trước khi* phần thân phương thức thực thi.
- Một ngữ cảnh truy vết (trace context) được gắn vào async scope hiện tại; các lời gọi từ phương thức này tới những service khác sẽ tự động lan truyền ngữ cảnh đó.
- Bất cứ thứ gì phương thức này ném ra đều đến tay client **với đúng class gốc của nó**. Một `TitanError` sẽ đến dưới dạng `TitanError` cùng `code`, `message` và các chi tiết của nó; một `Error` thuần túy đến dưới dạng `Error`, và `TypeError` đến dưới dạng `TypeError` — bộ tuần tự hóa (serializer) đăng ký các lỗi chuẩn song song với `TitanError`, nên danh tính class được bảo toàn qua đường truyền. Không có class `NetronError` và cũng không có lớp bọc `InternalError`.

  Điều này rất quan trọng đối với nội dung bạn đặt vào thông báo lỗi: **thông báo được truyền đi nguyên văn**, nên `throw new Error(\`bad password for ${user}\`)` sẽ gửi nguyên chuỗi đó về cho bên gọi. Stack trace là phần bị lược bỏ theo mặc định (xem [Tuần tự hóa](../netron/serialization.md)); còn thông báo lỗi thì không. Hãy ném `TitanError` với thông báo được cân nhắc kỹ cho bất kỳ thông tin nào client cần thấy, và ghi log các chi tiết nhạy cảm một cách riêng biệt.

Bạn viết phương thức như thể những cơ chế này không hề tồn tại. Framework sẽ tự động kết nối chúng vào.

## Góc nhìn 3 — Từ góc độ vòng đời {#viewpoint-3--from-the-lifecycles-perspective}

Máy trạng thái vòng đời (lifecycle state machine) nhìn nhận ứng dụng như **một tập hợp các provider được sắp xếp theo thứ tự topo**:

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

Topological order for onStop (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Framework đảm bảo:

- `onInit` của một provider chỉ được gọi sau khi `onInit` của mọi dependency của nó đã hoàn tất.
- `onStop` của một provider được gọi trước `onStop` của bất kỳ dependency nào của nó.
- Lỗi xảy ra trong `onInit` sẽ hủy bỏ toàn bộ quá trình khởi động; các provider đã được khởi tạo một phần sẽ được gọi `onStop` trong quá trình dọn dẹp.
- Lỗi xảy ra trong `onStop` không làm gián đoạn quá trình tắt ứng dụng; lỗi đó được ghi log, và `onStop` của provider tiếp theo vẫn chạy.

Đây là cùng một sự đảm bảo mà các DI framework hiện đại (Spring, Guice, Dagger) cung cấp. Phần triển khai trạng thái vòng đời có sẵn trong [kho mã nguồn](https://github.com/omnitron-dev/omni/blob/v0.4.43/packages/titan/src/application/_internal/lifecycle-state.ts). Tệp mã nguồn đó không phải là một đường dẫn import được hỗ trợ của gói; hãy sử dụng các [API ứng dụng và vòng đời](../../reference/api-index.mdx) công khai.

## Ba điều cần nắm vững {#three-things-to-internalise}

### 1. Container là toàn bộ thế giới {#1-the-container-is-the-world}

Khi bạn tự hỏi "X đến từ đâu?", câu trả lời luôn là "container đã phân giải nó từ một provider được khai báo trong một module nào đó." Luôn luôn như vậy. Không có biến toàn cục. Không có singleton nào được lưu trên `Object` hay import từ tệp `state.ts`. Nếu bạn thấy mình đang tìm đến trạng thái ở cấp module, tức là bạn đang bước ra ngoài mô hình của Titan.

### 2. Phương thức chỉ đơn giản là phương thức {#2-methods-are-just-methods}

Một phương thức `@Public` không khác gì một phương thức private ngoại trừ việc Netron có thể điều phối lời gọi tới nó. Bạn có thể gọi `this.findById(...)` từ bên trong chính class đó; đó là một lời gọi phương thức bình thường. Bạn có thể gọi `other.findById(...)` từ một service khác trong cùng tiến trình; đó cũng là một lời gọi phương thức bình thường. Chỉ khi lời gọi vượt qua đường truyền mạng thì Netron mới tham gia — và sự tham gia của Netron hoàn toàn vô hình đối với phần thân phương thức.

Đó là lý do việc kiểm thử các service Titan rất dễ dàng: hãy khởi tạo class với các dependency giả lập (mock), rồi gọi trực tiếp các phương thức. Không cần đến "test client" trừ khi bạn đang kiểm thử chính lớp truyền tải.

### 3. Framework nhường sân cho mã của bạn {#3-the-framework-gets-out-of-the-way}

Một khi `Application` đã khởi động xong, framework hầu như không làm gì thêm trong suốt một request. Netron giải mã gói tin, tra cứu service trong một map, kiểm tra hợp lệ tham số, gọi phương thức, rồi mã hóa kết quả. Container không bị truy vấn lại trên mỗi lời gọi (theo mặc định các service là singleton; các thể hiện của chúng đã nằm sẵn trong bộ nhớ). Vòng đời cũng không bị truy vấn (nó đã hoàn thành `onStart` và chỉ đang chờ `onStop`).

Bạn đang chạy một phương thức TypeScript trên một tiến trình Node.js. Framework chỉ là giàn giáo bao quanh, chứ không phải trình thông dịch chạy theo từng lời gọi.

## Ý nghĩa đối với hiệu năng {#what-this-means-for-performance}

Đường nóng (hot path) của một service Titan bao gồm:

1. Transport nhận các byte dữ liệu.
2. msgpack giải tuần tự hóa thành một request.
3. Tra cứu bộ mô tả service (một thao tác tra cứu Map).
4. Kiểm tra hợp lệ tham số (bộ kiểm tra Zod đã được biên dịch trước).
5. Gọi phương thức.
6. Tuần tự hóa kết quả.
7. Transport gửi các byte dữ liệu.

Các bước 3–6 là mã của framework. Chúng có độ phức tạp O(1) cho mỗi lời gọi. DI container không nằm trên hot path. Vòng đời không nằm trên hot path. Event bus cũng không nằm trên hot path.

Khi bạn tinh chỉnh Titan để tối ưu thông lượng, thứ bạn đang tinh chỉnh chính là phần thân phương thức của mình, các schema kiểm tra hợp lệ và cấu hình transport. Bản thân framework gần như vô hình tại thời điểm chạy.

Xem [khởi tạo ứng dụng](../application/bootstrap.md) để biết thứ tự Titan xây dựng container và khởi chạy các transport.
