---
sidebar_position: 12
id: "zh/omnitron/best-practices"
slug: "/zh/docs/omnitron/best-practices"
title: "生产环境最佳实践"
description: "在真实多应用 Omnitron 部署中经过验证的实践模式。"
locale: "zh"
canonicalId: "omnitron/best-practices"
canonicalSha256: "980d72cb0fcf4412"
---

# 生产环境最佳实践 {#production-best-practices}

一个可实际运行的 Omnitron 多应用生态系统，与“hello-world”式的 `defineSystem` 大相径庭。本页汇集了多个应用协同运行时涌现出的典型模式——包括共享认证、有序启动、自定义基础设施、优雅关闭顺序、网关集成，以及决定系统是“能启动”还是“能持续稳定运行”的诸多实用设计决策。

所有示例均使用通用的占位名称（`auth`、`ledger`、`media`、`realtime`、`analytics`），请替换为契合您业务领域的名称。

## 五应用扇出架构 {#the-five-app-fan-out}

一种常见的生产环境架构形态是：**一个应用负责身份认证**；**N 个专职应用通过共享 JWT 将认证委托回该中心应用**。每个专职应用各自拥有独立的数据平面（数据库、队列、区块链守护进程、对象存储、WebSocket），但统一信任中心认证服务。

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

该架构形态具备以下特性：

- **单一签名密钥**、统一 JWT 格式——由 `auth` 签发，其余所有应用负责校验。
- **会话吊销即时生效**，因为每个后端在每次调用时都会检查 Redis 会话注册表。
- **各专职应用独立扩缩容**——例如仅当上传流量激增时，才需要为 `media` 增加 CPU 资源。
- **`auth` 应用配置为 `critical: true`**；其他应用通常无需设为关键应用。

该架构对应的最小化 `omnitron.config.ts` 配置如下：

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

## 跨应用共享认证 {#shared-authentication-across-apps}

请使用 [shared-session 预设](../titan/modules/shared-session.md)，而不要在每个应用的引导逻辑中重复实现令牌、会话和角色校验。共享的工作区适配器会串联起应用的签发方（issuer）、角色层级与规范会话权威服务（session authority）。权威服务拥有账户 Schema，并在单个一致性数据库快照中读取当前权限授予记录；其他后端则使用仅限于 `sessions.resolve` 权限的服务凭据，通过 Netron 调用该权威服务。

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

请为权威服务客户端配置截止时间（deadline）与生命周期清理逻辑。务必在消费者应用之前部署权威服务的端点，并提供冗余实例以保障高可用。权威服务查询失败时，受保护的流量将以 503 拒绝访问；缓存的权限不得将服务中断演变为权限绕过。签名缓存仍独立于实时会话检查之外。

### 令牌绑定（`cnf.fp`） {#token-binding-cnffp}

配置 `cnfHmacSecret` 后，访问令牌可以绑定到当前活跃的刷新令牌 ID。规范适配器会从与会话相同的快照中返回该 ID；当该 ID 消失或发生变更时，此前的确认绑定将被拒绝。对于缺少刷新令牌 ID 的历史旧条目，注册表兼容模式无法提供此项保障，且该预设本身绝不会改写注册表条目。

## 使用 `dependsOn` 实现有序启动 {#ordered-startup-with-dependson}

需要在启动前等待认证应用就绪的专职应用配置如下：

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

编排器会等待应用 `dependsOn[]` 中的所有依赖均报告健康后，再启动该应用；关闭时则自动按相反顺序执行。

## 按应用调优 `startupTimeout` {#tuning-startuptimeout-per-app}

Bootstrap 模式子进程的默认启动超时时间为 60 秒（`60_000` 毫秒），而经典 `script` 应用默认为 30 秒（`30_000` 毫秒）。初始化重量级资源的应用需要更长的超时时间：

| 应用画像 | 典型 `startupTimeout` |
| ----------- | ----------------------- |
| 普通 HTTP 服务 | 60 000（Bootstrap 默认值；经典模式为 30 000） |
| 图像处理器预热 + S3 连接 | 90 000 |
| 区块链钱包 RPC 连接检查 + 引导初始化 | 120 000 |
| 硬件加密提供程序预热 | 300 000 |

