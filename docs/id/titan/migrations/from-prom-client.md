---
sidebar_position: 4
id: "id/titan/migrations/from-prom-client"
slug: "/id/docs/titan/migrations/from-prom-client"
title: "Dari prom-client"
description: "Mengganti prom-client dengan titan-metrics."
locale: "id"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "db60f09de1f44c62"
---

# Dari prom-client {#from-prom-client}

Panduan ini ditujukan untuk aplikasi yang sudah menggunakan `prom-client` dan menginginkan instrumentasi dalam proses serta penyimpanan *time-series* dari Titan. `titan-metrics` memiliki registri sendiri; modul ini bukan pembungkus (*wrapper*) di sekitar `prom-client` ataupun implementasi pengganti langsung (*drop-in*) dari API-nya. Eksposisi teks bersifat opsional. Periksa nama metrik, satuan, batas *bucket*, label, dan semantik *counter* sebelum mengubah dasbor yang sudah ada.

## Sekilas {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (singleton yang disediakan DI) |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)` |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (set metrik berbeda) |
| Registri kustom per aplikasi              | Collector `appName`; label `app` eksplisit pada sampel kustom |
| (tanpa penyimpanan bawaan)                | Memori secara default; adaptor SQL + koneksi + skema untuk persistensi |
| (pembersihan manual)                      | `retention: { maxAge: '7d' }` (otomatis)       |
| (rute eksposisi manual)                   | Rute HTTP aplikasi; Netron RPC adalah protokol yang berbeda |

## Contoh konkret berdampingan {#a-side-by-side-concrete-example}

Misalkan saat ini Anda menginstrumentasi handler HTTP seperti ini:

```typescript
// prom-client
import { Counter, Histogram, register, collectDefaultMetrics }
  from 'prom-client';

collectDefaultMetrics();

const httpRequests = new Counter({
  name: 'http_requests_total',
  help: 'HTTP requests',
  labelNames: ['route', 'status'],
});

const httpDuration = new Histogram({
  name: 'http_request_duration_ms',
  help: 'HTTP latency (ms)',
  labelNames: ['route'],
  buckets:    [5, 25, 100, 500, 2500],
});

app.post('/orders', async (req, res) => {
  const end = httpDuration.startTimer({ route: '/orders' });
  try {
    const order = await orders.create(req.body);
    res.json(order);
    httpRequests.inc({ route: '/orders', status: '200' });
  } catch (e) {
    httpRequests.inc({ route: '/orders', status: '500' });
    throw e;
  } finally { end(); }
});

app.get('/metrics', async (_req, res) => {
  res.type(register.contentType).end(await register.metrics());
});
```

Contoh Titan mencatat *counter* secara eksplisit. Untuk pengukuran waktu metode,
gunakan `recordTyped('histogram', ...)` di sekitar operasi yang durasinya Anda butuhkan:

```typescript
// titan-metrics
import { Module, Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule, MetricsService, METRICS_SERVICE_TOKEN }
  from '@omnitron-dev/titan-metrics';

@Service('orders@1.0.0')
class OrdersService {
  constructor(
    @Inject(METRICS_SERVICE_TOKEN) private readonly metrics: MetricsService,
  ) {}

  @Public()
  async create(input: CreateOrder) {
    const order = await this.repo.create(input);
    // Custom metrics use recordTyped — there is no counter/histogram
    // option on @Metrics.
    this.metrics.recordTyped('counter', 'orders_processed_total', { app: 'orders-api', status: 'ok' }, 1);
    return order;
  }
}

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName:    'orders-api',
      collection: { enabled: true, process: true, system: false },
      storage:    { type: 'memory' },
    }),
  ],
  providers: [OrdersService],
})
class AppModule {}
```

:::note
`@Metrics()` hanya mencatat setelah instans ditautkan ke
`MetricsService` melalui `attachMetricsService(instance, service)` —
`forRoot()` tidak melakukannya untuk Anda. Jalur imperatif `recordTyped`
(menggunakan layanan yang diinjeksikan) bekerja tanpa konfigurasi tambahan.
:::

