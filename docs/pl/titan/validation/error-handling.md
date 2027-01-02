---
sidebar_position: 3
id: "pl/titan/validation/error-handling"
slug: "/pl/docs/titan/validation/error-handling"
title: "Obsługa błędów walidacji"
description: "Co widzą klienci, gdy walidacja się nie powiedzie — i jak to kształtować."
locale: "pl"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "a9fb770b00921c71"
---

# Obsługa błędów walidacji {#validation-error-handling}

Błędy walidacji przyjmują jedną z dwóch struktur błędu w zależności od tego, która warstwa została uruchomiona:

- **Automatyczna walidacja danych wejściowych `@Contract` w Netron RPC (`validateMethodInput`)**
  rzuca wyjątek `TitanError` z `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'` oraz polem `details.fields` wypełnianym **tylko**
  wtedy, gdy `NODE_ENV === 'development'` (minimalne szczegóły w środowisku produkcyjnym
  zapobiegają ujawnieniu schematu).
- **`ValidationEngine` / `ValidationMiddleware` (jawnie opakowujące `@Validate`
  lub `@Contract`)** rzuca wyjątek `ValidationError` (status `422`) z ustrukturyzowanymi
  błędami dla poszczególnych pól.

Ta strona opisuje obie struktury błędów oraz sposób dostosowywania komunikatów
walidacji widocznych dla klienta.

## Domyślna struktura błędu {#default-error-shape}

### Automatyczny błąd `@Contract` w Netron RPC (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Gdy wbudowany dispatcher RPC Netrona odrzuca nieprawidłowy argument `input`
dla `@Contract`, klienci otrzymują `TitanError` (`400`) zamiast `ValidationError`
(`422`):

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Request data does not match expected format',
    // fields is a string[] of dotted field paths, included ONLY when NODE_ENV === 'development'
    fields:  ['email'],
  },
}
```

### `ValidationError` (`422`) z `@omnitron-dev/titan/errors` i `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

Kanoniczny `ValidationError` (z `@omnitron-dev/titan/errors`)
dziedziczy po `TitanError`, więc zawiera pola `code` / `httpStatus` / `details`
tak jak każdy inny błąd tego typu. Problemy walidacji znajdują się w `details.errors`,
a lokalizacja każdego problemu to **`path` w postaci ciągu rozdzielonego kropkami**:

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
> różni się: tam `code` to ciąg znaków `'VALIDATION_ERROR'`,
> `statusCode` ma wartość `422`, a jego metoda `toJSON()` zwraca `{ code, message,
> errors }`. Oba udostępniają listę problemów w tablicy `errors`, a nie
> `fields`.

Kod statusu `422` jest zgodny z konwencją REST dla żądań „poprawnych składniowo,
ale błędnych semantycznie”. Dla żądań, których w ogóle nie da się sparsować
(uszkodzony format msgpack, nieznana usługa), framework używa kodu `400`.

## Po stronie klienta {#on-the-client-side}

Sprawdzaj zarówno `ValidationError` (`422`, gdy Twoja usługa rzuca kanoniczny
`ValidationError` lub używa `ValidationMiddleware`), jak i
`ErrorCode.INVALID_ARGUMENT` (`400`, gdy automatyczna kontrola danych wejściowych
`@Contract` w Netronie odrzuci wywołanie):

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
`@omnitron-dev/titan/errors` (lub `TitanError` z automatycznej
kontroli `@Contract` w Netronie), Netron serializuje `TitanError` i odtwarza go
po stronie binarnych węzłów (oraz mapuje na status HTTP + treść JSON po HTTP),
zachowując `code`, `httpStatus` oraz `details`.

