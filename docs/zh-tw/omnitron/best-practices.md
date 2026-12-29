---
sidebar_position: 12
id: "zh-tw/omnitron/best-practices"
slug: "/zh-tw/docs/omnitron/best-practices"
title: "正式環境最佳實務"
description: "經實際多應用程式 Omnitron 部署驗證的模式。"
locale: "zh-tw"
canonicalId: "omnitron/best-practices"
canonicalSha256: "980d72cb0fcf4412"
---

# 正式環境最佳實務 {#production-best-practices}

實際運作的多應用程式 Omnitron 生態系統，與「hello-world」式的 `defineSystem` 大不相同。本頁彙整了當您同時執行多個應用程式時會浮現的模式——共用驗證、有序啟動、自訂基礎設施、優雅關機順序、閘道整合，以及決定系統是「能啟動」還是「能穩定運作」的各項實用設計決策。

所有範例皆使用通用的佔位名稱（`auth`、`ledger`、`media`、`realtime`、`analytics`）。請依您的領域替換為合適的名稱。

## 五應用程式扇出架構 {#the-five-app-fan-out}

常見的正式環境架構：**一個應用程式負責身分識別**；**N 個專職應用程式透過共用 JWT 將驗證委派回該應用程式**。每個專職應用程式擁有自己的資料平面（資料庫、佇列、區塊鏈守護程式、物件儲存、WebSocket），但信任中央驗證服務。

```mermaid
flowchart LR
  Client[Browser / mobile]
  Gateway[OpenResty<br/>gateway]
  Auth[App: auth<br/>identity, sessions, RBAC]
  Ledger[App: ledger<br/>payments + bookkeeping]
  Media[App: media<br/>object storage + transforms]
  Realtime[App: realtime<br/>websockets + presence]
  Analytics[App: analytics<br/>market data + aggregates]
  Redis[(Redis<br/>session registry)]
  PG[(Postgres<br/>per-app schemas)]

  Client --> Gateway
  Gateway --> Auth
  Gateway --> Ledger
  Gateway --> Media
  Gateway --> Realtime
  Gateway --> Analytics

  Auth -- writes sessions --> Redis
  Ledger -- reads sessions --> Redis
  Media -- reads sessions --> Redis
  Realtime -- reads sessions --> Redis
  Analytics -- reads sessions --> Redis

  Auth --> PG
  Ledger --> PG
  Media --> PG
  Realtime --> PG
  Analytics --> PG
```

此架構的特性：

- **單一簽署金鑰**、單一 JWT 格式——由 `auth` 簽發，其餘所有服務負責驗證。
- **工作階段撤銷即時生效**，因為每個後端在每次呼叫時都會檢查 Redis 工作階段登錄表。
- **各專職應用程式可獨立擴展**——當上傳流量激增時，只有 `media` 需要更多 CPU。
- **auth 應用程式設為 `critical: true`**；其他應用程式通常不需要。

此架構的精簡 `omnitron.config.ts` 設定如下：

```typescript
export default defineEcosystem({
  project: 'platform',
  infrastructure: {
    services: {
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
    // postgres / redis / minio are auto-provisioned from app requirements
  },
  apps: [
    { name: 'auth',      bootstrap: './apps/auth/dist/bootstrap.js',      critical: true,
      watch: { directory: './apps/auth' } },
    { name: 'media',     bootstrap: './apps/media/dist/bootstrap.js',     dependsOn: ['auth'],
      startupTimeout: 90_000,  watch: { directory: './apps/media' } },
    { name: 'analytics', bootstrap: './apps/analytics/dist/bootstrap.js',
      watch: { directory: './apps/analytics' } },
    { name: 'ledger',    bootstrap: './apps/ledger/dist/bootstrap.js',    dependsOn: ['auth'],
      startupTimeout: 120_000, watch: { directory: './apps/ledger' } },
    { name: 'realtime',  bootstrap: './apps/realtime/dist/bootstrap.js',  dependsOn: ['auth'],
      watch: { directory: './apps/realtime' } },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
  monitoring: { healthCheck: { interval: 15_000, timeout: 5_000 },
                metrics: { interval: 5_000, retention: 3_600 } },
  logging:    { level: 'info', maxSize: '50mb', maxFiles: 10, compress: true },
});
```

