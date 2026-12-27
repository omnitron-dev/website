---
sidebar_position: 2
id: "pl/titan/validation/contracts"
slug: "/pl/docs/titan/validation/contracts"
title: "Kontrakty"
description: "Kontrakty metod — powiąż schematy wejścia i wyjścia w jednej deklaracji."
locale: "pl"
canonicalId: "titan/validation/contracts"
canonicalSha256: "44707a55327c4f7c"
---

# Kontrakty {#contracts}

`Contract` grupuje schematy wejścia/wyjścia dla poszczególnych metod (oraz opcjonalne metadane) dla całej usługi. `@Contract` stosuje go do **klasy** usługi, mapując każdą nazwę metody na jej `{ input, output, … }`.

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

Każdy `MethodContract` może deklarować pola `input`, `output`, `errors` (`Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`) oraz rozszerzenie `http` (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`). Co dzieje się po zastosowaniu kontraktu — `ValidationMiddleware` opakowuje każdą metodę, której kontrakt deklaruje `input` lub `output` (`src/validation/validation-middleware.ts`):

1. **Walidacja wejścia.** Pierwszy argument jest parsowany względem schematu `input` metody przed uruchomieniem jej ciała. Niepowodzenie rzuca `ValidationError` (status 422).
2. **Walidacja wyjścia.** Zwracana wartość jest parsowana względem `output` po zakończeniu działania ciała metody. Niepowodzenie rzuca ten sam błąd `ValidationError` — walidacja wyjścia przechodzi przez identyczną ścieżkę `validateAsync` co walidacja wejścia. W przypadku metody `stream` każdy wyemitowany (`yield`) element jest walidowany względem `output`.
3. **Udostępnianie metadanych.** Dekorator zapisuje kontrakt w metadanych refleksji (`validation:contract`) i scala go z metadanymi `netron:service` usługi, dzięki czemu klienci (oraz konsola Omnitron) mogą go poddawać introspekcji.

## Dlaczego kontrakty, a nie same schematy {#why-contracts-not-just-schemas}

Dekorator `@Validate(mc)` na poziomie metody waliduje jedną metodę w miejscu jej definicji. Dekorator `@Contract` na poziomie klasy dodaje:

- **Jeden obiekt kontraktu dla całej usługi.** Zdefiniuj `input`/`output` każdej metody w jednej mapie, zaimportuj ją i użyj ponownie po stronie klienta.
- **Walidację wyjścia na granicy usługi.** Wyłapuje błędy typu „zwrócono `undefined`, choć zadeklarowano `User`”, zanim wartość opuści usługę. (Działa zarówno w środowisku deweloperskim, jak i produkcyjnym — zobacz poniżej.)
- **Introspekcję formatu przesyłania danych.** Ponieważ kontrakt jest przechowywany w metadanych usługi, konsola Omnitron może go wyrenderować dla każdej zarejestrowanej usługi.
- **Wersjonowanie.** Kontrakt przenosi metadane zawierające pole `version`, niezależnie od wersji samej usługi.
- **Schematy błędów dla poszczególnych statusów.** Mapa `errors` w `MethodContract` wiąże schemat Zod z każdym statusem HTTP, jaki metoda może zwrócić.

## Wersjonowanie {#versioning}

Pole `version` kontraktu znajduje się w jego metadanych, niezależnie od wersji usługi:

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

W przypadku w pełni niestandardowego kontraktu dostępny jest również płynny interfejs `contractBuilder()`:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Schematy błędów dla poszczególnych statusów {#per-status-error-schemas}

`MethodContract` może deklarować strukturę błędu dla każdego statusu (pole `errors` to `Record<number, ZodSchema>` — status HTTP → schemat payloadu):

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

Schematy te są *typowanymi kontraktami dla emitowanych błędów*, a nie automatycznym interceptorem. Rzuć błąd zwalidowany kontraktem za pomocą `ContractError.create(contract, method, status, payload)` — wyszukuje on schemat dla danej pary metoda+status i parsuje `payload` względem niego, dzięki czemu niepoprawny payload błędu zawodzi natychmiast u źródła:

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

Statyczny typ `payload` jest wywnioskowany z kontraktu poprzez `ContractTypes.Errors`, więc nieujęty status lub payload niezgodny ze schematem skutkuje błędem kompilacji.

## Kiedy używać `@Validate`, a kiedy `@Contract` {#when-to-use-validate-vs-contract}

Oba dekoratory przyjmują **tę samą strukturę `MethodContract`** — `@Validate` przyjmuje jeden `MethodContract`, a `@Contract` ich mapę. Wybór nie dotyczy więc tego, *jakie funkcje walidacji* otrzymujesz (oba obsługują `input`, `output`, `errors`, `stream`, `options`), lecz tego, *gdzie znajduje się schemat* oraz czy potrzebujesz pojedynczego nazwanego, wersjonowanego i poddawanego introspekcji obiektu kontraktu.

| Użyj `@Validate(mc)` (metoda), gdy … | Użyj `@Contract(c)` (klasa), gdy … |
| ------------------------------------ | ---------------------------------- |
| Chcesz opisać jedną metodę bezpośrednio w miejscu jej definicji | Chcesz jednego kontraktu obejmującego wiele metod |
| Schemat ma charakter lokalny dla tej metody | Chcesz pojedynczego obiektu kontraktu wielokrotnego użytku |
| Nie potrzebujesz nazwanego ani wersjonowanego kontraktu | Kontrakt jest stabilny i warto go wersjonować |
| Powierzchnia kontraktu jest niewielka lub doraźna | Klienci i konsola powinni poddawać introspekcji całe API |

`@Validate` to dekorator pojedynczej metody; `@Contract` to dekorator klasy obejmujący całą usługę. Gdy obecne są oba, dla danej metody wygrywa `@Validate` na poziomie metody (middleware sprawdza `validation:method` przed kontraktem klasy). Wygodne aliasy `@ValidateInput(schema)` oraz `@ValidateOutput(schema)` opakowują `@Validate` dla przypadków wyłącznie wejścia / wyłącznie wyjścia.

## Walidacja wyjścia {#output-validation}

Gdy `MethodContract` deklaruje `output`, zwracana wartość jest walidowana (zarówno w trybie deweloperskim, jak i produkcyjnym). Koszt jest niewielki, ale niezerowy (~1µs na obiekt). W kontrakcie nie ma wbudowanego przełącznika zależnego od środowiska; jeśli profilowanie wykaże, że ma to znaczenie, ogranicz walidację samodzielnie (np. pomijając `output` poza środowiskiem deweloperskim lub poprzez `options`). Walidacja wyjścia wyłapuje błędy, które w przeciwnym razie zostałyby wysłane jako odpowiedzi niezgodne z formatem transmisji.

## Antywzorce {#anti-patterns}

- **Schemat definiowany inline przy każdej metodzie.** Definiuj schematy raz (w pliku `schemas.ts`) i importuj je. Schematy inline prowadzą do rozbieżności między serwerem a klientem.
- **Walidacja wyjścia każdej metody.** Zarezerwuj schematy wyjścia dla metod `@Public`. Metody wewnętrzne są typowane przez TypeScript; walidacja w czasie wykonania stanowi tam narzut bez żadnych korzyści.
