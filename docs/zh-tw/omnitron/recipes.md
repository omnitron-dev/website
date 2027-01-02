---
sidebar_position: 13
id: "zh-tw/omnitron/recipes"
slug: "/zh-tw/docs/omnitron/recipes"
title: "實戰範例"
description: "針對常見多程序模式的逐步解決方案。"
locale: "zh-tw"
canonicalId: "omnitron/recipes"
canonicalSha256: "46bd29a56229bd24"
---

# 實戰範例 {#recipes}

可複製並依據需求調整的實用模式，涵蓋正式環境中反覆出現的各種維運架構。每個範例都會展示拓撲結構、實現該結構的 `defineSystem` 寫法，以及值得注意的常見陷阱。

全文皆採用通用範例名稱：請替換為符合您領域的名稱。

## 1. 基於串流的扇入架構（擷取 → 彙總 → 服務） {#1-stream-based-fan-in-ingest--aggregate--serve}

**適用時機：** 當即時資料從大量外部來源湧入（例如交易所 WebSocket、IoT 感測器、合作夥伴 API），且在儲存與對外提供服務前需要先進行彙總時。

### 拓撲結構 {#topology}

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

四個各自負責不同工作的 `IProcessEntry`：

- **`collector`** — 由單一程序持有所有外部 WebSocket 連線，並將原始 tick 資料發佈至 Redis 串流。僅執行單一執行個體（您不會希望 N 個 Pod 各自開啟相同的交易所 WebSocket 連線）。
- **`stream-aggregator`** — 消費串流資料、計算 VWAP／各交易對彙整數據，並寫入 Postgres 與快取。搭配消費者群組（consumer group）的單一執行個體，可讓您日後透過增加執行個體進行水平擴展。
- **`ohlcv-aggregator`** — CPU 密集型的 K 線生成（5m / 1h / 1d）。由 N 個背景工作程序組成的集區，並採用 P2C 負載平衡。
- **`http`** — 公開讀取 API 與 `@Cron` 觸發器，透過 `topology.access` 將任務分派給 ohlcv 工作集區。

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

應用程式會依照 `dependsOn` 的反序停止（`stopAll()` 目前未使用 `defineSystem().shutdown.priority`），而此應用程式內的各程序會在結束前排空其使用中的連線與集區。

### 為什麼選擇 Redis 串流（而非 pub/sub）？ {#why-redis-streams-not-pubsub}

- **持久性** — XADD 會持久化資料；訂閱者斷線後可從上次已確認（ack）的 ID 繼續接收。
- **消費者群組** — 多個彙總器 Pod 可以透過「至少一次（at-least-once）」的傳遞保證來分擔工作。
- **重播** — 除錯時可從較早的串流 ID 重新執行彙總器。

Pub/sub 屬於射後不理（fire-and-forget）的模式——用於快取失效沒問題，但並不適合用於不能遺失的原始資料。

### 注意事項 {#gotchas}

- **單一 collector 程序。** 如果您將 collector 擴展為 `instances: 2`，兩個程序都會連線至同一個交易所——結果不是觸發速率限制，就是收到重複的 tick 資料。
- **串流積壓。** 如果彙總器處理速度落後，XADD 最終會失敗，或導致串流無限制成長。請監控串流長度（`XLEN`），並在生產端設定 `MAXLEN ~` 裁剪上限。
- **滾動重啟時的消費者群組 ID 衝突。** 請使用穩定的消費者 ID，以確保重新平衡（rebalancing）能乾淨俐落地進行。Omnitron 會將 `OMNITRON_APP_NAME`（在堆疊模式下還包含 `OMNITRON_PROJECT` / `OMNITRON_STACK`）注入每個受管理的程序——請依據這些環境變數衍生消費者 ID，而不是在每次啟動時產生隨機值。（系統並未提供個別執行個體的 `OMNITRON_INSTANCE_ID`；集區執行個體無法透過環境變數單獨定址，這也是此處將串流消費者維持單一執行個體的另一個原因。）

## 2. 採用 P2C 平衡的 CPU 密集型工作集區 {#2-cpu-bound-worker-pool-with-p2c-balancing}

**適用時機：** 需要大量 CPU 運算的請求路徑（圖片轉換、影片轉碼、ZK 證明生成、機器學習推論、K 線彙總）。

