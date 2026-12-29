---
sidebar_position: 12
id: "id/omnitron/best-practices"
slug: "/id/docs/omnitron/best-practices"
title: "Praktik terbaik produksi"
description: "Pola yang terbukti dalam deployment multi-aplikasi Omnitron nyata."
locale: "id"
canonicalId: "omnitron/best-practices"
canonicalSha256: "980d72cb0fcf4412"
---

# Praktik terbaik produksi {#production-best-practices}

Ekosistem Omnitron multi-aplikasi yang berjalan dengan baik terlihat sangat berbeda dari `defineSystem` "hello-world". Halaman ini mengumpulkan berbagai pola yang muncul ketika Anda menjalankan beberapa aplikasi secara bersamaan — autentikasi bersama, urutan startup, infrastruktur kustom, urutan graceful shutdown, integrasi gateway, serta setengah lusin keputusan quality-of-life yang membedakan antara sekadar "bisa boot" dan "tetap berjalan stabil".

Setiap contoh menggunakan nama placeholder generik (`auth`, `ledger`, `media`, `realtime`, `analytics`). Gantilah dengan nama yang sesuai dengan domain Anda.

## Fan-out lima aplikasi {#the-five-app-fan-out}

Bentuk produksi yang umum: **satu aplikasi memegang identitas**; **N aplikasi spesialis mendelegasikan autentikasi kembali kepadanya** melalui JWT bersama. Setiap spesialis mengelola data plane-nya sendiri (database, antrean, daemon blockchain, object store, websocket), namun memercayai layanan auth pusat.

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

Sifat dari bentuk ini:

- **Satu signing key**, satu format JWT — auth menerbitkan; semua yang lain memverifikasi.
- **Pencabutan sesi berlangsung instan** karena setiap backend memeriksa registri sesi Redis pada setiap panggilan.
- **Setiap spesialis melakukan penskalaan secara independen** — hanya `media` yang memerlukan lebih banyak CPU saat trafik unggahan melonjak.
- **Aplikasi auth memiliki `critical: true`**; yang lainnya biasanya tidak.

`omnitron.config.ts` minimal untuk bentuk ini:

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

## Autentikasi bersama lintas aplikasi {#shared-authentication-across-apps}

Gunakan [preset shared-session](../titan/modules/shared-session.md) daripada mengimplementasikan validasi token, sesi, dan peran di setiap bootstrap. Adapter workspace bersama menghubungkan issuer aplikasi, hierarki peran, dan otoritas sesi kanonik. Otoritas tersebut memiliki skema akun dan membaca grant saat ini dalam satu snapshot database yang konsisten. Backend lain memanggilnya melalui Netron dengan kredensial layanan yang dibatasi hanya pada `sessions.resolve`.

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

Konfigurasikan deadline dan pembersihan siklus hidup untuk klien otoritas. Deploy endpoint-nya sebelum konsumer dan sediakan owner redundan untuk ketersediaan tinggi. Kegagalan pencarian otoritas menolak trafik terproteksi dengan status 503; grant yang di-cache tidak boleh mengubah gangguan layanan menjadi celah izin. Cache tanda tangan tetap independen dari pemeriksaan sesi langsung.

### Pengikatan token (`cnf.fp`) {#token-binding-cnffp}

Dengan `cnfHmacSecret`, access token dapat diikat ke ID refresh-token yang aktif. Adapter kanonik mengembalikan ID tersebut dari snapshot yang sama dengan sesi. Ketika ID tersebut hilang atau berubah, konfirmasi sebelumnya akan ditolak. Mode kompatibilitas registri tidak dapat memberikan jaminan ini untuk entri lama tanpa ID refresh-token, dan preset tidak pernah menulis ulang entri registri secara langsung.

## Startup berurutan dengan `dependsOn` {#ordered-startup-with-dependson}

Aplikasi spesialis yang memerlukan aplikasi auth dalam kondisi siap sebelum dimulai:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Orkestrator menunggu semua entri `dependsOn[]` milik suatu aplikasi melaporkan kondisi sehat sebelum memulainya. Shutdown membalik urutan tersebut secara otomatis.

## Menyetel `startupTimeout` per aplikasi {#tuning-startuptimeout-per-app}

Proses anak mode bootstrap memiliki default batas waktu startup 60 dtk (`60_000` md) (aplikasi `script` klasik memiliki default 30 dtk / `30_000` md). Aplikasi yang menginisialisasi sumber daya berat memerlukan waktu lebih lama:

