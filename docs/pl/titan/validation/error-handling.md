---
sidebar_position: 3
id: "pl/titan/validation/error-handling"
slug: "/pl/docs/titan/validation/error-handling"
title: "Obsługa błędów walidacji"
description: "Co widzą klienci, gdy walidacja się nie powiedzie — i jak ten wynik kształtować."
locale: "pl"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "70f48231769aff08"
---

# Obsługa błędów walidacji {#validation-error-handling}

Niepowodzenia walidacji przybierają jeden z dwóch kształtów błędu w zależności od tego, która warstwa została uruchomiona:

- **Automatyczna walidacja danych wejściowych `@Contract` w Netron RPC (`validateMethodInput`)**
  rzuca `TitanError` z `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'` oraz `details.fields` wypełnianym **wyłącznie**
  wtedy, gdy `NODE_ENV === 'development'` (minimalne szczegóły w środowisku produkcyjnym
  zapobiegają ujawnieniu schematu).
- **`ValidationEngine` / `ValidationMiddleware` (jawnie opakowujące `@Validate`
  lub `@Contract`)** rzuca `ValidationError` (status `422`) ze strukturalnymi
  błędami dla poszczególnych pól.

Na tej stronie omówiono oba kształty błędów oraz sposoby dostosowywania komunikatów
walidacji widocznych dla klienta.

## Domyślny kształt błędu {#default-error-shape}

### Automatyczny błąd `@Contract` w Netron RPC (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Gdy wbudowany dyspozytor RPC w Netron odrzuca nieprawidłowy argument `input`
dekoratora `@Contract`, klienci otrzymują `TitanError` (`400`) zamiast `ValidationError`
(`422`):

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Invalid input',
    // fields is included ONLY when NODE_ENV === 'development'
    fields:  [{ path: 'email', message: 'Invalid email address', code: 'invalid_format' }],
  },
}
```

### `ValidationError` (`422`) z `@omnitron-dev/titan/errors` i `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

Kanoniczny `ValidationError` (z `@omnitron-dev/titan/errors`)
dziedziczy po `TitanError`, więc przenosi `code` / `httpStatus` / `details`
jak każdy inny błąd. Problemy walidacji znajdują się w `details.errors`, a
lokalizacja każdego problemu to **łańcuch znaków rozdzielony kropkami `path`**:

```typescript
{
  name:       'ValidationError',
  code:       422,                       // ErrorCode.VALIDATION_ERROR
  httpStatus: 422,
  message:    'Validation failed',
  details: {
    errors: [
      { path: 'email', message: 'Invalid email address', code: 'invalid_format' },
      { path: 'age',   message: 'Too small: expected number to be >=13', code: 'too_small' },
    ],
  },
  timestamp:  1747339200000,
}
```

> Lekki `ValidationError` z
> `@omnitron-dev/titan/validation` (używany przez `ValidationEngine`)
> różni się: tam `code` jest ciągiem znaków `'VALIDATION_ERROR'`, a
> `statusCode` wynosi `422`, natomiast jego metoda `toJSON()` zwraca `{ code, message,
> errors }`. Oba wystawiają problemy w tablicy `errors`, a nie
> `fields`.

Kod statusu `422` jest zgodny z konwencją REST dla sytuacji „poprawne składniowo, ale
błędne semantycznie”. Dla żądań, których w ogóle nie można sparsować (uszkodzony
msgpack, nieznana usługa), framework używa `400`.

## Po stronie klienta {#on-the-client-side}

Sprawdzaj zarówno `ValidationError` (`422`, gdy usługa rzuca kanoniczny
`ValidationError` lub jest opakowana przez `ValidationMiddleware`), jak i
`ErrorCode.INVALID_ARGUMENT` (`400`, gdy automatyczne sprawdzanie danych wejściowych
`@Contract` w Netron odrzuca wywołanie):

```typescript
import { ErrorCode, TitanError, ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  } else if (e instanceof TitanError && e.code === ErrorCode.INVALID_ARGUMENT) {
    console.log('Invalid RPC input:', e.message);
  }
}
```

Gdy usługa rzuca kanoniczny `ValidationError` z
`@omnitron-dev/titan/errors` (lub `TitanError` z automatycznego sprawdzania
`@Contract` w Netron), Netron serializuje `TitanError` i odtwarza go na
peerach binarnych (oraz mapuje go na status HTTP + ciało JSON w przypadku HTTP), zachowując
`code`, `httpStatus` oraz `details`.

