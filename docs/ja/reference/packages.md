---
sidebar_position: 1
id: "ja/reference/packages"
slug: "/ja/docs/reference/packages"
title: "パッケージインデックス"
description: "モノレポから公開されているすべてのパッケージを役割別にまとめています。"
locale: "ja"
canonicalId: "reference/packages"
canonicalSha256: "22718acbe47e3425"
---

# パッケージインデックス {#package-index}

これらのパッケージは[プライベート Omnitron レジストリ](../getting-started/package-registry.md)から提供されています。インストールコマンドを実行する前に、プロジェクトを設定し、読み取りアクセス権があることを確認してください。

構築しているシステムのパートに応じてパッケージを選択してください。インデックス時点のコミットにおけるパブリックエントリーポイントとシンボル宣言は [API インデックス](./api-index.mdx) に記載されています。ソース SDK や複数バージョンが混在するアプリケーションについては、[互換性ガイド](./compatibility.md)および[構成境界](../foundations/composition.md)を確認してください。

## サーバーサイド / バックエンド {#server-side--backend}

### コアフレームワーク {#core-framework}

| パッケージ | 概要 | 必須 |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | バックエンドフレームワーク — DI、モジュール、ライフサイクル、**全 4 種類のトランスポート（HTTP/WS/TCP/Unix）を内蔵したサーバーサイド Netron**、バリデーション、エラー処理 | ✓ |

`@omnitron-dev/titan` は**自己完結型**です。すべてのトランスポートを含むサーバーサイド Netron は、サブパスエクスポート（`@omnitron-dev/titan/netron`、`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`）として同梱されています。サーバー側に追加のパッケージは不要です。

### バックエンドモジュール（オプトイン） {#backend-modules-opt-in}

同じワークスペースリリースから個別にインストール可能なパッケージです。選択したバックエンドに応じて、宣言されているピアー依存関係およびオプショナルドライバーをインストールしてください。パッケージ境界から独立したバージョン互換性を推測しないでください。

| パッケージ | 用途 |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT/JWKS 認証（HS256 / RS256 / ES256）、shared-session および session-authority プリセット、Cookie / Bearer トークントランスポート、オーナーリカバリ |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU キャッシュおよび呼び出し側が提供可能なオプションの L2 アダプター |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + マイグレーション + RLS プラグイン |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Redis ベースのサービスディスカバリー + ハートビート |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | 履歴機能付きインプロセスイベントバス |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | ヘルスチェック + レディネスプローブ（Kubernetes 準拠形式） |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | 分散 Redis ロック（Lua スクリプト、UUID 所有権管理） |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan ホスト型ドキュメントサービス、アクセスフィルタリング、ライブ編集、MCP アダプター |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP サービス、テンプレート、オプションの永続化 SQL アウトボックスワーカー |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | ネイティブのカウンター / ゲージ / ヒストグラムおよび時系列ストレージ（オプションのテキストエクスポート対応） |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | マルチチャネル配信 + DLQ + rotif メッセージング |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | プロセスマネージャー / ワーカープール / オートスケーリング |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | トークンバケット / スライディングウィンドウ / 固定ウィンドウ |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis クライアント（クラスター、Sentinel、名前付きインスタンス） |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | ローカルおよび S3 オブジェクトアダプター |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | 永続化対応の Cron / インターバル / タイムアウトスケジューラー |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | ストアアンドフォワード型テレメトリ（WAL バックエンド） |

## ブラウザーサイド / フロントエンド {#browser-side--frontend}

| パッケージ | フレームワーク | 必要となるケース |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **フレームワーク非依存** — Vanilla JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers | Titan バックエンドを呼び出すブラウザークライアントを構築する場合 |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **React 専用** — netron-browser の上に構築されるオプションレイヤー | フロントエンドで React を使用する場合 |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **React 専用** — MUI v9 デザインシステム | フロントエンドで React を使用し、ビルド済みコンポーネントを利用したい場合 |

**利用マトリックス:**