## 跨應用程式的共用驗證 {#shared-authentication-across-apps}

請使用 [shared-session preset](../titan/modules/shared-session.md)，而不要在每個 bootstrap 中自行實作權杖、工作階段與角色驗證。共用的工作區配接器會串接應用程式的簽發者、角色階層與標準工作階段權威來源（canonical session authority）。該權威來源擁有帳號結構定義，並在單一一致的資料庫快照中讀取目前的授權。其他後端透過 Netron 使用僅限於 `sessions.resolve` 的服務憑證來呼叫它。

```ts
import { createSharedSessionAuthManager }
  from '@omnitron-dev/titan-auth/preset/shared-session';
import { withAuthRLSContext, type AuthContext }
  from '@omnitron-dev/titan/netron/auth';

app.netron.configureAuth(createSharedSessionAuthManager({
  logger, jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookupCurrentSessionAndGrants,
  roleExpander: applicationRoles.expandRoleSet,
}));

// Pass to the application's invocationWrapper option.
const invocationWrapper = (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
  const auth = metadata.get('authContext') as AuthContext | undefined;
  // Anonymous calls receive an empty frame instead of inheriting outer authority.
  return withAuthRLSContext(auth ?? { userId: '', roles: [], permissions: [] }, fn);
};
```

請為權威來源用戶端設定逾時時限與生命週期清理。在取用端之前部署其端點，並提供備援擁有者以實現高可用性。權威來源查詢失敗時，會以 503 拒絕受保護的流量；快取的授權絕不能讓服務中斷演變成權限繞過。簽章快取仍獨立於即時工作階段檢查之外。

### 權杖繫結（`cnf.fp`） {#token-binding-cnffp}

透過 `cnfHmacSecret`，存取權杖可繫結至作用中的重新整理權杖 ID。標準配接器會從與工作階段相同的快照傳回該 ID。當該 ID 消失或變更時，先前的確認會遭到拒絕。對於沒有重新整理權杖 ID 的舊有項目，登錄表相容模式無法提供此保證，且 preset 本身絕不會覆寫登錄表項目。

## 使用 `dependsOn` 進行有序啟動 {#ordered-startup-with-dependson}

需要在啟動前等待 `auth` 應用程式預熱完成的專職應用程式：

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

協調器會等待應用程式的 `dependsOn[]` 全部回報健康狀態後，才啟動該應用程式。關機時則會自動反轉此順序。

## 依應用程式微調 `startupTimeout` {#tuning-startuptimeout-per-app}

Bootstrap 模式的子程序預設啟動逾時為 60 秒（`60_000` 毫秒；傳統 `script` 應用程式預設為 30 秒 / `30_000` 毫秒）。需要初始化繁重資源的應用程式則需要更長的時間：

| 應用程式類型 | 典型 `startupTimeout` |
| ----------- | ----------------------- |
| 一般 HTTP 服務 | 60 000（bootstrap 預設值；傳統為 30 000） |
| 影像處理器預熱 + S3 連線 | 90 000 |
| 區塊鏈錢包 RPC 連線檢查 + 引導啟動 | 120 000 |
| 硬體加密提供者預熱 | 300 000 |

請在 `IEcosystemAppEntry.startupTimeout` 中針對每個應用程式個別設定。若應用程式在逾時前仍未回報就緒，監督程式會將其視為啟動失敗並套用重新啟動原則。

## 應用程式內的背景工作程序 {#worker-processes-within-an-app}

`defineSystem` 讓您在同一個應用程式內將背景工作程序扇出為獨立的程序：