:::caution{title="Pułapka dwóch klas w tym samym procesie"}
Podczas przechwytywania błędów walidacji **w tym samym procesie** (in-process) pochodzących z `ValidationEngine` lub
`ValidationMiddleware` (opakowujących `@Validate` / `@Contract`), rzucany obiekt
jest lekkim `ValidationError` z `@omnitron-dev/titan/validation` —
**nie** podklasą `TitanError` z `@omnitron-dev/titan/errors`. Testowanie
`e instanceof ValidationError` względem klasy z `/errors` zwraca `false`
w tym samym procesie; zaimportuj pasujący `ValidationError` z
`@omnitron-dev/titan/validation` albo sprawdź
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Strukturalne błędy pól {#structured-field-errors}

Każdy wpis w `validationErrors` (odzwierciedlony w `details.errors`):

| Pole       | Typ        | Znaczenie                                                      |
| ---------- | ---------- | -------------------------------------------------------------- |
| `path`     | `string`   | Rozdzielona kropkami ścieżka do błędnego pola (`'address.zip'`) |
| `message`  | `string`   | Komunikat czytelny dla człowieka (z Zod lub nadpisany)         |
| `code`     | `string`   | Kod problemu Zod (`invalid_format`, `too_small`)               |
| `expected` | `unknown?` | Co było oczekiwane (gdy ma zastosowanie)                       |
| `received` | `unknown?` | Co zostało odebrane (gdy ma zastosowanie)                      |

`path` jest budowane przez połączenie ścieżki problemu Zod za pomocą `.` — dzięki czemu
zagnieżdżone pola wyglądają jak `'address.zip'`. Formularze frontendowe mogą używać jej bezpośrednio:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## Dostosowywanie komunikatów {#customising-messages}

Komunikaty dla poszczególnych pól przez Zod:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Lub globalnie poprzez niestandardową mapę błędów:

```typescript
import { z } from '@omnitron-dev/titan/validation';

// zod 4: the map takes ONE argument. A second parameter makes the function
// unassignable to `$ZodErrorMap`, and there is no `ctx.defaultError` — return
// `undefined` to fall through to zod's own message.
z.setErrorMap((issue) => {
  if (issue.code === 'invalid_format' && issue.format === 'email') {
    return { message: 'Bad email.' };
  }
  return undefined;
});
```

## Konwersja do formatów klienckich {#translating-to-client-formats}

Kanoniczny `ValidationError` posiada metody pomocnicze dla popularnych
formatów i zapytań o poszczególne pola:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` to również właściwe wartości do
umieszczenia w ciele odpowiedzi API.)

## Błędy walidacji a błędy domenowe {#validation-vs-domain-errors}

Dwie kategorie błędów, które łatwo pomylić:

- **`ValidationError`** — dane wejściowe nie pasują do schematu. Status
  422. Klient powinien poprawić dane wejściowe.
- **Konflikt / błąd domenowy** — dane wejściowe pasują do schematu, ale
  nie mogą zostać zastosowane (adres e-mail jest już zajęty, zamówienie zostało już wysłane).
  Status 409, rzucany przez `Errors.conflict(...)` (`TitanError` z
  `ErrorCode.CONFLICT`) lub `DomainError`. Klient powinien ponowić próbę z
  innymi danymi wejściowymi albo wyświetlić komunikat domenowy.

Używaj właściwej kategorii. Rzucenie `ValidationError` dla sytuacji „e-mail jest już
zajęty” mówi klientowi „Twój e-mail ma niepoprawny format”, co jest błędne.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Antywzorce {#anti-patterns}

- **Przechwytywanie `ValidationError` i ponowne rzucanie jako `Error`.** Usuwa
  szczegóły strukturalne; klient widzi niejasny błąd 500.
- **Ręczna walidacja w ciele metody.** Niweczy zysk wydajnościowy
  wstępnie skompilowanego walidatora i duplikuje schemat. Używaj `@Validate` lub `@Contract`.
- **Zwracanie błędów walidacji jako wartości sukcesu.** Odpowiedź 200
  z tablicą `errors` zmusza klienta do sprawdzania zarówno statusu HTTP,
  jak i ciała odpowiedzi. Rzuć błąd; pozwól frameworkowi zasygnalizować niepowodzenie.

→ Powrót do [Przeglądu walidacji](./overview.md).

## Odrzucone przesyłanie danych HTTP {#rejected-http-uploads}

Natywny transport HTTP w Node zwraca skorelowaną odpowiedź `413` przed wywołaniem
usługi, gdy zadeklarowana długość lub strumieniowane ciało żądania przekracza
`maxRequestSize`. Odrzuca on pozostałe dane wejściowe bez przechowywania ich fragmentów.
Natychmiastowe zamknięcie gniazda po wysłaniu odmowy może zresetować przesyłanie
nadal będące w toku, powodując, że klient zobaczy `EPIPE` lub `ECONNRESET` zamiast
wyniku HTTP. Transport pozwala więc kierunkom odpowiedzi i żądania
zakończyć się przed żądanym zamknięciem.

Odrzucone przesyłania pozostają ograniczone przez `requestTimeout`; jeśli zwykłe wykonywanie
żądań jawnie wyłączyło ten limit czasu, standardowy 30-sekundowy limit domyślny
wciąż ogranicza czas odrzucania odmówionego ciała żądania. Klient, który nigdy nie kończy
przesyłania, nie może utrzymywać takiego odrzuconego żądania przy życiu w nieskończoność. Limity przyjmowania
żądań i walidacja w usłudze pozostają niezależne.
