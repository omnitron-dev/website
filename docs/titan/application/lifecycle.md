---
id: "titan/application/lifecycle"
slug: "/docs/titan/application/lifecycle"
sidebar_position: 2
title: Lifecycle
description: OnInit, OnStart, OnStop, OnDestroy — when each fires, in what order, what to put in each.
---

# Lifecycle

Providers and modules participate in the application lifecycle through
distinct hook contracts:

- **Providers (`@Injectable()` / `@Service()`)** — Nexus DI invokes
  `onInit()` / `initialize()` / `@PostConstruct` at initialization and
  `onDestroy()` / `dispose()` / `@PreDestroy` at teardown (if a provider
  defines both `dispose()` and `onDestroy()`, **only `dispose()` runs**).
  Nexus DI does **not** invoke `onStart()` or `onStop()` on providers.
- **Modules (`@Module` / `IModule`) and `Application`** — Titan invokes
  `onRegister(app)`, `onStart(app)`, and `onStop(app)` on registered `@Module`
  classes, as well as callbacks registered via `app.onStart()` and `app.onStop()`.

## The four hooks {#the-four-hooks}

| Interface / Hook | Method | Owner | Fires when |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | Providers (`@Injectable` / `@Service`) | After the container resolves the provider (eager singletons run during `Application.create()`); before module `onStart` |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module` classes & `app.onStart()` | Sequentially in module dependency order during `app.start()` (`onRegister(app)` runs during `app.start()` immediately before each module's `onStart(app)`) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Providers (`@Injectable` / `@Service`) | During `app.stop()` **before** module `onStop` / `onDestroy` (so providers drain while module-owned pools remain open) |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module` classes & `app.onStop()` | During `app.stop()` **after** provider disposal (`destroyInstances()`), sequentially in **reverse** module dependency order, followed by Netron stop and cleanup |

The diagram below shows the hook phases against the public
`ApplicationState` axis (`created → starting → started → stopping →
stopped`, plus `failed`). Eager provider `onInit` runs during
`Application.create()` (with any remaining init swept during `start()`), and
during `stop()` Titan runs `app.onStop` hooks → shutdown tasks → provider
`onDestroy` / `dispose` → module `onStop` / `onDestroy` → Netron stop →
cleanup:

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Implement only the ones you need. A provider with no hooks is fine —
it is constructed and used; no lifecycle code runs for it.

## When to use which {#when-to-use-which}

- **`onInit` (provider)** — work that produces state your *constructor's
  consumers* depend on. Cache warming, schema validation, decoder
  precompilation. Runs before any provider that depends on you can
  finish *its* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — work that opens external
  resources or starts background activity once DI wiring is complete.
  Database connection pool, redis client, scheduled job registration,
  file watcher.
- **`onStop` (`@Module` / `app.onStop`)** — close what `onStart` opened.
  Drain in-flight work. Cancel timers.
- **`onDestroy` / `dispose` (provider)** — final resource cleanup during
  container disposal. Flush buffers, close handles. **Do not start new work here.**

## Hook signatures {#hook-signatures}

Providers implement `onInit()` / `onDestroy()` (or `@PostConstruct` /
`@PreDestroy`):

```typescript
import { Module, Service } from '@omnitron-dev/titan';
import type { IApplication, OnInit, OnDestroy } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService implements OnInit, OnDestroy {
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}

@Module({ providers: [UsersService] })
export class UsersModule implements IModule {
  readonly name = 'UsersModule';

  async onRegister(_app: IApplication): Promise<void> {
    // optional pre-start module registration hook
  }

  async onStart(_app: IApplication): Promise<void> {
    await this.db.connect();
  }

  async onStop(_app: IApplication): Promise<void> {
    await this.db.disconnect();
  }
}
```

All hook methods may be `async`. The framework awaits each. Provider hooks take
no arguments; module `onRegister` / `onStart` / `onStop` hooks receive the
`IApplication` instance.

## Decorator-marked hooks {#decorator-marked-hooks}

