---
sidebar_position: 2
id: "vi/titan/migrations/from-nestjs"
slug: "/vi/docs/titan/migrations/from-nestjs"
title: "Chuyển đổi từ NestJS"
description: "Ánh xạ từng khái niệm từ NestJS sang Titan."
locale: "vi"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "f83860b45298310f"
---

# Chuyển đổi từ NestJS {#from-nestjs}

NestJS và Titan cùng chia sẻ hướng tiếp cận dựa trên decorator và lấy
container làm trung tâm — hầu hết các khái niệm đều ánh xạ trực tiếp
sang nhau. Những khác biệt thực sự nằm ở chỗ Titan đưa ra các quyết định
thiết kế khác; trang này chỉ rõ những điểm đó để bạn không phải đi
ngược lại framework.

## Tổng quan nhanh {#at-a-glance}

| NestJS                              | Titan                                              | Ghi chú                              |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Cùng cấu trúc                        |
| `@Injectable()`                     | `@Injectable()`                                    | Giống nhau                           |
| `@Controller()`                     | `@Service({ name, version })`                      | Contract RPC, không phải route HTTP  |
| `@Get()` / `@Post()` v.v.           | `@Public()`                                        | Phơi bày độc lập với giao thức truyền tải |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Giống nhau                           |
| `@Optional()`                       | `@Optional()`                                      | Giống nhau                           |
| `@Global()`                         | `@Global()` + `global: true` trên DynamicModule    | Có sẵn cả hai                        |
| `OnModuleInit`                      | `OnInit` (`onInit()` trên provider)                | Tên hơi khác một chút                |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` trên provider) | Tên hơi khác một chút           |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Cấp module / app (không phải provider) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Cấp module / app (không phải provider) |
| `ModuleRef.get()`                   | `app.resolve(Token)` hoặc `container.resolve(Token)` | Cùng ý tưởng                       |
| `DynamicModule`                     | `DynamicModule`                                    | Cùng cấu trúc                        |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Cùng mẫu thiết kế                    |
| `HttpException` / `RpcException`    | `TitanError` và các lớp con                        | Hệ thống phân cấp khác nhau          |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (tích hợp sẵn)                      | Tương tự, gộp nhiều nguồn            |
| `Logger`                            | `LoggerService` (tích hợp sẵn dựa trên pino)       | 6 mức (`trace`..`fatal` + `silent`)  |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Cùng mẫu `@Cron` / `@Interval`       |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Đa tầng gốc (L1/L2)                  |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Ba thuật toán                        |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Phân tách khác nhau            |
| Guards (`@UseGuards`)               | `@Auth(...)` hoặc middleware qua Netron            | Bề mặt dành riêng cho xác thực       |
| Interceptors                        | RPC middleware (theo từng lời gọi) + DI middleware (theo từng lần phân giải) | Hai tầng tách biệt |
| Pipes (`@UsePipes`)                 | `@Contract(...)` cấp lớp (xác thực đầu vào RPC tự động) / `@Validate` với `ValidationMiddleware` | Schema Zod, không dùng class-validator |
| Filters (`@UseFilters`)             | Hệ phân cấp lớp lỗi + middleware                   | Lỗi là giá trị, không phải sự kiện   |

## Khác biệt lớn nhất — controller và service {#the-biggest-delta--controllers-vs-services}

Thay đổi tư duy lớn nhất: controller của NestJS gắn với HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). `@Service` của Titan **độc lập với giao thức
truyền tải**. Cùng một lớp service có thể được truy cập qua HTTP, WebSocket,
TCP và Unix — framework sẽ điều phối tới cùng một thân phương thức bất kể
giao thức nào.

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan — place @Contract above @Service for automatic Netron RPC input validation
const UsersContract = contract({ create: { input: CreateUserSchema } });

@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URL và ánh xạ tham số không còn là một phần của contract nữa.
Client gọi trực tiếp `users.findById('u_42')` — định dạng truyền trên
mạng là việc của framework.

→ Xem [Netron / Services](../netron/services.md) để nắm đầy đủ ngữ nghĩa
của contract.

## Lifecycle hook {#lifecycle-hooks}

| Interface của NestJS         | Tương đương trong Titan                                | Kích hoạt khi                           |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` trên `@Injectable` / `@Service`)  | Sau khi khởi tạo, trước khi start       |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Ngay khi `onInit` của provider hoàn tất |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Khi gọi `app.stop()` (`app.onStop()` trước, rồi `onDestroy()` của provider, rồi `onStop()` của module theo thứ tự ngược lại) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` trên provider) | Khi gọi `app.stop()` sau `app.onStop()` và **trước** `onStop(app)` của module |

Lưu ý rằng Nexus DI chỉ gọi `onInit()` và `onDestroy()` / `dispose()` trên
các provider `@Injectable()` / `@Service()` — hãy đặt `onStart(app)` và
`onStop(app)` trên các lớp `@Module` hoặc đăng ký callback
`app.onStart()` / `app.onStop()`. Cả `onStop(app)` của module lẫn
`app.onStop(() => ...)` đều không nhận `ShutdownReason`; hãy đăng ký lắng
nghe `app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`
khi bạn cần biết lý do tắt ứng dụng.

→ [Application / Vòng đời](../application/lifecycle.md)

## Xác thực dữ liệu — class-validator → Zod {#validation--class-validator--zod}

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

const UsersContract = contract({
  create: { input: CreateUserSchema },
});

@Contract(UsersContract)          // automatic Netron RPC input validation (400 INVALID_ARGUMENT)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
}
// For @Validate or output validation (422 ValidationError), wrap the service
// via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
```

