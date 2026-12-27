---
sidebar_position: 6
id: "ja/frontend/netron/caching"
slug: "/ja/docs/frontend/netron/caching"
title: "キャッシング"
description: "LRUキャッシュ、stale-while-revalidate、タグベースの無効化について解説します。"
locale: "ja"
canonicalId: "frontend/netron/caching"
canonicalSha256: "f693e04b7bcd3f4d"
---

# キャッシング {#caching}

netron-browser は、**fluent HTTPインターフェース**（`HttpCacheManager`）を通じてHTTPレスポンスをキャッシュします。netron-react はその上に、React対応のサブスクリプションを備えたクエリキャッシュを重ねて提供します。

## 2つのキャッシュレイヤー {#two-cache-layers}

| レイヤー | 使用する場面 |
| ----- | ----------- |
| **netron-browser fluentキャッシュ** (`HttpCacheManager`) | バニラJS / Web Worker / 非ReactのHTTPクライアント |
| **netron-react QueryCache** | Reactアプリ — `useQuery` で使用 |

どちらも同じTTL / stale-while-revalidate / タグ無効化のセマンティクスを共有しています。二重キャッシュを避けるため、どちらか一方を選択してください。

> fluentキャッシュは、`peer.queryFluentInterface(...)` 経由で取得したサービスでの呼び出し単位のオプトイン（`.cache(...)`）です。基本的な `createClient()` / `HttpClient` パスではキャッシュは**行われません** — その `http.caching` / `http.cacheTTL` オプションは現在機能しません。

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
| ------ | ------- | ------- |
| `staleTime` | `0` | データが新鮮（fresh）とみなされる期間（ミリ秒）。新鮮な間はサブスクライブ時の再取得を行いません |
| `cacheTime` | `5 * 60_000` | 最後のサブスクライバーがアンマウントされてからキャッシュを破棄するまでの期間（ミリ秒） |
| `refetchOnMount` | `true` | このキーをサブスクライブするコンポーネントがマウントされたときに再取得します |
| `refetchOnWindowFocus` | `false` | タブが再びフォーカスを得たときに再取得します |
| `refetchOnReconnect` | `true` | WS / ネットワークが再接続されたときに再取得します |
| `refetchInterval` | `false` | 定期的な再取得の間隔（ミリ秒） |
| `enabled` | `true` | `false` の場合はクエリをスキップします |
| `placeholderData` | — | 初回フェッチ完了前の初期値 |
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

引数は深い等価性（deep-equal）で比較されます — `{a:1, b:2}` と `{b:2, a:1}` は一致します。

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

TanStackスタイルのフィルターメソッドは **client** にあり、低レベルの読み書きメソッドは **QueryCache**（`client.getQueryCache()`）にあります:

| メソッド | 所属先 | 効果 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | サブスクライブせずにキャッシュ済みデータを読み取ります |
| `getQueryCache().set(key, data)` | cache | キャッシュに直接書き込みます |
| `invalidateQueries(filters)` | client | 古い（stale）状態としてマークし、サブスクライバーが再取得するようにします |
| `removeQueries(filters)` | client | キャッシュから削除します |
| `cancelQueries(filters)` | client | フィルターに一致する実行中のクエリを中止します |
| `prefetchQuery(key, fetcher)` | client | レンダリングせずにキャッシュを事前に温めます |
| `clear()` | client | すべてを破棄します |

キャッシュされた値を関数的にパッチ更新するには、読み取り後に設定（read-then-set）を行います:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### フィルターパターン {#filter-patterns}

クライアントのフィルターメソッドは `QueryFilters` オブジェクト（`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`）を受け取ります。`queryKey` はデフォルトで前方一致です。完全一致にする場合は `exact: true` を追加してください。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

関数形式の `predicate` を使うと、経過時間、状態、または任意のカスタム条件によって無効化できます。

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

コンポーネントがマウントされたときのフロー:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

