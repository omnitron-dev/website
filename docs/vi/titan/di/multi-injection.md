---
sidebar_position: 5
id: "vi/titan/di/multi-injection"
slug: "/vi/docs/titan/di/multi-injection"
title: "Đa tiêm phụ thuộc (Multi-injection)"
description: "Một token, nhiều provider — mẫu thiết kế chuẩn cho plugin, validator và chuỗi middleware."
locale: "vi"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "eae7cd9002252d86"
---

# Đa tiêm phụ thuộc (Multi-injection) {#multi-injection}

Đa tiêm phụ thuộc là một token đi cùng nhiều provider. Khi phân giải (resolve) token đó, hệ thống sẽ trả về một mảng chứa toàn bộ các provider này. Đây là nền tảng cho mọi mẫu thiết kế plugin hoặc registry trong Titan.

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

(`useExisting` cũng được chấp nhận tại runtime thông qua `defineExisting` / `@Module`, trong khi `ProviderWithToken` định kiểu thuộc tính bí danh là `useToken`.)

Bên sử dụng (consumer) sẽ tiêm mảng này bằng `@InjectAll` (hoặc `@InjectMany`) từ `@omnitron-dev/titan/decorators` — **không dùng** `@Inject`, vì `@Inject` chỉ phân giải provider đầu tiên:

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

Mảng này chứa mọi provider đã đăng ký với `VALIDATORS`, theo đúng thứ tự đăng ký. Các bản đăng ký đa provider không phải transient sẽ được cấp các khóa cache `Symbol` riêng biệt để nhiều provider trên cùng một token (hoặc giữa các container tổ tiên) không bao giờ xung đột trong `instances` hay `scopedInstances`; `resolveAll` và `resolveMany` trao quyền sở hữu các tài nguyên scoped/request được kế thừa cho container con trong khi vẫn giữ các singleton trên container đã đăng ký. Các validator mới trong những module mới có thể gắn vào mà không cần sửa đổi bên sử dụng.

> **Dùng `@InjectAll` / `resolveAll` — không dùng `@Inject` / `resolve`:**
> `@InjectAll(token)` và `@InjectMany(token)` được export từ
> `@omnitron-dev/titan/decorators` (không phải từ gói gốc `@omnitron-dev/titan`).
> Khi gọi bằng code, hãy dùng `container.resolveAll(VALIDATORS)` — gọi
> `container.resolve(VALIDATORS)` thông thường sẽ **chỉ** phân giải provider
> được đăng ký đầu tiên. Khi đăng ký bằng code trên một token không phải multi,
> hãy truyền `{ multi: true }` làm đối số thứ ba cho `container.register(token, provider, { multi: true })`
> (hoặc tạo token bằng `createMultiToken<T>(name)`).

## Tại sao điều này quan trọng {#why-this-matters}

Cách thay thế — một registry do bên sử dụng tự duy trì — sẽ tạo ra sự phụ thuộc chặt chẽ giữa bên sử dụng và bên đóng góp. Thêm một validator mới đồng nghĩa với việc phải sửa bên sử dụng. Với đa tiêm phụ thuộc, bên sử dụng phụ thuộc vào một token; các bên đóng góp cũng phụ thuộc vào token đó. Cả hai không bao giờ phụ thuộc trực tiếp vào nhau.

Đây là cốt lõi của mọi điểm mở rộng (extensibility seam) trong Titan:

- **Health indicator** — các module đóng góp, bộ tổng hợp (aggregator) tiêu thụ.
- **DI middleware** — các module đóng góp, container tiêu thụ.
- **Netron RPC middleware** — các module đóng góp, Netron tiêu thụ.
- **Tác vụ theo pha vòng đời (Lifecycle phase tasks)** — các module đóng góp, bộ điều phối tiêu thụ.
- **Trình xử lý sự kiện tùy chỉnh (Custom event handlers)** — các module đóng góp, event bus tiêu thụ.

Tất cả chúng đều sử dụng đa tiêm phụ thuộc ở bên dưới.

