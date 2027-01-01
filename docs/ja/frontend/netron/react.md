---
sidebar_position: 4
id: "ja/frontend/netron/react"
slug: "/ja/docs/frontend/netron/react"
title: "netron-react（React バインディング）"
description: "Netron RPC 向けの本番品質の React バインディング — 型安全なフック、マルチバックエンド、認証をサポートします。"
locale: "ja"
canonicalId: "frontend/netron/react"
canonicalSha256: "155383d1bb91806d"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react` は、[netron-browser](./browser.md) の上に構築された**オプションの React レイヤー**です。React 18+ / 19 向けのバインディングとして、クエリ、ミューテーション、サブスクリプション、無限クエリ用の型安全なフック、クエリとミューテーションのキャッシュ、マルチバックエンド対応、ルートガード付きの認証システム、および DevTools のスキャフォールディングを提供します。

> **フロントエンドで React を使用している場合のみインストールしてください。** Vue / Svelte / Solid / Angular / Lit / バニラ JS の場合は、[`netron-browser`](./browser.md) を直接使用し、ご利用のフレームワークのリアクティビティプリミティブで呼び出しをラップしてください。
>
> `@omnitron-dev/titan/netron` の**サーバーサイド Netron と混同しないでください** — そちらは Titan フレームワークの一部です。このパッケージは `netron-browser` を介してサーバーを利用します。

React Server Component アプリケーションでは、プロバイダーをレンダリングするクライアントコンポーネント内で Netron クライアントを作成してください。ルート、フック、認証、および React テストの各エントリポイントは、公開パッケージ内でもクライアントディレクティブを保持しています。サーバーサイドのコードからは `@omnitron-dev/netron-react/cache` を直接インポートでき、CommonJS の利用者も ESM の利用者と同一の `@omnitron-dev/netron-protocol` エクスポート（`TitanError`、`ErrorCode`、`isRetryableError`）を解決します。

`packages/netron-react/src/` に対して検証済みです（3 つのクエリフックすべてでデータ層のパリティが保たれており、外部のデータフェッチライブラリには依存していません）。

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` は `netron-react` の直接の依存関係です（`AuthenticationClient` やトランスポートヘルパーを直接インポートする場合は、両方を明示的にインストールすることを推奨します）。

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

