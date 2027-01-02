---
sidebar_position: 12
id: "zh/omnitron/best-practices"
slug: "/zh/docs/omnitron/best-practices"
title: "生产最佳实践"
description: "经过真实多应用 Omnitron 部署实践验证的模式。"
locale: "zh"
canonicalId: "omnitron/best-practices"
canonicalSha256: "e6aa213145d8a31e"
---

# 生产最佳实践 {#production-best-practices}

一个运转良好的多应用 Omnitron 生态系统，与“hello-world”式的 `defineSystem` 截然不同。本页汇总了同时运行多个应用时自然涌现的工程模式——共享认证、有序启动、自定义基础设施、优雅停机顺序、网关集成，以及决定系统是“勉强能跑”还是“长期稳定运行”的若干关键工程决策。

所有示例均使用通用占位符名称（`auth`、`ledger`、`media`、`realtime`、`analytics`），请将其替换为贴合你业务域的名称。

## 五应用扇出架构 {#the-five-app-fan-out}

一种常见的生产拓扑：**一个应用负责身份认证**；**N 个专业应用通过共享 JWT 将认证委托回该中心应用**。每个专业应用拥有独立的数据平面（数据库、队列、区块链守护进程、对象存储、WebSocket），但统一信任中心认证服务。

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

该架构具备以下特性：

- **单一签名密钥**，统一 JWT 格式——由认证应用签发，其余应用负责验证。
- **会话即时吊销**，因为每个后端在每次调用时都会检查 Redis 会话注册表。
- **各专业应用独立扩缩容**——例如上传流量激增时，只需为 `media` 分配更多 CPU。
- **认证应用设为 `critical: true`**；其他应用通常不必如此。

该架构对应的最小化 `omnitron.config.ts` 示例：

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

请使用 [shared-session 预设](../titan/modules/shared-session.md)，不要在每个启动引导代码中重复实现令牌、会话与角色校验逻辑。共享工作区适配器会将应用的签发方（issuer）、角色层级以及规范会话权威（canonical session authority）串联起来。权威服务持有账户 Schema，并在单个一致性数据库快照中读取当前授权；其他后端则使用仅限 `sessions.resolve` 权限的服务凭据，通过 Netron 调用该服务。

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

请为权威服务客户端配置超时截止时间与生命周期清理逻辑，在消费方之前部署其端点，并提供冗余实例以保障高可用。权威查询失败时，必须以 503 拒绝受保护流量；缓存的授权绝不能在服务中断时演变为权限绕过。签名缓存与实时会话检查始终保持相互独立。

### 令牌绑定（`cnf.fp`） {#token-binding-cnffp}

启用 `cnfHmacSecret` 后，访问令牌可绑定到当前活跃的刷新令牌 ID。规范适配器会从与会话相同的快照中返回该 ID；当该 ID 消失或发生变更时，先前的确认凭据将被拒绝。注册表兼容模式无法为缺少刷新令牌 ID 的遗留条目提供此保证，且该预设自身绝不会重写注册表条目。

## 使用 `dependsOn` 实现有序启动 {#ordered-startup-with-dependson}

需要认证应用预热完成后再启动的专业应用配置示例：

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

编排器会等待应用 `dependsOn[]` 中的所有依赖都报告健康后再启动该应用；停机时则会自动按相反顺序执行。

## 按应用调优 `startupTimeout` {#tuning-startuptimeout-per-app}

Bootstrap 模式的子进程默认启动超时为 60 秒（`60_000` 毫秒；传统 `script` 应用默认为 30 秒 / `30_000` 毫秒）。需要初始化重型资源的应用应调高此值：

| 应用画像 | 典型 `startupTimeout` |
| ----------- | ----------------------- |
| 普通 HTTP 服务 | 60 000（bootstrap 默认值；传统模式为 30 000） |
| 图像处理器预热 + S3 连接 | 90 000 |
| 区块链钱包 RPC 连接检查 + 启动引导 | 120 000 |
| 硬件加密提供程序预热 | 300 000 |

