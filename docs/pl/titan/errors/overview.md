---
sidebar_position: 1
id: "pl/titan/errors/overview"
slug: "/pl/docs/titan/errors/overview"
title: "Błędy"
description: "Typowany system obsługi błędów oparty na klasie TitanError, kodach statusu HTTP oraz fabrykach sterowanych przez ErrorCode."
locale: "pl"
canonicalId: "titan/errors/overview"
canonicalSha256: "2eb8ab0a1d2d954c"
---

# Błędy {#errors}

Błędy w Titan są **wartościami** — instancjami klasy `TitanError` (lub jednej
z jej wyspecjalizowanych podklas) niosącymi kod, status wzorowany na HTTP,
komunikat oraz ustrukturyzowany obiekt `details`. Serializują się przez
Netron, zachowując swoją tożsamość.

Ta strona stanowi punkt wyjścia. Szczegóły znajdują się w:

- [Hierarchia](./hierarchy.md) — przegląd wszystkich klas błędów.
- [Fabryki](./factories.md) — przestrzenie nazw `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Klasyfikacja](./classification.md) — podział błędów na potrzeby
  telemetrii i odporności.

## Klasa bazowa — `TitanError` {#the-base-class--titanerror}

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

Trzy powody, dla których dziedziczy po natywnej klasie `Error`:

- `instanceof Error` zapewnia pełną kompatybilność z zewnętrznymi narzędziami.
- Właściwość `stack` zostaje zachowana.
- Asynchroniczne ślady stosu we współczesnym Node dołączają się w naturalny sposób.

Tworzenie bezpośrednio, gdy żadna fabryka nie pasuje:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — uniwersalny słownik {#errorcode--the-universal-vocabulary}

`ErrorCode` to typ wyliczeniowy (enum), którego framework używa do klasyfikacji
błędów. Każdy kod mapuje się na:

- Status HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Kategorię `ErrorCategory` (błąd klienta, błąd serwera lub błąd przejściowy).
- Domyślny komunikat.
- Wskazówkę dotyczącą polityki ponawiania prób.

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

## Rzucanie właściwego błędu {#throwing-the-right-error}

Idiomowym sposobem rzucania błędów jest korzystanie z przestrzeni nazw `Errors` —
zwięzłych metod fabrykujących, które tworzą odpowiednio otypowany obiekt `TitanError`:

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

Przestrzeń nazw `Errors` udostępnia metody dla każdego typowego przypadku:

| Fabryka                      | Status | Kod                   |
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

Pozostałe przestrzenie nazw:

- **`NetronErrors`** — specyficzne dla warstwy transportu (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — gdy potrzebujesz konkretnie podklasy `HttpError`.
- **`AuthErrors`** — dla podklas `AuthError` / `PermissionError` /
  `RateLimitError`.

Pełny zestaw metod opisano w sekcji [Fabryki](./factories.md).

## Uniwersalność kodu statusu HTTP {#the-http-status-code-is-universal}

Kody statusu stanowią pomost między każdym protokołem transportowym a każdym
frameworkiem. Nawet jeśli obsługujesz ruch przez WebSocket, Twój błąd zawiera
kod statusu w stylu HTTP, dzięki czemu klient (lub dowolne middleware) może na
jego podstawie podejmować decyzje routingu.

## Po stronie klienta {#on-the-client}

Netron zachowuje kod błędu, status oraz szczegóły podczas przesyłu przez sieć.
Klient otrzymuje obiekt `TitanError` (lub odpowiadającą mu podklasę) z tym
samym ładunkiem danych:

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

Aby rozróżniać błędy na podstawie klasy, sprawdzaj je względem węższych klas
błędów (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`,
`AggregateError`, `DomainError`) — zobacz [Hierarchia](./hierarchy.md).

## Błędy wewnętrzne a błędy domenowe {#internal-vs-domain-errors}

Framework rozróżnia dwie kategorie błędów:

- **Błędy domenowe** — instancje `TitanError` (lub jego podklas) rzucane
  z logiki biznesowej. Są widoczne dla klienta, który otrzymuje typowany błąd
  z nienaruszonym kodem, statusem i szczegółami.
- **Błędy wewnętrzne** — natywne instancje `Error` wydostające się z kodu
  serwisu. Framework opakowuje je jako `INTERNAL_ERROR` (status 500), loguje
  oryginał wraz z pełnym śladem stosu i wysyła do klienta ogólny komunikat.
  Klient nigdy nie zobaczy śladu stosu ani nazw klas wewnętrznych.

**W przypadku błędów widocznych dla klienta zawsze rzucaj `TitanError`
(poprzez fabrykę).** Zwykłe `throw new Error('user not found')` zamienia się
po stronie wywołującego w błąd 500 bez żadnej struktury, na której mógłby on
polegać.

## Błędy w hookach cyklu życia {#errors-in-lifecycle-hooks}

Hook cyklu życia, który rzuci błąd, przerywa odpowiednią fazę. Błąd jest
logowany z nazwą wadliwego dostawcy i ponownie rzucany z `Application.start()`
(dla `onInit` / `onStart`) lub logowany i izolowany (dla `onStop` / `onDestroy`).

W przypadku stanów możliwych do ponowienia w `onStart` użyj funkcji pomocniczej
`computeBackoff` z `@omnitron-dev/titan/utils/backoff` we własnej pętli
ponawiania. Nie dopuść, aby przejściowa awaria przerwała cały rozruch.

## Funkcje pomocnicze {#helper-functions}

- `createError(options)` — tworzy `TitanError` z obiektu
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — zawężające typ sprawdzenie pod kątem konkretnego
  kodu.
- `ensureError(value)` — konwertuje dowolną rzuconą wartość na `TitanError`.
  Przydatne w adapterach przechwytujących nieznane wartości.
- `toTitanError(error)` — przekształca natywny `Error` (lub inną klasę błędu)
  w `TitanError`.
- `assert(condition, errorOrMessage)` — rzuca `TitanError`, jeśli warunek ma
  wartość fałszywą (falsy). Zawęża typ wartości.
