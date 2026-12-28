---
sidebar_position: 10
id: "ja/frontend/netron/testing"
slug: "/ja/docs/frontend/netron/testing"
title: "テスト"
description: "TestNetronProvider、統合パターン、決定論的なフィクスチャ。"
locale: "ja"
canonicalId: "frontend/netron/testing"
canonicalSha256: "68d7181aa4b402dd"
---

# テスト {#testing}

netron-react は、実際のバックエンドなしでコンポーネントを動作させられるテストユーティリティ（`@omnitron-dev/netron-react/test` 配下）を提供しています。

## `TestNetronProvider` {#testnetronprovider}

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'list',    response: [{ id: '1', email: 'a@b.c' }] },
      ],
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

実際のトランスポートは使用されません。`TestNetronProvider` は（`createTestClient` 経由で）テストクライアントを構築し、その `invoke` は `mocks` 配列によってインターセプトされます。各種フック（`useQuery`、`useMutation`、`useService`）は本番と同様に動作します。

各モックエントリは `MockResponse`（`{ service, method, response?, error?, delay? }`）です。一致する呼び出しを reject させるには `error` を指定し、レイテンシをシミュレートするには `delay` を指定します。

## カスタムモックレスポンス {#custom-mock-responses}

`mocks` 内の各エントリは、1 つの `service.method` に対して**静的な** `response` を返します。引数に応じて分岐させるには、クライアントの `invoke`（通常のメソッドです）をオーバーライドします。`createMockService` を使用すると、ディスパッチ先となる非同期メソッド実装のオブジェクトを構築できます。

```tsx
import { createTestClient, createMockService, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

const usersMock = createMockService<UserService>({
  getUser: async (id: string) => {
    if (id === 'missing') {
      throw new TitanError({ code: ErrorCode.NOT_FOUND, message: 'not found' });
    }
    return { id, email: `${id}@example.com` };
  },
});

const client = createTestClient();
// Dispatch every call to the mock service object:
client.invoke = (async (_service, method, args) =>
  (usersMock as Record<string, (...a: unknown[]) => Promise<unknown>>)[method](...args)
) as typeof client.invoke;

render(
  <TestNetronProvider client={client}>
    <UserCard userId="missing" />
  </TestNetronProvider>
);
```

`createMockService(implementations)` は、非同期メソッドのプレーンオブジェクトを返します。プロバイダーに**自動接続されるわけではありません**。上記のように `invoke` 経由でディスパッチしてください（または、呼び出しをアサートできるよう `vi.fn()` の実装を渡してください）。

## モックレイテンシ {#mock-latency}

```tsx
render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'orders', method: 'getOrder', response: order, delay: 100 },
      ],
    }}
  >
    <OrderCard orderId="1" />
  </TestNetronProvider>
);
```

モックごとの `delay`（または `testConfig.defaultDelay`）を指定することで、レスポンスが確定する前の中間ローディング状態をアサートできます。

## マルチバックエンドのテスト {#multi-backend-tests}

マルチバックエンドアプリの場合は、テストセットアップ内でモックのマルチバックエンドクライアントを囲む `MultiBackendProvider` を構築してください。テストユーティリティは単一クライアントのパスに焦点を当てており、マルチバックエンド用フック（`useBackendService` など）は指定された `<MultiBackendProvider>` から読み取ります。

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

モッククライアントが満たすべき本番の `MultiBackendProvider` API については、[マルチバックエンド](./multi-backend.md)を参照してください。

## テストにおけるキャッシュ制御 {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` がクライアントを構築します。`staleTime` や `cacheTime` などのクエリのデフォルト値は `config.defaults` の下に渡してください（`config.cache` ではありません。`config.cache` は `maxEntries`、`maxConcurrent`、`maxQueued` などの容量制限を設定するものです）。`staleTime: 0` を指定するとマウントのたびに再フェッチされるため、キャッシュによる意図しない挙動を避けつつ「N 回フェッチされたこと」をアサートしたい場合に便利です。

## ローディングおよびエラー状態 {#loading--error-states}

```tsx
import { render, screen } from '@testing-library/react';
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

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

it('shows error on failure', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{
          service: 'users',
          method:  'getUser',
          error:   new TitanError({ code: ErrorCode.NOT_FOUND }),
        }],
      }}
    >
      <UserCard userId="1" />
    </TestNetronProvider>
  );

  await screen.findByText(/not found/i);
});
```

## ミューテーションのアサーション {#mutation-assertions}

ミューテーションが正しい引数で実行されたことをアサートするには、クライアントの `invoke` をスパイします。プロキシは `invoke(service, method, args)` を呼び出します。

