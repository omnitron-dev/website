---
sidebar_position: 10
id: "ja/frontend/netron/testing"
slug: "/ja/docs/frontend/netron/testing"
title: "テスト"
description: "TestNetronProvider、統合テストのパターン、決定論的なフィクスチャ。"
locale: "ja"
canonicalId: "frontend/netron/testing"
canonicalSha256: "c8b484a3165e4eff"
---

# テスト {#testing}

netron-react には、実際のバックエンドなしでコンポーネントを動作させられるテスト用ユーティリティ（`@omnitron-dev/netron-react/test` 配下）が同梱されています。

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

実際のトランスポートは使用せず、`TestNetronProvider` は `mocks` 配列によって `invoke` がインターセプトされるテスト用クライアント（`createTestClient` 経由）を構築します。フック（`useQuery`、`useMutation`、`useService`）も本番と同じように動作します。

各モックエントリは `{ service, method, response?, error?, delay? }` の形式の `MockResponse` です。一致した呼び出しを reject させる場合は `error` を、レイテンシをシミュレートする場合は `delay` を指定します。

`TestNetronProvider` / `createTestClient` に関する主な注意点は以下のとおりです。
- `client` を省略すると、`TestNetronProvider` はレンダーのたびに**新しい** `createTestClient(testConfig)` を作成します。テスト中に再レンダーが発生し、クエリキャッシュの状態を保持したい場合は、安定した `client` prop を渡してください。
- `mocks` 内に重複した `service.method` エントリがあると、ルックアップマップ内で先のエントリが上書きされます（順次応答を返したい場合は、カスタムの `client.invoke` オーバーライドを使用してください）。
- `mock.delay` は `AbortSignal` を監視せず、`createTestClient` は `invoke` のみをインターセプトします（`subscribe` は対象外です。`client.subscribe(event, handler, observer?)` を直接モックする場合は、イベントを発行する前に `observer?.onStatus?.({ status: 'accepted', generation: 1 })` を呼び出してください）。

`@omnitron-dev/netron-react/test` は他にも、`createWrapper(client?, testConfig?)`（`renderHook` 用ラッパー）、`createQueryKey(...parts)`（先頭に `'test'` を付与して分離されたテストキー `['test', ...parts]` を返す関数）、およびクエリ状態ヘルパーである `expectLoading(result)`、`expectSuccess(result)`、`expectError(result)` をエクスポートしています。

## カスタムモックレスポンス {#custom-mock-responses}

`mocks` の各エントリは、1 つの `service.method` に対して**静的な** `response` を返します。引数に応じて分岐させたい場合は、クライアントの `invoke`（通常のメソッドです）をオーバーライドします。`createMockService` を使うと、ディスパッチ先となる非同期メソッド実装のオブジェクトを構築できます。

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

`createMockService(implementations)` は非同期メソッドのプレーンなオブジェクトを返します。プロバイダーに**自動的に**組み込まれるわけではないため、上記のように `invoke` 経由でディスパッチしてください（呼び出しをアサートできるように `vi.fn()` 実装を渡すこともできます）。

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

モックごとの `delay`（または `testConfig.defaultDelay`）を指定すると、レスポンスが確定する前の中間的なローディング状態をアサートできます。

## マルチバックエンドのテスト {#multi-backend-tests}

マルチバックエンドアプリでは、テストセットアップでモックのマルチバックエンドクライアントをラップした `MultiBackendProvider` を構築します。テスト用ユーティリティは単一クライアントのパスに焦点を当てており、マルチバックエンド用フック（`useBackendService` など）は渡された `<MultiBackendProvider>` からクライアントを読み取ります。

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

モッククライアントが満たす必要がある本番の `MultiBackendProvider` API については、[マルチバックエンド](./multi-backend.md)を参照してください。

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

`createTestClient(config?)` でクライアントを構築する際、`staleTime` や `cacheTime` などのクエリのデフォルト値は `config.defaults` 配下に渡します（`config.cache` ではありません。`config.cache` は `maxEntries`、`maxConcurrent`、`maxQueued` などの容量制限を設定するものです）。`staleTime: 0` を指定するとマウントのたびに再フェッチが行われるため、予期せぬキャッシュなしに「N 回フェッチされた」ことをアサートしたい場合に便利です。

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

ミューテーションが正しい引数で呼び出されたことをアサートするには、クライアントの `invoke` をスパイします（プロキシは `invoke(service, method, args)` を呼び出します）。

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

`useMutation` は、ミューテーションの実行中に `isLoading` を公開します（加えて `isSuccess` / `isError` / `data` も公開されます）。

## Suspense と Error Boundary のテスト {#suspense--error-boundary-tests}

Suspense を有効にするには `useQuery` に `suspense: true` オプションを指定します。これにより、フックは実行中のフェッチを最も近い `<Suspense>` にスローし、エラーを最も近い Error Boundary にエスカレートします。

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

より高い信頼性が必要な場合は、起動中の Titan 開発サーバーにテストを向けます。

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

omnitron デーモンの `test` スタックと並走させて実行します。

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

`vi.useFakeTimers()` が有効な場合は `vi.advanceTimersByTimeAsync(ms)` の使用を推奨します（レガシーの `advanceTimersAndFlush(ms)` および `nextTick()` ヘルパーは `setTimeout(..., 0)` を待機するため、`setTimeout` がモックされていると停止してしまいます。同様に、`waitForQuery(timeout)` もポーリングヘルパーではなく固定時間のタイマー遅延であるため、アサーションには Testing Library の `waitFor` / `findBy*` を使用してください）。

## ベストプラクティス {#best-practices}

- グローバルではなく**テストファイルごとにモックする**。テスト間でモックを共有すると、実行順序への依存が発生します。
- `it` ブロック間で共有する場合は、`beforeEach` で**モックをリセットする**（`vi.clearAllMocks()`）。
- **呼び出しと UI の両方をアサートする**。モックが呼ばれたことだけでは証明にならず、ユーザーに見える結果こそが重要です。
- テストの予測可能性を高めるため、**`staleTime: 0`** を指定する。
- メソッドごとではなく**振る舞いごとに 1 つのテストを書く**。「ローディング表示後にデータを表示する」と「失敗時にエラーを表示する」は 2 つの別々のテストです。
- クリティカルな正常系には**統合テスト**を、エッジケースにはモックを使ったユニットテストを使用する。

## アンチパターン {#anti-patterns}

- **`fetch` を直接モックする。** クライアントのロジックをバイパスしてしまいます。`TestNetronProvider` を使用してください。
- **古いモックをテスト間で共有する。** 状態が漏れ出し、原因不明の失敗を引き起こします。
- **実装の詳細をテストする。** 「`cache.set` が呼ばれる」というテストは壊れやすく、「更新後の値が表示される」というテストは堅牢です。
- **ユニットテストで実際のバックエンドを使う。** 低速で不安定になりやすく、シードデータの投入も困難です。統合テストスイートに限定してください。

## 関連項目 {#see-also}

- [netron-react](./react.md) — テスト対象のフック
- [マルチバックエンド](./multi-backend.md) — `MultiBackendProvider`
- [キャッシング](./caching.md) — テスト向けの `staleTime` 調整
