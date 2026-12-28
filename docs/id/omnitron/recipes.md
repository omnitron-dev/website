---
sidebar_position: 13
id: "id/omnitron/recipes"
slug: "/id/docs/omnitron/recipes"
title: "Resep"
description: "Solusi langkah demi langkah untuk pola multi-proses yang umum."
locale: "id"
canonicalId: "omnitron/recipes"
canonicalSha256: "39e272ea559e8a45"
---

# Resep {#recipes}

Pola siap salin dan adaptasi untuk bentuk operasional yang
sering berulang di produksi. Setiap resep menampilkan topologi, bentuk
`defineSystem` yang mewujudkannya, serta hal-hal yang
perlu diperhatikan.

Nama contoh di seluruh bagian bersifat generik: sesuaikan dengan
domain Anda.

## 1. Fan-in berbasis stream (ingest → aggregate → serve) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Kapan digunakan:** data real-time mengalir masuk dari banyak sumber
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

- **`collector`** — satu proses menampung seluruh koneksi WS eksternal
  dan menerbitkan tick mentah ke Redis stream. Instans tunggal
  (Anda tidak ingin N pod masing-masing membuka WS bursa yang sama).
- **`stream-aggregator`** — mengonsumsi stream, menghitung VWAP /
  roll-up per simbol, lalu menulis ke Postgres + cache. Instans
  tunggal dengan consumer group memungkinkan Anda melakukan penskalaan horizontal
  nanti dengan menambahkan lebih banyak instans.
- **`ohlcv-aggregator`** — pembuatan candle yang terikat CPU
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
  shutdown: { priority: 20, timeout: 15_000, drainConnections: true },
});
```

Melakukan drain dalam urutan dependensi terbalik: http berhenti menerima permintaan
terlebih dahulu, lalu ohlcv menyelesaikan candle yang sedang diproses, kemudian aggregator
menguras stream, dan terakhir collector menutup koneksi WS.

### Mengapa Redis stream (bukan pub/sub)? {#why-redis-streams-not-pubsub}

- **Durabilitas** — XADD bersifat persisten; subscriber dapat terputus dan
  melanjutkan dari id terakhir yang telah di-ack.
- **Consumer group** — beberapa pod aggregator dapat membagi pekerjaan
  dengan pengiriman minimal satu kali (at-least-once delivery).
- **Replay** — lakukan debug dengan menjalankan ulang aggregator dari
  id stream sebelumnya.

Pub/sub bersifat fire-and-forget — cocok untuk invalidasi cache, tetapi keliru
untuk data mentah yang tidak boleh hilang.

### Hal yang perlu diperhatikan {#gotchas}

- **Proses collector tunggal.** Jika Anda menskalakan collector menjadi `instances: 2`,
  keduanya akan menghubungi bursa yang sama — Anda akan terkena batas laju (rate limit)
  atau mendapatkan tick duplikat.
- **Penumpukan stream (backlog).** Jika aggregator tertinggal, XADD pada akhirnya
  akan gagal atau stream membengkak tanpa batas. Pantau panjang stream
  (`XLEN`) dan tetapkan batas pemangkasan `MAXLEN ~` pada produsen.
- **Konflik ID consumer-group saat rolling restart.** Gunakan ID
  consumer yang stabil agar rebalancing berjalan bersih. Omnitron menyuntikkan
  `OMNITRON_APP_NAME` (ditambah `OMNITRON_PROJECT` / `OMNITRON_STACK`
  dalam mode stack) ke setiap proses yang dikelola — turunkan ID consumer
  dari variabel tersebut alih-alih nilai acak per boot. (Tidak ada
  `OMNITRON_INSTANCE_ID` per instans; instans pool tidak dapat
  dialamatkan secara individual melalui env, yang menjadi alasan lain untuk
  tetap menjaga consumer stream sebagai instans tunggal di sini.)

## 2. Worker pool terikat CPU dengan penyeimbangan P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Kapan digunakan:** jalur permintaan yang membutuhkan pekerjaan CPU berat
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

Penyeimbang beban orkestrator menggunakan **power-of-two-choices**:
memilih 2 worker secara acak, lalu mengirimkan ke worker yang bebannya lebih ringan. Murah untuk
dikomputasi, keseimbangannya mendekati optimal — mengungguli round-robin saat beban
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
  memilih worker mana saja — jika suatu permintaan menyimpan state di memori worker
  untuk permintaan berikutnya, hasilnya akan tidak konsisten.
- **Boot yang berat per worker.** N fork berarti N salinan dari setiap
  modul dalam proses — Sharp / Tensorflow / dll. memakan RAM
  secara proporsional. Tentukan ukuran `instances` secara tepat.
- **`topology.access` bersifat wajib.** Tanpanya, `queryInterface`
  pada layanan worker tidak mengembalikan apa pun — proses http
  secara diam-diam beralih ke pengerjaan di dalam prosesnya sendiri dan Anda akan heran mengapa
  pool tetap menganggur.

## 3. Pekerjaan yang dipicu scheduler dan dikirim ke pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Kapan digunakan:** pekerjaan CPU berkala (pembuatan candle malam hari,
rollup laporan, pemanasan awal cache).

### Topologi {#topology-2}

Scheduler berjalan di proses http (atau proses apa pun yang selalu
aktif); scheduler mengirimkan pekerjaan ke pool saudara melalui `topology`.

```typescript
// In the http process (which holds the scheduler):
@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron('0 */5 * * * *')                            // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron('0 0 * * * *')                              // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` diimpor dari `@omnitron-dev/titan-scheduler` (paket
terpisah dari dekorator inti `@omnitron-dev/titan`).
Bentuk 6-kolom yang ditampilkan di sini mencakup kolom detik di bagian awal;
bentuk standar 5-kolom juga dapat digunakan.

