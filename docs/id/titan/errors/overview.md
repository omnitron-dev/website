---
sidebar_position: 1
id: "id/titan/errors/overview"
slug: "/id/docs/titan/errors/overview"
title: "Kesalahan"
description: "Sistem kesalahan bertipe yang dibangun di atas TitanError, kode status HTTP, dan factory berbasis ErrorCode."
locale: "id"
canonicalId: "titan/errors/overview"
canonicalSha256: "4232f2fd219eb592"
---

# Kesalahan {#errors}

Kesalahan di Titan adalah **nilai** — instance dari `TitanError` (atau salah satu
subkelasnya yang lebih spesifik) yang membawa kode, status bergaya HTTP,
pesan, dan objek `details` terstruktur. Kesalahan ini diserialisasi melalui
Netron dengan tetap mempertahankan identitasnya.

Halaman ini adalah titik masuknya. Detail selengkapnya tersedia di:

- [Hierarki](./hierarchy.md) — setiap kelas kesalahan.
- [Factory](./factories.md) — namespace `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Klasifikasi](./classification.md) — pengelompokan kesalahan untuk
  telemetri dan ketahanan sistem.

## Kelas dasar — `TitanError` {#the-base-class--titanerror}

```typescript
class TitanError extends Error {
  readonly code:        ErrorCode | number;
  readonly category:    ErrorCategory;
  readonly httpStatus:  number;
  readonly details:     Record<string, any>;
  readonly context:     ErrorContext;
  readonly timestamp:   number;
  readonly requestId?:     string;
  readonly correlationId?: string;
  readonly spanId?:     string;
  readonly traceId?:    string;
  // …plus isRetryable() / getRetryStrategy() / withContext() /
  //    withDetails() / toJSON() helpers
}
```

Tiga alasan mengapa kelas ini mewarisi `Error` bawaan:

- `instanceof Error` memastikan perkakas pihak ketiga tetap bekerja dengan baik.
- Properti `stack` tetap dipertahankan.
- Stack trace asinkron di Node modern terpasang secara alami.

Dibuat secara langsung jika tidak ada factory yang sesuai:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — kosakata universal {#errorcode--the-universal-vocabulary}

`ErrorCode` adalah enum yang digunakan framework untuk mengklasifikasikan kesalahan. Setiap
kode dipetakan ke:

- Status HTTP (400, 401, 404, 422, 429, 500, 503, …).
- `ErrorCategory` (kesalahan klien vs kesalahan server vs sementara).
- Pesan bawaan.
- Petunjuk kebijakan percobaan ulang (retry).

```typescript
import { ErrorCode } from '@omnitron-dev/titan/errors';

