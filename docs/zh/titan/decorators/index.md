---
sidebar_position: 1
id: "zh/titan/decorators/index"
slug: "/zh/docs/titan/decorators"
title: "装饰器"
description: "Titan 内置的每一个装饰器——它的作用、使用时机以及导入路径。"
locale: "zh"
canonicalId: "titan/decorators/index"
canonicalSha256: "238700796648601c"
---

# 装饰器 {#decorators}

Titan 的装饰器来自两个导入位置：

| 导入路径                               | 导出内容                                                    |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | 核心集合：`Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy` |
| `@omnitron-dev/titan/decorators`       | 完整集合：包含以上所有内容，以及 `Public`、`Auth`、`RateLimit`、`Cache`、`Scoped`、`Request`、`Global`、`Lazy`、`InjectAll`、`InjectMany`、`ConditionalInject`、`Memoize`、`Retry`、`Deprecated`、`Validate`、`Contract`、`NoValidation`、`ValidateInput`、`ValidateOutput`、`WithValidationOptions`、`contract`、`Timeout`、`TimeoutError`、`Retryable`、`Log`、`Monitor` 和自定义装饰器辅助函数（`createDecorator`、`createMethodInterceptor`、`createPropertyInterceptor`、`createParameterizedDecorator`、`combineDecorators`、`getCustomMetadata`、`getAllCustomMetadata`、`hasDecorator`、`getDecoratorOptions`） |

日常编码时，从主入口导入核心集合即可。需要额外装饰器时，再使用 `/decorators` 子路径。

## 类级别 {#class-level}

### `@Module(options)` {#moduleoptions}

将类标记为模块。没有该装饰器时，类对模块注册表不可见。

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

