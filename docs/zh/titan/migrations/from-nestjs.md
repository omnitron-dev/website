---
sidebar_position: 2
id: "zh/titan/migrations/from-nestjs"
slug: "/zh/docs/titan/migrations/from-nestjs"
title: "从 NestJS 迁移"
description: "从 NestJS 到 Titan 的逐概念映射。"
locale: "zh"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "f83860b45298310f"
---

# 从 NestJS 迁移 {#from-nestjs}

NestJS 和 Titan 都采用基于装饰器、以容器为核心的设计思路——大多数概念都可以直接对应。真正的差异在于 Titan 在部分场景下做出了不同的设计决策；本文会明确指出这些差异，帮助你避免与框架的设计理念相抵触。

## 概览 {#at-a-glance}

| NestJS                              | Titan                                              | 说明                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | 形态相同                             |
| `@Injectable()`                     | `@Injectable()`                                    | 相同                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | RPC 契约，而非 HTTP 路由             |
| `@Get()` / `@Post()` 等             | `@Public()`                                        | 与传输层无关的暴露方式               |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | 相同                                 |
| `@Optional()`                       | `@Optional()`                                      | 相同                                 |
| `@Global()`                         | `@Global()` + `DynamicModule` 上的 `global: true`  | 两者均可用                           |
| `OnModuleInit`                      | `OnInit`（提供者上的 `onInit()`）                  | 名称略有不同                         |
| `OnModuleDestroy`                   | `OnDestroy`（提供者上的 `onDestroy()` / `dispose()`） | 名称略有不同                       |
| `OnApplicationBootstrap`            | `@Module` 的 `onStart(app)` / `app.onStart()`      | 模块 / 应用级别（而非提供者级别）    |
| `OnApplicationShutdown`             | `@Module` 的 `onStop(app)` / `app.onStop()`        | 模块 / 应用级别（而非提供者级别）    |
| `ModuleRef.get()`                   | `app.resolve(Token)` 或 `container.resolve(Token)` | 思路相同                             |
| `DynamicModule`                     | `DynamicModule`                                    | 形态相同                             |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | 模式相同                             |
| `HttpException` / `RpcException`    | `TitanError` 及其子类                              | 继承体系不同                         |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule`（内置）                             | 类似，支持多源合并                   |
| `Logger`                            | `LoggerService`（内置，基于 pino）                 | 6 个级别（`trace`..`fatal` + `silent`） |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | 相同的 `@Cron` / `@Interval` 模式    |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | 原生多级缓存（L1/L2）                |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | 三种限流算法                         |
| `BullModule` / `BullMQModule`       | `SchedulerModule`（定时任务）+ `NotificationsModule` (`rotif`) | 拆解方式不同             |
| 守卫（`@UseGuards`）                | `@Auth(...)` 或通过 Netron 注册的中间件            | 专用于鉴权的表面 API                 |
| 拦截器                              | RPC 中间件（每次调用）+ DI 中间件（每次解析）      | 两个独立层级                         |
| 管道（`@UsePipes`）                 | 类级别 `@Contract(...)`（自动 RPC 输入校验）/ 配合 `ValidationMiddleware` 的 `@Validate` | 使用 Zod schema，而非 class-validator |
| 过滤器（`@UseFilters`）             | 错误类继承体系 + 中间件                            | 错误是值，而非事件                   |

## 最大的差异——控制器 vs 服务 {#the-biggest-delta--controllers-vs-services}

最大的思维转变在于：NestJS 的控制器是感知 HTTP 的（`@Get`、`@Post`、`@Param`、`@Body`），而 Titan 的 `@Service` 是**与传输层无关的**。同一个服务类可以同时通过 HTTP、WebSocket、TCP 和 Unix 套接字访问——无论底层使用哪种传输方式，框架都会调度到同一个方法体。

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

URL 和参数映射不再属于契约的一部分。客户端直接调用 `users.findById('u_42')`——线上通信格式完全由框架负责处理。

→ 完整的契约语义请参阅 [Netron / 服务](../netron/services.md)。

## 生命周期钩子 {#lifecycle-hooks}

| NestJS 接口                  | Titan 等价实现                                         | 触发时机                                |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit`（`@Injectable` / `@Service` 上的 `onInit()`） | 在构造完成之后、启动之前                |
| `OnApplicationBootstrap`     | `@Module` 的 `onStart(app)` / `app.onStart()`          | 在提供者的 `onInit` 完成后              |
| `OnApplicationShutdown(sig)` | `@Module` 的 `onStop(app)` / `app.onStop()`            | 在 `app.stop()` 时（先执行 `app.onStop()`，再执行提供者的 `onDestroy()`，最后按逆序执行模块的 `onStop()`） |
| `OnModuleDestroy`            | `OnDestroy`（提供者上的 `onDestroy()` / `dispose()`）  | 在 `app.stop()` 时，位于 `app.onStop()` 之后且在模块 `onStop(app)` **之前** |

