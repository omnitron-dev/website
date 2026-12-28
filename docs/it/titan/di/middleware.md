---
sidebar_position: 7
id: "it/titan/di/middleware"
slug: "/it/docs/titan/di/middleware"
title: "Middleware DI"
description: "Avvolgi la risoluzione stessa del container — retry, caching, rate-limit, circuit-breaker, logging, validazione, transazioni."
locale: "it"
canonicalId: "titan/di/middleware"
canonicalSha256: "2c2b58316a4fa4aa"
---

# Middleware DI {#di-middleware}

Il middleware DI avvolge la **risoluzione del container**. Viene eseguito al
momento della costruzione, non al momento della chiamata. Usalo per aggiungere
comportamenti trasversali al modo in cui i provider vengono costruiti, non a
come vengono invocati i loro metodi.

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

> **Middleware DI ≠ middleware Netron.** Questa pagina tratta il wrapping
> della risoluzione dei provider. Per il wrapping del dispatch RPC per
> singola chiamata, consulta [Middleware Netron](../netron/middleware.md).

## L'interfaccia `Middleware` {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` trasporta:

- `token` — il token in fase di risoluzione.
- `scope` — lo scope di risoluzione corrente.
- `parent` — la risoluzione che ha attivato questa (tracciamento di
  profondità + cicli).

`next()` risolve il provider; chiamala esattamente una volta e restituisci il
valore.

## Middleware integrati {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| Middleware                 | Scopo                                                     |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | Ritenta la costruzione in caso di eccezione               |
| `LoggingMiddleware`        | Registra ogni risoluzione con le tempistiche (usa `createNullLogger()` — silenzioso se non sostituito da un middleware di logging personalizzato) |
| `CachingMiddleware`        | Mette in cache le istanze risolte per nome di token quando una `Map` è collegata a `(container as any).__middlewareCache` (altrimenti è una no-op) |
| `RateLimitMiddleware`      | Rifiuta le risoluzioni che superano una soglia (**asincrono** — richiede `resolveAsync()`) |
| `ValidationMiddleware`     | Valida l'istanza risolta rispetto a uno schema            |
| `TransactionMiddleware`    | Avvolge la risoluzione in una transazione (contesti con supporto DB) |
| `CircuitBreakerMiddleware` | Apre un circuito dopo fallimenti consecutivi di risoluzione |

Sono disponibili in due varianti. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` e `TransactionMiddleware` sono
**oggetti middleware pre-costruiti** (`export const … = createMiddleware(…)`)
— aggiungili direttamente. `CircuitBreakerMiddleware` e
`RateLimitMiddleware` sono **classi** da istanziare con `new`
(ad es. `new RateLimitMiddleware(100, 60000)`).

## Applicazione dei middleware {#applying-middleware}

I middleware vengono aggiunti uno alla volta tramite `container.addMiddleware()`,
che restituisce il container per consentire il concatenamento:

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

> **Middleware sincroni vs asincroni:** Qualsiasi middleware la cui funzione
> `execute` restituisce una `Promise` (inclusi `RateLimitMiddleware` e qualsiasi
> middleware personalizzato `async`) può essere eseguito solo tramite
> `await container.resolveAsync(token)`. Chiamare la funzione sincrona
> `container.resolve(token)` mentre è registrato un middleware asincrono solleva
> `TitanError('Middleware async/sync mismatch: ...')`. Scrivi funzioni
> `execute` sincrone quando i chiamanti usano `container.resolve()`.

L'ordine di esecuzione è governato dal campo `priority` di ciascun middleware
(la priorità più alta viene eseguita per prima); il container effettua
l'ordinamento all'inserimento. Non esiste ordinamento basato sulla posizione
nell'array — imposta esplicitamente `priority` quando l'ordine è rilevante.

## Middleware personalizzati tramite `createMiddleware` {#custom-middleware-via-createmiddleware}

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

## Composizione dei middleware {#composing-middleware}

`composeMiddleware(...middlewares)` accetta i middleware come argomenti rest e
produce un singolo middleware che li concatena. Utile per raggruppare
middleware correlati in un'unica unità, aggiungendo poi il composto con una
sola chiamata a `addMiddleware()`.

`MiddlewarePipeline` è la classe che gestisce l'esecuzione; il container ne
crea una internamente, ma puoi istanziarne una manualmente se hai bisogno di
testare i middleware in isolamento.

## Esecuzione condizionale {#conditional-execution}

Un middleware può escludersi per singola risoluzione tramite `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Quando `condition(ctx)` restituisce false, il middleware viene saltato per
quella risoluzione e `next()` viene eseguita direttamente.

## Middleware per token {#per-token-middleware}

Nexus non dispone né di un filtro `tokens` integrato sui costruttori dei
middleware né di un campo `middleware:` sulle definizioni dei provider. Limita
un middleware a token specifici usando `condition: (ctx) => ctx.token === MY_TOKEN`
(oppure `condition: (ctx) => TARGET_TOKENS.has(ctx.token)`) come mostrato sopra.

## Quando scrivere middleware DI {#when-to-write-di-middleware}

Un middleware DI personalizzato è *raro*. Quelli integrati coprono la maggior
parte dei casi. Scrivine uno tuo quando ti serve:

- **Telemetria specifica di progetto** — emettere verso un backend di
  metriche che i middleware integrati non conoscono.
- **Validazione trasversale** — verificare che ogni provider risolto rispetti
  uno schema.
- **Strumentazione per il tracing** — associare uno span a ogni risoluzione.
- **Middleware solo per i test** — catturare il grafo di risoluzione per
  un'asserzione di test.

La maggior parte del codice applicativo non ha alcun bisogno di middleware DI.

## Anti-pattern {#anti-patterns}

- **Inserire logica di business nel middleware DI.** Viene eseguito al
  momento della costruzione, non per singola chiamata. Tutto ciò che riguarda
  le chiamate ai metodi appartiene al middleware Netron.
- **Effetti collaterali nei middleware.** Un middleware dovrebbe osservare e
  decorare, non mutare l'applicazione. Un middleware che registra ulteriori
  provider è un campanello d'allarme.
- **Lavoro asincrono che dovrebbe stare in `onStart`.** Le configurazioni
  pesanti appartengono agli hook del ciclo di vita, dove il framework può
  sequenziarle.
