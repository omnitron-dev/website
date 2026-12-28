---
sidebar_position: 6
id: "ja/frontend/netron/caching"
slug: "/ja/docs/frontend/netron/caching"
title: "キャッシュ"
description: "LRUキャッシュ、stale-while-revalidate、タグによる無効化。"
locale: "ja"
canonicalId: "frontend/netron/caching"
canonicalSha256: "301ea4e9f384857b"
---

# キャッシュ {#caching}

netron-browser は**フルーエント HTTP インターフェース**（`HttpCacheManager`）を通じて HTTP レスポンスをキャッシュし、netron-react はその上に React 対応のサブスクリプションを備えたクエリキャッシュを重ねます。

## 2つのキャッシュ層 {#two-cache-layers}

| 層 | 使用する場面 |
| ----- | ----------- |
| **netron-browser フルーエントキャッシュ** (`HttpCacheManager`) | バニラ JS / Web Worker / 非 React HTTP クライアント |
| **netron-react QueryCache** | React アプリ — `useQuery` で使用 |

どちらも同じ TTL / stale-while-revalidate / タグ無効化のセマンティクスを共有しています。どちらか一方を選択し、二重にキャッシュしないでください。

> フルーエントキャッシュは、`peer.queryFluentInterface(...)` 経由で取得したサービスに対する呼び出しごとのオプトイン（`.cache(...)`）です。基本的な `createClient()` / `HttpClient` パスはキャッシュを**行いません** — それらの `http.caching` / `http.cacheTTL` オプションは現在無効です。

## netron-react QueryCache {#netron-react-querycache}

すべての `useQuery` / `useService(...).x.useQuery` で自動的に使用されます：

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| オプション | デフォルト | 意味 |
| ------ | ------- | ------- |
| `staleTime` | `0` | データが新鮮（fresh）とみなされる時間（ミリ秒）。新鮮な間はサブスクライブ時に再フェッチしません |
| `cacheTime` | `5 * 60_000` | 最後のサブスクライバーがアンマウントされてからキャッシュを削除するまでの時間（ミリ秒） |
| `refetchOnMount` | `true` | このキーをサブスクライブするコンポーネントがマウントされたときに再フェッチします |
| `refetchOnWindowFocus` | `true` | タブが再びフォーカスを得たときに再フェッチします |
| `refetchOnReconnect` | `true` | WS / ネットワークが再接続されたときに再フェッチします |
| `refetchInterval` | `false` | 定期的な再フェッチ間隔（ミリ秒）（実行中のキーや無効な値 / `> 2_147_483_647` ms の値はスキップします） |
| `refetchIntervalInBackground` | `false` | タブが非表示（`document.hidden`）の間も定期ポーリングを継続します |
| `enabled` | `true` | `false` の場合はクエリをスキップします |
| `placeholderData` | — | 初回フェッチ前の初期値 |
| `select` | — | サブスクリプションごとに `data` を変換します |

### キャッシュキー {#cache-key}

`[service, method, args]` から生成されます：

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

引数は deep-equal で比較されます — `{a:1, b:2}` と `{b:2, a:1}` は一致します。低レベルのキー照合およびバッチ処理ヘルパー（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）も `@omnitron-dev/netron-react/cache` から直接インポートできます。

