---
sidebar_position: 6
id: "ja/frontend/netron/caching"
slug: "/ja/docs/frontend/netron/caching"
title: "キャッシュ"
description: "LRU キャッシュ、stale-while-revalidate、タグによる無効化。"
locale: "ja"
canonicalId: "frontend/netron/caching"
canonicalSha256: "40adc27c19c96b56"
---

# キャッシュ {#caching}

netron-browser は **fluent HTTP インターフェース**（`HttpCacheManager`）を通じて HTTP レスポンスをキャッシュし、netron-react はその上に React を意識したサブスクリプション機能を備えたクエリキャッシュを重ねます。

## 2つのキャッシュレイヤー {#two-cache-layers}

| レイヤー | 使用する場面 |
| ------- | ------------ |
| **netron-browser fluent キャッシュ**（`HttpCacheManager`） | バニラ JS / Web Worker / React 以外の HTTP クライアント |
| **netron-react QueryCache** | React アプリ — `useQuery` で使用 |

どちらも同じ TTL / stale-while-revalidate / タグ無効化のセマンティクスを共有しています。二重キャッシュを避けるため、どちらか一方を選択してください。

> fluent キャッシュは、`peer.queryFluentInterface(...)` で取得したサービスに対する呼び出しごとのオプトイン（`.cache(...)`）です。基本的な `createClient()` / `HttpClient` のパスではキャッシュ**されません**（`NetronClientOptions.http` にはキャッシュオプションがなく、マルチバックエンドの `HttpBackendOptions` にのみ、機能しないレガシーフィールドの `caching`/`cacheTTL`/`batching` が残っています）。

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
| ---------- | ---------- | ---- |
| `staleTime` | `0` | データが N ミリ秒間フレッシュ（新鮮）とみなされ、その間はマウントやサブスクライブ時に再フェッチしません |
| `cacheTime` | `5 * 60_000` | 最後のサブスクライバーがアンマウントされてから N ミリ秒後にキャッシュから削除します |
| `refetchOnWindowFocus` | `true` | タブが再びフォーカスを得たときに再フェッチします |
| `refetchOnReconnect` | `true` | WS またはネットワークが再接続したときに再フェッチします |
| `refetchInterval` | `false` | ミリ秒単位の定期的な再フェッチ（オブザーバー間で `(cache, delay, queryKey)` ごとに1つのタイマーを共有し、実行中・キュー待ち・バックオフ中のティックや無効な値・`> 2_147_483_647` ms の値はスキップします） |
| `refetchIntervalInBackground` | `false` | タブが非表示（`document.hidden`）の間も定期ポーリングを継続します |
| `enabled` | `true` | `false` のときはクエリをスキップします |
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

引数はディープイコール（deep-equal）で比較されるため、`{a:1, b:2}` と `{b:2, a:1}` は一致します。低レベルのキー照合やバッチ処理のヘルパー（`hashQueryKey`、`matchQueryKey`、`matchQueryFilters`、`batchUpdates`、`deepEqual`、`calculateRetryDelay`、`createAbortSignal`）も、`@omnitron-dev/netron-react/cache` から直接インポートできます。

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

| メソッド | 定義先 | 効果 |
| -------- | ------ | ---- |
| `getQueryCache().get(key)` | cache | サブスクライブせずにキャッシュ済みデータを読み取ります |
| `getQueryCache().set(key, data)` | cache | キャッシュに直接書き込み、そのキーで実行中の読み取りを置き換えます |
| `getQueryCache().setError(key, error)` | cache | クエリエントリに明示的なエラー状態を記録します |
| `getQueryCache().getReadStats()` | cache | 読み取りアドミッションの集計カウンター（`active`、`queued`、`peak`、`peakQueued`、`started`、`joined`、`rejected`、`cancelled`、`retries`）を取得します（キー、ユーザー、ペイロードは含まれません） |
| `invalidateQueries(filters)` | client | 一致する通常クエリおよび無限クエリを stale としてマークしつつ、キャッシュ済みの値は表示したままにします。アクティブなサブスクライバーは再フェッチします（無限クエリは保持されているページを順番に更新し、まとめてコミットします） |
| `removeQueries(filters)` | client | キャッシュから削除します |
| `cancelQueries(filters)` | client | フィルターに一致する実行中のクエリを中止します |
| `prefetchQuery(key, (signal) => ..., opts?)` | client | レンダリングせずにキャッシュをウォームアップします。キューが満杯であってもすでに保留中の読み取りには合流し、飽和状態の新規リクエストはキャッシュ状態を確保せずにスキップします |
| `resetQueryScope()` | client | クエリスコープのリビジョン（`getQueryScopeRevision()`）をインクリメントし、クエリおよびミューテーションキャッシュをクリアしてプロバイダーに通知します |
| `clear()` | client | すべてを削除します |

