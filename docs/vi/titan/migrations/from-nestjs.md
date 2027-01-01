---
sidebar_position: 2
id: "vi/titan/migrations/from-nestjs"
slug: "/vi/docs/titan/migrations/from-nestjs"
title: "Chuyển đổi từ NestJS"
description: "Ánh xạ từng khái niệm từ NestJS sang Titan."
locale: "vi"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "eea3e8ea4c526f76"
---

# Chuyển đổi từ NestJS {#from-nestjs}

NestJS và Titan cùng chia sẻ cách tiếp cận hướng decorator và lấy container làm trung tâm — hầu hết các khái niệm đều ánh xạ trực tiếp sang nhau. Những điểm khác biệt thực sự nằm ở các quyết định thiết kế riêng của Titan; trang này chỉ rõ những khác biệt đó để bạn không phải loay hoay đối đầu với framework.

## Tổng quan nhanh {#at-a-glance}

| NestJS                              | Titan                                              | Ghi chú                              |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Cùng cấu trúc                        |
| `@Injectable()`                     | `@Injectable()`                                    | Giống nhau                           |
| `@Controller()`                     | `@Service({ name, version })`                      | Contract RPC, không phải route HTTP  |
| `@Get()` / `@Post()` v.v.           | `@Public()`                                        | Phơi bày độc lập với transport       |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Giống nhau                           |
| `@Optional()`                       | `@Optional()`                                      | Giống nhau                           |
| `@Global()`                         | `@Global()` + `global: true` trên DynamicModule    | Có sẵn cả hai                        |
| `OnModuleInit`                      | `OnInit` (`onInit()` trên các provider)            | Tên hơi khác một chút                |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` trên các provider) | Tên hơi khác một chút       |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Cấp module / app (không phải provider) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Cấp module / app (không phải provider) |
| `ModuleRef.get()`                   | `app.resolve(Token)` hoặc `container.resolve(Token)` | Cùng ý tưởng                       |
| `DynamicModule`                     | `DynamicModule`                                    | Cùng cấu trúc                        |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Cùng pattern                         |
| `HttpException` / `RpcException`    | `TitanError` và các lớp con                        | Hệ thống phân cấp khác nhau          |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (tích hợp sẵn)                      | Tương tự, gộp đa nguồn               |
| `Logger`                            | `LoggerService` (tích hợp sẵn, dựa trên pino)      | 6 mức (`trace`..`fatal` + `silent`)  |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Cùng pattern `@Cron` / `@Interval`   |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Đa tầng gốc (L1/L2)                  |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Ba thuật toán                        |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Tách biệt thành phần khác nhau |
| Guards (`@UseGuards`)               | `@Auth(...)` hoặc middleware thông qua Netron      | Bề mặt chuyên biệt cho xác thực      |
| Interceptors                        | RPC middleware (theo lời gọi) + DI middleware (theo lần resolve) | Hai tầng tách biệt     |
| Pipes (`@UsePipes`)                 | `@Contract(...)` cấp class (tự động kiểm tra đầu vào RPC) / `@Validate` với `ValidationMiddleware` | Schema Zod, không phải class-validator |
| Filters (`@UseFilters`)             | Hệ thống phân cấp class lỗi + middleware           | Lỗi là giá trị, không phải sự kiện   |

## Khác biệt lớn nhất — controller so với service {#the-biggest-delta--controllers-vs-services}

Thay đổi tư duy lớn nhất: controller trong NestJS gắn với HTTP (`@Get`, `@Post`, `@Param`, `@Body`). Còn `@Service` của Titan thì **độc lập với transport**. Cùng một class service có thể được truy cập qua HTTP, WebSocket, TCP và Unix — framework sẽ điều phối đến cùng phần thân phương thức bất kể giao thức nào.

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

URL và ánh xạ tham số không còn là một phần của contract nữa. Client gọi trực tiếp `users.findById('u_42')` — định dạng truyền tải trên đường truyền là việc của framework.

→ Xem [Netron / Services](../netron/services.md) để nắm đầy đủ ngữ nghĩa của contract.

## Lifecycle hooks {#lifecycle-hooks}

| Interface NestJS             | Tương đương trong Titan                                | Kích hoạt khi                           |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` trên `@Injectable` / `@Service`)  | Sau khi khởi tạo, trước khi start       |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Sau khi `onInit` của provider hoàn tất  |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Khi gọi `app.stop()` (theo thứ tự ngược lại) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` trên provider) | Giai đoạn hủy cuối cùng của DI container |

Lưu ý rằng Nexus DI chỉ gọi `onInit()` và `onDestroy()` / `dispose()` trên các provider `@Injectable()` / `@Service()` — hãy đặt `onStart(app)` và `onStop(app)` trên các class `@Module` hoặc đăng ký callback `app.onStart()` / `app.onStop()`. Cả `onStop(app)` của module lẫn `app.onStop(() => ...)` đều không nhận `ShutdownReason`; hãy đăng ký lắng nghe `app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` khi bạn cần biết lý do tắt ứng dụng.

→ [Ứng dụng / Vòng đời](../application/lifecycle.md)

## Kiểm tra dữ liệu — class-validator → Zod {#validation--class-validator--zod}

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

Bản thân schema **chính là** kiểu dữ liệu. Không cần class DTO riêng biệt; không cần hàng loạt decorator chồng chéo; `z.infer` mang lại cho bạn kiểu chính xác tại thời điểm biên dịch.

→ [Validation / Contracts](../validation/contracts.md)

## Lỗi — exception filters → typed errors {#errors--exception-filters--typed-errors}

NestJS bắt lỗi thông qua filter:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: lỗi là các giá trị; framework sẽ tuần tự hóa chúng qua đường truyền mà vẫn giữ nguyên class của lỗi.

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

Không cần class filter nào cả. Class lỗi chính là contract trên đường truyền.

→ [Lỗi](../errors/overview.md)

## Phạm vi DI {#di-scopes}

| Phạm vi NestJS     | Tương đương trong Titan (Nexus) |
| ------------------ | ------------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`               |
| `Scope.REQUEST`    | `Scope.Request`                 |
| `Scope.TRANSIENT`  | `Scope.Transient`               |
| (không có tương đương) | `Scope.Scoped`              |

