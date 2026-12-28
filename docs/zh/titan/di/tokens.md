---
sidebar_position: 4
id: "zh/titan/di/tokens"
slug: "/zh/docs/titan/di/tokens"
title: "令牌"
description: "类令牌、符号令牌、多值令牌、延迟令牌、异步令牌、可选令牌、配置令牌、流令牌——全面了解令牌家族。"
locale: "zh"
canonicalId: "titan/di/tokens"
canonicalSha256: "bef9f4e5b56d1a44"
---

# 令牌 {#tokens}

令牌是容器用于查找提供者的键。Nexus 为不同使用场景提供了一套丰富的令牌构造器。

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

幽灵属性 `type?: T` 用于在编译期承载值的类型信息以供类型检查；在运行时，令牌通过引用相等性进行匹配（唯一标识为 `id` symbol）。

## 令牌类型 {#token-kinds}

### 类令牌——类本身 {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

当你拥有一个具体类时，该类**本身就是**令牌。这是服务类最地道的写法。

### 符号令牌——`createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

名称既是调试标签**也是**注册表键：`createToken` 会在进程全局注册表中按名称进行缓存，因此两次调用 `createToken('Logger')`（不带元数据时）会返回**同一个**令牌实例。令牌在运行时依然通过 `symbol` 标识进行匹配——注册表只是确保给定名称共享同一标识。

适用场景：接口、配置集合、第三方类型。

### 多值令牌——`createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

请使用 `resolveAll(token)`（或来自 `@omnitron-dev/titan/decorators` 的 `@InjectAll(token)`）——`container.resolve(VALIDATORS)` 只会返回第一个提供者。适用场景：插件注册、中间件链、校验器。参阅[多重注入](./multi-injection.md)。

### 可选令牌——`createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

运行时可通过 `isOptionalToken(token)` 对其进行区分。

### 延迟令牌——`createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

将令牌标记为延迟解析（`isLazy: true`）；搭配 `container.resolveLazy(AUTH)` 使用可将实例化推迟到首次使用时。适合用来打破循环导入依赖图。参阅[循环依赖](./circular-dependencies.md)。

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

专为配置集合设计的强类型令牌。`@omnitron-dev/titan/module/config` 模块内部即使用此类令牌。

### 流令牌——`createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

用于流式值（异步可迭代对象）的令牌。适用于提供者持续产出数据的高级模式。

### 作用域令牌——`createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

将默认作用域固化到令牌中；注册到该令牌的提供者会继承此作用域，除非显式覆盖。

## 类到令牌辅助函数 {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

当你需要四处传递令牌（例如用于日志或错误信息）而不想每次都从类重新推导时非常有用。

## 注入令牌 {#injecting-tokens}

在类中，对非类令牌请使用 `@Inject(TOKEN)`：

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

类令牌不需要使用 `@Inject`——Titan 会利用 TypeScript 生成的构造函数元数据。而基于 symbol 的令牌始终需要 `@Inject`，因为 TypeScript 无法为其生成元数据。

## 令牌唯一性 {#token-uniqueness}

令牌在运行时通过 `symbol` 标识进行匹配，而 `createToken` 通过一个进程全局、按名称索引的注册表来维护这一标识：两次调用 `createToken('Logger')`（不带元数据时）会返回**同一个**令牌。传入元数据则会绕过缓存，生成一个全新的、未缓存的令牌。

为了代码清晰起见，仍然建议在共享模块中声明一次共享令牌并在各处导入，而不是依赖按名称索引的注册表来协调各自独立创建的令牌。

## 令牌命名规范 {#token-naming-conventions}

| 规范              | 示例                               |
| ----------------- | ---------------------------------- |
| `SCREAMING_SNAKE` | `LOGGER`, `API_KEY`, `DB_POOL`     |
| 描述性名称        | `'Logger'`, `'DatabasePool'`       |
| 后缀 `_TOKEN`     | `LOGGER_TOKEN`（生态模块）         |
| 后缀 `_OPTIONS`   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

生态模块（`titan-cache`、`titan-redis` 等）对其导出的令牌统一使用 `_TOKEN` 后缀。

## 反模式 {#anti-patterns}

- **裸字符串或 symbol 令牌。** 虽然 `ServiceIdentifier<T>` 在编译期和运行时都接受原始 `string` 和 `symbol` 令牌，但裸字符串不携带幽灵值类型，且容易因拼写错误引发静默冲突。建议优先使用 `createToken<T>(name)` 来获得带类型的标识。
- **在实现文件中声明令牌。** 注入 `LOGGER` 的消费方不应该仅仅为了获取令牌而不得不导入其实现。请将令牌放在独立的文件（或 `*.tokens.ts` 汇总导出文件）中，由实现文件一并导入。
- **在消费处重新创建令牌。** 虽然 `createToken` 会通过全局注册表协调纯名称令牌，但在每个调用处重新生成令牌十分脆弱（任何拼写错误或传入元数据参数都会破坏标识一致性）。请始终导入同一个令牌实例。
