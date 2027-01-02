---
sidebar_position: 12
id: "id/omnitron/best-practices"
slug: "/id/docs/omnitron/best-practices"
title: "Praktik terbaik produksi"
description: "Pola yang terbukti pada deployment Omnitron multi-aplikasi yang nyata."
locale: "id"
canonicalId: "omnitron/best-practices"
canonicalSha256: "e6aa213145d8a31e"
---

# Praktik terbaik produksi {#production-best-practices}

Ekosistem Omnitron multi-aplikasi yang berjalan di produksi terlihat jauh berbeda
dari `defineSystem` "hello-world" biasa. Halaman ini mengumpulkan
pola-pola yang muncul setelah Anda menjalankan beberapa aplikasi secara bersamaan — autentikasi
bersama, startup berurutan, infrastruktur kustom, urutan
graceful shutdown, integrasi gateway, serta setengah lusin
keputusan praktis yang membedakan antara "bisa
berjalan" dan "tetap berjalan stabil".

Setiap contoh menggunakan nama placeholder generik (`auth`, `ledger`,
`media`, `realtime`, `analytics`). Ganti dengan nama yang sesuai
dengan domain Anda.

## Fan-out lima aplikasi {#the-five-app-fan-out}

Bentuk produksi yang umum: **satu aplikasi memiliki identitas**; **N
aplikasi spesialis mendelegasikan autentikasi kembali kepadanya** melalui
JWT bersama. Setiap spesialis memiliki data plane sendiri (database,
antrean, daemon blockchain, object store, websocket) tetapi memercayai
auth pusat.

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

Karakteristik dari bentuk ini:

- **Satu kunci penandatanganan**, satu format JWT — auth menerbitkan; semua
  yang lain memverifikasi.
- **Pencabutan sesi bersifat instan** karena setiap backend memeriksa
  registri sesi Redis pada setiap panggilan.
- **Setiap spesialis melakukan penskalaan secara independen** — hanya `media` yang membutuhkan
  lebih banyak CPU saat trafik unggahan melonjak.
- **Aplikasi auth bersifat `critical: true`**; yang lainnya biasanya tidak.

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

## Autentikasi bersama antar aplikasi {#shared-authentication-across-apps}

Gunakan [preset shared-session](../titan/modules/shared-session.md) daripada
mengimplementasikan validasi token, sesi, dan peran di setiap bootstrap. Adapter
workspace bersama menghubungkan issuer aplikasi, hierarki peran, dan otoritas
sesi kanonik. Otoritas memiliki skema akun dan membaca grant saat ini
dalam satu snapshot database yang konsisten. Backend lain memanggilnya melalui Netron
dengan kredensial layanan yang dibatasi ke `sessions.resolve`.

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

Konfigurasikan batas waktu (deadline) dan pembersihan siklus hidup untuk klien otoritas. Deploy
endpoint-nya sebelum konsumen dan sediakan pemilik redundan untuk ketersediaan tinggi (high availability).
Kegagalan pencarian otoritas akan menolak trafik terproteksi dengan status 503; grant yang di-cache
tidak boleh mengubah pemadaman menjadi celah bypass izin. Cache tanda tangan tetap
independen dari pemeriksaan sesi langsung.

### Pengikatan token (`cnf.fp`) {#token-binding-cnffp}

Dengan `cnfHmacSecret`, token akses dapat diikat ke ID refresh-token yang aktif.
Adapter kanonik mengembalikan ID tersebut dari snapshot yang sama dengan sesi.
Saat ID menghilang atau berubah, konfirmasi sebelumnya ditolak. Mode kompatibilitas
registri tidak dapat memberikan jaminan ini untuk entri lama tanpa
ID refresh-token, dan preset tidak pernah menulis ulang entri registri sendiri.

## Startup berurutan dengan `dependsOn` {#ordered-startup-with-dependson}

Aplikasi spesialis yang membutuhkan aplikasi auth dalam keadaan siap sebelum mulai berjalan:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

Orkestrator menunggu seluruh entri di `dependsOn[]` suatu aplikasi melaporkan status
sehat (healthy) sebelum memulainya. Shutdown membalik urutan tersebut
secara otomatis.

## Menyetel `startupTimeout` per aplikasi {#tuning-startuptimeout-per-app}

Proses anak mode bootstrap memiliki batas waktu startup default sebesar 60 detik (`60_000` ms)
(aplikasi `script` klasik memiliki default 30 detik / `30_000` ms). Aplikasi
yang menginisialisasi sumber daya berat membutuhkan waktu lebih lama:

