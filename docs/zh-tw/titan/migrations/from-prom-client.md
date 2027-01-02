---
sidebar_position: 4
id: "zh-tw/titan/migrations/from-prom-client"
slug: "/zh-tw/docs/titan/migrations/from-prom-client"
title: "從 prom-client 遷移"
description: "使用 titan-metrics 取代 prom-client。"
locale: "zh-tw"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "db60f09de1f44c62"
---

# 從 prom-client 遷移 {#from-prom-client}

本指南適用於已經使用 `prom-client`，並希望導入 Titan 處理程序內（in-process）檢測與時間序列儲存的應用程式。`titan-metrics` 擁有獨立的註冊表（registry）；它並不是 `prom-client` 的包裝器，也不是其 API 的直接相容替代實作。文字格式匯出（text exposition）為選用功能。在變更現有的儀表板之前，請務必確認指標名稱、單位、區間（bucket）邊界、標籤與計數器（counter）語意。

## 快速對照 {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService`（由 DI 提供的單例）       |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)`           |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }`（不同的指標集合） |
| 每個應用程式各自的自訂註冊表              | 收集器 `appName`；自訂樣本上需明確指定 `app` 標籤           |
| （無內建儲存）                            | 預設為記憶體儲存；若需持久化則需搭配 SQL 配接器、連線與資料結構（schema） |
| （手動清理）                              | `retention: { maxAge: '7d' }`（自動清理）      |
| （手動匯出路由）                          | 應用程式 HTTP 路由；Netron RPC 屬於不同協定 |

## 並排具體範例 {#a-side-by-side-concrete-example}

假設您目前像這樣檢測一個 HTTP 處理常式：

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

Titan 的範例會明確記錄一個計數器。若要測量方法執行時間，請在需要計算耗時的操作前後使用 `recordTyped('histogram', ...)`：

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
`@Metrics()` 僅在透過 `attachMetricsService(instance, service)` 將執行個體連結至
`MetricsService` 後才會開始記錄——`forRoot()` 不會為您執行此步驟。指令式的 `recordTyped`
路徑（使用注入的服務）則無需額外接線即可運作。
:::

如果您需要原始的 Prometheus 文字格式輸出：

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## 逐步遷移指南 {#step-by-step-migration}

### 1. 安裝模組，暫時保留 `prom-client` {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

暫時先不要移除 `prom-client`——您會在最後一步再將它移除。

### 2. 啟動模組 {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` 取代了 `collectDefaultMetrics()`——
涵蓋 RSS、堆積記憶體（heap）、CPU 與執行時間（uptime）。（未內建事件迴圈延遲（event-loop lag）；若有需要，請自行註冊一個 gauge。）

### 3. 逐一遷移指標 {#3-migrate-one-metric-at-a-time}

針對每個現有的 counter / gauge / histogram，撰寫對應的 Titan 實作：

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

`recordTyped` 是標準 API——它在單一次呼叫中同時維護 Prometheus
註冊表與歷史佇列。歷史資料在刷新（flush）至儲存區後即可查詢；自訂的 `app` 標籤必須明確傳入。計數器的歷史資料保存的是傳入的觀測值，而非註冊表中的累計值。

### 4. 遷移匯出路由 {#4-migrate-the-exposition-route}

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

### 5. 移除 `prom-client` {#5-drop-prom-client}

當所有 `Counter` / `Gauge` / `Histogram` 都已移除後：

```bash
pnpm remove prom-client
```

## 命名慣例 {#naming-conventions}

`prom-client` 使用 `snake_case`。**`titan-metrics` 不會正規化指標名稱**——
`getPrometheusText()` 會原封不動輸出您註冊的名稱。Prometheus 指標名稱只能包含
`[a-zA-Z0-9_:]`，因此像 `users.created.total` 這樣帶有句點的名稱將會被原樣輸出，並產生**無效的**匯出格式。

請在呼叫端使用 `snake_case`：

| 記錄的名稱               | Prometheus 匯出結果         |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

內建的收集器皆已遵循此慣例（`rpc_requests_total`、
`heap_used_bytes`……）；請保持一致，讓您的自訂指標能夠順利被擷取（scrape）。

## 標籤 {#labels}

與 `prom-client` 的建議相同：請維持較低的標籤基數（cardinality）。

- **建議：** `tier`、`region`、`status`、`route`、`version`。
- **不建議：** `userId`、`requestId`、`email`——每個不同的值都會建立一條全新的時間序列。

`titan-metrics` 不會阻擋高基數標籤，這將導致您的儲存後端迅速填滿。良好的紀律必須在呼叫端落實。

## 直方圖（Histogram） {#histograms}

`prom-client` 允許您為每個直方圖分別設定區間（bucket）。相對地，`titan-metrics`
會套用一組**整個註冊表共用**的區間設定：`recordTyped('histogram', …)`
會依據註冊表已設定的區間進行記錄（除非建立註冊表時傳入自訂的 `buckets` 陣列，否則會使用預設區間組）——每次呼叫時並無獨立的區間參數可傳入。

通常設定 5 到 10 個區間最為合適。每個區間都會形成一條獨立的時間序列，因此過度切分區間會帶來實際的資源開銷。

## 預設指標 {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | （註冊表由模組管理；無需傳入任何參數） |
| heap / RSS / CPU / uptime      | 透過 `collection.process` 包含；依 `collection.interval` 採樣（預設 5 秒）。未內建事件迴圈延遲 / GC / 檔案描述元（FD）。 |

## 持久化——`prom-client` 未提供的功能 {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` 會依照透過 `storage.flushInterval` 設定的週期（預設為 `5_000` 毫秒），將樣本刷新（flush）至儲存後端。這讓您能夠直接在應用程式內部進行查詢：

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

使用情境：

- 不依賴 Prometheus 的**維運主控台（Operator console）**。
- 讀取自身指標的**自動降級邏輯**。
- 透過提供搭配應用程式自有 Kysely 連線與資料結構的 `PostgresMetricsStorage` 來實現**共用 SQL 歷史紀錄**。`storage.type` 並非連線 URL，也不是自動叢集複寫設定。

`'memory'` 後端具有容量上限且為揮發性儲存。它仍會消耗 CPU 與記憶體；其環形緩衝區上限並不會限制獨立註冊表的標籤基數。

## 主要差異 {#whats-different}

- **分離的註冊表與歷史紀錄。** DI 會為模組提供服務；呼叫端也可以自行建構獨立的 `MetricsRegistry` 執行個體。`appName` 不會建立註冊表命名空間，也不會重新為自訂樣本加上標籤。
- **以 `recordTyped` 取代具型別的建構器。** 寫法更精簡、預先宣告的物件更少，但會失去在編譯時期檢查標籤集合是否符合宣告的保證。
- **`@Metrics()` 裝飾器**會以固定的 `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total` 指標組自動檢測 Netron 方法。它僅接受一個選用的方法標籤字串，並需要呼叫 `attachMetricsService`。此裝飾器只會寫入註冊表指標，不會寫入歷史紀錄。`collection.rpc: true` 不會自動套用此裝飾器或中介軟體。

## 延伸閱讀 {#see-also}

- [`titan-metrics`](../modules/metrics.mdx)——完整參考文件
- [最佳實踐 / 可觀測性](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx)——適用於離線／邊緣部署的儲存並轉送（store-and-forward）傳輸機制
