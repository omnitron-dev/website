---
sidebar_position: 13
id: "zh/omnitron/recipes"
slug: "/zh/docs/omnitron/recipes"
title: "实用配方"
description: "针对常见多进程模式的分步解决方案。"
locale: "zh"
canonicalId: "omnitron/recipes"
canonicalSha256: "39e272ea559e8a45"
---

# 实用配方 {#recipes}

针对生产环境中反复出现的运行形态，提供可直接复制并按需调整的模式。每个配方都展示了拓扑结构、将其具体化的 `defineSystem` 配置形态，以及值得注意的潜在陷阱。

全文均使用通用示例名称：请根据你的业务领域自行替换。

## 1. 基于流的扇入（采集 → 聚合 → 服务） {#1-stream-based-fan-in-ingest--aggregate--serve}

**适用场景：** 实时数据从大量外部数据源（交易所 WebSocket、IoT 传感器、合作伙伴 API）涌入，需要在存储和对外提供服务之前进行聚合。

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

- **`collector`** — 单个进程持有所有外部 WS 连接，并将原始 tick 数据发布到 Redis stream。采用单实例（你肯定不希望 N 个 Pod 各自去连接同一个交易所 WS）。
- **`stream-aggregator`** — 消费该 stream，计算 VWAP / 按交易对汇总的数据，并写入 Postgres + 缓存。采用带有消费组的单实例，方便后续通过增加实例进行水平扩展。
- **`ohlcv-aggregator`** — CPU 密集型的 K 线生成（5m / 1h / 1d）。采用包含 N 个 worker 的工作池，配合 P2C 负载均衡。
- **`http`** — 对外公开的只读 API，外加通过 `topology.access` 将任务分发到 ohlcv 工作池的 `@Cron` 定时触发器。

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

按依赖的逆序执行优雅排空：http 首先停止接收请求，接着 ohlcv 完成正在处理的 K 线计算，然后 aggregator 排空 stream，最后 collector 关闭 WS 连接。

### 为什么选择 Redis stream（而不是 pub/sub）？ {#why-redis-streams-not-pubsub}

- **持久化能力** — XADD 会持久化数据；订阅者断开连接后，可以从上次确认（ack）的 ID 继续消费。
- **消费组** — 多个 aggregator Pod 可以协同分担工作，并提供至少一次（at-least-once）投递保障。
- **重放能力** — 调试时可以从更早的 stream ID 重新运行 aggregator。

Pub/sub 属于“发后即忘”（fire-and-forget）模式——用于缓存失效很合适，但对于不能丢失的原始数据则并不适用。

### 注意事项 {#gotchas}

- **保持单 collector 进程。** 如果将 collector 扩展为 `instances: 2`，两个实例都会拨号连接同一家交易所——结果要么触发速率限制，要么产生重复的 tick 数据。
- **Stream 积压。** 如果 aggregator 处理速度跟不上，XADD 最终会失败，或者 stream 会无限增长。请监控 stream 长度（`XLEN`），并在生产者端设置 `MAXLEN ~` 裁剪上限。
- **滚动重启时的消费组 ID 冲突。** 请使用稳定的消费者 ID，以确保再均衡过程干净利落。Omnitron 会向每个托管进程注入 `OMNITRON_APP_NAME`（在 stack 模式下还会注入 `OMNITRON_PROJECT` / `OMNITRON_STACK`）——请基于这些环境变量推导消费者 ID，而不是使用每次启动随机生成的值。（系统不提供按实例区分的 `OMNITRON_INSTANCE_ID`；工作池实例无法通过环境变量单独寻址，这也是此处应将 stream 消费者保持为单实例的另一个原因。）

## 2. 采用 P2C 负载均衡的 CPU 密集型工作池 {#2-cpu-bound-worker-pool-with-p2c-balancing}

**适用场景：** 请求路径中需要执行高开销 CPU 计算（图像变换、视频转码、ZK 证明生成、ML 推理、K 线聚合）。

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

编排器的负载均衡器采用 **二选一（power-of-two-choices）** 策略：随机挑选 2 个 worker，将请求分发给负载较低的那个。计算开销极低，却能实现接近最优的均衡效果——在负载倾斜的情况下表现优于轮询（round-robin）。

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

- **Worker 在多次调用之间必须是无状态的。** 工作池分发会任选一个 worker——如果某个请求把状态保存在 worker 内存中供下一次请求使用，就会导致数据不一致。
- **每个 worker 的启动开销较大。** N 个 fork 意味着任何进程内模块都会存在 N 份副本——Sharp / Tensorflow 等库会按比例消耗内存。请合理设置 `instances` 数量。
- **`topology.access` 是必需项。** 如果缺少它，worker 服务上的 `queryInterface` 将不会返回任何结果——http 进程会静默回退到进程内执行，令你疑惑为什么工作池一直处于空闲状态。

## 3. 由调度器触发并分发至工作池的任务 {#3-scheduler-triggered-work-dispatched-to-a-pool}

