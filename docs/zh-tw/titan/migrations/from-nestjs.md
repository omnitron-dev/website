---
sidebar_position: 2
id: "zh-tw/titan/migrations/from-nestjs"
slug: "/zh-tw/docs/titan/migrations/from-nestjs"
title: "從 NestJS 遷移"
description: "從 NestJS 到 Titan 的逐項概念對照指南。"
locale: "zh-tw"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "9c73e0af4485ef47"
---

# 從 NestJS 遷移 {#from-nestjs}

NestJS 與 Titan 同樣採用以裝飾器驅動、以容器為核心的設計方式——多數概念都可以直接對應。真正的差異在於 Titan 採取了不同設計決策的地方；本頁會明確指出這些差異，協助你在遷移時避免與框架的設計原則相牴觸。

## 快速對照表 {#at-a-glance}

| NestJS                              | Titan                                              | 說明                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | 結構相同                             |
| `@Injectable()`                     | `@Injectable()`                                    | 相同                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | RPC 合約，而非 HTTP 路由             |
| `@Get()` / `@Post()` 等             | `@Public()`                                        | 與傳輸層無關的公開暴露方式           |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | 相同                                 |
| `@Optional()`                       | `@Optional()`                                      | 相同                                 |
| `@Global()`                         | `@Global()` + DynamicModule 上的 `global: true`    | 兩者皆可使用                         |
| `OnModuleInit`                      | `OnInit`                                           | 名稱略有不同                         |
| `OnModuleDestroy`                   | `OnDestroy`                                        | 名稱略有不同                         |
| `OnApplicationBootstrap`            | `OnStart`                                          | 名稱略有不同                         |
| `OnApplicationShutdown`             | `OnStop`                                           | 另搭配 `OnDestroy` 進行最終清理      |
| `ModuleRef.get()`                   | `app.resolve(Token)` 或 `container.resolve(Token)` | 概念相同                             |
| `DynamicModule`                     | `DynamicModule`                                    | 結構相同                             |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | 模式相同                             |
| `HttpException` / `RpcException`    | `TitanError` 及其子類別                            | 不同的錯誤階層架構                   |
| `ConfigModule`（`@nestjs/config`）  | `ConfigModule`（內建）                             | 類似，支援多來源設定合併             |
| `Logger`                            | `LoggerService`（內建，基於 pino）                 | 4 個日誌層級                         |
| `ScheduleModule`（`@nestjs/schedule`） | `SchedulerModule`（`titan-scheduler`）          | 相同的 `@Cron` / `@Interval` 模式    |
| `CacheModule`（`@nestjs/cache-manager`） | `TitanCacheModule`（`titan-cache`）            | 原生多層級快取（L1/L2）              |
| `ThrottlerModule`（`@nestjs/throttler`） | `TitanRateLimitModule`（`titan-ratelimit`）    | 提供三種限流演算法                   |
| `BullModule` / `BullMQModule`       | `SchedulerModule`（cron）+ `NotificationsModule`（rotif） | 不同的模組拆解方式              |
| 守衛（`@UseGuards`）                | `@Auth(...)` 或透過 Netron 註冊的中介軟體          | 專注於身分驗證的介面層               |
| 攔截器                              | RPC 中介軟體（每次呼叫）+ DI 中介軟體（每次解析）  | 分為兩個獨立層級                     |
| 管道（`@UsePipes`）                 | `@Validate({ input: schema })` / `@Contract(...)`  | 使用 Zod 結構定義，而非 class-validator |
| 篩選器（`@UseFilters`）             | 錯誤類別階層 + 中介軟體                            | 錯誤是值，而非事件                   |

## 最大的差異——控制器與服務 {#the-biggest-delta--controllers-vs-services}

最大的思維轉變在於：NestJS 的控制器會感知 HTTP（`@Get`、`@Post`、`@Param`、`@Body`）。而 Titan 的 `@Service` 則是**與傳輸層無關（transport-agnostic）**。同一個服務類別可透過 HTTP、WebSocket、TCP 與 Unix 存取——無論走哪種傳輸方式，框架都會分派到相同的方法本體。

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

URL 與參數映射不再屬於合約的一部分。用戶端直接呼叫 `users.findById('u_42')`——網路傳輸格式交由框架處理。

→ 完整合約語意請參閱 [Netron / 服務](../netron/services.md)。

## 生命週期掛鉤 {#lifecycle-hooks}

| NestJS 介面                  | Titan 介面              | 觸發時機                                |
| ---------------------------- | ----------------------- | --------------------------------------- |
| `OnModuleInit`               | `OnInit`                | 建構完成後、啟動前                      |
| `OnApplicationBootstrap`     | `OnStart`               | 所有 `onInit` 完成後                    |
| `OnApplicationShutdown(sig)` | `OnStop`                | 呼叫 `app.stop()` 時（依相依順序反向執行） |
| `OnModuleDestroy`            | `OnDestroy`             | 最終清理階段                            |

