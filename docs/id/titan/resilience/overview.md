---
sidebar_position: 1
id: "id/titan/resilience/overview"
slug: "/id/docs/titan/resilience/overview"
title: "Ketahanan"
description: "Melindungi sistem dari kegagalan parsial — retry, circuit breaker, timeout, dan backoff."
locale: "id"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# Ketahanan {#resilience}

Titan menyediakan sekumpulan kecil primitif ketahanan di
`@omnitron-dev/titan/utils`. Primitif tersebut berupa **fungsi dan kelas**, bukan
dekorator — dirancang untuk dikomposisikan di dalam metode layanan Anda pada
batas pemanggilan.

| Primitif        | Fungsinya                                             | Halaman                           |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Menghitung jeda antar percobaan                      | dibagikan di [Retry](./retry.md)  |
| `retry()`       | Mencoba ulang operasi yang gagal                      | [Retry](./retry.md)               |
| Kelas `CircuitBreaker` | Menghentikan pemanggilan ke backend setelah terjadi kegagalan | [Circuit Breaker](./circuit-breaker.md) |
| `withTimeout()` | Membatalkan pemanggilan yang memakan waktu terlalu lama | [Timeout](./timeout.md) |
| `FailureTracker` | Mesin status rangkaian kegagalan beruntun untuk menekan spam log (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | sumber: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Pemeriksaan kesehatan / status latar belakang terjadwal dengan siklus hidup terbatas | sumber: `utils/periodic-probe.ts` |
| `ResilientHandle` | Handle ter-cache yang dapat memulihkan diri sendiri untuk sumber daya eksternal yang tidak stabil (otomatis membuat ulang saat terjadi kesalahan fatal) | sumber: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` juga mengekspor dua dekorator metode: `@Retry`
untuk percobaan ulang dengan jeda tetap sederhana, dan `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
untuk backoff eksponensial dengan pengklasifikasi kesalahan. Untuk rantai retry +
circuit-breaker + timeout yang dapat dikomposisikan, gunakan primitif dari `@omnitron-dev/titan/utils`.

> **Ekspor `@omnitron-dev/titan/utils` lainnya:** Selain primitif ketahanan,
> subpath yang sama juga mengekspor `LRUCache`, `WheelTimer` / `HierarchicalWheelTimer` /
> `createCacheWheelTimer`, `dependencyBatches` / `DependencyGraphError`,
> `getAvailablePort` / `isPortAvailable` / `waitForPort`, `safeJsonParse*` /
> `tryJsonParse` / `safeJsonStringify*`, `isProcessAlive`, dan `fallbackLog`.

## Kapan Anda membutuhkan masing-masing {#when-you-need-each}

- **Retry** — untuk kegagalan sementara: kesalahan jaringan, 503,
  timeout. Gunakan `isOperationalError(e)` untuk mengklasifikasikan.
- **Circuit breaker** — ketika mencoba ulang dependensi yang gagal justru membuat
  masalah semakin buruk. Buka sirkuit; biarkan dependensi pulih terlebih dahulu.
- **Timeout** — untuk setiap pemanggilan eksternal. Pemanggilan tanpa timeout dapat
  menggantung selamanya dan menghabiskan slot permintaan.
- **FailureTracker** — ketika operasi latar belakang yang berulang dapat gagal
  berkali-kali dan Anda menginginkan transisi rangkaian yang terstruktur (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`) untuk mencegah spam log.

Semua ini dapat dikomposisikan. Pola "pemanggilan keluar" yang umum:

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

- Timeout di lapisan paling luar — bahkan percobaan ulang pun tidak boleh memperpanjang batas waktu.
- Circuit breaker berikutnya — jika terbuka, gagal cepat (tanpa percobaan ulang).
- Retry — mencoba ulang pada kegagalan sementara.

Komposisikan primitif tersebut secara langsung (seperti pada contoh di bawah). Perlu dicatat
bahwa `ResilientHandle` **bukanlah** gabungan retry+breaker+timeout —
melainkan cache yang dapat memulihkan diri sendiri untuk satu sumber daya eksternal (klien Redis,
sidecar esbuild, kanal gRPC) yang membuat ulang instans melalui `factory`
ketika suatu pemanggilan melempar kesalahan fatal. Lihat
`utils/resilience.ts` untuk API-nya.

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

## Baca selengkapnya {#read-on}

- [Retry](./retry.md) — strategi backoff, fungsi `retry()`,
  dekorator `@Retry`.
- [Circuit Breaker](./circuit-breaker.md) — semantik kelas
  `CircuitBreaker`.
- [Timeout](./timeout.md) — `withTimeout()`, sinyal abort.
