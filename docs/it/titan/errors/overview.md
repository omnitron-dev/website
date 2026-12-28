---
sidebar_position: 1
id: "it/titan/errors/overview"
slug: "/it/docs/titan/errors/overview"
title: "Errori"
description: "Un sistema di errori tipizzati basato su TitanError, codici di stato HTTP e factory guidate da ErrorCode."
locale: "it"
canonicalId: "titan/errors/overview"
canonicalSha256: "419fef0b16e1975e"
---

# Errori {#errors}

Gli errori in Titan sono **valori** — istanze di `TitanError` (o di una
delle sue sottoclassi specifiche) che trasportano un codice, uno stato in stile HTTP,
un messaggio e un oggetto `details` strutturato. Vengono serializzati attraverso
Netron preservando la propria identità.

Questa pagina è il punto di ingresso. Approfondimenti in:

- [Gerarchia](./hierarchy.md) — ogni classe di errore.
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

Tre motivi per cui eredita da `Error` nativo:

- `instanceof Error` mantiene compatibili gli strumenti di terze parti.
- La proprietà `stack` viene preservata.
- Gli stack trace asincroni nelle versioni moderne di Node si collegano in modo naturale.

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

## Sollevare l'errore giusto {#throwing-the-right-error}

Il modo idiomatico per sollevare un errore è tramite il namespace `Errors` —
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

- **`NetronErrors`** — specifici per il trasporto (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — quando si desidera specificamente una sottoclasse
  `HttpError`.
- **`AuthErrors`** — per le sottoclassi `AuthError` / `PermissionError` /
  `RateLimitError`.

Consulta [Factory](./factories.md) per la superficie completa.

## Il codice di stato HTTP è universale {#the-http-status-code-is-universal}

I codici di stato sono il ponte tra ogni trasporto e ogni
framework. Anche se servi tramite WebSocket, il tuo errore trasporta un
codice di stato in stile HTTP affinché il client (o qualsiasi middleware) possa instradarlo
in base a esso.

## Sul client {#on-the-client}

Netron preserva il codice di errore, lo stato e i dettagli lungo la
rete. Il client riceve un `TitanError` (o una sottoclasse corrispondente) con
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

Per la discriminazione basata sulla classe, verifica rispetto alle classi
di errore più specifiche (`HttpError`, `AuthError`, `PermissionError`,
`RateLimitError`, `AggregateError`, `DomainError`) — consulta
[Gerarchia](./hierarchy.md).

## Errori interni vs errori di dominio {#internal-vs-domain-errors}

Il framework distingue due categorie:

- **Errori di dominio** — istanze di `TitanError` (o delle sue sottoclassi)
  sollevate dalla tua logica di business. Visibili al client. Il client
  riceve l'errore tipizzato con codice, stato e dettagli intatti.
- **Errori interni** — istanze native di `Error` che risalgono dal
  codice del tuo servizio. Il framework le incapsula come
  `INTERNAL_ERROR` (stato 500), registra l'originale con lo stack
  completo e invia un messaggio generico al client. Il client
  non vede mai il tuo stack trace né i nomi delle classi interne.

**Solleva sempre `TitanError` (tramite una factory) per i fallimenti
visibili al client.** Un semplice `throw new Error('user not found')` diventa un 500
per il chiamante, senza alcuna struttura su cui possa agire.

## Errori negli hook del ciclo di vita {#errors-in-lifecycle-hooks}

Un hook del ciclo di vita che solleva un'eccezione interrompe la fase corrispondente. L'errore
viene registrato nei log con il nome del provider che ha fallito e risollevato da
`Application.start()` (per `onInit` / `onStart`) oppure registrato e
isolato (per `onStop` / `onDestroy`).

Per condizioni ritentabili in `onStart`, usa l'helper `computeBackoff`
in `@omnitron-dev/titan/utils` con il tuo ciclo di
retry. Non lasciare che un errore transitorio mandi in crash l'intero avvio.

## Funzioni helper {#helper-functions}

- `createError(options)` — costruisce un `TitanError` da
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — controllo con type narrowing per un codice
  specifico.
- `ensureError(value)` — converte qualsiasi valore sollevato in un
  `TitanError`. Utile per gli adapter che catturano valori sconosciuti.
- `toTitanError(error)` — converte un `Error` nativo (o un'altra
  classe di errore) in un `TitanError`.
- `assert(condition, errorOrMessage)` — solleva un `TitanError` se la
  condizione è falsy. Esegue il type narrowing del valore.

Per la segnalazione strutturata degli errori operativi con credenziali oscurate al di fuori delle risposte
RPC, `@omnitron-dev/titan/diagnostics` esporta `describeError`,
`redactDiagnosticText` e `sanitizeDiagnostic` insieme al contratto
`DiagnosticEvent` / `DiagnosticSink`. Consulta
[Diagnostica operativa](../../omnitron/diagnostics.md#one-transport-independent-contract).
