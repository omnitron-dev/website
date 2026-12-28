---
sidebar_position: 7
id: "zh/titan/di/middleware"
slug: "/zh/docs/titan/di/middleware"
title: "DI 中间件"
description: "包装容器解析本身——重试、缓存、限流、熔断、日志、校验与事务。"
locale: "zh"
canonicalId: "titan/di/middleware"
canonicalSha256: "2c2b58316a4fa4aa"
---

# DI 中间件 {#di-middleware}

DI 中间件用于包装**容器解析**本身。它在构造时运行，而非在调用时运行。使用它可以为提供者的构造方式添加横切行为，而不是用于控制其方法的调用方式。

```typescript
import {
  type Middleware,
  type MiddlewareFunction,
  type MiddlewareNext,
  type MiddlewareResult,
  createMiddleware,
  composeMiddleware,
  MiddlewarePipeline,
  // Built-ins
  RetryMiddleware,
  LoggingMiddleware,
  CachingMiddleware,
  RateLimitMiddleware,
  ValidationMiddleware,
  TransactionMiddleware,
  CircuitBreakerMiddleware,
} from '@omnitron-dev/titan/nexus';
```

> **DI 中间件 ≠ Netron 中间件。** 本页面介绍的是包装提供者的解析过程。若要包装每次调用的 RPC 分发，请参阅 [Netron 中间件](../netron/middleware.md)。

## `Middleware` 接口 {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` 包含以下属性：

- `token` — 正在解析的令牌。
- `scope` — 当前解析作用域。
- `parent` — 触发本次解析的上级解析（用于深度和循环引用追踪）。

`next()` 用于解析提供者；请确保仅调用一次并返回其值。

## 内置中间件 {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| 中间件 | 用途 |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware` | 在构造抛出异常时重试 |
| `LoggingMiddleware` | 记录每次解析及其耗时（使用 `createNullLogger()` —— 除非替换为自定义日志中间件，否则保持静默） |
| `CachingMiddleware` | 当 `(container as any).__middlewareCache` 挂载了 `Map` 时，按令牌名称缓存已解析的实例（否则为空操作） |
| `RateLimitMiddleware` | 拒绝超过阈值的解析请求（**异步** —— 需要调用 `resolveAsync()`） |
| `ValidationMiddleware` | 根据 Schema 校验已解析的实例 |
| `TransactionMiddleware` | 将解析包装在事务中（适用于具备数据库感知能力的上下文） |
| `CircuitBreakerMiddleware` | 在连续解析失败后开启熔断器 |

这些内置中间件分为两种形式：`LoggingMiddleware`、`CachingMiddleware`、`RetryMiddleware`、`ValidationMiddleware` 和 `TransactionMiddleware` 是**预构建的中间件对象**（`export const … = createMiddleware(…)`）——可直接添加使用；`CircuitBreakerMiddleware` 和 `RateLimitMiddleware` 则是需要通过 `new` 实例化的**类**（例如 `new RateLimitMiddleware(100, 60000)`）。

## 应用中间件 {#applying-middleware}

中间件通过 `container.addMiddleware()` 逐个添加，该方法会返回容器本身以支持链式调用：

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
// Note: RateLimitMiddleware is async — once added, resolve tokens with
// `await container.resolveAsync(token)` (sync `container.resolve()` throws
// `Middleware async/sync mismatch`).
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

> **同步与异步中间件：** 任何 `execute` 函数返回 `Promise` 的中间件（包括 `RateLimitMiddleware` 以及所有 `async` 自定义中间件）都只能在 `await container.resolveAsync(token)` 下运行。如果在注册了异步中间件的情况下调用同步的 `container.resolve(token)`，则会抛出 `TitanError('Middleware async/sync mismatch: ...')`。当调用方使用 `container.resolve()` 时，请编写同步的 `execute` 函数。

执行顺序由每个中间件的 `priority` 字段决定（优先级高的先执行）；容器会在插入时进行排序。这里不存在基于数组位置的排序——当顺序很重要时，请显式设置 `priority`。

## 通过 `createMiddleware` 自定义中间件 {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

// Async middleware — invoke resolutions via `await container.resolveAsync(...)`
const InstrumentationMiddleware = createMiddleware({
  name:    'instrumentation',
  execute: async (ctx, next) => {
    const t0 = performance.now();
    try {
      const instance = await next();
      // `ctx.token` is a ServiceIdentifier: a class, a string, a symbol or a
      // Token. Only two of those have `.name`, so use the exported helper.
      metrics.histogram('di.resolve.ms', { token: getTokenName(ctx.token) })
        .observe(performance.now() - t0);
      return instance;
    } catch (e) {
      metrics.counter('di.resolve.errors', { token: getTokenName(ctx.token) }).inc();
      throw e;
    }
  },
});

container.addMiddleware(InstrumentationMiddleware);
```

## 组合中间件 {#composing-middleware}

`composeMiddleware(...middlewares)` 接收中间件作为剩余参数，并生成一个将它们串联起来的单一中间件。这非常适合将相关的中间件分组为一个独立单元，然后通过一次 `addMiddleware()` 调用来添加组合后的中间件。

`MiddlewarePipeline` 是驱动执行的类；容器内部会创建一个实例，但如果你需要隔离测试中间件，也可以自行构造它。

## 条件执行 {#conditional-execution}

中间件可以通过 `condition` 在每次解析时选择跳过执行：

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

当 `condition(ctx)` 返回 false 时，该次解析将跳过此中间件，直接执行 `next()`。

## 针对特定令牌的中间件 {#per-token-middleware}

Nexus 既没有在中间件构造函数上提供内置的 `tokens` 过滤器，也没有在提供者定义中提供 `middleware:` 字段。如上所示，可以使用 `condition: (ctx) => ctx.token === MY_TOKEN`（或 `condition: (ctx) => TARGET_TOKENS.has(ctx.token)`）将中间件的作用域限定到特定令牌。

## 何时编写 DI 中间件 {#when-to-write-di-middleware}

自定义 DI 中间件*并不常见*，内置中间件已经覆盖了绝大多数场景。仅在以下需求时再自行编写：

- **项目专属的遥测** — 向内置中间件不了解的指标后端发送数据。
- **横切校验** — 断言每个已解析的提供者都符合指定 Schema。
- **链路追踪插桩** — 为每次解析附加一个 span。
- **仅限测试的中间件** — 捕获解析图谱以用于测试断言。

大多数应用代码完全不需要编写 DI 中间件。

## 反模式 {#anti-patterns}

- **将业务逻辑放入 DI 中间件。** 它在构造时运行，而非每次调用时运行。与方法调用相关的关注点属于 Netron 中间件的职责。
- **在中间件中产生副作用。** 中间件应当用于观察和装饰，而不应修改应用状态。在中间件中注册更多提供者是一种不良设计信号。
- **把本应放在 `onStart` 中的异步工作塞进中间件。** 繁重的初始化工作应放在生命周期钩子中，以便框架对其进行编排与排序。
