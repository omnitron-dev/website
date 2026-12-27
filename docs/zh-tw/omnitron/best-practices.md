---
sidebar_position: 12
id: "zh-tw/omnitron/best-practices"
slug: "/zh-tw/docs/omnitron/best-practices"
title: "正式環境最佳實務"
description: "經由實際多應用程式 Omnitron 部署驗證的模式。"
locale: "zh-tw"
canonicalId: "omnitron/best-practices"
canonicalSha256: "fbcd22a06476c8e7"
---

# 正式環境最佳實務 {#production-best-practices}

一個可運作的多應用程式 Omnitron 生態系統，與「hello-world」等級的 `defineSystem` 有著顯著的差異。本頁整理了同時執行多個應用程式時會浮現的模式——共用驗證、依序啟動、自訂基礎架構、正常關閉順序、閘道整合，以及決定系統是「能啟動」還是「能穩定維持運作」的幾項關鍵工程決策。

所有範例皆使用通用的佔位名稱（`auth`、`ledger`、`media`、`realtime`、`analytics`）。請依您的領域需求替換成合適的名稱。

## 五個應用程式的扇出架構 {#the-five-app-fan-out}

常見的正式環境架構型態為：**由一個應用程式負責身分管理**，並由 **N 個專責應用程式透過共用的 JWT 將驗證委派給它**。每個專責應用程式都擁有各自獨立的資料平面（資料庫、佇列、區塊鏈背景服務、物件儲存、WebSocket），但皆信任中央的驗證服務。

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

此架構型態的特性如下：

- **單一簽章金鑰**、單一 JWT 格式——由 `auth` 簽發，其餘所有應用程式負責驗證。
- **工作階段撤銷即時生效**，因為每個後端在每次呼叫時都會檢查 Redis 工作階段登錄表。
- **每個專責應用程式皆可獨立擴展**——當上傳流量暴增時，只有 `media` 需要更多 CPU 資源。
- **驗證應用程式設為 `critical: true`**；其他應用程式通常不需要。

適用於此架構型態的最小化 `omnitron.config.ts` 設定如下：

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

## 跨應用程式共用驗證 {#shared-authentication-across-apps}

請使用 [shared-session 預設集](../titan/modules/shared-session.md)，而非在每個啟動程序中自行實作權杖、工作階段與角色驗證。共用的工作區配接器會串接應用程式的簽發者、角色階層與標準工作階段授權中心。該授權中心擁有帳號結構描述，並在單一且一致的資料庫快照中讀取目前的授權狀態。其他後端則透過 Netron，使用僅限 `sessions.resolve` 權限的服務憑證來呼叫它。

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

請為授權中心用戶端設定逾時期限與生命週期清理機制。務必在取用端之前部署其端點，並提供備援的擁有者執行個體以確保高可用性。當授權中心查詢失敗時，應以 503 回應拒絕受保護的流量；快取的授權絕不能讓服務中斷變成權限繞過漏洞。簽章快取則應與即時工作階段檢查保持獨立。

### 權杖繫結（`cnf.fp`） {#token-binding-cnffp}

透過 `cnfHmacSecret`，存取權杖可以繫結至作用中的重新整理權杖 ID。標準配接器會從與工作階段相同的快照中回傳該 ID。當該 ID 消失或變更時，先前的確認資訊將會遭到拒絕。登錄表相容模式無法為缺乏重新整理權杖 ID 的舊版項目提供此項保證，且該預設集本身絕不會覆寫登錄表項目。

## 使用 `dependsOn` 依序啟動 {#ordered-startup-with-dependson}

需要在啟動前等待驗證應用程式準備就緒的專責應用程式：

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

協調器會等待應用程式的 `dependsOn[]` 全部回報為健康狀態後，才啟動該應用程式。關閉時則會自動反轉此順序。

## 依應用程式調整 `startupTimeout` {#tuning-startuptimeout-per-app}

預設的 30 秒啟動逾時適用於大多數應用程式。需要初始化大型或耗時資源的應用程式則需要更長的時間：

| 應用程式類型 | 常見 `startupTimeout` |
| ----------- | ----------------------- |
| 一般 HTTP 服務 | 30 000（預設） |
| 影像處理器預熱 + S3 連線 | 90 000 |
| 區塊鏈錢包 RPC 連線檢查 + 啟動程序 | 120 000 |
| 硬體加密提供者預熱 | 300 000 |

