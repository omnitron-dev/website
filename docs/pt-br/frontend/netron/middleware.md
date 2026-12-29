---
sidebar_position: 5
id: "pt-br/frontend/netron/middleware"
slug: "/pt-br/docs/frontend/netron/middleware"
title: "Pipeline de middleware"
description: "Pipeline de middleware em três estágios, middlewares integrados e middleware personalizado."
locale: "pt-br"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "dac719923927a666"
---

# Pipeline de middleware {#middleware}

O pipeline de middleware é executado em torno de cada invocação RPC —
autenticação, registro de logs, medição de tempo, transformação de erros,
CSRF e hooks personalizados. São três estágios, com prioridade definida dentro
de cada um.

No `@omnitron-dev/netron-browser`, os middlewares são **funções fábrica que
retornam uma `MiddlewareFunction`** — não existem classes de middleware. Você os
registra em um `HttpClient` ou `WebSocketClient` (não no `NetronClient` —
consulte [Registrando middleware](#registering-middleware)).

## Pipeline de três estágios {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| Estágio | Constante | Quando executa | Usos típicos |
| ------- | --------- | -------------- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | Antes da chamada de transporte | Anexar cabeçalho de autenticação, anexar token CSRF, iniciar medição de tempo |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | Após uma chamada de transporte bem-sucedida | Registrar/medir a resposta, ler cabeçalhos de resposta |
| `error` | `MiddlewareStage.ERROR` | Após o transporte lançar um erro | Renovar token e repetir (autenticação), transformar erros |

Dentro de um estágio, valores menores de `priority` são executados primeiro
(padrão `100`). O `HttpClient` e o `WebSocketClient` executam `PRE_REQUEST`, a
chamada de transporte, `POST_RESPONSE` e `ERROR` como passagens **separadas** do
pipeline — um middleware `PRE_REQUEST` não envolve a requisição de rede em um
`try { await next(); } catch` e, no estágio `ERROR`, `ctx.error` já está
preenchido enquanto `next()` não lança exceção (exceções lançadas dentro de um
middleware `ERROR` são capturadas pelo `HttpClient` para preservar o erro
original do transporte). No transporte HTTP, um middleware no estágio `ERROR`
que sinaliza uma nova tentativa de autenticação dispara no máximo **um** reenvio
da requisição quando a sessão `auth:revision` não mudou **e** o servidor
retornou um envelope 401 pré-RPC explícito do Titan (sem `id`, `success` ou
`data`) ou a chamada foi marcada com `idempotent: true`. Uma resposta HTTP 401
vazia ou uma falha de RPC exige `idempotent: true`, e um erro lançado em um
middleware `POST_RESPONSE` nunca repete uma RPC bem-sucedida (consulte
[`createAuthErrorMiddleware`](#createautherrormiddleware)).

> Novas tentativas (retry), cache e circuit-breaking **não** são middlewares
> neste pacote — consulte [O que não é middleware](#not-middleware).

## Formato do middleware {#middleware-shape}

Um middleware é uma função simples: `(ctx, next) => …`. Chame
`await next()` para executar o restante da cadeia.

```typescript
import type {
  MiddlewareFunction,
  ClientMiddlewareContext,
} from '@omnitron-dev/netron-browser';

// type MiddlewareFunction =
//   (ctx: ClientMiddlewareContext, next: () => Promise<void>)
//     => Promise<void> | void;

const myMiddleware: MiddlewareFunction = async (ctx, next) => {
  // ...before
  await next();
  // ...after
};
```

O contexto (`ClientMiddlewareContext`):

```typescript
interface ClientMiddlewareContext {
  service: string;
  method: string;
  args: any[];

  request?: {
    headers?: Record<string, string>;
    timeout?: number;
    metadata?: Record<string, any>;
    credentials?: RequestCredentials; // cookie/hybrid mode → 'include'
  };

  response?: {
    data?: any;
    headers?: Record<string, string>;
    metadata?: Record<string, any>;
  };

  error?: Error;                       // populated in the error stage

  timing: {
    start: number;
    end?: number;
    middlewareTimes: Map<string, number>;
  };

  metadata: Map<string, any>;          // shared state across middleware
  skipRemaining?: boolean;             // set to short-circuit the chain
  transport: 'http' | 'websocket';
}
```

A configuração por middleware passada para `client.use(mw, config?, stage?)` é
`Partial<MiddlewareConfig>` (todos os campos, incluindo `name`, são opcionais):

```typescript
interface MiddlewareConfig {
  name: string;                                       // for metrics/debug
  priority?: number;                                  // default 100; lower runs first
  condition?: (ctx: ClientMiddlewareContext) => boolean;
  onError?: (error: Error, ctx: ClientMiddlewareContext) => void;
  services?: string[] | RegExp;                       // restrict to services
  methods?: string[] | RegExp;                        // restrict to methods
}
```

## Registrando middleware {#registering-middleware}

`client.use(middleware, config?, stage?)` registra um middleware e retorna
`this` (encadeável). Disponível em `HttpClient` e `WebSocketClient`. O valor
padrão de `stage` é `MiddlewareStage.PRE_REQUEST`.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser/client';
import {
  createAuthMiddleware,
  createLoggingMiddleware,
  StorageTokenProvider,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const client = new HttpClient({ url: 'https://api.example.com' });

client
  .use(createAuthMiddleware({
    tokenProvider: new StorageTokenProvider(localStorage, 'token'),
  }))
  .use(createLoggingMiddleware({ logRequestPayload: true }));
```

Ou monte um pipeline com antecedência e passe-o na inicialização. A opção
`middleware` recebe uma **única** instância de `IMiddlewareManager` (um
`MiddlewarePipeline`) — **não um array**:

```typescript
import {
  MiddlewarePipeline,
  createLoggingMiddleware,
  createTimingMiddleware,
} from '@omnitron-dev/netron-browser';

const pipeline = new MiddlewarePipeline();
pipeline.use(createLoggingMiddleware());
pipeline.use(createTimingMiddleware());

const client = new HttpClient({
  url: 'https://api.example.com',
  middleware: pipeline,
});
```

**`createClient()` / `NetronClient` não possui opção de middleware.** A API de
alto nível `createClient()` / `NetronClient` **não** expõe uma opção de
middleware. Para registrar middlewares, construa um `HttpClient` ou
`WebSocketClient` diretamente e use `.use(...)` (ou a opção de pipeline
`middleware` acima).

## Middlewares integrados {#built-in-middleware}

A maioria das fábricas pode ser importada da raiz do pacote
(`@omnitron-dev/netron-browser`). Os dois auxiliares de **erro** de
autenticação ficam apenas no subcaminho `/middleware` — isso é indicado no
texto de cada um.

### `createAuthMiddleware` {#createauthmiddleware}

Anexa o token de autenticação às requisições de saída no estágio
**pre-request**. `tokenProvider` é obrigatório; todo o restante é opcional. Uma
estratégia `transport` (bearer / cookie / hybrid) pode ser fornecida para o modo
por cookie do T#176; se omitida, um transporte bearer é sintetizado a partir das
opções legadas `headerName` / `tokenPrefix`.

```typescript
import {
  createAuthMiddleware,
  StorageTokenProvider,
  SimpleTokenProvider,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({
  tokenProvider: new StorageTokenProvider(localStorage, 'access_token'),
  // headerName:  'Authorization',  // default
  // tokenPrefix: 'Bearer ',        // default
  skipServices: ['public'],
  skipMethods:  ['auth@1.0.0.signin'],
}));
```

| Opção | Padrão | Observações |
| ----- | ------ | ----------- |
| `tokenProvider` | — | **Obrigatório.** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer (sintetizado) | Estratégia `IClientTokenTransport`; os modos cookie/hybrid definem `credentials: 'include'` |
| `headerName` | `'Authorization'` | Legado, apenas bearer; ignorado quando `transport` é fornecido |
| `tokenPrefix` | `'Bearer '` | Legado, apenas bearer; ignorado quando `transport` é fornecido |
| `skipServices` | `[]` | Nomes de serviços a ignorar |
| `skipMethods` | `[]` | Pares `service.method` a ignorar |

Auxiliares de provedor de token:

- `SimpleTokenProvider(token | () => string | null)` — encapsula uma string
  estática ou uma função getter.
- `StorageTokenProvider(storage, key)` — lê de
  `localStorage` / `sessionStorage`.

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> Importe a partir do **subcaminho `/middleware`** —
> `@omnitron-dev/netron-browser/middleware`. Esses dois auxiliares não são
> reexportados pela raiz do pacote.

Um middleware do estágio **error** que trata falhas de autenticação: no status
401, ele verifica se `auth:revision` ainda corresponde a
`authClient.getSessionRevision()` tanto antes quanto depois de `refreshToken()`
(para que um 401 obsoleto de uma sessão anterior nunca limpe nem tente repetir
uma requisição em uma sessão mais recente) e sinaliza uma nova tentativa. O
transporte HTTP reenvia uma única vez apenas quando a falha foi um envelope 401
pré-RPC explícito do Titan ou quando a invocação traz `idempotent: true`
(respostas HTTP 401 vazias e erros de RPC exigem `idempotent: true`, e falhas
em `POST_RESPONSE` nunca repetem uma chamada já confirmada). Status 403 e 429
são expostos por meio de callbacks (usando a janela analisada de
`retryAfterMs` / `Retry-After` em 429/503). Registre-o no estágio `ERROR`.

```typescript
import { AuthenticationClient } from '@omnitron-dev/netron-browser';
import {
  createAuthErrorMiddleware,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser/middleware';

const authClient = new AuthenticationClient({ autoRefresh: true });

client.use(
  createAuthErrorMiddleware({
    authClient,
    onSessionExpired: () => { window.location.href = '/login'; },
    onAccessDenied:   (details) => showNotification(details),
    onRateLimited:    (retryAfter) => warn(`Retry after ${retryAfter}s`),
    maxRetries: 1,
  }),
  { name: 'auth-error-handler', priority: 10 },
  MiddlewareStage.ERROR,
);
```

| Opção | Padrão | Observações |
| ----- | ------ | ----------- |
| `authClient` | — | **Obrigatório.** `AuthenticationClient` usado para renovação |
| `onSessionExpired` | — | Chamado em 401 quando a renovação falha |
| `onAccessDenied` | — | Chamado em 403 com `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | Chamado em 429 com `retryAfter` em segundos |
| `maxRetries` | `1` | Número máximo de tentativas de renovação e reenvio |
| `retryStatusCodes` | `[401]` | Códigos que disparam renovação e nova tentativa |
| `emitEvents` | `true` | Emite eventos no cliente de autenticação |

Também existe um atalho:

```typescript
import { createSimpleAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

client.use(
  createSimpleAuthErrorMiddleware(authClient, {
    onSessionExpired: () => { window.location.href = '/login'; },
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

O subcaminho `/middleware` também exporta os auxiliares de classificação
`errorStatus(error)` (que inspeciona `TitanError.responseStatus` antes do
`httpStatus` mapeado), `isAuthError(error)` e `isRateLimitError(error)`
(`errorStatus` e `isAuthError` também são reexportados de
`@omnitron-dev/prism/netron`), além das constantes de nomes de eventos
`AuthErrorEvents` emitidas quando `emitEvents: true`.

### `createLoggingMiddleware` {#createloggingmiddleware}

Registra metadados de requisição, respostas ou erros dependendo do estágio em
que é registrado. Como `PRE_REQUEST`, o envio pelo transporte, `POST_RESPONSE`
e `ERROR` são executados como passagens separadas do pipeline, registrá-lo em
`PRE_REQUEST` gera logs antes da transmissão (e não abrange a latência do
transporte); registre manipuladores separados ou passe-o para `POST_RESPONSE` /
`ERROR` conforme necessário.

```typescript
import {
  createLoggingMiddleware,
  ConsoleLogger,
} from '@omnitron-dev/netron-browser';

client.use(createLoggingMiddleware({
  logger: new ConsoleLogger('[netron]'),
  logRequestPayload:  true,
  logResponsePayload: false,
}));
```

| Opção | Padrão | Observações |
| ----- | ------ | ----------- |
| `logger` | `new ConsoleLogger()` | Qualquer `Logger` (`debug`/`info`/`warn`/`error`) |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | Inclui `ctx.args` — evite em produção |
| `logResponsePayload` | `false` | Inclui `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | Listas de itens ignorados |

Também exportados: a interface `Logger`, a classe `ConsoleLogger` e o tipo
`LogLevel`.

### `createTimingMiddleware` {#createtimingmiddleware}

Mede a execução de estágios de middleware usando a API `performance`, registra
os dados em um coletor e pode sinalizar durações lentas. Como a execução do
transporte ocorre entre as passagens `PRE_REQUEST` e `POST_RESPONSE`, e não
dentro do `next()` de `PRE_REQUEST`, use `ctx.timing.start` em um manipulador
`POST_RESPONSE` ao medir a latência de transporte de ponta a ponta.

```typescript
import {
  createTimingMiddleware,
  InMemoryMetricsCollector,
} from '@omnitron-dev/netron-browser';

const collector = new InMemoryMetricsCollector(1000);

client.use(createTimingMiddleware({
  collector,
  slowThreshold: 1000,
  onSlowRequest: (m) => console.warn('slow', m.service, m.method, m.duration),
  onMeasure:     (m) => analytics.record(m),
}));

collector.getAverageDuration('users', 'findById');
collector.getSlowestCalls(10);
```

| Opção | Padrão | Observações |
| ----- | ------ | ----------- |
| `collector` | — | `MetricsCollector`; `InMemoryMetricsCollector` é fornecido |
| `onMeasure` | — | `(metrics: PerformanceMetrics) => void` por chamada |
| `slowThreshold` | — | Limite em ms para o callback de chamada lenta |
| `onSlowRequest` | console.warn | Chamado quando `duration > slowThreshold` |
| `skipServices` / `skipMethods` | `[]` | Listas de itens ignorados |

Também exportados: os tipos `MetricsCollector` / `PerformanceMetrics` e
`InMemoryMetricsCollector` (na raiz do pacote). Para observar as entradas
`performance.measure` emitidas, também existe `createPerformanceObserver(cb)`,
que é exportado apenas pelo subcaminho `/middleware`
(`@omnitron-dev/netron-browser/middleware`), não pela raiz do pacote.

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

Um auxiliar do estágio **error** que normaliza erros em um formato
`NormalizedError` consistente e (opcionalmente) mapeia códigos para mensagens
voltadas ao usuário. Registre-o em `MiddlewareStage.ERROR` (observe que
`HttpClient` e `WebSocketClient` executam `ERROR` como uma passagem separada
com `ctx.error` já preenchido, em vez de lançar exceção a partir de `next()`;
portanto, inspecione `ctx.error` diretamente ao implementar um middleware
personalizado para o estágio de erro):

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

client.use(
  createErrorTransformMiddleware({
    errorMessages: CommonErrorMessages,
    includeStack:  false,
    onError: (normalized) => Sentry.captureException(normalized),
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

| Opção | Padrão | Observações |
| ----- | ------ | ----------- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | Chamado com o erro normalizado |
| `includeStack` | `true` | Inclui `error.stack` |
| `includeContext` | `true` | Inclui `service` / `method` |
| `errorMessages` | `{}` | Mapa de código de erro → mensagem |
| `skipServices` / `skipMethods` | `[]` | Listas de itens ignorados |

Também exportados: `defaultErrorTransformer`, `CommonErrorMessages` e as
funções de verificação `isRetryableError`, `isClientError` e `isServerError`.

### `createCsrfMiddleware` {#createcsrfmiddleware}

Middleware pre-request para autenticação no modo cookie (T#176). Lê o cookie
CSRF e o reenvia no cabeçalho `X-CSRF-Token` (double-submit). Não executa nenhuma
ação fora do navegador ou antes de o cookie ser definido.

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| Opção | Padrão | Observações |
| ----- | ------ | ----------- |
| `cookieName` | `'omni_csrf'` | Cookie CSRF a ser lido |
| `headerName` | `'X-CSRF-Token'` | Cabeçalho no qual ele será reenviado |
| `skipMethods` | `[]` | Pares `service.method` dispensados pelo servidor |

Registre-o junto com `createAuthMiddleware` ao usar o transporte de token por
cookie; o modo bearer não precisa dele.

## Middleware personalizado {#custom-middleware}

Qualquer função `(ctx, next)` funciona. Leia/escreva `ctx.request.headers` antes
de `next()`; inspecione `ctx.response` / `ctx.error` depois.

```typescript
import type { MiddlewareFunction } from '@omnitron-dev/netron-browser';

const tenantMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (!ctx.request) ctx.request = {};
  if (!ctx.request.headers) ctx.request.headers = {};
  ctx.request.headers['X-Tenant-ID'] = getCurrentTenant();
  await next();
};

client.use(tenantMiddleware, { name: 'tenant', priority: 50 });
```

### Padrões úteis {#useful-patterns}

**Ignorar o transporte em caso de acerto no cache** (defina `skipRemaining` e
preencha `ctx.response`):

```typescript
const cacheReadMiddleware: MiddlewareFunction = async (ctx, next) => {
  const key = `${ctx.service}.${ctx.method}:${JSON.stringify(ctx.args)}`;
  const hit = memoryCache.get(key);
  if (hit !== undefined) {
    ctx.response = { data: hit };
    ctx.skipRemaining = true;     // short-circuits the chain
    return;                        // do not call next()
  }
  await next();
};
```

**Marcação de erros para o Sentry** (registre no estágio `ERROR` e inspecione
`ctx.error` diretamente — erros de transporte são entregues por `ctx.error`, e
não lançados por `next()`):

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(ctx.error);
    });
  }
  await next();
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**Restringir a serviços/métodos específicos** via configuração (`methods`
corresponde ao nome simples do método `ctx.method`, não a `service.method`):

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## Regras de ordenação {#ordering-rules}

Dentro de um estágio, valores menores de `priority` são executados primeiro
(padrão `100`). Middlewares com escopo de serviço e de método são mesclados aos
middlewares globais e todo o conjunto é reordenado por prioridade. Uma ordenação
típica:

| Estágio | Prioridade | Middleware | Motivo |
| ------- | ---------- | ---------- | ------ |
| pre-request | 10 | Autenticação | Anexar token antes do transporte |
| pre-request | 20 | CSRF | Anexar cabeçalho CSRF (modo cookie) |
| pre-request | 30 | Timing (início) | Delimitar a chamada |
| pre-request | 50 | Tenant / contexto | Outros atributos da requisição |
| post-response | 30 | Logging | Registro final |
| post-response | 50 | Timing (registro) | Registrar latência |
| error | 10 | Tratamento de erro de autenticação | Renovar + tentar novamente em 401 |
| error | 100 | Transformação de erro | Normalizar o erro lançado |
| error | 200 | Sentry | Reportar e depois relançar |

## O que não é middleware {#not-middleware}

Alguns recursos que *parecem* middleware são configurados
em outro lugar neste pacote — não procure fábricas de middleware
para eles.

### Nova tentativa — uma opção do `HttpClient` {#retry--an-httpclient-option}

A repetição automática de requisições **não** é um middleware. Ela é uma
opção integrada do `HttpClient`: defina `retry: true` e `maxRetries`, e
marque cada chamada elegível para nova tentativa com `{ idempotent: true }`
(o `HttpClient` nunca repete automaticamente uma invocação não
idempotente). O backoff é exponencial (`2^n × 1000ms`), respeita o
`Retry-After` (`retryAfterMs`) de respostas HTTP `429` / `503` e se
aplica **apenas ao transporte HTTP**.

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

Consulte [Cliente de navegador](./browser.md) para ver todas as opções do cliente.

### Circuit-breaking e cache — a interface HTTP fluente {#circuit-breaking--caching--the-fluent-http-interface}

O circuit-breaking e o cache de respostas ficam na **interface HTTP
fluente avançada** (`HttpRemotePeer` / `FluentInterface`, a mesma
superfície de `@omnitron-dev/netron-http-core`), e não no pipeline de
middlewares:

- **Cache** — `HttpCacheManager`, `CacheOptions` (e o builder
  fluente `.cache({ ... })` por chamada).
- **Circuit breaking** — `CircuitBreakerOptions`.
- **Nova tentativa fluente** — `RetryOptions` com o campo `attempts`
  (por exemplo, `.retry({ attempts: 3 })`). Observe que esse campo
  `attempts` é a opção de nova tentativa *fluente* — ela não tem
  relação com as opções `retry`/`maxRetries` do `HttpClient` acima,
  e não existe um middleware de nova tentativa.

Esses itens são exportados da raiz do pacote para uso avançado
(`HttpCacheManager`, `RetryManager`, `FluentInterface`,
`CircuitBreakerOptions`, `CacheOptions`, `RetryOptions`). Eles são
documentados junto com a interface fluente, não aqui.

## Boas práticas {#best-practices}

- **Sempre use `await next()`.** Chamadas do tipo *fire-and-forget*
  quebram a ordenação e perdem a resposta ou o erro.
- **Inicialize `ctx.request.headers` antes de escrever.** Ambos podem
  ser `undefined` (`ctx.request ??= {}; ctx.request.headers ??= {}`).
- **Relance o erro no middleware de erro**, a menos que você realmente
  o recupere — engolir o erro oculta falhas.
- **Dê um nome ao seu middleware.** `config.name` aparece nas métricas
  por middleware do pipeline (`getMetrics()`).
- **Não registre payloads em produção.** Mantenha `logRequestPayload`
  desativado ou use `skipServices` / `skipMethods` para chamadas
  sensíveis.

## Veja também {#see-also}

- [Cliente de navegador](./browser.md) — opções do `HttpClient`, incluindo `retry` / `maxRetries`
- [Autenticação](./auth.md) — `AuthenticationClient`, transportes de token e modo cookie
- [Tratamento de erros](./errors.md) — tipos e códigos de erro
- [Transportes](./transports.md) — o que o middleware envolve
