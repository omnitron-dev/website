---
sidebar_position: 6
id: "id/titan/netron/multi-backend"
slug: "/id/docs/titan/netron/multi-backend"
title: "Klien Multi-Backend"
description: "Satu klien, banyak server — pool, failover, dan perutean tingkat metode."
locale: "id"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "a11b825b586ea5fd"
---

# Klien Multi-Backend {#multi-backend}

`MultiBackendClient` adalah klien Netron yang mendistribusikan permintaan ke
beberapa server. Klien ini mengekspos antarmuka yang sama seperti klien backend
tunggal; pemilihan backend dilakukan secara internal. Klien ini diekspor dari
`@omnitron-dev/titan/netron/multi-backend`, dan bentuk opsinya adalah antarmuka
`MultiBackendClientOptions` di
`packages/titan/src/netron/multi-backend/types.ts`.

```mermaid
flowchart LR
  Caller[Caller: users.findById]
  Client[MultiBackendClient]
  Router[ServiceRouter<br/>rule match]
  Pool[BackendPool<br/>health-aware]
  B1[backend-1]
  B2[backend-2]
  B3[backend-3]

  Caller --> Client --> Router
  Router -->|matched rule| Pool
  Pool -->|pick by strategy| B1
  Pool -.->|round-robin| B2
  Pool -.->|sticky / weighted| B3
  Pool -.->|fail → retry| Pool
```

Gunakan ketika Anda memiliki:

- **Replika baca.** Pembacaan round-robin di seluruh replika; penulisan
  diarahkan ke primer.
- **Backend ter-shard.** Merutekan berdasarkan kunci permintaan (ID pengguna, ID tenant).
- **Target failover.** Backend yang sehat melayani lalu lintas; yang tidak sehat
  dikeluarkan, lalu kembali masuk saat pemeriksaan berhasil.

## Contoh minimal {#the-minimal-example}

Setiap backend memerlukan `id` dan `url` yang unik:

```typescript
import { MultiBackendClient } from '@omnitron-dev/titan/netron/multi-backend';

const client = new MultiBackendClient({
  backends: [
    { id: 'api-1', url: 'http://api-1.internal' },
    { id: 'api-2', url: 'http://api-2.internal' },
    { id: 'api-3', url: 'http://api-3.internal' },
  ],
  // strategy is set per-route (see below), not at the top level.
});

// Connect before invoking (invoking while disconnected throws SERVICE_UNAVAILABLE).
await client.connect();

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Metode siklus hidup dan topologi pada `MultiBackendClient` mencakup `connect()`,
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `getMetrics()`, dan
`getBackendStatuses()`. Klien memancarkan event `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'`, dan
`'failover'`.

Jika panggilan gagal dan `failover` aktif (bawaan), klien mencoba lagi
pada backend lain (hingga `maxFailoverAttempts`, bawaan 2).

## Strategi {#strategies}

Strategi load-balancing adalah `LoadBalancingStrategy` (`LoadBalancingStrategy` di `types.ts`),
yang diatur pada rute (`router.routes[].strategy`) atau sebagai
`router.defaultStrategy` (bawaan `round-robin`). Router melakukan dispatch
berdasarkan strategi tersebut di `ServiceRouter.selectBackend`:

| Strategi             | Perilaku                                               |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Berputar melewati backend secara merata (bawaan)       |
| `random`             | Memilih backend secara acak                            |
| `least-connections`  | Mengirim ke backend dengan koneksi aktif paling sedikit |
| `weighted`           | Pemilihan acak berbobot menggunakan `BackendConfig.weight` (dibawa pada `BackendStatus.weight`; jika tidak diatur bawaannya `1`, nilai eksplisit `<= 0` menghentikan lalu lintas dengan bobot `0`, dan hanya jatuh kembali ke acak seragam jika total bobot `<= 0`) |

Keempat nilai tersebut adalah satu-satunya nilai yang diizinkan oleh tipe dan
dispatch. Tidak ada strategi `sticky`, `least-busy`, atau `primary`, serta tidak
ada hook `stickyKey`/`sessionAffinity`. Semantik "Primary/fallback" dinyatakan
melalui daftar `backends` vs `fallback` pada rute
(penanganan `backends`/`fallback` rute di `ServiceRouter`), bukan melalui nama strategi.

## Aturan perutean tingkat layanan {#service-level-routing-rules}

Perutean mencocokkan berdasarkan **nama layanan** (dengan wildcard `*`) — bukan
berdasarkan metode. Konfigurasikan di bawah `router.routes`:

```typescript
new MultiBackendClient({
  backends: [
    { id: 'primary',  url: '…primary'  },
    { id: 'replica1', url: '…replica1' },
    { id: 'replica2', url: '…replica2' },
  ],
  router: {
    routes: [
      { service: 'orders@*', backends: ['primary'], fallback: ['replica1', 'replica2'] },
      { service: 'reports@*', backends: ['replica1', 'replica2'], strategy: 'round-robin' },
    ],
    defaultBackends: ['primary'],
    defaultStrategy: 'round-robin',
  },
});
```

