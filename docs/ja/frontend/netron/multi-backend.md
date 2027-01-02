---
sidebar_position: 8
id: "ja/frontend/netron/multi-backend"
slug: "/ja/docs/frontend/netron/multi-backend"
title: "マルチバックエンド"
description: "1つのフロントエンドから複数の Netron サーバーへ — ルーティング、フック、コンポーネント。"
locale: "ja"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "c4bcf2ed3f196b59"
---

# マルチバックエンド {#multi-backend}

ファンアウトアーキテクチャで一般的なように、アプリが複数の Netron バックエンドと通信する場合は、それらすべてをまとめたクライアントを構築して `MultiBackendProvider` に渡します。

このクライアントの設計上、サンプルを見る前に押さえておくべき点が2つあります。バックエンドはホスト名ごとにクライアントを分けるのではなく、**1つの `baseUrl` 配下にパスで分割して**配置します（たとえば 1つのゲートウェイの下に `/auth`、`/media`、`/streams` を置く構成です）。また、プロバイダーはクライアントを内部で生成するのではなく、構築済みのクライアントを受け取ります。そのため、同じクライアントを別の設定なしで React の外部（Worker、SSR パス、テストなど）でもそのまま利用できます。

## セットアップ {#setup}

```tsx
import {
  createMultiBackendClient,
  type MultiBackendClientEvent,
} from '@omnitron-dev/netron-browser/client/multi-backend';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
    reports: { path: '/reports', transport: 'http' },
  },
  defaultBackend: 'auth',
  routing: {
    services: { objects: 'media', transforms: 'media' },
    patterns: [
      { pattern: 'users',    backend: 'auth' },
      { pattern: 'sessions', backend: 'auth' },
      { pattern: /^events\./, backend: 'streams' },
    ],
  },
});

function App({ workspaceRevision }: { workspaceRevision: string }) {
  return (
    <MultiBackendProvider
      client={client}
      autoConnect
      cacheScope={workspaceRevision}
      cacheOptions={{ maxConcurrent: 16, maxQueued: 256 }}
    >
      <Outlet />
    </MultiBackendProvider>
  );
}
```