```tsx
it('calls invite on submit', async () => {
  const user   = userEvent.setup();
  const client = createTestClient({
    mocks: [{ service: 'users', method: 'invite', response: { id: 'new', email: 'x@y.z' } }],
  });
  const invokeSpy = vi.spyOn(client, 'invoke');

  render(
    <TestNetronProvider client={client}>
      <InviteForm />
    </TestNetronProvider>
  );

  await user.type(screen.getByLabelText('Email'), 'x@y.z');
  await user.click(screen.getByRole('button', { name: 'Invite' }));

  await waitFor(() => {
    expect(invokeSpy).toHaveBeenCalledWith('users', 'invite', ['x@y.z'], expect.anything());
  });
});
```

`useMutation` は、ミューテーションの実行中に `isLoading`（および `isSuccess` / `isError` / `data`）を公開します。

## Suspense とエラーバウンダリのテスト {#suspense--error-boundary-tests}

Suspense は `useQuery` の `suspense: true` オプションで有効になります。これにより、フックは実行中のフェッチを最も近い `<Suspense>` へスローし、エラーを最も近いエラーバウンダリへ伝播させます。

```tsx
it('falls back to error boundary on render error', () => {
  render(
    <TestNetronProvider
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
    </TestNetronProvider>
  );

  return waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

## 実際のバックエンドに対する統合テスト {#integration-tests-against-a-real-backend}

より高い信頼性を得るには、実行中の Titan 開発サーバーにテストを向けます。

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const realClient = new NetronReactClient({
  url:       process.env.TEST_API_URL ?? 'http://localhost:3001',
  transport: 'http',
});

beforeAll(async () => {
  await realClient.connect();
  // Seed test data via direct RPC
  await realClient.invoke('test-utils', 'reset', []);
});

afterAll(() => realClient.disconnect());

it('full flow', async () => {
  render(<NetronProvider client={realClient}><SignInForm /></NetronProvider>);
  // ...
});
```

omnitron デーモンの `test` スタックと並行して実行します。

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## 決定論的なクロック {#deterministic-clock}

時間に依存する動作（`refetchInterval`、リトライ、デバウンス）をテストする場合は次のようにします。

```tsx
import { render, screen } from '@testing-library/react';
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

vi.useFakeTimers();

const client = createTestClient({ /* ... */ });
render(<TestNetronProvider client={client}><Polling /></TestNetronProvider>);

await vi.waitFor(() => expect(screen.getByText('initial')).toBeInTheDocument());

// Use Vitest's async timer advancement under fake timers — the package helper
// `advanceTimersAndFlush` awaits a real `setTimeout(resolve, 0)`, which stalls
// when `setTimeout` itself is faked.
await vi.advanceTimersByTimeAsync(30_000);

await vi.waitFor(() => expect(screen.getByText('refreshed')).toBeInTheDocument());

vi.useRealTimers();
```

`vi.useFakeTimers()` が有効な場合は `vi.advanceTimersByTimeAsync(ms)` の使用を推奨します（レガシーな `advanceTimersAndFlush(ms)` および `nextTick()` ヘルパーは `setTimeout(..., 0)` を待機するため、`setTimeout` がモックされていると停止します。同様に、`waitForQuery(timeout)` はポーリングヘルパーではなく固定のタイマー遅延であるため、アサーションには Testing Library の `waitFor` / `findBy*` を使用してください）。

## ベストプラクティス {#best-practices}

- **テストファイルごとにモックを定義する**（グローバルに定義しない）。テスト間でモックを共有すると、実行順序への依存が発生します。
- 複数の `it` ブロック間で共有する場合は、`beforeEach` 内で**モックをリセットする**（`vi.clearAllMocks()`）。
- **呼び出しと UI の両方をアサートする**。モックが呼ばれたことだけでは証明にならず、ユーザーに表示される結果が重要です。
- 予測可能性を高めるため、テストでは **`staleTime: 0`** を設定する。
- メソッド単位ではなく、**振る舞いごとに 1 つのテスト**を作成する。「ローディングを表示してからデータを表示する」と「失敗時にエラーを表示する」は 2 つの別々のテストにします。
- 重要な正常系（ハッピーパス）には**統合テスト**を、エッジケースにはモックを使ったユニットテストを使用する。

## アンチパターン {#anti-patterns}

- **`fetch` を直接モックする。** クライアントロジックをバイパスしてしまいます。`TestNetronProvider` を使用してください。
- **テスト間で古いモックを共有する。** 状態がリークし、原因不明の失敗につながります。
- **実装の詳細をテストする。** 「`cache.set` を呼び出す」というテストは壊れやすく、「更新された値を表示する」というテストは堅牢です。
- **ユニットテストで実際のバックエンドを使用する。** 低速かつ不安定でシードデータの準備も困難なため、統合テストスイート専用にしてください。

## 関連項目 {#see-also}

- [netron-react](./react.md) — テスト対象のフック
- [マルチバックエンド](./multi-backend.md) — `MultiBackendProvider`
- [キャッシュ](./caching.md) — テスト向けの `staleTime` 調整