請據此對應你現有的掛鉤。`OnApplicationShutdown` 中的 `signal` 引數對應為 `ShutdownReason`——但 `OnStop` 介面方法本身不接受任何引數。若你需要取得關閉原因，請透過 `app.onStop((reason, details) => …)` 註冊關閉處理函式來接收該資訊。

→ [應用程式 / 生命週期](../application/lifecycle.md)

## 驗證——class-validator → Zod {#validation--class-validator--zod}

NestJS 通常會搭配使用 `class-validator` + `class-transformer`：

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

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
```

結構定義（schema）**本身就是**型別。不需要額外的 DTO 類別，也不需要堆疊大量裝飾器；透過 `z.infer` 即可取得精確的編譯時期型別。

→ [驗證 / 合約](../validation/contracts.md)

## 錯誤——例外篩選器 → 型別化錯誤 {#errors--exception-filters--typed-errors}

NestJS 透過篩選器捕捉錯誤：

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

在 Titan 中，錯誤即為值；框架會在網路傳輸過程中將錯誤序列化，並完整保留其類別資訊。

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

不需要額外的篩選器類別。錯誤類別本身就是傳輸合約。

→ [錯誤處理](../errors/overview.md)

## DI 作用域 {#di-scopes}

| NestJS 作用域      | Titan 對應項目（Nexus）  |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| （無對應項目）     | `Scope.Scoped`           |

此外，Titan 還提供[情境注入](../di/contextual-injection.md)——同一個權杖（token）可對應多個提供者，並依據每個請求的情境動態選擇。這是 Titan 中最接近 NestJS 請求作用域提供者的機制，但涵蓋範圍更廣（例如依租戶、依功能旗標、依執行環境區分）。

## 守衛與中介軟體 {#guards--middleware}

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

或者將 RPC 中介軟體進行全域註冊。中介軟體是一個單純的 `(ctx, next)` 函式，註冊於 HTTP 伺服器的 `MiddlewarePipeline` 上（Titan 沒有 `netron.use()`）；HTTP 伺服器本身已內建身分驗證串接，應用程式啟動階段則負責加入其餘中介軟體：

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / 中介軟體](../netron/middleware.md) 與[Netron / 身分驗證](../netron/authentication.md)

## 模組輔助工具 {#module-helpers}

NestJS 提供如 `Test.createTestingModule()` 這類測試輔助工具。Titan 則是透過將提供者註冊在**最後**來進行覆寫——將 `providers` 元組陣列傳入 `Application.create`；這些項目會在各模組本身的提供者之後進行接線，因此同一權杖的最後一次註冊會勝出：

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

→ [測試 / DI 覆寫](../testing/di-overrides.md)

## 建議遷移順序 {#migration-order--recommended}

1. **啟動進入點（Bootstrap）。** 將進入點移至 `Application.create`；透過 `providers: [[TOKEN, { useValue: ... }]]` 橋接舊有的提供者。
2. **先遷移單一模組。** 挑選一個風險較低的功能模組；將控制器轉換為 `@Service`、DTO 轉換為 Zod、守衛轉換為 `@Auth`。
3. **生命週期。** 將 `OnModuleInit` 重新命名為 `OnInit` 等對應介面。
4. **錯誤處理。** 將 `HttpException` 執行個體替換為 `Errors` 命名空間中的錯誤。
5. **設定與日誌。** 移除 `@nestjs/config` 與 `Logger`——Titan 內建的對應服務會自動載入。
6. **逐模組重複遷移。** 採用絞殺者無花果模式（Strangler-fig）漸進替換——不必一次性全面重寫。

## 你會獲得的優勢 {#what-you-gain}

- **與傳輸層無關的 RPC。** 同一個服務可同時透過 HTTP / WS / TCP / Unix 提供服務，無需重複撰寫處理程式。
- **原生時間序列指標。** 無需引入 prom-client，內建儲存後端。
- **端到端型別化錯誤。** 錯誤以類別形式傳遞，而不只是狀態碼。
- **選用模組套件。** 僅需安裝所需的模組及其宣告的相依套件。Titan 核心本身已包含日誌、驗證與傳輸層。

## 差異之處（無關優劣，只是設計不同） {#whats-different-not-better-or-worse-just-different}

- **驗證採用 Zod，而非 class-validator。** 若你的程式碼庫大量使用帶有裝飾器的類別 DTO，重寫會需要不少工作量。
- **沒有 `@Get('/path')` 語意。** RPC 優先意味著必須以服務方法來思考，而不是 URL 路由。
- **`OnApplicationShutdown(signal)` → `OnStop`（無引數）；`ShutdownReason` 會傳遞給透過 `app.onStop((reason, details) => …)` 註冊的處理函式**——API 設計略有不同。

## 延伸閱讀 {#see-also}

- [概念 / 設計原則](../concepts/design-principles.md)
- [實戰配方 / API 服務堆疊](../recipes/api-service.md)——對應典型 NestJS REST API 的 Titan 架構範例
