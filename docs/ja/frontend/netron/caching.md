---
sidebar_position: 6
id: "ja/frontend/netron/caching"
slug: "/ja/docs/frontend/netron/caching"
title: "キャッシュ"
description: "LRU キャッシュ、stale-while-revalidate、タグベースの無効化。"
locale: "ja"
canonicalId: "frontend/netron/caching"
canonicalSha256: "a9a7d139dab3f450"
---

# キャッシュ {#caching}

netron-browser は **Fluent HTTP インターフェース**（`HttpCacheManager`）を通じて HTTP レスポンスをキャッシュします。netron-react はその上に React 対応のサブスクリプションを備えたクエリキャッシュを重ねて提供します。

## 2つのキャッシュレイヤー {#two-cache-layers}

| レイヤー | 使用する場面 |
| ----- | ----------- |
| **netron-browser fluent キャッシュ** (`HttpCacheManager`) | Vanilla JS / Web Worker / 非 React HTTP クライアント |
| **netron-react QueryCache** | React アプリ（`useQuery` で使用） |

どちらも同じ TTL / stale-while-revalidate / タグ無効化のセマンティクスを共有しています。二重キャッシュを避けるため、どちらか一方を選択してください。

> Fluent キャッシュは、`peer.queryFluentInterface(...)` で取得したサービス上の呼び出しごとにオプトイン（`.cache(...)`）で有効化します。基本的な `createClient()` / `HttpClient` のパスではキャッシュは行われ**ません** — それらの `http.caching` / `http.cacheTTL` オプションは現在機能しません。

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
| `staleTime` | `0` | データが新鮮（fresh）とみなされる期間（ミリ秒）。新鮮な間はサブスクライブ時に再フェッチしません |
| `cacheTime` | `5 * 60_000` | 最後のサブスクライバーがアンマウントされてからキャッシュを破棄するまでの時間（ミリ秒） |
| `refetchOnMount` | `true` | このキーをサブスクライブするコンポーネントがマウントされたときに再フェッチします |
| `refetchOnWindowFocus` | `true` | タブが再びフォーカスを得たときに再フェッチします |
| `refetchOnReconnect` | `true` | WS / ネットワークが再接続されたときに再フェッチします |
| `refetchInterval` | `false` | 定期的な再フェッチ間隔（ミリ秒） |
| `enabled` | `true` | `false` の場合はクエリをスキップします |
| `placeholderData` | — | 初回フェッチ完了前の初期値 |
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

引数は深い等価性（deep-equal）で比較されるため、`{a:1, b:2}` と `{b:2, a:1}` は一致します。低レベルのキー一致判定やバッチ処理ヘルパー（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）も `@omnitron-dev/netron-react/cache` から直接インポートできます。

### プログラムによるキャッシュ操作 {#programmatic-cache-access}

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

TanStack スタイルのフィルターメソッドは **client** 上にあり、低レベルの読み取り・書き込みメソッドは **QueryCache**（`client.getQueryCache()`）上にあります：

| メソッド | 所属先 | 効果 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | cache | サブスクライブせずにキャッシュ済みデータを読み取ります |
| `getQueryCache().set(key, data)` | cache | キャッシュに直接書き込み、そのキーに対する実行中の読み取りを上書き（優先）します |
| `getQueryCache().setError(key, error)` | cache | クエリエントリに明示的なエラー状態を記録します |
| `invalidateQueries(filters)` | client | 一致する通常クエリおよび無限クエリをキャッシュ済み値を表示したまま古い状態（stale）としてマークします。アクティブなサブスクライバーは再フェッチを実行します（無限クエリは保持されているページを順番に更新し、まとめてコミットします） |
| `removeQueries(filters)` | client | キャッシュから削除します |
| `cancelQueries(filters)` | client | フィルターに一致する実行中のクエリを中断します |
| `prefetchQuery(key, fetcher)` | client | レンダリングせずにキャッシュを事前に温めます |
| `clear()` | client | すべてのキャッシュを削除します |

直接書き込み（`set`）および無効化は、実行中の読み取りよりも優先されキャンセルを通知するため、以前のリクエストから遅れて届いたレスポンスが新しい状態を上書きすることはありません。通常クエリと無限クエリは別々のキャッシュエントリを保持しますが、クライアントのフィルターメソッド（`invalidateQueries`、`removeQueries`、`cancelQueries`）は同じ `QueryFilters` で両方に一致します。

### アカウントおよび権限の境界 {#account-and-permission-boundaries}

トランスポートがトークンリフレッシュを完了した後の最終的な `401` または `403` は、その厳密なクエリキーに対応する通常エントリと無限エントリの両方（保持されたページおよびカーソルを含む）をクリアし、`keepPreviousData` を介して表示されていたコピーもすべて破棄します。一時的な障害では最後に成功したレスポンスが表示されたままになることがありますが、一度アクセスが拒否されると、その後の障害発生時にも結果は空のまま維持されます。

