---
sidebar_position: 3
id: "vi/titan/decorators/method-traits"
slug: "/vi/docs/titan/decorators/method-traits"
title: "Đặc tính phương thức"
description: "Kết hợp các decorator trên cùng một phương thức — thứ tự, ngữ nghĩa và các tổ hợp phổ biến."
locale: "vi"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "7dd2a85bbf6ada57"
---

# Đặc tính phương thức {#method-traits}

Một "đặc tính phương thức" (method trait) là một mối quan tâm xuyên suốt (cross-cutting concern) được áp dụng thông qua decorator.
Phần lớn các phương thức chỉ có một đặc tính hoặc không có; một số phương thức chồng nhiều đặc tính lên nhau.

## Hai cách diễn đạt cùng một ý nghĩa {#two-ways-to-express-the-same-thing}

`@Public(options)` chấp nhận cùng loại metadata mà `@Auth`, `@RateLimit`, và
`@Cache` thiết lập riêng lẻ (không có decorator `@Audit`; `audit` và
`prefetch` chỉ tồn tại dưới dạng các khóa metadata bên trong `@Public(options)`).

> **Lưu ý về thực thi tại runtime:** Netron thực thi `@Auth` / `@Public({ auth })`,
> `transports`, `readonly`, và `holds` trong quá trình điều phối (dispatch). `@RateLimit`, `@Cache`,
> `audit`, và `prefetch` từ `@omnitron-dev/titan/decorators` chỉ lưu trữ
> Reflect metadata — Netron **không** thực thi giới hạn tốc độ hay bộ nhớ đệm phản hồi
> từ chúng. Hãy thực thi giới hạn tốc độ thông qua `TransportRequestLimiter`, HTTP middleware,
> hoặc `@omnitron-dev/titan-ratelimit`, và sử dụng `@omnitron-dev/titan-cache` cho
> bộ nhớ đệm dùng chung.

### Viết gộp (decorator đơn): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Kết hợp (xếp chồng decorator): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Hãy chọn một phong cách thống nhất cho mỗi dự án. Viết gộp ngắn gọn hơn; kết hợp dễ đọc từ trên xuống dưới
và dễ nhóm lại với nhau.

## Quy tắc thứ tự (khi kết hợp) {#the-order-rule-when-composing}

