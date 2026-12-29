---
sidebar_position: 4
id: "ja/frontend/netron/react"
slug: "/ja/docs/frontend/netron/react"
title: "netron-react バインディング"
description: "Netron RPC 向けの本番運用グレード React バインディング — 型安全なフック、マルチバックエンド、認証機能。"
locale: "ja"
canonicalId: "frontend/netron/react"
canonicalSha256: "3cd6cc73797288ad"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` は、[netron-browser](./browser.md) の上に構築された **オプションの React レイヤー** です。React 18+ / 19 向けのバインディングとして、クエリ・ミューテーション・サブスクリプション・無限クエリ用の型安全なフック、クエリおよびミューテーションキャッシュ、マルチバックエンドサポート、ルートガードを備えた認証システム、そして開発ツール用のスキャフォールディングを提供します。

> **フロントエンドで React を使用する場合のみインストールしてください。** Vue / Svelte / Solid / Angular / Lit / バニラ JS の場合は、[`netron-browser`](./browser.md) を直接使用し、各フレームワークのリアクティビティプリミティブで呼び出しをラップしてください。
>
> **`@omnitron-dev/titan/netron` のサーバーサイド Netron と混同しないでください** — あちらは Titan フレームワークの一部です。このパッケージは `netron-browser` を通じてサーバーと通信します。

React Server Component アプリケーションでは、プロバイダーをレンダリングするクライアントコンポーネント内で Netron クライアントを作成してください。公開パッケージのルート、フック、認証、および React テストのエントリポイントはクライアントディレクティブを保持しています。サーバーサイドコードは `@omnitron-dev/netron-react/cache` を直接インポートでき、CommonJS コンシューマーは ESM コンシューマーと同じ `@omnitron-dev/netron-protocol` のエクスポート（`TitanError`、`ErrorCode`、`isRetryableError`）を解決します。

`packages/netron-react/src/` に対して検証済みです（3 つすべてのクエリフック間でデータレイヤーのパリティが確保されており、外部のデータフェッチライブラリへの依存はありません）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` はピア依存関係（peer dependency）です — 両方インストールしてください。

## プロバイダー {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
    maxConcurrent: 16,               // QueryLimits default: 16 concurrent distinct reads
    maxQueued:     256,              // QueryLimits default: 256 queued reads before QueryCapacityError
  },
  defaults: {                        // applied to every query unless overridden
    staleTime:            30_000,
    cacheTime:            5 * 60_000,
    retry:                3,         // number | RetryConfig
    refetchOnWindowFocus: true,
    refetchOnReconnect:   true,
  },
  devTools: process.env.NODE_ENV === 'development',
});

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

