---
sidebar_position: 7
id: "pl/titan/di/middleware"
slug: "/pl/docs/titan/di/middleware"
title: "Middleware kontenera DI"
description: "Opakuj sam proces rozwiązywania zależności w kontenerze — ponawianie prób, buforowanie, ograniczanie przepływności, circuit breaker, logowanie, walidacja i transakcje."
locale: "pl"
canonicalId: "titan/di/middleware"
canonicalSha256: "8e3aeea84facba20"
---

# Middleware kontenera DI {#di-middleware}

Middleware DI opakowuje **proces rozwiązywania zależności w kontenerze**. Działa w momencie konstruowania obiektów, a nie w czasie wywoływania ich metod. Używaj go do dodawania przekrojowych zachowań do sposobu tworzenia dostawców, a nie do sposobu wywoływania ich metod.

```typescript
import {
  type Middleware,
  type MiddlewareFunction,
  type MiddlewareNext,
  type MiddlewareResult,
  createMiddleware,
  composeMiddleware,
  MiddlewarePipeline,
  // Built-ins
  RetryMiddleware,
  LoggingMiddleware,
  CachingMiddleware,
  RateLimitMiddleware,
  ValidationMiddleware,
  TransactionMiddleware,
  CircuitBreakerMiddleware,
} from '@omnitron-dev/titan/nexus';
```

> **Middleware DI ≠ middleware Netron.** Ta strona opisuje opakowywanie
> rozwiązywania dostawców. Informacje o opakowywaniu pojedynczych wywołań RPC
> znajdziesz w sekcji [Middleware Netron](../netron/middleware.md).

## Interfejs `Middleware` {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` zawiera:

- `token` — rozwiązywany token.
- `scope` — bieżący zakres rozwiązywania zależności.
- `parent` — rozwiązywanie, które wywołało bieżące (śledzenie głębokości i
  cykli).

`next()` rozwiązuje dostawcę; wywołaj tę funkcję dokładnie raz i zwróć jej
wartość.

## Wbudowane middleware {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| Middleware                 | Przeznaczenie                                             |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | Ponawia próbę konstruowania w przypadku rzucenia wyjątku  |
| `LoggingMiddleware`        | Loguje każde rozwiązywanie zależności wraz z czasem wykonania (używa `createNullLogger()` — pozostaje ciche, dopóki nie zostanie zastąpione własnym middleware logującym) |
| `CachingMiddleware`        | Buforuje rozwiązane instancje według nazwy tokenu, gdy do `(container as any).__middlewareCache` podpięta jest mapa `Map` (w przeciwnym razie nie wykonuje żadnej operacji) |
| `RateLimitMiddleware`      | Odrzuca próby rozwiązywania przekraczające zadany próg (**asynchroniczne** — wymaga `resolveAsync()`) |
| `ValidationMiddleware`     | Waliduje rozwiązaną instancję względem schematu           |
| `TransactionMiddleware`    | Opakowuje rozwiązywanie zależności w transakcję (konteksty świadome bazy danych) |
| `CircuitBreakerMiddleware` | Otwiera wyłącznik po serii kolejnych błędów rozwiązywania zależności |

Występują one w dwóch wariantach. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` oraz `TransactionMiddleware`
to **gotowe obiekty middleware** (`export const … = createMiddleware(…)`)
— dodawaj je bezpośrednio. `CircuitBreakerMiddleware` i
`RateLimitMiddleware` to **klasy**, których instancje tworzysz za pomocą `new`
(np. `new RateLimitMiddleware(100, 60000)`).

## Stosowanie middleware {#applying-middleware}

Middleware dodaje się pojedynczo za pomocą `container.addMiddleware()`,
co zwraca kontener w celu umożliwienia łańcuchowego wywoływania:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
// Note: RateLimitMiddleware is async — once added, resolve tokens with
// `await container.resolveAsync(token)` (sync `container.resolve()` throws
// `Middleware async/sync mismatch`).
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

> **Middleware synchroniczne vs asynchroniczne:** Każde middleware, którego
> funkcja `execute` zwraca `Promise` (w tym `RateLimitMiddleware` oraz każde
> własne middleware typu `async`), może działać wyłącznie z
> `await container.resolveAsync(token)`. Wywołanie synchronicznego
> `container.resolve(token)`, gdy zarejestrowane jest asynchroniczne middleware,
> rzuca `TitanError('Middleware async/sync mismatch: ...')`. Pisz synchroniczne
> funkcje `execute`, jeśli wywołujący korzystają z `container.resolve()`.

Kolejność wykonywania zależy od pola `priority` każdego middleware
(wyższy priorytet uruchamia się jako pierwszy); kontener sortuje je podczas
dodawania. Kolejność nie wynika z pozycji w tablicy — gdy kolejność ma
znaczenie, ustaw `priority` jawnie.

## Własne middleware za pomocą `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

