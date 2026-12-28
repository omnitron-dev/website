---
sidebar_position: 5
id: "ja/testing/react"
slug: "/ja/docs/testing/react"
title: "React テスト"
description: "Netron を呼び出す React コンポーネントのテスト — TestNetronProvider のパターン。"
locale: "ja"
canonicalId: "testing/react"
canonicalSha256: "4ed7376f317035a1"
---

# React テスト {#react-testing}

`netron-react` をベースに構築されたコンポーネントには RPC モックが必要であり、Prism コンポーネントには `<PrismProvider>` が必要です。このページでは、その両方をスケールするパターンとともに解説します。

## TestNetronProvider + マルチバックエンド {#testnetronprovider--multi-backend}

| プロバイダー | 使用場面 |
| -------- | ---- |
| **`TestNetronProvider`**（`@omnitron-dev/netron-react/test` から提供） | シングルバックエンドのテスト |
| **`MultiBackendProvider`**（`@omnitron-dev/netron-react` から提供、モッククライアントを渡す） | マルチバックエンドのテスト |

`TestNetronProvider` は `NetronReactClient` の代替（`createTestClient` 経由）を構築し、RPC 呼び出しをインターセプトして `mocks` の定義済みデータを返します。

## シングルバックエンドのモック {#single-backend-mock}

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { UserCard } from './UserCard.js';