请注意，Nexus DI 仅会在 `@Injectable()` / `@Service()` 提供者上调用 `onInit()` 和 `onDestroy()` / `dispose()`——请将 `onStart(app)` 和 `onStop(app)` 放在 `@Module` 类上，或者注册 `app.onStart()` / `app.onStop()` 回调。模块的 `onStop(app)` 和 `app.onStop(() => ...)` 都不会接收 `ShutdownReason`；如果你需要获取关闭原因，请订阅 `app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`。

→ [应用 / 生命周期](../application/lifecycle.md)

## 校验——class-validator → Zod {#validation--class-validator--zod}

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

Titan 使用 Zod（由 `@omnitron-dev/titan/validation` 重新导出）：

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

Schema **本身就是**类型。无需单独编写 DTO 类，也无需堆砌装饰器；`z.infer` 会直接为你提供精确的编译期类型。

→ [校验 / 契约](../validation/contracts.md)

## 错误——异常过滤器 → 类型化错误 {#errors--exception-filters--typed-errors}

NestJS 通过过滤器捕获异常：

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan：错误是类型化的 `TitanError` 值；框架会在跨网络传输时完整序列化它们的 `code`、`httpStatus` 和 `details`。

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

无需编写过滤器类。错误类本身就是线上传输契约。

→ [错误](../errors/overview.md)

## DI 作用域 {#di-scopes}

| NestJS 作用域      | Titan 等价实现（Nexus）  |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| （无对应项）       | `Scope.Scoped`           |

此外，Titan 还提供[上下文注入](../di/contextual-injection.md)——同一个令牌对应多个提供者，按请求上下文进行选择。这是 Titan 中最接近 NestJS 请求作用域提供者的机制，同时覆盖的场景更广（按租户、按特性开关、按环境）。

## 守卫 / 中间件 {#guards--middleware}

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

也可以全局注册 RPC 中间件。中间件是一个普通的 `(ctx, next)` 函数，注册在 HTTP 服务器的 `MiddlewarePipeline` 上（没有 `netron.use()`）；HTTP 服务器已经内置接入了鉴权，应用引导阶段只需添加其余中间件：

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / 中间件](../netron/middleware.md) 与 [Netron / 认证](../netron/authentication.md)

## 模块辅助工具 {#module-helpers}

NestJS 提供了 `Test.createTestingModule()` 等测试辅助工具。在 Titan 中，如需覆盖某个模块已注册的提供者，可以在 `app.start()` 之前使用 `app.register(token, def, { override: true })`，或者使用测试模块及 `@omnitron-dev/testing/titan` 中的 `createTestModule`（注意：`Application.create({ providers })` 在添加根提供者时默认不带 `{ override: true }`，如果令牌已被 `modules` 注册，则会抛出 `DuplicateRegistrationError`）：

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

→ [测试 / DI 覆盖](../testing/di-overrides.md)

## 推荐迁移顺序 {#migration-order--recommended}

1. **引导入口。** 将入口点迁移到 `Application.create`；通过 `providers: [[TOKEN, { useValue: ... }]]` 桥接遗留提供者。
2. **单个模块。** 挑选一个低风险的功能模块；将控制器转换为 `@Service`，将 DTO 转换为 Zod，将守卫转换为 `@Auth`。
3. **生命周期。** 将 `OnModuleInit` 重命名为 `OnInit`，以此类推。
4. **错误。** 将 `HttpException` 实例替换为 `Errors` 命名空间。
5. **配置 / 日志。** 移除 `@nestjs/config` 和 `Logger`——内置等价实现会自动加载。
6. **逐模块推进。** 采用绞杀者模式（Strangler-fig）——切勿一次性推倒重来。

## 你将获得什么 {#what-you-gain}

- **传输层无关的 RPC。** 同一份服务无需重复编写处理器，即可同时通过 HTTP / WS / TCP / Unix 提供服务。
- **原生时序指标。** 无需 `prom-client`；内置多种存储后端。
- **端到端类型化错误。** 错误会以类型化 `TitanError` 实例的形式传输，完整保留 `code`、`httpStatus` 和 `details`，而不是原始状态码。
- **可选模块包。** 按需安装所选模块及其声明的依赖。Titan 核心本身已包含日志、校验与传输层能力。

## 有何不同（无所谓优劣，只是设计取向不同） {#whats-different-not-better-or-worse-just-different}

- **校验采用 Zod，而非 class-validator。** 如果你的代码库中充斥着大量带类装饰器的 DTO，重写工作量会比较可观。
- **没有 `@Get('/path')` 语义。** RPC 优先意味着要围绕服务方法思考，而不是 URL 路由。
- **`OnApplicationShutdown(signal)` → `@Module` 的 `onStop(app)` / `app.onStop(() => …)`（不带 reason 参数；如需 `{ reason, details }`，请订阅 `ApplicationEvent.ShutdownStart`）**——API 略有不同。

## 另请参阅 {#see-also}

- [概念 / 设计原则](../concepts/design-principles.md)
- [实践指南 / API 服务栈](../recipes/api-service.md)——典型 NestJS REST API 的 Titan 等价实现
