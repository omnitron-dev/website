---
sidebar_position: 4
id: "ja/titan/migrations/from-prom-client"
slug: "/ja/docs/titan/migrations/from-prom-client"
title: "prom-client からの移行"
description: "prom-client を titan-metrics に置き換える手順を説明します。"
locale: "ja"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "2badd730beea2436"
---

# prom-client からの移行 {#from-prom-client}

このガイドは、すでに `prom-client` を使用しており、Titan のインプロセス計装および時系列ストレージを導入したいアプリケーション向けです。`titan-metrics` は独自のレジストリを持っており、`prom-client` のラッパーやその API のドロップイン実装ではありません。テキスト公開（エクスポジション）はオプションです。既存のダッシュボードを変更する前に、メトリクス名、単位、バケット境界、ラベル、およびカウンターのセマンティクスを確認してください。

## 概要 {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService`（DI で提供されるシングルトン）       |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)`           |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }`（異なるメトリクスセット） |
| アプリごとのカスタムレジストリ                   | コレクターの `appName`、カスタムサンプル上の明示的な `app` ラベル           |
| （組み込みストレージなし）                     | デフォルトはメモリ、永続化には SQL アダプター + 接続 + スキーマを使用 |
| （手動クリーンアップ）                         | `retention: { maxAge: '7d' }`（自動）      |
| （手動の公開ルート）                       | アプリケーションの HTTP ルート（Netron RPC は別のプロトコルです） |

## 並べて比較する具体例 {#a-side-by-side-concrete-example}

現在、HTTP ハンドラーを次のように計装しているとします。

```typescript
// prom-client
import { Counter, Histogram, register, collectDefaultMetrics }
  from 'prom-client';

collectDefaultMetrics();

const httpRequests = new Counter({
  name: 'http_requests_total',
  help: 'HTTP requests',
  labelNames: ['route', 'status'],
});

const httpDuration = new Histogram({
  name: 'http_request_duration_ms',
  help: 'HTTP latency (ms)',
  labelNames: ['route'],
  buckets:    [5, 25, 100, 500, 2500],
});

app.post('/orders', async (req, res) => {
  const end = httpDuration.startTimer({ route: '/orders' });
  try {
    const order = await orders.create(req.body);
    res.json(order);
    httpRequests.inc({ route: '/orders', status: '200' });
  } catch (e) {
    httpRequests.inc({ route: '/orders', status: '500' });
    throw e;
  } finally { end(); }
});

app.get('/metrics', async (_req, res) => {
  res.type(register.contentType).end(await register.metrics());
});
```

Titan の例では明示的なカウンターを記録しています。メソッドの処理時間を計測する場合は、所要時間を測定したい処理の前後で `recordTyped('histogram', ...)` を使用します。

```typescript
// titan-metrics
import { Module, Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule, MetricsService, METRICS_SERVICE_TOKEN }
  from '@omnitron-dev/titan-metrics';

@Service('orders@1.0.0')
class OrdersService {
  constructor(
    @Inject(METRICS_SERVICE_TOKEN) private readonly metrics: MetricsService,
  ) {}

  @Public()
  async create(input: CreateOrder) {
    const order = await this.repo.create(input);
    // Custom metrics use recordTyped — there is no counter/histogram
    // option on @Metrics.
    this.metrics.recordTyped('counter', 'orders_processed_total', { app: 'orders-api', status: 'ok' }, 1);
    return order;
  }
}

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName:    'orders-api',
      collection: { enabled: true, process: true, system: false },
      storage:    { type: 'memory' },
    }),
  ],
  providers: [OrdersService],
})
class AppModule {}
```

:::note
`@Metrics()` が記録を行うのは、`attachMetricsService(instance, service)` を介してインスタンスが `MetricsService` にリンクされた後のみです。`forRoot()` はこれを自動で行いません。注入されたサービスを使用する命令的な `recordTyped` パスは、追加の配線なしで動作します。
:::

生の Prometheus テキストが必要な場合は次のようにします。

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## ステップバイステップの移行 {#step-by-step-migration}

### 1. モジュールをインストールする（`prom-client` はそのまま残す） {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

まだ `prom-client` をアンインストールしないでください。削除するのは最後です。

### 2. モジュールを起動する {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` は `collectDefaultMetrics()` の代わりとなり、RSS、ヒープ、CPU、稼働時間（uptime）を収集します。（イベントループの遅延は組み込まれていないため、必要な場合はご自身でゲージを登録してください。）

### 3. メトリクスを 1 つずつ移行する {#3-migrate-one-metric-at-a-time}

既存のカウンター / ゲージ / ヒストグラムごとに、同等の Titan コードを記述します。

```typescript
// Before
const userCreated = new Counter({
  name: 'users_created_total',
  help: 'Users created',
  labelNames: ['source'],
});
userCreated.inc({ source: 'web' });

// After
metrics.recordTyped('counter', 'users_created_total', { app: 'my-service', source: 'web' }, 1);
```

