---
sidebar_position: 1
id: "zh/titan/decorators/index"
slug: "/zh/docs/titan/decorators"
title: "装饰器"
description: "Titan 提供的所有装饰器——各自的作用、适用场景以及导入方式。"
locale: "zh"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# 装饰器 {#decorators}

Titan 的装饰器来自两个导出路径：

| 导入路径                               | 导出范围                                                    |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | 核心集合：`Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy` |
| `@omnitron-dev/titan/decorators`       | 完整集合：包含上述全部装饰器，外加 `Public`、`Auth`、`RateLimit`、`Cache`、`Scoped`、`Request`、`Global`、`Memoize`、`Retry`、`Deprecated`、`Validate`、`Contract`、`NoValidation`、`ValidateInput`、`ValidateOutput`、`contract`、`Timeout`、`Retryable`、`Log`、`Monitor` |

日常开发中，从主入口导入核心集合即可；需要使用扩展装饰器时，再从 `/decorators` 子路径导入。

## 类级装饰器 {#class-level}

### `@Module(options)` {#moduleoptions}

将类标记为模块。缺少该装饰器时，模块注册表无法识别该类。

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [定义模块](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

将类标记为可由依赖注入（DI）解析。容器可以实例化该类，并将其构造函数参数解析为依赖项。

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` 隐含了 `@Injectable()`。对于非服务类的辅助组件（如仓储、映射器、内部工具类），请使用 `@Injectable()`。

→ [提供者](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

将类标记为 Netron RPC 服务。

```typescript
// String form — name + optional version
@Service('users@1.0.0')
class UsersService {}

// Object form
@Service({ name: 'users', version: '1.0.0' })
class UsersService {}

// Just a name (version becomes empty / unversioned)
@Service('users')
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

完整限定标识符为 `name@version`。`name` 必须匹配
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/`——仅允许拉丁字母、数字和点号（点号用于命名空间划分）。若提供 `version`，则必须是合法的语义化版本（semver）。

`@Service` 隐含了 `@Injectable()`。

→ [Netron 服务](../netron/services.md)

### 作用域简写 {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` 和 `Transient` 也会从主入口重新导出；`Scoped` 和 `Request` 则位于 `/decorators`。

→ [作用域](../di/scopes.md)

### `@Global()` {#global}

将模块标记为全局模块——其导出内容无需显式导入即可对应用中的所有模块可见。

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

请谨慎使用，仅建议用于框架级基础设施。

## 方法级装饰器 — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

通过 Netron 公开方法（或属性）。选项对象可包含 `auth`、`rateLimit`、`cache`、`audit`、`prefetch`、`transports`、`readonly` 等配置。未使用 `@Public` 标记的方法仅在进程内可见，无法通过 RPC 调用。

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Inline configuration of everything @Public knows about.
  @Public({
    auth:      { roles: ['admin'] },
    rateLimit: { limit: 100, window: 60_000 },
    cache:     { ttl: 30_000 },
    transports: ['ws', 'tcp'],
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` 采用**显式启用（opt-in）**机制。默认情况下方法均为内部可见——在进程内正常运作的方法不应在未经明确决策的情况下悄然成为可被 RPC 调用的接口。

成员的 `transports` 列表只能收窄而不能放宽服务自身的传输列表。省略表示不作限制，`[]` 则拒绝所有远程传输。该规则同样适用于方法和属性、HTTP 以及持久传输。请参阅[传输边界](../netron/transports.md#configuring-transports)。`@Public({ transports: [...] })` 与单独的 `@Auth(...)` 可以按任意装饰器顺序组合使用；传输选项绝不会清除鉴权要求。

### `@Auth(config)` {#authconfig}

为方法配置身份认证与授权策略。建议与 `@Public()` 配合使用，以实现更清晰的关注点分离。`AuthConfig` 的结构如下：

```typescript
@Public()
@Auth({
  roles:       ['admin'],          // ANY role grants access
  permissions: ['users:read'],     // ALL permissions required
  scopes:      ['user.read'],      // ALL OAuth2 scopes required
  policies:    ['policy.name'],    // or { all: [...] } / { any: [...] } / expression
  allowAnonymous: false,
  inherit:        true,
  override:       false,
})
async findById(id: string) { /* … */ }
```

策略框架（参见 `@omnitron-dev/titan/netron/auth` 中的 `BuiltInPolicies`）提供了可复用的 `requireRole`、`requireAnyRole`、`requireAllRoles`、`requirePermission` 等内置策略。

→ [Netron 认证与授权](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

配置速率限制。基础结构如下：

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

进阶（分级）结构如下：

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

实际的 `RateLimitConfig` 定义位于
`@omnitron-dev/titan/netron/auth/rate-limiter.ts`。

该装饰器仅用于**记录**限流规则：它会写入供 Netron 授权层读取的元数据。而 `@omnitron-dev/titan-ratelimit` 导出的另一个同名装饰器则会**包裹**方法并亲自执行限流。两者通过导入路径和选项字段加以区分——此处为 `window`，后者为 `windowMs`——因此若在调用栈中混用两者，代码虽能通过编译，但其实际行为将与表面写法大相径庭。

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

缓存方法返回值。配置结构如下：

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional; default uses args hash
  invalidateOn: ['user:updated'],                // events that bust this cache
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` 与 `@Contract(contract)` {#validateschema-options-and-contractcontract}

根据 Zod Schema 校验输入（以及可选的输出）。

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  // input is parsed and trusted here.
}

// Input-only shorthand — equivalent to @Validate({ input: schema })
@Public()
@ValidateInput(CreateUserSchema)
async createAlt(input: z.infer<typeof CreateUserSchema>) { /* … */ }

@Public()
@Validate({ input: FindByIdInput, output: UserSchema })
async findById(input: { id: string }) { /* input and output validated */ }
```

`@Validate` 是一个**方法**装饰器。它接收一个由 Zod Schema 构成的 `MethodContract` 选项对象（`{ input?, output?, errors?, stream?, options? }`）——既不是裸 Schema，也不是参数装饰器。

其他校验相关装饰器：`ValidateInput`、`ValidateOutput`、`NoValidation`、`Contracts`（类级）以及 `contract`（构建器）。

→ [数据校验](../validation/overview.md)

## 方法级装饰器 — 工具类 {#method-level--utilities}

### `@Memoize()` {#memoize}

按实例对方法结果进行记忆化缓存，以参数的 `JSON.stringify` 结果作为键。仅存储在内存中，生命周期与实例一致。

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

在方法失败时按**固定**间隔进行重试。`attempts` 默认为 3 次，`delay` 默认为 1000 毫秒。

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

若需指数退避及基于错误分类器的重试决策，请结合 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 辅助函数自行编写重试循环。请参阅[弹性容错 / 重试](../resilience/retry.md)。

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

将方法标记为已弃用。仅记录元数据，框架不会主动输出警告日志。

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`、`@Retryable(...)`、`@Log({...})`、`@Monitor({...})` {#timeout-ms--retryable-log-monitor}

位于 `@omnitron-dev/titan/decorators/utility.ts` 中的其他工具拦截器。使用频率较低；请查阅源码以了解当前签名。

## 参数级装饰器 {#parameter-level}

### `@Inject(token)` {#injecttoken}

为该参数指定 DI 令牌（token）。对于 Symbol 令牌和多值令牌（multi-token）为必填；对于类令牌则可选（框架会从构造函数元数据中自动推断）。

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

将依赖标记为可选。若未注册对应的提供者，参数将接收到 `undefined`。

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`、`@InjectMany(token)` {#injectalltoken-injectmanytoken}

注入注册到同一多值令牌下的所有提供者。

### `@Value(path, default?)`、`@InjectEnv(key, default?)`、`@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

从配置源中注入值。`@Value` 通过配置树解析；`@InjectEnv` 读取 `process.env`；`@InjectConfig` 通过 `ConfigService` 读取（请参阅[配置管理](../configuration/overview.md)）。

### `@Lazy(tokenFactory)` {#lazytokenfactory}

注入在首次使用时才延迟解析的令牌，用于打破循环依赖。

→ [循环依赖](../di/circular-dependencies.md)

## 生命周期装饰器 {#lifecycle-decorators}

### `@PostConstruct()`、`@PreDestroy()` {#postconstruct-predestroy}

标记在 `onInit` / `onDestroy` 生命周期阶段执行的方法。

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

等效于实现 `OnInit` / `OnDestroy` 接口。请参阅[生命周期装饰器](./lifecycle.md)。

## 装饰器执行顺序 {#decorator-order}

叠加使用多个装饰器时，声明顺序为**由外向内**，而在调用时的执行顺序为**由内向外**：

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ 有关叠加使用的指南，请参阅[方法特征](./method-traits.md)。

## 反模式 {#anti-patterns}

- **使用 `@Public` 装饰私有方法。** 私有方法本就不应从外部调用；使其可被 RPC 调用会带来安全风险。
- **内联配置与独立装饰器混用。** `@Public({ auth: …, rateLimit: …, cache: … })` 与叠加 `@Public() @Auth(…) @RateLimit(…) @Cache(…)` 的效果等价。每个项目应选定一种风格并保持一致。
- **将 `@Memoize` 用于跨实例缓存。** 记忆化缓存仅限于单个实例内部。若需在多次调用及不同客户端之间共享缓存，请使用 `@Cache`。
- **装饰构造函数。** 在 Titan 中，修饰构造函数的装饰器不会产生任何效果——框架读取的是类级装饰器，而非构造函数级装饰器。请将元数据移至类本身。
