---
sidebar_position: 1
id: "de/titan/errors/overview"
slug: "/de/docs/titan/errors/overview"
title: "Fehler"
description: "Ein typisiertes Fehlersystem auf Basis von TitanError, HTTP-Statuscodes und ErrorCode-gesteuerten Factories."
locale: "de"
canonicalId: "titan/errors/overview"
canonicalSha256: "879aeec551b16d33"
---

# Fehler {#errors}

Fehler sind in Titan **Werte** — Instanzen von `TitanError` (oder einer seiner spezifischen Unterklassen), die einen Code, einen HTTP-ähnlichen Status, eine Meldung und ein strukturiertes `details`-Objekt tragen. Sie werden über Netron unter Beibehaltung ihrer Identität serialisiert.

Diese Seite dient als Einstiegspunkt. Weitere Details finden Sie unter:

- [Hierarchie](./hierarchy.md) — alle Fehlerklassen.
- [Factories](./factories.md) — die Namespaces `Errors`, `NetronErrors`,
  `HttpErrors` und `AuthErrors`.
- [Klassifizierung](./classification.md) — Aufteilung von Fehlern für
  Telemetrie und Resilienz.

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

- `instanceof Error` stellt die Kompatibilität mit Tools von Drittanbietern sicher.
- Die Eigenschaft `stack` bleibt erhalten.
- Asynchrone Stack-Traces werden in modernem Node automatisch angehängt.

Direkte Instanziierung, wenn keine Factory passt:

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

- Einen HTTP-Status (400, 401, 404, 422, 429, 500, 503, …).
- Eine `ErrorCategory` (Client-Fehler vs. Server-Fehler vs. transienter Fehler).
- Eine Standardmeldung.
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

Der idiomatische Weg, Fehler zu werfen, führt über den `Errors`-Namespace — kurze Factory-Methoden, die einen korrekt typisierten `TitanError` erzeugen:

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

- **`NetronErrors`** — transportspezifisch (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — wenn Sie gezielt eine `HttpError`-Unterklasse
  benötigen.
- **`AuthErrors`** — für die Unterklassen `AuthError` und `PermissionError`
  (verwenden Sie `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` für
  `RateLimitError`).

Eine vollständige Übersicht finden Sie unter [Factories](./factories.md).

## Der HTTP-Statuscode ist universell {#the-http-status-code-is-universal}

Statuscodes bilden die Brücke zwischen jedem Transportprotokoll und jedem Framework. Selbst wenn Sie über WebSocket ausliefern, trägt Ihr Fehler einen HTTP-ähnlichen Statuscode, sodass der Client (oder jede Middleware) anhand dessen routen kann.

## Auf dem Client {#on-the-client}

Netron erhält `code`, `httpStatus`, `message` und `details` eines Fehlers über die Leitung hinweg. Remote-Clients empfangen einen `TitanError` mit dieser erhaltenen Payload (über binäre Transporte und `@omnitron-dev/netron-browser` treffen über das Netzwerk deserialisierte Fehler als `TitanError` ein; lediglich `parseHttpError` von Node HTTP rekonstruiert zusätzlich `AuthError` für `401` und `RateLimitError` für `429` — `PermissionError`, `DomainError` und `AggregateError` werden auf Remote-Clients niemals als Unterklassen rekonstruiert):

```typescript
import { TitanError, ErrorCode, getDomainCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

Unterscheiden Sie auf Remote-Clients immer anhand von `e instanceof TitanError` zusammen mit `e.code` (oder `getDomainCode(e)` für domänenspezifische Codes). Behalten Sie spezifischere `instanceof`-Prüfungen auf Unterklassen (`AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) für In-Process-Catches (oder Node HTTP `401` / `429`) vor — siehe [Hierarchie](./hierarchy.md).

## Interne Fehler vs. Domänenfehler {#internal-vs-domain-errors}

Das Framework unterscheidet zwei Kategorien:

- **Domänenfehler** — Instanzen von `TitanError` (oder seiner Unterklassen),
  die aus Ihrer Geschäftslogik geworfen werden. Für den Client sichtbar. Der
  Client erhält den typisierten Fehler mit intaktem Code, Status und Details.
