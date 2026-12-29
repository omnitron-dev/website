---
sidebar_position: 1
id: "id/titan/resilience/overview"
slug: "/id/docs/titan/resilience/overview"
title: "Ketahanan"
description: "Melindungi dari kegagalan parsial — retry, circuit breaker, timeout, backoff."
locale: "id"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# Ketahanan {#resilience}

Titan menyertakan serangkaian kecil primitif ketahanan di `@omnitron-dev/titan/utils`. Primitif ini berupa **fungsi dan kelas**, bukan dekorator — dirancang untuk dikomposisikan di dalam metode layanan Anda pada batas pemanggilan.

| Primitif | Fungsinya | Halaman |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Menghitung jeda antar percobaan | dibagikan di [Retry](./retry.md) |
| `retry()` | Mencoba kembali operasi yang gagal | [Retry](./retry.md) |
| `CircuitBreaker` class | Berhenti memanggil backend setelah terjadi kegagalan | [Circuit Breaker](./circuit-breaker.md) |
| `withTimeout()` | Membatalkan panggilan yang berlangsung terlalu lama (`raceWithDeadline` untuk balapan tenggat waktu) | [Timeout](./timeout.md) |
| `FailureTracker` | Mesin status rentetan kegagalan berturut-turut untuk menekan spam log (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | sumber: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Probe kesehatan / status latar belakang terjadwal dengan siklus hidup terbatas | sumber: `utils/periodic-probe.ts` |
| `ResilientHandle` | Handle tembolok pemulihan mandiri ke sumber daya eksternal yang tidak stabil (otomatis membuat ulang saat terjadi error fatal) | sumber: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` juga mengekspor dua dekorator metode: `@Retry` untuk retry jeda tetap yang sederhana, dan `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` untuk exponential backoff dengan pengklasifikasi error. Untuk rantai retry + circuit-breaker + timeout yang dapat dikomposisikan, gunakan primitif dari `@omnitron-dev/titan/utils`.

## Kapan Anda membutuhkan masing-masing {#when-you-need-each}

- **Retry** — untuk kegagalan sementara: error jaringan, 503, timeout. Gunakan `isOperationalError(e)` untuk mengklasifikasikan.
- **Circuit breaker** — ketika melakukan retry pada dependensi yang gagal memperburuk masalah. Buka sirkuit; biarkan mendingin.
- **Timeout** — untuk setiap panggilan eksternal. Panggilan tanpa timeout dapat macet selamanya, menghabiskan slot permintaan bersamanya.
- **FailureTracker** — ketika operasi latar belakang berulang dapat gagal berkali-kali dan Anda menginginkan transisi rentetan yang terstruktur (`first`, `continuing`, `persistent`, `suppress`, `recovery`) untuk mencegah spam log.

Semua ini dapat dikomposisikan. Pola "panggilan keluar" yang umum:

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

- Timeout paling luar — bahkan retry tidak boleh memperpanjang tenggat waktu.
- Circuit breaker berikutnya — jika terbuka, gagal cepat (tanpa retry).
- Retry — coba lagi pada kegagalan sementara.

Komposisikan primitif secara langsung (seperti pada contoh di bawah). Perhatikan bahwa `ResilientHandle` **bukanlah** bundel retry+breaker+timeout — melainkan tembolok pemulihan mandiri untuk satu sumber daya eksternal (klien Redis, sidecar esbuild, saluran gRPC) yang membuat ulang instance melalui `factory` ketika panggilan melempar error fatal. Lihat `utils/resilience.ts` untuk API-nya.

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

## Bacaan selanjutnya {#read-on}

- [Retry](./retry.md) — strategi backoff, fungsi `retry()`, dekorator `@Retry`.
- [Circuit Breaker](./circuit-breaker.md) — semantik kelas `CircuitBreaker`.
- [Timeout](./timeout.md) — `withTimeout()`, sinyal abort.
