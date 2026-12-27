---
sidebar_position: 6
id: "id/titan/netron/multi-backend"
slug: "/id/docs/titan/netron/multi-backend"
title: "Beberapa Backend"
description: "Satu klien, banyak server — pool, failover, dan perutean tingkat metode."
locale: "id"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "e61d026b6660e6e3"
---

# Beberapa Backend {#multi-backend}

`MultiBackendClient` adalah klien Netron yang mendistribusikan permintaan ke beberapa server. Klien ini mengekspos antarmuka yang sama seperti klien backend tunggal; pemilihan backend dilakukan secara internal. Klien ini diekspor dari `@omnitron-dev/titan/netron/multi-backend`, dan bentuk opsinya adalah antarmuka `MultiBackendClientOptions` di `packages/titan/src/netron/multi-backend/types.ts`.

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

Gunakan saat Anda memiliki:

- **Replika baca.** Pembacaan *round-robin* di seluruh replika; penulisan diarahkan ke *primary*.
- **Backend ter-shard.** Rute berdasarkan kunci permintaan (ID pengguna, ID *tenant*).
- **Target failover.** Backend yang sehat melayani lalu lintas; backend yang tidak sehat dikeluarkan sementara, lalu kembali masuk saat *probe* berhasil.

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

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Jika panggilan gagal dan `failover` aktif (default), klien akan mencoba ulang pada backend lain (hingga `maxFailoverAttempts`, default 2).

## Strategi {#strategies}

Strategi penyeimbangan beban (*load-balancing*) adalah `LoadBalancingStrategy` (`LoadBalancingStrategy` di `types.ts`), yang diatur pada rute (`router.routes[].strategy`) atau sebagai `router.defaultStrategy` (default `round-robin`). Router mengirimkannya di `ServiceRouter.selectBackend`:

| Strategi             | Perilaku                                               |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Berputar melewati setiap backend secara merata (default) |
| `random`             | Memilih backend secara acak                            |
| `least-connections`  | Mengirim ke backend dengan koneksi aktif paling sedikit |
| `weighted`           | Ditujukan untuk pembobotan berdasarkan `BackendConfig.weight`, namun **saat ini kembali ke acak** — `selectWeighted` mendelegasikan ke `selectRandom` (`selectWeighted`) karena `weight` tidak disertakan pada status per-backend yang menjadi sumber pemilihan |

Keempat nilai tersebut adalah satu-satunya nilai yang diizinkan oleh tipe dan mekanisme pengiriman (*dispatch*). Tidak ada strategi `sticky`, `least-busy`, atau `primary`, serta tidak ada hook `stickyKey`/`sessionAffinity`. Semantik "primary/fallback" dinyatakan melalui daftar `backends` vs `fallback` pada rute (penanganan `backends`/`fallback` rute di `ServiceRouter`), bukan melalui nama strategi.

## Aturan perutean tingkat layanan {#service-level-routing-rules}

Perutean dicocokkan berdasarkan **nama layanan** (dengan wildcard `*`) — bukan berdasarkan metode. Konfigurasikan di bawah `router.routes`:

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

Sebuah rute menargetkan **id** backend. Id `fallback` akan dicoba ketika `backends` utama tidak tersedia. Untuk memisahkan pembacaan vs penulisan berdasarkan metode, ekspos keduanya sebagai layanan terpisah (misalnya `orders` dan `orders-read`) dan rutekan per layanan.

## Pemantauan kesehatan {#health-monitoring}

Opsi pemeriksaan kesehatan (*health-check*) merupakan kolom tingkat atas yang **datar** (`MultiBackendClientOptions` di `types.ts`), bukan objek `health` bersarang:

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Tidak ada kolom `timeoutMs` per pemeriksaan. Router menyaring setiap backend yang status `health`-nya `'unhealthy'` sebelum melakukan pemilihan (di `ServiceRouter`, sebelum pemilihan), sehingga backend yang tidak sehat keluar dari rotasi; pool terus melakukan *polling* terhadap backend tersebut dan memasukkannya kembali setelah jumlah keberhasilan berurutan memenuhi `healthyThreshold`.

## Failover {#failover}

