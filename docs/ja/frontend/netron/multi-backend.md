---
sidebar_position: 8
id: "ja/frontend/netron/multi-backend"
slug: "/ja/docs/frontend/netron/multi-backend"
title: "マルチバックエンド"
description: "1つのフロントエンドから複数の Netron サーバーへ — ルーティング、フック、コンポーネント。"
locale: "ja"
canonicalId: "frontend/netron/multi-backend"
canonicalSha256: "afb47bc04ce00130"
---

# マルチバックエンド {#multi-backend}

アプリケーションが複数の Netron バックエンドと通信する場合（ファンアウトアーキテクチャでは一般的です）、それらすべてに対応するクライアントを構築し、`MultiBackendProvider` に渡します。

例を見る前に、このクライアントの設計から導かれる2つの点を把握しておくと理解しやすくなります。各バックエンドは**1つの `baseUrl` の配下にパスで区切られて**配置されます（ホスト名ごとにクライアントを分けるのではなく、1つのゲートウェイ配下に `/auth`、`/media`、`/streams` のように配置します）。また、プロバイダーはクライアントを構築せず、ユーザーが構築したクライアントを受け取ります。そのため、同じクライアントを別の設定なしで React の外部（Worker、SSR パス、テストなど）でもそのまま利用できます。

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

function App() {
  return (
    <MultiBackendProvider client={client} autoConnect>
      <Outlet />
    </MultiBackendProvider>
  );
}
```

文字列パターンは glob ではなく**前方一致**で照合されます。詳しくは[ルーティングパターン](#routing-patterns)を参照してください。どのパターンにも一致しない呼び出しは `defaultBackend` に送られ、エラーはスローされません。

## デフォルトバックエンド {#default-backend}

`defaultBackend` はルーティング先が決まらないすべての呼び出しが向かう先であり、実用上必須です。これを指定しない場合、設定内の最初のバックエンドが使用されるため、フォールバック先がキーの順序に依存してしまいます。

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

一致しないものはすべて `defaultBackend` にルーティングされます。ほとんどのサービスが1つのバックエンド上にあり、一部だけを別バックエンドへ切り出している場合に便利です。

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

`useBackendService(backend, service)` はバックエンドを明示的に指定します。ルーターによるパターンマッチングはバイパスされます。

## ルーティング対応の `useService` {#routed-useservice}

ルーティング対応の形式を使うと、ルーターがサービス名からバックエンドを解決します。

```tsx
import { useService } from '@omnitron-dev/netron-react';

