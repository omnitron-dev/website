---
sidebar_position: 8
id: "ja/frontend/netron/multi-backend"
slug: "/ja/docs/frontend/netron/multi-backend"
title: "マルチバックエンド"
description: "1つのフロントエンドで複数の Netron サーバーを扱う — ルーティング、フック、コンポーネント。"
locale: "ja"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "d56c856310254e5c"
---

# マルチバックエンド {#multi-backend}

ファンアウトアーキテクチャで一般的なように、アプリが複数の Netron バックエンドと通信する場合は、それらすべてに対応するクライアントを構築し、`MultiBackendProvider` に渡します。

そのクライアントの構造から生じる2つの点は、例を見る前に把握しておくと役立ちます。各バックエンドは、ホスト名ごとにクライアントを分けるのではなく、**1つの `baseUrl` の配下にパスで区切られて**存在します（`/auth`、`/media`、`/streams` を配下に持つゲートウェイのような構成です）。また、プロバイダーはクライアントを構築するのではなく、開発者が構築したクライアントを受け取ります。そのため、React 以外の環境（ワーカー、SSR パス、テストなど）でも、別の設定を用意することなく同じクライアントを使用できます。

## セットアップ {#setup}

```tsx
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';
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

文字列パターンは glob ではなく**プレフィックス**で一致判定されます（[ルーティングパターン](#routing-patterns)を参照してください）。どのパターンにも一致しない呼び出しは `defaultBackend` に送られ、例外はスローされません。

## デフォルトバックエンド {#default-backend}

`defaultBackend` はルーティング先が決まらなかった呼び出しの送り先であり、実運用上は必須です。指定しない場合は設定内の最初のバックエンドが使用されるため、フォールバックがキーの順序に依存してしまいます。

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

一致しないものはすべて `defaultBackend` にルーティングされます。ほとんどのサービスが1つのバックエンドにあり、一部だけを分離している場合に便利です。

## バックエンド指定サービスフック {#per-backend-service-hooks}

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

`useBackendService(backend, service)` は特定のバックエンドを明示的に指定し、ルーターのパターンマッチングをバイパスします。`useBackend` または `useBackendService` に `autoConnect: true` を渡した場合、そのバックエンドで接続拒否エラー（`backendState?.error`）がすでに記録されていると自動接続が停止し、無限の再接続ループを防ぎます。接続拒否後に再試行するには、明示的に `connect()` を呼び出してください。

## ルーティング対応の `useService` {#routed-useservice}

ルーティング形式を使用すると、ルーターがサービス名からバックエンドを解決します。

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

ルーティングベースの形式が推奨されます。コンポーネントはサービスがどのバックエンド上にあるかを知る必要がなく、ルーティング設定がコントラクトになります。

## バックエンド別フック {#per-backend-hooks}

| フック | 用途 |
| ---- | ------- |
| `useBackend(name)` | 名前で型付きバックエンドクライアントを取得する |
| `useBackendConnectionState(name)` | バックエンドごとの接続状態を取得する |
| `useBackendService(backend, service)` | 特定のバックエンドから型付きサービスを取得する |
| `useBackendQuery(backend, query)` | 特定のバックエンドに対してクエリを実行する |
| `useBackendMutation(backend, mutation)` | 特定のバックエンドに対してミューテーションを実行する |
| `useAllBackendsConnected()` | すべてのバックエンドが接続されている場合のみ true |
| `useAnyBackendConnected()` | 少なくとも1つのバックエンドが接続されている場合に true |
| `useMultiBackendContext()` | コンテキスト値全体を取得する（高度な用途向け） |
| `useMultiBackendConnectionState()` | すべてのバックエンドの接続状態を取得する |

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

プロバイダー内のすべてのバックエンドを確認するには、`RequireAllBackends` または `RequireAnyBackend` を使用します。名前を指定したサブセットを対象にする場合は、`MultiBackendConnectionAware` に `backends` と `requireAll` を渡します。未接続時のフォールバックを指定した場合、選択した条件が満たされると子要素がレンダリングされます。

## バックエンドごとの認証 {#per-backend-auth}

バックエンドの `auth` には、構築済みの `AuthenticationClient`、またはクライアントが認証クライアントを構築するための `AuthOptions` を渡します。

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

`auth` を省略するとそのバックエンドは未認証になります。`auth: false` という指定はありません。

複数のバックエンドが同じ認証情報を受け入れる場合にのみ、それらの間で `AuthenticationClient` を共有してください。別々の ID には別々のクライアントを割り当てます。この例ではトークンをメモリに保持しています。アプリケーションでブラウザへの永続化が必要な場合は、明示的に `LocalTokenStorage` アダプターを使用してください。

## ヘルスチェック {#health-checks}

クライアントの下位レイヤーである `BackendPool` は、バックエンドをポーリングできます（`enableHealthChecks` はデフォルトでオフ、`healthCheckInterval` は 30 秒）。これにより得られるのは**可観測性であり、切り替えではありません**。

ライブラリ内部のどの処理も、その結果のフラグを参照しません。`invoke(backend, service, method)` は呼び出し元からバックエンド名を受け取るため、ヘルスチェックの結果によってルーティング決定が変わることはありません。利用されるのは公開メソッドの `getHealthyBackends()` / `getUnhealthyBackends()` のみであり、ステータスインジケーターの表示や、独自のフェイルオーバーを構築する際の基盤として役立ちます。

そのため、`failover` マップや `onUnhealthy` ポリシー、リクエストキューは存在しません。ダウンしているバックエンドへの呼び出しは、他の呼び出しと同様に失敗します。

:::note{title="サーバー側では同じオプションが異なる意味を持ちます"}
`@omnitron-dev/titan` のマルチバックエンドはヘルス状態に基づいてルーティングを行います。アンヘルシーとマークされたバックエンドをスキップし、サーキットブレーカーも備えています。同じモノレポ内の2つのパッケージでオプション名は同一ですが、ブラウザ側では何も判断しません。
:::

## 共有キャッシュ {#shared-cache}

プロバイダーのクエリエンジンは、すべてのバックエンド間で共有される単一の `QueryCache` を所有しており、`cacheOptions`（`QueryLimits` を拡張し、デフォルトが `16` の `maxConcurrent` とデフォルトが `256` の `maxQueued` を持つ `MultiBackendQueryEngineConfig`）によって上限が管理されます。キャッシュキーがエントリを区別するため、同じサービス名が複数のバックエンドに存在する場合は、キーにバックエンドを含めてください（例: `['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` は `client.onQueryScopeChange` を購読して（設定された `AuthenticationClient` インスタンスやバックエンド設定の変更を監視します）、アプリケーションレベルの境界（テナント、組織、権限リビジョンなど。トークンは絶対に渡さないでください）を表す明示的な `cacheScope?: string | number` プロップも受け付けます。認証スコープまたは `cacheScope` のいずれかが変更されると、プロバイダーはトランスポート接続を切断したり再接続したりすることなく、新しい `MultiBackendQueryEngine` を構築します（`pendingConnections` とトランスポートの所有権は `client` に厳密に紐づいたまま維持されます）。

バックエンド間での無効化 — ブリッジされたクライアントは共有キャッシュ全体に対して無効化を行います。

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

ルーティングではなく名前でバックエンドにアクセスするには、`client.backend('media')` を使ってその `BackendClient` を取得します。下位レイヤーの `BackendPool` はレジストリ機能（`get(name)`、`connect(name)`、`connectAll()`）のみを提供し、独自のルーティング機能は持ちません。

`MultiBackendProvider` はこの同じクライアントを受け取ります。ルーティングはクライアント内に存在し、プロバイダーは React の購読用グルーコードを追加します。この分離により、上記のクライアントはワーカーや SSR パスでも変更なしで動作します。

## ルーティングパターン {#routing-patterns}

glob ではありません。文字列パターンは**プレフィックス**（または完全一致）で一致判定され、それ以上に表現力が必要な場合は `RegExp` を使用します。パターンは配列の順序で試行され、最初に一致したものが採用されます。長さは影響しません。

| パターン | 一致する例 | 一致しない例 |
| ------- | ------- | -------------- |
| `'users'` | `users`、`users.admin`、`usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`、`admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | その名前と完全に一致するもの、およびそれで始まるすべて | — |

ここでは `'users.*'`、`'*.public'`、`'**'` は通常の文字列として扱われます。`*` に特別な意味はないため、`'users.*'` は文字通り `users.*…` という名前のサービスにのみ一致します。「その他すべて」を指定するには `defaultBackend` を設定してください。これがフォールバックとなり、明示的なマッピングにもパターンにも一致しなかった場合に常に適用されます。

解決順序: `routing.services`（完全一致、無条件で優先） → `routing.patterns`（定義順） → `defaultBackend`。

関数形式はありません。`routing` は `services` と `patterns` を受け取り、プレフィックスで表現できないものは `RegExp` パターンで対応します。

```typescript
routing: {
  patterns: [
    { pattern: /^Auth/,  backend: 'auth' },
    { pattern: /^Media/, backend: 'media' },
  ],
},
defaultBackend: 'default',
```

## Prism との統合 {#prism-integration}

`@omnitron-dev/prism/netron` は、`@omnitron-dev/netron-react` から `MultiBackendProvider` を（`createMultiBackendClient`、`QueryCapacityError`、`QueryLimits`、および各 Netron フックとともに）直接再エクスポートしており、Prism の UI コンポーネントや認証ガードコンポーネントと並ぶ単一のインポート面を提供します。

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

これは `@omnitron-dev/netron-react` の `MultiBackendProvider` とまったく同じ動作をするパススルー再エクスポートです。Prism のテーマ設定や各種設定を行うには、別途 `<PrismProvider>` をマウントしてください。

## ベストプラクティス {#best-practices}

- **アプリごとに1つの `MultiBackendProvider`** をルートにマウントします。
- **ルーティング設定をコントラクトとします。** コンポーネントがどのバックエンドにアクセスしているかを意識しないようにします。
- **論理的な関心事に合わせてバックエンドの境界を合わせます。** 任意に分割するのではなく、スケーリング・所有権・ライフサイクルが実際に異なる場合に分割します。
- ファンアウトアーキテクチャでは、バックエンド間で **`AuthenticationClient` を共有します**。
- 特定のバックエンドが稼働している必要があるルートには **`RequireBackendConnection`** を使用します — 原因不明のローディング状態よりも、早期に失敗を示す UX の方が優れています。
- **バックエンドのダウンを対処可能な箇所でハンドリングします。** クライアントはアンヘルシーなバックエンドから別のバックエンドへ再ルーティングしないため、バックエンドが停止しても動作し続ける必要があるコンポーネントでは独自のフォールバックが必要です。

## アンチパターン {#anti-patterns}

- **ルートごとに `MultiBackendProvider` を配置する。** 接続の共有とキャッシュが失われ、ルートが切り替わるたびに再接続が発生します。
- ファンアウトアーキテクチャで **バックエンドごとに `AuthenticationClient` を用意する**。複数のインスタンスが作られ、トークンの不整合が起き、サインアウトも伝播しません。
- **キャッチオールパターンを書く。** それを記述するための glob 構文は存在せず、`defaultBackend` がすでにフォールバックの役割を果たしています。
- **コンポーネント内にバックエンド名をハードコードする。** コンポーネントをトランスポート非依存に保つため、（ルーティング対応の）`useService` を使用してください。

## 関連項目 {#see-also}

- [netron-react](./react.md) — 単一バックエンド向けの同等機能
- [認証マネージャー](./auth.md) — バックエンド間での認証共有
- [キャッシュ](./caching.md) — バックエンド間でのキャッシュ共有
- [トランスポート](./transports.md) — バックエンドごとのトランスポート
