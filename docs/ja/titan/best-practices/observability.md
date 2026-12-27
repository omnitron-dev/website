---
sidebar_position: 3
id: "ja/titan/best-practices/observability"
slug: "/ja/docs/titan/best-practices/observability"
title: "オブザーバビリティ"
description: "ログ、メトリクス、トレース — 3つの柱とそれぞれの使い方を解説します。"
locale: "ja"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "3aaf409da85e542b"
---

# オブザーバビリティ {#observability}

3つの柱と、それぞれの役割は次のとおりです。

| 柱 | 明らかにすること | イベントあたりのコスト |
| ---------- | ------------------------------------------------------ | ---------------------- |
| ログ | 「何が起きたのか？」 — 1つのイベントの正確なコンテキスト | 最高 |
| メトリクス | 「どのくらい、どのくらいの頻度で？」 — 多数のイベントの集計 | 最低 |
| トレース | 「処理はどのように流れたのか？」 — イベント間の関係性 | 中程度 |

それぞれの柱は、他の柱では答えられない問いに答えます。これら3つすべてが必要です。

## ログ {#logs}

将来調査が必要になる可能性のあるすべてのイベントに対して記録します。構造化され、コンテキストを含み、適切なログレベルを設定してください。

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

避けるべきこと：

- サンプリングせずにタイトなループ内でログを出力する。
- シークレット情報をログに出力する（`RedactionProcessor` を使用してください）。
- サイズの上限を設けずにオブジェクトをログに出力する（数メガバイトもの長さになってしまいます）。

→ [ロギング](../logging/overview.md)を参照してください。

## メトリクス {#metrics}

グラフ化、アラート設定、または集計クエリの対象にしたいすべての定量値に対して使用します。

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

3種類のメトリクス：

- **Counter** — 単調増加する値です。イベントの総数を表します。
- **Gauge** — ある時点の値です。現在のサイズや現在の接続数などを表します。
- **Histogram** — 値の分布です。レイテンシやサイズなどを表します。

カーディナリティ（基数）は重要です。ラベル値の一意の組み合わせごとに、個別の時系列データが作成されます。`tier=basic|pro|enterprise` は問題ありません（3系列）が、`userId=…` は不適切です（数百万系列になってしまいます）。

→ [titan-metrics](../modules/metrics)を参照してください。

## トレース {#traces}

どのサービスへのどの呼び出しが遅延や障害の原因になったかを特定するために使用します。リクエストごとに1つのトレース、サブ操作ごとにスパンを作成します。

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

すべての関数呼び出しにスパンを作成しないでください。スパンを作成する対象は次のとおりです。

- インバウンド RPC 呼び出し（Netron が自動的に行います）。
- アウトバウンド HTTP / DB 呼び出し（開発者の責任で計装します）。
- 失敗する可能性のある時間のかかる処理単位。

→ [トレーシング](../tracing.md)を参照してください。

## 何を計装すべきか {#what-to-instrument}

標準的なサービスでは、次のシグナルを公開します。

| シグナル | 種別 | 目的 |
| ---------------------------------------------- | --------- | ---------------------------------- |
| `rpc_requests_total{method,status}` | Counter | スループット、エラー率 |
| `rpc_request_duration_seconds{method}` | Histogram | レイテンシ分布 |
| `db.query.duration_ms{table}` | Histogram | データベースのテールレイテンシ |
| `outbound.duration_ms{provider}` | Histogram | サードパーティのパフォーマンス |
| `cache.hit_rate{cache}` | Gauge | キャッシュの有効性 |
| `app.active_connections{transport}` | Gauge | リソース使用率 |
| `lifecycle.boot_ms` | Histogram | 起動 SLA |

`rpc_requests_total` / `rpc_request_duration_seconds` のペアは `titan-metrics` によって自動的に出力されます（注：Prometheus の慣例に従い、所要時間の単位は**秒**です）。残りはサービスごとに組み込むシグナルの例示的な名称です。カスタムメトリクスはドメイン固有の定量値に使用します。

## アラートポリシー {#alerting-policy}

アラートを設定すべき対象：

- **エラー率** — `rpc_requests_total{status=error}` を `rpc_requests_total` で割った値がしきい値を超えた場合。
- **レイテンシ** — `rpc_request_duration_seconds` の p99 が SLO を超えた場合。
- **リソース枯渇** — コネクションプールが満杯、キューの滞留数が高い場合。
- **ヘルス状態** — Readiness（準備完了状態）が `unhealthy` に切り替わった場合。

アラートを設定すべきでない対象：

- 個々のログ行（ログはアラートではなく調査のために使用してください）。
- エラーではないカウンターの増加率の変化（info レベルの変化で担当者を呼び出す必要はありません）。
- 実質的な影響のない偏差（5% のレイテンシ増加は通常のノイズの範囲内です）。

## 相関付け {#correlation}

3つの柱は、共通の識別子を介して相関付けられます。

- **`traceId`** — 1つのトレース内のすべてのログ行とすべてのスパンで共通です。
- **`service` / `method`** — メトリクスではラベル、ログではフィールドとして記録されます。
- **`userId` / `requestId`** — ログのフィールドおよびスパン属性として記録されます。

実際の運用では、ダッシュボード（メトリクス）で遅延しているリクエストに `traceId` が紐づいています。そのトレース（スパン）を取得してどこに時間がかかったかを確認し、さらに `traceId` でログを検索して各スパンで何が起きたかを確認します。

## アンチパターン {#anti-patterns}

- **1つの柱のみに頼る。** ログだけでは集計できません。メトリクスだけでは調査できません。トレースだけでは定量化できません。3つすべてを使用してください。
- **ログをメトリクスとして扱う。** `grep error /var/log/app.log` で件数を数える方法は低速で脆く、欠損も生じます。Counter を出力し、その Counter に対してアラートを設定してください。
- **メトリクスをログとして扱う。** `userId` ラベルを持つメトリクスは高カーディナリティの時系列データとなり、メトリクスのバックエンドを圧迫して破綻させます。ユーザーごとのデータにはログを使用してください。
- **サンプリングなしでトレーシングを行う。** すべてのスパンがコレクターに送信されると、現実的なコストがかかります。大規模環境ではサンプリングを行ってください（リレーがこれを処理します）。