| Profil aplikasi | `startupTimeout` umum |
| ----------- | ----------------------- |
| Layanan HTTP biasa | 60 000 (default bootstrap; 30 000 klasik) |
| Pemanasan pemroses gambar + koneksi S3 | 90 000 |
| Pemeriksaan koneksi RPC dompet blockchain + bootstrapping | 120 000 |
| Pemanasan penyedia kripto perangkat keras | 300 000 |

Atur per aplikasi di `IEcosystemAppEntry.startupTimeout`. Jika aplikasi melewati batas waktu tanpa melaporkan siap, supervisor menghitungnya sebagai kegagalan start dan menerapkan kebijakan restart.

## Proses worker di dalam aplikasi {#worker-processes-within-an-app}

`defineSystem` memungkinkan Anda membagi worker sebagai proses terpisah di dalam aplikasi yang sama:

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

Polanya:
- Proses **http** mengekspos API publik; tidak pernah memblokir event loop dengan pekerjaan yang terikat CPU (CPU-bound).
- Proses **image-transform** mengekspos `ImageTransformWorker` melalui `@Service`; http mengonsumsinya melalui `topology.access`.
- **thumbnail-generator** berjalan sebagai worker fire-and-forget — kekritisan rendah, tanpa overhead probe kesehatan.

Hasilnya: pekerjaan yang terikat CPU berjalan di luar event loop permintaan; restart pada pool worker tidak menjatuhkan permukaan HTTP.

## Prioritas shutdown {#shutdown-priority}

Saat daemon mematikan aplikasi (`stopAll()`), urutan shutdown diatur sepenuhnya oleh graf `dependsOn` terbalik (`resolveShutdownOrder`) — aplikasi yang *bergantung pada* aplikasi lain berhenti **terlebih dahulu**. (`IAppDefinition.shutdown.priority` diterima dan diberi nilai default oleh `defineSystem()`, tetapi tidak dibaca oleh `stopAll()`.) Deklarasikan `dependsOn` di `omnitron.config.ts` untuk mengontrol urutan pengurasan (drain), dan pertahankan `shutdown.timeout` / `shutdown.drainConnections` pada `defineSystem` untuk graceful draining per aplikasi:

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Heuristik: aplikasi yang *bergantung pada* aplikasi lain mendeklarasikannya di `dependsOn` sehingga ia dimulai **setelah** dan berhenti **sebelum** dependensinya.

## Infrastruktur kustom dengan varian `networkMode` {#custom-infrastructure-with-networkmode-variants}

Ketika aplikasi memerlukan layanan yang tidak dicakup oleh preset (mesin pencari, daemon blockchain, broker antrean kustom), deklarasikan di `config/default.json` aplikasi di bawah `omnitron.infrastructure`:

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

Manfaat yang diberikan:
- Stack dev / test mendapatkan kontainer Docker secara otomatis.
- Stack produksi mengarah ke layanan bare-metal melalui blok `bareMetal` + override per stack.
- Aplikasi menerima nilai literal `SEARCH_URL=http://localhost:9200` dan `SEARCH_API_KEY=<decrypted>` saat startup.
- `networkMode: 'cluster'` menukar konfigurasi Docker ketika stack mendeklarasikannya.

## Redis: satu klien, banyak database logis {#redis-one-client-many-logical-databases}

Hindari menjalankan banyak kontainer Redis. Satu instans dengan klien bernama per kebutuhan:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Konfigurasikan DB per klien di konfigurasi aplikasi:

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

`sessions` sengaja dibagikan di seluruh backend dalam arsitektur fan-out — setiap aplikasi membaca dari DB 0 untuk memvalidasi sesi.

