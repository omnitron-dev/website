---
sidebar_position: 3
id: "pl/titan/validation/error-handling"
slug: "/pl/docs/titan/validation/error-handling"
title: "Obsługa błędów walidacji"
description: "Co widzą klienci po nieudanej walidacji — i jak kształtować zwracany błąd."
locale: "pl"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "5739b2e9c6766fe3"
---

# Obsługa błędów walidacji {#validation-error-handling}

Gdy walidacja zakończy się niepowodzeniem, framework rzuca wyjątek `ValidationError`. Klient otrzymuje przez sieć tę samą klasę z tym samym ładunkiem. Na tej stronie opisano zawartość tego błędu oraz sposoby dostosowywania postaci zwracanej klientowi.

## Domyślna postać błędu {#default-error-shape}

Kanoniczny błąd `ValidationError` (z pakietu `@omnitron-dev/titan/errors`) dziedziczy po `TitanError`, więc podobnie jak inne błędy zawiera pola `code`, `httpStatus` i `details`. Poszczególne problemy walidacji znajdują się w `details.errors`, a lokalizację każdego z nich określa **`path` w postaci ciągu rozdzielonego kropkami**:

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

> Lekki błąd `ValidationError` z `@omnitron-dev/titan/validation` (używany przez `ValidationEngine`) różni się pod tym względem: w jego przypadku `code` ma wartość ciągu znaków `'VALIDATION_ERROR'`, `statusCode` wynosi `422`, a metoda `toJSON()` zwraca `{ code, message, errors }`. Oba warianty udostępniają problemy w tablicy `errors`, a nie `fields`.

Kod statusu `422` jest zgodny z konwencją REST oznaczającą żądanie „poprawne składniowo, ale błędne semantycznie”. W przypadku żądań, których w ogóle nie da się sparsować (uszkodzony format msgpack, nieznana usługa), framework zwraca kod `400`.

## Po stronie klienta {#on-the-client-side}

```typescript
import { ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  }
}
```

Błąd jest zachowywany podczas przesyłania przez sieć — Netron serializuje `TitanError` i odtwarza go po stronie klienta jako tę samą klasę (hierarchia klas jest współdzielona poprzez `@omnitron-dev/netron-protocol`), dzięki czemu pola `code`, `httpStatus` oraz `details` docierają w nienaruszonej postaci.

## Ustrukturyzowane błędy pól {#structured-field-errors}

Każdy wpis w `validationErrors` (odzwierciedlony w `details.errors`):

| Pole       | Typ        | Znaczenie                                                |
| ---------- | ---------- | -------------------------------------------------------- |
| `path`     | `string`   | Ścieżka z kropkami do błędnego pola (`'address.zip'`)    |
| `message`  | `string`   | Czytelny komunikat (z Zod lub nadpisany)                 |
| `code`     | `string`   | Kod problemu Zod (`invalid_format`, `too_small`)         |
| `expected` | `unknown?` | Oczekiwana wartość (gdy ma zastosowanie)                 |
| `received` | `unknown?` | Otrzymana wartość (gdy ma zastosowanie)                  |

Pole `path` powstaje przez połączenie elementów ścieżki błędu Zod znakiem `.` — zagnieżdżone pola mają więc postać np. `'address.zip'`. Formularze frontendowe mogą korzystać z niej bezpośrednio:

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

Komunikaty dla poszczególnych pól z użyciem Zod:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Lub globalnie poprzez własną mapę błędów:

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

Kanoniczny błąd `ValidationError` udostępnia metody pomocnicze dla popularnych formatów oraz zapytań dotyczących konkretnych pól:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` i `getDetailedFormat` dobrze sprawdzają się także jako zawartość ciała odpowiedzi API.)

## Błędy walidacji a błędy domenowe {#validation-vs-domain-errors}

Łatwo pomylić ze sobą dwie kategorie błędów:

- **`ValidationError`** — dane wejściowe nie pasują do schematu. Status 422. Klient powinien poprawić dane wejściowe.
- **Błąd konfliktu / domenowy** — dane wejściowe pasują do schematu, ale nie można ich zastosować (adres e-mail jest już zajęty, zamówienie zostało już wysłane). Status 409, rzucany za pomocą `Errors.conflict(...)` (błąd `TitanError` z kodem `ErrorCode.CONFLICT`) lub klasy `DomainError`. Klient powinien ponowić próbę z innymi danymi lub wyświetlić komunikat domenowy.

Wybieraj właściwy rodzaj błędu. Rzucenie `ValidationError` w sytuacji, gdy „adres e-mail jest już zajęty”, informuje klienta, że „Twój adres e-mail ma nieprawidłowy format”, co jest błędne.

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

- **Przechwytywanie `ValidationError` i ponowne rzucanie jako `Error`.** Powoduje utratę ustrukturyzowanych szczegółów; klient otrzymuje niejasny błąd 500.
- **Ręczna walidacja w ciele metody.** Niweczy zysk wydajnościowy prekompilowanego walidatora i duplikuje schemat. Używaj `@Validate` lub `@Contract`.
- **Zwracanie błędów walidacji jako wartości sukcesu.** Odpowiedź 200 z tablicą `errors` zmusza klienta do sprawdzania zarówno statusu HTTP, jak i ciała odpowiedzi. Rzuć błąd; pozwól frameworkowi zasygnalizować niepowodzenie.

→ Powrót do [Przeglądu walidacji](./overview.md).

## Odrzucone przesyłanie danych HTTP {#rejected-http-uploads}

Natywny transport HTTP dla Node zwraca skorelowany kod `413` jeszcze przed wywołaniem usługi, gdy zadeklarowana długość lub strumieniowane ciało żądania przekracza `maxRequestSize`. Odrzuca przy tym pozostałe dane wejściowe bez przechowywania ich fragmentów. Natychmiastowe zamknięcie gniazda po wysłaniu odmowy może przerwać wciąż trwające przesyłanie danych, przez co klient zobaczy błąd `EPIPE` lub `ECONNRESET` zamiast odpowiedzi HTTP. Dlatego transport pozwala na zakończenie zarówno kierunku odpowiedzi, jak i żądania przed żądanym zamknięciem połączenia.

Odrzucone przesyłania danych nadal podlegają limitowi czasu `requestTimeout`; jeśli przy zwykłym wykonywaniu żądań ten limit został jawnie wyłączony, standardowy domyślny limit 30 sekund wciąż ogranicza czas usuwania odrzuconego ciała żądania. Klient, który nigdy nie dokończy wysyłania, nie może utrzymywać odrzuconego żądania przy życiu w nieskończoność. Limity przyjmowania żądań i walidacja po stronie usługi pozostają od siebie niezależne.
