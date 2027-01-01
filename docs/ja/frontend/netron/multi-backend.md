---
sidebar_position: 8
id: "ja/frontend/netron/multi-backend"
slug: "/ja/docs/frontend/netron/multi-backend"
title: "マルチバックエンド"
description: "1つのフロントエンドと複数の Netron サーバー — ルーティング、フック、コンポーネント。"
locale: "ja"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "bac53ce269ea8dc1"
---

# マルチバックエンド {#multi-backend}

アプリケーションが複数の Netron バックエンドと通信する場合（ファンアウトアーキテクチャでは一般的です）、それらすべてに対応するクライアントを構築し、`MultiBackendProvider` に渡します。

そのクライアントの設計から導かれる2つの点があり、例を見る前に知っておくと役立ちます。バックエンドは**1つの `baseUrl` の配下にあり、パスで分離されます**。つまり、ホスト名ごとにクライアントを用意するのではなく、`/auth`、`/media`、`/streams` を配下に持つゲートウェイという形になります。また、プロバイダーはクライアントを内部で構築するのではなく、ユーザーが構築したクライアントを受け取ります。そのため、同じクライアントを React 外（ワーカー、SSR パス、テストなど）でも再設定なしに使用できます。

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

文字列パターンは glob ではなく**プレフィックス**で一致します（[ルーティングパターン](#routing-patterns)を参照）。どの条件にも一致しない呼び出しは `defaultBackend` に送られ、エラーはスローされません。

## デフォルトバックエンド {#default-backend}

`defaultBackend` はルーティング先が決まらないすべてのリクエストが到達する場所であり、実質的に必須です。これがないと設定内の最初のバックエンドが使用されるため、フォールバックがキーの順序に依存してしまいます。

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

一致しなかったものはすべて `defaultBackend` にルーティングされます。ほとんどのサービスが1つのバックエンドにあり、一部だけを別バックエンドへ切り出している場合に便利です。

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

`useBackendService(backend, service)` はバックエンドを明示的に指定するため、ルーターによるパターンマッチングはバイパスされます。`useBackend` または `useBackendService` に `autoConnect: true` を渡した場合、そのバックエンドがすでに接続拒否エラー（`backendState?.error`）を記録していると自動接続が停止し、無限の再接続ループを防ぎます。接続拒否後に再試行するには、明示的に `connect()` を呼び出してください。

## ルーティングされた `useService` {#routed-useservice}

ルーティング形式を使用すると、ルーターがサービス名からバックエンドを解決します。

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

ルーターベースの形式が推奨されます。コンポーネントはサービスがどのバックエンド上にあるかを知る必要がなく、ルーティング設定がコントラクトとして機能します。

## バックエンド別フック {#per-backend-hooks}

| フック | 用途 |
| ---- | ------- |
| `useBackend(name)` | 名前で型付きバックエンドクライアントを取得 |
| `useBackendConnectionState(name)` | バックエンドごとの接続状態を取得 |
| `useBackendService(backend, service)` | 特定のバックエンドから型付きサービスを取得 |
| `useBackendQuery(backend, query)` | 特定のバックエンドに対してクエリを実行 |
| `useBackendMutation(backend, mutation)` | 特定のバックエンドに対してミューテーションを実行 |
| `useAllBackendsConnected()` | すべてのバックエンドが接続済みの場合のみ true |
| `useAnyBackendConnected()` | 少なくとも1つのバックエンドが接続済みの場合に true |
| `useMultiBackendContext()` / `useMultiBackend()` | コンテキスト値全体を取得（高度な用途向け。`useMultiBackend` はエイリアスです。null 許容の安全なバリアント `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` および生コンテキスト `MultiBackendContext` / `MultiBackendConnectionContext` もエクスポートされています） |
| `useMultiBackendConnectionState()` | すべてのバックエンドの接続状態を取得 |

（`@omnitron-dev/netron-react/hooks` では、デフォルトコンテキスト用フックのエイリアスとして `useQueryDefault`、`useQueriesDefault`、`useInfiniteQueryDefault`、`useMutationDefault`、`useSubscriptionDefault`、`useServiceDefault` もエクスポートされています。）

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

プロバイダー内のすべてのバックエンドをチェックするには、`RequireAllBackends` または `RequireAnyBackend` を使用します。名前付きのサブセットを対象にする場合は、`MultiBackendConnectionAware` に `backends` と `requireAll` を渡します。未接続時のフォールバックを指定すると、選択した条件が満たされた時点でその子要素がレンダリングされます。

## バックエンド別認証 {#per-backend-auth}

バックエンドの `auth` には、すでに構築済みの `AuthenticationClient`、またはクライアントが構築するための `AuthOptions` を渡します。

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

バックエンドを未認証にするには `auth` を省略します。`auth: false` という指定はありません。

複数のバックエンドで `AuthenticationClient` を共有するのは、それらが同じ認証情報を受け入れる場合のみにしてください。異なる ID には別々のクライアントを割り当てます。この例ではトークンをメモリに保持しています。アプリケーションでブラウザーの永続化が必要な場合は、明示的な `LocalTokenStorage` アダプターを使用してください。

## ヘルスチェック {#health-checks}

クライアントの下位レイヤーである `BackendPool` は、`enableHealthChecks`（デフォルトではオフ）および `healthCheckInterval`（30秒）によってバックエンドをポーリングできます。これにより得られるのは**可観測性であり、切り替え機能ではありません**。

ライブラリ内部のどの処理も、結果として得られるフラグを読み取りません。`invoke(backend, service, method)` は呼び出し元からバックエンド名を受け取るため、ヘルスチェックの結果によってルーティング判断が変わることはありません。これを利用するのはパブリックな `getHealthyBackends()` / `getUnhealthyBackends()` のみであり、ステータスインジケーターの表示や、独自のフェイルオーバーを実装する際の基盤として役立ちます。

そのため、`failover` マップや `onUnhealthy` ポリシー、リクエストキューは存在しません。ダウンしているバックエンドへの呼び出しは、他の呼び出しと同様に失敗します。

### 名前付きバックエンドのドレイン {#draining-a-named-backend}

メンテナンスや廃止の際に進行中の呼び出しの完了を待ちつつ、特定のバックエンドへの新しい RPC を一時停止するには、`draining: true` で起動するか、`client.setBackendDraining('core', true)` を呼び出して `client.getBackendStatus('core')`（`BackendAdmission`: `{ draining, inFlight }`）を確認します。

- 新しい呼び出し（以前に取得したサービスプロキシ経由を含む）は `TitanError`（`ErrorCode.SERVICE_UNAVAILABLE`、`details: { draining: true }`）で即座に拒否され、HTTP の認証/ネットワークリトライは停止し、そのバックエンドは `getHealthyBackends()` および `ServiceRouter.isBackendAvailable()` から除外されます。
- 名前付きサービスが別のバックエンドへ再ルーティングされることは**決して**ありません。
- `removeBackend` および `updateBackend` は、`destroy()` を待機する直前に以前のプールエントリを即座にリタイアさせます。これにより、保持されているプロキシが同じ名前の置換後バックエンド上で再開されるのを防ぎます（`updateBackend` は `config.draining` が指定されない限り `draining` を保持します）。

### `MultiBackendProvider` 配下での WebSocket サブスクリプション {#multi-backend-subscriptions}

`MultiBackendProvider` 内で [`useSubscription`](./react.md#usesubscription--live-data) を使用する場合は、WebSocket が有効なバックエンドを指す `backend: '<ws-backend-name>'` を渡してください（`MultiBackendProvider` 配下では必須、シングルバックエンドの `NetronProvider` 配下では指定不可です）。そのバックエンドが遅延初期化される場合、サブスクリプションは最初の `connect` 時に自動的にアタッチされます。

:::note{title="サーバー側では同じオプションが異なる意味を持ちます"}
`@omnitron-dev/titan` のマルチバックエンドはヘルス状態に基づいてルーティングを行います。異常（unhealthy）とマークされたバックエンドをスキップし、サーキットブレーカーを備えています。同じモノレポ内の2つのパッケージでオプション名は同じですが、ブラウザー側のパッケージではこのオプションによって何かが決定されることはありません。
:::

## 共有キャッシュ {#shared-cache}

プロバイダーのクエリエンジンは、すべてのバックエンドで共有される単一の `QueryCache` を所有しており、これは `cacheOptions`（`MultiBackendQueryEngineConfig`、`QueryLimits` を拡張し、`maxConcurrent` のデフォルトは `16`、`maxQueued` のデフォルトは `256`）によって境界が設定されます。キャッシュキーはエントリを区別するため、同じサービス名が複数のバックエンドに存在する場合は、バックエンド名をキーにエンコードしてください（例: `['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` は `client.onQueryScopeChange` をサブスクライブし（設定された `AuthenticationClient` インスタンスとバックエンド設定の変更を監視します）、アプリケーションレベルの境界（テナント、組織、権限リビジョンなど — トークンは絶対に渡さないでください）のために明示的な `cacheScope?: string | number` prop も受け付けます。認証スコープまたは `cacheScope` のいずれかが変更されると、プロバイダーはトランスポート接続を切断したり再オープンしたりすることなく、新しい `MultiBackendQueryEngine` を構築します（`pendingConnections` とトランスポートの所有権は厳密に `client` にバインドされたまま維持されます）。

バックエンド間の無効化 — ブリッジされたクライアントは共有キャッシュ全体に対して無効化を実行します。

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

バニラ JS / Web Workers / SSR 向け：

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

ルーティングではなく名前でバックエンドにアクセスするには、`client.backend('media')` でその `BackendClient` を取得します。`@omnitron-dev/netron-browser/client/multi-backend` から `createMultiBackendClient` / `MultiBackendClient` をインポート（または `@omnitron-dev/netron-browser/client/backend` から `BackendClient` をインポート）すると、トランスポートの読み込みが遅延され、最初の `connect()` / `invoke()` 時に設定された HTTP または WebSocket クライアントモジュールのみが動的にインポートされます。これにより同時初期化が共有され、先に `disconnect()` または `destroy()` が実行された場合は保留中のインポートが破棄されます（`DOMException('Backend disconnected', 'AbortError')`）。コンストラクターの同一性はルート、`/client`、`/client/backend`、`/client/multi-backend` 間で保持されます。下位レイヤーの `BackendPool` はレジストリ機能のみを持ち、`get(name)`、`connect(name)`、`connectAll()` を提供しますが、独自のルーティング機能はありません。

`MultiBackendProvider` はこの同じクライアントを受け取ります。ルーティング機能はクライアント側にあり、プロバイダーは React のサブスクリプション連携を追加する役割を担います。この分離により、上記のクライアントはワーカーや SSR パスでも変更なしで動作します。

## ルーティングパターン {#routing-patterns}

glob ではありません。文字列パターンは**プレフィックス**（または完全一致）で一致します。より表現力の高い条件には `RegExp` を使用してください。パターンは配列順に試行され、最初に一致したものが採用されます（長さは関係ありません）。

| パターン | 一致する例 | 一致しない例 |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | その名前と完全一致、およびそれで始まるすべての名前 | — |

`'users.*'`、`'*.public'`、`'**'` はここでは通常の文字列として扱われます。`*` に特別な意味はないため、`'users.*'` は文字通り `users.*…` という名前のサービスにのみ一致します。「その他すべて」を指定するには `defaultBackend` を設定します。これがフォールバックとなり、明示的なマッピングにもパターンにも一致しなかった場合に常に適用されます。

解決順序：`routing.services`（完全一致、無条件で優先） → `routing.patterns`（配列順） → `defaultBackend`。

関数形式はありません。`routing` は `services` と `patterns` を受け取り、プレフィックスで表現できない条件に対するエスケープハッチとして `RegExp` パターンを使用します。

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

`@omnitron-dev/prism/netron` は、Prism の UI および認証ガードコンポーネントと並べて単一のインポート面として利用できるよう、`@omnitron-dev/netron-react` から `MultiBackendProvider`（および `createMultiBackendClient`、`useNetronSensitiveQuery`、`SensitiveQueryOptions`、`QueryCapacityError`、`QueryLimits`、各種 Netron フック）を直接再エクスポートしています。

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

これは `@omnitron-dev/netron-react` の `MultiBackendProvider` と同一の動作を持つパススルー再エクスポートです。Prism のテーマ設定や各種設定を行う場合は、別途 `<PrismProvider>` をマウントしてください。

## ベストプラクティス {#best-practices}

- **アプリにつき 1 つの `MultiBackendProvider`** をルートにマウントする。
- **ルーティング設定をコントラクトとする。** コンポーネントはどのバックエンドにアクセスしているかを知るべきではありません。
- **論理的な関心事に合わせてバックエンドの境界を設計する。** 恣意的に分割せず、スケーリング・所有権・ライフサイクルが本質的に異なる場合に分割してください。
- ファンアウトアーキテクチャでは、バックエンド間で **`AuthenticationClient` を共有する**。
- 特定のバックエンドの稼働が必要なルートには **`RequireBackendConnection`** を使用する — 謎のローディング状態を出し続けるよりも、フェイルファストな UX の方が優れています。
- **バックエンドがダウンした場合の処理は、対処可能な場所で行う。** クライアントは異常なバックエンドから別のバックエンドへ自動的に再ルーティングしないため、バックエンド停止時にも動作を継続する必要があるコンポーネントには独自のフォールバックが必要です。

## アンチパターン {#anti-patterns}

- **ルートごとの `MultiBackendProvider`。** 接続の共有とキャッシュが失われ、ルート変更のたびに再接続が発生します。
- ファンアウトアーキテクチャにおける**バックエンドごとの `AuthenticationClient`**。複数のインスタンスが作成され、トークンの不一致が起き、サインアウトが伝播しません。
- **キャッチオール（全一致）パターン。** それを記述するための glob 構文は存在せず、すでに `defaultBackend` がフォールバックとして機能します。
- **コンポーネント内でのバックエンド名のハードコード。** コンポーネントがトランスポート非依存であり続けられるよう、ルーティング形式の `useService` を使用してください。

## 関連項目 {#see-also}

- [netron-react](./react.md) — シングルバックエンド向けの対応機能
- [認証マネージャー](./auth.md) — バックエンド間の共有認証
- [キャッシュ](./caching.md) — バックエンド間の共有キャッシュ
- [トランスポート](./transports.md) — バックエンドごとのトランスポート