`new NetronReactClient(config)` と `createNetronClient(config)` ファクトリは同じ React クライアントを返します。Netron WebSocket リスナーを持つエンドポイントには `'websocket'` を使用してください。React 専用のデフォルト値 `'auto'` はサーバー上で HTTP を初期化します。ブラウザでは HTTP を初期化する前に WebSocket ハンドシェイクを完了する必要があります。[トランスポート選択](./transports.md#react-transport-selection)を参照してください。

> 設定フィールド名は厳密です。`gcTime` ではなく `cacheTime` であり、`retry` はプレーンな数値 **または** `RetryConfig` オブジェクト（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）を受け取ります — `maxAttempts` というフィールドはありません。`defaults` は `{ queryOptions: … }` ではなくフラットなオブジェクトです。

## フックの概要 {#hooks-at-a-glance}

| フック | 形式 | 目的 |
| ---- | ---- | ------- |
| `useQuery` | スタンドアロンまたはプロキシ | サービスメソッドからのキャッシュ済みデータ取得 |
| `useSensitiveQuery` | スタンドアロン | `pagehide` / 非表示 / ブラー時に取り下げられ、SSR / デハイドレーションから除外され、復元を重複排除する閲覧単位のプライベート読み取り |
| `useMutation` | スタンドアロンまたはプロキシ | キャッシュ無効化 + 楽観的更新を伴う変更呼び出し |
| `useInfiniteQuery` | スタンドアロン | ページネーション / カーソルベースのクエリ |
| `useQueries` | スタンドアロン | 並列クエリ — 複数を同時に実行、オプションで `combine` を指定可能 |
| `useSubscription` | スタンドアロン | React のステートと同期するライブイベントサブスクリプション |
| `useService` | — | メソッドごとの `.call` / `.useQuery` / `.useMutation` を持つ型付きサービスプロキシ |
| `createServiceHook` | — | サービス名でカリー化された `useService` |

さらにコンテキストフックがあります：

| フック | 目的 |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | コンテキストから生のクライアントへアクセス |
| `useNetronConnection` | リアクティブな接続状態 |
| `useDefaults` | プロバイダーレベルのデフォルト値を読み取り |
| `useHydration` | SSR ハイドレーション状態 |

> **プロキシ形式 vs. スタンドアロン形式。** `useService` プロキシはメソッドごとに `.call`、`.useQuery`、`.useMutation` を公開します。`useInfiniteQuery`、`useQueries`、`useSubscription` は **スタンドアロンフック** です — プロキシ上のメソッドではありません。直接呼び出し、`queryKey` / `queryFn`（または `event`）を自身で構築してください。

## `useQuery` — 基本のデータ取得フック {#usequery--the-workhorse}

型付きプロキシ経由（推奨 — 位置引数の配列を渡し、プロキシが `queryKey` / `queryFn` を自動供給するためオプションではこれらを省略します）：

```tsx
import { useService } from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
  list(filter: UserFilter): Promise<User[]>;
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading, error, refetch } = users.getUser.useQuery([userId]);

  if (isLoading) return <Skeleton />;
  if (error)     return <ErrorCard error={error} onRetry={refetch} />;
  return <div>{data!.email}</div>;
}
```

スタンドアロン形式 — `queryKey` と `queryFn` を自身で指定します：

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

戻り値（`QueryResult<T>`）：

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:           TData | undefined;
  error:          TError | null;
  status:         'idle' | 'loading' | 'success' | 'error';
  isLoading:      boolean;
  isError:        boolean;
  isSuccess:      boolean;
  isIdle:         boolean;
  isFetching:     boolean;   // true also when refetching cached data
  isRefetching:   boolean;   // fetching while not in the initial load
  isStale:        boolean;
  isPreviousData: boolean;   // true while keepPreviousData carries a prior key over
  dataUpdatedAt:  number;
  errorUpdatedAt: number;
  refetch:        () => Promise<QueryResult<TData, TError>>;
  remove:         () => void; // drop this query from the cache
}
```

### クエリオプション {#query-options}

```tsx
users.getUser.useQuery([userId], {
  enabled:              userId != null,
  staleTime:            30_000,
  cacheTime:            5 * 60_000,
  refetchOnWindowFocus:        true,
  refetchOnReconnect:          true,
  refetchInterval:             60_000,   // number | false
  refetchIntervalInBackground: false,    // default false — skips hidden tabs
  retry:                       3,        // number | boolean | RetryConfig (capped at 10)
  retryDelay:           (attempt) => 2 ** attempt * 1000,
  select:               (user) => user.email,   // project/transform
  placeholderData:      previousData,
  initialData:          () => seedUser,
  keepPreviousData:     true,            // see below
  suspense:             false,           // see "Suspense + error boundaries"
  useErrorBoundary:     false,           // see "Suspense + error boundaries"
  onSuccess:            (user) => track('user.loaded'),
  onError:              (err)  => report(err),
  onSettled:            (user, err) => {},
});
```

`RetryConfig`（`retry` がオブジェクトの場合）：

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

リトライ回数のデフォルトは 3 回で、上限は `MAX_RETRIES = 10` にハードキャップされています。リトライ不可のエラー（`QueryCapacityError` を含む `retryable === false`）、アボート / キャンセルエラー、認証エラー、またはリトライ不可の HTTP ステータス（`ErrorCode.TOO_EARLY` およびリトライ可能コードを除く）が発生した場合、リトライは直ちに停止します。サーバーがリトライ待機時間（`retryAfterMs` または `details.retryAfter`）を返した場合、`fetchWithRetry` は `@omnitron-dev/netron-protocol` の `retryDelayFloorMs(err)` を使用して、バックオフ遅延とサーバー指定待機時間の大きい方を採用し、必要な待機時間が `maxDelay` またはタイマー上限（`2_147_483_647` ms）を超える場合は直ちに拒否します。インターバルポーリングはマウントされたオブザーバー間で `(cache, delay, queryKey)` ごとに 1 つの `setInterval` を共有し、`fetchStatus === 'fetching'` の間（キューに入れられた読み取りやリトライのバックオフ待機を含む）はティックをスキップし、`refetchIntervalInBackground: true` が設定されていない限り非表示タブでは一時停止します。

### キャッシュキー {#cache-key}

プロキシ形式ではキーは `[service, method, ...args]` になります。同じクエリを呼び出す 2 つのコンポーネントはデータを共有し、1 回のキャッシュ無効化で両方が更新されます。スタンドアロン形式では `queryKey` を直接指定します。

### `keepPreviousData` {#keeppreviousdata}

`queryKey` が変更されたとき（ページング、フィルタリング、選択の切り替え）、新しいキーの読み込み中にローディング状態へ空白化するのではなく、前のキーのデータを表示し続けます。引き継がれたレンダリングには `isPreviousData: true` のフラグが付きます：

```tsx
function UserPager({ id }: { id: string }) {
  const users = useService<UserService>('users');
  const { data, isPreviousData, isFetching } =
    users.getUser.useQuery([id], { keepPreviousData: true });

  return (
    <div style={{ opacity: isPreviousData ? 0.5 : 1 }}>
      {data?.email}
      {isFetching && <Spinner />}
    </div>
  );
}
```

新しいキーが解決されると `isPreviousData` は `false` に戻ります。`useQuery`、`useInfiniteQuery`、および `useQueries` のクエリ単位でサポートされています。アカウントや権限の境界をまたぐ場合は、未承認のビューを読み込んでいる間に前のプリンシパルのスナップショットが表示されないよう `keepPreviousData` を無効にしてください（[キャッシュ — アカウントと権限の境界](./caching.md#account-and-permission-boundaries)を参照）。

## `useSensitiveQuery` — 閲覧単位の機密読み取り {#usesensitivequery}

認証情報、リカバリーコード、ウォレット残高、その他非表示タブ・ナビゲーション・アクセス変更をまたいでメモリに残してはならない機密レコードを表示する場合は、`useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`（`@omnitron-dev/netron-react` および `@omnitron-dev/netron-react/hooks` からエクスポートされ、`@omnitron-dev/prism/netron` から `useNetronSensitiveQuery` として再エクスポート）を使用してください：

```tsx
import {
  useSensitiveQuery,
  useNetronClient,
  type SensitiveQueryOptions,
} from '@omnitron-dev/netron-react';

