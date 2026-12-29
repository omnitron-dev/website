---
sidebar_position: 6
id: "ja/frontend/netron/caching"
slug: "/ja/docs/frontend/netron/caching"
title: "キャッシュ"
description: "LRUキャッシュ、stale-while-revalidate、タグによる無効化。"
locale: "ja"
canonicalId: "frontend/netron/caching"
canonicalSha256: "513a04dacbd1db8d"
---

# キャッシュ {#caching}

netron-browser は**フルエントHTTPインターフェース**（`HttpCacheManager`）を通じてHTTPレスポンスをキャッシュし、netron-react はその上にReact対応のサブスクリプションを備えたクエリキャッシュを重ねます。

## 2つのキャッシュレイヤー {#two-cache-layers}

| レイヤー | 使用する場面 |
| -------- | ------------ |
| **netron-browser フルエントキャッシュ**（`HttpCacheManager`） | バニラJS / Web Workers / React以外のHTTPクライアント |
| **netron-react QueryCache** | Reactアプリ — `useQuery` で使用 |

どちらも同じTTL / stale-while-revalidate / タグ無効化のセマンティクスを共有しています。二重キャッシュを避けるため、どちらか一方を選択してください。

> フルエントキャッシュは、`peer.queryFluentInterface(...)` を通じて取得したサービスに対して呼び出しごとのオプトイン（`.cache(...)`）で有効になります。基本的な `createClient()` / `HttpClient` パスではキャッシュされ**ません** — その `http.caching` / `http.cacheTTL` オプションは現在無効（inert）です。

## netron-react QueryCache {#netron-react-querycache}

すべての `useQuery` / `useService(...).x.useQuery` で自動的に使用されます:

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
| ---------- | ---------- | ---- |
| `staleTime` | `0` | データがフレッシュとみなされる期間（ミリ秒）。フレッシュな間はサブスクライブ時に再フェッチしません |
| `cacheTime` | `5 * 60_000` | 最後のサブスクライバーがアンマウントされてからキャッシュを破棄するまでの時間（ミリ秒） |
| `refetchOnMount` | `true` | このキーをサブスクライブするコンポーネントがマウントされたときに再フェッチします |
| `refetchOnWindowFocus` | `true` | タブが再びフォーカスを得たときに再フェッチします |
| `refetchOnReconnect` | `true` | WS / ネットワークが再接続したときに再フェッチします |
| `refetchInterval` | `false` | 定期的な再フェッチ間隔（ミリ秒）（オブザーバー間で `(cache, delay, queryKey)` ごとに1つのタイマーを共有します。実行中・キュー待ち・バックオフ中のティック、および無効な値や `> 2_147_483_647` ミリ秒の値はスキップされます） |
| `refetchIntervalInBackground` | `false` | タブが非表示（`document.hidden`）の間も定期ポーリングを継続します |
| `enabled` | `true` | `false` の場合はクエリをスキップします |
| `placeholderData` | — | 初回フェッチ前の初期値 |
| `select` | — | サブスクリプションごとに `data` を変換します |

### キャッシュキー {#cache-key}

`[service, method, args]` から生成されます:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

引数はdeep-equalで比較されるため、`{a:1, b:2}` と `{b:2, a:1}` は一致します。低レベルのキーマッチングおよびバッチ処理ヘルパー（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）も `@omnitron-dev/netron-react/cache` から直接インポートできます。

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

TanStackスタイルのフィルターメソッドは**クライアント**上にあり、低レベルの読み書きメソッドは **QueryCache**（`client.getQueryCache()`）上にあります:

| メソッド | 所属 | 効果 |
| -------- | ---- | ---- |
| `getQueryCache().get(key)` | cache | サブスクライブせずにキャッシュ済みデータを読み取ります |
| `getQueryCache().set(key, data)` | cache | キャッシュに直接書き込み、そのキーに対する実行中の読み取りを上書き（supersede）します |
| `getQueryCache().setError(key, error)` | cache | クエリエントリに明示的なエラー状態を記録します |
| `getQueryCache().getReadStats()` | cache | 読み取りアドミッションの集計カウンター（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）を取得します — キー、ユーザー、ペイロードは含まれません |
| `invalidateQueries(filters)` | client | キャッシュ済みの値を表示したまま一致する通常クエリと無限クエリを stale としてマークし、アクティブなサブスクライバーは再フェッチを行います（無限クエリは保持されたページを順番にリフレッシュして一括コミットします） |
| `removeQueries(filters)` | client | キャッシュから削除します |
| `cancelQueries(filters)` | client | フィルターに一致する実行中のクエリを中断します |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | レンダリングせずにキャッシュをウォームアップします。キューが満杯でもすでに保留中の読み取りには合流し、飽和状態で保留中の読み取りがない場合はキャッシュ状態を割り当てずにスキップします |
| `resetQueryScope()` | client | クエリスコープのリビジョン（`getQueryScopeRevision()`）をインクリメントし、クエリキャッシュとミューテーションキャッシュをクリアしてプロバイダーに通知します |
| `clear()` | client | すべてを破棄します |

