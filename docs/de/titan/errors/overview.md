---
sidebar_position: 1
id: "de/titan/errors/overview"
slug: "/de/docs/titan/errors/overview"
title: "Fehler"
description: "Ein typisiertes Fehlersystem auf Basis von TitanError, HTTP-Statuscodes und ErrorCode-gesteuerten Factories."
locale: "de"
canonicalId: "titan/errors/overview"
canonicalSha256: "419fef0b16e1975e"
---

# Fehler {#errors}

Fehler in Titan sind **Werte** – Instanzen von `TitanError` (oder einer seiner enger gefassten Unterklassen), die einen Code, einen HTTP-ähnlichen Status, eine Meldung und ein strukturiertes `details`-Objekt tragen. Sie werden über Netron unter Beibehaltung ihrer Identität serialisiert.

Diese Seite dient als Einstiegspunkt. Details finden Sie unter:

- [Hierarchie](./hierarchy.md) – jede Fehlerklasse.
- [Factories](./factories.md) – die Namespaces `Errors`, `NetronErrors`, `HttpErrors` und `AuthErrors`.
- [Klassifizierung](./classification.md) – Einteilung von Fehlern für Telemetrie und Resilienz.

## Die Basisklasse – `TitanError` {#the-base-class--titanerror}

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

Drei Gründe, warum sie von nativem `Error` erbt:

- `instanceof Error` bleibt mit Tools von Drittanbietern kompatibel.
- Die Eigenschaft `stack` bleibt erhalten.
- Asynchrone Stack-Traces in modernen Node-Versionen werden automatisch angehängt.

Wird direkt instanziiert, wenn keine Factory passt:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` – das universelle Vokabular {#errorcode--the-universal-vocabulary}

`ErrorCode` ist das Enum, mit dem das Framework Fehler klassifiziert. Jeder Code wird abgebildet auf:

- Einen HTTP-Status (400, 401, 404, 422, 429, 500, 503, …).
- Eine `ErrorCategory` (Client-Fehler vs. Server-Fehler vs. transienter Fehler).
- Eine Standardmeldung.
- Einen Hinweis zur Retry-Richtlinie.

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

## Den richtigen Fehler auslösen {#throwing-the-right-error}

Der idiomatische Weg, Fehler auszulösen, führt über den Namespace `Errors` – kurze Factory-Methoden, die einen korrekt typisierten `TitanError` erzeugen:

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

Der Namespace `Errors` bietet Methoden für jeden gängigen Anwendungsfall:

| Factory                               | Status | Code                  |
| ------------------------------------- | ------ | --------------------- |
| `Errors.badRequest(msg, …)`           | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`            | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`               | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`      | 404    | `NOT_FOUND`           |
| `Errors.conflict(msg, …)`             | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409    | `CONFLICT`            |
| `Errors.validation(fields, opts?)`    | 422    | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)` | 429    | `TOO_MANY_REQUESTS`   |
| `Errors.internal(msg, ...)`           | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`             | 503    | `SERVICE_UNAVAILABLE` |

Weitere Namespaces:

- **`NetronErrors`** – transportspezifisch (`serviceNotFound`, `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** – wenn Sie gezielt eine `HttpError`-Unterklasse benötigen.
- **`AuthErrors`** – für die Unterklassen `AuthError`, `PermissionError` und `RateLimitError`.

Den vollständigen Funktionsumfang finden Sie unter [Factories](./factories.md).

## Der HTTP-Statuscode ist universell {#the-http-status-code-is-universal}

Statuscodes bilden die Brücke zwischen jedem Transport und jedem Framework. Selbst wenn Sie über WebSocket ausliefern, trägt Ihr Fehler einen HTTP-ähnlichen Statuscode, sodass der Client (oder jede Middleware) anhand dessen routen kann.

## Auf dem Client {#on-the-client}

Netron bewahrt Fehlercode, Status und Details über die Leitung hinweg. Der Client erhält einen `TitanError` (oder eine passende Unterklasse) mit derselben Payload:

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

Für eine klassenbasierte Unterscheidung prüfen Sie gegen die spezifischeren Fehlerklassen (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) – siehe [Hierarchie](./hierarchy.md).

## Interne Fehler vs. Domain-Fehler {#internal-vs-domain-errors}

Das Framework unterscheidet zwei Kategorien:

- **Domain-Fehler** – Instanzen von `TitanError` (oder seinen Unterklassen), die aus Ihrer Geschäftslogik ausgelöst werden. Für den Client sichtbar. Der Client erhält den typisierten Fehler mit unverändertem Code, Status und `details`.
- **Interne Fehler** – native `Error`-Instanzen, die aus Ihrem Service-Code nach oben dringen. Das Framework verpackt sie als `INTERNAL_ERROR` (Status 500), protokolliert das Original mit vollständigem Stack-Trace und sendet eine generische Meldung an den Client. Der Client sieht niemals Ihren Stack-Trace oder interne Klassennamen.

**Lösen Sie bei für den Client sichtbaren Fehlern immer einen `TitanError` (über eine Factory) aus.** Ein einfaches `throw new Error('user not found')` wird beim Aufrufer zu einem 500-Fehler ohne verwertbare Struktur.

## Fehler in Lifecycle-Hooks {#errors-in-lifecycle-hooks}

Ein Lifecycle-Hook, der einen Fehler auslöst, bricht die entsprechende Phase ab. Der Fehler wird mit dem Namen des fehlgeschlagenen Providers protokolliert und von `Application.start()` (bei `onInit` / `onStart`) erneut ausgelöst oder (bei `onStop` / `onDestroy`) protokolliert und isoliert.

Verwenden Sie bei wiederholbaren Bedingungen in `onStart` den Helper `computeBackoff` aus `@omnitron-dev/titan/utils` mit Ihrer eigenen Retry-Schleife. Lassen Sie nicht zu, dass ein transienter Fehler den gesamten Bootvorgang zum Absturz bringt.

## Hilfsfunktionen {#helper-functions}

- `createError(options)` – erstellt einen `TitanError` aus `{ code, message, details, ... }`.
- `isErrorCode(error, code)` – typverengende Prüfung auf einen bestimmten Code.
- `ensureError(value)` – wandelt jeden ausgelösten Wert in einen `TitanError` um. Nützlich für Adapter, die unbekannte Werte abfangen.
- `toTitanError(error)` – konvertiert einen nativen `Error` (oder eine andere Fehlerklasse) in einen `TitanError`.
- `assert(condition, errorOrMessage)` – löst einen `TitanError` aus, wenn die Bedingung falsy ist. Verengt den Typ des Werts.

Für eine strukturierte, um Zugangsdaten bereinigte betriebliche Fehlerberichterstattung außerhalb von RPC-Antworten exportiert `@omnitron-dev/titan/diagnostics` die Funktionen `describeError`, `redactDiagnosticText` und `sanitizeDiagnostic` zusammen mit dem Vertrag `DiagnosticEvent` / `DiagnosticSink`. Siehe [Betriebsdiagnose](../../omnitron/diagnostics.md#one-transport-independent-contract).
