---
sidebar_position: 3
id: "ja/titan/best-practices/observability"
slug: "/ja/docs/titan/best-practices/observability"
title: "オブザーバビリティ"
description: "ログ、メトリクス、トレース — 3つの柱とそれぞれの使い方。"
locale: "ja"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "4383fb4b669e4644"
---

# オブザーバビリティ {#observability}

3つの柱と、それぞれの目的は次のとおりです。

| 柱 | 答える問い | イベントあたりのコスト |
| ------- | -------------------------------------------------------- | -------------- |
| ログ | 「何が起きたか？」 — 1つのイベントに関する正確なコンテキスト | 最高 |
| メトリクス | 「どのくらい、どの頻度で？」 — 多数のイベントの集計値 | 最低 |
| トレース | 「処理はどのように流れたか？」 — イベント間の関係性 | 中程度 |

それぞれの柱は、他の2つでは答えられない問いに答えます。3つすべてが必要です。

## ログ {#logs}

将来調査が必要になる可能性のあるすべてのイベントのためのものです。構造化され、コンテキストを含み、適切なログレベルで記録します。

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

避けるべきこと：

- サンプリングなしでタイトなループ内にログを出力する。
- 機密情報をログに出力する（`RedactionProcessor` を使用してください）。
- サイズ上限を設けずにオブジェクトをログに出力する — 数メガバイトの長さになってしまいます。

→ [ロギング](../logging/overview.md)を参照してください。

## メトリクス {#metrics}

グラフ化、アラート設定、または集計クエリの対象としたいすべての数値のためのものです。

```typescript
metrics.recordTyped('histogram', 'order_processing_ms', { tier: order.tier }, durationMs);
metrics.recordTyped('counter', 'order_created_total', { source: 'web' }, 1);
metrics.recordTyped('gauge', 'cache_size', {}, this.cache.size);
```

3種類のメトリクスタイプがあります。

- **Counter** — 単調増加する値。イベントの合計回数です。
- **Gauge** — 特定時点の値。現在のサイズや現在の接続数などです。
- **Histogram** — 値の分布。レイテンシやサイズなどです。

カーディナリティは重要です。ラベル値の一意の組み合わせごとに、個別の時系列データが作成されます。`tier=basic|pro|enterprise` であれば問題ありませんが（3系列）、`userId=…` は適切ではありません（数百万系列になります）。

→ [titan-metrics](../modules/metrics)を参照してください。

## トレース {#traces}

どのサービスへのどの呼び出しが遅延や障害の原因になったかを特定するためのものです。リクエストごとに1つのトレース、サブ操作ごとにスパンを作成します。

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

すべての関数呼び出しにスパンを作成しないでください。以下の対象にスパンを作成します。

- インバウンドの RPC / HTTP 呼び出し（Ingress ミドルウェアで `extractTraceparent(req.headers)` と `withTrace` を組み込んでください — Netron は `v0.4.48` では `traceparent` を自動抽出しません）。
- アウトバウンドの HTTP / DB / RPC 呼び出し（`formatTraceparent(currentTrace())` を明示的に注入してください）。
- 失敗する可能性がある長時間の処理単位。

→ [トレーシング](../tracing.md)を参照してください。

## 計装対象 {#what-to-instrument}

標準的なサービスでは、次のシグナルを公開します。

| シグナル | タイプ | 目的 |
| ---------------------------------------------- | --------- | ---------------------------------- |
| `rpc_requests_total{method,status}` | Counter | スループット、エラー率 |
| `rpc_request_duration_seconds{method}` | Histogram | レイテンシ分布 |
| `db.query.duration_ms{table}` | Histogram | データベースのテールレイテンシ |
| `outbound.duration_ms{provider}` | Histogram | サードパーティのパフォーマンス |
| `cache.hit_rate{cache}` | Gauge | キャッシュの有効性 |
| `app.active_connections{transport}` | Gauge | リソース使用状況 |
| `lifecycle.boot_ms` | Histogram | 起動 SLA |

`rpc_requests_total` と `rpc_request_duration_seconds` のペアは、`@omnitron-dev/titan-metrics` の `@TrackMetrics` でデコレートされたメソッドに対して `titan-metrics` が出力します（デコレートされていない RPC メソッドに対しては自動出力されません。また、所要時間は Prometheus の慣例に従い**秒**単位である点に注意してください）。それ以外は、サービスごとに組み込むシグナルの名前例です。カスタムメトリクスは、ドメイン固有の数値に使用します。

## アラートポリシー {#alerting-policy}

アラートを設定する対象：

- **エラー率** — `rpc_requests_total{status=error}` を `rpc_requests_total` で割った値がしきい値を超えた場合。
- **レイテンシ** — `rpc_request_duration_seconds` の p99 が SLO を超えた場合。
- **リソース枯渇** — コネクションプールの満杯やキュー深度の増大。
- **ヘルス状態** — Readiness が `unhealthy` に切り替わった場合。

アラートを設定しない対象：

- 個別のログ行（ログは調査に使用し、アラートには使用しないでください）。
- エラーではないカウンター増加率の変化（info レベルの変化でオンコール担当者を呼び出す必要はありません）。
- 軽微なばらつき（5% 程度のレイテンシ増加は通常のノイズです）。

## 相関付け {#correlation}

3つの柱は、共通の識別子を介して相関付けられます。

- **`traceId`** — 1つのトレース内のすべてのログ行とすべてのスパンで共通です。
- **`service` / `method`** — メトリクスではラベル、ログではフィールドになります。
- **`userId` / `requestId`** — ログではフィールド、スパンでは属性になります。

実際の運用では、ダッシュボード（メトリクス）で見つけた低速なリクエストには `traceId` があります。そのトレース（スパン）を取得してどこに時間がかかっているかを確認し、`traceId` でログを取得して各スパンで何が起きたかを調査します。

## アンチパターン {#anti-patterns}

- **1つの柱だけに頼る。** ログだけでは集計できません。メトリクスだけでは調査できません。トレースだけでは定量化できません。3つすべてを使用してください。
- **ログをメトリクスとして扱う。** `grep error /var/log/app.log` で件数を数える方法は低速で脆く、取りこぼしも発生します。カウンターを出力し、そのカウンターに対してアラートを設定してください。
- **メトリクスをログとして扱う。** `userId` ラベル付きのメトリクスは高カーディナリティの時系列データとなり、メトリクスバックエンドを圧迫・破綻させます。ユーザー単位のデータにはログを使用してください。
- **サンプリングなしのトレーシング。** すべてのスパンがコレクターに送信され、無視できないコストが発生します。大規模環境ではサンプリングを行ってください（リレーがこれを処理します）。
