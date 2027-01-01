---
sidebar_position: 5
id: "ja/testing/react"
slug: "/ja/docs/testing/react"
title: "React のテスト"
description: "Netron を呼び出す React コンポーネントのテスト — TestNetronProvider のパターン。"
locale: "ja"
canonicalId: "testing/react"
canonicalSha256: "a4ff8bd964eb8404"
---

# React のテスト {#react-testing}

`netron-react` 上に構築されたコンポーネントには RPC モックが必要であり、Prism コンポーネントには `<PrismProvider>` が必要です。このページでは、スケールするパターンを用いてその両方を解説します。

## TestNetronProvider とマルチバックエンド {#testnetronprovider--multi-backend}

| プロバイダー | 用途 |
| ------------ | ---- |
| **`TestNetronProvider`** (`@omnitron-dev/netron-react/test` からインポート) | シングルバックエンドのテスト |
| **`MultiBackendProvider`** (`@omnitron-dev/netron-react` からインポート、モッククライアントを渡す) | マルチバックエンドのテスト |

`TestNetronProvider` は、`createTestClient` を介して `NetronReactClient` の代替インスタンスを構築し、RPC 呼び出しをインターセプトして `mocks` に定義された事前準備データを返します。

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

次の 2 つの要素で構成されます:

- **`testConfig.mocks`** — `MockResponse` エントリー（`{ service, method, response?, error?, delay? }`）の配列です。テストクライアントの `invoke` は `service.method` に一致するものを探し、事前設定された `response` を返す（または `error` をスローする）仕組みになっています。
- **`<TestNetronProvider testConfig={{ mocks }}>`** — テストクライアントをバックエンドとする `NetronProvider` でコンポーネントをラップします。（テスト中に再レンダリングする場合は、`createTestClient()` から取得した安定した `client` インスタンスを渡してください。`client` を省略するとレンダリングごとに新しいクライアントが構築され、キャッシュ状態がリセットされます。）

呼び出し引数に応じて分岐させるには、**`createMockService<T>(implementations)`**（非同期メソッド、インターフェースの任意のサブセット）でサービスオブジェクトを構築し、`client.invoke` のオーバーライドからそこへディスパッチします（`NetronReactClient` はすべての `useService` 呼び出しを `client.invoke` 経由でルーティングするため、`.service` プロパティは公開していません）。

## マルチバックエンドのモック {#multi-backend-mock}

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

Prism コンポーネントでは、テーマとスナックバーホストのために `<PrismProvider>` が必要です。テスト境界で一度ラップしてください:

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

`useMutation` は、実行中は（`isPending` ではなく）`isLoading` を公開し、さらに `isSuccess` / `isError` / `data` も公開します。

## サブスクリプション {#subscriptions}

