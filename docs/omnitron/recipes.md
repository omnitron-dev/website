---
id: "omnitron/recipes"
slug: "/docs/omnitron/recipes"
sidebar_position: 13
title: Recipes
description: Step-by-step solutions for common multi-process patterns.
---

# Recipes

Copy-and-adapt patterns for the operational shapes that
recur in production. Each recipe shows the topology, the
`defineSystem` shape that materialises it, and the gotchas
worth knowing.

Generic example names throughout: substitute what fits your
domain.

## 1. Stream-based fan-in (ingest → aggregate → serve) {#1-stream-based-fan-in-ingest--aggregate--serve}

**When to use:** real-time data flowing in from many external
sources (exchange websockets, IoT sensors, partner APIs);
needs aggregation before storage and serving.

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

Four `IProcessEntry`s, each with a distinct job:

- **`collector`** — one process holds every external WS connection
  and publishes raw ticks to a Redis stream. Single instance
  (you don't want N pods each opening the same exchange WS).
- **`stream-aggregator`** — consumes the stream, computes VWAP /
  per-symbol roll-ups, writes to Postgres + cache. Single
  instance with a consumer group lets you scale horizontally
  later by adding more.
- **`ohlcv-aggregator`** — CPU-bound candle generation
  (5m / 1h / 1d). Pool of N workers with P2C load balancing.
- **`http`** — public read API + `@Cron` triggers that dispatch
  work to the ohlcv pool via `topology.access`.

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

Apps stop in reverse `dependsOn` order (`defineSystem().shutdown.priority` is
currently unused by `stopAll()`), while processes inside this app drain their
active connections and pools before exit.

### Why Redis streams (not pub/sub)? {#why-redis-streams-not-pubsub}

- **Durability** — XADD persists; subscribers can disconnect and
  resume from the last ack'd id.
- **Consumer groups** — multiple aggregator pods can split work
  with at-least-once delivery.
- **Replay** — debug by re-running an aggregator from an earlier
  stream id.

Pub/sub is fire-and-forget — fine for cache invalidation, wrong
for raw data you can't afford to lose.

### Gotchas {#gotchas}

- **Single collector process.** If you scale collector to `instances: 2`,
  both will dial the same exchange — you'll either trip rate limits
  or get duplicate ticks.
- **Stream backlog.** If the aggregator falls behind, XADD eventually
  fails or the stream grows unboundedly. Monitor stream length
  (`XLEN`) and set a `MAXLEN ~` trim cap on the producer.
- **Consumer-group ID conflicts on rolling restart.** Use stable
  consumer IDs so rebalancing is clean. Omnitron injects
  `OMNITRON_APP_NAME` (plus `OMNITRON_PROJECT` / `OMNITRON_STACK`
  in stack mode) into every managed process — derive the consumer
  id from those rather than a random per-boot value. (There is no
  per-instance `OMNITRON_INSTANCE_ID`; pool instances aren't
  individually addressable via env, which is another reason to
  keep stream consumers single-instance here.)

## 2. CPU-bound worker pool with P2C balancing {#2-cpu-bound-worker-pool-with-p2c-balancing}

**When to use:** request paths that need expensive CPU work
(image transforms, video transcoding, ZK proof generation,
ML inference, candle aggregation).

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

The orchestrator's load balancer uses **power-of-two-choices**:
pick 2 random workers, dispatch to the less loaded one. Cheap to
compute, near-optimal balance — beats round-robin under skewed
load.

### Calling the pool {#calling-the-pool}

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

### Gotchas {#gotchas-1}

- **Workers must be stateless across calls.** Pool dispatch
  picks any worker — if a request stores state in worker memory
  for the next request, you'll be inconsistent.
- **Heavy boot per worker.** N forks means N copies of any
  in-process module — Sharp / Tensorflow / etc. cost RAM
  proportionally. Right-size `instances`.
- **`topology.access` is mandatory.** Without it, `queryInterface`
  on the worker service returns nothing — the http process
  silently falls back to in-process work and you wonder why
  the pool sits idle.

## 3. Scheduler-triggered work dispatched to a pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**When to use:** periodic CPU work (nightly candle generation,
report rollups, cache prewarming).

### Topology {#topology-2}

The scheduler runs in the http process (or any always-on
process); it dispatches work to a sibling pool via `topology`.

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

