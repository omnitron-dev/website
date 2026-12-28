---
sidebar_position: 2
id: "zh/titan/di/providers"
slug: "/zh/docs/titan/di/providers"
title: "提供者"
description: "Nexus 支持的提供者类型以及用于构建它们的辅助函数。"
locale: "zh"
canonicalId: "titan/di/providers"
canonicalSha256: "f5ed3b8f9485830b"
---

# 提供者 {#providers}

提供者（provider）用于告知容器*如何*为某个令牌（token）生成值。Nexus 暴露了四种核心形态，以及异步、条件和多注入等变体——同时还提供了用于生成它们的辅助函数。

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

## 1. ClassProvider — `useClass` {#1-classprovider--useclass}

默认提供者类型。容器会对该类调用 `new`，并首先解析其构造函数依赖。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` 还接受 `condition`（上下文谓词）和 `fallback`（当条件不满足时使用的备用提供者）。`async` 以及 `timeout`/`retry` 属于 `FactoryProvider`，而不属于 `ClassProvider`。

在 Titan 中，`@Module({ providers: [ConsoleLogger] })` 最终会被转换为这种形式。直接传入类本身是其简写形式：

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

适用场景：值是一个由你控制且容器可以直接构造的类。

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

预先构建好的值。容器每次都会返回同一个值。

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

也可以通过辅助函数创建——请注意，这些辅助函数接收令牌作为参数，并返回一个可直接展开传入 `register` 的 `[token, provider]` 元组：

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

适用场景：值是数据、外部对象或常量。

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

用于生成值的函数，在每个作用域（scope）内仅调用一次。工厂函数可以通过 `inject` 声明自身的依赖。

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

工厂函数可以返回 Promise；可通过声明 `async: true` 或在调用方使用 `resolveAsync` 来处理：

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

适用场景：值需要异步初始化、复杂的构造逻辑或运行时动态决策。

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

将一个令牌设为另一个令牌的别名。解析该别名令牌时，会返回目标令牌所解析出的值。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

适用场景：希望两个令牌指向同一个对象——例如通过特性开关（feature flag）控制具体实现、封装抽象层，或在两个接口之间进行渐进式迁移。

## 5. MultiProvider — `multi: true`（或 `createMultiProvider`） {#5-multiprovider--multi-true-or-createmultiprovider}

多个提供者可以注册到同一个多值令牌（multi-token）上。使用 `resolveAll`（或在构造函数中使用来自 `@omnitron-dev/titan/decorators` 的 `@InjectAll`）可以将它们全部解析为一个数组（`container.resolve(VALIDATORS)` 仅返回**第一个**已注册的提供者，若未注册任何提供者则会抛出 `DependencyNotFoundError`）：

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

完整用法请参阅[多注入](./multi-injection.md)。

## 条件提供者 — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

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

`condition` 谓词会在解析时针对 `ResolutionContext` 运行；如果返回 `false`，则会使用 `fallback` 提供者。（`condition` 和 `fallback` 是每种提供者形态的一等字段——详见 `types.ts`。）

## 提供者选项汇总 {#provider-options-summary}

| 选项 | 默认值 | 作用 |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope` | `Scope.Singleton` | 生命周期——参阅[作用域](./scopes.md) |
| `inject` | `[]` | 传给 `useFactory` 参数或构造函数参数的令牌列表 |
| `multi` | `false` | 多注入——每个令牌可对应多个提供者 |
| `async` | `false` | 仅适用于 `FactoryProvider`——提供者返回一个 Promise |
| `condition` | — | 上下文谓词；当返回 false 时回退到 `fallback` |
| `fallback` | — | 当 `condition` 返回 false 时使用的提供者 |

## 提供者谓词函数 {#provider-predicates}

用于内省检查的辅助谓词函数：

| 函数 | 检查内容 |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)` | 值是否为类构造函数 |
| `isAsyncProvider(provider)` | 提供者是否返回 Promise |
| `isMultiProvider(provider)` | 是否以 `multi: true` 注册 |
| `hasScope(provider, scope)` | `provider` 是否声明了指定的 `Scope`（`provider.scope === scope`） |

## 如何选择提供者类型 {#choosing-between-provider-types}

| 如果你的场景是…… | 使用 |
| ------------------------------------------------------------ | -------------------------------- |
| 可以直接通过 `new` 实例化的类 | `useClass` |
| 预先构建的对象、字面量或常量 | `useValue` |
| 生成值的函数（同步或异步） | `useFactory` |
| 一个需要映射到另一个令牌的别名令牌 | `useToken` |
| 为同一个消费方提供多个独立实现 | `multi: true` |
| 基于上下文或配置的条件选择 | `createConditionalProvider` |

## 反模式 {#anti-patterns}

- **`useFactory` 用于简单构造。** 如果工厂函数仅仅是 `() => new MyClass()`，请直接使用 `useClass`。
- **`useValue` 用于可变共享状态。** `useValue` 提供者每次都会返回*同一个引用*。如果消费方修改了它，该状态就会变成全局共享的。请将可变状态封装在类中。
- **在热点路径中使用异步提供者。** 异步解析在每次调用（每个作用域内）都需要等待一个 Promise。建议优先在 `onStart` 生命周期钩子中预先完成异步初始化。
