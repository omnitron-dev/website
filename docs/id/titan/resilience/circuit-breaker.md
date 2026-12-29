---
sidebar_position: 3
id: "id/titan/resilience/circuit-breaker"
slug: "/id/docs/titan/resilience/circuit-breaker"
title: "Pemutus Sirkuit"
description: "Hentikan pemanggilan dependensi yang gagal. Biarkan pulih sejenak. Lanjutkan secara bertahap."
locale: "id"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "5b1a070f508ceb0b"
---

# Pemutus Sirkuit {#circuit-breaker}

`CircuitBreaker` adalah kelas dari `@omnitron-dev/titan/utils`. Tidak
ada dekorator `@CircuitBreaker` — buat instans kelas ini dan gunakan
`.execute()` di sekitar proses yang ingin Anda lindungi.

## Status {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| Status       | Perilaku                                                        |
| ------------ | --------------------------------------------------------------- |
| **Closed**   | Pemanggilan diteruskan. Kegagalan dihitung menuju ambang batas. |
| **Open**     | Pemanggilan langsung gagal. Tidak ada permintaan ke backend.    |
| **HalfOpen** | Satu panggilan uji diteruskan. Sukses → Closed. Gagal → Open.   |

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
`utils/resilience.ts`. Opsi yang umum digunakan (lihat kode sumber untuk
daftar kanonisnya):

- `failureThreshold` — jumlah kegagalan sebelum sirkuit terbuka (bawaan `5`).
- `resetTimeout` — waktu dalam ms pada status `Open` sebelum beralih ke `HalfOpen`
  (bawaan `30000`).
- `successThreshold` — jumlah panggilan uji yang berhasil pada status `HalfOpen`
  sebelum kembali ke `Closed` (bawaan `1`).
- `volumeThreshold` — jumlah panggilan minimum sebelum ambang batas
  kegagalan mulai berlaku (bawaan `10`; mencegah pemutusan hanya karena
  satu sampel yang buruk).
- `failureRateThreshold` — membuka sirkuit saat *rasio* kegagalan (0–100)
  dalam jendela geser melebihi nilai ini, alih-alih menggunakan jumlah absolut.
- `requestTimeout` — batas waktu opsional per panggilan (ms) yang diterapkan
  di dalam `execute()` (timer batas waktunya langsung dibersihkan saat resolve atau reject).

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
ada event terpisah untuk `open` / `close` / `halfOpen`. Pantau
`stateChange` dan lakukan percabangan berdasarkan status baru:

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

Untuk pengendalian imperatif tanpa `execute()`, breaker juga menyediakan
`isOpen()`, `recordSuccess()`, dan `recordFailure()`.

## Menggabungkan dengan retry {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Breaker di luar, retry di dalam. Saat sirkuit terbuka, retry tidak
dijalankan — breaker langsung menolak sebelum `retry()` dipanggil.

## Anti-pola {#anti-patterns}

- **Ambang batas terlalu rendah.** Breaker yang langsung terbuka pada kegagalan
  pertama akan terus membuka-tutup tanpa henti. Pasangkan `failureThreshold`
  dengan `volumeThreshold` (atau hitungan per jendela waktu).
- **`timeout` terlalu singkat.** Dependensi belum sempat pulih; panggilan
  uji gagal; sirkuit terbuka kembali. Pemulihan yang sesungguhnya memakan
  waktu beberapa detik hingga menit.
- **Breaker yang sama untuk dependensi yang tidak berkaitan.** Kegagalan pada
  satu layanan akan membuka sirkuit untuk layanan lain. Gunakan satu breaker
  untuk setiap dependensi.
- **Tidak ada fallback.** Setiap breaker harus memiliki rencana "apa yang
  dilakukan saat sirkuit terbuka". Nilai cache? Nilai bawaan? Pesan error ke
  pengguna? Putuskan secara eksplisit.
