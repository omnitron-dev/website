---
sidebar_position: 13
id: "vi/omnitron/recipes"
slug: "/vi/docs/omnitron/recipes"
title: "Các công thức mẫu"
description: "Giải pháp từng bước cho các mô hình đa tiến trình phổ biến."
locale: "vi"
canonicalId: "omnitron/recipes"
canonicalSha256: "39e272ea559e8a45"
---

# Các công thức mẫu {#recipes}

Các mẫu thiết kế có thể sao chép và điều chỉnh cho những hình thái vận hành
thường xuyên lặp lại trong môi trường production. Mỗi công thức trình bày
topology, cấu trúc `defineSystem` để hiện thực hóa nó và những điểm cần lưu ý
quan trọng.

Tên ví dụ được đặt tổng quát xuyên suốt tài liệu: hãy thay thế cho phù hợp với
nghiệp vụ của bạn.

## 1. Fan-in dựa trên stream (thu thập → tổng hợp → phục vụ) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Khi nào nên dùng:** dữ liệu thời gian thực đổ về từ nhiều nguồn bên ngoài
(websocket sàn giao dịch, cảm biến IoT, API đối tác); cần tổng hợp trước khi
lưu trữ và phục vụ.

### Mô hình topology {#topology}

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

Bốn `IProcessEntry`, mỗi thành phần đảm nhiệm một công việc riêng biệt:

- **`collector`** — một tiến trình duy nhất giữ toàn bộ kết nối WS bên ngoài
  và đẩy các tick thô vào một Redis stream. Chạy đơn thực thể (single instance)
  (bạn không muốn N pod cùng mở kết nối WS tới cùng một sàn giao dịch).
- **`stream-aggregator`** — tiêu thụ stream, tính toán VWAP / tổng hợp theo
  từng mã (per-symbol roll-ups), ghi vào Postgres + cache. Dùng một thực thể
  với consumer group cho phép bạn mở rộng theo chiều ngang về sau bằng cách
  thêm thực thể mới.
- **`ohlcv-aggregator`** — tạo nến (5m / 1h / 1d) tiêu tốn nhiều CPU. Nhóm
  gồm N worker sử dụng cân bằng tải P2C.
- **`http`** — API đọc công khai + các trigger `@Cron` điều phối công việc
  tới pool ohlcv thông qua `topology.access`.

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

Quá trình rút tải (drain) diễn ra theo thứ tự phụ thuộc ngược: http ngừng nhận
request trước, tiếp theo ohlcv hoàn tất các nến đang xử lý dở, sau đó các
aggregator xử lý cạn stream, và cuối cùng collector đóng các kết nối WS.

### Tại sao dùng Redis streams (thay vì pub/sub)? {#why-redis-streams-not-pubsub}

- **Độ bền (Durability)** — XADD lưu bền vững; các subscriber có thể ngắt kết
  nối và tiếp tục đọc lại từ id đã ack gần nhất.
- **Consumer groups** — nhiều pod aggregator có thể chia sẻ công việc với cơ
  chế giao nhận ít nhất một lần (at-least-once delivery).
- **Phát lại (Replay)** — gỡ lỗi bằng cách chạy lại một aggregator từ một
  stream id trước đó.

Pub/sub hoạt động theo kiểu bắn-và-quên (fire-and-forget) — phù hợp để làm mới
cache (cache invalidation), nhưng không phù hợp cho dữ liệu thô mà bạn không
thể để mất.

### Những điểm cần lưu ý {#gotchas}

- **Tiến trình collector đơn lẻ.** Nếu bạn scale collector lên `instances: 2`,
  cả hai sẽ kết nối tới cùng một sàn giao dịch — bạn sẽ chạm giới hạn tần suất
  (rate limit) hoặc nhận về các tick trùng lặp.
- **Tồn đọng trên stream (Stream backlog).** Nếu aggregator xử lý không kịp,
  XADD cuối cùng sẽ thất bại hoặc stream sẽ phình to không kiểm soát. Hãy giám
  sát độ dài stream (`XLEN`) và đặt ngưỡng cắt `MAXLEN ~` ở phía producer.
