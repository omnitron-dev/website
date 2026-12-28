---
sidebar_position: 3
id: "zh/titan/netron/middleware"
slug: "/zh/docs/titan/netron/middleware"
title: "RPC 中间件"
description: "针对横切关注点的单次调用封装。"
locale: "zh"
canonicalId: "titan/netron/middleware"
canonicalSha256: "dcd77b3bb2a25a96"
---

# RPC 中间件 {#rpc-middleware}

RPC 中间件用于封装基于 HTTP 的 Netron 调用。它在服务端运行，围绕分发过程执行。适用于需要统一处理的横切关注点——例如鉴权检查、限流、链路追踪、日志记录和指标采集。

中间件是 **HTTP 传输层的特性**。其管道位于 `netron/transport/http/middleware/` 中，实际对外接口是 `MiddlewarePipeline` 类（位于 `netron/transport/http/middleware/pipeline.ts` 中的 `MiddlewarePipeline`）——并不存在 `INetronMiddleware` 接口，也没有 `netron.use()` 方法。持久连接传输层（WebSocket / TCP / Unix）**不会**实例化该管道。它们在数据包分发时直接调用与 HTTP 认证中间件相同的调用授权函数：读取已注册的 ACL、声明的方法权限要求以及可选的默认拒绝策略。调用包装器会接收由此生成的权限上下文。因此，本页介绍的模式适用于通过 HTTP 提供服务的场景。（下文使用的传输无关*上下文*类型 `NetronMiddlewareContext` 在 `netron/transport/http/middleware/types.ts` 中的 `NetronMiddlewareContext` 定义了一次，并由 HTTP 专用扩展复用。）

> 请勿将其与封装容器解析过程的 **DI 中间件**混淆。关于两者的区别，请参阅 [DI 中间件](../di/middleware.md)。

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

- `peer` — 处理该调用的 `LocalPeer | RemotePeer`。
- `serviceName` / `methodName` — 正在被调用的服务与方法名。
- `input` — 调用输入；`result` — 返回值（在 `next()` 前后读写）。
- `error` — 分发过程中抛出异常时设置。
- `metadata` — 用于存放单次调用数据的 `Map<string, unknown>`；认证上下文和授权请求头均保存在这里（`ctx.metadata.get('authContext')`）。
- `timing` — `{ start, middlewareTimes }`。
- `skipRemaining` — 设为 `true` 可短路跳过当前阶段的其余中间件。

HTTP 专用的 `HttpMiddlewareContext` 在此基础上扩展了 `request`、`response`、`route`、`params`、`query`、`body` 和 `cookies`。

`next()` 用于调用下一个中间件（或触发分发）。它返回 `Promise<void>`——不会直接返回结果；请改为读写 `ctx.result`。

## 注册中间件 {#registering-middleware}

中间件注册在 HTTP 服务器的 `MiddlewarePipeline` 上，而不是 `Netron` 上。该管道提供了以下方法：

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

每次注册都会接收一个可选的 `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）和一个 `MiddlewareStage`。在实际应用中，HTTP 服务器会自行挂载默认中间件（请求 ID、令牌提取以及 `NetronAuthMiddleware`）；应用引导代码则会在构建传输层的位置添加自定义中间件。

## 阶段与执行顺序 {#stages-and-order}

管道按五个**阶段**（`MiddlewareStage`）依次运行，而在同一阶段内，中间件按 `priority` 排序（数值越小越先执行，默认为 `100`）：

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 最早执行；HTTP 服务器在此阶段注册请求 ID 生成和令牌提取。
- **`PRE_INVOKE`** — 在方法执行之前；认证/鉴权（`NetronAuthMiddleware`）、限流、参数校验属于此阶段。
- **`POST_INVOKE` / `POST_PROCESS`** — 在分发完成之后；响应结构整形、压缩、日志记录。
- **`ERROR`** — 当任一阶段抛出异常时执行。

通过为开销较低的检查指定更小的 `priority`，可以使其在开销较大的操作之前执行（例如先执行限流查询，再进行复杂解析）。

## 自定义中间件 — 耗时统计 {#a-custom-middleware--timing}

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

Titan 还在 `NetronBuiltinMiddleware` 和 `HttpBuiltinMiddleware`（`@omnitron-dev/titan/netron/transport/http`）上提供了开箱即用的中间件工厂函数：

| 命名空间 | 内置中间件辅助函数 |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`、`logging`、`metrics`、`tracingMiddleware`、`validationMiddleware`、`rateLimit`、`circuitBreaker`、`timeoutMiddleware`、`retryMiddleware`、`cachingMiddleware` |
| `HttpBuiltinMiddleware` | `cors`、`compression`、`bodyParserMiddleware`、`securityHeadersMiddleware`、`requestIdMiddleware`、`requestLoggingMiddleware` |

