---
sidebar_position: 13
id: "id/omnitron/recipes"
slug: "/id/docs/omnitron/recipes"
title: "Resep"
description: "Solusi langkah demi langkah untuk pola multi-proses yang umum digunakan."
locale: "id"
canonicalId: "omnitron/recipes"
canonicalSha256: "46bd29a56229bd24"
---

# Resep {#recipes}

Pola siap salin dan adaptasi untuk bentuk operasional yang
sering muncul di produksi. Setiap resep menampilkan topologi, bentuk
`defineSystem` yang mewujudkannya, serta hal-hal penting
yang perlu Anda ketahui.

Nama contoh yang digunakan di seluruh panduan ini bersifat umum: sesuaikan dengan
domain Anda.

## 1. Fan-in berbasis stream (ingest → aggregate → serve) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Kapan digunakan:** data real-time yang mengalir masuk dari banyak sumber
eksternal (websocket bursa, sensor IoT, API mitra);
membutuhkan agregasi sebelum disimpan dan disajikan.

### Topologi {#topology}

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

Empat `IProcessEntry`, masing-masing dengan tugas yang berbeda:

- **`collector`** — satu proses menangani seluruh koneksi WS eksternal
  dan memublikasikan tick mentah ke stream Redis. Instance tunggal
  (Anda tentu tidak ingin N pod masing-masing membuka WS bursa yang sama).
- **`stream-aggregator`** — mengonsumsi stream, menghitung VWAP /
  roll-up per simbol, lalu menulis ke Postgres + cache. Instance tunggal
  dengan consumer group memungkinkan Anda melakukan penskalaan horizontal
  di kemudian hari dengan menambahkan lebih banyak instance.
- **`ohlcv-aggregator`** — pembuatan candle yang bersifat CPU-bound
  (5m / 1h / 1d). Pool berisi N worker dengan penyeimbangan beban P2C.
