---
sidebar_position: 6
id: "de/tutorial/tests"
slug: "/de/docs/tutorial/tests"
title: "5. Testen"
description: "Unit-, Modul-, Integrations- und E2E-Testabdeckung für Ihren erstellten Stack."
locale: "de"
canonicalId: "tutorial/tests"
canonicalSha256: "a2b615f51ad6eae2"
---

# Schritt 5 — Tests {#step-5-tests}

Am Ende verfügt die App über Tests auf jeder Ebene der
[Testpyramide](../testing/index.md).

## Vitest hinzufügen {#add-vitest}

```bash
# In each app:
cd apps/api
pnpm add -D --save-exact vitest @omnitron-dev/testing@0.4.51 @omnitron-dev/netron-browser@0.4.51

cd ../web
pnpm add -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
cd ../..
```

## Backend-Decorators kompilieren {#compile-backend-decorators}

Die Constructor-Injection von Titan benötigt ausgegebene Decorator-Metadaten. Führen Sie die
Backend-Tests gegen die kompilierte TypeScript-Ausgabe aus, anstatt sich auf
die standardmäßige TypeScript-Transformation von Vitest zu verlassen.

`apps/api/tsconfig.test.json`:

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": { "rootDir": ".", "outDir": ".test-build" },
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```

`apps/api/vitest.config.ts`:

```typescript
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { include: ['.test-build/**/*.test.js'] },
});
```

Setzen Sie das Test-Skript der API auf
`"test": "tsc6 -p tsconfig.test.json && vitest run"` und fügen Sie `.test-build/`
zu `.gitignore` hinzu. Setzen Sie `DATABASE_URL` auf eine Wegwerf-Datenbank, bevor Sie
Repository- oder Integrationstests ausführen; die folgenden Tests machen ihre Schreibvorgänge nicht rückgängig.

## Repository-Integrationstest (api) {#repository-integration-test-api}

`apps/api/src/users/user.repo.test.ts`:

```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestApplication } from '@omnitron-dev/testing/titan';
import { AppModule }       from '../app.module.js';
import { UserRepo }        from './user.repo.js';

describe('UserRepo', () => {
  let app: TestApplication;
  let repo: UserRepo;

  beforeEach(async () => {
    // `TestApplication` disables Titan core modules by default; pass
    // `registerCoreModules: true` so `TitanDatabaseModule` can resolve
    // `LOGGER_SERVICE_TOKEN` from `LoggerModule`.
    app = await TestApplication.create(AppModule, { registerCoreModules: true });
    repo = app.get(UserRepo);
  });

  afterEach(() => app.close());

  it('creates and finds', async () => {
    const email = `test-${crypto.randomUUID()}@example.com`;
    const u = await repo.create({ email, name: 'Alice' });
    expect(u.email).toBe(email);

    const fetched = await repo.findById(u.id);
    expect(fetched).toEqual(u);
  });

  it('returns null on miss', async () => {
    const u = await repo.findById('missing');
    expect(u).toBeNull();
  });
});
```

`TestApplication` besitzt keinen eigenen Transaktionsmodus: Die Isolation
liegt in der Verantwortung des Repositorys. `@omnitron-dev/titan-database`
stellt Ihnen `runInTransaction` (und `runWithTransaction`) zur Verfügung — umschließen Sie also den Testkörper damit und
lassen Sie ihn zurückrollen, oder richten Sie den Test auf ein Schema aus, das Sie anschließend verwerfen —
`app.addCleanup(fn)` führt das Teardown in `close()` aus.

## Service-Test mit Mocks {#service-test-with-mocks}

`apps/api/src/users/users.service.test.ts`:

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container } from '@omnitron-dev/titan/nexus';
import { UsersService } from './users.service.js';
import { UserRepo, type User } from './user.repo.js';

describe('UsersService', () => {
  it('throws NOT_FOUND on miss', async () => {
    const container = new Container();
    // `register(token, provider)` — the token is the first argument, not a
    // `provide` key inside the provider. Nexus has no NestJS-style
    // `{ provide, useValue }` single-argument form.
    container.register(UserRepo, {
      useValue: { findById: vi.fn().mockResolvedValue(null) } as any,
    });
    container.register(UsersService, { useClass: UsersService });

    const service = await container.resolveAsync(UsersService);

    await expect(service.findById('missing')).rejects.toMatchObject({
      code: 404, // ErrorCode.NOT_FOUND
    });
  });
});
```