// Async middleware — invoke resolutions via `await container.resolveAsync(...)`
const InstrumentationMiddleware = createMiddleware({
  name:    'instrumentation',
  execute: async (ctx, next) => {
    const t0 = performance.now();
    try {
      const instance = await next();
      // `ctx.token` is a ServiceIdentifier: a class, a string, a symbol or a
      // Token. Only two of those have `.name`, so use the exported helper.
      metrics.histogram('di.resolve.ms', { token: getTokenName(ctx.token) })
        .observe(performance.now() - t0);
      return instance;
    } catch (e) {
      metrics.counter('di.resolve.errors', { token: getTokenName(ctx.token) }).inc();
      throw e;
    }
  },
});

container.addMiddleware(InstrumentationMiddleware);
```

## Komponowanie middleware {#composing-middleware}

`composeMiddleware(...middlewares)` przyjmuje middleware jako argumenty rest
i tworzy pojedyncze middleware łączące je w łańcuch. Jest to przydatne do
grupowania powiązanych middleware jako jednej jednostki, a następnie dodania
całości jednym wywołaniem `addMiddleware()`. Pamiętaj, że `composeMiddleware`
zawsze zwraca middleware **`async`** — po dodaniu go do kontenera wywołujący
muszą rozwiązywać tokeny przez `await container.resolveAsync(token)`
(synchroniczne `container.resolve()` rzuca `Middleware async/sync mismatch`).

`MiddlewarePipeline` to klasa sterująca wykonaniem; kontener tworzy ją
wewnętrznie, ale możesz utworzyć ją samodzielnie, jeśli potrzebujesz
przetestować middleware w izolacji.

## Warunkowe wykonywanie {#conditional-execution}

Middleware może wyłączyć swoje działanie dla konkretnego rozwiązywania za pomocą `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Gdy `condition(ctx)` zwróci wartość false, middleware jest pomijane dla tego
rozwiązywania, a `next()` uruchamia się bezpośrednio.

## Middleware dla konkretnych tokenów {#per-token-middleware}

Nexus nie ma ani wbudowanego filtra `tokens` w konstruktorach middleware, ani
pola `middleware:` w definicjach dostawców. Ogranicz zakres działania middleware
do konkretnych tokenów za pomocą `condition: (ctx) => ctx.token === MY_TOKEN`
(lub `condition: (ctx) => TARGET_TOKENS.has(ctx.token)`), tak jak pokazano powyżej.

## Kiedy pisać middleware DI {#when-to-write-di-middleware}

Własne middleware DI pisze się *rzadko*. Wbudowane mechanizmy pokrywają większość
przypadków. Napisz własne, gdy potrzebujesz:

- **Telemetrii specyficznej dla projektu** — wysyłania danych do backendu
  metryk, którego nie znają wbudowane mechanizmy.
- **Walidacji przekrojowej** — upewnienia się, że każdy rozwiązany dostawca
  jest zgodny ze schematem.
- **Instrumentacji śledzenia (tracing)** — dołączania spana do każdego
  rozwiązywania zależności.
- **Middleware wyłącznie do testów** — rejestrowania grafu rozwiązywania na
  potrzeby asercji testowych.

Większość kodu aplikacyjnego w ogóle nie potrzebuje middleware DI.

## Antywzorce {#anti-patterns}

- **Umieszczanie logiki biznesowej w middleware DI.** Uruchamia się ono w
  momencie konstruowania, a nie przy każdym wywołaniu. Kwestie związane z
  wywołaniami metod należą do middleware Netron.
- **Efekty uboczne w middleware.** Middleware powinno obserwować i dekorować,
  a nie mutować aplikację. Middleware rejestrujące kolejne dostawcy to
  zły zapach w kodzie (code smell).
- **Praca asynchroniczna, która powinna znaleźć się w `onStart`.** Ciężka
  konfiguracja początkowa należy do hooków cyklu życia, gdzie framework może
  ją odpowiednio uszeregować.
