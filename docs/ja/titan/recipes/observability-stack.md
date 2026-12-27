---
sidebar_position: 4
id: "ja/titan/recipes/observability-stack"
slug: "/ja/docs/titan/recipes/observability-stack"
title: "オブザーバビリティスタック"
description: "ログ、メトリクス、トレース、ヘルスチェック — テレメトリリレーを介して収集および送信します。"
locale: "ja"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# オブザーバビリティスタック {#observability-stack}

アプリケーションが必要とするシグナル（構造化ログ、明示的なメトリクス、トレースコンテキスト、プルベースのヘルスチェック）を組み合わせます。オプションのテレメトリリレーは、アプリケーションから提供されたレコードをアプリケーションが用意したシンクへ転送します。これらのモジュールはいずれも、外部のオブザーバビリティバックエンドを自動的にインストールするものではありません。

## 全体像 {#shape}

| コンポーネント | アプリケーションが受け取るもの | アプリケーションが提供するもの |
| --- | --- | --- |
| Logger | 構造化された Pino ログ、プロセッサ、およびトランスポート | 出力先（destination）および任意のトレースコンテキスト用プロセッサ |
| Metrics | レジストリ、プロセスサンプル、履歴キュー、およびストレージアダプター | ビジネス/RPC の計測、カスタムの `app` ラベル、および SQL 接続/スキーマ |
| Tracing | トレースコンテキストおよび非同期スコープの伝播 | 必要に応じたスパンの記録/エクスポート |
| Health | インジケーターの結果およびオプションの Netron RPC サービス | HTTP プローブルートおよび任意のカスタム依存関係チェック |
| Relay | 有界バッファ、オプションの WAL、リトライ/確認応答（ack）処理 | シグナルからのブリッジ、認証済みトランスポート、および永続シンク |

## アーキテクチャ {#architecture}

```mermaid
flowchart LR
  App[Application] --> Logs[Logger]
  App --> Metrics[MetricsService]
  App --> Context[Trace context]
  App --> Health[HealthService]
  Logs -- configured transport --> Dest[Log destination]
  Metrics -- flush --> History[(Metric storage)]
  History -- querySeries --> Charts[Application charts]
  App -- explicit emit calls --> Relay[Telemetry relay]
  Relay -- configured WAL and transport --> Sink[Application sink]
```

「configured」または「explicit」とラベル付けされた矢印には、アプリケーションコードが必要です。トレースコンテキストだけではエクスポートされた継続時間スパン（duration span）にはならず、レジストリを読み取るだけではメトリクス履歴にデータは蓄積されません。

## `AppModule` — プロデューサー側 {#appmodule--producer-side}

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';
import { TitanHealthModule } from '@omnitron-dev/titan-health';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanMetricsModule.forRoot({
      appName: 'my-service',
      collection: { enabled: true, process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
      retention: { maxAge: '24h' },
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
      enableCaching: true,
      cacheTtl: 1_000,
    }),
  ],
})
export class AppModule {}
```

これにより、メトリクスプロバイダーの作成時にローカルプロセスの収集が開始されます。メモリ上の履歴は再起動すると失われます。永続化するには、[メトリクスストレージ](../modules/metrics.mdx#storage-and-commit-boundaries)で説明されている SQL アダプター、接続、およびスキーマを提供してください。`collection.rpc` および `collection.custom` は、ランタイムの計測を制御しません。

## テレメトリリレーの配線 {#wiring-the-telemetry-relay}

```typescript
import { TelemetryRelayService } from '@omnitron-dev/titan-telemetry-relay';

