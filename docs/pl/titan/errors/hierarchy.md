---
sidebar_position: 2
id: "pl/titan/errors/hierarchy"
slug: "/pl/docs/titan/errors/hierarchy"
title: "Hierarchia błędów"
description: "Klasy eksportowane przez framework — oraz kody klasyfikujące ich znaczenie."
locale: "pl"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "45ec27625108d0eb"
---

# Hierarchia błędów {#error-hierarchy}

Titan rozróżnia **klasy** (typy JavaScript, które można sprawdzać za pomocą `instanceof`) oraz **kody** (wartości wyliczenia `ErrorCode`, które klasyfikują dany błąd). Większość błędów to instancje `TitanError` z określonym kodem `ErrorCode`; jedynie kilka ma dedykowane podklasy.

## Hierarchia klas {#class-hierarchy}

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
  class AggregateError { +errors }
  class DomainError { +domainCode }
```

To całe drzewo klas.

Błędy takie jak „not found” (404), „conflict” (409) czy „validation” (422) **nie** są osobnymi klasami — to instancje `TitanError` z `code: ErrorCode.NOT_FOUND`, `ErrorCode.CONFLICT` lub `ErrorCode.VALIDATION_ERROR`. Do ich rzucania używaj przestrzeni nazw `Errors`, a po stronie klienta rozróżniaj je przez `e.code === ErrorCode.X`.

Podczas dekodowania z odpowiedzi HTTP właściwość `TitanError.responseStatus` zapisuje rzeczywisty status warstwy transportowej HTTP niezależnie od zmapowanego `httpStatus` (jest ona wykluczona z kopert przesyłowych RPC, dzięki czemu kod z treści odpowiedzi nie może sfałszować statusu transportowego, i jest sprawdzana przez `TitanError.isRetryable()`).

## Wąskie podklasy — kiedy liczy się tożsamość klasy {#the-narrow-subclasses--when-class-identity-matters}

Trzy podklasy są wydzielone, ponieważ potrzebują dodatkowych pól wykraczających poza to, co zawiera `TitanError`:

### `AuthError` (401) {#autherror-401}

Błąd uwierzytelniania. Przenosi kontekst specyficzny dla uwierzytelniania (dostawca, przyczyna, wskazówki dla klienta dotyczące ponownego uwierzytelnienia).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Przechwytuj za pomocą `instanceof AuthError`, gdy chcesz obsłużyć błędy uwierzytelniania w dedykowany sposób (np. przekierować do logowania). Trzeci argument `options` przekazuje `{ authType, realm }` dla nagłówka `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Błąd autoryzacji — wywołujący jest znany, ale brakuje mu odpowiedniego zakresu lub roli. Przenosi brakujące uprawnienie na potrzeby diagnostyki.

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

Parametr `options` przyjmuje `{ limit, remaining, resetTime, retryAfter }`; metoda `getRateLimitHeaders()` generuje odpowiadające nagłówki odpowiedzi `X-RateLimit-*` / `Retry-After`. Dla odpowiedzi HTTP `429` i `503` funkcje `parseHttpError` / `decodeHttpError` zachowują większą z wartości: nagłówka `Retry-After` oraz `details.retryAfter`, a `TitanError.getRetryStrategy()` respektuje to dolne ograniczenie, zwracając `shouldRetry: false`, jeśli wymagane opóźnienie jest nieprawidłowe lub przekracza `2_147_483_647` ms.

### `AggregateError` {#aggregateerror}

Wiele błędów zebranych w jeden. Przydatne, gdy operacja wsadowa kończy się częściowym niepowodzeniem:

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

Zgrupowane błędy są udostępniane we właściwości `.errors`, wraz z jednowierszowym podsumowaniem `.summary`. `TitanError.aggregate(errors, opts?)` stanowi równoważny statyczny skrót.

### `DomainError` {#domainerror}

Klasa bazowa dla błędów specyficznych dla projektu. Użyj funkcji pomocniczej `defineDomainCodes`, aby zadeklarować typowaną przestrzeń nazw kodów, a następnie twórz z niej błędy:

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

Framework udostępnia funkcje pomocnicze `createDomainErrorFactory`, `createSimpleDomainFactory`, `isDomainCode`, `isDomainError` oraz `getDomainCode` zapewniające bogatsze typowanie — aktualne sygnatury znajdziesz w kodzie źródłowym.

## Szerokie zastosowanie `ErrorCode` {#the-wide-use-of-errorcode}

Dla wszystkiego, co *nie* znajduje się w powyższym drzewie klas, używaj odpowiedniego `ErrorCode`:

| Status | Kod                        | Rzuć przez                         |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` lub `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` lub `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` lub `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (rzadkie; framework zazwyczaj opakowuje błąd) |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

Przestrzeń nazw `NetronErrors` obejmuje błędy specyficzne dla warstwy transportowej:
`serviceNotFound`, `methodNotFound`, `connectionFailed`,
`connectionTimeout`, `connectionClosed`, `transportLost`,
`peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`,
`serializeEncode`/`serializeDecode`. Tworzą one odpowiadającą
podklasę `NetronError` (`ServiceNotFoundError`, `TransportError`,
`RpcError`, …) z właściwym kodem.

## Rozróżnianie po stronie klienta {#discrimination-on-the-client}

Dwa sposoby, oba wspierane:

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

Używaj rozróżniania na podstawie klasy, gdy masz do czynienia z podklasą. Dla pozostałych wariantów `TitanError` stosuj rozróżnianie na podstawie kodu.
