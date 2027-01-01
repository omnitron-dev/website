---
sidebar_position: 4
id: "ja/frontend/netron/react"
slug: "/ja/docs/frontend/netron/react"
title: "netron-react バインディング"
description: "Netron RPC 向けの本番対応 React バインディング — 型安全なフック、マルチバックエンド、認証機能を提供します。"
locale: "ja"
canonicalId: "frontend/netron/react"
canonicalSha256: "93eed083fb133c35"
---

# netron-react バインディング {#netron-react}

`@omnitron-dev/netron-react` は、[netron-browser](./browser.md) の上に構築された**オプションの React レイヤー**です。React 18 以降および 19 向けのバインディングを提供し、クエリ・ミューテーション・サブスクリプション・無限クエリ用の型安全なフック、クエリとミューテーションのキャッシュ、マルチバックエンド対応、ルートガードを備えた認証システム、そして DevTools 用のスキャフォールディングを備えています。

> **フロントエンドで React を使用している場合のみインストールしてください。** Vue / Svelte / Solid / Angular / Lit / バニラ JS の場合は、[`netron-browser`](./browser.md) を直接使用し、お使いのフレームワークのリアクティビティプリミティブで呼び出しをラップしてください。
>
> `@omnitron-dev/titan/netron` にある**サーバーサイドの Netron と混同しないでください**。そちらは Titan フレームワークの一部です。このパッケージは `netron-browser` を介してサーバーを利用します。

React Server Components（RSC）アプリケーションでは、プロバイダーをレンダリングするクライアントコンポーネント内で Netron クライアントを作成してください。公開パッケージのルート、フック、認証、および React テスト用のエントリーポイントでは、クライアントディレクティブが保持されています。サーバーサイドのコードからは `@omnitron-dev/netron-react/cache` を直接インポートでき、CommonJS の利用者も ESM の利用者と同じ `@omnitron-dev/netron-protocol` のエクスポート（`TitanError`、`ErrorCode`、`isRetryableError`）を解決できます。

`packages/netron-react/src/` に対して検証済みです（3 つのクエリフックすべてでデータレイヤーの機能が統一されており、外部のデータフェッチライブラリへの依存はありません）。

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

