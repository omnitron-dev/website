---
sidebar_position: 6
id: "ja/frontend/netron/caching"
slug: "/ja/docs/frontend/netron/caching"
title: "キャッシュ"
description: "LRU キャッシュ、stale-while-revalidate、タグによる無効化。"
locale: "ja"
canonicalId: "frontend/netron/caching"
canonicalSha256: "120690cbb5026590"
---

# キャッシュ {#caching}

netron-browser は**流暢な（fluent）HTTP インターフェース**（`HttpCacheManager`）を通じて HTTP レスポンスをキャッシュします。netron-react はその上に React に対応したサブスクリプションを備えたクエリキャッシュを重ねます。

## 2つのキャッシュレイヤー {#two-cache-layers}

| レイヤー | 使用する場面 |
| ------- | ----------- |
| **netron-browser fluent キャッシュ** (`HttpCacheManager`) | Vanilla JS / Web Worker / React 以外の HTTP クライアント |
| **netron-react QueryCache** | React アプリ（`useQuery` で使用） |

どちらも同じ TTL / stale-while-revalidate / タグ無効化のセマンティクスを共有します。二重キャッシュは避け、どちらか一方を選択してください。

> fluent キャッシュは、`peer.queryFluentInterface(...)` を介して取得したサービスに対する呼び出しごとのオプトイン（`.cache(...)`）です。基本的な `createClient()` / `HttpClient` パスはキャッシュを**行いません** — その `http.caching` / `http.cacheTTL` オプションは現在無効です。

## netron-react の QueryCache {#netron-react-querycache}

すべての `useQuery` / `useService(...).x.useQuery` で自動的に使用されます。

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
| --------- | ---------- | ---- |
| `staleTime` | `0` | データが新鮮とみなされる時間（ミリ秒）。新鮮な間は購読時に再フェッチしません |
| `cacheTime` | `5 * 60_000` | 最後のサブスクライバーがアンマウントされてからキャッシュから削除するまでの時間（ミリ秒） |
| `refetchOnMount` | `true` | このキーを購読するコンポーネントがマウントされたときに再フェッチします |
| `refetchOnWindowFocus` | `true` | タブが再びフォーカスを得たときに再フェッチします |
| `refetchOnReconnect` | `true` | WS またはネットワークが再接続されたときに再フェッチします |
| `refetchInterval` | `false` | 定期的な再フェッチ間隔（ミリ秒）（オブザーバー間で `(cache, delay, queryKey)` ごとに1つのタイマーを共有します。実行中・キュー待ち・バックオフ中のティックや無効な値・`> 2_147_483_647` ミリ秒の値はスキップします） |
| `refetchIntervalInBackground` | `false` | タブが非表示（`document.hidden`）の間も定期ポーリングを継続します |
| `enabled` | `true` | `false` の場合はクエリをスキップします |
| `placeholderData` | — | 初回フェッチ前の初期値 |
| `select` | — | サブスクリプションごとに `data` を変換します |

### キャッシュキー {#cache-key}

`[service, method, args]` から生成されます。

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

引数は深い同値性（deep-equal）で比較されるため、`{a:1, b:2}` と `{b:2, a:1}` は一致します。低レベルのキー照合およびバッチ処理ヘルパー（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）も `@omnitron-dev/netron-react/cache` から直接インポートできます。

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

TanStack スタイルのフィルターメソッドは **client** にあり、低レベルの読み取り / 書き込みメソッドは **QueryCache**（`client.getQueryCache()`）にあります。

