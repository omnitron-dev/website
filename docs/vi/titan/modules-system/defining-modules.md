---
sidebar_position: 1
id: "vi/titan/modules-system/defining-modules"
slug: "/vi/docs/titan/modules-system/defining-modules"
title: "Định nghĩa Module"
description: "Đơn vị cấu thành trong Titan — module là gì, cách tổ hợp các module và cách thiết kế hiệu quả."
locale: "vi"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "3d04a36975e5d779"
---

# Định nghĩa Module {#defining-modules}

Module là đơn vị cấu thành trong Titan. Đó là một class có decorator
`@Module` khai báo ba tập hợp:

- **`providers`** — những gì module này *đóng góp* vào container.
- **`imports`** — những gì module này *phụ thuộc vào* từ các module khác.
- **`exports`** — những gì module này *cung cấp ra bên ngoài* cho các module import nó.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Đó là toàn bộ giao diện bề mặt đối với hầu hết các module.

## Quy tắc phạm vi hiển thị {#the-visibility-rule}

Một provider sẽ hiển thị với:

1. **Các provider khác trong cùng một module** — luôn luôn.
2. **Các provider trong những module import module này** — chỉ khi
   provider đó được liệt kê trong `exports`.

Một provider nằm trong `providers` nhưng không nằm trong `exports` là **nội bộ của module (module-private)**.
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

Đây cũng chính là quy tắc đóng gói (encapsulation) mà các module trong mọi hệ thống mô-đun đều mang lại cho bạn.
Hãy tận dụng nó. Một module export mọi thứ sẽ khó tái cấu trúc (refactor) hơn
so với một module chỉ export phần giao diện công khai của mình.

## Quy tắc tổ hợp {#the-composition-rule}

`imports` có tính bắc cầu theo một chiều: nếu `A` import `B`, thì `A`
có thể sử dụng các `exports` của `B`. Nó **không** có tính bắc cầu xuyên qua nhiều cấp — nếu `A`
import `B` và `B` import `C`, thì `A` không tự động nhìn thấy
các `exports` của `C` trừ khi `B` re-export chúng.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Hãy re-export khi bạn muốn *đóng gói* một dependency vào hợp đồng công khai (public contract) của mình.
Nếu không, các module sử dụng nên trực tiếp import những gì chúng cần.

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
    this.logger.info('findById', { id });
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

- `UsersRepository` là nội bộ của module. Nó giữ một `ConfigService` đã được inject
  (hiển thị vì chúng ta đã import `ConfigModule`).
- `UsersService` được export. Nó phụ thuộc vào `UsersRepository` (cùng
  module) và `LoggerService` (được import).
- `UsersModule` export `UsersService` để các module khác khi import
  `UsersModule` có thể inject nó.

## Module gốc {#the-root-module}

Có một module đặc biệt: module mà bạn truyền vào `Application.create`. Đó là
**module gốc (root)**. Các `imports` bắc cầu của module gốc tạo thành toàn bộ
container.

Một module gốc thường không có provider riêng của chính nó — nó chỉ tổ hợp
các module khác:

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwt: { secret: env.JWT_SECRET } }),
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

Đây là một quy ước rất chặt chẽ. Nó có nghĩa là module gốc đóng vai trò như
"bản kê khai" (manifest) của ứng dụng — mở `AppModule` lên và bạn sẽ thấy
ứng dụng được cấu thành từ những gì.

## Module tĩnh và module động {#static-vs-dynamic-modules}

Ví dụ trên là một **module tĩnh (static module)** — nó có cấu trúc cố định
được khai báo tại thời điểm định nghĩa class. Hầu hết các module trong codebase của bạn sẽ
là module tĩnh.

Một **module động (dynamic module)** được tạo ra bởi một phương thức tĩnh `forRoot()` /
`forFeature()` trả về một `DynamicModule`. Các module động
nhận vào cấu hình:

```typescript
DatabaseModule.forRoot({ url: env.DATABASE_URL, dialect: 'postgres' })
```

Xem [Module động](./dynamic-modules.md) để biết thêm chi tiết.

## Danh tính của module {#module-identity}

Các module được nhận diện bằng **tham chiếu class**, không phải bằng tên. Việc import
cùng một class module hai lần là thao tác vô hại (no-op); framework sẽ tự động loại bỏ trùng lặp.
Việc import hai class *khác nhau* nhưng cùng export một class provider giống nhau
sẽ gây ra xung đột — container sẽ ném ra một lỗi rõ ràng tại thời điểm đăng ký.

Điều này có nghĩa là bạn không thể có hai `UsersModule` trong cùng một
ứng dụng. Nếu bạn muốn tổ hợp hai service không liên quan nhau mà cả hai đều
quản lý "users", hãy đặt tên khác nhau cho các module đó.

## Thiết kế hiệu quả {#designing-well}

Một vài nguyên tắc kinh nghiệm mang lại hiệu quả cao khi codebase phát triển lớn dần:

### Mỗi bounded context một module {#one-module-per-bounded-context}

Nhóm các service theo khái niệm nghiệp vụ (domain concept) mà chúng phục vụ, không phải theo tầng
kỹ thuật. `UsersModule` chứa `UsersService`, `UsersRepository`, và
`UsersValidator`. Nó **không** chứa `EmailService` ngay cả khi
module users gửi email chào mừng — thứ đó thuộc về `NotificationsModule`,
và `UsersModule` sẽ import nó.

Một module phát triển vượt quá 5–10 provider thường thực chất là hai module
đang ẩn dưới vỏ bọc của một module. Hãy tách nó ra.

### Giữ `exports` ở mức tối thiểu {#keep-exports-minimal}

Nếu một provider không cần hiển thị bên ngoài module, đừng
export nó. Bề mặt export càng nhỏ thì càng dễ tái cấu trúc.

### Tránh import vòng lặp {#avoid-circular-imports}

Nếu `A` import `B` và `B` import `A`, cả hai module cần được
tái cấu trúc lại. Framework sẽ phát hiện điều này khi khởi động và ném ra lỗi kèm theo
đường dẫn vòng lặp rõ ràng. Các cách khắc phục phổ biến:

- Tách ra một module thứ ba mà cả `A` và `B` cùng phụ thuộc vào.
- Sử dụng một interface dùng chung trong một module riêng biệt mà cả hai cùng triển khai.

Xem [Phụ thuộc vòng lặp](../di/circular-dependencies.md).

### Đóng gói các module hạ tầng liên quan với `forRoot` {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwt: { … } })` tốt hơn việc bắt mọi
bên gọi phải tự kết nối `JwtSigner` và `JwtVerifier`. Hãy cung cấp một
điểm truy cập cấp cao để tổ hợp sẵn các provider cấp thấp.
