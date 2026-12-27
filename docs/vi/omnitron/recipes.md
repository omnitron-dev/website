---
sidebar_position: 13
id: "vi/omnitron/recipes"
slug: "/vi/docs/omnitron/recipes"
title: "Công thức mẫu"
description: "Các giải pháp từng bước cho những mô hình đa tiến trình phổ biến."
locale: "vi"
canonicalId: "omnitron/recipes"
canonicalSha256: "fd7e9ee1228310f4"
---

# Công thức mẫu {#recipes}

Các mẫu thiết kế sẵn dùng để sao chép và tùy chỉnh cho những mô hình vận hành thường gặp trong môi trường production. Mỗi công thức trình bày cấu trúc liên kết, cấu hình `defineSystem` hiện thực hóa mô hình đó và những điểm cần lưu ý.

Tên gọi trong các ví dụ đều mang tính tổng quát: hãy thay thế bằng tên phù hợp với nghiệp vụ của bạn.

## 1. Fan-in dựa trên stream (thu thập → tổng hợp → phục vụ) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Khi nào nên dùng:** dữ liệu thời gian thực đổ về liên tục từ nhiều nguồn bên ngoài (websocket sàn giao dịch, cảm biến IoT, API đối tác); cần được tổng hợp trước khi lưu trữ và phục vụ.

### Cấu trúc liên kết {#topology}

```mermaid
flowchart LR
  Ext1[Exchange A WS] -->|tick| C
  Ext2[Exchange B WS] -->|tick| C
  Ext3[Exchange C WS] -->|tick| C

  subgraph App["App: market"]
    C[collector<br/>process]
    SA[stream-aggregator<br/>process]
    O1[ohlcv-aggregator #1]
    O2[ohlcv-aggregator #2]
    H[http<br/>process]
  end

  C -- Redis stream XADD --> RS[(Redis Stream:<br/>raw.ticks)]
  RS -- XREADGROUP --> SA
  SA -- VWAP + write --> DB[(Postgres)]
  SA -- publish --> Cache[(Redis cache)]

  H -- @Cron triggers --> O1
  H -- @Cron triggers --> O2
  O1 -- candle compute --> DB
  O2 -- candle compute --> DB

  Browser -- REST/RPC --> H
  H -- read --> DB
  H -- read --> Cache
```

Bốn `IProcessEntry`, mỗi thành phần đảm nhiệm một vai trò riêng biệt:

- **`collector`** — một tiến trình duy nhất giữ toàn bộ các kết nối WS ra bên ngoài và đẩy các raw tick vào một Redis stream. Chạy đơn thực thể (bạn không muốn N pod cùng mở kết nối WS tới một sàn giao dịch giống nhau).
- **`stream-aggregator`** — đọc dữ liệu từ stream, tính toán VWAP / tổng hợp theo từng mã giao dịch, ghi vào Postgres + cache. Chạy đơn thực thể kèm consumer group giúp bạn dễ dàng mở rộng theo chiều ngang sau này bằng cách thêm thực thể.
- **`ohlcv-aggregator`** — tạo nến giao dịch tốn nhiều CPU (5m / 1h / 1d). Cụm gồm N worker với cơ chế cân bằng tải P2C.
- **`http`** — API đọc công khai + các trigger `@Cron` điều phối công việc tới cụm ohlcv thông qua `topology.access`.

### `defineSystem` {#definesystem}

```typescript
export default defineSystem({
  name: 'market',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      transports: { http: { port: 3003, host: '0.0.0.0', cors: true } },
      topology: { access: ['OhlcvAggregatorWorker'] },   // ← consume sibling
      hooks: { afterCreate: wireAuth },
    },
    {
      name: 'collector',
      module: './workers/collector.module.js',
      health: { enabled: true, interval: 15_000, timeout: 10_000 },
    },
    {
      name: 'stream-aggregator',
      module: './workers/stream-aggregator.module.js',
      health: { enabled: true, interval: 15_000, timeout: 5_000 },
    },
    {
      name: 'ohlcv-aggregator',
      module: './workers/ohlcv-aggregator.module.js',
      instances: 2,
      health: { enabled: true, interval: 30_000, timeout: 5_000 },
      topology: { expose: true },                        // ← exposed for siblings
    },
  ],
  shutdown: { priority: 20, timeout: 15_000, drainConnections: true },
});
```

