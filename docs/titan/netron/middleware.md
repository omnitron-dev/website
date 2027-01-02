---
id: "titan/netron/middleware"
slug: "/docs/titan/netron/middleware"
sidebar_position: 3
title: RPC Middleware
description: Per-call wrapping for cross-cutting concerns.
---

# RPC Middleware

RPC middleware wraps Netron calls over HTTP. It runs on the server
side, around dispatch. Use it for cross-cutting concerns that apply
uniformly — auth checks, rate limiting, tracing, logging, metrics.

Middleware is **an HTTP-transport feature**. The pipeline lives in
`netron/transport/http/middleware/`, and the real surface is the
`MiddlewarePipeline` class (`MiddlewarePipeline` in `netron/transport/http/middleware/pipeline.ts`) — there is no
`INetronMiddleware` interface and no `netron.use()` method. The
persistent transports (WebSocket / TCP / Unix) do **not** instantiate
this pipeline. They call the same invocation authorization function at packet
dispatch that the HTTP authentication middleware uses: registered ACLs, declared
method requirements and optional default-deny. The invocation wrapper receives
the resulting authority context. So the patterns on this page apply when you serve
over HTTP. (The transport-agnostic *context* type used below,
`NetronMiddlewareContext`, is defined once in
`NetronMiddlewareContext` in `netron/transport/http/middleware/types.ts` and reused by the HTTP-specific extension.)

> Do not confuse with **DI middleware**, which wraps container
> resolution. See [DI Middleware](../di/middleware.md) for the
> distinction.

## The middleware function {#the-middleware-function}

A middleware is a plain function, not a class with `handle()`:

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

`ctx` (`NetronMiddlewareContext`) carries:

- `peer` — the `LocalPeer | RemotePeer` handling the call.
- `serviceName` / `methodName` — what's being invoked.
- `input` — the call input; `result` — the return value (set around `next()`).
- `error` — set if dispatch threw.
- `metadata` — a `Map<string, unknown>` for per-call data; the auth
  context and authorization header live here
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — optional `AbortSignal` and local `performance.now()`
  invocation deadline shared with `getCurrentInvocationContext()`.
- `skipRemaining` — set `true` to short-circuit the rest of the stage.

The HTTP-specific `HttpMiddlewareContext` extends this with `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invokes the next middleware within the **same stage** only —
`HttpServer` executes `PRE_PROCESS`, `PRE_INVOKE`, method dispatch,
`POST_INVOKE`, `POST_PROCESS`, and `ERROR` as separate pipeline passes, so
`next()` never wraps method dispatch. It returns `Promise<void>` (for HTTP
response payloads, `HttpServer` serializes `(ctx as { output?: unknown }).output`,
not `ctx.result`).

## Registering middleware {#registering-middleware}

Middleware is registered on the HTTP server's `MiddlewarePipeline`
(`httpServer.globalPipeline`), not on `Netron`. The pipeline exposes:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Each registration takes an optional `MiddlewareConfig`
(`{ name, priority?, condition?, onError?, services?, methods? }`) and
a `MiddlewareStage`. In practice the HTTP server wires its own
defaults (request-id, token extraction, the `NetronAuthMiddleware`);
app bootstrap code adds custom middleware where it constructs the
transport.

## Stages and order {#stages-and-order}

The pipeline runs in five **stages** (`MiddlewareStage`), and within a
stage middleware is ordered by `priority` (lower runs first, default
`100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — earliest; the HTTP server registers request-id
  and token extraction here.
- **`PRE_INVOKE`** — before the method runs; auth/authorization
  (`NetronAuthMiddleware`), rate limiting, validation belong here.
- **`POST_INVOKE` / `POST_PROCESS`** — after dispatch; response
  shaping, compression, logging.
- **`ERROR`** — runs when a stage throws.

Put cheaper checks before expensive ones (rate-limit lookup before a
heavy parse) by giving them a lower `priority`.