function RecoveryCodes({ visitId, sessionActive }: { visitId: string; sessionActive: () => boolean }) {
  const client = useNetronClient();
  const options: SensitiveQueryOptions<string[]> = {
    queryKey: ['account', 'recovery-codes'],
    queryFn: ({ signal }) => client.invoke('account', 'listRecoveryCodes', [], { signal }),
    visitKey: visitId,           // isolates this visit from earlier pending reads
    isSessionActive: sessionActive,
    clearOnWindowBlur: true,     // also withdraw on blur / missing document.hasFocus()
  };
  const { data, isLoading, refetch } = useSensitiveQuery(options);

  if (isLoading) return <Skeleton />;
  return <CodesList codes={data ?? []} onRefresh={() => void refetch()} />;
}
```

`SensitiveQueryOptions` は `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'` に加えて、`isSessionActive?: () => boolean`、`clearOnWindowBlur?: boolean`（デフォルト `false`）、および `visitKey?: string | number` を受け取ります。自動リトライ（`retry: false`）、ポーリング、`placeholderData`、`initialData`、`keepPreviousData`、`refetchOnWindowFocus`、および `refetchOnReconnect` は意図的に除外されています：

- **SSR および可視性バリア:** SSR 中、無効時、または非表示 / ブラー中はアイドル状態を返します（`QueryCache.dehydrate()` から自動的に除外されます）。`pagehide`、非表示の `visibilitychange`、または `blur`（`clearOnWindowBlur: true` の場合。`document.hasFocus()` によるブラー取りこぼし対策を含む）が発生すると、`flushSync` 経由で同期的にデータを取り下げ、プライベートキャッシュエントリを削除して保留中の読み取りをアボートします。`pagehide` バリアはオブザーバーのアンマウントや新しい閲覧をまたいで `pageshow` が到着するまで持続します。
- **閲覧単位およびキャッシュの分離:** ポリシー、ジェネレーション、および `visitKey` をキーとしたプライベートキャッシュ名前空間にエントリを保存し、同じパブリック `queryKey` を持つ通常の `useQuery` エントリから分離されます。また、マウント時に離脱中のリーダーからデータが引き継がれることはありません。パブリックの `remove`、`invalidate`、`cancelAll`、および 401/403 による失効は、そのパブリック `queryKey` に一致するすべてのアクティブな機密バリアントにも適用されます。
- **重複排除された復元と `refetch()`:** `pageshow` / 可視化 / フォーカスによって戻ると、`staleTime` に関わらず、キャッシュ、ポリシー、閲覧、およびキーごとに 1 回の共有された新しい読み取りがトリガーされます。`refetch()` を呼び出すと、共有しているオブザーバー全体で現在のプライベート結果が同期的に取り下げられ、再フェッチ前に以前の読み取りがアボートされます（リフレッシュに失敗すると `data` は `undefined` にクリアされます）。最後のアンマウント時には、完了済みの結果は直ちに期限切れになり、実行中の読み取りは React StrictMode の再接続のために 1 マイクロタスクだけ保持されます。

