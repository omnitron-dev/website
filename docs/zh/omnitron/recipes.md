---
sidebar_position: 13
id: "zh/omnitron/recipes"
slug: "/zh/docs/omnitron/recipes"
title: "实用方案"
description: "常见多进程模式的分步解决方案。"
locale: "zh"
canonicalId: "omnitron/recipes"
canonicalSha256: "46bd29a56229bd24"
---

# 实用方案 {#recipes}

面向生产环境中反复出现的典型运维架构形态，提供可直接复制并按需调整的实践方案。每个方案都会展示其拓扑结构、用于具象化该拓扑的 `defineSystem` 配置形态，以及值得留意的关键注意事项。

全文均使用通用示例名称：请根据你的业务领域替换为合适的名称。

## 1. 基于流的扇入模式（采集 → 聚合 → 服务） {#1-stream-based-fan-in-ingest--aggregate--serve}

**适用场景：** 来自多个外部数据源（如交易所 WebSocket、物联网传感器、合作伙伴 API）的实时数据持续涌入，需要在存储与对外提供服务前进行聚合处理。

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

四个 `IProcessEntry` 各自承担明确职责：

- **`collector`** —— 由单个进程维护所有外部 WS 连接，并将原始 tick 数据发布到 Redis Stream。使用单实例（你不会希望 N 个 Pod 各自打开相同的交易所 WS 连接）。
- **`stream-aggregator`** —— 消费流数据，计算 VWAP / 按交易对汇总数据，并写入 Postgres 与缓存。配合消费者组使用单实例部署，后续只需增加实例即可轻松实现水平扩展。
- **`ohlcv-aggregator`** —— CPU 密集型 K 线生成（5m / 1h / 1d）。采用具备 P2C 负载均衡能力的 N 工作进程池。
- **`http`** —— 公共只读 API 以及通过 `topology.access` 向 ohlcv 进程池分发任务的 `@Cron` 定时触发器。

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

应用会按 `dependsOn` 的逆序停止（`defineSystem().shutdown.priority` 目前尚未被 `stopAll()` 使用），而该应用内部的进程会在退出前排空其活跃连接与工作池。

### 为什么选择 Redis Streams（而非 pub/sub）？ {#why-redis-streams-not-pubsub}

- **持久性** —— `XADD` 会持久化消息；订阅者断开连接后，可从最后一次确认（ack）的 ID 处恢复消费。
- **消费者组** —— 多个聚合器 Pod 可协同分担负载，并提供至少一次（at-least-once）投递保证。
- **可回放** —— 调试时可让聚合器从更早的流 ID 重新运行。

pub/sub 属于“发后即忘”（fire-and-forget）模式——适合缓存失效通知，但不适合绝不能丢失的原始数据。

### 注意事项 {#gotchas}

- **保持单一 collector 进程。** 如果你将 collector 扩缩容为 `instances: 2`，两个实例都会连接同一交易所——这不仅会触发限流，还会产生重复的 tick 数据。
- **流积压风险。** 如果聚合器处理滞后，XADD 最终会失败，或导致流无限增长。务必监控流长度（`XLEN`），并在生产者端设置 `MAXLEN ~` 裁剪上限。
- **滚动重启时的消费者组 ID 冲突。** 使用稳定的消费者 ID，以确保再平衡过程干净可靠。Omnitron 会向每个托管进程注入 `OMNITRON_APP_NAME`（在栈模式下还会注入 `OMNITRON_PROJECT` / `OMNITRON_STACK`）——请基于这些环境变量派生消费者 ID，而不是在每次启动时生成随机值。（由于不存在按实例区分的 `OMNITRON_INSTANCE_ID`，进程池中的各个实例无法通过环境变量单独寻址，这也是此处建议将流消费者保持为单实例的另一原因。）

## 2. 采用 P2C 负载均衡的 CPU 密集型工作进程池 {#2-cpu-bound-worker-pool-with-p2c-balancing}

