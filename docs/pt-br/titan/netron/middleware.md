---
sidebar_position: 3
id: "pt-br/titan/netron/middleware"
slug: "/pt-br/docs/titan/netron/middleware"
title: "Middleware RPC"
description: "Encapsulamento por chamada para preocupações transversais."
locale: "pt-br"
canonicalId: "titan/netron/middleware"
canonicalSha256: "3a3abdba5158666a"
---

# Middleware RPC {#rpc-middleware}

Um middleware RPC envolve chamadas do Netron sobre HTTP. Ele é executado no lado do servidor, em torno do despacho. Use-o para preocupações transversais aplicadas de forma uniforme — verificações de autenticação, limitação de taxa, rastreamento, registro de logs e métricas.

O middleware é **um recurso do transporte HTTP**. O pipeline reside em `netron/transport/http/middleware/`, e a superfície real é a classe `MiddlewarePipeline` (`MiddlewarePipeline` em `netron/transport/http/middleware/pipeline.ts`) — não existe interface `INetronMiddleware` nem método `netron.use()`. Os transportes persistentes (WebSocket / TCP / Unix) **não** instanciam esse pipeline. Eles chamam, no despacho do pacote, a mesma função de autorização de invocação usada pelo middleware de autenticação HTTP: ACLs registradas, requisitos de método declarados e negação padrão opcional. O wrapper de invocação recebe o contexto de autoridade resultante. Portanto, os padrões desta página se aplicam quando você serve via HTTP. (O tipo de *contexto* agnóstico a transporte usado abaixo, `NetronMiddlewareContext`, é definido uma única vez como `NetronMiddlewareContext` em `netron/transport/http/middleware/types.ts` e reutilizado pela extensão específica para HTTP.)

> Não confunda com **middleware de DI**, que envolve a resolução do contêiner. Veja [Middleware de DI](../di/middleware.md) para entender a distinção.

## A função de middleware {#the-middleware-function}

Um middleware é uma função simples, e não uma classe com `handle()`:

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

- `peer` — o `LocalPeer | RemotePeer` que está tratando a chamada.
- `serviceName` / `methodName` — o que está sendo invocado.
- `input` — a entrada da chamada; `result` — o valor de retorno (definido em torno de `next()`).
- `error` — definido caso o despacho tenha lançado uma exceção.
- `metadata` — um `Map<string, unknown>` para dados por chamada; o contexto de autenticação e o cabeçalho de autorização ficam aqui (`ctx.metadata.get('authContext')`).
- `timing` — `{ start, middlewareTimes }`.
- `signal` / `deadline` — `AbortSignal` opcional e prazo limite local de invocação `performance.now()` compartilhado com `getCurrentInvocationContext()`.
- `skipRemaining` — defina como `true` para interromper o restante do estágio (curto-circuito).

O `HttpMiddlewareContext`, específico de HTTP, estende isso com `request`, `response`, `route`, `params`, `query`, `body`, `cookies`.

`next()` invoca apenas o próximo middleware dentro do **mesmo estágio** — o `HttpServer` executa `PRE_PROCESS`, `PRE_INVOKE`, o despacho do método, `POST_INVOKE`, `POST_PROCESS` e `ERROR` como passagens separadas do pipeline, portanto `next()` nunca envolve o despacho do método. Ele retorna `Promise<void>` (para payloads de resposta HTTP, o `HttpServer` serializa `(ctx as { output?: unknown }).output`, e não `ctx.result`).

## Registrando middlewares {#registering-middleware}

O middleware é registrado no `MiddlewarePipeline` do servidor HTTP (`httpServer.globalPipeline`), e não no `Netron`. O pipeline expõe:

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

Cada registro recebe um `MiddlewareConfig` opcional (`{ name, priority?, condition?, onError?, services?, methods? }`) e um `MiddlewareStage`. Na prática, o servidor HTTP conecta seus próprios padrões (request-id, extração de token, o `NetronAuthMiddleware`); o código de inicialização da aplicação adiciona middlewares personalizados onde constrói o transporte.

## Estágios e ordem {#stages-and-order}

O pipeline é executado em cinco **estágios** (`MiddlewareStage`) e, dentro de um estágio, os middlewares são ordenados por `priority` (valores menores executam primeiro; padrão `100`):

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — mais cedo; o servidor HTTP registra aqui o request-id e a extração de token.
- **`PRE_INVOKE`** — antes da execução do método; autenticação/autorização (`NetronAuthMiddleware`), limitação de taxa e validação pertencem a este estágio.
- **`POST_INVOKE` / `POST_PROCESS`** — após o despacho; modelagem de resposta, compressão e registro de logs.
- **`ERROR`** — é executado quando um estágio lança uma exceção.

