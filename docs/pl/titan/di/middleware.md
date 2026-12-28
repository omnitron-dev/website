---
sidebar_position: 7
id: "pl/titan/di/middleware"
slug: "/pl/docs/titan/di/middleware"
title: "Middleware DI"
description: "Opakuj samo rozwiązywanie zależności w kontenerze — ponawianie prób, buforowanie, ograniczanie przepustowości, wyłącznik obwodu, logowanie, walidacja, transakcje."
locale: "pl"
canonicalId: "titan/di/middleware"
canonicalSha256: "2c2b58316a4fa4aa"
---

# Middleware DI {#di-middleware}

Middleware DI opakowuje **samo rozwiązywanie zależności w kontenerze**. Działa w czasie tworzenia obiektów, a nie w czasie wywołań ich metod. Używaj go do dodawania przekrojowych zachowań do sposobu konstruowania dostawców, a nie do sposobu wywoływania ich metod.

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
> rozwiązywania dostawców. Informacje o opakowywaniu wywołań RPC dla
> poszczególnych żądań znajdziesz w sekcji [Middleware Netron](../netron/middleware.md).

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

Obiekt `context` zawiera:

- `token` — rozwiązywany token.
- `scope` — bieżący zakres rozwiązywania.
- `parent` — rozwiązywanie, które uruchomiło bieżące (śledzenie głębokości
  i cykli).

`next()` rozwiązuje dostawcę; wywołaj je dokładnie raz i zwróć wynikową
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
| `RetryMiddleware`          | Ponawia konstrukcję w przypadku rzucenia wyjątku          |
| `LoggingMiddleware`        | Loguje każde rozwiązanie wraz z czasem wykonania (używa `createNullLogger()` — domyślnie nie emituje logów, dopóki nie zostanie zastąpione własnym middleware logującym) |
| `CachingMiddleware`        | Buforuje rozwiązane instancje według nazwy tokenu, gdy do `(container as any).__middlewareCache` przypisana jest mapa `Map` (w przeciwnym razie jest operacją pustą) |
| `RateLimitMiddleware`      | Odrzuca rozwiązania przekraczające próg (**asynchroniczne** — wymaga `resolveAsync()`) |
| `ValidationMiddleware`     | Waliduje rozwiązaną instancję względem schematu           |
| `TransactionMiddleware`    | Opakowuje rozwiązywanie w transakcję (konteksty świadome bazy danych) |
| `CircuitBreakerMiddleware` | Otwiera wyłącznik obwodu po kolejnych błędach rozwiązywania |

Występują one w dwóch wariantach. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` oraz `TransactionMiddleware`
to **gotowe obiekty middleware** (`export const … = createMiddleware(…)`)
— dodajesz je bezpośrednio. `CircuitBreakerMiddleware` i
`RateLimitMiddleware` to **klasy**, które instancjonujesz za pomocą `new`
(np. `new RateLimitMiddleware(100, 60000)`).

## Stosowanie middleware {#applying-middleware}

Middleware dodaje się pojedynczo za pomocą metody `container.addMiddleware()`,
która zwraca kontener, umożliwiając łączenie wywołań w łańcuch:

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

> **Middleware synchroniczne a asynchroniczne:** Każde middleware, którego funkcja
> `execute` zwraca `Promise` (w tym `RateLimitMiddleware` oraz każde własne
> middleware `async`), może działać wyłącznie pod `await container.resolveAsync(token)`.
> Wywołanie synchronicznego `container.resolve(token)`, gdy zarejestrowane jest
> asynchroniczne middleware, rzuca `TitanError('Middleware async/sync mismatch: ...')`.
> Pisz synchroniczne funkcje `execute`, gdy wywołujący korzystają z `container.resolve()`.

Kolejność wykonywania zależy od pola `priority` każdego middleware
(wyższy priorytet uruchamia się jako pierwszy); kontener sortuje je przy
wstawianiu. Kolejność w tablicy nie ma znaczenia — ustaw `priority` jawnie,
gdy kolejność jest istotna.

## Własne middleware przez `createMiddleware` {#custom-middleware-via-createmiddleware}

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

`composeMiddleware(...middlewares)` przyjmuje middleware jako argumenty
resztowe (rest arguments) i tworzy pojedyncze middleware łączące je w łańcuch.
Jest to przydatne do grupowania powiązanych middleware w jedną jednostkę,
a następnie dodawania takiego złożenia jednym wywołaniem `addMiddleware()`.

`MiddlewarePipeline` to klasa sterująca wykonywaniem; kontener tworzy
ją wewnętrznie, ale możesz skonstruować ją samodzielnie, jeśli potrzebujesz
przetestować middleware w izolacji.

## Wykonywanie warunkowe {#conditional-execution}

Middleware może zrezygnować z wykonania dla konkretnego rozwiązania za pomocą `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Gdy `condition(ctx)` zwróci `false`, middleware jest pomijane dla tego
rozwiązania, a `next()` uruchamia się bezpośrednio.

## Middleware dla wybranych tokenów {#per-token-middleware}

Nexus nie ma ani wbudowanego filtra `tokens` w konstruktorach middleware,
ani pola `middleware:` w definicjach dostawców. Ogranicz zakres działania
middleware do określonych tokenów za pomocą `condition: (ctx) => ctx.token === MY_TOKEN`
(lub `condition: (ctx) => TARGET_TOKENS.has(ctx.token)`), jak pokazano powyżej.

## Kiedy pisać middleware DI {#when-to-write-di-middleware}

Własne middleware DI są *rzadkie*. Wbudowane rozwiązania pokrywają większość
przypadków. Napisz własne, gdy potrzebujesz:

- **Telemetrii specyficznej dla projektu** — wysyłanie danych do backendu
  metryk, którego nie znają wbudowane middleware.
- **Przekrojowej walidacji** — weryfikacja, czy każdy rozwiązany dostawca
  spełnia schemat.
- **Instrumentacji śledzenia (tracing)** — dołączanie spana do każdego
  rozwiązania.
- **Middleware wyłącznie do testów** — przechwytywanie grafu rozwiązywania
  na potrzeby asercji testowych.

Większość kodu aplikacji w ogóle nie potrzebuje middleware DI.

## Antywzorce {#anti-patterns}

- **Umieszczanie logiki biznesowej w middleware DI.** Działa ono w czasie
  konstrukcji, a nie przy każdym wywołaniu. Kwestie związane z wywołaniami
  metod należą do middleware Netron.
- **Efekty uboczne w middleware.** Middleware powinno obserwować i
  dekorować, a nie mutować aplikację. Middleware rejestrujące kolejnych
  dostawców to zły sygnał (code smell).
- **Operacje asynchroniczne, które powinny być w `onStart`.** Ciężka
  inicjalizacja należy do haków cyklu życia, gdzie framework może ułożyć
  ją w odpowiedniej sekwencji.