:::caution{title="Pułapka dwóch klas w tym samym procesie"}
Podczas przechwytywania błędów walidacji **w tym samym procesie** z `ValidationEngine`
lub `ValidationMiddleware` (opakowujących `@Validate` / `@Contract`), rzucony obiekt
jest lekką klasą `ValidationError` z `@omnitron-dev/titan/validation` —
**nie** podklasą `TitanError` z `@omnitron-dev/titan/errors`. Sprawdzenie
`e instanceof ValidationError` względem klasy z `/errors` zwróci `false`
w ramach tego samego procesu; zaimportuj odpowiednią klasę `ValidationError` z
`@omnitron-dev/titan/validation` lub sprawdź
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Ustrukturyzowane błędy pól {#structured-field-errors}

Każdy wpis w `validationErrors` (odzwierciedlony w `details.errors`):

| Pole       | Typ        | Znaczenie                                                      |
| ---------- | ---------- | -------------------------------------------------------------- |
| `path`     | `string`   | Ścieżka z kropkami do błędnego pola (`'address.zip'`)          |
| `message`  | `string`   | Czytelny dla człowieka komunikat (z Zod lub nadpisany)         |
| `code`     | `string`   | Kod problemu Zod (`invalid_format`, `too_small`)               |
| `expected` | `unknown?` | Czego oczekiwano (gdy ma zastosowanie)                         |
| `received` | `unknown?` | Co otrzymano (gdy ma zastosowanie)                             |

`path` powstaje przez połączenie ścieżki problemu Zod za pomocą `.` — dlatego
zagnieżdżone pola mają postać np. `'address.zip'`. Formularze frontendowe mogą
korzystać z niej bezpośrednio:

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

Komunikaty dla poszczególnych pól za pomocą Zod:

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

Kanoniczny `ValidationError` udostępnia metody pomocnicze dla popularnych
formatów oraz zapytań dotyczących poszczególnych pól:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` to również właściwe metody do
umieszczenia w treści odpowiedzi API.)

## Błędy walidacji a błędy domenowe {#validation-vs-domain-errors}

Dwie kategorie błędów, które łatwo pomylić:

- **`ValidationError`** — dane wejściowe nie są zgodne ze schematem. Status
  422. Klient powinien poprawić dane wejściowe.
- **Błąd konfliktu / domenowy** — dane wejściowe są zgodne ze schematem, ale
  nie mogą zostać zastosowane (adres e-mail jest już zajęty, zamówienie zostało już wysłane).
  Status 409, rzucany przez `Errors.conflict(...)` (`TitanError` z
  `ErrorCode.CONFLICT`) lub `DomainError`. Klient powinien ponowić próbę z
  innymi danymi lub wyświetlić komunikat domenowy.

Używaj właściwego typu błędu. Rzucenie `ValidationError` dla komunikatu „adres e-mail
jest już zajęty” informuje klienta, że „Twój adres e-mail ma nieprawidłowy format”,
co jest błędne.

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

- **Przechwytywanie `ValidationError` i ponowne rzucanie jako `Error`.** Pozbawia
  błąd ustrukturyzowanych szczegółów; klient widzi niejasny błąd 500.
- **Ręczna walidacja w ciele metody.** Niweczy
  zysk wydajnościowy prekompilowanego walidatora i duplikuje
  schemat. Używaj `@Validate` lub `@Contract`.
- **Zwracanie błędów walidacji jako wartości sukcesu.** Odpowiedź 200
  z tablicą `errors` zmusza klienta do sprawdzania zarówno statusu HTTP,
  jak i treści odpowiedzi. Rzuć błąd; pozwól frameworkowi zasygnalizować niepowodzenie.

→ Powrót do [Przeglądu walidacji](./overview.md).

## Odrzucone przesyłanie danych przez HTTP {#rejected-http-uploads}

Natywny transport Node HTTP zwraca skorelowany kod `413` jeszcze przed wywołaniem
usługi, gdy zadeklarowana długość lub strumieniowana treść żądania przekracza
`maxRequestSize`. Odrzuca on pozostałe dane wejściowe bez zachowywania ich fragmentów.
Natychmiastowe zamknięcie gniazda po wysłaniu odmowy może zresetować wciąż trwające
przesyłanie, przez co klient zobaczy `EPIPE` lub `ECONNRESET` zamiast odpowiedzi
HTTP. Dlatego transport pozwala na zakończenie operacji w obu kierunkach — odpowiedzi
i żądania — przed żądanym zamknięciem.

Odrzucone przesyłania pozostają ograniczone przez `requestTimeout`; jeśli zwykłe
wykonywanie żądań jawnie wyłączyło ten limit czasu, domyślne 30 sekund nadal
ogranicza czas opróżniania odrzuconego ciała żądania. Klient, który nigdy nie
ukończy przesyłania, nie może utrzymywać odrzuconego żądania przy życiu w nieskończoność.
Limity przyjmowania żądań i walidacja na poziomie usługi pozostają niezależne.
