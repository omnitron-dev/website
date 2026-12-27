---
sidebar_position: 6
id: "zh/tutorial/tests"
slug: "/zh/docs/tutorial/tests"
title: "5. 测试"
description: "为你构建的技术栈提供单元测试 / 模块测试 / 集成测试 / 端到端（E2E）测试覆盖。"
locale: "zh"
canonicalId: "tutorial/tests"
canonicalSha256: "37be7f55b78409a3"
---

# 第 5 步 — 测试 {#step-5-tests}

完成本节后，应用将在[测试金字塔](../testing/index.md)的各个层级都具备测试覆盖。

## 添加 Vitest {#add-vitest}

```bash
# In each app:
cd apps/api
pnpm add -D --save-exact vitest @omnitron-dev/testing@0.4.41 @omnitron-dev/netron-browser@0.4.41

cd ../web
pnpm add -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
cd ../..
```

## 编译后端装饰器 {#compile-backend-decorators}

Titan 的构造函数注入依赖编译输出的装饰器元数据。请基于 TypeScript 编译后的输出运行后端测试，而不要依赖 Vitest 默认的 TypeScript 转译。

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

将 API 的测试脚本设置为 `"test": "tsc6 -p tsconfig.test.json && vitest run"`，并将 `.test-build/` 添加到 `.gitignore`。运行仓储测试或集成测试前，请将 `DATABASE_URL` 指向一个可随时销毁的测试数据库；下文中的测试不会回滚其写入操作。

## 仓储集成测试（api） {#repository-integration-test-api}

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
    // `create` bootstraps the module graph with logging off and graceful
    // shutdown disabled — test defaults you would otherwise set by hand.
    app = await TestApplication.create(AppModule);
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

`TestApplication` 本身不提供事务模式：测试隔离由仓储层自行负责。`@omnitron-dev/titan-database` 提供了 `withTransaction`，你可以用它包裹测试主体并在之后自动回滚，或者将测试指向一个事后删除的 schema——`app.addCleanup(fn)` 会在 `close()` 时执行清理逻辑。

## 使用 Mock 的服务测试 {#service-test-with-mocks}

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
      code: 'NOT_FOUND',
    });
  });
});
```

纯依赖注入（DI）测试——不依赖真实数据库，也不启动真实应用实例。

## 集成测试（真实网络调用 API） {#integration-test-real-api-over-the-wire}

此示例测试第 2 步中的公开服务。在第 3 步添加身份认证后，请先使用预先初始化的测试账号登录并附带其令牌，然后再发起受保护接口调用。测试时请使用可随时销毁的测试数据库。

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
    app = await Application.create(AppModule, { disableGracefulShutdown: true });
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
      .rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
```

真实的线缆传输格式、真实的序列化与反序列化、真实的错误往返传递——能够捕获单元测试容易遗漏的一类问题。

## 前端组件测试 {#frontend-component-test}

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

Web 应用的 Vitest 配置：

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

## E2E 测试（Playwright） {#e2e-test-playwright}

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

运行测试：

```bash
pnpm exec playwright test
```

## 跨运行时测试（工具库） {#cross-runtime-test-a-utility}

如果你发布了一个供 Bun / Deno 用户使用的工具库：

`packages/api-contracts/test/cross.test.ts`：

```typescript
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('User type is structural', () => {
  const u = { id: '1', email: 'a@b.c', name: 'A', roles: ['user'] };
  t.expect(u.email).toBe('a@b.c');
});
```

通过适配器即可在 Node、Bun 和 Deno 上运行。

## CI 工作流 {#ci-workflow}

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

## 本节覆盖内容 {#what-we-covered}

| 层级 | 测试对象 | 速度 |
| ---- | -------- | ---- |
| 单元测试 | Mock 仓储后的 `UsersService.findById` | 毫秒级 |
| 仓储测试 | 使用可销毁数据库的 `UserRepo` | 数十毫秒 |
| 集成测试 | 完整应用 + Netron 客户端 | 数百毫秒 |
| 组件测试 | Mock 服务后的 `<UsersPage>` | 数十毫秒 |
| E2E 测试 | 真实浏览器 → 真实 API | 秒级 |

运行完整测试套件：

```bash
pnpm test                  # all packages
pnpm -F api test           # just api
pnpm -F web exec playwright test    # E2E
```

## 提交更改 {#commit}

```bash
git add .
git commit -m "step 5: tests across the pyramid"
```

## 故障排查 {#troubleshooting}

| 现象 | 解决方法 |
| ---- | -------- |
| 测试中出现 `cannot find module '@my-platform/api-contracts'` | 检查添加工作区依赖后是否已执行 `pnpm install` |
| Vitest 挂起不退出 | 确保 `await` 客户端断开连接和应用关闭；释放测试创建的任何数据库连接 |
| Playwright 启动服务器失败 | 检查 `webServer.url` 是否与实际服务地址一致 |
| React 测试中出现 `act()` 警告 | 使用异步的 `findBy*` 代替同步的 `getBy*` |
