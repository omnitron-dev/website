---
sidebar_position: 6
id: "ja/frontend/netron/caching"
slug: "/ja/docs/frontend/netron/caching"
title: "キャッシュ"
description: "LRU キャッシュ、stale-while-revalidate、タグによる無効化。"
locale: "ja"
canonicalId: "frontend/netron/caching"
canonicalSha256: "777b917ac7153d66"
---

# キャッシュ {#caching}

netron-browser は、**流暢な（fluent）HTTP インターフェース**（`HttpCacheManager`）を通じて HTTP レスポンスをキャッシュします。netron-react はその上に、React のライフサイクルに対応したサブスクリプション機能を持つクエリキャッシュを重ねて提供します。

## 2つのキャッシュレイヤー {#two-cache-layers}

| レイヤー | 使用する場面 |
| ----- | ----------- |
| **netron-browser fluent キャッシュ**（`HttpCacheManager`） | バニラ JS / Web Worker / 非 React HTTP クライアント |
| **netron-react QueryCache** | React アプリ — `useQuery` で使用 |

どちらも同じ TTL / stale-while-revalidate / タグ無効化のセマンティクスを共有しています。二重キャッシュを避けるため、どちらか一方を選択してください。

> fluent キャッシュは、`peer.queryFluentInterface(...)` で取得したサービスに対して呼び出しごとにオプトイン（`.cache(...)`）で有効化します。基本的な `createClient()` / `HttpClient` の経路ではキャッシュは行われ**ません**（`NetronClientOptions.http` にはキャッシュオプションがなく、マルチバックエンド用の `HttpBackendOptions` にのみ、機能しないレガシーフィールドである `caching`/`cacheTTL`/`batching` が残されています）。

## netron-react QueryCache {#netron-react-querycache}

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
| ------ | ------- | ------- |
| `staleTime` | `0` | データが鮮度（fresh）を保つ期間（ミリ秒）。鮮度が保たれている間は、マウント時やサブスクライブ時に再フェッチしません |
| `cacheTime` | `5 * 60_000` | 最後のサブスクライバーがアンマウントされてからキャッシュから破棄されるまでの時間（ミリ秒） |
| `refetchOnWindowFocus` | `true` | タブが再びフォーカスを得たときに再フェッチします |
| `refetchOnReconnect` | `true` | WS / ネットワークが再接続されたときに再フェッチします |
| `refetchInterval` | `false` | 定期的な再フェッチ間隔（ミリ秒）。オブザーバー間で `(cache, delay, queryKey)` ごとに1つのタイマーを共有し、実行中・キュー待ち・バックオフ中のティックおよび無効値や `> 2_147_483_647` ms の値はスキップします |
| `refetchIntervalInBackground` | `false` | タブが非表示（`document.hidden`）の間も定期ポーリングを継続します |
| `enabled` | `true` | `false` の場合、クエリをスキップします |
| `placeholderData` | — | 初回フェッチ完了前に使用する初期値 |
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

引数はディープイコール（deep-equal）で比較されるため、`{a:1, b:2}` と `{b:2, a:1}` は一致します。低レベルのキー照合およびバッチ処理ヘルパー（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）は、`@omnitron-dev/netron-react/cache` から直接インポートすることもできます。

