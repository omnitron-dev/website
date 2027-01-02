---
sidebar_position: 6
id: "es/tutorial/tests"
slug: "/es/docs/tutorial/tests"
title: "5. Pruebas"
description: "Cobertura unitaria / de módulos / de integración / E2E para el stack que construiste."
locale: "es"
canonicalId: "tutorial/tests"
canonicalSha256: "e7324634906da57d"
---

# Paso 5 — Pruebas {#step-5-tests}

Al finalizar: la aplicación contará con pruebas en todos los niveles de la
[pirámide de pruebas](../testing/index.md).

## Añadir Vitest {#add-vitest}

```bash
# In each app:
cd apps/api
pnpm add -D --save-exact vitest @omnitron-dev/testing@0.4.48 @omnitron-dev/netron-browser@0.4.48

cd ../web
pnpm add -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
cd ../..
```

## Compilar los decoradores del backend {#compile-backend-decorators}

La inyección por constructor de Titan necesita los metadatos de decoradores emitidos. Ejecuta las
pruebas del backend sobre la salida compilada de TypeScript en lugar de depender de la
transformación de TypeScript predeterminada de Vitest.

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

Configura el script de pruebas de la API como
`"test": "tsc6 -p tsconfig.test.json && vitest run"` y añade `.test-build/`
a `.gitignore`. Establece `DATABASE_URL` con una base de datos desechable antes de ejecutar
las pruebas de repositorio o de integración; las siguientes pruebas no revierten sus escrituras.

## Prueba de integración de repositorio (api) {#repository-integration-test-api}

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

`TestApplication` no tiene un modo de transacción propio: el aislamiento
es responsabilidad del repositorio. `@omnitron-dev/titan-database`
ofrece `runInTransaction` (y `runWithTransaction`), así que envuelve el cuerpo y
deja que haga rollback, o apunta la prueba a un esquema que elimines después —
`app.addCleanup(fn)` ejecuta la limpieza en `close()`.

## Prueba de servicio con mocks {#service-test-with-mocks}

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

Prueba pura de inyección de dependencias — sin base de datos real ni Application real.

## Prueba de integración (API real a través de la red) {#integration-test-real-api-over-the-wire}

Este ejemplo ejercita el servicio público del paso 2. Después de añadir la
autenticación en el paso 3, inicia sesión con una cuenta de prueba preestablecida y adjunta
su token antes de realizar llamadas protegidas. Usa una base de datos de pruebas desechable.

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

Formato de red real, serialización real e ida y vuelta de errores real.
Detecta una clase de errores que las pruebas unitarias pasan por alto.

## Prueba de componente frontend {#frontend-component-test}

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

Configuración de Vitest para la aplicación web:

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

## Prueba E2E (Playwright) {#e2e-test-playwright}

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

Ejecuta:

```bash
pnpm exec playwright test
```

## Prueba multi-runtime (una utilidad) {#cross-runtime-test-a-utility}

Si publicas una utilidad consumida por usuarios de Bun / Deno:

`packages/api-contracts/test/cross.test.ts`:

```typescript
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('User type is structural', () => {
  const u = { id: '1', email: 'a@b.c', name: 'A', roles: ['user'] };
  t.expect(u.email).toBe('a@b.c');
});
```

Se ejecuta en Node + Bun + Deno mediante el adaptador (habilita `globals: true` en la
configuración de Vitest del paquete al ejecutar `loadRuntimeAdapter()` con Vitest).

## Flujo de trabajo de CI {#ci-workflow}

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

## Qué hemos cubierto {#what-we-covered}

| Capa | Qué | Velocidad |
| ---- | --- | --------- |
| Unitaria | `UsersService.findById` con repositorio simulado | ms |
| Repositorio | `UserRepo` con una base de datos desechable | decenas de ms |
| Integración | Aplicación completa + cliente Netron | cientos de ms |
| Componente | `<UsersPage>` con servicios simulados | decenas de ms |
| E2E | Navegador real → API real | segundos |

Ejecuta la suite:

```bash
pnpm test                  # all packages
pnpm -F api test           # just api
pnpm -F web exec playwright test    # E2E
```

## Hacer commit {#commit}

```bash
git add .
git commit -m "step 5: tests across the pyramid"
```

## Solución de problemas {#troubleshooting}

| Síntoma | Solución |
| ------- | -------- |
| `cannot find module '@my-platform/api-contracts'` en las pruebas | Comprueba que se haya ejecutado `pnpm install` después de añadir la dependencia del espacio de trabajo |
| Vitest se queda colgado | Espera la desconexión del cliente y el cierre de la aplicación; libera cualquier conexión a la base de datos creada por la prueba |
| Playwright no logra iniciar los servidores | Comprueba que `webServer.url` coincida con la realidad |
| Advertencias de `act()` en pruebas de React | Usa `findBy*` (asíncrono) en lugar de `getBy*` (síncrono) |
