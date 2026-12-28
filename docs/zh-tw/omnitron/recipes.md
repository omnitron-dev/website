---
sidebar_position: 13
id: "zh-tw/omnitron/recipes"
slug: "/zh-tw/docs/omnitron/recipes"
title: "實戰範例"
description: "常見多程序架構模式的逐步實作解決方案。"
locale: "zh-tw"
canonicalId: "omnitron/recipes"
canonicalSha256: "39e272ea559e8a45"
---

# 實戰範例 {#recipes}

可複製並依需求調整的架構模式，適用於正式環境中反覆出現的各種維運形態。每個範例都會展示拓撲結構、將其實現的 `defineSystem` 結構，以及值得留意的潛在陷阱。

全文皆使用通用範例名稱：請替換為符合您領域需求的名稱。

## 1. 基於串流的扇入架構（擷取 → 彙整 → 提供服務） {#1-stream-based-fan-in-ingest--aggregate--serve}

**適用時機：** 即時資料從多個外部來源（交易所 WebSocket、IoT 感測器、合作夥伴 API）湧入，且在儲存與提供服務之前需要進行彙整。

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

四個 `IProcessEntry`，各自負責明確的工作：

- **`collector`** — 單一程序負責維持所有外部 WS 連線，並將原始 tick 資料發布至 Redis stream。採用單一執行個體（您不會希望 N 個 pod 各自對同一個交易所開啟重複的 WS 連線）。
- **`stream-aggregator`** — 消費串流資料、計算 VWAP / 各交易對（per-symbol）的彙總數據，並寫入 Postgres 與快取。搭配 consumer group 的單一執行個體，能讓您日後透過新增更多執行個體進行水平擴展。
- **`ohlcv-aggregator`** — CPU 密集型的 K 線（candle）產生作業（5m / 1h / 1d）。採用具有 P2C 負載平衡的 N 個 worker 集區。
- **`http`** — 對外公開的讀取 API，加上透過 `topology.access` 將工作派發至 ohlcv 集區的 `@Cron` 觸發器。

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

會依照反向相依順序進行排空（drain）：http 首先停止接收請求，接著 ohlcv 完成處理中的 K 線，再由 aggregator 排空串流，最後由 collector 關閉 WS 連線。

### 為何選擇 Redis Streams（而非 pub/sub）？ {#why-redis-streams-not-pubsub}

- **持久性（Durability）** — XADD 會持久化資料；訂閱者斷線後，可從最後一次 ack 的 id 繼續處理。
- **Consumer group** — 多個 aggregator pod 可共同分擔工作，並提供至少一次（at-least-once）的傳遞保證。
- **重播（Replay）** — 除錯時可從較早的 stream id 重新執行 aggregator。

Pub/sub 屬於射後不理（fire-and-forget）模式——用於快取失效沒有問題，但並不適合無法承受遺失風險的原始資料。

### 常見陷阱 {#gotchas}

- **單一 collector 程序。** 若您將 collector 擴展為 `instances: 2`，兩個執行個體都會連線至同一個交易所——這會導致觸發速率限制，或是收到重複的 tick 資料。
- **串流積壓（Stream backlog）。** 若 aggregator 處理速度落後，XADD 最終會失敗或使串流無止境地成長。請監控串流長度（`XLEN`），並在生產端設定 `MAXLEN ~` 修剪上限。
- **滾動重啟時的 consumer-group ID 衝突。** 請使用穩定的 consumer ID，以確保重新平衡（rebalancing）能順利進行。Omnitron 會將 `OMNITRON_APP_NAME`（在 stack 模式下還會包含 `OMNITRON_PROJECT` / `OMNITRON_STACK`）注入每個受管理的程序中——請從這些環境變數推導出 consumer id，而不要使用每次啟動隨機產生的數值。（環境變數中沒有單一執行個體層級的 `OMNITRON_INSTANCE_ID`；集區執行個體無法透過環境變數個別定址，這也是此處將串流消費者維持為單一執行個體的另一個原因。）

## 2. 採用 P2C 負載平衡的 CPU 密集型 Worker 集區 {#2-cpu-bound-worker-pool-with-p2c-balancing}

