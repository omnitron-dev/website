---
id: "titan/di/providers"
slug: "/docs/titan/di/providers"
sidebar_position: 2
title: Providers
description: The provider types Nexus understands and the helpers that build them.
---

# Providers

A provider tells the container *how* to produce a value for a token.
Nexus exposes four core shapes plus async / conditional / multi
variants — and helper functions that produce them.

```typescript
import {
  createValueProvider,
  createFactoryProvider,
  createClassProvider,
  createTokenProvider,
  createMultiProvider,
  createConditionalProvider,
  isAsyncProvider,
  isMultiProvider,
  isConstructor,
  hasScope,
} from '@omnitron-dev/titan/nexus';
```

## 1. ClassProvider — `useClass` {#1-classprovider--useclass}

The default. The container calls `new` on the class, resolving its
constructor dependencies first.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

A `ClassProvider` also accepts `condition` (a context predicate) and
`fallback` (a provider to use when the condition fails). `async` and
`timeout`/`retry` belong to `FactoryProvider`, not `ClassProvider`.

In Titan, this is what `@Module({ providers: [ConsoleLogger] })`
becomes. The bare-class form is shorthand:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Use when: the value is a class you control and the container can
construct it.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

A pre-built value. The container hands out the same value every time.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Or via helper — note the helpers take the token and return a
`[token, provider]` tuple ready to spread into `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Use when: the value is data, an external object, or a constant.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

A function called once (per scope) to produce the value. The factory
can declare its own dependencies via `inject`.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [CONFIG_SERVICE_TOKEN],
  scope:  Scope.Singleton,
});
```

The factory may return a Promise; declare with `async: true` or use
`resolveAsync` on the caller side:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [CONFIG_SERVICE_TOKEN],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

When using `resolveAsync` (or `resolveManyAsync`), a `FactoryProvider` can also
declare `timeout` (ms) and `retry`:

- A positive `timeout` bounds each factory attempt — including plain functions
  that return a Promise even without `async: true` (set `async: true` on
  wrapped async factories to prevent accidental synchronous `resolve()`).
- Injected dependencies resolve before the deadline timer starts: attempt 1
  reuses those resolved dependencies without double-resolving transients, while
  subsequent retries resolve fresh transient dependencies. Initialization runs
  only after the factory succeeds, and deadline timers are cleared immediately
  upon settlement.
- Timing out does **not** cancel an already-running factory body — enable
  `retry` only on factories safe to overlap.
- `clearCache()` fences stale async resolutions so in-flight factories cannot
  repopulate cleared caches while preserving disposal tracking;
  `destroyInstances()` and `dispose()` reject late in-flight creations with
  `ContainerDisposedError` and dispose late unclaimed resources.

Use when: the value requires async setup, complex construction
logic, or a runtime decision.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Aliases one token to another. Resolving the alias returns whatever
the other token resolves to.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Use when: you want two tokens to refer to the same object —
feature flags that gate which implementation, abstraction wrappers,
gradual migration between two interfaces.

## 5. MultiProvider — `multi: true` (or `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Multiple providers register against the same multi-token. Use `resolveAll`
(or `@InjectAll` from `@omnitron-dev/titan/decorators` in a constructor) to
resolve all of them as an array (`container.resolve(VALIDATORS)` returns only
the **first** registered provider and throws `DependencyNotFoundError` if none
are registered):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

See [Multi-injection](./multi-injection.md) for the full pattern.

## Conditional providers — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

```typescript
import { createConditionalProvider } from '@omnitron-dev/titan/nexus';

// createConditionalProvider(token, provider, condition, fallback?)
// returns a [token, provider] tuple with `condition`/`fallback` attached.
const [token, provider] = createConditionalProvider(
  BILLING_SERVICE,
  { useClass: StripeBillingService, scope: Scope.Singleton },
  (ctx) => ctx.metadata?.billingProvider === 'stripe',
  { useClass: NoopBillingService },
);

container.register(token, provider);
```

The `condition` predicate runs at resolution time against the
`ResolutionContext`; if it returns false the `fallback` provider is
used. (`condition` and `fallback` are first-class fields on every
provider shape — see `types.ts`.)

## Provider options summary {#provider-options-summary}

| Option       | Default              | Effect                                                      |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Lifetime — see [Scopes](./scopes.md)                        |
| `inject`     | `[]`                 | Tokens for `useFactory` arguments or constructor params     |
| `multi`      | `false`              | Multi-injection — multiple providers per token              |
| `async`      | `false`              | `FactoryProvider` only — provider produces a Promise (blocks sync `resolve()`) |
| `timeout`    | —                    | `FactoryProvider` only — per-attempt deadline in ms under `resolveAsync` (also bounds non-`async` Promise factories) |
| `retry`      | —                    | `FactoryProvider` only — retry policy for overlap-safe async factories under `resolveAsync` |
| `condition`  | —                    | Context predicate; falls back to `fallback` when false      |
| `fallback`   | —                    | Provider used when `condition` returns false                |

## Provider predicates {#provider-predicates}

Helper predicates for introspection:

| Function                       | What it checks                              |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Is the value a class constructor?           |
| `isAsyncProvider(provider)`    | Does the provider produce a Promise?        |
| `isMultiProvider(provider)`    | Is it registered as `multi: true`?          |
| `hasScope(provider, scope)`    | Does `provider` declare the specified `Scope` (`provider.scope === scope`)? |

## Choosing between provider types {#choosing-between-provider-types}

| If you have …                                                | Use                              |
| ------------------------------------------------------------ | -------------------------------- |
| A class you can `new` directly                               | `useClass`                       |
| A pre-built object, literal, or constant                     | `useValue`                       |
| A function that produces the value (sync or async)           | `useFactory`                     |
| One token that should mirror another                         | `useToken`                       |
| Multiple independent contributions to one consumer           | `multi: true`                    |
| Conditional based on context / config                        | `createConditionalProvider`      |

## Anti-patterns {#anti-patterns}

- **`useFactory` for trivial construction.** If the factory is just
  `() => new MyClass()`, use `useClass`.
- **`useValue` for mutable shared state.** A `useValue` provider
  hands out the *same reference* every time. If consumers mutate
  it, the state is global. Wrap mutable state in a class.
- **Async providers in hot paths.** Async resolution awaits a
  Promise on every call (per scope). Prefer eager async setup in
  `onStart` lifecycle hooks.

## Disposal and cache clearing {#disposal-and-cache-clearing}

`container.clearCache()` clears both the container's cached instances and
current in-flight `resolutionState.resolved` entries without mutating parent
`scopedInstances`. Concurrent `container.dispose()` calls track the active
disposal graph via `AsyncLocalStorage`: independent callers await full teardown
before `LifecycleEvent.ContainerDisposed` fires (checkable via
`LifecycleManager.hasListeners(event)`), while cyclic nested `dispose()` calls
return immediately instead of deadlocking.