Quá trình dừng (drain) diễn ra theo thứ tự ngược lại của quan hệ phụ thuộc: http ngừng nhận request trước, sau đó ohlcv hoàn tất các nến đang xử lý, tiếp theo các aggregator xử lý nốt dữ liệu còn tồn trong stream, cuối cùng collector đóng các kết nối WS.

### Tại sao dùng Redis streams (thay vì pub/sub)? {#why-redis-streams-not-pubsub}

- **Độ bền vững** — XADD lưu trữ bền vững; các subscriber có thể ngắt kết nối và tiếp tục đọc từ ID đã ack gần nhất.
- **Consumer groups** — nhiều pod aggregator có thể chia nhau xử lý công việc với đảm bảo giao nhận ít nhất một lần (at-least-once).
- **Phát lại (Replay)** — dễ dàng gỡ lỗi bằng cách chạy lại aggregator từ một stream ID trước đó.

Pub/sub hoạt động theo kiểu bắn-rồi-quên (fire-and-forget) — phù hợp để làm mới cache, nhưng không phù hợp cho dữ liệu thô mà bạn không thể để mất.

### Những điểm cần lưu ý {#gotchas}

- **Tiến trình collector đơn lẻ.** Nếu bạn mở rộng collector lên `instances: 2`, cả hai sẽ cùng kết nối tới một sàn giao dịch — kết quả là bạn sẽ chạm giới hạn tần suất (rate limit) hoặc nhận về các tick trùng lặp.
- **Tồn đọng stream.** Nếu aggregator xử lý không kịp, XADD cuối cùng sẽ thất bại hoặc stream phình to không kiểm soát. Hãy giám sát độ dài stream (`XLEN`) và đặt giới hạn cắt bớt `MAXLEN ~` ở phía producer.
- **Xung đột consumer-group ID khi rolling restart.** Hãy sử dụng consumer ID ổn định để quá trình cân bằng lại (rebalancing) diễn ra suôn sẻ. Omnitron tự động truyền `OMNITRON_APP_NAME` (cùng với `OMNITRON_PROJECT` / `OMNITRON_STACK` trong chế độ stack) vào mọi tiến trình được quản lý — hãy tạo consumer ID từ các biến này thay vì một giá trị ngẫu nhiên mỗi lần khởi động. (Không có biến `OMNITRON_INSTANCE_ID` cho từng thực thể; các thực thể trong pool không thể định danh riêng lẻ qua biến môi trường, đó cũng là một lý do khác để giữ các stream consumer ở dạng đơn thực thể tại đây.)

## 2. Worker pool xử lý CPU-bound với cân bằng tải P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Khi nào nên dùng:** các luồng request cần thực hiện tác vụ tốn nhiều CPU (biến đổi hình ảnh, chuyển mã video, tạo bằng chứng ZK, suy luận ML, tổng hợp nến).

### Cấu trúc liên kết {#topology-1}

```mermaid
flowchart LR
  HTTP[http process<br/>request thread]
  HTTP -- queryInterface<br/>'topology:Worker' --> Pool
  subgraph Pool["Worker pool"]
    W1[worker #1]
    W2[worker #2]
    W3[worker #3]
  end
  Pool -- power-of-two-choices<br/>pick least-busy of 2 random --> Selected
  Selected --> Compute[CPU work]
  Compute --> HTTP
```

### `defineSystem` {#definesystem-1}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['ImageTransformWorker'] },
  },
  {
    name: 'image-transform',
    module: './workers/image-transform.module.js',
    instances: 4,                          // 4 forks — one CPU core each
    health: { enabled: true, interval: 30_000, timeout: 5_000 },
    topology: { expose: true },            // exposed to siblings
    // Optional autoscaling — pool resizes between 4 and 8:
    scaling: { strategy: 'auto', maxInstances: 8, targetCPU: 70 },
  },
]
```

Bộ cân bằng tải của trình điều phối sử dụng thuật toán **power-of-two-choices**: chọn ngẫu nhiên 2 worker và điều phối tới worker ít tải hơn. Chi phí tính toán thấp, độ cân bằng gần như tối ưu — vượt trội hơn hẳn round-robin khi tải phân bố không đều.

### Gọi đến pool {#calling-the-pool}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

const TRANSFORM_POOL_TOKEN = createToken<ImageTransformWorker>('topology:ImageTransformWorker');

@Injectable()
class ImageService {
  constructor(@Inject(TRANSFORM_POOL_TOKEN) private readonly pool: ImageTransformWorker) {}

  async transform(buffer: Buffer, opts: TransformOptions) {
    return this.pool.transform(buffer, opts);   // dispatches to least-busy
  }
}
```

