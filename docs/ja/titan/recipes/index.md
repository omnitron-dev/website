---
sidebar_position: 1
id: "ja/titan/recipes/index"
slug: "/ja/docs/titan/recipes"
title: "レシピ"
description: "一般的なバックエンド向けのエンドツーエンドのマルチモジュール構成例。"
locale: "ja"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# レシピ {#recipes}

モジュール別のページでは、各モジュールの機能を説明しています。このセクションでは、それらがどのように**組み合わされるか** — 一般的なバックエンド構成に対応した実践的なスタックを、完全な `forRoot` 設定とモジュール間の連携配線とともに紹介します。

各レシピは上から下へ読み進める構成になっています。ワークロードに合うものを選び、`AppModule` をコピーして環境変数の値を置き換えれば、そのままリリースできます。

## レシピ一覧 {#recipes-1}

| レシピ | ユースケース |
| --- | --- |
| [API サービススタック](./api-service.md) | 公開 HTTP / WS API：認証、データベース、キャッシュ、レート制限、ヘルスチェック、メトリクス |
| [ワーカーフリート](./worker-fleet.md) | Pod 間でのバックグラウンドジョブ：プロセスマネージャー、分散ロック、スケジューラー、メトリクス |
| [オブザーバビリティスタック](./observability-stack.md) | リレー経由で送信されるログ / メトリクス / トレース / ヘルスチェック |
| [通知パイプライン](./notifications-pipeline.md) | プロデューサー → キュー → ワーカー → チャネル、レート制限および通知設定付き |
| [マルチテナント SaaS](./multi-tenant-saas.md) | RLS 分離データベース、コンテキスト依存性注入、テナントスコープのレート制限 |

## レシピの読み方 {#how-to-read-a-recipe}

すべてのレシピは同じ構成になっています。

1. **構成（Shape）** — どのような種類のバックエンドか、どのような場合に採用すべきか。
2. **アーキテクチャ図** — 関与するモジュールとデータの受け渡し方法。
3. **`AppModule`** — 必要なすべての `forRoot` を備えた標準的なルートモジュール。
4. **モジュール間配線の注意点** — 見落としがちなポイント：モジュール A のどのトークンがモジュール B に消費されるか、どの順序が重要か、どの設定値を一致させる必要があるか。
5. **本番環境チェックリスト** — リリース前に確認すべき事項。

## モジュール依存関係マップ {#module-dependency-map}

```mermaid
flowchart LR
  subgraph Foundation
    Redis[titan-redis]
    Logger[LoggerModule built-in]
    Config[ConfigModule built-in]
  end

  subgraph Storage
    DB[titan-database]
    Cache[titan-cache]
  end

  subgraph Coordination
    Lock[titan-lock]
    Discovery[titan-discovery]
    Scheduler[titan-scheduler]
  end

  subgraph Edge
    Auth[titan-auth]
    RateLimit[titan-ratelimit]
  end

  subgraph Workflows
    Events[titan-events]
    Notify[titan-notifications]
    PM[titan-pm]
  end

  subgraph Observability
    Health[titan-health]
    Metrics[titan-metrics]
    Relay[titan-telemetry-relay]
  end

  Cache -.L2.-> Redis
  Lock --> Redis
  Discovery --> Redis
  RateLimit -.optional.-> Redis
  Notify --> Redis
  Notify --> Events
  Scheduler -.distributed.-> Lock
  Health -.indicator.-> DB
  Health -.indicator.-> Redis
  Metrics -.ships via.-> Relay
```

このマップを使ってスタックを計画してください。ワークロード（API / ワーカー / 通知）を起点として、依存関係をたどることができます。
