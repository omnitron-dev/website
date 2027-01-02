---
sidebar_position: 1
id: "pl/titan/errors/overview"
slug: "/pl/docs/titan/errors/overview"
title: "Błędy"
description: "Typowany system błędów oparty na klasie TitanError, kodach statusu HTTP oraz fabrykach sterowanych przez ErrorCode."
locale: "pl"
canonicalId: "titan/errors/overview"
canonicalSha256: "879aeec551b16d33"
---

# Błędy {#errors}

Błędy w Titan to **wartości** — instancje `TitanError` (lub jednej z jego węższych podklas) niosące kod, status w stylu HTTP, komunikat oraz ustrukturyzowany obiekt `details`. Serializują się przez Netron, zachowując swoją tożsamość.

Ta strona stanowi punkt wejścia. Szczegóły znajdziesz w:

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

Trzy powody, dla których dziedziczy po natywnym `Error`:

- `instanceof Error` zapewnia zgodność z narzędziami zewnętrznymi.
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

`ErrorCode` to enum używany przez framework do klasyfikowania błędów. Każdy
kod mapuje się na:

- Status HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Kategorię `ErrorCategory` (błąd klienta vs błąd serwera vs błąd przejściowy).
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

Idiomatycznym sposobem rzucania błędów jest korzystanie z przestrzeni nazw
`Errors` — krótkich metod fabrykujących, które zwracają poprawnie
otypowany `TitanError`:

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

