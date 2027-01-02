---
id: "titan/netron/services"
slug: "/docs/titan/netron/services"
sidebar_position: 1
title: Services
description: "@Service, @Public, service descriptors, and peers."
---

# Services

A Netron service is a TypeScript class that the framework binds to a
named, versioned identifier on the wire.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

The identifier is `name@semver`. Together they form the service's
*public identity* — what clients pass to `queryInterface`.

The version is part of the identity, not an implementation detail.
`users@1.0.0` and `users@2.0.0` are **distinct services** that can
coexist on the same app, expose different method signatures, and be
called by clients pinning to one or the other.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

> **Class-token requirement for auto-exposure:** `ServiceExposer` checks
> `container.has(serviceClass)` when binding `@Service` classes to `LocalPeer`.
> Register every auto-exposed `@Service` class under its own class token (for
> example `providers: [UsersServiceV1]`) — if it is registered **only** under a
> symbol token (`{ provide: USERS_TOKEN, useClass: UsersServiceV1 }`), automatic
> exposure skips it. If you also want a symbol token, alias it with
> `useExisting: UsersServiceV1`.

This is the canonical way to do API versioning. Clients pin to the
version they were written for; servers can run multiple versions
side-by-side until clients migrate.

## `@Public()` — opt-in exposure {#public--opt-in-exposure}

Methods are private to the process by default. `@Public()` marks one
as RPC-callable.

```typescript
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { /* exposed */ }

  @Public()
  async create(input: CreateInput): Promise<User> { /* exposed */ }

  private async hash(password: string) { /* internal — not callable */ }
}
```

This is a *deliberate* friction point. Many frameworks expose every
public method automatically; Netron does not. The reason: methods
that look fine inside the process can be dangerous when exposed
(internal-only operations, helper methods that bypass validation,
deprecated routes). `@Public()` requires an explicit decision per
method.

## Service descriptors {#service-descriptors}

When you register a `@Service` class, Netron extracts *service
metadata* — a record built from `reflect-metadata` design types:

```typescript
{
  name:    'users',
  version: '1.0.0',
  methods: {
    findById: {
      type:      'Promise',                 // design:returntype name
      arguments: [{ index: 0, type: 'String' }],
    },
    create: { /* … */ },
  },
  properties: { /* @Public properties, if any */ },
}
```

(Reflection records the runtime *type names*, not full schemas — e.g.
`Promise`, `String`, `Object`. Generic type arguments are erased.)

This metadata is what `queryInterface<T>()` resolves against. The
generic `<T>` is your TypeScript interface, supplied client-side;
the wire carries the metadata above.

The descriptor metadata is stamped on the class by the `@Service`
decorator (via `reflect-metadata`) and read back when the service is
exposed. The local peer is reachable through the running `Netron`
instance:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Shared typed contracts — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Instead of repeating string names and client-side generics on both ends, define
one shared `ServiceDescriptor` in a contract package using
`@omnitron-dev/netron-protocol` and pass it to `@Service(...)` on the server
and `client.service(...)` / `client.invoke(...)` on browser and React clients:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';

export interface CatalogContract {
  read(id: string): Promise<{ id: string; caller?: string }>;
}

export const CatalogServiceDesc = ServiceDescriptor.of<CatalogContract>('Catalog', '1.0.0');