Sebuah rute menargetkan **id** backend. ID `fallback` dicoba saat
`backends` utama tidak tersedia. Atur `router.localityAware: true` dengan
`router.clientRegion` dan `BackendConfig.region` per backend untuk mengutamakan
backend lokal sebelum beralih lintas wilayah; teruskan `context.backendId` per
panggilan untuk memaksa perutean ke backend tertentu. Untuk memisahkan baca vs
tulis berdasarkan metode, ekspos keduanya sebagai layanan terpisah (misalnya
`orders` dan `orders-read`) dan rutekan per layanan.

## Pemantauan kesehatan {#health-monitoring}

Opsi pemeriksaan kesehatan adalah field tingkat atas yang **datar** (`MultiBackendClientOptions` di `types.ts`),
bukan objek `health` bersarang:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Tidak ada field `timeoutMs` per pemeriksaan. Router menyaring backend mana pun
yang `health`-nya bernilai `'unhealthy'` sebelum memilih
(di `ServiceRouter`, sebelum pemilihan), sehingga backend yang tidak sehat keluar
dari rotasi; pool terus melakukan polling terhadapnya dan backend tersebut akan
masuk kembali setelah `healthyThreshold` keberhasilan berturut-turut terpenuhi.

## Failover {#failover}

`failover` adalah **boolean** (bawaan `true`), bukan objek opsi,
dan `maxFailoverAttempts` (bawaan 2) membatasi jumlah percobaan ulang:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Loop failover (blok catch di dalam loop failover `MultiBackendClient`) mencoba ulang pada **semua**
error yang dilempar — tidak ada hook pengklasifikasi `retriableErrors`, sehingga
blok catch tidak memeriksa error sebelum mencoba lagi. Namun, blok ini akan
melewati kandidat yang circuit breaker-nya terbuka (`isCircuitClosed`). Satu
panggilan dapat memilih keluar dari failover sepenuhnya melalui
`hints.noFailover` per permintaan (`hints.noFailover`).

Untuk *isolasi* kegagalan, konfigurasikan **circuit breaker** (`circuitBreaker` di `types.ts`)
— inilah mekanisme sebenarnya untuk melepaskan backend yang bermasalah. Mekanisme
ini melacak kegagalan per backend dan bertransisi dari closed → open → half-open
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Hanya kegagalan di dalam `window` yang dihitung terhadap `threshold`; kegagalan
yang lebih lama akan kedaluwarsa. Keberhasilan saat berada dalam status half-open
menutup circuit dan menghapus riwayatnya. Jadi, breaker mengukur *laju*
kegagalan — tiga kegagalan yang berjarak satu menit satu sama lain dengan
jendela 60 detik tidak pernah bertepatan, dan circuit tetap tertutup.

## Model koneksi {#connection-model}

Tidak ada connection pool berukuran tetap. `BackendPool` menyimpan satu
`BackendClient` per id backend (`BackendPool`), dan setiap
`BackendClient` menyimpan paling banyak satu transport — satu
`HttpTransportClient` *atau* satu `WebSocketConnection`
(`BackendClient`), yang dipilih oleh field `transport` backend.
`pool: { min, max, idleTimeoutMs }` per backend bukanlah opsi yang sebenarnya.

## Observabilitas {#observability}

Lacak latensi per panggilan dan backend yang dipilih (bentuk metrik yang tepat
bergantung pada lapisan metrik Anda — bersifat ilustratif):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Berguna untuk mendeteksi lalu lintas yang tidak seimbang, backend yang lambat,
atau kejadian failover yang terlewat.

## Kapan tidak menggunakan MultiBackend {#when-not-to-use-multibackend}

- **Satu backend.** Hubungkan satu peer
  (`netron.connect(url)` → `queryInterface`) — lebih sederhana.
- **Perutean lintas wilayah.** Klien di satu wilayah yang merutekan lintas
  wilayah menambah latensi round-trip yang lebih baik disembunyikan oleh load
  balancer regional. Tempatkan logika multi-backend di LB.
- **Sesi stateful.** Koneksi WebSocket membawa state sesi.
  Klien multi-backend dapat merutekan ulang di tengah sesi, yang merusak
  state. Untuk sesi stateful, sematkan ke satu backend.

## Anti-pola {#anti-patterns}

- **Merutekan seluruh layanan yang padat ke satu backend.** Rute yang menyematkan
  layanan dengan lalu lintas tinggi ke satu id backend menghilangkan penyebaran
  beban. Berikan layanan yang sibuk beberapa backend dengan `round-robin` /
  `least-connections`.
- **`unhealthyThreshold` yang terlalu agresif.** Menandai backend tidak sehat
  setelah satu kegagalan rentan terhadap gangguan sesaat. Tiga (bawaan) adalah
  dasar yang baik; naikkan untuk jaringan yang sangat tidak stabil.
- **Mengandalkan failover untuk menutupi error aplikasi.** Failover saat ini
  mencoba ulang pada error apa pun, sehingga error aplikasi yang deterministik
  akan dicoba ulang terhadap setiap backend dan tetap gagal. Utamakan circuit
  breaker untuk gangguan infrastruktur, dan jangan mengandalkan failover untuk
  menutupi error kelas 4xx.