- **Xung đột ID consumer-group khi rolling restart.** Hãy sử dụng consumer ID
  ổn định để quá trình cân bằng lại (rebalancing) diễn ra trơn tru. Omnitron
  tiêm `OMNITRON_APP_NAME` (cùng `OMNITRON_PROJECT` / `OMNITRON_STACK` ở chế
  độ stack) vào mọi tiến trình được quản lý — hãy suy xuất consumer id từ các
  biến này thay vì dùng giá trị ngẫu nhiên mỗi lần khởi động. (Không có biến
  `OMNITRON_INSTANCE_ID` riêng cho từng instance; các instance trong pool không
  thể định danh riêng lẻ qua biến môi trường, đây cũng là một lý do khác để giữ
  các consumer đọc stream ở dạng single-instance tại đây.)

## 2. Worker pool hướng CPU với cân bằng tải P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Khi nào nên dùng:** các luồng request cần xử lý CPU nặng (biến đổi ảnh,
chuyển mã video, tạo bằng chứng ZK, suy luận ML, tổng hợp nến).

### Mô hình topology {#topology-1}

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

Bộ cân bằng tải của orchestrator sử dụng thuật toán **power-of-two-choices**:
chọn ngẫu nhiên 2 worker và điều phối tới worker ít tải hơn. Chi phí tính
toán thấp nhưng đạt độ cân bằng gần tối ưu — vượt trội hơn round-robin khi tải
bị lệch.

### Gọi tới pool {#calling-the-pool}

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

- **Worker phải phi trạng thái (stateless) giữa các lần gọi.** Việc điều phối
  tới pool sẽ chọn bất kỳ worker nào — nếu một request lưu trạng thái trong bộ
  nhớ của worker cho request tiếp theo, dữ liệu sẽ bị mất nhất quán.
- **Khởi động nặng trên mỗi worker.** N tiến trình fork đồng nghĩa với N bản
  sao của mọi module nội tiến trình — Sharp / Tensorflow / v.v. tiêu tốn RAM tỷ
  lệ thuận theo số lượng. Hãy chọn `instances` với kích thước phù hợp.
- **`topology.access` là bắt buộc.** Nếu thiếu nó, `queryInterface` tới
  service của worker sẽ không trả về gì — tiến trình http âm thầm quay về xử
  lý ngay trong tiến trình của mình và bạn sẽ tự hỏi tại sao cả pool lại nằm
  nhàn rỗi.

## 3. Tác vụ kích hoạt theo lịch điều phối tới pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Khi nào nên dùng:** các tác vụ CPU định kỳ (tạo nến hằng đêm, tổng hợp báo
cáo, làm ấm cache trước).

### Mô hình topology {#topology-2}

Scheduler chạy trong tiến trình http (hoặc bất kỳ tiến trình luôn bật nào);
nó điều phối công việc tới một pool đồng cấp thông qua `topology`.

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

`@Cron` được import từ `@omnitron-dev/titan-scheduler` (một package riêng biệt
với các decorator lõi của `@omnitron-dev/titan`). Dạng 6 trường hiển thị ở
đây bao gồm trường giây ở đầu; dạng 5 trường tiêu chuẩn cũng hoạt động bình
thường.

Mô hình: **các tiến trình luôn bật giữ lịch chạy; các pool thực thi công việc.**
Giữ cho event loop của http luôn phản hồi nhanh (vì nó chỉ điều phối) và cô
lập pool khỏi lưu lượng request trực tiếp.

### Lưu ý — `instances > 1` trên host chạy scheduler {#gotcha--instances--1-on-the-scheduler-host}

Nếu chính tiến trình http cũng chạy dưới dạng pool (`instances: 4`), `@Cron` sẽ
kích hoạt 4× cho mỗi nhịp (tick). Hãy chọn một trong hai cách:

- Chạy scheduler trong một tiến trình single-instance chuyên biệt, hoặc
- Dùng `titan-scheduler.persistence` kèm khóa phân tán (distributed lock) để
  chỉ có một instance thực thi mỗi nhịp.

## 4. Ứng dụng WebSocket thời gian thực song song với HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Khi nào nên dùng:** bất kỳ ứng dụng nào vừa phục vụ RPC dạng
request/response vừa đẩy dữ liệu trực tiếp (chat, thông báo, dashboard).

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

