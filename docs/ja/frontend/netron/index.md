---
sidebar_position: 1
id: "ja/frontend/netron/index"
slug: "/ja/docs/frontend/netron"
title: "概要"
description: "ブラウザー側の Netron RPC — netron-browser + netron-react。"
locale: "ja"
canonicalId: "frontend/netron/index"
canonicalSha256: "c10bfa3163c828e5"
---

# ブラウザーでの Netron {#netron-in-the-browser}

> **サーバー側の Netron に関する注意:** サーバーは Titan 自体の `@omnitron-dev/titan/netron` 内にあり、4 つのトランスポート（HTTP / WebSocket / TCP / Unix）すべてが含まれています。サーバー用に別のパッケージをインストールする必要はありません。このセクションでは、**ブラウザー側**のクライアントのみを扱います。

Netron RPC のブラウザー側は、次の 2 つのパッケージでカバーされます。

| パッケージ | 役割 | フレームワーク |
| ---------- | ---- | -------------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | トランスポート層 — HTTP、WebSocket、ミドルウェア、認証、マルチバックエンド | **フレームワーク非依存** — バニラ JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers、Electron |
| [`@omnitron-dev/netron-react`](./react.md) | React 専用のフック、プロバイダー、キャッシュ、devtools | **React 専用** |

React アプリの場合は両方をインストールします。React 以外のアプリの場合は、`netron-browser` のみをインストールしてください。

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## パッケージ間の関係 {#how-they-relate}

```mermaid
flowchart LR
  App[Your component]
  Hook[netron-react hook<br/>useQuery / useService]
  Cache[QueryCache]
  Client[netron-browser<br/>NetronClient]
  MW[Middleware pipeline]
  Wire[(HTTP / WS)]
  Server[Titan @Service / @Public]

  App --> Hook --> Cache --> Client --> MW --> Wire --> Server
```

**`netron-browser` は基盤となるパッケージ**であり、あらゆる JavaScript 環境で動作します。**`netron-react` はオプションのレイヤー**で、キャッシュ、Suspense、プロバイダー、devtools、マルチバックエンドフックといった React 向けの連携機能を追加します。Vue / Svelte / Solid / Angular / Lit アプリの場合は、`netron-browser` の呼び出しを各フレームワークのリアクティビティプリミティブで直接ラップしてください。

## 詳細リファレンス {#deep-dives}

トピック別のリファレンスです。

- [トランスポート](./transports.md) — HTTP または WebSocket エンドポイントの選択、React での選択方法、再接続の動作
- [ミドルウェア](./middleware.md) — 3 段階パイプライン、組み込みミドルウェア、カスタムミドルウェア
- [キャッシュ](./caching.md) — LRU キャッシュ、stale-while-revalidate、タグによる無効化
- [認証マネージャー](./auth.md) — トークンローテーション、タブ間同期、無操作タイムアウト
- [マルチバックエンド](./multi-backend.md) — `MultiBackendProvider`、ルーティング、バックエンドごとのフック
- [エラーハンドリング](./errors.md) — 型付きエラー、リトライ分類、サーキットブレーカー
- [テスト](./testing.md) — TestNetronProvider、統合パターン
- [SSR](./ssr.md) — デハイドレーション / ハイドレーション

## クイックスタート — 単一バックエンド {#quick-start--single-backend}

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
}

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
});

function App() {
  return (
    <NetronProvider client={client}>
      <UserCard userId="u_42" />
    </NetronProvider>
  );
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading } = users.getUser.useQuery([userId]);
  return isLoading ? <Skeleton /> : <div>{data.email}</div>;
}
```

## クイックスタート — マルチバックエンド {#quick-start--multi-backend}

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth',    transport: 'http' },
    media:   { path: '/media',   transport: 'http' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  routing: {
    patterns: [
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'events',  backend: 'streams' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

## 関連項目 {#see-also}

- [Prism / Netron 統合](../prism/index.md#netron-integration--omnitron-devprismnetron) — Prism 経由の再エクスポートヘルパー
- [Titan / Netron](../../titan/netron.md) — サーバー側
- [アーキテクチャ](../../titan/concepts/architecture.md) — スタック全体の構成