`new NetronReactClient(config)` と `createNetronClient(config)` ファクトリは、同じ React クライアントを返します。Netron WebSocket リスナーを備えたエンドポイントには `'websocket'` を使用してください。React 専用のデフォルト値 `'auto'` は、サーバー上では HTTP を初期化します。ブラウザでは HTTP を初期化する前に WebSocket ハンドシェイクを完了する必要があります。詳しくは[トランスポートの選択](./transports.md#react-transport-selection)をご覧ください。

> 設定フィールド名は厳密に指定する必要があります。指定するのは `cacheTime`（`gcTime` ではありません）であり、`retry` は単純な数値**または** `RetryConfig` オブジェクト（`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`）を受け付けます — `maxAttempts` は存在しません。`defaults` は `{ queryOptions: … }` ではなくフラットなオブジェクトです。

## フックの概要 {#hooks-at-a-glance}

| フック | 形式 | 用途 |
| ---- | ---- | ------- |
| `useQuery` | スタンドアロンまたはプロキシ | サービスメソッドからのキャッシュ付きデータ取得 |
| `useSensitiveQuery` | スタンドアロン | `pagehide`/非表示/フォーカス喪失時にデータを撤回し、SSR/デハイドレーションを除外し、復元を重複排除するビジットスコープのプライベート読み取り |
| `useMutation` | スタンドアロンまたはプロキシ | キャッシュ無効化と楽観的更新を備えた変更呼び出し |
| `useInfiniteQuery` | スタンドアロン | ページネーション／カーソルベースのクエリ |
| `useQueries` | スタンドアロン | 並列クエリ — 複数のクエリを同時に実行し、オプションで `combine` を指定可能 |
| `useSubscription` | スタンドアロン | React の状態と同期するライブイベントサブスクリプション |
| `useService` | — | メソッドごとの `.call` / `.useQuery` / `.useMutation` を備えた型付きサービスプロキシ |
| `createServiceHook` | — | サービス名をカリー化した `useService` |

さらに、コンテキストフックもあります：

| フック | 用途 |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | コンテキストから生のクライアントへアクセス |
| `useNetronConnection` | リアクティブな接続状態 |
| `useDefaults` | プロバイダーレベルのデフォルト設定の読み取り |
| `useHydration` | SSR ハイドレーション状態 |

> **プロキシ形式とスタンドアロン形式の違い。** `useService` プロキシは、メソッドごとに `.call`、`.useQuery`、`.useMutation` を公開します。`useInfiniteQuery`、`useQueries`、`useSubscription` は**スタンドアロンフック**であり、プロキシ上のメソッドではありません。これらを直接呼び出し、`queryKey` / `queryFn`（または `event`）を自分で構築してください。

## `useQuery` — 中核となるクエリフック {#usequery--the-workhorse}

型付きプロキシ経由の呼び出し（推奨 — 引数は位置配列として渡し、プロキシが自動供給するためオプションでは `queryKey`/`queryFn` を省略します）：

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

スタンドアロン形式 — `queryKey` と `queryFn` を自分で指定します：

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

返されるオブジェクト（`QueryResult<T>`）：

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

`useQuery`、`useQueries`、`useInfiniteQuery`、`useSensitiveQuery` は、`QueryRead`（`{ lastReadRevision, isReadConfirmed }`）を拡張しています：

- `lastReadRevision` は `0` から始まり、すべてのオブザーバーにわたって受理されたキャッシュ読み取りごとに単調に増加します（ペイロードやタイムスタンプが同じであってもインクリメントされます）。
- `isReadConfirmed` は、表示されている値が現在のキーに対する受理済み読み取りから得られたものである場合にのみ `true` になります。バックグラウンド更新中は最初の失敗まで `true` を維持し、リトライのバックオフ（`onBackoff`）、ローカルキャッシュへの書き込み（`set`/`update`）、`invalidate`、エラー、セレクションエラー、`initialData`/`placeholderData`/`keepPreviousData`、ハイドレートされた SSR スナップショット、または無効化された無限クエリへのページ追加が発生した時点で即座に `false` にクリアされます。
- **パッシブな無効化オブザーバー（`QueryObserverOptions`）：** `useQuery` と `useQueries` は、RPC 処理を発行せずに共有キーを監視できるよう、`queryFn` **なし**での `{ queryKey, enabled: false }` を許可しています（`queryFn` なしで `refetch()` を呼び出すと、現在コミットされているスナップショットが返されます）。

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

`RetryConfig`（`retry` にオブジェクトを指定した場合）：

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

リトライ回数はデフォルトで 3 回、上限は `MAX_RETRIES = 10` に固定されています。リトライ不可能なエラー（`QueryCapacityError` を含む `retryable === false`）、中断／キャンセルエラー、認証エラー、またはリトライ不可能な HTTP ステータス（`ErrorCode.TOO_EARLY` およびリトライ可能コード以外）が発生した場合、リトライは直ちに停止します。サーバーがリトライ待機時間（`retryAfterMs` または `details.retryAfter`）を返した場合、`fetchWithRetry` は `@omnitron-dev/netron-protocol` の `retryDelayFloorMs(err)` を使用してバックオフ遅延とサーバー待機時間のうち大きい方を尊重し、必要な待機時間が `maxDelay` またはタイマー上限（`2_147_483_647` ms）を超える場合は即座に拒否します。インターバルポーリングは、マウントされたオブザーバー間で `(cache, delay, queryKey)` ごとに 1 つの `setInterval` を共有し、`fetchStatus === 'fetching'` の間（キューに入った読み取りやリトライのバックオフ待機中を含む）はティックをスキップし、`refetchIntervalInBackground: true` が設定されていない限り非表示のタブでは一時停止します。

### キャッシュキー {#cache-key}

プロキシ形式では、キーは `[service, method, ...args]` になります。同じクエリを呼び出す 2 つのコンポーネントはデータを共有し、1 回のキャッシュ無効化で両方が更新されます。スタンドアロン形式では `queryKey` を直接指定します。

### `keepPreviousData` {#keeppreviousdata}

`queryKey` が変更されたとき（ページング、フィルタリング、選択の切り替えなど）、ローディング状態で画面を空にするのではなく、新しいキーの読み込み中も前のキーのデータを表示し続けます。引き継がれたレンダリングには `isPreviousData: true` フラグが設定されます：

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

新しいキーの解決が完了すると `isPreviousData` は `false` に戻ります。また、`previousDataRef` が `{ key, data, dataUpdatedAt }` をひとまとめに紐付けているため、キーのエラー、クライアントの変更、またはキャッシュ削除が発生した際には古いデータが即座に破棄されます。この機能は `useQuery`、`useInfiniteQuery`、および `useQueries` の個別クエリでサポートされています。アカウントや権限の境界を越える場合は、未認可ビューの読み込み中に以前のプリンシパルのスナップショットが表示されないよう `keepPreviousData` を無効にしてください（[キャッシュ — アカウントと権限の境界](./caching.md#account-and-permission-boundaries)を参照）。

## `useSensitiveQuery` — ビジットスコープのプライベート読み取り {#usesensitivequery}

認証情報、リカバリーコード、ウォレット残高など、タブの非表示化やナビゲーション、アクセス権限の変更をまたいでメモリに残留させてはならない機密レコードを表示する場合は、`useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`（`@omnitron-dev/netron-react` および `@omnitron-dev/netron-react/hooks` からエクスポートされ、`@omnitron-dev/prism/netron` から `useNetronSensitiveQuery` として再エクスポートされています）を使用してください：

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

`SensitiveQueryOptions` は `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'` に加えて、`isSessionActive?: () => boolean`、`clearOnWindowBlur?: boolean`（デフォルトは `false`）、および `visitKey?: string | number` を受け付けます。自動リトライ（`retry: false`）、ポーリング、`placeholderData`、`initialData`、`keepPreviousData`、`refetchOnWindowFocus`、`refetchOnReconnect` は意図的に除外されています：

- **SSR とビジビリティバリア：** SSR 中、無効化中、または非表示／フォーカス喪失中はアイドル状態を返します（`QueryCache.dehydrate()` からも自動的に除外されます）。`pagehide`、非表示の `visibilitychange`、または `blur`（`clearOnWindowBlur: true` の場合、および `document.hasFocus()` による取りこぼしブラーの強制検知を含む）が発生すると、`flushSync` によって同期的にデータを撤回し、プライベートキャッシュエントリを削除して保留中の読み取りを中断します。`pagehide` バリアは、オブザーバーのアンマウントや新しいビジットをまたいで `pageshow` が到着するまで持続します。
- **ビジットとキャッシュの分離：** ポリシー、世代、および `visitKey` でキー付けされたプライベートキャッシュ名前空間にエントリを保存し、同じパブリック `queryKey` を持つ通常の `useQuery` エントリから分離されます。また、離脱するリーダーからマウント時にシードされることはありません。パブリックな `remove`、`invalidate`、`cancelAll`、および 401/403 による失効処理は、そのパブリック `queryKey` に一致するすべてのアクティブなセンシティブバリアントに引き続き到達します。
- **重複排除された復元と `refetch()`：** `pageshow` / 表示復帰 / フォーカス復帰によって戻ると、`staleTime` に関係なく、キャッシュ・ポリシー・ビジット・キーごとに 1 回の共有された新規読み取りがトリガーされます。`refetch()` を呼び出すと、共有しているオブザーバー全体で現在のプライベート結果を同期的に撤回し、再取得する前に先行する読み取りをすべて中断します（更新に失敗すると `data` は `undefined` にクリアされます）。最後のアンマウント時には、完了済みの結果は即座に失効し、実行中の読み取りは React StrictMode の再接続のために 1 マイクロタスク分だけ保持されます。

## `useMutation` — 書き込み処理向け {#usemutation--for-writes}

プロキシ経由の呼び出し（`mutationFn` は自動的に供給され、`mutate` の引数がメソッドの引数になります）：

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

| フィールド | 用途 |
| ----- | ------- |
| `mutate(variables)` | ファイア・アンド・フォーゲットのミューテーション |
| `mutateAsync(variables)` | 結果の `Promise` を返す |
| `isLoading` | 現在実行中（`isPending` **ではない**） |
| `isIdle` / `isSuccess` / `isError` | ステータスフラグ |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | 結果、エラー、直近の変数 |
| `context` | `onMutate` から返された値 |
| `reset()` | ステータスをアイドル状態にクリア |

オプション：`mutationFn`（スタンドアロンのみ）、`mutationKey`、`onMutate`、`onSuccess(data, variables, context)`、`onError(error, variables, context)`、`onSettled(data, error, variables, context)`、`retry`、`retryDelay`、および `invalidateQueries: QueryKey[]`（成功時に無効化されます）。

### 楽観的更新 {#optimistic-updates}

キャッシュの直接の読み書き（`get` / `set`）には `client.getQueryCache()` を介してアクセスし、クライアント自身は `*Queries` ヘルパー（`cancelQueries`、`invalidateQueries`）を公開しています：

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

`useSubscription` は**スタンドアロンのイベントベース**フックです（サービスプロキシ上のメソッドではありません）。初回接続および再接続時にネイティブの Netron ワイヤータスク（`CORE_TASK_SUBSCRIBE`、`CORE_TASK_UNSUBSCRIBE`、受信側の `CORE_TASK_EMIT`）を使用し、`<NetronProvider>`（`backend` を省略）と `<MultiBackendProvider>`（WebSocket バックエンド名を指定した `backend` を渡す）の両方で動作し、サーバーの `emit` 引数をタプルとして配信します：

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

`SubscriptionResult` のプロパティ：`data`（最新アイテム）、`history`（受信済みアイテム、上限 100 件）、`isConnected`、`isSubscribed`、`status`（`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`）、`generation`（接続ごとの単調増加カウンター）、`gap`（取りこぼしイベントカウンター）、`error`、`unsubscribe()`、`resubscribe()`、`clearHistory()`。オプション：`event`（必須）、`backend`（`MultiBackendProvider` 配下では必須、`NetronProvider` 配下では指定不可）、`filter`、`transform`、`buffer`（`{ size, timeout, strategy }`）、`enabled`、`onData`、`onGap(reason: SubscriptionGap)`、`onError`、`onConnect`、`onDisconnect`。

`isSubscribed` および `onConnect` は、**サーバーから `accepted` の応答（`null`/`undefined` または `{ success: true }`）を受け取った後にのみ**発火します。リモートからの否定応答では `status: 'refused'` が設定され、トランスポートエラー・タイムアウトエラーまたは無効なペイロードでは `'unconfirmed'` が設定されます。`resubscribe()` を呼び出すと、拒否されたサブスクリプションや未確認のサブスクリプションをオンデマンドで再試行でき、サブスクリプション解除によってバッファリングされたフックの更新がキャンセルされます。フォールバックの HTTP ポーリングを停止する前に、現在のバックエンド、イベント、アクセススコープ、`generation`、および `gap` に対する正規の読み取りを完了してください。

## `useInfiniteQuery` — ページネーション {#useinfinitequery--pagination}

スタンドアロンフックです。`queryKey`、型付きの `pageParam` を受け取る `queryFn`、`getNextPageParam`、および `initialPageParam` を指定します：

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

`InfiniteQueryResult` のプロパティ：`data`（`{ pages, pageParams }`）、`fetchNextPage()` / `fetchPreviousPage()`、`hasNextPage` / `hasPreviousPage`、`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`、`status`、`isLoading` / `isError` / `isSuccess`、`isPreviousData`、`lastReadRevision`、`isReadConfirmed`、`refetch()`。オプションでは `getPreviousPageParam`、`staleTime`、`cacheTime`、`enabled`、`retry`、`onSuccess(data)` / `onError` に加えて、`suspense`、`useErrorBoundary`、`keepPreviousData`（`useQuery` と同じセマンティクス）も受け付けます。

> 無限クエリ関連の型（`InfiniteQueryOptions`、`InfiniteQueryResult`、`InfiniteData`、`InfiniteQueryFunctionContext`）はパッケージルートからエクスポートされています。

## `useQueries` — 並列読み取り {#usequeries--parallel-reads}

スタンドアロンフックです。各エントリは `{ service, method, args }` の形式ではなく、**完全なクエリ設定**（`queryKey` + `queryFn`、およびクエリ単位の任意のオプション）です。オプションの `combine` を指定すると、結果をカスタム値に集約できます：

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

各エントリは `QueryObserverResult<T>` です（`isPreviousData`、`lastReadRevision`、`isReadConfirmed` を含め `QueryResult` と同じ形状であり、`queryFn` なしのパッシブな `{ queryKey, enabled: false }` エントリも受け付けます）。すべてのクエリは並列に実行されます。`suspense`、`useErrorBoundary`、`keepPreviousData` は**クエリ単位**で適用されます。

## Suspense とエラーバウンダリ {#suspense--error-boundaries}

`useSuspenseQuery` フックは**ありません**。Suspense は既存のフックに対する**オプション**です。`suspense: true` を指定すると、フックは実行中のフェッチをスローするため、データが解決されるまで直近の `<Suspense>` バウンダリがフォールバックを表示します：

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

`useErrorBoundary` は、クエリエラーを `error` として返す代わりに、直近の React エラーバウンダリへ再スローします。真偽値、または選択的にエスカレーションするための述語関数 `(error) => boolean` を指定できます：

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

`suspense` と `useErrorBoundary` はどちらも `useQuery`、`useInfiniteQuery`、および `useQueries` 内のクエリ単位でサポートされています。（`suspense` が有効な場合、クエリエラーは自動的にエラーバウンダリへエスカレーションされます。）

## `useService` — 型付きプロキシ {#useservice--typed-proxy}

推奨されるエントリポイントです。すべてのメソッドが `.call`、`.useQuery`、`.useMutation` を公開するプロキシを返します：

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

型はインポートしたインターフェースから直接引き継がれるため、スキーマ同期やコード生成、形状の乖離は発生しません。（`useInfiniteQuery`、`useQueries`、`useSubscription` はスタンドアロンフックです。それぞれのセクションを参照してください。）

### カスタムサービスフック {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)` は `useService` をサービス名でカリー化したもので、多くのコンポーネントが同じサービスにアクセスする場合に便利です。

## 認証 {#authentication}

`@omnitron-dev/netron-react/auth` は認証コンテキストとルートガードを提供します。共有の `AuthenticationClient` を **1 つ**作成し、`NetronReactClient({ auth: { client: auth } })` と `<AuthProvider client={auth} ...>` の両方に渡してください。これにより、送信される RPC 呼び出しにセッショントークンが付与され、ログイン・ログアウト・アカウント切り替え時に `NetronReactClient` がキャッシュ済みクエリをクリアします（共有 `client` なしで `config={...}` を渡すと、`AuthProvider` が `NetronReactClient` から分離されます）：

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

`useAuth()` は `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` を返します。（`useUser`、`useIsAuthenticated`、`useAuthRequired` は便利なセレクタです。）`AuthProvider` は `AuthenticationClient` からの `cross-tab-sync` イベントをリッスンし、`AuthContext.roles` / `permissions` から `user.roles` と `user.permissions` を直接抽出します。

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

アプリが複数の Netron サーバー（たとえば認証用、メディア用、分析用など）と通信する場合は、`createMultiBackendClient`（**netron-browser** 提供）と `MultiBackendProvider` を併用します：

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

`MultiBackendClientOptions` は `defaultBackend` と `shared` ブロック（すべてのバックエンドに適用されるタイムアウト・ヘッダー・認証設定）も受け付けます。`routing` は `patterns` および明示的な `services` マップをサポートしています。

### バックエンド対応フック {#backend-aware-hooks}

| フック | 用途 |
| ---- | ---- |
| `useBackend(name)` | 名前で型付きバックエンドクライアントを取得 |
| `useBackendConnectionState(name)` | バックエンドごとの接続状態を取得 |
| `useBackendService(backend, service)` | 特定のバックエンドから型付きサービスを取得 |
| `useBackendQuery(backend, query)` | 特定のバックエンドに対するクエリを実行 |
| `useBackendMutation(backend, mutation)` | 特定のバックエンドに対するミューテーションを実行 |
| `useAllBackendsConnected()` | すべてのバックエンドが接続済みの場合にのみ `true` |
| `useAnyBackendConnected()` | 少なくとも 1 つのバックエンドが接続済みの場合に `true` |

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

**クライアント**は大局的なキャッシュ操作を公開し、`QueryCache`（`client.getQueryCache()` 経由で取得）はキー単位の読み書きを公開します。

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
| ------ | ---- |
| `invalidateQueries(filters?)` | 一致するクエリを stale としてマークし、サブスクライブ中のコンポーネントで再フェッチを実行 |
| `removeQueries(filters?)` | 一致するクエリをキャッシュから削除 |
| `cancelQueries(filters?)` | 実行中の一致するクエリを中止 |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | レンダリングせずにキャッシュをウォームアップ（実行中リクエストと重複排除し、読み取りキューが満杯の場合はスキップ） |
| `resetQueryScope()` / `getQueryScopeRevision()` | クエリおよびミューテーションのキャッシュをクリアし、スコープリビジョンをインクリメントして、`<NetronProvider>` が再接続せずにオブザーバーを再マウントできるようにする |
| `clear()` | すべてのキャッシュを削除 |
| `getQueryCache()` / `getMutationCache()` | 基盤となるキャッシュを取得（`getQueryCache().getReadStats()` は集計された読み取りアドミッションカウンターを返します） |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | キャッシュ済みデータを直接読み取りまたは関数で更新（`'queryUpdated'` を送出） |
| `getQueryState(queryKey)` | クエリの完全な状態を読み取り |
| `dehydrate()` / `hydrate(state)` | SSR 用（後述） |

`QueryCache` のメソッド（`onMutate` での直接読み書き用）：

| メソッド | 効果 |
| ------ | ---- |
| `get(queryKey)` | サブスクライブせずにキャッシュ済みデータを読み取り |
| `set(queryKey, data, staleTime?)` | キャッシュへ書き込み |
| `invalidate(queryKey)` | 1 つのキーを stale としてマーク |
| `remove(queryKey)` | 1 つのキーを削除 |
| `findAll(filters?)` | 一致するクエリを一覧取得 |
| `cancelAll(filters?)` | 一致する実行中のクエリを中止 |
| `subscribe(queryKey, observer, cacheTime?)` | 低レベルの変更サブスクリプション |

フィルターは素のキー配列では**なく**、`QueryFilters` オブジェクト（`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`）です。デフォルトではキーの部分一致が使用されます：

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

SSR モードを有効にするには、クライアント設定で `ssr: { enabled: true, dehydrateTimeout? }` を指定します。`useHydration()` は、初回レンダリング時にハイドレーションの不一致を回避する必要があるコンポーネント向けにハイドレーションフラグを公開します。また、`<NetronProvider>` は初回レンダリングとエフェクト実行の間に発生したクエリスコープの変更に対して `dehydratedState` のハイドレーションをガードするため、認証やスコープのリセット後に古い SSR データが適用されることはありません。

## 状態管理 {#state-management}

`netron-react` は汎用的な状態管理ライブラリを**提供していません**。（以前に存在した未エクスポートの `state/` アトムモジュールは削除されており、`@omnitron-dev/netron-react/state` サブパスは存在しません。）ローカルの UI 状態には React 標準のプリミティブを使用し、アプリレベルのストアには `@omnitron-dev/prism/state` が提供する Prism の `createPrismStore` / `createPersistedStore`（バージョン対応の永続化機能付き）の使用を推奨します。サーバー状態は別のストアではなく、クエリキャッシュで管理してください。

## Devtools {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **雛形のみ実装済み（未レンダリング）。** `NetronDevtools` は現在 `null` をレンダリングするプレースホルダーです（パネルの完全な実装は保留中です）。`/devtools` サブパスではロギングヘルパー（`setLogger`、`getLogger`、`setLogLevel`、`log`）と `DevToolsConfig` 型もエクスポートされています。現時点では視覚的な開発者ツールパネルには依存しないでください。

## テスト {#testing}

`@omnitron-dev/netron-react/test` にはインメモリのテスト用プロバイダーとモックヘルパーが含まれています（実際の WebSocket や fetch は使用しません）：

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

`TestNetronProvider` は `testConfig`（内部でクライアントを構築）または `createTestClient` で独自に構築した `client` を受け取ります（`services` プロップはありません）。モックは `service.method` のペアで照合され、**静的な** `response` またはスローされた `error` で応答します。`delay` はモック単位で指定し、`defaultDelay` がフォールバックとなります。呼び出しごとの関数形式はないため、引数に応じて応答を変える必要があるモックは、ここではなく手動で構築したクライアント側に実装してください。

`createMockService<T>(implementations)` は別のツールであり、メソッド実装のオブジェクト（動的な実装も可能）を**1 つの引数**として受け取ります。サービスインスタンスが期待される箇所に注入するためのプレーンなスタブオブジェクトを返し、プロバイダーには何も登録しません。

フックのテスト用には、`createWrapper(client?, testConfig?)` が同じプロバイダーでラップした `renderHook` 用ラッパーを返します。

その他、`createTestClient`、クエリヘルパーの `waitForQuery` / `createQueryKey`、アサーションヘルパーの `expectLoading` / `expectSuccess` / `expectError`、およびタイマーユーティリティの `advanceTimersAndFlush` / `nextTick` もエクスポートされています。

## サブパス {#subpaths}

このパッケージが公開しているエントリーポイントは、厳密に以下のとおりです。

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-react` | ルート — クライアント、プロバイダー、すべてのフック（`useSensitiveQuery`、`SensitiveQueryOptions`）、`QueryRead`、`QueryObserverOptions`、`SubscriptionStatus`、`SubscriptionGap`、`SubscriptionObserver`、`SubscriptionReading`、キャッシュクラス（`QueryCapacityError`、`QueryLimits`）、マルチバックエンド、コンテキストフック |
| `@omnitron-dev/netron-react/hooks` | 単体のフック群（`useQuery`、`useSensitiveQuery`、`useMutation` など） |
| `@omnitron-dev/netron-react/cache` | `QueryCache`、`MutationCache`、`SubscriptionManager`、`QueryCapacityError`、`QueryLimits`、キーユーティリティ |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`、`useAuth`、ガード（`AuthGuard`、`GuestGuard`、`RoleGuard`、`PermissionGuard`、`Show`、`Hide`） |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools`（プレースホルダー）+ ロギングヘルパー |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`、`createMockService`、テストユーティリティ |

`NetronReactClient`、`MultiBackendProvider`、マルチバックエンドフック、および `useService` はすべて **ルート** エントリーに含まれており、`/core`、`/service`、`/multi-backend`、`/state` といったサブパスはありません。

## ベストプラクティス {#best-practices}

- **生の `useQuery` よりも `useService` を優先して使用してください。** インターフェースから型が引き継がれるため、リファクタリングが安全に行えます。
- **バックエンドごとに 1 つのクライアントを使用してください。** 長期間存続するシングルトンとして扱ってください。レンダーごとに再作成すると、キャッシュと接続が破棄されます。
- **妥当な範囲で最も広いフィルターを指定して無効化してください。** 複数のビューに影響するミューテーションでは、共通する最も広いプレフィックスで `invalidateQueries({ queryKey })` を呼び出す必要があります。
- **`select` を使用して必要なスライスを抽出してください。** `data` の一部のみが変更された場合の再レンダーを減らせます。
- ページングやフィルタリングには **`keepPreviousData`** を使用し、キーの切り替え中に UI が一瞬空表示にならないようにします。
- 高速なフィードバックには **楽観的更新（Optimistic updates）** を使用し、`onError` でロールバック、`onSettled` で無効化を行います。
- 条件付きクエリには **`enabled: false`** を使用してください。コンポーネントからの早期リターンよりも優れています（キャッシュとフックの呼び出し順序が保持されます）。

## アンチパターン {#anti-patterns}

- **ループや条件分岐の中で `useQuery` を呼び出すこと。** React フックのルールに従い、動的なセットには `useQueries` を使用してください。
- **クエリ結果をコンポーネントの状態（state）に保存すること。** キャッシュ共有の意味が失われます。代わりにキャッシュから直接読み取ってください。
- **`useSuspenseQuery` フックを探して使おうとすること。** そのようなフックは存在しません。`useQuery` に `suspense: true` を渡してください。
- **`invalidateQueries` にキーの配列をそのまま渡すこと。** このメソッドは `{ queryKey: [...] }` という形式の `QueryFilters` オブジェクトを受け取ります。
- **プロバイダーのリトライに加えてカスタムのリトライを設定すること。** リトライが二重になり、障害時の負荷を増大させます。
- **ルートごとに `<MultiBackendProvider>` をマウントすること。** これはアプリケーションレベルの状態であるため、ルートに一度だけマウントしてください。
- サーバーがイベントを発行する場合に **`useSubscription` ではなくポーリングを使用すること。** サブスクリプションの方が低コストで応答性にも優れています。

## 関連項目 {#see-also}

- [netron-browser](./browser.md) — 基盤となるトランスポート
- [キャッシング](./caching.md) — キャッシュの内部構造と無効化
- [SSR](./ssr.md) — サーバーレンダリングとハイドレーション
- [テスト](./testing.md) — テスト用プロバイダーとモック
- [マルチバックエンド](./multi-backend.md) — マルチサーバールーティング
- [Prism](../prism/index.md) — これらのフックと組み合わせて使用する UI コンポーネント
- [フロントエンドの概要](../overview.md) — 3 つのパッケージの全体像