## `useMutation` — 書き込み操作 {#usemutation--for-writes}

プロキシ経由（`mutationFn` は自動的に供給され、`mutate` の引数がメソッドの引数になります）：

```tsx
function InviteForm() {
  const users  = useService<UserService>('users');
  const invite = users.invite.useMutation({
    onSuccess:         (newUser) => toast.success(`Invited ${newUser.email}`),
    invalidateQueries: [['users', 'list']],   // exact option name
  });

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      invite.mutate(new FormData(e.currentTarget).get('email') as string);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

`MutationResult` のフィールド：

| フィールド | 目的 |
| ----- | ------- |
| `mutate(variables)` | Fire-and-forget 型のミューテーション実行 |
| `mutateAsync(variables)` | 結果の `Promise` を返す |
| `isLoading` | 現在実行中（`isPending` **ではない**） |
| `isIdle` / `isSuccess` / `isError` | ステータスフラグ |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 結果、エラー、最後の変数 |
| `context` | `onMutate` から返された値 |
| `reset()` | ステータスをアイドル状態にリセット |

オプション：`mutationFn`（スタンドアロンのみ）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`、および `invalidateQueries: QueryKey[]`（成功時に無効化されます）。

### 楽観的更新 {#optimistic-updates}

直接の読み書き（`get` / `set`）を行うには `client.getQueryCache()` を通じてキャッシュにアクセスし、クライアント自体は `*Queries` ヘルパー（`cancelQueries`、`invalidateQueries`）を公開しています：

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    client.cancelQueries({ queryKey: key });   // QueryFilters, not a bare key
    const previous = cache.get<User>(key);
    if (previous) cache.set(key, { ...previous, ...newProfile });
    return { previous };
  },
  onError: (_err, _newProfile, context) => {
    if (context?.previous) cache.set(key, context.previous); // rollback
  },
  onSettled: () => {
    client.invalidateQueries({ queryKey: key });
  },
});
```

## `useSubscription` — リアルタイムデータ {#usesubscription--live-data}

`useSubscription` は **スタンドアロンのイベントベース** フックです（サービスプロキシ上のメソッドではありません）。WebSocket 経由で配信される名前付きサーバーイベントを購読します：

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, error } =
    useSubscription<Order>({
      event:  'orders.updated',
      filter: (o) => o.tier === 'pro',
      onData: (o) => console.log('new order', o.id),
    });

  return (
    <div>
      <Status connected={isConnected} />
      <OrderStream items={history} latest={data} />
    </div>
  );
}
```