### Những điểm cần lưu ý {#gotchas-1}

- **Các worker phải không lưu trạng thái (stateless) giữa các lần gọi.** Cơ chế điều phối của pool chọn bất kỳ worker nào — nếu một request lưu trạng thái trong bộ nhớ của worker để dùng cho request kế tiếp, dữ liệu sẽ bị sai lệch.
- **Chi phí khởi động nặng trên mỗi worker.** N tiến trình fork đồng nghĩa với N bản sao của mọi module nội bộ — Sharp / Tensorflow / v.v. sẽ tiêu tốn RAM theo tỷ lệ thuận. Hãy chọn giá trị `instances` phù hợp.
- **`topology.access` là bắt buộc.** Nếu thiếu nó, `queryInterface` trên worker service sẽ không trả về gì — tiến trình http sẽ âm thầm quay về xử lý ngay trong chính tiến trình đó và khiến bạn thắc mắc tại sao pool luôn nhàn rỗi.

## 3. Tác vụ kích hoạt theo lịch được điều phối tới pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Khi nào nên dùng:** tác vụ CPU định kỳ (tạo nến hàng đêm, tổng hợp báo cáo, làm ấm cache trước).

### Cấu trúc liên kết {#topology-2}

Bộ lập lịch chạy trong tiến trình http (hoặc bất kỳ tiến trình luôn bật nào); nó điều phối công việc tới một pool ngang hàng thông qua `topology`.

```typescript
// In the http process (which holds the scheduler):
@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron('0 */5 * * * *')                            // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron('0 0 * * * *')                              // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` được import từ `@omnitron-dev/titan-scheduler` (một package tách biệt với các decorator lõi của `@omnitron-dev/titan`). Dạng 6 trường được minh họa ở đây có thêm trường giây ở đầu; dạng 5 trường tiêu chuẩn cũng hoạt động bình thường.

Mô hình: **tiến trình luôn chạy giữ lịch biểu; pool thực thi công việc.** Cách này giúp event loop của http luôn phản hồi nhanh (nó chỉ điều phối) và cô lập pool khỏi lưu lượng request trực tiếp.

### Lưu ý — `instances > 1` trên máy chủ chạy bộ lập lịch {#gotcha--instances--1-on-the-scheduler-host}

Nếu chính tiến trình http cũng chạy dưới dạng một pool (`instances: 4`), `@Cron` sẽ kích hoạt 4 lần cho mỗi nhịp. Hãy chọn một trong hai cách sau:

- Chạy bộ lập lịch trong một tiến trình đơn thực thể riêng biệt, hoặc
- Dùng `titan-scheduler.persistence` kèm khóa phân tán để chỉ một thực thể duy nhất kích hoạt mỗi nhịp.

## 4. Ứng dụng WebSocket thời gian thực song song với HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Khi nào nên dùng:** bất kỳ ứng dụng nào phục vụ đồng thời cả RPC dạng request/response lẫn đẩy dữ liệu trực tiếp (chat, thông báo, bảng điều khiển).

### `defineSystem` {#definesystem-2}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  critical: true,
  transports: {
    http: {
      port: 3005, host: '0.0.0.0', cors: true,
      requestTimeout:    120_000,
      keepAliveTimeout:   65_000,
      headersTimeout:     70_000,
    },
    websocket: {
      port: 3006, host: '0.0.0.0', path: '/ws',
      keepAlive: { interval: 30_000, timeout: 10_000 },
    },
  },
  hooks: { afterCreate: wireAuth },
}],
```

Một tiến trình phục vụ cả hai giao thức truyền tải; client có thể dùng giao thức phù hợp với phiên làm việc của mình. Gateway sẽ định tuyến `/api/realtime/` tới `:3005` và `/ws/` tới `:3006`.

### Đoạn cấu hình Gateway {#gateway-snippet}

```nginx
upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

location /api/realtime/ {
  proxy_pass http://realtime_backend;
}