describe('UserCard', () => {
  it('renders user email', async () => {
    render(
      <TestNetronProvider
        testConfig={{
          mocks: [
            { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
          ],
        }}
      >
        <UserCard userId="1" />
      </TestNetronProvider>
    );

    await screen.findByText('a@b.c');
  });
});
```

次の 2 つで構成されます。

- **`testConfig.mocks`** — `MockResponse` エントリ（`{ service, method, response?, error?, delay? }`）の配列です。テストクライアントの `invoke` は `service.method` に一致するものを探し、定義済みの `response` を返す（または `error` をスローする）動作をします。
- **`<TestNetronProvider testConfig={{ mocks }}>`** — テストクライアントに裏打ちされた `NetronProvider` でコンポーネントをラップします。

呼び出し引数に応じて分岐させる場合は、**`createMockService<T>(implementations)`**（非同期メソッド、インターフェースの任意のサブセット）でサービスオブジェクトを構築し、クライアントのサービスとして注入します。

## マルチバックエンドのモック {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

本番用の `<MultiBackendProvider>` を直接使用し、同じルーティングコントラクトを満たすモックのマルチバックエンドクライアントを渡します。

## Prism コンポーネントとの併用 {#with-prism-components}

Prism コンポーネントには、テーマとスナックバーホストのために `<PrismProvider>` が必要です。テスト境界で一度ラップします。

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

import { TestNetronProvider, type TestClientConfig }
  from '@omnitron-dev/netron-react/test';
import type { NetronReactClient } from '@omnitron-dev/netron-react';

function TestProviders({ children, testConfig, client }: {
  children: React.ReactNode;
  testConfig?: TestClientConfig;
  client?: NetronReactClient;
}) {
  return (
    <PrismProvider defaultSettings={{ mode: 'light' }}>
      <TestNetronProvider client={client} testConfig={testConfig}>
        {children}
      </TestNetronProvider>
    </PrismProvider>
  );
}

// In a test:
render(
  <TestProviders testConfig={{ mocks: [{ service: 'users', method: 'list', response: users }] }}>
    <UsersPage />
  </TestProviders>
);
```

ブロック（`<DataGridBlock>`、`<AuthBlock>` など）を使用するテストでは、このラッパーが必須です。

## ローディング状態とエラー状態 {#loading--error-states}

```tsx
it('shows skeleton while loading', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{ service: 'users', method: 'getUser', response: user, delay: 100 }],
      }}
    >
      <UserCard userId="1" />
    </TestNetronProvider>
  );

  expect(screen.getByTestId('skeleton')).toBeInTheDocument();
  await screen.findByText('a@b.c');
  expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
});

it('shows error on NOT_FOUND', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{
          service: 'users',
          method:  'getUser',
          error:   new TitanError({ code: ErrorCode.NOT_FOUND, message: 'not found' }),
        }],
      }}
    >
      <UserCard userId="missing" />
    </TestNetronProvider>
  );

  await screen.findByText(/not found/i);
});
```

## ミューテーションのアサーション {#mutation-assertions}

```tsx
import { createTestClient, createMockService } from '@omnitron-dev/netron-react/test';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

it('calls invite on submit', async () => {
  const user   = userEvent.setup();
  const invite = vi.fn(async () => ({ id: 'new', email: 'x@y.z' }));
  const usersMock = createMockService<UserService>({ invite });

  const client = createTestClient();
  client.service = (() => usersMock) as never;   // inject the mock service

  render(
    <TestProviders client={client}>
      <InviteForm />
    </TestProviders>
  );

  await user.type(screen.getByLabelText('Email'), 'x@y.z');
  await user.click(screen.getByRole('button', { name: 'Invite' }));

  await waitFor(() => {
    expect(invite).toHaveBeenCalledWith({ email: 'x@y.z' });
  });
});
```

`useMutation` は実行中に（`isPending` ではなく）`isLoading` を公開し、さらに `isSuccess` / `isError` / `data` も公開します。

## サブスクリプション {#subscriptions}

`useSubscription` で利用するストリーミング RPC の場合は、`createMockService` を用いてメソッドが非同期イテラブルを返すサービスを構築し、クライアントのサービスとして注入します。

```tsx
import { createTestClient, createMockService } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

it('updates on stream events', async () => {
  const orders = createMockService<OrderService>({
    watchAll: async function* () {
      yield { type: 'created', orderId: '1' };
      yield { type: 'updated', orderId: '1', status: 'paid' };
    },
  });

  const client = createTestClient();
  client.service = (() => orders) as never;

  render(
    <TestProviders client={client}>
      <OrderStream />
    </TestProviders>
  );

  await screen.findByText('1: created');
  await screen.findByText('1: paid');
});
```

ジェネレーターが各アイテムを順番に yield し、`useSubscription` を使用するコンポーネントはアイテムが到着するたびに受け取ります。

## Suspense + エラーバウンダリ {#suspense--error-boundary}

Suspense は `useQuery` の `suspense: true` オプションで有効にします（独立した `useSuspenseQuery` フックはありません）。実行中のフェッチを最も近い `<Suspense>` にスローし、エラーを最も近いエラーバウンダリにエスカレートします。

```tsx
it('catches render error via boundary', async () => {
  render(
    <TestProviders
      testConfig={{
        mocks: [{ service: 'users', method: 'getUser', error: new Error('boom') }],
      }}
    >
      <ErrorBoundary fallback={() => <div>caught</div>}>
        <Suspense fallback={<div>loading</div>}>
          {/* SuspenseUserCard calls useQuery([...], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestProviders>
  );

  await waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

Suspense とエラーバウンダリのテストにより、本番環境で必要とされる「グレースフルデグラデーション（段階的な機能縮退）」のパスを検証できます。

## キャッシュ制御 {#cache-control}

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { NetronProvider } from '@omnitron-dev/netron-react';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache via `defaults`
});

render(
  <NetronProvider client={client}>
    <App />
  </NetronProvider>
);
```

`defaults.staleTime: 0` を設定すると、マウントのたびに再フェッチが行われます。キャッシュによる予期しない挙動なしに「N 回フェッチされた」ことをアサートしたい場合に便利です。

## `@omnitron-dev/netron-react/test` のその他のエクスポート {#additional-test-exports}

`TestNetronProvider`、`createTestClient`、`createMockService` に加えて、`/test` サブパスからは以下がエクスポートされています。

- `createWrapper(client?, testConfig?)` — `TestNetronProvider` をラップする `renderHook` 用ラッパーを返します。
- `createQueryKey(service, method, ...args)` — キャッシュのアサーション向けに正規化されたクエリキーを構築します。
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — クエリ結果の状態を検証するアサーションです。
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — 軽量なタイマーヘルパーです（注: `waitForQuery` はポーリングループではなく固定時間の待機であり、`advanceTimersAndFlush` と `nextTick` は `setTimeout(resolve, 0)` を await します。そのため、`vi.useFakeTimers()` が有効な場合は Testing Library の `waitFor` と Vitest の `vi.advanceTimersByTimeAsync(ms)` の使用を推奨します）。

## フォームテストのパターン {#form-testing-pattern}

`<Field>` と `SchemaProvider` で構築されたフォームの場合:

```tsx
import { userEvent } from '@testing-library/user-event';

it('validates email on blur', async () => {
  const user = userEvent.setup();

  render(<TestProviders><SignInForm /></TestProviders>);

  const email = screen.getByLabelText('Email');
  await user.type(email, 'not-an-email');
  await user.tab();                              // blur

  await screen.findByText(/invalid email/i);
});

it('submits on Enter', async () => {
  const onSubmit = vi.fn();
  render(<TestProviders><SignInForm onSubmit={onSubmit} /></TestProviders>);

  await userEvent.type(screen.getByLabelText('Email'),    'a@b.c');
  await userEvent.type(screen.getByLabelText('Password'), 'correct-horse{Enter}');

  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledWith({ email: 'a@b.c', password: 'correct-horse' });
  });
});
```

`@testing-library/user-event` は実際のキーボードやマウスの入力をシミュレートするため、`fireEvent` よりもはるかに信頼性が高くなります。

## ルーティングのテスト {#routing-tests}

`react-router-dom` を使用するコンポーネントの場合:

```tsx
import { MemoryRouter } from 'react-router-dom';

render(
  <MemoryRouter initialEntries={['/users/u_42']}>
    <TestProviders testConfig={{ mocks: [{ service: 'users', method: 'getUser', response: user }] }}>
      <Routes>
        <Route path="/users/:id" element={<UserPage />} />
      </Routes>
    </TestProviders>
  </MemoryRouter>
);
```

`MemoryRouter` を使用すると、実際のブラウザなしで初期 URL を設定し、履歴を検証できます。

## Playwright を用いた E2E テスト {#e2e-with-playwright}

ブラウザ駆動のテストの場合:

```typescript
// e2e/sign-in.spec.ts
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('http://localhost:5173');
});

test('signs in', async ({ page }) => {
  await page.getByLabel('Email').fill('a@b.c');
  await page.getByLabel('Password').fill('correct-horse');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('a@b.c')).toBeVisible();
});
```

Playwright の E2E スイートは `packages/prism/tests/e2e/` および `packages/netron-browser/tests/e2e/` に配置されています。

## ベストプラクティス {#best-practices}

- **最上位で一度だけラップする。** すべてのプロバイダー（Prism + Netron モック + Router）を含む `TestProviders` コンポーネントを作成し、再利用してください。
- **可能な限りモックの内部状態ではなく DOM を通じてアサートする。** 両方使える場合は、`expect(mock).toHaveBeenCalled()` よりも `screen.getByText(...)` の方が優れています。
- **`fireEvent` ではなく `userEvent` を使う。** 実際の入力シミュレーションにより、より多くのバグを検出できます。
- **非同期には `findBy`、同期には `getBy` を使う。** 非同期処理が解決する前に `getBy` を使用しないでください。
- **1 つのテストにつき 1 つの振る舞いを検証する。** 1 つのテスト内に異なる意図をアサートする 2 つの `expect` がある場合は、テストを分割してください。

## アンチパターン {#anti-patterns}

- **`useService` を直接モックする。** `TestNetronProvider` を使用してください。これによりフックのコントラクト全体（ローディング、エラー、再フェッチなど）が維持されます。
- **`act()` の警告を無視する。** 警告は React のバッチ処理が想定外の動きをしていることを意味するため、テストを修正してください。
- **単体テストで実際の `fetch` を使う。** `TestNetronProvider` を使用してください。
- **テスト間でモックの状態を共有する。** `beforeEach` で `mockClear()` を呼ぶか、モックを再作成してください。

## 関連項目 {#see-also}

- [テスト概要](./index.md)
- [Testing パッケージ](./testing-package.md)
- [統合パターン](./integration.md)
- [Netron React テスト](../frontend/netron/testing.md) — `TestNetronProvider` API
- [Prism 概要](../frontend/prism/index.md) — `<PrismProvider>` の配線