Reiner DI-Test — keine echte Datenbank, keine echte Application.

## Integrationstest (echte API über das Netzwerk) {#integration-test-real-api-over-the-wire}

Dieses Beispiel testet den öffentlichen Service aus Schritt 2. Nachdem Sie in
Schritt 3 die Authentifizierung hinzugefügt haben, melden Sie sich mit einem angelegten Testkonto an und fügen
dessen Token bei, bevor Sie geschützte Aufrufe durchführen. Verwenden Sie eine Wegwerf-Testdatenbank.

`apps/api/test/users.integration.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { createClient }    from '@omnitron-dev/netron-browser';
import { AppModule }       from '../src/app.module.js';

describe('users service end-to-end', () => {
  let app:    Application;
  let client: ReturnType<typeof createClient>;

  beforeAll(async () => {
    app = await Application.create(AppModule, {
      processHandlers: false,
      disableGracefulShutdown: true,
    });
    if (!app.netron) throw new Error('Netron is unavailable');
    app.netron.registerTransport('http', () => new HttpTransport());
    app.netron.registerTransportServer('http', {
      name: 'api',
      options: { host: '127.0.0.1', port: 0 },
    });
    await app.start();
    const server = app.netron.transportServers.get('http');
    if (!server) throw new Error('HTTP server did not start');
    const { port } = server as typeof server & { port: number };
    client = createClient({ url: `http://127.0.0.1:${port}` });
    await client.connect();
  });

  afterAll(async () => {
    await client.disconnect();
    await app.stop();
  });

  it('CRUD round-trip', async () => {
    const email = `wire-${crypto.randomUUID()}@example.com`;
    const u = await client.invoke('users@1.0.0', 'create', [{ email, name: 'I' }]);
    expect(u.email).toBe(email);

    const fetched = await client.invoke('users@1.0.0', 'findById', [u.id]);
    expect(fetched).toEqual(u);
  });

  it('rejects missing user with NOT_FOUND', async () => {
    await expect(client.invoke('users@1.0.0', 'findById', ['missing']))
      .rejects.toMatchObject({ status: 404, code: '404' });
  });
});
```

Echtes Übertragungsformat, echte Serialisierung, echter Fehler-Roundtrip.
Erfasst eine Klasse von Fehlern, die Unit-Tests übersehen.

## Frontend-Komponententest {#frontend-component-test}

`apps/web/src/UsersPage.test.tsx`:

```tsx
import { describe, it, expect } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { UsersPage } from './UsersPage.js';