function UserCard({ userId }: { userId: string }) {
  // Router sees 'users' → matches the 'users' prefix → 'auth' backend
  const users = useService<UserService>('users');
  const { data } = users.getUser.useQuery([userId]);
}
```

このルーターベースの形式が推奨されます。コンポーネントはサービスがどのバックエンド上に存在するかを知る必要がなくなり、ルーティング設定がコントラクトとして機能します。

## バックエンド別フック {#per-backend-hooks}

| フック | 用途 |
| ------ | ---- |
| `useBackend(name)` | 名前を指定して型付きバックエンドクライアントを取得します |
| `useBackendConnectionState(name)` | バックエンドごとの接続状態を取得します |
| `useBackendService(backend, service)` | 特定のバックエンドから型付きサービスを取得します |
| `useBackendQuery(backend, query)` | 特定のバックエンドに対してクエリを実行します |
| `useBackendMutation(backend, mutation)` | 特定のバックエンドに対してミューテーションを実行します |
| `useAllBackendsConnected()` | すべてのバックエンドが接続されている場合にのみ true を返します |
| `useAnyBackendConnected()` | 少なくとも1つのバックエンドが接続されている場合に true を返します |
| `useMultiBackendContext()` | コンテキストの全値を取得します（高度な用途向け） |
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

プロバイダー内のすべてのバックエンドを確認するには、`RequireAllBackends` または `RequireAnyBackend` を使用します。名前付きのサブセットを対象にする場合は、`backends` と `requireAll` を `MultiBackendConnectionAware` に渡します。切断時のフォールバックを指定した場合、選択した条件が満たされると子要素がレンダリングされます。

## バックエンド別認証 {#per-backend-auth}

バックエンドの `auth` には、構築済みの `AuthenticationClient` か、クライアント側で構築するための `AuthOptions` を指定します。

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

複数のバックエンドが同じ認証情報を受け入れる場合にのみ、それらの間で `AuthenticationClient` を共有してください。別々の ID には別々のクライアントを割り当てます。この例ではトークンをメモリに保持しています。アプリケーションでブラウザへの永続化が必要な場合は、明示的な `LocalTokenStorage` アダプターを使用してください。

## ヘルスチェック {#health-checks}

クライアントの下位レイヤーである `BackendPool` は、各バックエンドをポーリングできます。`enableHealthChecks`（デフォルトはオフ）と `healthCheckInterval`（30秒）を設定できます。これによって得られるのは**可観測性であり、切り替え機能ではありません**。

ライブラリ内部ではこの結果フラグを一切参照しません。`invoke(backend, service, method)` は呼び出し元からバックエンド名を受け取るため、ヘルスチェックの結果によって変更されるルーティング判断そのものが存在しないためです。この結果を利用するのは公開 API の `getHealthyBackends()` / `getUnhealthyBackends()` のみであり、ステータスインジケーターの表示や、独自のフェイルオーバーを実装する際の基盤として役立ちます。

したがって、`failover` マップも、`onUnhealthy` ポリシーも、リクエストキューも存在しません。ダウンしているバックエンドへの呼び出しは、他の呼び出しと同様に失敗します。

:::note{title="サーバー側では同じオプションが異なる意味を持ちます"}
`@omnitron-dev/titan` のマルチバックエンドではヘルス状態に基づくルーティングを行います。異常とマークされたバックエンドをスキップし、サーキットブレーカーも備えています。同じモノレポ内の2つのパッケージでオプション名は同じですが、ブラウザ側のパッケージでは何も判断を行いません。
:::

## 共有キャッシュ {#shared-cache}

プロバイダーのクエリエンジンは、すべてのバックエンド間で共有される単一の QueryCache を所有します。キャッシュキーによってエントリが区別されるため、同じサービス名が複数のバックエンドに存在する場合は、キーにバックエンド名を含めてください（例: `['auth', 'users', 'getUser', 'u_42']`）。

バックエンドをまたいだ無効化では、ブリッジされたクライアントが共有キャッシュ全体に対して無効化を実行します。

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

バニラ JS、Web Worker、SSR 向けの構成は次のとおりです。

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

ルーティングではなく名前でバックエンドにアクセスするには、`client.backend('media')` を使って対応する `BackendClient` を取得します。その下にある `BackendPool` は `get(name)`、`connect(name)`、`connectAll()` を備えた純粋なレジストリであり、独自のルーティング機能は持ちません。

`MultiBackendProvider` はこれと同じクライアントを受け取ります。ルーティング機能はクライアント側にあり、プロバイダーは React のサブスクリプション連携を追加するだけです。この分離により、上記のクライアントは Worker や SSR パスでも変更なしで動作します。

## ルーティングパターン {#routing-patterns}

glob ではありません。文字列パターンは**前方一致**（または完全一致）で照合されます。より表現力のある条件が必要な場合は `RegExp` を使用します。パターンは配列順に評価され、最初に一致したものが採用されます。パターンの長さは考慮されません。

| パターン | 一致する対象 | 一致しない対象 |
| -------- | ------------ | -------------- |
| `'users'` | `users`, `users.admin`, `usersLegacy` | `adminUsers` |
| `/^admin\./` | `admin.settings`, `admin.audit` | `superadmin.x` |
| `'OmnitronDaemon'` | その名前と完全一致するもの、およびその名前で始まるすべてのサービス | — |

ここでは `'users.*'`、`'*.public'`、`'**'` も通常の文字列として扱われます。`*` に特別な意味はないため、`'users.*'` は文字どおり `users.*…` という名前のサービスにのみ一致します。「その他すべて」を指定するには `defaultBackend` を設定してください。これがフォールバックとなり、明示的なマッピングにもパターンにも一致しなかった場合に常に適用されます。

解決順序は、`routing.services`（完全一致、最優先） → `routing.patterns`（配列順） → `defaultBackend` です。

関数形式はありません。`routing` は `services` と `patterns` を受け取り、前方一致で表現できない条件に対するエスケープハッチとして `RegExp` パターンを使用します。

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

Prism は追加のデフォルト設定（テーマ、設定ストアフック、スナックバーホスト）を組み込んだ `MultiBackendProvider` を再エクスポートしています。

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

すでに Prism を使用しているアプリでは、Prism コンテキストと連携する Prism 版の使用を推奨します。

## ベストプラクティス {#best-practices}

- **アプリにつき `MultiBackendProvider` は1つとし**、ルートにマウントしてください。
- **ルーティング設定がコントラクトになります。** コンポーネントが接続先のバックエンドを意識する必要がないようにしてください。
- **バックエンドの境界は論理的な関心事に一致させてください。** 恣意的に分割せず、スケーリング、オーナーシップ、ライフサイクルが本質的に異なる場合にのみ分割してください。
- ファンアウトアーキテクチャでは、バックエンド間で **`AuthenticationClient` を共有**してください。
- 特定のバックエンドが稼働している必要があるルートには **`RequireBackendConnection`** を使用してください。原因不明のローディング状態のままにするより、fail-fast な UX の方が優れています。
- **バックエンドのダウンは対処可能な場所で処理してください。** クライアントは異常なバックエンドを自動で回避しないため、バックエンド停止時にも動作を継続する必要があるコンポーネントには独自のフォールバックが必要です。

## アンチパターン {#anti-patterns}

- **ルートごとに `MultiBackendProvider` を配置すること。** 接続やキャッシュの共有が失われ、ルート遷移のたびに再接続が発生します。
- ファンアウトアーキテクチャで**バックエンドごとに `AuthenticationClient` を分けること。** インスタンスが複数になり、トークンの不整合が起き、サインアウトも伝播しません。
- **キャッチオールパターンを書くこと。** そのための glob 構文は存在せず、フォールバックとしてはすでに `defaultBackend` が用意されています。
- **コンポーネント内にバックエンド名をハードコードすること。** コンポーネントをトランスポート非依存に保つため、ルーティング対応の `useService` を使用してください。

## 関連項目 {#see-also}

- [netron-react](./react.md) — シングルバックエンド向けの対応 API
- [認証マネージャー](./auth.md) — バックエンド間での認証共有
- [キャッシュ](./caching.md) — バックエンド間でのキャッシュ共有
- [トランスポート](./transports.md) — バックエンドごとのトランスポート設定
