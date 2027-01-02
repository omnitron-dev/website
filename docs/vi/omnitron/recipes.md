---
sidebar_position: 13
id: "vi/omnitron/recipes"
slug: "/vi/docs/omnitron/recipes"
title: "Các công thức mẫu"
description: "Hướng dẫn từng bước cho các mô hình đa tiến trình phổ biến."
locale: "vi"
canonicalId: "omnitron/recipes"
canonicalSha256: "46bd29a56229bd24"
---

# Các công thức mẫu {#recipes}

Các mẫu kiến trúc có thể sao chép và tùy biến cho những mô hình vận hành
thường gặp trong môi trường production. Mỗi công thức trình bày cấu trúc topology,
cách khai báo `defineSystem` để hiện thực hóa mô hình đó, cùng những điểm cần
lưu ý quan trọng.

Các tên ví dụ xuyên suốt tài liệu đều mang tính tổng quát: hãy thay thế cho phù
hợp với nghiệp vụ của bạn.

## 1. Stream-based fan-in (ingest → aggregate → serve) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Khi nào nên dùng:** dữ liệu thời gian thực đổ về liên tục từ nhiều nguồn bên
ngoài (WebSocket của sàn giao dịch, cảm biến IoT, API đối tác); cần tổng hợp
trước khi lưu trữ và phục vụ truy vấn.

### Topology {#topology}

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

Gồm bốn `IProcessEntry`, mỗi tiến trình đảm nhận một nhiệm vụ riêng biệt:

- **`collector`** — một tiến trình duy nhất giữ toàn bộ kết nối WS ra bên ngoài
  và đẩy các raw tick vào một Redis stream. Chạy đơn instance
  (bạn không muốn N pod cùng mở kết nối WS tới cùng một sàn giao dịch).
- **`stream-aggregator`** — đọc dữ liệu từ stream, tính toán VWAP /
  tổng hợp theo từng symbol, rồi ghi vào Postgres + cache. Chạy đơn
  instance với consumer group cho phép bạn mở rộng theo chiều ngang về sau
  bằng cách thêm instance.
- **`ohlcv-aggregator`** — tạo nến (candle) nặng về CPU
  (5m / 1h / 1d). Pool gồm N worker với cân bằng tải P2C.
- **`http`** — API đọc công khai + các trigger `@Cron` điều phối
  công việc tới pool ohlcv thông qua `topology.access`.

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

Các app dừng theo thứ tự ngược lại của `dependsOn` (`defineSystem().shutdown.priority`
hiện chưa được `stopAll()` sử dụng), trong khi các tiến trình bên trong app này
sẽ rút cạn (drain) các kết nối và pool đang hoạt động trước khi thoát.

### Tại sao dùng Redis streams (thay vì pub/sub)? {#why-redis-streams-not-pubsub}

- **Độ bền (Durability)** — XADD lưu trữ dữ liệu bền vững; subscriber có thể
  ngắt kết nối và tiếp tục đọc từ id đã ack gần nhất.
- **Consumer groups** — nhiều pod aggregator có thể chia nhau xử lý công việc
  với cơ chế gửi ít nhất một lần (at-least-once delivery).
- **Replay** — dễ dàng debug bằng cách chạy lại một aggregator từ một
  stream id trước đó.

Pub/sub chỉ theo kiểu bắn-rồi-quên (fire-and-forget) — phù hợp để xóa cache,
nhưng không phù hợp cho dữ liệu thô mà bạn không thể để mất.

### Những điểm cần lưu ý {#gotchas}

- **Chỉ dùng một tiến trình collector duy nhất.** Nếu bạn scale collector lên `instances: 2`,
  cả hai sẽ cùng kết nối tới một sàn giao dịch — bạn sẽ bị dính rate limit
  hoặc nhận dữ liệu tick trùng lặp.
- **Tồn đọng trên stream.** Nếu aggregator xử lý không kịp, XADD cuối cùng sẽ
  thất bại hoặc stream sẽ phình to không kiểm soát. Hãy theo dõi độ dài stream
  (`XLEN`) và đặt giới hạn cắt bớt `MAXLEN ~` ở phía producer.
