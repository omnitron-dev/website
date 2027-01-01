---
sidebar_position: 2
id: "pl/titan/validation/contracts"
slug: "/pl/docs/titan/validation/contracts"
title: "Kontrakty"
description: "Kontrakty metod — powiąż schematy wejścia i wyjścia w jednej deklaracji."
locale: "pl"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# Kontrakty {#contracts}

`Contract` grupuje schematy wejścia/wyjścia dla poszczególnych metod (wraz z opcjonalnymi metadanymi) dla całej usługi. Dekorator `@Contract` aplikuje go do **klasy** usługi, mapując nazwę każdej metody na jej obiekt `{ input, output, … }`.

## Podstawowa struktura {#basic-shape}

```typescript
import { contract } from '@omnitron-dev/titan/validation';
import { Contract } from '@omnitron-dev/titan/decorators';

// A contract is a map of method-name → MethodContract, plus metadata.
const UsersContract = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid() }),
      output: z.union([UserSchema, z.null()]),
    },
  },
  { name: 'users', version: '1.0.0', description: 'User service' },
);

@Service('users@1.0.0')
@Contract(UsersContract)          // class-level, not per-method
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

Każdy obiekt `MethodContract` może deklarować pola `input`, `output`, `errors` (`Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`) oraz rozszerzenie `http` (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`).
Co się dzieje po zastosowaniu kontraktu — `ValidationMiddleware` opakowuje każdą metodę, której kontrakt deklaruje `input` lub `output` (`src/validation/validation-middleware.ts`):

1. **Walidacja wejścia.** Pierwszy argument jest parsowany względem schematu `input` metody przed uruchomieniem jej ciała. Błędy rzucają `ValidationError` (status 422).
2. **Walidacja wyjścia.** Zwracana wartość jest parsowana względem schematu `output` po wykonaniu ciała metody. Błędy rzucają ten sam wyjątek `ValidationError` — walidacja wyjścia przechodzi przez dokładnie tę samą ścieżkę `validateAsync` co wejście. W przypadku metody `stream` każdy zwracany element jest walidowany względem `output`.
3. **Udostępnianie metadanych.** Dekorator zapisuje kontrakt w metadanych refleksji (`validation:contract`) i łączy go z metadanymi usługi `netron:service`, dzięki czemu klienci (oraz konsola Omnitron) mogą przeprowadzać jego introspekcję.

## Dlaczego kontrakty, a nie same schematy {#why-contracts-not-just-schemas}

Dekorator `@Validate(mc)` na poziomie metody waliduje jedną metodę w miejscu jej definicji. Dekorator `@Contract` na poziomie klasy dodaje:

- **Jeden obiekt kontraktu dla całej usługi.** Zdefiniuj `input`/`output` każdej metody w jednej mapie, zaimportuj go i użyj ponownie po stronie klienta.
- **Walidacja wyjścia na granicy usługi.** Wyłapuje błędy typu „zwrócono `undefined`, mimo że obiecano obiekt `User`”, zanim wartość opuści usługę. (Działa zarówno w środowisku deweloperskim, jak i produkcyjnym — patrz niżej.)
- **Introspekcja formatu przesyłu danych (wire-format).** Ponieważ kontrakt jest przechowywany w metadanych usługi, konsola Omnitron może go wyświetlić dla dowolnej zarejestrowanej usługi.
- **Wersjonowanie.** Kontrakt przenosi metadane zawierające pole `version`, niezależnie od wersji usługi.
- **Schematy błędów dla poszczególnych kodów statusu.** Mapa `errors` w `MethodContract` wiąże schemat Zod z każdym statusem HTTP, który metoda może zwrócić.

## Wersjonowanie {#versioning}

Pole `version` kontraktu znajduje się w jego metadanych i jest niezależne od wersji usługi:

```typescript
const UsersContractV2 = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid(), include: z.array(z.string()).optional() }),
      output: UserSchemaV2,
    },
  },
  { name: 'users', version: '2.0.0' },   // contract metadata
);
```

## Zgodność wdrażania odpowiedzi (`checkResponseCompatibility`) {#response-rollout-compatibility}

Przed wdrożeniem lub wycofaniem zmiany schematu odpowiedzi w niezależnie wdrażanych czytnikach i dostawcach sprawdź kolejność wdrażania za pomocą `checkResponseCompatibility({ current, next })` z `@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`, `ResponseCompatibility`):

```typescript
import { z, checkResponseCompatibility } from '@omnitron-dev/titan/validation';

const CurrentUser = z.object({ id: z.string(), name: z.string() });
const NextUser = z.object({ id: z.string(), name: z.string(), tier: z.string().optional() });

export async function verifyUserRollout() {
  const result = await checkResponseCompatibility({
    current: {
      accepts: (value) => CurrentUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada' }],
    },
    next: {
      accepts: (value) => NextUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada', tier: 'pro' }],
    },
  });
  // result.rollout / result.rollback: 'either' | 'readers-first' | 'providers-first' | 'blocked'
  // result.currentReaderRejectsNext / result.nextReaderRejectsCurrent
  return result;
}
```

Każda próbka jest klonowana przez `structuredClone` przed walidacją, aby schematy nie mogły mutować danych testowych; schemat, który odrzuca próbki własnej wersji, natychmiast rzuca błąd. Użyj `result.rollout` i `result.rollback` w bramkach wydaniowych, aby potwierdzić, czy najpierw muszą zostać wdrożone czytniki, czy dostawcy, albo czy zmiana jest `blocked` i wymaga wieloetapowej ekspansji.

