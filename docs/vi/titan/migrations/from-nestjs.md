---
sidebar_position: 2
id: "vi/titan/migrations/from-nestjs"
slug: "/vi/docs/titan/migrations/from-nestjs"
title: "Chuyển đổi từ NestJS"
description: "Ánh xạ từng khái niệm từ NestJS sang Titan."
locale: "vi"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "91e8ac96e1358ea2"
---

# Chuyển đổi từ NestJS {#from-nestjs}

NestJS và Titan cùng chia sẻ hướng tiếp cận dựa trên decorator và lấy container làm trung tâm — hầu hết các khái niệm đều ánh xạ trực tiếp. Những khác biệt thực sự nằm ở chỗ Titan đưa ra các quyết định thiết kế khác; trang này chỉ rõ những điểm đó để bạn không phải vật lộn với framework.

## Tổng quan nhanh {#at-a-glance}

| NestJS                              | Titan                                              | Ghi chú                              |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Cùng cấu trúc                        |
| `@Injectable()`                     | `@Injectable()`                                    | Tương tự                             |
| `@Controller()`                     | `@Service({ name, version })`                      | Hợp đồng RPC, không phải HTTP route  |
| `@Get()` / `@Post()` v.v.           | `@Public()`                                        | Khai báo công khai độc lập với giao thức truyền tải |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Tương tự                             |
| `@Optional()`                       | `@Optional()`                                      | Tương tự                             |
| `@Global()`                         | `@Global()` + `global: true` trên DynamicModule    | Hỗ trợ cả hai cách                   |
| `OnModuleInit`                      | `OnInit` (`onInit()` trên các provider)            | Tên hơi khác một chút                |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` trên các provider) | Tên hơi khác một chút       |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Cấp module / ứng dụng (không phải provider) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Cấp module / ứng dụng (không phải provider) |
| `ModuleRef.get()`                   | `app.resolve(Token)` hoặc `container.resolve(Token)` | Cùng ý tưởng                       |
| `DynamicModule`                     | `DynamicModule`                                    | Cùng cấu trúc                        |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Cùng mẫu thiết kế                    |
| `HttpException` / `RpcException`    | `TitanError` và các lớp con                        | Hệ thống phân cấp khác               |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (tích hợp sẵn)                      | Tương tự, gộp từ nhiều nguồn         |
| `Logger`                            | `LoggerService` (tích hợp sẵn, dựa trên pino)      | 6 cấp độ (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Cùng mẫu `@Cron` / `@Interval`       |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Đa tầng gốc (L1/L2)                  |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Ba thuật toán                        |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Cách phân tách khác            |
| Guards (`@UseGuards`)               | `@Auth(...)` hoặc middleware qua Netron            | Bề mặt chuyên biệt cho xác thực      |
| Interceptors                        | RPC middleware (theo mỗi lời gọi) + DI middleware (theo mỗi lần phân giải) | Hai tầng tách biệt |
| Pipes (`@UsePipes`)                 | `@Validate({ input: schema })` / `@Contract(...)`  | Dùng schema Zod, không dùng class-validator |
| Filters (`@UseFilters`)             | Hệ thống phân cấp lớp lỗi + middleware             | Lỗi là giá trị, không phải sự kiện   |

## Điểm khác biệt lớn nhất — controller so với service {#the-biggest-delta--controllers-vs-services}

Sự thay đổi tư duy lớn nhất: các controller trong NestJS gắn với HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). `@Service` của Titan **độc lập với giao thức
truyền tải**. Cùng một lớp service có thể được truy cập qua HTTP, WebSocket,
TCP và Unix — framework sẽ điều phối đến cùng một thân phương thức bất kể
giao thức.

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URL và việc ánh xạ tham số không còn là một phần của hợp đồng.
Client gọi trực tiếp `users.findById('u_42')` — định dạng truyền qua mạng
là việc do framework đảm nhiệm.

→ Xem [Netron / Services](../netron/services.md) để nắm đầy đủ
ngữ nghĩa hợp đồng.

## Các hook vòng đời {#lifecycle-hooks}

| Giao diện NestJS             | Tương đương trong Titan                                | Kích hoạt khi                           |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` trên `@Injectable` / `@Service`)  | Sau khi khởi tạo, trước khi khởi chạy   |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Sau khi `onInit` của các provider hoàn tất |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Khi gọi `app.stop()` (theo thứ tự ngược lại) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` trên các provider) | Giai đoạn hủy cuối cùng của DI container |

Lưu ý rằng Nexus DI chỉ gọi `onInit()` và `onDestroy()` / `dispose()` trên
các provider `@Injectable()` / `@Service()` — hãy đặt `onStart(app)` và `onStop(app)`
trên các lớp `@Module` hoặc đăng ký các callback `app.onStart()` / `app.onStop()`.
Cả `onStop(app)` của module lẫn `app.onStop(() => ...)` đều không nhận
`ShutdownReason`; hãy đăng ký lắng nghe
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` khi bạn
cần biết lý do tắt ứng dụng.

→ [Application / Lifecycle](../application/lifecycle.md)

## Kiểm định dữ liệu — class-validator → Zod {#validation--class-validator--zod}

NestJS thường sử dụng `class-validator` + `class-transformer`:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan sử dụng Zod (được export lại từ `@omnitron-dev/titan/validation`):

```typescript
// Titan — schema-first
const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
});

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
```

Schema **chính là** kiểu dữ liệu. Không cần lớp DTO riêng biệt; không cần
hàng loạt decorator rườm rà; `z.infer` mang lại cho bạn các kiểu chính xác tại thời điểm biên dịch.

