---
sidebar_position: 7
id: "pt-br/titan/di/middleware"
slug: "/pt-br/docs/titan/di/middleware"
title: "Middleware de DI"
description: "Envolva a própria resolução do contêiner — retentativas, cache, limitação de taxa, circuit breaker, logs, validação e transações."
locale: "pt-br"
canonicalId: "titan/di/middleware"
canonicalSha256: "8e3aeea84facba20"
---

# Middleware de DI {#di-middleware}

O middleware de DI envolve a **resolução do contêiner**. Ele é executado em
tempo de construção, não em tempo de chamada. Use-o para adicionar comportamentos
transversais à forma como os provedores são construídos, e não à forma como
seus métodos são chamados.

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

> **Middleware de DI ≠ middleware do Netron.** Esta página aborda o
> encapsulamento da resolução de provedores. Para envolver o despacho de RPC
> por chamada, consulte [Middleware do Netron](../netron/middleware.md).

## A interface `Middleware` {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` carrega:

- `token` — o token que está sendo resolvido.
- `scope` — o escopo de resolução atual.
- `parent` — a resolução que disparou esta (rastreamento de profundidade +
  ciclos).

`next()` resolve o provedor; chame-o exatamente uma vez e retorne o
valor.

## Middlewares integrados {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| Middleware                 | Finalidade                                                |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | Tenta novamente a construção caso ela lance uma exceção   |
| `LoggingMiddleware`        | Registra cada resolução com tempo de execução (usa `createNullLogger()` — silencioso a menos que seja substituído por um middleware de log personalizado) |
| `CachingMiddleware`        | Armazena em cache as instâncias resolvidas pelo nome do token quando um `Map` está anexado a `(container as any).__middlewareCache` (caso contrário, não faz nada) |
| `RateLimitMiddleware`      | Rejeita resoluções que excedam um limite (**assíncrono** — requer `resolveAsync()`) |
| `ValidationMiddleware`     | Valida a instância resolvida em relação a um schema       |
| `TransactionMiddleware`    | Envolve a resolução em uma transação (contextos com suporte a banco de dados) |
| `CircuitBreakerMiddleware` | Abre um circuito após falhas consecutivas de resolução    |

Eles vêm em dois formatos. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` e `TransactionMiddleware`
são **objetos de middleware pré-construídos** (`export const … = createMiddleware(…)`)
— adicione-os diretamente. `CircuitBreakerMiddleware` e
`RateLimitMiddleware` são **classes** que você instancia com `new`
(por exemplo, `new RateLimitMiddleware(100, 60000)`).

## Aplicando middlewares {#applying-middleware}

O middleware é adicionado um por vez via `container.addMiddleware()`,
que retorna o contêiner para encadeamento:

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

> **Middleware síncrono vs. assíncrono:** Qualquer middleware cuja função `execute` retorne
> uma `Promise` (incluindo `RateLimitMiddleware` e qualquer middleware personalizado
> `async`) só pode ser executado sob `await container.resolveAsync(token)`. Chamar
> o método síncrono `container.resolve(token)` enquanto um middleware assíncrono estiver registrado
> lança `TitanError('Middleware async/sync mismatch: ...')`. Escreva
> funções `execute` síncronas quando os chamadores usarem `container.resolve()`.

A ordem de execução é definida pelo campo `priority` de cada middleware
(prioridade mais alta executa primeiro); o contêiner ordena na inserção. Não
há ordenação por posição no array — defina `priority` explicitamente quando a ordem
for importante.

## Middleware personalizado com `createMiddleware` {#custom-middleware-via-createmiddleware}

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

## Compondo middlewares {#composing-middleware}

`composeMiddleware(...middlewares)` recebe middlewares como argumentos rest
e produz um único middleware que os encadeia. Isso é útil para agrupar
middlewares relacionados como uma única unidade e, em seguida, adicionar a composição com uma única
chamada a `addMiddleware()`. Observe que `composeMiddleware` sempre retorna um
middleware **`async`** — uma vez adicionado a um contêiner, os chamadores devem resolver
os tokens via `await container.resolveAsync(token)` (a chamada síncrona
`container.resolve()` lança `Middleware async/sync mismatch`).

`MiddlewarePipeline` é a classe que conduz a execução; o
contêiner cria uma internamente, mas você pode construir uma
por conta própria se precisar testar middlewares isoladamente.

## Execução condicional {#conditional-execution}

Um middleware pode optar por não ser executado em uma resolução via `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Quando `condition(ctx)` retorna `false`, o middleware é ignorado para aquela
resolução e `next()` é executado diretamente.

## Middleware por token {#per-token-middleware}

O Nexus não possui um filtro `tokens` integrado nos construtores de middleware nem um
campo `middleware:` nas definições de provedores. Restrinja o escopo de um middleware a tokens
específicos usando `condition: (ctx) => ctx.token === MY_TOKEN` (ou
`condition: (ctx) => TARGET_TOKENS.has(ctx.token)`), conforme mostrado acima.

## Quando escrever middleware de DI {#when-to-write-di-middleware}

Middlewares de DI personalizados são *raros*. Os integrados cobrem a maioria dos casos.
Escreva o seu próprio quando precisar de:

- **Telemetria específica do projeto** — enviar dados para um backend de métricas que
  os middlewares integrados não conhecem.
- **Validação transversal** — garantir que todo provedor resolvido
  corresponda a um schema.
- **Instrumentação de rastreamento** — anexar um span a cada resolução.
- **Middleware exclusivo para testes** — capturar o grafo de resolução para uma
  asserção de teste.

A maior parte do código de aplicação não precisa de middleware de DI.

## Antipadrões {#anti-patterns}

- **Colocar lógica de negócios em middleware de DI.** Ele é executado em
  tempo de construção, não por chamada. Preocupações de chamada de método pertencem ao
  middleware do Netron.
- **Efeitos colaterais em middleware.** O middleware deve observar e
  decorar, não modificar o estado da aplicação. Um middleware que
  registra mais provedores é um mau sinal.
- **Trabalho assíncrono que deveria estar em `onStart`.** Configurações pesadas pertencem
  aos hooks de ciclo de vida, onde o framework consegue sequenciá-las.
