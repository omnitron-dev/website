---
sidebar_position: 13
id: "zh/omnitron/recipes"
slug: "/zh/docs/omnitron/recipes"
title: "实用方案"
description: "常见多进程模式的分步解决方案。"
locale: "zh"
canonicalId: "omnitron/recipes"
canonicalSha256: "859339e7ecc5329c"
---

# 实用方案 {#recipes}

针对生产环境中反复出现的运行形态，提供可直接复制并按需调整的实用模式。每个方案都会展示其拓扑结构、将其具体化的 `defineSystem` 配置形态，以及值得注意的常见陷阱。

文中均使用通用示例名称，请根据你的业务域进行替换。

## 1. 基于流的扇入（采集 → 聚合 → 服务） {#1-stream-based-fan-in-ingest--aggregate--serve}

**适用场景：** 实时数据从大量外部源（交易所 WebSocket、IoT 传感器、合作伙伴 API）持续流入，需要先进行聚合再存储和对外提供服务。

### 拓扑结构 {#topology}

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

四个 `IProcessEntry`，各自承担明确职责：

- **`collector`** — 由单个进程持有所有外部 WS 连接，并将原始逐笔数据（tick）发布到 Redis 流（Stream）中。采用单实例运行（你不会希望有 N 个 Pod 同时连接同一个交易所 WS）。
- **`stream-aggregator`** — 消费该流，计算 VWAP / 按交易对汇总的数据，并写入 Postgres 与缓存。配合消费者组使用单实例，后续需要时可通过增加实例实现水平扩展。
- **`ohlcv-aggregator`** — CPU 密集型的 K 线生成（5m / 1h / 1d）。由 N 个 worker 组成的工作池，采用 P2C 负载均衡。
- **`http`** — 公共只读 API 以及 `@Cron` 定时触发器，通过 `topology.access` 将任务分发到 ohlcv 工作池。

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

应用会按照 `dependsOn` 的逆序停止（`defineSystem().shutdown.priority` 目前尚未被 `stopAll()` 使用），而该应用内部的进程在退出前会排空其活跃连接与工作池。

### 为什么使用 Redis Streams（而非发布/订阅）？ {#why-redis-streams-not-pubsub}

- **持久性** — XADD 会持久化写入；订阅方断开重连后，可以从上次确认（ack）的 ID 继续消费。
- **消费者组** — 多个聚合器 Pod 可以分摊工作，并提供至少一次（at-least-once）投递语义。
- **重放能力** — 调试时可以从更早的流 ID 重新运行聚合器。

发布/订阅（Pub/Sub）是发后即忘（fire-and-forget）的——适合用于缓存失效通知，但不适合绝不能丢失的原始数据。

### 注意事项 {#gotchas}

- **保持单个 collector 进程。** 如果你将 collector 扩缩容为 `instances: 2`，两个实例都会连接同一个交易所——结果要么触发限流，要么产生重复的逐笔数据。
- **流积压风险。** 如果聚合器处理速度落后，XADD 最终会失败或导致流无限增长。请监控流长度（`XLEN`），并在生产者端设置 `MAXLEN ~` 裁剪上限。
- **滚动重启时的消费者组 ID 冲突。** 使用稳定的消费者 ID，以便平稳进行再均衡（rebalancing）。Omnitron 会向每个托管进程注入 `OMNITRON_APP_NAME`（在栈模式下还会注入 `OMNITRON_PROJECT` / `OMNITRON_STACK`）——请基于这些环境变量推导消费者 ID，而不是每次启动时随机生成。（系统不提供逐实例的 `OMNITRON_INSTANCE_ID`；工作池实例无法通过环境变量单独寻址，这也是此处建议流消费者保持单实例的另一个原因。）

## 2. 采用 P2C 负载均衡的 CPU 密集型工作池 {#2-cpu-bound-worker-pool-with-p2c-balancing}

**适用场景：** 请求路径上需要执行高开销 CPU 计算（图像转换、视频转码、零知识证明生成、机器学习推理、K 线聚合）。