### プログラムからのキャッシュアクセス {#programmatic-cache-access}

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
      <Button onClick={() => client.setQueryData(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

TanStack スタイルのフィルターメソッドは**クライアント**上にあり、低レベルの読み書きメソッドは **QueryCache**（`client.getQueryCache()`）上にあります。

| メソッド | 定義場所 | 効果 |
| ------ | -------- | ------ |
| `getQueryCache().get(key)` | キャッシュ | サブスクライブせずにキャッシュ済みデータを読み取ります |
| `getQueryCache().set(key, data)` | キャッシュ | キャッシュに直接書き込み、そのキーに対する実行中の読み取りを上書きして無効化します |
| `getQueryCache().setError(key, error)` | キャッシュ | クエリエントリに明示的なエラー状態を記録します |
| `getQueryCache().getReadStats()` | キャッシュ | 読み取りアドミッションの集計カウンター（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）を取得します（キー、ユーザー、ペイロードは含まれません） |
| `invalidateQueries(filters)` | クライアント | 一致する通常クエリおよび無限クエリを stale とマークしつつ、キャッシュ値を表示したままにします。アクティブなサブスクライバーは再フェッチを行います（無限クエリは保持されているページを順に更新してまとめてコミットします） |
| `removeQueries(filters)` | クライアント | キャッシュから削除します |
| `cancelQueries(filters)` | クライアント | フィルターに一致する実行中のクエリを中断します |
| `prefetchQuery(key, (signal) => ..., opts?)` | クライアント | レンダリングせずにキャッシュをウォームアップします。キューが満杯でもすでに保留中の読み取りがあれば合流し、それ以外で飽和している場合はキャッシュ状態を割り当てずにスキップします |
| `resetQueryScope()` | クライアント | クエリスコープのリビジョン（`getQueryScopeRevision()`）をインクリメントし、クエリキャッシュとミューテーションキャッシュをクリアしてプロバイダーに通知します |
| `clear()` | クライアント | すべてを削除します |

直接書き込み（`set`）および無効化は実行中の読み取りに優先してキャンセルを通知するため、以前のリクエストから遅延して届いたレスポンスが新しい状態を上書きすることはありません。すべてのクエリスナップショットは `QueryRead`（`lastReadRevision: number` と `isReadConfirmed: boolean`）を追跡します。`lastReadRevision` はオブザーバー間で受け入れられたキャッシュ読み取りごとに1回ずつ単調増加し、ローカル書き込み（`set`/`update`）、`invalidate`、`setError`、リトライのバックオフ（`onBackoff`）、および SSR ハイドレーションは `lastReadRevision` をロールバックすることなく `isReadConfirmed` を `false` にリセットします。保持されたデータと記録されたエラーがある状態で再マウントすると、失敗したバックグラウンド読み取りを隠すのではなく `'error'` ステータスが表面化します。通常クエリと無限クエリは別々のキャッシュエントリを保持しますが、クライアントのフィルターメソッド（`invalidateQueries`、`removeQueries`、`cancelQueries`）は同じ `QueryFilters` で両方に一致します。

### アカウントと権限の境界 {#account-and-permission-boundaries}

トランスポートがトークンのリフレッシュを完了した後、最終的な `401` または `403` が返されると、その正確なクエリキーに対する通常エントリと無限エントリの両方（保持されたページやカーソルを含む）がクリアされ、`keepPreviousData` によって表示されていたコピーも破棄されます。一時的な障害では最後に成功したレスポンスが表示されたままになることがありますが、一度アクセスが拒否されると、その後の障害発生時にも結果は空のまま維持されます。

次の読み取り前にサーバーからアクセス取り消しイベントがプッシュされた場合は、影響を受けるキーを即座にマークしてください。

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` はそのキーに対する保留中の読み取りをキャンセルするため、遅延レスポンスによってデータが再設定されることはありません。また、拒否状態がキャッシュされている間、後続の読み取り成功または明示的な書き込みが行われるまで、オブザーバーは `initialData` および `placeholderData` を無視します。

Omnitron 0.4.42 以降、`NetronReactClient` は設定された `AuthenticationClient` を `watchAuthScope` 経由で自動的に監視し（クライアントがメモリに保持されないよう `WeakRef` を使用）、認証済みスコープ（ユーザー ID、セッション ID、ロール、権限、スコープ、トークンのタイプ/発行者/オーディエンス、不透明トークン、または空でないコンテキストメタデータ）が変化するたびにクエリキャッシュとミューテーションキャッシュをリセットします。同じ検証済みスコープを保持する通常のトークンリフレッシュでは、キャッシュはそのまま維持されます。

アプリケーションが認証トークン自体以外の認可境界（たとえばアクティブなワークスペース、テナント、組織など）を切り替える場合は、トランスポート接続を切断せずにキャッシュスコープを明示的にリセットしてください。

- シングルバックエンドの `NetronReactClient` で `client.resetQueryScope()` を呼び出します（`<NetronProvider>` はコンテキストのサブツリーに `getQueryScopeRevision()` をキーとして設定するため、トランスポートの所有権をキー境界の外側に保ったままオブザーバーがクリーンに再マウントされます）。
- `<MultiBackendProvider cacheScope={scopeRevision}>` に不透明な `cacheScope` prop（トークンではなく、テナント/組織/権限のリビジョン値）を渡します。
- クエリキーにアクティブなワークスペースまたはテナントを含め、認可境界をまたぐ場合は `keepPreviousData` を無効にします。
- `pagehide`、タブの非表示、またはウィンドウのフォーカス喪失時に同期的にデータを引き下げる必要があるビューには、[`useSensitiveQuery`](./react.md#usesensitivequery) を使用します。機密バリアントは通常の `useQuery` エントリから分離されたプライベートキャッシュ名前空間に格納され（`dehydrate()` からも除外されます）、最後のオブザーバーがアンマウントされると即座に失効し、パブリックな `remove(queryKey)`、`invalidate(queryKey)`、`cancelAll`、および 401/403 アクセス拒否によっても取り消されます。

### 上限付き共有読み取りとキャンセル {#bounded-shared-reads-and-cancellation}

各 `QueryCache` は、クエリキーの統合（coalescing）の後、かつ RPC ディスパッチの前に、キャッシュごとの `QueryScheduler` を適用します。制限値は `NetronReactClient` の `QueryLimits`（`cache: { maxConcurrent, maxQueued }`）または `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` で設定します。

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

無効な制限値を指定すると `RangeError` がスローされます。FIFO キューを超える個別の読み取りは `QueryCapacityError`（`retryable === false`）で拒否される一方、リトライは同じアドミッションスロットを保持します。`QueryCache` はまた、アクティブな有効リーダーを受動的なリスナーとは別に追跡します。最後の有効なオブザーバーがアンマウントまたは無効化されると、保持対象外のバックグラウンド読み取りはマイクロタスク後に中断されます（React StrictMode および兄弟コンポーネントによる再サブスクライブは維持されます）。明示的な `refetch()`、`prefetchQuery()`、および `suspense: true` によるフェッチはアンマウント後も保持されます。

キャッシュ値を直接読み取ったり関数的にパッチを適用したりするには、`client.getQueryData(queryKey)` と `client.setQueryData(queryKey, updater)`（アクティブなオブザーバーに `'queryUpdated'` を発行します）を使用します。

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### フィルターパターン {#filter-patterns}

クライアントのフィルターメソッドは `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` の形式の `QueryFilters` オブジェクトを受け取ります。`queryKey` はデフォルトで前方一致（プレフィックス一致）ですが、`exact: true` を追加すると完全一致になります。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

関数形式の `predicate` を使うと、経過時間、状態、または任意のカスタム条件で無効化できます。

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

コンポーネントがマウントされたときの流れは次のとおりです。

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
  onMutate: async ([newProfile]) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get<User>(['users', 'getUser', userId]);

    // 3. Optimistically update
    if (previous) {
      cache.set(['users', 'getUser', userId], {
        ...previous,
        ...newProfile,
      });
    }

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
1. **キャンセル** — 実行中のフェッチとの競合を防ぎます。
2. **スナップショット** — ロールバック用に現在の状態を保存します。
3. **楽観的書き込み** — UI に即座にフィードバックを反映します。
4. **エラー時のロールバック** — スナップショットを復元します。
5. **完了時の無効化** — サーバーの最新の状態と再同期します。

## タグベースの無効化 {#tag-based-invalidation}

非 React HTTP クライアントでは、`HttpCacheManager` をピアにアタッチし、fluent インターフェースの `.cache({ tags })` を通じて呼び出しにタグを付与します。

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
  .getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

タグは任意の文字列です。代表的なパターンは次のとおりです。

- `user:<id>` — 特定ユーザーのクエリを無効化
- `tenant:<id>` — 特定テナントのクエリを無効化
- `entity:<type>` — 特定コレクションを無効化
- `feature:<flag>` — フラグが切り替わったときに無効化

1つのキャッシュエントリには複数のタグを付与でき、いずれか1つのタグを無効化すると、そのエントリが削除され、一致する実行中の保留読み取りも切り離されます。`cache.invalidate()` は、パターンベースの無効化のためにキーの `RegExp` または `'prefix*'` 文字列も受け取ります。

`HttpCacheManager` はさらに、`clear()` 時にローテーションされる `scope` オブジェクト（実行中のキャッシュ充填を取り消し、重複排除スコープをリセットします）、一致するキャッシュポリシーとソート済みタグを共有する同時キャッシュミスを統合する `getShared(key, fetcher, options, onEntry?, signal?)`、および `maxEntries` と `maxSizeBytes` を組み合わせた書き込み順エビクション（上限サイズを超えるエントリは保存をバイパスし、無関係なエントリを退避させることなくそのキーの古い値のみをクリアします）も提供します。`QueryBuilder` では、`.dedupe(intentId)` が実行中の重複排除スコープを `(transport, cacheManager.scope, service, method, intent, optimistic)` に限定します（楽観的書き込みは明示的な `.dedupe(intentId)` がある場合にのみ重複排除されます）。また、`.optimistic()` と `.background()` は併用できず、`.invalidateOn(tags)` は成功時に元の `cacheManager.scope` 内でタグを1回無効化します。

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

ユーザーがリンクにホバーしたときに遷移先のデータをプリフェッチしておくと、遷移先を即座にレンダリングできます。`fetcher` には `AbortSignal` が渡されます。`prefetchQuery` は、読み取りキューが満杯であっても同じキーに対する保留中の読み取りがすでにある場合はそれに参加し、そうでない場合にキャパシティが飽和しているときはキャッシュ状態を割り当てずにスキップします（このとき `getReadStats().rejected` がインクリメントされます）。

## キャッシュ統計 {#cache-stats}

fluent な `HttpCacheManager` はヒット/ミス統計を公開しています。

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

開発者ツールやメトリクスダッシュボードに表示できます。

## React Query との互換性 {#react-query-parity}

netron-react の QueryCache API は、高レベルでは意図的に TanStack Query との互換性を持つように設計されているため、React Query の使用経験があればメンタルモデルをそのまま活かせます。違いは次のとおりです。

- キャッシュキーは自由形式ではなく `[service, method, args]` です。
- 生の fetch ではなく netron-browser をバックエンドとしています。
- `useService` / `useQuery` フック経由でサブスクライブしますが、インターフェースの形状は同じです。

## ベストプラクティス {#best-practices}

- ほとんどの読み取りクエリでは **`staleTime` ≥ 30 s** にする — 不要な再フェッチを削減できます。
- ダッシュボードや管理画面では **`refetchOnWindowFocus: true`** にする — タブに戻った後でもデータを最新に保てます。
- 素早いフィードバックが必要なミューテーションには **楽観的更新** を使う — ただし、サーバーの最新の状態と一致させるため、完了時には必ず無効化してください。
- ミューテーション後は **妥当な範囲で最も広いキーで無効化** する — ユーザー作成後に `['users']` を無効化すれば、`list` + `count` + `getUser` の各呼び出し元をまとめて更新できます。
- **非 React クライアントではタグを使う** — キーパターンよりも見通しよく管理できます。
- **状態を変更する呼び出しはキャッシュしない** — `delete` / `update` は決してキャッシュから読み取らないようにしてください。

## アンチパターン {#anti-patterns}

- **あらゆる場所で `staleTime: 0` を指定する。** キャッシュの意味がなくなり、マウントのたびに再フェッチが発生します。
- **`cacheTime: Infinity` を指定する。** キャッシュが際限なく肥大化します。ページをリロードした後の最初の呼び出しは、いずれにしてもコールド状態になります。
- **複数のコンポーネントから手動でキャッシュへ書き込む。** 無効化（invalidation）を使用してください。手動での書き込みは不整合（ドリフト）の原因になります。
- **ページ情報を考慮しないキーでページネーションされたリストをキャッシュする。** `[users, list, {page: 1}]` と `[users, list, {page: 2}]` は別のキーにする必要があります。
- **キー入力のたびに無効化する。** デバウンス処理を行うか、`onBlur` に移動してください。

## 関連項目 {#see-also}

- [ブラウザクライアント](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流暢な（fluent）`HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [マルチバックエンド](./multi-backend.md) — バックエンド間で共有されるキャッシュ
