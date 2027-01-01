---
sidebar_position: 1
id: "ja/frontend/overview"
slug: "/ja/docs/frontend/overview"
title: "フロントエンド概要"
description: "Titan アプリのブラウザー側のすべてをカバーする 3 つのパッケージ。"
locale: "ja"
canonicalId: "frontend/overview"
canonicalSha256: "7be3ba5e6bfd9848"
---

# フロントエンド概要 {#frontend-overview}

> **サーバー側**の Netron は Titan 自体に組み込まれています
> （`@omnitron-dev/titan/netron` に全 4 種類のトランスポートを含む）。このセクションでは**ブラウザー側**を扱います。

ブラウザー側のパッケージ:

| パッケージ | 役割 | フレームワーク | サイズ |
| ------- | ---- | --------- | ---- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC トランスポート（HTTP + WebSocket）、ミドルウェア、認証、マルチバックエンドプール | **フレームワーク非依存** — バニラ JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React フック、クエリ / ミューテーションキャッシュ、認証ガード、開発者ツール | **React 専用** — netron-browser 上のオプションレイヤー | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | デザインシステム: MUI v9 コンポーネント、ブロック、レイアウト、フォーム、フック | **React 専用**（MUI v9 が React のため）— オプション | 選択したコンポーネントとピアーに依存し、未使用モジュールは破棄されます |

`netron-browser` はあらゆる環境で動作します。`netron-react` + `prism` は React アプリに**のみ**追加してください。Vue / Svelte / Solid / Angular / Lit の場合は、`netron-browser` を直接使用し、各フレームワークのリアクティビティプリミティブで呼び出しをラップしてください。

## 構成の仕組み {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

典型的な画面の例:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';
import { useService } from '@omnitron-dev/netron-react';

type User = { id: string; email: string; role: string };
interface UserService {
  list(): Promise<User[]>;
}

function UsersPage() {
  const users = useService<UserService>('users');
  const { data, isLoading, error } = users.list.useQuery([]);
  if (error) return <p role="alert">{error.message}</p>;
  return (
    <DataGridBlock<User>
      rows={data ?? []}
      loading={isLoading}
      columns={[
        { field: 'email', headerName: 'Email', flex: 1 },
        { field: 'role', headerName: 'Role' },
      ]}
    />
  );
}
```

3 つのパッケージ、1 つの画面、コード生成は不要です。

## エンドツーエンドの型安全性 {#end-to-end-types}

スキーマファイルも、コード生成ステップも、手動での同期もありません。TypeScript コンパイラーが唯一の信頼できる情報源（Source of Truth）です。

```typescript
// Shared package — the contract:
export interface UsersService {
  findById(id: string): Promise<User | null>;
}

// Browser — type flows through:
const users = useService<UsersService>('users');
const { data } = users.findById.useQuery([id]);
//      ^? User | null | undefined
```

サーバー側でメソッドのシグネチャを変更すると、同じ `tsc` パス内のすべての呼び出し元でビルドが失敗します。

## アプリをゼロから構築する {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }       from '@omnitron-dev/netron-react';
import { AuthenticationClient, MemoryTokenStorage } from '@omnitron-dev/netron-browser';
import { AuthProvider }                             from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }             from '@omnitron-dev/prism/core';
import { RouterProvider }                           from 'react-router-dom';

const auth = new AuthenticationClient({ storage: new MemoryTokenStorage() });
const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
  auth:      { client: auth },
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { client: auth, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

ルーターは、ネットワーク、認証、およびテーマのプロバイダー内で選択されたページをレンダリングします。`useService` は接続先のバックエンドによって公開されたサービスを呼び出します。認証 API は（`useAuth()` からの）`login` / `logout` であり、`<AuthGuard>` / `<GuestGuard>` / `<RoleGuard>` / `<PermissionGuard>` のルートガードを備えています。API 全体については [netron-react / Auth](./netron/auth.md) を参照してください。

## 標準でマルチバックエンドに対応 {#multi-backend-out-of-the-box}

複数の Netron サーバーと通信しますか？ `NetronProvider` を `MultiBackendProvider` に置き換えてください:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

// In components:
const users = useBackendService<UserService>('auth', 'users');
```

