---
sidebar_position: 4
id: "ja/frontend/netron/react"
slug: "/ja/docs/frontend/netron/react"
title: "netron-react（React バインディング）"
description: "Netron RPC 向けの本番品質 React バインディング — 型安全なフック、マルチバックエンド、認証機能を提供します。"
locale: "ja"
canonicalId: "frontend/netron/react"
canonicalSha256: "e114239e381a9887"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` は、[netron-browser](./browser.md) 上に構築された**オプションの React レイヤー**です。React 18+ / 19 向けのバインディングとして、クエリ、ミューテーション、サブスクリプション、無限クエリ用の型安全なフック、クエリおよびミューテーションキャッシュ、マルチバックエンドサポート、ルートガード付き認証システム、さらに devtools 向けのスキャフォールディングを提供します。

> **フロントエンドで React を使用する場合のみインストールしてください。** Vue / Svelte / Solid / Angular / Lit / バニラ JS の場合は、[`netron-browser`](./browser.md) を直接使用し、各フレームワークのリアクティビティプリミティブで呼び出しをラップしてください。
>
> **`@omnitron-dev/titan/netron` にあるサーバー側の Netron と混同しないでください。** そちらは Titan フレームワークの一部です。このパッケージは `netron-browser` を介してサーバーと通信します。

React Server Component アプリケーションでは、プロバイダーをレンダリングするクライアントコンポーネントの内部で Netron クライアントを作成してください。公開パッケージのルート、フック、認証、および React テストエントリではクライアントディレクティブが保持されています。サーバー側コードからは `@omnitron-dev/netron-react/cache` を直接インポートでき、CommonJS コンシューマーでも ESM コンシューマーと同じ `@omnitron-dev/netron-protocol` のエクスポート（`TitanError`、`ErrorCode`、`isRetryableError`）が解決されます。

`packages/netron-react/src/` に対して検証済みです（3 種類のクエリフックすべてでデータレイヤーのパリティが確保されており、外部のデータフェッチ依存関係はありません）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` は `netron-react` の直接の依存関係です（`AuthenticationClient` やトランスポートヘルパーを直接インポートする場合は、両方を明示的にインストールすることをおすすめします）。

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

