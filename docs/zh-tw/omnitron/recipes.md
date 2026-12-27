---
sidebar_position: 13
id: "zh-tw/omnitron/recipes"
slug: "/zh-tw/docs/omnitron/recipes"
title: "實戰範本"
description: "常見多程序模式的逐步解決方案。"
locale: "zh-tw"
canonicalId: "omnitron/recipes"
canonicalSha256: "fd7e9ee1228310f4"
---

# 實戰範本 {#recipes}

針對正式環境中反覆出現的維運架構，提供可複製並調整套用的模式。每個範本都會說明拓撲結構、具現化該拓撲的 `defineSystem` 寫法，以及值得注意的潛在陷阱。

全文皆使用通用範例名稱：請替換為符合您業務領域的名稱。

## 1. 基於串流的扇入（擷取 → 彙總 → 服務） {#1-stream-based-fan-in-ingest--aggregate--serve}

**適用時機：** 即時資料從多個外部來源（交易所 WebSocket、物聯網感測器、合作夥伴 API）湧入，並在儲存及提供服務前需要進行彙總處理。

### 拓撲 {#topology}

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

四個 `IProcessEntry`，各自負責明確的任務：

- **`collector`** — 由單一程序持有所有外部 WS 連線，並將原始 tick 資料發布至 Redis stream。採用單一執行個體（您不會希望 N 個 Pod 各自開啟相同的交易所 WS 連線）。
- **`stream-aggregator`** — 消費串流、計算 VWAP / 各交易對彙總資料，並寫入 Postgres 與快取。搭配消費者群組（consumer group）的單一執行個體，能讓您日後透過增加執行個體輕鬆水平擴展。
- **`ohlcv-aggregator`** — CPU 密集型的 K 線產生作業（5m / 1h / 1d）。由 N 個工作程序組成池，並採用 P2C 負載平衡。
- **`http`** — 對外讀取 API，外加透過 `topology.access` 將工作分派給 ohlcv 程序池的 `@Cron` 觸發器。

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

依相依性的反向順序排空（drain）：http 先停止接收請求，接著 ohlcv 完成處理中的 K 線，然後 aggregator 排空串流，最後 collector 關閉 WS 連線。

### 為什麼選擇 Redis Streams（而非 pub/sub）？ {#why-redis-streams-not-pubsub}

- **持久性** — XADD 會持久化資料；訂閱者斷線後可從最後已確認（ack）的 ID 恢復讀取。
- **消費者群組** — 多個 aggregator Pod 可分攤工作，並具備至少一次（at-least-once）傳遞保證。
- **重播能力** — 可透過從較早的 stream ID 重新執行 aggregator 來進行除錯。

Pub/sub 屬於射後不理（fire-and-forget）機制——適合用於快取失效通知，但不適合不能遺失的原始資料。

### 注意事項 {#gotchas}

- **單一 collector 程序。** 若將 collector 擴展為 `instances: 2`，兩個執行個體都會連線至同一間交易所——您可能會觸發速率限制，或是收到重複的 tick 資料。
- **串流積壓。** 若 aggregator 處理落後，XADD 最終會失敗，或導致串流無限膨脹。請監控串流長度（`XLEN`），並在生產端設定 `MAXLEN ~` 修剪上限。
- **滾動重啟時的消費者群組 ID 衝突。** 請使用穩定的消費者 ID，以確保重新平衡（rebalancing）能順利進行。Omnitron 會在每個受管程序中注入 `OMNITRON_APP_NAME`（在 stack 模式下還會注入 `OMNITRON_PROJECT` / `OMNITRON_STACK`）——請從這些環境變數推導消費者 ID，而非使用每次啟動隨機產生的值。（目前沒有逐執行個體的 `OMNITRON_INSTANCE_ID`；無法透過環境變數個別定址程序池執行個體，這也是此處建議讓串流消費者維持單一執行個體的另一個原因。）