`@Cron` and `CronExpression` are imported from `@omnitron-dev/titan-scheduler`
(a separate package from the core `@omnitron-dev/titan` decorators).
`CronExpression` is a typed union of standard 5-field and 6-field preset
schedules (such as `CronExpression.EVERY_5_MINUTES` and
`CronExpression.EVERY_HOUR`).

Pattern: **always-on processes hold the schedule; pools execute
the work.** Keeps the http event loop responsive (it just
dispatches) and the pool isolated from request traffic.

### Gotcha — `instances > 1` on the scheduler host {#gotcha--instances--1-on-the-scheduler-host}

If the http process runs as a pool itself (`instances: 4`), the
`@Cron` fires 4× per tick. Either:

- Run the scheduler in a dedicated single-instance process, or
- Use `titan-scheduler.persistence` with distributed lock so only
  one instance fires per tick.

## 4. WebSocket realtime app alongside HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**When to use:** any app that serves both request/response RPC
and live push (chat, notifications, dashboards).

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

One process serves both transports; clients can use whichever
suits their session pattern. The gateway routes `/api/realtime/`
to `:3005` and `/ws/` to `:3006`.

### Gateway snippet {#gateway-snippet}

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

`proxy_read_timeout 7d` lets long-lived connections survive
gateway idle.

### Gotchas {#gotchas-2}

- **Auth on WS** runs on the **upgrade request** only. Closing
  and reopening WS after token rotation is the safest pattern —
  don't try to re-auth a live socket.
- **Sticky session** when scaling realtime to multiple pods.
  Either use sticky LB or route by user-id hash.
- **Don't share `realtime` and `http` ports across pods.** WS
  needs to land on the pod that holds the user's socket.

## 5. Multi-step deposit / settlement pipeline {#5-multi-step-deposit--settlement-pipeline}

**When to use:** workflows that span multiple processes /
external systems (payment processing, supply-chain steps,
multi-stage ML pipelines).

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

Worker is `critical: false` — its absence doesn't mark the app
crashed/unhealthy or escalate its supervisor. Failed deposits surface via
metrics and retry on next poll.

### Why a separate worker process? {#why-a-separate-worker-process}

- **Crash isolation.** A bad mempool entry kills the worker,
  not the http surface; crash restarts recover `deposit-worker`
  individually without restarting `http`.
- **Independent observability.** Worker logs are separately
  filterable; metrics tagged per worker.
- **Rolling app reload.** `omnitron reload ledger` cycles each
  child process sequentially via `ProcessSupervisor` (note that
  `omnitron restart <app>` targets a top-level registered app
  such as `ledger`, not an individual sub-process name).

## 6. Object storage with image transforms {#6-object-storage-with-image-transforms}

**When to use:** any service that serves user-uploaded media,
applies on-demand transforms (resize, format conversion,
watermarking).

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

### Custom route alongside RPC {#custom-route-alongside-rpc}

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

### Gotchas {#gotchas-3}

- **Custom routes can bypass RPC auth.** The example above
  explicitly calls `assertAccess('read')`. Don't omit this —
  history is full of "public preview" routes that leaked
  private data.
- **`maxRequestSize: '10gb'`** is one of the only places where
  the Node defaults are unrealistic. Set it explicitly.
- **Stream the response.** Don't buffer transformed images into
  memory; pipe directly to `Response.body`.

## 7. Per-tenant data isolation via RLS {#7-per-tenant-data-isolation-via-rls}

**When to use:** multi-tenant SaaS where one Postgres instance
holds data for many tenants and the application enforces
isolation.

### Pattern {#pattern}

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

Every backend in your fan-out uses the **same** invocation
wrapper — so the policy enforces uniformly whether the call
comes via http, websocket, or service-to-service.

### Bypassing RLS for admin operations {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` is loud by design — it appears in code review
diffs. Search for it during audit.

## 8. Hot-reloadable maintenance mode {#8-hot-reloadable-maintenance-mode}

**When to use:** scheduled downtime, emergency response, or
graceful degradation.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