### 拓撲結構 {#topology-1}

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

協調器的負載平衡器採用 **二選一冪次法則（power-of-two-choices，P2C）**：隨機挑選 2 個背景工作程序，並分派給負載較輕的那一個。計算成本低且接近最佳平衡——在負載傾斜的情況下表現優於輪詢（round-robin）。

### 呼叫集區 {#calling-the-pool}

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

### 注意事項 {#gotchas-1}

- **背景工作程序在多次呼叫之間必須保持無狀態。** 集區分派會挑選任意工作程序——若某次請求將狀態儲存在工作程序記憶體中以供下次請求使用，將會導致狀態不一致。
- **每個工作程序的啟動負載較重。** N 個衍生程序代表任何程序內模組都會有 N 份複本——Sharp / Tensorflow 等套件會按比例消耗記憶體，請適度調整 `instances` 數量。
- **必須設定 `topology.access`。** 若缺少此設定，對工作服務呼叫 `queryInterface` 將不會回傳任何結果——http 程序會默默退回在自身程序內執行，讓您納悶為何集區一直處於閒置狀態。

## 3. 由排程器觸發並分派至集區的任務 {#3-scheduler-triggered-work-dispatched-to-a-pool}

**適用時機：** 週期性的 CPU 運算任務（每日夜間 K 線生成、報表彙總、快取預熱）。

### 拓撲結構 {#topology-2}

排程器執行於 http 程序（或任何常駐程序）中，並透過 `topology` 將任務分派給同層級的工作集區。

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

`@Cron` 與 `CronExpression` 匯入自 `@omnitron-dev/titan-scheduler`（這是與核心 `@omnitron-dev/titan` 裝飾器分開的獨立套件）。`CronExpression` 是標準 5 欄位與 6 欄位預設排程的型別聯集（例如 `CronExpression.EVERY_5_MINUTES` 與 `CronExpression.EVERY_HOUR`）。

設計模式：**由常駐程序持有排程；由集區執行任務。** 這能讓 http 事件迴圈維持高回應性（僅負責分派），同時將集區與請求流量隔離。

### 注意事項 — 排程器主機上的 `instances > 1` {#gotcha--instances--1-on-the-scheduler-host}

如果 http 程序本身也以集區模式執行（`instances: 4`），`@Cron` 在每個時間點就會觸發 4 次。解決方式為：

- 在專用的單一執行個體程序中執行排程器，或
- 搭配分散式鎖使用 `titan-scheduler.persistence`，確保每個時間點只有一個執行個體會觸發。

## 4. 與 HTTP RPC 並行的 WebSocket 即時應用程式 {#4-websocket-realtime-app-alongside-http-rpc}

**適用時機：** 同時提供請求／回應式 RPC 與即時推播功能的應用程式（聊天室、通知系統、即時儀表板）。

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

由單一程序同時提供兩種傳輸協定；用戶端可依其工作階段模式選擇合適的方式。閘道會將 `/api/realtime/` 路由至 `:3005`，並將 `/ws/` 路由至 `:3006`。

### 閘道設定片段 {#gateway-snippet}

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

`proxy_read_timeout 7d` 可讓長連線在閘道閒置期間保持不斷線。

### 注意事項 {#gotchas-2}

- **WebSocket 驗證** 僅在 **連線升級（upgrade）請求** 時執行。在權杖輪替後關閉並重新開啟 WebSocket 是最安全的模式——請勿嘗試對已建立的連線進行重新驗證。
- 將即時服務擴展至多個 Pod 時需設定 **黏性工作階段（Sticky session）**。請使用支援黏性連線的負載平衡器，或依使用者 ID 雜湊進行路由。
- **請勿跨 Pod 共用 `realtime` 與 `http` 連接埠。** WebSocket 連線必須精準導向持有該使用者 socket 的 Pod。

## 5. 多步驟儲值／結算管線 {#5-multi-step-deposit--settlement-pipeline}

**適用時機：** 跨越多個程序或外部系統的工作流程（金流處理、供應鏈步驟、多階段機器學習管線）。

### 拓撲結構 {#topology-3}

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

