---
sidebar_position: 3
id: "pl/titan/decorators/method-traits"
slug: "/pl/docs/titan/decorators/method-traits"
title: "Cechy metod"
description: "Komponowanie dekoratorów na jednej metodzie — kolejność, semantyka, typowe stosy."
locale: "pl"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# Cechy metod {#method-traits}

„Cecha metody” to aspekt przekrojowy nakładany za pomocą dekoratora.
Większość metod ma jedną cechę lub nie ma żadnej; niektóre metody łączą kilka z nich w stos.

## Dwa sposoby wyrażenia tego samego {#two-ways-to-express-the-same-thing}

`@Public(options)` przyjmuje tę samą konfigurację, którą `@Auth`,
`@RateLimit`, `@Cache` i `@Audit` ustawiają pojedynczo. Oba style
są równoważne.

### Wersja zwarta (pojedynczy dekorator): {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### Wersja złożona (stos dekoratorów): {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

Wybierz jeden styl dla całego projektu. Wersja zwarta jest bardziej zwięzła;
wersja złożona czyta się z góry na dół i łatwo daje się grupować.

## Reguła kolejności (przy komponowaniu) {#the-order-rule-when-composing}

Dekoratory są ewaluowane **od zewnątrz do wewnątrz** w momencie deklaracji,
a wykonywane **od wewnątrz na zewnątrz** w momencie wywołania.

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

Najpierw uruchamia się `@Validate`, następnie `@RateLimit`, potem `@Auth`,
a na końcu `@Public` finalizuje przekazanie wywołania. Kolejność wykonania
w czasie działania ma kluczowe znaczenie w stosach takich jak „walidacja przed limitem zapytań”,
dzięki czemu niepoprawne żądania nie zużywają budżetu limitu.

## Typowe stosy {#common-stacks}

### Publiczny endpoint odczytu {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- Pamięć podręczna najbardziej na zewnątrz — trafienia w cache pomijają wszystko pozostałe.
- Limit zapytań przed walidacją.

### Uwierzytelniony endpoint zapisu {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Limit zapytań dotyczy *wszystkich* wywołujących (uwierzytelnionych i nieuwierzytelnionych).
- Uwierzytelnianie wymusza zakres uprawnień.

### Endpoint wyłącznie dla administratorów {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Brak limitu zapytań — operacje administracyjne są celowe i rzadkie.
Brak pamięci podręcznej — operacje administracyjne powinny zawsze się wykonywać.

### Metoda wewnętrzna (nie RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Metody wewnętrzne używają `@Retry`, `@Memoize`, `@Timeout` (z
`/decorators/utility.ts`) itp. — ale nie `@Public`, `@Auth` czy
`@RateLimit`, które mają sens wyłącznie na brzegu sieci.

## Łączenie dekoratorów cyklu życia {#combining-lifecycle-decorators}

`@PostConstruct` i `@PreDestroy` oznaczają metody przypisane do faz cyklu życia.
**Nie** łączą się one w stos z cechami metod — oznaczona metoda jest
wykonywana w trakcie cyklu życia, a nie jako opakowanie zwykłego wywołania.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Jeśli potrzebujesz memoizacji podczas prac cyklu życia, wydziel memoizowaną
funkcję pomocniczą:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Własne cechy za pomocą `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Jeśli potrzebujesz cechy, której nie zapewniają wbudowane dekoratory, napisz własną:

```typescript
import { createMethodInterceptor } from '@omnitron-dev/titan/decorators';

const AuditLog = createMethodInterceptor<{ resource: string }>(
  'AuditLog',
  async (originalMethod, args, context) => {
    const result = await originalMethod(...args);
    auditLog.append({
      resource: context.options?.resource,
      method:   context.propertyKey,
      args,
      at: Date.now(),
    });
    return result;
  },
);
```

Użycie:

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

Własne interceptory łączą się w stos od wewnątrz na zewnątrz razem z wbudowanymi.

## Poziom klasy vs poziom metody {#class-level-vs-method-level}

Wiele cech obsługuje również stosowanie na poziomie klasy — działają wtedy
dla każdej metody `@Public` w tej klasie:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                          // class-level
@RateLimit({ limit: 100, window: 60_000 })               // class-level
class OrdersService {
  @Public() async list() { /* inherits class-level traits */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })                    // overrides class-level
  async create(input: CreateInput) { /* … */ }
}
```

Dekoratory na poziomie metody **nadpisują** te z poziomu klasy dla danej
metody.

## Antywzorce {#anti-patterns}

- **Pamięć podręczna na zewnątrz metody wymagającej uwierzytelnienia.** Trafienia w cache
  pomijają sprawdzenie uwierzytelnienia — każdy, kto zdoła rozgrzać pamięć podręczną,
  może odczytać jej zawartość. Umieść `@Auth` na zewnątrz `@Cache` lub buforuj per
  użytkownik za pomocą `keyGenerator`, który uwzględnia tożsamość użytkownika.
- **Limit zapytań wewnątrz uwierzytelniania.** Nieuwierzytelnieni nadużywający uderzają
  w Twój backend uwierzytelniania z pełną szybkością. Stosuj limit zapytań *przed*
  uwierzytelnianiem (lub nałóż limit na poziomie klasy, aby obejmował wszystkie metody).
- **Walidacja po limicie zapytań na tanich endpointach.** Niepoprawne żądania powinny być
  odrzucane przed zużyciem budżetu limitu — `@Validate` powinno znaleźć się wewnątrz
  (wykonywane jako pierwsze).
- **Łączenie podobnych dekoratorów w stos.** `@Cache` i `@Memoize` użyte razem
  buforują to samo wywołanie dwukrotnie. Wybierz jeden — `@Cache` dla współdzielonej
  pamięci podręcznej, `@Memoize` dla buforowania per instancja.

→ Powrót do [Dekoratorów](./index.md).
