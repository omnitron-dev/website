---
sidebar_position: 6
id: "zh/titan/di/contextual-injection"
slug: "/zh/docs/titan/di/contextual-injection"
title: "上下文注入"
description: "根据运行时上下文（当前用户、环境、功能开关、租户）解析不同的提供者。"
locale: "zh"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "0110e674ca9222c4"
---

# 上下文注入 {#contextual-injection}

上下文注入允许单个令牌根据运行时上下文（当前用户、活跃租户、环境或功能开关）解析为**不同的提供者**。相同的依赖，不同的实现，按请求或按作用域动态选择。

整个子系统位于 [`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/titan/src/nexus/context.ts)。它包含四个核心部分：

- **`ContextProvider`** —— 上下文值的键/值容器（`get`/`set`/`has`/…），支持基于父级链的继承。
- **`ContextManager`** —— 持有活跃的 `ContextProvider`（通过 `AsyncLocalStorage` 按异步流隔离）以及解析策略的注册表。
- **`ResolutionStrategy`** —— `{ name, applies(token, ctx), select(providers, ctx) }`；给定候选提供者数组和 `ResolutionContext`，从中选择一个提供者。
- **`ContextAwareProvider`** —— `{ provide(ctx), canProvide?(ctx) }`；其值根据解析上下文计算得出的提供者。

```typescript
import {
  ContextKeys,
  InjectContext,
  TenantStrategy,
  ContextManager,
  createContextKey,
  getContextManager,
  RoleBasedStrategy,
  EnvironmentStrategy,
  FeatureFlagStrategy,
  DefaultContextProvider,
  createContextAwareProvider,
  type ContextKey,
  type ContextProvider,
  type ResolutionStrategy,
  type ContextAwareProvider,
} from '@omnitron-dev/titan/nexus';
```

## 何时使用 {#when-you-need-it}

以下三种场景本质上都归结为“该依赖取决于请求方是谁”：

1. **多租户。** 租户 A 使用与租户 B 不同的存储后端。
2. **功能开关。** 新用户使用新版支付处理器；老用户使用旧版处理器。
3. **按角色区分行为。** 管理员看到带审计信息的查询；普通用户看到普通查询。

如果没有上下文注入，你不得不在每个消费者中编写 `if (tenant === 'X') { useA() } else { useB() }`。上下文注入将这一决策收拢到了容器中。

## 解析如何传递上下文 {#how-resolution-threads-context}

```mermaid
flowchart TD
  Req[Incoming request]
  Set["Middleware: ctx.set(KEY, value)<br/>on the current ContextProvider"]
  Run["runWithContext(ctx, handler)<br/>(AsyncLocalStorage frame)"]
  RC["createResolutionContext(container, scope)<br/>→ folds context values into metadata"]
  Sel["selectProvider(token, providers, rc)<br/>→ runs strategies in order"]
  Resolved[Chosen provider]
  Req --> Set --> Run --> RC --> Sel --> Resolved
```

关于这一流程，有两点值得提前明确：

1. **上下文值存储在 `ContextProvider` 上，而不是 `ContextManager` 上。** `ContextManager.getCurrentContext()` 返回活跃的 `ContextProvider`，而 `get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` 都是**该对象**（`nexus/context.ts` 中的 `ContextProvider` 接口）上的方法。
2. **策略选择是显式调用。** 策略绝不会在裸调 `container.resolve(token)` 时“自动”运行。持有某个令牌多个候选提供者的代码需要调用 `ContextManager.selectProvider(token, providers, resolutionContext)`，该方法会遍历已注册的策略并返回一个提供者（`ContextManager.selectProvider`）。它读取的 `ResolutionContext.metadata` 由 `createResolutionContext` 构建，后者通过 `toObject()` 将当前的 `ContextProvider` 扁平化为普通对象（`createResolutionContext`）。

四个基础构建块：

- **`ContextProvider`** —— 按异步流隔离的键/值容器。
- **`ContextKey<T>`** —— 用于标识单项上下文的类型化键。
- **`ResolutionStrategy`** —— 将 `(候选提供者, 上下文)` 映射为 `单个提供者`。
- **`ContextAwareProvider`** —— 根据解析上下文计算值的提供者。

## 内置策略 {#built-in-strategies}

| 策略 | 读取内容 |
| ----------------------- | ---------------------------------- |
| `TenantStrategy` | 上下文中的租户 ID |
| `RoleBasedStrategy` | 当前用户的角色 |
| `EnvironmentStrategy` | `context.metadata['environment']`（通过 `ContextKeys.Environment` 设置 —— 不会自动读取 `process.env.NODE_ENV`） |
| `FeatureFlagStrategy` | 功能开关查询 |

这些策略与 `ContextManager` 组合使用以驱动解析。

## 定义上下文键 {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` 是框架使用的预定义键注册表（完整标准集合请参见源码）。

## 按请求设置上下文 {#setting-context-per-request}

`ContextManager` 持有策略注册表和活跃上下文。键/值访问器（`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild`）位于 `getCurrentContext()` 返回的 **`ContextProvider`** 上，因此请求中间件通过管理器来设置值：

`ContextManager` 不会自动注册为容器提供者；你可以显式注册一个实例，或从 `@omnitron-dev/titan/nexus` 调用 `getContextManager()`。

```typescript
import { ContextManager, ContextKeys } from '@omnitron-dev/titan/nexus';

@Injectable()
class TenantMiddleware {
  constructor(private readonly contextManager: ContextManager) {}

  async handle(ctx: any, next: () => Promise<any>) {
    const tenantId = ctx.headers.get('x-tenant-id');
    // Set on the active ContextProvider, not on the manager itself.
    this.contextManager.getCurrentContext().set(ContextKeys.Tenant, {
      id: tenantId,
      name: tenantId,
    });
    return next();
  }
}
```

要将上下文绑定到单个异步流——使并发请求彼此看不到对方的值——请用 `runWithContext` 包装请求处理器。活跃的 `ContextProvider` 存储在 `AsyncLocalStorage` 帧中，因此回调内部（包括跨越 `await` 之后）的每次 `getCurrentContext()` 调用看到的都是同一个提供者（`ContextManager.runWithContext`）：

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Nexus 的 `Container` 持有自己的 `ContextManager` 和根 `ContextProvider`。`container.getContext()` 返回该提供者，而 `container.withContext(fn)` 在容器的上下文帧内运行 `fn`（`Container.getContext` / `Container.withContext`）——当你在 HTTP 层之外编排上下文时非常方便。

## 端到端：上下文驱动的提供者选择 {#end-to-end-context-driven-provider-selection}

下面是完整闭环，对应 `test/nexus/context/context.spec.ts` 中的集成测试。我们填充一个请求作用域的上下文，在其中运行处理器，构建 `ResolutionContext`，然后让策略从候选数组中选出正确的提供者：

```typescript
import {
  ContextManager,
  ContextKeys,
  Scope,
} from '@omnitron-dev/titan/nexus';

const manager = new ContextManager(); // default strategies pre-registered

// 1. Build the request context and fill it with the facts strategies read.
const requestContext = manager.createScopedContext();
requestContext.set(ContextKeys.User, { id: '1', name: 'Ada', roles: ['admin'] });
requestContext.set(ContextKeys.Tenant, { id: 'tenant1', name: 'Acme' });
requestContext.set(ContextKeys.Environment, 'production');
requestContext.set(ContextKeys.Features, ['newUI']);

// 2. The candidate providers for one logical token. Each carries the
//    discriminator its strategy looks at (environment / tenant / feature /
//    requiredRole). These are plain descriptors, not container registrations.
const providers = [
  { environment: 'development', value: 'dev-service' },
  { environment: 'production', value: 'prod-service' },
];

// 3. Run the handler inside the context, then select.
const chosen = await manager.runWithContext(requestContext, async () => {
  const resolutionContext = manager.createResolutionContext(
    /* container */ undefined,
    Scope.Request,
  );
  // resolutionContext.metadata now contains { user, tenant, environment,
  // features, ... } flattened from the current ContextProvider.

  return manager.selectProvider(SOME_TOKEN, providers, resolutionContext);
});

chosen.value; // 'prod-service' — EnvironmentStrategy matched 'production'
```

解析 `ContextManager.selectProvider` 的执行过程：

- 当候选数量为 0 或 1 时，`selectProvider` 会直接短路返回。
- 否则，它会**按注册顺序**遍历策略（默认依次为 `environment`、`feature-flag`、`tenant`、`role-based`），并对每个策略调用 `applies(token, ctx)`。
- 第一个 `applies` 返回 `true` 的策略会执行 `select(providers, ctx)`；如果返回了真值提供者，则该提供者胜出。在本例中，`EnvironmentStrategy.applies` 为 true（metadata 中包含 `environment`），其 `select` 匹配到 `provider.environment === 'production'`。
- 如果没有适用的策略（或没有策略选出结果），则回退到 `providers[0]`。

由于 `environment` 最先注册，当它和 `tenant` 都能匹配时，它的优先级更高——注册顺序决定了平局裁决。

## 构建上下文感知提供者 {#building-a-context-aware-provider}

`createContextAwareProvider` 是面向 `ContextAwareProvider` 接口（`{ provide(context), canProvide?(context) }`）的恒等辅助函数（位于 `nexus/context.ts` 中的 `createContextAwareProvider`）。它原样返回传入的参数；唯一的作用是为你提供类型约束。`provide` 回调接收活跃的 `ResolutionContext` 并返回对应的值（或其 Promise）；可选的 `canProvide` 允许提供者选择退出某个上下文：

```typescript
import { createContextAwareProvider } from '@omnitron-dev/titan/nexus';

const storageProvider = createContextAwareProvider<IStorage>({
  provide(context) {
    const tenant = context.metadata?.['tenant'];
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalStorage();
  },
  canProvide(context) {
    return context.metadata?.['tenant'] !== undefined;
  },
});

const storage = await storageProvider.provide(resolutionContext);
```

所有分支逻辑都在 `provide` 内部；你可以从 `context.metadata` 中读取任何需要的内容，该对象由 `createResolutionContext` 通过 `toObject()` 从当前 `ContextProvider` 填充而来——因此以 `ContextKeys.Tenant`（名称为 `'tenant'`）设置的键可以通过 `context.metadata['tenant']` 读取。

这与 `ResolutionStrategy` 是**截然不同**的机制。上下文感知提供者根据上下文计算出*一个*值；策略则是从*多个*预构建的提供者中*做出选择*。当值适合内联低成本计算时，使用上下文感知提供者；当有多个具体实现需要挑选时，使用策略（配合 `selectProvider`）。

## 与作用域组合 {#composition-with-scopes}

上下文提供者通常位于 `Request` 作用域中——上下文随请求而变化，因此解析结果也应如此。处于 `Singleton` 作用域的上下文提供者只会解析一次并缓存结果，从而违背了使用初衷。

| 作用域 | 在上下文注入下的行为 |
| ------------- | ------------------------------------------------------------- |
| `Singleton` | 策略在首次解析时运行一次；结果永久缓存 |
| `Request` | 策略在每个请求中运行一次；结果在当前请求内缓存 |
| `Transient` | 策略在每次解析时都会运行 |

`Request` 几乎总是正确的选择。（这假设你已将 `selectProvider`/`provide` 接入在该作用域注册的工厂函数中——作用域决定了该工厂函数重新运行的频率，而工厂函数正是调用策略或上下文感知 `provide` 的地方。）

## `@InjectContext` 装饰器 {#injectcontext-decorator}

`@InjectContext(key)` 是一个**参数**装饰器，用于标记构造函数（或方法）参数，使其接收由 `ContextKey` 标识的单个上下文**值**——它不会注入 `ContextManager`：

```typescript
import { InjectContext, ContextKeys } from '@omnitron-dev/titan/nexus';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @InjectContext(ContextKeys.Tenant) private readonly tenant: { id: string; name: string },
  ) {}

  @Public()
  async whoAmI() {
    return this.tenant?.id;
  }
}
```

在底层，该装饰器仅记录元数据：它通过 `Reflect.defineMetadata('context:inject', …)` 将键写入以参数索引为键的 `context:inject` 映射中（即 `InjectContext` 装饰器）。目前 `container.resolve()` 和所有内置 Titan 服务层都不会自动读取 `'context:inject'` 元数据——请在自定义工厂或解析器中自行消费它，或者直接调用 `getContextManager().getCurrentContext().get(key)`。

请谨慎使用它。将上下文拉入业务代码会模糊上下文注入本应划清的边界：理想情况下，服务应该直接拿到正确的*实现*，而从不自行检查上下文。

## 自定义策略 {#custom-strategies}

实现 `ResolutionStrategy` —— `{ name, applies(token, ctx), select(providers, ctx) }` —— 并通过 `contextManager.registerStrategy(...)` 注册：

```typescript
import type { ResolutionStrategy } from '@omnitron-dev/titan/nexus';

const PaymentTierStrategy: ResolutionStrategy = {
  name: 'payment-tier',
  applies: (_token, ctx) => ctx.metadata?.['user']?.tier !== undefined,
  select: (providers, ctx) => {
    const tier = ctx.metadata?.['user']?.tier;     // 'free' | 'premium' | …
    return providers.find((p) => p.tier === tier) ?? providers[0];
  },
};
```

`select` 接收候选提供者**数组**和 `ResolutionContext`，并返回选中的提供者。`applies` 控制该策略是否针对给定的令牌/上下文运行。

`registerStrategy` 以 `name` 作为策略的键，因此注册与内置策略同名的策略会替换它；使用新名称可在默认策略之外追加，或者调用 `unregisterStrategy('environment')` 移除内置策略。新注册的策略会被追加到末尾，因此会在四个默认策略*之后*被评估——顺序很重要，因为第一个同时满足 `applies` 并返回提供者的策略会胜出（参见策略注册与 `selectProvider`）。

## 反模式 {#anti-patterns}

- **对静态决策使用上下文注入。** 如果“使用哪个存储”在启动时就已经确定，请使用普通提供者（或在注册时使用 `EnvironmentStrategy`）。上下文注入会带来运行时开销。
- **在服务内部手动读取上下文。** 上下文注入的意义在于将决策下放到策略或上下文感知提供者中，而不是写进业务逻辑里。
- **忘记设置上下文。** 如果策略需要从从未设置过的上下文中读取 `tenant`，由于没有可匹配的值，`selectProvider` 会回退到 `providers[0]`。请确保设置上下文的中间件（在 `runWithContext` 内）先于选择逻辑执行。
- **带有副作用的策略。** 策略会在解析期间被查询；它们应当是基于上下文的纯函数。