直接書き込み（`set`）および無効化は実行中の読み取りを上書きしてキャンセルを通知するため、以前のリクエストから遅れて届いたレスポンスが新しい状態を上書きすることはありません。通常クエリと無限クエリは別々のキャッシュエントリを保持しますが、クライアントのフィルターメソッド（`invalidateQueries`、`removeQueries`、`cancelQueries`）は同じ `QueryFilters` で両方に一致します。

### アカウントと権限の境界 {#account-and-permission-boundaries}

トランスポートがトークンのリフレッシュを完了した後、最終的な `401` または `403` が返ると、その厳密なクエリキーに対する通常エントリと無限エントリの両方（保持されたページおよびカーソルを含む）がクリアされ、`keepPreviousData` によって表示されていたコピーも破棄されます。一時的な障害では最後に成功したレスポンスが表示されたままになることがありますが、一度アクセスが拒否されると、その後の障害でも結果は空のまま維持されます。

次の読み取りの前にサーバーがアクセス取り消しイベントをプッシュした場合は、該当するキーを即座にマークしてください:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` はそのキーの保留中の読み取りをキャンセルするため、遅延レスポンスによって再設定されることはありません。また、拒否状態がキャッシュされている間、オブザーバーは後続の成功した読み取りまたは明示的な書き込みが行われるまで `initialData` および `placeholderData` を無視します。

Omnitron 0.4.42以降、`NetronReactClient` は `watchAuthScope` を通じて設定された `AuthenticationClient` を自動的に監視し（クライアントがメモリに保持されないよう `WeakRef` を使用）、認証済みスコープ（ユーザーID、セッションID、ロール、権限、スコープ、トークンの種類/発行者/対象者、不透明トークン、または空でないコンテキストメタデータ）が変更されるたびにクエリキャッシュとミューテーションキャッシュをリセットします。同じ検証済みスコープを保持する通常のトークンリフレッシュでは、キャッシュはそのまま維持されます。

アプリケーションが認証トークン自体とは別の認可境界（たとえばアクティブなワークスペース、テナント、または組織）を切り替える場合は、トランスポート接続を切断せずにキャッシュスコープを明示的にリセットしてください:

- 単一バックエンドの `NetronReactClient` で `client.resetQueryScope()` を呼び出します（`<NetronProvider>` はコンテキストサブツリーを `getQueryScopeRevision()` でキー付けするため、トランスポートの所有権をキー付き境界の外に保ったままオブザーバーがクリーンに再マウントされます）。
- `<MultiBackendProvider cacheScope={scopeRevision}>` に不透明な `cacheScope` prop（トークンではなく、テナント/組織/権限のリビジョン）を渡します。
- 認可境界を越える際は、クエリキーにアクティブなワークスペースまたはテナントを含め、`keepPreviousData` を無効にします。
- `pagehide`、タブの非表示、またはウィンドウのブラー時に同期的に表示を取り下げる必要があるビューには、[`useSensitiveQuery`](./react.md#usesensitivequery) を使用してください。機密バリアントは通常の `useQuery` エントリから分離されたプライベートキャッシュ名前空間に存在し（`dehydrate()` からも除外されます）、最後のオブザーバーがアンマウントされると即座に失効します。また、パブリックな `remove(queryKey)`、`invalidate(queryKey)`、`cancelAll`、および 401/403 アクセス拒否によっても取り消されます。

### 制限付き共有読み取りとキャンセル {#bounded-shared-reads-and-cancellation}

各 `QueryCache` は、クエリキーの統合（coalescing）後かつRPCディスパッチ前に、キャッシュごとの `QueryScheduler` を適用します。`NetronReactClient` の `QueryLimits`（`cache: { maxConcurrent, maxQueued }`）または `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` で上限を設定します:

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

無効な上限値を指定すると `RangeError` がスローされます。FIFOキューを超える個別の読み取りは `QueryCapacityError`（`retryable === false`）で拒否されますが、リトライは同じアドミッションスロットを保持します。また、`QueryCache` はアクティブな有効化されたリーダーをパッシブなリスナーとは別に追跡します。最後の有効化されたオブザーバーがアンマウントまたは無効化されると、非保持のバックグラウンド読み取りはマイクロタスク後に中断されます（React StrictMode および兄弟コンポーネントの再サブスクライブを保護します）。明示的な `refetch()`、`prefetchQuery()`、および `suspense: true` のフェッチはアンマウント後も保持されます。

キャッシュ値を関数型でパッチ更新するには、読み取り後に設定（read-then-set）を行います:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### フィルターパターン {#filter-patterns}

クライアントのフィルターメソッドは `QueryFilters` オブジェクト — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` を受け取ります。`queryKey` はデフォルトで前方一致です。完全一致にするには `exact: true` を追加します。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

関数型の `predicate` 形式を使用すると、経過時間、状態、または任意のカスタム条件で無効化できます。

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

コンポーネントのマウント時のフロー:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

結果には `isStale` が公開されているため、stale-while-revalidate の実行中に控えめな「更新中」インジケーターを表示できます。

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

