---
id: "titan/decorators/index"
slug: "/docs/titan/decorators"
sidebar_position: 1
title: Decorators
description: Every decorator Titan ships — what it does, when to use it, what to import.
---

# Decorators

Titan's decorators come from two locations:

| Import path                            | Surface                                                     |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Core set: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Full set: all of the above plus `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Value`, `InjectEnv`, `InjectConfig`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Contracts`, `contractBuilder`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor`, and custom decorator helpers (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions` — note `CustomDecoratorConfig.hooks.onResolve` is not implemented at runtime in `v0.4.46`) |

For day-to-day code, import the core set from the main entry. Reach
for the `/decorators` subpath when you need the extras.

## Class-level {#class-level}

### `@Module(options)` {#moduleoptions}

Marks a class as a module. Without it, the class is invisible to the
module registry.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Defining Modules](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Marks a class as DI-resolvable. The container can construct it; its
constructor parameters are resolved as dependencies.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` implies `@Injectable()`. Use `@Injectable()` for
non-service helpers (repositories, mappers, internal utilities).

→ [Providers](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Marks a class as a Netron RPC service.

```typescript
// String form — name + optional version
@Service('users@1.0.0')
class UsersService {}

// Object form
@Service({ name: 'users', version: '1.0.0' })
class UsersService {}

// Just a name (version becomes empty / unversioned)
@Service('users')
class UsersService {}

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

The qualified identifier is `name@version`. The name must match
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — Latin letters, numbers, and
dots only (dots for namespacing). The version must be valid semver
if provided.

`@Service` implies `@Injectable()`.

→ [Netron Services](../netron/services.md)

### Scope shorthands {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` and `Transient` are also re-exported from the main entry;
`Scoped` and `Request` live in `/decorators`.

→ [Scopes](../di/scopes.md)

### `@Global()` {#global}

Marks a module as global — its exports are visible to every module
in the application without explicit imports.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Use sparingly. Reserved for framework infrastructure.

## Method-level — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Exposes a method (or property) over Netron. The options object can
carry `auth`, `transports`, `readonly`, `holds`, and metadata-only slots
(`rateLimit`, `cache`, `audit`, `prefetch`). Methods without `@Public` are
visible to the process but not RPC-callable.

> **Enforced vs metadata-only fields:** At runtime, Netron enforces `auth`,
> `transports`, `readonly`, and `holds` (`holds: true` excludes long-poll wait
> duration from HTTP latency windows). The `rateLimit`, `cache`, `audit`, and
> `prefetch` fields only record Reflect metadata — Titan/Netron does **not**
> enforce rate limiting, response caching, auditing, or prefetching from these
> fields automatically. Use `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
> `@omnitron-dev/titan-cache`, or Netron middleware when you need runtime enforcement.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Enforced RPC options:
  @Public({
    auth:       { roles: ['admin'] },
    transports: ['ws', 'tcp'],
    holds:      false,
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` is **opt-in**. The default is internal — methods that
look fine inside the process should not silently become RPC-callable
without an explicit decision.

A member's `transports` list narrows the service's own list; it cannot widen
it. Omitted means unrestricted and `[]` denies all remote transports. The same
rule covers methods and properties, HTTP and persistent transports. See
[transport boundaries](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` and a separate `@Auth(...)` compose in either
decorator order; transport options never erase the authorization requirements.

### `@Auth(config)` {#authconfig}

Configures authentication and authorisation for a method. Use
alongside `@Public()` for cleaner separation of concerns. The shape
of `AuthConfig`:

```typescript
@Public()
@Auth({
  roles:       ['admin'],          // ANY role grants access
  permissions: ['users:read'],     // ALL permissions required
  scopes:      ['user.read'],      // ALL OAuth2 scopes required
  policies:    ['policy.name'],    // or { all: [...] } / { any: [...] } / expression
  allowAnonymous: false,
  inherit:        true,
  override:       false,
})
async findById(id: string) { /* … */ }
```

The policy framework (see `BuiltInPolicies` in
`@omnitron-dev/titan/netron/auth`) provides reusable
`requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission`, and similar policies.

→ [Netron Authentication](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Records Reflect rate-limit metadata (`method:rateLimit`) on a method using
`RateLimitConfig` from `@omnitron-dev/titan/netron/auth`:

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free', limit: 10, burst: 20 },
  tiers: {
    premium: { name: 'premium', limit: 100, burst: 150 },
  },
  window: 60_000,
})
async searchDocuments(query: string) { /* … */ }
```

`RateLimitConfig` has no top-level `limit` property — limits are configured via
`defaultTier` and `tiers` (each `RateLimitTier` requires `name: string`).

> **Metadata only:** `@RateLimit` from `@omnitron-dev/titan/decorators` only
> attaches Reflect metadata; Netron does **not** automatically enforce it during
> dispatch. To enforce rate limits at runtime, use `TransportRequestLimiter` on
> the transport, Netron HTTP rate-limit middleware, or the wrapping `@RateLimit`
> decorator exported from `@omnitron-dev/titan-ratelimit` (which takes `windowMs`
> instead of `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Records Reflect cache metadata (`method:cache`) on a method:

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional
  invalidateOn: ['user:updated'],                // optional
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

> **Metadata only:** `@Cache` from `@omnitron-dev/titan/decorators` does **not**
> wrap or cache the method call itself — it only stores metadata for custom
> interceptors or tooling. For actual caching, inject `CacheService` from
> `@omnitron-dev/titan-cache` or use `@Memoize()` for per-instance in-memory
> memoisation.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` and `@Contract(contract)` {#validateschema-options-and-contractcontract}

Attach Zod schemas to a service class (`@Contract`) or individual methods
(`@Validate`, `@ValidateInput`, `@ValidateOutput`):

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service, Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

const UsersContract = contract(
  {
    create:   { input: CreateUserSchema },
    findById: { input: FindByIdInput, output: UserSchema },
  },
  { name: 'users', version: '1.0.0' },
);

// Place @Contract ABOVE @Service (or pass @Service({ name, version, contract })).
// Netron RPC dispatch automatically validates `contract.input` (failing with 400 INVALID_ARGUMENT).
@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // input has been validated against UsersContract.methods.create.input.
  }

  // @Validate / @ValidateInput / @ValidateOutput record method metadata;
  // enforce them (and `output` / `stream` schemas, throwing 422 ValidationError)
  // via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
  @ValidateInput(CreateUserSchema)
  async createLocal(input: z.infer<typeof CreateUserSchema>) { /* … */ }

  @Validate({ input: FindByIdInput, output: UserSchema })
  async findByIdLocal(input: { id: string }) { /* … */ }
}
```

> **Automatic RPC dispatch vs `ValidationMiddleware`:** In `v0.4.46`, Netron RPC
> dispatch enforces **only** class-level `@Contract(...)` `input` schemas
> (throwing `TitanError` `400 INVALID_ARGUMENT`). Place `@Contract` **above**
> `@Service` (or pass `contract` inside `@Service({ name, version, contract })`)
> so WebSocket / TCP / Unix transports receive the contract metadata. Method
> decorators (`@Validate`, `@ValidateInput`, `@ValidateOutput`, `@NoValidation`,
> `@WithValidationOptions`) and `output`/`stream` checks run only when wrapped
> via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
> `wrapService` / `wrapMethod`) from `@omnitron-dev/titan/validation`.

`@Validate` is a **method** decorator taking a `MethodContract` object
(`{ input?, output?, errors?, stream?, options? }`) — not a bare schema and not
a parameter decorator. Other validation exports from
`@omnitron-dev/titan/decorators`: `ValidateInput`, `ValidateOutput`,
`NoValidation`, `WithValidationOptions`, `Contract`, `contract`,
`contractBuilder`, and `Contracts` (namespace of templates such as
`Contracts.crud(...)`).

→ [Validation](../validation/overview.md)

## Method-level — utilities {#method-level--utilities}

### `@Memoize()` {#memoize}

Per-instance memoisation of method results, keyed by `JSON.stringify`
of arguments. In-memory only; lives as long as the instance.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Retries the method on failure with a **fixed** delay between
attempts. `attempts` defaults to 3, `delay` to 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

For exponential backoff and predicate filtering directly as a decorator, use
`@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` from
`@omnitron-dev/titan/decorators`, or combine `computeBackoff` from
`@omnitron-dev/titan/utils` with your own retry loop. See
[Resilience / Retry](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Marks the method as deprecated and **logs a warning on every call** (via the
instance's `logger` / `_logger` / `log`, or a fallback console warning).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Additional utility method interceptors (plus `TimeoutError`) exported from
`@omnitron-dev/titan/decorators`. Unlike metadata-only RPC decorators, these
wrap `descriptor.value` at runtime.

## Parameter-level {#parameter-level}

### `@Inject(token)` {#injecttoken}

Specifies the DI token for this parameter. Required for symbol
tokens and multi-tokens; optional for class tokens (auto-detected
from constructor metadata).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Makes the dependency optional. If no provider is registered, the
parameter receives `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Inject all providers registered against a multi-token.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Conditionally injects `token` when the zero-argument predicate
`condition(): boolean` returns `true`, otherwise falling back to `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Inject from configuration sources. `@Value` resolves through a
config tree; `@InjectEnv` reads `process.env`; `@InjectConfig` reads
through `ConfigService` (see [Configuration](../configuration/overview.md)).

## Property-level {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Property decorator** (not a constructor parameter decorator) that defines a
lazy getter on the class property and resolves the dependency on first access.
Used to break circular dependencies.

→ [Circular Dependencies](../di/circular-dependencies.md)

## Lifecycle decorators {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Mark methods that run during the `onInit` / `onDestroy` lifecycle
phases.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Equivalent to implementing `OnInit` / `OnDestroy` interfaces. See
[Lifecycle Decorators](./lifecycle.md).

## Decorator order {#decorator-order}

Distinguish **metadata decorators** from **wrapping interceptors**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache`, and `@Validate` only call
  `Reflect.defineMetadata(...)`. Stacking method metadata decorators in any
  order produces the exact same metadata; call-time execution order is
  determined by Netron's request pipeline, not by declaration order. (For
  class-level validation, place `@Contract(...)` **above** `@Service(...)` — or
  pass `contract` in `@Service({ name, version, contract })` — because class
  decorators evaluate bottom-up and `@Contract` merges into existing
  `'netron:service'` metadata.)
- Wrapping interceptors built with `createMethodInterceptor` (`@Memoize`,
  `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`) wrap
  `descriptor.value`, so the outermost wrapper runs first on entry and last on
  return.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ See [Method Traits](./method-traits.md) for stacking guidance.

## Anti-patterns {#anti-patterns}

- **Decorating private methods with `@Public`.** Private methods
  are not meant to be called from outside; making them RPC-callable
  is a security risk.
- **Expecting `@RateLimit` or `@Cache` from `@omnitron-dev/titan/decorators`
  to enforce runtime limits or caching.** They write Reflect metadata only; use
  `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` and
  `@omnitron-dev/titan-cache` for runtime enforcement.
- **Using `@Memoize` for cross-instance caching.** Memoisation is
  per-instance. For shared caching across calls and instances, inject
  `CacheService` from `@omnitron-dev/titan-cache`.
- **Decorating constructors.** Decorators on constructors do
  nothing in Titan — the framework reads class-level decorators,
  not constructor-level. Move the metadata to the class.
