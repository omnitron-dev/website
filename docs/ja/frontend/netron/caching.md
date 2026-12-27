---
sidebar_position: 6
id: "ja/frontend/netron/caching"
slug: "/ja/docs/frontend/netron/caching"
title: "キャッシング"
description: "LRU キャッシュ、stale-while-revalidate、タグベースの無効化について説明します。"
locale: "ja"
canonicalId: "frontend/netron/caching"
canonicalSha256: "e41e5fa6d7a7bd78"
---

# キャッシング {#caching}

netron-browser は、**流暢な HTTP インターフェース**（`HttpCacheManager`）を通じて HTTP レスポンスをキャッシュします。netron-react はその上に React 対応のサブスクリプションを備えたクエリキャッシュを重ねます。

## 2 つのキャッシュレイヤー {#two-cache-layers}

| レイヤー | 使用場面 |
| ----- | ----------- |
| **netron-browser 流暢キャッシュ**（`HttpCacheManager`） | バニラ JS / Web Worker / 非 React の HTTP クライアント |
| **netron-react QueryCache** | React アプリ — `useQuery` によって使用されます |

どちらも同じ TTL / stale-while-revalidate / タグ無効化のセマンティクスを共有しています。どちらか一方を選択し、二重キャッシュは避けてください。

> 流暢キャッシュ（fluent cache）は、`peer.queryFluentInterface(...)` 経由で取得したサービス上の各呼び出し（`.cache(...)`）ごとにオプトインで有効化されます。基本的な `createClient()` / `HttpClient` パスはキャッシュを**行いません** — これらの `http.caching` / `http.cacheTTL` オプションは現在無効（inert）です。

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
| `staleTime` | `0` | データが N ミリ秒間フレッシュ（最新）とみなされます。フレッシュな間はサブスクライブ時に再フェッチしません |
| `cacheTime` | `5 * 60_000` | 最後のサブスクライバーがアンマウントされてから N ミリ秒後にキャッシュから破棄します |
| `refetchOnMount` | `true` | このキーをサブスクライブするコンポーネントがマウントされたときに再フェッチします |
| `refetchOnWindowFocus` | `false` | タブが再びフォーカスを得たときに再フェッチします |
| `refetchOnReconnect` | `true` | WebSocket またはネットワークが再接続されたときに再フェッチします |
| `refetchInterval` | `false` | ミリ秒単位での定期的な再フェッチ間隔 |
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

引数はディープイコール（深い等価性）で比較されます — `{a:1, b:2}` と `{b:2, a:1}` は一致します。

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

TanStack スタイルのフィルターメソッドは**クライアント**上にあり、低レベルの読み書きメソッドは **QueryCache**（`client.getQueryCache()`）上にあります：

| メソッド | 所属先 | 効果 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | サブスクライブせずにキャッシュ済みデータを読み取ります |
| `getQueryCache().set(key, data)` | cache | キャッシュに直接書き込み、そのキーに対する実行中の読み取りを上書きします |
| `getQueryCache().setError(key, error)` | cache | クエリエントリに明示的なエラー状態を記録します |
| `invalidateQueries(filters)` | client | キャッシュされた値を表示したまま、一致する通常クエリおよび無限クエリを stale としてマークします。アクティブなサブスクライバーは再フェッチを行います（無限クエリは保持されたページを順番に更新し、まとめてコミットします） |
| `removeQueries(filters)` | client | キャッシュから削除します |
| `cancelQueries(filters)` | client | フィルターに一致する実行中のクエリを中止します |
| `prefetchQuery(key, fetcher)` | client | レンダリングせずにキャッシュをウォームアップします |
| `clear()` | client | すべてのキャッシュを削除します |

直接書き込み（`set`）および無効化は、実行中の読み取りを上書きしてキャンセルを通知するため、以前のリクエストからの遅延レスポンスが新しい状態を上書きすることはありません。通常クエリと無限クエリは別々のキャッシュエントリを保存しますが、クライアントのフィルターメソッド（`invalidateQueries`、`removeQueries`、`cancelQueries`）は同じ `QueryFilters` で両方に一致します。

### アカウントと権限の境界 {#account-and-permission-boundaries}

既存のトランスポートで認証情報を変更しても、`QueryCache` は自動的にパーティショニングされません。ユーザーの切り替えやアクセス権の取り消し後に、別のアカウントやロールのキャッシュされた読み取り結果が表示されるのを防ぐには、次のようにします：

