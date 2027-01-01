---
sidebar_position: 1
id: "ja/reference/packages"
slug: "/ja/docs/reference/packages"
title: "パッケージインデックス"
description: "モノレポから公開されている全パッケージの役割別一覧です。"
locale: "ja"
canonicalId: "reference/packages"
canonicalSha256: "250b2f53b434bb82"
---

# パッケージインデックス {#package-index}

これらのパッケージは [Omnitron プライベートレジストリ](../getting-started/package-registry.md) から提供されています。インストールコマンドを実行する前に、プロジェクトを設定し、読み取りアクセス権を確認してください。

構築するシステムの領域に応じてパッケージを選択してください。[API インデックス](./api-index.mdx) には、インデックス対象のコミット時点における公開エントリーポイントとシンボル宣言が記載されています。ソース SDK や複数バージョンが混在するアプリケーションについては、[互換性ガイド](./compatibility.md) および[構成境界](../foundations/composition.md)をご確認ください。

## サーバーサイド / バックエンド {#server-side--backend}

### コアフレームワーク {#core-framework}

| パッケージ | 概要 | 必須 |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | バックエンドフレームワーク — DI、モジュール、ライフサイクル、**4 種類のトランスポート（HTTP/WS/TCP/Unix）すべてを内蔵したサーバーサイド Netron**、バリデーション、エラー処理 | ✓ |

`@omnitron-dev/titan` は**単体で完結しています**。すべてのトランスポートを含むサーバーサイド Netron が、サブパスエクスポート（`@omnitron-dev/titan/netron`、`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`）として同梱されています。サーバー側に追加のパッケージは必要ありません。

### バックエンドモジュール（オプトイン） {#backend-modules-opt-in}

同一ワークスペースリリースから個別にインストール可能なパッケージです。選択したバックエンドに対して宣言されているピア依存関係およびオプションドライバーをインストールしてください。パッケージ境界から独立したバージョン互換性を推測しないでください。

| パッケージ | 用途 |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT/JWKS 認証（HS256 / RS256 / ES256）、shared-session・session-authority・`service-token` プリセット、Cookie/Bearer トークントランスポート、オーナーリカバリ |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU および呼び出し元が指定可能なオプションの L2 アダプター |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + マイグレーション + RLS プラグイン |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Redis ベースのサービスディスカバリ + ハートビート |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | 履歴機能付きインプロセスイベントバス |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | ヘルスプローブ + レディネスプローブ（Kubernetes 準拠形式） |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Redis 分散ロック（Lua スクリプト、UUID による所有権管理） |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan ホスト型ドキュメントサービス、アクセスフィルタリング、ライブ編集、MCP アダプター |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP サービス、テンプレート、およびオプションの永続 SQL アウトボックスワーカー |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | ネイティブのカウンター / ゲージ / ヒストグラムおよび時系列ストレージ（オプションでテキスト形式エクスポート対応） |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | マルチチャネル配信 + DLQ + rotif メッセージング |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | プロセスマネージャー / ワーカープール / オートスケーリング |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | トークンバケット / スライディングウィンドウ / 固定ウィンドウ |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis クライアント（クラスター、Sentinel、名前付きインスタンス） |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | ローカルおよび S3 オブジェクトアダプター |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | 永続化対応の Cron / インターバル / タイムアウト |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | ストアアンドフォワード型テレメトリ（WAL ベース） |

## ブラウザサイド / フロントエンド {#browser-side--frontend}

| パッケージ | フレームワーク | 必要なケース |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **フレームワーク非依存** — バニラ JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers | Titan バックエンドを呼び出すブラウザクライアントを構築する場合 |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **React 専用** — netron-browser の上に載るオプションレイヤー | フロントエンドで React を使用する場合 |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **React 専用** — MUI v9 デザインシステム | フロントエンドで React を使用し、構築済みコンポーネントを利用したい場合 |

**利用マトリクス：**