`recordTyped` は正規の API であり、1 回の呼び出しで Prometheus レジストリと履歴キューの両方を更新します。履歴はフラッシュ後にクエリ可能になります。カスタムの `app` ラベルは明示的に指定する必要があります。カウンターの履歴には、レジストリの累積値ではなく、渡された観測値が記録されます。

### 4. 公開ルートを移行する {#4-migrate-the-exposition-route}

```typescript
// Before
app.get('/metrics', async (_req, res) => {
  res.type(register.contentType).end(await register.metrics());
});

// After (HTTP)
app.get('/metrics', async (_req, res) => {
  res.type('text/plain; version=0.0.4').end(await metrics.getPrometheusText());
});

// After (via Netron RPC — what the Omnitron console reads)
// MetricsRpcService (Netron service name 'OmnitronMetrics') is NOT
// auto-registered by the module — expose it yourself, constructing it
// with the injected MetricsService.
```

### 5. `prom-client` を削除する {#5-drop-prom-client}

すべての `Counter` / `Gauge` / `Histogram` を置き換え終えたら、次のコマンドを実行します。

```bash
pnpm remove prom-client
```

## 命名規則 {#naming-conventions}

`prom-client` は `snake_case` を使用します。**`titan-metrics` はメトリクス名を正規化しません**。`getPrometheusText()` は登録された名前をそのまま出力します。Prometheus のメトリクス名に使用できるのは `[a-zA-Z0-9_:]` のみであるため、`users.created.total` のようなドット区切りの名前はそのまま出力され、**無効な**公開データになってしまいます。

呼び出し元では `snake_case` を使用してください。

| 記録する名前              | Prometheus での出力       |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

組み込みコレクターはすでにこの規則に従っているため（`rpc_requests_total`、`heap_used_bytes` など）、カスタムメトリクスもこれに合わせることで問題なくスクレイプできるようになります。

## ラベル {#labels}

`prom-client` と同様に、ラベルのカーディナリティ（取り得る値の数）は小さく保つことを推奨します。

- **良い例:** `tier`、`region`、`status`、`route`、`version`
- **悪い例:** `userId`、`requestId`、`email` — 値が異なるたびに新しい時系列が作成されます。

`titan-metrics` は高カーディナリティのラベルもそのまま受け入れるため、ストレージバックエンドがすぐにいっぱいになってしまいます。適切な管理は呼び出し元で行う必要があります。

## ヒストグラム {#histograms}

`prom-client` ではヒストグラムごとにバケットを設定できます。これに対し、`titan-metrics` では**レジストリ全体**で 1 つのバケットセットを適用します。`recordTyped('histogram', …)` はレジストリに設定されたバケット（カスタムの `buckets` 配列を指定してレジストリを構築しない限りデフォルトのセット）に対して記録を行い、呼び出しごとにバケットを指定する引数はありません。

通常は 5〜10 個程度のバケットが適切です。各バケットはそれぞれ独立した時系列となるため、バケットを過剰に増やすと相応のコストがかかります。

## デフォルトメトリクス {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | （レジストリはモジュールが管理するため、何も渡す必要はありません） |
| ヒープ / RSS / CPU / 稼働時間（uptime） | `collection.process` に含まれます。`collection.interval`（デフォルトは 5 秒）ごとにサンプリングされます。イベントループ遅延 / GC / ファイルディスクリプタ（FD）は組み込まれていません。 |

## 永続化 — `prom-client` にはない機能 {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` は固定の 5 秒間隔でサンプルをストレージバックエンドにフラッシュします。これにより、アプリケーション内部からクエリを実行できるようになります。

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

ユースケース:

- **Prometheus なしの運用者向けコンソール**
- **自身のメトリクスを参照する自動縮退ロジック**
- **共有 SQL 履歴**: アプリケーション所有の Kysely 接続とスキーマを持つ `PostgresMetricsStorage` を指定することで実現します。`storage.type` は URL や自動フリートレプリケーション設定ではありません。

`'memory'` バックエンドには上限があり、揮発性です。また CPU とメモリを消費し、そのリング制限によって独立したレジストリのラベルカーディナリティが制限されることはありません。

## 主な相違点 {#whats-different}

- **レジストリと履歴の分離:** DI によってモジュール向けのサービスが提供されますが、呼び出し元が独立した `MetricsRegistry` インスタンスを構築することもできます。`appName` はレジストリの名前空間を作成したり、カスタムサンプルのラベルを付け替えたりはしません。
- **型付きビルダーの代わりに `recordTyped` を使用:** 記述量が少なく、事前宣言するオブジェクトも減りますが、ラベルセットが宣言と一致しているかどうかのコンパイル時保証は失われます。
- **`@Metrics()` デコレーター:** Netron メソッドを固定の `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total` セットで自動計装します。受け取るのはオプションのメソッドラベル文字列のみで、`attachMetricsService` が必要です。これはレジストリメトリクスのみに書き込みを行い、履歴には書き込みません。`collection.rpc: true` を設定しても、このデコレーターやミドルウェアはインストールされません。

## 関連項目 {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — 完全なリファレンス
- [ベストプラクティス / オブザーバビリティ](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — オフライン / エッジ環境向けのストア・アンド・フォワード送信
