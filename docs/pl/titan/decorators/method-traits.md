---
sidebar_position: 3
id: "pl/titan/decorators/method-traits"
slug: "/pl/docs/titan/decorators/method-traits"
title: "Cechy metod"
description: "Łączenie dekoratorów na pojedynczej metodzie — kolejność, semantyka, typowe stosy."
locale: "pl"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "7dd2a85bbf6ada57"
---

# Cechy metod {#method-traits}

„Cecha metody” (method trait) to przekrojowy aspekt nakładany za pomocą dekoratora.
Większość metod ma jedną cechę albo nie ma żadnej; niektóre metody łączą ich kilka.

## Dwa sposoby wyrażenia tego samego {#two-ways-to-express-the-same-thing}

`@Public(options)` przyjmuje te same metadane, które `@Auth`, `@RateLimit` oraz
`@Cache` ustawiają osobno (nie istnieje dekorator `@Audit`; `audit` i
`prefetch` występują wyłącznie jako klucze metadanych wewnątrz `@Public(options)`).

> **Uwaga dotycząca egzekwowania w czasie wykonania:** Netron egzekwuje `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` oraz `holds` podczas wywołania (dispatch). `@RateLimit`, `@Cache`,
> `audit` i `prefetch` z `@omnitron-dev/titan/decorators` jedynie zapisują
> metadane Reflect — Netron **nie** egzekwuje na ich podstawie limitów żądań ani cachowania
> odpowiedzi. Limity żądań należy egzekwować przez `TransportRequestLimiter`, middleware HTTP
> lub `@omnitron-dev/titan-ratelimit`, a do współdzielonego cachowania używać `@omnitron-dev/titan-cache`.

### Wersja inline (pojedynczy dekorator): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Wersja złożona (dekoratory ułożone w stos): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Wybierz jeden styl dla całego projektu. Wersja inline jest bardziej zwięzła; złożona czyta się z góry na dół
i ułatwia grupowanie.

## Reguła kolejności (podczas komponowania) {#the-order-rule-when-composing}

Dekoratory metadanych (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
wywołują wyłącznie `Reflect.defineMetadata(...)` — zmiana ich kolejności **nie** wpływa
na kolejność wykonania w czasie wywołania, którą steruje stały potok żądań
Netron (dopuszczenie transportu → uwierzytelnianie/autoryzacja → walidacja danych wejściowych
`@Contract` na poziomie klasy → wywołanie metody). Pamiętaj, że `@Validate` działa tylko wtedy, gdy jest opakowany przez
`new ValidationMiddleware(new ValidationEngine())`; aby uzyskać automatyczną walidację wejścia RPC
w Netron, dołącz `@Contract` na poziomie klasy powyżej `@Service`.

Interceptory opakowujące (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` oraz własne dekoratory `createMethodInterceptor`)
zastępują `descriptor.value`: TypeScript nakłada dekoratory od dołu do góry, więc
najbardziej zewnętrzne opakowanie wykonuje się **jako pierwsze** przy wejściu do wywołania i **jako ostatnie** przy powrocie.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Typowe stosy {#common-stacks}

### Publiczny punkt końcowy tylko do odczytu {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Uwierzytelniony punkt końcowy do zapisu {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Egzekwuj budżety limitów żądań na transport/klienta za pomocą `TransportRequestLimiter` lub
  `@omnitron-dev/titan-ratelimit`.
- Auth egzekwuje wymagany zakres uprawnień (scope) przed uruchomieniem handlera.

### Punkt końcowy wyłącznie dla administratora {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Brak limitu żądań — operacje administracyjne są celowe i rzadkie.
Brak cache — operacje administracyjne powinny wykonywać się za każdym razem.

### Metoda wewnętrzna (nie RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Metody wewnętrzne używają `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (wszystkie
eksportowane z `@omnitron-dev/titan/decorators`) — a nie `@Public` czy `@Auth`,
które działają na granicy RPC.

## Łączenie dekoratorów cyklu życia {#combining-lifecycle-decorators}

`@PostConstruct` i `@PreDestroy` oznaczają metody dla faz cyklu życia.
**Nie** łączą się one w stos z cechami metod — oznaczona metoda jest
wykonywana podczas cyklu życia, a nie jako opakowanie zwykłego wywołania.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Jeśli potrzebujesz memoizacji podczas prac w cyklu życia, wydziel memoizowaną
funkcję pomocniczą:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Własne cechy przez `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Jeśli potrzebujesz cechy, której nie obejmują wbudowane dekoratory, napisz własną:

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

Własne interceptory układają się w stos od wewnątrz na zewnątrz razem z wbudowanymi.

## Poziom klasy a poziom metody {#class-level-vs-method-level}

`@Auth`, `@RateLimit` i `@Cache` są **wyłącznie dekoratorami metod** — zastosowanie
ich na klasie kończy się błędem kompilacji TypeScript i zapisuje metadane, których czytnik
metod Netron nigdy nie odczytuje. Domyślne ustawienia dla całej usługi należą do `@Service(...)`
(na przykład `transports` lub `contract`) albo do middleware Netron, natomiast
autoryzacja per metoda trafia bezpośrednio na każdą metodę `@Public()`.

> **Typy opcji transportu różnią się:** `@Service({ transports })` przyjmuje
> **instancje** `ITransport[]` (przekazanie ciągów znaków rzuca `BadRequest` w czasie
> dekorowania klasy), podczas gdy `@Public({ transports })` przyjmuje nazwy
> transportów typu `string[]`.

```typescript
import { Auth, Public, Service } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';

@Service({
  name: 'orders',
  version: '1.0.0',
  transports: [new HttpTransport(), new WebSocketTransport()],
})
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

- **Stosowanie `@Auth` lub `@RateLimit` na klasie.** Oba są dekoratorami
  wyłącznie dla metod; umieszczaj `@Auth` na każdej chronionej metodzie `@Public()`.
- **Poleganie na `@RateLimit` / `@Cache` przechowujących wyłącznie metadane w celu egzekwowania limitów.**
  Żaden z nich nie wykonuje się w czasie działania w Netron; zamiast tego użyj `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` oraz `@omnitron-dev/titan-cache`.
- **Zakładanie, że kolejność deklaracji dekoratorów zmienia kolejność potoku Netron.**
  Dekoratory metadanych (`@Public`, `@Auth`, `@Validate`) nie opakowują metody;
  jedynie opakowania `createMethodInterceptor` układają się w stos według kolejności.
- **Współdzielenie `@Memoize` na poziomie instancji między uwierzytelnionymi podmiotami (principals).**
  `@Memoize` tworzy klucz wyłącznie na podstawie zserializowanych argumentów — nigdy nie używaj go w metodach,
  których wyniki zależą od tożsamości wywołującego, bez uwzględnienia podmiotu w
  kluczu.

→ Powrót do [Dekoratory](./index.md).
