---
sidebar_position: 4
id: "vi/titan/migrations/from-prom-client"
slug: "/vi/docs/titan/migrations/from-prom-client"
title: "Chuyển đổi từ prom-client"
description: "Thay thế prom-client bằng titan-metrics."
locale: "vi"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "2badd730beea2436"
---

# Chuyển đổi từ prom-client {#from-prom-client}

Hướng dẫn này dành cho các ứng dụng đang sử dụng `prom-client` và muốn tích hợp khả năng thu thập chỉ số trong tiến trình cùng lưu trữ chuỗi thời gian của Titan. `titan-metrics` có registry riêng; nó không phải là lớp bọc quanh `prom-client` hay một bản triển khai thay thế trực tiếp cho API của thư viện đó. Việc xuất dạng văn bản là tùy chọn. Hãy kiểm tra tên chỉ số, đơn vị, ranh giới bucket, nhãn và ngữ nghĩa bộ đếm trước khi thay đổi một dashboard hiện có.

## Tổng quan nhanh {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (singleton được cung cấp qua DI)       |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)`           |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (tập chỉ số khác) |
| Registry tùy chỉnh cho từng ứng dụng      | Collector `appName`; nhãn `app` tường minh trên các mẫu tùy chỉnh           |
| (không có bộ lưu trữ tích hợp)            | Mặc định lưu trong bộ nhớ; dùng SQL adapter + kết nối + schema để lưu bền vững |
| (dọn dẹp thủ công)                        | `retention: { maxAge: '7d' }` (tự động)      |
| (route xuất chỉ số thủ công)              | Route HTTP của ứng dụng; Netron RPC là một giao thức khác |

## Ví dụ cụ thể đặt cạnh nhau {#a-side-by-side-concrete-example}

Giả sử hiện tại bạn đang gắn đo lường cho một HTTP handler như sau:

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

Ví dụ với Titan ghi lại một bộ đếm tường minh. Để đo thời gian thực thi phương thức, hãy dùng `recordTyped('histogram', ...)` bao quanh thao tác cần đo thời lượng:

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
`@Metrics()` chỉ ghi nhận sau khi thực thể được liên kết với `MetricsService` thông qua `attachMetricsService(instance, service)` — `forRoot()` không tự thực hiện việc này cho bạn. Hướng tiếp cận mệnh lệnh `recordTyped` (sử dụng service được inject) hoạt động mà không cần cấu hình liên kết bổ sung.
:::

