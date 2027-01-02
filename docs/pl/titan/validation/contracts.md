---
sidebar_position: 2
id: "pl/titan/validation/contracts"
slug: "/pl/docs/titan/validation/contracts"
title: "Kontrakty"
description: "Kontrakty metod — powiązanie schematów wejścia i wyjścia w ramach jednej deklaracji."
locale: "pl"
canonicalId: "titan/validation/contracts"
canonicalSha256: "1ea7a90c4225e2ad"
---

# Kontrakty {#contracts}

`Contract` grupuje schematy wejścia/wyjścia dla poszczególnych metod (oraz opcjonalne
metadane) dla całej usługi. Dekorator `@Contract` stosuje go do **klasy**
usługi, mapując nazwę każdej metody na jej definicję `{ input, output, … }`.

## Podstawowa postać {#basic-shape}

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';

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

@Contract(UsersContract)          // place ABOVE @Service, or pass @Service({ name: 'users', version: '1.0.0', contract: UsersContract })
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

:::caution{title="Kolejność dekoratorów ma znaczenie w WebSocket / TCP / Unix"}
TypeScript wykonuje dekoratory klas od dołu do góry, a `@Contract` scala się
z metadanymi `'netron:service'` tylko wtedy, gdy `'netron:service'` już istnieje.
Umieszczenie `@Contract(...)` **poniżej** `@Service(...)` powoduje, że `@Service`
nadpisuje `'netron:service'` wartością `contract: undefined`: HTTP korzysta
awaryjnie z `'validation:contract'`, natomiast WebSocket, TCP i Unix
(`RemotePeer`) odczytują wyłącznie `stub.definition.meta` i po cichu pominą
walidację. Zawsze umieszczaj `@Contract(...)` **powyżej** `@Service(...)` lub
przekaż `@Service({ name, version, contract })`.
:::

Każdy `MethodContract` może deklarować pola `input`, `output`,
`errors` (typu `Record<httpStatus, ZodSchema>`), `stream`, `options`
(`ValidationOptions`) oraz rozszerzenie `http`
(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`).
Egzekwowanie w czasie wykonywania w wersji `v0.4.49` dzieli się na dwie warstwy:

1. **Automatyczna walidacja danych wejściowych RPC w Netron (`validateMethodInput`).**
   Przy każdym przychodzącym wywołaniu RPC przez HTTP, WebSocket, TCP i Unix
   Netron parsuje pierwszy argument zgodnie ze schematem `input` metody przed
   wywołaniem handlera. Błędy rzucają `TitanError` z kodem
   `ErrorCode.INVALID_ARGUMENT` (status `400`, przy czym `details.fields` jest
   dołączane wyłącznie wtedy, gdy `NODE_ENV === 'development'`). Netron **nie**
   uruchamia automatycznie walidacji `output` ani `stream`.
2. **Pełne egzekwowanie przez `ValidationMiddleware` (`applyToInstance` / `wrapService`).**
   Opakowanie instancji usługi za pomocą
   `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
   (lub `wrapService(instance, UsersContract)`) z pakietu
   `@omnitron-dev/titan/validation` egzekwuje walidację `input`, `output` oraz
   fragmentów `stream` (a `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`
   egzekwuje dekoratory `@Validate` na poziomie metod), rzucając `ValidationError`
   (status `422`) w przypadku niepowodzenia.
3. **Udostępnianie metadanych po stronie serwera.** `@Contract` zapisuje kontrakt
   w `validation:contract` i scala go z `netron:service` na potrzeby dyspozycji
   po stronie serwera oraz generowania HTTP OpenAPI. Ponieważ schematy Zod nie
   podlegają serializacji msgpack, `publicServiceMetadata` jawnie usuwa `contract`
   przed wysłaniem definicji usługi binarnym protokołem Netron.

## Dlaczego kontrakty, a nie same schematy {#why-contracts-not-just-schemas}

Dekorator `@Validate(mc)` na poziomie metody zapisuje w miejscu metadane dla
`ValidationMiddleware` dotyczące jednej metody. Dekorator `@Contract` na
poziomie klasy dodaje:

- **Automatyczną walidację wejścia RPC w Netron.** Wbudowaną bezpośrednio w
  obsługę wywołań HTTP, WebSocket, TCP i Unix bez konieczności ręcznego
  opakowywania instancji.
- **Jeden obiekt kontraktu dla całej usługi.** Zdefiniuj `input`/`output`
  każdej metody w jednej mapie, zaimportuj go i używaj ponownie po stronie klienta.
- **Opcjonalną walidację wyjścia za pomocą `ValidationMiddleware`.** Po
  opakowaniu przez `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
  (lub `wrapService(instance, contract)`) wyłapuje błędy typu „zwróciłem
  `undefined`, mimo że obiecałem `User`”, zanim wartość opuści usługę.
- **Metadane OpenAPI i introspekcji po stronie serwera.** Przechowywane w
  definicji usługi po stronie serwera (usuwane z binarnych definicji
  przesyłanych przez Netron, ponieważ schematy Zod nie są serializowalne w msgpack).
- **Wersjonowanie.** Kontrakt zawiera metadane, w tym `version`, niezależnie
  od wersji samej usługi.
- **Schematy błędów przypisane do kodów statusu.** Mapa `errors` w
  `MethodContract` wiąże schemat Zod z każdym statusem HTTP, jaki metoda może zwrócić.

## Wersjonowanie {#versioning}

Wersja kontraktu (`version`) znajduje się w jego metadanych, niezależnie od
wersji usługi:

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

## Zgodność przy wdrażaniu zmian odpowiedzi (`checkResponseCompatibility`) {#response-rollout-compatibility}

Przed wdrożeniem lub wycofaniem zmiany schematu odpowiedzi w niezależnie
wdrażanych konsumentach i dostawcach sprawdź kolejność wdrażania za pomocą
`checkResponseCompatibility({ current, next })` z
`@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`,
`ResponseCompatibility`):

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

Każda próbka jest klonowana przez `structuredClone` przed walidacją, dzięki
czemu schematy nie mogą modyfikować danych testowych; schemat odrzucający
próbki własnej wersji natychmiast rzuca błąd. Użyj `result.rollout` i
`result.rollback` w bramkach wydań, aby potwierdzić, czy najpierw muszą zostać
wdrożeni konsumenci czy dostawcy, lub czy zmiana jest oznaczona jako `blocked`
i wymaga wieloetapowego rozszerzenia.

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

Dla w pełni niestandardowego kontraktu dostępne jest także płynne API
`contractBuilder()`:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Schematy błędów dla poszczególnych statusów {#per-status-error-schemas}

`MethodContract` może deklarować strukturę błędu (payload) dla każdego
statusu (pole `errors` ma typ `Record<number, ZodSchema>` — status HTTP → schemat
payloadu):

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

Schematy te są *typowanymi kontraktami dla zwracanych błędów*, a nie
automatycznym interceptorem. Rzuć błąd zwalidowany względem kontraktu za pomocą
`ContractError.create(contract, method, status, payload)` — wyszukuje on
schemat dla tej pary metoda+status i parsuje `payload` zgodnie z nim, dzięki
czemu niepoprawny payload błędu zawodzi od razu u źródła:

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

Statyczny typ pola `payload` jest wywnioskowany z kontraktu za pomocą
`ContractTypes.Errors`, więc niewymieniony status lub payload niezgodny ze
schematem powoduje błąd na etapie kompilacji.

## Kiedy używać `@Validate`, a kiedy `@Contract` {#when-to-use-validate-vs-contract}

Oba dekoratory przechowują **ten sam kształt `MethodContract`** — `@Validate`
przyjmuje pojedynczy `MethodContract`, a `@Contract` przyjmuje ich mapę. W wersji
`v0.4.49` automatycznie przez mechanizm dyspozycji Netron RPC egzekwowany jest
jednak wyłącznie dekorator klasowy **`@Contract`** (tylko dla `input`);
dekoratory metod **`@Validate`**, `@ValidateInput`, `@ValidateOutput` oraz
sprawdzanie `output`/`stream` wymagają opakowania za pomocą
`new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
`wrapService` / `wrapMethod`).

