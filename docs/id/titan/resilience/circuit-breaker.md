---
sidebar_position: 3
id: "id/titan/resilience/circuit-breaker"
slug: "/id/docs/titan/resilience/circuit-breaker"
title: "Pemutus Sirkuit"
description: "Hentikan pemanggilan dependensi yang gagal. Biarkan pulih. Lanjutkan secara bertahap."
locale: "id"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "eb843eba3538cef6"
---

# Pemutus Sirkuit {#circuit-breaker}

`CircuitBreaker` adalah sebuah kelas dari `@omnitron-dev/titan/utils`. Tidak
ada dekorator `@CircuitBreaker` — buat instans kelasnya dan gunakan
`.execute()` untuk membungkus pekerjaan yang ingin Anda lindungi.

## Status {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Status       | Perilaku                                                               |
| ------------ | ---------------------------------------------------------------------- |
| **Closed**   | Pemanggilan diteruskan. Kegagalan dihitung menuju ambang batas.        |
| **Open**     | Pemanggilan langsung gagal. Tidak ada permintaan ke backend.           |
| **HalfOpen** | Satu pemanggilan uji coba diteruskan. Berhasil → Closed. Gagal → Open. |

Transisi:

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: N consecutive failures
  Open --> HalfOpen: timeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## Penggunaan dasar {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // 5 failures opens the circuit
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open, .execute throws immediately.
}
```

Bentuk lengkap `CircuitBreakerConfig` berada di
`utils/resilience.ts`. Pengaturan umum (rujuk kode sumber untuk
daftar kanoniknya):

- `failureThreshold` — jumlah kegagalan sebelum sirkuit terbuka (default `5`).
- `resetTimeout` — waktu dalam ms pada status `Open` sebelum beralih ke `HalfOpen`
  (default `30000`).
- `successThreshold` — jumlah uji coba yang berhasil pada status `HalfOpen` sebelum
  kembali ke `Closed` (default `1`).
- `volumeThreshold` — jumlah minimum pemanggilan sebelum ambang batas
  kegagalan berlaku (default `10`; mencegah sirkuit terbuka hanya karena satu
  sampel buruk).
- `failureRateThreshold` — membuka sirkuit ketika *rasio* kegagalan (0–100)
  pada sliding window melebihi nilai ini, alih-alih jumlah absolut.
- `requestTimeout` — batas waktu opsional per pemanggilan (ms) yang diterapkan di dalam
  `execute()`.

## Status per instans {#per-instance-state}

Setiap instans `CircuitBreaker` memiliki statusnya sendiri. Gunakan satu instans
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
`stateChange`, `success`, `failure`, `rejected`, dan `reset` — tidak
ada event `open` / `close` / `halfOpen` yang terpisah. Pantau
`stateChange` dan tangani berdasarkan status barunya:

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## Membaca status {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

Untuk pengendalian imperatif tanpa `execute()`, pemutus sirkuit juga menyediakan
`isOpen()`, `recordSuccess()`, dan `recordFailure()`.

## Mengombinasikan dengan retry {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Pemutus sirkuit di luar, retry di dalam. Ketika sirkuit terbuka, retry
tidak berjalan — pemutus sirkuit langsung menolak sebelum `retry()` dipanggil.

## Anti-pola {#anti-patterns}

- **Ambang batas terlalu rendah.** Pemutus sirkuit yang terbuka pada kegagalan pertama
  akan terus-menerus berubah status (flapping). Pasangkan `failureThreshold` dengan `volumeThreshold`
  (atau hitungan per jendela waktu).
- **`timeout` terlalu singkat.** Dependensi belum sempat pulih;
  uji coba gagal; sirkuit terbuka kembali. Pemulihan nyata membutuhkan waktu beberapa detik
  hingga beberapa menit.
- **Pemutus sirkuit yang sama untuk dependensi yang tidak saling terkait.** Kegagalan pada satu
  layanan akan membuka sirkuit untuk layanan lainnya. Gunakan satu pemutus sirkuit per
  dependensi.
- **Tidak ada fallback.** Setiap pemutus sirkuit harus memiliki rencana "apa yang kita lakukan ketika
  sirkuit terbuka". Nilai dari cache? Nilai default? Mengembalikan error ke
  pengguna? Tentukan secara eksplisit.
