---
sidebar_position: 6
id: "id/titan/netron/multi-backend"
slug: "/id/docs/titan/netron/multi-backend"
title: "Klien Multi-Backend"
description: "Satu klien, banyak server — pool, failover, dan perutean tingkat metode."
locale: "id"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "180e046dab0a9da1"
---

# Klien Multi-Backend {#multi-backend}

`MultiBackendClient` adalah klien Netron yang mendistribusikan permintaan ke beberapa
server. Klien ini mengekspos antarmuka yang sama dengan klien single-backend; pemilihan
backend dilakukan secara internal. Klien ini diekspor dari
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
  Pool -.->|least-connections / weighted| B3
  Pool -.->|fail → retry| Pool
```

Gunakan ketika Anda memiliki:

- **Replika baca (read replicas).** Pembacaan secara round-robin di seluruh replika; penulisan menuju
  ke primary.
- **Backend ter-shard.** Rutekan berdasarkan kunci permintaan (ID pengguna, ID tenant).
- **Target failover.** Backend yang sehat melayani lalu lintas; backend yang tidak
  sehat dikeluarkan, lalu masuk kembali ketika probe berhasil.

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

Metode siklus hidup dan topologi pada `MultiBackendClient` mencakup `connect()`,
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`,
`getMetrics()`, dan `getBackendStatuses()` (setiap `BackendStatus` mengekspos `draining`
dan `inFlight`). Klien memancarkan event `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'`, dan
`'failover'`.

Secara default, setiap panggilan (termasuk panggilan melalui `client.service<T>()`) melakukan
**satu kali percobaan** meskipun `failover` bernilai `true`. Failover hanya berjalan ketika
`failover: true` **dan** masing-masing panggilan mengaktifkannya dengan `hints: { idempotent: true }`
(tanpa `hints.noFailover: true`), hingga `maxFailoverAttempts` (default 2).

## Strategi {#strategies}

Strategi penyeimbangan beban adalah `LoadBalancingStrategy` (`LoadBalancingStrategy` di `types.ts`),
yang diatur pada rute (`router.routes[].strategy`) atau sebagai
`router.defaultStrategy` (default `round-robin`). Router mengirimkannya
di `ServiceRouter.selectBackend`:

| Strategi             | Perilaku                                               |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Menggiliri backend secara merata (default)             |
| `random`             | Memilih backend secara acak                            |
| `least-connections`  | Mengirim ke backend dengan koneksi aktif paling sedikit |
| `weighted`           | Pemilihan acak berbobot menggunakan `BackendConfig.weight` (dibawa oleh `BackendStatus.weight`; jika tidak diatur default-nya `1`, nilai eksplisit `<= 0` mengosongkan lalu lintas dengan bobot `0`, beralih ke acak seragam hanya jika total bobot `<= 0`) |

Keempat nilai tersebut adalah satu-satunya nilai yang diizinkan oleh tipe dan dispatch. Tidak
ada strategi `sticky`, `least-busy`, atau `primary`, dan tidak ada
hook `stickyKey`/`sessionAffinity`. Semantik "Primary/fallback" dinyatakan
melalui daftar `backends` vs `fallback` milik sebuah rute
(penanganan `backends`/`fallback` rute di `ServiceRouter`), bukan nama strategi.

## Aturan perutean tingkat layanan {#service-level-routing-rules}

Perutean mencocokkan berdasarkan **nama layanan** (dengan wildcard `*`) — bukan pada
metode. Konfigurasikan di bawah `router.routes`:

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

Sebuah rute menargetkan **id** backend. ID `fallback` dicoba ketika
`backends` utama tidak tersedia; menghabiskan daftar utama dan fallback dari rute
eksplisit akan mengembalikan `null` alih-alih kembali ke `defaultBackends`.
Atur `router.localityAware: true` bersama `router.clientRegion` dan `BackendConfig.region`
per-backend untuk mengutamakan backend lokal sebelum beralih ke lintas
wilayah. Mengirim `context.backendId` saja menyatakan sebuah **preferensi** di dalam
daftar izin (allowlist) rute; gabungkan `context.backendId` dengan `hints: { noFailover: true }`
untuk mewajibkan backend tersebut secara ketat (gagal sebelum dispatch jika tidak tersedia). Untuk memisahkan pembacaan vs
penulisan berdasarkan metode, ekspos keduanya sebagai layanan terpisah (misalnya `orders` dan
`orders-read`) dan rutekan per layanan.

## Pemantauan kesehatan {#health-monitoring}

Opsi pemeriksaan kesehatan adalah bidang tingkat atas yang **datar** (`MultiBackendClientOptions` di `types.ts`),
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

Tidak ada bidang `timeoutMs` per pemeriksaan. Router memfilter
backend mana pun yang `health`-nya `'unhealthy'` sebelum memilih
(di `ServiceRouter`, sebelum pemilihan), sehingga backend yang tidak sehat keluar dari
rotasi; pool terus melakukan polling terhadapnya dan backend tersebut masuk kembali setelah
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

