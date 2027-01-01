---
sidebar_position: 4
id: "id/titan/errors/classification"
slug: "/id/docs/titan/errors/classification"
title: "Klasifikasi Error"
description: "Kategorikan error untuk kebutuhan telemetri, percobaan ulang, dan keputusan peringatan."
locale: "id"
canonicalId: "titan/errors/classification"
canonicalSha256: "9a6923c73c35b95c"
---

# Klasifikasi Error {#error-classification}

Jenis kegagalan yang berbeda memerlukan respons yang berbeda pula. Status 404 bukanlah
500. Timeout bukanlah kegagalan autentikasi. Titan menyediakan helper pengklasifikasi
di dua tempat.

## Klasifikasi berbasis `ErrorCode` {#errorcode-driven-classification}

Klasifikasi tercepat menggunakan kode error itu sendiri. Untuk `ErrorCode` yang
diketahui:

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

Helper ini beroperasi hanya berdasarkan kodenya saja — tidak memerlukan instance
error lengkap (ekspor pendamping mencakup `toHttpStatus` dan `ERROR_METADATA`).
Berguna di middleware dan telemetri ketika Anda hanya memiliki kodenya. Perlu
diperhatikan bahwa `isRetryableError(code)` mengembalikan `true` untuk `408`, `429`,
`500`, `502`, `503`, `504`, `507`, dan `511` — termasuk `500 INTERNAL_SERVER_ERROR`.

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

Pemetaan dari `ErrorCode` ke `ErrorCategory` merupakan tanggung jawab
implementasi (`getErrorCategory(code)`); enum tersebut adalah kosakatanya.

## `isOperationalError(error)` — untuk keputusan percobaan ulang {#isoperationalerrorerror--for-retry-decisions}

Error operasional adalah error yang disebabkan oleh sistem eksternal (jaringan,
disk, database, API pihak ketiga) — berbeda dari bug pemrograman. Error jenis ini
biasanya dapat dicoba ulang.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Pengklasifikasi memeriksa `code` / `errno` (dan `cause` secara rekursif) terhadap
dua set yang diekspor:

- `OPERATIONAL_PG_SQLSTATES` — kode `SQLSTATE` Postgres untuk gangguan koneksi
  dan penonaktifan server (`08000`–`08007` pengecualian koneksi, `57P01`–`57P03`
  penonaktifan admin/crash/tidak dapat terhubung, dan `53300` terlalu banyak
  koneksi). Perhatikan bahwa `40001` (kegagalan serialisasi) dan `57014`
  (`query_canceled` / statement timeout) **tidak** termasuk dalam set ini —
  cocokkan secara eksplisit jika kebijakan percobaan ulang Anda mencakupnya.
- `OPERATIONAL_NET_CODES` — kode error jaringan (`ECONNREFUSED`, `ETIMEDOUT`,
  `EHOSTUNREACH`, `ENETUNREACH`, …).

Untuk mendeteksi lonjakan error operasional yang berkelanjutan, gunakan
`createOperationalErrorRecorder({ windowMs?, maxErrors? })` (dari
`@omnitron-dev/titan/utils`), yang mengembalikan penghitung sliding-window
`() => boolean` (default `25` error per `60_000` ms) — ini melacak eskalasi
lonjakan error, bukan memperluas set kode operasional.

## Menggabungkan semuanya {#putting-it-together}

Pola percobaan ulang / telemetri yang umum:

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

Untuk ketahanan yang siap pakai, gunakan `retry()` dan `CircuitBreaker` dari
`@omnitron-dev/titan/utils` — lihat
[Ketahanan](../resilience/overview.md).

## Pemisahan telemetri {#telemetry-partitioning}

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

Sekarang dasbor Anda dapat menampilkan "error klien" secara terpisah dari "error
server" — yang pertama biasanya merupakan bug pada klien; yang kedua biasanya
menunjukkan adanya masalah di sisi Anda.

## Kebijakan peringatan {#alerting-policy}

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

## Anti-pattern {#anti-patterns}

- **Mencoba ulang berdasarkan `instanceof Error`.** Menangkap semuanya, termasuk
  bug pemrograman (yang akan gagal lagi) dan error validasi (yang hasilnya tidak
  akan berubah). Klasifikasikan sebelum mencoba ulang.
- **Pencocokan string pada pesan error.** Rapuh. Jika pesannya berubah (i18n,
  pembaruan pustaka), klasifikasi rusak secara diam-diam. Gunakan kode error.
- **Mencoba ulang `500 INTERNAL_ERROR` secara membabi buta.** Karena
  `isRetryableError(500)` mengembalikan `true` (set yang dapat dicoba ulang adalah
  `408, 429, 500, 502, 503, 504, 507, 511`), kecualikan `ErrorCode.INTERNAL_ERROR`
  secara eksplisit dalam predikat Anda saat mencoba ulang panggilan non-idempoten
  atau saat status 500 menunjukkan bug aplikasi, bukan gangguan infrastruktur
  sementara.

→ Kembali ke [Ikhtisar Error](./overview.md).
