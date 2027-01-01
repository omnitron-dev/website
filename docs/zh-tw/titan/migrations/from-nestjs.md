---
sidebar_position: 2
id: "zh-tw/titan/migrations/from-nestjs"
slug: "/zh-tw/docs/titan/migrations/from-nestjs"
title: "從 NestJS 遷移"
description: "從 NestJS 到 Titan 的逐項概念對照。"
locale: "zh-tw"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "eea3e8ea4c526f76"
---

# 從 NestJS 遷移 {#from-nestjs}

NestJS 與 Titan 同樣採用裝飾器驅動、以容器為核心的設計方式——多數概念都可以直接對應。真正的差異在於 Titan 採取了不同設計決策的地方；本頁面會明確指出這些差異，避免您在開發時與框架的運作方式產生衝突。

## 概覽 {#at-a-glance}

| NestJS                              | Titan                                              | 備註                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | 相同結構                             |
| `@Injectable()`                     | `@Injectable()`                                    | 相同                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | RPC 合約，而非 HTTP 路由             |
| `@Get()` / `@Post()` 等             | `@Public()`                                        | 與傳輸協定無關的公開暴露             |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | 相同                                 |
| `@Optional()`                       | `@Optional()`                                      | 相同                                 |
| `@Global()`                         | `@Global()` + DynamicModule 上的 `global: true`    | 兩者皆可使用                         |
| `OnModuleInit`                      | `OnInit`（提供者上的 `onInit()`）                  | 名稱略有不同                         |
| `OnModuleDestroy`                   | `OnDestroy`（提供者上的 `onDestroy()` / `dispose()`） | 名稱略有不同                       |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | 模組／應用程式層級（非提供者）       |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | 模組／應用程式層級（非提供者）       |
| `ModuleRef.get()`                   | `app.resolve(Token)` 或 `container.resolve(Token)` | 相同概念                             |
| `DynamicModule`                     | `DynamicModule`                                    | 相同結構                             |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | 相同模式                             |
| `HttpException` / `RpcException`    | `TitanError` 及其子類別                            | 不同的繼承階層                       |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule`（內建）                             | 類似，支援多來源合併                 |
| `Logger`                            | `LoggerService`（內建基於 pino）                   | 6 個等級（`trace`..`fatal` + `silent`） |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | 相同的 `@Cron` / `@Interval` 模式    |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | 原生多層級（L1/L2）                  |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | 三種演算法                           |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | 不同的職責拆分                 |
| 守衛（`@UseGuards`）                | `@Auth(...)` 或透過 Netron 的中介軟體              | 專用於驗證與授權的介面               |
| 攔截器                              | RPC 中介軟體（每次呼叫）+ DI 中介軟體（每次解析）  | 兩個獨立層級                         |
| 管道（`@UsePipes`）                 | 類別層級 `@Contract(...)`（自動驗證 RPC 輸入） / 搭配 `ValidationMiddleware` 的 `@Validate` | 使用 Zod schema，而非 class-validator |
| 篩選器（`@UseFilters`）             | 錯誤類別階層 + 中介軟體                            | 錯誤是值，而非事件                   |

## 最大的差異——控制器（Controllers）與服務（Services） {#the-biggest-delta--controllers-vs-services}

最大的觀念轉變在於：NestJS 的控制器會感知 HTTP（`@Get`、
`@Post`、`@Param`、`@Body`）。Titan 的 `@Service` 則是**與傳輸協定無關
（transport-agnostic）**。同一個服務類別可透過 HTTP、WebSocket、
TCP 與 Unix 存取——無論走哪種協定，框架都會分派至相同的方法主體。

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

URL 與參數對應不再屬於合約的一部分。
用戶端直接呼叫 `users.findById('u_42')`——傳輸格式（wire format）
由框架負責處理。

→ 完整的合約語義請參閱 [Netron / 服務](../netron/services.md)。

## 生命週期掛鉤 {#lifecycle-hooks}

| NestJS 介面                  | Titan 對應項目                                         | 觸發時機                                |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit`（`@Injectable` / `@Service` 上的 `onInit()`） | 建構完成後、啟動前                      |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | 提供者 `onInit` 完成後                  |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | 執行 `app.stop()` 時（依反向順序）      |
| `OnModuleDestroy`            | `OnDestroy`（提供者上的 `onDestroy()` / `dispose()`）  | 最終 DI 容器銷毀階段                    |

