---
sidebar_position: 3
id: "ja/foundations/monorepo"
slug: "/ja/docs/foundations/monorepo"
title: "モノレポ構成"
description: "Omnitron ソースリポジトリ内のスーパーバイザー、公開パッケージ、ビルドタスク、およびテストの場所を確認します。"
locale: "ja"
canonicalId: "foundations/monorepo"
canonicalSha256: "cc18448e529d02ce"
---

# モノレポ構成 {#monorepo-layout}

<https://github.com/omnitron-dev/omni> にある Omnitron のソースツリーです。

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — スーパーバイザー、CLI、コントロールプレーン
    - `webapp/` — Console（独自のワークスペースとして登録）
- `packages/`
  - `titan/` — アプリケーションライフサイクル、依存性注入、Netron コア
  - `titan-auth/` — 認証
  - `titan-cache/` — キャッシュ
  - `titan-database/` — Kysely 統合およびマイグレーション
  - `titan-discovery/` — サービスディスカバリー
  - `titan-events/` — イベントバス
  - `titan-health/` — ヘルスインジケーター
  - `titan-lock/` — 分散ロック
  - `titan-lumen/` — 認可されたドキュメントサービスおよび耐久性のあるオーサリング
  - `titan-mailer/` — メール配信
  - `titan-metrics/` — メトリクス収集および永続化
  - `titan-notifications/` — 通知チャネル
  - `titan-pm/` — プロセス管理
  - `titan-ratelimit/` — レート制限
  - `titan-redis/` — Redis 統合
  - `titan-scheduler/` — スケジュールタスク
  - `titan-storage/` — ストレージコントラクトおよびアダプター
  - `titan-telemetry-relay/` — 耐久性のあるテレメトリ配信
  - `prism/` — 共有 React コンポーネントおよびデザインシステム
  - `lumen/` — ドキュメントビルド、CLI、静的サイト生成
  - `lumen-ast/` — ドキュメントコンパイラおよび HTML、Markdown、Typst 出力
  - `lumen-ui/` — ドキュメントナビゲーションおよびインタラクティブコンポーネント
  - `lumen-migrate/` — ドキュメント移行ツール
  - `netron-browser/` — ブラウザ RPC クライアント
  - `netron-http-core/` — 共有 HTTP トランスポートコントラクト
  - `netron-protocol/` — 共有ワイヤープロトコル
  - `netron-react/` — React RPC 統合
  - `access/` — 共有アクセス制御プリミティブ
  - `common/` — 共有ユーティリティ
  - `cuid/` — 一意識別子
  - `eventemitter/` — 同期および非同期イベント
  - `msgpack/` — MessagePack シリアライズ
  - `testing/` — テストヘルパーおよびランタイムアダプター
  - `kb/` — ナレッジベースツール
- `tools/` — リポジトリ内部ツール（`tools/lint` など）
- `.xec/` — リポジトリおよびリリースコマンド
- `pnpm-workspace.yaml` — ワークスペースおよび依存関係ポリシー
- `turbo.json` — タスクグラフおよびキャッシュ設定
- `package.json` — リポジトリのエントリポイント
:::

## ワークスペースの境界 {#workspace-boundaries}

`pnpm-workspace.yaml` では4つのワークスペース glob を宣言しています。

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
  - tools/*
```

Web コンソールは `omnitron` アプリのツリー内に配置されていますが、独自のワークスペースであるため明示的に登録されています。

## ビルドのオーケストレーション {#build-orchestration}

Xec はリポジトリの適格性検証とリリースをオーケストレーションします。Turbo は `turbo.json` で宣言されたパッケージタスクグラフとビルドキャッシュを提供します。個別開発向けに、パッケージスクリプトも引き続き利用可能です。

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## パッケージの独立性 {#package-independence}

`packages/` 内のすべてのパッケージは独立して出荷されます。利用者は必要なものだけを取り込むことができ、`@omnitron-dev/titan` 内のコードが `@omnitron-dev/prism` をインポートすることも、その逆もありません。

Titan モジュールは独自の依存関係とピア要件を宣言します。アプリケーションに必要な統合を選択してください。たとえば、`titan-cache` は `titan-database` を必要としません。正確なコントラクトについては、各パッケージのマニフェストを参照してください。