| メソッド | 配置場所 | 効果 |
| -------- | -------- | ---- |
| `getQueryCache().get(key)` | cache | 購読せずにキャッシュ済みデータを読み取ります |
| `getQueryCache().set(key, data)` | cache | キャッシュに直接書き込み、そのキーに対する実行中の読み取りを上書きします |
| `getQueryCache().setError(key, error)` | cache | クエリエントリに明示的なエラー状態を記録します |
| `getQueryCache().getReadStats()` | cache | 読み取りアドミッションの集計カウンター（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）を取得します（キー、ユーザー、ペイロードは含まれません） |
| `invalidateQueries(filters)` | client | 一致する通常クエリおよび無限クエリを古い状態（stale）としてマークしつつキャッシュ値は表示したままにし、アクティブなサブスクライバーを再フェッチします（無限クエリは保持されたページを順番に更新してまとめてコミットします） |
| `removeQueries(filters)` | client | キャッシュから削除します |
| `cancelQueries(filters)` | client | フィルターに一致する実行中のクエリを中止します |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | レンダリングせずにキャッシュをウォームアップします。キューが満杯でもすでに保留中の読み取りには合流し、それ以外で飽和している場合はキャッシュ状態を割り当てずにスキップします |
| `resetQueryScope()` | client | クエリスコープのリビジョン（`getQueryScopeRevision()`）をインクリメントし、クエリキャッシュとミューテーションキャッシュをクリアしてプロバイダーに通知します |
| `clear()` | client | すべてを削除します |

直接書き込み（`set`）と無効化（invalidation）は実行中の読み取りを置き換えてキャンセルを通知するため、以前のリクエストからの遅延レスポンスが新しい状態を上書きすることはありません。すべてのクエリスナップショットは `QueryRead`（`lastReadRevision: number` と `isReadConfirmed: boolean`）を追跡します。`lastReadRevision` はオブザーバー全体で受け入れられたキャッシュ読み取りごとに1回ずつ単調増加する一方、ローカル書き込み（`set`/`update`）、`invalidate`、`setError`、リトライバックオフ（`onBackoff`）、および SSR ハイドレーションは `lastReadRevision` をロールバックせずに `isReadConfirmed` を `false` にクリアします。保持されたデータと記録されたエラーがある状態で再マウントすると、失敗したバックグラウンド読み取りを隠すのではなく `'error'` ステータスが表示されます。通常クエリと無限クエリは別々のキャッシュエントリを格納しますが、クライアントのフィルターメソッド（`invalidateQueries`、`removeQueries`、`cancelQueries`）は同じ `QueryFilters` で両方に一致します。

### アカウントと権限の境界 {#account-and-permission-boundaries}

トランスポートがトークンリフレッシュを完了した後、最終的な `401` または `403` が返されると、その正確なクエリキーに対する通常エントリと無限エントリの両方（保持されたページとカーソルを含む）がクリアされ、`keepPreviousData` 経由で表示されていたコピーもすべて破棄されます。一時的な障害では最後に成功したレスポンスを表示したままにできますが、一度アクセスが拒否されると、その後の障害発生時も結果は空のままになります。