### 拓扑结构 {#topology-1}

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

编排器的负载均衡器采用 **power-of-two-choices（二选一幂律）**：随机挑选 2 个 worker，将任务分发给负载更低的那个。计算开销极低且能达到接近最优的均衡效果——在负载倾斜场景下优于轮询（round-robin）。

### 调用工作池 {#calling-the-pool}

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

### 注意事项 {#gotchas-1}

- **Worker 必须在多次调用之间保持无状态。** 工作池调度会挑选任意一个 worker——如果某个请求将状态保存在 worker 内存中供下一次请求使用，数据就会出现不一致。
- **每个 worker 的启动开销较大。** N 个子进程意味着任何进程内模块都会存在 N 份拷贝——Sharp / Tensorflow 等库会按比例占用内存。请合理设置 `instances` 数量。
- **`topology.access` 为必填项。** 若缺少该配置，对 worker 服务调用 `queryInterface` 将返回空结果——http 进程会静默回退到进程内执行，令你疑惑为何工作池一直处于空闲状态。

## 3. 调度器触发并分发至工作池的任务 {#3-scheduler-triggered-work-dispatched-to-a-pool}

**适用场景：** 周期性的 CPU 密集型任务（夜间 K 线生成、报表汇总、缓存预热）。

### 拓扑结构 {#topology-2}

调度器运行在 http 进程（或任意常驻进程）中，并通过 `topology` 将任务分发到同级工作池。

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

`@Cron` 从 `@omnitron-dev/titan-scheduler` 导入（与核心 `@omnitron-dev/titan` 装饰器分属不同包）。此处展示的 6 字段格式包含开头的秒字段；标准的 5 字段格式同样适用。

核心模式：**常驻进程持有调度计划，工作池负责执行任务。** 这既能让 http 事件循环保持响应灵敏（它只负责派发），又能将工作池与在线请求流量隔离开来。

### 注意事项 — 调度器宿主上的 `instances > 1` {#gotcha--instances--1-on-the-scheduler-host}

如果 http 进程本身也以工作池方式运行（例如 `instances: 4`），`@Cron` 在每个调度周期都会触发 4 次。可以采取以下任一做法：

- 将调度器运行在专用的单实例进程中，或者
- 启用带分布式锁的 `titan-scheduler.persistence`，确保每个调度周期仅有一个实例触发。

## 4. 与 HTTP RPC 并行的 WebSocket 实时应用 {#4-websocket-realtime-app-alongside-http-rpc}

**适用场景：** 同时提供请求/响应 RPC 与实时推送（聊天、通知、实时仪表盘）的应用。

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

同一个进程同时承载两种传输协议；客户端可以根据自身会话模式自由选用。网关将 `/api/realtime/` 路由至 `:3005`，并将 `/ws/` 路由至 `:3006`。

### 网关配置片段 {#gateway-snippet}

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

`proxy_read_timeout 7d` 可使长连接在网关空闲期间保持不断开。

### 注意事项 {#gotchas-2}

- **WS 鉴权**仅在**协议升级请求（upgrade request）**时执行。令牌轮换后，最稳妥的做法是关闭并重新建立 WS 连接——不要尝试对活跃连接重新鉴权。
- 将实时服务扩展到多个 Pod 时需配置**粘性会话（Sticky session）**。可使用粘性负载均衡器，或按用户 ID 哈希进行路由。
- **不要在多个 Pod 之间共享 `realtime` 和 `http` 端口。** WS 请求必须准确落到持有该用户连接的那个 Pod 上。

## 5. 多步骤充值 / 结算流水线 {#5-multi-step-deposit--settlement-pipeline}

**适用场景：** 跨越多个进程或外部系统的工作流（支付处理、供应链流转步骤、多阶段机器学习流水线）。

### 拓扑结构 {#topology-3}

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

Worker 配置了 `critical: false`——即使它不可用，也不会拖垮整个守护进程。失败的充值会通过监控指标暴露出来，并在下一次轮询时重试。

