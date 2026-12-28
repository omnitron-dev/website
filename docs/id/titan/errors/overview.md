---
sidebar_position: 1
id: "id/titan/errors/overview"
slug: "/id/docs/titan/errors/overview"
title: "Kesalahan"
description: "Sistem error bertipe yang dibangun di atas TitanError, kode status HTTP, dan factory berbasis ErrorCode."
locale: "id"
canonicalId: "titan/errors/overview"
canonicalSha256: "419fef0b16e1975e"
---

# Kesalahan {#errors}

Error di Titan adalah **nilai** — instance dari `TitanError` (atau salah satu
subkelas spesifiknya) yang membawa kode, status bergaya HTTP,
pesan, dan objek `details` terstruktur. Nilai-nilai ini diserialisasi
melalui Netron dengan tetap mempertahankan identitasnya.

Halaman ini merupakan titik masuk utama. Detail selengkapnya tersedia di:

- [Hierarki](./hierarchy.md) — setiap kelas error.
- [Factory](./factories.md) — namespace `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Klasifikasi](./classification.md) — pengelompokan error untuk
  telemetri dan ketahanan (resilience).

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

- `instanceof Error` membuat perkakas pihak ketiga tetap bekerja dengan baik.
- Properti `stack` tetap dipertahankan.
- Async stack trace di Node modern terlampir secara alami.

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

`ErrorCode` adalah enum yang digunakan framework untuk mengklasifikasikan error. Setiap
kode dipetakan ke:

- Status HTTP (400, 401, 404, 422, 429, 500, 503, …).
- `ErrorCategory` (error klien vs error server vs transien).
- Pesan bawaan.
- Petunjuk kebijakan coba ulang (retry policy).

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

Cara idiomatis untuk melempar error adalah melalui namespace `Errors` —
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

| Factory                               | Status | Kode                  |
| ------------------------------------- | ------ | --------------------- |
| `Errors.badRequest(msg, …)`           | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`            | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`               | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`      | 404    | `NOT_FOUND`           |
| `Errors.conflict(msg, …)`             | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409    | `CONFLICT`            |
| `Errors.validation(fields, opts?)`    | 422    | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)` | 429    | `TOO_MANY_REQUESTS`   |
| `Errors.internal(msg, ...)`           | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`             | 503    | `SERVICE_UNAVAILABLE` |

Namespace lainnya:

- **`NetronErrors`** — spesifik transport (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — digunakan saat Anda menginginkan subkelas `HttpError`
  secara spesifik.
- **`AuthErrors`** — untuk subkelas `AuthError` / `PermissionError` /
  `RateLimitError`.

Lihat [Factory](./factories.md) untuk daftar lengkapnya.

## Kode status HTTP bersifat universal {#the-http-status-code-is-universal}

Kode status adalah jembatan antara setiap transport dan setiap
framework. Bahkan jika Anda melayani permintaan melalui WebSocket, error Anda tetap
membawa kode status bergaya HTTP sehingga klien (atau middleware mana pun) dapat
melakukan routing berdasarkan kode tersebut.

## Di sisi klien {#on-the-client}

Netron mempertahankan kode error, status, dan detail saat melintasi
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

Untuk pembedaan berbasis kelas, periksa terhadap kelas error yang
lebih spesifik (`HttpError`, `AuthError`, `PermissionError`,
`RateLimitError`, `AggregateError`, `DomainError`) — lihat
[Hierarki](./hierarchy.md).

## Error internal vs error domain {#internal-vs-domain-errors}

Dua kategori yang dibedakan oleh framework:

- **Error domain** — instance dari `TitanError` (atau subkelasnya)
  yang dilempar dari logika bisnis Anda. Terlihat oleh klien. Klien
  menerima error bertipe dengan kode, status, dan detail yang utuh.
- **Error internal** — instance `Error` bawaan yang lolos keluar dari
  kode layanan Anda. Framework membungkusnya sebagai
  `INTERNAL_ERROR` (status 500), mencatat error asli beserta stack
  lengkapnya ke log, dan mengirimkan pesan generik ke klien. Klien
  tidak pernah melihat stack trace atau nama kelas internal Anda.

**Selalu lempar `TitanError` (melalui factory) untuk kegagalan yang perlu
terlihat oleh klien.** `throw new Error('user not found')` biasa akan menjadi status
500 bagi pemanggil, tanpa struktur yang dapat mereka tindak lanjuti.

## Error di lifecycle hook {#errors-in-lifecycle-hooks}

Lifecycle hook yang melempar error akan membatalkan fase yang bersangkutan. Error
tersebut dicatat ke log dengan nama provider yang gagal dan dilempar ulang dari
`Application.start()` (untuk `onInit` / `onStart`) atau dicatat ke log dan
diisolasi (untuk `onStop` / `onDestroy`).

Untuk kondisi yang dapat dicoba ulang di `onStart`, gunakan helper `computeBackoff`
di `@omnitron-dev/titan/utils` dengan loop coba ulang Anda sendiri. Jangan
biarkan kegagalan transien menghentikan seluruh proses boot.

## Fungsi helper {#helper-functions}

- `createError(options)` — membangun `TitanError` dari
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — pemeriksaan penyempitan tipe (type-narrow) untuk
  kode tertentu.
- `ensureError(value)` — mengonversi nilai apa pun yang dilempar menjadi
  `TitanError`. Berguna untuk adapter yang menangkap nilai yang tidak diketahui.
- `toTitanError(error)` — mengonversi `Error` bawaan (atau kelas
  error lainnya) menjadi `TitanError`.
- `assert(condition, errorOrMessage)` — melempar `TitanError` jika
  kondisi bernilai falsy. Menyempitkan tipe nilainya.

Untuk pelaporan error operasional yang terstruktur dan kredensialnya disamarkan di luar
respons RPC, `@omnitron-dev/titan/diagnostics` mengekspor `describeError`,
`redactDiagnosticText`, dan `sanitizeDiagnostic` bersama kontrak
`DiagnosticEvent` / `DiagnosticSink`. Lihat
[Diagnostik operasional](../../omnitron/diagnostics.md#one-transport-independent-contract).
