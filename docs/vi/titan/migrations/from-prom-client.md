---
sidebar_position: 4
id: "vi/titan/migrations/from-prom-client"
slug: "/vi/docs/titan/migrations/from-prom-client"
title: "Chuyển đổi từ prom-client"
description: "Thay thế prom-client bằng titan-metrics."
locale: "vi"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "db60f09de1f44c62"
---

# Chuyển đổi từ prom-client {#from-prom-client}

Hướng dẫn này dành cho các ứng dụng đang sử dụng `prom-client` và muốn chuyển sang cơ chế đo đạc nội tiến trình (in-process instrumentation) cùng hệ thống lưu trữ chuỗi thời gian (time-series storage) của Titan. `titan-metrics` có registry riêng; nó không phải là lớp bọc (wrapper) quanh `prom-client` hay bản cài đặt thay thế tương thích trực tiếp với API của `prom-client`. Việc xuất dữ liệu dạng văn bản (text exposition) là tùy chọn. Hãy kiểm tra tên metric, đơn vị, các ngưỡng bucket, nhãn và ngữ nghĩa của counter trước khi chỉnh sửa dashboard hiện có.

## Tổng quan nhanh {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (singleton được cung cấp qua DI) |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)` |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (tập metric khác nhau) |
| Registry tùy chỉnh cho từng ứng dụng      | `appName` của collector; nhãn `app` tường minh trên các mẫu tùy chỉnh |
| (không có lưu trữ tích hợp)               | Mặc định dùng bộ nhớ (memory); cần SQL adapter + kết nối + schema để lưu trữ bền vững |
| (dọn dẹp thủ công)                        | `retention: { maxAge: '7d' }` (tự động)        |
| (route xuất dữ liệu thủ công)             | Route HTTP của ứng dụng; Netron RPC là một giao thức khác |

## Ví dụ đối chiếu cụ thể {#a-side-by-side-concrete-example}

Giả sử bạn hiện đang gắn đo đạc (instrument) cho một HTTP handler như sau:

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

Ví dụ bên Titan ghi nhận một counter một cách tường minh. Để đo thời gian thực thi phương thức, hãy dùng `recordTyped('histogram', ...)` bọc quanh thao tác bạn cần đo thời lượng:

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
`@Metrics()` chỉ ghi nhận dữ liệu sau khi instance được liên kết với `MetricsService` thông qua `attachMetricsService(instance, service)` — `forRoot()` không tự thực hiện việc này cho bạn. Cách gọi trực tiếp `recordTyped` (sử dụng service được inject) hoạt động ngay mà không cần kết nối thêm.
:::