`new NetronReactClient(config)` とファクトリ関数 `createNetronClient(config)` は同じ React クライアントを返します。Netron WebSocket リスナーを備えたエンドポイントには `'websocket'` を指定してください。React 専用のデフォルト値 `'auto'` はサーバー側では HTTP を初期化します。ブラウザ環境では、HTTP を初期化する前に WebSocket ハンドシェイクを完了する必要があります。詳細は[トランスポートの選択](./transports.md#react-transport-selection)を参照してください。

> 設定フィールド名は厳密に指定する必要があります。`gcTime` ではなく `cacheTime` であり、`retry` は単なる数値**または** `RetryConfig` オブジェクト（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）を受け取ります（`maxAttempts` は存在しません）。また、`defaults` は `{ queryOptions: … }` のようなネスト形式ではなくフラットなオブジェクトです。

## フック一覧 {#hooks-at-a-glance}

| フック | 形式 | 用途 |
| ---- | ---- | ------- |
| `useQuery` | スタンドアロンまたはプロキシ | サービスメソッドからのキャッシュ付きデータ取得 |
| `useSensitiveQuery` | スタンドアロン | `pagehide`/hidden/blur 時に破棄され、SSR/デハイドレーションを除外し、復帰時の再取得を重複排除するビジットスコープのプライベート読み取り |
| `useMutation` | スタンドアロンまたはプロキシ | キャッシュ無効化と楽観的更新を伴う変更呼び出し |
| `useInfiniteQuery` | スタンドアロン | ページネーション／カーソルベースのクエリ |
| `useQueries` | スタンドアロン | 複数の並列クエリの同時実行（任意の `combine` 指定可） |
| `useSubscription` | スタンドアロン | React state に同期されるライブイベントのサブスクリプション |
| `useService` | — | メソッドごとの `.call` / `.useQuery` / `.useMutation` を持つ型付きサービスプロキシ |
| `createServiceHook` | — | サービス名をカリー化した `useService` |

さらにコンテキスト用フックも用意されています:

| フック | 用途 |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | コンテキストから生のクライアントへアクセス |
| `useNetronConnection` | リアクティブな接続状態 |
| `useDefaults` | プロバイダーレベルのデフォルト設定の読み取り |
| `useHydration` | SSR ハイドレーション状態 |

> **プロキシ形式とスタンドアロン形式の違い:** `useService` プロキシは、メソッドごとに `.call`、`.useQuery`、`.useMutation` を公開します。一方、`useInfiniteQuery`、`useQueries`、`useSubscription` は**スタンドアロンフック**であり、プロキシ上のメソッドではありません。直接呼び出し、`queryKey` / `queryFn`（または `event`）を自身で構築して指定してください。

## `useQuery` — 中核となるフック {#usequery--the-workhorse}

型付きプロキシ経由の呼び出し（推奨 — 位置引数の配列を渡し、プロキシが `queryKey`/`queryFn` を自動供給するためオプションでは省略します）:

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

`useQuery`、`useQueries`、`useInfiniteQuery`、および `useSensitiveQuery` は `QueryRead`（`{ lastReadRevision, isReadConfirmed }`）を拡張します:

- `lastReadRevision` は `0` から始まり、すべてのオブザーバーを横断して受理されたキャッシュ読み取りごとに 1 回ずつ単調増加します（ペイロードやタイムスタンプが同一であっても増加します）。
- `isReadConfirmed` は、表示中の値が現在のキーに対して受理された読み取りに由来する場合にのみ `true` になります。バックグラウンド更新中は最初の失敗が発生するまで `true` を維持しますが、リトライのバックオフ（`onBackoff`）、ローカルキャッシュへの書き込み（`set`/`update`）、`invalidate`、エラー、選択（`select`）エラー、`initialData`/`placeholderData`/`keepPreviousData` の使用、ハイドレートされた SSR スナップショット、または無効化済みの無限クエリへのページ追加時には即座にクリアされます。
- **パッシブな無効化オブザーバー（`QueryObserverOptions`）:** `useQuery` と `useQueries` では、RPC 処理を発行せずに共有キーを監視するため、`queryFn` **なし**の `{ queryKey, enabled: false }` が許可されています（`queryFn` なしで `refetch()` を呼ぶと、現在コミットされているスナップショットが返されます）。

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

リトライ回数はデフォルトで 3 回、上限は `MAX_RETRIES = 10` に固定されています。リトライ不可能なエラー（`QueryCapacityError` を含む `retryable === false`）、中断／キャンセルエラー、認証失敗、またはリトライ対象外の HTTP ステータス（`ErrorCode.TOO_EARLY` およびリトライ可能コード以外）が発生した場合は即座にリトライを停止します。サーバーがリトライ待機時間（`retryAfterMs` または `details.retryAfter`）を返した場合、`fetchWithRetry` は `@omnitron-dev/netron-protocol` の `retryDelayFloorMs(err)` を使用してバックオフ遅延とサーバー指定時間のどちらか大きい方を採用し、必要な待機時間が `maxDelay` またはタイマー上限（`2_147_483_647` ms）を超える場合は即座に reject します。インターバルポーリングではマウント中のオブザーバー間で `(cache, delay, queryKey)` ごとに 1 つの `setInterval` を共有し、`fetchStatus === 'fetching'` の間（キュー待ちの読み取りやリトライのバックオフ待機中を含む）はティックをスキップします。また、`refetchIntervalInBackground: true` が設定されていない限り、非表示のタブでは一時停止します。

### キャッシュキー {#cache-key}

プロキシ形式では、キーは `[service, method, ...args]` となります。同じクエリを呼び出す 2 つのコンポーネントはデータを共有し、1 回の無効化（invalidation）で両方が更新されます。スタンドアロン形式では、`queryKey` を直接指定します。

### `keepPreviousData` {#keeppreviousdata}

`queryKey` が変更された際（ページング、フィルタリング、選択切り替えなど）、ローディング状態に切り替えて画面を空にするのではなく、新しいキーの読み込み中も前のキーのデータを表示し続けます。引き継がれたレンダリングには `isPreviousData: true` フラグが付与されます:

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

新しいキーが解決されると `isPreviousData` は `false` に戻り、`previousDataRef` が `{ key, data, dataUpdatedAt }` をひとまとめに紐づけることで、キーのエラー、クライアント変更、またはキャッシュ削除時に古いデータが即座に取り消されます。`useQuery`、`useInfiniteQuery`、および `useQueries` の個別クエリでサポートされています。アカウントや権限の境界をまたぐ場合は、認可されていないビューの読み込み中に以前のプリンシパルのスナップショットが表示されないよう、`keepPreviousData` を無効にしてください（[キャッシュ — アカウントと権限の境界](./caching.md#account-and-permission-boundaries)を参照）。

## `useSensitiveQuery` — ビジットスコープのプライベート読み取り {#usesensitivequery}

認証情報、リカバリーコード、ウォレット残高など、タブの非表示化、ページ遷移、アクセス権の変更をまたいでメモリ上に残してはならない機密レコードを表示する場合は、`useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`（`@omnitron-dev/netron-react` および `@omnitron-dev/netron-react/hooks` からエクスポートされ、`@omnitron-dev/prism/netron` からは `useNetronSensitiveQuery` として再エクスポート）を使用してください:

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

`SensitiveQueryOptions` は `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'` に加えて、`isSessionActive?: () => boolean`、`clearOnWindowBlur?: boolean`（デフォルト `false`）、および `visitKey?: string | number` を受け取ります。自動リトライ（`retry: false`）、ポーリング、`placeholderData`、`initialData`、`keepPreviousData`、`refetchOnWindowFocus`、および `refetchOnReconnect` は意図的に除外されています:

- **SSR と可視性バリア:** SSR 中、無効化時、または非表示／フォーカス喪失（blurred）時にはアイドル状態を返します（`QueryCache.dehydrate()` からも自動的に除外されます）。`pagehide`、非表示への `visibilitychange`、または `blur`（`clearOnWindowBlur: true` の場合、`document.hasFocus()` による取りこぼし防止を含む）が発生すると、`flushSync` を介して同期的にデータを取り下げ、プライベートキャッシュエントリを削除して保留中の読み取りを中断します。`pagehide` バリアは `pageshow` が到着するまで、オブザーバーのアンマウントや新しいビジットをまたいで持続します。
- **ビジットとキャッシュの分離:** エントリはポリシー、世代（generation）、および `visitKey` をキーとするプライベートキャッシュ名前空間に保存され、同じパブリック `queryKey` を持つ通常の `useQuery` エントリとは分離されます。マウント時に離脱中のリーダーからシードされることもありません。一方で、パブリックな `remove`、`invalidate`、`cancelAll`、および 401/403 による失効処理は、そのパブリック `queryKey` に一致するすべてのアクティブな機密バリアントに適用されます。
- **重複排除された復元と `refetch()`:** `pageshow` / visible / focus によって復帰すると、`staleTime` に関係なくキャッシュ・ポリシー・ビジット・キーの組み合わせごとに 1 回だけ共有の最新読み取りがトリガーされます。`refetch()` を呼び出すと、共有しているすべてのオブザーバー間で現在のプライベート結果が同期的に取り下げられ、再取得の前に以前の読み取りが中断されます（再取得に失敗した場合、`data` は `undefined` にクリアされます）。最後のアンマウント時には完了済みの結果は即座に失効し、実行中の読み取りのみ React StrictMode の再接続に備えて 1 マイクロタスク分保持されます。

## `useMutation` — 書き込み用フック {#usemutation--for-writes}

プロキシ経由の呼び出し（`mutationFn` は自動的に供給され、`mutate` の引数はそのままメソッドの引数になります）:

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
| `mutate(variables)` | 結果を受け取らない（fire-and-forget）ミューテーション実行 |
| `mutateAsync(variables)` | 結果の `Promise` を返すミューテーション実行 |
| `isLoading` | 現在実行中かどうか（`isPending` では**ありません**） |
| `isIdle` / `isSuccess` / `isError` | ステータスフラグ |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 結果、エラー、最後の引数変数 |
| `context` | `onMutate` から返された値 |
| `reset()` | ステータスをアイドル状態へリセット |

オプション: `mutationFn`（スタンドアロン形式のみ）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`、および `invalidateQueries: QueryKey[]`（成功時に無効化されます）。

### 楽観的更新 {#optimistic-updates}

キャッシュの直接の読み書き（`get` / `set`）は `client.getQueryCache()` を介して行い、クライアント自体は `*Queries` ヘルパー（`cancelQueries`、`invalidateQueries`）を公開しています:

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

`useSubscription` は**スタンドアロンのイベントベース**フックです（サービスプロキシ上のメソッドではありません）。初回接続および再接続時にネイティブの Netron ワイヤータスク（`CORE_TASK_SUBSCRIBE`、`CORE_TASK_UNSUBSCRIBE`、受信側の `CORE_TASK_EMIT`）を使用し、`<NetronProvider>`（`backend` は省略）と `<MultiBackendProvider>`（WebSocket バックエンド名を指定して `backend` を渡す）の両方で動作し、サーバーの `emit` 引数をタプルとして配信します:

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

`SubscriptionResult` のプロパティ: `data`（最新アイテム）、`history`（受信アイテム一覧、上限 100 件）、`isConnected`、`isSubscribed`、`status`（`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`）、`generation`（接続ごとの単調増加カウンター）、`gap`（欠損イベントカウンター）、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。オプション: `event`（必須）、`backend`（`MultiBackendProvider` 配下では必須、`NetronProvider` 配下では指定不可）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onGap(reason: SubscriptionGap)`、`onError`、`onConnect`、`onDisconnect`。

`isSubscribed` と `onConnect` は、**サーバーから `accepted` 応答（`null`/`undefined` または `{ success: true }`）を受信した後にのみ**発火します。リモートから拒否応答が返された場合は `status: 'refused'` が設定され、トランスポート／タイムアウトエラーや無効なペイロードの場合は `'unconfirmed'` が設定されます。`resubscribe()` を呼び出すと拒否または未確認のサブスクリプションをオンデマンドで再試行し、サブスクライブ解除を行うとバッファリング中のフック更新がキャンセルされます。フォールバックの HTTP ポーリングを停止する前に、現在のバックエンド、イベント、アクセススコープ、`generation`、および `gap` に対する正規の読み取り（authoritative read）を完了させてください。

## `useInfiniteQuery` — ページネーション {#useinfinitequery--pagination}

スタンドアロンのフックです。`queryKey`、型付きの `pageParam` を受け取る `queryFn`、`getNextPageParam`、および `initialPageParam` を指定します。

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

`InfiniteQueryResult`: `data`（`{ pages, pageParams }`）、`fetchNextPage()` / `fetchPreviousPage()`、`hasNextPage` / `hasPreviousPage`、`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`、`status`、`isLoading` / `isError` / `isSuccess`、`isPreviousData`、`lastReadRevision`、`isReadConfirmed`、`refetch()` を返します。オプションでは `getPreviousPageParam`、`staleTime`、`cacheTime`、`enabled`、`retry`、`onSuccess(data)` / `onError` に加え、`suspense`、`useErrorBoundary`、`keepPreviousData`（`useQuery` と同じセマンティクス）も受け付けます。

> 無限クエリ関連の型（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）はパッケージルートからエクスポートされています。

## `useQueries` — 並列読み取り {#usequeries--parallel-reads}

スタンドアロンのフックです。各エントリは `{ service, method, args }` の形式ではなく、**完全なクエリ設定**（`queryKey` + `queryFn`、およびクエリごとの任意のオプション）です。オプションの `combine` を指定すると、結果をカスタム値に集約できます。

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

各エントリは `QueryObserverResult<T>`（`isPreviousData`、`lastReadRevision`、`isReadConfirmed` を含む `QueryResult` と同じ構造であり、`queryFn` なしのパッシブな `{ queryKey, enabled: false }` エントリも受け付けます）となり、すべてのクエリが並列に実行されます。`suspense`、`useErrorBoundary`、`keepPreviousData` は**クエリごと**に適用されます。

## Suspense とエラーバウンダリ {#suspense--error-boundaries}

`useSuspenseQuery` フックは**存在しません**。Suspense は既存フックの**オプション**として提供されており、`suspense: true` を指定すると、データが解決されるまで最も近い `<Suspense>` バウンダリがフォールバックを表示するように、実行中のフェッチをスローします。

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

`useErrorBoundary` は、クエリエラーを `error` として返す代わりに、最も近い React エラーバウンダリへ再スローします。ブール値、または選択的にエスカレーションするための述語関数 `(error) => boolean` を指定できます。

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`suspense` と `useErrorBoundary` はどちらも `useQuery`、`useInfiniteQuery`、および `useQueries` のクエリ単位でサポートされています（`suspense` が有効な場合、クエリエラーは自動的にエラーバウンダリへエスカレーションされます）。

## `useService` — 型付きプロキシ {#useservice--typed-proxy}

推奨されるエントリポイントです。すべてのメソッドが `.call`、`.useQuery`、`.useMutation` を公開するプロキシを返します。

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

型はインポートしたインターフェースから直接伝播するため、スキーマ同期やコード生成は不要で、型のズレも起きません（`useInfiniteQuery`、`useQueries`、`useSubscription` はスタンドアロンです。それぞれのセクションを参照してください）。

### カスタムサービスフック {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` は `useService` をサービス名でカリー化したものであり、多くのコンポーネントが同じサービスにアクセスする場合に便利です。

## 認証 {#authentication}

`@omnitron-dev/netron-react/auth` は認証コンテキストとルートガードを提供します。`config` ブロックと、実際のサインインを実行して `AuthResult` を返す `onLogin` ハンドラー（例: Netron の認証コアタスクを実行するなど）を指定してプロバイダーを設定します。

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

`useAuth()` は `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` を返します（`useUser`、`useIsAuthenticated`、`useAuthRequired` は便利なセレクターです）。`AuthProvider` は `AuthenticationClient` からの `cross-tab-sync` イベントをリッスンし、`AuthContext.roles` / `permissions` から `user.roles` と `user.permissions` を直接抽出します。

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

## マルチバックエンドサポート {#multi-backend-support}

アプリが複数の Netron サーバー（例: 認証用、メディア用、分析用など）と通信する場合は、`createMultiBackendClient`（**netron-browser** から提供）と `MultiBackendProvider` を併用します。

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

`MultiBackendClientOptions` では、`defaultBackend` や `shared` ブロック（すべてのバックエンドに適用されるタイムアウト / ヘッダー / 認証）も指定できます。`routing` は `patterns` と明示的な `services` マップをサポートします。

### バックエンド対応フック {#backend-aware-hooks}

| フック | 用途 |
| ---- | ------- |
| `useBackend(name)` | 名前で型付きバックエンドクライアントを取得 |
| `useBackendConnectionState(name)` | バックエンドごとの接続状態 |
| `useBackendService(backend, service)` | 特定のバックエンドから型付きサービスを取得 |
| `useBackendQuery(backend, query)` | 特定のバックエンドに対するクエリを実行 |
| `useBackendMutation(backend, mutation)` | 特定のバックエンドに対するミューテーションを実行 |
| `useAllBackendsConnected()` | すべてのバックエンドが接続されている場合にのみ true |
| `useAnyBackendConnected()` | 少なくとも 1 つのバックエンドが接続されている場合に true |

### バックエンド対応コンポーネント {#backend-aware-components}

単一の名前付きバックエンド、必須バックエンドのグループ、およびフェイルオーバーペアを使用した動作例については、[接続状態に応じたレンダリング](./multi-backend.md#connection-aware-rendering) を参照してください。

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

**クライアント**は広範囲なキャッシュ操作を公開し、`QueryCache`（`client.getQueryCache()` 経由）はキー単位の読み取り・書き込みを公開します。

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

クライアントメソッド:

| メソッド | 効果 |
| ------ | ------ |
| `invalidateQueries(filters?)` | 一致するクエリを stale とマークし、購読中のコンポーネントが再フェッチ |
| `removeQueries(filters?)` | 一致するクエリをキャッシュから削除 |
| `cancelQueries(filters?)` | 一致する実行中のクエリを中止 |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | レンダリングせずにキャッシュをウォームアップ（実行中のクエリとは重複排除し、読み取りキューが満杯の場合はスキップ） |
| `resetQueryScope()` / `getQueryScopeRevision()` | クエリとミューテーションのキャッシュをクリアし、スコープリビジョンをインクリメントして、再接続せずに `<NetronProvider>` がオブザーバーを再マウントするようにする |
| `clear()` | すべてを削除 |
| `getQueryCache()` / `getMutationCache()` | 基盤となるキャッシュ（`getQueryCache().getReadStats()` は集計された読み取りアドミッションカウンターを返す） |
| `getQueryState(queryKey)` | クエリの完全な状態を読み取る |
| `dehydrate()` / `hydrate(state)` | SSR 用（下記参照） |

`QueryCache` メソッド（`onMutate` 内での直接の読み書き用）:

| メソッド | 効果 |
| ------ | ------ |
| `get(queryKey)` | 購読せずにキャッシュ済みデータを読み取る |
| `set(queryKey, data, staleTime?)` | キャッシュに書き込む |
| `invalidate(queryKey)` | 1 つのキーを stale とマーク |
| `remove(queryKey)` | 1 つのキーを削除 |
| `findAll(filters?)` | 一致するクエリを一覧取得 |
| `cancelAll(filters?)` | 一致する実行中のクエリを中止 |
| `subscribe(queryKey, observer, cacheTime?)` | 低レベルの変更購読 |

フィルターは単なるキー配列では**なく**、`QueryFilters` オブジェクト（`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`）です。デフォルトではキーの部分一致が適用されます。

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

SSR モードを有効にするには、クライアント設定で `ssr: { enabled: true, dehydrateTimeout? }` を指定します。`useHydration()` は、初回レンダリング時にハイドレーションの不一致を避ける必要があるコンポーネント向けにハイドレーションフラグを公開します。また、`<NetronProvider>` は初回レンダリングからエフェクト実行までの間に発生するクエリスコープの変更に対して `dehydratedState` のハイドレーションを保護し、認証やスコープのリセット後に古い SSR データが適用されないようにします。

## 状態管理 {#state-management}

`netron-react` には汎用的な状態管理ライブラリは**同梱されていません**（以前の非公開 `state/` atom モジュールは削除されており、`@omnitron-dev/netron-react/state` サブパスは存在しません）。ローカルな UI 状態には React 標準のプリミティブを使用し、アプリレベルのストアには `@omnitron-dev/prism/state` の Prism が提供する `createPrismStore` / `createPersistedStore`（バージョン対応の永続化）を推奨します。サーバー状態は別個のストアではなく、クエリキャッシュに保持すべきです。

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **スキャフォールド済みですが、まだレンダリングされません。** `NetronDevtools` は現在 `null` を返すプレースホルダーです（完全なパネルの実装は保留中です）。`/devtools` サブパスでは、ロギングヘルパー（`setLogger`、`getLogger`、`setLogLevel`、`log`）と `DevToolsConfig` 型もエクスポートされています。まだ視覚的な開発者ツールパネルには依存しないでください。

## テスト {#testing}

`@omnitron-dev/netron-react/test` には、インメモリのテスト用プロバイダーとモックヘルパー（実際の WebSocket / fetch を使用しない）が同梱されています。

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

`TestNetronProvider` は `testConfig`（内部でクライアントを構築します）、または `createTestClient` で独自に作成した `client` を受け取ります（`services` prop はありません）。モックは `service.method` のペアで照合され、**静的な** `response` またはスローされた `error` で応答します。`delay` はモック単位で指定でき、`defaultDelay` がフォールバックとなります。呼び出しごとの関数形式はないため、引数に応じて応答を変える必要があるモックは、ここではなく自作のクライアントに記述してください。

`createMockService<T>(implementations)` はこれとは別のツールであり、メソッド実装のオブジェクト（動的でも可）を**1 つ**だけ引数に取ります。サービスインスタンスが期待される箇所に注入できるプレーンなスタブオブジェクトを返し、プロバイダーへの登録は行いません。

フックのテスト用には、`createWrapper(client?, testConfig?)` が同じプロバイダーでラップする `renderHook` 用ラッパーを返します。

その他にも、`createTestClient`、クエリヘルパーの `waitForQuery` / `createQueryKey`、アサーションヘルパーの `expectLoading` / `expectSuccess` / `expectError`、タイマーユーティリティの `advanceTimersAndFlush` / `nextTick` がエクスポートされています。

## サブパス {#subpaths}

このパッケージは、次のエントリポイントのみを公開しています:

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | ルート — クライアント、プロバイダー、すべてのフック（`useSensitiveQuery`、`SensitiveQueryOptions`）、`QueryRead`、`QueryObserverOptions`、`SubscriptionStatus`、`SubscriptionGap`、`SubscriptionObserver`、`SubscriptionReading`、キャッシュクラス（`QueryCapacityError`、`QueryLimits`）、マルチバックエンド、コンテキストフック |
| `@omnitron-dev/netron-react/hooks` | 個別のフック（`useQuery`、`useSensitiveQuery`、`useMutation` など） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、キーユーティリティ |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、ガード（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（プレースホルダー） + ロギングヘルパー |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、テストユーティリティ |

`NetronReactClient`、`MultiBackendProvider`、マルチバックエンドフック、および `useService` はすべて**ルート**エントリに含まれており、`/core`、`/service`、`/multi-backend`、`/state` のようなサブパスはありません。

## ベストプラクティス {#best-practices}

- **生の `useQuery` よりも `useService` を優先する。** インターフェースから型が伝播するため、リファクタリングが安全になります。
- **バックエンドごとに 1 つのクライアントを使用する。** 長寿命のシングルトンとして扱ってください。レンダリングごとに再作成するとキャッシュと接続が破棄されます。
- **妥当な範囲で最も広いフィルターで無効化する。** 複数のビューに影響するミューテーションでは、共有される最も広いプレフィックスで `invalidateQueries({ queryKey })` を呼び出してください。
- **`select` を使用してスライスを抽出する。** `data` の一部のみが変更された際の再レンダリングを削減します。
- **ページングやフィルタリングには `keepPreviousData` を使用する。** キーの切り替え時に UI が一瞬空になるちらつきを防ぎます。
- **楽観的更新**で高速なフィードバックを実現し、`onError` でロールバック、`onSettled` で無効化を行います。
- **条件付きクエリには `enabled: false` を使用する。** コンポーネントからの早期リターンよりも優れています（キャッシュとフックの順序を保持します）。

## アンチパターン {#anti-patterns}

- **ループや条件分岐の中で `useQuery` を呼び出すこと。** React フックのルールに違反します。動的なセットには `useQueries` を使用してください。
- **クエリ結果をコンポーネントの state に保存すること。** キャッシュ共有の意味がなくなります。代わりにキャッシュから直接読み取ってください。
- **`useSuspenseQuery` フックを探して使おうとすること。** そのようなフックは存在しません。`useQuery` に `suspense: true` を渡してください。
- **`invalidateQueries` に単なるキー配列を渡すこと。** 引数には `QueryFilters` オブジェクト（`{ queryKey: [...] }`）を指定する必要があります。
- **プロバイダーのリトライに加えて独自のリトライを重ねること。** リトライが二重になり、障害時の負荷を増大させます。
- **ルートごとに `<MultiBackendProvider>` をマウントすること。** アプリレベルの状態であるため、ルート（最上位）に 1 回だけマウントしてください。
- **サーバーがイベントを送信しているのに `useSubscription` の代わりにポーリングを使うこと。** サブスクリプションのほうが低コストで応答性にも優れています。

## 関連項目 {#see-also}

- [netron-browser](./browser.md) — 基盤となるトランスポート
- [キャッシュ](./caching.md) — キャッシュの内部構造と無効化
- [SSR](./ssr.md) — サーバーレンダリングとハイドレーション
- [テスト](./testing.md) — テストプロバイダーとモック
- [マルチバックエンド](./multi-backend.md) — マルチサーバールーティング
- [Prism](../prism/index.md) — これらのフックと組み合わせて使用する UI コンポーネント
- [フロントエンド概要](../overview.md) — 3 パッケージの全体像