location /ws/ {
  proxy_pass http://realtime_ws;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_read_timeout 7d;
}
```

`proxy_read_timeout 7d` giúp các kết nối dài hạn tồn tại qua khoảng thời gian nhàn rỗi của gateway.

### Những điểm cần lưu ý {#gotchas-2}

- **Xác thực trên WS** chỉ chạy trên **request upgrade** ban đầu. Đóng và mở lại kết nối WS sau khi xoay vòng token là cách an toàn nhất — đừng cố xác thực lại trên một socket đang mở.
- **Sticky session** khi mở rộng realtime ra nhiều pod. Hãy dùng sticky LB hoặc định tuyến theo giá trị băm của user-id.
- **Không dùng chung cổng `realtime` và `http` giữa các pod.** Kết nối WS bắt buộc phải đi đúng vào pod đang giữ socket của người dùng đó.

## 5. Pipeline nạp tiền / tất toán nhiều bước {#5-multi-step-deposit--settlement-pipeline}

**Khi nào nên dùng:** các luồng xử lý trải qua nhiều tiến trình / hệ thống bên ngoài (xử lý thanh toán, các bước chuỗi cung ứng, pipeline ML nhiều giai đoạn).

### Cấu trúc liên kết {#topology-3}

```mermaid
flowchart LR
  External[External daemon] -->|polled| Worker
  subgraph App["App: ledger"]
    HTTP[http process<br/>RPC + scheduler]
    Worker[deposit-worker<br/>process]
  end
  Worker -- ACID transaction --> DB[(Postgres)]
  Worker -- enqueue notification --> Q[(Redis queue)]
  Q --> NotifyWorker[notification consumer]
```

### `defineSystem` {#definesystem-3}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    critical: true,
    transports: { http: { port: 3004 } },
    hooks: {
      afterCreate: async (app) => {
        await wireAuth(app);
        // Eager-load wallet providers so first request doesn't pay cold start:
        await app.container.resolveAsync(WALLET_PROVIDER_A);
        await app.container.resolveAsync(WALLET_PROVIDER_B);
        // Hot-reload runtime settings (commission rate, escrow days):
        const settings = await app.container.resolveAsync(RUNTIME_SETTINGS);
        await settings.loadAndApply();
      },
    },
  },
  {
    name: 'deposit-worker',
    module: './workers/deposit-worker.module.js',
    critical: false,
    startupTimeout: 120_000,         // wallet RPC warm-up takes time
    health: { enabled: true, interval: 30_000 },
  },
],
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },
```

Worker được đặt `critical: false` — sự vắng mặt của nó không làm sập toàn bộ daemon. Các giao dịch nạp thất bại được ghi nhận qua metrics và thử lại ở lượt kiểm tra tiếp theo.

### Tại sao cần tiến trình worker riêng biệt? {#why-a-separate-worker-process}

- **Cô lập sự cố.** Một bản ghi mempool lỗi chỉ làm sập worker chứ không làm gián đoạn giao diện http.
- **Khả năng quan sát độc lập.** Log của worker có thể lọc riêng biệt; các metric được gắn nhãn theo từng worker.
- **Tự do khởi động lại.** Lệnh `omnitron restart deposit-worker` khởi động lại riêng worker mà không làm gián đoạn API.

## 6. Lưu trữ đối tượng kèm biến đổi hình ảnh {#6-object-storage-with-image-transforms}

**Khi nào nên dùng:** bất kỳ dịch vụ nào phục vụ tệp phương tiện do người dùng tải lên và áp dụng các phép biến đổi theo yêu cầu (thay đổi kích thước, chuyển đổi định dạng, đóng dấu bản quyền).

### Cấu trúc liên kết {#topology-4}

```mermaid
flowchart LR
  Browser -->|GET /render/image/...| HTTP
  subgraph App["App: media"]
    HTTP[http process<br/>3002]
    TW[transform-worker pool<br/>3 instances]
  end
  HTTP -- objectService.get --> S3[(S3-compatible)]
  HTTP -- topology dispatch --> TW
  TW -- Sharp pipeline --> CDN[(transform cache)]
  CDN --> Browser
```

