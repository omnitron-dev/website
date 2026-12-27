---
sidebar_position: 3
id: "zh/titan/netron/middleware"
slug: "/zh/docs/titan/netron/middleware"
title: "RPC 中间件"
description: "围绕单次调用封装横切关注点。"
locale: "zh"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# RPC 中间件 {#rpc-middleware}

RPC 中间件用于封装基于 HTTP 的 Netron 调用。它运行在服务端，围绕分发（dispatch）过程执行。你可以用它统一处理横切关注点——例如鉴权检查、限流、链路追踪、日志记录与指标采集。

中间件是**面向 HTTP 传输层的特性**。其管线位于 `netron/transport/http/middleware/`，实际对外提供的接口是 `MiddlewarePipeline` 类（即 `netron/transport/http/middleware/pipeline.ts` 中的 `MiddlewarePipeline`）——并不存在 `INetronMiddleware` 接口，也没有 `netron.use()` 方法。持久连接传输层（WebSocket / TCP / Unix）**不会**实例化该管线。它们会在数据包分发阶段直接调用与 HTTP 认证中间件相同的调用鉴权函数：包括已注册的 ACL、声明的方法要求以及可选的默认拒绝（default-deny）策略。调用封装器随后会收到生成的权限上下文。因此，本页介绍的模式适用于通过 HTTP 对外提供服务的场景。（下文使用的传输层无关的*上下文*类型 `NetronMiddlewareContext` 统一定义于 `netron/transport/http/middleware/types.ts` 中的 `NetronMiddlewareContext`，并由 HTTP 专用扩展类型复用。）

> 请勿与**依赖注入（DI）中间件**混淆，后者用于封装容器解析过程。两者的区别请参阅[DI 中间件](../di/middleware.md)。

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

`ctx`（`NetronMiddlewareContext`）包含以下字段：

- `peer` —— 处理此次调用的 `LocalPeer | RemotePeer`。
- `serviceName` / `methodName` —— 正在被调用的服务名与方法名。
- `input` —— 调用输入；`result` —— 返回值（在 `next()` 前后读写）。
- `error` —— 若分发过程抛出异常，则在此设置错误对象。
- `metadata` —— 用于存放单次调用数据的 `Map<string, unknown>`；认证上下文与 Authorization 请求头均存储于此（`ctx.metadata.get('authContext')`）。
- `timing` —— `{ start, middlewareTimes }`。
- `skipRemaining` —— 设为 `true` 可短路跳过当前阶段的其余中间件。

HTTP 专用的 `HttpMiddlewareContext` 在此基础上扩展了 `request`、`response`、`route`、`params`、`query`、`body` 与 `cookies`。

`next()` 用于调用下一个中间件（或执行分发）。它返回 `Promise<void>`，不会直接返回调用结果；请改为读写 `ctx.result`。

## 注册中间件 {#registering-middleware}

中间件注册在 HTTP 服务器的 `MiddlewarePipeline` 上，而不是 `Netron` 上。该管线暴露了以下方法：

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