Một tiến trình phục vụ cả hai giao thức truyền tải; client có thể dùng giao
thức nào phù hợp với mô hình phiên của mình. Gateway định tuyến `/api/realtime/`
tới `:3005` và `/ws/` tới `:3006`.

### Đoạn cấu hình gateway {#gateway-snippet}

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

`proxy_read_timeout 7d` giúp các kết nối tồn tại lâu không bị ngắt khi gateway
ở trạng thái nhàn rỗi.

### Những điểm cần lưu ý {#gotchas-2}

- **Xác thực trên WS** chỉ chạy ở **request nâng cấp kết nối (upgrade request)**.
  Đóng và mở lại kết nối WS sau khi xoay vòng token (token rotation) là mô
  hình an toàn nhất — đừng cố gắng xác thực lại trên một socket đang sống.
- **Sticky session** khi mở rộng realtime ra nhiều pod. Hãy sử dụng sticky LB
  hoặc định tuyến theo giá trị băm của user-id.
- **Không dùng chung cổng `realtime` và `http` giữa các pod.** WS cần đi đúng
  tới pod đang giữ socket của người dùng.

## 5. Pipeline nạp tiền / thanh toán nhiều bước {#5-multi-step-deposit--settlement-pipeline}

**Khi nào nên dùng:** các quy trình trải dài qua nhiều tiến trình / hệ thống
bên ngoài (xử lý thanh toán, các bước chuỗi cung ứng, pipeline ML nhiều giai
đoạn).

### Mô hình topology {#topology-3}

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

Worker được cấu hình `critical: false` — sự vắng mặt của nó không làm sập
daemon. Các giao dịch nạp lỗi sẽ lộ diện qua metrics và được thử lại ở lần
poll tiếp theo.

### Tại sao cần một tiến trình worker riêng? {#why-a-separate-worker-process}

- **Cô lập sự cố (Crash isolation).** Một bản ghi mempool lỗi chỉ làm sập
  worker, không ảnh hưởng tới bề mặt http.
- **Khả năng quan sát độc lập.** Log của worker có thể lọc riêng biệt; metrics
  được gắn thẻ theo từng worker.
- **Tự do khởi động lại.** Lệnh `omnitron restart deposit-worker` khởi động lại
  worker mà không làm gián đoạn API.

## 6. Lưu trữ đối tượng kết hợp xử lý biến đổi ảnh {#6-object-storage-with-image-transforms}

**Khi nào nên dùng:** bất kỳ service nào phục vụ media do người dùng tải lên,
áp dụng các phép biến đổi theo yêu cầu (thay đổi kích thước, chuyển đổi định
dạng, đóng watermark).

### Mô hình topology {#topology-4}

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

- **Các route tùy chỉnh có thể bỏ qua xác thực RPC.** Ví dụ trên gọi tường
  minh `assertAccess('read')`. Đừng bỏ sót bước này — lịch sử có đầy rẫy
  những route "xem trước công khai" (public preview) làm rò rỉ dữ liệu riêng
  tư.
- **`maxRequestSize: '10gb'`** là một trong số ít chỗ mà giá trị mặc định của
  Node không thực tế. Hãy thiết lập nó một cách tường minh.
- **Stream dữ liệu phản hồi.** Đừng đệm toàn bộ ảnh đã biến đổi vào bộ nhớ;
  hãy pipe trực tiếp vào `Response.body`.

## 7. Cô lập dữ liệu theo từng tenant qua RLS {#7-per-tenant-data-isolation-via-rls}

**Khi nào nên dùng:** ứng dụng SaaS đa người thuê (multi-tenant) nơi một
instance Postgres chứa dữ liệu cho nhiều tenant và tầng ứng dụng thực thi
việc cô lập.

### Mô hình triển khai {#pattern}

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

Mọi backend trong mô hình fan-out của bạn đều dùng **cùng một** lớp bọc lời
gọi (invocation wrapper) — nhờ đó chính sách được thực thi đồng nhất bất kể
lời gọi đi qua http, websocket hay giữa các service với nhau.

### Bỏ qua RLS cho các tác vụ quản trị {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` được thiết kế để nổi bật — nó hiện rõ trong các bản diff khi
review code. Hãy tìm kiếm nó trong quá trình kiểm toán (audit).

