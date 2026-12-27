---
sidebar_position: 7
id: "zh/titan/di/middleware"
slug: "/zh/docs/titan/di/middleware"
title: "DI 中间件"
description: "封装容器解析过程本身——重试、缓存、限流、熔断、日志、校验与事务。"
locale: "zh"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# DI 中间件 {#di-middleware}

DI 中间件用于封装**容器解析**过程。它在构造时运行，而不是在调用时运行。用它来为提供者的构造方式添加横切行为，而非用于控制其方法的调用方式。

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

> **DI 中间件 ≠ Netron 中间件。** 本页介绍如何封装提供者的解析过程。
> 如需封装按次调用的 RPC 分发，请参阅 [Netron 中间件](../netron/middleware.md)。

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

`context` 包含：

- `token` —— 正在解析的令牌。
- `scope` —— 当前解析作用域。
- `parent` —— 触发本次解析的上级解析（用于深度与循环依赖追踪）。

`next()` 用于解析该提供者；请精确调用一次并返回其结果值。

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

| 中间件                     | 用途                                               |
| -------------------------- | -------------------------------------------------- |
| `RetryMiddleware`          | 在构造抛出异常时进行重试                           |
| `LoggingMiddleware`        | 记录每次解析及其耗时                               |
| `CachingMiddleware`        | 按令牌 + 上下文缓存已解析的实例                    |
| `RateLimitMiddleware`      | 拒绝超出阈值的解析请求                             |
| `ValidationMiddleware`     | 根据模式校验已解析的实例                           |
| `TransactionMiddleware`    | 将解析过程包装在事务中（适用于支持数据库的上下文） |
| `CircuitBreakerMiddleware` | 在连续解析失败后打开熔断器                         |

这些中间件分为两种形态。`LoggingMiddleware`、`CachingMiddleware`、
`RetryMiddleware`、`ValidationMiddleware` 和 `TransactionMiddleware`
是**预构建的中间件对象**（`export const … = createMiddleware(…)`）
——可直接添加使用。`CircuitBreakerMiddleware` 和
`RateLimitMiddleware` 则是**类**，需要使用 `new` 进行实例化
（例如 `new RateLimitMiddleware(100, 60000)`）。

## 应用中间件 {#applying-middleware}

中间件通过 `container.addMiddleware()` 逐个添加，该方法会返回容器本身以便链式调用：

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

执行顺序由每个中间件的 `priority` 字段决定（优先级越高越先执行）；容器会在插入时进行排序。这里不采用数组位置排序——当顺序很重要时，请显式设置 `priority`。

## 通过 `createMiddleware` 自定义中间件 {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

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

`composeMiddleware(...middlewares)` 接收剩余参数形式的多个中间件，并生成将它们串联起来的单个中间件。这非常适合将相关中间件分组为一个整体单元，然后通过一次 `addMiddleware()` 调用来添加该组合中间件。

`MiddlewarePipeline` 是驱动中间件执行的类；容器内部会创建一个实例，但如果你需要隔离测试中间件，也可以自行构造一个。

## 条件执行 {#conditional-execution}

中间件可以通过 `condition` 在单次解析时选择跳过执行：

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

当 `condition(ctx)` 返回 false 时，该次解析将跳过此中间件，直接运行 `next()`。

## 按令牌中间件 {#per-token-middleware}

部分中间件套件支持按令牌应用。请查看具体内置中间件是否接受 `tokens` 过滤器，以及提供者定义中是否支持 `middleware:` 字段。具体接口形态因中间件而异，详见各中间件源码中的文档说明。

## 何时编写 DI 中间件 {#when-to-write-di-middleware}

自定义 DI 中间件非常*少见*。内置中间件已覆盖大多数场景。仅当你需要以下能力时才考虑自行编写：

- **项目特定的遥测** —— 向内置中间件未知的指标后端上报数据。
- **横切校验** —— 断言每个已解析的提供者都符合特定模式。
- **链路追踪埋点** —— 为每次解析附加一个 span。
- **仅用于测试的中间件** —— 捕获解析图谱以用于测试断言。

绝大多数应用代码完全不需要编写 DI 中间件。

## 反模式 {#anti-patterns}

- **在 DI 中间件中编写业务逻辑。** 它在构造时运行，而不是在每次调用时运行。与方法调用相关的逻辑应放在 Netron 中间件中。
- **在中间件中产生副作用。** 中间件应当只做观察和装饰，而不应修改应用状态。一个会注册更多提供者的中间件是糟糕的设计信号。
- **将本应放在 `onStart` 中的异步操作放进中间件。** 繁重的初始化工作属于生命周期钩子，框架可以在那里对其执行顺序进行编排。
