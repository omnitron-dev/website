---
sidebar_position: 2
id: "zh/titan/di/providers"
slug: "/zh/docs/titan/di/providers"
title: "提供者"
description: "Nexus 支持的提供者类型及用于构建它们的辅助函数。"
locale: "zh"
canonicalId: "titan/di/providers"
canonicalSha256: "278e75e9c7cb7760"
---

# 提供者 {#providers}

提供者用于告知容器*如何*为某个令牌（token）生成值。
Nexus 提供了四种核心形式以及异步、条件和多重（multi）变体——
同时还提供用于构建它们的辅助函数。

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

默认形式。容器会对该类调用 `new` 进行实例化，并在此之前先解析其
构造函数依赖。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` 还支持 `condition`（上下文谓词函数）和
`fallback`（条件不满足时使用的回退提供者）。`async` 以及
`timeout`/`retry` 属于 `FactoryProvider`，而非 `ClassProvider`。

在 Titan 中，`@Module({ providers: [ConsoleLogger] })` 最终就会转换为
这种形式。直接传入类本身只是它的简写：

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

适用场景：值是你可以控制的类，且容器能够直接实例化它。

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

预先构建好的值。容器每次都会返回同一个值。

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

或者通过辅助函数创建——注意，这些辅助函数接收令牌并返回
`[token, provider]` 元组，可直接展开传入 `register`：

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

适用场景：值是数据、外部对象或常量。

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

一个（在每个作用域内）调用一次以生成值的函数。工厂函数
可以通过 `inject` 声明自身的依赖项。

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [CONFIG_SERVICE_TOKEN],
  scope:  Scope.Singleton,
});
```

工厂函数可以返回一个 Promise；通过 `async: true` 进行声明，
或在调用端使用 `resolveAsync`：

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [CONFIG_SERVICE_TOKEN],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

使用 `resolveAsync`（或 `resolveManyAsync`）时，`FactoryProvider` 还可以
声明 `timeout`（毫秒）和 `retry`：

- 正数的 `timeout` 会限制每次工厂尝试的执行时间——包括未设置
  `async: true` 但返回 Promise 的普通函数（建议在封装的异步工厂上设置
  `async: true`，以防止意外进行同步 `resolve()`）。
- 注入的依赖项会在截止计时器启动前完成解析：第 1 次尝试会复用这些
  已解析的依赖项，不会重复解析瞬态（transient）依赖，而后续重试则会
  重新解析新的瞬态依赖。初始化仅在工厂成功返回后执行，且一旦落定，
  截止计时器会立即清除。
- 超时**不会**取消已在运行的工厂函数体——请仅在可安全重叠执行的
  工厂上启用 `retry`。
- `clearCache()` 会拦截过期的异步解析结果，使进行中的工厂无法
  重新填充已清除的缓存，同时保留销毁追踪；`destroyInstances()` 和
  `dispose()` 会以 `ContainerDisposedError` 拒绝迟到的进行中创建操作，
  并销毁无人认领的迟到资源。

适用场景：值需要异步初始化、复杂的构建逻辑或运行时决策。

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

将一个令牌别名为另一个令牌。解析该别名时，将返回另一个令牌
所解析出的结果。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

适用场景：希望两个令牌指向同一个对象——例如控制具体实现切换的
功能开关、抽象封装层，或两个接口之间的渐进式迁移。

## 5. MultiProvider — `multi: true` (or `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

多个提供者注册到同一个多重令牌（multi-token）。使用 `resolveAll`
（或在构造函数中使用来自 `@omnitron-dev/titan/decorators` 的 `@InjectAll`）
可将它们全部解析为一个数组（`container.resolve(VALIDATORS)` 仅返回
**第一个**已注册的提供者，若未注册任何提供者则抛出 `DependencyNotFoundError`）：

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

完整用法请参阅[多重注入](./multi-injection.md)。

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

`condition` 谓词函数会在解析时针对 `ResolutionContext` 执行；
如果返回 false，则会使用 `fallback` 提供者。（`condition` 和
`fallback` 是每种提供者形式的一等字段——详见 `types.ts`。）

## 提供者选项摘要 {#provider-options-summary}

| 选项         | 默认值               | 作用                                                        |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | 生命周期 — 详见[作用域](./scopes.md)                        |
| `inject`     | `[]`                 | 用于 `useFactory` 参数或构造函数参数的令牌列表              |
| `multi`      | `false`              | 多重注入 — 每个令牌对应多个提供者                           |
| `async`      | `false`              | 仅限 `FactoryProvider` — 提供者返回 Promise（阻止同步 `resolve()`） |
| `timeout`    | —                    | 仅限 `FactoryProvider` — `resolveAsync` 下每次尝试的超时时间（毫秒）（同样约束非 `async` 的 Promise 工厂） |
| `retry`      | —                    | 仅限 `FactoryProvider` — `resolveAsync` 下适用于可安全重叠执行的异步工厂的重试策略 |
| `condition`  | —                    | 上下文谓词函数；当返回 false 时回退到 `fallback`            |
| `fallback`   | —                    | 当 `condition` 返回 false 时使用的提供者                    |

## 提供者谓词 {#provider-predicates}

用于内省检查的辅助谓词函数：

| 函数                           | 检查内容                                    |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | 该值是否为类构造函数？                      |
| `isAsyncProvider(provider)`    | 该提供者是否返回 Promise？                  |
| `isMultiProvider(provider)`    | 该提供者是否以 `multi: true` 注册？         |
| `hasScope(provider, scope)`    | `provider` 是否声明了指定的 `Scope`（`provider.scope === scope`）？ |

## 选择合适的提供者类型 {#choosing-between-provider-types}

| 场景                                                         | 使用方式                         |
| ------------------------------------------------------------ | -------------------------------- |
| 可以直接用 `new` 实例化的类                                  | `useClass`                       |
| 预先构建的对象、字面量或常量                                 | `useValue`                       |
| 生成值的函数（同步或异步）                                   | `useFactory`                     |
| 应镜像另一个令牌的令牌                                       | `useToken`                       |
| 向单个消费者提供多个独立贡献项                               | `multi: true`                    |
| 基于上下文或配置的条件选择                                   | `createConditionalProvider`      |

## 反模式 {#anti-patterns}

- **对简单构造使用 `useFactory`。** 如果工厂函数只是
  `() => new MyClass()`，请改用 `useClass`。
- **对可变共享状态使用 `useValue`。** `useValue` 提供者每次都会
  返回*同一个引用*。如果消费者对其进行修改，该状态就会成为全局状态。
  请将可变状态封装在类中。
- **在热路径中使用异步提供者。** 异步解析在每次调用（每个作用域内）
  都会等待 Promise。建议优先在 `onStart` 生命周期钩子中提前完成异步初始化。

## 销毁与缓存清理 {#disposal-and-cache-clearing}

`container.clearCache()` 会同时清除容器的缓存实例以及当前进行中的
`resolutionState.resolved` 条目，且不会修改父级的 `scopedInstances`。
并发的 `container.dispose()` 调用通过 `AsyncLocalStorage` 追踪当前的
销毁依赖图：独立的调用方会等待完整拆卸完成，随后才会触发
`LifecycleEvent.ContainerDisposed`（可通过 `LifecycleManager.hasListeners(event)`
检查）；而存在循环嵌套的 `dispose()` 调用会立即返回，从而避免死锁。