在 `IEcosystemAppEntry.startupTimeout` 中按应用设置。若应用超过超时时间仍未报告就绪，监管器会将其计为一次启动失败，并应用重启策略。

## 应用内的工作进程 {#worker-processes-within-an-app}

`defineSystem` 支持在同一应用内部将工作进程（worker）扇出为独立进程：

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

该模式的结构如下：
- **http** 进程对外暴露公共 API；绝不让 CPU 密集型任务阻塞事件循环。
- **image-transform** 进程通过 `@Service` 暴露 `ImageTransformWorker`；`http` 通过 `topology.access` 消费该服务。
- **thumbnail-generator** 作为即发即忘（fire-and-forget）型工作进程运行——低关键性，无需健康探测开销。

最终效果：CPU 密集型工作脱离请求事件循环运行；工作进程池重启也不会导致 HTTP 接口中断。

## 停机优先级 {#shutdown-priority}

当守护进程关闭应用（`stopAll()`）时，停机顺序完全由反向 `dependsOn` 依赖图（`resolveShutdownOrder`）决定——*依赖于*另一个应用的应用会**优先**停止。（`IAppDefinition.shutdown.priority` 会被 `defineSystem()` 接受并赋予默认值，但 `stopAll()` 并不会读取它。）请通过在 `omnitron.config.ts` 中声明 `dependsOn` 来控制排空顺序，同时在 `defineSystem` 上保留 `shutdown.timeout` / `shutdown.drainConnections` 以配置单应用的优雅排空行为：

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

经验法则：凡是*依赖于*另一个应用的应用，都在 `dependsOn` 中声明该依赖，从而确保它在依赖项**之后**启动、在依赖项**之前**停止。

## 使用 `networkMode` 变体配置自定义基础设施 {#custom-infrastructure-with-networkmode-variants}

当应用需要预设尚未覆盖的服务（例如搜索引擎、区块链守护进程、自定义队列代理）时，可在应用的 `config/default.json` 的 `omnitron.infrastructure` 下进行声明：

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

这样配置可带来以下效果：
- 开发 / 测试栈会自动拉起对应的 Docker 容器。
- 生产栈通过 `bareMetal` 配置块与单栈覆写指向裸金属服务。
- 应用启动时会直接接收到字面环境变量 `SEARCH_URL=http://localhost:9200` 和 `SEARCH_API_KEY=<decrypted>`。
- 当栈声明了 `networkMode: 'cluster'` 时，会自动切换为对应的 Docker 配置。

## Redis：单实例客户端与多逻辑数据库 {#redis-one-client-many-logical-databases}

避免运行多个 Redis 容器。推荐使用单个实例，并按职责划分命名客户端：

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

在应用配置中为每个客户端分配对应的数据库编号：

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

在扇出架构中，`sessions` 被有意设计为由所有后端共享——每个应用都从 DB 0 读取数据以验证会话。

