---
sidebar_position: 1
id: "id/titan/resilience/overview"
slug: "/id/docs/titan/resilience/overview"
title: "Ketahanan"
description: "Melindungi sistem dari kegagalan parsial — retry, circuit breaker, timeout, dan backoff."
locale: "id"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# Ketahanan {#resilience}

Titan menyediakan sekumpulan kecil primitif ketahanan (resilience) di
`@omnitron-dev/titan/utils`. Primitif ini berupa **fungsi dan kelas**, bukan
dekorator — dirancang untuk dikombinasikan di dalam metode layanan Anda pada
batas pemanggilan.

| Primitif        | Kegunaan                                              | Halaman                           |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Menghitung jeda antar percobaan                      | dibahas di [Retry](./retry.md)    |
| `retry()`       | Mencoba ulang operasi yang gagal                      | [Retry](./retry.md)               |
| Kelas `CircuitBreaker` | Menghentikan pemanggilan backend setelah beberapa kegagalan | [Pemutus Sirkuit](./circuit-breaker.md) |
| `withTimeout()` | Membatalkan pemanggilan yang memakan waktu terlalu lama | [Timeout](./timeout.md)           |
| `FailureTracker` | Penghitungan error berbasis sliding-window           | sumber: `utils/failure-tracker.ts` |
| `ResilientHandle` | Handle cache yang dapat memulihkan diri sendiri untuk sumber daya eksternal yang tidak stabil (membuat ulang otomatis saat terjadi error fatal) | sumber: `utils/resilience.ts` |

Tersedia juga dekorator `@Retry` di
`@omnitron-dev/titan/decorators` untuk percobaan ulang dengan jeda tetap yang sederhana pada sebuah
metode — namun dekorator ini sengaja dibuat minimal (tanpa exponential backoff, tanpa
pengklasifikasi error). Untuk ketahanan yang lebih canggih, gunakan primitif dari
`utils/`.

## Kapan menggunakan masing-masing {#when-you-need-each}

- **Retry** — untuk kegagalan sementara (transient failure): error jaringan, 503,
  timeout. Gunakan `isOperationalError(e)` untuk mengklasifikasikan error.
- **Circuit breaker** — ketika mencoba ulang dependensi yang gagal justru membuat
  masalah semakin buruk. Buka sirkuit; biarkan dependensi pulih.
- **Timeout** — untuk setiap pemanggilan eksternal. Pemanggilan tanpa timeout dapat
  menggantung selamanya dan menyita slot permintaan.
- **FailureTracker** — ketika Anda membutuhkan hitungan error berbasis sliding-window
  untuk logika kustom (misalnya pembatasan dinamis berdasarkan tingkat error
  terbaru).

Primitif-primitif ini dapat dikombinasikan. Pola "pemanggilan keluar" yang umum digunakan:

```mermaid
flowchart LR
  Call[Outbound call]
  Call --> T{withTimeout}
  T --> CB{CircuitBreaker}
  CB -- closed --> R{retry}
  R --> Op[the actual operation]
  CB -- open --> Fail1[fail fast]
  T -. deadline elapsed .-> Fail2[TimeoutError]
  Op -- success --> Result[result]
  Op -- transient err --> R
  R -- exhausted --> Fail3[last error]
```

- Timeout di lapisan terluar — bahkan percobaan ulang tidak boleh memperpanjang batas waktu akhir.
- Circuit breaker berikutnya — jika terbuka, langsung gagalkan (tanpa retry).
- Retry — coba ulang saat terjadi kegagalan sementara.

Kombinasikan primitif secara langsung (seperti pada contoh di bawah). Perlu dicatat
bahwa `ResilientHandle` **bukan** gabungan retry+breaker+timeout —
melainkan cache yang dapat memulihkan diri sendiri untuk satu sumber daya eksternal (klien Redis,
sidecar esbuild, saluran gRPC) yang membuat ulang
instansnya melalui `factory` ketika suatu pemanggilan melempar error fatal. Lihat
`utils/resilience.ts` untuk API lengkapnya.

## Contoh minimal {#the-minimal-example}

```typescript
import { retry, withTimeout, CircuitBreaker } from '@omnitron-dev/titan/utils';

@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker = new CircuitBreaker({
    failureThreshold: 5,
    resetTimeout:     60_000,   // ms in Open before a probe
  });

  @Public()
  async charge(req: ChargeRequest) {
    // withTimeout takes a Promise (not a thunk) and a number of ms
    // (or { timeout, errorMessage }).
    return withTimeout(
      this.stripeBreaker.execute(() =>
        retry(() => this.stripe.charge(req), { maxRetries: 3 })
      ),
      5_000,
    );
  }
}
```

## Bacaan lanjutan {#read-on}

- [Retry](./retry.md) — strategi backoff, fungsi `retry()`,
  dekorator `@Retry`.
- [Pemutus Sirkuit](./circuit-breaker.md) — semantik kelas
  `CircuitBreaker`.
- [Timeout](./timeout.md) — `withTimeout()`, sinyal pembatalan (abort signal).