## 2. 搭配 P2C 負載平衡的 CPU 密集型工作程序池 {#2-cpu-bound-worker-pool-with-p2c-balancing}

**適用時機：** 請求路徑需要執行高耗費的 CPU 運算（影像轉換、視訊轉碼、ZK 證明產生、ML 推論、K 線彙總）。

### 拓撲 {#topology-1}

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

協調器的負載平衡器採用 **power-of-two-choices（P2C）**：隨機挑選 2 個工作程序，將任務分派給負載較輕的那一個。計算成本低且接近最佳平衡——在負載偏斜的情況下表現優於輪詢（round-robin）。

### 呼叫工作程序池 {#calling-the-pool}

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

- **工作程序在跨呼叫之間必須無狀態（stateless）。** 程序池分派會挑選任一工作程序——若請求將狀態儲存在工作程序記憶體中供下次請求使用，將會導致資料不一致。
- **每個工作程序的啟動負擔較重。** N 個 fork 代表任何程序內模組（Sharp / Tensorflow 等）都會有 N 份複本，記憶體消耗將等比例增加。請妥善設定 `instances` 數量。
- **`topology.access` 為必填項目。** 若未設定，針對工作程序服務呼叫 `queryInterface` 將不會回傳任何結果——http 程序會默默退回至程序內執行，讓您納悶為何程序池始終處於閒置狀態。

## 3. 由排程器觸發並分派至工作程序池的工作 {#3-scheduler-triggered-work-dispatched-to-a-pool}

**適用時機：** 週期性的 CPU 作業（夜間 K 線產生、報表彙總、快取預熱）。

### 拓撲 {#topology-2}

排程器在 http 程序（或任何常駐程序）中執行；並透過 `topology` 將工作分派給同級的工作程序池。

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

`@Cron` 是從 `@omnitron-dev/titan-scheduler` 匯入（與核心 `@omnitron-dev/titan` 裝飾器分屬不同套件）。此處展示的 6 欄位格式包含前導的秒數欄位；標準 5 欄位格式同樣適用。

模式核心：**由常駐程序維護排程，由工作程序池實際執行作業。** 這能讓 http 事件迴圈保持靈敏（僅負責分派），同時讓工作程序池與一般請求流量隔離。

### 注意事項 — 排程器主機上的 `instances > 1` {#gotcha--instances--1-on-the-scheduler-host}

如果 http 程序本身也以程序池形式運行（`instances: 4`），`@Cron` 在每個時間點會觸發 4 次。解決方式如下（擇一）：

- 在專用的單一執行個體程序中執行排程器，或
- 使用 `titan-scheduler.persistence` 搭配分散式鎖，確保每個時間點只有一個執行個體觸發。

## 4. 與 HTTP RPC 並行的 WebSocket 即時應用程式 {#4-websocket-realtime-app-alongside-http-rpc}

**適用時機：** 任何同時提供請求／回應式 RPC 與即時推播（聊天室、通知、儀表板）的應用程式。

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

單一程序同時提供兩種傳輸協定；用戶端可依其工作階段模式選用適合的協定。閘道器會將 `/api/realtime/` 路由至 `:3005`，並將 `/ws/` 路由至 `:3006`。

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

`proxy_read_timeout 7d` 可讓長連線在閘道器閒置期間保持存活。

### 注意事項 {#gotchas-2}

- **WS 上的驗證**僅會在 **upgrade 請求**時執行。權杖輪替後關閉並重新開啟 WS 是最安全的模式——切勿嘗試對運作中的 socket 重新驗證。
- **將 realtime 擴展至多個 Pod 時需使用 Sticky Session**。請使用具黏滯性的負載平衡器，或依據 user-id 雜湊進行路由。
- **不要跨 Pod 共用 `realtime` 與 `http` 連接埠。** WS 必須連線到實際持有該使用者 socket 的同一個 Pod。

## 5. 多步驟儲值／結算管線 {#5-multi-step-deposit--settlement-pipeline}

**適用時機：** 橫跨多個程序／外部系統的工作流程（金流處理、供應鏈步驟、多階段 ML 管線）。

