---
sidebar_position: 12
id: "tr/omnitron/best-practices"
slug: "/tr/docs/omnitron/best-practices"
title: "Üretim ortamı için en iyi uygulamalar"
description: "Gerçek çoklu uygulama Omnitron dağıtımlarında kanıtlanmış desenler."
locale: "tr"
canonicalId: "omnitron/best-practices"
canonicalSha256: "e6aa213145d8a31e"
---

# Üretim ortamı için en iyi uygulamalar {#production-best-practices}

Çalışan çoklu uygulama tabanlı bir Omnitron ekosistemi, bir "merhaba dünya" `defineSystem` örneğinden oldukça farklı görünür. Bu sayfa; birden fazla uygulamayı birlikte çalıştırdığınızda ortaya çıkan desenleri — paylaşılan kimlik doğrulama, sıralı başlatma, özel altyapı, kontrollü kapatma sıralaması, ağ geçidi entegrasyonu ve uygulamanın yalnızca "başlaması" ile "ayakta kalması" arasındaki farkı yaratan diğer pratik mimari kararları — bir araya getirir.

Her örnekte genel yer tutucu adlar (`auth`, `ledger`, `media`, `realtime`, `analytics`) kullanılmıştır. Bunları kendi alanınıza uygun adlarla değiştirin.

## Beş uygulamalı dağıtım mimarisi (fan-out) {#the-five-app-fan-out}

Yaygın bir üretim yapısı şöyledir: **bir uygulama kimlik yönetiminden sorumludur**; **N adet uzman uygulama ise kimlik doğrulamayı paylaşılan bir JWT aracılığıyla ona devreder**. Her uzman uygulama kendi veri düzlemine (veritabanı, kuyruk, blokzincir daemon'ı, nesne deposu, WebSocket'ler) sahiptir ancak merkezi `auth` servisine güvenir.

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

Bu yapının özellikleri:

- **Tek imza anahtarı**, tek JWT formatı — `auth` üretir; diğer tüm uygulamalar doğrular.
- **Oturum iptali anlıktır** çünkü her arka uç (backend) her çağrıda Redis oturum kayıt defterini kontrol eder.
- **Her uzman uygulama bağımsız olarak ölçeklenir** — yükleme trafiği arttığında yalnızca `media` daha fazla CPU'ya ihtiyaç duyar.
- **`auth` uygulaması `critical: true` olarak işaretlenir**; diğerleri genellikle kritik değildir.

Bu yapı için minimal bir `omnitron.config.ts` dosyası:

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

## Uygulamalar arasında paylaşılan kimlik doğrulama {#shared-authentication-across-apps}

Her bootstrap içinde token, oturum ve rol doğrulamasını yeniden yazmak yerine [shared-session ön ayarını](../titan/modules/shared-session.md) kullanın. Paylaşılan bir çalışma alanı adaptörü, uygulamanın yayıncısını (issuer), rol hiyerarşisini ve kanonik oturum otoritesini bağlar. Otorite, hesap şemasının sahibidir ve güncel yetkileri tek bir tutarlı veritabanı anlık görüntüsü (snapshot) üzerinden okur. Diğer arka uçlar, Netron üzerinden `sessions.resolve` ile sınırlandırılmış bir servis kimlik bilgisi kullanarak otoriteyi çağırır.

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

Otorite istemcisi için zaman aşımlarını (deadlines) ve yaşam döngüsü temizliğini yapılandırın. Tüketicilerden önce otorite uç noktasını dağıtın ve yüksek erişilebilirlik için yedekli sahipler (redundant owners) sağlayın. Başarısız bir otorite sorgusu korumalı trafiği 503 ile reddeder; önbelleğe alınmış yetkiler bir kesintiyi asla yetki atlatmaya (permission bypass) dönüştürmemelidir. İmza önbellekleri, canlı oturum kontrollerinden bağımsız kalır.

### Token bağlama (`cnf.fp`) {#token-binding-cnffp}

`cnfHmacSecret` ile bir erişim token'ı, etkin yenileme token'ı (refresh-token) kimliğine bağlanabilir. Kanonik adaptör, bu kimliği oturumla aynı anlık görüntüden döndürür. Kimlik kaybolduğunda veya değiştiğinde önceki onay reddedilir. Kayıt defteri (registry) uyumluluk modu, yenileme token'ı kimliği olmayan eski kayıtlar için bu garantiyi sağlayamaz ve ön ayar kayıt defteri girdilerini hiçbir zaman kendisi yeniden yazmaz.