## 8. Chế độ bảo trì tải lại nóng (hot-reload) {#8-hot-reloadable-maintenance-mode}

**Khi nào nên dùng:** thời gian ngừng hoạt động theo lịch, ứng phó sự cố khẩn
cấp hoặc giảm tải có kiểm soát (graceful degradation).

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Đối với các khung giờ bảo trì do stack quản lý, hãy dùng lệnh bảo trì tích hợp
của stack (hoặc xuất bản `[{ "path": "/", "deny": 503 }]` thông qua
[public ingress do host quản lý](./infrastructure.md#host-owned-public-ingress)
để tạm giữ một tenant mà không ảnh hưởng tới các tenant khác):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Không cần khởi động lại daemon, không cần cấu hình lại LB, chuyển trạng thái
tức thì.

## 9. Console vận hành định tuyến qua mạng Onion {#9-onion-routed-operator-console}

**Khi nào nên dùng:** các giao diện vận hành nhạy cảm (ứng dụng web quản trị,
dashboard xử lý sự cố) không nên có DNS công khai / TLS.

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

`omnitron tor` in ra các địa chỉ `.onion` sau khi container tor khởi tạo xong
(thường mất 30–90 giây). Các khóa nằm trong một persistent volume; cùng một
địa chỉ sẽ được giữ nguyên sau khi khởi động lại.

Phòng thủ theo chiều sâu — không thay thế cho RBAC, nhưng nó loại bỏ hoàn
toàn bề mặt vận hành khỏi tầm quét công khai.

## 10. Mạng lưới tiến trình nội bộ ứng dụng qua topology {#10-cross-app-service-mesh-via-topology}

**Khi nào nên dùng:** chia tách một ứng dụng thành các tiến trình chuyên biệt
(ví dụ: một tiến trình HTTP gateway và một worker pool có khả năng scale) để
chúng gọi tới các service Netron của nhau mà không cần cấu hình URL hay cổng
thủ công.

```typescript
// apps/trading/src/bootstrap.ts — one defineSystem({ ... })
processes: [
  // Worker pool exposes PriceFeed inside this application's private Netron bus:
  {
    name: 'market-worker',
    module: './market.module.js',
    instances: 2,
    topology: { expose: true },
  },
  // Sibling HTTP process receives a load-balanced proxy via DI:
  {
    name: 'http',
    module: './http.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['PriceFeed'] },
  },
]
```

Ở phía sau, Omnitron tạo một namespace Netron riêng và một Unix socket
(`rpc.sock`) cho lần khởi chạy ứng dụng này. Tiến trình `http` nhận được một
proxy cân bằng tải được tiêm qua DI dưới token `createToken('topology:PriceFeed')`.

:::note{title="Ranh giới ứng dụng"}
`topology.expose` và `topology.access` chỉ phân giải **bên trong một lần khởi
chạy ứng dụng duy nhất** (`ApplicationTopology` cô lập bus của từng ứng dụng —
xem [cô lập dịch vụ theo ứng dụng](./topology.md#application-service-isolation)).
Để gọi một service được host bởi một ứng dụng *khác*, hãy kết nối tường minh
qua endpoint Netron HTTP/WebSocket đã cấu hình của nó (`netron.connect(...)`)
hoặc chia sẻ dữ liệu thông qua hạ tầng.
:::

## 11. Cơ sở dữ liệu riêng cho từng ứng dụng trên hạ tầng dùng chung {#11-per-app-database-with-shared-infrastructure}

**Khi nào nên dùng:** các ứng dụng cần cô lập dữ liệu mà không muốn phát sinh
quá nhiều hạ tầng riêng lẻ.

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

Omnitron nhận thấy cả hai khai báo `database: true`, khởi tạo một container
Postgres duy nhất, tạo bên trong đó một cơ sở dữ liệu `ledger` và một cơ sở
dữ liệu `media`, rồi tiêm `DATABASE_URL` riêng cho từng ứng dụng với đúng tên
cơ sở dữ liệu tương ứng.

Mỗi ứng dụng đọc `DATABASE_URL` từ biến môi trường và hoàn toàn không biết
tới sự tồn tại của ứng dụng kia. Việc sao lưu (backup) có thể nhắm vào một cơ
sở dữ liệu mà không chạm tới cơ sở dữ liệu còn lại.

## 12. Hot-reload dev với các workspace dependency dùng chung {#12-dev-hot-reload-with-shared-workspace-deps}

**Khi nào sử dụng:** một monorepo nơi các ứng dụng và thư viện dùng chung được phát triển
cùng nhau từ mã nguồn.

Sử dụng các điểm vào mã nguồn, với đường dẫn tương đối so với cấu hình dự án:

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
phân giải gói. Các điểm vào workspace TypeScript thuộc về đồ thị import đã biên dịch,
bao gồm cả các import tương đối và decorator của chúng. Các gói đã biên dịch và các
mô-đun tích hợp sẵn của Node vẫn được giữ ở bên ngoài (external). Khi đó Esbuild sẽ
theo dõi các thay đổi đối với mã nguồn workspace được import và build lại ứng dụng bị
ảnh hưởng; không cần trình theo dõi thư viện thứ hai cho các gói xuất mã nguồn.

Một thư viện dùng chung giữ quyền sở hữu đối với các dependency của nó. Nếu nó import
một gói đã biên dịch chỉ được khai báo trong thư viện đó, bản build runtime phải giữ
nguyên đúng cách phân giải và phiên bản đó. Các ứng dụng không nên lặp lại các dependency
đó chỉ để làm cho một điểm vào dev đã đóng gói có thể nạp được. Các bản build cục bộ
được tạo ra sẽ di chuyển cùng bản cài đặt workspace; các gói lưu hành bản phát hành
sử dụng bao đóng dependency đã được xác minh độc lập của chúng.

Các ứng dụng bootstrap sử dụng đồ thị import này. `watch.directory`, `watch.include`
và `watch.ignore` cấu hình trình theo dõi hệ thống tệp cho các ứng dụng dựa trên lệnh;
việc thêm thư mục ở đó không mở rộng đồ thị import của một ứng dụng bootstrap. Một gói
chỉ xuất `dist` là một dependency đã biên dịch: việc chỉnh sửa phần `src` không được
import của nó không thể tự động build lại bên tiêu thụ.

Trước khi chấp nhận một thiết lập phát triển, hãy thay đổi một thư viện dùng chung trong
một fixture cô lập và xác minh cả việc đọc định nghĩa mới lẫn việc build lại ứng dụng.
Chỉ một bản build phát hành thành công thôi là chưa đủ để xác minh đường dẫn mã nguồn này.
Một tiến trình chủ thường trú cũ hơn vẫn có thể dùng trình biên dịch định nghĩa không tương
thích sau khi nâng cấp backend. Hãy kiểm tra `omnitron backend status` và thẩm định đường
dẫn mã nguồn của tiến trình chủ đó; chỉ thay thế nó thông qua một quá trình chuyển đổi được
rà soát nhằm bảo toàn các workload khác.

## 13. Triển khai hai cơ sở dữ liệu cho mỗi stack {#13-two-database-deploy-per-stack}

**Khi nào sử dụng:** chạy dev + staging trên cùng một máy chủ mà không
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
chạy stack dev; tương tự cho staging. Chúng không chia sẻ trạng thái với nhau.

## 14. Bộ nhận webhook song song với RPC {#14-webhook-receiver-alongside-rpc}

**Khi nào sử dụng:** tích hợp với các dịch vụ bên thứ ba đẩy sự kiện
(nhà cung cấp thanh toán, nền tảng git, thông báo SaaS).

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
thường timeout rất gắt (thường là 5 giây); phản hồi `200 OK` trong vài mili-giây
giúp bạn không bị đưa vào danh sách thử lại của họ.

## Xem thêm {#see-also}

- [Thực hành tốt nhất](./best-practices.md) — các mẫu xuất hiện
  xuyên suốt mọi công thức
- [Cấu hình](./configuration.md) — mọi tùy chọn được sử dụng tại đây
- [Hạ tầng](./infrastructure.md) — cấp phát tài nguyên theo khai báo
- [Trình điều phối](./orchestrator.md) — cách trình điều phối vận hành toàn bộ quy trình này