### 拓撲 {#topology-3}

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

工作程序設為 `critical: false`——即使它暫時中斷也不會拖垮整個守護程序。失敗的儲值會透過指標呈現，並在下次輪詢時重試。

### 為什麼要獨立的工作程序？ {#why-a-separate-worker-process}

- **崩潰隔離。** 異常的 mempool 項目只會使工作程序崩潰，而不會影響 http 服務介面。
- **獨立的可觀測性。** 工作程序的日誌可單獨篩選；指標也會依工作程序標記標籤。
- **重啟自由度。** 執行 `omnitron restart deposit-worker` 即可重啟工作程序，無須中斷 API 服務。

## 6. 搭配影像轉換的物件儲存 {#6-object-storage-with-image-transforms}

**適用時機：** 任何提供使用者上傳媒體檔案，並套用即時轉換（調整大小、格式轉換、浮水印）的服務。

### 拓撲 {#topology-4}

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

### 與 RPC 並行的自訂路由 {#custom-route-alongside-rpc}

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

- **自訂路由可能會繞過 RPC 驗證。** 上述範例明確呼叫了 `assertAccess('read')`。切勿省略這一步——歷史上有太多「公開預覽」路由因此洩漏了私有資料。
- **`maxRequestSize: '10gb'`** 是少數 Node 預設值不符實際需求的地方之一。請務必明確設定。
- **串流輸出回應。** 請勿將轉換後的影像緩衝至記憶體中；請直接管線傳輸（pipe）至 `Response.body`。

## 7. 透過 RLS 實現每租戶資料隔離 {#7-per-tenant-data-isolation-via-rls}

**適用時機：** 多租戶 SaaS，由單一 Postgres 執行個體儲存多個租戶的資料，並由應用程式強制執行隔離。

### 模式 {#pattern}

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

您扇出架構中的每個後端都使用**相同的**呼叫包裝器——因此無論呼叫來自 http、websocket 或服務對服務之間，原則都會一致地強制執行。

### 針對管理員操作略過 RLS {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` 刻意設計得相當醒目——它會出現在程式碼審查的差異比較（diff）中。稽核時請搜尋此裝飾器。

## 8. 可熱重載的維護模式 {#8-hot-reloadable-maintenance-mode}

**適用時機：** 排程停機維護、緊急應變或優雅降級（graceful degradation）。

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