- **Xung đột consumer-group ID khi rolling restart.** Hãy sử dụng consumer ID
  ổn định để quá trình rebalance diễn ra suôn sẻ. Omnitron tự động truyền
  `OMNITRON_APP_NAME` (cùng với `OMNITRON_PROJECT` / `OMNITRON_STACK`
  khi ở chế độ stack) vào mọi tiến trình được quản lý — hãy tạo consumer id
  từ các biến này thay vì dùng giá trị ngẫu nhiên mỗi lần khởi động. (Không có
  biến `OMNITRON_INSTANCE_ID` riêng cho từng instance; các instance trong pool
  không thể định địa chỉ riêng lẻ qua biến môi trường, đây cũng là một lý do nữa
  để giữ stream consumer ở mức đơn instance trong mô hình này.)

## 2. Worker pool nặng về CPU với cân bằng tải P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Khi nào nên dùng:** các luồng xử lý request đòi hỏi tác vụ CPU nặng
(biến đổi ảnh, chuyển mã video, tạo bằng chứng ZK,
suy luận ML, tổng hợp nến).

### Topology {#topology-1}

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
thấp, cân bằng gần như tối ưu — vượt trội hơn round-robin khi tải phân bố lệch.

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

- **Các worker phải không lưu trạng thái (stateless) giữa các lần gọi.** Cơ chế
  điều phối pool chọn bất kỳ worker nào — nếu một request lưu trạng thái vào bộ nhớ
  của worker cho request tiếp theo, dữ liệu sẽ bị thiếu nhất quán.
- **Chi phí khởi động nặng trên mỗi worker.** N tiến trình fork đồng nghĩa với
  N bản sao của mọi module chạy trong tiến trình — Sharp / Tensorflow / v.v. tiêu tốn
  RAM theo tỷ lệ thuận. Hãy chọn giá trị `instances` vừa đủ.
- **`topology.access` là bắt buộc.** Nếu thiếu nó, `queryInterface` trên dịch vụ
  worker sẽ không trả về gì — tiến trình http sẽ âm thầm quay về xử lý ngay trong
  tiến trình và bạn sẽ thắc mắc tại sao cả pool lại ngồi chơi.

## 3. Tác vụ kích hoạt theo lịch điều phối tới pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Khi nào nên dùng:** các tác vụ CPU định kỳ (tạo nến hằng đêm,
tổng hợp báo cáo, làm ấm cache trước).

### Topology {#topology-2}

Scheduler chạy trong tiến trình http (hoặc bất kỳ tiến trình luôn bật nào);
nó điều phối công việc tới một pool cùng cấp thông qua `topology`.

```typescript
// In the http process (which holds the scheduler):
import { Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron(CronExpression.EVERY_5_MINUTES)              // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron(CronExpression.EVERY_HOUR)                   // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` và `CronExpression` được import từ `@omnitron-dev/titan-scheduler`
(một package tách biệt với các decorator cốt lõi của `@omnitron-dev/titan`).
`CronExpression` là một kiểu union gồm các lịch cài sẵn chuẩn 5 trường và 6 trường
(chẳng hạn như `CronExpression.EVERY_5_MINUTES` và `CronExpression.EVERY_HOUR`).

Nguyên tắc: **các tiến trình luôn bật giữ lịch chạy; các pool thực thi
công việc.** Điều này giúp event loop của http luôn phản hồi nhanh (nó chỉ làm
nhiệm vụ điều phối) và cô lập pool khỏi lưu lượng request trực tiếp.

### Lưu ý — `instances > 1` trên host chạy scheduler {#gotcha--instances--1-on-the-scheduler-host}

Nếu bản thân tiến trình http chạy dưới dạng pool (`instances: 4`), thì
`@Cron` sẽ kích hoạt 4 lần cho mỗi nhịp (tick). Hãy chọn một trong hai cách:

- Chạy scheduler trong một tiến trình đơn instance chuyên biệt, hoặc
- Sử dụng `titan-scheduler.persistence` kèm khóa phân tán (distributed lock) để chỉ
  một instance duy nhất kích hoạt mỗi nhịp.

## 4. Ứng dụng WebSocket thời gian thực song hành cùng HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Khi nào nên dùng:** bất kỳ app nào phục vụ đồng thời cả RPC dạng request/response
lẫn đẩy dữ liệu trực tiếp (chat, thông báo, bảng điều khiển).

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

