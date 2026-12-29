---
sidebar_position: 3
id: "zh/titan/netron/middleware"
slug: "/zh/docs/titan/netron/middleware"
title: "RPC 中间件"
description: "针对横切关注点的按次调用包装机制。"
locale: "zh"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a5b6c4846798488b"
---

# RPC 中间件 {#rpc-middleware}

RPC 中间件用于在 HTTP 传输层包装 Netron 调用。它在服务端运行，环绕调用分发过程执行，适用于需要统一处理的横切关注点——例如鉴权校验、限流、链路追踪、日志记录和指标采集。

中间件是 **HTTP 传输层的特性**。其管线位于 `netron/transport/http/middleware/`，真正的对外接口是 `MiddlewarePipeline` 类（位于 `netron/transport/http/middleware/pipeline.ts` 中的 `MiddlewarePipeline`）——既不存在 `INetronMiddleware` 接口，也没有 `netron.use()` 方法。长连接传输层（WebSocket / TCP / Unix）**不会**实例化该管线。它们在数据包分发时调用的调用鉴权函数，与 HTTP 认证中间件使用的是同一个：包含已注册的 ACL、声明的方法要求以及可选的默认拒绝策略。调用包装器会接收由此产生的权限上下文。因此，本页介绍的模式适用于通过 HTTP 提供服务的场景。（下文使用的传输无关*上下文*类型 `NetronMiddlewareContext` 在 `netron/transport/http/middleware/types.ts` 中的 `NetronMiddlewareContext` 处统一定义，并由 HTTP 专用扩展复用。）

> 不要与包装容器解析的 **DI 中间件**混淆。两者的区别请参见 [DI 中间件](../di/middleware.md)。

## 中间件函数 {#the-middleware-function}

中间件是一个普通函数，而不是带有 `handle()` 方法的类：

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

`ctx`（`NetronMiddlewareContext`）携带以下内容：

- `peer` —— 处理该调用的 `LocalPeer | RemotePeer`。
- `serviceName` / `methodName` —— 正在被调用的服务名与方法名。
- `input` —— 调用输入；`result` —— 返回值（在 `next()` 前后设置）。
- `error` —— 当分发过程抛出异常时设置。
- `metadata` —— 用于存放单次调用数据的 `Map<string, unknown>`；认证上下文和授权请求头均存储于此（`ctx.metadata.get('authContext')`）。
- `timing` —— `{ start, middlewareTimes }`。
- `skipRemaining` —— 设为 `true` 可短路跳过当前阶段的其余中间件。

HTTP 专用的 `HttpMiddlewareContext` 在此基础上扩展了 `request`、`response`、`route`、`params`、`query`、`body`、`cookies`。

`next()` 用于调用下一个中间件（或执行分发）。它返回 `Promise<void>` —— 没有需要返回的结果；请直接读写 `ctx.result`。

## 注册中间件 {#registering-middleware}

中间件注册在 HTTP 服务器的 `MiddlewarePipeline`（`httpServer.globalPipeline`）上，而非 `Netron` 实例上。该管线暴露了以下接口：

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

每次注册都接受一个可选的 `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）和一个 `MiddlewareStage`。在实际使用中，HTTP 服务器会默认接入自身的基础中间件（请求 ID、令牌提取以及 `NetronAuthMiddleware`）；应用启动代码则在构建传输层的位置添加自定义中间件。

## 阶段与执行顺序 {#stages-and-order}

管线按五个**阶段**（`MiddlewareStage`）运行，在同一阶段内，中间件按 `priority` 排序（数值越小越先执行，默认为 `100`）：

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** —— 最早执行；HTTP 服务器在此注册请求 ID 生成和令牌提取。
- **`PRE_INVOKE`** —— 在方法运行前执行；认证/鉴权（`NetronAuthMiddleware`）、限流以及参数校验属于这一阶段。
- **`POST_INVOKE` / `POST_PROCESS`** —— 在分发完成后执行；负责响应封装、压缩与日志记录。
- **`ERROR`** —— 当某个阶段抛出异常时运行。

通过为开销较小的检查设置更低的 `priority`，将其放在开销较大的操作之前执行（例如在繁重的解析之前先做限流查询）。

## 自定义中间件——耗时统计 {#a-custom-middleware--timing}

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

Titan 还在 `NetronBuiltinMiddleware` 和 `HttpBuiltinMiddleware`（`@omnitron-dev/titan/netron/transport/http`）上内置了现成的中间件工厂函数：

| 命名空间 | 现成中间件辅助函数 |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware`（外加 `*Middleware` 别名） |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## 通过装饰器配置方法级策略 {#per-method-policy-via-decorators}