直接書き込み（`set`）と無効化（invalidation）は、実行中の読み取りを置き換えてキャンセルシグナルを送るため、以前のリクエストの遅延レスポンスが新しい状態を上書きすることはありません。すべてのクエリスナップショットは `QueryRead`（`lastReadRevision: number` および `isReadConfirmed: boolean`）を追跡します。`lastReadRevision` はオブザーバー間で受理されたキャッシュ読み取りごとに単調増加し、ローカル書き込み（`set`/`update`）、`invalidate`、`setError`、リトライバックオフ（`onBackoff`）、および SSR ハイドレーションは `lastReadRevision` を巻き戻すことなく `isReadConfirmed` を `false` にクリアします。保持されたデータと記録されたエラーがある状態で再マウントすると、失敗したバックグラウンド読み取りを隠すのではなく `'error'` ステータスが表示されます。通常クエリと無限クエリは別々のキャッシュエントリを保持しますが、クライアントのフィルターメソッド（`invalidateQueries`、`removeQueries`、`cancelQueries`）は同じ `QueryFilters` で両方に一致します。

### アカウントと権限の境界 {#account-and-permission-boundaries}

トランスポートがトークンのリフレッシュを完了した後、最終的な `401` または `403` レスポンスを受け取ると、その完全一致のクエリキーに対する通常エントリと無限エントリの両方（保持されたページおよびカーソルを含む）がクリアされ、`keepPreviousData` によって表示されていたコピーもすべて破棄されます。一時的な通信障害では最後に成功したレスポンスを表示したままにできますが、一度アクセスが拒否されると、その後の障害発生時にも結果は空のまま維持されます。

