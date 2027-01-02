---
id: "titan/concepts/mental-model"
slug: "/docs/titan/concepts/mental-model"
sidebar_position: 3
title: Mental Model
description: Understand a running Titan application from three viewpoints — the Netron wire contract, DI service internals, and module lifecycle.
---

# Mental Model

A picture of a running Titan app, from three viewpoints:

## Viewpoint 1 — From outside the process {#viewpoint-1--from-outside-the-process}

A Titan service, viewed from the network, is **a set of named methods
behind a versioned identifier**. The identifier is `name@semver`, the
methods are whatever is marked `@Public`, and the wire format is
Netron — choose your transport.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

A client does not care which DI container instantiated the service,
which module declared it, or which lifecycle phase is running. It cares
about the wire contract. **The wire contract is the TypeScript
interface.**

## Viewpoint 2 — From inside a service method {#viewpoint-2--from-inside-a-service-method}

Inside a method body, your service is an ordinary TypeScript class:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

What is *not* visible from the method body — but is real:

- The container instantiated this object exactly once (default scope:
  Singleton) and reuses it for every call.
- `this.logger` comes from `LoggerModule` (and can be scoped via
  `logger.child({ service: 'orders' })` or `@Logger('orders')`).
- Because `@Contract(OrdersContract)` sits above `@Service`, Netron validates
  the `id` argument against `IdSchema` *before* the method body runs (throwing
  `TitanError` `400 INVALID_ARGUMENT` on mismatch; for `@Validate` or `output`
  validation with `422 ValidationError`, wrap with `ValidationMiddleware`).
- If you install `@omnitron-dev/titan/tracing` in your ingress middleware
  (`extractTraceparent` + `withTrace`), `currentTrace()` stays bound across the
  async scope (note that Netron does not auto-propagate `traceparent` headers in
  `v0.4.51` — wire outbound headers explicitly via `formatTraceparent`).
- Error wire behavior depends on the transport:
  - A `TitanError` (including subclasses such as `NetronError`, `HttpError`,
    `ValidationError`) travels intact with its `code`, `httpStatus`, `message`,
    and `details` across all transports.
  - A plain `Error` / `TypeError` thrown over **HTTP** passes through
    `toTitanError` and is returned as `500 INTERNAL_ERROR`. Over **binary
    transports** (WebSocket, TCP, Unix), the msgpack serializer encodes
    standard `Error` subclasses via ext `126`, preserving class identity and
    message while stripping stack traces by default (see
    [Serialization](../netron/serialization.md)).

  This matters for what you put in a message: on binary transports **the
  message crosses verbatim**, so `throw new Error(\`bad password for ${user}\`)`
  sends that string to the caller. Throw a `TitanError` with a deliberate
  client-facing message for expected failures, and log sensitive detail
  separately.

You write the method as if these were not there. The framework wires
them in.

## Viewpoint 3 — From the lifecycle's perspective {#viewpoint-3--from-the-lifecycles-perspective}

The lifecycle state machine sees the application as **a topologically
ordered set of providers**:

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

The framework guarantees:

- A provider's `onInit` is called only after every dependency's
  `onInit` has resolved.
- Providers are torn down (`onDestroy` / `dispose` / `@PreDestroy`) before
  their owning modules run `onStop` / `onDestroy` in reverse module dependency
  order.
- A failure during eager `onInit` rejects `Application.create()`; a failure
  during module `onStart` rolls back started modules via `onStop` and disposes
  the container.
- A failure during `onStop` / `onDestroy` (without a timeout) is logged and
  cleanup continues for remaining modules/providers.

This is the same guarantee modern DI frameworks (Spring, Guice, Dagger)
provide. The lifecycle state implementation is available in the
[source repository](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/application/_internal/lifecycle-state.ts).
That source file is not a supported package import; use the public
[application and lifecycle APIs](../../reference/api-index.mdx).

## Three things to internalise {#three-things-to-internalise}

### 1. The container is the world {#1-the-container-is-the-world}

When you wonder "where does X come from?", the answer is "the
container resolved it from a provider declared in some module." Always.
There are no globals. There are no singletons stored on `Object` or
imported from a `state.ts` file. If you find yourself reaching for
module-level state, you are stepping outside Titan's model.

### 2. Methods are just methods {#2-methods-are-just-methods}

A `@Public` method is no different from a private method except that
Netron can dispatch to it. You can call `this.findById(...)` from
inside the same class; it is a normal method call. You can call
`other.findById(...)` from another service in the same process; it is
a normal method call. Only when the call crosses the wire does Netron
get involved — and Netron's involvement is invisible to the method
body.

This is why testing Titan services is easy: instantiate the class with
mock dependencies, call the methods directly. No "test client" needed
unless you are testing the wire layer itself.

### 3. The framework gets out of the way {#3-the-framework-gets-out-of-the-way}

Once an `Application` has started, the framework does almost nothing
during a request. Netron decodes a packet, looks up a service in a
map, validates parameters, calls the method, encodes the result. The
container is not consulted on every call (services are singletons by
default; their instances are already in memory). The lifecycle is not
consulted (it has finished `onStart` and is waiting for `onStop`).

You are running a TypeScript method on a Node.js process. The
framework is the surrounding scaffolding, not a per-call interpreter.

## What this means for performance {#what-this-means-for-performance}

The hot path of a Titan service is:

1. Transport receives bytes.
2. msgpack deserialises into a request.
3. Service descriptor lookup (one Map lookup).
4. Parameter validation (pre-compiled Zod validator).
5. Method invocation.
6. Result serialisation.
7. Transport sends bytes.

Steps 3–6 are framework code. They are O(1) per call. The DI container
is not on the hot path. The lifecycle is not on the hot path. The
event bus is not on the hot path.

When you tune Titan for throughput, you are tuning your method body,
your validation schemas, and your transport configuration. The
framework itself is approximately invisible at runtime.

See [application bootstrap](../application/bootstrap.md) for the order in which Titan builds the container and starts transports.
