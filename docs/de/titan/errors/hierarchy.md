---
sidebar_position: 2
id: "de/titan/errors/hierarchy"
slug: "/de/docs/titan/errors/hierarchy"
title: "Fehlerhierarchie"
description: "Die vom Framework exportierten Klassen – und die Codes, die ihre Art klassifizieren."
locale: "de"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "f50ef04bfcdaf503"
---

# Fehlerhierarchie {#error-hierarchy}

Titan unterscheidet zwischen **Klassen** (den JavaScript-Typen, die Sie
mit `instanceof` prüfen können) und **Codes** (den `ErrorCode`-Enum-Werten,
die den zugrunde liegenden Fehler klassifizieren). Die meisten Fehler sind
Instanzen von `TitanError` mit einem spezifischen `ErrorCode`; einige wenige
haben eigene Unterklassen.

## Klassenhierarchie {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError

  class TitanError {
    +code: ErrorCode | number
    +category: ErrorCategory
    +httpStatus: number
    +details: object
    +context?: ErrorContext
    +correlationId?: string
    +traceId?: string
  }
  class HttpError { +httpStatus }
  class AuthError { 401 }
  class PermissionError { 403 }
  class RateLimitError { 429 }
  class AggregateError { +errors }
  class DomainError { +domainCode }
```

Das ist der vollständige Klassenbaum.

Fehler wie „nicht gefunden“ (404), „Konflikt“ (409) oder „Validierung“ (422)
sind **keine** separaten Klassen – sie sind Instanzen von `TitanError`
mit `code: ErrorCode.NOT_FOUND`, `ErrorCode.CONFLICT`,
`ErrorCode.VALIDATION_ERROR`. Verwenden Sie den Namespace `Errors`, um sie
auszulösen; nutzen Sie `e.code === ErrorCode.X`, um sie auf dem Client zu
unterscheiden.

## Die spezialisierten Unterklassen – wenn die Klassenidentität zählt {#the-narrow-subclasses--when-class-identity-matters}

Drei Unterklassen sind speziell dafür vorgesehen, da sie zusätzliche Felder
über das hinaus benötigen, was `TitanError` mitbringt:

### `AuthError` (401) {#autherror-401}

Authentifizierungsfehler. Enthält authentifizierungsspezifischen Kontext
(Provider, Grund, Hinweise für den Client zur erneuten Authentifizierung).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Fangen Sie diesen mit `instanceof AuthError` ab, wenn Sie eine
authentifizierungsspezifische Behandlung wünschen (z. B. Weiterleitung zum
Login). Das dritte Argument `options` enthält `{ authType, realm }` für den
Header `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Autorisierungsfehler – der Aufrufer ist bekannt, besitzt aber nicht den
richtigen Scope oder die passende Rolle. Enthält die fehlende Berechtigung
für die Diagnose.

```typescript
import { PermissionError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new PermissionError('users:write scope required', undefined, {
  requiredPermission: 'users:write',
  userPermissions:    ['users:read'],
});

// Or use the static factory:
throw PermissionError.insufficientPermissions('users:write', ['users:read']);
```

### `RateLimitError` (429) {#ratelimiterror-429}

Drosselung. Enthält den Retry-After-Hinweis:

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` akzeptiert `{ limit, remaining, resetTime, retryAfter }`;
`getRateLimitHeaders()` erzeugt die entsprechenden Antwort-Header
`X-RateLimit-*` / `Retry-After`.

### `AggregateError` {#aggregateerror}

Mehrere Fehler, die in einem einzigen gebündelt sind. Nützlich, wenn eine
Batch-Operation teilweise fehlschlägt:

```typescript
import { AggregateError, toTitanError, type TitanError } from '@omnitron-dev/titan/errors';