```typescript
export default defineSystem({
  name: 'media',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      critical: true,
      transports: { http: { port: 3002 } },
      topology: { access: ['ImageTransformWorker'] },   // ← consumes sibling
    },
    {
      name: 'image-transform',
      module: './workers/image-transform.module.js',
      critical: false,            // worker pool — don't kill the app if it dies
      startupTimeout: 30_000,
      health: { enabled: true, interval: 30_000 },
      topology: { expose: true }, // ← exposes ImageTransformWorker @Service
    },
    {
      name: 'thumbnail-generator',
      module: './workers/thumbnail.module.js',
      critical: false,
      health: { enabled: false }, // burst worker — no need for health probe
    },
  ],
});
```

模式說明：
- **http** 程序對外公開 API；絕不讓 CPU 密集型工作阻塞事件迴圈。
- **image-transform** 程序透過 `@Service` 公開 `ImageTransformWorker`；http 透過 `topology.access` 取用它。
- **thumbnail-generator** 以射後不理（fire-and-forget）的背景工作程序執行——低關鍵性，無健康狀態探針開銷。

結果：CPU 密集型工作會在請求的事件迴圈之外執行；背景工作集區的重新啟動不會導致 HTTP 服務介面中斷。

## 關機優先順序 {#shutdown-priority}

當守護程式關閉應用程式（`stopAll()`）時，關機順序完全由反向 `dependsOn` 圖形（`resolveShutdownOrder`）控制——*相依於*另一個應用程式的服務會**優先**停止。（`defineSystem()` 會接受並為 `IAppDefinition.shutdown.priority` 設為預設值，但 `stopAll()` 並不會讀取它。）請在 `omnitron.config.ts` 中宣告 `dependsOn` 以控制排空順序，並在 `defineSystem` 上保留 `shutdown.timeout` / `shutdown.drainConnections` 以進行個別應用程式的優雅排空：

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

經驗法則：*相依於*另一個應用程式的服務應在 `dependsOn` 中宣告它，這樣它就會在相依項目**之後**啟動，並在相依項目**之前**停止。

## 搭配 `networkMode` 變體的自訂基礎設施 {#custom-infrastructure-with-networkmode-variants}

當應用程式需要 preset 未涵蓋的服務（搜尋引擎、區塊鏈守護程式、自訂佇列代理程式）時，請在應用程式的 `config/default.json` 中於 `omnitron.infrastructure` 下宣告：

```jsonc
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "infrastructure": {
      "search": {
        "description": "Search engine for full-text indexing",
        "type": "daemon",
        "version": ">=8.10.0",
        "networkMode": "single-node",
        "ports": { "http": 9200, "transport": 9300 },
        "env": {
          "SEARCH_URL":      "http://${host}:${port:http}",
          "SEARCH_API_KEY":  "${secret:search_api_key}"
        },
        "secrets": {
          "search_api_key": { "secret": "search_api_key" }
        },
        "healthCheck": {
          "type": "command",
          "target": "curl -sf http://localhost:9200/_cluster/health",
          "interval": "30s", "timeout": "10s", "retries": 5, "startPeriod": "60s"
        },
        "startupTimeout": 120000,
        "docker": {
          "image": "elasticsearch:8.11.0",
          "environment": { "discovery.type": "single-node" },
          "resources": { "memory": "1G" },
          "variants": {
            "cluster": {
              "environment": { "cluster.name": "platform-search" },
              "resources":   { "memory": "4G", "memoryReservation": "2G" }
            }
          }
        },
        "bareMetal": {
          "systemdUnit": "elasticsearch",
          "dataDir": "/var/lib/elasticsearch",
          "user": "elasticsearch",
          "validateCommand": "elasticsearch --version"
        }
      }
    }
  }
}
```

