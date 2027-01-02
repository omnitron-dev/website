---
id: "titan/testing/di-overrides"
slug: "/docs/titan/testing/di-overrides"
sidebar_position: 2
title: DI Overrides
description: Replacing providers for tests — fakes, stubs, in-memory implementations.
---

# DI Overrides

The container's central role makes testing easy: replace any
provider with a test double, and every consumer resolves the double
without code changes. This page is the reference for *how* to swap a
provider in a Titan test — at the container level, at the
`Application.create` level, and with the `@omnitron-dev/testing/titan`
helpers.

## How overriding works {#how-overriding-works}

A Nexus container keys registrations by token and **rejects duplicate
registrations by default** (`DuplicateRegistrationError`) unless you pass
`{ override: true }`. Overriding therefore requires either registering with
`{ override: true }` before the dependent singleton is resolved, or swapping
the module that registers the token.

A provider definition is the standard Nexus shape (one of `useClass`,
`useValue`, `useFactory`, `useToken`, or a bare constructor — see
`Provider` in `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

To replace an existing registration on a container or `Application`, pass
`{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` exposes the same surface as `app.register(token,
provider, { override: true })`.

## Overriding on `Application` vs `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` adds providers — it does NOT override module tokens"}
`Application.create({ modules: [AppModule], providers: [...] })` registers each
`[token, providerDefinition]` tuple **without `{ override: true }`**
(`packages/titan/src/application/application.ts`). If `AppModule` (or any
imported module) already registered `Database`, passing
`providers: [[Database, { useClass: FakeDatabase }]]` throws
`DuplicateRegistrationError`.
:::

To override a provider that a module already registers in an integration test,
use one of these three patterns:

1. **Pre-start `app.container.register(..., { override: true })`** on `new Application(...)` (use `app.container` when registering class tokens directly, since `Application.register` / `Application.resolve` require a `Token<T>`):

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Module-level test swap** (`FakeDatabaseModule` imported by `TestAppModule`
   instead of `DatabaseModule`, passed to `Application.create(TestAppModule, ...)`
   — see [Module-level overrides](#module-level-overrides) below).
3. **`createTestModule(...)`** from `@omnitron-dev/testing/titan` (for container-level
   tests with `.override(token).useClass(...)` / `.mock(...)` — see below).

Use `Application.create({ modules: [UsersModule], providers: [[token, def]] })`
when supplying **unregistered** root-level dependencies (tokens that `UsersModule`
expects but does not register itself):

```typescript
// CreateOptions.providers shape:
// providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
const app = await Application.create({
  modules: [UsersModule], // expects Database, Clock, Cache — does not register them
  providers: [
    [Database, { useClass: FakeDatabase }],          // construct a fake
    [Clock,    { useValue: { now: () => 0 } }],       // pin a value
    [Cache,    { useFactory: () => new MapCache() }], // build per resolution
  ],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

After all modules and providers are registered, `Application.create()` calls
`container.eagerlyInitialize()`, so singleton providers — including your fakes
— are constructed before `create()` resolves.

## Fake vs mock vs stub {#fake-vs-mock-vs-stub}

Three styles, all valid:

- **Fake** — a working implementation backed by a simpler store
  (in-memory database, in-memory cache). Best for integration tests
  of wiring.
- **Mock** — a programmable double that records calls and returns
  configured responses (`vi.fn()`). Best for unit tests of business
  logic.
- **Stub** — a hard-coded response, no programming.

## A canonical fake {#a-canonical-fake}

```typescript
import type { Database, User, NewUser } from './types.js';

export class FakeDatabase implements Database {
  private readonly users = new Map<string, User>();

  async findUser(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: NewUser): Promise<User> {
    const user = { id: crypto.randomUUID(), ...input };
    this.users.set(user.id, user);
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    this.users.delete(id);
  }

  /** Test affordance: wipe between tests. */
  reset(): void {
    this.users.clear();
  }
}
```

Wire it with `{ override: true }` before `start()`, then reset it in `beforeEach`:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.container.resolve(Database) as FakeDatabase).reset();
});
```

The same fake works at every test level — unit, integration, e2e.

## The `@omnitron-dev/testing/titan` helpers {#the-omnitron-devtestingtitan-helpers}

The testing package ships container-level test helpers under the
**`@omnitron-dev/testing/titan`** subpath (the `"./titan"` entry in the
package's `exports` map). They are **not** exported from
the package root — always import from the subpath:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

These wrap a `TestContainer` (a `Container` subclass), not a booted
`Application`. Use them when you want fine-grained mocking, spying,
and interaction recording without standing up the full lifecycle.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` returns a `TestModule`
(`createTestModule` in `packages/testing/src/titan/test-module.ts`). Its options
(`TestModuleOptions`, same file lines 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

Only `.override(token).useValue/useClass/useFactory` passes `{ override: true }`
under the hood. `options.mocks`, `.mock()`, and `.stub()` register **without**
`{ override: true }` — use them for unregistered tokens (passing an
already-registered token throws `DuplicateRegistrationError`; use `.override()`
to replace an existing registration). Note also that `.stub()` wraps
non-function properties in `vi.fn(() => value)`:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides & mocks (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: () => true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Method reference (`TestModule`):

| Method | Effect |
| ------ | ------ |
| `mock(token, mock, spy?)` | Register `mock` as an unregistered token's value (no `{ override: true }`); optionally wrap its methods in spies. |
| `stub(token, partial)` | Register a partial implementation on an unregistered token (wraps non-function properties in `vi.fn(() => value)`). |
| `override(token)` | Returns `{ useValue, useClass, useFactory }` with `{ override: true }` — replaces existing registrations. |
| `spy(token, method)` | Spy on a method of the already-registered instance. |
| `get(token)` | Resolve from the test container. |
| `resetMocks()` / `clearMocks()` / `restore()` | Mock lifecycle control. |
| `cleanup()` | Clean up and restore the test container. |

> **Warning (`v0.4.49`):** `TestModule.createApplication()` throws a `TypeError`
> because it assigns to the getter-only `Application.container` property.
> Use `harness.get(token)` for container-level tests, or construct
> `new Application({ processHandlers: false, disableGracefulShutdown: true })`
> + `app.registerModule(...)` + `app.container.register(..., { override: true })`
> + `await app.start()` (or a test module in `Application.create`) for full
> lifecycle tests (see [Integration](./integration.md)).

### `MockProvider` and `createMockProvider` {#mockprovider-and-createmockprovider}

Two distinct helpers (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (lines 112–126) — wrap a plain object so every
function becomes a `vi.fn()`. Hand the instance straight to a
`useValue` provider:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(MAILER, { useValue: mailer }, { override: true });
await app.start();

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (lines 95–97) — builds a
`MockProviderDI` from a config object
(`MockProviderConfig`, lines 9–15: `{ token, value?, factory?,
spy?, autoMock? }`). Call `.getProvider()` to get the Nexus provider
definition:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE, dbMock.getProvider(), { override: true }); // → { useValue: ... }
await app.start();
```

With `autoMock: true` (and no `value`/`factory`), the provider is a
proxy that lazily returns a `vi.fn()` for every accessed property —
handy for a dependency you must satisfy but never call.

## Module-level overrides {#module-level-overrides}

Sometimes you want to override a whole *module*, not a single
provider. Define a test variant and import it instead of the real one:

```typescript
@Module({
  providers: [{ provide: Database, useClass: FakeDatabase }],
  exports:   [Database],
})
class FakeDatabaseModule {}

@Module({
  imports: [
    FakeDatabaseModule,   // instead of DatabaseModule
    UsersModule,
    OrdersModule,
  ],
})
class TestAppModule {}

const app = await Application.create(TestAppModule, {
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Useful for swapping infrastructure (database, redis, file storage) to
test-friendly implementations across many tests. Note this uses the
module-decorator `{ provide, useClass }` shape, distinct from the
`create({ providers: [[token, def]] })` tuple shape.

## Spying without replacing {#spying-without-replacing}

Sometimes you want to observe calls without changing behaviour:

```typescript
import { vi } from 'vitest';
import { LOGGER_TOKEN } from '@omnitron-dev/titan/module/logger';

// Resolve LOGGER_TOKEN (`ILogger`) — LoggerModule does not register the
// LoggerService class token, and LoggerService itself has no `.info()` method.
const real = app.resolve(LOGGER_TOKEN);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith(expect.objectContaining({ port: 3000 }), 'ready');
```

The spy wraps the implementation; it doesn't replace it. The
`TestModule.spy(token, method)` helper does the same against the test
container.

## The "two real, one fake" pattern {#the-two-real-one-fake-pattern}

A common integration setup — real logger, real config, fake database,
real services (when `UsersModule` does not register `Database` itself,
`providers` supplies it directly):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Catches wiring bugs without paying for a real database.

## Anti-patterns {#anti-patterns}

- **Overriding too much.** A test where every provider is mocked is
  testing the test, not the code. Override only what you need to
  control.
- **Mutable shared fakes across tests.** Two tests that share one
  `FakeDatabase` see each other's data. Use a fresh fake per test, or
  `reset()` in `beforeEach`.
- **Testing the framework.** "Does the container resolve providers?"
  is the framework's job. Test your code; trust the framework.