| Profil aplikasi | `startupTimeout` tipikal |
| --------------- | ------------------------ |
| Layanan HTTP biasa | 60 000 (default bootstrap; 30 000 klasik) |
| Pemanasan pemroses gambar + koneksi S3 | 90 000 |
| Pemeriksaan koneksi RPC dompet blockchain + bootstrapping | 120 000 |
| Pemanasan penyedia kripto perangkat keras | 300 000 |

Atur per aplikasi di `IEcosystemAppEntry.startupTimeout`. Jika sebuah aplikasi
mencapai batas waktu tanpa melaporkan siap, supervisor menghitungnya
sebagai kegagalan startup dan menerapkan kebijakan restart.

## Proses worker di dalam aplikasi {#worker-processes-within-an-app}

`defineSystem` memungkinkan Anda memecah worker sebagai proses terpisah
di dalam aplikasi yang sama:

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
- Proses **http** mengekspos API publik; tidak pernah memblokir event
  loop dengan pekerjaan yang terikat CPU (CPU-bound).
- Proses **image-transform** mengekspos `ImageTransformWorker` melalui
  `@Service`; http mengonsumsinya melalui `topology.access`.
- **thumbnail-generator** berjalan sebagai worker fire-and-forget — tingkat
  kekritisan rendah, tanpa overhead health probe.

Hasilnya: pekerjaan yang terikat CPU berlangsung di luar event loop permintaan;
restart pada worker pool tidak menjatuhkan permukaan HTTP.

## Prioritas shutdown {#shutdown-priority}

Saat daemon mematikan aplikasi (`stopAll()`), urutan shutdown
diatur sepenuhnya oleh graf `dependsOn` terbalik (`resolveShutdownOrder`) — aplikasi
yang *bergantung pada* aplikasi lain berhenti **terlebih dahulu**. (`IAppDefinition.shutdown.priority`
diterima dan diberi nilai default oleh `defineSystem()`, tetapi tidak dibaca oleh `stopAll()`.)
Deklarasikan `dependsOn` di `omnitron.config.ts` untuk mengontrol urutan pengurasan (drain), dan pertahankan
`shutdown.timeout` / `shutdown.drainConnections` pada `defineSystem` untuk
graceful draining per aplikasi:

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Heuristik: aplikasi yang *bergantung pada* aplikasi lain mendeklarasikannya di `dependsOn` sehingga ia
mulai **setelah** dan berhenti **sebelum** dependensinya.

## Infrastruktur kustom dengan varian `networkMode` {#custom-infrastructure-with-networkmode-variants}

Saat sebuah aplikasi membutuhkan layanan yang tidak dicakup oleh preset (mesin
pencari, daemon blockchain, broker antrean kustom), deklarasikan layanan tersebut
di `config/default.json` milik aplikasi di bawah `omnitron.infrastructure`:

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

Apa yang diberikan oleh konfigurasi ini:
- Stack dev / test mendapatkan kontainer Docker secara otomatis.
- Stack produksi mengarah ke layanan bare-metal melalui blok
  `bareMetal` + override per stack.
- Aplikasi menerima `SEARCH_URL=http://localhost:9200` secara literal
  dan `SEARCH_API_KEY=<decrypted>` saat startup.
- `networkMode: 'cluster'` menukar konfigurasi Docker saat stack
  mendeklarasikannya.

## Redis: satu klien, banyak database logis {#redis-one-client-many-logical-databases}

Hindari menjalankan banyak kontainer Redis. Gunakan satu instance dengan
klien bernama untuk setiap kebutuhan:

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

`sessions` sengaja dibagikan ke seluruh backend dalam
arsitektur fan-out — setiap aplikasi membaca dari DB 0 untuk memvalidasi
sesi.

