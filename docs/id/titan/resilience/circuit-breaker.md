---
sidebar_position: 3
id: "id/titan/resilience/circuit-breaker"
slug: "/id/docs/titan/resilience/circuit-breaker"
title: "Pemutus Sirkuit"
description: "Hentikan pemanggilan dependensi yang gagal. Beri waktu jeda. Lanjutkan secara bertahap."
locale: "id"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "10a197e230f2a300"
---

# Pemutus Sirkuit {#circuit-breaker}

`CircuitBreaker` adalah class dari `@omnitron-dev/titan/utils`. Tidak
ada dekorator `@CircuitBreaker` — buat instance class-nya dan gunakan
`.execute()` di sekitar pekerjaan yang ingin Anda lindungi.

## Status {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Status       | Perilaku                                                          |
| ------------ | ----------------------------------------------------------------- |
| **Closed**   | Panggilan diteruskan. Kegagalan dihitung menuju ambang batas.     |
| **Open**     | Panggilan langsung gagal. Tidak ada permintaan ke backend.        |
| **HalfOpen** | Satu panggilan probe diteruskan. Berhasil → Closed. Gagal → Open. |

Transisi:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: volumeThreshold met & failures >= threshold
  Open --> HalfOpen: resetTimeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Penggunaan dasar {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // consecutive failures needed to open
  volumeThreshold:  5,             // min calls in window (default is 10 — set <= failureThreshold if opening on 5 calls)
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open (or a HalfOpen probe is already in flight),
  // .execute throws a plain Error immediately (not a TitanError).
}
```

Bentuk lengkap `CircuitBreakerConfig` berada di
`utils/resilience.ts`. Opsi umum yang tersedia (periksa sumber kode
untuk daftar kanonisnya):

- `name` — pengidentifikasi opsional yang disertakan dalam pesan error.
- `failureThreshold` — jumlah kegagalan beruntun sebelum sirkuit terbuka (default `5`; satu
  keberhasilan saja akan mereset `failureCount` menjadi `0`).
- `resetTimeout` — durasi dalam ms pada status `Open` sebelum beralih ke `HalfOpen`
  (default `30000`).
- `successThreshold` — jumlah probe yang berhasil pada status `HalfOpen` sebelum
  kembali ke `Closed` (default `1`). Pada status `HalfOpen`, hanya satu probe yang dijalankan
  dalam satu waktu; pemanggil bersamaan akan langsung gagal (`'... is testing recovery'`).
- `volumeThreshold` — jumlah total panggilan minimum dalam sliding window (default `10`),
  diperiksa sebelum mengevaluasi jumlah kegagalan — jika tidak diatur, dibutuhkan setidaknya
  10 panggilan sebelum 5 kegagalan dapat membuka sirkuit.
- `slidingWindowSize` — ukuran jendela panggilan bergulir (default `100`).
- `failureRateThreshold` — membuka sirkuit ketika *tingkat* kegagalan (0–100)
  selama sliding window melebihi nilai ini, alih-alih menggunakan jumlah absolut.
- `requestTimeout` — batas waktu opsional per panggilan (ms) yang diterapkan di dalam
  `execute()` (timer batas waktunya langsung dibersihkan saat resolve atau reject).

## Status per instance {#per-instance-state}

Setiap instance `CircuitBreaker` memiliki statusnya sendiri. Gunakan satu instance
untuk setiap dependensi yang ingin Anda lindungi:

```typescript
@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker  = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });
  private readonly paypalBreaker  = new CircuitBreaker({ failureThreshold: 3, resetTimeout: 30_000 });

  @Public()
  async chargeStripe(req: ChargeRequest) {
    return this.stripeBreaker.execute(() => this.stripe.charge(req));
  }

  @Public()
  async chargePaypal(req: ChargeRequest) {
    return this.paypalBreaker.execute(() => this.paypal.charge(req));
  }
}
```

Kegagalan pada `chargeStripe` *hanya* membuka sirkuit Stripe;
PayPal tetap tersedia.

## Observabilitas {#observability}

`CircuitBreaker` mewarisi `EventEmitter`. Event yang dipancarkan adalah
`stateChange`, `success`, `failure`, `rejected`, dan `reset` — tidak ada
event `open` / `close` / `halfOpen` yang terpisah. Pantau
`stateChange` dan tangani berdasarkan status barunya:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## Membaca status {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Untuk pembatasan imperatif dan penimpaan manual oleh operator, pemutus sirkuit juga menyediakan
`isOpen()`, `recordSuccess()`, `recordFailure()`, `forceOpen()`,
`forceClosed()`, dan `reset()`.

## Mengombinasikan dengan retry {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Pemutus sirkuit di luar, retry di dalam. Saat sirkuit terbuka, retry
tidak berjalan — pemutus sirkuit menolak sebelum `retry()` dipanggil.

## Anti-pola {#anti-patterns}

- **Ambang batas terlalu rendah.** Pemutus sirkuit yang terbuka pada kegagalan pertama
  akan terus-menerus berubah status (flapping). Pasangkan `failureThreshold` dengan `volumeThreshold`
  (atau hitungan per jendela).
- **`resetTimeout` terlalu singkat.** Dependensi belum pulih;
  probe gagal; sirkuit terbuka kembali. Pemulihan nyata membutuhkan waktu beberapa detik
  hingga beberapa menit.
- **Pemutus sirkuit yang sama untuk dependensi yang tidak terkait.** Kegagalan pada satu
  layanan akan membuka sirkuit untuk layanan lain. Gunakan satu pemutus sirkuit per
  dependensi.
- **Tidak ada fallback.** Setiap pemutus sirkuit harus memiliki rencana "apa yang kita lakukan saat
  sirkuit terbuka". Nilai cache? Nilai default? Error ke
  pengguna? Tentukan secara eksplisit.
