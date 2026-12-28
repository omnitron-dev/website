---
sidebar_position: 2
id: "id/titan/resilience/retry"
slug: "/id/docs/titan/resilience/retry"
title: "Percobaan Ulang"
description: "Fungsi retry(), dekorator @Retry, dan pembantu backoff."
locale: "id"
canonicalId: "titan/resilience/retry"
canonicalSha256: "6e53d1c69345ab35"
---

# Percobaan Ulang {#retry}

Tiga antarmuka percobaan ulang, dari yang paling sederhana hingga yang paling fleksibel.

## Dekorator `@Retry` (paling sederhana) {#the-retry-decorator-simplest}

Percobaan ulang dengan jeda tetap pada sebuah metode. Secara bawaan mencoba tiga kali, dengan jeda 1000 ms di antaranya.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Opsi       | Bawaan | Efek                                         |
| ---------- | ------ | -------------------------------------------- |
| `attempts` | `3`    | Total percobaan (termasuk percobaan pertama) |
| `delay`    | `1000` | ms di antara percobaan                       |

`@Retry` mencoba ulang pada **semua** galat yang dilempar — tidak ada pengklasifikasi di dalam dekorator. Jika Anda perlu mencoba ulang hanya pada galat tertentu (bersifat sementara), bungkus pekerjaan Anda sendiri menggunakan fungsi `retry()` yang dijelaskan di bawah ini.

## Fungsi `retry()` (fleksibel) {#the-retry-function-flexible}

Dari `@omnitron-dev/titan/utils`:

```typescript
import { retry, BackoffStrategy } from '@omnitron-dev/titan/utils';
import { isOperationalError } from '@omnitron-dev/titan/utils';

await retry(
  () => fetch(url),
  {
    maxRetries:       3,
    initialDelay:     100,
    maxDelay:         5_000,
    backoffMultiplier: 2,
    jitterFactor:     0.1,
    backoffStrategy:  BackoffStrategy.Exponential,
    shouldRetry:      (error) => isOperationalError(error),
    onRetry:          (error, attempt, delay) => log.warn('retry', { attempt, delay }),
  },
);
```

Bentuk sebenarnya dari `RetryOptions` berada di `utils/resilience.ts`. Pengaturan umum (perhatikan nama bidang yang persis):

- `maxRetries` — jumlah maksimum percobaan ulang (di luar percobaan pertama). Bawaan `3`.
- `initialDelay` / `maxDelay` — batas jeda (ms). Bawaan `100` / `30_000`.
- `backoffMultiplier` — pengali untuk backoff eksponensial. Bawaan `2`.
- `jitterFactor` — varians acak `0..1` yang diterapkan pada jeda. Bawaan `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`. Bawaan `.Exponential`.
- `shouldRetry(error, attempt)` — predikat pengklasifikasi; bawaannya mencoba ulang semuanya.
- `onRetry(error, attempt, delay)` — callback per percobaan.

## Pembantu `computeBackoff` {#the-computebackoff-helper}

Untuk loop percobaan ulang kustom ketika `retry()` tidak sesuai:

```typescript
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    if (++attempt >= 3) throw e;
    const delayMs = computeBackoff({
      attempt,            // 0-indexed
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction, additive by default
    });
    await sleep(delayMs);
  }
}
```

`IBackoffOptions` mencakup backoff eksponensial dengan jitter — perhitungan matematika yang sama seperti yang digunakan `retry()` secara internal.

## Registri strategi percobaan ulang {#retry-strategies-registry}

`utils/retry.ts` mengekspos keluarga strategi bernama yang lebih lengkap:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` adalah registri fungsi jeda bernama (exponential, linear, fixed, fibonacci, custom). Gunakan saat Anda ingin memasang strategi berdasarkan nama dari konfigurasi.

## Kapan TIDAK mencoba ulang {#when-not-to-retry}

- **Kegagalan validasi.** Permintaan akan gagal lagi saat dicoba ulang.
- **Kegagalan autentikasi (401, 403).** Statusnya tidak akan berubah dengan percobaan ulang.
- **Operasi yang tidak aman terhadap idempotensi.** Permintaan POST yang membuat sumber daya baru sebaiknya tidak dicoba ulang kecuali Anda memiliki kunci idempotensi.

Secara bawaan, `retry()` menetapkan `shouldRetry = () => true`, sehingga fungsi ini mencoba ulang **setiap** galat yang dilempar kecuali Anda meneruskan predikat. Selalu teruskan `shouldRetry: isOperationalError` (dari `@omnitron-dev/titan/utils`) untuk berhenti seketika pada kegagalan validasi dan autentikasi, serta bungkus operasi tulis yang sensitif terhadap idempotensi dengan kunci idempotensi yang dihormati oleh backend Anda.

## Menggabungkan dengan pemutus sirkuit {#compose-with-a-circuit-breaker}

Percobaan ulang tanpa pemutus sirkuit dapat membebani backend yang sedang gagal:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Saat sirkuit terbuka, percobaan ulang gagal dengan cepat — mereka tidak pernah memanggil backend, sehingga tidak terjadi penumpukan eksponensial.

## Anti-pola {#anti-patterns}

- **Percobaan ulang tanpa batas.** Selalu batasi dengan `maxRetries`.
- **Mencoba ulang pada setiap galat.** Selalu sertakan predikat `shouldRetry` (`isOperationalError` adalah pilihan yang direkomendasikan, karena perilaku bawaannya mencoba ulang semua galat).
- **Tanpa backoff.** Percobaan ulang seketika menimbulkan thundering herd. Gunakan salah satu strategi bernama.
- **Tanpa jitter.** Percobaan ulang yang tersinkronisasi dari banyak klien menciptakan lonjakan beban. Tetapkan `jitterFactor` bukan nol (misalnya `0.3`), atau gunakan `BackoffStrategy.ExponentialWithJitter`.
