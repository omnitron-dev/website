---
sidebar_position: 2
id: "zh/titan/migrations/from-nestjs"
slug: "/zh/docs/titan/migrations/from-nestjs"
title: "从 NestJS 迁移"
description: "从 NestJS 到 Titan 的逐概念映射。"
locale: "zh"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "91e8ac96e1358ea2"
---

# 从 NestJS 迁移 {#from-nestjs}

NestJS 和 Titan 均采用装饰器驱动、以容器为核心的设计思路——大多数概念都可以直接映射。真正的差异在于 Titan 做出不同设计决策的地方；本页将明确指出这些差异，避免你在迁移时与框架的设计理念产生冲突。

## 概览 {#at-a-glance}

| NestJS                                  | Titan                                                      | 说明                                   |
| --------------------------------------- | ---------------------------------------------------------- | -------------------------------------- |
| `@Module()`                             | `@Module()`                                                | 结构相同                               |
| `@Injectable()`                         | `@Injectable()`                                            | 相同                                   |
| `@Controller()`                         | `@Service({ name, version })`                              | RPC 契约，而非 HTTP 路由               |
| `@Get()` / `@Post()` 等                 | `@Public()`                                                | 与传输协议无关的暴露方式               |
| `@Inject(TOKEN)`                        | `@Inject(TOKEN)`                                           | 相同                                   |
| `@Optional()`                           | `@Optional()`                                              | 相同                                   |
| `@Global()`                             | `@Global()` + `DynamicModule` 上的 `global: true`          | 两者均可用                             |
| `OnModuleInit`                          | `OnInit`（提供者上的 `onInit()`）                          | 名称略有不同                           |
| `OnModuleDestroy`                       | `OnDestroy`（提供者上的 `onDestroy()` / `dispose()`）      | 名称略有不同                           |
| `OnApplicationBootstrap`                | `@Module` `onStart(app)` / `app.onStart()`                 | 模块 / 应用级别（而非提供者级别）      |
| `OnApplicationShutdown`                 | `@Module` `onStop(app)` / `app.onStop()`                   | 模块 / 应用级别（而非提供者级别）      |
| `ModuleRef.get()`                       | `app.resolve(Token)` 或 `container.resolve(Token)`         | 思路相同                               |
| `DynamicModule`                         | `DynamicModule`                                            | 结构相同                               |
| `forRoot / forRootAsync`                | `forRoot / forRootAsync`                                   | 模式相同                               |
| `HttpException` / `RpcException`        | `TitanError` 及子类                                        | 继承体系不同                           |
| `ConfigModule`（`@nestjs/config`）      | `ConfigModule`（内置）                                     | 类似，支持多源合并                     |
| `Logger`                                | `LoggerService`（内置基于 pino）                           | 6 个级别（`trace`..`fatal` + `silent`）|
| `ScheduleModule`（`@nestjs/schedule`）  | `SchedulerModule`（`titan-scheduler`）                     | 相同的 `@Cron` / `@Interval` 模式      |
| `CacheModule`（`@nestjs/cache-manager`）| `TitanCacheModule`（`titan-cache`）                        | 原生多级缓存（L1/L2）                  |
| `ThrottlerModule`（`@nestjs/throttler`）| `TitanRateLimitModule`（`titan-ratelimit`）                | 三种限流算法                           |
| `BullModule` / `BullMQModule`           | `SchedulerModule`（定时任务）+ `NotificationsModule`（rotif）| 拆分方式不同                         |
| 守卫（`@UseGuards`）                    | `@Auth(...)` 或通过 Netron 配置中间件                      | 面向认证的专属接口                     |
| 拦截器（Interceptors）                  | RPC 中间件（每次调用）+ DI 中间件（每次解析）              | 两个独立的层次                         |
| 管道（`@UsePipes`）                     | `@Validate({ input: schema })` / `@Contract(...)`          | 使用 Zod schema，而非 class-validator  |
| 过滤器（`@UseFilters`）                 | 错误类继承体系 + 中间件                                    | 错误是值，而非事件                     |

## 最大的差异——控制器与服务 {#the-biggest-delta--controllers-vs-services}

最大的思维转变在于：NestJS 的控制器是感知 HTTP 的（`@Get`、`@Post`、`@Param`、`@Body`）。而 Titan 的 `@Service` 是**与传输协议无关的**。同一个服务类可以通过 HTTP、WebSocket、TCP 和 Unix 访问——无论底层采用哪种传输协议，框架都会分发到相同的方法体。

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

URL 和参数映射不再属于契约的一部分。客户端直接调用 `users.findById('u_42')`——网络传输格式由框架负责处理。

→ 完整契约语义请参阅 [Netron / 服务](../netron/services.md)。

## 生命周期钩子 {#lifecycle-hooks}

| NestJS 接口                  | Titan 等价实现                                         | 触发时机                           |
| ---------------------------- | ------------------------------------------------------ | ---------------------------------- |
| `OnModuleInit`               | `OnInit`（`@Injectable` / `@Service` 上的 `onInit()`） | 实例化之后、启动之前               |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | 所有提供者的 `onInit` 完成后       |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | 调用 `app.stop()` 时（按逆序执行） |
| `OnModuleDestroy`            | `OnDestroy`（提供者上的 `onDestroy()` / `dispose()`）  | DI 容器最终销毁阶段                |

