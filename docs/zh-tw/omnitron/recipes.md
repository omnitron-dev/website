---
sidebar_position: 13
id: "zh-tw/omnitron/recipes"
slug: "/zh-tw/docs/omnitron/recipes"
title: "實戰範例"
description: "常見多程序架構模式的逐步實作指南。"
locale: "zh-tw"
canonicalId: "omnitron/recipes"
canonicalSha256: "859339e7ecc5329c"
---

# 實戰範例 {#recipes}

針對正式環境中反覆出現的維運架構，提供可直接複製並調整的實作模式。每個範例都包含拓撲結構、具象化該架構的 `defineSystem` 設定方式，以及值得留意的常見陷阱。

全文皆採用通用的範例名稱：請自行替換為符合您領域的名稱。

## 1. 基於串流的扇入架構（擷取 → 彙總 → 提供服務） {#1-stream-based-fan-in-ingest--aggregate--serve}

**適用時機：** 即時資料從大量外部來源湧入（交易所 WebSocket、物聯網感測器、合作夥伴 API）；在儲存與提供服務之前需要先進行彙總處理。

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

四個各自負責明確任務的 `IProcessEntry`：

- **`collector`** — 由單一程序持有所有外部 WS 連線，並將原始 Tick 資料發布至 Redis stream。採用單一執行個體（您不會希望有 N 個 Pod 各自開啟相同的交易所 WS 連線）。
- **`stream-aggregator`** — 消費串流、計算 VWAP / 各交易對彙整資料，並寫入 Postgres 與快取。搭配消費者群組的單一執行個體，能讓您在日後透過增加執行個體輕鬆水平擴展。
- **`ohlcv-aggregator`** — CPU 密集型的 K 線產生作業（5 分鐘 / 1 小時 / 1 天）。由 N 個背景工作程序組成池，並採用 P2C 負載平衡。
- **`http`** — 對外公開的唯讀 API，以及透過 `topology.access` 將工作派送至 OHLCV 工作池的 `@Cron` 觸發器。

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

應用程式會依照 `dependsOn` 的反向順序停止（`defineSystem().shutdown.priority` 目前尚未被 `stopAll()` 使用），而此應用程式內的程序則會在結束前排空其使用中的連線與工作池。

### 為何使用 Redis Streams（而非 pub/sub）？ {#why-redis-streams-not-pubsub}

- **持久性** — XADD 會持久化資料；訂閱者即使斷線，也能從最後一個已確認（ack）的 ID 接續讀取。
- **消費者群組** — 多個彙總器 Pod 可以分擔工作量，並確保「至少一次（at-least-once）」的傳遞語意。
- **重播能力** — 除錯時可從較早的串流 ID 重新執行彙總器。

Pub/sub 屬於射後不理（fire-and-forget）機制——適合用於快取失效通知，但不適合用於不能遺失的原始資料。

### 常見陷阱 {#gotchas}

- **單一 collector 程序。** 如果您將 collector 擴展為 `instances: 2`，兩個執行個體會連線至同一個交易所——這不僅容易觸發速率限制，還會產生重複的 Tick 資料。
- **串流積壓。** 如果彙總器處理速度落後，XADD 最終可能會失敗，或導致串流無限制成長。請監控串流長度（`XLEN`），並在生產端設定 `MAXLEN ~` 修剪上限。
- **滾動重啟時的消費者群組 ID 衝突。** 請使用穩定的消費者 ID，以確保重新平衡過程乾淨俐落。Omnitron 會在每個受管理的程序中注入 `OMNITRON_APP_NAME`（在堆疊模式下還會注入 `OMNITRON_PROJECT` / `OMNITRON_STACK`）——請從這些環境變數推導出消費者 ID，而非使用每次啟動隨機產生的數值。（系統並未提供每個執行個體專屬的 `OMNITRON_INSTANCE_ID`；工作池執行個體無法透過環境變數單獨定址，這也是建議在此處將串流消費者維持為單一執行個體的另一個原因。）

## 2. 具備 P2C 負載平衡的 CPU 密集型工作池 {#2-cpu-bound-worker-pool-with-p2c-balancing}

**適用時機：** 請求路徑中需要執行昂貴的 CPU 運算作業（影像轉換、影片轉碼、ZK 證明產生、ML 推論、K 線彙總）。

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