Polanya: **proses yang selalu aktif memegang jadwal; pool mengeksekusi
pekerjaan.** Menjaga event loop http tetap responsif (proses ini hanya
mengirimkan tugas) dan pool tetap terisolasi dari lalu lintas permintaan.

### Hal yang perlu diperhatikan — `instances > 1` pada host scheduler {#gotcha--instances--1-on-the-scheduler-host}

Jika proses http sendiri berjalan sebagai pool (`instances: 4`),
`@Cron` akan terpicu 4× per tick. Pilih salah satu:

- Jalankan scheduler dalam proses instans tunggal khusus, atau
- Gunakan `titan-scheduler.persistence` dengan kunci terdistribusi sehingga hanya
  satu instans yang terpicu per tick.

## 4. Aplikasi WebSocket realtime berdampingan dengan HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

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

Satu proses melayani kedua transport; klien dapat menggunakan mana saja
yang sesuai dengan pola sesinya. Gateway merutekan `/api/realtime/`
ke `:3005` dan `/ws/` ke `:3006`.

### Cuplikan konfigurasi gateway {#gateway-snippet}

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

`proxy_read_timeout 7d` memungkinkan koneksi berumur panjang bertahan
saat gateway idle.

### Hal yang perlu diperhatikan {#gotchas-2}

- **Autentikasi pada WS** hanya berjalan pada **permintaan upgrade**. Menutup
  dan membuka kembali WS setelah rotasi token adalah pola yang paling aman —
  jangan mencoba melakukan autentikasi ulang pada socket yang sedang aktif.
- **Sticky session** saat menskalakan realtime ke beberapa pod.
  Gunakan sticky LB atau rutekan berdasarkan hash user-id.
- **Jangan berbagi port `realtime` dan `http` antar pod.** WS
  harus mendarat di pod yang memegang socket pengguna tersebut.

## 5. Pipeline deposit / settlement multi-langkah {#5-multi-step-deposit--settlement-pipeline}

