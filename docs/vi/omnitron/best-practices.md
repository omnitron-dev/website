---
sidebar_position: 12
id: "vi/omnitron/best-practices"
slug: "/vi/docs/omnitron/best-practices"
title: "Thực hành tốt nhất cho môi trường production"
description: "Các mô hình đã được kiểm chứng qua các triển khai Omnitron đa ứng dụng thực tế."
locale: "vi"
canonicalId: "omnitron/best-practices"
canonicalSha256: "980d72cb0fcf4412"
---

# Thực hành tốt nhất cho môi trường production {#production-best-practices}

Một hệ sinh thái Omnitron đa ứng dụng hoạt động ổn định trông khác biệt đáng kể so với một `defineSystem` kiểu "hello-world". Trang này tổng hợp các mô hình xuất hiện khi bạn vận hành nhiều ứng dụng cùng nhau — xác thực dùng chung, khởi động theo thứ tự, hạ tầng tùy chỉnh, thứ tự tắt máy an toàn, tích hợp gateway, và hàng loạt quyết định tối ưu hóa vận hành tạo nên sự khác biệt giữa việc "chỉ khởi động được" và "duy trì hoạt động ổn định".

Mọi ví dụ đều sử dụng các tên giữ chỗ chung (`auth`, `ledger`, `media`, `realtime`, `analytics`). Hãy thay thế bằng tên phù hợp với lĩnh vực của bạn.

## Mô hình phân nhánh năm ứng dụng {#the-five-app-fan-out}

Một cấu trúc phổ biến trong production: **một ứng dụng quản lý danh tính**; **N ứng dụng chuyên biệt ủy quyền xác thực về cho nó** thông qua JWT dùng chung. Mỗi ứng dụng chuyên biệt tự quản lý data plane của riêng mình (cơ sở dữ liệu, hàng đợi, blockchain daemon, object store, websockets) nhưng tin cậy vào auth trung tâm.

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

Đặc điểm của cấu trúc này:

- **Một khóa ký**, một định dạng JWT — auth cấp phát; tất cả các ứng dụng khác xác minh.
- **Thu hồi phiên diễn ra tức thì** vì mọi backend đều kiểm tra Redis session registry trong mỗi lần gọi.
- **Mỗi ứng dụng chuyên biệt mở rộng quy mô độc lập** — chỉ `media` cần thêm CPU khi lưu lượng tải lên tăng đột biến.
- **Ứng dụng auth có `critical: true`**; các ứng dụng khác thường thì không.

Một tệp `omnitron.config.ts` tối giản cho cấu trúc này:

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

## Xác thực dùng chung giữa các ứng dụng {#shared-authentication-across-apps}

Hãy sử dụng [preset shared-session](../titan/modules/shared-session.md) thay vì tự triển khai việc xác thực token, phiên và vai trò trong từng bootstrap. Một adapter dùng chung trong workspace sẽ kết nối issuer của ứng dụng, phân cấp vai trò và đơn vị thẩm quyền phiên chuẩn (canonical session authority). Đơn vị thẩm quyền này quản lý schema tài khoản và đọc các quyền cấp hiện tại trong một snapshot cơ sở dữ liệu nhất quán duy nhất. Các backend khác gọi đến nó qua Netron bằng thông tin xác thực dịch vụ được giới hạn ở quyền `sessions.resolve`.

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

Hãy cấu hình thời hạn (deadline) và dọn dẹp vòng đời cho authority client. Triển khai endpoint của nó trước các consumer và cung cấp các owner dự phòng để đảm bảo tính sẵn sàng cao. Một lượt tra cứu authority thất bại sẽ từ chối lưu lượng được bảo vệ với mã 503; các quyền đã cache không được biến một sự cố gián đoạn thành lỗ hổng bỏ qua phân quyền. Bộ nhớ đệm chữ ký vẫn tách biệt độc lập với các bước kiểm tra phiên trực tiếp.

### Ràng buộc token (`cnf.fp`) {#token-binding-cnffp}

Với `cnfHmacSecret`, một access token có thể gắn kết với ID của refresh token đang hoạt động. Canonical adapter trả về ID đó từ cùng snapshot với phiên. Khi ID này biến mất hoặc thay đổi, xác nhận trước đó sẽ bị từ chối. Chế độ tương thích registry không thể cung cấp sự đảm bảo này cho các mục cũ không có refresh-token ID, và bản thân preset không bao giờ tự ghi đè các mục trong registry.