次の読み取りの前にサーバーからアクセス取り消しイベントがプッシュされた場合は、影響を受けるキーを即座にマークします。

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` はそのキーに対する保留中の読み取りをキャンセルするため、遅延レスポンスがキャッシュを再設定することはありません。また、拒否がキャッシュされている間、オブザーバーは後続の成功した読み取りまたは明示的な書き込みが行われるまで `initialData` および `placeholderData` を無視します。

Omnitron 0.4.42 以降、`NetronReactClient` は `watchAuthScope`（クライアントがメモリに保持されないよう `WeakRef` を使用）を通じて設定済みの `AuthenticationClient` を自動的に監視し、認証済みスコープ（ユーザー ID、セッション ID、ロール、権限、スコープ、トークン種別 / 発行者 / 対象者、不透明トークン、または空でないコンテキストメタデータ）が変更されるたびにクエリキャッシュとミューテーションキャッシュをリセットします。同じ検証済みスコープを保持する通常のトークンリフレッシュでは、キャッシュはそのまま維持されます。

アプリケーションが認証トークン自体以外の認可境界（たとえばアクティブなワークスペース、テナント、または組織など）を切り替える場合は、トランスポート接続を切断せずにキャッシュスコープを明示的にリセットしてください。

- 単一バックエンドの `NetronReactClient` で `client.resetQueryScope()` を呼び出します（`<NetronProvider>` はコンテキストサブツリーを `getQueryScopeRevision()` でキー付けするため、トランスポートの所有権をキー境界の外側に保ったままオブザーバーがクリーンに再マウントされます）。
- `<MultiBackendProvider cacheScope={scopeRevision}>` に不透明な `cacheScope` プロパティ（トークンではなく、テナント / 組織 / 権限のリビジョン）を渡します。
- クエリキーにアクティブなワークスペースまたはテナントを含め、認可境界を越えるときは `keepPreviousData` を無効にします。
- `pagehide`、タブの非表示、またはウィンドウのブラー時に同期的に取り下げる必要があるビューには [`useSensitiveQuery`](./react.md#usesensitivequery) を使用してください。センシティブなバリアントは通常の `useQuery` エントリから分離されたプライベートキャッシュ名前空間に格納され（かつ `dehydrate()` からも除外され）、最後のオブザーバーがアンマウントされると即座に失効し、パブリックな `remove(queryKey)`、`invalidate(queryKey)`、`cancelAll`、および 401/403 アクセス拒否によっても引き続き取り消されます。

### 制限付き共有読み取りとキャンセル {#bounded-shared-reads-and-cancellation}

各 `QueryCache` は、クエリキーの統合（coalescing）後、RPC ディスパッチ前にキャッシュごとの `QueryScheduler` を適用します。`NetronReactClient`（`cache: { maxConcurrent, maxQueued }`）または `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` の `QueryLimits` で制限を設定します。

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

無効な制限値を指定すると `RangeError` がスローされます。FIFO キューを超える個別の読み取りは `QueryCapacityError`（`retryable === false`）で拒否されますが、リトライは同じアドミッションスロットを保持します。`QueryCache` はアクティブな有効リーダーを受動的なリスナーとは別に追跡します。最後に残った有効なオブザーバーがアンマウントまたは無効化されると、非保持のバックグラウンド読み取りはマイクロタスク後に中止されます（React StrictMode および兄弟コンポーネントによる再購読は維持されます）。明示的な `refetch()`、`prefetchQuery()`、および `suspense: true` のフェッチはアンマウント後も保持されます。

キャッシュされた値を関数的にパッチするには、読み取り後に設定（read-then-set）を行います。

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### フィルターパターン {#filter-patterns}

クライアントのフィルターメソッドは、`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` という形式の `QueryFilters` オブジェクトを受け取ります。`queryKey` はデフォルトでプレフィックス一致ですが、完全一致にするには `exact: true` を追加します。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

関数形式の `predicate` を使用すると、経過時間、状態、または任意のカスタム条件で無効化できます。

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

コンポーネントマウント時のフローは次のとおりです。

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

結果には `isStale` が公開されるため、コンポーネントは stale-while-revalidate の実行中に控えめな「更新中」インジケーターを表示できます。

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

パターンは次のとおりです。
1. **キャンセル（Cancel）** — 実行中のフェッチとの競合を防ぎます。
2. **スナップショット（Snapshot）** — ロールバック用に保存します。
3. **楽観的書き込み（Optimistic write）** — 即座に UI フィードバックを返します。
4. **エラー時のロールバック（Rollback on error）** — スナップショットを復元します。
5. **完了時の無効化（Invalidate on settled）** — サーバーの最新の状態と再同期します。

## タグベースの無効化 {#tag-based-invalidation}

React 以外の HTTP クライアントでは、ピアに `HttpCacheManager` をアタッチし、fluent な `.cache({ tags })` を通じて呼び出しにタグを付けます。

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

タグは任意の文字列です。一般的なパターンは次のとおりです。

- `user:<id>` — 1人のユーザーのクエリを無効化します
- `tenant:<id>` — 1つのテナントのクエリを無効化します
- `entity:<type>` — 1つのコレクションを無効化します
- `feature:<flag>` — フラグが切り替わったときに無効化します

1つのキャッシュエントリに複数のタグを付与でき、いずれか1つを無効化するとそのエントリが削除され、一致する実行中の保留読み取りも切り離されます。`cache.invalidate()` は、パターンベースの無効化のためにキーの `RegExp` または `'prefix*'` 文字列も受け入れます。

`HttpCacheManager` はさらに、`clear()` 時にローテーションされる `scope` オブジェクト（実行中の充填を取り消し、重複排除スコープをリセットします）、一致するキャッシュポリシーとソート済みタグを共有する同時キャッシュミスを統合する `getShared(key, fetcher, options, onEntry?, signal?)`、および `maxEntries` と `maxSizeBytes` を組み合わせた書き込み順エビクション（サイズ超過エントリはストレージをバイパスし、無関係なエントリをエビクトすることなくそのキーの古い値をクリアします）も公開します。`QueryBuilder` では、`.dedupe(intentId)` が実行中の重複排除を `(transport, cacheManager.scope, service, method, intent, optimistic)` にスコープし（楽観的書き込みは明示的な `.dedupe(intentId)` がある場合にのみ重複排除されます）、`.optimistic()` と `.background()` は併用できず、`.invalidateOn(tags)` は元の `cacheManager.scope` 内で成功時に1回だけタグを無効化します。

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

ユーザーがリンクにホバーした際に対象データをプリフェッチしておくと、遷移先を瞬時にレンダリングできます。`fetcher` は `AbortSignal` を受け取ります。`prefetchQuery` は、読み取りキューが満杯であっても同じキーに対する保留中の読み取りがすでにあれば合流し、それ以外でキャパシティが飽和している場合はキャッシュ状態を割り当てずにスキップします（`getReadStats().rejected` をインクリメントします）。

## キャッシュ統計 {#cache-stats}

fluent な `HttpCacheManager` はヒット / ミス統計を公開します。

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

開発ツール（devtools）やメトリクスダッシュボードに表示できます。

## React Query との互換性 {#react-query-parity}

netron-react の QueryCache API は、高レベルにおいて意図的に TanStack Query 互換に設計されています。React Query を使ったことがあれば、そのメンタルモデルをそのまま活かせます。違いは次の点です。

- キャッシュキーは自由形式ではなく `[service, method, args]` です。
- 生の fetch ではなく netron-browser によって支えられています。
- `useService` / `useQuery` フック経由で購読します（形状は同じです）。

## ベストプラクティス {#best-practices}

- ほとんどの読み取りクエリでは **`staleTime` ≥ 30 秒** に設定します — 不要な再フェッチを省けます。
- ダッシュボードや管理画面では **`refetchOnWindowFocus: true`** に設定します — タブに戻った後にデータを最新の状態に保てます。
- 高速なフィードバックが必要なミューテーションには**楽観的更新**を使用します — ただし、サーバーの真値に収束させるため完了時（on settled）には必ず無効化してください。
- ミューテーション後は**妥当な範囲で最も広いキーで無効化**します — ユーザー作成後に `['users']` を無効化すれば、`list`、`count`、`getUser` の各呼び出し元にまとめて対応できます。
- **React 以外のクライアントではタグを使用**します — キーパターンよりも把握しやすくなります。
- **ミューテーション呼び出しはキャッシュしないでください。** `delete` / `update` がキャッシュから読み取ることは決してあってはなりません。

## アンチパターン {#anti-patterns}

- **すべての場所で `staleTime: 0` を指定すること。** キャッシュの意味がなくなり、マウントのたびに再フェッチが発生します。
- **`cacheTime: Infinity` を指定すること。** キャッシュが際限なく増大します。また、ページをリロードした後の最初の呼び出しはいずれにせよコールド状態になります。
- **複数のコンポーネントから手動でキャッシュに書き込むこと。** 無効化（invalidation）を使用してください。手動書き込みは不整合の原因になります。
- **ページ情報を考慮したキーを使わずにページネーションされたリストをキャッシュすること。** `[users, list, {page: 1}]` と `[users, list, {page: 2}]` は別のキーにする必要があります。
- **キー入力のたびに無効化すること。** デバウンス（debounce）を行うか、`onBlur` に移動してください。

## 関連項目 {#see-also}

- [ブラウザクライアント](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — フルーエントな `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [マルチバックエンド](./multi-backend.md) — バックエンド間で共有されるキャッシュ
