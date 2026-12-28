---
sidebar_position: 3
id: "vi/titan/decorators/method-traits"
slug: "/vi/docs/titan/decorators/method-traits"
title: "Đặc tính phương thức"
description: "Kết hợp các decorator trên một phương thức duy nhất — thứ tự, ngữ nghĩa và các tổ hợp phổ biến."
locale: "vi"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "3d4bd23db5bdbc11"
---

# Đặc tính phương thức {#method-traits}

"Đặc tính phương thức" (method trait) là một mối quan tâm xuyên suốt (cross-cutting concern) được áp dụng thông qua decorator.
Hầu hết các phương thức chỉ có một hoặc không có đặc tính nào; một số phương thức xếp chồng nhiều đặc tính lên nhau.

## Hai cách diễn đạt cùng một thứ {#two-ways-to-express-the-same-thing}

`@Public(options)` chấp nhận cùng loại metadata mà `@Auth`, `@RateLimit` và
`@Cache` thiết lập riêng lẻ (không có decorator `@Audit`; `audit` và
`prefetch` chỉ tồn tại dưới dạng khóa metadata bên trong `@Public(options)`).

> **Lưu ý về thực thi lúc chạy (runtime):** Netron thực thi `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` và `holds` trong quá trình điều phối (dispatch). `@RateLimit`, `@Cache`,
> `audit` và `prefetch` từ `@omnitron-dev/titan/decorators` chỉ lưu trữ
> Reflect metadata — Netron **không** thực thi giới hạn tốc độ (rate limit) hay lưu đệm phản hồi (response caching)
> từ chúng. Hãy thực thi giới hạn tốc độ thông qua `TransportRequestLimiter`, HTTP middleware
> hoặc `@omnitron-dev/titan-ratelimit`, và sử dụng `@omnitron-dev/titan-cache` để
> lưu đệm dùng chung.

### Nội tuyến (một decorator duy nhất): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Kết hợp (xếp chồng các decorator): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Hãy chọn một phong cách nhất quán cho từng dự án. Cách viết nội tuyến gọn hơn; cách kết hợp dễ đọc từ trên xuống dưới
và dễ dàng nhóm lại.

## Quy tắc thứ tự (khi kết hợp) {#the-order-rule-when-composing}

Các decorator metadata (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
chỉ gọi `Reflect.defineMetadata(...)` — việc sắp xếp lại thứ tự của chúng **không** làm thay đổi
thứ tự thực thi tại thời điểm gọi, vốn được kiểm soát bởi pipeline xử lý yêu cầu cố định của Netron
(tiếp nhận transport → xác thực/phân quyền → kiểm tra hợp lệ →
gọi phương thức).

Các interceptor bao bọc (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` và các decorator tùy chỉnh từ `createMethodInterceptor`)
sẽ thay thế `descriptor.value`: TypeScript áp dụng các decorator từ dưới lên trên, vì vậy
lớp bao bọc ngoài cùng sẽ chạy **đầu tiên** khi bắt đầu lời gọi và chạy **cuối cùng** khi trả về.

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

- Thực thi hạn mức tốc độ theo transport/từng client bằng `TransportRequestLimiter` hoặc
  `@omnitron-dev/titan-ratelimit`.
- Auth thực thi scope yêu cầu trước khi hàm xử lý (handler) chạy.

### Endpoint chỉ dành cho quản trị viên {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Không giới hạn tốc độ — các thao tác quản trị được thực hiện có chủ đích và không thường xuyên.
Không lưu đệm — các thao tác quản trị phải luôn được thực thi trực tiếp.

### Phương thức nội bộ (không phải RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Các phương thức nội bộ sử dụng `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (tất cả
đều được export từ `@omnitron-dev/titan/decorators`) — không dùng `@Public` hay `@Auth`,
vì chúng chỉ áp dụng tại ranh giới RPC.

## Kết hợp các decorator vòng đời {#combining-lifecycle-decorators}

`@PostConstruct` và `@PreDestroy` đánh dấu các phương thức cho những pha vòng đời.
Chúng **không** xếp chồng cùng các đặc tính phương thức — phương thức được đánh dấu sẽ
chạy trong pha vòng đời tương ứng, chứ không hoạt động như một lớp bao bọc cho lời gọi thông thường.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Nếu bạn cần ghi nhớ kết quả (memoisation) trong tác vụ vòng đời, hãy tách riêng
hàm trợ giúp được memoise:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Tùy chỉnh đặc tính qua `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Nếu bạn cần một đặc tính mà các decorator tích hợp sẵn chưa hỗ trợ, hãy tự viết lấy:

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

Các interceptor tùy chỉnh xếp chồng từ trong ra ngoài cùng với các interceptor tích hợp sẵn.

## Cấp lớp (class-level) so với cấp phương thức (method-level) {#class-level-vs-method-level}

`@Auth`, `@RateLimit` và `@Cache` là **decorator chỉ dành cho phương thức** — việc áp dụng
chúng lên một lớp sẽ gây lỗi biên dịch TypeScript và ghi ra metadata mà trình đọc phương thức
của Netron không bao giờ tham chiếu đến. Các thiết lập mặc định toàn service thuộc về `@Service(...)`
(ví dụ như `transports`) hoặc trong middleware của Netron, trong khi phân quyền theo từng phương thức
được đặt trực tiếp trên mỗi phương thức `@Public()`:

```typescript
@Service({ name: 'orders', version: '1.0.0', transports: ['http', 'ws'] })
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## Các phản mẫu (anti-pattern) cần tránh {#anti-patterns}

- **Áp dụng `@Auth` hoặc `@RateLimit` lên một lớp.** Cả hai đều là decorator chỉ dành cho phương thức;
  hãy đặt `@Auth` trên từng phương thức `@Public()` cần bảo vệ.
- **Tin vào `@RateLimit` / `@Cache` chỉ lưu metadata để thực thi.**
  Cả hai đều không tự thực thi lúc chạy trong Netron; hãy dùng `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` và `@omnitron-dev/titan-cache` để thay thế.
- **Cho rằng thứ tự khai báo decorator sẽ sắp xếp lại pipeline của Netron.**
  Các decorator metadata (`@Public`, `@Auth`, `@Validate`) không bao bọc phương thức;
  chỉ các lớp bao bọc `createMethodInterceptor` mới xếp chồng theo thứ tự.
- **Dùng chung `@Memoize` theo từng instance giữa các chủ thể đã xác thực khác nhau.**
  `@Memoize` chỉ tạo khóa dựa trên các tham số đã tuần tự hóa — không bao giờ dùng nó trên các phương thức
  mà kết quả thay đổi theo danh tính người gọi nếu không đưa thông tin chủ thể vào khóa.

→ Quay lại [Decorators](./index.md).
