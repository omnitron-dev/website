---
sidebar_position: 3
id: "it/titan/errors/factories"
slug: "/it/docs/titan/errors/factories"
title: "Factory degli errori"
description: "I namespace Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "it"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
---

# Factory degli errori {#error-factories}

Una factory è una funzione che produce un'istanza `TitanError` correttamente tipizzata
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
`Errors.tooManyRequests` restituisce una sottoclasse `RateLimitError`.

Il catalogo è esaustivo — consulta il codice sorgente per i metodi più
recenti. Usa `Errors.create(code, message, details)` per i codici che
non dispongono di una factory dedicata.

## `NetronErrors` — specifico per RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Avvolge gli errori del livello di trasporto. Utilizzato internamente da Netron; di
solito si intercettano questi errori sul client anziché lanciarli sul
server.

| Factory                                                       | Cosa rappresenta                                    |
| ------------------------------------------------------------- | --------------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                     | Servizio inesistente                                |
| `NetronErrors.methodNotFound(serviceId, method)`              | Metodo inesistente sul servizio                     |
| `NetronErrors.connectionFailed(transport, address, cause?)`   | Impossibile stabilire la connessione                |
| `NetronErrors.connectionTimeout(transport, address)`          | Tentativo di connessione scaduto                    |
| `NetronErrors.connectionClosed(transport, reason?)`           | Connessione chiusa (arresto pulito)                 |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | Connessione persa a metà RPC (risultato sconosciuto) |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`       | La chiamata RPC ha superato la scadenza             |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)` | Richiesta o risposta RPC malformata |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)` | Errori a livello di peer |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | Errori a livello di stream |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | Errori di (de)serializzazione |

Ciascuna restituisce la corrispondente sottoclasse `NetronError`
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — quando serve una sottoclasse `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Simile a `Errors`, ma produce istanze di `HttpError` (o delle sue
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

`HttpErrors` fornisce inoltre `HttpErrors.fromStatus(status, message?, details?)`
e `HttpErrors.tooManyRequests(retryAfter?)` (che restituisce `RateLimitError`).

## `AuthErrors` — sottoclassi specifiche per l'autenticazione {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Espone `bearerTokenRequired`, `invalidToken`, `tokenExpired` (che producono
`AuthError`) e `insufficientPermissions` (che produce `PermissionError`). Per
`RateLimitError`, usa `Errors.tooManyRequests` o `HttpErrors.tooManyRequests`.

## Helper di conversione {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Converte qualsiasi valore lanciato (un `Error` nativo, una stringa, un oggetto) in
un `TitanError`, classificando gli errori Zod (`400`), `SQLSTATE` PostgreSQL `22xxx`
(`400`) / `23xxx` (`409`), gli errori con stato HTTP (`.status` / `.statusCode`),
e mascherando errori di programmazione, di sistema e altri guasti del database come generici `500`:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Utile ai confini dell'applicazione dove non si ha il controllo su ciò che viene lanciato.

### `ensureError(value)` {#ensureerrorvalue}

Converte forzatamente un valore in un `TitanError`. A differenza di `toTitanError`, `ensureError`
avvolge sempre un normale `Error` come `500 INTERNAL_ERROR` con il suo messaggio grezzo
(senza mappatura Zod / SQLSTATE né mascheramento dei guasti).

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Lancia un `TitanError` se la condizione è falsy (passare un semplice messaggio stringa
lancia `500 INTERNAL_ERROR`; passa un'istanza `TitanError` per uno specifico codice
di stato). Esegue il type-narrowing sul ramo truthy:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

`assert` specializzato per null/undefined — nota che lancia
`500 INTERNAL_ERROR` (non `404`), quindi usa `if (!user) throw Errors.notFound(...)`
oppure `assert(user != null, Errors.notFound('user', id))` per i 404 esposti al client:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

`assert` specializzato con un predicato di tipo (lancia `400 BAD_REQUEST` in caso di
mancata corrispondenza).

Ulteriori utility per la gestione degli errori esportate da `@omnitron-dev/titan/errors`
includono `tryAsync`, `trySync`, `handleError`, `ErrorHandlerChain`,
`createErrorBoundary`, `retryWithBackoff`, `ErrorLogger`, `ErrorMatcher` e
`documentContractErrors`. (Nota che `@omnitron-dev/titan/errors` esporta anche
una classe leggera `CircuitBreaker<T>` distinta dal `CircuitBreaker` completo
con emissione di eventi presente in `@omnitron-dev/titan/utils`.)

## Factory personalizzate di progetto {#custom-project-factories}

Per gli errori specifici di dominio che ricorrono in più moduli, avvolgi le
factory generiche in un helper per singolo dominio:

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

Utile quando lo stesso errore compare in più metodi.