`useSubscription({ event, ... })` は、（サービスメソッド上の AsyncIterable ではなく）`client.subscribe(event, handler, observer?)` を介して名前付き WebSocket イベントを購読し、`connection.isConnected` が `true` になったときにのみリスナーを登録します（`TestNetronProvider` は `autoConnect: false` を設定します）。`useSubscription` はサーバーからの確認後にのみペイロードを発行するため、モックの `client.subscribe` は第 3 引数として省略可能な `observer` を受け取り、`act(...)` 内でイベントを発火する前に `observer?.onStatus?.({ status: 'accepted', generation: 1 })` を呼び出す必要があります:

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
  vi.spyOn(client, 'subscribe').mockImplementation((event, handler, observer) => {
    handlers.set(event, handler);
    observer?.onStatus?.({ status: 'accepted', generation: 1 });
    return () => { handlers.delete(event); };
  });

  render(
    <TestProviders client={client}>
      <OrderStream />
    </TestProviders>
  );

  act(() => {
    handlers.get('orders.updated')?.([{ type: 'created', orderId: '1' }]);
    handlers.get('orders.updated')?.([{ type: 'updated', orderId: '1', status: 'paid' }]);
  });

  await screen.findByText('1: paid');
});
```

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
          {/* SuspenseUserCard calls useQuery({ queryKey: [...], queryFn, suspense: true }) or users.getUser.useQuery([userId], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestProviders>
  );

  await waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

Suspense とエラーバウンダリのテストにより、本番環境で必要となる「グレースフルデグラデーション（段階的な機能縮退）」のパスを検証できます。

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

`defaults.staleTime: 0` を指定するとマウントのたびに再フェッチが行われるため、キャッシュによる意図しない挙動なしに「N 回フェッチされた」ことをアサートしたい場合に便利です。

## `@omnitron-dev/netron-react/test` のその他のエクスポート {#additional-test-exports}

`TestNetronProvider`、`createTestClient`、`createMockService` に加えて、`/test` サブパスからは以下もエクスポートされています:

- `createWrapper(client?, testConfig?)` — `TestNetronProvider` をラップした `renderHook` 用のラッパーを返します。
- `createQueryKey(...parts)` — 分離されたテストキー用に `['test', ...parts]` を返します（先頭に `'test'` が付加されるため、`useService` の `[serviceName, methodName, ...args]` キャッシュキーとは一致しません）。
- `expectLoading(result)`、`expectSuccess(result)`、`expectError(result)` — クエリ結果の状態を検証するアサーションです。
- `waitForQuery(timeout?)`、`advanceTimersAndFlush(ms)`、`nextTick()` — 軽量なタイマーヘルパーです（注: `waitForQuery` はポーリングループではなく固定時間の遅延であり、`advanceTimersAndFlush` / `nextTick` は `setTimeout(resolve, 0)` を待機するため、`vi.useFakeTimers()` が有効な場合は Testing Library の `waitFor` や Vitest の `vi.advanceTimersByTimeAsync(ms)` の使用を推奨します）。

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

`@testing-library/user-event` は実際のキーボードやマウスの入力をシミュレートするため、`fireEvent` よりもはるかに高い信頼性が得られます。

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

`MemoryRouter` を使用すると、実際のブラウザーを使わずに初期 URL の設定や履歴の検査を行えます。

## Playwright を使用した E2E テスト {#e2e-with-playwright}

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

- **最上位で一度だけラップする。** すべてのプロバイダー（Prism + Netron モック + Router）を含む `TestProviders` コンポーネントを作成し、再利用します。
- **可能な限りモックの内部状態ではなく DOM 経由でアサートする。** 両方が利用できる場合は、`expect(mock).toHaveBeenCalled()` よりも `screen.getByText(...)` の方が優れています。
- **`fireEvent` ではなく `userEvent` を使う。** 実際の入力シミュレーションにより、より多くのバグを検出できます。
- **非同期には `findBy`、同期には `getBy` を使う。** 非同期エフェクトが解決する前に `getBy` を使用しないでください。
- **1 つの振る舞いにつき 1 つのテストにする。** 1 つのテスト内に異なる意図をアサートする 2 つの `expect` がある場合は、テストを分割してください。

## アンチパターン {#anti-patterns}

- **`useService` を直接モックすること。** `TestNetronProvider` を使用してください。ローディング、エラー、再フェッチなど、フックの完全な契約が維持されます。
- **`act()` の警告を無視すること。** これは React のバッチ処理が想定外のタイミングで動作していることを意味します。テストを修正してください。
- **ユニットテストで実際の `fetch` を使うこと。** `TestNetronProvider` を使用してください。
- **テスト間でモックの状態を共有すること。** `beforeEach` で `mockClear()` を呼び出すか、モックを再作成してください。

## 関連項目 {#see-also}

- [テストの概要](./index.md)
- [テストパッケージ](./testing-package.md)
- [統合パターン](./integration.md)
- [Netron React のテスト](../frontend/netron/testing.md) — `TestNetronProvider` API
- [Prism の概要](../frontend/prism/index.md) — `<PrismProvider>` の構成