在 `IEcosystemAppEntry.startupTimeout` 中針對個別應用程式進行設定。若應用程式達到逾時時間仍未回報就緒，監督程式會將其視為啟動失敗，並套用重新啟動原則。

## 應用程式內部的背景工作程序 {#worker-processes-within-an-app}

`defineSystem` 讓您在同一個應用程式內，將背景工作程序扇出為獨立的程序：

```typescript
export default defineSystem({
  name: 'media',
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

此模式的運作方式如下：
- **http** 程序公開對外 API；絕不以 CPU 密集型工作阻塞事件迴圈。
- **image-transform** 程序透過 `@Service` 公開 `ImageTransformWorker`；`http` 則透過 `topology.access` 取用它。
- **thumbnail-generator** 以射後不理（fire-and-forget）的背景工作程序形式執行——低關鍵性，沒有健康檢查探針的額外負擔。

結果：CPU 密集型工作會在請求事件迴圈之外執行；背景工作程序集區的重新啟動也不會影響 HTTP 對外介面。

## 關閉優先順序 {#shutdown-priority}

當背景服務關閉應用程式時，`shutdown.priority` 數值較小者會先停止；數值較大者則較晚停止。請利用此特性依相依順序排空流量與作業：

```typescript
// apps/auth/src/bootstrap.ts
shutdown: { priority: 0, timeout: 10_000, drainConnections: true },

// apps/ledger/src/bootstrap.ts — should outlive auth on shutdown so
// in-flight transactions can complete before sessions become invalid
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },

// apps/realtime/src/bootstrap.ts — must shut first to send
// disconnect frames to clients
shutdown: { priority: -10, timeout: 5_000, drainConnections: true },
```

判斷準則：*相依於*其他應用程式的服務應該**優先**關閉。

## 透過 `networkMode` 變體定義自訂基礎架構 {#custom-infrastructure-with-networkmode-variants}

當應用程式需要預設集未涵蓋的服務（例如搜尋引擎、區塊鏈背景服務、自訂佇列代理程式）時，請在應用程式的 `config/default.json` 中的 `omnitron.infrastructure` 下進行宣告：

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

這項設定可帶來以下效果：
- 開發與測試堆疊會自動取得對應的 Docker 容器。
- 正式環境堆疊會透過 `bareMetal` 區塊加上個別堆疊的覆寫設定，指向裸機服務。
- 應用程式在啟動時會收到實際的 `SEARCH_URL=http://localhost:9200` 與 `SEARCH_API_KEY=<decrypted>`。
- 當堆疊宣告 `networkMode: 'cluster'` 時，系統會切換為對應的 Docker 設定。

## Redis：單一用戶端、多個邏輯資料庫 {#redis-one-client-many-logical-databases}

請避免同時執行多個 Redis 容器。只需單一執行個體，並針對不同職責建立具名用戶端即可：

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

在應用程式設定中為各個用戶端指定對應的資料庫編號：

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

在扇出架構中，`sessions` 是刻意由所有後端共用的——每個應用程式都會從 DB 0 讀取資料以驗證工作階段。

