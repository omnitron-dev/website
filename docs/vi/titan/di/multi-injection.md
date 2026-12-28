---
sidebar_position: 5
id: "vi/titan/di/multi-injection"
slug: "/vi/docs/titan/di/multi-injection"
title: "Tiêm nhiều provider (Multi-injection)"
description: "Một token, nhiều provider — mẫu thiết kế chuẩn cho plugin, validator và chuỗi middleware."
locale: "vi"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "073a9fcea4bd091b"
---

# Tiêm nhiều provider (Multi-injection) {#multi-injection}

Multi-injection là việc một token có nhiều provider. Khi resolve token đó, hệ thống sẽ trả về một mảng chứa tất cả các provider ấy. Đây là nền tảng cho mọi mẫu plugin hoặc registry trong Titan.

## Mẫu cơ bản {#the-basic-pattern}

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';
import { Injectable, Module, Service } from '@omnitron-dev/titan';
import { InjectAll, Public } from '@omnitron-dev/titan/decorators';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createMultiToken<IValidator>('Validators');

@Injectable()
class EmailValidator implements IValidator {
  name = 'email';
  validate(input: unknown) { return typeof input === 'string' && input.includes('@'); }
}

@Injectable()
class PasswordValidator implements IValidator {
  name = 'password';
  validate(input: unknown) { return typeof input === 'string' && input.length >= 8; }
}