協調器的負載平衡器採用 **二選一冪次選擇（power-of-two-choices，P2C）**：隨機挑選 2 個背景工作程序，並將工作派送給負載較低的那一個。計算成本低且具備接近最佳化的平衡效果——在負載分佈不均時表現優於輪詢（round-robin）。

### 呼叫工作池 {#calling-the-pool}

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

### 常見陷阱 {#gotchas-1}

- **背景工作程序在多次呼叫之間必須是無狀態的。** 工作池派送時會挑選任一背景工作程序——如果某次請求將狀態儲存在該工作程序的記憶體中供下次請求使用，將會導致資料不一致。
- **每個背景工作程序的高啟動成本。** N 個分支程序（fork）代表任何程序內模組都會有 N 份複本——Sharp / Tensorflow 等套件會成比例地消耗記憶體。請妥善評估並設定適當的 `instances` 數量。
- **`topology.access` 為必填項目。** 若未設定它，在工作程序服務上呼叫 `queryInterface` 將不會回傳任何結果——http 程序會靜默地退回程序內執行，讓您困惑為何工作池一直處於閒置狀態。

## 3. 由排程器觸發並派送至工作池的作業 {#3-scheduler-triggered-work-dispatched-to-a-pool}

**適用時機：** 週期性的 CPU 運算作業（每日夜間 K 線產生、報表彙整、快取預熱）。

### 拓撲結構 {#topology-2}

排程器在 http 程序（或任何常駐程序）中執行；並透過 `topology` 將工作派送至同級工作池。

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

`@Cron` 是從 `@omnitron-dev/titan-scheduler` 匯入（與核心 `@omnitron-dev/titan` 裝飾器分屬不同套件）。此處展示的 6 欄位格式在開頭包含秒數欄位；標準的 5 欄位格式同樣適用。

核心模式：**由常駐程序維護排程；由工作池負責執行作業。** 這能讓 http 的事件迴圈保持高回應度（它只負責派送），並使工作池與請求流量隔離。

### 常見陷阱 — 排程器主機設定 `instances > 1` {#gotcha--instances--1-on-the-scheduler-host}

如果 http 程序本身也作為工作池執行（例如 `instances: 4`），`@Cron` 每次觸發時就會執行 4 次。您有以下兩種解決方式：

- 在專用的單一執行個體程序中執行排程器，或
- 使用搭配分散式鎖定的 `titan-scheduler.persistence`，確保每次時間點觸發時僅有一個執行個體執行。

## 4. 搭配 HTTP RPC 的 WebSocket 即時應用程式 {#4-websocket-realtime-app-alongside-http-rpc}

**適用時機：** 同時提供請求/回應型 RPC 與即時推播的應用程式（聊天室、通知系統、儀表板）。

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

單一程序同時提供兩種傳輸協定；用戶端可依據其工作階段模式選擇最適合的一種。閘道器會將 `/api/realtime/` 路由至 `:3005`，並將 `/ws/` 路由至 `:3006`。

### 閘道器設定片段 {#gateway-snippet}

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

`proxy_read_timeout 7d` 可讓長生命週期連線在閘道器閒置期間維持不斷線。

### 常見陷阱 {#gotchas-2}

- **WS 的驗證** 僅在 **升級請求（upgrade request）** 時執行。權杖輪換後，關閉並重新開啟 WS 連線是最安全的做法——請勿嘗試對運作中的 Socket 重新進行驗證。
- **黏性工作階段（Sticky session）** 適用於將即時服務擴展至多個 Pod 時。請使用黏性負載平衡器，或依使用者 ID 雜湊進行路由。
- **切勿在多個 Pod 之間共用 `realtime` 與 `http` 連接埠。** WS 請求必須準確導向持有該使用者 Socket 的 Pod。

## 5. 多步驟入金 / 結算管線 {#5-multi-step-deposit--settlement-pipeline}

**適用時機：** 橫跨多個程序 / 外部系統的工作流程（支付處理、供應鏈步驟、多階段 ML 管線）。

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

背景工作程序設定為 `critical: false`——即使它暫時無法運作，也不會導致整個背景服務（daemon）停止。失敗的入金項目會透過指標呈現，並在下次輪詢時重試。

