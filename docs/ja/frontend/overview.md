---
sidebar_position: 1
id: "ja/frontend/overview"
slug: "/ja/docs/frontend/overview"
title: "フロントエンド概要"
description: "Titan アプリケーションのブラウザー側のあらゆる機能をカバーする 3 つのパッケージです。"
locale: "ja"
canonicalId: "frontend/overview"
canonicalSha256: "f49bd8d3d3386e72"
---

# フロントエンド概要 {#frontend-overview}

> **サーバー側**の Netron は Titan 自体に含まれています
> （4 種類すべてのトランスポートを含む `@omnitron-dev/titan/netron`）。
> このセクションでは**ブラウザー側**について説明します。

ブラウザー側パッケージ：

| パッケージ | 役割 | フレームワーク | サイズ |
| ------- | ---- | --------- | ---- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC トランスポート（HTTP + WebSocket）、ミドルウェア、認証、マルチバックエンドプール | **フレームワーク非依存** — vanilla JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers | 約 25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React フック、クエリ・ミューテーションキャッシュ、認証ガード、DevTools | **React 専用** — netron-browser 上のオプションレイヤー | 約 15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | デザインシステム：MUI v9 コンポーネント、ブロック、レイアウト、フォーム、フック | **React 専用**（MUI v9 は React 向け）— オプション | 選択したコンポーネントとピア依存関係に依存；未使用モジュールは破棄されます |

`netron-browser` はあらゆる環境で動作します。`netron-react` + `prism` は
React アプリケーションの場合**のみ**追加してください。Vue / Svelte / Solid / Angular / Lit の場合は、
`netron-browser` を直接使用し、お使いのフレームワークのリアクティビティプリミティブで呼び出しをラップしてください。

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

典型的な画面の例です：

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

3 つのパッケージで 1 つの画面を構成でき、コード生成は不要です。

## エンドツーエンドの型安全性 {#end-to-end-types}

スキーマファイルも、コード生成ステップも、手動での同期も必要ありません。
TypeScript コンパイラが唯一の信頼できる情報源（Single Source of Truth）となります：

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

サーバー側でメソッドシグネチャを変更すると、同じ `tsc` の実行パス内ですべての呼び出し元のビルドが失敗します。

## アプリをゼロから組み上げる {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }   from '@omnitron-dev/netron-react';
import { AuthProvider }                        from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }        from '@omnitron-dev/prism/core';
import { RouterProvider }                      from 'react-router-dom';

const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { config: { storage: 'memory' }, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

ルーターは、ネットワーク、認証、およびテーマのプロバイダー内で選択されたページを描画します。`useService` は接続先のバックエンドが公開しているサービスを呼び出します。認証 API は（`useAuth()` から取得する）`login` / `logout` と、`<AuthGuard>` / `<GuestGuard>` / `<RoleGuard>` / `<PermissionGuard>` の各ルートガードで構成されています — 全体の仕様については [netron-react / 認証](./netron/auth.md) をご参照ください。

## 標準でマルチバックエンドに対応 {#multi-backend-out-of-the-box}

複数の Netron サーバーと通信する必要がありますか？`NetronProvider` を
`MultiBackendProvider` に置き換えるだけです：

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
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

// In components:
const users = useBackendService<UserService>('auth', 'users');
```

→ [netron-react / マルチバックエンド](./netron/react.md#multi-backend-support)

## パッケージと機能の対応表 {#what-lives-where}

| 実現したいこと | 使用するパッケージ / API |
| --------- | --------- |
| テーマ、カラー、タイポグラフィ | `@omnitron-dev/prism/theme` |
| ダッシュボード / 認証 / データグリッドシェル | `@omnitron-dev/prism/blocks` |
| サイドバー + トップバーのレイアウト | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / フォームフィールド | `@omnitron-dev/prism` または `@omnitron-dev/prism/components` |
| スキーマ対応フォーム | `@omnitron-dev/prism/forms` |
| 永続化される UI 状態（サイドバーの開閉、ダークモード） | `@omnitron-dev/prism/state` |
| 汎用 React フック（`useArray`、`useFocusTrap` など） | `@omnitron-dev/prism/hooks` |
| コンポーネント内での型安全な RPC 呼び出し | `@omnitron-dev/netron-react` の `useService` |
| WebSocket 経由のリアルタイムデータ | `@omnitron-dev/netron-react` の `useSubscription` |
| サインインフロー + ルートガード | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| マルチバックエンド構成 | `@omnitron-dev/netron-react` の `MultiBackendProvider` |
| 生の RPC クライアント（React 非依存） | `@omnitron-dev/netron-browser` の `createClient` |
| タブ間の認証同期 | `@omnitron-dev/netron-browser` の `AuthenticationClient` |
| キャッシュ、リトライ、サーキットブレーカー | `@omnitron-dev/netron-browser/middleware` |

## バンドル戦略 {#bundle-strategy}

| ステージ | バンドル目標 |
| ----- | ----------- |
| 初回描画（認証画面） | 認証画面とそのプロバイダーのみを読み込む |
| 認証済みシェル | 認証後にダッシュボードレイアウトと共通ナビゲーションを追加する |
| ルートごとのページ | `React.lazy()` で遅延読み込みし、出力されたルートチャンクを計測する |
| チャート / エディター / マップ | エンジンとスタイルを、それらを使用するルートと一緒に読み込む |

ルートおよび `@omnitron-dev/prism/components` からの名前付きインポートでは、未使用のモジュールが破棄されます。明示的な構成や遅延読み込みのために、`components/card`、`components/chart`、`components/map`、`components/editor`、`components/emoji-picker` などの公開サブパスも利用できます。公開されるのは宣言されたエクスポートのみであり、すべてのソースディレクトリに対するワイルドカードマッピングはありません。

必要に応じて、各コンポーネントのドキュメントに記載された CSS エントリーをインポートしてください。CSS は本番ビルドの出力にそのまま残ります。パッケージアーカイブのチェックでは、単純な `Card` の利用側がオプションのエンジンを保持しないこと、および選択されたカレンダー、マップ、スタイルシートの依存関係が保持されることを検証します。これによりアプリケーション全体のサイズ上限が保証されるわけではないため、実際の本番ビルドで初回リクエスト、ルートチャンク、共有ピア依存関係を計測してください。

## 本番実装のリファレンス {#production-reference}

Omnitron Console（`apps/omnitron/webapp/`）は、これら 3 つのパッケージのみで構成されています。約 20 ページ、マルチバックエンド、完全な RBAC、リアルタイムサブスクリプション、DevTools を備えています — ルートマップについては [Console](../omnitron/console.md) をご覧ください。

## 次のステップ {#read-on}

- [Prism](./prism/index.md) — デザインシステムの詳細
- [netron-browser](./netron/browser.md) — トランスポートクライアント
- [netron-react](./netron/react.md) — React フック