**Kapan digunakan:** alur kerja yang menjangkau beberapa proses /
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
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },
```

Worker bersifat `critical: false` — ketidakhadirannya tidak menjatuhkan
daemon. Deposit yang gagal muncul melalui metrik dan dicoba ulang pada polling
berikutnya.

### Mengapa memisahkan proses worker? {#why-a-separate-worker-process}

- **Isolasi crash.** Entri mempool yang bermasalah hanya mematikan worker,
  bukan permukaan http.
- **Observabilitas independen.** Log worker dapat difilter secara
  terpisah; metrik diberi tag per worker.
- **Kebebasan restart.** `omnitron restart deposit-worker` me-restart
  worker tanpa menurunkan API.

## 6. Penyimpanan objek dengan transformasi gambar {#6-object-storage-with-image-transforms}

**Kapan digunakan:** layanan apa pun yang menyajikan media unggahan pengguna,
dan menerapkan transformasi sesuai permintaan (ubah ukuran, konversi format,
watermark).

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

### Rute kustom berdampingan dengan RPC {#custom-route-alongside-rpc}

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
  secara eksplisit memanggil `assertAccess('read')`. Jangan abaikan hal ini —
  sejarah penuh dengan rute "pratinjau publik" yang membocorkan
  data pribadi.
- **`maxRequestSize: '10gb'`** adalah salah satu dari sedikit tempat di mana
  nilai default Node tidak realistis. Tetapkan secara eksplisit.
- **Streaming responsnya.** Jangan melakukan buffer gambar hasil transformasi ke
  memori; alirkan (pipe) langsung ke `Response.body`.

## 7. Isolasi data per-tenant melalui RLS {#7-per-tenant-data-isolation-via-rls}

**Kapan digunakan:** SaaS multi-tenant di mana satu instans Postgres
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
— sehingga kebijakan diterapkan secara seragam baik panggilan
datang melalui http, websocket, maupun antar-layanan.

### Melewati RLS untuk operasi admin {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` sengaja dibuat mencolok — dekorator ini terlihat jelas dalam diff
tinjauan kode. Cari dekorator ini saat melakukan audit.

## 8. Mode pemeliharaan dengan hot-reload {#8-hot-reloadable-maintenance-mode}

