---
sidebar_position: 1
id: "de/titan/errors/overview"
slug: "/de/docs/titan/errors/overview"
title: "Fehler"
description: "Ein typisiertes Fehlersystem auf Basis von TitanError, HTTP-Statuscodes und ErrorCode-gesteuerten Factories."
locale: "de"
canonicalId: "titan/errors/overview"
canonicalSha256: "4232f2fd219eb592"
---

# Fehler {#errors}

Fehler in Titan sind **Werte** — Instanzen von `TitanError` (oder einer seiner spezifischeren Unterklassen), die einen Code, einen HTTP-ähnlichen Status, eine Meldung und ein strukturiertes `details`-Objekt enthalten. Sie werden über Netron serialisiert, wobei ihre Identität erhalten bleibt.

Diese Seite dient als Einstiegspunkt. Weitere Details finden Sie unter:

- [Hierarchie](./hierarchy.md) — jede Fehlerklasse.
- [Factories](./factories.md) — die Namespaces `Errors`, `NetronErrors`, `HttpErrors` und `AuthErrors`.
- [Klassifizierung](./classification.md) — die Einteilung von Fehlern für Telemetrie und Resilienz.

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

- `instanceof Error` stellt die Kompatibilität mit Drittanbieter-Tools sicher.
- Die Eigenschaft `stack` bleibt erhalten.
- Asynchrone Stack-Traces in modernem Node werden nahtlos angehängt.

Sie wird direkt instanziiert, wenn keine Factory passt:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — das universelle Vokabular {#errorcode--the-universal-vocabulary}

`ErrorCode` ist das Enum, das das Framework zur Klassifizierung von Fehlern verwendet. Jeder Code bildet ab auf:

- einen HTTP-Status (400, 401, 404, 422, 429, 500, 503, …).
- eine `ErrorCategory` (Client-Fehler vs. Server-Fehler vs. transient).
- eine Standardmeldung.
- einen Hinweis zur Retry-Policy.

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

Der idiomatische Weg, einen Fehler zu werfen, führt über den `Errors`-Namespace — kurze Factory-Methoden, die einen korrekt typisierten `TitanError` erzeugen:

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

| Factory                      | Status | Code                  |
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

Weitere Namespaces:

- **`NetronErrors`** — transportspezifisch (`serviceNotFound`, `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — wenn Sie gezielt eine Unterklasse von `HttpError` benötigen.
- **`AuthErrors`** — für die Unterklassen `AuthError` und `PermissionError` (verwenden Sie `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` für `RateLimitError`).

Den vollständigen Funktionsumfang finden Sie unter [Factories](./factories.md).

## Der HTTP-Statuscode ist universell {#the-http-status-code-is-universal}

Statuscodes bilden die Brücke zwischen jedem Transport und jedem Framework. Selbst wenn Sie über WebSocket kommunizieren, trägt Ihr Fehler einen HTTP-ähnlichen Statuscode, damit der Client (oder jede Middleware) anhand dessen routen kann.

## Auf dem Client {#on-the-client}

Netron bewahrt Fehlercode, Status und Details über die Netzwerkübertragung hinweg. Der Client erhält einen `TitanError` (oder eine passende Unterklasse) mit derselben Payload:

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

## Interne Fehler vs. Domänenfehler {#internal-vs-domain-errors}

Das Framework unterscheidet zwei Kategorien:

- **Domänenfehler** — Instanzen von `TitanError` (oder seiner Unterklassen), die aus Ihrer Geschäftslogik geworfen werden. Für den Client sichtbar. Der Client erhält den typisierten Fehler mit intaktem Code, Status und Details.
- **Native Fehler / Drittanbieter-Fehler** — werden über `toTitanError(error)` konvertiert:
  - Zod-Validierungsfehler werden zu `400 BAD_REQUEST` mit strukturierten `issues`.
  - PostgreSQL `SQLSTATE` `22xxx` wird zu `400` und `23xxx` zu `409` (mit maskierten, client-sicheren Meldungen).
  - Fehler mit `.status` / `.statusCode` behalten ihren HTTP-Status und ihre Meldung.
  - Programmierfehler (`TypeError`, `RangeError`, `ReferenceError`, `SyntaxError`), Systemfehler (`errno` / `syscall` / `ERR_*`) und sonstige Datenbankfehler werden als generische `500 INTERNAL_ERROR`-Antworten maskiert, sodass niemals Interna oder Stack-Traces nach außen gelangen.
  - Ein einfaches `new Error('...')` ohne diese Merkmale wird zu `500 INTERNAL_ERROR`, wobei seine Meldung erhalten bleibt (interpolieren Sie daher niemals Secrets oder interne Pfade in einfache `Error`-Meldungen).

**Werfen Sie für client-sichtbare Fehler immer einen `TitanError` (über eine Factory).** Ein einfaches `throw new Error('user not found')` wird für den Aufrufer zu einem 500-Fehler ohne verwertbare Struktur.

## Fehler in Lifecycle-Hooks {#errors-in-lifecycle-hooks}

Ein Lifecycle-Hook, der einen Fehler wirft, bricht die entsprechende Phase ab. Der Fehler wird zusammen mit dem Namen des fehlgeschlagenen Providers oder Moduls protokolliert und aus `Application.start()` erneut geworfen (bei Provider-`onInit` oder Modul-/App-`onStart`) beziehungsweise protokolliert und isoliert (bei Modul-/App-`onStop` oder Provider-`onDestroy`).

Für wiederholbare Fehlerbedingungen in Modul-`onStart` (oder `app.onStart`) verwenden Sie den `computeBackoff`-Helper aus `@omnitron-dev/titan/utils` mit Ihrer eigenen Retry-Schleife. Lassen Sie nicht zu, dass ein transienter Fehler den gesamten Bootvorgang zum Absturz bringt.

## Hilfsfunktionen {#helper-functions}

- `createError(options)` — erstellt einen `TitanError` aus `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — gibt ein einfaches `boolean` zurück, das prüft, ob `error` den angegebenen `code` trägt (dies engt `error` nicht als TypeScript-Type-Guard ein).
- `ensureError(value)` — wandelt jeden geworfenen Wert in einen `TitanError` um. Nützlich für Adapter, die unbekannte Werte abfangen.
- `toTitanError(error)` — konvertiert einen nativen `Error` (oder eine andere Fehlerklasse) in einen `TitanError`.
- `assert(condition, errorOrMessage)` — wirft einen `TitanError`, wenn die Bedingung falsy ist. Engt den Typ des Werts entsprechend ein.

Für eine strukturierte, um Zugangsdaten bereinigte operative Fehlerberichterstattung außerhalb von RPC-Antworten exportiert `@omnitron-dev/titan/diagnostics` die Funktionen `describeError`, `redactDiagnosticText` und `sanitizeDiagnostic` zusammen mit dem `DiagnosticEvent` / `DiagnosticSink`-Vertrag. Siehe [Operative Diagnose](../../omnitron/diagnostics.md#one-transport-independent-contract).