`new NetronReactClient(config)` と `createNetronClient(config)` ファクトリは、どちらも同じ React クライアントを返します。Netron WebSocket リスナーを持つエンドポイントには `'websocket'` を使用してください。React 専用のデフォルト値 `'auto'` は、サーバー上では HTTP を初期化します。ブラウザ上では、HTTP を初期化する前に WebSocket ハンドシェイクを完了する必要があります。詳しくは[トランスポートの選択](./transports.md#react-transport-selection)をご覧ください。

> 設定フィールド名は厳密に定義されています。`gcTime` ではなく `cacheTime` であり、`retry` は数値単体**または** `RetryConfig` オブジェクト（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）を受け取ります — `maxAttempts` は存在しません。また、`defaults` は `{ queryOptions: … }` ではなくフラットなオブジェクトです。

## フック一覧 {#hooks-at-a-glance}

| フック | 形式 | 用途 |
| ---- | ---- | ---- |
| `useQuery` | スタンドアロンまたはプロキシ | サービスメソッドからのキャッシュ付きデータ取得 |
| `useSensitiveQuery` | スタンドアロン | `pagehide`/非表示/blur 時に取り下げ、SSR/デハイドレーションを除外し、復元を重複排除するビジットスコープのプライベート読み取り |
| `useMutation` | スタンドアロンまたはプロキシ | 無効化と楽観的更新を伴うミューテーション呼び出し |
| `useInfiniteQuery` | スタンドアロン | ページネーション / カーソルベースのクエリ |
| `useQueries` | スタンドアロン | 並列クエリ — 複数同時実行、オプションで `combine` を指定可能 |
| `useSubscription` | スタンドアロン | React の状態と同期するリアルタイムイベント購読 |
| `useService` | — | メソッドごとの `.call` / `.useQuery` / `.useMutation` を備えた型付きサービスプロキシ |
| `createServiceHook` | — | サービス名でカリー化された `useService` |

さらに、コンテキスト用フックもあります：

| フック | 用途 |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | コンテキストから生のクライアントへアクセス |
| `useNetronConnection` | リアクティブな接続状態 |
| `useDefaults` | プロバイダーレベルのデフォルト設定を読み取り |
| `useHydration` | SSR ハイドレーション状態 |

> **プロキシ形式とスタンドアロン形式の違い：** `useService` プロキシは、メソッドごとに `.call`、`.useQuery`、`.useMutation` を公開します。`useInfiniteQuery`、`useQueries`、`useSubscription` は**スタンドアロンフック**であり、プロキシ上のメソッドではありません。これらを直接呼び出し、`queryKey` / `queryFn`（または `event`）をご自身で構築してください。

## `useQuery` — 基本のデータ取得フック {#usequery--the-workhorse}

型付きプロキシ経由（推奨 — 位置引数の配列を渡し、プロキシが `queryKey`/`queryFn` を補完するためオプションではこれらを省略します）：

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

スタンドアロン形式 — `queryKey` + `queryFn` をご自身で指定します：

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

戻り値（`QueryResult<T>`）の内容：

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:             TData | undefined;
  error:            TError | null;
  status:           'idle' | 'loading' | 'success' | 'error';
  isLoading:        boolean;
  isError:          boolean;
  isSuccess:        boolean;
  isIdle:           boolean;
  isFetching:       boolean;   // true also when refetching cached data
  isRefetching:     boolean;   // fetching while not in the initial load
  isStale:          boolean;
  isPreviousData:   boolean;   // true while keepPreviousData carries a prior key over
  lastReadRevision: number;    // monotonic revision advancing once per accepted cache read
  isReadConfirmed:  boolean;   // true only when displayed value comes from an accepted read for this key
  dataUpdatedAt:    number;
  errorUpdatedAt:   number;
  refetch:          () => Promise<QueryResult<TData, TError>>;
  remove:           () => void; // drop this query from the cache
}
```

### 受理された読み取りの監視（`QueryRead`） {#observing-an-accepted-read}

`useQuery`、`useQueries`、`useInfiniteQuery`、`useSensitiveQuery` は `QueryRead`（`{ lastReadRevision, isReadConfirmed }`）を拡張します：

- `lastReadRevision` は `0` から始まり、すべてのオブザーバーにわたって受理されたキャッシュ読み取りごとに単調増加します（ペイロードやタイムスタンプが同一であっても進みます）。
- `isReadConfirmed` は、表示中の値が現在のキーに対する受理された読み取りに由来する場合にのみ `true` になります。バックグラウンド更新中は最初の失敗まで `true` のまま維持され、リトライバックオフ（`onBackoff`）、ローカルキャッシュ書き込み（`set`/`update`）、`invalidate`、エラー、選択エラー、`initialData`/`placeholderData`/`keepPreviousData`、ハイドレーション済み SSR スナップショット、または無効化された無限クエリへのページ追加時に即座にクリアされます。
- **パッシブな無効オブザーバー（`QueryObserverOptions`）：** `useQuery` と `useQueries` では、`queryFn` を指定**せずに** `{ queryKey, enabled: false }` を指定して、RPC 処理を発行せずに共有キーを監視できます（`queryFn` なしで `refetch()` を呼び出すと、現在確定しているスナップショットが返されます）。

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

`RetryConfig`（`retry` にオブジェクトを指定する場合）：

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

リトライのデフォルトは 3 回で、上限は `MAX_RETRIES = 10` に固定されています。リトライ不可能なエラー（`QueryCapacityError` を含む `retryable === false`）、アボート/キャンセルエラー、認証失敗、またはリトライ不可能な HTTP ステータス（`ErrorCode.TOO_EARLY` およびリトライ可能コードを除く）が発生した場合、リトライは即座に停止します。サーバーがリトライ待機ウィンドウ（`retryAfterMs` または `details.retryAfter`）を返した場合、`fetchWithRetry` は `@omnitron-dev/netron-protocol` の `retryDelayFloorMs(err)` を使用してバックオフ遅延とサーバー待機ウィンドウのうち大きい方を優先し、必要な待機時間が `maxDelay` またはタイマー上限（`2_147_483_647` ms）を超える場合は即座にリジェクトします。インターバルポーリングはマウント済みオブザーバー間で `(cache, delay, queryKey)` ごとに 1 つの `setInterval` を共有し、`fetchStatus === 'fetching'` の間（キューに入った読み取りやリトライバックオフ待機中を含む）はティックをスキップし、`refetchIntervalInBackground: true` が設定されていない限り非表示タブでは一時停止します。

### キャッシュキー {#cache-key}

プロキシ形式では、キーは `[service, method, ...args]` になります。同じクエリを呼び出す 2 つのコンポーネントはデータを共有し、1 回の無効化で両方が更新されます。スタンドアロン形式では、`queryKey` を直接指定します。

### `keepPreviousData` {#keeppreviousdata}

`queryKey` が変化した際（ページング、フィルタリング、選択の切り替えなど）、新しいキーの読み込み中にローディング状態へ空白化させるのではなく、前のキーのデータを表示し続けます。引き継がれたレンダーには `isPreviousData: true` フラグが付与されます：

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

新しいキーが解決されると `isPreviousData` は `false` に戻り、`previousDataRef` は `{ key, data, dataUpdatedAt }` をひとまとめに紐づけるため、キーのエラー、クライアント変更、またはキャッシュ削除時に古いデータは即座に破棄されます。`useQuery`、`useInfiniteQuery`、および `useQueries` のクエリ単位でサポートされています。アカウントや権限の境界をまたぐ場合は、未認可ビューの読み込み中に前のプリンシパルのスナップショットが表示されないよう `keepPreviousData` を無効にしてください（[キャッシング — アカウントと権限の境界](./caching.md#account-and-permission-boundaries)を参照）。

## `useSensitiveQuery` — ビジットスコープのプライベート読み取り {#usesensitivequery}

認証情報、リカバリーコード、ウォレット残高など、タブの非表示、画面遷移、またはアクセス権限の変更をまたいでメモリ内に残存させてはならない機密レコードを表示する場合は、`useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`（`@omnitron-dev/netron-react` および `@omnitron-dev/netron-react/hooks` からエクスポートされ、`@omnitron-dev/prism/netron` から `useNetronSensitiveQuery` として再エクスポートされています）を使用してください：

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

`SensitiveQueryOptions` は `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'` に加え、`isSessionActive?: () => boolean`、`clearOnWindowBlur?: boolean`（デフォルト `false`）、および `visitKey?: string | number` を受け取ります。自動リトライ（`retry: false`）、ポーリング、`placeholderData`、`initialData`、`keepPreviousData`、`refetchOnWindowFocus`、`refetchOnReconnect` は意図的に省略されています：

