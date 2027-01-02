---
sidebar_position: 3
id: "zh/titan/netron/middleware"
slug: "/zh/docs/titan/netron/middleware"
title: "RPC 中间件"
description: "用于横切关注点的单次调用封装。"
locale: "zh"
canonicalId: "titan/netron/middleware"
canonicalSha256: "e85bbfabd38ec128"
---

# RPC 中间件 {#rpc-middleware}

RPC 中间件在服务端围绕调用分发过程封装基于 HTTP 的 Netron 调用。适用于统一应用横切关注点——例如鉴权检查、限流、链路追踪、日志记录与指标采集。

中间件是**一种 HTTP 传输层特性**。其管道位于 `netron/transport/http/middleware/`，真正的对外接口是 `MiddlewarePipeline` 类（位于 `netron/transport/http/middleware/pipeline.ts` 中的 `MiddlewarePipeline`）——既没有 `INetronMiddleware` 接口，也没有 `netron.use()` 方法。持久连接传输层（WebSocket / TCP / Unix）**不会**实例化该管道，而是在数据包分发时直接调用与 HTTP 认证中间件相同的调用鉴权函数：检查已注册的 ACL、声明的方法要求以及可选的默认拒绝策略。调用封装器会接收由此生成的权限上下文。因此，本页介绍的模式适用于通过 HTTP 提供服务的场景。（下文使用的传输无关*上下文*类型 `NetronMiddlewareContext` 在 `netron/transport/http/middleware/types.ts` 中的 `NetronMiddlewareContext` 定义一次，并被 HTTP 专用扩展类型复用。）

> 请勿与用于封装容器解析过程的 **DI 中间件**混淆。有关二者的区别，请参阅 [DI 中间件](../di/middleware.md)。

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

- `peer` —— 处理该调用的 `LocalPeer | RemotePeer`。
- `serviceName` / `methodName` —— 正在被调用的服务与方法名称。
- `input` —— 调用输入；`result` —— 返回值（在 `next()` 前后设置）。
- `error` —— 当分发过程抛出异常时设置。
- `metadata` —— 用于存放单次调用数据的 `Map<string, unknown>`；鉴权上下文和授权请求头均存储于此（`ctx.metadata.get('authContext')`）。
- `timing` —— `{ start, middlewareTimes }`。
- `signal` / `deadline` —— 可选的 `AbortSignal` 以及与 `getCurrentInvocationContext()` 共享的本地 `performance.now()` 调用截止时间。
- `skipRemaining` —— 设为 `true` 可短路跳过当前阶段剩余的中间件。

HTTP 专用的 `HttpMiddlewareContext` 在此基础上扩展了 `request`、`response`、`route`、`params`、`query`、`body`、`cookies`。

`next()` 仅会调用**同一阶段**内的下一个中间件——`HttpServer` 会将 `PRE_PROCESS`、`PRE_INVOKE`、方法分发、`POST_INVOKE`、`POST_PROCESS` 和 `ERROR` 作为彼此独立的管道流程来执行，因此 `next()` 永远不会包裹方法分发过程。它返回 `Promise<void>`（对于 HTTP 响应载荷，`HttpServer` 序列化的是 `(ctx as { output?: unknown }).output`，而非 `ctx.result`）。

## 注册中间件 {#registering-middleware}

中间件注册在 HTTP 服务器的 `MiddlewarePipeline`（`httpServer.globalPipeline`）上，而不是注册在 `Netron` 上。该管道提供如下接口：

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

每次注册都会接收可选的 `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）以及一个 `MiddlewareStage`。在实际使用中，HTTP 服务器会自动装配自身的默认中间件（如请求 ID、令牌提取、`NetronAuthMiddleware`）；应用启动代码则在构造传输层时按需添加自定义中间件。

## 阶段与执行顺序 {#stages-and-order}

该管道按五个**阶段**（`MiddlewareStage`）依次运行，而在同一阶段内，中间件按 `priority` 排序（数值越小越先执行，默认为 `100`）：

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** —— 最早执行；HTTP 服务器在此阶段注册请求 ID 和令牌提取中间件。
- **`PRE_INVOKE`** —— 在方法运行之前执行；鉴权/授权（`NetronAuthMiddleware`）、限流与参数校验属于此阶段。
- **`POST_INVOKE` / `POST_PROCESS`** —— 在分发完成之后执行；适用于响应塑形、压缩与日志记录。
- **`ERROR`** —— 当任一阶段抛出异常时执行。

通过为开销较小的检查设置更低的 `priority`，使其排在耗时操作之前执行（例如先查询限流状态，再执行繁重的解析工作）。

## 自定义中间件——耗时统计 {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

Titan 还在 `NetronBuiltinMiddleware` 和 `HttpBuiltinMiddleware`（`@omnitron-dev/titan/netron/transport/http`）上提供了开箱即用的中间件工厂：

| 命名空间 | 内置中间件辅助函数 |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`、`logging`、`metrics`、`tracingMiddleware`、`validationMiddleware`、`rateLimit`、`circuitBreaker`、`timeoutMiddleware`、`retryMiddleware`、`cachingMiddleware`、`authenticationMiddleware`、`authorizationMiddleware`、`compressionMiddleware`（以及 `*Middleware` 别名） |
| `HttpBuiltinMiddleware` | `cors`、`compression`、`bodyParserMiddleware`、`securityHeadersMiddleware`、`requestIdMiddleware`、`requestLoggingMiddleware` |

