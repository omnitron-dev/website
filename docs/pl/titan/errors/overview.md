---
sidebar_position: 1
id: "pl/titan/errors/overview"
slug: "/pl/docs/titan/errors/overview"
title: "Błędy"
description: "Typowany system błędów oparty na klasie TitanError, kodach statusu HTTP oraz fabrykach sterowanych przez ErrorCode."
locale: "pl"
canonicalId: "titan/errors/overview"
canonicalSha256: "4232f2fd219eb592"
---

# Błędy {#errors}

Błędy w Titan są **wartościami** — instancjami `TitanError` (lub jednej z
jego wyspecjalizowanych podklas), niosącymi kod, status w stylu HTTP,
komunikat oraz ustrukturyzowany obiekt `details`. Serializują się przez
Netron z zachowaniem swojej tożsamości.

Ta strona jest punktem wyjścia. Szczegóły znajdziesz w:

- [Hierarchia](./hierarchy.md) — każda klasa błędu.
- [Fabryki](./factories.md) — przestrzenie nazw `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Klasyfikacja](./classification.md) — podział błędów na potrzeby
  telemetrii i odporności systemu.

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

Trzy powody, dla których dziedziczy po natywnym `Error`:

- `instanceof Error` zapewnia zgodność z zewnętrznymi narzędziami.
- Właściwość `stack` zostaje zachowana.
- Asynchroniczne ślady stosu w nowoczesnym Node dołączają się w naturalny sposób.

Tworzony bezpośrednio, gdy żadna fabryka nie pasuje:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — uniwersalny słownik {#errorcode--the-universal-vocabulary}

`ErrorCode` to enum używany przez framework do klasyfikacji błędów. Każdy
kod mapuje się na:

- Status HTTP (400, 401, 404, 422, 429, 500, 503, …).
- `ErrorCategory` (błąd klienta vs błąd serwera vs błąd przejściowy).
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

Idiomtycznym sposobem rzucania błędów jest użycie przestrzeni nazw `Errors` —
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

Przestrzeń nazw `Errors` udostępnia metody dla każdego typowego przypadku:

| Fabryka                              | Status | Kod                   |
| ------------------------------------ | ------ | --------------------- |
| `Errors.badRequest(msg, …)`          | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`           | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`              | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`     | 404    | `NOT_FOUND`           |
| `Errors.conflict(msg, …)`            | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409   | `CONFLICT`            |
| `Errors.validation(fields, opts?)`   | 422    | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)` | 429   | `TOO_MANY_REQUESTS`   |
| `Errors.internal(msg, ...)`          | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`            | 503    | `SERVICE_UNAVAILABLE` |

Inne przestrzenie nazw:

- **`NetronErrors`** — specyficzne dla warstwy transportowej (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — gdy zależy Ci konkretnie na podklasie `HttpError`.
- **`AuthErrors`** — dla podklas `AuthError` oraz `PermissionError`
  (dla `RateLimitError` użyj `Errors.tooManyRequests` / `HttpErrors.tooManyRequests`).

Pełny przegląd interfejsu znajdziesz w [Fabryki](./factories.md).

## Kod statusu HTTP jest uniwersalny {#the-http-status-code-is-universal}

Kody statusu stanowią pomost między każdym transportem a każdym
frameworkiem. Nawet jeśli komunikujesz się przez WebSocket, Twój błąd niesie
kod statusu w stylu HTTP, dzięki czemu klient (lub dowolny middleware) może
kierować obsługą na jego podstawie.

## Po stronie klienta {#on-the-client}

Netron zachowuje kod błędu, status oraz szczegóły podczas przesyłania przez
sieć. Klient otrzymuje `TitanError` (lub pasującą podklasę) z tym samym
ładunkiem:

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

Aby rozróżniać błędy na podstawie klas, sprawdzaj bardziej szczegółowe
klasy błędów (`HttpError`, `AuthError`, `PermissionError`,
`RateLimitError`, `AggregateError`, `DomainError`) — zobacz
[Hierarchia](./hierarchy.md).

## Błędy wewnętrzne a błędy domenowe {#internal-vs-domain-errors}

Framework rozróżnia dwie kategorie:

- **Błędy domenowe** — instancje `TitanError` (lub jego podklas)
  rzucane z logiki biznesowej. Widoczne dla klienta. Klient otrzymuje
  typowany błąd z nienaruszonym kodem, statusem i szczegółami.
- **Błędy natywne / zewnętrzne** — konwertowane przez `toTitanError(error)`:
  - Błędy walidacji Zod stają się `400 BAD_REQUEST` z ustrukturyzowanym polem `issues`.
  - Błędy PostgreSQL `SQLSTATE` `22xxx` stają się `400`, a `23xxx` stają się `409`
    (z zamaskowanymi komunikatami bezpiecznymi dla klienta).
  - Błędy zawierające `.status` / `.statusCode` zachowują swój status HTTP i
    komunikat.
  - Usterki programistyczne (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), błędy systemowe (`errno` / `syscall` / `ERR_*`) oraz inne
    awarie bazy danych są maskowane jako ogólne odpowiedzi `500 INTERNAL_ERROR`,
    aby szczegóły wewnętrzne i ślady stosu nigdy nie wyciekły.
  - Zwykłe `new Error('...')` bez tych znaczników staje się `500 INTERNAL_ERROR`
    z zachowaniem swojego komunikatu (dlatego nigdy nie interpoluj sekretów ani
    wewnętrznych ścieżek w komunikatach zwykłych `Error`).

**W przypadku awarii widocznych dla klienta zawsze rzucaj `TitanError` (poprzez fabrykę).** Zwykłe `throw new Error('user not found')` dociera do wywołującego jako 500, bez żadnej struktury, na podstawie której mógłby zareagować.

## Błędy w hookach cyklu życia {#errors-in-lifecycle-hooks}

Hook cyklu życia, który rzuci błąd, przerywa odpowiednią fazę. Błąd
jest logowany wraz z nazwą wadliwego providera lub modułu i ponownie rzucany z
`Application.start()` (dla `onInit` providera lub `onStart` modułu / aplikacji) albo
logowany i izolowany (dla `onStop` modułu / aplikacji lub `onDestroy` providera).

W przypadku warunków kwalifikujących się do ponowienia w `onStart` modułu (lub `app.onStart`) użyj
funkcji pomocniczej `computeBackoff` z `@omnitron-dev/titan/utils` we własnej pętli
ponowień. Nie pozwól, aby przejściowa awaria przerwała cały rozruch.

## Funkcje pomocnicze {#helper-functions}

- `createError(options)` — tworzy `TitanError` na podstawie
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — zwraca zwykły `boolean` sprawdzający, czy
  `error` niesie `code` (nie zawęża typu `error` jako type guard w TypeScript).
- `ensureError(value)` — konwertuje dowolną rzuconą wartość do
  `TitanError`. Przydatne w adapterach przechwytujących nieznane wartości.
- `toTitanError(error)` — konwertuje natywny `Error` (lub inną
  klasę błędu) na `TitanError`.
- `assert(condition, errorOrMessage)` — rzuca `TitanError`, jeśli
  warunek jest falsy. Zawęża typ wartości.

Do ustrukturyzowanego raportowania błędów operacyjnych z redakcją poświadczeń poza odpowiedziami RPC
pakiet `@omnitron-dev/titan/diagnostics` eksportuje `describeError`,
`redactDiagnosticText` oraz `sanitizeDiagnostic` wraz z kontraktem
`DiagnosticEvent` / `DiagnosticSink`. Zobacz
[Diagnostyka operacyjna](../../omnitron/diagnostics.md#one-transport-independent-contract).
