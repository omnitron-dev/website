---
sidebar_position: 2
id: "vi/titan/migrations/from-nestjs"
slug: "/vi/docs/titan/migrations/from-nestjs"
title: "Chuyển đổi từ NestJS"
description: "Ánh xạ từng khái niệm từ NestJS sang Titan."
locale: "vi"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "9c73e0af4485ef47"
---

# Chuyển đổi từ NestJS {#from-nestjs}

NestJS và Titan cùng chia sẻ cách tiếp cận dựa trên decorator và lấy container làm trung tâm — hầu hết các khái niệm đều ánh xạ trực tiếp sang nhau. Những điểm khác biệt thực sự nằm ở những nơi Titan đưa ra quyết định thiết kế khác; trang này chỉ rõ các điểm đó để bạn không phải đi ngược lại cách hoạt động của framework.

## Tổng quan nhanh {#at-a-glance}

| NestJS                                 | Titan                                                     | Ghi chú                                            |
| -------------------------------------- | --------------------------------------------------------- | -------------------------------------------------- |
| `@Module()`                            | `@Module()`                                               | Cùng cấu trúc                                      |
| `@Injectable()`                        | `@Injectable()`                                           | Tương tự                                           |
| `@Controller()`                        | `@Service({ name, version })`                             | Hợp đồng RPC, không phải HTTP route                |
| `@Get()` / `@Post()` v.v.              | `@Public()`                                               | Phơi bày độc lập với giao thức truyền tải          |
| `@Inject(TOKEN)`                       | `@Inject(TOKEN)`                                          | Tương tự                                           |
| `@Optional()`                          | `@Optional()`                                             | Tương tự                                           |
| `@Global()`                            | `@Global()` + `global: true` trên DynamicModule           | Hỗ trợ cả hai cách                                 |
| `OnModuleInit`                         | `OnInit`                                                  | Tên hơi khác một chút                              |
| `OnModuleDestroy`                      | `OnDestroy`                                               | Tên hơi khác một chút                              |
| `OnApplicationBootstrap`               | `OnStart`                                                 | Tên hơi khác một chút                              |
| `OnApplicationShutdown`                | `OnStop`                                                  | Kết hợp với `OnDestroy` cho bước hoàn tất cuối     |
| `ModuleRef.get()`                      | `app.resolve(Token)` hoặc `container.resolve(Token)`      | Cùng ý tưởng                                       |
| `DynamicModule`                        | `DynamicModule`                                           | Cùng cấu trúc                                      |
| `forRoot / forRootAsync`               | `forRoot / forRootAsync`                                  | Cùng mẫu thiết kế                                  |
| `HttpException` / `RpcException`       | `TitanError` và các lớp con                               | Hệ thống phân cấp khác nhau                        |
| `ConfigModule` (`@nestjs/config`)      | `ConfigModule` (tích hợp sẵn)                             | Tương tự, hợp nhất đa nguồn                        |
| `Logger`                               | `LoggerService` (tích hợp sẵn dựa trên pino)              | 4 cấp độ                                           |
| `ScheduleModule` (`@nestjs/schedule`)  | `SchedulerModule` (`titan-scheduler`)                     | Cùng mẫu `@Cron` / `@Interval`                     |
| `CacheModule` (`@nestjs/cache-manager`)| `TitanCacheModule` (`titan-cache`)                        | Đa tầng gốc (L1/L2)                                |
| `ThrottlerModule` (`@nestjs/throttler`)| `TitanRateLimitModule` (`titan-ratelimit`)                | Ba thuật toán                                      |
| `BullModule` / `BullMQModule`          | `SchedulerModule` (cron) + `NotificationsModule` (rotif)  | Cách phân tách khác nhau                           |
| Guards (`@UseGuards`)                  | `@Auth(...)` hoặc middleware qua Netron                   | Bề mặt chuyên biệt cho xác thực                    |
| Interceptors                           | RPC middleware (theo từng lệnh gọi) + DI middleware (theo từng lần phân giải) | Hai tầng tách biệt     |
| Pipes (`@UsePipes`)                    | `@Validate({ input: schema })` / `@Contract(...)`         | Dùng Zod schema, không dùng class-validator        |
| Filters (`@UseFilters`)                | Hệ phân cấp lớp lỗi + middleware                          | Lỗi là giá trị, không phải sự kiện                 |

