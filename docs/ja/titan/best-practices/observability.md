---
sidebar_position: 3
id: "ja/titan/best-practices/observability"
slug: "/ja/docs/titan/best-practices/observability"
title: "オブザーバビリティ"
description: "ログ、メトリクス、トレース — 3つの柱とそれぞれの使い方を解説します。"
locale: "ja"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "95dce026dfa349d4"
---

# オブザーバビリティ {#observability}

3つの柱と、それぞれの目的は次のとおりです。

| 柱 | 答える問い | イベントあたりのコスト |
| ------- | -------------------------------------------------------- | -------------- |
| ログ | 「何が起きたのか？」 — 1つのイベントに関する正確なコンテキスト | 最高 |
| メトリクス | 「どのくらい、どの程度の頻度か？」 — 多数のイベントの集計値 | 最低 |
| トレース | 「処理はどのように流れたか？」 — イベント間の関係性 | 中 |

それぞれの柱は、他の2つでは答えられない問いに答えます。3つすべてが必要です。

## ログ {#logs}

将来調査が必要になる可能性のあるすべてのイベントのために記録します。構造化され、コンテキストを含み、適切なログレベルを設定してください。

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

やってはいけないこと：

- サンプリングなしでタイトなループ内にログを出力する。
- シークレット情報をログに出力する（`RedactionProcessor` を使用してください）。
- サイズの上限を設けずにオブジェクトをログに出力する（数メガバイトもの長大なログになってしまいます）。

→ [ロギング](../logging/overview.md)を参照してください。

## メトリクス {#metrics}

グラフ化、アラート設定、または集計クエリの対象としたいあらゆる定量データのために使用します。

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

メトリクスの3つのタイプ：

- **Counter** — 単調増加する値。イベントの総数に使用します。
- **Gauge** — ある時点における値。現在のサイズや現在の接続数に使用します。
- **Histogram** — 値の分布。レイテンシやサイズに使用します。

カーディナリティが重要です。ラベル値のユニークな組み合わせごとに、別々の時系列（タイムシリーズ）が作成されます。`tier=basic|pro|enterprise` は問題ありません（3系列）が、`userId=…` は不適切です（数百万系列になってしまいます）。

→ [titan-metrics](../modules/metrics)を参照してください。

## トレース {#traces}

どのサービスへのどの呼び出しが遅延や障害の原因になったかを特定するために使用します。リクエストごとに1つのトレースを割り当て、サブ操作にはスパンを作成します。

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

すべての関数呼び出しにスパンを作成しないでください。スパンを作成すべき対象は次のとおりです：

- インバウンドの RPC / HTTP 呼び出し（イングレスミドルウェアで `extractTraceparent(req.headers)` + `withTrace` を組み込んでください — Netron は `v0.4.46` では `traceparent` を自動抽出しません）。
- アウトバウンドの HTTP / DB / RPC 呼び出し（`formatTraceparent(currentTrace())` を明示的に注入してください）。
- 失敗する可能性のある長時間の処理単位。

→ [トレーシング](../tracing.md)を参照してください。

## 計装すべき項目 {#what-to-instrument}

標準的なサービスでは次のシグナルを公開します：

| シグナル | タイプ | 目的 |
| ---------------------------------------------- | --------- | ---------------------------------- |
| `rpc_requests_total{method,status}` | Counter | スループット、エラー率 |
| `rpc_request_duration_seconds{method}` | Histogram | レイテンシ分布 |
| `db.query.duration_ms{table}` | Histogram | データベースのテールレイテンシ |
| `outbound.duration_ms{provider}` | Histogram | サードパーティのパフォーマンス |
| `cache.hit_rate{cache}` | Gauge | キャッシュの有効性 |
| `app.active_connections{transport}` | Gauge | リソース使用率 |
| `lifecycle.boot_ms` | Histogram | 起動 SLA |

`rpc_requests_total` と `rpc_request_duration_seconds` のペアは `titan-metrics` によって自動的に出力されます（注意：Prometheus の慣例に従い、所要時間の単位は**秒**です）。残りはサービスごとに組み込むシグナルの名前例です。カスタムメトリクスはドメイン固有の定量データに使用します。

## アラートポリシー {#alerting-policy}

アラートを設定すべき対象：

- **エラー率** — `rpc_requests_total{status=error}` を `rpc_requests_total` で割った値がしきい値を超えた場合。
- **レイテンシ** — `rpc_request_duration_seconds` の p99 が SLO を超えた場合。
- **リソース枯渇** — コネクションプールが満杯、キューの滞留数が過多になった場合。
- **ヘルスチェック** — Readiness が `unhealthy` に切り替わった場合。

アラートを設定してはいけない対象：

- 個別のログ行（ログはアラートではなく調査に使用します）。
- エラーではないカウンターの変化率（info レベルの変化で担当者を呼び出す必要はありません）。
- 表面的なばらつき（5% 程度のレイテンシ増加は通常のノイズです）。

## 相関付け {#correlation}

3つの柱は、共通の識別子を介して相互に関連付けられます：

- **`traceId`** — 1つのトレース内のすべてのログ行およびすべてのスパンで共通の値です。
- **`service` / `method`** — メトリクスではラベル、ログではフィールドとして付与します。
- **`userId` / `requestId`** — ログのフィールドおよびスパンの属性として付与します。

実運用では次のように活用します。ダッシュボード（メトリクス）で遅延しているリクエストを見つけたら、その `traceId` を確認し、トレース（スパン）を取得してどこに時間がかかっているかを特定し、さらに `traceId` でログを検索して各スパンで何が起きたかを確認します。

## アンチパターン {#anti-patterns}

- **1つの柱だけに頼る。** ログだけでは集計できず、メトリクスだけでは原因を調査できず、トレースだけでは定量化できません。3つすべてを使用してください。
- **ログをメトリクスとして使う。** `grep error /var/log/app.log` で件数を数えるのは低速で壊れやすく、欠損も生じます。カウンターを出力し、そのカウンターに対してアラートを設定してください。
- **メトリクスをログとして使う。** `userId` ラベルを持つメトリクスは高カーディナリティな時系列となり、メトリクスバックエンドをパンクさせます。ユーザー単位のデータにはログを使用してください。
- **サンプリングなしでトレーシングする。** すべてのスパンがコレクターに送信されると、無視できないコストが発生します。規模が大きい場合はサンプリングを行ってください（リレーがこれを処理します）。