@Service(CatalogServiceDesc)
export class CatalogService implements CatalogContract {
  @Public()
  async read(id: string) {
    const inv = getCurrentInvocationContext();
    return { id, caller: inv?.auth?.userId };
  }
}
```

Inside any `@Public()` handler, call `getCurrentInvocationContext()` from
`@omnitron-dev/titan/netron` to inspect the active `serviceName`, `methodName`,
`requestId`, `peerId`, `transport` and verified `auth` context without
inventing parameter decorators.

The Omnitron console exposes the same metadata via the operator
service.

## Selecting a service version {#selecting-a-service-version}

HTTP and persistent Netron transports resolve names identically. An exact
unversioned publication such as `orders` takes precedence over `orders@2.0.0`
when the caller requests `orders`. If no unversioned publication exists, an
unqualified request selects the highest valid semantic version. An explicit
request for `orders@1.0.0` requires that exact publication; it never falls back
to another version. Registration order does not change this decision.
Removing one publication leaves the other versions available. Use explicit
versions when an application depends on a specific wire contract.

## Peers {#peers}

Netron's runtime model has two peer types:

- **`LocalPeer`** — represents the current process. Owns the set of
  registered services. One per `Application`.
- **`RemotePeer`** — a proxy to another process. Calls on the proxy
  marshal as RPC packets.

The application's `LocalPeer` is accessible via
`app.netron?.getLocalPeer()`. You rarely interact with it directly —
the framework wires services on its behalf.

`RemotePeer` is the client-side view. `netron.connect(address)`
returns one; you get the typed proxy via its
`queryInterface<T>('name@version')`.

## Local vs remote calls — the same code {#local-vs-remote-calls--the-same-code}

A service in the same process is callable as a normal method —
no RPC involved:

```typescript
@Service('orders@1.0.0')
class OrdersService {
  constructor(private readonly users: UsersService) {}

  @Public()
  async create(userId: string, items: Item[]) {
    const user = await this.users.findById(userId);   // direct method call
    if (!user) throw Errors.notFound('user', userId);
    // …
  }
}
```

The framework detects that `users` is a local provider and routes
calls directly. No serialisation, no transport, no middleware. The
same code from outside the process goes through the wire.

This means **you write services the same way regardless of where they
are called from**. The wire-vs-local optimisation is invisible.

## Multiple services per class? No. {#multiple-services-per-class-no}

One class = one service = one identifier. If a class has methods that
belong to different services, split it into two classes.

This is intentional. Lumping unrelated methods into one service makes
the wire contract less coherent and complicates versioning.

## Service-level vs method-level authorization {#service-level-decorators}

`@Service` discovers `@Public()` instance fields from prototype metadata
(`netron:public-fields`) without instantiating the class at import time, and
subclasses inherit and can override field metadata without mutating their parent
class. Core Netron wire tasks (`CORE_TASK_*`) are registered with explicit wire
names (`TaskManager.addTask(fn, wireName)`), so minification never breaks routing.

`@Auth(...)` is a **method-level decorator only** in `v0.4.48` — it does not
compile on a class declaration, and Netron's method authorizer never reads
class-level `@Auth` metadata (or `AuthConfig.inherit` / `override`). Declare
`@Auth(...)` (or `@Public({ auth: ... })`) on each exposed `@Public()` method:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:read'] })
  async get(id: string) { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* … */ }
}
```

For service-wide default rules across every method (with optional per-method
overrides via `methodACL.__override`), register a service ACL on
`AuthorizationManager` and enable `authDefaultDeny: true` so any method missing
an explicit policy or ACL fails closed. See
[Authentication](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache`, and `@Public`'s options are also method-level only
> (and note that `@RateLimit` / `@Cache` from `@omnitron-dev/titan/decorators`
> store metadata only — see [RPC Middleware](./middleware.md#per-method-policy-via-decorators)).

## Anti-patterns {#anti-patterns}

- **Mutable service state.** Singleton services are shared across
  calls. State stored in `this` is shared state, with all the
  concurrency hazards that implies. Keep service instance state to
  references (database, cache, configuration); per-call state belongs
  in method-local variables or a `Request`-scoped context.
- **Decorating private methods with `@Public`.** Private methods are
  not meant to be called from outside. If you need a public method,
  rename it and make it part of the contract.
- **Mixing service identities in one class.** "UsersService" and
  "AdminService" should be two classes, even if they share helpers.
  The wire contract is per-class.
- **Skipping the version.** `@Service('users')` leaves the version
  **empty** (the qualified name is just `users`, not `users@1.0.0`).
  That's a valid identity, but clients then resolve `'users'` with no
  version pin. Always write the explicit version.
