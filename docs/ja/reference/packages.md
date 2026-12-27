---
sidebar_position: 1
id: "ja/reference/packages"
slug: "/ja/docs/reference/packages"
title: "パッケージインデックス"
description: "モノレポから提供されるすべてのパッケージを役割別にまとめた一覧です。"
locale: "ja"
canonicalId: "reference/packages"
canonicalSha256: "eafa5abed6233a4a"
---

# パッケージインデックス {#package-index}

これらのパッケージは[プライベート Omnitron レジストリ](../getting-started/package-registry.md)から提供されます。インストールコマンドを実行する前に、プロジェクトを設定して読み取りアクセス権を確認してください。

構築するシステムの領域に応じてパッケージを選択してください。[API インデックス](./api-index.mdx)には、インデックス対象のコミットにおける公開エントリーポイントとシンボル宣言が一覧表示されています。ソース SDK または複数バージョンが混在するアプリケーションについては、[互換性ガイド](./compatibility.md)および[構成境界](../foundations/composition.md)を確認してください。

## サーバーサイド / バックエンド {#server-side--backend}

### コアフレームワーク {#core-framework}

| パッケージ | 概要 | 必須 |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | バックエンドフレームワーク — DI、モジュール、ライフサイクル、**4 種類のトランスポート（HTTP/WS/TCP/Unix）すべてを内蔵したサーバーサイド Netron**、バリデーション、エラー処理 | ✓ |

`@omnitron-dev/titan` は**自己完結型**です。すべてのトランスポートを含むサーバーサイド Netron は、サブパスエクスポート（`@omnitron-dev/titan/netron`、`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`）として内部に同梱されています。サーバー用に追加のパッケージは不要です。

### バックエンドモジュール（オプトイン） {#backend-modules-opt-in}

同じワークスペースリリースから個別にインストール可能なパッケージです。選択したバックエンドに対して宣言されたピア依存関係およびオプションのドライバーをインストールしてください。パッケージ境界から独立したバージョンの互換性を推測しないでください。

| パッケージ | 用途 |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT 認証（HS256 / RS256 / ES256、JWKS、トークンキャッシュ） |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU およびオプションの呼び出し元提供 L2 アダプター |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + マイグレーション + RLS プラグイン |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Redis ベースのサービスディスカバリ + ハートビート |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | 履歴機能付きインプロセスイベントバス |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | ヘルスチェック + レディネスプローブ（Kubernetes 形式） |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | 分散 Redis ロック（Lua スクリプト、UUID 所有権管理） |
| [`@omnitron-dev/titan-lumen`](../lumen/overview.md) | Titan ホスト型ドキュメントサービス、アクセスフィルタリング、ライブ編集および MCP アダプター |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP サービス、テンプレートおよびオプションの永続 SQL アウトボックスワーカー |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | ネイティブカウンター / ゲージ / ヒストグラムおよび時系列ストレージ、オプションのテキストエクスポート |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | マルチチャネル配信 + DLQ + rotif メッセージング |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | プロセスマネージャー / ワーカープール / オートスケーリング |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | トークンバケット / スライディングウィンドウ / 固定ウィンドウ |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis クライアント（クラスター、Sentinel、名前付きインスタンス） |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | ローカルおよび S3 オブジェクトアダプター |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | 永続化機能付き Cron / インターバル / タイムアウト |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | ストアアンドフォワード型テレメトリ（WAL ベース） |

## ブラウザーサイド / フロントエンド {#browser-side--frontend}

| パッケージ | フレームワーク | 必要となるケース |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **フレームワーク非依存** — バニラ JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers | Titan バックエンドを呼び出すブラウザー側クライアントを構築する場合 |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **React 専用** — netron-browser 上のオプションレイヤー | フロントエンドで React を使用する場合 |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **React 専用** — MUI v9 デザインシステム | フロントエンドで React を使用し、ビルド済みコンポーネントを利用したい場合 |

**利用マトリクス:**

| フロントエンドスタック | インストール対象 |
| -------------- | ------- |
| バニラ JS / TypeScript | `netron-browser` のみ |
| Vue 3 | `netron-browser` のみ（`reactive`/`ref` でラップ） |
| Svelte | `netron-browser` のみ（ストアでラップ） |
| Solid | `netron-browser` のみ（シグナルでラップ） |
| Angular | `netron-browser` のみ（サービス / RxJS でラップ） |
| Lit | `netron-browser` のみ |
| React 19 (Prism) | `netron-browser` + `netron-react`（+ オプションで `prism`） |
| Web Worker | `netron-browser` のみ |

## スーパーバイザー（オプトイン） {#supervisor-opt-in}

| パッケージ | 概要 |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | アプリケーションスーパーバイザー + CLI + Web コンソール + MCP サーバー。オプション。[Titan と Omnitron の違い](../foundations/titan-vs-omnitron.md)を参照してください。 |

## 共有ユーティリティ（フレームワーク非依存） {#shared-utilities-framework-agnostic}

特定の機能に特化したパッケージです。上記のすべてのパッケージで内部的に使用されており、Omnitron 以外のプロジェクトでも再利用できます。

| パッケージ | 用途 |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | 依存関係のないロール、権限カタログおよびコンパイル済みチェック |
| [`@omnitron-dev/common`](../utilities/common.md) | 型述語、Promise ヘルパー、オブジェクトツール、データ構造 |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | 衝突耐性のある URL セーフな一意 ID |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | 並列 / 直列 / reduce を備えた非同期イベントエミッター |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | ネイティブ JS 型（Date、Map、Set、BigInt、Error）に対応した拡張可能な MessagePack |
| [`@omnitron-dev/kb`](../utilities/kb.md) | ナレッジベースフレームワーク（`omnitron kb mcp` の基盤） |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | クロスランタイムテストユーティリティ（Node + Bun + Deno） |

### 共有内部パッケージ {#shared-internals}

さらに 2 つのパッケージが存在し公開されていますが、どちらも直接インストールする必要はありません。`titan` と `netron-browser` の両方がこれらに依存しており、まさにそれが目的です。以前は通信の両端でコピーが分かれて乖離しがちだった仕様を、それぞれ単一の定義として統合しています。

| パッケージ | 用途 |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | ワイヤーパケット、サービス定義、識別子および共有エラー階層。依存関係なし |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | 環境非依存の HTTP プリミティブ — キャッシュマネージャー、リトライマネージャー、クエリビルダー、構成可能なリクエストプロキシ |

これらのバージョンは依存元のパッケージに合わせて更新されます。ピン留めする場合は、これらではなく依存元のパッケージを指定してください。

これらのパッケージについては[プロトコルと HTTP プリミティブ](./protocol.md)を、宣言されているすべてのエントリーポイントについては[API インデックス](./api-index.mdx)を参照してください。

## ライセンス {#license}

すべてのパッケージで MIT ライセンスが採用されています。

## インストールマトリクス {#install-matrices}

### バックエンドサービスのみ {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### バックエンド + ブラウザー側クライアント（任意のフレームワーク） {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### バックエンド + React フロントエンド {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Omnitron 管理下のフルプラットフォーム {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## 関連項目 {#see-also}

- [インストール](../getting-started/installation.md) — 詳細なインストール手順とサブパスインポート
- [Titan と Omnitron の違い](../foundations/titan-vs-omnitron.md) — Omnitron なしで動作する範囲
- [アーキテクチャ](../foundations/architecture.md) — 各レイヤーの構成方法
- [比較](../comparison.md) — 代替スタックとの比較