這會帶來以下效果：
- 開發／測試堆疊會自動取得 Docker 容器。
- 正式環境堆疊透過 `bareMetal` 區塊加上個別堆疊覆寫，指向裸機服務。
- 應用程式在啟動時會直接收到字面值的 `SEARCH_URL=http://localhost:9200` 與 `SEARCH_API_KEY=<decrypted>`。
- 當堆疊宣告 `networkMode: 'cluster'` 時，會切換為對應的 Docker 設定。

## Redis：單一用戶端、多個邏輯資料庫 {#redis-one-client-many-logical-databases}

避免執行多個 Redis 容器。只需一個執行個體，並依用途設定具名用戶端：

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

在應用程式設定中配置各用戶端的資料庫：

```jsonc
{
  "redis": {
    "clients": {
      "sessions":  { "db": 0 },
      "cache":     { "db": 1 },
      "queue":     { "db": 2 },
      "ratelimit": { "db": 3 },
      "locks":     { "db": 4 }
    }
  }
}
```

`sessions` 在扇出架構中刻意由所有後端共用——每個應用程式都會從 DB 0 讀取以驗證工作階段。

→ 建議的 DB 劃分方式也記載於 [titan-redis 模組對應表](../titan/modules/module-map.mdx#where-redis-sits)。

## 個別應用程式的 HTTP 傳輸層調校 {#per-app-http-transport-tuning}

依使用情境針對各程序調校 HTTP 傳輸層：

```typescript
// Auth — short connections, fast turnaround
transports: { http: {
  port: 3001, host: '0.0.0.0', cors: true,
  requestTimeout: 30_000, keepAliveTimeout: 65_000, headersTimeout: 60_000,
}}

// Media — big uploads, long sessions
transports: { http: {
  port: 3002, host: '0.0.0.0', cors: true,
  requestTimeout: 300_000, keepAliveTimeout: 65_000, headersTimeout: 60_000,
  maxRequestSize: '10gb',
}}

// Realtime — HTTP for RPC + WebSocket for live
transports: {
  http:      { port: 3005, host: '0.0.0.0', cors: true,
               requestTimeout: 120_000, keepAliveTimeout: 65_000, headersTimeout: 70_000 },
  websocket: { port: 3006, host: '0.0.0.0', path: '/ws',
               keepAlive: { interval: 30_000, timeout: 10_000 } },
}
```

headers-timeout > keep-alive-timeout > request-timeout 是常見的順序；明確設定所有項目比依賴 Node 預設值更為可靠。

## 與 RPC 並存的自訂 HTTP 路由 {#custom-http-routes-alongside-rpc}

將非 RPC 端點（物件供應、檔案串流、影像轉換、Webhook）與 RPC 介面配置在一起：

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: { http: { port: 3002, host: '0.0.0.0' } },
  customRoutes: [
    {
      method: 'GET',
      pattern: '/render/image/*',
      handler: async (req: Request): Promise<Response | null> => {
        const url = new URL(req.url);
        if (!url.pathname.startsWith('/render/image/')) return null;
        // Resolve bucket from path; verify auth; transform; serve.
        // Use the SAME services available via Netron (objectService, transformService)
        // so policy is identical across the RPC + REST surfaces.
        // ...
      },
    },
    {
      method: 'POST',
      pattern: '/webhooks/payment-provider',
      handler: async (req) => verifyAndRoute(req),
    },
  ],
}]
```

**安全性陷阱**：若您的自訂路由繞過了 RPC 介面所執行的檢查，您就會產生兩套存取層級。上述路由必須呼叫與 RPC 路徑相同的 `assertAccess('read')` 閘門。切勿因為 RPC 層「通常會處理」而在自訂路由中略過驗證。

## 可熱重載的執行時期設定 {#hot-reloadable-runtime-settings}

對於應在不重新啟動的情況下變更的設定（佣金費率、功能旗標、商業規則），請將其儲存於資料庫並在啟動時載入：

```typescript
hooks: {
  afterCreate: async (app) => {
    // ... auth wiring above ...

    // Apply persisted runtime settings
    const settingsService = await app.container.resolveAsync(RUNTIME_SETTINGS_SERVICE_TOKEN);
    if (settingsService && typeof settingsService.loadAndApply === 'function') {
      await settingsService.loadAndApply();
    }
  },
}
```

另一個管理員 RPC 方法會呼叫 `setAndReload(key, value)` 以在執行時期更新；同程序中的訂閱者會透過 `titan-events` 收到通知。

此模式適用於**商業邏輯設定**，而非連線字串——連線字串仍屬於靜態設定。

## 預先載入繁重服務 {#eager-loading-heavy-services}

部分服務（區塊鏈 RPC 用戶端、加密提供者、機器學習模型載入器）需要數秒鐘初始化。延遲解析意味著啟動後的第一個請求會卡住等待它們。請在 `afterCreate` 中預先載入它們：

```typescript
hooks: {
  afterCreate: async (app) => {
    // ... auth wiring ...

    // Eagerly resolve to fire @PostConstruct initializers
    try {
      logger.info('eagerly resolving wallet providers');
      await app.container.resolveAsync(WALLET_PROVIDER_A_TOKEN);
      await app.container.resolveAsync(WALLET_PROVIDER_B_TOKEN);
      logger.info('wallet providers warm');
    } catch (err) {
      logger.warn({ err }, 'could not eagerly resolve wallet providers');
    }
  },
}
```

若不這樣做，監督程式雖然會回報應用程式已「就緒」，但第一個使用者請求仍會在關鍵路徑上承擔冷啟動的代價。

## 在 Redis 中使用維護模式旗標的反向代理 {#reverse-proxy-with-maintenance-mode-flag-in-redis}

位於每個應用程式前端的閘道，無需重新啟動即可切換至維護模式：

```nginx
# infra/nginx/nginx.conf
worker_processes auto;

