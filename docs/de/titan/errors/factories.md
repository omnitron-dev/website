---
sidebar_position: 3
id: "de/titan/errors/factories"
slug: "/de/docs/titan/errors/factories"
title: "Fehler-Factories"
description: "Die Namespaces Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "de"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
---

# Fehler-Factories {#error-factories}

Eine Factory ist eine Funktion, die einen korrekt typisierten `TitanError`
für ein häufiges Muster erzeugt. Titan gruppiert Factories in vier Namespaces.

## `Errors` — der allgemeine Namespace {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Factory                                          | Status   | Code                  |
| ------------------------------------------------ | -------- | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400      | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401      | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403      | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404      | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409      | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409      | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422      | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429      | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408      | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500      | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501      | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503      | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401      | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403      | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | variiert | beliebig              |

`Errors.validation(fields, options?)` erwartet ein Array von
`{ field, message, code? }` (und delegiert an
`ValidationError.fromFieldErrors`) — keinen Meldungs-String.
`Errors.tooManyRequests` gibt eine `RateLimitError`-Unterklasse zurück.

Der Katalog ist vollständig — prüfen Sie den Quellcode für die aktuellsten
Methoden. Verwenden Sie `Errors.create(code, message, details)` für Codes,
die keine eigene Factory besitzen.

## `NetronErrors` — RPC-spezifisch {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Kapselt Fehler der Transportschicht. Wird intern von Netron verwendet; in der
Regel fangen Sie diese Fehler auf Client-Seite ab, statt sie auf dem Server
auszulösen.

| Factory                                                       | Bedeutung                                   |
| ------------------------------------------------------------- | ------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                     | Dienst existiert nicht                      |
| `NetronErrors.methodNotFound(serviceId, method)`              | Methode existiert nicht auf dem Dienst      |
| `NetronErrors.connectionFailed(transport, address, cause?)`   | Verbindung konnte nicht hergestellt werden  |
| `NetronErrors.connectionTimeout(transport, address)`          | Zeitüberschreitung beim Verbindungsversuch  |
| `NetronErrors.connectionClosed(transport, reason?)`           | Verbindung geschlossen (sauberes Herunterfahren) |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | Verbindung mitten im RPC abgebrochen (Ergebnis unbekannt) |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`       | RPC-Aufruf hat sein Zeitlimit überschritten |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)` | Fehlerhafte RPC-Anfrage oder -Antwort |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)` | Fehler auf Peer-Ebene |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | Fehler auf Stream-Ebene |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | (De-)Serialisierungsfehler |

Jede Factory gibt die passende `NetronError`-Unterklasse zurück
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — wenn Sie eine `HttpError`-Unterklasse benötigen {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Wie `Errors`, erzeugt jedoch `HttpError`-Instanzen (oder deren
Unterklassen), sodass `instanceof HttpError` funktioniert:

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

`HttpErrors` stellt außerdem `HttpErrors.fromStatus(status, message?, details?)`
und `HttpErrors.tooManyRequests(retryAfter?)` (gibt `RateLimitError` zurück) bereit.

## `AuthErrors` — Auth-spezifische Unterklassen {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Stellt `bearerTokenRequired`, `invalidToken`, `tokenExpired` (erzeugen
`AuthError`) sowie `insufficientPermissions` (erzeugt `PermissionError`) bereit. Für
`RateLimitError` verwenden Sie `Errors.tooManyRequests` oder `HttpErrors.tooManyRequests`.

## Konvertierungs-Hilfsfunktionen {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Konvertiert jeden ausgelösten Wert (ein natives `Error`-Objekt, einen String, ein Objekt) in
einen `TitanError`. Dabei werden Zod-Fehler (`400`), PostgreSQL-`SQLSTATE` `22xxx`
(`400`) / `23xxx` (`409`) sowie HTTP-Statusfehler (`.status` / `.statusCode`) klassifiziert
und Programmier-, System- und sonstige Datenbankfehler als generische `500`-Fehler maskiert:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Nützlich an Systemgrenzen, an denen Sie nicht kontrollieren, was ausgelöst wird.

### `ensureError(value)` {#ensureerrorvalue}

Wandelt einen Wert in einen `TitanError` um. Im Gegensatz zu `toTitanError`
verpackt `ensureError` ein einfaches `Error`-Objekt immer als `500 INTERNAL_ERROR` mit seiner unveränderten Meldung
(ohne Zod- / SQLSTATE-Mapping oder Fehlermaskierung).

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Löst einen `TitanError` aus, wenn die Bedingung falsy ist (die Übergabe eines einfachen String-Texts
löst `500 INTERNAL_ERROR` aus; übergeben Sie eine `TitanError`-Instanz für einen spezifischen Statuscode).
Verengt den Typ im truthy-Zweig:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

Spezialisiertes `assert` für null/undefined — beachten Sie, dass es
`500 INTERNAL_ERROR` auslöst (nicht `404`). Verwenden Sie daher `if (!user) throw Errors.notFound(...)`
oder `assert(user != null, Errors.notFound('user', id))` für clientseitige 404-Fehler:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Spezialisiertes `assert` mit einem Type-Predicate (löst bei Abweichung
`400 BAD_REQUEST` aus).

Weitere Hilfsfunktionen zur Fehlerbehandlung, die von `@omnitron-dev/titan/errors` exportiert werden,
umfassen `tryAsync`, `trySync`, `handleError`, `ErrorHandlerChain`,
`createErrorBoundary`, `retryWithBackoff`, `ErrorLogger`, `ErrorMatcher` und
`documentContractErrors`. (Beachten Sie, dass `@omnitron-dev/titan/errors` auch
eine leichtgewichtige `CircuitBreaker<T>`-Klasse exportiert, die sich vom vollständigen,
Event-emittierenden `CircuitBreaker` in `@omnitron-dev/titan/utils` unterscheidet.)

## Projektspezifische Factories {#custom-project-factories}

Für domänenspezifische Fehler, die modulübergreifend auftreten, können Sie die
generischen Factories in einer domänenspezifischen Hilfsfunktion kapseln:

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

Lohnt sich, wenn derselbe Fehler in mehreren Methoden auftritt.
