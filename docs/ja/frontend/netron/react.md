---
sidebar_position: 4
id: "ja/frontend/netron/react"
slug: "/ja/docs/frontend/netron/react"
title: "netron-react（React バインディング）"
description: "Netron RPC 向けのプロダクション品質 React バインディング — 型安全なフック、マルチバックエンド、認証機能。"
locale: "ja"
canonicalId: "frontend/netron/react"
canonicalSha256: "03f0acc9acf86184"
---

# netron-react（React バインディング） {#netron-react}

`@omnitron-dev/netron-react` は、[netron-browser](./browser.md) の上に構築された**オプショナルな React レイヤー**です。React 18 以降 / 19 向けのバインディングとして、クエリ、ミューテーション、サブスクリプション、無限クエリ用の型安全なフック、クエリおよびミューテーションキャッシュ、マルチバックエンド対応、ルートガードを備えた認証システム、開発者ツール用スキャフォールディングを提供します。

> **フロントエンドで React を使用する場合のみインストールしてください。** Vue / Svelte / Solid / Angular / Lit / バニラ JS の場合は、[`netron-browser`](./browser.md) を直接使用し、各フレームワークのリアクティビティプリミティブで呼び出しをラップしてください。
>
> **サーバーサイドの Netron（`@omnitron-dev/titan/netron`）と混同しないでください。** そちらは Titan フレームワークの一部です。このパッケージは `netron-browser` を介してサーバーを利用します。

React Server Component アプリケーションでは、プロバイダーをレンダリングするクライアントコンポーネント内で Netron クライアントを作成してください。公開パッケージのルートエントリ、フック、認証、React テストエントリでは、クライアントディレクティブが保持されています。サーバーサイドのコードからは `@omnitron-dev/netron-react/cache` を直接インポートでき、CommonJS コンシューマーも ESM コンシューマーと同じ `@omnitron-dev/netron-protocol` のエクスポート（`TitanError`、`ErrorCode`、`isRetryableError`）を解決します。