## Khởi động theo thứ tự với `dependsOn` {#ordered-startup-with-dependson}

Các ứng dụng chuyên biệt cần ứng dụng auth sẵn sàng trước khi chúng khởi động:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Bộ điều phối sẽ chờ tất cả các mục trong `dependsOn[]` của một ứng dụng báo cáo trạng thái khỏe mạnh trước khi khởi động ứng dụng đó. Khi tắt máy, thứ tự sẽ tự động đảo ngược lại.

## Tinh chỉnh `startupTimeout` cho từng ứng dụng {#tuning-startuptimeout-per-app}

Các tiến trình con ở chế độ bootstrap mặc định có thời gian chờ khởi động là 60 giây (`60_000` ms) (các ứng dụng `script` cổ điển mặc định là 30 giây / `30_000` ms). Những ứng dụng khởi tạo tài nguyên nặng cần nhiều thời gian hơn:

| Hồ sơ ứng dụng | `startupTimeout` điển hình |
| -------------- | -------------------------- |
| Dịch vụ HTTP thuần túy | 60 000 (mặc định bootstrap; 30 000 cổ điển) |
| Khởi động trình xử lý ảnh + kết nối S3 | 90 000 |
| Kiểm tra kết nối RPC ví blockchain + bootstrapping | 120 000 |
| Khởi động nhà cung cấp mã hóa phần cứng | 300 000 |

Thiết lập cho từng ứng dụng trong `IEcosystemAppEntry.startupTimeout`. Nếu một ứng dụng chạm ngưỡng thời gian chờ mà chưa báo cáo sẵn sàng, supervisor sẽ tính đó là một lần khởi động thất bại và áp dụng chính sách khởi động lại.

## Các tiến trình worker bên trong một ứng dụng {#worker-processes-within-an-app}

`defineSystem` cho phép bạn phân tách các worker thành các tiến trình riêng biệt bên trong cùng một ứng dụng:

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

Mô hình thực hiện:
- Tiến trình **http** cung cấp API công khai; không bao giờ làm nghẽn event loop bằng các tác vụ tốn CPU.
- Tiến trình **image-transform** cung cấp `ImageTransformWorker` thông qua `@Service`; http sử dụng nó thông qua `topology.access`.
- **thumbnail-generator** chạy như một worker dạng fire-and-forget — mức độ quan trọng thấp, không tốn chi phí kiểm tra sức khỏe (health probe).

Kết quả: các tác vụ tốn CPU diễn ra bên ngoài event loop xử lý yêu cầu; việc khởi động lại worker pool không làm gián đoạn bề mặt HTTP.

## Thứ tự ưu tiên khi tắt máy {#shutdown-priority}

Khi daemon tắt các ứng dụng (`stopAll()`), thứ tự tắt máy hoàn toàn được điều phối bởi đồ thị `dependsOn` đảo ngược (`resolveShutdownOrder`) — một ứng dụng *phụ thuộc vào* ứng dụng khác sẽ dừng **trước**. (`IAppDefinition.shutdown.priority` được `defineSystem()` chấp nhận và gán giá trị mặc định, nhưng không được `stopAll()` đọc.) Hãy khai báo `dependsOn` trong `omnitron.config.ts` để kiểm soát thứ tự xả kết nối (drain order), và giữ lại `shutdown.timeout` / `shutdown.drainConnections` trên `defineSystem` để xả kết nối an toàn cho từng ứng dụng:

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Nguyên tắc gợi ý: một ứng dụng *phụ thuộc vào* ứng dụng khác sẽ khai báo ứng dụng đó trong `dependsOn` để nó khởi động **sau** và dừng **trước** phần phụ thuộc của mình.

## Hạ tầng tùy chỉnh với các biến thể `networkMode` {#custom-infrastructure-with-networkmode-variants}

Khi một ứng dụng cần một dịch vụ mà các preset chưa hỗ trợ (một công cụ tìm kiếm, một blockchain daemon, một queue broker tùy chỉnh), hãy khai báo nó trong `config/default.json` của ứng dụng dưới mục `omnitron.infrastructure`:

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

Những gì cách làm này mang lại:
- Các stack dev / test tự động nhận được container Docker.
- Các stack production trỏ tới dịch vụ bare-metal thông qua khối `bareMetal` + phần ghi đè cho từng stack.
- Ứng dụng nhận chính xác `SEARCH_URL=http://localhost:9200` và `SEARCH_API_KEY=<decrypted>` khi khởi động.
- `networkMode: 'cluster'` chuyển đổi cấu hình Docker khi một stack khai báo chế độ này.

