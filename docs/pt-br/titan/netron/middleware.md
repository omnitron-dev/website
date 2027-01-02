---
sidebar_position: 3
id: "pt-br/titan/netron/middleware"
slug: "/pt-br/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Encapsulamento por chamada para preocupações transversais."
locale: "pt-br"
canonicalId: "titan/netron/middleware"
canonicalSha256: "1850507527fd9815"
---

# Middleware RPC {#rpc-middleware}

O middleware RPC envolve chamadas do Netron sobre HTTP. Ele é executado no lado do servidor, em torno do despacho. Use-o para preocupações transversais que se aplicam uniformemente — verificações de autenticação, limitação de taxa, rastreamento, registro em log e métricas.

O middleware é **um recurso do transporte HTTP**. O pipeline reside em `netron/transport/http/middleware/`, e a superfície real é a classe `MiddlewarePipeline` (`MiddlewarePipeline` em `netron/transport/http/middleware/pipeline.ts`) — não existe interface `INetronMiddleware` nem método `netron.use()`. Os transportes persistentes (WebSocket / TCP / Unix) **não** instanciam esse pipeline. Eles chamam, no despacho de pacotes, a mesma função de autorização de invocação usada pelo middleware de autenticação HTTP: ACLs registradas, requisitos declarados do método e negação padrão opcional. O wrapper de invocação recebe o contexto de autoridade resultante. Portanto, os padrões desta página se aplicam quando você serve sobre HTTP. (O tipo de *contexto* agnóstico de transporte usado abaixo, `NetronMiddlewareContext`, é definido uma única vez em `NetronMiddlewareContext` em `netron/transport/http/middleware/types.ts` e reutilizado pela extensão específica de HTTP.)

> Não confunda com **middleware de DI**, que envolve a resolução de contêineres. Consulte [Middleware de DI](../di/middleware.md) para ver a distinção.

## A função de middleware {#the-middleware-function}

Um middleware é uma função simples, não uma classe com `handle()`:

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx` (`NetronMiddlewareContext`) carrega:

- `peer` — o `LocalPeer | RemotePeer` que trata a chamada.
- `serviceName` / `methodName` — o que está sendo invocado.
- `input` — a entrada da chamada; `result` — o valor de retorno (definido em torno de `next()`).
- `error` — definido se o despacho lançou uma exceção.
- `metadata` — um `Map<string, unknown>` para dados por chamada; o contexto de autenticação e o cabeçalho de autorização residem aqui (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — `AbortSignal` opcional e prazo de invocação local de `performance.now()` compartilhado com `getCurrentInvocationContext()`.
- `skipRemaining` — defina como `true` para interromper antecipadamente o restante do estágio.

O tipo específico de HTTP `HttpMiddlewareContext` estende isso com `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoca o próximo middleware (ou o despacho). Ele retorna `Promise<void>` — não há resultado a retornar; em vez disso, leia ou escreva em `ctx.result`.

## Registrando middleware {#registering-middleware}

O middleware é registrado no `MiddlewarePipeline` do servidor HTTP (`httpServer.globalPipeline`), não no `Netron`. O pipeline expõe:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Cada registro aceita um `MiddlewareConfig` opcional (`{ name, priority?, condition?, onError?, services?, methods? }`) e um `MiddlewareStage`. Na prática, o servidor HTTP conecta seus próprios padrões (request-id, extração de token, o `NetronAuthMiddleware`); o código de inicialização da aplicação adiciona middlewares personalizados onde constrói o transporte.

## Estágios e ordem {#stages-and-order}