→ [netron-react / マルチバックエンド](./netron/react.md#multi-backend-support)。

## パッケージ別の機能一覧 {#what-lives-where}

| 目的… | 使用するもの |
| --------- | --------- |
| テーマ、カラー、タイポグラフィ | `@omnitron-dev/prism/theme` |
| ダッシュボード / 認証 / データグリッドシェル | `@omnitron-dev/prism/blocks` |
| サイドバー + トップバーレイアウト | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / Form フィールド | `@omnitron-dev/prism` または `@omnitron-dev/prism/components` |
| スキーマ対応フォーム | `@omnitron-dev/prism/forms` |
| 永続化される UI 状態（サイドバーの開閉、ダークモード） | `@omnitron-dev/prism/state` |
| プレーンな React フック（`useArray`、`useFocusTrap` など） | `@omnitron-dev/prism/hooks` |
| コンポーネント内での型安全な RPC 呼び出し | `@omnitron-dev/netron-react` の `useService` |
| WebSocket 経由のライブデータ | `@omnitron-dev/netron-react` の `useSubscription` |
| サインインフロー + ルートガード | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| マルチバックエンド構成 | `@omnitron-dev/netron-react` の `MultiBackendProvider` |
| 生の RPC クライアント（React なし） | `@omnitron-dev/netron-browser` の `createClient` |
| タブ間の認証同期 | `@omnitron-dev/netron-browser` の `AuthenticationClient` |
| キャッシュ、リトライ、サーキットブレーカー | `@omnitron-dev/netron-browser`（fluent HTTP インターフェース）/ `@omnitron-dev/netron-http-core` |

## バンドル戦略 {#bundle-strategy}

| ステージ | バンドル目標 |
| ----- | ----------- |
| 初回描画（認証画面） | 認証画面とそのプロバイダーを読み込む |
| 認証済みシェル | 認証後にダッシュボードレイアウトと共有ナビゲーションを追加する |
| ルートごとのページ | `React.lazy()` で遅延読み込みし、出力されるルートチャンクを計測する |
| チャート / エディター / マップ | それらを使用するルートと一緒にエンジンとスタイルを読み込む |

ルートおよび `@omnitron-dev/prism/components` からの名前付きインポートでは、未使用モジュールが破棄されます。`components/card`、`components/chart`、`components/map`、`components/editor`、`components/emoji-picker` などの公開サブパスも、明示的な構成や遅延読み込みのために利用できます。宣言されたエクスポートのみが公開されており、すべてのソースディレクトリに対するワイルドカードマッピングはありません。

必要な場合は、各コンポーネントのドキュメントに記載された CSS エントリーをインポートしてください。CSS は本番ビルドの出力に残ります。パッケージアーカイブチェックでは、シンプルな `Card` の利用者が不要なオプションエンジンを保持しないこと、および選択されたカレンダー、マップ、スタイルシートの依存関係が維持されることを検証します。アプリケーション全体のサイズを保証するものではないため、実際の本番ビルドで初期リクエスト、ルートチャンク、共有ピアー依存関係を計測してください。

## 本番リファレンス {#production-reference}

Omnitron Console（`apps/omnitron/webapp/`）は、これら 3 つのパッケージのみで構築されています。約 20 ページ、マルチバックエンド、完全な RBAC、リアルタイムサブスクリプション、開発者ツールを備えています。ルートマップについては [Console](../omnitron/console.md) を参照してください。

## 次のステップ {#read-on}

- [Prism](./prism/index.md) — デザインシステムの詳細
- [netron-browser](./netron/browser.md) — トランスポートクライアント
- [netron-react](./netron/react.md) — React フック
