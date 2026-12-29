---
sidebar_position: 13
id: "vi/omnitron/recipes"
slug: "/vi/docs/omnitron/recipes"
title: "Các giải pháp mẫu"
description: "Hướng dẫn từng bước cho các mô hình đa tiến trình phổ biến."
locale: "vi"
canonicalId: "omnitron/recipes"
canonicalSha256: "859339e7ecc5329c"
---

# Các giải pháp mẫu {#recipes}

Các mẫu thiết kế có thể sao chép và tùy biến cho những mô hình vận hành
thường gặp trong môi trường production. Mỗi giải pháp trình bày rõ
kiến trúc topology, cấu trúc `defineSystem` để hiện thực hóa, và những
điểm cần lưu ý quan trọng.

Các tên ví dụ được đặt mang tính tổng quát: hãy thay thế bằng tên phù
hợp với miền nghiệp vụ của bạn.

## 1. Hợp nhất luồng dữ liệu (ingest → aggregate → serve) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Khi nào nên dùng:** dữ liệu thời gian thực đổ về từ nhiều nguồn bên ngoài
(websocket sàn giao dịch, cảm biến IoT, API đối tác); cần tổng hợp trước
khi lưu trữ và phục vụ truy vấn.

### Kiến trúc topology {#topology}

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

Bốn `IProcessEntry`, mỗi tiến trình đảm nhận một vai trò riêng biệt:

- **`collector`** — một tiến trình duy nhất giữ toàn bộ kết nối WS bên ngoài
  và đẩy các bản ghi thô (raw ticks) vào Redis stream. Chạy đơn thực thể
  (bạn không muốn N pod cùng mở kết nối WS tới cùng một sàn giao dịch).
- **`stream-aggregator`** — tiêu thụ stream, tính toán VWAP / tổng hợp theo
  từng mã (per-symbol roll-ups), ghi vào Postgres + cache. Chạy đơn thực thể
  với consumer group giúp bạn dễ dàng mở rộng theo chiều ngang sau này bằng
  cách bổ sung thêm thực thể.
- **`ohlcv-aggregator`** — tác vụ tạo nến (5m / 1h / 1d) tiêu tốn nhiều CPU.
  Chạy dưới dạng pool gồm N worker với cân bằng tải P2C.