Nếu bạn cần chuỗi văn bản Prometheus thô:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Hướng dẫn chuyển đổi từng bước {#step-by-step-migration}

### 1. Cài đặt module, tạm thời giữ lại `prom-client` {#1-install-the-module-keep-prom-client-for-now}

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

`collection.process: true` thay thế `collectDefaultMetrics()` — RSS, heap, CPU, uptime. (Độ trễ event-loop không được tích hợp sẵn; hãy tự đăng ký một gauge nếu bạn cần.)

### 3. Chuyển đổi từng chỉ số một {#3-migrate-one-metric-at-a-time}

Với mỗi counter / gauge / histogram hiện có, hãy viết phần tương đương bằng Titan:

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

`recordTyped` là API chính thức — nó cập nhật cả Prometheus registry và hàng đợi lịch sử chỉ trong một lần gọi. Lịch sử có thể truy vấn sau khi flush; các nhãn `app` tùy chỉnh phải được truyền tường minh. Lịch sử của counter chứa các giá trị quan sát được cung cấp, chứ không phải giá trị tích lũy của registry.

### 4. Chuyển đổi route xuất chỉ số {#4-migrate-the-exposition-route}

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

Khi mọi `Counter` / `Gauge` / `Histogram` đã được gỡ bỏ hết:

```bash
pnpm remove prom-client
```

## Quy ước đặt tên {#naming-conventions}

`prom-client` sử dụng `snake_case`. **`titan-metrics` không chuẩn hóa tên chỉ số** — `getPrometheusText()` xuất ra chính xác tên mà bạn đã đăng ký. Tên chỉ số Prometheus chỉ được chứa `[a-zA-Z0-9_:]`, vì vậy một tên có dấu chấm như `users.created.total` sẽ được xuất nguyên văn và tạo ra định dạng xuất **không hợp lệ**.

Hãy sử dụng `snake_case` ngay tại điểm gọi:

| Giá trị bạn ghi nhận     | Kết quả xuất Prometheus     |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

Các collector tích hợp sẵn đã tuân theo quy ước này (`rpc_requests_total`, `heap_used_bytes`, …); hãy tuân thủ tương tự để các chỉ số tùy chỉnh của bạn được thu thập gọn gàng.

## Nhãn {#labels}

Lời khuyên tương tự như với `prom-client`: hãy giữ số lượng giá trị nhãn (cardinality) ở mức nhỏ.

- **Nên:** `tier`, `region`, `status`, `route`, `version`.
- **Không nên:** `userId`, `requestId`, `email` — mỗi giá trị sẽ tạo ra một chuỗi thời gian mới.

`titan-metrics` sẽ chấp nhận các nhãn có cardinality cao mà không báo lỗi, và backend lưu trữ của bạn sẽ nhanh chóng bị đầy. Kỷ luật nằm ở các điểm gọi hàm.

## Histograms {#histograms}

`prom-client` cho phép bạn thiết lập các bucket riêng cho từng histogram. Thay vào đó, `titan-metrics` áp dụng một tập bucket **dùng chung cho toàn registry**: `recordTyped('histogram', …)` ghi nhận theo các bucket đã cấu hình của registry (một tập mặc định trừ khi registry được khởi tạo với mảng `buckets` tùy chỉnh) — không có tham số bucket cho từng lần gọi.

Từ năm đến mười bucket thường là hợp lý. Mỗi bucket là một chuỗi thời gian riêng biệt, vì vậy chia quá nhiều bucket sẽ gây tốn kém thực sự.

## Chỉ số mặc định {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (registry do module quản lý; không cần truyền gì) |
| heap / RSS / CPU / uptime      | Được bao gồm qua `collection.process`; lấy mẫu theo `collection.interval` (mặc định 5s). Độ trễ event-loop / GC / FD không được tích hợp sẵn. |

## Lưu trữ bền vững — phần mà `prom-client` không có {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` đẩy các mẫu dữ liệu xuống backend lưu trữ theo chu kỳ cố định 5s. Điều này cho phép thực hiện truy vấn ngay từ bên trong ứng dụng của bạn:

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
- **Logic tự giảm tải** đọc trực tiếp các chỉ số của chính nó.
- **Lịch sử SQL dùng chung** bằng cách cung cấp `PostgresMetricsStorage` với kết nối Kysely và schema thuộc quyền quản lý của ứng dụng. `storage.type` không phải là URL hay thiết lập nhân bản tự động toàn cụm.

Backend `'memory'` có giới hạn dung lượng và không bền vững. Nó vẫn tiêu thụ CPU và bộ nhớ; giới hạn vòng đệm của nó không giới hạn cardinality nhãn của registry độc lập.

## Những điểm khác biệt {#whats-different}

- **Tách biệt registry và lịch sử.** DI cung cấp một service cho module; phía gọi cũng có thể khởi tạo các thực thể `MetricsRegistry` độc lập. `appName` không tạo namespace cho registry hay gắn lại nhãn cho các mẫu tùy chỉnh.
- **`recordTyped` thay cho các builder định kiểu sẵn.** Ít dài dòng hơn, ít đối tượng phải khai báo trước hơn, nhưng bạn mất đi sự đảm bảo tại thời điểm biên dịch rằng tập nhãn khớp với khai báo.
- **Decorator `@Metrics()`** tự động gắn đo lường cho một phương thức Netron với bộ chỉ số cố định `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total`. Nó chỉ nhận một chuỗi nhãn phương thức tùy chọn và yêu cầu `attachMetricsService`. Nó chỉ ghi vào các chỉ số của registry, không ghi vào lịch sử. `collection.rpc: true` không tự cài đặt decorator hay middleware này.

## Xem thêm {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — tài liệu tham khảo đầy đủ
- [Thực hành tốt / Khả năng quan sát](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — cơ chế lưu-và-chuyển-tiếp cho các triển khai ngoại tuyến/biên