### 為何要獨立拆出背景工作程序？ {#why-a-separate-worker-process}

- **當機隔離。** 異常的記憶體池（mempool）項目只會導致背景工作程序終止，而不會影響 http 介面；當機重啟機制會單獨復原 `deposit-worker`，無須重啟 `http`。
- **獨立的可觀測性。** 背景工作程序的日誌可單獨篩選；指標亦會依背景工作程序分別標記。
- **滾動應用程式重載。** `omnitron reload ledger` 會透過 `ProcessSupervisor` 依序輪替重啟每個子程序（請注意，`omnitron restart <app>` 的目標是像 `ledger` 這類最上層已註冊的應用程式，而非個別子程序名稱）。

## 6. 具備影像轉換功能的物件儲存服務 {#6-object-storage-with-image-transforms}

**適用時機：** 任何提供使用者上傳媒體檔案並套用隨選轉換（縮放尺寸、格式轉換、浮水印）的服務。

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

### 搭配 RPC 使用的自訂路由 {#custom-route-alongside-rpc}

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

### 常見陷阱 {#gotchas-3}

- **自訂路由可能會繞過 RPC 驗證。** 上述範例明確呼叫了 `assertAccess('read')`。切勿遺漏此檢查——歷史上有太多所謂的「公開預覽」路由因此外洩了私人資料。
- **`maxRequestSize: '10gb'`** 是少數 Node 預設值不切實際的設定之一。請務必明確指定。
- **以串流方式回傳回應。** 請勿將轉換後的影像緩衝至記憶體中；請直接管線傳輸（pipe）至 `Response.body`。

## 7. 透過 RLS 實現每租戶資料隔離 {#7-per-tenant-data-isolation-via-rls}

**適用時機：** 多租戶 SaaS 系統，由單一 Postgres 執行個體儲存所有租戶的資料，並由應用程式層強制執行隔離。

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

扇出架構中的每個後端都會使用 **相同的** 呼叫包裝器——因此無論請求是透過 http、websocket 或服務對服務呼叫傳入，原則都能一致地強制執行。

### 針對管理員作業略過 RLS {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` 在設計上刻意十分醒目——它會清楚出現在程式碼審查的差異比對中。進行稽核時請搜尋此裝飾器。

## 8. 支援熱重載的維護模式 {#8-hot-reloadable-maintenance-mode}

**適用時機：** 排程停機時間、緊急應變處置，或優雅降級服務。

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

