---
sidebar_position: 3
id: "pt-br/titan/netron/middleware"
slug: "/pt-br/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Encapsulamento por chamada para preocupações transversais."
locale: "pt-br"
canonicalId: "titan/netron/middleware"
canonicalSha256: "dcd77b3bb2a25a96"
---

# Middleware RPC {#rpc-middleware}

O middleware RPC envolve chamadas Netron sobre HTTP. Ele é executado no
lado do servidor, ao redor do despacho. Use-o para preocupações transversais que se aplicam
uniformemente — verificações de autenticação, limitação de taxa (*rate limiting*), rastreamento (*tracing*), registro de logs e métricas.

O middleware é **um recurso do transporte HTTP**. O pipeline reside em
`netron/transport/http/middleware/`, e a superfície real é a classe
`MiddlewarePipeline` (`MiddlewarePipeline` em `netron/transport/http/middleware/pipeline.ts`) — não existe
interface `INetronMiddleware` nem método `netron.use()`. Os
transportes persistentes (WebSocket / TCP / Unix) **não** instanciam
esse pipeline. Eles chamam a mesma função de autorização de invocação no despacho do pacote
que o middleware de autenticação HTTP usa: ACLs registradas, requisitos
de método declarados e negação padrão (*default-deny*) opcional. O wrapper de invocação recebe
o contexto de autoridade resultante. Portanto, os padrões nesta página se aplicam quando você serve
sobre HTTP. (O tipo de *contexto* agnóstico a transporte usado abaixo,
`NetronMiddlewareContext`, é definido uma única vez em
`NetronMiddlewareContext` em `netron/transport/http/middleware/types.ts` e reutilizado pela extensão específica de HTTP.)

> Não confunda com **middleware de DI**, que envolve a resolução do
> contêiner. Consulte [Middleware de DI](../di/middleware.md) para entender a
> diferença.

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

`ctx` (`NetronMiddlewareContext`) transporta:

- `peer` — o `LocalPeer | RemotePeer` que processa a chamada.
- `serviceName` / `methodName` — o que está sendo invocado.
- `input` — a entrada da chamada; `result` — o valor de retorno (definido ao redor de `next()`).
- `error` — definido caso o despacho tenha lançado uma exceção.
- `metadata` — um `Map<string, unknown>` para dados por chamada; o contexto de
  autenticação e o cabeçalho de autorização ficam aqui
  (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `skipRemaining` — defina como `true` para interromper antecipadamente o restante do estágio.

O `HttpMiddlewareContext` específico de HTTP estende isso com `request`,
`response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoca o próximo middleware (ou o despacho). Ele retorna
`Promise<void>` — não há nenhum resultado a retornar; em vez disso, leia/escreva `ctx.result`.

## Registrando middleware {#registering-middleware}

O middleware é registrado no `MiddlewarePipeline` do servidor HTTP,
e não no `Netron`. O pipeline expõe:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Cada registro aceita um `MiddlewareConfig` opcional
(`{ name, priority?, condition?, onError?, services?, methods? }`) e
um `MiddlewareStage`. Na prática, o servidor HTTP conecta seus próprios
padrões (request-id, extração de token, o `NetronAuthMiddleware`);
o código de inicialização da aplicação adiciona middlewares personalizados onde constrói o
transporte.

## Estágios e ordem {#stages-and-order}

O pipeline é executado em cinco **estágios** (`MiddlewareStage`), e dentro de um
estágio os middlewares são ordenados por `priority` (valores menores executam primeiro, padrão
`100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — o mais inicial; o servidor HTTP registra aqui a geração de request-id
  e a extração de token.
- **`PRE_INVOKE`** — antes da execução do método; autenticação/autorização
  (`NetronAuthMiddleware`), limitação de taxa e validação pertencem a este estágio.
- **`POST_INVOKE` / `POST_PROCESS`** — após o despacho; formatação da resposta,
  compressão e registro de logs.
- **`ERROR`** — executado quando um estágio lança uma exceção.

Coloque verificações mais baratas antes das mais custosas (consulta de limite de taxa antes de um
parse pesado) atribuindo a elas uma `priority` menor.

## Um middleware personalizado — medição de tempo {#a-custom-middleware--timing}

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

O Titan também inclui fábricas de middleware prontas para uso em `NetronBuiltinMiddleware`
e `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Namespace | Helpers de middleware prontos para uso |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware` |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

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

A mesma política pode ser expressa diretamente no próprio `@Public`
(`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`);
os decoradores independentes apenas mantêm as preocupações visualmente separadas.

De qualquer forma, a aplicação da política é executada *dentro* da etapa de autenticação/limitação de taxa do
pipeline (ou inline em WS/TCP) — não há uma instância de middleware separada por
método. A etapa global faz o trabalho pesado (validar
o token, resolver o usuário); os metadados do decorador fornecem a política
específica.

## Limitando o escopo do middleware a métodos específicos {#scoping-middleware-to-specific-methods}

Não existe decorador `@Skip`. Para limitar (ou excluir) um middleware, use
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
middleware pode definir `ctx.skipRemaining` para interromper antecipadamente o restante do seu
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
(normalização, remoção de espaços em excesso, conversão para forma canônica).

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

Erros de despacho surgem como uma exceção lançada por `next()` (e também são definidos em
`ctx.error`). Padrão comum:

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

Evite silenciar erros. Erros que o middleware suprime tornam-se falhas
silenciosas; o cliente vê uma resposta bem-sucedida que não possui nenhum resultado
real.

## Antipadrões {#anti-patterns}

- **Chamar `next()` mais de uma vez.** O resultado é indefinido.
  Algum middleware na cadeia será executado duas vezes; o cliente pode receber
  duas respostas ou uma resposta malformada.
- **Ignorar `next()` com base em uma condição.** Se você contornar o
  método, precisa produzir um valor de retorno. O desvio é o padrão
  correto para middlewares de cache (retornar um valor em cache); para
  *guards*, lance um erro em vez disso.
- **Trabalho assíncrono de longa duração.** Cada middleware estende a duração da
  chamada. Mantenha o middleware rápido ou execute-o de forma assíncrona após o
  retorno de `next()` (por exemplo, registro de logs assíncrono).
- **Compartilhar estado entre middlewares via variáveis globais.** Use
  `ctx.metadata` — ele é isolado e específico de cada chamada.
