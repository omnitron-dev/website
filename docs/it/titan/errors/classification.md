---
sidebar_position: 4
id: "it/titan/errors/classification"
slug: "/it/docs/titan/errors/classification"
title: "Classificazione degli errori"
description: "Categorizza gli errori per decisioni di telemetria, retry e alerting."
locale: "it"
canonicalId: "titan/errors/classification"
canonicalSha256: "b8c8d82a51ce02d2"
---

# Classificazione degli errori {#error-classification}

Tipi diversi di errore meritano risposte diverse. Un 404 non è un 500. Un timeout non è un errore di autenticazione. Titan fornisce helper di classificazione in due punti.

## Classificazione basata su `ErrorCode` {#errorcode-driven-classification}

La classificazione più rapida utilizza il codice di errore stesso. Per un `ErrorCode` noto:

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

Questi helper operano sul solo codice, senza bisogno dell'istanza completa dell'errore. Sono utili nei middleware e nella telemetria, dove hai a disposizione soltanto il codice.

## L'enum `ErrorCategory` {#errorcategory-enum}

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

La mappatura da `ErrorCode` a `ErrorCategory` è responsabilità dell'implementazione (`getErrorCategory(code)`); l'enum costituisce il vocabolario.

## `isOperationalError(error)` — per le decisioni di retry {#isoperationalerrorerror--for-retry-decisions}

Gli errori operativi sono quelli causati da sistemi esterni (rete, disco, database, API di terze parti) — distinti dai bug di programmazione. Di norma sono ripetibili (retryable).

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Il classificatore riconosce:

- Codici Postgres `SQLSTATE` nell'insieme operativo (errore di connessione, timeout, serializzazione, ecc.).
- Codici di errore di rete (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH`, …).
- Errori specifici del framework con suggerimenti di retry.

Puoi estendere l'insieme operativo con `createOperationalErrorRecorder` — consulta il sorgente in `utils/error-classification.ts`.

## Mettere tutto insieme {#putting-it-together}

Un pattern tipico di retry / telemetria:

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';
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
      await sleep(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

Per una resilienza pronta all'uso, utilizza `retry()` e `CircuitBreaker` da `@omnitron-dev/titan/utils/resilience.ts` — consulta [Resilienza](../resilience/overview.md).

## Partizionamento della telemetria {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.counter('rpc.errors', {
    code:    String(code),
    category: getErrorCategory(code),
  }).inc();
  throw e;
}
```

Ora le tue dashboard possono mostrare gli "errori client" separatamente dagli "errori server": i primi sono di solito bug del client; i secondi indicano generalmente un problema dal tuo lato.

## Policy di alerting {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, ({ error }) => {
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

- **Effettuare il retry in base a `instanceof Error`.** Cattura tutto, inclusi i bug di programmazione (che falliranno di nuovo) e gli errori di validazione (che non cambieranno). Classifica prima di riprovare.
- **Fare string-matching sui messaggi di errore.** Fragile. Se il messaggio cambia (i18n, aggiornamento di una libreria), la classificazione si rompe silenziosamente. Usa i codici.
- **Trattare tutti i 5xx come transitori.** Un 500 è di solito un bug, non un errore transitorio. Sii specifico su quali codici giustificano un retry (`isRetryableError(code)` è il valore predefinito sicuro).

→ Torna alla [Panoramica sugli errori](./overview.md).
