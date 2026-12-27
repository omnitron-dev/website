---
sidebar_position: 1
id: "ja/frontend/netron/index"
slug: "/ja/docs/frontend/netron"
title: "概要"
description: "ブラウザ側Netron RPC — netron-browser + netron-react。"
locale: "ja"
canonicalId: "frontend/netron/index"
canonicalSha256: "579c6809dbf9b4da"
---

# ブラウザにおけるNetron {#netron-in-the-browser}

> **サーバー側のNetronについて：** サーバーはTitan自体の中の `@omnitron-dev/titan/netron` に組み込まれており、4つのトランスポート（HTTP / WebSocket / TCP / Unix）すべてを含んでいます。サーバー用に別のパッケージをインストールする必要はありません。このセクションでは**ブラウザ側**のクライアントのみを扱います。

ブラウザ側のNetron RPCは、2つのパッケージで構成されています：

| パッケージ | 役割 | フレームワーク |
| ------- | ---- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | トランスポート層 — HTTP、WebSocket、ミドルウェア、認証、マルチバックエンド | **フレームワーク非依存** — バニラJS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers、Electron |
| [`@omnitron-dev/netron-react`](./react.md) | React固有のフック、プロバイダー、キャッシュ、DevTools | **React専用** |

Reactアプリの場合は両方をインストールします。React以外のアプリの場合は `netron-browser` のみをインストールしてください：

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## 両パッケージの関係 {#how-they-relate}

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

**`netron-browser` が基盤であり**、あらゆるJavaScript環境で動作します。**`netron-react` はオプションのレイヤー**であり、キャッシュ、Suspense、プロバイダー、DevTools、マルチバックエンドフックといったReactとの連携機能を追加します。Vue / Svelte / Solid / Angular / Litアプリの場合は、各フレームワークのリアクティビティプリミティブで `netron-browser` の呼び出しを直接ラップしてください。

## 詳細リファレンス {#deep-dives}

トピック別のリファレンスです：

- [トランスポート](./transports.md) — HTTPまたはWebSocketエンドポイントの選択、Reactでの選択方法、および再接続の挙動
- [ミドルウェア](./middleware.md) — 3段階パイプライン、組み込みミドルウェア、カスタムミドルウェア
- [キャッシュ](./caching.md) — LRUキャッシュ、stale-while-revalidate、タグベースの無効化
- [認証マネージャー](./auth.md) — トークンローテーション、タブ間同期、非アクティブタイムアウト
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
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'events.',  backend: 'streams' },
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

- [Prism / Netron統合](../prism/index.md#netron-integration--omnitron-devprismnetron) — Prism経由の再エクスポートヘルパー
- [Titan / Netron](../../titan/netron.md) — サーバー側
- [アーキテクチャ](../../titan/concepts/architecture.md) — フルスタック全体像