For stack-managed maintenance windows, use the built-in stack maintenance
command (or publish `[{ "path": "/", "deny": 503 }]` through
[host-owned public ingress](./infrastructure.md#host-owned-public-ingress) to
hold one tenant without touching other tenants):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

No daemon restart, no LB reconfiguration, instant flip.

## 9. Onion-routed operator console {#9-onion-routed-operator-console}

**When to use:** sensitive operator surfaces (admin webapp,
incident dashboards) that should not have public DNS / TLS.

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

`omnitron tor` prints the `.onion` addresses after the tor
container bootstraps (typically 30–90 s). The keys live in a
persistent volume; same address survives restart.

Defence in depth — not a substitute for RBAC, but it removes
the operator surface from public scanning entirely.

## 10. Intra-app process mesh via topology {#10-cross-app-service-mesh-via-topology}

**When to use:** splitting one application into specialized processes (for
example, an HTTP gateway process and a scaled worker pool) that call each
other's Netron services without manual URLs or ports.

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

Behind the scenes Omnitron creates a private Netron namespace and Unix socket
(`rpc.sock`) for this application launch. The `http` process gets a
load-balanced proxy injected via DI under `createToken('topology:PriceFeed')`.

:::note{title="Application boundary"}
`topology.expose` and `topology.access` resolve only **within a single
application launch** (`ApplicationTopology` isolates each application's bus —
see [application service isolation](./topology.md#application-service-isolation)).
To call a service hosted by a *different* application, connect explicitly over
its configured Netron HTTP/WebSocket endpoint (`netron.connect(...)`) or share
data through infrastructure.
:::

## 11. Per-app database with shared infrastructure {#11-per-app-database-with-shared-infrastructure}

**When to use:** apps that need data isolation without infra
sprawl.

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

Omnitron sees both `database: true` declarations, provisions
one Postgres container, creates a `ledger` database and a `media`
database inside it, injects per-app `DATABASE_URL` with the
right database name.

Each app reads its `DATABASE_URL` from env and has no idea the
other exists. Backups can target one database without touching
the other.

## 12. Dev hot-reload with shared workspace deps {#12-dev-hot-reload-with-shared-workspace-deps}

**When to use:** a monorepo whose applications and shared libraries are developed
from source together.

Use source entry points, with paths relative to the project configuration:

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

In `omnitron.stacks.json`:

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

The bootstrap compiler and application bundler must use the same package
resolution policy. TypeScript workspace entry points belong in the compiled
import graph, including their relative imports and decorators. Compiled packages
and Node built-ins remain external. Esbuild then observes changes to the imported
workspace sources and rebuilds the affected application; no second library
watcher is necessary for source-exporting packages.

A shared library keeps ownership of its dependencies. If it imports a compiled
package declared only in that library, the runtime build must retain that exact
resolution and version. Applications should not repeat those dependencies merely
to make a bundled development entry load. Generated local builds move with the
workspace installation; release archives use their independently verified
dependency closure.

Bootstrap applications use this import graph. `watch.directory`, `watch.include`
and `watch.ignore` configure the filesystem watcher for command-based
applications; adding directories there does not extend a bootstrap application's
import graph. A package exporting only `dist` is a compiled dependency: editing
its unimported `src` cannot automatically rebuild a consumer.

Before accepting a development setup, change a shared library in an isolated
fixture and verify both a fresh definition read and an application rebuild. A
successful release build alone does not verify this source path. An older
resident owner can still use an incompatible definition compiler after a backend
upgrade. Inspect `omnitron backend status` and qualify that owner's source path;
replace it only through a reviewed transition that preserves the other workloads.

## 13. Two-database deploy per stack {#13-two-database-deploy-per-stack}

**When to use:** running dev + staging on the same host without
collisions.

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

Both stacks run side-by-side. `omnitron stack start <project> dev`
runs the dev stack; same for staging. They share no state.

## 14. Webhook receiver alongside RPC {#14-webhook-receiver-alongside-rpc}

**When to use:** integrating with third-party services that push
events (payment providers, git platforms, SaaS notifications).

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

Pattern: **acknowledge fast, work async.** Third-party webhook
senders timeout aggressively (often 5 s); responding `200 OK`
within milliseconds keeps you off their retry list.

## See also {#see-also}

- [Best practices](./best-practices.md) — patterns that appear
  across all recipes
- [Configuration](./configuration.md) — every option used here
- [Infrastructure](./infrastructure.md) — declarative provisioning
- [Orchestrator](./orchestrator.md) — how the orchestrator runs all this
