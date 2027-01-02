---
sidebar_position: 12
id: "zh-tw/omnitron/best-practices"
slug: "/zh-tw/docs/omnitron/best-practices"
title: "正式環境最佳實務"
description: "實際多應用程式 Omnitron 部署中經過驗證的模式。"
locale: "zh-tw"
canonicalId: "omnitron/best-practices"
canonicalSha256: "e6aa213145d8a31e"
---

# 正式環境最佳實務 {#production-best-practices}

實際運作的多應用程式 Omnitron 生態系統，與「hello-world」式的 `defineSystem` 大相逕庭。本頁彙整了當您同時執行多個應用程式時會浮現的模式——共用驗證、依序啟動、自訂基礎設施、優雅關機順序、閘道整合，以及決定「能順利啟動」與「能穩定運行」差異的幾項開發體驗決策。

所有範例皆使用通用的佔位名稱（`auth`、`ledger`、`media`、`realtime`、`analytics`），請依您的領域替換為合適的名稱。

## 五應用程式扇出架構 {#the-five-app-fan-out}

常見的正式環境架構：**由一個應用程式掌握身分驗證**；**N 個專責應用程式透過共用的 JWT 將驗證委派給它**。每個專責應用程式都擁有自己的資料平面（資料庫、佇列、區塊鏈守護程序、物件儲存、WebSocket），但信任中央驗證服務。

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

- **單一簽章金鑰**、單一 JWT 格式 —— `auth` 負責簽發；其他所有應用程式負責驗證。
- **工作階段撤銷即時生效**，因為每個後端在每次呼叫時都會檢查 Redis 工作階段登錄檔。
- **每個專責應用程式可獨立擴展** —— 當上傳流量暴增時，只需要為 `media` 增加 CPU 資源即可。
- **驗證應用程式設為 `critical: true`**；其他應用程式通常不需要。

符合此架構的最小化 `omnitron.config.ts` 如下：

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

請使用 [shared-session 預設組態](../titan/modules/shared-session.md)，而非在每個啟動程序中自行實作權杖、工作階段與角色驗證。共用的工作區配接器（adapter）會串接應用程式的簽發者（issuer）、角色階層與標準工作階段授權機構（canonical session authority）。該授權機構擁有帳號結構描述，並在單一一致的資料庫快照中讀取目前的授權。其他後端則透過 Netron，使用受限於 `sessions.resolve` 的服務憑證來呼叫它。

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

請為授權機構用戶端設定逾時截止時間與生命週期清理。在取用端之前先行部署其端點，並提供冗餘的擁有者以確保高可用性。若授權機構查詢失敗，受保護的流量必須以 503 拒絕存取；快取的授權絕不能讓服務中斷演變成權限繞過漏洞。簽章快取仍應與即時工作階段檢查保持獨立。

### 權杖繫結（`cnf.fp`） {#token-binding-cnffp}

搭配 `cnfHmacSecret` 時，存取權杖可以繫結至作用中的重新整理權杖 ID。標準配接器會從與工作階段相同的快照中回傳該 ID。當該 ID 消失或變更時，先前的確認（confirmation）將遭到拒絕。登錄檔相容模式無法為缺乏重新整理權杖 ID 的舊版項目提供此項保證，且預設組態本身絕不會覆寫登錄檔項目。

## 使用 `dependsOn` 進行依序啟動 {#ordered-startup-with-dependson}

需要在啟動前等待驗證應用程式預熱完成的專責應用程式：

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

編排器會等待應用程式的 `dependsOn[]` 全部回報健康狀態後，才啟動該應用程式。關機時則會自動反向執行此順序。

## 針對個別應用程式微調 `startupTimeout` {#tuning-startuptimeout-per-app}

Bootstrap 模式的子程序預設啟動逾時為 60 秒（`60_000` 毫秒；傳統 `script` 應用程式預設為 30 秒 / `30_000` 毫秒）。需要初始化繁重資源的應用程式則需要更長的時間：

| 應用程式類型 | 常見 `startupTimeout` |
| ----------- | ----------------------- |
| 一般 HTTP 服務 | 60 000（bootstrap 預設值；傳統模式為 30 000） |
| 影像處理器預熱 + S3 連線 | 90 000 |
| 區塊鏈錢包 RPC 連線檢查 + 啟動初始化 | 120 000 |
| 硬體加密提供者預熱 | 300 000 |

