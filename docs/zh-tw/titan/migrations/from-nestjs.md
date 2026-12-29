---
sidebar_position: 2
id: "zh-tw/titan/migrations/from-nestjs"
slug: "/zh-tw/docs/titan/migrations/from-nestjs"
title: "從 NestJS 遷移"
description: "從 NestJS 到 Titan 的逐項概念對照。"
locale: "zh-tw"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "91e8ac96e1358ea2"
---

# 從 NestJS 遷移 {#from-nestjs}

NestJS 與 Titan 皆採用以裝飾器驅動、以容器為核心的設計方式——大多數概念都能直接對應。真正的差異在於 Titan 採取了不同設計決策的部分；本頁會明確列出這些差異，避免您在開發時與框架的運作方式產生衝突。

## 一覽對照 {#at-a-glance}

| NestJS | Titan | 備註 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()` | `@Module()` | 結構相同 |
| `@Injectable()` | `@Injectable()` | 相同 |
| `@Controller()` | `@Service({ name, version })` | RPC 合約，而非 HTTP 路由 |
| `@Get()` / `@Post()` 等 | `@Public()` | 與傳輸協定無關的對外公開 |
| `@Inject(TOKEN)` | `@Inject(TOKEN)` | 相同 |
| `@Optional()` | `@Optional()` | 相同 |
| `@Global()` | `@Global()` + `DynamicModule` 上的 `global: true` | 兩者皆可使用 |
| `OnModuleInit` | `OnInit`（提供者上的 `onInit()`） | 名稱略為不同 |
| `OnModuleDestroy` | `OnDestroy`（提供者上的 `onDestroy()` / `dispose()`） | 名稱略為不同 |
| `OnApplicationBootstrap` | `@Module` `onStart(app)` / `app.onStart()` | 模組／應用程式層級（非提供者層級） |
| `OnApplicationShutdown` | `@Module` `onStop(app)` / `app.onStop()` | 模組／應用程式層級（非提供者層級） |
| `ModuleRef.get()` | `app.resolve(Token)` 或 `container.resolve(Token)` | 概念相同 |
| `DynamicModule` | `DynamicModule` | 結構相同 |
| `forRoot / forRootAsync` | `forRoot / forRootAsync` | 模式相同 |
| `HttpException` / `RpcException` | `TitanError` 與其子類別 | 不同的錯誤階層架構 |
| `ConfigModule` (`@nestjs/config`) | `ConfigModule`（內建） | 類似，支援多來源合併 |
| `Logger` | `LoggerService`（內建，基於 pino） | 6 個等級（`trace`..`fatal` + `silent`） |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule`（`titan-scheduler`） | 相同的 `@Cron` / `@Interval` 模式 |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule`（`titan-cache`） | 原生多層快取（L1/L2） |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule`（`titan-ratelimit`） | 三種演算法 |
| `BullModule` / `BullMQModule` | `SchedulerModule`（cron）+ `NotificationsModule`（rotif） | 不同的拆解方式 |
| 守衛（`@UseGuards`） | `@Auth(...)` 或透過 Netron 設定的中介軟體 | 專屬於驗證授權的介面 |
| 攔截器（Interceptors） | RPC 中介軟體（每次呼叫）+ DI 中介軟體（每次解析） | 兩個獨立的層級 |
| 管道（`@UsePipes`） | `@Validate({ input: schema })` / `@Contract(...)` | 使用 Zod 結構描述，而非 class-validator |
| 過濾器（`@UseFilters`） | 錯誤類別階層架構 + 中介軟體 | 錯誤是值，而非事件 |

## 最大差異——控制器與服務 {#the-biggest-delta--controllers-vs-services}

最大的思維轉變在於：NestJS 的控制器具備 HTTP 感知能力（`@Get`、`@Post`、`@Param`、`@Body`），而 Titan 的 `@Service` 則是**與傳輸協定無關**的。同一個服務類別可透過 HTTP、WebSocket、TCP 與 Unix 存取——無論使用哪種傳輸方式，框架都會分派至相同的方法主體。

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

URL 與參數對應不再是合約的一部分。用戶端會直接呼叫 `users.findById('u_42')`——傳輸格式由框架負責處理。

→ 完整的合約語意請參閱 [Netron / 服務](../netron/services.md)。

## 生命週期掛鉤 {#lifecycle-hooks}

| NestJS 介面 | Titan 對應項目 | 觸發時機 |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit` | `OnInit`（`@Injectable` / `@Service` 上的 `onInit()`） | 建構完成後、啟動前 |
| `OnApplicationBootstrap` | `@Module` `onStart(app)` / `app.onStart()` | 提供者的 `onInit` 完成後 |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()` | 呼叫 `app.stop()` 時（依反向順序執行） |
| `OnModuleDestroy` | `OnDestroy`（提供者上的 `onDestroy()` / `dispose()`） | 最終的 DI 容器釋放階段 |

