---
sidebar_position: 6
id: "fr/tutorial/tests"
slug: "/fr/docs/tutorial/tests"
title: "5. Les tests"
description: "Couverture unitaire, par module, d’intégration et E2E pour la stack que vous avez construite."
locale: "fr"
canonicalId: "tutorial/tests"
canonicalSha256: "40a878636a693ab4"
---

# Étape 5 — Les tests {#step-5-tests}

À la fin de cette étape : l’application dispose de tests à chaque niveau de la
[pyramide des tests](../testing/index.md).

## Ajouter Vitest {#add-vitest}

```bash
# In each app:
cd apps/api
pnpm add -D --save-exact vitest @omnitron-dev/testing@0.4.47 @omnitron-dev/netron-browser@0.4.47

cd ../web
pnpm add -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
cd ../..
```

## Compiler les décorateurs du backend {#compile-backend-decorators}

L’injection par constructeur de Titan nécessite l’émission des métadonnées de décorateurs.
Exécutez les tests backend sur la sortie compilée par TypeScript plutôt que de vous
appuyer sur la transformation TypeScript par défaut de Vitest.

`apps/api/tsconfig.test.json` :

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": { "rootDir": ".", "outDir": ".test-build" },
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```

`apps/api/vitest.config.ts` :

```typescript
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { include: ['.test-build/**/*.test.js'] },
});
```

Définissez le script de test de l’API sur
`"test": "tsc6 -p tsconfig.test.json && vitest run"` et ajoutez `.test-build/`
à `.gitignore`. Définissez `DATABASE_URL` vers une base de données jetable avant
d’exécuter les tests de repository ou d’intégration ; les tests ci-dessous n’annulent
pas leurs écritures.

## Test d’intégration de repository (api) {#repository-integration-test-api}

`apps/api/src/users/user.repo.test.ts` :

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

`TestApplication` ne dispose pas de mode transactionnel propre : l’isolation
relève de la responsabilité du repository. `@omnitron-dev/titan-database`
met à votre disposition `withTransaction` : enveloppez donc le corps du test
et laissez-le effectuer un rollback, ou pointez le test vers un schéma que vous
supprimerez ensuite — `app.addCleanup(fn)` exécute le nettoyage dans `close()`.

## Test de service avec mocks {#service-test-with-mocks}

`apps/api/src/users/users.service.test.ts` :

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

Test d’injection de dépendances pur — aucune vraie base de données, aucune vraie Application.

## Test d’intégration (véritable API sur le réseau) {#integration-test-real-api-over-the-wire}

Cet exemple sollicite le service public de l’étape 2. Après avoir ajouté
l’authentification à l’étape 3, connectez-vous avec un compte de test prérempli
et joignez son jeton avant d’effectuer des appels protégés. Utilisez une base de
données de test jetable.

`apps/api/test/users.integration.test.ts` :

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

Format réseau réel, sérialisation réelle, aller-retour d’erreurs réel.
Permet de détecter toute une catégorie de bugs que les tests unitaires laissent passer.

## Test de composant frontend {#frontend-component-test}

`apps/web/src/UsersPage.test.tsx` :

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

Configuration Vitest pour l’application web :

`apps/web/vitest.config.ts` :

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

## Test E2E (Playwright) {#e2e-test-playwright}

```bash
cd apps/web
pnpm add -D @playwright/test
npx playwright install --with-deps chromium
```

`apps/web/playwright.config.ts` :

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

`apps/web/e2e/sign-in.spec.ts` :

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

Exécutez :

```bash
pnpm exec playwright test
```

## Test multi-runtime (un utilitaire) {#cross-runtime-test-a-utility}

Si vous publiez un utilitaire consommé par des utilisateurs de Bun / Deno :

`packages/api-contracts/test/cross.test.ts` :

```typescript
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('User type is structural', () => {
  const u = { id: '1', email: 'a@b.c', name: 'A', roles: ['user'] };
  t.expect(u.email).toBe('a@b.c');
});
```

S’exécute sur Node + Bun + Deno via l’adaptateur (activez `globals: true` dans la
configuration Vitest du package lorsque vous exécutez `loadRuntimeAdapter()` sous Vitest).

## Workflow CI {#ci-workflow}

`.github/workflows/test.yml` :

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

## Ce que nous avons couvert {#what-we-covered}

| Couche | Contenu | Vitesse |
| ------ | ------- | ------- |
| Unitaire | `UsersService.findById` avec repo mocké | ms |
| Repository | `UserRepo` avec une base de données jetable | dizaines de ms |
| Intégration | Application complète + client Netron | centaines de ms |
| Composant | `<UsersPage>` avec services mockés | dizaines de ms |
| E2E | Vrai navigateur → véritable API | secondes |

Exécutez la suite de tests :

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

## Dépannage {#troubleshooting}

| Symptôme | Solution |
| -------- | -------- |
| `cannot find module '@my-platform/api-contracts'` dans les tests | Vérifiez que `pnpm install` a bien été exécuté après l’ajout de la dépendance du workspace |
| Vitest reste bloqué | Attendez la déconnexion du client et la fermeture de l’application avec `await` ; libérez toute connexion à la base de données créée par le test |
| Playwright ne parvient pas à démarrer les serveurs | Vérifiez que `webServer.url` correspond bien à la réalité |
| Avertissements `act()` dans les tests React | Utilisez `findBy*` (asynchrone) au lieu de `getBy*` (synchrone) |