- **SSR と可視性バリア：** SSR 中、無効時、または非表示/フォーカス喪失中はアイドル状態を返します（`QueryCache.dehydrate()` からも自動的に除外されます）。`pagehide`、非表示の `visibilitychange`、または `blur`（`clearOnWindowBlur: true` の場合、`document.hasFocus()` による取りこぼし blur の強制検出を含む）が発生すると、`flushSync` を介して同期的にデータを取り下げ、プライベートキャッシュエントリを削除して、保留中の読み取りをアボートします。`pagehide` バリアは、オブザーバーのアンマウントや新しいビジットをまたいで `pageshow` が到着するまで持続します。
- **ビジットおよびキャッシュの分離：** ポリシー、世代、`visitKey` をキーとするプライベートキャッシュ名前空間にエントリを保存し、同じパブリック `queryKey` を持つ通常の `useQuery` エントリから分離され、マウント時に離脱中のリーダーからシードされることはありません。ただし、パブリックな `remove`、`invalidate`、`cancelAll`、および 401/403 失効処理は、そのパブリック `queryKey` に一致するすべてのアクティブな機密バリアントに到達します。
- **復元の重複排除と `refetch()`：** `pageshow` / 表示状態 / フォーカス復帰時には、`staleTime` に関係なくキャッシュ、ポリシー、ビジット、キーごとに 1 回の共有された新規読み取りがトリガーされます。`refetch()` を呼び出すと、共有しているすべてのオブザーバー間で現在のプライベート結果が同期的に取り下げられ、再フェッチ前に以前の読み取りがアボートされます（更新に失敗すると `data` は `undefined` にクリアされます）。最後のアンマウント時には、完了済みの結果は即座に失効し、実行中の読み取りは React StrictMode の再接続のために 1 マイクロタスクだけ保持されます。