**适用场景：** 周期性 CPU 任务（夜间 K 线生成、报表汇总、缓存预热）。

### 拓扑结构 {#topology-2}

调度器运行在 http 进程（或任意常驻进程）中；它通过 `topology` 将任务分发到同级的 worker 工作池。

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

`@Cron` 从 `@omnitron-dev/titan-scheduler` 导入（这是一个独立于核心 `@omnitron-dev/titan` 装饰器的包）。此处展示的 6 字段格式包含前导的秒字段；标准的 5 字段格式同样受支持。

核心模式：**常驻进程持有调度计划，工作池负责执行具体任务。** 这样可以保持 http 事件循环的响应速度（它只负责分发），同时让工作池与请求流量相互隔离。

### 注意事项——调度器宿主进程设置了 `instances > 1` {#gotcha--instances--1-on-the-scheduler-host}

如果 http 进程本身也以工作池方式运行（`instances: 4`），`@Cron` 每次触发都会执行 4 次。可以采取以下任一做法：

- 将调度器运行在专用的单实例进程中，或者
- 使用带有分布式锁的 `titan-scheduler.persistence`，确保每次触发仅有一个实例执行。

## 4. 与 HTTP RPC 并行的 WebSocket 实时应用 {#4-websocket-realtime-app-alongside-http-rpc}

**适用场景：** 同时提供请求/响应型 RPC 与实时推送的任何应用（聊天、通知、实时仪表盘）。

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

单个进程同时提供两种传输协议；客户端可以根据自身会话模式自由选用。网关将 `/api/realtime/` 路由至 `:3005`，将 `/ws/` 路由至 `:3006`。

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

`proxy_read_timeout 7d` 让长连接在网关空闲期间得以保持不断开。

### 注意事项 {#gotchas-2}

- **WS 上的鉴权** 仅在 **升级请求（upgrade request）** 阶段执行。令牌轮换后最安全的做法是关闭并重新建立 WS 连接——不要试图对已建立的活动 socket 重新鉴权。
- 当需要将实时服务扩展到多个 Pod 时，请启用 **会话粘性（Sticky session）**。可使用粘性负载均衡，或按 user-id 哈希进行路由。
- **不要在多个 Pod 之间混用共享 `realtime` 与 `http` 端口。** WS 请求必须准确落到持有该用户 socket 的那个 Pod 上。

## 5. 多步骤充值 / 结算流水线 {#5-multi-step-deposit--settlement-pipeline}

**适用场景：** 跨越多个进程或外部系统的工作流（支付处理、供应链流转步骤、多阶段 ML 流水线）。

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
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },
```

Worker 配置为 `critical: false`——即使它不可用，也不会导致整个守护进程退出。失败的充值会通过指标暴露出来，并在下一次轮询时重试。

### 为什么要拆分出独立的 worker 进程？ {#why-a-separate-worker-process}

- **崩溃隔离。** 一条异常的 mempool 记录只会让 worker 崩溃，而不会波及 http 服务面。
- **独立的可观测性。** Worker 日志可以单独过滤；指标也会按 worker 打上标签。
- **重启自由度。** 执行 `omnitron restart deposit-worker` 即可单独重启 worker，无需中断 API 服务。

## 6. 结合图像变换的对象存储 {#6-object-storage-with-image-transforms}

**适用场景：** 任何提供用户上传媒体文件服务，并需按需执行变换（缩放、格式转换、添加水印）的服务。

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

### 与 RPC 并存的自定义路由 {#custom-route-alongside-rpc}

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

- **自定义路由可能会绕过 RPC 鉴权。** 上述示例显式调用了 `assertAccess('read')`。切勿遗漏这一步——历史上有太多“公开预览”路由因此泄露了私有数据。
- **`maxRequestSize: '10gb'`** 是极少数 Node 默认值明显不切实际的配置项之一。请务必显式设置。
- **流式传输响应。** 不要将变换后的图像完整缓冲到内存中；请直接通过管道输出到 `Response.body`。

## 7. 基于 RLS 的按租户数据隔离 {#7-per-tenant-data-isolation-via-rls}

**适用场景：** 多租户 SaaS 应用，由单个 Postgres 实例保存众多租户的数据，并由应用层强制实施隔离。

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

扇出链路中的每个后端都使用 **同一套** 调用包装器——因此无论请求来自 http、websocket 还是服务间调用，策略都能统一生效。

### 为管理操作绕过 RLS {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` 在设计上就是醒目可见的——它会在代码审查的 diff 中直接显现。审计时只需搜索它即可。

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

