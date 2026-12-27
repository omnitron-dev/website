---
sidebar_position: 3
id: "pt-br/titan/netron/middleware"
slug: "/pt-br/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Encapsulamento por chamada para preocupações transversais."
locale: "pt-br"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# Middleware RPC {#rpc-middleware}

O middleware RPC envolve chamadas Netron sobre HTTP. Ele é executado no lado do
servidor, ao redor do despacho. Use-o para preocupações transversais que se aplicam
de forma uniforme — verificações de autenticação, limitação de taxa (rate limiting), rastreamento, registro de logs e métricas.

O middleware é **um recurso do transporte HTTP**. O pipeline reside em
`netron/transport/http/middleware/`, e a superfície real é a classe
`MiddlewarePipeline` (`MiddlewarePipeline` em `netron/transport/http/middleware/pipeline.ts`) — não há nenhuma
interface `INetronMiddleware` nem método `netron.use()`. Os
transportes persistentes (WebSocket / TCP / Unix) **não** instanciam
esse pipeline. No despacho de pacotes, eles chamam a mesma função de autorização de invocação que o middleware de autenticação HTTP usa: ACLs registradas, requisitos de método declarados e negação padrão opcional. O wrapper de invocação recebe
o contexto de autoridade resultante. Portanto, os padrões nesta página se aplicam quando você serve
sobre HTTP. (O tipo de *contexto* agnóstico de transporte usado abaixo,
`NetronMiddlewareContext`, é definido uma vez em
`NetronMiddlewareContext` em `netron/transport/http/middleware/types.ts` e reutilizado pela extensão específica para HTTP.)

> Não confunda com o **middleware de DI**, que envolve a resolução
> do contêiner. Consulte [Middleware de DI](../di/middleware.md) para ver a
> distinção.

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

- `peer` — o `LocalPeer | RemotePeer` que está lidando com a chamada.
- `serviceName` / `methodName` — o que está sendo invocado.
- `input` — a entrada da chamada; `result` — o valor de retorno (definido ao redor de `next()`).
- `error` — definido se o despacho lançou um erro.
- `metadata` — um `Map<string, unknown>` para dados por chamada; o contexto de autenticação
  e o cabeçalho de autorização ficam aqui
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — defina como `true` para encerrar antecipadamente (short-circuit) o restante do estágio.

O `HttpMiddlewareContext` específico para HTTP estende isso com `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoca o próximo middleware (ou o despacho). Ele retorna
`Promise<void>` — não há resultado a retornar; em vez disso, leia e escreva em `ctx.result`.

## Registrando middleware {#registering-middleware}

O middleware é registrado no `MiddlewarePipeline` do servidor HTTP,
não no `Netron`. O pipeline expõe:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Cada registro recebe um `MiddlewareConfig` opcional
(`{ name, priority?, condition?, onError?, services?, methods? }`) e
um `MiddlewareStage`. Na prática, o servidor HTTP conecta seus próprios
padrões (request-id, extração de token, o `NetronAuthMiddleware`);
o código de inicialização da aplicação adiciona middlewares personalizados onde constrói o
transporte.

## Estágios e ordem {#stages-and-order}

O pipeline é executado em cinco **estágios** (`MiddlewareStage`), e dentro de um
estágio o middleware é ordenado por `priority` (valores menores executam primeiro; padrão
`100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — o primeiro; o servidor HTTP registra o request-id
  e a extração de token aqui.
- **`PRE_INVOKE`** — antes da execução do método; autenticação/autorização
  (`NetronAuthMiddleware`), limitação de taxa e validação pertencem aqui.
- **`POST_INVOKE` / `POST_PROCESS`** — após o despacho; formatação da resposta,
  compressão e registro de logs.
- **`ERROR`** — executado quando um estágio lança um erro.

Coloque verificações mais baratas antes das mais caras (consulta de limite de taxa antes de um
parse pesado) atribuindo a elas uma `priority` menor.

## Um middleware personalizado — temporização {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

O Titan também fornece fábricas prontas em `NetronBuiltinMiddleware`
(métricas, logging, circuit-breaker, retry, cache, …) e
`HttpBuiltinMiddleware` (CORS, compressão, parsing de corpo, cabeçalhos de segurança).

## Política por método via decoradores {#per-method-policy-via-decorators}

Decoradores de método (`@Auth`, `@RateLimit`, `@Cache`) **não** são
classes de middleware — eles gravam `reflect-metadata` no método
(o decorador `Auth` em `decorators/core.ts`, `:805`, `:822`, armazenando `METHOD_AUTH` /
`METHOD_RATE_LIMIT` / `METHOD_CACHE`). O middleware de autenticação (e, em
WS/TCP, o caminho de despacho inline) lê esses metadados e os aplica:

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

A mesma política pode ser expressa inline no próprio `@Public`
(`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`);
os decoradores independentes apenas mantêm as preocupações visualmente separadas.

De qualquer forma, a aplicação ocorre *dentro* da etapa de autenticação/limitação de taxa do
pipeline (ou inline em WS/TCP) — não há uma instância de middleware por método
separada. A etapa global faz o trabalho pesado (validar
token, resolver usuário); os metadados do decorador fornecem a política específica.

## Restringindo middleware a métodos específicos {#scoping-middleware-to-specific-methods}

Não há decorador `@Skip`. Para limitar (ou excluir) um middleware, use
os filtros de registro em `MiddlewareConfig` — `services` /
`methods` (lista de strings ou `RegExp`) e `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

O middleware de autenticação integrado (`createAuthMiddleware` /
`NetronAuthMiddleware`) também aceita as opções
`skipServices` / `skipMethods` (`AuthMiddlewareOptions`), e qualquer
middleware pode definir `ctx.skipRemaining` para encerrar antecipadamente o restante do seu
estágio (respeitado pelo pipeline em `ctx.skipRemaining` no `MiddlewarePipeline`).

## Modificando a requisição {#modifying-the-request}

O middleware pode modificar `ctx.input` antes de chamar `next()` — por
exemplo, normalizando a entrada ou injetando dados derivados:

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

Modifique com moderação. A validação por método é mais adequada para
regras de conteúdo; o middleware deve lidar com transformações transversais
(normalização, remoção de espaços, conversão para forma canônica).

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

Útil para envelopes de resposta, marcação de versão e ocultação de dados sensíveis (redaction).

## Interceptação de erros {#error-interception}

Erros de despacho surgem como um lançamento de `next()` (e também são definidos em
`ctx.error`). Padrão comum:

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

Evite engolir erros. Erros suprimidos pelo middleware tornam-se falhas
silenciosas; o cliente vê uma resposta bem-sucedida que não tem nenhum resultado
real.

## Antipadrões {#anti-patterns}

- **Chamar `next()` mais de uma vez.** O resultado é indefinido.
  Alguns middlewares na cadeia serão executados duas vezes; o cliente pode receber
  duas respostas ou uma resposta malformada.
- **Pular `next()` com base em uma condição.** Se você ignorar o
  método, deverá produzir um valor de retorno. Ignorar o fluxo é o padrão certo
  para middleware de cache (retornar um valor em cache); para
  guardas (guards), lance um erro em vez disso.
- **Trabalho assíncrono de longa duração.** Todo middleware estende a duração da
  chamada. Mantenha o middleware rápido ou execute-o de forma assíncrona após
  o retorno de `next()` (por exemplo, logging assíncrono).
- **Compartilhar estado entre middlewares via variáveis globais.** Use
  `ctx.metadata` — ele é isolado e por chamada.
