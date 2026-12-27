---
sidebar_position: 3
id: "it/titan/errors/factories"
slug: "/it/docs/titan/errors/factories"
title: "Factory di errori"
description: "I namespace Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "it"
canonicalId: "titan/errors/factories"
canonicalSha256: "aff9751fb130d35f"
---

# Factory di errori {#error-factories}

Una factory è una funzione che produce un `TitanError` tipizzato correttamente
per un pattern comune. Titan raggruppa le factory in quattro namespace.

## `Errors` — il namespace generale {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Factory                                          | Stato  | Codice                |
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
| `Errors.create(code, message, details?)`         | varia  | qualsiasi             |

`Errors.validation(fields, options?)` accetta un array di
`{ field, message, code? }` (delegando a
`ValidationError.fromFieldErrors`) — non una stringa di messaggio.
`Errors.tooManyRequests` restituisce una sottoclasse di `RateLimitError`.

Il catalogo è esaustivo: controlla il codice sorgente per i metodi più
recenti. Usa `Errors.create(code, message, details)` per i codici che
non dispongono di una factory dedicata.

## `NetronErrors` — specifici per RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Incapsula gli errori del livello di trasporto. È usato internamente da Netron;
di norma questi errori vengono intercettati sul client anziché essere lanciati sul
server.

| Factory                                                            | Cosa rappresenta                                          |
| ------------------------------------------------------------------ | --------------------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                          | Servizio inesistente                                      |
| `NetronErrors.methodNotFound(serviceId, method)`                   | Metodo inesistente sul servizio                           |
| `NetronErrors.connectionFailed(transport, address, cause?)`        | Impossibile stabilire la connessione                      |
| `NetronErrors.connectionTimeout(transport, address)`               | Tentativo di connessione scaduto                          |
| `NetronErrors.connectionClosed(transport, reason?)`                | Connessione chiusa (chiusura pulita)                      |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)`| Connessione persa a metà RPC (risultato sconosciuto)      |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`            | La chiamata RPC ha superato la deadline                   |
| `NetronErrors.invalidRequest(reason, details?)`                    | Richiesta RPC malformata                                  |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)`      | Errori a livello di peer                                  |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` | Errori a livello di stream                        |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | Errori di (de)serializzazione                         |

Ciascuna restituisce la sottoclasse di `NetronError` corrispondente
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — quando serve una sottoclasse di `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Come `Errors`, ma produce istanze di `HttpError` (o delle sue
sottoclassi) affinché `instanceof HttpError` funzioni:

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

## `AuthErrors` — sottoclassi specifiche per l'autenticazione {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Produce istanze di `AuthError`, `PermissionError` o `RateLimitError`.
Usalo quando sul client è necessario il dispatch basato sulle classi.

## Helper di conversione {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Converte qualsiasi valore lanciato (un `Error` nativo, una stringa, un oggetto) in
un `TitanError`:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Utile ai confini del sistema dove non hai il controllo su ciò che viene lanciato.

### `ensureError(value)` {#ensureerrorvalue}

Converte forzatamente un valore in un `TitanError`. Analogo a `toTitanError`, ma con
una politica leggermente diversa per gli input che non sono errori.

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Lancia un `TitanError` se la condizione è falsy. Esegue il type-narrowing sul
ramo truthy:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

`assert` specializzato per null/undefined:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const user = await this.repo.findById(id);
assertDefined(user, 'user not found');
// `user` is `User`, not `User | undefined`.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

`assert` specializzato con un predicato di tipo.

## Factory personalizzate di progetto {#custom-project-factories}

Per gli errori specifici di dominio che ricorrono tra più moduli, racchiudi le
factory generiche in un helper dedicato al dominio:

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

Conviene farlo quando lo stesso errore compare in più metodi.
