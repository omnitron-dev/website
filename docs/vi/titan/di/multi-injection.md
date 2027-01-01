---
sidebar_position: 5
id: "vi/titan/di/multi-injection"
slug: "/vi/docs/titan/di/multi-injection"
title: "Tiêm nhiều phụ thuộc (Multi-injection)"
description: "Một token, nhiều provider — mẫu thiết kế chuẩn cho plugin, validator và chuỗi middleware."
locale: "vi"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "0ef9d58757f4e4ac"
---

# Tiêm nhiều phụ thuộc (Multi-injection) {#multi-injection}

Multi-injection là cơ chế gắn nhiều provider vào cùng một token. Khi phân giải (resolve) token đó, hệ thống trả về một mảng chứa toàn bộ các provider đã đăng ký. Đây là nền tảng cho mọi mẫu plugin hoặc registry trong Titan.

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
trong khi `ProviderWithToken` định kiểu thuộc tính bí danh là `useToken`.)

Thành phần tiêu thụ (consumer) sẽ tiêm mảng này bằng `@InjectAll` (hoặc `@InjectMany`) từ
`@omnitron-dev/titan/decorators` — **không** dùng `@Inject`, vì `@Inject` chỉ phân giải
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

Mảng trả về chứa mọi provider đã đăng ký với `VALIDATORS`,
theo đúng thứ tự chúng được đăng ký. Các bản đăng ký đa provider không phải transient
sẽ được cấp khóa bộ nhớ đệm `Symbol` riêng tư để nhiều provider trên cùng một token
(hoặc xuyên suốt các container tổ tiên) không bao giờ xung đột trong `instances` hoặc
`scopedInstances`; `resolveAll` và `resolveMany` trao cho container con
quyền sở hữu các tài nguyên scoped/request được kế thừa trong khi vẫn giữ các singleton trên
container đã đăng ký. Các validator mới trong các module mới có thể gắn vào
mà không cần sửa đổi consumer.

> **Hãy dùng `@InjectAll` / `resolveAll` — không dùng `@Inject` / `resolve`:**
> `@InjectAll(token)` và `@InjectMany(token)` được export từ
> `@omnitron-dev/titan/decorators` (không phải từ gói gốc `@omnitron-dev/titan`).
> Khi gọi bằng mã lệnh, hãy dùng `container.resolveAll(VALIDATORS)` — gọi
> `container.resolve(VALIDATORS)` thông thường sẽ chỉ phân giải **duy nhất** provider
> đầu tiên đã đăng ký. Khi đăng ký bằng mã lệnh trên một token không phải multi-token, hãy truyền
> `{ multi: true }` làm đối số thứ ba cho `container.register(token, provider, { multi: true })`
> (hoặc tạo token bằng `createMultiToken<T>(name)`).

## Vì sao điều này quan trọng {#why-this-matters}

Giải pháp thay thế — một registry do chính consumer tự duy trì — sẽ tạo ra sự phụ thuộc chặt chẽ
giữa consumer và contributor. Mỗi lần thêm validator mới đồng nghĩa với việc phải chỉnh sửa consumer.
Với multi-injection, consumer chỉ phụ thuộc vào token; các contributor
cũng phụ thuộc vào token đó. Hai bên không bao giờ phụ thuộc trực tiếp vào nhau.

Đây là cốt lõi của mọi điểm mở rộng trong Titan:

- **Health indicator (Chỉ báo sức khỏe)** — các module đóng góp, bộ tổng hợp (aggregator)
  tiêu thụ.
- **DI middleware** — các module đóng góp, container tiêu thụ.
- **Netron RPC middleware** — các module đóng góp, Netron tiêu thụ.
- **Tác vụ pha vòng đời (Lifecycle phase tasks)** — các module đóng góp, bộ điều phối (coordinator)
  tiêu thụ.
- **Trình xử lý sự kiện tùy chỉnh (Custom event handlers)** — các module đóng góp, event bus tiêu thụ.

Tất cả đều sử dụng multi-injection ở tầng bên dưới.