**适用场景：** 请求路径中包含高开销 CPU 计算（图像转换、视频转码、零知识证明生成、机器学习推理、K 线聚合）。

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

编排器的负载均衡器采用 **二选一幂等均衡（power-of-two-choices）** 策略：随机挑选 2 个工作进程，并将任务分发给当前负载更低的一个。该策略计算开销低且均衡效果接近最优——在负载倾斜场景下优于轮询（round-robin）。

### 调用工作进程池 {#calling-the-pool}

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

- **工作进程在多次调用之间必须保持无状态。** 进程池调度会随机选择任意工作进程——如果某次请求将状态保存在工作进程内存中供下次请求使用，就会导致状态不一致。
- **每个工作进程的启动开销较大。** N 个派生进程意味着所有进程内模块都会加载 N 份副本——Sharp / Tensorflow 等模块的内存占用将按比例增长。请合理设置 `instances`。
- **`topology.access` 为必填项。** 若缺少此配置，在工作服务上调用 `queryInterface` 将返回空结果——http 进程会静默回退到进程内执行，令你疑惑为何进程池始终处于空闲状态。

## 3. 调度器触发并分发至进程池的任务 {#3-scheduler-triggered-work-dispatched-to-a-pool}

**适用场景：** 周期性 CPU 计算任务（夜间 K 线生成、报表汇总、缓存预热）。

### 拓扑结构 {#topology-2}

调度器运行在 http 进程（或任意常驻进程）中，并通过 `topology` 将任务分发到同级工作进程池。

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

`@Cron` 和 `CronExpression` 从 `@omnitron-dev/titan-scheduler` 导入（与核心 `@omnitron-dev/titan` 装饰器分属不同包）。`CronExpression` 是由标准 5 字段和 6 字段预设调度表达式（例如 `CronExpression.EVERY_5_MINUTES` 和 `CronExpression.EVERY_HOUR`）组成的类型联合。

核心模式：**由常驻进程承载调度逻辑，由进程池实际执行任务。** 这既能保持 http 事件循环的响应速度（它只负责派发任务），也能将工作进程池与正常请求流量隔离开来。

### 注意事项 —— 调度器宿主进程上的 `instances > 1` {#gotcha--instances--1-on-the-scheduler-host}

如果 http 进程本身也以进程池形式运行（例如 `instances: 4`），那么 `@Cron` 每次触发时都会执行 4 次。解决方式如下二选一：

- 将调度器运行在专用的单实例进程中；或者
- 启用带分布式锁的 `titan-scheduler.persistence`，确保每个周期仅有一个实例触发执行。

## 4. WebSocket 实时应用与 HTTP RPC 并行运行 {#4-websocket-realtime-app-alongside-http-rpc}

**适用场景：** 需要同时提供请求/响应式 RPC 与实时推送能力的应用（聊天、通知、实时仪表盘）。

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

单个进程同时服务于两种传输协议；客户端可根据自身会话模式按需选择。网关会将 `/api/realtime/` 路由到 `:3005`，并将 `/ws/` 路由到 `:3006`。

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

`proxy_read_timeout 7d` 可确保长连接在网关空闲期间不会被断开。

### 注意事项 {#gotchas-2}

- **WS 鉴权仅在升级请求（upgrade request）阶段执行。** 令牌轮换后最稳妥的做法是关闭并重新建立 WS 连接——切勿尝试对已建立的实时套接字进行重新鉴权。
- **将实时服务扩展到多个 Pod 时需配置会话粘性（Sticky session）。** 可使用粘性负载均衡，或按用户 ID 哈希进行路由。
- **不要在多个 Pod 之间混用或共享 `realtime` 与 `http` 端口。** WS 请求必须准确落到持有该用户套接字连接的那个 Pod 上。

## 5. 多步骤充值 / 结算流水线 {#5-multi-step-deposit--settlement-pipeline}

