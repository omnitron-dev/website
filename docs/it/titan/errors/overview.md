---
sidebar_position: 1
id: "it/titan/errors/overview"
slug: "/it/docs/titan/errors/overview"
title: "Errori"
description: "Un sistema di errori tipizzato basato su TitanError, codici di stato HTTP e factory guidate da ErrorCode."
locale: "it"
canonicalId: "titan/errors/overview"
canonicalSha256: "879aeec551b16d33"
---

# Errori {#errors}

Gli errori in Titan sono **valori** — istanze di `TitanError` (o di una delle
sue sottoclassi specifiche) che contengono un codice, uno stato in stile HTTP, un
messaggio e un oggetto strutturato `details`. Vengono serializzati attraverso
Netron preservando la propria identità.

Questa pagina è il punto di partenza. I dettagli si trovano in:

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

`ErrorCode` è l'enum utilizzato dal framework per classificare gli errori. Ogni
codice mappa a:

- Uno stato HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Una `ErrorCategory` (errore client vs errore server vs transitorio).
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

## Lanciare l'errore corretto {#throwing-the-right-error}

Il modo idiomatico per lanciare un errore è tramite il namespace `Errors` —
brevi metodi factory che producono un `TitanError` correttamente tipizzato:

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

Il namespace `Errors` dispone di metodi per ogni caso comune:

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
- **`AuthErrors`** — per le sottoclassi `AuthError` e `PermissionError`
  (usa `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` per
  `RateLimitError`).

Consulta [Factory](./factories.md) per la superficie completa.

## Il codice di stato HTTP è universale {#the-http-status-code-is-universal}

I codici di stato sono il ponte tra ogni trasporto e ogni
framework. Anche se esponi il servizio su WebSocket, il tuo errore trasporta un
codice di stato in stile HTTP così che il client (o qualsiasi middleware) possa
instradare di conseguenza.

## Sul client {#on-the-client}

Netron preserva `code`, `httpStatus`, `message` e `details` dell'errore
attraverso la rete. I client remoti ricevono un `TitanError` con quel payload
intatto (attraverso i trasporti binari e `@omnitron-dev/netron-browser`,
gli errori deserializzati dalla rete arrivano come `TitanError`; solo
`parseHttpError` di Node HTTP ricostruisce inoltre `AuthError` per `401` e
`RateLimitError` per `429` — `PermissionError`, `DomainError` e
`AggregateError` non vengono mai ricostruiti come sottoclassi sui client remoti):

```typescript
import { TitanError, ErrorCode, getDomainCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

Sui client remoti, discrimina sempre su `e instanceof TitanError` insieme
a `e.code` (o `getDomainCode(e)` per codici specifici di dominio). Riserva
i controlli `instanceof` sulle sottoclassi più specifiche (`AuthError`, `PermissionError`,
`RateLimitError`, `AggregateError`, `DomainError`) per i catch in-process
(o `401` / `429` su Node HTTP) — consulta [Gerarchia](./hierarchy.md).

## Errori interni vs errori di dominio {#internal-vs-domain-errors}

Il framework distingue due categorie:

- **Errori di dominio** — istanze di `TitanError` (o delle sue sottoclassi)
  lanciate dalla tua business logic. Visibili al client. Il client
  riceve l'errore tipizzato con codice, stato e dettagli intatti.
- **Errori nativi / di terze parti** — convertiti tramite `toTitanError(error)`:
  - Gli errori di validazione Zod diventano `400 BAD_REQUEST` con `issues` strutturate.
  - Il `SQLSTATE` `22xxx` di PostgreSQL diventa `400` e `23xxx` diventa `409`
    (con messaggi mascherati sicuri per il client).
  - Gli errori che contengono `.status` / `.statusCode` preservano il proprio stato HTTP e
    messaggio.
  - I difetti di programmazione (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), gli errori di sistema (`errno` / `syscall` / `ERR_*`) e altri
    errori di database vengono mascherati come risposte generiche `500 INTERNAL_ERROR` in modo che
    i dettagli interni e gli stack trace non trapelino mai.
  - Un semplice `new Error('...')` privo di questi indicatori diventa `500 INTERNAL_ERROR`
    preservando il proprio messaggio (quindi non interpolare mai segreti o percorsi
    interni nei messaggi di un semplice `Error`).

**Lancia sempre `TitanError` (tramite una factory) per i fallimenti visibili al
client.** Un semplice `throw new Error('user not found')` diventa un 500
per il chiamante, senza alcuna struttura su cui poter agire.

## Errori negli hook del ciclo di vita {#errors-in-lifecycle-hooks}

La gestione dei fallimenti dipende dalla fase:

- **`onInit()` / `@PostConstruct` dei provider eager** — rigetta
  `Application.create()` durante `eagerlyInitialize()` (eventuali hook rimanenti
  raccolti da `container.initialize()` alla fine di `start()` registrano errori nel log senza
  interrompere l'avvio).
- **`onStart` del modulo o dell'app** — registra nel log il modulo/hook che fallisce, esegue il rollback
  dei moduli avviati in ordine inverso, rilascia il container e rilancia l'errore
  da `Application.start()`.
- **`onStop` dell'app** — rilancia l'errore a meno che non venga passato `app.stop({ force: true })`.
- **`onStop` del modulo e `onDestroy` del provider** — registrati nel log e isolati durante
  il graceful shutdown in modo che gli hook di teardown rimanenti continuino a essere eseguiti (`app.stop({ graceful: false })`
  senza `force: true` rilancia gli errori di `onStop` del modulo).

Per condizioni ritentabili in `onStart` del modulo (o `app.onStart`), usa l'helper
`computeBackoff` in `@omnitron-dev/titan/utils` con il tuo ciclo di
retry. Non lasciare che un fallimento transitorio blocchi l'intero avvio.

## Funzioni helper {#helper-functions}

- `createError(options)` — costruisce un `TitanError` a partire da
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — restituisce un semplice `boolean` verificando se
  `error` contiene `code` (non restringe il tipo di `error` come type guard di TypeScript).
- `ensureError(value)` — converte qualsiasi valore lanciato in un
  `TitanError`. Utile per gli adapter che intercettano valori sconosciuti.
- `toTitanError(error)` — converte un `Error` nativo (o un'altra
  classe di errore) in un `TitanError`.
- `assert(condition, errorOrMessage)` — lancia un `TitanError` se la
  condizione è falsy. Esegue il type-narrowing del valore.

Per il reporting operativo strutturato degli errori con oscuramento delle credenziali al di fuori delle risposte
RPC, `@omnitron-dev/titan/diagnostics` esporta `describeError`,
`redactDiagnosticText` e `sanitizeDiagnostic` insieme al contratto
`DiagnosticEvent` / `DiagnosticSink`. Consulta
[Diagnostica operativa](../../omnitron/diagnostics.md#one-transport-independent-contract).