每次注册都可以接收一个可选的 `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）和一个 `MiddlewareStage`。实际运行时，HTTP 服务器会自动装配默认中间件（请求 ID、令牌提取以及 `NetronAuthMiddleware`）；应用引导代码则在构造传输层的位置添加自定义中间件。

## 阶段与执行顺序 {#stages-and-order}

管线按五个**阶段**（`MiddlewareStage`）依次运行，同一阶段内的中间件按 `priority` 排序（数值越小越先执行，默认为 `100`）：

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** —— 最早执行的阶段；HTTP 服务器在此阶段注册请求 ID 生成与令牌提取中间件。
- **`PRE_INVOKE`** —— 在方法执行前运行；身份认证/鉴权（`NetronAuthMiddleware`）、限流与参数校验属于此阶段。
- **`POST_INVOKE` / `POST_PROCESS`** —— 在分发之后运行；适用于响应塑形、压缩与日志记录。
- **`ERROR`** —— 当任一阶段抛出异常时执行。

请为开销更低的检查配置更小的 `priority` 值，使其排在开销更大的操作之前执行（例如在繁重的解析逻辑之前先执行限流查询）。

## 自定义中间件示例——耗时统计 {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan 还在 `NetronBuiltinMiddleware`（指标采集、日志记录、熔断器、重试、缓存等）与 `HttpBuiltinMiddleware`（CORS、压缩、请求体解析、安全响应头）上内置了开箱即用的工厂函数。

## 通过装饰器配置方法级策略 {#per-method-policy-via-decorators}

方法装饰器（`@Auth`、`@RateLimit`、`@Cache`）并**不是**中间件类——它们通过 `reflect-metadata` 将元数据标记到方法上（位于 `decorators/core.ts` 第 `:805`、`:822` 行的 `Auth` 装饰器会写入 `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`）。鉴权中间件（以及 WS/TCP 上的内联分发路径）会读取这些元数据并强制执行对应策略：

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

相同的策略也可以直接内联写在 `@Public` 装饰器上（`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`）；使用独立装饰器只是为了在代码结构上让关注点更清晰。

无论采用哪种写法，策略检查都运行在管线的鉴权/限流步骤*内部*（或 WS/TCP 的内联分发路径中）——并不会为每个方法创建单独的中间件实例。全局步骤负责核心繁重工作（校验令牌、解析用户信息），而装饰器元数据则负责提供具体策略。

## 将中间件作用域限定到特定方法 {#scoping-middleware-to-specific-methods}

框架中没有 `@Skip` 装饰器。若要限制（或排除）中间件的作用范围，请使用 `MiddlewareConfig` 上的注册过滤条件——`services` / `methods`（字符串列表或 `RegExp`）以及 `condition`：

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

内置鉴权中间件（`createAuthMiddleware` / `NetronAuthMiddleware`）同样支持 `skipServices` / `skipMethods` 选项（`AuthMiddlewareOptions`）；此外，任意中间件都可以通过设置 `ctx.skipRemaining` 来短路跳过当前阶段的后续中间件（管线会在 `MiddlewarePipeline` 中检查 `ctx.skipRemaining` 并生效）。

## 修改请求 {#modifying-the-request}

中间件可以在调用 `next()` 之前修改 `ctx.input`——例如对输入进行规范化或注入派生数据：

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

请谨慎修改输入。内容校验规则更适合放在方法级校验中处理；中间件应专注于横切转换（如规范化、去除首尾空白、转换为标准格式）。

## 修改响应 {#modifying-the-response}

`next()` 会执行分发并填充 `ctx.result`；你可以在其后对结果进行转换：

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

这适用于统一响应信封包装、添加版本标记或敏感字段脱敏。

## 错误拦截 {#error-interception}

分发过程中的错误会由 `next()` 抛出（同时也会设置到 `ctx.error` 上）。常见写法如下：

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

切忌直接吞掉错误。被中间件静默屏蔽的异常会演变为隐性故障，导致客户端收到看似成功、实则没有有效结果的响应。

## 反模式 {#anti-patterns}

- **多次调用 `next()`。** 行为未定义。链上的部分中间件会被重复执行两次，客户端可能会收到重复响应或格式错乱的数据。
- **按条件跳过 `next()`。** 如果你绕过了目标方法，就必须给出一个返回值。跳过执行适用于缓存中间件（直接返回缓存值）；若是守卫拦截逻辑，则应当直接抛出错误。
- **长时间阻塞的异步操作。** 每个中间件都会拉长整体调用耗时。请保持中间件轻量快速，或在 `next()` 返回之后再异步执行（例如异步日志写入）。
- **通过全局变量在中间件之间共享状态。** 请改用 `ctx.metadata` —— 它是按单次调用隔离的。