### プログラムによるキャッシュアクセス {#programmatic-cache-access}

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  const cache  = client.getQueryCache();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh all users queries
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users', 'getUser', 'u_42'] })}>
        Drop one specific
      </Button>
      <Button onClick={() => cache.set(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

TanStack スタイルのフィルターメソッドは**クライアント**上にあり、低レベルの読み取り／書き込みメソッドは **QueryCache**（`client.getQueryCache()`）上にあります：

| メソッド | 配置先 | 効果 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | キャッシュ | サブスクライブせずにキャッシュ済みデータを読み取ります |
| `getQueryCache().set(key, data)` | キャッシュ | キャッシュに直接書き込み、そのキーに対する実行中の読み取りを上書きします |
| `getQueryCache().setError(key, error)` | キャッシュ | クエリエントリに明示的なエラー状態を記録します |
| `getQueryCache().getReadStats()` | キャッシュ | 読み取り受け入れカウンター（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）を集計します — キー、ユーザー、ペイロードは含まれません |
| `invalidateQueries(filters)` | クライアント | 一致する通常クエリおよび無限クエリを古い状態（stale）としてマークし、キャッシュ値は表示したままにします。アクティブなサブスクライバーは再フェッチを行います（無限クエリは保持されているページを順に更新し、一括でコミットします） |
| `removeQueries(filters)` | クライアント | キャッシュから削除します |
| `cancelQueries(filters)` | クライアント | フィルターに一致する実行中のクエリを中止します |
| `prefetchQuery(key, (signal) => ..., opts?)` | クライアント | レンダリングせずにキャッシュをウォームアップします。キューが満杯でもすでに保留中の読み取りに合流し、そうでない場合は飽和時にキャッシュ状態を割り当てずスキップします |
| `resetQueryScope()` | クライアント | クエリスコープのリビジョン（`getQueryScopeRevision()`）をインクリメントし、クエリキャッシュとミューテーションキャッシュをクリアしてプロバイダーに通知します |
| `clear()` | クライアント | すべてを削除します |

直接書き込み（`set`）および無効化は、実行中の読み取りを上書きしてキャンセルを通知するため、以前のリクエストからの遅延レスポンスが新しい状態を上書きすることはありません。通常クエリと無限クエリは別々のキャッシュエントリを保存しますが、クライアントのフィルターメソッド（`invalidateQueries`、`removeQueries`、`cancelQueries`）は同じ `QueryFilters` で両方に一致します。

### アカウントと権限の境界 {#account-and-permission-boundaries}

トランスポートがトークンのリフレッシュを完了した後、最終的な `401` または `403` レスポンスはその完全一致のクエリキーに対する通常エントリと無限エントリの両方（保持されているページとカーソルを含む）をクリアし、`keepPreviousData` 経由で表示されていたコピーも破棄します。一時的な障害では最後に成功したレスポンスが表示されたままになることがありますが、一度アクセスが拒否されると、その後の障害でも結果は空のまま維持されます。

次の読み取りの前にサーバーがアクセス取り消しイベントをプッシュした場合は、影響を受けるキーを直ちにマークしてください：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` はそのキーの保留中の読み取りをキャンセルするため、遅延レスポンスが値を再設定することはありません。また、拒否がキャッシュされている間、オブザーバーは次の成功した読み取りまたは明示的な書き込みが行われるまで `initialData` と `placeholderData` を無視します。

Omnitron 0.4.42 以降、`NetronReactClient` は設定された `AuthenticationClient` を `watchAuthScope` 経由で自動的に監視し（メモリにクライアントを保持しないよう `WeakRef` を使用）、認証済みスコープ（ユーザー ID、セッション ID、ロール、権限、スコープ、トークン種別／発行者／対象者、不透明トークン、または空でないコンテキストメタデータ）が変更されるたびにクエリキャッシュとミューテーションキャッシュをリセットします。同じ検証済みスコープを維持する通常のトークンリフレッシュでは、キャッシュはそのまま保持されます。

アプリケーションが認証トークン自体の外側で認可境界（たとえばアクティブなワークスペース、テナント、または組織など）を切り替える場合は、トランスポート接続を切断せずにキャッシュスコープを明示的にリセットしてください：

- シングルバックエンドの `NetronReactClient` で `client.resetQueryScope()` を呼び出します（`<NetronProvider>` は `getQueryScopeRevision()` をキーとしてコンテキストサブツリーを管理するため、トランスポートの所有権をキー境界の外に保ったままオブザーバーがクリーンに再マウントされます）。
- 不透明な `cacheScope` prop（テナント／組織／権限のリビジョンであり、トークンは絶対に渡さないでください）を `<MultiBackendProvider cacheScope={scopeRevision}>` に渡します。
- クエリキーにアクティブなワークスペースまたはテナントを含め、認可境界を越えるときは `keepPreviousData` を無効にします。

### 制限付き共有読み取りとキャンセル {#bounded-shared-reads-and-cancellation}

各 `QueryCache` は、クエリキーの統合（coalescing）後、RPC ディスパッチ前にキャッシュごとの `QueryScheduler` を適用します。制限は `NetronReactClient` の `QueryLimits`（`cache: { maxConcurrent, maxQueued }`）または `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` で設定します：

```typescript
import {
  NetronReactClient,
  QueryCapacityError,
  type QueryLimits,
} from '@omnitron-dev/netron-react';

const limits: QueryLimits = {
  maxConcurrent: 16, // default 16 (safe integer >= 1)
  maxQueued: 256,    // default 256 (safe integer >= 0; 0 rejects immediately when busy)
};

const client = new NetronReactClient({
  url: 'https://api.example.com',
  transport: 'http',
  cache: limits,
});

try {
  // Inspect aggregate admission counters without exposing keys or user data:
  const stats = client.getQueryCache().getReadStats();
  console.log(stats.active, stats.queued, stats.joined, stats.rejected);
} catch (error) {
  if (error instanceof QueryCapacityError) {
    // `retryable === false` — distinct reads exceeded maxConcurrent + maxQueued
  }
}
```

無効な制限値を指定すると `RangeError` がスローされます。FIFO キューを超える個別の読み取りは `QueryCapacityError`（`retryable === false`）で拒否され、リトライは同じ受け入れスロットを保持します。`QueryCache` はまた、アクティブで有効なリーダー（reader）を受動的なリスナーとは別に追跡します。最後に有効だったオブザーバーがアンマウントまたは無効化されると、保持されていないバックグラウンド読み取りはマイクロタスク後に中止されます（React StrictMode や兄弟コンポーネントによる再サブスクリプションは維持されます）。明示的な `refetch()`、`prefetchQuery()`、および `suspense: true` のフェッチはアンマウント後も保持されます。

キャッシュされた値を関数的にパッチするには、読み取り後に設定（read-then-set）します：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### フィルターパターン {#filter-patterns}

クライアントのフィルターメソッドは `QueryFilters` オブジェクト — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` を受け取ります。`queryKey` はデフォルトで前方一致です。完全一致にするには `exact: true` を追加してください。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

関数形式の `predicate` を使用すると、経過時間、状態、または任意のカスタム条件によって無効化できます。

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

コンポーネントがマウントされたときの流れ：

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` は結果に公開されているため、コンポーネントは stale-while-revalidate の実行中に控えめな「更新中」インジケーターを表示できます。

## 楽観的更新 {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get(['users', 'getUser', userId]);

    // 3. Optimistically update
    cache.set(['users', 'getUser', userId], {
      ...previous,
      ...newProfile,
    });

    // 4. Return context for rollback
    return { previous };
  },
  onError: (err, _newProfile, context) => {
    // Rollback to snapshot
    if (context?.previous) {
      cache.set(['users', 'getUser', userId], context.previous);
    }
  },
  onSettled: () => {
    // Always re-fetch authoritative state
    client.invalidateQueries({ queryKey: ['users', 'getUser', userId] });
  },
});
```

パターン：
1. **キャンセル**して、実行中のフェッチとの競合を防ぎます。
2. ロールバック用に**スナップショット**を保存します。
3. 即時の UI フィードバックのために**楽観的書き込み**を行います。
4. **エラー時にロールバック** — スナップショットを復元します。
5. **完了時（settled）に無効化** — サーバーの真実（truth）と再同期します。

## タグベースの無効化 {#tag-based-invalidation}

非 React HTTP クライアントの場合は、ピアに `HttpCacheManager` をアタッチし、フルーエントな `.cache({ tags })` を通じて呼び出しにタグを付けます：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Tag a cached call with arbitrary labels:
await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

タグは任意の文字列です — 典型的なパターンは次のとおりです：

- `user:<id>` — 特定ユーザーのクエリを無効化
- `tenant:<id>` — 特定テナントのクエリを無効化
- `entity:<type>` — 特定コレクションを無効化
- `feature:<flag>` — フラグが切り替わったときに無効化

1つのキャッシュエントリに複数のタグを持たせることができ、そのうちのいずれか1つを無効化するとエントリが削除されます。`cache.invalidate()` はパターンベースの無効化のためにキーの `RegExp` または `'prefix*'` 文字列も受け取ります。

## プリフェッチ {#prefetching}

```tsx
import { useNetronClient, useService } from '@omnitron-dev/netron-react';

function ProjectLink({ id }: { id: string }) {
  const client   = useNetronClient();
  const projects = useService<ProjectService>('projects');
  return (
    <Link
      to={`/projects/${id}`}
      onMouseEnter={() => {
        client.prefetchQuery(
          ['projects', 'getProject', id],
          (signal) => client.invoke('projects', 'getProject', [id], { signal }),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

ユーザーがリンクにホバーしたときに遷移先のデータをプリフェッチしておくと、遷移先が即座にレンダリングされます。`fetcher` は `AbortSignal` を受け取ります。`prefetchQuery` は、読み取りキューが満杯であっても同じキーに対してすでに保留中の読み取りがあればそれに合流し、そうでない場合はキャパシティが飽和しているときにキャッシュ状態を割り当てずスキップします（その際 `getReadStats().rejected` がインクリメントされます）。

## キャッシュ統計 {#cache-stats}

フルーエントな `HttpCacheManager` はヒット／ミス統計を公開します：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

開発者ツールやメトリクスダッシュボードに表示して活用できます。

## React Query との互換性 {#react-query-parity}

netron-react の QueryCache API は、高レベルにおいて意図的に TanStack Query 互換になるよう設計されています — React Query を使ったことがあれば、そのメンタルモデルをそのまま活用できます。違いは次のとおりです：

- キャッシュキーは自由形式ではなく `[service, method, args]` です。
- 生の fetch ではなく netron-browser を基盤としています。
- `useService` / `useQuery` フック経由でサブスクライブします。インターフェースの形状は同じです。

## ベストプラクティス {#best-practices}

- ほとんどの読み取りクエリでは **`staleTime` ≥ 30 秒** にする — 不要な再フェッチを削減できます。
- ダッシュボードや管理画面では **`refetchOnWindowFocus: true`** にする — タブに戻った後にデータを最新に保てます。
- 高速なフィードバックが求められるミューテーションには**楽観的更新**を使用する — ただし、サーバーの真実と収束させるため、完了時（settled）には必ず無効化してください。
- ミューテーション後は**妥当な範囲で最も広いキーで無効化する** — ユーザー作成後に `['users']` を無効化すると、`list`、`count`、`getUser` の呼び出し元をまとめて対象にできます。
- **非 React クライアントではタグを使用する** — キーパターンよりも把握しやすくなります。
- **変更を伴う呼び出しをキャッシュしない。** `delete` や `update` はキャッシュから読み取るべきではありません。

## アンチパターン {#anti-patterns}

- **あらゆる場所で `staleTime: 0` にする。** キャッシュの意味がなくなり、マウントのたびに再フェッチが発生します。
- **`cacheTime: Infinity` にする。** キャッシュが無制限に増大し、ページリロード後の最初の呼び出しはどうせコールド状態になります。
- **複数のコンポーネントから手動でキャッシュへ書き込む。** 無効化を使用してください。手動書き込みは不整合（drift）を生みます。
- **ページを考慮しないキーでページネーションされたリストをキャッシュする。** `[users, list, {page: 1}]` と `[users, list, {page: 2}]` は別のキーでなければなりません。
- **キー入力のたびに無効化する。** デバウンスするか、`onBlur` に移してください。

## 関連項目 {#see-also}

- [ブラウザクライアント](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — フルーエントな `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [マルチバックエンド](./multi-backend.md) — バックエンド間の共有キャッシュ
