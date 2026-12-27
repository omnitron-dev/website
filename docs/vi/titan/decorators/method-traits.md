---
sidebar_position: 3
id: "vi/titan/decorators/method-traits"
slug: "/vi/docs/titan/decorators/method-traits"
title: "Đặc tính phương thức"
description: "Kết hợp các decorator trên một phương thức duy nhất — thứ tự, ngữ nghĩa và các stack phổ biến."
locale: "vi"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# Đặc tính phương thức {#method-traits}

Một "đặc tính phương thức" (method trait) là một mối quan tâm xuyên suốt (cross-cutting concern) được áp dụng thông qua decorator.
Phần lớn phương thức có một hoặc không có đặc tính nào; một số phương thức kết hợp chồng nhiều đặc tính lên nhau.

## Hai cách diễn đạt cùng một mục đích {#two-ways-to-express-the-same-thing}

`@Public(options)` chấp nhận cùng cấu hình mà `@Auth`, `@RateLimit`, `@Cache` và `@Audit` thiết lập riêng lẻ. Hai phong cách này là tương đương.

### Nội tuyến (một decorator duy nhất): {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### Kết hợp (các decorator xếp chồng): {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

Hãy chọn một phong cách nhất quán cho từng dự án. Phong cách nội tuyến gọn hơn; phong cách kết hợp đọc từ trên xuống dưới và dễ nhóm các cấu hình hơn.

## Quy tắc thứ tự (khi kết hợp) {#the-order-rule-when-composing}

Các decorator được đánh giá **từ ngoài vào trong** tại thời điểm khai báo; chúng thực thi **từ trong ra ngoài** tại thời điểm gọi hàm.

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

`@Validate` chạy đầu tiên, tiếp theo là `@RateLimit`, sau đó đến `@Auth`, rồi `@Public` hoàn tất việc điều phối (dispatch). Thứ tự thực thi lúc runtime đóng vai trò rất quan trọng đối với các stack như "xác thực dữ liệu trước khi giới hạn tần suất" để các yêu cầu sai định dạng không tiêu tốn hạn mức tần suất (rate budget).

## Các stack phổ biến {#common-stacks}

### Endpoint đọc công khai {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- Cache nằm ngoài cùng — các lượt trúng cache (cache hit) sẽ bỏ qua mọi bước còn lại.
- Giới hạn tần suất trước khi xác thực dữ liệu (validation).

### Endpoint ghi đã xác thực {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Giới hạn tần suất áp dụng cho *tất cả* bên gọi (dù đã xác thực hay chưa).
- Auth thực thi việc kiểm tra phạm vi quyền (scope).

### Endpoint chỉ dành cho quản trị viên {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Không giới hạn tần suất — các thao tác quản trị là có chủ đích và ít xảy ra.
Không cache — các thao tác quản trị luôn phải được thực thi trực tiếp.

### Phương thức nội bộ (không phải RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Các phương thức nội bộ sử dụng `@Retry`, `@Memoize`, `@Timeout` (từ `/decorators/utility.ts`), v.v. — nhưng không dùng `@Public`, `@Auth` hay `@RateLimit`, vì các decorator này chỉ có ý nghĩa ở biên mạng (network edge).

## Kết hợp các decorator vòng đời {#combining-lifecycle-decorators}

`@PostConstruct` và `@PreDestroy` đánh dấu các phương thức cho các pha vòng đời (lifecycle phase).
Chúng **không** xếp chồng cùng các đặc tính phương thức — phương thức được đánh dấu sẽ được thực thi trong quá trình vòng đời, chứ không phải dưới dạng lớp bao bọc cho một lời gọi thông thường.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Nếu bạn cần ghi nhớ kết quả (memoisation) trong công việc vòng đời, hãy tách phần xử lý đó ra thành một hàm hỗ trợ đã được memoise:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Đặc tính tùy chỉnh qua `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Nếu bạn cần một đặc tính mà các decorator dựng sẵn chưa đáp ứng, hãy tự viết lấy một đặc tính:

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

Các interceptor tùy chỉnh xếp chồng từ trong ra ngoài cùng với các decorator dựng sẵn.

## Cấp lớp (class-level) so với cấp phương thức (method-level) {#class-level-vs-method-level}

Nhiều đặc tính cũng hỗ trợ áp dụng ở cấp lớp — chúng sẽ áp dụng cho mọi phương thức `@Public` trên lớp đó:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                          // class-level
@RateLimit({ limit: 100, window: 60_000 })               // class-level
class OrdersService {
  @Public() async list() { /* inherits class-level traits */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })                    // overrides class-level
  async create(input: CreateInput) { /* … */ }
}
```

Các decorator ở cấp phương thức sẽ **ghi đè** các decorator ở cấp lớp đối với phương thức đó.

## Các phản mẫu cần tránh (Anti-patterns) {#anti-patterns}

- **Đặt Cache bên ngoài phương thức có cổng xác thực.** Các lượt trúng cache sẽ bỏ qua bước kiểm tra xác thực — bất kỳ ai có thể làm nóng cache đều có thể đọc nội dung của nó. Hãy đặt `@Auth` bên ngoài `@Cache`, hoặc cache theo từng người dùng bằng một `keyGenerator` có chứa định danh người dùng.
- **Đặt giới hạn tần suất bên trong xác thực.** Những kẻ lạm dụng chưa xác thực sẽ đánh thẳng vào backend xác thực của bạn với toàn bộ tốc độ tối đa. Hãy giới hạn tần suất *trước* khi xác thực (hoặc áp dụng giới hạn tần suất ở cấp lớp để bao phủ mọi phương thức).
- **Xác thực dữ liệu sau bước giới hạn tần suất trên các endpoint nhẹ.** Các yêu cầu sai định dạng cần bị từ chối trước khi tiêu tốn hạn mức tần suất — `@Validate` phải nằm bên trong (được thực thi đầu tiên).
- **Xếp chồng các decorator tương tự nhau.** Dùng chung `@Cache` và `@Memoize` sẽ cache cùng một lời gọi hai lần. Hãy chọn một — `@Cache` cho dữ liệu dùng chung, `@Memoize` cho từng thực thể (per-instance).

→ Quay lại [Decorator](./index.md).
