---
sidebar_position: 1
id: "zh/titan/decorators/index"
slug: "/zh/docs/titan/decorators"
title: "装饰器"
description: "Titan 内置的每一个装饰器——它的作用、使用时机以及如何导入。"
locale: "zh"
canonicalId: "titan/decorators/index"
canonicalSha256: "ad0474b2e1930c84"
---

# 装饰器 {#decorators}

Titan 的装饰器来自两个导入位置：

| 导入路径 | 导出范围 |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan` | 核心集合：`Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy` |
| `@omnitron-dev/titan/decorators` | 完整集合：包含上述全部装饰器，外加 `Public`、`Auth`、`RateLimit`、`Cache`、`Scoped`、`Request`、`Global`、`Lazy`、`InjectAll`、`InjectMany`、`ConditionalInject`、`Value`、`InjectEnv`、`InjectConfig`、`Memoize`、`Retry`、`Deprecated`、`Validate`、`Contract`、`NoValidation`、`ValidateInput`、`ValidateOutput`、`WithValidationOptions`、`contract`、`Contracts`、`contractBuilder`、`Timeout`、`TimeoutError`、`Retryable`、`Log`、`Monitor` 以及自定义装饰器辅助函数（`createDecorator`、`createMethodInterceptor`、`createPropertyInterceptor`、`createParameterizedDecorator`、`combineDecorators`、`getCustomMetadata`、`getAllCustomMetadata`、`hasDecorator`、`getDecoratorOptions`——注意 `CustomDecoratorConfig.hooks.onResolve` 在 `v0.4.49` 中尚未在运行时实现） |

在日常编码中，请从主入口导入核心集合；当需要额外的装饰器时，再使用 `/decorators` 子路径。

## 类级别 {#class-level}

### `@Module(options)` {#moduleoptions}

将类标记为一个模块。没有该装饰器，该类对模块注册表而言是不可见的。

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

将类标记为可通过依赖注入（DI）解析。容器可以实例化该类，其构造函数参数也会作为依赖项进行解析。

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` 隐含了 `@Injectable()`。对于非服务的辅助类（如仓储、映射器、内部工具类），请使用 `@Injectable()`。