若要設定由堆疊管理的維護時段，請使用內建的堆疊維護指令（或透過[主機擁有的公開入口](./infrastructure.md#host-owned-public-ingress)發布 `[{ "path": "/", "deny": 503 }]`，在不影響其他租戶的情況下暫停單一租戶）：

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

無須重啟背景服務，也無須重新設定負載平衡器，即可即時切換狀態。

## 9. 經由洋蔥路由的維運主控台 {#9-onion-routed-operator-console}

**適用時機：** 不應擁有公開 DNS / TLS 的敏感維運介面（管理員網頁應用程式、事件儀表板）。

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

`omnitron tor` 會在 tor 容器啟動完成後（通常需時 30–90 秒）印出 `.onion` 位址。金鑰儲存在永續性磁碟區中；重啟後仍會保留相同位址。

這屬於縱深防禦（Defence in depth）——不能取代 RBAC，但能將維運介面完全從公開網路掃描中隱藏。

## 10. 透過 topology 建構應用程式內程序網格 {#10-cross-app-service-mesh-via-topology}

**適用時機：** 將單一應用程式拆分為多個專責程序（例如一個 HTTP 閘道器程序與一個擴展的工作池），讓它們無須手動設定 URL 或連接埠即可互相呼叫對方的 Netron 服務。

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

在底層架構中，Omnitron 會為這次的應用程式啟動建立一個私有的 Netron 命名空間與 Unix Socket（`rpc.sock`）。`http` 程序則會透過 DI 注入一個在 `createToken('topology:PriceFeed')` 下的負載平衡代理程式。

:::note{title="應用程式邊界"}
`topology.expose` 與 `topology.access` 僅會在**單一應用程式啟動範圍內**解析（`ApplicationTopology` 會隔離每個應用程式的匯流排——請參閱[應用程式服務隔離](./topology.md#application-service-isolation)）。
若要呼叫由*不同*應用程式託管的服務，請明確透過其設定的 Netron HTTP/WebSocket 端點（`netron.connect(...)`）進行連線，或透過基礎設施共用資料。
:::

## 11. 共用基礎設施下的每應用程式獨立資料庫 {#11-per-app-database-with-shared-infrastructure}

**適用時機：** 需要資料隔離但不希望基礎設施過度膨脹（infra sprawl）的應用程式。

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

Omnitron 會辨識這兩處的 `database: true` 宣告，佈建單一 Postgres 容器並在其中建立 `ledger` 與 `media` 兩個資料庫，然後為每個應用程式注入帶有正確資料庫名稱的 `DATABASE_URL`。

每個應用程式各自從環境變數讀取其 `DATABASE_URL`，完全不會察覺彼此的存在。進行備份時也可以針對單一資料庫操作，而不會影響另一個資料庫。

## 12. 搭配共用工作區相依套件的開發熱重載 {#12-dev-hot-reload-with-shared-workspace-deps}

**適用時機：** 當 Monorepo 中的應用程式與共用函式庫一起從原始碼進行開發時。

使用原始碼進入點，並將路徑設為相對於專案組態：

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

引導（bootstrap）編譯器與應用程式打包工具必須使用相同的套件解析原則。TypeScript 工作區進入點屬於已編譯匯入圖的一部分，包括其相對匯入與裝飾器。已編譯的套件與 Node 內建模組則維持為外部相依（external）。接著 Esbuild 會觀察已匯入工作區原始碼的變更，並重新建置受影響的應用程式；對於匯出原始碼的套件，不需要第二個函式庫監看器（watcher）。

共用函式庫會保留其自身相依套件的擁有權。若它匯入了僅在該函式庫中宣告的已編譯套件，執行時期建置必須保留該確切的解析結果與版本。應用程式不應僅為了讓打包後的開發進入點能夠載入而重複宣告這些相依套件。產生的本機建置會隨工作區安裝一同移動；釋出封存檔（release archives）則使用其經獨立驗證的相依閉包（dependency closure）。

引導型（bootstrap）應用程式會使用此匯入圖。`watch.directory`、`watch.include` 與 `watch.ignore` 用於設定命令型（command-based）應用程式的檔案系統監看器；在該處新增目錄並不會擴展引導型應用程式的匯入圖。僅匯出 `dist` 的套件屬於已編譯相依套件：編輯其未被匯入的 `src` 無法自動重新建置取用方（consumer）。

在接受開發環境設定前，請先在隔離的測試夾具（fixture）中變更共用函式庫，並驗證定義檔（definition）的重新讀取與應用程式的重新建置皆正常運作。僅憑成功的釋出建置並無法驗證這條原始碼路徑。在後端升級後，較舊的常駐擁有者（resident owner）仍可能繼續使用不相容的定義檔編譯器。請檢查 `omnitron backend status` 並驗證該擁有者的原始碼路徑；僅透過經審核且能保留其他工作負載的轉換流程來替換它。

## 13. 每個堆疊使用雙資料庫的部署 {#13-two-database-deploy-per-stack}

**適用時機：** 在同一台主機上同時執行 dev 與 staging 環境且不產生衝突。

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

兩個堆疊會並排執行。`omnitron stack start <project> dev` 會啟動 dev 堆疊；staging 亦同。兩者之間不會共用任何狀態。

## 14. 與 RPC 並行的 Webhook 接收器 {#14-webhook-receiver-alongside-rpc}

**適用時機：** 與會主動推送事件的第三方服務整合時（付款供應商、Git 平台、SaaS 通知）。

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

模式：**快速確認，非同步處理。**第三方 Webhook 發送端的逾時限制通常相當嚴格（常為 5 秒）；在數毫秒內回應 `200 OK` 可避免被列入對方的重試清單。

## 延伸閱讀 {#see-also}

- [最佳實務](./best-practices.md) — 貫穿所有實用範例的共通模式
- [組態設定](./configuration.md) — 此處使用的所有選項
- [基礎設施](./infrastructure.md) — 宣告式資源佈建
- [協調器](./orchestrator.md) — 協調器如何運作上述所有流程