請注意，Nexus DI 僅會在 `@Injectable()` / `@Service()` 提供者上呼叫 `onInit()` 與 `onDestroy()` / `dispose()`——請將 `onStart(app)` 與 `onStop(app)` 放在 `@Module` 類別上，或註冊 `app.onStart()` / `app.onStop()` 回呼函式。模組的 `onStop(app)` 與 `app.onStop(() => ...)` 都不會接收 `ShutdownReason`；若您需要關閉原因，請訂閱 `app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`。

→ [應用程式 / 生命週期](../application/lifecycle.md)

## 驗證——class-validator → Zod {#validation--class-validator--zod}

NestJS 通常會搭配使用 `class-validator` 與 `class-transformer`：

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan 則使用 Zod（從 `@omnitron-dev/titan/validation` 重新匯出）：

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

結構描述（schema）**本身就是**型別。不需要獨立的 DTO 類別，也不需要堆疊大量裝飾器；`z.infer` 能直接提供精確的編譯時期型別。

→ [驗證 / 合約](../validation/contracts.md)

## 錯誤——例外過濾器 → 型別化錯誤 {#errors--exception-filters--typed-errors}

NestJS 透過過濾器攔截例外：

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

在 Titan 中，錯誤是值；框架會在跨網路傳輸時將其序列化，並完整保留其類別資訊。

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

不需要過濾器類別。錯誤類別本身就是傳輸合約。

→ [錯誤](../errors/overview.md)

## DI 作用域 {#di-scopes}

| NestJS 作用域 | Titan 對應項目（Nexus） |
| ------------------ | ------------------------ |
| `Scope.DEFAULT` | `Scope.Singleton` |
| `Scope.REQUEST` | `Scope.Request` |
| `Scope.TRANSIENT` | `Scope.Transient` |
| （無對應項目） | `Scope.Scoped` |

此外還有 Titan 的[情境注入](../di/contextual-injection.md)——單一權杖對應多個提供者，並依據請求情境進行選擇。這是 Titan 中最接近 NestJS 請求作用域提供者的機制，但涵蓋範圍更廣（支援依租戶、依功能旗標、依環境選擇）。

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

或是全域註冊 RPC 中介軟體。中介軟體是註冊於 HTTP 伺服器 `MiddlewarePipeline` 上的純函式 `(ctx, next)`（並沒有 `netron.use()`）；HTTP 伺服器已預先串接好驗證機制——應用程式啟動程序會再補上其餘部分：

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / 中介軟體](../netron/middleware.md) 與 [Netron / 驗證](../netron/authentication.md)

## 模組輔助工具 {#module-helpers}

NestJS 提供如 `Test.createTestingModule()` 的測試輔助工具。Titan 則是透過**最後註冊**來覆寫提供者——將 `providers` 元組陣列傳入 `Application.create`；這些項目會在模組自身的提供者之後進行串接，因此同一個權杖最後一次註冊的項目會生效：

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

→ [測試 / DI 覆寫](../testing/di-overrides.md)

## 建議遷移順序 {#migration-order--recommended}

1. **啟動程序。** 將進入點移至 `Application.create`；透過 `providers: [[TOKEN, { useValue: ... }]]` 橋接舊有的提供者。
2. **單一模組。** 挑選一個風險較低的功能模組；將控制器轉換為 `@Service`，DTO 轉換為 Zod，守衛轉換為 `@Auth`。
3. **生命週期。** 將 `OnModuleInit` 重新命名為 `OnInit` 等。
4. **錯誤。** 使用 `Errors` 命名空間取代 `HttpException` 執行個體。
5. **組態／日誌。** 移除 `@nestjs/config` 與 `Logger`——內建的對應功能會自動載入。
6. **逐模組重複進行。** 採用絞殺者模式（strangler-fig）漸進遷移——避免一次性全面重寫。

## 您能獲得的優勢 {#what-you-gain}

- **與傳輸協定無關的 RPC。** 同一個服務可同時透過 HTTP / WS / TCP / Unix 提供，無需重複撰寫處理常式。
- **原生時間序列指標。** 無需 `prom-client`；內建儲存後端。
- **端對端型別化錯誤。** 錯誤會以類別形式傳輸，而非僅為狀態碼。
- **選用模組套件。** 只需安裝所選模組及其宣告的相依套件。Titan 核心本身已包含日誌、驗證與傳輸層。

## 設計差異（無關優劣，僅是取向不同） {#whats-different-not-better-or-worse-just-different}

- **驗證採用 Zod，而非 class-validator。** 若您的程式碼庫大量依賴以類別裝飾器定義的 DTO，重寫確實需要相當的工作量。
- **沒有 `@Get('/path')` 語意。** RPC 優先意味著以服務方法來思考，而非 URL 路由。
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`（沒有 reason 參數；請訂閱 `ApplicationEvent.ShutdownStart` 以取得 `{ reason, details }`）**——API 設計略為不同。

## 延伸閱讀 {#see-also}

- [核心概念 / 設計原則](../concepts/design-principles.md)
- [實戰配方 / API 服務堆疊](../recipes/api-service.md)——對應標準 NestJS REST API 的 Titan 寫法
