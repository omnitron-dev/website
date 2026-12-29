---
sidebar_position: 4
id: "id/titan/errors/classification"
slug: "/id/docs/titan/errors/classification"
title: "Klasifikasi Error"
description: "Kategorikan error untuk keputusan telemetri, retry, dan alerting."
locale: "id"
canonicalId: "titan/errors/classification"
canonicalSha256: "4627a2900d88ee32"
---

# Klasifikasi Error {#error-classification}

Berbagai jenis kegagalan memerlukan respons yang berbeda. 404 bukanlah 500. Timeout bukanlah kegagalan autentikasi. Titan menyediakan helper pengklasifikasi di dua tempat.

## Klasifikasi berbasis `ErrorCode` {#errorcode-driven-classification}

Klasifikasi tercepat menggunakan kode error itu sendiri. Untuk `ErrorCode` yang sudah diketahui:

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

Helper ini beroperasi hanya pada kodenya saja — tanpa memerlukan instance error yang lengkap (ekspor pendamping mencakup `toHttpStatus` dan `ERROR_METADATA`). Berguna di middleware dan telemetri saat Anda hanya memiliki kodenya. Perhatikan bahwa `isRetryableError(code)` mengembalikan `true` untuk `408`, `429`, `500`, `502`, `503`, `504`, `507`, dan `511` — termasuk `500 INTERNAL_SERVER_ERROR`.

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

Pemetaan dari `ErrorCode` ke `ErrorCategory` adalah tanggung jawab implementasi (`getErrorCategory(code)`); enum tersebut adalah kosakatanya.

## `isOperationalError(error)` — untuk keputusan retry {#isoperationalerrorerror--for-retry-decisions}

Error operasional adalah error yang disebabkan oleh sistem eksternal (jaringan, disk, database, API pihak ketiga) — berbeda dari bug pemrograman. Error ini biasanya dapat di-retry.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Pengklasifikasi memeriksa `code` / `errno` (serta `cause` secara rekursif) terhadap dua set yang diekspor:

- `OPERATIONAL_PG_SQLSTATES` — kode `SQLSTATE` Postgres dalam set operasional (kegagalan koneksi, timeout, serialisasi, dll.).
- `OPERATIONAL_NET_CODES` — kode error jaringan (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH`, …).

Untuk mendeteksi badai error operasional yang berkepanjangan, gunakan `createOperationalErrorRecorder({ windowMs?, maxErrors? })` (dari `@omnitron-dev/titan/utils`), yang mengembalikan penghitung sliding-window `() => boolean` (default `25` error per `60_000` ms) — ini melacak eskalasi badai alih-alih memperluas set kode operasional.

## Menggabungkan semuanya {#putting-it-together}

Pola retry / telemetri yang umum:

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff, isOperationalError } from '@omnitron-dev/titan/utils';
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
      await delay(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

Untuk ketahanan siap pakai, gunakan `retry()` dan `CircuitBreaker` dari `@omnitron-dev/titan/utils` — lihat [Ketahanan](../resilience/overview.md).

## Partisi telemetri {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.recordTyped('counter', 'rpc_errors_total', {
    app:      'my-api',
    code:     String(code),
    category: getErrorCategory(code),
  }, 1);
  throw e;
}
```

Sekarang dasbor Anda dapat menampilkan "client errors" secara terpisah dari "server errors" — yang pertama biasanya merupakan bug klien; yang kedua biasanya mengindikasikan adanya masalah di sisi Anda.

## Kebijakan alerting {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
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

- **Melakukan retry berdasarkan `instanceof Error`.** Menangkap semuanya, termasuk bug pemrograman (yang akan gagal lagi) dan error validasi (yang tidak akan berubah). Klasifikasikan sebelum melakukan retry.
- **Mencocokkan string pesan error.** Rapuh. Jika pesannya berubah (i18n, pembaruan pustaka), klasifikasi akan rusak secara diam-diam. Gunakan kode.
- **Melakukan retry `500 INTERNAL_ERROR` secara membabi buta.** Karena `isRetryableError(500)` mengembalikan `true` (set yang dapat di-retry adalah `408, 429, 500, 502, 503, 504, 507, 511`), kecualikan `ErrorCode.INTERNAL_ERROR` secara eksplisit dalam predikat Anda saat melakukan retry panggilan non-idempoten atau saat status 500 mengindikasikan bug aplikasi alih-alih gangguan infrastruktur sementara.

→ Kembali ke [Ikhtisar Error](./overview.md).
