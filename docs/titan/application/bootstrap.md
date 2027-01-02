---
id: "titan/application/bootstrap"
slug: "/docs/titan/application/bootstrap"
sidebar_position: 1
title: Bootstrap
description: How Application.create + start actually run.
---

# Bootstrap

Bootstrap is the bridge between "I have a class" and "I have a
running service". Three steps, in this order.

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## Step 1 — `Application.create(...)` {#step-1--applicationcreate}

Two overloads:

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

Related helpers:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` is not `Application.create`.** Both the package root and
> `@omnitron-dev/titan/application` export the same thin sync `createApp`
> wrapper over the constructor (`new Application(options)`). It does **not**
> register a main module, core modules, or run auto-discovery — those happen
> inside the async `Application.create` factory (or lazily during `start()`).
> Use `Application.create({ modules: [...] })` when you want the full wiring
> up front.

What happens inside `create`:

1. **Application instance** — `new Application(options)` builds the
   instance with its container, lifecycle state machine, module
   registry, and shutdown coordinator.
2. **Main module registration** — if you passed a module class as
   the first argument, it's registered.
3. **Core services** — unless `disableCoreModules: true`,
   `ConfigModule`, `LoggerModule`, **and** a singleton `Netron` instance
   (`NETRON_TOKEN`, configured from `config.netron`) are registered.
4. **Auto-discovery** — if `autoDiscovery: true` or `scanPaths` is
   set, modules are discovered from the filesystem (off by default).
5. **Additional modules** — anything in `options.modules` is
   registered next; anything in `options.imports` is imported by
   token.
6. **Root-level providers** — if `options.providers` is set, each
   `[token, providerDef]` tuple is registered directly in the container
   (without `{ override: true }`, so colliding with an existing module token
   throws `DuplicateRegistrationError`).
7. **Eager singleton init** — `container.eagerlyInitialize()` runs
   and resolves eager singletons (running their `@PostConstruct` / `onInit()`
   hooks right here — if an eager provider's `onInit()` throws,
   `Application.create()` itself rejects before `app.start()` is reached).

After `create` returns, the container is wired and eager providers are
initialised, while module `onStart` hooks have not yet fired. The state is
`Created`.

## Step 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

What happens, in order:

1. **State transition** — `Created → Starting`. The lifecycle state
   machine takes over.
2. **`onInit` phase (providers)** — eager singleton providers already ran
   fail-fast `onInit` / `@PostConstruct` in **dependency order** during
   `Application.create()`'s `eagerlyInitialize()`; at the end of `start()`,
   `container.initialize()` sweeps any remaining uninitialized hooks
   concurrently via `Promise.all` (catching and logging hook errors without
   aborting start).
3. **`onStart` phase (modules & app hooks)** — every registered `@Module`
   class implementing `onStart(app)` runs in module dependency order, followed
   by `app.onStart()` callbacks. (Nexus DI does **not** call `onStart()` on
   individual `@Injectable()` / `@Service()` providers — see
   [Lifecycle](./lifecycle.md).)
4. **State transition** — `Starting → Started`.

After `start` resolves, providers have run `onInit` and modules have run
`onStart`. The application is **live**.

> **Implementation note.** Fail-fast, dependency-ordered provider `onInit` /
> `@PostConstruct` runs during `Application.create()`'s `eagerlyInitialize()`,
> whereas the `container.initialize()` sweep at the tail of `start()` invokes
> any remaining uninitialized hooks concurrently via `Promise.all` and logs
> errors without aborting start. Module `onStart(app)` hooks run sequentially
> in dependency order during `start()`. What you can rely on: eager
> singletons complete `onInit` in dependency order before any module `onStart`
> runs. Don't depend on the absolute wall-clock interleaving of unrelated
> providers' phases.

A failure in any phase aborts the start, rolls back modules that
reached `onStart` (in reverse order) via their `onStop`, disposes the
container, transitions to `Failed`, and rejects with the original
error.

## Step 3 — running {#step-3--running}

Between `start` and `stop`, the application does almost nothing
itself. The kernel waits, listening for:

- A `stop()` call.
- A bound OS signal (`SIGTERM`, `SIGINT`, `SIGHUP`).
- An uncaught exception or unhandled rejection (configurable).

When one of these fires, the kernel transitions to `Stopping` and
runs the shutdown coordinator (see [Shutdown](./shutdown.md)).

## Useful variants {#useful-variants}

### `createAndStartApp` — when you want both calls together {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
});
```

Signature (from the actual source):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

The function calls `createApp(...)`, registers each `IModule` instance in the
list via `app.use()`, then awaits `app.start()`. Pass instantiated `IModule`
objects here (not class constructors); for `@Module`-decorated classes or
dynamic modules (`forRoot()`), use `Application.create({ modules: [AppModule] })`
followed by `await app.start()`. Use `createAndStartApp` when you have `IModule`
instances and don't need the intermediate `Created` state.

### `titan()` — the simplest entry point {#titan--the-simplest-entry-point}

The Simple API in `@omnitron-dev/titan/application` (the default export of
`@omnitron-dev/titan/application`; the package root `@omnitron-dev/titan` has
no default export) wraps everything:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Smart defaults: pretty logging in dev, JSON in prod, graceful
shutdown enabled, scan paths set. Use for prototypes and small apps;
for production stacks, use `Application.create` explicitly so the
configuration is visible.

## Bootstrap diagnostics {#bootstrap-diagnostics}

Set `debug: true` or `logging: { level: 'debug' }` to see each phase
in the structured log. Look for `phase` and `provider` fields to
trace lifecycle ordering.

## Anti-patterns {#anti-patterns}

- **Calling `start` twice.** Once `app.state === 'started'`, a second
  `app.start()` call throws `Conflict` (`409` —
  `'Application is already started or starting'`); only concurrent calls while
  the app is still in `Starting` coalesce on the in-flight start promise.
- **Logging from constructors.** Constructors run during container
  resolution, before `LoggerModule` has fully started. Use `onInit`
  or `onStart` instead.
- **Opening connections in constructors.** Constructors should be
  cheap. Open expensive resources in `onStart`.
- **Catching `start` errors and continuing.** A failed `start`
  leaves the app in `Failed` state. Re-throw and let the supervisor
  restart the process.
