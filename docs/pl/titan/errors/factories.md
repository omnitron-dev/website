---
sidebar_position: 3
id: "pl/titan/errors/factories"
slug: "/pl/docs/titan/errors/factories"
title: "Fabryki błędów"
description: "Przestrzenie nazw Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "pl"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
---

# Fabryki błędów {#error-factories}

Fabryka to funkcja zwracająca odpowiednio typowany obiekt `TitanError`
dla typowego scenariusza. Titan grupuje fabryki w czterech przestrzeniach nazw.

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
`{ field, message, code? }` (delegując wywołanie do
`ValidationError.fromFieldErrors`), a nie łańcuch tekstowy z komunikatem.
`Errors.tooManyRequests` zwraca podklasę `RateLimitError`.

Katalog jest wyczerpujący — sprawdź kod źródłowy, aby poznać
najnowsze metody. Dla kodów bez dedykowanej fabryki użyj
`Errors.create(code, message, details)`.

## `NetronErrors` — błędy specyficzne dla RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Opakowuje błędy warstwy transportowej. Jest używana wewnętrznie przez Netron;
zazwyczaj przechwytuje się te błędy po stronie klienta, zamiast rzucać je na
serwerze.

| Fabryka                                                       | Co reprezentuje                             |
| ------------------------------------------------------------- | ------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                     | Brak takiej usługi                          |
| `NetronErrors.methodNotFound(serviceId, method)`              | Brak takiej metody w usłudze                |
| `NetronErrors.connectionFailed(transport, address, cause?)`   | Nie udało się nawiązać połączenia           |
| `NetronErrors.connectionTimeout(transport, address)`          | Przekroczono limit czasu próby połączenia   |
| `NetronErrors.connectionClosed(transport, reason?)`           | Połączenie zamknięte (czyste zakończenie)   |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | Połączenie zostało zerwane w trakcie wywołania RPC (wynik nieznany) |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`       | Wywołanie RPC przekroczyło wyznaczony limit czasu |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)` | Nieprawidłowo sformatowane żądanie lub odpowiedź RPC |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)` | Błędy na poziomie peera |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | Błędy na poziomie strumienia |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | Błędy serializacji lub deserializacji |

Każda fabryka zwraca odpowiadającą jej podklasę `NetronError`
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — gdy potrzebujesz podklasy `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Działa podobnie do `Errors`, ale tworzy instancje klasy `HttpError` (lub jej
podklas), dzięki czemu sprawdzenie `instanceof HttpError` zwraca prawdę:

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

`HttpErrors` udostępnia także metody `HttpErrors.fromStatus(status, message?, details?)`
oraz `HttpErrors.tooManyRequests(retryAfter?)` (zwracającą `RateLimitError`).

## `AuthErrors` — podklasy specyficzne dla uwierzytelniania {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Udostępnia metody `bearerTokenRequired`, `invalidToken`, `tokenExpired` (tworzące
`AuthError`) oraz `insufficientPermissions` (tworzącą `PermissionError`). Dla
`RateLimitError` użyj `Errors.tooManyRequests` lub `HttpErrors.tooManyRequests`.

## Funkcje pomocnicze konwersji {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Konwertuje dowolną rzuconą wartość (natywny obiekt `Error`, łańcuch tekstowy, obiekt)
na `TitanError`, klasyfikując błędy Zod (`400`), kody PostgreSQL `SQLSTATE` `22xxx`
(`400`) / `23xxx` (`409`), błędy ze statusem HTTP (`.status` / `.statusCode`)
oraz maskując błędy programistyczne, systemowe i pozostałe błędy bazodanowe jako ogólne błędy `500`:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Przydatne na granicach aplikacji, gdzie nie masz kontroli nad tym, jakie błędy są rzucane.

### `ensureError(value)` {#ensureerrorvalue}

Wymusza konwersję wartości do `TitanError`. W przeciwieństwie do `toTitanError`, funkcja `ensureError`
zawsze opakowuje zwykły `Error` jako `500 INTERNAL_ERROR` z jego oryginalnym komunikatem
(bez mapowania Zod / SQLSTATE ani maskowania błędów).

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Rzuca `TitanError`, jeśli warunek ma wartość fałszywą (przekazanie zwykłego komunikatu tekstowego
rzuca `500 INTERNAL_ERROR`; aby użyć konkretnego kodu statusu, przekaż instancję `TitanError`).
Zawęża typ w gałęzi prawdziwej:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

Wyspecjalizowana wersja `assert` dla wartości null/undefined — pamiętaj, że rzuca ona
`500 INTERNAL_ERROR` (a nie `404`), dlatego w przypadku błędów 404 widocznych dla klienta użyj `if (!user) throw Errors.notFound(...)`
lub `assert(user != null, Errors.notFound('user', id))`:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Wyspecjalizowana wersja `assert` z predykatem typu (rzuca `400 BAD_REQUEST` w przypadku
niezgodności).

Dodatkowe narzędzia do obsługi błędów eksportowane z `@omnitron-dev/titan/errors`
to m.in. `tryAsync`, `trySync`, `handleError`, `ErrorHandlerChain`,
`createErrorBoundary`, `retryWithBackoff`, `ErrorLogger`, `ErrorMatcher` oraz
`documentContractErrors`. (Pamiętaj, że `@omnitron-dev/titan/errors` eksportuje również
lekką klasę `CircuitBreaker<T>`, która różni się od pełnej klasy
`CircuitBreaker` emitującej zdarzenia z pakietu `@omnitron-dev/titan/utils`.)

## Własne fabryki w projekcie {#custom-project-factories}

W przypadku błędów specyficznych dla domeny, które powtarzają się w wielu modułach,
opakuj ogólne fabryki w funkcje pomocnicze przypisane do danej domeny:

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

Warto to stosować, gdy ten sam błąd pojawia się w wielu metodach.