Nếu bạn cần chuỗi văn bản Prometheus thô:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Hướng dẫn chuyển đổi từng bước {#step-by-step-migration}

### 1. Cài đặt module và tạm thời giữ lại `prom-client` {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

Đừng gỡ cài đặt `prom-client` vội — bạn sẽ loại bỏ nó ở bước cuối cùng.

### 2. Khởi tạo module {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` thay thế cho `collectDefaultMetrics()` — bao gồm RSS, heap, CPU, uptime. (Độ trễ event-loop không được tích hợp sẵn; hãy tự đăng ký một gauge nếu bạn cần.)

### 3. Chuyển đổi từng metric một {#3-migrate-one-metric-at-a-time}

Với mỗi counter / gauge / histogram hiện có, hãy viết phần tương đương trong Titan:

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

`recordTyped` là API chuẩn — nó đồng thời cập nhật Prometheus registry và hàng đợi lịch sử chỉ trong một lần gọi. Dữ liệu lịch sử có thể truy vấn sau khi flush; các nhãn `app` tùy chỉnh phải được truyền tường minh. Lịch sử của counter lưu các lần ghi nhận đã truyền vào, chứ không lưu giá trị tích lũy của registry.

### 4. Chuyển đổi route xuất dữ liệu {#4-migrate-the-exposition-route}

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

### 5. Gỡ bỏ `prom-client` {#5-drop-prom-client}

Khi toàn bộ `Counter` / `Gauge` / `Histogram` đã được thay thế hết:

```bash
pnpm remove prom-client
```

## Quy ước đặt tên {#naming-conventions}

`prom-client` sử dụng `snake_case`. **`titan-metrics` không chuẩn hóa tên metric** — `getPrometheusText()` xuất ra chính xác tên bạn đã đăng ký. Tên metric của Prometheus chỉ được chứa `[a-zA-Z0-9_:]`, vì vậy một cái tên có dấu chấm như `users.created.total` sẽ được xuất nguyên văn và tạo ra dữ liệu xuất **không hợp lệ**.

Hãy sử dụng `snake_case` ngay tại vị trí gọi:

| Giá trị bạn ghi nhận     | Kết quả xuất Prometheus     |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

Các collector tích hợp sẵn đã tuân theo quy ước này (`rpc_requests_total`, `heap_used_bytes`, …); hãy tuân thủ tương tự để các metric tùy chỉnh của bạn được scrape trơn tru.

## Nhãn (Labels) {#labels}

Lời khuyên tương tự như `prom-client`: hãy giữ số lượng giá trị nhãn (cardinality) ở mức nhỏ.

- **Nên dùng:** `tier`, `region`, `status`, `route`, `version`.
- **Không nên dùng:** `userId`, `requestId`, `email` — mỗi giá trị sẽ tạo ra một chuỗi thời gian mới.

`titan-metrics` vẫn chấp nhận các nhãn có cardinality cao, và backend lưu trữ của bạn sẽ nhanh chóng bị đầy. Việc kiểm soát nằm ở các điểm gọi trong mã nguồn.

## Histogram {#histograms}

`prom-client` cho phép bạn cấu hình bucket cho từng histogram riêng lẻ. Thay vào đó, `titan-metrics` áp dụng một tập bucket **chung cho toàn registry**: `recordTyped('histogram', …)` ghi nhận theo các bucket đã cấu hình của registry (một tập mặc định trừ khi registry được khởi tạo với mảng `buckets` tùy chỉnh) — không có tham số bucket cho từng lần gọi.

Từ năm đến mười bucket thường là hợp lý. Mỗi bucket là một chuỗi thời gian riêng biệt, vì vậy chia quá nhiều bucket sẽ gây tốn kém tài nguyên thực sự.

## Các metric mặc định {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (registry do module quản lý; không cần truyền gì) |
| heap / RSS / CPU / uptime      | Được thu thập qua `collection.process`; lấy mẫu theo `collection.interval` (mặc định 5s). Độ trễ event-loop / GC / FD không được tích hợp sẵn. |

## Lưu trữ bền vững — phần mà `prom-client` không hỗ trợ {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` đẩy (flush) các mẫu dữ liệu xuống backend lưu trữ theo chu kỳ cấu hình được thông qua `storage.flushInterval` (mặc định `5_000` ms). Điều này cho phép truy vấn ngay từ bên trong ứng dụng của bạn:

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

Các trường hợp sử dụng:

- **Console vận hành** không cần Prometheus.
- **Logic tự động giảm tải (auto-degradation)** đọc các metric của chính nó.
- **Lịch sử SQL dùng chung** bằng cách cung cấp `PostgresMetricsStorage` với kết nối Kysely và schema do ứng dụng sở hữu. `storage.type` không phải là một URL hay thiết lập sao chép dữ liệu tự động toàn cụm.

Backend `'memory'` có giới hạn dung lượng và không lưu bền vững. Nó vẫn tiêu tốn CPU và bộ nhớ; giới hạn bộ đệm vòng (ring limit) của nó không giới hạn cardinality nhãn của registry độc lập.

## Những điểm khác biệt {#whats-different}

- **Registry và lịch sử tách biệt.** DI cung cấp một service cho module; mã gọi cũng có thể khởi tạo các instance `MetricsRegistry` độc lập. `appName` không tạo namespace cho registry hay gắn lại nhãn cho các mẫu tùy chỉnh.
- **Dùng `recordTyped` thay cho các builder định kiểu sẵn.** Ít dài dòng hơn, ít đối tượng khai báo trước hơn, nhưng bạn sẽ mất đi sự đảm bảo ở thời điểm biên dịch rằng tập nhãn khớp với khai báo.
- **Decorator `@Metrics()`** tự động đo đạc một phương thức Netron với bộ cố định `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total`. Nó chỉ nhận một chuỗi nhãn phương thức tùy chọn và yêu cầu `attachMetricsService`. Nó chỉ ghi vào registry metric, không ghi vào lịch sử. `collection.rpc: true` không tự cài đặt decorator hay middleware này.

## Xem thêm {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — tài liệu tham chiếu đầy đủ
- [Các phương pháp hay nhất / Khả năng quan sát (Observability)](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — cơ chế lưu trữ và chuyển tiếp (store-and-forward) cho các triển khai ngoại tuyến/biên (offline/edge)