来自 `@omnitron-dev/titan/decorators` 的方法装饰器（`@Auth`、`@RateLimit`、`@Cache`）**不是**中间件类——它们只是将 `reflect-metadata` 元数据标记到方法上（`METHOD_AUTH`、`METHOD_RATE_LIMIT`、`METHOD_CACHE`）。

- **`@Auth`（以及 `@Public({ auth })`）** 会由 Netron 的 HTTP 认证中间件以及 WebSocket / TCP / Unix 上的内联分发路径自动强制执行。
- **来自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` 和 `@Cache`** 在 `v0.4.43` 中仅附加元数据——Netron 分发器**不会**自动执行它们。如需方法级限流，请使用 [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) 中的 `@RateLimit`，或在 `@Auth({ policies })` 中使用 `BuiltInPolicies.rateLimit`；如需监听器级别的全局请求配额，请在传输层服务器上配置 `TransportRequestLimiter` / `options.rateLimit`。

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

鉴权策略也可以直接内联写在 `@Public` 上（`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`）。

## 将中间件作用域限定到特定方法 {#scoping-middleware-to-specific-methods}

系统中不存在 `@Skip` 装饰器。若要限定（或排除）中间件的作用范围，请使用 `MiddlewareConfig` 上的注册过滤选项——`services` / `methods`（字符串列表或 `RegExp`）以及 `condition`：

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

内置的认证中间件（`createAuthMiddleware` / `NetronAuthMiddleware`）同样支持 `skipServices` / `skipMethods` 选项（`AuthMiddlewareOptions`），且任意中间件都可以通过设置 `ctx.skipRemaining` 来短路跳过当前阶段的其余中间件（由 `MiddlewarePipeline` 在 `ctx.skipRemaining` 处检查并执行）。

## 修改请求 {#modifying-the-request}

中间件可以在调用 `next()` 之前修改 `ctx.input` —— 例如用于规范化输入或注入派生数据：

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

请谨慎修改输入。针对内容规则，方法级校验是更合适的选择；中间件应当只处理横切面的转换（例如规范化、去除首尾空白、转换为标准格式等）。

## 修改响应 {#modifying-the-response}

`next()` 会执行调用分发并填充 `ctx.result`；你可以在其后对结果进行转换：

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

这非常适合用于统一响应信封包装、添加版本标记或敏感信息脱敏。

## 错误拦截 {#error-interception}

分发过程中的错误会表现为 `next()` 抛出的异常（同时也会设置到 `ctx.error` 上）。常见模式如下：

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

避免静默吞掉错误。被中间件压制而不继续抛出的错误会变成静默失败；客户端会收到一个没有实际结果的成功响应。

## 反模式 {#anti-patterns}

- **多次调用 `next()`。** 其结果是未定义的。链中的部分中间件会被执行两次；客户端可能会收到两次响应或收到格式损坏的响应。
- **基于条件跳过 `next()`。** 如果你绕过了方法执行，就必须负责生成返回值。绕过执行适用于缓存中间件（返回缓存值）；而对于守卫（guard）逻辑，请改为抛出错误。
- **长时间运行的异步任务。** 每个中间件都会延长调用耗时。请保持中间件轻量快速，或在 `next()` 返回后异步执行（例如异步日志记录）。
- **通过全局变量在中间件之间共享状态。** 请使用 `ctx.metadata` —— 它是按次调用隔离的。
