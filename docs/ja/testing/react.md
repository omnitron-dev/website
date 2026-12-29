---
sidebar_position: 5
id: "ja/testing/react"
slug: "/ja/docs/testing/react"
title: "React のテスト"
description: "Netron を呼び出す React コンポーネントのテスト — TestNetronProvider のパターン。"
locale: "ja"
canonicalId: "testing/react"
canonicalSha256: "9749a60b5c8a57f2"
---

# React のテスト {#react-testing}

`netron-react` 上に構築されたコンポーネントには RPC モックが必要であり、Prism コンポーネントには `<PrismProvider>` が必要です。このページでは、スケールするパターンとともにその両方を解説します。

## TestNetronProvider + マルチバックエンド {#testnetronprovider--multi-backend}

| プロバイダー | 使用する場面 |
| -------- | ---- |
| **`TestNetronProvider`** (`@omnitron-dev/netron-react/test` から提供) | シングルバックエンドのテスト |
| **`MultiBackendProvider`** (`@omnitron-dev/netron-react` から提供、モッククライアントを渡す) | マルチバックエンドのテスト |

`TestNetronProvider` は、`createTestClient` を介して `NetronReactClient` の代替インスタンスを構築し、RPC 呼び出しをインターセプトして `mocks` に定義された定義済みデータを返します。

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

構成要素は 2 つです。

- **`testConfig.mocks`** — `MockResponse` エントリ（`{ service, method, response?, error?, delay? }`）の配列です。テストクライアントの `invoke` が `service.method` で一致するものを探し、定義済みの `response` を返す（または `error` をスローする）仕組みになっています。
- **`<TestNetronProvider testConfig={{ mocks }}>`** — テストクライアントをバックエンドとする `NetronProvider` でコンポーネントをラップします。（テスト中に再レンダリングする場合は、`createTestClient()` から取得した安定した `client` インスタンスを渡してください。`client` を省略すると、レンダリングのたびに新しいクライアントが構築され、キャッシュ状態がリセットされます。）

呼び出し引数に応じて分岐させる場合は、**`createMockService<T>(implementations)`**（非同期メソッド、インターフェースの任意のサブセット）を使ってサービスオブジェクトを構築し、`client.invoke` のオーバーライドからディスパッチしてください（`NetronReactClient` はすべての `useService` 呼び出しを `client.invoke` 経由でルーティングするため、`.service` プロパティは公開していません）。

## マルチバックエンドモック {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

本番用の `<MultiBackendProvider>` を直接使用します。同じルーティング契約を満たすモックのマルチバックエンドクライアントを渡してください。

## Prism コンポーネントとの併用 {#with-prism-components}

Prism コンポーネントには、テーマとスナックバーホストのための `<PrismProvider>` が必要です。テスト境界で 1 回ラップしてください。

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
  client.invoke = (async (_service, method, args) =>
    (usersMock as Record<string, (...a: unknown[]) => Promise<unknown>>)[method](...args)
  ) as typeof client.invoke;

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

`useMutation` は実行中であることを示す `isLoading`（`isPending` ではありません）に加えて、`isSuccess` / `isError` / `data` を公開します。

## サブスクリプション {#subscriptions}

`useSubscription({ event, ... })` は、`client.subscribe(event, handler)`（サービスメソッド上の非同期イテラブルではありません）を介して名前付き WebSocket イベントを購読し、`connection.isConnected` が `true` になった時点で初めてリスナーを登録します（`TestNetronProvider` では `autoConnect: false` が設定されています）。サブスクリプションコンポーネントをテストするには、接続済みのテストクライアント上で `client.subscribe` をモックし、`act(...)` 内でテストイベントを発行します。

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { act, render, screen } from '@testing-library/react';