## `useMutation` — 書き込み処理用フック {#usemutation--for-writes}

プロキシ経由の場合（`mutationFn` は自動的に補完され、`mutate` の引数はメソッドの引数タプル `TArgs` になります）：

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
      invite.mutate([new FormData(e.currentTarget).get('email') as string]);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

`MutationResult` のフィールド：

| フィールド | 用途 |
| ----- | ---- |
| `mutate(variables)` | ファイア・アンド・フォーゲットのミューテーション実行 |
| `mutateAsync(variables)` | 結果の `Promise` を返す |
| `isLoading` | 現在実行中（`isPending` では**ありません**） |
| `isIdle` / `isSuccess` / `isError` | ステータスフラグ |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 結果、エラー、直近の変数 |
| `context` | `onMutate` から返された値 |
| `reset()` | ステータスをアイドル状態へリセット |

オプション：`mutationFn`（スタンドアロンのみ）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`、および `invalidateQueries: QueryKey[]`（成功時に無効化されます）。

### 楽観的更新 {#optimistic-updates}

キャッシュには `client.getQueryCache()` を通じてアクセスし、直接の読み書き（`get` / `set`）を行えます。また、クライアント自体も `*Queries` ヘルパー（`cancelQueries`、`invalidateQueries`）を公開しています：

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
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

`useSubscription` は**スタンドアロンのイベントベース**フックです（サービスプロキシ上のメソッドではありません）。初回接続時および再接続時にネイティブの Netron ワイヤータスク（`CORE_TASK_SUBSCRIBE`、`CORE_TASK_UNSUBSCRIBE`、受信側の `CORE_TASK_EMIT`）を使用し、`<NetronProvider>`（`backend` は省略）および `<MultiBackendProvider>`（WebSocket バックエンド名を指定する `backend` を渡す）の両方の配下で動作し、サーバーの `emit` 引数をタプルとして配信します。

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, status, generation, gap, error } =
    useSubscription<[Order]>({
      event:  'orders.updated',
      // Under MultiBackendProvider, select the WebSocket backend: backend: 'streams',
      filter: ([o]) => o.tier === 'pro',
      onData: ([o]) => console.log('new order', o.id),
      onGap:  (reason) => console.warn('reconcile missed events:', reason), // 'disconnect' | 'buffer' | 'unconfirmed'
    });

  return (
    <div>
      <Status connected={isConnected} status={status} generation={generation} gap={gap} />
      <OrderStream items={history} latest={data?.[0]} />
    </div>
  );
}
```

`SubscriptionResult` には `data`（最新項目）、`history`（受信項目、最大 100 件）、`isConnected`、`isSubscribed`、`status`（`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`）、`generation`（接続ごとの単調増加カウンター）、`gap`（欠落イベントカウンター）、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()` が含まれます。オプションには `event`（必須）、`backend`（`MultiBackendProvider` 配下では必須、`NetronProvider` 配下では指定不可）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onGap(reason: SubscriptionGap)`、`onError`、`onConnect`、`onDisconnect` があります。