describe('<UsersPage>', () => {
  it('renders user list', async () => {
    render(
      <TestNetronProvider
        testConfig={{
          mocks: [
            {
              service:  'users@1.0.0',
              method:   'list',
              response: [
                { id: '1', name: 'Alice', email: 'a@b.c' },
                { id: '2', name: 'Bob',   email: 'b@c.d' },
              ],
            },
          ],
        }}
      >
        <UsersPage />
      </TestNetronProvider>
    );

    await screen.findByText('Alice — a@b.c');
    expect(screen.getByText('Bob — b@c.d')).toBeInTheDocument();
  });
});
```

Vitest-Konfiguration für die Web-App:

`apps/web/vitest.config.ts`:

```typescript
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test:    {
    environment: 'jsdom',
    globals:     false,
  },
});
```

## E2E-Test (Playwright) {#e2e-test-playwright}

```bash
cd apps/web
pnpm add -D @playwright/test
npx playwright install --with-deps chromium
```

`apps/web/playwright.config.ts`:

```typescript
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://localhost:5173' },
  webServer: [
    {
      command: 'cd ../api && pnpm dev',
      url:     'http://localhost:3001/health',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'pnpm dev',
      url:     'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
```

`apps/web/e2e/sign-in.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';

test('signs in and sees users', async ({ page }) => {
  await page.goto('/');

  // Redirected to sign-in
  await expect(page).toHaveURL(/\/sign-in$/);

  await page.getByPlaceholder('Email').fill('admin@example.com');
  const password = process.env.TUTORIAL_PASSWORD;
  if (!password) throw new Error('Set TUTORIAL_PASSWORD for the seeded test account');
  await page.getByPlaceholder('Password').fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();

  // Lands on home
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('admin@example.com')).toBeVisible();
});
```

Ausführen:

```bash
pnpm exec playwright test
```

## Cross-Runtime-Test (ein Hilfsprogramm) {#cross-runtime-test-a-utility}

Falls Sie ein Hilfsprogramm veröffentlichen, das von Bun-/Deno-Nutzern verwendet wird:

`packages/api-contracts/test/cross.test.ts`:

```typescript
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('User type is structural', () => {
  const u = { id: '1', email: 'a@b.c', name: 'A', roles: ['user'] };
  t.expect(u.email).toBe('a@b.c');
});
```

Läuft auf Node + Bun + Deno über den Adapter (aktivieren Sie `globals: true` in der
Vitest-Konfiguration des Pakets, wenn Sie `loadRuntimeAdapter()` unter Vitest ausführen).

## CI-Workflow {#ci-workflow}

`.github/workflows/test.yml`:

```yaml
name: test

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16-alpine
        env: { POSTGRES_PASSWORD: dev, POSTGRES_DB: platform_test }
        ports: ['5432:5432']
        options: >-
          --health-cmd "pg_isready -U postgres" --health-interval 10s
          --health-timeout 5s --health-retries 5
      redis:
        image: redis:7-alpine
        ports: ['6379:6379']
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
        with: { version: '12.31.0' }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm build
      - run: psql -h localhost -U postgres -d platform_test < apps/api/migrations/001_users.sql
        env: { PGPASSWORD: dev }
      - run: psql -h localhost -U postgres -d platform_test < apps/api/migrations/002_auth.sql
        env: { PGPASSWORD: dev }
      - run: pnpm test
        env:
          DATABASE_URL: postgres://postgres:dev@localhost:5432/platform_test
          REDIS_URL:    redis://localhost:6379
          JWT_SECRET:   ${{ secrets.TEST_JWT_SECRET }}
          TUTORIAL_PASSWORD: ${{ secrets.TUTORIAL_PASSWORD }}
```

## Was wir abgedeckt haben {#what-we-covered}

| Ebene | Was | Geschwindigkeit |
| ----- | --- | --------------- |
| Unit | `UsersService.findById` mit gemocktem Repo | ms |
| Repository | `UserRepo` mit einer Wegwerf-Datenbank | zweistellige ms |
| Integration | Vollständige App + Netron-Client | dreistellige ms |
| Komponente | `<UsersPage>` mit gemockten Services | zweistellige ms |
| E2E | Echter Browser → echte API | Sekunden |

Testsuite ausführen:

```bash
pnpm test                  # all packages
pnpm -F api test           # just api
pnpm -F web exec playwright test    # E2E
```

## Commit {#commit}

```bash
git add .
git commit -m "step 5: tests across the pyramid"
```

## Fehlerbehebung {#troubleshooting}

| Symptom | Lösung |
| ------- | ------ |
| `cannot find module '@my-platform/api-contracts'` in Tests | Prüfen Sie, ob `pnpm install` nach dem Hinzufügen der Workspace-Abhängigkeit ausgeführt wurde |
| Vitest hängt | Warten Sie auf das Trennen des Clients und das Schließen der Anwendung; geben Sie alle vom Test erstellten Datenbankverbindungen frei |
| Playwright kann Server nicht starten | Prüfen Sie, ob `webServer.url` mit der tatsächlichen URL übereinstimmt |
| `act()`-Warnungen in React-Tests | Verwenden Sie `findBy*` (asynchron) statt `getBy*` (synchron) |