const errors: TitanError[] = [];
for (const item of batch) {
  try {
    await this.processItem(item);
  } catch (e) {
    errors.push(toTitanError(e));
  }
}
if (errors.length > 0) {
  // Constructor is positional: (errors[], options?). Code is MULTIPLE_ERRORS (600),
  // message is auto-generated ("N errors occurred"); pass { deduplicate: true } to
  // collapse identical code+message pairs.
  throw new AggregateError(errors, { deduplicate: true });
}
```

Die gebündelten Fehler werden über `.errors` bereitgestellt, zusammen mit
einer einzeiligen Zusammenfassung unter `.summary`.
`TitanError.aggregate(errors, opts?)` ist eine gleichwertige statische
Kurzform.

### `DomainError` {#domainerror}

Basis für projektspezifische Fehlerklassen. Verwenden Sie die Hilfsfunktion
`defineDomainCodes`, um einen typisierten Code-Namespace zu deklarieren, und
erzeugen Sie daraus Fehler:

```typescript
import { defineDomainCodes, DomainError } from '@omnitron-dev/titan/errors';

// Code config keys are `status` (HTTP) + `message` (+ optional `retryable`).
const BillingCodes = defineDomainCodes('BILLING', {
  CARD_DECLINED:        { status: 402, message: 'Payment declined' },
  INSUFFICIENT_BALANCE: { status: 409, message: 'Insufficient balance' },
  FRAUD_DETECTED:       { status: 403, message: 'Fraudulent activity detected' },
});

// BillingCodes.CARD_DECLINED is the string 'BILLING_CARD_DECLINED'.
// DomainError takes { domainCode, httpStatus?, message, details? }.
throw new DomainError({
  domainCode: BillingCodes.CARD_DECLINED,
  httpStatus: 402,
  message:    'Card 4242 declined',
  details:    { last4: '4242', reason: 'do_not_honor' },
});
```

Das Framework stellt die Hilfsfunktionen `createDomainErrorFactory`,
`createSimpleDomainFactory`, `isDomainCode`, `isDomainError` und
`getDomainCode` für eine umfassendere Typisierung bereit – aktuelle
Signaturen finden Sie im Quellcode.

## Die breite Verwendung von `ErrorCode` {#the-wide-use-of-errorcode}

Für alles, was *nicht* im obigen Klassenbaum enthalten ist, verwenden Sie den
jeweils passenden `ErrorCode`:

| Status | Code                       | Auslösen über                      |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` oder `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` oder `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` oder `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (selten; das Framework kapselt Fehler meist automatisch) |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

Der Namespace `NetronErrors` deckt transportspezifische Fehler ab:
`serviceNotFound`, `methodNotFound`, `connectionFailed`,
`connectionTimeout`, `connectionClosed`, `transportLost`,
`peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`,
`serializeEncode`/`serializeDecode`. Sie erzeugen die passende
`NetronError`-Unterklasse (`ServiceNotFoundError`, `TransportError`,
`RpcError`, …) mit dem entsprechenden Code.

## Unterscheidung auf dem Client {#discrimination-on-the-client}

Zwei Möglichkeiten, die beide unterstützt werden:

```typescript
import { TitanError, ErrorCode, AuthError, PermissionError, RateLimitError }
  from '@omnitron-dev/titan/errors';

catch (e) {
  // By class (works for the four subclasses above + DomainError)
  if (e instanceof AuthError)        return redirectToLogin();
  if (e instanceof PermissionError)  return showForbiddenScreen();
  if (e instanceof RateLimitError)   return backoff(e.details.retryAfter);

  // By code (for everything else)
  if (e instanceof TitanError) {
    switch (e.code) {
      case ErrorCode.NOT_FOUND:        return show404();
      case ErrorCode.CONFLICT:         return showConflict(e.details);
      case ErrorCode.VALIDATION_ERROR: return showFormErrors(e.details);
    }
  }

  // Unknown — re-throw
  throw e;
}
```

Verwenden Sie die klassenbasierte Fallunterscheidung, wenn Sie eine
Unterklasse haben. Verwenden Sie die codebasierte Fallunterscheidung für die
Vielzahl der übrigen `TitanError`-Varianten.