O pipeline é executado em cinco **estágios** (`MiddlewareStage`), e dentro de um estágio os middlewares são ordenados por `priority` (o menor executa primeiro; o padrão é `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — o mais inicial; o servidor HTTP registra aqui o request-id e a extração de token.
- **`PRE_INVOKE`** — antes da execução do método; autenticação/autorização (`NetronAuthMiddleware`), limitação de taxa e validação pertencem a este estágio.
- **`POST_INVOKE` / `POST_PROCESS`** — após o despacho; formatação de resposta, compressão e registro em log.
- **`ERROR`** — é executado quando um estágio lança uma exceção.

Coloque verificações mais baratas antes das mais custosas (consulta de limite de taxa antes de um parsing pesado) atribuindo a elas uma `priority` menor.

## Um middleware personalizado — medição de tempo {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

O Titan também fornece fábricas de middleware prontas para uso em `NetronBuiltinMiddleware` e `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Namespace | Helpers de middleware prontos para uso |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (além dos aliases `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Política por método via decoradores {#per-method-policy-via-decorators}

Decoradores de método (`@Auth`, `@RateLimit`, `@Cache`) de `@omnitron-dev/titan/decorators` **não** são classes de middleware — eles gravam `reflect-metadata` no método (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (e `@Public({ auth })`)** É aplicado automaticamente pelo middleware de autenticação HTTP do Netron e pelo caminho de despacho inline em WebSocket / TCP / Unix.
- **`@RateLimit` e `@Cache` de `@omnitron-dev/titan/decorators`** apenas anexam metadados na `v0.4.48` — o despachante do Netron **não** os aplica automaticamente. Para limitação de taxa por método, use `@RateLimit` de [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) ou `BuiltInPolicies.rateLimit` dentro de `@Auth({ policies })`; para orçamentos de requisição em todo o listener, configure `TransportRequestLimiter` / `options.rateLimit` no servidor de transporte.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

A política de autorização também pode ser expressa inline no próprio `@Public` (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Limitando o escopo do middleware a métodos específicos {#scoping-middleware-to-specific-methods}

Não existe decorador `@Skip`. Para limitar (ou excluir) um middleware, use os filtros de registro em `MiddlewareConfig` — `services` / `methods` (lista de strings ou `RegExp`) e `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

O middleware de autenticação integrado (`createAuthMiddleware` / `NetronAuthMiddleware`) também aceita as opções `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), e qualquer middleware pode definir `ctx.skipRemaining` para interromper antecipadamente o restante de seu estágio (respeitado pelo pipeline em `ctx.skipRemaining` no `MiddlewarePipeline`).

## Modificando a requisição {#modifying-the-request}

O middleware pode modificar `ctx.input` antes de chamar `next()` — por exemplo, normalizando a entrada ou injetando dados derivados:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Modifique com moderação. A validação por método é mais adequada para regras de conteúdo; o middleware deve tratar transformações transversais (normalização, remoção de espaços, conversão para forma canônica).

## Modificando a resposta {#modifying-the-response}

`next()` executa o despacho e preenche `ctx.result`; transforme-o depois:

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

Útil para envelopes de resposta, marcação de versão e ocultação de dados sensíveis.

## Interceptação de erros {#error-interception}

Erros de despacho surgem como uma exceção lançada por `next()` (e também são definidos em `ctx.error`). Padrão comum:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Evite engolir erros. Erros suprimidos pelo middleware tornam-se falhas silenciosas; o cliente vê uma resposta bem-sucedida que não contém um resultado real.

## Antipadrões {#anti-patterns}

- **Chamar `next()` mais de uma vez.** O resultado é indefinido. Parte dos middlewares na cadeia será executada duas vezes; o cliente pode receber duas respostas ou uma resposta malformada.
- **Pular `next()` com base em uma condição.** Se você ignorar o método, deverá produzir um valor de retorno. Ignorar o método é o padrão correto para middleware de cache (retornar um valor em cache); para guardas, lance um erro em vez disso.
- **Trabalho assíncrono de longa duração.** Cada middleware aumenta a duração da chamada. Mantenha os middlewares rápidos ou execute o trabalho de forma assíncrona após o retorno de `next()` (por exemplo, registro em log assíncrono).
- **Compartilhar estado entre middlewares por meio de variáveis globais.** Use `ctx.metadata` — ele é por chamada e isolado.
