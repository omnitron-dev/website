---
sidebar_position: 3
id: "ja/foundations/monorepo"
slug: "/ja/docs/foundations/monorepo"
title: "モノレポ構成"
description: "Omnitronソースリポジトリにおけるスーパーバイザー、公開パッケージ、ビルドタスク、テストの配置を確認します。"
locale: "ja"
canonicalId: "foundations/monorepo"
canonicalSha256: "465ea11dada4d0c3"
---

# モノレポ構成 {#monorepo-layout}

Omnitronのソースツリーは <https://github.com/omnitron-dev/omni> にあります。

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — スーパーバイザー、CLI、コントロールプレーン
    - `webapp/` — 独立したワークスペースとして登録されているコンソール
- `packages/`
  - `titan/` — アプリケーションライフサイクル、依存性注入、Netronコア
  - `titan-auth/` — 認証
  - `titan-cache/` — キャッシュ
  - `titan-database/` — Kysely統合およびマイグレーション
  - `titan-discovery/` — サービスディスカバリ
  - `titan-events/` — イベントバス
  - `titan-health/` — ヘルスインジケーター
  - `titan-lock/` — 分散ロック
  - `titan-lumen/` — 認可済みドキュメントサービスおよび永続的オーサリング
  - `titan-mailer/` — メール配信
  - `titan-metrics/` — メトリクスの収集および永続化
  - `titan-notifications/` — 通知チャネル
  - `titan-pm/` — プロセス管理
  - `titan-ratelimit/` — レート制限
  - `titan-redis/` — Redis統合
  - `titan-scheduler/` — スケジュール済みタスク
  - `titan-storage/` — ストレージコントラクトおよびアダプター
  - `titan-telemetry-relay/` — 永続的テレメトリ配信
  - `prism/` — 共有Reactコンポーネントおよびデザインシステム
  - `lumen/` — ドキュメントビルド、CLI、静的サイト生成
  - `lumen-ast/` — ドキュメントコンパイラおよびHTML・Markdown・Typst出力
  - `lumen-ui/` — ドキュメントナビゲーションおよびインタラクティブコンポーネント
  - `lumen-migrate/` — ドキュメント移行ツール
  - `netron-browser/` — ブラウザRPCクライアント
  - `netron-http-core/` — 共有HTTPトランスポートコントラクト
  - `netron-protocol/` — 共有ワイヤープロトコル
  - `netron-react/` — React RPC統合
  - `access/` — 共有アクセス制御プリミティブ
  - `common/` — 共有ユーティリティ
  - `cuid/` — 一意識別子
  - `eventemitter/` — 同期および非同期イベント
  - `msgpack/` — MessagePackシリアライゼーション
  - `testing/` — テストヘルパーおよびランタイムアダプター
  - `kb/` — ナレッジベースツール
- `.xec/` — リポジトリおよびリリースコマンド
- `pnpm-workspace.yaml` — ワークスペースおよび依存関係ポリシー
- `turbo.json` — タスクグラフおよびキャッシュ設定
- `package.json` — リポジトリのエントリポイント
:::

## ワークスペースの境界 {#workspace-boundaries}

`pnpm-workspace.yaml` は3つのワークスペースglobを宣言しています：

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
```

Webコンソールは `omnitron` アプリケーションのツリー内に配置されていますが、独立したワークスペースであるため明示的に登録されています。

## ビルドのオーケストレーション {#build-orchestration}

Xecがリポジトリの品質検証およびリリースをオーケストレーションし、Turboが `turbo.json` で宣言されたパッケージのタスクグラフとビルドキャッシュを提供します。パッケージスクリプトも、焦点を絞った開発のために引き続き利用できます：

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## パッケージの独立性 {#package-independence}

`packages/` 内の各パッケージは独立して配布されます。利用者は必要なものだけを取り込むことができ、`@omnitron-dev/titan` が `@omnitron-dev/prism` をインポートすることも、その逆もありません。

Titanモジュールは独自の依存関係とピア要件を宣言しています。アプリケーションに必要な統合のみを選択してください。たとえば、`titan-cache` は `titan-database` を必要としません。正確なコントラクトについては、各パッケージのマニフェストを参照してください。