**適用時機：** 請求路徑需要執行昂貴的 CPU 運算（圖片轉換、影片轉碼、ZK 證明產生、ML 推論、K 線彙整）。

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

協調器（orchestrator）的負載平衡器採用**二選一冪次法則（power-of-two-choices）**：隨機挑選 2 個 worker，並將請求派發給負載較低的那一個。計算成本低廉且能達到趨近最佳的平衡效果——在負載分布不均的情況下優於輪詢（round-robin）。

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

### 常見陷阱 {#gotchas-1}

- **Worker 在跨呼叫之間必須保持無狀態（stateless）。** 集區派發會隨機挑選任何 worker——如果某個請求將狀態儲存在 worker 記憶體中供下一個請求使用，將會導致資料不一致。
- **每個 worker 的啟動成本較高。** Fork N 個程序代表 Sharp / Tensorflow 等程序內模組也會有 N 份複本，記憶體消耗會成等比例增加。請合理設定 `instances` 數量。
- **`topology.access` 為必填設定。** 若未設定，在 worker 服務上呼叫 `queryInterface` 將不會回傳任何結果——http 程序會悄無聲息地退回程序內執行，讓您納悶為何整個集區都處於閒置狀態。

## 3. 由排程器觸發並派發至集區的工作 {#3-scheduler-triggered-work-dispatched-to-a-pool}

**適用時機：** 週期性的 CPU 運算工作（夜間 K 線產生、報表彙總、快取預熱）。

### 拓撲結構 {#topology-2}

排程器會執行於 http 程序（或任何常駐程序中）；並透過 `topology` 將工作派發至同層級的集區。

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

`@Cron` 是從 `@omnitron-dev/titan-scheduler` 匯入（與核心 `@omnitron-dev/titan` 裝飾器分屬不同的套件）。此處展示的 6 欄位格式在開頭包含秒數欄位；標準的 5 欄位格式同樣適用。

架構原則：**由常駐程序維護排程；由集區執行實際工作。** 這能讓 http 的事件迴圈保持高回應性（僅負責派發任務），同時將集區與一般請求流量隔離。

### 常見陷阱 — 排程器主機上的 `instances > 1` {#gotcha--instances--1-on-the-scheduler-host}

如果 http 程序本身以集區模式執行（`instances: 4`），`@Cron` 每次觸發時會執行 4 次。您有以下兩種解決方案：

- 在專用的單一執行個體程序中執行排程器，或
- 搭配分散式鎖使用 `titan-scheduler.persistence`，確保每次觸發僅由一個執行個體執行。

## 4. 結合 HTTP RPC 與 WebSocket 的即時應用程式 {#4-websocket-realtime-app-alongside-http-rpc}

**適用時機：** 任何同時提供請求／回應式 RPC 與即時推送功能（聊天室、通知、儀表板）的應用程式。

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

單一程序即可同時提供兩種傳輸協定服務；用戶端可依自身的工作階段（session）模式選用合適的協定。閘道器會將 `/api/realtime/` 路由至 `:3005`，並將 `/ws/` 路由至 `:3006`。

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

`proxy_read_timeout 7d` 可讓長連線在閘道器閒置期間依然保持存活。

### 常見陷阱 {#gotchas-2}

- **WS 驗證**僅會在 **upgrade 請求**時執行。權杖輪換（token rotation）後最安全的做法是關閉並重新開啟 WS 連線——切勿嘗試對已建立的連線進行重新驗證。
- **擴展至多個 pod 時需要黏性工作階段（Sticky session）。** 將 realtime 擴展至多個 pod 時，請使用黏性負載平衡或依據 user-id 雜湊進行路由。
- **切勿跨 pod 共用 `realtime` 與 `http` 連接埠。** WS 連線必須導向持有該使用者 socket 的同一個 pod。

## 5. 多步驟入金／結算管線 {#5-multi-step-deposit--settlement-pipeline}

