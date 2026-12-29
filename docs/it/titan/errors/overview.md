---
sidebar_position: 1
id: "it/titan/errors/overview"
slug: "/it/docs/titan/errors/overview"
title: "Errori"
description: "Un sistema di gestione degli errori tipizzato basato su TitanError, codici di stato HTTP e factory guidate da ErrorCode."
locale: "it"
canonicalId: "titan/errors/overview"
canonicalSha256: "4232f2fd219eb592"
---

# Errori {#errors}

In Titan gli errori sono **valori** — istanze di `TitanError` (o di una delle sue sottoclassi specifiche) che contengono un codice, uno stato in stile HTTP, un messaggio e un oggetto `details` strutturato. Vengono serializzati attraverso Netron preservando la propria identità.

Questa pagina funge da punto di ingresso. Maggiori dettagli in:

- [Gerarchia](./hierarchy.md) — tutte le classi di errore.
- [Factory](./factories.md) — i namespace `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Classificazione](./classification.md) — partizionamento degli errori per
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

Costruito direttamente quando nessuna factory è adatta:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — il vocabolario universale {#errorcode--the-universal-vocabulary}

`ErrorCode` è l'enum utilizzato dal framework per classificare gli errori. Ogni codice corrisponde a:

- Uno stato HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Una `ErrorCategory` (errore del client, errore del server o errore transitorio).
- Un messaggio predefinito.
- Un suggerimento per la policy di retry.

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

## Sollevare l'errore corretto {#throwing-the-right-error}

Il modo idiomatico per sollevare un errore è tramite il namespace `Errors` — brevi metodi factory che producono un `TitanError` correttamente tipizzato:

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

Il namespace `Errors` offre metodi per ogni caso comune:

| Factory | Stato | Codice |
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

- **`NetronErrors`** — specifico per il trasporto (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — quando desideri specificamente una sottoclasse
  di `HttpError`.
- **`AuthErrors`** — per le sottoclassi `AuthError` e `PermissionError`
  (usa `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` per
  `RateLimitError`).

Consulta [Factory](./factories.md) per l'API completa.

## Il codice di stato HTTP è universale {#the-http-status-code-is-universal}

I codici di stato rappresentano il ponte tra ogni livello di trasporto e ogni framework. Anche se servi tramite WebSocket, il tuo errore trasporta un codice di stato in stile HTTP in modo che il client (o qualsiasi middleware) possa instradare le risposte su di esso.

## Sul client {#on-the-client}

Netron preserva il codice di errore, lo stato e i dettagli lungo la rete. Il client riceve un `TitanError` (o la sottoclasse corrispondente) con lo stesso payload:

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

Per la discriminazione basata sulle classi, verifica rispetto alle classi di errore più specifiche (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) — consulta [Gerarchia](./hierarchy.md).

## Errori interni vs errori di dominio {#internal-vs-domain-errors}

Il framework distingue due categorie:

- **Errori di dominio** — istanze di `TitanError` (o sue sottoclassi)
  sollevate dalla tua logica di business. Visibili al client. Il client
  riceve l'errore tipizzato con codice, stato e dettagli intatti.
- **Errori nativi / di terze parti** — convertiti tramite `toTitanError(error)`:
  - Gli errori di validazione Zod diventano `400 BAD_REQUEST` con `issues` strutturati.
  - Gli errori PostgreSQL `SQLSTATE` `22xxx` diventano `400` e i `23xxx` diventano `409`
    (con messaggi mascherati sicuri per il client).
  - Gli errori che contengono `.status` / `.statusCode` preservano il proprio stato
    HTTP e il messaggio.
  - I difetti di programmazione (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), gli errori di sistema (`errno` / `syscall` / `ERR_*`) e altri
    errori del database vengono mascherati come risposte generiche `500 INTERNAL_ERROR`
    in modo che dettagli interni e stack trace non trapelino mai.
  - Un semplice `new Error('...')` privo di questi indicatori diventa `500 INTERNAL_ERROR`
    preservando il proprio messaggio (quindi non interpolare mai segreti o percorsi
    interni nei messaggi di un `Error` generico).

**Solleva sempre un `TitanError` (tramite una factory) per i fallimenti visibili al client.** Un semplice `throw new Error('user not found')` diventa un 500 per il chiamante, privo di una struttura su cui poter agire.

## Errori negli hook del ciclo di vita {#errors-in-lifecycle-hooks}

Un hook del ciclo di vita che solleva un'eccezione interrompe la fase corrispondente. L'errore viene registrato nei log insieme al nome del provider o del modulo che ha fallito e risollevato da `Application.start()` (per `onInit` del provider o `onStart` del modulo / dell'app), oppure registrato nei log e isolato (per `onStop` del modulo / dell'app o `onDestroy` del provider).

Per condizioni ritentabili in `onStart` del modulo (o `app.onStart`), usa l'helper `computeBackoff` in `@omnitron-dev/titan/utils` con il tuo ciclo di retry. Non lasciare che un errore transitorio provochi il crash dell'intero avvio.

## Funzioni helper {#helper-functions}

- `createError(options)` — costruisce un `TitanError` da
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — restituisce un semplice `boolean` verificando se
  `error` contiene `code` (non restringe il tipo di `error` come type guard di TypeScript).
- `ensureError(value)` — converte qualsiasi valore sollevato in un
  `TitanError`. Utile per gli adapter che intercettano valori sconosciuti.
- `toTitanError(error)` — converte un `Error` nativo (o un'altra
  classe di errore) in un `TitanError`.
- `assert(condition, errorOrMessage)` — solleva un `TitanError` se la
  condizione è falsy. Esegue il type narrowing del valore.

Per la segnalazione strutturata degli errori operativi con redazione delle credenziali al di fuori delle risposte RPC, `@omnitron-dev/titan/diagnostics` esporta `describeError`, `redactDiagnosticText` e `sanitizeDiagnostic` insieme al contratto `DiagnosticEvent` / `DiagnosticSink`. Consulta [Diagnostica operativa](../../omnitron/diagnostics.md#one-transport-independent-contract).
