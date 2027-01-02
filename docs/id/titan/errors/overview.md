---
sidebar_position: 1
id: "id/titan/errors/overview"
slug: "/id/docs/titan/errors/overview"
title: "Error"
description: "Sistem error bertipe yang dibangun di atas TitanError, kode status HTTP, dan factory berbasis ErrorCode."
locale: "id"
canonicalId: "titan/errors/overview"
canonicalSha256: "879aeec551b16d33"
---

# Error {#errors}

Error di Titan adalah **nilai** — instance dari `TitanError` (atau salah satu
subkelasnya yang lebih spesifik) yang membawa kode, status bergaya HTTP,
pesan, dan objek `details` yang terstruktur. Nilai-nilai ini diserialisasi melintasi
Netron dengan mempertahankan identitasnya.

Halaman ini adalah titik awal. Detail lengkapnya ada di:

- [Hierarki](./hierarchy.md) — setiap kelas error.
- [Factory](./factories.md) — namespace `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Klasifikasi](./classification.md) — pengelompokan error untuk
  telemetri dan ketahanan (*resilience*).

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

Tiga alasan kelas ini mewarisi dari `Error` bawaan:

- `instanceof Error` menjaga kompatibilitas dengan perkakas pihak ketiga.
- Properti `stack` tetap dipertahankan.
- Jejak tumpukan (*stack trace*) asinkron di Node modern terlampir secara alami.

Dibuat langsung ketika tidak ada factory yang sesuai:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — kosakata universal {#errorcode--the-universal-vocabulary}

`ErrorCode` adalah enum yang digunakan framework untuk mengklasifikasikan error. Setiap
kode memetakan ke:

- Status HTTP (400, 401, 404, 422, 429, 500, 503, …).
- `ErrorCategory` (error klien vs error server vs transien).
- Pesan bawaan (*default*).
- Petunjuk kebijakan percobaan ulang (*retry policy*).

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

## Melempar error yang tepat {#throwing-the-right-error}

Cara idiomatis untuk melempar (*throw*) error adalah melalui namespace `Errors` —
metode factory singkat yang menghasilkan `TitanError` bertipe tepat:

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
framework. Bahkan jika Anda melayani melalui WebSocket, error Anda tetap membawa
kode status bergaya HTTP sehingga klien (atau middleware apa pun) dapat melakukan perutean
berdasarkan kode tersebut.

## Di sisi klien {#on-the-client}

Netron mempertahankan `code`, `httpStatus`, `message`, dan `details` error
melintasi jaringan (*wire*). Klien jarak jauh menerima `TitanError` dengan payload tersebut
tetap utuh (di seluruh transport biner dan `@omnitron-dev/netron-browser`,
error yang dideserialisasi dari jaringan tiba sebagai `TitanError`; hanya
`parseHttpError` milik Node HTTP yang juga merekonstruksi `AuthError` untuk `401` dan
`RateLimitError` untuk `429` — `PermissionError`, `DomainError`, dan
`AggregateError` tidak pernah direkonstruksi sebagai subkelas di klien jarak jauh):

```typescript
import { TitanError, ErrorCode, getDomainCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

Di klien jarak jauh, selalu bedakan menggunakan `e instanceof TitanError` bersama
dengan `e.code` (atau `getDomainCode(e)` untuk kode khusus domain). Gunakan
pemeriksaan `instanceof` subkelas yang lebih spesifik (`AuthError`, `PermissionError`,
`RateLimitError`, `AggregateError`, `DomainError`) hanya untuk penangkapan dalam proses (*in-process*)
(atau Node HTTP `401` / `429`) — lihat [Hierarki](./hierarchy.md).

## Error internal vs error domain {#internal-vs-domain-errors}

Dua kategori yang dibedakan oleh framework:

- **Error domain** — instance dari `TitanError` (atau subkelasnya)
  yang dilempar dari logika bisnis Anda. Terlihat oleh klien. Klien
  menerima error bertipe dengan kode, status, dan detail yang utuh.
- **Error bawaan / pihak ketiga** — dikonversi melalui `toTitanError(error)`:
  - Error validasi Zod menjadi `400 BAD_REQUEST` dengan `issues` yang terstruktur.
  - PostgreSQL `SQLSTATE` `22xxx` menjadi `400` dan `23xxx` menjadi `409`
    (dengan pesan yang disamarkan agar aman bagi klien).
  - Error yang membawa `.status` / `.statusCode` mempertahankan status HTTP dan
    pesannya.
  - Kesalahan pemrograman (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), error sistem (`errno` / `syscall` / `ERR_*`), dan kesalahan
    basis data lainnya disamarkan sebagai respons generik `500 INTERNAL_ERROR` sehingga
    detail internal dan jejak tumpukan tidak pernah bocor.
  - `new Error('...')` biasa tanpa penanda tersebut menjadi `500 INTERNAL_ERROR`
    sambil mempertahankan pesannya (oleh karena itu, jangan pernah menyisipkan rahasia atau jalur internal
    ke dalam pesan `Error` biasa).

**Selalu lempar `TitanError` (melalui factory) untuk kegagalan yang terlihat oleh
klien.** `throw new Error('user not found')` biasa akan menjadi 500
bagi pemanggil, tanpa struktur apa pun yang dapat mereka tindak lanjuti.

## Error dalam hook siklus hidup {#errors-in-lifecycle-hooks}

Penanganan kegagalan bergantung pada fasenya:

- **Provider eager `onInit()` / `@PostConstruct`** — menolak
  `Application.create()` selama `eagerlyInitialize()` (hook tersisa apa pun
  yang disapu oleh `container.initialize()` di akhir `start()` akan mencatat error tanpa
  membatalkan proses start).
- **Modul atau aplikasi `onStart`** — mencatat modul/hook yang gagal, membatalkan (*roll back*)
  modul yang telah dimulai dalam urutan terbalik, membuang (*dispose*) container, dan melempar ulang
  dari `Application.start()`.
- **Aplikasi `onStop`** — melempar ulang kecuali `app.stop({ force: true })` diberikan.
- **Modul `onStop` dan provider `onDestroy`** — dicatat dan diisolasi selama
  penghentian teratur (*graceful shutdown*) sehingga hook pembersihan (*teardown*) yang tersisa tetap berjalan (`app.stop({ graceful: false })`
  tanpa `force: true` akan melempar ulang error `onStop` modul).

Untuk kondisi yang dapat dicoba ulang pada `onStart` modul (atau `app.onStart`), gunakan
helper `computeBackoff` di `@omnitron-dev/titan/utils` dengan loop percobaan ulang
Anda sendiri. Jangan biarkan kegagalan transien menghentikan seluruh proses boot.

## Fungsi helper {#helper-functions}

- `createError(options)` — membangun `TitanError` dari
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — mengembalikan `boolean` biasa yang memeriksa apakah
  `error` membawa `code` (fungsi ini tidak mempersempit tipe `error` sebagai TypeScript type guard).
- `ensureError(value)` — memaksa nilai apa pun yang dilempar menjadi
  `TitanError`. Berguna untuk adaptor yang menangkap nilai bertipe unknown.
- `toTitanError(error)` — mengonversi `Error` bawaan (atau kelas error
  lainnya) menjadi `TitanError`.
- `assert(condition, errorOrMessage)` — melempar `TitanError` jika
  kondisi bernilai falsy. Mempersempit tipe (*type-narrow*) nilai tersebut.

Untuk pelaporan error operasional yang terstruktur dan kredensialnya disensor di luar respons
RPC, `@omnitron-dev/titan/diagnostics` mengekspor `describeError`,
`redactDiagnosticText` dan `sanitizeDiagnostic` bersama dengan kontrak
`DiagnosticEvent` / `DiagnosticSink`. Lihat
[Diagnostik operasional](../../omnitron/diagnostics.md#one-transport-independent-contract).