## Redis: một client, nhiều cơ sở dữ liệu logic {#redis-one-client-many-logical-databases}

Tránh chạy nhiều container Redis. Chỉ dùng một thực thể duy nhất với các client được đặt tên theo từng mục đích:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Cấu hình DB cho từng client trong cấu hình ứng dụng:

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

`sessions` được cố ý dùng chung giữa tất cả các backend trong kiến trúc phân nhánh — mọi ứng dụng đều đọc từ DB 0 để xác thực phiên.

→ Cách chia DB được khuyến nghị cũng được ghi chép trong [titan-redis module-map](../titan/modules/module-map.mdx#where-redis-sits).

## Tinh chỉnh HTTP transport theo từng ứng dụng {#per-app-http-transport-tuning}

Tinh chỉnh HTTP transport cho từng tiến trình theo từng trường hợp sử dụng:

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

Headers-timeout > keep-alive-timeout > request-timeout là thứ tự phổ biến; việc thiết lập tường minh tất cả các giá trị này đáng tin cậy hơn so với việc phụ thuộc vào giá trị mặc định của Node.

## Các route HTTP tùy chỉnh song song với RPC {#custom-http-routes-alongside-rpc}

Đặt các endpoint không phải RPC (phục vụ đối tượng, truyền phát tệp, biến đổi ảnh, webhook) cùng chỗ với bề mặt RPC:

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

**Cạm bẫy bảo mật**: nếu route tùy chỉnh của bạn bỏ qua một bước kiểm tra mà bề mặt RPC thực thi, bạn sẽ tạo ra hai tầng truy cập khác nhau. Route ở trên phải gọi cùng cổng kiểm tra `assertAccess('read')` mà đường dẫn RPC sử dụng. Đừng bỏ qua bước xác thực trong các route tùy chỉnh chỉ vì tầng RPC "thường xử lý việc đó".

## Cấu hình runtime có thể nạp lại nóng {#hot-reloadable-runtime-settings}

Đối với các cấu hình cần thay đổi mà không cần khởi động lại (tỷ lệ hoa hồng, feature flag, quy tắc nghiệp vụ), hãy lưu chúng trong cơ sở dữ liệu và tải lên khi khởi động:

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

Một phương thức RPC quản trị riêng sẽ gọi `setAndReload(key, value)` để cập nhật trong lúc chạy; các subscriber trong tiến trình sẽ nhận thông báo qua `titan-events`.

Mô hình này dành cho **các cấu hình logic nghiệp vụ**, không dành cho chuỗi kết nối — chúng vẫn thuộc về cấu hình tĩnh.

## Tải trước các dịch vụ nặng {#eager-loading-heavy-services}

Một số dịch vụ (blockchain RPC client, nhà cung cấp mã hóa, trình tải mô hình học máy) mất vài giây để khởi tạo. Nếu phân giải trễ (lazy resolution), yêu cầu đầu tiên sau khi khởi động sẽ bị treo để chờ chúng. Hãy tải trước (eager-load) chúng trong `afterCreate`:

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

Nếu không có bước này, supervisor báo cáo ứng dụng đã "sẵn sàng" nhưng yêu cầu đầu tiên của người dùng vẫn phải gánh chi phí khởi động nguội (cold-start) trên đường dẫn quan trọng.

## Reverse-proxy với cờ chế độ bảo trì trong Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Một gateway đặt trước mọi ứng dụng có thể chuyển sang chế độ bảo trì mà không cần khởi động lại:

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

`maintenance_check.lua` đọc một cờ từ Redis và trả về `maintenance.html` nếu cờ được bật. Người vận hành chỉ cần bật/tắt cờ bằng một lệnh Redis — không cần khởi động lại daemon, không đổi DNS, không cấu hình lại bộ cân bằng tải (LB).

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

Cấu hình OpenResty gateway dưới dạng một preset trong `infrastructure.services`:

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

## Dịch vụ ẩn Tor cho bảng điều khiển vận hành {#tor-hidden-service-for-operator-console}

Đối với các bề mặt vận hành nhạy cảm (ứng dụng web, cổng quản trị), hãy cung cấp chúng qua một địa chỉ `.onion` — không cần DNS, không SNI, không phải quản lý TLS termination công khai:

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

Các địa chỉ `.onion` được suy xuất từ các khóa trong một volume bền vững. In chúng ra sau khi bootstrap bằng lệnh `omnitron tor`.

Đây là một tiện ích ở tầng điều khiển (control-plane) cho các nhóm phân tán — không thay thế cho RBAC đúng chuẩn. Phòng thủ theo chiều sâu.

## Lan truyền ngữ cảnh RLS {#rls-context-propagation}

Mọi ứng dụng trong kiến trúc phân nhánh đều có cùng một lớp bọc xác thực (auth wrapper):

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Lớp bọc này ánh xạ `authContext` của Netron vào một phạm vi RLS của kysera trước mỗi lần gọi; các chính sách bảo mật cấp dòng (row-level policies) trong cơ sở dữ liệu sẽ nhận đúng các biến phiên `app.user_id` / `app.is_system` / `app.tenant_id`.

Ngay cả ứng dụng auth cũng sử dụng lớp bọc này — các truy vấn của chính nó vào `user_sessions` / `refresh_tokens` cũng được hưởng lợi tương tự từ RLS.

## Cấu hình theo từng ứng dụng với ghi đè qua biến môi trường {#per-app-config-with-env-override}

Mô hình hai nguồn hoạt động hiệu quả với hầu hết mọi ứng dụng:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

Trong `config/default.json`: các giá trị mặc định, quy tắc nghiệp vụ, khai báo hạ tầng dạng khai báo (declarative). Biến môi trường ghi đè — dùng cho các bí mật (secrets), các công tắc bật/tắt theo môi trường, và bất kỳ giá trị nào không được phép xuất hiện trong các tệp đã commit.

Tiền tố rất quan trọng: `MEDIA_` cho media, `LEDGER_` cho ledger, v.v. Điều này giúp tránh xung đột biến môi trường giữa các ứng dụng.

## Chính sách khởi động lại — hãy tiết chế dùng `critical` {#restart-policies--be-sparing-with-critical}

`critical: true` có nghĩa là "tắt toàn bộ daemon nếu ứng dụng này gặp sự cố vượt quá `maxRestarts`". Chỉ dành nó cho **một** ứng dụng duy nhất mà khi vắng mặt nó, phần còn lại trở nên vô dụng:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Nếu bạn đánh dấu mọi thứ là critical, bất kỳ một lỗi đơn lẻ nào cũng sẽ kéo sập toàn bộ daemon — bao gồm cả những ứng dụng vẫn đang hoạt động bình thường.

## Worker: `critical: false` + tinh chỉnh kiểm tra sức khỏe {#workers-critical-false--health-check-tuning}

Các tiến trình con worker (`captcha-generator`, `notification-worker`, `deposit-worker`) có các nhu cầu kiểm tra sức khỏe khác nhau:

| Loại worker | `critical` | `health.enabled` | Lý do |
| ----------- | :--------: | :--------------: | ----- |
| Đột biến / fire-and-forget | `false` | `false` | Không có bề mặt bên ngoài để thăm dò; cơ chế khởi động lại của supervisor là đủ |
| Consumer ổn định (queue worker) | `false` | `true` (60 s) | Phát hiện tình trạng treo âm thầm; khởi động lại khi thất bại |
| Pipeline quan trọng (tiền gửi, thanh toán) | `false` | `true` (30 s) | Thăm dò sát sao hơn; phục hồi nhanh hơn |

Các bộ thăm dò sức khỏe (health probe) cho từng worker chạy bên trong tiến trình worker — hãy đặt `health.enabled: false` cho các worker không có tín hiệu sức khỏe đáng tin cậy để tiết kiệm chi phí thăm dò.

## Cấu hình nền tảng cho giám sát + quản lý tiến trình {#monitoring--supervision-baseline}

Cùng một khối cấu hình supervision phù hợp với khoảng 90% các triển khai:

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

Tinh chỉnh từ mức này:
- **`maxRestarts: 5 / 60s`** phù hợp cho đa số trường hợp. Tăng lên cho các tác vụ biến động nhiều hơn, giảm xuống trong quá trình phát triển dễ phát sinh lỗi.
- **`backoff.max: 30_000`** giới hạn độ trễ khởi động lại ở mức 30 giây — vượt quá mức đó, việc chờ lâu hơn không còn giúp ích (vấn đề gốc rễ không còn mang tính tạm thời).
- **`healthCheck.interval: 15_000`** — mỗi 15 giây. Giảm xuống nếu bạn cần chuyển đổi dự phòng nhanh hơn; chi phí chủ yếu nằm ở phụ phí RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 MB lưu trữ nhật ký cho mỗi ứng dụng. Điều chỉnh tùy theo dung lượng ổ đĩa.

## Chế độ dev không gây bất ngờ {#dev-mode-without-surprises}

Để ghi log chi tiết khi phát triển cục bộ, hãy cấu hình `stacks.dev.settings.logLevel`
trong `omnitron.config.ts` (hoặc `observability: { logging: { level: 'debug' } }`
bên trong `defineSystem` của ứng dụng — không có khối `dev: { logLevel, sourceMaps }`
trên `IAppDefinition` hay `IEcosystemAppEntry`):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

ở cấp độ ứng dụng — được `omnitron up` tự động nhận (mặc định lệnh này sẽ theo dõi
thay đổi tệp cho các dev stack; truyền `--no-watch` để tắt). Kèm theo
`watch: { directory: './apps/X' }` cho từng ứng dụng ở cấp độ hệ sinh thái
để hỗ trợ HMR.

Không theo dõi `node_modules`, `dist` hoặc bất kỳ thư mục kết quả kiểm thử nào
— danh sách bỏ qua mặc định của trình theo dõi tệp đã bao phủ các thư mục phổ biến, nhưng
hãy mở rộng `watch.ignore` nếu cần.

## Mô hình thực tế ở quy mô lớn {#what-this-looks-like-at-scale}

Năm ứng dụng + một gateway + Postgres + Redis + hệ thống lưu trữ
tương thích S3 + một blockchain daemon tùy chỉnh = khoảng 12 tiến trình
được giám sát trên một node đơn lẻ. Mức tiêu thụ của daemon duy trì dưới
~50 MB; mỗi ứng dụng chiếm thêm khoảng ~50–150 MB tùy thuộc vào thành phần
nó nạp. Mức bộ nhớ vận hành:

| Ngân sách bộ nhớ | Thành phần chạy |
| ------------- | --------- |
| 1 GB | Daemon + 3-4 ứng dụng nhẹ (máy ảo dev) |
| 4 GB | Daemon + 5 ứng dụng + Postgres + Redis (máy dev một node) |
| 8 GB | Tất cả thành phần trên + lưu trữ tương thích S3 + các blockchain daemon |
| 16 GB+ | Môi trường kiểm thử một node tương đương production |

CPU: mỗi ứng dụng ở trạng thái rảnh tiêu thụ gần như bằng 0; mức tăng đột biến bám sát theo tải. Thành phần
tiêu thụ CPU nhiều nhất thường là gateway (Lua + nginx) khi
lưu lượng truy cập cao.

## Khi nào mô hình phân tách (fan-out) này không phù hợp {#when-this-fan-out-shape-is-wrong}

- **Một tenant duy nhất, một mối quan tâm duy nhất.** Đừng tách nhỏ chỉ để
  cho có; một ứng dụng với nhiều tiến trình `IProcessEntry`
  thường gọn gàng hơn.
- **Không dùng chung miền định danh.** Nếu miền xác thực thực sự
  khác nhau giữa các dịch vụ, hãy tách biệt hoàn toàn (các daemon /
  cơ sở dữ liệu / thực thể Redis riêng biệt).
- **Yêu cầu cô lập nghiêm ngặt.** Nếu "dữ liệu của tenant A không bao giờ được
  nằm cạnh dữ liệu của tenant B" là một yêu cầu tuân thủ,
  việc triển khai riêng cho từng tenant có thể phù hợp hơn một bản triển khai dùng chung.
- **Bạn cần thời gian triển khai nguội (cold deploy) < 100ms.** Khởi động nhiều ứng dụng tốn thời gian hơn.
  Một tệp nhị phân duy nhất có thể chiếm ưu thế.

## Xem thêm {#see-also}

- [Cấu hình](./configuration.md) — chi tiết từng trường được dùng ở trên
- [Hạ tầng](./infrastructure.md) — tìm hiểu sâu về `OmnitronAppConfig` và `IServiceRequirement`
- [Cluster + Fleet](./cluster.md) — khi bạn vượt quá quy mô một node
- [Khả năng quan sát (Observability)](./observability.md) — nền tảng giám sát cơ bản
- [Kiến trúc](./architecture.md) — vị trí của từng thành phần
