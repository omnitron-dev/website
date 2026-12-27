---
sidebar_position: 2
id: "id/titan/errors/hierarchy"
slug: "/id/docs/titan/errors/hierarchy"
title: "Hierarki Error"
description: "Kelas yang diekspor framework — serta kode yang mengklasifikasikan jenisnya."
locale: "id"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "f50ef04bfcdaf503"
---

# Hierarki Error {#error-hierarchy}

Titan membedakan antara **kelas** (tipe JavaScript yang dapat Anda
periksa dengan `instanceof`) dan **kode** (nilai enum `ErrorCode` yang
mengklasifikasikan error yang mendasarinya). Sebagian besar error merupakan
instans `TitanError` dengan `ErrorCode` tertentu; beberapa di antaranya
memiliki subkelas khusus.

## Hierarki kelas {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError

  class TitanError {
    +code: ErrorCode | number
    +category: ErrorCategory
    +httpStatus: number
    +details: object
    +context?: ErrorContext
    +correlationId?: string
    +traceId?: string
  }
  class HttpError { +httpStatus }
  class AuthError { 401 }
  class PermissionError { 403 }
  class RateLimitError { 429 }
  class AggregateError { +errors }
  class DomainError { +domainCode }
```

Itulah pohon kelas yang lengkap.

Error seperti "not found" (404), "conflict" (409), dan "validation" (422)
**bukanlah** kelas terpisah — semuanya adalah instans `TitanError`
dengan `code: ErrorCode.NOT_FOUND`, `ErrorCode.CONFLICT`, dan
`ErrorCode.VALIDATION_ERROR`. Gunakan namespace `Errors` untuk melempar
error tersebut; gunakan `e.code === ErrorCode.X` untuk membedakannya di sisi klien.

## Subkelas khusus — saat identitas kelas penting {#the-narrow-subclasses--when-class-identity-matters}

Tiga subkelas dibuat khusus karena memerlukan field tambahan di luar
apa yang dibawa oleh `TitanError`:

### `AuthError` (401) {#autherror-401}

Kegagalan autentikasi. Membawa konteks khusus autentikasi (penyedia,
alasan, serta petunjuk bagi klien mengenai cara melakukan autentikasi ulang).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Tangkap menggunakan `instanceof AuthError` saat Anda menginginkan penanganan
khusus autentikasi (misalnya mengarahkan ulang ke halaman login). Argumen
ketiga `options` membawa `{ authType, realm }` untuk header `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Kegagalan otorisasi — pemanggil dikenali tetapi tidak memiliki scope atau
peran yang tepat. Membawa kapabilitas yang hilang untuk keperluan diagnostik.

```typescript
import { PermissionError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new PermissionError('users:write scope required', undefined, {
  requiredPermission: 'users:write',
  userPermissions:    ['users:read'],
});

// Or use the static factory:
throw PermissionError.insufficientPermissions('users:write', ['users:read']);
```

### `RateLimitError` (429) {#ratelimiterror-429}

Pembatasan laju (throttling). Membawa petunjuk retry-after:

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` menerima `{ limit, remaining, resetTime, retryAfter }`;
`getRateLimitHeaders()` menghasilkan header respons `X-RateLimit-*` /
`Retry-After` yang sesuai.

### `AggregateError` {#aggregateerror}

Beberapa error digabungkan menjadi satu. Berguna saat operasi batch
gagal sebagian:

```typescript
import { AggregateError, toTitanError, type TitanError } from '@omnitron-dev/titan/errors';

const errors: TitanError[] = [];
for (const item of batch) {
  try {
    await this.processItem(item);
  } catch (e) {
    errors.push(toTitanError(e));
  }
}
if (errors.length > 0) {
  // Constructor is positional: (errors[], options?). Code is MULTIPLE_ERRORS (600),
  // message is auto-generated ("N errors occurred"); pass { deduplicate: true } to
  // collapse identical code+message pairs.
  throw new AggregateError(errors, { deduplicate: true });
}
```

Error yang digabungkan diekspos pada `.errors`, beserta ringkasan satu baris
`.summary`. `TitanError.aggregate(errors, opts?)` adalah pintasan statis
yang setara.

### `DomainError` {#domainerror}

Dasar untuk kelas error khusus proyek. Gunakan helper `defineDomainCodes`
untuk mendeklarasikan namespace kode bertipe, lalu buat error darinya:

```typescript
import { defineDomainCodes, DomainError } from '@omnitron-dev/titan/errors';

// Code config keys are `status` (HTTP) + `message` (+ optional `retryable`).
const BillingCodes = defineDomainCodes('BILLING', {
  CARD_DECLINED:        { status: 402, message: 'Payment declined' },
  INSUFFICIENT_BALANCE: { status: 409, message: 'Insufficient balance' },
  FRAUD_DETECTED:       { status: 403, message: 'Fraudulent activity detected' },
});

// BillingCodes.CARD_DECLINED is the string 'BILLING_CARD_DECLINED'.
// DomainError takes { domainCode, httpStatus?, message, details? }.
throw new DomainError({
  domainCode: BillingCodes.CARD_DECLINED,
  httpStatus: 402,
  message:    'Card 4242 declined',
  details:    { last4: '4242', reason: 'do_not_honor' },
});
```

Framework ini menyediakan helper `createDomainErrorFactory`,
`createSimpleDomainFactory`, `isDomainCode`, `isDomainError`, dan
`getDomainCode` untuk pengetikan yang lebih kaya — lihat kode sumber
untuk signature terkini.

## Penggunaan luas `ErrorCode` {#the-wide-use-of-errorcode}

Untuk semua hal yang *tidak* ada di pohon kelas di atas, gunakan
`ErrorCode` yang sesuai:

| Status | Kode                       | Lempar melalui                     |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` atau `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` atau `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` atau `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (jarang; biasanya dibungkus oleh framework) |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

Namespace `NetronErrors` mencakup kegagalan khusus transport:
`serviceNotFound`, `methodNotFound`, `connectionFailed`,
`connectionTimeout`, `connectionClosed`, `transportLost`,
`peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`,
`serializeEncode`/`serializeDecode`. Semuanya menghasilkan subkelas
`NetronError` yang sesuai (`ServiceNotFoundError`, `TransportError`,
`RpcError`, …) dengan kode yang tepat.

## Pembedaan di sisi klien {#discrimination-on-the-client}

Ada dua cara, dan keduanya didukung:

```typescript
import { TitanError, ErrorCode, AuthError, PermissionError, RateLimitError }
  from '@omnitron-dev/titan/errors';

catch (e) {
  // By class (works for the four subclasses above + DomainError)
  if (e instanceof AuthError)        return redirectToLogin();
  if (e instanceof PermissionError)  return showForbiddenScreen();
  if (e instanceof RateLimitError)   return backoff(e.details.retryAfter);

  // By code (for everything else)
  if (e instanceof TitanError) {
    switch (e.code) {
      case ErrorCode.NOT_FOUND:        return show404();
      case ErrorCode.CONFLICT:         return showConflict(e.details);
      case ErrorCode.VALIDATION_ERROR: return showFormErrors(e.details);
    }
  }

  // Unknown — re-throw
  throw e;
}
```

Gunakan dispatch berbasis kelas saat Anda memiliki subkelas. Gunakan
dispatch berbasis kode untuk varian `TitanError` lainnya yang beragam.
