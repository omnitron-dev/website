---
sidebar_position: 2
id: "zh/titan/migrations/from-nestjs"
slug: "/zh/docs/titan/migrations/from-nestjs"
title: "从 NestJS 迁移"
description: "从 NestJS 到 Titan 的逐概念映射指南。"
locale: "zh"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "eea3e8ea4c526f76"
---

# 从 NestJS 迁移 {#from-nestjs}

NestJS 和 Titan 都采用装饰器驱动、以容器为核心的设计思路——大多数概念都可以直接映射。真正的差异在于 Titan 在某些地方做出了不同的架构决策；本页将明确指出这些差异，避免你在迁移时与框架“较劲”。

## 概览 {#at-a-glance}

| NestJS                              | Titan                                              | 说明                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | 形态相同                             |
| `@Injectable()`                     | `@Injectable()`                                    | 相同                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | RPC 契约，而非 HTTP 路由             |
| `@Get()` / `@Post()` 等             | `@Public()`                                        | 传输层无关的接口暴露方式             |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | 相同                                 |
| `@Optional()`                       | `@Optional()`                                      | 相同                                 |
| `@Global()`                         | `@Global()` + DynamicModule 上的 `global: true`    | 两种方式均可用                       |
| `OnModuleInit`                      | `OnInit`（提供者上的 `onInit()`）                  | 名称略有不同                         |
| `OnModuleDestroy`                   | `OnDestroy`（提供者上的 `onDestroy()` / `dispose()`） | 名称略有不同                       |
| `OnApplicationBootstrap`            | `@Module` 的 `onStart(app)` / `app.onStart()`      | 模块/应用级别（非提供者级别）        |
| `OnApplicationShutdown`             | `@Module` 的 `onStop(app)` / `app.onStop()`        | 模块/应用级别（非提供者级别）        |
| `ModuleRef.get()`                   | `app.resolve(Token)` 或 `container.resolve(Token)` | 理念相同                             |
| `DynamicModule`                     | `DynamicModule`                                    | 形态相同                             |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | 模式相同                             |
| `HttpException` / `RpcException`    | `TitanError` 及其子类                              | 不同的错误继承体系                   |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule`（内置）                             | 类似，支持多配置源合并               |
| `Logger`                            | `LoggerService`（内置，基于 pino）                 | 6 个日志级别（`trace`..`fatal` + `silent`） |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | 相同的 `@Cron` / `@Interval` 模式    |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | 原生多级缓存（L1/L2）                |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | 支持三种限流算法                     |
| `BullModule` / `BullMQModule`       | `SchedulerModule`（定时任务）+ `NotificationsModule`（rotif） | 不同的职责拆分方式       |
| 守卫（`@UseGuards`）                | `@Auth(...)` 或通过 Netron 配置的中间件            | 专注于鉴权的表层 API                 |
| 拦截器（Interceptors）              | RPC 中间件（每次调用）+ DI 中间件（每次解析）      | 两个独立层次                         |
| 管道（`@UsePipes`）                 | 类级 `@Contract(...)`（自动 RPC 输入校验）/ 配合 `ValidationMiddleware` 的 `@Validate` | 使用 Zod schema，而非 class-validator |
| 过滤器（`@UseFilters`）             | 错误类继承体系 + 中间件                            | 错误是值，而非事件                   |

## 最大差异——控制器与服务 {#the-biggest-delta--controllers-vs-services}

最大的思维转变在于：NestJS 的控制器是感知 HTTP 的（`@Get`、`@Post`、`@Param`、`@Body`），而 Titan 的 `@Service` 是**传输层无关**的。同一个服务类可以通过 HTTP、WebSocket、TCP 和 Unix 域套接字访问——无论底层传输协议是什么，框架都会调度到同一个方法体执行。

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

URL 和参数映射不再属于接口契约的一部分。客户端直接调用 `users.findById('u_42')`——线上通信格式（wire format）由框架负责处理。

→ 完整契约语义请参阅 [Netron / 服务](../netron/services.md)。

## 生命周期钩子 {#lifecycle-hooks}

| NestJS 接口                  | Titan 等价实现                                         | 触发时机                                |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit`（`@Injectable` / `@Service` 上的 `onInit()`） | 实例化完成之后、启动之前                |
| `OnApplicationBootstrap`     | `@Module` 的 `onStart(app)` / `app.onStart()`          | 所有提供者的 `onInit` 执行完成后        |
| `OnApplicationShutdown(sig)` | `@Module` 的 `onStop(app)` / `app.onStop()`            | 调用 `app.stop()` 时（按逆序执行）      |
| `OnModuleDestroy`            | `OnDestroy`（提供者上的 `onDestroy()` / `dispose()`）  | DI 容器最终销毁阶段                     |

