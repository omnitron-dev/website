---
sidebar_position: 6
id: "id/titan/netron/multi-backend"
slug: "/id/docs/titan/netron/multi-backend"
title: "Klien Multi-Backend"
description: "Satu klien, banyak server — pool, failover, perutean tingkat metode."
locale: "id"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "41bf6f735bdfec3f"
---

# Klien Multi-Backend {#multi-backend}

`MultiBackendClient` adalah klien Netron yang mendistribusikan permintaan ke beberapa
server. Klien ini mengekspos antarmuka yang sama dengan klien backend tunggal;
pemilihan backend ditangani secara internal. Klien ini diekspor dari
`@omnitron-dev/titan/netron/multi-backend`, dan bentuk opsinya adalah
antarmuka `MultiBackendClientOptions` di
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

Gunakan saat Anda memiliki:

- **Replika baca.** Bacaan *round-robin* di seluruh replika; penulisan
  diarahkan ke server utama.
- **Backend terpartisi (*sharded*).** Arahkan berdasarkan kunci permintaan (ID pengguna, ID tenant).
- **Target failover.** Backend yang sehat melayani lalu lintas; backend
  yang tidak sehat dikeluarkan, lalu kembali masuk saat pemeriksaan (*probe*) berhasil.

## Contoh minimal {#the-minimal-example}

Setiap backend memerlukan `id` yang unik dan `url`:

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

Metode siklus hidup dan topologi pada `MultiBackendClient` meliputi `connect()`,
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`,
`getMetrics()`, dan `getBackendStatuses()` (setiap `BackendStatus` mengekspos `draining`
dan `inFlight`). Klien memancarkan event `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'`, dan
`'failover'`.

Secara default, setiap pemanggilan (termasuk pemanggilan melalui `client.service<T>()`) melakukan
**satu percobaan** bahkan ketika `failover` bernilai `true`. Failover hanya berjalan ketika
`failover: true` **dan** pemanggilan individual memilih untuk ikut serta dengan `hints: { idempotent: true }`
(tanpa `hints.noFailover: true`), hingga `maxFailoverAttempts` (default 2).

## Strategi {#strategies}

Strategi penyeimbangan beban adalah `LoadBalancingStrategy` (`LoadBalancingStrategy` di `types.ts`),
yang diatur pada rute (`router.routes[].strategy`) atau sebagai
`router.defaultStrategy` (default `round-robin`). Router mengirimkannya
berdasarkan strategi tersebut di `ServiceRouter.selectBackend`:

| Strategi             | Perilaku                                               |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Bergantian melewati backend secara merata (default)    |
| `random`             | Memilih backend secara acak                            |
| `least-connections`  | Mengirim ke backend dengan koneksi aktif paling sedikit |
| `weighted`           | Pemilihan acak berbobot menggunakan `BackendConfig.weight` (dibawa pada `BackendStatus.weight`; jika tidak disetel default-nya `1`, nilai eksplisit `<= 0` mengosongkan lalu lintas dengan bobot `0`, dan hanya jatuh kembali ke acak seragam jika total bobot `<= 0`) |

Keempat nilai tersebut adalah satu-satunya nilai yang diizinkan oleh tipe dan pengiriman.
Tidak ada strategi `sticky`, `least-busy`, atau `primary`, dan tidak ada
hook `stickyKey`/`sessionAffinity`. Semantik "primary/fallback" dinyatakan melalui
daftar `backends` vs `fallback` pada rute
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

Sebuah rute menargetkan **id** backend. Id `fallback` dicoba ketika
`backends` utama tidak tersedia; jika daftar utama dan fallback pada rute eksplisit habis,
hasilnya mengembalikan `null` alih-alih beralih ke `defaultBackends`.
Atur `router.localityAware: true` dengan `router.clientRegion` dan
`BackendConfig.region` per backend untuk mengutamakan backend lokal sebelum beralih lintas
wilayah. Mengirimkan `context.backendId` saja menyatakan **preferensi** dalam
daftar izin (*allowlist*) rute; gabungkan `context.backendId` dengan `hints: { noFailover: true }`
untuk mewajibkan backend tersebut secara ketat (gagal sebelum pengiriman jika tidak tersedia). Untuk memisahkan pembacaan vs
penulisan berdasarkan metode, ekspos keduanya sebagai layanan terpisah (misalnya `orders` dan
`orders-read`) dan lakukan perutean per layanan.

## Pemantauan kesehatan {#health-monitoring}

Opsi pemeriksaan kesehatan adalah field tingkat atas yang **datar (*flat*)** (`MultiBackendClientOptions` di `types.ts`),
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

Tidak ada field `timeoutMs` per pemeriksaan. Router menyaring setiap
backend yang nilai `health`-nya `'unhealthy'` sebelum memilih
(di `ServiceRouter`, sebelum pemilihan), sehingga backend yang tidak sehat keluar dari
rotasi; pool terus melakukan polling terhadapnya dan backend tersebut akan masuk kembali setelah
`healthyThreshold` keberhasilan berturut-turut terpenuhi.

## Failover {#failover}

`failover` adalah **boolean** (default `true`), bukan objek opsi,
dan `maxFailoverAttempts` (default 2) membatasi percobaan ulang tambahan:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Failover bersifat opt-in per pemanggilan dan diklasifikasikan berdasarkan error.** Setiap pemanggilan (termasuk
proxy dari `client.service<T>()`) melakukan **satu percobaan secara default**. Failover
hanya terjadi ketika:

