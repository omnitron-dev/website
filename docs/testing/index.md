---
id: "testing/index"
slug: "/docs/testing"
sidebar_position: 1
title: Overview
description: How to test apps built on this stack — unit, integration, cross-runtime, E2E.
---

# Testing

A pragmatic guide to testing on this stack. Covers four
levels — from unit tests of a single class to E2E tests
driving a real React app through a real Netron client.

## The pyramid {#the-pyramid}

```mermaid
flowchart TB
  E2E[E2E — Playwright<br/>real browser, real daemon, real DB]
  Integration[Integration — Vitest<br/>real Application, in-memory infra]
  Module[Module — Vitest<br/>real DI container, mocked deps]
  Unit[Unit — Vitest<br/>plain classes, no DI]

  Unit --> Module --> Integration --> E2E

  style Unit fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  style Module fill:#fff8e1,stroke:#fb8c00,color:#e65100
  style Integration fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  style E2E fill:#fce4ec,stroke:#d81b60,color:#880e4f
```

| Level | What | Tool | Speed | When |
| ----- | ---- | ---- | ----- | ---- |
| **Unit** | Single class / function | Vitest | μs–ms | Pure logic |
| **Module** | DI graph + mocks | Vitest + `Container` / `createTestModule` | ms | Service interaction |
| **Integration** | Real app, in-memory infra | Vitest + Titan testing utilities | 10s of ms | Cross-module flow |
| **E2E** | Real daemon, real client | Vitest / Playwright | seconds | Full system |

## Tooling {#tooling}

| Package | Role |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | The runner. Native ESM, TypeScript, fast. |
| [`@omnitron-dev/testing`](./testing-package.md) | Cross-runtime helpers + async primitives + Titan-specific test glue |
| [`@playwright/test`](https://playwright.dev/) | E2E browser automation. Used by the webapp. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` for React components that call Netron |
| Test-fixture databases | Dedicated PostgreSQL databases with real application migrations; never the running daemon database |

Omnitron SQL integration suites create a database per suite on the test
PostgreSQL server and drop it after completion. `pnpm test:ci` owns the test
services for the full workspace run. A missing test server is reported as a
skip with a reason; it is not evidence that SQL behavior passed.

## What lives where {#what-lives-where}

- **Unit + module tests** live next to the code: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Integration tests** live in `<package>/test/` or `<app>/test/`.
- **E2E tests** live in `<app>/e2e/` (Playwright by convention).
- **Performance + load** tests in `<package>/benchmark/`.

## The four pages {#the-four-pages}

| Page | What it covers |
| ---- | -------------- |
| [Testing package reference](./testing-package.md) | `@omnitron-dev/testing` API — async helpers, runtime adapters, mock primitives |
| [Integration patterns](./integration.md) | `createTestModule`, `Application.create()`, in-memory DB, fake clocks, database cleanup |
| [Cross-runtime testing](./cross-runtime.md) | Same test source running on Node + Bun + Deno |
| [React component testing](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, error boundaries |

Plus the per-module testing reference:
[Titan / Testing / Modules](../titan/testing/modules.md) —
mock recipes for the modules covered on that page.

## Quick reference — one test per level {#quick-reference--one-test-per-level}

### Unit {#unit}

```typescript
import { describe, it, expect } from 'vitest';
import { calculateInvoiceTotal } from './invoice.js';

describe('calculateInvoiceTotal', () => {
  it('sums line items with tax', () => {
    expect(calculateInvoiceTotal([
      { qty: 2, price: '10.00', taxRate: 0.08 },
      { qty: 1, price: '5.00',  taxRate: 0.08 },
    ])).toBe('27.00');
  });
});
```

No DI, no async, no mocks — just functions and their
expectations.

### Module {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container } from '@omnitron-dev/titan/nexus';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  it('reads from the repo', async () => {
    const container = new Container();
    const fakeRepo  = { findById: vi.fn().mockResolvedValue(MOCK_USER) };

    // Container.register takes the token separately — the { provide, … }
    // form is for a module's `providers` array, not for this call.
    container.register(UserRepo, { useValue: fakeRepo });
    container.register(UsersService);          // a bare class is its own token

    const service = await container.resolveAsync(UsersService);
    const user    = await service.findById('u_42');

    expect(user).toEqual(MOCK_USER);
    expect(fakeRepo.findById).toHaveBeenCalledWith('u_42');
  });
});
```

The DI container is real; dependencies are mocks via the
override mechanism.

### Integration {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = new Application({
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    await app.start();

    try {
      const users  = app.container.resolve(UsersService);
      const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

      await users.invite({ email: 'a@b.c', tier: 'pro' });

      expect(mailer.sent).toEqual([
        { to: 'a@b.c', template: 'welcome', data: { tier: 'pro' } },
      ]);
    } finally {
      await app.stop();
    }
  });
});
```

