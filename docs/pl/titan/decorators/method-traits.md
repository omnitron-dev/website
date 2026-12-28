---
sidebar_position: 3
id: "pl/titan/decorators/method-traits"
slug: "/pl/docs/titan/decorators/method-traits"
title: "Cechy metod"
description: "Komponowanie dekoratorów na jednej metodzie — kolejność, semantyka, typowe stosy."
locale: "pl"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "3d4bd23db5bdbc11"
---

# Cechy metod {#method-traits}

„Cecha metody” (ang. *method trait*) to aspekt przekrojowy nakładany za pomocą dekoratora.
Większość metod ma jedną cechę lub nie ma żadnej; niektóre metody łączą ich kilka.

## Dwa sposoby wyrażenia tego samego {#two-ways-to-express-the-same-thing}

`@Public(options)` przyjmuje te same metadane, które `@Auth`, `@RateLimit` oraz
`@Cache` ustawiają osobno (nie ma dekoratora `@Audit`; `audit` i
`prefetch` istnieją wyłącznie jako klucze metadanych wewnątrz `@Public(options)`).

> **Uwaga dotycząca egzekwowania w czasie wykonania:** Netron egzekwuje `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` oraz `holds` podczas przekazywania wywołania (dispatch). `@RateLimit`, `@Cache`,
> `audit` i `prefetch` z `@omnitron-dev/titan/decorators` jedynie zapisują
> metadane Reflect — Netron **nie** egzekwuje na ich podstawie limitów żądań ani buforowania
> odpowiedzi. Limity żądań egzekwuj za pomocą `TransportRequestLimiter`, middleware HTTP
> lub `@omnitron-dev/titan-ratelimit`, a do współdzielonego buforowania używaj
> `@omnitron-dev/titan-cache`.

### Wariant inline (pojedynczy dekorator): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Wariant komponowany (stos dekoratorów): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Wybierz styl spójny dla całego projektu. Wariant inline jest bardziej zwięzły; wariant komponowany czyta się z góry na dół
i łatwiej go grupować.

## Zasada kolejności (podczas komponowania) {#the-order-rule-when-composing}

Dekoratory metadanych (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
wywołują jedynie `Reflect.defineMetadata(...)` — zmiana ich kolejności **nie** zmienia
kolejności wykonywania w czasie wywołania, ponieważ steruje nią stały potok żądań
Netron (przyjęcie w transporcie → uwierzytelnianie/autoryzacja → walidacja →
wywołanie metody).

Przechwytywacze opakowujące (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` oraz niestandardowe dekoratory `createMethodInterceptor`)
zastępują `descriptor.value`: TypeScript aplikuje dekoratory od dołu do góry, więc
najbardziej zewnętrzna otoczka uruchamia się jako **pierwsza** przy wejściu do wywołania i jako **ostatnia** przy powrocie.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Typowe stosy {#common-stacks}

### Publiczny endpoint odczytu {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Uwierzytelniony endpoint zapisu {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Egzekwuj limity żądań na poziomie transportu lub klienta za pomocą `TransportRequestLimiter` albo
  `@omnitron-dev/titan-ratelimit`.
- Mechanizm uwierzytelniania egzekwuje wymagany zakres (scope) przed uruchomieniem procedury obsługi.

### Endpoint tylko dla administratora {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Brak limitu żądań — operacje administracyjne są celowe i wykonywane rzadko.
Brak pamięci podręcznej — operacje administracyjne powinny wykonywać się za każdym razem.

### Metoda wewnętrzna (nie RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Metody wewnętrzne używają `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (wszystkie
eksportowane z `@omnitron-dev/titan/decorators`) — a nie `@Public` czy `@Auth`,
które mają zastosowanie na granicy RPC.

## Łączenie dekoratorów cyklu życia {#combining-lifecycle-decorators}

`@PostConstruct` i `@PreDestroy` oznaczają metody dla faz cyklu życia.
**Nie** łączą się one w stos z cechami metod — oznaczona metoda jest
wykonywana podczas cyklu życia, a nie jako otoczka zwykłego wywołania.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Jeśli potrzebujesz memoizacji w zadaniach cyklu życia, wydziel pomocniczą
metodę z memoizacją:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Własne cechy przez `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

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

Niestandardowe przechwytywacze układają się w stos od wewnątrz na zewnątrz razem z wbudowanymi.

## Poziom klasy a poziom metody {#class-level-vs-method-level}

`@Auth`, `@RateLimit` oraz `@Cache` są **wyłącznie dekoratorami metod** — zastosowanie
ich na klasie kończy się błędem kompilacji TypeScript i zapisuje metadane, których czytnik
metod w Netron nigdy nie sprawdza. Domyślne ustawienia dla całej usługi powinny znajdować się w `@Service(...)`
(na przykład `transports`) lub w middleware Netron, natomiast autoryzacja dla poszczególnych metod
trafia bezpośrednio na każdą metodę `@Public()`:

```typescript
@Service({ name: 'orders', version: '1.0.0', transports: ['http', 'ws'] })
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## Antywzorce {#anti-patterns}

- **Stosowanie `@Auth` lub `@RateLimit` na klasie.** Oba są dekoratorami wyłącznie dla metod;
  umieszczaj `@Auth` na każdej chronionej metodzie `@Public()`.
- **Poleganie na `@RateLimit` / `@Cache` opartych wyłącznie na metadanych w celu egzekwowania limitów.**
  Żaden z nich nie wykonuje się w czasie działania w Netron; używaj zamiast tego `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` oraz `@omnitron-dev/titan-cache`.
- **Zakładanie, że kolejność deklaracji dekoratorów zmienia kolejność potoku Netron.**
  Dekoratory metadanych (`@Public`, `@Auth`, `@Validate`) nie opakowują metody;
  według kolejności układają się w stos wyłącznie otoczki `createMethodInterceptor`.
- **Współdzielenie `@Memoize` w obrębie instancji między uwierzytelnionymi podmiotami (principals).**
  `@Memoize` tworzy klucz wyłącznie na podstawie zserializowanych argumentów — nigdy nie używaj go na metodach,
  których wyniki różnią się w zależności od tożsamości wywołującego, bez uwzględnienia podmiotu w
  kluczu.

→ Powrót do [Dekoratorów](./index.md).
