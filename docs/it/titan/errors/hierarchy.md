---
sidebar_position: 2
id: "it/titan/errors/hierarchy"
slug: "/it/docs/titan/errors/hierarchy"
title: "Gerarchia degli errori"
description: "Le classi esportate dal framework — e i codici che ne classificano la natura."
locale: "it"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "75f7118e2742da15"
---

# Gerarchia degli errori {#error-hierarchy}

Titan distingue tra **classi** (i tipi JavaScript su cui puoi eseguire
`instanceof`) e **codici** (i valori dell'enum `ErrorCode` che
classificano l'errore sottostante). La maggior parte degli errori sono
istanze di `TitanError` con uno specifico `ErrorCode`; alcuni hanno
sottoclassi dedicate.

## Gerarchia delle classi {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- ValidationError
  TitanError <|-- ServiceError
  TitanError <|-- ContractError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError
  TitanError <|-- NetronError

  class TitanError {
    +code: ErrorCode | number
    +category: ErrorCategory
    +httpStatus: number
    +responseStatus?: number
    +details: object
    +context?: ErrorContext
    +correlationId?: string
    +traceId?: string
  }
  class HttpError { +httpStatus }
  class AuthError { 401 }
  class PermissionError { 403 }
  class RateLimitError { 429 }
  class ValidationError { 422 }
  class ServiceError { service faults }
  class ContractError { schema/contract }
  class AggregateError { +errors }
  class DomainError { +domainCode }
  class NetronError { 8 RPC/transport subclasses }
```

`NetronError` si specializza ulteriormente in 8 sottoclassi: `ServiceNotFoundError`,
`MethodNotFoundError`, `TransportError`, `TransportLostError`, `PeerError`,
`RpcError`, `StreamError` e `SerializationError`.

Errori come "not found" (404) e "conflict" (409) **non** sono classi
separate — sono istanze di `TitanError` con `code: ErrorCode.NOT_FOUND`
ed `ErrorCode.CONFLICT`. `Errors.validation(...)` restituisce la classe
`ValidationError` di `@omnitron-dev/titan/errors` (`code: ErrorCode.VALIDATION_ERROR`, 422).
Usa il namespace `Errors` per sollevarli; usa `e.code === ErrorCode.X` per
discriminare lato client.

:::note{title="Due classi `ValidationError` / `ServiceError`"}
`@omnitron-dev/titan/validation` esporta le proprie classi `ValidationError` e
`ServiceError`, che **non** condividono `instanceof` con
`ValidationError` / `ServiceError` di `@omnitron-dev/titan/errors`. Chiama
`.toCanonical()` sugli errori del modulo di validazione oppure controlla `e.code`
quando gestisci errori provenienti da entrambi gli entry point.
:::

Quando viene decodificato da una risposta HTTP, `TitanError.responseStatus` registra lo
stato effettivo del trasporto HTTP indipendentemente dall'`httpStatus` mappato (viene
escluso dagli envelope wire RPC in modo che un codice nel body non possa falsificare
uno stato di trasporto, ed è controllato da `TitanError.isRetryable()`).

## Le sottoclassi specifiche — quando l'identità della classe conta {#the-narrow-subclasses--when-class-identity-matters}

Tre sottoclassi sono dedicate perché necessitano di campi aggiuntivi rispetto
a quelli trasportati da `TitanError`:

### `AuthError` (401) {#autherror-401}

Errore di autenticazione. Trasporta il contesto specifico dell'autenticazione
(provider, motivo, suggerimenti per il client su come ripetere l'autenticazione).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Intercetta con `instanceof AuthError` quando vuoi una gestione specifica
per l'autenticazione (ad es. reindirizzamento al login). Il terzo argomento `options`
trasporta `{ authType, realm }` per l'header `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Errore di autorizzazione — il chiamante è noto ma non dispone dello scope o
del ruolo corretto. Trasporta la capability mancante a fini diagnostici.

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

Limitazione delle richieste (throttling). Trasporta il suggerimento retry-after:

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` accetta `{ limit, remaining, resetTime, retryAfter }`;
`getRateLimitHeaders()` genera i corrispondenti header di risposta
`X-RateLimit-*` / `Retry-After`. Sulle risposte HTTP `429` e `503`,
`parseHttpError` / `decodeHttpError` mantengono il valore maggiore tra l'header
`Retry-After` e `details.retryAfter`, e `TitanError.getRetryStrategy()` rispetta
tale soglia minima restituendo `shouldRetry: false` se il ritardo richiesto non è
valido o supera `2_147_483_647` ms.

### `AggregateError` {#aggregateerror}

Più errori raggruppati in uno solo. Utile quando un'operazione batch
fallisce parzialmente:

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

Gli errori raggruppati sono esposti su `.errors`, insieme a un riepilogo su
una riga in `.summary`. `TitanError.aggregate(errors, opts?)` è una scorciatoia
statica equivalente.

### `DomainError` {#domainerror}

Classe base per classi di errore specifiche del progetto. Usa l'helper
`defineDomainCodes` per dichiarare un namespace tipizzato di codici, quindi crea gli errori a partire da esso:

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

Il framework fornisce gli helper `createDomainErrorFactory`,
`createSimpleDomainFactory`, `isDomainCode`, `isDomainError` e
`getDomainCode` per una tipizzazione più ricca — consulta il codice sorgente
per le firme aggiornate.

## L'uso esteso di `ErrorCode` {#the-wide-use-of-errorcode}

Per tutto ciò che *non* rientra nell'albero delle classi sopra, usa l'`ErrorCode`
appropriato:

| Stato  | Codice                     | Solleva tramite                    |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` o `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` o `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` o `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (raro; di solito il framework incapsula l'errore) |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

Il namespace `NetronErrors` copre gli errori specifici del trasporto:
`serviceNotFound`, `methodNotFound`, `connectionFailed`,
`connectionTimeout`, `connectionClosed`, `transportLost`,
`peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`,
`serializeEncode`/`serializeDecode`. Producono la corrispondente
sottoclasse di `NetronError` (`ServiceNotFoundError`, `TransportError`,
`RpcError`, …) con il codice appropriato.

## Discriminazione lato client {#discrimination-on-the-client}

Due modalità, entrambe supportate:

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

Usa il dispatch basato sulla classe quando hai una sottoclasse. Usa il dispatch
basato sul codice per la lunga coda di varianti di `TitanError`.
