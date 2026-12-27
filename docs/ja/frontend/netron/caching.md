---
sidebar_position: 6
id: "ja/frontend/netron/caching"
slug: "/ja/docs/frontend/netron/caching"
title: "キャッシング"
description: "LRUキャッシュ、stale-while-revalidate、タグによる無効化。"
locale: "ja"
canonicalId: "frontend/netron/caching"
canonicalSha256: "d8b21813dec01133"
---

# キャッシング {#caching}

netron-browser は**流暢な HTTP インターフェース（fluent HTTP interface）**（`HttpCacheManager`）を通じて HTTP レスポンスをキャッシュし、netron-react はその上に React に対応したサブスクリプションを備えたクエリキャッシュを重ねます。

## 2つのキャッシュレイヤー {#two-cache-layers}

| レイヤー | 使用する場面 |
| ----- | ----------- |
| **netron-browser fluent cache**（`HttpCacheManager`） | バニラ JS / Web Worker / 非 React の HTTP クライアント |
| **netron-react QueryCache** | React アプリ — `useQuery` によって使用されます |

どちらも同じ TTL / stale-while-revalidate / タグ無効化のセマンティクスを共有しています。二重にキャッシュしないよう、どちらか一方を選択してください。

> fluent キャッシュは、`peer.queryFluentInterface(...)` 経由で取得したサービスに対する呼び出しごとのオプトイン（`.cache(...)`）です。基本的な `createClient()` / `HttpClient` パスではキャッシュは行われません — その `http.caching` / `http.cacheTTL` オプションは現在機能しません。

## netron-react の QueryCache {#netron-react-querycache}

すべての `useQuery` / `useService(...).x.useQuery` によって自動的に使用されます：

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
| `cacheTime` | `5 * 60_000` | 最後のサブスクライバーがアンマウントされてからキャッシュを破棄するまでの時間（ミリ秒） |
| `refetchOnMount` | `true` | このキーをサブスクライブするコンポーネントがマウントされたときに再フェッチします |
| `refetchOnWindowFocus` | `false` | タブが再びフォーカスを得たときに再フェッチします |
| `refetchOnReconnect` | `true` | WS / ネットワークが再接続したときに再フェッチします |
| `refetchInterval` | `false` | 定期的な再フェッチの間隔（ミリ秒） |
| `enabled` | `true` | `false` の場合にクエリをスキップします |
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

TanStack スタイルのフィルターメソッドは**クライアント**上に配置され、低レベルの読み書きメソッドは **QueryCache**（`client.getQueryCache()`）上に配置されています：

| メソッド | 配置先 | 効果 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | サブスクライブせずにキャッシュ済みデータを読み取ります |
| `getQueryCache().set(key, data)` | cache | キャッシュに直接書き込み、そのキーに対する進行中の読み取りを上書きします |
| `getQueryCache().setError(key, error)` | cache | クエリエントリに明示的なエラー状態を記録します |
| `invalidateQueries(filters)` | client | 一致する通常クエリおよび無限クエリをキャッシュ済みの値を表示したまま古い（stale）状態としてマークします。アクティブなサブスクライバーは再フェッチします（無限クエリは保持されたページを順番にリフレッシュし、まとめてコミットします） |
| `removeQueries(filters)` | client | キャッシュから削除します |
| `cancelQueries(filters)` | client | フィルターに一致する進行中のクエリを中止します |
| `prefetchQuery(key, fetcher)` | client | レンダリングせずにキャッシュをウォームアップします |
| `clear()` | client | すべてを削除します |

直接書き込み（`set`）と無効化（invalidation）は進行中の読み取りを無効にしてキャンセルを通知するため、以前のリクエストからの遅延レスポンスが新しい状態を上書きすることはありません。通常クエリと無限クエリは別々のキャッシュエントリを保存しますが、クライアントのフィルターメソッド（`invalidateQueries`、`removeQueries`、`cancelQueries`）は同じ `QueryFilters` で両方に一致します。

### アカウントと権限の境界 {#account-and-permission-boundaries}

トランスポートがトークンのリフレッシュを完了した後、最終的な `401` または `403` が返されると、その正確なクエリキーに対する通常エントリと無限エントリの両方（保持されたページとカーソルを含む）がクリアされ、`keepPreviousData` 経由で表示されていたコピーも破棄されます。一時的な障害では最後に成功したレスポンスが表示されたままになりますが、一度アクセスが拒否されると、その後の障害では結果は空のまま維持されます。