| Użyj `@Validate(mc)` (metoda), gdy …                 | Użyj `@Contract(c)` (klasa), gdy …                         |
| ---------------------------------------------------- | ---------------------------------------------------------- |
| Opakowujesz usługę za pomocą `ValidationMiddleware`  | Chcesz automatycznej walidacji wejścia RPC w Netron        |
| Chcesz opatrzyć adnotacją jedną metodę w miejscu     | Chcesz jednego kontraktu obejmującego wiele metod          |
| Schemat jest lokalny dla tej metody                  | Chcesz pojedynczego, reużywalnego, wersjonowanego kontraktu |
| Potrzebujesz również walidacji `output` lub `stream` | Chcesz metadanych HTTP OpenAPI po stronie serwera          |

`@Validate` jest dekoratorem na poziomie pojedynczej metody; `@Contract` jest
dekoratorem klasy obejmującym całą usługę. Gdy uruchamiane jest
`ValidationMiddleware` i oba są obecne, dla danej metody wygrywa `@Validate` na
poziomie metody (middleware sprawdza `validation:method` przed kontraktem
klasy). Wygodne aliasy `@ValidateInput(schema)` i `@ValidateOutput(schema)`
opakowują `@Validate` dla przypadków wyłącznie wejściowych lub wyłącznie
wyjściowych.

## Walidacja wyjścia {#output-validation}

Gdy `MethodContract` deklaruje `output` **oraz** usługa jest opakowana za pomocą
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(lub `wrapService(instance, contract)`), zwracana wartość jest walidowana
(zarówno w środowisku dev, jak i prod; sam dyspozytor Netron RPC waliduje
wyłącznie `input`). Koszt jest niewielki, lecz niezerowy (~1µs na obiekt).
Kontrakt nie ma wbudowanego pola przełączającego walidację per środowisko; jeśli
profilowanie wykaże, że ma to znaczenie, ogranicz ją samodzielnie (np. pomijając
`output` poza dev lub poprzez `options`). Walidacja wyjścia wyłapuje błędy,
które w przeciwnym razie trafiłyby na zewnątrz jako odpowiedzi niezgodne z protokołem.

## Antywzorce {#anti-patterns}

- **Schemat definiowany inline przy każdej metodzie.** Definiuj schematy raz
  (w pliku `schemas.ts`) i je importuj. Schematy inline prowadzą do rozbieżności
  między serwerem a klientem.
- **Walidacja wyjścia każdej metody.** Zarezerwuj schematy wyjściowe dla metod
  oznaczonych `@Public`. Metody wewnętrzne są typowane przez TypeScript;
  walidacja w czasie wykonywania stanowi tam narzut bez żadnych korzyści.
