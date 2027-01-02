---
sidebar_position: 2
id: "pl/titan/errors/hierarchy"
slug: "/pl/docs/titan/errors/hierarchy"
title: "Hierarchia błędów"
description: "Klasy eksportowane przez framework oraz kody klasyfikujące naturę błędów."
locale: "pl"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "98b1b7a4a6c1240f"
---

# Hierarchia błędów {#error-hierarchy}

Titan rozróżnia **klasy** (typy JavaScript, które można sprawdzać za pomocą `instanceof`) oraz **kody** (wartości wyliczenia `ErrorCode` klasyfikujące źródłowy błąd). Większość błędów to instancje `TitanError` z określonym `ErrorCode`; kilka z nich ma dedykowane podklasy.

## Hierarchia klas {#class-hierarchy}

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

`NetronError` dzieli się dalej na 8 podklas: `ServiceNotFoundError`,
`MethodNotFoundError`, `TransportError`, `TransportLostError`, `PeerError`,
`RpcError`, `StreamError` oraz `SerializationError`.

Błędy takie jak „not found” (404) czy „conflict” (409) **nie** są osobnymi
klasami — to instancje `TitanError` z `code: ErrorCode.NOT_FOUND`
oraz `ErrorCode.CONFLICT`. `Errors.validation(...)` zwraca klasę
`ValidationError` z `@omnitron-dev/titan/errors` (`code: ErrorCode.VALIDATION_ERROR`, 422).
Do ich rzucania używaj przestrzeni nazw `Errors`, a po stronie klienta
rozróżniaj je za pomocą `e.code === ErrorCode.X`.

:::note{title="Dwie klasy `ValidationError` / `ServiceError`"}
`@omnitron-dev/titan/validation` eksportuje własne klasy `ValidationError` oraz
`ServiceError`, które **nie** są zgodne pod względem `instanceof` z
`ValidationError` / `ServiceError` z `@omnitron-dev/titan/errors`. Wywołaj
`.toCanonical()` na błędach z modułu walidacji lub sprawdzaj `e.code`, gdy
obsługujesz błędy z obu punktów wejścia.
:::

Po zdekodowaniu z odpowiedzi HTTP pole `TitanError.responseStatus` zapisuje
rzeczywisty status transportu HTTP niezależnie od zmapowanego `httpStatus` (jest ono
wykluczone z kopert sieciowych RPC, dzięki czemu kod z treści odpowiedzi nie może
sfałszować statusu transportu, i jest sprawdzane przez `TitanError.isRetryable()`).

## Wąskie podklasy — kiedy liczy się tożsamość klasy {#the-narrow-subclasses--when-class-identity-matters}

Trzy podklasy są wyspecjalizowane, ponieważ potrzebują dodatkowych pól
wykraczających poza to, co przenosi `TitanError`:

### `AuthError` (401) {#autherror-401}

Błąd uwierzytelniania. Przenosi kontekst specyficzny dla uwierzytelniania (dostawca,
powód, wskazówki dla klienta dotyczące ponownego uwierzytelnienia).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Przechwytuj za pomocą `instanceof AuthError`, gdy potrzebujesz obsługi specyficznej
dla uwierzytelniania (np. przekierowania do logowania). Trzeci argument `options`
przenosi `{ authType, realm }` dla nagłówka `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Błąd autoryzacji — wywołujący jest znany, ale brakuje mu odpowiedniego zakresu
lub roli. Przenosi brakujące uprawnienie do celów diagnostycznych.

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

Ograniczanie przepustowości (throttling). Przenosi wskazówkę dotyczącą czasu ponowienia:

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` przyjmuje `{ limit, remaining, resetTime, retryAfter }`;
`getRateLimitHeaders()` generuje pasujące nagłówki odpowiedzi `X-RateLimit-*` /
`Retry-After`. W przypadku odpowiedzi HTTP `429` oraz `503` funkcje
`parseHttpError` / `decodeHttpError` zachowują dłuższą wartość spośród nagłówka
`Retry-After` i pola `details.retryAfter`, a `TitanError.getRetryStrategy()` respektuje
ten minimalny próg, zwracając `shouldRetry: false`, jeśli wymagane opóźnienie jest
nieprawidłowe lub przekracza `2_147_483_647` ms.

