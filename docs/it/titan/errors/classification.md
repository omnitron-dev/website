---
sidebar_position: 4
id: "it/titan/errors/classification"
slug: "/it/docs/titan/errors/classification"
title: "Classificazione degli errori"
description: "Categorizza gli errori per la telemetria e le decisioni di retry e alerting."
locale: "it"
canonicalId: "titan/errors/classification"
canonicalSha256: "9a6923c73c35b95c"
---

# Classificazione degli errori {#error-classification}

Tipi diversi di errore meritano risposte diverse. Un 404 non è un 500. Un timeout non è un errore di autenticazione. Titan fornisce helper di classificazione in due punti.

## Classificazione guidata da `ErrorCode` {#errorcode-driven-classification}

La classificazione più rapida utilizza direttamente il codice di errore stesso. Per un `ErrorCode` noto:

```typescript
import {
  ErrorCode,
  ErrorCategory,
  getErrorCategory,
  isClientError,
  isServerError,
  isRetryableError,
  getErrorName,
  getDefaultMessage,
} from '@omnitron-dev/titan/errors';

const code = ErrorCode.SERVICE_UNAVAILABLE;

getErrorCategory(code);   // ErrorCategory.SERVER
isClientError(code);      // false  — 5xx
isServerError(code);      // true
isRetryableError(code);   // true   — 503 is retryable
getErrorName(code);       // 'SERVICE_UNAVAILABLE'
getDefaultMessage(code);  // 'The service is temporarily unavailable'
```

Questi helper operano sul solo codice — senza bisogno dell'istanza completa dell'errore (tra gli export correlati figurano `toHttpStatus` ed `ERROR_METADATA`). Utili nei middleware e nella telemetria dove si dispone soltanto del codice. Nota che `isRetryableError(code)` restituisce `true` per `408`, `429`, `500`, `502`, `503`, `504`, `507` e `511` — incluso `500 INTERNAL_SERVER_ERROR`.

## Enum `ErrorCategory` {#errorcategory-enum}

```typescript
import { ErrorCategory } from '@omnitron-dev/titan/errors';

ErrorCategory.CLIENT       // 4xx
ErrorCategory.SERVER       // 5xx
ErrorCategory.AUTH         // 401, 403, 407
ErrorCategory.VALIDATION   // 422
ErrorCategory.RATE_LIMIT   // 429
ErrorCategory.SUCCESS      // 2xx
ErrorCategory.CUSTOM       // 600+
```

La mappatura da `ErrorCode` a `ErrorCategory` è responsabilità dell'implementazione (`getErrorCategory(code)`); l'enum rappresenta il vocabolario.

## `isOperationalError(error)` — per le decisioni di retry {#isoperationalerrorerror--for-retry-decisions}

Gli errori operativi sono quelli causati da sistemi esterni (rete, disco, database, API di terze parti) — distinti dai bug di programmazione. In genere sono ritentabili.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Il classificatore ispeziona `code` / `errno` (e ricorsivamente `cause`) confrontandoli con due set esportati:

- `OPERATIONAL_PG_SQLSTATES` — codici `SQLSTATE` di Postgres per errori di connessione e arresto del server (`08000`–`08007` eccezioni di connessione, `57P01`–`57P03` arresto per intervento amministrativo/crash/impossibilità di connessione e `53300` troppe connessioni). Nota che `40001` (serialization failure) e `57014` (`query_canceled` / statement timeout) **non** fanno parte di questo set — gestiscili esplicitamente se la tua policy di retry li prevede.
- `OPERATIONAL_NET_CODES` — codici di errore di rete (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH`, …).

Per rilevare tempeste prolungate di errori operativi, usa `createOperationalErrorRecorder({ windowMs?, maxErrors? })` (da `@omnitron-dev/titan/utils`), che restituisce un contatore a finestra scorrevole `() => boolean` (predefinito `25` errori ogni `60_000` ms) — traccia l'escalation della tempesta anziché estendere i set di codici operativi.

## Mettere tutto insieme {#putting-it-together}

Un tipico pattern di retry / telemetria:

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff, isOperationalError } from '@omnitron-dev/titan/utils';
import { TitanError, isRetryableError } from '@omnitron-dev/titan/errors';

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const retryable =
        isOperationalError(e) ||
        (e instanceof TitanError && isRetryableError(e.code));
      if (!retryable) throw e;
      await delay(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

Per una resilienza pronta all'uso, utilizza `retry()` e `CircuitBreaker` da `@omnitron-dev/titan/utils` — consulta [Resilienza](../resilience/overview.md).

## Partizionamento della telemetria {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.recordTyped('counter', 'rpc_errors_total', {
    app:      'my-api',
    code:     String(code),
    category: getErrorCategory(code),
  }, 1);
  throw e;
}
```

Ora le tue dashboard possono mostrare gli "errori client" separatamente dagli "errori server" — i primi sono solitamente bug del client; i secondi indicano di solito un problema dal tuo lato.

## Policy di alerting {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
  const code = error instanceof TitanError ? error.code : ErrorCode.INTERNAL_ERROR;

  if (isServerError(code) || isRetryableError(code)) {
    oncall.page({ error });
  }
  if (code === ErrorCode.UNAUTHORIZED || code === ErrorCode.FORBIDDEN) {
    securityFeed.report(error);
  }
});
```

## Anti-pattern {#anti-patterns}

- **Eseguire retry in base a `instanceof Error`.** Cattura tutto, inclusi bug di programmazione (che falliranno di nuovo) ed errori di validazione (che non cambieranno). Classifica prima di ritentare.
- **Confrontare i messaggi di errore tramite stringhe.** È fragile. Se il messaggio cambia (i18n, aggiornamento di libreria), la classificazione smette di funzionare silenziosamente. Usa i codici.
- **Ritentare ciecamente `500 INTERNAL_ERROR`.** Poiché `isRetryableError(500)` restituisce `true` (il set ritentabile è `408, 429, 500, 502, 503, 504, 507, 511`), escludi esplicitamente `ErrorCode.INTERNAL_ERROR` nel tuo predicato quando ritenti chiamate non idempotenti o quando i 500 indicano bug applicativi anziché guasti transitori dell'infrastruttura.

→ Torna a [Panoramica sugli errori](./overview.md).