`SubscriptionResult`：`data`（最新アイテム）、`history`（受信したアイテム、上限 100 件）、`isConnected`、`isSubscribed`、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。オプション：`event`（必須）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onError`、`onConnect`、`onDisconnect`。React サブスクリプションマネージャーは WebSocket の再接続後にイベントを再登録します。取りこぼしたイベントはサービスのカーソルまたは新しいスナップショットから復旧してください。

## `useInfiniteQuery` — ページネーション {#useinfinitequery--pagination}

スタンドアロンフックです。`queryKey`、型付き `pageParam` を受け取る `queryFn`、`getNextPageParam`、および `initialPageParam` を指定します：

```tsx
import { useInfiniteQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const {
  data,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  isPreviousData,
} = useInfiniteQuery<Page, NetronError, string | null>({
  queryKey:         ['feed', category],
  queryFn:          ({ pageParam, signal }) =>
                      client.invoke('feed', 'page', [category, pageParam], { signal }),
  initialPageParam: null,
  getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  maxPages:         10,            // optional cap; oldest pages drop out
  keepPreviousData: true,          // keep prior category's pages while switching
});

return (
  <>
    {data?.pages.flatMap(p => p.items).map(item => <Row key={item.id} {...item} />)}
    {hasNextPage && (
      <Button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
        Load more
      </Button>
    )}
  </>
);
```

`InfiniteQueryResult`：`data`（`{ pages, pageParams }`）、`fetchNextPage()` / `fetchPreviousPage()`、`hasNextPage` / `hasPreviousPage`、`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`、`status`、`isLoading` / `isError` / `isSuccess`、`isPreviousData`、`refetch()`。オプションでは `getPreviousPageParam`、`staleTime`、`cacheTime`、`enabled`、`retry`、`onSuccess(data)` / `onError` に加えて、`suspense`、`useErrorBoundary`、`keepPreviousData`（`useQuery` と同じセマンティクス）も受け付けます。

> 無限クエリ用の型（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）はパッケージルートからエクスポートされています。

## `useQueries` — 並列読み取り {#usequeries--parallel-reads}

スタンドアロンフックです。各エントリは（`{ service, method, args }` の形式ではなく）**完全なクエリ設定**（`queryKey` + `queryFn`、および任意のクエリ単位オプション）です。オプションの `combine` で結果をカスタム値に集約できます：

```tsx
import { useQueries, useNetronClient } from '@omnitron-dev/netron-react';

const client  = useNetronClient();
const results = useQueries({
  queries: userIds.map(id => ({
    queryKey:         ['users', 'getUser', id],
    queryFn:          ({ signal }) => client.invoke('users', 'getUser', [id], { signal }),
    keepPreviousData: true,
  })),
});

const users = results.map(r => r.data).filter(Boolean);
```

`combine` を使用する場合：

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

各エントリは `QueryObserverResult<T>`（`isPreviousData` を含む `QueryResult` と同じ形状）であり、すべてのクエリが並列で発行されます。`suspense`、`useErrorBoundary`、および `keepPreviousData` は **クエリ単位で** 尊重されます。

## Suspense とエラーバウンダリ {#suspense--error-boundaries}

`useSuspenseQuery` フックは **ありません**。Suspense は既存のフックの **オプション** です — `suspense: true` を設定すると、データ解決まで最も近い `<Suspense>` バウンダリがフォールバックを表示するように、実行中のフェッチをスローします：

```tsx
function UserName({ id }: { id: string }) {
  const users = useService<UserService>('users');
  // With suspense, data is guaranteed defined past this line.
  const { data } = users.getUser.useQuery([id], { suspense: true });
  return <span>{data!.name}</span>;
}

<Suspense fallback={<Skeleton />}>
  <UserName id={id} />
</Suspense>
```

`useErrorBoundary` はクエリエラーを `error` として返す代わりに、最も近い React エラーバウンダリへ再スローします。選択的にエスカレーションするための真偽値または述語関数 `(error) => boolean` を受け取ります：

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`suspense` と `useErrorBoundary` はどちらも `useQuery`、`useInfiniteQuery`、および `useQueries` のクエリ単位でサポートされています。（`suspense` が有効な場合、クエリエラーは自動的にエラーバウンダリへエスカレーションされます。）

## `useService` — 型付きプロキシ {#useservice--typed-proxy}

推奨されるエントリーポイントです。すべてのメソッドで `.call`、`.useQuery`、`.useMutation` を公開するプロキシを返します。

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

型はインポートしたインターフェースからそのまま流れ込むため、スキーマの同期やコード生成、型の乖離は発生しません。（`useInfiniteQuery`、`useQueries`、`useSubscription` はスタンドアロンで提供されています — それぞれのセクションを参照してください。）

### カスタムサービスフック {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` はサービス名でカリー化された `useService` であり、多くのコンポーネントが同じサービスにアクセスする場合に便利です。

## 認証 {#authentication}

`@omnitron-dev/netron-react/auth` は認証コンテキストとルートガードを提供します。`config` ブロックと、実際のサインイン（例: Netron の認証コアタスクの実行）を行い `AuthResult` を返す `onLogin` ハンドラーでプロバイダーを設定します。

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint:  '/auth/refresh',  // HTTP endpoint passed to AuthenticationClient
          logoutEndpoint:   '/auth/logout',   // HTTP endpoint passed to AuthenticationClient
          storage:          'local',          // 'local' | 'session' | 'memory'
          autoRefresh:      true,
          refreshThreshold: 5 * 60_000,
        }}
        onLogin={async (credentials) =>
          client.invoke('OmnitronAuth', 'signIn', [credentials])
        }
        onAuthenticated={(user) => track('auth.login', { id: user.id })}
      >
        <Routes />
      </AuthProvider>
    </NetronProvider>
  );
}