- ID の変更後もキャッシュされたビューが維持され得る場合は、アクティブなアカウントまたは権限スコープをクエリキーに含めます。
- ワークスペースや認可の境界をまたぐ場合は `keepPreviousData` を無効にします。
- サインアウト時やアカウント切り替え時に `client.clear()` を呼び出すか、新しい `NetronReactClient` を構築するか、新しい React の `key` を指定して `NetronProvider` / `MultiBackendProvider` を再マウントします。

キャッシュされた値を関数型でパッチ更新するには、読み取ってから設定します：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### フィルターパターン {#filter-patterns}

クライアントのフィルターメソッドは `QueryFilters` オブジェクト（`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`）を受け取ります。`queryKey` はデフォルトで前方一致です。完全一致にするには `exact: true` を追加します。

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

結果には `isStale` が公開されているため、stale-while-revalidate の実行中にコンポーネント側で控えめな「更新中」インジケーターを表示できます。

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
1. **キャンセル**：実行中のフェッチとの競合を回避します。
2. **スナップショット**：ロールバック用に現在の状態を保存します。
3. **楽観的書き込み**：UI に即座にフィードバックを反映します。
4. **エラー時のロールバック** — スナップショットを復元します。
5. **完了時の無効化** — サーバーの最新の状態と再同期します。

## タグベースの無効化 {#tag-based-invalidation}

非 React の HTTP クライアントでは、`HttpCacheManager` をピアにアタッチし、流暢な `.cache({ tags })` を通じて呼び出しにタグを付けます：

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

タグは任意の文字列です — 典型的なパターンは以下のとおりです：

- `user:<id>` — 特定ユーザーのクエリを無効化します
- `tenant:<id>` — 特定テナントのクエリを無効化します
- `entity:<type>` — 特定のコレクションを無効化します
- `feature:<flag>` — フラグが切り替わったときに無効化します

1 つのキャッシュエントリに複数のタグを持たせることができ、そのうちのいずれか 1 つを無効化するとエントリが削除されます。`cache.invalidate()` は、パターンベースの無効化のためにキーの `RegExp` や `'prefix*'` 文字列も受け付けます。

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

ユーザーがリンクにホバーしたときに遷移先のデータをプリフェッチしておくと、遷移先が即座にレンダリングされます。

## キャッシュ統計 {#cache-stats}

流暢な `HttpCacheManager` はヒット/ミスの統計情報を公開しています：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

開発者ツールやメトリクスダッシュボードに表示して活用できます。

## React Query との互換性 {#react-query-parity}

netron-react の QueryCache API は、高レベルにおいて意図的に TanStack Query と互換性を持つように設計されています — React Query を使ったことがあれば、そのメンタルモデルをそのまま活用できます。違いは以下のとおりです：

- キャッシュキーは自由形式ではなく `[service, method, args]` です。
- 生の fetch ではなく、netron-browser によって支えられています。
- `useService` / `useQuery` フック経由でサブスクライブしますが、インターフェースの形状は同じです。

## ベストプラクティス {#best-practices}

- ほとんどの読み取りクエリで **`staleTime` ≥ 30 秒** に設定する — 不要な再フェッチを削減できます。
- ダッシュボードや管理画面では **`refetchOnWindowFocus: true`** にする — タブに戻った後のデータを最新に保てます。
- 高速なフィードバックが必要なミューテーションには**楽観的更新**を使用する — ただし、サーバーの正しい状態に収束させるため、完了時には必ず無効化してください。
- ミューテーション後は**妥当な範囲で最も広いキーで無効化する** — ユーザー作成後に `['users']` を無効化すると、`list`、`count`、`getUser` の呼び出し元をまとめて捕捉できます。
- **非 React クライアントではタグを使用する** — キーパターンよりも直感的に管理できます。
- **変更を伴う呼び出しをキャッシュしない。** `delete` / `update` は決してキャッシュから読み取らないようにしてください。

## アンチパターン {#anti-patterns}

- **すべての場所で `staleTime: 0` にする。** キャッシュの意味が失われ、マウントのたびに再フェッチが発生します。
- **`cacheTime: Infinity` にする。** キャッシュが際限なく増大し、しかもページリロード後の初回呼び出しはいずれにせよコールドスタートになります。
- **複数のコンポーネントから手動でキャッシュへ書き込む。** 無効化を使用してください。手動書き込みは状態のずれ（ドリフト）を引き起こします。
- **ページ番号を考慮したキーなしでページネーション済みリストをキャッシュする。** `[users, list, {page: 1}]` と `[users, list, {page: 2}]` は別のキーにする必要があります。
- **キー入力のたびに無効化する。** デバウンス（debounce）を行うか、`onBlur` に移行してください。

## 関連項目 {#see-also}

- [ブラウザクライアント](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流暢な `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [マルチバックエンド](./multi-backend.md) — バックエンド間での共有キャッシュ
