---
sidebar_position: 2
id: "zh-tw/titan/migrations/from-nestjs"
slug: "/zh-tw/docs/titan/migrations/from-nestjs"
title: "從 NestJS 遷移"
description: "從 NestJS 到 Titan 的逐一概念對應指南。"
locale: "zh-tw"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "f83860b45298310f"
---

# 從 NestJS 遷移 {#from-nestjs}

NestJS 與 Titan 皆採用裝飾器驅動、以容器為核心的設計方式——大多數概念都能直接對應。真正的差異在於 Titan 做出不同架構決策之處；本頁將明確列出這些差異，協助您順暢上手而非與框架對抗。

## 一覽 {#at-a-glance}

| NestJS                              | Titan                                              | 備註                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | 形狀相同                             |
| `@Injectable()`                     | `@Injectable()`                                    | 相同                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | RPC 合約，而非 HTTP 路由             |
| `@Get()` / `@Post()` 等             | `@Public()`                                        | 與傳輸協定無關的公開方式             |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | 相同                                 |
| `@Optional()`                       | `@Optional()`                                      | 相同                                 |
| `@Global()`                         | `@Global()` + `DynamicModule` 上的 `global: true`  | 兩者皆可使用                         |
| `OnModuleInit`                      | `OnInit`（提供者上的 `onInit()`）                  | 名稱略有不同                         |
| `OnModuleDestroy`                   | `OnDestroy`（提供者上的 `onDestroy()` / `dispose()`） | 名稱略有不同                      |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | 模組／應用程式層級（非提供者）       |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | 模組／應用程式層級（非提供者）       |
| `ModuleRef.get()`                   | `app.resolve(Token)` 或 `container.resolve(Token)` | 概念相同                             |
| `DynamicModule`                     | `DynamicModule`                                    | 形狀相同                             |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | 模式相同                             |
| `HttpException` / `RpcException`    | `TitanError` 與其子類別                            | 階層架構不同                         |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule`（內建）                             | 類似，支援多來源合併                 |
| `Logger`                            | `LoggerService`（內建基於 pino）                   | 6 個等級（`trace`..`fatal` + `silent`） |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | 相同的 `@Cron` / `@Interval` 模式    |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | 原生多層快取（L1/L2）                |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | 三種演算法                           |
| `BullModule` / `BullMQModule`       | `SchedulerModule`（cron）+ `NotificationsModule`（rotif） | 拆解方式不同                 |
| 守衛（`@UseGuards`）                | `@Auth(...)` 或透過 Netron 設定中介軟體            | 專用於驗證的介面                     |
| 攔截器（Interceptors）              | RPC 中介軟體（每次呼叫）+ DI 中介軟體（每次解析）  | 兩個獨立的層級                       |
| 管道（`@UsePipes`）                 | 類別層級 `@Contract(...)`（自動 RPC 輸入驗證）／搭配 `ValidationMiddleware` 的 `@Validate` | 使用 Zod schema，而非 class-validator |
| 篩選器（`@UseFilters`）             | 錯誤類別階層架構 + 中介軟體                        | 錯誤是值，而非事件                   |

## 最大的差異 — Controller 與 Service {#the-biggest-delta--controllers-vs-services}

最大的思維轉變在於：NestJS 的 controller 具有 HTTP 感知能力（`@Get`、`@Post`、`@Param`、`@Body`）。Titan 的 `@Service` 則**與傳輸協定無關**。同一個 service 類別可透過 HTTP、WebSocket、TCP 與 Unix 存取——無論走哪種傳輸方式，框架都會分派至相同的方法主體。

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

URL 與參數對應不再屬於合約的一部分。用戶端直接呼叫 `users.findById('u_42')`——傳輸線格式由框架負責處理。

→ 完整的合約語意請參閱 [Netron / Services](../netron/services.md)。

## 生命週期掛鉤 {#lifecycle-hooks}

| NestJS 介面                  | Titan 對應項目                                         | 觸發時機                                |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit`（`@Injectable` / `@Service` 上的 `onInit()`） | 建構完成後、啟動前                      |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | 當提供者的 `onInit` 完成後              |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | 呼叫 `app.stop()` 時（先執行 `app.onStop()`，接著執行提供者的 `onDestroy()`，最後依反向順序執行模組的 `onStop()`） |
| `OnModuleDestroy`            | `OnDestroy`（提供者上的 `onDestroy()` / `dispose()`）  | 呼叫 `app.stop()` 時，在 `app.onStop()` 之後且**在**模組 `onStop(app)` **之前** |

請注意，Nexus DI 只會在 `@Injectable()` / `@Service()` 提供者上呼叫 `onInit()` 與 `onDestroy()` / `dispose()`——請將 `onStart(app)` 與 `onStop(app)` 放在 `@Module` 類別上，或註冊 `app.onStart()` / `app.onStop()` 回呼函式。模組的 `onStop(app)` 與 `app.onStop(() => ...)` 都不會接收 `ShutdownReason`；當您需要關閉原因時，請訂閱 `app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`。

