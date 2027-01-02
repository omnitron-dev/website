---
id: "testing/integration"
slug: "/docs/testing/integration"
sidebar_position: 3
title: Integration patterns
description: Real Application, fake boundaries — the recipes that scale.
---

# Integration patterns

The integration layer is where ~70% of bugs hide. Modules wire
together with real DI, but external services (DB, mailer,
payment provider, S3) are faked. This is the layer with the
highest signal-to-noise.

## The base pattern {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let app: Application;

  beforeEach(async () => {
    app = new Application({
      processHandlers: false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    app.register(PAYMENT_PROVIDER, { useClass: FakeProvider }, { override: true });
    await app.start();
  });

  afterEach(async () => {
    await app.stop();
  });

  it('happy path', async () => {
    const users = app.resolve(UsersService);
    const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Pieces:

- **`Application` with `registerModule` + `app.register(..., { override: true })`**
  wires `@Module`-decorated classes and `DynamicModule` factories (`forRoot`,
  `forTest`) with full DI and lifecycle hooks. Use `createTestModule` from
  `@omnitron-dev/testing/titan` only for plain Nexus `IModule` objects (for
  example `createModule({ name, providers, imports })`) and container-only
  provider overrides — `createTestModule` calls `Container.loadModule` directly
  and does not read `@Module` decorator metadata or `DynamicModule` descriptors
  without a `.name` property (see
  [`createTestModule` caveat](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** replaces
  external-boundary services before `app.start()`. (Passing `providers` to
  `Application.create({ modules, providers })` registers additional root
  providers without `{ override: true }` and throws `DuplicateRegistrationError`
  if a module already registered that token.)
- **`app.resolve(...)`** pulls any provider out, including fakes, so a test can
  inspect what was called.
- **`app.stop()`** disposes the container and runs teardown hooks cleanly.

Transaction isolation is not part of this API — arrange it in your own
`beforeEach`/`afterEach` around the connection your module resolves, or
give each worker its own database (see below).

## Fake patterns {#fake-patterns}

### Fake mailer {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Just records calls. Assert on `sent` after the action.

### Fake clock {#fake-clock}

```typescript
import { vi } from 'vitest';

beforeEach(() => vi.useFakeTimers());
afterEach(()  => vi.useRealTimers());

it('respects backoff', async () => {
  const promise = withRetry(() => failOnce());
  await vi.advanceTimersByTimeAsync(500);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(await promise).toBe('success');
});
```

Use fake timers for **anything time-dependent** — backoff,
TTL, cron, debounce. Real clocks make tests slow and flaky.

### Stubbed external HTTP {#stubbed-external-http}

```typescript
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

const server = setupServer(
  http.get('https://api.partner.example/v1/users/:id', () =>
    HttpResponse.json({ id: 'remote-1', email: 'partner@x.com' })),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(()  => server.close());
```

[`msw`](https://mswjs.io/) intercepts at the network layer
without changing app code.

## Database isolation and cleanup {#transaction-rollback-in-detail}

Use `DatabaseTestingModule.forTest(...)` and `DatabaseTestingService` from
`@omnitron-dev/testing/titan` when a suite needs repeatable schema cleanup,
seeding or per-suite isolated schemas:

```typescript
import { Application } from '@omnitron-dev/titan';
import {
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

// Load DynamicModules (`forTest` / `forRoot`) and `@Module` classes through
// `Application.create(...)`, not `createTestModule(...)`.
const app = await Application.create({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
  processHandlers: false,
  disableGracefulShutdown: true,
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await app.container.resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Call `await dbTesting.beforeEach()` and `await dbTesting.afterEach()` in your
test hooks to clean and optionally re-seed tables between tests, and call
`await dbTesting.afterAll()` in teardown. For transactional isolation without
truncating the whole database, wrap your test body with
`dbTesting.runInTransaction(async (trx) => ...)` or
`dbTesting.runWithSavepoints(async (trx) => ...)` (note that `createSavepoint`
and `rollbackToSavepoint` always throw in `v0.4.48` because `currentTransaction`
is unset). `assertDatabaseHas`, `assertDatabaseMissing`,
and `assertDatabaseCount` return `Promise<boolean>` and never throw on their
own — always wrap them in `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Caveat**: transaction-scoped isolation only covers queries on that same
connection; tests that span multiple connections won't see uncommitted writes
across transactions. Move those to E2E or await
`DatabaseTestingModule.createIsolatedModule()`, which returns
`Promise<{ module, service?, cleanup }>`.

## Lifecycle test {#lifecycle-test}

```typescript
import { Application } from '@omnitron-dev/titan';
import { Module } from '@omnitron-dev/titan/decorators';
import type { IModule } from '@omnitron-dev/titan/nexus';

it('runs lifecycle hooks in module order', async () => {
  const calls: string[] = [];

  @Module({ providers: [] })
  class AModule implements IModule {
    readonly name = 'A';
    async onStart() { calls.push('A'); }
  }

  @Module({ imports: [AModule], providers: [] })
  class BModule implements IModule {
    readonly name = 'B';
    async onStart() { calls.push('B'); }
  }

  const app = await Application.create({
    modules:                 [AModule, BModule],
    disableGracefulShutdown: true,
    processHandlers:         false,
  });
  await app.start();

  try {
    expect(calls).toEqual(['A', 'B']);
  } finally {
    await app.stop();
  }
});
```

Asserts lifecycle ordering, hook firing, and cleanup disposal.

## Database integration {#database-integration}

### In-memory SQLite {#in-memory-sqlite}

Use `createTestDatabase` or `withTestDatabase` from `@omnitron-dev/testing/titan`
with `forceSqlite: true` when you want fast, dependency-free in-memory SQLite:

```typescript
import { Application } from '@omnitron-dev/titan';
import { withTestDatabase, DatabaseTestingModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const app = await Application.create({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.start();
  try {
    // Run assertions against ctx.connection
  } finally {
    await app.stop();
  }
});
```

Use when:
- Tests are read-heavy and Postgres-specific features aren't
  exercised.
- Speed > realism.

Without `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
automatically starts a Docker container when Docker is available and falls back
to in-memory SQLite otherwise (pass `requireDocker: true` to fail instead of
falling back).

### Real Postgres {#real-postgres}

Use a real Postgres when RLS, triggers, advisory locks or jsonb
queries matter, or when the schema is Postgres-specific. The shared
test stack is reachable through the env helpers:

```typescript
import { Application } from '@omnitron-dev/titan';
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

const app = new Application({
  processHandlers: false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }, { override: true });
await app.start();
```

### Docker-managed test DB {#docker-managed-test-db}

When a suite needs its own instance rather than the shared stack:

```typescript
import { Application } from '@omnitron-dev/titan';
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;
let app: Application;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(async () => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  app = new Application({
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(
    DATABASE_URL_TOKEN,
    { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` },
    { override: true },
  );
  await app.start();
});
```

`port: 'auto'` asks the OS for a free port and is what allows several
suites to run in parallel — a fixed port makes them collide, and the
failure names a port the test never chose.

## Netron integration tests {#netron-integration-tests}

```typescript
import { Application } from '@omnitron-dev/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';

describe('end-to-end users service', () => {
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    app = await Application.create({
      modules:                 [AppModule],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.start();

    // Register the transport server with `port: 0` and read back the port
    // the OS assigned — the server reports the port it bound, not the one
    // it was asked for.
    const port = app.netron!.transportServers.get('http')!.port!;
    client = new NetronClient({ url: `http://localhost:${port}` });
    await client.connect();
  });

  afterEach(async () => {
    await client.disconnect();
    await app.stop();
  });

  it('returns a user over the wire', async () => {
    const users = client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

This is the highest-value integration test — actual wire format,
actual serialisation, actual auth, actual middleware. Catches a
huge class of bugs that mocked-RPC tests miss.

## Event-driven assertions {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const bus = app.resolve(EVENT_BUS_TOKEN);
  const users = app.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents` resolves with one payload per event name, in the order
requested. Set up the wait **before** triggering the action — race-free.
`createEventSpy(bus, 'user.created')` is the alternative when you want
to inspect everything that was emitted rather than wait for the first.

## Custom routes {#custom-routes}

Custom routes alongside RPC need their own tests:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron!.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Hit the route with a plain `fetch`; assert on status, headers,
body.

## Speed budget {#speed-budget}

For an integration suite to stay fast:

| Tier | Budget per test |
| ---- | --------------- |
| Bare module | <50 ms |
| With in-memory DB | <100 ms |
| With Postgres rollback | <200 ms |
| With real HTTP roundtrip | <500 ms |
| With Docker bootstrap | excluded from common suite |

If you blow past those, you're probably testing too much in
one — split the test or push to E2E.

## CI considerations {#ci-considerations}

- **Parallelism**: Vitest forks per-file. Tests within a file
  share a process; tests across files don't. Keep file-level
  state minimal.
- **DB connections**: limit pool size in test config; many
  parallel workers + large pool = connection exhaustion.
- **Container reuse**: in CI, prefer reusing Docker containers
  across runs (mark with a known name + don't auto-stop).
- **Snapshot updates**: gate behind explicit `pnpm test --update`
  — never auto-update in CI.

## Best practices {#best-practices}

- **One test, one behaviour.** A failing test should point at a
  single change.
- **Real DI in integration**, not stubs. Stubs of DI mask wiring
  bugs.
- **Real Application** lifecycle, not mocked hooks.
- **Override at boundaries**: mailer, payment provider, third-
  party APIs. Don't override internal services.
- **Fake the clock**, never sleep.

## Anti-patterns {#anti-patterns}

- **Asserting on log output.** Logs change; assert on observable
  state.
- **Asserting on private state.** Use public APIs to introspect.
- **Coupling test order.** Each test must work standalone.
- **Sharing app across tests** without proper reset. State leaks
  across tests are insidious.
- **Snapshot tests for non-deterministic output.** Timestamps,
  IDs, hashes — exclude or sanitise.

## See also {#see-also}

- [Testing overview](./index.md)
- [Testing package](./testing-package.md) — `createTestModule` and database testing API
- [React component testing](./react.md)
- [Cross-runtime testing](./cross-runtime.md)
- [Titan / Testing / DI overrides](../titan/testing/di-overrides.md)
