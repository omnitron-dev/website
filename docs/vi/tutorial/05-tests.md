---
sidebar_position: 6
id: "vi/tutorial/tests"
slug: "/vi/docs/tutorial/tests"
title: "5. Kiểm thử"
description: "Độ phủ kiểm thử đơn vị / mô-đun / tích hợp / E2E cho stack bạn đã xây dựng."
locale: "vi"
canonicalId: "tutorial/tests"
canonicalSha256: "e7324634906da57d"
---

# Bước 5 — Kiểm thử {#step-5-tests}

Khi kết thúc bước này: ứng dụng sẽ có các bài kiểm thử ở mọi tầng của
[kim tự tháp kiểm thử](../testing/index.md).

## Thêm Vitest {#add-vitest}

```bash
# In each app:
cd apps/api
pnpm add -D --save-exact vitest @omnitron-dev/testing@0.4.48 @omnitron-dev/netron-browser@0.4.48

cd ../web
pnpm add -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
cd ../..
```

## Biên dịch các decorator ở backend {#compile-backend-decorators}

Cơ chế constructor injection của Titan cần metadata của decorator được xuất ra khi biên dịch. Hãy chạy
các bài kiểm thử backend trên đầu ra đã biên dịch của TypeScript thay vì dựa vào
trình biến đổi TypeScript mặc định của Vitest.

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

Đặt script kiểm thử của API thành
`"test": "tsc6 -p tsconfig.test.json && vitest run"` và thêm `.test-build/`
vào `.gitignore`. Đặt `DATABASE_URL` trỏ tới một cơ sở dữ liệu dùng một lần trước khi chạy
các bài kiểm thử repository hoặc tích hợp; các bài kiểm thử dưới đây không rollback các thao tác ghi của chúng.

## Kiểm thử tích hợp repository (api) {#repository-integration-test-api}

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

`TestApplication` không có chế độ transaction riêng: việc cô lập dữ liệu
là trách nhiệm của repository. `@omnitron-dev/titan-database`
cung cấp `runInTransaction` (và `runWithTransaction`), vì vậy hãy bọc phần thân bài kiểm thử để
nó tự rollback, hoặc trỏ bài kiểm thử tới một schema mà bạn sẽ xóa sau đó —
`app.addCleanup(fn)` sẽ chạy tác vụ dọn dẹp trong `close()`.

## Kiểm thử service với mock {#service-test-with-mocks}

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

Kiểm thử DI thuần túy — không cần DB thật, không cần Application thật.

## Kiểm thử tích hợp (api thật qua mạng) {#integration-test-real-api-over-the-wire}

Ví dụ này kiểm tra public service từ bước 2. Sau khi thêm
xác thực ở bước 3, hãy đăng nhập bằng một tài khoản kiểm thử đã được seed sẵn và đính kèm
token của tài khoản đó trước khi thực hiện các lời gọi được bảo vệ. Hãy sử dụng một cơ sở dữ liệu kiểm thử dùng một lần.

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

Định dạng truyền tải thật, tuần tự hóa (serialisation) thật, luồng trả lỗi khứ hồi thật.
Giúp bắt được một nhóm lỗi mà kiểm thử đơn vị thường bỏ sót.

## Kiểm thử component frontend {#frontend-component-test}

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

Cấu hình Vitest cho ứng dụng web:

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

## Kiểm thử E2E (Playwright) {#e2e-test-playwright}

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

Chạy:

```bash
pnpm exec playwright test
```

## Kiểm thử đa runtime (một tiện ích) {#cross-runtime-test-a-utility}

Nếu bạn xuất bản một tiện ích được dùng bởi người dùng Bun / Deno:

`packages/api-contracts/test/cross.test.ts`:

```typescript
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('User type is structural', () => {
  const u = { id: '1', email: 'a@b.c', name: 'A', roles: ['user'] };
  t.expect(u.email).toBe('a@b.c');
});
```

Chạy trên Node + Bun + Deno thông qua adapter (hãy bật `globals: true` trong
cấu hình Vitest của package khi chạy `loadRuntimeAdapter()` dưới Vitest).

## Quy trình CI {#ci-workflow}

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

## Những gì đã thực hiện {#what-we-covered}

| Tầng | Nội dung | Tốc độ |
| ----- | ---- | ----- |
| Đơn vị (Unit) | `UsersService.findById` với repo được mock | ms |
| Repository | `UserRepo` với cơ sở dữ liệu dùng một lần | hàng chục ms |
| Tích hợp | Toàn bộ ứng dụng + Netron client | hàng trăm ms |
| Component | `<UsersPage>` với các service được mock | hàng chục ms |
| E2E | Trình duyệt thật → api thật | vài giây |

Chạy bộ kiểm thử:

```bash
pnpm test                  # all packages
pnpm -F api test           # just api
pnpm -F web exec playwright test    # E2E
```

## Commit thay đổi {#commit}

```bash
git add .
git commit -m "step 5: tests across the pyramid"
```

## Khắc phục sự cố {#troubleshooting}

| Triệu chứng | Cách khắc phục |
| ------- | --- |
| `cannot find module '@my-platform/api-contracts'` trong bài kiểm thử | Kiểm tra xem `pnpm install` đã được chạy sau khi thêm workspace dependency hay chưa |
| Vitest bị treo | Đợi (`await`) ngắt kết nối client và đóng ứng dụng; giải phóng mọi kết nối cơ sở dữ liệu do bài kiểm thử tạo ra |
| Playwright không khởi động được server | Kiểm tra xem `webServer.url` có khớp với thực tế hay không |
| Cảnh báo `act()` trong các bài kiểm thử React | Dùng `findBy*` (bất đồng bộ) thay cho `getBy*` (đồng bộ) |