Coloque verificações mais baratas antes das mais custosas (consulta de limite de taxa antes de um parsing pesado) atribuindo a elas uma `priority` menor.

## Um middleware personalizado — medição de tempo {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

O Titan também fornece fábricas de middleware prontas em `NetronBuiltinMiddleware` e `HttpBuiltinMiddleware` (`@omnitron-dev/titan/netron/transport/http`):

| Namespace | Auxiliares de middleware prontos |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware` (além dos aliases `*Middleware`) |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## Política por método via decoradores {#per-method-policy-via-decorators}

Os decoradores de método (`@Auth`, `@RateLimit`, `@Cache`) de `@omnitron-dev/titan/decorators` **não** são classes de middleware — eles gravam `reflect-metadata` no método (`METHOD_AUTH`, `METHOD_RATE_LIMIT`, `METHOD_CACHE`).

- **`@Auth` (e `@Public({ auth })`)** É aplicado automaticamente pelo middleware de autenticação HTTP do Netron e pelo caminho de despacho inline em WebSocket / TCP / Unix.
- **`@RateLimit` e `@Cache` de `@omnitron-dev/titan/decorators`** apenas anexam metadados na `v0.4.49` — o despachante do Netron **não** os aplica automaticamente. Para limitação de taxa por método, use `@RateLimit` de [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) ou `BuiltInPolicies.rateLimit` dentro de `@Auth({ policies })`; para orçamentos de requisição em todo o listener, configure `TransportRequestLimiter` / `options.rateLimit` no servidor de transporte.

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

A política de autorização também pode ser expressa inline no próprio `@Public` (`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`).

## Restringindo middleware a métodos específicos {#scoping-middleware-to-specific-methods}

Não existe decorador `@Skip`. Para limitar (ou excluir) um middleware, use os filtros de registro em `MiddlewareConfig` — `services` / `methods` (lista de strings ou `RegExp`) e `condition`:

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

O middleware de autenticação integrado (`createAuthMiddleware` / `NetronAuthMiddleware`) também aceita as opções `skipServices` / `skipMethods` (`AuthMiddlewareOptions`), e qualquer middleware pode definir `ctx.skipRemaining` para interromper o restante do seu estágio (respeitado pelo pipeline em `ctx.skipRemaining` no `MiddlewarePipeline`).

## Modificando a requisição {#modifying-the-request}

Na `v0.4.49`, `HttpServer.invokeMethod` valida `message.input` após `PRE_PROCESS` e `PRE_INVOKE`, sobrescreve `ctx.input` e passa o payload validado para o handler do serviço — portanto, alterar `ctx.input` em um middleware **não** chega ao método do serviço. Para passar dados derivados por requisição ao longo do pipeline, anexe-os a `ctx.metadata`; para normalizar ou aparar argumentos RPC, aplique um esquema Zod `.transform(...)` no contrato ou normalize dentro do handler:

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## Modificando a resposta {#modifying-the-response}

Registre middlewares de modelagem de resposta em `MiddlewareStage.POST_INVOKE` (ou `POST_PROCESS`). O `HttpServer` serializa `(ctx as { output?: unknown }).output` na resposta HTTP (e não `ctx.result`):

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

Útil para envelopes de resposta, marcação de versão e ocultação de dados sensíveis.

## Interceptação de erros {#error-interception}

Como `PRE_INVOKE` termina antes do despacho, `try { await next(); } catch` em `PRE_INVOKE` não captura exceções lançadas pelo handler. Em vez disso, o `HttpServer` atribui o `TitanError` capturado a `ctx.error` e executa `MiddlewareStage.ERROR` para registro de logs, métricas e alertas (a resposta HTTP ainda é formatada a partir do `TitanError` original capturado, portanto `MiddlewareStage.ERROR` apenas observa os erros em vez de remapear o corpo da resposta na `v0.4.49`):

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## Antipadrões {#anti-patterns}

- **Chamar `next()` mais de uma vez.** O resultado é indefinido. Alguns middlewares da cadeia serão executados duas vezes; o cliente pode receber duas respostas ou uma resposta malformada.
- **Pular `next()` com base em uma condição.** Se você ignorar o método, deverá produzir um valor de retorno. O desvio é o padrão correto para middlewares de cache (retornar um valor em cache); para guardas, lance um erro em vez disso.
- **Trabalho assíncrono de longa duração.** Cada middleware estende a duração da chamada. Mantenha os middlewares rápidos ou execute-os de forma assíncrona após o retorno de `next()` (por exemplo, registro de logs assíncrono).
- **Compartilhar estado entre middlewares via variáveis globais.** Use `ctx.metadata` — é isolado e específico por chamada.