## `dependsOn` ile sıralı başlatma {#ordered-startup-with-dependson}

Başlamadan önce `auth` uygulamasının hazır olmasını bekleyen uzman uygulamalar:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Orkestratör, bir uygulamayı başlatmadan önce `dependsOn[]` listesindeki tüm uygulamaların sağlıklı (healthy) durum bildirmesini bekler. Kapatma sırasında bu sıra otomatik olarak tersine çevrilir.

## Uygulama bazında `startupTimeout` ayarı {#tuning-startuptimeout-per-app}

Bootstrap modundaki alt süreçler varsayılan olarak 60 sn (`60_000` ms) başlatma zaman aşımına sahiptir (klasik `script` uygulamaları varsayılan olarak 30 sn / `30_000` ms kullanır). Ağır kaynakları başlatan uygulamalar daha fazla süreye ihtiyaç duyar:

| Uygulama profili | Tipik `startupTimeout` |
| ----------- | ----------------------- |
| Düz HTTP servisi | 60 000 (bootstrap varsayılanı; klasik 30 000) |
| Görüntü işleyici ısınması + S3 bağlantısı | 90 000 |
| Blokzincir cüzdan RPC bağlantı kontrolü + önyükleme | 120 000 |
| Donanım kripto sağlayıcısı ısınması | 300 000 |

Bunu uygulama başına `IEcosystemAppEntry.startupTimeout` içinde ayarlayın. Bir uygulama hazır bildirmeden zaman aşımına uğrarsa gözetmen (supervisor) bunu başarısız bir başlatma olarak sayar ve yeniden başlatma politikasını uygular.

## Uygulama içi worker süreçleri {#worker-processes-within-an-app}

`defineSystem`, worker'ları aynı uygulama içinde ayrı süreçler olarak dağıtmanıza olanak tanır:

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

Desen:
- **http** süreci herkese açık API'yi sunar; CPU ağırlıklı işlerle olay döngüsünü (event loop) asla bloklamaz.
- **image-transform** süreci `ImageTransformWorker`'ı `@Service` üzerinden sunar; `http` bunu `topology.access` aracılığıyla tüketir.
- **thumbnail-generator** ateşle-ve-unut (fire-and-forget) bir worker olarak çalışır — düşük kritiklikte, sağlık yoklaması (health probe) ek yükü olmadan.

Sonuç: CPU ağırlıklı işler istek olay döngüsünün dışında yürütülür; worker havuzunun yeniden başlatılması HTTP katmanını düşürmez.

## Kapatma önceliği {#shutdown-priority}

Daemon uygulamaları kapatırken (`stopAll()`), kapatma sırası yalnızca ters `dependsOn` grafiği (`resolveShutdownOrder`) tarafından belirlenir — başka bir uygulamaya *bağımlı olan* uygulama **ilk** durdurulur. (`IAppDefinition.shutdown.priority`, `defineSystem()` tarafından kabul edilir ve varsayılan değer alır, ancak `stopAll()` tarafından okunmaz.) Kapatma sırasını kontrol etmek için `omnitron.config.ts` içinde `dependsOn` bildirin ve uygulama bazında kontrollü bağlantı boşaltma için `defineSystem` üzerinde `shutdown.timeout` / `shutdown.drainConnections` ayarlarını koruyun:

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Pratik kural: başka bir uygulamaya *bağımlı olan* uygulama, bunu `dependsOn` içinde bildirir; böylece bağımlılığından **sonra** başlar ve ondan **önce** durur.

## `networkMode` varyantları ile özel altyapı {#custom-infrastructure-with-networkmode-variants}

