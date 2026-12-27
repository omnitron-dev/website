---
sidebar_position: 3
id: "de/titan/errors/factories"
slug: "/de/docs/titan/errors/factories"
title: "Fehler-Factories"
description: "Die Namespaces Errors, NetronErrors, HttpErrors und AuthErrors."
locale: "de"
canonicalId: "titan/errors/factories"
canonicalSha256: "aff9751fb130d35f"
---

# Fehler-Factories {#error-factories}

Eine Factory ist eine Funktion, die für ein gängiges Muster einen korrekt typisierten `TitanError` erzeugt. Titan gruppiert Factories in vier Namespaces.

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

`Errors.validation(fields, options?)` erwartet ein Array von `{ field, message, code? }` (und delegiert an `ValidationError.fromFieldErrors`) — keinen Nachrichten-String. `Errors.tooManyRequests` gibt eine Unterklasse von `RateLimitError` zurück.

Der Katalog ist vollständig — prüfen Sie den Quellcode auf die neuesten Methoden. Verwenden Sie `Errors.create(code, message, details)` für Codes, für die es keine eigene Factory gibt.

## `NetronErrors` — RPC-spezifisch {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Kapselt Fehler auf der Transportschicht. Wird intern von Netron verwendet; in der Regel fangen Sie diese Fehler auf dem Client ab, anstatt sie auf dem Server auszulösen.

| Factory                                                            | Bedeutung                                                        |
| ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                          | Service nicht vorhanden                                          |
| `NetronErrors.methodNotFound(serviceId, method)`                   | Methode auf dem Service nicht vorhanden                          |
| `NetronErrors.connectionFailed(transport, address, cause?)`        | Verbindung konnte nicht hergestellt werden                       |
| `NetronErrors.connectionTimeout(transport, address)`               | Zeitüberschreitung beim Verbindungsversuch                       |
| `NetronErrors.connectionClosed(transport, reason?)`                | Verbindung geschlossen (sauberes Herunterfahren)                 |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | Verbindung mitten im RPC abgebrochen (Ergebnis unbekannt)        |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`            | RPC-Aufruf hat sein Zeitlimit überschritten                      |
| `NetronErrors.invalidRequest(reason, details?)`                    | Fehlerhafte RPC-Anfrage                                          |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)`      | Fehler auf Peer-Ebene                                            |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` | Fehler auf Stream-Ebene                                  |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | (De-)Serialisierungsfehler                                   |

Jede Factory gibt die passende Unterklasse von `NetronError` zurück (`ServiceNotFoundError`, `TransportError`, `TransportLostError`, `RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — wenn Sie eine `HttpError`-Unterklasse benötigen {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Wie `Errors`, erzeugt jedoch `HttpError`-Instanzen (oder deren Unterklassen), sodass `instanceof HttpError` funktioniert:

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

## `AuthErrors` — Auth-spezifische Unterklassen {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Erzeugt Instanzen von `AuthError`, `PermissionError` oder `RateLimitError`. Verwenden Sie diesen Namespace, wenn eine klassenbasierte Verarbeitung auf dem Client wichtig ist.

## Konvertierungs-Hilfsfunktionen {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Konvertieren Sie einen beliebigen ausgelösten Wert (ein natives `Error`, einen String, ein Objekt) in einen `TitanError`:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Nützlich an Schnittstellen, an denen Sie nicht kontrollieren, was ausgelöst wird.

### `ensureError(value)` {#ensureerrorvalue}

Wandelt einen Wert in einen `TitanError` um. Entspricht `toTitanError`, verfolgt jedoch bei Eingaben, die keine Fehlerobjekte sind, eine leicht abweichende Strategie.

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Löst einen `TitanError` aus, wenn die Bedingung falsy ist. Schränkt den Typ im truthy-Zweig entsprechend ein:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

Spezialisiertes `assert` für null/undefined:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const user = await this.repo.findById(id);
assertDefined(user, 'user not found');
// `user` is `User`, not `User | undefined`.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Spezialisiertes `assert` mit einem Typprädikat.

## Eigene Projekt-Factories {#custom-project-factories}

Für domänenspezifische Fehler, die modulübergreifend wiederkehren, empfiehlt es sich, die generischen Factories in einer domänenspezifischen Hilfsfunktion zu kapseln:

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

Dies lohnt sich immer dann, wenn derselbe Fehler in mehreren Methoden auftritt.