- **`http`** — API baca publik + pemicu `@Cron` yang mengirimkan
  pekerjaan ke pool ohlcv melalui `topology.access`.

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
  shutdown: { timeout: 15_000, drainConnections: true },
});
```

Aplikasi berhenti dalam urutan `dependsOn` terbalik (`defineSystem().shutdown.priority`
saat ini tidak digunakan oleh `stopAll()`), sementara proses di dalam aplikasi ini mengosongkan (drain)
koneksi dan pool aktifnya sebelum keluar.

### Mengapa Redis stream (bukan pub/sub)? {#why-redis-streams-not-pubsub}

- **Durabilitas** — XADD bertahan secara persisten; subscriber dapat terputus dan
  melanjutkan kembali dari id terakhir yang telah di-ack.
- **Consumer group** — beberapa pod aggregator dapat membagi pekerjaan
  dengan pengiriman at-least-once.
- **Replay** — lakukan debug dengan menjalankan ulang aggregator dari id stream
  yang lebih awal.

Pub/sub bersifat fire-and-forget — cocok untuk invalidasi cache, tetapi salah
untuk data mentah yang tidak boleh hilang.

### Hal yang perlu diperhatikan {#gotchas}

- **Proses collector tunggal.** Jika Anda menskalakan collector ke `instances: 2`,
  keduanya akan menghubungi bursa yang sama — Anda akan terkena batas laju (rate limit)
  atau mendapatkan tick duplikat.
- **Antrean menumpuk di stream.** Jika aggregator tertinggal, XADD pada akhirnya
  akan gagal atau stream akan tumbuh tanpa batas. Pantau panjang stream
  (`XLEN`) dan tetapkan batas pemangkasan `MAXLEN ~` pada produsen.
- **Konflik ID consumer-group saat rolling restart.** Gunakan ID
  konsumen yang stabil agar rebalancing berjalan mulus. Omnitron menyuntikkan
  `OMNITRON_APP_NAME` (ditambah `OMNITRON_PROJECT` / `OMNITRON_STACK`
  dalam mode stack) ke dalam setiap proses yang dikelola — turunkan ID
  konsumen dari nilai tersebut alih-alih nilai acak per-boot. (Tidak ada
  `OMNITRON_INSTANCE_ID` per-instance; instance pool tidak dapat
  dialamatkan secara individual melalui env, yang menjadi alasan lain untuk
  tetap menjaga konsumen stream sebagai instance tunggal di sini.)

## 2. Pool worker CPU-bound dengan penyeimbangan P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Kapan digunakan:** jalur permintaan yang membutuhkan pekerjaan CPU yang berat
(transformasi gambar, transcoding video, pembuatan bukti ZK,
inferensi ML, agregasi candle).

### Topologi {#topology-1}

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

Load balancer orkestrator menggunakan **power-of-two-choices**:
pilih 2 worker secara acak, lalu kirimkan ke worker yang bebannya lebih ringan. Murah untuk
dihitung, keseimbangannya mendekati optimal — mengungguli round-robin saat beban
tidak merata.

### Memanggil pool {#calling-the-pool}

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

### Hal yang perlu diperhatikan {#gotchas-1}

- **Worker harus stateless antar panggilan.** Pengiriman ke pool
  memilih worker mana saja — jika permintaan menyimpan state di memori worker
  untuk permintaan berikutnya, hasilnya akan tidak konsisten.
- **Boot yang berat per worker.** N fork berarti N salinan dari setiap
  modul dalam proses — Sharp / Tensorflow / dll. memakan RAM
  secara proporsional. Sesuaikan ukuran `instances` dengan tepat.
- **`topology.access` bersifat wajib.** Tanpanya, `queryInterface`
  pada layanan worker tidak mengembalikan apa pun — proses http
  secara diam-diam beralih kembali ke pekerjaan in-process dan Anda akan heran mengapa
  pool menganggur.

## 3. Pekerjaan yang dipicu penjadwal dan dikirim ke pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Kapan digunakan:** pekerjaan CPU berkala (pembuatan candle malam hari,
rollup laporan, prewarming cache).

### Topologi {#topology-2}

Penjadwal berjalan di dalam proses http (atau proses apa pun yang selalu
aktif); ia mengirimkan pekerjaan ke pool saudaranya melalui `topology`.

```typescript
// In the http process (which holds the scheduler):
import { Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron(CronExpression.EVERY_5_MINUTES)              // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron(CronExpression.EVERY_HOUR)                   // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` dan `CronExpression` diimpor dari `@omnitron-dev/titan-scheduler`
(paket terpisah dari dekorator inti `@omnitron-dev/titan`).
`CronExpression` adalah tipe union dari jadwal preset standar
5-field dan 6-field (seperti `CronExpression.EVERY_5_MINUTES` dan
`CronExpression.EVERY_HOUR`).

Pola: **proses yang selalu aktif memegang jadwal; pool mengeksekusi
pekerjaannya.** Menjaga event loop http tetap responsif (ia hanya
mengirimkan tugas) dan menjaga pool terisolasi dari lalu lintas permintaan.

### Hal yang perlu diperhatikan — `instances > 1` pada host penjadwal {#gotcha--instances--1-on-the-scheduler-host}

Jika proses http itu sendiri berjalan sebagai pool (`instances: 4`), maka
`@Cron` akan terpicu 4× per tick. Anda dapat memilih salah satu:

- Jalankan penjadwal di dalam proses instance tunggal khusus, atau
- Gunakan `titan-scheduler.persistence` dengan distributed lock agar hanya
  satu instance yang terpicu per tick.

## 4. Aplikasi realtime WebSocket bersama HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Kapan digunakan:** aplikasi apa pun yang melayani RPC request/response
sekaligus push langsung (chat, notifikasi, dasbor).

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

Satu proses melayani kedua transport; klien dapat menggunakan mana saja yang
sesuai dengan pola sesi mereka. Gateway merutekan `/api/realtime/`
ke `:3005` dan `/ws/` ke `:3006`.

### Cuplikan gateway {#gateway-snippet}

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

`proxy_read_timeout 7d` memungkinkan koneksi berumur panjang tetap bertahan
saat gateway idle.

### Hal yang perlu diperhatikan {#gotchas-2}

- **Autentikasi pada WS** hanya berjalan pada **permintaan upgrade**. Menutup
  dan membuka kembali WS setelah rotasi token adalah pola yang paling aman —
  jangan mencoba mengautentikasi ulang soket yang sedang aktif.
- **Sticky session** saat menskalakan realtime ke beberapa pod.
  Gunakan sticky LB atau rutekan berdasarkan hash user-id.
- **Jangan berbagi port `realtime` dan `http` antar pod.** WS
  harus mendarat di pod yang memegang soket pengguna.

## 5. Pipeline deposit / settlement multi-langkah {#5-multi-step-deposit--settlement-pipeline}

**Kapan digunakan:** alur kerja yang mencakup beberapa proses /
sistem eksternal (pemrosesan pembayaran, langkah rantai pasok,
pipeline ML multi-tahap).

### Topologi {#topology-3}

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
shutdown: { timeout: 10_000, drainConnections: true },
```

Worker bersifat `critical: false` — ketidakhadirannya tidak menandai aplikasi
sebagai crash/tidak sehat atau melakukan eskalasi ke supervisor-nya. Deposit yang gagal muncul melalui
metrik dan dicoba ulang pada polling berikutnya.

### Mengapa proses worker terpisah? {#why-a-separate-worker-process}

- **Isolasi crash.** Entri mempool yang bermasalah mematikan worker,
  bukan permukaan http; restart setelah crash memulihkan `deposit-worker`
  secara individual tanpa me-restart `http`.
- **Observabilitas independen.** Log worker dapat difilter secara
  terpisah; metrik diberi tag per worker.
- **Reload aplikasi bergulir (rolling).** `omnitron reload ledger` memutar ulang setiap
  proses anak secara berurutan melalui `ProcessSupervisor` (perhatikan bahwa
  `omnitron restart <app>` menargetkan aplikasi terdaftar tingkat atas
  seperti `ledger`, bukan nama sub-proses individual).

## 6. Object storage dengan transformasi gambar {#6-object-storage-with-image-transforms}

**Kapan digunakan:** layanan apa pun yang menyajikan media unggahan pengguna,
serta menerapkan transformasi sesuai permintaan (ubah ukuran, konversi format,
watermarking).

### Topologi {#topology-4}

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

### Rute kustom bersama RPC {#custom-route-alongside-rpc}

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

### Hal yang perlu diperhatikan {#gotchas-3}

- **Rute kustom dapat melewati autentikasi RPC.** Contoh di atas
  secara eksplisit memanggil `assertAccess('read')`. Jangan lewatkan ini —
  sejarah penuh dengan rute "pratinjau publik" yang membocorkan
  data pribadi.
- **`maxRequestSize: '10gb'`** adalah salah satu dari sedikit tempat di mana
  nilai default Node tidak realistis. Tetapkan secara eksplisit.
- **Stream responsnya.** Jangan melakukan buffer gambar hasil transformasi ke dalam
  memori; alirkan langsung ke `Response.body`.

## 7. Isolasi data per-tenant melalui RLS {#7-per-tenant-data-isolation-via-rls}

**Kapan digunakan:** SaaS multi-tenant di mana satu instance Postgres
menyimpan data untuk banyak tenant dan aplikasi menegakkan
isolasi.

### Pola {#pattern}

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

Setiap backend dalam fan-out Anda menggunakan pembungkus pemanggilan yang **sama**
— sehingga kebijakan ditegakkan secara seragam baik panggilan
datang melalui http, websocket, maupun service-to-service.

### Melewati RLS untuk operasi admin {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` memang sengaja mencolok — ia muncul di diff tinjauan
kode. Cari dekorator ini saat audit.

## 8. Mode pemeliharaan yang dapat di-reload secara langsung {#8-hot-reloadable-maintenance-mode}

**Kapan digunakan:** downtime terjadwal, respons darurat, atau
degradasi bertahap (graceful degradation).

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Untuk jendela pemeliharaan yang dikelola stack, gunakan perintah pemeliharaan
stack bawaan (atau publikasikan `[{ "path": "/", "deny": 503 }]` melalui
[ingress publik milik host](./infrastructure.md#host-owned-public-ingress) untuk
menahan satu tenant tanpa menyentuh tenant lainnya):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Tanpa restart daemon, tanpa konfigurasi ulang LB, perubahan terjadi secara instan.

## 9. Konsol operator yang dirutekan melalui Onion {#9-onion-routed-operator-console}

**Kapan digunakan:** permukaan operator yang sensitif (aplikasi web admin,
dasbor insiden) yang seharusnya tidak memiliki DNS / TLS publik.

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

`omnitron tor` mencetak alamat `.onion` setelah kontainer tor
selesai melakukan bootstrap (biasanya 30–90 dtk). Kunci-kuncinya berada di dalam
volume persisten; alamat yang sama tetap bertahan saat restart.

Pertahanan berlapis — bukan pengganti RBAC, tetapi menghapus
permukaan operator dari pemindaian publik sepenuhnya.

## 10. Mesh proses intra-aplikasi melalui topology {#10-cross-app-service-mesh-via-topology}

**Kapan digunakan:** memecah satu aplikasi menjadi proses-proses khusus (misalnya,
proses gateway HTTP dan pool worker yang diskalakan) yang saling memanggil
layanan Netron satu sama lain tanpa URL atau port manual.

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

Di balik layar, Omnitron membuat namespace Netron privat dan soket Unix
(`rpc.sock`) untuk peluncuran aplikasi ini. Proses `http` mendapatkan
proxy penyeimbang beban yang disuntikkan melalui DI di bawah `createToken('topology:PriceFeed')`.

:::note{title="Batas aplikasi"}
`topology.expose` dan `topology.access` hanya diselesaikan **di dalam satu
peluncuran aplikasi** (`ApplicationTopology` mengisolasi bus setiap aplikasi —
lihat [isolasi layanan aplikasi](./topology.md#application-service-isolation)).
Untuk memanggil layanan yang dihosting oleh aplikasi *lain*, hubungkan secara eksplisit melalui
endpoint Netron HTTP/WebSocket yang dikonfigurasi (`netron.connect(...)`) atau bagikan
data melalui infrastruktur.
:::

## 11. Database per-aplikasi dengan infrastruktur bersama {#11-per-app-database-with-shared-infrastructure}

**Kapan digunakan:** aplikasi yang membutuhkan isolasi data tanpa pembengkakan
infrastruktur.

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

Omnitron melihat kedua deklarasi `database: true`, menyediakan
satu kontainer Postgres, membuat database `ledger` dan database `media`
di dalamnya, serta menyuntikkan `DATABASE_URL` per-aplikasi dengan
nama database yang tepat.

Setiap aplikasi membaca `DATABASE_URL`-nya dari env dan tidak mengetahui bahwa aplikasi
lainnya ada. Pencadangan dapat menargetkan satu database tanpa menyentuh
database lainnya.

## 12. Hot-reload dev dengan dependensi workspace bersama {#12-dev-hot-reload-with-shared-workspace-deps}

**Kapan digunakan:** monorepo yang aplikasi dan pustaka bersamanya dikembangkan secara bersamaan langsung dari kode sumber.

Gunakan titik masuk sumber (*source entry point*), dengan path yang relatif terhadap konfigurasi proyek:

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

Di dalam `omnitron.stacks.json`:

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

Kompiler bootstrap dan bundler aplikasi harus menggunakan kebijakan resolusi paket yang sama. Titik masuk workspace TypeScript termasuk dalam graf impor terkompilasi, beserta impor relatif dan dekoratornya. Paket terkompilasi dan modul bawaan Node tetap bersifat eksternal. Esbuild kemudian memantau perubahan pada sumber workspace yang diimpor dan membangun ulang aplikasi yang terdampak; tidak diperlukan watcher pustaka kedua untuk paket yang mengekspor kode sumber.

Pustaka bersama tetap memegang kepemilikan atas dependensinya. Jika pustaka tersebut mengimpor paket terkompilasi yang hanya dideklarasikan di pustaka itu, build runtime harus mempertahankan resolusi dan versi yang persis sama. Aplikasi tidak perlu mengulang deklarasi dependensi tersebut hanya agar entri pengembangan yang dibundel dapat dimuat. Build lokal yang dihasilkan bergerak bersama instalasi workspace; arsip rilis menggunakan penutupan dependensi (*dependency closure*) yang diverifikasi secara independen.

Aplikasi bootstrap menggunakan graf impor ini. `watch.directory`, `watch.include`, dan `watch.ignore` mengonfigurasi watcher sistem berkas untuk aplikasi berbasis perintah; menambahkan direktori di sana tidak memperluas graf impor aplikasi bootstrap. Paket yang hanya mengekspor `dist` merupakan dependensi terkompilasi: mengedit `src` yang tidak diimpor tidak dapat secara otomatis membangun ulang konsumennya.

Sebelum menerima suatu penyiapan pengembangan, ubah pustaka bersama di dalam fixture terisolasi dan verifikasi pembacaan definisi baru maupun pembangunan ulang aplikasi. Build rilis yang berhasil saja tidak memverifikasi jalur sumber ini. Resident owner yang lebih lama masih bisa menggunakan kompiler definisi yang tidak kompatibel setelah pemutakhiran backend. Periksa `omnitron backend status` dan kualifikasikan jalur sumber owner tersebut; ganti hanya melalui transisi yang telah ditinjau agar beban kerja lainnya tetap terjaga.

## 13. Deploy dua database per stack {#13-two-database-deploy-per-stack}

**Kapan digunakan:** menjalankan dev + staging pada host yang sama tanpa tabrakan.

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

Kedua stack berjalan berdampingan. `omnitron stack start <project> dev` menjalankan stack dev; hal yang sama berlaku untuk staging. Keduanya tidak berbagi state apa pun.

## 14. Penerima webhook berdampingan dengan RPC {#14-webhook-receiver-alongside-rpc}

**Kapan digunakan:** berintegrasi dengan layanan pihak ketiga yang mengirim event (penyedia pembayaran, platform git, notifikasi SaaS).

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

Pola: **akui dengan cepat, kerjakan secara asinkron.** Pengirim webhook pihak ketiga menerapkan batas waktu yang ketat (sering kali 5 detik); merespons `200 OK` dalam hitungan milidetik menghindarkan Anda dari daftar coba ulang mereka.

## Lihat juga {#see-also}

- [Praktik terbaik](./best-practices.md) — pola yang muncul di semua resep
- [Konfigurasi](./configuration.md) — setiap opsi yang digunakan di sini
- [Infrastruktur](./infrastructure.md) — penyediaan (*provisioning*) deklaratif
- [Orkestrator](./orchestrator.md) — cara orkestrator menjalankan semua ini
