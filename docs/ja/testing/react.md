---
sidebar_position: 5
id: "ja/testing/react"
slug: "/ja/docs/testing/react"
title: "Reactのテスト"
description: "Netronを呼び出すReactコンポーネントのテスト — TestNetronProviderのパターン。"
locale: "ja"
canonicalId: "testing/react"
canonicalSha256: "b7dbce9c0111b038"
---

# Reactのテスト {#react-testing}

`netron-react` をベースに構築されたコンポーネントにはRPCモックが必要であり、Prismコンポーネントには `<PrismProvider>` が必要です。このページでは、スケーラブルなパターンを用いてその両方を解説します。

## TestNetronProvider とマルチバックエンド {#testnetronprovider--multi-backend}

| プロバイダー | 使用する場面 |
| -------- | ---- |
| **`TestNetronProvider`**（`@omnitron-dev/netron-react/test` より） | シングルバックエンドのテスト |
| **`MultiBackendProvider`**（`@omnitron-dev/netron-react` より、モッククライアントを渡して使用） | マルチバックエンドのテスト |

`TestNetronProvider` は、`NetronReactClient` の代替オブジェクト（`createTestClient` 経由）を構築し、RPC呼び出しをインターセプトして `mocks` に設定された固定データを返します。

## シングルバックエンドモック {#single-backend-mock}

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

2つの要素で構成されます:

- **`testConfig.mocks`** — `MockResponse` エントリーの配列（`{ service, method, response?, error?, delay? }`）です。テストクライアントの `invoke` は `service.method` に一致するものを探し、用意された `response` を返すか（または `error` をスローします）。
- **`<TestNetronProvider testConfig={{ mocks }}>`** — テストクライアントをバックエンドに持つ `NetronProvider` でコンポーネントをラップします。

呼び出し引数に応じて分岐させるには、**`createMockService<T>(implementations)`**（非同期メソッド、インターフェースの任意のサブセット）でサービスオブジェクトを構築し、クライアントのサービスとして注入します。

## マルチバックエンドモック {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

本番用の `<MultiBackendProvider>` を直接使用します。同じルーティングコントラクトを満たすモックのマルチバックエンドクライアントを指定してください。

## Prismコンポーネントとの併用 {#with-prism-components}

Prismコンポーネントには、テーマとスナックバーホストのために `<PrismProvider>` が必要です。テスト境界で一度だけラップします:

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

`useSubscription` で利用されるストリーミングRPCについては、`createMockService` を使って非同期イテラブルを返すメソッドを持つサービスを構築し、クライアントのサービスとして注入します:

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

ジェネレーターが各アイテムを順番にyieldするため、`useSubscription` を使用するコンポーネントはアイテムが到着するたびにそれを受け取ります。

## Suspense とエラーバウンダリ {#suspense--error-boundary}

Suspense は `useQuery` の `suspense: true` オプションとして提供されており（独立した `useSuspenseQuery` フックはありません）、実行中のフェッチを最も近い `<Suspense>` にスローし、エラーを最も近いエラーバウンダリにエスカレートします:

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

Suspense とエラーバウンダリのテストにより、本番環境で求められる「グレースフルデグラデーション（段階的な機能縮退）」のパスを検証できます。

## キャッシュ制御 {#cache-control}

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { NetronProvider } from '@omnitron-dev/netron-react';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache
});

render(
  <NetronProvider client={client}>
    <App />
  </NetronProvider>
);
```

`staleTime: 0` を設定すると、マウントのたびに再フェッチが行われるため、キャッシュの影響を受けずに「N回フェッチされたこと」をアサートしたい場合に便利です。

## フォームのテストパターン {#form-testing-pattern}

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

`@testing-library/user-event` は実際のキーボードやマウス入力をシミュレートするため、`fireEvent` よりもはるかに信頼性が高くなります。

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

`MemoryRouter` を使用すると、実際のブラウザーなしで初期URLを設定し、履歴を検査できます。

## PlaywrightによるE2Eテスト {#e2e-with-playwright}

ブラウザー駆動のテストの場合:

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

Playwright の E2E スイートは `packages/prism/tests/e2e/` および `packages/netron-browser/tests/e2e/` にあります。

## ベストプラクティス {#best-practices}

- **最上位で一度だけラップします。** 必要なすべてのプロバイダー（Prism + Netronモック + Router）を含む `TestProviders` コンポーネントを作成し、再利用してください。
- **モックの内部状態ではなく、DOMを介してアサートします。** 両方が利用可能な場合は、`expect(mock).toHaveBeenCalled()` よりも `screen.getByText(...)` を優先してください。
- **`fireEvent` ではなく `userEvent` を使用します。** 実際の入力シミュレーションのほうが多くのバグを検出できます。
- **非同期には `findBy`、同期には `getBy` を使用します。** 非同期処理が完了する前に `getBy` を使用しないでください。
- **1つのテストにつき1つの振る舞いを検証します。** 1つのテストに異なる意図を検証する2つの `expect` がある場合は、テストを分割してください。

## アンチパターン {#anti-patterns}

- **`useService` を直接モックすること。** `TestNetronProvider` を使用してください。これにより、フックの完全なコントラクト（ローディング、エラー、再フェッチなど）が維持されます。
- **`act()` の警告を無視すること。** 警告は React のバッチ処理が想定外の動作をしているサインですので、テストを修正してください。
- **単体テストで実際の `fetch` を使用すること。** `TestNetronProvider` を使用してください。
- **テスト間でモックの状態を共有すること。** `beforeEach` で `mockClear()` を呼び出すか、モックを再作成してください。

## 関連項目 {#see-also}

- [テストの概要](./index.md)
- [Testingパッケージ](./testing-package.md)
- [統合パターン](./integration.md)
- [Netron Reactのテスト](../frontend/netron/testing.md) — `TestNetronProvider` API
- [Prismの概要](../frontend/prism/index.md) — `<PrismProvider>` の配線