次の読み取りの前にサーバーからアクセス取り消しイベントがプッシュされた場合は、該当するキーを即座にマークしてください。

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError` はそのキーに対する保留中の読み取りをキャンセルするため、遅延レスポンスによってデータが再設定されることはありません。また、その後の読み取りの成功または明示的な書き込みによって解消されるまで、拒否状態がキャッシュされている間はオブザーバーが `initialData` と `placeholderData` を無視します。

Omnitron 0.4.42 以降、`NetronReactClient` は `watchAuthScope` を通じて設定された `AuthenticationClient` を自動的に監視し（クライアントがメモリに保持されないよう `WeakRef` を使用）、認証済みスコープ（ユーザー ID、セッション ID、ロール、権限、スコープ、トークン種別/発行者/対象者、不透明トークン、または空でないコンテキストメタデータ）が変更されるたびにクエリキャッシュとミューテーションキャッシュをリセットします。検証済みの同じスコープを維持する通常のトークンリフレッシュでは、キャッシュはそのまま保持されます。

アプリケーションが認証トークン自体の外側で認可境界を切り替える場合（たとえばアクティブなワークスペース、テナント、組織の切り替えなど）は、トランスポート接続を切断せずにキャッシュスコープを明示的にリセットしてください。

- 単一バックエンドの `NetronReactClient` では `client.resetQueryScope()` を呼び出します（`<NetronProvider>` はコンテキストサブツリーを `getQueryScopeRevision()` でキー付けするため、トランスポートの所有権をキー境界の外に保ったままオブザーバーがクリーンに再マウントされます）。
- `<MultiBackendProvider cacheScope={scopeRevision}>` に不透明な `cacheScope` prop（トークンではなく、テナント/組織/権限のリビジョン）を渡します。
- クエリキーにアクティブなワークスペースまたはテナントを含め、認可境界をまたぐときは `keepPreviousData` を無効にします。
- `pagehide`、タブの非表示、またはウィンドウのブラー時に同期的に表示を取り下げる必要があるビューには、[`useSensitiveQuery`](./react.md#usesensitivequery) を使用してください。センシティブなバリアントは通常の `useQuery` エントリから分離されたプライベートキャッシュ名前空間に格納され（`dehydrate()` からも除外されます）、最後のオブザーバーがアンマウントされると即座に失効し、パブリックな `remove(queryKey)`、`invalidate(queryKey)`、`cancelAll`、および 401/403 アクセス拒否によっても引き続き取り消されます。

### 上限付きの共有読み取りとキャンセル {#bounded-shared-reads-and-cancellation}

各 `QueryCache` は、クエリキーの統合（coalescing）後、RPC ディスパッチ前にキャッシュごとの `QueryScheduler` を適用します。制限は `NetronReactClient` の `QueryLimits`（`cache: { maxConcurrent, maxQueued }`）または `<MultiBackendProvider cacheOptions={{ maxConcurrent, maxQueued }}>` で設定します。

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

無効な制限値を指定すると `RangeError` がスローされます。FIFO キューの上限を超える個別の読み取りは `QueryCapacityError`（`retryable === false`）で拒否されますが、リトライは同じアドミッションスロットを保持します。`QueryCache` はまた、アクティブで有効なリーダーをパッシブリスナーとは別に追跡しています。最後の有効なオブザーバーがアンマウントまたは無効化されると、保持対象外のバックグラウンド読み取りは 1 マイクロタスク後に中止されます（React StrictMode や兄弟コンポーネントの再サブスクライブを保護するため）。明示的な `refetch()`、`prefetchQuery()`、および `suspense: true` のフェッチはアンマウント後も保持されます。

キャッシュされた値を直接読み取ったり関数的にパッチを適用したりするには、`client.getQueryData(queryKey)` と `client.setQueryData(queryKey, updater)` を使用します（これによりアクティブなオブザーバーに `'queryUpdated'` が発行されます）。

```tsx
const prev = client.getQueryData<User>(['users', 'getUser', 'u_42']);
client.setQueryData<User>(['users', 'getUser', 'u_42'], (cur) =>
  cur ? { ...cur, ...patch } : prev,
);
```

### フィルターパターン {#filter-patterns}

クライアントのフィルターメソッドは `QueryFilters` オブジェクト — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` を受け取ります。`queryKey` はデフォルトで前方一致（プレフィックス一致）ですが、完全一致にするには `exact: true` を追加します。

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

関数形式の `predicate` を使うと、経過時間、状態、その他任意のカスタム条件で無効化できます。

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

パターン：
1. **キャンセル（Cancel）** — 実行中のフェッチとの競合を防ぎます。
2. **スナップショット（Snapshot）** — ロールバック用に保存します。
3. **楽観的書き込み（Optimistic write）** — UI に即座にフィードバックを返します。
4. **エラー時のロールバック（Rollback on error）** — スナップショットを復元します。
5. **完了時の無効化（Invalidate on settled）** — サーバーの最新の真の状態と再同期します。

## タグベースの無効化 {#tag-based-invalidation}

React 以外の HTTP クライアントでは、peer に `HttpCacheManager` をアタッチし、fluent な `.cache({ tags })` を通じて呼び出しにタグを付けます。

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

タグは任意の文字列です。典型的なパターンは以下のとおりです。

- `user:<id>` — 1 人のユーザーのクエリを無効化
- `tenant:<id>` — 1 つのテナントのクエリを無効化
- `entity:<type>` — 1 つのコレクションを無効化
- `feature:<flag>` — フラグが切り替わったときに無効化

1 つのキャッシュエントリに複数のタグを付けることができ、いずれか 1 つを無効化するとエントリが削除され、一致する実行中の保留読み取りも切り離されます。`cache.invalidate()` はパターンベースの無効化のために、キーの `RegExp` または `'prefix*'` 文字列も受け付けます。