`packages/netron-react/src/` に対して検証済みです（データレイヤーは 3 つのクエリフックすべてで機能が揃っており、外部のデータフェッチライブラリへの依存はありません）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` はピア依存関係（peer dependency）のため、両方をインストールしてください。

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

`new NetronReactClient(config)` と `createNetronClient(config)` ファクトリは、どちらも同じ React クライアントを返します。Netron WebSocket リスナーを持つエンドポイントには `'websocket'` を使用してください。React 専用のデフォルト値 `'auto'` は、サーバー上では HTTP を初期化します。ブラウザ上では、HTTP を初期化する前に WebSocket ハンドシェイクを完了する必要があります。詳細は[トランスポートの選択](./transports.md#react-transport-selection)を参照してください。

> 設定フィールド名は厳密です。`gcTime` ではなく `cacheTime` であり、`retry` には数値**または** `RetryConfig` オブジェクト（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）を指定します（`maxAttempts` というフィールドはありません）。`defaults` は `{ queryOptions: … }` のようなネストではなく、フラットなオブジェクトです。

## フックの概要 {#hooks-at-a-glance}

| フック | 形式 | 用途 |
| ---- | ---- | ------- |
| `useQuery` | スタンドアロンまたはプロキシ | サービスメソッドからのキャッシュ付きデータフェッチ |
| `useMutation` | スタンドアロンまたはプロキシ | 無効化と楽観的更新を伴う変更呼び出し |
| `useInfiniteQuery` | スタンドアロン | ページネーション / カーソルベースのクエリ |
| `useQueries` | スタンドアロン | 並列クエリ — 複数同時実行、任意の `combine` 指定可能 |
| `useSubscription` | スタンドアロン | React の状態と同期するライブイベントサブスクリプション |
| `useService` | — | メソッドごとに `.call` / `.useQuery` / `.useMutation` を持つ型付きサービスプロキシ |
| `createServiceHook` | — | サービス名でカリー化された `useService` |

コンテキスト用フック:

| フック | 用途 |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | コンテキストから生のクライアントを取得 |
| `useNetronConnection` | リアクティブな接続状態 |
| `useDefaults` | プロバイダーレベルのデフォルト設定を読み取り |
| `useHydration` | SSR ハイドレーション状態 |

> **プロキシ形式とスタンドアロン形式の違い。** `useService` プロキシは、メソッドごとに `.call`、`.useQuery`、`.useMutation` を公開します。`useInfiniteQuery`、`useQueries`、`useSubscription` は**スタンドアロンフック**であり、プロキシ上のメソッドではありません。これらを直接呼び出し、`queryKey` / `queryFn`（または `event`）を自身で組み立ててください。

## `useQuery` — 基本のデータ取得フック {#usequery--the-workhorse}

型付きプロキシ経由の呼び出し（推奨 — 位置引数の配列を渡し、プロキシが補完するためオプションでは `queryKey` / `queryFn` を省略します）:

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

スタンドアロン形式 — `queryKey` と `queryFn` を自身で指定します:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

戻り値（`QueryResult<T>`）の内容:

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

`RetryConfig`（`retry` にオブジェクトを指定する場合）:

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

リトライ回数のデフォルトは 3 回で、上限は `MAX_RETRIES = 10` に固定されています。リトライ不可エラー（`QueryCapacityError` を含む `retryable === false`）、アボート / キャンセルエラー、認証失敗、またはリトライ不可の HTTP ステータス（`ErrorCode.TOO_EARLY` およびリトライ可能コードを除く）が発生した場合、リトライは即座に停止します。サーバーがリトライ待機時間（`retryAfterMs` または `details.retryAfter`）を返した場合、バックオフ遅延とサーバー指定待機時間の大きい方が採用され、必要な待機時間が `maxDelay` またはタイマー上限（`2_147_483_647` ms）を超える場合は即座に拒否されます。インターバルポーリングではすでにフェッチ中のキーはスキップされ、`refetchIntervalInBackground: true` が設定されていない限り、非表示のタブでは一時停止します。

### キャッシュキー {#cache-key}

プロキシ形式では、キーは `[service, method, ...args]` になります。同じクエリを呼び出す 2 つのコンポーネントはデータを共有し、1 回のキャッシュ無効化で両方が再取得されます。スタンドアロン形式では `queryKey` を直接指定します。

### `keepPreviousData` {#keeppreviousdata}

`queryKey` が変更された際（ページング、フィルタリング、選択の切り替えなど）、新しいキーの読み込み中にローディング状態へ切り替えて画面を空にするのではなく、前のキーのデータを表示し続けます。引き継がれたレンダリングでは `isPreviousData: true` フラグが付きます:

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

新しいキーが解決されると `isPreviousData` は `false` に戻ります。`useQuery`、`useInfiniteQuery`、および `useQueries` の個別クエリでサポートされています。アカウントや権限の境界をまたぐ場合は、権限のないビューの読み込み中に以前のプリンシパルのスナップショットが表示されないよう、`keepPreviousData` を無効にしてください（[キャッシュ — アカウントと権限の境界](./caching.md#account-and-permission-boundaries)を参照）。

## `useMutation` — 書き込み操作用 {#usemutation--for-writes}

プロキシ経由の呼び出し（`mutationFn` は自動的に提供され、`mutate` の引数はメソッドの引数になります）:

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

`MutationResult` のフィールド:

| フィールド | 用途 |
| ----- | ------- |
| `mutate(variables)` | 結果を待たずに実行するミューテーション |
| `mutateAsync(variables)` | 結果の `Promise` を返す |
| `isLoading` | 現在実行中かどうか（`isPending` では**ありません**） |
| `isIdle` / `isSuccess` / `isError` | ステータスフラグ |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 結果、エラー、最後に渡した変数 |
| `context` | `onMutate` から返された値 |
| `reset()` | ステータスを idle にリセット |

オプション: `mutationFn`（スタンドアロンのみ）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`、および `invalidateQueries: QueryKey[]`（成功時に無効化）。

### 楽観的更新 {#optimistic-updates}

直接の読み取り・書き込み（`get` / `set`）を行うには `client.getQueryCache()` を通じてキャッシュにアクセスし、クライアント自体は `*Queries` ヘルパー（`cancelQueries`、`invalidateQueries`）を公開しています:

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

`useSubscription` は**スタンドアロンのイベントベース**フックです（サービスプロキシ上のメソッドではありません）。WebSocket 経由で配信される名前付きサーバーイベントを購読します:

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

