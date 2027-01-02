---
sidebar_position: 6
id: "ru/tutorial/tests"
slug: "/ru/docs/tutorial/tests"
title: "5. Тесты"
description: "Покрытие созданного вами стека модульными, интеграционными и E2E-тестами."
locale: "ru"
canonicalId: "tutorial/tests"
canonicalSha256: "a2b615f51ad6eae2"
---

# Шаг 5 — Тесты {#step-5-tests}

К концу этого шага у приложения будут тесты на каждом уровне
[пирамиды тестирования](../testing/index.md).

## Добавление Vitest {#add-vitest}

```bash
# In each app:
cd apps/api
pnpm add -D --save-exact vitest @omnitron-dev/testing@0.4.51 @omnitron-dev/netron-browser@0.4.51

cd ../web
pnpm add -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
cd ../..
```

## Компиляция декораторов бэкенда {#compile-backend-decorators}

Внедрению зависимостей через конструктор в Titan требуются сгенерированные метаданные декораторов. Запускайте
тесты бэкенда на скомпилированном выводе TypeScript, а не через
встроенное преобразование TypeScript в Vitest.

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

Установите для API тестовый скрипт
`"test": "tsc6 -p tsconfig.test.json && vitest run"` и добавьте `.test-build/`
в `.gitignore`. Перед запуском тестов репозитория или интеграционных тестов укажите в `DATABASE_URL` временную базу данных: приведённые ниже тесты не откатывают свои записи.

## Интеграционный тест репозитория (api) {#repository-integration-test-api}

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

У `TestApplication` нет собственного режима транзакций: изоляция —
задача репозитория. Пакет `@omnitron-dev/titan-database`
предоставляет `runInTransaction` (и `runWithTransaction`), поэтому оберните тело теста и
позвольте транзакции откатиться либо направьте тест на временную схему, которую затем удалите —
`app.addCleanup(fn)` выполняет очистку при вызове `close()`.

## Тест сервиса с моками {#service-test-with-mocks}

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

Чистый DI-тест — без реальной БД и без реального экземпляра Application.

## Интеграционный тест (реальный API по сети) {#integration-test-real-api-over-the-wire}

Этот пример проверяет публичный сервис из шага 2. После добавления
аутентификации на шаге 3 выполните вход под предварительно созданной тестовой учётной записью и прикрепите
её токен перед выполнением защищённых вызовов. Используйте временную тестовую базу данных.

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

Реальный сетевой формат, реальная сериализация, реальная передача ошибок в обе стороны.
Позволяет отлавливать целый класс ошибок, который пропускают модульные тесты.

## Тест фронтенд-компонента {#frontend-component-test}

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

Конфигурация Vitest для веб-приложения:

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

## E2E-тест (Playwright) {#e2e-test-playwright}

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

Запуск:

```bash
pnpm exec playwright test
```

## Кросс-рантайм тест (утилита) {#cross-runtime-test-a-utility}

Если вы публикуете утилиту, которой пользуются в средах Bun и Deno:

`packages/api-contracts/test/cross.test.ts`:

```typescript
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('User type is structural', () => {
  const u = { id: '1', email: 'a@b.c', name: 'A', roles: ['user'] };
  t.expect(u.email).toBe('a@b.c');
});
```

Выполняется в Node + Bun + Deno через адаптер (включите `globals: true` в
конфигурации Vitest этого пакета при запуске `loadRuntimeAdapter()` под Vitest).

## Конвейер CI {#ci-workflow}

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

## Что мы покрыли тестами {#what-we-covered}

| Уровень | Что проверяется | Скорость |
| ------- | --------------- | -------- |
| Модульный | `UsersService.findById` с мок-репозиторием | мс |
| Репозиторий | `UserRepo` с временной базой данных | десятки мс |
| Интеграционный | Полное приложение + клиент Netron | сотни мс |
| Компонентный | `<UsersPage>` с мок-сервисами | десятки мс |
| E2E | Реальный браузер → реальный api | секунды |

Запустите набор тестов:

```bash
pnpm test                  # all packages
pnpm -F api test           # just api
pnpm -F web exec playwright test    # E2E
```

## Фиксация изменений {#commit}

```bash
git add .
git commit -m "step 5: tests across the pyramid"
```

## Устранение неполадок {#troubleshooting}

| Симптом | Решение |
| ------- | ------- |
| `cannot find module '@my-platform/api-contracts'` в тестах | Проверьте, что после добавления workspace-зависимости была выполнена команда `pnpm install` |
| Vitest зависает | Дождитесь отключения клиента и закрытия приложения; освободите все подключения к базе данных, созданные тестом |
| Playwright не может запустить серверы | Проверьте, что `webServer.url` соответствует реальному адресу |
| Предупреждения `act()` в тестах React | Используйте `findBy*` (асинхронный) вместо `getBy*` (синхронного) |