- **Native / Drittanbieter-Fehler** — konvertiert über `toTitanError(error)`:
  - Zod-Validierungsfehler werden zu `400 BAD_REQUEST` mit strukturierten `issues`.
  - PostgreSQL-`SQLSTATE` `22xxx` wird zu `400` und `23xxx` zu `409`
    (mit maskierten, client-sicheren Meldungen).
  - Fehler mit `.status` / `.statusCode` behalten ihren HTTP-Status und
    ihre Meldung.
  - Programmierfehler (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), Systemfehler (`errno` / `syscall` / `ERR_*`) und andere
    Datenbankfehler werden als generische `500 INTERNAL_ERROR`-Antworten maskiert,
    sodass Interna und Stack-Traces niemals nach außen dringen.
  - Einfache `new Error('...')` ohne diese Merkmale werden zu `500 INTERNAL_ERROR`,
    wobei ihre Meldung erhalten bleibt (interpolieren Sie daher niemals Secrets
    oder interne Pfade in einfache `Error`-Meldungen).

**Werfen Sie für client-sichtbare Fehler immer einen `TitanError` (über eine Factory).** Ein einfaches `throw new Error('user not found')` wird für den Aufrufer zu einem 500-Fehler ohne auswertbare Struktur.

## Fehler in Lifecycle-Hooks {#errors-in-lifecycle-hooks}

Die Fehlerbehandlung hängt von der jeweiligen Phase ab:

- **Eager-Provider `onInit()` / `@PostConstruct`** — weist
  `Application.create()` während `eagerlyInitialize()` zurück (alle verbleibenden Hooks,
  die am Ende von `start()` durch `container.initialize()` erfasst werden, protokollieren Fehler,
  ohne den Start abzubrechen).
- **Modul- oder App-`onStart`** — protokolliert das fehlschlagende Modul bzw. den fehlschlagenden Hook,
  rollt gestartete Module in umgekehrter Reihenfolge zurück, gibt den Container frei und wirft den Fehler
  aus `Application.start()` erneut.
- **App-`onStop`** — wirft den Fehler erneut, sofern nicht `app.stop({ force: true })` übergeben wird.
- **Modul-`onStop` und Provider-`onDestroy`** — werden während eines Graceful Shutdowns
  protokolliert und isoliert, damit die übrigen Teardown-Hooks weiterhin ausgeführt werden (`app.stop({ graceful: false })`
  ohne `force: true` wirft Modul-`onStop`-Fehler erneut).

Verwenden Sie für wiederholbare Bedingungen in Modul-`onStart` (oder `app.onStart`) den Hilfsbaustein `computeBackoff` aus `@omnitron-dev/titan/utils` zusammen mit Ihrer eigenen Retry-Schleife. Lassen Sie einen transienten Fehler nicht den gesamten Startvorgang zum Absturz bringen.

## Hilfsfunktionen {#helper-functions}

- `createError(options)` — erstellt einen `TitanError` aus
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — gibt einen einfachen `boolean` zurück, der prüft, ob
  `error` den angegebenen `code` trägt (verengt `error` nicht als TypeScript Type Guard).
- `ensureError(value)` — wandelt jeden geworfenen Wert in einen
  `TitanError` um. Nützlich für Adapter, die unbekannte Werte abfangen.
- `toTitanError(error)` — konvertiert einen nativen `Error` (oder eine andere
  Fehlerklasse) in einen `TitanError`.
- `assert(condition, errorOrMessage)` — wirft einen `TitanError`, wenn die
  Bedingung falsy ist. Verengt den Typ des Werts.

Für eine strukturierte, um Zugangsdaten bereinigte betriebliche Fehlerberichterstattung außerhalb von RPC-Antworten exportiert `@omnitron-dev/titan/diagnostics` die Funktionen `describeError`, `redactDiagnosticText` und `sanitizeDiagnostic` zusammen mit dem `DiagnosticEvent`- / `DiagnosticSink`-Vertrag. Siehe [Betriebliche Diagnose](../../omnitron/diagnostics.md#one-transport-independent-contract).