env REDIS_HOST;
env REDIS_PORT;
env REDIS_PASSWORD;

http {
  lua_package_path "/etc/nginx/lua/?.lua;;";
  lua_shared_dict maintenance_cache 1m;

  upstream auth_backend     { server ${UPSTREAM_AUTH_HOST}:${UPSTREAM_AUTH_PORT}; }
  upstream media_backend    { server ${UPSTREAM_MEDIA_HOST}:${UPSTREAM_MEDIA_PORT}; }
  upstream ledger_backend   { server ${UPSTREAM_LEDGER_HOST}:${UPSTREAM_LEDGER_PORT}; }
  upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
  upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

  server {
    listen 80;
    access_by_lua_file /etc/nginx/lua/maintenance_check.lua;

    location /api/auth/     { proxy_pass http://auth_backend; }
    location /api/media/    { proxy_pass http://media_backend; }
    location /api/ledger/   { proxy_pass http://ledger_backend; }
    location /api/realtime/ { proxy_pass http://realtime_backend; }
    location /ws/           {
      proxy_pass http://realtime_ws;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
    }
  }
}
```

`maintenance_check.lua` 會從 Redis 讀取旗標，若已設定則傳回 `maintenance.html`。維運人員只需一個 Redis 指令即可切換旗標——無需重新啟動守護程式、無需變更 DNS、也無需重新設定負載平衡器。

```lua
-- infra/nginx/lua/maintenance_check.lua
local cache = ngx.shared.maintenance_cache
local cached = cache:get("flag")
if cached == nil then
  local redis = require("resty.redis")
  local r = redis:new()
  r:set_timeout(50)
  if r:connect(os.getenv("REDIS_HOST"), os.getenv("REDIS_PORT")) == 1 then
    if os.getenv("REDIS_PASSWORD") then r:auth(os.getenv("REDIS_PASSWORD")) end
    local v = r:get("platform:maintenance")
    cached = (v == "1") and "1" or "0"
    cache:set("flag", cached, 1)   -- 1s TTL; minimal Redis chatter
  else
    cached = "0"   -- fail-open
  end
end
if cached == "1" then
  ngx.status = 503
  ngx.header.content_type = "text/html"
  ngx.say(io.open("/etc/nginx/maintenance.html"):read("*all"))
  ngx.exit(503)
end
```

在 `infrastructure.services` 下將 OpenResty 閘道設定為 preset：

```typescript
infrastructure: {
  services: {
    gateway: {
      preset: 'openresty',
      config: { configDir: './infra/nginx' },
      ports:  { http: 8080 },
    },
  },
}
```

## 供維運主控台使用的 Tor 隱藏服務 {#tor-hidden-service-for-operator-console}

針對敏感的維運介面（Web 應用程式、管理員入口網站），可透過 `.onion` 位址公開——無需管理 DNS、SNI 或公開 TLS 終止：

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
}
```

`.onion` 位址衍生自永續性磁碟區中的金鑰。在引導啟動後，可使用 `omnitron tor` 印出它們。

這是為分散式團隊提供的控制平面便利措施——並非適當 RBAC 的替代方案。請落實縱深防禦。

## RLS 上下文傳播 {#rls-context-propagation}

扇出架構中的每個應用程式都有相同的驗證包裝函式：

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

該包裝函式會在每次叫用前將 Netron `authContext` 對應至 kysera RLS 範圍；資料庫中的資料列層級原則會看到正確的 `app.user_id` / `app.is_system` / `app.tenant_id` 工作階段變數。

就連 `auth` 應用程式也會使用此包裝函式——它自身針對 `user_sessions` / `refresh_tokens` 的查詢同樣能受益於 RLS。

## 搭配環境變數覆寫的個別應用程式設定 {#per-app-config-with-env-override}

雙來源模式幾乎適用於所有應用程式：

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

在 `config/default.json` 中：放置預設值、商業規則與宣告式基礎設施宣告。環境變數則用於覆寫——適用於機密資料、各環境切換開關，以及任何絕不可出現在已認可檔案中的值。

前綴非常重要：media 使用 `MEDIA_`，ledger 使用 `LEDGER_`，依此類推。這可避免跨應用程式的環境變數衝突。

## 重新啟動原則——謹慎使用 `critical` {#restart-policies--be-sparing-with-critical}

`critical: true` 代表「若此服務崩潰超過 `maxRestarts` 次數，就終止整個守護程式」。請將它保留給缺少了會讓其餘服務失去作用的**單一**應用程式：

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

若您將所有服務都標記為關鍵，任何單一臭蟲都會導致整個守護程式當機——連帶影響原本運作正常的應用程式。

## 背景工作程序：`critical: false` + 健康檢查調校 {#workers-critical-false--health-check-tuning}

背景工作子程序（`captcha-generator`、`notification-worker`、`deposit-worker`）各有不同的健康檢查需求：

| 背景工作類型 | `critical` | `health.enabled` | 原因 |
| ----------- | :--------: | :--------------: | ------ |
| 突發型／射後不理 | `false` | `false` | 無外部介面可供探測；監督程式重新啟動即足夠 |
| 穩定消費者（佇列背景工作） | `false` | `true` (60 s) | 捕捉靜默停滯；失敗時重新啟動 |
| 關鍵管線（入金、結算） | `false` | `true` (30 s) | 更密集的探測；更快的復原 |

每個背景工作程序的健康探針都在背景工作程序內部執行——對於沒有可靠健康訊號的背景工作程序，請設定 `health.enabled: false` 以節省探針開銷。

## 監控 + 監督基準設定 {#monitoring--supervision-baseline}

同一套監督區塊約適用於 90% 的部署：

```typescript
supervision: {
  strategy:    'one_for_one',
  maxRestarts: 5,
  window:      60_000,
  backoff:     { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
},
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000,  retention: 3_600 },
},
logging: {
  level:    'info',
  maxSize:  '50mb',
  maxFiles: 10,
  compress: true,
},
```

以此為基準進行調校：
- **`maxRestarts: 5 / 60s`** 適用於大多數情況。雜訊較多的工作負載可調高，容易崩潰的開發環境可調低。
- **`backoff.max: 30_000`** 將重新啟動延遲上限設為 30 秒——超過此時間後，等待更久也無濟於事（根本問題並非暫時性的）。
- **`healthCheck.interval: 15_000`** ——每 15 秒一次。若需要更快的容錯移轉可調低；其代價主要是 RPC 開銷。
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 每個應用程式保留 500 MB 的日誌。請依磁碟空間預算進行調整。

## 避免意外狀況的開發模式 {#dev-mode-without-surprises}

若要在本地開發期間取得詳細記錄，請在 `omnitron.config.ts` 中設定 `stacks.dev.settings.logLevel`（或在應用程式的 `defineSystem` 內設定 `observability: { logging: { level: 'debug' } }`——在 `IAppDefinition` 或 `IEcosystemAppEntry` 上並沒有 `dev: { logLevel, sourceMaps }` 區塊）：

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

在應用程式層級設定後，`omnitron up` 會自動套用（其預設會對開發堆疊進行檔案監看；傳入 `--no-watch` 即可停用）。此外，還可在生態系層級為每個應用程式設定 `watch: { directory: './apps/X' }` 以支援 HMR。

請勿監看 `node_modules`、`dist` 或任何測試輸出目錄——檔案監看程式的預設忽略清單已涵蓋常見目錄，若有需要，可進一步擴充 `watch.ignore`。

## 擴展規模後的實際樣貌 {#what-this-looks-like-at-scale}

五個應用程式 + 一個閘道器 + Postgres + Redis + S3 相容儲存服務 + 一個自訂區塊鏈守護程式 = 在單一節點上大約會有 12 個受監管的程序。守護程式的記憶體佔用維持在 ~50 MB 以下；每個應用程式則視其載入的內容而定，各自約佔 ~50–150 MB。維運記憶體預算參考如下：

| 記憶體預算 | 執行內容 |
| ------------- | --------- |
| 1 GB | 守護程式 + 3-4 個輕量級應用程式（開發 VM） |
| 4 GB | 守護程式 + 5 個應用程式 + Postgres + Redis（單節點開發機） |
| 8 GB | 以上所有項目 + S3 相容儲存服務 + 區塊鏈守護程式 |
| 16 GB+ | 類正式環境的單節點測試平台 |

CPU 方面：每個應用程式在閒置時幾乎不耗用 CPU，尖峰負載則會隨著流量變化。在大量流量下，最大的 CPU 消耗者通常是閘道器（Lua + nginx）。

## 什麼時候不適合採用此扇出架構 {#when-this-fan-out-shape-is-wrong}

- **單一租戶、單一職責。** 不要為了拆分而拆分；單一應用程式搭配多個 `IProcessEntry` 程序通常會更簡潔。
- **沒有共用的身分識別網域。** 如果各服務之間的驗證網域確實彼此不同，請徹底分離（使用獨立的守護程式 / 資料庫 / Redis 執行個體）。
- **嚴格的隔離需求。** 如果合規性要求「租戶 A 的資料絕對不能與租戶 B 的資料並存」，那麼為每個租戶獨立部署可能會比單一共用部署更合適。
- **需要小於 100ms 的冷部署。** 多應用程式啟動需要較長時間，此時單一二進位執行檔可能會更有優勢。

## 延伸閱讀 {#see-also}

- [設定](./configuration.md) — 上述所有使用欄位的完整說明
- [基礎架構](./infrastructure.md) — 深入探討 `OmnitronAppConfig` 與 `IServiceRequirement`
- [叢集與機群](./cluster.md) — 當業務規模超出單一節點時
- [可觀測性](./observability.md) — 監管基準
- [架構](./architecture.md) — 各個元件所處的位置