`SubscriptionResult`: `data`（最新アイテム）、`history`（受信済みアイテム、最大 100 件）、`isConnected`、`isSubscribed`、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。オプション: `event`（必須）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onError`、`onConnect`、`onDisconnect`。React のサブスクリプションマネージャーは、WebSocket の再接続後にイベントを再登録します。取りこぼしたイベントは、サービスのカーソルまたは新しいスナップショットから復元してください。

## `useInfiniteQuery` — ページネーション {#useinfinitequery--pagination}

スタンドアロンフックです。`queryKey`、型付きの `pageParam` を受け取る `queryFn`、`getNextPageParam`、および `initialPageParam` を指定します:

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

`InfiniteQueryResult`: `data`（`{ pages, pageParams }`）、`fetchNextPage()` / `fetchPreviousPage()`、`hasNextPage` / `hasPreviousPage`、`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`、`status`、`isLoading` / `isError` / `isSuccess`、`isPreviousData`、`refetch()`。オプションでは `getPreviousPageParam`、`staleTime`、`cacheTime`、`enabled`、`retry`、`onSuccess(data)` / `onError` に加えて、`suspense`、`useErrorBoundary`、`keepPreviousData`（`useQuery` と同じセマンティクス）も受け付けます。

> 無限クエリ関連の型（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）はパッケージルートからエクスポートされています。

## `useQueries` — 並列読み取り {#usequeries--parallel-reads}

スタンドアロンフックです。各エントリは `{ service, method, args }` の形式ではなく、**完全なクエリ設定**（`queryKey` + `queryFn`、および任意の個別クエリオプション）になります。オプションの `combine` を使うと、結果を任意の値に集約できます:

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

`combine` を使用する場合:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

各エントリは `QueryObserverResult<T>`（`isPreviousData` を含む `QueryResult` と同じ形状）であり、すべてのクエリが並列に実行されます。`suspense`、`useErrorBoundary`、`keepPreviousData` は**クエリごと**に適用されます。

## Suspense とエラーバウンダリ {#suspense--error-boundaries}

`useSuspenseQuery` というフックは**ありません**。Suspense は既存のフックに対する**オプション**であり、`suspense: true` を設定すると実行中のフェッチが Promise をスローし、データが解決されるまで最も近い `<Suspense>` バウンダリがフォールバックを表示します:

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

`useErrorBoundary` は、クエリエラーを `error` として返す代わりに、最も近い React エラーバウンダリへ再スローします。真偽値、または選択的にエスカレーションするための述語関数 `(error) => boolean` を指定できます:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`suspense` と `useErrorBoundary` は、どちらも `useQuery`、`useInfiniteQuery`、および `useQueries` の個別クエリでサポートされています（`suspense` が有効な場合、クエリエラーは自動的にエラーバウンダリへエスカレーションされます）。

## `useService` — 型付きプロキシ {#useservice--typed-proxy}

推奨されるエントリポイントです。すべてのメソッドが `.call`、`.useQuery`、`.useMutation` を公開するプロキシを返します:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

インポートしたインターフェースから型がそのまま伝播するため、スキーマの同期、コード生成、型の乖離は発生しません。（`useInfiniteQuery`、`useQueries`、`useSubscription` はスタンドアロンのため、それぞれのセクションを参照してください。）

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

`@omnitron-dev/netron-react/auth` は認証コンテキストとルートガードを提供します。`config` ブロックと、実際のサインイン処理（例: Netron 認証コアタスクの実行）を行って `AuthResult` を返す `onLogin` ハンドラーを指定してプロバイダーを設定します:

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

`useAuth()` は `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` を返します（`useUser`、`useIsAuthenticated`、`useAuthRequired` は便利なセレクタです）。`AuthProvider` は `AuthenticationClient` からの `cross-tab-sync` イベントをリッスンし、`AuthContext.roles` / `permissions` から `user.roles` と `user.permissions` を直接抽出します。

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

## マルチバックエンド対応 {#multi-backend-support}

アプリが複数の Netron サーバー（例: 認証用、メディア用、分析用など）と通信する場合は、`createMultiBackendClient`（**netron-browser** からインポート）と `MultiBackendProvider` を組み合わせて使用します:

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

`MultiBackendClientOptions` では `defaultBackend` や `shared` ブロック（すべてのバックエンドに適用される timeout / headers / auth）も指定でき、`routing` は `patterns` と明示的な `services` マップをサポートしています。

### バックエンド対応フック {#backend-aware-hooks}

| フック | 用途 |
| ---- | ------- |
| `useBackend(name)` | 名前を指定して型付きバックエンドクライアントを取得 |
| `useBackendConnectionState(name)` | バックエンドごとの接続状態 |
| `useBackendService(backend, service)` | 特定のバックエンドから型付きサービスを取得 |
| `useBackendQuery(backend, query)` | 特定のバックエンドに対するクエリ |
| `useBackendMutation(backend, mutation)` | 特定のバックエンドに対するミューテーション |
| `useAllBackendsConnected()` | すべてのバックエンドが接続されている場合のみ true |
| `useAnyBackendConnected()` | 少なくとも 1 つのバックエンドが接続されている場合に true |

### バックエンド対応コンポーネント {#backend-aware-components}

単一の名前付きバックエンド、必須バックエンドのグループ、およびフェイルオーバーペアを用いた動作例については、[接続状態を認識したレンダリング](./multi-backend.md#connection-aware-rendering)を参照してください。

## 接続状態を考慮したレンダリング（単一バックエンド） {#connection-aware-rendering-single-backend}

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

**client** は広範なキャッシュ操作を提供し、`QueryCache`（`client.getQueryCache()` 経由）はキー単位の読み取り・書き込みを提供します。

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

クライアントのメソッド：

| メソッド | 効果 |
| ------ | ------ |
| `invalidateQueries(filters?)` | 一致するクエリを stale としてマークし、購読中のコンポーネントで再フェッチを実行します |
| `removeQueries(filters?)` | 一致するクエリをキャッシュから削除します |
| `cancelQueries(filters?)` | 実行中の一致するクエリを中止します |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | レンダリングせずにキャッシュを事前に温めます（実行中のリクエストと重複排除され、読み取りキューが満杯の場合はスキップされます） |
| `resetQueryScope()` / `getQueryScopeRevision()` | クエリおよびミューテーションのキャッシュをクリアし、スコープのリビジョンをインクリメントして、`<NetronProvider>` が再接続せずにオブザーバーを再マウントするようにします |
| `clear()` | すべてを削除します |
| `getQueryCache()` / `getMutationCache()` | 基盤となるキャッシュを取得します（`getQueryCache().getReadStats()` は読み取りアドミッションの集計カウンターを返します） |
| `getQueryState(queryKey)` | クエリの完全な状態を読み取ります |
| `dehydrate()` / `hydrate(state)` | SSR 用（後述） |

`QueryCache` のメソッド（`onMutate` 内での直接的な読み取り・書き込み用）：

| メソッド | 効果 |
| ------ | ------ |
| `get(queryKey)` | 購読せずにキャッシュ済みデータを読み取ります |
| `set(queryKey, data, staleTime?)` | キャッシュに書き込みます |
| `invalidate(queryKey)` | 1つのキーを stale としてマークします |
| `remove(queryKey)` | 1つのキーを削除します |
| `findAll(filters?)` | 一致するクエリを一覧取得します |
| `cancelAll(filters?)` | 一致する実行中のクエリを中止します |
| `subscribe(queryKey, observer, cacheTime?)` | 低レベルの変更購読を登録します |

フィルターには裸のキー配列**ではなく**、`QueryFilters` オブジェクト（`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`）を指定します。デフォルトではキーの部分一致が適用されます：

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

SSR モードを有効にするには、クライアント設定で `ssr: { enabled: true, dehydrateTimeout? }` を指定します。`useHydration()` は、初回レンダリング時にハイドレーションの不一致を避ける必要があるコンポーネント向けにハイドレーションフラグを公開します。また、`<NetronProvider>` は初回レンダリングからエフェクト実行までの間にクエリスコープが変更された場合の `dehydratedState` ハイドレーションをガードし、認証やスコープのリセット後に古い SSR データが適用されないようにします。

## 状態管理 {#state-management}

`netron-react` には汎用的な状態管理ライブラリは同梱されて**いません**。（以前に公開されていなかった `state/` アトムモジュールは削除されたため、`@omnitron-dev/netron-react/state` サブパスは存在しません。）ローカルの UI 状態には React 標準のプリミティブを使用し、アプリレベルのストアには `@omnitron-dev/prism/state` の `createPrismStore` / `createPersistedStore`（バージョン対応の永続化）を推奨します。サーバー状態は別のストアではなく、クエリキャッシュで管理してください。

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **スキャフォールド済みですが、まだレンダリングされません。** `NetronDevtools` は現在 `null` を返すプレースホルダーです（完全なパネルの実装は保留中です）。`/devtools` サブパスからはロギングヘルパー（`setLogger`、`getLogger`、`setLogLevel`、`log`）および `DevToolsConfig` 型もエクスポートされています。視覚的な devtools パネルにはまだ依存しないでください。

## テスト {#testing}

`@omnitron-dev/netron-react/test` は、インメモリのテスト用プロバイダーとモックヘルパーを提供します（実際の WebSocket や fetch は使用しません）：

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

`TestNetronProvider` は `testConfig`（そこからクライアントを構築します）または `createTestClient` で独自に構築した `client` を受け取ります（`services` プロパティはありません）。モックは `service.method` のペアで一致判定され、**静的な** `response` またはスローされる `error` で応答します。`delay` はモックごとに指定でき、`defaultDelay` がフォールバックとなります。呼び出しごとの関数形式はないため、引数に応じて応答を変える必要があるモックは、ここではなく手動で構築したクライアント側に配置してください。

`createMockService<T>(implementations)` は別のツールであり、メソッド実装のオブジェクト（動的でも可）を **1 つ**だけ引数に取ります。サービスインスタンスが期待される箇所に注入するためのプレーンなスタブオブジェクトを返しますが、プロバイダーへの登録は行いません。

フックのテストには、`createWrapper(client?, testConfig?)` を使用すると、同じプロバイダーでラップされた `renderHook` 用のラッパーが返されます。

このほか、`createTestClient`、クエリヘルパーの `waitForQuery` / `createQueryKey`、アサーションヘルパーの `expectLoading` / `expectSuccess` / `expectError`、およびタイマーユーティリティの `advanceTimersAndFlush` / `nextTick` もエクスポートされています。

## サブパス {#subpaths}

このパッケージは以下のエントリーポイントのみを公開しています：

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | ルート — クライアント、プロバイダー、全フック、キャッシュクラス（`QueryCapacityError`、`QueryLimits`）、マルチバックエンド、コンテキストフック |
| `@omnitron-dev/netron-react/hooks` | 単体のフック群（`useQuery`、`useMutation` など） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、キーユーティリティ |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、ガード（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（プレースホルダー）+ ロギングヘルパー |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、テストユーティリティ |

`NetronReactClient`、`MultiBackendProvider`、マルチバックエンドフック、および `useService` はすべて**ルート**エントリーから提供されており、`/core`、`/service`、`/multi-backend`、`/state` といったサブパスはありません。

## ベストプラクティス {#best-practices}

- **生の `useQuery` よりも `useService` を優先する。** インターフェースから型が伝播するため、リファクタリングが安全になります。
- **バックエンドごとにクライアントを 1 つにする。** 長寿命のシングルトンとして扱ってください。レンダリングごとに再生成するとキャッシュと接続が破棄されます。
- **妥当な範囲で最も広いフィルターで無効化する。** 複数のビューに影響するミューテーションでは、共有される最も広いプレフィックスで `invalidateQueries({ queryKey })` を呼び出すべきです。
- **`select` を使ってスライスを抽出する。** `data` の一部のみが変更された場合の再レンダリングを削減します。
- **ページングやフィルタリングには `keepPreviousData` を使う。** キーが切り替わる間に UI が一瞬空になるのを防ぎます。
- **オプティミスティック更新**で素早いフィードバックを提供し、`onError` でロールバックし、`onSettled` で無効化します。
- **条件付きクエリには `enabled: false` を使う。** コンポーネントから早期リターンするよりも優れています（キャッシュとフックの呼び出し順序が保持されます）。

## アンチパターン {#anti-patterns}

- **ループや条件分岐の中で `useQuery` を呼び出す。** React フックのルールに違反します — 動的なセットには `useQueries` を使用してください。
- **クエリ結果をコンポーネントの state に保存する。** キャッシュ共有の意味が失われます。代わりにキャッシュから読み取ってください。
- **`useSuspenseQuery` フックを探して使おうとする。** そのようなフックは存在しません — `useQuery` に `suspense: true` を渡してください。
- **`invalidateQueries` に裸のキー配列を渡す。** 引数には `QueryFilters` オブジェクト（`{ queryKey: [...] }`）を指定する必要があります。
- **プロバイダーのリトライの上に独自のリトライを重ねる。** 二重のリトライにより障害時の負荷が増幅されます。
- **ルートごとに `<MultiBackendProvider>` をマウントする。** これはアプリレベルの状態であるため、ルート（最上位）に 1 回だけマウントしてください。
- **サーバーがイベントを送信しているのに `useSubscription` ではなくポーリングを使う。** サブスクリプションの方が低コストで応答性も高くなります。

## 関連項目 {#see-also}

- [netron-browser](./browser.md) — 基盤となるトランスポート
- [キャッシュ](./caching.md) — キャッシュの内部構造と無効化
- [SSR](./ssr.md) — サーバーレンダリングとハイドレーション
- [テスト](./testing.md) — テスト用プロバイダーとモック
- [マルチバックエンド](./multi-backend.md) — マルチサーバールーティング
- [Prism](../prism/index.md) — これらのフックと組み合わせて使う UI コンポーネント
- [フロントエンド概要](../overview.md) — 3 パッケージの全体像
