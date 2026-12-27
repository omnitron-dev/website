---
sidebar_position: 4
id: "ja/frontend/netron/react"
slug: "/ja/docs/frontend/netron/react"
title: "netron-react（React バインディング）"
description: "Netron RPC 向けの本番対応 React バインディング — 型安全なフック、マルチバックエンド、認証機能を提供します。"
locale: "ja"
canonicalId: "frontend/netron/react"
canonicalSha256: "22a15d53de67f7b4"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` は、[netron-browser](./browser.md) の上に構築された**オプションの React レイヤー**です。React 18 以降および 19 向けのバインディングを提供し、クエリ・ミューテーション・サブスクリプション・無限クエリ用の型安全なフック、クエリおよびミューテーションキャッシュ、マルチバックエンドサポート、ルートガードを備えた認証システム、そして DevTools のスキャフォールディングが含まれています。

> **フロントエンドで React を使用する場合のみインストールしてください。** Vue / Svelte / Solid / Angular / Lit / バニラ JS の場合は、[`netron-browser`](./browser.md) を直接使用し、各フレームワークのリアクティビティプリミティブで呼び出しをラップしてください。
>
> **サーバーサイドの Netron（`@omnitron-dev/titan/netron`）と混同しないでください。** そちらは Titan フレームワークの一部です。本パッケージは `netron-browser` を介してサーバーを利用します。

React Server Components アプリケーションでは、プロバイダーをレンダリングするクライアントコンポーネント内で Netron クライアントを作成してください。公開パッケージのルート、フック、認証、および React テストの各エントリでは、クライアントディレクティブが保持されています。サーバーサイドのコードからは `@omnitron-dev/netron-react/cache` を直接インポートできます。

`packages/netron-react/src/` に対して検証済みです（3 つのクエリフックすべてでデータレイヤーのパリティが確保されており、外部のデータフェッチライブラリへの依存はありません）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` はピア依存関係（peer dependency）であるため、両方をインストールしてください。

## プロバイダー {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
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

