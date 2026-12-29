---
sidebar_position: 3
id: "id/titan/resilience/circuit-breaker"
slug: "/id/docs/titan/resilience/circuit-breaker"
title: "Pemutus Sirkuit"
description: "Berhenti memanggil dependensi yang gagal. Biarkan mendingin. Lanjutkan secara bertahap."
locale: "id"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "9084f4a78415b111"
---

# Pemutus Sirkuit {#circuit-breaker}

`CircuitBreaker` adalah sebuah kelas dari `@omnitron-dev/titan/utils`. Tidak
ada dekorator `@CircuitBreaker` — buat instans kelas tersebut dan gunakan
`.execute()` untuk membungkus pekerjaan yang ingin Anda lindungi.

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
| **HalfOpen** | Satu pemanggilan uji diteruskan. Sukses → Closed. Gagal → Open. |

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
`utils/resilience.ts`. Opsi konfigurasi yang umum digunakan (lihat kode sumber untuk
daftar kanonisnya):

- `name` — pengidentifikasi opsional yang disertakan dalam pesan kesalahan.
- `failureThreshold` — kegagalan beruntun sebelum sirkuit terbuka (default `5`;
  satu kali keberhasilan saja akan mereset `failureCount` ke `0`).
- `resetTimeout` — waktu dalam ms pada status `Open` sebelum beralih ke `HalfOpen`
  (default `30000`).
- `successThreshold` — pemanggilan uji yang berhasil pada status `HalfOpen` sebelum
  kembali ke `Closed` (default `1`). Pada status `HalfOpen`, hanya satu pemanggilan uji yang dieksekusi
  pada satu waktu; pemanggil bersamaan akan gagal cepat (`'... is testing recovery'`).
- `volumeThreshold` — jumlah total pemanggilan minimum dalam jendela geser (default `10`),
  diperiksa sebelum mengevaluasi jumlah kegagalan — jika tidak diatur, diperlukan setidaknya
  10 pemanggilan sebelum 5 kegagalan dapat membuka sirkuit.
- `slidingWindowSize` — ukuran jendela pemanggilan bergulir (default `100`).
- `failureRateThreshold` — membuka sirkuit ketika *tingkat* kegagalan (0–100)
  selama jendela geser melebihi nilai ini, alih-alih menggunakan hitungan absolut.
- `requestTimeout` — batas waktu opsional per pemanggilan (ms) yang diterapkan di dalam
  `execute()` (timer tenggat waktunya langsung dibersihkan saat resolve atau reject).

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

Kegagalan pada `chargeStripe` membuka sirkuit Stripe *saja*;
PayPal tetap tersedia.

## Observabilitas {#observability}

`CircuitBreaker` mewarisi `EventEmitter`. Event yang dipancarkan adalah
`stateChange`, `success`, `failure`, `rejected`, dan `reset` — tidak
ada event `open` / `close` / `halfOpen` yang terpisah. Pantau
`stateChange` dan lakukan percabangan berdasarkan status barunya:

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

Untuk pembatasan imperatif dan penimpaan manual oleh operator, breaker ini juga menyediakan
`isOpen()`, `recordSuccess()`, `recordFailure()`, `forceOpen()`,
`forceClosed()`, dan `reset()`.

## Menggabungkan dengan retry {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Breaker di luar, retry di dalam. Saat sirkuit terbuka, retry
tidak akan dijalankan — breaker menolak pemanggilan sebelum `retry()` dipanggil.

## Anti-pola {#anti-patterns}

- **Ambang batas terlalu rendah.** Breaker yang terbuka pada kegagalan pertama
  akan terus-menerus membuka-tutup (flapping). Pasangkan `failureThreshold` dengan `volumeThreshold`
  (atau hitungan per jendela).
- **`timeout` terlalu singkat.** Dependensi belum pulih;
  pemanggilan uji gagal; sirkuit kembali terbuka. Pemulihan yang sebenarnya memakan waktu hitungan detik
  hingga menit.
- **Breaker yang sama untuk dependensi yang tidak berkaitan.** Kegagalan pada satu
  layanan akan membuka sirkuit untuk layanan lain. Gunakan satu breaker per
  dependensi.
- **Tidak ada fallback.** Setiap breaker harus memiliki rencana "apa yang kita lakukan saat
  sirkuit terbuka". Nilai dari cache? Nilai default? Pesan kesalahan ke
  pengguna? Tentukan secara eksplisit.