文字列パターンは glob ではなく**前方一致**でマッチします（[ルーティングパターン](#routing-patterns)を参照）。どのパターンにも一致しない呼び出しは `defaultBackend` へ送られ、エラーにはなりません。

## デフォルトバックエンド {#default-backend}

`defaultBackend` はルーティング先に一致しないすべての呼び出しが行き着く先であり、実用上必須です。指定しない場合は設定内の最初のバックエンドが使用されるため、フォールバック先がキーの定義順序に依存してしまいます。

```tsx
const client = createMultiBackendClient({
  baseUrl: '/api',
  backends: {
    main:  { path: '/main' },
    media: { path: '/media' },
  },
  defaultBackend: 'main',
  routing: { services: { objects: 'media' } },
});
```

一致しないものはすべて `defaultBackend` へルーティングされます。ほとんどのサービスが1つのバックエンド上にあり、一部だけを分離している場合に便利です。

## バックエンド別サービスフック {#per-backend-service-hooks}

```tsx
import { useBackendService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([userId]);
  return data ? <div>{data.email}</div> : null;
}

function MediaPreview({ id }: { id: string }) {
  const media = useBackendService<MediaService>('media', 'objects');
  const { data } = media.getMetadata.useQuery([id]);
  return data ? <img src={data.thumbnailUrl} /> : null;
}
```

`useBackendService(backend, service)` は特定のバックエンドを明示的に指定するため、ルーターのパターンマッチングはバイパスされます。`useBackend` または `useBackendService` に `autoConnect: true` を渡した場合、そのバックエンドで接続拒否エラー（`backendState?.error`）がすでに記録されていれば自動接続が停止し、無限の再接続ループを防ぎます。拒否後に再試行するには、明示的に `connect()` を呼び出してください。

## ルーティングされた `useService` {#routed-useservice}

`useService` は単一バックエンドの `<NetronProvider>` コンテキスト向けです。`<MultiBackendProvider>` の内部で呼び出すと、`MultiBackendQueryEngine` が `invoke()` を公開していないため失敗します。`<MultiBackendProvider>` の内部では、特定のバックエンドを対象にする場合に `useBackendService(backend, service)`（または `useBackendQuery` / `useBackendMutation`）を使用するか、`useMultiBackend().client.service<T>(name)` からルーター解決済みのサービスプロキシを取得して、その呼び出しを `useQuery` / `useMutation` に渡してください。

```tsx
import { useMultiBackend, useQuery } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const { client } = useMultiBackend();
  const users = client.service<UserService>('users');
  const { data } = useQuery({
    queryKey: ['users', 'getUser', userId],
    queryFn: () => users.getUser(userId),
  });
}
```

`client.service<T>()` を介してルーティングすることで、コンポーネントをバックエンド名から疎結合に保ち、ルーティング設定をコントラクトとして維持できます。

## バックエンド別フック {#per-backend-hooks}

| フック | 目的 |
| ---- | ------- |
| `useBackend(name)` | 名前で型付きバックエンドクライアントを取得 |
| `useBackendConnectionState(name)` | バックエンド別の接続状態 |
| `useBackendService(backend, service)` | 特定のバックエンドから型付きサービスを取得 |
| `useBackendQuery(backend, query)` | 特定のバックエンドに対するクエリ |
| `useBackendMutation(backend, mutation)` | 特定のバックエンドに対するミューテーション |
| `useAllBackendsConnected()` | すべてのバックエンドが接続済みの場合のみ `true` |
| `useAnyBackendConnected()` | 少なくとも1つのバックエンドが接続済みの場合に `true` |
| `useMultiBackendContext()` / `useMultiBackend()` | 完全なコンテキスト値（高度な用途向け。`useMultiBackend` はエイリアスです。安全な nullable バリアントである `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe`、および生のコンテキスト `MultiBackendContext` / `MultiBackendConnectionContext` もエクスポートされています） |
| `useMultiBackendConnectionState()` | すべてのバックエンドの接続状態 |

（`@omnitron-dev/netron-react/hooks` では、デフォルトコンテキスト用フックのエイリアス `useQueryDefault`、`useQueriesDefault`、`useInfiniteQueryDefault`、`useMutationDefault`、`useSubscriptionDefault`、`useServiceDefault` もエクスポートされています。）

## 接続状態に応じたレンダリング {#connection-aware-rendering}

```tsx
import {
  BackendConnectionAware, BackendStatus, MultiBackendConnectionAware, RequireBackendConnection,
} from '@omnitron-dev/netron-react';

function Operations() {
  return (
    <>
      <RequireBackendConnection backend="media" fallback={<MediaOffline />}>
        <UploadForm />
      </RequireBackendConnection>
      <BackendConnectionAware backend="reports" connecting={<Spinner />}
        disconnected={<OfflineBanner />} error={(cause, retry) => <ErrorCard error={cause} onRetry={retry} />}>
        <Reports />
      </BackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth', 'media']} requireAll disconnected={<OfflineBanner />}>
        <Dashboard />
      </MultiBackendConnectionAware>
      <MultiBackendConnectionAware backends={['auth-primary', 'auth-backup']} requireAll={false} disconnected={<OfflineBanner />}>
        <SignInButton />
      </MultiBackendConnectionAware>
      <BackendStatus backend="streams" showError />
    </>
  );
}
```

プロバイダー内のすべてのバックエンドを確認するには `RequireAllBackends` または `RequireAnyBackend` を使用します。名前で指定したサブセットを対象にする場合は、`MultiBackendConnectionAware` に `backends` と `requireAll` を渡します。未接続時のフォールバックを指定しておくと、選択した条件が満たされた時点で子要素がレンダリングされます。

## バックエンド別認証 {#per-backend-auth}

バックエンドの `auth` には、構築済みの `AuthenticationClient` を指定するか、クライアントが内部で構築するための `AuthOptions` を指定します。

```tsx
import { AuthenticationClient, createMultiBackendClient } from '@omnitron-dev/netron-browser';

const jwtAuth = new AuthenticationClient();

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:   { path: '/auth',   auth: jwtAuth },
    public: { path: '/public' },          // omit `auth` — no credentials sent
  },
  defaultBackend: 'auth',
});
```

バックエンドを未認証にする場合は `auth` を省略します。`auth: false` という指定はありません。

複数のバックエンドが同じ資格情報を受け入れる場合にのみ、それらの間で `AuthenticationClient` を共有してください。異なる ID には個別のクライアントを割り当てます。この例ではトークンをメモリ上に保持しています。アプリケーションでブラウザへの永続化が必要な場合は、明示的な `LocalTokenStorage` アダプターを使用してください。

## ヘルスチェック {#health-checks}

クライアントの下位レイヤーである `BackendPool` は、配下のバックエンドをポーリングできます。設定項目は `enableHealthChecks`（デフォルトはオフ）と `healthCheckInterval`（30秒）です。これにより得られるのは**可観測性（observability）であり、切り替え（switching）ではありません**。

ライブラリ内部のどの処理も、その結果のフラグを参照しません。`invoke(backend, service, method)` は呼び出し元からバックエンド名を直接受け取るため、ヘルスチェックの結果によって変更されるルーティング判断が存在しないためです。この情報を利用するのは公開 API の `getHealthyBackends()` / `getUnhealthyBackends()` のみであり、ステータスインジケーターの表示や、独自のフェイルオーバーを実装する際の基盤として役立ちます。

したがって、`failover` マップや `onUnhealthy` ポリシー、リクエストキューは存在しません。ダウンしているバックエンドへの呼び出しは、通常の呼び出しと同じように失敗します。

### 名前付きバックエンドのドレイニング {#draining-a-named-backend}

メンテナンスや廃止の際に、処理中の呼び出しを完了させながら特定のバックエンドへの新しい RPC を一時停止するには、`draining: true` で起動するか `client.setBackendDraining('core', true)` を呼び出し、`client.getBackendStatus('core')`（`BackendAdmission`: `{ draining, inFlight }`）を確認します。

- 新しい呼び出し（以前に取得したサービスプロキシ経由のものを含む）は即座に `TitanError`（`ErrorCode.SERVICE_UNAVAILABLE`、`details: { draining: true }`）でリジェクトされ、HTTP 認証/ネットワークリトライが停止し、そのバックエンドは `getHealthyBackends()` および `ServiceRouter.isBackendAvailable()` から除外されます。
- 名前付きサービスが別のバックエンドへ再ルーティングされることは**決して**ありません。
- `BackendPool.removeBackend` および `BackendPool.updateBackend` は、`destroy()` を待機する前に以前のプールエントリを即座にリタイアさせるため、保持されていたプロキシが同じ名前の代替バックエンド上で再度開かれることはありません（`updateBackend` は `config.draining` が指定されない限り `draining` の状態を維持します）。

### `MultiBackendProvider` 配下での WebSocket サブスクリプション {#multi-backend-subscriptions}

`MultiBackendProvider` の内部で [`useSubscription`](./react.md#usesubscription--live-data) を使用する場合は、WebSocket 対応バックエンドを指す `backend: '<ws-backend-name>'` を渡してください（`MultiBackendProvider` 配下では必須、単一バックエンドの `NetronProvider` 配下では禁止されています）。そのバックエンドが遅延初期化される場合、サブスクリプションは最初の `connect` 時に自動的にアタッチされます。

:::note{title="同じオプションでもサーバー側では意味が異なります"}
`@omnitron-dev/titan` のマルチバックエンドはヘルス状態に基づいてルーティングを行います。不健全とマークされたバックエンドをスキップし、サーキットブレーカーも備えています。同じモノレポ内の2つのパッケージで同じオプション名を使っていますが、ブラウザ側ではルーティングの判断を一切行いません。
:::

## 共有キャッシュ {#shared-cache}

プロバイダーのクエリエンジンは、すべてのバックエンドで共有される単一の `QueryCache` を保持しており、`cacheOptions`（`QueryLimits` を拡張し、デフォルトで `maxConcurrent` が `16`、`maxQueued` が `256` の `MultiBackendQueryEngineConfig`）によって上限が制御されます。キャッシュキーはエントリを区別するため、同じサービス名が複数のバックエンドに存在する場合はキーにバックエンド名を含めてください（例：`['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` は `client.onQueryScopeChange`（設定された `AuthenticationClient` インスタンスとバックエンド設定の変更を監視）を購読しており、アプリケーションレベルの境界（テナント、組織、権限リビジョンなど。トークンは絶対に渡さないでください）を指定するための明示的な `cacheScope?: string | number` prop も受け取ります。認証スコープまたは `cacheScope` のいずれかが変更されると、プロバイダーはトランスポート接続を切断したり再オープンしたりすることなく新しい `MultiBackendQueryEngine` を構築します（`pendingConnections` とトランスポートの所有権は厳密に `client` に紐づいたまま維持されます）。

バックエンド横断のキャッシュ無効化 — ブリッジされたクライアントは共有キャッシュ全体に対して無効化を実行します。

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  return (
    <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
      Refresh users everywhere
    </Button>
  );
}
```

## バックエンドプール（React なし） {#backend-pool-no-react}

バニラ JS / Web Worker / SSR 向けの構成です。

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// One gateway, several backends behind it — the model is a shared origin
// with a path per backend, not a client per host. That is what makes one
// auth client, one middleware chain and one set of shared options apply
// across all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth' },
    media:   { path: '/media' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  defaultBackend: 'auth',
  routing: {
    // Explicit mappings win over patterns.
    services: { objects: 'media' },
    // A string pattern is a PREFIX, not a glob — 'users' matches
    // `users`, `users.admin`, `usersLegacy`. Use a RegExp when you need
    // more than that.
    patterns: [
      { pattern: 'users',        backend: 'auth' },
      { pattern: /^events\./,    backend: 'streams' },
    ],
  },
});

const users = client.service<UserService>('users');
const user = await users.getUser('u_42');   // routed to 'auth'
```

ルーティングではなく名前でバックエンドにアクセスするには、`client.backend('media')` でその `BackendClient` を取得します。`@omnitron-dev/netron-browser/client/multi-backend` から `createMultiBackendClient` / `MultiBackendClient`（または `@omnitron-dev/netron-browser/client/backend` から `BackendClient`）をインポートすると、トランスポートの読み込みが遅延され、最初の `connect()` / `invoke()` 時に設定された HTTP または WebSocket クライアントモジュールのみが動的にインポートされます。同時に発生した初期化は共有され、先に `disconnect()` または `destroy()` が実行された場合は保留中のインポートが中止されます（`DOMException('Backend disconnected', 'AbortError')`）。コンストラクタの同一性はルート、`/client`、`/client/backend`、`/client/multi-backend` のすべてで維持されます。下位レイヤーの `BackendPool` は純粋なレジストリであり、`get(name)`、`connect(name)`、`connectAll()` を提供しますが、独自のルーティング機能は持ちません。

`MultiBackendProvider` が受け取るのはこれと同じクライアントです。ルーティング機能はクライアント側にあり、プロバイダーは React のサブスクリプション連携を追加するだけです。この分離により、上記のクライアントは Worker や SSR パスでも変更なしでそのまま動作します。

## ルーティングパターン {#routing-patterns}

glob ではありません。文字列パターンは**前方一致**（または完全一致）で判定され、より表現力の高い条件が必要な場合は `RegExp` を使用します。パターンは配列順に評価され、最初に一致したものが採用されます。パターンの長さは関係ありません。

| パターン | 一致する例 | 一致しない例 |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | その名前自体、およびその名前で始まるすべての文字列 | — |

`'users.*'`、`'*.public'`、`'**'` はここでは単なる通常の文字列として扱われます。`*` に特別な意味はないため、`'users.*'` は文字通り `users.*…` という名前のサービスにのみ一致します。「その他すべて」を表すには `defaultBackend` を設定してください。これがフォールバックとなり、明示的なマッピングにもパターンにも一致しなかった場合に適用されます。

解決順序：`routing.services`（完全一致、最優先で採用）→ `routing.patterns`（定義順）→ `defaultBackend`。

関数形式はありません。`routing` が受け取るのは `services` と `patterns` のみであり、前方一致で表現できない条件にはエスケープハッチとして `RegExp` パターンを使用します。

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Prism 統合 {#prism-integration}

`@omnitron-dev/prism/netron` は、Prism の UI コンポーネントおよび認証ガードコンポーネントと並べた単一のインポートサーフェスとして、`@omnitron-dev/netron-react` から `MultiBackendProvider` を直接再エクスポートしています（`createMultiBackendClient`、`useNetronSensitiveQuery`、`SensitiveQueryOptions`、`QueryCapacityError`、`QueryLimits` および Netron フックも同様です）。

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl:        '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

これはパススルーの再エクスポートであり、`@omnitron-dev/netron-react` の `MultiBackendProvider` と完全に同じ動作をします。Prism のテーマ設定や各種設定を行うには、別途 `<PrismProvider>` をマウントしてください。

## ベストプラクティス {#best-practices}

- **アプリにつき `MultiBackendProvider` は 1 つ**とし、ルートにマウントします。
- **ルーティング設定をコントラクトとする。** コンポーネントはどのバックエンドにアクセスしているかを意識すべきではありません。
- **バックエンドの境界を論理的な関心事に合わせる。** むやみに分割せず、スケーリング・所有権・ライフサイクルが本質的に異なる場合に分割してください。
- **ファンアウトアーキテクチャでは `AuthenticationClient` をバックエンド間で共有する。**
- **特定のバックエンドが稼働している必要があるルートには `RequireBackendConnection` を使用する。** 原因不明のローディング状態が続くよりも、fail-fast な UX の方が優れています。
- **対処可能な場所でバックエンドのダウンをハンドリングする。** クライアントは不健全なバックエンドから別のバックエンドへの自動再ルーティングを行わないため、いずれかが停止しても動作を継続する必要があるコンポーネントには独自のフォールバックが必要です。

## アンチパターン {#anti-patterns}

- **ルートごとに `MultiBackendProvider` を配置する。** 接続の共有やキャッシュが失われ、ルート遷移のたびに再接続が発生します。
- **ファンアウトアーキテクチャでバックエンドごとに `AuthenticationClient` を作成する。** インスタンスが複数になり、トークンの不整合が起き、サインアウトも伝播しません。
- **キャッチオールパターンを書く。** 書くための glob 構文自体が存在せず、すでに `defaultBackend` がフォールバックの役割を担っています。
- **`MultiBackendProvider` の内部で `useService` を呼び出す、またはコンポーネント全体にバックエンド名をハードコードする。** `useService` は単一バックエンドの `<NetronProvider>` 専用です。`<MultiBackendProvider>` の内部では `useMultiBackend().client.service<T>(name)` を通じてルーティングするか、`useBackendService` をラップしたドメインフックにバックエンド名を集約してください。

## 関連項目 {#see-also}

- [netron-react](./react.md) — 単一バックエンド向けの同等の機能
- [認証マネージャー](./auth.md) — バックエンド間で共有される認証
- [キャッシュ](./caching.md) — バックエンド間で共有されるキャッシュ
- [トランスポート](./transports.md) — バックエンドごとのトランスポート