## Multi-token xuyên suốt các module {#cross-module-multi-tokens}

Multi-token có thể kết hợp qua nhiều module. Nếu module A đăng ký hai provider và module B đăng ký một provider, bên sử dụng import cả hai sẽ nhận được cả ba:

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

Sự tích lũy này chính là kết quả kết hợp tại runtime của `imports`. Khi bỏ `ExtraValidatorsModule` khỏi module gốc, `SignupService` sẽ chỉ thấy các validator cốt lõi — không cần thay đổi bất kỳ đoạn code nào khác.

## Thứ tự {#order}

Các provider được đăng ký theo thứ tự phát hiện module, tức là đi theo đồ thị `imports`. Bên trong một module, việc đăng ký tuân theo thứ tự trong `providers`. Kết quả là nhất quán (deterministic) nhưng phụ thuộc vào thứ tự import, vì vậy nếu thứ tự có ý nghĩa quan trọng (ví dụ như chuỗi middleware), hãy định nghĩa thứ tự một cách tường minh:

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

Khi không có provider nào được đăng ký cho `VALIDATORS`, `container.resolveAll(VALIDATORS)` trả về một mảng rỗng `[]` (trong khi `container.resolve(VALIDATORS)` sẽ ném ra `DependencyNotFoundError`). Luôn sử dụng `resolveAll` / `@InjectAll` để trường hợp không có bên đóng góp vẫn hoạt động gọn gàng:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Trộn lẫn multi và single {#mixing-multi-and-single}

Khi đăng ký một provider có `multi: true` cho một token đã có bản đăng ký đơn trước đó, bản đăng ký của token sẽ được chuyển thành danh sách đa provider chứa cả provider gốc lẫn provider mới (không ném lỗi). Tuy nhiên, việc đăng ký một provider đơn *thứ hai* mà không có `multi: true` (và không có `{ override: true }`) sẽ ném ra `DuplicateRegistrationError`. Hãy giữ mỗi token nhất quán là single hoặc multi (`createMultiToken<T>`) để tránh nhập nhằng.

## Ví dụ thực tế — health indicator {#a-real-example--health-indicators}

Module hệ sinh thái `titan-health` sử dụng đa tiêm phụ thuộc để bất kỳ module nào cũng có thể đóng góp một indicator mà không cần thay đổi bên sử dụng:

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

Thêm `PaymentsModule` vào module gốc sẽ tự động thêm indicator vào bộ tổng hợp trạng thái sức khỏe (health aggregator). Gỡ module ra thì indicator cũng biến mất. Không cần sửa bất kỳ code nào khác.

Tên token và cấu trúc chính xác thuộc quyền sở hữu của `titan-health`; mẫu minh họa ở trên là công thức tổng quát của đa tiêm phụ thuộc.

## Các anti-pattern cần tránh {#anti-patterns}

- **Quên `multi: true`.** Nếu không có `multi: true` (hoặc `createMultiToken` kèm `{ multi: true }` tường minh khi gọi `container.register`), lần đăng ký thứ hai sẽ ném `DuplicateRegistrationError` trừ khi bạn truyền `{ override: true }`.
- **Dùng `@Inject` / `container.resolve` trên một multi-token.** Cả hai đều chỉ trả về provider đầu tiên (và `resolve` sẽ ném lỗi khi danh sách rỗng); luôn dùng `@InjectAll` (từ `@omnitron-dev/titan/decorators`) và `container.resolveAll`.
- **Hành vi phụ thuộc thứ tự mà không sắp xếp tường minh.** `resolveAll` trả về một mảng mới ở mỗi lần gọi, sắp xếp theo thứ tự đăng ký. Nếu bên sử dụng kỳ vọng một thứ tự cụ thể, hãy mã hóa thứ tự đó ngay trong bản thân các provider (ví dụ trường `priority` và bước sắp xếp) — đừng dựa vào sự ngẫu nhiên của thứ tự import.