### Route tùy chỉnh song song với RPC {#custom-route-alongside-rpc}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: {
    http: {
      port: 3002,
      requestTimeout: 300_000,             // big uploads
      maxRequestSize: '10gb',
    },
  },
  topology: { access: ['ImageTransformWorker'] },
  customRoutes: [{
    method: 'GET',
    pattern: '/render/image/*',
    handler: async (req: Request): Promise<Response | null> => {
      const url = new URL(req.url);
      if (!url.pathname.startsWith('/render/image/')) return null;

      const { bucketId, objectName } = parsePath(url.pathname);
      const opts = transformService.parseTransformOptions(url.searchParams);

      // SAME auth gate as the RPC path — no auth bypass.
      const bucket = await bucketService.get('default', bucketId);
      if (!bucket.public) {
        const token = extractBearer(req);
        if (!token) return new Response('Unauthorized', { status: 401 });
        const authCtx = await jwtService.verify(token);
        await bucketService.assertAccess(bucket, authCtx, 'read');
      }

      const out = await transformService.render(bucketId, objectName, opts);
      return new Response(out.stream, {
        headers: {
          'content-type':   out.mime,
          'cache-control':  'public, max-age=31536000, immutable',
          'etag':           out.etag,
        },
      });
    },
  }],
}]
```

### Những điểm cần lưu ý {#gotchas-3}

- **Các route tùy chỉnh có thể đi vòng qua cơ chế xác thực RPC.** Ví dụ trên gọi tường minh `assertAccess('read')`. Đừng bỏ sót bước này — thực tế từng có rất nhiều route "xem trước công khai" làm rò rỉ dữ liệu riêng tư.
- **`maxRequestSize: '10gb'`** là một trong số ít chỗ mà giá trị mặc định của Node không thực tế. Hãy cấu hình tường minh giá trị này.
- **Stream dữ liệu phản hồi.** Không nạp đệm ảnh đã biến đổi vào bộ nhớ; hãy pipe trực tiếp vào `Response.body`.

## 7. Cô lập dữ liệu theo từng tenant qua RLS {#7-per-tenant-data-isolation-via-rls}

**Khi nào nên dùng:** hệ thống SaaS đa tenant, trong đó một thực thể Postgres duy nhất lưu dữ liệu cho nhiều tenant và ứng dụng tự thực thi việc cô lập.

### Mô hình {#pattern}

```typescript
import { defineRLSSchema, filter } from '@kysera/rls';   // re-exported by @omnitron-dev/titan-database

// 1. Define the policy — policies are factory functions (filter / allow / validate),
//    and a filter returns a column-value object, not a raw sql`` fragment:
const schema = defineRLSSchema({
  users: {
    policies: [
      filter('read', ctx => ({ tenant_id: ctx.auth.tenantId })),
    ],
  },
});

// 2. Wire the RLS context wrapper
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),   // sets tenantId in AsyncLocalStorage
},

// 3. Repositories pick it up automatically. Inject the Kysely connection
//    directly with @InjectConnection() (DatabaseManager has no `.connection`
//    getter — it exposes `await db.getConnection()`):
@Injectable()
class UserRepository {
  constructor(@InjectConnection() private db: Kysely<Database>) {}

  async findAll() {
    return this.db.selectFrom('users').selectAll().execute();
    // Kysera RLS plugin auto-adds `WHERE tenant_id = $current_tenant`
  }
}
```

Mọi backend trong kiến trúc fan-out của bạn đều dùng **cùng một** wrapper thực thi — nhờ đó chính sách được áp dụng đồng nhất dù lời gọi đến qua http, websocket hay giao tiếp giữa các service.

### Bỏ qua RLS cho các thao tác quản trị {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` được thiết kế để gây chú ý rõ ràng — nó nổi bật trong các bản diff khi review code. Hãy tìm kiếm decorator này khi thực hiện kiểm toán bảo mật.

## 8. Chế độ bảo trì tải lại nóng (hot-reload) {#8-hot-reloadable-maintenance-mode}