`new NetronReactClient(config)` とファクトリー関数 `createNetronClient(config)` は同じ React クライアントを返します。Netron WebSocket リスナーを持つエンドポイントには `'websocket'` を使用してください。React 専用のデフォルトである `'auto'` は、サーバー上では HTTP を初期化します。ブラウザでは、HTTP を初期化する前に WebSocket ハンドシェイクを完了する必要があります。詳しくは[トランスポートの選択](./transports.md#react-transport-selection)を参照してください。

> 設定フィールド名は厳密です。`gcTime` ではなく `cacheTime` を使用し、`retry` には数値**または** `RetryConfig` オブジェクト（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）を指定します — `maxAttempts` は存在しません。`defaults` は `{ queryOptions: … }` ではなくフラットなオブジェクトです。

## フックの概要 {#hooks-at-a-glance}

| フック | 形式 | 目的 |
| ------ | ---- | ---- |
| `useQuery` | スタンドアロンまたはプロキシ | サービスメソッドからのキャッシュ付きデータ取得 |
| `useMutation` | スタンドアロンまたはプロキシ | 無効化と楽観的更新を伴う変更呼び出し |
| `useInfiniteQuery` | スタンドアロン | ページネーション／カーソルベースのクエリ |
| `useQueries` | スタンドアロン | 並列クエリ — 一度に多数を実行、任意の `combine` を指定可能 |
| `useSubscription` | スタンドアロン | React の状態と同期するライブイベント購読 |
| `useService` | — | メソッドごとに `.call` / `.useQuery` / `.useMutation` を持つ型付きサービスプロキシ |
| `createServiceHook` | — | サービス名でカリー化された `useService` |

コンテキスト用フックも用意されています:

| フック | 目的 |
| ------ | ---- |
| `useNetronClient` / `useNetronClientSafe` | コンテキストから生のクライアントへアクセス |
| `useNetronConnection` | リアクティブな接続状態 |
| `useDefaults` | プロバイダーレベルのデフォルト値を読み取り |
| `useHydration` | SSR ハイドレーション状態 |

> **プロキシとスタンドアロンの違い。** `useService` プロキシは、メソッドごとに `.call`、`.useQuery`、`.useMutation` を公開します。`useInfiniteQuery`、`useQueries`、`useSubscription` は**スタンドアロンフック**であり、プロキシ上のメソッドではありません。これらを直接呼び出し、`queryKey` / `queryFn`（または `event`）を自身で構築してください。

## `useQuery` — 主力フック {#usequery--the-workhorse}

型付きプロキシ経由での呼び出し（推奨 — 位置引数の配列を渡します。`queryKey`/`queryFn` はプロキシが提供するためオプションでは省略します）:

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

戻り値（`QueryResult<T>`）:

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
  refetchOnWindowFocus: true,
  refetchOnReconnect:   true,
  refetchInterval:      60_000,          // number | false
  retry:                3,               // number | boolean | RetryConfig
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

### キャッシュキー {#cache-key}

プロキシ形式では、キーは `[service, method, ...args]` となります。同じクエリを呼び出す 2 つのコンポーネントはデータを共有し、1 回の無効化で両方が更新されます。スタンドアロン形式では `queryKey` を直接指定します。

### `keepPreviousData` {#keeppreviousdata}

`queryKey` が変更された際（ページング、フィルタリング、選択の切り替えなど）、ローディング状態に切り替えて画面を空にするのではなく、新しいキーの読み込み中も前のキーのデータを表示し続けます。引き継がれたレンダリングには `isPreviousData: true` フラグが付与されます:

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

新しいキーの解決が完了すると、`isPreviousData` は `false` に戻ります。`useQuery`、`useInfiniteQuery`、および `useQueries` の個別クエリでサポートされています。

## `useMutation` — 書き込み操作 {#usemutation--for-writes}

プロキシ経由での呼び出し（`mutationFn` は自動的に提供され、`mutate` の引数がそのままメソッドの引数になります）:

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

| フィールド | 目的 |
| ---------- | ---- |
| `mutate(variables)` | 結果を待たない（fire-and-forget）ミューテーション実行 |
| `mutateAsync(variables)` | 結果の `Promise` を返す |
| `isLoading` | 現在実行中（`isPending` では**ありません**） |
| `isIdle` / `isSuccess` / `isError` | ステータスフラグ |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 結果、エラー、直近の変数 |
| `context` | `onMutate` から返された値 |
| `reset()` | ステータスをアイドル状態へリセット |

オプション: `mutationFn`（スタンドアロンのみ）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`、および `invalidateQueries: QueryKey[]`（成功時に無効化されます）。

### 楽観的更新 {#optimistic-updates}

直接の読み書き（`get` / `set`）を行うには `client.getQueryCache()` を介してキャッシュにアクセスし、クライアント自体は `*Queries` ヘルパー（`cancelQueries`、`invalidateQueries`）を公開しています:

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

## `useSubscription` — ライブデータ {#usesubscription--live-data}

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

`SubscriptionResult`: `data`（最新アイテム）、`history`（受信したアイテム、上限 100 件）、`isConnected`、`isSubscribed`、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。オプション: `event`（必須）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onError`、`onConnect`、`onDisconnect`。React サブスクリプションマネージャーは、WebSocket の再接続後にイベントを再登録します。取りこぼしたイベントは、サービスのカーソルまたは新しいスナップショットから復元してください。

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

> 無限クエリ関連の型（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）はパッケージのルートからエクスポートされています。

## `useQueries` — 並列読み取り {#usequeries--parallel-reads}

スタンドアロンフックです。各エントリは `{ service, method, args }` 形式ではなく、**完全なクエリ設定**（`queryKey` + `queryFn`、および任意のクエリごとのオプション）になります。オプションの `combine` を指定すると、結果をカスタム値に集約できます:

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

各エントリは `QueryObserverResult<T>`（`isPreviousData` を含む `QueryResult` と同じ形式）であり、すべてのクエリが並列に実行されます。`suspense`、`useErrorBoundary`、および `keepPreviousData` は**クエリごとに**尊重されます。

## Suspense とエラーバウンダリ {#suspense--error-boundaries}

`useSuspenseQuery` フックは**存在しません**。Suspense は既存フックの**オプション**として提供されており、`suspense: true` を設定すると、実行中のフェッチが throw され、データが解決されるまで直近の `<Suspense>` バウンダリがフォールバックを表示します:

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

`useErrorBoundary` は、クエリエラーを `error` として返す代わりに、直近の React エラーバウンダリへ再スローします。選択的なエスカレーションのために、真偽値または述語関数 `(error) => boolean` を受け取ります:

```tsx
useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => err.status >= 500,   // escalate only server errors
});
```

`suspense` と `useErrorBoundary` はどちらも、`useQuery`、`useInfiniteQuery`、および `useQueries` の個別クエリでサポートされています。（`suspense` が有効な場合、クエリエラーは自動的にエラーバウンダリへエスカレーションされます。）

## `useService` — 型付きプロキシ {#useservice--typed-proxy}

推奨されるエントリポイントです。すべてのメソッドが `.call`、`.useQuery`、`.useMutation` を公開するプロキシを返します:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

型はインポートしたインターフェースから直接伝播するため、スキーマの同期やコード生成、形状のドリフトは発生しません。（`useInfiniteQuery`、`useQueries`、`useSubscription` はスタンドアロンフックです — それぞれのセクションを参照してください。）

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

`@omnitron-dev/netron-react/auth` は、認証コンテキストとルートガードを提供します。`config` ブロックと、実際のサインインを実行して `AuthResult` を返す `onLogin` ハンドラー（例：Netron 認証の core-task の実行など）を用いてプロバイダーを設定します:

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint: 'OmnitronAuth.refreshSession',
          logoutEndpoint:  'OmnitronAuth.signOut',
          storage:         'local',           // 'local' | 'session' | 'memory'
          autoRefresh:     true,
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

`useAuth()` は `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` を返します。（`useUser`、`useIsAuthenticated`、`useAuthRequired` は便利なセレクターです。）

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

アプリケーションが複数の Netron サーバー（例：ID 管理用、メディア用、アナリティクス用など）と通信する場合は、`createMultiBackendClient`（**netron-browser** より提供）と `MultiBackendProvider` を使用します:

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

`MultiBackendClientOptions` では、`defaultBackend` や `shared` ブロック（すべてのバックエンドに適用されるタイムアウト／ヘッダー／認証）も指定できます。`routing` は `patterns` と明示的な `services` マップをサポートしています。

### バックエンド対応フック {#backend-aware-hooks}

| フック | 目的 |
| ------ | ---- |
| `useBackend(name)` | 名前で型付きバックエンドクライアントを取得 |
| `useBackendConnectionState(name)` | バックエンドごとの接続状態 |
| `useBackendService(backend, service)` | 特定のバックエンドから型付きサービスを取得 |
| `useBackendQuery(backend, query)` | 特定のバックエンドに対するクエリ |
| `useBackendMutation(backend, mutation)` | 特定のバックエンドに対するミューテーション |
| `useAllBackendsConnected()` | すべてのバックエンドが接続されている場合にのみ true |
| `useAnyBackendConnected()` | 少なくとも 1 つのバックエンドが接続されている場合に true |

### バックエンド対応コンポーネント {#backend-aware-components}

単一の名前付きバックエンド、必須バックエンドのグループ、およびフェイルオーバーペアを用いた実際の動作例については、[接続状態を意識したレンダリング](./multi-backend.md#connection-aware-rendering)を参照してください。

## 接続状態を意識したレンダリング（単一バックエンド） {#connection-aware-rendering-single-backend}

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

**クライアント**は大まかなキャッシュ操作を公開し、`QueryCache`（`client.getQueryCache()` 経由）はキー単位の読み取りおよび書き込みを公開します。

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
| `invalidateQueries(filters?)` | 一致するクエリを古い（stale）状態としてマークし、購読中のコンポーネントで再フェッチを実行します |
| `removeQueries(filters?)` | 一致するクエリをキャッシュから削除します |
| `cancelQueries(filters?)` | 実行中の一致するクエリを中断します |
| `prefetchQuery(queryKey, fetcher, { staleTime? })` | レンダリングせずにキャッシュを事前に温めます（実行中のクエリと重複排除されます） |
| `clear()` | すべて削除します |
| `getQueryCache()` / `getMutationCache()` | 基盤となるキャッシュを取得します |
| `getQueryState(queryKey)` | クエリの完全な状態を読み取ります |
| `dehydrate()` / `hydrate(state)` | SSR 用（後述を参照） |

`QueryCache` のメソッド（`onMutate` 内での直接の読み取り・書き込み用）：

| メソッド | 効果 |
| ------ | ------ |
| `get(queryKey)` | 購読せずにキャッシュされたデータを読み取ります |
| `set(queryKey, data, staleTime?)` | キャッシュに書き込みます |
| `invalidate(queryKey)` | 1 つのキーを古い（stale）状態としてマークします |
| `remove(queryKey)` | 1 つのキーを削除します |
| `findAll(filters?)` | 一致するクエリを一覧表示します |
| `cancelAll(filters?)` | 一致する実行中のクエリを中断します |
| `subscribe(queryKey, observer, cacheTime?)` | 低レベルの変更購読を行います |

フィルターは `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` 形式の `QueryFilters` オブジェクトであり、単なるキー配列では**ありません**。デフォルトでは部分的なキー一致が使用されます：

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

SSR モードを有効にするには、クライアント設定で `ssr: { enabled: true, dehydrateTimeout? }` を指定します。初回レンダリング時にハイドレーションの不一致を避ける必要があるコンポーネント向けに、`useHydration()` がハイドレーションフラグを公開しています。

## 状態管理 {#state-management}

`netron-react` には汎用的な状態管理ライブラリは同梱されて**いません**。（以前存在していた非公開の `state/` アトムモジュールは削除されており、`@omnitron-dev/netron-react/state` サブパスは存在しません。）ローカルの UI 状態には React 自身のプリミティブを使用し、アプリレベルのストアには `@omnitron-dev/prism/state` にある Prism の `createPrismStore` / `createPersistedStore`（バージョン対応の永続化機能付き）の使用を推奨します。サーバー状態は別のストアではなく、クエリキャッシュで管理してください。

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **スキャフォールド済みですが、まだレンダリングされません。** `NetronDevtools` は現在 `null` をレンダリングするプレースホルダーです（パネルの完全な実装は保留中です）。`/devtools` サブパスからはロギングヘルパー（`setLogger`、`getLogger`、`setLogLevel`、`log`）および `DevToolsConfig` 型もエクスポートされています。視覚的な devtools パネルにはまだ依存しないでください。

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

`TestNetronProvider` は `testConfig`（これをもとにクライアントを構築します）または `createTestClient` で独自に構築した `client` を受け取ります。`services` prop はありません。モックは `service.method` のペアで照合され、**静的な** `response` を返すか `error` をスローして応答します。`delay` はモックごとに設定でき、`defaultDelay` がフォールバック値となります。呼び出しごとの関数形式は用意されていないため、引数に応じて応答を変える必要があるモックは、ここではなく手動で構築したクライアント側に配置してください。

`createMockService<T>(implementations)` はこれとは別のツールで、メソッド実装を含むオブジェクトを **1 つ**だけ引数として受け取ります（この実装は動的なものにできます）。サービスインスタンスが期待される箇所に注入するためのプレーンなスタブオブジェクトを返しますが、プロバイダーへの登録は一切行いません。

フックのテスト用には、`createWrapper(client?, testConfig?)` が同じプロバイダーでラップされた `renderHook` 用ラッパーを返します。

このほか、`createTestClient`、クエリヘルパーの `waitForQuery` / `createQueryKey`、アサーションヘルパーの `expectLoading` / `expectSuccess` / `expectError`、タイマーユーティリティの `advanceTimersAndFlush` / `nextTick` もエクスポートされています。

## サブパス {#subpaths}

このパッケージが公開しているエントリーポイントは、厳密に以下のとおりです：

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | ルート — クライアント、プロバイダー、全フック、キャッシュクラス、マルチバックエンド、コンテキストフック |
| `@omnitron-dev/netron-react/hooks` | 単体のフック群（`useQuery`、`useMutation` など） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、キーユーティリティ |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、ガード群（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（プレースホルダー）+ ロギングヘルパー |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、テストユーティリティ |

`NetronReactClient`、`MultiBackendProvider`、マルチバックエンド用フック、および `useService` はすべて**ルート**エントリーに含まれています。`/core`、`/service`、`/multi-backend`、`/state` といったサブパスはありません。

## ベストプラクティス {#best-practices}

- **生の `useQuery` よりも `useService` を優先して使用してください。** インターフェースから型が推論されるため、リファクタリングが安全に行えます。
- **バックエンドごとに 1 つのクライアントを使用してください。** クライアントは長寿命のシングルトンとして扱ってください。レンダリングのたびに再生成すると、キャッシュと接続が破棄されます。
- **適切な範囲で最も広いフィルターを指定して無効化してください。** 複数のビューに影響するミューテーションでは、共通する最も広いプレフィックスで `invalidateQueries({ queryKey })` を呼び出すようにします。
- **`select` を使用して必要なスライスを抽出してください。** `data` の一部のみが変更された際の再レンダリングを削減できます。
- **ページングやフィルタリングには `keepPreviousData` を使用してください。** キーの切り替え時に UI が一瞬空になるのを防げます。
- **迅速なフィードバックのために楽観的更新（Optimistic updates）を活用してください。** `onError` でロールバックし、`onSettled` でキャッシュを無効化します。
- **条件付きクエリには `enabled: false` を使用してください。** コンポーネントからの早期リターンよりも優れています（キャッシュとフックの呼び出し順序が保持されます）。

## アンチパターン {#anti-patterns}

- **ループや条件分岐の中で `useQuery` を呼び出すこと。** React フックのルールに違反します。動的なセットには `useQueries` を使用してください。
- **クエリ結果をコンポーネントの状態（state）に保存すること。** キャッシュ共有のメリットが失われます。代わりにキャッシュから直接読み取ってください。
- **`useSuspenseQuery` フックを探して使おうとすること。** そのようなフックは存在しません。`useQuery` に `suspense: true` を渡してください。
- **`invalidateQueries` に単なるキー配列を渡すこと。** このメソッドは `{ queryKey: [...] }` のような `QueryFilters` オブジェクトを受け取ります。
- **プロバイダーのリトライの上に独自のリトライを重ねること。** リトライが二重になり、障害時の負荷を増幅させてしまいます。
- **ルートごとに `<MultiBackendProvider>` をマウントすること。** これはアプリレベルの状態であるため、ルート（最上位）で一度だけマウントしてください。
- **サーバーがイベントを発行しているのに `useSubscription` の代わりにポーリングを使うこと。** サブスクリプションの方がコストが低く、応答性にも優れています。

## 関連項目 {#see-also}

- [netron-browser](./browser.md) — 基盤となるトランスポート
- [キャッシュ](./caching.md) — キャッシュの内部構造と無効化
- [SSR](./ssr.md) — サーバーレンダリングとハイドレーション
- [テスト](./testing.md) — テスト用プロバイダーとモック
- [マルチバックエンド](./multi-backend.md) — マルチサーバールーティング
- [Prism](../prism/index.md) — これらのフックと組み合わせて使う UI コンポーネント
- [フロントエンド概要](../overview.md) — 3 つのパッケージの全体像
