---
sidebar_position: 7
id: "pt-br/titan/di/middleware"
slug: "/pt-br/docs/titan/di/middleware"
title: "Middleware de DI"
description: "Envolva a própria resolução do contêiner — retry, cache, limitação de taxa, circuit-breaker, logging, validação e transações."
locale: "pt-br"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# Middleware de DI {#di-middleware}

O middleware de DI envolve a **resolução do contêiner**. Ele é executado no momento da construção, não no momento da chamada. Use-o para adicionar comportamentos transversais à forma como os provedores são construídos, e não à forma como seus métodos são chamados.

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

> **Middleware de DI ≠ Middleware do Netron.** Esta página aborda como
> envolver a resolução de provedores. Para envolver o despacho RPC por
> chamada, consulte [Middleware do Netron](../netron/middleware.md).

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

`context` contém:

- `token` — o token que está sendo resolvido.
- `scope` — o escopo de resolução atual.
- `parent` — a resolução que disparou esta (rastreamento de
  profundidade + ciclos).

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

| Middleware                 | Finalidade                                                        |
| -------------------------- | ----------------------------------------------------------------- |
| `RetryMiddleware`          | Tentar a construção novamente se ela lançar um erro               |
| `LoggingMiddleware`        | Registrar cada resolução com sua duração                          |
| `CachingMiddleware`        | Armazenar instâncias resolvidas em cache por token + contexto     |
| `RateLimitMiddleware`      | Rejeitar resoluções que excedam um limite                         |
| `ValidationMiddleware`     | Validar a instância resolvida em relação a um esquema             |
| `TransactionMiddleware`    | Envolver a resolução em uma transação (contextos com banco)       |
| `CircuitBreakerMiddleware` | Abrir o circuito após falhas consecutivas de resolução            |

Eles se apresentam de duas formas. `LoggingMiddleware`, `CachingMiddleware`,
`RetryMiddleware`, `ValidationMiddleware` e `TransactionMiddleware`
são **objetos de middleware pré-construídos** (`export const … = createMiddleware(…)`)
— adicione-os diretamente. `CircuitBreakerMiddleware` e
`RateLimitMiddleware` são **classes** que você instancia com `new`
(por exemplo, `new RateLimitMiddleware(100, 60000)`).

## Aplicando middlewares {#applying-middleware}

Os middlewares são adicionados um por vez via `container.addMiddleware()`,
que retorna o contêiner para encadeamento:

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

A ordem de execução é definida pelo campo `priority` de cada middleware
(prioridade maior executa primeiro); o contêiner ordena na inserção. Não
há ordenação por posição em array — defina `priority` explicitamente quando
a ordem importar.

## Middleware personalizado via `createMiddleware` {#custom-middleware-via-createmiddleware}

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

## Compondo middlewares {#composing-middleware}

`composeMiddleware(...middlewares)` recebe middlewares como argumentos rest
e produz um único middleware que os encadeia. Isso é útil para agrupar
middlewares relacionados em uma única unidade e depois adicionar o composto
com uma única chamada a `addMiddleware()`.

`MiddlewarePipeline` é a classe que conduz a execução; o contêiner
cria uma internamente, mas você mesmo pode construir uma se precisar
testar um middleware de forma isolada.

## Execução condicional {#conditional-execution}

Um middleware pode optar por não ser executado por resolução via `condition`:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

Quando `condition(ctx)` retorna falso, o middleware é ignorado para
aquela resolução e `next()` é executado diretamente.

## Middleware por token {#per-token-middleware}

Alguns conjuntos de middlewares oferecem suporte à aplicação por token.
Verifique no middleware integrado específico se ele aceita um filtro
`tokens` e na definição do provedor se há um campo `middleware:`. A
interface exata varia e está documentada no código-fonte de cada middleware.

## Quando criar seu próprio middleware para DI {#when-to-write-di-middleware}

Middlewares de DI personalizados são *raros*. Os integrados cobrem a
maioria dos casos. Crie o seu quando precisar de:

- **Telemetria específica do projeto** — enviar dados para um backend de
  métricas que os integrados não conhecem.
- **Validação transversal** — garantir que todo provedor resolvido
  corresponda a um esquema.
- **Instrumentação de rastreamento** — anexar um span a cada resolução.
- **Middleware exclusivo para testes** — capturar o grafo de resolução para
  uma asserção de teste.

A maior parte do código de aplicação não precisa de middleware de DI.

## Antipadrões {#anti-patterns}

- **Colocar lógica de negócio em middlewares de DI.** Eles são
  executados no momento da construção, não por chamada. Preocupações
  ligadas à chamada de métodos pertencem aos middlewares do Netron.
- **Efeitos colaterais em middlewares.** Middlewares devem observar e
  decorar, não alterar o estado da aplicação. Um middleware que
  registra mais provedores é um mau sinal.
- **Trabalho assíncrono que deveria estar em `onStart`.** Configurações
  pesadas pertencem aos ganchos de ciclo de vida, onde o framework
  consegue sequenciá-las.