// In components — note login/logout (not signIn/signOut):
function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();
  if (!isAuthenticated) return <Button onClick={() => login({ /* creds */ })}>Sign in</Button>;
  return (
    <Menu>
      <MenuItem disabled>{user?.name ?? user?.id}</MenuItem>
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()` は `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` を返します。（`useUser`、`useIsAuthenticated`、`useAuthRequired` は便利なセレクターです。）`AuthProvider` は `AuthenticationClient` からの `cross-tab-sync` イベントをリッスンし、`AuthContext.roles` / `permissions` から `user.roles` および `user.permissions` を直接抽出します。

### ガード {#guards}

```tsx
// Render children only when authenticated; otherwise show `fallback`
// (and optionally redirect via `redirectTo`):
<AuthGuard fallback={<SignInPrompt />} redirectTo="/sign-in">
  <DashboardLayout />
</AuthGuard>

// Inverse — only for unauthenticated visitors:
<GuestGuard redirectTo="/">
  <SignInPage />
</GuestGuard>

// Role / permission gates:
<RoleGuard role="admin" fallback={<NotAllowed />}>
  <AdminPanel />
</RoleGuard>
<PermissionGuard permission="billing.write">
  <BillingControls />
</PermissionGuard>

// Lightweight conditional rendering:
<Show when={isAuthenticated}><AccountMenu /></Show>
<Hide when={isAuthenticated}><SignInButton /></Hide>
```

エクスポートされているガード: `AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`。

## マルチバックエンドのサポート {#multi-backend-support}

アプリケーションが複数の Netron サーバー（例: ID 管理用、メディア用、アナリティクス用など）と通信する場合は、（**netron-browser** の）`createMultiBackendClient` と `MultiBackendProvider` を組み合わせて使用します。

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

// `backends` keys → path prefixes under `baseUrl`; `routing`
// maps service-name patterns to a specific backend.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
    ],
  },
});

function App() {
  return (
    <MultiBackendProvider client={client}>
      <Routes />
    </MultiBackendProvider>
  );
}

// Use a specific backend:
function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

`MultiBackendClientOptions` では `defaultBackend` や `shared` ブロック（すべてのバックエンドに適用されるタイムアウト / ヘッダー / 認証設定）も指定できます。`routing` は `patterns` と明示的な `services` マップをサポートしています。

### バックエンド対応フック {#backend-aware-hooks}

| フック | 用途 |
| ------ | ---- |
| `useBackend(name)` | 名前で型付きバックエンドクライアントを取得します |
| `useBackendConnectionState(name)` | バックエンドごとの接続状態を取得します |
| `useBackendService(backend, service)` | 指定したバックエンドから型付きサービスを取得します |
| `useBackendQuery(backend, query)` | 指定したバックエンドに対してクエリを実行します |
| `useBackendMutation(backend, mutation)` | 指定したバックエンドに対してミューテーションを実行します |
| `useAllBackendsConnected()` | すべてのバックエンドが接続されている場合に true を返します |
| `useAnyBackendConnected()` | 少なくとも 1 つのバックエンドが接続されている場合に true を返します |

### バックエンド対応コンポーネント {#backend-aware-components}

単一の名前付きバックエンド、必須バックエンドのグループ、およびフェイルオーバーペアを使用した動作例については、[接続状態に応じたレンダリング](./multi-backend.md#connection-aware-rendering)を参照してください。

## 接続状態に応じたレンダリング（単一バックエンド） {#connection-aware-rendering-single-backend}

```tsx
import { ConnectionAware, RequireConnection } from '@omnitron-dev/netron-react';

function Dashboard() {
  return (
    <ConnectionAware connecting={<Spinner />} disconnected={<OfflineBanner />}
      error={(cause, reconnect) => <Disconnected error={cause} onReconnect={reconnect} />}>
      <RequireConnection fallback={<OfflineBanner />}>
        <SensitivePage />
      </RequireConnection>
    </ConnectionAware>
  );
}
```

## キャッシュ管理 {#cache-management}

**クライアント**は広範なキャッシュ操作を提供し、（`client.getQueryCache()` 経由で取得する）`QueryCache` はキーごとの読み書き操作を提供します。

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function AdminControls() {
  const client = useNetronClient();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh users
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users'] })}>
        Clear users cache
      </Button>
      <Button onClick={() => client.clear()}>
        Clear ALL cache
      </Button>
    </>
  );
}
```

クライアントのメソッド:

| メソッド | 効果 |
| -------- | ---- |
| `invalidateQueries(filters?)` | 一致するクエリを stale としてマークし、サブスクライブ中のコンポーネントで再フェッチを行います |
| `removeQueries(filters?)` | 一致するクエリをキャッシュから削除します |
| `cancelQueries(filters?)` | 実行中の一致するクエリを中断します |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | レンダリングせずにキャッシュをウォームアップします（実行中のクエリとは重複排除され、読み取りキューが満杯の場合はスキップされます） |
| `resetQueryScope()` / `getQueryScopeRevision()` | クエリとミューテーションのキャッシュをクリアしてスコープリビジョンをインクリメントし、`<NetronProvider>` が再接続せずにオブザーバーを再マウントできるようにします |
| `clear()` | すべてのキャッシュを破棄します |
| `getQueryCache()` / `getMutationCache()` | 基盤となるキャッシュを取得します（`getQueryCache().getReadStats()` は集計された読み取りアドミッションカウンターを返します） |
| `getQueryState(queryKey)` | クエリの完全な状態を読み取ります |
| `dehydrate()` / `hydrate(state)` | SSR 用です（下記参照） |

`QueryCache` のメソッド（`onMutate` 内での直接の読み書き用）:

| メソッド | 効果 |
| -------- | ---- |
| `get(queryKey)` | サブスクライブせずにキャッシュ済みデータを読み取ります |
| `set(queryKey, data, staleTime?)` | キャッシュに書き込みます |
| `invalidate(queryKey)` | 指定した 1 つのキーを stale としてマークします |
| `remove(queryKey)` | 指定した 1 つのキーを削除します |
| `findAll(filters?)` | 一致するクエリを一覧取得します |
| `cancelAll(filters?)` | 一致する実行中のクエリを中断します |
| `subscribe(queryKey, observer, cacheTime?)` | 低レベルの変更サブスクリプションを登録します |

フィルターは生のキー配列**ではなく**、`QueryFilters` オブジェクト（`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`）です。デフォルトではキーの部分一致が使用されます。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## SSR サポート {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

SSR モードを有効にするには、クライアント設定で `ssr: { enabled: true, dehydrateTimeout? }` を指定します。初回レンダリング時のハイドレーション不一致を回避する必要があるコンポーネント向けに、`useHydration()` がハイドレーションフラグを公開しています。また、`<NetronProvider>` は初回レンダリングからエフェクト実行までの間に発生するクエリスコープの変更に対して `dehydratedState` のハイドレーションを保護するため、認証やスコープのリセット後に古い SSR データが適用されることはありません。

## 状態管理 {#state-management}

`netron-react` には汎用的な状態管理ライブラリは**含まれていません**。（以前存在した非公開の `state/` アトムモジュールは削除されており、`@omnitron-dev/netron-react/state` サブパスは存在しません。）ローカルの UI 状態には React 標準のプリミティブを使用し、アプリケーションレベルのストアには `@omnitron-dev/prism/state` が提供する Prism の `createPrismStore` / `createPersistedStore`（バージョン認識永続化対応）の使用を推奨します。サーバー状態は別のストアではなく、クエリキャッシュで管理してください。

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **スキャフォールド済みですが、まだレンダリングされません。** `NetronDevtools` は現在 `null` をレンダリングするプレースホルダーです（パネルの完全な実装は保留中です）。`/devtools` サブパスからはロギングヘルパー（`setLogger`、`getLogger`、`setLogLevel`、`log`）や `DevToolsConfig` 型もエクスポートされています。現時点では視覚的な Devtools パネルには依存しないでください。

## テスト {#testing}

`@omnitron-dev/netron-react/test` はインメモリのテストプロバイダーとモックヘルパーを提供します（実際の WebSocket や fetch は使用しません）。

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'deleteUser', error: new Error('forbidden') },
      ],
      defaultDelay: 0,
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

