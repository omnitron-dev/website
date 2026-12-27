---
sidebar_position: 4
id: "zh-tw/titan/migrations/from-prom-client"
slug: "/zh-tw/docs/titan/migrations/from-prom-client"
title: "從 prom-client 遷移"
description: "以 titan-metrics 取代 prom-client。"
locale: "zh-tw"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "2badd730beea2436"
---

# 從 prom-client 遷移 {#from-prom-client}

本指南適用於已經使用 `prom-client`，並希望採用 Titan 處理程序內檢測與時間序列儲存功能的應用程式。`titan-metrics` 擁有獨立的登錄檔；它並非 `prom-client` 的包裝器，也不是其 API 的直接替代實作。文字匯出為選用功能。在變更現有儀表板前，請先確認指標名稱、單位、區間邊界、標籤與計數器語意。

## 一覽表 {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService`（由 DI 提供的單例）       |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)`           |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }`（不同的指標集） |
| 每個應用程式使用自訂登錄檔                   | 收集器 `appName`；在自訂樣本上使用明確的 `app` 標籤           |
| （無內建儲存空間）                     | 預設使用記憶體；可透過 SQL 配接器＋連線＋結構描述實現持久化 |
| （手動清理）                          | `retention: { maxAge: '7d' }`（自動）      |
| （手動設定匯出路由）                 | 應用程式 HTTP 路由；Netron RPC 為不同的協定 |

## 並排具體範例 {#a-side-by-side-concrete-example}

假設您目前以如下方式為 HTTP 處理常式加入檢測：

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

Titan 範例會記錄明確的計數器。若要進行方法計時，請在需要測量持續時間的操作周圍使用 `recordTyped('histogram', ...)`：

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
`@Metrics()` 僅在透過 `attachMetricsService(instance, service)` 將執行個體連結至 `MetricsService` 後才會進行記錄——`forRoot()` 不會為您執行此操作。命令式的 `recordTyped` 路徑（使用注入的服務）無需額外接線即可運作。
:::

若您需要原始 Prometheus 文字格式：

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## 逐步遷移 {#step-by-step-migration}

### 1. 安裝模組，暫時保留 `prom-client` {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

請先不要解除安裝 `prom-client` — 您將在最後一步才移除它。

### 2. 啟動模組 {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` 可取代 `collectDefaultMetrics()` — 包含 RSS、堆積、CPU 與執行時間。（事件迴圈延遲並未內建；若有需要請自行註冊 gauge。）

### 3. 逐一遷移指標 {#3-migrate-one-metric-at-a-time}

針對每個現有的 counter / gauge / histogram，撰寫對應的 Titan 程式碼：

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

`recordTyped` 是標準 API — 它能在單次呼叫中同時維持 Prometheus 登錄檔與歷史記錄佇列。歷史記錄在排清後即可查詢；自訂 `app` 標籤必須明確指定。Counter 歷史記錄包含的是傳入的觀測值，而非登錄檔的累計值。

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

當所有 `Counter` / `Gauge` / `Histogram` 都移除後：

```bash
pnpm remove prom-client
```

## 命名慣例 {#naming-conventions}

`prom-client` 使用 `snake_case`。**`titan-metrics` 不會正規化指標名稱** — `getPrometheusText()` 會完全依照您註冊時的名稱輸出。Prometheus 指標名稱僅可包含 `[a-zA-Z0-9_:]`，因此像 `users.created.total` 這類包含點號的名稱會被原封不動地輸出，進而產生**無效**的匯出內容。

在呼叫端請使用 `snake_case`：

| 您記錄的名稱             | Prometheus 匯出名稱         |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

內建收集器皆已遵循此規則（`rpc_requests_total`、`heap_used_bytes` 等）；請比照辦理，確保您的自訂指標能夠順利被抓取。

## 標籤 {#labels}

與 `prom-client` 的建議相同：請保持較小的標籤基數。

- **建議：** `tier`、`region`、`status`、`route`、`version`。
- **避免：** `userId`、`requestId`、`email` — 每個值都會建立一條全新的時間序列。

`titan-metrics` 會照單全收高基數標籤，導致您的儲存後端被塞滿。這部分的紀律必須由呼叫端自行把關。

## 直方圖 {#histograms}

`prom-client` 允許您針對每個直方圖分別設定區間。`titan-metrics` 則改為套用一組**全登錄檔通用**的區間設定：`recordTyped('histogram', …)` 會依據登錄檔所設定的區間進行記錄（除非在建構登錄檔時傳入自訂的 `buckets` 陣列，否則會使用預設組合）— 每次呼叫時並沒有獨立的區間參數。

五到十個區間通常是合適的選擇。每個區間都會是一條獨立的時間序列，因此設定過多區間會帶來實際的成本負擔。

## 預設指標 {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | （登錄檔由模組管理；無需傳入參數） |
| heap / RSS / CPU / uptime      | 透過 `collection.process` 提供；依 `collection.interval`（預設 5 秒）取樣。未內建事件迴圈延遲／GC／FDs。 |

## 持久化 — `prom-client` 做不到的部分 {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` 會以固定的 5 秒週期將樣本排清至儲存後端。這讓您可以直接從應用程式內部進行查詢：

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

使用情境：

- **無需 Prometheus 的操作員主控台**。
- **讀取自身指標的自動降級邏輯**。
- **共享 SQL 歷史記錄**：透過提供 `PostgresMetricsStorage` 並搭配應用程式所擁有的 Kysely 連線與結構描述來實現。`storage.type` 並非 URL 或自動機群複寫設定。

`'memory'` 後端具有容量上限且為揮發性。它仍會消耗 CPU 與記憶體；其環形緩衝區限制並不會限制獨立登錄檔的標籤基數。

## 差異之處 {#whats-different}

- **分離的登錄檔與歷史記錄。** DI 會為模組提供一個服務；呼叫端也可以建構獨立的 `MetricsRegistry` 執行個體。`appName` 不會建立登錄檔命名空間，也不會重新標記自訂樣本。
- **以 `recordTyped` 取代具型別建構器。** 寫法更精簡、預先宣告的物件更少，但會失去編譯時期確保標籤集合與宣告相符的保證。
- **`@Metrics()` 裝飾器**會以固定的 `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total` 指標組自動檢測 Netron 方法。它僅接受一個選用的方法標籤字串，且需要搭配 `attachMetricsService`。它只會寫入登錄檔指標，不會寫入歷史記錄。`collection.rpc: true` 不會安裝此裝飾器或中介軟體。

## 延伸閱讀 {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — 完整參考文件
- [最佳實踐／可觀測性](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — 適用於離線／邊緣部署的儲存轉發傳送機制