**適用時機：** 跨越多個程序或外部系統的工作流程（金流處理、供應鏈流程、多階段 ML 管線）。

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
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },
```

Worker 設定為 `critical: false`——即使它暫時無法運作，也不會導致整個背景服務（daemon）中止。失敗的入金會透過指標呈現，並在下次輪詢時重試。

### 為何要獨立拆分為 Worker 程序？ {#why-a-separate-worker-process}

- **崩潰隔離。** 異常的 mempool 項目只會讓 worker 中止，不會影響對外提供服務的 http 介面。
- **獨立的可觀測性。** Worker 的日誌可單獨進行篩選；指標也會依據各個 worker 加上標籤。
- **重啟自由度。** 透過 `omnitron restart deposit-worker` 即可重啟 worker，而無需中斷 API 服務。

## 6. 支援圖片轉換的物件儲存服務 {#6-object-storage-with-image-transforms}

**適用時機：** 任何提供使用者上傳媒體檔案，並套用即時轉換（調整大小、格式轉換、加浮水印）的服務。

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

### 常見陷阱 {#gotchas-3}

- **自訂路由可能會繞過 RPC 驗證。** 上述範例明確呼叫了 `assertAccess('read')`。切勿遺漏此檢查——過去有太多「公開預覽」路由因而洩漏了私人資料。
- **`maxRequestSize: '10gb'`** 是少數 Node 預設值不符實際需求的設定之一，請明確進行設定。
- **以串流方式回傳回應。** 切勿將轉換後的圖片完整緩衝至記憶體中；請直接管線（pipe）輸出至 `Response.body`。

## 7. 透過 RLS 實現多租戶資料隔離 {#7-per-tenant-data-isolation-via-rls}

**適用時機：** 多租戶 SaaS 系統，由單一 Postgres 執行個體儲存多個租戶的資料，並由應用程式層強制執行隔離。

### 架構模式 {#pattern}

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

在您的扇出架構中，每個後端都使用**相同的**呼叫包裝函式——因此無論請求來自 http、websocket 或服務對服務呼叫，都能套用一致的隔離原則。

### 在管理員操作中繞過 RLS {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` 在設計上刻意十分醒目——會在程式碼審查（code review）的 diff 中清楚顯現。進行稽核時請直接搜尋此裝飾器。

## 8. 支援熱重載的維護模式 {#8-hot-reloadable-maintenance-mode}

**適用時機：** 排定停機維護、緊急應變或優雅降級。

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