| フロントエンドスタック | インストール対象 |
| -------------- | ------- |
| Vanilla JS / TypeScript | `netron-browser` のみ |
| Vue 3 | `netron-browser` のみ（`reactive`/`ref` でラップ） |
| Svelte | `netron-browser` のみ（ストアでラップ） |
| Solid | `netron-browser` のみ（シグナルでラップ） |
| Angular | `netron-browser` のみ（サービス / RxJS でラップ） |
| Lit | `netron-browser` のみ |
| React 19 (Prism) | `netron-browser` + `netron-react`（+ オプションで `prism`） |
| Web Worker | `netron-browser` のみ |

## ドキュメントおよび公開（Lumen） {#documentation-and-publishing-lumen}

| パッケージ | 役割 |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | 静的ドキュメントコンパイラ、コーパスグラフ、検証ゲート、Pagefind 検索および CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Markdown/PDX パーサー、型付き AST、HTML/Markdown/Typst 変換、シンタックスハイライト、ダイアグラム、MCP コントラクト |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | ドキュメントレイアウト、ローカライズ済み検索ダイアログ、選択的アイランドハイドレーションランタイム |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Docusaurus コンテンツ移行およびルート／アンカーコントラクト比較 |

## スーパーバイザー（オプトイン） {#supervisor-opt-in}

| パッケージ | 概要 |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | アプリケーションスーパーバイザー + CLI + Web コンソール + MCP サーバー。オプションです。[Titan と Omnitron の比較](../foundations/titan-vs-omnitron.md)を参照してください。 |

## 共有ユーティリティ（フレームワーク非依存） {#shared-utilities-framework-agnostic}

単機能に特化したパッケージ群です。上記のすべてのパッケージから内部的に利用されており、Omnitron 以外のプロジェクトでも再利用できます。

| パッケージ | 用途 |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | 依存関係のないロール、権限カタログ、およびコンパイル済みチェック |
| [`@omnitron-dev/common`](../utilities/common.md) | 型述語、Promise ヘルパー、オブジェクトツール、データ構造 |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | 衝突耐性のある URL セーフな一意 ID |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | parallel/serial/reduce を備えた非同期イベントエミッター |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | ネイティブ JS 型（Date、Map、Set、BigInt、Error）に対応した拡張可能 MessagePack |
| [`@omnitron-dev/kb`](../utilities/kb.md) | ナレッジベースフレームワーク（`omnitron kb mcp` の基盤） |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | クロスランタイムテストユーティリティ（Node + Bun + Deno） |

### 共有内部パッケージ {#shared-internals}

公開されているパッケージはさらに 2 つ存在しますが、どちらも直接インストールする必要はありません。`titan` と `netron-browser` の両方がこれらに依存しており、まさにそれが目的です。以前は通信の両側で別々のコピーとして乖離しがちだった定義を、それぞれ単一の定義へと統合しています。

| パッケージ | 用途 |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | ワイヤーパケット、サービス定義、識別子、および共有エラー階層。依存関係なし |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | 環境非依存の HTTP プリミティブ — キャッシュマネージャー、リトライマネージャー、クエリビルダー、構成可能なリクエストプロキシ |

これらのバージョンは、利用側のパッケージに連動して更新されます。バージョンを固定する場合は、これらではなく利用側のパッケージを固定してください。

これらのパッケージについては [プロトコルと HTTP プリミティブ](./protocol.md) を、宣言されているすべてのエントリーポイントについては [API インデックス](./api-index.mdx) を参照してください。

## ライセンス {#license}

すべてのパッケージで MIT ライセンスを採用しています。

## インストールマトリクス {#install-matrices}

### バックエンドサービスのみ {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### バックエンド + ブラウザクライアント（任意のフレームワーク） {#backend--browser-client-any-framework}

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

### Omnitron スーパーバイズド構成のフルプラットフォーム {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## 関連項目 {#see-also}

- [インストール](../getting-started/installation.md) — 詳細なインストール手順とサブパスインポート
- [Titan と Omnitron の比較](../foundations/titan-vs-omnitron.md) — Omnitron なしで動作する範囲
- [アーキテクチャ](../foundations/architecture.md) — レイヤーの構成方法
- [他スタックとの比較](../comparison.md) — 代替スタックとの比較
