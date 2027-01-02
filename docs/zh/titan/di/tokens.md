---
sidebar_position: 4
id: "zh/titan/di/tokens"
slug: "/zh/docs/titan/di/tokens"
title: "令牌"
description: "类、符号、多重、惰性、异步、可选、配置与流 —— 令牌家族。"
locale: "zh"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
---

# 令牌 {#tokens}

令牌（token）是容器用来查找提供者（provider）的键。Nexus 针对不同使用场景提供了一整套丰富的令牌构造函数。

```typescript
import {
  createToken,
  createMultiToken,
  createLazyToken,
  createOptionalToken,
  createAsyncToken,
  createConfigToken,
  createScopedToken,
  createStreamToken,
  isToken,
  isMultiToken,
  isOptionalToken,
  tokenFromClass,
  getTokenName,
} from '@omnitron-dev/titan/nexus';
```

## 令牌接口 {#token-interface}

每个令牌都实现了以下接口：

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

幽灵属性 `type?: T` 用于在编译时传递值类型以进行类型检查；而在运行时，令牌通过引用相等性进行匹配（标识即为 `id` 符号）。

## 令牌类型 {#token-kinds}

### 类令牌 — 类本身 {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

当你拥有具体类时，类**本身**就是令牌。这是服务类的惯用形式。

### 符号令牌 — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

名称既是调试标签，**也是**注册表键：`createToken` 会在进程全局注册表中按名称缓存令牌，因此两次调用 `createToken('Logger')`（不传入元数据时）将返回**同一个**令牌实例。令牌在运行时依然通过 `symbol` 标识进行匹配——注册表只是确保给定名称共享同一标识。

适用于：接口、配置集、第三方类型。

### 多重令牌 — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

请使用 `resolveAll(token)`（或来自 `@omnitron-dev/titan/decorators` 的 `@InjectAll(token)`）——直接调用 `container.resolve(VALIDATORS)` 只会返回第一个提供者。适用于：插件注册、中间件链、校验器。参阅[多重注入](./multi-injection.md)。

### 可选令牌 — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` 可在运行时区分此类令牌。

### 惰性令牌 — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

将令牌标记为惰性（`isLazy: true`）；配合 `container.resolveLazy(AUTH)` 使用，可将构造延迟到首次使用时再执行。这有助于打破循环导入依赖图。参阅[循环依赖](./circular-dependencies.md)。

### 异步令牌 — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### 配置令牌 — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

专为配置集设计的强类型令牌，可携带可选的 `validate` 和 `defaults` 元数据，供读取配置令牌定义的消费方使用。

### 流令牌 — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

用于流式值（异步可迭代对象）的令牌。适用于提供者持续产出数据的高级模式。

### 作用域令牌 — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

为令牌附加一个 `scope` 元数据字段，用于文档说明和检查（`RegistrationService` 不会自动强制执行 `token.scope`——若要强制指定生命周期作用域，请在提供者定义、`@Injectable({ scope })` 或注册选项中设置 `scope`）。

## 类 → 令牌辅助函数 {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

当你需要四处传递令牌（例如用于日志、错误信息）而又不想每次都从类重新推导时，该函数非常有用。

## 注入令牌 {#injecting-tokens}

在类中，对于非类令牌请使用 `@Inject(TOKEN)`：

```typescript
import { Inject } from '@omnitron-dev/titan';
import { InjectAll } from '@omnitron-dev/titan/decorators';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)        private readonly logger:     ILogger,
    @InjectAll(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database)      private readonly db:         Database,  // class token
  ) {}
}
```

类令牌不需要 `@Inject`——Titan 会利用 TypeScript 编译发射的构造函数元数据。基于符号的令牌则始终需要 `@Inject`，因为 TypeScript 无法为其发射元数据。

## 令牌唯一性 {#token-uniqueness}

令牌在运行时按 `symbol` 标识匹配，而 `createToken` 通过一个以名称为键的进程全局注册表来维护这一标识：两次调用 `createToken('Logger')`（不传入元数据时）会返回**同一个**令牌。传入元数据则会绕过缓存，生成一个全新的非缓存令牌。

为保证代码清晰，仍建议在共享模块中统一声明一次共享令牌并在各处导入，而不是依赖按名称索引的注册表来自动协调各自独立创建的令牌。

## 令牌命名规范 {#token-naming-conventions}

| 规范                | 示例                               |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`     |
| 描述性名称          | `'Logger'`, `'DatabasePool'`       |
| `_TOKEN` 后缀       | `LOGGER_TOKEN`（生态模块）         |
| `_OPTIONS` 后缀     | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

生态模块（如 `titan-cache`、`titan-redis` 等）对其导出的令牌统一采用 `_TOKEN` 后缀。

## 反模式 {#anti-patterns}

- **裸字符串或裸符号令牌。** 尽管 `ServiceIdentifier<T>` 在编译时和运行时都接受原始的 `string` 和 `symbol` 令牌，但裸字符串不携带幽灵值类型，且容易因拼写错误引发静默冲突。建议优先使用 `createToken<T>(name)` 以获得带类型约束的标识。
- **将令牌声明在实现文件中。** 注入 `LOGGER` 的消费方不应仅仅为了获取令牌而被迫导入实现文件。请将令牌放置在单独的文件（或 `*.tokens.ts` 桶文件）中，由实现文件一并导入。
- **在消费方重新创建令牌。** 尽管 `createToken` 会通过全局注册表对纯名称进行协调，但在每个调用点重新生成令牌非常脆弱（任何拼写错误或传入元数据参数都会破坏标识一致性）。请始终导入同一个令牌实例。