### 为什么要拆分独立的 worker 进程？ {#why-a-separate-worker-process}

- **崩溃隔离。** 一条异常的 mempool 记录只会让 worker 崩溃，而不会波及 http 服务面；崩溃重启会单独恢复 `deposit-worker`，无需重启 `http`。
- **独立的可观测性。** Worker 日志可以独立过滤；指标也会按 worker 分别打标。
- **应用滚动重载。** `omnitron reload ledger` 会通过 `ProcessSupervisor` 依次轮转每个子进程（注意：`omnitron restart <app>` 针对的是如 `ledger` 这类顶层已注册应用，而不是单个子进程名称）。

## 6. 支持图像转换的对象存储 {#6-object-storage-with-image-transforms}

**适用场景：** 任何用于提供用户上传媒体资源，并按需执行转换（缩放、格式转换、加水印）的服务。

### 拓扑结构 {#topology-4}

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

### 与 RPC 并行的自定义路由 {#custom-route-alongside-rpc}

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

### 注意事项 {#gotchas-3}

- **自定义路由可能会绕过 RPC 鉴权。** 上例中显式调用了 `assertAccess('read')`。切勿遗漏这一步——历史上无数看似无害的“公开预览”路由正是因此泄露了私有数据。
- **`maxRequestSize: '10gb'`** 是少数需要显式覆盖不切实际的 Node 默认值的场景之一。请明确设置该项。
- **流式返回响应。** 不要将转换后的图像完整缓冲到内存中；请直接将其管道传输到 `Response.body`。

## 7. 基于 RLS 的按租户数据隔离 {#7-per-tenant-data-isolation-via-rls}

**适用场景：** 多租户 SaaS 系统，即单个 Postgres 实例保存多个租户的数据，并由应用层强制实施隔离。

### 实现模式 {#pattern}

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

扇出调用链中的每个后端都使用**同一套**调用包装器——因此无论是来自 http、websocket 还是服务间调用的请求，策略都会统一生效。

### 为管理操作绕过 RLS {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` 在设计上故意写得非常醒目——它会在代码审查的 diff 中清晰可见。审计时可直接全局搜索该装饰器。

## 8. 支持热重载的维护模式 {#8-hot-reloadable-maintenance-mode}

**适用场景：** 计划内停机维护、应急响应或优雅降级。

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

