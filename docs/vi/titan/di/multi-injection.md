---
sidebar_position: 5
id: "vi/titan/di/multi-injection"
slug: "/vi/docs/titan/di/multi-injection"
title: "Đa tiêm (Multi-injection)"
description: "Một token, nhiều provider — mẫu thiết kế chuẩn cho plugin, validator và chuỗi middleware."
locale: "vi"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# Đa tiêm (Multi-injection) {#multi-injection}

Multi-injection là một token đi kèm nhiều provider. Khi resolve token đó,
bạn sẽ nhận về một mảng chứa tất cả các provider đã đăng ký. Đây là nền tảng cho mọi mẫu plugin
hoặc registry trong Titan.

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

(`useExisting` cũng được chấp nhận ở runtime thông qua `defineExisting` / `@Module`,
trong khi `ProviderWithToken` định kiểu thuộc tính alias là `useToken`.)

Phía consumer sẽ inject mảng này bằng `@InjectAll` (hoặc `@InjectMany`) từ
`@omnitron-dev/titan/decorators` — **không dùng** `@Inject`, vì `@Inject` chỉ resolve
provider đầu tiên:

```typescript
// Import `Errors` from '@omnitron-dev/titan/errors'
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) {
        throw Errors.validation([{ field: v.name, message: `${v.name} failed` }]);
      }
    }
    // …
  }
}
```

Mảng trả về chứa mọi provider đã đăng ký với `VALIDATORS`,
theo đúng thứ tự chúng được đăng ký. Các bản đăng ký multi-provider không phải transient
sẽ nhận key cache `Symbol` riêng tư để nhiều provider trên cùng một token
(hoặc xuyên suốt các container cha) không bao giờ xung đột trong `instances` hay
`scopedInstances`; `resolveAll` và `resolveMany` trao cho container con
quyền sở hữu các tài nguyên scoped/request kế thừa trong khi vẫn giữ singleton trên
container thực hiện đăng ký. Các validator mới trong các module mới
có thể gắn vào mà không cần sửa đổi consumer.

> **Sử dụng `@InjectAll` / `resolveAll` — không dùng `@Inject` / `resolve`:**
> `@InjectAll(token)` và `@InjectMany(token)` được export từ
> `@omnitron-dev/titan/decorators` (không phải từ root `@omnitron-dev/titan`).
> Khi gọi bằng code, hãy dùng `container.resolveAll(VALIDATORS)` — dùng
> `container.resolve(VALIDATORS)` thông thường sẽ **chỉ** resolve provider được đăng ký
> **đầu tiên**. Khi đăng ký bằng code trên một non-multi token, hãy truyền
> `{ multi: true }` làm tham số thứ ba cho `container.register(token, provider, { multi: true })`
> (hoặc tạo token bằng `createMultiToken<T>(name)`).

## Tại sao điều này quan trọng {#why-this-matters}

Cách tiếp cận thay thế — một registry do consumer tự duy trì — sẽ tạo ra sự phụ thuộc chéo giữa consumer
và bên đóng góp. Thêm một validator mới đồng nghĩa với việc phải sửa consumer.
Với multi-injection, consumer chỉ phụ thuộc vào một token; các bên đóng góp
cũng phụ thuộc vào token đó. Hai bên không bao giờ phải biết trực tiếp về nhau.

Mẫu thiết kế này phù hợp với các điểm mở rộng do ứng dụng sở hữu, nơi
nhiều feature module đóng góp các implementation mà không cần chỉnh sửa
service tiêu thụ:

- **Input/domain validator** — các feature module đăng ký quy tắc,
  application service chạy tất cả chúng.
- **Plugin hook hoặc audit sink** — các module đóng góp observer,
  một dispatcher sẽ phân phối đến mọi handler đã đăng ký.
- **Report/export formatter** — các module đóng góp formatter
  được đánh khóa theo định dạng đầu ra, một exporter thu thập chúng thông qua `@InjectAll`.

(Các hệ thống con tích hợp sẵn của Titan như `titan-health`, Netron RPC
middleware và event handler sử dụng tùy chọn module tường minh hoặc
các API decorator/registry thay vì DI multi-injection token.)

## Multi-token xuyên module {#cross-module-multi-tokens}

Multi-token có thể kết hợp xuyên suốt các module. Nếu module A đăng ký hai
provider và module B đăng ký một provider, consumer import cả hai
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

