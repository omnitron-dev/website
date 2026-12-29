---
sidebar_position: 4
id: "it/titan/errors/classification"
slug: "/it/docs/titan/errors/classification"
title: "Classificazione degli errori"
description: "Categorizzare gli errori per decisioni di telemetria, retry e alerting."
locale: "it"
canonicalId: "titan/errors/classification"
canonicalSha256: "4627a2900d88ee32"
---

# Classificazione degli errori {#error-classification}

Tipi diversi di errore richiedono risposte diverse. Un 404 non è un
500. Un timeout non è un errore di autenticazione. Titan fornisce helper
di classificazione in due punti.

## Classificazione guidata da `ErrorCode` {#errorcode-driven-classification}

La classificazione più rapida utilizza il codice di errore stesso. Per un
`ErrorCode` noto:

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

Questi helper operano sul solo codice — non è necessaria l'istanza completa
dell'errore (tra gli export complementari figurano `toHttpStatus` e `ERROR_METADATA`).
Sono utili nei middleware e nella telemetria dove si dispone soltanto del codice. Nota che
`isRetryableError(code)` restituisce `true` per `408`, `429`, `500`, `502`, `503`,
`504`, `507` e `511` — incluso `500 INTERNAL_SERVER_ERROR`.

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

La mappatura da `ErrorCode` a `ErrorCategory` è responsabilità
dell'implementazione (`getErrorCategory(code)`); l'enum
rappresenta il vocabolario.

## `isOperationalError(error)` — per le decisioni di retry {#isoperationalerrorerror--for-retry-decisions}

Gli errori operativi sono quelli causati da sistemi esterni (rete,
disco, database, API di terze parti) — distinti dai bug di programmazione.
In genere sono ritentabili.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Il classificatore ispeziona `code` / `errno` (e ricorsivamente `cause`) confrontandoli
con due set esportati:

- `OPERATIONAL_PG_SQLSTATES` — codici `SQLSTATE` di Postgres nel set operativo
  (errori di connessione, timeout, serializzazione, ecc.).
- `OPERATIONAL_NET_CODES` — codici di errore di rete (`ECONNREFUSED`, `ETIMEDOUT`,
  `EHOSTUNREACH`, `ENETUNREACH`, …).

Per rilevare tempeste prolungate di errori operativi, utilizza
`createOperationalErrorRecorder({ windowMs?, maxErrors? })` (da
`@omnitron-dev/titan/utils`), che restituisce un contatore a finestra scorrevole
`() => boolean` (predefinito: `25` errori ogni `60_000` ms) — traccia l'escalation
della tempesta anziché estendere i set di codici operativi.

## Mettere tutto insieme {#putting-it-together}

Un pattern tipico per retry e telemetria:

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

Per una resilienza pronta all'uso, utilizza `retry()` e `CircuitBreaker` da
`@omnitron-dev/titan/utils` — consulta
[Resilienza](../resilience/overview.md).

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

Ora le tue dashboard possono mostrare gli "errori client" separatamente dagli "errori
server" — i primi sono solitamente bug del client; i secondi indicano di solito
un problema lato server.

## Politica di alerting {#alerting-policy}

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

- **Eseguire retry basandosi su `instanceof Error`.** Cattura tutto,
  inclusi i bug di programmazione (che falliranno nuovamente) e gli errori
  di validazione (che non cambieranno). Classifica prima di ritentare.
- **Confronto testuale sui messaggi di errore.** Fragile. Se il messaggio
  cambia (i18n, aggiornamento di libreria), la classificazione si rompe
  silenziosamente. Usa i codici.
- **Ritentare ciecamente `500 INTERNAL_ERROR`.** Poiché `isRetryableError(500)`
  restituisce `true` (il set ritentabile è `408, 429, 500, 502, 503, 504, 507, 511`),
  escludi esplicitamente `ErrorCode.INTERNAL_ERROR` nel tuo predicato quando ritenti
  chiamate non idempotenti o quando i 500 indicano bug applicativi anziché
  guasti transitori dell'infrastruttura.

→ Torna a [Panoramica sugli errori](./overview.md).