Jika Anda membutuhkan teks Prometheus mentah:

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Migrasi langkah demi langkah {#step-by-step-migration}

### 1. Pasang modul, pertahankan `prom-client` untuk sementara {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

Jangan hapus pemasangan `prom-client` dulu — Anda akan menghapusnya paling akhir.

### 2. Jalankan modul {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` menggantikan `collectDefaultMetrics()` —
RSS, heap, CPU, dan uptime. (*Event-loop lag* tidak tersedia secara bawaan; daftarkan
*gauge* sendiri jika Anda membutuhkannya.)

### 3. Migrasikan satu metrik pada satu waktu {#3-migrate-one-metric-at-a-time}

Untuk setiap *counter* / *gauge* / *histogram* yang ada, tulis padanannya
di Titan:

```typescript
// Before
const userCreated = new Counter({
  name: 'users_created_total',
  help: 'Users created',
  labelNames: ['source'],
});
userCreated.inc({ source: 'web' });

// After
metrics.recordTyped('counter', 'users_created_total', { app: 'my-service', source: 'web' }, 1);
```

`recordTyped` adalah API kanonis — API ini menjaga registri Prometheus
dan antrean riwayat dalam satu pemanggilan. Riwayat dapat di-query setelah *flush*;
label `app` kustom harus bersifat eksplisit. Riwayat *counter* berisi observasi yang dikirimkan,
bukan nilai kumulatif dari registri.

### 4. Migrasikan rute eksposisi {#4-migrate-the-exposition-route}

```typescript
// Before
app.get('/metrics', async (_req, res) => {
  res.type(register.contentType).end(await register.metrics());
});

// After (HTTP)
app.get('/metrics', async (_req, res) => {
  res.type('text/plain; version=0.0.4').end(await metrics.getPrometheusText());
});

// After (via Netron RPC — what the Omnitron console reads)
// MetricsRpcService (Netron service name 'OmnitronMetrics') is NOT
// auto-registered by the module — expose it yourself, constructing it
// with the injected MetricsService.
```

### 5. Hapus `prom-client` {#5-drop-prom-client}

Setelah semua `Counter` / `Gauge` / `Histogram` dihapus:

```bash
pnpm remove prom-client
```

## Konvensi penamaan {#naming-conventions}

`prom-client` menggunakan `snake_case`. **`titan-metrics` tidak
menormalisasi nama metrik** — `getPrometheusText()` mengeluarkan nama
persis seperti yang Anda daftarkan. Nama metrik Prometheus hanya boleh
berisi `[a-zA-Z0-9_:]`, sehingga nama bertitik seperti `users.created.total`
akan dikeluarkan apa adanya dan menghasilkan eksposisi yang **tidak valid**.

Gunakan `snake_case` di lokasi pemanggilan:

| Apa yang Anda catat      | Eksposisi Prometheus        |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

Kolektor bawaan sudah mengikuti aturan ini (`rpc_requests_total`,
`heap_used_bytes`, …); ikuti pola tersebut agar metrik kustom Anda dapat di-scrape dengan bersih.

## Label {#labels}

Saran yang sama seperti `prom-client`: jaga kardinalitas label tetap kecil.

- **Baik:** `tier`, `region`, `status`, `route`, `version`.
- **Buruk:** `userId`, `requestId`, `email` — setiap nilai akan membuat
  *time series* baru.

`titan-metrics` akan menerima label dengan kardinalitas tinggi tanpa menolak dan
backend penyimpanan Anda akan penuh. Kedisiplinan ada di lokasi
pemanggilan.

## Histogram {#histograms}

`prom-client` memungkinkan Anda mengatur *bucket* per histogram. Sebaliknya, `titan-metrics`
menerapkan satu set *bucket* **di seluruh registri**: `recordTyped('histogram',
…)` mencatat berdasarkan *bucket* yang dikonfigurasi pada registri (set default
kecuali registri dibuat dengan array `buckets` kustom) —
tidak ada argumen *bucket* per pemanggilan.

Lima hingga sepuluh *bucket* biasanya sudah tepat. Setiap *bucket* merupakan
*time-series* terpisah, jadi terlalu banyak *bucket* memiliki biaya nyata.

## Metrik bawaan {#default-metrics}

| `prom-client`                  | `titan-metrics`                            |
| ------------------------------ | ------------------------------------------ |
| `collectDefaultMetrics()`      | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (registri dikelola modul; tidak ada yang perlu diteruskan) |
| heap / RSS / CPU / uptime      | Disertakan melalui `collection.process`; diambil sampelnya pada `collection.interval` (default 5 detik). *Event-loop lag* / GC / FD tidak tersedia secara bawaan. |

## Persistensi — bagian yang tidak dilakukan `prom-client` {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` melakukan *flush* sampel ke backend penyimpanan pada irama yang
dapat dikonfigurasi melalui `storage.flushInterval` (default `5_000` ms). Hal ini memungkinkan
kueri dari dalam aplikasi Anda:

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

Kasus penggunaan:

- **Konsol operator** tanpa Prometheus.
- **Logika auto-degradasi** yang membaca metriknya sendiri.
- **Riwayat SQL bersama** dengan menyediakan `PostgresMetricsStorage` menggunakan
  koneksi Kysely dan skema milik aplikasi. `storage.type` bukan URL
  atau pengaturan replikasi armada otomatis.

Backend `'memory'` bersifat terbatas dan volatil. Backend ini tetap mengonsumsi CPU dan memori;
batas *ring*-nya tidak membatasi kardinalitas label pada registri independen.

## Apa yang berbeda {#whats-different}

- **Registri dan riwayat terpisah.** DI menyediakan layanan untuk modul;
  pemanggil juga dapat membuat instans `MetricsRegistry` independen. `appName`
  tidak membuat namespace registri atau melabeli ulang sampel kustom.
- **`recordTyped` sebagai pengganti builder bertipe.** Lebih ringkas,
  lebih sedikit objek yang perlu dideklarasikan sebelumnya, tetapi Anda kehilangan jaminan
  waktu kompilasi bahwa set label sesuai dengan deklarasi.
- **Dekorator `@Metrics()`** menginstrumentasi metode Netron secara otomatis dengan
  set tetap `rpc_requests_total` / `rpc_request_duration_seconds` /
  `rpc_errors_total`. Dekorator ini hanya menerima string label metode opsional
  dan memerlukan `attachMetricsService`. Dekorator ini hanya menulis metrik registri,
  bukan riwayat. `collection.rpc: true` tidak memasang dekorator atau middleware ini.

## Lihat juga {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — referensi lengkap
- [Praktik Terbaik / Observabilitas](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) —
  pengiriman *store-and-forward* untuk deployment offline/edge
