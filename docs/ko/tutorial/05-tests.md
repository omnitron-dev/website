---
sidebar_position: 6
id: "ko/tutorial/tests"
slug: "/ko/docs/tutorial/tests"
title: "5. 테스트"
description: "구축한 스택에 대한 단위 / 모듈 / 통합 / E2E 테스트 커버리지."
locale: "ko"
canonicalId: "tutorial/tests"
canonicalSha256: "40a878636a693ab4"
---

# 5단계 — 테스트 {#step-5-tests}

이 단계를 완료하면 애플리케이션은 [테스트 피라미드](../testing/index.md)의 모든 수준에서 테스트를 갖추게 됩니다.

## Vitest 추가 {#add-vitest}

```bash
# In each app:
cd apps/api
pnpm add -D --save-exact vitest @omnitron-dev/testing@0.4.47 @omnitron-dev/netron-browser@0.4.47

cd ../web
pnpm add -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
cd ../..
```

## 백엔드 데코레이터 컴파일 {#compile-backend-decorators}

Titan의 생성자 주입(constructor injection)에는 방출(emit)된 데코레이터 메타데이터가 필요합니다. Vitest의 기본 TypeScript 변환에 의존하지 말고 TypeScript로 컴파일된 출력물을 대상으로 백엔드 테스트를 실행하세요.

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

API의 테스트 스크립트를 `"test": "tsc6 -p tsconfig.test.json && vitest run"`으로 설정하고 `.gitignore`에 `.test-build/`를 추가합니다. 리포지토리 또는 통합 테스트를 실행하기 전에 `DATABASE_URL`을 일회용(disposable) 데이터베이스로 설정하세요. 아래 테스트들은 쓰기 작업을 롤백하지 않습니다.

## 리포지토리 통합 테스트 (api) {#repository-integration-test-api}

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

`TestApplication`에는 자체 트랜잭션 모드가 없으므로 격리는 리포지토리에서 처리해야 합니다. `@omnitron-dev/titan-database`는 `withTransaction`을 제공하므로 테스트 본문을 감싸 롤백되도록 하거나, 테스트 후 삭제할 스키마를 지정하세요. `app.addCleanup(fn)`은 `close()` 시점에 정리(teardown) 작업을 실행합니다.

## 목(Mock)을 사용한 서비스 테스트 {#service-test-with-mocks}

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

순수 DI 테스트로, 실제 DB나 실제 Application 없이 실행됩니다.

## 통합 테스트 (네트워크를 통한 실제 API 호출) {#integration-test-real-api-over-the-wire}

이 예제는 2단계에서 만든 공개 서비스를 테스트합니다. 3단계에서 인증을 추가한 후에는 보호된 호출을 수행하기 전에 시드된 테스트 계정으로 로그인하고 해당 토큰을 첨부하세요. 일회용 테스트 데이터베이스를 사용하세요.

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

실제 전송 포맷, 실제 직렬화, 실제 에러 왕복(round-trip)을 검증합니다. 단위 테스트에서 놓치기 쉬운 버그들을 잡아냅니다.

## 프론트엔드 컴포넌트 테스트 {#frontend-component-test}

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

웹 앱용 Vitest 설정:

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

## E2E 테스트 (Playwright) {#e2e-test-playwright}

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

실행:

```bash
pnpm exec playwright test
```

## 크로스 런타임 테스트 (유틸리티) {#cross-runtime-test-a-utility}

Bun / Deno 사용자가 소비하는 유틸리티를 배포하는 경우:

`packages/api-contracts/test/cross.test.ts`:

```typescript
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('User type is structural', () => {
  const u = { id: '1', email: 'a@b.c', name: 'A', roles: ['user'] };
  t.expect(u.email).toBe('a@b.c');
});
```

어댑터를 통해 Node + Bun + Deno에서 실행됩니다(Vitest에서 `loadRuntimeAdapter()`를 실행할 때는 해당 패키지의 Vitest 설정에서 `globals: true`를 활성화하세요).

## CI 워크플로우 {#ci-workflow}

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

## 다룬 내용 {#what-we-covered}

| 계층 | 내용 | 속도 |
| ----- | ---- | ----- |
| 단위 | 목(mock) 리포지토리를 사용한 `UsersService.findById` | ms |
| 리포지토리 | 일회용 데이터베이스를 사용한 `UserRepo` | 수십 ms |
| 통합 | 전체 앱 + Netron 클라이언트 | 수백 ms |
| 컴포넌트 | 목(mock) 서비스를 사용한 `<UsersPage>` | 수십 ms |
| E2E | 실제 브라우저 → 실제 api | 초 단위 |

테스트 스위트 실행:

```bash
pnpm test                  # all packages
pnpm -F api test           # just api
pnpm -F web exec playwright test    # E2E
```

## 커밋 {#commit}

```bash
git add .
git commit -m "step 5: tests across the pyramid"
```

## 문제 해결 {#troubleshooting}

| 증상 | 해결 방법 |
| ------- | --- |
| 테스트에서 `cannot find module '@my-platform/api-contracts'` 발생 | 워크스페이스 의존성을 추가한 뒤 `pnpm install`을 실행했는지 확인하세요 |
| Vitest가 멈춤(hang) | 클라이언트 연결 해제와 애플리케이션 종료를 `await`하고, 테스트에서 생성한 모든 데이터베이스 연결을 해제하세요 |
| Playwright가 서버를 시작하지 못함 | `webServer.url`이 실제 주소와 일치하는지 확인하세요 |
| React 테스트에서 `act()` 경고 발생 | `getBy*`(동기) 대신 `findBy*`(비동기)를 사용하세요 |