- **`http`** — API đọc công khai + các trigger `@Cron` điều phối công việc
  tới ohlcv pool thông qua `topology.access`.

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
  shutdown: { timeout: 15_000, drainConnections: true },
});
```

Các ứng dụng dừng theo thứ tự ngược lại của `dependsOn` (`defineSystem().shutdown.priority`
hiện chưa được `stopAll()` sử dụng), trong khi các tiến trình bên trong ứng dụng này
sẽ xả hết các kết nối và pool đang hoạt động trước khi thoát.

### Tại sao dùng Redis stream (thay vì pub/sub)? {#why-redis-streams-not-pubsub}

- **Độ bền vững** — XADD lưu trữ bền vững; các subscriber có thể ngắt kết nối
  và tiếp tục xử lý từ ID cuối cùng đã được xác nhận (ack).
- **Consumer group** — nhiều pod aggregator có thể chia sẻ công việc với cơ chế
  gửi ít nhất một lần (at-least-once delivery).
- **Phát lại (Replay)** — gỡ lỗi bằng cách chạy lại aggregator từ một stream ID
  trước đó.

Pub/sub hoạt động theo kiểu gửi-rồi-quên (fire-and-forget) — phù hợp cho việc
xóa cache (cache invalidation), nhưng không phù hợp cho dữ liệu thô mà bạn không
thể để mất.

### Lưu ý quan trọng {#gotchas}

- **Chỉ chạy một tiến trình collector.** Nếu bạn mở rộng collector lên `instances: 2`,
  cả hai sẽ cùng kết nối tới một sàn giao dịch — bạn sẽ bị dính giới hạn tần suất
  (rate limit) hoặc nhận dữ liệu trùng lặp.
- **Tồn đọng trên stream (Stream backlog).** Nếu aggregator xử lý không kịp, XADD
  cuối cùng sẽ thất bại hoặc stream sẽ phình to không giới hạn. Hãy giám sát độ dài
  stream (`XLEN`) và thiết lập ngưỡng cắt `MAXLEN ~` ở phía producer.
- **Xung đột consumer-group ID khi rolling restart.** Hãy dùng các consumer ID
  ổn định để quá trình cân bằng lại (rebalancing) diễn ra trơn tru. Omnitron tự động
  nạp `OMNITRON_APP_NAME` (cùng với `OMNITRON_PROJECT` / `OMNITRON_STACK` ở chế độ stack)
  vào mọi tiến trình được quản lý — hãy tạo consumer ID từ các biến này thay vì dùng
  giá trị ngẫu nhiên mỗi lần khởi động. (Không có biến `OMNITRON_INSTANCE_ID` riêng
  cho từng thực thể; các thực thể trong pool không thể định danh riêng qua biến môi trường,
  đây cũng là một lý do khác nên giữ stream consumer ở chế độ đơn thực thể tại đây.)

## 2. Worker pool tiêu tốn CPU với cân bằng tải P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Khi nào nên dùng:** các luồng xử lý yêu cầu cần nhiều tài nguyên CPU
(xử lý ảnh, chuyển mã video, tạo bằng chứng ZK, suy luận ML, tổng hợp nến).

### Kiến trúc topology {#topology-1}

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
chọn ngẫu nhiên 2 worker, điều phối tới worker ít tải hơn. Chi phí tính toán
thấp nhưng đạt độ cân bằng gần tối ưu — vượt trội hơn round-robin khi tải
phân bố không đều.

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

### Lưu ý quan trọng {#gotchas-1}

- **Worker phải phi trạng thái (stateless) giữa các lần gọi.** Việc điều phối
  tới pool có thể chọn bất kỳ worker nào — nếu một yêu cầu lưu trạng thái trong
  bộ nhớ của worker cho lần gọi kế tiếp, dữ liệu sẽ bị sai lệch.
- **Chi phí khởi động nặng cho mỗi worker.** Tạo N nhánh (fork) đồng nghĩa với N
  bản sao của mọi module nội bộ tiến trình — Sharp / Tensorflow / v.v. sẽ tiêu tốn
  RAM tương ứng theo số lượng. Hãy chọn `instances` với kích thước hợp lý.
- **`topology.access` là bắt buộc.** Nếu thiếu khai báo này, `queryInterface` trên
  service của worker sẽ không trả về gì — tiến trình http sẽ âm thầm quay về xử lý
  trực tiếp trong tiến trình và bạn sẽ tự hỏi tại sao cả pool lại nhàn rỗi.

## 3. Tác vụ theo lịch trình điều phối tới worker pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Khi nào nên dùng:** các tác vụ CPU định kỳ (tạo nến hàng đêm, tổng hợp
báo cáo, làm nóng cache trước).

### Kiến trúc topology {#topology-2}

Bộ lập lịch chạy trong tiến trình http (hoặc bất kỳ tiến trình luôn bật nào);
nó điều phối công việc tới một pool cùng ứng dụng thông qua `topology`.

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

`@Cron` được import từ `@omnitron-dev/titan-scheduler` (một package tách biệt
với các decorator lõi trong `@omnitron-dev/titan`). Dạng 6 trường như trên bao
gồm trường giây ở đầu; dạng 5 trường tiêu chuẩn cũng hoạt động bình thường.

Mô hình chuẩn: **tiến trình luôn bật giữ lịch trình; các pool thực thi công việc.**
Cách này giúp event loop của http luôn phản hồi nhanh (chỉ làm nhiệm vụ điều phối)
và tách biệt pool khỏi lưu lượng request thông thường.

### Lưu ý — `instances > 1` trên tiến trình chạy scheduler {#gotcha--instances--1-on-the-scheduler-host}

Nếu bản thân tiến trình http cũng chạy dưới dạng pool (`instances: 4`), thì
`@Cron` sẽ kích hoạt gấp 4 lần mỗi nhịp. Hãy chọn một trong hai cách:

- Chạy scheduler trong một tiến trình đơn thực thể chuyên biệt, hoặc
- Sử dụng `titan-scheduler.persistence` với khóa phân tán (distributed lock)
  để chỉ một thực thể kích hoạt ở mỗi nhịp.

## 4. Ứng dụng WebSocket thời gian thực song song với HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Khi nào nên dùng:** bất kỳ ứng dụng nào vừa phục vụ RPC request/response
vừa đẩy dữ liệu trực tiếp (chat, thông báo, bảng điều khiển).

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

Một tiến trình phục vụ cả hai giao thức truyền tải; client có thể dùng loại
nào phù hợp với mô hình phiên của mình. Gateway sẽ định tuyến `/api/realtime/`
tới `:3005` và `/ws/` tới `:3006`.

### Cấu hình Gateway {#gateway-snippet}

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

`proxy_read_timeout 7d` giúp các kết nối tồn tại lâu không bị gateway ngắt
khi nhàn rỗi.

### Lưu ý quan trọng {#gotchas-2}

- **Xác thực trên WS** chỉ chạy ở **yêu cầu nâng cấp kết nối (upgrade request)**.
  Đóng và mở lại WS sau khi xoay vòng token (token rotation) là cách an toàn
  nhất — đừng cố gắng xác thực lại trên một socket đang mở.
- **Sticky session** khi mở rộng dịch vụ realtime ra nhiều pod. Hãy dùng
  sticky LB hoặc định tuyến theo hàm băm user-id.
- **Không dùng chung cổng `realtime` và `http` giữa các pod.** Kết nối WS
  cần đi đúng tới pod đang nắm giữ socket của người dùng.

## 5. Pipeline nạp tiền / tất toán nhiều bước {#5-multi-step-deposit--settlement-pipeline}

**Khi nào nên dùng:** các quy trình trải dài qua nhiều tiến trình / hệ thống
bên ngoài (xử lý thanh toán, các bước chuỗi cung ứng, pipeline ML nhiều giai đoạn).

### Kiến trúc topology {#topology-3}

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
shutdown: { timeout: 10_000, drainConnections: true },
```

