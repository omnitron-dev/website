---
sidebar_position: 1
id: "pl/titan/validation/overview"
slug: "/pl/docs/titan/validation/overview"
title: "Walidacja"
description: "Walidacja danych wejściowych oparta na schematach na granicy serwisu."
locale: "pl"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# Walidacja {#validation}

Zadaniem serwisu jest praca na zaufanych danych wejściowych. Aby było to możliwe, framework musi znać *kształt*, jaki te dane powinny mieć. System walidacji Titan wykorzystuje schematy Zod na granicy serwisu — w sposób deklaratywny, szybki i bezpieczny pod względem typów.

## Co waliduje Titan {#what-titan-validates}

Domyślnie **tylko to, o co go poprosisz**. Titan nie waliduje automatycznie każdego parametru — wymuszałoby to definiowanie schematu dla każdej metody, nawet wtedy, gdy system typów daje już odpowiednią gwarancję.

Gdzie walidacja ma sens:

| Granica                                                               | Walidować   |
| --------------------------------------------------------------------- | ----------- |
| Metoda `@Public` wywoływana z klienta Netron                          | Tak         |
| Metoda wewnętrzna wywoływana z innego `@Service` w tym samym procesie | Opcjonalnie |
| Prywatna metoda pomocnicza wewnątrz klasy                             | Nie         |
| Parametry konstruktora                                                | Nie         |

Ogólna zasada brzmi: waliduj na *granicach zaufania*. Metoda `@Public` jest kanoniczną granicą zaufania; wszystko, co przychodzi przez sieć, jest niezaufane, dopóki nie zostanie sparsowane zgodnie ze schematem.

## Minimalny przykład {#the-minimal-example}

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

@Service('users@1.0.0')
class UsersService {
  // @Validate is a METHOD decorator taking a MethodContract
  // ({ input, output?, options? }) — not a parameter decorator.
  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is parsed and trusted here.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

`@Validate` waliduje **pierwszy argument** metody względem `input`. Dla typowych przypadków dostępne są skrócone dekoratory `@ValidateInput(schema, options?)` oraz `@ValidateOutput(schema, options?)`.

Ciało metody `create` wykona się tylko wtedy, gdy dane wejściowe przejdą walidację. W przeciwnym razie wywołujący otrzyma typowany błąd `ValidationError` z komunikatami błędów ze schematu przypisanymi do poszczególnych pól.

## Jak przebiega walidacja {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Validate / @Contract"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err[ValidationError 422]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

Walidacja odbywa się **przed** wykonaniem ciała metody, jako część obsługi wywołania Netron:

1. Warstwa transportowa odbiera bajty.
2. msgpack dekoduje je do obiektu argumentów wywołania.
3. `@Validate({ input })` (lub `@Contract` na poziomie klasy) uruchamia schemat na pierwszym argumencie metody.
4. W przypadku powodzenia: sparsowana (i ewentualnie przetransformowana) wartość zastępuje surowe dane wejściowe. Ciało metody wykonuje się na zaufanej wartości.
5. W przypadku błędu: do klienta odsyłany jest wyjątek `ValidationError`. Ciało metody nie jest uruchamiane.

Schemat jest **wstępnie kompilowany** w momencie aplikacji dekoratora, a nie przy każdym wywołaniu. Narzut walidacji na jedno wywołanie wynosi mikrosekundy dla typowych schematów.

## Co możesz wyrazić {#what-you-can-express}

Zod daje Ci pełny zestaw narzędzi:

- Typy proste (`string`, `number`, `boolean`, `date`).
- Typy złożone (`object`, `array`, `tuple`, `union`, `intersection`).
- Ograniczenia i reguły doprecyzowujące (`min`, `max`, `regex`, `email`, własne predykaty).
- Transformacje (`trim`, `toLowerCase`, własne mapowania).
- Unie z dyskryminatorem (`z.discriminatedUnion`).
- Schematy rekurencyjne (`z.lazy`).
- Typy markowane (`.brand<'UserId'>`).

```typescript
const OrderSchema = z.object({
  id:        z.string().uuid(),
  items:     z.array(z.object({
    productId: z.string(),
    quantity:  z.number().int().positive(),
  })).min(1),
  payment:   z.discriminatedUnion('method', [
    z.object({ method: z.literal('card'),    last4: z.string().length(4) }),
    z.object({ method: z.literal('bank'),    iban:  z.string() }),
  ]),
  metadata:  z.record(z.string(), z.unknown()).optional(),
});
```

Typ TypeScript `z.infer<typeof OrderSchema>` jest dokładnie tym typem, który widzi ciało Twojej metody.

## Opcje wyniku walidacji {#validation-result-options}

Zachowaniem steruje pole `options` kontraktu (`ValidationOptions`). Pole `mode` decyduje o tym, jak traktowane są nieznane klucze:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Pozostałe opcje `ValidationOptions` obejmują `abortEarly`, `coerce`, `errorFormat` (`'simple' | 'detailed'`), `errorMap` oraz `cacheValidators`. Dokładne zachowanie domyślne zależy od schematu (zwykły `z.object` usuwa nieznane klucze, o ile nie użyto `.strict()`/`.passthrough()`); w produkcyjnych API warto określać je jawnie.

## Czytaj dalej {#read-on}

| Strona                                            | Kiedy przeczytać                                           |
| ------------------------------------------------- | ---------------------------------------------------------- |
| [Kontrakty](./contracts.md)                       | Schematy wejścia i wyjścia dla metod jako kontrakty        |
| [Obsługa błędów](./error-handling.md)             | Co widzą klienci, gdy walidacja zakończy się niepowodzeniem |