## Điểm khác biệt lớn nhất — controller so với service {#the-biggest-delta--controllers-vs-services}

Thay đổi tư duy lớn nhất: controller trong NestJS gắn chặt với HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). `@Service` của Titan lại **độc lập với giao thức
truyền tải** (transport-agnostic). Cùng một lớp service có thể được truy cập
qua HTTP, WebSocket, TCP và Unix — framework sẽ điều phối đến cùng một phần
thân phương thức bất kể giao thức.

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

URL và ánh xạ tham số không còn là một phần của hợp đồng. Client gọi trực tiếp
`users.findById('u_42')` — định dạng truyền tải trên dây (wire format) do
framework đảm nhiệm.

→ Xem [Netron / Services](../netron/services.md) để nắm đầy đủ ngữ nghĩa hợp đồng.

## Các lifecycle hook {#lifecycle-hooks}

| Interface trong NestJS       | Interface trong Titan   | Thời điểm kích hoạt                             |
| ---------------------------- | ----------------------- | ----------------------------------------------- |
| `OnModuleInit`               | `OnInit`                | Sau khi khởi tạo đối tượng, trước khi start     |
| `OnApplicationBootstrap`     | `OnStart`               | Sau khi tất cả `onInit` hoàn tất                |
| `OnApplicationShutdown(sig)` | `OnStop`                | Khi gọi `app.stop()` (theo thứ tự phụ thuộc ngược lại) |
| `OnModuleDestroy`            | `OnDestroy`             | Giai đoạn dọn dẹp cuối cùng                     |

Hãy ánh xạ các hook hiện tại của bạn tương ứng theo bảng trên. Tham số `signal`
trên `OnApplicationShutdown` trở thành `ShutdownReason` — nhưng phương thức của
interface `OnStop` không nhận tham số. Nếu cần biết lý do tắt ứng dụng, hãy
đăng ký handler qua `app.onStop((reason, details) => …)`, handler này sẽ nhận
được giá trị đó.

→ [Application / Lifecycle](../application/lifecycle.md)

## Xác thực dữ liệu — class-validator → Zod {#validation--class-validator--zod}

NestJS thường dùng `class-validator` + `class-transformer`:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan sử dụng Zod (được re-export từ `@omnitron-dev/titan/validation`):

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

Schema **chính là** kiểu dữ liệu. Không cần lớp DTO riêng biệt; không cần hàng
loạt decorator; `z.infer` cung cấp cho bạn kiểu dữ liệu chính xác tại thời điểm
biên dịch.

→ [Validation / Contracts](../validation/contracts.md)

## Xử lý lỗi — exception filter → lỗi định kiểu {#errors--exception-filters--typed-errors}

NestJS bắt lỗi thông qua filter:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: lỗi là các giá trị; framework tuần tự hóa chúng qua mạng mà vẫn giữ
nguyên lớp (class) của lỗi.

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

| Phạm vi trong NestJS | Tương đương trong Titan (Nexus) |
| -------------------- | ------------------------------- |
| `Scope.DEFAULT`      | `Scope.Singleton`               |
| `Scope.REQUEST`      | `Scope.Request`                 |
| `Scope.TRANSIENT`    | `Scope.Transient`               |
| (không có tương đương) | `Scope.Scoped`                |

Ngoài ra, Titan có [tiêm phụ thuộc theo ngữ cảnh](../di/contextual-injection.md) —
một token, nhiều provider, được lựa chọn theo từng ngữ cảnh yêu cầu. Đây là cơ chế
gần nhất của Titan với request-scoped provider trong NestJS nhưng bao quát nhiều
trường hợp hơn (theo từng tenant, theo từng feature-flag, theo từng môi trường).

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