→ 推荐的数据库划分方案另请参阅 [titan-redis 模块映射](../titan/modules/module-map.mdx#where-redis-sits)。

## 按应用调优 HTTP 传输参数 {#per-app-http-transport-tuning}

根据业务场景为每个进程调优 HTTP 传输参数：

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

headers-timeout > keep-alive-timeout > request-timeout 是常见的时间顺序；显式配置所有这些参数比依赖 Node 默认值更加可靠。

## 与 RPC 并存的自定义 HTTP 路由 {#custom-http-routes-alongside-rpc}

将非 RPC 端点（对象分发、文件流式传输、图像转换、Webhook）与 RPC 接口共置部署：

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

**安全陷阱**：如果自定义路由绕过了 RPC 接口所强制执行的校验，系统就会出现两套访问控制层级。上述路由必须调用与 RPC 路径相同的 `assertAccess('read')` 门控检查，切勿因为“RPC 层通常会处理认证”而在自定义路由中跳过鉴权。

## 支持热重载的运行时设置 {#hot-reloadable-runtime-settings}

对于需要在不重启的情况下动态变更的设置（佣金比例、特性开关、业务规则），请将其存储在数据库中并在启动时加载：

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

通过单独的管理 RPC 方法调用 `setAndReload(key, value)` 即可在运行时更新；进程内的订阅方会通过 `titan-events` 收到变更通知。

此模式仅适用于**业务逻辑设置**，不适用于连接字符串——连接字符串仍应放在静态配置中。

## 预加载重型服务 {#eager-loading-heavy-services}

部分服务（区块链 RPC 客户端、加密提供程序、机器学习模型加载器）需要数秒才能完成初始化。若采用懒加载解析，启动后的首个请求就会挂起等待其初始化完成。请在 `afterCreate` 中预加载这些服务：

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

如果不这样做，尽管监管器会报告应用已“就绪”，但首个用户请求仍不得不在关键路径上承担冷启动开销。

## 基于 Redis 维护模式标志的反向代理 {#reverse-proxy-with-maintenance-mode-flag-in-redis}

在每个应用前端部署网关，使其无需重启即可切换至维护模式：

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

`maintenance_check.lua` 会从 Redis 读取标志位，若已设置则返回 `maintenance.html`。运维人员只需一条 Redis 命令即可切换该标志——无需重启守护进程、无需修改 DNS、也无需重新配置负载均衡器。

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

在 `infrastructure.services` 下以预设形式配置 OpenResty 网关：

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

对于敏感的运维界面（Web 应用、管理门户），可通过 `.onion` 地址暴露访问——无需管理 DNS、SNI 或公网 TLS 终结：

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

`.onion` 地址由持久化卷中的密钥派生而来。bootstrap 完成后，可执行 `omnitron tor` 查看这些地址。

这是面向分布式团队的控制平面便利措施，不能替代完善的 RBAC。请坚持纵深防御。

## RLS 上下文传播 {#rls-context-propagation}

扇出架构中的每个应用都使用同一套认证包装器：

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

该包装器会在每次调用前将 Netron 的 `authContext` 映射为 kysera RLS 作用域；数据库中的行级安全策略即可读取到正确的 `app.user_id` / `app.is_system` / `app.tenant_id` 会话变量。

即便是认证应用自身也使用这一包装器——它对 `user_sessions` / `refresh_tokens` 的查询同样受益于 RLS 保护。

## 带环境变量覆写的单应用配置 {#per-app-config-with-env-override}

双源配置模式几乎适用于所有应用：

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

`config/default.json` 中存放默认值、业务规则以及声明式基础设施定义；环境变量用于覆写——主要承载密钥、按环境区分的开关，以及任何不应出现在已提交文件中的值。

前缀设计至关重要：`media` 使用 `MEDIA_`，`ledger` 使用 `LEDGER_`，以此避免跨应用的环境变量冲突。

## 重启策略——慎用 `critical` {#restart-policies--be-sparing-with-critical}

`critical: true` 的含义是：“如果该进程崩溃次数超过 `maxRestarts`，则将应用标记为 `crashed`，向其监管器上报升级（在 `one_for_all` / `rest_for_one` 策略下终止同级子进程），并发出 `app:escalated` 事件”——它并**不会**终止 Omnitron 守护进程或其他无关应用。请仅将其保留给一旦缺失就会导致所属技术栈失效的核心应用或核心进程：

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

如果你把所有进程都标记为关键进程，哪怕只是一个非核心工作进程耗尽了重启次数，也会触发整个应用的状态升级（并连带拆毁同一监管器下的所有同级子进程）。

## 工作进程：`critical: false` 与健康检查调优 {#workers-critical-false--health-check-tuning}

工作子进程（`captcha-generator`、`notification-worker`、`deposit-worker`）对健康检查有着不同的需求：

| 工作进程类型 | `critical` | `health.enabled` | 原因 |
| ----------- | :--------: | :--------------: | ------ |
| 突发 / 即发即忘型 | `false` | `false` | 无外部接口可探测；依赖监管器重启即可 |
| 稳态消费者（队列工作进程） | `false` | `true` (60 s) | 捕获静默卡死；失败时自动重启 |
| 关键流水线（充值、结算） | `false` | `true` (30 s) | 更紧密的探测间隔；更快的故障恢复 |

每个工作进程的健康探测都在进程内部运行——对于缺乏可靠健康信号的工作进程，请设置 `health.enabled: false` 以节省探测开销。

## 监控与监管基线 {#monitoring--supervision-baseline}

下面这套监管配置块适用于约 90% 的部署场景：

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

可在此基础上按需调优：
- **`maxRestarts: 5 / 60s`** 适合大多数场景。波动较大的负载可适当调高，容易崩溃的开发阶段可适当调低。
- **`backoff.max: 30_000`** 将重启延迟上限设为 30 秒——超过该时间后，继续拉长等待已无助于恢复（底层问题通常并非瞬时故障）。
- **`healthCheck.interval: 15_000`**——每 15 秒探测一次。如需更快的故障转移可调低此值，主要代价是额外的 RPC 开销。
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 每个应用保留 500 MB 日志。请根据磁盘预算进行调整。

## 避免意外的开发模式 {#dev-mode-without-surprises}

要在本地开发期间启用详细日志，请在 `omnitron.config.ts` 中设置 `stacks.dev.settings.logLevel`（或在应用的 `defineSystem` 中配置 `observability: { logging: { level: 'debug' } }`——`IAppDefinition` 或 `IEcosystemAppEntry` 上并没有 `dev: { logLevel, sourceMaps }` 配置块）：

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

以上为应用级配置——`omnitron up` 会自动读取这些设置（默认会监听开发栈的文件变更；传入 `--no-watch` 可禁用）。此外，还可在生态级为每个应用配置 `watch: { directory: './apps/X' }` 以支持 HMR。

不要监听 `node_modules`、`dist` 或任何测试输出目录——文件监听器默认已忽略常见目录，如有需要可通过 `watch.ignore` 进行扩展。

## 规模化运行时的资源表现 {#what-this-looks-like-at-scale}

五个应用 + 一个网关 + Postgres + Redis + S3 兼容存储 + 一个自定义区块链守护进程 = 单节点上大约 12 个受监管进程。守护进程自身的内存占用稳定在 ~50 MB 以下；每个应用根据加载内容的不同，各自占用约 50–150 MB。运维内存参考如下：

| 内存预算 | 可运行内容 |
| ------------- | --------- |
| 1 GB | 守护进程 + 3-4 个轻量级应用（开发虚拟机） |
| 4 GB | 守护进程 + 5 个应用 + Postgres + Redis（单节点开发机） |
| 8 GB | 以上全部 + S3 兼容存储 + 区块链守护进程 |
| 16 GB+ | 准生产环境的单节点测试平台 |

CPU：每个应用在空闲时的 CPU 占用接近于零，峰值随负载变化。在高流量场景下，最大的 CPU 消耗方通常是网关（Lua + nginx）。

## 何时不适合采用这种扇出架构 {#when-this-fan-out-shape-is-wrong}

- **单租户、单一职责。** 不要为了拆分而拆分；使用单个应用配合多个 `IProcessEntry` 进程通常更加简洁。
- **无共享身份域。** 如果各服务的鉴权域确实完全不同，应进行彻底隔离（使用独立的守护进程、数据库和 Redis 实例）。
- **严格的隔离要求。** 如果合规要求规定“租户 A 的数据绝不能与租户 B 的数据存放在一起”，那么按租户独立部署会比共享部署更合适。
- **需要小于 100ms 的冷启动部署。** 多应用启动耗时更长，此时单二进制部署可能更具优势。

## 另请参阅 {#see-also}

- [配置](./configuration.md) — 上文使用的所有字段说明
- [基础设施](./infrastructure.md) — 深入解析 `OmnitronAppConfig` 与 `IServiceRequirement`
- [集群与舰队](./cluster.md) — 当业务规模超出单节点承载能力时
- [可观测性](./observability.md) — 进程监管基线
- [架构](./architecture.md) — 各组件的定位与分布