**Khi nào nên dùng:** lịch bảo trì định kỳ, ứng phó sự cố khẩn cấp hoặc giảm tải có kiểm soát.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Khối Lua của gateway (xem [Thực hành tốt nhất](./best-practices.md#reverse-proxy-with-maintenance-mode-flag-in-redis)) đọc một cờ trong Redis ở mỗi request, được lưu đệm trong 1 giây. Bật/tắt cờ này từ bất kỳ giao diện vận hành nào — CLI, ứng dụng web, hoặc trực tiếp qua `redis-cli`.

```bash
# Enable maintenance
redis-cli SET platform:maintenance 1
# Disable
redis-cli DEL platform:maintenance
```

Không cần khởi động lại daemon, không cần cấu hình lại LB, chuyển đổi tức thì.

## 9. Bảng điều khiển vận hành định tuyến qua Onion {#9-onion-routed-operator-console}

**Khi nào nên dùng:** các giao diện vận hành nhạy cảm (ứng dụng web quản trị, bảng điều khiển xử lý sự cố) không nên có DNS / TLS công khai.

```typescript
infrastructure: {
  services: {
    gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    tor: {
      preset: 'tor',
      config: {
        hiddenServices: [
          { name: 'webapp', virtualPort: 80, target: 'host.docker.internal:9800' },
          { name: 'admin',  virtualPort: 80, target: 'host.docker.internal:8080' },
        ],
      },
    },
  },
},
```

`omnitron tor` in ra các địa chỉ `.onion` sau khi container tor khởi động xong (thường mất 30–90 giây). Các khóa được lưu trong một persistent volume; cùng một địa chỉ sẽ được giữ nguyên sau khi khởi động lại.

Phòng thủ theo chiều sâu — không thể thay thế cho RBAC, nhưng giúp loại bỏ hoàn toàn bề mặt vận hành khỏi tầm quét công khai.

## 10. Service mesh liên ứng dụng qua topology {#10-cross-app-service-mesh-via-topology}

**Khi nào nên dùng:** các ứng dụng cần gọi trực tiếp các service trong ứng dụng khác, thay vì chỉ giao tiếp qua hạ tầng dùng chung (cơ sở dữ liệu, hàng đợi).

```typescript
// app: ledger
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { access: ['PriceFeed'] },        // ← from a different app
  // ...
}]

// app: market — exposes PriceFeed
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { expose: true },                  // ledger can now resolve it
}]
```

Ở tầng dưới, Omnitron đăng ký `PriceFeed` trên Netron bus của daemon khi `market` khởi động. Tiến trình `http` của Ledger nhận được một proxy có cân bằng tải được inject thông qua DI dưới token `createToken('topology:PriceFeed')`.

Không cần URL, không cần code service discovery, không cần DNS — hoàn toàn mang tính khai báo.

## 11. Cơ sở dữ liệu riêng cho từng ứng dụng với hạ tầng dùng chung {#11-per-app-database-with-shared-infrastructure}

**Khi nào nên dùng:** các ứng dụng cần cô lập dữ liệu mà không làm phình to hạ tầng.

```jsonc
// apps/ledger/config/default.json
{
  "omnitron": {
    "database": true,        // ← shared Postgres, dedicated database
    "redis":    true,
    "services": { "notifications": true }
  }
}

// apps/media/config/default.json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       true
  }
}
```

Omnitron nhận thấy cả hai khai báo `database: true`, khởi tạo một container Postgres duy nhất, tạo cơ sở dữ liệu `ledger` và cơ sở dữ liệu `media` bên trong đó, rồi truyền biến `DATABASE_URL` riêng cho từng ứng dụng với đúng tên cơ sở dữ liệu tương ứng.

Mỗi ứng dụng đọc `DATABASE_URL` từ biến môi trường và hoàn toàn không biết đến sự tồn tại của ứng dụng kia. Việc sao lưu có thể nhắm vào một cơ sở dữ liệu mà không ảnh hưởng đến cơ sở dữ liệu còn lại.

## 12. Hot-reload dev với các dependency workspace dùng chung {#12-dev-hot-reload-with-shared-workspace-deps}

**Khi nào nên dùng:** một monorepo trong đó các ứng dụng và thư viện dùng chung được phát triển
cùng nhau từ mã nguồn.

Sử dụng các entry point mã nguồn với đường dẫn tương đối so với cấu hình dự án:

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

Trong `omnitron.stacks.json`:

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

Trình biên dịch bootstrap và trình đóng gói ứng dụng phải sử dụng cùng một chính sách
phân giải gói. Các entry point TypeScript trong workspace thuộc về đồ thị import đã biên dịch,
bao gồm cả các import tương đối và decorator của chúng. Các gói đã biên dịch trước
và module tích hợp sẵn của Node vẫn là external. Sau đó, Esbuild theo dõi các thay đổi
trong mã nguồn workspace được import và build lại ứng dụng bị ảnh hưởng; không cần thêm
trình theo dõi thư viện thứ hai cho các gói export trực tiếp từ mã nguồn.

Một thư viện dùng chung giữ quyền sở hữu đối với các dependency của chính nó. Nếu nó import
một gói đã biên dịch chỉ được khai báo trong thư viện đó, bản build runtime phải giữ nguyên
đúng cách phân giải và phiên bản đó. Các ứng dụng không nên lặp lại các dependency đó chỉ
để làm cho entry point phát triển được đóng gói tải lên được. Các bản build cục bộ được tạo ra
sẽ di chuyển theo bản cài đặt workspace; các bản lưu trữ phát hành sử dụng bao đóng dependency
đã được xác minh độc lập của riêng chúng.

Các ứng dụng bootstrap sử dụng đồ thị import này. `watch.directory`, `watch.include`
và `watch.ignore` cấu hình trình theo dõi hệ thống tệp cho các ứng dụng dựa trên lệnh;
việc thêm thư mục vào đó không mở rộng đồ thị import của một ứng dụng bootstrap. Một gói chỉ
export `dist` là một dependency đã biên dịch: chỉnh sửa `src` không được import của nó
không thể tự động build lại ứng dụng tiêu thụ.

Trước khi chấp nhận một thiết lập phát triển, hãy thay đổi một thư viện dùng chung trong một
fixture cô lập và xác minh cả việc đọc định nghĩa mới lẫn quá trình build lại ứng dụng. Một
bản build phát hành thành công tự nó không xác minh được đường dẫn mã nguồn này. Một owner
thường trú cũ hơn vẫn có thể dùng trình biên dịch định nghĩa không tương thích sau khi nâng cấp
backend. Hãy kiểm tra `omnitron backend status` và đánh giá đường dẫn mã nguồn của owner đó;
chỉ thay thế nó thông qua một quá trình chuyển đổi đã được rà soát nhằm bảo toàn các workload khác.

## 13. Triển khai hai cơ sở dữ liệu cho mỗi stack {#13-two-database-deploy-per-stack}

**Khi nào nên dùng:** chạy môi trường dev + staging trên cùng một máy chủ mà không
bị xung đột.

```typescript
stacks: {
  dev: {
    type: 'local',
    settings: {
      redisDbOffset:  0,
      portOffsets:    { postgres: 0,  redis: 0,  minio: 0  },
      containerPrefix: 'platform-dev',
    },
  },
  staging: {
    type: 'local',
    settings: {
      redisDbOffset:  5,
      portOffsets:    { postgres: 10, redis: 10, minio: 10 },
      containerPrefix: 'platform-staging',
    },
  },
}
```

Cả hai stack chạy song song với nhau. `omnitron stack start <project> dev`
chạy stack dev; tương tự cho staging. Chúng không chia sẻ trạng thái nào với nhau.

## 14. Bộ nhận webhook song song với RPC {#14-webhook-receiver-alongside-rpc}

**Khi nào nên dùng:** tích hợp với các dịch vụ bên thứ ba gửi đẩy
sự kiện (nhà cung cấp thanh toán, nền tảng git, thông báo SaaS).

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  customRoutes: [{
    method: 'POST',
    pattern: '/webhooks/payments',
    handler: async (req: Request): Promise<Response> => {
      // 1. Verify signature
      const body = await req.text();
      const sig  = req.headers.get('x-signature');
      if (!verifySignature(body, sig)) return new Response('unauthorized', { status: 401 });

      // 2. Idempotency
      const id = JSON.parse(body).id;
      if (await redis.exists(`webhook:processed:${id}`)) {
        return new Response('already processed', { status: 200 });
      }
      await redis.setex(`webhook:processed:${id}`, 86_400, '1');

      // 3. Hand off to a worker (no inline DB writes here)
      await queueClient.publish('payment.event', body);
      return new Response('ok', { status: 200 });
    },
  }],
}]
```

Mẫu thiết kế: **xác nhận nhanh, xử lý bất đồng bộ.** Các bên gửi webhook bên thứ ba
thường hết thời gian chờ rất nhanh (thường là 5 giây); phản hồi `200 OK`
trong vài mili-giây giúp bạn không bị đưa vào danh sách thử lại của họ.

## Xem thêm {#see-also}

- [Thực hành tốt nhất](./best-practices.md) — các mẫu thiết kế xuất hiện
  xuyên suốt mọi công thức
- [Cấu hình](./configuration.md) — mọi tùy chọn được sử dụng tại đây
- [Hạ tầng](./infrastructure.md) — cấp phát khai báo
- [Bộ điều phối](./orchestrator.md) — cách bộ điều phối vận hành tất cả những điều này
