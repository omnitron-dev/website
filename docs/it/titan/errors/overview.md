---
sidebar_position: 1
id: "it/titan/errors/overview"
slug: "/it/docs/titan/errors/overview"
title: "Errori"
description: "Un sistema di errori tipizzati basato su TitanError, codici di stato HTTP e factory guidate da ErrorCode."
locale: "it"
canonicalId: "titan/errors/overview"
canonicalSha256: "2eb8ab0a1d2d954c"
---

# Errori {#errors}

Gli errori in Titan sono **valori**: istanze di `TitanError` (o di una delle sue sottoclassi specifiche) che contengono un codice, uno stato in stile HTTP, un messaggio e un oggetto strutturato `details`. Vengono serializzati attraverso Netron preservando la propria identità.

Questa pagina funge da punto di ingresso. Per maggiori dettagli:

- [Gerarchia](./hierarchy.md) — ogni classe di errore.
- [Factory](./factories.md) — i namespace `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Classificazione](./classification.md) — suddivisione degli errori per
  telemetria e resilienza.

## La classe base — `TitanError` {#the-base-class--titanerror}

```typescript
class TitanError extends Error {
  readonly code:        ErrorCode | number;
  readonly category:    ErrorCategory;
  readonly httpStatus:  number;
  readonly details:     Record<string, any>;
  readonly context:     ErrorContext;
  readonly timestamp:   number;
  readonly requestId?:     string;
  readonly correlationId?: string;
  readonly spanId?:     string;
  readonly traceId?:    string;
  // …plus isRetryable() / getRetryStrategy() / withContext() /
  //    withDetails() / toJSON() helpers
}
```

Tre motivi per cui eredita dal tipo nativo `Error`:

- `instanceof Error` mantiene la compatibilità con gli strumenti di terze parti.
- La proprietà `stack` viene preservata.
- Gli stack trace asincroni nelle versioni moderne di Node vengono collegati in modo naturale.

Viene istanziata direttamente quando nessuna factory è adatta:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — il vocabolario universale {#errorcode--the-universal-vocabulary}

`ErrorCode` è l'enum utilizzato dal framework per classificare gli errori. Ogni
codice è associato a:

- Uno stato HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Una `ErrorCategory` (errore client, errore server o errore transitorio).
- Un messaggio predefinito.
- Un'indicazione sulla politica di retry.

```typescript
import { ErrorCode } from '@omnitron-dev/titan/errors';

ErrorCode.BAD_REQUEST          // 400
ErrorCode.UNAUTHORIZED         // 401
ErrorCode.FORBIDDEN            // 403
ErrorCode.NOT_FOUND            // 404
ErrorCode.CONFLICT             // 409
ErrorCode.VALIDATION_ERROR     // 422
ErrorCode.RATE_LIMITED         // 429
ErrorCode.INTERNAL_ERROR       // 500
ErrorCode.SERVICE_UNAVAILABLE  // 503
// …more
```

## Lanciare l'errore corretto {#throwing-the-right-error}

Il modo idiomatico per lanciare un errore è tramite il namespace `Errors`:
metodi factory concisi che producono un `TitanError` correttamente tipizzato:

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

@Public()
async findById(id: string) {
  const user = await this.repo.findById(id);
  if (!user) throw Errors.notFound('user', id);
  return user;
}

@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

Il namespace `Errors` offre metodi per tutti i casi più comuni:

| Factory                      | Stato  | Codice                |
| ---------------------------- | ------ | --------------------- |
| `Errors.badRequest(msg, …)`  | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`   | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`      | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)` | 404 | `NOT_FOUND`          |
| `Errors.conflict(msg, …)`    | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT`       |
| `Errors.validation(fields, opts?)` | 422 | `VALIDATION_ERROR`  |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)`  | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`    | 503    | `SERVICE_UNAVAILABLE` |

Altri namespace:

- **`NetronErrors`** — specifici del trasporto (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — quando si desidera specificamente una sottoclasse
  `HttpError`.
- **`AuthErrors`** — per le sottoclassi `AuthError` / `PermissionError` /
  `RateLimitError`.

Consulta [Factory](./factories.md) per l'API completa.

## Il codice di stato HTTP è universale {#the-http-status-code-is-universal}

I codici di stato rappresentano il ponte tra ogni trasporto e ogni
framework. Anche quando si comunica tramite WebSocket, l'errore trasporta un
codice di stato in stile HTTP in modo che il client (o qualsiasi middleware) possa
instradare la gestione in base ad esso.

## Sul client {#on-the-client}

Netron preserva il codice di errore, lo stato e i dettagli lungo la
rete. Il client riceve un `TitanError` (o la sottoclasse corrispondente) con
lo stesso payload:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

Per la discriminazione basata sulle classi, verifica rispetto alle classi di errore
più specifiche (`HttpError`, `AuthError`, `PermissionError`,
`RateLimitError`, `AggregateError`, `DomainError`) — consulta
[Gerarchia](./hierarchy.md).

## Errori interni vs errori di dominio {#internal-vs-domain-errors}

Il framework distingue due categorie:

- **Errori di dominio** — istanze di `TitanError` (o delle sue sottoclassi)
  lanciate dalla tua logica di business. Visibili al client: il client
  riceve l'errore tipizzato con codice, stato e dettagli intatti.
- **Errori interni** — istanze native di `Error` che emergono dal
  codice dei servizi. Il framework le incapsula come
  `INTERNAL_ERROR` (stato 500), registra l'errore originale con lo stack
  completo e invia un messaggio generico al client. Il client
  non vede mai lo stack trace né i nomi delle classi interne.

**Lancia sempre `TitanError` (tramite una factory) per i guasti visibili
al client.** Un semplice `throw new Error('user not found')` diventa un 500
per il chiamante, privo di qualsiasi struttura su cui poter intervenire.

## Errori negli hook del ciclo di vita {#errors-in-lifecycle-hooks}

Un hook del ciclo di vita che lancia un'eccezione interrompe la fase corrispondente.
L'errore viene registrato nei log con il nome del provider in errore e rilanciato da
`Application.start()` (per `onInit` / `onStart`) oppure registrato e
isolato (per `onStop` / `onDestroy`).

Per condizioni ritentabili in `onStart`, utilizza l'helper `computeBackoff`
in `@omnitron-dev/titan/utils/backoff` con il tuo ciclo di
retry. Non lasciare che un errore transitorio comprometta l'intero avvio.

## Funzioni helper {#helper-functions}

- `createError(options)` — costruisce un `TitanError` da
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — controllo con type narrowing per un codice
  specifico.
- `ensureError(value)` — converte qualsiasi valore lanciato in un
  `TitanError`. Utile per gli adapter che intercettano valori sconosciuti.
- `toTitanError(error)` — converte un `Error` nativo (o un'altra
  classe di errore) in un `TitanError`.
- `assert(condition, errorOrMessage)` — lancia un `TitanError` se la
  condizione è falsy. Esegue il type narrowing del valore.