Real `Application`, real DI, real cross-module flow — only the
outermost integration (mailer) is faked. (`app.resolve()` is synchronous; use
`await app.resolveAsync()` for async factory providers.)

### E2E {#e2e}

```typescript
// e2e/sign-in.spec.ts (Playwright)
import { test, expect } from '@playwright/test';

test('user signs in', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.getByLabel('Email').fill('a@b.c');
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('http://localhost:5173/');
  await expect(page.getByText('a@b.c')).toBeVisible();
});
```

Real daemon, real React app, real browser. Slowest layer; run
sparingly.

## Per-module mocking {#per-module-mocking}

For each of the 17 standalone Titan modules, the cheapest path to a mock
is in [Titan / Testing / Modules](../titan/testing/modules.md).
Some quick links:

| Module | Pattern |
| ------ | ------- |
| `ConfigModule` | `useValue` ConfigService with `get: () => ...` |
| `LoggerModule` | `createNullLogger()` from `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | In-memory SQLite or transaction-rollback Postgres |
| `TitanCacheModule` | In-memory L1-only |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` JWT service that returns canned claims |
| `TitanMetricsModule` | `'memory'` storage; assert via `recordTyped` spy |
| `TitanHealthModule` | One indicator returning `'healthy'` |

Each module ships a "Smallest mock" snippet on its page.

## Best practices {#best-practices}

- **Test at the lowest level that proves the behaviour.** A unit
  test beats a module test beats an integration test for the
  same assertion — at 1000× speed.
- **One assertion per behavioural intent.** Multiple `expect`s
  fine; multiple intents per test makes failures hard to read.
- **Real DI for module tests.** Mocking the container masks
  wiring bugs that production will hit.
- **Real Application for integration tests.** Mocking
  lifecycle masks ordering bugs.
- **Transaction-rollback for DB tests.** Faster + isolated. No
  cleanup boilerplate.
- **`processHandlers: false`** (optionally alongside `disableGracefulShutdown: true`) on test `Application.create`
  to skip `SIGINT`/`SIGTERM` signal handler installation.
- **Run tests in parallel.** Vitest does this by default — keep
  tests independent (no shared module state, no shared DB rows).

## Anti-patterns {#anti-patterns}

- **Mocking the framework.** Mocking `Application` or
  `Container` means you're not testing your code — you're
  testing the mock.
- **Sleeping for async.** Use Vitest fake timers or
  `await someEvent` — `await delay(100)` is a flake factory.
- **End-to-end-only.** E2E catches integration bugs but slows
  the dev loop. Push assertions down the pyramid.
- **Test files alongside `dist/`.** Tests should run from
  source; compiled tests drift.

## See also {#see-also}

- [Testing package reference](./testing-package.md) — `@omnitron-dev/testing` API
- [Titan / Testing](../titan/testing/overview.md) — framework-level guide
- [Titan / Testing / Modules](../titan/testing/modules.md) — per-module mock recipes
- [Netron React testing](../frontend/netron/testing.md) — `TestNetronProvider`