→ [提供者](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

将类标记为一个 Netron RPC 服务。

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

其限定标识符格式为 `name@version`。`name` 必须匹配 `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/`——仅允许拉丁字母、数字和英文句点（句点用于划分命名空间）。如果提供了 `version`，则必须是有效的语义化版本号（semver）。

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

`Singleton` 和 `Transient` 也会从主入口重新导出；`Scoped` 和 `Request` 仅位于 `/decorators` 中。

→ [作用域](../di/scopes.md)

### `@Global()` {#global}

将模块标记为全局模块——无需显式导入，其导出内容即可对应用中的每个模块可见。

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

请谨慎使用，通常仅保留给框架基础设施。

## 方法级别 — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

通过 Netron 暴露方法（或属性）。选项对象可以包含 `auth`、`transports`、`readonly`、`holds` 以及仅用于元数据的字段（`rateLimit`、`cache`、`audit`、`prefetch`）。未使用 `@Public` 标记的方法在进程内可见，但无法通过 RPC 调用。

> **运行时强制执行字段与仅元数据字段：** 在运行时，Netron 会强制执行 `auth`、`transports`、`readonly` 和 `holds`（`holds: true` 会将长轮询等待时长从 HTTP 延迟窗口中排除）。而 `rateLimit`、`cache`、`audit` 和 `prefetch` 字段仅用于记录 Reflect 元数据——Titan/Netron **不会** 根据这些字段自动执行限流、响应缓存、审计或预取。当你需要运行时强制执行时，请使用 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`、`@omnitron-dev/titan-cache` 或 Netron 中间件。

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

`@Public` 采用**显式启用（opt-in）**策略。默认情况下方法为内部私有——在进程内看起来合理的方法，不应在未经明确决策的情况下悄悄变为可通过 RPC 调用。

成员自身的 `transports` 列表只能收窄服务本身的传输列表，不能拓宽它。省略表示不限制，`[]` 表示拒绝所有远程传输。同一规则同时适用于方法和属性，也同时覆盖 HTTP 和持久传输。请参阅[传输边界](../netron/transports.md#configuring-transports)。`@Public({ transports: [...] })` 与单独的 `@Auth(...)` 可以按任意装饰器顺序组合使用；传输选项绝不会清除授权要求。

### `@Auth(config)` {#authconfig}

配置方法的认证与授权规则。可与 `@Public()` 配合使用，以实现更清晰的关注点分离。`AuthConfig` 的结构如下：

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

策略框架（参见 `@omnitron-dev/titan/netron/auth` 中的 `BuiltInPolicies`）提供了可复用的 `requireRole`、`requireAnyRole`、`requireAllRoles`、`requirePermission` 及类似策略。

→ [Netron 认证](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

使用 `@omnitron-dev/titan/netron/auth` 中的 `RateLimitConfig`，在方法上记录 Reflect 限流元数据（`method:rateLimit`）：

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

`RateLimitConfig` 没有顶层的 `limit` 属性——限流规则通过 `defaultTier` 和 `tiers` 进行配置（每个 `RateLimitTier` 都需要 `name: string`）。

> **仅记录元数据：** 来自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` 仅附加 Reflect 元数据；Netron 在调度分发期间**不会**自动执行它。要在运行时强制限流，请在传输层使用 `TransportRequestLimiter`、Netron HTTP 限流中间件，或使用 `@omnitron-dev/titan-ratelimit` 导出的封装型 `@RateLimit` 装饰器（它接收 `windowMs` 而非 `window`）。

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

在方法上记录 Reflect 缓存元数据（`method:cache`）：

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

> **仅记录元数据：** 来自 `@omnitron-dev/titan/decorators` 的 `@Cache` 本身**不会**包装或缓存方法调用——它只为自定义拦截器或工具链存储元数据。若需实际缓存功能，请从 `@omnitron-dev/titan-cache` 注入 `CacheService`，或使用 `@Memoize()` 进行按实例划分的内存记忆化缓存。

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` 与 `@Contract(contract)` {#validateschema-options-and-contractcontract}

将 Zod Schema 附加到服务类（`@Contract`）或单个方法（`@Validate`、`@ValidateInput`、`@ValidateOutput`）：

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service, Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

const UsersContract = contract(
  {
    create:   { input: CreateUserSchema },
    findById: { input: FindByIdInput, output: UserSchema },
  },
  { name: 'users', version: '1.0.0' },
);

// Place @Contract ABOVE @Service (or pass @Service({ name, version, contract })).
// Netron RPC dispatch automatically validates `contract.input` (failing with 400 INVALID_ARGUMENT).
@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // input has been validated against UsersContract.methods.create.input.
  }

  // @Validate / @ValidateInput / @ValidateOutput record method metadata;
  // enforce them (and `output` / `stream` schemas, throwing 422 ValidationError)
  // via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
  @ValidateInput(CreateUserSchema)
  async createLocal(input: z.infer<typeof CreateUserSchema>) { /* … */ }

  @Validate({ input: FindByIdInput, output: UserSchema })
  async findByIdLocal(input: { id: string }) { /* … */ }
}
```

> **自动 RPC 分发校验 vs `ValidationMiddleware`：** 在 `v0.4.49` 中，Netron RPC 分发**仅**强制执行类级别的 `@Contract(...)` `input` Schema（校验失败时抛出状态码为 `400 INVALID_ARGUMENT` 的 `TitanError`）。请将 `@Contract` 放置在 `@Service` **上方**（或在 `@Service({ name, version, contract })` 中传入 `contract`），以便 WebSocket / TCP / Unix 传输能够接收到契约元数据。方法装饰器（`@Validate`、`@ValidateInput`、`@ValidateOutput`、`@NoValidation`、`@WithValidationOptions`）以及 `output`/`stream` 校验仅在通过 `@omnitron-dev/titan/validation` 中的 `new ValidationMiddleware(new ValidationEngine())`（`applyToInstance` / `wrapService` / `wrapMethod`）进行包装时才会运行。

`@Validate` 是一个**方法**装饰器，接收一个 `MethodContract` 对象（`{ input?, output?, errors?, stream?, options? }`）——它既不直接接收裸 Schema，也不是参数装饰器。`@omnitron-dev/titan/decorators` 导出的其他校验相关接口还包括：`ValidateInput`、`ValidateOutput`、`NoValidation`、`WithValidationOptions`、`Contract`、`contract`、`contractBuilder` 以及 `Contracts`（包含诸如 `Contracts.crud(...)` 等模板的命名空间）。

→ [校验](../validation/overview.md)

## 方法级别 — 工具类 {#method-level--utilities}

### `@Memoize()` {#memoize}

按实例对方法结果进行记忆化缓存，缓存键由参数的 `JSON.stringify` 生成。仅保存在内存中，生命周期与该实例一致。

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

在方法失败时按**固定**间隔延迟进行重试。`attempts` 默认为 3，`delay` 默认为 1000 ms。

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

若要直接在装饰器中使用指数退避和条件谓词过滤，请使用 `@omnitron-dev/titan/decorators` 中的 `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`，或将 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 与你自己的重试循环结合使用。请参阅[弹性容错 / 重试](../resilience/retry.md)。

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

将方法标记为已弃用，并在**每次调用时记录一条警告日志**（通过实例的 `logger` / `_logger` / `log`，或回退到控制台警告输出）。

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`、`@Retryable(...)`、`@Log({...})`、`@Monitor({...})` {#timeout-ms--retryable-log-monitor}

由 `@omnitron-dev/titan/decorators` 导出的其他工具类方法拦截器（以及 `TimeoutError`）。与仅记录元数据的 RPC 装饰器不同，这些装饰器会在运行时包装 `descriptor.value`。

## 参数级别 {#parameter-level}

### `@Inject(token)` {#injecttoken}

指定此参数的 DI 令牌（token）。对于 Symbol 令牌和多值令牌（multi-token）是必需的；对于类令牌则可选（会从构造函数元数据中自动检测）。

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

将依赖项设为可选。如果未注册对应的提供者，参数将接收 `undefined`。

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`、`@InjectMany(token)` {#injectalltoken-injectmanytoken}

注入注册在同一个多值令牌（multi-token）下的所有提供者。

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

当无参谓词函数 `condition(): boolean` 返回 `true` 时条件性注入 `token`，否则回退到 `fallback`。

### `@Value(path, default?)`、`@InjectEnv(key, default?)`、`@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

从配置源中注入值。`@Value` 通过配置树解析；`@InjectEnv` 读取 `process.env`；`@InjectConfig` 通过 `ConfigService` 读取（请参阅[配置](../configuration/overview.md)）。

## 属性级别 {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**属性装饰器**（而非构造函数参数装饰器），用于在类属性上定义延迟加载的 getter，并在首次访问时解析依赖项。用于打破循环依赖。

→ [循环依赖](../di/circular-dependencies.md)

## 生命周期装饰器 {#lifecycle-decorators}

### `@PostConstruct()`、`@PreDestroy()` {#postconstruct-predestroy}

标记在 `onInit` / `onDestroy` 生命周期阶段运行的方法。

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

等价于实现 `OnInit` / `OnDestroy` 接口。请参阅[生命周期装饰器](./lifecycle.md)。

## 装饰器顺序 {#decorator-order}

区分**元数据装饰器**与**包装拦截器**：

- `@Public`、`@Auth`、`@RateLimit`、`@Cache` 和 `@Validate` 仅调用 `Reflect.defineMetadata(...)`。以任意顺序堆叠方法元数据装饰器都会产生完全相同的元数据；调用时的执行顺序由 Netron 的请求管道决定，而不是由声明顺序决定。（对于类级别校验，请将 `@Contract(...)` 放置在 `@Service(...)` **上方**——或在 `@Service({ name, version, contract })` 中传入 `contract`——因为类装饰器是自下而上求值的，且 `@Contract` 会合并到已有的 `'netron:service'` 元数据中。）
- 基于 `createMethodInterceptor` 构建的包装拦截器（`@Memoize`、`@Retry`、`@Retryable`、`@Timeout`、`@Log`、`@Monitor`、`@Deprecated`）会包装 `descriptor.value`，因此最外层的包装器在进入时最先运行，在返回时最后运行。

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ 有关堆叠装饰器的指导，请参阅[方法特征](./method-traits.md)。

## 反模式 {#anti-patterns}

- **使用 `@Public` 装饰私有方法。** 私有方法本就不应被外部调用；使其可通过 RPC 调用会带来安全风险。
- **期望来自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` 或 `@Cache` 在运行时执行限流或缓存。** 它们只写入 Reflect 元数据；要实现运行时强制执行，请使用 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` 和 `@omnitron-dev/titan-cache`。
- **使用 `@Memoize` 进行跨实例缓存。** 记忆化是按实例隔离的。若需在多次调用和多个实例之间共享缓存，请从 `@omnitron-dev/titan-cache` 注入 `CacheService`。
- **装饰构造函数。** 装饰在构造函数上的装饰器在 Titan 中不会起任何作用——框架读取的是类级别装饰器，而不是构造函数级别。请将元数据移动到类上。