此背景工作程序設定為 `critical: false`——即使其中斷，也不會將應用程式標記為當機或不健康，也不會向上回報至其監督器。失敗的儲值會透過指標呈現，並在下次輪詢時重試。

### 為什麼要使用獨立的背景工作程序？ {#why-a-separate-worker-process}

- **當機隔離。** 異常的記憶體池（mempool）項目只會讓背景工作程序終止，而不會影響 http 服務介面；當機重啟會單獨恢復 `deposit-worker`，無須重啟 `http`。
- **獨立的可觀測性。** 背景工作程序的日誌可單獨篩選；指標也可依工作程序進行標記。
- **應用程式滾動重新載入。** `omnitron reload ledger` 會透過 `ProcessSupervisor` 依序輪替各個子程序（請注意，`omnitron restart <app>` 的目標是頂層已註冊的應用程式，例如 `ledger`，而非單一子程序名稱）。

## 6. 搭配圖片轉換的物件儲存服務 {#6-object-storage-with-image-transforms}

**適用時機：** 提供使用者上傳媒體檔案並套用隨選轉換（縮放尺寸、格式轉換、加浮水印）的服務。

### 拓撲結構 {#topology-4}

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

### 與 RPC 並存的自訂路由 {#custom-route-alongside-rpc}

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

### 注意事項 {#gotchas-3}

- **自訂路由可能會繞過 RPC 驗證。** 上述範例明確呼叫了 `assertAccess('read')`。切勿省略此檢查——過去曾發生過無數起「公開預覽」路由洩漏私人資料的案例。
- **`maxRequestSize: '10gb'`** 是少數幾個 Node 預設值不切實際的設定之一，請明確進行指定。
- **以串流方式回傳回應。** 請勿將轉換後的圖片緩衝至記憶體中；請直接將資料導流（pipe）至 `Response.body`。

## 7. 透過 RLS 實現各租戶資料隔離 {#7-per-tenant-data-isolation-via-rls}

**適用時機：** 多租戶 SaaS 系統，由單一 Postgres 執行個體保存多個租戶的資料，並由應用程式強制執行隔離。

### 實作模式 {#pattern}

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

扇出架構中的每個後端都會使用 **相同的** 呼叫包裝器——因此無論呼叫來自 http、websocket 還是服務間通訊，原則都會一致生效。

### 在管理員操作中略過 RLS {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` 的設計刻意十分顯眼——它會直接出現在程式碼審查的差異比較中。進行稽核時請搜尋此裝飾器。

## 8. 支援熱重載的維護模式 {#8-hot-reloadable-maintenance-mode}

**適用時機：** 排程停機維護、緊急應變或優雅降級。

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