Worker được đặt `critical: false` — việc nó ngừng hoạt động không làm sập
toàn bộ daemon. Các giao dịch nạp lỗi sẽ được ghi nhận qua metrics và thử lại
ở chu kỳ poll tiếp theo.

### Tại sao nên tách riêng tiến trình worker? {#why-a-separate-worker-process}

- **Cô lập sự cố (Crash isolation).** Một bản ghi mempool lỗi chỉ làm sập worker,
  không ảnh hưởng tới bề mặt http; cơ chế tự khởi động lại khi lỗi sẽ khôi phục
  riêng `deposit-worker` mà không cần khởi động lại `http`.
- **Khả năng quan sát độc lập.** Log của worker có thể lọc riêng; metrics được
  gắn nhãn theo từng worker.
- **Tải lại ứng dụng luân phiên (Rolling app reload).** `omnitron reload ledger`
  khởi động lại tuần tự từng tiến trình con thông qua `ProcessSupervisor` (lưu ý
  rằng `omnitron restart <app>` nhắm tới tên ứng dụng cấp cao đã đăng ký như `ledger`,
  không phải tên từng tiến trình con riêng lẻ).

## 6. Lưu trữ đối tượng kết hợp xử lý biến đổi ảnh {#6-object-storage-with-image-transforms}

**Khi nào nên dùng:** bất kỳ dịch vụ nào phục vụ tệp media do người dùng tải lên,
có áp dụng biến đổi theo yêu cầu (thay đổi kích thước, chuyển đổi định dạng, đóng dấu bản quyền).

### Kiến trúc topology {#topology-4}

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

### Custom route song song với RPC {#custom-route-alongside-rpc}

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

### Lưu ý quan trọng {#gotchas-3}

- **Các custom route có thể bỏ qua bước xác thực RPC.** Ví dụ trên gọi tường minh
  `assertAccess('read')`. Đừng bỏ qua bước này — lịch sử từng ghi nhận rất nhiều
  route "xem trước công khai" làm rò rỉ dữ liệu riêng tư.
- **`maxRequestSize: '10gb'`** là một trong số ít chỗ mà giá trị mặc định của Node
  không phù hợp thực tế. Hãy cấu hình tường minh giá trị này.
- **Stream dữ liệu phản hồi.** Đừng nạp toàn bộ ảnh đã biến đổi vào bộ nhớ đệm;
  hãy pipe trực tiếp sang `Response.body`.

## 7. Cô lập dữ liệu theo tenant bằng RLS {#7-per-tenant-data-isolation-via-rls}

**Khi nào nên dùng:** SaaS đa tenant, trong đó một thực thể Postgres lưu trữ
dữ liệu của nhiều tenant và ứng dụng chịu trách nhiệm thực thi việc cô lập.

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