对于由栈托管的维护窗口，请使用内置的栈维护命令（或通过[宿主机托管的公共入口](./infrastructure.md#host-owned-public-ingress)发布 `[{ "path": "/", "deny": 503 }]`，从而在不影响其他租户的情况下单独拦截某个租户）：

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

无需重启守护进程，无需重新配置负载均衡器，即刻生效。

## 9. 基于 Onion 路由的运维控制台 {#9-onion-routed-operator-console}

**适用场景：** 不希望暴露公网 DNS / TLS 的敏感运维管理界面（管理后台 Web 应用、故障排查仪表盘）。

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

在 tor 容器完成自举后（通常耗时 30–90 秒），`omnitron tor` 会输出 `.onion` 地址。密钥保存在持久化卷中，因此重启后地址仍保持不变。

这是一种纵深防御措施——它不能替代 RBAC，但可以将运维管理面彻底从公网扫描中隐匿起来。

## 10. 基于 topology 的应用内进程网格 {#10-cross-app-service-mesh-via-topology}

**适用场景：** 将单个应用拆分为多个专用进程（例如一个 HTTP 网关进程和一组扩缩容的 worker 工作池），使其无需手动管理 URL 或端口即可互相调用 Netron 服务。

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

在底层，Omnitron 会为该次应用启动创建一个私有的 Netron 命名空间及 Unix 套接字（`rpc.sock`）。`http` 进程会通过依赖注入在 `createToken('topology:PriceFeed')` 下获得一个带负载均衡的代理对象。

:::note{title="应用边界"}
`topology.expose` 和 `topology.access` 仅在**单次应用启动内部**进行解析（`ApplicationTopology` 会隔离每个应用的总线——请参阅[应用服务隔离](./topology.md#application-service-isolation)）。若要调用由*另一个*应用托管的服务，请通过其配置的 Netron HTTP/WebSocket 端点显式连接（`netron.connect(...)`），或通过基础设施共享数据。
:::

## 11. 共享基础设施下的按应用独立数据库 {#11-per-app-database-with-shared-infrastructure}

**适用场景：** 需要数据隔离但不希望造成基础设施膨胀的应用。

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

Omnitron 会识别出两处的 `database: true` 声明，自动拉起一个 Postgres 容器，并在其中创建 `ledger` 和 `media` 两个数据库，然后分别向两个应用注入带有对应数据库名称的 `DATABASE_URL`。

每个应用各自从环境变量读取自己的 `DATABASE_URL`，对彼此的存在毫不知情。备份操作也可以单独针对其中一个数据库执行，而不会影响另一个。

## 12. 结合共享工作区依赖的开发热重载 {#12-dev-hot-reload-with-shared-workspace-deps}

**适用场景：** 应用程序与共享库共同基于源码进行开发的 Monorepo 仓库。

使用相对于项目配置的源码入口路径：

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

在 `omnitron.stacks.json` 中：

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

引导编译器（bootstrap compiler）和应用打包器必须使用相同的包解析策略。TypeScript 工作区入口点属于已编译的导入图（import graph），包括其中的相对路径导入和装饰器。已编译的包和 Node 内置模块则保持为外部依赖。随后，Esbuild 会监听所导入工作区源码的变更，并重新构建受影响的应用；对于直接导出源码的包，无需额外运行第二个库监听器。

共享库保留对其自身依赖的所有权。如果它导入了仅在该库中声明的已编译包，则运行时构建必须保留该精确的解析结果和版本。应用程序不应仅仅为了让打包后的开发入口能够加载而重复声明这些依赖。生成的本地构建随工作区安装一同移动；发布归档则使用各自独立验证过的依赖闭包。

引导式应用使用这一导入图。`watch.directory`、`watch.include` 和 `watch.ignore` 用于为基于命令的应用配置文件系统监听器；在其中添加目录并不会扩展引导式应用的导入图。仅导出 `dist` 的包属于已编译依赖：编辑其未被导入的 `src` 无法自动触发使用方的重新构建。

在验收开发环境配置之前，请在隔离的测试夹具中修改一个共享库，并同时验证能否读取到新的定义以及能否触发应用重新构建。仅凭一次成功的发布构建并不足以验证这条源码路径。在后端升级后，较旧的常驻宿主（resident owner）仍可能在使用不兼容的定义编译器。请检查 `omnitron backend status` 并验证该宿主的源码路径；仅通过经过评审且能保留其他工作负载的平滑过渡流程来替换它。

## 13. 按栈配置双数据库部署 {#13-two-database-deploy-per-stack}

**适用场景：** 在同一台主机上同时运行 dev 与 staging 环境且避免相互冲突。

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

两个栈可并行运行。`omnitron stack start <project> dev` 用于启动 dev 栈；staging 栈同理。两者之间不共享任何状态。

## 14. 与 RPC 并行的 Webhook 接收器 {#14-webhook-receiver-alongside-rpc}

**适用场景：** 与主动推送事件的第三方服务集成（如支付服务商、Git 平台、SaaS 通知等）。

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

核心模式：**快速确认，异步处理。** 第三方 Webhook 发送方的超时策略通常非常激进（往往只有 5 秒）；在毫秒级时间内返回 `200 OK`，可避免被对方列入重试队列。

## 另请参阅 {#see-also}

- [最佳实践](./best-practices.md) — 贯穿所有实用方案的通用模式
- [配置](./configuration.md) — 本文用到的所有配置项说明
- [基础设施](./infrastructure.md) — 声明式资源配置
- [编排器](./orchestrator.md) — 编排器如何运行上述一切