Schema **chính là** kiểu dữ liệu. Không cần lớp DTO riêng; không cần hàng
loạt decorator; `z.infer` mang lại cho bạn kiểu chính xác tại thời điểm
biên dịch.

→ [Xác thực dữ liệu / Contract](../validation/contracts.md)

## Lỗi — exception filter → lỗi định kiểu {#errors--exception-filters--typed-errors}

NestJS bắt lỗi thông qua các filter:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: lỗi là các giá trị `TitanError` có kiểu rõ ràng; framework tuần tự
hóa chúng qua mạng với đầy đủ `code`, `httpStatus` và `details` nguyên vẹn.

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

Không cần lớp filter nào cả. Bản thân lớp lỗi chính là contract truyền tải.

→ [Lỗi](../errors/overview.md)

## Phạm vi DI {#di-scopes}

| Phạm vi NestJS     | Tương đương trong Titan (Nexus) |
| ------------------ | ------------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`               |
| `Scope.REQUEST`    | `Scope.Request`                 |
| `Scope.TRANSIENT`  | `Scope.Transient`               |
| (không có tương đương) | `Scope.Scoped`              |

Cộng thêm [tiêm phụ thuộc theo ngữ cảnh](../di/contextual-injection.md) của
Titan — một token, nhiều provider, được chọn theo từng ngữ cảnh request.
Đây là cơ chế gần nhất của Titan với provider theo phạm vi request của
NestJS nhưng bao quát rộng hơn (theo tenant, theo feature-flag, theo môi
trường).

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

Hoặc đăng ký RPC middleware ở phạm vi toàn cục. Middleware là một hàm thuần
`(ctx, next)` được đăng ký trên `MiddlewarePipeline` của HTTP server
(không có `netron.use()`); HTTP server đã nối sẵn phần xác thực — quá
trình khởi động ứng dụng sẽ bổ sung phần còn lại:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) và
[Netron / Xác thực](../netron/authentication.md)

## Tiện ích module {#module-helpers}

NestJS có các tiện ích như `Test.createTestingModule()` cho việc kiểm thử.
Trong Titan, hãy ghi đè một provider đã được module đăng ký bằng cách dùng
`app.register(token, def, { override: true })` trước `app.start()`, dùng
một module kiểm thử, hoặc dùng `createTestModule` từ
`@omnitron-dev/testing/titan` (lưu ý rằng
`Application.create({ providers })` thêm các provider gốc mà không có
`{ override: true }` và sẽ ném ra `DuplicateRegistrationError` đối với các
token đã được `modules` đăng ký trước đó):

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — register module, then override before start()
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(UsersModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();
```

→ [Kiểm thử / Ghi đè DI](../testing/di-overrides.md)

## Thứ tự chuyển đổi — khuyến nghị {#migration-order--recommended}

1. **Khởi động (Bootstrap).** Chuyển điểm vào ứng dụng sang
   `Application.create`; kết nối các provider cũ thông qua
   `providers: [[TOKEN, { useValue: ... }]]`.
2. **Một module.** Chọn một feature module ít rủi ro; chuyển đổi
   controller → `@Service`, DTO → Zod, guard → `@Auth`.
3. **Vòng đời (Lifecycle).** Đổi tên `OnModuleInit` → `OnInit`, v.v.
4. **Lỗi.** Thay thế các thực thể `HttpException` bằng namespace `Errors`.
5. **Cấu hình / ghi log.** Bỏ `@nestjs/config` và `Logger` — các thành phần
   tương đương tích hợp sẵn được nạp tự động.
6. **Lặp lại theo từng module.** Theo chiến lược strangler-fig — không thay
   đổi ồ ạt một lần.

## Những gì bạn nhận được {#what-you-gain}

- **RPC độc lập giao thức truyền tải.** Cùng một service chạy qua
  HTTP / WS / TCP / Unix mà không phải nhân bản handler.
- **Số liệu chuỗi thời gian gốc.** Không cần prom-client; tích hợp sẵn
  các backend lưu trữ.
- **Lỗi định kiểu xuyên suốt đầu-cuối.** Lỗi được truyền đi dưới dạng các
  thực thể `TitanError` có kiểu với `code`, `httpStatus` và `details` còn
  nguyên vẹn, thay vì mã trạng thái thô.
- **Các gói module tùy chọn.** Chỉ cài đặt module bạn chọn và các phụ thuộc
  được khai báo của nó. Bản thân nhân Titan đã bao gồm ghi log, xác thực
  dữ liệu và các giao thức truyền tải.

## Những điểm khác biệt (không phải tốt hơn hay tệ hơn, chỉ là khác) {#whats-different-not-better-or-worse-just-different}

- **Xác thực dùng Zod, không phải class-validator.** Nếu codebase của bạn
  phụ thuộc nặng vào các DTO gắn đầy decorator trên lớp, việc viết lại
  sẽ tốn công thực sự.
- **Không có ngữ nghĩa `@Get('/path')`.** Tư duy RPC-first nghĩa là thiết kế
  theo phương thức của service, không phải theo route URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (không có tham số lý do; đăng ký lắng nghe `ApplicationEvent.ShutdownStart`
  để nhận `{ reason, details }`)** — API hơi khác một chút.

## Xem thêm {#see-also}

- [Khái niệm / Nguyên tắc thiết kế](../concepts/design-principles.md)
- [Công thức / Ngăn xếp dịch vụ API](../recipes/api-service.md) — phiên
  bản Titan tương đương với REST API kinh điển của NestJS