`failover` adalah sebuah **boolean** (default `true`), bukan objek opsi, dan `maxFailoverAttempts` (default 2) membatasi jumlah percobaan ulang:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Loop failover (blok *catch* di dalam loop failover `MultiBackendClient`) mencoba ulang pada **semua** galat yang dilempar — tidak ada hook pengklasifikasi `retriableErrors`, sehingga blok *catch* tidak memeriksa galat sebelum mencoba ulang. Namun, loop tersebut akan melewati kandidat yang *circuit breaker*-nya terbuka (`isCircuitClosed`). Satu panggilan dapat menonaktifkan failover sepenuhnya melalui `hints.noFailover` per permintaan (`hints.noFailover`).

Untuk *isolasi* kegagalan, konfigurasikan **circuit breaker** (`circuitBreaker` di `types.ts`) — ini adalah mekanisme sebenarnya untuk melepaskan beban dari backend yang bermasalah. Mekanisme ini melacak kegagalan per backend dan bertransisi dari *closed* → *open* → *half-open* (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Hanya kegagalan di dalam `window` yang dihitung terhadap `threshold`; kegagalan yang lebih lama akan kedaluwarsa. Satu keberhasilan saat berada di kondisi *half-open* akan menutup sirkuit dan menghapus riwayatnya. Jadi pemutus sirkuit (*breaker*) mengukur *laju* kegagalan — tiga kegagalan dengan selang waktu satu menit pada jendela 60 detik tidak pernah bertemu dalam jendela yang sama, sehingga sirkuit tetap tertutup.

## Model koneksi {#connection-model}

Tidak ada pool koneksi berukuran tetap. `BackendPool` menyimpan satu `BackendClient` per id backend (`BackendPool`), dan setiap `BackendClient` menyimpan paling banyak satu transport — satu `HttpTransportClient` *atau* satu `WebSocketConnection` (`BackendClient`), yang dipilih oleh kolom `transport` milik backend. Opsi `pool: { min, max, idleTimeoutMs }` per backend bukanlah opsi yang valid.

## Observabilitas {#observability}

Lacak latensi per panggilan dan backend yang dipilih (bentuk metrik pastinya bergantung pada lapisan metrik Anda — bersifat ilustratif):

```typescript
metrics.histogram('rpc.duration_ms', {
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}).observe(duration);
```

Berguna untuk mendeteksi lalu lintas yang tidak seimbang, backend yang lambat, atau kejadian failover yang terlewat.

## Kapan tidak menggunakan MultiBackend {#when-not-to-use-multibackend}

- **Satu backend.** Hubungkan satu peer (`netron.connect(url)` → `queryInterface`) — lebih sederhana.
- **Perutean lintas wilayah.** Klien di satu wilayah yang merutekan permintaan lintas wilayah menambah latensi *round-trip* yang dapat disembunyikan dengan lebih baik oleh *load balancer* regional. Tempatkan logika multi-backend pada LB.
- **Sesi stateful.** Koneksi WebSocket membawa state sesi. Klien multi-backend dapat merutekan ulang di tengah sesi, yang merusak state tersebut. Untuk sesi stateful, sematkan ke satu backend.

## Anti-pola {#anti-patterns}

- **Merutekan seluruh layanan sibuk ke satu backend.** Rute yang menyematkan layanan bertrafik tinggi ke satu id backend menghilangkan pembagian beban. Berikan beberapa backend untuk layanan yang sibuk dengan `round-robin` / `least-connections`.
- **`unhealthyThreshold` yang terlalu agresif.** Menandai backend sebagai tidak sehat setelah satu kegagalan rentan terhadap gangguan sesaat (*noise*). Tiga (nilai default) adalah patokan awal yang baik; naikkan nilainya untuk jaringan yang sangat tidak stabil.
- **Mengandalkan failover untuk menutupi galat aplikasi.** Saat ini failover mencoba ulang pada galat apa pun, sehingga galat aplikasi yang deterministik akan dicoba ulang ke setiap backend dan tetap gagal. Utamakan *circuit breaker* untuk gangguan infrastruktur, dan jangan mengandalkan failover untuk menutupi galat kelas 4xx.