## 通过装饰器配置方法级策略 {#per-method-policy-via-decorators}

来自 `@omnitron-dev/titan/decorators` 的方法装饰器（`@Auth`、`@RateLimit`、`@Cache`）**并非**中间件类——它们会将 `reflect-metadata` 元数据附加到目标方法上（`METHOD_AUTH`、`METHOD_RATE_LIMIT`、`METHOD_CACHE`）。

- **`@Auth`（以及 `@Public({ auth })`）** 会由 Netron 的 HTTP 认证中间件以及 WebSocket / TCP / Unix 上的内联分发路径自动强制执行。
- **来自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` 和 `@Cache`** 在 `v0.4.48` 中仅用于附加元数据——Netron 分发器**不会**自动执行它们。如需方法级限流，请使用 [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) 中的 `@RateLimit`，或在 `@Auth({ policies })` 中使用 `BuiltInPolicies.rateLimit`；如需监听器级别的请求预算控制，请在传输层服务器上配置 `TransportRequestLimiter` / `options.rateLimit`。

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

授权策略也可以直接内联声明在 `@Public` 上（`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`）。

## 将中间件限定到特定方法 {#scoping-middleware-to-specific-methods}

框架不提供 `@Skip` 装饰器。若要将中间件限定（或排除）到特定范围，请使用 `MiddlewareConfig` 上的注册过滤条件——`services` / `methods`（字符串列表或 `RegExp`）以及 `condition`：

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

内置认证中间件（`createAuthMiddleware` / `NetronAuthMiddleware`）同样支持 `skipServices` / `skipMethods` 选项（`AuthMiddlewareOptions`），且任意中间件都可以设置 `ctx.skipRemaining` 来短路跳过当前阶段的其余中间件（管道会在 `MiddlewarePipeline` 中检查 `ctx.skipRemaining` 并遵循该行为）。

## 修改请求 {#modifying-the-request}

在 `v0.4.48` 中，`HttpServer.invokeMethod` 会在 `PRE_PROCESS` 和 `PRE_INVOKE` 之后校验 `message.input`、覆盖 `ctx.input`，并将校验后的载荷传递给服务处理器——因此在中间件中直接修改 `ctx.input` **不会**生效到服务方法。若要沿着管道向下传递派生出的单次请求数据，请将其挂载到 `ctx.metadata`；若要规范化或裁剪 RPC 参数，请在契约上使用 Zod `.transform(...)` Schema，或在处理器内部进行规范化处理：

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## 修改响应 {#modifying-the-response}

将响应塑形中间件注册到 `MiddlewareStage.POST_INVOKE`（或 `POST_PROCESS`）阶段。`HttpServer` 会将 `(ctx as { output?: unknown }).output` 序列化为 HTTP 响应（而非 `ctx.result`）：

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

适用于统一响应信封结构、附加版本号标记以及敏感字段脱敏等场景。

## 错误拦截 {#error-interception}

由于 `PRE_INVOKE` 会在方法分发之前完成执行，因此在 `PRE_INVOKE` 中使用 `try { await next(); } catch` 无法捕获处理器抛出的异常。相反，`HttpServer` 会将捕获到的 `TitanError` 赋值给 `ctx.error`，并运行 `MiddlewareStage.ERROR` 阶段以进行日志记录、指标统计和告警（在 `v0.4.48` 中，HTTP 响应仍会基于原始捕获到的 `TitanError` 进行格式化，因此 `MiddlewareStage.ERROR` 仅用于观测错误，而不会重新映射响应体）：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## 反模式 {#anti-patterns}

- **多次调用 `next()`。** 这会导致未定义行为：链路中的部分中间件会运行两次，客户端可能会收到两次响应或畸形响应。
- **基于条件跳过 `next()`。** 如果你绕过了方法执行，就必须自行产生返回值。这种跳过模式适合用于缓存中间件（直接返回缓存值）；而对于守卫逻辑，则应改为抛出错误。
- **在中间件中执行耗时较长的异步任务。** 每个中间件都会增加调用的总耗时。请保持中间件轻量高效，或在 `next()` 返回后以异步方式执行（例如异步日志写入）。
- **通过全局变量在中间件之间共享状态。** 请使用 `ctx.metadata`——它是针对单次调用独立隔离的。
