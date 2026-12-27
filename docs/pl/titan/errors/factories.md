---
sidebar_position: 3
id: "pl/titan/errors/factories"
slug: "/pl/docs/titan/errors/factories"
title: "Fabryki błędów"
description: "Przestrzenie nazw Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "pl"
canonicalId: "titan/errors/factories"
canonicalSha256: "aff9751fb130d35f"
---

# Fabryki błędów {#error-factories}

Fabryka to funkcja tworząca odpowiednio otypowany błąd `TitanError`
dla typowego wzorca. Titan grupuje fabryki w czterech przestrzeniach nazw.

## `Errors` — ogólna przestrzeń nazw {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Fabryka                                          | Status | Kod                   |
| ------------------------------------------------ | ------ | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404    | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409    | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422    | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429    | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408    | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500    | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501    | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503    | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401    | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403    | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | różny  | dowolny               |

`Errors.validation(fields, options?)` przyjmuje tablicę obiektów
`{ field, message, code? }` (delegując do
`ValidationError.fromFieldErrors`) — nie ciąg znaków z komunikatem.
`Errors.tooManyRequests` zwraca podklasę `RateLimitError`.

Katalog jest wyczerpujący — aktualną listę metod znajdziesz
w kodzie źródłowym. Dla kodów bez dedykowanej fabryki użyj
`Errors.create(code, message, details)`.

## `NetronErrors` — specyficzne dla RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Opakowuje błędy warstwy transportowej. Są używane wewnętrznie przez Netron;
zazwyczaj przechwytuje się je po stronie klienta, a nie rzuca
na serwerze.

| Fabryka                                                                  | Co reprezentuje                                       |
| ------------------------------------------------------------------------ | ----------------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                                | Brak takiej usługi                                    |
| `NetronErrors.methodNotFound(serviceId, method)`                         | Brak takiej metody w usłudze                          |
| `NetronErrors.connectionFailed(transport, address, cause?)`              | Nie udało się nawiązać połączenia                     |
| `NetronErrors.connectionTimeout(transport, address)`                     | Przekroczono limit czasu próby połączenia             |
| `NetronErrors.connectionClosed(transport, reason?)`                      | Połączenie zamknięte (czyste rozłączenie)             |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)`      | Połączenie zanikło w trakcie RPC (wynik nieznany)     |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`                  | Wywołanie RPC przekroczyło limit czasu                |
| `NetronErrors.invalidRequest(reason, details?)`                          | Nieprawidłowo sformułowane żądanie RPC                |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)`            | Błędy na poziomie peera                               |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` | Błędy na poziomie strumienia                        |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)`   | Błędy serializacji i deserializacji                   |

Każda z nich zwraca pasującą podklasę `NetronError`
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — gdy potrzebujesz podklasy `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Działa podobnie do `Errors`, ale tworzy instancje `HttpError` (lub jego
podklas), dzięki czemu działa sprawdzenie `instanceof HttpError`:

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

## `AuthErrors` — podklasy specyficzne dla uwierzytelniania {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Tworzy instancje `AuthError`, `PermissionError` lub `RateLimitError`.
Używaj, gdy po stronie klienta istotne jest rozróżnianie błędów na podstawie klas.

## Funkcje pomocnicze do konwersji {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Konwertuje dowolną rzuconą wartość (natywny `Error`, ciąg znaków, obiekt)
na `TitanError`:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Przydatne na granicach systemu, gdzie nie masz kontroli nad tym, co jest rzucane.

### `ensureError(value)` {#ensureerrorvalue}

Wymusza konwersję wartości na `TitanError`. Działa tak samo jak `toTitanError`,
ale ma nieco inną politykę dla danych wejściowych niebędących błędami.

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Rzuca `TitanError`, jeśli warunek ma wartość fałszywą (falsy). Zawęża typ
w gałęzi prawdziwej:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

Wyspecjalizowana funkcja `assert` dla wartości null/undefined:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const user = await this.repo.findById(id);
assertDefined(user, 'user not found');
// `user` is `User`, not `User | undefined`.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Wyspecjalizowana funkcja `assert` z predykatem typu.

## Własne fabryki projektowe {#custom-project-factories}

W przypadku błędów domenowych powtarzających się w wielu modułach opakuj
ogólne fabryki w pomocnika domenowego:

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

Warto tak robić, gdy ten sam błąd występuje w wielu metodach.
