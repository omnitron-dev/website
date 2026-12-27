---
sidebar_position: 4
id: "de/titan/errors/classification"
slug: "/de/docs/titan/errors/classification"
title: "Fehlerklassifizierung"
description: "Fehler für Telemetrie-, Retry- und Alerting-Entscheidungen kategorisieren."
locale: "de"
canonicalId: "titan/errors/classification"
canonicalSha256: "b8c8d82a51ce02d2"
---

# Fehlerklassifizierung {#error-classification}

Unterschiedliche Fehlerarten erfordern unterschiedliche Reaktionen. Ein 404 ist kein 500. Ein Timeout ist kein Authentifizierungsfehler. Titan stellt Klassifizierungs-Helper an zwei Stellen bereit.

## `ErrorCode`-gesteuerte Klassifizierung {#errorcode-driven-classification}

Die schnellste Klassifizierung nutzt den Fehlercode selbst. Für einen bekannten `ErrorCode`:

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

Diese Helper arbeiten allein auf Basis des Codes – die vollständige Fehlerinstanz wird nicht benötigt. Nützlich in Middleware und Telemetrie, wo Ihnen nur der Code vorliegt.

## `ErrorCategory`-Enum {#errorcategory-enum}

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

Die Abbildung von `ErrorCode` auf `ErrorCategory` liegt in der Verantwortung der Implementierung (`getErrorCategory(code)`); das Enum bildet das Vokabular.

## `isOperationalError(error)` – für Retry-Entscheidungen {#isoperationalerrorerror--for-retry-decisions}

Operationale Fehler werden durch externe Systeme (Netzwerk, Festplatte, Datenbank, Drittanbieter-API) verursacht – im Gegensatz zu Programmierfehlern. Sie sind typischerweise für einen Retry geeignet.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Der Klassifizierer erkennt:

- Postgres-`SQLSTATE`-Codes aus der Menge operationaler Fehler (Verbindungsabbruch, Timeout, Serialisierung usw.).
- Netzwerk-Fehlercodes (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH`, …).
- Spezifische Framework-Fehler mit Retry-Hinweisen.

Sie können die Menge operationaler Fehler mit `createOperationalErrorRecorder` erweitern – siehe den Quellcode in `utils/error-classification.ts`.

## Alles zusammenführen {#putting-it-together}

Ein typisches Retry-/Telemetrie-Muster:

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

Für fertige Resilienz verwenden Sie `retry()` und `CircuitBreaker` aus `@omnitron-dev/titan/utils/resilience.ts` – siehe [Resilience](../resilience/overview.md).

## Telemetrie-Partitionierung {#telemetry-partitioning}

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

So können Ihre Dashboards „Client-Fehler“ getrennt von „Server-Fehlern“ anzeigen – Erstere sind meist Client-Bugs, Letztere deuten in der Regel auf ein Problem auf Ihrer Seite hin.

## Alerting-Richtlinie {#alerting-policy}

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

## Anti-Patterns {#anti-patterns}

- **Retries auf Basis von `instanceof Error`.** Fängt alles ab, einschließlich Programmierfehlern (die erneut fehlschlagen werden) und Validierungsfehlern (die sich nicht ändern werden). Klassifizieren Sie vor einem Retry.
- **String-Matching auf Fehlermeldungen.** Fragil. Ändert sich die Meldung (i18n, Bibliothek-Upgrade), bricht die Klassifizierung stillschweigend. Nutzen Sie Codes.
- **Alle 5xx-Fehler als transient behandeln.** Ein 500 ist meist ein Bug und kein vorübergehender Ausfall. Seien Sie präzise dabei, welche Codes einen Retry rechtfertigen (`isRetryableError(code)` ist der sichere Standard).

→ Zurück zur [Fehlerübersicht](./overview.md).