Cùng với [tiêm phụ thuộc theo ngữ cảnh](../di/contextual-injection.md) của Titan — một token, nhiều provider, được lựa chọn theo từng ngữ cảnh yêu cầu. Đây là cơ chế gần nhất trong Titan so với request-scoped provider của NestJS nhưng bao phủ nhiều trường hợp hơn (theo tenant, theo feature flag, theo môi trường).

## Guards / middleware {#guards--middleware}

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

Hoặc đăng ký RPC middleware ở phạm vi toàn cục. Middleware là một hàm thuần `(ctx, next)` được đăng ký trên `MiddlewarePipeline` của HTTP server (không có `netron.use()`); HTTP server đã đấu nối sẵn phần xác thực — bước khởi động ứng dụng sẽ bổ sung phần còn lại:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) và [Netron / Xác thực](../netron/authentication.md)

## Trợ giúp cho module {#module-helpers}

NestJS có các helper như `Test.createTestingModule()` cho việc kiểm thử. Trong Titan, hãy ghi đè một provider đã được module đăng ký bằng `app.register(token, def, { override: true })` trước khi gọi `app.start()`, sử dụng một test module, hoặc dùng `createTestModule` từ `@omnitron-dev/testing/titan` (lưu ý rằng `Application.create({ providers })` sẽ thêm các root provider mà không có `{ override: true }` và ném lỗi `DuplicateRegistrationError` đối với các token đã được `modules` đăng ký trước đó):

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
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();
```

→ [Kiểm thử / Ghi đè DI](../testing/di-overrides.md)

## Thứ tự chuyển đổi — khuyến nghị {#migration-order--recommended}

1. **Khởi động (Bootstrap).** Chuyển điểm vào ứng dụng sang `Application.create`; bắc cầu các provider cũ thông qua `providers: [[TOKEN, { useValue: ... }]]`.
2. **Một module.** Chọn một module tính năng ít rủi ro; chuyển đổi controller → `@Service`, DTO → Zod, guard → `@Auth`.
3. **Vòng đời (Lifecycle).** Đổi tên `OnModuleInit` → `OnInit`, v.v.
4. **Lỗi.** Thay thế các instance `HttpException` bằng namespace `Errors`.
5. **Cấu hình / ghi log.** Bỏ `@nestjs/config` và `Logger` — các thành phần tương đương tích hợp sẵn sẽ được tự động nạp.
6. **Lặp lại theo từng module.** Áp dụng chiến lược Strangler-fig — không thay thế ồ ạt một lần.

## Những gì bạn nhận được {#what-you-gain}

- **RPC độc lập với transport.** Cùng một service chạy qua HTTP / WS / TCP / Unix mà không cần nhân bản handler.
- **Metrics chuỗi thời gian tích hợp gốc.** Không cần prom-client; có sẵn các backend lưu trữ tích hợp.
- **Lỗi định kiểu đầu-cuối.** Lỗi di chuyển dưới dạng class, không phải mã trạng thái.
- **Các gói module tùy chọn.** Chỉ cài đặt module bạn chọn và các phụ thuộc được khai báo của nó. Bản thân nhân Titan đã bao gồm sẵn logging, validation và các transport.

## Những điểm khác biệt (không phải tốt hơn hay tệ hơn, chỉ là khác nhau) {#whats-different-not-better-or-worse-just-different}

- **Kiểm tra dữ liệu dùng Zod, không phải class-validator.** Nếu codebase của bạn dùng dày đặc các DTO gắn decorator theo class, việc viết lại sẽ tốn công sức đáng kể.
- **Không có ngữ nghĩa `@Get('/path')`.** Tư duy ưu tiên RPC đồng nghĩa với việc thiết kế theo phương thức service, không phải route URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)` (không có tham số lý do; hãy đăng ký lắng nghe `ApplicationEvent.ShutdownStart` để lấy `{ reason, details }`)** — API hơi khác một chút.

## Xem thêm {#see-also}

- [Khái niệm / Nguyên tắc thiết kế](../concepts/design-principles.md)
- [Công thức / Ngăn xếp API service](../recipes/api-service.md) — phiên bản Titan tương đương với REST API chuẩn mực của NestJS