閘道器的 Lua 區塊（參閱[最佳實務](./best-practices.md#reverse-proxy-with-maintenance-mode-flag-in-redis)）會在每次請求時讀取 Redis 旗標，並快取 1 秒。可從任何維運介面切換該旗標——CLI、Web 應用程式或直接透過 `redis-cli`。

```bash
# Enable maintenance
redis-cli SET platform:maintenance 1
# Disable
redis-cli DEL platform:maintenance
```

無須重啟守護程序、無須重新設定負載平衡器，即可即時切換。

## 9. Onion 路由的操作員主控台 {#9-onion-routed-operator-console}

**適用時機：** 不應暴露於公開 DNS / TLS 的敏感維運介面（管理員 Web 應用程式、事件應變儀表板）。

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

待 Tor 容器完成啟動（通常需要 30–90 秒）後，`omnitron tor` 會印出 `.onion` 位址。金鑰儲存在持久化磁碟區中；重啟後仍會保留相同位址。

這屬於縱深防禦——雖不能取代 RBAC，但能徹底將維運介面從公開掃描的目標中移除。

## 10. 透過拓撲實現跨應用程式服務網格 {#10-cross-app-service-mesh-via-topology}

**適用時機：** 應用程式需要直接呼叫其他應用程式中的服務，而不僅僅透過共用的基礎架構（資料庫、佇列）溝通。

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

在幕後，當 `market` 啟動時，Omnitron 會將 `PriceFeed` 註冊到守護程序的 Netron 匯流排上。Ledger 的 `http` 程序則會透過 DI 在 `createToken('topology:PriceFeed')` 下取得注入的負載平衡代理程式。

無須 URL、無須服務探索程式碼、無須 DNS——完全採用宣告式配置。

## 11. 共用基礎架構下的每應用程式獨立資料庫 {#11-per-app-database-with-shared-infrastructure}

**適用時機：** 需要資料隔離但不想讓基礎架構過度擴張的應用程式。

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

Omnitron 會讀取這兩處 `database: true` 宣告，佈建單一 Postgres 容器，在其中建立 `ledger` 資料庫與 `media` 資料庫，並為各應用程式注入帶有正確資料庫名稱的 `DATABASE_URL`。

每個應用程式各自從環境變數讀取自己的 `DATABASE_URL`，完全不知道另一個應用程式的存在。備份時也可以只針對單一資料庫進行，不會影響另一個資料庫。

## 12. 搭配共用工作區相依性的開發熱重載 {#12-dev-hot-reload-with-shared-workspace-deps}

**適用時機：** Monorepo 中的應用程式與共用程式庫需要同時從原始碼進行開發。

使用相對於專案組態路徑的原始碼進入點：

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

啟動編譯器與應用程式打包工具必須使用相同的套件解析策略。TypeScript 工作區進入點屬於編譯後的匯入圖譜，包含其相對匯入與裝飾器。已編譯的套件與 Node 內建模組則維持為外部相依。接著 Esbuild 會觀察已匯入工作區原始碼的變更並重新建置受影響的應用程式；對於匯出原始碼的套件，不需要額外的第二個程式庫監看器。

共用程式庫保有對自身相依性的擁有權。如果它匯入了僅在該程式庫中宣告的已編譯套件，執行時期建置必須保留該確切的解析結果與版本。應用程式不應僅為了讓打包後的開發進入點能夠載入而重複宣告這些相依性。產生的本機建置會隨工作區安裝一併移動；發行封存檔則使用各自獨立驗證的相依性閉包。

啟動式（bootstrap）應用程式使用此匯入圖譜。`watch.directory`、`watch.include` 與 `watch.ignore` 用於設定命令式應用程式的檔案系統監看器；在此處新增目錄並不會擴展啟動式應用程式的匯入圖譜。僅匯出 `dist` 的套件屬於已編譯相依性：編輯其未被匯入的 `src` 並不會自動重新建置取用方。

在驗收開發設定之前，請先在隔離的測試夾具（fixture）中變更共用程式庫，並驗證是否能重新讀取定義檔以及重新建置應用程式。僅有成功的發行建置並無法驗證此原始碼路徑。在後端升級之後，較舊的常駐擁有者（resident owner）仍可能使用不相容的定義編譯器。請檢查 `omnitron backend status` 並驗證該擁有者的原始碼路徑；僅透過會保留其他工作負載的已審查轉換流程來替換它。

## 13. 每個堆疊雙資料庫部署 {#13-two-database-deploy-per-stack}

**適用時機：** 在同一台主機上同時執行 dev 與 staging 且不發生衝突。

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

兩個堆疊會並排執行。`omnitron stack start <project> dev` 會執行 dev 堆疊；staging 亦同。兩者不共用任何狀態。

## 14. 搭配 RPC 並行的 Webhook 接收器 {#14-webhook-receiver-alongside-rpc}

**適用時機：** 與推送事件的第三方服務整合（金流供應商、Git 平台、SaaS 通知）。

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

模式：**快速確認，非同步處理。** 第三方 Webhook 傳送方的逾時設定通常很嚴格（常為 5 秒）；在幾毫秒內回應 `200 OK` 可避免進入其重試清單。

## 延伸閱讀 {#see-also}

- [最佳實踐](./best-practices.md) — 貫穿所有實戰範例的常見模式
- [組態設定](./configuration.md) — 此處使用的每個選項
- [基礎設施](./infrastructure.md) — 宣告式佈建
- [協調器](./orchestrator.md) — 協調器如何運作這一切