通过 `IEcosystemAppEntry.startupTimeout` 为每个应用单独设置。如果应用在超时前未能报告就绪，监管器会将其计为一次启动失败，并触发重启策略。

## 应用内的工作进程 {#worker-processes-within-an-app}

`defineSystem` 允许您在同一个应用内部将工作进程扇出为独立进程：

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

这种模式的运作方式如下：
- **http** 进程对外暴露公共 API；绝不让 CPU 密集型任务阻塞事件循环。
- **image-transform** 进程通过 `@Service` 暴露 `ImageTransformWorker`；http 进程通过 `topology.access` 进行消费。
- **thumbnail-generator** 作为即发即弃型（fire-and-forget）工作进程运行——关键程度低，无需承担健康探针开销。

最终效果：CPU 密集型工作脱离请求事件循环运行；工作进程池的重启也不会导致 HTTP 服务面中断。

## 关闭优先级 {#shutdown-priority}

当守护进程关闭应用时（`stopAll()`），关闭顺序完全由反向 `dependsOn` 依赖图（`resolveShutdownOrder`）决定——*依赖于*其他应用的应用会**最先**停止。（`IAppDefinition.shutdown.priority` 虽可被 `defineSystem()` 接收并赋默认值，但 `stopAll()` 并不会读取该字段。）请在 `omnitron.config.ts` 中声明 `dependsOn` 来控制排空顺序，同时在 `defineSystem` 中保留 `shutdown.timeout` / `shutdown.drainConnections` 以实现单应用的优雅连接排空：

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

经验法则：*依赖于*另一应用的应用应将其声明在 `dependsOn` 中，从而确保自身在依赖项**之后**启动，并在依赖项**之前**停止。

## 使用 `networkMode` 变体配置自定义基础设施 {#custom-infrastructure-with-networkmode-variants}

当应用需要预设之外的服务（例如搜索引擎、区块链守护进程、自定义队列代理）时，可在应用的 `config/default.json` 中的 `omnitron.infrastructure` 下进行声明：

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

该配置可提供以下能力：
- 开发 / 测试环境栈自动拉起对应的 Docker 容器。
- 生产环境栈通过 `bareMetal` 配置块与单栈覆盖配置指向裸金属服务。
- 应用在启动时会收到字面量环境变量 `SEARCH_URL=http://localhost:9200` 和 `SEARCH_API_KEY=<decrypted>`。
- 当技术栈声明 `networkMode: 'cluster'` 时，会自动切换至集群对应的 Docker 配置。

## Redis：单实例客户端，多逻辑数据库 {#redis-one-client-many-logical-databases}

避免同时运行多个 Redis 容器。只需部署一个 Redis 实例，并按业务关注点配置命名客户端即可：

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

在应用配置中为各客户端指定逻辑数据库：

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

`sessions` 在扇出架构中刻意由所有后端共享——每个应用都从 DB 0 读取数据以校验会话。