Bir uygulama ön ayarların kapsamadığı bir servise (arama motoru, blokzincir daemon'ı, özel kuyruk aracısı) ihtiyaç duyduğunda, bunu uygulamanın `config/default.json` dosyasında `omnitron.infrastructure` altında bildirin:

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

Bunun sağladıkları:
- Geliştirme / test yığınları Docker konteynerini otomatik olarak alır.
- Üretim yığınları, `bareMetal` bloğu + yığın bazlı geçersiz kılma (override) aracılığıyla fiziksel sunucu (bare-metal) servisine yönlendirilir.
- Uygulama başlangıçta birebir `SEARCH_URL=http://localhost:9200` ve `SEARCH_API_KEY=<decrypted>` değerlerini alır.
- Bir yığın bunu bildirdiğinde `networkMode: 'cluster'`, Docker yapılandırmasını buna göre değiştirir.

## Redis: tek istemci, çoklu mantıksal veritabanı {#redis-one-client-many-logical-databases}

Birden fazla Redis konteyneri çalıştırmaktan kaçının. Her sorumluluk alanı için adlandırılmış istemcilere sahip tek bir örnek kullanın:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Uygulama yapılandırmasında istemci başına veritabanlarını ayarlayın:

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

`sessions`, dağıtım (fan-out) mimarisindeki tüm arka uçlar arasında kasıtlı olarak paylaşılır — her uygulama oturumları doğrulamak için DB 0'dan okuma yapar.

→ Önerilen DB bölünmesi ayrıca [titan-redis module-map](../titan/modules/module-map.mdx#where-redis-sits) sayfasında da belgelenmiştir.

## Uygulama bazında HTTP aktarım katmanı ayarı {#per-app-http-transport-tuning}

Kullanım senaryosuna göre süreç başına HTTP aktarım katmanı ayarları:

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

Headers-timeout > keep-alive-timeout > request-timeout yaygın sıralamadır; tümünü açıkça ayarlamak, Node varsayılanlarına güvenmekten daha güvenilirdir.

## RPC yanında özel HTTP rotaları {#custom-http-routes-alongside-rpc}

RPC olmayan uç noktaları (nesne sunumu, dosya akışı, görüntü dönüştürme, webhook'lar) RPC yüzeyiyle aynı yerde konumlandırın:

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

**Güvenlik tuzağı**: özel rotanız RPC yüzeyinin uyguladığı bir kontrolü atlarsa iki farklı erişim katmanınız oluşur. Yukarıdaki rota, RPC yolunun kullandığı aynı `assertAccess('read')` kapısını çağırmalıdır. Sırf RPC katmanı "genellikle hallediyor" diye özel rotalarda kimlik doğrulamayı atlamayın.

## Çalışma zamanında dinamik yenilenebilir ayarlar {#hot-reloadable-runtime-settings}

Yeniden başlatma olmadan değişmesi gereken ayarlar için (komisyon oranı, özellik bayrakları, iş kuralları), bunları veritabanında saklayın ve açılışta yükleyin:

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

Ayrı bir yönetici RPC metodu çalışma zamanında güncelleme yapmak için `setAndReload(key, value)` çağrısı yapar; süreç içi aboneler `titan-events` aracılığıyla bilgilendirilir.

Bu desen bağlantı dizeleri için değil, **iş mantığı ayarları** içindir — bağlantı dizeleri hâlâ statik yapılandırmaya aittir.

## Ağır servislerin önceden yüklenmesi (eager-loading) {#eager-loading-heavy-services}

Bazı servislerin (blokzincir RPC istemcileri, şifreleme sağlayıcıları, makine öğrenimi model yükleyicileri) başlatılması saniyeler sürer. Tembel çözümleme (lazy resolution), başlangıçtan sonraki ilk isteğin bu servisleri beklerken takılmasına neden olur. Bunları `afterCreate` içinde önceden yükleyin:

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

Bu yapılmazsa, gözetmen uygulamayı "hazır" (ready) olarak bildirir ancak ilk kullanıcı isteği kritik bir yolda yine de soğuk başlatma (cold-start) maliyetini öder.

## Redis'te bakım modu bayrağı ile ters vekil sunucu (reverse-proxy) {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Her uygulamanın önünde duran ve yeniden başlatma olmadan bakım moduna alınabilen bir ağ geçidi:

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

`maintenance_check.lua` Redis'ten bir bayrak okur ve ayarlıysa `maintenance.html` dosyasını sunar. Operatörler tek bir Redis komutuyla bayrağı değiştirir — daemon yeniden başlatma yok, DNS değişikliği yok, yük dengeleyici (LB) yeniden yapılandırması yok.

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

OpenResty ağ geçidini `infrastructure.services` altında bir ön ayar olarak yapılandırın:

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

## Operatör konsolu için Tor gizli servisi {#tor-hidden-service-for-operator-console}

Hassas operatör yüzeylerini (web uygulaması, yönetici portalı) bir `.onion` adresi üzerinden sunun — yönetilecek DNS, SNI veya herkese açık TLS sonlandırması yok:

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

`.onion` adresleri kalıcı bir birimdeki (persistent volume) anahtarlardan türetilir. Bunları önyükleme sonrasında `omnitron tor` ile yazdırın.

Bu, dağıtık ekipler için bir kontrol düzlemi kolaylığıdır — düzgün bir RBAC'nin yerine geçmez. Derinlemesine savunma (defense in depth) yaklaşımıdır.

## RLS bağlam yayılımı {#rls-context-propagation}

Dağıtım mimarisindeki her uygulama aynı kimlik doğrulama sarmalayıcısına (wrapper) sahiptir:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Sarmalayıcı, her çağrıdan önce Netron `authContext` nesnesini bir kysera RLS kapsamına eşler; veritabanındaki satır düzeyi güvenlik (row-level) politikaları doğru `app.user_id` / `app.is_system` / `app.tenant_id` oturum değişkenlerini görür.

`auth` uygulamasının kendisi bile bu sarmalayıcıyı kullanır — `user_sessions` / `refresh_tokens` tablolarına yönelik kendi sorguları da RLS'den aynı ölçüde yararlanır.

## Ortam değişkeni geçersiz kılmalı uygulama bazlı yapılandırma {#per-app-config-with-env-override}

İki kaynaklı desen neredeyse her uygulama için işe yarar:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

`config/default.json` içinde: varsayılanlar, iş kuralları, bildirimsel altyapı tanımları. Ortam değişkenleri (env vars) bunları geçersiz kılar — gizli anahtarlar, ortama özgü anahtarlar (toggles) ve depoya işlenen (committed) dosyalarda görünmemesi gereken tüm değerler için kullanılır.

Ön ek önemlidir: media için `MEDIA_`, ledger için `LEDGER_` vb. Uygulamalar arası ortam değişkeni çakışmalarını önler.

## Yeniden başlatma politikaları — `critical` konusunda tutumlu olun {#restart-policies--be-sparing-with-critical}

`critical: true` şu anlama gelir: "bu bileşen `maxRestarts` sınırını aşarak çökerse, uygulamayı `crashed` olarak işaretle, gözetmenini üst seviyeye bildir (`one_for_all` / `rest_for_one` altında kardeş alt süreçleri sonlandırarak) ve `app:escalated` olayını yayınla" — bu, Omnitron daemon'ını veya ilgisiz uygulamaları **sonlandırmaz**. Bunu yalnızca yokluğu yığınını geçersiz kılan çekirdek uygulama veya süreç için saklayın:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Her şeyi kritik olarak işaretlerseniz, yalnızca önemsiz bir worker başarısız olsa bile tükenen herhangi bir yeniden başlatma döngüsü tüm uygulamayı üst seviyeye bildirir (ve aynı gözetmendeki kardeş alt süreçleri kapatır).

## Worker'lar: `critical: false` + sağlık kontrolü ayarı {#workers-critical-false--health-check-tuning}

Worker alt süreçlerinin (`captcha-generator`, `notification-worker`, `deposit-worker`) farklı sağlık kontrolü ihtiyaçları vardır:

| Worker türü | `critical` | `health.enabled` | Neden |
| ----------- | :--------: | :--------------: | ------ |
| Ani yük / ateşle-ve-unut (fire-and-forget) | `false` | `false` | Yoklanacak dış yüzey yok; gözetmen yeniden başlatması yeterli |
| Sürekli tüketici (kuyruk worker'ı) | `false` | `true` (60 sn) | Sessiz tıkanmaları yakala; hatada yeniden başlat |
| Kritik veri hattı (yatırmalar, mutabakatlar) | `false` | `true` (30 sn) | Daha sıkı yoklamalar; daha hızlı kurtarma |

Worker başına sağlık yoklamaları worker sürecinin içinde çalışır — yoklama ek yükünden tasarruf etmek için güvenilir bir sağlık sinyali olmayan worker'larda `health.enabled: false` ayarlayın.

## İzleme + gözetim temel yapılandırması {#monitoring--supervision-baseline}

Aynı gözetim (supervision) bloğu dağıtımların yaklaşık %90'ına uyar:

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

Buradan ince ayar yapın:
- **`maxRestarts: 5 / 60s`** çoğu senaryo için uygundur. Daha gürültülü iş yükleri için yükseltin, çökmeye yatkın geliştirme ortamı için düşürün.
- **`backoff.max: 30_000`** yeniden başlatma gecikmesini 30 sn ile sınırlar — bundan sonra daha uzun beklemeler yardımcı olmayı durdurur (altta yatan sorun geçici değildir).
- **`healthCheck.interval: 15_000`** — her 15 sn'de bir. Daha hızlı yük devretme (failover) gerekiyorsa düşürün; maliyeti çoğunlukla RPC ek yüküdür.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = uygulama başına 500 MB günlük saklama alanı. Disk bütçesine göre ayarlayın.

## Sürprizlerle karşılaşmadan geliştirme modu {#dev-mode-without-surprises}

Yerel geliştirme sırasında ayrıntılı günlük kaydı için `omnitron.config.ts`
dosyasında `stacks.dev.settings.logLevel` değerini ayarlayın (veya bir uygulamanın
`defineSystem` tanımı içinde `observability: { logging: { level: 'debug' } }`
kullanın — `IAppDefinition` veya `IEcosystemAppEntry` üzerinde
`dev: { logLevel, sourceMaps }` bloğu bulunmaz):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

uygulama düzeyinde — `omnitron up` tarafından algılanır (varsayılan olarak
geliştirme yığınlarında dosya izleme aktiftir; devre dışı bırakmak için `--no-watch`
parametresini verin). Ayrıca HMR için ekosistem düzeyinde her uygulama adına
`watch: { directory: './apps/X' }` ekleyin.

`node_modules`, `dist` veya herhangi bir test çıktısı dizinini izlemeyin
— dosya izleyicinin varsayılan yoksayma kuralları yaygın olanları kapsar,
ancak gerekirse `watch.ignore` listesini genişletin.

## Ölçeklendiğinde nasıl görünür {#what-this-looks-like-at-scale}

Beş uygulama + bir ağ geçidi (gateway) + Postgres + Redis + S3 uyumlu
depolama + bir özel blokzincir daemon'ı = tek bir düğümde kabaca 12 adet
denetlenen süreç. Daemon'ın bellek ayak izi ~50 MB altında kalır; her uygulama
yüklediklerine bağlı olarak kendi ~50–150 MB yükünü getirir. Operatör belleği:

| Bellek bütçesi | Çalışan bileşenler |
| ------------- | --------- |
| 1 GB | Daemon + 3-4 hafif uygulama (geliştirme VM'i) |
| 4 GB | Daemon + 5 uygulama + Postgres + Redis (tek düğümlü geliştirme makinesi) |
| 8 GB | Yukarıdakilerin tümü + S3 uyumlu + blokzincir daemon'ları |
| 16 GB+ | Üretim benzeri tek düğümlü test ortamı |

CPU: her uygulama boşta sıfıra yakın tüketir; ani artışlar yükü takip eder.
Yoğun trafik altında en büyük CPU tüketicisi genellikle ağ geçididir (Lua + nginx).

## Bu fan-out yapısı ne zaman yanlıştır {#when-this-fan-out-shape-is-wrong}

- **Tek kiracı (single tenant), tek sorumluluk.** Sırf bölmüş olmak için
  bölmeyin; birden fazla `IProcessEntry` sürecine sahip tek bir uygulama
  genellikle daha temizdir.
- **Paylaşılan kimlik alanı yok.** Kimlik doğrulama alanı servisler arasında
  gerçekten farklıysa tamamen ayırın (ayrı daemon'lar / veritabanları / Redis
  örnekleri).
- **Sıkı izolasyon gereksinimi.** "A kiracısının verisi B kiracısının verisiyle
  asla yan yana duramaz" şeklinde bir uyumluluk gereksinimi varsa, kiracı
  başına dağıtımlar tek bir paylaşılan dağıtımdan daha iyi olabilir.
- **< 100ms soğuk dağıtıma (cold deploy) ihtiyacınız var.** Çoklu uygulama
  başlatmaları daha uzun sürer. Tek ikili (single binary) burada avantajlı
  olabilir.

## Ayrıca bkz. {#see-also}

- [Yapılandırma](./configuration.md) — yukarıda kullanılan her alan
- [Altyapı](./infrastructure.md) — `OmnitronAppConfig` ve `IServiceRequirement` derinlemesine incelemesi
- [Küme + Filo](./cluster.md) — tek bir düğüm yetmediğinde
- [Gözlemlenebilirlik](./observability.md) — denetim temel hattı
- [Mimari](./architecture.md) — her parçanın nerede konumlandığı
