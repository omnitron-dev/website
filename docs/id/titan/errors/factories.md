---
sidebar_position: 3
id: "id/titan/errors/factories"
slug: "/id/docs/titan/errors/factories"
title: "Factory Error"
description: "Namespace Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "id"
canonicalId: "titan/errors/factories"
canonicalSha256: "aff9751fb130d35f"
---

# Factory Error {#error-factories}

Factory adalah fungsi yang menghasilkan `TitanError` bertipe tepat
untuk pola yang umum digunakan. Titan mengelompokkan factory ke dalam empat namespace.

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

`Errors.validation(fields, options?)` menerima array
`{ field, message, code? }` (mendelegasikan ke
`ValidationError.fromFieldErrors`) — bukan string pesan.
`Errors.tooManyRequests` mengembalikan subkelas `RateLimitError`.

Katalog di atas bersifat menyeluruh — periksa kode sumber untuk metode
terbaru. Gunakan `Errors.create(code, message, details)` untuk kode yang
tidak memiliki factory khusus.

## `NetronErrors` — khusus RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Membungkus kegagalan lapisan transport. Digunakan secara internal oleh Netron;
biasanya Anda menangkap error ini di klien alih-alih melemparkannya di
server.

| Factory                                                       | Yang direpresentasikan                                 |
| ------------------------------------------------------------- | ------------------------------------------------------ |
| `NetronErrors.serviceNotFound(serviceId)`                     | Layanan tidak ditemukan                                |
| `NetronErrors.methodNotFound(serviceId, method)`              | Metode tidak ditemukan pada layanan tersebut           |
| `NetronErrors.connectionFailed(transport, address, cause?)`   | Tidak dapat membuat koneksi                            |
| `NetronErrors.connectionTimeout(transport, address)`          | Upaya koneksi kehabisan waktu (timeout)                |
| `NetronErrors.connectionClosed(transport, reason?)`           | Koneksi ditutup (penutupan bersih)                     |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | Koneksi terputus di tengah RPC (hasil tidak diketahui) |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`       | Panggilan RPC melewati batas waktu                     |
| `NetronErrors.invalidRequest(reason, details?)`               | Permintaan RPC tidak valid                             |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` | Kegagalan tingkat peer                                 |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` | Kegagalan tingkat stream                  |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | Kegagalan serialisasi/deserialisasi       |

Masing-masing mengembalikan subkelas `NetronError` yang sesuai
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — ketika Anda membutuhkan subkelas `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Mirip dengan `Errors`, tetapi menghasilkan instance `HttpError` (atau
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

## `AuthErrors` — subkelas khusus autentikasi {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Menghasilkan instance `AuthError`, `PermissionError`, atau `RateLimitError`.
Gunakan ketika penanganan berbasis kelas penting di sisi klien.

## Helper konversi {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Mengonversi nilai apa pun yang dilemparkan (`Error` bawaan, string, atau objek) menjadi
`TitanError`:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Berguna pada batas sistem tempat Anda tidak mengendalikan apa yang dilemparkan.

### `ensureError(value)` {#ensureerrorvalue}

Memaksa konversi suatu nilai menjadi `TitanError`. Sama seperti `toTitanError`, tetapi dengan
kebijakan yang sedikit berbeda untuk input non-error.

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Melemparkan `TitanError` jika kondisinya bernilai falsy. Melakukan penyempitan tipe (type narrowing) pada
cabang truthy:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

`assert` khusus untuk null/undefined:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const user = await this.repo.findById(id);
assertDefined(user, 'user not found');
// `user` is `User`, not `User | undefined`.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

`assert` khusus dengan type predicate.

## Factory kustom proyek {#custom-project-factories}

Untuk error spesifik domain yang berulang di berbagai modul, bungkus
factory generik ke dalam helper per domain:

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

Layak dilakukan ketika error yang sama muncul di beberapa metode.
