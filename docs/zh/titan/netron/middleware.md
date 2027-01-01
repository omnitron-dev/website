---
sidebar_position: 3
id: "zh/titan/netron/middleware"
slug: "/zh/docs/titan/netron/middleware"
title: "RPC 中间件"
description: "用于横切关注点的单次调用包装。"
locale: "zh"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a079a8ed4c3b3a72"
---

# RPC 中间件 {#rpc-middleware}

RPC 中间件用于包装基于 HTTP 的 Netron 调用。它运行在服务端，围绕请求分发过程执行。适用于需要统一应用的横切关注点——如认证检查、速率限制、链路追踪、日志记录与指标采集。

中间件是**一种 HTTP 传输层特性**。其管道位于 `netron/transport/http/middleware/`，实际的对外接口是 `MiddlewarePipeline` 类（位于 `netron/transport/http/middleware/pipeline.ts` 中的 `MiddlewarePipeline`）——并不存在 `INetronMiddleware` 接口，也没有 `netron.use()` 方法。持久连接传输层（WebSocket / TCP / Unix）**不会**实例化该管道。它们在数据包分发时直接调用与 HTTP 认证中间件相同的调用授权函数：检查已注册的 ACL、声明的方法要求以及可选的默认拒绝策略。调用包装器会接收由此产生的权限上下文。因此，本页介绍的模式仅适用于通过 HTTP 提供服务的场景。（下文使用的传输层无关*上下文*类型 `NetronMiddlewareContext` 定义于 `netron/transport/http/middleware/types.ts` 中的 `NetronMiddlewareContext`，并被 HTTP 专属扩展所复用。）

> 请勿将其与包装容器解析过程的 **DI 中间件**混淆。两者的区别请参阅 [DI 中间件](../di/middleware.md)。

## 中间件函数 {#the-middleware-function}

中间件是一个普通函数，而非带有 `handle()` 方法的类：

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx`（`NetronMiddlewareContext`）携带以下属性：

- `peer` —— 处理该调用的 `LocalPeer | RemotePeer`。
- `serviceName` / `methodName` —— 正在被调用的服务与方法名称。
- `input` —— 调用输入；`result` —— 返回值（在 `next()` 前后读取或设置）。
- `error` —— 若分发过程抛出异常，则设置此字段。
- `metadata` —— 用于存放单次调用数据的 `Map<string, unknown>`；认证上下文和授权请求头均存储在此处（`ctx.metadata.get('authContext')`）。
- `timing` —— `{ start, middlewareTimes }`。
- `signal` / `deadline` —— 可选的 `AbortSignal` 以及与 `getCurrentInvocationContext()` 共享的本地 `performance.now()` 调用截止时间。
- `skipRemaining` —— 设为 `true` 可短路跳过当前阶段的剩余中间件。

HTTP 专属的 `HttpMiddlewareContext` 在此基础上扩展了 `request`、`response`、`route`、`params`、`query`、`body` 和 `cookies`。

`next()` 用于调用下一个中间件（或执行请求分发）。它返回 `Promise<void>` —— 没有直接返回值，请通过读写 `ctx.result` 来获取或修改结果。

## 注册中间件 {#registering-middleware}

中间件注册在 HTTP 服务器的 `MiddlewarePipeline`（`httpServer.globalPipeline`）上，而非 `Netron` 上。该管道暴露以下方法：

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

每次注册均接收一个可选的 `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）和一个 `MiddlewareStage`。实际上，HTTP 服务器会自动装配其默认中间件（如请求 ID、令牌提取、`NetronAuthMiddleware`）；应用引导代码则可在构建传输层的位置添加自定义中间件。

## 阶段与执行顺序 {#stages-and-order}

管道按五个**阶段**（`MiddlewareStage`）依次运行；同一阶段内的中间件按 `priority` 排序（数值越小越先执行，默认值为 `100`）：

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** —— 最早执行；HTTP 服务器在此阶段注册请求 ID 生成与令牌提取中间件。
- **`PRE_INVOKE`** —— 在方法执行前运行；认证/授权（`NetronAuthMiddleware`）、速率限制及参数校验均属于此阶段。
- **`POST_INVOKE` / `POST_PROCESS`** —— 在分发完成后运行；用于响应格式塑形、压缩与日志记录。
- **`ERROR`** —— 当任一阶段抛出异常时运行。