对于由 stack 管理的维护窗口，可以使用内置的 stack 维护命令（或者通过 [宿主机托管的公共入口](./infrastructure.md#host-owned-public-ingress) 发布 `[{ "path": "/", "deny": 503 }]`，在不影响其他租户的前提下仅拦截单个租户）：

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

无需重启守护进程，无需重新配置负载均衡器，瞬时切换生效。

## 9. 通过洋葱路由访问的操作员控制台 {#9-onion-routed-operator-console}

**适用场景：** 不应暴露在公共 DNS / TLS 下的敏感操作界面（管理 Web 应用、事故响应仪表盘）。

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

在 tor 容器完成引导启动后（通常需要 30–90 秒），`omnitron tor` 会打印出 `.onion` 地址。密钥保存在持久化卷中，因此重启后仍会保留相同的地址。

纵深防御——它不能替代 RBAC，但能将操作员界面彻底从公网扫描视野中移除。

## 10. 基于 topology 的应用内进程网格 {#10-cross-app-service-mesh-via-topology}

**适用场景：** 将单个应用拆分为多个专职进程（例如一个 HTTP 网关进程与一个可扩缩容的 worker 工作池），让它们无需手动配置 URL 或端口即可互相调用彼此的 Netron 服务。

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

在底层，Omnitron 会为本次应用启动创建一个私有的 Netron 命名空间和 Unix socket（`rpc.sock`）。`http` 进程会通过 DI 在 `createToken('topology:PriceFeed')` 下获得一个具备负载均衡能力的代理。

:::note{title="应用边界"}
`topology.expose` 和 `topology.access` 仅在 **单个应用启动实例内部** 解析（`ApplicationTopology` 会隔离每个应用的总线——参见 [应用服务隔离](./topology.md#application-service-isolation)）。若要调用由 *另一个* 应用托管的服务，请通过其已配置的 Netron HTTP/WebSocket 端点显式连接（`netron.connect(...)`），或通过基础设施共享数据。
:::

## 11. 共享基础设施下的按应用独立数据库 {#11-per-app-database-with-shared-infrastructure}

**适用场景：** 需要数据隔离但不希望基础设施过度膨胀的应用。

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

Omnitron 识别到两处 `database: true` 声明后，会只置备一个 Postgres 容器，在其中分别创建 `ledger` 数据库和 `media` 数据库，并为每个应用注入带有对应数据库名称的 `DATABASE_URL`。

每个应用都从环境变量读取自己的 `DATABASE_URL`，完全感知不到另一个应用的存在。备份操作也可以只针对其中一个数据库执行，而不会影响另一个。

## 12. 共享工作区依赖的开发热重载 {#12-dev-hot-reload-with-shared-workspace-deps}

**适用场景：** 应用与共享库在同一 monorepo 中直接基于源码协同开发。

使用源码入口，路径相对于项目配置：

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

引导编译器与应用打包器必须使用相同的包解析策略。TypeScript 工作区入口（包括其相对路径导入与装饰器）应纳入编译后的导入图；已编译的包和 Node 内置模块则保持为外部依赖。这样一来，esbuild 便会监听所导入工作区源码的变更并重新构建受影响的应用；对于直接导出源码的包，无需额外运行第二个库监听器。

共享库保留对其自身依赖的所有权。如果它导入了仅在该库中声明的已编译包，运行时构建必须保留该精确的解析结果与版本。应用不应仅仅为了让打包后的开发入口能够加载而重复声明这些依赖。生成的本地构建随工作区安装一并迁移；发布归档包则使用各自独立验证的依赖闭包。

引导型应用使用的是这一导入图。`watch.directory`、`watch.include` 和 `watch.ignore` 用于为基于命令的应用配置文件系统监听器；在其中添加目录并不会扩展引导型应用的导入图。仅导出 `dist` 的包属于已编译依赖：编辑其未被导入的 `src` 并不会自动触发使用方重新构建。

在验收开发环境配置之前，请在隔离的测试夹具中修改一个共享库，并同时验证能否重新读取最新定义以及应用是否会重新构建。仅凭一次成功的发布构建并不足以验证这条源码路径。在后端升级之后，较旧的常驻所有者仍可能在使用不兼容的定义编译器。请检查 `omnitron backend status` 并确认该所有者的源码路径；仅通过经过审核的迁移切换来替换它，以保障其他工作负载不受影响。

## 13. 按技术栈部署双数据库 {#13-two-database-deploy-per-stack}

**适用场景：** 在同一台主机上同时运行 dev 与 staging 环境而不发生冲突。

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

两个技术栈并行运行。`omnitron stack start <project> dev` 启动 dev 技术栈，staging 同理。两者不共享任何状态。

## 14. 在 RPC 服务旁同时部署 Webhook 接收器 {#14-webhook-receiver-alongside-rpc}

**适用场景：** 与推送事件的第三方服务集成（支付服务商、Git 平台、SaaS 通知）。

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

核心模式：**快速确认，异步处理。** 第三方 Webhook 发送方的超时限制通常很严格（常见为 5 秒）；在毫秒级内返回 `200 OK` 可以避免进入对方的重试队列。

## 另请参阅 {#see-also}

- [最佳实践](./best-practices.md) — 贯穿所有实战指南的通用模式
- [配置](./configuration.md) — 本文使用的全部配置项
- [基础设施](./infrastructure.md) — 声明式资源配置
- [编排器](./orchestrator.md) — 编排器如何调度运行这一切
