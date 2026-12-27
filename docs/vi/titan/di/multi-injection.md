---
sidebar_position: 5
id: "vi/titan/di/multi-injection"
slug: "/vi/docs/titan/di/multi-injection"
title: "Đa tiêm phụ thuộc"
description: "Một token, nhiều provider — mẫu thiết kế chuẩn cho plugin, trình kiểm tra hợp lệ và chuỗi middleware."
locale: "vi"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# Đa tiêm phụ thuộc {#multi-injection}

Đa tiêm phụ thuộc (multi-injection) là một token có nhiều provider. Khi phân giải token đó, kết quả trả về là một mảng chứa tất cả các provider đã đăng ký. Đây là nền tảng cho mọi mẫu thiết kế plugin hoặc registry trong Titan.

## Mẫu cơ bản {#the-basic-pattern}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createToken<IValidator[]>('Validators');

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
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

Phía sử dụng (consumer) sẽ tiêm mảng này vào:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@Inject(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

Mảng này chứa mọi provider đã được đăng ký với `VALIDATORS`, theo đúng thứ tự chúng được đăng ký. Các trình kiểm tra hợp lệ (validator) mới trong những module mới sẽ tự động gắn vào mà không cần thay đổi phía sử dụng.

> Titan cũng cung cấp sẵn decorator `@InjectAll(token)` chuyên dụng (`@omnitron-dev/titan`) để phân giải tường minh *tất cả* các provider được gắn vào một token thành một mảng — hãy dùng nó khi bạn muốn ý định tại vị trí tiêm phụ thuộc thật rõ ràng, không gây hiểu nhầm.

## Tại sao điều này quan trọng {#why-this-matters}

Giải pháp thay thế — một registry do chính phía sử dụng tự quản lý — sẽ tạo ra sự gắn kết chặt chẽ giữa phía sử dụng và các thành phần đóng góp. Thêm một validator mới đồng nghĩa với việc phải chỉnh sửa code của phía sử dụng. Với đa tiêm phụ thuộc, phía sử dụng phụ thuộc vào một token; các thành phần đóng góp cũng phụ thuộc vào token đó. Hai bên không bao giờ phụ thuộc trực tiếp vào nhau.

Đây là cốt lõi của mọi điểm mở rộng trong Titan:

- **Health indicator** — các module đóng góp, bộ tổng hợp tiêu thụ.
- **DI middleware** — các module đóng góp, container tiêu thụ.
- **Netron RPC middleware** — các module đóng góp, Netron tiêu thụ.
- **Tác vụ pha vòng đời (Lifecycle phase tasks)** — các module đóng góp, bộ điều phối tiêu thụ.
- **Trình xử lý sự kiện tùy chỉnh** — các module đóng góp, event bus tiêu thụ.

Tất cả đều sử dụng đa tiêm phụ thuộc ở bên dưới.

## Multi-token xuyên module {#cross-module-multi-tokens}

Các multi-token có thể kết hợp qua nhiều module. Nếu module A đăng ký hai provider và module B đăng ký một provider, một phía sử dụng import cả hai module sẽ nhận được cả ba:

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

Sự tích lũy này chính là sự kết hợp tại thời điểm chạy (runtime) của `imports`. Chỉ cần bỏ `ExtraValidatorsModule` khỏi module gốc, `SignupService` sẽ chỉ thấy các validator cốt lõi — không cần thay đổi bất kỳ dòng code nào khác.

## Thứ tự {#order}

Các provider được đăng ký theo thứ tự module chứa chúng được khám phá, tuân theo đồ thị `imports`. Bên trong một module, việc đăng ký tuân theo thứ tự trong `providers`. Kết quả mang tính tất định nhưng gắn liền với thứ tự import, vì vậy nếu thứ tự thực sự quan trọng (ví dụ như chuỗi middleware), hãy định nghĩa thứ tự đó một cách tường minh:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@Inject(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## Mảng rỗng tùy chọn {#optional-empty-arrays}

Nếu không có provider nào được đăng ký, việc phân giải một multi-token sẽ trả về một mảng rỗng — không phải `undefined`, và không ném ra lỗi. Điều này giúp phía sử dụng có thể viết code xử lý trường hợp không có thành phần nào đóng góp một cách tự nhiên:

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## Kết hợp multi và single {#mixing-multi-and-single}

Một token chỉ có thể là multi hoặc single. Bạn không thể đăng ký một provider không có `multi: true` và một provider khác có `multi: true` cho cùng một token — framework sẽ ném lỗi ngay tại thời điểm đăng ký.

Nếu bạn cần mẫu "ưu tiên cái đầu tiên" ("first one wins"), hãy dùng một single token thông thường kết hợp với `useExisting` để đặt alias tới triển khai được chọn. Nếu bạn cần mẫu "lấy tất cả", hãy dùng multi.

## Ví dụ thực tế — health indicator {#a-real-example--health-indicators}

Module hệ sinh thái `titan-health` sử dụng đa tiêm phụ thuộc để bất kỳ module nào cũng có thể đóng góp một indicator mà không cần thay đổi phía tiêu thụ:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createToken<IHealthIndicator[]>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useExisting: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

Thêm `PaymentsModule` vào module gốc sẽ thêm indicator đó vào bộ tổng hợp trạng thái (health aggregator). Gỡ bỏ module sẽ loại bỏ indicator đó. Không cần thay đổi bất kỳ đoạn code nào khác.

Tên token và cấu trúc chính xác thuộc quyền quản lý của `titan-health`; mẫu được minh họa ở trên chính là công thức đa tiêm phụ thuộc tổng quát.

## Những lỗi phổ biến (Anti-pattern) {#anti-patterns}

- **Quên `multi: true`.** Nếu thiếu tùy chọn này, lần đăng ký thứ hai sẽ ghi đè lên lần đầu tiên. Triệu chứng: chỉ có một provider xuất hiện trong mảng.
- **Thay đổi (mutate) mảng đã phân giải.** Container không thực hiện sao chép phòng vệ (defensive copy). Việc sửa đổi trực tiếp mảng trả về sẽ làm thay đổi kết quả phân giải đang được cache. Hãy coi các mảng đã phân giải là chỉ đọc (read-only).
- **Hành vi phụ thuộc thứ tự nhưng không sắp xếp tường minh.** Nếu phía sử dụng của bạn giả định một thứ tự cụ thể, hãy mã hóa thứ tự đó ngay trong bản thân các provider (trường `priority`, bước sắp xếp) — đừng dựa vào sự trùng hợp ngẫu nhiên của thứ tự import.
