---
sidebar_position: 6
id: "ja/tutorial/tests"
slug: "/ja/docs/tutorial/tests"
title: "5. テスト"
description: "構築したスタックに対するユニット / モジュール / 統合 / E2E テストのカバレッジ。"
locale: "ja"
canonicalId: "tutorial/tests"
canonicalSha256: "e7324634906da57d"
---

# ステップ 5 — テスト {#step-5-tests}

完了時点では、アプリは[テストピラミッド](../testing/index.md)のあらゆるレベルでテストを備えるようになります。

## Vitest の追加 {#add-vitest}

```bash
# In each app:
cd apps/api
pnpm add -D --save-exact vitest @omnitron-dev/testing@0.4.48 @omnitron-dev/netron-browser@0.4.48

cd ../web
pnpm add -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
cd ../..
```

## バックエンドのデコレーターをコンパイルする {#compile-backend-decorators}

Titan のコンストラクタインジェクションには、出力されたデコレーターメタデータが必要です。Vitest のデフォルトの TypeScript 変換に頼るのではなく、TypeScript のコンパイル出力に対してバックエンドのテストを実行します。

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

API のテストスクリプトを `"test": "tsc6 -p tsconfig.test.json && vitest run"` に設定し、`.gitignore` に `.test-build/` を追加します。リポジトリテストまたは統合テストを実行する前に、`DATABASE_URL` を使い捨てのデータベースに設定してください。以下のテストは書き込みをロールバックしません。

## リポジトリ統合テスト（api） {#repository-integration-test-api}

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

`TestApplication` 自体にはトランザクションモードがないため、分離はリポジトリ側の責務になります。`@omnitron-dev/titan-database` には `runInTransaction`（および `runWithTransaction`）が用意されているため、本体をラップしてロールバックさせるか、後で削除するスキーマにテストを向けてください。`app.addCleanup(fn)` は `close()` 時にティアダウンを実行します。

## モックを使ったサービステスト {#service-test-with-mocks}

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

純粋な DI テストです。実際の DB も実際の Application も不要です。

## 統合テスト（ネットワーク越しの実際の api） {#integration-test-real-api-over-the-wire}

この例では、ステップ 2 のパブリックサービスをテストします。ステップ 3 で認証を追加した後は、シードされたテストアカウントでサインインし、保護された呼び出しを行う前にそのトークンを付与してください。使い捨てのテストデータベースを使用します。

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

実際のワイヤーフォーマット、実際のシリアライゼーション、実際のエラーラウンドトリップを使用します。ユニットテストでは見逃されがちな種類のバグを検出できます。

## フロントエンドコンポーネントテスト {#frontend-component-test}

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

Web アプリ用の Vitest 設定:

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

## E2E テスト（Playwright） {#e2e-test-playwright}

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

実行:

```bash
pnpm exec playwright test
```

## クロスランタイムテスト（ユーティリティ） {#cross-runtime-test-a-utility}

Bun / Deno ユーザーが利用するユーティリティを公開する場合:

`packages/api-contracts/test/cross.test.ts`:

```typescript
import { loadRuntimeAdapter } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();

t.test('User type is structural', () => {
  const u = { id: '1', email: 'a@b.c', name: 'A', roles: ['user'] };
  t.expect(u.email).toBe('a@b.c');
});
```

アダプター経由で Node + Bun + Deno 上で実行されます（Vitest 上で `loadRuntimeAdapter()` を実行する場合は、パッケージの Vitest 設定で `globals: true` を有効にしてください）。

## CI ワークフロー {#ci-workflow}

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

## テスト範囲のまとめ {#what-we-covered}

| レイヤー | 内容 | 速度 |
| ------- | ---- | ---- |
| ユニット | モック化したリポジトリを使った `UsersService.findById` | 数ミリ秒 |
| リポジトリ | 使い捨てデータベースを使った `UserRepo` | 数十ミリ秒 |
| 統合 | フルアプリ + Netron クライアント | 数百ミリ秒 |
| コンポーネント | モック化したサービスを使った `<UsersPage>` | 数十ミリ秒 |
| E2E | 実際のブラウザ → 実際の api | 数秒 |

テストスイートを実行します:

```bash
pnpm test                  # all packages
pnpm -F api test           # just api
pnpm -F web exec playwright test    # E2E
```

## コミット {#commit}

```bash
git add .
git commit -m "step 5: tests across the pyramid"
```

## トラブルシューティング {#troubleshooting}

| 症状 | 対処法 |
| ---- | ------ |
| テストで `cannot find module '@my-platform/api-contracts'` が発生する | ワークスペースの依存関係を追加した後に `pnpm install` を実行したか確認してください |
| Vitest がハングする | クライアントの切断とアプリケーションのクローズを `await` し、テストで作成したデータベース接続をすべて解放してください |
| Playwright がサーバーの起動に失敗する | `webServer.url` が実際の URL と一致しているか確認してください |
| React のテストで `act()` の警告が出る | `getBy*`（同期）の代わりに `findBy*`（非同期）を使用してください |
