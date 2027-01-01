---
sidebar_position: 2
id: "id/titan/resilience/retry"
slug: "/id/docs/titan/resilience/retry"
title: "Percobaan Ulang"
description: "Fungsi retry(), dekorator @Retry, dan helper backoff."
locale: "id"
canonicalId: "titan/resilience/retry"
canonicalSha256: "54a398a445cda470"
---

# Percobaan Ulang {#retry}

Tiga antarmuka percobaan ulang, dari yang paling sederhana hingga yang paling fleksibel.

## Dekorator `@Retry` (paling sederhana) {#the-retry-decorator-simplest}

Percobaan ulang dengan jeda tetap pada sebuah metode. Secara bawaan dilakukan tiga kali percobaan dengan jeda 1000 ms di antaranya.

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
| `delay`    | `1000` | Jeda dalam ms antar percobaan                |

`@Retry` mencoba ulang pada **semua** error yang dilemparkan dengan jeda tetap. Untuk exponential backoff dan penyaringan error berbasis dekorator, gunakan `@Retryable` dari subpath `@omnitron-dev/titan/decorators` yang sama:

```typescript
import { Retryable } from '@omnitron-dev/titan/decorators';
import { isOperationalError } from '@omnitron-dev/titan/utils';

@Retryable({
  attempts: 4,
  delay:    100,
  maxDelay: 5_000,
  backoff:  2,
  retryOn:  (err) => isOperationalError(err),
})
async fetchUpstream() {
  return await fetch(this.url);
}
```

Saat Anda membutuhkan kontrol per panggilan, komposisi dengan circuit breaker, atau callback percobaan ulang, bungkus pekerjaan dengan fungsi `retry()` yang dijelaskan di bawah ini.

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

Bentuk asli `RetryOptions` berada di `utils/resilience.ts`. Opsi pengaturan umum (perhatikan nama field yang persis):

- `maxRetries` — jumlah maksimum percobaan ulang (selain percobaan pertama). Bawaan `3`.
- `initialDelay` / `maxDelay` — batas jeda (ms). Bawaan `100` / `30_000`.
- `backoffMultiplier` — pengali untuk exponential backoff. Bawaan `2`.
- `jitterFactor` — varians acak `0..1` yang diterapkan pada jeda. Bawaan `0.1`
  (sehingga `BackoffStrategy.Exponential` sudah menerapkan jitter ±10% kecuali Anda mengatur
  `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Bawaan `.Exponential`.
- `shouldRetry(error, attempt)` — predikat pengklasifikasi; bawaannya mencoba ulang semua error.
- `onRetry(error, attempt, delay)` — callback per percobaan.

## Helper `computeBackoff` {#the-computebackoff-helper}

Untuk loop percobaan ulang kustom ketika `retry()` tidak sesuai:

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    const delayMs = computeBackoff({
      attempt,            // 0-indexed (0 on first retry, 1 on second, …)
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction (optional `jitterMode`: 'additive' | 'centered')
    });
    if (++attempt >= 3) throw e;
    await delay(delayMs);
  }
}
```

`IBackoffOptions` juga menerima `jitterMode` (`'additive' | 'centered'`),
`minMs`, dan `random` (untuk pengujian deterministik).

`computeBackoff` juga menyediakan overload kedua terpadu yang dibagikan dengan
`@omnitron-dev/titan-pm`: `computeBackoff(attempt: number, config?: BackoffConfig): number`
(`attempt` berbasis 1, mengembalikan milidetik bulat; `BackoffConfig` menerima
`type: 'fixed' | 'linear' | 'exponential'` [bawaan `'exponential'`],
`initial` [bawaan `300` ms], `max` [bawaan `30_000` ms], `factor` [bawaan `2`
untuk exponential, `1` untuk linear], dan `jitter` simetris [bawaan `0`]).

## Registri strategi percobaan ulang {#retry-strategies-registry}

`utils/retry.ts` mengekspos serangkaian factory strategi bernama:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';

const nextDelay = createRetryDelayFn(RetryStrategies.aggressive());
```

`RetryStrategies` menyediakan metode factory bernama (`aggressive`, `conservative`,
`immediate`, `linear`, `fibonacci`, `none`, `exponential`) yang mengembalikan
objek `RetryStrategyConfig` — teruskan konfigurasi yang dikembalikan ke
`createRetryDelayFn()` atau `calculateStrategyDelay()`.

## Kapan TIDAK mencoba ulang {#when-not-to-retry}

- **Kegagalan validasi.** Operasi akan tetap gagal saat dicoba ulang.
- **Kegagalan autentikasi/otorisasi (401, 403).** Hasilnya tidak akan berubah dengan percobaan ulang.
- **Operasi yang tidak aman terhadap idempotensi.** POST yang membuat resource
  sebaiknya tidak dicoba ulang kecuali Anda memiliki idempotency key.

Secara bawaan, `retry()` mengatur `shouldRetry = () => true`, sehingga akan mencoba ulang **setiap**
error yang dilemparkan kecuali Anda memberikan predikat. Selalu teruskan
`shouldRetry: isOperationalError` (dari `@omnitron-dev/titan/utils`) untuk langsung berhenti
pada kegagalan validasi dan autentikasi, serta bungkus operasi tulis yang sensitif terhadap idempotensi
dengan idempotency key yang dipatuhi oleh backend Anda.

## Komposisi dengan circuit breaker {#compose-with-a-circuit-breaker}

Percobaan ulang tanpa circuit breaker dapat membombardir backend yang sedang bermasalah:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

Saat circuit berada dalam kondisi terbuka, percobaan ulang akan gagal cepat — tidak pernah memanggil
backend, sehingga tidak terjadi penumpukan eksponensial.

## Anti-pola {#anti-patterns}

- **Percobaan ulang tanpa batas.** Selalu batasi dengan `maxRetries`.
- **Mencoba ulang semua error.** Selalu berikan predikat `shouldRetry`
  (`isOperationalError` adalah pilihan yang direkomendasikan, karena bawaan internalnya
  mencoba ulang semua error).
- **Tanpa backoff.** Percobaan ulang seketika menyebabkan thundering herd. Gunakan salah satu
  strategi bernama yang tersedia.
- **Tanpa jitter.** Percobaan ulang yang tersinkronisasi dari banyak klien menimbulkan
  lonjakan beban. Atur `jitterFactor` bukan nol (misalnya `0.3`), atau gunakan
  `BackoffStrategy.ExponentialWithJitter`.
