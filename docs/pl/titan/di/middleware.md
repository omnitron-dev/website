---
sidebar_position: 7
id: "pl/titan/di/middleware"
slug: "/pl/docs/titan/di/middleware"
title: "Middleware DI"
description: "Opakuj samo rozwiązywanie zależności w kontenerze — ponawianie, buforowanie, ograniczanie szybkości, wyłącznik obwodu, logowanie, walidacja, transakcje."
locale: "pl"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# Middleware DI {#di-middleware}

Middleware DI opakowuje **rozwiązywanie zależności w kontenerze**. Działa w czasie konstruowania, a nie wywołania. Używaj go do dodawania przekrojowych zachowań do sposobu tworzenia dostawców, a nie do sposobu wywoływania ich metod.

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
> rozwiązywania dostawców. Informacje o opakowywaniu wywołań RPC dla pojedynczego
> żądania znajdziesz w sekcji [Middleware Netron](../netron/middleware.md).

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
- `parent` — rozwiązywanie, które wywołało bieżące (śledzenie głębokości i
  cykli).

`next()` rozwiązuje dostawcę; wywołaj tę funkcję dokładnie raz i zwróć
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

| Middleware                 | Przeznaczenie                                                |
| -------------------------- | ------------------------------------------------------------ |
| `RetryMiddleware`          | Ponawianie konstruowania w przypadku rzucenia wyjątku        |
| `LoggingMiddleware`        | Logowanie każdego rozwiązania wraz z pomiarem czasu          |
| `CachingMiddleware`        | Buforowanie rozwiązanych instancji po tokenie i kontekście   |
| `RateLimitMiddleware`      | Odrzucanie rozwiązań przekraczających próg                   |
| `ValidationMiddleware`     | Walidacja rozwiązanej instancji względem schematu            |
| `TransactionMiddleware`    | Opakowywanie rozwiązania w transakcję (konteksty bazodanowe) |
| `CircuitBreakerMiddleware` | Otwieranie obwodu po kolejnych nieudanych rozwiązaniach      |

Występują one w dwóch wariantach. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` oraz `TransactionMiddleware`
to **gotowe obiekty middleware** (`export const … = createMiddleware(…)`)
— dodajesz je bezpośrednio. `CircuitBreakerMiddleware` oraz
`RateLimitMiddleware` to **klasy**, które instancjonujesz za pomocą `new`
(np. `new RateLimitMiddleware(100, 60000)`).

## Stosowanie middleware {#applying-middleware}

Middleware dodaje się pojedynczo przez `container.addMiddleware()`,
które zwraca kontener w celu łączenia wywołań łańcuchowo:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

Kolejność wykonywania zależy od pola `priority` każdego middleware
(wyższy priorytet uruchamia się jako pierwszy); kontener sortuje przy dodawaniu.
Nie ma kolejności opartej na pozycji w tablicy — ustaw `priority` jawnie, gdy
kolejność ma znaczenie.

## Własne middleware przez `createMiddleware` {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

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

`composeMiddleware(...middlewares)` przyjmuje middleware jako argumenty resztowe
i tworzy pojedyncze middleware łączące je w łańcuch. Przydatne do grupowania
powiązanych middleware jako jednej jednostki, a następnie dodania złożenia jednym
wywołaniem `addMiddleware()`.

`MiddlewarePipeline` to klasa sterująca wykonaniem; kontener tworzy ją
wewnętrznie, ale możesz utworzyć ją samodzielnie, jeśli potrzebujesz
przetestować middleware w izolacji.

## Warunkowe wykonywanie {#conditional-execution}

Middleware może zrezygnować z wykonania dla danego rozwiązania poprzez `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Gdy `condition(ctx)` zwróci fałsz, middleware jest pomijane dla tego
rozwiązania, a `next()` uruchamia się bezpośrednio.

## Middleware dla poszczególnych tokenów {#per-token-middleware}

Niektóre zestawy middleware obsługują stosowanie dla wybranych tokenów. Sprawdź
w konkretnym wbudowanym middleware, czy akceptuje filtr `tokens`, oraz w
definicji dostawcy pole `middleware:`. Dokładny interfejs różni się
i jest udokumentowany w kodzie źródłowym każdego middleware.

## Kiedy pisać middleware DI {#when-to-write-di-middleware}

Własne middleware DI zdarza się *rzadko*. Wbudowane mechanizmy pokrywają większość przypadków.
Napisz własne, gdy potrzebujesz:

- **Telemetrii specyficznej dla projektu** — wysyłania metryk do backendu,
  którego nie znają wbudowane rozwiązania.
- **Przekrojowej walidacji** — zapewnienia, że każdy rozwiązany
  dostawca jest zgodny ze schematem.
- **Instrumentacji śledzenia** — dołączania spana do każdego rozwiązania.
- **Middleware wyłącznie do testów** — przechwytywania grafu rozwiązywania
  na potrzeby asercji testowych.

Większość kodu aplikacyjnego w ogóle nie potrzebuje middleware DI.

## Antywzorce {#anti-patterns}

- **Umieszczanie logiki biznesowej w middleware DI.** Działa ono w
  czasie konstruowania, a nie przy każdym wywołaniu. Kwestie wywołań metod należą do
  middleware Netron.
- **Efekty uboczne w middleware.** Middleware powinno obserwować i
  dekorować, a nie mutować aplikację. Middleware, które
  rejestruje kolejnych dostawców, to zły zapach w kodzie (code smell).
- **Praca asynchroniczna, która powinna znaleźć się w `onStart`.** Ciężka konfiguracja
  należy do hooków cyklu życia, w których framework może ustalić jej kolejność.