→ 建議的資料庫切分方式亦記錄於 [titan-redis module-map](../titan/modules/module-map.mdx#where-redis-sits)。

## 依應用程式調整 HTTP 傳輸參數 {#per-app-http-transport-tuning}

依使用情境針對個別程序調整 HTTP 傳輸參數：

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

headers-timeout > keep-alive-timeout > request-timeout 是常見的設定順序；明確設定所有逾時參數會比依賴 Node 的預設值更為可靠。

## 與 RPC 並存的自訂 HTTP 路由 {#custom-http-routes-alongside-rpc}

將非 RPC 端點（物件提供、檔案串流、影像轉換、Webhook）與 RPC 介面配置在一起：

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

**安全性陷阱**：若您的自訂路由繞過了 RPC 介面所強制執行的檢查，系統就會出現兩套不一致的存取層級。上述路由必須呼叫與 RPC 路徑相同的 `assertAccess('read')` 閘道檢查。切勿因為 RPC 層「通常會處理驗證」，就在自訂路由中略過驗證步驟。

## 可熱重載的執行時期設定 {#hot-reloadable-runtime-settings}

對於應在不重新啟動的情況下變更的設定（例如手續費率、功能旗標、商業規則），請將其儲存於資料庫中並在啟動時載入：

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

另一個獨立的管理員 RPC 方法會呼叫 `setAndReload(key, value)` 以在執行時期更新設定；同程序內的訂閱者則會透過 `titan-events` 收到通知。

此模式僅適用於**商業邏輯設定**，而不適用於連線字串——後者仍應屬於靜態設定。

## 預先載入大型服務 {#eager-loading-heavy-services}

部分服務（例如區塊鏈 RPC 用戶端、加密提供者、機器學習模型載入器）需要數秒鐘才能完成初始化。延遲解析會導致啟動後的第一筆請求卡住並等待它們完成載入。請在 `afterCreate` 中預先載入這些服務：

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

若未進行此設定，監督程式雖會回報應用程式已「就緒」，但首位使用者的請求仍會在關鍵路徑上承擔冷啟動的延遲成本。

## 在 Redis 中使用維護模式旗標的反向代理 {#reverse-proxy-with-maintenance-mode-flag-in-redis}

在每個應用程式前方設置一個無需重新啟動即可切換至維護模式的閘道：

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
    listen 8080;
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

`maintenance_check.lua` 會從 Redis 讀取旗標，若旗標已設定則提供 `maintenance.html`。維運人員只需透過單一 Redis 指令即可切換該旗標——無需重新啟動背景服務、無需變更 DNS，也無需重新設定負載平衡器。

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

在 `infrastructure.services` 下將 OpenResty 閘道設定為預設集：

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

## 維運主控台的 Tor 隱藏服務 {#tor-hidden-service-for-operator-console}

對於敏感的維運介面（例如 Web 應用程式、管理員入口網站），可透過 `.onion` 位址對外公開——無需管理 DNS、SNI，也無需維護公開的 TLS 終止點：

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

`.onion` 位址係由永續性磁碟區中的金鑰衍生而來。在啟動完成後，可使用 `omnitron tor` 指令將其印出。

這項設計是為分散式團隊提供的控制平面便利機制，不能取代妥善的 RBAC 權限控管。請務必落實縱深防禦。

## RLS 內容傳遞 {#rls-context-propagation}

扇出架構中的每個應用程式都具備相同的驗證包裝函式：

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

該包裝函式會在每次呼叫前，將 Netron 的 `authContext` 對應至 kysera 的 RLS 範圍；資料庫中的資料列層級原則便能讀取到正確的 `app.user_id` / `app.is_system` / `app.tenant_id` 工作階段變數。

即使是驗證應用程式本身也使用此包裝函式——它對 `user_sessions` / `refresh_tokens` 的查詢同樣能受惠於 RLS 保護。

## 搭配環境變數覆寫的個別應用程式設定 {#per-app-config-with-env-override}

雙來源設定模式幾乎適用於所有應用程式：

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

在 `config/default.json` 中放置預設值、商業規則與宣告式基礎架構定義；環境變數則負責覆寫——用於機密資訊、各環境專屬的開關，以及任何絕不應出現在已提交檔案中的設定值。

前綴命名相當重要：例如 `media` 使用 `MEDIA_`，`ledger` 使用 `LEDGER_` 等。這能避免跨應用程式的環境變數衝突。

## 重新啟動原則——謹慎使用 `critical` {#restart-policies--be-sparing-with-critical}

`critical: true` 代表「若此應用程式當機次數超過 `maxRestarts`，即終止整個背景服務」。請將此設定保留給**唯一**那個一旦缺席就會讓其餘服務失去意義的應用程式：

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

若將所有應用程式都標記為關鍵，任何單一錯誤都會拖垮整個背景服務——連帶讓原本運作正常的應用程式一併停擺。

## 背景工作程序：`critical: false` 與健康檢查微調 {#workers-critical-false--health-check-tuning}

背景工作子程序（`captcha-generator`、`notification-worker`、`deposit-worker`）各有不同的健康檢查需求：

| 背景工作程序類型 | `critical` | `health.enabled` | 原因 |
| ----------- | :--------: | :--------------: | ------ |
| 突發型 / 射後不理 | `false` | `false` | 沒有可探測的對外介面；交由監督程式重新啟動即可 |
| 穩定取用者（佇列工作程序） | `false` | `true` (60 s) | 捕捉無聲停滯的情況；失敗時重新啟動 |
| 關鍵管線（入帳、結算） | `false` | `true` (30 s) | 更密集的探測；更快速的復原 |

每個背景工作程序的健康探針皆會在該工作程序內部執行——對於沒有可靠健康訊號的工作程序，請設定 `health.enabled: false` 以節省探測的額外負擔。

## 監控與監督基準設定 {#monitoring--supervision-baseline}

同一組監督設定區塊適用於約 90% 的部署情境：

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

可依此基準進一步微調：
- **`maxRestarts: 5 / 60s`** 適用於大多數情況。若工作負載較不穩定可調高，若處於容易當機的開發階段則可調低。
- **`backoff.max: 30_000`** 將重新啟動的延遲上限設為 30 秒——超過此時間後，更長的等待已無幫助（代表根本問題並非暫時性故障）。
- **`healthCheck.interval: 15_000`** ——每 15 秒檢查一次。若需要更快的容錯移轉可調低此數值；主要成本在於 RPC 的額外負擔。
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 每個應用程式保留 500 MB 的日誌。請依磁碟空間預算調整。

## 零意外的開發模式 {#dev-mode-without-surprises}

為了獲得順暢的開發體驗：

```typescript
dev: {
  logLevel:   'debug',
  sourceMaps: true,
},
```

在應用程式層級設定上述項目——由 `omnitron up` 讀取（其預設會對開發堆疊進行檔案監看；傳入 `--no-watch` 可停用）。此外，在生態系統層級為每個應用程式設定 `watch: { directory: './apps/X' }` 以支援 HMR。

請勿監看 `node_modules`、`dist` 或任何測試輸出目錄——檔案監看器的預設忽略清單已涵蓋常見目錄，若有需要可進一步擴充 `watch.ignore`。

## 規模化後的實際樣貌 {#what-this-looks-like-at-scale}

五個應用程式 + 一個閘道器 + Postgres + Redis + 相容 S3 的儲存服務 + 一個自訂區塊鏈背景服務 = 在單一節點上大約有 12 個受監管的行程。背景服務的記憶體佔用維持在約 50 MB 以下；每個應用程式則視其載入的內容而定，各自佔用約 50–150 MB。維運記憶體配置：

| 記憶體預算 | 執行內容 |
| ------------- | --------- |
| 1 GB | 背景服務 + 3-4 個輕量應用程式（開發用 VM） |
| 4 GB | 背景服務 + 5 個應用程式 + Postgres + Redis（單節點開發機） |
| 8 GB | 上述所有項目 + 相容 S3 的儲存服務 + 區塊鏈背景服務 |
| 16 GB+ | 近似正式環境的單節點測試平台 |

CPU：每個應用程式在閒置時的耗用量趨近於零，峰值則隨負載變化。在高流量情況下，最大的 CPU 消耗者通常是閘道器（Lua + nginx）。

## 何時不適合採用此扇出架構 {#when-this-fan-out-shape-is-wrong}

- **單一租戶、單一職責。** 不要為了拆分而拆分；在單一應用程式中執行多個 `IProcessEntry` 行程通常更為簡潔。
- **沒有共用的身分驗證網域。** 如果各服務之間的驗證網域確實不同，請將其完全隔離（分別使用獨立的背景服務 / 資料庫 / Redis 執行個體）。
- **嚴格的隔離需求。** 如果合規要求規定「租戶 A 的資料絕不能與租戶 B 的資料並存」，那麼依租戶各自獨立部署可能會比單一共用部署更合適。
- **需要 < 100ms 的冷部署時間。** 多應用程式啟動需要較長時間，此時單一執行檔可能會更有優勢。

## 延伸閱讀 {#see-also}

- [組態設定](./configuration.md) — 上述用到的每個欄位說明
- [基礎設施](./infrastructure.md) — 深入探討 `OmnitronAppConfig` 與 `IServiceRequirement`
- [叢集與機群](./cluster.md) — 當單一節點不敷使用時的擴展方案
- [可觀測性](./observability.md) — 監管基準線
- [系統架構](./architecture.md) — 各個元件的所在位置