The decorator equivalents to `OnInit` and `OnDestroy` are
`@PostConstruct` and `@PreDestroy`:

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct` is equivalent to `OnInit.onInit()`; `@PreDestroy`
is equivalent to `OnDestroy.onDestroy()` (remember: if a provider defines
`dispose()`, Nexus DI calls `dispose()` instead of `onDestroy()`). For module
start/stop phases, implement `onStart(app)` / `onStop(app)` on your `@Module`
class (or register `app.onStart()` / `app.onStop()`) — there are no decorator
equivalents, and `onStart` / `onStop` on `@Injectable()` or `@Service()`
providers are not invoked by Nexus DI.

## Dependency-order guarantees {#dependency-order-guarantees}

Given:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

The lifecycle order is:

| Phase     | Order                                                          |
| --------- | -------------------------------------------------------------- |
| `onInit` (providers) | Topological dependency order (`A`, then `B` and `D` after `A`, then `C` after `B`) |
| `onStart` (modules)  | **Sequential** topological module order (`A`, then `B`, `D`, `C`) |
| `onDestroy` / `dispose` (providers) | Runs **before** module `onStop` so draining providers can still use module-owned pools |
| `onStop` / `onDestroy` (modules) | **Sequential** reverse topological module order (`C`, `D`, `B`, then `A`) |

**Guarantee.** Your provider's `onInit` will not be called until every provider
your constructor depends on has finished `onInit`. During shutdown, DI
providers are disposed before modules run `onStop` in reverse dependency order,
and module hooks execute sequentially (never racing sibling modules).

## Failure semantics {#failure-semantics}

- **Failure in `onInit` or `onStart`** — an eager singleton provider whose
  `onInit` throws during `Application.create()`'s `eagerlyInitialize()` rejects
  `Application.create()` immediately (whereas any remaining hooks swept by
  `container.initialize()` at the end of `start()` catch and log errors without
  aborting start). A failure in module or app `onStart` aborts startup: modules
  that already completed `onStart` are rolled back via their `onStop`
  in reverse order, the container is disposed, the app transitions to
  `Failed`, and `start()` rejects with the originating error (module
  failures are wrapped with the module name and the phase that failed).
- **Failure in `onStop`** — during graceful shutdown (the default), module
  `onStop` failures are logged and shutdown continues so a failing module does
  not strand resources held by other modules. Calling `app.stop({ graceful: false })`
  (without `force: true`) rethrows module `onStop` errors.
- **Failure in `onDestroy`** — same as graceful `onStop`. The phased
  shutdown has a hard timeout regardless; see
  [Shutdown](./shutdown.md).

## Application-level lifecycle hooks {#application-level-lifecycle-hooks}

The `IApplication` interface also exposes simple registration
methods for ad-hoc hooks (not tied to a provider):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

These are useful for app-level setup that does not belong to any
single module (e.g. binding a third-party SDK).

## Anti-patterns {#anti-patterns}

- **Sleep loops in lifecycle hooks.** If you find yourself writing
  `while (!this.ready) await sleep(100)`, you are inverting the
  dependency. Have whatever is producing readiness be a dependency
  of this provider; the framework will sequence it for you.
- **Cross-provider state in `onInit`.** Reading another provider's
  state during `onInit` is undefined behaviour — the other provider
  may not have finished its own `onInit` yet. Use `onStart` for
  cross-provider state if you must.
- **Throwing for retryable conditions.** A thrown error aborts
  startup. If a database is briefly unavailable at boot, you want
  `onStart` to retry with backoff (use the `computeBackoff` helper
  in `@omnitron-dev/titan/utils`), not crash the process.
- **Standalone shutdown coordination.** When running workers outside `Application`,
  use `LifecycleController` from `@omnitron-dev/titan/lifecycle` directly — see
  [Graceful Shutdown](./shutdown.md#standalone-lifecycle-controller).
- **Forgetting `onStop`.** Anything you opened in `onStart` must be
  closed in `onStop`. The framework cannot release file descriptors,
  sockets, or timer handles for you.
