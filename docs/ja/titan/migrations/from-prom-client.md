---
sidebar_position: 4
id: "ja/titan/migrations/from-prom-client"
slug: "/ja/docs/titan/migrations/from-prom-client"
title: "prom-client からの移行"
description: "prom-client を titan-metrics に置き換える手順を解説します。"
locale: "ja"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "db60f09de1f44c62"
---

# prom-client からの移行 {#from-prom-client}

このガイドは、すでに `prom-client` を使用しており、Titan のインプロセス計測および時系列ストレージを導入したいアプリケーションを対象としています。`titan-metrics` は独自のレジストリを持っており、`prom-client` のラッパーやその API のドロップイン代替実装ではありません。テキスト形式でのエクスポーズは任意です。既存のダッシュボードを変更する前に、メトリクス名、単位、バケット境界、ラベル、およびカウンターのセマンティクスを確認してください。

## 概要比較 {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService`（DI で提供されるシングルトン） |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)` |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }`（異なるメトリクスセット） |
| アプリごとのカスタムレジストリ            | コレクターの `appName`、カスタムサンプルには明示的な `app` ラベル |
| （組み込みストレージなし）                | デフォルトはメモリ、永続化には SQL アダプター + コネクション + スキーマ |
| （手動クリーンアップ）                    | `retention: { maxAge: '7d' }`（自動）          |
| （手動のエクスポーズ用ルート）            | アプリケーションの HTTP ルート（Netron RPC は別のプロトコル） |

## 具体例の比較 {#a-side-by-side-concrete-example}

現在、HTTP ハンドラーを次のように計測しているとします。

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

Titan の例では明示的にカウンターを記録しています。メソッドの実行時間を計測するには、所要時間を取得したい処理の周囲で `recordTyped('histogram', ...)` を使用します。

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
`@Metrics()` は、`attachMetricsService(instance, service)` を介してインスタンスが `MetricsService` にリンクされた後にのみ記録を行います。`forRoot()` はこれを自動で行いません。注入されたサービスを使用する命令型の `recordTyped` パスは、追加の配線なしでそのまま動作します。
:::

生の Prometheus テキストが必要な場合は次のようにします。

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## ステップバイステップの移行手順 {#step-by-step-migration}

### 1. モジュールをインストールし、当面は `prom-client` を残す {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

`prom-client` はまだアンインストールしないでください。最後に削除します。

### 2. モジュールを起動する {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` は `collectDefaultMetrics()` を置き換えるもので、RSS、ヒープ、CPU、アップタイムを収集します（イベントループのラグは組み込まれていないため、必要な場合は自身でゲージを登録してください）。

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

`recordTyped` は正規の API であり、1 回の呼び出しで Prometheus レジストリと履歴キューの両方を更新します。履歴はフラッシュ後にクエリ可能になります。カスタムの `app` ラベルは明示的に指定する必要があります。カウンター履歴には、レジストリの累積値ではなく、渡された観測値が格納されます。

### 4. エクスポーズ用ルートを移行する {#4-migrate-the-exposition-route}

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

すべての `Counter` / `Gauge` / `Histogram` がなくなったら、削除します。

```bash
pnpm remove prom-client
```

## 命名規則 {#naming-conventions}

`prom-client` は `snake_case` を使用します。**`titan-metrics` はメトリクス名を正規化しません** — `getPrometheusText()` は登録されたとおりの名前をそのまま出力します。Prometheus のメトリクス名に使用できるのは `[a-zA-Z0-9_:]` のみであるため、`users.created.total` のようなドット区切りの名前はそのまま出力され、**不正な**エクスポーズ形式になります。

呼び出し元では `snake_case` を使用してください。

| 記録する名前             | Prometheus エクスポーズ出力 |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

組み込みのコレクターもすでにこの規則に従っています（`rpc_requests_total`、`heap_used_bytes` など）。カスタムメトリクスも問題なくスクレイプできるよう、同じ形式に合わせてください。

## ラベル {#labels}

`prom-client` と同様の注意点として、ラベルのカーディナリティは小さく保ってください。

- **良い例:** `tier`、`region`、`status`、`route`、`version`
- **悪い例:** `userId`、`requestId`、`email` — 値ごとに新しい時系列が作成されます。

`titan-metrics` は高カーディナリティのラベルもそのまま受け入れてしまうため、ストレージバックエンドが肥大化します。呼び出し元で適切に管理する必要があります。

## ヒストグラム {#histograms}

`prom-client` ではヒストグラムごとにバケットを設定できますが、`titan-metrics` では代わりに **レジストリ全体で共通の** バケットセットを 1 つ適用します。`recordTyped('histogram', …)` は、レジストリに設定されたバケット（カスタムの `buckets` 配列を指定してレジストリを構築しない限りデフォルトのセット）に対して記録を行い、呼び出しごとのバケット引数はありません。

通常は 5〜10 個のバケットが適切です。各バケットは独立した時系列となるため、バケットを過剰に設定すると大きなコストがかかります。

## デフォルトメトリクス {#default-metrics}

| `prom-client`                       | `titan-metrics`                            |
| ----------------------------------- | ------------------------------------------ |
| `collectDefaultMetrics()`           | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | （レジストリはモジュール管理のため指定不要） |
| heap / RSS / CPU / uptime           | `collection.process` に含まれ、`collection.interval`（デフォルト 5 秒）ごとにサンプリングされます。イベントループのラグ / GC / FD は組み込まれていません。 |

## 永続化 — `prom-client` にはない機能 {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` は、`storage.flushInterval`（デフォルト `5_000` ms）で設定可能な間隔に従ってサンプルをストレージバックエンドにフラッシュします。これにより、アプリケーション内部からクエリを実行できるようになります。

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

ユースケース：

- Prometheus なしの**オペレーターコンソール**。
- 自身のメトリクスを読み取る**自動デグレードロジック**。
- アプリケーション所有の Kysely コネクションおよびスキーマを指定した `PostgresMetricsStorage` による**共有 SQL 履歴**。`storage.type` は URL や自動フリートレプリケーション設定ではありません。

`'memory'` バックエンドは容量が制限された揮発性のストレージです。CPU とメモリは消費し、そのリング上限は独立したレジストリのラベルカーディナリティを制限するものではありません。

## 主な違い {#whats-different}

- **レジストリと履歴の分離。** DI はモジュール用のサービスを提供しますが、呼び出し元で独立した `MetricsRegistry` インスタンスを構築することもできます。`appName` はレジストリの名前空間を作成したり、カスタムサンプルにラベルを付け直したりしません。
- **型付きビルダーの代わりに `recordTyped` を使用。** 記述が簡潔になり事前宣言オブジェクトも減りますが、ラベルセットが宣言と一致していることのコンパイル時保証はなくなります。
- **`@Metrics()` デコレーター** は、固定の `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total` セットで Netron メソッドを自動計測します。オプションのメソッドラベル文字列のみを引数に取り、`attachMetricsService` が必要です。履歴ではなくレジストリのメトリクスのみに書き込みます。`collection.rpc: true` を設定しても、このデコレーターやミドルウェアはインストールされません。

## 関連項目 {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — 完全なリファレンス
- [ベストプラクティス / オブザーバビリティ](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — オフラインおよびエッジ環境向けのストアアンドフォワード転送
