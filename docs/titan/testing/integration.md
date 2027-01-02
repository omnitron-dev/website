---
id: "titan/testing/integration"
slug: "/docs/titan/testing/integration"
sidebar_position: 3
title: Integration Tests
description: Boot a real Application with fake infrastructure.
---

# Integration Tests

An integration test boots a real Titan `Application` with selectively
faked infrastructure. It catches wiring, lifecycle, and module-
composition bugs that pure unit tests cannot.

Replace infrastructure providers before `app.start()` using
`new Application(...)` + `app.registerModule(AppModule)` +
`app.container.register(token, def, { override: true })` (use `app.container`
when passing class constructors, since `Application.register` / `resolve`
require a `Token<T>`; or swap the infrastructure module in a `TestAppModule`).
Note that `Application.create({ providers })` registers additional root
providers **without** `{ override: true }` and throws
`DuplicateRegistrationError` if a module already registered that token. See
[DI Overrides](./di-overrides.md) for the full mechanism.

## The pattern {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = new Application({
      processHandlers:         false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.container.register(Database, { useClass: FakeDatabase }, { override: true });
    app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.container.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.container.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## What you get from a real Application {#what-you-get-from-a-real-application}

- **Lifecycle** runs: provider `onInit` / `onDestroy` and `@Module`
  `onStart` / `onStop`. Catches "I forgot to await `connect()`" bugs.
- **Wiring** is real. The container resolves providers from your
  modules, not your test setup. Catches missing or mis-typed
  exports.
- **Decorators** apply: wrapping interceptors (`@Retry`, `@Timeout`, `@Memoize`)
  and DI metadata are active (note that RPC-layer `@Auth` and `@Contract`
  checks run on Netron wire calls, and `@RateLimit`/`@Cache` from
  `@omnitron-dev/titan/decorators` are metadata-only).
- **Events** fire. Subscribers receive `module:registered`, `module:started`,
  `module:stopped`, and lifecycle events. Catches handlers that crash on
  subscription.

What you skip:

- The transport. Calls go directly through the container, not over
  the wire.
- Real backends (database, redis, third-party APIs). Replace those
  with fakes via `app.register(..., { override: true })` or a test module.

## Fixture lifetime {#fixture-lifetime}

Three patterns:

### Per-suite — fastest {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Good when most tests share the same setup. Risk: state leaks
between tests if you forget a `beforeEach` reset.

### Per-test — safest {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Slower (boot per test), but no state leakage. Use when tests need
distinct configurations.

### Hybrid {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

The right balance for most suites.

## Helpers {#helpers}

Common test setup deserves a helper that registers `AppModule` and applies
overrides with `{ override: true }` before `start()`:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  overrides: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = new Application({
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.container.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Reduces boilerplate per test file:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

For container-level mocking, spying, and interaction recording
without booting the full lifecycle, reach for the
`@omnitron-dev/testing/titan` helpers (`createTestModule`,
`MockProvider`, `createMockProvider`) documented in
[DI Overrides](./di-overrides.md).

## Testing lifecycle hooks {#testing-lifecycle-hooks}

```typescript
it('calls onInit in dependency order', async () => {
  const order: string[] = [];

  @Injectable()
  class A implements OnInit {
    async onInit() { order.push('A'); }
  }
  @Injectable()
  class B implements OnInit {
    constructor(private a: A) {}
    async onInit() { order.push('B'); }
  }

  @Module({ providers: [A, B] })
  class TestModule {}

  const app = await Application.create(TestModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Testing async startup failures {#testing-async-startup-failures}

Because `Application.create()` runs `container.eagerlyInitialize()`, a throwing
eager provider `onInit()` rejects `Application.create()` itself. A throwing
`@Module` `onStart()` rejects `app.start()` and leaves `app.state === 'failed'`:

```typescript
it('rejects Application.create when eager onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  await expect(
    Application.create(TestModule, {
      processHandlers:         false,
      disableGracefulShutdown: true,
    }),
  ).rejects.toThrow('boom');
});

it('aborts start and sets failed state when module onStart throws', async () => {
  @Module({})
  class BrokenStartModule {
    async onStart() { throw new Error('start boom'); }
  }

  const app = await Application.create(BrokenStartModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await expect(app.start()).rejects.toThrow('start boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Anti-patterns {#anti-patterns}

- **Sharing one app across all suites.** Test isolation breaks.
  Each suite gets its own; or use one and reset rigorously.
- **Forgetting `processHandlers: false`.** Without `processHandlers: false`,
  every test app binds `SIGTERM`/`SIGINT`/`SIGHUP` and fatal-error handlers on
  `process`, so multiple test apps stomp on each other. (Combine with
  `disableGracefulShutdown: true` when you also want to skip default shutdown
  tasks.)
- **Using real backends.** Tests become slow and flaky. Use fakes;
  reserve real-backend tests for a separate, less frequent suite.
- **Testing one method's wiring.** That's a unit test's job.
  Integration tests should cover module-level interactions.

→ Back to [Testing Overview](./overview.md).