## Multi-token xuyên module {#cross-module-multi-tokens}

Multi-token có thể kết hợp xuyên suốt các module. Nếu module A đăng ký hai
provider và module B đăng ký một provider, một consumer import cả hai module
sẽ nhận được tất cả ba provider:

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

Sự tích lũy này chính là kết quả tổ hợp tại runtime của `imports`. Chỉ cần gỡ
`ExtraValidatorsModule` khỏi module gốc, `SignupService` sẽ chỉ thấy
các validator cốt lõi — không cần thay đổi bất kỳ dòng mã nào khác.

## Thứ tự {#order}

Các provider được đăng ký theo thứ tự module của chúng được khám phá,
tuân theo đồ thị `imports`. Bên trong một module, việc đăng ký tuân theo
thứ tự trong mảng `providers`. Kết quả mang tính tất định nhưng gắn liền với
thứ tự import; vì vậy nếu thứ tự thực sự quan trọng (ví dụ như chuỗi middleware),
hãy quy định thứ tự một cách tường minh:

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

Khi chưa có provider nào được đăng ký với `VALIDATORS`, `container.resolveAll(VALIDATORS)`
sẽ trả về một mảng rỗng `[]` (trong khi `container.resolve(VALIDATORS)` ném ra lỗi
`DependencyNotFoundError`). Hãy luôn dùng `resolveAll` / `@InjectAll` để
trường hợp không có contributor nào vẫn hoạt động trơn tru:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Trộn lẫn multi và single {#mixing-multi-and-single}

Việc đăng ký một provider có `multi: true` vào một token vốn đã có một đăng ký
đơn (single) sẽ chuyển đổi đăng ký của token đó thành một danh sách đa provider
chứa cả provider ban đầu lẫn provider mới (không ném lỗi).
Ngược lại, việc đăng ký một provider đơn *thứ hai* mà không có `multi: true` (và không có
`{ override: true }`) sẽ ném lỗi `DuplicateRegistrationError`. Hãy giữ cho mỗi token
nhất quán là single hoặc multi (`createMultiToken<T>`) để tránh nhập nhằng.

## Ví dụ thực tế — health indicator {#a-real-example--health-indicators}

Module hệ sinh thái `titan-health` sử dụng multi-injection để bất kỳ
module nào cũng có thể đóng góp một chỉ báo (indicator) mà không cần thay đổi consumer:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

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

Thêm `PaymentsModule` vào module gốc sẽ tự động đưa chỉ báo vào
bộ tổng hợp sức khỏe. Gỡ bỏ module sẽ loại bỏ chỉ báo đó.
Không cần sửa đổi mã nguồn nào khác.

Tên token và cấu trúc chính xác thuộc quyền quản lý của `titan-health`;
mẫu trình bày ở trên là công thức multi-injection tổng quát.

## Các anti-pattern cần tránh {#anti-patterns}

- **Quên `multi: true`.** Nếu không có `multi: true` (hoặc `createMultiToken`
  kèm `{ multi: true }` tường minh trong `container.register`), lần đăng ký thứ hai
  sẽ ném lỗi `DuplicateRegistrationError` trừ khi truyền `{ override: true }`.
- **Dùng `@Inject` / `container.resolve` trên một multi-token.** Cả hai đều chỉ trả về
  provider đầu tiên (và `resolve` sẽ ném lỗi khi danh sách rỗng); hãy luôn dùng
  `@InjectAll` (từ `@omnitron-dev/titan/decorators`) và `container.resolveAll`.
- **Hành vi phụ thuộc vào thứ tự nhưng không quy định thứ tự tường minh.** `resolveAll` trả về
  một mảng mới ở mỗi lần gọi, sắp xếp theo thứ tự đăng ký. Nếu consumer của bạn giả định
  một thứ tự cụ thể, hãy mã hóa thứ tự đó ngay trong bản thân các provider (trường `priority`,
  bước sắp xếp) — đừng dựa dẫm vào sự trùng hợp của thứ tự import.
