---
sidebar_position: 4
id: "id/titan/errors/classification"
slug: "/id/docs/titan/errors/classification"
title: "Klasifikasi Error"
description: "Kategorikan error untuk keputusan telemetri, percobaan ulang, dan peringatan."
locale: "id"
canonicalId: "titan/errors/classification"
canonicalSha256: "b8c8d82a51ce02d2"
---

# Klasifikasi Error {#error-classification}

Berbagai jenis kegagalan memerlukan respons yang berbeda. 404 bukanlah 500. Timeout bukanlah kegagalan autentikasi. Titan menyediakan helper pengklasifikasi di dua tempat.

## Klasifikasi berbasis `ErrorCode` {#errorcode-driven-classification}

Klasifikasi tercepat menggunakan kode error itu sendiri. Untuk `ErrorCode` yang diketahui:

```typescript
import {
  ErrorCode,
  ErrorCategory,
  getErrorCategory,
  isClientError,
  isServerError,
  isRetryableError,
  getErrorName,
  getDefaultMessage,
} from '@omnitron-dev/titan/errors';

const code = ErrorCode.SERVICE_UNAVAILABLE;

getErrorCategory(code);   // ErrorCategory.SERVER
isClientError(code);      // false  — 5xx
isServerError(code);      // true
isRetryableError(code);   // true   — 503 is retryable
getErrorName(code);       // 'SERVICE_UNAVAILABLE'
getDefaultMessage(code);  // 'The service is temporarily unavailable'
```

Helper ini beroperasi hanya pada kode tersebut — tidak memerlukan instans error secara penuh. Berguna di middleware dan telemetri saat Anda hanya memiliki kodenya.

## Enum `ErrorCategory` {#errorcategory-enum}

```typescript
import { ErrorCategory } from '@omnitron-dev/titan/errors';

ErrorCategory.CLIENT       // 4xx
ErrorCategory.SERVER       // 5xx
ErrorCategory.AUTH         // 401, 403, 407
ErrorCategory.VALIDATION   // 422
ErrorCategory.RATE_LIMIT   // 429
ErrorCategory.SUCCESS      // 2xx
ErrorCategory.CUSTOM       // 600+
```

Pemetaan dari `ErrorCode` ke `ErrorCategory` merupakan tanggung jawab implementasi (`getErrorCategory(code)`); enum tersebut adalah kosakatanya.

## `isOperationalError(error)` — untuk keputusan percobaan ulang {#isoperationalerrorerror--for-retry-decisions}

Error operasional adalah error yang disebabkan oleh sistem eksternal (jaringan, disk, basis data, API pihak ketiga) — berbeda dari bug pemrograman. Error ini biasanya dapat dicoba ulang.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Pengklasifikasi mengenali:

- Kode `SQLSTATE` Postgres dalam set operasional (kegagalan koneksi, timeout, serialisasi, dll.).
- Kode error jaringan (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH`, …).
- Error framework spesifik dengan petunjuk percobaan ulang.

Anda dapat memperluas set operasional dengan `createOperationalErrorRecorder` — lihat kode sumbernya di `utils/error-classification.ts`.

## Menggabungkan semuanya {#putting-it-together}

Pola percobaan ulang / telemetri yang umum:

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';
import { TitanError, isRetryableError } from '@omnitron-dev/titan/errors';

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const retryable =
        isOperationalError(e) ||
        (e instanceof TitanError && isRetryableError(e.code));
      if (!retryable) throw e;
      await sleep(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

Untuk ketahanan siap pakai, gunakan `retry()` dan `CircuitBreaker` dari `@omnitron-dev/titan/utils/resilience.ts` — lihat [Ketahanan](../resilience/overview.md).

## Pemartisian telemetri {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.counter('rpc.errors', {
    code:    String(code),
    category: getErrorCategory(code),
  }).inc();
  throw e;
}
```

Sekarang dasbor Anda dapat menampilkan "client errors" secara terpisah dari "server errors" — yang pertama biasanya merupakan bug klien; yang kedua biasanya menunjukkan adanya masalah di sisi Anda.

## Kebijakan peringatan {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, ({ error }) => {
  const code = error instanceof TitanError ? error.code : ErrorCode.INTERNAL_ERROR;

  if (isServerError(code) || isRetryableError(code)) {
    oncall.page({ error });
  }
  if (code === ErrorCode.UNAUTHORIZED || code === ErrorCode.FORBIDDEN) {
    securityFeed.report(error);
  }
});
```

## Anti-pola {#anti-patterns}

- **Mencoba ulang berdasarkan `instanceof Error`.** Menangkap semuanya, termasuk bug pemrograman (yang akan gagal lagi) dan error validasi (yang tidak akan berubah). Klasifikasikan terlebih dahulu sebelum mencoba ulang.
- **Pencocokan string pada pesan error.** Rapuh. Jika pesan berubah (i18n, peningkatan pustaka), klasifikasi akan rusak secara diam-diam. Gunakan kode.
- **Memperlakukan semua 5xx sebagai sementara (transient).** 500 biasanya merupakan bug, bukan kegagalan sementara. Bersikaplah spesifik tentang kode mana yang layak dicoba ulang (`isRetryableError(code)` adalah bawaan yang aman).

→ Kembali ke [Ringkasan Error](./overview.md).
