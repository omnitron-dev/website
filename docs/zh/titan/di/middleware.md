---
sidebar_position: 7
id: "zh/titan/di/middleware"
slug: "/zh/docs/titan/di/middleware"
title: "DI 中间件"
description: "对容器解析本身进行包装——重试、缓存、限流、熔断、日志、校验与事务。"
locale: "zh"
canonicalId: "titan/di/middleware"
canonicalSha256: "8e3aeea84facba20"
---

# DI 中间件 {#di-middleware}

DI 中间件用于包装**容器解析（container resolution）**过程。它在构造阶段执行，而非方法调用阶段。请使用它为提供者（provider）的构造方式添加横切行为，而不是用于修改提供者方法的调用方式。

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

> **DI 中间件 ≠ Netron 中间件。** 本页介绍的是对提供者解析过程的包装。如需包装每次调用的 RPC 分发，请参阅 [Netron 中间件](../netron/middleware.md)。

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

- `token` — 正在解析的 Token。
- `scope` — 当前的解析作用域。
- `parent` — 触发本次解析的上级解析（用于深度和循环依赖追踪）。

`next()` 用于解析该提供者；请确保仅调用一次并返回解析结果。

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

| 中间件                     | 用途                                                      |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | 当构造过程抛出异常时进行重试                              |
| `LoggingMiddleware`        | 记录每次解析及其耗时（使用 `createNullLogger()`——除非替换为自定义日志中间件，否则保持静默） |
| `CachingMiddleware`        | 当 `(container as any).__middlewareCache` 上挂载了 `Map` 时，按 Token 名称缓存已解析的实例（否则为空操作） |
| `RateLimitMiddleware`      | 拒绝超出阈值的解析请求（**异步**——需要使用 `resolveAsync()`） |
| `ValidationMiddleware`     | 根据 Schema 校验已解析的实例                              |
| `TransactionMiddleware`    | 将解析过程包装在事务中（适用于具备数据库感知能力的上下文） |
| `CircuitBreakerMiddleware` | 在连续解析失败后触发熔断                                  |

这些内置中间件分为两种形式。`LoggingMiddleware`、`CachingMiddleware`、`RetryMiddleware`、`ValidationMiddleware` 和 `TransactionMiddleware` 是**预构建的中间件对象**（`export const … = createMiddleware(…)`）——可直接添加使用。`CircuitBreakerMiddleware` 和 `RateLimitMiddleware` 则是**类**，需要通过 `new` 进行实例化（例如 `new RateLimitMiddleware(100, 60000)`）。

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

> **同步与异步中间件：** 任何 `execute` 函数返回 `Promise` 的中间件（包括 `RateLimitMiddleware` 以及任何自定义的 `async` 中间件）只能在 `await container.resolveAsync(token)` 下运行。在注册了异步中间件的情况下调用同步的 `container.resolve(token)`，会抛出 `TitanError('Middleware async/sync mismatch: ...')`。当调用方使用 `container.resolve()` 时，请编写同步的 `execute` 函数。

执行顺序由每个中间件的 `priority` 字段决定（优先级越高越先执行）；容器会在插入时进行排序。中间件不采用数组位置顺序——当顺序很重要时，请显式设置 `priority`。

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

`composeMiddleware(...middlewares)` 接收中间件作为可变参数，并生成一个将它们串联起来的单一中间件。这适用于将一组相关的中间件打包为一个整体，然后通过一次 `addMiddleware()` 调用添加到容器中。请注意，`composeMiddleware` 始终返回一个 **`async`** 中间件——一旦添加到容器中，调用方就必须通过 `await container.resolveAsync(token)` 来解析 Token（同步调用 `container.resolve()` 会抛出 `Middleware async/sync mismatch`）。

`MiddlewarePipeline` 是负责驱动执行的类；容器会在内部创建一个实例，但如果你需要在隔离环境中测试中间件，也可以自行构造它。

## 条件执行 {#conditional-execution}

中间件可以通过 `condition` 针对单次解析选择跳过执行：

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

当 `condition(ctx)` 返回 `false` 时，该次解析将跳过此中间件，直接执行 `next()`。

## 按 Token 限定中间件 {#per-token-middleware}

Nexus 既没有在中间件构造函数中提供内置的 `tokens` 过滤器，也没有在提供者定义中提供 `middleware:` 字段。请如上所示，使用 `condition: (ctx) => ctx.token === MY_TOKEN`（或 `condition: (ctx) => TARGET_TOKENS.has(ctx.token)`）将中间件的作用范围限定到特定 Token。

## 何时编写 DI 中间件 {#when-to-write-di-middleware}

自定义 DI 中间件其实*很少见*。内置中间件已经覆盖了绝大多数场景。仅在需要以下能力时才编写自定义中间件：

- **项目专属遥测** — 将指标发送到内置中间件不支持的监控后端。
- **横切校验** — 断言每个已解析的提供者都符合指定的 Schema。
- **链路追踪插桩** — 为每次解析附加一个 Span。
- **仅限测试的中间件** — 捕获解析图谱以用于测试断言。

大多数应用代码完全不需要编写 DI 中间件。

## 反模式 {#anti-patterns}

- **将业务逻辑放入 DI 中间件。** 它在构造阶段运行，而不是在每次调用时运行。与方法调用相关的关注点属于 Netron 中间件的职责范围。
- **在中间件中产生副作用。** 中间件应当仅进行观察和装饰，而不应修改应用状态。在中间件中继续注册更多提供者是一种不良设计（code smell）。
- **将本应放在 `onStart` 中的异步工作放入中间件。** 繁重的初始化设置应放在生命周期钩子中，以便框架对其执行顺序进行编排。