**适用场景：** 跨越多个进程或外部系统的业务工作流（支付处理、供应链流转步骤、多阶段机器学习流水线）。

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

工作进程配置了 `critical: false` —— 即使它不可用，也不会将整个应用标记为崩溃/不健康状态，也不会向其监控器升级告警。失败的充值记录会通过指标暴露出来，并在下一次轮询时重试。

### 为什么要单独拆分工作进程？ {#why-a-separate-worker-process}

- **崩溃隔离。** 一条异常的 mempool 记录只会让工作进程崩溃，而不会影响 http 服务面；崩溃重启机制会单独恢复 `deposit-worker`，无需重启 `http`。
- **独立的可观测性。** 工作进程日志可单独筛选，指标也可按工作进程打标。
- **应用滚动重载。** `omnitron reload ledger` 会通过 `ProcessSupervisor` 依次轮转重启每个子进程（注意：`omnitron restart <app>` 针对的是如 `ledger` 这样的顶层注册应用，而非单个子进程名称）。

## 6. 带图像转换能力的对象存储 {#6-object-storage-with-image-transforms}

**适用场景：** 提供用户上传媒体文件服务，并按需执行实时转换（缩放、格式转换、加水印）的任何服务。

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

- **自定义路由可能会绕过 RPC 鉴权。** 上述示例显式调用了 `assertAccess('read')`。切勿遗漏此检查——历史上因“公开预览”路由而导致私有数据泄露的事故屡见不鲜。
- **`maxRequestSize: '10gb'`** 是少数需要显式覆盖的选项之一，因为 Node 默认限制在此场景下不切实际。请务必显式设置。
- **流式传输响应。** 不要将转换后的图像完整缓冲到内存中，请直接通过管道输出到 `Response.body`。

## 7. 基于 RLS 的多租户数据隔离 {#7-per-tenant-data-isolation-via-rls}

**适用场景：** 多个租户的数据存储在同一个 Postgres 实例中、由应用层强制实施数据隔离的多租户 SaaS 系统。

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

扇出链路中的每个后端都使用**完全相同**的调用包装器——因此无论调用来自 http、websocket 还是服务间通信，策略都会统一生效。

### 在管理员操作中绕过 RLS {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` 在设计上就是醒目的标记——它会直接出现在代码审查的 diff 中。审计时可直接全局检索它。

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