it('updates on subscription events', async () => {
  const handlers = new Map<string, (payload: unknown) => void>();
  const client = createTestClient();

  vi.spyOn(client, 'getConnectionState').mockReturnValue({
    state: 'connected',
    isConnected: true,
    isConnecting: false,
    isDisconnected: false,
    reconnectAttempts: 0,
  });
  vi.spyOn(client, 'subscribe').mockImplementation((event, handler) => {
    handlers.set(event, handler);
    return () => { handlers.delete(event); };
  });

  render(
    <TestProviders client={client}>
      <OrderStream />
    </TestProviders>
  );

  act(() => {
    handlers.get('orders.updated')?.({ type: 'created', orderId: '1' });
    handlers.get('orders.updated')?.({ type: 'updated', orderId: '1', status: 'paid' });
  });

  await screen.findByText('1: paid');
});
```

## Suspense + エラーバウンダリ {#suspense--error-boundary}

Suspense は `useQuery` の `suspense: true` オプションとして提供されており（独立した `useSuspenseQuery` フックはありません）、実行中のフェッチを最も近い `<Suspense>` にスローし、エラーを最も近いエラーバウンダリにエスカレートします。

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
          {/* SuspenseUserCard calls useQuery({ queryKey: [...], queryFn, suspense: true }) or users.getUser.useQuery([userId], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestProviders>
  );

  await waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

Suspense とエラーバウンダリのテストにより、本番環境で必要とされる「グレースフルデグラデーション（段階的な機能縮小）」のパスを検証できます。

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

`defaults.staleTime: 0` を設定すると、マウントのたびに再フェッチが行われるため、キャッシュによる意図しない挙動なしに「N 回フェッチされた」ことをアサートしたい場合に便利です。

## その他の `@omnitron-dev/netron-react/test` エクスポート {#additional-test-exports}

`TestNetronProvider`、`createTestClient`、`createMockService` に加えて、`/test` サブパスからは以下がエクスポートされています。

- `createWrapper(client?, testConfig?)` — `TestNetronProvider` をラップした `renderHook` 用ラッパーを返します。
- `createQueryKey(...parts)` — 分離されたテスト用キーとして `['test', ...parts]` を返します（先頭に `'test'` が付与されるため、`useService` の `[serviceName, methodName, ...args]` キャッシュキーとは一致しません）。
- `expectLoading(result)`、`expectSuccess(result)`、`expectError(result)` — クエリ結果の状態アサーションです。
- `waitForQuery(timeout?)`、`advanceTimersAndFlush(ms)`、`nextTick()` — 軽量なタイマーヘルパーです（注: `waitForQuery` はポーリングループではなく固定時間の待機であり、`advanceTimersAndFlush` と `nextTick` は `setTimeout(resolve, 0)` を待機するため、`vi.useFakeTimers()` が有効な場合は Testing Library の `waitFor` や Vitest の `vi.advanceTimersByTimeAsync(ms)` の使用を推奨します）。

## フォームテストのパターン {#form-testing-pattern}

`<Field>` と `SchemaProvider` で構築されたフォームの場合：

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

`react-router-dom` を使用するコンポーネントの場合：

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

`MemoryRouter` を使用すると、実際のブラウザを使わずに初期 URL を設定して履歴を検査できます。

## Playwright を使った E2E テスト {#e2e-with-playwright}

ブラウザ駆動のテストの場合：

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

- **最上位で 1 回ラップする。** すべてのプロバイダー（Prism + Netron モック + Router）をまとめた `TestProviders` コンポーネントを作成し、再利用します。
- **可能な限りモックの内部状態ではなく DOM でアサートする。** 両方が利用可能な場合は、`expect(mock).toHaveBeenCalled()` よりも `screen.getByText(...)` の方が優れています。
- **`fireEvent` ではなく `userEvent` を使う。** 実際の入力シミュレーションにより、より多くのバグを検出できます。
- **非同期には `findBy`、同期には `getBy` を使う。** 非同期エフェクトが解決する前に `getBy` を使用しないでください。
- **1 テストにつき 1 つの振る舞いを検証する。** 1 つのテストに異なる意図をアサートする 2 つの `expect` がある場合は、テストを分割してください。

## アンチパターン {#anti-patterns}

- **`useService` を直接モックすること。** `TestNetronProvider` を使用してください。ローディング、エラー、再フェッチなどを含むフックの契約全体が維持されます。
- **`act()` の警告を無視すること。** これは React のバッチ処理が想定外の動作をしていることを意味するため、テストを修正してください。
- **ユニットテストで実際の `fetch` を使うこと。** `TestNetronProvider` を使用してください。
- **テスト間でモック状態を共有すること。** `beforeEach` で `mockClear()` を呼び出すか、モックを再作成してください。

## 関連項目 {#see-also}

- [テストの概要](./index.md)
- [テストパッケージ](./testing-package.md)
- [統合パターン](./integration.md)
- [Netron React テスト](../frontend/netron/testing.md) — `TestNetronProvider` API
- [Prism の概要](../frontend/prism/index.md) — `<PrismProvider>` の接続