@Module({
  providers: [
    EmailValidator,
    PasswordValidator,
    { provide: VALIDATORS, useToken: EmailValidator,    multi: true },
    { provide: VALIDATORS, useToken: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

(`useExisting` cũng được chấp nhận tại runtime thông qua `defineExisting` / `@Module`,
trong khi `ProviderWithToken` định kiểu cho thuộc tính bí danh là `useToken`.)

Một consumer sẽ tiêm mảng này bằng `@InjectAll` (hoặc `@InjectMany`) từ
`@omnitron-dev/titan/decorators` — **không** dùng `@Inject`, vì nó chỉ resolve
provider đầu tiên:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

Mảng kết quả chứa mọi provider đã đăng ký với `VALIDATORS`,
theo đúng thứ tự chúng được đăng ký. Các validator mới trong các module mới
sẽ tự động được ghép vào mà không cần sửa đổi consumer.

> **Hãy dùng `@InjectAll` / `resolveAll` — không dùng `@Inject` / `resolve`:**
> `@InjectAll(token)` và `@InjectMany(token)` được export từ
> `@omnitron-dev/titan/decorators` (không phải từ root `@omnitron-dev/titan`).
> Khi thao tác qua code, hãy gọi `container.resolveAll(VALIDATORS)` —
> `container.resolve(VALIDATORS)` thông thường **chỉ resolve provider đầu tiên**
> đã đăng ký. Khi đăng ký qua code trên một non-multi token, hãy truyền
> `{ multi: true }` làm tham số thứ ba cho `container.register(token, provider, { multi: true })`
> (hoặc tạo token bằng `createMultiToken<T>(name)`).

## Tại sao điều này quan trọng {#why-this-matters}

Giải pháp thay thế — một registry do consumer tự quản lý — sẽ tạo sự gắn kết chặt
giữa consumer và bên đóng góp. Muốn thêm một validator mới đồng nghĩa với việc
phải sửa consumer. Với multi-injection, consumer chỉ phụ thuộc vào một token;
các bên đóng góp cũng chỉ phụ thuộc vào token đó. Hai bên không bao giờ phụ thuộc
trực tiếp vào nhau.

Đây là cốt lõi của mọi điểm mở rộng (extensibility seam) trong Titan:

- **Health indicator** — các module đóng góp, bộ tổng hợp (aggregator)
  tiêu thụ.
- **DI middleware** — các module đóng góp, container tiêu thụ.
- **Netron RPC middleware** — các module đóng góp, Netron tiêu thụ.
- **Lifecycle phase task** — các module đóng góp, coordinator
  tiêu thụ.
- **Custom event handler** — các module đóng góp, bus tiêu thụ.

Tất cả đều sử dụng multi-injection ở bên dưới.

## Multi-token xuyên module {#cross-module-multi-tokens}

Multi-token có khả năng kết hợp xuyên suốt các module. Nếu module A đăng ký hai
provider và module B đăng ký một provider, thì một consumer import cả hai
sẽ nhận được cả ba:

```typescript
@Module({
  providers: [
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class CoreValidatorsModule {}

@Module({
  providers: [
    { provide: VALIDATORS, useExisting: PhoneNumberValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ExtraValidatorsModule {}

@Module({
  imports: [CoreValidatorsModule, ExtraValidatorsModule],
  providers: [SignupService],
})
class AppModule {}

// SignupService gets [EmailValidator, PasswordValidator, PhoneNumberValidator]
```

Sự tích lũy này chính là phép kết hợp tại runtime của `imports`. Chỉ cần bỏ
`ExtraValidatorsModule` khỏi module gốc, `SignupService` sẽ chỉ thấy
các validator cốt lõi — không cần thay đổi bất kỳ đoạn code nào khác.

## Thứ tự {#order}

Các provider được đăng ký theo thứ tự mà module của chúng được phát hiện,
tuân theo đồ thị `imports`. Trong phạm vi một module, thứ tự đăng ký đi theo
thứ tự khai báo trong `providers`. Kết quả là có tính xác định (deterministic)
nhưng lại phụ thuộc vào thứ tự import, vì vậy nếu thứ tự có ý nghĩa quan trọng
(ví dụ như chuỗi middleware), hãy định nghĩa nó một cách tường minh:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@InjectAll(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## Mảng rỗng tùy chọn {#optional-empty-arrays}

Khi không có provider nào được đăng ký với `VALIDATORS`, `container.resolveAll(VALIDATORS)`
sẽ trả về một mảng rỗng `[]` (trong khi `container.resolve(VALIDATORS)` sẽ ném lỗi
`DependencyNotFoundError`). Luôn sử dụng `resolveAll` / `@InjectAll` để trường hợp
không có bên đóng góp vẫn hoạt động trơn tru:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Kết hợp multi và single {#mixing-multi-and-single}

Việc đăng ký một provider với `multi: true` cho một token đã có sẵn một đăng ký
đơn (single) sẽ chuyển đổi đăng ký của token đó thành một danh sách multi-provider
chứa cả provider ban đầu lẫn provider mới (nó không ném lỗi). Việc đăng ký một
provider đơn *thứ hai* mà không có `multi: true` (và không có `{ override: true }`)
sẽ ném lỗi `DuplicateRegistrationError`. Hãy giữ mỗi token nhất quán theo dạng
single hoặc multi (`createMultiToken<T>`) để tránh sự nhập nhằng.

## Ví dụ thực tế — health indicator {#a-real-example--health-indicators}

Module hệ sinh thái `titan-health` sử dụng multi-injection để bất kỳ
module nào cũng có thể đóng góp một indicator mà không cần chỉnh sửa consumer:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createMultiToken<IHealthIndicator>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useToken: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

Thêm `PaymentsModule` vào module gốc sẽ tự động đưa indicator vào
bộ tổng hợp kiểm tra sức khỏe (health aggregator). Gỡ module đó ra thì indicator cũng biến mất.
Không cần sửa bất kỳ dòng code nào khác.

Tên và cấu trúc chính xác của token thuộc quyền quản lý của `titan-health`;
mẫu minh họa ở trên là công thức multi-injection tổng quát.

## Các anti-pattern {#anti-patterns}

- **Quên `multi: true`.** Nếu không có `multi: true` (hoặc dùng `createMultiToken`
  kèm `{ multi: true }` tường minh trên `container.register`), lần đăng ký thứ hai
  sẽ ném lỗi `DuplicateRegistrationError` trừ khi có truyền `{ override: true }`.
- **Dùng `@Inject` / `container.resolve` trên một multi-token.** Cả hai chỉ trả về
  provider đầu tiên (và `resolve` sẽ ném lỗi khi rỗng); hãy luôn dùng
  `@InjectAll` (từ `@omnitron-dev/titan/decorators`) và `container.resolveAll`.
- **Hành vi phụ thuộc thứ tự nhưng không sắp xếp tường minh.** `resolveAll` trả về
  một mảng mới ở mỗi lần gọi, được sắp xếp theo thứ tự đăng ký. Nếu consumer của bạn
  giả định một thứ tự cụ thể, hãy mã hóa thứ tự đó ngay trong chính các provider
  (trường `priority`, bước sắp xếp) — đừng dựa dẫm vào sự trùng hợp của thứ tự import.