对于由栈（stack）管理的维护窗口，请使用内置的栈维护命令（或通过[宿主机接管的公共入口](./infrastructure.md#host-owned-public-ingress)发布 `[{ "path": "/", "deny": 503 }]`，以在不影响其他租户的前提下单独拦截指定租户）：

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

无需重启守护进程，无需重新配置负载均衡器，瞬时切换生效。

## 9. 基于 Onion 路由的运维控制台 {#9-onion-routed-operator-console}

**适用场景：** 不应暴露公网 DNS / TLS 的敏感运维操作界面（管理后台 Web 应用、故障应急仪表盘）。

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

在 tor 容器完成引导启动后（通常需要 30–90 秒），`omnitron tor` 会输出对应的 `.onion` 地址。密钥存储在持久化卷中，因此重启后仍会保留相同地址。

这属于纵深防御措施——它不能替代 RBAC，但可以彻底将运维界面从公网扫描视野中移除。

## 10. 通过拓扑实现应用内进程网格 {#10-cross-app-service-mesh-via-topology}

**适用场景：** 将单个应用拆分为多个专用进程（例如一个 HTTP 网关进程与一个可扩缩容的工作进程池），使其无需手动配置 URL 或端口即可互相调用各自的 Netron 服务。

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

在底层，Omnitron 会为本次应用启动创建一个私有的 Netron 命名空间和 Unix 套接字（`rpc.sock`）。`http` 进程会通过依赖注入（DI）在 `createToken('topology:PriceFeed')` 下获得一个具备负载均衡能力的代理。

:::note{title="应用边界"}
`topology.expose` 和 `topology.access` 仅在**单次应用启动内部**解析（`ApplicationTopology` 会隔离每个应用的总线——参见[应用服务隔离](./topology.md#application-service-isolation)）。如需调用由*其他*应用托管的服务，请通过其配置的 Netron HTTP/WebSocket 端点显式连接（`netron.connect(...)`），或通过基础设施共享数据。
:::

## 11. 共享基础设施下的独立应用数据库 {#11-per-app-database-with-shared-infrastructure}

**适用场景：** 需要实现数据隔离但又不想让基础设施过度膨胀的应用。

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

Omnitron 识别到两个 `database: true` 声明后，会只部署一个 Postgres 容器，在其中分别创建 `ledger` 数据库和 `media` 数据库，并向各自应用注入对应数据库名称的 `DATABASE_URL`。

每个应用仅从环境变量读取自己的 `DATABASE_URL`，完全感知不到彼此的存在。备份操作也可以单独针对某一个数据库执行，互不干扰。

## 12. 使用共享工作区依赖的开发热重载 {#12-dev-hot-reload-with-shared-workspace-deps}

**适用场景：** 应用程序和共享库均从源码协同开发的 Monorepo。

使用源码入口点，路径相对于项目配置：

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

引导编译器和应用打包器必须使用相同的包解析策略。TypeScript 工作区入口点属于编译导入图的一部分，包括它们的相对导入和装饰器。已编译的包和 Node 内置模块保持外部引用。Esbuild 随后会监听已导入工作区源码的变更并重新构建受影响的应用程序；对于导出源码的包，无需额外的库监听器。

共享库保留对其自身依赖项的所有权。如果它导入了仅在该库中声明的已编译包，则运行时构建必须保留完全相同的解析结果和版本。应用程序不应仅仅为了让打包后的开发入口能够加载而重复声明这些依赖项。生成的本地构建随工作区安装一同移动；发布归档则使用经过独立验证的依赖闭包。

引导式应用程序使用此导入图。`watch.directory`、`watch.include` 和 `watch.ignore` 用于为基于命令的应用程序配置文件系统监听器；在其中添加目录不会扩展引导式应用程序的导入图。仅导出 `dist` 的包属于已编译依赖项：编辑其未被导入的 `src` 无法自动触发使用方的重新构建。

在验收开发环境配置之前，请在隔离的测试夹具中修改一个共享库，并同时验证最新的定义读取与应用程序重新构建。仅凭一次成功的发布构建并不足以验证该源码路径。在后端升级后，较旧的常驻所有者仍可能在使用不兼容的定义编译器。请检查 `omnitron backend status` 并验证该所有者的源码路径；仅通过经过评审且能保留其他工作负载的过渡方式来替换它。

## 13. 按栈部署双数据库 {#13-two-database-deploy-per-stack}

**适用场景：** 在同一台主机上运行 dev 与 staging 环境而不产生冲突。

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

两个栈并行运行。`omnitron stack start <project> dev` 用于运行 dev 栈；staging 栈亦然。两者之间不共享任何状态。

## 14. 与 RPC 并行的 Webhook 接收器 {#14-webhook-receiver-alongside-rpc}

**适用场景：** 与推送事件的第三方服务集成（如支付服务商、Git 平台、SaaS 通知）。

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

模式：**快速响应确认，异步处理工作。** 第三方 Webhook 发送方的超时限制通常非常严格（一般为 5 秒）；在几毫秒内返回 `200 OK` 可以避免请求进入对方的重试列表。

## 另请参阅 {#see-also}

- [最佳实践](./best-practices.md) — 贯穿所有实践方案的通用模式
- [配置](./configuration.md) — 本文使用的所有配置选项
- [基础设施](./infrastructure.md) — 声明式资源配置
- [编排器](./orchestrator.md) — 编排器如何运行上述所有流程