→ Pembagian DB yang direkomendasikan juga didokumentasikan di
[peta modul titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

## Penyetelan transport HTTP per aplikasi {#per-app-http-transport-tuning}

Menyetel transport HTTP per proses sesuai kasus penggunaan:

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

Urutan yang umum adalah headers-timeout > keep-alive-timeout > request-timeout;
menetapkan semuanya secara eksplisit lebih andal
daripada bergantung pada nilai default Node.

## Rute HTTP kustom bersama RPC {#custom-http-routes-alongside-rpc}

Tempatkan endpoint non-RPC (penyajian objek, streaming file,
transformasi gambar, webhook) bersama permukaan RPC:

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

**Jebakan keamanan**: jika rute kustom Anda melewati pemeriksaan yang
diberlakukan oleh permukaan RPC, Anda memiliki dua tingkat akses. Rute
di atas harus memanggil gerbang `assertAccess('read')` yang sama dengan yang
digunakan jalur RPC. Jangan lewati autentikasi di rute kustom hanya karena
lapisan RPC "biasanya menanganinya".

## Pengaturan runtime yang dapat di-hot-reload {#hot-reloadable-runtime-settings}

Untuk pengaturan yang harus berubah tanpa restart (tarif komisi,
feature flag, aturan bisnis), simpan di
database dan muat saat boot:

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

Metode RPC admin terpisah memanggil `setAndReload(key, value)` untuk
memperbarui saat runtime; subscriber di dalam proses mendapat notifikasi melalui
`titan-events`.

Pola ini ditujukan untuk **pengaturan logika bisnis**, bukan string koneksi
— hal tersebut tetap menjadi bagian dari konfigurasi statis.

## Eager-loading layanan berat {#eager-loading-heavy-services}

Beberapa layanan (klien RPC blockchain, penyedia enkripsi,
pemuat model machine-learning) membutuhkan beberapa detik untuk inisialisasi.
Resolusi malas (lazy resolution) berarti permintaan pertama setelah startup akan tertahan
menunggu layanan tersebut. Lakukan eager-load di `afterCreate`:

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

Tanpa ini, supervisor melaporkan aplikasi "siap" tetapi
permintaan pengguna pertama tetap menanggung biaya cold-start pada
jalur kritis.

## Reverse-proxy dengan flag mode pemeliharaan di Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Sebuah gateway di depan setiap aplikasi yang dapat dialihkan ke
mode pemeliharaan tanpa restart:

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

`maintenance_check.lua` membaca flag dari Redis dan menyajikan
`maintenance.html` jika diatur. Operator mengaktifkan flag tersebut dengan satu
perintah Redis — tanpa restart daemon, tanpa perubahan DNS, tanpa
rekonfigurasi LB.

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

Konfigurasikan gateway OpenResty sebagai preset di bawah
`infrastructure.services`:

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

Untuk permukaan operator yang sensitif (aplikasi web, portal admin),
ekspos melalui alamat `.onion` — tanpa DNS, tanpa SNI, tanpa terminasi
TLS publik yang perlu dikelola:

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

Alamat `.onion` diturunkan dari kunci di volume persisten.
Cetak alamat tersebut setelah bootstrap dengan `omnitron tor`.

Ini adalah kemudahan control-plane bagi tim terdistribusi — bukan
pengganti RBAC yang tepat. Pertahanan berlapis (defense in depth).

## Propagasi konteks RLS {#rls-context-propagation}

Setiap aplikasi dalam fan-out memiliki pembungkus (wrapper) auth yang sama:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Pembungkus tersebut memetakan `authContext` Netron ke cakupan RLS kysera
sebelum setiap pemanggilan; kebijakan row-level di database
melihat variabel sesi `app.user_id` / `app.is_system` / `app.tenant_id`
yang tepat.

Bahkan aplikasi auth menggunakan pembungkus ini — kuerinya sendiri terhadap
`user_sessions` / `refresh_tokens` juga mendapat manfaat dari RLS.

## Konfigurasi per aplikasi dengan override env {#per-app-config-with-env-override}

Pola dua sumber bekerja untuk hampir setiap aplikasi:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

Di `config/default.json`: nilai default, aturan bisnis, dan deklarasi
infrastruktur deklaratif. Variabel env menimpanya — digunakan untuk
rahasia (secret), toggle per lingkungan, dan nilai apa pun yang tidak boleh
muncul di file yang di-commit.

Prefiks sangat penting: `MEDIA_` untuk media, `LEDGER_` untuk ledger, dan seterusnya.
Ini menghindari tabrakan env antar aplikasi.

## Kebijakan restart — gunakan `critical` secara hemat {#restart-policies--be-sparing-with-critical}

`critical: true` berarti "jika ini crash melewati `maxRestarts`, tandai
aplikasi sebagai `crashed`, eskalasi supervisor-nya (menghentikan proses anak sejawat di bawah
`one_for_all` / `rest_for_one`), dan pancarkan `app:escalated`" — ini **tidak**
menghentikan daemon Omnitron atau aplikasi lain yang tidak terkait. Cadangkan pengaturan ini untuk
aplikasi inti atau proses yang ketiadaannya membuat stack menjadi tidak valid:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Jika Anda menandai semuanya sebagai kritis, setiap loop restart yang habis akan mengeskalasi
seluruh aplikasi (dan meruntuhkan proses anak sejawat di supervisor yang sama)
meskipun hanya worker non-esensial yang gagal.

## Worker: `critical: false` + penyetelan pemeriksaan kesehatan {#workers-critical-false--health-check-tuning}

Subproses worker (`captcha-generator`, `notification-worker`,
`deposit-worker`) memiliki kebutuhan pemeriksaan kesehatan (health-check) yang berbeda:

| Tipe worker | `critical` | `health.enabled` | Alasan |
| ----------- | :--------: | :--------------: | ------ |
| Burst / fire-and-forget | `false` | `false` | Tidak ada permukaan eksternal untuk diperiksa; restart supervisor sudah cukup |
| Konsumen stabil (worker antrean) | `false` | `true` (60 dtk) | Mendeteksi kemacetan diam-diam; restart saat gagal |
| Pipeline kritis (deposit, settlement) | `false` | `true` (30 dtk) | Probe lebih ketat; pemulihan lebih cepat |

Probe kesehatan per worker berjalan di dalam proses worker — atur
`health.enabled: false` untuk worker tanpa sinyal kesehatan yang kredibel
guna menghemat overhead probe.

## Baseline pemantauan + supervisi {#monitoring--supervision-baseline}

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

Lakukan penyesuaian dari sini:
- **`maxRestarts: 5 / 60s`** cocok untuk sebagian besar kasus. Naikkan untuk beban kerja
  yang lebih bergejolak, turunkan untuk pengembangan yang rentan crash.
- **`backoff.max: 30_000`** membatasi jeda restart pada 30 detik —
  melewati itu, menunggu lebih lama tidak lagi membantu (akar masalahnya
  bukanlah masalah sementara).
- **`healthCheck.interval: 15_000`** — setiap 15 detik. Turunkan jika Anda
  membutuhkan failover lebih cepat; biayanya sebagian besar berupa overhead RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 MB retensi log per
  aplikasi. Sesuaikan dengan anggaran disk Anda.

## Mode dev tanpa kejutan {#dev-mode-without-surprises}

Untuk logging verbose selama pengembangan lokal, atur `stacks.dev.settings.logLevel` di `omnitron.config.ts` (atau `observability: { logging: { level: 'debug' } }` di dalam `defineSystem` aplikasi — tidak ada blok `dev: { logLevel, sourceMaps }` pada `IAppDefinition` atau `IEcosystemAppEntry`):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

pada tingkat aplikasi — yang diambil oleh `omnitron up` (yang memantau file stack dev secara default; berikan `--no-watch` untuk menonaktifkannya). Ditambah `watch: { directory: './apps/X' }` per aplikasi pada tingkat ekosistem untuk HMR.

Jangan memantau `node_modules`, `dist`, atau direktori output pengujian apa pun — pengabaian default pemantau file sudah mencakup direktori umum tersebut, tetapi perluas `watch.ignore` jika diperlukan.

## Seperti apa bentuknya dalam skala besar {#what-this-looks-like-at-scale}

Lima aplikasi + satu gateway + Postgres + Redis + penyimpanan yang kompatibel dengan S3 + satu daemon blockchain kustom = kira-kira 12 proses yang disupervisi pada satu node. Jejak memori daemon tetap di bawah ~50 MB; setiap aplikasi membawa sekitar ~50–150 MB sendiri bergantung pada apa yang dimuatnya. Memori operator:

| Anggaran memori | Apa yang dijalankan |
| --------------- | ------------------- |
| 1 GB | Daemon + 3-4 aplikasi ringan (VM dev) |
| 4 GB | Daemon + 5 aplikasi + Postgres + Redis (mesin dev node tunggal) |
| 8 GB | Semua di atas + kompatibel S3 + daemon blockchain |
| 16 GB+ | Lingkungan uji node tunggal mirip produksi |

CPU: setiap aplikasi menganggur pada tingkat mendekati nol; lonjakan mengikuti beban. Konsumen CPU terbesar biasanya adalah gateway (Lua + nginx) di bawah lalu lintas tinggi.

## Kapan pola fan-out ini tidak tepat {#when-this-fan-out-shape-is-wrong}

- **Tenant tunggal, satu tanggung jawab.** Jangan memisahkan hanya demi memisahkan; satu aplikasi dengan beberapa proses `IProcessEntry` sering kali lebih bersih.
- **Tidak ada domain identitas bersama.** Jika domain autentikasi benar-benar berbeda di seluruh layanan, pisahkan sepenuhnya (daemon / basis data / instance Redis terpisah).
- **Persyaratan isolasi ketat.** Jika "data tenant A tidak boleh pernah berada di sebelah data tenant B" merupakan persyaratan kepatuhan, deployment per tenant dapat lebih unggul daripada satu deployment bersama.
- **Anda memerlukan cold deploy < 100ms.** Booting multi-aplikasi memakan waktu lebih lama. Biner tunggal mungkin lebih unggul.

## Lihat juga {#see-also}

- [Konfigurasi](./configuration.md) — setiap field yang digunakan di atas
- [Infrastruktur](./infrastructure.md) — pembahasan mendalam `OmnitronAppConfig` dan `IServiceRequirement`
- [Kluster + Armada](./cluster.md) — saat Anda melampaui kapasitas satu node
- [Observabilitas](./observability.md) — baseline supervisi
- [Arsitektur](./architecture.md) — tempat setiap komponen berada