Một tiến trình phục vụ cả hai giao thức truyền tải; client có thể dùng giao thức
nào phù hợp với mô hình phiên làm việc của mình. Gateway định tuyến `/api/realtime/`
về `:3005` và `/ws/` về `:3006`.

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

`proxy_read_timeout 7d` cho phép các kết nối sống lâu duy trì qua các khoảng
nghỉ (idle) của gateway.

### Những điểm cần lưu ý {#gotchas-2}

- **Xác thực trên WS** chỉ chạy ở **upgrade request**. Đóng kết nối và mở lại
  WS sau khi xoay vòng token là mẫu an toàn nhất — đừng cố xác thực lại trên
  một socket đang mở.
- **Sticky session** khi mở rộng realtime ra nhiều pod.
  Hoặc dùng sticky LB hoặc định tuyến theo giá trị hash của user-id.
- **Không dùng chung cổng `realtime` và `http` giữa các pod.** Kết nối WS
  cần đi đúng tới pod đang nắm giữ socket của người dùng đó.

## 5. Pipeline nạp tiền / quyết toán nhiều bước {#5-multi-step-deposit--settlement-pipeline}

**Khi nào nên dùng:** các quy trình công việc trải dài trên nhiều tiến trình /
hệ thống bên ngoài (xử lý thanh toán, các bước chuỗi cung ứng,
pipeline ML nhiều giai đoạn).

### Topology {#topology-3}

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

Worker có cấu hình `critical: false` — sự vắng mặt của nó không đánh dấu app
là bị crash/unhealthy hay leo thang lên supervisor. Các giao dịch nạp tiền thất bại
sẽ hiển thị qua metric và được thử lại ở lượt poll tiếp theo.

### Tại sao lại tách thành tiến trình worker riêng? {#why-a-separate-worker-process}

- **Cô lập lỗi sập tiến trình (Crash isolation).** Một bản ghi mempool lỗi chỉ
  làm sập worker chứ không làm sập bề mặt http; cơ chế khởi động lại khi crash sẽ
  khôi phục riêng `deposit-worker` mà không cần khởi động lại `http`.
- **Khả năng quan sát độc lập.** Log của worker có thể lọc riêng; metric được
  gắn thẻ theo từng worker.
- **Rolling reload cho app.** `omnitron reload ledger` lần lượt xoay vòng từng
  tiến trình con thông qua `ProcessSupervisor` (lưu ý rằng
  `omnitron restart <app>` nhắm tới một app cấp cao đã đăng ký như `ledger`,
  không phải tên của một tiến trình con riêng lẻ).

## 6. Lưu trữ đối tượng kết hợp biến đổi ảnh {#6-object-storage-with-image-transforms}

**Khi nào nên dùng:** bất kỳ dịch vụ nào phục vụ tệp phương tiện do người dùng tải
lên, đồng thời áp dụng biến đổi theo yêu cầu (thay đổi kích thước, chuyển đổi
định dạng, đóng dấu bản quyền).

### Topology {#topology-4}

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

### Custom route song hành cùng RPC {#custom-route-alongside-rpc}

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

- **Custom route có thể bỏ qua cơ chế xác thực của RPC.** Ví dụ trên chủ động
  gọi `assertAccess('read')`. Đừng bao giờ bỏ quên bước này — lịch sử có đầy rẫy
  những route "public preview" làm rò rỉ dữ liệu riêng tư.
- **`maxRequestSize: '10gb'`** là một trong số ít chỗ mà giá trị mặc định của Node
  không thực tế. Hãy thiết lập nó một cách tường minh.
- **Stream dữ liệu phản hồi.** Đừng đệm toàn bộ ảnh đã biến đổi vào bộ nhớ;
  hãy pipe trực tiếp vào `Response.body`.

## 7. Cô lập dữ liệu theo từng tenant qua RLS {#7-per-tenant-data-isolation-via-rls}

**Khi nào nên dùng:** SaaS đa tenant, trong đó một Postgres instance lưu dữ liệu
cho nhiều tenant và ứng dụng thực thi việc cô lập.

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