| フロントエンドスタック | インストール対象 |
| -------------- | ------- |
| Vanilla JS / TypeScript | `netron-browser` のみ |
| Vue 3 | `netron-browser` のみ（`reactive`/`ref` でラップ） |
| Svelte | `netron-browser` のみ（stores でラップ） |
| Solid | `netron-browser` のみ（signals でラップ） |
| Angular | `netron-browser` のみ（services / RxJS でラップ） |
| Lit | `netron-browser` のみ |
| React 19 (Prism) | `netron-browser` + `netron-react`（+ オプションで `prism`） |
| Web Worker | `netron-browser` のみ |

## ドキュメントと公開 (Lumen) {#documentation-and-publishing-lumen}

| パッケージ | 役割 |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | 静的ドキュメントコンパイラ、コーパスグラフ、検証ゲート、Pagefind 検索、CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Markdown/PDX パーサー、型付き AST、HTML/Markdown/Typst 変換、シンタックスハイライト、図表、MCP コントラクト |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | ドキュメントレイアウト、多言語対応検索ダイアログ、選択的アイランドハイドレーションランタイム |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Docusaurus コンテンツ移行およびルート / アンカーコントラクト比較 |

## スーパーバイザー（オプトイン） {#supervisor-opt-in}

| パッケージ | 概要 |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | アプリケーションスーパーバイザー + CLI + Web コンソール + MCP サーバー（オプション）。[Titan vs Omnitron](../foundations/titan-vs-omnitron.md) を参照してください。 |

## 共有ユーティリティ（フレームワーク非依存） {#shared-utilities-framework-agnostic}

単機能に絞ったパッケージ群です。上記のすべてのパッケージから内部的に使用されており、Omnitron 以外のプロジェクトでも再利用できます。

| パッケージ | 用途 |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | 依存関係ゼロのロール管理、権限カタログ、コンパイル済みチェック |
| [`@omnitron-dev/common`](../utilities/common.md) | 型述語、Promise ヘルパー、オブジェクト操作ツール、データ構造 |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | 衝突耐性のある URL セーフな一意 ID |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | 並列 / 直列 / reduce に対応した非同期イベントエミッター |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | ネイティブ JS 型（Date、Map、Set、BigInt、Error）に対応した拡張可能 MessagePack |
| [`@omnitron-dev/kb`](../utilities/kb.md) | ナレッジベースフレームワーク（`omnitron kb mcp` のバックエンド） |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | クロスランタイムテストユーティリティ（Node + Bun + Deno） |

### 共有内部パッケージ {#shared-internals}

これら以外にも 2 つのパッケージが存在し公開されていますが、どちらも直接インストールする必要はありません。`titan` と `netron-browser` の両方がこれらに依存しており、まさにそのために存在しています — 以前は通信の両端でコピーが乖離しがちだったものを、単一の定義にまとめたものです。

| パッケージ | 用途 |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | ワイヤパケット、サービス定義、識別子、共有エラー階層（依存関係ゼロ） |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | 環境中立の HTTP プリミティブ — キャッシュマネージャー、リトライマネージャー、クエリビルダー、構成可能なリクエストプロキシ |

これらのバージョンは利用側のパッケージに追従します。ピン留めすべきなのはこれらではなく、利用側のパッケージです。

これらのパッケージについては[プロトコルと HTTP プリミティブ](./protocol.md)を、宣言されているすべてのエントリーポイントについては [API インデックス](./api-index.mdx)を参照してください。

## ライセンス {#license}

すべてのパッケージで MIT ライセンスが適用されています。

## インストールマトリックス {#install-matrices}

### バックエンドサービスのみ {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### バックエンド + ブラウザークライアント（任意のフレームワーク） {#backend--browser-client-any-framework}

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

- [インストール](../getting-started/installation.md) — 詳細なインストール手順 + サブパスインポート
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — Omnitron なしで動作する構成
- [アーキテクチャ](../foundations/architecture.md) — 各レイヤーの構成方法
- [比較](../comparison.md) — 代替スタックとの比較
