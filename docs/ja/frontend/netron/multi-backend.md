---
sidebar_position: 8
id: "ja/frontend/netron/multi-backend"
slug: "/ja/docs/frontend/netron/multi-backend"
title: "マルチバックエンド"
description: "1 つのフロントエンドと複数の Netron サーバー — ルーティング、フック、コンポーネント。"
locale: "ja"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "57ad42965d2df352"
---

# マルチバックエンド {#multi-backend}

ファンアウトアーキテクチャで一般的なように、アプリケーションが複数の Netron バックエンドと通信する場合は、それらすべてに対応するクライアントを構築して `MultiBackendProvider` に渡します。

例を見る前に、そのクライアントの形状から導かれる 2 つの点を押さえておくと役立ちます。バックエンドは、ホスト名ごとにクライアントを分けるのではなく、**単一の `baseUrl` の配下にパスで区切られて**配置されます（たとえば `/auth`、`/media`、`/streams` を持つゲートウェイなど）。また、プロバイダーはクライアントを内部で生成せず、ユーザーが構築したクライアントを受け取ります。そのため、同じクライアントを別の設定なしに React 外（ワーカー、SSR パス、テストなど）でも使用できます。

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

文字列パターンは glob ではなく**プレフィックス**で一致します（[ルーティングパターン](#routing-patterns)を参照）。どのパターンにも一致しない呼び出しは `defaultBackend` に送られ、エラーはスローされません。

## デフォルトバックエンド {#default-backend}

`defaultBackend` はルーティング先が決まらなかったすべての呼び出しが到達する先であり、実用上必須です。指定しない場合は設定内の最初のバックエンドが使用されるため、フォールバック先がキーの順序に依存してしまいます。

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

一致しなかったものはすべて `defaultBackend` にルーティングされます。ほとんどのサービスが 1 つのバックエンドにあり、一部だけを別バックエンドへ切り出している場合に便利です。

## バックエンドごとのサービスフック {#per-backend-service-hooks}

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

`useBackendService(backend, service)` はバックエンドを明示的に指定するため、ルーターのパターンマッチングはバイパスされます。`useBackend` または `useBackendService` に `autoConnect: true` を渡した場合、そのバックエンドがすでに接続拒否エラー（`backendState?.error`）を記録していると自動接続が停止し、無限の再接続ループを防ぎます。拒否後に再試行するには、明示的に `connect()` を呼び出してください。

## ルーティングされた `useService` {#routed-useservice}

ルーティング形式を使用する場合、ルーターはサービス名からバックエンドを解決します。

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

ルーティングベースの形式が推奨されます。コンポーネントはサービスがどのバックエンドに存在するかを知る必要がなく、ルーティング設定がコントラクトとなります。

## バックエンドごとのフック {#per-backend-hooks}

| フック | 目的 |
| ---- | ------- |
| `useBackend(name)` | 指定した名前の型付きバックエンドクライアントを取得します |
| `useBackendConnectionState(name)` | バックエンドごとの接続状態を取得します |
| `useBackendService(backend, service)` | 特定のバックエンドから型付きサービスを取得します |
| `useBackendQuery(backend, query)` | 特定のバックエンドに対するクエリを実行します |
| `useBackendMutation(backend, mutation)` | 特定のバックエンドに対するミューテーションを実行します |
| `useAllBackendsConnected()` | すべてのバックエンドが接続されている場合のみ `true` を返します |
| `useAnyBackendConnected()` | 少なくとも 1 つのバックエンドが接続されている場合のみ `true` を返します |
| `useMultiBackendContext()` / `useMultiBackend()` | 完全なコンテキスト値を取得します（高度な用途向け。`useMultiBackend` はエイリアスです。安全な nullable バリアントである `useMultiBackendContextSafe` / `useMultiBackendConnectionStateSafe` および生コンテキストの `MultiBackendContext` / `MultiBackendConnectionContext` もエクスポートされています） |
| `useMultiBackendConnectionState()` | すべてのバックエンドの接続状態を取得します |

（`@omnitron-dev/netron-react/hooks` では、デフォルトコンテキスト用のフックエイリアスである `useQueryDefault`、`useQueriesDefault`、`useInfiniteQueryDefault`、`useMutationDefault`、`useSubscriptionDefault`、`useServiceDefault` もエクスポートされています。）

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

プロバイダー内のすべてのバックエンドを確認するには、`RequireAllBackends` または `RequireAnyBackend` を使用します。名前付きのサブセットを対象にする場合は、`MultiBackendConnectionAware` に `backends` と `requireAll` を渡します。未接続時のフォールバックを指定すると、選択された条件が満たされた時点で子要素がレンダリングされます。

## バックエンドごとの認証 {#per-backend-auth}

バックエンドの `auth` には、構築済みの `AuthenticationClient` またはクライアントが構築するための `AuthOptions` を指定します。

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

バックエンドを非認証にするには `auth` を省略します。`auth: false` という指定はありません。

同じ認証情報を受け入れる場合にのみ、複数のバックエンド間で `AuthenticationClient` を共有してください。異なる ID には別々のクライアントを割り当てます。この例ではトークンをメモリに保持しています。アプリケーションでブラウザーへの永続化が必要な場合は、明示的な `LocalTokenStorage` アダプターを使用してください。

## ヘルスチェック {#health-checks}

クライアントの下層にある `BackendPool` は、バックエンドをポーリングできます。設定項目は `enableHealthChecks`（デフォルトでオフ）と `healthCheckInterval`（30 秒）です。これにより得られるのは**切り替えではなく可観測性**です。

ライブラリ内部のコードは結果のフラグを一切参照しません。`invoke(backend, service, method)` は呼び出し元からバックエンド名を受け取るため、ヘルスチェック結果によってルーティングの判断が変わることはありません。この情報を利用するのは公開されている `getHealthyBackends()` / `getUnhealthyBackends()` のみであり、ステータスインジケーターの表示や、独自のフェイルオーバーを実装する際の判断材料として役立ちます。

したがって、`failover` マップも `onUnhealthy` ポリシーもリクエストキューも存在しません。ダウンしているバックエンドへの呼び出しは、他の呼び出しと同様に失敗します。

:::note{title="同じオプションでもサーバー側では意味が異なります"}
`@omnitron-dev/titan` のマルチバックエンドは実際にヘルス状態に基づいてルーティングを行います。異常とマークされたバックエンドをスキップし、サーキットブレーカーも備えています。同じモノレポ内の 2 つのパッケージでオプション名は同じですが、ブラウザー側ではルーティングの決定を行いません。
:::

## 共有キャッシュ {#shared-cache}

プロバイダーのクエリエンジンは、すべてのバックエンドで共有される単一の `QueryCache` を所有しており、`cacheOptions`（`QueryLimits` を拡張し、`maxConcurrent` のデフォルトが `16`、`maxQueued` のデフォルトが `256` である `MultiBackendQueryEngineConfig`）によって上限が管理されます。キャッシュキーによってエントリが区別されるため、同じサービス名が複数のバックエンドに存在する場合は、バックエンド名をキーにエンコードしてください（例: `['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` は `client.onQueryScopeChange` をサブスクライブし（設定された `AuthenticationClient` インスタンスとバックエンド設定の変更を監視）、アプリケーションレベルの境界（テナント、組織、権限リビジョンなど。トークンは絶対に渡さないでください）を表す明示的な `cacheScope?: string | number` プロップも受け付けます。認証スコープまたは `cacheScope` のいずれかが変更されると、プロバイダーはトランスポート接続を切断したり再接続したりすることなく新しい `MultiBackendQueryEngine` を構築します（`pendingConnections` とトランスポートの所有権は厳密に `client` に紐づいたままになります）。

バックエンド間の無効化 — ブリッジされたクライアントは共有キャッシュ全体に対して無効化を行います。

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

バニラ JS / Web Worker / SSR 向けの使用例です。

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

ルーティング経由ではなく名前でバックエンドにアクセスするには、`client.backend('media')` を使用してその `BackendClient` を取得します。`@omnitron-dev/netron-browser/client/multi-backend` から `createMultiBackendClient` / `MultiBackendClient` を（または `@omnitron-dev/netron-browser/client/backend` から `BackendClient` を）インポートすると、トランスポートの読み込みが遅延され、初回の `connect()` / `invoke()` 時に設定済みの HTTP または WebSocket クライアントモジュールのみが動的にインポートされます。同時に発生した初期化は共有され、先に `disconnect()` または `destroy()` が実行された場合は保留中のインポートが破棄されます（`DOMException('Backend disconnected', 'AbortError')`）。コンストラクターの同一性はルート、`/client`、`/client/backend`、`/client/multi-backend` の間で維持されます。その下層にある `BackendPool` は、`get(name)`、`connect(name)`、`connectAll()` を提供する単なるレジストリであり、独自のルーティング機能は持ちません。

`MultiBackendProvider` もこの同じクライアントを受け取ります。ルーティングはクライアント側にあり、プロバイダーは React のサブスクリプション連携を追加します。この分離により、上記のクライアントはワーカーや SSR パスでもそのまま動作します。

## ルーティングパターン {#routing-patterns}

glob ではありません。文字列パターンは**プレフィックス**（または完全一致）で一致します。より表現力の高い条件が必要な場合は `RegExp` を使用します。パターンは配列の順序で評価され、最初に一致したものが採用されます。長さは関係ありません。

| パターン | 一致する例 | 一致しない例 |
| ------- | ------- | -------------- |
| `'users'` | `users`、`users.admin`、`usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`、`admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | その名前そのもの、およびそれで始まる任意の名前 | — |

ここで `'users.*'`、`'*.public'`、`'**'` は単なる通常の文字列です。`*` に特別な意味はないため、`'users.*'` は文字通り `users.*…` という名前のサービスにのみ一致します。「その他すべて」を指定するには `defaultBackend` を設定してください。それがフォールバックとなり、明示的なマッピングにもパターンにも一致しなかった場合に適用されます。

解決順序は、`routing.services`（完全一致、最優先）→ `routing.patterns`（配列順）→ `defaultBackend` となります。

関数形式はありません。`routing` は `services` と `patterns` を受け取り、プレフィックスで表現できない条件に対するエスケープハッチとして `RegExp` パターンが用意されています。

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

`@omnitron-dev/prism/netron` は、Prism の UI コンポーネントおよび認証ガードコンポーネントと並ぶ単一のインポートサーフェスとして、`@omnitron-dev/netron-react` から `MultiBackendProvider` を（`createMultiBackendClient`、`useNetronSensitiveQuery`、`SensitiveQueryOptions`、`QueryCapacityError`、`QueryLimits`、および各種 Netron フックとともに）直接再エクスポートしています。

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

これは `@omnitron-dev/netron-react` の `MultiBackendProvider` と同一の動作をするパススルーの再エクスポートです。Prism のテーマ設定や各種設定を行う場合は、別途 `<PrismProvider>` をマウントしてください。

## ベストプラクティス {#best-practices}

- **アプリにつき 1 つの `MultiBackendProvider`** をルートにマウントしてください。
- **ルーティング設定がコントラクトです。** コンポーネントはどのバックエンドにアクセスしているかを知る必要はありません。
- **バックエンドの境界を論理的な関心に一致させてください。** 恣意的に分割せず、スケーリング・所有権・ライフサイクルが本質的に異なる場合にのみ分割してください。
- ファンアウトアーキテクチャでは、バックエンド間で **`AuthenticationClient` を共有**してください。
- 特定のバックエンドの稼働が必要なルートには **`RequireBackendConnection`** を使用してください。原因不明のローディング状態が続くよりも、fail-fast な UX の方が優れています。
- **バックエンドがダウンしている状態は、対処可能な場所で処理してください。** クライアントは異常なバックエンドを自動的に避けて再ルーティングしないため、バックエンド停止時にも継続動作が必要なコンポーネントには独自のフォールバックが必要です。

## アンチパターン {#anti-patterns}

- **ルートごとの `MultiBackendProvider`。** 接続の共有とキャッシュが失われ、ルート変更のたびに再接続が発生します。
- ファンアウトアーキテクチャにおける **バックエンドごとの `AuthenticationClient`**。複数のインスタンスが作られ、トークンの不整合が起き、サインアウトが伝播しなくなります。
- **キャッチオールパターン。** 記述するための glob 構文はなく、すでに `defaultBackend` がフォールバックとして機能します。
- **コンポーネント内でのバックエンド名のハードコーディング。** コンポーネントがトランスポートに依存しないようにするため、（ルーティング対応の）`useService` を使用してください。

## 関連項目 {#see-also}

- [netron-react](./react.md) — シングルバックエンド向けの対応機能
- [認証マネージャー](./auth.md) — バックエンド間での認証共有
- [キャッシュ](./caching.md) — バックエンド間でのキャッシュ共有
- [トランスポート](./transports.md) — バックエンドごとのトランスポート