请注意，Nexus DI 仅在 `@Injectable()` / `@Service()` 提供者上调用 `onInit()` 和 `onDestroy()` / `dispose()`——请将 `onStart(app)` 和 `onStop(app)` 放在 `@Module` 类上，或者注册 `app.onStart()` / `app.onStop()` 回调。无论是模块的 `onStop(app)` 还是 `app.onStop(() => ...)`，都不会接收 `ShutdownReason`；当你需要获取关闭原因时，请订阅 `app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`。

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

Titan 使用 Zod（从 `@omnitron-dev/titan/validation` 重新导出）：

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

Schema **本身就是**类型。无需单独编写 DTO 类，无需堆砌装饰器；`z.infer` 会为你提供精确的编译期类型。

→ [校验 / 契约](../validation/contracts.md)

## 错误——异常过滤器 → 类型化错误 {#errors--exception-filters--typed-errors}

NestJS 通过过滤器捕获异常：

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan 中错误即值；框架会在跨网络传输时完整保留其类信息进行序列化。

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

无需编写过滤器类。错误类本身就是网络传输契约。

→ [错误](../errors/overview.md)

## 依赖注入作用域 {#di-scopes}

| NestJS 作用域     | Titan 等价作用域（Nexus） |
| ----------------- | ------------------------- |
| `Scope.DEFAULT`   | `Scope.Singleton`         |
| `Scope.REQUEST`   | `Scope.Request`           |
| `Scope.TRANSIENT` | `Scope.Transient`         |
| （无对应项）      | `Scope.Scoped`            |

此外，Titan 还提供[上下文注入](../di/contextual-injection.md)——同一个令牌对应多个提供者，根据请求上下文动态选择。这是 Titan 中最接近 NestJS 请求作用域提供者的机制，并且覆盖范围更广（支持按租户、按特性开关、按环境区分）。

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

或者全局注册 RPC 中间件。中间件是一个普通的 `(ctx, next)` 函数，注册在 HTTP 服务器的 `MiddlewarePipeline` 上（不存在 `netron.use()`）；HTTP 服务器本身已经内置接入了认证——应用引导过程负责添加其余部分：

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / 中间件](../netron/middleware.md) 与 [Netron / 认证](../netron/authentication.md)

## 模块辅助工具 {#module-helpers}

NestJS 提供了 `Test.createTestingModule()` 等测试辅助工具。Titan 则通过**最后注册**来覆盖提供者——将 `providers` 元组数组传给 `Application.create`；这些条目会在模块自身的提供者之后完成装配，因此同一令牌的最后一次注册会生效：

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

→ [测试 / 依赖注入覆盖](../testing/di-overrides.md)

## 推荐的迁移顺序 {#migration-order--recommended}

1. **引导入口。** 将应用入口迁移至 `Application.create`；通过 `providers: [[TOKEN, { useValue: ... }]]` 桥接遗留提供者。
2. **单个模块。** 选择一个低风险的业务功能模块；将控制器转换为 `@Service`、DTO 转换为 Zod、守卫转换为 `@Auth`。
3. **生命周期。** 将 `OnModuleInit` 重命名为 `OnInit`，以此类推。
4. **错误处理。** 将 `HttpException` 实例替换为 `Errors` 命名空间中的错误类型。
5. **配置 / 日志。** 移除 `@nestjs/config` 和 `Logger`——内置的等价实现会自动加载。
6. **逐模块推进。** 采用绞杀者模式（Strangler-fig）渐进迁移，无需一次性推倒重写。

## 你将获得什么 {#what-you-gain}

- **与传输协议无关的 RPC。** 同一个服务可同时通过 HTTP / WS / TCP / Unix 提供访问，无需重复编写处理函数。
- **原生时序指标。** 无需引入 prom-client，内置存储后端。
- **端到端类型化错误。** 错误以类的形式跨端传递，而不仅仅是状态码。
- **可选模块包。** 按需安装所选模块及其声明的依赖项。Titan 核心本身已包含日志、校验与传输层能力。

## 存在哪些不同（无关优劣，只是设计取舍） {#whats-different-not-better-or-worse-just-different}

- **校验采用 Zod，而非 class-validator。** 如果你的代码库重度依赖基于类装饰器的 DTO，这部分重写会带来一定的工作量。
- **没有 `@Get('/path')` 语义。** RPC 优先的设计意味着需要以服务方法而非 URL 路由的思维来建模。
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`（不传递原因参数；如需 `{ reason, details }` 请订阅 `ApplicationEvent.ShutdownStart`）**——API 形态略有不同。

## 另请参阅 {#see-also}

- [概念 / 设计原则](../concepts/design-principles.md)
- [实战指南 / API 服务栈](../recipes/api-service.md)——典型 NestJS REST API 在 Titan 中的等价实现
