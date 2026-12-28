---
sidebar_position: 1
id: "pl/titan/errors/overview"
slug: "/pl/docs/titan/errors/overview"
title: "Błędy"
description: "Typowany system błędów oparty na klasie TitanError, kodach statusu HTTP oraz fabrykach sterowanych przez ErrorCode."
locale: "pl"
canonicalId: "titan/errors/overview"
canonicalSha256: "419fef0b16e1975e"
---

# Błędy {#errors}

Błędy w Titan są **wartościami** — instancjami klasy `TitanError` (lub jednej z jej wyspecjalizowanych podklas), które niosą kod, status w stylu HTTP, komunikat oraz ustrukturyzowany obiekt `details`. Serializują się przez Netron z zachowaniem swojej tożsamości.

Ta strona jest punktem wyjścia. Szczegóły znajdziesz w:

- [Hierarchia](./hierarchy.md) — wszystkie klasy błędów.
- [Fabryki](./factories.md) — przestrzenie nazw `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Klasyfikacja](./classification.md) — podział błędów na potrzeby
  telemetrii i odporności na awarie.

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

- `instanceof Error` zapewnia zgodność z zewnętrznymi narzędziami.
- Właściwość `stack` zostaje zachowana.
- Asynchroniczne ślady stosu we współczesnym Node dołączają się w naturalny sposób.

Konstruowana bezpośrednio, gdy żadna fabryka nie pasuje:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — uniwersalny słownik {#errorcode--the-universal-vocabulary}

`ErrorCode` to typ wyliczeniowy używany przez framework do klasyfikacji błędów. Każdy
kod mapuje się na:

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

Idiomatycznym sposobem rzucania błędów jest korzystanie z przestrzeni nazw `Errors` —
krótkich metod fabrykujących tworzących poprawnie otypowany `TitanError`:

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

Przestrzeń nazw `Errors` zawiera metody dla każdego typowego przypadku:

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

Pełne API opisano w sekcji [Fabryki](./factories.md).

## Uniwersalny kod statusu HTTP {#the-http-status-code-is-universal}

Kody statusu stanowią pomost między każdym transportem a każdym
frameworkiem. Nawet jeśli komunikacja odbywa się przez WebSocket, błąd niesie
kod statusu w stylu HTTP, dzięki czemu klient (lub dowolne oprogramowanie pośredniczące)
może na jego podstawie podejmować decyzje o dalszej obsłudze.

## Po stronie klienta {#on-the-client}

Netron zachowuje kod błędu, status oraz `details` podczas przesyłania
przez sieć. Klient otrzymuje instancję `TitanError` (lub pasującą podklasę)
z tym samym ładunkiem danych:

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

Aby rozróżniać błędy na podstawie klas, sprawdzaj węższe klasy błędów
(`HttpError`, `AuthError`, `PermissionError`,
`RateLimitError`, `AggregateError`, `DomainError`) — zobacz
[Hierarchia](./hierarchy.md).

## Błędy wewnętrzne a błędy domenowe {#internal-vs-domain-errors}

Framework rozróżnia dwie kategorie błędów:

- **Błędy domenowe** — instancje `TitanError` (lub jej podklas)
  rzucane z logiki biznesowej. Są widoczne dla klienta, który
  otrzymuje typowany błąd z nienaruszonym kodem, statusem i szczegółami.
- **Błędy wewnętrzne** — natywne instancje `Error` wydostające się z
  kodu usługi. Framework opakowuje je jako `INTERNAL_ERROR` (status 500),
  loguje oryginał wraz z pełnym śladem stosu i wysyła do klienta ogólny komunikat.
  Klient nigdy nie widzi śladu stosu ani nazw klas wewnętrznych.

**Zawsze rzucaj `TitanError` (przez fabrykę) w przypadku błędów widocznych
dla klienta.** Zwykłe `throw new Error('user not found')` staje się dla
wywołującego błędem 500 bez żadnej struktury, na której mógłby oprzeć obsługę.

## Błędy w hakach cyklu życia {#errors-in-lifecycle-hooks}

Hak cyklu życia, który rzuci błąd, przerywa odpowiednią fazę. Błąd jest
logowany z nazwą dostawcy, w którym wystąpił, i rzucany ponownie z
`Application.start()` (dla `onInit` / `onStart`) lub logowany i
izolowany (dla `onStop` / `onDestroy`).

W przypadku błędów przejściowych nadających się do ponowienia w `onStart` użyj funkcji
pomocniczej `computeBackoff` z `@omnitron-dev/titan/utils` we własnej pętli
ponowień. Nie pozwól, aby przejściowa awaria zatrzymała cały rozruch aplikacji.

## Funkcje pomocnicze {#helper-functions}

- `createError(options)` — tworzy `TitanError` z
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — sprawdza konkretny kod błędu
  z zawężeniem typu.
- `ensureError(value)` — konwertuje dowolną rzuconą wartość do
  `TitanError`. Przydatne w adapterach przechwytujących nieznane wartości.
- `toTitanError(error)` — konwertuje natywny `Error` (lub inną
  klasę błędu) na `TitanError`.
- `assert(condition, errorOrMessage)` — rzuca `TitanError`, jeśli
  warunek jest fałszywy. Zawęża typ wartości.

Aby uzyskać ustrukturyzowane raportowanie błędów operacyjnych z usuniętymi poświadczeniami
poza odpowiedziami RPC, pakiet `@omnitron-dev/titan/diagnostics` eksportuje `describeError`,
`redactDiagnosticText` oraz `sanitizeDiagnostic` wraz z kontraktem
`DiagnosticEvent` / `DiagnosticSink`. Zobacz
[Diagnostyka operacyjna](../../omnitron/diagnostics.md#one-transport-independent-contract).