## Predefiniowane szablony kontraktów {#predefined-contract-templates}

Przestrzeń nazw `Contracts` dostarcza gotowe struktury:

```typescript
import { Contracts } from '@omnitron-dev/titan/validation';

// create/read/update/delete/list; second arg overrides the id schema
// (default z.string().uuid()). Ships 409 on create, 404 on update/delete,
// and a paginated { items, total, offset, limit } list output.
const UserContract = Contracts.crud(UserSchema);
const KeyedContract = Contracts.crud(UserSchema, z.number());

// subscribe (stream: true) + unsubscribe; second arg is the filter schema
const FeedContract = Contracts.streaming(PostSchema);

// single execute(input) -> output method
const CalcContract = Contracts.rpc(InputSchema, OutputSchema);
```

Dla w pełni niestandardowego kontraktu dostępny jest również płynny builder `contractBuilder()`: `contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Schematy błędów dla poszczególnych kodów statusu {#per-status-error-schemas}

`MethodContract` może deklarować strukturę danych błędu dla każdego statusu (pole `errors` ma typ `Record<number, ZodSchema>` — status HTTP → schemat danych błędu):

```typescript
const UsersContract = contract({
  create: {
    input:  CreateUserSchema,
    output: UserSchema,
    errors: {
      409: z.object({ code: z.literal('ALREADY_EXISTS'), message: z.string() }),
    },
  },
});
```

Schematy te są *typowanymi kontraktami dla emitowanych błędów*, a nie automatycznym interceptorem. Rzuć błąd zwalidowany kontraktem za pomocą `ContractError.create(contract, method, status, payload)` — wyszukuje on schemat dla tej metody i statusu oraz parsuje względem niego `payload`, dzięki czemu nieprawidłowo sformułowane dane błędu zawodzą natychmiast u źródła:

```typescript
import { ContractError } from '@omnitron-dev/titan/errors';

async create(input: CreateUser) {
  if (await this.repo.exists(input.email)) {
    // payload is type-checked against the 409 schema above
    throw ContractError.create(UsersContract, 'create', 409, {
      code: 'ALREADY_EXISTS',
      message: 'A user with that email already exists',
    });
  }
  return this.repo.create(input);
}
```

Typ statyczny `payload` jest wnioskowany z kontraktu za pomocą `ContractTypes.Errors`, więc nieujęty status lub `payload` niezgodny ze schematem powodują błąd na etapie kompilacji.

## Kiedy używać `@Validate` a kiedy `@Contract` {#when-to-use-validate-vs-contract}

Oba dekoratory przyjmują **tę samą strukturę `MethodContract`** — `@Validate` przyjmuje jeden obiekt `MethodContract`, a `@Contract` przyjmuje ich mapę. Wybór nie dotyczy więc tego, *jakie funkcje walidacji* otrzymujesz (oba obsługują `input`, `output`, `errors`, `stream`, `options`), lecz *gdzie znajduje się schemat* oraz czy potrzebujesz pojedynczego nazwanego, wersjonowanego obiektu kontraktu z obsługą introspekcji.

| Użyj `@Validate(mc)` (metoda), gdy … | Użyj `@Contract(c)` (klasa), gdy … |
| --- | --- |
| Chcesz oznaczyć jedną metodę bezpośrednio w miejscu definicji | Chcesz jednego kontraktu obejmującego wiele metod |
| Schemat jest lokalny dla tej metody | Chcesz jednego obiektu kontraktu wielokrotnego użytku |
| Nie potrzebujesz nazwanego/wersjonowanego kontraktu | Kontrakt jest stabilny i warto go wersjonować |
| Powierzchnia kontraktu jest niewielka / doraźna | Klienci/konsola powinni przeprowadzać introspekcję całego API |

`@Validate` to dekorator dla pojedynczej metody; `@Contract` to dekorator klasy obejmujący całą usługę. Gdy obecne są oba, dla danej metody wygrywa `@Validate` na poziomie metody (middleware sprawdza `validation:method` przed kontraktem klasy). Wygodne aliasy `@ValidateInput(schema)` i `@ValidateOutput(schema)` opakowują `@Validate` w przypadkach dotyczących wyłącznie wejścia lub wyłącznie wyjścia.

## Walidacja wyjścia {#output-validation}

Gdy `MethodContract` deklaruje `output`, zwracana wartość jest walidowana (zarówno w środowisku deweloperskim, jak i produkcyjnym). Koszt jest niewielki, lecz niezerowy (~1 µs na obiekt). Kontrakt nie ma wbudowanego pola przełączającego walidację dla konkretnego środowiska; jeśli profilowanie wykaże, że ma to znaczenie, ogranicz ją samodzielnie (np. pomijając `output` poza środowiskiem deweloperskim lub poprzez `options`). Walidacja wyjścia wyłapuje błędy, które w przeciwnym razie trafiłyby na produkcję jako odpowiedzi niezgodne z formatem przesyłu.

## Antywzorce {#anti-patterns}

- **Schematy definiowane inline przy każdej metodzie.** Definiuj schematy raz (w pliku `schemas.ts`) i importuj je. Schematy inline prowadzą do rozbieżności między serwerem a klientem.
- **Walidacja wyjścia każdej metody.** Zarezerwuj schematy wyjścia dla metod `@Public`. Metody wewnętrzne są typowane przez TypeScript; walidacja w czasie wykonania stanowi tam narzut bez żadnych korzyści.
