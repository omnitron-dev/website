---
sidebar_position: 10
id: "ja/frontend/netron/testing"
slug: "/ja/docs/frontend/netron/testing"
title: "テスト"
description: "TestNetronProvider、統合パターン、決定論的フィクスチャ。"
locale: "ja"
canonicalId: "frontend/netron/testing"
canonicalSha256: "23f559c95b0d2b2c"
---

# テスト {#testing}

netron-react には、実際のバックエンドなしでコンポーネントを動作させるためのテストユーティリティ（`@omnitron-dev/netron-react/test` 配下）が用意されています。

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

実際のトランスポートは使用されません。`TestNetronProvider` は（`createTestClient` を介して）テスト用クライアントを構築し、その `invoke` が `mocks` 配列によってインターセプトされます。フック（`useQuery`、`useMutation`、`useService`）は本番時と同じように動作します。

各モックエントリは `MockResponse`（`{ service, method, response?, error?, delay? }`）です。一致する呼び出しをリジェクトさせるには `error` を指定し、レイテンシをシミュレートするには `delay` を指定します。

`TestNetronProvider` / `createTestClient` の主な注意点：
- `client` を省略すると、`TestNetronProvider` はレンダリングのたびに**新しい** `createTestClient(testConfig)` を生成します。テスト内で再レンダリングを行い、クエリキャッシュの状態を維持したい場合は、安定した `client` prop を渡してください。
- `mocks` 内に重複する `service.method` エントリがあると、ルックアップマップ内の先のエントリが上書きされます（順次異なるレスポンスを返す場合は、カスタムの `client.invoke` オーバーライドを使用してください）。
- `mock.delay` は `AbortSignal` を監視せず、`createTestClient` は `invoke` のみをインターセプトします（`subscribe` は対象外です）。

`@omnitron-dev/netron-react/test` では他にも、`createWrapper(client?, testConfig?)`（`renderHook` 用ラッパー）、`createQueryKey(...parts)`（先頭に `'test'` を付加して独立したテスト用キー `['test', ...parts]` を返します）、およびクエリ状態のアサーションヘルパーである `expectLoading(result)`、`expectSuccess(result)`、`expectError(result)` がエクスポートされています。

## カスタムモックレスポンス {#custom-mock-responses}

`mocks` の各エントリは、1 つの `service.method` に対して**静的な** `response` を返します。引数に応じて分岐させるには、クライアントの `invoke`（プレーンなメソッドです）をオーバーライドします。`createMockService` を使うと、ディスパッチ先となる非同期メソッド実装のオブジェクトを構築できます。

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

`createMockService(implementations)` は、非同期メソッドを含むプレーンなオブジェクトを返します。プロバイダーに自動で接続されることは**ない**ため、上記のように `invoke` 経由でディスパッチしてください（あるいは、`vi.fn()` の実装を渡して呼び出しをアサートすることもできます）。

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

モックごとの `delay`（または `testConfig.defaultDelay`）を指定することで、レスポンスが確定する前の中間的なローディング状態をアサートできます。

## マルチバックエンドテスト {#multi-backend-tests}

マルチバックエンドアプリの場合は、テストセットアップ内でモックのマルチバックエンドクライアントをラップした `MultiBackendProvider` を構築してください。テストユーティリティは単一クライアントのパスに特化しており、マルチバックエンド用フック（`useBackendService` など）は、提供された `<MultiBackendProvider>` からクライアントを読み取ります。

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

モッククライアントが満たすべき本番用 `MultiBackendProvider` API については、[マルチバックエンド](./multi-backend.md)を参照してください。

## テストでのキャッシュ制御 {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` でクライアントを構築します。`staleTime` や `cacheTime` などのクエリデフォルト設定は `config.defaults` の下に渡してください（`config.cache` は `maxEntries`、`maxConcurrent`、`maxQueued` のような容量制限を設定するためのものです）。`staleTime: 0` を指定するとマウントのたびに再フェッチが行われるため、予期しないキャッシュの影響を受けずに「N 回フェッチされた」ことをアサートしたい場合に便利です。

## ローディング状態とエラー状態 {#loading--error-states}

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

クライアントの `invoke` をスパイすることで、ミューテーションが正しい引数で呼び出されたことをアサートできます（プロキシは `invoke(service, method, args)` を呼び出します）。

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

`useMutation` は、ミューテーションの実行中に `isLoading` を公開します（加えて `isSuccess` / `isError` / `data` も利用できます）。

## Suspense とエラーバウンダリのテスト {#suspense--error-boundary-tests}

Suspense は `useQuery` の `suspense: true` オプションです。これにより、フックは実行中のフェッチを最も近い `<Suspense>` にスローし、エラーを最も近いエラーバウンダリにエスカレートします。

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
          {/* SuspenseUserCard calls useQuery({ queryKey: [...], queryFn, suspense: true }) or users.getUser.useQuery([userId], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestNetronProvider>
  );

  return waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

## 実際のバックエンドに対する統合テスト {#integration-tests-against-a-real-backend}

より高い信頼性を得るには、テストの接続先を実行中の Titan 開発サーバーに向けます。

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

## 決定論的クロック {#deterministic-clock}

時間に依存する振る舞い（`refetchInterval`、リトライ、デバウンス）をテストする場合は次のようにします。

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

`vi.useFakeTimers()` が有効な場合は、`vi.advanceTimersByTimeAsync(ms)` の使用を推奨します（レガシーな `advanceTimersAndFlush(ms)` および `nextTick()` ヘルパーは `setTimeout(..., 0)` を待機するため、`setTimeout` がモックされていると停止してしまいます。同様に、`waitForQuery(timeout)` はポーリングヘルパーではなく固定時間のタイマー遅延であるため、アサーションには Testing Library の `waitFor` / `findBy*` を使用してください）。

## ベストプラクティス {#best-practices}

- **テストファイルごとにモックする**（グローバルにモックしない）。テスト間でモックを共有すると、実行順序への依存が発生します。
- **`it` ブロック間で共有する場合は、`beforeEach` でモックをリセットする**（`vi.clearAllMocks()`）。
- **呼び出しと UI の両方をアサートする**。モックが呼ばれたこと自体は証明にならず、ユーザーに見える結果こそが重要です。
- **予測可能性のためにテストでは `staleTime: 0` を設定する**。
- **メソッドごとではなく、振る舞いごとに 1 つのテストを作成する**。「ローディング表示後にデータを表示する」と「失敗時にエラーを表示する」は 2 つの別々のテストになります。
- **重要な正常系（ハッピーパス）には統合テストを、エッジケースにはモックを使ったユニットテストを使用する**。

## アンチパターン {#anti-patterns}

- **`fetch` を直接モックする**。クライアントロジックをバイパスしてしまいます。`TestNetronProvider` を使用してください。
- **古いモックをテスト間で共有する**。状態がリークし、原因不明の失敗を引き起こします。
- **実装の詳細をテストする**。「`cache.set` を呼び出す」といったテストは脆く、「更新された値が表示される」というテストは堅牢です。
- **ユニットテストで実際のバックエンドを使う**。低速で不安定になりやすく、データのシードも困難です。実際のバックエンドは統合テストスイートのために取っておきましょう。

## 関連項目 {#see-also}

- [netron-react](./react.md) — テスト対象のフック
- [マルチバックエンド](./multi-backend.md) — `MultiBackendProvider`
- [キャッシュ](./caching.md) — テスト向けの `staleTime` チューニング