`isStale` が結果に含まれて公開されるため、コンポーネントは stale-while-revalidate の実行中に控えめな「更新中」インジケーターを表示できます。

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
1. **キャンセル（Cancel）** — 実行中のフェッチとの競合を防ぎます。
2. **スナップショット（Snapshot）** — ロールバック用に保存します。
3. **楽観的書き込み（Optimistic write）** — 即座にUIへフィードバックを反映します。
4. **エラー時のロールバック（Rollback on error）** — スナップショットを復元します。
5. **完了時の無効化（Invalidate on settled）** — サーバーの最新の状態と再同期します。

## タグベースの無効化 {#tag-based-invalidation}

React以外のHTTPクライアントでは、`HttpCacheManager` をピアにアタッチし、fluentな `.cache({ tags })` を通じて呼び出しにタグを付けます:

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

タグは任意の文字列です — 典型的なパターンは次のとおりです:

- `user:<id>` — 特定のユーザーのクエリを無効化
- `tenant:<id>` — 特定のテナントのクエリを無効化
- `entity:<type>` — 特定のコレクションを無効化
- `feature:<flag>` — フラグが切り替わったときに無効化

1つのキャッシュエントリに複数のタグを持たせることができ、そのうちいずれか1つを無効化するとエントリが削除されます。また、`cache.invalidate()` はパターンベースの無効化のためにキーの `RegExp` や `'prefix*'` 文字列も受け付けます。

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
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

ユーザーがリンクにホバーしたときに遷移先のデータをプリフェッチしておくことで、遷移先を即座にレンダリングできます。

## キャッシュ統計 {#cache-stats}

fluentな `HttpCacheManager` はヒット/ミスの統計情報を公開しています:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

devtoolsやメトリクスダッシュボードに表示して活用できます。

## React Queryとの互換性 {#react-query-parity}

netron-react の QueryCache API は、高レベルな設計において意図的に TanStack Query と互換性を持たせてあります — React Query を使ったことがあれば、そのメンタルモデルをそのまま活用できます。主な違いは次のとおりです:

- キャッシュキーは自由形式ではなく `[service, method, args]` です。
- 生の fetch ではなく netron-browser を基盤としています。
- `useService` / `useQuery` フック経由でサブスクライブしますが、基本的な形状は同じです。

## ベストプラクティス {#best-practices}

- **ほとんどの読み取りクエリには `staleTime` ≥ 30秒を設定する** — 不要な再取得を削減できます。
- **ダッシュボードや管理画面では `refetchOnWindowFocus: true` にする** — タブに戻った際にデータを最新の状態に保てます。
- **高速なフィードバックが必要なミューテーションには楽観的更新を使う** — ただし、サーバーの正しい状態と収束させるため、完了時（settled）には必ず無効化してください。
- **ミューテーション後は実用上最も広いキーで無効化する** — ユーザー作成後に `['users']` を無効化すれば、`list` + `count` + `getUser` の呼び出し元をまとめて捕捉できます。
- **非Reactクライアントにはタグを使用する** — キーのパターンよりも把握・管理が容易です。
- **変更を伴う呼び出しはキャッシュしない** — `delete` / `update` がキャッシュから読み取るべきではありません。

## アンチパターン {#anti-patterns}

- **すべての場所で `staleTime: 0` にする** — キャッシュの意味がなくなり、マウントのたびに再取得が発生します。
- **`cacheTime: Infinity` にする** — キャッシュが無制限に肥大化します。ページリロード後の最初の呼び出しはいずれにしてもコールド状態になります。
- **複数のコンポーネントから手動でキャッシュへ書き込む** — 無効化を使用してください。手動書き込みはデータの不整合を招きます。
- **ページを認識するキーなしでページネーションされたリストをキャッシュする** — `[users, list, {page: 1}]` と `[users, list, {page: 2}]` は別々のキーである必要があります。
- **キーストロークのたびに無効化する** — デバウンス（debounce）を行うか、`onBlur` に移動してください。

## 関連項目 {#see-also}

- [ブラウザクライアント](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluentな `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [マルチバックエンド](./multi-backend.md) — バックエンド間で共有されるキャッシュ