**Failover bersifat opt-in per panggilan dan diklasifikasikan berdasarkan error.** Setiap pemanggilan (termasuk
proksi dari `client.service<T>()`) melakukan **satu kali percobaan secara default**. Failover
hanya terjadi ketika:

1. `failover: true` dan `maxFailoverAttempts > 0` pada klien.
2. Panggilan meneruskan `hints: { idempotent: true }` dan **tidak** mengatur `hints.noFailover: true`.
3. Kegagalan berupa `TitanError` yang dapat dicoba ulang (`error.isRetryable()`) dengan `retryDelayFloorMs(error) === 0` — penolakan autentikasi HTTP `401`/`403` dan respons yang membawa jeda `Retry-After` non-nol tidak pernah melakukan failover, serta `401`/`403` atau pembatalan pemanggil (`hints.signal`) tidak memicu circuit breaker maupun penghitung kegagalan backend.

Semua perutean, listener failover, dan percobaan berbagi satu tenggat waktu end-to-end
yang dibatasi oleh tenggat waktu pemanggilan induk dan `min(client.timeout, hints.timeout)`
(teruskan `hints.signal` untuk pembatalan pemanggil). POST HTTP `/netron/invoke` langsung
memberlakukan `redirect: 'error'`.

### Pengosongan dan inspeksi kegagalan {#draining-and-failure-inspection}

Atur `draining: true` pada `BackendConfig` atau panggil
`client.setBackendDraining(backendId, true)` untuk mengecualikan backend dari perutean
baru (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter`, dan
`BackendClient.invoke` langsung) sambil menjaga probe kesehatan tetap aktif dan membiarkan
panggilan yang sedang berjalan selesai (`BackendStatus.draining` dan `BackendStatus.inFlight`).
`removeBackend(id)` mengosongkan backend terlebih dahulu dan membersihkan status router/circuit-breaker
secara sinkron pada `backendRemoved`.

Untuk memeriksa bukti dispatch lokal pada setiap panggilan yang gagal, teruskan error ke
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
— ini adalah mekanisme sebenarnya untuk melepaskan backend yang bermasalah. Fitur ini melacak
kegagalan per-backend dan bertransisi dari closed → open → half-open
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
riwayat. Jadi breaker mengukur *laju* kegagalan — tiga kegagalan dengan selisih
satu menit pada jendela 60 detik tidak pernah berimpitan, dan sirkuit tetap
tertutup.

## Model koneksi {#connection-model}

Tidak ada pool koneksi berukuran tetap. `BackendPool` menampung satu
`BackendClient` per ID backend (`BackendPool`), dan setiap
`BackendClient` menampung paling banyak satu transport — sebuah
`HttpTransportClient` tunggal *atau* sebuah `WebSocketConnection` tunggal
(`BackendClient`), yang dipilih oleh bidang `transport` backend.
`pool: { min, max, idleTimeoutMs }` per-backend bukanlah opsi yang sebenarnya.

## Observabilitas {#observability}

Lacak latensi per panggilan dan backend yang dipilih (bentuk metrik pastinya
bergantung pada lapisan metrik Anda — sebagai ilustrasi):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Berguna untuk mendeteksi lalu lintas yang tidak seimbang, backend yang lambat, atau
event failover yang terlewatkan.

## Kapan tidak menggunakan MultiBackend {#when-not-to-use-multibackend}

- **Satu backend.** Hubungkan satu peer saja
  (`netron.connect(url)` → `queryInterface`) — lebih sederhana.
- **Perutean lintas wilayah.** Klien di satu wilayah yang merutekan lintas
  wilayah menambahkan latensi round-trip yang lebih baik disembunyikan oleh
  load balancer regional. Letakkan logika multi-backend di LB.
- **Sesi berstatus (stateful).** Koneksi WebSocket membawa status sesi.
  Klien multi-backend dapat merutekan ulang di tengah sesi, yang merusak
  status. Untuk sesi berstatus, sematkan (pin) ke satu backend.

## Anti-pola {#anti-patterns}

- **Merutekan seluruh layanan sibuk ke satu backend.** Rute yang menyematkan
  layanan dengan lalu lintas tinggi ke satu ID backend akan menghilangkan penyebaran beban. Berikan
  layanan yang sibuk beberapa backend dengan `round-robin` /
  `least-connections`.
- **`unhealthyThreshold` yang terlalu agresif.** Menandai backend sebagai tidak sehat
  setelah satu kegagalan rentan terhadap gangguan sesaat. Tiga (nilai default) adalah dasar
  yang baik; naikkan untuk jaringan yang sangat tidak stabil.
- **Mengatur `hints.idempotent: true` pada penulisan yang memiliki efek samping.** Failover
  hanya mencoba ulang panggilan yang ditandai `idempotent: true` serta melewati respons `401`/`403` dan
  `Retry-After`; gunakan `idempotent: true` khusus untuk pembacaan atau
  penulisan dengan kunci idempotensi, dan periksa `getBackendCallFailure(error)` ketika
  `outcome === 'unknown'` sebelum mencoba ulang sebuah mutasi.