`TestNetronProvider` は（そこからクライアントを構築する）`testConfig`、または `createTestClient` で独自に構築した `client` を受け取ります — `services` プロパティはありません。モックは `service.method` のペアで照合され、**静的な** `response` またはスローされた `error` で応答します。`delay` はモックごとに指定でき、`defaultDelay` がフォールバックになります。呼び出しごとの関数形式はないため、引数に応じて応答を変える必要があるモックは、ここではなく手動で構築したクライアントに実装してください。

`createMockService<T>(implementations)` は別のツールであり、**1 つ**の引数（動的な実装も可能なメソッド実装のオブジェクト）を受け取ります。サービスインスタンスが期待される箇所に注入するためのプレーンなスタブオブジェクトを返し、プロバイダーには何も登録しません。

フックのテストには、`createWrapper(client?, testConfig?)` が同じプロバイダーでラップされた `renderHook` ラッパーを返します。

その他にも、`createTestClient`、クエリヘルパー `waitForQuery` / `createQueryKey`、アサーションヘルパー `expectLoading` / `expectSuccess` / `expectError`、タイマーユーティリティ `advanceTimersAndFlush` / `nextTick` がエクスポートされています。

## サブパス {#subpaths}

このパッケージでは、以下のエントリーポイントが公開されています。

