---
sidebar_position: 2
id: "id/titan/resilience/retry"
slug: "/id/docs/titan/resilience/retry"
title: "Percobaan Ulang (Retry)"
description: "Fungsi retry(), dekorator @Retry, dan helper backoff."
locale: "id"
canonicalId: "titan/resilience/retry"
canonicalSha256: "29ac66d39ac77f95"
---

# Percobaan Ulang (Retry) {#retry}

Tiga antarmuka retry, dari yang paling sederhana hingga yang paling fleksibel.

## Dekorator `@Retry` (paling sederhana) {#the-retry-decorator-simplest}

Percobaan ulang dengan jeda tetap pada sebuah metode. Secara default tiga kali percobaan, dengan jeda 1000 ms
di antaranya.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Opsi       | Default | Efek                                                    |
| ---------- | ------- | ------------------------------------------------------- |
| `attempts` | `3`     | Total percobaan (termasuk percobaan pertama)            |
| `delay`    | `1000`  | Jeda dalam ms antar percobaan                           |

`@Retry` mencoba ulang untuk **semua** error yang dilempar — tidak ada pengklasifikasi error
di dalam dekorator ini. Jika Anda hanya perlu mencoba ulang pada error tertentu
(sementara), bungkus pekerjaan Anda sendiri dengan fungsi `retry()` yang
dijelaskan di bawah.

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

Bentuk asli `RetryOptions` berada di `utils/resilience.ts`. Pengaturan
umum (perhatikan nama field yang persis):

- `maxRetries` — jumlah maksimum percobaan ulang (di luar percobaan pertama). Default `3`.
- `initialDelay` / `maxDelay` — batas jeda (ms). Default `100` / `30_000`.
- `backoffMultiplier` — pengali untuk exponential backoff. Default `2`.
- `jitterFactor` — varians acak `0..1` yang diterapkan pada jeda. Default `0.1`.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Default `.Exponential`.
- `shouldRetry(error, attempt)` — predikat pengklasifikasi; secara default mencoba ulang semua error.
- `onRetry(error, attempt, delay)` — callback untuk setiap percobaan ulang.

## Helper `computeBackoff` {#the-computebackoff-helper}

Untuk loop percobaan ulang kustom di mana `retry()` tidak sesuai:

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

`IBackoffOptions` mencakup exponential backoff dengan jitter — perhitungan matematis yang sama
dengan yang digunakan `retry()` secara internal.

## Registri strategi retry {#retry-strategies-registry}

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

`RetryStrategies` adalah registri fungsi jeda bernama
(exponential, linear, fixed, fibonacci, custom). Gunakan saat Anda ingin
memasang strategi berdasarkan nama dari konfigurasi.

## Kapan TIDAK melakukan retry {#when-not-to-retry}

- **Kegagalan validasi.** Kegagalan ini akan tetap gagal saat dicoba ulang.
- **Kegagalan autentikasi/otorisasi (401, 403).** Statusnya tidak akan berubah dengan retry.
- **Operasi yang tidak aman terhadap idempotensi.** Permintaan POST yang membuat sumber daya baru
  sebaiknya tidak dicoba ulang kecuali Anda memiliki idempotency key.

Default `shouldRetry: (e) => isOperationalError(e)` menangani dua
kasus pertama. Kasus ketiga adalah tanggung jawab Anda — bungkus pemanggilan yang sensitif
terhadap idempotensi dengan idempotency key yang dipatuhi oleh backend Anda.

## Mengombinasikan dengan circuit breaker {#compose-with-a-circuit-breaker}

Retry tanpa circuit breaker dapat membombardir backend yang sedang bermasalah:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Ketika sirkuit terbuka, retry langsung gagal dengan cepat — tidak pernah memanggil
backend, sehingga tidak terjadi penumpukan beban eksponensial.

## Anti-pola {#anti-patterns}

- **Retry tanpa batas.** Selalu batasi dengan `maxRetries`.
- **Retry untuk setiap error.** Gunakan predikat `shouldRetry`
  (`isOperationalError` adalah default yang aman).
- **Tanpa backoff.** Retry secara langsung tanpa jeda memicu thundering herd. Gunakan salah satu
  strategi bernama yang tersedia.
- **Tanpa jitter.** Percobaan ulang yang tersinkronisasi dari banyak klien akan menciptakan
  lonjakan beban. Tetapkan `jitterFactor` bukan nol (misalnya `0.3`), atau gunakan
  `BackoffStrategy.ExponentialWithJitter`.