Mỗi backend trong mô hình fan-out của bạn đều dùng **cùng một** wrapper gọi hàm —
nhờ vậy chính sách được thực thi đồng nhất bất kể lời gọi đi qua http, websocket
hay giao tiếp giữa các dịch vụ.

### Bỏ qua RLS cho các tác vụ quản trị {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` được thiết kế để gây chú ý — nó sẽ lộ rõ trong các bản diff khi
review code. Hãy tìm kiếm decorator này trong quá trình audit.

## 8. Chế độ bảo trì có thể nạp lại nóng {#8-hot-reloadable-maintenance-mode}

**Khi nào nên dùng:** thời gian bảo trì theo lịch, ứng phó sự cố khẩn cấp, hoặc
giảm tải chủ động (graceful degradation).

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Đối với các khung thời gian bảo trì do stack quản lý, hãy dùng lệnh bảo trì stack
tích hợp sẵn (hoặc phát hành `[{ "path": "/", "deny": 503 }]` thông qua
[cổng vào công khai do host sở hữu](./infrastructure.md#host-owned-public-ingress)
để tạm chặn một tenant mà không ảnh hưởng tới các tenant khác):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Không cần khởi động lại daemon, không cần cấu hình lại LB, chuyển trạng thái tức thì.

## 9. Giao diện điều hành định tuyến qua Onion {#9-onion-routed-operator-console}

**Khi nào nên dùng:** các bề mặt vận hành nhạy cảm (webapp quản trị, bảng điều khiển
xử lý sự cố) không nên có DNS công khai / TLS công khai.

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

`omnitron tor` sẽ in ra các địa chỉ `.onion` sau khi container tor khởi tạo xong
(thường mất 30–90 giây). Các khóa nằm trong một persistent volume; cùng một địa
chỉ sẽ được giữ nguyên sau khi khởi động lại.

Phòng thủ theo chiều sâu — không thay thế cho RBAC, nhưng nó loại bỏ hoàn toàn
bề mặt điều hành khỏi tầm quét công khai.

## 10. Lưới tiến trình nội bộ app qua topology {#10-cross-app-service-mesh-via-topology}

**Khi nào nên dùng:** chia một ứng dụng thành các tiến trình chuyên biệt (ví dụ:
một tiến trình HTTP gateway và một worker pool đã scale) gọi tới các dịch vụ
Netron của nhau mà không cần khai báo thủ công URL hay cổng.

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

Ở tầng dưới, Omnitron tạo một namespace Netron riêng tư và một Unix socket
(`rpc.sock`) cho lần khởi chạy ứng dụng này. Tiến trình `http` sẽ được inject một
proxy có cân bằng tải thông qua DI dưới token `createToken('topology:PriceFeed')`.

:::note{title="Ranh giới ứng dụng"}
`topology.expose` và `topology.access` chỉ phân giải **trong phạm vi một lần
khởi chạy ứng dụng duy nhất** (`ApplicationTopology` cô lập bus của từng ứng
dụng — xem [cô lập dịch vụ ứng dụng](./topology.md#application-service-isolation)).
Để gọi một dịch vụ được lưu trữ bởi một ứng dụng *khác*, hãy kết nối tường minh
qua endpoint Netron HTTP/WebSocket đã cấu hình của ứng dụng đó (`netron.connect(...)`)
hoặc chia sẻ dữ liệu thông qua hạ tầng.
:::

## 11. Cơ sở dữ liệu riêng cho từng app trên hạ tầng dùng chung {#11-per-app-database-with-shared-infrastructure}

**Khi nào nên dùng:** các app cần cô lập dữ liệu mà không làm phình to hạ tầng.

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
Postgres duy nhất, tạo cơ sở dữ liệu `ledger` và cơ sở dữ liệu `media` bên trong
container đó, rồi inject `DATABASE_URL` riêng cho từng app với đúng tên cơ sở
dữ liệu tương ứng.

Mỗi app đọc `DATABASE_URL` từ biến môi trường của mình và hoàn toàn không biết
tới sự tồn tại của app kia. Các tác vụ sao lưu có thể nhắm vào một cơ sở dữ liệu
mà không chạm tới cơ sở dữ liệu còn lại.

## 12. Hot-reload khi phát triển với dependency dùng chung trong workspace {#12-dev-hot-reload-with-shared-workspace-deps}

**Khi nào nên dùng:** monorepo nơi các ứng dụng và thư viện dùng chung được phát triển trực tiếp từ mã nguồn cùng nhau.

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

Trình biên dịch bootstrap và trình đóng gói ứng dụng phải sử dụng cùng một chính sách phân giải gói. Các điểm vào workspace TypeScript nằm trong đồ thị import được biên dịch, bao gồm các import tương đối và decorator của chúng. Các gói đã biên dịch và module tích hợp của Node vẫn được giữ ở dạng external. Esbuild sau đó sẽ theo dõi các thay đổi đối với mã nguồn workspace được import và build lại ứng dụng bị ảnh hưởng; không cần thêm trình theo dõi thư viện thứ hai cho các gói xuất trực tiếp mã nguồn.

Một thư viện dùng chung vẫn giữ quyền sở hữu đối với các dependency của chính nó. Nếu thư viện đó import một gói đã biên dịch chỉ được khai báo trong thư viện đó, bản build runtime phải giữ nguyên chính xác kết quả phân giải và phiên bản đó. Các ứng dụng không nên khai báo lặp lại các dependency đó chỉ để làm cho một điểm vào phát triển được đóng gói có thể nạp được. Các bản build cục bộ được tạo ra sẽ di chuyển theo bản cài đặt workspace; các gói lưu trữ phát hành sử dụng tập bao đóng dependency đã được xác minh độc lập.

Các ứng dụng bootstrap sử dụng đồ thị import này. `watch.directory`, `watch.include` và `watch.ignore` dùng để cấu hình trình theo dõi hệ thống tệp cho các ứng dụng dựa trên lệnh; việc thêm thư mục vào đó không mở rộng đồ thị import của một ứng dụng bootstrap. Một gói chỉ xuất `dist` là một dependency đã biên dịch: việc chỉnh sửa thư mục `src` không được import của nó không thể tự động build lại bên tiêu thụ.

Trước khi chấp nhận thiết lập phát triển, hãy thay đổi một thư viện dùng chung trong một fixture cô lập và xác minh cả việc đọc định nghĩa mới lẫn việc build lại ứng dụng. Chỉ một bản build phát hành thành công không đủ để xác minh đường dẫn mã nguồn này. Một owner thường trú cũ hơn vẫn có thể sử dụng trình biên dịch định nghĩa không tương thích sau khi nâng cấp backend. Hãy kiểm tra `omnitron backend status` và thẩm định đường dẫn mã nguồn của owner đó; chỉ thay thế nó thông qua một quá trình chuyển đổi đã được rà soát nhằm bảo toàn các workload khác.

## 13. Triển khai hai cơ sở dữ liệu theo từng stack {#13-two-database-deploy-per-stack}

**Khi nào nên dùng:** chạy dev + staging trên cùng một máy chủ mà không xung đột.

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

Cả hai stack chạy song song với nhau. `omnitron stack start <project> dev` chạy stack dev; tương tự cho staging. Chúng không dùng chung trạng thái.

## 14. Bộ nhận webhook song song với RPC {#14-webhook-receiver-alongside-rpc}

**Khi nào nên dùng:** tích hợp với các dịch vụ bên thứ ba đẩy sự kiện về (nhà cung cấp thanh toán, nền tảng git, thông báo SaaS).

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

Mẫu thiết kế: **xác nhận nhanh, xử lý bất đồng bộ.** Các bên gửi webhook từ bên thứ ba đặt thời gian chờ rất ngắn (thường là 5 s); phản hồi `200 OK` trong vài mili-giây giúp bạn không bị đưa vào danh sách thử lại của họ.

## Xem thêm {#see-also}

- [Thực hành tốt nhất](./best-practices.md) — các mẫu thiết kế xuất hiện xuyên suốt mọi hướng dẫn
- [Cấu hình](./configuration.md) — mọi tùy chọn được sử dụng ở đây
- [Hạ tầng](./infrastructure.md) — cấp phát khai báo
- [Bộ điều phối](./orchestrator.md) — cách bộ điều phối vận hành tất cả những phần này
