---
sidebar_position: 2
id: "zh/titan/di/providers"
slug: "/zh/docs/titan/di/providers"
title: "提供者"
description: "Nexus 支持的提供者类型以及用于构建它们的辅助函数。"
locale: "zh"
canonicalId: "titan/di/providers"
canonicalSha256: "7f1a3f6a4d0efb5d"
---

# 提供者 {#providers}

提供者用于告诉容器*如何*为令牌（token）生成值。Nexus 提供了四种核心形式以及异步 / 条件 / 多重（multi）变体——以及用于生成它们的辅助函数。

```typescript
import {
  createValueProvider,
  createFactoryProvider,
  createClassProvider,
  createTokenProvider,
  createMultiProvider,
  createConditionalProvider,
  isAsyncProvider,
  isMultiProvider,
  isConstructor,
  hasScope,
} from '@omnitron-dev/titan/nexus';
```

## 1. ClassProvider —— `useClass` {#1-classprovider--useclass}

默认形式。容器会对该类调用 `new`，并首先解析其构造函数的依赖项。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` 还接受 `condition`（上下文谓词）和 `fallback`（当条件不满足时使用的提供者）。`async` 以及 `timeout`/`retry` 属于 `FactoryProvider`，而不属于 `ClassProvider`。

在 Titan 中，这就是 `@Module({ providers: [ConsoleLogger] })` 最终转换成的形式。直接传入类的写法是简写形式：

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

适用场景：值是你可以控制的类，且容器能够构造它。

## 2. ValueProvider —— `useValue` {#2-valueprovider--usevalue}

预先构建好的值。容器每次都会返回同一个值。

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

或者通过辅助函数创建——注意，辅助函数接收令牌并返回一个 `[token, provider]` 元组，可以直接展开传入 `register`：

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

适用场景：值是数据、外部对象或常量。

## 3. FactoryProvider —— `useFactory` {#3-factoryprovider--usefactory}

一个（在每个作用域内）调用一次以生成值的函数。工厂函数可以通过 `inject` 声明自身的依赖项。

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [ConfigService],
  scope:  Scope.Singleton,
});
```

工厂函数可以返回 Promise；此时需使用 `async: true` 进行声明，或在调用方使用 `resolveAsync`：

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [ConfigService],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

适用场景：值需要异步初始化、复杂的构造逻辑或运行时决策。

## 4. TokenProvider —— `useToken` {#4-tokenprovider--usetoken}

将一个令牌别名为另一个令牌。解析该别名时，将返回另一个令牌所解析出的值。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

适用场景：希望两个令牌指向同一个对象——例如通过特性开关控制使用哪种实现、抽象包装器，或在两个接口之间进行渐进式迁移。

## 5. MultiProvider —— `multi: true`（或 `createMultiProvider`） {#5-multiprovider--multi-true-or-createmultiprovider}

多个提供者注册到同一个多值令牌（multi-token）。解析时将返回一个数组。

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator, multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

const validators = container.resolve(VALIDATORS);  // IValidator[]
```

完整模式请参见[多重注入](./multi-injection.md)。

## 条件提供者 —— `createConditionalProvider` {#conditional-providers--createconditionalprovider}

```typescript
import { createConditionalProvider } from '@omnitron-dev/titan/nexus';

// createConditionalProvider(token, provider, condition, fallback?)
// returns a [token, provider] tuple with `condition`/`fallback` attached.
const [token, provider] = createConditionalProvider(
  BILLING_SERVICE,
  { useClass: StripeBillingService, scope: Scope.Singleton },
  (ctx) => ctx.metadata?.billingProvider === 'stripe',
  { useClass: NoopBillingService },
);

container.register(token, provider);
```

`condition` 谓词会在解析时针对 `ResolutionContext` 运行；如果返回 false，则会使用 `fallback` 提供者。（`condition` 和 `fallback` 是每种提供者形式的一等字段——请参阅 `types.ts`。）

## 提供者选项摘要 {#provider-options-summary}

| 选项 | 默认值 | 作用 |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope` | `Scope.Singleton` | 生命周期 —— 请参见[作用域](./scopes.md) |
| `inject` | `[]` | 传入 `useFactory` 参数或构造函数参数的令牌 |
| `multi` | `false` | 多重注入 —— 每个令牌对应多个提供者 |
| `async` | `false` | 仅限 `FactoryProvider` —— 提供者返回 Promise |
| `condition` | — | 上下文谓词；为 false 时回退到 `fallback` |
| `fallback` | — | 当 `condition` 返回 false 时使用的提供者 |

## 提供者谓词 {#provider-predicates}

用于内省的辅助谓词函数：

| 函数 | 检查内容 |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)` | 该值是否为类构造函数？ |
| `isAsyncProvider(provider)` | 该提供者是否生成 Promise？ |
| `isMultiProvider(provider)` | 是否以 `multi: true` 注册？ |
| `hasScope(provider)` | 该提供者是否具有显式作用域？ |

## 如何在不同提供者类型之间选择 {#choosing-between-provider-types}

| 如果你有…… | 使用 |
| ------------------------------------------------------------ | -------------------------------- |
| 可以直接通过 `new` 实例化的类 | `useClass` |
| 预先构建的对象、字面量或常量 | `useValue` |
| 用于生成值的函数（同步或异步） | `useFactory` |
| 需要镜像另一个令牌的令牌 | `useToken` |
| 面向同一个消费方的多个独立贡献项 | `multi: true` |
| 基于上下文 / 配置的条件逻辑 | `createConditionalProvider` |

## 反模式 {#anti-patterns}

- **将 `useFactory` 用于简单构造。** 如果工厂函数仅仅是 `() => new MyClass()`，请改用 `useClass`。
- **将 `useValue` 用于可变共享状态。** `useValue` 提供者每次都会返回*同一个引用*。如果消费方对其进行了修改，该状态就会变成全局变更。请将可变状态封装在类中。
- **在热点路径中使用异步提供者。** 异步解析会在每次调用时（按作用域）等待 Promise。建议优先在 `onStart` 生命周期钩子中提前完成异步初始化。