次の読み取りの前にサーバーからアクセス取り消しイベントがプッシュされた場合は、影響を受けるキーを即座にマークしてください：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` はそのキーに対する保留中の読み取りをキャンセルするため、遅延レスポンスによって再入力されることはなく、拒否がキャッシュされている間は、後続の成功した読み取りまたは明示的な書き込みがあるまで、オブザーバーは `initialData` と `placeholderData` を無視します。

既存のトランスポート上で認証資格情報を変更しても、`QueryCache` は自動的にパーティション分割されません。ユーザーの切り替えやアクセス権の取り消し後に、あるアカウントやロールのキャッシュされた読み取り結果が表示されるのを防ぐには：

- ID の変更をまたいでキャッシュされたビューが残る可能性がある場合は、クエリキーにアクティブなアカウントまたは権限スコープを含めてください。
- ワークスペースまたは認可の境界をまたぐ場合は `keepPreviousData` を無効にしてください。
- サインアウト時やアカウント切り替え時に `client.clear()` を呼び出すか、新しい `NetronReactClient` を構築するか、新しい React `key` を指定して `NetronProvider` / `MultiBackendProvider` を再マウントしてください。

キャッシュされた値を関数型スタイルでパッチするには、読み取ってから設定（read-then-set）します：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### フィルターパターン {#filter-patterns}

クライアントのフィルターメソッドは `QueryFilters` オブジェクトを受け取ります — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`。`queryKey` はデフォルトで前方一致（prefix match）です。完全一致にするには `exact: true` を追加してください。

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

コンポーネントがマウントされたときのフロー：

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

結果には `isStale` が公開されているため、stale-while-revalidate の実行中に控えめな「更新中」インジケーターをコンポーネントで表示できます。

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
1. **キャンセル（Cancel）**：進行中のフェッチとの競合を防ぎます。
2. **スナップショット（Snapshot）**：ロールバック用に保存します。
3. **楽観的書き込み（Optimistic write）**：即座に UI へフィードバックを反映します。
4. **エラー時のロールバック（Rollback on error）**：スナップショットを復元します。
5. **完了時の無効化（Invalidate on settled）**：サーバーの正確な状態と再同期します。

## タグベースの無効化 {#tag-based-invalidation}

非 React の HTTP クライアントでは、`HttpCacheManager` をピアにアタッチし、fluent な `.cache({ tags })` を通じて呼び出しにタグを付けます：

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

- `user:<id>` — 1人のユーザーのクエリを無効化
- `tenant:<id>` — 1つのテナントのクエリを無効化
- `entity:<type>` — 1つのコレクションを無効化
- `feature:<flag>` — フラグが切り替わったときに無効化

単一のキャッシュエントリに複数のタグを持たせることができ、いずれか1つを無効化するとエントリが削除されます。`cache.invalidate()` は、パターンベースの無効化のためにキーの `RegExp` または `'prefix*'` 文字列も受け付けます。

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

ユーザーがリンクにホバーしたときに遷移先のデータをプリフェッチしておけば、遷移先が瞬時にレンダリングされます。

## キャッシュ統計 {#cache-stats}

fluent な `HttpCacheManager` はヒット・ミスの統計情報を公開しています：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

開発者ツール（devtools）やメトリクスダッシュボードに表示できます。

## React Query との互換性 {#react-query-parity}

netron-react の QueryCache API は、高レベルにおいて意図的に TanStack Query 互換に設計されています — React Query を使ったことがあれば、そのメンタルモデルをそのまま活かせます。違いは次のとおりです：

- キャッシュキーは自由形式ではなく `[service, method, args]` です。
- 生の fetch ではなく netron-browser によって支えられています。
- `useService` / `useQuery` フック経由でサブスクライブし、同じ形状を持ちます。

## ベストプラクティス {#best-practices}

- **ほとんどの読み取りクエリで `staleTime` ≥ 30 秒**：不要な再フェッチを削減します。
- **ダッシュボードや管理画面で `refetchOnWindowFocus: true`**：タブに戻った後にデータを最新の状態に保ちます。
- **高速なフィードバックが必要なミューテーションに楽観的更新**：ただし、サーバーの正確な状態に収束させるため、完了時には必ず無効化してください。
- **ミューテーション後は妥当な範囲で最も広いキーで無効化**：ユーザー作成後に `['users']` を無効化すれば、`list` + `count` + `getUser` の呼び出し元をまとめて捕捉できます。
- **非 React クライアントにはタグを使用**：キーのパターンよりも見通しよく管理できます。
- **変更系（mutating）の呼び出しをキャッシュしない**：`delete` / `update` は決してキャッシュから読み取らないようにしてください。

## アンチパターン {#anti-patterns}

- **あらゆる場所で `staleTime: 0` にする**：キャッシュの意味がなくなり、マウントのたびに再フェッチが発生します。
- **`cacheTime: Infinity` にする**：キャッシュが無制限に肥大化し、ページリロード後の初回呼び出しはいずれにせよコールドになります。
- **複数のコンポーネントから手動でキャッシュへ書き込む**：無効化（invalidation）を使用してください。手動書き込みは不整合の原因になります。
- **ページを意識したキーなしでページネーションされたリストをキャッシュする**：`[users, list, {page: 1}]` と `[users, list, {page: 2}]` は別のキーでなければなりません。
- **1文字入力するたびに無効化する**：デバウンスするか `onBlur` に移動してください。

## 関連項目 {#see-also}

- [Browser client](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent な `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Multi-backend](./multi-backend.md) — バックエンド間で共有されるキャッシュ