パターン:
1. **キャンセル（Cancel）**: 実行中のフェッチとの競合を防ぎます。
2. **スナップショット（Snapshot）**: ロールバック用に保存します。
3. **楽観的書き込み（Optimistic write）**: 即座にUIフィードバックを行います。
4. **エラー時のロールバック（Rollback on error）**: スナップショットを復元します。
5. **完了時の無効化（Invalidate on settled）**: サーバーの正確な状態と再同期します。

## タグベースの無効化 {#tag-based-invalidation}

React以外のHTTPクライアントでは、ピアに `HttpCacheManager` をアタッチし、フルエントな `.cache({ tags })` を通じて呼び出しにタグを付けます:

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

タグは任意の文字列です — 典型的なパターン:

- `user:<id>` — 特定ユーザーのクエリを無効化
- `tenant:<id>` — 特定テナントのクエリを無効化
- `entity:<type>` — 特定コレクションを無効化
- `feature:<flag>` — フラグが切り替わったときに無効化

1つのキャッシュエントリに複数のタグを付与でき、いずれか1つを無効化するとそのエントリが削除され、一致する実行中の保留読み取りも切り離されます。`cache.invalidate()` はパターンベースの無効化のためにキーの `RegExp` または `'prefix*'` 文字列も受け取ります。

`HttpCacheManager` はさらに、`clear()` 時にローテーションされる `scope` オブジェクト（実行中のキャッシュ充填を取り消し、重複排除スコープをリセットします）、一致するキャッシュポリシーとソート済みタグを共有する同時キャッシュミスを統合する `getShared(key, fetcher, options, onEntry?, signal?)`、および `maxEntries` + `maxSizeBytes` を組み合わせた書き込み順の追い出し（サイズ超過のエントリはストレージをバイパスし、無関係なエントリを追い出すことなくそのキーの古い値をクリアします）も提供します。`QueryBuilder` では、`.dedupe(intentId)` が実行中の重複排除のスコープを `(transport, cacheManager.scope, service, method, intent, optimistic)` に設定し（楽観的書き込みは明示的な `.dedupe(intentId)` がある場合にのみ重複排除されます）、`.optimistic()` と `.background()` は併用できず、`.invalidateOn(tags)` は元の `cacheManager.scope` 内で成功時に1回だけタグを無効化します。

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

ユーザーがリンクにホバーしたときにターゲットのデータをプリフェッチしておくと、遷移先が即座にレンダリングされます。`fetcher` は `AbortSignal` を受け取ります。`prefetchQuery` は、読み取りキューが満杯であっても同じキーに対してすでに保留中の読み取りがあれば合流し、キャパシティが飽和している場合はキャッシュ状態を割り当てずにスキップ（`getReadStats().rejected` をインクリメント）します。

## キャッシュ統計 {#cache-stats}

フルエントな `HttpCacheManager` はヒット/ミスの統計情報を公開しています:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

DevToolsやメトリクスダッシュボードに表示できます。

## React Query との互換性 {#react-query-parity}

netron-react の QueryCache API は、高レベルにおいて意図的に TanStack Query 互換として設計されています — React Query の使用経験があれば、そのメンタルモデルをそのまま活用できます。違いは以下のとおりです:

- キャッシュキーは自由形式ではなく `[service, method, args]` です。
- 生の fetch ではなく netron-browser がバックエンドとして動作します。
- `useService` / `useQuery` フックを通じてサブスクライブしますが、形状は同じです。

## ベストプラクティス {#best-practices}

- ほとんどの読み取りクエリでは **`staleTime` ≥ 30 秒** にする — 不要な再フェッチを削減できます。
- ダッシュボードや管理画面では **`refetchOnWindowFocus: true`** にする — タブに戻った際にデータを最新に保てます。
- レスポンスの速いミューテーションには**楽観的更新**を使用する — ただし、サーバーの正確な状態に収束させるため完了時は必ず無効化してください。
- ミューテーション後は**妥当な範囲で最も広いキーで無効化**する — ユーザー作成後に `['users']` を無効化すれば、`list` + `count` + `getUser` のすべての呼び出し元に波及します。
- **React以外のクライアントにはタグを使用する** — キーパターンよりも把握しやすくなります。
- **状態を変更する呼び出しはキャッシュしない。** `delete` / `update` は決してキャッシュから読み取るべきではありません。

## アンチパターン {#anti-patterns}

- **あらゆる場所で `staleTime: 0` にする。** キャッシュの意味がなくなり、マウントのたびに再フェッチが発生します。
- **`cacheTime: Infinity` にする。** キャッシュが無制限に増大し、ページリロード後の初回呼び出しはいずれにせよコールド状態になります。
- **複数のコンポーネントから手動でキャッシュに書き込む。** 無効化を使用してください。手動書き込みは状態のずれを生みます。
- **ページ認識のないキーでページネーション済みリストをキャッシュする。** `[users, list, {page: 1}]` と `[users, list, {page: 2}]` は別のキーにする必要があります。
- **キーストロークごとに無効化する。** デバウンスするか `onBlur` に移してください。

## 関連項目 {#see-also}

- [ブラウザクライアント](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent な `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [マルチバックエンド](./multi-backend.md) — バックエンド間で共有されるキャッシュ