請注意，Nexus DI 只會在 `@Injectable()` / `@Service()` 提供者上呼叫
`onInit()` 與 `onDestroy()` / `dispose()`——請將 `onStart(app)` 與 `onStop(app)`
定義在 `@Module` 類別上，或註冊 `app.onStart()` / `app.onStop()` 回呼函式。
模組的 `onStop(app)` 與 `app.onStop(() => ...)` 都不會接收
`ShutdownReason`；若您需要關閉原因，請訂閱
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`。

→ [應用程式 / 生命週期](../application/lifecycle.md)

## 驗證——class-validator → Zod {#validation--class-validator--zod}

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

Titan 則使用 Zod（由 `@omnitron-dev/titan/validation` 重新匯出）：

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

Schema **本身就是**型別。不需要額外的 DTO 類別，也不需要層層堆疊的
裝飾器；`z.infer` 能直接為您提供精確的編譯時期型別。

→ [驗證 / 合約](../validation/contracts.md)

## 錯誤——例外篩選器 → 型別化錯誤 {#errors--exception-filters--typed-errors}

NestJS 透過篩選器攔截錯誤：

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan：錯誤即為值；框架會在跨網路傳輸時將其序列化，
並完整保留其類別資訊。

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

不需要任何篩選器類別。錯誤類別本身就是傳輸合約。

→ [錯誤](../errors/overview.md)

## DI 作用域 {#di-scopes}

| NestJS 作用域      | Titan 對應項目（Nexus）  |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| （無對應項目）     | `Scope.Scoped`           |

此外，Titan 還提供[情境注入（contextual injection）](../di/contextual-injection.md)——
單一 Token 對應多個提供者，並依據每次請求的情境進行選擇。這是
Titan 中最接近 NestJS 請求作用域提供者的機制，但涵蓋範圍
更廣（例如依租戶、依功能旗標、依環境切換）。

## 守衛 / 中介軟體 {#guards--middleware}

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

或者您也可以全域註冊 RPC 中介軟體。中介軟體是一個註冊在
HTTP 伺服器 `MiddlewarePipeline` 上的純函式 `(ctx, next)`
（並沒有 `netron.use()`）；HTTP 伺服器已內建驗證流程——
其餘部分則在應用程式啟動引導（bootstrap）時加入：

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / 中介軟體](../netron/middleware.md) 與
[Netron / 驗證](../netron/authentication.md)

## 模組輔助工具 {#module-helpers}

NestJS 提供如 `Test.createTestingModule()` 等測試輔助工具。
在 Titan 中，若要覆寫已由模組註冊的提供者，請在 `app.start()`
之前使用 `app.register(token, def, { override: true })`、建立測試
模組，或使用 `@omnitron-dev/testing/titan` 中的 `createTestModule`（請注意，
`Application.create({ providers })` 會在未指定 `{ override: true }` 的情況下
加入根層級提供者，若遇到已由 `modules` 註冊的 Token，將會拋出
`DuplicateRegistrationError`）：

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

→ [測試 / DI 覆寫](../testing/di-overrides.md)

## 建議的遷移順序 {#migration-order--recommended}

1. **啟動引導（Bootstrap）。** 將進入點移至 `Application.create`；
   透過 `providers: [[TOKEN, { useValue: ... }]]` 橋接舊有的提供者。
2. **單一模組。** 挑選一個風險較低的功能模組；將控制器轉換為
   `@Service`、DTO 轉換為 Zod、守衛轉換為 `@Auth`。
3. **生命週期。** 將 `OnModuleInit` 重新命名為 `OnInit` 等對應名稱。
4. **錯誤處理。** 將 `HttpException` 實例替換為 `Errors` 命名空間。
5. **設定 / 日誌。** 移除 `@nestjs/config` 與 `Logger`——
   內建的對應模組會自動載入。
6. **逐一模組重複進行。** 採用絞殺榕模式（strangler-fig）——無需一次全部重寫。

## 您將獲得的優勢 {#what-you-gain}

- **與傳輸協定無關的 RPC。** 相同的服務可直接透過 HTTP / WS / TCP /
  Unix 提供服務，無需重複撰寫處理常式。
- **原生時間序列指標。** 無需 prom-client；具備內建儲存後端。
- **端到端型別化錯誤。** 錯誤會以類別形式在傳輸層間傳遞，而不僅是狀態碼。
- **可選的模組套件。** 僅需安裝選定的模組及其宣告的相依套件。
  Titan 核心本身已包含日誌、驗證與傳輸層。

## 設計差異（無關優劣，僅是設計取向不同） {#whats-different-not-better-or-worse-just-different}

- **驗證採用 Zod，而非 class-validator。** 若您的程式碼庫
  大量使用類別裝飾器定義 DTO，重寫確實需要一定的工程量。
- **沒有 `@Get('/path')` 語義。** RPC 優先意味著以服務方法
  為思考核心，而非 URL 路由。
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  （不帶原因參數；請訂閱 `ApplicationEvent.ShutdownStart` 以取得
  `{ reason, details }`）**——API 設計略有不同。

## 延伸閱讀 {#see-also}

- [概念 / 設計原則](../concepts/design-principles.md)
- [實戰指南 / API 服務堆疊](../recipes/api-service.md)——對應典型
  NestJS REST API 的 Titan 架構
