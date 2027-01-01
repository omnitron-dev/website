---
id: "titan/decorators/method-traits"
slug: "/docs/titan/decorators/method-traits"
sidebar_position: 3
title: Method Traits
description: Composing decorators on a single method — order, semantics, common stacks.
---

# Method Traits

A "method trait" is a cross-cutting concern applied via decorator.
Most methods have one trait or none; some methods stack several.

## Two ways to express the same thing {#two-ways-to-express-the-same-thing}

`@Public(options)` accepts the same metadata that `@Auth`, `@RateLimit`, and
`@Cache` set individually (there is no `@Audit` decorator; `audit` and
`prefetch` exist only as metadata keys inside `@Public(options)`).

> **Runtime enforcement note:** Netron enforces `@Auth` / `@Public({ auth })`,
> `transports`, `readonly`, and `holds` during dispatch. `@RateLimit`, `@Cache`,
> `audit`, and `prefetch` from `@omnitron-dev/titan/decorators` only store
> Reflect metadata — Netron does **not** enforce rate limits or response caching
> from them. Enforce rate limits via `TransportRequestLimiter`, HTTP middleware,
> or `@omnitron-dev/titan-ratelimit`, and use `@omnitron-dev/titan-cache` for
> shared caching.

### Inline (single decorator): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Composed (stacked decorators): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Pick a style per project. Inline is terser; composed reads top-down
and groups easily.

## The order rule (when composing) {#the-order-rule-when-composing}

Metadata decorators (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
only call `Reflect.defineMetadata(...)` — reordering them does **not** change
call-time execution order, which is controlled by Netron's fixed request
pipeline (transport admission → authentication/authorization → class-level
`@Contract` input validation → method invocation). Remember that `@Validate` runs only when wrapped via
`new ValidationMiddleware(new ValidationEngine())`; for automatic Netron RPC
input validation, attach a class-level `@Contract` above `@Service`.

Wrapping interceptors (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated`, and custom `createMethodInterceptor` decorators)
replace `descriptor.value`: TypeScript applies decorators bottom-up, so the
outermost wrapper runs **first** on call entry and **last** on return.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Common stacks {#common-stacks}

### Public read endpoint {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Authenticated write endpoint {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Enforce transport/per-client rate budgets with `TransportRequestLimiter` or
  `@omnitron-dev/titan-ratelimit`.
- Auth enforces the required scope before the handler runs.

### Admin-only endpoint {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

No rate limit — admin operations are deliberate and infrequent.
No cache — admin operations should always run.

### Internal method (not RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Internal methods use `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (all
exported from `@omnitron-dev/titan/decorators`) — not `@Public` or `@Auth`,
which apply at the RPC boundary.

## Combining lifecycle decorators {#combining-lifecycle-decorators}

`@PostConstruct` and `@PreDestroy` mark methods for lifecycle phases.
They do **not** stack with method traits — the marked method is
executed during the lifecycle, not as a wrapper for a regular call.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

If you need memoisation in lifecycle work, extract the memoised
helper:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Custom traits via `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

If you need a trait the built-ins don't cover, write your own:

```typescript
import { createMethodInterceptor } from '@omnitron-dev/titan/decorators';

const AuditLog = createMethodInterceptor<{ resource: string }>(
  'AuditLog',
  async (originalMethod, args, context) => {
    const result = await originalMethod(...args);
    auditLog.append({
      resource: context.options?.resource,
      method:   context.propertyKey,
      args,
      at: Date.now(),
    });
    return result;
  },
);
```

Use:

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

Custom interceptors stack inside-out with the built-ins.

## Class-level vs method-level {#class-level-vs-method-level}

`@Auth`, `@RateLimit`, and `@Cache` are **method decorators only** — applying
them to a class fails TypeScript compilation and writes metadata that Netron's
method reader never consults. Service-wide defaults belong on `@Service(...)`
(for example `transports` or `contract`) or in Netron middleware, while
per-method authorization goes directly on each `@Public()` method.

> **Transport option types differ:** `@Service({ transports })` takes
> `ITransport[]` **instances** (passing strings throws `BadRequest` at class
> decoration time), whereas `@Public({ transports })` takes `string[]` transport
> names.

```typescript
import { Auth, Public, Service } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';

@Service({
  name: 'orders',
  version: '1.0.0',
  transports: [new HttpTransport(), new WebSocketTransport()],
})
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## Anti-patterns {#anti-patterns}

- **Applying `@Auth` or `@RateLimit` to a class.** Both are method-only
  decorators; put `@Auth` on every protected `@Public()` method.
- **Relying on metadata-only `@RateLimit` / `@Cache` for enforcement.**
  Neither executes at runtime in Netron; use `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` and `@omnitron-dev/titan-cache` instead.
- **Assuming decorator declaration order reorders Netron's pipeline.**
  Metadata decorators (`@Public`, `@Auth`, `@Validate`) do not wrap the method;
  only `createMethodInterceptor` wrappers stack by order.
- **Sharing per-instance `@Memoize` across authenticated principals.**
  `@Memoize` keys solely on serialized arguments — never use it on methods
  whose results vary by caller identity without including the principal in the
  key.

→ Back to [Decorators](./index.md).