Mỗi backend trong cấu trúc fan-out của bạn đều sử dụng **cùng một** lớp bọc
lời gọi — nhờ đó chính sách được thực thi đồng nhất bất kể yêu cầu đến qua
http, websocket hay giao tiếp giữa các service.

### Bỏ qua RLS cho các tác vụ quản trị {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` được thiết kế để dễ nhận biết — nó hiện rõ trong các bản diff
khi review code. Hãy tìm kiếm decorator này khi thực hiện kiểm tra bảo mật (audit).

## 8. Chế độ bảo trì có thể tải lại nóng {#8-hot-reloadable-maintenance-mode}

**Khi nào nên dùng:** bảo trì theo lịch trình, xử lý sự cố khẩn cấp, hoặc
giảm tải có kiểm soát (graceful degradation).

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Đối với các khung thời gian bảo trì do stack quản lý, hãy dùng lệnh bảo trì
tích hợp sẵn của stack (hoặc xuất bản `[{ "path": "/", "deny": 503 }]` thông qua
[ingress công khai do host quản lý](./infrastructure.md#host-owned-public-ingress) để
tạm giữ một tenant mà không ảnh hưởng tới các tenant khác):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Không cần khởi động lại daemon, không cần cấu hình lại LB, chuyển trạng thái tức thì.

## 9. Bảng điều khiển vận hành định tuyến qua mạng Onion {#9-onion-routed-operator-console}

**Khi nào nên dùng:** các giao diện vận hành nhạy cảm (ứng dụng web quản trị,
bảng điều khiển xử lý sự cố) không nên phơi bày DNS / TLS công khai.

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

`omnitron tor` sẽ in ra các địa chỉ `.onion` sau khi container tor khởi tạo
xong (thường mất 30–90 giây). Các khóa được lưu trong persistent volume; địa
chỉ cũ vẫn được giữ nguyên sau khi khởi động lại.

Đây là lớp phòng thủ theo chiều sâu — không thay thế cho RBAC, nhưng giúp loại
bỏ hoàn toàn bề mặt vận hành khỏi tầm quét công khai trên internet.

## 10. Lưới tiến trình nội bộ ứng dụng qua topology {#10-cross-app-service-mesh-via-topology}

**Khi nào nên dùng:** tách một ứng dụng thành các tiến trình chuyên biệt (ví dụ:
một tiến trình HTTP gateway và một worker pool có khả năng mở rộng) để gọi tới
các service Netron của nhau mà không cần cấu hình thủ công URL hay cổng.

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

Ở tầng dưới, Omnitron tạo ra một namespace Netron riêng tư và Unix socket
(`rpc.sock`) cho lần khởi chạy ứng dụng này. Tiến trình `http` nhận được một
proxy có cân bằng tải được inject thông qua DI dưới token `createToken('topology:PriceFeed')`.

:::note{title="Ranh giới ứng dụng"}
`topology.expose` và `topology.access` chỉ phân giải **trong phạm vi một lần
khởi chạy ứng dụng duy nhất** (`ApplicationTopology` cô lập bus của từng ứng
dụng — xem [cô lập service theo ứng dụng](./topology.md#application-service-isolation)).
Để gọi một service được lưu trữ bởi một ứng dụng *khác*, hãy kết nối tường minh
qua điểm cuối HTTP/WebSocket Netron đã cấu hình (`netron.connect(...)`) hoặc
chia sẻ dữ liệu thông qua hạ tầng dùng chung.
:::

## 11. Cơ sở dữ liệu riêng từng ứng dụng trên hạ tầng dùng chung {#11-per-app-database-with-shared-infrastructure}

**Khi nào nên dùng:** các ứng dụng cần cô lập dữ liệu nhưng không muốn
phân mảnh hạ tầng quá mức.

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

Omnitron nhận diện cả hai khai báo `database: true`, khởi tạo một container
Postgres duy nhất, tạo cơ sở dữ liệu `ledger` và cơ sở dữ liệu `media` bên
trong đó, rồi nạp biến `DATABASE_URL` riêng cho từng ứng dụng với đúng tên
cơ sở dữ liệu tương ứng.

Mỗi ứng dụng chỉ đọc `DATABASE_URL` từ biến môi trường của mình và hoàn toàn
không biết tới sự tồn tại của ứng dụng kia. Việc sao lưu có thể nhắm vào một
cơ sở dữ liệu mà không đụng chạm tới cơ sở dữ liệu còn lại.

## 12. Hot-reload trong quá trình phát triển với các dependency workspace dùng chung {#12-dev-hot-reload-with-shared-workspace-deps}

**Khi nào sử dụng:** một monorepo nơi các ứng dụng và thư viện dùng chung được phát triển
cùng nhau trực tiếp từ mã nguồn.

Sử dụng các điểm vào mã nguồn (source entry point), với đường dẫn tương đối so với cấu hình dự án:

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
bao gồm cả các import tương đối và decorator của chúng. Các gói đã biên dịch trước
và module tích hợp sẵn của Node vẫn giữ ở trạng thái external. Sau đó, Esbuild sẽ
theo dõi các thay đổi đối với mã nguồn workspace được import và build lại ứng dụng
bị ảnh hưởng; không cần thêm watcher thứ hai cho thư viện đối với các gói export từ mã nguồn.

Thư viện dùng chung giữ quyền sở hữu đối với các dependency của chính nó. Nếu thư viện
import một gói đã biên dịch chỉ được khai báo trong thư viện đó, bản build runtime phải
giữ nguyên đúng cách phân giải và phiên bản đó. Các ứng dụng không cần phải khai báo lại
những dependency này chỉ để bản build phát triển đã đóng gói có thể nạp được. Các bản build
cục bộ được tạo ra sẽ di chuyển cùng với bản cài đặt workspace; các gói lưu trữ phát hành
(release archive) sử dụng tập đóng dependency (dependency closure) được kiểm chứng độc lập.

Các ứng dụng bootstrap sử dụng đồ thị import này. `watch.directory`, `watch.include`
và `watch.ignore` cấu hình trình theo dõi hệ thống tệp cho các ứng dụng chạy theo lệnh;
việc thêm thư mục vào đó không mở rộng đồ thị import của ứng dụng bootstrap. Một gói chỉ
export `dist` là một dependency đã biên dịch: chỉnh sửa phần `src` không được import của
nó sẽ không thể tự động build lại ứng dụng tiêu thụ.

Trước khi chấp nhận một thiết lập phát triển, hãy thay đổi một thư viện dùng chung trong
một fixture độc lập và kiểm tra cả việc đọc mới định nghĩa lẫn quá trình build lại ứng dụng.
Chỉ riêng một bản release build thành công không thể kiểm chứng luồng mã nguồn này. Một
resident owner cũ hơn vẫn có thể dùng trình biên dịch định nghĩa không tương thích sau khi
nâng cấp backend. Hãy kiểm tra `omnitron backend status` và xác nhận đường dẫn mã nguồn của
owner đó; chỉ thay thế nó thông qua một quá trình chuyển đổi đã được rà soát nhằm bảo toàn
các workload khác.

## 13. Triển khai hai cơ sở dữ liệu cho mỗi stack {#13-two-database-deploy-per-stack}

**Khi nào sử dụng:** chạy đồng thời môi trường dev + staging trên cùng một máy chủ mà không
gây xung đột.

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
chạy stack dev; tương tự cho staging. Chúng không dùng chung bất kỳ trạng thái nào.

## 14. Bộ tiếp nhận webhook song song với RPC {#14-webhook-receiver-alongside-rpc}

**Khi nào sử dụng:** tích hợp với các dịch vụ bên thứ ba đẩy sự kiện
về (nhà cung cấp thanh toán, nền tảng git, thông báo SaaS).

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

Mẫu thiết kế: **xác nhận nhanh, xử lý bất đồng bộ.** Các dịch vụ gửi webhook
bên thứ ba thường đặt timeout rất gắt (thường là 5 giây); việc phản hồi `200 OK`
trong vài mili-giây giúp bạn tránh bị đưa vào danh sách thử lại của họ.

## Xem thêm {#see-also}

- [Thực hành tốt nhất](./best-practices.md) — các mẫu thiết kế xuất hiện
  xuyên suốt mọi công thức
- [Cấu hình](./configuration.md) — mọi tùy chọn được sử dụng tại đây
- [Hạ tầng](./infrastructure.md) — cấp phát tài nguyên theo hướng khai báo
- [Trình điều phối](./orchestrator.md) — cách trình điều phối vận hành toàn bộ quy trình này