→ Pembagian DB yang direkomendasikan juga didokumentasikan di [module-map titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

## Penyetelan transport HTTP per aplikasi {#per-app-http-transport-tuning}

Menyetel transport HTTP per proses berdasarkan kasus penggunaan:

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

Urutan yang umum adalah headers-timeout > keep-alive-timeout > request-timeout; mengaturnya secara eksplisit jauh lebih andal daripada bergantung pada default Node.

## Rute HTTP kustom di samping RPC {#custom-http-routes-alongside-rpc}

Tempatkan endpoint non-RPC (penyajian objek, streaming berkas, transformasi gambar, webhook) bersama permukaan RPC:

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

**Jebakan keamanan**: jika rute kustom Anda melewati pemeriksaan yang diberlakukan oleh permukaan RPC, Anda memiliki dua tingkat akses. Rute di atas harus memanggil gerbang `assertAccess('read')` yang sama dengan yang digunakan jalur RPC. Jangan lewati autentikasi di rute kustom hanya karena lapisan RPC "biasanya sudah menanganinya".

## Pengaturan runtime yang dapat dimuat ulang secara langsung {#hot-reloadable-runtime-settings}

Untuk pengaturan yang harus dapat berubah tanpa restart (tarif komisi, feature flag, aturan bisnis), simpanlah di database dan muat saat boot:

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

Metode RPC admin terpisah memanggil `setAndReload(key, value)` untuk memperbarui saat runtime; subscriber di dalam proses mendapat notifikasi melalui `titan-events`.

Pola ini ditujukan untuk **pengaturan logika bisnis**, bukan string koneksi — hal tersebut tetap menjadi milik konfigurasi statis.

## Eager-loading layanan berat {#eager-loading-heavy-services}

Beberapa layanan (klien RPC blockchain, penyedia enkripsi, pemuat model machine-learning) membutuhkan beberapa detik untuk inisialisasi. Resolusi malas (lazy) membuat permintaan pertama setelah startup tertahan menunggu mereka. Lakukan eager-load di `afterCreate`:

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

Tanpa ini, supervisor melaporkan aplikasi "siap", tetapi permintaan pengguna pertama tetap menanggung biaya cold-start pada jalur kritis.

## Reverse-proxy dengan flag mode pemeliharaan di Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Gateway di depan setiap aplikasi yang dapat dialihkan ke mode pemeliharaan tanpa restart:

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

`maintenance_check.lua` membaca flag dari Redis dan menyajikan `maintenance.html` jika diaktifkan. Operator mengalihkan flag tersebut dengan satu perintah Redis — tanpa restart daemon, tanpa perubahan DNS, tanpa konfigurasi ulang LB.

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

Konfigurasikan gateway OpenResty sebagai preset di bawah `infrastructure.services`:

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

## Layanan tersembunyi Tor untuk konsol operator {#tor-hidden-service-for-operator-console}

Untuk permukaan operator yang sensitif (webapp, portal admin), ekspos melalui alamat `.onion` — tanpa DNS, tanpa SNI, tanpa terminasi TLS publik yang perlu dikelola:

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

Alamat `.onion` diturunkan dari kunci di dalam volume persisten. Cetak alamat tersebut setelah bootstrap dengan `omnitron tor`.

Ini merupakan kenyamanan control-plane bagi tim terdistribusi — bukan pengganti RBAC yang layak. Pertahanan berlapis.

## Propagasi konteks RLS {#rls-context-propagation}

Setiap aplikasi dalam fan-out memiliki wrapper auth yang sama:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Wrapper tersebut memetakan `authContext` Netron ke dalam cakupan RLS kysera sebelum setiap pemanggilan; kebijakan tingkat baris di database melihat variabel sesi `app.user_id` / `app.is_system` / `app.tenant_id` yang tepat.

Bahkan aplikasi auth pun menggunakan wrapper ini — kuerinya sendiri terhadap `user_sessions` / `refresh_tokens` juga mendapat manfaat dari RLS.

## Konfigurasi per aplikasi dengan override env {#per-app-config-with-env-override}

Pola dua sumber cocok untuk hampir setiap aplikasi:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

Di `config/default.json`: nilai default, aturan bisnis, deklarasi infrastruktur deklaratif. Variabel env melakukan override — digunakan untuk rahasia (secret), toggle per lingkungan, dan nilai apa pun yang tidak boleh muncul di berkas yang di-commit.

Prefiks itu penting: `MEDIA_` untuk media, `LEDGER_` untuk ledger, dan seterusnya. Menghindari tabrakan env lintas aplikasi.

## Kebijakan restart — hematlah menggunakan `critical` {#restart-policies--be-sparing-with-critical}

`critical: true` berarti "hentikan seluruh daemon jika aplikasi ini crash melewati `maxRestarts`". Cadangkan hanya untuk **satu** aplikasi yang ketiadaannya membuat aplikasi lain tidak berguna:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Jika Anda menandai semuanya sebagai critical, satu bug saja dapat menjatuhkan seluruh daemon — termasuk aplikasi-aplikasi yang bekerja dengan baik.

## Worker: `critical: false` + penyetelan pemeriksaan kesehatan {#workers-critical-false--health-check-tuning}

Subproses worker (`captcha-generator`, `notification-worker`, `deposit-worker`) memiliki kebutuhan pemeriksaan kesehatan yang berbeda:

| Tipe worker | `critical` | `health.enabled` | Alasan |
| ----------- | :--------: | :--------------: | ------ |
| Burst / fire-and-forget | `false` | `false` | Tidak ada permukaan eksternal untuk di-probe; restart dari supervisor sudah cukup |
| Konsumer tetap (worker antrean) | `false` | `true` (60 dtk) | Menangkap kemacetan diam-diam; restart saat gagal |
| Pipeline kritis (deposit, penyelesaian) | `false` | `true` (30 dtk) | Probe lebih rapat; pemulihan lebih cepat |

Probe kesehatan per worker berjalan di dalam proses worker — atur `health.enabled: false` untuk worker tanpa sinyal kesehatan yang kredibel guna menghemat overhead probe.

## Dasar pemantauan + supervisi {#monitoring--supervision-baseline}

Blok supervisi yang sama cocok untuk ~90% deployment:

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

Lakukan penyetelan dari sini:
- **`maxRestarts: 5 / 60s`** cukup baik untuk sebagian besar kasus. Naikkan untuk beban kerja yang lebih berisik, turunkan untuk pengembangan yang rentan crash.
- **`backoff.max: 30_000`** membatasi jeda restart pada 30 dtk — lebih dari itu, penantian lebih lama tidak lagi membantu (masalah dasarnya tidak bersifat sementara).
- **`healthCheck.interval: 15_000`** — setiap 15 dtk. Turunkan jika Anda memerlukan failover lebih cepat; biayanya sebagian besar berupa overhead RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = retensi log 500 MB per aplikasi. Sesuaikan dengan anggaran disk.

## Mode dev tanpa kejutan {#dev-mode-without-surprises}

Untuk logging verbose selama pengembangan lokal, atur `stacks.dev.settings.logLevel`
di `omnitron.config.ts` (atau `observability: { logging: { level: 'debug' } }`
di dalam `defineSystem` aplikasi — tidak ada blok `dev: { logLevel, sourceMaps }`
pada `IAppDefinition` atau `IEcosystemAppEntry`):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

di tingkat aplikasi — dibaca oleh `omnitron up` (yang memantau perubahan file
pada stack dev secara default; berikan `--no-watch` untuk menonaktifkannya). Ditambah
`watch: { directory: './apps/X' }` per aplikasi di tingkat ekosistem
untuk HMR.

Jangan memantau `node_modules`, `dist`, atau direktori output pengujian mana pun
— daftar pengecualian default file watcher sudah mencakup direktori yang umum, tetapi
perluas `watch.ignore` jika diperlukan.

## Seperti apa bentuknya pada skala besar {#what-this-looks-like-at-scale}

Lima aplikasi + satu gateway + Postgres + Redis + penyimpanan yang kompatibel
dengan S3 + satu daemon blockchain kustom = sekitar 12 proses yang diawasi
pada satu node. Jejak memori daemon tetap di bawah
~50 MB; setiap aplikasi membutuhkan ~50–150 MB sendiri bergantung pada apa yang
dimuatnya. Memori operator:

| Anggaran memori | Apa yang berjalan |
| --------------- | ----------------- |
| 1 GB | Daemon + 3-4 aplikasi ringan (VM dev) |
| 4 GB | Daemon + 5 aplikasi + Postgres + Redis (mesin dev single-node) |
| 8 GB | Semua di atas + penyimpanan kompatibel S3 + daemon blockchain |
| 16 GB+ | Lingkungan uji single-node menyerupai produksi |

CPU: setiap aplikasi berada di dekat nol saat idle; lonjakan mengikuti beban.
Konsumen CPU terbesar biasanya adalah gateway (Lua + nginx) saat
lalu lintas tinggi.

## Kapan bentuk fan-out ini kurang tepat {#when-this-fan-out-shape-is-wrong}

- **Satu tenant, satu tanggung jawab.** Jangan memecah hanya demi
  memecah; satu aplikasi dengan beberapa proses `IProcessEntry`
  sering kali lebih bersih.
- **Tidak ada domain identitas bersama.** Jika domain autentikasi benar-benar
  berbeda antar layanan, pisahkan sepenuhnya (daemon /
  basis data / instans Redis terpisah).
- **Persyaratan isolasi ketat.** Jika "data tenant A tidak boleh
  pernah berada di sebelah data tenant B" merupakan persyaratan kepatuhan,
  deployment per tenant mungkin lebih unggul daripada satu deployment bersama.
- **Anda membutuhkan cold deploy < 100ms.** Boot multi-aplikasi memakan waktu lebih lama.
  Biner tunggal mungkin lebih unggul.

## Lihat juga {#see-also}

- [Konfigurasi](./configuration.md) — setiap field yang digunakan di atas
- [Infrastruktur](./infrastructure.md) — pembahasan mendalam `OmnitronAppConfig` dan `IServiceRequirement`
- [Klaster + Armada](./cluster.md) — saat satu node tidak lagi mencukupi
- [Observabilitas](./observability.md) — dasar pengawasan
- [Arsitektur](./architecture.md) — di mana setiap bagian berada
