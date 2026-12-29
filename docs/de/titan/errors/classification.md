---
sidebar_position: 4
id: "de/titan/errors/classification"
slug: "/de/docs/titan/errors/classification"
title: "Fehlerklassifizierung"
description: "Kategorisieren Sie Fehler für Telemetrie-, Retry- und Alerting-Entscheidungen."
locale: "de"
canonicalId: "titan/errors/classification"
canonicalSha256: "4627a2900d88ee32"
---

# Fehlerklassifizierung {#error-classification}

Verschiedene Arten von Fehlern erfordern unterschiedliche Reaktionen. Ein 404 ist kein
500. Ein Timeout ist kein Authentifizierungsfehler. Titan stellt Klassifizierungshelfer
an zwei Stellen bereit.

## `ErrorCode`-gesteuerte Klassifizierung {#errorcode-driven-classification}

Die schnellste Klassifizierung nutzt den Fehlercode selbst. Für einen bekannten
`ErrorCode`:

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

Diese Helfer arbeiten allein auf Basis des Codes — die vollständige Fehlerinstanz
wird nicht benötigt (zu den begleitenden Exporten gehören `toHttpStatus` und `ERROR_METADATA`).
Das ist nützlich in Middleware und Telemetrie, wo Ihnen nur der Code vorliegt. Beachten Sie, dass
`isRetryableError(code)` für `408`, `429`, `500`, `502`, `503`, `504`, `507` und `511`
`true` zurückgibt — einschließlich `500 INTERNAL_SERVER_ERROR`.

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

Die Zuordnung von `ErrorCode` zu `ErrorCategory` liegt in der Verantwortung
der Implementierung (`getErrorCategory(code)`); das Enum bildet das Vokabular.

## `isOperationalError(error)` — für Retry-Entscheidungen {#isoperationalerrorerror--for-retry-decisions}

Operative Fehler sind Fehler, die durch externe Systeme (Netzwerk,
Datenträger, Datenbank, Drittanbieter-API) verursacht werden — im Unterschied zu Programmierfehlern.
Sie sind in der Regel wiederholbar (retryable).

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Der Klassifizierer prüft `code` / `errno` (und rekursiv `cause`) gegen zwei
exportierte Mengen:

- `OPERATIONAL_PG_SQLSTATES` — Postgres-`SQLSTATE`-Codes in der operativen Menge
  (Verbindungsfehler, Timeout, Serialisierung usw.).
- `OPERATIONAL_NET_CODES` — Netzwerk-Fehlercodes (`ECONNREFUSED`, `ETIMEDOUT`,
  `EHOSTUNREACH`, `ENETUNREACH`, …).

Um anhaltende Stürme operativer Fehler zu erkennen, verwenden Sie
`createOperationalErrorRecorder({ windowMs?, maxErrors? })` (aus
`@omnitron-dev/titan/utils`), das einen Sliding-Window-Zähler vom Typ `() => boolean`
zurückgibt (Standard: `25` Fehler pro `60_000` ms) — damit wird die Sturm-Eskalation
verfolgt, anstatt die operativen Code-Mengen zu erweitern.

## Zusammenspiel {#putting-it-together}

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

Für sofort einsatzbereite Resilienz verwenden Sie `retry()` und `CircuitBreaker` aus
`@omnitron-dev/titan/utils` — siehe
[Resilienz](../resilience/overview.md).

## Partitionierung der Telemetrie {#telemetry-partitioning}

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

Jetzt können Ihre Dashboards „Client-Fehler“ getrennt von „Server-Fehlern“
anzeigen — erstere sind meist Client-Bugs; letztere weisen in der Regel auf
ein Problem auf Ihrer Seite hin.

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

- **Retries auf Basis von `instanceof Error`.** Fängt alles ab,
  einschließlich Programmierfehler (die erneut fehlschlagen werden) und
  Validierungsfehler (die sich nicht ändern werden). Klassifizieren Sie vor einem erneuten Versuch.
- **String-Matching auf Fehlermeldungen.** Fehleranfällig. Wenn sich die Meldung
  ändert (i18n, Bibliotheks-Upgrade), schlägt die Klassifizierung stillschweigend fehl.
  Verwenden Sie Codes.
- **Blindes Wiederholen von `500 INTERNAL_ERROR`.** Da `isRetryableError(500)`
  `true` zurückgibt (die Menge der wiederholbaren Codes ist `408, 429, 500, 502, 503, 504, 507, 511`),
  schließen Sie `ErrorCode.INTERNAL_ERROR` explizit in Ihrem Prädikat aus, wenn Sie
  nicht-idempotente Aufrufe wiederholen oder wenn 500er auf Anwendungsfehler statt auf
  vorübergehende Infrastrukturstörungen hinweisen.

→ Zurück zur [Fehlerübersicht](./overview.md).