**Kapan digunakan:** waktu henti terjadwal, respons darurat, atau
degradasi bertahap.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Untuk jendela pemeliharaan yang dikelola stack, gunakan perintah pemeliharaan stack
bawaan (atau terbitkan `[{ "path": "/", "deny": 503 }]` melalui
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

Tanpa restart daemon, tanpa konfigurasi ulang LB, perubahan berlaku seketika.

## 9. Konsol operator melalui perutean onion {#9-onion-routed-operator-console}

**Kapan digunakan:** permukaan operator sensitif (aplikasi web admin,
dasbor insiden) yang tidak boleh memiliki DNS publik / TLS.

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

`omnitron tor` mencetak alamat `.onion` setelah kontainer
tor selesai bootstrap (biasanya 30–90 detik). Kunci disimpan dalam
volume persisten; alamat yang sama tetap bertahan setelah restart.

Pertahanan berlapis — bukan pengganti RBAC, namun sepenuhnya menghilangkan
permukaan operator dari pemindaian publik.

## 10. Mesh proses intra-aplikasi melalui topologi {#10-cross-app-service-mesh-via-topology}

**Kapan digunakan:** memecah satu aplikasi menjadi proses-proses khusus (misalnya,
proses gateway HTTP dan worker pool yang diskalakan) yang saling memanggil
layanan Netron tanpa URL atau port manual.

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

Di balik layar, Omnitron membuat namespace Netron privat dan socket Unix
(`rpc.sock`) untuk peluncuran aplikasi ini. Proses `http` mendapatkan
proxy dengan penyeimbangan beban yang disuntikkan melalui DI di bawah `createToken('topology:PriceFeed')`.

:::note{title="Batasan aplikasi"}
`topology.expose` dan `topology.access` hanya me-resolve **di dalam satu
peluncuran aplikasi** (`ApplicationTopology` mengisolasi bus masing-masing aplikasi —
lihat [isolasi layanan aplikasi](./topology.md#application-service-isolation)).
Untuk memanggil layanan yang di-host oleh aplikasi *berbeda*, hubungkan secara eksplisit melalui
endpoint HTTP/WebSocket Netron yang dikonfigurasi (`netron.connect(...)`) atau bagikan
data melalui infrastruktur.
:::

## 11. Basis data per-aplikasi dengan infrastruktur bersama {#11-per-app-database-with-shared-infrastructure}

**Kapan digunakan:** aplikasi yang membutuhkan isolasi data tanpa
pembengkakan infrastruktur.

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
satu kontainer Postgres, membuat basis data `ledger` dan basis data `media`
di dalamnya, lalu menyuntikkan `DATABASE_URL` per-aplikasi dengan
nama basis data yang tepat.

Setiap aplikasi membaca `DATABASE_URL` miliknya dari env dan tidak tahu bahwa aplikasi
lainnya ada. Pencadangan dapat menargetkan satu basis data tanpa menyentuh
basis data lainnya.

## 12. Hot-reload pengembangan dengan dependensi workspace bersama {#12-dev-hot-reload-with-shared-workspace-deps}

**Kapan digunakan:** monorepo yang aplikasi dan pustaka bersamanya dikembangkan
dari source secara bersamaan.

Gunakan titik masuk source, dengan jalur relatif terhadap konfigurasi proyek:

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

Di `omnitron.stacks.json`:

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

Kompiler bootstrap dan bundler aplikasi harus menggunakan kebijakan resolusi paket
yang sama. Titik masuk workspace TypeScript termasuk dalam graf impor yang
dikompilasi, termasuk impor relatif dan dekoratornya. Paket yang telah dikompilasi
dan modul bawaan Node tetap bersifat eksternal. Esbuild kemudian memantau perubahan
pada source workspace yang diimpor dan membangun ulang aplikasi yang terdampak;
tidak diperlukan watcher pustaka kedua untuk paket yang mengekspor source.

Pustaka bersama tetap memegang kepemilikan atas dependensinya. Jika pustaka
tersebut mengimpor paket terkompilasi yang hanya dideklarasikan di pustaka itu,
build runtime harus mempertahankan resolusi dan versi yang persis sama. Aplikasi
tidak perlu mengulang dependensi tersebut hanya agar entry pengembangan yang
di-bundle dapat dimuat. Build lokal yang dihasilkan berpindah bersama instalasi
workspace; arsip rilis menggunakan dependency closure yang diverifikasi secara
independen.

Aplikasi bootstrap menggunakan graf impor ini. `watch.directory`, `watch.include`,
dan `watch.ignore` mengonfigurasi watcher sistem berkas untuk aplikasi berbasis
perintah; menambahkan direktori di sana tidak memperluas graf impor aplikasi
bootstrap. Paket yang hanya mengekspor `dist` adalah dependensi terkompilasi:
mengedit `src`-nya yang tidak diimpor tidak dapat secara otomatis membangun ulang
konsumennya.

Sebelum menyetujui penyiapan pengembangan, ubah pustaka bersama dalam fixture
terisolasi dan verifikasi pembacaan definisi baru sekaligus pembangunan ulang
aplikasi. Build rilis yang berhasil saja tidak memverifikasi jalur source ini.
Owner residen yang lebih lama masih dapat menggunakan kompiler definisi yang tidak
kompatibel setelah pemutakhiran backend. Periksa `omnitron backend status` dan
kualifikasikan jalur source owner tersebut; ganti hanya melalui transisi yang
telah ditinjau yang mempertahankan beban kerja lainnya.

## 13. Deploy dua basis data per stack {#13-two-database-deploy-per-stack}

**Kapan digunakan:** menjalankan dev + staging pada host yang sama tanpa
bentrok.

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

Kedua stack berjalan berdampingan. `omnitron stack start <project> dev`
menjalankan stack dev; hal yang sama berlaku untuk staging. Keduanya tidak berbagi state.

## 14. Penerima webhook bersama RPC {#14-webhook-receiver-alongside-rpc}

**Kapan digunakan:** berintegrasi dengan layanan pihak ketiga yang mengirimkan
event (penyedia pembayaran, platform git, notifikasi SaaS).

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

Pola: **akui dengan cepat, kerjakan secara asinkron.** Pengirim webhook pihak
ketiga melakukan timeout secara agresif (sering kali 5 dtk); merespons `200 OK`
dalam hitungan milidetik membuat Anda terhindar dari daftar percobaan ulang mereka.

## Lihat juga {#see-also}

- [Praktik terbaik](./best-practices.md) — pola yang muncul
  di semua resep
- [Konfigurasi](./configuration.md) — setiap opsi yang digunakan di sini
- [Infrastruktur](./infrastructure.md) — provisi deklaratif
- [Orkestrator](./orchestrator.md) — cara orkestrator menjalankan semua ini