## 通过装饰器配置方法级策略 {#per-method-policy-via-decorators}

方法装饰器（`@Auth`、`@RateLimit`、`@Cache`）**不是**中间件类——它们只是将 `reflect-metadata` 标记到方法上（`decorators/core.ts` 第 `:805`、`:822` 行中的 `Auth` 装饰器，用于存储 `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`）。认证中间件（以及 WS/TCP 上的内联分发路径）会读取这些元数据并强制执行对应策略：

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

同样的策略也可以内联写在 `@Public` 本身上（`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`）；使用独立的装饰器只是为了让不同关注点在视觉上保持分离。

无论采用哪种方式，策略强制执行都运行在管道的认证/限流步骤*内部*（或 WS/TCP 的内联路径中）——并不存在按方法拆分的独立中间件实例。全局步骤负责繁重的工作（校验令牌、解析用户），而装饰器元数据则提供具体的策略配置。

## 将中间件作用域限定到特定方法 {#scoping-middleware-to-specific-methods}

框架没有 `@Skip` 装饰器。若要限制（或排除）中间件的作用范围，请使用 `MiddlewareConfig` 上的注册过滤器——`services` / `methods`（字符串列表或 `RegExp`）以及 `condition`：

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

内置认证中间件（`createAuthMiddleware` / `NetronAuthMiddleware`）还接受 `skipServices` / `skipMethods` 选项（`AuthMiddlewareOptions`），并且任何中间件都可以设置 `ctx.skipRemaining` 来短路跳过当前阶段的其余中间件（由 `MiddlewarePipeline` 中检查 `ctx.skipRemaining` 的逻辑负责执行）。

## 修改请求 {#modifying-the-request}

中间件可以在调用 `next()` 之前修改 `ctx.input`——例如对输入进行归一化处理或注入派生数据：

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

请谨慎修改请求。具体的内容校验规则更适合放在按方法定制的校验中；中间件应当只处理横切面的通用转换（例如归一化、裁剪空白、转换为规范格式）。

## 修改响应 {#modifying-the-response}

`next()` 会执行分发并填充 `ctx.result`；你可以在其返回后对结果进行转换：

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

适用于统一响应信封（envelope）、附加版本标记或敏感字段脱敏。

## 错误拦截 {#error-interception}

分发过程中的错误会表现为 `next()` 抛出的异常（同时也会被记录在 `ctx.error` 上）。常见模式如下：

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

避免吞掉错误。被中间件静默抑制的错误会变成静默失败；客户端会收到一个看似成功但没有实际结果的响应。

## 反模式 {#anti-patterns}

- **多次调用 `next()`。** 这会导致未定义的行为。链中的部分中间件会被执行两次；客户端可能会收到两次响应或格式损坏的响应。
- **根据条件跳过 `next()`。** 如果绕过方法执行，你必须提供一个返回值。绕过执行是缓存中间件的正确模式（直接返回缓存值）；而对于守卫（guard），应当直接抛出错误。
- **执行长时间运行的异步任务。** 每个中间件都会拉长调用耗时。请保持中间件轻量快速，或在 `next()` 返回后异步执行（例如异步写日志）。
- **通过全局变量在中间件之间共享状态。** 请使用 `ctx.metadata`——它是单次调用级别且相互隔离的。
