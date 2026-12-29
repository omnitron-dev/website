---
sidebar_position: 2
id: "de/titan/errors/hierarchy"
slug: "/de/docs/titan/errors/hierarchy"
title: "Fehlerhierarchie"
description: "Die vom Framework exportierten Klassen – und die Codes, die ihre Bedeutung klassifizieren."
locale: "de"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "75f7118e2742da15"
---

# Fehlerhierarchie {#error-hierarchy}

Titan unterscheidet zwischen **Klassen** (den JavaScript-Typen, die Sie mit `instanceof` prüfen können) und **Codes** (den `ErrorCode`-Enum-Werten, die den zugrunde liegenden Fehler klassifizieren). Die meisten Fehler sind Instanzen von `TitanError` mit einem spezifischen `ErrorCode`; einige wenige besitzen eigene Unterklassen.

## Klassenhierarchie {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- ValidationError
  TitanError <|-- ServiceError
  TitanError <|-- ContractError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError
  TitanError <|-- NetronError

  class TitanError {
    +code: ErrorCode | number
    +category: ErrorCategory
    +httpStatus: number
    +responseStatus?: number
    +details: object
    +context?: ErrorContext
    +correlationId?: string
    +traceId?: string
  }
  class HttpError { +httpStatus }
  class AuthError { 401 }
  class PermissionError { 403 }
  class RateLimitError { 429 }
  class ValidationError { 422 }
  class ServiceError { service faults }
  class ContractError { schema/contract }
  class AggregateError { +errors }
  class DomainError { +domainCode }
  class NetronError { 8 RPC/transport subclasses }
```

`NetronError` spezialisiert sich weiter in 8 Unterklassen: `ServiceNotFoundError`,
`MethodNotFoundError`, `TransportError`, `TransportLostError`, `PeerError`,
`RpcError`, `StreamError` und `SerializationError`.

Fehler wie „not found“ (404) und „conflict“ (409) sind **keine** separaten
Klassen – sie sind Instanzen von `TitanError` mit `code: ErrorCode.NOT_FOUND`
und `ErrorCode.CONFLICT`. `Errors.validation(...)` gibt `ValidationError` aus
`@omnitron-dev/titan/errors` zurück (`code: ErrorCode.VALIDATION_ERROR`, 422).
Verwenden Sie den Namespace `Errors`, um sie auszulösen; verwenden Sie
`e.code === ErrorCode.X`, um sie auf Client-Seite zu unterscheiden.

:::note{title="Zwei `ValidationError`- / `ServiceError`-Klassen"}
`@omnitron-dev/titan/validation` exportiert eigene `ValidationError`- und
`ServiceError`-Klassen, die **keine** gemeinsame `instanceof`-Beziehung mit
`ValidationError` / `ServiceError` aus `@omnitron-dev/titan/errors` teilen.
Rufen Sie `.toCanonical()` auf Fehlern des Validierungsmoduls auf oder prüfen
Sie `e.code`, wenn Sie Fehler über beide Entry-Points hinweg behandeln.
:::

Beim Dekodieren aus einer HTTP-Antwort zeichnet `TitanError.responseStatus` den
tatsächlichen HTTP-Transportstatus unabhängig vom zugeordneten `httpStatus` auf
(dieser ist aus RPC-Wire-Envelopes ausgeschlossen, sodass ein Code im Body keinen
Transportstatus fälschen kann, und wird von `TitanError.isRetryable()` geprüft).

## Die speziellen Unterklassen – wenn die Klassenidentität zählt {#the-narrow-subclasses--when-class-identity-matters}

Drei Unterklassen sind speziell definiert, weil sie zusätzliche Felder über das
hinaus benötigen, was `TitanError` mitbringt:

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

Fangen Sie mit `instanceof AuthError` ab, wenn Sie eine
authentifizierungsspezifische Behandlung wünschen (z. B. Weiterleitung zum
Login). Das dritte Argument `options` enthält `{ authType, realm }` für den
`WWW-Authenticate`-Header.

### `PermissionError` (403) {#permissionerror-403}

Autorisierungsfehler – der Aufrufer ist bekannt, besitzt aber nicht den
erforderlichen Scope oder die passende Rolle. Enthält die fehlende Berechtigung
(Capability) für die Diagnose.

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

Drosselung (Rate-Limiting). Enthält den Hinweis für den nächsten Versuch:

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` akzeptiert `{ limit, remaining, resetTime, retryAfter }`;
`getRateLimitHeaders()` erzeugt die passenden Antwort-Header `X-RateLimit-*` /
`Retry-After`. Bei HTTP-`429`- und `503`-Antworten behalten `parseHttpError` /
`decodeHttpError` den größeren Wert aus dem `Retry-After`-Header und
`details.retryAfter` bei, und `TitanError.getRetryStrategy()` hält diese
Untergrenze ein, gibt jedoch `shouldRetry: false` zurück, falls die
erforderliche Verzögerung ungültig ist oder `2_147_483_647` ms überschreitet.

### `AggregateError` {#aggregateerror}

Mehrere Fehler in einem zusammengefasst. Nützlich, wenn eine Batch-Operation
teilweise fehlschlägt:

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

Die gesammelten Fehler stehen über `.errors` zur Verfügung sowie als einzeilige
Zusammenfassung über `.summary`. `TitanError.aggregate(errors, opts?)` ist eine
gleichwertige statische Kurzform.

### `DomainError` {#domainerror}

Basis für projektspezifische Fehlerklassen. Verwenden Sie die Hilfsfunktion
`defineDomainCodes`, um einen typisierten Code-Namespace zu deklarieren, und
erstellen Sie daraus Fehler:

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
`getDomainCode` für eine umfassendere Typisierung bereit – die aktuellen
Signaturen finden Sie im Quellcode.

## Die breite Verwendung von `ErrorCode` {#the-wide-use-of-errorcode}

Verwenden Sie für alles, was *nicht* im obigen Klassenbaum enthalten ist, den
passenden `ErrorCode`:

| Status | Code                       | Auslösen über                      |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` oder `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` oder `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` oder `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (selten; das Framework übernimmt meist das Wrapping) |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

Der Namespace `NetronErrors` deckt transportspezifische Fehler ab:
`serviceNotFound`, `methodNotFound`, `connectionFailed`,
`connectionTimeout`, `connectionClosed`, `transportLost`,
`peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`,
`serializeEncode`/`serializeDecode`. Sie erzeugen die passende
`NetronError`-Unterklasse (`ServiceNotFoundError`, `TransportError`,
`RpcError`, …) mit dem entsprechenden Code.

## Unterscheidung auf Client-Seite {#discrimination-on-the-client}

Zwei Wege, beide werden unterstützt:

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

Verwenden Sie klassenbasierte Fallunterscheidung, wenn eine Unterklasse vorliegt.
Verwenden Sie codebasierte Fallunterscheidung für die Vielzahl der
`TitanError`-Varianten.