将类标记为可由依赖注入（DI）解析的类。容器可以实例化该类，并将其构造函数参数作为依赖进行解析。

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` 隐含 `@Injectable()`。对于非服务类的辅助组件（如仓储、映射器、内部工具类），请使用 `@Injectable()`。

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

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

其完整限定标识符为 `name@version`。`name` 必须匹配 `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/`——仅允许拉丁字母、数字和点号（点号用于划分命名空间）。若提供 `version`，则必须是有效的语义化版本号（semver）。

`@Service` 隐含 `@Injectable()`。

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

`Singleton` 和 `Transient` 也会从主入口重新导出；`Scoped` 和 `Request` 仅位于 `/decorators` 中。

→ [作用域](../di/scopes.md)

### `@Global()` {#global}

将模块标记为全局模块——其导出内容无需显式导入即可对应用中的每个模块可见。

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

请谨慎使用，仅保留给框架基础设施。

## 方法级别 — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

通过 Netron 暴露方法（或属性）。选项对象可包含 `auth`、`transports`、`readonly`、`holds`，以及仅用于元数据的字段（`rateLimit`、`cache`、`audit`、`prefetch`）。未使用 `@Public` 的方法在进程内可见，但无法通过 RPC 调用。

> **运行时强制执行字段与纯元数据字段：** 在运行时，Netron 会强制执行 `auth`、`transports`、`readonly` 和 `holds`（`holds: true` 会将长轮询等待时长排除在 HTTP 延迟统计窗口之外）。而 `rateLimit`、`cache`、`audit` 和 `prefetch` 字段仅用于记录 Reflect 元数据——Titan/Netron **不会**根据这些字段自动执行限流、响应缓存、审计或预取。若需在运行时强制执行，请使用 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`、`@omnitron-dev/titan-cache` 或 Netron 中间件。

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Enforced RPC options:
  @Public({
    auth:       { roles: ['admin'] },
    transports: ['ws', 'tcp'],
    holds:      false,
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` 采用**显式启用（opt-in）**机制。默认情况下方法属于内部成员——在进程内看似正常的方法，不应在未经明确决定的情况下静默变为可通过 RPC 调用。

成员的 `transports` 列表会收窄所属服务自身的传输列表，但不能扩大其范围。省略表示不限制，`[]` 表示拒绝所有远程传输。同一规则同时适用于方法和属性，以及 HTTP 和持久连接传输。参见[传输边界](../netron/transports.md#configuring-transports)。`@Public({ transports: [...] })` 与独立的 `@Auth(...)` 无论按何种顺序组合均可生效；传输选项绝不会覆盖或消除鉴权要求。

### `@Auth(config)` {#authconfig}

为方法配置认证与授权。与 `@Public()` 配合使用可实现更清晰的关注点分离。`AuthConfig` 的结构如下：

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

策略框架（参见 `@omnitron-dev/titan/netron/auth` 中的 `BuiltInPolicies`）提供了可复用的 `requireRole`、`requireAnyRole`、`requireAllRoles`、`requirePermission` 等策略。

→ [Netron 认证](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

使用来自 `@omnitron-dev/titan/netron/auth` 的 `RateLimitConfig`，在方法上记录限流 Reflect 元数据（`method:rateLimit`）：

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free', limit: 10, burst: 20 },
  tiers: {
    premium: { name: 'premium', limit: 100, burst: 150 },
  },
  window: 60_000,
})
async searchDocuments(query: string) { /* … */ }
```

`RateLimitConfig` 没有顶层 `limit` 属性——限流配置通过 `defaultTier` 和 `tiers` 指定（每个 `RateLimitTier` 都需要 `name: string`）。

> **仅记录元数据：** `@omnitron-dev/titan/decorators` 中的 `@RateLimit` 仅附加 Reflect 元数据；Netron 在请求分发时**不会**自动执行限流。若需在运行时强制限流，请在传输层使用 `TransportRequestLimiter`、Netron HTTP 限流中间件，或使用 `@omnitron-dev/titan-ratelimit` 导出的包装型 `@RateLimit` 装饰器（该装饰器接收 `windowMs` 而非 `window`）。

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

在方法上记录缓存 Reflect 元数据（`method:cache`）：

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional
  invalidateOn: ['user:updated'],                // optional
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

> **仅记录元数据：** `@omnitron-dev/titan/decorators` 中的 `@Cache` **不会**包装或缓存方法调用本身——它仅用于为自定义拦截器或工具链存储元数据。若需实际缓存，请从 `@omnitron-dev/titan-cache` 注入 `CacheService`，或使用 `@Memoize()` 进行单实例内存记忆化。

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` 与 `@Contract(contract)` {#validateschema-options-and-contractcontract}

根据 Zod schema 校验输入（以及可选的输出）。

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

`@Validate` 是一个**方法**装饰器。它接收一个由 Zod schema 组成的 `MethodContract` 选项对象（`{ input?, output?, errors?, stream?, options? }`）——既不是裸 schema，也不是参数装饰器。

`@omnitron-dev/titan/decorators` 中导出的其他校验相关接口包括：`ValidateInput`、`ValidateOutput`、`NoValidation`、`WithValidationOptions`、`Contract`（类级别装饰器）、`contract`（构建器）以及 `Contracts`（契约模板命名空间，例如 `Contracts.crud(...)`）。

→ [校验](../validation/overview.md)

## 方法级别 — 工具类 {#method-level--utilities}

### `@Memoize()` {#memoize}

对方法结果进行单实例级记忆化缓存，缓存键由参数的 `JSON.stringify` 生成。仅保存在内存中，生命周期与当前实例一致。

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

在方法失败时按**固定**延迟进行重试。`attempts` 默认为 3，`delay` 默认为 1000 ms。

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

如果希望直接在装饰器中使用指数退避和条件谓词过滤，请使用 `@omnitron-dev/titan/decorators` 中的 `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`，或将 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 与自定义重试循环结合使用。参见[弹性容错 / 重试](../resilience/retry.md)。

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

将方法标记为已弃用，并在**每次调用时输出警告日志**（通过实例的 `logger` / `_logger` / `log`，或回退到控制台警告）。

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`、`@Retryable(...)`、`@Log({...})`、`@Monitor({...})` {#timeout-ms--retryable-log-monitor}

由 `@omnitron-dev/titan/decorators` 导出的其他工具方法拦截器（以及 `TimeoutError`）。与仅记录元数据的 RPC 装饰器不同，这些装饰器会在运行时包装 `descriptor.value`。

## 参数级别 {#parameter-level}

### `@Inject(token)` {#injecttoken}

为当前参数指定 DI 令牌（token）。对于 symbol 令牌和多值令牌（multi-token）为必填项；对于类令牌则可选（框架会从构造函数元数据自动检测）。

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

将依赖标记为可选。如果未注册对应的提供者，参数将接收到 `undefined`。

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`、`@InjectMany(token)` {#injectalltoken-injectmanytoken}

注入注册在同一个多值令牌下的所有提供者。

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

当 `condition(context)` 成立时注入 `token`，否则回退到 `fallback`。

### `@Value(path, default?)`、`@InjectEnv(key, default?)`、`@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

从配置源注入值。`@Value` 通过配置树解析；`@InjectEnv` 读取 `process.env`；`@InjectConfig` 通过 `ConfigService` 读取（参见[配置](../configuration/overview.md)）。

## 属性级别 {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**属性装饰器**（而非构造函数参数装饰器），用于在类属性上定义延迟求值的 getter，并在首次访问时解析依赖。用于打破循环依赖。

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

等价于实现 `OnInit` / `OnDestroy` 接口。参见[生命周期装饰器](./lifecycle.md)。

## 装饰器顺序 {#decorator-order}

请区分**元数据装饰器**与**包装拦截器**：

- `@Public`、`@Auth`、`@RateLimit`、`@Cache` 和 `@Validate` 仅调用 `Reflect.defineMetadata(...)`。无论按何种顺序叠加，产生的元数据完全相同；调用时的执行顺序由 Netron 的请求管线决定，而非声明顺序。
- 使用 `createMethodInterceptor` 构建的包装拦截器（`@Memoize`、`@Retry`、`@Retryable`、`@Timeout`、`@Log`、`@Monitor`、`@Deprecated`）会包装 `descriptor.value`，因此最外层的包装器在进入时最先执行、在返回时最后执行。

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ 有关叠加使用指南，请参见[方法特征](./method-traits.md)。

## 反模式 {#anti-patterns}

- **对私有方法使用 `@Public`。** 私有方法本就不应从外部调用，将其暴露为可通过 RPC 调用会带来安全风险。
- **指望 `@omnitron-dev/titan/decorators` 中的 `@RateLimit` 或 `@Cache` 在运行时强制限流或缓存。** 它们仅写入 Reflect 元数据；如需运行时强制执行，请使用 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` 和 `@omnitron-dev/titan-cache`。
- **使用 `@Memoize` 实现跨实例缓存。** 记忆化仅针对单个实例生效。若要在多次调用和多个实例之间共享缓存，请注入 `@omnitron-dev/titan-cache` 中的 `CacheService`。
- **装饰构造函数。** 在 Titan 中，装饰在构造函数上的装饰器不会起任何作用——框架读取的是类级别装饰器，而非构造函数级别装饰器。请将元数据移至类上。