`isSubscribed` と `onConnect` は、**サーバーから `accepted` の応答（`null`/`undefined` または `{ success: true }`）を受け取った後にのみ**発火します。リモートからの拒否応答は `status: 'refused'` を設定し、トランスポートやタイムアウトのエラー、または不正なペイロードは `'unconfirmed'` を設定します。`resubscribe()` を呼び出すと、拒否または未確認状態のサブスクリプションをオンデマンドで再試行し、サブスクライブ解除を行うとバッファリングされたフックの更新がキャンセルされます。フォールバックの HTTP ポーリングを停止する前に、現在のバックエンド、イベント、アクセススコープ、`generation`、および `gap` に対する信頼できる読み取りを完了させてください。

## `useInfiniteQuery` — ページネーション {#useinfinitequery--pagination}

スタンドアロンフックです。`queryKey`、型付きの `pageParam` を受け取る `queryFn`、`getNextPageParam`、および `initialPageParam` を指定します。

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

`InfiniteQueryResult` には `data`（`{ pages, pageParams }`）、`fetchNextPage()` / `fetchPreviousPage()`、`hasNextPage` / `hasPreviousPage`、`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`、`status`、`isLoading` / `isError` / `isSuccess`、`isPreviousData`、`lastReadRevision`、`isReadConfirmed`、`refetch()` が含まれます。オプションには `getPreviousPageParam`、`staleTime`、`cacheTime`、`enabled`、`retry`、`onSuccess(data)` / `onError` に加え、`suspense`、`useErrorBoundary`、`keepPreviousData`（`useQuery` と同じセマンティクス）も指定できます。

> 無限クエリ関連の型（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）はパッケージのルートからエクスポートされています。

## `useQueries` — 並列読み取り {#usequeries--parallel-reads}

スタンドアロンフックです。各エントリは `{ service, method, args }` 形式ではなく、**完全なクエリ設定**（`queryKey` と `queryFn`、およびクエリごとの任意オプション）です。オプションの `combine` を使うと、複数の結果をカスタム値へと集約できます。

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

各エントリは `QueryObserverResult<T>` です（`isPreviousData`、`lastReadRevision`、`isReadConfirmed` を含む `QueryResult` と同じ形状であり、`queryFn` なしの受動的な `{ queryKey, enabled: false }` エントリも受け入れます）。すべてのクエリは並列で実行されます。`suspense`、`useErrorBoundary`、および `keepPreviousData` は**クエリごと**に適用されます。

## Suspense + Error Boundary {#suspense--error-boundaries}

`useSuspenseQuery` フックは**存在しません**。Suspense は既存のフックに対する**オプション**です。`suspense: true` を指定すると、フックは実行中のフェッチを throw し、データが解決されるまで最も近い `<Suspense>` 境界がフォールバックを表示するようになります。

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

`useErrorBoundary` は、クエリエラーを `error` として返す代わりに、最も近い React の Error Boundary へ再スローします。選択的なエスカレーションのために、真偽値または述語関数 `(error) => boolean` を受け取ります。

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`suspense` と `useErrorBoundary` の両方が、`useQuery`、`useInfiniteQuery`、および `useQueries` の各クエリでサポートされています（`suspense` が有効な場合、クエリエラーは自動的に Error Boundary へエスカレーションされます）。

## `useService` — 型付きプロキシ {#useservice--typed-proxy}

推奨されるエントリーポイントです。すべてのメソッドが `.call`、`.useQuery`、`.useMutation` を公開するプロキシを返します。

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

型はインポートされたインターフェースからそのまま伝播するため、スキーマ同期、コード生成、型形状のずれは発生しません。（`useInfiniteQuery`、`useQueries`、`useSubscription` はスタンドアロンフックです。それぞれのセクションを参照してください。）

### カスタムサービスフック {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` はサービス名でカリー化された `useService` であり、多くのコンポーネントが同じサービスを呼び出す場合に便利です。

## 認証 {#authentication}

`@omnitron-dev/netron-react/auth` は認証コンテキストとルートガードを提供します。**1 つ**の共有 `AuthenticationClient` を作成し、`NetronReactClient({ auth: { client: auth } })` と `<AuthProvider client={auth} ...>` の両方に渡してください。これにより、送信される RPC 呼び出しにセッショントークンが付与され、ログイン・ログアウト・アカウント切り替え時に `NetronReactClient` がキャッシュされたクエリをクリアします（共有の `client` なしで `config={...}` を渡すと、`AuthProvider` は `NetronReactClient` から分離されます）。