→ 推荐的数据库划分方案另见 [titan-redis 模块映射](../titan/modules/module-map.mdx#where-redis-sits)。

## 按应用调优 HTTP 传输层 {#per-app-http-transport-tuning}

根据具体使用场景按进程调优 HTTP 传输参数：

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

请求头超时（headers-timeout）> 长连接保持超时（keep-alive-timeout）> 请求超时（request-timeout）是常见的排序方式；显式设置这三项比依赖 Node 默认值更加可靠。

## 与 RPC 并存的自定义 HTTP 路由 {#custom-http-routes-alongside-rpc}

将非 RPC 端点（对象服务、文件流式传输、图像变换、Webhook）与 RPC 服务面共置在同一进程中：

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

**安全陷阱**：如果您的自定义路由绕过了 RPC 服务面强制执行的检查，系统就会出现两套访问控制层级。上述路由必须调用与 RPC 路径相同的 `assertAccess('read')` 守卫。切勿因为觉得 RPC 层“通常会处理认证”而在自定义路由中跳过鉴权。

## 可热重载的运行时配置 {#hot-reloadable-runtime-settings}

对于需要在不重启的情况下变更的配置（佣金费率、功能开关、业务规则），请将其存储在数据库中并在启动时加载：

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

由独立的管理端 RPC 方法调用 `setAndReload(key, value)` 在运行时更新配置；进程内的订阅者会通过 `titan-events` 收到变更通知。

此模式仅适用于**业务逻辑配置**，而不适用于连接字符串——连接字符串仍应归属于静态配置。

## 预加载重量级服务 {#eager-loading-heavy-services}

部分服务（区块链 RPC 客户端、加密提供程序、机器学习模型加载器）需要数秒才能完成初始化。延迟解析意味着启动后的首个请求会一直挂起等待初始化。请在 `afterCreate` 中预加载这些服务：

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

如果不这样做，监管器虽会报告应用“已就绪”，但用户的首个请求仍会在关键路径上承受冷启动开销。

## 结合 Redis 维护模式标志的反向代理 {#reverse-proxy-with-maintenance-mode-flag-in-redis}

在所有应用前方部署一层无需重启即可切换至维护模式的网关：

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

`maintenance_check.lua` 会从 Redis 读取标志位，若已置位则直接返回 `maintenance.html`。运维人员只需一条 Redis 命令即可切换标志——无需重启守护进程、无需修改 DNS，也无需重新配置负载均衡器。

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

在 `infrastructure.services` 下将 OpenResty 网关配置为预设服务：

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

## 为运维控制台配置 Tor 隐藏服务 {#tor-hidden-service-for-operator-console}

对于敏感的运维界面（Web 应用、管理后台），可通过 `.onion` 地址对外暴露——无需 DNS、无需 SNI，也无需管理公网 TLS 终端：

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

`.onion` 地址由持久化卷中的密钥派生生成。完成引导后，可执行 `omnitron tor` 打印这些地址。

这是面向分布式团队的控制平面便利设施——不能替代完备的 RBAC。请坚持纵深防御。

## RLS 上下文传播 {#rls-context-propagation}

扇出架构中的每个应用都使用相同的认证包装器：

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

该包装器会在每次调用前将 Netron 的 `authContext` 映射为 kysera RLS 作用域；数据库中的行级策略便能读取到正确的 `app.user_id` / `app.is_system` / `app.tenant_id` 会话变量。

即便是 `auth` 应用自身也使用该包装器——其针对 `user_sessions` / `refresh_tokens` 的查询同样受益于 RLS 保护。

## 带环境变量覆盖的单应用配置 {#per-app-config-with-env-override}

双来源配置模式几乎适用于所有应用：

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

在 `config/default.json` 中放置默认值、业务规则以及声明式基础设施配置；环境变量则用于覆盖配置——存放密钥、分环境开关以及任何不应出现在提交文件中的数据。

环境变量前缀至关重要：`media` 使用 `MEDIA_`，`ledger` 使用 `LEDGER_`，以此类推，可避免跨应用环境变量冲突。

## 重启策略——谨慎使用 `critical` {#restart-policies--be-sparing-with-critical}

`critical: true` 意味着“如果该应用崩溃次数超过 `maxRestarts`，则终止整个守护进程”。请仅将其保留给**唯一一个**缺席即导致其余所有服务失效的应用：

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

如果将所有应用都标记为关键应用，任何一个小 Bug 都会拖垮整个守护进程——连带把运行正常的其他应用一并拉下线。

## 工作进程：`critical: false` 与健康检查调优 {#workers-critical-false--health-check-tuning}

工作子进程（`captcha-generator`、`notification-worker`、`deposit-worker`）对健康检查有着不同的需求：

| 工作进程类型 | `critical` | `health.enabled` | 原因 |
| ----------- | :--------: | :--------------: | ------ |
| 突发 / 即发即弃型 | `false` | `false` | 没有可供探测的外部服务面；依靠监管器重启即可 |
| 稳态消费者（队列工作进程） | `false` | `true` (60 s) | 捕获静默卡死；失败时自动重启 |
| 关键流水线（充值、结算） | `false` | `true` (30 s) | 更高频的探针；更快速的故障恢复 |

每个工作进程的健康探针均在工作进程内部运行——对于缺乏可靠健康信号的工作进程，请设置 `health.enabled: false` 以节省探针开销。

## 监控与监管基线 {#monitoring--supervision-baseline}

同一套监管配置块适用于约 90% 的部署场景：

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

可在此基础上按需微调：
- **`maxRestarts: 5 / 60s`** 适合大多数场景。噪声较多的工作负载可适当调高，容易崩溃的开发环境可适当调低。
- **`backoff.max: 30_000`** 将重启延迟上限设为 30 秒——超过该时间后继续拉长等待已无益处（说明底层问题并非瞬态故障）。
- **`healthCheck.interval: 15_000`** ——每 15 秒检查一次。如需更快的故障转移可调低该值；其主要成本为 RPC 开销。
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 每个应用保留 500 MB 日志。请根据磁盘预算进行调整。

## 无意外的开发模式 {#dev-mode-without-surprises}

要在本地开发期间启用详细日志记录，请在 `omnitron.config.ts` 中设置 `stacks.dev.settings.logLevel`（或在应用的 `defineSystem` 中设置 `observability: { logging: { level: 'debug' } }`——`IAppDefinition` 或 `IEcosystemAppEntry` 上不存在 `dev: { logLevel, sourceMaps }` 块）：

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

在应用层级配置后，`omnitron up` 会自动识别（默认会对开发栈启用文件监听；传入 `--no-watch` 可禁用）。此外，还可以在生态层级为每个应用配置 `watch: { directory: './apps/X' }` 以启用 HMR。

不要监听 `node_modules`、`dist` 或任何测试输出目录——文件监听器的默认忽略规则已涵盖常见目录，如有需要可扩展 `watch.ignore`。

## 规模化运行时的表现 {#what-this-looks-like-at-scale}

五个应用 + 一个网关 + Postgres + Redis + S3 兼容存储 + 一个自定义区块链守护进程 = 单节点上大约 12 个受管进程。守护进程的内存占用维持在约 50 MB 以下；每个应用根据加载的内容各自占用约 50–150 MB。运维内存预算如下：

| 内存预算 | 运行内容 |
| ------------- | --------- |
| 1 GB | 守护进程 + 3-4 个轻量应用（开发虚拟机） |
| 4 GB | 守护进程 + 5 个应用 + Postgres + Redis（单节点开发机） |
| 8 GB | 以上全部 + S3 兼容存储 + 区块链守护进程 |
| 16 GB+ | 准生产级单节点测试环境 |

CPU：每个应用在空闲时占用接近于零；峰值随负载波动。在高流量下，最大的 CPU 消耗者通常是网关（Lua + nginx）。

## 何时不适合采用这种扇出形态 {#when-this-fan-out-shape-is-wrong}

- **单租户，单一职责。** 不要为了拆分而拆分；一个包含多个 `IProcessEntry` 进程的应用通常更简洁。
- **没有共享的身份域。** 如果各服务之间的鉴权域确实不同，请彻底隔离（独立的守护进程 / 数据库 / Redis 实例）。
- **严格的隔离要求。** 如果合规要求规定“租户 A 的数据绝对不能与租户 B 的数据放在一起”，按租户独立部署可能比共享部署更合适。
- **需要低于 100ms 的冷部署速度。** 多应用启动耗时更长，单一二进制文件可能更有优势。

## 另请参阅 {#see-also}

- [配置](./configuration.md) — 上文使用的所有字段说明
- [基础设施](./infrastructure.md) — 深入解析 `OmnitronAppConfig` 与 `IServiceRequirement`
- [集群与舰队](./cluster.md) — 当单节点不再满足需求时
- [可观测性](./observability.md) — 监管基线
- [架构](./architecture.md) — 各组件的定位