→ [Application / Lifecycle](../application/lifecycle.md)

## 驗證 — class-validator → Zod {#validation--class-validator--zod}

NestJS 通常使用 `class-validator` + `class-transformer`：

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan 使用 Zod（從 `@omnitron-dev/titan/validation` 重新匯出）：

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

Schema **本身就是**型別。不需要額外的 DTO 類別，也沒有繁瑣的裝飾器堆砌；`z.infer` 能直接提供精確的編譯時期型別。

→ [Validation / Contracts](../validation/contracts.md)

## 錯誤處理 — 例外篩選器 → 型別化錯誤 {#errors--exception-filters--typed-errors}

NestJS 透過篩選器捕捉錯誤：

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan：錯誤是型別化的 `TitanError` 值；框架會在跨傳輸線序列化時完整保留其 `code`、`httpStatus` 與 `details`。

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

不需要篩選器類別。錯誤類別本身就是傳輸線合約。

→ [Errors](../errors/overview.md)

## DI 作用域 {#di-scopes}

| NestJS 作用域      | Titan 對應項目（Nexus）  |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| （無對應項目）     | `Scope.Scoped`           |

此外，Titan 還提供[情境式注入](../di/contextual-injection.md)——單一權杖對應多個提供者，並依每個請求的情境選擇。這是 Titan 中最接近 NestJS 請求作用域提供者的機制，但涵蓋範圍更廣（可依租戶、依功能旗標、依環境區分）。

## 守衛／中介軟體 {#guards--middleware}

NestJS：

```typescript
@UseGuards(JwtAuthGuard)
@Get(':id')
async findById(@Param('id') id: string) { /* … */ }
```

Titan：

```typescript
@Public()
@Auth({ roles: ['user'] })
async findById(id: string) { /* … */ }
```

或是全域註冊 RPC 中介軟體。中介軟體是一個註冊於 HTTP 伺服器 `MiddlewarePipeline` 上的普通 `(ctx, next)` 函式（沒有 `netron.use()`）；HTTP 伺服器已內建接好驗證邏輯——應用程式啟動階段會補上其餘部分：

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) 與 [Netron / Authentication](../netron/authentication.md)

## 模組輔助工具 {#module-helpers}

NestJS 提供如 `Test.createTestingModule()` 等測試輔助工具。在 Titan 中，若要覆寫已由某個模組註冊的提供者，可在 `app.start()` 之前使用 `app.register(token, def, { override: true })`、建立測試模組，或使用來自 `@omnitron-dev/testing/titan` 的 `createTestModule`（請注意，`Application.create({ providers })` 新增根提供者時未帶 `{ override: true }`，若遇上已被 `modules` 註冊的權杖將會拋出 `DuplicateRegistrationError`）：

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

→ [Testing / DI Overrides](../testing/di-overrides.md)

## 建議的遷移順序 {#migration-order--recommended}

1. **啟動進入點（Bootstrap）。** 將進入點移入 `Application.create`；透過 `providers: [[TOKEN, { useValue: ... }]]` 橋接舊有的提供者。
2. **單一模組。** 挑選一個低風險的功能模組；將 controller 轉換為 `@Service`、DTO 轉換為 Zod、守衛轉換為 `@Auth`。
3. **生命週期。** 將 `OnModuleInit` 重新命名為 `OnInit` 等對應名稱。
4. **錯誤處理。** 以 `Errors` 命名空間取代 `HttpException` 實例。
5. **設定／日誌。** 移除 `@nestjs/config` 與 `Logger`——內建對應項目會自動載入。
6. **逐一模組重複進行。** 採用絞殺榕模式（strangler-fig）——避免一次性大規模重寫。

## 您將獲得的優勢 {#what-you-gain}

- **與傳輸協定無關的 RPC。** 同一個服務可透過 HTTP / WS / TCP / Unix 提供，無需重複撰寫處理函式。
- **原生時間序列指標。** 無需 `prom-client`；內建儲存後端。
- **端對端型別化錯誤。** 錯誤以型別化的 `TitanError` 實例傳輸，完整保留 `code`、`httpStatus` 與 `details`，而非單純的原始狀態碼。
- **選用模組套件。** 只安裝所選模組及其宣告的相依套件。Titan 核心本身已包含日誌、驗證與傳輸層。

## 差異之處（無關優劣，只是不同） {#whats-different-not-better-or-worse-just-different}

- **驗證採用 Zod，而非 class-validator。** 若您的程式碼庫大量依賴以類別裝飾器撰寫的 DTO，改寫將需要投入實際工作量。
- **沒有 `@Get('/path')` 語意。** RPC 優先意味著以服務方法為思考核心，而非 URL 路由。
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`（不含 reason 引數；如需 `{ reason, details }` 請訂閱 `ApplicationEvent.ShutdownStart`）** —— API 設計略有不同。

## 延伸閱讀 {#see-also}

- [Concepts / Design Principles](../concepts/design-principles.md)
- [Recipes / API service stack](../recipes/api-service.md) — 對應標準 NestJS REST API 的 Titan 架構範例