請在 `IEcosystemAppEntry.startupTimeout` 中針對個別應用程式進行設定。若應用程式在達到逾時時間後仍未回報就緒，監管器（supervisor）會將其計為啟動失敗並套用重新啟動策略。

## 應用程式內部的工作程序 {#worker-processes-within-an-app}

`defineSystem` 讓您可以在同一個應用程式內，將工作程序扇出為獨立的程序：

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

此架構模式為：
- **http** 程序對外公開 API；絕不讓受限於 CPU 的運算阻塞事件迴圈（event loop）。
- **image-transform** 程序透過 `@Service` 公開 `ImageTransformWorker`；http 則透過 `topology.access` 取用它。
- **thumbnail-generator** 作為射後不理（fire-and-forget）的工作程序執行 —— 關鍵性低，且無健康探針的額外負擔。

結果：受限於 CPU 的運算會在請求事件迴圈之外執行；工作程序池重新啟動時也不會拖垮 HTTP 服務介面。

## 關機優先順序 {#shutdown-priority}

當守護程序關閉應用程式（`stopAll()`）時，關機順序完全由反向的 `dependsOn` 相依圖（`resolveShutdownOrder`）決定 —— **相依於**其他應用程式的服務會**優先**停止。（`IAppDefinition.shutdown.priority` 雖會由 `defineSystem()` 接受並提供預設值，但 `stopAll()` 並不會讀取它。）請在 `omnitron.config.ts` 中宣告 `dependsOn` 以控制排空（drain）順序，並在 `defineSystem` 中保留 `shutdown.timeout` / `shutdown.drainConnections` 以進行個別應用程式的優雅排空：

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

經驗法則：當應用程式**相依於**另一個應用程式時，將其宣告在 `dependsOn` 中，如此便能確保它在相依項目**之後**啟動，並在相依項目**之前**停止。

## 搭配 `networkMode` 變體的自訂基礎設施 {#custom-infrastructure-with-networkmode-variants}

當應用程式需要預設組態未涵蓋的服務（例如搜尋引擎、區塊鏈守護程序、自訂佇列代理人）時，請在應用程式的 `config/default.json` 中的 `omnitron.infrastructure` 底下進行宣告：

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
- 開發 / 測試堆疊會自動取得對應的 Docker 容器。
- 正式環境堆疊會透過 `bareMetal` 區塊加上個別堆疊覆寫，指向裸機服務。
- 應用程式在啟動時會收到字面值的 `SEARCH_URL=http://localhost:9200` 與 `SEARCH_API_KEY=<decrypted>`。
- 當堆疊宣告 `networkMode: 'cluster'` 時，系統會自動切換對應的 Docker 設定。

## Redis：單一用戶端、多個邏輯資料庫 {#redis-one-client-many-logical-databases}

避免執行多個 Redis 容器。只需單一執行個體，並依不同職責設定具名用戶端：

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

在應用程式設定中為各個用戶端配置資料庫編號：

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

在扇出架構中，`sessions` 是刻意在所有後端之間共用的 —— 每個應用程式都會從 DB 0 讀取資料以驗證工作階段。