### `AggregateError` {#aggregateerror}

Wiele błędów zgrupowanych w jeden. Przydatne, gdy operacja wsadowa
kończy się częściowym niepowodzeniem:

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

Zgrupowane błędy są udostępniane we właściwości `.errors` oraz jako jednowierszowe
podsumowanie w `.summary`. `TitanError.aggregate(errors, opts?)` to równoważny
skrót statyczny.

### `DomainError` {#domainerror}

Klasa bazowa dla klas błędów specyficznych dla projektu. Użyj funkcji pomocniczej
`defineDomainCodes`, aby zadeklarować typowaną przestrzeń nazw kodów, a następnie twórz
na jej podstawie błędy:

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

Framework udostępnia funkcje pomocnicze `createDomainErrorFactory`,
`createSimpleDomainFactory`, `isDomainCode`, `isDomainError` oraz
`getDomainCode` zapewniające bogatsze typowanie — aktualne sygnatury
znajdziesz w kodzie źródłowym.

## Szerokie zastosowanie `ErrorCode` {#the-wide-use-of-errorcode}

Dla wszystkiego, co *nie* znajduje się w powyższym drzewie klas, używaj odpowiedniego
`ErrorCode`:

| Status | Kod                        | Rzucanie przez                     |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` lub `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` lub `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` lub `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (rzadkie; framework zazwyczaj opakowuje) |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

Przestrzeń nazw `NetronErrors` obejmuje błędy specyficzne dla transportu:
`serviceNotFound`, `methodNotFound`, `connectionFailed`,
`connectionTimeout`, `connectionClosed`, `transportLost`,
`peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`,
`serializeEncode`/`serializeDecode`. Tworzą one pasującą podklasę
`NetronError` (`ServiceNotFoundError`, `TransportError`,
`RpcError`, …) z odpowiednim kodem.

## Rozróżnianie po stronie klienta {#discrimination-on-the-client}

W binarnych transportach Netron oraz w `@omnitron-dev/netron-browser` zdalne
błędy deserializują się jako `TitanError` z nienaruszonymi polami `code`, `httpStatus` i `details`
(jedynie `parseHttpError` z Node HTTP dodatkowo odtwarza `AuthError`
dla `401` oraz `RateLimitError` dla `429`; klasy `PermissionError`, `DomainError` i
`AggregateError` nigdy nie są odtwarzane po stronie zdalnych klientów). Na zdalnych
klientach rozróżniaj błędy za pomocą `e instanceof TitanError` + `e.code` (oraz `getDomainCode(e)`
dla kodów domenowych), a sprawdzanie podklas przez `instanceof` zachowaj dla przechwytywania
w obrębie tego samego procesu:

```typescript
import { TitanError, ErrorCode, getDomainCode }
  from '@omnitron-dev/titan/errors';

catch (e) {
  if (e instanceof TitanError) {
    switch (e.code) {
      case ErrorCode.UNAUTHORIZED:     return redirectToLogin();
      case ErrorCode.FORBIDDEN:        return showForbiddenScreen();
      case ErrorCode.TOO_MANY_REQUESTS: return backoff(e.details?.retryAfter);
      case ErrorCode.NOT_FOUND:        return show404();
      case ErrorCode.CONFLICT:         return showConflict(e.details);
      case ErrorCode.VALIDATION_ERROR: return showFormErrors(e.details);
      default: {
        const domainCode = getDomainCode(e);
        if (domainCode) return handleDomainError(domainCode, e.details);
      }
    }
  }

  // Unknown — re-throw
  throw e;
}
```

Sprawdzanie `e instanceof TitanError` + `e.code` / `getDomainCode(e)` działa
jednolicie zarówno wewnątrz procesu, jak i w każdym transporcie Netron.