请注意，Nexus DI 仅在 `@Injectable()` / `@Service()` 提供者上调用 `onInit()` 和 `onDestroy()` / `dispose()`——请将 `onStart(app)` 和 `onStop(app)` 放在 `@Module` 类上，或注册 `app.onStart()` / `app.onStop()` 回调。无论是模块的 `onStop(app)` 还是 `app.onStop(() => ...)`，都不会接收 `ShutdownReason`；当你需要获取关闭原因时，请订阅 `app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`。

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

Schema **即**类型。无需单独编写 DTO 类，也无需堆砌大量装饰器；通过 `z.infer` 即可获得精确的编译期类型。

→ [校验 / 契约](../validation/contracts.md)

## 错误处理——异常过滤器 → 类型化错误 {#errors--exception-filters--typed-errors}

NestJS 通过过滤器捕获异常：

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan 中，错误就是值；框架会将其连同完整的类信息一起序列化并通过网络传输。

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

无需编写过滤器类。错误类本身就是线上通信契约。

→ [错误](../errors/overview.md)

## 依赖注入作用域 {#di-scopes}

| NestJS 作用域      | Titan 等价实现（Nexus）  |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| （无对应项）       | `Scope.Scoped`           |

此外，Titan 还提供[上下文注入](../di/contextual-injection.md)——同一个令牌对应多个提供者，根据请求上下文动态选择。这是 Titan 中最接近 NestJS 请求级作用域提供者的机制，同时覆盖范围更广（支持按租户、按特性开关、按环境选择）。

## 守卫与中间件 {#guards--middleware}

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

或者全局注册 RPC 中间件。中间件是一个普通的 `(ctx, next)` 函数，注册在 HTTP 服务器的 `MiddlewarePipeline` 上（不存在 `netron.use()`）；HTTP 服务器已经内置接入了鉴权逻辑——应用引导阶段只需补充其余中间件即可：

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / 中间件](../netron/middleware.md) 与 [Netron / 身份认证](../netron/authentication.md)

## 模块辅助工具 {#module-helpers}

NestJS 提供了诸如 `Test.createTestingModule()` 之类的测试辅助工具。在 Titan 中，可以在调用 `app.start()` 之前使用 `app.register(token, def, { override: true })` 覆盖模块已注册的提供者，或者使用测试模块，亦或使用 `@omnitron-dev/testing/titan` 中的 `createTestModule`（请注意，`Application.create({ providers })` 添加根级提供者时不会带上 `{ override: true }`，如果令牌已被 `modules` 注册，则会抛出 `DuplicateRegistrationError`）：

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

→ [测试 / DI 覆盖](../testing/di-overrides.md)

## 推荐迁移顺序 {#migration-order--recommended}

1. **引导入口。** 将应用入口迁入 `Application.create`；通过 `providers: [[TOKEN, { useValue: ... }]]` 桥接旧版提供者。
2. **单个模块。** 选择一个低风险的业务功能模块；将控制器转换为 `@Service`，DTO 转换为 Zod，守卫转换为 `@Auth`。
3. **生命周期。** 将 `OnModuleInit` 重命名为 `OnInit` 等。
4. **错误处理。** 使用 `Errors` 命名空间替换 `HttpException` 实例。
5. **配置 / 日志。** 移除 `@nestjs/config` 和 `Logger`——内置等价模块会自动加载。
6. **逐模块推进。** 采用绞杀者模式（Strangler-fig）渐进迁移——切忌一次性推倒重写。

## 你将获得 {#what-you-gain}

- **传输层无关的 RPC。** 同一套服务无需复制处理函数即可同时支持 HTTP / WS / TCP / Unix。
- **原生时序指标。** 无需 `prom-client`，框架内置存储后端。
- **端到端类型化错误。** 错误以类的形式在网络间传递，而非仅仅是状态码。
- **可选的模块包。** 只需安装所选模块及其声明的依赖。Titan 核心本身已内置日志、校验与传输层支持。

## 差异所在（非优劣之分，仅实现方式不同） {#whats-different-not-better-or-worse-just-different}

- **校验采用 Zod，而非 class-validator。** 如果你的代码库重度依赖基于类装饰器的 DTO，这部分重写会需要一定的实际工作量。
- **没有 `@Get('/path')` 语义。** RPC 优先意味着需要以服务方法而非 URL 路由的思维方式进行设计。
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`（无原因参数；如需获取 `{ reason, details }`，请订阅 `ApplicationEvent.ShutdownStart`）**——API 设计略有不同。

## 另请参阅 {#see-also}

- [概念 / 设计原则](../concepts/design-principles.md)
- [实践指南 / API 服务栈](../recipes/api-service.md)——典型 NestJS REST API 在 Titan 中的等价实现