const relay = new TelemetryRelayService({
  role: 'producer',
  nodeId: 'service-node-1',
  buffer: { maxBufferSize: 10_000, flushIntervalMs: 5_000, maxBatchSize: 500 },
  wal: { directory: './data/telemetry-wal', maxSizeBytes: 10 * 1024 * 1024, maxSegments: 7 },
});
relay.setTransport(myAuthenticatedTransport); // application implementation
await relay.start();
relay.emitMetric('jobs_completed_total', 1, { queue: 'default' }, 'my-service');
// After stopping all producers:
await relay.stop();
```

安定したノード ID と永続ディレクトリを使用してください。`record` は最初データをメモリに受け入れ、WAL への書き込みはフラッシュ時に発生します。その境界より前のクラッシュ、有界バッファでのドロップ、および WAL セグメントの退避（eviction）によってレコードが失われる可能性があります。これらの状態については `stats()` で確認してください。producer または both ロールではデフォルトで WAL が有効になっており、`wal: false` で無効にできます。リレーには組み込みの Netron トランスポートやロガー/メトリクスブリッジはありません。

## アグリゲーターポッド {#aggregator-pod}

`TelemetryAggregator.ingest(nodeId, entries)` と `query(filter)` を実装し、そのオブジェクトを `relay.setAggregator(...)` に渡します。認証済みの受信ハンドラーは `relay.receive(nodeId, entries)` を呼び出します。リレー自体はポートを開きません。

必要な永続書き込みが完了した後にのみ、確認応答（ack）済みの件数を返してください。リトライされたバッチではレコードが重複する可能性があるため、認証済みプロデューサーごとに安定したエントリ ID の重複排除を行ってください。部分的な確認応答では、リトライのためにスナップショット全体が保持されます。OTLP、Loki、Tempo、または Prometheus リモートライトのパッケージ化されたエクスポーターは用意されていないため、これらのプロトコルを使用するには別途シンクの実装が必要です。

## コード内でのトレース伝播 {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

`startSpan` はコンテキストを作成し、`withTrace` はそのコンテキストを非同期処理にスコープ設定します。Netron はサポートされている RPC 呼び出し間でそのコンテキストを伝播します。ロガープロセッサ内で `currentTrace()` を読み取ることで、ID を一貫して付与できます。なお、これはスパンの継続時間を計測したり、外部コレクターにトレースを送信したりするものではありません。

## 計測された典型的なサービス {#a-typical-instrumented-service}

このラッパーは、計測したい処理の周囲でサービスから呼び出すことができます。

```typescript
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export async function measure<T>(
  metrics: IMetricsService,
  method: string,
  operation: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  const labels = { app: 'my-service', method };
  try {
    const result = await operation();
    metrics.recordTyped('counter', 'work_completed_total', labels, 1);
    return result;
  } catch (error) {
    metrics.recordTyped('counter', 'work_errors_total', labels, 1);
    throw error;
  } finally {
    metrics.recordTyped('histogram', 'work_duration_seconds', labels,
      (performance.now() - started) / 1000);
  }
}
```

`method` の値は有界（限定された種類）に保ってください。`recordTyped` はレジストリと履歴キューの両方に書き込みを行い、`await metrics.flush()` によって受け入れられた観測値が履歴クエリから参照できるようになります。ここで保存されるカウンターの観測値は増分（increment）である一方、レジストリはその累積和（cumulative sum）を公開します。`@Metrics` は別の経路であり、サービスを明示的にアタッチする必要があり、出力はレジストリのみになります。

## モジュール間の配線に関する注意点 {#cross-module-wiring-notes}

| 関心事 | 境界 |
| --- | --- |
| RPC 計測 | 明示的な計測が必要です。`collection.rpc` によって自動ハンドラーがインストールされることはありません |
| ヘルスプローブ | `isAlive()` は呼び出し可能な場合に true を返します。`isReady()` は `unhealthy` を拒否し、`degraded` を受け入れます。HTTP ルーティングはアプリケーションコード側で行います |
| メトリクステキスト | `getPrometheusText()` はオプションのレジストリエクスポートであり、SQL 履歴とは別個のものです |
| リレー | アプリケーションがエミッターを呼び出すかブリッジを提供します。メトリクス/ログ/スパンの自動購読はありません |
| SQL とリレーの配信 | メトリクスのコミットとリレーの確認応答は別々の操作です。原子性が必要な場合はトランザクショナルアウトボックス（transactional outbox）を使用してください |

## 本番環境チェックリスト {#production-checklist}

- 通常の記録、フラッシュ、クエリの経路を通じてカスタム観測値を確認する。
- キューの損失/エラー値を確認し、選択したストアでの再起動リカバリを検証する。
- 実際のクライアントからプローブルートとアクセスポリシーを検証する。
- リレーをドレインする前にプロデューサーを停止し、保留中の書き込みが完了する時間を確保する。
- シミュレートされた障害時にシンクの確認応答、リトライ、重複処理をテストする。
- デプロイメントで必要な場合にのみ、スクレイパーまたは外部エクスポーターを設定する。

## 関連項目 {#see-also}

- [ロギング / 概要](../logging/overview.md) および各ページのリファレンス
- [トレーシング](../tracing.md) — トレーシングプリミティブの完全なリファレンス
- [`titan-metrics`](../modules/metrics.mdx) — メトリクスの完全なリファレンス
- [`titan-health`](../modules/health.mdx) — ヘルスの完全なリファレンス
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — リレーのリファレンス
- [ベストプラクティス / オブザーバビリティ](../best-practices/observability.md)