通过为开销较小的检查分配更低的 `priority`，将其置于高开销操作之前（例如将速率限制查询放在复杂解析之前）。

## 自定义中间件示例——耗时统计 {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan 还在 `NetronBuiltinMiddleware` 和 `HttpBuiltinMiddleware`（`@omnitron-dev/titan/netron/transport/http`）上提供了开箱即用的中间件工厂：

| 命名空间 | 内置中间件辅助函数 |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware`（以及对应的 `*Middleware` 别名） |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## 通过装饰器配置单方法策略 {#per-method-policy-via-decorators}

来自 `@omnitron-dev/titan/decorators` 的方法装饰器（`@Auth`、`@RateLimit`、`@Cache`）**并非**中间件类——它们只是将 `reflect-metadata` 元数据标记到方法上（`METHOD_AUTH`、`METHOD_RATE_LIMIT`、`METHOD_CACHE`）。

- **`@Auth`（以及 `@Public({ auth })`）**会由 Netron 的 HTTP 认证中间件以及 WebSocket / TCP / Unix 的内联分发路径自动强制执行。
- **来自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` 和 `@Cache`** 在 `v0.4.45` 中仅负责附加元数据——Netron 分发器**不会**自动执行它们。如需按方法进行速率限制，请使用来自 [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) 的 `@RateLimit`，或在 `@Auth({ policies })` 中使用 `BuiltInPolicies.rateLimit`；如需针对整个监听器设置请求预算，请在传输服务器上配置 `TransportRequestLimiter` / `options.rateLimit`。

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

授权策略也可以直接内联声明在 `@Public` 本身上（`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`）。

## 将中间件限定到特定方法 {#scoping-middleware-to-specific-methods}

系统中没有 `@Skip` 装饰器。若需限定（或排除）中间件的适用范围，请使用 `MiddlewareConfig` 上的注册过滤器——即 `services` / `methods`（字符串列表或 `RegExp`）以及 `condition`：

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

内置认证中间件（`createAuthMiddleware` / `NetronAuthMiddleware`）还接受 `skipServices` / `skipMethods` 选项（`AuthMiddlewareOptions`），且任何中间件都可以设置 `ctx.skipRemaining` 来短路跳过当前阶段的剩余中间件（管道会在 `MiddlewarePipeline` 中响应 `ctx.skipRemaining`）。

## 修改请求 {#modifying-the-request}

中间件可以在调用 `next()` 之前修改 `ctx.input` —— 例如规范化输入或注入派生数据：

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

请谨慎修改输入。针对内容规则的校验更适合放在单方法层处理；中间件应专注于横切性的转换（如规范化、去除首尾空白、转换为标准格式）。

## 修改响应 {#modifying-the-response}

`next()` 会执行请求分发并填充 `ctx.result`；可在其返回后对结果进行转换：

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

适用于统一响应包装（response envelope）、版本标记与敏感信息脱敏。

## 错误拦截 {#error-interception}

分发过程中的错误会表现为 `next()` 抛出的异常（同时也会设置在 `ctx.error` 上）。常见处理模式如下：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

避免吞掉异常。被中间件静默抑制的错误会导致隐蔽的静默失败；客户端会收到看似成功、实则毫无有效结果的响应。

## 反模式 {#anti-patterns}

- **多次调用 `next()`。** 其行为是未定义的。链中的部分中间件会被执行两次；客户端可能会收到两次响应或格式错误的响应。
- **基于条件跳过 `next()`。** 如果你绕过了目标方法的执行，就必须产生一个返回值。绕过执行适用于缓存中间件（直接返回缓存值）；而对于守卫逻辑，则应改为抛出错误。
- **执行耗时较长的异步任务。** 每个中间件都会延长单次调用的总耗时。请保持中间件轻量快速，或在 `next()` 返回后异步执行非关键操作（例如异步日志记录）。
- **通过全局变量在中间件之间共享状态。** 请使用 `ctx.metadata` —— 它按调用隔离，互不干扰。