→ [Validation / Contracts](../validation/contracts.md)

## Lỗi — exception filter → lỗi có định kiểu {#errors--exception-filters--typed-errors}

NestJS bắt lỗi thông qua filter:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: lỗi là giá trị; framework tuần tự hóa chúng qua
mạng mà vẫn giữ nguyên lớp của lỗi.

```typescript
// Titan
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

throw Errors.notFound('user', id);

// On the client:
try { await users.findById('missing'); }
catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) { /* handle */ }
}
```

Không cần các lớp filter. Lớp lỗi chính là hợp đồng truyền tải.

→ [Errors](../errors/overview.md)

## Các phạm vi DI {#di-scopes}

| Phạm vi NestJS     | Tương đương trong Titan (Nexus) |
| ------------------ | ------------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`               |
| `Scope.REQUEST`    | `Scope.Request`                 |
| `Scope.TRANSIENT`  | `Scope.Transient`               |
| (không có tương đương) | `Scope.Scoped`              |

Ngoài ra còn có [tiêm phụ thuộc theo ngữ cảnh](../di/contextual-injection.md) của Titan —
một token, nhiều provider, được chọn theo từng ngữ cảnh request. Đây là
tính năng gần nhất của Titan so với provider theo phạm vi request của NestJS nhưng
bao quát được nhiều trường hợp hơn (theo tenant, theo feature flag, theo môi trường).

## Guard / middleware {#guards--middleware}

NestJS:

```typescript
@UseGuards(JwtAuthGuard)
@Get(':id')
async findById(@Param('id') id: string) { /* … */ }
```

Titan:

```typescript
@Public()
@Auth({ roles: ['user'] })
async findById(id: string) { /* … */ }
```

Hoặc đăng ký RPC middleware ở phạm vi toàn cục. Middleware là một hàm
`(ctx, next)` thuần túy được đăng ký trên `MiddlewarePipeline` của HTTP server
(không có `netron.use()`); HTTP server đã tự đấu nối phần xác thực —
quá trình bootstrap ứng dụng sẽ bổ sung phần còn lại:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) và
[Netron / Authentication](../netron/authentication.md)

## Các tiện ích hỗ trợ module {#module-helpers}

NestJS có các tiện ích như `Test.createTestingModule()` cho việc kiểm thử.
Titan ghi đè một provider bằng cách đăng ký nó **sau cùng** — truyền
mảng tuple `providers` vào `Application.create`; các phần tử được đấu nối
sau các provider của chính module đó, vì vậy lượt đăng ký sau cùng cho một
token sẽ được ưu tiên áp dụng:

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — providers are [token, providerDefinition] tuples
const app = await Application.create({
  modules:                 [UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

→ [Testing / DI Overrides](../testing/di-overrides.md)

## Thứ tự chuyển đổi — khuyến nghị {#migration-order--recommended}

1. **Bootstrap.** Chuyển điểm khởi chạy vào `Application.create`;
   kết nối các provider cũ thông qua `providers: [[TOKEN, { useValue: ... }]]`.
2. **Một module.** Chọn một module tính năng ít rủi ro; chuyển
   controller → `@Service`, DTO → Zod, guard → `@Auth`.
3. **Vòng đời.** Đổi tên `OnModuleInit` → `OnInit`, v.v.
4. **Lỗi.** Thay thế các thực thể `HttpException` bằng namespace
   `Errors`.
5. **Cấu hình / ghi log.** Bỏ `@nestjs/config` và `Logger` —
   các thành phần tương đương tích hợp sẵn được nạp tự động.
6. **Lặp lại theo từng module.** Áp dụng mẫu Strangler-fig — không thay thế ồ ạt một lần.

## Những gì bạn nhận được {#what-you-gain}

- **RPC độc lập với giao thức truyền tải.** Cùng một service chạy qua HTTP / WS / TCP /
  Unix mà không phải nhân bản handler.
- **Metric chuỗi thời gian tích hợp sẵn.** Không cần prom-client; có sẵn các backend
  lưu trữ tích hợp.
- **Lỗi định kiểu từ đầu đến cuối.** Lỗi được truyền đi dưới dạng lớp, không
  chỉ là mã trạng thái.
- **Các gói module tùy chọn.** Chỉ cài đặt module được chọn và các phụ thuộc
  đã khai báo của nó. Bản thân lõi Titan đã bao gồm ghi log, kiểm định dữ liệu và các giao thức truyền tải.

## Những điểm khác biệt (không phải tốt hơn hay tệ hơn, chỉ là khác) {#whats-different-not-better-or-worse-just-different}

- **Kiểm định dữ liệu dùng Zod, không phải class-validator.** Nếu codebase của bạn
  dùng dày đặc các DTO trang trí bằng decorator trên class, việc viết lại sẽ tốn công sức đáng kể.
- **Không có ngữ nghĩa `@Get('/path')`.** Tư duy ưu tiên RPC đồng nghĩa với việc suy nghĩ theo
  phương thức của service, không phải route URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (không có tham số lý do; hãy đăng ký lắng nghe `ApplicationEvent.ShutdownStart` để nhận
  `{ reason, details }`)** — API hơi khác một chút.

## Xem thêm {#see-also}

- [Concepts / Design Principles](../concepts/design-principles.md)
- [Recipes / API service stack](../recipes/api-service.md) — giải pháp
  tương đương trong Titan cho REST API chuẩn mực của NestJS