對於由堆疊管理的維護時段，請使用內建的堆疊維護指令（或透過 [主機持有的公開輸入流量](./infrastructure.md#host-owned-public-ingress) 發佈 `[{ "path": "/", "deny": 503 }]`，即可在不影響其他租戶的情況下暫停單一租戶的存取）：

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

無須重啟常駐程式、無須重新設定負載平衡器，即可即時切換。

## 9. 透過洋蔥路由存取的維運主控台 {#9-onion-routed-operator-console}

**適用時機：** 不應暴露於公開 DNS / TLS 的敏感維運介面（管理員網頁應用程式、事件儀表板）。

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

在 Tor 容器完成啟動（通常需要 30–90 秒）後，`omnitron tor` 會印出 `.onion` 位址。金鑰儲存在持久化磁碟區中，因此重啟後仍會保留相同的位址。

這是一種縱深防禦機制——雖然不能取代 RBAC，但能徹底將維運介面從公開網路掃描中隱藏。

## 10. 透過拓撲實現應用程式內程序網格 {#10-cross-app-service-mesh-via-topology}

**適用時機：** 將單一應用程式拆分為多個專責程序（例如一個 HTTP 閘道程序與一個已擴展的工作集區），讓它們在無須手動設定 URL 或連接埠的情況下互相呼叫彼此的 Netron 服務。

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

在底層，Omnitron 會為這次應用程式啟動建立私有的 Netron 命名空間與 Unix socket（`rpc.sock`）。`http` 程序則會透過相依性注入（DI），在 `createToken('topology:PriceFeed')` 下取得一個具備負載平衡功能的代理。

:::note{title="應用程式邊界"}
`topology.expose` 與 `topology.access` 僅會在 **單一應用程式啟動範圍內** 進行解析（`ApplicationTopology` 會隔離每個應用程式的匯流排——請參閱 [應用程式服務隔離](./topology.md#application-service-isolation)）。若要呼叫由 *不同* 應用程式託管的服務，請明確透過其設定的 Netron HTTP/WebSocket 端點進行連線（`netron.connect(...)`），或透過基礎設施共享資料。
:::

## 11. 共用基礎設施下的各應用程式獨立資料庫 {#11-per-app-database-with-shared-infrastructure}

**適用時機：** 需要資料隔離但不想讓基礎設施過度膨脹的應用程式。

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

Omnitron 會識別這兩處的 `database: true` 宣告，佈建單一 Postgres 容器，在其中建立 `ledger` 與 `media` 兩個資料庫，並為每個應用程式注入帶有正確資料庫名稱的 `DATABASE_URL`。

每個應用程式皆從環境變數讀取自身的 `DATABASE_URL`，彼此完全不知曉對方的存在。備份作業也可以單獨針對其中一個資料庫進行，而不影響另一個資料庫。

## 12. 搭配共用工作區相依性的開發熱重載 {#12-dev-hot-reload-with-shared-workspace-deps}

**適用時機：** 應用程式與共用程式庫皆從原始碼一同開發的 monorepo。

使用原始碼進入點，路徑相對於專案設定：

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

引導編譯器與應用程式打包工具必須使用相同的套件解析原則。TypeScript 工作區進入點屬於已編譯的匯入圖形（import graph），包含其相對匯入與裝飾器（decorator）。已編譯的套件與 Node 內建模組則維持外部相依。Esbuild 會監看已匯入的工作區原始碼變更，並重新建置受影響的應用程式；對於匯出原始碼的套件而言，不需要第二個程式庫監看器。

共用程式庫會保留對其相依性的擁有權。如果它匯入了僅在該程式庫中宣告的已編譯套件，執行時期建置必須保留該確切的解析結果與版本。應用程式不應僅為了讓打包後的開發進入點能夠載入而重複宣告這些相依性。產生的本機建置會隨工作區安裝移動；發行封存檔則使用其獨立驗證過的相依性閉包。

引導應用程式會使用此匯入圖形。`watch.directory`、`watch.include` 與 `watch.ignore` 用於設定命令型應用程式的檔案系統監看器；在該處新增目錄並不會擴充引導應用程式的匯入圖形。僅匯出 `dist` 的套件屬於已編譯的相依性：編輯其未匯入的 `src` 無法自動重新建置取用端。

在驗收開發環境設定之前，請在隔離的測試夾具中變更共用程式庫，並驗證是否能重新讀取定義以及重新建置應用程式。僅有成功的發行建置並不足以驗證此原始碼路徑。在後端升級之後，較舊的常駐擁有者仍可能使用不相容的定義編譯器。請檢查 `omnitron backend status` 並驗證該擁有者的原始碼路徑；僅透過經審核且保留其他工作負載的轉換程序來進行替換。

## 13. 每個堆疊部署雙資料庫 {#13-two-database-deploy-per-stack}

**適用時機：** 在同一主機上同時執行 dev 與 staging 且不發生衝突。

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

兩個堆疊會並排執行。`omnitron stack start <project> dev` 用於執行 dev 堆疊；staging 亦同。兩者不共用任何狀態。

## 14. 隨 RPC 一同執行的 Webhook 接收端 {#14-webhook-receiver-alongside-rpc}

**適用時機：** 與會推送事件的第三方服務整合（金流供應商、Git 平台、SaaS 通知）。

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

設計模式：**快速確認，非同步處理。** 第三方 webhook 發送端通常設有嚴格的逾時限制（常見為 5 秒）；在數毫秒內回應 `200 OK` 可避免被列入其重試清單。

## 延伸閱讀 {#see-also}

- [最佳實務](./best-practices.md) — 跨所有實戰配方皆適用的模式
- [組態設定](./configuration.md) — 此處使用的所有選項
- [基礎架構](./infrastructure.md) — 宣告式佈建
- [編排器](./orchestrator.md) — 編排器如何執行這一切
