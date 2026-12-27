---
sidebar_position: 1
id: "de/titan/errors/overview"
slug: "/de/docs/titan/errors/overview"
title: "Fehler"
description: "Ein typisiertes Fehlersystem auf Basis von TitanError, HTTP-Statuscodes und ErrorCode-gesteuerten Factories."
locale: "de"
canonicalId: "titan/errors/overview"
canonicalSha256: "2eb8ab0a1d2d954c"
---

# Fehler {#errors}

Fehler in Titan sind **Werte** — Instanzen von `TitanError` (oder einer seiner spezifischeren Unterklassen), die einen Code, einen HTTP-ähnlichen Status, eine Nachricht und ein strukturiertes `details`-Objekt tragen. Sie werden über Netron serialisiert und behalten dabei ihre Identität.

Diese Seite dient als Einstiegspunkt. Details finden Sie unter:

- [Hierarchie](./hierarchy.md) — jede Fehlerklasse.
- [Factories](./factories.md) — die Namespaces `Errors`, `NetronErrors`, `HttpErrors`, `AuthErrors`.
- [Klassifizierung](./classification.md) — Aufteilung von Fehlern für Telemetrie und Resilienz.

## Die Basisklasse — `TitanError` {#the-base-class--titanerror}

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

Drei Gründe, warum sie vom nativen `Error` erbt:

- `instanceof Error` stellt sicher, dass Drittanbieter-Tooling wie erwartet funktioniert.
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

## `ErrorCode` — das universelle Vokabular {#errorcode--the-universal-vocabulary}

`ErrorCode` ist das Enum, mit dem das Framework Fehler klassifiziert. Jeder Code wird abgebildet auf:

- Einen HTTP-Status (400, 401, 404, 422, 429, 500, 503, …).
- Eine `ErrorCategory` (Client-Fehler vs. Server-Fehler vs. transient).
- Eine Standardnachricht.
- Einen Hinweis zur Retry-Policy.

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

## Den richtigen Fehler werfen {#throwing-the-right-error}

Der idiomatische Weg zum Werfen von Fehlern führt über den `Errors`-Namespace — kurze Factory-Methoden, die einen korrekt typisierten `TitanError` erzeugen:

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

Der `Errors`-Namespace bietet Methoden für jeden gängigen Anwendungsfall:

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

- **`NetronErrors`** — transportspezifisch (`serviceNotFound`, `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — wenn Sie gezielt eine `HttpError`-Unterklasse benötigen.
- **`AuthErrors`** — für `AuthError`-, `PermissionError`- und `RateLimitError`-Unterklassen.

Die vollständige Übersicht finden Sie unter [Factories](./factories.md).

## Der HTTP-Statuscode ist universell {#the-http-status-code-is-universal}

Statuscodes bilden die Brücke zwischen jedem Transport und jedem Framework. Selbst wenn Sie über WebSocket kommunizieren, trägt Ihr Fehler einen HTTP-ähnlichen Statuscode, sodass der Client (oder jede Middleware) auf dessen Basis routen kann.

## Auf dem Client {#on-the-client}

Netron bewahrt den Fehlercode, den Status und die Details über die Netzwerkverbindung hinweg. Der Client erhält einen `TitanError` (oder die passende Unterklasse) mit derselben Payload:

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

Für eine klassenbasierte Unterscheidung prüfen Sie gegen die spezifischeren Fehlerklassen (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) — siehe [Hierarchie](./hierarchy.md).

## Interne Fehler vs. Domain-Fehler {#internal-vs-domain-errors}

Das Framework unterscheidet zwei Kategorien:

- **Domain-Fehler** — Instanzen von `TitanError` (oder seinen Unterklassen), die aus Ihrer Geschäftslogik geworfen werden. Für den Client sichtbar. Der Client erhält den typisierten Fehler mit intaktem Code, Status und Details.
- **Interne Fehler** — native `Error`-Instanzen, die aus Ihrem Service-Code nach oben dringen. Das Framework verpackt sie als `INTERNAL_ERROR` (Status 500), protokolliert den ursprünglichen Fehler mit dem vollständigen Stack-Trace und sendet eine generische Nachricht an den Client. Der Client sieht niemals Ihren Stack-Trace oder interne Klassennamen.

**Werfen Sie für client-sichtbare Fehler immer einen `TitanError` (über eine Factory).** Ein einfaches `throw new Error('user not found')` wird für den Aufrufer zu einem 500er-Fehler ohne Struktur, auf die er reagieren könnte.

## Fehler in Lifecycle-Hooks {#errors-in-lifecycle-hooks}

Ein Lifecycle-Hook, der einen Fehler wirft, bricht die entsprechende Phase ab. Der Fehler wird zusammen mit dem Namen des fehlgeschlagenen Providers protokolliert und von `Application.start()` erneut geworfen (bei `onInit` / `onStart`) oder protokolliert und isoliert (bei `onStop` / `onDestroy`).

Für wiederholbare Fehlerbedingungen (Retries) in `onStart` verwenden Sie den `computeBackoff`-Helper aus `@omnitron-dev/titan/utils/backoff` mit Ihrer eigenen Retry-Schleife. Lassen Sie nicht zu, dass ein transienter Fehler den gesamten Bootvorgang zum Absturz bringt.

## Hilfsfunktionen {#helper-functions}

- `createError(options)` — erstellt einen `TitanError` aus `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — Type-Narrowing-Prüfung auf einen bestimmten Code.
- `ensureError(value)` — wandelt jeden geworfenen Wert in einen `TitanError` um. Nützlich für Adapter, die unbekannte Werte abfangen.
- `toTitanError(error)` — konvertiert einen nativen `Error` (oder eine andere Fehlerklasse) in einen `TitanError`.
- `assert(condition, errorOrMessage)` — wirft einen `TitanError`, wenn die Bedingung falsy ist. Grenzt den Typ des Werts entsprechend ein (Type Narrowing).