1. `failover: true` dan `maxFailoverAttempts > 0` pada klien.
2. Pemanggilan menyertakan `hints: { idempotent: true }` dan **tidak** menyetel `hints.noFailover: true`.
3. Kegagalan berupa `TitanError` yang dapat dicoba ulang (`error.isRetryable()`) dengan `retryDelayFloorMs(error) === 0` — penolakan autentikasi HTTP `401`/`403` dan respons yang membawa penundaan `Retry-After` bukan nol tidak pernah melakukan failover, serta `401`/`403` atau pembatalan oleh pemanggil (`hints.signal`) tidak memicu circuit breaker maupun penghitung kegagalan backend.

Semua perutean, listener failover, dan percobaan berbagi satu batas waktu (*deadline*) ujung-ke-ujung
yang dibatasi oleh batas waktu pemanggilan induk mana pun dan `min(client.timeout, hints.timeout)`
(berikan `hints.signal` untuk pembatalan oleh pemanggil). Permintaan POST HTTP `/netron/invoke` langsung
memberlakukan `redirect: 'error'`.

### Draining dan inspeksi kegagalan {#draining-and-failure-inspection}

Atur `draining: true` pada `BackendConfig` atau panggil
`client.setBackendDraining(backendId, true)` untuk mengecualikan backend dari perutean
baru (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter`, dan
`BackendClient.invoke` langsung) sambil menjaga probe kesehatan tetap aktif dan membiarkan
pemanggilan yang sedang berlangsung selesai (`BackendStatus.draining` dan `BackendStatus.inFlight`).
`removeBackend(id)` melakukan drain terhadap backend terlebih dahulu dan membersihkan status router/circuit-breaker
secara sinkron pada `backendRemoved`.

Untuk memeriksa bukti pengiriman lokal pada pemanggilan yang gagal, teruskan error ke
`getBackendCallFailure(error)` dari `@omnitron-dev/titan/netron/multi-backend`:

```typescript
import {
  getBackendCallFailure,
  type BackendCallFailure,
} from '@omnitron-dev/titan/netron/multi-backend';

export function describeFailure(error: unknown): BackendCallFailure | undefined {
  // { outcome: 'not-sent' | 'rejected' | 'unknown', cancelled: boolean, backendId?: string }
  return getBackendCallFailure(error);
}
```

Untuk *isolasi* kegagalan, konfigurasikan **circuit breaker** (`circuitBreaker` di `types.ts`)
— inilah mekanisme sebenarnya untuk melepaskan backend yang bermasalah. Mekanisme ini melacak
kegagalan per backend dan beralih dari closed → open → half-open
(`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Hanya kegagalan di dalam `window` yang dihitung terhadap `threshold`; kegagalan yang lebih lama akan
kedaluwarsa. Keberhasilan saat berstatus half-open menutup sirkuit dan membersihkan
riwayat. Jadi breaker mengukur *laju* kegagalan — tiga kegagalan yang berjarak
satu menit dengan jendela 60 detik tidak pernah berimpitan, dan sirkuit tetap
tertutup.

## Model koneksi {#connection-model}

Tidak ada connection pool berukuran tetap. `BackendPool` menyimpan satu
`BackendClient` per id backend (`BackendPool`), dan setiap
`BackendClient` menyimpan paling banyak satu transport — satu
`HttpTransportClient` *atau* satu `WebSocketConnection`
(`BackendClient`), yang dipilih oleh field `transport` milik backend.
Opsi `pool: { min, max, idleTimeoutMs }` per backend bukanlah opsi yang nyata.

## Observabilitas {#observability}

Lacak latensi per pemanggilan dan backend yang dipilih (bentuk metrik pastinya
bergantung pada lapisan metrik Anda — bersifat ilustratif):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Berguna untuk menangkap lalu lintas yang tidak seimbang, backend yang lambat, atau
kejadian failover yang terlewat.

## Kapan tidak menggunakan MultiBackend {#when-not-to-use-multibackend}

- **Satu backend.** Hubungkan satu peer
  (`netron.connect(url)` → `queryInterface`) — lebih sederhana.
- **Perutean lintas wilayah.** Klien di satu wilayah yang merutekan lintas
  wilayah menambah latensi pulang-pergi (*round-trip*) yang lebih baik disembunyikan
  oleh load balancer regional. Tempatkan logika multi-backend pada LB.
- **Sesi stateful.** Koneksi WebSocket membawa state sesi.
  Klien multi-backend dapat merutekan ulang di tengah sesi, yang merusak
  state. Untuk sesi stateful, sematkan (*pin*) ke satu backend.

## Anti-pola {#anti-patterns}

- **Merutekan seluruh layanan sibuk ke satu backend.** Rute yang menyematkan
  layanan bertrafik tinggi ke satu id backend menghilangkan penyebaran beban. Berikan
  beberapa backend pada layanan yang sibuk dengan `round-robin` /
  `least-connections`.
- **`unhealthyThreshold` yang terlalu agresif.** Menandai backend tidak sehat
  setelah satu kali kegagalan rentan terhadap gangguan sesaat. Tiga (nilai default) adalah titik awal yang baik;
  naikkan nilainya untuk jaringan yang sangat tidak stabil.
- **Menyetel `hints.idempotent: true` pada penulisan yang memiliki efek samping.** Failover
  hanya mencoba ulang pemanggilan yang ditandai `idempotent: true` dan melewati respons `401`/`403` serta
  `Retry-After`; khususkan `idempotent: true` secara ketat untuk pembacaan atau
  penulisan berkunci idempotensi, dan periksa `getBackendCallFailure(error)` ketika
  `outcome === 'unknown'` sebelum mencoba ulang suatu mutasi.