→ 建議的資料庫拆分方式亦記錄於
[titan-redis 模組地圖](../titan/modules/module-map.mdx#where-redis-sits)。

## 個別應用程式的 HTTP 傳輸調校 {#per-app-http-transport-tuning}

依據使用情境針對個別程序微調 HTTP 傳輸參數：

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

headers-timeout > keep-alive-timeout > request-timeout 是常見的設定順序；明確設定所有逾時參數會比依賴 Node 預設值更為可靠。

## 與 RPC 並存的自訂 HTTP 路由 {#custom-http-routes-alongside-rpc}

將非 RPC 端點（物件服務、檔案串流、影像轉換、Webhook）與 RPC 介面配置在一起：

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

**安全性陷阱**：如果您的自訂路由繞過了 RPC 介面所執行的檢查，您就會產生兩套不同的存取層級。上述路由必須呼叫與 RPC 路徑相同的 `assertAccess('read')` 閘門。切勿因為 RPC 層「通常會處理」而在自訂路由中跳過驗證。

## 可熱重載的執行時期設定 {#hot-reloadable-runtime-settings}

對於應在不重新啟動的情況下變更的設定（手續費率、功能旗標、商業規則），請將其儲存於資料庫並在啟動時載入：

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

另一個管理員 RPC 方法可呼叫 `setAndReload(key, value)` 在執行時期進行更新；同一程序中的訂閱者會透過 `titan-events` 收到通知。

此模式適用於**商業邏輯設定**，而非連線字串 —— 連線字串仍屬於靜態設定的一部分。

## 急切載入繁重服務 {#eager-loading-heavy-services}

某些服務（區塊鏈 RPC 用戶端、加密提供者、機器學習模型載入器）需要數秒鐘才能完成初始化。延遲解析（lazy resolution）會導致啟動後的第一個請求卡住並等待它們完成。請在 `afterCreate` 中急切載入（eager-load）這些服務：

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

若不這麼做，監管器雖然會回報應用程式已「就緒」，但第一位使用者的請求仍會在關鍵路徑上承擔冷啟動的代價。

## 在 Redis 中設定維護模式旗標的反向代理 {#reverse-proxy-with-maintenance-mode-flag-in-redis}

在每個應用程式前方配置一個無需重新啟動即可切換至維護模式的閘道：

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

`maintenance_check.lua` 會從 Redis 讀取旗標，若已啟用則回傳 `maintenance.html`。維運人員只需一個 Redis 指令即可切換旗標 —— 無需重新啟動守護程序、無需變更 DNS，也無需重新設定負載平衡器。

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

在 `infrastructure.services` 下將 OpenResty 閘道設定為預設組態：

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

## 用於維運主控台的 Tor 隱藏服務 {#tor-hidden-service-for-operator-console}

針對敏感的維運介面（例如 Web 應用程式、管理員入口網站），可透過 `.onion` 位址將其公開 —— 無需 DNS、無需 SNI，也無需管理公開的 TLS 終止：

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

`.onion` 位址是從持續性磁碟區中的金鑰衍生而來。執行啟動初始化後，可使用 `omnitron tor` 列印出這些位址。

這對分散式團隊而言是控制平面的便利手段 —— 但不能取代適當的 RBAC。請落實縱深防禦。

## RLS 環境傳播 {#rls-context-propagation}

扇出架構中的每個應用程式都有相同的驗證包裝器（wrapper）：

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

該包裝器會在每次呼叫前將 Netron 的 `authContext` 對應至 kysera 的 RLS 範圍中；資料庫中的資料列層級安全性原則（row-level policies）便能看到正確的 `app.user_id` / `app.is_system` / `app.tenant_id` 工作階段變數。

就連驗證應用程式本身也會使用這個包裝器 —— 它對 `user_sessions` / `refresh_tokens` 所做的查詢同樣能受惠於 RLS。

## 搭配環境變數覆寫的個別應用程式設定 {#per-app-config-with-env-override}

雙重來源模式幾乎適用於所有應用程式：

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

在 `config/default.json` 中放置：預設值、商業規則、宣告式基礎設施定義。環境變數則負責覆寫 —— 用於機密資料、依環境切換的開關，以及任何不得出現在已提交檔案中的值。

前綴非常重要：`media` 使用 `MEDIA_`，`ledger` 使用 `LEDGER_`，依此類推。這能避免跨應用程式的環境變數衝突。

## 重新啟動策略 —— 審慎使用 `critical` {#restart-policies--be-sparing-with-critical}

`critical: true` 代表：「若此項目崩潰次數超過 `maxRestarts`，將該應用程式標記為 `crashed`，將問題上報給其監管器（在 `one_for_all` / `rest_for_one` 策略下會停用同層級的子程序），並發出 `app:escalated` 事件」—— 它並**不會**終止 Omnitron 守護程序或其他無關的應用程式。請將此設定保留給一旦缺失便會導致整個堆疊失效的核心應用程式或程序：

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

如果您將所有項目都標記為關鍵，那麼即使只是一個非必要的工作程序失敗，任何耗盡重試次數的重新啟動迴圈都會導致整個應用程式上報錯誤（並連帶拆毀同一監管器下的同層級子程序）。

## 工作程序：`critical: false` 與健康檢查調校 {#workers-critical-false--health-check-tuning}

工作子程序（`captcha-generator`、`notification-worker`、`deposit-worker`）各自有不同的健康檢查需求：

| 工作程序類型 | `critical` | `health.enabled` | 原因 |
| ----------- | :--------: | :--------------: | ------ |
| 突發型 / 射後不理 | `false` | `false` | 沒有可探測的外部介面；僅靠監管器重新啟動即足夠 |
| 穩定取用者（佇列工作程序） | `false` | `true`（60 秒） | 偵測無聲卡死；失敗時重新啟動 |
| 關鍵管線（入金、結算） | `false` | `true`（30 秒） | 更緊密的探測頻率；更快速的復原 |

每個工作程序的健康探針都會在該工作程序內部執行 —— 若工作程序缺乏可信的健康訊號，請設定 `health.enabled: false` 以節省探測的額外負擔。

## 監控與監管基準線 {#monitoring--supervision-baseline}

同一套監管區塊大約適用於 90% 的部署情境：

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

可從以下參數開始微調：
- **`maxRestarts: 5 / 60s`** 適合大多數情境。雜訊較多的工作負載可調高，容易崩潰的開發階段可調低。
- **`backoff.max: 30_000`** 將重新啟動延遲上限設為 30 秒 —— 超過這個時間，等待更久已無濟於事（底層問題並非暫時性的）。
- **`healthCheck.interval: 15_000`** —— 每 15 秒檢查一次。若需要更快的容錯移轉可調低；其代價主要在於 RPC 額外負擔。
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 每個應用程式保留 500 MB 的日誌空間。請依磁碟空間預算調整。

## 毫無意外的開發模式 {#dev-mode-without-surprises}

若要在本地開發期間啟用詳細記錄，請在 `omnitron.config.ts` 中設定 `stacks.dev.settings.logLevel`（或在應用程式的 `defineSystem` 內設定 `observability: { logging: { level: 'debug' } }`——`IAppDefinition` 或 `IEcosystemAppEntry` 上並沒有 `dev: { logLevel, sourceMaps }` 區塊）：

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

以上設定位於應用程式層級，並會由 `omnitron up` 讀取（其預設會監控開發堆疊的檔案變更；傳入 `--no-watch` 即可停用）。此外，可在生態系統層級為每個應用程式設定 `watch: { directory: './apps/X' }` 以啟用 HMR。

請勿監控 `node_modules`、`dist` 或任何測試輸出目錄——檔案監控器的預設忽略清單已涵蓋常見目錄，若有需要可擴充 `watch.ignore`。

## 規模化後的實際樣貌 {#what-this-looks-like-at-scale}

五個應用程式 + 一個閘道器 + Postgres + Redis + 相容 S3 的儲存空間 + 一個自訂區塊鏈背景服務程式 = 單一節點上大約有 12 個受監管的處理程序。背景服務程式的記憶體佔用維持在 ~50 MB 以下；每個應用程式則依載入內容額外佔用 ~50–150 MB。操作環境記憶體預算如下：

| 記憶體預算 | 執行內容 |
| ------------- | --------- |
| 1 GB | 背景服務程式 + 3-4 個輕量應用程式（開發用 VM） |
| 4 GB | 背景服務程式 + 5 個應用程式 + Postgres + Redis（單節點開發機） |
| 8 GB | 以上所有項目 + 相容 S3 的服務 + 區塊鏈背景服務程式 |
| 16 GB+ | 類正式環境的單節點測試平台 |

CPU：每個應用程式在閒置時的佔用率趨近於零，尖峰用量則隨負載變化。在高流量下，消耗最多 CPU 資源的通常是閘道器（Lua + nginx）。

## 何時不適合採用此扇出架構 {#when-this-fan-out-shape-is-wrong}

- **單一租戶、單一職責。** 請勿為了拆分而拆分；單一應用程式搭配多個 `IProcessEntry` 處理程序通常更為簡潔。
- **沒有共用的身分網域。** 若各服務之間的驗證網域確實不同，請完全隔離（使用獨立的背景服務程式／資料庫／Redis 執行個體）。
- **嚴格的隔離需求。** 若合規要求明確規定「租戶 A 的資料絕不能與租戶 B 的資料共存於同一環境」，依租戶分別部署會比單一共用部署更合適。
- **需要小於 100ms 的冷部署時間。** 多應用程式啟動耗時較長，此時單一二進位檔可能會更有優勢。

## 延伸閱讀 {#see-also}

- [設定](./configuration.md) — 上述用到的所有欄位
- [基礎架構](./infrastructure.md) — 深入瞭解 `OmnitronAppConfig` 與 `IServiceRequirement`
- [叢集 + 機群](./cluster.md) — 當單一節點不敷使用時的擴展方案
- [可觀測性](./observability.md) — 監管基準線
- [架構](./architecture.md) — 各元件的所在位置