Các decorator metadata (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
chỉ gọi `Reflect.defineMetadata(...)` — việc sắp xếp lại thứ tự của chúng **không** làm thay đổi
thứ tự thực thi tại thời điểm gọi, vốn được kiểm soát bởi pipeline xử lý yêu cầu cố định của Netron
(tiếp nhận transport → xác thực/phân quyền → kiểm tra đầu vào
`@Contract` ở cấp lớp → gọi phương thức). Hãy nhớ rằng `@Validate` chỉ chạy khi được bọc thông qua
`new ValidationMiddleware(new ValidationEngine())`; để kiểm tra đầu vào Netron RPC
tự động, hãy gắn `@Contract` ở cấp lớp phía trên `@Service`.

Các interceptor bao bọc (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated`, và các decorator `createMethodInterceptor` tùy chỉnh)
sẽ thay thế `descriptor.value`: TypeScript áp dụng các decorator từ dưới lên trên, vì vậy
lớp bọc ngoài cùng chạy **đầu tiên** khi bắt đầu lời gọi và **cuối cùng** khi trả về.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Các tổ hợp phổ biến {#common-stacks}

### Endpoint đọc công khai {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Endpoint ghi có xác thực {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Thực thi hạn mức tốc độ theo transport/từng client với `TransportRequestLimiter` hoặc
  `@omnitron-dev/titan-ratelimit`.
- Auth thực thi scope yêu cầu trước khi handler chạy.

### Endpoint chỉ dành cho quản trị viên {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Không giới hạn tốc độ — các thao tác quản trị được thực hiện có chủ đích và không thường xuyên.
Không dùng bộ nhớ đệm — các thao tác quản trị phải luôn được thực thi.

### Phương thức nội bộ (không phải RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Các phương thức nội bộ sử dụng `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (tất cả
đều được export từ `@omnitron-dev/titan/decorators`) — không dùng `@Public` hoặc `@Auth`,
vốn chỉ áp dụng ở ranh giới RPC.

## Kết hợp các decorator vòng đời {#combining-lifecycle-decorators}

`@PostConstruct` và `@PreDestroy` đánh dấu các phương thức cho các giai đoạn vòng đời.
Chúng **không** xếp chồng cùng các đặc tính phương thức — phương thức được đánh dấu
sẽ được thực thi trong giai đoạn vòng đời, không phải dưới dạng lớp bọc cho một lời gọi thông thường.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Nếu bạn cần ghi nhớ kết quả (memoisation) trong công việc vòng đời, hãy tách hàm hỗ trợ
đã được memoise ra riêng:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Tùy chỉnh đặc tính thông qua `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Nếu bạn cần một đặc tính mà các decorator dựng sẵn chưa đáp ứng, hãy tự viết lấy:

```typescript
import { createMethodInterceptor } from '@omnitron-dev/titan/decorators';

const AuditLog = createMethodInterceptor<{ resource: string }>(
  'AuditLog',
  async (originalMethod, args, context) => {
    const result = await originalMethod(...args);
    auditLog.append({
      resource: context.options?.resource,
      method:   context.propertyKey,
      args,
      at: Date.now(),
    });
    return result;
  },
);
```

Cách sử dụng:

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

Các interceptor tùy chỉnh xếp chồng từ trong ra ngoài cùng với các interceptor dựng sẵn.

## Cấp lớp so với cấp phương thức {#class-level-vs-method-level}

`@Auth`, `@RateLimit`, và `@Cache` **chỉ là decorator dành cho phương thức** — việc áp dụng
chúng lên một lớp sẽ gây lỗi biên dịch TypeScript và ghi metadata mà trình đọc phương thức của Netron
không bao giờ tham chiếu. Các giá trị mặc định trên toàn service thuộc về `@Service(...)`
(ví dụ như `transports` hoặc `contract`) hoặc trong Netron middleware, trong khi
việc phân quyền theo từng phương thức được gắn trực tiếp lên từng phương thức `@Public()`.

> **Kiểu tùy chọn transport khác nhau:** `@Service({ transports })` nhận các
> **instance** `ITransport[]` (việc truyền chuỗi sẽ ném ra `BadRequest` tại thời điểm
> decorate lớp), trong khi `@Public({ transports })` nhận `string[]` là tên các
> transport.

```typescript
import { Auth, Public, Service } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';

@Service({
  name: 'orders',
  version: '1.0.0',
  transports: [new HttpTransport(), new WebSocketTransport()],
})
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## Các mẫu thiết kế sai cần tránh {#anti-patterns}

- **Áp dụng `@Auth` hoặc `@RateLimit` lên một lớp.** Cả hai đều là decorator chỉ dành cho
  phương thức; hãy đặt `@Auth` lên mọi phương thức `@Public()` cần bảo vệ.
- **Phụ thuộc vào `@RateLimit` / `@Cache` chỉ chứa metadata để thực thi.**
  Không cái nào tự thực thi tại runtime trong Netron; thay vào đó hãy dùng `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` và `@omnitron-dev/titan-cache`.
- **Cho rằng thứ tự khai báo decorator sẽ sắp xếp lại pipeline của Netron.**
  Các decorator metadata (`@Public`, `@Auth`, `@Validate`) không bao bọc phương thức;
  chỉ các lớp bọc `createMethodInterceptor` mới xếp chồng theo thứ tự.
- **Dùng chung `@Memoize` theo instance qua nhiều định danh đã xác thực.**
  `@Memoize` tạo khóa hoàn toàn dựa trên các tham số đã tuần tự hóa — không bao giờ dùng nó trên các phương thức
  có kết quả thay đổi theo danh tính người gọi mà không đưa định danh (principal) vào trong
  khóa.

→ Quay lại [Các Decorator](./index.md).