`HttpCacheManager` はさらに、`clear()` 時にローテーションされる `scope` オブジェクト（実行中のキャッシュ充填を取り消し、重複排除スコープをリセットします）、一致するキャッシュポリシーとソート済みタグを共有する同時キャッシュミスを統合する `getShared(key, fetcher, options, onEntry?, signal?)`、および `maxEntries` と `maxSizeBytes` を組み合わせた書き込み順の追い出し（サイズ超過エントリはストレージをバイパスし、無関係なエントリを追い出すことなくそのキーの古い値をクリアします）も提供します。`QueryBuilder` では、`.dedupe(intentId)` が実行中の重複排除のスコープを `(transport, cacheManager.scope, service, method, intent, optimistic)` に設定し（楽観的書き込みは明示的な `.dedupe(intentId)` がある場合のみ重複排除されます）、`.optimistic()` と `.background()` は併用できず、`.invalidateOn(tags)` は元の `cacheManager.scope` 内で成功時に一度だけタグを無効化します。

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

ユーザーがリンクにホバーしたときに遷移先のデータをプリフェッチしておくことで、遷移先を即座にレンダリングできます。`fetcher` は `AbortSignal` を受け取ります。`prefetchQuery` は、読み取りキューが満杯であっても同じキーですでに保留中の読み取りがあればそれに合流し、キャパシティが飽和している新規の読み取りはキャッシュ状態を確保せずにスキップします（`getReadStats().rejected` がインクリメントされます）。

## キャッシュ統計 {#cache-stats}

fluent な `HttpCacheManager` はヒット/ミスの統計情報を公開します。

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

devtools やメトリクスダッシュボードに表示して活用できます。

## React Query との互換性 {#react-query-parity}

netron-react の QueryCache API は、高レベルにおいて意図的に TanStack Query と互換性を持つように設計されているため、React Query の経験があればそのメンタルモデルをそのまま活かせます。違いは以下のとおりです。

- キャッシュキーは自由形式ではなく `[service, method, args]` です。
- 素の fetch ではなく netron-browser がバックエンドを支えます。
- `useService` / `useQuery` フック経由でサブスクライブしますが、形状は同じです。

## ベストプラクティス {#best-practices}

- ほとんどの読み取りクエリでは **`staleTime` ≥ 30 秒** に設定する — 不要な再フェッチを省けます。
- ダッシュボードや管理画面では **`refetchOnWindowFocus: true`** にする — タブに戻った後にデータを最新の状態に保てます。
- レスポンスの速いフィードバックには**楽観的更新**を使う — ただし、サーバーの正しい状態と一致させるため、完了時（settled）には必ず無効化してください。
- ミューテーション後は**妥当な範囲で最も広いキーで無効化**する — ユーザー作成後に `['users']` を無効化すれば、`list` + `count` + `getUser` の呼び出し元をまとめて更新できます。
- **React 以外のクライアントではタグを使う** — キーパターンよりも把握しやすくなります。
- **ミューテーション呼び出しはキャッシュしない。** `delete` / `update` がキャッシュから読み取るべきではありません。

## アンチパターン {#anti-patterns}

- **すべての場所で `staleTime: 0` にする。** キャッシュの意味がなくなり、マウントのたびに再フェッチが発生します。
- **`cacheTime: Infinity` にする。** キャッシュが際限なく増大します。また、ページをリロードした後の最初の呼び出しはどのみちコールドスタートになります。
- **複数のコンポーネントから手動でキャッシュへ書き込む。** 無効化（invalidation）を使用してください。手動での書き込みは状態のずれを引き起こします。
- **ページを考慮したキーを使わずにページネーションされたリストをキャッシュする。**
  `[users, list, {page: 1}]` と `[users, list, {page: 2}]`
  は別のキーにする必要があります。
- **キー入力のたびに無効化する。** デバウンス処理を行うか、`onBlur` へ移行してください。

## 関連項目 {#see-also}

- [ブラウザー クライアント](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — フルーエントな `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [マルチバックエンド](./multi-backend.md) — バックエンド間で共有されるキャッシュ