Sự tích lũy này chính là quá trình kết hợp ở runtime của `imports`. Bỏ
`ExtraValidatorsModule` khỏi root, và `SignupService` sẽ chỉ thấy
các validator cốt lõi — không cần thay đổi bất kỳ đoạn code nào khác.

## Thứ tự {#order}

Các provider được đăng ký theo thứ tự mà module của chúng được phát hiện, tuân theo
đồ thị `imports`. Bên trong một module, việc đăng ký tuân theo
thứ tự trong `providers`. Kết quả mang tính tất định nhưng gắn liền với
thứ tự import, vì vậy nếu thứ tự là yếu tố quan trọng (chẳng hạn như chuỗi middleware),
hãy thể hiện nó một cách tường minh:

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

Khi chưa có provider nào được đăng ký cho `VALIDATORS`, `container.resolveAll(VALIDATORS)`
trả về một mảng rỗng `[]` (trong khi `container.resolve(VALIDATORS)` ném ra lỗi
`DependencyNotFoundError`). Luôn sử dụng `resolveAll` / `@InjectAll` để trường hợp
không có bên đóng góp nào vẫn hoạt động trơn tru:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Trộn lẫn multi và single {#mixing-multi-and-single}

Việc đăng ký một provider `multi: true` cho một token đã có sẵn một bản đăng ký
single sẽ chuyển đổi bản đăng ký của token đó thành một danh sách multi-provider
chứa cả provider ban đầu lẫn provider mới (không ném lỗi).
Việc đăng ký một provider single *thứ hai* mà không có `multi: true` (và không có
`{ override: true }`) sẽ ném ra `DuplicateRegistrationError`. Hãy giữ mỗi token
nhất quán là single hoặc multi (`createMultiToken<T>`) để tránh nhập nhằng.

## Ví dụ thực tế — plugin ứng dụng / audit registry {#a-real-example--health-indicators}

Giả sử ứng dụng của bạn cho phép các domain module độc lập đóng góp
các plugin audit-sink hoặc export mà không cần sửa đổi service trung tâm
(lưu ý: `titan-health` đăng ký các indicator một cách tường minh qua
`HealthModule.forRoot({ indicators })`, `HealthModule.forFeature([...])`,
hoặc `healthService.registerIndicator(...)` thay vì dùng một DI multi-token):

```typescript
import { Injectable, Module } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

interface IAuditSink {
  write(event: { action: string; actorId: string }): Promise<void>;
}

const AUDIT_SINKS = createMultiToken<IAuditSink>('AuditSink');

@Injectable()
class BillingAuditSink implements IAuditSink {
  async write(_event: { action: string; actorId: string }) { /* … */ }
}

@Module({
  providers: [
    BillingAuditSink,
    { provide: AUDIT_SINKS, useToken: BillingAuditSink, multi: true },
  ],
  exports: [AUDIT_SINKS],
})
class BillingAuditModule {}
```

Việc thêm `BillingAuditModule` vào root module sẽ đóng góp
`BillingAuditSink` cho bất kỳ service nào inject `@InjectAll(AUDIT_SINKS)`.
Gỡ bỏ module này sẽ loại bỏ sink đó mà không cần thay đổi gì ở consumer.

## Các anti-pattern cần tránh {#anti-patterns}

- **Quên `multi: true`.** Nếu không có `multi: true` (hoặc `createMultiToken`
  kèm `{ multi: true }` tường minh trên `container.register`), lần đăng ký thứ hai
  sẽ ném `DuplicateRegistrationError` trừ khi có truyền `{ override: true }`.
- **Dùng `@Inject` / `container.resolve` trên một multi-token.** Cả hai đều chỉ trả về
  provider đầu tiên (và `resolve` sẽ ném lỗi khi rỗng); hãy luôn dùng
  `@InjectAll` (từ `@omnitron-dev/titan/decorators`) và `container.resolveAll`.
- **Hành vi phụ thuộc vào thứ tự nhưng không sắp xếp tường minh.** `resolveAll` trả về
  một mảng mới ở mỗi lần gọi, được xếp theo thứ tự đăng ký. Nếu consumer của bạn giả định
  một thứ tự cụ thể, hãy mã hóa thứ tự đó ngay trong chính các provider (trường `priority`,
  bước sort) — đừng phụ thuộc vào sự trùng hợp của thứ tự import.
