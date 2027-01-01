---
sidebar_position: 4
id: "de/titan/errors/classification"
slug: "/de/docs/titan/errors/classification"
title: "Fehlerklassifizierung"
description: "Fehler für Telemetrie-, Retry- und Alerting-Entscheidungen kategorisieren."
locale: "de"
canonicalId: "titan/errors/classification"
canonicalSha256: "9a6923c73c35b95c"
---

# Fehlerklassifizierung {#error-classification}

Unterschiedliche Fehlerarten erfordern unterschiedliche Reaktionen. Ein 404 ist kein 500. Ein Timeout ist kein Authentifizierungsfehler. Titan stellt Klassifizierungs-Helfer an zwei Stellen bereit.

## `ErrorCode`-gestützte Klassifizierung {#errorcode-driven-classification}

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

Diese Helfer arbeiten ausschließlich mit dem Code – die vollständige Fehlerinstanz wird nicht benötigt (zu den zugehörigen Exporten zählen `toHttpStatus` und `ERROR_METADATA`). Das ist besonders nützlich in Middleware und Telemetrie, wo Ihnen oft nur der Code vorliegt. Beachten Sie, dass `isRetryableError(code)` für `408`, `429`, `500`, `502`, `503`, `504`, `507` und `511` `true` zurückgibt – einschließlich `500 INTERNAL_SERVER_ERROR`.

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

Die Zuordnung von `ErrorCode` zu `ErrorCategory` liegt in der Verantwortung der Implementierung (`getErrorCategory(code)`); das Enum definiert das Vokabular.

## `isOperationalError(error)` – für Retry-Entscheidungen {#isoperationalerrorerror--for-retry-decisions}

Betriebsbedingte (operationelle) Fehler werden durch externe Systeme verursacht (Netzwerk, Datenträger, Datenbank, Drittanbieter-API) – im Unterschied zu Programmierfehlern. Sie sind in der Regel wiederholbar (retryable).

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Der Klassifikator prüft `code` / `errno` (und rekursiv `cause`) gegen zwei exportierte Sets:

- `OPERATIONAL_PG_SQLSTATES` – Postgres-`SQLSTATE`-Codes für Verbindungsfehler und Server-Shutdown-Störungen (`08000`–`08007` Connection Exceptions, `57P01`–`57P03` Admin-/Crash-/Cannot-Connect-Shutdown sowie `53300` zu viele Verbindungen). Beachten Sie, dass `40001` (Serialisierungsfehler) und `57014` (`query_canceled` / Statement-Timeout) **nicht** in diesem Set enthalten sind – prüfen Sie diese explizit, falls Ihre Retry-Richtlinie sie abdecken soll.
- `OPERATIONAL_NET_CODES` – Netzwerk-Fehlercodes (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH`, …).

Um anhaltende Wellen betriebsbedingter Fehler (Error Storms) zu erkennen, verwenden Sie `createOperationalErrorRecorder({ windowMs?, maxErrors? })` (aus `@omnitron-dev/titan/utils`). Diese Funktion gibt einen `() => boolean`-Sliding-Window-Zähler zurück (Standard: `25` Fehler pro `60_000` ms) – er verfolgt die Eskalation solcher Fehlerwellen, statt die Sets der operationellen Fehlercodes zu erweitern.

## Zusammenspiel in der Praxis {#putting-it-together}

Ein typisches Retry- und Telemetrie-Muster:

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

Für einsatzfertige Resilienz verwenden Sie `retry()` und `CircuitBreaker` aus `@omnitron-dev/titan/utils` – siehe [Resilienz](../resilience/overview.md).

## Telemetrie-Partitionierung {#telemetry-partitioning}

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

Damit können Ihre Dashboards „Client-Fehler“ getrennt von „Server-Fehlern“ darstellen – Erstere sind meist Client-seitige Bugs, während Letztere in der Regel auf ein Problem auf Ihrer Seite hinweisen.

## Alerting-Richtlinie {#alerting-policy}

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

## Anti-Patterns {#anti-patterns}

- **Retries auf Basis von `instanceof Error`.** Fängt alles ab, einschließlich Programmierfehlern (die erneut fehlschlagen werden) und Validierungsfehlern (die sich nicht ändern werden). Klassifizieren Sie Fehler vor einem Retry.
- **String-Matching auf Fehlermeldungen.** Fehleranfällig. Sobald sich die Meldung ändert (i18n, Bibliotheks-Upgrade), schlägt die Klassifizierung stillschweigend fehl. Verwenden Sie Codes.
- **Blindes Wiederholen bei `500 INTERNAL_ERROR`.** Da `isRetryableError(500)` `true` zurückgibt (das Retry-Set umfasst `408, 429, 500, 502, 503, 504, 507, 511`), sollten Sie `ErrorCode.INTERNAL_ERROR` explizit in Ihrem Prädikat ausschließen, wenn Sie nicht-idempotente Aufrufe wiederholen oder wenn 500er-Fehler auf Anwendungsbugs statt auf vorübergehende Infrastrukturstörungen hinweisen.

→ Zurück zur [Fehlerübersicht](./overview.md).