ErrorCode.BAD_REQUEST          // 400
ErrorCode.UNAUTHORIZED         // 401
ErrorCode.FORBIDDEN            // 403
ErrorCode.NOT_FOUND            // 404
ErrorCode.CONFLICT             // 409
ErrorCode.VALIDATION_ERROR     // 422
ErrorCode.RATE_LIMITED         // 429
ErrorCode.INTERNAL_ERROR       // 500
ErrorCode.SERVICE_UNAVAILABLE  // 503
// …more
```

## Melempar kesalahan yang tepat {#throwing-the-right-error}

Cara idiomatis untuk melempar kesalahan adalah melalui namespace `Errors` —
metode factory singkat yang menghasilkan `TitanError` dengan tipe yang tepat:

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

@Public()
async findById(id: string) {
  const user = await this.repo.findById(id);
  if (!user) throw Errors.notFound('user', id);
  return user;
}

@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

Namespace `Errors` memiliki metode untuk setiap kasus umum:

| Factory                      | Status | Kode                  |
| ---------------------------- | ------ | --------------------- |
| `Errors.badRequest(msg, …)`  | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`   | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`      | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)` | 404 | `NOT_FOUND`          |
| `Errors.conflict(msg, …)`    | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT`       |
| `Errors.validation(fields, opts?)` | 422 | `VALIDATION_ERROR`  |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)`  | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`    | 503    | `SERVICE_UNAVAILABLE` |

Namespace lainnya:

- **`NetronErrors`** — khusus transport (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — ketika Anda menginginkan subkelas `HttpError`
  secara spesifik.
- **`AuthErrors`** — untuk subkelas `AuthError` dan `PermissionError`
  (gunakan `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` untuk
  `RateLimitError`).

Lihat [Factory](./factories.md) untuk daftar lengkapnya.

## Kode status HTTP bersifat universal {#the-http-status-code-is-universal}

Kode status adalah jembatan antara setiap transport dan setiap
framework. Bahkan jika Anda melayani permintaan melalui WebSocket, kesalahan Anda tetap membawa
kode status bergaya HTTP sehingga klien (atau middleware apa pun) dapat melakukan perutean
berdasarkan kode tersebut.

## Di sisi klien {#on-the-client}

Netron mempertahankan kode kesalahan, status, dan detailnya di seluruh
jaringan. Klien menerima `TitanError` (atau subkelas yang sesuai) dengan
payload yang sama:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

Untuk pembedaan berbasis kelas, periksa terhadap kelas kesalahan
yang lebih spesifik (`HttpError`, `AuthError`, `PermissionError`,
`RateLimitError`, `AggregateError`, `DomainError`) — lihat
[Hierarki](./hierarchy.md).

## Kesalahan internal vs kesalahan domain {#internal-vs-domain-errors}

Dua kategori yang dibedakan oleh framework:

- **Kesalahan domain** — instance dari `TitanError` (atau subkelasnya)
  yang dilempar dari logika bisnis Anda. Terlihat oleh klien. Klien
  menerima kesalahan bertipe dengan kode, status, dan detail yang utuh.
- **Kesalahan bawaan / pihak ketiga** — dikonversi melalui `toTitanError(error)`:
  - Kesalahan validasi Zod menjadi `400 BAD_REQUEST` dengan `issues` terstruktur.
  - PostgreSQL `SQLSTATE` `22xxx` menjadi `400` dan `23xxx` menjadi `409`
    (dengan pesan yang disamarkan agar aman bagi klien).
  - Kesalahan yang membawa `.status` / `.statusCode` mempertahankan status HTTP dan
    pesannya.
  - Kesalahan pemrograman (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), kesalahan sistem (`errno` / `syscall` / `ERR_*`), dan kesalahan
    basis data lainnya disamarkan sebagai respons `500 INTERNAL_ERROR` generik sehingga
    detail internal dan stack trace tidak pernah bocor.
  - `new Error('...')` biasa tanpa penanda tersebut menjadi `500 INTERNAL_ERROR`
    dengan tetap mempertahankan pesannya (jadi jangan pernah menyisipkan rahasia atau path
    internal ke dalam pesan `Error` biasa).

**Selalu lempar `TitanError` (melalui factory) untuk kegagalan yang terlihat oleh
klien.** `throw new Error('user not found')` biasa menjadi 500
bagi pemanggil, tanpa struktur yang dapat mereka tindak lanjuti.

## Kesalahan dalam lifecycle hook {#errors-in-lifecycle-hooks}

Lifecycle hook yang melempar kesalahan akan membatalkan fase yang bersangkutan. Kesalahan
tersebut dicatat bersama nama provider atau modul yang gagal lalu dilempar ulang dari
`Application.start()` (untuk `onInit` provider atau `onStart` modul / aplikasi) atau
dicatat dan diisolasi (untuk `onStop` modul / aplikasi atau `onDestroy` provider).

Untuk kondisi yang dapat dicoba ulang di `onStart` modul (atau `app.onStart`), gunakan
helper `computeBackoff` di `@omnitron-dev/titan/utils` dengan loop percobaan ulang
Anda sendiri. Jangan biarkan kegagalan sementara membuat seluruh proses boot gagal.

## Fungsi helper {#helper-functions}

- `createError(options)` — membangun `TitanError` dari
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — mengembalikan `boolean` biasa yang memeriksa apakah
  `error` membawa `code` (tidak menyempitkan tipe `error` sebagai type guard TypeScript).
- `ensureError(value)` — memaksa nilai apa pun yang dilempar menjadi
  `TitanError`. Berguna untuk adaptor yang menangkap nilai yang tidak diketahui.
- `toTitanError(error)` — mengonversi `Error` bawaan (atau kelas kesalahan
  lainnya) menjadi `TitanError`.
- `assert(condition, errorOrMessage)` — melempar `TitanError` jika
  kondisinya bernilai falsy. Menyempitkan tipe nilainya.

Untuk pelaporan kesalahan operasional yang terstruktur dan tersamarkan kredensialnya di luar respons
RPC, `@omnitron-dev/titan/diagnostics` mengekspor `describeError`,
`redactDiagnosticText` dan `sanitizeDiagnostic` bersama kontrak
`DiagnosticEvent` / `DiagnosticSink`. Lihat
[Diagnostik operasional](../../omnitron/diagnostics.md#one-transport-independent-contract).
