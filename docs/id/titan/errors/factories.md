---
sidebar_position: 3
id: "id/titan/errors/factories"
slug: "/id/docs/titan/errors/factories"
title: "Factory Error"
description: "Namespace Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "id"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
---

# Factory Error {#error-factories}

Factory adalah fungsi yang menghasilkan `TitanError` dengan tipe yang tepat
untuk pola umum. Titan mengelompokkan factory ke dalam empat namespace.

## `Errors` — namespace umum {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Factory                                          | Status     | Kode                  |
| ------------------------------------------------ | ---------- | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400        | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401        | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403        | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404        | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409        | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409        | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422        | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429        | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408        | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500        | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501        | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503        | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401        | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403        | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | bervariasi | apa saja              |

`Errors.validation(fields, options?)` menerima array berisi
`{ field, message, code? }` (mendelegasikan ke
`ValidationError.fromFieldErrors`) — bukan string pesan.
`Errors.tooManyRequests` mengembalikan subkelas `RateLimitError`.

Katalog ini bersifat menyeluruh — periksa kode sumber untuk metode
terbaru. Gunakan `Errors.create(code, message, details)` untuk kode yang
tidak memiliki factory khusus.

## `NetronErrors` — khusus RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Membungkus kegagalan lapisan transport. Digunakan secara internal oleh Netron; Anda
biasanya menangkapnya di sisi klien alih-alih melemparkannya di sisi
server.

| Factory                                                                                          | Yang direpresentasikan                                           |
| ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                                                        | Layanan tersebut tidak ada                                       |
| `NetronErrors.methodNotFound(serviceId, method)`                                                 | Metode tersebut tidak ada pada layanan                           |
| `NetronErrors.connectionFailed(transport, address, cause?)`                                      | Tidak dapat membuat koneksi                                      |
| `NetronErrors.connectionTimeout(transport, address)`                                             | Upaya koneksi melebihi batas waktu                               |
| `NetronErrors.connectionClosed(transport, reason?)`                                              | Koneksi ditutup (penutupan bersih)                               |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)`                              | Koneksi terputus di tengah RPC (hasil tidak diketahui)           |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`                                          | Panggilan RPC melebihi tenggat waktunya                          |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)`                         | Permintaan atau respons RPC tidak valid                          |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)`          | Kegagalan tingkat peer                                           |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)`  | Kegagalan tingkat stream                                         |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)`                           | Kegagalan serialisasi/deserialisasi                              |

Masing-masing mengembalikan subkelas `NetronError` yang sesuai
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — saat Anda memerlukan subkelas `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Seperti `Errors`, tetapi menghasilkan instance `HttpError` (atau
subkelasnya) sehingga `instanceof HttpError` berfungsi:

```typescript
import { HttpErrors, HttpError } from '@omnitron-dev/titan/errors';

try {
  const user = await users.findById(userId);
  if (!user) throw HttpErrors.notFound('User not found', { userId });
} catch (e) {
  if (e instanceof HttpError) {
    console.log(e.httpStatus);
  }
  throw e;
}
```

`HttpErrors` juga menyediakan `HttpErrors.fromStatus(status, message?, details?)`
dan `HttpErrors.tooManyRequests(retryAfter?)` (mengembalikan `RateLimitError`).

## `AuthErrors` — subkelas khusus autentikasi {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Mengekspos `bearerTokenRequired`, `invalidToken`, `tokenExpired` (menghasilkan
`AuthError`), dan `insufficientPermissions` (menghasilkan `PermissionError`). Untuk
`RateLimitError`, gunakan `Errors.tooManyRequests` atau `HttpErrors.tooManyRequests`.

## Helper konversi {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Mengonversi nilai apa pun yang dilemparkan (`Error` bawaan, string, atau objek) menjadi
`TitanError`, mengklasifikasikan error Zod (`400`), PostgreSQL `SQLSTATE` `22xxx`
(`400`) / `23xxx` (`409`), error status HTTP (`.status` / `.statusCode`),
serta menyembunyikan gangguan pemrograman, sistem, dan database lainnya sebagai `500` generik:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Berguna di batas (boundary) tempat Anda tidak mengontrol nilai apa yang dilemparkan.

### `ensureError(value)` {#ensureerrorvalue}

Memaksa nilai menjadi `TitanError`. Berbeda dengan `toTitanError`, `ensureError`
selalu membungkus `Error` biasa sebagai `500 INTERNAL_ERROR` dengan pesan mentahnya
(tanpa pemetaan Zod / SQLSTATE atau penyembunyian gangguan).

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Melempar `TitanError` jika kondisinya falsy (meneruskan pesan string biasa
akan melempar `500 INTERNAL_ERROR`; teruskan instance `TitanError` untuk kode status
tertentu). Mempersempit tipe (type-narrow) pada cabang truthy:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

`assert` khusus untuk null/undefined — perlu diingat bahwa fungsi ini melempar
`500 INTERNAL_ERROR` (bukan `404`), jadi gunakan `if (!user) throw Errors.notFound(...)`
atau `assert(user != null, Errors.notFound('user', id))` untuk 404 yang ditujukan kepada klien:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

`assert` khusus dengan predikat tipe (melempar `400 BAD_REQUEST` jika
tidak cocok).

Utilitas penanganan error tambahan yang diekspor dari `@omnitron-dev/titan/errors`
meliputi `tryAsync`, `trySync`, `handleError`, `ErrorHandlerChain`,
`createErrorBoundary`, `retryWithBackoff`, `ErrorLogger`, `ErrorMatcher`, dan
`documentContractErrors`. (Perlu diperhatikan bahwa `@omnitron-dev/titan/errors` juga mengekspor
kelas `CircuitBreaker<T>` ringan yang berbeda dari `CircuitBreaker` pemancar event
lengkap di `@omnitron-dev/titan/utils`.)

## Factory kustom proyek {#custom-project-factories}

Untuk error khusus domain yang berulang di berbagai modul, bungkus
factory generik dalam helper per domain:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)    => Errors.notFound('user', id),
  emailTaken: (email: string) => Errors.alreadyExists('user', email),
  inactive:   (id: string)    => Errors.conflict('user inactive', { userId: id }),
};
```

```typescript
// users/users.service.ts
import { usersErrors } from './errors.js';

throw usersErrors.notFound(id);
```

Layak dilakukan saat error yang sama muncul di beberapa metode.
