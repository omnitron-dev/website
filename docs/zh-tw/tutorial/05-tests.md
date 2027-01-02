---
sidebar_position: 6
id: "zh-tw/tutorial/tests"
slug: "/zh-tw/docs/tutorial/tests"
title: "5. 測試"
description: "為你建置的技術堆疊提供單元 / 模組 / 整合 / E2E 測試涵蓋。"
locale: "zh-tw"
canonicalId: "tutorial/tests"
canonicalSha256: "a2b615f51ad6eae2"
---

# 步驟 5 — 測試 {#step-5-tests}

完成本步驟後：應用程式將具備[測試金字塔](../testing/index.md)每個層級的測試。

## 新增 Vitest {#add-vitest}

```bash
# In each app:
cd apps/api
pnpm add -D --save-exact vitest @omnitron-dev/testing@0.4.51 @omnitron-dev/netron-browser@0.4.51

cd ../web
pnpm add -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
cd ../..
```

## 編譯後端裝飾器 {#compile-backend-decorators}

Titan 的建構子注入需要產生的裝飾器中繼資料。請針對 TypeScript 編譯後的輸出執行後端測試，而不要依賴 Vitest 預設的 TypeScript 轉換。

`apps/api/tsconfig.test.json`：

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": { "rootDir": ".", "outDir": ".test-build" },
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```

`apps/api/vitest.config.ts`：

```typescript
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { include: ['.test-build/**/*.test.js'] },
});
```

將 API 的 test 指令碼設為
`"test": "tsc6 -p tsconfig.test.json && vitest run"`，並將 `.test-build/`
加入 `.gitignore`。在執行 repository 或整合測試之前，請將 `DATABASE_URL`
設為可拋棄式資料庫；下方的測試不會回滾（roll back）其寫入操作。

## Repository 整合測試（api） {#repository-integration-test-api}

`apps/api/src/users/user.repo.test.ts`：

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

`TestApplication` 本身沒有交易模式：隔離是 repository 自己的職責。
`@omnitron-dev/titan-database` 提供了 `runInTransaction`（以及 `runWithTransaction`），
因此你可以將測試主體包裝起來並讓它自動回滾，或是將測試指向事後會卸除（drop）的結構描述（schema）——
`app.addCleanup(fn)` 會在 `close()` 中執行清理作業。

## 使用模擬物件的 Service 測試 {#service-test-with-mocks}

`apps/api/src/users/users.service.test.ts`：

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

純 DI 測試 —— 不需要真實資料庫，也不需要真實的 Application。

## 整合測試（透過網路連線的真實 api） {#integration-test-real-api-over-the-wire}

此範例會測試步驟 2 中的公開服務。在步驟 3 加入驗證機制後，
請先使用植入的測試帳號登入並附加其權杖（token），再發送受保護的呼叫。
請使用可拋棄式測試資料庫。

`apps/api/test/users.integration.test.ts`：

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

真實的傳輸格式、真實的序列化、真實的錯誤往返傳遞。
能夠捕捉到單元測試容易遺漏的一類錯誤。

## 前端元件測試 {#frontend-component-test}

`apps/web/src/UsersPage.test.tsx`：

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

Web 應用程式的 Vitest 設定：

`apps/web/vitest.config.ts`：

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

## E2E 測試（Playwright） {#e2e-test-playwright}

```bash
cd apps/web
pnpm add -D @playwright/test
npx playwright install --with-deps chromium
```

`apps/web/playwright.config.ts`：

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

`apps/web/e2e/sign-in.spec.ts`：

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

執行：

```bash
pnpm exec playwright test
```

## 跨執行時期測試（公用程式） {#cross-runtime-test-a-utility}

如果你發布了供 Bun / Deno 使用者使用的公用程式：

`packages/api-contracts/test/cross.test.ts`：

```typescript
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('User type is structural', () => {
  const u = { id: '1', email: 'a@b.c', name: 'A', roles: ['user'] };
  t.expect(u.email).toBe('a@b.c');
});
```

透過轉接器在 Node + Bun + Deno 上執行（在 Vitest 下執行 `loadRuntimeAdapter()` 時，請於該套件的 Vitest 設定中啟用 `globals: true`）。

## CI 工作流程 {#ci-workflow}

`.github/workflows/test.yml`：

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

## 我們涵蓋的內容 {#what-we-covered}

| 層級 | 內容 | 速度 |
| ----- | ---- | ----- |
| 單元（Unit） | 搭配模擬 repo 的 `UsersService.findById` | 毫秒級（ms） |
| Repository | 搭配可拋棄式資料庫的 `UserRepo` | 數十毫秒 |
| 整合（Integration） | 完整應用程式 + Netron 用戶端 | 數百毫秒 |
| 元件（Component） | 搭配模擬服務的 `<UsersPage>` | 數十毫秒 |
| E2E | 真實瀏覽器 → 真實 api | 秒級 |

執行測試套件：

```bash
pnpm test                  # all packages
pnpm -F api test           # just api
pnpm -F web exec playwright test    # E2E
```

## 提交變更 {#commit}

```bash
git add .
git commit -m "step 5: tests across the pyramid"
```

## 疑難排解 {#troubleshooting}

| 症狀 | 解決方法 |
| ------- | --- |
| 測試中出現 `cannot find module '@my-platform/api-contracts'` | 確認在新增工作區相依套件後已執行 `pnpm install` |
| Vitest 停滯無回應 | 等待用戶端斷線與應用程式關閉；釋放測試所建立的任何資料庫連線 |
| Playwright 無法啟動伺服器 | 檢查 `webServer.url` 是否與實際情況相符 |
| React 測試中出現 `act()` 警告 | 改用 `findBy*`（非同步）取代 `getBy*`（同步） |
