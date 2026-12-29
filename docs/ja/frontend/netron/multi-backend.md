---
sidebar_position: 8
id: "ja/frontend/netron/multi-backend"
slug: "/ja/docs/frontend/netron/multi-backend"
title: "マルチバックエンド"
description: "1つのフロントエンドと複数の Netron サーバー — ルーティング、フック、コンポーネント。"
locale: "ja"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "654edd3a933c7fb5"
---

# マルチバックエンド {#multi-backend}

ファンアウトアーキテクチャで一般的なように、アプリが複数の Netron バックエンドと通信する場合は、すべてのバックエンド用のクライアントを構築し、`MultiBackendProvider` に渡します。

そのクライアントの構造から導かれる、例を見る前に押さえておきたい点が 2 つあります。1 つ目は、各バックエンドは**ホスト名ごとのクライアントではなく、パスで分離された単一の `baseUrl`** の背後に配置されるという点です（たとえば、配下に `/auth`、`/media`、`/streams` を持つゲートウェイなど）。2 つ目は、プロバイダーがクライアントを構築するのではなく、ユーザーが構築したクライアントを受け取るという点です。そのため、同じクライアントを別の設定なしで React の外部（Worker、SSR パス、テストなど）でも使用できます。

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

文字列パターンは glob ではなく**プレフィックス**で一致判定されます（[ルーティングパターン](#routing-patterns)を参照してください）。いずれにも一致しない呼び出しは `defaultBackend` に送信され、エラーはスローされません。

## デフォルトバックエンド {#default-backend}

`defaultBackend` はルーティングされないすべての呼び出しの送り先であり、実際には指定が必須となります。これを指定しない場合、設定内の最初のバックエンドが使用されるため、フォールバック先がキーの順序に依存してしまいます。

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

一致しないものはすべて `defaultBackend` にルーティングされます。ほとんどのサービスが 1 つのバックエンド上にあり、一部だけが切り出されている場合に便利です。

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

`useBackendService(backend, service)` は特定のバックエンドを明示的に指定し、ルーターのパターンマッチングをバイパスします。`useBackend` または `useBackendService` に `autoConnect: true` が渡された場合、そのバックエンドで接続拒否エラー（`backendState?.error`）がすでに記録されていると自動接続が停止し、無限の再接続ループを防ぎます。接続拒否後に再試行するには、明示的に `connect()` を呼び出してください。

## ルーティングされた `useService` {#routed-useservice}

ルーティング形式を使用する場合、ルーターはサービス名からバックエンドを解決します：

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

ルーターベースの形式が推奨されます。コンポーネントはサービスがどのバックエンド上にあるかを知る必要がなく、ルーティング設定が契約（コントラクト）として機能します。

## バックエンドごとのフック {#per-backend-hooks}

| フック | 用途 |
| ---- | ------- |
| `useBackend(name)` | 名前で型付きバックエンドクライアントを取得します |
| `useBackendConnectionState(name)` | バックエンドごとの接続状態を取得します |
| `useBackendService(backend, service)` | 特定のバックエンドから型付きサービスを取得します |
| `useBackendQuery(backend, query)` | 特定のバックエンドに対してクエリを実行します |
| `useBackendMutation(backend, mutation)` | 特定のバックエンドに対してミューテーションを実行します |
| `useAllBackendsConnected()` | すべてのバックエンドが接続されている場合のみ true を返します |
| `useAnyBackendConnected()` | 少なくとも 1 つのバックエンドが接続されている場合に true を返します |
| `useMultiBackendContext()` | 完全なコンテキスト値（高度な用途向け） |
| `useMultiBackendConnectionState()` | すべてのバックエンドの接続状態を取得します |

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

プロバイダー内のすべてのバックエンドを確認するには、`RequireAllBackends` または `RequireAnyBackend` を使用します。名前付きのサブセットを対象にする場合は、`backends` と `requireAll` を `MultiBackendConnectionAware` に渡します。未接続時のフォールバックを指定すると、選択した条件が満たされた時点で子要素がレンダリングされます。

## バックエンドごとの認証 {#per-backend-auth}

バックエンドの `auth` には、構築済みの `AuthenticationClient` またはクライアントが認証クライアントを構築するための `AuthOptions` を指定します：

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

バックエンドを未認証にするには `auth` を省略します（`auth: false` という指定はありません）。

複数のバックエンドで `AuthenticationClient` を共有するのは、それらが同じ認証情報を受け入れる場合のみにしてください。ID が異なる場合は別のクライアントを割り当ててください。この例ではトークンをメモリに保持しています。アプリケーションでブラウザーの永続化が必要な場合は、明示的な `LocalTokenStorage` アダプターを使用してください。

## ヘルスチェック {#health-checks}

クライアントの下層にある `BackendPool` は、`enableHealthChecks`（デフォルトはオフ）と `healthCheckInterval`（30 秒）を使ってバックエンドをポーリングできます。これにより得られるのは**切り替えではなく可観測性（オブザーバビリティ）**です。

ライブラリ内部では結果のフラグを一切参照しません。`invoke(backend, service, method)` は呼び出し元からバックエンド名を受け取るため、ヘルスチェックの結果によってルーティング判断が変更されることはありません。これを消費するのはパブリックな `getHealthyBackends()` / `getUnhealthyBackends()` のみであり、ステータスインジケーターの表示や、独自のフェイルオーバーを実装する場所として役立ちます。

したがって、`failover` マップ、 `onUnhealthy` ポリシー、リクエストキューは存在しません。ダウンしているバックエンドへの呼び出しは、他の呼び出しと同様に失敗します。

:::note{title="同じオプションでもサーバー側では意味が異なります"}
`@omnitron-dev/titan` のマルチバックエンドはヘルス状態に基づいてルーティングを行います（unhealthy とマークされたバックエンドをスキップし、サーキットブレーカーも備えています）。同じモノレポ内の 2 つのパッケージでオプション名は同じですが、ブラウザー側ではルーティングの判断を一切行いません。
:::

## 共有キャッシュ {#shared-cache}

プロバイダーのクエリエンジンは、すべてのバックエンド間で共有される単一の `QueryCache` を所有しており、これは `cacheOptions`（`MultiBackendQueryEngineConfig`。`QueryLimits` を拡張し、`maxConcurrent` のデフォルトは `16`、`maxQueued` のデフォルトは `256`）によって制限されます。キャッシュキーによってエントリが区別されるため、同じサービス名が複数のバックエンドに存在する場合は、キーにバックエンドを含めてください（例：`['auth', 'users', 'getUser', 'u_42']`）。

`MultiBackendProvider` は `client.onQueryScopeChange` を購読して（設定された `AuthenticationClient` インスタンスやバックエンド設定の変更を監視し）、アプリケーションレベルの境界（テナント、組織、権限リビジョンなど。トークンは絶対に渡さないでください）を指定するための明示的な `cacheScope?: string | number` プロップも受け付けます。認証スコープまたは `cacheScope` のいずれかが変更されると、プロバイダーはトランスポート接続を切断・再接続することなく新しい `MultiBackendQueryEngine` を構築します（`pendingConnections` とトランスポートの所有権は `client` に厳密に紐づいたまま維持されます）。

バックエンド間の無効化 — ブリッジされたクライアントは共有キャッシュ全体に対して無効化を実行します：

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

バニラ JS / Web Worker / SSR 向け：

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

ルーティングではなく名前でバックエンドにアクセスするには、`client.backend('media')` を呼び出して `BackendClient` を取得します。`@omnitron-dev/netron-browser/client/multi-backend` から `createMultiBackendClient` / `MultiBackendClient` を（または `@omnitron-dev/netron-browser/client/backend` から `BackendClient` を）インポートすると、トランスポートの読み込みが遅延され、最初の `connect()` / `invoke()` 時に設定された HTTP または WebSocket クライアントモジュールのみが動的にインポートされます。同時に発生した初期化処理は共有され、完了前に `disconnect()` または `destroy()` が実行された場合は保留中のインポートが中止されます（`DOMException('Backend disconnected', 'AbortError')`）。コンストラクターの同一性はルート、`/client`、`/client/backend`、`/client/multi-backend` の間で維持されます。その下層にある `BackendPool` は、`get(name)`、`connect(name)`、`connectAll()` を備えたレジストリとしての役割のみを担い、独自のルーティングは行いません。

`MultiBackendProvider` はこの同じクライアントを受け取ります。ルーティングはクライアント内にあり、プロバイダーは React の購読用グルーコードを追加するだけです。この分離により、上記のクライアントは Worker や SSR パスでも変更なしで動作します。

## ルーティングパターン {#routing-patterns}

glob ではありません。文字列パターンは**プレフィックス**（または完全一致）で一致判定され、より表現力のある指定が必要な場合は `RegExp` を使用します。パターンは配列の順に試され、最初に一致したものが採用されます（長さは関係ありません）。

| パターン | 一致する例 | 一致しない例 |
| ------- | ------- | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | その名前と完全一致、およびそれで始まるすべての名前 | — |

ここでは `'users.*'`、`'*.public'`、`'**'` は単なる通常の文字列です。`*` に特別な意味はないため、`'users.*'` は文字通り `users.*…` という名前のサービスにのみ一致します。「その他すべて」を指定するには `defaultBackend` を設定してください。これがフォールバックとなり、明示的なマッピングもパターンも一致しない場合に常に適用されます。

解決順序：`routing.services`（完全一致、最優先）→ `routing.patterns`（配列順）→ `defaultBackend`。

関数形式はありません。`routing` は `services` と `patterns` を受け取り、プレフィックスで表現できない条件には `RegExp` パターンをエスケープハッチとして使用します。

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

`@omnitron-dev/prism/netron` は `@omnitron-dev/netron-react` から `MultiBackendProvider` を（`createMultiBackendClient`、`useNetronSensitiveQuery`、`SensitiveQueryOptions`、`QueryCapacityError`、`QueryLimits` および各種 Netron フックとともに）直接再エクスポートし、Prism の UI および認証ガードコンポーネントと並ぶ単一のインポートサーフェスとして提供します：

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

これは `@omnitron-dev/netron-react` の `MultiBackendProvider` と同一の動作を持つパススルーの再エクスポートです。Prism のテーマ設定や各種設定を行うには、`<PrismProvider>` を別途マウントしてください。

## ベストプラクティス {#best-practices}

- **アプリごとに 1 つの `MultiBackendProvider`** をルートにマウントしてください。
- **ルーティング設定を契約とする。** コンポーネントはどのバックエンドにアクセスしているかを知るべきではありません。
- **論理的な関心事に合わせてバックエンドの境界を設計する。** むやみに分割せず、スケーリング / 所有権 / ライフサイクルが本質的に異なる場合に分割してください。
- **ファンアウトアーキテクチャではバックエンド間で `AuthenticationClient` を共有する。**
- **特定のバックエンドの稼働が必要なルートには `RequireBackendConnection` を使用する。** 原因不明のローディング状態よりもフェイルファストな UX の方が優れています。
- **バックエンドのダウンを対処可能な場所で処理する。** クライアントは不健全なバックエンドから別のバックエンドへ自動的に再ルーティングしないため、バックエンドが停止しても動作を継続する必要があるコンポーネントには独自のフォールバックが必要です。

## アンチパターン {#anti-patterns}

- **ルートごとの `MultiBackendProvider`。** 接続の共有やキャッシュが失われ、ルートが切り替わるたびに再接続が発生します。
- **ファンアウトアーキテクチャにおけるバックエンドごとの `AuthenticationClient`。** 複数のインスタンスが生じ、トークンの不一致が起き、サインアウトが伝播しなくなります。
- **キャッチオールパターン。** 記述するための glob 構文はなく、`defaultBackend` がすでにフォールバックとして機能します。
- **コンポーネント内でのバックエンド名のハードコーディング。** コンポーネントをトランスポート非依存に保つため、（ルーティング版の）`useService` を使用してください。

## 関連項目 {#see-also}

- [netron-react](./react.md) — シングルバックエンド向けの同等機能
- [Auth manager](./auth.md) — バックエンド間の認証共有
- [Caching](./caching.md) — バックエンド間のキャッシュ共有
- [Transports](./transports.md) — バックエンドごとのトランスポート
