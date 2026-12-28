---
sidebar_position: 3
id: "pl/titan/validation/error-handling"
slug: "/pl/docs/titan/validation/error-handling"
title: "Obsługa błędów walidacji"
description: "Co widzą klienci, gdy walidacja zakończy się niepowodzeniem — oraz jak kształtować zwracane błędy."
locale: "pl"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "48a521823c61380a"
---

# Obsługa błędów walidacji {#validation-error-handling}

Gdy walidacja zakończy się niepowodzeniem, framework rzuca wyjątek `ValidationError`.
Klient otrzymuje przez sieć tę samą klasę wraz z tym samym ładunkiem danych.
Na tej stronie opisano zawartość błędu oraz sposoby dostosowywania struktury zwracanej klientowi.

## Domyślna struktura błędu {#default-error-shape}

Kanoniczna klasa `ValidationError` (z `@omnitron-dev/titan/errors`)
dziedziczy po `TitanError`, dzięki czemu — tak jak każdy inny błąd — zawiera pola `code`, `httpStatus` i `details`.
Problemy walidacji znajdują się w tablicy `details.errors`, a lokalizacja każdego z nich
jest zapisana jako **łańcuch `path` rozdzielany kropkami**:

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

> Lekka klasa `ValidationError` z
> `@omnitron-dev/titan/validation` (używana przez `ValidationEngine`)
> różni się tym, że jej pole `code` to łańcuch `'VALIDATION_ERROR'`,
> `statusCode` ma wartość `422`, a metoda `toJSON()` zwraca `{ code, message,
> errors }`. Obie klasy udostępniają błędy w tablicy `errors`, a nie
> `fields`.

Kod statusu `422` jest zgodny z konwencją REST oznaczającą „poprawne składniowo, ale
błędne semantycznie”. W przypadku żądań, których w ogóle nie udało się sparsować (uszkodzony
format msgpack, nieznana usługa), framework zwraca `400`.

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

Błąd jest zachowywany podczas przesyłania przez sieć — Netron serializuje
`TitanError` i odtwarza go jako instancję tej samej klasy (hierarchia jest
współdzielona poprzez `@omnitron-dev/netron-protocol`), dzięki czemu pola `code`, `httpStatus`
i `details` pozostają nienaruszone.

:::caution{title="Pułapka dwóch klas w tym samym procesie"}
Podczas przechwytywania błędów walidacji **wewnątrz procesu** (poza deserializacją sieciową Netron)
`ValidationEngine`, `@Validate` oraz `@Contract` rzucają
lekką klasę `ValidationError` z `@omnitron-dev/titan/validation` — **nie**
podklasę `TitanError` z `@omnitron-dev/titan/errors`. Sprawdzenie
`e instanceof ValidationError` względem klasy z `/errors` zwróci `false`
wewnątrz procesu; należy zaimportować właściwą klasę `ValidationError` z
`@omnitron-dev/titan/validation` albo sprawdzić warunek
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Ustrukturyzowane błędy pól {#structured-field-errors}

Każdy wpis w `validationErrors` (odzwierciedlony w `details.errors`):

| Pole       | Typ        | Znaczenie                                                      |
| ---------- | ---------- | -------------------------------------------------------------- |
| `path`     | `string`   | Ścieżka z kropkami do błędnego pola (`'address.zip'`)          |
| `message`  | `string`   | Czytelny komunikat dla użytkownika (z Zod lub nadpisany)       |
| `code`     | `string`   | Kod problemu Zod (`invalid_format`, `too_small`)               |
| `expected` | `unknown?` | Oczekiwana wartość (jeśli ma zastosowanie)                     |
| `received` | `unknown?` | Otrzymana wartość (jeśli ma zastosowanie)                      |

Pole `path` powstaje przez połączenie ścieżki problemu z Zod za pomocą `.` — dlatego zagnieżdżone
pola mają postać np. `'address.zip'`. Formularze po stronie frontendu mogą używać go bezpośrednio:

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

Lub globalnie za pomocą niestandardowej mapy błędów:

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

## Konwersja na formaty klienckie {#translating-to-client-formats}

Kanoniczna klasa `ValidationError` udostępnia metody pomocnicze dla typowych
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

(`getSimpleFormat` / `getDetailedFormat` świetnie sprawdzają się również jako
zawartość ciała odpowiedzi API.)

## Błędy walidacji a błędy domenowe {#validation-vs-domain-errors}

Dwie kategorie błędów łatwo ze sobą pomylić:

- **`ValidationError`** — dane wejściowe nie są zgodne ze schematem. Status
  422. Klient powinien poprawić dane wejściowe.
- **Konflikt / błąd domenowy** — dane wejściowe są zgodne ze schematem, ale
  operacji nie można wykonać (adres e-mail jest już zajęty, zamówienie zostało już wysłane).
  Status 409, rzucany za pomocą `Errors.conflict(...)` (obiekt `TitanError` z kodem
  `ErrorCode.CONFLICT`) lub klasy `DomainError`. Klient powinien ponowić próbę z
  innymi danymi albo wyświetlić komunikat domenowy.

Wybierz właściwy typ błędu. Rzucenie `ValidationError` dla komunikatu „adres e-mail jest już
zajęty” informuje klienta, że „Twój adres e-mail ma niepoprawny format”, co mija się z prawdą.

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
  ustrukturyzowane szczegóły; klient widzi niejasny błąd 500.
- **Ręczna walidacja w ciele metody.** Niweczy zysk wydajnościowy
  prekompilowanego walidatora i duplikuje
  schemat. Użyj `@Validate` lub `@Contract`.
- **Zwracanie błędów walidacji jako poprawnych wyników.** Odpowiedź 200
  z tablicą `errors` zmusza klienta do sprawdzania zarówno statusu HTTP,
  jak i ciała odpowiedzi. Rzuć błąd; pozwól frameworkowi zasygnalizować niepowodzenie.

→ Powrót do [Przeglądu walidacji](./overview.md).

## Odrzucone przesyłanie danych przez HTTP {#rejected-http-uploads}

Natywny transport HTTP w Node zwraca skorelowaną odpowiedź `413` jeszcze przed wywołaniem
usługi, gdy zadeklarowana długość żądania albo strumieniowane ciało przekraczają
`maxRequestSize`. Pozostałe dane wejściowe są odrzucane bez buforowania ich fragmentów.
Natychmiastowe zamknięcie gniazda po wysłaniu odmowy mogłoby przerwać wciąż trwające
przesyłanie danych, przez co klient zobaczyłby `EPIPE` lub `ECONNRESET` zamiast odpowiedzi
HTTP. Dlatego transport pozwala na zakończenie zarówno strumienia odpowiedzi, jak i żądania
przed wykonaniem żądanego zamknięcia połączenia.

Odrzucone przesyłania danych nadal podlegają ograniczeniu `requestTimeout`; jeśli podczas zwykłego wykonywania
żądań ten limit czasu został jawnie wyłączony, standardowy domyślny limit 30 sekund
nadal ogranicza czas opróżniania odrzuconego ciała żądania. Klient, który nigdy nie dokończy
przesyłania, nie może utrzymywać odrzuconego żądania przy życiu w nieskończoność. Limity przyjęć
oraz walidacja w usłudze pozostają niezależne.