Hoặc đăng ký RPC middleware ở mức toàn cục. Middleware là một hàm `(ctx, next)`
thuần túy được đăng ký trên `MiddlewarePipeline` của HTTP server (không có
`netron.use()`); HTTP server đã nối sẵn phần xác thực — quá trình khởi động ứng
dụng (app bootstrap) sẽ bổ sung phần còn lại:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) và
[Netron / Authentication](../netron/authentication.md)

## Các tiện ích hỗ trợ module {#module-helpers}

NestJS có các hàm hỗ trợ như `Test.createTestingModule()` cho việc kiểm thử.
Titan ghi đè một provider bằng cách đăng ký nó **sau cùng** — truyền mảng tuple
`providers` vào `Application.create`; các mục này được nối sau các provider của
chính các module, do đó lần đăng ký cuối cùng cho một token sẽ được ưu tiên:

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — providers are [token, providerDefinition] tuples
const app = await Application.create({
  modules:    [UsersModule],
  providers:  [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

→ [Testing / DI Overrides](../testing/di-overrides.md)

## Thứ tự chuyển đổi — khuyến nghị {#migration-order--recommended}

1. **Khởi động ứng dụng (Bootstrap).** Di chuyển điểm vào ứng dụng sang
   `Application.create`; bắc cầu các provider cũ thông qua
   `providers: [[TOKEN, { useValue: ... }]]`.
2. **Một module.** Chọn một module tính năng ít rủi ro; chuyển controller →
   `@Service`, DTO → Zod, guard → `@Auth`.
3. **Vòng đời (Lifecycle).** Đổi tên `OnModuleInit` → `OnInit`, v.v.
4. **Lỗi.** Thay thế các instance `HttpException` bằng namespace `Errors`.
5. **Cấu hình / ghi log.** Bỏ `@nestjs/config` và `Logger` — các thành phần
   tương đương tích hợp sẵn được tự động nạp.
6. **Lặp lại theo từng module.** Áp dụng mẫu strangler-fig — không cần thay thế
   toàn bộ cùng lúc.

## Những lợi ích đạt được {#what-you-gain}

- **RPC độc lập với giao thức truyền tải.** Cùng một service chạy qua
  HTTP / WS / TCP / Unix mà không cần nhân bản handler.
- **Số liệu chuỗi thời gian tích hợp sẵn (Native time-series metrics).** Không cần
  prom-client; có sẵn các backend lưu trữ tích hợp.
- **Lỗi định kiểu đầu-cuối.** Lỗi được truyền đi dưới dạng các lớp (class), không
  chỉ là mã trạng thái.
- **Các gói module tùy chọn.** Chỉ cần cài đặt module bạn chọn cùng các phụ thuộc
  đã khai báo của nó. Phần lõi Titan đã tích hợp sẵn logging, validation và các
  giao thức truyền tải.

## Những điểm khác biệt (không tốt hơn hay tệ hơn, chỉ là khác) {#whats-different-not-better-or-worse-just-different}

- **Xác thực dữ liệu dùng Zod, không dùng class-validator.** Nếu codebase của bạn
  sử dụng dày đặc các DTO gắn decorator dạng class, việc viết lại sẽ tốn công
  sức đáng kể.
- **Không có ngữ nghĩa `@Get('/path')`.** Tư duy RPC-first nghĩa là thiết kế theo
  các phương thức service, không phải theo các đường dẫn URL.
- **`OnApplicationShutdown(signal)` → `OnStop` (không có tham số);
  `ShutdownReason` được truyền đến các handler đã đăng ký qua
  `app.onStop((reason, details) => …)`** — API hơi khác một chút.

## Xem thêm {#see-also}

- [Concepts / Design Principles](../concepts/design-principles.md)
- [Recipes / API service stack](../recipes/api-service.md) — giải pháp tương
  đương trong Titan cho REST API chuẩn của NestJS
