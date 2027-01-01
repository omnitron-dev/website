---
sidebar_position: 1
id: "pl/titan/validation/overview"
slug: "/pl/docs/titan/validation/overview"
title: "Walidacja"
description: "Walidacja danych wejściowych oparta na schematach na granicy usługi."
locale: "pl"
canonicalId: "titan/validation/overview"
canonicalSha256: "7c3b1fb5a1c2706a"
---

# Walidacja {#validation}

Zadaniem usługi jest zaufanie otrzymywanym danym wejściowym. Aby było to możliwe, framework
musi znać *kształt*, jaki te dane powinny mieć. System walidacji w Titan
wykorzystuje schematy Zod na granicy usługi — deklaratywne, szybkie i bezpieczne typowo.

## Co waliduje Titan {#what-titan-validates}

Domyślnie **tylko to, o co go poprosisz**. Titan nie waliduje automatycznie
każdego parametru — zmuszałoby to każdą metodę do posiadania schematu nawet wtedy,
gdy system typów już daje Ci odpowiednią gwarancję.

Gdzie walidacja się opłaca:

| Granica                                                              | Walidować   |
| -------------------------------------------------------------------- | ----------- |
| Metoda `@Public` wywoływana przez klienta Netron                     | Tak         |
| Metoda wewnętrzna wywoływana przez inną usługę `@Service` w procesie | Opcjonalnie |
| Prywatna metoda pomocnicza wewnątrz klasy                            | Nie         |
| Parametry konstruktora                                               | Nie         |

Ogólna zasada: waliduj na *granicach zaufania*. Metoda `@Public`
jest kanoniczną granicą zaufania; wszystko, co przechodzi przez sieć, jest niezaufane,
dopóki nie zostanie sparsowane względem schematu.

## Minimalny przykład {#the-minimal-example}

Automatyczne przekierowanie Netron RPC waliduje **schematy `input` zadeklarowane za pomocą
dekoratora `@Contract(...)` na poziomie klasy** umieszczonego **nad** `@Service(...)` (lub przekazanego jako
`@Service({ name, version, contract })`):

```typescript
import { z, contract } from '@omnitron-dev/titan/validation';
import { Service, Public, Contract } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Contract(UsersContract)          // must appear ABOVE @Service (or pass via @Service({ contract }))
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is validated against CreateUserSchema before this runs.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

Gdy automatyczna walidacja danych wejściowych `@Contract` nie powiedzie się przy wywołaniu Netron RPC,
ciało metody nie zostaje uruchomione, a Netron rzuca `TitanError` z kodem
`INVALID_ARGUMENT` (`400`, ze szczegółami pól dołączonymi wyłącznie wtedy, gdy
`NODE_ENV === 'development'`, aby uniknąć ujawniania schematu).

### Dekorator `@Validate` na poziomie metody i `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

Dekoratory metod `@Validate({ input?, output?, options? })`,
`@ValidateInput(schema, options?)` oraz `@ValidateOutput(schema, options?)`
zapisują metadane walidacji na metodzie, ale **wywołanie Netron RPC nie
uruchamia `ValidationMiddleware` automatycznie w wersji `v0.4.46`**. Aby wymusić
walidację `@Validate`, `@ValidateInput`, `@ValidateOutput` albo kontraktową walidację `output` /
`stream` (która rzuca `ValidationError`, status `422`), utwórz
`new ValidationMiddleware(new ValidationEngine())` z pakietu
`@omnitron-dev/titan/validation` i wywołaj `applyToInstance(instance)` /
`wrapService(instance, contract)` (lub `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`
dla metod używających wyłącznie `@Validate`):

```typescript
import {
  ValidationEngine,
  ValidationMiddleware,
  z,
} from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserInput = z.object({ email: z.string().email() });

class UsersLocalService {
  @Validate({ input: CreateUserInput })
  async create(input: z.infer<typeof CreateUserInput>) {
    return input;
  }
}

const service = new UsersLocalService();
const validation = new ValidationMiddleware(new ValidationEngine());
const createValidated = validation.wrapMethod(
  service,
  'create',
  validation.getMethodContract(service, 'create'),
);
```

## Jak przebiega walidacja {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Contract input check"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err["TitanError 400<br/>(INVALID_ARGUMENT)"]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

Dla automatycznego przekierowania Netron RPC:

1. Transport odbiera bajty.
2. msgpack dekoduje je do listy argumentów wywołania.
3. Netron wyszukuje wpis `@Contract` na poziomie klasy dla danej metody
   (`validateMethodInput`) i parsuje pierwszy argument względem `contract.input`.
4. W przypadku sukcesu: sparsowana wartość jest przekazywana do ciała metody.
5. W przypadku błędu: Netron rzuca `TitanError` (`ErrorCode.INVALID_ARGUMENT` / `400`).
   Ciało metody nie jest uruchamiane.

Jeśli chcesz również, aby działały dekoratory `@Validate`, schematy `output` lub walidacja fragmentów `stream`,
opakuj usługę za pomocą
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(lub `wrapService(instance, contract)` / `wrapMethod(...)`) — taki wrapper
waliduje przed/po ciele metody i rzuca `ValidationError` (`422`).
`ValidationEngine` bezwarunkowo buforuje skompilowane walidatory po pierwszym użyciu.

## Co można wyrazić {#what-you-can-express}

Zod daje Ci pełny zestaw narzędzi:

- Typy prymitywne (`string`, `number`, `boolean`, `date`).
- Typy złożone (`object`, `array`, `tuple`, `union`, `intersection`).
- Ograniczenia (`min`, `max`, `regex`, `email`, własne predykaty).
- Transformacje (`trim`, `toLowerCase`, własne mapowania).
- Unie dyskryminowane (`z.discriminatedUnion`).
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

Typ TypeScript `z.infer<typeof OrderSchema>` jest typem, który
widzi ciało Twojej metody.

## Opcje wyniku walidacji {#validation-result-options}

Zachowanie jest kontrolowane przez pole `options` kontraktu
(`ValidationOptions`). Pole `mode` decyduje o tym, jak traktowane są nieznane klucze:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Inne aktywne pola `ValidationOptions` to `abortEarly`, `coerce` oraz
`errorFormat` (`'simple' | 'detailed'`). W wersji `v0.4.46` pola `cacheValidators`,
`lazyCompilation` oraz przekazywana dla pojedynczego wywołania `errorMap` istnieją w typie, ale w czasie wykonywania są operacjami pustymi (no-op) — skompilowane walidatory są buforowane bezwarunkowo, a własne mapy błędów
muszą być rejestrowane globalnie za pomocą `z.setErrorMap(...)`. Dokładne domyślne zachowanie dla nieznanych kluczy
zależy od schematu (zwykłe `z.object` usuwa nieznane klucze, chyba że zastosowano
`.strict()` / `.passthrough()`); w produkcyjnych API warto określać to jawnie.

## Czytaj dalej {#read-on}

| Strona                                | Kiedy przeczytać                                    |
| ------------------------------------- | --------------------------------------------------- |
| [Kontrakty](./contracts.md)           | Schematy wejścia i wyjścia dla metod jako kontrakty |
| [Obsługa błędów](./error-handling.md) | Co widzą klienci, gdy walidacja się nie powiedzie   |