若為 stack 管理的維護時段，請使用內建的 stack maintenance 指令（或透過[主機擁有的公開入口](./infrastructure.md#host-owned-public-ingress)發布 `[{ "path": "/", "deny": 503 }]`，在不影響其他租戶的情況下僅對單一租戶啟用維護模式）：

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

無需重啟背景服務、無需重新設定負載平衡器，即可即時切換。

## 9. 透過 Onion 路由存取的維運主控台 {#9-onion-routed-operator-console}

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

`omnitron tor` 會在 tor 容器完成引導（bootstrap，通常需 30–90 秒）後印出 `.onion` 位址。金鑰儲存在持久化磁碟區（persistent volume）中；重啟後仍會保留相同的位址。

這是縱深防禦（defence in depth）的一環——雖不能取代 RBAC，但能徹底將維運介面從公開網路掃描中隱藏。

## 10. 透過 Topology 建構應用程式內部程序網格 {#10-cross-app-service-mesh-via-topology}

**適用時機：** 將單一應用程式拆分為專職程序（例如一個 HTTP 閘道程序與一個可擴展的 worker 集區），讓彼此在不需手動指定 URL 或連接埠的情況下互相呼叫對方的 Netron 服務。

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

Omnitron 會在底層為此次應用程式啟動建立私有的 Netron 命名空間與 Unix socket（`rpc.sock`）。`http` 程序會透過 DI 在 `createToken('topology:PriceFeed')` 下取得一個具備負載平衡功能的代理（proxy）。

:::note{title="應用程式邊界"}
`topology.expose` 與 `topology.access` 僅會在**單一應用程式啟動範圍內**解析（`ApplicationTopology` 會隔離每個應用程式的匯流排——請參閱[應用程式服務隔離](./topology.md#application-service-isolation)）。若要呼叫由*另一個*應用程式所託管的服務，請透過其設定的 Netron HTTP/WebSocket 端點明確連線（`netron.connect(...)`），或透過基礎設施共用資料。
:::

## 11. 共用基礎設施下的個別應用程式資料庫 {#11-per-app-database-with-shared-infrastructure}

**適用時機：** 需要資料隔離，但又不想造成基礎設施過度膨脹的應用程式。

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

Omnitron 在偵測到兩筆 `database: true` 宣告後，只會佈建一個 Postgres 容器，在其中分別建立 `ledger` 與 `media` 兩個資料庫，並為各個應用程式注入對應資料庫名稱的 `DATABASE_URL`。

每個應用程式各自從環境變數讀取自己的 `DATABASE_URL`，完全不知道彼此的存在。執行備份時也能針對單一資料庫進行，完全不會影響另一個資料庫。

## 12. 搭配共用工作區相依套件進行開發熱重載 {#12-dev-hot-reload-with-shared-workspace-deps}

**適用時機：** 應用程式與共用程式庫同時從原始碼進行開發的 monorepo 專案。

使用相對於專案設定檔路徑的原始碼進入點：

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

啟動載入（bootstrap）編譯器與應用程式打包工具必須使用相同的套件解析原則。TypeScript 工作區進入點（包含其相對匯入與裝飾器）屬於編譯後的匯入圖譜。已編譯的套件與 Node 內建模組則維持為外部相依（external）。Esbuild 會觀察已匯入工作區原始碼的變更，並重建受影響的應用程式；對於匯出原始碼的套件，不需要第二個程式庫監看器。

共用程式庫保留其相依套件的所有權。如果它匯入了僅在該程式庫中宣告的已編譯套件，執行時期建置必須保留該確切的解析結果與版本。應用程式不應該僅為了讓打包後的開發進入點能夠載入而重複宣告這些相依套件。產生的本機建置會隨工作區安裝環境移動；發行封存檔則使用各自獨立驗證的相依性閉包。

啟動載入應用程式會使用此匯入圖譜。`watch.directory`、`watch.include` 與 `watch.ignore` 用於設定命令式應用程式的檔案系統監看器；在該處新增目錄並不會擴展啟動載入應用程式的匯入圖譜。僅匯出 `dist` 的套件屬於已編譯相依套件：編輯其未被匯入的 `src` 並無法自動重建取用端。

在接受開發設定之前，請在隔離的測試情境（fixture）中變更共用程式庫，並驗證定義檔的重新讀取與應用程式重建。單靠成功的發行建置並無法驗證此原始碼路徑。後端升級後，較舊的常駐擁有者仍可能使用不相容的定義編譯器。請檢查 `omnitron backend status` 並驗證該擁有者的原始碼路徑；僅透過經審查的轉換流程來替換它，以保留其他工作負載。

## 13. 每個堆疊部署兩個資料庫 {#13-two-database-deploy-per-stack}

**適用時機：** 在同一台主機上同時執行開發（dev）與預備（staging）環境而不發生衝突。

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

兩個堆疊會並存執行。`omnitron stack start <project> dev` 會執行開發堆疊；預備堆疊亦同。兩者不共用任何狀態。

## 14. 與 RPC 並行的 Webhook 接收端 {#14-webhook-receiver-alongside-rpc}

**適用時機：** 與推送事件的第三方服務整合（例如付款服務供應商、Git 平台、SaaS 通知）。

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

模式：**快速確認，非同步處理。** 第三方 Webhook 發送端通常設有嚴格的逾時限制（常為 5 秒）；在數毫秒內回應 `200 OK`，可避免您的服務被列入其重試清單。

## 延伸閱讀 {#see-also}

- [最佳實務](./best-practices.md) — 貫穿所有應用範例的通用模式
- [組態設定](./configuration.md) — 此處使用的所有選項
- [基礎架構](./infrastructure.md) — 宣告式資源佈建
- [協調器](./orchestrator.md) — 協調器如何運作這一切