| サブパス | 内容 |
| -------- | ---- |
| `@omnitron-dev/netron-react` | ルート — クライアント、プロバイダー、すべてのフック（`useSensitiveQuery`、`SensitiveQueryOptions`）、キャッシュクラス（`QueryCapacityError`、`QueryLimits`）、マルチバックエンド、コンテキストフック |
| `@omnitron-dev/netron-react/hooks` | 個別のフック（`useQuery`、`useSensitiveQuery`、`useMutation` など） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、キーユーティリティ |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、ガード（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（プレースホルダー）+ ロギングヘルパー |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、テストユーティリティ |

`NetronReactClient`、`MultiBackendProvider`、マルチバックエンド用フック、および `useService` はすべて**ルート**エントリーから提供されており、`/core`、`/service`、`/multi-backend`、`/state` のようなサブパスはありません。

## ベストプラクティス {#best-practices}

- **生の `useQuery` よりも `useService` を優先する:** インターフェースから型が引き継がれるため、リファクタリングを安全に行えます。
- **バックエンドごとに 1 つのクライアントを使用する:** 長寿命のシングルトンとして扱ってください。レンダリングのたびに再作成すると、キャッシュと接続が破棄されます。
- **妥当な範囲で最も広いフィルターで無効化する:** 複数のビューに影響するミューテーションでは、共有される最も広いプレフィックスで `invalidateQueries({ queryKey })` を実行してください。
- **`select` を使ってスライスを抽出する:** `data` の一部のみが変更された場合の再レンダリングを削減できます。
- **ページングやフィルタリングには `keepPreviousData` を使用する:** キーが切り替わる際に UI が一瞬空になるのを防ぎます。
- **楽観的更新を活用する:** 高速なフィードバックを提供し、`onError` でロールバックし、`onSettled` で無効化を行います。
- **条件付きクエリには `enabled: false` を使用する:** コンポーネントからの早期リターンよりも優れています（キャッシュとフックの呼び出し順序が保持されます）。

## アンチパターン {#anti-patterns}

- **ループや条件分岐の中で `useQuery` を呼び出す:** React フックのルールに違反します。動的なセットには `useQueries` を使用してください。
- **クエリ結果をコンポーネントの state に保存する:** キャッシュ共有のメリットが失われます。代わりにキャッシュから直接読み取ってください。
- **`useSuspenseQuery` フックを探して使おうとする:** そのようなフックは存在しません。`useQuery` に `suspense: true` を渡してください。
- **`invalidateQueries` に生のキー配列を渡す:** 引数には `{ queryKey: [...] }` のような `QueryFilters` オブジェクトを受け取ります。
- **プロバイダーのリトライの上にカスタムリトライを重ねる:** リトライが二重になり、障害時の負荷を増幅させます。
- **ルートごとに `<MultiBackendProvider>` をマウントする:** アプリケーションレベルの状態であるため、ルート（root）に 1 回だけマウントしてください。
- **サーバーがイベントを発行しているのに `useSubscription` の代わりにポーリングを使用する:** サブスクリプションの方が低コストで応答性も高くなります。

## 関連項目 {#see-also}

- [netron-browser](./browser.md) — 基盤となるトランスポート層
- [キャッシング](./caching.md) — キャッシュの内部構造と無効化
- [SSR](./ssr.md) — サーバーレンダリングとハイドレーション
- [テスト](./testing.md) — テストプロバイダーとモック
- [マルチバックエンド](./multi-backend.md) — マルチサーバールーティング
- [Prism](../prism/index.md) — これらのフックと組み合わせて使用する UI コンポーネント
- [フロントエンド概要](../overview.md) — 3 つのパッケージの全体像
