---
sidebar_position: 4
id: "zh/titan/di/tokens"
slug: "/zh/docs/titan/di/tokens"
title: "令牌"
description: "类令牌、符号令牌、多值令牌、延迟令牌、异步令牌、可选令牌、配置令牌、流式令牌——完整令牌家族一览。"
locale: "zh"
canonicalId: "titan/di/tokens"
canonicalSha256: "b2d4b07cb53edce3"
---

# 令牌 {#tokens}

令牌（token）是容器用来查找提供者（provider）的键。Nexus 为不同使用场景提供了丰富的令牌构造函数家族。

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

每个令牌都实现以下接口：

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

幽灵属性 `type?: T` 用于在编译期携带值类型以进行类型检查；在运行时，令牌通过引用相等性进行匹配（唯一标识为 `id` 符号）。

## 令牌类型 {#token-kinds}

### 类令牌——类本身 {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

当你拥有一个具体类时，该类**本身就是**令牌。这是服务类最常用的地道写法。

### 符号令牌——`createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

名称既是调试标签，**也是**注册表键：`createToken` 会在进程全局注册表中按名称缓存，因此两次调用 `createToken('Logger')`（不传元数据时）会返回**同一个**令牌实例。在运行时，令牌仍然通过 `symbol` 标识进行匹配——注册表只是保证给定名称的标识是共享的。

适用于：接口、配置包、第三方类型。

### 多值令牌——`createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator,    multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

container.resolve(VALIDATORS);  // IValidator[]
```

适用于：插件注册、中间件链、验证器。参见[多重注入](./multi-injection.md)。

### 可选令牌——`createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` 可在运行时区分此类令牌。

### 延迟令牌——`createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

将令牌标记为延迟加载（`isLazy: true`）；将其与 `container.resolveLazy(AUTH)` 配合使用，可将构造推迟到首次使用时进行。这有助于打破循环导入依赖图。参见[循环依赖](./circular-dependencies.md)。

### 异步令牌——`createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### 配置令牌——`createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

专门用于配置包的类型化令牌。`@omnitron-dev/titan/module/config` 模块在内部使用此类令牌。

### 流式令牌——`createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

用于流式值（异步可迭代对象）的令牌。适用于提供者持续产出数据的高级模式。

### 作用域令牌——`createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

将默认作用域内置到令牌中；注册到该令牌的提供者会继承该作用域，除非显式覆盖。

## 类到令牌的辅助函数 {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

当你需要四处传递令牌（例如日志、错误信息）而无需从类重新推导时，非常有用。

## 注入令牌 {#injecting-tokens}

在类中，对于非类令牌请使用 `@Inject(TOKEN)`：

```typescript
import { Inject } from '@omnitron-dev/titan';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)     private readonly logger:     ILogger,
    @Inject(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database) private readonly db: Database,  // class token
  ) {}
}
```

类令牌不需要 `@Inject`——Titan 会使用 TypeScript 编译期发出的构造函数元数据。基于符号的令牌始终需要 `@Inject`，因为 TypeScript 无法为其发出元数据。

## 令牌唯一性 {#token-uniqueness}

令牌在运行时通过 `symbol` 标识进行匹配，而 `createToken` 使用基于名称的进程全局注册表来支撑该标识：两次调用 `createToken('Logger')`（不传元数据时）会返回**同一个**令牌。传入元数据会绕过缓存并返回一个全新的、未缓存的令牌。

为了代码清晰，仍然建议在共享模块中声明一次共享令牌并在各处导入，而不是依赖按名称索引的注册表来协调各自独立创建的令牌。

## 令牌命名约定 {#token-naming-conventions}

| 约定 | 示例 |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE` | `LOGGER`、`API_KEY`、`DB_POOL` |
| 描述性名称 | `'Logger'`、`'DatabasePool'` |
| `_TOKEN` 后缀 | `LOGGER_TOKEN`（生态模块） |
| `_OPTIONS` 后缀 | `LOGGER_OPTIONS`、`CACHE_OPTIONS` |

生态模块（`titan-cache`、`titan-redis` 等）对其导出的令牌统一使用 `_TOKEN` 后缀。

## 反模式 {#anti-patterns}

- **字符串令牌。** 某些 DI 框架接受 `'logger'` 作为令牌，但 Nexus 不支持。请使用 `createToken` 获取带类型的唯一标识。
- **在实现文件中声明令牌。** 注入 `LOGGER` 的消费方不应该为了获取令牌而不得不导入实现文件。请将令牌放在单独的文件（或 `*.tokens.ts` 汇总导出文件）中，并让实现文件也从该处导入。
- **在消费位置重新创建令牌。** 虽然 `createToken` 会通过其全局注册表对纯名称进行去重协调，但在每个调用点重新派生令牌十分脆弱（拼写错误或任何元数据参数都会破坏标识一致性）。请始终导入同一个令牌实例。
