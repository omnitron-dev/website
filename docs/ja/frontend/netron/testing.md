---
sidebar_position: 10
id: "ja/frontend/netron/testing"
slug: "/ja/docs/frontend/netron/testing"
title: "テスト"
description: "TestNetronProvider、統合テストのパターン、決定論的なフィクスチャについて解説します。"
locale: "ja"
canonicalId: "frontend/netron/testing"
canonicalSha256: "239d51edac2924f8"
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

実際のトランスポートは使用されません。`TestNetronProvider` は `createTestClient` を通じてテスト用クライアントを構築し、その `invoke` を `mocks` 配列でインターセプトします。各フック（`useQuery`、`useMutation`、`useService`）は本番と同じように動作します。

各モックエントリは `MockResponse`（`{ service, method, response?, error?, delay? }`）です。一致する呼び出しを reject させる場合は `error` を指定し、レイテンシをシミュレートする場合は `delay` を指定します。

## カスタムモックレスポンス {#custom-mock-responses}

`mocks` の各エントリは、1つの `service.method` に対して**静的な** `response` を返します。引数に応じて処理を分岐させたい場合は、クライアントの `invoke`（通常のメソッドです）をオーバーライドします。`createMockService` は、ディスパッチ先となる非同期メソッド実装のオブジェクトを構築します。

```tsx
import { createTestClient, createMockService, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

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

`createMockService(implementations)` は非同期メソッドを持つプレーンオブジェクトを返します。プロバイダーに自動で接続されることは**ない**ため、上記のように `invoke` 経由でディスパッチしてください（または、呼び出しをアサートできるよう `vi.fn()` の実装を渡してください）。

## モックのレイテンシ {#mock-latency}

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

モックごとの `delay`（または `testConfig.defaultDelay`）を指定することで、レスポンスが確定する前の中間のローディング状態をアサートできます。

## マルチバックエンドのテスト {#multi-backend-tests}

マルチバックエンドのアプリケーションでは、テストのセットアップでモックのマルチバックエンドクライアントをラップした `MultiBackendProvider` を構築してください。テストユーティリティは単一クライアントのパスに特化しており、マルチバックエンド用フック（`useBackendService` など）は指定された `<MultiBackendProvider>` から読み取ります。

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

モッククライアントが満たすべき本番用 `MultiBackendProvider` の API については、[マルチバックエンド](./multi-backend.md)を参照してください。

## テストにおけるキャッシュ制御 {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` でクライアントを構築し、`config` 経由でキャッシュの調整を渡します。`staleTime: 0` を指定するとマウントのたびに再フェッチが行われるため、キャッシュによる予期しない挙動を避けて「N 回フェッチされたこと」をアサートしたい場合に便利です。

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

`useMutation` は、ミューテーションの実行中に `isLoading`（加えて `isSuccess` / `isError` / `data`）を公開します。

## Suspense と Error Boundary のテスト {#suspense--error-boundary-tests}

Suspense は `useQuery` の `suspense: true` オプションで有効になります。これによりフックは実行中のフェッチを最も近い `<Suspense>` へスローし、エラーを最も近いエラーバウンダリへ伝播させます。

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

より高い信頼性を確保したい場合は、実行中の Titan 開発サーバーに向けてテストを実行します。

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

時間に依存する挙動（`refetchInterval`、リトライ、デバウンスなど）をテストする場合は次のようにします。

```tsx
import { render, screen } from '@testing-library/react';
import { createTestClient, advanceTimersAndFlush }
  from '@omnitron-dev/netron-react/test';

vi.useFakeTimers();

const client = createTestClient({ /* ... */ });
render(<NetronProvider client={client}><Polling /></NetronProvider>);

await screen.findByText('initial');

await advanceTimersAndFlush(30_000);    // trigger refetch interval + flush microtasks

await screen.findByText('refreshed');

vi.useRealTimers();
```

`advanceTimersAndFlush(ms)` は Vitest のフェイクタイマーを進めて保留中のマイクロタスクをフラッシュし、`nextTick()` は 1 ティックだけ待機します。

## ベストプラクティス {#best-practices}

- **モックはグローバルではなくテストファイル単位で定義する。** テスト間でモックを共有すると、実行順序への依存が発生します。
- `it` ブロック間でモックを共有する場合は、`beforeEach` で**モックをリセット**（`vi.clearAllMocks()`）する。
- **呼び出しと UI の両方をアサートする。** モックが呼ばれたことだけでは証明にならず、ユーザーに見える結果こそが重要です。
- 予測可能性を高めるため、テストでは **`staleTime: 0`** を使用する。
- メソッド単位ではなく、**1 つの振る舞いにつき 1 つのテスト**を書く。「ローディングを表示し、次にデータを表示する」と「失敗時にエラーを表示する」は 2 つの独立したテストです。
- 重要な正常系（ハッピーパス）には**統合テスト**を、エッジケースにはモックを使った単体テストを使用する。

## アンチパターン {#anti-patterns}

- **`fetch` を直接モックする。** クライアントのロジックを迂回してしまいます。代わりに `TestNetronProvider` を使用してください。
- **古いモックをテスト間で共有する。** 状態が漏れ出し、原因不明の失敗につながります。
- **実装の詳細をテストする。** 「`cache.set` を呼び出す」の検証は壊れやすく、「更新された値を表示する」の検証は堅牢です。
- **単体テストで実際のバックエンドを使う。** 遅く、不安定で、シードデータの投入も困難になります。実際のバックエンドは統合テストスイート専用にしてください。

## 関連項目 {#see-also}

- [netron-react](./react.md) — テスト対象のフック
- [マルチバックエンド](./multi-backend.md) — `MultiBackendProvider`
- [キャッシュ](./caching.md) — テスト向けの `staleTime` 調整
