---
sidebar_position: 1
id: "vi/titan/modules-system/defining-modules"
slug: "/vi/docs/titan/modules-system/defining-modules"
title: "Định nghĩa Module"
description: "Đơn vị tổ hợp trong Titan — module là gì, cách thức tổ hợp và cách thiết kế hiệu quả."
locale: "vi"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "b2c522c391b4f57d"
---

# Định nghĩa Module {#defining-modules}

Module là đơn vị tổ hợp (unit of composition) trong Titan. Đó là một class có
decorator `@Module` dùng để khai báo ba tập hợp:

- **`providers`** — những gì module này *đóng góp* vào container.
- **`imports`** — những gì module này *phụ thuộc* từ các module khác.
- **`exports`** — những gì module này *cung cấp ra ngoài* cho các module import nó.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Đó là toàn bộ bề mặt giao tiếp đối với hầu hết các module.

## Quy tắc hiển thị {#the-visibility-rule}

Một provider có thể được nhìn thấy bởi:

1. **Các provider khác trong cùng module** — luôn luôn.
2. **Các provider trong các module import module này** — chỉ khi
   provider đó được liệt kê trong `exports`.

Một provider nằm trong `providers` nhưng không có trong `exports` sẽ mang tính **riêng tư trong module (module-private)**.
Nó có thể được inject bởi các service trong chính module này, nhưng một module khác
import module này sẽ không thể nhìn thấy nó.

```typescript
@Module({
  providers: [
    UsersService,         // exported below — public
    UsersRepository,      // not exported — private to this module
    UsersValidator,       // not exported — private
  ],
  exports: [UsersService],
})
export class UsersModule {}
```

Đây chính là quy tắc đóng gói mà các module trong bất kỳ hệ thống mô-đun hóa nào cũng mang lại
cho bạn. Hãy tận dụng nó. Một module export mọi thứ sẽ khó tái cấu trúc (refactor) hơn
nhiều so với một module chỉ export bề mặt công khai (public surface) của nó.

## Quy tắc tổ hợp {#the-composition-rule}

`imports` có tính bắc cầu một chiều: nếu `A` import `B`, thì `A`
có thể sử dụng các thành phần được export của `B`. Nó **không** tự động bắc cầu qua nhiều tầng — nếu `A`
import `B` và `B` import `C`, thì `A` không tự động nhìn thấy
các thành phần được export của `C`, trừ khi `B` re-export chúng.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Chỉ re-export khi bạn muốn *đóng gói* một dependency vào hợp đồng công khai (public contract) của mình.
Nếu không, các module sử dụng nên tự import trực tiếp những gì chúng cần.

## Một ví dụ hoàn chỉnh {#a-complete-example}

```typescript
import { Module, Service, Injectable, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LoggerModule, type LoggerService } from '@omnitron-dev/titan/module/logger';
import { ConfigModule, type ConfigService } from '@omnitron-dev/titan/module/config';

@Injectable()
class UsersRepository {
  constructor(private readonly config: ConfigService) {}
  async findById(id: string) { /* … */ }
}

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly logger: LoggerService,
  ) {}

  @Public()
  async findById(id: string) {
    this.logger.info({ id }, 'findById');
    return this.repo.findById(id);
  }
}

@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Đọc cấu trúc từ trên xuống dưới:

- `UsersRepository` có phạm vi riêng tư trong module. Nó giữ một
  `ConfigService` được inject (có thể nhìn thấy vì ta đã import `ConfigModule`).
- `UsersService` được export. Nó phụ thuộc vào `UsersRepository` (cùng
  module) và `LoggerService` (đã import).
- `UsersModule` export `UsersService` để các module khác khi import
  `UsersModule` có thể inject nó.

## Module gốc {#the-root-module}

Có một module đặc biệt: module mà bạn truyền vào `Application.create`. Đó là
**module gốc (root)**. Toàn bộ chuỗi `imports` bắc cầu từ module gốc sẽ tạo thành toàn bộ
container.

Một module gốc thường không có provider riêng của chính nó — nó chỉ tổ hợp
các module khác:

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

Đây là một quy ước rất chặt chẽ. Điều đó có nghĩa là module gốc chính là
bảng "manifest" của ứng dụng — mở `AppModule` ra là bạn sẽ thấy
ứng dụng được cấu thành từ những gì.

## Module tĩnh và module động {#static-vs-dynamic-modules}

Ví dụ trên là một **module tĩnh (static module)** — nó có cấu trúc cố định
được khai báo tại thời điểm định nghĩa class. Hầu hết các module trong codebase của bạn sẽ
là module tĩnh.

Một **module động (dynamic module)** được tạo bởi phương thức tĩnh `forRoot()` /
`forFeature()` trả về một `DynamicModule`. Các module động
nhận vào cấu hình:

```typescript
DatabaseModule.forRoot({
  connection: { dialect: 'postgres', connection: env.DATABASE_URL },
})
```

Xem [Module động](./dynamic-modules.md) để biết thêm chi tiết.

## Định danh module {#module-identity}

Các module được định danh bằng **tham chiếu class (class reference)**, chứ không phải bằng tên. Việc import
cùng một class module hai lần sẽ không làm gì thêm (no-op); framework sẽ tự động khử trùng lặp.
Việc import hai class *khác nhau* nhưng cùng export một class provider giống nhau
là một xung đột — container sẽ ném lỗi ngay tại thời điểm đăng ký
kèm theo thông báo lỗi rõ ràng.

Điều này có nghĩa là bạn không thể có hai `UsersModule` trong cùng một
ứng dụng. Nếu muốn tổ hợp hai service không liên quan nhau nhưng đều
quản lý "users", hãy đặt cho các module những cái tên khác nhau.

## Thiết kế hiệu quả {#designing-well}

Một vài nguyên tắc kinh nghiệm mang lại hiệu quả lớn khi codebase phát triển:

### Một module cho mỗi bounded context {#one-module-per-bounded-context}

Hãy nhóm các service theo khái niệm nghiệp vụ (domain concept) mà chúng phục vụ, chứ không theo tầng
kỹ thuật. `UsersModule` chứa `UsersService`, `UsersRepository`, và
`UsersValidator`. Nó **không** chứa `EmailService` ngay cả khi
module người dùng có gửi email chào mừng — phần đó thuộc về `NotificationsModule`,
và `UsersModule` sẽ import nó.

Một module phình to quá 5–10 provider thường thực chất là hai module
đang gộp làm một. Hãy tách nó ra.

### Giữ `exports` ở mức tối thiểu {#keep-exports-minimal}

Nếu một provider không cần phải hiển thị bên ngoài module, đừng
export nó. Bề mặt export nhỏ hơn sẽ dễ tái cấu trúc hơn.

### Tránh import vòng {#avoid-circular-imports}

Nếu `A` import `B` và `B` import `A`, cả hai module đều cần được
tái cấu trúc. Framework sẽ phát hiện điều này khi khởi động và ném lỗi kèm theo
đường dẫn vòng lặp rõ ràng. Các cách khắc phục phổ biến:

- Tách ra một module thứ ba mà cả `A` và `B` cùng phụ thuộc vào.
- Sử dụng một interface dùng chung trong một module riêng để cả hai cùng implement.

Xem [Phụ thuộc vòng](../di/circular-dependencies.md).

### Đóng gói các module hạ tầng liên quan bằng `forRoot` {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwtSecret: env.JWT_SECRET })` tốt hơn việc bắt mọi
nơi gọi phải tự nối `JwtSigner` và `JwtVerifier`. Hãy cung cấp một
điểm vào cấp cao (high-level entry point) để tổ hợp các provider cấp thấp.