次の読み取りの前にサーバーからアクセス取り消しイベントがプッシュされた場合は、影響を受けるキーを直ちにマークしてください：

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` はそのキーに対する保留中の読み取りをキャンセルするため、遅れたレスポンスによってキャッシュが再設定されるのを防ぎます。また、拒否状態がキャッシュされている間、オブザーバーは後続の成功した読み取りまたは明示的な書き込みが行われるまで `initialData` および `placeholderData` を無視します。

既存のトランスポート上で認証資格情報を変更しても、`QueryCache` が自動的に分割されるわけではありません。ユーザーの切り替えやアクセス権の取り消し後に、別のアカウントやロールのキャッシュされた読み取り結果が表示されるのを防ぐには、次のようにします：

- キャッシュされたビューが ID 変更をまたいで残存する可能性がある場合は、アクティブなアカウントまたは権限スコープをクエリキーに含めます。
- ワークスペースや認可境界をまたぐ場合は `keepPreviousData` を無効にします。
- サインアウト時やアカウント切り替え時に `client.clear()` を呼び出すか、新しい `NetronReactClient` を構築するか、新しい React の `key` を指定して `NetronProvider` / `MultiBackendProvider` を再マウントします。

キャッシュされた値を関数的にパッチするには、読み取り後に設定（read-then-set）を行います：

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### フィルターパターン {#filter-patterns}

クライアントのフィルターメソッドは `QueryFilters` オブジェクト（`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`）を受け取ります。`queryKey` はデフォルトで前方一致です。完全一致にするには `exact: true` を追加してください。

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
1. **キャンセル（Cancel）** — 実行中のフェッチとの競合を防ぎます。
2. **スナップショット（Snapshot）** — ロールバック用に現在の状態を保存します。
3. **楽観的書き込み（Optimistic write）** — UI に即座にフィードバックを反映します。
4. **エラー時のロールバック（Rollback on error）** — スナップショットを復元します。
5. **完了時の無効化（Invalidate on settled）** — サーバーの最新の状態と再同期します。

## タグベースの無効化 {#tag-based-invalidation}

React 以外の HTTP クライアントでは、ピアに `HttpCacheManager` をアタッチし、Fluent API の `.cache({ tags })` を通じて呼び出しにタグを付けます：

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

タグは任意の文字列です。典型的なパターンは次のとおりです：

- `user:<id>` — 特定のユーザーのクエリを無効化
- `tenant:<id>` — 特定のテナントのクエリを無効化
- `entity:<type>` — 特定のコレクションを無効化
- `feature:<flag>` — フラグが切り替わったときに無効化

1 つのキャッシュエントリに複数のタグを付与でき、そのうちのいずれか 1 つを無効化するとエントリが削除されます。`cache.invalidate()` は、パターンベースの無効化のためにキーの `RegExp` または `'prefix*'` 文字列も受け付けます。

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

ユーザーがリンクにカーソルを合わせたときに対象のデータをプリフェッチしておくことで、遷移先を瞬時にレンダリングできます。

## キャッシュ統計 {#cache-stats}

Fluent インターフェースの `HttpCacheManager` はヒット／ミス統計を公開しています：

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

開発者ツールやメトリクスダッシュボードに表示して活用できます。

## React Query との互換性 {#react-query-parity}

netron-react の QueryCache API は、高レベルな設計において意図的に TanStack Query と互換性を持たせています。React Query を使ったことがあれば、そのメンタルモデルをそのまま活かせます。相違点は次のとおりです：

- キャッシュキーは自由形式ではなく `[service, method, args]` です。
- 生の fetch ではなく netron-browser を基盤としています。
- 同じ形状の `useService` / `useQuery` フックを通じてサブスクライブします。

## ベストプラクティス {#best-practices}

- ほとんどの読み取りクエリでは **`staleTime` ≥ 30 秒** に設定します — 不要な再フェッチを削減できます。
- ダッシュボードや管理画面では **`refetchOnWindowFocus: true`** に設定します — タブに戻った後のデータを最新に保てます。
- 迅速なフィードバックが必要なミューテーションには**楽観的更新**を使用します — ただし、サーバーの正しい状態に収束させるため、完了時には必ず無効化を行ってください。
- ミューテーション後は**妥当な範囲で最も広いキーで無効化**します — ユーザー作成後に `['users']` を無効化することで、`list` + `count` + `getUser` の各呼び出し元をまとめて対象にできます。
- **非 React クライアントではタグを使用します** — キーパターンよりも直感的で把握しやすくなります。
- **変更を伴う呼び出しをキャッシュしない。** `delete` / `update` がキャッシュから読み取るべきではありません。

## アンチパターン {#anti-patterns}

- **あらゆる場所で `staleTime: 0` を指定する。** キャッシュの意味がなくなり、マウントのたびに再フェッチが発生します。
- **`cacheTime: Infinity` を指定する。** キャッシュが際限なく肥大化します。どのみちページリロード後の初回呼び出しはコールド状態になります。
- **複数のコンポーネントから手動でキャッシュに書き込む。** 無効化（invalidation）を使用してください。手動書き込みは状態のずれを招きます。
- **ページを考慮しないキーでページネーション済みリストをキャッシュする。** `[users, list, {page: 1}]` と `[users, list, {page: 2}]` は別のキーにする必要があります。
- **キー入力のたびに無効化する。** デバウンスを行うか、`onBlur` に移動してください。

## 関連項目 {#see-also}

- [ブラウザクライアント](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — Fluent `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [マルチバックエンド](./multi-backend.md) — バックエンド間で共有されるキャッシュ