- **`NetronErrors`** — specyficzne dla warstwy transportowej (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — gdy potrzebujesz konkretnie podklasy `HttpError`.
- **`AuthErrors`** — dla podklas `AuthError` oraz `PermissionError`
  (dla `RateLimitError` użyj `Errors.tooManyRequests` /
  `HttpErrors.tooManyRequests`).

Pełną listę metod znajdziesz w sekcji [Fabryki](./factories.md).

## Kod statusu HTTP jest uniwersalny {#the-http-status-code-is-universal}

Kody statusu stanowią pomost między każdym transportem a każdym
frameworkiem. Nawet jeśli komunikacja odbywa się przez WebSocket, Twój błąd
niesie kod statusu w stylu HTTP, dzięki czemu klient (lub dowolny middleware)
może na jego podstawie kierować ruchem i obsługą.

## Po stronie klienta {#on-the-client}

Netron zachowuje właściwości `code`, `httpStatus`, `message` oraz `details`
błędu podczas przesyłania przez sieć. Zdalni klienci otrzymują obiekt
`TitanError` z zachowanym tym ładunkiem (w przypadku transportów binarnych
oraz `@omnitron-dev/netron-browser` błędy zdeserializowane z sieci docierają
jako `TitanError`; jedynie `parseHttpError` w Node HTTP dodatkowo odtwarza
`AuthError` dla `401` oraz `RateLimitError` dla `429` — klasy
`PermissionError`, `DomainError` i `AggregateError` nigdy nie są odtwarzane
jako podklasy po stronie zdalnych klientów):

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

Po stronie zdalnych klientów zawsze rozróżniaj błędy za pomocą
`e instanceof TitanError` w połączeniu z `e.code` (lub `getDomainCode(e)`
dla kodów domenowych). Węższe sprawdzenia `instanceof` dla podklas
(`AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`,
`DomainError`) zarezerwuj dla bloków `catch` wewnątrz tego samego procesu
(lub dla kodów `401` / `429` w Node HTTP) — zobacz [Hierarchia](./hierarchy.md).

## Błędy wewnętrzne a błędy domenowe {#internal-vs-domain-errors}

Framework rozróżnia dwie kategorie błędów:

- **Błędy domenowe** — instancje `TitanError` (lub jego podklas)
  rzucane z logiki biznesowej. Są widoczne dla klienta. Klient
  otrzymuje typowany błąd z nienaruszonym kodem, statusem i szczegółami.
- **Błędy natywne / z bibliotek zewnętrznych** — konwertowane przez `toTitanError(error)`:
  - Błędy walidacji Zod stają się `400 BAD_REQUEST` z ustrukturyzowanym polem `issues`.
  - PostgreSQL `SQLSTATE` `22xxx` staje się `400`, a `23xxx` staje się `409`
    (z zamaskowanymi komunikatami bezpiecznymi dla klienta).
  - Błędy zawierające `.status` / `.statusCode` zachowują swój status HTTP oraz
    komunikat.
  - Błędy programistyczne (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), błędy systemowe (`errno` / `syscall` / `ERR_*`) oraz inne
    usterki bazy danych są maskowane jako ogólne odpowiedzi `500 INTERNAL_ERROR`,
    dzięki czemu szczegóły wewnętrzne i ślady stosu nigdy nie wyciekają.
  - Zwykłe `new Error('...')` bez tych znaczników staje się `500 INTERNAL_ERROR`,
    zachowując swój komunikat (dlatego nigdy nie interpoluj sekretów ani
    ścieżek wewnętrznych w komunikatach zwykłych `Error`).

**W przypadku błędów widocznych dla klienta zawsze rzucaj `TitanError` (przez fabrykę).**
Zwykłe `throw new Error('user not found')` staje się dla wywołującego błędem
500, bez żadnej struktury, na podstawie której mógłby zareagować.

## Błędy w hookach cyklu życia {#errors-in-lifecycle-hooks}

Obsługa błędów zależy od fazy cyklu życia:

- **Gorliwy provider `onInit()` / `@PostConstruct`** — odrzuca
  `Application.create()` podczas `eagerlyInitialize()` (wszelkie pozostałe
  hooki zbierane przez `container.initialize()` na końcu `start()` logują
  błędy bez przerywania uruchamiania).
- **`onStart` modułu lub aplikacji** — loguje moduł/hook, który zawiódł,
  wycofuje uruchomione moduły w odwrotnej kolejności, zwalnia kontener
  i ponownie rzuca błąd z `Application.start()`.
- **`onStop` aplikacji** — ponownie rzuca błąd, chyba że przekazano
  `app.stop({ force: true })`.
- **`onStop` modułu oraz `onDestroy` providera** — są logowane i izolowane
  podczas kontrolowanego zamykania, tak aby pozostałe hooki czyszczące nadal
  mogły się wykonać (`app.stop({ graceful: false })` bez `force: true`
  ponownie rzuca błędy z `onStop` modułu).

W przypadku błędów przejściowych kwalifikujących się do ponowienia w `onStart`
modułu (lub `app.onStart`), użyj funkcji pomocniczej `computeBackoff` z
`@omnitron-dev/titan/utils` we własnej pętli ponowień. Nie pozwól, aby
przejściowa usterka przerwała cały rozruch.

## Funkcje pomocnicze {#helper-functions}

- `createError(options)` — tworzy `TitanError` na podstawie
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — zwraca zwykły `boolean` sprawdzający, czy
  `error` zawiera `code` (nie zawęża typu `error` jako TypeScript type guard).
- `ensureError(value)` — konwertuje dowolną rzuconą wartość do
  `TitanError`. Przydatne w adapterach przechwytujących nieznane wartości.
- `toTitanError(error)` — konwertuje natywny `Error` (lub inną
  klasę błędu) na `TitanError`.
- `assert(condition, errorOrMessage)` — rzuca `TitanError`, jeśli
  warunek jest fałszywy (falsy). Zawęża typ wartości.

Do ustrukturyzowanego raportowania błędów operacyjnych z usuniętymi danymi
uwierzytelniającymi poza odpowiedziami RPC, moduł `@omnitron-dev/titan/diagnostics`
eksportuje `describeError`, `redactDiagnosticText` oraz `sanitizeDiagnostic`
wraz z kontraktem `DiagnosticEvent` / `DiagnosticSink`. Zobacz
[Diagnostyka operacyjna](../../omnitron/diagnostics.md#one-transport-independent-contract).