## A custom middleware — timing {#a-custom-middleware--timing}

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

Titan also ships ready-made middleware factories on `NetronBuiltinMiddleware`
and `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Namespace | Ready-made middleware helpers |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (plus `*Middleware` aliases) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Per-method policy via decorators {#per-method-policy-via-decorators}

Method decorators (`@Auth`, `@RateLimit`, `@Cache`) from
`@omnitron-dev/titan/decorators` are **not** middleware classes — they stamp
`reflect-metadata` onto the method (`METHOD_AUTH`, `METHOD_RATE_LIMIT`,
`METHOD_CACHE`).

- **`@Auth` (and `@Public({ auth })`)** IS enforced automatically by Netron's
  HTTP auth middleware and by the inline dispatch path on WebSocket / TCP / Unix.
- **`@RateLimit` and `@Cache` from `@omnitron-dev/titan/decorators`** only
  attach metadata in `v0.4.49` — the Netron dispatcher does **not**
  automatically enforce them. For per-method rate limiting, use `@RateLimit`
  from [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) or
  `BuiltInPolicies.rateLimit` inside `@Auth({ policies })`; for listener-wide
  request budgets, configure `TransportRequestLimiter` / `options.rateLimit` on
  the transport server.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

The authorization policy can also be expressed inline on `@Public` itself
(`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Scoping middleware to specific methods {#scoping-middleware-to-specific-methods}

There is no `@Skip` decorator. To limit (or exclude) middleware, use
the registration filters on `MiddlewareConfig` — `services` /
`methods` (string list or `RegExp`) and `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

The built-in auth middleware (`createAuthMiddleware` /
`NetronAuthMiddleware`) also accepts
`skipServices` / `skipMethods` options (`AuthMiddlewareOptions`), and any
middleware can set `ctx.skipRemaining` to short-circuit the rest of its
stage (honoured by the pipeline at `ctx.skipRemaining` in `MiddlewarePipeline`).

## Modifying the request {#modifying-the-request}

In `v0.4.49`, `HttpServer.invokeMethod` validates `message.input` after
`PRE_PROCESS` and `PRE_INVOKE`, overwrites `ctx.input`, and passes the validated
payload to the service handler — so mutating `ctx.input` in middleware does
**not** reach the service method. To pass derived per-request data down the
pipeline, attach it to `ctx.metadata`; to normalize or trim RPC arguments,
apply a Zod `.transform(...)` schema on the contract or normalize inside the
handler:

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## Modifying the response {#modifying-the-response}

Register response-shaping middleware in `MiddlewareStage.POST_INVOKE` (or
`POST_PROCESS`). `HttpServer` serializes `(ctx as { output?: unknown }).output`
into the HTTP response (not `ctx.result`):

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

Useful for response envelopes, version stamping, redaction.

## Error interception {#error-interception}

Because `PRE_INVOKE` completes before dispatch, `try { await next(); } catch`
in `PRE_INVOKE` does not catch handler throws. Instead, `HttpServer` assigns
the caught `TitanError` to `ctx.error` and runs `MiddlewareStage.ERROR` for
logging, metrics, and alerting (the HTTP response is still formatted from the
original caught `TitanError`, so `MiddlewareStage.ERROR` observes errors rather
than remapping the response body in `v0.4.49`):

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

## Anti-patterns {#anti-patterns}

- **Calling `next()` more than once.** The result is undefined.
  Some middleware in the chain will run twice; client may receive
  two responses or a malformed one.
- **Skipping `next()` based on a condition.** If you bypass the
  method, you must produce a return value. Bypass is the right
  pattern for caching middleware (return a cached value); for
  guards, throw an error instead.
- **Long-running async work.** Every middleware extends the call
  duration. Keep middleware fast or run it asynchronously after
  `next()` returns (e.g. async logging).
- **Sharing state between middlewares via globals.** Use
  `ctx.metadata` — it's per-call and isolated.