```tsx
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

const auth = new AuthenticationClient({
  refreshConfig:    { endpoint: '/auth/refresh' },
  logoutConfig:     { endpoint: '/auth/logout' },
  storage:          new LocalTokenStorage(), // or SessionTokenStorage / MemoryTokenStorage / NoopTokenStorage
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,
});

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
  auth:      { client: auth },
});

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        client={auth}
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

`useAuth()` は `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` を返します（`useUser`、`useIsAuthenticated`、`useAuthRequired` は便利なセレクタです）。`AuthProvider` は `AuthenticationClient` からの `cross-tab-sync` イベントをリッスンし、`user.roles` と `user.permissions` を `AuthContext.roles` / `permissions` から直接抽出します。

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

エクスポートされているガード：`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`。

## マルチバックエンドのサポート {#multi-backend-support}

アプリが複数の Netron サーバー（たとえば認証・ID 用、メディア用、アナリティクス用など）と通信する場合は、`createMultiBackendClient`（**netron-browser** から提供）と `MultiBackendProvider` を組み合わせて使用します。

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
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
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

`MultiBackendClientOptions` は `defaultBackend` と `shared` ブロック（すべてのバックエンドに適用されるタイムアウト、ヘッダー、認証設定）も受け付けます。`routing` は `patterns` と明示的な `services` マップをサポートしています。

### バックエンド対応フック {#backend-aware-hooks}

| フック | 目的 |
| ---- | ------- |
| `useBackend(name)` | 名前を指定して型付きバックエンドクライアントを取得します |
| `useBackendConnectionState(name)` | バックエンドごとの接続状態を取得します |
| `useBackendService(backend, service)` | 特定のバックエンドから型付きサービスを取得します |
| `useBackendQuery(backend, query)` | 特定のバックエンドに対してクエリを実行します |
| `useBackendMutation(backend, mutation)` | 特定のバックエンドに対してミューテーションを実行します |
| `useAllBackendsConnected()` | すべてのバックエンドが接続されている場合のみ true を返します |
| `useAnyBackendConnected()` | 少なくとも 1 つのバックエンドが接続されている場合に true を返します |

### バックエンド対応コンポーネント {#backend-aware-components}

単一の名前付きバックエンド、必須バックエンドのグループ、およびフェイルオーバーペアを使った動作例については、[接続状態に応じたレンダリング](./multi-backend.md#connection-aware-rendering)を参照してください。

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

**クライアント**は大まかなキャッシュ操作を公開し、`QueryCache`（`client.getQueryCache()` 経由で取得）はキーごとの読み取り/書き込みを公開します。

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
| `invalidateQueries(filters?)` | 一致するクエリを stale としてマークし、サブスクライブ中のコンポーネントに再フェッチさせます |
| `removeQueries(filters?)` | 一致するクエリをキャッシュから削除します |
| `cancelQueries(filters?)` | 実行中の一致するクエリを中断します |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | レンダリングせずにキャッシュを事前に温めます（実行中のリクエストと重複排除され、読み取りキューが満杯の場合はスキップされます） |
| `resetQueryScope()` / `getQueryScopeRevision()` | クエリキャッシュとミューテーションキャッシュをクリアし、スコープリビジョンをインクリメントして、再接続せずに `<NetronProvider>` がオブザーバーを再マウントするようにします |
| `clear()` | すべてを削除します |
| `getQueryCache()` / `getMutationCache()` | 基盤となるキャッシュを取得します（`getQueryCache().getReadStats()` は読み取り受け入れの集計カウンターを返します） |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | キャッシュされたデータを直接読み取るか、関数を使って更新します（`'queryUpdated'` を発行します） |
| `getQueryState(queryKey)` | クエリの完全な状態を読み取ります |
| `dehydrate()` / `hydrate(state)` | SSR 用です（下記参照） |

`QueryCache` のメソッド（`onMutate` 内での直接的な読み取り/書き込み用）：

| メソッド | 効果 |
| ------ | ------ |
| `get(queryKey)` | サブスクライブせずにキャッシュデータを読み取ります |
| `set(queryKey, data, staleTime?)` | キャッシュに書き込みます |
| `invalidate(queryKey)` | 1 つのキーを stale としてマークします |
| `remove(queryKey)` | 1 つのキーを削除します |
| `findAll(filters?)` | 一致するクエリを一覧表示します |
| `cancelAll(filters?)` | 実行中の一致するクエリを中断します |
| `subscribe(queryKey, observer, cacheTime?)` | 低レベルの変更サブスクリプションを行います |

フィルターには裸のキー配列**ではなく**、`QueryFilters` オブジェクト（`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`）を指定します。デフォルトでは部分的なキー一致が行われます。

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

`client.dehydrate()` および `client.hydrate(dehydratedState)` は追加の SSR フラグなしで直接動作します（`ssr.enabled` は現在未使用であり、`ssr.dehydrateTimeout` はまだ実装されていません）。`<NetronProvider>` に `dehydratedState` を渡すと、初回レンダリング時のハイドレーション不一致を回避する必要があるコンポーネント向けに `useHydration()` がハイドレーションフラグを公開します。また、`<NetronProvider>` は初回レンダリングからエフェクト実行までの間に発生するクエリスコープの変更に対して `dehydratedState` のハイドレーションを保護するため、認証リセットやスコープリセット後に古い SSR データが適用されることはありません。

## 状態管理 {#state-management}

`netron-react` には汎用的な状態管理ライブラリは**含まれていません**（以前存在した非公開の `state/` アトムモジュールは削除されており、`@omnitron-dev/netron-react/state` サブパスは存在しません）。ローカルな UI 状態には React 自身のプリミティブを使用し、アプリレベルのストアには `@omnitron-dev/prism/state` が提供する Prism の `createPrismStore` / `createPersistedStore`（バージョン対応の永続化機能付き）の使用を推奨します。サーバー状態は別のストアではなく、クエリキャッシュで管理してください。

## 開発者ツール（Devtools） {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **雛形のみ実装済み（未レンダリング）です。** `NetronDevtools` は現在 `null` を返すプレースホルダーです（完全なパネルの実装は未完了です）。`/devtools` サブパスからはロギングヘルパー（`setLogger`、`getLogger`、`setLogLevel`、`log`）および `DevToolsConfig` 型もエクスポートされています。視覚的な開発者ツールパネルにはまだ依存しないでください。

## テスト {#testing}

`@omnitron-dev/netron-react/test` には、インメモリのテストプロバイダーとモックヘルパーが含まれています（実際の WebSocket や fetch は使用しません）。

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

`TestNetronProvider` は `testConfig`（内部でクライアントを構築します）または `createTestClient` で独自に構築した `client` を受け取ります。`services` プロパティは存在しません。モックは `service.method` のペアで照合され、**静的な** `response` を返すか `error` をスローします。`delay` はモックごとに指定でき、`defaultDelay` がフォールバックとして使用されます。呼び出しごとに関数形式で応答を返す機能はないため、引数に応じて応答を変える必要があるモックは、ここではなく手動で構築したクライアントに配置してください。

`createMockService<T>(implementations)` は別のユーティリティであり、動的な実装を含めることができるメソッド実装オブジェクトを **1 つだけ**引数に取ります。サービスインスタンスが期待される場所に注入するためのプレーンなスタブオブジェクトを返しますが、プロバイダーへの登録は行いません。

フックのテスト用には、`createWrapper(client?, testConfig?)` が同じプロバイダーでラップした `renderHook` 用のラッパーを返します。

その他にも、`createTestClient`、クエリヘルパーの `waitForQuery` / `createQueryKey`、アサーションヘルパーの `expectLoading` / `expectSuccess` / `expectError`、タイマーユーティリティの `advanceTimersAndFlush` / `nextTick` がエクスポートされています。

## サブパス {#subpaths}

このパッケージは、以下のエントリーポイントのみを公開しています。

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | ルート — クライアント、プロバイダー、全フック（`useSensitiveQuery`、`SensitiveQueryOptions`）、`QueryRead`、`QueryObserverOptions`、`SubscriptionStatus`、`SubscriptionGap`、`SubscriptionObserver`、`SubscriptionReading`、キャッシュクラス（`QueryCapacityError`、`QueryLimits`）、マルチバックエンド、コンテキストフック |
| `@omnitron-dev/netron-react/hooks` | フック単体（`useQuery`、`useSensitiveQuery`、`useMutation` など） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、キーユーティリティ |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、各種ガード（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（プレースホルダー）およびロギングヘルパー |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、テストユーティリティ |

`NetronReactClient`、`MultiBackendProvider`、マルチバックエンド用フック、および `useService` はすべて**ルート**エントリーに含まれており、`/core`、`/service`、`/multi-backend`、`/state` といったサブパスは存在しません。

## ベストプラクティス {#best-practices}

- **生の `useQuery` よりも `useService` を優先して使用してください。** 型がインターフェースから伝播するため、リファクタリングが安全になります。
- **バックエンドごとにクライアントを 1 つ用意してください。** 長寿命のシングルトンとして扱ってください。レンダーのたびに再生成すると、キャッシュと接続が破棄されます。
- **妥当な範囲で最も広いフィルターを使って無効化してください。** 複数のビューに影響を与えるミューテーションでは、共通する最も広いプレフィックスで `invalidateQueries({ queryKey })` を呼び出す必要があります。
- **スライスの抽出には `select` を使用してください。** `data` の一部のみが変更された際の再レンダリングを減らせます。
- ページングやフィルタリングには **`keepPreviousData`** を使用し、キーの切り替え時に UI が一瞬空にならないようにしてください。
- 素早いフィードバックのために**楽観的更新**を行い、`onError` でロールバックし、`onSettled` で無効化してください。
- 条件付きクエリには **`enabled: false`** を使用してください。コンポーネントから早期リターンするよりも優れています（キャッシュとフックの呼び出し順序が保持されます）。

## アンチパターン {#anti-patterns}

- **ループや条件分岐の中で `useQuery` を呼び出すこと。** React フックのルールに反します。動的なセットには `useQueries` を使用してください。
- **クエリ結果をコンポーネントの状態（state）に保存すること。** キャッシュ共有の意味が失われるため、代わりにキャッシュから読み取ってください。
- **`useSuspenseQuery` フックを探して使おうとすること。** そのようなフックは存在しません。`useQuery` に `suspense: true` を渡してください。
- **`invalidateQueries` にキーの配列をそのまま渡すこと。** 引数には `{ queryKey: [...] }` のような `QueryFilters` オブジェクトを渡します。
- **プロバイダーのリトライに加えてカスタムのリトライを設定すること。** リトライが二重になり、障害時の負荷が増幅されます。
- **ルートごとに `<MultiBackendProvider>` をマウントすること。** これはアプリレベルの状態であるため、ルートで 1 度だけマウントしてください。
- サーバーがイベントを発行しているにもかかわらず **`useSubscription` の代わりにポーリングを使うこと。** サブスクリプションの方がコストが低く、応答性にも優れています。

## 関連項目 {#see-also}

- [netron-browser](./browser.md) — 基盤となるトランスポート
- [キャッシュ](./caching.md) — キャッシュの内部構造と無効化
- [SSR](./ssr.md) — サーバーレンダリングとハイドレーション
- [テスト](./testing.md) — テストプロバイダーとモック
- [マルチバックエンド](./multi-backend.md) — マルチサーバールーティング
- [Prism](../prism/index.md) — これらのフックと組み合わせて使用する UI コンポーネント
- [フロントエンド概要](../overview.md) — 3 つのパッケージの全体像
